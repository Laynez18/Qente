/**
 * Autenticación aislada: inicia su servidor y nunca usa la base del negocio.
 * Uso: npm run test:auth (CHROME_PATH opcional).
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import net from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import puppeteer from 'puppeteer-core';

const temporal = process.env.LOCALAPPDATA
  ? path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode') : tmpdir();
const directorio = await mkdtemp(path.join(temporal, 'qente-auth-'));
const dbPath = path.join(directorio, 'auth.db');
let servidor;
let navegador;
let base;

async function detener() {
  if (servidor && servidor.exitCode === null) {
    const fin = once(servidor, 'exit');
    servidor.kill();
    await fin;
  }
}

async function iniciar(extra = {}) {
  await detener();
  const reserva = net.createServer();
  reserva.listen(0, '127.0.0.1');
  await once(reserva, 'listening');
  const puerto = reserva.address().port;
  await new Promise((resolve) => reserva.close(resolve));
  servidor = spawn(process.execPath, ['server/index.js'], {
    env: {
      ...process.env, PORT: String(puerto), DB_PATH: dbPath,
      ADMIN_TOKEN: '', ADMIN_USUARIO: 'admin', ADMIN_PASSWORD: 'admin',
      PEDIDOS_PUBLICOS: 'false', NODE_ENV: 'test', ...extra,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let salida = '';
  servidor.stderr.on('data', (datos) => { salida += datos; });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(salida || 'Arranque agotado')), 15000);
    servidor.stdout.on('data', (datos) => {
      salida += datos;
      if (salida.includes('Ctrl+C')) {
        clearTimeout(timeout);
        resolve();
      }
    });
    servidor.once('exit', (codigo) => {
      clearTimeout(timeout);
      reject(new Error(`Servidor terminó (${codigo}): ${salida}`));
    });
  });
  base = `http://localhost:${puerto}`;
}

function solicitar(ruta, { metodo = 'GET', datos, cookie, headers = {} } = {}) {
  return fetch(`${base}${ruta}`, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}), ...headers,
    },
    ...(datos === undefined ? {} : { body: JSON.stringify(datos) }),
  });
}

async function login(password = 'admin', opciones = {}) {
  return solicitar('/api/auth/login', {
    metodo: 'POST', datos: { usuario: 'admin', password }, ...opciones,
  });
}

try {
  await iniciar();
  assert.equal(await (await solicitar('/api/auth/sesion')).json(), null);
  assert.equal((await solicitar('/api/admin/resumen')).status, 503);
  assert.equal((await login('incorrecta')).status, 401);
  assert.equal((await solicitar('/api/auth/login', {
    metodo: 'POST', datos: { usuario: {}, password: [] },
  })).status, 400);
  assert.equal((await login('admin', { headers: { Origin: 'https://otro.example' } })).status, 403);
  assert.equal((await login('admin', { headers: { 'Content-Type': 'text/plain' } })).status, 415);

  const respuesta = await login();
  assert.equal(respuesta.status, 200);
  assert.deepEqual(await respuesta.json(), { id: 1, usuario: 'admin', rol: 'superadmin' });
  const setCookie = respuesta.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  assert.match(setCookie, /Max-Age=28800/);
  const cookie = setCookie.match(/qente_sesion=[a-f0-9]{64}/)[0];
  assert.equal((await solicitar('/api/admin/resumen', { cookie })).status, 200);
  assert.equal((await solicitar('/api/admin/resumen', {
    cookie: 'qente_sesion=inventada',
  })).status, 503);
  assert.equal((await solicitar('/api/admin/productos/1', {
    metodo: 'DELETE', cookie, headers: { Origin: 'https://otro.example' },
  })).status, 403);
  assert.equal((await solicitar('/api/auth/logout', {
    metodo: 'POST', cookie, headers: { Origin: 'https://otro.example' },
  })).status, 403);
  assert.equal((await solicitar('/api/pedidos/1/estado', {
    metodo: 'PATCH', datos: { estado: 'listo' },
  })).status, 503);
  // La sesión autoriza también la ruta protegida fuera de /api/admin.
  assert.equal((await solicitar('/api/pedidos/99999/estado', {
    metodo: 'PATCH', cookie, datos: { estado: 'listo' },
  })).status, 404);

  let db = new DatabaseSync(dbPath);
  const admin = db.prepare('SELECT * FROM administradores').get();
  assert.notEqual(admin.password_hash, 'admin');
  assert.equal(admin.password_hash.length, 128);
  const sesion = db.prepare('SELECT * FROM sesiones_admin').get();
  assert.ok(!cookie.includes(sesion.token_hash));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM productos').get().n, 21);
  db.close();
  console.log('PASS API: credenciales, cookie, hash, permisos, origen y datos intactos');

  await iniciar({ ADMIN_PASSWORD: 'no-reemplazar' });
  assert.equal((await solicitar('/api/admin/resumen', { cookie })).status, 200);
  const rotada = await login('admin', { cookie });
  assert.equal(rotada.status, 200);
  const nuevaCookie = rotada.headers.get('set-cookie').match(/qente_sesion=[a-f0-9]{64}/)[0];
  assert.equal(await (await solicitar('/api/auth/sesion', { cookie })).json(), null);
  assert.equal((await solicitar('/api/admin/resumen', { cookie: nuevaCookie })).status, 200);
  assert.equal((await solicitar('/api/auth/logout', {
    metodo: 'POST', cookie: nuevaCookie,
  })).status, 200);
  assert.equal(await (await solicitar('/api/auth/sesion', { cookie: nuevaCookie })).json(), null);
  const expirable = await login();
  const cookieExpirable = expirable.headers.get('set-cookie').match(/qente_sesion=[a-f0-9]{64}/)[0];
  db = new DatabaseSync(dbPath);
  db.prepare('UPDATE sesiones_admin SET expira_en = 0').run();
  db.close();
  assert.equal(await (await solicitar('/api/auth/sesion', { cookie: cookieExpirable })).json(), null);
  assert.equal((await solicitar('/api/admin/resumen', { cookie: cookieExpirable })).status, 401);
  for (let i = 0; i < 5; i++) assert.equal((await login('incorrecta')).status, 401);
  const limitada = await login();
  assert.equal(limitada.status, 429);
  assert.ok(Number(limitada.headers.get('retry-after')) > 0);
  console.log('PASS Sesiones: reinicio, no sobrescritura de cuenta, rotación, cierre, expiración y límite');

  await iniciar({ NODE_ENV: 'production' });
  const produccion = await login('admin', {
    headers: { Origin: base.replace('http:', 'https:'), 'X-Forwarded-Proto': 'https' },
  });
  assert.equal(produccion.status, 200);
  assert.match(produccion.headers.get('set-cookie'), /; Secure/);
  console.log('PASS Railway: cookie Secure y origen HTTPS detrás del proxy');

  await iniciar();
  navegador = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true, args: ['--no-sandbox'],
  });
  const pagina = await navegador.newPage();
  const errores = [];
  pagina.on('pageerror', (error) => errores.push(error.message));
  pagina.on('console', (mensaje) => {
    // El único error de red esperado es el rechazo deliberado del login.
    if (mensaje.type() === 'error' && !mensaje.text().includes('401')) errores.push(mensaje.text());
  });
  await pagina.goto(`${base}/admin.html`, { waitUntil: 'networkidle0' });
  await pagina.type('#usuario', 'admin');
  await pagina.type('#password', 'incorrecta');
  await pagina.click('#form-login button[type="submit"]');
  await pagina.waitForSelector('#login-error', { visible: true });
  assert.match(await pagina.$eval('#login-error', (n) => n.textContent), /incorrectos/);
  await pagina.$eval('#password', (n) => { n.value = ''; });
  await pagina.type('#password', 'admin');
  await pagina.click('#form-login button[type="submit"]');
  await pagina.waitForSelector('#vista-panel', { visible: true });
  await pagina.waitForSelector('#stats .stat');
  assert.equal(await pagina.evaluate(() => localStorage.getItem('qente_token')), null);
  assert.ok(!(await pagina.evaluate(() => document.cookie)).includes('qente_sesion'));
  await pagina.reload({ waitUntil: 'networkidle0' });
  await pagina.waitForSelector('#vista-panel', { visible: true });
  await pagina.click('[data-vista="salir"]');
  await pagina.waitForSelector('#vista-login', { visible: true });
  await pagina.reload({ waitUntil: 'networkidle0' });
  await pagina.waitForSelector('#vista-login', { visible: true });
  assert.equal(await pagina.$eval('#vista-panel', (n) => n.classList.contains('oculto')), true);
  await pagina.setViewport({ width: 390, height: 844 });
  assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  assert.deepEqual(errores, []);
  console.log('PASS UI: login, error, dashboard, recarga, cookie privada, logout y móvil');
  console.log(`Base aislada: ${dbPath}`);
} finally {
  if (navegador) await navegador.close();
  await detener();
}
