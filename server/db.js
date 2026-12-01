'use strict';

/**
 * Base de datos SQLite usando el módulo nativo de Node (node:sqlite).
 * No requiere dependencias externas ni compilación nativa.
 *
 * Nota: node:sqlite es estable desde Node 22.5 en adelante.
 */
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const config = require('./config');

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

const db = new DatabaseSync(config.dbPath);

// WAL mejora la concurrencia entre lecturas y escrituras.
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS administradores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'superadmin' CHECK (rol = 'superadmin'),
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sesiones_admin (
  token_hash TEXT PRIMARY KEY,
  administrador_id INTEGER NOT NULL REFERENCES administradores(id) ON DELETE CASCADE,
  expira_en INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sesiones_admin_expira ON sesiones_admin(expira_en);

CREATE TABLE IF NOT EXISTS productos (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre       TEXT    NOT NULL,
  descripcion  TEXT    NOT NULL DEFAULT '',
  precio       REAL    NOT NULL,
  categoria    TEXT    NOT NULL,
  imagen       TEXT    NOT NULL DEFAULT '',
  disponible   INTEGER NOT NULL DEFAULT 1,
  destacado    INTEGER NOT NULL DEFAULT 0,
  creado_en    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pedidos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente     TEXT    NOT NULL,
  tipo        TEXT    NOT NULL DEFAULT 'recoger',
  telefono    TEXT    NOT NULL DEFAULT '',
  direccion   TEXT    NOT NULL DEFAULT '',
  notas       TEXT    NOT NULL DEFAULT '',
  total       REAL    NOT NULL,
  estado      TEXT    NOT NULL DEFAULT 'pendiente',
  creado_en   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pedido_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id    INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id  INTEGER REFERENCES productos(id) ON DELETE SET NULL,
  nombre       TEXT    NOT NULL,
  precio       REAL    NOT NULL,
  cantidad     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mensajes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre      TEXT    NOT NULL,
  email       TEXT    NOT NULL DEFAULT '',
  telefono    TEXT    NOT NULL DEFAULT '',
  mensaje     TEXT    NOT NULL,
  creado_en   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_productos_categoria ON productos(categoria);
CREATE INDEX IF NOT EXISTS idx_pedidos_estado     ON pedidos(estado);
CREATE INDEX IF NOT EXISTS idx_items_pedido       ON pedido_items(pedido_id);
`;

db.exec(SCHEMA);

/** Devuelve el número de productos registrados. */
function contarProductos() {
  return db.prepare('SELECT COUNT(*) AS total FROM productos').get().total;
}

module.exports = { db, contarProductos };
