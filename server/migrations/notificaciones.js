'use strict';
function migrarNotificaciones(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!db.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get('QENTE-MVP-FINAL')) {
      db.exec(`
        CREATE TABLE notificaciones (
          id INTEGER PRIMARY KEY, clave TEXT NOT NULL, tipo TEXT NOT NULL,
          entidad TEXT NOT NULL, entidad_id INTEGER NOT NULL, titulo TEXT NOT NULL,
          detalle TEXT NOT NULL, prioridad TEXT NOT NULL CHECK(prioridad IN ('critica','advertencia','info')),
          destino TEXT NOT NULL, fecha TEXT NOT NULL, detectado_en TEXT NOT NULL,
          resuelta_en TEXT
        ) STRICT;
        CREATE UNIQUE INDEX notificacion_activa ON notificaciones(clave) WHERE resuelta_en IS NULL;
        CREATE TABLE notificaciones_lecturas (
          notificacion_id INTEGER NOT NULL REFERENCES notificaciones(id),
          usuario TEXT NOT NULL, leido_en TEXT NOT NULL,
          PRIMARY KEY(notificacion_id,usuario)
        ) STRICT;
      `);
      db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run('QENTE-MVP-FINAL');
    }
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}
module.exports = { migrarNotificaciones };
