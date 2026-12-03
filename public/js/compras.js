// QENTE-008-A: solo lecturas reales y borrador en memoria. Sin escrituras operativas.
import { apiProveedores as api } from './api.js?v=qente-008-a';
import { escapar, formatoMoneda, toast } from './util.js?v=qente-ui-003';
import { iniciarCarga, crearEstado } from './ui/feedback.js?v=qente-ui-003';

const raiz = document.getElementById('modulo-compras');
const $ = (id) => document.getElementById(`comp-${id}`);
const e = (v) => escapar(String(v ?? '')).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const dinero = (v) => v === null || !Number.isFinite(v) ? 'Por definir' : formatoMoneda.format(v);
const numero = (v) => Number(v).toLocaleString('es-PE', { maximumFractionDigits: 8 });
const btn = (texto, accion, clase = '', extra = '') => `<button type="button" class="q-btn ${clase}" data-comp="${accion}" ${extra}>${texto}</button>`;
const campo = (id, texto, tipo = 'text', extra = '') => `<div class="q-campo"><label class="q-etiqueta" for="comp-${id}">${texto}</label><input class="q-control" id="comp-${id}" type="${tipo}" ${extra}></div>`;
const tabla = (cabeceras, filas) => `<div class="q-tabla-contenedor" role="region" aria-label="Artículos de la compra" tabindex="0"><table class="q-tabla"><thead><tr>${cabeceras.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table></div>`;
const etiquetas = {
  pendiente: '<span class="q-estado q-tono--advertencia">◷ Pendiente de recepción</span>',
  recibida: '<span class="q-estado q-tono--exito">✓ Recibida</span>',
  cancelada: '<span class="q-estado q-tono--error">× Cancelada</span>',
};
let montado = false, proveedor = null, lineas = [], pagina = 1, modo = 'proveedor';
let ofertas = [], articulos = [], proveedores = [], paginaP = 1, paginaO = 1;
let fechaInicial = '', focoDialogo = null;
const consultas = new Map();
function hayCambios() {
  return Boolean(proveedor || lineas.length || $('comprobante').value.trim() || $('observaciones').value.trim()
    || $('notas-recepcion').value.trim() || (fechaInicial && $('fecha').value !== fechaInicial));
}

function montar() {
  raiz.innerHTML = `
    <header class="q-encabezado"><div><p class="compras-kicker">Abastecimiento · QENTE</p><h2 class="q-encabezado__titulo">Compras</h2>
      <p class="q-encabezado__descripcion">Organiza tus adquisiciones y prepara la recepción de artículos en un solo lugar.</p></div>${btn('+ Nueva compra', 'nueva', 'q-btn--principal')}</header>
    <div class="compras-aviso" id="comp-alcance"></div>
    <div id="comp-inicio">
      <div class="q-indicadores q-indicadores--cuatro">${[
        ['Compras del mes', '▤', 'info'], ['Importe del mes', 'S/', 'neutral'],
        ['Pendientes de recepción', '◷', 'advertencia'], ['Recibidas', '✓', 'exito'],
      ].map(([texto, icono, tono]) => `<article class="q-indicador q-tono--${tono}"><span class="q-indicador__icono" aria-hidden="true">${icono}</span><div><h3 class="q-indicador__etiqueta">${texto}</h3><strong class="q-indicador__valor">—</strong><small class="q-indicador__ayuda">Datos pendientes de integración</small></div></article>`).join('')}</div>
      <section class="q-panel"><div class="compras-cabecera"><div><h3 class="q-panel__titulo">Historial de compras</h3><p class="q-ayuda">Adquisiciones y seguimiento de su recepción.</p></div><span class="q-estado q-tono--info">Vista de diseño</span></div>
        <form id="comp-filtros" class="q-filtros compras-filtros">
          ${campo('buscar', 'Código o proveedor', 'search', 'maxlength="150" placeholder="Buscar una compra"')}
          <div class="q-campo"><label for="comp-estado">Estado</label><select class="q-control" id="comp-estado"><option value="">Todos</option><option value="pendiente">Pendientes</option><option value="recibida">Recibidas</option><option value="cancelada">Canceladas</option></select></div>
          ${campo('desde', 'Desde', 'date')}${campo('hasta', 'Hasta', 'date')}
          <div class="q-acciones"><button class="q-btn q-btn--principal" type="submit">Filtrar</button>${btn('Limpiar filtros', 'limpiar')}</div>
        </form>
        <div class="compras-leyenda"><span class="q-ayuda">Estados previstos:</span>${Object.values(etiquetas).join('')}</div>
        ${tabla(['Código', 'Proveedor', 'Fecha', 'Artículos', 'Importe', 'Estado', 'Acciones'], '<tr><td colspan="7" class="q-tabla__vacio">Historial no conectado · no se muestran compras de ejemplo.</td></tr>')}
        <div id="comp-historial-estado"></div>
        <footer class="q-paginacion"><span class="q-contador">Registros no disponibles · 10 por página</span><nav class="q-acciones" aria-label="Paginación de compras"><button type="button" class="q-btn" disabled>Anterior</button><span>— / —</span><button type="button" class="q-btn" disabled>Siguiente</button></nav></footer>
      </section>
    </div>
    <section id="comp-editor" hidden aria-labelledby="comp-editor-titulo">
      <div class="compras-cabecera"><div><p class="compras-kicker">01 · Preparar adquisición</p><h3 id="comp-editor-titulo" class="q-panel__titulo" tabindex="-1">Nueva compra</h3><span class="q-estado q-tono--info">Borrador temporal · sin registrar</span></div><div class="q-acciones">${btn('Volver al historial', 'volver')}${btn('Descartar borrador', 'descartar', 'q-btn--destructivo')}</div></div>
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
            <div id="comp-ofertas" class="compras-resultados"></div>
            <div id="comp-sin-oferta" class="compras-resultados"></div>
          </section>
          <section class="q-panel"><div class="compras-cabecera"><div><h4 class="q-panel__titulo">3. Artículos incorporados</h4><p class="q-ayuda">El precio real corresponde a una presentación adquirida. Paginar conserva todo el borrador.</p></div><span id="comp-cantidad" class="q-estado"></span></div>
            <div id="comp-lineas" class="compras-lineas"></div>
            <nav id="comp-paginacion-lineas" class="q-paginacion" aria-label="Artículos del borrador"></nav>
          </section>
          <section class="q-panel"><h4 class="q-panel__titulo">4. Observaciones</h4><div class="q-campo"><label for="comp-observaciones">Notas de la compra (opcional)</label><textarea class="q-control" id="comp-observaciones" maxlength="2000" placeholder="Indicaciones para revisar o recibir los artículos."></textarea></div></section>
        </div>
        <aside class="q-panel compras-resumen" aria-label="Resumen económico del borrador">
          <p class="compras-kicker">Tu adquisición</p><h4 class="q-panel__titulo">Resumen de compra</h4><div id="comp-resumen" aria-live="polite" aria-atomic="true"></div>
          <p class="q-ayuda">Estimación visual del borrador, no valoración de Inventario. Ninguna acción guarda compras ni modifica existencias.</p>
          <div id="comp-validacion" class="compras-error" role="alert" hidden></div>
          ${btn('Ver detalle del borrador', 'detalle')}
          ${btn('Registrar compra', 'registrar', '', 'aria-describedby="comp-integracion"')}
          ${btn('Registrar y recibir', 'recibir', 'q-btn--principal', 'aria-describedby="comp-integracion"')}
          <p id="comp-integracion" class="q-ayuda">Registro y recepción pendientes de integración. Estos botones abren una revisión visual, no ejecutan operaciones.</p>
        </aside>
      </div>
    </section>
    <dialog id="comp-modal" class="q-ui q-modal q-modal--animado compras-modal" aria-labelledby="comp-modal-titulo">
      <header class="q-modal__encabezado"><div><p class="compras-kicker" id="comp-modal-paso"></p><h3 id="comp-modal-titulo" class="q-modal__titulo"></h3></div>${btn('✕', 'cerrar-modal', 'q-cierre', 'aria-label="Cerrar revisión"')}</header>
      <div class="q-modal__contenido compras-pila"><div id="comp-modal-aviso"></div><div id="comp-detalle"></div>
        <section id="comp-recepcion" hidden class="compras-pila"><div class="q-campo"><label for="comp-notas-recepcion">Observaciones de recepción (temporales)</label><textarea id="comp-notas-recepcion" class="q-control" maxlength="2000" placeholder="Estado de los artículos o indicaciones de recepción."></textarea></div>
          <label><input type="checkbox" id="comp-confirmar"> He revisado las cantidades y equivalencias de esta vista previa.</label>
          <p class="q-ayuda">Recepción completa solo como diseño. Recepciones parciales, devoluciones y valoración no están definidas en esta entrega.</p></section>
      </div><footer class="q-modal__pie">${btn('Volver a editar', 'cerrar-modal')}<button id="comp-confirmacion" type="button" class="q-btn q-btn--principal" disabled>Confirmar recepción · pendiente de integración</button></footer>
    </dialog>`;
  $('alcance').append(crearEstado('pendiente', { titulo: 'Diseño interactivo · sin operaciones persistentes',
    mensaje: 'Consulta proveedores y artículos reales y arma un borrador temporal. Registro, historial y recepción aún no están conectados.' }));
  historial();
  $('filtros').addEventListener('submit', (ev) => {
    ev.preventDefault();
    if ($('desde').value && $('hasta').value && $('desde').value > $('hasta').value) {
      $('hasta').setCustomValidity('La fecha final debe ser igual o posterior a la inicial.'); $('hasta').reportValidity(); return;
    }
    historial(true);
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
  $('modal').addEventListener('cancel', (ev) => { ev.preventDefault(); cerrarModal(); });
  $('modal').addEventListener('close', () => focoDialogo?.focus());
  $('confirmar').addEventListener('change', () => {
    $('confirmacion').disabled = !$('confirmar').checked;
  });
  $('confirmacion').addEventListener('click', () => {
    $('modal-aviso').replaceChildren(crearEstado('pendiente', {
      titulo: 'Recepción no registrada', mensaje: 'La revisión es temporal. No se guardó ninguna compra ni se modificó Inventario.',
    }));
    toast('Recepción pendiente de integración; no se guardaron cambios.', 'advertencia');
  });
  window.addEventListener('beforeunload', (ev) => { if (hayCambios()) { ev.preventDefault(); ev.returnValue = ''; } });
}

function historial(filtrado = false) {
  $('historial-estado').replaceChildren(crearEstado('pendiente', {
    titulo: filtrado ? 'Filtros preparados · consulta pendiente' : 'Tu historial se mostrará aquí',
    mensaje: 'No hay una consulta de Compras integrada. No es posible confirmar ausencia de compras ni calcular indicadores.',
    accion: () => abrirEditor(), textoAccion: 'Preparar una nueva compra',
  }));
}

function abrirEditor() {
  $('inicio').hidden = true; $('editor').hidden = false;
  if (!fechaInicial) {
    const hoy = new Date();
    $('fecha').value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    fechaInicial = $('fecha').value;
  }
  ayudaBusqueda(); renderLineas(); $('editor-titulo').focus();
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
    fin(); bloque.replaceChildren(crearEstado('conexion', { mensaje: error.message,
      accion: () => leer(clave, id, consulta, pintar), textoAccion: 'Reintentar consulta' }));
  } finally {
    fin();
    if (consultas.get(clave) === controller) consultas.delete(clave);
  }
}
function paginacion(actual, paginas, prefijo) {
  return `<nav class="q-paginacion" aria-label="Paginación de ${prefijo === 'p' ? 'proveedores' : 'ofertas'}">${btn('Anterior', `${prefijo}-anterior`, '', actual <= 1 ? 'disabled' : '')}<span class="q-contador">Página ${actual} de ${paginas || 1} · 10 por página</span>${btn('Siguiente', `${prefijo}-siguiente`, '', actual >= (paginas || 1) ? 'disabled' : '')}</nav>`;
}
function buscarProveedores() {
  const params = { q: $('q-proveedor').value.trim(), estado: 'activos', pagina: paginaP };
  leer('proveedores', 'proveedores', (signal) => api.listar(params, signal), (d) => {
    proveedores = d.datos;
    $('proveedores').innerHTML = proveedores.map((p) => `<div class="compras-opcion"><div><strong>${e(p.nombre)}</strong><small>${e(p.codigo)} · ${e(p.nombre_comercial || 'Proveedor de abastecimiento')}</small></div>${btn('Seleccionar', 'proveedor', '', `data-id="${p.id}"`)}</div>`).join('') + paginacion(d.pagina, d.paginas, 'p');
    if (!proveedores.length) $('proveedores').prepend(crearEstado('sin-coincidencias', { mensaje: 'No hay proveedores activos que coincidan con tu búsqueda.' }));
  });
}
function buscarOfertas() {
  consultas.get('ofertas')?.abort();
  $('sin-oferta').replaceChildren();
  if (modo === 'proveedor' && !proveedor) {
    $('ofertas').replaceChildren(crearEstado('pendiente', { titulo: 'Selecciona un proveedor', mensaje: 'O cambia a «Por artículo» para comenzar desde Inventario.' })); return;
  }
  const q = $('q-articulo').value.trim(), porArticulo = modo === 'articulo', solicitada = paginaO;
  const params = { q_articulo: q, pagina: paginaO };
  if (!porArticulo) params.proveedor_id = proveedor.id;
  leer('ofertas', 'ofertas', async (signal) => {
    const [o, a] = await Promise.all([api.ofertasDisponibles(params, signal),
      porArticulo ? api.articulos({ q, pagina: paginaO }, signal) : Promise.resolve(null)]);
    return { o, a };
  }, ({ o, a }) => {
    const paginas = Math.max(o.paginas, a?.paginas || 1);
    paginaO = Math.min(solicitada, paginas);
    // Los servicios acotan cada conjunto por separado; no repetir su última página
    // cuando el otro conjunto tiene más resultados.
    ofertas = o.pagina === paginaO ? o.datos : [];
    articulos = a?.pagina === paginaO ? a.datos : [];
    $('ofertas').innerHTML = `<h5 class="q-panel__titulo">Ofertas disponibles</h5>` + ofertas.map((v) => `<div class="compras-opcion"><div><strong>${e(v.articulo)}</strong><small>${e(v.proveedor)} · ${e(v.presentacion)} · ${numero(v.cantidad)} ${e(v.unidad_ingresada)}</small><small>Equivale a ${numero(v.cantidad_base)} ${e(v.unidad_base)} · Referencial: ${dinero(v.precio_centimos === null ? null : v.precio_centimos / 100)}</small></div>${btn('Incorporar', 'oferta', '', `data-id="${v.id}"`)}</div>`).join('') + paginacion(paginaO, paginas, 'o');
    if (!ofertas.length) $('ofertas').prepend(crearEstado('sin-coincidencias', { mensaje: 'No hay ofertas disponibles en esta página. Puedes buscar por artículo para comprar sin oferta previa.' }));
    if (porArticulo) {
      $('sin-oferta').innerHTML = `<h5 class="q-panel__titulo">Desde Inventario · sin oferta previa</h5><p class="q-ayuda">Incorpora el artículo en su unidad base. Selecciona también un proveedor para revisar la compra.</p>` +
        articulos.map((a) => `<div class="compras-opcion"><div><strong>${e(a.nombre)}</strong><small>Unidad base: ${e(a.unidad_base)} · precio real por informar</small></div>${btn('Incorporar en unidad base', 'articulo', '', `data-id="${a.id}"`)}</div>`).join('');
      if (!articulos.length) $('sin-oferta').append(crearEstado('sin-coincidencias', { mensaje: 'No hay artículos activos en esta página de la búsqueda.' }));
    }
  });
}
function elegirProveedor(p) {
  if (proveedor && proveedor.id !== p.id && lineas.length) {
    if (!confirm('Cambiar de proveedor retirará los artículos del borrador. ¿Continuar?')) return false;
    lineas = []; pagina = 1;
  }
  proveedor = p;
  $('proveedor-elegido').innerHTML = `<span class="q-ayuda">Proveedor de esta compra</span><br><strong>${e(p.nombre)}</strong>`;
  renderLineas(); return true;
}
function incorporar(v, oferta) {
  if (oferta && (!proveedor || proveedor.id !== v.proveedor_id)) {
    if (!elegirProveedor({ id: v.proveedor_id, nombre: v.proveedor })) return;
  }
  const clave = `${oferta ? 'o' : 'a'}-${v.id}`;
  const existente = lineas.find((l) => l.clave === clave);
  if (existente) {
    pagina = Math.floor(lineas.indexOf(existente) / 5) + 1; renderLineas();
    toast('El artículo ya está incorporado; ajusta su cantidad en el borrador.', 'info'); return;
  }
  lineas.push({ clave, articuloId: oferta ? v.insumo_id : v.id, nombre: oferta ? v.articulo : v.nombre,
    presentacion: oferta ? v.presentacion : `Unidad base (${v.unidad_base})`,
    base: v.unidad_base, contenido: oferta ? v.cantidad_base : 1,
    referencia: oferta && v.precio_centimos !== null ? v.precio_centimos / 100 : null,
    cantidad: '1', precio: '', nota: '' });
  pagina = Math.ceil(lineas.length / 5); renderLineas();
  toast('Artículo incorporado al borrador temporal.', 'info');
}
function magnitud(v) {
  const n = v === '' ? null : Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 1e12 ? n : null;
}
function subtotal(l) {
  const cantidad = magnitud(l.cantidad), precio = magnitud(l.precio);
  return cantidad > 0 && precio !== null && cantidad * precio <= 1e12 ? cantidad * precio : null;
}
function equivalencia(l) {
  const n = magnitud(l.cantidad);
  return n > 0 && Number.isFinite(n * l.contenido) && n * l.contenido <= 1e12 ? `${numero(n * l.contenido)} ${l.base}` : 'Por definir';
}
function renderLineas() {
  const paginas = Math.max(1, Math.ceil(lineas.length / 5)); pagina = Math.min(pagina, paginas);
  $('cantidad').textContent = `${lineas.length} presentaciones`;
  $('lineas').innerHTML = lineas.slice((pagina - 1) * 5, pagina * 5).map((l, pos) => {
    const i = (pagina - 1) * 5 + pos;
    return `<article class="compras-linea"><header class="compras-cabecera"><div><h4>${i + 1}. ${e(l.nombre)}</h4><p class="q-ayuda">${e(l.presentacion)} · ${numero(l.contenido)} ${e(l.base)} por presentación</p></div>${btn('Retirar', 'retirar', 'q-btn--destructivo q-btn--compacto', `data-indice="${i}" aria-label="Retirar ${e(l.nombre)}"`)}</header>
      <div class="q-grupo">
        <div class="q-campo"><label for="comp-l-${i}-cantidad">Cantidad de presentaciones *</label><input id="comp-l-${i}-cantidad" class="q-control" type="number" min="0.00000001" max="1000000000000" step="any" value="${e(l.cantidad)}" data-linea="${i + 1}" data-campo="cantidad"></div>
        <div class="q-campo"><label for="comp-l-${i}-ref">Referencial por presentación</label><input id="comp-l-${i}-ref" class="q-control" readonly value="${e(dinero(l.referencia))}"><small class="q-campo__ayuda">Catálogo consultado, no precio de adquisición.</small></div>
        <div class="q-campo"><label for="comp-l-${i}-precio">Precio real por presentación (S/) *</label><input id="comp-l-${i}-precio" class="q-control" type="number" min="0" max="1000000000000" step="0.01" value="${e(l.precio)}" placeholder="Por informar" data-linea="${i + 1}" data-campo="precio"><small class="q-campo__ayuda">Vacío: por definir · cero: adquisición gratuita.</small></div>
      </div><div class="q-campo"><label for="comp-l-${i}-nota">Observación del artículo</label><input id="comp-l-${i}-nota" class="q-control" maxlength="500" value="${e(l.nota)}" data-linea="${i + 1}" data-campo="nota"></div>
      <footer class="compras-linea-pie"><span>Equivalencia estimada: <strong id="comp-eq-${i}">${e(equivalencia(l))}</strong></span><span>Subtotal: <strong id="comp-sub-${i}">${dinero(subtotal(l))}</strong></span></footer></article>`;
  }).join('');
  if (!lineas.length) $('lineas').append(crearEstado('vacio', { titulo: 'Prepara tu primera selección', mensaje: 'Los artículos que incorpores aparecerán aquí. Ninguno se guarda todavía.' }));
  $('paginacion-lineas').innerHTML = `${btn('Anterior', 'lineas-anterior', '', pagina <= 1 ? 'disabled' : '')}<span class="q-contador">Página ${pagina} de ${paginas} · 5 por página · ${lineas.length} en el borrador</span>${btn('Siguiente', 'lineas-siguiente', '', pagina >= paginas ? 'disabled' : '')}`;
  resumen();
}
function editarLinea(input) {
  const i = Number(input.dataset.linea) - 1, l = lineas[i]; if (!l) return;
  l[input.dataset.campo] = input.value;
  $(`eq-${i}`).textContent = equivalencia(l); $(`sub-${i}`).textContent = dinero(subtotal(l)); resumen();
}
function resumen() {
  const conocidos = lineas.filter((l) => subtotal(l) !== null);
  const suma = conocidos.reduce((n, l) => n + subtotal(l), 0);
  const ref = lineas.every((l) => l.referencia !== null && magnitud(l.cantidad) > 0)
    ? lineas.reduce((n, l) => n + Number(l.cantidad) * l.referencia, 0) : null;
  const completo = lineas.length > 0 && conocidos.length === lineas.length && suma <= 1e12;
  $('resumen').innerHTML = `<dl><div><dt>Artículos distintos</dt><dd>${new Set(lineas.map((l) => l.articuloId)).size}</dd></div><div><dt>Presentaciones incorporadas</dt><dd>${lineas.length}</dd></div><div><dt>Total referencial</dt><dd>${lineas.length ? dinero(ref) : '—'}</dd></div><div><dt>Subtotales informados</dt><dd>${suma <= 1e12 ? dinero(suma) : 'Fuera de límite'}</dd></div><div><dt>Importes por definir</dt><dd>${lineas.length - conocidos.length}</dd></div></dl><span class="q-ayuda">Importe total estimado</span><strong class="compras-total">${completo ? dinero(suma) : 'Por definir'}</strong><p class="q-ayuda">${completo ? 'Todos los subtotales del borrador están incluidos.' : 'Completa cantidades y precios reales. No se asume cero para datos desconocidos.'}</p>`;
}
function validar() {
  let mensaje = '', foco;
  if (!proveedor) { mensaje = 'Selecciona un proveedor para revisar esta compra.'; foco = $('q-proveedor'); }
  else if (!$('fecha').value || !$('fecha').validity.valid) { mensaje = 'Indica una fecha de compra válida.'; foco = $('fecha'); }
  else if (!lineas.length) { mensaje = 'Incorpora al menos un artículo.'; foco = $('q-articulo'); }
  else {
    const i = lineas.findIndex((l) => subtotal(l) === null || equivalencia(l) === 'Por definir'
      || Math.abs(Number(l.precio) * 100 - Math.round(Number(l.precio) * 100)) > 1e-7);
    if (i >= 0) {
      pagina = Math.floor(i / 5) + 1; renderLineas();
      mensaje = `Revisa la cantidad positiva y el precio real (máximo dos decimales) de «${lineas[i].nombre}».`;
      foco = $(`l-${i}-${magnitud(lineas[i].cantidad) > 0 ? 'precio' : 'cantidad'}`);
    } else if (lineas.reduce((n, l) => n + subtotal(l), 0) > 1e12) mensaje = 'El importe total excede el límite de la vista previa.';
  }
  $('validacion').textContent = mensaje; $('validacion').hidden = !mensaje;
  if (foco) { foco.setAttribute('aria-invalid', 'true'); foco.setAttribute('aria-describedby', 'comp-validacion'); foco.focus(); }
  return !mensaje;
}
function abrirRevision(tipo, boton) {
  if (tipo !== 'detalle' && !validar()) return;
  focoDialogo = boton;
  const recibir = tipo === 'recibir';
  $('modal-titulo').textContent = recibir ? 'Revisar recepción de artículos' : tipo === 'registrar' ? 'Revisar registro de compra' : 'Detalle del borrador';
  $('modal-paso').textContent = recibir ? '02 · Recepción · vista previa' : 'Consulta individual · sin registrar';
  $('modal-aviso').replaceChildren(crearEstado('pendiente', { titulo: 'Borrador temporal · no es una compra registrada',
    mensaje: 'Código y estado operativo se asignarán al integrar el registro. Esta vista no persiste datos, no recibe artículos ni actualiza costos.' }));
  const suma = lineas.reduce((n, l) => n + (subtotal(l) ?? 0), 0);
  const total = lineas.length && lineas.every((l) => subtotal(l) !== null) && suma <= 1e12 ? suma : null;
  $('detalle').innerHTML = `<dl class="q-detalle"><div><dt>Código</dt><dd>Sin asignar</dd></div><div><dt>Proveedor</dt><dd>${e(proveedor?.nombre || 'Sin seleccionar')}</dd></div><div><dt>Fecha</dt><dd>${e($('fecha').value || 'Sin definir')}</dd></div><div><dt>Comprobante</dt><dd>${e($('comprobante').value || 'No informado')}</dd></div><div><dt>Estado</dt><dd><span class="q-estado q-tono--info">Borrador sin registrar</span></dd></div><div><dt>Importe estimado</dt><dd>${dinero(total)}</dd></div></dl>` +
    tabla(['Artículo / presentación', 'Cantidad', 'Equivalencia estimada', 'Referencial / presentación', 'Real / presentación', 'Subtotal'], lineas.map((l) => `<tr><td><strong>${e(l.nombre)}</strong><br>${e(l.presentacion)}<p class="compras-comentario">${e(l.nota)}</p></td><td>${e(l.cantidad)}</td><td>${e(equivalencia(l))}</td><td>${dinero(l.referencia)}</td><td>${dinero(magnitud(l.precio))}</td><td>${dinero(subtotal(l))}</td></tr>`).join('') || '<tr><td colspan="6">Sin artículos incorporados.</td></tr>') +
    `<h4 class="q-panel__titulo">Observaciones de compra</h4><p class="compras-comentario">${e($('observaciones').value || 'Sin observaciones.')}</p>`;
  $('recepcion').hidden = !recibir; $('confirmar').checked = false;
  $('confirmacion').hidden = !recibir; $('confirmacion').disabled = true;
  $('modal').showModal();
}
function cerrarModal() { $('modal').close(); }
function actuar(ev) {
  const b = ev.target.closest('[data-comp]'); if (!b) return;
  const accion = b.dataset.comp;
  if (accion === 'nueva') abrirEditor();
  if (accion === 'volver') { $('editor').hidden = true; $('inicio').hidden = false; raiz.querySelector('[data-comp="nueva"]').focus(); }
  if (accion === 'limpiar') { $('filtros').reset(); $('hasta').setCustomValidity(''); historial(); }
  if (accion === 'descartar' && (!hayCambios() || confirm('¿Descartar todos los datos del borrador temporal?'))) {
    for (const c of consultas.values()) c.abort();
    proveedor = null; lineas = []; pagina = 1; fechaInicial = '';
    for (const id of ['fecha', 'comprobante', 'observaciones', 'notas-recepcion', 'q-proveedor', 'q-articulo']) $(id).value = '';
    for (const id of ['proveedores', 'ofertas', 'sin-oferta']) $(id).replaceChildren();
    $('proveedor-elegido').textContent = 'Selecciona un proveedor o comienza buscando un artículo.';
    $('editor').hidden = true; $('inicio').hidden = false; $('validacion').hidden = true;
    raiz.querySelector('[data-comp="nueva"]').focus();
  }
  if (accion.startsWith('modo-')) { modo = accion === 'modo-articulo' ? 'articulo' : 'proveedor'; paginaO = 1; ayudaBusqueda(); buscarOfertas(); }
  if (accion === 'proveedor') {
    const p = proveedores.find((p) => p.id === Number(b.dataset.id));
    if (p && elegirProveedor(p)) { paginaO = 1; buscarOfertas(); }
  }
  if (accion === 'oferta') { const v = ofertas.find((v) => v.id === Number(b.dataset.id)); if (v) incorporar(v, true); }
  if (accion === 'articulo') { const a = articulos.find((a) => a.id === Number(b.dataset.id)); if (a) incorporar(a, false); }
  if (accion === 'retirar') { lineas.splice(Number(b.dataset.indice), 1); renderLineas(); $('editor-titulo').focus(); }
  if (accion.startsWith('lineas-')) { pagina += accion.endsWith('anterior') ? -1 : 1; renderLineas(); }
  if (['p-anterior', 'p-siguiente'].includes(accion)) { paginaP += accion.endsWith('anterior') ? -1 : 1; buscarProveedores(); }
  if (['o-anterior', 'o-siguiente'].includes(accion)) { paginaO += accion.endsWith('anterior') ? -1 : 1; buscarOfertas(); }
  if (['detalle', 'registrar', 'recibir'].includes(accion)) abrirRevision(accion, b);
  if (accion === 'cerrar-modal') cerrarModal();
}
export function cargarCompras() {
  if (!montado) { montar(); montado = true; }
}
