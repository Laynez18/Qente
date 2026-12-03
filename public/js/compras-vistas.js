import { escapar, formatoMoneda } from './util.js?v=qente-ui-003';
export const e = (v) => escapar(String(v ?? '')).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const dinero = (v) => v === null || !Number.isFinite(v) ? 'Desconocido' : formatoMoneda.format(v);
export const numero = (v) => Number(v).toLocaleString('es-PE', { maximumSignificantDigits: 17 });
export const fechaHora = (v) => v ? new Date(v).toLocaleString('es-PE') : 'No registrada';
export const modalidades = { presencial: 'Presencial', domicilio: 'A domicilio', en_linea: 'Online' };
export const diasTexto = (v) => v === null || v === undefined ? 'Plazo desconocido' : `${numero(v)} días estimados`;
export const btn = (texto, accion, clase = '', extra = '') => `<button type="button" class="q-btn ${clase}" data-comp="${accion}" ${extra}>${texto}</button>`;
export const campo = (id, texto, tipo = 'text', extra = '') => `<div class="q-campo"><label class="q-etiqueta" for="${id}">${texto}</label><input class="q-control" id="${id}" type="${tipo}" ${extra}></div>`;
export const tabla = (cabeceras, filas, label = 'Artículos de la compra') => `<div class="q-tabla-contenedor" role="region" aria-label="${label}" tabindex="0"><table class="q-tabla"><thead><tr>${cabeceras.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table></div>`;
export const etiquetas = {
  pendiente: '<span class="q-estado q-tono--advertencia">◷ Pendiente de recepción</span>',
  recibida: '<span class="q-estado q-tono--exito">✓ Recibido</span>',
  cancelada: '<span class="q-estado q-tono--neutral">× Cancelada</span>',
};
export function condicionesHtml(modalidad, c = {}, dias = null) {
  const enlace = (v) => {
    try {
      const u = new URL(v);
      return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password
        ? `<a href="${e(u.href)}" target="_blank" rel="noopener noreferrer">Abrir canal de adquisición ↗</a>` : '';
    } catch { return ''; }
  };
  if (modalidad === 'presencial') return `<p class="q-ayuda">Recojo en tienda · disponibilidad no confirmada.</p><p class="compras-comentario">${e(c.direccion || 'Dirección no informada')}${c.horario ? `\nHorario: ${e(c.horario)}` : ''}</p>`;
  if (modalidad === 'domicilio') return `<p class="q-ayuda">${e(diasTexto(dias))} · no acredita recepción.</p><p class="compras-comentario">${e(c.plazo_entrega || '')}</p>`;
  if (modalidad === 'en_linea') return `<p>${enlace(c.web_url || c.catalogo_url)}</p><p class="compras-comentario">${e(c.medio_contacto || 'Canal no informado')}</p>`;
  return '<p class="q-ayuda">Modalidad no registrada en esta compra histórica.</p>';
}
export function detalleHtml(c) {
  const costo = (v) => v === null || v === undefined ? 'Desconocido' : `S/ ${numero(v)}`;
  const datos = [['Código', c.codigo || 'Por asignar'], ['Proveedor', c.proveedor_nombre],
    ['Documento', c.proveedor_documento || 'No informado'], ['Fecha de compra', c.fecha],
    ['Fecha de registro', fechaHora(c.creado_en)], ['Modalidades', [...new Set(c.lineas.map((l) => modalidades[l.modalidad] || 'No registrada'))].join(', ')],
    ['Comprobante', c.comprobante || 'No informado'], ['Responsable del registro', c.usuario || 'Se identifica al registrar'],
    ['Última modificación', c.modificado_por || '—']];
  return `<section class="q-panel"><h4 class="q-panel__titulo">Información general</h4><dl class="q-detalle">${datos.map(([k, v]) => `<div><dt>${k}</dt><dd>${e(v)}</dd></div>`).join('')}<div><dt>Estado</dt><dd>${etiquetas[c.estado] || '<span class="q-estado q-tono--info">Por registrar</span>'}</dd></div><div><dt>Recepción</dt><dd>${c.recibidas ?? 0} de ${c.lineas.length} líneas recibidas</dd></div></dl></section>` +
    `<section class="q-panel"><h4 class="q-panel__titulo">Artículos adquiridos</h4>` + tabla(
      ['Artículo / presentación', 'Cantidad / unidad', 'Equivalencia al registrar', 'Precio referencial registrado', 'Precio real', 'Subtotal', 'Modalidad / recepción'],
      c.lineas.map((l) => `<tr><td><strong>${e(l.articulo)}</strong><br>${e(l.presentacion)} · ${numero(l.contenido)} ${e(l.unidad)} por presentación${l.observacion ? `<p class="compras-comentario">Nota histórica: ${e(l.observacion)}</p>` : ''}${l.oferta_observaciones ? `<p class="q-ayuda">Oferta: ${e(l.oferta_observaciones)}</p>` : ''}</td><td>${numero(l.cantidad)} presentaciones<br>${numero(l.cantidad_ingresada)} ${e(l.unidad)}</td><td>${numero(l.cantidad_base)} ${e(l.unidad_base)}</td><td>${dinero(l.precio_referencial_centimos === null ? null : l.precio_referencial_centimos / 100)}<br><small>${e(fechaHora(l.precio_referencial_fecha))}</small></td><td>${dinero(l.precio_real_centimos / 100)}</td><td>${dinero(l.subtotal_centimos / 100)}</td><td>${e(modalidades[l.modalidad] || 'No registrada')}<details><summary>Condiciones</summary>${condicionesHtml(l.modalidad, JSON.parse(l.condiciones_adquisicion || '{}'), l.entrega_estimada_dias)}</details><small>${l.recibido_en ? `Recibido · ${e(fechaHora(l.recibido_en))} · ${e(l.recibido_por)}` : 'Pendiente'}</small></td></tr>`).join('')) + '</section>' +
    `<section class="q-panel"><h4 class="q-panel__titulo">Información económica</h4><dl class="q-detalle"><div><dt>Artículos diferentes</dt><dd>${new Set(c.lineas.map((l) => l.insumo_id)).size}</dd></div><div><dt>Líneas</dt><dd>${c.lineas.length}</dd></div><div><dt>Importe total</dt><dd class="compras-total">${dinero(c.total_centimos / 100)}</dd></div></dl></section>` +
    `<section class="q-panel"><h4 class="q-panel__titulo">Recepción</h4><dl class="q-detalle"><div><dt>Recepción completa</dt><dd>${e(fechaHora(c.recibido_en))}</dd></div><div><dt>Responsable de finalización</dt><dd>${e(c.recibido_por || 'No registrado')}</dd></div><div><dt>Estado</dt><dd>${etiquetas[c.estado] || 'Por registrar'}</dd></div></dl><p class="q-ayuda">Condiciones, plazos y recepciones se consultan por línea. Un plazo no acredita recepción física.</p>${c.observaciones_recepcion ? `<p class="compras-comentario">${e(c.observaciones_recepcion)}</p>` : ''}</section>` +
    (c.valoracion?.length ? `<section class="q-panel"><h4 class="q-panel__titulo">Valoraciones de recepción</h4>` +
      tabla(['Artículo', 'Recepción en base', 'Stock anterior → posterior', 'Costo previo', 'Adquisición / base', 'Promedio / base'],
        c.valoracion.map((g) => `<tr><td>${e(g.articulo || c.lineas.find((l) => l.insumo_id === g.insumo_id)?.articulo)}</td><td>${numero(g.cantidad)} ${e(g.unidad_base)}</td><td>${numero(g.stock_anterior)} → ${g.stock_resultante === undefined ? 'Bloqueado' : numero(g.stock_resultante)}</td><td>${costo(g.costo_anterior)}</td><td>${costo(g.costo_adquisicion)}</td><td>${costo(g.costo_resultante)}</td></tr>`).join('')) + '</section>' : '') +
    `<section class="q-panel"><h4 class="q-panel__titulo">Información adicional</h4><p class="compras-comentario">${e(c.observaciones || 'Sin observaciones registradas.')}</p>${c.proveedor_observaciones ? `<p class="q-ayuda">Proveedor al registrar: ${e(c.proveedor_observaciones)}</p>` : ''}${c.cancelado_en ? `<p class="q-ayuda">Cancelación: ${e(fechaHora(c.cancelado_en))} · ${e(c.cancelado_por)}</p>` : ''}</section>`;
}
