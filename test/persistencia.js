/**
 * QENTE-INC-002-FIX-01: solo SQLite temporal y procesos CLI; sin Express/navegador.
 * Ejecutar: node test/persistencia.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const { crearRespaldo, verificarIntegridad } = require('../server/respaldo');
const { validarBasePruebas } = require('../server/seguridad-pruebas');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qente-persistencia-'));
const archivo = path.join(dir, 'operativa-aislada.db');
const env = { ...process.env, NODE_ENV: 'production', DB_PATH: archivo };
for (const key of Object.keys(env)) if (key.startsWith('RAILWAY_')) delete env[key];
delete env.ADMIN_TOKEN;
function ejecutar(codigo, extra = {}) {
  return spawnSync(process.execPath, ['-e', codigo], { env: { ...env, ...extra }, encoding: 'utf8' });
}
function cli(script, args, extra = {}) {
  return spawnSync(process.execPath, [script, ...args], { env: { ...env, ...extra }, encoding: 'utf8' });
}
function ok(resultado) { assert.equal(resultado.status, 0, resultado.stderr); }
const abrir = "const {db}=require('./server/db'); db.close();";

// La resolución relativa es contra el repositorio, no contra cwd; no abre SQLite.
const rutaConfig = path.join(process.cwd(), 'server', 'config.js');
const resolucion = spawnSync(process.execPath, ['-e',
  `console.log(require(${JSON.stringify(rutaConfig)}).dbPath)`], {
  cwd: dir, env: { ...env, NODE_ENV: 'test', DB_PATH: './data/solo-resolucion.db' }, encoding: 'utf8',
});
ok(resolucion);
assert.equal(resolucion.stdout.trim(), path.join(process.cwd(), 'data', 'solo-resolucion.db'));
assert.equal(fs.existsSync(path.join(process.cwd(), 'data', 'solo-resolucion.db')), false);

// Ni una ruta por defecto ni una ruta relativa son aceptadas en producción.
assert.notEqual(ejecutar(abrir, { DB_PATH: '' }).status, 0);
assert.notEqual(ejecutar(abrir, { DB_PATH: './data/qente.db' }).status, 0);
assert.notEqual(ejecutar(abrir).status, 0);
assert.equal(fs.existsSync(archivo), false);
assert.notEqual(ejecutar(abrir, { RAILWAY_SERVICE_ID: 'aislado' }).status, 0);
assert.notEqual(cli('scripts/inicializar-db.js', []).status, 0);
assert.equal(fs.existsSync(archivo), false);

// Autorización ligada a un único comando y creación exclusiva.
ok(cli('scripts/inicializar-db.js', ['--confirmar-base-nueva', archivo]));
assert.notEqual(cli('scripts/inicializar-db.js', ['--confirmar-base-nueva', archivo]).status, 0);
ok(ejecutar(`
  const {db}=require('./server/db');
  require('./server/seed').sembrar();
  if(db.prepare('SELECT count(*) n FROM productos').get().n!==0) throw Error('Seed inesperado');
  db.prepare("INSERT INTO mensajes(nombre,mensaje) VALUES ('Propietario','Conservar')").run();
  db.prepare("UPDATE categorias_insumo SET nombre='Personalizada' WHERE nombre='Otros'").run();
  db.close();
`));
ok(ejecutar(`
  const {db}=require('./server/db');
  if(db.prepare('SELECT mensaje FROM mensajes').get().mensaje!=='Conservar') throw Error('Dato perdido');
  if(!db.prepare("SELECT 1 FROM categorias_insumo WHERE nombre='Personalizada'").get()) throw Error('Categoría perdida');
  if(db.prepare("SELECT 1 FROM categorias_insumo WHERE nombre='Otros'").get()) throw Error('Categoría reiniciada');
  db.close();
`));
assert.equal(fs.existsSync(path.join(dir, 'backups')), false, 'Sin migraciones pendientes no repetir respaldos');

// Verificación del montaje, incluyendo enlaces fuera del volumen.
ok(ejecutar(abrir, { RAILWAY_SERVICE_ID: 'aislado', RAILWAY_VOLUME_MOUNT_PATH: dir }));
assert.notEqual(ejecutar(abrir, { RAILWAY_SERVICE_ID: 'aislado', RAILWAY_VOLUME_MOUNT_PATH: path.join(dir, 'otro') }).status, 0);
if (process.platform !== 'win32') {
  const fuera = fs.mkdtempSync(path.join(os.tmpdir(), 'qente-fuera-'));
  fs.symlinkSync(fuera, path.join(dir, 'enlace'));
  assert.notEqual(ejecutar(abrir, { DB_PATH: path.join(dir, 'enlace', 'nueva.db'), RAILWAY_VOLUME_MOUNT_PATH: dir }).status, 0);
}

// Rechazar archivo vacío, ajeno e inválido sin inicializarlo.
for (const [nombre, contenido] of [['vacia.db',''], ['invalida.db','no es sqlite']]) {
  const p = path.join(dir, nombre); fs.writeFileSync(p, contenido);
  const antes = fs.readFileSync(p);
  assert.notEqual(ejecutar(abrir, { DB_PATH: p }).status, 0);
  assert.deepEqual(fs.readFileSync(p), antes);
}
const ajena = path.join(dir, 'ajena.db');
const ajenaDb = new DatabaseSync(ajena); ajenaDb.exec('CREATE TABLE ajena(id)'); ajenaDb.close();
assert.notEqual(ejecutar(abrir, { DB_PATH: ajena }).status, 0);

// El respaldo captura datos confirmados en WAL con la conexión de escritura abierta.
const db = new DatabaseSync(archivo);
db.exec("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0; INSERT INTO mensajes(nombre,mensaje) VALUES ('WAL','Confirmado');");
const copia = crearRespaldo(db, archivo);
const respaldo = new DatabaseSync(copia, { readOnly: true });
respaldo.function('clave_categoria', { deterministic: true }, require('../server/migrations/catalogo').claveCategoria);
require('../server/migrations/presentaciones').registrarFuncionesPresentaciones(respaldo);
verificarIntegridad(respaldo);
assert.equal(respaldo.prepare("SELECT mensaje FROM mensajes WHERE nombre='WAL'").get().mensaje, 'Confirmado');
respaldo.close();
const manifiesto = JSON.parse(fs.readFileSync(`${copia}.json`, 'utf8'));
assert.equal(manifiesto.tablas.mensajes, 2);
assert.equal(manifiesto.integridad, 'ok');
assert.equal(manifiesto.sha256.length, 64);
assert.notEqual(crearRespaldo(db, archivo), copia, 'No reutilizar el nombre de un respaldo');
// La CLI no importa db.js ni migra; funciona también con WAL abierto.
ok(cli('scripts/respaldar-db.js', [archivo, path.join(dir, 'exportacion')]));
db.close();

// Migración del legado, respaldo previo, conservación e idempotencia.
const legado = path.join(dir, 'legado.db');
const l = new DatabaseSync(legado);
l.exec(`CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, descripcion TEXT NOT NULL DEFAULT '',
  precio REAL NOT NULL, categoria TEXT NOT NULL, imagen TEXT NOT NULL DEFAULT '',
  disponible INTEGER NOT NULL DEFAULT 1, destacado INTEGER NOT NULL DEFAULT 0,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')));
  INSERT INTO productos(nombre,precio,categoria,imagen) VALUES ('Conservar',12.50,'Personalizada','https://example.com/operativa.jpg');`);
l.close();
ok(ejecutar(abrir, { DB_PATH: legado }));
ok(ejecutar(`
  const {db}=require('./server/db');
  const p=db.prepare('SELECT * FROM productos').get();
  if(p.nombre!=='Conservar'||p.precio!==12.5||p.imagen!=='https://example.com/operativa.jpg') throw Error('Legado cambiado');
  if(db.prepare('SELECT count(*) n FROM presentaciones_producto').get().n!==1) throw Error('Migración incorrecta');
  if(db.prepare('SELECT count(*) n FROM migraciones_qente').get().n!==3) throw Error('Marcadores incorrectos');
  db.close();
`, { DB_PATH: legado }));
const copiasAntes = fs.readdirSync(path.join(dir,'backups')).length;
ok(ejecutar(abrir, { DB_PATH: legado }));
assert.equal(fs.readdirSync(path.join(dir,'backups')).length, copiasAntes);

// Fallo del respaldo impide incluso la migración BASE.
const bloqueada = path.join(dir, 'bloqueada'); fs.mkdirSync(bloqueada);
const protegida = path.join(bloqueada, 'base.db');
fs.copyFileSync(legado, protegida);
const p = new DatabaseSync(protegida);
p.exec("DELETE FROM migraciones_qente WHERE version='QENTE-BASE-001'"); p.close();
fs.writeFileSync(path.join(bloqueada, 'backups'), 'No es un directorio');
assert.notEqual(ejecutar(abrir, { DB_PATH: protegida }).status, 0);
const protegidaLectura = new DatabaseSync(protegida, { readOnly: true });
assert.equal(protegidaLectura.prepare("SELECT 1 FROM migraciones_qente WHERE version='QENTE-BASE-001'").get(), undefined);
protegidaLectura.close();

// Aislamiento de scripts destructivos, sin tocar ninguna base del negocio.
const previo = process.env.NODE_ENV;
process.env.NODE_ENV = 'production';
assert.throws(() => validarBasePruebas({ produccion: true, dbPath: archivo, dbPathDeclarado: archivo }));
process.env.NODE_ENV = 'test';
assert.equal(validarBasePruebas({ produccion: false, dbPath: archivo, dbPathDeclarado: archivo }).length, 64);
assert.throws(() => validarBasePruebas({ produccion: false, dbPath: path.join(process.cwd(),'data','qente.db'), dbPathDeclarado: 'data/qente.db' }));
if (previo === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previo;
assert.notEqual(cli('test/limpiar.js', []).status, 0);
console.log(`OK persistencia, bloqueos, migraciones, WAL y respaldos. Solo bases aisladas: ${dir}`);
