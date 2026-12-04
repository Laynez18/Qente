import { escapar } from './util.js?v=qente-ui-final-01';
import { iniciarCarga, ocuparBoton } from './ui/feedback.js?v=qente-ui-final-01';
const e = (v)=>escapar(String(v??'')).replace(/"/g,'&quot;');
export function crearNotificaciones() {
  const campana = document.querySelector('.admin-notificaciones'), caja = document.querySelector('.admin-turno');
  const panel = document.getElementById('notificaciones-panel');
  let activo = false, controlador, intervalo, datos, pagina = 1;
  const navegar = (destino)=>document.dispatchEvent(new CustomEvent('qente:analitica-navegar',{detail:destino}));
  async function pedir(url, opciones = {}) {
    const r = await fetch(`/api/admin/${url}`,{credentials:'same-origin',...opciones});
    if (!r.ok) throw new Error('No se pudo consultar las notificaciones.');
    return r.json();
  }
  function render() {
    campana.querySelector('[data-contador]').textContent = datos.no_leidas || '';
    campana.setAttribute('aria-label',`Notificaciones: ${datos.no_leidas} no leídas`);
    panel.innerHTML = `<header><strong>Notificaciones</strong><button class="q-btn q-btn--compacto" data-leer="todas">Leer todas</button></header><p class="q-ayuda">Leer no resuelve una alerta. Los estados se actualizan con la operación.</p>${datos.datos.map((n)=>`<article class="notificacion" data-leida="${!!n.leido_en}"><strong>${e(n.titulo)}</strong><p>${e(n.detalle)}</p><small>${e(n.prioridad)} · ${e(n.entidad)} #${n.entidad_id} · ${n.resuelta_en?'Resuelta':'Activa'}</small><small>${e(new Date(n.fecha).toLocaleString('es-PE',{timeZone:'America/Lima'}))}</small><div class="q-acciones"><button class="q-btn q-btn--compacto" data-destino="${n.id}">Consultar</button>${n.leido_en?'<span>Leída</span>':`<button class="q-btn q-btn--compacto" data-leer="${n.id}">Marcar leída</button>`}</div></article>`).join('')||'<p>Sin notificaciones operativas.</p>'}<footer class="q-acciones"><button class="q-btn" data-pagina="-1" ${pagina<=1?'disabled':''}>Anterior</button><span>${pagina}/${datos.paginas} · ${datos.total} registros</span><button class="q-btn" data-pagina="1" ${pagina>=datos.paginas?'disabled':''}>Siguiente</button></footer>`;
  }
  async function actualizar() {
    if (!activo) return;
    controlador?.abort(); controlador = new AbortController();
    const signal = controlador.signal;
    const fin = !panel.hidden ? iniciarCarga(panel,{tipo:'contenido',filas:2}) : ()=>{};
    try {
      const [n,c] = await Promise.all([pedir(`notificaciones?pagina=${pagina}`,{signal}),pedir('caja/activa',{signal})]);
      if (signal.aborted || !activo) return;
      fin(); datos = n; render();
      caja.querySelector('[data-caja-estado]').textContent = c?'Caja abierta':'Caja cerrada';
      caja.title = c?`${c.codigo} · ${c.abierto_por}`:'Acceder a Caja';
    } catch(error) {
      if (!signal.aborted && activo) {
        fin(); caja.querySelector('[data-caja-estado]').textContent = 'Caja no disponible';
        panel.innerHTML = '<p role="alert">No se pudo actualizar. Vuelve a abrir la campana para reintentar.</p>';
      }
    } finally { fin(); }
  }
  function cerrar() { panel.hidden = true; campana.setAttribute('aria-expanded','false'); }
  campana.addEventListener('click',()=>{
    panel.hidden = !panel.hidden; campana.setAttribute('aria-expanded',String(!panel.hidden));
    if (!panel.hidden) actualizar();
  });
  caja.addEventListener('click',()=>navegar({modulo:'ventas',apartado:'caja'}));
  document.addEventListener('click',(ev)=>{ if (!panel.contains(ev.target) && !campana.contains(ev.target)) cerrar(); });
  document.addEventListener('keydown',(ev)=>{ if (ev.key==='Escape' && !panel.hidden) {cerrar();campana.focus();} });
  panel.addEventListener('click',async(ev)=>{
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.destino) { const n = datos?.datos.find((n)=>n.id===Number(b.dataset.destino)); if (n) { cerrar(); navegar(n.destino); } }
    if (b.dataset.pagina) { pagina += Number(b.dataset.pagina); actualizar(); }
    if (b.dataset.leer) {
      const fin = ocuparBoton(b,'Guardando…');
      try { await pedir(`notificaciones/${b.dataset.leer}/leer`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}); await actualizar(); }
      catch { b.textContent = 'Reintentar lectura'; } finally { fin(); }
    }
  });
  document.addEventListener('qente:operacion-confirmada',()=>actualizar());
  return {
    iniciar() { activo=true; pagina=1; actualizar(); clearInterval(intervalo); intervalo=setInterval(()=>{if (!document.hidden) actualizar();},60000); },
    detener() { activo=false; controlador?.abort(); clearInterval(intervalo); cerrar(); panel.replaceChildren(); datos=null; campana.querySelector('[data-contador]').textContent=''; },
  };
}
