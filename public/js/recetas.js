import { apiRecetas } from './api.js?v=qente-006';
import { toast } from './util.js';

const $ = (id) => document.getElementById(id);
const numero = new Intl.NumberFormat('es-PE', { maximumSignificantDigits: 17 });
const n = (v) => numero.format(v);
const dinero = (v) => v === null ? 'Desconocido / incompleto' : `S/ ${n(v)}`;
const estados = { pendiente: 'Pendiente de configuración', configurada: 'Configurada',
  inactiva: 'Desactivada', invalida: 'Requiere revisión' };
const filtros = $('recetas-filtros'), tabla = $('recetas-filas');
const modal = $('receta-modal'), form = $('receta-form');
let pagina = 1, paginas = 1, versionLista = 0, controladorLista, timerLista;
let catalogos, configuracion, ingredientes = [], fijo = false, ocupado = false;
let versionEditor = 0, versionCalculo = 0, timerCalculo;
let paginaArticulos = 1, versionArticulos = 0, controladorArticulos, timerArticulos;

function error(id, mensaje = '') {
  $(id).textContent = mensaje;
  $(id).classList.toggle('oculto', !mensaje);
}
function mensajeTabla(texto) {
  const tr = document.createElement('tr'), td = document.createElement('td');
  td.colSpan = 6; td.textContent = texto; tr.append(td); tabla.replaceChildren(tr);
}
function boton(texto, accion) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'inventario-secondary'; b.textContent = texto;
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
  const actual = ++versionLista;
  controladorLista?.abort(); controladorLista = new AbortController();
  mensajeTabla('Cargando recetas…'); error('recetas-error');
  $('recetas-anterior').disabled = true; $('recetas-siguiente').disabled = true;
  const params = Object.fromEntries([...new FormData(filtros)].filter(([, v]) => v));
  params.pagina = pagina;
  try {
    const [lista, resumen] = await Promise.all([
      apiRecetas.listar(params, controladorLista.signal), apiRecetas.resumen(), cargarCatalogos(),
    ]);
    if (actual !== versionLista) return;
    pagina = lista.pagina; paginas = lista.paginas;
    $('recetas-productos').textContent = resumen.productos_preparados;
    $('recetas-configuradas').textContent = resumen.recetas_configuradas;
    $('recetas-pendientes').textContent = resumen.sin_receta;
    $('recetas-directas').textContent = resumen.vinculaciones_directas;
    if (!lista.datos.length) mensajeTabla('No hay presentaciones preparadas para estos filtros.');
    else tabla.replaceChildren(...lista.datos.map((p) => {
      const tr = document.createElement('tr');
      [p.producto, `${p.presentacion}${p.presentacion_estado ? '' : ' (inactiva)'}`, p.cantidad_ingredientes,
        dinero(p.costo_total), `${estados[p.estado_configuracion]}${p.errores.length ? ` · ${p.errores.join('. ')}` : ''}`].forEach((texto) => {
        const td = document.createElement('td'); td.textContent = texto; tr.append(td);
      });
      const acciones = document.createElement('td');
      acciones.append(boton(p.revision_id ? 'Consultar / editar receta' : 'Configurar receta', () => abrirEditor(p.presentacion_id)),
        boton('Abrir producto', () => document.dispatchEvent(new CustomEvent('qente:abrir-producto-receta', { detail: { productoId: p.producto_id } }))));
      tr.append(acciones); return tr;
    }));
    $('recetas-registros').textContent = `${lista.total} presentaciones`;
    $('recetas-pagina').textContent = `Página ${pagina} de ${paginas}`;
    $('recetas-anterior').disabled = pagina <= 1; $('recetas-siguiente').disabled = pagina >= paginas;
  } catch (e) {
    if (actual !== versionLista || e.name === 'AbortError') return;
    error('recetas-error', e.message); mensajeTabla('No se pudieron cargar las recetas.');
    for (const id of ['recetas-productos', 'recetas-configuradas', 'recetas-pendientes', 'recetas-directas']) $(id).textContent = '—';
    $('recetas-registros').textContent = 'Sin datos disponibles'; $('recetas-pagina').textContent = '—';
  }
}
filtros.addEventListener('submit', (e) => { e.preventDefault(); pagina = 1; cargarRecetas(); });
filtros.addEventListener('change', () => { pagina = 1; cargarRecetas(); });
filtros.elements.q.addEventListener('input', () => {
  clearTimeout(timerLista); timerLista = setTimeout(() => { pagina = 1; cargarRecetas(); }, 300);
});
$('recetas-anterior').addEventListener('click', () => { if (pagina > 1) { pagina--; cargarRecetas(); } });
$('recetas-siguiente').addEventListener('click', () => { if (pagina < paginas) { pagina++; cargarRecetas(); } });

function bloquear(valor) {
  ocupado = valor;
  $('receta-campos').disabled = valor;
  $('receta-cerrar').disabled = valor;
  $('receta-producto').disabled = fijo;
  $('receta-presentacion').disabled = fijo;
  $('receta-guardar').disabled = !configuracion?.presentacion_estado;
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
  document.querySelector('label[for="receta-producto"]').textContent = 'Producto preparado *';
  fijo = Boolean(id); configuracion = null; ingredientes = [];
  paginaArticulos = 1;
  error('receta-error'); error('recetas-error');
  $('receta-totales').textContent = ''; $('receta-estado').textContent = 'Cargando…';
  $('receta-resultados').replaceChildren(); $('receta-ingredientes').replaceChildren();
  form.reset(); bloquear(true);
  if (!modal.open) modal.showModal();
  try {
    await cargarCatalogos();
    const datos = id ? await apiRecetas.obtener(id) : null;
    if (actual !== versionEditor || !modal.open) return;
    if (datos?.tipo === 'directo') {
      $('receta-producto').replaceChildren(new Option(datos.producto, datos.producto_id));
      $('receta-presentacion').replaceChildren(new Option(datos.presentacion, datos.presentacion_id));
    } else {
      $('receta-producto').replaceChildren(new Option('Selecciona un producto preparado', ''),
        ...catalogos.productos.map((p) => new Option(`${p.nombre}${p.estado ? '' : ' (inactivo)'}`, p.id)));
      if (datos) {
        $('receta-producto').value = datos.producto_id;
        seleccionarPresentaciones(datos.producto_id);
        if (!datos.presentacion_estado) $('receta-presentacion').add(new Option(`${datos.presentacion} (inactiva)`, datos.presentacion_id));
        $('receta-presentacion').value = datos.presentacion_id;
      } else $('receta-presentacion').replaceChildren(new Option('Selecciona primero un producto', ''));
    }
    if (datos) mostrarConfiguracion(datos);
    else {
      $('receta-titulo').textContent = 'Crear receta';
      $('receta-estado').textContent = 'Selecciona un producto preparado y una presentación activa.';
      $('receta-copia').classList.add('oculto');
    }
    await buscarArticulos();
  } catch (e) { error('receta-error', e.message); }
  finally { if (actual === versionEditor) bloquear(false); }
}
function mostrarConfiguracion(datos) {
  configuracion = datos; ingredientes = datos.ingredientes.map((i) => ({ ...i }));
  const directo = datos.tipo === 'directo';
  $('receta-titulo').textContent = directo ? 'Vinculación directa con Inventario' : 'Configurar receta';
  document.querySelector('label[for="receta-producto"]').textContent = directo ? 'Producto de venta directa' : 'Producto preparado *';
  $('receta-estado').textContent = `${estados[datos.estado_configuracion]}${datos.errores.length ? ` · ${datos.errores.join('. ')}` : ''}. Cada guardado conserva una revisión anterior; no modifica stock.`;
  $('receta-desactivar').textContent = datos.estado ? 'Desactivar composición' : 'Reactivar composición guardada';
  $('receta-copia').classList.toggle('oculto', directo || !datos.presentacion_estado);
  $('receta-origen').replaceChildren(new Option('Selecciona origen', ''),
    ...catalogos.presentaciones.filter((p) => p.producto_id === datos.producto_id && p.id !== datos.presentacion_id)
      .map((p) => new Option(`${p.nombre}${p.estado ? '' : ' (inactiva)'}`, p.id)));
  renderIngredientes(); mostrarCalculo(datos); bloquear(false);
}
function mostrarCalculo(datos) {
  $('receta-totales').textContent = `Costo total estimado: ${dinero(datos.costo_total)} · Precio comercial: ${dinero(datos.precio_centimos / 100)} · Diferencia bruta: ${dinero(datos.diferencia_bruta)} · Margen bruto estimado: ${datos.margen_bruto_porcentaje === null ? 'No calculable' : `${n(datos.margen_bruto_porcentaje)} %`}`;
  datos.ingredientes.forEach((i, indice) => {
    const celda = $('receta-ingredientes').querySelector(`[data-detalle="${indice}"]`);
    if (celda) celda.textContent = `${i.cantidad_base === null ? 'Sin equivalencia' : `${n(i.cantidad_base)} ${i.unidad_base}`} · ${dinero(i.costo_unitario)} por ${i.unidad_base} · ${dinero(i.costo)}${i.errores.length ? ` · ${i.errores.join('. ')}` : ''}`;
  });
}
function programarCalculo() {
  versionCalculo++;
  clearTimeout(timerCalculo);
  $('receta-totales').textContent = 'Composición modificada. Consultando costos vigentes…';
  $('receta-ingredientes').querySelectorAll('[data-detalle]').forEach((c) => { c.textContent = 'Pendiente de recalcular'; });
  timerCalculo = setTimeout(calcular, 350);
}
function payload() {
  return { revision_id: configuracion.revision_id, ingredientes: ingredientes.map((i) => ({
    insumo_id: i.insumo_id, cantidad: i.cantidad, unidad_medida_id: i.unidad_medida_id,
  })) };
}
async function calcular() {
  clearTimeout(timerCalculo);
  if (!configuracion || !modal.open || ocupado) return;
  const actual = ++versionCalculo;
  error('receta-error');
  if (!ingredientes.length) { $('receta-totales').textContent = 'Agrega al menos un artículo.'; return; }
  try {
    const datos = await apiRecetas.calcular(configuracion.presentacion_id, payload());
    if (actual === versionCalculo && modal.open) mostrarCalculo(datos);
  } catch (e) {
    if (actual !== versionCalculo) return;
    error('receta-error', e.message);
    $('receta-totales').textContent = 'No se puede calcular la composición actual. Corrige los datos.';
  }
}
function renderIngredientes() {
  $('receta-ingredientes').replaceChildren(...ingredientes.map((i, indice) => {
    const tr = document.createElement('tr'), articulo = document.createElement('td');
    articulo.textContent = i.articulo;
    const cantidad = document.createElement('input');
    cantidad.type = 'number'; cantidad.min = '0'; cantidad.max = '1000000000000';
    cantidad.step = 'any'; cantidad.required = true; cantidad.value = i.cantidad;
    cantidad.setAttribute('aria-label', `Cantidad de ${i.articulo}`);
    const unidad = document.createElement('select');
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
    cantidad.addEventListener('input', () => { i.cantidad = Number(cantidad.value); programarCalculo(); });
    unidad.addEventListener('change', () => { i.unidad_medida_id = Number(unidad.value); actualizarConteo(); programarCalculo(); });
    tr.append(articulo);
    for (const el of [cantidad, unidad]) { const td = document.createElement('td'); td.append(el); tr.append(td); }
    const detalle = document.createElement('td'); detalle.dataset.detalle = indice; detalle.textContent = 'Pendiente de cálculo'; tr.append(detalle);
    const accion = document.createElement('td');
    accion.append(boton('Retirar', () => { ingredientes.splice(indice, 1); renderIngredientes(); programarCalculo(); }));
    tr.append(accion); return tr;
  }));
}
async function buscarArticulos() {
  const actual = ++versionArticulos;
  controladorArticulos?.abort(); controladorArticulos = new AbortController();
  $('receta-resultados').textContent = 'Buscando artículos…';
  $('receta-art-anterior').disabled = true; $('receta-art-siguiente').disabled = true;
  try {
    const lista = await apiRecetas.articulos({ q: $('receta-buscar').value.trim(), pagina: paginaArticulos }, controladorArticulos.signal);
    if (actual !== versionArticulos || !modal.open) return;
    $('receta-resultados').replaceChildren(...lista.datos.map((i) => boton(`${i.nombre} · agregar`, () => {
      if (!configuracion || ocupado) return;
      if (ingredientes.some((d) => d.insumo_id === i.id)) { toast('El artículo ya está en la composición.'); return; }
      if (configuracion.tipo === 'directo' && ingredientes.length) {
        if (!confirm('¿Reemplazar el artículo vinculado en este borrador?')) return;
        ingredientes = [];
      }
      ingredientes.push({ insumo_id: i.id, articulo: i.nombre, cantidad: 1,
        unidad_medida_id: i.unidad_medida_id, unidades_compatibles: i.unidades });
      renderIngredientes(); programarCalculo();
    })));
    if (!lista.datos.length) $('receta-resultados').textContent = 'Sin artículos activos para esta búsqueda.';
    $('receta-art-pagina').textContent = `Página ${paginaArticulos}`;
    $('receta-art-anterior').disabled = paginaArticulos <= 1; $('receta-art-siguiente').disabled = !lista.siguiente;
  } catch (e) { if (actual === versionArticulos && e.name !== 'AbortError') $('receta-resultados').textContent = e.message; }
}
$('receta-buscar').addEventListener('input', () => {
  clearTimeout(timerArticulos); timerArticulos = setTimeout(() => { paginaArticulos = 1; buscarArticulos(); }, 300);
});
$('receta-art-anterior').addEventListener('click', () => { if (paginaArticulos > 1) { paginaArticulos--; buscarArticulos(); } });
$('receta-art-siguiente').addEventListener('click', () => { paginaArticulos++; buscarArticulos(); });
$('receta-producto').addEventListener('change', () => {
  configuracion = null; ingredientes = []; versionCalculo++;
  seleccionarPresentaciones($('receta-producto').value);
  renderIngredientes(); $('receta-totales').textContent = ''; bloquear(false);
});
$('receta-presentacion').addEventListener('change', async () => {
  const id = Number($('receta-presentacion').value), actual = ++versionEditor;
  configuracion = null; ingredientes = []; versionCalculo++;
  if (!id) { renderIngredientes(); bloquear(false); return; }
  bloquear(true); error('receta-error');
  try {
    const datos = await apiRecetas.obtener(id);
    if (actual === versionEditor) mostrarConfiguracion(datos);
  } catch (e) { error('receta-error', e.message); }
  finally { if (actual === versionEditor) bloquear(false); }
});
async function operacion(accion, cerrar = true) {
  if (ocupado || !configuracion) return;
  bloquear(true); error('receta-error'); versionCalculo++;
  try {
    const datos = await accion();
    if (cerrar) {
      modal.close(); toast('Configuración guardada. No se modificaron existencias.', 'exito');
      document.dispatchEvent(new CustomEvent('qente:composicion-actualizada'));
      if (!$('modulo-recetas').classList.contains('oculto')) cargarRecetas();
    } else {
      ingredientes = datos.ingredientes.map((i) => ({ ...i }));
      renderIngredientes(); mostrarCalculo(datos);
      $('receta-estado').textContent = 'Copia independiente en borrador. Revisa cantidades y guarda para confirmar.';
    }
  } catch (e) { error('receta-error', e.message); }
  finally { bloquear(false); }
}
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!configuracion || !form.reportValidity()) return;
  operacion(() => apiRecetas.guardar(configuracion.presentacion_id, payload()));
});
$('receta-desactivar').addEventListener('click', () => {
  if (!configuracion?.revision_id || !confirm(`¿${configuracion.estado ? 'Desactivar' : 'Reactivar'} la composición guardada? Los cambios sin guardar del formulario no se aplicarán.`)) return;
  operacion(() => apiRecetas.estado(configuracion.presentacion_id, configuracion.revision_id, configuracion.estado ? 0 : 1));
});
$('receta-copiar').addEventListener('click', () => {
  const origen = Number($('receta-origen').value);
  if (!configuracion || !origen || !confirm('¿Reemplazar el borrador por una copia independiente? La receta de origen no cambiará.')) return;
  operacion(() => apiRecetas.copiar(configuracion.presentacion_id, origen), false);
});
$('receta-calcular').addEventListener('click', calcular);
$('recetas-crear').addEventListener('click', () => { paginaArticulos = 1; abrirEditor(); });
function cerrarEditor() {
  if (ocupado) return;
  versionEditor++; versionCalculo++; versionArticulos++;
  clearTimeout(timerCalculo); clearTimeout(timerArticulos);
  controladorArticulos?.abort(); modal.close();
}
$('receta-cerrar').addEventListener('click', cerrarEditor);
modal.addEventListener('cancel', (e) => { e.preventDefault(); cerrarEditor(); });
document.addEventListener('qente:configurar-presentacion', (e) => {
  paginaArticulos = 1; abrirEditor(e.detail.presentacionId);
});
