/**
 * QENTE-004-B — Insumos. La API es la única fuente de estados e indicadores.
 */
import { apiInventario } from './api.js?v=qente-004-c';
import './movimientos.js?v=qente-ui-003';
import { gestionarCategorias } from './categorias.js?v=qente-ui-003';
import { toast } from './util.js?v=qente-ui-003';

const porId = (id) => document.getElementById(id);
const tabla = porId('inventario-filas');
const plantilla = porId('inventario-fila');
const busqueda = porId('inventario-busqueda');
const categoria = porId('inventario-categoria');
const estadoStock = porId('inventario-estado-stock');
const errorVista = porId('inventario-error');
const modal = porId('inventario-modal');
const formulario = porId('inventario-form');
const guardar = porId('inventario-guardar');
const errorFormulario = porId('inventario-form-error');
const campo = (nombre) => formulario.elements.namedItem(nombre);
const cantidades = new Intl.NumberFormat('es-PE', { maximumSignificantDigits: 17 });
const dinero = (v) => v === null ? 'Desconocido' : `S/ ${cantidades.format(v)}`;
const ESTADOS = {
  en_stock: { texto: 'En stock', clase: 'inventario-tone-green' },
  stock_bajo: { texto: 'Stock bajo', clase: 'inventario-tone-yellow' },
  sin_stock: { texto: 'Sin stock', clase: 'inventario-tone-red' },
};
let pagina = 1;
let paginas = 1;
let peticionActual;
let version = 0;
let catalogosPendientes;
let idEdicion = null;
// El PUT actual reemplaza imagen_url: conservarla aunque ya no sea un campo visible.
let imagenConservada = '';
let guardando = false;
let temporizadorBusqueda;
let claveAlta, solicitudAlta;
let unidadOriginal;
document.addEventListener('qente:inventario-actualizado', () => cargarInventario());

function mensajeError(error) {
  return error.status ? error.message : 'No se pudo conectar con el servidor. Intenta nuevamente.';
}

function mostrarError(elemento, mensaje) {
  elemento.textContent = mensaje;
  elemento.classList.toggle('oculto', !mensaje);
}

function cargarCatalogos() {
  if (!catalogosPendientes) {
    catalogosPendientes = apiInventario.catalogos().then((datos) => {
      const seleccion = categoria.value;
      const seleccionFormulario = campo('categoria_id').value;
      const unidadSeleccionada = campo('unidad_medida_id').value;
      categoria.replaceChildren(new Option('Todas las categorías', ''));
      campo('categoria_id').replaceChildren(new Option('Selecciona una categoría', ''));
      campo('unidad_medida_id').replaceChildren(new Option('Selecciona una unidad', ''));
      datos.categorias.forEach((c) => {
        categoria.add(new Option(c.nombre, c.id));
        campo('categoria_id').add(new Option(c.nombre, c.id));
      });
      datos.unidades.forEach((u) => campo('unidad_medida_id').add(new Option(`${u.nombre} (${u.abreviatura})`, u.id)));
      categoria.value = seleccion;
      campo('categoria_id').value = seleccionFormulario;
      campo('unidad_medida_id').value = unidadSeleccionada;
      return datos;
    }).catch((error) => {
      catalogosPendientes = null;
      throw error;
    });
  }
  return catalogosPendientes;
}
porId('inventario-gestionar-categorias').addEventListener('click', () => gestionarCategorias('inventario'));
document.addEventListener('qente:categorias-actualizadas', async (evento) => {
  if (evento.detail.ambito !== 'inventario') return;
  catalogosPendientes = null;
  try {
    await cargarCatalogos();
    pagina = 1;
    await cargarInventario();
  } catch (e) { mostrarError(errorVista, mensajeError(e)); }
});

function mensajeTabla(texto) {
  const fila = document.createElement('tr');
  const celda = document.createElement('td');
  celda.colSpan = 8;
  celda.className = 'inventario-empty-cell';
  celda.textContent = texto;
  fila.append(celda);
  tabla.replaceChildren(fila);
}

function renderizarFilas(datos) {
  if (!datos.length) {
    mensajeTabla('No hay artículos para esta búsqueda. Puedes agregar un artículo o cambiar los filtros.');
    return;
  }
  const filas = datos.map((insumo) => {
    const fila = plantilla.content.firstElementChild.cloneNode(true);
    const dato = (nombre) => fila.querySelector(`[data-campo="${nombre}"]`);
    dato('nombre').textContent = insumo.nombre;
    dato('categoria').textContent = insumo.categoria;
    dato('stock-actual').textContent = `${cantidades.format(insumo.stock_actual)} ${insumo.unidad_abreviatura}`;
    dato('stock-minimo').textContent = `${cantidades.format(insumo.stock_minimo)} ${insumo.unidad_abreviatura}`;
    dato('costo').textContent = `${dinero(insumo.costo_unitario)} por ${insumo.unidad_abreviatura}`;
    dato('valor').textContent = dinero(insumo.valor_existencias);
    const estado = ESTADOS[insumo.estado_stock];
    dato('estado').textContent = estado.texto;
    dato('estado').classList.add(estado.clase);
    if (!insumo.estado) {
      fila.classList.add('inventario-inactivo');
      dato('estado').textContent = 'Inactivo';
      fila.querySelector('[data-accion="editar"]').disabled = true;
      const reactivar = fila.querySelector('[data-accion="desactivar"]');
      reactivar.dataset.accion = 'reactivar';
      reactivar.textContent = 'Reactivar';
      reactivar.title = 'Reactivar artículo';
      reactivar.setAttribute('aria-label', 'Reactivar artículo');
    }
    fila.querySelectorAll('[data-accion]').forEach((boton) => {
      boton.dataset.id = insumo.id;
      boton.dataset.nombre = insumo.nombre;
    });
    return fila;
  });
  tabla.replaceChildren(...filas);
}

function renderizarResumen(datos) {
  porId('inventario-total').textContent = datos.indicadores.total;
  porId('inventario-en-stock').textContent = datos.indicadores.en_stock;
  porId('inventario-stock-bajo').textContent = datos.indicadores.stock_bajo;
  const alertas = datos.alertas.map((alerta) => {
    const fila = document.createElement('li');
    const icono = document.createElement('span');
    icono.className = `inventario-alert-dot ${ESTADOS[alerta.estado_stock].clase}`;
    icono.setAttribute('aria-hidden', 'true');
    const contenido = document.createElement('span');
    contenido.textContent = alerta.nombre;
    const detalle = document.createElement('small');
    detalle.textContent = `${ESTADOS[alerta.estado_stock].texto} · ${cantidades.format(alerta.stock_actual)} ${alerta.unidad_abreviatura}`;
    contenido.append(detalle);
    fila.append(icono, contenido);
    return fila;
  });
  if (!alertas.length) {
    const vacio = document.createElement('li');
    vacio.textContent = 'Sin alertas de stock en artículos activos.';
    alertas.push(vacio);
  }
  porId('inventario-alertas').replaceChildren(...alertas);
}

export async function cargarInventario() {
  const actual = ++version;
  peticionActual?.abort();
  peticionActual = new AbortController();
  const { signal } = peticionActual;
  mostrarError(errorVista, '');
  mensajeTabla('Cargando artículos…');
  porId('inventario-anterior').disabled = true;
  porId('inventario-siguiente').disabled = true;
  const params = { pagina, limite: 10 };
  params.estado = porId('inventario-actividad').value;
  if (busqueda.value.trim()) params.q = busqueda.value.trim();
  if (categoria.value) params.categoria_id = categoria.value;
  if (estadoStock.value) params.estado_stock = estadoStock.value;
  try {
    const [lista, resumen] = await Promise.all([
      apiInventario.listar(params, signal), apiInventario.resumen(signal), cargarCatalogos(),
    ]);
    if (actual !== version) return;
    pagina = lista.pagina;
    paginas = lista.paginas;
    renderizarFilas(lista.datos);
    renderizarResumen(resumen);
    porId('inventario-registros').textContent = `Registros: ${lista.total}`;
    porId('inventario-pagina').textContent = `Página ${pagina} de ${paginas}`;
    porId('inventario-anterior').disabled = pagina <= 1;
    porId('inventario-siguiente').disabled = pagina >= paginas;
  } catch (error) {
    if (actual !== version || error.name === 'AbortError') return;
    mostrarError(errorVista, mensajeError(error));
    mensajeTabla('No se pudieron cargar los artículos.');
    ['inventario-total', 'inventario-en-stock', 'inventario-stock-bajo'].forEach((id) => { porId(id).textContent = '—'; });
    porId('inventario-registros').textContent = 'Registros: —';
    porId('inventario-pagina').textContent = 'Página —';
    const aviso = document.createElement('li');
    aviso.textContent = 'No se pudieron cargar las alertas.';
    porId('inventario-alertas').replaceChildren(aviso);
  }
}

function nuevaBusqueda() {
  clearTimeout(temporizadorBusqueda);
  pagina = 1;
  cargarInventario();
}
busqueda.addEventListener('input', () => {
  clearTimeout(temporizadorBusqueda);
  temporizadorBusqueda = setTimeout(nuevaBusqueda, 300);
});
categoria.addEventListener('change', nuevaBusqueda);
estadoStock.addEventListener('change', nuevaBusqueda);
porId('inventario-actividad').addEventListener('change', nuevaBusqueda);
porId('inventario-toggle-filtros').addEventListener('click', (evento) => {
  const oculto = porId('inventario-filtros').classList.toggle('oculto');
  evento.currentTarget.setAttribute('aria-expanded', String(!oculto));
});
porId('inventario-anterior').addEventListener('click', () => {
  if (pagina > 1) { pagina--; cargarInventario(); }
});
porId('inventario-siguiente').addEventListener('click', () => {
  if (pagina < paginas) { pagina++; cargarInventario(); }
});

async function abrirFormulario(id = null) {
  await cargarCatalogos();
  const insumo = id ? await apiInventario.obtener(id) : null;
  if (porId('modulo-inventario').classList.contains('oculto')) return;
  idEdicion = id;
  claveAlta = null;
  solicitudAlta = null;
  unidadOriginal = insumo?.unidad ?? null;
  imagenConservada = insumo?.imagen_url ?? '';
  formulario.reset();
  [...formulario.elements].forEach((elemento) => elemento.setCustomValidity?.(''));
  mostrarError(errorFormulario, '');
  campo('stock_inicial').disabled = Boolean(id);
  campo('stock_inicial').required = !id;
  porId('insumo-stock-label').textContent = id ? 'Stock actual (solo lectura)' : 'Stock inicial *';
  porId('inventario-modal-titulo').textContent = id ? 'Editar artículo' : 'Agregar artículo';
  guardar.textContent = id ? 'Guardar cambios' : 'Guardar artículo';
  if (insumo) {
    ['nombre', 'categoria_id', 'unidad_medida_id', 'stock_minimo', 'costo_unitario', 'descripcion']
      .forEach((nombre) => { campo(nombre).value = insumo[nombre] ?? ''; });
    campo('stock_inicial').value = insumo.stock_actual;
  }
  actualizarEtiquetaCosto();
  if (!modal.open) modal.showModal();
}

porId('inventario-agregar').addEventListener('click', async (evento) => {
  const boton = evento.currentTarget;
  boton.disabled = true;
  try { await abrirFormulario(); }
  catch (error) { mostrarError(errorVista, mensajeError(error)); }
  finally { boton.disabled = false; }
});

tabla.addEventListener('click', async (evento) => {
  const boton = evento.target.closest('[data-accion]');
  if (!boton || boton.disabled) return;
  const id = Number(boton.dataset.id);
  if (boton.dataset.accion === 'desactivar' &&
      !confirm(`¿Desactivar "${boton.dataset.nombre}"? Se conservará el registro y dejará de aparecer en el inventario activo.`)) return;
  boton.disabled = true;
  try {
    if (boton.dataset.accion === 'editar') await abrirFormulario(id);
    else {
      const reactivar = boton.dataset.accion === 'reactivar';
      if (reactivar) await apiInventario.reactivar(id);
      else await apiInventario.desactivar(id);
      toast(reactivar ? 'Artículo reactivado.' : 'Artículo desactivado.', 'exito');
      await cargarInventario();
    }
  } catch (error) { mostrarError(errorVista, mensajeError(error)); }
  finally { boton.disabled = false; }
});

function cerrarFormulario() {
  if (!guardando) modal.close();
}
porId('inventario-cerrar').addEventListener('click', cerrarFormulario);
porId('inventario-cancelar').addEventListener('click', cerrarFormulario);
modal.addEventListener('cancel', (evento) => { if (guardando) evento.preventDefault(); });
formulario.addEventListener('input', (evento) => evento.target.setCustomValidity?.(''));
formulario.addEventListener('change', (evento) => evento.target.setCustomValidity?.(''));

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (guardando) return;
  campo('nombre').setCustomValidity(campo('nombre').value.trim() ? '' : 'Ingresa el nombre del artículo.');
  if (!formulario.reportValidity()) return;
  const datos = {
    nombre: campo('nombre').value.trim(),
    categoria_id: Number(campo('categoria_id').value),
    unidad_medida_id: Number(campo('unidad_medida_id').value),
    stock_minimo: Number(campo('stock_minimo').value),
    costo_unitario: campo('costo_unitario').value === '' ? null : Number(campo('costo_unitario').value),
    imagen_url: imagenConservada,
    descripcion: campo('descripcion').value.trim(),
  };
  if (!idEdicion) datos.stock_inicial = Number(campo('stock_inicial').value);
  if (!idEdicion) {
    const solicitud = JSON.stringify(datos);
    if (solicitud !== solicitudAlta) { claveAlta = crypto.randomUUID(); solicitudAlta = solicitud; }
    datos.clave_operacion = claveAlta;
  }
  guardando = true;
  guardar.disabled = true;
  guardar.textContent = 'Guardando…';
  formulario.setAttribute('aria-busy', 'true');
  mostrarError(errorFormulario, '');
  try {
    if (idEdicion) await apiInventario.editar(idEdicion, datos);
    else await apiInventario.crear(datos);
    modal.close();
    toast(idEdicion ? 'Artículo actualizado.' : 'Artículo registrado.', 'exito');
    if (!idEdicion) pagina = 1;
    await cargarInventario();
  } catch (error) {
    mostrarError(errorFormulario, mensajeError(error));
    Object.entries(error.datos?.campos || {}).forEach(([nombre, mensaje]) => {
      campo(nombre)?.setCustomValidity(mensaje);
    });
    formulario.reportValidity();
  } finally {
    guardando = false;
    guardar.disabled = false;
    guardar.textContent = idEdicion ? 'Guardar cambios' : 'Guardar artículo';
    formulario.removeAttribute('aria-busy');
  }
});

function actualizarEtiquetaCosto() {
  const texto = unidadOriginal || campo('unidad_medida_id').selectedOptions[0]?.textContent || 'unidad base';
  porId('insumo-costo-label').textContent = `Costo por ${texto} (S/)`;
}
campo('unidad_medida_id').addEventListener('change', actualizarEtiquetaCosto);
