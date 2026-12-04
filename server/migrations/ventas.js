'use strict';
function migrarVentas(db) {
  require('../services/reservas').registrarFuncionesReservas(db);
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get('QENTE-009-B')) { db.exec('COMMIT'); return; }
    db.exec(`
      CREATE TABLE ventas_pedidos (
        id INTEGER PRIMARY KEY, codigo TEXT NOT NULL UNIQUE, usuario TEXT NOT NULL,
        modalidad TEXT NOT NULL CHECK(modalidad IN ('mesa','llevar')), mesa TEXT,
        observaciones TEXT NOT NULL,
        total_centimos INTEGER NOT NULL CHECK(total_centimos BETWEEN 0 AND 100000000000),
        entrega TEXT NOT NULL DEFAULT 'pendiente' CHECK(entrega IN ('pendiente','entregado','cancelado')),
        pago TEXT NOT NULL DEFAULT 'pendiente' CHECK(pago IN ('pendiente','pagado','devolucion_pendiente','reembolsado')),
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        entregado_en TEXT, entregado_por TEXT, finalizado_en TEXT, cancelado_en TEXT,
        CHECK((modalidad='mesa' AND length(trim(mesa))>0) OR (modalidad='llevar' AND mesa IS NULL))
      ) STRICT;
      CREATE TABLE ventas_lineas (
        id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES ventas_pedidos(id),
        producto_id INTEGER NOT NULL REFERENCES productos(id), presentacion_id INTEGER NOT NULL REFERENCES presentaciones_producto(id),
        producto TEXT NOT NULL, presentacion TEXT NOT NULL, categoria_id INTEGER NOT NULL REFERENCES categorias_producto(id),
        categoria TEXT NOT NULL, cantidad INTEGER NOT NULL CHECK(cantidad BETWEEN 1 AND 9999),
        precio_centimos INTEGER NOT NULL CHECK(precio_centimos>=0),
        subtotal_centimos INTEGER NOT NULL CHECK(subtotal_centimos=cantidad*precio_centimos),
        observaciones TEXT NOT NULL, UNIQUE(pedido_id,presentacion_id)
      ) STRICT;
      CREATE TABLE ventas_composicion (
        id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES ventas_pedidos(id),
        linea_id INTEGER NOT NULL REFERENCES ventas_lineas(id),
        insumo_id INTEGER NOT NULL REFERENCES insumos(id), articulo TEXT NOT NULL,
        origen TEXT NOT NULL CHECK(origen IN ('preparacion','venta_directa','complemento')),
        referencia_id INTEGER NOT NULL, referencia_version INTEGER,
        cantidad_original REAL NOT NULL CHECK(cantidad_original>0),
        unidad_original_id INTEGER NOT NULL REFERENCES unidades_medida(id), unidad_original TEXT NOT NULL,
        cantidad_base REAL NOT NULL CHECK(cantidad_base>0 AND cantidad_base<=1000000000000),
        unidad_base_id INTEGER NOT NULL REFERENCES unidades_medida(id), unidad_base TEXT NOT NULL
      ) STRICT;
      CREATE TABLE ventas_reservas (
        pedido_id INTEGER NOT NULL REFERENCES ventas_pedidos(id),
        insumo_id INTEGER NOT NULL REFERENCES insumos(id),
        unidad_base_id INTEGER NOT NULL REFERENCES unidades_medida(id),
        cantidad REAL NOT NULL CHECK(cantidad>0 AND cantidad<=1000000000000),
        estado TEXT NOT NULL DEFAULT 'activa' CHECK(estado IN ('activa','consumida','liberada')),
        actualizado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        PRIMARY KEY(pedido_id,insumo_id)
      ) STRICT;
      CREATE INDEX ventas_reservas_activas ON ventas_reservas(insumo_id) WHERE estado='activa';
      CREATE TABLE ventas_consumos (
        composicion_id INTEGER PRIMARY KEY REFERENCES ventas_composicion(id),
        movimiento_id INTEGER NOT NULL REFERENCES movimientos_inventario(id),
        costo_unitario REAL CHECK(costo_unitario>=0), costo_total REAL CHECK(costo_total>=0),
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        CHECK((costo_unitario IS NULL)=(costo_total IS NULL))
      ) STRICT;
      CREATE TABLE ventas_operaciones (
        clave TEXT PRIMARY KEY, solicitud TEXT NOT NULL,
        pedido_id INTEGER NOT NULL REFERENCES ventas_pedidos(id),
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      ) STRICT;
      CREATE TRIGGER ventas_stock_reservado BEFORE UPDATE OF stock_actual ON insumos
      WHEN NEW.stock_actual < sumar_reservas((SELECT json_group_array(cantidad) FROM ventas_reservas WHERE insumo_id=OLD.id AND estado='activa'))
      BEGIN SELECT RAISE(ABORT,'Existencias comprometidas por reservas comerciales'); END;
      CREATE TRIGGER ventas_base_reservada BEFORE UPDATE OF unidad_medida_id ON insumos
      WHEN NEW.unidad_medida_id<>OLD.unidad_medida_id AND EXISTS(SELECT 1 FROM ventas_reservas WHERE insumo_id=OLD.id AND estado='activa')
      BEGIN SELECT RAISE(ABORT,'No cambie la unidad base mientras existan reservas activas'); END;
      CREATE TRIGGER ventas_reserva_suficiente BEFORE INSERT ON ventas_reservas
      WHEN NEW.estado='activa' AND (
        NEW.unidad_base_id<>(SELECT unidad_medida_id FROM insumos WHERE id=NEW.insumo_id) OR
        sumar_cantidad_reservada(NEW.cantidad,sumar_reservas((SELECT json_group_array(cantidad) FROM ventas_reservas WHERE insumo_id=NEW.insumo_id AND estado='activa')))>(SELECT stock_actual FROM insumos WHERE id=NEW.insumo_id))
      BEGIN SELECT RAISE(ABORT,'Disponibilidad insuficiente para reservar'); END;
      CREATE TRIGGER ventas_reserva_inmutable BEFORE UPDATE ON ventas_reservas
      WHEN OLD.estado<>'activa' OR NEW.estado='activa' OR NEW.pedido_id<>OLD.pedido_id OR
        NEW.insumo_id<>OLD.insumo_id OR NEW.cantidad<>OLD.cantidad OR NEW.unidad_base_id<>OLD.unidad_base_id
      BEGIN SELECT RAISE(ABORT,'Reserva inmutable: solo consumir o liberar'); END;
    `);
    for (const tabla of ['ventas_lineas', 'ventas_composicion', 'ventas_consumos', 'ventas_operaciones']) {
      db.exec(`CREATE TRIGGER ${tabla}_no_editar BEFORE UPDATE ON ${tabla} BEGIN SELECT RAISE(ABORT,'Registro comercial inmutable'); END;`);
    }
    for (const tabla of ['ventas_pedidos', 'ventas_lineas', 'ventas_composicion', 'ventas_reservas', 'ventas_consumos', 'ventas_operaciones']) {
      db.exec(`CREATE TRIGGER ${tabla}_no_borrar BEFORE DELETE ON ${tabla} BEGIN SELECT RAISE(ABORT,'No se permite borrar historia comercial'); END;`);
    }
    db.exec(`CREATE TRIGGER ventas_cabecera_historica BEFORE UPDATE ON ventas_pedidos
      WHEN NEW.codigo<>OLD.codigo OR NEW.usuario<>OLD.usuario OR NEW.modalidad<>OLD.modalidad OR
        NEW.mesa IS NOT OLD.mesa OR NEW.observaciones<>OLD.observaciones OR NEW.total_centimos<>OLD.total_centimos OR NEW.creado_en<>OLD.creado_en
      BEGIN SELECT RAISE(ABORT,'Datos comerciales históricos inmutables'); END;`);
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run('QENTE-009-B');
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}
module.exports = { migrarVentas };
