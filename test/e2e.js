/**
 * Prueba de integración: ejecuta el MÓDULO REAL public/js/api.js contra el
 * servidor local, interceptando fetch para usar una URL absoluta y registrar
 * exactamente qué headers envía el navegador.
 */
import assert from 'node:assert/strict';
import config from '../server/config.js';
import seguridad from '../server/seguridad-pruebas.js';

const basePruebas = seguridad.validarBasePruebas(config);

if (!config.adminToken) throw new Error('Configura ADMIN_TOKEN para probar el acceso administrativo.');

const BASE = `http://localhost:${config.port}`;
const llamadas = [];

const fetchReal = globalThis.fetch;

globalThis.fetch = async (url, opciones = {}) => {
  const absoluta = url.startsWith('http') ? url : `${BASE}${url}`;
  const headers = { ...(opciones.headers || {}) };
  llamadas.push({ url, metodo: opciones.method || 'GET', headers, cuerpo: opciones.body });

  // Reproduce el comportamiento real del navegador: si hay body string y no
  // se especifica Content-Type, fetch usa text/plain.
  if (opciones.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'text/plain;charset=UTF-8';
  }

  return fetchReal(absoluta, { ...opciones, headers });
};

const { apiAdmin, apiProductos, apiPedidos, apiMensajes } = await import('../public/js/api.js');

// Token de admin en localStorage (api.js lo lee para el header Authorization).
globalThis.localStorage = {
  _datos: {},
  getItem(k) { return this._datos[k] ?? null; },
  setItem(k, v) { this._datos[k] = String(v); },
  removeItem(k) { delete this._datos[k]; },
};
localStorage.setItem('qente_token', config.adminToken);

const pruebas = [];
function prueba(nombre, fn) {
  pruebas.push({ nombre, fn });
}

const configuracionRespuesta = await fetch(`${BASE}/api/configuracion`);
assert.equal(configuracionRespuesta.headers.get('X-Qente-Test-DB'), basePruebas,
  'El servidor no utiliza la misma base temporal de pruebas. No se enviarán escrituras.');
const { pedidosPublicos } = await configuracionRespuesta.json();
function pruebaPedido(nombre, fn) {
  if (pedidosPublicos) prueba(nombre, fn);
}

if (!pedidosPublicos) {
  prueba('POST /api/pedidos está desactivado en modo vitrina', async () => {
    await assert.rejects(
      () => apiPedidos.crear({ cliente: 'E2E', items: [{ producto_id: 1, cantidad: 1 }] }),
      (err) => err.status === 403
    );
  });
}

// 1. GET productos
prueba('GET /api/productos devuelve lista', async () => {
  const r = await apiProductos.listar();
  assert.ok(r.length > 0, 'Debe devolver productos');
  assert.ok(r[0].nombre, 'Cada producto tiene nombre');
});

// 2. GET admin con token
prueba('GET /api/admin/resumen con token funciona', async () => {
  const r = await apiAdmin.resumen();
  assert.ok(typeof r.productos === 'number', 'Debe incluir productos');
});

// 3. POST admin producto: este es el caso que fallaba antes
prueba('POST /api/admin/productos envia Content-Type application/json', async () => {
  const creado = await apiAdmin.crearProducto({
    nombre: 'Producto de prueba E2E',
    descripcion: 'Creado por el test',
    precio: 12.5,
    categoria: 'Cafe',
    destacado: false,
  });

  const llamada = llamadas.at(-1);
  assert.equal(
    llamada.headers['Content-Type'],
    'application/json',
    'El Content-Type debe ser application/json'
  );
  assert.ok(llamada.headers.Authorization, 'Debe enviar el header Authorization');
  assert.equal(creado.nombre, 'Producto de prueba E2E');
  assert.equal(creado.precio, 12.5);

  // Limpieza
  await apiAdmin.borrarProducto(creado.id);
});

// 4. PUT admin producto
prueba('PUT /api/admin/productos actualiza', async () => {
  const creado = await apiAdmin.crearProducto({
    nombre: 'Temporal', descripcion: '', precio: 5, categoria: 'Cafe',
  });
  const actualizado = await apiAdmin.actualizarProducto(creado.id, { precio: 9.5 });
  assert.equal(actualizado.precio, 9.5);
  await apiAdmin.borrarProducto(creado.id);
});

// 5. PATCH estado de pedido
pruebaPedido('PATCH /api/pedidos/:id/estado cambia el estado', async () => {
  const pedido = await apiPedidos.crear({
    cliente: 'E2E',
    tipo: 'recoger',
    telefono: '999',
    items: [{ producto_id: 1, cantidad: 1 }],
  });

  const llamada = llamadas.at(-1);
  assert.equal(llamada.headers['Content-Type'], 'application/json');

  const actualizado = await apiAdmin.cambiarEstado(pedido.id, 'listo');
  assert.equal(actualizado.estado, 'listo');
});

// 6. POST pedido público
pruebaPedido('POST /api/pedidos calcula el total en el servidor', async () => {
  // El precio esperado se toma del producto real en la BD, no se hardcodea.
  const producto = await apiProductos.obtener(1);
  const cantidad = 3;

  const pedido = await apiPedidos.crear({
    cliente: 'E2E Publico',
    tipo: 'recoger',
    telefono: '999',
    items: [{ producto_id: 1, cantidad }],
  });

  const llamada = llamadas.at(-1);
  assert.equal(llamada.headers['Content-Type'], 'application/json');
  assert.equal(
    pedido.total,
    producto.precio * cantidad,
    `El total debe ser ${producto.precio} x ${cantidad} = ${producto.precio * cantidad}`
  );
  assert.equal(pedido.items[0].precio, producto.precio, 'El item guarda el precio de la BD');
});

// 7. POST mensaje
prueba('POST /api/mensajes registra el mensaje', async () => {
  const r = await apiMensajes.enviar({
    nombre: 'E2E', email: 'e2e@test.com', mensaje: 'Hola desde el test',
  });
  assert.equal(r.ok, true);
});

// 8. Error: token inválido debe lanzar
prueba('Token invalido lanza error 403', async () => {
  localStorage.setItem('qente_token', 'token-falso');
  await assert.rejects(() => apiAdmin.resumen(), (err) => err.status === 403);
  localStorage.setItem('qente_token', config.adminToken);
});

// 9. Error: producto inexistente debe lanzar
pruebaPedido('Producto inexistente lanza error 400', async () => {
  await assert.rejects(
    () => apiPedidos.crear({ cliente: 'X', items: [{ producto_id: 999999, cantidad: 1 }] }),
    (err) => err.status === 400
  );
});

// --- Ejecutar ---
let ok = 0;
let fallos = 0;

for (const { nombre, fn } of pruebas) {
  try {
    await fn();
    console.log(`  PASS  ${nombre}`);
    ok++;
  } catch (err) {
    console.log(`  FAIL  ${nombre}`);
    console.log(`        ${err.message}`);
    fallos++;
  }
}

console.log(`\n  ${ok} correctas, ${fallos} fallidas\n`);
process.exit(fallos > 0 ? 1 : 0);
