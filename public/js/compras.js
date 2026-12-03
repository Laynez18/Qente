// QENTE-008-B/C: editor de 008-A, compras reales y recepción completa transaccional.
import { apiProveedores as api, apiCompras as compras, apiInventario } from './api.js?v=qente-008-bc';
import { escapar, formatoMoneda, toast } from './util.js?v=qente-ui-003';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-003';

const raiz = document.getElementById('modulo-compras');
const $ = (id) => document.getElementById(`comp-${id}`);
const e = (v) => escapar(String(v ?? '')).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const dinero = (v) => v === null || !Number.isFinite(v) ? 'Por definir' : formatoMoneda.format(v);
const numero = (v) => Number(v).toLocaleString('es-PE', { maximumSignificantDigits: 12 });
const btn = (texto, accion, clase = '', extra = '') => `<button type="button" class="q-btn ${clase}" data-comp="${accion}" ${extra}>${texto}</button>`;
const campo = (id, texto, tipo = 'text', extra = '') => `<div class="q-campo"><label class="q-etiqueta" for="comp-${id}">${texto}</label><input class="q-control" id="comp-${id}" type="${tipo}" ${extra}></div>`;
const tabla = (cabeceras, filas) => `<div class="q-tabla-contenedor" role="region" aria-label="Artículos de la compra" tabindex="0"><table class="q-tabla"><thead><tr>${cabeceras.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table></div>`;
const etiquetas = {
  pendiente: '<span class="q-estado q-tono--advertencia">◷ Pendiente de recepción</span>',
  recibida: '<span class="q-estado q-tono--exito">✓ Recibida</span>',
  cancelada: '<span class="q-estado q-tono--neutral">× Cancelada</span>',
};
let montado = false, proveedor = null, lineas = [], pagina = 1, modo = 'proveedor';
let ofertas = [], articulos = [], proveedores = [], paginaP = 1, paginaO = 1;
let fechaInicial = '', focoDialogo = null;
let paginaH = 1, filtrosH = {}, editada = null, inicial = '', unidades = [];
let operando = false, intento = null, revision = null, reemplazar = null;
let buscarSinOferta = false, contextoRecepcion = '';
const consultas = new Map();
const fechaHora = (v) => v ? new Date(v).toLocaleString('es-PE') : '—';
function payload() {
  return { proveedor_id: proveedor?.id ?? null, fecha: $('fecha').value, comprobante: $('comprobante').value,
    observaciones: $('observaciones').value, version: editada?.version,
    lineas: lineas.map((l) => ({ insumo_id: l.articuloId, oferta_id: l.ofertaId ?? null, oferta_version: l.ofertaVersion,
      presentacion: l.presentacion, contenido: Number(l.contenidoIngresado), unidad_medida_id: Number(l.unidadId),
      cantidad: Number(l.cantidad), precio_real: l.precio, observacion: l.nota })) };
}
function hayCambios() {
  return Boolean(intento || (inicial && JSON.stringify(payload()) !== inicial));
}

function montar() {
  raiz.innerHTML = `
    <header class="q-encabezado"><div><p class="compras-kicker">Abastecimiento · QENTE</p><h2 class="q-encabezado__titulo">Compras</h2>
      <p class="q-encabezado__descripcion">Organiza tus adquisiciones y prepara la recepción de artículos en un solo lugar.</p></div>${btn('+ Nueva compra', 'nueva', 'q-btn--principal')}</header>
    <div class="compras-aviso" id="comp-alcance"></div>
    <div id="comp-inicio">
      <div id="comp-indicadores" class="q-indicadores q-indicadores--cuatro"></div>
      <section class="q-panel"><div class="compras-cabecera"><div><h3 class="q-panel__titulo">Historial de compras</h3><p class="q-ayuda">Adquisiciones y seguimiento de su recepción.</p></div><span class="q-estado q-tono--info">Registro y trazabilidad</span></div>
        <form id="comp-filtros" class="q-filtros compras-filtros">
          ${campo('buscar', 'Código o proveedor', 'search', 'maxlength="150" placeholder="Buscar una compra"')}
          <div class="q-campo"><label for="comp-estado">Estado</label><select class="q-control" id="comp-estado"><option value="">Todos</option><option value="pendiente">Pendientes</option><option value="recibida">Recibidas</option><option value="cancelada">Canceladas</option></select></div>
          ${campo('desde', 'Desde', 'date')}${campo('hasta', 'Hasta', 'date')}
          <div class="q-acciones"><button class="q-btn q-btn--principal" type="submit">Filtrar</button>${btn('Limpiar filtros', 'limpiar')}</div>
        </form>
        <div class="compras-leyenda"><span class="q-ayuda">Estados:</span>${Object.values(etiquetas).join('')}</div>
        <div id="comp-historial-estado"></div>
      </section>
    </div>
    <section id="comp-editor" hidden aria-labelledby="comp-editor-titulo">
      <div class="compras-cabecera"><div><p class="compras-kicker">01 · Preparar adquisición</p><h3 id="comp-editor-titulo" class="q-panel__titulo" tabindex="-1">Nueva compra</h3><span id="comp-editor-estado" class="q-estado q-tono--info">Borrador sin registrar</span></div><div class="q-acciones">${btn('Volver al historial', 'volver')}${btn('Descartar cambios', 'descartar', 'q-btn--destructivo')}</div></div>
      <div class="compras-layout">
        <div class="compras-pila">
          <section class="q-panel"><h4 class="q-panel__titulo">1. Proveedor y documento</h4>
            <div id="comp-proveedor-elegido" class="compras-elegido">Selecciona un proveedor o comienza buscando un artículo.</div>
            <form id="comp-buscar-proveedor" class="q-filtros">${campo('q-proveedor', 'Buscar proveedor activo', 'search', 'maxlength="150" placeholder="Nombre o documento"')}<button class="q-btn" type="submit">Buscar proveedores</button></form>
            <div id="comp-proveedores" class="compras-resultados"></div>
            <div class="q-grupo">${campo('fecha', 'Fecha de compra *', 'date', 'required')}${campo('comprobante', 'Comprobante (opcional)', 'text', 'maxlength="150" placeholder="Tipo, serie y número"')}</div>
          </section>
          <section class="q-panel"><h4 class="q-panel__titulo">2. Buscar artículos y presentaciones</h4>
            <div class="compras-modos" role="group" aria-label="Modalidad de búsqueda">${btn('Por proveedor', 'modo-proveedor', '', 'aria-pressed="true"')}${btn('Por artículo', 'modo-articulo', '', 'aria-pressed="false"')}</div>
            <p id="comp-ayuda-busqueda" class="q-ayuda"></p>
            <form id="comp-buscar-ofertas" class="q-filtros">${campo('q-articulo', 'Buscar artículo', 'search', 'maxlength="150" placeholder="Nombre del artículo"')}<button class="q-btn q-btn--principal" type="submit">Buscar artículos</button></form>
            <div class="compras-modos" role="group" aria-label="Origen de la presentación">${btn('Ofertas de proveedores', 'fuente-ofertas', '', 'aria-pressed="true"')}${btn('Comprar sin oferta previa', 'fuente-inventario', '', 'aria-pressed="false"')}</div>
            <div id="comp-reemplazo" class="compras-elegido" hidden></div>
            <div id="comp-ofertas" class="compras-resultados"></div>
            <div id="comp-sin-oferta" class="compras-resultados" hidden></div>
          </section>
          <section class="q-panel"><div class="compras-cabecera"><div><h4 class="q-panel__titulo">3. Artículos incorporados</h4><p class="q-ayuda">El precio real corresponde a una presentación adquirida. Paginar conserva todo el borrador.</p></div><span id="comp-cantidad" class="q-estado"></span></div>
            <div id="comp-lineas" class="compras-lineas"></div>
            <nav id="comp-paginacion-lineas" class="q-paginacion" aria-label="Artículos del borrador"></nav>
          </section>
          <section class="q-panel"><h4 class="q-panel__titulo">4. Observaciones</h4><div class="q-campo"><label for="comp-observaciones">Notas de la compra (opcional)</label><textarea class="q-control" id="comp-observaciones" maxlength="2000" placeholder="Indicaciones para revisar o recibir los artículos."></textarea></div></section>
        </div>
        <aside class="q-panel compras-resumen" aria-label="Resumen económico del borrador">
          <p class="compras-kicker">Tu adquisición</p><h4 class="q-panel__titulo">Resumen de compra</h4><div id="comp-resumen" aria-live="polite" aria-atomic="true"></div>
          <p class="q-ayuda">El servidor confirma los importes y conversiones al revisar. Registrar como pendiente no modifica Inventario.</p>
          <div id="comp-validacion" class="compras-error" role="alert" hidden></div>
          ${btn('Ver detalle del borrador', 'detalle')}
          ${btn('Registrar compra', 'registrar', '', 'aria-describedby="comp-integracion"')}
          ${btn('Registrar y recibir', 'recibir', 'q-btn--principal', 'aria-describedby="comp-integracion"')}
          <p id="comp-integracion" class="q-ayuda">Revisa antes de confirmar. Recibir incrementa existencias y aplica el promedio ponderado móvil autorizado.</p>
        </aside>
      </div>
    </section>
    <dialog id="comp-modal" class="q-ui q-modal q-modal--animado compras-modal" aria-labelledby="comp-modal-titulo">
      <header class="q-modal__encabezado"><div><p class="compras-kicker" id="comp-modal-paso"></p><h3 id="comp-modal-titulo" class="q-modal__titulo"></h3></div>${btn('✕', 'cerrar-modal', 'q-cierre', 'aria-label="Cerrar revisión"')}</header>
      <div class="q-modal__contenido compras-pila"><div id="comp-modal-aviso"></div><div id="comp-detalle"></div>
        <section id="comp-recepcion" hidden class="compras-pila"><div class="q-campo"><label for="comp-notas-recepcion">Observaciones de recepción</label><textarea id="comp-notas-recepcion" class="q-control" maxlength="2000" placeholder="Estado de los artículos o indicaciones de recepción."></textarea></div>
          <label><input type="checkbox" id="comp-confirmar"> Confirmo la recepción física completa de los artículos indicados.</label>
          <p class="q-ayuda">Si algún artículo no puede recibirse, no se registrará ninguna entrada. Las compras recibidas no pueden editarse ni cancelarse.</p></section>
      </div><footer class="q-modal__pie">${btn('Volver', 'cerrar-modal')}<button id="comp-confirmacion" type="button" class="q-btn q-btn--principal" disabled>Confirmar</button></footer>
    </dialog>`;
  $('alcance').append(crearEstado('disponible', { titulo: 'De la adquisición a tus existencias',
    mensaje: 'Registra como pendiente o confirma la recepción completa. El precio real no cambia las ofertas del proveedor.' }));
  $('filtros').addEventListener('submit', (ev) => {
    ev.preventDefault();
    if ($('desde').value && $('hasta').value && $('desde').value > $('hasta').value) {
      $('hasta').setCustomValidity('La fecha final debe ser igual o posterior a la inicial.'); $('hasta').reportValidity(); return;
    }
    filtrosH = { q: $('buscar').value.trim(), estado: $('estado').value, desde: $('desde').value, hasta: $('hasta').value };
    paginaH = 1; historial();
  });
  $('hasta').addEventListener('input', () => $('hasta').setCustomValidity(''));
  $('desde').addEventListener('input', () => $('hasta').setCustomValidity(''));
  $('buscar-proveedor').addEventListener('submit', (ev) => { ev.preventDefault(); paginaP = 1; buscarProveedores(); });
  $('buscar-ofertas').addEventListener('submit', (ev) => { ev.preventDefault(); paginaO = 1; buscarOfertas(); });
  raiz.addEventListener('click', actuar);
  $('editor').addEventListener('input', (ev) => {
    if (ev.target.dataset.linea) editarLinea(ev.target);
    $('validacion').hidden = true;
    ev.target.removeAttribute('aria-invalid');
  });
  $('editor').addEventListener('change', (ev) => {
    if (ev.target.matches('select[data-linea]')) editarLinea(ev.target);
  });
  $('modal').addEventListener('cancel', (ev) => { ev.preventDefault(); cerrarModal(); });
  $('modal').addEventListener('close', () => focoDialogo?.focus());
  $('confirmar').addEventListener('change', () => {
    $('confirmacion').disabled = !$('confirmar').checked || !revision?.recepcion?.puede_recibir;
  });
  $('confirmacion').addEventListener('click', confirmarOperacion);
  window.addEventListener('beforeunload', (ev) => { if (hayCambios()) { ev.preventDefault(); ev.returnValue = ''; } });
}

function historial() {
  const params = { ...filtrosH, pagina: paginaH };
  leer('historial', 'historial-estado', (signal) => compras.listar(params, signal), (d) => {
    paginaH = d.pagina;
    $('historial-estado').innerHTML = tabla(['Código', 'Proveedor', 'Fecha', 'Artículos', 'Importe', 'Estado', 'Acciones'],
      d.datos.map((c) => `<tr class="${c.estado === 'cancelada' ? 'q-fila--inactiva' : ''}"><td><strong>${e(c.codigo)}</strong></td><td>${e(c.proveedor_nombre)}</td><td>${e(c.fecha)}</td><td>${c.articulos}<small class="q-ayuda"> · ${c.lineas} líneas</small></td><td class="q-importe">${dinero(c.total_centimos / 100)}</td><td>${etiquetas[c.estado]}</td><td><div class="q-acciones">${btn('Ver detalle', 'ver-guardada', 'q-btn--compacto', `data-id="${c.id}"`)}${c.estado === 'pendiente' ? [
        btn('Editar', 'editar-guardada', 'q-btn--compacto', `data-id="${c.id}"`),
        btn('Recibir artículos', 'recibir-guardada', 'q-btn--principal q-btn--compacto', `data-id="${c.id}"`),
        btn('Cancelar compra', 'cancelar-guardada', 'q-btn--destructivo q-btn--compacto', `data-id="${c.id}"`),
      ].join('') : ''}</div></td></tr>`).join('') || '<tr><td colspan="7" class="q-tabla__vacio">No hay compras que mostrar.</td></tr>');
    if (!d.datos.length) $('historial-estado').append(crearEstado(Object.values(filtrosH).some(Boolean) ? 'sin-coincidencias' : 'vacio', {
      titulo: Object.values(filtrosH).some(Boolean) ? 'Sin coincidencias' : 'Aún no hay compras registradas',
      mensaje: 'Prepara una compra o ajusta los filtros para consultar tu historial.',
    }));
    $('historial-estado').insertAdjacentHTML('beforeend', `<footer class="q-paginacion"><span class="q-contador">${d.total} compras · 10 por página</span><nav class="q-acciones" aria-label="Paginación de compras">${btn('Anterior', 'h-anterior', '', d.pagina <= 1 ? 'disabled' : '')}<span>${d.pagina} / ${d.paginas}</span>${btn('Siguiente', 'h-siguiente', '', d.pagina >= d.paginas ? 'disabled' : '')}</nav></footer>`);
  });
}
function indicadores() {
  leer('indicadores', 'indicadores', (signal) => compras.resumen(signal), (d) => {
    $('indicadores').innerHTML = [
      ['Compras del mes', '▤', 'info', d.compras_mes, `Fecha de compra · ${d.mes}`],
      ['Importe del mes', 'S/', 'neutral', dinero(d.importe_mes_centimos / 100), 'Excluye canceladas'],
      ['Pendientes de recepción', '◷', 'advertencia', d.pendientes, 'Todas las pendientes'],
      ['Recibidas', '✓', 'exito', d.recibidas, 'Histórico recibido'],
    ].map(([texto, icono, tono, valor, ayuda]) => `<article class="q-indicador q-tono--${tono}"><span class="q-indicador__icono" aria-hidden="true">${icono}</span><div><h3 class="q-indicador__etiqueta">${texto}</h3><strong class="q-indicador__valor">${e(valor)}</strong><small class="q-indicador__ayuda">${e(ayuda)}</small></div></article>`).join('');
  });
}

function abrirEditor() {
  $('inicio').hidden = true; $('editor').hidden = false;
  if (!fechaInicial) {
    const hoy = new Date();
    $('fecha').value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    fechaInicial = $('fecha').value;
    inicial = JSON.stringify(payload());
  }
  $('editor-titulo').textContent = editada ? `Editar ${editada.codigo}` : 'Nueva compra';
  $('editor-estado').textContent = editada ? 'Pendiente de recepción · edición' : 'Borrador sin registrar';
  raiz.querySelector('[data-comp="registrar"]').textContent = editada ? 'Guardar cambios' : 'Registrar compra';
  raiz.querySelector('[data-comp="recibir"]').textContent = editada ? 'Guardar y recibir' : 'Registrar y recibir';
  if (!unidades.length) cargarUnidades();
  ayudaBusqueda(); renderLineas(); $('editor-titulo').focus();
}
async function cargarUnidades() {
  try {
    const d = await apiInventario.catalogos(); unidades = d.unidades;
    if (!$('editor').hidden) renderLineas();
  } catch {
    $('validacion').hidden = false; $('validacion').textContent = 'No se pudieron cargar las unidades. Vuelve a abrir el editor para reintentar.';
  }
}
function ayudaBusqueda() {
  $('ayuda-busqueda').textContent = modo === 'proveedor'
    ? 'Selecciona un proveedor y explora sus presentaciones de abastecimiento disponibles.'
    : 'Busca un artículo para comparar ofertas de proveedores o incorporarlo en su unidad base sin oferta previa.';
  raiz.querySelector('[data-comp="modo-proveedor"]').setAttribute('aria-pressed', String(modo === 'proveedor'));
  raiz.querySelector('[data-comp="modo-articulo"]').setAttribute('aria-pressed', String(modo === 'articulo'));
}

// Lecturas cancelables por bloque; las respuestas antiguas no pisan búsquedas nuevas.
async function leer(clave, id, consulta, pintar) {
  consultas.get(clave)?.abort();
  const controller = new AbortController(); consultas.set(clave, controller);
  const bloque = $(id), fin = iniciarCarga(bloque, { tipo: 'listado', filas: 3 });
  try {
    const datos = await consulta(controller.signal);
    if (controller.signal.aborted) return;
    fin(); pintar(datos);
  } catch (error) {
    if (controller.signal.aborted) return;
    const validacion = error.status && error.status < 500;
    fin(); bloque.replaceChildren(crearEstado(validacion ? 'validacion' : 'conexion', { mensaje: error.message,
      ...(validacion ? {} : { accion: () => leer(clave, id, consulta, pintar), textoAccion: 'Reintentar consulta' }) }));
  } finally {
    fin();
    if (consultas.get(clave) === controller) consultas.delete(clave);
  }
}
function paginacion(actual, paginas, prefijo) {
  return `<nav class="q-paginacion" aria-label="Paginación de ${prefijo === 'p' ? 'proveedores' : 'ofertas'}">${btn('Anterior', `${prefijo}-anterior`, '', actual <= 1 ? 'disabled' : '')}<span class="q-contador">Página ${actual} de ${paginas || 1} · 5 por página</span>${btn('Siguiente', `${prefijo}-siguiente`, '', actual >= (paginas || 1) ? 'disabled' : '')}</nav>`;
}
function buscarProveedores() {
  const solicitada = paginaP;
  const params = { q: $('q-proveedor').value.trim(), estado: 'activos', pagina: Math.ceil(paginaP / 2) };
  leer('proveedores', 'proveedores', (signal) => api.listar(params, signal), (d) => {
    const paginas = Math.max(1, Math.ceil(d.total / 5)); paginaP = Math.min(solicitada, paginas);
    proveedores = d.datos.slice(((paginaP - 1) % 2) * 5, ((paginaP - 1) % 2) * 5 + 5);
    $('proveedores').innerHTML = proveedores.map((p) => `<div class="compras-opcion"><div><strong>${e(p.nombre)}</strong><small>${e(p.codigo)} · ${e(p.nombre_comercial || 'Proveedor de abastecimiento')}</small>${p.observaciones ? `<small>${e(p.observaciones)}</small>` : ''}</div>${btn(proveedor?.id === p.id ? 'Seleccionado' : 'Seleccionar', 'proveedor', '', `data-id="${p.id}"`)}</div>`).join('') + paginacion(paginaP, paginas, 'p');
    if (!proveedores.length) $('proveedores').prepend(crearEstado('sin-coincidencias', { mensaje: 'No hay proveedores activos que coincidan con tu búsqueda.' }));
  });
}
function buscarOfertas() {
  consultas.get('ofertas')?.abort();
  $('ofertas').hidden = buscarSinOferta; $('sin-oferta').hidden = !buscarSinOferta;
  raiz.querySelector('[data-comp="fuente-ofertas"]').setAttribute('aria-pressed', String(!buscarSinOferta));
  raiz.querySelector('[data-comp="fuente-inventario"]').setAttribute('aria-pressed', String(buscarSinOferta));
  $('sin-oferta').replaceChildren();
  if (modo === 'proveedor' && !proveedor) {
    $(buscarSinOferta ? 'sin-oferta' : 'ofertas').replaceChildren(crearEstado('pendiente', { titulo: 'Selecciona un proveedor', mensaje: 'O cambia a «Por artículo» para comenzar desde Inventario.' })); return;
  }
  const q = $('q-articulo').value.trim(), porArticulo = modo === 'articulo', solicitada = paginaO;
  const paginaApi = Math.ceil(solicitada / 2);
  const params = { q_articulo: q, pagina: paginaApi };
  if (!porArticulo) params.proveedor_id = proveedor.id;
  if (reemplazar !== null) params.insumo_id = lineas[reemplazar].articuloId;
  leer('ofertas', buscarSinOferta ? 'sin-oferta' : 'ofertas', async (signal) => {
    const [o, a] = await Promise.all([api.ofertasDisponibles(params, signal),
      api.articulos({ q, pagina: paginaApi }, signal)]);
    return { o, a };
  }, ({ o, a }) => {
    const paginas = Math.max(1, Math.ceil((buscarSinOferta ? a.total : o.total) / 5));
    paginaO = Math.min(solicitada, paginas);
    // Los servicios acotan cada conjunto por separado; no repetir su última página
    // cuando el otro conjunto tiene más resultados.
    const apiActual = Math.ceil(paginaO / 2), inicio = ((paginaO - 1) % 2) * 5;
    ofertas = o.pagina === apiActual ? o.datos.slice(inicio, inicio + 5) : [];
    articulos = a.pagina === apiActual ? a.datos.slice(inicio, inicio + 5) : [];
    if (reemplazar !== null) articulos = articulos.filter((a) => a.id === lineas[reemplazar].articuloId);
    $('ofertas').hidden = buscarSinOferta; $('sin-oferta').hidden = !buscarSinOferta;
    raiz.querySelector('[data-comp="fuente-ofertas"]').setAttribute('aria-pressed', String(!buscarSinOferta));
    raiz.querySelector('[data-comp="fuente-inventario"]').setAttribute('aria-pressed', String(buscarSinOferta));
    $('ofertas').innerHTML = `<h5 class="q-panel__titulo">Compara presentaciones de abastecimiento</h5>` + ofertas.map((v) => {
      const incorporada = lineas.some((l) => l.ofertaId === v.id);
      return `<div class="compras-opcion"><div><strong>${e(v.articulo)}</strong><small>${e(v.proveedor)} · ${e(v.presentacion)} · ${numero(v.cantidad)} ${e(v.unidad_ingresada)}</small><small>Equivale a ${numero(v.cantidad_base)} ${e(v.unidad_base)} · Referencial: ${dinero(v.precio_centimos === null ? null : v.precio_centimos / 100)}</small><small>Por unidad base: ${v.precio_por_base === null ? 'Desconocido' : `S/ ${numero(v.precio_por_base)}`} / ${e(v.unidad_base)} · Actualizado: ${e(fechaHora(v.precio_actualizado_en))}</small>${v.observaciones ? `<p class="q-ayuda">${e(v.observaciones)}</p>` : ''}${incorporada ? '<span class="q-estado q-tono--exito">✓ Incorporada</span>' : ''}</div>${btn(reemplazar !== null ? 'Usar presentación' : incorporada ? 'Ver incorporada' : 'Incorporar', 'oferta', '', `data-id="${v.id}"`)}</div>`;
    }).join('') + paginacion(paginaO, paginas, 'o');
    if (!ofertas.length) $('ofertas').prepend(crearEstado('sin-coincidencias', { mensaje: 'No hay ofertas disponibles en esta página. Puedes buscar por artículo para comprar sin oferta previa.' }));
    {
      $('sin-oferta').innerHTML = `<h5 class="q-panel__titulo">Desde Inventario · sin oferta previa</h5><p class="q-ayuda">Incorpora el artículo en su unidad base. Selecciona también un proveedor para revisar la compra.</p>` +
        articulos.map((a) => `<div class="compras-opcion"><div><strong>${e(a.nombre)}</strong><small>Unidad base: ${e(a.unidad_base)} · precio real por informar</small>${lineas.some((l) => l.articuloId === a.id) ? '<span class="q-estado">Ya incorporado en la compra</span>' : ''}</div>${btn(reemplazar !== null ? 'Usar unidad base' : 'Incorporar en unidad base', 'articulo', '', `data-id="${a.id}"`)}</div>`).join('') + paginacion(paginaO, paginas, 'o');
      if (!articulos.length) $('sin-oferta').append(crearEstado('sin-coincidencias', { mensaje: 'No hay artículos activos en esta página de la búsqueda.' }));
    }
  });
}
function elegirProveedor(p) {
  if (proveedor && proveedor.id !== p.id && lineas.length) {
    if (!confirm('Cambiar de proveedor retirará los artículos del borrador. ¿Continuar?')) return false;
    lineas = []; pagina = 1; reemplazar = null;
  }
  proveedor = p;
  $('proveedor-elegido').innerHTML = `<span class="q-ayuda">Proveedor de esta compra</span><br><strong>${e(p.nombre)}</strong>`;
  renderLineas(); return true;
}
function incorporar(v, oferta) {
  if (reemplazar !== null && (oferta ? v.insumo_id : v.id) !== lineas[reemplazar].articuloId) {
    toast('Selecciona una presentación del mismo artículo o cancela la sustitución.', 'advertencia'); return;
  }
  if (oferta && (!proveedor || proveedor.id !== v.proveedor_id)) {
    if (!elegirProveedor({ id: v.proveedor_id, nombre: v.proveedor })) return;
  }
  const clave = `${oferta ? 'o' : 'a'}-${v.id}`;
  const existente = lineas.find((l) => l.clave === clave);
  if (existente && (reemplazar === null || lineas[reemplazar] !== existente)) {
    pagina = Math.floor(lineas.indexOf(existente) / 5) + 1; renderLineas();
    toast('El artículo ya está incorporado; ajusta su cantidad en el borrador.', 'info'); return;
  }
  const nueva = { clave, articuloId: oferta ? v.insumo_id : v.id, nombre: oferta ? v.articulo : v.nombre,
    ofertaId: oferta ? v.id : null, ofertaVersion: oferta ? v.version : undefined,
    contenidoIngresado: oferta ? v.cantidad : 1,
    unidadId: v.unidad_medida_id, unidadOriginal: v.unidad_medida_id,
    factorBase: oferta ? v.cantidad_base / v.cantidad : 1,
    presentacion: oferta ? v.presentacion : `Unidad base (${v.unidad_base})`,
    base: v.unidad_base, contenido: oferta ? v.cantidad_base : 1,
    referencia: oferta && v.precio_centimos !== null ? v.precio_centimos / 100 : null,
    cantidad: reemplazar !== null ? lineas[reemplazar].cantidad : '1',
    precio: oferta && v.precio_centimos !== null ? (v.precio_centimos / 100).toFixed(2) : '', nota: '' };
  if (reemplazar !== null) {
    lineas[reemplazar] = nueva; pagina = Math.floor(reemplazar / 5) + 1; reemplazar = null;
    $('reemplazo').hidden = true;
  } else { lineas.push(nueva); pagina = Math.ceil(lineas.length / 5); }
  renderLineas(); buscarOfertas();
  toast('Presentación incorporada al borrador.', 'info');
}
function magnitud(v) {
  const n = v === '' ? null : Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 1e12 ? n : null;
}
function subtotal(l) {
  const cantidad = magnitud(l.cantidad), precio = magnitud(l.precio);
  return cantidad > 0 && precio !== null && cantidad * precio <= 1e9 ? cantidad * precio : null;
}
function equivalencia(l) {
  const n = magnitud(l.cantidad);
  const contenido = magnitud(l.contenidoIngresado);
  if (Number(l.unidadId) !== Number(l.unidadOriginal)) return 'Se confirma al revisar';
  return n > 0 && contenido > 0 && Number.isFinite(n * contenido * l.factorBase) && n * contenido * l.factorBase <= 1e12
    ? `${numero(n * contenido * l.factorBase)} ${l.base}` : 'Por definir';
}
function renderLineas() {
  const paginas = Math.max(1, Math.ceil(lineas.length / 5)); pagina = Math.min(pagina, paginas);
  $('cantidad').textContent = `${lineas.length} líneas de compra`;
  $('lineas').innerHTML = lineas.slice((pagina - 1) * 5, pagina * 5).map((l, pos) => {
    const i = (pagina - 1) * 5 + pos;
    return `<article class="compras-linea"><header class="compras-cabecera"><div><h4>${i + 1}. ${e(l.nombre)}</h4><p id="comp-procedencia-${i}" class="q-ayuda">${l.ofertaId ? 'Presentación de oferta · referencia registrada al revisar' : 'Presentación personalizada · sin oferta vinculada'}</p></div><div class="q-acciones">${btn('Cambiar presentación', 'cambiar-presentacion', 'q-btn--compacto', `data-indice="${i}"`)}${btn('Retirar', 'retirar', 'q-btn--destructivo q-btn--compacto', `data-indice="${i}" aria-label="Retirar ${e(l.nombre)}"`)}</div></header>
      <div class="q-grupo">
        <div class="q-campo"><label for="comp-l-${i}-presentacion">Presentación *</label><input id="comp-l-${i}-presentacion" class="q-control" maxlength="150" value="${e(l.presentacion)}" data-linea="${i + 1}" data-campo="presentacion"></div>
        <div class="q-campo"><label for="comp-l-${i}-contenidoIngresado">Contenido por presentación *</label><input id="comp-l-${i}-contenidoIngresado" class="q-control" type="number" min="0" max="1000000000000" step="any" value="${e(l.contenidoIngresado)}" data-linea="${i + 1}" data-campo="contenidoIngresado"></div>
        <div class="q-campo"><label for="comp-l-${i}-unidadId">Unidad del contenido *</label><select id="comp-l-${i}-unidadId" class="q-control" data-linea="${i + 1}" data-campo="unidadId">${unidades.map((u) => `<option value="${u.id}" ${Number(l.unidadId) === u.id ? 'selected' : ''}>${e(u.nombre)} (${e(u.abreviatura)})</option>`).join('')}</select><small class="q-campo__ayuda">El servidor verifica compatibilidad al revisar.</small></div>
      </div>
      <div class="q-grupo">
        <div class="q-campo"><label for="comp-l-${i}-cantidad">Cantidad de presentaciones *</label><input id="comp-l-${i}-cantidad" class="q-control" type="number" min="0.00000001" max="1000000000000" step="any" value="${e(l.cantidad)}" data-linea="${i + 1}" data-campo="cantidad"></div>
        <div class="q-campo"><label for="comp-l-${i}-ref">Referencial por presentación</label><input id="comp-l-${i}-ref" class="q-control" readonly value="${e(dinero(l.referencia))}"><small class="q-campo__ayuda">Se utiliza como precio real inicial editable.</small></div>
        <div class="q-campo"><label for="comp-l-${i}-precio">Precio real por presentación (S/) *</label><input id="comp-l-${i}-precio" class="q-control" type="number" min="0" max="1000000000" step="0.01" value="${e(l.precio)}" placeholder="Por informar" data-linea="${i + 1}" data-campo="precio"><small class="q-campo__ayuda">Vacío: por definir · cero: adquisición gratuita.</small></div>
      </div><div class="q-campo"><label for="comp-l-${i}-nota">Observación del artículo</label><input id="comp-l-${i}-nota" class="q-control" maxlength="500" value="${e(l.nota)}" data-linea="${i + 1}" data-campo="nota"></div>
      <footer class="compras-linea-pie"><span>Equivalencia estimada: <strong id="comp-eq-${i}">${e(equivalencia(l))}</strong></span><span>Subtotal: <strong id="comp-sub-${i}">${dinero(subtotal(l))}</strong></span><span id="comp-diferencia-${i}" class="q-estado ${diferencia(l).clase}">${e(diferencia(l).texto)}</span></footer></article>`;
  }).join('');
  if (!lineas.length) $('lineas').append(crearEstado('vacio', { titulo: 'Prepara tu primera selección', mensaje: 'Los artículos que incorpores aparecerán aquí. Revisa todo antes de registrar.' }));
  $('paginacion-lineas').innerHTML = `${btn('Anterior', 'lineas-anterior', '', pagina <= 1 ? 'disabled' : '')}<span class="q-contador">Página ${pagina} de ${paginas} · 5 por página · ${lineas.length} en el borrador</span>${btn('Siguiente', 'lineas-siguiente', '', pagina >= paginas ? 'disabled' : '')}`;
  resumen();
}
function editarLinea(input) {
  const i = Number(input.dataset.linea) - 1, l = lineas[i]; if (!l) return;
  l[input.dataset.campo] = input.value;
  if (['presentacion', 'contenidoIngresado', 'unidadId'].includes(input.dataset.campo)) {
    l.ofertaId = null; l.ofertaVersion = undefined; l.referencia = null;
    l.clave = `personalizada-${i}`;
    $(`l-${i}-ref`).value = 'Por definir';
    $(`procedencia-${i}`).textContent = 'Presentación personalizada · sin oferta vinculada';
  }
  const d = diferencia(l), badge = $(`diferencia-${i}`);
  badge.className = `q-estado ${d.clase}`; badge.textContent = d.texto;
  $(`eq-${i}`).textContent = equivalencia(l); $(`sub-${i}`).textContent = dinero(subtotal(l)); resumen();
}
function diferencia(l) {
  const precio = magnitud(l.precio);
  if (l.referencia === null || precio === null) return { texto: 'Sin comparación referencial', clase: 'q-tono--neutral' };
  const d = precio - l.referencia;
  return { texto: d === 0 ? 'Igual al referencial' : `${d > 0 ? '↑' : '↓'} ${dinero(Math.abs(d))} ${d > 0 ? 'sobre' : 'bajo'} el referencial`, clase: d > 0 ? 'q-tono--advertencia' : d < 0 ? 'q-tono--exito' : 'q-tono--info' };
}
function resumen() {
  const conocidos = lineas.filter((l) => subtotal(l) !== null);
  const suma = conocidos.reduce((n, l) => n + subtotal(l), 0);
  const ref = lineas.every((l) => l.referencia !== null && magnitud(l.cantidad) > 0)
    ? lineas.reduce((n, l) => n + Number(l.cantidad) * l.referencia, 0) : null;
  const completo = lineas.length > 0 && conocidos.length === lineas.length && suma <= 1e9;
  $('resumen').innerHTML = `<dl><div><dt>Artículos distintos</dt><dd>${new Set(lineas.map((l) => l.articuloId)).size}</dd></div><div><dt>Líneas de compra</dt><dd>${lineas.length}</dd></div><div><dt>Total referencial</dt><dd>${lineas.length ? dinero(ref) : '—'}</dd></div><div><dt>Subtotales informados</dt><dd>${suma <= 1e9 ? dinero(suma) : 'Fuera de límite'}</dd></div><div><dt>Importes por definir</dt><dd>${lineas.length - conocidos.length}</dd></div></dl><span class="q-ayuda">Importe total estimado</span><strong class="compras-total">${completo ? dinero(suma) : 'Por definir'}</strong><p class="q-ayuda">${completo ? 'Todos los subtotales del borrador están incluidos.' : 'Completa cantidades y precios reales. No se asume cero para datos desconocidos.'}</p>`;
}
function validar() {
  let mensaje = '', foco;
  if (!proveedor) { mensaje = 'Selecciona un proveedor para revisar esta compra.'; foco = $('q-proveedor'); }
  else if (!$('fecha').value || !$('fecha').validity.valid) { mensaje = 'Indica una fecha de compra válida.'; foco = $('fecha'); }
  else if (!lineas.length) { mensaje = 'Incorpora al menos un artículo.'; foco = $('q-articulo'); }
  else {
    const revisar = (l) => {
      if (!l.presentacion.trim()) return ['presentacion', 'Indica la presentación'];
      if (!(magnitud(l.contenidoIngresado) > 0)) return ['contenidoIngresado', 'Indica un contenido positivo'];
      if (!l.unidadId) return ['unidadId', 'Selecciona la unidad del contenido'];
      if (!(magnitud(l.cantidad) > 0)) return ['cantidad', 'Indica una cantidad adquirida positiva'];
      if (!/^\d+(?:\.\d{1,2})?$/.test(l.precio) || Number(l.precio) > 1e9) return ['precio', 'Indica el precio real, de cero a S/ 1 000 000 000 y máximo dos decimales'];
      if (subtotal(l) === null || equivalencia(l) === 'Por definir') return ['cantidad', 'Revisa el límite del subtotal y de la cantidad física'];
      return null;
    };
    const i = lineas.findIndex((l) => revisar(l));
    if (i >= 0) {
      pagina = Math.floor(i / 5) + 1; renderLineas();
      const [campo, detalle] = revisar(lineas[i]);
      mensaje = `${detalle} de «${lineas[i].nombre}».`;
      foco = $(`l-${i}-${campo}`);
    } else if (lineas.reduce((n, l) => n + subtotal(l), 0) > 1e9) mensaje = 'El importe total supera S/ 1 000 000 000.';
  }
  $('validacion').textContent = mensaje; $('validacion').hidden = !mensaje;
  if (foco) { foco.setAttribute('aria-invalid', 'true'); foco.setAttribute('aria-describedby', 'comp-validacion'); foco.focus(); }
  return !mensaje;
}
function detalleHtml(c) {
  const costo = (v) => v === null || v === undefined ? 'Desconocido' : `S/ ${numero(v)}`;
  const textoMonetario = (v) => dinero(v === null ? null : v / 100);
  const campos = [['Código', c.codigo || 'Por asignar'], ['Proveedor', c.proveedor_nombre],
    ['Documento proveedor', c.proveedor_documento || 'No informado'], ['Fecha de compra', c.fecha],
    ['Comprobante', c.comprobante || 'No informado'], ['Responsable del registro', c.usuario || 'Se identifica al guardar'],
    ['Última operación', c.modificado_por || '—'], ['Fecha de registro', fechaHora(c.creado_en)],
    ['Recepción', c.recibido_en ? `${fechaHora(c.recibido_en)} · ${c.recibido_por}` : 'No recibida'],
    ['Cancelación', c.cancelado_en ? `${fechaHora(c.cancelado_en)} · ${c.cancelado_por}` : '—']];
  return `<dl class="q-detalle">${campos.map(([k, v]) => `<div><dt>${k}</dt><dd>${e(v)}</dd></div>`).join('')}<div><dt>Estado</dt><dd>${etiquetas[c.estado] || '<span class="q-estado q-tono--info">Borrador por registrar</span>'}</dd></div><div><dt>Importe total</dt><dd><strong>${dinero(c.total_centimos / 100)}</strong></dd></div></dl>` +
    tabla(['Artículo / presentación', 'Cantidad adquirida', 'Equivalencia al registrar', 'Referencial / presentación', 'Real / presentación', 'Subtotal'],
      c.lineas.map((l) => `<tr><td><strong>${e(l.articulo)}</strong><br>${e(l.presentacion)}<small class="q-ayuda"> · ${numero(l.contenido)} ${e(l.unidad)} por presentación</small><p class="compras-comentario">${e(l.observacion)}</p>${l.oferta_observaciones ? `<p class="q-ayuda">Oferta: ${e(l.oferta_observaciones)}</p>` : ''}</td><td>${numero(l.cantidad)} presentaciones<br>${numero(l.cantidad_ingresada)} ${e(l.unidad)}</td><td>${numero(l.cantidad_base)} ${e(l.unidad_base)}</td><td>${textoMonetario(l.precio_referencial_centimos)}<small class="q-ayuda"> · ${e(fechaHora(l.precio_referencial_fecha))}</small></td><td>${textoMonetario(l.precio_real_centimos)}</td><td>${textoMonetario(l.subtotal_centimos)}</td></tr>`).join('')) +
    `<h4 class="q-panel__titulo">Observaciones de compra</h4><p class="compras-comentario">${e(c.observaciones || 'Sin observaciones.')}</p>${c.proveedor_observaciones ? `<p class="q-ayuda">Proveedor al registrar: ${e(c.proveedor_observaciones)}</p>` : ''}
    ${c.observaciones_recepcion ? `<h4 class="q-panel__titulo">Observaciones de recepción</h4><p class="compras-comentario">${e(c.observaciones_recepcion)}</p>` : ''}` +
    (c.valoracion?.length ? `<h4 class="q-panel__titulo">Valoración ${c.estado === 'recibida' ? 'aplicada al recibir' : 'prevista · se revalida al confirmar'}</h4>` +
      tabla(['Artículo', 'Recepción en base', 'Stock anterior → posterior', 'Costo anterior / base', 'Adquisición / base', 'Promedio resultante / base'],
        c.valoracion.map((g) => `<tr><td>${e(g.articulo || c.lineas.find((l) => l.insumo_id === g.insumo_id)?.articulo)}</td><td>${numero(g.cantidad)} ${e(g.unidad_base)}</td><td>${numero(g.stock_anterior)} → ${g.stock_resultante === undefined ? 'Bloqueado' : numero(g.stock_resultante)}</td><td>${costo(g.costo_anterior)}</td><td>${costo(g.costo_adquisicion)}</td><td>${costo(g.costo_resultante)}</td></tr>`).join('')) : '');
}
function iniciarDialogo(titulo, boton, contexto) {
  if (contextoRecepcion !== contexto) { $('notas-recepcion').value = ''; contextoRecepcion = contexto; }
  focoDialogo = boton; revision = null;
  $('modal-titulo').textContent = titulo; $('modal-paso').textContent = 'Compras · revisión y trazabilidad';
  $('modal-aviso').replaceChildren(); $('recepcion').hidden = true;
  $('confirmar').checked = false; $('confirmacion').hidden = true; $('confirmacion').disabled = true;
  $('confirmacion').className = 'q-btn q-btn--principal';
  if (!$('modal').open) $('modal').showModal();
}
function mostrarImpedimentos(previa) {
  $('modal-aviso').replaceChildren(crearEstado(previa.puede_recibir ? 'disponible' : 'validacion', {
    titulo: previa.puede_recibir ? 'Recepción completa disponible' : 'Recepción bloqueada · no habrá cambios parciales',
    mensaje: previa.puede_recibir
      ? 'Se incrementarán las existencias y se actualizará el costo por promedio ponderado móvil. El servidor vuelve a validar todo dentro de la transacción.'
      : previa.impedimentos.join('\n'),
  }));
}
function abrirRevision(tipo, boton) {
  if (!validar()) return;
  const d = payload();
  iniciarDialogo(tipo === 'recibir' ? 'Confirmar compra y recepción' : tipo === 'detalle' ? 'Revisar borrador' : 'Confirmar registro de compra', boton, `editor-${editada?.id || 'nueva'}`);
  leer('modal', 'detalle', (signal) => compras.calcular(d, signal), (c) => {
    revision = { tipo, id: editada?.id ?? null, payload: d, recepcion: c.recepcion, desdeEditor: true };
    $('detalle').innerHTML = detalleHtml({ ...c, codigo: editada?.codigo, estado: editada?.estado,
      usuario: editada?.usuario, valoracion: tipo === 'recibir' ? c.recepcion.valoracion : [] });
    $('confirmacion').textContent = tipo === 'recibir' ? 'Confirmar compra y recepción' : editada ? 'Guardar cambios' : 'Registrar compra pendiente';
    $('confirmacion').hidden = tipo === 'detalle';
    $('confirmacion').disabled = tipo === 'recibir';
    $('recepcion').hidden = tipo !== 'recibir';
    if (tipo === 'recibir') mostrarImpedimentos(c.recepcion);
    else $('modal-aviso').replaceChildren(crearEstado('disponible', { titulo: 'Importes y conversiones revisados por el servidor',
      mensaje: tipo === 'detalle' ? 'Revisión del borrador; no se guardará desde esta consulta.' : 'Guardar como pendiente no modifica existencias ni costos de Inventario.' }));
  });
}
function abrirGuardada(id, tipo, boton) {
  if (tipo === 'editar' && hayCambios() && !confirm('¿Descartar los cambios actuales para editar otra compra?')) return;
  if (['recibir-guardada', 'cancelar'].includes(tipo) && editada?.id === id && hayCambios()
    && !confirm('Esta acción utiliza la compra guardada, no los cambios del borrador. Si se completa, el borrador de esta compra se descartará. ¿Continuar?')) return;
  iniciarDialogo(tipo === 'editar' ? 'Abrir compra pendiente' : tipo === 'cancelar' ? 'Cancelar compra pendiente' : tipo === 'recibir-guardada' ? 'Recibir artículos' : 'Detalle de compra', boton, `guardada-${id}`);
  leer('modal', 'detalle', async (signal) => {
    const c = await compras.obtener(id, signal);
    const previa = tipo === 'recibir-guardada' ? await compras.recepcion(id, signal) : null;
    return { c, previa };
  }, ({ c, previa }) => {
    if (tipo === 'editar') { cerrarModal(); cargarEdicion(c); return; }
    revision = { tipo, id, payload: { version: c.version }, recepcion: previa, desdeEditor: false };
    $('modal-titulo').textContent += ` · ${c.codigo}`;
    $('detalle').innerHTML = detalleHtml(previa ? { ...c, valoracion: previa.valoracion } : c);
    $('recepcion').hidden = tipo !== 'recibir-guardada';
    $('confirmacion').hidden = tipo === 'ver';
    $('confirmacion').disabled = tipo === 'recibir-guardada';
    $('confirmacion').textContent = tipo === 'cancelar' ? 'Confirmar cancelación' : 'Confirmar recepción completa';
    if (tipo === 'cancelar') $('confirmacion').className = 'q-btn q-btn--destructivo';
    if (previa) mostrarImpedimentos(previa);
    else if (tipo === 'cancelar') $('modal-aviso').replaceChildren(crearEstado('pendiente', {
      titulo: 'Esta compra se conservará como cancelada', mensaje: 'No modificará existencias ni costos. No podrá editarse ni recibirse después de cancelar.',
    }));
  });
}
function cargarEdicion(c) {
  if (c.estado !== 'pendiente') { toast('Solo se pueden editar compras pendientes.', 'advertencia'); return; }
  resetBorrador(); editada = c;
  proveedor = { id: c.proveedor_id, nombre: c.proveedor_nombre };
  $('proveedor-elegido').innerHTML = `<strong>${e(proveedor.nombre)}</strong>`;
  $('fecha').value = c.fecha; fechaInicial = c.fecha;
  $('comprobante').value = c.comprobante; $('observaciones').value = c.observaciones;
  lineas = c.lineas.map((l) => ({ clave: l.oferta_id ? `o-${l.oferta_id}` : `guardada-${l.id}`,
    articuloId: l.insumo_id, ofertaId: l.oferta_id, ofertaVersion: l.oferta_version, nombre: l.articulo,
    presentacion: l.presentacion, contenidoIngresado: l.contenido, unidadId: l.unidad_medida_id,
    unidadOriginal: l.unidad_medida_id, factorBase: l.cantidad_base / l.cantidad_ingresada,
    base: l.unidad_base, contenido: l.cantidad_base / l.cantidad,
    referencia: l.precio_referencial_centimos === null ? null : l.precio_referencial_centimos / 100,
    cantidad: String(l.cantidad), precio: (l.precio_real_centimos / 100).toFixed(2), nota: l.observacion }));
  inicial = JSON.stringify(payload()); abrirEditor();
}
function resetBorrador() {
  for (const clave of ['ofertas', 'proveedores']) consultas.get(clave)?.abort();
  proveedor = null; lineas = []; editada = null; pagina = 1; fechaInicial = ''; inicial = ''; reemplazar = null;
  for (const id of ['fecha', 'comprobante', 'observaciones', 'notas-recepcion', 'q-proveedor', 'q-articulo']) $(id).value = '';
  for (const id of ['proveedores', 'ofertas', 'sin-oferta']) $(id).replaceChildren();
  $('proveedor-elegido').textContent = 'Selecciona un proveedor o comienza buscando un artículo.';
  $('reemplazo').hidden = true; contextoRecepcion = '';
  $('validacion').hidden = true;
}
function confirmarOperacion() {
  if (operando || !revision) return;
  if (intento) { ejecutarIntento(); return; }
  const recibiendo = ['recibir', 'recibir-guardada'].includes(revision.tipo);
  if (recibiendo && (!$('confirmar').checked || !revision.recepcion?.puede_recibir)) return;
  intento = { tipo: revision.tipo, id: revision.id, desdeEditor: revision.desdeEditor,
    body: { ...revision.payload, clave_operacion: crypto.randomUUID() } };
  if (recibiendo) intento.body.observaciones_recepcion = $('notas-recepcion').value;
  if (revision.desdeEditor) intento.body.recibir = revision.tipo === 'recibir';
  ejecutarIntento();
}
async function ejecutarIntento() {
  if (!intento || operando) return;
  operando = true;
  const actual = intento, restaurar = ocuparBoton($('confirmacion'), 'Procesando…');
  const controles = [...raiz.querySelectorAll('input,select,textarea,button')].map((n) => [n, n.disabled]);
  controles.forEach(([n]) => { n.disabled = true; });
  raiz.setAttribute('aria-busy', 'true');
  let incierto = false, falloConfirmacion = false;
  try {
    const c = actual.desdeEditor ? await compras.guardar(actual.id, actual.body)
      : actual.tipo === 'cancelar' ? await compras.cancelar(actual.id, actual.body) : await compras.recibir(actual.id, actual.body);
    intento = null; revision = null;
    if (actual.desdeEditor || editada?.id === c.id) resetBorrador();
    $('modal').close(); $('editor').hidden = true; $('inicio').hidden = false;
    historial(); indicadores();
    raiz.querySelector('[data-comp="nueva"]').focus();
    toast(`${c.codigo} · ${c.estado === 'recibida' ? 'recepción completa registrada' : c.estado === 'cancelada' ? 'compra cancelada' : 'compra pendiente guardada'}.`, 'exito');
  } catch (error) {
    falloConfirmacion = true;
    incierto = !error.status || error.status >= 500;
    if (!incierto) intento = null;
    $('modal-aviso').replaceChildren(crearEstado(incierto ? 'conexion' : 'validacion', {
      titulo: incierto ? 'No se pudo confirmar el resultado de la operación' : 'La operación no se completó',
      mensaje: incierto ? 'No cambies el borrador ni crees otra compra. Reintenta la misma operación con su clave original para consultar o completar el resultado sin duplicarlo.'
        : error.message,
      ...(incierto ? { accion: ejecutarIntento, textoAccion: 'Reintentar misma operación' } : {}),
    }));
    if (!incierto) $('confirmacion').disabled = true;
  } finally {
    controles.forEach(([n, disabled]) => { n.disabled = disabled; }); restaurar();
    raiz.removeAttribute('aria-busy'); operando = false;
    if (incierto) {
      $('editor').querySelectorAll('input,select,textarea').forEach((n) => { n.disabled = true; });
      $('confirmacion').disabled = false; $('confirmacion').textContent = 'Reintentar misma operación';
    } else {
      $('editor').querySelectorAll('input,select,textarea').forEach((n) => { n.disabled = false; });
      if (falloConfirmacion) $('confirmacion').disabled = true;
    }
  }
}
function cerrarModal() {
  if (operando) return;
  consultas.get('modal')?.abort(); $('modal').close();
}
function actuar(ev) {
  const b = ev.target.closest('[data-comp]'); if (!b) return;
  const accion = b.dataset.comp;
  if (operando) return;
  if (intento && !['cerrar-modal', 'volver', 'nueva'].includes(accion)) {
    toast('Resuelve la operación de resultado incierto antes de continuar.', 'advertencia'); return;
  }
  if (intento && accion === 'nueva') {
    if (!$('modal').open) $('modal').showModal(); return;
  }
  if (accion === 'nueva') abrirEditor();
  if (accion === 'volver') { $('editor').hidden = true; $('inicio').hidden = false; raiz.querySelector('[data-comp="nueva"]').focus(); }
  if (accion === 'limpiar') { $('filtros').reset(); $('hasta').setCustomValidity(''); filtrosH = {}; paginaH = 1; historial(); }
  if (accion === 'descartar' && (!hayCambios() || confirm('¿Descartar todos los datos del borrador temporal?'))) {
    resetBorrador();
    $('editor').hidden = true; $('inicio').hidden = false; $('validacion').hidden = true;
    raiz.querySelector('[data-comp="nueva"]').focus();
  }
  if (accion.startsWith('modo-')) { modo = accion === 'modo-articulo' ? 'articulo' : 'proveedor'; paginaO = 1; ayudaBusqueda(); buscarOfertas(); }
  if (accion.startsWith('fuente-')) { buscarSinOferta = accion === 'fuente-inventario'; paginaO = 1; buscarOfertas(); }
  if (accion === 'proveedor') {
    const p = proveedores.find((p) => p.id === Number(b.dataset.id));
    if (p && elegirProveedor(p)) { paginaO = 1; buscarOfertas(); }
  }
  if (accion === 'oferta') { const v = ofertas.find((v) => v.id === Number(b.dataset.id)); if (v) incorporar(v, true); }
  if (accion === 'articulo') { const a = articulos.find((a) => a.id === Number(b.dataset.id)); if (a) incorporar(a, false); }
  if (accion === 'retirar') { reemplazar = null; $('reemplazo').hidden = true; lineas.splice(Number(b.dataset.indice), 1); renderLineas(); $('editor-titulo').focus(); }
  if (accion === 'cambiar-presentacion') {
    reemplazar = Number(b.dataset.indice); modo = 'proveedor'; paginaO = 1;
    $('q-articulo').value = lineas[reemplazar].nombre; ayudaBusqueda(); buscarOfertas(); $('q-articulo').focus();
    $('reemplazo').hidden = false;
    $('reemplazo').innerHTML = `Sustituyendo presentación de <strong>${e(lineas[reemplazar].nombre)}</strong>. Se conserva la cantidad adquirida. ${btn('Cancelar sustitución', 'no-reemplazar', 'q-btn--compacto')}`;
    toast('Elige otra oferta o la unidad base para sustituir esta línea.', 'info');
  }
  if (accion === 'no-reemplazar') { reemplazar = null; $('reemplazo').hidden = true; buscarOfertas(); }
  if (accion.startsWith('lineas-')) { pagina += accion.endsWith('anterior') ? -1 : 1; renderLineas(); }
  if (['p-anterior', 'p-siguiente'].includes(accion)) { paginaP += accion.endsWith('anterior') ? -1 : 1; buscarProveedores(); }
  if (['o-anterior', 'o-siguiente'].includes(accion)) { paginaO += accion.endsWith('anterior') ? -1 : 1; buscarOfertas(); }
  if (['h-anterior', 'h-siguiente'].includes(accion)) { paginaH += accion.endsWith('anterior') ? -1 : 1; historial(); }
  if (accion === 'ver-guardada') abrirGuardada(Number(b.dataset.id), 'ver', b);
  if (accion === 'editar-guardada') abrirGuardada(Number(b.dataset.id), 'editar', b);
  if (accion === 'recibir-guardada') abrirGuardada(Number(b.dataset.id), 'recibir-guardada', b);
  if (accion === 'cancelar-guardada') abrirGuardada(Number(b.dataset.id), 'cancelar', b);
  if (['detalle', 'registrar', 'recibir'].includes(accion)) abrirRevision(accion, b);
  if (accion === 'cerrar-modal') cerrarModal();
}
export function cargarCompras() {
  if (!montado) { montar(); montado = true; }
  historial(); indicadores();
}
