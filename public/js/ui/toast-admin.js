import { configurarPresentacionToast } from '../util.js?v=qente-ui-003';

let iniciado = false;
export function iniciarToastAdmin() {
  if (iniciado || !document.body.classList.contains('admin-body')) return;
  const panel = document.getElementById('vista-panel');
  if (!panel) return;
  iniciado = true;
  let elementoToast = null, orden = [];
  const visible = () => panel && !panel.classList.contains('oculto');
  function registrar(registros) {
    for (const { target } of registros) {
      if (target.tagName !== 'DIALOG') continue;
      orden = orden.filter((d) => d !== target);
      if (target.open) orden.push(target);
    }
    orden = orden.filter((d) => d.isConnected && d.open);
  }
  function situar() {
    if (!elementoToast) return;
    registrar(observador.takeRecords());
    for (const d of document.querySelectorAll('dialog[open]')) if (!orden.includes(d)) orden.push(d);
    const modales = orden.filter((d) => {
      try { return d.matches(':modal'); } catch { return d.open; }
    });
    const destino = visible() ? modales.at(-1) || document.body : document.body;
    if (elementoToast.parentElement !== destino) destino.appendChild(elementoToast);
  }
  const observador = new MutationObserver((registros) => { registrar(registros); situar(); });
  // Solo observa apertura/cierre, no el contenido de los formularios.
  observador.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  new MutationObserver(() => {
    if (!visible() && elementoToast) elementoToast.className = 'toast';
    situar();
  }).observe(panel, { attributes: true, attributeFilter: ['class'] });
  configurarPresentacionToast((elemento, mensaje, tipo) => {
    elementoToast = elemento;
    if (!visible()) { situar(); return; } // Login conserva la presentación anterior.
    const variantes = { exito: ['✓', 'Éxito'], error: ['!', 'Error'],
      advertencia: ['⚠', 'Advertencia'], info: ['i', 'Información'] };
    const variante = variantes[tipo] ? tipo : 'info';
    elemento.setAttribute('aria-atomic', 'true');
    elemento.classList.add('q-ui', 'q-toast', `q-tono--${variante === 'error' ? 'error' : variante}`);
    if (elemento.classList.contains('visible')) {
      const icono = document.createElement('span'); icono.className = 'q-toast__icono';
      icono.setAttribute('aria-hidden', 'true'); icono.textContent = variantes[variante][0];
      const contenido = document.createElement('span');
      const titulo = document.createElement('strong'); titulo.textContent = variantes[variante][1];
      const texto = document.createElement('span'); texto.textContent = mensaje;
      contenido.append(titulo, texto); elemento.replaceChildren(icono, contenido);
    }
    situar();
  });
}
