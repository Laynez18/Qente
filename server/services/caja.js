'use strict';
const crypto = require('node:crypto');
const { fallo, objeto, idValido, entero } = require('./catalogo-util');
const { transaccion, registrarDentro } = require('./movimientos');
const { crearServicioVentas } = require('./ventas');
const fecha = () => new Date().toISOString();
function texto(v, requerido = false) {
  if (typeof v !== 'string' || v.length>1000 || (requerido && !v.trim())) fallo('Motivo/observación inválido.');
  return v.trim();
}
function importe(v, cero = true) {
  if (!Number.isSafeInteger(v) || v < (cero ? 0 : 1) || v > 100000000000) fallo('Importe en céntimos inválido.');
  return v;
}
function crearServicioCaja(db) {
  const ventas = crearServicioVentas(db);
  function activa() { return db.prepare("SELECT * FROM caja_sesiones WHERE estado='abierta'").get() ?? null; }
  function exigirActiva() {
    const s = activa(); if (!s) fallo('Abre una sesión de caja antes de cobrar o registrar movimientos.', {}, 409);
    return s;
  }
  function detalle(id) {
    idValido(id);
    const s = db.prepare('SELECT * FROM caja_sesiones WHERE id=?').get(id);
    if (!s) fallo('Sesión no encontrada.', {}, 404);
    const movimientos = db.prepare('SELECT * FROM caja_movimientos WHERE sesion_id=? ORDER BY id DESC').all(id);
    const metodos = Object.fromEntries(['Efectivo','Yape','Plin','Tarjeta'].map((m) => [m, { cobros: 0, devoluciones: 0, ingresos: 0, egresos: 0 }]));
    let esperado = s.inicial_centimos;
    for (const m of movimientos) {
      if (['apertura','cierre'].includes(m.tipo)) continue;
      const signo = ['egreso','devolucion'].includes(m.tipo) ? -1 : 1;
      if (m.metodo === 'Efectivo') esperado += signo*m.importe_centimos;
      const tipo = { cobro: 'cobros', devolucion: 'devoluciones', ingreso: 'ingresos', egreso: 'egresos' }[m.tipo];
      metodos[m.metodo][tipo] += m.importe_centimos;
    }
    if (!Number.isSafeInteger(esperado) || Object.values(metodos).some((r) => Object.values(r).some((n) => !Number.isSafeInteger(n)))) fallo('Saldo fuera del rango seguro.', {}, 409);
    return { ...s, esperado_actual_centimos: esperado, metodos, movimientos };
  }
  function estado() { const s = activa(); return s ? detalle(s.id) : null; }
  function operacion(tipo, id, d, r, ejecutar) {
    objeto(d);
    if (!r?.usuario) fallo('Responsable no identificado.', {}, 403);
    if (typeof d.clave_operacion !== 'string' || !/^[a-zA-Z0-9_-]{16,100}$/.test(d.clave_operacion)) fallo('Clave de operación inválida.');
    const solicitud = JSON.stringify([tipo,id,d,r.id ?? null,r.usuario]);
    return transaccion(db, () => {
      const previo = db.prepare('SELECT * FROM caja_operaciones WHERE clave=?').get(d.clave_operacion);
      if (previo) {
        if (previo.solicitud!==solicitud) fallo('Clave utilizada con otros datos.', {}, 409);
        return previo.pedido_id ? ventas.obtener(previo.pedido_id) : detalle(previo.sesion_id);
      }
      const resultado = ejecutar();
      db.prepare('INSERT INTO caja_operaciones(clave,solicitud,sesion_id,pedido_id) VALUES (?,?,?,?)')
        .run(d.clave_operacion,solicitud,resultado.sesion_id,resultado.pedido_id ?? null);
      return resultado.pedido_id ? ventas.obtener(resultado.pedido_id) : detalle(resultado.sesion_id);
    });
  }
  function movimiento(s, tipo, monto, metodo, motivo, r, cobro = null, devolucion = null) {
    db.prepare(`INSERT INTO caja_movimientos(sesion_id,tipo,importe_centimos,metodo,motivo,usuario,cobro_id,devolucion_id)
      VALUES (?,?,?,?,?,?,?,?)`).run(s.id,tipo,monto,metodo,motivo,r.usuario,cobro,devolucion);
  }
  function abrir(d,r) {
    return operacion('abrir',null,d,r,() => {
      if (activa()) fallo('Ya existe una sesión abierta.', {}, 409);
      if (d.confirmado !== true) fallo('Confirma el responsable de apertura.');
      const monto = importe(d.inicial_centimos), observacion = texto(d.observacion ?? '');
      const id = Number(db.prepare('INSERT INTO caja_sesiones(codigo,abierto_por,inicial_centimos,observacion_apertura) VALUES (?,?,?,?)')
        .run(`C-${crypto.randomUUID()}`,r.usuario,monto,observacion).lastInsertRowid);
      movimiento({id},'apertura',monto,'Efectivo','Fondo inicial (no ingreso comercial)',r);
      return { sesion_id: id };
    });
  }
  function manual(id,d,r) {
    idValido(id);
    return operacion('manual',id,d,r,() => {
      const s = exigirActiva();
      if (s.id!==id) fallo('La sesión cambió; actualiza.', {}, 409);
      if (!['ingreso','egreso'].includes(d.tipo) || !['Efectivo','Yape','Plin','Tarjeta'].includes(d.metodo)) fallo('Tipo o método inválido.');
      movimiento(s,d.tipo,importe(d.importe_centimos,false),d.metodo,texto(d.motivo,true),r);
      return { sesion_id: id };
    });
  }
  function cerrar(id,d,r) {
    idValido(id);
    return operacion('cerrar',id,d,r,() => {
      const s = exigirActiva(); if (s.id!==id) fallo('La sesión cambió; actualiza.', {}, 409);
      const esperado = detalle(id).esperado_actual_centimos, declarado = importe(d.declarado_centimos);
      const observacion = texto(d.observacion ?? '');
      movimiento(s,'cierre',declarado,'Efectivo','Cierre de caja (no egreso)',r);
      db.prepare(`UPDATE caja_sesiones SET estado='cerrada',cerrado_por=?,cerrado_en=?,esperado_centimos=?,declarado_centimos=?,
        diferencia_centimos=?,observacion_cierre=? WHERE id=?`).run(r.usuario,fecha(),esperado,declarado,declarado-esperado,observacion,id);
      return { sesion_id: id };
    });
  }
  function cobrarDentro(id,d,r) {
    const p = ventas.obtener(id), s = exigirActiva();
    if (p.entrega==='cancelado' || p.pago!=='pendiente' || db.prepare('SELECT 1 FROM caja_cobros WHERE pedido_id=?').get(id)) fallo('Pedido cancelado o cobro ya registrado.', {}, 409);
    if (!['Efectivo','Yape','Plin','Tarjeta'].includes(d.metodo)) fallo('Método de pago inválido.');
    // No se acepta un importe libre: siempre el total completo persistido.
    const recibido = d.metodo==='Efectivo' ? importe(d.recibido_centimos) : null;
    if (recibido!==null && recibido<p.total_centimos) fallo('Efectivo insuficiente.');
    const cobroId = Number(db.prepare(`INSERT INTO caja_cobros
      (pedido_id,sesion_id,importe_centimos,metodo,recibido_centimos,vuelto_centimos,referencia,usuario) VALUES (?,?,?,?,?,?,?,?)`)
      .run(id,s.id,p.total_centimos,d.metodo,recibido,recibido===null ? null : recibido-p.total_centimos,texto(d.referencia ?? ''),r.usuario).lastInsertRowid);
    movimiento(s,'cobro',p.total_centimos,d.metodo,`Cobro ${p.codigo}`,r,cobroId);
    db.prepare("UPDATE ventas_pedidos SET pago='pagado',finalizado_en=CASE WHEN entrega='entregado' THEN ? ELSE NULL END WHERE id=?").run(fecha(),id);
    return { sesion_id: s.id, pedido_id: id };
  }
  function cobrar(id,d,r) { idValido(id); return operacion('cobrar',id,d,r,() => cobrarDentro(id,d,r)); }
  function registrarCobrar(d,r) {
    objeto(d); objeto(d.cobro);
    // El hook interno comparte BEGIN IMMEDIATE del registro y sus reservas.
    return ventas.registrar(d,r,(id,autor) => cobrarDentro(id,d.cobro,autor));
  }
  function cancelar(id,d,r) {
    idValido(id);
    // Puede cancelar sin sesión si no se ejecuta un movimiento financiero.
    return ventas.cancelar(id,d,r,(p,autor) => {
      const motivo = texto(d.motivo,true);
      const perdidas = d.mermas ?? [];
      if (!Array.isArray(perdidas) || perdidas.length>200) fallo('Mermas inválidas.');
      if (p.entrega==='entregado' && perdidas.length) fallo('No duplique como merma un consumo ya entregado.');
      const usados = new Set();
      // Libera todas las reservas antes de descontar solo la pérdida declarada.
      db.prepare("UPDATE ventas_reservas SET estado='liberada',actualizado_en=? WHERE pedido_id=? AND estado='activa'").run(fecha(),id);
      for (const m of perdidas) {
        objeto(m); idValido(m.insumo_id);
        const reserva = p.reservas.find((i) => i.insumo_id===m.insumo_id && i.estado==='activa');
        if (!reserva || usados.has(m.insumo_id) || typeof m.cantidad!=='number' || !Number.isFinite(m.cantidad) || m.cantidad<=0 || m.cantidad>reserva.cantidad) fallo('Declare cada pérdida en unidad base, sin superar la composición reservada.');
        usados.add(m.insumo_id);
        const mov = registrarDentro(db,{ insumo_id: m.insumo_id,tipo:'merma',cantidad:m.cantidad,
          unidad_medida_id:reserva.unidad_base_id,motivo:'Error de preparación',observacion:motivo,
          clave_operacion:`venta_cancelacion_${id}_${m.insumo_id}` },autor,'ventas_cancelacion');
        db.prepare('INSERT INTO ventas_mermas(pedido_id,movimiento_id) VALUES (?,?)').run(id,mov.id);
      }
      db.prepare('INSERT INTO ventas_cancelaciones(pedido_id,motivo,usuario) VALUES (?,?,?)').run(id,motivo,autor.usuario);
      db.prepare(`UPDATE ventas_pedidos SET entrega='cancelado',pago=CASE WHEN pago='pagado' THEN 'devolucion_pendiente' ELSE pago END,
        cancelado_en=? WHERE id=?`).run(fecha(),id);
    });
  }
  function devolver(id,d,r) {
    idValido(id);
    return operacion('devolver',id,d,r,() => {
      const p = ventas.obtener(id), s = exigirActiva();
      const cobro = db.prepare('SELECT * FROM caja_cobros WHERE pedido_id=?').get(id);
      if (p.entrega!=='cancelado' || p.pago!=='devolucion_pendiente' || !cobro) fallo('No existe devolución pendiente.', {}, 409);
      if (d.confirmado!==true) fallo('Confirma la devolución efectiva completa.');
      const motivo = texto(d.motivo,true);
      const devolucion = Number(db.prepare('INSERT INTO caja_devoluciones(cobro_id,sesion_id,usuario,motivo) VALUES (?,?,?,?)')
        .run(cobro.id,s.id,r.usuario,motivo).lastInsertRowid);
      movimiento(s,'devolucion',cobro.importe_centimos,cobro.metodo,motivo,r,null,devolucion);
      db.prepare("UPDATE ventas_pedidos SET pago='reembolsado' WHERE id=?").run(id);
      return { sesion_id:s.id,pedido_id:id };
    });
  }
  function sesiones(q={}) {
    const total = db.prepare('SELECT count(*) n FROM caja_sesiones').get().n;
    const paginas = Math.max(1,Math.ceil(total/10)), pagina = Math.min(entero(q.pagina,1),paginas);
    return { total,pagina,paginas,limite:10,datos:db.prepare('SELECT * FROM caja_sesiones ORDER BY id DESC LIMIT 10 OFFSET ?').all((pagina-1)*10) };
  }
  return { activa: estado, detalle, abrir, manual, cerrar, cobrar, registrarCobrar, cancelar, devolver, sesiones };
}
module.exports = { crearServicioCaja };
