// QENTE-009-A-FIX-01. Lecturas reales y borrador temporal; sin escrituras comerciales.
import { apiAdmin, apiCategorias, apiPresentaciones } from './api.js?v=qente-008-bc';
import { escapar, formatoMoneda, toast } from './util.js?v=qente-ui-003';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-003';

const raiz = document.getElementById('modulo-ventas');
const $ = (id) => document.getElementById(`ven-${id}`);
const e = (v) => escapar(String(v ?? '')).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const dinero = (v) => v === null ? 'Por definir' : formatoMoneda.format(v / 100);
const boton = (texto, accion, clase = '', extra = '') => `<button type="button" class="q-btn ${clase}" data-ven="${accion}" ${extra}>${texto}</button>`;
const campo = (id, label, tipo = 'text', extra = '') => `<div class="q-campo"><label class="q-etiqueta" for="ven-${id}">${label}</label><input id="ven-${id}" class="q-control" type="${tipo}" ${extra}></div>`;
const tabla = (titulos, filas, label) => `<div class="q-tabla-contenedor" role="region" aria-label="${label}" tabindex="0"><table class="q-tabla"><thead><tr>${titulos.map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table></div>`;
const medios = ['Efectivo', 'Yape', 'Plin', 'Tarjeta'];
const estados = [['pendiente', 'Pendiente', 'advertencia'],
  ['entregado', 'Entregado', 'exito'], ['cancelado', 'Cancelado', 'neutral']];
let montado = false, pagina = 1, categoria = '', productos = [], lineas = [], seleccion = null;
let medio = 'Efectivo', timerBusqueda, sumarioInicial = '', accionPendiente = false, focoPOS = null;
let versionSeleccion = 0;
let pedidosConsultados = [];
const solicitudes = new Map();

function pendiente(id, titulo, mensaje) {
  $(id).replaceChildren(crearEstado('pendiente', { titulo, mensaje }));
}
function total() {
  let t = 0;
  for (const l of lineas) {
    const n = Number(l.cantidad);
    if (!Number.isSafeInteger(n) || n < 1 || n > 9999 || !Number.isSafeInteger(t + n * l.precio)) return null;
    t += n * l.precio;
  }
  return t;
}
function huella() {
  return JSON.stringify([lineas, $('modalidad').value, $('mesa').value, $('observaciones').value]);
}
function hayCambios() {
  return (sumarioInicial && huella() !== sumarioInicial) ||
    ['apertura-fondo', 'apertura-nota', 'mov-monto', 'mov-motivo', 'declarado', 'cierre-nota'].some((id) => $(id)?.value.trim());
}
function montar() {
  document.getElementById('ventas-app').innerHTML = `
    <header class="q-encabezado"><div><p class="ven-kicker">Atención comercial · QENTE</p><h2 class="q-encabezado__titulo">Ventas</h2><p class="q-encabezado__descripcion">Pedidos, atención y caja principal.</p></div><span class="q-estado q-tono--info">Vista previa · sin registro comercial</span></header>
    <nav class="ven-tabs" aria-label="Apartados de Ventas">${[['pos', 'Punto de venta'], ['despacho', 'Pedidos y despacho'], ['caja', 'Caja'], ['historial', 'Historial de ventas']].map(([id, label]) => boton(label, 'apartado', '', `data-vista="${id}" aria-pressed="${id === 'pos'}" aria-controls="ven-vista-${id}"`)).join('')}</nav>
    <section id="ven-vista-pos" aria-label="Punto de venta">
      <div class="q-panel ven-barra"><div><h3 class="q-panel__titulo">Punto de venta</h3><p class="q-ayuda">Carta real · pedido temporal conservado en memoria.</p></div>${boton('Abrir punto de venta', 'abrir-pos', 'q-btn--principal', 'id="ven-abrir-pos"')}</div>
    </section>
    <dialog id="ven-pos-modal" class="q-ui q-modal q-modal--animado ven-pos-modal" aria-labelledby="ven-pos-titulo">
      <header class="ven-pos-cabecera"><div><h3 id="ven-pos-titulo" class="q-modal__titulo">QENTE · Punto de venta</h3><span class="q-ayuda">Pedido temporal · registro y cobro pendientes de integración</span></div>${boton('Volver a Ventas', 'cerrar-pos', '', 'aria-label="Volver a Ventas conservando el pedido"')}</header>
      <div id="ven-trabajo" class="ven-layout">
        <aside class="ven-categorias-panel" aria-label="Categorías comerciales"><h4>Categorías</h4><div id="ven-categorias" class="ven-categorias" role="group" aria-label="Categorías comerciales"></div></aside>
        <section class="q-panel ven-catalogo" aria-labelledby="ven-catalogo-titulo">
          <div class="ven-barra"><h3 id="ven-catalogo-titulo" class="q-panel__titulo" tabindex="-1">Catálogo comercial</h3>${boton('Ir al pedido', 'ir-pedido', 'q-btn--compacto')}</div>
          <form id="ven-busqueda" class="q-filtros">${campo('buscar', 'Buscar productos', 'search', 'maxlength="150" placeholder="Nombre del producto…"')}<button class="q-btn" type="submit">Buscar</button>${boton('Limpiar', 'limpiar-busqueda')}</form>
          <section id="ven-selector" class="q-panel ven-selector" hidden aria-labelledby="ven-selector-titulo"><div class="ven-barra"><h4 id="ven-selector-titulo" tabindex="-1">Elige una presentación</h4>${boton('Cancelar', 'cerrar-selector', 'q-btn--compacto')}</div><div id="ven-presentaciones"></div></section>
          <div id="ven-catalogo" class="q-contenido"></div>
        </section>
        <aside class="q-panel ven-ticket" aria-labelledby="ven-pedido-titulo">
          <div class="ven-barra"><h3 id="ven-pedido-titulo" class="q-panel__titulo" tabindex="-1">Pedido actual</h3>${boton('Descartar', 'limpiar-pedido', 'q-btn--destructivo q-btn--compacto')}</div>
          <div class="ven-ticket-cuerpo">
          <div class="q-grupo"><div class="q-campo"><label for="ven-modalidad">Modalidad</label><select id="ven-modalidad" class="q-control"><option value="llevar">Para llevar</option><option value="mesa">En mesa</option></select></div>
          <div class="q-campo" id="ven-mesa-campo" hidden><label for="ven-mesa">Identificación de mesa *</label><input id="ven-mesa" class="q-control" maxlength="40" placeholder="Número o identificación"></div></div>
          <div id="ven-lineas" class="ven-lineas"></div>
          <div class="q-campo"><label for="ven-observaciones">Observaciones generales</label><textarea id="ven-observaciones" class="q-control" maxlength="1000" rows="2" placeholder="Indicaciones para la atención"></textarea></div>
          </div><div class="ven-ticket-pie"><div class="ven-total"><span>Total</span><strong id="ven-total" aria-live="polite"></strong></div><p id="ven-pedido-error" class="ven-error" role="alert" hidden></p><div class="q-acciones">${boton('Registrar y cobrar', 'cobrar', 'q-btn--principal', 'id="ven-cobrar" disabled')}${boton('Registrar pedido', 'registrar-pedido', '', 'id="ven-registrar-pedido" disabled')}</div><div id="ven-registro-feedback" role="status"></div><p class="q-ayuda">Ambas acciones son de vista previa. Sin reserva ni descuento de stock.</p></div>
        </aside>
      </div>
      <section id="ven-cobro" hidden aria-labelledby="ven-cobro-titulo">
        <div class="ven-barra"><div><p class="ven-kicker">03 · Revisar cobro</p><h3 id="ven-cobro-titulo" class="q-panel__titulo" tabindex="-1">Cobro del pedido</h3></div>${boton('← Regresar al pedido', 'volver-pedido')}</div>
        <div class="ven-cobro-layout"><section class="q-panel ven-pila"><h4 class="q-panel__titulo">Resumen del pedido</h4><div id="ven-cobro-detalle"></div></section>
          <section class="q-panel ven-pila"><div><span class="q-ayuda">Importe total</span><p id="ven-cobro-total" class="ven-cobro-cifra"></p></div>
          <div><h4 class="q-panel__titulo">Medio de pago</h4><div class="ven-medios" role="group" aria-label="Medio de pago">${medios.map((m, i) => boton(`<span aria-hidden="true">${['S/', 'Y', 'P', '▤'][i]}</span>${m}`, 'medio', '', `data-medio="${m}" aria-pressed="${i === 0}"`)).join('')}</div></div>
          <div id="ven-efectivo" class="ven-pila">${campo('recibido', 'Monto recibido (S/)', 'number', 'min="0" step="0.01" placeholder="0.00" aria-describedby="ven-vuelto"')}<div class="ven-vuelto" id="ven-vuelto" role="status"></div></div>
          <p id="ven-pago-ayuda" class="q-ayuda"></p><div id="ven-cobro-feedback"></div>${boton('Confirmar cobro · sin integración', 'confirmar-cobro', 'q-btn--principal', 'id="ven-confirmar-cobro" disabled')}
          <p class="q-ayuda">No se conecta a Yape, Plin, tarjetas ni Caja. No se genera una venta, comprobante o movimiento financiero.</p></section>
        </div>
      </section>
    </dialog>
    <section id="ven-vista-despacho" class="ven-pila" hidden aria-labelledby="ven-despacho-titulo">
      <div class="ven-barra"><div><h3 id="ven-despacho-titulo" class="q-panel__titulo" tabindex="-1">Pedidos y despacho</h3><p class="q-ayuda">Consulta de pedidos existentes. El borrador del punto de venta no se incorpora a este tablero.</p></div>${boton('Actualizar pedidos', 'actualizar-pedidos')}</div>
      <div id="ven-tablero"></div>
      <div id="ven-despacho-aviso"></div>
    </section>
    <section id="ven-vista-caja" class="ven-pila" hidden aria-labelledby="ven-caja-titulo">
      <div class="ven-barra"><div><h3 id="ven-caja-titulo" class="q-panel__titulo" tabindex="-1">Caja principal</h3><p class="q-ayuda">Una sola caja física · apertura, movimientos y cierre pendientes de integración.</p></div><span class="q-estado q-tono--advertencia">Estado no disponible</span></div>
      <div class="q-panel"><h4 class="q-panel__titulo">Resumen de caja principal</h4><dl class="ven-caja-datos">${['Sesión / responsable', 'Fondo inicial', 'Ingresos', 'Egresos', 'Efectivo esperado'].map((v) => `<div><dt>${v}</dt><dd>—</dd></div>`).join('')}</dl><p class="q-ayuda">No hay sesión financiera consultada. No se asume caja abierta, cerrada ni fondo cero.</p></div>
      <div class="ven-caja-layout"><section class="q-panel ven-pila"><h4 class="q-panel__titulo">Apertura de caja</h4><form id="ven-apertura" class="q-formulario">${campo('apertura-fondo', 'Fondo inicial (S/)', 'number', 'min="0" step="0.01" required')}${campo('apertura-nota', 'Observación de apertura', 'text', 'maxlength="500"')}<button class="q-btn q-btn--principal" type="submit">Revisar apertura · sin registrar</button></form><div id="ven-apertura-feedback"></div></section>
      <section class="q-panel ven-pila"><h4 class="q-panel__titulo">Ingresos por medio de pago</h4><dl class="ven-caja-datos">${medios.map((m) => `<div><dt>${m}</dt><dd>—</dd></div>`).join('')}</dl><p class="q-ayuda">Sin datos financieros. El borrador del POS no se suma al turno.</p></section>
      <section class="q-panel ven-pila"><h4 class="q-panel__titulo">Movimientos de caja</h4><form id="ven-movimiento" class="q-formulario"><div class="q-campo"><label for="ven-mov-tipo">Tipo de movimiento</label><select id="ven-mov-tipo" class="q-control"><option>Ingreso</option><option>Egreso</option></select></div>${campo('mov-monto', 'Importe (S/)', 'number', 'min="0.01" step="0.01" required')}${campo('mov-motivo', 'Motivo', 'text', 'required maxlength="500"')}<button class="q-btn" type="submit">Revisar movimiento · sin registrar</button></form><div id="ven-movimiento-feedback"></div><p class="q-ayuda">El listado real de movimientos se conectará en la integración funcional.</p></section>
      <section class="q-panel ven-pila"><h4 class="q-panel__titulo">Cierre de caja</h4><form id="ven-cierre" class="q-formulario">${campo('esperado', 'Efectivo esperado (S/)', 'text', 'readonly value="No disponible"')}${campo('declarado', 'Efectivo declarado (S/)', 'number', 'min="0" step="0.01" required')}<div class="ven-vuelto"><span>Diferencia</span><strong>—</strong><p class="q-ayuda">No calculable sin efectivo esperado de un turno real.</p></div>${campo('cierre-nota', 'Observaciones del cierre', 'text', 'maxlength="500"')}<button class="q-btn q-btn--principal" type="submit">Revisar cierre · sin registrar</button></form><div id="ven-cierre-feedback"></div></section></div>
      <section class="q-panel ven-pila"><h4 class="q-panel__titulo">Movimientos del turno</h4>${tabla(['Fecha y hora', 'Tipo', 'Concepto', 'Importe', 'Responsable'], '<tr><td colspan="5" class="q-tabla__vacio">Movimientos no disponibles · integración de Caja pendiente.</td></tr>', 'Movimientos de Caja pendientes de integración')}</section>
    </section>
    <section id="ven-vista-historial" class="q-panel ven-pila" hidden aria-labelledby="ven-historial-titulo">
      <div><h3 id="ven-historial-titulo" class="q-panel__titulo" tabindex="-1">Historial de ventas</h3><p class="q-ayuda">Ventas y cobros confirmados · integración funcional pendiente. Los pedidos legados no se consideran ventas cobradas.</p></div>
      <form id="ven-historial-filtros" class="q-filtros">${campo('h-q', 'Código o referencia', 'search', 'maxlength="150"')} ${campo('h-desde', 'Desde', 'date')}${campo('h-hasta', 'Hasta', 'date')}
      <div class="q-campo"><label for="ven-h-medio">Medio de pago</label><select id="ven-h-medio" class="q-control"><option value="">Todos</option>${medios.map((m) => `<option>${m}</option>`).join('')}</select></div>
       <div class="q-campo"><label for="ven-h-estado">Estado del pedido</label><select id="ven-h-estado" class="q-control"><option value="">Todos</option>${estados.map(([, label]) => `<option>${label}</option>`).join('')}</select></div><div class="q-campo"><label for="ven-h-pago">Estado del pago</label><select id="ven-h-pago" class="q-control"><option value="">Todos</option><option>Pendiente de pago</option><option>Pago registrado</option></select></div><button class="q-btn q-btn--principal" type="submit">Filtrar</button>${boton('Limpiar filtros', 'limpiar-historial')}</form>
       ${tabla(['Código', 'Fecha y hora', 'Modalidad / mesa', 'Productos y cantidades', 'Importe', 'Método de pago', 'Estado del pedido', 'Estado del pago', 'Responsable', 'Consulta'], '<tr><td colspan="10" class="q-tabla__vacio">Historial no conectado. No se muestran ventas de ejemplo.</td></tr>', 'Historial de ventas')}
      <div id="ven-historial-feedback"></div><footer class="q-paginacion"><span class="q-contador">Registros no disponibles · 10 por página</span><nav class="q-acciones" aria-label="Paginación de ventas"><button type="button" class="q-btn" disabled>Anterior</button><span>— / —</span><button type="button" class="q-btn" disabled>Siguiente</button></nav></footer>
       <details class="q-panel"><summary>Consultar detalle · estructura pendiente de integración</summary><p class="q-ayuda">Plantilla sin venta asociada, no es un comprobante.</p><dl class="q-detalle ven-caja-datos">${['Código', 'Fecha y hora', 'Modalidad / mesa', 'Medio de pago', 'Responsable', 'Importe', 'Estado del pedido', 'Estado del pago'].map((v) => `<div><dt>${v}</dt><dd>—</dd></div>`).join('')}</dl><p class="q-ayuda">Productos, presentaciones, cantidades y observaciones se mostrarán desde la venta real.</p></details>
    </section>`;
  pendiente('despacho-aviso', 'Consulta · acciones pendientes de integración', 'Estado del pedido y del pago son independientes. Los campos históricos no registrados no se infieren desde el catálogo actual.');
  historialPendiente();
  raiz.addEventListener('click', actuar);
  raiz.addEventListener('submit', enviarFormulario);
  $('buscar').addEventListener('input', () => {
    clearTimeout(timerBusqueda); solicitudes.get('catalogo')?.abort(); pagina = 1;
    cerrarSeleccion(); $('catalogo').inert = true;
    timerBusqueda = setTimeout(cargarCatalogo, 300);
  });
  $('modalidad').addEventListener('change', () => {
    $('mesa-campo').hidden = $('modalidad').value !== 'mesa';
    $('mesa').required = $('modalidad').value === 'mesa';
    $('pedido-error').hidden = true;
  });
  $('mesa').addEventListener('input', () => { $('pedido-error').hidden = true; });
  $('lineas').addEventListener('input', (ev) => {
    const l = lineas.find((l) => l.id === Number(ev.target.dataset.linea)); if (!l) return;
    if (ev.target.dataset.campo === 'cantidad') {
      l.cantidad = ev.target.value;
      const n = Number(l.cantidad), valido = Number.isSafeInteger(n) && n >= 1 && n <= 9999;
      ev.target.setAttribute('aria-invalid', String(!valido));
      $(`subtotal-${l.id}`).textContent = valido ? dinero(n * l.precio) : 'Revisar cantidad';
      renderTotal();
    } else l.observacion = ev.target.value;
  });
  $('recibido').addEventListener('input', () => { $('cobro-feedback').replaceChildren(); renderPago(); });
  $('presentaciones').addEventListener('input', (ev) => { if (ev.target.id === 'ven-selector-cantidad') renderSubtotalSeleccion(); });
  $('pos-modal').addEventListener('cancel', (ev) => { ev.preventDefault(); cerrarPOS(); });
  $('pos-modal').addEventListener('close', () => { (focoPOS?.isConnected ? focoPOS : $('abrir-pos')).focus(); });
  document.addEventListener('qente:pedido-actualizado', cargarTablero);
  window.addEventListener('beforeunload', (ev) => { if (hayCambios()) { ev.preventDefault(); ev.returnValue = ''; } });
  sumarioInicial = huella(); renderPedido();
}

async function leer(clave, id, consultar, pintar, tipo = 'listado') {
  solicitudes.get(clave)?.abort();
  const controller = new AbortController(); solicitudes.set(clave, controller);
  const fin = iniciarCarga($(id), { tipo, filas: 4 });
  try {
    const d = await consultar(controller.signal);
    if (controller.signal.aborted) return;
    fin(); pintar(d);
  } catch (error) {
    if (!controller.signal.aborted) {
      fin(); $(id).replaceChildren(crearEstado('conexion', { mensaje: error.message,
        accion: () => leer(clave, id, consultar, pintar, tipo), textoAccion: 'Reintentar consulta' }));
    }
  } finally { fin(); if (solicitudes.get(clave) === controller) solicitudes.delete(clave); }
}
function cargarCategorias() {
  leer('categorias', 'categorias', () => apiCategorias('productos').listar(), (d) => {
    $('categorias').innerHTML = boton('▦ Todos', 'categoria', '', `data-id="" aria-pressed="${!categoria}"`) +
      d.filter((c) => c.estado).map((c) => boton(e(c.nombre), 'categoria', '', `data-id="${c.id}" aria-pressed="${categoria === String(c.id)}"`)).join('');
  });
}
function imagen(v) {
  if (!v) return '';
  try { const u = new URL(v, location.origin); return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password ? u.href : ''; }
  catch { return ''; }
}
function tipoProducto(p) {
  return p.tipo === 'preparado' ? '<span class="q-estado q-tono--advertencia">◷ Requiere preparación</span>'
    : p.tipo === 'directo' ? '<span class="q-estado q-tono--info">↗ Entrega directa</span>'
      : '<span class="q-estado q-tono--neutral">Tipo no clasificado</span>';
}
function cargarCatalogo() {
  const params = { q: $('buscar').value.trim(), estado: '1', pagina, limite: 12 };
  if (categoria) params.categoria_id = categoria;
  $('catalogo').inert = false;
  leer('catalogo', 'catalogo', (signal) => apiAdmin.listarProductos(params, signal), (d) => {
    pagina = d.pagina; productos = d.datos;
    $('catalogo').innerHTML = `<div class="ven-productos">${productos.map((p) => {
      const url = imagen(p.imagen), habilitado = p.disponible && p.categoria_estado && p.presentaciones_activas > 0;
      return `<article class="ven-producto"><div class="ven-foto"><span class="ven-fallback"><svg class="q-icono" aria-hidden="true"><use href="#icon-productos"></use></svg><small>QENTE · Sin imagen</small></span>${url ? `<img src="${e(url)}" alt="${e(p.nombre)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}</div><div class="ven-producto-cuerpo"><h4>${e(p.nombre)}</h4><div class="ven-tipo">${tipoProducto(p)}</div><strong class="ven-precio">${p.minimo_centimos === null ? 'Sin precio activo' : `${p.presentaciones_activas > 1 ? 'Desde ' : ''}${dinero(p.minimo_centimos)}`}</strong><p class="q-ayuda">${p.presentaciones_activas} ${p.presentaciones_activas === 1 ? 'presentación activa' : 'presentaciones activas'}</p>${!p.disponible || !p.categoria_estado ? '<span class="q-estado q-tono--neutral">No disponible en catálogo</span>' : ''}${boton(p.presentaciones_activas > 1 ? 'Elegir presentación' : '+ Agregar', 'agregar', 'q-btn--principal', `data-id="${p.id}" ${habilitado ? '' : 'disabled'} aria-label="${e(`${p.presentaciones_activas > 1 ? 'Elegir presentación de' : 'Agregar'} ${p.nombre}`)}"`)}</div></article>`;
    }).join('')}</div><footer class="q-paginacion"><span class="q-contador">${d.total} productos · página ${d.pagina} de ${d.paginas}</span><div class="q-acciones">${boton('Anterior', 'catalogo-anterior', '', d.pagina <= 1 ? 'disabled' : '')}${boton('Siguiente', 'catalogo-siguiente', '', d.pagina >= d.paginas ? 'disabled' : '')}</div></footer>`;
    $('catalogo').querySelectorAll('img').forEach((img) => {
      const fallback = img.previousElementSibling;
      fallback?.setAttribute('aria-hidden', 'true');
      const fallo = () => { fallback?.removeAttribute('aria-hidden'); img.remove(); };
      img.addEventListener('error', fallo, { once: true });
      if (img.complete && !img.naturalWidth) fallo();
    });
    if (!productos.length) $('catalogo').prepend(crearEstado(categoria || params.q ? 'sin-coincidencias' : 'vacio', {
      mensaje: 'No hay productos que mostrar. Cambia la categoría o limpia la búsqueda.',
    }));
  }, 'catalogo');
}
async function seleccionarProducto(id, b) {
  if (accionPendiente) return;
  accionPendiente = true; const fin = ocuparBoton(b, 'Consultando…');
  const version = ++versionSeleccion;
  try {
    const [p, d] = await Promise.all([apiAdmin.obtenerProducto(id), apiPresentaciones.listar(id)]);
    if (version !== versionSeleccion) return;
    if (!p.estado || !p.disponible || !p.categoria_estado || !d.producto.estado) throw new Error('El producto ya no está disponible comercialmente. Actualiza el catálogo.');
    const activas = d.datos.filter((v) => v.estado === 1 && Number.isSafeInteger(v.precio_centimos) && v.precio_centimos >= 0);
    if (!activas.length) throw new Error('No hay presentaciones activas con precio válido.');
    seleccion = { producto: p, presentaciones: activas, elegida: activas[0].id };
      $('selector').hidden = false;
      $('selector-titulo').textContent = p.nombre;
      const url = imagen(p.imagen);
      $('presentaciones').innerHTML = `<div class="ven-seleccion-layout">${url ? `<img class="ven-seleccion-foto" src="${e(url)}" alt="${e(p.nombre)}" referrerpolicy="no-referrer">` : ''}<div><div class="ven-presentaciones" role="group" aria-label="Presentación">${activas.map((v) => boton(`<strong>${e(v.nombre)}</strong><span>${v.cantidad} ${e(v.abreviatura)}</span><strong class="ven-precio">${dinero(v.precio_centimos)}</strong>`, 'presentacion', 'ven-presentacion', `data-id="${v.id}" aria-pressed="${v.id === seleccion.elegida}"`)).join('')}</div><div class="ven-barra ven-seleccion-acciones"><div class="ven-cantidad">${boton('−', 'seleccion-menos', 'q-btn--compacto', 'aria-label="Reducir cantidad seleccionada"')}${campo('selector-cantidad', 'Cantidad', 'number', 'min="1" max="9999" step="1" value="1"')}${boton('+', 'seleccion-mas', 'q-btn--compacto', 'aria-label="Aumentar cantidad seleccionada"')}</div><strong id="ven-selector-subtotal" aria-live="polite"></strong></div>${boton('Agregar al pedido', 'incorporar', 'q-btn--principal', 'id="ven-incorporar"')}<p class="q-ayuda">Precio comercial real. No se verifica stock físico.</p></div></div>`;
      $('presentaciones').querySelector('img')?.addEventListener('error', (ev) => ev.target.remove(), { once: true });
      renderSubtotalSeleccion();
      $('selector').scrollIntoView({ block: 'nearest' });
      $('selector-titulo').focus();
  } catch (error) {
    if (version !== versionSeleccion) return;
    seleccion = null;
    $('selector').hidden = false;
    $('selector-titulo').textContent = 'No se pudo incorporar el producto';
    $('presentaciones').replaceChildren(crearEstado('error', { mensaje: error.message }));
  } finally { fin(); accionPendiente = false; }
}
function cerrarSeleccion() {
  versionSeleccion++; seleccion = null; $('selector').hidden = true;
}
function renderSubtotalSeleccion() {
  const v = seleccion?.presentaciones.find((v) => v.id === seleccion.elegida), n = Number($('selector-cantidad')?.value);
  const valido = v && Number.isSafeInteger(n) && n >= 1 && n <= 9999 && Number.isSafeInteger(n * v.precio_centimos);
  $('selector-subtotal').textContent = valido ? `Subtotal: ${dinero(n * v.precio_centimos)}` : 'Revisa la cantidad';
  $('incorporar').disabled = !valido;
}
function incorporar(v) {
  if (!seleccion) return;
  const p = seleccion.producto, previa = lineas.find((l) => l.id === v.id);
  const cambioPrecio = previa && previa.precio !== v.precio_centimos;
  const cantidad = Number($('selector-cantidad').value);
  if (!Number.isSafeInteger(cantidad) || cantidad < 1 || cantidad > 9999) return;
  const n = (previa ? Number(previa.cantidad) : 0) + cantidad;
  if (!Number.isSafeInteger(n) || n > 9999) { toast('Revisa la cantidad de esa presentación (máximo visual 9999).', 'advertencia'); return; }
  if (previa) { previa.cantidad = String(n); previa.precio = v.precio_centimos; }
  else lineas.push({ id: v.id, productoId: p.id, nombre: p.nombre, presentacion: v.nombre,
    tipo: p.tipo, precio: v.precio_centimos, cantidad: String(cantidad), observacion: '' });
  cerrarSeleccion(); renderPedido();
  toast(cambioPrecio ? 'Presentación agregada; su precio comercial se actualizó con la consulta actual.' : 'Presentación agregada al pedido temporal.', 'info');
}
function renderTotal() {
  const t = total(); $('total').textContent = dinero(t);
  $('cobrar').disabled = !lineas.length || t === null;
  $('registrar-pedido').disabled = !lineas.length || t === null;
  $('registro-feedback').replaceChildren();
}
function renderPedido() {
  $('lineas').innerHTML = lineas.map((l) => `<article class="ven-linea"><div class="ven-barra"><div><h4>${e(l.nombre)}</h4><p class="q-ayuda">${e(l.presentacion)} · ${dinero(l.precio)} c/u</p></div>${boton('×', 'retirar', 'q-btn--destructivo q-btn--compacto', `data-id="${l.id}" aria-label="Retirar ${e(l.nombre)} ${e(l.presentacion)}"`)}</div><div class="ven-barra"><div class="ven-cantidad">${boton('−', 'menos', 'q-btn--compacto', `data-id="${l.id}" aria-label="Restar una unidad de ${e(l.nombre)}"`)}<label class="q-campo"><span class="ven-sr">Cantidad de ${e(l.nombre)}</span><input id="ven-n-${l.id}" class="q-control" type="number" min="1" max="9999" step="1" value="${e(l.cantidad)}" data-linea="${l.id}" data-campo="cantidad"></label>${boton('+', 'mas', 'q-btn--compacto', `data-id="${l.id}" aria-label="Sumar una unidad de ${e(l.nombre)}"`)}</div><strong id="ven-subtotal-${l.id}">${Number.isSafeInteger(Number(l.cantidad)) && Number(l.cantidad) > 0 ? dinero(Number(l.cantidad) * l.precio) : 'Revisar cantidad'}</strong></div><label class="q-campo"><span class="ven-sr">Observación de ${e(l.nombre)}</span><textarea class="q-control" rows="1" maxlength="500" data-linea="${l.id}" data-campo="observacion" placeholder="Observaciones">${e(l.observacion)}</textarea></label></article>`).join('');
  if (!lineas.length) $('lineas').append(crearEstado('vacio', { titulo: 'Comienza por algo rico', mensaje: 'Elige un producto de la carta. Tu pedido se conservará al buscar o cambiar de categoría.' }));
  renderTotal();
}
function validarPedido() {
  if (!lineas.length || total() === null) return false;
  if ($('modalidad').value === 'mesa' && !$('mesa').value.trim()) {
    $('pedido-error').textContent = 'Identifica la mesa antes de continuar.'; $('pedido-error').hidden = false; $('mesa').focus(); return false;
  }
  return true;
}
function continuarCobro() {
  if (!validarPedido()) return;
  cerrarSeleccion();
  $('trabajo').hidden = true; $('cobro').hidden = false; $('cobro-feedback').replaceChildren();
  $('cobro-total').textContent = dinero(total());
  $('cobro-detalle').innerHTML = `<p class="q-ayuda">Borrador sin registrar · ${$('modalidad').value === 'mesa' ? `Mesa ${e($('mesa').value)}` : 'Para llevar'}</p>` +
    tabla(['Producto / presentación', 'Cantidad', 'Unitario', 'Subtotal'], lineas.map((l) => `<tr><td><strong>${e(l.nombre)}</strong><br>${e(l.presentacion)}<p class="ven-notas">${e(l.observacion)}</p></td><td>${e(l.cantidad)}</td><td>${dinero(l.precio)}</td><td>${dinero(l.precio * Number(l.cantidad))}</td></tr>`).join(''), 'Resumen del pedido temporal') +
    `<p class="ven-notas">${e($('observaciones').value || 'Sin observaciones generales.')}</p>`;
  renderPago(); $('cobro-titulo').focus();
}
function centimos(v) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(v)) return null;
  const [a, b = ''] = v.split('.'), n = Number(a) * 100 + Number(b.padEnd(2, '0'));
  return Number.isSafeInteger(n) ? n : null;
}
function renderPago() {
  const t = total(), recibido = centimos($('recibido').value);
  $('efectivo').hidden = medio !== 'Efectivo';
  $('pago-ayuda').textContent = medio === 'Efectivo' ? 'Cálculo temporal de vuelto, sin ingreso a Caja.' : `${medio}: selección visual. No se valida ni procesa ningún pago externo.`;
  const suficiente = recibido !== null && t !== null && recibido >= t;
  $('vuelto').innerHTML = recibido === null ? '<span>Vuelto</span><strong>Por calcular</strong><p class="q-ayuda">Indica un monto válido con máximo dos decimales.</p>'
    : suficiente ? `<span>Vuelto estimado</span><strong>${dinero(recibido - t)}</strong>`
      : `<span class="ven-error">Efectivo insuficiente</span><strong>Faltan ${dinero(t === null ? null : t - recibido)}</strong>`;
  $('confirmar-cobro').disabled = !lineas.length || t === null || (medio === 'Efectivo' && !suficiente);
}
function fechaPedido(v) {
  if (!v) return null;
  const s = String(v), normal = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(s) ? s.replace(' ', 'T') + 'Z' : s;
  const d = new Date(normal); return Number.isFinite(d.getTime()) ? d : null;
}
function modalidadPedido(p) {
  return p.tipo === 'recoger' ? 'Para recoger' : p.tipo === 'delivery' ? 'Delivery' : p.tipo === 'mesa' ? `Mesa ${p.mesa ? e(p.mesa) : 'no registrada'}` : e(p.tipo || 'Modalidad no registrada');
}
function cargarTablero() {
  if (!montado) return;
  leer('pedidos', 'tablero', () => apiAdmin.pedidos(), (pedidos) => {
    pedidosConsultados = pedidos;
    const estadoVisual = (p) => ['pendiente', 'preparando', 'listo'].includes(p.estado) ? 'pendiente' : p.estado;
    $('tablero').innerHTML = `<div class="ven-tablero">${estados.map(([id, label, tono]) => {
      const lista = pedidos.filter((p) => estadoVisual(p) === id);
      return `<section class="ven-columna q-tono--${tono}" aria-label="${label}"><h4>${label}<span class="q-estado">${lista.length}</span></h4>${lista.map((p) => {
        const d = fechaPedido(p.creado_en);
        return `<article class="ven-pedido"><div><strong>${e(p.codigo || `Pedido #${p.id}`)}</strong><p class="q-ayuda">${modalidadPedido(p)} · ${e(p.cliente)}</p><small class="q-ayuda">${d ? e(d.toLocaleString('es-PE')) : 'Fecha no disponible'}</small></div><ul>${(p.items || []).map((i) => `<li><strong>${e(i.cantidad)} ×</strong> ${e(i.nombre)}<small class="q-ayuda"> · ${e(i.presentacion || 'Presentación no registrada')}</small>${i.observaciones ? `<p class="ven-notas">${e(i.observaciones)}</p>` : ''}</li>`).join('')}</ul><strong>${Number.isFinite(p.total) ? formatoMoneda.format(p.total) : 'Importe no disponible'}</strong><span class="q-estado q-tono--${tono}">${label}</span><span class="q-ayuda">Pago: ${e(p.estado_pago || 'No registrado en el contrato histórico')}</span>${['preparando', 'listo'].includes(p.estado) ? '<small class="q-ayuda">Pendiente de entrega; estado histórico conservado sin cambios.</small>' : ''}${p.notas ? `<p class="ven-notas">${e(p.notas)}</p>` : ''}<div class="q-acciones">${id === 'pendiente' ? boton('Confirmar entrega · pendiente', 'pedido-accion', 'q-btn--compacto', `data-id="${p.id}" data-operacion="entrega"`) : ''}${id !== 'cancelado' ? boton('Cobrar pedido · pendiente', 'pedido-accion', 'q-btn--compacto', `data-id="${p.id}" data-operacion="cobro"`) : ''}${id === 'pendiente' ? boton('Cancelar pedido · pendiente', 'pedido-accion', 'q-btn--compacto q-btn--destructivo', `data-id="${p.id}" data-operacion="cancelacion"`) : ''}${boton('Consultar', 'pedido-accion', 'q-btn--compacto', `data-id="${p.id}" data-operacion="consulta"`)}</div></article>`;
      }).join('') || '<p class="q-ayuda">Sin pedidos en este estado.</p>'}</section>`;
    }).join('')}</div><p class="q-ayuda">${pedidos.filter((p) => !estados.some(([id]) => id === estadoVisual(p))).length} pedidos con otros estados históricos fuera del tablero. No se transforman registros. Cobro, entrega y cancelación nuevos pendientes de integración.</p>`;
  }, 'tabla');
}
function historialPendiente(filtrado = false) {
  pendiente('historial-feedback', filtrado ? 'Filtros preparados · consulta pendiente' : 'Historial pendiente de integración',
    'No existe una consulta de ventas cobradas. No es posible afirmar ausencia de ventas ni asignar pagos, responsables o estados a registros de ejemplo.');
}
function abrirApartado(v) {
  raiz.querySelectorAll('[data-vista]').forEach((n) => n.setAttribute('aria-pressed', String(n.dataset.vista === v)));
  for (const id of ['pos', 'despacho', 'caja', 'historial']) $(`vista-${id}`).hidden = id !== v;
  if (v === 'despacho') cargarTablero();
  (v === 'pos' ? $('abrir-pos') : $(`${v}-titulo`))?.focus();
}
function abrirPOS(b) {
  focoPOS = b; if (!$('pos-modal').open) $('pos-modal').showModal();
  ($('cobro').hidden ? $('buscar') : $('cobro-titulo')).focus();
}
function cerrarPOS() {
  cerrarSeleccion(); $('pos-modal').close(); // Volver conserva el pedido; Descartar pide confirmación.
}
function enviarFormulario(ev) {
  const id = ev.target.id;
  if (!['ven-busqueda', 'ven-apertura', 'ven-movimiento', 'ven-cierre', 'ven-historial-filtros'].includes(id)) return;
  ev.preventDefault();
  if (id === 'ven-busqueda') { clearTimeout(timerBusqueda); pagina = 1; cargarCatalogo(); }
  if (id === 'ven-historial-filtros') {
    if ($('h-desde').value && $('h-hasta').value && $('h-desde').value > $('h-hasta').value) {
      $('historial-feedback').replaceChildren(crearEstado('validacion', { mensaje: 'La fecha final debe ser igual o posterior a la inicial.' })); return;
    }
    historialPendiente(true);
  }
  for (const [form, destino, label] of [['ven-apertura', 'apertura-feedback', 'Apertura'], ['ven-movimiento', 'movimiento-feedback', 'Movimiento'], ['ven-cierre', 'cierre-feedback', 'Cierre']]) {
    if (id === form) pendiente(destino, `${label} no registrado`, 'Esta revisión es temporal. No se guardó un turno ni un movimiento financiero. Los datos permanecen para continuar la revisión.');
  }
}
function actuar(ev) {
  const b = ev.target.closest('[data-ven]'); if (!b) return;
  const a = b.dataset.ven;
  if (a === 'abrir-pos') abrirPOS(b);
  if (a === 'cerrar-pos') cerrarPOS();
  if (a === 'apartado') {
    abrirApartado(b.dataset.vista);
  }
  if (a === 'categoria') {
    clearTimeout(timerBusqueda); cerrarSeleccion();
    categoria = b.dataset.id; pagina = 1;
    $('categorias').querySelectorAll('button[data-id]').forEach((n) => n.setAttribute('aria-pressed', String(n.dataset.id === categoria)));
    cargarCatalogo();
  }
  if (a === 'limpiar-busqueda') { clearTimeout(timerBusqueda); cerrarSeleccion(); $('buscar').value = ''; categoria = ''; pagina = 1; cargarCategorias(); cargarCatalogo(); }
  if (a === 'catalogo-anterior' || a === 'catalogo-siguiente') { cerrarSeleccion(); pagina += a.endsWith('anterior') ? -1 : 1; cargarCatalogo(); }
  if (a === 'agregar') seleccionarProducto(Number(b.dataset.id), b);
  if (a === 'presentacion' && seleccion) {
    seleccion.elegida = Number(b.dataset.id);
    $('presentaciones').querySelectorAll('[data-ven="presentacion"]').forEach((n) => n.setAttribute('aria-pressed', String(Number(n.dataset.id) === seleccion.elegida)));
    renderSubtotalSeleccion();
  }
  if (a === 'seleccion-mas' || a === 'seleccion-menos') {
    const n = Number($('selector-cantidad').value) + (a === 'seleccion-mas' ? 1 : -1);
    if (Number.isSafeInteger(n) && n >= 1 && n <= 9999) $('selector-cantidad').value = n;
    renderSubtotalSeleccion();
  }
  if (a === 'incorporar') { const v = seleccion?.presentaciones.find((v) => v.id === seleccion.elegida); if (v) incorporar(v); }
  if (a === 'cerrar-selector') cerrarSeleccion();
  if (['retirar', 'mas', 'menos'].includes(a)) {
    const i = lineas.findIndex((l) => l.id === Number(b.dataset.id)); if (i < 0) return;
    if (a === 'retirar') lineas.splice(i, 1);
    else {
      const n = Number(lineas[i].cantidad) + (a === 'mas' ? 1 : -1);
      if (!Number.isSafeInteger(n) || n < 1 || n > 9999) return;
      lineas[i].cantidad = String(n);
    }
    renderPedido(); (a === 'retirar' ? $('pedido-titulo') : $(`n-${b.dataset.id}`))?.focus();
  }
  if (a === 'limpiar-pedido' && (huella() === sumarioInicial || confirm('¿Descartar el pedido temporal y sus observaciones?'))) {
    lineas = []; $('modalidad').value = 'llevar'; $('mesa').value = ''; $('mesa-campo').hidden = true; $('mesa').required = false;
    $('observaciones').value = ''; $('recibido').value = ''; $('pedido-error').hidden = true; renderPedido();
  }
  if (a === 'ir-pedido') { $('pedido-titulo').scrollIntoView({ block: 'start' }); $('pedido-titulo').focus({ preventScroll: true }); }
  if (a === 'cobrar') continuarCobro();
  if (a === 'registrar-pedido' && validarPedido()) pendiente('registro-feedback', 'Pedido no registrado',
    'Registro sin cobro pendiente de integración. Se conserva el mismo pedido temporal, sin código, pago ni consumo de inventario.');
  if (a === 'volver-pedido') { $('cobro').hidden = true; $('trabajo').hidden = false; $('pedido-titulo').focus(); }
  if (a === 'medio') {
    medio = b.dataset.medio; $('cobro-feedback').replaceChildren();
    $('cobro').querySelectorAll('[data-medio]').forEach((n) => n.setAttribute('aria-pressed', String(n.dataset.medio === medio)));
    renderPago();
  }
  if (a === 'confirmar-cobro') {
    pendiente('cobro-feedback', 'Cobro no registrado', 'La confirmación es solo de diseño. No se procesó ningún pago ni se creó una venta; tu pedido se conserva.');
    toast('Cobro pendiente de integración. No se guardaron operaciones.', 'advertencia');
  }
  if (a === 'actualizar-pedidos') cargarTablero();
  if (a === 'pedido-accion') {
    const p = pedidosConsultados.find((p) => p.id === Number(b.dataset.id)), fecha = fechaPedido(p?.creado_en);
    if (b.dataset.operacion === 'consulta') {
      if (p) $('despacho-aviso').replaceChildren(crearEstado('disponible', { titulo: `Pedido #${p.id} · datos existentes`,
        mensaje: `${p.cliente}\n${fecha ? fecha.toLocaleString('es-PE') : 'Fecha no disponible'}\nImporte histórico del pedido: ${formatoMoneda.format(p.total)}. No acredita un cobro.\n${p.notas || 'Sin observaciones generales.'}` }));
    } else pendiente('despacho-aviso', `Pedido #${b.dataset.id} · ${e(b.dataset.operacion)} pendiente de integración`,
      'No se cambió el pedido ni el pago. No se registraron movimientos financieros o de inventario.');
    $('despacho-aviso').scrollIntoView({ block: 'nearest' });
  }
  if (a === 'limpiar-historial') { $('historial-filtros').reset(); historialPendiente(); }
}
export function cargarVentas(cargarPedidosExistentes, apartado = null) {
  if (!montado) { montar(); montado = true; cargarCategorias(); }
  cargarCatalogo();
  if (apartado) abrirApartado(apartado);
  else if (!$('vista-despacho').hidden) cargarTablero();
}
