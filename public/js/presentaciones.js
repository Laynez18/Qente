import { apiPresentaciones } from './api.js?v=qente-006';
import { formatoMoneda, toast } from './util.js?v=qente-ui-003';

const porId = (id) => document.getElementById(id);
const seccion = porId('producto-presentaciones');
const filas = porId('presentaciones-filas');
const formulario = porId('presentacion-form');
const guardar = porId('presentacion-guardar');
const nombre = porId('pre-nombre');
const cantidad = porId('pre-cantidad');
const unidad = porId('pre-unidad');
const precio = porId('pre-precio');
const estado = porId('pre-estado');
const cantidades = new Intl.NumberFormat('es-PE', { maximumSignificantDigits: 15 });
let productoActual = null;
let idEdicion = null;
let registros = [];
let unidades = [];
let ocupado = false;
let version = 0;
let controlador;

export const presentacionesOcupadas = () => ocupado;
function error(mensaje = '') {
  porId('presentaciones-error').textContent = mensaje;
  porId('presentaciones-error').classList.toggle('oculto', !mensaje);
}
function limpiar() {
  idEdicion = null;
  formulario.reset();
  cantidad.setCustomValidity('');
  cantidad.step = 'any';
  cantidad.min = '0';
  porId('presentacion-form-titulo').textContent = 'Agregar presentación';
  guardar.textContent = 'Guardar presentación';
}
function renderizar() {
  filas.replaceChildren();
  registros.forEach((p) => {
    const fila = filas.insertRow();
    [p.nombre, `${cantidades.format(p.cantidad)} ${p.abreviatura}`, formatoMoneda.format(p.precio_centimos / 100),
      p.estado ? 'Activa' : 'Inactiva', p.predeterminada ? 'Sí' : 'No',
      `${p.configuracion.estado}${p.configuracion.errores.length ? ` · ${p.configuracion.errores.join('. ')}` : ''}`].forEach((texto) => {
      fila.insertCell().textContent = texto;
    });
    const acciones = fila.insertCell();
    const opciones = [['editar','Editar'],['estado',p.estado ? 'Desactivar' : 'Reactivar']];
    if (p.configuracion.tipo) opciones.push(['composicion', p.configuracion.tipo === 'directo' ? 'Vincular Inventario' : 'Configurar receta']);
    if (p.estado && !p.predeterminada) opciones.push(['predeterminada','Usar como predeterminada']);
    opciones.forEach(([accion,texto]) => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'inventario-secondary';
      boton.dataset.id = p.id;
      boton.dataset.accion = accion;
      boton.textContent = texto;
      acciones.append(boton);
    });
  });
  if (!registros.length) {
    const celda = filas.insertRow().insertCell();
    celda.colSpan = 7;
    celda.textContent = 'Sin presentaciones registradas.';
  }
}
async function cargar() {
  const actual = ++version;
  controlador?.abort();
  controlador = new AbortController();
  const datos = await apiPresentaciones.listar(productoActual,controlador.signal);
  if (actual !== version) return;
  registros = datos.datos;
  unidades = datos.unidades;
  const seleccion = unidad.value;
  unidad.replaceChildren(new Option('Selecciona una unidad',''));
  unidades.forEach((u) => unidad.add(new Option(`${u.nombre} (${u.abreviatura})`,u.id)));
  unidad.value = seleccion;
  renderizar();
}
export function abrirPresentaciones(id) {
  controlador?.abort();
  version++;
  productoActual = id;
  registros = [];
  unidades = [];
  limpiar();
  error();
  filas.replaceChildren();
  seccion.classList.toggle('oculto',!id);
  if (!id) return;
  guardar.disabled = true;
  cargar().then(() => { if (productoActual === id) guardar.disabled = false; }).catch((e) => {
    if (e.name !== 'AbortError' && productoActual === id) error(e.status ? e.message : 'No se pudieron cargar las presentaciones.');
  });
}
async function operar(operacion) {
  if (ocupado || !productoActual) return;
  if (document.querySelector('#form-producto button[type="submit"]').disabled) {
    toast('Espera a que termine el guardado del producto.');
    return;
  }
  ocupado = true;
  guardar.disabled = true;
  formulario.setAttribute('aria-busy','true');
  error();
  try {
    await operacion();
    limpiar();
    document.dispatchEvent(new CustomEvent('qente:presentaciones-actualizadas', { detail: { productoId: productoActual } }));
    toast('Presentación actualizada.','exito');
    await cargar();
  } catch (e) {
    if (e.name !== 'AbortError') error(e.status ? e.message : 'No se pudo completar la operación.');
  } finally {
    ocupado = false;
    guardar.disabled = false;
    formulario.removeAttribute('aria-busy');
  }
}
unidad.addEventListener('change', () => {
  const u = unidades.find((u) => u.id === Number(unidad.value));
  cantidad.step = u?.es_conteo ? '1' : 'any';
  cantidad.min = u?.es_conteo ? '1' : '0';
});
cantidad.addEventListener('input', () => cantidad.setCustomValidity(''));
formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();
  if (ocupado) return;
  cantidad.setCustomValidity(Number(cantidad.value) > 0 ? '' : 'La cantidad debe ser positiva.');
  if (!formulario.reportValidity()) return;
  const datos = {
    nombre: nombre.value.trim(), cantidad: Number(cantidad.value),
    unidad_medida_id: Number(unidad.value), precio: precio.value, estado: Number(estado.value),
  };
  operar(() => idEdicion
    ? apiPresentaciones.editar(productoActual,idEdicion,datos)
    : apiPresentaciones.crear(productoActual,datos));
});
porId('presentacion-cancelar').addEventListener('click', () => { if (!ocupado) limpiar(); });
filas.addEventListener('click', (evento) => {
  if (ocupado) return;
  const boton = evento.target.closest('[data-accion]');
  if (!boton) return;
  const p = registros.find((p) => p.id === Number(boton.dataset.id));
  if (!p) return;
  if (boton.dataset.accion === 'editar') {
    limpiar();
    idEdicion = p.id;
    nombre.value = p.nombre;
    cantidad.value = p.cantidad;
    unidad.value = p.unidad_medida_id;
    unidad.dispatchEvent(new Event('change'));
    precio.value = (p.precio_centimos / 100).toFixed(2);
    estado.value = p.estado;
    porId('presentacion-form-titulo').textContent = 'Editar presentación';
    guardar.textContent = 'Guardar cambios';
    error();
    nombre.focus();
  } else if (boton.dataset.accion === 'composicion') {
    document.dispatchEvent(new CustomEvent('qente:configurar-presentacion', { detail: { presentacionId: p.id } }));
  } else if (boton.dataset.accion === 'predeterminada') {
    operar(() => apiPresentaciones.predeterminada(productoActual,p.id));
  } else {
    if (p.estado && !confirm(`¿Desactivar "${p.nombre}"? Si es predeterminada se asignará otra activa, si existe.`)) return;
    operar(() => apiPresentaciones.estado(productoActual,p.id,p.estado ? 0 : 1));
  }
});
document.addEventListener('qente:composicion-actualizada', () => {
  if (productoActual && !ocupado) cargar().catch((e) => error(e.message));
});
