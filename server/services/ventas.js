'use strict';
const crypto = require('node:crypto');
const { fallo, idValido, objeto, entero } = require('./catalogo-util');
const { transaccion, registrarDentro } = require('./movimientos');
const { sumar, multiplicar } = require('./conversiones');
const { disponibilidad } = require('./reservas');
const { crearServicioRecetas } = require('./recetas');
const { crearServicioComplementos } = require('./complementos');
const ahora = () => new Date().toISOString();
function texto(v, max, obligatorio = false) {
  if (typeof v !== 'string' || v.length > max || (obligatorio && !v.trim())) fallo('Texto obligatorio o longitud inválida.');
  return v.trim();
}
function clave(d) {
  if (typeof d.clave_operacion !== 'string' || !/^[a-zA-Z0-9_-]{16,100}$/.test(d.clave_operacion)) fallo('Clave de operación inválida.');
  return d.clave_operacion;
}
function responsable(r) {
  if (!r?.usuario) fallo('Responsable no identificado.', {}, 403);
  return { id: r.id ?? null, usuario: r.usuario };
}
function crearServicioVentas(db) {
  require('./reservas').registrarFuncionesReservas(db);
  const recetas = crearServicioRecetas(db), complementos = crearServicioComplementos(db);
  function obtener(id) {
    idValido(id);
    const p = db.prepare('SELECT * FROM ventas_pedidos WHERE id=?').get(id);
    if (!p) fallo('Pedido no encontrado.', {}, 404);
    const financiero = db.prepare("SELECT 1 FROM sqlite_master WHERE name='caja_cobros'").get() ? {
      cobro: db.prepare('SELECT * FROM caja_cobros WHERE pedido_id=?').get(id) ?? null,
      cancelacion: db.prepare('SELECT * FROM ventas_cancelaciones WHERE pedido_id=?').get(id) ?? null,
      devolucion: db.prepare('SELECT d.* FROM caja_devoluciones d JOIN caja_cobros c ON c.id=d.cobro_id WHERE c.pedido_id=?').get(id) ?? null,
    } : {};
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE name='ventas_comprobantes'").get()) {
      financiero.comprobante=db.prepare(`SELECT id,codigo,emitido_en,estado,tamano,error_emision,anulado_en,anulado_por,motivo_anulacion
        FROM ventas_comprobantes WHERE pedido_id=?`).get(id) ?? null;
    }
    return { ...p, ...financiero, items: db.prepare('SELECT * FROM ventas_lineas WHERE pedido_id=? ORDER BY id').all(id),
      composicion: db.prepare(`SELECT c.*,v.costo_unitario,v.costo_total,v.creado_en consumido_en
        FROM ventas_composicion c LEFT JOIN ventas_consumos v ON v.composicion_id=c.id WHERE c.pedido_id=? ORDER BY c.id`).all(id),
      reservas: db.prepare('SELECT * FROM ventas_reservas WHERE pedido_id=?').all(id) };
  }
  function normalizar(d) {
    objeto(d);
    if (!['mesa', 'llevar'].includes(d.modalidad)) fallo('Modalidad inválida.');
    const datos = { modalidad: d.modalidad, mesa: d.modalidad === 'mesa' ? texto(d.mesa, 40, true) : null,
      observaciones: texto(d.observaciones ?? '', 1000), lineas: [] };
    if (!Array.isArray(d.lineas) || !d.lineas.length || d.lineas.length > 200) fallo('Selecciona entre 1 y 200 presentaciones.');
    const usadas = new Set();
    for (const l of d.lineas) {
      objeto(l); idValido(l.presentacion_id);
      if (usadas.has(l.presentacion_id) || !Number.isSafeInteger(l.cantidad) || l.cantidad < 1 || l.cantidad > 9999) fallo('Presentaciones duplicadas o cantidad inválida.');
      usadas.add(l.presentacion_id);
      if (l.precio_centimos !== undefined && (!Number.isSafeInteger(l.precio_centimos) || l.precio_centimos < 0)) fallo('Precio de revisión inválido.');
      datos.lineas.push({ presentacion_id: l.presentacion_id, cantidad: l.cantidad,
        observaciones: texto(l.observaciones ?? '', 1000), precio_centimos: l.precio_centimos ?? null });
    }
    return datos;
  }
  function calcularDentro(datos) {
    const previo = complementos.preliminar(datos);
    if (previo.errores.length) fallo(previo.errores.join('. '), {}, 409);
    const componentes = [], lineas = [], agrupados = new Map();
    let total = 0;
    for (const l of datos.lineas) {
      const r = recetas.obtener(l.presentacion_id);
      const p = db.prepare('SELECT disponible FROM productos WHERE id=?').get(r.producto_id);
      if (!p.disponible) fallo(`${r.producto}: no disponible comercialmente.`, {}, 409);
      if (l.precio_centimos !== null && l.precio_centimos !== r.precio_centimos) fallo('El precio cambió; actualiza el catálogo y revisa el pedido.', {}, 409);
      const subtotal = l.cantidad * r.precio_centimos;
      total += subtotal;
      if (!Number.isSafeInteger(total) || total > 100000000000) fallo('Importe comercial fuera de rango.');
      lineas.push({ ...l, producto_id: r.producto_id, producto: r.producto, presentacion: r.presentacion,
        categoria_id: r.categoria_id, categoria: r.categoria, precio_centimos: r.precio_centimos, subtotal_centimos: subtotal });
      const ingredientes = r.ingredientes.map((i) => ({ ...i, cantidad_original: multiplicar(i.cantidad, l.cantidad),
        cantidad_base: multiplicar(i.cantidad_base, l.cantidad), unidad_original: i.unidad_ingresada,
        origen: r.tipo === 'directo' ? 'venta_directa' : 'preparacion', referencia_id: r.revision_id, referencia_version: null }));
      const servicio = complementos.resolver(r.categoria_id, l.cantidad).map((i) => ({ ...i,
        cantidad_original: multiplicar(i.cantidad, l.cantidad), unidad_original: i.unidad,
        origen: 'complemento', referencia_id: i.id, referencia_version: i.version }));
      for (const i of [...ingredientes, ...servicio]) {
        const c = { presentacion_id: l.presentacion_id, insumo_id: i.insumo_id, articulo: i.articulo,
          origen: i.origen, referencia_id: i.referencia_id, referencia_version: i.referencia_version,
          cantidad_original: i.cantidad_original, unidad_original_id: i.unidad_medida_id, unidad_original: i.unidad_original,
          cantidad_base: i.cantidad_base, unidad_base_id: i.unidad_base_id, unidad_base: i.unidad_base };
        componentes.push(c);
        const a = agrupados.get(i.insumo_id);
        agrupados.set(i.insumo_id, { insumo_id: i.insumo_id, articulo: i.articulo, unidad_base_id: i.unidad_base_id,
          cantidad: sumar(a?.cantidad ?? 0, i.cantidad_base) });
      }
    }
    const reservas = [...agrupados.values()].map((r) => {
      const i = db.prepare('SELECT * FROM insumos WHERE id=?').get(r.insumo_id);
      const disponible = disponibilidad(db, i).disponible;
      if (r.cantidad > 1e12 || r.cantidad > disponible) fallo(`${r.articulo}: disponibilidad insuficiente (reservas incluidas).`, {}, 409);
      return { ...r, disponible };
    });
    return { lineas, componentes, reservas, total_centimos: total };
  }
  function calcular(d) { return transaccion(db, () => calcularDentro(normalizar(d))); }
  function operacion(d, r, tipo, id, ejecutar) {
    objeto(d); const k = clave(d), autor = responsable(r);
    const solicitud = JSON.stringify([tipo, id, d, autor]);
    return transaccion(db, () => {
      const previo = db.prepare('SELECT * FROM ventas_operaciones WHERE clave=?').get(k);
      if (previo) {
        if (previo.solicitud !== solicitud) fallo('Clave utilizada con otros datos o responsable.', {}, 409);
        return obtener(previo.pedido_id);
      }
      const pedidoId = ejecutar(autor);
      db.prepare('INSERT INTO ventas_operaciones(clave,solicitud,pedido_id) VALUES (?,?,?)').run(k, solicitud, pedidoId);
      return obtener(pedidoId);
    });
  }
  function registrar(d, r, despues = null) {
    const datos = normalizar(d);
    if (d.cobro && !despues) fallo('Utiliza el registro y cobro transaccional de Caja.');
    return operacion(d, r, 'registro', null, (autor) => {
      const c = calcularDentro(datos);
      const id = Number(db.prepare(`INSERT INTO ventas_pedidos(codigo,usuario,modalidad,mesa,observaciones,total_centimos)
        VALUES (?,?,?,?,?,?)`).run(`Q-${crypto.randomUUID()}`, autor.usuario, datos.modalidad, datos.mesa, datos.observaciones, c.total_centimos).lastInsertRowid);
      for (const l of c.lineas) {
        const lineaId = Number(db.prepare(`INSERT INTO ventas_lineas
          (pedido_id,producto_id,presentacion_id,producto,presentacion,categoria_id,categoria,cantidad,precio_centimos,subtotal_centimos,observaciones)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(id,l.producto_id,l.presentacion_id,l.producto,l.presentacion,l.categoria_id,l.categoria,l.cantidad,l.precio_centimos,l.subtotal_centimos,l.observaciones).lastInsertRowid);
        for (const i of c.componentes.filter((i) => i.presentacion_id === l.presentacion_id)) {
          db.prepare(`INSERT INTO ventas_composicion
            (pedido_id,linea_id,insumo_id,articulo,origen,referencia_id,referencia_version,cantidad_original,unidad_original_id,unidad_original,cantidad_base,unidad_base_id,unidad_base)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id,lineaId,i.insumo_id,i.articulo,i.origen,i.referencia_id,i.referencia_version,i.cantidad_original,i.unidad_original_id,i.unidad_original,i.cantidad_base,i.unidad_base_id,i.unidad_base);
        }
      }
      for (const i of c.reservas) db.prepare('INSERT INTO ventas_reservas(pedido_id,insumo_id,unidad_base_id,cantidad) VALUES (?,?,?,?)').run(id,i.insumo_id,i.unidad_base_id,i.cantidad);
      if (despues) despues(id, autor);
      return id;
    });
  }
  function entregar(id, d, r) {
    idValido(id);
    return operacion(d, r, 'entrega', id, (autor) => {
      const p = obtener(id);
      if (p.entrega !== 'pendiente') fallo('El pedido ya fue entregado o cancelado.', {}, 409);
      if (!p.reservas.length || p.reservas.some((i) => i.estado !== 'activa')) fallo('Reservas inconsistentes.', {}, 409);
      // Solo estas reservas dejan de bloquear el stock en esta misma transacción.
      db.prepare("UPDATE ventas_reservas SET estado='consumida',actualizado_en=? WHERE pedido_id=?").run(ahora(), id);
      for (const i of p.reservas) {
        const actual = db.prepare('SELECT * FROM insumos WHERE id=?').get(i.insumo_id);
        if (actual.unidad_medida_id !== i.unidad_base_id) fallo('La base del artículo cambió; revise la reserva.', {}, 409);
        const mov = registrarDentro(db, { insumo_id: i.insumo_id, tipo: 'salida', cantidad: i.cantidad,
          unidad_medida_id: i.unidad_base_id, motivo: `Entrega ${p.codigo}`,
          clave_operacion: `venta_entrega_${id}_${i.insumo_id}` }, autor, 'ventas');
        for (const c of p.composicion.filter((c) => c.insumo_id === i.insumo_id)) {
          const costo = mov.costo_unitario;
          db.prepare('INSERT INTO ventas_consumos(composicion_id,movimiento_id,costo_unitario,costo_total) VALUES (?,?,?,?)')
            .run(c.id, mov.id, costo, costo === null ? null : multiplicar(c.cantidad_base, costo, false));
        }
      }
      const fecha = ahora();
      db.prepare("UPDATE ventas_pedidos SET entrega='entregado',entregado_en=?,entregado_por=?,finalizado_en=CASE WHEN pago='pagado' THEN ? ELSE NULL END WHERE id=?")
        .run(fecha, autor.usuario, fecha, id);
      return id;
    });
  }
  function listar(q = {}) {
    const where = [], params = [];
    const historial = q.vista === 'historial';
    const final = "((entrega='entregado' AND pago='pagado' AND finalizado_en IS NOT NULL) OR (entrega='cancelado' AND pago<>'devolucion_pendiente'))";
    where.push(historial ? final : `NOT ${final}`);
    if (q.q) {
      const busqueda = texto(q.q, 150);
      where.push("(instr(lower(codigo),lower(?))>0 OR EXISTS(SELECT 1 FROM ventas_lineas l WHERE l.pedido_id=p.id AND instr(lower(l.producto),lower(?))>0))");
      params.push(busqueda, busqueda);
    }
    for (const [campo, valores] of [['entrega',['pendiente','entregado','cancelado']], ['pago',['pendiente','pagado','devolucion_pendiente','reembolsado']]]) {
      if (q[campo]) { if (!valores.includes(q[campo])) fallo('Filtro inválido.'); where.push(`${campo}=?`); params.push(q[campo]); }
    }
    if(q.modalidad) {if(!['mesa','llevar'].includes(q.modalidad))fallo('Modalidad inválida.');where.push('modalidad=?');params.push(q.modalidad);}
    if(q.usuario) {where.push('instr(lower(usuario),lower(?))>0');params.push(texto(q.usuario,150));}
    if(q.metodo) {
      if(!['Efectivo','Yape','Plin','Tarjeta'].includes(q.metodo))fallo('Método inválido.');
      where.push('EXISTS(SELECT 1 FROM caja_cobros cb WHERE cb.pedido_id=p.id AND cb.metodo=?)');params.push(q.metodo);
    }
    for(const [campo,signo] of [['desde','>='],['hasta','<=']]) if(q[campo]) {
      if(typeof q[campo]!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(q[campo])||
        !Number.isFinite(Date.parse(q[campo]))||new Date(q[campo]).toISOString().slice(0,10)!==q[campo])fallo('Fecha inválida.');
      where.push(`date(${historial?'COALESCE(cancelado_en,finalizado_en)':'creado_en'},'-5 hours')${signo}?`);params.push(q[campo]);
    }
    if(q.desde&&q.hasta&&q.desde>q.hasta)fallo('Rango de fechas inválido.');
    const filtro = where.join(' AND ');
    const total = db.prepare(`SELECT count(*) n FROM ventas_pedidos p WHERE ${filtro}`).get(...params).n;
    const paginas = Math.max(1, Math.ceil(total / 10)), pagina = Math.min(entero(q.pagina, 1), paginas);
    const ids = db.prepare(`SELECT id FROM ventas_pedidos p WHERE ${filtro} ORDER BY creado_en DESC,id DESC LIMIT 10 OFFSET ?`).all(...params, (pagina-1)*10);
    return { datos: ids.map((p) => obtener(p.id)), total, paginas, pagina, limite: 10 };
  }
  function resumen() {
    return db.prepare(`SELECT count(*) actuales,COALESCE(sum(entrega='pendiente'),0) por_entregar,
      COALESCE(sum(pago='pendiente' AND entrega<>'cancelado'),0) por_cobrar,
      COALESCE(sum(CASE WHEN pago='pendiente' AND entrega<>'cancelado' THEN total_centimos ELSE 0 END),0) pendiente_centimos
      FROM ventas_pedidos WHERE NOT(entrega='entregado' AND pago='pagado' AND finalizado_en IS NOT NULL)
      AND NOT(entrega='cancelado' AND pago<>'devolucion_pendiente')`).get();
  }
  function cancelar(id,d,r,ejecutar) {
    return operacion(d,r,'cancelacion',id,(autor) => {
      const p = obtener(id);
      if (p.entrega==='cancelado') fallo('Pedido ya cancelado.', {}, 409);
      ejecutar(p,autor);
      return id;
    });
  }
  return { obtener, calcular, registrar, entregar, listar, resumen, cancelar };
}
module.exports = { crearServicioVentas };
