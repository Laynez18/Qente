import { secciones, crearEstadoConfiguracion, validarConfiguracion } from './configuracion-estado.js?v=qente-010';
import { e, boton, campo, marcaDemo, notificar } from './ui/demo.js?v=qente-ui-final-01';
import { crearEstado } from './ui/feedback.js?v=qente-ui-final-01';

const raiz = document.getElementById('modulo-configuracion'), $ = (id) => document.getElementById(`cfg-${id}`);
let estado = crearEstadoConfiguracion(), montado = false;
const cambio = (id) => JSON.stringify(estado.borrador[id]) !== JSON.stringify(estado.guardado[id]);
function montar() {
  raiz.innerHTML = `<header class="q-encabezado"><div><h2 class="q-encabezado__titulo">Configuración</h2><p class="q-encabezado__descripcion">Preferencias del negocio y del espacio administrativo.</p></div>${marcaDemo}</header>
    <div class="demo-aviso"><span class="q-ayuda">No cambia la configuración real. Usa únicamente datos de demostración; al recargar se pierden.</span><span id="cfg-resumen" class="q-contador" role="status"></span></div>
    <div class="demo-config-layout"><nav id="cfg-nav" class="q-panel demo-nav" aria-label="Secciones de configuración">${secciones.map((s) => boton(`<svg class="q-icono" aria-hidden="true"><use href="#icon-${s.icono}"></use></svg><span>${s.titulo}</span>`, 'seccion', '', `data-seccion="${s.id}" aria-controls="cfg-contenido"`)).join('')}</nav>
    <section id="cfg-contenido" class="q-panel" aria-labelledby="cfg-titulo"></section></div>`;
  raiz.addEventListener('click', actuar);
  raiz.addEventListener('input', editar);
  raiz.addEventListener('change', editar);
  raiz.addEventListener('submit', guardar);
}
function control(c, d) {
  const id = `cfg-${c.id}`, valor = d[c.id];
  if (c.tipo === 'check') return `<label class="demo-switch"><input id="${id}" name="${c.id}" type="checkbox" ${valor ? 'checked' : ''} ${c.lectura ? 'disabled' : ''}><span>${e(c.label)}${c.lectura ? '<small class="q-ayuda"> · decisión vigente, solo lectura</small>' : ''}</span></label>`;
  if (c.tipo === 'select') return `<label class="q-campo"><span>${e(c.label)}</span><select id="${id}" name="${c.id}" class="q-control">${c.opciones.map(([id, label]) => `<option value="${e(id)}" ${id === valor ? 'selected' : ''}>${e(label)}</option>`).join('')}</select></label>`;
  return campo(id, c.id, `${c.label}${c.requerido ? ' *' : ''}`, valor, `${c.requerido ? 'required' : ''} maxlength="${c.max}" autocomplete="off"`, c.tipo);
}
function render() {
  const s = secciones.find((s) => s.id === estado.seccion);
  $('contenido').innerHTML = `<div class="demo-fila"><div><h3 id="cfg-titulo" class="q-panel__titulo" tabindex="-1">${s.titulo}</h3><p class="q-ayuda">${s.descripcion}</p></div><span id="cfg-estado" class="q-estado"></span></div>
    ${s.id === 'general' ? '<div class="demo-marca"><span aria-hidden="true">☕</span><strong>Qente</strong><small class="q-ayuda">Marca tipográfica actual de la vitrina · no se publica ninguna modificación</small></div>' : ''}
    ${s.id === 'sistema' ? sistemaHtml() : `<form id="cfg-form"><div id="cfg-error"></div><div class="demo-form-grid">${s.campos.map((c) => control(c, estado.borrador[s.id])).join('')}</div>
      ${s.id === 'apariencia' ? '<div id="cfg-preview" class="demo-preview" aria-label="Vista previa local de apariencia"></div>' : ''}
      <footer class="demo-form-pie">${boton('Cancelar cambios', 'cancelar')}<button type="submit" class="q-btn q-btn--principal">Guardar demostración</button></footer><div id="cfg-feedback" role="status"></div></form>`}`;
  actualizarEstado(); vistaPrevia();
}
function sistemaHtml() {
  return `<dl class="q-detalle"><div><dt>Sistema</dt><dd>QENTE</dd></div><div><dt>Versión declarada en package.json</dt><dd>1.0.0 · no certifica versión desplegada</dd></div><div><dt>Frontend</dt><dd>HTML, CSS y JavaScript modular</dd></div><div><dt>Servidor del proyecto</dt><dd>Node.js + Express</dd></div><div><dt>Base de datos</dt><dd>SQLite</dd></div></dl>
    <section class="q-panel"><h4 class="q-panel__titulo">Mantenimiento y respaldos</h4><p class="q-ayuda">Pendiente de integración. No se ejecutan operaciones administrativas desde esta demostración.</p><div class="q-acciones"><button class="q-btn" type="button" disabled>Respaldar · pendiente</button><button class="q-btn" type="button" disabled>Restaurar · pendiente</button><button class="q-btn q-btn--destructivo" type="button" disabled>Mantenimiento · pendiente</button></div></section>`;
}
function actualizarEstado() {
  const n = secciones.filter((s) => cambio(s.id)).length;
  $('resumen').textContent = `${estado.revisadas.length} secciones guardadas en demo · ${n} con cambios sin guardar`;
  $('nav').querySelectorAll('[data-seccion]').forEach((b) => {
    if (b.dataset.seccion === estado.seccion) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    b.classList.toggle('demo-cambiado', cambio(b.dataset.seccion));
  });
  $('estado').textContent = cambio(estado.seccion) ? '◷ Cambios demostrativos sin guardar' : estado.revisadas.includes(estado.seccion) ? '✓ Guardado en memoria' : 'Solo demostración';
  $('estado').className = `q-estado q-tono--${cambio(estado.seccion) ? 'advertencia' : 'info'}`;
}
function vistaPrevia() {
  if (estado.seccion !== 'apariencia') return;
  const d = estado.borrador.apariencia;
  $('preview').dataset.densidad = d.densidad; $('preview').dataset.animaciones = String(d.animaciones);
  $('preview').innerHTML = `<strong>QENTE · vista previa</strong><div class="demo-preview-fila"><span>Presentación de ejemplo</span><span class="q-estado q-tono--info">Demostración</span></div>${d.ayudas ? '<small class="q-ayuda">La densidad y animación se aplican solo aquí. Se respeta movimiento reducido.</small>' : ''}`;
}
function editar(ev) {
  const c = secciones.find((s) => s.id === estado.seccion).campos.find((c) => c.id === ev.target.name);
  if (!c || c.lectura) return;
  ev.target.setCustomValidity('');
  $('error')?.replaceChildren();
  estado.borrador[estado.seccion][c.id] = c.tipo === 'check' ? ev.target.checked : ev.target.value;
  $('feedback')?.replaceChildren(); actualizarEstado(); vistaPrevia();
}
function guardar(ev) {
  if (ev.target.id !== 'cfg-form') return;
  ev.preventDefault(); if (!ev.target.reportValidity()) return;
  const d = structuredClone(estado.borrador[estado.seccion]);
  for (const [k, v] of Object.entries(d)) if (typeof v === 'string') d[k] = v.trim();
  const fallo = validarConfiguracion(estado.seccion, d);
  if (fallo) {
    $('error').replaceChildren(crearEstado('validacion', { mensaje: fallo[1] }));
    const n = $(fallo[0]); n.setCustomValidity(fallo[1]); n.focus(); n.reportValidity(); return;
  }
  estado.guardado[estado.seccion] = d; estado.borrador[estado.seccion] = structuredClone(d);
  if (!estado.revisadas.includes(estado.seccion)) estado.revisadas.push(estado.seccion);
  render(); $('feedback').replaceChildren(crearEstado('disponible', { titulo: 'Preferencias demostrativas guardadas en memoria', mensaje: 'No se modificó la configuración efectiva del sistema.' }));
  notificar('Preferencias guardadas');
}
function actuar(ev) {
  const b = ev.target.closest('[data-demo]'); if (!b) return;
  if (b.dataset.demo === 'seccion') { estado.seccion = b.dataset.seccion; render(); $('titulo').focus(); }
  if (b.dataset.demo === 'cancelar' && (!cambio(estado.seccion) || confirm('¿Descartar los cambios de esta sección demostrativa?'))) {
    estado.borrador[estado.seccion] = structuredClone(estado.guardado[estado.seccion]); render(); $('titulo').focus();
  }
}
window.addEventListener('beforeunload', (ev) => { if (secciones.some((s) => cambio(s.id))) { ev.preventDefault(); ev.returnValue = ''; } });
document.getElementById('admin-salir')?.addEventListener('click', () => { estado = crearEstadoConfiguracion(); if (montado) render(); });
export function cargarConfiguracionDemo() { if (!montado) { montar(); montado = true; render(); } }
