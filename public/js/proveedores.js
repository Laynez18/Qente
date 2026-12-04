import { apiProveedores as api } from './api.js?v=qente-007';
import { escapar, toast } from './util.js?v=qente-ui-final-01';
import { formatoCosto, formatoImporte as moneda } from './costos-formato.js?v=qente-ui-costos-01';
import { iniciarCarga, ocuparBoton, crearEstado } from './ui/feedback.js?v=qente-ui-final-01';

const raiz = document.getElementById('modulo-proveedores');
const e = (valor) => escapar(valor).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const modos = { presencial: 'Compra presencial', domicilio: 'Entrega a domicilio', en_linea: 'Compra en línea' };
const basicos = { nombre: ['Nombre del proveedor *', 150], nombre_comercial: ['Nombre comercial / razón social', 200],
  documento_numero: ['Número de documento (opcional)', 50] };
const presencial = { direccion: ['Dirección', 500], referencia: ['Referencia de ubicación', 500],
  maps_url: ['Enlace de Google Maps', 2048, 'url'], horario: ['Horario de atención', 300] };
const contacto = { contacto: ['Persona de contacto', 150], telefono: ['Teléfono', 50, 'tel'],
  whatsapp: ['WhatsApp (número con código de país)', 50, 'tel'], correo: ['Correo electrónico', 254, 'email'] };
const domicilio = { plazo_entrega: ['Plazo estimado de entrega', 300], condiciones_entrega: ['Condiciones de entrega', 2000] };
const linea = { web_url: ['Página web', 2048, 'url'], catalogo_url: ['Catálogo externo', 2048, 'url'],
  medio_contacto: ['Medio de contacto en línea', 300] };
const etiquetas = { ...basicos, ...presencial, ...contacto, ...domicilio, ...linea, observaciones: ['Observaciones', 4000] };
const $ = (id) => document.getElementById(`prov-${id}`);
const boton = (texto, accion, id = '', principal = false) =>
  `<button type="button" class="q-btn${principal ? ' q-btn--principal' : /Desactivar/.test(texto) ? ' q-btn--destructivo' : /Reactivar/.test(texto) ? ' q-btn--reactivar' : ''}" data-accion="${accion}"${id ? ` data-id="${id}"` : ''}>${texto}</button>`;
const control = (nombre, etiqueta, tipo = 'text', max = 150, prefijo = 'p') =>
  `<div class="q-campo"><label class="q-etiqueta" for="prov-${prefijo}-${nombre}">${etiqueta}</label><input class="q-control" id="prov-${prefijo}-${nombre}" name="${nombre}" type="${tipo}" maxlength="${max}"${nombre === 'nombre' || nombre === 'presentacion' ? ' required' : ''}></div>`;
const campos = (def) => Object.entries(def).map(([k, [label, max, tipo]]) => control(k, label, tipo, max)).join('');
const estadoSelect = '<option value="todos">Todos</option><option value="activos">Activos</option><option value="inactivos">Inactivos</option>';
const estado = (v) => `<span class="q-estado q-tono--${v ? 'exito' : 'neutral'}">${v ? 'Activo' : 'Inactivo'}</span>`;
const fecha = (v) => v ? new Date(v).toLocaleString('es-PE') : 'Sin precio registrado';
let inicializado = false, paginaP = 1, paginaO = 1, ficha = null, proveedorEditado = null, ofertaEditada = null;
let ocupado = false, apertura = false, snapshot = '', catalogos = null, ofertaArticulo = null, ofertaProveedor = null;
let timerCalculo, versionCalculo = 0;
let consultaCatalogos = null;
const solicitudes = new Map();
const relaciones = new Map();
const relacionadas = { f: { q: '', pagina: 1 }, m: { q: '', pagina: 1 } };
const selectores = { p: null, a: null };
const timersBusqueda = {};
let proveedorModal = null, posicionFicha = 0, focoOferta = null;
let controladorOferta = null;
function bloqueRelacionadas(ambito) {
  return `<section class="q-panel proveedores-relacionadas" aria-labelledby="prov-rel-titulo-${ambito}">
    <header class="q-encabezado"><div><h3 id="prov-rel-titulo-${ambito}">Artículos relacionados</h3><p class="q-ayuda">Presentaciones registradas de este proveedor · activas e inactivas.</p></div>${ambito === 'm' ? boton('+ Relacionar otro artículo', 'otra-oferta') : ''}</header>
    <div class="q-campo"><label class="q-etiqueta" for="prov-rel-buscar-${ambito}">Buscar en las ofertas relacionadas</label>
      <input id="prov-rel-buscar-${ambito}" class="q-control" type="search" maxlength="150" data-relacionadas="${ambito}" placeholder="Artículo o presentación">
    </div><div id="prov-rel-lista-${ambito}" class="q-contenido"></div></section>`;
}

function montar() {
  raiz.innerHTML = `
    <header class="q-encabezado"><div><h2 class="q-encabezado__titulo">Proveedores</h2>
      <p class="q-encabezado__descripcion">Contactos y catálogo de abastecimiento. Los precios son referenciales: no modifican costos ni existencias.</p></div>${boton('+ Agregar proveedor', 'nuevo', '', true)}</header>
    <div class="q-indicadores q-indicadores--cuatro">${[
      ['total', 'Registrados', '▤', 'info'], ['activos', 'Activos', '✓', 'exito'],
      ['inactivos', 'Inactivos', '−', 'neutral'], ['articulos_vinculados', 'Artículos distintos vinculados', '▦', 'advertencia'],
    ].map(([k, label, icon, tono]) => `<article class="q-indicador q-tono--${tono}"><span class="q-indicador__icono" aria-hidden="true">${icon}</span><div><h3 class="q-indicador__etiqueta">${label}</h3><strong id="prov-m-${k}" class="q-indicador__valor">—</strong><small class="q-indicador__ayuda">${k === 'articulos_vinculados' ? 'Ofertas activas de proveedores activos' : 'Todo el catálogo'}</small></div></article>`).join('')}</div>
    <nav class="q-acciones" aria-label="Apartados de proveedores">${boton('Gestionar proveedores', 'gestion')}${boton('Catálogo de abastecimiento', 'catalogo')}${boton('Detalle del proveedor', 'detalle')}</nav>
    <p id="prov-error" role="alert" hidden></p><div id="prov-apertura" hidden></div>
    <section id="prov-gestion" class="proveedores-panel" aria-label="Gestionar proveedores">
      <form id="prov-filtros-p" class="q-filtros">
        ${control('q', 'Nombre, documento o nombre comercial', 'search', 150, 'f')}
        <div class="q-campo"><label for="prov-f-estado">Estado</label><select class="q-control" id="prov-f-estado" name="estado">${estadoSelect}</select></div>
        <div class="q-campo"><label for="prov-f-modalidad">Modalidad</label><select class="q-control" id="prov-f-modalidad" name="modalidad"><option value="">Todas</option>${Object.entries(modos).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
        <div class="q-acciones"><button class="q-btn q-btn--principal">Filtrar</button>${boton('Limpiar filtros', 'limpiar-p')}</div>
      </form><div id="prov-lista-p" class="q-contenido"></div></section>
    <section id="prov-catalogo" class="proveedores-panel" aria-label="Catálogo de abastecimiento" hidden>
      <header class="q-encabezado"><h3>Catálogo de abastecimiento</h3>${boton('+ Asociar artículo', 'nueva-oferta', '', true)}</header>
      <form id="prov-filtros-o" class="q-filtros">
        ${control('q_proveedor', 'Buscar proveedor', 'search', 150, 'fo')}${control('q_articulo', 'Buscar artículo', 'search', 150, 'fo')}
        <div class="q-campo"><label for="prov-fo-categoria">Categoría de Inventario</label><select id="prov-fo-categoria" class="q-control" name="categoria_id"><option value="">Todas</option></select></div>
        <div class="q-campo"><label for="prov-fo-estado">Estado de oferta</label><select id="prov-fo-estado" class="q-control" name="estado">${estadoSelect}</select></div>
        <div class="q-acciones"><button class="q-btn q-btn--principal">Filtrar</button>${boton('Limpiar filtros', 'limpiar-o')}</div>
      </form><div id="prov-lista-o" class="q-contenido"></div></section>
    <section id="prov-detalle" class="proveedores-panel" aria-label="Detalle del proveedor" hidden><div id="prov-ficha"></div></section>
    <dialog id="prov-modal-p" class="q-ui q-modal q-modal--animado" aria-labelledby="prov-titulo-p">
      <h3 id="prov-titulo-p">Proveedor</h3><p class="q-ayuda">Solo el nombre y al menos una modalidad son obligatorios. No es necesario disponer de RUC ni teléfono.</p>
      <form id="prov-form-p"><fieldset><legend>1 · Información básica</legend><p id="prov-codigo">Código automático al guardar</p><div class="proveedores-campos">${campos(basicos)}
        <div class="q-campo"><label for="prov-p-documento_tipo">Tipo de documento</label><select name="documento_tipo" class="q-control" id="prov-p-documento_tipo"><option value="">Sin especificar</option>${['RUC', 'DNI', 'CE', 'OTRO'].map((t) => `<option>${t}</option>`).join('')}</select></div></div>
        </fieldset><fieldset class="proveedores-modalidades"><legend>2 · Modalidades de abastecimiento *</legend><div class="q-acciones">${Object.entries(modos).map(([k, label]) => `<label><input type="checkbox" name="modalidades" value="${k}"> ${label}</label>`).join('')}</div></fieldset>
        <p class="q-ayuda">Ocultar una modalidad conserva sus datos. Borrar un dato previamente registrado requiere confirmación.</p>
        <fieldset id="prov-grupo-presencial" hidden><legend>Compra presencial</legend><div class="proveedores-campos">${campos(presencial)}</div></fieldset>
        <fieldset id="prov-grupo-domicilio" hidden><legend>Entrega a domicilio</legend><div class="proveedores-campos">${campos(domicilio)}</div></fieldset>
        <fieldset id="prov-grupo-linea" hidden><legend>Compra en línea</legend><div class="proveedores-campos">${campos(linea)}</div></fieldset>
        <fieldset id="prov-grupo-contacto" hidden><legend>3 · Contacto compartido</legend><div class="proveedores-campos">${campos(contacto)}</div></fieldset>
        <section class="proveedores-notas"><h4>4 · Observaciones informativas</h4><p class="q-ayuda">Notas para el equipo; no restringen operaciones.</p>
        <div class="q-campo"><label for="prov-p-observaciones">Observaciones del proveedor</label><textarea class="q-control" id="prov-p-observaciones" name="observaciones" maxlength="4000" rows="3" placeholder="Por ejemplo: confirmar disponibilidad antes de acudir."></textarea></div></section>
        <p id="prov-error-p" role="alert" hidden></p><div class="q-acciones"><button class="q-btn q-btn--principal" type="submit">Guardar</button>${boton('Cancelar', 'cancelar-p')}</div>
      </form></dialog>
    <dialog id="prov-modal-o" class="q-ui q-modal q-modal--animado" aria-labelledby="prov-titulo-o">
      <h3 id="prov-titulo-o">Oferta de abastecimiento</h3><p class="q-ayuda">No crea artículos ni presentaciones comerciales. Precio desconocido y precio cero son diferentes.</p>
      <form id="prov-form-o"><div class="proveedores-editor-layout"><div class="proveedores-editor-contenido">
        <fieldset id="prov-identidad-o"><legend>Proveedor y artículo de Inventario</legend>
          <p id="prov-elegidos"></p>
          <div id="prov-selectores">
            <div id="prov-selector-proveedor"><label for="prov-buscar-proveedor">Buscar proveedor activo</label><input id="prov-buscar-proveedor" class="q-control" type="search" maxlength="150">
            ${boton('Buscar proveedores', 'buscar-proveedores')}<div id="prov-selector-p" class="proveedores-selector"></div></div>
            <label for="prov-buscar-articulo">Buscar artículo activo</label><input id="prov-buscar-articulo" class="q-control" type="search" maxlength="150">
            ${boton('Buscar artículos', 'buscar-articulos')}<div id="prov-selector-a" class="proveedores-selector"></div>
          </div><p class="q-ayuda">Una oferta existente no cambia de proveedor/artículo: desactívala y registra otra.</p>
        </fieldset>
        <fieldset><legend>Presentación de abastecimiento</legend><div class="proveedores-campos">${control('presentacion', 'Presentación de compra *', 'text', 150, 'o')}
          <div class="q-campo"><label for="prov-o-cantidad">Cantidad contenida *</label><input id="prov-o-cantidad" name="cantidad" class="q-control" type="number" min="0" max="1000000000000" step="any" required></div>
          <div class="q-campo"><label for="prov-o-unidad">Unidad compatible *</label><select id="prov-o-unidad" name="unidad_medida_id" class="q-control" required></select></div>
          <div class="q-campo"><label for="prov-o-precio">Precio referencial total (S/, opcional)</label><input id="prov-o-precio" name="precio_referencial" class="q-control" type="number" min="0" max="1000000000" step="0.01"></div>
          <div class="q-campo"><label for="prov-o-dias">Entrega estimada a domicilio (días, opcional)</label><input id="prov-o-dias" name="entrega_estimada_dias" class="q-control" type="number" min="0" max="1000000000000" step="any"><small class="q-ayuda">Solo aplica a domicilio. Vacío: desconocido; cero: estimación informada, no recepción confirmada.</small></div>
        </div></fieldset><div id="prov-coincidencia" class="q-panel q-tono--info" hidden></div>
        <section class="proveedores-notas"><div class="q-campo"><label for="prov-o-observaciones">Observaciones de la oferta</label><textarea id="prov-o-observaciones" name="observaciones" class="q-control" maxlength="2000" rows="3"></textarea></div></section>
        </div><aside class="q-panel proveedores-resumen"><h4>Resumen referencial</h4><div id="prov-equivalente" aria-live="polite"></div><p class="q-ayuda">Solo lectura · no modifica costos ni existencias. Un precio desconocido no equivale a cero.</p></aside></div>
        <p id="prov-error-o" role="alert" hidden></p><div class="q-acciones"><button type="submit" class="q-btn q-btn--principal">Guardar y volver a la ficha</button>${boton('Cancelar', 'cancelar-o')}</div>
      </form>${bloqueRelacionadas('m')}</dialog>`;
  for (const tipo of ['p', 'o']) {
    $(`filtros-${tipo}`).addEventListener('submit', (ev) => { ev.preventDefault(); tipo === 'p' ? (paginaP = 1) : (paginaO = 1); tipo === 'p' ? cargarListaP() : cargarListaO(); });
    $(`form-${tipo}`).addEventListener('submit', (ev) => guardar(ev, tipo));
    $(`modal-${tipo}`).addEventListener('cancel', (ev) => { ev.preventDefault(); cerrar(tipo); });
  }
  $('form-p').addEventListener('change', dinamica);
  $('form-o').addEventListener('input', programarCalculo);
  $('form-o').addEventListener('change', programarCalculo);
  for (const [tipo, nombre] of [['p', 'proveedor'], ['a', 'articulo']]) {
    $(`buscar-${nombre}`).addEventListener('input', () => {
      solicitudes.get(`selector-${tipo}`)?.cancelar();
      clearTimeout(timersBusqueda[tipo]);
      timersBusqueda[tipo] = setTimeout(() => buscarSelector(tipo), 250);
    });
    $(`buscar-${nombre}`).addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      ev.preventDefault(); clearTimeout(timersBusqueda[tipo]); buscarSelector(tipo);
    });
  }
  raiz.addEventListener('input', (ev) => {
    const ambito = ev.target.dataset.relacionadas;
    if (!ambito) return;
    relacionadas[ambito].q = ev.target.value; relacionadas[ambito].pagina = 1;
    renderRelacionadas(ambito);
  });
  raiz.addEventListener('click', acciones);
  $('ficha').append(crearEstado('pendiente', { mensaje: 'Selecciona Consultar en un proveedor para ver su ficha y sus artículos.' }));
}

function error(id, mensaje = '') { $(id).textContent = mensaje; $(id).hidden = !mensaje; }
function params(form) { return Object.fromEntries([...new FormData(form)].filter(([, v]) => v !== '')); }
function cambiar(apartado) {
  for (const k of ['gestion', 'catalogo', 'detalle']) {
    $(k).hidden = k !== apartado;
    raiz.querySelector(`[data-accion="${k}"]`).setAttribute('aria-pressed', String(k === apartado));
  }
}
// Cancelación y limpieza por región: nunca limpiar una consulta posterior.
async function cargarRegion(clave, elemento, consulta, render, tipo = 'tabla') {
  solicitudes.get(clave)?.cancelar();
  const controlador = new AbortController(), terminar = iniciarCarga(elemento, { tipo, filas: 3, columnas: 6 });
  const actual = { cancelar: () => { controlador.abort(); terminar(); } };
  solicitudes.set(clave, actual);
  try {
    const datos = await consulta(controlador.signal);
    if (controlador.signal.aborted || solicitudes.get(clave) !== actual) return;
    render(datos); elemento.dataset.qEstado = 'disponible';
  } catch (ex) {
    if (controlador.signal.aborted || solicitudes.get(clave) !== actual) return;
    elemento.replaceChildren(crearEstado('conexion', { mensaje: ex.message, textoAccion: 'Reintentar consulta',
      accion: () => cargarRegion(clave, elemento, consulta, render, tipo) }));
  } finally {
    terminar(); if (solicitudes.get(clave) === actual) solicitudes.delete(clave);
  }
}
async function cargarMetricas() {
  const nodos = ['total', 'activos', 'inactivos', 'articulos_vinculados'].map((k) => $(`m-${k}`));
  solicitudes.get('metricas')?.cancelar();
  const c = new AbortController(), limpiezas = nodos.map((n) => iniciarCarga(n, { tipo: 'valor' }));
  const actual = { cancelar: () => { c.abort(); limpiezas.forEach((f) => f()); } };
  solicitudes.set('metricas', actual);
  try {
    const d = await api.resumen(c.signal);
    if (solicitudes.get('metricas') !== actual) return;
    for (const k of ['total', 'activos', 'inactivos', 'articulos_vinculados']) $(`m-${k}`).textContent = d[k];
  } catch (ex) {
    if (!c.signal.aborted) { nodos.forEach((n) => { n.textContent = '—'; }); error('error', `Indicadores no disponibles: ${ex.message}. Vuelve a abrir Gestionar proveedores para reintentar.`); }
  } finally { limpiezas.forEach((f) => f()); if (solicitudes.get('metricas') === actual) solicitudes.delete('metricas'); }
}
async function cargarCatalogos() {
  if (catalogos) return true;
  if (consultaCatalogos) return consultaCatalogos;
  consultaCatalogos = (async () => {
    try {
      catalogos = await api.catalogos();
      $('fo-categoria').append(...catalogos.categorias.map((c) => new Option(c.nombre, c.id)));
      return true;
    } catch (ex) { error('error', `No se pudieron consultar las categorías: ${ex.message}. Reabre Catálogo para reintentar.`); return false; }
    finally { consultaCatalogos = null; }
  })();
  return consultaCatalogos;
}
export async function cargarProveedores() {
  if (!inicializado) { montar(); inicializado = true; }
  error('error'); cambiar('gestion');
  await Promise.all([cargarMetricas(), cargarListaP(), cargarCatalogos()]);
}
function tabla(headers, filas, d, tipo) {
  return `<div class="q-tabla-contenedor" role="region" tabindex="0" aria-label="${tipo === 'p' ? 'Proveedores' : 'Ofertas'}"><table class="q-tabla"><thead><tr>${headers.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table></div>
    <div class="q-acciones"><span class="q-contador">${d.total} resultado(s) · página ${d.pagina} de ${d.paginas} · ${d.limite || 10} por página</span>
      <button type="button" class="q-btn" data-accion="pagina-${tipo}" data-id="${d.pagina - 1}" ${d.pagina <= 1 ? 'disabled' : ''}>Anterior</button>
      <button type="button" class="q-btn" data-accion="pagina-${tipo}" data-id="${d.pagina + 1}" ${d.pagina >= d.paginas ? 'disabled' : ''}>Siguiente</button></div>`;
}
function vacio(nodo, filtrado) {
  nodo.append(crearEstado(filtrado ? 'sin-coincidencias' : 'vacio', { mensaje: filtrado ? 'No hay resultados para estos filtros. Puedes limpiarlos o buscar de nuevo.' : 'Todavía no hay registros en este catálogo.' }));
}
function cargarListaP() {
  const p = { ...params($('filtros-p')), pagina: paginaP };
  return cargarRegion('lista-p', $('lista-p'), (signal) => api.listar(p, signal), (d) => {
    paginaP = d.pagina;
    $('lista-p').innerHTML = tabla(['Proveedor', 'Modalidades', 'Contacto principal', 'Artículos asociados', 'Estado', 'Acciones'], d.datos.map((p) => `
      <tr class="${p.estado ? '' : 'q-fila--inactiva'}"><td><strong>${e(p.nombre)}</strong><br><small>${e(p.codigo)}${p.nombre_comercial ? ` · ${e(p.nombre_comercial)}` : ''}</small></td>
      <td>${p.modalidades.map((m) => modos[m]).join('<br>')}</td><td>${e(p.contacto || p.telefono || p.correo || p.medio_contacto || 'Sin contacto registrado')}</td>
      <td>${p.articulos_asociados}</td><td>${estado(p.estado)}</td><td><div class="q-acciones">${boton('Consultar', 'consultar', p.id)}${boton('Editar', 'editar', p.id)}${boton(p.estado ? 'Desactivar' : 'Reactivar', 'estado-p', p.id)}</div></td></tr>`).join(''), d, 'p');
    if (!d.total) vacio($('lista-p'), Boolean(p.q || p.modalidad || p.estado !== 'todos'));
  });
}
function cargarListaO() {
  const p = { ...params($('filtros-o')), pagina: paginaO };
  return cargarRegion('lista-o', $('lista-o'), (signal) => api.ofertas(p, signal), (d) => renderOfertas($('lista-o'), d, 'o'));
}
function renderOfertas(nodo, d, tipo) {
  if (tipo === 'o') paginaO = d.pagina;
  nodo.innerHTML = tabla([tipo === 'o' ? 'Proveedor / artículo' : 'Artículo', 'Presentación de compra', 'Precio referencial', 'Equivalente por unidad base', 'Actualización del precio', 'Estado / disponibilidad', 'Acciones'],
    d.datos.map((o) => `<tr class="${o.disponible ? '' : 'q-fila--inactiva'}"><td>${tipo === 'o' ? `${e(o.proveedor)}<br>` : ''}<strong>${e(o.articulo)}</strong></td>
      <td>${e(o.presentacion)}<br>${o.cantidad} ${e(o.unidad_ingresada)}</td><td>${moneda(o.precio_centimos === null ? null : o.precio_centimos / 100)}</td>
      <td>${o.errores.length ? 'Conversión no disponible' : `${formatoCosto(o.precio_por_base)} / ${e(o.unidad_base)}`}</td><td>${e(fecha(o.precio_actualizado_en))}</td>
      <td>${estado(o.estado)}<br><small>${e(o.disponible ? 'Disponible' : o.motivos_no_disponible.join(' · '))}</small></td>
      <td><div class="q-acciones">${boton('Editar', 'editar-oferta', o.id)}${boton(o.estado ? 'Desactivar' : 'Reactivar', 'estado-o', o.id)}</div></td></tr>`).join(''), d, tipo);
  if (!d.total) vacio(nodo, tipo === 'o'
    ? Object.values(params($('filtros-o'))).some((v) => v && v !== 'todos')
    : Boolean(relacionadas[tipo].q));
}
function enlace(valor, label = valor) {
  // El backend restringe esquemas; defensa adicional al construir atributos HTML.
  return /^https?:\/\//i.test(valor) ? `<a href="${e(valor)}" target="_blank" rel="noopener noreferrer">${e(label)}</a>` : e(valor);
}
async function consultar(id, mostrar = true) {
  if (mostrar) cambiar('detalle');
  if (ficha !== id || !$('ficha-info')) {
    solicitudes.get('rel-f')?.cancelar();
    ficha = id; posicionFicha = 0; relacionadas.f = { q: '', pagina: 1 };
    $('ficha').innerHTML = `<div id="prov-ficha-info"></div>${bloqueRelacionadas('f')}`;
  }
  return Promise.all([cargarRegion('ficha', $('ficha-info'), (signal) => api.obtener(id, signal), (p) => {
    $('ficha-info').innerHTML = `<header class="q-encabezado"><div><h3>${e(p.nombre)}</h3><p>${e(p.codigo)} · ${estado(p.estado)} · ${p.articulos_asociados} artículos distintos</p></div><div class="q-acciones">${boton('Editar proveedor', 'editar', p.id)}${boton('+ Asociar artículo', 'oferta-ficha', p.id, true)}</div></header>
      <div class="proveedores-ficha-layout"><section class="q-panel"><h4>Identificación, modalidades y contacto</h4>
      <dl class="proveedores-ficha"><div><dt>Modalidades</dt><dd>${p.modalidades.map((m) => modos[m]).join(' · ')}</dd></div>
      <div><dt>Documento</dt><dd>${e([p.documento_tipo, p.documento_numero].filter(Boolean).join(' ') || 'No registrado')}</dd></div>
      ${Object.entries(etiquetas).filter(([k]) => k !== 'nombre' && k !== 'documento_numero' && k !== 'observaciones' && p[k]).map(([k, [label]]) => {
        let valor = e(p[k]);
        if (k.endsWith('_url')) valor = enlace(p[k], k === 'maps_url' ? 'Abrir ubicación' : p[k]);
        if (k === 'whatsapp') valor = enlace(`https://wa.me/${p[k].replace(/\D/g, '')}`, p[k]);
        return `<div><dt>${e(label.replace(' *', ''))}</dt><dd>${valor}</dd></div>`;
      }).join('')}</dl></section><aside class="proveedores-notas"><h4>Observaciones del proveedor</h4><p>${e(p.observaciones || 'Sin observaciones.')}</p>
      <p class="q-ayuda">Información para el equipo, sin restricciones automáticas. Se conservan los datos de modalidades ocultas.</p></aside></div>`;
  }, 'formulario'), cargarRelacionadas(id, 'f')]);
}
// Solo lecturas existentes de diez: el catálogo completo del proveedor permite
// contar TODAS sus ofertas por artículo y paginar/buscar cinco sin omisiones.
async function leerRelaciones(id, signal) {
  const primera = await api.ofertas({ proveedor_id: id, pagina: 1 }, signal);
  const datos = [...primera.datos];
  for (let pagina = 2; pagina <= primera.paginas; pagina++) {
    const lote = await api.ofertas({ proveedor_id: id, pagina }, signal);
    datos.push(...lote.datos);
  }
  return [...new Map(datos.map((o) => [o.id, o])).values()];
}
function cargarRelacionadas(id, ambito) {
  return cargarRegion(`rel-${ambito}`, $(`rel-lista-${ambito}`), (signal) => leerRelaciones(id, signal), (datos) => {
    relaciones.set(id, datos);
    renderRelacionadas(ambito);
    if (ambito === 'f' && proveedorModal === id) renderRelacionadas('m');
    if (ambito === 'm' && ficha === id) renderRelacionadas('f');
    if (proveedorModal === id && $('modal-o').open) {
      renderSelector('a'); mostrarCoincidencia();
    }
  });
}
const normalizar = (v) => String(v).normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('es');
function renderRelacionadas(ambito) {
  const id = ambito === 'f' ? ficha : proveedorModal, nodo = $(`rel-lista-${ambito}`);
  if (!nodo) return;
  const ofertas = relaciones.get(id);
  if (!ofertas) {
    nodo.replaceChildren(crearEstado('pendiente', id
      ? { mensaje: 'Consulta pendiente. Reintenta para ver las relaciones completas.', accion: () => cargarRelacionadas(id, ambito), textoAccion: 'Consultar relaciones' }
      : { mensaje: 'Selecciona un proveedor para consultar sus artículos relacionados.' }));
    return;
  }
  const s = relacionadas[ambito], q = normalizar(s.q);
  const filtradas = ofertas.filter((o) => normalizar(`${o.articulo} ${o.presentacion}`).includes(q));
  const paginas = Math.max(1, Math.ceil(filtradas.length / 5));
  s.pagina = Math.max(1, Math.min(s.pagina, paginas));
  renderOfertas(nodo, { datos: filtradas.slice((s.pagina - 1) * 5, s.pagina * 5),
    pagina: s.pagina, paginas, total: filtradas.length, limite: 5 }, ambito);
}
function mostrarCoincidencia() {
  const nodo = $('coincidencia'), d = datosOferta();
  const repetida = relaciones.get(d.proveedor_id)?.find((o) => o.id !== ofertaEditada?.id &&
    o.insumo_id === d.insumo_id && normalizar(o.presentacion) === normalizar(d.presentacion));
  nodo.hidden = !repetida;
  if (!repetida) { nodo.replaceChildren(); return; }
  nodo.innerHTML = `<p>Esta presentación ya está registrada: <strong>${e(repetida.presentacion)}</strong> · ${estado(repetida.estado)}.</p><div class="q-acciones">
    ${boton('Editar existente', 'editar-oferta', repetida.id)}${!repetida.estado ? boton('Reactivar existente', 'estado-o', repetida.id) : ''}</div><p class="q-ayuda">Reutiliza el registro existente en lugar de duplicarlo.</p>`;
}
function dinamica() {
  const elegidas = [...$('form-p').querySelectorAll('[name="modalidades"]:checked')].map((n) => n.value);
  for (const [grupo, visible] of [['presencial', elegidas.includes('presencial')], ['domicilio', elegidas.includes('domicilio')],
    ['linea', elegidas.includes('en_linea')], ['contacto', elegidas.includes('domicilio') || elegidas.includes('en_linea')]]) {
    $(`grupo-${grupo}`).hidden = !visible;
    // Conserva valores, pero los campos ocultos no bloquean validación nativa.
    for (const n of $(`grupo-${grupo}`).querySelectorAll('input')) n.disabled = !visible;
  }
}
function datosProveedor() {
  const f = $('form-p'), d = {};
  // Incluye explícitamente campos ocultos/deshabilitados: no perder información.
  for (const k of [...Object.keys(etiquetas), 'documento_tipo']) d[k] = f.elements[k].value;
  d.modalidades = [...f.querySelectorAll('[name="modalidades"]:checked')].map((n) => n.value);
  if (proveedorEditado) d.version = proveedorEditado.version;
  return d;
}
function datosOferta() {
  const f = $('form-o');
  return { proveedor_id: ofertaProveedor?.id ?? null, insumo_id: ofertaArticulo?.id ?? null,
    presentacion: f.elements.presentacion.value, cantidad: Number(f.elements.cantidad.value),
    unidad_medida_id: Number(f.elements.unidad_medida_id.value), precio_referencial: f.elements.precio_referencial.value === '' ? null : f.elements.precio_referencial.value,
    observaciones: f.elements.observaciones.value,
    entrega_estimada_dias: f.elements.entrega_estimada_dias.value === '' ? null : Number(f.elements.entrega_estimada_dias.value),
    ...(ofertaEditada ? { version: ofertaEditada.version, oferta_id: ofertaEditada.id } : {}) };
}
function actualSnapshot(tipo) { return JSON.stringify(tipo === 'p' ? datosProveedor() : datosOferta()); }
function cerrar(tipo, forzar = false) {
  if (!forzar && ocupado) return;
  if (!forzar && actualSnapshot(tipo) !== snapshot && !confirm('Hay modificaciones sin guardar. ¿Descartarlas?')) return;
  if (tipo === 'o') {
    controladorOferta?.abort();
    clearTimeout(timerCalculo); versionCalculo++;
    for (const timer of Object.values(timersBusqueda)) clearTimeout(timer);
    for (const key of ['selector-p', 'selector-a']) solicitudes.get(key)?.cancelar();
    solicitudes.get('rel-m')?.cancelar();
  }
  $(`modal-${tipo}`).close();
  if (tipo === 'o' && ofertaProveedor) {
    if (ficha !== ofertaProveedor.id) consultar(ofertaProveedor.id);
    else cambiar('detalle');
    window.scrollTo({ top: posicionFicha });
    if (focoOferta?.isConnected && focoOferta.closest('#prov-detalle')) focoOferta.focus({ preventScroll: true });
  }
}
async function abrirProveedor(id = null) {
  if (ocupado || apertura) return;
  apertura = true;
  $('apertura').hidden = false;
  const terminar = iniciarCarga($('apertura'), { tipo: 'formulario', filas: 2, mensaje: 'Consultando proveedor' });
  try {
    proveedorEditado = id ? await api.obtener(id) : null;
    const f = $('form-p'); f.reset(); error('error-p');
    for (const k of [...Object.keys(etiquetas), 'documento_tipo']) f.elements[k].value = proveedorEditado?.[k] ?? '';
    for (const n of f.querySelectorAll('[name="modalidades"]')) n.checked = proveedorEditado?.modalidades.includes(n.value) ?? false;
    $('codigo').textContent = proveedorEditado?.codigo ?? 'Código automático al guardar';
    $('titulo-p').textContent = id ? 'Editar proveedor' : 'Agregar proveedor';
    dinamica(); snapshot = actualSnapshot('p'); $('modal-p').showModal();
  } catch (ex) { toast(ex.message, 'error'); } finally { terminar(); $('apertura').hidden = true; apertura = false; }
}
function elegidos() {
  $('elegidos').textContent = `Proveedor: ${ofertaProveedor?.nombre ?? 'Selecciona uno'} · Artículo: ${ofertaArticulo?.nombre ?? 'Selecciona uno'}`;
}
function seleccionarProveedor(p) {
  const id = p?.id ?? null;
  if (proveedorModal !== id) {
    relacionadas.m = id === ficha ? { ...relacionadas.f } : { q: '', pagina: 1 };
  }
  ofertaProveedor = p; proveedorModal = id;
  $('rel-buscar-m').value = relacionadas.m.q;
  elegidos();
  if (id) cargarRelacionadas(id, 'm'); else renderRelacionadas('m');
  renderSelector('a'); programarCalculo();
}
function elegirArticulo(i, unidad = null) {
  ofertaArticulo = i;
  $('o-unidad').replaceChildren(...i.unidades.map((u) => new Option(`${u.nombre} (${u.abreviatura})`, u.id)));
  $('o-unidad').value = unidad ?? i.unidad_medida_id; elegidos(); programarCalculo();
}
async function abrirOferta(id = null, proveedorId = null) {
  if (ocupado || apertura) return;
  const abierta = $('modal-o').open;
  if (abierta && actualSnapshot('o') !== snapshot && !confirm('Hay modificaciones sin guardar. ¿Descartarlas para editar esta presentación?')) return;
  if (!abierta) {
    focoOferta = document.activeElement;
    if (!$('detalle').hidden) posicionFicha = window.scrollY;
  }
  apertura = true;
  controladorOferta?.abort();
  const controlador = new AbortController(); controladorOferta = controlador;
  clearTimeout(timerCalculo); versionCalculo++;
  $('form-o').inert = true;
  $('apertura').hidden = false;
  const terminar = iniciarCarga($('apertura'), { tipo: 'formulario', filas: 2, mensaje: 'Consultando oferta' });
  try {
    const oferta = id ? await api.oferta(id, controlador.signal) : null;
    const proveedor = oferta ? { id: oferta.proveedor_id, nombre: oferta.proveedor } : proveedorId ? await api.obtener(proveedorId, controlador.signal) : null;
    if (controlador.signal.aborted) return;
    ofertaEditada = oferta;
    ofertaProveedor = proveedor;
    if (!id && ofertaProveedor && !ofertaProveedor.estado) throw new Error('Reactiva el proveedor antes de asociar nuevos artículos.');
    const f = $('form-o'); f.reset(); error('error-o'); ofertaArticulo = null;
    $('o-unidad').replaceChildren(); $('selector-p').replaceChildren(); $('selector-a').replaceChildren();
    selectores.p = null; selectores.a = null;
    $('buscar-proveedor').value = ''; $('buscar-articulo').value = '';
    $('selectores').hidden = Boolean(id);
    $('selector-proveedor').hidden = Boolean(id || proveedorId);
    $('titulo-o').textContent = id ? 'Editar oferta referencial' : 'Asociar artículo de Inventario';
    $('equivalente').textContent = 'Selecciona un artículo e introduce la cantidad para consultar su equivalente.';
    if (ofertaEditada) {
      const o = ofertaEditada;
      // El detalle ofrece las mismas unidades compatibles, incluso para artículos inactivos.
      const i = { id: o.insumo_id, nombre: o.articulo, unidad_medida_id: o.unidad_base_id, unidades: o.unidades };
      elegirArticulo(i, o.unidad_medida_id);
      for (const k of ['presentacion', 'cantidad', 'observaciones']) f.elements[k].value = o[k];
      f.elements.precio_referencial.value = o.precio_centimos === null ? '' : (o.precio_centimos / 100).toFixed(2);
      f.elements.entrega_estimada_dias.value = o.entrega_estimada_dias ?? '';
      resumenOferta(o);
    }
    elegidos(); snapshot = actualSnapshot('o');
    if (!abierta) $('modal-o').showModal();
    $('modal-o').scrollTop = 0;
    seleccionarProveedor(proveedor);
    if (!id) buscarSelector('a');
  } catch (ex) { if (!controlador.signal.aborted) toast(ex.message, 'error'); }
  finally {
    terminar(); $('apertura').hidden = true; $('form-o').inert = false; apertura = false;
    if (!controlador.signal.aborted && $('modal-o').open) $(id ? 'o-presentacion' : 'buscar-articulo').focus({ preventScroll: true });
  }
}
function buscarSelector(tipo, pagina = 1) {
  if (!$('modal-o').open || ocupado) return;
  const proveedores = tipo === 'p', nodo = $(`selector-${tipo}`), q = $(proveedores ? 'buscar-proveedor' : 'buscar-articulo').value;
  const lote = Math.ceil(pagina / 2);
  return cargarRegion(`selector-${tipo}`, nodo, (signal) => proveedores ? api.listar({ q, estado: 'activos', pagina: lote }, signal) : api.articulos({ q, pagina: lote }, signal), (d) => {
    const paginas = Math.max(1, Math.ceil(d.total / 5)), visible = Math.min(pagina, paginas);
    selectores[tipo] = { ...d, datos: d.datos.slice(((visible - 1) % 2) * 5, ((visible - 1) % 2) * 5 + 5), pagina: visible, paginas };
    renderSelector(tipo);
  }, 'listado');
}
function renderSelector(tipo) {
    const d = selectores[tipo], nodo = $(`selector-${tipo}`), proveedores = tipo === 'p';
    if (!d || !nodo) return;
    nodo.replaceChildren();
    for (const registro of d.datos) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'q-btn'; b.textContent = registro.nombre;
      if (!proveedores) {
        const todas = relaciones.get(proveedorModal), cantidad = todas?.filter((o) => o.insumo_id === registro.id).length;
        b.setAttribute('aria-pressed', String(ofertaArticulo?.id === registro.id));
        b.innerHTML = `<span><strong>${e(registro.nombre)}</strong><small>${cantidad === undefined ? 'Selecciona un proveedor / consulta sus relaciones' : `${cantidad} oferta(s) registrada(s), incluidas inactivas`}</small></span>
          <span class="q-estado q-tono--info">${cantidad === undefined ? 'Seleccionar' : cantidad ? 'Nueva presentación' : 'Relacionar'}</span>`;
      }
      b.addEventListener('click', () => {
        if (ocupado) return;
        if (proveedores) seleccionarProveedor(registro);
        else { elegirArticulo(registro); renderSelector('a'); }
      }); nodo.append(b);
    }
    if (!d.total) vacio(nodo, true);
    const pie = document.createElement('div'); pie.className = 'q-acciones';
    const contador = document.createElement('p'); contador.className = 'q-contador'; contador.textContent = `${d.total} resultado(s), página ${d.pagina} de ${d.paginas} · 5 por página`; pie.append(contador); nodo.append(pie);
    for (const [label, p, disabled] of [['Anterior', d.pagina - 1, d.pagina <= 1], ['Siguiente', d.pagina + 1, d.pagina >= d.paginas]]) {
      const b = document.createElement('button'); b.className = 'q-btn'; b.type = 'button'; b.textContent = label; b.disabled = disabled;
      b.addEventListener('click', () => buscarSelector(tipo, p)); pie.append(b);
    }
}
function resumenOferta(r) {
  $('equivalente').innerHTML = `<dl class="proveedores-metricas">
    <div><dt>Contenido en unidad base</dt><dd>${r.cantidad_base ?? '—'} ${e(r.unidad_base)}</dd></div>
    <div class="q-tono--info"><dt>Precio referencial total</dt><dd>${moneda(r.precio_centimos === null ? null : r.precio_centimos / 100)}</dd></div>
    <div class="q-tono--exito"><dt>Equivalente por unidad base</dt><dd>${formatoCosto(r.precio_por_base)} / ${e(r.unidad_base)}</dd></div></dl>`;
}
function programarCalculo(ev) {
  if (ev?.target.id.startsWith('prov-buscar-')) return;
  clearTimeout(timerCalculo); const version = ++versionCalculo;
  if (ocupado || !$('modal-o').open) return;
  const d = datosOferta();
  mostrarCoincidencia();
  $('equivalente').textContent = 'Completa proveedor, artículo, presentación y cantidad para consultar el equivalente.';
  if (!d.insumo_id || !d.proveedor_id || !d.presentacion.trim() || d.cantidad <= 0) return;
  timerCalculo = setTimeout(async () => {
    $('equivalente').textContent = 'Consultando equivalencia vigente…';
    try {
      const r = await api.calcular(d);
      if (version === versionCalculo && $('modal-o').open) resumenOferta(r);
    } catch (ex) { if (version === versionCalculo && $('modal-o').open) $('equivalente').textContent = ex.message; }
  }, 250);
}
async function guardar(ev, tipo) {
  ev.preventDefault(); if (ocupado || apertura) return;
  const d = tipo === 'p' ? datosProveedor() : datosOferta(), anterior = tipo === 'p' ? proveedorEditado : ofertaEditada;
  if (tipo === 'p' && !d.modalidades.length) { error('error-p', 'Selecciona al menos una modalidad de abastecimiento.'); return; }
  if (tipo === 'o' && (!d.proveedor_id || !d.insumo_id)) { error('error-o', 'Selecciona proveedor y artículo.'); return; }
  const descarta = anterior && (tipo === 'p' ? [...Object.keys(etiquetas), 'documento_tipo'].some((k) => anterior[k] && !d[k].trim()) :
    (anterior.precio_centimos !== null && d.precio_referencial === null) || (anterior.observaciones && !d.observaciones.trim()));
  if (descarta) {
    if (!confirm('Esta edición borra datos previamente registrados. ¿Confirmas que deseas descartarlos?')) return;
    d.confirmar_descarte = true;
  }
  ocupado = true; versionCalculo++; clearTimeout(timerCalculo);
  const f = $(`form-${tipo}`), restaurar = ocuparBoton(f.querySelector('[type="submit"]'), 'Guardando…');
  // Mantiene valores estables durante el envío, incluyendo selectores dinámicos.
  const controles = [...f.querySelectorAll('input,select,textarea,button')].map((n) => [n, n.disabled]);
  controles.forEach(([n]) => { n.disabled = true; }); f.setAttribute('aria-busy', 'true'); error(`error-${tipo}`);
  try {
    const registro = tipo === 'p' ? await api.guardar(anterior?.id, d) : await api.guardarOferta(anterior?.id, d);
    cerrar(tipo, true); toast('Guardado correctamente.', 'exito'); actualizar();
    if (tipo === 'p' && ficha !== registro.id) consultar(registro.id);
  } catch (ex) { error(`error-${tipo}`, ex.message); }
  finally {
    controles.forEach(([n, disabled]) => { n.disabled = disabled; }); restaurar(); f.removeAttribute('aria-busy'); ocupado = false;
  }
}
async function cambiarEstado(tipo, id, disparador) {
  if (ocupado || apertura) return;
  ocupado = true;
  const restaurar = ocuparBoton(disparador, 'Procesando…');
  try {
    const r = tipo === 'p' ? await api.obtener(id) : await api.oferta(id);
    if (!confirm(`¿${r.estado ? 'Desactivar' : 'Reactivar'} ${tipo === 'p' ? r.nombre : r.presentacion}?${tipo === 'p' ? ' No cambia existencias ni el estado individual de sus ofertas.' : ''}`)) return;
    const d = { estado: r.estado ? 0 : 1, version: r.version };
    if (tipo === 'p') await api.estado(id, d);
    else {
      const resultado = await api.estadoOferta(id, d);
      // Avanzar solo la versión de nuestro propio cambio, no encubrir ediciones
      // concurrentes de otros usuarios ni modificar el borrador actual.
      if (ofertaEditada?.id === id && ofertaEditada.version === r.version && $('modal-o').open) {
        ofertaEditada = { ...ofertaEditada, estado: resultado.estado, version: resultado.version };
        snapshot = JSON.stringify({ ...JSON.parse(snapshot), version: resultado.version });
      }
    }
    toast('Estado actualizado.', 'exito'); actualizar();
  } catch (ex) { toast(ex.message, 'error'); } finally { restaurar(); ocupado = false; programarCalculo(); }
}
function actualizar() {
  solicitudes.get('rel-f')?.cancelar(); solicitudes.get('rel-m')?.cancelar();
  relaciones.clear();
  if ($('modal-o').open) { renderSelector('a'); mostrarCoincidencia(); }
  cargarMetricas(); cargarListaP(); cargarListaO();
  if (ficha) {
    const scroll = window.scrollY, id = ficha;
    consultar(id, false).then(() => {
      if (ficha === id && !$('detalle').hidden && !$('modal-o').open && !$('modal-p').open) window.scrollTo({ top: scroll });
    });
  }
  if (proveedorModal && $('modal-o').open) cargarRelacionadas(proveedorModal, 'm');
}
async function acciones(ev) {
  const b = ev.target.closest('[data-accion]'); if (!b || b.disabled) return;
  const a = b.dataset.accion, id = Number(b.dataset.id);
  if (a === 'cancelar-p' || a === 'cancelar-o') return cerrar(a.slice(-1));
  if (ocupado) return;
  switch (a) {
    case 'nuevo': return abrirProveedor();
    case 'editar': return abrirProveedor(id);
    case 'consultar': return consultar(id);
    case 'gestion': cambiar('gestion'); cargarMetricas(); return cargarListaP();
    case 'catalogo': cambiar('catalogo'); await cargarCatalogos(); return cargarListaO();
    case 'detalle': return cambiar('detalle');
    case 'limpiar-p': $('filtros-p').reset(); paginaP = 1; return cargarListaP();
    case 'limpiar-o': $('filtros-o').reset(); paginaO = 1; return cargarListaO();
    case 'pagina-p': paginaP = id; return cargarListaP();
    case 'pagina-o': paginaO = id; return cargarListaO();
    case 'pagina-f': relacionadas.f.pagina = id; return renderRelacionadas('f');
    case 'pagina-m': relacionadas.m.pagina = id; return renderRelacionadas('m');
    case 'nueva-oferta': return abrirOferta();
    case 'oferta-ficha': return abrirOferta(null, id);
    case 'otra-oferta': return abrirOferta(null, proveedorModal);
    case 'editar-oferta': return abrirOferta(id);
    case 'estado-p': return cambiarEstado('p', id, b);
    case 'estado-o': return cambiarEstado('o', id, b);
    case 'buscar-proveedores': return buscarSelector('p');
    case 'buscar-articulos': return buscarSelector('a');
  }
}
