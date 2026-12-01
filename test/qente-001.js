/**
 * Regresión aislada de QENTE-001. No usa ni limpia la base de datos del negocio.
 * Uso: npm run test:qente-001
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import puppeteer from 'puppeteer-core';

const directorio = await mkdtemp(path.join(tmpdir(), 'qente-001-'));
const dbPath = path.join(directorio, 'pruebas.db');
const token = randomBytes(32).toString('hex');
let servidor;
let navegador;
let salida = '';

async function detener() {
  if (servidor && servidor.exitCode === null) {
    const fin = once(servidor, 'exit');
    servidor.kill();
    await fin;
  }
}

async function iniciar(habilitados, adminToken = token) {
  await detener();
  const reserva = net.createServer();
  reserva.listen(0, '127.0.0.1');
  await once(reserva, 'listening');
  const puerto = reserva.address().port;
  await new Promise((resolve) => reserva.close(resolve));
  salida = '';
  servidor = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env, PORT: String(puerto), DB_PATH: dbPath,
       ADMIN_TOKEN: adminToken, PEDIDOS_PUBLICOS: habilitados ? 'true' : 'false',
       ADMIN_USUARIO: 'admin', ADMIN_PASSWORD: 'admin', NODE_ENV: 'test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const base = `http://localhost:${puerto}`;
  servidor.stderr.on('data', (datos) => { salida += datos; });
  await new Promise((resolve, reject) => {
    const limite = setTimeout(() => reject(new Error(`Servidor no disponible: ${salida}`)), 15000);
    servidor.stdout.on('data', (datos) => {
      salida += datos;
      if (salida.includes('Ctrl+C')) {
        clearTimeout(limite);
        resolve();
      }
    });
    servidor.once('exit', (codigo) => {
      clearTimeout(limite);
      reject(new Error(`Servidor terminó (${codigo}): ${salida}`));
    });
  });
  return base;
}

async function solicitar(base, ruta, metodo = 'GET', cuerpo, credencial) {
  return fetch(`${base}${ruta}`, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(credencial ? { Authorization: `Bearer ${credencial}` } : {}),
    },
    ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
  });
}

try {
  // Crear un pedido histórico real y después reiniciar en modo vitrina.
  let base = await iniciar(true);
  const productos = await (await solicitar(base, '/api/productos')).json();
  assert.equal(productos.length, 21);
  const datos = { cliente: 'Histórico QENTE-001', items: [{ producto_id: 1, cantidad: 1 }] };
  const creado = await solicitar(base, '/api/pedidos', 'POST', datos);
  assert.equal(creado.status, 201);
  const pedido = await creado.json();
  base = await iniciar(false);

  assert.deepEqual(await (await solicitar(base, '/api/configuracion')).json(), { pedidosPublicos: false });
  assert.equal((await solicitar(base, '/api/pedidos', 'POST', datos)).status, 403);
  assert.equal((await solicitar(base, '/api/pedidos', 'POST', datos, token)).status, 403);
  assert.equal((await solicitar(base, `/api/pedidos/${pedido.id}`)).status, 200);
  const operaciones = [
    ['/api/admin/resumen', 'GET'],
    ['/api/admin/pedidos', 'GET'],
    ['/api/admin/mensajes', 'GET'],
    ['/api/admin/productos', 'POST'],
    ['/api/admin/productos/1', 'PUT'],
    ['/api/admin/productos/1', 'DELETE'],
    ['/api/admin/mensajes/1', 'DELETE'],
    [`/api/pedidos/${pedido.id}/estado`, 'PATCH'],
  ];
  for (const [ruta, metodo] of operaciones) {
    for (const [credencial, estado] of [[undefined, 401], ['incorrecto', 403]]) {
      assert.equal((await solicitar(base, ruta, metodo, metodo === 'GET' ? undefined : {}, credencial)).status, estado);
    }
  }
  assert.equal((await solicitar(base, `/api/pedidos/${pedido.id}/estado`, 'PATCH', { estado: 'listo' }, token)).status, 200);
  assert.equal((await solicitar(base, '/api/admin/pedidos', 'GET', undefined, token)).status, 200);
  console.log('PASS API: bloqueo de creación, autorización de 8 operaciones y pedidos históricos');

  navegador = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--no-sandbox'],
  });
  const pagina = await navegador.newPage();
  const errores = [];
  pagina.on('pageerror', (error) => errores.push(error.message));
  pagina.on('console', (mensaje) => {
    if (mensaje.type() === 'error') errores.push(mensaje.text());
  });
  for (const ruta of ['/', '/menu.html']) {
    await pagina.goto(`${base}${ruta}`, { waitUntil: 'networkidle0' });
    await pagina.waitForSelector(ruta === '/' ? '#destacados .card' : '#productos .producto');
    assert.equal(await pagina.$$eval('[data-agregar]', (nodos) => nodos.length), 0);
    assert.equal(await pagina.$eval('.carrito-btn', (nodo) => getComputedStyle(nodo).display), 'none');
    assert.equal(await pagina.$eval('.carrito-panel', (nodo) => getComputedStyle(nodo).display), 'none');
    assert.equal(await pagina.$eval('.modal-overlay', (nodo) => getComputedStyle(nodo).display), 'none');
    assert.equal(await pagina.$$eval('footer a[href="/admin.html"]', (nodos) => nodos.length), 1);
  }
  await pagina.type('#busqueda', 'latte');
  await pagina.waitForFunction(() => document.querySelectorAll('#productos .producto').length === 3);
  await pagina.$eval('#busqueda', (nodo) => { nodo.value = ''; nodo.dispatchEvent(new Event('input')); });
  await pagina.click('[data-categoria="Repostería"]');
  await pagina.waitForFunction(() => document.querySelectorAll('#productos .producto').length === 5);
  await pagina.setViewport({ width: 390, height: 844 });
  await pagina.click('.menu-toggle');
  assert.equal(await pagina.$eval('.nav', (nodo) => nodo.classList.contains('abierto')), true);
  assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  await pagina.goto(`${base}/`, { waitUntil: 'networkidle0' });
  await pagina.type('#nombre', 'Contacto QENTE-001');
  await pagina.type('#mensaje', 'Consulta de prueba');
  await Promise.all([
    pagina.waitForResponse((respuesta) => respuesta.url().endsWith('/api/mensajes') && respuesta.request().method() === 'POST'),
    pagina.click('#form-contacto button[type="submit"]'),
  ]).then(([respuesta]) => assert.equal(respuesta.status(), 201));
  await pagina.click('footer a[href="/admin.html"]');
  await pagina.waitForSelector('#form-login');
  assert.equal(await pagina.$eval('#vista-panel', (nodo) => getComputedStyle(nodo).display), 'none');
  assert.equal((await pagina.content()).includes('qente-admin-2026'), false);
  await pagina.type('#usuario', 'admin');
  await pagina.type('#password', 'admin');
  await pagina.click('#form-login button[type="submit"]');
  await pagina.waitForSelector('#vista-panel', { visible: true });
  await pagina.waitForSelector('#stats .stat');
  await pagina.reload({ waitUntil: 'networkidle0' });
  await pagina.waitForSelector('#vista-panel', { visible: true });
  await pagina.click('[data-vista="pedidos"]');
  await pagina.waitForSelector('#tabla-pedidos select[data-estado]');
  await Promise.all([
    pagina.waitForResponse((respuesta) => respuesta.request().method() === 'PATCH'),
    pagina.select(`#tabla-pedidos select[data-estado="${pedido.id}"]`, 'preparando'),
  ]).then(([respuesta]) => assert.equal(respuesta.status(), 200));
  await pagina.click('[data-vista="salir"]');
  await pagina.waitForSelector('#vista-login', { visible: true });
  assert.equal(await pagina.$eval('#vista-panel', (nodo) => getComputedStyle(nodo).display), 'none');
  assert.equal(await pagina.evaluate(() => localStorage.getItem('qente_token')), null);
  assert.deepEqual(errores, []);
  console.log('PASS UI: vitrina, filtros, móvil, contacto, enlace, login, acceso persistido, pedidos y salida; sin errores de consola');

  // Reactivación sin reconstrucción del módulo.
  base = await iniciar(true);
  await pagina.goto(`${base}/menu.html`, { waitUntil: 'networkidle0' });
  await pagina.waitForSelector('[data-agregar]');
  assert.notEqual(await pagina.$eval('.carrito-btn', (nodo) => getComputedStyle(nodo).display), 'none');
  await pagina.click('[data-agregar]:not([disabled])');
  await pagina.click('.carrito-btn');
  await pagina.waitForFunction(() => document.querySelector('.carrito-panel').getBoundingClientRect().right <= innerWidth + 1);
  await pagina.click('.carrito-finalizar');
  await pagina.waitForSelector('#form-pedido', { visible: true });
  assert.equal((await solicitar(base, '/api/pedidos', 'POST', datos)).status, 201);
  console.log('PASS Reactivación: botones, carrito, checkout y creación API');

  base = await iniciar(false, '');
  assert.equal((await solicitar(base, '/api/admin/resumen', 'GET', undefined, token)).status, 503);
  assert.equal((await solicitar(base, `/api/pedidos/${pedido.id}/estado`, 'PATCH', { estado: 'listo' }, token)).status, 503);
  const db = new DatabaseSync(dbPath);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM productos').get().n, 21);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM pedidos').get().n, 2);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM mensajes').get().n, 1);
  db.close();
  console.log('PASS Sin ADMIN_TOKEN: acceso cerrado; productos y registros conservados');
  console.log(`Base aislada de pruebas: ${dbPath}`);
} finally {
  if (navegador) await navegador.close();
  await detener();
}
