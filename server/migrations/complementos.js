'use strict';
function migrarComplementos(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get('QENTE-009-FIX-02')) { db.exec('COMMIT'); return; }
    db.exec(`CREATE TABLE complementos_servicio (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      categoria_id INTEGER NOT NULL REFERENCES categorias_producto(id) ON DELETE RESTRICT,
      insumo_id INTEGER NOT NULL REFERENCES insumos(id) ON DELETE RESTRICT,
      cantidad REAL NOT NULL CHECK(cantidad>0 AND cantidad<=1000000000000),
      unidad_medida_id INTEGER NOT NULL REFERENCES unidades_medida(id) ON DELETE RESTRICT,
      estado INTEGER NOT NULL DEFAULT 1 CHECK(estado IN (0,1)),
      version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
      usuario TEXT NOT NULL,
      creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      actualizado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ) STRICT;
    CREATE UNIQUE INDEX complemento_activo_unico ON complementos_servicio(categoria_id,insumo_id) WHERE estado=1;
    CREATE TRIGGER complementos_no_borrar BEFORE DELETE ON complementos_servicio
      BEGIN SELECT RAISE(ABORT,'No se permite borrar complementos: desactive la relación'); END;`);
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run('QENTE-009-FIX-02');
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}
module.exports = { migrarComplementos };
