import { apiComplementos as api } from './api.js?v=qente-009-fix-02';
import { escapar, toast } from './util.js?v=qente-ui-final-01';
import { formatoCosto } from './costos-formato.js?v=qente-ui-costos-01';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-final-01';
const e = (v) => escapar(String(v ?? '')).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const b = (t, a, extra = '') => `<button type="button" class="q-btn q-btn--compacto" data-cs="${a}" ${extra}>${t}</button>`;
export function crearComplementos(host) {
  const $ = (id) => host.querySelector(`#cs-${id}`);
  let catalogos, articulo = null, editada = null, paginaA = 1, paginaR = 1, articulos = [], relaciones = [], ocupado = false, inicial = '', timer;
  const solicitudes = new Map();
  host.innerHTML = `<section class="q-panel"><h3 class="q-panel__titulo">Complementos de servicio</h3><p class="q-ayuda">Asignación explícita por categoría comercial. Cantidad obligatoria por producto, no por pedido. Configurar no descuenta stock.</p>
    <div id="cs-carga"></div><label class="q-campo"><span>Categoría comercial *</span><select id="cs-categoria" class="q-control"><option value="">Selecciona una categoría</option></select></label>
    <div id="cs-editor" hidden><div class="q-filtros"><label class="q-campo"><span>Buscar artículo por nombre</span><input id="cs-q" class="q-control" type="search" maxlength="150" autocomplete="off"></label><label class="q-campo"><span>Categoría de inventario</span><select id="cs-inventario" class="q-control"><option value="">Todas</option></select></label></div>
    <div id="cs-articulos"></div><nav id="cs-pag-articulos" class="q-paginacion" aria-label="Paginación de artículos"></nav>
    <form id="cs-form" class="q-panel"><h4 id="cs-seleccion" class="q-panel__titulo">Selecciona un artículo</h4><div class="q-grupo"><label class="q-campo"><span>Cantidad por producto *</span><input id="cs-cantidad" class="q-control" type="number" min="0" max="1000000000000" step="any" required></label><label class="q-campo"><span>Unidad *</span><select id="cs-unidad" class="q-control" required></select></label></div><div id="cs-error"></div><div class="q-acciones"><button type="submit" id="cs-guardar" class="q-btn q-btn--principal" disabled>Relacionar complemento</button>${b('Cancelar edición', 'cancelar')}</div></form>
    <h4 class="q-panel__titulo">Complementos configurados</h4><div id="cs-relaciones"></div><nav id="cs-pag-relaciones" class="q-paginacion" aria-label="Paginación de relaciones"></nav></div></section>`;
  const huella = () => JSON.stringify([articulo?.id, $('cantidad').value, $('unidad').value]);
  const modificado = () => articulo && inicial !== huella();
  function limpiar() { articulo = editada = null; $('seleccion').textContent = 'Selecciona un artículo'; $('cantidad').value = ''; $('unidad').replaceChildren(); $('guardar').disabled = true; $('guardar').textContent = 'Relacionar complemento'; $('error').replaceChildren(); inicial = huella(); }
  async function leer(clave, nodo, fn, pintar) {
    solicitudes.get(clave)?.abort(); const c = new AbortController(); solicitudes.set(clave, c);
    const fin = iniciarCarga(nodo, { tipo: 'listado', filas: 3 });
    try { const d = await fn(c.signal); if (!c.signal.aborted) { fin(); pintar(d); } }
    catch (error) { if (!c.signal.aborted) { fin(); nodo.replaceChildren(crearEstado('conexion', { mensaje: error.message, accion: () => leer(clave, nodo, fn, pintar), textoAccion: 'Reintentar' })); } }
    finally { fin(); }
  }
  const paginacion = (d, tipo) => `${b('Anterior', `${tipo}-anterior`, d.pagina <= 1 ? 'disabled' : '')}<span>${d.total} resultados · ${d.pagina} / ${d.paginas} · 5 por página</span>${b('Siguiente', `${tipo}-siguiente`, d.pagina >= d.paginas ? 'disabled' : '')}`;
  function buscar() {
    const params = { q: $('q').value.trim(), categoria_id: $('categoria').value, pagina: paginaA };
    if ($('inventario').value) params.categoria_inventario_id = $('inventario').value;
    leer('articulos', $('articulos'), (s) => api.articulos(params, s), (d) => {
      articulos = d.datos; paginaA = d.pagina;
      $('articulos').innerHTML = `<div class="q-tabla-contenedor" role="region" aria-label="Artículos de inventario" tabindex="0"><table class="q-tabla"><thead><tr><th>Artículo</th><th>Unidad base</th><th>Relación</th></tr></thead><tbody>${articulos.map((i) => {
        const r = d.relacionados.find((r) => r.insumo_id === i.id && r.estado);
        const inactiva = d.relacionados.some((r) => r.insumo_id === i.id && !r.estado);
        return `<tr><td>${e(i.nombre)}</td><td>${e(i.unidad_base)}</td><td>${r ? '<span class="q-estado q-tono--exito">✓ Ya relacionado</span>' : `${inactiva ? '<span class="q-estado q-tono--neutral">Relación inactiva existente</span>' : ''}${b('Seleccionar', 'elegir', `data-id="${i.id}"`)}`}</td></tr>`;
      }).join('')}</tbody></table></div>`;
      if (!d.total) $('articulos').append(crearEstado('sin-coincidencias', { mensaje: 'No hay artículos activos para esta búsqueda.' }));
      $('pag-articulos').innerHTML = paginacion(d, 'articulos');
    });
  }
  function listar() {
    leer('relaciones', $('relaciones'), (s) => api.listar({ categoria_id: $('categoria').value, pagina: paginaR }, s), (d) => {
      relaciones = d.datos; paginaR = d.pagina;
      $('relaciones').innerHTML = `<div class="q-tabla-contenedor" role="region" aria-label="Complementos configurados" tabindex="0"><table class="q-tabla"><thead><tr><th>Artículo</th><th>Cantidad / producto</th><th>Costo estimado</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${relaciones.map((r) => `<tr class="${r.estado ? '' : 'q-fila--inactiva'}"><td>${e(r.articulo)}</td><td>${e(r.cantidad)} ${e(r.unidad)}<small class="q-ayuda"> · ${e(r.cantidad_base ?? 'No convertible')} ${e(r.unidad_base)}</small></td><td>${e(formatoCosto(r.costo))}</td><td><span class="q-estado q-tono--${r.estado ? 'exito' : 'neutral'}">${r.estado ? 'Activo' : 'Inactivo'}</span>${r.errores.length ? `<p class="q-ayuda">${e(r.errores.join('. '))}</p>` : ''}</td><td><div class="q-acciones">${b('Editar', 'editar', `data-id="${r.id}"`)}${b(r.estado ? 'Desactivar' : 'Reactivar', 'estado', `data-id="${r.id}"`)}</div></td></tr>`).join('')}</tbody></table></div>`;
      if (!d.total) $('relaciones').append(crearEstado('vacio', { mensaje: 'Sin complementos configurados para esta categoría. No se asignan automáticamente.' }));
      $('pag-relaciones').innerHTML = paginacion(d, 'relaciones');
    });
  }
  function elegir(i, r = null) {
    if (modificado() && !confirm('¿Descartar la edición de complemento sin guardar?')) return;
    articulo = i; editada = r; $('seleccion').textContent = i.nombre;
    const unidades = i.unidades || catalogos.unidades;
    $('unidad').innerHTML = unidades.map((u) => `<option value="${u.id}">${e(u.nombre)} (${e(u.abreviatura)})</option>`).join('');
    $('unidad').value = r?.unidad_medida_id ?? i.unidad_medida_id;
    $('cantidad').value = r?.cantidad ?? ''; $('guardar').disabled = false; $('guardar').textContent = r ? 'Guardar relación' : 'Relacionar complemento';
    $('error').replaceChildren(); inicial = huella(); $('cantidad').focus();
  }
  $('categoria').addEventListener('change', () => {
    if (ocupado) return;
    if (modificado() && !confirm('¿Descartar la edición actual al cambiar de categoría?')) { $('categoria').value = $('categoria').dataset.anterior || ''; return; }
    $('categoria').dataset.anterior = $('categoria').value; limpiar();
    for (const c of solicitudes.values()) c.abort(); clearTimeout(timer);
    $('editor').hidden = !$('categoria').value; paginaA = paginaR = 1;
    if (!$('editor').hidden) { buscar(); listar(); }
  });
  for (const id of ['q', 'inventario']) $(id).addEventListener(id === 'q' ? 'input' : 'change', () => {
    solicitudes.get('articulos')?.abort(); clearTimeout(timer); paginaA = 1; timer = setTimeout(buscar, 300);
  });
  $('form').addEventListener('submit', async (ev) => {
    ev.preventDefault(); if (ocupado || !articulo || !$('form').reportValidity()) return;
    if (!(Number($('cantidad').value) > 0)) { $('error').replaceChildren(crearEstado('validacion', { mensaje: 'La cantidad debe ser positiva.' })); return; }
    const fin = ocuparBoton($('guardar'), 'Guardando…');
    const datos = { categoria_id: Number($('categoria').value), insumo_id: articulo.id, cantidad: Number($('cantidad').value), unidad_medida_id: Number($('unidad').value), version: editada?.version };
    const controles = [...host.querySelectorAll('input,select,button')].filter((n) => n !== $('guardar')).map((n) => [n, n.disabled]);
    ocupado = true; controles.forEach(([n]) => { n.disabled = true; });
    try { await api.guardar(editada?.id ?? null, datos); limpiar(); buscar(); listar(); toast('Complemento guardado. Existencias sin cambios.', 'exito'); }
    catch (error) { $('error').replaceChildren(crearEstado('validacion', { mensaje: error.message })); }
    finally { ocupado = false; controles.forEach(([n, disabled]) => { if (n.isConnected) n.disabled = disabled; }); fin(); $('guardar').disabled = !articulo; $('guardar').textContent = editada ? 'Guardar relación' : 'Relacionar complemento'; }
  });
  host.addEventListener('click', async (ev) => {
    const n = ev.target.closest('[data-cs]'); if (!n || ocupado) return;
    const a = n.dataset.cs, id = Number(n.dataset.id);
    if (a === 'elegir') elegir(articulos.find((i) => i.id === id));
    if (a === 'cancelar' && (!modificado() || confirm('¿Descartar la edición sin guardar?'))) limpiar();
    if (a === 'editar') { const r = relaciones.find((r) => r.id === id); elegir({ id: r.insumo_id, nombre: r.articulo, unidad_medida_id: r.unidad_medida_id }, r); }
    if (a === 'estado') {
      const r = relaciones.find((r) => r.id === id);
      if (!confirm(`¿${r.estado ? 'Desactivar' : 'Reactivar'} «${r.articulo}» en esta categoría?`)) return;
      ocupado = true; const fin = ocuparBoton(n);
      const controles = [...host.querySelectorAll('input,select,button')].filter((c) => c !== n).map((c) => [c, c.disabled]);
      controles.forEach(([c]) => { c.disabled = true; });
      try { await api.estado(id, { estado: r.estado ? 0 : 1, version: r.version }); buscar(); listar(); toast('Estado del complemento actualizado.', 'exito'); }
      catch (error) { $('error').replaceChildren(crearEstado('validacion', { mensaje: error.message })); }
      finally { ocupado = false; controles.forEach(([c, disabled]) => { if (c.isConnected) c.disabled = disabled; }); fin(); }
    }
    if (/^(articulos|relaciones)-(anterior|siguiente)$/.test(a)) {
      const delta = a.endsWith('anterior') ? -1 : 1;
      if (a.startsWith('articulos')) { paginaA += delta; buscar(); } else { paginaR += delta; listar(); }
    }
  });
  window.addEventListener('beforeunload', (ev) => { if (modificado() || ocupado) { ev.preventDefault(); ev.returnValue = ''; } });
  return { cargar: () => {
    if (catalogos) { if ($('categoria').value) { buscar(); listar(); } return; }
    leer('catalogos', $('carga'), (s) => api.catalogos(s), (d) => {
      catalogos = d; $('carga').replaceChildren();
      $('categoria').innerHTML = '<option value="">Selecciona una categoría</option>' + d.categorias.map((c) => `<option value="${c.id}" ${c.estado ? '' : 'disabled'}>${e(c.nombre)}${c.estado ? '' : ' (inactiva)'}</option>`).join('');
      $('inventario').innerHTML = '<option value="">Todas</option>' + d.categorias_inventario.map((c) => `<option value="${c.id}">${e(c.nombre)}</option>`).join('');
    });
  } };
}
