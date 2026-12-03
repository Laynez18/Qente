'use strict';
const VERSION = 'QENTE-008-FIX-01';
function migrarComprasFix(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get(VERSION)) { db.exec('COMMIT'); return; }
    db.exec(`
      ALTER TABLE ofertas_proveedor ADD COLUMN entrega_estimada_dias REAL CHECK(entrega_estimada_dias BETWEEN 0 AND 1000000000000);
      ALTER TABLE compras ADD COLUMN modalidad TEXT CHECK(modalidad IN ('presencial','domicilio','en_linea'));
      ALTER TABLE compras ADD COLUMN entrega_estimada_dias REAL CHECK(entrega_estimada_dias BETWEEN 0 AND 1000000000000);
      ALTER TABLE compras ADD COLUMN condiciones_adquisicion TEXT NOT NULL DEFAULT '{}';
      ALTER TABLE compra_lineas ADD COLUMN entrega_estimada_dias REAL CHECK(entrega_estimada_dias BETWEEN 0 AND 1000000000000);
      CREATE TABLE adquisiciones_compra (
        clave TEXT PRIMARY KEY,
        solicitud TEXT NOT NULL,
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      ) STRICT;
      CREATE TABLE adquisicion_compras (
        clave TEXT NOT NULL REFERENCES adquisiciones_compra(clave) ON DELETE RESTRICT,
        compra_id INTEGER NOT NULL UNIQUE REFERENCES compras(id) ON DELETE RESTRICT,
        PRIMARY KEY(clave,compra_id)
      ) STRICT;
      CREATE TRIGGER adquisiciones_no_editar BEFORE UPDATE ON adquisiciones_compra
        BEGIN SELECT RAISE(ABORT,'No se permite editar adquisiciones registradas'); END;
      CREATE TRIGGER adquisiciones_no_borrar BEFORE DELETE ON adquisiciones_compra
        BEGIN SELECT RAISE(ABORT,'No se permite borrar adquisiciones registradas'); END;
      CREATE TRIGGER adquisicion_compras_no_editar BEFORE UPDATE ON adquisicion_compras
        BEGIN SELECT RAISE(ABORT,'No se permite editar relaciones de adquisiciones'); END;
      CREATE TRIGGER adquisicion_compras_no_borrar BEFORE DELETE ON adquisicion_compras
        BEGIN SELECT RAISE(ABORT,'No se permite borrar relaciones de adquisiciones'); END;
    `);
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run(VERSION);
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}
module.exports = { migrarComprasFix };
