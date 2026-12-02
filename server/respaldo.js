'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function respaldarAntesDePresentaciones(db, archivo, existia) {
  if (!existia) return null;
  const tablas = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
  if (!tablas.length) return null;
  const diario = tablas.some((t) => t.name === 'migraciones_qente');
  if (diario && db.prepare('SELECT version FROM migraciones_qente WHERE version=?').get('QENTE-005-C')) return null;
  const efectivo = db.prepare('PRAGMA database_list').all().find((d) => d.name === 'main')?.file;
  const rutaComparable = (valor) => process.platform === 'win32' ? path.resolve(valor).toLowerCase() : path.resolve(valor);
  if (!efectivo || rutaComparable(efectivo) !== rutaComparable(archivo)) {
    throw new Error('La ruta SQLite abierta no coincide con la configuración; no se aplicarán migraciones.');
  }
  const carpeta = path.join(path.dirname(archivo), 'backups');
  fs.mkdirSync(carpeta, { recursive: true });
  const destino = path.join(carpeta, `qente-pre-005-c-${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}.db`);
  // VACUUM INTO crea una instantánea consistente, incluidos los datos confirmados en WAL.
  db.prepare('VACUUM INTO ?').run(destino);
  const respaldo = new DatabaseSync(destino, { readOnly: true });
  try {
    respaldo.function('clave_categoria', { deterministic: true }, require('./migrations/catalogo').claveCategoria);
    respaldo.function('unidad_conteo', { deterministic: true }, require('./services/importes').unidadConteo);
    if (respaldo.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') {
      throw new Error('El respaldo previo no supera la comprobación de integridad.');
    }
  } finally { respaldo.close(); }
  fs.writeFileSync(`${destino}.json`, JSON.stringify({
    origen: archivo, respaldo: destino, fecha: new Date().toISOString(), integridad: 'ok',
  }, null, 2));
  console.log(`Respaldo previo QENTE-005-C: ${destino}`);
  return destino;
}
module.exports = { respaldarAntesDePresentaciones };
