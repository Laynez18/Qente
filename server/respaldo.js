'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { randomUUID, createHash } = require('node:crypto');

function verificarIntegridad(db) {
  if (db.prepare('PRAGMA integrity_check').all().some((r) => r.integrity_check !== 'ok') ||
      db.prepare('PRAGMA foreign_key_check').all().length) {
    throw new Error('SQLite no supera la verificación de integridad.');
  }
}

function crearRespaldo(db, archivo, { prefijo = 'qente-respaldo', carpeta = path.join(path.dirname(archivo), 'backups') } = {}) {
  // VACUUM reconstruye también índices de expresiones: necesita sus funciones
  // incluso si la conexión de origen solo se abrió para respaldar.
  db.function('clave_categoria', { deterministic: true }, require('./migrations/catalogo').claveCategoria);
  db.function('unidad_conteo', { deterministic: true }, require('./services/importes').unidadConteo);
  const efectivo = db.prepare('PRAGMA database_list').all().find((d) => d.name === 'main')?.file;
  const comparable = (valor) => process.platform === 'win32' ? path.resolve(valor).toLowerCase() : path.resolve(valor);
  if (!efectivo || comparable(efectivo) !== comparable(archivo)) throw new Error('La ruta SQLite abierta no coincide con la configuración.');
  fs.mkdirSync(carpeta, { recursive: true });
  const destino = path.join(carpeta, `${prefijo}-${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID()}.db`);
  // Instantánea consistente de los cambios confirmados, incluidos los del WAL.
  // VACUUM INTO no reemplaza un destino existente con contenido.
  db.prepare('VACUUM INTO ?').run(destino);
  const respaldo = new DatabaseSync(destino, { readOnly: true });
  let tablas;
  try {
    respaldo.function('clave_categoria', { deterministic: true }, require('./migrations/catalogo').claveCategoria);
    respaldo.function('unidad_conteo', { deterministic: true }, require('./services/importes').unidadConteo);
    verificarIntegridad(respaldo);
    tablas = Object.fromEntries(respaldo.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all().map(({ name }) => [name, respaldo.prepare(`SELECT count(*) AS cantidad FROM "${name.replaceAll('"', '""')}"`).get().cantidad]));
  } finally { respaldo.close(); }
  fs.writeFileSync(`${destino}.json`, JSON.stringify({
    origen: archivo, respaldo: destino, fecha: new Date().toISOString(), integridad: 'ok', tablas,
    sha256: createHash('sha256').update(fs.readFileSync(destino)).digest('hex'),
  }, null, 2), { flag: 'wx' });
  console.log(`Respaldo verificado: ${destino}`);
  return destino;
}

function respaldarAntesDePresentaciones(db, archivo, existia) {
  if (!existia) return null;
  const tablas = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
  if (!tablas.length) return null;
  const diario = tablas.some((t) => t.name === 'migraciones_qente');
  if (diario && db.prepare('SELECT version FROM migraciones_qente WHERE version=?').get('QENTE-005-C')) return null;
  return crearRespaldo(db, archivo, { prefijo: 'qente-pre-005-c' });
}
module.exports = { respaldarAntesDePresentaciones, crearRespaldo, verificarIntegridad };
