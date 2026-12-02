'use strict';
const { precioCentimos, MAX_CENTIMOS, unidadConteo } = require('../services/importes');

function registrarFuncionesPresentaciones(db) {
  db.function('unidad_conteo', { deterministic: true }, unidadConteo);
}

function migrarPresentaciones(db) {
  registrarFuncionesPresentaciones(db);
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT version FROM migraciones_qente WHERE version=?').get('QENTE-005-C')) {
      db.exec('COMMIT');
      return;
    }
    const unidad = db.prepare("SELECT id FROM unidades_medida WHERE clave_categoria(nombre)='unidad' ORDER BY id LIMIT 1").get();
    if (!unidad) throw new Error('QENTE-005-C necesita una unidad de medida existente llamada unidad; no se modificarán unidades.');
    db.exec(`CREATE TABLE IF NOT EXISTS presentaciones_producto (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
      nombre TEXT NOT NULL CHECK(length(trim(nombre)) BETWEEN 1 AND 100),
      cantidad REAL NOT NULL CHECK(cantidad > 0 AND cantidad <= 1000000000000),
      unidad_medida_id INTEGER NOT NULL REFERENCES unidades_medida(id) ON DELETE RESTRICT,
      precio_centimos INTEGER NOT NULL CHECK(precio_centimos BETWEEN 0 AND ${MAX_CENTIMOS}),
      estado INTEGER NOT NULL DEFAULT 1 CHECK(estado IN (0,1)),
      creado_en TEXT NOT NULL DEFAULT(datetime('now')),
      actualizado_en TEXT NOT NULL DEFAULT(datetime('now'))
    ) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS uq_presentacion_nombre
      ON presentaciones_producto(producto_id,clave_categoria(nombre));
    CREATE INDEX IF NOT EXISTS idx_presentaciones_activas ON presentaciones_producto(producto_id,estado);`);
    if (!db.prepare('PRAGMA table_info(productos)').all().some((c) => c.name === 'presentacion_predeterminada_id')) {
      db.exec('ALTER TABLE productos ADD COLUMN presentacion_predeterminada_id INTEGER REFERENCES presentaciones_producto(id) ON DELETE RESTRICT');
    }
    const insertar = db.prepare(`INSERT INTO presentaciones_producto
      (producto_id,nombre,cantidad,unidad_medida_id,precio_centimos) VALUES (?,'Individual',1,?,?)`);
    for (const producto of db.prepare('SELECT id,nombre,precio,estado,presentacion_predeterminada_id FROM productos ORDER BY id').all()) {
      const existe = db.prepare('SELECT id FROM presentaciones_producto WHERE producto_id=? LIMIT 1').get(producto.id);
      if (!existe) {
        let centimos;
        try { centimos = precioCentimos(producto.precio); }
        catch (e) { throw new Error(`QENTE-005-C cancelada: revisar precio del producto ${producto.id} (${producto.nombre}): ${e.message}`); }
        insertar.run(producto.id, unidad.id, centimos);
      }
      const activa = db.prepare(`SELECT id,precio_centimos FROM presentaciones_producto
        WHERE producto_id=? AND estado=1 ORDER BY (id=?) DESC,id LIMIT 1`)
        .get(producto.id, producto.presentacion_predeterminada_id);
      if (producto.estado && !activa) throw new Error(`Producto activo ${producto.id} sin presentación activa; migración cancelada.`);
      db.prepare('UPDATE productos SET presentacion_predeterminada_id=? WHERE id=?').run(activa?.id ?? null, producto.id);
      if (activa) db.prepare('UPDATE productos SET precio=? WHERE id=?').run(activa.precio_centimos / 100, producto.id);
    }
    db.exec(`
      CREATE TRIGGER presentaciones_no_eliminar BEFORE DELETE ON presentaciones_producto
      BEGIN SELECT RAISE(ABORT,'No se permite eliminar presentaciones: utiliza su estado.'); END;
      CREATE TRIGGER presentaciones_no_trasladar BEFORE UPDATE OF producto_id ON presentaciones_producto
      WHEN NEW.producto_id IS NOT OLD.producto_id
      BEGIN SELECT RAISE(ABORT,'No se permite trasladar una presentación a otro producto.'); END;
      CREATE TRIGGER presentaciones_cantidad_insert BEFORE INSERT ON presentaciones_producto
      WHEN EXISTS(SELECT 1 FROM unidades_medida WHERE id=NEW.unidad_medida_id
        AND unidad_conteo(nombre,abreviatura)=1) AND NEW.cantidad != CAST(NEW.cantidad AS INTEGER)
      BEGIN SELECT RAISE(ABORT,'Las cantidades en unidades deben ser enteras.'); END;
      CREATE TRIGGER presentaciones_cantidad_update BEFORE UPDATE OF cantidad,unidad_medida_id ON presentaciones_producto
      WHEN EXISTS(SELECT 1 FROM unidades_medida WHERE id=NEW.unidad_medida_id
        AND unidad_conteo(nombre,abreviatura)=1) AND NEW.cantidad != CAST(NEW.cantidad AS INTEGER)
      BEGIN SELECT RAISE(ABORT,'Las cantidades en unidades deben ser enteras.'); END;
      CREATE TRIGGER presentaciones_desactivar_guard BEFORE UPDATE OF estado ON presentaciones_producto
      WHEN NEW.estado=0 AND (
        EXISTS(SELECT 1 FROM productos WHERE id=OLD.producto_id AND presentacion_predeterminada_id=OLD.id)
        OR (EXISTS(SELECT 1 FROM productos WHERE id=OLD.producto_id AND estado=1)
          AND NOT EXISTS(SELECT 1 FROM presentaciones_producto WHERE producto_id=OLD.producto_id AND estado=1 AND id!=OLD.id)))
      BEGIN SELECT RAISE(ABORT,'Selecciona otra presentación activa antes de desactivar la predeterminada o la última activa.'); END;
      CREATE TRIGGER productos_presentacion_guard BEFORE UPDATE OF presentacion_predeterminada_id,estado ON productos
      WHEN (NEW.estado=1 OR NEW.presentacion_predeterminada_id IS NOT NULL)
        AND NOT EXISTS(SELECT 1 FROM presentaciones_producto WHERE id=NEW.presentacion_predeterminada_id
          AND producto_id=NEW.id AND estado=1)
      BEGIN SELECT RAISE(ABORT,'El producto necesita una presentación predeterminada activa propia.'); END;
      CREATE TRIGGER productos_precio_espejo_guard BEFORE UPDATE OF precio ON productos
      WHEN NEW.presentacion_predeterminada_id IS NOT NULL AND NEW.precio IS NOT
        (SELECT precio_centimos/100.0 FROM presentaciones_producto WHERE id=NEW.presentacion_predeterminada_id)
      BEGIN SELECT RAISE(ABORT,'El precio comercial se modifica desde la presentación predeterminada.'); END;
      CREATE TRIGGER productos_predeterminada_precio AFTER UPDATE OF presentacion_predeterminada_id ON productos
      WHEN NEW.presentacion_predeterminada_id IS NOT NULL
      BEGIN UPDATE productos SET precio=(SELECT precio_centimos/100.0 FROM presentaciones_producto
        WHERE id=NEW.presentacion_predeterminada_id) WHERE id=NEW.id; END;
      CREATE TRIGGER presentaciones_precio_espejo AFTER UPDATE OF precio_centimos ON presentaciones_producto
      BEGIN UPDATE productos SET precio=NEW.precio_centimos/100.0
        WHERE id=NEW.producto_id AND presentacion_predeterminada_id=NEW.id; END;
      CREATE TRIGGER productos_presentacion_inicial AFTER INSERT ON productos
      BEGIN
        INSERT INTO presentaciones_producto(producto_id,nombre,cantidad,unidad_medida_id,precio_centimos)
        VALUES(NEW.id,'Individual',1,${unidad.id},CAST(round(NEW.precio*100) AS INTEGER));
        UPDATE productos SET presentacion_predeterminada_id=last_insert_rowid() WHERE id=NEW.id;
      END;
    `);
    if (db.prepare('PRAGMA foreign_key_check').all().length) throw new Error('Migración cancelada por integridad referencial.');
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run('QENTE-005-C');
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
module.exports = { migrarPresentaciones, registrarFuncionesPresentaciones };
