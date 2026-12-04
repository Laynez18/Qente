'use strict';
// QENTE-009-B: integridad únicamente sobre una SQLite temporal nueva.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { DatabaseSync } = require('node:sqlite');
const { claveCategoria, migrarCatalogo } = require('../server/migrations/catalogo');
const { registrarFuncionesPresentaciones, migrarPresentaciones } = require('../server/migrations/presentaciones');
const { crearServicioVentas } = require('../server/services/ventas');
function funciones(db) {
  db.function('clave_categoria', { deterministic: true }, claveCategoria);
  registrarFuncionesPresentaciones(db);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=10000;');
}
if (!isMainThread) {
  const db = new DatabaseSync(workerData.archivo); funciones(db);
  parentPort.postMessage('listo');
  Atomics.wait(new Int32Array(workerData.inicio), 0, 0);
  try {
    const p = crearServicioVentas(db).registrar(workerData.datos, { usuario: 'Fixture' });
    parentPort.postMessage({ ok: true, id: p.id });
  } catch (error) { parentPort.postMessage({ ok: false, mensaje: error.message }); }
  finally { db.close(); }
} else main().catch((error) => { console.error(error); process.exitCode = 1; });
async function main() {
  const carpeta = fs.mkdtempSync(path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode', 'qente-ventas-'));
  process.env.NODE_ENV = 'test'; process.env.DB_PATH = path.join(carpeta, 'aislada.db');
  let db = new DatabaseSync(process.env.DB_PATH); funciones(db);
  try {
    require('../server/migrations/base').migrarBase(db);
    db.exec(`INSERT INTO productos(id,nombre,precio,categoria) VALUES
      (1,'Fixture preparado',8,'Fixture bebidas'),(2,'Fixture directo',4,'Fixture otro');
      INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario,estado) VALUES
      (1,'Fixture masa',1,1,10,0,40,1),(2,'Fixture sobres',1,5,100,0,0.1,1),
      (3,'Fixture directo',1,5,100,0,NULL,1);
      INSERT INTO pedidos(cliente,tipo,total,estado) VALUES('Fixture legado','recoger',8,'entregado');`);
    migrarCatalogo(db); db.exec("UPDATE productos SET tipo=CASE WHEN id=1 THEN 'preparado' ELSE 'directo' END");
    migrarPresentaciones(db);
    require('../server/migrations/inventario').migrarInventario(db);
    require('../server/migrations/recetas').migrarRecetas(db);
    require('../server/migrations/complementos').migrarComplementos(db);
    const { migrarVentas } = require('../server/migrations/ventas');
    const legado = JSON.stringify(db.prepare('SELECT * FROM pedidos').all());
    migrarVentas(db); migrarVentas(db);
    assert.equal(JSON.stringify(db.prepare('SELECT * FROM pedidos').all()), legado);
    db.exec('PRAGMA journal_mode=WAL');
    const pp = db.prepare('SELECT id FROM presentaciones_producto ORDER BY producto_id').all().map((p) => p.id);
    const recetas = require('../server/services/recetas').crearServicioRecetas(db);
    recetas.guardar(pp[0], { revision_id: null, ingredientes: [{ insumo_id: 1, cantidad: 10, unidad_medida_id: 2 }] }, 'Fixture');
    recetas.guardar(pp[1], { revision_id: null, ingredientes: [{ insumo_id: 3, cantidad: 1, unidad_medida_id: 5 }] }, 'Fixture');
    const complementos = require('../server/services/complementos').crearServicioComplementos(db);
    const categoria = db.prepare('SELECT categoria_id FROM productos WHERE id=1').get().categoria_id;
    complementos.guardar(null, { categoria_id: categoria, insumo_id: 2, cantidad: 2, unidad_medida_id: 5 }, 'Fixture');
    let s = crearServicioVentas(db);
    const autor = { usuario: 'Fixture' };
    const datos = (n, k = crypto.randomUUID(), pres = pp[0]) => ({ clave_operacion: k, modalidad: 'mesa', mesa: '4',
      observaciones: 'Fixture', lineas: [{ presentacion_id: pres, cantidad: n, precio_centimos: pres === pp[0] ? 800 : 400 }] });
    const stock = (id) => db.prepare('SELECT stock_actual FROM insumos WHERE id=?').get(id).stock_actual;
    const d = datos(3), p = s.registrar(d, autor);
    assert.equal(p.total_centimos, 2400);
    assert.equal(stock(1), 10); assert.equal(stock(2), 100);
    assert.equal(p.reservas.find((r) => r.insumo_id === 1).cantidad, 0.03);
    assert.equal(p.reservas.find((r) => r.insumo_id === 2).cantidad, 6);
    assert.equal(s.registrar(d, autor).id, p.id);
    assert.throws(() => s.registrar({ ...d, mesa: '5' }, autor), /Clave/);
    assert.throws(() => s.registrar({ ...datos(1), lineas: [{ presentacion_id: pp[0], cantidad: 1, precio_centimos: 1 }] }, autor), /precio cambió/);
    const movimientos = require('../server/services/movimientos');
    assert.throws(() => movimientos.registrar(db, { insumo_id: 2, tipo: 'merma', cantidad: 95, unidad_medida_id: 5,
      motivo: 'Derrame', clave_operacion: crypto.randomUUID() }, autor, 'inventario'), /reservas/);
    assert.throws(() => db.prepare('UPDATE insumos SET unidad_medida_id=2 WHERE id=1').run(), /reservas/);
    const foto = () => JSON.stringify(['ventas_pedidos','ventas_reservas','ventas_consumos','movimientos_inventario','insumos'].map((t) => db.prepare(`SELECT * FROM ${t}`).all()));
    const antes = foto();
    db.exec(`CREATE TRIGGER fixture_fallo BEFORE INSERT ON ventas_consumos BEGIN SELECT RAISE(ABORT,'Fallo inyectado'); END;`);
    assert.throws(() => s.entregar(p.id, { clave_operacion: crypto.randomUUID() }, autor), /Fallo inyectado/);
    assert.equal(foto(), antes); db.exec('DROP TRIGGER fixture_fallo');
    // Cambios futuros de receta/precio/complemento no cambian la reserva original.
    recetas.guardar(pp[0], { revision_id: recetas.obtener(pp[0]).revision_id, ingredientes: [{ insumo_id: 1, cantidad: 20, unidad_medida_id: 2 }] }, 'Fixture');
    const relacion = complementos.resolver(categoria, 1)[0];
    complementos.guardar(relacion.id, { ...relacion, cantidad: 3 }, 'Fixture');
    db.prepare('UPDATE presentaciones_producto SET precio_centimos=900 WHERE id=?').run(pp[0]);
    const entrega = { clave_operacion: crypto.randomUUID() };
    const entregado = s.entregar(p.id, entrega, autor);
    assert.equal(stock(1), 9.97); assert.equal(stock(2), 94);
    assert.equal(entregado.total_centimos, 2400); assert.equal(entregado.pago, 'pendiente'); assert.equal(entregado.finalizado_en, null);
    assert.equal(entregado.composicion.find((c) => c.origen === 'preparacion').costo_total, 1.2);
    assert.equal(s.entregar(p.id, entrega, autor).id, p.id);
    assert.throws(() => s.entregar(p.id, { clave_operacion: crypto.randomUUID() }, autor), /ya fue/);
    db.exec('UPDATE insumos SET costo_unitario=99 WHERE id=1');
    assert.equal(s.obtener(p.id).composicion.find((c) => c.origen === 'preparacion').costo_unitario, 40);
    const directo = s.registrar(datos(1, undefined, pp[1]), autor);
    assert.equal(s.entregar(directo.id, { clave_operacion: crypto.randomUUID() }, autor).composicion[0].costo_total, null);
    const solapado = complementos.guardar(null, { categoria_id: categoria, insumo_id: 1, cantidad: 1, unidad_medida_id: 2 }, 'Fixture');
    assert.throws(() => s.registrar({ ...datos(1), lineas: [{ presentacion_id: pp[0], cantidad: 1 }] }, autor), /preparación y servicio/);
    complementos.cambiarEstado(solapado.id, { estado: 0, version: solapado.version }, 'Fixture');
    assert.throws(() => db.prepare('UPDATE ventas_composicion SET cantidad_base=1').run(), /inmutable/);
    assert.throws(() => db.prepare('DELETE FROM ventas_pedidos').run(), /historia/);
    // Dos conexiones concurrentes compiten por 100 unidades; cada una solicita 60.
    const inicio = new SharedArrayBuffer(4);
    const workers = [0,1].map(() => {
      const w = new Worker(__filename, { workerData: { archivo: process.env.DB_PATH, inicio, datos: datos(60, undefined, pp[1]) } });
      let listo;
      const preparado = new Promise((resolve) => { listo = resolve; });
      const resultado = new Promise((resolve, reject) => { w.on('message', (m) => m === 'listo' ? listo() : resolve(m)); w.on('error', reject); });
      return { preparado, resultado };
    });
    await Promise.all(workers.map((w) => w.preparado));
    Atomics.store(new Int32Array(inicio), 0, 1); Atomics.notify(new Int32Array(inicio), 0, 2);
    const resultados = await Promise.all(workers.map((w) => w.resultado));
    assert.equal(resultados.filter((r) => r.ok).length, 1);
    assert.match(resultados.find((r) => !r.ok).mensaje, /disponibilidad insuficiente/);
    assert.equal(require('../server/services/reservas').reservado(db, 3), 60);
    assert.equal(s.resumen().actuales, 3);
    // Sumas decimales exactas también en los triggers: 0.1 + 0.2 no excede 0.3.
    db.exec(`INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario,estado)
      VALUES(5,'Fixture decimal',1,1,0.3,0,0,1);`);
    const existente=recetas.obtener(pp[0]);
    recetas.guardar(pp[0],{revision_id:existente.revision_id,ingredientes:[{insumo_id:5,cantidad:0.1,unidad_medida_id:1}]},'Fixture');
    const decimal=(cantidad)=>({...datos(cantidad),lineas:[{presentacion_id:pp[0],cantidad}]});
    const decimalA=s.registrar(decimal(1),autor),decimalB=s.registrar(decimal(2),autor);
    assert.equal(require('../server/services/reservas').reservado(db,5),0.3);
    const cero=s.entregar(decimalA.id,{clave_operacion:crypto.randomUUID()},autor);
    assert.equal(stock(5),0.2);assert.equal(cero.composicion.find((c)=>c.insumo_id===5).costo_total,0);
    s.entregar(decimalB.id,{clave_operacion:crypto.randomUUID()},autor);assert.equal(stock(5),0);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    db.close(); db = new DatabaseSync(process.env.DB_PATH); funciones(db); s = crearServicioVentas(db);
    assert.equal(s.obtener(p.id).entrega, 'entregado');
    assert.equal(s.obtener(p.id).composicion[0].costo_unitario, 40);
    assert.equal(JSON.stringify(db.prepare('SELECT * FROM pedidos').all()), legado);
    console.log(`Ventas B OK: persistencia, snapshots, reservas concurrentes, stock protegido, conversiones, costos NULL, entrega única y rollback. Base: ${process.env.DB_PATH}`);
  } finally { db.close(); }
}
