'use strict';
const { multiplicar } = require('../services/conversiones');

const VERSION = 'QENTE-004-C';
function migrarInventario(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get(VERSION)) {
      db.exec('COMMIT');
      return;
    }
    db.exec(`
      CREATE TABLE operaciones_alta_inventario (
        clave TEXT PRIMARY KEY,
        solicitud TEXT NOT NULL,
        insumo_id INTEGER NOT NULL UNIQUE REFERENCES insumos(id) ON DELETE RESTRICT
      ) STRICT;
      CREATE TABLE movimientos_inventario (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        insumo_id INTEGER NOT NULL REFERENCES insumos(id) ON DELETE RESTRICT,
        tipo TEXT NOT NULL CHECK(tipo IN ('stock_inicial','saldo_apertura','entrada','salida','ajuste_positivo','ajuste_negativo','merma')),
        cantidad_ingresada REAL NOT NULL CHECK(cantidad_ingresada >= 0),
        unidad_ingresada_id INTEGER NOT NULL REFERENCES unidades_medida(id) ON DELETE RESTRICT,
        unidad_ingresada TEXT NOT NULL,
        cantidad_convertida REAL NOT NULL CHECK(cantidad_convertida >= 0),
        unidad_base_id INTEGER NOT NULL REFERENCES unidades_medida(id) ON DELETE RESTRICT,
        unidad_base TEXT NOT NULL,
        stock_anterior REAL NOT NULL CHECK(stock_anterior BETWEEN 0 AND 1000000000000),
        stock_resultante REAL NOT NULL CHECK(stock_resultante BETWEEN 0 AND 1000000000000),
        costo_unitario REAL CHECK(costo_unitario >= 0),
        costo_total REAL CHECK(costo_total >= 0),
        motivo TEXT NOT NULL,
        observacion TEXT NOT NULL DEFAULT '',
        creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        administrador_id INTEGER REFERENCES administradores(id) ON DELETE RESTRICT,
        usuario TEXT NOT NULL,
        origen TEXT NOT NULL,
        clave_operacion TEXT NOT NULL UNIQUE,
        solicitud TEXT NOT NULL
      ) STRICT;
      CREATE INDEX idx_movimientos_fecha ON movimientos_inventario(creado_en DESC,id DESC);
      CREATE INDEX idx_movimientos_insumo ON movimientos_inventario(insumo_id,creado_en DESC,id DESC);
      INSERT INTO movimientos_inventario
        (insumo_id,tipo,cantidad_ingresada,unidad_ingresada_id,unidad_ingresada,
         cantidad_convertida,unidad_base_id,unidad_base,stock_anterior,stock_resultante,
         costo_unitario,costo_total,motivo,usuario,origen,clave_operacion,solicitud)
      SELECT i.id,'saldo_apertura',i.stock_actual,u.id,u.abreviatura,i.stock_actual,
        u.id,u.abreviatura,0,i.stock_actual,i.costo_unitario,
        i.stock_actual*i.costo_unitario,'Saldo existente al incorporar trazabilidad; no es una entrada nueva',
        'Migración QENTE-004-C','migracion','apertura-004-c-'||i.id,'{}'
      FROM insumos i JOIN unidades_medida u ON u.id=i.unidad_medida_id;
    `);
    // No crear importes con artefactos de multiplicación binaria (0.1 * 0.2).
    // Si un saldo legado no cabe sin pérdida decimal, cancelar sin tocar el origen.
    const actualizarCosto = db.prepare('UPDATE movimientos_inventario SET costo_total=? WHERE id=?');
    for (const m of db.prepare('SELECT id,cantidad_convertida,costo_unitario FROM movimientos_inventario WHERE costo_unitario IS NOT NULL').all()) {
      actualizarCosto.run(multiplicar(m.cantidad_convertida, m.costo_unitario), m.id);
    }
    db.exec(`
      CREATE TRIGGER movimientos_no_borrar BEFORE DELETE ON movimientos_inventario
        BEGIN SELECT RAISE(ABORT,'No se permite borrar movimientos históricos'); END;
      CREATE TRIGGER movimientos_no_editar BEFORE UPDATE ON movimientos_inventario
        BEGIN SELECT RAISE(ABORT,'No se permite editar movimientos históricos'); END;
      CREATE TRIGGER insumos_no_borrar BEFORE DELETE ON insumos
        BEGIN SELECT RAISE(ABORT,'Utilice desactivación lógica'); END;
    `);
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run(VERSION);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
module.exports = { migrarInventario };
