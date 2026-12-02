'use strict';

const VERSION = 'QENTE-006';
function migrarRecetas(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get(VERSION)) {
      db.exec('COMMIT');
      return;
    }
    db.exec(`
      CREATE TABLE recetas_presentacion (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        presentacion_id INTEGER NOT NULL REFERENCES presentaciones_producto(id) ON DELETE RESTRICT,
        anterior_id INTEGER REFERENCES recetas_presentacion(id) ON DELETE RESTRICT,
        estado INTEGER NOT NULL DEFAULT 1 CHECK(estado IN (0,1)),
        usuario TEXT NOT NULL,
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        actualizado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      ) STRICT;
      CREATE UNIQUE INDEX uq_receta_vigente ON recetas_presentacion(presentacion_id) WHERE estado=1;
      CREATE INDEX idx_receta_presentacion ON recetas_presentacion(presentacion_id,id DESC);
      CREATE TABLE ingredientes_receta (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        receta_id INTEGER NOT NULL REFERENCES recetas_presentacion(id) ON DELETE RESTRICT,
        insumo_id INTEGER NOT NULL REFERENCES insumos(id) ON DELETE RESTRICT,
        cantidad REAL NOT NULL CHECK(cantidad>0 AND cantidad<=1000000000000),
        unidad_medida_id INTEGER NOT NULL REFERENCES unidades_medida(id) ON DELETE RESTRICT,
        UNIQUE(receta_id,insumo_id)
      ) STRICT;
      CREATE TABLE vinculaciones_directas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        presentacion_id INTEGER NOT NULL REFERENCES presentaciones_producto(id) ON DELETE RESTRICT,
        anterior_id INTEGER REFERENCES vinculaciones_directas(id) ON DELETE RESTRICT,
        insumo_id INTEGER NOT NULL REFERENCES insumos(id) ON DELETE RESTRICT,
        cantidad REAL NOT NULL CHECK(cantidad>0 AND cantidad<=1000000000000),
        unidad_medida_id INTEGER NOT NULL REFERENCES unidades_medida(id) ON DELETE RESTRICT,
        estado INTEGER NOT NULL DEFAULT 1 CHECK(estado IN (0,1)),
        usuario TEXT NOT NULL,
        creado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        actualizado_en TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      ) STRICT;
      CREATE UNIQUE INDEX uq_vinculacion_vigente ON vinculaciones_directas(presentacion_id) WHERE estado=1;
      CREATE INDEX idx_vinculacion_presentacion ON vinculaciones_directas(presentacion_id,id DESC);
      CREATE TRIGGER producto_tipo_configurado BEFORE UPDATE OF tipo ON productos
      WHEN NEW.tipo IS NOT OLD.tipo AND (
        (NEW.tipo IS NOT 'preparado' AND EXISTS (
          SELECT 1 FROM recetas_presentacion r JOIN presentaciones_producto pp ON pp.id=r.presentacion_id
          WHERE pp.producto_id=OLD.id AND r.estado=1)) OR
        (NEW.tipo IS NOT 'directo' AND EXISTS (
          SELECT 1 FROM vinculaciones_directas v JOIN presentaciones_producto pp ON pp.id=v.presentacion_id
          WHERE pp.producto_id=OLD.id AND v.estado=1)))
      BEGIN SELECT RAISE(ABORT,'No se puede cambiar el tipo: desactive primero las configuraciones incompatibles'); END;
      CREATE TRIGGER ingrediente_no_editar BEFORE UPDATE ON ingredientes_receta
        BEGIN SELECT RAISE(ABORT,'No se permite editar ingredientes históricos; cree una revisión'); END;
      CREATE TRIGGER ingrediente_no_borrar BEFORE DELETE ON ingredientes_receta
        BEGIN SELECT RAISE(ABORT,'No se permite borrar ingredientes históricos'); END;
    `);
    for (const [tabla, tipo] of [['recetas_presentacion', 'preparado'], ['vinculaciones_directas', 'directo']]) {
      // Nombres/tipos constantes internos, nunca derivados de entradas del cliente.
      db.exec(`
        CREATE TRIGGER ${tabla}_no_borrar BEFORE DELETE ON ${tabla}
          BEGIN SELECT RAISE(ABORT,'No se permite borrar configuraciones históricas'); END;
        CREATE TRIGGER ${tabla}_tipo_insertar BEFORE INSERT ON ${tabla}
        WHEN NEW.estado=1 AND NOT EXISTS (
          SELECT 1 FROM presentaciones_producto pp JOIN productos p ON p.id=pp.producto_id
          WHERE pp.id=NEW.presentacion_id AND pp.estado=1 AND p.tipo='${tipo}')
          BEGIN SELECT RAISE(ABORT,'No se puede configurar esta presentación para ese tipo de producto'); END;
        CREATE TRIGGER ${tabla}_tipo_activar BEFORE UPDATE OF estado ON ${tabla}
        WHEN NEW.estado=1 AND NOT EXISTS (
          SELECT 1 FROM presentaciones_producto pp JOIN productos p ON p.id=pp.producto_id
          WHERE pp.id=NEW.presentacion_id AND pp.estado=1 AND p.tipo='${tipo}')
          BEGIN SELECT RAISE(ABORT,'No se puede activar esta configuración de presentación'); END;
        CREATE TRIGGER ${tabla}_identidad BEFORE UPDATE OF presentacion_id,anterior_id,usuario,creado_en${tabla === 'vinculaciones_directas' ? ',insumo_id,cantidad,unidad_medida_id' : ''} ON ${tabla}
          BEGIN SELECT RAISE(ABORT,'No se permite sobrescribir la composición histórica'); END;
      `);
    }
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run(VERSION);
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}
module.exports = { migrarRecetas };
