// QENTE-009-B. El servidor valida precios, composición, reservas y entrega.
import { apiAdmin, apiCategorias, apiPresentaciones, apiVentas, apiCaja } from './api.js?v=qente-009-c';
import { crearCaja } from './caja.js?v=qente-ui-final-01';
import { escapar, formatoMoneda, toast } from './util.js?v=qente-ui-final-01';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-final-01';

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
let etapa = 1, paginaPedidos = 1, pedidoCobro = null;
let escritura = false, intentoRegistro = null, listadoPedidos = null;
let cajaUI;
let paginaHistorial=1, pedidosHistorial=[], filtrosHistorial={};
const clavesEntrega = new Map();
const almacenIntento = 'qente-pos-registro-pendiente';
try { intentoRegistro = JSON.parse(sessionStorage.getItem(almacenIntento) || 'null'); } catch { /* Sin almacenamiento disponible. */ }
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
  return escritura || intentoRegistro || cajaUI?.hayCambios() || (sumarioInicial && huella() !== sumarioInicial) ||
    ['apertura-fondo', 'apertura-nota', 'mov-monto', 'mov-motivo', 'declarado', 'cierre-nota'].some((id) => $(id)?.value.trim());
}
function montar() {
  document.getElementById('ventas-app').innerHTML = `
    <header class="q-encabezado"><div><p class="ven-kicker">Atención comercial · QENTE</p><h2 class="q-encabezado__titulo">Ventas</h2><p class="q-encabezado__descripcion">Pedidos, atención y caja principal.</p></div>${boton('Punto de venta', 'abrir-pos', 'q-btn--principal', 'id="ven-abrir-pos"')}</header>
    <nav class="ven-tabs" aria-label="Apartados de Ventas">${[['despacho', 'Pedidos actuales'], ['historial', 'Historial'], ['caja', 'Caja']].map(([id, label]) => boton(label, 'apartado', '', `data-vista="${id}" aria-pressed="${id === 'despacho'}" aria-controls="ven-vista-${id}"`)).join('')}</nav>
    <dialog id="ven-pos-modal" class="q-ui q-modal q-modal--animado ven-pos-modal" aria-labelledby="ven-pos-titulo">
      <header class="ven-pos-cabecera"><div><h3 id="ven-pos-titulo" class="q-modal__titulo">QENTE · Punto de venta</h3><span class="q-ayuda">Registro persistente · reserva al registrar · consumo al entregar</span></div>${boton('Volver a Ventas', 'cerrar-pos', '', 'aria-label="Volver a Ventas conservando el pedido"')}</header>
      <nav class="ven-pasos" aria-label="Etapas del POS"><ol>${['Pedido', 'Confirmación', 'Registro'].map((t, i) => `<li>${boton(`<span class="ven-paso-numero" aria-hidden="true">${i + 1}</span>${t}`, 'etapa', '', `data-etapa="${i + 1}" aria-controls="ven-${i === 0 ? 'trabajo' : i === 1 ? 'confirmacion' : 'registro'}"`)}</li>`).join('')}</ol></nav>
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
           <div id="ven-lineas" class="ven-lineas"></div>
            </div><div class="ven-ticket-pie"><div class="ven-total"><span>Total</span><strong id="ven-total" aria-live="polite"></strong></div>${boton('Revisar pedido →', 'etapa', 'q-btn--principal', 'id="ven-continuar" data-etapa="2" disabled')}<p class="q-ayuda">El borrador no reserva stock. Se verifica al registrar.</p></div>
        </aside>
      </div>
      <section id="ven-confirmacion" class="ven-etapa" hidden aria-labelledby="ven-confirmacion-titulo">
        <h3 id="ven-confirmacion-titulo" class="q-panel__titulo" tabindex="-1">Confirmación del pedido</h3>
        <div id="ven-confirmacion-detalle"></div>
        <div class="ven-atencion"><div class="q-campo"><label for="ven-modalidad">Modalidad</label><select id="ven-modalidad" class="q-control"><option value="llevar">Para llevar</option><option value="mesa">En mesa</option></select></div>
        <div class="q-campo" id="ven-mesa-campo" hidden><label for="ven-mesa">Identificación de mesa *</label><input id="ven-mesa" class="q-control" maxlength="40" placeholder="Número o identificación"></div></div>
        <label class="q-campo"><span>Observaciones generales</span><textarea id="ven-observaciones" class="q-control" maxlength="1000" rows="2" placeholder="Indicaciones para la atención"></textarea></label>
        <div id="ven-complementos-prevision"></div><p id="ven-pedido-error" class="ven-error" role="alert" hidden></p>
        <footer class="ven-etapa-pie">${boton('← Pedido', 'etapa', '', 'data-etapa="1"')}${boton('Continuar a registro →', 'etapa', 'q-btn--principal', 'data-etapa="3"')}</footer>
      </section>
      <section id="ven-registro" class="ven-etapa" hidden aria-labelledby="ven-registro-titulo"><h3 id="ven-registro-titulo" class="q-panel__titulo" tabindex="-1">Registro</h3><div id="ven-registro-resumen"></div><p class="q-ayuda">El servidor valida el precio definitivo y reserva la composición completa. Un error conserva el borrador.</p><div class="q-acciones">${boton('Registrar pedido sin cobro', 'registrar-pedido', 'q-btn--principal', 'id="ven-registrar-pedido" disabled')}${boton('Registrar y cobrar · integración de Caja pendiente', 'cobrar', '', 'id="ven-cobrar" disabled')}</div><div id="ven-registro-feedback" role="status"></div>
        <details class="q-panel"><summary>Plantilla de comprobante interno</summary><div class="ven-comprobante"><strong>☕ QENTE</strong><p>Comprobante interno sin validez tributaria · PLANTILLA NO EMITIDA</p><dl class="q-detalle">${['Código de operación', 'Fecha y hora confirmadas', 'Responsable', 'Método de pago'].map((v) => `<div><dt>${v}</dt><dd>Pendiente de operación confirmada</dd></div>`).join('')}</dl>${tabla(['Producto / presentación', 'Cantidad', 'Precio unitario', 'Subtotal'], '<tr><td colspan="4">Pendiente de venta confirmada</td></tr>', 'Plantilla de comprobante interno')}<p>Importe total: pendiente de confirmación</p></div><div class="q-acciones"><button class="q-btn" type="button" disabled>Descargar PDF · pendiente</button><button class="q-btn" type="button" disabled>Imprimir · pendiente</button></div></details>
        <footer class="ven-etapa-pie">${boton('← Confirmación', 'etapa', '', 'data-etapa="2"')}</footer></section>
      <section id="ven-cobro" hidden aria-labelledby="ven-cobro-titulo">
        <div class="ven-barra"><div><p class="ven-kicker">03 · Revisar cobro</p><h3 id="ven-cobro-titulo" class="q-panel__titulo" tabindex="-1">Cobro del pedido</h3></div>${boton('← Regresar al pedido', 'volver-pedido')}</div>
        <div class="ven-cobro-layout"><section class="q-panel ven-pila"><h4 class="q-panel__titulo">Resumen del pedido</h4><div id="ven-cobro-detalle"></div></section>
          <section class="q-panel ven-pila"><div><span class="q-ayuda">Importe total</span><p id="ven-cobro-total" class="ven-cobro-cifra"></p></div>
          <div><h4 class="q-panel__titulo">Medio de pago</h4><div class="ven-medios" role="group" aria-label="Medio de pago">${medios.map((m, i) => boton(`<span aria-hidden="true">${['S/', 'Y', 'P', '▤'][i]}</span>${m}`, 'medio', '', `data-medio="${m}" aria-pressed="${i === 0}"`)).join('')}</div></div>
          <div id="ven-efectivo" class="ven-pila">${campo('recibido', 'Monto recibido (S/)', 'number', 'min="0" step="0.01" placeholder="0.00" aria-describedby="ven-vuelto"')}<div class="ven-vuelto" id="ven-vuelto" role="status"></div></div>
          <p id="ven-pago-ayuda" class="q-ayuda"></p><div id="ven-cobro-feedback"></div>${boton('Confirmar cobro · sin integración', 'confirmar-cobro', 'q-btn--principal', 'id="ven-confirmar-cobro" disabled')}
           ${campo('pago-referencia','Referencia de pago (opcional)','text','maxlength="1000"')}<p class="q-ayuda">Confirma la recepción real del pago. El cobro no afecta el inventario.</p></section>
        </div>
      </section>
    </dialog>
    <section id="ven-vista-despacho" class="ven-pila" aria-labelledby="ven-despacho-titulo">
       <div class="ven-barra"><div><h3 id="ven-despacho-titulo" class="q-panel__titulo" tabindex="-1">Pedidos actuales</h3><p class="q-ayuda">Operaciones del POS moderno. Los registros legados se conservan por separado, sin inferir pagos.</p></div>${boton('Actualizar pedidos', 'actualizar-pedidos')}</div>
      <div id="ven-pedidos-indicadores" class="q-indicadores"></div>
      <form id="ven-pedidos-filtros" class="q-filtros">${campo('pedidos-q', 'Buscar código o producto', 'search', 'maxlength="150"')}<label class="q-campo"><span>Entrega</span><select id="ven-pedidos-entrega" class="q-control"><option value="">Todas</option>${estados.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select></label><label class="q-campo"><span>Pago</span><select id="ven-pedidos-pago" class="q-control"><option value="">Todos</option><option value="pendiente">Pendiente de pago</option><option value="pagado">Pagado</option><option value="reembolsado">Reembolsado</option><option value="desconocido">No registrado</option></select></label>${boton('Limpiar filtros', 'limpiar-pedidos')}</form>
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
   cajaUI = crearCaja($('vista-caja'));
   $('cobrar').textContent='Registrar y cobrar';
   $('confirmar-cobro').textContent='Confirmar cobro';
   $('pedidos-pago').querySelector('[value="desconocido"]').remove();
   $('pedidos-pago').insertAdjacentHTML('beforeend','<option value="devolucion_pendiente">Devolución pendiente</option>');
   raiz.insertAdjacentHTML('beforeend', `<dialog id="ven-operacion" class="q-ui q-modal q-modal--animado" aria-labelledby="ven-operacion-titulo"><form id="ven-operacion-form" class="q-formulario"><h3 id="ven-operacion-titulo" class="q-modal__titulo"></h3><div id="ven-operacion-campos"></div><div id="ven-operacion-error" role="alert"></div><footer class="q-acciones"><button type="button" class="q-btn" data-ven="cerrar-operacion">Volver</button><button class="q-btn q-btn--principal" type="submit">Confirmar</button></footer></form></dialog>`);
   $('operacion').addEventListener('cancel', (ev) => { if (escritura) ev.preventDefault(); });
   $('operacion-form').addEventListener('submit', enviarOperacion);
   raiz.insertAdjacentHTML('beforeend',`<dialog id="ven-detalle-modal" class="q-ui q-modal q-modal--animado" aria-labelledby="ven-detalle-titulo"><header class="q-modal__encabezado"><h3 id="ven-detalle-titulo" class="q-modal__titulo">Detalle histórico</h3>${boton('Cerrar','cerrar-detalle')}</header><div id="ven-detalle-contenido" class="q-modal__contenido"></div></dialog>`);
   $('vista-despacho').insertAdjacentHTML('beforeend',`<details class="q-panel"><summary>Pedidos legados · pago no registrado</summary><p class="q-ayuda">Conservados sin convertirlos en ventas del POS moderno. No se infieren pagos, deuda ni consumo; no forman parte de sus indicadores financieros.</p>${boton('Consultar registros legados','legados')}<div id="ven-legados"></div></details>`);
   if (intentoRegistro) $('despacho-aviso').innerHTML = `<p class="q-ayuda">Hay un registro sin respuesta confirmada de esta pestaña. Reintenta la misma operación antes de atender otro pedido.</p>${boton('Reintentar registro pendiente', 'reintentar-registro', 'q-btn--principal')}`;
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
  for (const id of ['pedidos-q', 'pedidos-entrega', 'pedidos-pago']) $(id).addEventListener(id === 'pedidos-q' ? 'input' : 'change', () => { paginaPedidos = 1; cargarTablero(); });
  $('pedidos-filtros').addEventListener('submit', (ev) => ev.preventDefault());
  $('pos-modal').addEventListener('cancel', (ev) => { ev.preventDefault(); cerrarPOS(); });
  $('pos-modal').addEventListener('close', () => { (focoPOS?.isConnected ? focoPOS : $('abrir-pos')).focus(); });
  document.addEventListener('qente:pedido-actualizado', cargarTablero);
  window.addEventListener('beforeunload', (ev) => { if (hayCambios()) { ev.preventDefault(); ev.returnValue = ''; } });
  sumarioInicial = huella(); renderPedido(); mostrarEtapa();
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
  $('continuar').disabled = !lineas.length || t === null;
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
function resumenPedido() {
  return tabla(['Producto / presentación', 'Cantidad', 'Unitario', 'Subtotal'], lineas.map((l) => `<tr><td>${e(l.nombre)} · ${e(l.presentacion)}<p class="ven-notas">${e(l.observacion)}</p></td><td>${e(l.cantidad)}</td><td>${dinero(l.precio)}</td><td>${dinero(l.precio * Number(l.cantidad))}</td></tr>`).join(''), 'Resumen del pedido temporal') + `<p class="ven-total"><span>Total</span><strong>${dinero(total())}</strong></p>`;
}
function mostrarEtapa() {
  for (const [id, n] of [['trabajo', 1], ['confirmacion', 2], ['registro', 3]]) $(id).hidden = n !== etapa;
  $('cobro').hidden = true;
  raiz.querySelectorAll('.ven-pasos [data-etapa]').forEach((b) => {
    if (Number(b.dataset.etapa) === etapa) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  });
}
function irEtapa(n) {
  if (escritura) return;
  if (![1, 2, 3].includes(n)) return;
  if (n === 3 && etapa === 1) { irEtapa(2); return; }
  if (n > 1 && (!lineas.length || total() === null)) { toast('Selecciona productos y revisa cantidades antes de continuar.', 'advertencia'); return; }
  solicitudes.get('complementos')?.abort(); pedidoCobro = null; cerrarSeleccion();
  if (n === 3) { etapa = 2; mostrarEtapa(); if (!validarPedido()) return; }
  etapa = n; mostrarEtapa();
  if (n === 2) {
    $('confirmacion-detalle').innerHTML = resumenPedido();
     leer('complementos', 'complementos-prevision', (s) => apiVentas.calcular(datosRegistro(), s), (d) => {
       $('complementos-prevision').innerHTML = `<h4 class="q-panel__titulo">Composición y disponibilidad · revisión sin reserva</h4>${tabla(['Artículo', 'Cantidad base', 'Disponible sin reservas'], d.reservas.map((c) => `<tr><td>${e(c.articulo)}</td><td>${e(c.cantidad)}</td><td>${e(c.disponible)}</td></tr>`).join(''), 'Composición prevista')}<p class="q-ayuda">Se revalida al registrar. Precio definitivo: ${dinero(d.total_centimos)}.</p>`;
    });
  }
  if (n === 3) $('registro-resumen').innerHTML = resumenPedido() + `<p>${$('modalidad').value === 'mesa' ? `Mesa ${e($('mesa').value)}` : 'Para llevar'} · ${e($('observaciones').value || 'Sin observaciones generales')}</p>`;
  (n === 1 ? $('catalogo-titulo') : $(`${n === 2 ? 'confirmacion' : 'registro'}-titulo`)).focus();
}
async function continuarCobro(pedido = null) {
  if (!pedido && !validarPedido()) return;
  try {
    if (!await apiCaja.activa()) {
      cerrarPOS(); abrirApartado('caja');
      toast('Abre la caja explícitamente; el pedido se conserva para continuar el cobro.', 'advertencia'); return;
    }
  } catch (error) { toast(error.message,'error'); return; }
  pedidoCobro = pedido;
  if(pedido) {
    try {
      const intento=JSON.parse(sessionStorage.getItem(`qente-finanza-cobrar-${pedido.id}`)||'null');
      if(intento) {
        medio=intento.datos.metodo;
        $('recibido').value=intento.datos.recibido_centimos===null?'':(intento.datos.recibido_centimos/100).toFixed(2);
        $('pago-referencia').value=intento.datos.referencia||'';
        $('cobro').querySelectorAll('[data-medio]').forEach((n)=>n.setAttribute('aria-pressed',String(n.dataset.medio===medio)));
      }
    }catch{/* Una clave no recuperable no cambia estado comercial. */}
  }
  raiz.querySelectorAll('.ven-pasos [data-etapa]').forEach((b) => { if (b.dataset.etapa === '3') b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  cerrarSeleccion();
  $('trabajo').hidden = $('confirmacion').hidden = $('registro').hidden = true; $('cobro').hidden = false; $('cobro-feedback').replaceChildren();
  $('cobro-total').textContent = dinero(pedido ? pedido.total_centimos : total());
  $('cobro-detalle').innerHTML = pedido ? `<p>${e(pedido.codigo)} · cobro completo</p>` + tabla(['Producto / presentación', 'Cantidad'], pedido.items.map((i) => `<tr><td>${e(i.producto)} · ${e(i.presentacion)}</td><td>${i.cantidad}</td></tr>`).join(''), 'Pedido existente') : `<p class="q-ayuda">Borrador sin registrar · ${$('modalidad').value === 'mesa' ? `Mesa ${e($('mesa').value)}` : 'Para llevar'}</p>` +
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
  const t = pedidoCobro ? pedidoCobro.total_centimos : total(), recibido = centimos($('recibido').value);
  $('efectivo').hidden = medio !== 'Efectivo';
  $('pago-ayuda').textContent = medio === 'Efectivo' ? 'Caja registra el total del pedido, no el dinero recibido antes del vuelto.' : `${medio}: confirma solo después de verificar el pago real. Sin integración bancaria automática.`;
  const suficiente = recibido !== null && t !== null && recibido >= t;
  $('vuelto').innerHTML = recibido === null ? '<span>Vuelto</span><strong>Por calcular</strong><p class="q-ayuda">Indica un monto válido con máximo dos decimales.</p>'
    : suficiente ? `<span>Vuelto estimado</span><strong>${dinero(recibido - t)}</strong>`
      : `<span class="ven-error">Efectivo insuficiente</span><strong>Faltan ${dinero(t === null ? null : t - recibido)}</strong>`;
  $('confirmar-cobro').disabled = (!pedidoCobro && !lineas.length) || !Number.isSafeInteger(t) || (medio === 'Efectivo' && !suficiente);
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
  leer('pedidos', 'tablero', (signal) => Promise.all([
    apiVentas.listar({ pagina: paginaPedidos, q: $('pedidos-q').value.trim(), entrega: $('pedidos-entrega').value, pago: $('pedidos-pago').value === 'desconocido' ? '' : $('pedidos-pago').value }, signal),
    apiVentas.resumen(signal),
  ]), ([d, resumen]) => {
    listadoPedidos = d; paginaPedidos = d.pagina;
    pedidosConsultados = d.datos;
    renderPedidos(resumen);
  }, 'tabla');
}
const entregaPedido = (p) => ['preparando', 'listo'].includes(p.estado) ? 'pendiente' : p.estado;
const pagoPedido = (p) => ['pendiente', 'pagado', 'reembolsado'].includes(p.estado_pago) ? p.estado_pago : 'desconocido';
function renderPedidos(r) {
  $('pedidos-indicadores').innerHTML = [['Pedidos actuales', r.actuales], ['Por entregar', r.por_entregar], ['Por cobrar', r.por_cobrar], ['Pendiente de cobro', dinero(r.pendiente_centimos)]].map(([t, n]) => `<article class="q-indicador"><div><h4 class="q-indicador__etiqueta">${t}</h4><strong class="q-indicador__valor">${n}</strong></div></article>`).join('');
  const d = listadoPedidos;
  $('tablero').innerHTML = tabla(['Código', 'Fecha y hora', 'Modalidad', 'Mesa', 'Productos', 'Importe', 'Entrega', 'Pago', 'Responsable', 'Acciones'], d.datos.map((p) =>
    `<tr><td><a href="#pedido-${p.id}" class="ven-codigo" data-ven="pedido-accion" data-id="${p.id}" data-operacion="consulta">${e(p.codigo)}</a></td><td>${e(fechaPedido(p.creado_en)?.toLocaleString('es-PE', { timeZone: 'America/Lima' }))}</td><td>${p.modalidad === 'mesa' ? 'En mesa' : 'Para llevar'}</td><td>${e(p.mesa || '—')}</td><td>${p.items.reduce((n, i) => n+i.cantidad, 0)}</td><td>${dinero(p.total_centimos)}</td><td>${e(p.entrega)}</td><td>${e({ pendiente: 'Pendiente de pago', pagado: 'Pagado', devolucion_pendiente: 'Devolución pendiente', reembolsado: 'Reembolsado' }[p.pago])}</td><td>${e(p.usuario)}</td><td><div class="q-acciones">${p.entrega === 'pendiente' ? boton('Confirmar entrega', 'entregar', 'q-btn--compacto', `data-id="${p.id}"`) : ''}${p.pago==='pendiente' && p.entrega!=='cancelado' ? boton('Cobrar','pedido-accion','q-btn--compacto',`data-id="${p.id}" data-operacion="cobro"`) : ''}${p.entrega!=='cancelado' ? boton('Cancelar','cancelar','q-btn--compacto',`data-id="${p.id}"`) : ''}${p.pago==='devolucion_pendiente' ? boton('Devolver pago','devolver','q-btn--compacto',`data-id="${p.id}"`) : ''}</div></td></tr>`).join('') || '<tr><td colspan="10">No hay registros que coincidan.</td></tr>', 'Pedidos actuales') +
    `<footer class="q-paginacion"><span>${d.total} resultados · 10 por página</span><nav class="q-acciones" aria-label="Paginación de pedidos">${boton('Anterior', 'pedidos-anterior', '', paginaPedidos <= 1 ? 'disabled' : '')}<span>${paginaPedidos} / ${d.paginas}</span>${boton('Siguiente', 'pedidos-siguiente', '', paginaPedidos >= d.paginas ? 'disabled' : '')}</nav></footer>`;
}
function historialPendiente(filtrado = false) {
  pendiente('historial-feedback', filtrado ? 'Filtros preparados · consulta pendiente' : 'Historial pendiente de integración',
    'No existe una consulta de ventas cobradas. No es posible afirmar ausencia de ventas ni asignar pagos, responsables o estados a registros de ejemplo.');
}
function abrirApartado(v) {
  raiz.querySelectorAll('[data-vista]').forEach((n) => n.setAttribute('aria-pressed', String(n.dataset.vista === v)));
  if (v === 'pos') { abrirPOS($('abrir-pos')); return; }
  for (const id of ['despacho', 'caja', 'historial']) $(`vista-${id}`).hidden = id !== v;
  if (v === 'despacho') cargarTablero();
  if (v === 'caja') cajaUI.cargar();
  if (v === 'historial') cargarHistorial();
  (v === 'pos' ? $('abrir-pos') : $(`${v}-titulo`))?.focus();
}
function abrirPOS(b) {
  focoPOS = b; if (!$('pos-modal').open) $('pos-modal').showModal();
  ($('cobro').hidden ? etapa === 1 ? $('buscar') : $(`${etapa === 2 ? 'confirmacion' : 'registro'}-titulo`) : $('cobro-titulo')).focus();
}
function cerrarPOS() {
  if (escritura) return;
  solicitudes.get('complementos')?.abort(); cerrarSeleccion(); $('pos-modal').close();
  if (pedidoCobro) { pedidoCobro = null; mostrarEtapa(); }
}
function enviarFormulario(ev) {
  const id = ev.target.id;
  if(id==='ven-historial-real') {ev.preventDefault();filtrosHistorial=Object.fromEntries(new FormData(ev.target));paginaHistorial=1;cargarHistorial();return;}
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
  if (escritura) return;
  if (a === 'pedido-accion') ev.preventDefault();
  if (a === 'etapa') irEtapa(Number(b.dataset.etapa));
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
  if (a === 'registrar-pedido' && validarPedido()) registrarPedido(b);
  if (a === 'reintentar-registro') registrarPedido(b, true);
  if (a === 'entregar') entregarPedido(Number(b.dataset.id), b);
  if (a === 'cancelar' || a === 'devolver') abrirOperacion(a,Number(b.dataset.id));
  if (a === 'cerrar-operacion') $('operacion').close();
  if (a === 'cerrar-detalle') $('detalle-modal').close();
  if (a === 'h-anterior' || a === 'h-siguiente') {paginaHistorial+=a==='h-anterior'?-1:1;cargarHistorial();}
  if (a === 'h-limpiar') {filtrosHistorial={};paginaHistorial=1;cargarHistorial();}
  if (a === 'emitir-pdf') emitirComprobante(Number(b.dataset.id),b);
  if (a === 'imprimir-pdf') {window.open(`/api/admin/ventas/${Number(b.dataset.id)}/comprobante/pdf?ver=1`,'_blank','noopener');toast('Utiliza Imprimir en el visor PDF del navegador.','info');}
  if (a === 'legados') consultarLegados();
  if (a === 'volver-pedido') { if (pedidoCobro) cerrarPOS(); else irEtapa(3); }
  if (a === 'medio') {
    medio = b.dataset.medio; $('cobro-feedback').replaceChildren();
    $('cobro').querySelectorAll('[data-medio]').forEach((n) => n.setAttribute('aria-pressed', String(n.dataset.medio === medio)));
    renderPago();
  }
  if (a === 'confirmar-cobro') confirmarCobro(b);
  if (a === 'actualizar-pedidos') cargarTablero();
  if (a === 'pedido-accion') {
    const p = ($('vista-historial').hidden?pedidosConsultados:pedidosHistorial).find((p) => p.id === Number(b.dataset.id)), fecha = fechaPedido(p?.creado_en);
    if (b.dataset.operacion === 'consulta') {
      if (p) {
        $('detalle-contenido').replaceChildren(crearEstado('disponible', { titulo: p.codigo, mensaje: `${p.usuario} · ${p.modalidad}${p.mesa ? ` · Mesa ${p.mesa}` : ''}\n${fecha ? fecha.toLocaleString('es-PE') : ''}\nTotal: ${dinero(p.total_centimos)} · ${p.entrega} / ${p.pago}\n${p.observaciones || 'Sin observaciones generales.'}` }));
        $('detalle-contenido').insertAdjacentHTML('beforeend', tabla(['Producto', 'Presentación', 'Cantidad', 'Precio', 'Subtotal', 'Observaciones'], p.items.map((i) => `<tr><td>${e(i.producto)}</td><td>${e(i.presentacion)}</td><td>${i.cantidad}</td><td>${dinero(i.precio_centimos)}</td><td>${dinero(i.subtotal_centimos)}</td><td>${e(i.observaciones)}</td></tr>`).join(''), 'Detalle histórico del pedido') + tabla(['Artículo', 'Origen', 'Cantidad original', 'Cantidad base', 'Consumo'], p.composicion.map((i) => `<tr><td>${e(i.articulo)}</td><td>${e(i.origen)}</td><td>${i.cantidad_original} ${e(i.unidad_original)}</td><td>${i.cantidad_base} ${e(i.unidad_base)}</td><td>${i.consumido_en ? e(i.consumido_en) : e(p.reservas.find((r)=>r.insumo_id===i.insumo_id)?.estado)}</td></tr>`).join(''), 'Composición histórica') +
        `<p>Entrega: ${e(p.entregado_en||'—')} · ${e(p.entregado_por||'—')}. Finalización: ${e(p.finalizado_en||'—')}</p>`+
        (p.cobro?`<p>Pago: ${e(p.cobro.creado_en)} · ${e(p.cobro.usuario)} · ${e(p.cobro.metodo)} · ${dinero(p.cobro.importe_centimos)}</p>`:'')+
        (p.cancelacion?`<p>Cancelación: ${e(p.cancelacion.creado_en)} · ${e(p.cancelacion.usuario)} · ${e(p.cancelacion.motivo)}</p>`:'')+
        (p.devolucion?`<p>Devolución efectiva: ${e(p.devolucion.creado_en)} · ${e(p.devolucion.usuario)} · ${e(p.devolucion.motivo)}</p>`:'')+comprobanteAcciones(p)+
        (p.entrega!=='cancelado'?boton('Cancelar operación','cancelar','q-btn--destructivo',`data-id="${p.id}"`):''));
        $('detalle-modal').showModal();
      }
    } else if (b.dataset.operacion === 'cobro' && p && Number.isSafeInteger(p.total_centimos)) {
      abrirPOS(b); continuarCobro(p);
    } else pendiente('despacho-aviso', `Pedido #${b.dataset.id} · ${e(b.dataset.operacion)} pendiente de integración`,
      'No se cambió el pedido ni el pago. No se registraron movimientos financieros o de inventario.');
    $('despacho-aviso').scrollIntoView({ block: 'nearest' });
  }
  if (a === 'limpiar-historial') { $('historial-filtros').reset(); historialPendiente(); }
  if (a === 'limpiar-pedidos') { $('pedidos-filtros').reset(); paginaPedidos = 1; cargarTablero(); }
  if (a === 'pedidos-anterior' || a === 'pedidos-siguiente') { paginaPedidos += a.endsWith('anterior') ? -1 : 1; cargarTablero(); }
}
function datosRegistro() {
  return { modalidad: $('modalidad').value, mesa: $('mesa').value, observaciones: $('observaciones').value,
    lineas: lineas.map((l) => ({ presentacion_id: l.id, cantidad: Number(l.cantidad), precio_centimos: l.precio, observaciones: l.observacion || '' })) };
}
async function registrarPedido(b, recuperar = false, cobro = null) {
  if (escritura) return;
  if (intentoRegistro && !recuperar && JSON.stringify(datosRegistro()) !== JSON.stringify(intentoRegistro.datos)) {
    toast('Primero reintenta el registro anterior sin respuesta confirmada.', 'advertencia'); return;
  }
  if (!intentoRegistro) intentoRegistro = { datos: { ...datosRegistro(), ...(cobro ? { cobro } : {}) }, clave: crypto.randomUUID() };
  try { sessionStorage.setItem(almacenIntento, JSON.stringify(intentoRegistro)); }
  catch { toast('No se puede conservar la clave de reintento. Habilita el almacenamiento de esta pestaña antes de registrar.', 'error'); return; }
  escritura = true;
  const fin = ocuparBoton(b, 'Registrando…');
  $('pos-modal').querySelectorAll('input,textarea,select').forEach((n) => { n.disabled = true; });
  try {
    const datos = { ...intentoRegistro.datos, clave_operacion: intentoRegistro.clave };
    const p = await (datos.cobro ? apiCaja.registrarCobrar(datos) : apiVentas.registrar(datos));
    intentoRegistro = null; sessionStorage.removeItem(almacenIntento);
    lineas = []; $('modalidad').value = 'llevar'; $('mesa').value = ''; $('mesa-campo').hidden = true; $('mesa').required = false;
    $('observaciones').value = ''; $('recibido').value = ''; etapa = 1;
    renderPedido(); sumarioInicial = huella(); mostrarEtapa();
    $('registro-feedback').replaceChildren(); $('despacho-aviso').replaceChildren();
    $('pos-modal').close(); abrirApartado('despacho');
    toast(`Pedido ${p.codigo} registrado.`, 'exito');
  } catch (error) {
    // Un rechazo explícito permite corregir; fallo de red/5xx conserva payload y clave.
    if ([400,409].includes(error.status) && !/clave/i.test(error.message)) { intentoRegistro = null; sessionStorage.removeItem(almacenIntento); }
    $('registro-feedback').replaceChildren(crearEstado('error', { mensaje: error.message }));
    if (intentoRegistro) $('despacho-aviso').innerHTML = `<p>Registro sin respuesta confirmada: no cree otro intento.</p>${boton('Reintentar registro pendiente', 'reintentar-registro')}`;
    toast(error.message, 'error');
  } finally {
    escritura = false; fin();
    $('pos-modal').querySelectorAll('input,textarea,select').forEach((n) => { n.disabled = false; });
  }
}
async function entregarPedido(id, b) {
  if (escritura || !confirm('¿Confirmar entrega completa? Se consumirá la composición reservada y se conservarán sus costos históricos.')) return;
  escritura = true; const fin = ocuparBoton(b, 'Entregando…');
  if (!clavesEntrega.has(id)) clavesEntrega.set(id, crypto.randomUUID());
  try {
    await apiVentas.entregar(id, { clave_operacion: clavesEntrega.get(id) });
    clavesEntrega.delete(id); toast('Entrega confirmada e inventario actualizado.', 'exito'); cargarTablero();
    document.dispatchEvent(new CustomEvent('qente:inventario-actualizado'));
  } catch (error) { toast(error.message, 'error'); }
  finally { escritura = false; fin(); }
}
async function confirmarCobro(b) {
  const cobro={metodo:medio,recibido_centimos:medio==='Efectivo'?centimos($('recibido').value):null,referencia:$('pago-referencia').value.trim()};
  if (!confirm('¿Confirmar el cobro completo recibido y registrarlo en la sesión abierta?')) return;
  if (!pedidoCobro) { await registrarPedido(b,false,cobro); return; }
  await escribirFinanza('cobrar',pedidoCobro.id,cobro,b,() => {
    $('pos-modal').close(); pedidoCobro=null; mostrarEtapa(); cargarTablero();
  });
}
function abrirOperacion(tipo,id) {
  const p=($('vista-historial').hidden?pedidosConsultados:pedidosHistorial).find((p)=>p.id===id); if (!p) return;
  $('detalle-modal').close();
  $('operacion-form').dataset.tipo=tipo; $('operacion-form').dataset.id=id;
  $('operacion-titulo').textContent=tipo==='cancelar'?'Cancelar operación comercial':'Confirmar devolución efectiva';
  $('operacion-error').replaceChildren();
  $('operacion-campos').innerHTML=`<p>${e(p.codigo)} · ${dinero(p.total_centimos)}</p><label class="q-campo"><span>Motivo obligatorio</span><textarea name="motivo" class="q-control" maxlength="1000" required></textarea></label>
    ${tipo==='cancelar' && p.entrega==='pendiente' ? `<p class="q-ayuda">Las reservas se liberarán. Si hubo preparación perdida, declare únicamente las cantidades efectivamente perdidas (unidad base). Deje vacío lo que no se perdió.</p>${p.reservas.map((r)=>{const c=p.composicion.find((c)=>c.insumo_id===r.insumo_id);return `<label class="q-campo"><span>${e(c.articulo)} (${e(c.unidad_base)}), máximo ${r.cantidad}</span><input class="q-control" type="number" name="merma-${r.insumo_id}" min="0" max="${r.cantidad}" step="any"></label>`;}).join('')}` : ''}
    ${tipo==='cancelar' && p.entrega==='entregado'?'<p class="q-ayuda">El consumo histórico se conserva. No se devolverán insumos al stock ni se duplicará como merma.</p>':''}
    ${tipo==='devolver'?`<p>Devolución completa por ${e(p.cobro?.metodo)}; se registrará en la sesión abierta actual. El cobro original no se elimina.</p><label><input type="checkbox" name="confirmado" required> Confirmo haber devuelto efectivamente el importe completo</label>`:''}`;
  $('operacion').showModal(); $('operacion-campos').querySelector('textarea').focus();
  try {
    const intento=JSON.parse(sessionStorage.getItem(`qente-finanza-${tipo}-${id}`)||'null');
    if(intento) {
      $('operacion-form').elements.namedItem('motivo').value=intento.datos.motivo;
      for(const m of intento.datos.mermas||[]) {
        const campo=$('operacion-form').elements.namedItem(`merma-${m.insumo_id}`);if(campo)campo.value=m.cantidad;
      }
    }
  }catch{/* No se confirman devoluciones automáticamente. */}
}
async function enviarOperacion(ev) {
  ev.preventDefault(); if (escritura) return;
  const f=ev.target, v=Object.fromEntries(new FormData(f)), tipo=f.dataset.tipo, id=Number(f.dataset.id);
  const datos={motivo:v.motivo};
  if (tipo==='devolver') datos.confirmado=v.confirmado==='on';
  if (tipo==='cancelar') datos.mermas=Object.entries(v).filter(([k,x])=>k.startsWith('merma-')&&Number(x)>0).map(([k,x])=>({insumo_id:Number(k.slice(6)),cantidad:Number(x)}));
  await escribirFinanza(tipo,id,datos,f.querySelector('[type="submit"]'),()=>{$('operacion').close();if(!$('vista-historial').hidden)cargarHistorial();else cargarTablero();});
}
function comprobanteAcciones(p) {
  const c=p.comprobante;
  if(!c)return '<p class="q-ayuda">Sin comprobante: pago no registrado.</p>';
  return `<section class="q-panel"><h4>Comprobante interno · sin validez tributaria</h4><p>${e(c.codigo)} · ${e(c.estado)}${c.tamano?'': ' · PDF pendiente'}${c.error_emision?` · ${e(c.error_emision)}`:''}</p><div class="q-acciones">${c.tamano?`<a class="q-btn" href="/api/admin/ventas/${p.id}/comprobante/pdf?ver=1" target="_blank" rel="noopener">Visualizar</a><a class="q-btn" href="/api/admin/ventas/${p.id}/comprobante/pdf">Descargar PDF</a>${boton('Imprimir comprobante','imprimir-pdf','',`data-id="${p.id}"`)}`:boton('Reintentar emisión (sin cobrar)','emitir-pdf','',`data-id="${p.id}"`)}</div>${c.estado==='anulado'?`<p>Anulado: ${e(c.anulado_en)} · ${e(c.anulado_por)} · ${e(c.motivo_anulacion)}. Se conserva el archivo original.</p>`:''}</section>`;
}
async function emitirComprobante(id,b) {
  if(escritura)return;escritura=true;const fin=ocuparBoton(b,'Emitiendo…');
  try {
    const c=await apiVentas.emitir(id);toast(c.tamano?'Comprobante disponible.':'La emisión sigue pendiente; el cobro no se repite.',c.tamano?'exito':'advertencia');
    const p=await apiVentas.obtener(id);
    for(const lista of [pedidosConsultados,pedidosHistorial]) {const i=lista.findIndex((x)=>x.id===id);if(i>=0)lista[i]=p;}
    b.closest('section').outerHTML=comprobanteAcciones(p);
  }catch(error){toast(error.message,'error');}finally{escritura=false;fin();}
}
function cargarHistorial() {
  leer('historial','vista-historial',(signal)=>apiVentas.listar({...filtrosHistorial,vista:'historial',pagina:paginaHistorial},signal),(d)=>{
    paginaHistorial=d.pagina;pedidosHistorial=d.datos;
    const input=(name,label,type='text')=>`<label class="q-campo"><span>${label}</span><input class="q-control" type="${type}" name="${name}" value="${e(filtrosHistorial[name]||'')}" ${type==='text'?'maxlength="150"':''}></label>`;
    const select=(name,label,opciones)=>`<label class="q-campo"><span>${label}</span><select class="q-control" name="${name}"><option value="">Todos</option>${opciones.map(([id,t])=>`<option value="${id}" ${filtrosHistorial[name]===id?'selected':''}>${t}</option>`).join('')}</select></label>`;
    $('vista-historial').innerHTML=`<h3 id="ven-historial-titulo" class="q-panel__titulo" tabindex="-1">Historial comercial</h3><p class="q-ayuda">Finalizadas y canceladas sin devolución pendiente. Fecha de finalización/cancelación, calendario de Perú. Sin estadísticas analíticas.</p>
      <form id="ven-historial-real" class="q-filtros">${input('q','Código o producto')}${input('desde','Desde','date')}${input('hasta','Hasta','date')}${input('usuario','Responsable')}
      ${select('modalidad','Modalidad',[['mesa','En mesa'],['llevar','Para llevar']])}${select('entrega','Estado',[['entregado','Entregado'],['cancelado','Cancelado']])}${select('metodo','Método',medios.map((m)=>[m,m]))}
      <button type="submit" class="q-btn q-btn--principal">Filtrar</button>${boton('Limpiar filtros','h-limpiar')}</form>
      ${tabla(['Código','Fecha final','Modalidad / mesa','Cantidad','Total','Entrega','Pago / método','Responsable','Comprobante','Acciones'],d.datos.map((p)=>`<tr><td><a href="#pedido-${p.id}" data-ven="pedido-accion" data-operacion="consulta" data-id="${p.id}">${e(p.codigo)}</a></td><td>${e(fechaPedido(p.cancelado_en||p.finalizado_en)?.toLocaleString('es-PE',{timeZone:'America/Lima'}))}</td><td>${e(p.modalidad)} / ${e(p.mesa||'—')}</td><td>${p.items.reduce((n,i)=>n+i.cantidad,0)}</td><td>${dinero(p.total_centimos)}</td><td>${e(p.entrega)}</td><td>${e(p.pago)} / ${e(p.cobro?.metodo||'—')}</td><td>${e(p.usuario)}</td><td>${e(p.comprobante?.estado||'Sin pago')}</td><td>${p.entrega!=='cancelado'?boton('Anular operación','cancelar','q-btn--compacto',`data-id="${p.id}"`):'—'}</td></tr>`).join('')||'<tr><td colspan="10">No hay operaciones para estos filtros.</td></tr>','Historial comercial')}
      <footer class="q-paginacion"><span>${d.total} resultados · ${d.pagina}/${d.paginas} · 10 por página</span>${boton('Anterior','h-anterior','',d.pagina<=1?'disabled':'')}${boton('Siguiente','h-siguiente','',d.pagina>=d.paginas?'disabled':'')}</footer>`;
  },'tabla');
}
function consultarLegados() {
  leer('legados','legados',()=>apiAdmin.pedidos(),(datos)=>{
    // Contrato legado conservado; consulta histórica sin escrituras ni equivalencias nuevas.
    let pagina=1;
    const pintar=()=>{
      const paginas=Math.max(1,Math.ceil(datos.length/10));
      $('legados').innerHTML=tabla(['Código legado','Fecha','Modalidad','Entrega registrada','Pago','Detalle'],datos.slice((pagina-1)*10,pagina*10).map((p)=>`<tr><td>Pedido #${p.id}</td><td>${e(p.creado_en)}</td><td>${e(p.tipo)}</td><td>${e(p.estado)}</td><td>No registrado</td><td><details><summary>Consultar</summary><p>${e(p.cliente)} · ${e(p.notas||'Sin observaciones')} · ${e(formatoMoneda.format(p.total))} (importe histórico, no acredita pago)</p>${tabla(['Producto','Cantidad','Precio'],(p.items||[]).map((i)=>`<tr><td>${e(i.nombre)}</td><td>${e(i.cantidad)}</td><td>${e(formatoMoneda.format(i.precio))}</td></tr>`).join(''),'Detalle legado')}</details></td></tr>`).join('')||'<tr><td colspan="6">No hay pedidos legados.</td></tr>','Pedidos legados')+
        `<footer class="q-paginacion"><span>${datos.length} registros · ${pagina}/${paginas}</span><button class="q-btn" type="button" data-legado="anterior" ${pagina<=1?'disabled':''}>Anterior</button><button class="q-btn" type="button" data-legado="siguiente" ${pagina>=paginas?'disabled':''}>Siguiente</button></footer>`;
      $('legados').querySelectorAll('[data-legado]').forEach((b)=>b.addEventListener('click',()=>{pagina+=b.dataset.legado==='anterior'?-1:1;pintar();}));
    };pintar();
  },'tabla');
}
async function escribirFinanza(tipo,id,datos,b,exito) {
  if (escritura) return;
  const almacen=`qente-finanza-${tipo}-${id}`;
  let intento;
  try {
    intento=JSON.parse(sessionStorage.getItem(almacen)||'null');
    if (intento && JSON.stringify(datos)!==JSON.stringify(intento.datos)) throw new Error('Reintenta con los mismos datos de la operación sin respuesta confirmada.');
    if (!intento) intento={datos,clave:crypto.randomUUID()};
    sessionStorage.setItem(almacen,JSON.stringify(intento));
  } catch(error) {toast(error.message,'error');return;}
  escritura=true;const fin=ocuparBoton(b,'Registrando…');
  const cont=tipo==='cobrar'?$('cobro'):$('operacion-form');
  cont.querySelectorAll('input,select,textarea').forEach((n)=>{n.disabled=true;});
  try {
    await apiCaja[tipo](id,{...intento.datos,clave_operacion:intento.clave});
    sessionStorage.removeItem(almacen);toast('Operación confirmada.','exito');exito();
    document.dispatchEvent(new CustomEvent('qente:inventario-actualizado'));
  } catch(error) {
    if([400,409].includes(error.status)&&!/clave/i.test(error.message)) sessionStorage.removeItem(almacen);
    toast(error.message,'error');
    if(tipo!=='cobrar') $('operacion-error').textContent=error.message;
  } finally {escritura=false;fin();cont.querySelectorAll('input,select,textarea').forEach((n)=>{n.disabled=false;});}
}
export function cargarVentas(cargarPedidosExistentes, apartado = null) {
  if (!montado) { montar(); montado = true; cargarCategorias(); }
  cargarCatalogo();
  if (apartado) abrirApartado(apartado);
  else if (!$('vista-despacho').hidden) cargarTablero();
}
