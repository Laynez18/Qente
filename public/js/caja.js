// QENTE-009-C. Caja física única; reutiliza feedback y componentes administrativos.
import { apiCaja } from './api.js?v=qente-009-c';
import { escapar, formatoMoneda, toast } from './util.js?v=qente-ui-final-01';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-final-01';
const e = (v) => escapar(String(v ?? '')).replace(/"/g, '&quot;');
const dinero = (n) => n === null || n === undefined ? '—' : formatoMoneda.format(n / 100);
const metodos = ['Efectivo','Yape','Plin','Tarjeta'];
const campo = (nombre, label, extra = '') => `<label class="q-campo"><span>${label}</span><input name="${nombre}" class="q-control" ${extra}></label>`;
const tabla = (titulos,filas) => `<div class="q-tabla-contenedor" tabindex="0" role="region" aria-label="Caja"><table class="q-tabla"><thead><tr>${titulos.map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${filas || `<tr><td colspan="${titulos.length}">Sin movimientos.</td></tr>`}</tbody></table></div>`;
function centimos(v) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(v)) throw new Error('Importe inválido: utiliza hasta dos decimales.');
  const [a,b=''] = v.split('.'), n = Number(a)*100+Number(b.padEnd(2,'0'));
  if (!Number.isSafeInteger(n)) throw new Error('Importe fuera de rango.');
  return n;
}
export function crearCaja(contenedor) {
  let sesion = null, ocupado = false, pagina = 1, intento = null;
  const claveAlmacen = 'qente-caja-intento';
  try { intento = JSON.parse(sessionStorage.getItem(claveAlmacen) || 'null'); } catch { /* No escritura aún. */ }
  const indicador = document.querySelector('.admin-turno');
  const mostrarSesion = (s) => {
    if (!indicador) return;
    indicador.textContent = s ? `Caja abierta · ${s.abierto_por}` : 'Caja sin sesión abierta';
    indicador.title = s ? s.codigo : 'La apertura de caja requiere confirmación explícita';
  };
  document.addEventListener('qente:caja-actualizada', (ev) => mostrarSesion(ev.detail));
  apiCaja.activa().then(mostrarSesion).catch(() => { if (indicador) indicador.textContent='Caja: consulta no disponible'; });
  async function cargar() {
    if (ocupado) return;
    const fin = iniciarCarga(contenedor,{tipo:'tabla',filas:4});
    try {
      const [s,h] = await Promise.all([apiCaja.activa(),apiCaja.sesiones(pagina)]);
      sesion = s; fin();
      contenedor.innerHTML = `<div class="ven-barra"><h3 id="ven-caja-titulo" class="q-panel__titulo" tabindex="-1">Caja principal</h3><button class="q-btn" data-caja="actualizar">Actualizar</button></div>
        <div id="caja-feedback" role="status"></div>
        ${intento ? '<p class="q-ayuda">Operación anterior sin respuesta confirmada.</p><button class="q-btn q-btn--principal" data-caja="reintentar">Reintentar misma operación</button>' : ''}
        ${s ? `<section class="q-panel"><h4>${e(s.codigo)}</h4><p>${e(s.abierto_por)} · ${e(s.abierto_en)}</p>
          <dl class="q-detalle"><div><dt>Fondo inicial</dt><dd>${dinero(s.inicial_centimos)}</dd></div><div><dt>Efectivo esperado</dt><dd>${dinero(s.esperado_actual_centimos)}</dd></div></dl>
          ${tabla(['Método','Cobros','Devoluciones','Ingresos manuales','Egresos manuales'],Object.entries(s.metodos).map(([m,r]) => `<tr><td>${m}</td><td>${dinero(r.cobros)}</td><td>${dinero(r.devoluciones)}</td><td>${dinero(r.ingresos)}</td><td>${dinero(r.egresos)}</td></tr>`).join(''))}</section>
          <div class="ven-caja-layout"><form data-caja-form="manual" class="q-panel q-formulario"><h4>Movimiento manual</h4><label class="q-campo">Tipo<select name="tipo" class="q-control"><option value="ingreso">Ingreso</option><option value="egreso">Egreso</option></select></label>
          <label class="q-campo">Método<select name="metodo" class="q-control">${metodos.map((m) => `<option>${m}</option>`).join('')}</select></label>
          ${campo('importe','Importe (S/)','type="number" min="0.01" step="0.01" required')}${campo('motivo','Motivo','maxlength="1000" required')}<p class="q-ayuda">No sustituye cobros, devoluciones ni pagos de compras.</p><button class="q-btn" type="submit">Registrar movimiento</button></form>
          <form data-caja-form="cerrar" class="q-panel q-formulario"><h4>Cerrar sesión</h4><p>Efectivo esperado: ${dinero(s.esperado_actual_centimos)}</p>${campo('declarado','Efectivo declarado (S/)','type="number" min="0" step="0.01" required')}<p data-diferencia role="status">Diferencia: por calcular</p>${campo('observacion','Observaciones','maxlength="1000"')}<button class="q-btn q-btn--principal" type="submit">Confirmar cierre</button></form></div>
          ${tabla(['Fecha','Tipo','Método','Importe','Motivo','Responsable'],s.movimientos.map((m) => `<tr><td>${e(m.creado_en)}</td><td>${e(m.tipo)}</td><td>${e(m.metodo)}</td><td>${dinero(m.importe_centimos)}</td><td>${e(m.motivo)}</td><td>${e(m.usuario)}</td></tr>`).join(''))}`
          : `<form data-caja-form="abrir" class="q-panel q-formulario"><h4>Abrir caja</h4><p>No hay sesión abierta. La apertura requiere tu confirmación.</p>${campo('inicial','Efectivo inicial (S/)','type="number" min="0" step="0.01" required')}${campo('observacion','Observación','maxlength="1000"')}<label><input type="checkbox" name="confirmado" required> Confirmo ser responsable de esta apertura</label><button class="q-btn q-btn--principal" type="submit">Abrir caja</button></form>`}
        <section class="q-panel"><h4>Historial de sesiones</h4>${tabla(['Código','Apertura','Responsable','Estado','Esperado al cierre','Declarado','Diferencia','Consulta'],h.datos.map((r) => `<tr><td>${e(r.codigo)}</td><td>${e(r.abierto_en)}</td><td>${e(r.abierto_por)}</td><td>${e(r.estado)}</td><td>${dinero(r.esperado_centimos)}</td><td>${dinero(r.declarado_centimos)}</td><td>${dinero(r.diferencia_centimos)}</td><td><button class="q-btn q-btn--compacto" data-caja="detalle" data-id="${r.id}">Consultar</button></td></tr>`).join(''))}
        <footer class="q-paginacion"><span>${h.total} sesiones · ${h.pagina}/${h.paginas}</span><button class="q-btn" data-caja="anterior" ${h.pagina<=1?'disabled':''}>Anterior</button><button class="q-btn" data-caja="siguiente" ${h.pagina>=h.paginas?'disabled':''}>Siguiente</button></footer><div id="caja-historico"></div></section>`;
      // Indicador existente: solo texto de la sesión, no horarios laborales.
      document.dispatchEvent(new CustomEvent('qente:caja-actualizada',{detail:s}));
    } catch (error) { fin(); contenedor.replaceChildren(crearEstado('error',{mensaje:error.message,accion:cargar,textoAccion:'Reintentar'})); }
    finally { fin(); }
  }
  async function ejecutar(datos,b) {
    if (ocupado) return;
    if (intento && datos && JSON.stringify(datos)!==JSON.stringify(intento.datos)) { toast('Reintenta primero la operación sin respuesta confirmada.','advertencia'); return; }
    if (!intento) intento = { datos,clave:crypto.randomUUID() };
    try { sessionStorage.setItem(claveAlmacen,JSON.stringify(intento)); }
    catch { toast('No se puede conservar la clave de reintento.','error'); return; }
    const borradores = [...contenedor.querySelectorAll('form')].map((f)=>[f.dataset.cajaForm,Object.fromEntries(new FormData(f))]);
    let guardado = false;
    ocupado = true; const fin = ocuparBoton(b,'Guardando…');
    contenedor.querySelectorAll('input,select').forEach((n) => { n.disabled=true; });
    try {
      const {tipo,id,body} = intento.datos, d = {...body,clave_operacion:intento.clave};
      if (tipo==='abrir') await apiCaja.abrir(d);
      if (tipo==='manual') await apiCaja.manual(id,d);
      if (tipo==='cerrar') await apiCaja.cerrar(id,d);
      intento=null; sessionStorage.removeItem(claveAlmacen);
      guardado = true;
      toast('Operación de caja registrada.','exito');
    } catch (error) {
      if ([400,409].includes(error.status) && !/clave/i.test(error.message)) { intento=null; sessionStorage.removeItem(claveAlmacen); }
      toast(error.message,'error');
    } finally {
      ocupado=false; fin(); await cargar();
      if (!guardado) for (const [tipo,valores] of borradores) {
        const f=contenedor.querySelector(`[data-caja-form="${tipo}"]`);if(!f)continue;
        for(const [nombre,valor] of Object.entries(valores)) {
          const n=f.elements.namedItem(nombre);if(!n)continue;
          if(n.type==='checkbox')n.checked=valor==='on';else n.value=valor;
        }
      }
    }
  }
  contenedor.addEventListener('submit',(ev) => {
    const f = ev.target.closest('[data-caja-form]'); if (!f) return;
    ev.preventDefault(); if (ocupado) return;
    try {
      const v = Object.fromEntries(new FormData(f)), tipo=f.dataset.cajaForm;
      let body;
      if (tipo==='abrir') body={inicial_centimos:centimos(v.inicial),observacion:v.observacion,confirmado:v.confirmado==='on'};
      if (tipo==='manual') body={tipo:v.tipo,metodo:v.metodo,importe_centimos:centimos(v.importe),motivo:v.motivo};
      if (tipo==='cerrar') {
        if (!confirm('¿Cerrar la sesión con el efectivo declarado? No podrá editar movimientos históricos.')) return;
        body={declarado_centimos:centimos(v.declarado),observacion:v.observacion};
      }
      ejecutar({tipo,id:sesion?.id??null,body},f.querySelector('button[type="submit"]'));
    } catch (error) { toast(error.message,'error'); }
  });
  contenedor.addEventListener('input',(ev) => {
    if (ev.target.name!=='declarado') return;
    const salida=ev.target.form.querySelector('[data-diferencia]');
    try { salida.textContent=`Diferencia: ${dinero(centimos(ev.target.value)-sesion.esperado_actual_centimos)}`; } catch { salida.textContent='Diferencia: por calcular'; }
  });
  contenedor.addEventListener('click',async(ev) => {
    const b=ev.target.closest('[data-caja]'); if (!b || ocupado) return;
    const a=b.dataset.caja;
    if (a==='reintentar') { await ejecutar(null,b); return; }
    if (a==='anterior') pagina--;
    if (a==='siguiente') pagina++;
    if (a==='detalle') {
      const fin=ocuparBoton(b,'Consultando…');
      try { const s=await apiCaja.detalle(Number(b.dataset.id));
        document.getElementById('caja-historico').innerHTML=`<h4>${e(s.codigo)}</h4><p>Cierre: ${e(s.cerrado_por??'—')} · ${e(s.cerrado_en??'—')}</p><p>${e(s.observacion_apertura)} / ${e(s.observacion_cierre??'')}</p>${tabla(['Fecha','Tipo','Método','Importe','Motivo','Responsable'],s.movimientos.map((m)=>`<tr><td>${e(m.creado_en)}</td><td>${e(m.tipo)}</td><td>${e(m.metodo)}</td><td>${dinero(m.importe_centimos)}</td><td>${e(m.motivo)}</td><td>${e(m.usuario)}</td></tr>`).join(''))}`;
      } catch(error) {toast(error.message,'error');} finally {fin();} return;
    }
    cargar();
  });
  return { cargar, hayCambios: () => ocupado || intento || [...contenedor.querySelectorAll('input')].some((n)=>n.type!=='checkbox' && n.value.trim()) };
}
