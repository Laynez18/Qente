'use strict';

function nombreNormalizado(valor) {
  return String(valor ?? '').normalize('NFKC').trim().replace(/\s+/gu, ' ');
}
function claveCategoria(valor) {
  return nombreNormalizado(valor).toLocaleLowerCase('es');
}

function migrarCatalogo(db) {
  if (typeof db.function !== 'function') throw new Error('QENTE-005-B requiere Node.js 22.13 o superior (DatabaseSync.function).');
  db.function('clave_categoria', { deterministic: true }, claveCategoria);
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(`CREATE TABLE IF NOT EXISTS migraciones_qente (
      version TEXT PRIMARY KEY, aplicada_en TEXT NOT NULL DEFAULT (datetime('now'))
    )`);
    if (db.prepare('SELECT version FROM migraciones_qente WHERE version = ?').get('QENTE-005-B')) {
      db.exec('COMMIT');
      return;
    }
    db.exec(`CREATE TABLE IF NOT EXISTS categorias_producto (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL CHECK (length(trim(nombre)) BETWEEN 1 AND 100),
      estado INTEGER NOT NULL DEFAULT 1 CHECK (estado IN (0, 1))
    ) STRICT`);
    // No fusionar IDs de inventario: preservar todas sus asociaciones.
    const claves = new Set();
    const categoriasInventario = db.prepare('SELECT id, nombre FROM categorias_insumo ORDER BY id').all();
    for (const categoria of categoriasInventario) {
      const nombre = nombreNormalizado(categoria.nombre);
      const clave = claveCategoria(nombre);
      if (!nombre || nombre.length > 100 || claves.has(clave)) {
        throw new Error('Migración QENTE-005-B cancelada: revisar nombres vacíos, largos o duplicados de categorías de inventario.');
      }
      claves.add(clave);
    }
    for (const categoria of categoriasInventario) {
      db.prepare('UPDATE categorias_insumo SET nombre = ? WHERE id = ?').run(nombreNormalizado(categoria.nombre), categoria.id);
    }
    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS uq_categoria_producto_nombre ON categorias_producto(clave_categoria(nombre));
      CREATE UNIQUE INDEX IF NOT EXISTS uq_categoria_insumo_nombre ON categorias_insumo(clave_categoria(nombre));`);
    const columnas = new Set(db.prepare('PRAGMA table_info(productos)').all().map((c) => c.name));
    if (!columnas.has('categoria_id')) db.exec('ALTER TABLE productos ADD COLUMN categoria_id INTEGER REFERENCES categorias_producto(id) ON DELETE RESTRICT');
    if (!columnas.has('tipo')) db.exec("ALTER TABLE productos ADD COLUMN tipo TEXT CHECK (tipo IS NULL OR tipo IN ('directo', 'preparado'))");
    if (!columnas.has('estado')) db.exec('ALTER TABLE productos ADD COLUMN estado INTEGER NOT NULL DEFAULT 1 CHECK (estado IN (0, 1))');
    const buscar = db.prepare('SELECT id,nombre FROM categorias_producto WHERE clave_categoria(nombre) = ?');
    for (const producto of db.prepare('SELECT id, categoria, categoria_id FROM productos ORDER BY id').all()) {
      if (producto.categoria_id !== null) continue;
      const nombre = nombreNormalizado(producto.categoria);
      if (!nombre || nombre.length > 100) throw new Error(`Migración cancelada: categoría comercial inválida en producto ${producto.id}.`);
      let categoria = buscar.get(claveCategoria(nombre));
      if (!categoria) {
        const creado = db.prepare('INSERT INTO categorias_producto(nombre) VALUES (?)').run(nombre);
        categoria = { id: Number(creado.lastInsertRowid), nombre };
      }
      db.prepare('UPDATE productos SET categoria_id = ?, categoria = ? WHERE id = ?').run(categoria.id, categoria.nombre, producto.id);
    }
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_productos_admin ON productos(estado, categoria_id, tipo, nombre, id);
      CREATE TRIGGER IF NOT EXISTS productos_no_eliminar BEFORE DELETE ON productos
      BEGIN SELECT RAISE(ABORT, 'No se permite eliminar productos: desactiva el registro.'); END;
      CREATE TRIGGER IF NOT EXISTS productos_categoria_insert BEFORE INSERT ON productos
      WHEN NEW.categoria_id IS NULL OR NOT EXISTS (SELECT 1 FROM categorias_producto WHERE id=NEW.categoria_id AND estado=1)
      BEGIN SELECT RAISE(ABORT, 'Selecciona una categoría comercial activa.'); END;
      CREATE TRIGGER IF NOT EXISTS productos_categoria_update BEFORE UPDATE OF categoria_id, estado ON productos
      WHEN NEW.categoria_id IS NULL OR
        ((NEW.categoria_id IS NOT OLD.categoria_id OR (NEW.estado=1 AND OLD.estado=0))
        AND NOT EXISTS (SELECT 1 FROM categorias_producto WHERE id=NEW.categoria_id AND estado=1))
      BEGIN SELECT RAISE(ABORT, 'Selecciona una categoría comercial activa.'); END;
      CREATE TRIGGER IF NOT EXISTS productos_categoria_espejo_insert AFTER INSERT ON productos
      BEGIN UPDATE productos SET categoria=(SELECT nombre FROM categorias_producto WHERE id=NEW.categoria_id) WHERE id=NEW.id; END;
      CREATE TRIGGER IF NOT EXISTS productos_categoria_espejo_update AFTER UPDATE OF categoria_id ON productos
      BEGIN UPDATE productos SET categoria=(SELECT nombre FROM categorias_producto WHERE id=NEW.categoria_id) WHERE id=NEW.id; END;
      CREATE TRIGGER IF NOT EXISTS productos_categoria_espejo_guard BEFORE UPDATE OF categoria ON productos
      WHEN NEW.categoria IS NOT (SELECT nombre FROM categorias_producto WHERE id=NEW.categoria_id)
      BEGIN SELECT RAISE(ABORT, 'La categoría comercial se modifica mediante categoria_id.'); END;
      CREATE TRIGGER IF NOT EXISTS categoria_producto_renombrar AFTER UPDATE OF nombre ON categorias_producto
      BEGIN UPDATE productos SET categoria=NEW.nombre WHERE categoria_id=NEW.id; END;
    `);
    for (const [categorias, registros] of [['categorias_producto', 'productos'], ['categorias_insumo', 'insumos']]) {
      db.exec(`
        CREATE TRIGGER IF NOT EXISTS ${categorias}_no_eliminar BEFORE DELETE ON ${categorias}
        BEGIN SELECT RAISE(ABORT, 'No se permite eliminar categorías: desactiva el registro.'); END;
        CREATE TRIGGER IF NOT EXISTS ${categorias}_desactivar BEFORE UPDATE OF estado ON ${categorias}
        WHEN NEW.estado=0 AND EXISTS (SELECT 1 FROM ${registros} WHERE categoria_id=NEW.id AND estado=1)
        BEGIN SELECT RAISE(ABORT, 'No se puede desactivar: existen registros activos asociados.'); END;
      `);
    }
    db.exec(`
      CREATE TRIGGER IF NOT EXISTS insumos_categoria_insert BEFORE INSERT ON insumos
      WHEN NOT EXISTS (SELECT 1 FROM categorias_insumo WHERE id=NEW.categoria_id AND estado=1)
      BEGIN SELECT RAISE(ABORT, 'Selecciona una categoría de inventario activa.'); END;
      CREATE TRIGGER IF NOT EXISTS insumos_categoria_update BEFORE UPDATE OF categoria_id, estado ON insumos
      WHEN (NEW.categoria_id IS NOT OLD.categoria_id OR (NEW.estado=1 AND OLD.estado=0))
        AND NOT EXISTS (SELECT 1 FROM categorias_insumo WHERE id=NEW.categoria_id AND estado=1)
      BEGIN SELECT RAISE(ABORT, 'Selecciona una categoría de inventario activa.'); END;
      CREATE TRIGGER IF NOT EXISTS productos_precio_insert BEFORE INSERT ON productos
      WHEN typeof(NEW.precio) NOT IN ('real','integer') OR NEW.precio NOT BETWEEN 0 AND 1000000000
        OR abs(NEW.precio*100-round(NEW.precio*100)) > 0.0001
      BEGIN SELECT RAISE(ABORT, 'Precio inválido: máximo dos decimales y no negativo.'); END;
      CREATE TRIGGER IF NOT EXISTS productos_precio_update BEFORE UPDATE OF precio ON productos
      WHEN typeof(NEW.precio) NOT IN ('real','integer') OR NEW.precio NOT BETWEEN 0 AND 1000000000
        OR abs(NEW.precio*100-round(NEW.precio*100)) > 0.0001
      BEGIN SELECT RAISE(ABORT, 'Precio inválido: máximo dos decimales y no negativo.'); END;
    `);
    if (db.prepare('PRAGMA foreign_key_check').all().length) throw new Error('Migración cancelada: integridad referencial inválida.');
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run('QENTE-005-B');
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

module.exports = { migrarCatalogo, nombreNormalizado, claveCategoria };
