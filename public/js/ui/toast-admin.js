import { configurarPresentacionToast } from '../util.js?v=qente-ui-final-01';

let iniciado = false;
export function iniciarToastAdmin() {
  if (iniciado || !document.body.classList.contains('admin-body')) return;
  const panel = document.getElementById('vista-panel');
  if (!panel) return;
  iniciado = true;
  let elementoToast = null, orden = [];
  let modalAnterior = null;
  const popoverAbierto = (el) => Boolean(el?.showPopover) && el.matches(':popover-open');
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
    const legado = document.querySelector('.modal-overlay.abierto [role="dialog"][aria-modal="true"]');
    const destino = visible() ? modales.at(-1) || legado || document.body : document.body;
    const mover = elementoToast.parentElement !== destino || modalAnterior !== destino;
    if (mover && popoverAbierto(elementoToast)) elementoToast.hidePopover();
    if (elementoToast.parentElement !== destino) destino.appendChild(elementoToast);
    modalAnterior = destino;
    // Misma instancia en top layer, dentro del modal para que su cierre no sea inert.
    if (visible() && elementoToast.classList.contains('visible') && elementoToast.showPopover && !popoverAbierto(elementoToast)) {
      try { elementoToast.showPopover(); } catch { /* Fallback fixed dentro del dialog. */ }
    }
    if (!elementoToast.classList.contains('visible') && popoverAbierto(elementoToast)) elementoToast.hidePopover();
  }
  const observador = new MutationObserver((registros) => { registrar(registros); situar(); });
  // Solo observa apertura/cierre, no el contenido de los formularios.
  observador.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  document.querySelectorAll('.modal-overlay').forEach((n) => observador.observe(n, { attributes: true, attributeFilter: ['class'] }));
  new MutationObserver(() => {
    if (!visible() && elementoToast) elementoToast.className = 'toast';
    situar();
  }).observe(panel, { attributes: true, attributeFilter: ['class'] });
  configurarPresentacionToast((elemento, mensaje, tipo) => {
    elementoToast = elemento;
    if (!visible()) {
      if (popoverAbierto(elemento)) elemento.hidePopover();
      elemento.removeAttribute('popover'); elemento.setAttribute('role', 'status');
      situar(); return; // Login conserva la presentación anterior.
    }
    const variantes = { exito: ['✓', 'Éxito'], error: ['!', 'Error'],
      advertencia: ['⚠', 'Advertencia'], info: ['i', 'Información'] };
    const variante = variantes[tipo] ? tipo : 'info';
    if ('showPopover' in elemento) elemento.setAttribute('popover', 'manual');
    elemento.setAttribute('role', variante === 'error' ? 'alert' : 'status');
    elemento.setAttribute('aria-atomic', 'true');
    elemento.classList.add('q-ui', 'q-toast', `q-tono--${variante === 'error' ? 'error' : variante}`);
    if (elemento.classList.contains('visible')) {
      const icono = document.createElement('span'); icono.className = 'q-toast__icono';
      icono.setAttribute('aria-hidden', 'true'); icono.textContent = variantes[variante][0];
      const contenido = document.createElement('span');
      const titulo = document.createElement('strong'); titulo.textContent = variantes[variante][1];
      const texto = document.createElement('span'); texto.textContent = mensaje;
      const cerrar = document.createElement('button'); cerrar.type = 'button'; cerrar.className = 'q-toast__cerrar';
      cerrar.setAttribute('aria-label', 'Cerrar notificación'); cerrar.textContent = '✕';
      cerrar.addEventListener('click', () => {
        clearTimeout(elemento._temporizador);
        const devolverFoco = document.activeElement === cerrar;
        elemento.classList.remove('visible');
        if (popoverAbierto(elemento)) elemento.hidePopover();
        if (devolverFoco) {
          const destino = orden.at(-1) || document.querySelector('.modal-overlay.abierto [role="dialog"]') || panel;
          destino.querySelector('button:not(:disabled), input:not(:disabled), [tabindex="0"]')?.focus({ preventScroll: true });
        }
      });
      contenido.append(titulo, texto); elemento.replaceChildren(icono, contenido, cerrar);
    }
    situar();
    return { duracion: { exito: 4500, info: 5000, advertencia: 8000, error: 12000 }[variante] };
  });
}
