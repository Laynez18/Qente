'use strict';
const VERSION = 'QENTE-008-FIX-02';
// Nunca reconstruir entradas/costos. Vincular exclusivamente evidencia preexistente.
function migrarComprasFix02(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get(VERSION)) { db.exec('COMMIT'); return; }
    const compras = db.prepare('SELECT * FROM compras').all();
    const vinculos = [];
    const movimientosVinculados = new Set();
    for (const c of compras) {
      const ls = db.prepare('SELECT * FROM compra_lineas WHERE compra_id=? ORDER BY id').all(c.id);
      const ms = db.prepare("SELECT * FROM movimientos_inventario WHERE origen=? OR clave_operacion LIKE ?").all(`compra:${c.id}`, `compra-${c.id}-linea-%`);
      const vs = db.prepare('SELECT * FROM recepciones_compra WHERE compra_id=?').all(c.id);
      const inconsistente = () => { throw new Error(`FIX-02: correspondencia histórica inconsistente en compra ${c.id}; migración detenida, sin reconstruir movimientos.`); };
      if (!ls.length) inconsistente();
      if (ls.reduce((n, l) => n + l.subtotal_centimos, 0) !== c.total_centimos) inconsistente();
      if (c.estado !== 'recibida') { if (ms.length || vs.length) inconsistente(); continue; }
      if (ms.length !== ls.length || !c.recibido_en || !c.recibido_por) inconsistente();
      for (const l of ls) {
        const m = ms.find((m) => m.clave_operacion === `compra-${c.id}-linea-${l.id}`);
        if (!m || m.origen !== `compra:${c.id}` || m.tipo !== 'entrada' || m.insumo_id !== l.insumo_id ||
          m.cantidad_ingresada !== l.cantidad_ingresada || m.unidad_ingresada_id !== l.unidad_medida_id ||
          m.costo_total !== l.subtotal_centimos / 100) inconsistente();
        vinculos.push({ c, l, m });
        movimientosVinculados.add(m.id);
      }
      if (vs.length !== new Set(ls.map((l) => l.insumo_id)).size) inconsistente();
      for (const v of vs) {
        const movimientos = ms.filter((m) => m.insumo_id === v.insumo_id);
        const { sumar } = require('../services/conversiones');
        if (!movimientos.length || movimientos.some((m) => m.unidad_base_id !== v.unidad_base_id) ||
          movimientos.reduce((q, m) => sumar(q, m.cantidad_convertida), 0) !== v.cantidad ||
          ls.filter((l) => l.insumo_id === v.insumo_id).reduce((q, l) => q + l.subtotal_centimos, 0) !== v.importe_centimos) inconsistente();
      }
    }
    if (db.prepare("SELECT id FROM movimientos_inventario WHERE origen LIKE 'compra:%' OR clave_operacion LIKE 'compra-%-linea-%'")
      .all().some((m) => !movimientosVinculados.has(m.id)))
      throw new Error('FIX-02: entrada histórica sin compra/línea correspondiente; migración detenida.');
    db.exec(`
      ALTER TABLE compra_lineas ADD COLUMN modalidad TEXT CHECK(modalidad IN ('presencial','domicilio','en_linea'));
      ALTER TABLE compra_lineas ADD COLUMN condiciones_adquisicion TEXT NOT NULL DEFAULT '{}';
      DROP TRIGGER compra_lineas_no_editar;
      UPDATE compra_lineas SET modalidad=(SELECT modalidad FROM compras WHERE id=compra_id),
        condiciones_adquisicion=(SELECT condiciones_adquisicion FROM compras WHERE id=compra_id);
      CREATE TRIGGER compra_lineas_no_editar BEFORE UPDATE ON compra_lineas
        BEGIN SELECT RAISE(ABORT,'No se permite editar líneas históricas'); END;
      CREATE TABLE compra_linea_recepciones (
        linea_id INTEGER PRIMARY KEY REFERENCES compra_lineas(id) ON DELETE RESTRICT,
        movimiento_id INTEGER NOT NULL UNIQUE REFERENCES movimientos_inventario(id) ON DELETE RESTRICT,
        recibido_en TEXT NOT NULL,
        recibido_por TEXT NOT NULL,
        observaciones TEXT NOT NULL DEFAULT ''
      ) STRICT;
      CREATE TABLE compra_recepcion_eventos (
        id INTEGER PRIMARY KEY,
        compra_id INTEGER NOT NULL REFERENCES compras(id),
        recibido_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        recibido_por TEXT NOT NULL
      ) STRICT;
      CREATE TABLE compra_recepcion_valoraciones (
        evento_id INTEGER NOT NULL REFERENCES compra_recepcion_eventos(id),
        insumo_id INTEGER NOT NULL REFERENCES insumos(id),
        unidad_base_id INTEGER NOT NULL REFERENCES unidades_medida(id),
        unidad_base TEXT NOT NULL, cantidad REAL NOT NULL, importe_centimos INTEGER NOT NULL,
        stock_anterior REAL NOT NULL, stock_resultante REAL NOT NULL,
        costo_anterior REAL, costo_adquisicion REAL NOT NULL, costo_resultante REAL NOT NULL,
        PRIMARY KEY(evento_id,insumo_id)
      ) STRICT;
      CREATE TABLE compra_comprobantes (
        compra_id INTEGER PRIMARY KEY REFERENCES compras(id),
        referencia TEXT NOT NULL CHECK(length(referencia)<=150),
        actualizado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        actualizado_por TEXT NOT NULL
      ) STRICT;
      CREATE TABLE compra_adjuntos (
        id INTEGER PRIMARY KEY,
        compra_id INTEGER NOT NULL REFERENCES compras(id),
        nombre TEXT NOT NULL, mime TEXT NOT NULL CHECK(mime IN ('image/jpeg','image/png','application/pdf')),
        contenido BLOB NOT NULL CHECK(length(contenido) BETWEEN 1 AND 5242880),
        sha256 TEXT NOT NULL,
        usuario TEXT NOT NULL,
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        UNIQUE(compra_id,sha256)
      ) STRICT;
      CREATE TRIGGER linea_recibida_no_borrar BEFORE DELETE ON compra_lineas
        WHEN EXISTS(SELECT 1 FROM compra_linea_recepciones WHERE linea_id=OLD.id)
        BEGIN SELECT RAISE(ABORT,'No se permite borrar una línea recibida'); END;
      CREATE TRIGGER compra_con_recepcion_no_cancelar BEFORE UPDATE OF estado ON compras
        WHEN NEW.estado='cancelada' AND EXISTS(SELECT 1 FROM compra_lineas l JOIN compra_linea_recepciones r ON r.linea_id=l.id WHERE l.compra_id=OLD.id)
        BEGIN SELECT RAISE(ABORT,'No se permite cancelar una compra con recepciones'); END;
      CREATE TRIGGER recepcion_linea_correspondencia BEFORE INSERT ON compra_linea_recepciones
        WHEN NOT EXISTS(SELECT 1 FROM compra_lineas l JOIN compras c ON c.id=l.compra_id
          JOIN movimientos_inventario m ON m.id=NEW.movimiento_id
          WHERE l.id=NEW.linea_id AND c.estado<>'cancelada' AND m.tipo='entrada'
          AND m.insumo_id=l.insumo_id AND m.origen='compra:'||c.id
          AND m.clave_operacion='compra-'||c.id||'-linea-'||l.id
          AND m.cantidad_ingresada=l.cantidad_ingresada AND m.unidad_ingresada_id=l.unidad_medida_id
          AND m.costo_total=l.subtotal_centimos/100.0)
        BEGIN SELECT RAISE(ABORT,'Recepción sin correspondencia de línea y movimiento'); END;
    `);
    for (const { l, m, c } of vinculos) db.prepare(`INSERT INTO compra_linea_recepciones VALUES (?,?,?,?,?)`)
      .run(l.id, m.id, c.recibido_en, c.recibido_por, c.observaciones_recepcion);
    for (const tabla of ['compra_linea_recepciones', 'compra_recepcion_eventos', 'compra_recepcion_valoraciones', 'compra_adjuntos']) {
      for (const accion of ['UPDATE', 'DELETE']) db.exec(`CREATE TRIGGER ${tabla}_${accion.toLowerCase()} BEFORE ${accion} ON ${tabla}
        BEGIN SELECT RAISE(ABORT,'No se permite alterar evidencia histórica'); END;`);
    }
    // La clave antigua ya era UNIQUE: el índice explicita el origen de cada entrada.
    db.exec(`CREATE UNIQUE INDEX idx_recepcion_origen_linea ON movimientos_inventario(origen,clave_operacion)
      WHERE origen LIKE 'compra:%' AND tipo='entrada';`);
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run(VERSION);
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}
module.exports = { migrarComprasFix02 };
