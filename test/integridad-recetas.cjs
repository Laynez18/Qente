'use strict';

// Solo integridad/migración/ausencia de afectación de stock. Sin HTTP/UI ni servidor.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { migrarBase } = require('../server/migrations/base');
const { migrarCatalogo } = require('../server/migrations/catalogo');
const { migrarPresentaciones } = require('../server/migrations/presentaciones');
const { migrarInventario } = require('../server/migrations/inventario');
const { migrarRecetas } = require('../server/migrations/recetas');
const { crearServicioRecetas } = require('../server/services/recetas');
const carpeta = fs.mkdtempSync(path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode', 'qente-006-integridad-'));
const db = new DatabaseSync(path.join(carpeta, 'aislada.db'));
function preparar(conexion) {
  conexion.exec('PRAGMA foreign_keys=ON');
  migrarBase(conexion);
  conexion.exec(`INSERT INTO productos(id,nombre,precio,categoria) VALUES
    (1,'Fixture preparado',8,'Fixture'),(2,'Fixture directo',5,'Fixture');
    INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario)
    VALUES (1,'Fixture masa',1,1,10,2,40),(2,'Fixture conteo',1,5,0,0,NULL);`);
  migrarCatalogo(conexion);
  conexion.exec("UPDATE productos SET tipo=CASE id WHEN 1 THEN 'preparado' ELSE 'directo' END");
  migrarPresentaciones(conexion);
  migrarInventario(conexion);
}
const tablas = ['productos', 'presentaciones_producto', 'insumos', 'categorias_insumo',
  'categorias_producto', 'unidades_medida', 'movimientos_inventario', 'pedidos', 'pedido_items'];
const foto = (conexion) => Object.fromEntries(tablas.map((t) => [t, conexion.prepare(`SELECT * FROM ${t} ORDER BY id`).all()]));
try {
  preparar(db);
  const antes = foto(db);
  migrarRecetas(db); migrarRecetas(db);
  assert.deepEqual(foto(db), antes);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM migraciones_qente WHERE version='QENTE-006'").get().n, 1);
  const preparado = db.prepare('SELECT id FROM presentaciones_producto WHERE producto_id=1').get().id;
  const directo = db.prepare('SELECT id FROM presentaciones_producto WHERE producto_id=2').get().id;
  // Cualquier escritura involuntaria en Inventario aborta esta comprobación.
  for (const tabla of ['insumos', 'movimientos_inventario']) {
    for (const accion of ['INSERT', 'UPDATE', 'DELETE']) {
      db.exec(`CREATE TRIGGER fixture_${tabla}_${accion} BEFORE ${accion} ON ${tabla}
        BEGIN SELECT RAISE(ABORT,'Escritura involuntaria de Inventario'); END`);
    }
  }
  const servicio = crearServicioRecetas(db);
  const datos = { revision_id: null, ingredientes: [{ insumo_id: 1, cantidad: 24, unidad_medida_id: 2 }] };
  const r = servicio.guardar(preparado, datos, 'Fixture técnico');
  servicio.borrador(preparado, datos);
  const v = servicio.guardar(directo, { revision_id: null, ingredientes: [{ insumo_id: 2, cantidad: 6, unidad_medida_id: 5 }] }, 'Fixture técnico');
  servicio.cambiarEstado(directo, { revision_id: v.revision_id, estado: 0 });
  servicio.cambiarEstado(directo, { revision_id: v.revision_id, estado: 1 });
  assert.deepEqual(foto(db), antes);
  assert.throws(() => db.prepare("UPDATE productos SET tipo='directo' WHERE id=1").run(), /desactive primero/);
  assert.throws(() => db.prepare('DELETE FROM recetas_presentacion WHERE id=?').run(r.revision_id), /borrar/);
  assert.throws(() => db.prepare('UPDATE ingredientes_receta SET cantidad=1 WHERE receta_id=?').run(r.revision_id), /históricos/);
  assert.throws(() => db.prepare('INSERT INTO ingredientes_receta(receta_id,insumo_id,cantidad,unidad_medida_id) VALUES (?,?,?,?)').run(r.revision_id, 1, 1, 2), /UNIQUE/);
  assert.throws(() => db.prepare('INSERT INTO ingredientes_receta(receta_id,insumo_id,cantidad,unidad_medida_id) VALUES (?,?,?,?)').run(r.revision_id, 9999, 1, 2), /FOREIGN KEY/);
  // Falla la nueva revisión después de desactivar la anterior: rollback completo.
  db.exec(`CREATE TRIGGER fallo_detalle BEFORE INSERT ON ingredientes_receta
    BEGIN SELECT RAISE(ABORT,'Fallo técnico de detalle'); END`);
  const filasAntes = db.prepare('SELECT * FROM recetas_presentacion ORDER BY id').all();
  assert.throws(() => servicio.guardar(preparado, { ...datos, revision_id: r.revision_id }, 'Fixture técnico'), /Fallo técnico/);
  assert.deepEqual(db.prepare('SELECT * FROM recetas_presentacion ORDER BY id').all(), filasAntes);
  assert.deepEqual(foto(db), antes);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  const fallida = new DatabaseSync(':memory:');
  try {
    preparar(fallida);
    const anterior = foto(fallida);
    fallida.exec(`CREATE TRIGGER bloquear_version BEFORE INSERT ON migraciones_qente
      WHEN NEW.version='QENTE-006' BEGIN SELECT RAISE(ABORT,'Migración interrumpida'); END`);
    assert.throws(() => migrarRecetas(fallida), /Migración interrumpida/);
    assert.deepEqual(foto(fallida), anterior);
    assert.equal(fallida.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name='recetas_presentacion'").get().n, 0);
  } finally { fallida.close(); }
  console.log('Integridad QENTE-006 OK: conservación, idempotencia, FK, revisiones, rollback y stock/movimientos intactos.');
  console.log(`Base temporal conservada: ${carpeta}`);
} finally { db.close(); }
