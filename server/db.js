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

const baseExistia = fs.existsSync(config.dbPath);
fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

const db = new DatabaseSync(config.dbPath);
const { claveCategoria, migrarCatalogo } = require('./migrations/catalogo');
const { registrarFuncionesPresentaciones, migrarPresentaciones } = require('./migrations/presentaciones');
db.function('clave_categoria', { deterministic: true }, claveCategoria);
registrarFuncionesPresentaciones(db);
// Antes de CREATE TABLE, seeds o migraciones, conservar la base realmente abierta.
require('./respaldo').respaldarAntesDePresentaciones(db, config.dbPath, baseExistia);
const categoriasInventarioExistian = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='categorias_insumo'").get());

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

CREATE TABLE IF NOT EXISTS categorias_insumo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(trim(nombre)) BETWEEN 1 AND 100),
  estado INTEGER NOT NULL DEFAULT 1 CHECK (estado IN (0, 1))
) STRICT;

CREATE TABLE IF NOT EXISTS unidades_medida (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(trim(nombre)) BETWEEN 1 AND 100),
  abreviatura TEXT NOT NULL UNIQUE CHECK (length(trim(abreviatura)) BETWEEN 1 AND 10)
) STRICT;

CREATE TABLE IF NOT EXISTS insumos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL CHECK (length(trim(nombre)) BETWEEN 1 AND 150),
  categoria_id INTEGER NOT NULL REFERENCES categorias_insumo(id) ON DELETE RESTRICT,
  unidad_medida_id INTEGER NOT NULL REFERENCES unidades_medida(id) ON DELETE RESTRICT,
  stock_actual REAL NOT NULL CHECK (stock_actual BETWEEN 0 AND 1000000000000),
  stock_minimo REAL NOT NULL CHECK (stock_minimo BETWEEN 0 AND 1000000000000),
  costo_unitario REAL CHECK (costo_unitario BETWEEN 0 AND 1000000000000),
  imagen_url TEXT NOT NULL DEFAULT '' CHECK (length(imagen_url) <= 2048),
  descripcion TEXT NOT NULL DEFAULT '' CHECK (length(descripcion) <= 2000),
  estado INTEGER NOT NULL DEFAULT 1 CHECK (estado IN (0, 1)),
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
) STRICT;
CREATE INDEX IF NOT EXISTS idx_insumos_activos_categoria ON insumos(estado, categoria_id);

INSERT INTO unidades_medida (nombre, abreviatura) VALUES
  ('kilogramo', 'kg'), ('gramo', 'g'), ('litro', 'l'), ('mililitro', 'ml'), ('unidad', 'ud')
ON CONFLICT(nombre) DO NOTHING;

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
// Solo inicializar el catálogo de inventario al crear su tabla, no tras renombrar categorías.
if (!categoriasInventarioExistian) {
  db.exec(`INSERT INTO categorias_insumo (nombre) VALUES
    ('Café'), ('Lácteos'), ('Endulzantes'), ('Especias'), ('Desechables'), ('Otros')`);
}
migrarCatalogo(db);
migrarPresentaciones(db);

/** Devuelve el número de productos registrados. */
function contarProductos() {
  return db.prepare('SELECT COUNT(*) AS total FROM productos').get().total;
}

module.exports = { db, contarProductos };
