// Formulario independiente: artículo → ofertas → condiciones → líneas → compras agrupadas.
import { apiProveedores as proveedores, apiCompras as compras, apiInventario } from './api.js?v=qente-008-fix-01';
import { toast } from './util.js?v=qente-ui-003';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-003';
import { e, dinero, numero, btn, campo, modalidades, diasTexto, fechaHora, condicionesHtml, detalleHtml } from './compras-vistas.js?v=qente-008-fix-01';

export function crearAdquisicion(host, alGuardar) {
  const $ = (id) => document.getElementById(`adq-${id}`);
  let lineas = [], paginaA = 1, paginaL = 1, paginaO = 1, paginaP = 1, articulos = [], ofertas = [], candidatos = [];
  let totalA = 0, paginasA = 1, seleccionado = null, config = null, editada = null, unidades = [];
  let inicial = '', foco = null, revision = null, intento = null, ocupado = false, contextoCfg = '';
  let timerA, timerO, timerP, permitirRecepcion = false;
  let versionConfig = 0;
  let scrollEdicion = 0;
  const solicitudes = new Map(), comprobantes = new Map();
  host.innerHTML = `<dialog id="adq-modal" class="q-ui q-modal q-modal--animado compras-modal compras-adquisicion" aria-labelledby="adq-titulo">
    <header class="q-modal__encabezado"><div><p class="compras-kicker">Adquisición · artículo primero</p><h3 id="adq-titulo" class="q-modal__titulo">Nueva adquisición</h3><p class="q-ayuda">Compara condiciones y genera compras independientes sin perder tu selección.</p></div>${btn('✕', 'adq-cerrar', 'q-cierre', 'aria-label="Volver al listado conservando el borrador"')}</header>
    <div class="q-modal__contenido" id="adq-edicion">
      <div class="compras-cabecera"><span id="adq-estado" class="q-estado q-tono--info">Borrador de adquisición</span><div class="q-acciones">${btn('Volver al listado', 'adq-cerrar')}${btn('Descartar borrador', 'adq-descartar', 'q-btn--destructivo')}</div></div>
      <div class="compras-layout"><div class="compras-pila">
        <section class="q-panel"><h4 class="q-panel__titulo">1. Buscar artículos</h4>${campo('adq-q', 'Artículo de Inventario', 'search', 'maxlength="150" placeholder="Empieza escribiendo el nombre…" autocomplete="off"')}
        </section>
        <details class="q-panel"><summary>Filtrar y ordenar ofertas · opcional</summary><p class="q-ayuda">Se aplican al artículo desplegado. Las líneas incorporadas permanecen en el borrador.</p>
          <div class="q-grupo">${campo('adq-f-proveedor', 'Proveedor (opcional)', 'search', 'maxlength="150" placeholder="Todos los proveedores"')}
          <div class="q-campo"><label for="adq-f-modalidad">Modalidad</label><select id="adq-f-modalidad" class="q-control"><option value="">Todas</option>${Object.entries(modalidades).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
          <div class="q-campo"><label for="adq-f-orden">Ordenar ofertas</label><select id="adq-f-orden" class="q-control"><option value="equivalente">Menor costo por unidad base</option><option value="precio">Menor precio de presentación</option><option value="tiempo">Menor tiempo estimado a domicilio</option><option value="proveedor">Nombre del proveedor</option></select></div>
          ${campo('adq-f-min', 'Precio mínimo por presentación (S/)', 'number', 'min="0" step="0.01"')}${campo('adq-f-max', 'Precio máximo por presentación (S/)', 'number', 'min="0" step="0.01"')}</div>
          ${btn('Limpiar filtros', 'adq-limpiar-filtros', 'q-btn--compacto')}<p class="q-ayuda">Costos equivalentes: solo entre ofertas del mismo artículo. Precios/plazos desconocidos van al final; un rango de precio excluye precios desconocidos.</p>
        </details>
        <section class="q-panel"><h4 class="q-panel__titulo">Artículos coincidentes</h4><div id="adq-articulos" class="compras-resultados"></div><nav id="adq-pag-articulos" class="q-paginacion" aria-label="Paginación de artículos"></nav></section>
        <form id="adq-config" class="q-panel q-formulario" hidden aria-labelledby="adq-config-titulo">
          <div class="compras-cabecera"><h4 id="adq-config-titulo" class="q-panel__titulo" tabindex="-1">2. Condiciones de adquisición</h4>${btn('Cerrar condiciones', 'adq-cerrar-config')}</div>
          <div id="adq-cfg-proveedor"></div><div id="adq-manual-proveedor" hidden>${campo('adq-p-q', 'Seleccionar proveedor activo', 'search', 'maxlength="150" placeholder="Busca por nombre…"')}<div id="adq-proveedores" class="compras-resultados"></div></div>
          <div class="q-grupo"><div class="q-campo"><label for="adq-cfg-modalidad">Modalidad de adquisición *</label><select id="adq-cfg-modalidad" class="q-control" required></select></div>
          ${campo('adq-cfg-presentacion', 'Presentación de abastecimiento *', 'text', 'required maxlength="150"')}
          ${campo('adq-cfg-contenido', 'Cantidad contenida por presentación *', 'number', 'required min="0" max="1000000000000" step="any"')}
          <div class="q-campo"><label for="adq-cfg-unidad">Unidad del contenido *</label><select id="adq-cfg-unidad" class="q-control" required></select></div>
          ${campo('adq-cfg-cantidad', 'Cantidad adquirida de presentaciones *', 'number', 'required min="0" max="1000000000000" step="any"')}
          ${campo('adq-cfg-ref', 'Precio referencial por presentación', 'text', 'readonly')}
          ${campo('adq-cfg-precio', 'Precio real por presentación (S/) *', 'number', 'required min="0" max="1000000000" step="0.01"')}
          ${campo('adq-cfg-dias', 'Entrega estimada a domicilio (días, opcional)', 'number', 'min="0" max="1000000000000" step="any"')}</div>
          <div id="adq-cfg-condiciones"></div><div id="adq-cfg-resumen" class="compras-elegido" aria-live="polite"></div>
          <p class="q-ayuda">Desconocido no es cero. Personalizar nombre/contenido/unidad desvincula la oferta, sin modificar Proveedores.</p>
          <div id="adq-cfg-error" role="alert" class="compras-error" hidden></div>
          <div class="q-formulario__acciones">${btn('Cancelar', 'adq-cerrar-config')}<button type="submit" class="q-btn q-btn--principal">Incorporar a las líneas</button></div>
        </form>
        <section class="q-panel"><h4 class="q-panel__titulo">3. Líneas de compra</h4><p class="q-ayuda">Cada presentación se selecciona independientemente. Modifica cantidad o precio sin volver a agregarla.</p><div id="adq-lineas" class="compras-lineas"></div><nav id="adq-pag-lineas" class="q-paginacion" aria-label="Paginación de líneas"></nav></section>
        <section class="q-panel q-formulario"><h4 class="q-panel__titulo">4. Fecha y observaciones generales</h4>${campo('adq-fecha', 'Fecha de compra *', 'date', 'required')}<div class="q-campo"><label for="adq-observaciones">Observaciones (opcional)</label><textarea id="adq-observaciones" class="q-control" maxlength="2000"></textarea></div></section>
      </div><aside class="q-panel compras-resumen" aria-label="Resumen de adquisición"><h4 class="q-panel__titulo">Resumen de adquisición</h4><div id="adq-resumen"></div><div id="adq-error" class="compras-error" role="alert" hidden></div>
        <div class="q-acciones">${btn('Registrar compras', 'adq-revisar', 'q-btn--principal')}${btn('Registrar y recibir…', 'adq-revisar-recibir')}</div><p class="q-ayuda">Una compra por proveedor/modalidad/condición de entrega. Antes de recibir elegirás los grupos físicamente recibidos; ninguna estimación los marca como recibidos.</p>
      </aside></div>
    </div>
    <div id="adq-revision" class="q-modal__contenido compras-pila" hidden><div class="compras-cabecera"><h4 id="adq-revision-titulo" class="q-panel__titulo" tabindex="-1">Revisar adquisición</h4>${btn('← Volver a editar', 'adq-volver')}</div><div id="adq-revision-estado"></div><div id="adq-revision-grupos" class="compras-pila"></div><div class="q-modal__pie">${btn('Volver a editar', 'adq-volver')}${btn('Confirmar adquisición', 'adq-confirmar', 'q-btn--principal', 'id="adq-confirmar" disabled')}</div></div>
  </dialog>`;

  function abortar(clave) { solicitudes.get(clave)?.abort(); }
  async function leer(clave, nodo, fn, pintar) {
    abortar(clave); const c = new AbortController(); solicitudes.set(clave, c);
    const fin = iniciarCarga(nodo, { tipo: 'listado', filas: 3 });
    try { const d = await fn(c.signal); if (!c.signal.aborted) { fin(); pintar(d); } }
    catch (error) {
      if (!c.signal.aborted) { fin(); nodo.replaceChildren(crearEstado(error.status && error.status < 500 ? 'validacion' : 'conexion', { mensaje: error.message,
        accion: () => leer(clave, nodo, fn, pintar), textoAccion: 'Reintentar consulta' })); }
    } finally { fin(); if (solicitudes.get(clave) === c) solicitudes.delete(clave); }
  }
  const navegar = (p, paginas, tipo, total) => `${btn('Anterior', `adq-${tipo}-anterior`, '', p <= 1 ? 'disabled' : '')}<span class="q-contador">${total} resultados · ${p} / ${paginas} · 5 por página</span>${btn('Siguiente', `adq-${tipo}-siguiente`, '', p >= paginas ? 'disabled' : '')}`;
  const subtotal = (l) => {
    if (l.cantidad === '' || l.precio === '') return null;
    const n = Number(l.cantidad), p = Number(l.precio), v = n * p;
    return n > 0 && n <= 1e12 && p >= 0 && p <= 1e9 && Number.isFinite(v) && v <= 1e9 ? v : null;
  };
  const claveGrupo = (l) => JSON.stringify([l.proveedor.id, l.modalidad, l.modalidad === 'domicilio' ? l.dias ?? null : null]);
  function grupos() {
    const map = new Map();
    for (const l of lineas) {
      const key = claveGrupo(l);
      if (!map.has(key)) map.set(key, { key, proveedor: l.proveedor, modalidad: l.modalidad, dias: l.modalidad === 'domicilio' ? l.dias : null, lineas: [] });
      map.get(key).lineas.push(l);
    }
    return [...map.values()];
  }
  function payload() {
    return { fecha: $('fecha').value, observaciones: $('observaciones').value, grupos: grupos().map((g) => ({
      proveedor_id: g.proveedor.id, modalidad: g.modalidad, comprobante: comprobantes.get(g.key) || '', recibir: false,
      lineas: g.lineas.map((l) => ({ insumo_id: l.articulo.id, oferta_id: l.ofertaId, oferta_version: l.ofertaVersion,
        presentacion: l.presentacion, contenido: Number(l.contenido), unidad_medida_id: Number(l.unidadId), cantidad: Number(l.cantidad),
        precio_real: l.precio, entrega_estimada_dias: l.dias ?? null, observacion: l.nota || '' })),
    })) };
  }
  function conCambios() {
    return Boolean(intento || inicial && JSON.stringify(payload()) !== inicial ||
      !$('config').hidden && contextoCfg !== huellaCfg());
  }
  function huellaCfg() {
    return JSON.stringify([...$('config').querySelectorAll('input,select')].filter((n) => n.type !== 'search').map((n) => [n.id, n.value]));
  }
  function limpiar() {
    versionConfig++;
    for (const c of solicitudes.values()) c.abort();
    clearTimeout(timerA); clearTimeout(timerO); clearTimeout(timerP);
    lineas = []; editada = null; config = null; seleccionado = null; inicial = ''; comprobantes.clear();
    paginaA = paginaL = paginaO = 1; revision = null;
    for (const id of ['q', 'f-proveedor', 'f-min', 'f-max', 'observaciones']) $(id).value = '';
    $('f-modalidad').value = ''; $('f-orden').value = 'equivalente'; $('config').hidden = true;
    const hoy = new Date(); $('fecha').value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    $('error').hidden = true; $('revision').hidden = true; $('edicion').hidden = false;
  }
  async function abrir(b) {
    foco = b; $('titulo').textContent = editada ? `Editar ${editada.codigo}` : 'Nueva adquisición';
    $('estado').textContent = editada ? 'Edición de compra pendiente · un solo grupo' : 'Borrador multiproveedor · sin registrar';
    $('revision').hidden = true; $('edicion').hidden = false;
    if (!$('modal').open) $('modal').showModal();
    if (!unidades.length) {
      try { unidades = (await apiInventario.catalogos()).unidades; }
      catch { $('error').textContent = 'No se pudo cargar el catálogo de unidades. Los artículos consultados ofrecen sus unidades compatibles.'; $('error').hidden = false; }
    }
    if (!$('modal').open) return;
    if (!inicial) inicial = JSON.stringify(payload());
    renderLineas(); cargarArticulos(); $('q').focus();
  }
  function cargarArticulos() {
    $('articulos').inert = false;
    seleccionado = null; abortar('ofertas');
    const solicitada = paginaA, params = { q: $('q').value.trim(), pagina: Math.ceil(paginaA / 2) };
    leer('articulos', $('articulos'), (s) => proveedores.articulos(params, s), (d) => {
      totalA = d.total; paginasA = Math.max(1, Math.ceil(d.total / 5)); paginaA = Math.min(solicitada, paginasA);
      const inicio = ((paginaA - 1) % 2) * 5; articulos = d.datos.slice(inicio, inicio + 5);
      renderArticulos(); $('pag-articulos').innerHTML = navegar(paginaA, paginasA, 'articulos', totalA);
    });
  }
  function renderArticulos() {
    $('articulos').innerHTML = articulos.map((a) => `<article class="compras-articulo q-panel">
      <div class="compras-cabecera"><div><h5>${e(a.nombre)}</h5><p class="q-ayuda">Unidad base: ${e(a.unidad_base)} · ${lineas.filter((l) => l.articulo.id === a.id).length} presentaciones incorporadas</p></div><div class="q-acciones">${btn(seleccionado?.id === a.id ? 'Ocultar ofertas' : 'Comparar ofertas', 'adq-articulo', '', `data-id="${a.id}" aria-expanded="${seleccionado?.id === a.id}"`)}${btn('Adquirir sin oferta', 'adq-manual', 'q-btn--compacto', `data-id="${a.id}"`)}</div></div>
      ${seleccionado?.id === a.id ? '<div id="adq-ofertas" class="compras-resultados"></div>' : ''}</article>`).join('');
    if (!articulos.length) $('articulos').append(crearEstado('sin-coincidencias', { mensaje: 'No hay artículos activos que coincidan con la búsqueda.' }));
  }
  function cargarOfertas() {
    if (!seleccionado || !$('ofertas')) return;
    $('ofertas').inert = false;
    const params = { comparar: '1', insumo_id: seleccionado.id, pagina: paginaO, q_proveedor: $('f-proveedor').value.trim(),
      modalidad: $('f-modalidad').value, orden: $('f-orden').value };
    if ($('f-min').value) params.precio_min = $('f-min').value;
    if ($('f-max').value) params.precio_max = $('f-max').value;
    leer('ofertas', $('ofertas'), (s) => proveedores.ofertasDisponibles(params, s), (d) => {
      ofertas = d.datos; paginaO = d.pagina;
      $('ofertas').innerHTML = ofertas.map((o) => {
        const agregada = lineas.some((l) => l.ofertaId === o.id), modos = Object.keys(modalidades).filter((m) => o[m]);
        return `<article class="compras-oferta ${agregada ? 'compras-oferta--agregada' : ''}"><div class="compras-cabecera"><div><h6>${e(o.proveedor)}</h6><strong class="compras-oferta-nombre">${e(o.presentacion)}</strong><p>${numero(o.cantidad)} ${e(o.unidad_ingresada)} · ${numero(o.cantidad_base)} ${e(o.unidad_base)}</p></div>${agregada ? '<span class="q-estado q-tono--exito">✓ Agregada</span>' : btn('Seleccionar presentación', 'adq-oferta', 'q-btn--principal', `data-id="${o.id}"`)}</div>
          <dl class="compras-oferta-datos"><div><dt>Precio referencial</dt><dd>${dinero(o.precio_centimos === null ? null : o.precio_centimos / 100)}</dd></div><div><dt>Equivalente / ${e(o.unidad_base)}</dt><dd>${o.precio_por_base === null ? 'Desconocido' : `S/ ${numero(o.precio_por_base)}`}</dd></div><div><dt>Modalidades</dt><dd>${modos.map((m) => modalidades[m]).join(' · ')}</dd></div></dl>
          <p class="q-ayuda">Referencia actualizada: ${e(fechaHora(o.precio_actualizado_en))}</p>
          <details><summary>Condiciones y canales de adquisición</summary>${modos.map((m) => `<h6>${modalidades[m]}</h6>${condicionesHtml(m, o, o.entrega_estimada_dias)}`).join('')}${o.observaciones ? `<p class="compras-comentario">${e(o.observaciones)}</p>` : ''}</details>
          ${agregada ? btn('Modificar cantidad en líneas', 'adq-ir-linea', 'q-btn--compacto', `data-id="${o.id}"`) : ''}</article>`;
      }).join('') + `<nav class="q-paginacion" aria-label="Paginación de ofertas">${navegar(d.pagina, d.paginas, 'ofertas', d.total)}</nav>`;
      if (!ofertas.length) $('ofertas').prepend(crearEstado('sin-coincidencias', { mensaje: 'No hay ofertas disponibles para estos filtros. Puedes adquirir el artículo sin una oferta previa.' }));
    });
  }
  function elegirConfiguracion(a, o = null, linea = null) {
    if (!$('config').hidden && contextoCfg !== huellaCfg() && !confirm('¿Descartar las condiciones no incorporadas para seleccionar otra presentación?')) return false;
    versionConfig++;
    config = { articulo: a, oferta: o, proveedor: o ? { ...o, id: o.proveedor_id, nombre: o.proveedor } : linea?.proveedor || null, linea };
    $('config').hidden = false; $('cfg-error').hidden = true; $('manual-proveedor').hidden = Boolean(o || linea);
    $('config-titulo').textContent = `${linea ? 'Editar' : 'Incorporar'} · ${a.nombre}`;
    const opciones = a.unidades || unidades;
    $('cfg-unidad').innerHTML = opciones.map((u) => `<option value="${u.id}">${e(u.nombre)} (${e(u.abreviatura)})</option>`).join('');
    $('cfg-presentacion').value = linea?.presentacion || o?.presentacion || `Unidad base (${a.unidad_base})`;
    $('cfg-contenido').value = linea?.contenido ?? o?.cantidad ?? 1;
    $('cfg-unidad').value = linea?.unidadId ?? o?.unidad_medida_id ?? a.unidad_medida_id;
    $('cfg-cantidad').value = linea?.cantidad ?? '1';
    const ref = linea ? linea.referencia : o?.precio_centimos === null || !o ? null : o.precio_centimos / 100;
    $('cfg-ref').value = dinero(ref);
    $('cfg-precio').value = linea?.precio ?? (ref === null ? '' : ref.toFixed(2));
    $('cfg-dias').value = linea?.dias ?? o?.entrega_estimada_dias ?? '';
    $('p-q').value = ''; paginaP = 1; $('proveedores').replaceChildren();
    actualizarProveedor(linea?.modalidad || $('f-modalidad').value);
    contextoCfg = huellaCfg(); $('config-titulo').focus();
    if (!config.proveedor) buscarProveedores();
    return true;
  }
  function actualizarProveedor(modo = '') {
    const p = config.proveedor;
    $('cfg-proveedor').innerHTML = p ? `<p class="compras-elegido"><span class="q-ayuda">Proveedor</span><br><strong>${e(p.nombre)}</strong></p>` : '<p class="q-ayuda">Selecciona manualmente un proveedor para esta adquisición.</p>';
    const modos = p ? Object.keys(modalidades).filter((m) => p[m] || p.modalidades?.includes(m)) : [];
    $('cfg-modalidad').innerHTML = '<option value="">Selecciona modalidad</option>' + modos.map((m) => `<option value="${m}">${modalidades[m]}</option>`).join('');
    $('cfg-modalidad').value = modos.includes(modo) ? modo : modos.length === 1 ? modos[0] : '';
    condicionesCfg();
  }
  function condicionesCfg() {
    if (!config) return;
    const modo = $('cfg-modalidad').value;
    $('cfg-dias').closest('.q-campo').hidden = modo !== 'domicilio';
    $('cfg-dias').readOnly = Boolean(config.oferta);
    $('cfg-condiciones').innerHTML = condicionesHtml(modo, config.proveedor || {}, $('cfg-dias').value === '' ? null : Number($('cfg-dias').value));
    resumenCfg();
  }
  function resumenCfg() {
    if (!config) return;
    const l = { cantidad: $('cfg-cantidad').value, precio: $('cfg-precio').value };
    const q = Number($('cfg-contenido').value) * Number(l.cantidad);
    const unidadId = Number($('cfg-unidad').value), factor = config.oferta && unidadId === config.oferta.unidad_medida_id
      ? config.oferta.cantidad_base / config.oferta.cantidad : unidadId === config.articulo.unidad_medida_id ? 1 : null;
    $('cfg-resumen').textContent = `Equivalencia estimada: ${q > 0 && factor !== null ? `${numero(q * factor)} ${config.articulo.unidad_base}` : 'se confirma en el servidor al revisar'}. Subtotal: ${dinero(subtotal(l))}.`;
  }
  function buscarProveedores() {
    const p = paginaP, params = { q: $('p-q').value.trim(), estado: 'activos', pagina: Math.ceil(p / 2) };
    leer('proveedores', $('proveedores'), (s) => proveedores.listar(params, s), (d) => {
      const paginas = Math.max(1, Math.ceil(d.total / 5)); paginaP = Math.min(p, paginas);
      candidatos = d.datos.slice(((paginaP - 1) % 2) * 5, ((paginaP - 1) % 2) * 5 + 5);
      $('proveedores').innerHTML = candidatos.map((p) => `<div class="compras-opcion"><strong>${e(p.nombre)}</strong>${btn('Seleccionar', 'adq-proveedor', 'q-btn--compacto', `data-id="${p.id}"`)}</div>`).join('') + `<nav class="q-paginacion">${navegar(paginaP, paginas, 'proveedores', d.total)}</nav>`;
      if (!candidatos.length) $('proveedores').prepend(crearEstado('sin-coincidencias', { mensaje: 'No se encontraron proveedores activos.' }));
    });
  }
  function incorporar(ev) {
    ev.preventDefault();
    const p = config?.proveedor, modo = $('cfg-modalidad').value;
    const cantidad = Number($('cfg-cantidad').value), contenido = Number($('cfg-contenido').value);
    let mensaje = '';
    if (!p || !modo) mensaje = 'Selecciona proveedor y modalidad.';
    else if (!(cantidad > 0) || !(contenido > 0)) mensaje = 'Contenido y cantidad adquirida deben ser positivos.';
    else if (editada && p.id !== editada.proveedor_id) mensaje = 'Esta edición corresponde a un proveedor. Usa una adquisición nueva para otros proveedores.';
    const o = config.oferta, dias = modo === 'domicilio' ? $('cfg-dias').value === '' ? null : Number($('cfg-dias').value) : null;
    const duplicada = o && lineas.find((l) => l.ofertaId === o.id && l.uid !== config.linea?.uid);
    if (duplicada) mensaje = 'Esta oferta ya está agregada. Cambia su cantidad desde las líneas.';
    if (mensaje) { $('cfg-error').textContent = mensaje; $('cfg-error').hidden = false; return; }
    const l = { uid: config.linea?.uid || crypto.randomUUID(), articulo: config.articulo, proveedor: p, modalidad: modo, dias,
      ofertaId: o?.id ?? null, ofertaVersion: o?.version, presentacion: $('cfg-presentacion').value.trim(),
      contenido: $('cfg-contenido').value, unidadId: Number($('cfg-unidad').value),
      unidad: (config.articulo.unidades || unidades).find((u) => u.id === Number($('cfg-unidad').value))?.abreviatura || '',
      cantidad: $('cfg-cantidad').value, precio: $('cfg-precio').value,
      referencia: o?.precio_centimos === null || !o ? null : o.precio_centimos / 100,
      factor: o ? o.cantidad_base / o.cantidad : Number($('cfg-unidad').value) === config.articulo.unidad_medida_id ? 1 : null,
      unidadFactor: Number($('cfg-unidad').value), nota: config.linea?.nota || '' };
    if (!l.presentacion || subtotal(l) === null) { $('cfg-error').textContent = 'Revisa presentación, cantidad y precio real; el subtotal no debe superar S/ 1 000 000 000.'; $('cfg-error').hidden = false; return; }
    if (!o && lineas.some((x) => x.uid !== l.uid && x.ofertaId === null && x.articulo.id === l.articulo.id &&
      claveGrupo(x) === claveGrupo(l) && x.presentacion === l.presentacion && Number(x.contenido) === contenido &&
      Number(x.unidadId) === l.unidadId && Number(x.precio) === Number(l.precio))) {
      $('cfg-error').textContent = 'Ya existe una línea con las mismas condiciones. Modifica su cantidad.'; $('cfg-error').hidden = false; return;
    }
    const i = lineas.findIndex((x) => x.uid === l.uid);
    if (i < 0) lineas.push(l); else lineas[i] = l;
    paginaL = Math.floor((i < 0 ? lineas.length - 1 : i) / 5) + 1;
    $('config').hidden = true; config = null; renderLineas(); renderArticulos(); cargarOfertas();
    toast('Presentación incorporada al borrador.', 'info');
  }
  function equivalencia(l) {
    const q = Number(l.contenido) * Number(l.cantidad);
    return q > 0 && l.factor !== null ? `${numero(q * l.factor)} ${l.articulo.unidad_base}` : 'Se confirma al revisar';
  }
  function renderLineas() {
    const paginas = Math.max(1, Math.ceil(lineas.length / 5)); paginaL = Math.min(paginaL, paginas);
    $('lineas').innerHTML = lineas.slice((paginaL - 1) * 5, paginaL * 5).map((l) =>
      `<article class="compras-linea"><div class="compras-cabecera"><div><h5>${e(l.articulo.nombre)}</h5><p><strong>${e(l.proveedor.nombre)}</strong> · ${e(l.presentacion)}</p><p class="q-ayuda">${e(l.contenido)} ${e(l.unidad || '')} por presentación</p><span class="q-estado">${modalidades[l.modalidad] || 'Modalidad no registrada'}</span>${l.modalidad === 'domicilio' ? `<small class="q-ayuda"> ${e(diasTexto(l.dias))}</small>` : ''}</div><div class="q-acciones">${btn('Editar condiciones', 'adq-editar-linea', 'q-btn--compacto', `data-uid="${l.uid}"`)}${btn('Retirar', 'adq-retirar', 'q-btn--destructivo q-btn--compacto', `data-uid="${l.uid}"`)}</div></div>
      <div class="q-grupo">${campo(`adq-n-${l.uid}`, 'Cantidad adquirida', 'number', `min="0" max="1000000000000" step="any" value="${e(l.cantidad)}" data-linea="${l.uid}" data-campo="cantidad"`)}
      ${campo(`adq-r-${l.uid}`, 'Precio referencial (S/)', 'text', `readonly value="${e(dinero(l.referencia))}"`)}
      ${campo(`adq-p-${l.uid}`, 'Precio real por presentación (S/)', 'number', `min="0" max="1000000000" step="0.01" value="${e(l.precio)}" data-linea="${l.uid}" data-campo="precio"`)}</div>
      <div class="compras-linea-pie"><span>Equivalencia estimada: <strong id="adq-eq-${l.uid}">${e(equivalencia(l))}</strong></span><span>Subtotal: <strong id="adq-sub-${l.uid}">${dinero(subtotal(l))}</strong></span></div>
      ${l.nota ? `<details><summary>Observación histórica conservada</summary><p class="compras-comentario">${e(l.nota)}</p></details>` : ''}</article>`).join('');
    if (!lineas.length) $('lineas').append(crearEstado('vacio', { mensaje: 'Busca un artículo y selecciona una presentación para comenzar.' }));
    $('pag-lineas').innerHTML = navegar(paginaL, paginas, 'lineas', lineas.length); renderResumen();
  }
  function renderResumen() {
    const gs = grupos(); let suma = 0, completo = lineas.length > 0;
    $('resumen').innerHTML = gs.map((g) => {
      const vals = g.lineas.map(subtotal), total = vals.every((v) => v !== null) ? vals.reduce((n, v) => n + v, 0) : null;
      if (total === null) completo = false; else suma += total;
      if (editada && gs.length === 1 && !comprobantes.has(g.key)) comprobantes.set(g.key, editada.comprobante);
      return `<section class="compras-resumen-grupo"><strong>${e(g.proveedor.nombre)}</strong><p class="q-ayuda">${modalidades[g.modalidad] || 'Modalidad por seleccionar'}${g.modalidad === 'domicilio' ? ` · ${e(diasTexto(g.dias))}` : ''}</p><ul>${g.lineas.map((l) => `<li>${e(l.cantidad)} × ${e(l.articulo.nombre)} · ${e(l.presentacion)}<br><small>${dinero(subtotal(l))}</small></li>`).join('')}</ul><p><strong>Subtotal: ${dinero(total)}</strong></p><div class="q-campo"><label class="q-etiqueta">Comprobante del grupo (opcional)<input class="q-control" maxlength="150" data-comprobante="${e(g.key)}" value="${e(comprobantes.get(g.key) || '')}"></label></div></section>`;
    }).join('') + `<p class="q-ayuda">${new Set(gs.map((g) => g.proveedor.id)).size} proveedores · ${gs.length} ${editada ? 'grupo de la compra editada' : 'compras se generarán'}</p><span>Importe total estimado</span><strong class="compras-total">${dinero(completo ? suma : null)}</strong>`;
  }
  function revisar(recibir) {
    if (!$('config').hidden) {
      $('error').textContent = 'Incorpora las condiciones abiertas o ciérralas antes de revisar la adquisición.'; $('error').hidden = false; return;
    }
    if (!lineas.length || lineas.some((l) => subtotal(l) === null || !l.modalidad) || !$('fecha').value) {
      $('error').textContent = 'Incorpora líneas válidas, elige sus modalidades y completa la fecha antes de revisar.'; $('error').hidden = false; return;
    }
    if (editada && grupos().length !== 1) {
      $('error').textContent = 'La edición debe conservar una sola compra. Unifica modalidad y condición de entrega; para múltiples grupos registra una nueva adquisición.'; $('error').hidden = false; return;
    }
    permitirRecepcion = recibir; revision = null; scrollEdicion = $('modal').scrollTop; const datos = payload();
    $('edicion').hidden = true; $('revision').hidden = false; $('confirmar').disabled = true;
    $('revision-estado').replaceChildren(); $('revision-titulo').focus();
    leer('revision', $('revision-grupos'), async (s) => {
      if (!editada) return compras.calcularAdquisicion(datos, s);
      const c = await compras.calcular({ ...datos.grupos[0], fecha: datos.fecha, observaciones: datos.observaciones }, s);
      return { grupos: [{ ...c, recepcion: c.recepcion }], total_centimos: c.total_centimos, compras_generadas: 1 };
    }, (d) => {
      revision = { datos, calculo: d, id: editada?.id ?? null, version: editada?.version };
      $('revision-grupos').innerHTML = d.grupos.map((g, i) => `<section class="q-panel"><div class="compras-cabecera"><div><h4>${e(g.proveedor_nombre)}</h4><p>${modalidades[g.modalidad]}${g.modalidad === 'domicilio' ? ` · ${e(diasTexto(g.entrega_estimada_dias))}` : ''}</p></div><strong>${dinero(g.total_centimos / 100)}</strong></div>
        <p class="q-ayuda">${new Set(g.lineas.map((l) => l.insumo_id)).size} artículos diferentes · ${g.lineas.length} líneas · comprobante: ${e(g.comprobante || 'No informado')}</p>
        ${permitirRecepcion ? `<label class="compras-recibir-grupo"><input type="checkbox" data-recibir="${i}" ${g.recepcion.puede_recibir ? '' : 'disabled'}> Confirmo que este grupo se ha recibido físicamente completo.</label><div id="adq-impedimento-${i}"></div>` : '<p class="q-estado q-tono--advertencia">Se registrará pendiente, sin afectar Inventario.</p>'}
        <details><summary>Revisar artículos, condiciones e importes</summary><div class="compras-pila">${detalleHtml({ ...g, valoracion: [] })}</div></details></section>`).join('');
      if (permitirRecepcion) d.grupos.forEach((g, i) => {
        if (!g.recepcion.puede_recibir) $(`impedimento-${i}`).append(crearEstado('validacion', { titulo: 'Recepción impedida; puede registrarse pendiente', mensaje: g.recepcion.impedimentos.join('\n') }));
      });
      $('revision-estado').append(crearEstado('disponible', { titulo: `${editada ? 'Se actualizará 1 compra' : `Se generarán ${d.compras_generadas} compras independientes`} · ${dinero(d.total_centimos / 100)}`,
        mensaje: 'Ningún grupo se marca recibido automáticamente. El registro conjunto y las recepciones elegidas son atómicos; el servidor revalida cada stock y costo al confirmar.' }));
      actualizarConfirmacion();
    });
  }
  function actualizarConfirmacion() {
    const n = $('revision-grupos').querySelectorAll('[data-recibir]:checked').length;
    $('confirmar').disabled = !revision;
    $('confirmar').textContent = `Confirmar ${revision?.calculo.compras_generadas || 0} ${editada ? 'compra' : 'compras'} · ${n} recibidas`;
  }
  async function confirmar() {
    if (ocupado || !revision) return;
    if (!intento) {
      const datos = structuredClone(revision.datos);
      datos.grupos.forEach((g, i) => { g.recibir = Boolean($('revision-grupos').querySelector(`[data-recibir="${i}"]`)?.checked); });
      intento = revision.id ? { id: revision.id, datos: { ...datos.grupos[0], fecha: datos.fecha, observaciones: datos.observaciones,
        version: revision.version, clave_operacion: crypto.randomUUID() } } : { id: null, datos: { ...datos, clave_operacion: crypto.randomUUID() } };
    }
    ocupado = true; const fin = ocuparBoton($('confirmar'), 'Registrando…');
    const controles = [...$('modal').querySelectorAll('input,select,textarea,button')].map((n) => [n, n.disabled]);
    controles.forEach(([n]) => { n.disabled = true; }); $('modal').setAttribute('aria-busy', 'true');
    let fallo = false, incierto = false;
    try {
      const r = intento.id ? { compras: [await compras.guardar(intento.id, intento.datos)] } : await compras.guardarAdquisicion(intento.datos);
      intento = null; limpiar(); $('modal').close(); alGuardar();
      toast(`${r.compras.map((c) => c.codigo).join(', ')}: adquisición registrada.`, 'exito');
    } catch (error) {
      fallo = true; incierto = !error.status || error.status >= 500;
      if (!incierto) intento = null;
      $('revision-estado').replaceChildren(crearEstado(incierto ? 'conexion' : 'validacion', {
        titulo: incierto ? 'Resultado incierto · no registres nuevamente' : 'No se registraron cambios',
        mensaje: incierto ? 'Reintenta el mismo lote con su clave original. No cambies el borrador ni cierres la sesión hasta resolver el resultado.' : error.message,
      }));
    } finally {
      controles.forEach(([n, disabled]) => { n.disabled = disabled; }); fin(); ocupado = false; $('modal').removeAttribute('aria-busy');
      if (fallo) { $('confirmar').disabled = !incierto; $('confirmar').textContent = incierto ? 'Reintentar misma adquisición' : 'Vuelve a editar y revisar'; }
      if (incierto) $('revision-grupos').querySelectorAll('input').forEach((n) => { n.disabled = true; });
    }
  }
  function cerrar() {
    if (ocupado) return;
    if (intento) { toast('Resuelve el resultado incierto con el mismo intento.', 'advertencia'); return; }
    versionConfig++;
    for (const c of solicitudes.values()) c.abort();
    clearTimeout(timerA); clearTimeout(timerO); clearTimeout(timerP); $('modal').close();
  }
  host.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-comp]'); if (!b) return;
    const a = b.dataset.comp; if (ocupado || intento && a !== 'adq-confirmar') return;
    if (a === 'adq-cerrar') cerrar();
    if (a === 'adq-descartar' && (!conCambios() || confirm('¿Descartar el borrador de adquisición y todas sus líneas?'))) { limpiar(); cerrar(); }
    if (a === 'adq-articulo') {
      abortar('ofertas'); seleccionado = seleccionado?.id === Number(b.dataset.id) ? null : articulos.find((x) => x.id === Number(b.dataset.id));
      paginaO = 1; renderArticulos(); cargarOfertas();
    }
    if (a === 'adq-oferta') {
      const o = ofertas.find((o) => o.id === Number(b.dataset.id)); if (o && seleccionado) elegirConfiguracion(seleccionado, o);
    }
    if (a === 'adq-manual') { const a = articulos.find((x) => x.id === Number(b.dataset.id)); if (a) elegirConfiguracion(a); }
    if (a === 'adq-proveedor') { config.proveedor = candidatos.find((p) => p.id === Number(b.dataset.id)); actualizarProveedor(); }
    if (a === 'adq-cerrar-config') {
      if (contextoCfg !== huellaCfg() && !confirm('¿Descartar estas condiciones todavía no incorporadas?')) return;
      versionConfig++; $('config').hidden = true; config = null;
    }
    if (a === 'adq-limpiar-filtros') {
      for (const id of ['f-proveedor', 'f-min', 'f-max']) $(id).value = '';
      $('f-modalidad').value = ''; $('f-orden').value = 'equivalente'; paginaO = 1; cargarOfertas();
    }
    if (/^adq-(articulos|ofertas|lineas|proveedores)-(anterior|siguiente)$/.test(a)) {
      const delta = a.endsWith('anterior') ? -1 : 1;
      if (a.includes('articulos-')) { paginaA += delta; cargarArticulos(); }
      if (a.includes('ofertas-')) { paginaO += delta; cargarOfertas(); }
      if (a.includes('lineas-')) { paginaL += delta; renderLineas(); }
      if (a.includes('proveedores-')) { paginaP += delta; buscarProveedores(); }
    }
    if (a === 'adq-retirar') { lineas = lineas.filter((l) => l.uid !== b.dataset.uid); renderLineas(); renderArticulos(); cargarOfertas(); }
    if (a === 'adq-ir-linea') { const i = lineas.findIndex((l) => l.ofertaId === Number(b.dataset.id)); if (i >= 0) { paginaL = Math.floor(i / 5) + 1; renderLineas(); document.getElementById(`adq-n-${lineas[i].uid}`)?.focus(); } }
    if (a === 'adq-editar-linea') {
      const l = lineas.find((l) => l.uid === b.dataset.uid); if (!l) return;
      const fin = ocuparBoton(b, 'Consultando…');
      const version = ++versionConfig;
      try {
        const p = await proveedores.obtener(l.proveedor.id);
        let o = null;
        if (l.ofertaId) {
          const actual = await proveedores.oferta(l.ofertaId);
          o = { ...actual, id: l.ofertaId, version: l.ofertaVersion, precio_centimos: l.referencia === null ? null : Math.round(l.referencia * 100),
            cantidad: Number(l.contenido), unidad_medida_id: l.unidadId, cantidad_base: l.factor === null ? actual.cantidad_base : Number(l.contenido) * l.factor };
        }
        if (version !== versionConfig || !$('modal').open) return;
        if (!elegirConfiguracion(l.articulo, o, { ...l, proveedor: p })) return;
        config.proveedor = p; actualizarProveedor(l.modalidad); contextoCfg = huellaCfg();
      } catch (error) { if (version === versionConfig && $('modal').open) { $('error').textContent = error.message; $('error').hidden = false; } }
      finally { fin(); }
    }
    if (a === 'adq-revisar' || a === 'adq-revisar-recibir') revisar(a === 'adq-revisar-recibir');
    if (a === 'adq-volver') {
      abortar('revision'); revision = null; $('revision').hidden = true; $('edicion').hidden = false;
      $('modal').scrollTop = scrollEdicion;
      host.querySelector('[data-comp="adq-revisar"]')?.focus({ preventScroll: true });
    }
    if (a === 'adq-confirmar') confirmar();
  });
  $('config').addEventListener('submit', incorporar);
  $('config').addEventListener('input', (ev) => {
    if (['adq-cfg-presentacion', 'adq-cfg-contenido', 'adq-cfg-unidad'].includes(ev.target.id) && config?.oferta) {
      config.oferta = null; $('cfg-ref').value = 'Desconocido'; $('cfg-dias').value = '';
    }
    condicionesCfg();
  });
  $('cfg-modalidad').addEventListener('change', condicionesCfg);
  $('cfg-unidad').addEventListener('change', resumenCfg);
  $('q').addEventListener('input', () => {
    clearTimeout(timerA); abortar('articulos'); abortar('ofertas'); paginaA = 1;
    $('articulos').inert = true; timerA = setTimeout(() => { $('articulos').inert = false; cargarArticulos(); }, 300);
  });
  for (const id of ['f-proveedor', 'f-min', 'f-max', 'f-modalidad', 'f-orden']) $(id).addEventListener(id === 'f-modalidad' || id === 'f-orden' ? 'change' : 'input', () => {
    clearTimeout(timerO); abortar('ofertas'); paginaO = 1;
    if ($('ofertas')) $('ofertas').inert = true;
    timerO = setTimeout(() => { if ($('ofertas')) $('ofertas').inert = false; cargarOfertas(); }, 300);
  });
  $('p-q').addEventListener('input', () => { clearTimeout(timerP); abortar('proveedores'); paginaP = 1; timerP = setTimeout(buscarProveedores, 300); });
  $('p-q').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ev.preventDefault(); });
  $('edicion').addEventListener('input', (ev) => {
    const n = ev.target;
    if (n.dataset.linea) {
      const l = lineas.find((l) => l.uid === n.dataset.linea);
      if (l) { l[n.dataset.campo] = n.value; $(`sub-${l.uid}`).textContent = dinero(subtotal(l)); $(`eq-${l.uid}`).textContent = equivalencia(l); renderResumen(); }
    }
    if (n.dataset.comprobante) comprobantes.set(n.dataset.comprobante, n.value);
    $('error').hidden = true;
  });
  $('revision-grupos').addEventListener('change', actualizarConfirmacion);
  $('modal').addEventListener('cancel', (ev) => { ev.preventDefault(); cerrar(); });
  $('modal').addEventListener('close', () => {
    if (foco?.isConnected && foco.getClientRects().length) foco.focus();
    else document.querySelector('#modulo-compras [data-comp="nueva"]')?.focus();
  });
  window.addEventListener('beforeunload', (ev) => { if (conCambios()) { ev.preventDefault(); ev.returnValue = ''; } });
  limpiar();
  return {
    conCambios, abierto: () => $('modal').open,
    abrirNueva: (b) => { if (editada) { if (conCambios() && !confirm('¿Descartar los cambios de edición y preparar una nueva adquisición?')) return; limpiar(); } abrir(b); },
    abrirEdicion: (c, b) => {
      if (c.estado !== 'pendiente') { toast('Solo puedes editar compras pendientes.', 'advertencia'); return; }
      limpiar(); editada = c; $('fecha').value = c.fecha; $('observaciones').value = c.observaciones;
      lineas = c.lineas.map((l) => ({
        uid: crypto.randomUUID(), proveedor: { id: c.proveedor_id, nombre: c.proveedor_nombre },
        articulo: { id: l.insumo_id, nombre: l.articulo, unidad_base: l.unidad_base, unidad_medida_id: l.unidad_base_id },
        modalidad: c.modalidad || '', dias: l.entrega_estimada_dias, ofertaId: l.oferta_id, ofertaVersion: l.oferta_version,
        presentacion: l.presentacion, contenido: String(l.contenido), unidadId: l.unidad_medida_id, unidad: l.unidad,
        cantidad: String(l.cantidad), precio: (l.precio_real_centimos / 100).toFixed(2), referencia: l.precio_referencial_centimos === null ? null : l.precio_referencial_centimos / 100,
        factor: l.cantidad_base / l.cantidad_ingresada, unidadFactor: l.unidad_medida_id, nota: l.observacion,
      }));
      grupos().forEach((g) => comprobantes.set(g.key, c.comprobante)); inicial = JSON.stringify(payload()); abrir(b);
    },
  };
}
