'use strict';
const { MAX_CENTIMOS } = require('../services/importes');
const VERSION = 'QENTE-008-BC';
function migrarCompras(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get(VERSION)) { db.exec('COMMIT'); return; }
    db.exec(`
      CREATE TABLE compras (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        proveedor_id INTEGER NOT NULL REFERENCES proveedores(id) ON DELETE RESTRICT,
        proveedor_nombre TEXT NOT NULL,
        proveedor_documento TEXT NOT NULL,
        proveedor_observaciones TEXT NOT NULL,
        fecha TEXT NOT NULL,
        comprobante TEXT NOT NULL DEFAULT '',
        observaciones TEXT NOT NULL DEFAULT '',
        estado TEXT NOT NULL DEFAULT 'pendiente' CHECK(estado IN ('pendiente','recibida','cancelada')),
        total_centimos INTEGER NOT NULL CHECK(total_centimos BETWEEN 0 AND ${MAX_CENTIMOS}),
        version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
        administrador_id INTEGER REFERENCES administradores(id) ON DELETE RESTRICT,
        usuario TEXT NOT NULL,
        modificado_por TEXT NOT NULL,
        recibido_por TEXT,
        cancelado_por TEXT,
        recibido_en TEXT,
        cancelado_en TEXT,
        observaciones_recepcion TEXT NOT NULL DEFAULT '',
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        actualizado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        CHECK((estado='recibida' AND recibido_en IS NOT NULL AND recibido_por IS NOT NULL)
          OR (estado<>'recibida' AND recibido_en IS NULL)),
        CHECK((estado='cancelada' AND cancelado_en IS NOT NULL AND cancelado_por IS NOT NULL)
          OR (estado<>'cancelada' AND cancelado_en IS NULL))
      ) STRICT;
      CREATE INDEX idx_compras_fecha ON compras(fecha DESC,id DESC);
      CREATE INDEX idx_compras_estado ON compras(estado,fecha);
      CREATE TABLE compra_lineas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        compra_id INTEGER NOT NULL REFERENCES compras(id) ON DELETE RESTRICT,
        insumo_id INTEGER NOT NULL REFERENCES insumos(id) ON DELETE RESTRICT,
        articulo TEXT NOT NULL,
        oferta_id INTEGER REFERENCES ofertas_proveedor(id) ON DELETE RESTRICT,
        oferta_version INTEGER,
        presentacion TEXT NOT NULL,
        contenido REAL NOT NULL CHECK(contenido>0 AND contenido<=1000000000000),
        unidad_medida_id INTEGER NOT NULL REFERENCES unidades_medida(id) ON DELETE RESTRICT,
        unidad TEXT NOT NULL,
        cantidad REAL NOT NULL CHECK(cantidad>0 AND cantidad<=1000000000000),
        cantidad_ingresada REAL NOT NULL CHECK(cantidad_ingresada>0),
        cantidad_base REAL NOT NULL CHECK(cantidad_base>0 AND cantidad_base<=1000000000000),
        unidad_base_id INTEGER NOT NULL REFERENCES unidades_medida(id) ON DELETE RESTRICT,
        unidad_base TEXT NOT NULL,
        precio_referencial_centimos INTEGER CHECK(precio_referencial_centimos BETWEEN 0 AND ${MAX_CENTIMOS}),
        precio_referencial_fecha TEXT,
        oferta_observaciones TEXT NOT NULL,
        precio_real_centimos INTEGER NOT NULL CHECK(precio_real_centimos BETWEEN 0 AND ${MAX_CENTIMOS}),
        subtotal_centimos INTEGER NOT NULL CHECK(subtotal_centimos BETWEEN 0 AND ${MAX_CENTIMOS}),
        observacion TEXT NOT NULL DEFAULT ''
      ) STRICT;
      CREATE INDEX idx_compra_lineas_compra ON compra_lineas(compra_id,id);
      CREATE TABLE recepciones_compra (
        compra_id INTEGER NOT NULL REFERENCES compras(id) ON DELETE RESTRICT,
        insumo_id INTEGER NOT NULL REFERENCES insumos(id) ON DELETE RESTRICT,
        unidad_base_id INTEGER NOT NULL REFERENCES unidades_medida(id) ON DELETE RESTRICT,
        unidad_base TEXT NOT NULL,
        cantidad REAL NOT NULL CHECK(cantidad>0),
        importe_centimos INTEGER NOT NULL CHECK(importe_centimos BETWEEN 0 AND ${MAX_CENTIMOS}),
        stock_anterior REAL NOT NULL CHECK(stock_anterior>=0),
        stock_resultante REAL NOT NULL CHECK(stock_resultante>0),
        costo_anterior REAL,
        costo_adquisicion REAL NOT NULL CHECK(costo_adquisicion>=0),
        costo_resultante REAL NOT NULL CHECK(costo_resultante>=0),
        PRIMARY KEY(compra_id,insumo_id)
      ) STRICT;
      CREATE TABLE operaciones_compra (
        clave TEXT PRIMARY KEY,
        solicitud TEXT NOT NULL,
        compra_id INTEGER NOT NULL REFERENCES compras(id) ON DELETE RESTRICT
      ) STRICT;
      CREATE TRIGGER compras_no_borrar BEFORE DELETE ON compras
        BEGIN SELECT RAISE(ABORT,'No se permite borrar compras'); END;
      CREATE TRIGGER compras_cerradas BEFORE UPDATE ON compras WHEN OLD.estado<>'pendiente'
        BEGIN SELECT RAISE(ABORT,'No se permite modificar una compra recibida o cancelada'); END;
      CREATE TRIGGER compra_lineas_no_insertar BEFORE INSERT ON compra_lineas
        WHEN (SELECT estado FROM compras WHERE id=NEW.compra_id)<>'pendiente'
        BEGIN SELECT RAISE(ABORT,'No se permite modificar artículos de compras cerradas'); END;
      CREATE TRIGGER compra_lineas_no_editar BEFORE UPDATE ON compra_lineas
        BEGIN SELECT RAISE(ABORT,'No se permite editar líneas históricas: sustituya el borrador pendiente'); END;
      CREATE TRIGGER compra_lineas_no_borrar BEFORE DELETE ON compra_lineas
        WHEN (SELECT estado FROM compras WHERE id=OLD.compra_id)<>'pendiente'
        BEGIN SELECT RAISE(ABORT,'No se permite borrar artículos de compras cerradas'); END;
      CREATE TRIGGER recepciones_no_editar BEFORE UPDATE ON recepciones_compra
        BEGIN SELECT RAISE(ABORT,'No se permite editar una recepción'); END;
      CREATE TRIGGER recepciones_no_borrar BEFORE DELETE ON recepciones_compra
        BEGIN SELECT RAISE(ABORT,'No se permite borrar una recepción'); END;
      CREATE TRIGGER operaciones_compra_no_editar BEFORE UPDATE ON operaciones_compra
        BEGIN SELECT RAISE(ABORT,'No se permite editar operaciones de compras'); END;
      CREATE TRIGGER operaciones_compra_no_borrar BEFORE DELETE ON operaciones_compra
        BEGIN SELECT RAISE(ABORT,'No se permite borrar operaciones de compras'); END;
    `);
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run(VERSION);
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}
module.exports = { migrarCompras };
