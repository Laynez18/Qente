/**
 * Comprobaciones técnicas de presentaciones, sin navegador.
 * Usa exclusivamente bases aisladas. Ejecutar: node test/qente-005-c.js
 */
import assert from 'node:assert/strict';
import { mkdtemp, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const { migrarCatalogo } = require('../server/migrations/catalogo');
const { migrarPresentaciones } = require('../server/migrations/presentaciones');
const temporal = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA,'Temp','opencode') : tmpdir();
const dir = await mkdtemp(path.join(temporal,'qente-005-c-'));
process.env.DB_PATH = path.join(dir,'aislada.db');
process.env.ADMIN_TOKEN = randomBytes(32).toString('hex');
process.env.NODE_ENV = 'test';
process.env.PEDIDOS_PUBLICOS = 'false';

function crearLegado(archivo, precioInvalido = false) {
  const db = new DatabaseSync(archivo);
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE productos(id INTEGER PRIMARY KEY AUTOINCREMENT,nombre TEXT NOT NULL,
      descripcion TEXT NOT NULL DEFAULT '',precio REAL NOT NULL,categoria TEXT NOT NULL,
      imagen TEXT NOT NULL DEFAULT '',disponible INTEGER NOT NULL DEFAULT 1,
      destacado INTEGER NOT NULL DEFAULT 0,creado_en TEXT NOT NULL DEFAULT(datetime('now')));
    CREATE TABLE categorias_insumo(id INTEGER PRIMARY KEY,nombre TEXT NOT NULL UNIQUE COLLATE NOCASE,estado INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE unidades_medida(id INTEGER PRIMARY KEY,nombre TEXT NOT NULL UNIQUE,abreviatura TEXT NOT NULL UNIQUE);
    CREATE TABLE insumos(id INTEGER PRIMARY KEY,nombre TEXT,categoria_id INTEGER REFERENCES categorias_insumo(id),
      unidad_medida_id INTEGER REFERENCES unidades_medida(id),stock_actual REAL,stock_minimo REAL,
      costo_unitario REAL,imagen_url TEXT,descripcion TEXT,estado INTEGER,creado_en TEXT,actualizado_en TEXT);
    CREATE TABLE pedidos(id INTEGER PRIMARY KEY AUTOINCREMENT,cliente TEXT,tipo TEXT DEFAULT 'recoger',
      telefono TEXT DEFAULT '',direccion TEXT DEFAULT '',notas TEXT DEFAULT '',total REAL,
      estado TEXT DEFAULT 'pendiente',creado_en TEXT DEFAULT(datetime('now')));
    CREATE TABLE pedido_items(id INTEGER PRIMARY KEY,pedido_id INTEGER REFERENCES pedidos(id),
      producto_id INTEGER REFERENCES productos(id),nombre TEXT,precio REAL,cantidad INTEGER);
    INSERT INTO categorias_insumo VALUES(7,'Café',1),(8,'Otros',1);
    INSERT INTO unidades_medida VALUES(1,'kilogramo','kg'),(2,'gramo','g'),(3,'litro','l'),(4,'mililitro','ml'),(5,'unidad','ud');
    INSERT INTO insumos VALUES(7,'Granos de café',7,1,3.75,1,28.50,'https://example.com/granos.jpg','Conservar',1,'2020-01-01','2020-01-01');`);
  const insertar = db.prepare('INSERT INTO productos(nombre,precio,categoria,imagen,descripcion) VALUES(?,?,?,?,?)');
  for (let n=1;n<=23;n++) insertar.run(n===1?'Chocolate caliente':`Producto ${String(n).padStart(2,'0')}`,
    n===1?(precioInvalido?1.234:8.50):n===2?0.10:n+0.25,n%2?'Café':'Repostería',
    `https://example.com/${n}.jpg`,'Descripción conservada');
  db.exec(`INSERT INTO pedidos(cliente,total) VALUES('Histórico',8.50);
    INSERT INTO pedido_items VALUES(1,1,1,'Snapshot histórico',8.50,1)`);
  migrarCatalogo(db);
  db.prepare('UPDATE productos SET estado=0 WHERE id=3').run();
  return db;
}
const tablas = ['productos','categorias_producto','categorias_insumo','unidades_medida','insumos','pedidos','pedido_items'];
const legado = crearLegado(process.env.DB_PATH);
const anteriores = Object.fromEntries(tablas.map((t)=>[t,legado.prepare(`SELECT * FROM ${t} ORDER BY id`).all()]));
legado.close();
const { db } = require('../server/db');
let servidor;
try {
  for (const [tabla,filas] of Object.entries(anteriores)) {
    assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM ${tabla}`).get().n,filas.length);
    filas.forEach((fila)=>{
      const actual=db.prepare(`SELECT * FROM ${tabla} WHERE id=?`).get(fila.id);
      Object.keys(fila).forEach((campo)=>assert.deepEqual(actual[campo],fila[campo],`${tabla}.${campo}`));
    });
  }
  const presentaciones = db.prepare('SELECT * FROM presentaciones_producto ORDER BY id').all();
  assert.equal(presentaciones.length,23);
  assert.ok(presentaciones.every((p)=>p.nombre==='Individual'&&p.cantidad===1&&p.unidad_medida_id===5&&p.estado===1));
  const despues=db.prepare('SELECT * FROM productos ORDER BY id').all();
  migrarPresentaciones(db);
  assert.deepEqual(db.prepare('SELECT * FROM productos ORDER BY id').all(),despues);
  assert.deepEqual(db.prepare('SELECT * FROM presentaciones_producto ORDER BY id').all(),presentaciones);
  const archivos=await readdir(path.join(dir,'backups'));
  const respaldo=new DatabaseSync(path.join(dir,'backups',archivos.find((a)=>a.endsWith('.db'))),{readOnly:true});
  respaldo.function('clave_categoria',{deterministic:true},require('../server/migrations/catalogo').claveCategoria);
  assert.equal(respaldo.prepare("SELECT name FROM sqlite_master WHERE name='presentaciones_producto'").get(),undefined);
  assert.equal(respaldo.prepare('SELECT stock_actual FROM insumos WHERE id=7').get().stock_actual,3.75);
  assert.equal(respaldo.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  respaldo.close();
  const invalida=crearLegado(':memory:',true);
  const precioAntes=invalida.prepare('SELECT precio FROM productos WHERE id=1').get().precio;
  assert.throws(()=>migrarPresentaciones(invalida),/revisar precio/);
  assert.equal(invalida.prepare("SELECT name FROM sqlite_master WHERE name='presentaciones_producto'").get(),undefined);
  assert.equal(invalida.prepare('SELECT precio FROM productos WHERE id=1').get().precio,precioAntes);
  invalida.close();
  // Un fallo de respaldo debe impedir cualquier migración de presentaciones.
  const bloqueadaDir=await mkdtemp(path.join(temporal,'qente-005-c-bloqueada-'));
  const bloqueada=path.join(bloqueadaDir,'base.db');
  crearLegado(bloqueada).close();
  await writeFile(path.join(bloqueadaDir,'backups'),'Esto no es un directorio');
  const fallo=spawnSync(process.execPath,['-e',"require('./server/db')"],{env:{...process.env,DB_PATH:bloqueada},encoding:'utf8'});
  assert.notEqual(fallo.status,0);
  const intacta=new DatabaseSync(bloqueada,{readOnly:true});
  assert.equal(intacta.prepare("SELECT name FROM sqlite_master WHERE name='presentaciones_producto'").get(),undefined);
  assert.equal(intacta.prepare('SELECT imagen FROM productos WHERE id=1').get().imagen,'https://example.com/1.jpg');
  intacta.close();
  console.log('OK respaldo, conservación de productos/imágenes/categorías/artículos, migración idempotente y rollback sin redondeo silencioso.');

  const express=require('express');
  const app=express();
  app.use(express.json());
  app.use('/api/admin',require('../server/routes/admin'));
  app.use('/api/productos',require('../server/routes/productos'));
  app.use('/api/pedidos',require('../server/routes/pedidos'));
  app.use((e,_req,res,_next)=>{console.error(e);res.status(500).json({error:'Error interno'});});
  servidor=app.listen(0,'127.0.0.1');
  await once(servidor,'listening');
  const base=`http://127.0.0.1:${servidor.address().port}`;
  async function pedir(ruta,metodo='GET',datos,token=process.env.ADMIN_TOKEN) {
    const r=await fetch(base+ruta,{method:metodo,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},
      ...(datos===undefined?{}:{body:JSON.stringify(datos)})});
    return {status:r.status,datos:await r.json()};
  }
  const ruta='/api/admin/productos/1/presentaciones';
  const inicial=(await pedir(ruta)).datos;
  const individual=inicial.datos[0].id;
  for (const [url,metodo] of [[ruta,'GET'],[ruta,'POST'],[`${ruta}/${individual}`,'PUT'],
    [`${ruta}/${individual}/estado`,'PATCH'],[`${ruta}/${individual}/predeterminada`,'PATCH'],[`${ruta}/${individual}`,'DELETE']]) {
    assert.equal((await pedir(url,metodo,metodo==='GET'?undefined:{},'')).status,401);
    assert.equal((await pedir(url,metodo,metodo==='GET'?undefined:{},'incorrecto')).status,403);
  }
  const valida={nombre:'Capacidad personalizada',cantidad:200,unidad_medida_id:4,precio:'10.99',estado:1};
  for(const d of [{...valida,nombre:' '},{...valida,cantidad:0},{...valida,cantidad:-1},{...valida,cantidad:null},
    {...valida,cantidad:Infinity},{...valida,cantidad:1.5,unidad_medida_id:5},{...valida,unidad_medida_id:999},
    {...valida,precio:'1.234'},{...valida,precio:-1},{...valida,precio:null},{...valida,precio:Infinity},
    {...valida,estado:2},{...valida,producto_id:2}]) assert.equal((await pedir(ruta,'POST',d)).status,400);
  const nueva=await pedir(ruta,'POST',valida);
  assert.equal(nueva.status,201);
  assert.equal(nueva.datos.precio_centimos,1099);
  const id=nueva.datos.id;
  assert.equal((await pedir(ruta,'POST',{...valida,nombre:' CAPACIDAD   PERSONALIZADA '})).status,409);
  assert.equal((await pedir('/api/admin/productos/2/presentaciones','POST',valida)).status,201);
  assert.equal((await pedir(`/api/admin/productos/2/presentaciones/${id}`,'PUT',{nombre:'No trasladar'})).status,404);
  assert.equal((await pedir(`/api/admin/productos/2/presentaciones/${id}/predeterminada`,'PATCH',{})).status,404);
  assert.equal((await pedir(`${ruta}/${id}`,'PUT',{precio:'0.10',cantidad:250})).datos.precio_centimos,10);
  assert.equal((await pedir(`${ruta}/${id}/predeterminada`,'PATCH',{})).status,200);
  assert.equal((await pedir('/api/productos/1')).datos.precio,0.1);
  assert.equal((await pedir('/api/admin/productos/1','PUT',{precio:'99.00'})).status,409);
  assert.equal((await pedir(`${ruta}/${id}`,'PUT',{precio:'0.29'})).status,200);
  assert.equal(db.prepare('SELECT precio FROM productos WHERE id=1').get().precio,0.29);
  assert.equal((await pedir(`${ruta}/${id}/estado`,'PATCH',{estado:0})).status,200);
  const reasignada=(await pedir(ruta)).datos;
  assert.equal(reasignada.producto.presentacion_predeterminada_id,individual);
  assert.equal(reasignada.producto.precio,8.5);
  assert.equal(reasignada.datos.filter((p)=>p.predeterminada).length,1);
  assert.equal((await pedir(`${ruta}/${individual}/estado`,'PATCH',{estado:0})).status,409);
  assert.equal((await pedir(`${ruta}/${id}/predeterminada`,'PATCH',{})).status,409);
  assert.equal((await pedir(`${ruta}/${id}/estado`,'PATCH',{estado:1})).status,200);
  assert.equal((await pedir(`${ruta}/${id}`,'DELETE',{})).status,405);
  assert.throws(()=>db.prepare('DELETE FROM presentaciones_producto WHERE id=?').run(id));
  assert.throws(()=>db.prepare('UPDATE presentaciones_producto SET producto_id=2 WHERE id=?').run(id));
  assert.throws(()=>db.prepare('UPDATE productos SET precio=999 WHERE id=1').run());
  assert.throws(()=>db.prepare('UPDATE presentaciones_producto SET estado=0 WHERE id=?').run(individual));
  assert.throws(()=>db.prepare('UPDATE presentaciones_producto SET cantidad=1.5 WHERE id=?').run(individual));
  assert.throws(()=>db.prepare('UPDATE presentaciones_producto SET precio_centimos=-1 WHERE id=?').run(id));
  console.log('OK autenticación, cantidades, céntimos, nombres por producto, pertenencia, predeterminada y precio comercial sincronizado.');

  await pedir('/api/admin/productos/1/estado','PATCH',{estado:0});
  await pedir(`${ruta}/${individual}/estado`,'PATCH',{estado:0});
  await pedir(`${ruta}/${id}/estado`,'PATCH',{estado:0});
  assert.equal((await pedir('/api/admin/productos/1/estado','PATCH',{estado:1})).status,409);
  await pedir(`${ruta}/${id}/estado`,'PATCH',{estado:1});
  assert.equal((await pedir('/api/admin/productos/1/estado','PATCH',{estado:1})).status,200);
  const categoria=db.prepare('SELECT categoria_id FROM productos WHERE id=1').get().categoria_id;
  for(let n=1;n<=21;n++) {
    const p=await pedir('/api/admin/productos','POST',{nombre:`Grupo ${String(n).padStart(2,'0')}`,
      categoria_id:categoria,precio:'10.00',tipo:'directo',estado:1});
    assert.equal(p.status,201);
    const l=(await pedir(`/api/admin/productos/${p.datos.id}/presentaciones`)).datos;
    assert.equal(l.datos.length,1);
    assert.equal(l.datos[0].predeterminada,1);
    if(n%2) await pedir(`/api/admin/productos/${p.datos.id}/presentaciones`,'POST',{...valida,precio:'16.00'});
    // Un precio alto inactivo no debe participar del rango.
    await pedir(`/api/admin/productos/${p.datos.id}/presentaciones`,'POST',{...valida,nombre:'Inactiva',precio:'99.00',estado:0});
  }
  const pagina3=(await pedir('/api/admin/productos?q=Grupo&pagina=3')).datos;
  assert.equal(pagina3.total,21);
  assert.equal(pagina3.pagina,3);
  assert.equal(pagina3.datos.length,1); // El contador debe mostrar 21–21 de 21.
  assert.equal((pagina3.pagina-1)*pagina3.limite+1,21);
  for (const [filtro,total] of [['unica',10],['multiples',11]]) {
    const q=`q=Grupo&categoria_id=${categoria}&tipo=directo&estado=1&presentaciones=${filtro}&limite=3`;
    const ids=[];
    for(let p=1;p<=Math.ceil(total/3);p++) {
      const l=(await pedir(`/api/admin/productos?${q}&pagina=${p}`)).datos;
      assert.equal(l.total,total);
      l.datos.forEach((producto)=>{
        assert.equal(producto.minimo_centimos,1000);
        assert.equal(producto.maximo_centimos,filtro==='unica'?1000:1600);
        ids.push(producto.id);
      });
    }
    assert.equal(new Set(ids).size,total);
    const ultima=(await pedir(`/api/admin/productos?${q}&pagina=999`)).datos;
    assert.equal(ultima.pagina,ultima.paginas);
  }
  const vacio=(await pedir('/api/admin/productos?q=Inexistente&pagina=7')).datos;
  assert.equal(vacio.total,0);
  assert.equal(vacio.pagina,1);
  assert.equal((await pedir('/api/admin/productos?presentaciones=incorrecta')).status,400);
  assert.equal((await pedir('/api/admin/productos?limite=51')).status,400);
  const global=(await pedir('/api/admin/productos/resumen')).datos;
  assert.equal(global.presentaciones,db.prepare('SELECT COUNT(*) AS n FROM presentaciones_producto WHERE estado=1').get().n);
  assert.equal((await pedir('/api/pedidos','POST',{cliente:'No crear',items:[]})).status,403);
  for(const tabla of ['categorias_producto','categorias_insumo','unidades_medida','insumos','pedidos','pedido_items']) {
    assert.deepEqual(db.prepare(`SELECT * FROM ${tabla} ORDER BY id`).all(),anteriores[tabla],tabla);
  }
  for(const p of anteriores.productos) assert.equal(db.prepare('SELECT imagen FROM productos WHERE id=?').get(p.id).imagen,p.imagen);
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM productos p WHERE estado=1 AND NOT EXISTS(
    SELECT 1 FROM presentaciones_producto pp WHERE pp.id=p.presentacion_predeterminada_id AND pp.producto_id=p.id AND pp.estado=1)`).get().n,0);
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
  const fresco=spawnSync(process.execPath,['-e',`
    const assert=require('node:assert/strict');
    require('./server/seed').sembrar();
    const {db}=require('./server/db');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM productos').get().n,21);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM presentaciones_producto').get().n,21);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM productos WHERE presentacion_predeterminada_id IS NULL').get().n,0);
    db.close();
  `],{env:{...process.env,DB_PATH:path.join(dir,'arranque.db')},encoding:'utf8'});
  assert.equal(fresco.status,0,fresco.stderr);
  console.log('OK filtros antes de paginar, rangos activos, contadores (incluida última página), reactivación y conservación sin modificar inventario.');
  console.log(`Base aislada: ${process.env.DB_PATH}`);
} finally {
  if(servidor)await new Promise((resolve)=>servidor.close(resolve));
  db.close();
}
