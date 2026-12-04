import { reportes, dashboard, periodos, nombresGrupo, advertencias } from './configuracion.js?v=qente-012-b';
import { crearEstado as crearEstadoAnalitico, rango, compararRango, aplicarContexto, filtroActual } from './estado.js?v=qente-mvp-final';
import { consultarReporte, consultarDashboard, filtrosEstado } from './adaptadores.js?v=qente-012-b';
import { e, boton, indicadores, bloque, modeloPendiente, indicadoresTabla, valor } from './componentes.js?v=qente-mvp-final';
import { crearEstado, iniciarCarga, ocuparBoton } from '../ui/feedback.js?v=qente-ui-final-01';
import { toast } from '../util.js?v=qente-ui-final-01';
import { apiCompras } from '../api.js?v=qente-009-fix-02';
import { formatoImporte, formatoCosto } from '../costos-formato.js?v=qente-ui-costos-01';

const fuentes = Object.keys(reportes);
export function crearAnalitica(host, modo) {
  let s = crearEstadoAnalitico(modo), controller, detalleController, timer, foco, exportando = false;
  const $ = (campo) => host.querySelector(`[data-campo="${campo}"]`);
  const config = () => modo === 'dashboard' ? dashboard : reportes[s.seccion];
  const navegar = (modulo, extra = {}) => document.dispatchEvent(new CustomEvent('qente:analitica-navegar', {
    detail: { modulo, ...extra, periodo: s.periodo, desde: s.desde, hasta: s.hasta },
  }));
  host.innerHTML = `<header class="q-encabezado"><div><h2 class="q-encabezado__titulo">${modo === 'dashboard' ? 'Dashboard' : 'Reportes'}</h2><p class="q-encabezado__descripcion">${modo === 'dashboard' ? 'Visión ejecutiva · operación persistente y resultados reales.' : 'Centro de análisis · fuentes operativas compartidas.'}</p></div>${modo === 'dashboard' ? boton('Ir a Reportes ↗', 'reportes', '', 'q-btn--principal') : '<span class="q-estado q-tono--info">Consulta integrada · datos reales</span>'}</header>
    ${modo === 'reportes' ? `<nav class="an-nav" aria-label="Secciones de Reportes">${Object.entries(reportes).map(([id, c]) => boton(e(c.titulo), 'seccion', `data-seccion="${id}" aria-controls="an-reporte-contenido"`)).join('')}</nav>` : ''}
    <form class="an-controles" data-campo="form"><label class="q-campo"><span>Período</span><select class="q-control" data-campo="periodo">${periodos.map(([id, t]) => `<option value="${id}">${t}</option>`).join('')}</select></label>
      <label class="q-campo"><span>Desde</span><input class="q-control" data-campo="desde" type="date" required></label><label class="q-campo"><span>Hasta</span><input class="q-control" data-campo="hasta" type="date" required></label>
      <label class="q-campo"><span>Agrupación temporal</span><select class="q-control" data-campo="grupo"></select></label><label class="an-comparar"><input type="checkbox" data-campo="comparar"> Comparar con período equivalente anterior</label>
      <div class="q-acciones"><button type="submit" class="q-btn q-btn--principal" data-campo="actualizar">Actualizar</button>${boton('Limpiar filtros', 'limpiar')}</div>
      <details class="an-exportar"><summary>Exportar</summary><div class="q-acciones">${boton('Exportar a Excel','exportar','data-formato="xlsx"')}${boton('Descargar PDF','exportar','data-formato="pdf"')}${boton('Imprimir reporte','exportar','data-formato="html"')}</div><small class="q-ayuda">Documento completo con todos los registros del filtro y ordenamiento vigente, no solo diez filas.</small></details>
    </form>
    <div data-campo="especificos" class="an-especificos"></div><p data-campo="comparacion" class="q-ayuda"></p><div data-campo="aviso"></div><div data-campo="estado" class="an-estado" role="status"></div>
    <div ${modo === 'reportes' ? 'id="an-reporte-contenido"' : ''} data-campo="contenido" class="an-contenido"></div>
    <dialog data-campo="detalle-modal" class="q-ui q-modal q-modal--animado an-modal" aria-labelledby="an-compra-titulo"><header class="q-modal__encabezado"><h3 id="an-compra-titulo" class="q-modal__titulo">Consulta de compra</h3>${boton('✕', 'cerrar-detalle', 'aria-label="Cerrar consulta"', 'q-cierre')}</header><div class="q-modal__contenido" data-campo="detalle"></div><footer class="q-modal__pie">${boton('Cerrar', 'cerrar-detalle')}</footer></dialog>`;
  // Cada instancia posee un ID de título único aunque la consulta solo se use en Reportes.
  const titulo = host.querySelector('#an-compra-titulo'); titulo.id = `an-${modo}-compra-titulo`;
  $('detalle-modal').setAttribute('aria-labelledby', titulo.id);
  function controles() {
    const c = config(), f = filtroActual(s);
    host.querySelectorAll('[data-seccion]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.seccion === s.seccion)));
    $('periodo').value = s.periodo; $('desde').value = s.desde; $('hasta').value = s.hasta; $('comparar').checked = s.comparar;
    for (const campo of ['desde','hasta']) { $(campo).required = s.periodo === 'personalizado'; }
    $('grupo').innerHTML = c.agrupaciones.length ? c.agrupaciones.map((id) => `<option value="${id}">${nombresGrupo[id]}</option>`).join('') : '<option>Consulta actual</option>';
    $('grupo').disabled = !c.agrupaciones.length;
    if (c.agrupaciones.length) { s.grupo = c.agrupaciones.includes(s.grupo) ? s.grupo : c.agrupaciones[0]; $('grupo').value = s.grupo; }
    $('especificos').innerHTML = modo === 'dashboard' ? '' : `<h3 class="q-panel__titulo">${e(c.titulo)}</h3><div class="q-filtros"><label class="q-campo"><span>${s.seccion === 'compras' ? 'Código o proveedor' : ['costos', 'inventario', 'mermas'].includes(s.seccion) ? 'Buscar artículo' : 'Buscar en el reporte'}</span><input class="q-control" type="search" maxlength="150" data-campo="q" value="${e(f.q)}" autocomplete="off"></label>
      ${filtrosEstado[s.seccion] ? `<label class="q-campo"><span>Estado</span><select class="q-control" data-campo="f-estado"><option value="">Todos</option>${filtrosEstado[s.seccion].map(([id, t]) => `<option value="${id}" ${id === f.estado ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
      ${['inventario','mermas','productos'].includes(s.seccion) ? `<label class="q-campo"><span>Categoría actual</span><select class="q-control" data-campo="categoria_id"><option value="">Todas</option>${(s.datos?.catalogos?.categorias||[]).map((c)=>`<option value="${c.id}" ${String(c.id)===f.categoria_id?'selected':''}>${e(c.nombre)}</option>`).join('')}</select></label>`:''}
      ${s.seccion==='inventario'?`<label class="q-campo"><span>Tipo de movimiento</span><select class="q-control" data-campo="tipo"><option value="">Todos</option>${['stock_inicial','entrada','salida','ajuste_positivo','ajuste_negativo','merma','saldo_apertura'].map((t)=>`<option ${f.tipo===t?'selected':''}>${t}</option>`).join('')}</select></label>`:''}</div>`;
    $('aviso').textContent = s.datos?.modelos ? (s.datos.notas||[]).join(' · ') : advertencias[s.seccion] || '';
    if ($('q') && !fuentes.includes(s.seccion)) {
      $('q').disabled = true;
      $('q').placeholder = 'Filtro pendiente de integración';
    }
    $('aviso').className = 'an-aviso q-ayuda';
    const anterior = compararRango(s.desde, s.hasta);
    $('comparacion').textContent = `${s.desde} — ${s.hasta} · calendario de Perú${s.comparar ? ` · anterior equivalente: ${anterior.desde} — ${anterior.hasta}. Base cero o desconocida: sin porcentaje.` : ''}. Gráfico y tabla comparten datos, filtros y orden.`;
  }
  function accesos() {
    return `<nav class="an-accesos" aria-label="Accesos contextuales">${[['Punto de venta', 'ventas', 'pos'], ['Pedidos actuales', 'ventas', 'despacho'], ['Inventario', 'inventario'], ['Compras', 'compras'], ['Reporte de ventas', 'reportes', 'ventas'], ['Historial de costos', 'reportes', 'costos'], ['Reporte de mermas', 'reportes', 'mermas'], ['Rentabilidad', 'reportes', 'rentabilidad']].map(([t, m, a]) => boton(t + ' ↗', 'navegar', `data-modulo="${m}" data-destino="${a || ''}"`, 'q-btn--compacto')).join('')}</nav>`;
  }
  function render() {
    const activo = document.activeElement;
    const objetivo = activo && host.contains(activo) ? { accion: activo.dataset.an, key: activo.dataset.key, columna: activo.dataset.columna, grafico: activo.dataset.grafico } : null;
    const c = config(), d = s.datos || { metricas: {} };
    let html = modo === 'reportes' ? indicadoresTabla(d.metricas) : indicadores(c.indicadores, d.metricas);
    if (modo === 'dashboard') html += accesos();
    const modelos = d.modelos || c.analisis.map((titulo) => d.principal?.titulo === titulo ? d.principal : modeloPendiente(titulo, c.columnas));
    const perspectiva = Math.min(s.perspectivas?.[s.seccion] || 0, Math.max(0, modelos.length - 1));
    if (modo === 'reportes') html += `<label class="q-campo an-perspectiva"><span>Perspectiva de análisis</span><select class="q-control" data-campo="perspectiva">${modelos.map((m,i)=>`<option value="${i}" ${i===perspectiva?'selected':''}>${e(m.titulo)} · ${m.total ?? 0}</option>`).join('')}</select></label>`;
    html += `<div class="an-graficos">${modelos.map((m, i) => modo === 'reportes' && i !== perspectiva ? '' : bloque(m, `${s.seccion}-${i}`, s)).join('')}</div>`;
    if (d.actuales) html += bloque(d.actuales, 'costos-actuales', s);
    if (modo === 'dashboard') {
      html += `<section class="q-panel"><h3 class="q-panel__titulo">Situación operativa actual</h3><div class="an-operacion">${(d.operacion || []).map(([t, n, destino]) => `<div><span>${e(t)}</span><strong>${n === null ? 'No disponible' : e(n)}</strong>${boton('Consultar ↗', 'navegar', `data-modulo="${destino === 'mermas' ? 'reportes' : destino}" data-destino="${destino === 'mermas' ? 'mermas' : destino === 'ventas' ? t==='Estado de caja'?'caja':'despacho' : ''}"`, 'q-btn--compacto')}</div>`).join('')}</div></section>`;
      if (d.stock) html += bloque(d.stock, 'stock', s);
      html += `<section class="q-panel"><h3 class="q-panel__titulo">Alertas reales de Inventario</h3><p class="q-ayuda">Misma fuente operativa · hasta diez alertas actuales, no filtradas por período.</p>${d.alertas === null || d.alertas === undefined ? '<p>Fuente no disponible.</p>' : d.alertas.length ? `<ul class="an-alertas">${d.alertas.map((r) => `<li><strong>${e(r.nombre)}</strong><span>${r.estado_stock === 'sin_stock' ? 'Agotado' : 'Stock bajo'} · ${e(r.stock_actual)} ${e(r.unidad_abreviatura)}</span></li>`).join('')}</ul>` : '<p>No hay alertas en esta consulta real.</p>'}</section>`;
      if (d.errores?.length) html += `<p class="an-aviso">${e(d.errores.join(' · '))}</p>`;
    } else if (s.seccion === 'resumen') html += `<nav class="an-accesos" aria-label="Reportes específicos">${Object.entries(reportes).filter(([id]) => id !== 'resumen').map(([id, c]) => boton(e(c.titulo) + ' ↗', 'seccion', `data-seccion="${id}"`, 'q-btn--compacto')).join('')}</nav>`;
    html += `<p class="q-ayuda">Los indicadores usan todo el filtro; gráfico y tabla muestran la misma página de cada conjunto. Exportaciones incluyen todos los registros y series tabuladas. ${e((d.notas||[]).join(' · '))}</p>`;
    $('contenido').innerHTML = html;
    if (objetivo?.accion || objetivo?.grafico) {
      const destino = [...$('contenido').querySelectorAll('button,select')].find((n) =>
        objetivo.grafico ? n.dataset.grafico === objetivo.grafico :
          n.dataset.an === objetivo.accion && n.dataset.key === objetivo.key && n.dataset.columna === objetivo.columna);
      destino?.focus({ preventScroll: true });
    }
  }
  async function cargar() {
    s.seleccion = {};
    clearTimeout(timer); controller?.abort(); controller = new AbortController();
    $('actualizar').disabled = false;
    const buscadorActivo = document.activeElement === $('q');
    const seleccion = buscadorActivo ? $('q').selectionStart : null;
    const actual = ++s.version, signal = controller.signal;
    try {
      compararRango(s.desde, s.hasta); controles();
      if (buscadorActivo && $('q')) { $('q').focus({ preventScroll: true }); $('q').setSelectionRange(seleccion, seleccion); }
    }
    catch (error) { $('estado').replaceChildren(crearEstado('validacion', { mensaje: error.message })); return; }
    const real = modo === 'dashboard' || fuentes.includes(s.seccion);
    if (!real) { s.datos = { metricas: {} }; render(); $('estado').textContent = 'Pendiente de integración · no se simulan lecturas ni resultados.'; return; }
    $('actualizar').disabled = true;
    const fin = iniciarCarga($('contenido'), { tipo: 'contenido', filas: 2 });
    try {
      const datos = modo === 'dashboard' ? await consultarDashboard(signal,s) : await consultarReporte(s, signal);
      if (signal.aborted || actual !== s.version) return;
      fin(); s.datos = datos;
      if (datos.principal) s.pagina = datos.principal.pagina;
      else if (datos.actuales) s.pagina = datos.actuales.pagina;
      controles(); render(); $('estado').textContent = `${datos.estado_datos==='sin_registros'?'Sin registros para el filtro. ':datos.estado_datos==='incompleta'?'Información parcialmente incompleta; consulta los alcances de cada indicador. ':''}${datos.fuente} Consulta: ${new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' })}.`;
    } catch (error) {
      if (!signal.aborted && actual === s.version) {
        fin(); s.datos = null;
        $('contenido').replaceChildren(crearEstado(error.status && error.status < 500 ? 'validacion' : 'conexion', { mensaje: error.message, accion: cargar, textoAccion: 'Reintentar lectura' }));
        $('estado').textContent = 'Consulta fallida. No se muestran resultados anteriores como actuales.';
      }
    } finally { fin(); if (actual === s.version) $('actualizar').disabled = false; }
  }
  async function detalleCompra(id, b) {
    titulo.textContent = 'Consulta de compra';
    detalleController?.abort(); detalleController = new AbortController(); const signal = detalleController.signal;
    foco = b; $('detalle-modal').showModal();
    const fin = iniciarCarga($('detalle'), { tipo: 'formulario' });
    try {
      const c = await apiCompras.obtener(id, signal); if (signal.aborted) return;
      fin(); $('detalle').innerHTML = `<h4>${e(c.codigo)} · ${e(c.proveedor_nombre)}</h4><p>${e(c.fecha)} · ${e(c.estado)} · ${e(formatoImporte(c.total_centimos / 100))}</p><div class="q-tabla-contenedor" role="region" aria-label="Detalle de compra" tabindex="0"><table class="q-tabla"><thead><tr><th>Artículo / presentación</th><th>Cantidad</th><th>Precio real</th><th>Subtotal</th><th>Recepción</th></tr></thead><tbody>${c.lineas.map((l) => `<tr><td>${e(l.articulo)} · ${e(l.presentacion)}</td><td>${e(l.cantidad)} presentaciones</td><td>${e(formatoImporte(l.precio_real_centimos / 100))}</td><td>${e(formatoImporte(l.subtotal_centimos / 100))}</td><td>${l.recibido_en ? e(l.recibido_en) : 'Pendiente'}</td></tr>`).join('')}</tbody></table></div><p class="q-ayuda">Snapshots de la compra; recepción no acredita pago.</p>${c.valoracion.length ? `<h4>Valoración registrada</h4><ul>${c.valoracion.map((v) => `<li>${e(c.lineas.find((l) => l.insumo_id === v.insumo_id)?.articulo)} · ${e(formatoCosto(v.costo_anterior))} → ${e(formatoCosto(v.costo_resultante))} / ${e(v.unidad_base)}</li>`).join('')}</ul>` : ''}`;
    } catch (error) { if (!signal.aborted) { fin(); $('detalle').replaceChildren(crearEstado('conexion', { mensaje: error.message })); } }
    finally { fin(); }
  }
  host.addEventListener('submit', (ev) => {
    if (ev.target !== $('form')) return; ev.preventDefault();
    s.desde = $('desde').value; s.hasta = $('hasta').value; s.periodo = $('periodo').value; s.pagina = 1; cargar();
  });
  host.addEventListener('change', (ev) => {
    if (ev.target.dataset.campo === 'perspectiva') { s.perspectivas ||= {}; s.perspectivas[s.seccion] = Number(ev.target.value); render(); return; }
    if (ev.target.dataset.fila) { s.seleccion ||= {}; s.seleccion[ev.target.dataset.fila] = ev.target.checked; ev.target.closest('tr').classList.toggle('an-seleccionada',ev.target.checked); return; }
    if (ev.target.dataset.grafico) { s.tipos[ev.target.dataset.grafico] = ev.target.value; s.vistas[ev.target.dataset.grafico] = 'grafico'; render(); return; }
    const campo = ev.target.dataset.campo;
    if (campo === 'periodo') { s.periodo = ev.target.value; if (s.periodo !== 'personalizado') Object.assign(s, rango(s.periodo)); s.pagina = 1; cargar(); }
    if (['desde', 'hasta'].includes(campo)) { s[campo] = ev.target.value; s.periodo = 'personalizado'; $('periodo').value = s.periodo; controller?.abort(); $('estado').textContent = 'Rango modificado: pulsa Actualizar para consultar.'; $('contenido').replaceChildren(); $('actualizar').disabled = false; }
    if (campo === 'grupo' || campo === 'comparar') { s[campo] = campo === 'comparar' ? ev.target.checked : ev.target.value; cargar(); }
    if (campo === 'f-estado') { filtroActual(s).estado = ev.target.value; s.pagina = 1; cargar(); }
    if (['categoria_id','tipo'].includes(campo)) {filtroActual(s)[campo]=ev.target.value;s.paginasModelos={};cargar();}
  });
  host.addEventListener('input', (ev) => {
    if (ev.target.dataset.campo !== 'q') return;
    filtroActual(s).q = ev.target.value; s.pagina = 1; clearTimeout(timer); controller?.abort();
    $('contenido').replaceChildren(); $('estado').textContent = 'Búsqueda modificada…'; timer = setTimeout(cargar, 300);
  });
  host.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-an]'); if (!b) return;
    const a = b.dataset.an, key = b.dataset.key;
    if (a === 'seccion' && reportes[b.dataset.seccion]) { s.seccion = b.dataset.seccion; s.pagina = 1; s.seleccion={}; cargar(); }
    if (a === 'vista') { s.vistas[key] = (s.vistas[key] || (modo==='reportes'?'tabla':'grafico')) === 'tabla' ? 'grafico' : 'tabla'; render(); }
    if (a === 'ordenar') { const anterior = s.ordenes[key]; s.ordenes[key] = { key: b.dataset.columna, direccion: anterior?.key === b.dataset.columna ? -anterior.direccion : 1 }; render(); }
    if (a === 'pagina') { s.pagina += Number(b.dataset.delta); cargar(); }
    if (a === 'pagina-local') {s.paginasModelos ||= {};s.paginasModelos[key]=(s.paginasModelos[key]||1)+Number(b.dataset.delta);render();}
    if (a === 'limpiar') { s.periodo = 'mes'; Object.assign(s, rango('mes')); s.comparar = false; s.grupo = 'dia'; s.filtros[s.seccion] = { q: '', estado: '' }; s.pagina = 1; cargar(); }
    if (a === 'reportes') navegar('reportes', { seccion: 'resumen' });
    if (a === 'navegar') navegar(b.dataset.modulo, b.dataset.modulo === 'reportes' ? { seccion: b.dataset.destino } : { apartado: b.dataset.destino });
    if (a === 'compra') detalleCompra(Number(b.dataset.id), b);
    if (a === 'detalle-fila') {
      const indice = Number(key.slice(key.lastIndexOf('-')+1)), m = s.datos?.modelos?.[indice], r = m?.filas[Number(b.dataset.indice)];
      if (r?.compra_id) { detalleCompra(r.compra_id,b); return; }
      if (r) {
        foco=b; titulo.textContent=m.titulo;
        $('detalle').innerHTML=`<dl>${m.columnas.map((c)=>`<dt>${e(c.label)}</dt><dd>${e(valor(r[c.key],c.tipo))}</dd>`).join('')}</dl><p class="q-ayuda">${e(m.alcance)}</p>`;
        $('detalle-modal').showModal();
      }
    }
    if (a === 'cerrar-detalle') $('detalle-modal').close();
    if (a === 'exportar') exportar(b);
  });
  async function exportar(b) {
    if (exportando) return;
    if (!s.datos?.modelos) { toast('Consulta primero un reporte disponible.', 'advertencia'); return; }
    const formato = b.dataset.formato, seccion = s.seccion;
    const params = new URLSearchParams({ ...filtroActual(s), desde:s.desde, hasta:s.hasta, grupo:s.grupo, comparar:String(s.comparar), ordenes:JSON.stringify(s.ordenes) });
    const ventana = formato === 'html' ? window.open('about:blank', '_blank') : null;
    if (formato === 'html' && !ventana) { toast('Permite abrir la vista de impresión en el navegador.', 'advertencia'); return; }
    if (ventana) { ventana.opener = null; ventana.document.title = 'QENTE · Preparando impresión'; ventana.document.body.textContent = 'Generando el reporte completo…'; }
    exportando = true; const fin = ocuparBoton(b, 'Generando…');
    try {
      const respuesta = await fetch(`/api/admin/reportes/${seccion}/exportar/${formato}?${params}`, { credentials: 'same-origin' });
      if (!respuesta.ok) {
        const error = await respuesta.json().catch(() => null);
        throw new Error(error?.error || `No se pudo generar el reporte (${respuesta.status}).`);
      }
      const archivo = await respuesta.blob(), url = URL.createObjectURL(archivo);
      if (ventana?.closed) { URL.revokeObjectURL(url); toast('Reporte generado; la vista de impresión fue cerrada.', 'info'); return; }
      if (ventana && !ventana.closed) ventana.location.replace(url);
      else {
        const enlace = document.createElement('a'); enlace.href = url; enlace.download = `QENTE-${seccion}.${formato}`;
        document.body.append(enlace); enlace.click(); enlace.remove();
      }
      // Solo limpieza de memoria; no retrasa la consulta ni la descarga.
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast(formato === 'html' ? 'Reporte generado. Imprime desde la nueva vista.' : 'Archivo generado; descarga solicitada al navegador.', 'exito');
    } catch (error) { if (ventana && !ventana.closed) ventana.close(); toast(error.message, 'error'); }
    finally { exportando = false; fin(); }
  }
  $('detalle-modal').addEventListener('close', () => { detalleController?.abort(); if (foco?.isConnected) foco.focus(); });
  return { abrir: (contexto) => {
    if (modo === 'reportes' && contexto?.seccion && reportes[contexto.seccion]) s.seccion = contexto.seccion;
    try { aplicarContexto(s, contexto); } catch (error) { $('estado').replaceChildren(crearEstado('validacion', { mensaje: error.message })); return; }
    cargar();
  }, limpiar: () => { controller?.abort(); detalleController?.abort(); clearTimeout(timer); s = crearEstadoAnalitico(modo); $('contenido').replaceChildren(); } };
}
