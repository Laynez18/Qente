'use strict';

// Comprobación limitada de migración/transacciones. Nunca importa db.js/index.js.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { migrarBase } = require('../server/migrations/base');
const { migrarInventario } = require('../server/migrations/inventario');
const { registrar } = require('../server/services/movimientos');
const raiz = path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode');
const carpeta = fs.mkdtempSync(path.join(raiz, 'qente-004-c-integridad-'));
const db = new DatabaseSync(path.join(carpeta, 'aislada.db'));
try {
  db.exec('PRAGMA foreign_keys=ON');
  migrarBase(db);
  db.exec(`INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario,estado)
    VALUES (1,'Fixture activo',1,1,10,2,40,1),(2,'Fixture inactivo',1,1,3,1,NULL,0)`);
  const antes = db.prepare('SELECT * FROM insumos ORDER BY id').all();
  migrarInventario(db);
  migrarInventario(db);
  assert.deepEqual(db.prepare('SELECT * FROM insumos ORDER BY id').all(), antes);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM movimientos_inventario').get().n, 2);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM migraciones_qente WHERE version='QENTE-004-C'").get().n, 1);
  const responsable = { usuario: 'Fixture técnico' };
  const datos = { insumo_id: 1, tipo: 'ajuste_negativo', cantidad: 11, unidad_medida_id: 1,
    motivo: 'Integridad', clave_operacion: 'integridad-negativo-0001' };
  assert.throws(() => registrar(db, datos, responsable, 'integridad'), /stock negativo/);
  assert.equal(db.prepare('SELECT stock_actual s FROM insumos WHERE id=1').get().s, 10);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM movimientos_inventario').get().n, 2);
  // Fallo deliberado DESPUÉS del UPDATE: debe revertir también el stock.
  db.exec(`CREATE TRIGGER fallo_tecnico BEFORE INSERT ON movimientos_inventario
    WHEN NEW.origen='fallo-tecnico' BEGIN SELECT RAISE(ABORT,'Fallo inducido'); END`);
  assert.throws(() => registrar(db, { ...datos, cantidad: 1 }, responsable, 'fallo-tecnico'), /Fallo inducido/);
  assert.equal(db.prepare('SELECT stock_actual s FROM insumos WHERE id=1').get().s, 10);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM movimientos_inventario').get().n, 2);
  db.exec('DROP TRIGGER fallo_tecnico');
  const movimiento = registrar(db, { ...datos, cantidad: 1 }, responsable, 'integridad');
  assert.equal(registrar(db, { ...datos, cantidad: 1 }, responsable, 'integridad').id, movimiento.id);
  assert.equal(db.prepare('SELECT stock_actual s FROM insumos WHERE id=1').get().s, 9);
  assert.throws(() => registrar(db, { ...datos, cantidad: 2 }, responsable, 'integridad'), /otros datos/);
  assert.throws(() => db.prepare('DELETE FROM movimientos_inventario WHERE id=?').run(movimiento.id), /borrar/);
  assert.throws(() => db.prepare('UPDATE movimientos_inventario SET motivo=? WHERE id=?').run('alterado', movimiento.id), /editar/);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  // Una migración fallida no debe dejar tablas ni modificar los saldos.
  const fallida = new DatabaseSync(':memory:');
  try {
    migrarBase(fallida);
    fallida.exec(`INSERT INTO insumos(nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo) VALUES ('Fixture',1,1,5,0);
      CREATE TRIGGER bloquear_version BEFORE INSERT ON migraciones_qente
      WHEN NEW.version='QENTE-004-C' BEGIN SELECT RAISE(ABORT,'Migración interrumpida'); END`);
    assert.throws(() => migrarInventario(fallida), /Migración interrumpida/);
    assert.equal(fallida.prepare('SELECT stock_actual s FROM insumos').get().s, 5);
    assert.equal(fallida.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name='movimientos_inventario'").get().n, 0);
  } finally { fallida.close(); }
  console.log('Integridad QENTE-004-C: migración conservadora/idempotente, rollback, no negativos, unicidad e historial inmutable OK.');
  console.log(`Base temporal conservada: ${carpeta}`);
} finally { db.close(); }
