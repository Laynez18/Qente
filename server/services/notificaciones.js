'use strict';
const { fallo, idValido } = require('./catalogo-util');
const { ESTADO_STOCK_SQL } = require('./estado-stock');
function crearServicioNotificaciones(db) {
  const recetas = require('./recetas').crearServicioRecetas(db);
  const complementos = require('./complementos').crearServicioComplementos(db);
  function causas() {
    const ahora = new Date().toISOString(), hoy = new Date(Date.now()-18000000).toISOString().slice(0,10), filas = [];
    const agregar = (tipo, entidad, r, titulo, detalle, prioridad, destino, fecha) =>
      filas.push({ clave:`${tipo}:${r.id}`,tipo,entidad,entidad_id:r.id,titulo,detalle,prioridad,destino:JSON.stringify(destino),fecha:fecha||ahora });
    for (const r of db.prepare(`SELECT i.*,${ESTADO_STOCK_SQL} estado_stock FROM insumos i WHERE i.estado=1`).all()) {
      if (r.estado_stock !== 'en_stock') agregar(r.estado_stock,'insumo',r,r.nombre,
        r.estado_stock==='sin_stock'?'Artículo agotado':`Stock ${r.stock_actual}; mínimo ${r.stock_minimo}`,
        r.estado_stock==='sin_stock'?'critica':'advertencia',{modulo:'inventario',entidad_id:r.id},r.actualizado_en);
    }
    for (const r of db.prepare("SELECT * FROM compras WHERE estado='pendiente'").all())
      agregar('compra_pendiente','compra',r,`Compra #${r.id}`,`Recepción pendiente · ${r.proveedor_nombre}`,'info',{modulo:'compras',entidad_id:r.id},r.creado_en);
    for (const r of db.prepare("SELECT * FROM ventas_pedidos WHERE entrega='pendiente' OR (entrega='entregado' AND pago='pendiente') OR pago='devolucion_pendiente'").all()) {
      if (r.entrega==='pendiente') agregar('pedido_pendiente','pedido',r,r.codigo,'Pedido pendiente de entrega','info',{modulo:'ventas',apartado:'despacho',entidad_id:r.id},r.creado_en);
      if (r.entrega==='entregado' && r.pago==='pendiente') agregar('pedido_sin_cobrar','pedido',r,r.codigo,'Entregado sin cobrar','advertencia',{modulo:'ventas',apartado:'caja',entidad_id:r.id},r.entregado_en);
      if (r.pago==='devolucion_pendiente') agregar('devolucion_pendiente','pedido',r,r.codigo,'Devolución pendiente','advertencia',{modulo:'ventas',apartado:'caja',entidad_id:r.id},r.cancelado_en);
    }
    for (const r of db.prepare("SELECT * FROM caja_sesiones WHERE estado='abierta' OR diferencia_centimos<>0").all()) {
      if (r.estado==='abierta' && new Date(Date.parse(r.abierto_en)-18000000).toISOString().slice(0,10)<hoy)
        agregar('caja_anterior','caja',r,r.codigo,'Caja de fecha anterior sin cerrar','advertencia',{modulo:'ventas',apartado:'caja',entidad_id:r.id},r.abierto_en);
      if (r.estado==='cerrada' && r.diferencia_centimos)
        agregar('caja_diferencia','caja',r,r.codigo,`Diferencia al cierre: S/ ${(r.diferencia_centimos/100).toFixed(2)}`,'advertencia',{modulo:'reportes',seccion:'caja',entidad_id:r.id},r.cerrado_en);
    }
    for (const p of db.prepare('SELECT pp.id FROM presentaciones_producto pp JOIN productos p ON p.id=pp.producto_id WHERE pp.estado=1 AND p.estado=1').all()) {
      const r = recetas.obtener(p.id), cs = complementos.resolver(r.categoria_id,1);
      if (r.estado_configuracion!=='configurada' || cs.some((c)=>c.errores.length || r.ingredientes.some((i)=>i.insumo_id===c.insumo_id)))
        agregar('composicion_invalida','presentacion',p,`${r.producto} / ${r.presentacion}`,'Composición pendiente o inválida','advertencia',{modulo:'recetas',entidad_id:p.id});
    }
    const desde7 = new Date(Date.now()-6*86400000-18000000).toISOString().slice(0,10);
    for (const r of db.prepare("SELECT id,creado_en,motivo FROM movimientos_inventario WHERE tipo='merma' AND substr(creado_en,1,10)>=?").all(desde7))
      agregar('merma_reciente','movimiento',r,'Merma reciente',r.motivo,'info',{modulo:'reportes',seccion:'mermas',entidad_id:r.id},r.creado_en);
    return filas;
  }
  function sincronizar() {
    db.exec('BEGIN IMMEDIATE');
    try {
      const actuales = causas(), claves = new Set(actuales.map((r)=>r.clave)), ahora = new Date().toISOString();
      const activas = db.prepare("SELECT * FROM notificaciones WHERE resuelta_en IS NULL AND tipo<>'recuperacion'").all();
      for (const n of activas) if (!claves.has(n.clave)) {
        db.prepare('UPDATE notificaciones SET resuelta_en=? WHERE id=?').run(ahora,n.id);
        if (['sin_stock','stock_bajo'].includes(n.tipo)) {
          const i = db.prepare('SELECT * FROM insumos WHERE id=? AND estado=1 AND stock_actual>0 AND stock_actual>=stock_minimo').get(n.entidad_id);
          if (i && !db.prepare("SELECT 1 FROM notificaciones WHERE clave=? AND resuelta_en IS NULL").get(`recuperacion:${i.id}`))
            db.prepare(`INSERT INTO notificaciones(clave,tipo,entidad,entidad_id,titulo,detalle,prioridad,destino,fecha,detectado_en,resuelta_en) VALUES (?,'recuperacion','insumo',?,?,?,'info',?,?,?,?)`)
              .run(`recuperacion:${i.id}`,i.id,i.nombre,'Existencias recuperadas',n.destino,ahora,ahora,ahora);
        }
      }
      for (const n of actuales) {
        if (['sin_stock','stock_bajo'].includes(n.tipo))
          db.prepare('UPDATE notificaciones SET resuelta_en=? WHERE clave=? AND resuelta_en IS NULL').run(ahora,`recuperacion:${n.entidad_id}`);
        db.prepare(`INSERT OR IGNORE INTO notificaciones(clave,tipo,entidad,entidad_id,titulo,detalle,prioridad,destino,fecha,detectado_en) VALUES (?,?,?,?,?,?,?,?,?,?)`)
          .run(n.clave,n.tipo,n.entidad,n.entidad_id,n.titulo,n.detalle,n.prioridad,n.destino,n.fecha,ahora);
        db.prepare('UPDATE notificaciones SET detalle=?,titulo=? WHERE clave=? AND resuelta_en IS NULL').run(n.detalle,n.titulo,n.clave);
      }
      db.exec('COMMIT');
    } catch(error) { db.exec('ROLLBACK'); throw error; }
  }
  function listar(usuario, pagina = 1) {
    if (!Number.isSafeInteger(pagina) || pagina<1) fallo('Página inválida.');
    sincronizar();
    const total = db.prepare('SELECT count(*) n FROM notificaciones').get().n;
    const no_leidas = db.prepare('SELECT count(*) n FROM notificaciones n WHERE NOT EXISTS (SELECT 1 FROM notificaciones_lecturas l WHERE l.notificacion_id=n.id AND l.usuario=?)').get(usuario).n;
    const datos = db.prepare(`SELECT n.*, l.leido_en FROM notificaciones n LEFT JOIN notificaciones_lecturas l ON l.notificacion_id=n.id AND l.usuario=? ORDER BY n.id DESC LIMIT 30 OFFSET ?`).all(usuario,(pagina-1)*30)
      .map((r)=>({...r,destino:JSON.parse(r.destino)}));
    return {datos,total,no_leidas,pagina,paginas:Math.max(1,Math.ceil(total/30))};
  }
  function leer(usuario,id) {
    if (id==='todas') db.prepare('INSERT OR IGNORE INTO notificaciones_lecturas SELECT id,?,? FROM notificaciones').run(usuario,new Date().toISOString());
    else {
      idValido(id);
      if (!db.prepare('SELECT 1 FROM notificaciones WHERE id=?').get(id)) fallo('Notificación inexistente.',{},404);
      db.prepare('INSERT OR IGNORE INTO notificaciones_lecturas VALUES (?,?,?)').run(id,usuario,new Date().toISOString());
    }
    return {ok:true};
  }
  function activas() {
    return causas().map((r)=>({...r,destino:JSON.parse(r.destino),tono:r.prioridad==='critica'?'error':r.prioridad,titulo:r.titulo,accion:'Consultar'}));
  }
  return { sincronizar, listar, leer, activas };
}
module.exports = { crearServicioNotificaciones };
