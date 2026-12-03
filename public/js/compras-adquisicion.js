// UI-008-A: un formulario, tres etapas; borrador solo en memoria. Contratos FIX-01 intactos.
import { apiProveedores as proveedores, apiCompras as compras, apiInventario } from './api.js?v=qente-008-fix-01';
import { toast } from './util.js?v=qente-ui-003';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-003';
import { e, dinero, numero, btn, campo, tabla, modalidades, diasTexto, condicionesHtml } from './compras-vistas.js?v=qente-008-fix-01';

export function crearAdquisicion(host, alGuardar) {
  const $ = (id) => document.getElementById(`adq-${id}`);
  const nombres = ['Selección de artículos', 'Cantidades', 'Confirmación'];
  let etapa = 1, lineas = [], editada = null, inicial = '', foco, config = null, contextoCfg = '';
  let paginaA = 1, paginaO = 1, paginaL = 1, paginaP = 1, articulos = [], ofertas = [], candidatos = [], seleccionado = null;
  let revision = null, intento = null, ocupado = false, validando = false, unidades = [], bloqueoIncierto = null;
  let timerA, timerO, timerP, timerRevision, timerCantidades, versionRevision = 0, sesion = 0;
  const solicitudes = new Map(), comprobantes = new Map(), recibidos = new Set(), proveedoresActuales = new Map(), ofertasActuales = new Map(), diasIngresados = new Map();
  host.innerHTML = `<dialog id="adq-modal" class="q-ui q-modal q-modal--animado compras-modal compras-adquisicion compras-etapas" aria-labelledby="adq-titulo">
    <form id="adq-form" class="adq-asistente">
      <header class="adq-encabezado"><div><h3 id="adq-titulo" class="q-modal__titulo">Nueva adquisición</h3><span class="q-ayuda">Borrador temporal · solo en memoria</span></div>${btn('✕', 'adq-cancelar', 'q-cierre', 'aria-label="Cancelar adquisición"')}</header>
      <nav class="adq-pasos" aria-label="Etapas de adquisición"><ol>${nombres.map((n, i) => `<li>${btn(`<span class="adq-paso-numero" aria-hidden="true">${i + 1}</span><span>${n}</span>`, 'adq-etapa', '', `data-etapa="${i + 1}" aria-controls="adq-etapa-${i + 1}"`)}</li>`).join('')}</ol></nav>
      <div id="adq-cuerpo" class="adq-cuerpo">
        <main id="adq-trabajo" class="adq-trabajo">
          <h4 id="adq-etapa-titulo" class="adq-trabajo-titulo" tabindex="-1">Selección de artículos</h4>
          <div id="adq-error" class="compras-error" role="alert" hidden></div>
          <section id="adq-etapa-1" aria-label="Selección de artículos">
            <div class="adq-busqueda">${campo('adq-q', 'Buscar artículo', 'search', 'maxlength="150" placeholder="Escribe el nombre…" autocomplete="off"')}</div>
            <details class="adq-filtros"><summary>Filtros y orden de ofertas</summary><div class="q-grupo">
              ${campo('adq-f-proveedor', 'Proveedor', 'search', 'maxlength="150" placeholder="Todos"')}
              <label class="q-campo"><span>Modalidad</span><select id="adq-f-modalidad" class="q-control"><option value="">Todas</option>${Object.entries(modalidades).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
              <label class="q-campo"><span>Ordenar</span><select id="adq-f-orden" class="q-control"><option value="equivalente">Costo por unidad base</option><option value="precio">Precio de presentación</option><option value="tiempo">Entrega a domicilio</option><option value="proveedor">Proveedor</option></select></label>
              ${campo('adq-f-min', 'Precio mínimo (S/)', 'number', 'min="0" step="0.01"')}${campo('adq-f-max', 'Precio máximo (S/)', 'number', 'min="0" step="0.01"')}
            </div>${btn('Limpiar filtros', 'adq-limpiar-filtros', 'q-btn--compacto')}</details>
            <div id="adq-articulos"></div><nav id="adq-pag-articulos" class="q-paginacion" aria-label="Paginación de artículos"></nav>
            <section id="adq-config" class="adq-manual" hidden aria-labelledby="adq-config-titulo">
              <div class="adq-fila"><h5 id="adq-config-titulo" tabindex="-1">Presentación sin oferta</h5>${btn('Cerrar', 'adq-cerrar-config', 'q-btn--compacto')}</div>
              ${campo('adq-p-q', 'Buscar proveedor activo', 'search', 'maxlength="150" autocomplete="off"')}<div id="adq-proveedores"></div><p id="adq-cfg-proveedor" class="q-ayuda"></p>
              ${campo('adq-cfg-presentacion', 'Presentación', 'text', 'maxlength="150"')}
              <div id="adq-cfg-error" class="compras-error" role="alert" hidden></div>${btn('Añadir selección', 'adq-incorporar-manual', 'q-btn--principal')}
            </section>
          </section>
          <section id="adq-etapa-2" aria-label="Cantidades" hidden><div id="adq-lineas"></div><nav id="adq-pag-lineas" class="q-paginacion" aria-label="Paginación de cantidades"></nav><div id="adq-conversiones"></div></section>
          <section id="adq-etapa-3" aria-label="Confirmación" hidden>
            <div class="q-grupo adq-datos-generales">${campo('adq-fecha', 'Fecha de compra', 'date')}<label class="q-campo"><span>Observación general (opcional)</span><textarea id="adq-observaciones" class="q-control" maxlength="2000" rows="2"></textarea></label></div>
            <div id="adq-grupos"></div><div id="adq-validacion" class="adq-validacion"></div>
          </section>
        </main>
        <aside class="adq-lateral" aria-labelledby="adq-resumen-titulo"><h4 id="adq-resumen-titulo">Selección actual</h4><div id="adq-resumen" aria-live="polite" aria-atomic="true"></div></aside>
      </div>
      <footer class="adq-acciones"><div class="q-acciones">${btn('Cancelar', 'adq-cancelar')}${btn('← Anterior', 'adq-anterior', '', 'id="adq-anterior" hidden')}</div><span id="adq-estado" class="q-ayuda">Etapa 1 de 3</span>
        <div class="q-acciones">${btn('Continuar →', 'adq-siguiente', 'q-btn--principal', 'id="adq-siguiente"')}${btn('Registrar pendiente', 'adq-registrar', 'q-btn--principal', 'id="adq-registrar" hidden disabled')}${btn('Registrar y recibir', 'adq-recibir', '', 'id="adq-recibir" hidden disabled')}</div>
      </footer>
    </form>
  </dialog>`;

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
        presentacion: l.presentacion, contenido: Number(l.contenido), unidad_medida_id: Number(l.unidadId),
        cantidad: Number(l.cantidad), precio_real: l.precio, entrega_estimada_dias: l.dias ?? null, observacion: l.nota || '' })),
    })) };
  }
  function huellaCfg() {
    return JSON.stringify([config?.proveedor?.id, $('cfg-presentacion').value]);
  }
  function conCambios() {
    return Boolean(intento || inicial && JSON.stringify(payload()) !== inicial ||
      lineas.some((l) => diasIngresados.has(l.uid) && diasIngresados.get(l.uid) !== String(l.dias ?? '')) ||
      !$('config').hidden && contextoCfg !== huellaCfg());
  }
  function abortar(clave) { solicitudes.get(clave)?.abort(); }
  async function leer(clave, nodo, fn, pintar) {
    abortar(clave); const c = new AbortController(); solicitudes.set(clave, c);
    const fin = iniciarCarga(nodo, { tipo: 'listado', filas: 3 });
    try { const d = await fn(c.signal); if (!c.signal.aborted) { fin(); pintar(d); } }
    catch (error) {
      if (!c.signal.aborted) { fin(); nodo.replaceChildren(crearEstado(error.status && error.status < 500 ? 'validacion' : 'conexion',
        { mensaje: error.message, accion: () => leer(clave, nodo, fn, pintar), textoAccion: 'Reintentar' })); }
    } finally { fin(); if (solicitudes.get(clave) === c) solicitudes.delete(clave); }
  }
  const navegar = (p, paginas, tipo, total) => `${btn('Anterior', `adq-${tipo}-anterior`, 'q-btn--compacto', p <= 1 ? 'disabled' : '')}<span class="q-contador">${total} resultados · ${p} / ${paginas} · 5 por página</span>${btn('Siguiente', `adq-${tipo}-siguiente`, 'q-btn--compacto', p >= paginas ? 'disabled' : '')}`;
  function error(mensaje, campoId) {
    $('error').textContent = mensaje; $('error').hidden = false;
    const n = campoId ? document.getElementById(campoId) : $('error');
    if (campoId) {
      if (n?.closest('details')) n.closest('details').open = true;
      n?.setAttribute('aria-invalid', 'true'); n?.setAttribute('aria-describedby', 'adq-error');
    }
    else $('error').setAttribute('tabindex', '-1');
    n?.focus();
    return false;
  }
  function validarSeleccion() {
    if (!$('config').hidden) return error('Añade o cierra la presentación manual antes de continuar.', 'adq-cfg-presentacion');
    if (!lineas.length) return error('Selecciona al menos una presentación.');
    if (lineas.length > 200) return error('La adquisición admite hasta 200 líneas.');
    return true;
  }
  function validarCantidades() {
    const i = lineas.findIndex((l) => !(Number(l.cantidad) > 0) || !Number.isFinite(Number(l.cantidad)) ||
      Number(l.cantidad) > 1e12 || !/^\d+(?:\.\d{1,2})?$/.test(l.precio) || subtotal(l) === null ||
      !l.presentacion.trim() || !(Number(l.contenido) > 0) || !Number.isFinite(Number(l.contenido)) || Number(l.contenido) > 1e12 || !l.unidadId);
    if (i < 0) return true;
    etapa = 2; paginaL = Math.floor(i / 5) + 1; mostrarEtapa(); renderLineas();
    const l = lineas[i], cantidadValida = Number(l.cantidad) > 0 && Number(l.cantidad) <= 1e12;
    const campo = !l.presentacion.trim() ? 'nombre' : !(Number(l.contenido) > 0) || Number(l.contenido) > 1e12 ? 'contenido' : !l.unidadId ? 'unidad' : cantidadValida ? 'p' : 'n';
    return error(`Revisa presentación, contenido, cantidad positiva y precio real (máximo dos decimales) de «${l.articulo.nombre}».`, `adq-${campo}-${l.uid}`);
  }
  function validarCondiciones() {
    const invalido = [...$('etapa-3').querySelectorAll('input,select,textarea')].find((n) => n.willValidate && !n.validity.valid);
    if (invalido) { error('Revisa las condiciones de adquisición.'); invalido.focus(); return false; }
    if (!$('fecha').value || !$('fecha').validity.valid) return error('Indica una fecha de compra válida.', 'adq-fecha');
    if (lineas.some((l) => !l.modalidad)) return error('Selecciona la modalidad de cada grupo de compra.');
    if (editada && grupos().length !== 1) return error('La edición conserva una sola compra. Unifica modalidad y plazo, o crea otra adquisición.');
    return true;
  }
  function irEtapa(n) {
    if (ocupado || intento || n === etapa || n < 1 || n > 3) return;
    if (n > etapa && !validarSeleccion()) return;
    if (n === 3 && !validarCantidades()) return;
    abortar('revision'); clearTimeout(timerRevision); versionRevision++; revision = null; validando = false;
    abortar('cantidades'); clearTimeout(timerCantidades);
    for (const clave of ['articulos', 'ofertas', 'proveedores']) abortar(clave);
    for (const timer of [timerA, timerO, timerP]) clearTimeout(timer);
    etapa = n; $('error').hidden = true; mostrarEtapa();
    if (etapa === 1) cargarArticulos();
    if (etapa === 2) { renderLineas(); completarEquivalencias(); }
    if (etapa === 3) { renderGrupos(); prepararProveedores(); programarRevision(); }
    $('cuerpo').scrollTop = $('trabajo').scrollTop = 0; $('etapa-titulo').focus();
  }
  function mostrarEtapa() {
    for (let i = 1; i <= 3; i++) {
      $(`etapa-${i}`).hidden = i !== etapa;
      const b = host.querySelector(`[data-etapa="${i}"]`);
      if (i === etapa) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.classList.toggle('adq-paso-completo', i < etapa);
    }
    $('etapa-titulo').textContent = nombres[etapa - 1];
    $('resumen-titulo').textContent = ['Selecciones', 'Resumen de cantidades', 'Resumen final'][etapa - 1];
    $('anterior').hidden = etapa === 1; $('siguiente').hidden = etapa === 3;
    $('registrar').hidden = $('recibir').hidden = etapa !== 3;
    $('estado').textContent = `Etapa ${etapa} de 3`;
    renderResumen(); actualizarAcciones();
  }
  function actualizarAcciones() {
    if (ocupado) { $('registrar').disabled = $('recibir').disabled = true; return; }
    const valida = revision && revision.huella === JSON.stringify(payload()) && !validando && !ocupado;
    $('registrar').disabled = $('recibir').disabled = !valida && !intento;
    const n = grupos().filter((g) => recibidos.has(g.key)).length;
    $('recibir').textContent = `Registrar y recibir${n ? ` (${n})` : ''}`;
    if (editada) $('registrar').textContent = 'Guardar pendiente';
    else $('registrar').textContent = 'Registrar pendiente';
    if (intento) {
      const b = intento.recibir ? $('recibir') : $('registrar');
      $('registrar').disabled = $('recibir').disabled = true; b.disabled = false; b.textContent = 'Reintentar misma operación';
    }
  }
  function limpiar() {
    versionRevision++; sesion++;
    for (const c of solicitudes.values()) c.abort();
    for (const timer of [timerA, timerO, timerP, timerRevision, timerCantidades]) clearTimeout(timer);
    etapa = 1; lineas = []; editada = null; config = null; seleccionado = null; revision = null; inicial = '';
    validando = false; paginaA = paginaL = paginaO = 1;
    comprobantes.clear(); recibidos.clear(); proveedoresActuales.clear(); ofertasActuales.clear(); diasIngresados.clear();
    for (const id of ['q', 'f-proveedor', 'f-min', 'f-max', 'observaciones']) $(id).value = '';
    $('f-modalidad').value = ''; $('f-orden').value = 'equivalente'; $('config').hidden = true; $('error').hidden = true;
    const hoy = new Date(); $('fecha').value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    $('validacion').replaceChildren(); mostrarEtapa();
  }
  function abrir(b) {
    foco = b; $('titulo').textContent = editada ? `Editar ${editada.codigo}` : 'Nueva adquisición';
    if (!inicial) inicial = JSON.stringify(payload());
    if (!$('modal').open) $('modal').showModal();
    mostrarEtapa();
    if (etapa === 1) { cargarArticulos(); $('q').focus(); }
    if (etapa === 2) renderLineas();
    if (etapa === 3) { renderGrupos(); prepararProveedores(); programarRevision(); }
    if (!unidades.length) apiInventario.catalogos().then((d) => { unidades = d.unidades; }).catch(() => {
      toast('Unidades generales no disponibles; se usarán las unidades compatibles de cada artículo.', 'advertencia');
    });
  }
  function cargarArticulos() {
    $('articulos').inert = false; seleccionado = null; abortar('ofertas');
    const p = paginaA, params = { q: $('q').value.trim(), pagina: Math.ceil(p / 2) };
    leer('articulos', $('articulos'), (s) => proveedores.articulos(params, s), (d) => {
      const paginas = Math.max(1, Math.ceil(d.total / 5)); paginaA = Math.min(p, paginas);
      const inicio = ((paginaA - 1) % 2) * 5; articulos = d.datos.slice(inicio, inicio + 5);
      renderArticulos(); $('pag-articulos').innerHTML = navegar(paginaA, paginas, 'articulos', d.total);
    });
  }
  function renderArticulos() {
    $('articulos').innerHTML = articulos.map((a) => `<section class="adq-articulo"><div class="adq-fila"><div><strong>${e(a.nombre)}</strong><small class="q-ayuda"> · ${e(a.unidad_base)}</small></div><div class="q-acciones">${btn(seleccionado?.id === a.id ? 'Ocultar' : 'Ver ofertas', 'adq-articulo', 'q-btn--compacto', `data-id="${a.id}" aria-expanded="${seleccionado?.id === a.id}"`)}${btn('Sin oferta', 'adq-manual', 'q-btn--compacto', `data-id="${a.id}"`)}</div></div>${seleccionado?.id === a.id ? '<div id="adq-ofertas"></div>' : ''}</section>`).join('');
    if (!articulos.length) $('articulos').append(crearEstado('sin-coincidencias', { mensaje: 'No hay artículos activos que coincidan.' }));
  }
  function pintarOfertas(d) {
    $('ofertas').innerHTML = tabla(['Proveedor / presentación', 'Contenido', 'Referencial', 'Costo / base', 'Selección'],
      d.datos.map((o) => {
        const agregada = lineas.some((l) => l.ofertaId === o.id);
        return `<tr class="${agregada ? 'adq-oferta-agregada' : ''}"><td><strong>${e(o.proveedor)}</strong><br><span class="adq-presentacion">${e(o.presentacion)}</span><details><summary>Condiciones</summary>${Object.keys(modalidades).filter((m) => o[m]).map((m) => `<strong>${modalidades[m]}</strong>${condicionesHtml(m, o, o.entrega_estimada_dias)}`).join('')}</details></td><td>${numero(o.cantidad)} ${e(o.unidad_ingresada)}</td><td>${dinero(o.precio_centimos === null ? null : o.precio_centimos / 100)}</td><td>${o.precio_por_base === null ? 'Desconocido' : `S/ ${numero(o.precio_por_base)}`} / ${e(o.unidad_base)}</td><td>${agregada ? '<span class="q-estado q-tono--exito">✓ Agregada</span>' : btn('Añadir', 'adq-oferta', 'q-btn--compacto q-btn--principal', `data-id="${o.id}"`)}</td></tr>`;
      }).join(''), 'Ofertas del artículo seleccionado') +
      `<nav class="q-paginacion" aria-label="Paginación de ofertas">${navegar(d.pagina, d.paginas, 'ofertas', d.total)}</nav>`;
    if (!d.total) $('ofertas').prepend(crearEstado('sin-coincidencias', { mensaje: 'Sin ofertas para estos filtros. Puedes adquirir sin oferta.' }));
  }
  let ultimaComparacion = null;
  function cargarOfertas() {
    if (!seleccionado || !$('ofertas')) return;
    $('ofertas').inert = false;
    const id = seleccionado.id, params = { comparar: '1', insumo_id: id, pagina: paginaO,
      q_proveedor: $('f-proveedor').value.trim(), modalidad: $('f-modalidad').value, orden: $('f-orden').value };
    if ($('f-min').value) params.precio_min = $('f-min').value;
    if ($('f-max').value) params.precio_max = $('f-max').value;
    ultimaComparacion = null;
    leer('ofertas', $('ofertas'), (s) => proveedores.ofertasDisponibles(params, s), (d) => {
      ofertas = d.datos; paginaO = d.pagina; ultimaComparacion = { id, datos: d }; pintarOfertas(d);
    });
  }
  function refrescarSeleccion() {
    if (etapa === 1 && seleccionado && $('ofertas') && ultimaComparacion?.id === seleccionado.id) pintarOfertas(ultimaComparacion.datos);
    renderResumen();
  }
  function agregarOferta(o) {
    if (lineas.some((l) => l.ofertaId === o.id)) return;
    if (editada && o.proveedor_id !== editada.proveedor_id) { error('Esta edición pertenece a un solo proveedor. Usa otra adquisición para los demás.'); return; }
    if (lineas.length >= 200) { error('La adquisición admite hasta 200 líneas.'); return; }
    const p = { ...o, id: o.proveedor_id, nombre: o.proveedor };
    proveedoresActuales.set(p.id, p);
    ofertasActuales.set(o.id, o);
    lineas.push({ uid: crypto.randomUUID(), articulo: seleccionado, proveedor: p, ofertaId: o.id, ofertaVersion: o.version,
      presentacion: o.presentacion, contenido: String(o.cantidad), unidadId: o.unidad_medida_id, unidad: o.unidad_ingresada,
      cantidad: '1', precio: o.precio_centimos === null ? '' : (o.precio_centimos / 100).toFixed(2),
      referencia: o.precio_centimos === null ? null : o.precio_centimos / 100, factor: o.cantidad_base / o.cantidad,
      modalidad: editada?.modalidad || '', dias: editada?.modalidad === 'domicilio' ? o.entrega_estimada_dias : null,
      diasOferta: o.entrega_estimada_dias, diasManual: null, nota: '' });
    recibidos.clear(); revision = null; refrescarSeleccion();
  }
  function elegirManual(a, l = null) {
    if (!$('config').hidden && contextoCfg !== huellaCfg() && !confirm('¿Descartar la presentación manual no incorporada?')) return;
    config = { articulo: a, proveedor: l?.proveedor || null, linea: l };
    $('config').hidden = false; $('cfg-error').hidden = true; $('config-titulo').textContent = a.nombre;
    $('p-q').value = ''; $('cfg-proveedor').textContent = config.proveedor?.nombre || 'Selecciona un proveedor.';
    $('cfg-presentacion').value = l?.presentacion || `Unidad base (${a.unidad_base})`;
    contextoCfg = huellaCfg(); paginaP = 1; buscarProveedores(); $('config-titulo').focus();
  }
  function buscarProveedores() {
    const p = paginaP, params = { q: $('p-q').value.trim(), estado: 'activos', pagina: Math.ceil(p / 2) };
    leer('proveedores', $('proveedores'), (s) => proveedores.listar(params, s), (d) => {
      const paginas = Math.max(1, Math.ceil(d.total / 5)); paginaP = Math.min(p, paginas);
      candidatos = d.datos.slice(((paginaP - 1) % 2) * 5, ((paginaP - 1) % 2) * 5 + 5);
      $('proveedores').innerHTML = candidatos.map((p) => `<div class="adq-fila"><strong>${e(p.nombre)}</strong>${btn('Elegir', 'adq-proveedor', 'q-btn--compacto', `data-id="${p.id}"`)}</div>`).join('') + `<nav class="q-paginacion">${navegar(paginaP, paginas, 'proveedores', d.total)}</nav>`;
    });
  }
  function incorporarManual() {
    if (!config) return;
    const p = config.proveedor, a = config.articulo, previa = config.linea;
    const contenido = Number(previa?.contenido ?? 1), unidadId = previa?.unidadId ?? a.unidad_medida_id, nombre = $('cfg-presentacion').value.trim();
    let mensaje = '';
    if (!p || !nombre || nombre.length > 150 || !(contenido > 0) || contenido > 1e12 || !unidadId) mensaje = 'Selecciona proveedor, presentación, contenido positivo y unidad.';
    else if (editada && p.id !== editada.proveedor_id) mensaje = 'La compra editada conserva su proveedor.';
    else if (lineas.some((l) => l.uid !== previa?.uid && l.ofertaId === null && l.articulo.id === a.id && l.proveedor.id === p.id &&
      l.presentacion === nombre && Number(l.contenido) === contenido && l.unidadId === unidadId)) mensaje = 'Esta presentación ya está seleccionada.';
    else if (!previa && lineas.length >= 200) mensaje = 'La adquisición admite hasta 200 líneas.';
    if (mensaje) { $('cfg-error').textContent = mensaje; $('cfg-error').hidden = false; return; }
    const l = { uid: previa?.uid || crypto.randomUUID(), articulo: a, proveedor: p, ofertaId: null, ofertaVersion: undefined,
      presentacion: nombre, contenido: String(contenido), unidadId, unidad: (a.unidades || unidades).find((u) => u.id === unidadId)?.abreviatura || '',
      cantidad: previa?.cantidad ?? '1', precio: previa?.precio ?? '', referencia: null,
      factor: previa && previa.unidadId === unidadId ? previa.factor : unidadId === a.unidad_medida_id ? 1 : null,
      baseVista: previa?.unidadId === unidadId ? previa.baseVista : undefined,
      baseVistaId: previa?.unidadId === unidadId ? previa.baseVistaId : undefined,
      modalidad: previa?.modalidad || editada?.modalidad || '', dias: previa?.dias ?? null, diasManual: previa?.dias ?? null,
      diasOferta: null, nota: previa?.nota || '' };
    if (previa) lineas[lineas.findIndex((x) => x.uid === previa.uid)] = l; else lineas.push(l);
    proveedoresActuales.set(p.id, p); config = null; $('config').hidden = true; recibidos.clear(); refrescarSeleccion();
  }
  function cantidadBase(l) {
    const q = Number(l.contenido) * Number(l.cantidad), base = q * l.factor;
    return l.cantidad !== '' && q > 0 && q <= 1e12 && l.factor !== null && Number.isFinite(base) && base > 0 && base <= 1e12 ? base : null;
  }
  // La conversión de presentaciones manuales no se duplica en frontend.
  // Solo se consulta cuando existe un precio real: jamás se sustituye NULL por cero.
  function completarEquivalencias() {
    clearTimeout(timerCantidades); abortar('cantidades');
    if (etapa !== 2 || !lineas.some((l) => l.factor === null && subtotal(l) !== null && /^\d+(?:\.\d{1,2})?$/.test(l.precio))) return;
    timerCantidades = setTimeout(async () => {
      const c = new AbortController(); solicitudes.set('cantidades', c);
      const snapshot = JSON.stringify(payload()), actual = sesion;
      const faltantes = lineas.filter((l) => l.factor === null && subtotal(l) !== null && /^\d+(?:\.\d{1,2})?$/.test(l.precio));
      const fin = iniciarCarga($('conversiones'), { tipo: 'valor', mensaje: 'Validando equivalencias' });
      try {
        const ids = [...new Set(faltantes.map((l) => l.proveedor.id))];
        const respuestas = await Promise.all(ids.map(async (id) => {
          const ls = faltantes.filter((l) => l.proveedor.id === id);
          const r = await compras.calcular({ proveedor_id: id, modalidad: null, fecha: $('fecha').value, observaciones: '',
            lineas: ls.map((l) => ({ insumo_id: l.articulo.id, oferta_id: l.ofertaId, oferta_version: l.ofertaVersion,
              presentacion: l.presentacion, contenido: Number(l.contenido), unidad_medida_id: l.unidadId,
              cantidad: Number(l.cantidad), precio_real: l.precio, observacion: l.nota || '' })) }, c.signal);
          return { ls, r };
        }));
        if (c.signal.aborted || actual !== sesion || etapa !== 2 || snapshot !== JSON.stringify(payload())) return;
        respuestas.forEach(({ ls, r }) => r.lineas.forEach((v, i) => {
          ls[i].factor = v.cantidad_base / v.cantidad_ingresada;
          ls[i].baseVista = v.unidad_base; ls[i].baseVistaId = v.unidad_base_id;
        }));
        fin(); $('conversiones').replaceChildren();
        for (const l of lineas) {
          const celda = $(`eq-${l.uid}`);
          if (celda) celda.textContent = cantidadBase(l) === null ? 'Por validar' : `${numero(cantidadBase(l))} ${l.baseVista || l.articulo.unidad_base}`;
        }
        renderResumen();
      } catch (err) {
        if (!c.signal.aborted && actual === sesion && etapa === 2) {
          fin(); $('conversiones').replaceChildren(crearEstado('validacion', { mensaje: err.message,
            accion: completarEquivalencias, textoAccion: 'Revisar equivalencias' }));
        }
      } finally { fin(); if (solicitudes.get('cantidades') === c) solicitudes.delete('cantidades'); }
    }, 300);
  }
  function renderLineas() {
    const paginas = Math.max(1, Math.ceil(lineas.length / 5)); paginaL = Math.min(paginaL, paginas);
    $('lineas').innerHTML = tabla(['Artículo / presentación', 'Proveedor', 'Referencial', 'Cantidad', 'Precio real (S/)', 'Equiv. base¹', 'Subtotal'], lineas.slice((paginaL - 1) * 5, paginaL * 5).map((l) => `<tr>
      <td><strong>${e(l.articulo.nombre)}</strong><br><span id="adq-nombre-vista-${l.uid}">${e(l.presentacion)}</span><small id="adq-contenido-vista-${l.uid}" class="q-ayuda"> · ${e(l.contenido)} ${e(l.unidad)}</small>${!l.ofertaId ? `<details><summary>Definir presentación manual</summary>
        <label class="q-campo"><span>Presentación</span><input id="adq-nombre-${l.uid}" class="q-control" maxlength="150" value="${e(l.presentacion)}" data-linea="${l.uid}" data-campo="presentacion"></label>
        <label class="q-campo"><span>Contenido por presentación</span><input id="adq-contenido-${l.uid}" class="q-control" type="number" min="0" max="1000000000000" step="any" value="${e(l.contenido)}" data-linea="${l.uid}" data-campo="contenido"></label>
        <label class="q-campo"><span>Unidad del contenido</span><select id="adq-unidad-${l.uid}" class="q-control" data-linea="${l.uid}" data-campo="unidadId">${(l.articulo.unidades || (unidades.length ? unidades : [{ id: l.unidadId, nombre: l.unidad, abreviatura: l.unidad }])).map((u) => `<option value="${u.id}" ${u.id === l.unidadId ? 'selected' : ''}>${e(u.nombre)} (${e(u.abreviatura)})</option>`).join('')}</select></label>
      </details>` : ''}</td><td>${e(l.proveedor.nombre)}</td><td>${dinero(l.referencia)}</td>
      <td><label><span class="adq-sr">Cantidad de ${e(l.articulo.nombre)} ${e(l.presentacion)}</span><input id="adq-n-${l.uid}" class="q-control adq-numero" type="number" min="0" max="1000000000000" step="any" value="${e(l.cantidad)}" data-linea="${l.uid}" data-campo="cantidad"></label></td>
      <td><label><span class="adq-sr">Precio real de ${e(l.articulo.nombre)} ${e(l.presentacion)}</span><input id="adq-p-${l.uid}" class="q-control adq-numero" type="number" min="0" max="1000000000" step="0.01" placeholder="Por informar" value="${e(l.precio)}" data-linea="${l.uid}" data-campo="precio"></label></td>
      <td id="adq-eq-${l.uid}">${cantidadBase(l) === null ? 'Por validar' : `${numero(cantidadBase(l))} ${e(l.baseVista || l.articulo.unidad_base)}`}</td><td id="adq-sub-${l.uid}" class="q-importe">${dinero(subtotal(l))}</td></tr>`).join(''), 'Cantidades de todas las selecciones paginadas') +
      '<p class="q-ayuda">¹ Equivalencias estimadas; el servidor valida las conversiones. Precio vacío: desconocido, nunca cero.</p>';
    $('pag-lineas').innerHTML = navegar(paginaL, paginas, 'lineas', lineas.length);
    renderResumen();
  }
  function renderResumen() {
    if (etapa === 1) {
      $('resumen').innerHTML = `<p class="adq-cifra">${lineas.length}<small> presentaciones seleccionadas</small></p><ul class="adq-selecciones">${lineas.map((l) => `<li><div><strong>${e(l.articulo.nombre)}</strong><span>${e(l.presentacion)}</span><small>${e(l.proveedor.nombre)}</small></div><div class="q-acciones">${!l.ofertaId ? btn('Editar', 'adq-editar-manual', 'q-btn--compacto', `data-uid="${l.uid}"`) : ''}${btn('×', 'adq-retirar', 'q-btn--compacto q-btn--destructivo', `data-uid="${l.uid}" aria-label="Retirar ${e(l.articulo.nombre)} ${e(l.presentacion)}"`)}</div></li>`).join('')}</ul>`;
      if (!lineas.length) $('resumen').insertAdjacentHTML('beforeend', '<p class="q-ayuda">Añade ofertas o una presentación manual.</p>');
      return;
    }
    const articulosN = new Set(lineas.map((l) => l.articulo.id)).size;
    if (etapa === 2) {
      const mapa = new Map(); let presentaciones = 0, cantidadesValidas = true;
      for (const l of lineas) {
        const key = JSON.stringify([l.articulo.id, l.baseVistaId || l.articulo.unidad_medida_id, l.baseVista || l.articulo.unidad_base]);
        if (!mapa.has(key)) mapa.set(key, { nombre: l.articulo.nombre, unidad: l.baseVista || l.articulo.unidad_base, cantidad: 0 });
        const g = mapa.get(key), q = cantidadBase(l);
        g.cantidad = q === null || g.cantidad === null ? null : g.cantidad + q;
        if (l.cantidad === '' || !(Number(l.cantidad) > 0) || !Number.isFinite(Number(l.cantidad)) || Number(l.cantidad) > 1e12) cantidadesValidas = false; else presentaciones += Number(l.cantidad);
      }
      const vals = lineas.map(subtotal), total = vals.every((v) => v !== null) ? vals.reduce((n, v) => n + v, 0) : null;
      $('resumen').innerHTML = `<dl class="adq-metricas"><div><dt>Artículos diferentes</dt><dd>${articulosN}</dd></div><div><dt>Presentaciones adquiridas</dt><dd>${cantidadesValidas ? numero(presentaciones) : 'Por completar'}</dd></div></dl><h5>Cantidades en base estimadas</h5><ul class="adq-consolidados">${[...mapa.values()].map((g) => `<li><span>${e(g.nombre)}</span><strong>${g.cantidad === null ? 'Por validar' : `${numero(g.cantidad)} ${e(g.unidad)}`}</strong></li>`).join('')}</ul><span class="q-ayuda">Importe total estimado</span><strong class="adq-total">${dinero(total)}</strong>`;
      return;
    }
    const valida = revision?.huella === JSON.stringify(payload()) && !validando;
    $('resumen').innerHTML = `<dl class="adq-metricas"><div><dt>${editada ? 'Compras a actualizar' : 'Compras a generar'}</dt><dd>${grupos().length}</dd></div><div><dt>Artículos diferentes</dt><dd>${articulosN}</dd></div><div><dt>Grupos para recibir</dt><dd>${grupos().filter((g) => recibidos.has(g.key)).length}</dd></div></dl><span class="q-ayuda">Importe total definitivo</span><strong class="adq-total">${valida ? dinero(revision.calculo.total_centimos / 100) : validando ? 'Validando…' : 'Por validar'}</strong><p class="q-ayuda">Solo se registra al confirmar. Recibir aplica la política de valoración vigente.</p>`;
  }
  async function prepararProveedores() {
    const v = sesion;
    const ids = [...new Set(lineas.map((l) => l.proveedor.id))].filter((id) => !proveedoresActuales.has(id));
    const ofertasIds = [...new Set(lineas.map((l) => l.ofertaId).filter(Boolean))].filter((id) => !ofertasActuales.has(id));
    if (!ids.length && !ofertasIds.length) return;
    await Promise.all([
      ...ids.map(async (id) => {
        try { const p = await proveedores.obtener(id); if (v === sesion) proveedoresActuales.set(id, p); }
        catch { if (etapa === 3 && v === sesion) error('No se pudieron cargar las modalidades. Vuelve a entrar en Confirmación para reintentar.'); }
      }),
      ...ofertasIds.map(async (id) => {
        try {
          const o = await proveedores.oferta(id); if (v !== sesion) return;
          ofertasActuales.set(id, o);
          lineas.filter((l) => l.ofertaId === id).forEach((l) => { l.diasOferta = o.entrega_estimada_dias; });
        } catch { if (etapa === 3 && v === sesion) error('No se pudieron consultar las condiciones actuales de una oferta. Vuelve a Confirmación para reintentar.'); }
      }),
    ]);
    if (v === sesion && etapa === 3 && $('modal').open && !ocupado && !intento) { renderGrupos(); programarRevision(); }
  }
  function renderGrupos() {
    $('grupos').innerHTML = grupos().map((g, i) => {
      const p = proveedoresActuales.get(g.proveedor.id) || g.proveedor;
      const modos = Object.keys(modalidades).filter((m) => p[m] || p.modalidades?.includes(m));
      if (editada && !comprobantes.has(g.key)) comprobantes.set(g.key, editada.comprobante);
      const vals = g.lineas.map(subtotal), total = vals.every((v) => v !== null) ? vals.reduce((n, v) => n + v, 0) : null;
      return `<section class="adq-grupo"><div class="adq-fila"><h5>${e(g.proveedor.nombre)}</h5><strong id="adq-total-grupo-${i}">${dinero(total)}</strong></div>
        <div class="q-grupo"><label class="q-campo"><span>Modalidad de adquisición</span><select class="q-control" data-modalidad-grupo="${e(g.key)}" ${!proveedoresActuales.has(g.proveedor.id) || g.lineas.some((l) => l.ofertaId && !ofertasActuales.has(l.ofertaId)) ? 'disabled' : ''}><option value="">Selecciona modalidad</option>${modos.map((m) => `<option value="${m}" ${m === g.modalidad ? 'selected' : ''}>${modalidades[m]}</option>`).join('')}</select></label>
        <label class="q-campo"><span>Comprobante (opcional)</span><input class="q-control" maxlength="150" data-comprobante="${e(g.key)}" value="${e(comprobantes.get(g.key) || '')}"></label></div>
        <div class="adq-condiciones">${g.modalidad ? condicionesHtml(g.modalidad, p, g.dias) : '<p class="q-ayuda">Selecciona una modalidad para este grupo o por línea.</p>'}</div>
        ${tabla(['Artículo / presentación', 'Cantidad', 'Precio real', 'Subtotal', 'Modalidad por línea', ...(g.modalidad === 'domicilio' ? ['Entrega estimada (días)'] : [])],
          g.lineas.map((l) => `<tr><td>${e(l.articulo.nombre)}<br><small>${e(l.presentacion)}</small>${l.nota ? `<details><summary>Nota histórica</summary>${e(l.nota)}</details>` : ''}</td><td>${e(l.cantidad)}</td><td>${dinero(Number(l.precio))}</td><td>${dinero(subtotal(l))}</td><td><label><span class="adq-sr">Modalidad de ${e(l.articulo.nombre)} ${e(l.presentacion)}</span><select class="q-control" data-modalidad-linea="${l.uid}" ${!proveedoresActuales.has(g.proveedor.id) || l.ofertaId && !ofertasActuales.has(l.ofertaId) ? 'disabled' : ''}><option value="">Selecciona</option>${modos.map((m) => `<option value="${m}" ${m === l.modalidad ? 'selected' : ''}>${modalidades[m]}</option>`).join('')}</select></label></td>${g.modalidad === 'domicilio' ? `<td>${l.ofertaId ? e(diasTexto(l.dias)) : `<label><span class="adq-sr">Días estimados de ${e(l.articulo.nombre)}</span><input class="q-control adq-numero" type="number" min="0" max="1000000000000" step="any" placeholder="Desconocido" value="${e(diasIngresados.get(l.uid) ?? l.dias ?? '')}" data-dias-linea="${l.uid}"></label>`}</td>` : ''}</tr>`).join(''), `Líneas del grupo ${i + 1}`)}
        <div id="adq-recepcion-${i}" class="adq-recepcion"></div></section>`;
    }).join('');
  }
  function cambiarCondicion(g, cambiar) {
    const previos = g.lineas.map((l) => ({ l, modalidad: l.modalidad, dias: l.dias, diasManual: l.diasManual }));
    const factura = comprobantes.get(g.key) || '';
    g.lineas.forEach(cambiar);
    const destinos = [...new Set(g.lineas.map(claveGrupo))];
    if (factura && destinos.some((key) => comprobantes.get(key) && comprobantes.get(key) !== factura)) {
      previos.forEach(({ l, modalidad, dias, diasManual }) => Object.assign(l, { modalidad, dias, diasManual }));
      renderGrupos(); error('Los grupos tienen comprobantes distintos. Unifícalos antes de combinar sus condiciones.'); return;
    }
    destinos.forEach((key) => { if (!comprobantes.has(key) || !comprobantes.get(key)) comprobantes.set(key, factura); });
    recibidos.clear(); renderGrupos(); programarRevision();
  }
  function programarRevision() {
    clearTimeout(timerRevision); abortar('revision'); versionRevision++; revision = null; validando = false;
    actualizarAcciones(); renderResumen();
    if (etapa !== 3 || ocupado || intento) return;
    if ([...$('etapa-3').querySelectorAll('input,select,textarea')].some((n) => n.willValidate && !n.validity.valid)) {
      $('validacion').replaceChildren(crearEstado('validacion', { mensaje: 'Corrige los campos de confirmación para validar la adquisición.' }));
      return;
    }
    if (lineas.some((l) => !proveedoresActuales.has(l.proveedor.id) || l.ofertaId && !ofertasActuales.has(l.ofertaId))) {
      $('validacion').replaceChildren(crearEstado('cargando', { mensaje: 'Consultando modalidades y condiciones de adquisición.' }));
      return;
    }
    if (lineas.some((l) => !l.modalidad) || !$('fecha').value || editada && grupos().length !== 1) {
      $('validacion').replaceChildren(crearEstado('pendiente', { mensaje: editada && grupos().length !== 1 ? 'La edición conserva una compra: unifica modalidad y plazo.' : 'Completa la fecha y las modalidades para validar el total.' }));
      return;
    }
    validando = true;
    $('grupos').querySelectorAll('[data-recibir]').forEach((n) => { n.disabled = true; });
    renderResumen();
    timerRevision = setTimeout(validarRevision, 300);
  }
  async function validarRevision() {
    const v = versionRevision, datos = payload(), huella = JSON.stringify(datos);
    const c = new AbortController(); solicitudes.set('revision', c);
    const fin = iniciarCarga($('validacion'), { tipo: 'valor', mensaje: 'Validando adquisición' });
    try {
      let d;
      if (!editada) d = await compras.calcularAdquisicion(datos, c.signal);
      else {
        const g = await compras.calcular({ ...datos.grupos[0], fecha: datos.fecha, observaciones: datos.observaciones }, c.signal);
        d = { grupos: [{ ...g, recepcion: g.recepcion }], total_centimos: g.total_centimos, compras_generadas: 1 };
      }
      if (c.signal.aborted || v !== versionRevision || huella !== JSON.stringify(payload()) || etapa !== 3) return;
      fin(); revision = { datos, calculo: d, huella, id: editada?.id ?? null, version: editada?.version };
      const gs = grupos();
      d.grupos.forEach((g, i) => {
        $(`total-grupo-${i}`).textContent = dinero(g.total_centimos / 100);
        if (!g.recepcion.puede_recibir) recibidos.delete(gs[i].key);
        $(`recepcion-${i}`).innerHTML = `<label><input type="checkbox" data-recibir="${e(gs[i].key)}" ${g.recepcion.puede_recibir ? '' : 'disabled'} ${recibidos.has(gs[i].key) ? 'checked' : ''}> Recibido físicamente completo</label>`;
        if (!g.recepcion.puede_recibir) $(`recepcion-${i}`).append(crearEstado('validacion', { titulo: 'Solo puede registrarse pendiente', mensaje: g.recepcion.impedimentos.join('\n') }));
      });
      $('validacion').replaceChildren(crearEstado('disponible', { titulo: `${d.compras_generadas} ${editada ? 'compra a actualizar' : 'compras a generar'}`,
        mensaje: 'Importes validados. Ningún grupo se marca recibido automáticamente.' }));
    } catch (error) {
      if (!c.signal.aborted && v === versionRevision) {
        fin(); $('validacion').replaceChildren(crearEstado(error.status && error.status < 500 ? 'validacion' : 'conexion', { mensaje: error.message,
          accion: programarRevision, textoAccion: 'Volver a validar' }));
      }
    } finally {
      fin(); if (solicitudes.get('revision') === c) solicitudes.delete('revision');
      if (v === versionRevision) { validando = false; renderResumen(); actualizarAcciones(); }
    }
  }
  async function confirmar(recibir) {
    if (ocupado) return;
    if (!intento) {
      if (!revision || revision.huella !== JSON.stringify(payload()) || !validarCondiciones()) return;
      const gs = grupos();
      if (recibir && !gs.some((g) => recibidos.has(g.key))) { error('Marca al menos un grupo físicamente recibido o usa Registrar pendiente.'); return; }
      const datos = structuredClone(revision.datos);
      datos.grupos.forEach((g, i) => { g.recibir = recibir && recibidos.has(gs[i].key); });
      intento = revision.id ? { recibir, id: revision.id, datos: { ...datos.grupos[0], fecha: datos.fecha, observaciones: datos.observaciones,
        version: revision.version, clave_operacion: crypto.randomUUID() } } : { recibir, id: null, datos: { ...datos, clave_operacion: crypto.randomUUID() } };
    }
    if (bloqueoIncierto) {
      bloqueoIncierto.forEach(([n, disabled]) => { n.disabled = disabled; });
      bloqueoIncierto = null;
    }
    ocupado = true; const b = intento.recibir ? $('recibir') : $('registrar'), fin = ocuparBoton(b, 'Registrando…');
    const controles = [...$('modal').querySelectorAll('input,select,textarea,button')].map((n) => [n, n.disabled]);
    controles.forEach(([n]) => { n.disabled = true; }); $('modal').setAttribute('aria-busy', 'true');
    let fallo = false, incierto = false;
    try {
      const r = intento.id ? { compras: [await compras.guardar(intento.id, intento.datos)] } : await compras.guardarAdquisicion(intento.datos);
      intento = null; limpiar(); $('modal').close(); alGuardar();
      toast(`${r.compras.map((c) => c.codigo).join(', ')}: adquisición registrada.`, 'exito');
    } catch (error) {
      fallo = true; incierto = !error.status || error.status >= 500;
      if (!incierto) { intento = null; revision = null; recibidos.clear(); }
      $('validacion').replaceChildren(crearEstado(incierto ? 'conexion' : 'validacion', {
        titulo: incierto ? 'Resultado incierto · no registres otra adquisición' : 'No se registraron cambios',
        mensaje: incierto ? 'Reintenta el mismo lote con su clave original. No cambies el borrador.' : error.message,
        ...(!incierto ? { accion: programarRevision, textoAccion: 'Revisar nuevamente' } : {}),
      }));
    } finally {
      controles.forEach(([n, disabled]) => { n.disabled = disabled; }); fin(); ocupado = false; $('modal').removeAttribute('aria-busy');
      if (fallo) {
        actualizarAcciones();
        if (incierto) {
          const reintentar = intento.recibir ? $('recibir') : $('registrar');
          bloqueoIncierto = [...$('modal').querySelectorAll('input,select,textarea,button')].map((n) => [n, n.disabled]);
          bloqueoIncierto.forEach(([n]) => { n.disabled = n !== reintentar; });
        }
      }
    }
  }
  function cerrar() {
    if (ocupado) return;
    if (intento) { toast('Resuelve el resultado incierto con el mismo intento.', 'advertencia'); return; }
    if (conCambios() && !confirm('¿Cancelar la adquisición y descartar sus cambios sin registrar?')) return;
    limpiar(); $('modal').close();
  }
  function retirar(uid) {
    lineas = lineas.filter((l) => l.uid !== uid); revision = null; recibidos.clear();
    diasIngresados.delete(uid);
    refrescarSeleccion();
  }
  host.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-comp]'); if (!b) return;
    const a = b.dataset.comp;
    if (ocupado || intento && !['adq-registrar', 'adq-recibir'].includes(a)) return;
    if (a === 'adq-cancelar') cerrar();
    if (a === 'adq-etapa') irEtapa(Number(b.dataset.etapa));
    if (a === 'adq-anterior') irEtapa(etapa - 1);
    if (a === 'adq-siguiente') irEtapa(etapa + 1);
    if (a === 'adq-articulo') {
      abortar('ofertas'); seleccionado = seleccionado?.id === Number(b.dataset.id) ? null : articulos.find((x) => x.id === Number(b.dataset.id));
      paginaO = 1; ultimaComparacion = null; renderArticulos(); cargarOfertas();
    }
    if (a === 'adq-oferta') { const o = ofertas.find((o) => o.id === Number(b.dataset.id)); if (o && seleccionado) agregarOferta(o); }
    if (a === 'adq-manual') { const articulo = articulos.find((x) => x.id === Number(b.dataset.id)); if (articulo) elegirManual(articulo); }
    if (a === 'adq-proveedor' && config) {
      config.proveedor = candidatos.find((p) => p.id === Number(b.dataset.id));
      $('cfg-proveedor').textContent = config.proveedor?.nombre || 'Selecciona proveedor.';
    }
    if (a === 'adq-incorporar-manual') incorporarManual();
    if (a === 'adq-cerrar-config') {
      if (contextoCfg !== huellaCfg() && !confirm('¿Descartar esta presentación todavía no incorporada?')) return;
      config = null; $('config').hidden = true;
    }
    if (a === 'adq-editar-manual') {
      const l = lineas.find((x) => x.uid === b.dataset.uid); if (l) elegirManual(l.articulo, l);
    }
    if (a === 'adq-retirar') retirar(b.dataset.uid);
    if (a === 'adq-limpiar-filtros') {
      clearTimeout(timerO); for (const id of ['f-proveedor', 'f-min', 'f-max']) $(id).value = '';
      $('f-modalidad').value = ''; $('f-orden').value = 'equivalente'; paginaO = 1; cargarOfertas();
    }
    if (/^adq-(articulos|ofertas|lineas|proveedores)-(anterior|siguiente)$/.test(a)) {
      const delta = a.endsWith('anterior') ? -1 : 1;
      if (a.includes('articulos-')) { paginaA += delta; cargarArticulos(); }
      if (a.includes('ofertas-')) { paginaO += delta; cargarOfertas(); }
      if (a.includes('lineas-')) { paginaL += delta; renderLineas(); }
      if (a.includes('proveedores-')) { paginaP += delta; buscarProveedores(); }
    }
    if (a === 'adq-registrar' || a === 'adq-recibir') confirmar(a === 'adq-recibir');
  });
  $('form').addEventListener('submit', (ev) => ev.preventDefault());
  function editarCantidad(ev) {
    const n = ev.target, l = lineas.find((l) => l.uid === n.dataset.linea); if (!l) return;
    if (n.dataset.campo === 'unidadId') {
      l.unidadId = Number(n.value);
      l.unidad = (l.articulo.unidades || unidades).find((u) => u.id === l.unidadId)?.abreviatura || '';
      l.factor = l.unidadId === l.articulo.unidad_medida_id ? 1 : null;
      l.baseVista = l.baseVistaId = undefined;
    } else l[n.dataset.campo] = n.value;
    n.removeAttribute('aria-invalid'); $('error').hidden = true;
    $(`nombre-vista-${l.uid}`).textContent = l.presentacion;
    $(`contenido-vista-${l.uid}`).textContent = ` · ${l.contenido} ${l.unidad}`;
    $(`sub-${l.uid}`).textContent = dinero(subtotal(l));
    $(`eq-${l.uid}`).textContent = cantidadBase(l) === null ? 'Por validar' : `${numero(cantidadBase(l))} ${l.baseVista || l.articulo.unidad_base}`;
    revision = null; recibidos.clear(); renderResumen();
    completarEquivalencias();
  }
  $('lineas').addEventListener('input', editarCantidad);
  $('lineas').addEventListener('change', (ev) => { if (ev.target.matches('select[data-linea]')) editarCantidad(ev); });
  $('grupos').addEventListener('input', (ev) => {
    const key = ev.target.dataset.comprobante;
    if (key) { comprobantes.set(key, ev.target.value); programarRevision(); }
    if (ev.target.dataset.diasLinea) {
      diasIngresados.set(ev.target.dataset.diasLinea, ev.target.value);
      clearTimeout(timerRevision); abortar('revision'); versionRevision++; revision = null; validando = false;
      actualizarAcciones(); renderResumen();
    }
  });
  $('grupos').addEventListener('change', (ev) => {
    const n = ev.target;
    if (n.dataset.modalidadLinea) {
      const l = lineas.find((l) => l.uid === n.dataset.modalidadLinea); if (!l) return;
      const g = grupos().find((g) => g.lineas.includes(l));
      cambiarCondicion(g, (x) => {
        if (x.uid !== l.uid) return;
        x.modalidad = n.value; x.dias = n.value === 'domicilio' ? x.ofertaId ? x.diasOferta : x.diasManual : null;
      });
    }
    if (n.dataset.modalidadGrupo) {
      const g = grupos().find((g) => g.key === n.dataset.modalidadGrupo); if (!g) return;
      cambiarCondicion(g, (l) => { l.modalidad = n.value; l.dias = n.value === 'domicilio' ? l.ofertaId ? l.diasOferta : l.diasManual : null; });
    }
    if (n.dataset.diasLinea) {
      const l = lineas.find((l) => l.uid === n.dataset.diasLinea); if (!l) return;
      if (!n.validity.valid) { error('El plazo debe ser no negativo o quedar desconocido.'); return; }
      diasIngresados.delete(l.uid);
      const g = grupos().find((g) => g.lineas.includes(l));
      cambiarCondicion(g, (x) => { if (x.uid === l.uid) x.dias = x.diasManual = n.value === '' ? null : Number(n.value); });
    }
    if (n.dataset.recibir) {
      if (n.checked) recibidos.add(n.dataset.recibir); else recibidos.delete(n.dataset.recibir);
      renderResumen(); actualizarAcciones();
    }
  });
  for (const id of ['fecha', 'observaciones']) $(id).addEventListener('input', () => { $('error').hidden = true; programarRevision(); });
  $('q').addEventListener('input', () => {
    clearTimeout(timerA); abortar('articulos'); abortar('ofertas'); paginaA = 1; $('articulos').inert = true;
    timerA = setTimeout(cargarArticulos, 300);
  });
  for (const id of ['f-proveedor', 'f-min', 'f-max', 'f-modalidad', 'f-orden']) $(id).addEventListener(['f-modalidad', 'f-orden'].includes(id) ? 'change' : 'input', () => {
    clearTimeout(timerO); abortar('ofertas'); paginaO = 1; ultimaComparacion = null;
    if ($('ofertas')) $('ofertas').inert = true;
    timerO = setTimeout(cargarOfertas, 300);
  });
  $('p-q').addEventListener('input', () => { clearTimeout(timerP); abortar('proveedores'); paginaP = 1; timerP = setTimeout(buscarProveedores, 300); });
  $('p-q').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ev.preventDefault(); });
  $('modal').addEventListener('cancel', (ev) => { ev.preventDefault(); cerrar(); });
  $('modal').addEventListener('close', () => {
    if (foco?.isConnected && foco.getClientRects().length) foco.focus();
    else document.querySelector('#modulo-compras [data-comp="nueva"]')?.focus();
  });
  window.addEventListener('beforeunload', (ev) => { if (conCambios()) { ev.preventDefault(); ev.returnValue = ''; } });
  limpiar();
  return {
    conCambios, abierto: () => $('modal').open,
    abrirNueva: (b) => {
      if (editada) { if (conCambios() && !confirm('¿Descartar los cambios de edición para preparar otra adquisición?')) return; limpiar(); }
      abrir(b);
    },
    abrirEdicion: (c, b) => {
      if (c.estado !== 'pendiente') { toast('Solo puedes editar compras pendientes.', 'advertencia'); return; }
      limpiar(); editada = c; $('fecha').value = c.fecha; $('observaciones').value = c.observaciones;
      lineas = c.lineas.map((l) => ({
        uid: crypto.randomUUID(), proveedor: { id: c.proveedor_id, nombre: c.proveedor_nombre },
        articulo: { id: l.insumo_id, nombre: l.articulo, unidad_base: l.unidad_base, unidad_medida_id: l.unidad_base_id },
        modalidad: c.modalidad || '', dias: l.entrega_estimada_dias, diasOferta: l.entrega_estimada_dias, diasManual: l.entrega_estimada_dias,
        ofertaId: l.oferta_id, ofertaVersion: l.oferta_version, presentacion: l.presentacion,
        contenido: String(l.contenido), unidadId: l.unidad_medida_id, unidad: l.unidad, cantidad: String(l.cantidad),
        precio: (l.precio_real_centimos / 100).toFixed(2), referencia: l.precio_referencial_centimos === null ? null : l.precio_referencial_centimos / 100,
        factor: l.cantidad_base / l.cantidad_ingresada, nota: l.observacion,
      }));
      grupos().forEach((g) => comprobantes.set(g.key, c.comprobante)); inicial = JSON.stringify(payload()); abrir(b);
    },
  };
}
