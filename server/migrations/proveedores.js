'use strict';
const { MAX_CENTIMOS } = require('../services/importes');
const VERSION = 'QENTE-007';
function migrarProveedores(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get(VERSION)) {
      db.exec('COMMIT'); return;
    }
    db.exec(`
      CREATE TABLE proveedores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL CHECK(length(trim(nombre)) BETWEEN 1 AND 150),
        nombre_comercial TEXT NOT NULL DEFAULT '' CHECK(length(nombre_comercial)<=200),
        documento_tipo TEXT NOT NULL DEFAULT '' CHECK(documento_tipo IN ('','RUC','DNI','CE','OTRO')),
        documento_numero TEXT NOT NULL DEFAULT '' CHECK(length(documento_numero)<=50),
        presencial INTEGER NOT NULL CHECK(presencial IN (0,1)),
        domicilio INTEGER NOT NULL CHECK(domicilio IN (0,1)),
        en_linea INTEGER NOT NULL CHECK(en_linea IN (0,1)),
        direccion TEXT NOT NULL DEFAULT '' CHECK(length(direccion)<=500),
        referencia TEXT NOT NULL DEFAULT '' CHECK(length(referencia)<=500),
        maps_url TEXT NOT NULL DEFAULT '' CHECK(length(maps_url)<=2048),
        horario TEXT NOT NULL DEFAULT '' CHECK(length(horario)<=300),
        contacto TEXT NOT NULL DEFAULT '' CHECK(length(contacto)<=150),
        telefono TEXT NOT NULL DEFAULT '' CHECK(length(telefono)<=50),
        whatsapp TEXT NOT NULL DEFAULT '' CHECK(length(whatsapp)<=50),
        correo TEXT NOT NULL DEFAULT '' CHECK(length(correo)<=254),
        plazo_entrega TEXT NOT NULL DEFAULT '' CHECK(length(plazo_entrega)<=300),
        condiciones_entrega TEXT NOT NULL DEFAULT '' CHECK(length(condiciones_entrega)<=2000),
        web_url TEXT NOT NULL DEFAULT '' CHECK(length(web_url)<=2048),
        catalogo_url TEXT NOT NULL DEFAULT '' CHECK(length(catalogo_url)<=2048),
        medio_contacto TEXT NOT NULL DEFAULT '' CHECK(length(medio_contacto)<=300),
        observaciones TEXT NOT NULL DEFAULT '' CHECK(length(observaciones)<=4000),
        estado INTEGER NOT NULL DEFAULT 1 CHECK(estado IN (0,1)),
        version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        actualizado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        CHECK(presencial+domicilio+en_linea>=1)
      ) STRICT;
      CREATE UNIQUE INDEX uq_proveedor_documento ON proveedores(documento_tipo,clave_categoria(documento_numero))
        WHERE trim(documento_numero)<>'';
      CREATE INDEX idx_proveedores_estado ON proveedores(estado,nombre);
      CREATE TABLE ofertas_proveedor (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        proveedor_id INTEGER NOT NULL REFERENCES proveedores(id) ON DELETE RESTRICT,
        insumo_id INTEGER NOT NULL REFERENCES insumos(id) ON DELETE RESTRICT,
        presentacion TEXT NOT NULL CHECK(length(trim(presentacion)) BETWEEN 1 AND 150),
        cantidad REAL NOT NULL CHECK(cantidad>0 AND cantidad<=1000000000000),
        unidad_medida_id INTEGER NOT NULL REFERENCES unidades_medida(id) ON DELETE RESTRICT,
        precio_centimos INTEGER CHECK(precio_centimos BETWEEN 0 AND ${MAX_CENTIMOS}),
        precio_actualizado_en TEXT,
        observaciones TEXT NOT NULL DEFAULT '' CHECK(length(observaciones)<=2000),
        estado INTEGER NOT NULL DEFAULT 1 CHECK(estado IN (0,1)),
        version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        actualizado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      ) STRICT;
      CREATE UNIQUE INDEX uq_oferta_presentacion ON ofertas_proveedor(proveedor_id,insumo_id,clave_categoria(presentacion));
      CREATE INDEX idx_ofertas_articulo ON ofertas_proveedor(insumo_id,estado,proveedor_id);
      CREATE TRIGGER proveedores_no_borrar BEFORE DELETE ON proveedores
        BEGIN SELECT RAISE(ABORT,'No se permite borrar proveedores: utilice desactivación'); END;
      CREATE TRIGGER ofertas_no_borrar BEFORE DELETE ON ofertas_proveedor
        BEGIN SELECT RAISE(ABORT,'No se permite borrar ofertas: utilice desactivación'); END;
      CREATE TRIGGER ofertas_identidad BEFORE UPDATE OF proveedor_id,insumo_id ON ofertas_proveedor
        WHEN NEW.proveedor_id<>OLD.proveedor_id OR NEW.insumo_id<>OLD.insumo_id
        BEGIN SELECT RAISE(ABORT,'No se permite trasladar una oferta: registre otra y desactive la anterior'); END;
    `);
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run(VERSION);
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}
module.exports = { migrarProveedores };
