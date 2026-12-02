/**
 * Verificación del frontend con un navegador real (Chrome headless).
 * Comprueba que cada página renderiza sin errores de consola y que el
 * flujo de pedido funciona de principio a fin.
 */
import puppeteer from 'puppeteer-core';
import { mkdir } from 'node:fs/promises';
import config from '../server/config.js';
import seguridad from '../server/seguridad-pruebas.js';

const basePruebas = seguridad.validarBasePruebas(config);

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = `http://localhost:${config.port}`;
const CAPTURAS = 'test/capturas';
const configuracionRespuesta = await fetch(`${BASE}/api/configuracion`);
if (configuracionRespuesta.headers.get('X-Qente-Test-DB') !== basePruebas) {
  throw new Error('El servidor no utiliza la misma base temporal de pruebas. No se enviarán escrituras.');
}
const { pedidosPublicos } = await configuracionRespuesta.json();

await mkdir(CAPTURAS, { recursive: true });

const resultados = [];
let fallos = 0;

function registrar(nombre, ok, detalle = '') {
  resultados.push({ nombre, ok, detalle });
  if (!ok) fallos++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${nombre}${detalle ? ` — ${detalle}` : ''}`);
}

const navegador = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});

/** Crea una página que captura errores de consola y de red. */
async function nuevaPagina() {
  const pagina = await navegador.newPage();
  await pagina.setViewport({ width: 1360, height: 900 });

  const errores = [];
  // Permite marcar ventanas en las que un error es esperado a propósito
  // (por ejemplo, el 403 del test de token incorrecto).
  let ignorarErrores = false;

  pagina.on('console', (msg) => {
    if (msg.type() === 'error' && !ignorarErrores) errores.push(`console: ${msg.text()}`);
  });
  pagina.on('pageerror', (err) => {
    if (!ignorarErrores) errores.push(`pageerror: ${err.message}`);
  });
  pagina.on('requestfailed', (req) => {
    // Las fuentes de Google pueden fallar sin internet; no es crítico.
    if (!req.url().includes('fonts.g') && !ignorarErrores) {
      errores.push(`requestfailed: ${req.url()}`);
    }
  });

  return {
    pagina,
    errores,
    ignorar: (valor) => { ignorarErrores = valor; },
  };
}

// ============================================================ Portada ===
console.log('\n── Portada (/index.html) ──');
{
  const { pagina, errores } = await nuevaPagina();
  await pagina.goto(`${BASE}/index.html`, { waitUntil: 'networkidle2', timeout: 30000 });

  const titulo = await pagina.title();
  registrar('Título correcto', titulo.includes('Qente'), titulo);

  const destacados = await pagina.$$eval('#destacados .card', (n) => n.length);
  registrar('Destacados cargados desde la API', destacados > 0, `${destacados} tarjetas`);

  const nombres = await pagina.$$eval('#destacados .card h3', (n) => n.map((x) => x.textContent));
  registrar('Destacados tienen nombres reales', nombres.every((n) => n && n.length > 2), nombres.join(', '));

  const spinner = await pagina.$('#destacados .spinner');
  registrar('No queda spinner de carga', spinner === null);

  await pagina.screenshot({ path: `${CAPTURAS}/01-portada.png`, fullPage: true });
  registrar('Sin errores de consola', errores.length === 0, errores.join(' | '));
  await pagina.close();
}

// ============================================================== Menú ===
console.log('\n── Menú (/menu.html) ──');
{
  const { pagina, errores } = await nuevaPagina();
  await pagina.goto(`${BASE}/menu.html`, { waitUntil: 'networkidle2', timeout: 30000 });

  const total = await pagina.$$eval('#productos .producto', (n) => n.length);
  registrar('Productos renderizados', total === 21, `${total} de 21`);

  const chips = await pagina.$$eval('#filtros .chip', (n) => n.map((c) => c.textContent.trim()));
  registrar('Chips de categoría generados', chips.length === 5, chips.join(' | '));

  // Filtrar por categoría
  await pagina.click('.chip[data-categoria="Repostería"]');
  await new Promise((r) => setTimeout(r, 300));
  const reposteria = await pagina.$$eval('#productos .producto', (n) => n.length);
  registrar('Filtro por categoría funciona', reposteria === 5, `${reposteria} de repostería`);

  // Buscador
  await pagina.click('.chip[data-categoria="Todas"]');
  await pagina.type('#busqueda', 'latte');
  await new Promise((r) => setTimeout(r, 400));
  const busqueda = await pagina.$$eval('#productos .producto', (n) => n.length);
  registrar('Buscador funciona', busqueda === 3, `${busqueda} resultados para "latte"`);

  await pagina.screenshot({ path: `${CAPTURAS}/02-menu.png`, fullPage: true });
  registrar('Sin errores de consola', errores.length === 0, errores.join(' | '));
  await pagina.close();
}

// ================================================== Flujo de pedido ===
console.log('\n── Flujo completo de pedido ──');
if (pedidosPublicos) {
  const { pagina, errores } = await nuevaPagina();
  await pagina.goto(`${BASE}/menu.html`, { waitUntil: 'networkidle2', timeout: 30000 });

  // Agregar dos productos distintos
  const botones = await pagina.$$('#productos [data-agregar]:not([disabled])');
  await botones[0].click();
  await new Promise((r) => setTimeout(r, 250));
  await botones[2].click();
  await new Promise((r) => setTimeout(r, 250));

  const contador = await pagina.$eval('.carrito-btn__contador', (n) => n.textContent);
  registrar('Contador del carrito actualizado', contador === '2', `contador = ${contador}`);

  // Abrir el carrito
  await pagina.click('.carrito-btn');
  await new Promise((r) => setTimeout(r, 450));
  const abierto = await pagina.$eval('.carrito-panel', (n) => n.classList.contains('abierto'));
  registrar('Panel del carrito se abre', abierto);

  const itemsRender = await pagina.$$eval('.carrito-item', (n) => n.length);
  registrar('Items en el carrito', itemsRender === 2, `${itemsRender} items`);

  const totalTexto = await pagina.$eval('.carrito-total strong', (n) => n.textContent);
  registrar('Total del carrito calculado', /\d/.test(totalTexto), totalTexto);

  await pagina.screenshot({ path: `${CAPTURAS}/03-carrito.png` });

  // Continuar con el pedido
  await pagina.click('.carrito-finalizar');
  await new Promise((r) => setTimeout(r, 500));
  const modalAbierto = await pagina.$eval('.modal-overlay', (n) => n.classList.contains('abierto'));
  registrar('Modal de checkout se abre', modalAbierto);

  const formPresente = await pagina.$('#form-pedido');
  registrar('Formulario de checkout presente', formPresente !== null);

  await pagina.screenshot({ path: `${CAPTURAS}/04-checkout.png` });

  // Validación: enviar vacío debe marcar errores
  await pagina.click('#form-pedido button[type="submit"]');
  await new Promise((r) => setTimeout(r, 400));
  const invalidos = await pagina.$$eval('.campo.invalido', (n) => n.length);
  registrar('Validación del formulario bloquea envío vacío', invalidos >= 2, `${invalidos} campos marcados`);

  // Llenar y enviar
  await pagina.type('#cliente', 'Ana Torres');
  await pagina.type('#telefono', '987654321');
  await pagina.click('#form-pedido button[type="submit"]');
  await new Promise((r) => setTimeout(r, 1500));

  const exito = await pagina.$('.exito');
  registrar('Pedido confirmado con pantalla de éxito', exito !== null);

  const codigo = await pagina.$eval('.exito__codigo', (n) => n.textContent.trim()).catch(() => '');
  registrar('Código de pedido generado', /^#\d+$/.test(codigo), codigo);

  const vacio = await pagina.$eval('.carrito-items', (n) => n.textContent.includes('vacío'));
  registrar('Carrito se vacía tras el pedido', vacio);

  await pagina.screenshot({ path: `${CAPTURAS}/05-pedido-confirmado.png` });
  registrar('Sin errores de consola', errores.length === 0, errores.join(' | '));
  await pagina.close();
}

// ============================================================== Admin ===
console.log('\n── Panel de administración (/admin.html) ──');
{
  const { pagina, errores, ignorar } = await nuevaPagina();
  await pagina.goto(`${BASE}/admin.html`, { waitUntil: 'networkidle2', timeout: 30000 });

  const loginVisible = await pagina.$eval('#vista-login', (n) => !n.classList.contains('oculto'));
  registrar('Pantalla de login visible', loginVisible);

  // Credenciales incorrectas — el 401 del servidor es esperado, así que no cuenta
  // como error de consola durante este paso.
  ignorar(true);
  await pagina.type('#usuario', config.adminUsuario);
  await pagina.type('#password', 'password-incorrecto');
  await pagina.click('#form-login button[type="submit"]');
  await new Promise((r) => setTimeout(r, 1200));
  const sigueLogin = await pagina.$eval('#vista-login', (n) => !n.classList.contains('oculto'));
  registrar('Contraseña incorrecta es rechazada', sigueLogin);
  ignorar(false);

  // Credenciales de la cuenta inicial (usar una base desechable).
  await pagina.$eval('#password', (n) => { n.value = ''; });
  await pagina.type('#password', config.adminPassword);
  await pagina.click('#form-login button[type="submit"]');
  await new Promise((r) => setTimeout(r, 1500));

  const panelVisible = await pagina.$eval('#vista-panel', (n) => !n.classList.contains('oculto'));
  registrar('Credenciales correctas dan acceso al panel', panelVisible);

  const stats = await pagina.$$eval('.stat', (n) => n.length);
  registrar('Tarjetas de métricas renderizadas', stats === 6, `${stats} tarjetas`);

  await pagina.screenshot({ path: `${CAPTURAS}/06-admin-resumen.png`, fullPage: true });

  // Pestaña de productos
  await pagina.click('[data-vista="productos"]');
  await new Promise((r) => setTimeout(r, 1200));
  const filas = await pagina.$$eval('#tabla-productos tbody tr', (n) => n.length);
  registrar('Tabla de productos renderizada', filas === 21, `${filas} filas`);

  const thBg = await pagina.$eval('#tabla-productos thead th', (n) => getComputedStyle(n).backgroundColor);
  registrar('Encabezado de tabla en color café', thBg === 'rgb(111, 78, 55)', thBg);

  const thColor = await pagina.$eval('#tabla-productos thead th', (n) => getComputedStyle(n).color);
  registrar('Texto del encabezado en blanco', thColor === 'rgb(255, 255, 255)', thColor);

  await pagina.screenshot({ path: `${CAPTURAS}/07-admin-productos.png`, fullPage: true });

  // Crear producto desde el modal
  await pagina.click('#btn-nuevo-producto');
  await new Promise((r) => setTimeout(r, 400));
  await pagina.type('#p-nombre', 'Producto desde navegador');
  await pagina.type('#p-precio', '18.50');
  await pagina.type('#p-categoria', 'Café');
  await pagina.click('#form-producto button[type="submit"]');
  await new Promise((r) => setTimeout(r, 1500));

  const creado = await pagina.$$eval('#tabla-productos tbody tr', (n) =>
    n.some((f) => f.textContent.includes('Producto desde navegador'))
  );
  registrar('Crear producto desde el panel funciona', creado);

  // Limpiar el producto de prueba para no alterar la base.
  await pagina.evaluate(async () => {
    const productos = await (
      await fetch('/api/productos')
    ).json();
    for (const p of productos.filter((x) => x.nombre === 'Producto desde navegador')) {
      await fetch(`/api/admin/productos/${p.id}`, {
        method: 'DELETE',
      });
    }
  });

  // Pedidos
  await pagina.click('[data-vista="pedidos"]');
  await new Promise((r) => setTimeout(r, 1200));
  const pedidos = await pagina.$$eval('#tabla-pedidos tbody tr', (n) => n.length);
  registrar('Vista de pedidos cargada', pedidos > 0 || await pagina.$eval('#tabla-pedidos', (n) => n.textContent.includes('Todavía no hay pedidos.')), `${pedidos} filas`);

  const selectEstado = await pagina.$('#tabla-pedidos select[data-estado]');
  registrar('Control de cambio de estado consistente', pedidos === 0 || selectEstado !== null);

  await pagina.screenshot({ path: `${CAPTURAS}/08-admin-pedidos.png`, fullPage: true });

  // Mensajes
  await pagina.click('[data-vista="mensajes"]');
  await new Promise((r) => setTimeout(r, 1200));
  const vistaMensajes = await pagina.$eval('#vista-mensajes', (n) => !n.classList.contains('oculto'));
  registrar('Pestaña de mensajes accesible', vistaMensajes);

  registrar('Sin errores de consola', errores.length === 0, errores.join(' | '));
  await pagina.close();
}

// ============================================================ Responsive ===
console.log('\n── Diseño responsive ──');
{
  const { pagina, errores } = await nuevaPagina();
  await pagina.setViewport({ width: 390, height: 844, isMobile: true });

  await pagina.goto(`${BASE}/index.html`, { waitUntil: 'networkidle2', timeout: 30000 });

  const toggleVisible = await pagina.$eval('.menu-toggle', (n) => getComputedStyle(n).display !== 'none');
  registrar('Botón hamburguesa visible en móvil', toggleVisible);

  await pagina.click('.menu-toggle');
  await new Promise((r) => setTimeout(r, 450));
  const navAbierto = await pagina.$eval('.nav', (n) => n.classList.contains('abierto'));
  registrar('Menú móvil se despliega', navAbierto);

  const overflow = await pagina.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1
  );
  registrar('Sin scroll horizontal en móvil', overflow);

  await pagina.screenshot({ path: `${CAPTURAS}/09-movil.png`, fullPage: true });
  registrar('Sin errores de consola', errores.length === 0, errores.join(' | '));
  await pagina.close();
}

await navegador.close();

console.log(`\n  ${resultados.length - fallos} correctas, ${fallos} fallidas\n`);
process.exit(fallos > 0 ? 1 : 0);
