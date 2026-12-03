// Listado y consulta independientes. Adquisición agrupada en su propio formulario.
import { apiCompras as api } from './api.js?v=qente-008-fix-01';
import { toast } from './util.js?v=qente-ui-003';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-003';
import { e, dinero, btn, campo, tabla, etiquetas, detalleHtml } from './compras-vistas.js?v=qente-008-fix-01';
import { crearAdquisicion } from './compras-adquisicion.js?v=qente-008-fix-01';

const raiz = document.getElementById('modulo-compras'), $ = (id) => document.getElementById(`comp-${id}`);
let montado = false, pagina = 1, filtros = {}, editor, compra, tipo, foco, ocupado = false, intento = null;
const solicitudes = new Map();
function montar() {
  raiz.innerHTML = `<header class="q-encabezado"><div><p class="compras-kicker">Abastecimiento · QENTE</p><h2 class="q-encabezado__titulo">Compras</h2><p class="q-encabezado__descripcion">Consulta adquisiciones, registra compras y recibe artículos con trazabilidad.</p></div>${btn('+ Nueva compra', 'nueva', 'q-btn--principal')}</header>
    <div id="comp-indicadores" class="q-indicadores q-indicadores--cuatro"></div>
    <section class="q-panel"><h3 class="q-panel__titulo">Historial de compras</h3>
      <form id="comp-filtros" class="q-filtros compras-filtros">${campo('comp-buscar', 'Código o proveedor', 'search', 'maxlength="150" placeholder="Buscar una compra"')}
      <div class="q-campo"><label for="comp-estado">Estado</label><select class="q-control" id="comp-estado"><option value="">Todos</option><option value="pendiente">Pendientes</option><option value="recibida">Recibidas</option><option value="cancelada">Canceladas</option></select></div>
      ${campo('comp-desde', 'Desde', 'date')}${campo('comp-hasta', 'Hasta', 'date')}<div class="q-acciones"><button class="q-btn q-btn--principal" type="submit">Filtrar</button>${btn('Limpiar filtros', 'limpiar')}</div></form>
      <div class="compras-leyenda">${Object.values(etiquetas).join('')}</div><div id="comp-lista"></div></section>
    <div id="comp-adquisicion-host"></div>
    <dialog id="comp-modal" class="q-ui q-modal q-modal--animado compras-modal" aria-labelledby="comp-modal-titulo">
      <header class="q-modal__encabezado"><h3 id="comp-modal-titulo" class="q-modal__titulo"></h3>${btn('✕', 'cerrar', 'q-cierre', 'aria-label="Cerrar consulta"')}</header>
      <div class="q-modal__contenido compras-pila"><div id="comp-aviso"></div><div id="comp-detalle" class="compras-pila"></div>
      <section id="comp-recepcion" class="q-panel compras-pila" hidden><label for="comp-notas">Observaciones de recepción</label><textarea id="comp-notas" class="q-control" maxlength="2000"></textarea><label><input type="checkbox" id="comp-confirmar"> Confirmo la recepción física completa de esta compra.</label><p class="q-ayuda">La entrega estimada no confirma recepción. Un impedimento revierte toda la operación.</p></section>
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
  $('confirmar').addEventListener('change', () => { const b = $('ejecutar'); if (b) b.disabled = !$('confirmar').checked || !compra?.previa?.puede_recibir; });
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
      `<tr class="${c.estado === 'cancelada' ? 'q-fila--inactiva' : ''}"><td><a class="compras-codigo" href="#compra-${c.id}" data-comp="detalle" data-id="${c.id}">${e(c.codigo)} ↗</a></td><td>${e(c.proveedor_nombre)}</td><td>${e(c.fecha)}</td><td>${c.articulos}<small> · ${c.lineas} líneas</small></td><td class="q-importe">${dinero(c.total_centimos / 100)}</td><td>${etiquetas[c.estado]}</td><td><div class="q-acciones">${btn('Consultar', 'detalle', 'q-btn--compacto', `data-id="${c.id}"`)}${c.estado === 'pendiente' ? btn('Editar', 'editar', 'q-btn--compacto', `data-id="${c.id}"`) + btn('Recibir', 'recibir', 'q-btn--principal q-btn--compacto', `data-id="${c.id}"`) + btn('Cancelar', 'cancelar', 'q-btn--destructivo q-btn--compacto', `data-id="${c.id}"`) : ''}</div></td></tr>`).join('') || '<tr><td colspan="7" class="q-tabla__vacio">Sin compras que mostrar.</td></tr>', 'Listado de compras');
    if (!d.total) $('lista').append(crearEstado(Object.values(filtros).some(Boolean) ? 'sin-coincidencias' : 'vacio', { mensaje: 'Registra una adquisición o ajusta los filtros.' }));
    $('lista').insertAdjacentHTML('beforeend', `<footer class="q-paginacion"><span class="q-contador">${d.total} compras · 10 por página</span><nav class="q-acciones" aria-label="Paginación de compras">${btn('Anterior', 'anterior', '', pagina <= 1 ? 'disabled' : '')}<span>${pagina} / ${d.paginas}</span>${btn('Siguiente', 'siguiente', '', pagina >= d.paginas ? 'disabled' : '')}</nav></footer>`);
  });
}
function indicadores() {
  leer('indicadores', $('indicadores'), (s) => api.resumen(s), (d) => {
    $('indicadores').innerHTML = [['Compras del mes', d.compras_mes, '▤', 'info', d.mes],
      ['Importe del mes', dinero(d.importe_mes_centimos / 100), 'S/', 'neutral', 'Excluye canceladas'],
      ['Pendientes de recepción', d.pendientes, '◷', 'advertencia', 'Global'],
      ['Recibidas', d.recibidas, '✓', 'exito', 'Histórico']].map(([label, v, icono, tono, ayuda]) =>
      `<article class="q-indicador q-tono--${tono}"><span class="q-indicador__icono" aria-hidden="true">${icono}</span><div><h3 class="q-indicador__etiqueta">${label}</h3><strong class="q-indicador__valor">${e(v)}</strong><small class="q-indicador__ayuda">${e(ayuda)}</small></div></article>`).join('');
  });
}
function refrescar() { listado(); indicadores(); }
function abrir(id, accion, b) {
  foco = b; tipo = accion; compra = null; $('aviso').replaceChildren(); $('pie').replaceChildren();
  $('recepcion').hidden = true; $('confirmar').checked = false; $('notas').value = '';
  $('confirmar').disabled = false; $('notas').disabled = false;
  $('modal-titulo').textContent = 'Consultando compra';
  if (!$('modal').open) $('modal').showModal();
  leer('detalle', $('detalle'), async (s) => {
    const c = await api.obtener(id, s);
    if (accion === 'recibir') c.previa = await api.recepcion(id, s);
    return c;
  }, (c) => {
    compra = c;
    if (accion === 'editar') { $('modal').close(); editor.abrirEdicion(c, b); return; }
    $('modal-titulo').textContent = `${c.codigo} · ${accion === 'recibir' ? 'Recepción completa' : accion === 'cancelar' ? 'Cancelar compra' : 'Consulta de compra'}`;
    $('detalle').innerHTML = detalleHtml(c.previa ? { ...c, valoracion: c.previa.valoracion } : c);
    $('pie').innerHTML = btn('Cerrar', 'cerrar');
    if (accion === 'detalle' && c.estado === 'pendiente') $('pie').insertAdjacentHTML('beforeend',
      btn('Editar', 'editar', '', `data-id="${id}"`) + btn('Recibir artículos', 'recibir', 'q-btn--principal', `data-id="${id}"`) + btn('Cancelar compra', 'cancelar', 'q-btn--destructivo', `data-id="${id}"`));
    if (accion === 'recibir') {
      $('recepcion').hidden = false;
      $('aviso').replaceChildren(crearEstado(c.previa.puede_recibir ? 'disponible' : 'validacion', {
        titulo: c.previa.puede_recibir ? 'Recepción completa disponible' : 'Recepción bloqueada · sin cambios parciales',
        mensaje: c.previa.puede_recibir ? 'Se revalidarán existencias y promedio ponderado dentro de la transacción.' : c.previa.impedimentos.join('\n'),
      }));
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
    if (tipo === 'recibir' && (!$('confirmar').checked || !compra.previa?.puede_recibir)) return;
    intento = { tipo, id: compra.id, datos: { version: compra.version, clave_operacion: crypto.randomUUID(),
      ...(tipo === 'recibir' ? { observaciones_recepcion: $('notas').value } : {}) } };
  }
  ocupado = true; const fin = ocuparBoton($('ejecutar'), 'Procesando…'); $('modal').setAttribute('aria-busy', 'true');
  const controles = [...$('modal').querySelectorAll('input,textarea,button')].map((n) => [n, n.disabled]);
  controles.forEach(([n]) => { n.disabled = true; });
  let incierto = false, fallo = false;
  try {
    const c = intento.tipo === 'recibir' ? await api.recibir(intento.id, intento.datos) : await api.cancelar(intento.id, intento.datos);
    intento = null; $('modal').close(); refrescar(); toast(`${c.codigo}: ${c.estado === 'recibida' ? 'recepción registrada' : 'cancelada'}.`, 'exito');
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
      if (incierto) { $('notas').disabled = true; $('confirmar').disabled = true; }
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
}
export function cargarCompras() { if (!montado) { montar(); montado = true; } refrescar(); }
