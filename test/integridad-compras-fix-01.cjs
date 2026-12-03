'use strict';
// Solo integridad/persistencia/migraciones. No UI, E2E ni servidor operativo.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { migrarBase } = require('../server/migrations/base');
const { migrarInventario } = require('../server/migrations/inventario');
const { migrarProveedores } = require('../server/migrations/proveedores');
const { migrarCompras } = require('../server/migrations/compras');
const { migrarComprasFix } = require('../server/migrations/compras-fix-01');
const { claveCategoria } = require('../server/migrations/catalogo');
const { crearServicioCompras } = require('../server/services/compras');
const { crearServicioProveedores } = require('../server/services/proveedores');
const carpeta = fs.mkdtempSync(path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode', 'qente-008-fix-integridad-'));
const ruta = path.join(carpeta, 'aislada.db');
let db = new DatabaseSync(ruta);
const funciones = () => { db.function('clave_categoria', { deterministic: true }, claveCategoria); db.exec('PRAGMA foreign_keys=ON'); };
funciones();
try {
  migrarBase(db); migrarInventario(db); migrarProveedores(db); migrarCompras(db);
  db.exec(`INSERT INTO proveedores(nombre,presencial,domicilio,en_linea) VALUES ('Fixture A',1,1,1),('Fixture B',1,1,0);
    INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario,estado) VALUES
    (1,'Fixture artículo',1,1,0,0,NULL,1),(2,'Fixture costo desconocido',1,1,5,0,NULL,1);
    INSERT INTO compras(proveedor_id,proveedor_nombre,proveedor_documento,proveedor_observaciones,fecha,total_centimos,usuario,modificado_por,estado,recibido_por,recibido_en)
    VALUES(1,'Legado conservado','','','2026-12-01',0,'Fixture','Fixture','recibida','Fixture','2026-12-01T00:00:00Z');`);
  const stock = db.prepare('SELECT * FROM insumos').all();
  migrarComprasFix(db); migrarComprasFix(db);
  assert.deepEqual(db.prepare('SELECT * FROM insumos').all(), stock);
  assert.equal(db.prepare('SELECT modalidad FROM compras WHERE id=1').get().modalidad, null);
  assert.equal(db.prepare('SELECT proveedor_nombre FROM compras WHERE id=1').get().proveedor_nombre, 'Legado conservado');
  const p = crearServicioProveedores(db), s = crearServicioCompras(db), actor = { usuario: 'Fixture técnico' };
  let seq = 0; const clave = () => `fix-01-integridad-${++seq}-0000`;
  const ofertaDatos = { proveedor_id: 1, insumo_id: 1, presentacion: 'Fixture 500g', cantidad: 500, unidad_medida_id: 2, precio_referencial: '12.00', entrega_estimada_dias: 0 };
  const oferta = p.guardarOferta(null, ofertaDatos);
  assert.equal(oferta.entrega_estimada_dias, 0);
  assert.throws(() => p.guardarOferta(null, { ...ofertaDatos, presentacion: 'Negativa', entrega_estimada_dias: -1 }), /no negativo/);
  const o2 = p.guardarOferta(null, { ...ofertaDatos, proveedor_id: 2, entrega_estimada_dias: null, precio_referencial: null });
  const comparacion = p.ofertasDisponibles({ comparar: '1', insumo_id: '1', orden: 'tiempo' });
  assert.equal(comparacion.limite, 5); assert.equal(comparacion.datos[0].id, oferta.id);
  assert.equal(comparacion.datos.at(-1).id, o2.id);
  const linea = (id = 1) => ({ insumo_id: id, presentacion: 'Manual', contenido: 1, unidad_medida_id: 1, cantidad: 2, precio_real: '20.00' });
  const grupo = (proveedor_id, modo, l = linea()) => ({ proveedor_id, modalidad: modo, comprobante: '', lineas: [l], recibir: false });
  const datos = { fecha: '2026-12-03', observaciones: 'Fixture adquisición', clave_operacion: clave(),
    grupos: [grupo(1, 'presencial'), { ...grupo(2, 'domicilio'), recibir: true }] };
  const previa = s.calcularAdquisicion(datos);
  assert.equal(previa.compras_generadas, 2);
  const lote = s.guardarAdquisicion(datos, actor);
  assert.equal(lote.compras.length, 2);
  assert.equal(lote.compras[0].estado, 'pendiente'); assert.equal(lote.compras[1].estado, 'recibida');
  assert.equal(db.prepare('SELECT stock_actual FROM insumos WHERE id=1').get().stock_actual, 2);
  const stockPrevio = db.prepare('SELECT * FROM insumos').all();
  const modalidades = s.guardarAdquisicion({ ...datos, clave_operacion: clave(), grupos: [
    grupo(1, 'presencial'), grupo(1, 'domicilio', { ...linea(), entrega_estimada_dias: 0 }),
    grupo(1, 'domicilio', { ...linea(), entrega_estimada_dias: 3 }),
  ] }, actor).compras;
  assert.equal(modalidades.length, 3);
  assert.equal(new Set(modalidades.map((c) => c.codigo)).size, 3);
  assert.ok(modalidades.every((c) => c.estado === 'pendiente'));
  assert.deepEqual(db.prepare('SELECT * FROM insumos').all(), stockPrevio);
  assert.equal(s.guardarAdquisicion(datos, actor).compras[0].id, lote.compras[0].id);
  assert.equal(db.prepare('SELECT stock_actual FROM insumos WHERE id=1').get().stock_actual, 2);
  assert.throws(() => s.guardarAdquisicion({ ...datos, observaciones: 'Otra' }, actor), /otros datos/);
  const foto = () => JSON.stringify(['compras', 'compra_lineas', 'insumos', 'movimientos_inventario', 'recepciones_compra', 'adquisiciones_compra', 'adquisicion_compras']
    .map((t) => db.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all()));
  let antes = foto();
  // La recepción del segundo grupo falla después de registrar/recibir el primero.
  assert.throws(() => s.guardarAdquisicion({ ...datos, clave_operacion: clave(), grupos: [
    { ...grupo(1, 'presencial'), recibir: true }, { ...grupo(2, 'domicilio', linea(2)), recibir: true },
  ] }, actor), /costo desconocido/);
  assert.equal(foto(), antes);
  assert.throws(() => s.guardarAdquisicion({ ...datos, clave_operacion: clave(), grupos: [grupo(2, 'en_linea')] }, actor), /modalidad/);
  assert.equal(foto(), antes);
  // La misma oferta no se duplica ni en modalidades distintas.
  const l = { ...linea(), oferta_id: oferta.id, oferta_version: oferta.version, presentacion: oferta.presentacion, contenido: oferta.cantidad, unidad_medida_id: 2 };
  assert.throws(() => s.calcularAdquisicion({ ...datos, grupos: [grupo(1, 'presencial', l), grupo(1, 'domicilio', l)] }), /ya está incorporada/);
  const guardada = s.guardarAdquisicion({ ...datos, clave_operacion: clave(), grupos: [grupo(1, 'domicilio', l)] }, actor).compras[0];
  assert.equal(guardada.entrega_estimada_dias, 0);
  p.guardarOferta(oferta.id, { ...ofertaDatos, version: oferta.version, entrega_estimada_dias: 9 });
  assert.equal(s.obtener(guardada.id).entrega_estimada_dias, 0);
  assert.equal(s.obtener(guardada.id).lineas[0].entrega_estimada_dias, 0);
  assert.throws(() => db.prepare('DELETE FROM adquisicion_compras WHERE compra_id=?').run(guardada.id), /borrar/);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  db.close(); db = new DatabaseSync(ruta); funciones();
  assert.equal(crearServicioCompras(db).obtener(guardada.id).entrega_estimada_dias, 0);
  const f = new DatabaseSync(':memory:');
  try {
    f.function('clave_categoria', { deterministic: true }, claveCategoria);
    migrarBase(f); migrarInventario(f); migrarProveedores(f); migrarCompras(f);
    f.exec(`CREATE TRIGGER fallo_version BEFORE INSERT ON migraciones_qente WHEN NEW.version='QENTE-008-FIX-01'
      BEGIN SELECT RAISE(ABORT,'Fallo de migración'); END`);
    assert.throws(() => migrarComprasFix(f), /Fallo de migración/);
    assert.equal(f.prepare("SELECT count(*) n FROM pragma_table_info('compras') WHERE name='modalidad'").get().n, 0);
  } finally { f.close(); }
  console.log('Integridad FIX-01: migración conservadora/rollback/idempotencia, registro agrupado atómico, recepción selectiva, duplicados, NULL/cero, snapshots y reapertura persistente OK.');
  console.log(`Base aislada conservada: ${carpeta}`);
} finally { db.close(); }
