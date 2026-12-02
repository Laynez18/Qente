'use strict';

// No importa db.js: respaldar no ejecuta migraciones, seed ni arranque de Express.
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { crearRespaldo, verificarIntegridad } = require('../server/respaldo');
const origen = process.argv[2];
const carpeta = process.argv[3];
if (process.argv.length !== 4 || !path.isAbsolute(origen || '') || !path.isAbsolute(carpeta || '') || !fs.statSync(origen).isFile()) {
  throw new Error('Uso: node scripts/respaldar-db.js <base existente absoluta> <carpeta destino absoluta>');
}
const db = new DatabaseSync(origen, { readOnly: true });
try {
  db.function('clave_categoria', { deterministic: true }, require('../server/migrations/catalogo').claveCategoria);
  require('../server/migrations/presentaciones').registrarFuncionesPresentaciones(db);
  verificarIntegridad(db);
  crearRespaldo(db, origen, { carpeta });
} finally { db.close(); }
