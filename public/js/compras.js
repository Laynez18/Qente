// Listado y consulta independientes. Adquisición agrupada en su propio formulario.
import { apiCompras as api } from './api.js?v=qente-008-fix-02';
import { toast } from './util.js?v=qente-ui-final-01';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-final-01';
import { e, dinero, btn, campo, tabla, etiquetas, detalleHtml, modalidades, numero } from './compras-vistas.js?v=qente-ui-costos-01';
import { crearAdquisicion } from './compras-adquisicion.js?v=qente-ui-final-01';

const raiz = document.getElementById('modulo-compras'), $ = (id) => document.getElementById(`comp-${id}`);
let montado = false, pagina = 1, filtros = {}, editor, compra, tipo, foco, ocupado = false, intento = null;
const solicitudes = new Map();
function montar() {
  raiz.innerHTML = `<header class="q-encabezado"><div><p class="compras-kicker">Abastecimiento · QENTE</p><h2 class="q-encabezado__titulo">Compras</h2><p class="q-encabezado__descripcion">Consulta adquisiciones, registra compras y recibe artículos con trazabilidad.</p></div>${btn('+ Nueva compra', 'nueva', 'q-btn--principal')}</header>
    <div id="comp-indicadores" class="q-indicadores q-indicadores--cuatro"></div>
    <section class="q-panel"><h3 class="q-panel__titulo">Historial de compras</h3>
      <form id="comp-filtros" class="q-filtros compras-filtros">${campo('comp-buscar', 'Código o proveedor', 'search', 'maxlength="150" placeholder="Buscar una compra"')}
       <div class="q-campo"><label for="comp-estado">Estado</label><select class="q-control" id="comp-estado"><option value="">Todos</option><option value="pendiente">Pendiente</option><option value="recibida">Recibido</option><option value="cancelada">Cancelada</option></select></div>
      ${campo('comp-desde', 'Desde', 'date')}${campo('comp-hasta', 'Hasta', 'date')}<div class="q-acciones"><button class="q-btn q-btn--principal" type="submit">Filtrar</button>${btn('Limpiar filtros', 'limpiar')}</div></form>
      <div class="compras-leyenda">${Object.values(etiquetas).join('')}</div><div id="comp-lista"></div></section>
    <div id="comp-adquisicion-host"></div>
    <dialog id="comp-modal" class="q-ui q-modal q-modal--animado compras-modal" aria-labelledby="comp-modal-titulo">
      <header class="q-modal__encabezado"><h3 id="comp-modal-titulo" class="q-modal__titulo"></h3>${btn('✕', 'cerrar', 'q-cierre', 'aria-label="Cerrar consulta"')}</header>
      <div class="q-modal__contenido compras-pila"><div id="comp-aviso"></div><div id="comp-detalle" class="compras-pila"></div>
      <section id="comp-recepcion" class="q-panel compras-pila" hidden><div id="comp-checklist"></div><label for="comp-notas">Observaciones de recepción (opcional)</label><textarea id="comp-notas" class="q-control" maxlength="2000" rows="2"></textarea><p class="q-ayuda">Selecciona únicamente líneas físicamente recibidas. Las casillas no actualizan stock hasta confirmar.</p></section>
      </div><footer id="comp-pie" class="q-modal__pie"></footer></dialog>`;
  editor = crearAdquisicion($('adquisicion-host'), refrescar);
  $('filtros').addEventListener('submit', (ev) => {
    ev.preventDefault();
    if ($('desde').value && $('hasta').value && $('desde').value > $('hasta').value) {
      $('hasta').setCustomValidity('La fecha final debe ser igual o posterior a la inicial.'); $('hasta').reportValidity(); return;
    }
    filtros = { q: $('buscar').value.trim(), estado: $('estado').value, desde: $('desde').value, hasta: $('hasta').value }; pagina = 1; listado();
  });
  for (const id of ['desde', 'hasta']) $(id).addEventListener('input', () => $('hasta').setCustomValidity(''));
  raiz.addEventListener('click', actuar);
  $('modal').addEventListener('cancel', (ev) => { ev.preventDefault(); cerrar(); });
  $('modal').addEventListener('close', () => {
    if (!editor.abierto()) {
      if (foco?.isConnected && foco.getClientRects().length) foco.focus();
      else raiz.querySelector('[data-comp="nueva"]')?.focus();
    }
  });
  $('checklist').addEventListener('change', () => {
    const b = $('ejecutar'); if (b && !intento) b.disabled = !seleccionRecepcion().length;
  });
  window.addEventListener('beforeunload', (ev) => { if (intento) { ev.preventDefault(); ev.returnValue = ''; } });
}
async function leer(clave, nodo, fn, pintar) {
  solicitudes.get(clave)?.abort(); const c = new AbortController(); solicitudes.set(clave, c);
  const fin = iniciarCarga(nodo, { tipo: clave === 'detalle' ? 'formulario' : 'tabla', filas: 4 });
  try { const d = await fn(c.signal); if (!c.signal.aborted) { fin(); pintar(d); } }
  catch (error) { if (!c.signal.aborted) { fin(); nodo.replaceChildren(crearEstado('conexion', { mensaje: error.message, accion: () => leer(clave, nodo, fn, pintar), textoAccion: 'Reintentar' })); } }
  finally { fin(); if (solicitudes.get(clave) === c) solicitudes.delete(clave); }
}
function listado() {
  leer('lista', $('lista'), (signal) => api.listar({ ...filtros, pagina }, signal), (d) => {
    pagina = d.pagina;
    $('lista').innerHTML = tabla(['Código', 'Proveedor', 'Fecha', 'Artículos', 'Importe', 'Estado', 'Acciones'], d.datos.map((c) =>
      `<tr class="${c.estado === 'cancelada' ? 'q-fila--inactiva' : ''}"><td><a class="compras-codigo" href="#compra-${c.id}" data-comp="detalle" data-id="${c.id}">${e(c.codigo)} ↗</a></td><td>${e(c.proveedor_nombre)}</td><td>${e(c.fecha)}</td><td>${c.articulos}<small> · ${c.lineas} líneas</small></td><td class="q-importe">${dinero(c.total_centimos / 100)}</td><td>${etiquetas[c.estado]}<small class="q-ayuda">${c.recibidas} de ${c.lineas} líneas recibidas</small></td><td><div class="q-acciones">${btn('Consultar', 'detalle', 'q-btn--compacto', `data-id="${c.id}"`)}${c.estado === 'pendiente' ? (!c.recibidas ? btn('Editar', 'editar', 'q-btn--compacto', `data-id="${c.id}"`) : '') + btn('Confirmar recepción', 'recibir', 'q-btn--principal q-btn--compacto', `data-id="${c.id}"`) + (!c.recibidas ? btn('Cancelar', 'cancelar', 'q-btn--destructivo q-btn--compacto', `data-id="${c.id}"`) : '') : ''}</div></td></tr>`).join('') || '<tr><td colspan="7" class="q-tabla__vacio">Sin compras que mostrar.</td></tr>', 'Listado de compras');
    if (!d.total) $('lista').append(crearEstado(Object.values(filtros).some(Boolean) ? 'sin-coincidencias' : 'vacio', { mensaje: 'Registra una adquisición o ajusta los filtros.' }));
    $('lista').insertAdjacentHTML('beforeend', `<footer class="q-paginacion"><span class="q-contador">${d.total} compras · 10 por página</span><nav class="q-acciones" aria-label="Paginación de compras">${btn('Anterior', 'anterior', '', pagina <= 1 ? 'disabled' : '')}<span>${pagina} / ${d.paginas}</span>${btn('Siguiente', 'siguiente', '', pagina >= d.paginas ? 'disabled' : '')}</nav></footer>`);
  });
}
function indicadores() {
  leer('indicadores', $('indicadores'), (s) => api.resumen(s), (d) => {
    $('indicadores').innerHTML = [['Compras del mes', d.compras_mes, '▤', 'info', d.mes],
      ['Importe del mes', dinero(d.importe_mes_centimos / 100), 'S/', 'neutral', 'Excluye canceladas'],
      ['Pendientes de recepción', d.pendientes, '◷', 'advertencia', 'Global'],
      ['Recibido', d.recibidas, '✓', 'exito', 'Compras completas']].map(([label, v, icono, tono, ayuda]) =>
      `<article class="q-indicador q-tono--${tono}"><span class="q-indicador__icono" aria-hidden="true">${icono}</span><div><h3 class="q-indicador__etiqueta">${label}</h3><strong class="q-indicador__valor">${e(v)}</strong><small class="q-indicador__ayuda">${e(ayuda)}</small></div></article>`).join('');
  });
}
function refrescar() { listado(); indicadores(); }
function abrir(id, accion, b) {
  foco = b; tipo = accion; compra = null; $('aviso').replaceChildren(); $('pie').replaceChildren();
  $('recepcion').hidden = true; $('checklist').replaceChildren(); $('notas').value = '';
  $('notas').disabled = false;
  $('modal-titulo').textContent = 'Consultando compra';
  if (!$('modal').open) $('modal').showModal();
  leer('detalle', $('detalle'), async (s) => {
    const c = await api.obtener(id, s);
    if (accion === 'recibir') c.previa = await api.recepcion(id, s);
    return c;
  }, (c) => {
    compra = c;
    if (accion === 'editar') { $('modal').close(); editor.abrirEdicion(c, b); return; }
    $('modal-titulo').textContent = `${c.codigo} · ${accion === 'recibir' ? 'Confirmar recepción' : accion === 'cancelar' ? 'Cancelar compra' : 'Consulta de compra'}`;
    $('detalle').innerHTML = detalleHtml(c);
    $('pie').innerHTML = btn('Cerrar', 'cerrar');
    if (accion === 'detalle' && c.estado === 'pendiente') $('pie').insertAdjacentHTML('beforeend',
      (!c.recibidas ? btn('Editar', 'editar', '', `data-id="${id}"`) : '') + btn('Confirmar recepción', 'recibir', 'q-btn--principal', `data-id="${id}"`) + (!c.recibidas ? btn('Cancelar compra', 'cancelar', 'q-btn--destructivo', `data-id="${id}"`) : ''));
    if (accion === 'detalle') $('detalle').insertAdjacentHTML('beforeend', comprobantesHtml(c));
    if (accion === 'recibir') {
      $('recepcion').hidden = false;
      $('checklist').innerHTML = tabla(['Artículo / presentación', 'Cantidad adquirida', 'Modalidad', 'Estado', 'Seleccionar'],
        c.lineas.map((l) => {
          const r = c.previa.pendientes.find((r) => r.id === l.id);
          return `<tr><td>${e(l.articulo)}<br><small>${e(l.presentacion)}</small></td><td>${numero(l.cantidad)} presentaciones<br>${numero(l.cantidad_ingresada)} ${e(l.unidad)}</td><td>${e(modalidades[l.modalidad] || 'No registrada')}</td><td>${l.recibido_en ? `Recibido<br><small>${e(l.recibido_en)} · ${e(l.recibido_por)}</small>` : 'Pendiente'}</td><td>${l.recibido_en ? '✓' : `<label><span class="adq-sr">Recibir ${e(l.articulo)} ${e(l.presentacion)}</span><input type="checkbox" data-recibir-linea="${l.id}" ${r?.puede_recibir ? '' : 'disabled'}></label>${!r?.puede_recibir ? `<small class="q-ayuda">${e(r?.impedimentos.join(' ') || 'Recepción no disponible')}</small>` : ''}`}</td></tr>`;
        }).join(''), 'Checklist de recepción por línea');
      $('aviso').replaceChildren(crearEstado('disponible', { titulo: `${c.recibidas} de ${c.lineas.length} líneas recibidas`,
        mensaje: 'Stock y promedio ponderado se revalidan en la transacción de las líneas seleccionadas.' }));
      $('pie').insertAdjacentHTML('beforeend', btn('Confirmar recepción', 'ejecutar', 'q-btn--principal', 'id="comp-ejecutar" disabled'));
    }
    if (accion === 'cancelar') {
      $('aviso').replaceChildren(crearEstado('pendiente', { titulo: 'Cancelar la compra pendiente', mensaje: 'Se conservará su historial sin modificar Inventario. No podrá recibirse ni editarse.' }));
      $('pie').insertAdjacentHTML('beforeend', btn('Confirmar cancelación', 'ejecutar', 'q-btn--destructivo', 'id="comp-ejecutar"'));
    }
  });
}
function cerrar() {
  if (ocupado) return;
  if (intento) { toast('Resuelve el resultado incierto reintentando la misma operación.', 'advertencia'); return; }
  solicitudes.get('detalle')?.abort(); $('modal').close();
}
async function ejecutar() {
  if (ocupado || !compra) return;
  if (!intento) {
    if (tipo === 'recibir' && !seleccionRecepcion().length) return;
    intento = { tipo, id: compra.id, datos: { version: compra.version, clave_operacion: crypto.randomUUID(),
      ...(tipo === 'recibir' ? { lineas: seleccionRecepcion(), observaciones_recepcion: $('notas').value } : {}) } };
  }
  ocupado = true; const fin = ocuparBoton($('ejecutar'), 'Procesando…'); $('modal').setAttribute('aria-busy', 'true');
  const controles = [...$('modal').querySelectorAll('input,textarea,button')].map((n) => [n, n.disabled]);
  controles.forEach(([n]) => { n.disabled = true; });
  let incierto = false, fallo = false;
  try {
    const c = intento.tipo === 'recibir' ? await api.recibir(intento.id, intento.datos) : await api.cancelar(intento.id, intento.datos);
    const recibida = intento.tipo === 'recibir';
    intento = null; $('modal').close(); refrescar(); toast(`${c.codigo}: ${recibida ? `${c.recibidas} de ${c.lineas.length} líneas recibidas` : 'cancelada'}.`, 'exito');
  } catch (error) {
    fallo = true; incierto = !error.status || error.status >= 500;
    if (!incierto) intento = null;
    $('aviso').replaceChildren(crearEstado(incierto ? 'conexion' : 'validacion', {
      titulo: incierto ? 'Resultado incierto · no repitas como operación nueva' : 'La operación no se completó',
      mensaje: incierto ? 'Reintenta exactamente la misma operación con su clave original.' : error.message,
    }));
  } finally {
    controles.forEach(([n, disabled]) => { n.disabled = disabled; }); fin();
    ocupado = false; $('modal').removeAttribute('aria-busy');
    if (fallo) {
      $('ejecutar').disabled = !incierto; $('ejecutar').textContent = incierto ? 'Reintentar misma operación' : 'Reabre para volver a revisar';
      if (incierto) { $('notas').disabled = true; $('checklist').querySelectorAll('input').forEach((n) => { n.disabled = true; }); }
    }
  }
}
function actuar(ev) {
  const b = ev.target.closest('[data-comp]'); if (!b || b.closest('#comp-adquisicion-host')) return;
  ev.preventDefault(); const a = b.dataset.comp;
  if (ocupado || intento && a !== 'ejecutar') return;
  if (a === 'nueva') editor.abrirNueva(b);
  if (a === 'limpiar') { $('filtros').reset(); $('hasta').setCustomValidity(''); filtros = {}; pagina = 1; listado(); }
  if (a === 'anterior' || a === 'siguiente') { pagina += a === 'anterior' ? -1 : 1; listado(); }
  if (['detalle', 'editar', 'recibir', 'cancelar'].includes(a)) {
    if (editor.conCambios() && a === 'editar' && !confirm('¿Descartar el borrador actual para editar esta compra?')) return;
    abrir(Number(b.dataset.id), a, b);
  }
  if (a === 'cerrar') cerrar();
  if (a === 'ejecutar') ejecutar();
  if (a === 'guardar-comprobante') guardarComprobante(b);
}
function seleccionRecepcion() { return [...$('checklist').querySelectorAll('[data-recibir-linea]:checked')].map((n) => Number(n.dataset.recibirLinea)); }
function comprobantesHtml(c) {
  return `<section class="q-panel compras-pila"><h4 class="q-panel__titulo">Comprobantes (opcionales)</h4>
    <div><span class="q-estado q-tono--${c.adjuntos.length ? 'exito' : 'neutral'}" role="status">${c.adjuntos.length ? '<span aria-hidden="true">✓</span> Comprobante adjuntado' : 'Sin comprobante adjunto'}</span></div>
    ${campo('comp-referencia', 'Número o referencia', 'text', `maxlength="150" value="${e(c.comprobante)}"`)}
    <label class="q-campo"><span>${c.adjuntos.length ? 'Adjuntar más archivos' : 'Adjuntar comprobante'} (JPG, PNG o PDF)</span><input id="comp-archivos" class="q-control" type="file" multiple accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"></label>
    ${c.adjuntos.length ? '<span class="q-ayuda">Los nuevos archivos se añaden a los existentes; no los sustituyen.</span>' : ''}
    <span class="q-ayuda">5 MiB por archivo · máximo 10 archivos / 30 MiB. No afecta importes ni inventario.</span>
    <div class="q-acciones">${btn('Guardar comprobantes', 'guardar-comprobante', 'q-btn--principal')}</div><div id="comp-comprobantes-estado" role="status"></div>
    <ul>${c.adjuntos.map((a) => `<li>${e(a.nombre)} · ${numero(a.bytes / 1024)} KiB <a href="/api/admin/compras/${c.id}/adjuntos/${a.id}" target="_blank" rel="noopener noreferrer">${a.mime === 'application/pdf' ? 'Abrir / descargar PDF' : 'Consultar'}</a> · <a href="/api/admin/compras/${c.id}/adjuntos/${a.id}?descargar=1">Descargar</a></li>`).join('')}</ul></section>`;
}
async function guardarComprobante(b) {
  if (!compra || ocupado) return;
  const archivos = [...$('archivos').files];
  if (archivos.some((a) => a.size > 5 * 1024 * 1024 || !/\.(jpe?g|png|pdf)$/i.test(a.name))) {
    toast('Usa JPG, PNG o PDF de hasta 5 MiB.', 'advertencia'); return;
  }
  ocupado = true; const fin = ocuparBoton(b, 'Guardando…');
  $('referencia').disabled = $('archivos').disabled = true;
  try {
    await api.comprobante(compra.id, $('referencia').value);
    for (const archivo of archivos) await api.adjuntar(compra.id, archivo);
    const c = await api.obtener(compra.id);
    compra = c; $('detalle').innerHTML = detalleHtml(c) + comprobantesHtml(c);
    toast('Comprobantes guardados; inventario e importes sin cambios.', 'exito');
  } catch (error) {
    $('comprobantes-estado').textContent = `${error.message} Los archivos ya confirmados se conservan. Puedes reintentar: no se duplicarán.`;
  } finally {
    fin(); ocupado = false; $('referencia').disabled = $('archivos').disabled = false;
  }
}
export function cargarCompras() { if (!montado) { montar(); montado = true; } refrescar(); }
