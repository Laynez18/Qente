'use strict';

/**
 * QENTE-DATA-001 — generador de datos de demostración.
 *
 * Uso:
 *   node scripts/demo.js generar
 *   node scripts/demo.js iniciar
 *   node scripts/demo.js regenerar
 *
 * La base demo es independiente de la operativa. El script exige una ruta con
 * carpeta/nombre "demo" y rechaza ejecutarse en producción o con variables de
 * Railway. Los servicios reales se reutilizan; un reloj SQLite simulado permite
 * fechar cada operación sin alterar triggers ni historia ya escrita.
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const DEMO_POR_DEFECTO = path.join(ROOT, 'data', 'demo', 'qente-demo.db');
const RESP = { id: null, usuario: 'demo' };
const DIAS = 183;
const VENTAS_OBJETIVO = 1500;
const COMPRAS_OBJETIVO = 150;

function ayuda() {
  console.log(`QENTE-DATA-001 — datos de demostración

  node scripts/demo.js generar   [--db <ruta>] [--seed <n>] [--force]
  node scripts/demo.js iniciar   [--db <ruta>] [--port <n>]
  node scripts/demo.js regenerar [--db <ruta>] [--seed <n>]

Por defecto: data/demo/qente-demo.db
La base debe estar en una carpeta o archivo con "demo" en el nombre.
No se permite NODE_ENV=production ni un entorno Railway.`);
}

function leerOpciones(argv) {
  const salida = { seed: 20261203, force: false, db: null, port: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--force') salida.force = true;
    else if (a === '--db') salida.db = argv[++i];
    else if (a === '--seed') salida.seed = Number(argv[++i]);
    else if (a === '--port') salida.port = Number(argv[++i]);
    else if (a.startsWith('--')) throw new Error(`Opción desconocida: ${a}`);
  }
  if (!Number.isSafeInteger(salida.seed) || salida.seed <= 0) throw new Error('--seed debe ser un entero positivo.');
  if (salida.port !== null && (!Number.isInteger(salida.port) || salida.port < 1 || salida.port > 65535)) {
    throw new Error('--port debe estar entre 1 y 65535.');
  }
  return salida;
}

function comprobarEntornoDemo() {
  const config = require('../server/config');
  if (config.produccion) {
    throw new Error('QENTE-DATA-001 no se ejecuta en producción ni en Railway.');
  }
}

function rutaDemo(declarada) {
  comprobarEntornoDemo();
  const config = require('../server/config');
  const absoluta = path.resolve(declarada || process.env.QENTE_DEMO_DB || DEMO_POR_DEFECTO);
  const operativa = path.resolve(process.env.DB_PATH || config.dbPath);
  const segmentos = absoluta.toLowerCase().split(path.sep);
  const nombre = path.basename(absoluta).toLowerCase();
  if (!segmentos.includes('demo') && !nombre.includes('demo')) {
    throw new Error('La base de demostración debe estar en una carpeta "demo" o llevar "demo" en el nombre.');
  }
  if (absoluta === operativa || absoluta === path.resolve(ROOT, 'data', 'qente.db')) {
    throw new Error('La ruta coincide con la base operativa. Genera la demo en otra ubicación.');
  }
  return absoluta;
}

function borrarDemo(ruta) {
  for (const sufijo of ['', '-wal', '-shm']) {
    const archivo = `${ruta}${sufijo}`;
    if (fs.existsSync(archivo)) fs.unlinkSync(archivo);
  }
}

function fechaPeru(instante = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(instante);
}

function sumarDias(fecha, dias) {
  const [y, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
}

function instante(fecha, hora, minuto = 0) {
  const [y, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hora + 5, minuto, 0, 0));
}

function redondear(valor, decimales = 2) {
  return Number(Number(valor).toFixed(decimales));
}

function rngSemilla(semilla) {
  let a = semilla >>> 0;
  return function rng() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function elegir(rng, lista, pesos) {
  const total = pesos.reduce((n, p) => n + p, 0);
  let punto = rng() * total;
  for (let i = 0; i < lista.length; i += 1) {
    punto -= pesos[i];
    if (punto <= 0) return lista[i];
  }
  return lista[lista.length - 1];
}

function clave(prefijo, numero, semilla) {
  return `${prefijo}_${String(numero).padStart(8, '0')}_${semilla}`;
}

// Reloj SQLite de demostración: sustituye "now" durante la generación. Así los
// servicios escriben fechas históricas sin desactivar triggers ni reescribir
// registros inmutables. Las llamadas que no usan "now" se delegan al motor.
function instalarReloj(db) {
  const { DatabaseSync } = require('node:sqlite');
  const nativo = new DatabaseSync(':memory:');
  const FechaNativa = Date;
  let ahora = new FechaNativa().toISOString();
  let milisegundos = new FechaNativa().getTime();
  // Algunos servicios (ventas/caja) usan `new Date()` de JavaScript en lugar de
  // funciones SQLite. Se sustituye sólo durante la generación para que esos
  // sellos históricos también sean simulados.
  const fechaOriginal = global.Date;
  class FechaDemo extends FechaNativa {
    constructor(...args) {
      if (args.length === 0) super(milisegundos);
      else super(...args);
    }
    static now() { return milisegundos; }
  }
  global.Date = FechaDemo;
  const original = (fn, args) => nativo
    .prepare(`SELECT ${fn}(${args.map(() => '?').join(',')}) AS v`)
    .get(...args).v;
  for (const fn of ['strftime', 'datetime', 'date']) {
    db.function(fn, { varargs: true }, (...args) => {
      const valores = args.map((v) => (typeof v === 'string' && v.trim().toLowerCase() === 'now' ? ahora : v));
      return original(fn, valores);
    });
  }
  return {
    fijar(fecha) { ahora = fecha.toISOString(); milisegundos = fecha.getTime(); },
    cerrar() { global.Date = fechaOriginal; nativo.close(); },
  };
}

// 40 insumos. "pack" es la presentación habitual de compra; el costo es por
// unidad base (kg, l o ud) y sólo sirve como referencia inicial.
const INSUMOS = [
  { k: 'cafe', n: 'Café en grano', cat: 'Café', u: 'kg', costo: 42, pack: 3, pp: 'Bolsa de 3 kg' },
  { k: 'cafeDesc', n: 'Café descafeinado', cat: 'Café', u: 'kg', costo: 48, pack: 2, pp: 'Bolsa de 2 kg' },
  { k: 'cacao', n: 'Cacao en polvo', cat: 'Café', u: 'kg', costo: 32, pack: 2, pp: 'Bolsa de 2 kg' },
  { k: 'canela', n: 'Canela molida', cat: 'Café', u: 'kg', costo: 38, pack: 0.5, pp: 'Frasco de 500 g' },
  { k: 'vainilla', n: 'Vainilla en gotas', cat: 'Café', u: 'l', costo: 60, pack: 1, pp: 'Botella de 1 l' },
  { k: 'leche', n: 'Leche entera', cat: 'Lácteos', u: 'l', costo: 4.2, pack: 12, pp: 'Caja de 12 l' },
  { k: 'lecheDes', n: 'Leche deslactosada', cat: 'Lácteos', u: 'l', costo: 4.8, pack: 12, pp: 'Caja de 12 l' },
  { k: 'crema', n: 'Crema de leche', cat: 'Lácteos', u: 'l', costo: 12, pack: 6, pp: 'Caja de 6 l' },
  { k: 'quesoCrema', n: 'Queso crema', cat: 'Lácteos', u: 'kg', costo: 28, pack: 5, pp: 'Bolsa de 5 kg' },
  { k: 'mantequilla', n: 'Mantequilla', cat: 'Lácteos', u: 'kg', costo: 34, pack: 5, pp: 'Bolsa de 5 kg' },
  { k: 'azucarRubia', n: 'Azúcar rubia', cat: 'Endulzantes', u: 'kg', costo: 5, pack: 10, pp: 'Bolsa de 10 kg' },
  { k: 'azucarBlanca', n: 'Azúcar blanca', cat: 'Endulzantes', u: 'kg', costo: 4.5, pack: 10, pp: 'Bolsa de 10 kg' },
  { k: 'siropeVainilla', n: 'Sirope de vainilla', cat: 'Endulzantes', u: 'l', costo: 45, pack: 1, pp: 'Botella de 1 l' },
  { k: 'siropeCaramelo', n: 'Sirope de caramelo', cat: 'Endulzantes', u: 'l', costo: 45, pack: 1, pp: 'Botella de 1 l' },
  { k: 'siropeAvellana', n: 'Sirope de avellana', cat: 'Endulzantes', u: 'l', costo: 48, pack: 1, pp: 'Botella de 1 l' },
  { k: 'miel', n: 'Miel de abeja', cat: 'Endulzantes', u: 'l', costo: 30, pack: 1, pp: 'Botella de 1 l' },
  { k: 'pulpaMaracuya', n: 'Pulpa de maracuyá', cat: 'Frutas', u: 'kg', costo: 18, pack: 5, pp: 'Bolsa de 5 kg' },
  { k: 'pulpaFresa', n: 'Pulpa de fresa', cat: 'Frutas', u: 'kg', costo: 16, pack: 5, pp: 'Bolsa de 5 kg' },
  { k: 'naranja', n: 'Naranja', cat: 'Frutas', u: 'kg', costo: 3.5, pack: 10, pp: 'Caja de 10 kg' },
  { k: 'limon', n: 'Limón', cat: 'Frutas', u: 'kg', costo: 4, pack: 5, pp: 'Bolsa de 5 kg' },
  { k: 'harina', n: 'Harina de trigo', cat: 'Panadería', u: 'kg', costo: 4, pack: 10, pp: 'Bolsa de 10 kg' },
  { k: 'chocolate', n: 'Chocolate 70%', cat: 'Panadería', u: 'kg', costo: 38, pack: 5, pp: 'Bolsa de 5 kg' },
  { k: 'galleta', n: 'Galleta molida', cat: 'Panadería', u: 'kg', costo: 12, pack: 5, pp: 'Bolsa de 5 kg' },
  { k: 'panMasa', n: 'Pan de masa madre', cat: 'Panadería', u: 'ud', costo: 2.5, pack: 20, pp: 'Caja de 20 ud' },
  { k: 'panHamburguesa', n: 'Pan de hamburguesa', cat: 'Panadería', u: 'ud', costo: 1.8, pack: 20, pp: 'Caja de 20 ud' },
  { k: 'jamon', n: 'Jamón cocido', cat: 'Carnes y embutidos', u: 'kg', costo: 22, pack: 5, pp: 'Bolsa de 5 kg' },
  { k: 'pollo', n: 'Pollo cocido', cat: 'Carnes y embutidos', u: 'kg', costo: 18, pack: 5, pp: 'Bolsa de 5 kg' },
  { k: 'tocino', n: 'Tocino', cat: 'Carnes y embutidos', u: 'kg', costo: 26, pack: 3, pp: 'Bolsa de 3 kg' },
  { k: 'vaso12', n: 'Vaso 12 oz', cat: 'Desechables', u: 'ud', costo: 0.25, pack: 100, pp: 'Caja de 100 ud' },
  { k: 'vaso16', n: 'Vaso 16 oz', cat: 'Desechables', u: 'ud', costo: 0.3, pack: 100, pp: 'Caja de 100 ud' },
  { k: 'tapa', n: 'Tapa para vaso', cat: 'Desechables', u: 'ud', costo: 0.12, pack: 100, pp: 'Caja de 100 ud' },
  { k: 'sorbete', n: 'Sorbete', cat: 'Desechables', u: 'ud', costo: 0.05, pack: 100, pp: 'Caja de 100 ud' },
  { k: 'servilleta', n: 'Servilleta', cat: 'Desechables', u: 'ud', costo: 0.02, pack: 500, pp: 'Paquete de 500 ud' },
  { k: 'bolsa', n: 'Bolsa para llevar', cat: 'Desechables', u: 'ud', costo: 0.08, pack: 100, pp: 'Paquete de 100 ud' },
  { k: 'vasoCarton', n: 'Vaso de cartón', cat: 'Desechables', u: 'ud', costo: 0.35, pack: 100, pp: 'Caja de 100 ud' },
  { k: 'te', n: 'Té negro', cat: 'Otros', u: 'kg', costo: 40, pack: 1, pp: 'Bolsa de 1 kg' },
  { k: 'matcha', n: 'Matcha', cat: 'Otros', u: 'kg', costo: 90, pack: 1, pp: 'Bolsa de 1 kg' },
  { k: 'agua', n: 'Agua mineral', cat: 'Otros', u: 'l', costo: 1.2, pack: 12, pp: 'Caja de 12 l' },
  { k: 'jugoNaranja', n: 'Jugo de naranja', cat: 'Otros', u: 'l', costo: 6, pack: 12, pp: 'Caja de 12 l' },
  { k: 'bebidaAlmendra', n: 'Bebida de almendra', cat: 'Otros', u: 'l', costo: 7, pack: 12, pp: 'Caja de 12 l' },
];
// 30 productos y 50 presentaciones. Los 20 primeros llevan dos presentaciones;
// del 21 al 30, una. La receta se define después por clave de producto.
const PRODUCTOS = [
  { k: 'espresso', n: 'Espresso', cat: 'Café caliente', tipo: 'preparado', peso: 3, pres: [
    { nombre: 'Sencillo', cantidad: 30, u: 'ml', precio: 6, peso: 0.85, escala: 1 },
    { nombre: 'Doble', cantidad: 60, u: 'ml', precio: 9, peso: 0.15, escala: 2 } ] },
  { k: 'americano', n: 'Americano', cat: 'Café caliente', tipo: 'preparado', peso: 4, pres: [
    { nombre: 'Regular', cantidad: 250, u: 'ml', precio: 7, peso: 0.82, escala: 1 },
    { nombre: 'Grande', cantidad: 350, u: 'ml', precio: 9, peso: 0.18, escala: 1.4 } ] },
  { k: 'americanoDesc', n: 'Americano descafeinado', cat: 'Café caliente', tipo: 'preparado', peso: 1.2, pres: [
    { nombre: 'Regular', cantidad: 250, u: 'ml', precio: 8, peso: 0.8, escala: 1 },
    { nombre: 'Grande', cantidad: 350, u: 'ml', precio: 10, peso: 0.2, escala: 1.4 } ] },
  { k: 'latte', n: 'Latte', cat: 'Café caliente', tipo: 'preparado', peso: 6, pres: [
    { nombre: 'Regular', cantidad: 250, u: 'ml', precio: 10, peso: 0.78, escala: 1 },
    { nombre: 'Grande', cantidad: 350, u: 'ml', precio: 13, peso: 0.22, escala: 1.4 } ] },
  { k: 'cappuccino', n: 'Cappuccino', cat: 'Café caliente', tipo: 'preparado', peso: 4.5, pres: [
    { nombre: 'Regular', cantidad: 250, u: 'ml', precio: 10, peso: 0.8, escala: 1 },
    { nombre: 'Grande', cantidad: 350, u: 'ml', precio: 13, peso: 0.2, escala: 1.4 } ] },
  { k: 'mocha', n: 'Mocha', cat: 'Café caliente', tipo: 'preparado', peso: 3, pres: [
    { nombre: 'Regular', cantidad: 300, u: 'ml', precio: 12, peso: 0.82, escala: 1 },
    { nombre: 'Grande', cantidad: 400, u: 'ml', precio: 15, peso: 0.18, escala: 1.33 } ] },
  { k: 'flatWhite', n: 'Flat White', cat: 'Café caliente', tipo: 'preparado', peso: 2.5, pres: [
    { nombre: 'Regular', cantidad: 250, u: 'ml', precio: 11, peso: 0.8, escala: 1 },
    { nombre: 'Grande', cantidad: 350, u: 'ml', precio: 14, peso: 0.2, escala: 1.4 } ] },
  { k: 'cortado', n: 'Cortado', cat: 'Café caliente', tipo: 'preparado', peso: 2, pres: [
    { nombre: 'Regular', cantidad: 120, u: 'ml', precio: 6.5, peso: 0.85, escala: 1 },
    { nombre: 'Doble', cantidad: 180, u: 'ml', precio: 8, peso: 0.15, escala: 1.5 } ] },
  { k: 'chai', n: 'Chai Latte', cat: 'Café caliente', tipo: 'preparado', peso: 2.5, pres: [
    { nombre: 'Regular', cantidad: 250, u: 'ml', precio: 11, peso: 0.8, escala: 1 },
    { nombre: 'Grande', cantidad: 350, u: 'ml', precio: 14, peso: 0.2, escala: 1.4 } ] },
  { k: 'coldBrew', n: 'Cold Brew', cat: 'Café frío', tipo: 'preparado', peso: 4, pres: [
    { nombre: 'Regular', cantidad: 350, u: 'ml', precio: 11, peso: 0.8, escala: 1 },
    { nombre: 'Grande', cantidad: 500, u: 'ml', precio: 14, peso: 0.2, escala: 1.43 } ] },
  { k: 'icedLatte', n: 'Iced Latte', cat: 'Café frío', tipo: 'preparado', peso: 3.5, pres: [
    { nombre: 'Regular', cantidad: 350, u: 'ml', precio: 12, peso: 0.8, escala: 1 },
    { nombre: 'Grande', cantidad: 500, u: 'ml', precio: 15, peso: 0.2, escala: 1.43 } ] },
  { k: 'frappe', n: 'Frappé de caramelo', cat: 'Café frío', tipo: 'preparado', peso: 2.5, pres: [
    { nombre: 'Regular', cantidad: 400, u: 'ml', precio: 14, peso: 0.82, escala: 1 },
    { nombre: 'Grande', cantidad: 500, u: 'ml', precio: 17, peso: 0.18, escala: 1.25 } ] },
  { k: 'matcha', n: 'Matcha Latte', cat: 'Café frío', tipo: 'preparado', peso: 2, pres: [
    { nombre: 'Regular', cantidad: 300, u: 'ml', precio: 13, peso: 0.8, escala: 1 },
    { nombre: 'Grande', cantidad: 400, u: 'ml', precio: 16, peso: 0.2, escala: 1.33 } ] },
  { k: 'jugo', n: 'Jugo de naranja', cat: 'Bebidas', tipo: 'preparado', peso: 3, pres: [
    { nombre: 'Vaso', cantidad: 350, u: 'ml', precio: 9, peso: 0.8, escala: 1 },
    { nombre: 'Vaso grande', cantidad: 500, u: 'ml', precio: 12, peso: 0.2, escala: 1.43 } ] },
  { k: 'limonada', n: 'Limonada', cat: 'Bebidas', tipo: 'preparado', peso: 3.5, pres: [
    { nombre: 'Vaso', cantidad: 350, u: 'ml', precio: 8, peso: 0.8, escala: 1 },
    { nombre: 'Vaso grande', cantidad: 500, u: 'ml', precio: 11, peso: 0.2, escala: 1.43 } ] },
  { k: 'smoothie', n: 'Smoothie de fresa', cat: 'Bebidas', tipo: 'preparado', peso: 2, pres: [
    { nombre: 'Vaso', cantidad: 350, u: 'ml', precio: 11, peso: 0.8, escala: 1 },
    { nombre: 'Vaso grande', cantidad: 500, u: 'ml', precio: 14, peso: 0.2, escala: 1.43 } ] },
  { k: 'agua', n: 'Agua mineral', cat: 'Bebidas', tipo: 'directo', peso: 3, pres: [
    { nombre: 'Botella 500 ml', cantidad: 500, u: 'ml', precio: 4, peso: 0.8, escala: 1 },
    { nombre: 'Botella 1 l', cantidad: 1000, u: 'ml', precio: 6, peso: 0.2, escala: 2 } ] },
  { k: 'jugoBotella', n: 'Jugo de naranja embotellado', cat: 'Bebidas', tipo: 'directo', peso: 2, pres: [
    { nombre: 'Botella 350 ml', cantidad: 350, u: 'ml', precio: 6, peso: 0.8, escala: 1 },
    { nombre: 'Botella 1 l', cantidad: 1000, u: 'ml', precio: 10, peso: 0.2, escala: 2.86 } ] },
  { k: 'almendra', n: 'Bebida de almendra', cat: 'Bebidas', tipo: 'directo', peso: 2, pres: [
    { nombre: 'Botella 500 ml', cantidad: 500, u: 'ml', precio: 7, peso: 0.8, escala: 1 },
    { nombre: 'Botella 1 l', cantidad: 1000, u: 'ml', precio: 11, peso: 0.2, escala: 2 } ] },
  { k: 'torta', n: 'Torta de chocolate', cat: 'Repostería', tipo: 'preparado', peso: 4, pres: [
    { nombre: 'Porción', cantidad: 1, u: 'ud', precio: 12, peso: 0.98, escala: 1 },
    { nombre: 'Torta entera', cantidad: 8, u: 'ud', precio: 85, peso: 0.02, escala: 8 } ] },
  { k: 'cheesecake', n: 'Cheesecake de maracuyá', cat: 'Repostería', tipo: 'preparado', peso: 3, pres: [
    { nombre: 'Porción', cantidad: 1, u: 'ud', precio: 13, peso: 1, escala: 1 } ] },
  { k: 'alfajor', n: 'Alfajor de chocolate', cat: 'Repostería', tipo: 'preparado', peso: 3.5, pres: [
    { nombre: 'Unidad', cantidad: 1, u: 'ud', precio: 7, peso: 1, escala: 1 } ] },
  { k: 'galleta', n: 'Galleta de avena', cat: 'Repostería', tipo: 'preparado', peso: 2.5, pres: [
    { nombre: 'Unidad', cantidad: 1, u: 'ud', precio: 6, peso: 1, escala: 1 } ] },
  { k: 'brownie', n: 'Brownie', cat: 'Repostería', tipo: 'preparado', peso: 2.5, pres: [
    { nombre: 'Unidad', cantidad: 1, u: 'ud', precio: 7, peso: 1, escala: 1 } ] },
  { k: 'sandwichJamon', n: 'Sándwich de jamón y queso', cat: 'Salados', tipo: 'preparado', peso: 4, pres: [
    { nombre: 'Simple', cantidad: 1, u: 'ud', precio: 11, peso: 1, escala: 1 } ] },
  { k: 'sandwichPollo', n: 'Sándwich de pollo', cat: 'Salados', tipo: 'preparado', peso: 3.5, pres: [
    { nombre: 'Simple', cantidad: 1, u: 'ud', precio: 12, peso: 1, escala: 1 } ] },
  { k: 'croissantJamon', n: 'Croissant de jamón', cat: 'Salados', tipo: 'preparado', peso: 3, pres: [
    { nombre: 'Simple', cantidad: 1, u: 'ud', precio: 10, peso: 1, escala: 1 } ] },
  { k: 'empanada', n: 'Empanada de pollo', cat: 'Salados', tipo: 'preparado', peso: 2.5, pres: [
    { nombre: 'Simple', cantidad: 1, u: 'ud', precio: 8, peso: 1, escala: 1 } ] },
  { k: 'comboCafeTorta', n: 'Combo Café & Torta', cat: 'Combos', tipo: 'preparado', peso: 2, pres: [
    { nombre: 'Personal', cantidad: 1, u: 'ud', precio: 18, peso: 1, escala: 1 } ] },
  { k: 'comboColdBrownie', n: 'Combo Cold Brew & Brownie', cat: 'Combos', tipo: 'preparado', peso: 1.8, pres: [
    { nombre: 'Personal', cantidad: 1, u: 'ud', precio: 17, peso: 1, escala: 1 } ] },
];

// Ingredientes de la primera presentación. Los productos directos sólo llevan
// un insumo, tal como exige el servicio de recetas.
const RECETAS = {
  espresso: [['cafe', 18, 'g'], ['vaso12', 1, 'ud'], ['tapa', 1, 'ud']],
  americano: [['cafe', 18, 'g'], ['vaso12', 1, 'ud'], ['tapa', 1, 'ud']],
  americanoDesc: [['cafeDesc', 18, 'g'], ['vaso12', 1, 'ud'], ['tapa', 1, 'ud']],
  latte: [['cafe', 18, 'g'], ['leche', 200, 'ml'], ['siropeVainilla', 10, 'ml'], ['vaso12', 1, 'ud'], ['tapa', 1, 'ud']],
  cappuccino: [['cafe', 18, 'g'], ['leche', 150, 'ml'], ['canela', 1, 'g'], ['vaso12', 1, 'ud'], ['tapa', 1, 'ud']],
  mocha: [['cafe', 18, 'g'], ['leche', 180, 'ml'], ['cacao', 15, 'g'], ['siropeAvellana', 15, 'ml'], ['vaso12', 1, 'ud'], ['tapa', 1, 'ud']],
  flatWhite: [['cafe', 18, 'g'], ['lecheDes', 160, 'ml'], ['vainilla', 2, 'ml'], ['vaso12', 1, 'ud'], ['tapa', 1, 'ud']],
  cortado: [['cafe', 18, 'g'], ['leche', 60, 'ml'], ['vaso12', 1, 'ud'], ['tapa', 1, 'ud']],
  chai: [['te', 10, 'g'], ['leche', 180, 'ml'], ['canela', 1, 'g'], ['vaso12', 1, 'ud'], ['tapa', 1, 'ud']],
  coldBrew: [['cafe', 25, 'g'], ['vaso16', 1, 'ud'], ['tapa', 1, 'ud']],
  icedLatte: [['cafe', 18, 'g'], ['leche', 180, 'ml'], ['vaso16', 1, 'ud'], ['tapa', 1, 'ud']],
  frappe: [['cafe', 18, 'g'], ['leche', 150, 'ml'], ['siropeCaramelo', 20, 'ml'], ['crema', 30, 'ml'], ['vaso16', 1, 'ud'], ['tapa', 1, 'ud']],
  matcha: [['matcha', 5, 'g'], ['leche', 200, 'ml'], ['vaso16', 1, 'ud'], ['tapa', 1, 'ud']],
  jugo: [['naranja', 250, 'g'], ['vaso16', 1, 'ud'], ['tapa', 1, 'ud']],
  limonada: [['limon', 100, 'g'], ['azucarBlanca', 20, 'g'], ['vaso16', 1, 'ud'], ['tapa', 1, 'ud']],
  smoothie: [['pulpaFresa', 150, 'g'], ['leche', 150, 'ml'], ['azucarBlanca', 10, 'g'], ['vaso16', 1, 'ud'], ['tapa', 1, 'ud']],
  agua: [['agua', 500, 'ml']],
  jugoBotella: [['jugoNaranja', 350, 'ml']],
  almendra: [['bebidaAlmendra', 500, 'ml']],
  torta: [['harina', 120, 'g'], ['chocolate', 80, 'g'], ['mantequilla', 60, 'g'], ['azucarRubia', 80, 'g'], ['crema', 50, 'ml']],
  cheesecake: [['galleta', 80, 'g'], ['quesoCrema', 150, 'g'], ['azucarBlanca', 60, 'g'], ['pulpaMaracuya', 50, 'g'], ['crema', 50, 'ml'], ['mantequilla', 30, 'g']],
  alfajor: [['harina', 80, 'g'], ['chocolate', 40, 'g'], ['miel', 20, 'ml'], ['mantequilla', 30, 'g'], ['azucarRubia', 20, 'g']],
  galleta: [['harina', 60, 'g'], ['mantequilla', 30, 'g'], ['azucarRubia', 30, 'g'], ['canela', 1, 'g']],
  brownie: [['chocolate', 70, 'g'], ['mantequilla', 50, 'g'], ['azucarRubia', 60, 'g'], ['harina', 50, 'g']],
  sandwichJamon: [['panMasa', 1, 'ud'], ['jamon', 60, 'g'], ['quesoCrema', 40, 'g'], ['mantequilla', 5, 'g']],
  sandwichPollo: [['panHamburguesa', 1, 'ud'], ['pollo', 80, 'g'], ['quesoCrema', 30, 'g'], ['tocino', 15, 'g']],
  croissantJamon: [['panMasa', 1, 'ud'], ['jamon', 50, 'g'], ['quesoCrema', 30, 'g'], ['mantequilla', 10, 'g'], ['tocino', 10, 'g']],
  empanada: [['harina', 80, 'g'], ['pollo', 60, 'g'], ['mantequilla', 20, 'g']],
  comboCafeTorta: [['cafe', 18, 'g'], ['leche', 150, 'ml'], ['harina', 100, 'g'], ['chocolate', 60, 'g'], ['mantequilla', 40, 'g'], ['azucarRubia', 60, 'g'], ['vasoCarton', 1, 'ud'], ['tapa', 1, 'ud']],
  comboColdBrownie: [['cafe', 25, 'g'], ['chocolate', 60, 'g'], ['mantequilla', 40, 'g'], ['azucarRubia', 50, 'g'], ['harina', 40, 'g'], ['vaso16', 1, 'ud'], ['tapa', 1, 'ud']],
};

const COMPLEMENTOS = [
  { cat: 'Café caliente', insumo: 'servilleta', cantidad: 1, u: 'ud' },
  { cat: 'Café frío', insumo: 'sorbete', cantidad: 1, u: 'ud' },
  { cat: 'Café frío', insumo: 'servilleta', cantidad: 1, u: 'ud' },
  { cat: 'Bebidas', insumo: 'servilleta', cantidad: 1, u: 'ud' },
  { cat: 'Repostería', insumo: 'servilleta', cantidad: 1, u: 'ud' },
  { cat: 'Salados', insumo: 'servilleta', cantidad: 1, u: 'ud' },
  { cat: 'Salados', insumo: 'bolsa', cantidad: 1, u: 'ud' },
  { cat: 'Combos', insumo: 'bolsa', cantidad: 1, u: 'ud' },
  { cat: 'Combos', insumo: 'servilleta', cantidad: 1, u: 'ud' },
  { cat: 'Combos', insumo: 'sorbete', cantidad: 1, u: 'ud' },
];
const PRODUCTO_POR_CLAVE = Object.fromEntries(PRODUCTOS.map((p) => [p.k, p]));
const INSUMO_POR_CLAVE = Object.fromEntries(INSUMOS.map((i) => [i.k, i]));

function factorHora(categoria, hora) {
  const tramos = {
    manana: { 'Café caliente': 1.9, 'Café frío': 0.5, Bebidas: 0.6, Repostería: 1.3, Salados: 0.6, Combos: 0.8 },
    mediodia: { 'Café caliente': 0.8, 'Café frío': 1.2, Bebidas: 1.5, Repostería: 0.8, Salados: 1.9, Combos: 1.6 },
    tarde: { 'Café caliente': 1.0, 'Café frío': 1.7, Bebidas: 1.2, Repostería: 1.4, Salados: 0.8, Combos: 1.1 },
    noche: { 'Café caliente': 1.1, 'Café frío': 1.2, Bebidas: 1.0, Repostería: 1.3, Salados: 0.7, Combos: 1.2 },
  };
  const tramo = hora < 11 ? 'manana' : hora < 15 ? 'mediodia' : hora < 19 ? 'tarde' : 'noche';
  return tramos[tramo][categoria] ?? 1;
}

function repartirConteos(pesos, total) {
  const suma = pesos.reduce((n, p) => n + p, 0);
  const crudos = pesos.map((p) => (p / suma) * total);
  const base = crudos.map((n) => Math.floor(n));
  let resto = total - base.reduce((n, v) => n + v, 0);
  const orden = crudos.map((n, i) => ({ i, resto: n - Math.floor(n) })).sort((a, b) => b.resto - a.resto);
  for (let j = 0; resto > 0; j += 1, resto -= 1) base[orden[j % orden.length].i] += 1;
  return base;
}

function planificarVentas(fechas, semilla) {
  const rng = rngSemilla(semilla + 101);
  const [anioInicio, mesInicio] = fechas[0].split('-').map(Number);
  const estacionalidad = [0.9, 1.0, 1.05, 0.98, 1.05, 1.12, 1.22];
  const pesosDia = fechas.map((fecha, indice) => {
    const d = new Date(`${fecha}T12:00:00Z`);
    const dia = d.getUTCDay();
    const factorDia = [1.2, 0.8, 0.85, 0.9, 0.95, 1.1, 1.35][dia];
    const mes = d.getUTCMonth() + 1;
    const delta = Math.max(0, Math.min(6, (d.getUTCFullYear() - anioInicio) * 12 + mes - mesInicio));
    const ruido = 0.9 + 0.2 * Math.sin((indice + 3) / 4.7);
    return factorDia * (estacionalidad[delta] ?? 1) * ruido;
  });
  const conteos = repartirConteos(pesosDia, VENTAS_OBJETIVO);
  const horas = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
  const pesosHora = [3, 5, 6, 4, 3, 5, 3, 2, 3, 5, 5, 4, 3, 2];
  const plan = [];
  for (let d = 0; d < fechas.length; d += 1) {
    const fecha = fechas[d];
    const diaSemana = new Date(`${fecha}T12:00:00Z`).getUTCDay();
    const finDeSemana = diaSemana === 0 || diaSemana === 6;
    const horarios = [];
    for (let n = 0; n < conteos[d]; n += 1) horarios.push(elegir(rng, horas, pesosHora));
    horarios.sort((a, b) => a - b);
    for (let n = 0; n < horarios.length; n += 1) {
      const hora = horarios[n];
      const minuto = [0, 10, 20, 30, 40, 50][Math.floor(rng() * 6)];
      const cantidadLineas = rng() < 0.58 ? 1 : rng() < 0.82 ? 2 : 3;
      const disponibles = PRODUCTOS.slice();
      const lineas = [];
      for (let j = 0; j < cantidadLineas && disponibles.length; j += 1) {
        const pesos = disponibles.map((p) => {
          const extra = finDeSemana && ['Repostería', 'Combos'].includes(p.cat) ? 1.45 : 1;
          return p.peso * factorHora(p.cat, hora) * extra;
        });
        const producto = elegir(rng, disponibles, pesos);
        disponibles.splice(disponibles.indexOf(producto), 1);
        const pres = producto.pres.length > 1 && rng() < (producto.pres[1].peso ?? 0.2) ? 1 : 0;
        const cantidad = rng() < 0.08 && ['Repostería', 'Bebidas'].includes(producto.cat) ? 2 : 1;
        lineas.push({ producto: producto.k, pres, cantidad });
      }
      plan.push({ fecha, hora, minuto, lineas });
    }
  }
  return { plan, conteos };
}

// Demanda total por insumo base. Se usa para stock inicial y para dimensionar
// las compras sin inventar consumo distinto al que producirán las recetas.
function calcularNecesidad(plan) {
  const cantidades = Object.fromEntries(INSUMOS.map((i) => [i.k, 0]));
  const complementosPorCategoria = new Map();
  for (const c of COMPLEMENTOS) {
    if (!complementosPorCategoria.has(c.cat)) complementosPorCategoria.set(c.cat, []);
    complementosPorCategoria.get(c.cat).push(c);
  }
  for (const venta of plan) {
    for (const linea of venta.lineas) {
      const producto = PRODUCTO_POR_CLAVE[linea.producto];
      const presentacion = producto.pres[linea.pres];
      const escala = presentacion.escala ?? 1;
      for (const [insumo, cantidad, unidad] of RECETAS[producto.k]) {
        const base = unidad === 'ud' ? cantidad : cantidad * escala;
        cantidades[insumo] += base * linea.cantidad;
      }
      for (const c of complementosPorCategoria.get(producto.cat) ?? []) {
        cantidades[c.insumo] += c.cantidad * linea.cantidad;
      }
    }
  }
  return Object.fromEntries(Object.entries(cantidades).map(([k, v]) => [k, v / plan.length ? v / DIAS : 0]));
}

function presentacionCantidad(insumo, escala) {
  const cantidad = insumo.u === 'ud' ? insumo.pack : insumo.pack * escala;
  return redondear(cantidad, 3);
}
function crearCategorias(db) {
  const { servicioCategorias } = require('../server/services/categorias');
  const producto = servicioCategorias('productos');
  const inventario = servicioCategorias('inventario');
  const productos = new Map(), insumos = new Map();
  const categoriasProducto = ['Café caliente', 'Café frío', 'Bebidas', 'Repostería', 'Salados', 'Combos'];
  const categoriasInsumo = ['Café', 'Lácteos', 'Endulzantes', 'Frutas', 'Panadería', 'Carnes y embutidos', 'Desechables', 'Otros'];
  for (const nombre of categoriasProducto) {
    const existente = producto.listar().find((c) => c.nombre.toLowerCase() === nombre.toLowerCase());
    productos.set(nombre, existente?.id ?? producto.crear({ nombre }).id);
  }
  for (const nombre of categoriasInsumo) {
    const existente = inventario.listar().find((c) => c.nombre.toLowerCase() === nombre.toLowerCase());
    insumos.set(nombre, existente?.id ?? inventario.crear({ nombre }).id);
  }
  return { productos, insumos };
}

function crearInsumos(db, categorias, necesidad, semilla) {
  const inventario = require('../server/services/inventario');
  const unidades = new Map(db.prepare('SELECT id,abreviatura FROM unidades_medida').all().map((u) => [u.abreviatura, u.id]));
  const mapa = new Map();
  INSUMOS.forEach((i, indice) => {
    const unidad = unidades.get(i.u);
    if (!unidad) throw new Error(`Unidad no disponible: ${i.u}`);
    const diaria = Math.max(necesidad[i.k] ?? 0, 0.001);
    const inicial = i.u === 'ud' ? Math.max(1, Math.ceil(diaria * 7)) : Math.max(0.05, redondear(diaria * 7, 3));
    const minimo = i.u === 'ud' ? Math.max(1, Math.ceil(diaria * 2)) : Math.max(0.01, redondear(diaria * 2, 3));
    const creado = inventario.crear({
      nombre: i.n, categoria_id: categorias.insumos.get(i.cat), unidad_medida_id: unidad,
      stock_inicial: inicial, stock_minimo: minimo, costo_unitario: i.costo,
      imagen_url: '', descripcion: `Insumo de demostración para ${i.n.toLowerCase()}.`,
      clave_operacion: clave('insumo', indice + 1, semilla),
    }, RESP);
    mapa.set(i.k, { ...i, id: creado.id, unidad_id: unidad, diaria });
  });
  return { mapa, unidades };
}

function crearProveedores(db, mapaInsumos, semilla, rng) {
  const proveedores = crearServicioProveedores(db);
  const nombres = [
    ['Café del Sur E.I.R.L.', '20123456781'],
    ['Lácteos Nasca S.A.C.', '20123456782'],
    ['Distribuidora Dulce Sol', '20123456783'],
    ['Frutas del Valle', '20123456784'],
    ['Panadería El Trigal', '20123456785'],
    ['Carnes y Embutidos Ica', '20123456786'],
    ['Empaques Perú', '20123456787'],
    ['Insumos del Pacífico', '20123456788'],
  ];
  const mapa = nombres.map(([nombre, documento], indice) => {
    const modalidades = indice < 6 ? ['presencial', 'domicilio'] : ['presencial', 'domicilio', 'en_linea'];
    return proveedores.guardarProveedor(null, {
      nombre, nombre_comercial: nombre, documento_tipo: 'RUC', documento_numero: documento,
      modalidades, direccion: `Av. Los Artesanos ${120 + indice * 7}, Nasca`,
      referencia: 'Zona industrial', horario: 'Lun a Sáb · 7:00 a 17:00',
      contacto: `Contacto ${indice + 1}`, telefono: `+51 956 100 ${String(indice + 1).padStart(3, '0')}`,
      whatsapp: '', correo: `proveedor${indice + 1}@demo.qente.pe`, plazo_entrega: '24 a 48 horas',
      condiciones_entrega: 'Entrega en almacén de Qente.', web_url: '', catalogo_url: '',
      medio_contacto: 'WhatsApp', observaciones: 'Proveedor ficticio para datos de demostración.',
    });
  });
  // Ofertasreferenciales: cinco artículos por proveedor, sin usarlas para
  // reconstruir precios históricos. Las compras conservan su propio precio real.
  const lista = [...mapaInsumos.values()];
  for (let p = 0; p < mapa.length; p += 1) {
    const elegidos = new Set();
    while (elegidos.size < 5) elegidos.add(Math.floor(rng() * lista.length));
    for (const pos of elegidos) {
      const i = lista[pos];
      proveedores.guardarOferta(null, {
        proveedor_id: mapa[p].id, insumo_id: i.id, presentacion: i.pp,
        cantidad: i.pack, unidad_medida_id: i.unidad_id,
        precio_referencial: redondear(i.costo * i.pack * (0.97 + rng() * 0.08), 2),
        observaciones: 'Precio referencial de demostración.', entrega_estimada_dias: 1 + Math.floor(rng() * 4),
      });
    }
  }
  return mapa;
}

function crearProductos(db, categorias, mapaInsumos, unidades, semilla) {
  const { crear } = require('../server/services/productos');
  const presentaciones = require('../server/services/presentaciones');
  const recetas = require('../server/services/recetas').crearServicioRecetas(db);
  const mapa = new Map();
  PRODUCTOS.forEach((p, indice) => {
    const primera = p.pres[0];
    const producto = crear({
      nombre: p.n, descripcion: `Producto de demostración: ${p.n}.`, imagen: '',
      precio: primera.precio, categoria_id: categorias.productos.get(p.cat), tipo: p.tipo,
      estado: 1, disponible: 1, destacado: indice < 6 ? 1 : 0,
    });
    const lista = presentaciones.listar(producto.id).datos;
    const auto = lista[0];
    presentaciones.editar(producto.id, auto.id, {
      nombre: primera.nombre, cantidad: primera.cantidad,
      unidad_medida_id: unidades.get(primera.u), precio: primera.precio, estado: 1,
    });
    if (p.pres[1]) {
      presentaciones.crear(producto.id, {
        nombre: p.pres[1].nombre, cantidad: p.pres[1].cantidad,
        unidad_medida_id: unidades.get(p.pres[1].u), precio: p.pres[1].precio, estado: 1,
      });
    }
    const ids = presentaciones.listar(producto.id).datos.map((x) => x.id);
    ids.forEach((id, posicion) => {
      const definicion = p.pres[posicion];
      const escala = definicion?.escala ?? 1;
      const ingredientes = RECETAS[p.k].map(([insumo, cantidad, unidad]) => {
        const base = INSUMO_POR_CLAVE[insumo];
        const cantidadFinal = unidad === 'ud' ? cantidad : redondear(cantidad * escala, 3);
        return { insumo_id: mapaInsumos.get(insumo).id, cantidad: cantidadFinal, unidad_medida_id: unidades.get(unidad) };
      });
      recetas.guardar(id, { revision_id: null, ingredientes }, 'demo');
    });
    mapa.set(p.k, { ...p, id: producto.id, presentaciones: ids });
  });
  return mapa;
}

function crearComplementos(db, categorias, mapaInsumos, unidades) {
  const complementos = crearServicioComplementos(db);
  for (const c of COMPLEMENTOS) {
    complementos.guardar(null, {
      categoria_id: categorias.productos.get(c.cat), insumo_id: mapaInsumos.get(c.insumo).id,
      cantidad: c.cantidad, unidad_medida_id: unidades.get(c.u),
    }, 'demo');
  }
}

function crearServicioProveedores(db) {
  return require('../server/services/proveedores').crearServicioProveedores(db);
}

function crearServicioComplementos(db) {
  return require('../server/services/complementos').crearServicioComplementos(db);
}
function factorCosto(indice, indiceDia) {
  const tendencia = 1 + 0.00035 * indiceDia;
  const ciclo = 0.04 * Math.sin((indiceDia + indice * 13) / 29);
  const ruido = (indiceDia % 7 === 0 ? 0.025 : 0) + (indiceDia % 11 === 0 ? -0.02 : 0);
  return Math.max(0.85, tendencia + ciclo + ruido);
}

function crearCompra(db, dia, numero, prioridades, rng, semilla, mapaInsumos, proveedores, compras) {
  const insumos = [...mapaInsumos.values()];
  const seleccion = new Set(prioridades.filter((k) => mapaInsumos.has(k)).slice(0, 8));
  const objetivo = Math.min(8, Math.max(4, 4 + Math.floor(rng() * 3)));
  let intentos = 0;
  while (seleccion.size < objetivo && intentos < 200) {
    intentos += 1;
    const pesos = insumos.map((i) => Math.max(0.001, i.diaria));
    const elegido = elegir(rng, insumos, pesos);
    seleccion.add(elegido.k);
  }
  const proveedor = proveedores[numero % proveedores.length];
  const lineas = [...seleccion].map((k) => {
    const i = mapaInsumos.get(k);
    const packs = Math.max(1, Math.min(5, Math.ceil((i.diaria * 14) / i.pack)));
    const precio = redondear(i.costo * i.pack * factorCosto(INSUMOS.findIndex((x) => x.k === k), numero), 2);
    return {
      insumo_id: i.id, presentacion: i.pp, contenido: i.pack, unidad_medida_id: i.unidad_id,
      cantidad: packs, precio_real: precio, modalidad: 'presencial', observacion: '',
    };
  });
  const datos = {
    proveedor_id: proveedor.id, fecha: dia, comprobante: `F001-${String(numero + 1).padStart(6, '0')}`,
    observaciones: 'Reposición de insumos para demostración.', modalidad: 'presencial', lineas,
    clave_operacion: clave('compra', numero + 1, semilla),
  };
  const estado = numero >= COMPRAS_OBJETIVO - 5 ? 'pendiente' :
    numero >= COMPRAS_OBJETIVO - 7 ? 'cancelada' : 'recibida';
  if (estado === 'recibida') datos.recibir = true;
  const compra = compras.guardar(null, datos, RESP);
  if (estado === 'cancelada') {
    compras.cancelar(compra.id, { clave_operacion: clave('compra_cancelar', numero + 1, semilla), version: compra.version }, RESP);
  }
  return compra;
}

function generarMerma(db, numero, rng, semilla, mapaInsumos) {
  const inventario = require('../server/services/inventario');
  const candidatos = [...mapaInsumos.values()].filter((i) => {
    const stock = db.prepare('SELECT stock_actual FROM insumos WHERE id=?').get(i.id).stock_actual;
    return stock > (i.u === 'ud' ? 5 : 0.5);
  });
  if (!candidatos.length) return false;
  const insumo = candidatos[Math.floor(rng() * candidatos.length)];
  const cantidad = insumo.u === 'ud' ? 1 + Math.floor(rng() * 3) : redondear(0.05 + rng() * 0.25, 3);
  const motivos = ['Vencimiento', 'Derrame', 'Deterioro', 'Rotura', 'Error de preparación'];
  try {
    inventario.registrarMovimiento({
      insumo_id: insumo.id, tipo: 'merma', cantidad, unidad_medida_id: insumo.unidad_id,
      motivo: motivos[Math.floor(rng() * motivos.length)],
      observacion: 'Merma simulada de demostración.', clave_operacion: clave('merma', numero, semilla),
    }, RESP);
    return true;
  } catch { return false; }
}

function ajustarPrecios(db, presentaciones, factor) {
  const filas = db.prepare('SELECT id,producto_id,precio_centimos FROM presentaciones_producto WHERE estado=1').all();
  for (const fila of filas) {
    const nuevo = redondear((fila.precio_centimos / 100) * factor, 2);
    if (nuevo !== fila.precio_centimos / 100) {
      presentaciones.editar(fila.producto_id, fila.id, { precio: nuevo });
    }
  }
}

function generarHistorial(db, plan, fechas, mapaProductos, mapaInsumos, proveedores, presentaciones, reloj, semilla) {
  const { crearServicioCompras } = require('../server/services/compras');
  const { crearServicioCaja } = require('../server/services/caja');
  const { crearServicioVentas } = require('../server/services/ventas');
  const compras = crearServicioCompras(db);
  const caja = crearServicioCaja(db);
  const ventas = crearServicioVentas(db);
  const rng = rngSemilla(semilla + 202);
  const eventos = Array.from({ length: COMPRAS_OBJETIVO - 1 }, (_, i) => Math.floor((i * Math.max(1, DIAS - 2)) / (COMPRAS_OBJETIVO - 1)));
  const diasMerma = new Set(Array.from({ length: 60 }, (_, i) => Math.floor(((i + 0.5) * DIAS) / 60)));
  const planPorDia = new Map();
  for (const venta of plan) {
    if (!planPorDia.has(venta.fecha)) planPorDia.set(venta.fecha, []);
    planPorDia.get(venta.fecha).push(venta);
  }
  let comprasHechas = 0, ventasHechas = 0, mermasHechas = 0, operacion = 0, emergencias = 0, ajustesDemo = 0;

  const stockActual = (id) => db.prepare('SELECT stock_actual FROM insumos WHERE id=?').get(id)?.stock_actual ?? 0;

  function clavesDeLineas(lineasPlan) {
    const claves = new Set();
    for (const l of lineasPlan) {
      const producto = PRODUCTO_POR_CLAVE[l.producto];
      for (const [k] of RECETAS[producto.k]) claves.add(k);
      for (const c of COMPLEMENTOS) if (c.cat === producto.cat) claves.add(c.insumo);
    }
    return claves;
  }

  // Compra de emergencia: repone lo que está por agotarse y reemplaza una
  // compra futura, de modo que el total planificado se conserve.
  function reabastecer(dia, indiceDia, clavesNecesarias) {
    const objetivos = [...mapaInsumos.values()]
      .filter((i) => clavesNecesarias.has(i.k) || stockActual(i.id) < i.diaria * 4)
      .sort((a, b) => (stockActual(a.id) / Math.max(a.diaria, 0.001)) - (stockActual(b.id) / Math.max(b.diaria, 0.001)))
      .slice(0, 10);
    if (!objetivos.length) return;
    const futuro = eventos.findIndex((valor) => valor > indiceDia);
    if (futuro < 0) {
      // Sin compras futuras que reemplazar: se repone con un ajuste de
      // inventario para no alterar el total de compras planificado.
      const inventario = require('../server/services/inventario');
      for (const i of objetivos) {
        const faltante = Math.max(0, i.diaria * 8 - stockActual(i.id));
        if (faltante <= 0) continue;
        const cantidad = i.u === 'ud' ? Math.max(1, Math.ceil(faltante)) : redondear(faltante, 3);
        ajustesDemo += 1;
        inventario.registrarMovimiento({
          insumo_id: i.id, tipo: 'ajuste_positivo', cantidad, unidad_medida_id: i.unidad_id,
          motivo: 'Reposición de demostración',
          observacion: 'Ajuste automático para mantener la demostración operativa.',
          clave_operacion: clave('ajuste_demo', ajustesDemo, semilla),
        }, RESP);
      }
      return;
    }
    emergencias += 1;
    const proveedor = proveedores[emergencias % proveedores.length];
    const lineas = objetivos.map((i) => {
      const packs = Math.max(1, Math.ceil((i.diaria * 8) / i.pack) + 1);
      return {
        insumo_id: i.id, presentacion: i.pp, contenido: i.pack, unidad_medida_id: i.unidad_id,
        cantidad: packs, precio_real: redondear(i.costo * i.pack * factorCosto(INSUMOS.findIndex((x) => x.k === i.k), indiceDia), 2),
        modalidad: 'presencial', observacion: 'Reposición de emergencia.',
      };
    });
    compras.guardar(null, {
      proveedor_id: proveedor.id, fecha: dia, comprobante: `EMERG-${String(emergencias).padStart(5, '0')}`,
      observaciones: 'Reposición automática para mantener la demostración operativa.', modalidad: 'presencial',
      lineas, recibir: true, clave_operacion: clave('compra_emerg', emergencias, semilla),
    }, RESP);
    eventos.splice(futuro, 1);
  }

  // Reposición final completa: garantiza stock para el último tramo y evita
  // compras adicionales fuera del total planificado.
  function compraFinal(dia, indiceDia) {
    const lineas = [...mapaInsumos.values()].map((i) => {
      const packs = Math.max(1, Math.ceil((i.diaria * 14) / i.pack) + 1);
      return {
        insumo_id: i.id, presentacion: i.pp, contenido: i.pack, unidad_medida_id: i.unidad_id,
        cantidad: packs, precio_real: redondear(i.costo * i.pack * factorCosto(INSUMOS.findIndex((x) => x.k === i.k), indiceDia), 2),
        modalidad: 'presencial', observacion: 'Reposición de cierre.',
      };
    });
    compras.guardar(null, {
      proveedor_id: proveedores[0].id, fecha: dia, comprobante: 'FINAL-000001',
      observaciones: 'Reposición integral de cierre para la demostración.', modalidad: 'presencial',
      lineas, recibir: true, clave_operacion: clave('compra_final', 1, semilla),
    }, RESP);
  }

  function vender(dia, indiceDia, hora, minuto, lineasPlan) {
    const metodo = elegir(rng, ['Efectivo', 'Yape', 'Plin', 'Tarjeta'], [0.45, 0.3, 0.15, 0.1]);
    const modalidad = rng() < 0.76 ? 'mesa' : 'llevar';
    const base = {
      modalidad, mesa: modalidad === 'mesa' ? `Mesa ${1 + Math.floor(rng() * 12)}` : null,
      observaciones: '',
      lineas: lineasPlan.map((l) => ({
        presentacion_id: mapaProductos.get(l.producto).presentaciones[l.pres], cantidad: l.cantidad,
      })),
    };
    const alternativas = [
      base,
      { ...base, lineas: base.lineas.slice(0, 1).map((l) => ({ ...l, cantidad: 1 })) },
      { ...base, modalidad: 'llevar', mesa: null, lineas: [{ presentacion_id: mapaProductos.get('agua').presentaciones[0], cantidad: 1 }] },
      { ...base, modalidad: 'llevar', mesa: null, lineas: [{ presentacion_id: mapaProductos.get('almendra').presentaciones[0], cantidad: 1 }] },
    ];
    let ultimoError;
    let reabastecido = false;
    for (let intento = 0; intento < alternativas.length; intento += 1) {
      const data = alternativas[intento];
      try {
        const calculo = ventas.calcular(data);
        const recibido = metodo === 'Efectivo' ? Math.max(calculo.total_centimos, Math.ceil(calculo.total_centimos / 500) * 500) : null;
        const cobro = {
          metodo, recibido_centimos: recibido,
          referencia: metodo === 'Efectivo' ? '' : `${metodo.slice(0, 2).toUpperCase()}-${dia.replace(/-/g, '')}-${String(operacion + 1).padStart(5, '0')}`,
        };
        operacion += 1;
        if (rng() < 0.7) {
          const pedido = caja.registrarCobrar({ ...data, cobro, clave_operacion: clave('venta', operacion, semilla) }, RESP);
          ventas.entregar(pedido.id, { clave_operacion: clave('entrega', operacion, semilla) }, RESP);
        } else {
          const pedido = ventas.registrar({ ...data, clave_operacion: clave('venta', operacion, semilla) }, RESP);
          ventas.entregar(pedido.id, { clave_operacion: clave('entrega', operacion, semilla) }, RESP);
          caja.cobrar(pedido.id, { ...cobro, clave_operacion: clave('cobro', operacion, semilla) }, RESP);
        }
        ventasHechas += 1;
        return;
      } catch (error) {
        ultimoError = error;
        if (!/disponibilidad|insuficiente|stock|existencia/i.test(error.message)) throw error;
        if (!reabastecido) {
          reabastecido = true;
          reabastecer(dia, indiceDia, clavesDeLineas(lineasPlan));
          intento -= 1;
        }
      }
    }
    throw new Error(`No se pudo registrar la venta ${ventasHechas + 1} del ${dia}: ${ultimoError?.message}`);
  }

  for (let d = 0; d < fechas.length; d += 1) {
    const fecha = fechas[d];
    reloj.fijar(instante(fecha, 7, 0));
    if (d === 60) ajustarPrecios(db, presentaciones, 1.04);
    if (d === 120) ajustarPrecios(db, presentaciones, 1.03);

    const stocks = new Map(db.prepare('SELECT id,stock_actual FROM insumos').all().map((i) => [i.id, i.stock_actual]));
    const bajos = [...mapaInsumos.values()]
      .filter((i) => (stocks.get(i.id) ?? 0) < i.diaria * 3)
      .map((i) => i.k);
    if (bajos.length && !eventos.includes(d)) {
      const futuro = eventos.findIndex((dia) => dia > d);
      if (futuro >= 0) eventos[futuro] = d;
    }
    const comprasHoy = eventos.filter((dia) => dia === d).length;

    reloj.fijar(instante(fecha, 7, 30));
    const sesion = caja.abrir({
      clave_operacion: clave('caja_abrir', d + 1, semilla), inicial_centimos: 10000,
      confirmado: true, observacion: 'Fondo inicial de demostración.',
    }, RESP);

    for (let n = 0; n < comprasHoy; n += 1) {
      reloj.fijar(instante(fecha, 7, 45 + n * 10));
      crearCompra(db, fecha, comprasHechas, n === 0 ? bajos : [], rng, semilla, mapaInsumos, proveedores, compras);
      comprasHechas += 1;
    }

    if (d === DIAS - 2) {
      reloj.fijar(instante(fecha, 7, 55));
      compraFinal(fecha, d);
    }

    const ventasDia = planPorDia.get(fecha) ?? [];
    for (const venta of ventasDia) {
      reloj.fijar(instante(fecha, venta.hora, venta.minuto));
      vender(fecha, d, venta.hora, venta.minuto, venta.lineas);
    }

    if (diasMerma.has(d)) {
      reloj.fijar(instante(fecha, 20, 45));
      if (generarMerma(db, d + 1, rng, semilla, mapaInsumos)) mermasHechas += 1;
    }

    reloj.fijar(instante(fecha, 22, 0));
    const detalle = caja.detalle(sesion.id);
    const diferencia = rng() < 0.82 ? 0 : (rng() < 0.5 ? -1 : 1) * (50 + Math.floor(rng() * 150));
    caja.cerrar(sesion.id, {
      clave_operacion: clave('caja_cerrar', d + 1, semilla),
      declarado_centimos: Math.max(0, detalle.esperado_actual_centimos + diferencia),
      observacion: diferencia === 0 ? 'Cierre sin diferencias.' : 'Diferencia simulada de demostración.',
    }, RESP);
  }
  return { comprasHechas, ventasHechas, mermasHechas };
}

function verificar(db) {
  const problemas = [];
  const numero = (sql) => db.prepare(sql).get().n;
  const integridad = db.prepare('PRAGMA integrity_check').get();
  if (integridad.integrity_check !== 'ok') problemas.push(`integridad SQLite: ${integridad.integridad_check}`);
  const fk = db.prepare('PRAGMA foreign_key_check').all();
  if (fk.length) problemas.push(`referencias rotas: ${fk.length}`);

  const ventas = numero('SELECT COUNT(*) n FROM ventas_pedidos');
  const compras = numero('SELECT COUNT(*) n FROM compras');
  if (ventas !== VENTAS_OBJETIVO) problemas.push(`ventas: ${ventas} de ${VENTAS_OBJETIVO}`);
  if (compras !== COMPRAS_OBJETIVO) problemas.push(`compras: ${compras} de ${COMPRAS_OBJETIVO}`);
  if (numero("SELECT COUNT(*) n FROM ventas_pedidos WHERE NOT(entrega='entregado' AND pago='pagado' AND finalizado_en IS NOT NULL)") !== 0) {
    problemas.push('hay ventas no finalizadas');
  }
  if (numero("SELECT COUNT(*) n FROM ventas_reservas WHERE estado='activa'") !== 0) problemas.push('hay reservas activas');
  if (numero('SELECT COUNT(*) n FROM insumos WHERE stock_actual < 0') !== 0) problemas.push('hay stock negativo');
  if (numero(`SELECT COUNT(*) n FROM insumos i WHERE i.stock_actual !=
    COALESCE((SELECT m.stock_resultante FROM movimientos_inventario m WHERE m.insumo_id=i.id ORDER BY m.id DESC LIMIT 1),-1)`) !== 0) {
    problemas.push('el stock no coincide con el último movimiento');
  }
  if (numero(`SELECT COUNT(*) n FROM ventas_pedidos p WHERE p.total_centimos !=
    (SELECT COALESCE(SUM(l.subtotal_centimos),0) FROM ventas_lineas l WHERE l.pedido_id=p.id)`) !== 0) {
    problemas.push('totales de venta incoherentes');
  }
  if (numero(`SELECT COUNT(*) n FROM ventas_pedidos p WHERE p.pago='pagado' AND p.total_centimos !=
    COALESCE((SELECT c.importe_centimos FROM caja_cobros c WHERE c.pedido_id=p.id),-1)`) !== 0) {
    problemas.push('cobros no coinciden con las ventas pagadas');
  }
  if (numero("SELECT COUNT(*) n FROM caja_sesiones WHERE estado='abierta'") !== 0) problemas.push('quedó una caja abierta');
  if (numero(`SELECT COUNT(*) n FROM caja_sesiones s WHERE s.esperado_centimos != s.inicial_centimos +
    COALESCE((SELECT SUM(CASE WHEN m.tipo IN ('egreso','devolucion') THEN -m.importe_centimos ELSE m.importe_centimos END)
      FROM caja_movimientos m WHERE m.sesion_id=s.id AND m.metodo='Efectivo' AND m.tipo NOT IN ('apertura','cierre')),0)`) !== 0) {
    problemas.push('cierres de caja incoherentes');
  }
  if (numero("SELECT COUNT(*) n FROM movimientos_inventario WHERE tipo='merma'") < 1) problemas.push('no se generaron mermas');
  if (numero('SELECT COUNT(*) n FROM (SELECT presentacion_id FROM ventas_lineas GROUP BY presentacion_id HAVING COUNT(DISTINCT precio_centimos)>1)') < 1) {
    problemas.push('no se observan variaciones de precio en ventas');
  }
  if (numero('SELECT COUNT(*) n FROM (SELECT insumo_id FROM compra_lineas GROUP BY insumo_id HAVING COUNT(DISTINCT precio_real_centimos)>1)') < 1) {
    problemas.push('no se observan variaciones de costo en compras');
  }

  const resumen = {
    insumos: numero('SELECT COUNT(*) n FROM insumos'),
    proveedores: numero('SELECT COUNT(*) n FROM proveedores'),
    productos: numero('SELECT COUNT(*) n FROM productos'),
    presentaciones: numero('SELECT COUNT(*) n FROM presentaciones_producto'),
    compras,
    compras_pendientes: numero("SELECT COUNT(*) n FROM compras WHERE estado='pendiente'"),
    compras_canceladas: numero("SELECT COUNT(*) n FROM compras WHERE estado='cancelada'"),
    ventas,
    ventas_lineas: numero('SELECT COUNT(*) n FROM ventas_lineas'),
    caja_sesiones: numero('SELECT COUNT(*) n FROM caja_sesiones'),
    cobros: numero('SELECT COUNT(*) n FROM caja_cobros'),
    mermas: numero("SELECT COUNT(*) n FROM movimientos_inventario WHERE tipo='merma'"),
    importe_ventas_centimos: numero('SELECT COALESCE(SUM(total_centimos),0) n FROM ventas_pedidos'),
    desde: db.prepare('SELECT MIN(creado_en) v FROM ventas_pedidos').get().v,
    hasta: db.prepare('SELECT MAX(creado_en) v FROM ventas_pedidos').get().v,
  };
  if (problemas.length) throw new Error(`Verificación de la base demo falló:\n- ${problemas.join('\n- ')}`);
  return resumen;
}

function marcarDemo(db, opciones) {
  db.exec('CREATE TABLE IF NOT EXISTS demo_qente (clave TEXT PRIMARY KEY, valor TEXT NOT NULL)');
  const guardar = db.prepare('INSERT OR REPLACE INTO demo_qente(clave,valor) VALUES (?,?)');
  guardar.run('entorno', 'demo');
  guardar.run('semilla', String(opciones.seed));
  guardar.run('generado_en', new Date().toISOString());
  guardar.run('generador', 'QENTE-DATA-001');
}

function comprobarMarcador(ruta) {
  const { DatabaseSync } = require('node:sqlite');
  const lectura = new DatabaseSync(ruta, { readOnly: true });
  try {
    const fila = lectura.prepare("SELECT valor FROM demo_qente WHERE clave='entorno'").get();
    if (!fila || fila.valor !== 'demo') throw new Error('La base no está marcada como demostración. No se iniciará.');
  } finally { lectura.close(); }
}

function generar(opciones, { regenerar = false } = {}) {
  const ruta = rutaDemo(opciones.db);
  if (fs.existsSync(ruta) && !opciones.force && !regenerar) {
    throw new Error(`La base demo ya existe: ${ruta}. Usa «regenerar» o --force para reemplazarla.`);
  }
  borrarDemo(ruta);
  process.env.DB_PATH = ruta;
  process.env.QENTE_DEMO = '1';
  const config = require('../server/config');
  config.dbPath = ruta;
  config.dbPathDeclarado = ruta;
  config.produccion = false;
  const { db } = require('../server/db');
  const reloj = instalarReloj(db);
  try {
    const fin = sumarDias(fechaPeru(), -1);
    const inicio = sumarDias(fin, -(DIAS - 1));
    const fechas = Array.from({ length: DIAS }, (_, i) => sumarDias(inicio, i));
    const planificacion = planificarVentas(fechas, opciones.seed);
    const necesidad = calcularNecesidad(planificacion.plan);
    reloj.fijar(instante(inicio, 6, 0));
    const categorias = crearCategorias(db);
    const { mapa: insumos, unidades } = crearInsumos(db, categorias, necesidad, opciones.seed);
    const rng = rngSemilla(opciones.seed + 303);
    const proveedores = crearProveedores(db, insumos, opciones.seed, rng);
    const productos = crearProductos(db, categorias, insumos, unidades, opciones.seed);
    crearComplementos(db, categorias, insumos, unidades);
    const presentaciones = require('../server/services/presentaciones');
    generarHistorial(db, planificacion.plan, fechas, productos, insumos, proveedores, presentaciones, reloj, opciones.seed);
    marcarDemo(db, opciones);
    const resumen = verificar(db);
    console.log(`Base demo generada: ${ruta}`);
    console.log(JSON.stringify(resumen, null, 2));
    console.log(`\nInicia la demo con: npm run demo:iniciar${opciones.port ? ` -- --port ${opciones.port}` : ''}`);
  } finally {
    reloj.cerrar();
    db.close();
  }
}

function iniciar(opciones) {
  const ruta = rutaDemo(opciones.db);
  if (!fs.existsSync(ruta)) throw new Error(`No existe la base demo: ${ruta}. Ejecuta «generar» primero.`);
  comprobarMarcador(ruta);
  const entorno = { ...process.env, DB_PATH: ruta, QENTE_DEMO: '1' };
  if (opciones.port) entorno.PORT = String(opciones.port);
  const hijo = spawn(process.execPath, [path.join(ROOT, 'server', 'index.js')], { cwd: ROOT, env: entorno, stdio: 'inherit' });
  hijo.on('exit', (codigo) => { process.exitCode = codigo ?? 0; });
}

function principal() {
  const argv = process.argv.slice(2);
  const accion = argv[0];
  if (!accion || ['-h', '--help', 'ayuda'].includes(accion)) { ayuda(); return; }
  const opciones = leerOpciones(argv.slice(1));
  if (accion === 'generar') {
    if (process.argv.includes('--help')) { ayuda(); return; }
    generar(opciones);
  } else if (accion === 'regenerar') {
    generar(opciones, { regenerar: true });
  } else if (accion === 'iniciar') {
    iniciar(opciones);
  } else {
    throw new Error(`Acción desconocida: ${accion}. Usa generar, iniciar o regenerar.`);
  }
}

if (require.main === module) {
  try { principal(); }
  catch (error) { console.error(`\nQENTE-DATA-001: ${error.message}`); process.exitCode = 1; }
}

module.exports = { verificar };

