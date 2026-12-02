'use strict';

const config = require('./config');
const { abrirAlmacenamiento } = require('./almacenamiento');
const db = abrirAlmacenamiento(config);

function contarProductos() {
  return db.prepare('SELECT COUNT(*) AS total FROM productos').get().total;
}

module.exports = { db, contarProductos };
