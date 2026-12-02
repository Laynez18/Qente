'use strict';

// Operación manual de una sola vez. No importa db.js ni inicia un servidor.
const path = require('node:path');
const config = require('../server/config');
if (process.argv.length !== 4 || process.argv[2] !== '--confirmar-base-nueva' ||
    !path.isAbsolute(process.argv[3]) || path.resolve(process.argv[3]) !== config.dbPath) {
  throw new Error('Uso: DB_PATH=<ruta absoluta> node scripts/inicializar-db.js --confirmar-base-nueva <misma ruta absoluta>');
}
const { abrirAlmacenamiento } = require('../server/almacenamiento');
const db = abrirAlmacenamiento(config, { inicializar: true });
db.close();
console.log('Base nueva inicializada sin productos de ejemplo. La autorización no se conserva para futuros arranques.');
