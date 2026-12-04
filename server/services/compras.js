'use strict';
const { fallo, idValido, entero, objeto } = require('./catalogo-util');
const { convertir, multiplicar, sumar } = require('./conversiones');
const { precioCentimos, MAX_CENTIMOS, unidadConteo } = require('./importes');
const { transaccion, registrarDentro, unidad, calcular } = require('./movimientos');
const { costoAdquisicion, promedio } = require('./valoracion-compras');
const { crearServicioProveedores } = require('./proveedores');
const ESTADOS = ['pendiente', 'recibida', 'cancelada'];
const MODALIDADES = ['presencial', 'domicilio', 'en_linea'];
function dias(v) {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1e12) fallo('Días estimados inválidos: informa un número no negativo o deja el dato desconocido.');
  return v;
}
function texto(v, max, obligatorio = false) {
  if (v === undefined && !obligatorio) return '';
  if (typeof v !== 'string' || v.length > max || (obligatorio && !v.trim())) fallo('Texto obligatorio o longitud inválida.');
  return v.trim();
}
function cantidad(v) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0 || v > 1e12) fallo('La cantidad debe ser positiva y no superar 10^12.');
  return v;
}
function fecha(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isFinite(Date.parse(v)) || new Date(v).toISOString().slice(0, 10) !== v) fallo('Fecha inválida; utiliza AAAA-MM-DD.');
  return v;
}
function crearServicioCompras(db) {
  const proveedores = crearServicioProveedores(db);
  function obtener(id) {
    idValido(id);
    const c = db.prepare('SELECT * FROM compras WHERE id=?').get(id);
    if (!c) fallo('Compra no encontrada.', {}, 404);
    const lineas = db.prepare(`SELECT l.*,r.recibido_en,r.recibido_por,r.movimiento_id
      FROM compra_lineas l LEFT JOIN compra_linea_recepciones r ON r.linea_id=l.id WHERE compra_id=? ORDER BY l.id`).all(id);
    return { ...c, comprobante: db.prepare('SELECT referencia FROM compra_comprobantes WHERE compra_id=?').get(id)?.referencia ?? c.comprobante,
      condiciones: JSON.parse(c.condiciones_adquisicion), codigo: `CMP-${String(id).padStart(6, '0')}`,
      lineas, recibidas: lineas.filter((l) => l.recibido_en).length,
      adjuntos: db.prepare('SELECT id,nombre,mime,length(contenido) bytes,creado_en,usuario FROM compra_adjuntos WHERE compra_id=? ORDER BY id').all(id),
      valoracion: [...db.prepare('SELECT * FROM recepciones_compra WHERE compra_id=? ORDER BY insumo_id').all(id),
        ...db.prepare(`SELECT v.*,e.recibido_en,e.recibido_por FROM compra_recepcion_valoraciones v
          JOIN compra_recepcion_eventos e ON e.id=v.evento_id WHERE e.compra_id=? ORDER BY e.id,v.insumo_id`).all(id)] };
  }
  function pendiente(id, version) {
    const c = obtener(id);
    if (c.estado !== 'pendiente') fallo('Solo pueden modificarse o recibirse compras pendientes.', {}, 409);
    if (!Number.isSafeInteger(version) || c.version !== version) fallo('La compra cambió. Vuelve a abrirla antes de continuar.', {}, 409);
    return c;
  }
  function validar(d, anterior = null) {
    objeto(d); idValido(d.proveedor_id);
    const p = proveedores.obtener(d.proveedor_id);
    if (!p.estado) fallo('El proveedor está inactivo. Reactívalo en Proveedores antes de registrar.', {}, 409);
    if (!Array.isArray(d.lineas) || !d.lineas.length || d.lineas.length > 200) fallo('Incorpora entre 1 y 200 líneas de compra.');
    const ofertasIncluidas = new Set();
    const lineas = d.lineas.map((l) => {
      objeto(l); idValido(l.insumo_id);
      const i = db.prepare('SELECT * FROM insumos WHERE id=? AND estado=1').get(l.insumo_id);
      if (!i) fallo('Un artículo está inactivo o no existe. Revisa la selección.', {}, 409);
      let oferta = null;
      if (l.oferta_id !== null && l.oferta_id !== undefined) {
        if (ofertasIncluidas.has(l.oferta_id)) fallo('Una oferta ya está incorporada. Modifica su cantidad en las líneas.');
        ofertasIncluidas.add(l.oferta_id);
        oferta = proveedores.obtenerOferta(idValido(l.oferta_id));
        if (!oferta.disponible || oferta.proveedor_id !== p.id || oferta.insumo_id !== i.id) fallo('La oferta no está disponible para este proveedor/artículo. Selecciónala nuevamente.', {}, 409);
        if (oferta.version !== l.oferta_version) fallo('La oferta cambió. Selecciónala nuevamente para revisar su referencia.', {}, 409);
        if (l.presentacion !== oferta.presentacion || l.contenido !== oferta.cantidad || l.unidad_medida_id !== oferta.unidad_medida_id) fallo('La presentación de la oferta cambió. Selecciónala nuevamente o utiliza una presentación personalizada.', {}, 409);
      }
      const modalidad = l.modalidad === undefined ? d.modalidad ?? null : l.modalidad;
      // NULL solo permite consultar conversiones y conservar contratos legados.
      if (modalidad !== null && (!MODALIDADES.includes(modalidad) || !p[modalidad] || oferta && !oferta[modalidad]))
        fallo('Selecciona una modalidad habilitada y compatible para cada línea.', {}, 409);
      const condiciones = modalidad === 'presencial' ? { direccion: p.direccion, horario: p.horario } :
        modalidad === 'domicilio' ? { plazo_entrega: p.plazo_entrega } :
        modalidad === 'en_linea' ? { web_url: p.web_url, catalogo_url: p.catalogo_url, medio_contacto: p.medio_contacto } : {};
      const u = unidad(db, l.unidad_medida_id), base = unidad(db, i.unidad_medida_id);
      const contenido = cantidad(l.contenido), n = cantidad(l.cantidad);
      const ingresada = calcular(() => multiplicar(contenido, n));
      const convertida = calcular(() => convertir(ingresada, u, base));
      cantidad(ingresada); cantidad(convertida);
      if ((unidadConteo(u.nombre, u.abreviatura) && !Number.isSafeInteger(ingresada)) ||
          (unidadConteo(base.nombre, base.abreviatura) && !Number.isSafeInteger(convertida))) fallo(`«${i.nombre}»: la cantidad física de unidades debe ser entera.`);
      const precio = precioCentimos(l.precio_real);
      const subtotal = calcular(() => multiplicar(precio, n));
      if (!Number.isSafeInteger(subtotal) || subtotal > MAX_CENTIMOS) fallo(`«${i.nombre}»: el subtotal debe expresarse en céntimos completos y respetar el límite monetario. Ajusta cantidad o precio.`);
      return { insumo_id: i.id, articulo: i.nombre, oferta_id: oferta?.id ?? null,
        oferta_version: oferta?.version ?? null, presentacion: texto(l.presentacion, 150, true),
        contenido, unidad_medida_id: u.id, unidad: u.abreviatura, cantidad: n,
        cantidad_ingresada: ingresada, cantidad_base: convertida, unidad_base_id: base.id, unidad_base: base.abreviatura,
        precio_referencial_centimos: oferta?.precio_centimos ?? null, precio_referencial_fecha: oferta?.precio_actualizado_en ?? null,
        oferta_observaciones: oferta?.observaciones || '', precio_real_centimos: precio, subtotal_centimos: subtotal,
        observacion: texto(l.observacion, 500), modalidad, condiciones_adquisicion: JSON.stringify(condiciones),
        entrega_estimada_dias: modalidad === 'domicilio' ? oferta ? oferta.entrega_estimada_dias : dias(l.entrega_estimada_dias) : null };
    });
    const total = lineas.reduce((n, l) => n + l.subtotal_centimos, 0);
    if (!Number.isSafeInteger(total) || total > MAX_CENTIMOS) fallo('El importe total supera S/ 1 000 000 000.');
    const modalidad = lineas.every((l) => l.modalidad === lineas[0].modalidad) ? lineas[0].modalidad : null;
    return { proveedor_id: p.id, proveedor_nombre: p.nombre,
      proveedor_documento: `${p.documento_tipo} ${p.documento_numero}`.trim(), proveedor_observaciones: p.observaciones,
      fecha: fecha(d.fecha), comprobante: texto(d.comprobante, 150), observaciones: texto(d.observaciones, 2000),
      modalidad, condiciones_adquisicion: modalidad ? lineas[0].condiciones_adquisicion : '{}',
      entrega_estimada_dias: modalidad === 'domicilio' && lineas.every((l) => l.entrega_estimada_dias === lineas[0].entrega_estimada_dias)
        ? lineas[0].entrega_estimada_dias : null,
      total_centimos: total, lineas };
  }
  function insertarLineas(id, lineas) {
    for (const l of lineas) {
      const campos = Object.keys(l);
      db.prepare(`INSERT INTO compra_lineas(compra_id,${campos.join(',')}) VALUES (?,${campos.map(() => '?').join(',')})`).run(id, ...Object.values(l));
    }
  }
  function operacion(tipo, id, d, responsable, ejecutar) {
    objeto(d);
    if (!responsable?.usuario) fallo('Responsable no identificado.', {}, 403);
    if (typeof d.clave_operacion !== 'string' || !/^[a-zA-Z0-9_-]{16,100}$/.test(d.clave_operacion)) fallo('Se requiere una clave única de operación.');
    // Canonicalizar claves de objetos; el orden de líneas sí forma parte del borrador.
    const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v).sort().filter((k) => k !== 'clave_operacion').map((k) => [k, canon(v[k])])) : v;
    const solicitud = JSON.stringify(canon({ tipo, id, datos: d, responsable }));
    return transaccion(db, () => {
      const anterior = db.prepare('SELECT * FROM operaciones_compra WHERE clave=?').get(d.clave_operacion);
      if (anterior) {
        if (anterior.solicitud !== solicitud) fallo('La clave de operación corresponde a otros datos. Reabre la compra antes de continuar.', {}, 409);
        return obtener(anterior.compra_id);
      }
      const compraId = ejecutar();
      db.prepare('INSERT INTO operaciones_compra(clave,solicitud,compra_id) VALUES (?,?,?)').run(d.clave_operacion, solicitud, compraId);
      return obtener(compraId);
    });
  }
  function prepararRecepcion(c) {
    const impedimentos = [], grupos = new Map(), lineas = [];
    const p = proveedores.obtener(c.proveedor_id);
    if (!p.estado) impedimentos.push('Proveedor inactivo: reactívalo en Proveedores para recibir la compra.');
    for (const l of c.lineas.filter((l) => !l.recibido_en)) {
      try {
        const i = db.prepare('SELECT * FROM insumos WHERE id=?').get(l.insumo_id);
        if (!i?.estado) fallo(`«${l.articulo}»: artículo inactivo. Reactívalo en Inventario.`);
        const u = unidad(db, l.unidad_medida_id), base = unidad(db, i.unidad_medida_id);
        const q = calcular(() => convertir(l.cantidad_ingresada, u, base));
        cantidad(q);
        if (unidadConteo(base.nombre, base.abreviatura) && !Number.isSafeInteger(q)) fallo(`«${l.articulo}»: equivalencia no entera en unidades.`);
        const costo_linea = calcular(() => costoAdquisicion(l.subtotal_centimos, q));
        lineas.push({ ...l, recepcion_cantidad: q, recepcion_unidad: base.abreviatura, costo_linea });
        let g = grupos.get(i.id);
        if (!g) {
          g = { insumo_id: i.id, articulo: l.articulo, unidad_base_id: base.id, unidad_base: base.abreviatura,
            cantidad: 0, importe_centimos: 0, stock_anterior: i.stock_actual, costo_anterior: i.costo_unitario };
          grupos.set(i.id, g);
        }
        g.cantidad = calcular(() => sumar(g.cantidad, q)); g.importe_centimos += l.subtotal_centimos;
      } catch (error) { impedimentos.push(error.message); }
    }
    for (const g of grupos.values()) {
      try {
        if (g.stock_anterior > 0 && g.costo_anterior === null) fallo(`«${g.articulo}»: tiene existencias positivas con costo desconocido. Informa el costo por unidad base en Inventario con sustento real y vuelve a revisar la recepción. No se asumirá cero.`);
        g.stock_resultante = calcular(() => sumar(g.stock_anterior, g.cantidad));
        if (g.cantidad > 1e12 || g.stock_resultante > 1e12) fallo(`«${g.articulo}»: la recepción excede el límite de existencias.`);
        g.costo_adquisicion = calcular(() => costoAdquisicion(g.importe_centimos, g.cantidad));
        g.costo_resultante = calcular(() => promedio(g.stock_anterior, g.costo_anterior, g.importe_centimos, g.cantidad));
      } catch (error) { impedimentos.push(error.message); }
    }
    return { puede_recibir: impedimentos.length === 0, impedimentos, lineas, valoracion: [...grupos.values()] };
  }
  function recibirDentro(c, d, responsable) {
    if (c.estado === 'cancelada') fallo('La compra está cancelada.', {}, 409);
    let ids = d.lineas;
    if (ids === undefined) ids = c.lineas.filter((l) => !l.recibido_en).map((l) => l.id);
    if (!Array.isArray(ids) || ids.length > 200 || new Set(ids).size !== ids.length ||
      ids.some((id) => !Number.isSafeInteger(id) || !c.lineas.some((l) => l.id === id))) fallo('Selección de líneas inválida.');
    const seleccionadas = c.lineas.filter((l) => ids.includes(l.id) && !l.recibido_en);
    // Una línea confirmada jamás produce otra entrada, incluso con clave nueva.
    if (!seleccionadas.length) return;
    for (const l of seleccionadas) {
      if (db.prepare('SELECT 1 FROM movimientos_inventario WHERE clave_operacion=?').get(`compra-${c.id}-linea-${l.id}`))
        fallo('Existe una entrada sin correspondencia de recepción; detener y revisar integridad.', {}, 409);
    }
    if (c.estado !== 'pendiente') fallo('La compra no está pendiente.', {}, 409);
    if (d.version !== undefined && c.version !== d.version) fallo('La compra cambió; vuelve a revisar sus líneas.', {}, 409);
    const previa = prepararRecepcion({ ...c, lineas: seleccionadas });
    if (!previa.puede_recibir) fallo('No se puede recibir la compra. ' + previa.impedimentos.join(' '), { recepcion: previa.impedimentos }, 409);
    const observaciones = texto(d.observaciones_recepcion, 2000);
    const evento = Number(db.prepare('INSERT INTO compra_recepcion_eventos(compra_id,recibido_por) VALUES (?,?)').run(c.id, responsable.usuario).lastInsertRowid);
    const instante = db.prepare('SELECT recibido_en FROM compra_recepcion_eventos WHERE id=?').get(evento).recibido_en;
    for (const l of previa.lineas) {
      const movimiento = registrarDentro(db, { insumo_id: l.insumo_id, tipo: 'entrada', cantidad: l.cantidad_ingresada,
        unidad_medida_id: l.unidad_medida_id, motivo: `Recepción ${c.codigo}`,
        observacion: observaciones, clave_operacion: `compra-${c.id}-linea-${l.id}` }, responsable, `compra:${c.id}`,
      { adquisicion: { costo_unitario: l.costo_linea, costo_total: l.subtotal_centimos / 100 } });
      db.prepare('INSERT INTO compra_linea_recepciones(linea_id,movimiento_id,recibido_en,recibido_por,observaciones) VALUES (?,?,?,?,?)')
        .run(l.id, movimiento.id, instante, responsable.usuario, observaciones);
    }
    // Promedio por artículo, incluyendo todas sus presentaciones en esta recepción.
    for (const g of previa.valoracion) {
      db.prepare("UPDATE insumos SET costo_unitario=?,actualizado_en=datetime('now') WHERE id=?").run(g.costo_resultante, g.insumo_id);
      db.prepare(`INSERT INTO compra_recepcion_valoraciones(evento_id,insumo_id,unidad_base_id,unidad_base,cantidad,importe_centimos,
        stock_anterior,stock_resultante,costo_anterior,costo_adquisicion,costo_resultante) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
        .run(evento, g.insumo_id, g.unidad_base_id, g.unidad_base, g.cantidad, g.importe_centimos,
          g.stock_anterior, g.stock_resultante, g.costo_anterior, g.costo_adquisicion, g.costo_resultante);
    }
    const completa = !db.prepare(`SELECT 1 FROM compra_lineas l LEFT JOIN compra_linea_recepciones r ON r.linea_id=l.id
      WHERE l.compra_id=? AND r.linea_id IS NULL`).get(c.id);
    if (completa) db.prepare(`UPDATE compras SET estado='recibida',recibido_en=?,
      recibido_por=?,observaciones_recepcion=?,modificado_por=?,version=version+1,
       actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`).run(instante, responsable.usuario, observaciones, responsable.usuario, c.id);
    else db.prepare(`UPDATE compras SET version=version+1,modificado_por=?,actualizado_en=? WHERE id=?`)
      .run(responsable.usuario, instante, c.id);
  }
  function guardarDentro(id, d, responsable) {
      if (d.recibir !== undefined && typeof d.recibir !== 'boolean') fallo('Indicador de recepción inválido.');
      const anterior = id !== null ? pendiente(id, d.version) : null;
      if (anterior?.recibidas) fallo('Una compra con recepciones conserva sus datos comerciales. Solo se permite recibir pendientes o actualizar comprobantes.', {}, 409);
      if (anterior && anterior.proveedor_id !== d.proveedor_id) fallo('La edición conserva el proveedor de la compra.');
      const v = validar(d, anterior), { lineas, ...cabecera } = v;
      if (lineas.some((l) => !l.modalidad)) fallo('Cada línea requiere una modalidad de adquisición.');
      if (id === null) {
        const campos = Object.keys(cabecera);
        id = Number(db.prepare(`INSERT INTO compras(${campos.join(',')},administrador_id,usuario,modificado_por) VALUES (${campos.map(() => '?').join(',')},?,?,?)`)
          .run(...Object.values(cabecera), responsable.id ?? null, responsable.usuario, responsable.usuario).lastInsertRowid);
      } else {
        const campos = Object.keys(cabecera);
        db.prepare(`UPDATE compras SET ${campos.map((k) => `${k}=?`).join(',')},modificado_por=?,version=version+1,
          actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`).run(...Object.values(cabecera), responsable.usuario, id);
        db.prepare('DELETE FROM compra_lineas WHERE compra_id=?').run(id);
        db.prepare(`UPDATE compra_comprobantes SET referencia=?,actualizado_por=?,actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now')
          WHERE compra_id=?`).run(v.comprobante, responsable.usuario, id);
      }
      insertarLineas(id, lineas);
      if (d.recibir_lineas !== undefined && (!Array.isArray(d.recibir_lineas) || new Set(d.recibir_lineas).size !== d.recibir_lineas.length ||
        d.recibir_lineas.some((i) => !Number.isSafeInteger(i) || i < 0 || i >= lineas.length))) fallo('Selección de recepción inválida.');
      if (d.recibir || d.recibir_lineas?.length) {
        const c = obtener(id);
        let seleccion;
        if (d.recibir_lineas !== undefined) seleccion = d.recibir_lineas.map((i) => c.lineas[i].id);
        recibirDentro(c, { ...d, version: c.version, lineas: seleccion }, responsable);
      }
      return id;
  }
  function guardar(id, d, responsable) {
    return operacion(id === null ? 'crear' : 'editar', id, d, responsable, () => guardarDentro(id, d, responsable));
  }
  function validarAdquisicion(d) {
    objeto(d);
    if (!Array.isArray(d.grupos) || !d.grupos.length || d.grupos.length > 50) fallo('La adquisición debe tener entre 1 y 50 grupos.');
    const claves = new Set(), ofertas = new Set();
    let cantidadLineas = 0;
    const grupos = d.grupos.map((g) => {
      objeto(g);
      if (g.recibir !== undefined && typeof g.recibir !== 'boolean') fallo('La recepción por grupo debe ser explícita.');
      const v = validar({ ...g, fecha: d.fecha, observaciones: d.observaciones });
      cantidadLineas += v.lineas.length;
      if (v.lineas.some((l) => !l.modalidad)) fallo('Cada línea requiere una modalidad de adquisición.');
      const clave = v.proveedor_id;
      if (claves.has(clave)) fallo('Solo se permite una compra por proveedor dentro de la adquisición.');
      claves.add(clave);
      for (const l of v.lineas) {
        if (l.oferta_id !== null) {
          if (ofertas.has(l.oferta_id)) fallo('Una oferta ya está incorporada. Modifica su cantidad en las líneas.');
          ofertas.add(l.oferta_id);
        }
      }
      return { ...v, recibir: g.recibir === true, recepcion: prepararRecepcion(v),
        recepcion_lineas: v.lineas.map((l) => prepararRecepcion({ ...v, lineas: [l] })) };
    });
    if (cantidadLineas > 200) fallo('La adquisición admite hasta 200 líneas en total.');
    const total = grupos.reduce((n, g) => n + g.total_centimos, 0);
    if (!Number.isSafeInteger(total)) fallo('El importe agregado excede la precisión monetaria permitida.');
    return { grupos, total_centimos: total, compras_generadas: grupos.length };
  }
  function guardarAdquisicion(d, responsable) {
    objeto(d);
    if (!responsable?.usuario) fallo('Responsable no identificado.', {}, 403);
    if (typeof d.clave_operacion !== 'string' || !/^[a-zA-Z0-9_-]{16,100}$/.test(d.clave_operacion)) fallo('Se requiere una clave única de adquisición.');
    const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v).sort().filter((k) => k !== 'clave_operacion').map((k) => [k, canon(v[k])])) : v;
    const solicitud = JSON.stringify(canon({ datos: d, responsable }));
    return transaccion(db, () => {
      const previo = db.prepare('SELECT solicitud FROM adquisiciones_compra WHERE clave=?').get(d.clave_operacion);
      if (previo) {
        if (previo.solicitud !== solicitud) fallo('La clave de adquisición corresponde a otros datos.', {}, 409);
      } else {
        validarAdquisicion(d);
        db.prepare('INSERT INTO adquisiciones_compra(clave,solicitud) VALUES (?,?)').run(d.clave_operacion, solicitud);
        for (const g of d.grupos) {
          const id = guardarDentro(null, { ...g, fecha: d.fecha, observaciones: d.observaciones }, responsable);
          db.prepare('INSERT INTO adquisicion_compras(clave,compra_id) VALUES (?,?)').run(d.clave_operacion, id);
        }
      }
      return { compras: db.prepare('SELECT compra_id FROM adquisicion_compras WHERE clave=? ORDER BY compra_id').all(d.clave_operacion).map((c) => obtener(c.compra_id)) };
    });
  }
  function recibir(id, d, r) {
    return operacion('recibir', id, d, r, () => { recibirDentro(obtener(id), d, r); return id; });
  }
  function cancelar(id, d, r) {
    return operacion('cancelar', id, d, r, () => {
      const c = pendiente(id, d.version);
      if (c.recibidas) fallo('No se permite cancelar una compra con recepciones confirmadas.', {}, 409);
      db.prepare(`UPDATE compras SET estado='cancelada',cancelado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
        cancelado_por=?,modificado_por=?,version=version+1,actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`).run(r.usuario, r.usuario, id);
      return id;
    });
  }
  function listar(q = {}) {
    const condiciones = [], params = [];
    if (q.q) {
      const buscar = texto(q.q, 150);
      condiciones.push("(instr(clave_categoria(proveedor_nombre),clave_categoria(?))>0 OR instr('CMP-'||printf('%06d',c.id),upper(?))>0)");
      params.push(buscar, buscar);
    }
    if (q.estado) { if (!ESTADOS.includes(q.estado)) fallo('Estado inválido.'); condiciones.push('c.estado=?'); params.push(q.estado); }
    if (q.desde) { condiciones.push('fecha>=?'); params.push(fecha(q.desde)); }
    if (q.hasta) { condiciones.push('fecha<=?'); params.push(fecha(q.hasta)); }
    if (q.desde && q.hasta && q.desde > q.hasta) fallo('El rango de fechas es inválido.');
    const where = condiciones.length ? ` WHERE ${condiciones.join(' AND ')}` : '';
    const total = db.prepare(`SELECT count(*) n FROM compras c${where}`).get(...params).n;
    const paginas = Math.max(1, Math.ceil(total / 10)), pagina = Math.min(entero(q.pagina, 1), paginas);
    const datos = db.prepare(`SELECT c.*,(SELECT count(DISTINCT insumo_id) FROM compra_lineas WHERE compra_id=c.id) articulos,
      (SELECT count(*) FROM compra_lineas WHERE compra_id=c.id) lineas,
      (SELECT count(*) FROM compra_lineas l JOIN compra_linea_recepciones r ON r.linea_id=l.id WHERE l.compra_id=c.id) recibidas
      FROM compras c${where} ORDER BY fecha DESC,c.id DESC LIMIT 10 OFFSET ?`)
      .all(...params, (pagina - 1) * 10).map((c) => ({ ...c, codigo: `CMP-${String(c.id).padStart(6, '0')}` }));
    return { datos, total, pagina, paginas, limite: 10 };
  }
  function resumen() {
    // Fechas de compra son días comerciales sin zona; mes calendario de Perú.
    const mes = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit' }).format(new Date());
    return { ...db.prepare(`SELECT count(CASE WHEN substr(fecha,1,7)=? THEN 1 END) compras_mes,
      coalesce(sum(CASE WHEN substr(fecha,1,7)=? AND estado<>'cancelada' THEN total_centimos ELSE 0 END),0) importe_mes_centimos,
      count(CASE WHEN estado='pendiente' THEN 1 END) pendientes,
       count(CASE WHEN estado='recibida' THEN 1 END) recibidas FROM compras`).get(mes, mes),
       lineas_pendientes:db.prepare(`SELECT count(*) n FROM compra_lineas l JOIN compras c ON c.id=l.compra_id
         LEFT JOIN compra_linea_recepciones r ON r.linea_id=l.id WHERE c.estado='pendiente' AND r.linea_id IS NULL`).get().n,mes };
  }
  return { obtener, listar, resumen, guardar, recibir, cancelar, guardarAdquisicion, calcularAdquisicion: validarAdquisicion,
    calcular: (d) => { const c = validar(d); return { ...c, recepcion: prepararRecepcion(c),
      recepcion_lineas: c.lineas.map((l) => prepararRecepcion({ ...c, lineas: [l] })) }; },
    recepcion: (id) => {
      const c = obtener(id); if (c.estado !== 'pendiente') fallo('La compra no está pendiente de recepción.', {}, 409);
      return { ...prepararRecepcion(c), pendientes: c.lineas.filter((l) => !l.recibido_en).map((l) => ({
        id: l.id, ...prepararRecepcion({ ...c, lineas: [l] }),
      })) };
    } };
}
module.exports = { crearServicioCompras };
