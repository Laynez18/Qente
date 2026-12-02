'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');

function validarBasePruebas(config) {
  const temporal = fs.realpathSync(os.tmpdir());
  const archivo = config.dbPath;
  const padre = fs.realpathSync(path.dirname(archivo));
  const relativo = path.relative(temporal, padre);
  const real = fs.existsSync(archivo) ? fs.realpathSync(archivo) : path.join(padre, path.basename(archivo));
  const relativoArchivo = path.relative(temporal, real);
  if (process.env.NODE_ENV !== 'test' || config.produccion || !path.isAbsolute(config.dbPathDeclarado || '') ||
      !relativo || relativo.startsWith('..') || path.isAbsolute(relativo) ||
      relativoArchivo.startsWith('..') || path.isAbsolute(relativoArchivo)) {
    throw new Error('Pruebas destructivas prohibidas: exige NODE_ENV=test y DB_PATH absoluta dentro de una subcarpeta temporal aislada.');
  }
  return createHash('sha256').update(process.platform === 'win32' ? real.toLowerCase() : real).digest('hex');
}

module.exports = { validarBasePruebas };
