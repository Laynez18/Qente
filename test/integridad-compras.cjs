'use strict';
// Solo integridad, conversiones, migración y transacciones en SQLite aislado.
// No importa db.js/index.js ni ejecuta UI/E2E/suites funcionales.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { migrarBase } = require('../server/migrations/base');
const { migrarInventario } = require('../server/migrations/inventario');
const { migrarProveedores } = require('../server/migrations/proveedores');
const { migrarCompras } = require('../server/migrations/compras');
const { migrarComprasFix } = require('../server/migrations/compras-fix-01');
const { claveCategoria } = require('../server/migrations/catalogo');
const { crearServicioCompras } = require('../server/services/compras');
const { promedio } = require('../server/services/valoracion-compras');
const { registrar } = require('../server/services/movimientos');
const carpeta = fs.mkdtempSync(path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode', 'qente-008-bc-integridad-'));
const db = new DatabaseSync(path.join(carpeta, 'aislada.db'));
function preparar(d) {
  d.function('clave_categoria', { deterministic: true }, claveCategoria);
  d.exec('PRAGMA foreign_keys=ON');
  migrarBase(d); migrarInventario(d); migrarProveedores(d);
}
try {
  preparar(db);
  db.exec(`INSERT INTO proveedores(nombre,presencial,domicilio,en_linea) VALUES ('Fixture proveedor',1,0,0);
    INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario,estado) VALUES
    (1,'Fixture kg',1,1,10,1,40,1),(2,'Fixture desconocido',1,1,3,1,NULL,1),
    (3,'Fixture vacío',1,1,0,0,NULL,1),(4,'Fixture cero conocido',1,1,4,0,0,1);
    INSERT INTO ofertas_proveedor(proveedor_id,insumo_id,presentacion,cantidad,unidad_medida_id,precio_centimos)
    VALUES (1,1,'Fixture oferta',500,2,3000)`);
  const antes = db.prepare('SELECT * FROM insumos').all();
  migrarCompras(db); migrarCompras(db);
  migrarComprasFix(db); migrarComprasFix(db);
  assert.deepEqual(db.prepare('SELECT * FROM insumos').all(), antes);
  assert.equal(db.prepare("SELECT count(*) n FROM migraciones_qente WHERE version='QENTE-008-BC'").get().n, 1);
  const s = crearServicioCompras(db), r = { usuario: 'Fixture técnico' };
  let secuencia = 0;
  const clave = () => `integridad-compra-${++secuencia}-000000`;
  const linea = (id = 1) => ({ insumo_id: id, presentacion: 'Fixture 500g', contenido: 500, unidad_medida_id: 2, cantidad: 4, precio_real: '30.00' });
  const datos = (l = [linea()]) => ({ proveedor_id: 1, fecha: '2026-12-03', comprobante: '', observaciones: '', lineas: l, clave_operacion: clave() });
  const d = datos(), c = s.guardar(null, d, r);
  assert.equal(c.total_centimos, 12000);
  assert.equal(c.lineas[0].cantidad_base, 2);
  assert.deepEqual(db.prepare('SELECT * FROM insumos').all(), antes);
  assert.equal(s.guardar(null, d, r).id, c.id);
  assert.throws(() => s.guardar(null, { ...d, observaciones: 'otro' }, r), /otros datos/);
  assert.throws(() => s.guardar(null, datos([{ ...linea(), cantidad: .5, precio_real: '.01' }]), r), /precio/);
  assert.throws(() => s.guardar(null, datos([{ ...linea(), cantidad: .5, precio_real: '0.01' }]), r), /céntimos/);
  assert.throws(() => s.guardar(null, { ...datos(), fecha: '2026-02-30' }, r), /Fecha/);
  assert.throws(() => s.guardar(null, { ...datos(), lineas: [{ ...linea(), unidad_medida_id: 3 }] }, r), /incompatibles/);
  assert.throws(() => s.guardar(null, datos([{ ...linea(), cantidad: 0 }]), r), /positiva/);
  assert.throws(() => s.guardar(null, datos([{ ...linea(), precio_real: '1000000000.01' }]), r), /rango/);
  assert.throws(() => s.guardar(null, datos(), {}), /Responsable/);
  const rec = { version: c.version, clave_operacion: clave() };
  const recibida = s.recibir(c.id, rec, r);
  assert.equal(recibida.estado, 'recibida');
  assert.equal(db.prepare('SELECT stock_actual s FROM insumos WHERE id=1').get().s, 12);
  assert.equal(db.prepare('SELECT costo_unitario c FROM insumos WHERE id=1').get().c, 520 / 12);
  const m = db.prepare("SELECT * FROM movimientos_inventario WHERE origen=?").all(`compra:${c.id}`);
  assert.equal(m.length, 1); assert.equal(m[0].costo_total, 120); assert.equal(m[0].costo_unitario, 60);
  assert.equal(s.recibir(c.id, rec, r).id, c.id);
  // El promedio periódico no debe bloquear futuros movimientos económicos.
  const merma = registrar(db, { insumo_id: 1, tipo: 'merma', cantidad: 2, unidad_medida_id: 1,
    motivo: 'Otros', clave_operacion: clave() }, r, 'integridad-costo-periodico');
  assert.equal(merma.costo_unitario, 520 / 12);
  assert.ok(Number.isFinite(merma.costo_total));
  assert.throws(() => s.recibir(c.id, { ...rec, clave_operacion: clave() }, r), /pendientes/);
  assert.throws(() => s.guardar(c.id, { ...datos(), version: recibida.version }, r), /pendientes/);
  assert.throws(() => db.prepare('UPDATE compras SET comprobante=? WHERE id=?').run('otro', c.id), /modificar/);
  assert.throws(() => db.prepare('DELETE FROM compra_lineas WHERE compra_id=?').run(c.id), /borrar/);
  assert.throws(() => db.prepare('DELETE FROM compras WHERE id=?').run(c.id), /borrar/);
  assert.throws(() => db.prepare('UPDATE movimientos_inventario SET costo_unitario=0 WHERE id=?').run(m[0].id), /editar/);
  // Una sola línea impedida revierte cabecera, existencias, costos y movimientos.
  const snapshot = () => JSON.stringify(['compras', 'compra_lineas', 'recepciones_compra', 'operaciones_compra', 'insumos', 'movimientos_inventario']
    .map((t) => db.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all()));
  let a = snapshot();
  assert.throws(() => s.guardar(null, { ...datos([linea(3), linea(2)]), recibir: true }, r), /costo desconocido/);
  assert.equal(snapshot(), a);
  // Fallo deliberado después de entradas y actualización de costos: rollback integral.
  db.exec(`CREATE TRIGGER fallo_recepcion BEFORE UPDATE OF estado ON compras WHEN NEW.estado='recibida'
    BEGIN SELECT RAISE(ABORT,'Fallo técnico después de movimientos'); END`);
  a = snapshot();
  assert.throws(() => s.guardar(null, { ...datos([linea(3)]), recibir: true }, r), /Fallo técnico/);
  assert.equal(snapshot(), a); db.exec('DROP TRIGGER fallo_recepcion');
  const vacia = s.guardar(null, { ...datos([linea(3)]), recibir: true }, r);
  assert.equal(vacia.valoracion[0].costo_anterior, null);
  assert.equal(vacia.valoracion[0].costo_resultante, 60);
  const cero = s.guardar(null, { ...datos([linea(4)]), recibir: true }, r);
  assert.equal(cero.valoracion[0].costo_anterior, 0); assert.equal(cero.valoracion[0].costo_resultante, 20);
  // Varias presentaciones de un artículo: promedio único, no dependencia del orden.
  const varias = s.guardar(null, { ...datos([linea(3), { ...linea(3), precio_real: '15.00' }]), recibir: true }, r);
  assert.equal(varias.valoracion.length, 1);
  assert.equal(varias.valoracion[0].stock_resultante, 6);
  assert.equal(varias.valoracion[0].costo_resultante, 50);
  assert.equal(promedio(1, .1, 20, 2), .1);
  assert.equal(promedio(0, null, 100, 3), 1 / 3);
  // Snapshots de oferta no cambian; su disponibilidad futura no impide recibir.
  const of = s.guardar(null, datos([{ ...linea(), oferta_id: 1, oferta_version: 1, presentacion: 'Fixture oferta' }]), r);
  db.exec("UPDATE ofertas_proveedor SET precio_centimos=9900,version=2,estado=0; UPDATE proveedores SET nombre='Nombre nuevo'");
  assert.equal(s.obtener(of.id).lineas[0].precio_referencial_centimos, 3000);
  assert.equal(s.obtener(of.id).proveedor_nombre, 'Fixture proveedor');
  assert.equal(s.recibir(of.id, { version: of.version, clave_operacion: clave() }, r).estado, 'recibida');
  // Ediciones obsoletas y cancelación sin efectos de inventario.
  const pend = s.guardar(null, datos(), r);
  const edit = s.guardar(pend.id, { ...datos(), version: pend.version }, r);
  assert.throws(() => s.cancelar(pend.id, { version: pend.version, clave_operacion: clave() }, r), /cambió/);
  const stock = db.prepare('SELECT * FROM insumos').all();
  s.cancelar(edit.id, { version: edit.version, clave_operacion: clave() }, r);
  assert.deepEqual(db.prepare('SELECT * FROM insumos').all(), stock);
  // Base cambiada después de registrar: recalcular recepción a la base actual,
  // conservando la equivalencia original de la compra y de movimientos previos.
  const cambio = s.guardar(null, datos(), r);
  const original = cambio.lineas[0].cantidad_base;
  const i = db.prepare('SELECT * FROM insumos WHERE id=1').get();
  db.prepare('UPDATE insumos SET unidad_medida_id=2,stock_actual=?,costo_unitario=? WHERE id=1')
    .run(i.stock_actual * 1000, i.costo_unitario / 1000);
  assert.equal(s.recepcion(cambio.id).valoracion[0].cantidad, 2000);
  const convertido = s.recibir(cambio.id, { version: cambio.version, clave_operacion: clave() }, r);
  assert.equal(convertido.lineas[0].cantidad_base, original);
  assert.equal(convertido.lineas[0].unidad_base, 'kg');
  assert.equal(convertido.valoracion[0].unidad_base, 'g');
  assert.equal(convertido.valoracion[0].stock_resultante, i.stock_actual * 1000 + 2000);
  // Reactivación y corrección de costos son explícitas, no automáticas.
  db.exec('UPDATE proveedores SET estado=0');
  const previo = snapshot();
  assert.throws(() => s.guardar(null, datos(), r), /inactivo/);
  assert.equal(snapshot(), previo);
  db.exec('UPDATE proveedores SET estado=1');
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  const fallida = new DatabaseSync(':memory:');
  try {
    preparar(fallida);
    fallida.exec(`CREATE TRIGGER bloquear_version BEFORE INSERT ON migraciones_qente WHEN NEW.version='QENTE-008-BC'
      BEGIN SELECT RAISE(ABORT,'Migración interrumpida'); END`);
    assert.throws(() => migrarCompras(fallida), /interrumpida/);
    assert.equal(fallida.prepare("SELECT count(*) n FROM sqlite_master WHERE name='compras'").get().n, 0);
  } finally { fallida.close(); }
  console.log('Integridad QENTE-008-BC: migración aditiva/idempotente/rollback, céntimos, conversiones, snapshots, costos NULL/cero, promedio, atomicidad e idempotencia OK.');
  console.log(`Base aislada conservada: ${carpeta}`);
} finally { db.close(); }
