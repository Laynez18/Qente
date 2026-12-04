'use strict';
function migrarCaja(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get('QENTE-009-C')) { db.exec('COMMIT'); return; }
    db.exec(`
      CREATE TABLE caja_sesiones (
        id INTEGER PRIMARY KEY, codigo TEXT NOT NULL UNIQUE,
        estado TEXT NOT NULL DEFAULT 'abierta' CHECK(estado IN ('abierta','cerrada')),
        abierto_por TEXT NOT NULL, abierto_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        inicial_centimos INTEGER NOT NULL CHECK(inicial_centimos BETWEEN 0 AND 100000000000),
        observacion_apertura TEXT NOT NULL, cerrado_por TEXT, cerrado_en TEXT,
        esperado_centimos INTEGER, declarado_centimos INTEGER CHECK(declarado_centimos>=0),
        diferencia_centimos INTEGER, observacion_cierre TEXT
      ) STRICT;
      CREATE UNIQUE INDEX caja_unica_abierta ON caja_sesiones(estado) WHERE estado='abierta';
      CREATE TABLE caja_cobros (
        id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL UNIQUE REFERENCES ventas_pedidos(id),
        sesion_id INTEGER NOT NULL REFERENCES caja_sesiones(id),
        importe_centimos INTEGER NOT NULL CHECK(importe_centimos BETWEEN 0 AND 100000000000),
        metodo TEXT NOT NULL CHECK(metodo IN ('Efectivo','Yape','Plin','Tarjeta')),
        recibido_centimos INTEGER, vuelto_centimos INTEGER,
        referencia TEXT NOT NULL, usuario TEXT NOT NULL,
        estado TEXT NOT NULL DEFAULT 'confirmado' CHECK(estado='confirmado'),
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        CHECK((metodo='Efectivo' AND recibido_centimos>=importe_centimos AND vuelto_centimos=recibido_centimos-importe_centimos) OR
          (metodo<>'Efectivo' AND recibido_centimos IS NULL AND vuelto_centimos IS NULL))
      ) STRICT;
      CREATE TABLE caja_devoluciones (
        id INTEGER PRIMARY KEY, cobro_id INTEGER NOT NULL UNIQUE REFERENCES caja_cobros(id),
        sesion_id INTEGER NOT NULL REFERENCES caja_sesiones(id), usuario TEXT NOT NULL,
        motivo TEXT NOT NULL, creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      ) STRICT;
      CREATE TABLE caja_movimientos (
        id INTEGER PRIMARY KEY, sesion_id INTEGER NOT NULL REFERENCES caja_sesiones(id),
        tipo TEXT NOT NULL CHECK(tipo IN ('apertura','cobro','ingreso','egreso','devolucion','cierre')),
        importe_centimos INTEGER NOT NULL CHECK(importe_centimos BETWEEN 0 AND 100000000000),
        metodo TEXT NOT NULL CHECK(metodo IN ('Efectivo','Yape','Plin','Tarjeta')),
        cobro_id INTEGER UNIQUE REFERENCES caja_cobros(id),
        devolucion_id INTEGER UNIQUE REFERENCES caja_devoluciones(id),
        motivo TEXT NOT NULL, usuario TEXT NOT NULL,
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        CHECK((tipo='cobro' AND cobro_id IS NOT NULL AND devolucion_id IS NULL) OR
          (tipo='devolucion' AND devolucion_id IS NOT NULL AND cobro_id IS NULL) OR
          (tipo NOT IN ('cobro','devolucion') AND cobro_id IS NULL AND devolucion_id IS NULL))
      ) STRICT;
      CREATE UNIQUE INDEX caja_apertura_unica ON caja_movimientos(sesion_id) WHERE tipo='apertura';
      CREATE UNIQUE INDEX caja_cierre_unico ON caja_movimientos(sesion_id) WHERE tipo='cierre';
      CREATE TABLE caja_operaciones (
        clave TEXT PRIMARY KEY, solicitud TEXT NOT NULL,
        sesion_id INTEGER NOT NULL REFERENCES caja_sesiones(id),
        pedido_id INTEGER REFERENCES ventas_pedidos(id)
      ) STRICT;
      CREATE TABLE ventas_cancelaciones (
        pedido_id INTEGER PRIMARY KEY REFERENCES ventas_pedidos(id), motivo TEXT NOT NULL, usuario TEXT NOT NULL,
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      ) STRICT;
      CREATE TABLE ventas_mermas (
        pedido_id INTEGER NOT NULL REFERENCES ventas_pedidos(id),
        movimiento_id INTEGER NOT NULL UNIQUE REFERENCES movimientos_inventario(id),
        PRIMARY KEY(pedido_id,movimiento_id)
      ) STRICT;
      CREATE TRIGGER caja_movimiento_sesion BEFORE INSERT ON caja_movimientos
      WHEN (SELECT estado FROM caja_sesiones WHERE id=NEW.sesion_id)<>'abierta'
      BEGIN SELECT RAISE(ABORT,'La sesión de caja está cerrada'); END;
      CREATE TRIGGER caja_cobro_sesion BEFORE INSERT ON caja_cobros
      WHEN (SELECT estado FROM caja_sesiones WHERE id=NEW.sesion_id)<>'abierta'
      BEGIN SELECT RAISE(ABORT,'La sesión de caja está cerrada'); END;
      CREATE TRIGGER caja_devolucion_sesion BEFORE INSERT ON caja_devoluciones
      WHEN (SELECT estado FROM caja_sesiones WHERE id=NEW.sesion_id)<>'abierta'
      BEGIN SELECT RAISE(ABORT,'La sesión de caja está cerrada'); END;
      CREATE TRIGGER caja_sesion_cerrada BEFORE UPDATE ON caja_sesiones
      WHEN OLD.estado='cerrada' OR NEW.codigo<>OLD.codigo OR NEW.abierto_por<>OLD.abierto_por OR
        NEW.abierto_en<>OLD.abierto_en OR NEW.inicial_centimos<>OLD.inicial_centimos OR NEW.observacion_apertura<>OLD.observacion_apertura
      BEGIN SELECT RAISE(ABORT,'La sesión histórica es inmutable'); END;
    `);
    for (const t of ['caja_cobros','caja_devoluciones','caja_movimientos','caja_operaciones','ventas_cancelaciones','ventas_mermas']) {
      db.exec(`CREATE TRIGGER ${t}_no_editar BEFORE UPDATE ON ${t} BEGIN SELECT RAISE(ABORT,'Movimiento financiero inmutable'); END;`);
    }
    for (const t of ['caja_sesiones','caja_cobros','caja_devoluciones','caja_movimientos','caja_operaciones','ventas_cancelaciones','ventas_mermas']) {
      db.exec(`CREATE TRIGGER ${t}_no_borrar BEFORE DELETE ON ${t} BEGIN SELECT RAISE(ABORT,'No se permite borrar historia financiera'); END;`);
    }
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run('QENTE-009-C');
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}
module.exports = { migrarCaja };
