'use strict';
function migrarComprobantesVentas(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get('QENTE-009-D')) { db.exec('COMMIT');return; }
    db.exec(`
      CREATE TABLE ventas_comprobantes (
        id INTEGER PRIMARY KEY, codigo TEXT NOT NULL UNIQUE,
        pedido_id INTEGER NOT NULL UNIQUE REFERENCES ventas_pedidos(id),
        cobro_id INTEGER NOT NULL UNIQUE REFERENCES caja_cobros(id),
        emitido_en TEXT NOT NULL, tipo TEXT NOT NULL DEFAULT 'interno' CHECK(tipo='interno'),
        mime TEXT NOT NULL DEFAULT 'application/pdf' CHECK(mime='application/pdf'),
        tamano INTEGER, archivo BLOB,
        estado TEXT NOT NULL DEFAULT 'pendiente' CHECK(estado IN ('pendiente','disponible','anulado')),
        error_emision TEXT, anulado_en TEXT, anulado_por TEXT, motivo_anulacion TEXT,
        CHECK((archivo IS NULL AND tamano IS NULL) OR (archivo IS NOT NULL AND tamano=length(archivo) AND tamano>0))
      ) STRICT;
      INSERT INTO ventas_comprobantes(codigo,pedido_id,cobro_id,emitido_en,estado,anulado_en,anulado_por,motivo_anulacion)
      SELECT printf('CI-%08d',c.id),c.pedido_id,c.id,c.creado_en,
        CASE WHEN p.entrega='cancelado' THEN 'anulado' ELSE 'pendiente' END,
        x.creado_en,x.usuario,x.motivo
      FROM caja_cobros c JOIN ventas_pedidos p ON p.id=c.pedido_id
      LEFT JOIN ventas_cancelaciones x ON x.pedido_id=c.pedido_id;
      CREATE TRIGGER ventas_documento_al_cobrar AFTER INSERT ON caja_cobros
      BEGIN INSERT INTO ventas_comprobantes(codigo,pedido_id,cobro_id,emitido_en)
        VALUES(printf('CI-%08d',NEW.id),NEW.pedido_id,NEW.id,NEW.creado_en); END;
      CREATE TRIGGER ventas_documento_al_cancelar AFTER INSERT ON ventas_cancelaciones
      BEGIN UPDATE ventas_comprobantes SET estado='anulado',anulado_en=NEW.creado_en,anulado_por=NEW.usuario,
        motivo_anulacion=NEW.motivo WHERE pedido_id=NEW.pedido_id; END;
      CREATE TRIGGER ventas_documento_no_borrar BEFORE DELETE ON ventas_comprobantes
      BEGIN SELECT RAISE(ABORT,'No se permite borrar comprobantes'); END;
      CREATE TRIGGER ventas_documento_historico BEFORE UPDATE ON ventas_comprobantes
      WHEN NEW.codigo<>OLD.codigo OR NEW.pedido_id<>OLD.pedido_id OR NEW.cobro_id<>OLD.cobro_id OR
        NEW.emitido_en<>OLD.emitido_en OR NEW.tipo<>OLD.tipo OR NEW.mime<>OLD.mime OR
        (OLD.archivo IS NOT NULL AND (NEW.archivo IS NOT OLD.archivo OR NEW.tamano IS NOT OLD.tamano)) OR
        (OLD.estado='anulado' AND NEW.estado<>'anulado')
      BEGIN SELECT RAISE(ABORT,'Comprobante original inmutable'); END;
    `);
    db.prepare('INSERT INTO migraciones_qente(version) VALUES (?)').run('QENTE-009-D');
    db.exec('COMMIT');
  } catch(error) {db.exec('ROLLBACK');throw error;}
}
module.exports={migrarComprobantesVentas};
