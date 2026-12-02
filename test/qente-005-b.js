/**
 * Comprobaciones técnicas aisladas de QENTE-005-B. Sin navegador ni suites generales.
 * Ejecutar desde la raíz: node test/qente-005-b.js
 */
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const temporal = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode') : tmpdir();
const dir = await mkdtemp(path.join(temporal, 'qente-005-b-'));
process.env.DB_PATH = path.join(dir, 'aislada.db');
process.env.ADMIN_TOKEN = randomBytes(32).toString('hex');
process.env.NODE_ENV = 'test';
process.env.PEDIDOS_PUBLICOS = 'false';

// Esquema comercial anterior: no utiliza la migración nueva para fabricar el legado.
const legado = new DatabaseSync(process.env.DB_PATH);
legado.exec(`CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,nombre TEXT NOT NULL,descripcion TEXT NOT NULL DEFAULT '',
  precio REAL NOT NULL,categoria TEXT NOT NULL,imagen TEXT NOT NULL DEFAULT '',
  disponible INTEGER NOT NULL DEFAULT 1,destacado INTEGER NOT NULL DEFAULT 0,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE categorias_insumo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,nombre TEXT NOT NULL UNIQUE COLLATE NOCASE,
  estado INTEGER NOT NULL DEFAULT 1 CHECK(estado IN(0,1))
);
INSERT INTO categorias_insumo(id,nombre) VALUES (7,'Café'),(8,'Otros');`);
const insertar = legado.prepare('INSERT INTO productos(nombre,precio,categoria,imagen,disponible) VALUES (?,?,?,?,?)');
for (let n = 1; n <= 23; n++) {
  insertar.run(`Legado ${String(n).padStart(2, '0')}`, n === 1 ? 1.234 : 10.25,
    n % 2 ? ' Café ' : 'CAFÉ', n <= 2 ? `/img/legada-${n}.jpg` : '', n === 2 ? 0 : 1);
}
const originales = legado.prepare('SELECT * FROM productos ORDER BY id').all();
legado.close();
let { db } = require('../server/db');
let servidor;
try {
  const { migrarCatalogo } = require('../server/migrations/catalogo');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM productos').get().n, 23);
  for (const original of originales) {
    const actual = db.prepare('SELECT * FROM productos WHERE id=?').get(original.id);
    for (const campo of ['id', 'nombre', 'descripcion', 'precio', 'imagen', 'disponible', 'destacado', 'creado_en']) assert.equal(actual[campo], original[campo]);
    assert.equal(actual.estado, 1);
    assert.equal(actual.tipo, null);
    assert.ok(actual.categoria_id);
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM categorias_producto').get().n, 1);
  assert.equal(db.prepare('SELECT id FROM categorias_insumo WHERE nombre=?').get('Café').id, 7);
  const snapshot = db.prepare('SELECT * FROM productos ORDER BY id').all();
  migrarCatalogo(db);
  assert.deepEqual(db.prepare('SELECT * FROM productos ORDER BY id').all(), snapshot);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM migraciones_qente').get().n, 1);
  // Un legado conflictivo cancela toda la migración, sin dejar columnas parciales.
  const conflicto = new DatabaseSync(':memory:');
  conflicto.exec(`CREATE TABLE productos(id INTEGER PRIMARY KEY,nombre TEXT,categoria TEXT,precio REAL);
    CREATE TABLE categorias_insumo(id INTEGER PRIMARY KEY,nombre TEXT,estado INTEGER);
    CREATE TABLE insumos(id INTEGER PRIMARY KEY,categoria_id INTEGER,estado INTEGER);
    INSERT INTO categorias_insumo VALUES(1,'Café',1);
    INSERT INTO productos VALUES(1,'Legado','',1);`);
  assert.throws(() => migrarCatalogo(conflicto), /categoría comercial inválida/);
  assert.equal(conflicto.prepare('PRAGMA table_info(productos)').all().some((c) => c.name === 'estado'), false);
  assert.equal(conflicto.prepare("SELECT name FROM sqlite_master WHERE name='categorias_producto'").get(), undefined);
  conflicto.close();
  console.log('OK migración: conservación, tipos sin asignar, categorías normalizadas, idempotencia y rollback.');

  const express = require('express');
  const app = express();
  app.use(express.json());
  app.use('/api/admin/inventario', require('../server/routes/inventario'));
  app.use('/api/admin', require('../server/routes/admin'));
  app.use('/api/productos', require('../server/routes/productos'));
  app.use('/api/pedidos', require('../server/routes/pedidos'));
  app.use((error, _req, res, _next) => { console.error(error); res.status(500).json({ error: 'Error interno.' }); });
  servidor = app.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  const base = `http://127.0.0.1:${servidor.address().port}`;
  async function pedir(ruta, metodo = 'GET', cuerpo, token = process.env.ADMIN_TOKEN) {
    const respuesta = await fetch(base + ruta, {
      method: metodo, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
    });
    return { status: respuesta.status, datos: await respuesta.json() };
  }
  const rutas = [
    ['/api/admin/productos','GET'], ['/api/admin/productos/resumen','GET'], ['/api/admin/productos/1','GET'],
    ['/api/admin/productos','POST'], ['/api/admin/productos/1','PUT'], ['/api/admin/productos/1/estado','PATCH'],
    ['/api/admin/productos/1','DELETE'],
    ...['/api/admin/categorias-productos', '/api/admin/inventario/categorias'].flatMap((r) =>
      [[r,'GET'],[r,'POST'],[`${r}/7`,'PUT'],[`${r}/7/estado`,'PATCH'],[`${r}/7`,'DELETE']]),
  ];
  for (const [ruta, metodo] of rutas) {
    assert.equal((await pedir(ruta,metodo,metodo==='GET'?undefined:{},'')).status,401);
    assert.equal((await pedir(ruta,metodo,metodo==='GET'?undefined:{},'incorrecto')).status,403);
  }
  console.log('OK autenticación: 17 operaciones protegidas sin credencial y con token inválido.');

  const catCom = '/api/admin/categorias-productos';
  const catInv = '/api/admin/inventario/categorias';
  for (const ruta of [catCom, catInv]) {
    assert.equal((await pedir(ruta,'POST',{nombre:'   '})).status,400);
    const creada = await pedir(ruta,'POST',{nombre:'  Categoría   Ñueva  '});
    assert.equal(creada.status,201);
    const id = creada.datos.id;
    assert.equal(creada.datos.nombre,'Categoría Ñueva');
    assert.equal((await pedir(ruta,'POST',{nombre:'CATEGORÍA ÑUEVA'})).status,409);
    assert.equal((await pedir(`${ruta}/${id}`,'PUT',{nombre:'Nombre editado'})).status,200);
    assert.equal((await pedir(`${ruta}/${id}/estado`,'PATCH',{estado:0})).status,200);
    assert.equal((await pedir(ruta,'POST',{nombre:' NOMBRE EDITADO '})).status,409);
    assert.equal((await pedir(`${ruta}/${id}/estado`,'PATCH',{estado:1})).status,200);
    assert.equal((await pedir(`${ruta}/${id}`,'DELETE',{})).status,405);
  }
  const categoria = (await pedir(catCom)).datos.find((c) => c.nombre==='Café');
  assert.equal((await pedir(`${catCom}/${categoria.id}/estado`,'PATCH',{estado:0})).status,409);
  const datos = {nombre:'Nuevo comercial',categoria_id:categoria.id,precio:'10.99',tipo:'directo',estado:1,imagen:'https://example.com/cafe.jpg'};
  for (const invalido of [
    {...datos,nombre:''},{...datos,precio:-1},{...datos,precio:'1.005'},
    {...datos,precio:'Infinity'},{...datos,precio:null},{...datos,precio:1e10},
    {...datos,tipo:'inventado'},{...datos,tipo:null},{...datos,estado:2},{...datos,categoria_id:9999},
    {...datos,imagen:'data:image/png;base64,abc'},{...datos,imagen:'/img/nueva.jpg'},
  ]) assert.equal((await pedir('/api/admin/productos','POST',invalido)).status,400);
  const creado = await pedir('/api/admin/productos','POST',datos);
  assert.equal(creado.status,201);
  assert.equal(creado.datos.precio,10.99);
  assert.equal(creado.datos.tipo,'directo');
  assert.equal((await pedir('/api/admin/productos/2','PUT',{descripcion:'Edición sin cambiar imagen'})).datos.imagen,'/img/legada-2.jpg');
  const idNuevo = creado.datos.id;
  assert.equal((await pedir(`/api/admin/productos/${idNuevo}`,'PUT',{precio:'0.10',tipo:'preparado'})).datos.precio,0.1);
  // No perder relaciones ni snapshots al retirar el producto.
  db.prepare("INSERT INTO pedidos(cliente,total) VALUES('Control aislado',10.99)").run();
  db.prepare('INSERT INTO pedido_items(pedido_id,producto_id,nombre,precio,cantidad) VALUES(1,?,?,?,1)').run(idNuevo,'Snapshot original',10.99);
  assert.equal((await pedir(`/api/admin/productos/${idNuevo}`,'DELETE',{})).status,200);
  assert.equal(db.prepare('SELECT estado FROM productos WHERE id=?').get(idNuevo).estado,0);
  assert.equal(db.prepare('SELECT producto_id FROM pedido_items WHERE pedido_id=1').get().producto_id,idNuevo);
  assert.equal((await pedir(`/api/productos/${idNuevo}`)).status,404);
  assert.equal((await pedir(`/api/admin/productos/${idNuevo}/estado`,'PATCH',{estado:1})).status,200);
  assert.equal((await pedir(`${catCom}/${categoria.id}`,'PUT',{nombre:'Café renovado'})).status,200);
  assert.equal((await pedir('/api/productos/1')).datos.categoria,'Café renovado');
  assert.equal(db.prepare('SELECT nombre,precio FROM pedido_items WHERE pedido_id=1').get().nombre,'Snapshot original');
  // La categoría vacía/inactiva no es asignable; conserva relaciones históricas.
  const libre = (await pedir(catCom,'POST',{nombre:'Categoría libre'})).datos;
  await pedir(`${catCom}/${libre.id}/estado`,'PATCH',{estado:0});
  assert.equal((await pedir('/api/admin/productos','POST',{...datos,categoria_id:libre.id})).status,400);
  assert.equal((await pedir(`/api/admin/productos/${idNuevo}`,'PUT',{categoria_id:libre.id})).status,400);
  assert.throws(()=>db.prepare('DELETE FROM productos WHERE id=?').run(idNuevo));
  assert.throws(()=>db.prepare('DELETE FROM categorias_producto WHERE id=?').run(libre.id));
  // Reactivar una asociación histórica exige primero una categoría activa.
  await pedir(`${catCom}/${libre.id}/estado`,'PATCH',{estado:1});
  const historico = (await pedir('/api/admin/productos','POST',{...datos,nombre:'Histórico inactivo',categoria_id:libre.id,estado:0})).datos;
  await pedir(`${catCom}/${libre.id}/estado`,'PATCH',{estado:0});
  assert.equal((await pedir(`/api/admin/productos/${historico.id}/estado`,'PATCH',{estado:1})).status,409);
  await pedir(`${catCom}/${libre.id}/estado`,'PATCH',{estado:1});
  assert.equal((await pedir(`/api/admin/productos/${historico.id}/estado`,'PATCH',{estado:1})).status,200);
  console.log('OK categorías/productos: nombres, duplicados Unicode, bajas, reactivación, validaciones, imágenes, precios e históricos.');

  const articulo = (await pedir('/api/admin/inventario/insumos','POST',{
    nombre:'Artículo de control',categoria_id:7,unidad_medida_id:1,stock_inicial:0,stock_minimo:2,imagen_url:'https://example.com/legada.jpg',
  })).datos;
  assert.ok(articulo.id);
  assert.equal((await pedir(`${catInv}/7/estado`,'PATCH',{estado:0})).status,409);
  await pedir(`${catInv}/7`,'PUT',{nombre:'Inventario renombrado'});
  assert.equal((await pedir(`/api/admin/inventario/insumos/${articulo.id}`)).datos.categoria,'Inventario renombrado');
  assert.equal((await pedir(`/api/admin/inventario/insumos/${articulo.id}`)).datos.imagen_url,'https://example.com/legada.jpg');
  assert.equal((await pedir('/api/admin/inventario/resumen')).datos.indicadores.sin_stock,1);
  const invInactiva = (await pedir(catInv,'POST',{nombre:'Inventario inactivo'})).datos;
  await pedir(`${catInv}/${invInactiva.id}/estado`,'PATCH',{estado:0});
  assert.equal((await pedir('/api/admin/inventario/insumos','POST',{
    nombre:'No registrar',categoria_id:invInactiva.id,unidad_medida_id:1,stock_inicial:0,stock_minimo:0,
  })).status,400);
  assert.equal(db.prepare('SELECT nombre FROM categorias_producto WHERE id=?').get(categoria.id).nombre,'Café renovado');
  console.log('OK inventario: independencia, relaciones intactas, nombres actualizados y alertas preservadas.');

  for (let n=1;n<=18;n++) {
    const respuesta = await pedir('/api/admin/productos','POST',{
      nombre:`Página ${String(n).padStart(2,'0')}`,categoria_id:categoria.id,
      precio:'1.20',tipo:n%2?'directo':'preparado',estado:n%3?1:0,
    });
    assert.equal(respuesta.status,201);
  }
  const filtro = `q=P%C3%A1gina&categoria_id=${categoria.id}&tipo=directo&estado=1&limite=3`;
  const esperados = db.prepare("SELECT id FROM productos WHERE nombre LIKE 'Página%' AND tipo='directo' AND estado=1 ORDER BY nombre COLLATE NOCASE,id").all().map((r)=>r.id);
  const primera = (await pedir(`/api/admin/productos?${filtro}&pagina=1`)).datos;
  const segunda = (await pedir(`/api/admin/productos?${filtro}&pagina=2`)).datos;
  assert.equal(primera.total,esperados.length);
  assert.deepEqual([...primera.datos,...segunda.datos].map((r)=>r.id),esperados);
  assert.equal((await pedir('/api/admin/productos')).datos.datos.length,10);
  assert.equal((await pedir('/api/admin/productos?limite=51')).status,400);
  assert.equal((await pedir('/api/admin/productos?estado=2')).status,400);
  assert.equal((await pedir('/api/admin/productos?q=%25%27%20OR%201%3D1')).datos.total,0);
  assert.equal((await pedir('/api/admin/productos?tipo=sin_clasificar')).datos.total,23);
  const ultima = (await pedir(`/api/admin/productos?${filtro}&pagina=999`)).datos;
  assert.equal(ultima.pagina,ultima.paginas);
  // La última página queda vacía tras desactivar su último registro.
  const cola = (await pedir('/api/admin/productos','POST',{...datos,nombre:'Control última página'})).datos;
  await pedir(`/api/admin/productos/${cola.id}/estado`,'PATCH',{estado:0});
  const vacia = (await pedir('/api/admin/productos?q=Control%20%C3%BAltima%20p%C3%A1gina&estado=1&pagina=9')).datos;
  assert.equal(vacia.total,0);
  assert.equal(vacia.pagina,1);
  assert.equal((await pedir('/api/admin/productos?q=inexistente')).datos.total,0);
  const publico = (await pedir('/api/productos')).datos;
  assert.ok(Array.isArray(publico));
  assert.ok(publico.every((p)=>db.prepare('SELECT estado FROM productos WHERE id=?').get(p.id).estado===1));
  assert.equal((await pedir('/api/pedidos','POST',{cliente:'No crear',items:[]})).status,403);
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
  console.log('OK filtros/paginación: combinación, orden, límites, sin clasificar, páginas válidas y contrato público.');
  // Reabrir como en un reinicio: no reaparecen categorías iniciales renombradas.
  await new Promise((resolve)=>servidor.close(resolve));
  servidor = null;
  const categoriasAntes = db.prepare('SELECT * FROM categorias_insumo ORDER BY id').all();
  db.close();
  delete require.cache[require.resolve('../server/db')];
  db = require('../server/db').db;
  assert.deepEqual(db.prepare('SELECT * FROM categorias_insumo ORDER BY id').all(),categoriasAntes);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM pedido_items').get().n,1);
  const arranque = spawnSync(process.execPath, ['-e', `
    const assert=require('node:assert/strict');
    require('./server/seed').sembrar();
    const {db}=require('./server/db');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM productos').get().n,21);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM categorias_producto').get().n,4);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM productos WHERE tipo IS NULL').get().n,21);
    db.close();
  `], { env: { ...process.env, DB_PATH: path.join(dir,'arranque.db') }, encoding: 'utf8' });
  assert.equal(arranque.status,0,arranque.stderr);
  console.log(`OK reinicio. Base aislada de comprobación: ${process.env.DB_PATH}`);
} finally {
  if (servidor) await new Promise((resolve)=>servidor.close(resolve));
  db.close();
}
