import { apiRecetas } from './api.js?v=qente-006';
import { crearComplementos } from './complementos.js?v=qente-ui-final-01';
import { toast } from './util.js?v=qente-ui-final-01';
import { formatoCosto, formatoImporte } from './costos-formato.js?v=qente-ui-costos-01';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-final-01';

const $ = (id) => document.getElementById(id);
const numero = new Intl.NumberFormat('es-PE', { maximumSignificantDigits: 17 });
const n = (v) => numero.format(v);
const dinero = (v) => v === null ? 'Desconocido / incompleto' : formatoImporte(v);
const estados = { pendiente: 'Pendiente de configuración', configurada: 'Configurada',
  inactiva: 'Desactivada', invalida: 'Pendiente de revisión' };
const filtros = $('recetas-filtros'), tabla = $('recetas-filas');
const modal = $('receta-modal'), form = $('receta-form');
let pagina = 1, paginas = 1, versionLista = 0, controladorLista, timerLista;
let catalogos, configuracion, ingredientes = [], fijo = false, ocupado = false;
let versionEditor = 0, versionCalculo = 0, timerCalculo;
let paginaArticulos = 1, versionArticulos = 0, controladorArticulos, timerArticulos;
const VISIBLES = 5;
let paginaIngredientes = 1, ultimoCalculo = null;
let composicionGuardada = '[]';
let finalizarCargaLista = null, finalizarCargaEditor = null;
let finalizarCargaArticulos = null;
let complementos = null;
// Adopción acotada: conserva IDs, eventos y restricciones del editor de 006-A.
document.querySelectorAll('#modulo-recetas input, #modulo-recetas select, #receta-modal input, #receta-modal select')
  .forEach((e) => e.classList.add('q-control'));
document.querySelectorAll('#receta-modal button').forEach((e) => e.classList.add('q-btn'));
$('receta-cerrar').classList.add('q-cierre');
function huellaComposicion() {
  // Solo datos de composición: búsqueda, paginación y recálculos no son cambios
  // guardables. Incluye ingredientes fuera de la página visible y cantidades vacías.
  return JSON.stringify(ingredientes.map((i) => [i.insumo_id,
    i.cantidadTexto === '' ? '' : i.cantidad, i.unidad_medida_id])
    .sort((a, b) => a[0] - b[0]));
}
const tipos = {
  preparado: { texto: 'Preparado', icono: 'icon-recetas', tono: '' },
  directo: { texto: 'Venta directa', icono: 'icon-inventario', tono: 'tono-info' },
};
const tonosEstado = { configurada: ['✓', 'tono-exito'], pendiente: ['◷', 'tono-alerta'],
  invalida: ['!', 'tono-error'], inactiva: ['—', 'tono-neutro'] };
const clasesTono = { 'tono-exito': 'q-tono--exito', 'tono-info': 'q-tono--info',
  'tono-alerta': 'q-tono--advertencia', 'tono-error': 'q-tono--error', 'tono-neutro': 'q-tono--neutral' };

function etiqueta(texto, tono = '', simbolo = '') {
  const span = document.createElement('span'); span.className = `q-estado ${clasesTono[tono] || ''}`;
  const icono = document.createElement('span'); icono.setAttribute('aria-hidden', 'true'); icono.textContent = simbolo;
  span.append(icono, document.createTextNode(texto)); return span;
}
function etiquetaTipo(tipo) {
  const t = tipos[tipo];
  if (!t) return etiqueta('Sin clasificar', 'tono-neutro', '?');
  const span = etiqueta(t.texto, t.tono);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'admin-icon receta-icono'); svg.setAttribute('aria-hidden', 'true');
  const uso = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  uso.setAttribute('href', `#${t.icono}`); svg.append(uso); span.prepend(svg); return span;
}
function etiquetaEstado(estado) {
  const [simbolo, tono] = tonosEstado[estado];
  return etiqueta(estado === 'configurada' ? 'Configurada · válida' : estados[estado], tono, simbolo);
}

function error(id, mensaje = '') {
  $(id).textContent = mensaje;
  $(id).classList.toggle('oculto', !mensaje);
}
function mensajeTabla(texto, opciones = {}) {
  const tr = document.createElement('tr'), td = document.createElement('td');
  td.colSpan = 6;
  if (opciones.tipo) td.append(crearEstado(opciones.tipo, { mensaje: texto, ...opciones }));
  else td.textContent = texto;
  tr.append(td); tabla.replaceChildren(tr);
  return td;
}
function boton(texto, accion) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'q-btn'; b.textContent = texto;
  b.addEventListener('click', accion);
  return b;
}
async function cargarCatalogos() {
  catalogos = await apiRecetas.catalogos();
  for (const [id, datos, vacio] of [['recetas-producto', catalogos.productos, 'Todos'],
    ['recetas-categoria', catalogos.categorias, 'Todas']]) {
    const valor = $(id).value;
    $(id).replaceChildren(new Option(vacio, ''), ...datos.map((p) => new Option(p.nombre, p.id)));
    $(id).value = valor;
  }
}
export async function cargarRecetas() {
  if (!complementos) {
    const raiz = $('modulo-recetas'), cuerpo = document.createElement('div'), host = document.createElement('section'), nav = document.createElement('nav');
    cuerpo.id = 'recetas-composiciones'; host.id = 'recetas-complementos'; host.hidden = true;
    nav.className = 'q-acciones'; nav.setAttribute('aria-label', 'Apartados de Recetas');
    [...raiz.children].slice(1).forEach((n) => cuerpo.append(n)); raiz.append(nav, cuerpo, host);
    complementos = crearComplementos(host);
    for (const [label, destino] of [['Composición de presentaciones', cuerpo], ['Complementos de servicio', host]]) {
      const b = boton(label, () => {
        cuerpo.hidden = destino !== cuerpo; host.hidden = destino !== host;
        $('recetas-crear').hidden = destino === host;
        [...nav.children].forEach((n) => n.setAttribute('aria-pressed', String(n === b)));
        if (destino === host) complementos.cargar();
      });
      b.setAttribute('aria-controls', destino.id); b.setAttribute('aria-pressed', String(destino === cuerpo)); nav.append(b);
    }
  }
  finalizarCargaLista?.();
  const actual = ++versionLista;
  controladorLista?.abort(); controladorLista = new AbortController();
  const altoLista = tabla.getBoundingClientRect().height;
  const celda = mensajeTabla('Consultando presentaciones y costos vigentes.', { tipo: 'cargando' });
  const bloque = document.createElement('div'); celda.append(bloque);
  bloque.style.minHeight = `${Math.max(0, altoLista - 70)}px`;
  const limpiezas = [iniciarCarga(bloque, { tipo: 'tabla', filas: 3, columnas: 6 }),
    ...['recetas-productos', 'recetas-configuradas', 'recetas-pendientes', 'recetas-directas']
      .map((id) => iniciarCarga($(id), { tipo: 'valor' }))];
  tabla.setAttribute('aria-busy', 'true'); tabla.dataset.qEstado = 'cargando';
  const finalizar = () => {
    limpiezas.forEach((limpiar) => limpiar());
    if (finalizarCargaLista === finalizar) {
      finalizarCargaLista = null; tabla.removeAttribute('aria-busy');
      for (const id of ['recetas-productos', 'recetas-configuradas', 'recetas-pendientes', 'recetas-directas']) {
        if (!$(id).textContent.trim()) $(id).textContent = '—';
      }
    }
  };
  finalizarCargaLista = finalizar;
  error('recetas-error');
  $('recetas-anterior').disabled = true; $('recetas-siguiente').disabled = true;
  const params = Object.fromEntries([...new FormData(filtros)].filter(([, v]) => v));
  // Filtro de presentación local: no añade parámetros al contrato de la API.
  const tipo = params.tipo; delete params.tipo;
  params.pagina = pagina;
  try {
    const signal = controladorLista.signal;
    const [primera, resumen] = await Promise.all([
      apiRecetas.listar({ ...params, pagina: tipo ? 1 : pagina }, signal), apiRecetas.resumen(), cargarCatalogos(),
    ]);
    if (actual !== versionLista) return;
    let lista = primera;
    if (tipo) {
      // Reunir páginas de 10 antes de filtrar, evitando páginas incompletas y
      // contadores falsos. Se conservan rutas, parámetros y formas de respuesta.
      const resultados = [...primera.datos];
      for (let siguiente = 2; siguiente <= primera.paginas; siguiente++) {
        const parcial = await apiRecetas.listar({ ...params, pagina: siguiente }, signal);
        if (actual !== versionLista) return;
        resultados.push(...parcial.datos);
      }
      const filtrados = resultados.filter((p) => p.tipo === tipo);
      const total = filtrados.length, paginas = Math.max(1, Math.ceil(total / 10));
      const actualPagina = Math.min(pagina, paginas);
      lista = { datos: filtrados.slice((actualPagina - 1) * 10, actualPagina * 10), total, pagina: actualPagina, paginas };
    }
    pagina = lista.pagina; paginas = lista.paginas;
    $('recetas-productos').textContent = resumen.productos_preparados;
    $('recetas-configuradas').textContent = resumen.recetas_configuradas;
    $('recetas-pendientes').textContent = resumen.sin_receta;
    $('recetas-directas').textContent = resumen.vinculaciones_directas;
    if (!lista.datos.length) {
      const filtrado = Boolean(tipo || params.q || params.producto_id || params.categoria_id || params.estado);
      mensajeTabla(filtrado ? 'Prueba otra búsqueda o restablece los filtros.' : 'Configura una presentación comercial existente.', {
        tipo: filtrado ? 'sin-coincidencias' : 'vacio',
        textoAccion: filtrado ? 'Limpiar filtros' : 'Configurar presentación',
        accion: filtrado ? () => { filtros.reset(); aplicarFiltros(); } : () => abrirEditor(),
      });
    }
    else tabla.replaceChildren(...lista.datos.map((p) => {
      const tr = document.createElement('tr');
      const producto = document.createElement('td'), nombre = document.createElement('strong');
      nombre.className = 'recetas-producto-nombre'; nombre.textContent = p.producto;
      producto.append(nombre, etiquetaTipo(p.tipo)); tr.append(producto);
      [p.presentacion, p.cantidad_ingredientes, dinero(p.costo_total)].forEach((texto, indice) => {
        const td = document.createElement('td'); td.textContent = texto; tr.append(td);
        if (indice === 2) {
          td.className = 'receta-costo-tabla';
          const precio = document.createElement('small');
          precio.textContent = `Precio: ${dinero(p.precio_centimos / 100)}`;
          const margen = p.margen_bruto_porcentaje;
          td.append(precio, etiqueta(margen === null ? 'Margen no calculable'
            : `${margen === 0 ? '=' : margen < 0 ? '↘' : '↗'} Margen: ${n(margen)} %`,
          margen === null ? 'tono-alerta' : margen === 0 ? 'tono-neutro' : margen < 0 ? 'tono-error' : 'tono-exito'));
        }
      });
      const estado = document.createElement('td'); estado.append(etiquetaEstado(p.estado_configuracion));
      if (p.errores.length) {
        const detalle = document.createElement('small'); detalle.className = 'recetas-error-detalle';
        detalle.textContent = p.errores.join('. '); estado.append(detalle);
      }
      tr.append(estado);
      const acciones = document.createElement('td');
      const contenedor = document.createElement('div'); contenedor.className = 'recetas-fila-acciones';
      const configurar = boton(p.revision_id ? 'Editar composición' : p.tipo === 'directo' ? 'Vincular artículo' : 'Configurar receta', () => abrirEditor(p.presentacion_id));
       configurar.className = 'q-btn q-btn--principal'; configurar.disabled = !tipos[p.tipo];
      if (!tipos[p.tipo]) configurar.title = 'Clasifica el producto en Productos antes de configurar su composición.';
      contenedor.append(configurar,
        boton('Abrir producto', () => document.dispatchEvent(new CustomEvent('qente:abrir-producto-receta', { detail: { productoId: p.producto_id } }))));
      acciones.append(contenedor);
      tr.append(acciones); return tr;
    }));
    $('recetas-registros').textContent = lista.total
      ? `${(pagina - 1) * 10 + 1}–${(pagina - 1) * 10 + lista.datos.length} de ${lista.total} presentaciones`
      : '0 presentaciones';
    $('recetas-pagina').textContent = `Página ${pagina} de ${paginas}`;
    $('recetas-anterior').disabled = pagina <= 1; $('recetas-siguiente').disabled = pagina >= paginas;
    tabla.dataset.qEstado = 'disponible';
  } catch (e) {
    if (actual !== versionLista || e.name === 'AbortError') return;
    error('recetas-error', e.message);
    mensajeTabla('No se pudo consultar el listado. No se muestran cantidades ni valores ficticios.', {
      tipo: 'conexion', accion: cargarRecetas, textoAccion: 'Reintentar consulta', anunciar: false,
    });
    tabla.dataset.qEstado = 'error';
    for (const id of ['recetas-productos', 'recetas-configuradas', 'recetas-pendientes', 'recetas-directas']) $(id).textContent = '—';
    $('recetas-registros').textContent = 'Sin datos disponibles'; $('recetas-pagina').textContent = '—';
  } finally { finalizar(); }
}
function aplicarFiltros() { clearTimeout(timerLista); pagina = 1; cargarRecetas(); }
filtros.addEventListener('submit', (e) => { e.preventDefault(); aplicarFiltros(); });
filtros.addEventListener('change', aplicarFiltros);
filtros.elements.q.addEventListener('input', () => {
  finalizarCargaLista?.();
  controladorLista?.abort(); versionLista++;
  mensajeTabla('Actualizando búsqueda…');
  $('recetas-anterior').disabled = true; $('recetas-siguiente').disabled = true;
  clearTimeout(timerLista); timerLista = setTimeout(aplicarFiltros, 300);
});
$('recetas-anterior').addEventListener('click', () => { if (pagina > 1) { pagina--; cargarRecetas(); } });
$('recetas-siguiente').addEventListener('click', () => { if (pagina < paginas) { pagina++; cargarRecetas(); } });
$('recetas-limpiar').addEventListener('click', () => {
  filtros.reset(); aplicarFiltros();
});

function bloquear(valor) {
  ocupado = valor;
  $('receta-campos').disabled = valor;
  $('receta-cerrar').disabled = valor;
  $('receta-producto').disabled = fijo;
  $('receta-presentacion').disabled = fijo;
  $('receta-guardar').disabled = !configuracion?.presentacion_estado || !tipos[configuracion?.tipo];
  $('receta-desactivar').classList.toggle('oculto', !configuracion?.revision_id);
}
function seleccionarPresentaciones(productoId) {
  const opciones = catalogos.presentaciones.filter((p) => p.producto_id === Number(productoId) && p.estado);
  $('receta-presentacion').replaceChildren(new Option('Selecciona una presentación', ''),
    ...opciones.map((p) => new Option(p.nombre, p.id)));
}
async function abrirEditor(id = null) {
  if (ocupado) return;
  const actual = ++versionEditor;
  versionCalculo++; clearTimeout(timerCalculo);
  actualizarModalidad();
  document.querySelector('label[for="receta-producto"]').textContent = 'Producto comercial *';
  fijo = Boolean(id); configuracion = null; ingredientes = [];
  composicionGuardada = huellaComposicion();
  paginaArticulos = 1; paginaIngredientes = 1; ultimoCalculo = null;
  error('receta-error'); error('recetas-error');
  $('receta-totales').textContent = ''; $('receta-estado').textContent = 'Cargando…';
  $('receta-resultados').replaceChildren(); $('receta-ingredientes').replaceChildren();
  form.reset(); bloquear(true);
  const carga = $('receta-carga'); carga.hidden = false; form.hidden = true;
  const finalizar = iniciarCarga(carga, { tipo: 'formulario', filas: 3, mensaje: 'Cargando datos de la composición' });
  finalizarCargaEditor = finalizar;
  if (!modal.open) modal.showModal();
  try {
    await cargarCatalogos();
    const datos = id ? await apiRecetas.obtener(id) : null;
    if (actual !== versionEditor || !modal.open) return;
    if (datos?.tipo === 'directo') {
      $('receta-producto').replaceChildren(new Option(datos.producto, datos.producto_id));
      $('receta-presentacion').replaceChildren(new Option(datos.presentacion, datos.presentacion_id));
    } else {
      $('receta-producto').replaceChildren(new Option('Selecciona un producto', ''),
        ...catalogos.productos.filter((p) => catalogos.presentaciones.some((pp) => pp.producto_id === p.id && tipos[pp.tipo]))
          .map((p) => {
            const tipo = catalogos.presentaciones.find((pp) => pp.producto_id === p.id)?.tipo;
            return new Option(`${p.nombre} · ${tipos[tipo].texto}${p.estado ? '' : ' (inactivo)'}`, p.id);
          }));
      if (datos) {
        $('receta-producto').value = datos.producto_id;
        seleccionarPresentaciones(datos.producto_id);
        if (!datos.presentacion_estado) $('receta-presentacion').add(new Option(`${datos.presentacion} (inactiva)`, datos.presentacion_id));
        $('receta-presentacion').value = datos.presentacion_id;
      } else $('receta-presentacion').replaceChildren(new Option('Selecciona primero un producto', ''));
    }
    if (datos) mostrarConfiguracion(datos);
    else {
      $('receta-titulo').textContent = 'Configurar composición comercial';
      $('receta-estado').textContent = 'Selecciona un producto preparado o de venta directa y una presentación activa.';
      $('receta-copia').classList.add('oculto');
      renderIngredientes(); resumenPendiente('Selecciona una presentación para consultar sus costos.');
    }
    finalizar(); finalizarCargaEditor = null; carga.hidden = true; form.hidden = false;
    await buscarArticulos();
  } catch (e) { error('receta-error', e.message); }
  finally {
    finalizar();
    if (actual === versionEditor) {
      finalizarCargaEditor = null; carga.hidden = true; form.hidden = false; bloquear(false);
      if (document.activeElement === modal) (fijo ? $('receta-buscar') : $('receta-producto')).focus();
    }
  }
}
function mostrarConfiguracion(datos) {
  configuracion = datos; ingredientes = datos.ingredientes.map((i) => ({ ...i }));
  composicionGuardada = huellaComposicion();
  paginaIngredientes = 1;
  const directo = datos.tipo === 'directo';
  actualizarModalidad(datos.tipo);
  $('receta-titulo').textContent = directo ? 'Vinculación directa con Inventario' : 'Configurar receta';
  document.querySelector('label[for="receta-producto"]').textContent = directo ? 'Producto de venta directa' : 'Producto preparado *';
  $('receta-estado').replaceChildren(etiquetaTipo(datos.tipo), document.createTextNode(' '), etiquetaEstado(datos.estado_configuracion));
  const detalle = document.createElement('span'); detalle.className = 'recetas-error-detalle';
  detalle.textContent = `${datos.errores.length ? `${datos.errores.join('. ')}. ` : ''}Cada guardado conserva una revisión anterior; no modifica existencias.`;
  $('receta-estado').append(detalle);
  $('receta-desactivar').textContent = datos.estado ? 'Desactivar composición' : 'Reactivar composición guardada';
  $('receta-desactivar').classList.toggle('q-btn--destructivo', Boolean(datos.estado));
  $('receta-desactivar').classList.toggle('q-btn--reactivar', !datos.estado);
  $('receta-copia').classList.toggle('oculto', directo || !datos.presentacion_estado);
  $('receta-origen').replaceChildren(new Option('Selecciona origen', ''),
    ...catalogos.presentaciones.filter((p) => p.producto_id === datos.producto_id && p.id !== datos.presentacion_id)
      .map((p) => new Option(`${p.nombre}${p.estado ? '' : ' (inactiva)'}`, p.id)));
  ultimoCalculo = datos; renderIngredientes(); mostrarCalculo(datos); bloquear(false);
}
function actualizarModalidad(tipo = null) {
  const directo = tipo === 'directo';
  modal.classList.toggle('receta-modal--directo', directo);
  $('receta-busqueda-titulo').textContent = directo ? 'Seleccionar artículo de Inventario' : 'Añadir artículos de Inventario';
  $('receta-ingredientes-titulo').textContent = directo ? 'Artículo vinculado y consumo por presentación' : 'Ingredientes relacionados · cantidades y unidades';
  $('receta-nota-articulos').textContent = directo
    ? 'Venta directa: un único artículo vinculado. La cantidad indica consumo por presentación, no una receta de ingredientes. Se permite configurar sin stock.'
    : 'Las cantidades representan consumo por una presentación vendida, no su capacidad comercial. Se permite configurar sin stock disponible.';
  modal.querySelector('.receta-consumo-ayuda').textContent = directo
    ? 'Configura el consumo del artículo vinculado. Equivalencia y costo estimado proceden del servidor.'
    : 'Configura cantidades y unidades por presentación. El cálculo y el guardado incluyen todos los artículos, también los de otras páginas.';
}
function renderResumen(datos, mensaje = '') {
  const dl = document.createElement('dl'); dl.className = 'receta-metricas';
  const tonoResultado = (v) => v === null || v === undefined || v === 0 ? 'tono-neutro' : v < 0 ? 'tono-error' : 'tono-exito';
  const resultado = datos?.diferencia_bruta ?? null, margen = datos?.margen_bruto_porcentaje ?? null;
  const precio = datos?.precio_centimos ?? configuracion?.precio_centimos;
  const metricas = [
    ['Costo total estimado', datos ? dinero(datos.costo_total) : 'Pendiente', datos?.costo_total === null ? 'tono-alerta' : ''],
    ['Precio comercial · solo lectura', precio === undefined ? '—' : dinero(precio / 100), 'tono-info'],
    [resultado !== null && resultado < 0 ? 'Pérdida bruta estimada' : 'Ganancia bruta estimada',
      resultado === null ? 'No calculable' : `${resultado === 0 ? '=' : resultado < 0 ? '↘' : '↗'} ${dinero(resultado)}`, tonoResultado(resultado)],
    ['Margen bruto estimado', margen === null ? 'No calculable' : `${margen === 0 ? '=' : margen < 0 ? '↘' : '↗'} ${n(margen)} %`, tonoResultado(margen)],
  ];
  for (const [titulo, valor, tono] of metricas) {
    const div = document.createElement('div'); div.className = `receta-metrica ${clasesTono[tono] || ''}`;
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = titulo; dd.textContent = valor; div.append(dt, dd); dl.append(div);
  }
  const aviso = document.createElement('p'); aviso.className = 'receta-avisos';
  aviso.textContent = mensaje || 'Cálculo vigente para la composición completa.';
  const desconocidos = datos?.ingredientes.filter((i) => i.costo_unitario === null).length ?? 0;
  if (desconocidos) {
    aviso.classList.add('receta-aviso-costos');
    aviso.textContent = `⚠ ${desconocidos} artículo(s) con costo desconocido. El costo total y la ganancia no están completos; no se asume costo cero.`;
  } else if (datos?.costo_total === null) {
    aviso.classList.add('receta-aviso-costos'); aviso.textContent = '⚠ Costo incompleto o no calculable. Revisa la composición.';
  }
  $('receta-totales').replaceChildren(dl, aviso);
}
function resumenPendiente(mensaje) {
  $('receta-totales').removeAttribute('aria-busy');
  renderResumen(null, mensaje);
}
function mostrarCalculo(datos) {
  ultimoCalculo = datos;
  renderResumen(datos);
  datos.ingredientes.forEach((i, indice) => {
    const celda = $('receta-ingredientes').querySelector(`[data-detalle="${indice}"]`);
    if (celda) {
      const equivalencia = document.createElement('span'), unitario = document.createElement('small'), costo = document.createElement('strong');
      equivalencia.textContent = i.cantidad_base === null ? 'Sin equivalencia' : `${n(i.cantidad_base)} ${i.unidad_base}`;
      unitario.textContent = `Costo promedio unitario: ${formatoCosto(i.costo_unitario)} por ${i.unidad_base}`;
      costo.textContent = `Costo: ${dinero(i.costo)}`;
      celda.replaceChildren(equivalencia, unitario, costo);
      if (i.errores.length) {
        const aviso = document.createElement('small'); aviso.textContent = `⚠ ${i.errores.join('. ')}`; celda.append(aviso);
      }
    }
  });
}
function programarCalculo() {
  versionCalculo++;
  clearTimeout(timerCalculo);
  ultimoCalculo = null;
  resumenPendiente('Actualizando costos de todos los ingredientes…');
  $('receta-ingredientes').querySelectorAll('[data-detalle]').forEach((c) => { c.textContent = 'Pendiente de recalcular'; });
  // Recalcular inmediatamente contra la misma operación backend en ambas modalidades.
  calcular();
}
function payload() {
  return { revision_id: configuracion.revision_id, ingredientes: ingredientes.map((i) => ({
    insumo_id: i.insumo_id, cantidad: i.cantidad, unidad_medida_id: i.unidad_medida_id,
  })) };
}
async function calcular(disparador = null) {
  clearTimeout(timerCalculo);
  if (!configuracion || !modal.open || ocupado) return;
  const actual = ++versionCalculo;
  error('receta-error');
  if (!ingredientes.length) { resumenPendiente('Agrega al menos un artículo.'); return; }
  const restaurar = disparador ? ocuparBoton(disparador, 'Consultando…') : () => {};
  $('receta-totales').setAttribute('aria-busy', 'true');
  try {
    const datos = await apiRecetas.calcular(configuracion.presentacion_id, payload());
    if (actual === versionCalculo && modal.open) mostrarCalculo(datos);
  } catch (e) {
    if (actual !== versionCalculo) return;
    error('receta-error', e.message);
    resumenPendiente('No se puede calcular la composición actual. Corrige los datos.');
  } finally {
    restaurar();
    if (actual === versionCalculo) $('receta-totales').removeAttribute('aria-busy');
  }
}
function renderIngredientes() {
  const totalPaginas = Math.max(1, Math.ceil(ingredientes.length / VISIBLES));
  paginaIngredientes = Math.max(1, Math.min(paginaIngredientes, totalPaginas));
  const inicio = (paginaIngredientes - 1) * VISIBLES;
  $('receta-ing-pagina').replaceChildren(...Array.from({ length: totalPaginas }, (_, i) => new Option(i + 1, i + 1)));
  $('receta-ing-pagina').value = paginaIngredientes;
  $('receta-ing-pagina').disabled = ingredientes.length === 0;
  $('receta-ing-paginas').textContent = `de ${totalPaginas}`;
  $('receta-ing-anterior').disabled = paginaIngredientes <= 1;
  $('receta-ing-siguiente').disabled = paginaIngredientes >= totalPaginas;
  $('receta-ing-contador').textContent = configuracion?.tipo === 'directo'
    ? `${ingredientes.length} artículo vinculado · consumo por presentación`
    : ingredientes.length
    ? `Ingredientes ${inicio + 1}–${Math.min(inicio + VISIBLES, ingredientes.length)} de ${ingredientes.length}`
    : '0 ingredientes · añade artículos para configurar';
  $('receta-ingredientes').replaceChildren(...ingredientes.slice(inicio, inicio + VISIBLES).map((i, local) => {
    const indice = inicio + local;
    const tr = document.createElement('tr'), articulo = document.createElement('td');
    articulo.textContent = i.articulo;
    const cantidad = document.createElement('input');
    cantidad.type = 'number'; cantidad.min = '0'; cantidad.max = '1000000000000';
    cantidad.className = 'q-control';
    cantidad.step = 'any'; cantidad.required = true; cantidad.value = i.cantidadTexto ?? i.cantidad;
    cantidad.dataset.indice = indice;
    cantidad.setAttribute('aria-label', `Cantidad de ${i.articulo}`);
    const unidad = document.createElement('select');
    unidad.className = 'q-control';
    unidad.required = true; unidad.setAttribute('aria-label', `Unidad de ${i.articulo}`);
    i.unidades_compatibles.forEach((u) => unidad.add(new Option(`${u.nombre} (${u.abreviatura})`, u.id)));
    // Permitir reconocer una unidad histórica inválida, sin ofrecerla como nueva.
    if (![...unidad.options].some((o) => Number(o.value) === i.unidad_medida_id)) unidad.add(new Option(`${i.unidad_ingresada || 'Unidad anterior'} (incompatible)`, i.unidad_medida_id));
    unidad.value = i.unidad_medida_id;
    const actualizarConteo = () => {
      const u = i.unidades_compatibles.find((u) => u.id === Number(unidad.value));
      cantidad.step = u?.es_conteo ? '1' : 'any'; cantidad.min = u?.es_conteo ? '1' : '0';
    };
    actualizarConteo();
    cantidad.addEventListener('input', () => { i.cantidadTexto = cantidad.value; i.cantidad = Number(cantidad.value); programarCalculo(); });
    unidad.addEventListener('change', () => { i.unidad_medida_id = Number(unidad.value); actualizarConteo(); programarCalculo(); });
    tr.append(articulo);
    for (const el of [cantidad, unidad]) { const td = document.createElement('td'); td.append(el); tr.append(td); }
    const detalle = document.createElement('td'); detalle.className = 'receta-detalle'; detalle.dataset.detalle = indice; detalle.textContent = 'Pendiente de cálculo'; tr.append(detalle);
    const accion = document.createElement('td');
    const retirar = boton('Retirar', () => { ingredientes.splice(indice, 1); renderIngredientes(); actualizarSeleccionArticulos(); programarCalculo(); });
    retirar.classList.add('q-btn--destructivo', 'q-btn--compacto'); accion.append(retirar);
    tr.append(accion); return tr;
  }));
  if (!ingredientes.length) {
    const tr = document.createElement('tr'), td = document.createElement('td');
    td.colSpan = 5;
    td.append(crearEstado('vacio', { mensaje: configuracion?.tipo === 'directo'
      ? 'Selecciona el artículo a vincular desde el buscador superior.'
      : 'Añade artículos desde el buscador superior para configurar la composición.' }));
    tr.append(td); $('receta-ingredientes').append(tr);
  }
  if (ultimoCalculo) mostrarCalculo(ultimoCalculo);
}
$('receta-ing-anterior').addEventListener('click', () => { if (paginaIngredientes > 1) { paginaIngredientes--; renderIngredientes(); } });
$('receta-ing-siguiente').addEventListener('click', () => {
  if (paginaIngredientes < Math.ceil(ingredientes.length / VISIBLES)) { paginaIngredientes++; renderIngredientes(); }
});
$('receta-ing-pagina').addEventListener('change', () => { paginaIngredientes = Number($('receta-ing-pagina').value); renderIngredientes(); });
function actualizarSeleccionArticulos() {
  $('receta-resultados').querySelectorAll('[data-articulo]').forEach((b) => {
    const agregado = ingredientes.some((i) => i.insumo_id === Number(b.dataset.articulo));
    b.setAttribute('aria-pressed', String(agregado));
    b.querySelector('span').textContent = `${agregado ? '✓' : '+'} ${b.dataset.nombre} · ${agregado ? 'Agregado' : 'Agregar'}`;
  });
}
async function buscarArticulos() {
  const actual = ++versionArticulos;
  controladorArticulos?.abort(); controladorArticulos = new AbortController();
  finalizarCargaArticulos?.();
  const finalizar = iniciarCarga($('receta-resultados'), { tipo: 'listado', filas: 5, mensaje: 'Buscando artículos activos' });
  finalizarCargaArticulos = finalizar;
  $('receta-art-anterior').disabled = true; $('receta-art-siguiente').disabled = true;
  try {
    // La API conserva sus 10 resultados: cada lote se presenta en dos páginas de 5.
    const paginaServidor = Math.ceil(paginaArticulos / 2), inicio = ((paginaArticulos - 1) % 2) * VISIBLES;
    const lista = await apiRecetas.articulos({ q: $('receta-buscar').value.trim(), pagina: paginaServidor }, controladorArticulos.signal);
    if (actual !== versionArticulos || !modal.open) return;
    const visibles = lista.datos.slice(inicio, inicio + VISIBLES);
    if (!visibles.length && paginaArticulos > 1) { paginaArticulos--; return buscarArticulos(); }
    $('receta-resultados').replaceChildren(...visibles.map((i) => {
      const b = boton('', () => {
        if (!configuracion || ocupado) return;
        if (ingredientes.some((d) => d.insumo_id === i.id)) { toast('El artículo ya está en la composición.'); return; }
        if (configuracion.tipo === 'directo' && ingredientes.length) {
          if (!confirm('¿Reemplazar el artículo vinculado en este borrador?')) return;
          ingredientes = [];
        }
        ingredientes.push({ insumo_id: i.id, articulo: i.nombre, cantidad: 1,
          unidad_medida_id: i.unidad_medida_id, unidades_compatibles: i.unidades });
        paginaIngredientes = Math.ceil(ingredientes.length / VISIBLES);
        renderIngredientes(); actualizarSeleccionArticulos(); programarCalculo();
      });
      b.classList.add('receta-articulo-opcion'); b.dataset.articulo = i.id; b.dataset.nombre = i.nombre;
      const nombre = document.createElement('span'), costo = document.createElement('small');
      costo.textContent = `${formatoCosto(i.costo_unitario)} / ${i.unidad_base}`; b.append(nombre, costo);
      return b;
    }));
    actualizarSeleccionArticulos();
    if (!visibles.length) $('receta-resultados').replaceChildren(crearEstado('sin-coincidencias', { mensaje: 'No hay artículos activos para esta búsqueda.' }));
    const desde = (paginaArticulos - 1) * VISIBLES + 1;
    $('receta-art-pagina').textContent = visibles.length ? `Página ${paginaArticulos} · artículos ${desde}–${desde + visibles.length - 1}` : 'Sin resultados';
    $('receta-art-anterior').disabled = paginaArticulos <= 1;
    $('receta-art-siguiente').disabled = inicio + VISIBLES >= lista.datos.length && !lista.siguiente;
  } catch (e) {
    if (actual === versionArticulos && e.name !== 'AbortError') $('receta-resultados').replaceChildren(
      crearEstado('conexion', { mensaje: e.message, accion: buscarArticulos, textoAccion: 'Reintentar búsqueda' }));
  } finally {
    finalizar();
    if (finalizarCargaArticulos === finalizar) finalizarCargaArticulos = null;
  }
}
$('receta-buscar').addEventListener('input', () => {
  controladorArticulos?.abort(); versionArticulos++;
  finalizarCargaArticulos?.(); finalizarCargaArticulos = null;
  $('receta-resultados').textContent = 'Actualizando búsqueda…';
  $('receta-art-anterior').disabled = true; $('receta-art-siguiente').disabled = true;
  clearTimeout(timerArticulos); timerArticulos = setTimeout(() => { paginaArticulos = 1; buscarArticulos(); }, 300);
});
$('receta-art-anterior').addEventListener('click', () => { if (paginaArticulos > 1) { paginaArticulos--; buscarArticulos(); } });
$('receta-art-siguiente').addEventListener('click', () => { paginaArticulos++; buscarArticulos(); });
$('receta-producto').addEventListener('change', () => {
  actualizarModalidad();
  configuracion = null; ingredientes = []; versionCalculo++; ultimoCalculo = null; paginaIngredientes = 1;
  composicionGuardada = huellaComposicion();
  seleccionarPresentaciones($('receta-producto').value);
  renderIngredientes(); resumenPendiente('Selecciona una presentación.'); actualizarSeleccionArticulos(); bloquear(false);
});
$('receta-presentacion').addEventListener('change', async () => {
  const id = Number($('receta-presentacion').value), actual = ++versionEditor;
  configuracion = null; ingredientes = []; versionCalculo++; ultimoCalculo = null; paginaIngredientes = 1;
  composicionGuardada = huellaComposicion();
  renderIngredientes(); resumenPendiente('Consultando presentación…');
  if (!id) { bloquear(false); return; }
  bloquear(true); error('receta-error');
  try {
    const datos = await apiRecetas.obtener(id);
    if (actual === versionEditor) { mostrarConfiguracion(datos); actualizarSeleccionArticulos(); }
  } catch (e) { error('receta-error', e.message); }
  finally { if (actual === versionEditor) bloquear(false); }
});
async function operacion(accion, cerrar = true, disparador = $('receta-guardar')) {
  if (ocupado || !configuracion) return;
  const restaurar = ocuparBoton(disparador, disparador === $('receta-guardar') ? 'Guardando…' : 'Procesando…');
  bloquear(true); error('receta-error'); versionCalculo++;
  form.setAttribute('aria-busy', 'true');
  try {
    const datos = await accion();
    if (cerrar) {
      limpiarEditor(); toast('Configuración guardada. No se modificaron existencias.', 'exito');
      document.dispatchEvent(new CustomEvent('qente:composicion-actualizada'));
      if (!$('modulo-recetas').classList.contains('oculto')) cargarRecetas();
    } else {
      ingredientes = datos.ingredientes.map((i) => ({ ...i }));
      paginaIngredientes = 1; ultimoCalculo = datos;
      renderIngredientes(); mostrarCalculo(datos);
      actualizarSeleccionArticulos();
      $('receta-estado').textContent = 'Copia independiente en borrador. Revisa cantidades y guarda para confirmar.';
    }
  } catch (e) { error('receta-error', e.message); }
  finally { restaurar(); form.removeAttribute('aria-busy'); bloquear(false); }
}
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!configuracion) return;
  // Los ingredientes fuera de pantalla también deben validarse y enviarse.
  const invalido = ingredientes.findIndex((i) => {
    const conteo = i.unidades_compatibles.find((u) => u.id === i.unidad_medida_id)?.es_conteo;
    return !Number.isFinite(i.cantidad) || i.cantidad <= 0 || i.cantidad > 1e12 || (conteo && !Number.isSafeInteger(i.cantidad));
  });
  if (invalido >= 0) {
    paginaIngredientes = Math.floor(invalido / VISIBLES) + 1; renderIngredientes();
    error('receta-error', `Revisa la cantidad de "${ingredientes[invalido].articulo}".`);
    $('receta-ingredientes').querySelector(`[data-indice="${invalido}"]`)?.focus(); return;
  }
  if (!form.reportValidity()) return;
  operacion(() => apiRecetas.guardar(configuracion.presentacion_id, payload()));
});
$('receta-desactivar').addEventListener('click', () => {
  if (!configuracion?.revision_id || !confirm(`¿${configuracion.estado ? 'Desactivar' : 'Reactivar'} la composición guardada? Los cambios sin guardar del formulario no se aplicarán.`)) return;
  operacion(() => apiRecetas.estado(configuracion.presentacion_id, configuracion.revision_id, configuracion.estado ? 0 : 1), true, $('receta-desactivar'));
});
$('receta-copiar').addEventListener('click', () => {
  const origen = Number($('receta-origen').value);
  if (!configuracion || !origen || !confirm('¿Reemplazar el borrador por una copia independiente? La receta de origen no cambiará.')) return;
  operacion(() => apiRecetas.copiar(configuracion.presentacion_id, origen), false, $('receta-copiar'));
});
$('receta-calcular').addEventListener('click', () => calcular($('receta-calcular')));
$('recetas-crear').addEventListener('click', () => { paginaArticulos = 1; abrirEditor(); });
function limpiarEditor() {
  versionEditor++; versionCalculo++; versionArticulos++;
  clearTimeout(timerCalculo); clearTimeout(timerArticulos);
  controladorArticulos?.abort(); controladorArticulos = null;
  finalizarCargaEditor?.(); finalizarCargaEditor = null;
  finalizarCargaArticulos?.(); finalizarCargaArticulos = null;
  $('receta-totales').removeAttribute('aria-busy');
  actualizarModalidad();
  $('receta-carga').hidden = true; form.hidden = false;
  configuracion = null; ingredientes = []; ultimoCalculo = null; fijo = false;
  composicionGuardada = huellaComposicion();
  paginaArticulos = 1; paginaIngredientes = 1;
  form.reset();
  form.querySelectorAll('input, select').forEach((el) => el.setCustomValidity(''));
  for (const id of ['receta-producto', 'receta-presentacion', 'receta-origen',
    'receta-resultados', 'receta-estado', 'receta-totales', 'receta-art-pagina']) $(id).replaceChildren();
  $('receta-copia').classList.add('oculto');
  $('receta-art-anterior').disabled = true; $('receta-art-siguiente').disabled = true;
  error('receta-error'); renderIngredientes(); bloquear(false);
  modal.close();
}
function cerrarEditor() {
  if (ocupado) return;
  if (huellaComposicion() !== composicionGuardada &&
      !confirm('Hay cambios sin guardar. ¿Descartarlos y cerrar la composición?')) return;
  // No tocar filtros, búsqueda, página ni peticiones del listado principal.
  limpiarEditor();
}
$('receta-cancelar').addEventListener('click', cerrarEditor);
$('receta-cerrar').addEventListener('click', cerrarEditor);
modal.addEventListener('cancel', (e) => { e.preventDefault(); cerrarEditor(); });
document.addEventListener('qente:configurar-presentacion', (e) => {
  paginaArticulos = 1; abrirEditor(e.detail.presentacionId);
});
