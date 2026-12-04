import { apiCategorias } from './api.js?v=qente-005-b';
import { toast } from './util.js?v=qente-ui-final-01';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-final-01';

const modal = document.getElementById('categorias-modal');
const formulario = document.getElementById('categorias-form');
const nombre = document.getElementById('categorias-nombre');
const filas = document.getElementById('categorias-filas');
const errorVista = document.getElementById('categorias-error');
const guardar = document.getElementById('categorias-guardar');
let ambito;
let registros = [];
let idEdicion = null;
let ocupado = false;
let version = 0;
let pagina = 1;
let inicial = '';
let cargando = false;
let finalizarCarga = () => {};
const visual = () => ['productos', 'inventario'].includes(ambito);
const cambios = () => visual() && nombre.value !== inicial;
function descartar() {
  return !cambios() || confirm('¿Descartar los cambios sin guardar de la categoría?');
}
const navegacion = document.createElement('nav');
navegacion.className = 'q-paginacion';
navegacion.setAttribute('aria-label', 'Paginación de categorías');
const contador = document.createElement('span');
contador.setAttribute('role', 'status');
const anterior = document.createElement('button'), siguiente = document.createElement('button');
for (const boton of [anterior, siguiente]) { boton.type = 'button'; boton.className = 'q-btn'; }
anterior.textContent = 'Anterior'; siguiente.textContent = 'Siguiente';
navegacion.append(contador, anterior, siguiente);
navegacion.hidden = true;
modal.append(navegacion);
const cargaVista = document.createElement('div');
filas.closest('.inventario-table-wrap').before(cargaVista);
anterior.addEventListener('click', () => { if (!ocupado && !cargando && pagina > 1) { pagina--; renderizar(); } });
siguiente.addEventListener('click', () => {
  if (!ocupado && !cargando && pagina * 10 < registros.length) { pagina++; renderizar(); }
});

function error(mensaje = '') {
  errorVista.textContent = mensaje;
  errorVista.classList.toggle('oculto', !mensaje);
}
function limpiar() {
  idEdicion = null;
  formulario.reset();
  guardar.textContent = 'Crear categoría';
  inicial = nombre.value;
}
async function cargar() {
  const actual = ++version;
  filas.replaceChildren();
  const usaBaseVisual = visual();
  const finalizar = usaBaseVisual ? iniciarCarga(cargaVista, { tipo: 'tabla', filas: 5, columnas: 4 }) : () => {};
  finalizarCarga = finalizar;
  if (usaBaseVisual) {
    cargando = true;
    guardar.disabled = true;
    anterior.disabled = siguiente.disabled = true;
    contador.textContent = 'Cargando categorías…';
  }
  try {
    const datos = await apiCategorias(ambito).listar();
    if (actual !== version) return;
    registros = datos;
    if (usaBaseVisual) error();
    renderizar();
  } catch (e) {
    if (usaBaseVisual && actual === version) {
      cargaVista.replaceChildren(crearEstado('conexion', { mensaje: 'No se pudo actualizar la lista de categorías.',
        accion: () => cargar().catch((e) => error(e.message)), textoAccion: 'Reintentar lectura', anunciar: false }));
      contador.textContent = 'Listado no disponible';
    }
    throw e;
  } finally {
    finalizar();
    if (actual === version && usaBaseVisual) { cargando = false; guardar.disabled = ocupado; }
  }
}
function renderizar() {
  filas.replaceChildren();
  const paginas = Math.max(1, Math.ceil(registros.length / 10));
  pagina = Math.min(pagina, paginas);
  if (!registros.length) {
    const fila = filas.insertRow();
    const celda = fila.insertCell();
    celda.colSpan = 4;
    if (visual()) celda.append(crearEstado('vacio', { mensaje: 'Registra una categoría desde el formulario superior.' }));
    else celda.textContent = 'No hay categorías registradas.';
  }
  (visual() ? registros.slice((pagina - 1) * 10, pagina * 10) : registros).forEach((categoria) => {
    const fila = filas.insertRow();
    if (visual() && !categoria.estado) fila.className = 'q-fila--inactiva';
    [categoria.nombre, categoria.estado ? 'Activa' : 'Inactiva', categoria.asociados_activos].forEach((texto) => {
      fila.insertCell().textContent = texto;
    });
    const acciones = fila.insertCell();
    if (visual()) {
      const badge = document.createElement('span');
      badge.className = `q-estado q-tono--${categoria.estado ? 'exito' : 'neutral'}`;
      badge.textContent = categoria.estado ? '✓ Activa' : '— Inactiva';
      fila.cells[1].replaceChildren(badge);
    }
    for (const [accion, texto] of [['editar', 'Editar'], ['estado', categoria.estado ? 'Desactivar' : 'Reactivar']]) {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = visual() ? `q-btn q-btn--compacto${accion === 'estado' ? ` q-btn--${categoria.estado ? 'destructivo' : 'reactivar'}` : ''}` : 'inventario-secondary';
      if (visual()) boton.disabled = ocupado;
      boton.dataset.id = categoria.id;
      boton.dataset.accion = accion;
      boton.textContent = texto;
      acciones.append(boton);
    }
  });
  if (visual()) {
    contador.textContent = registros.length
      ? `${(pagina - 1) * 10 + 1}–${Math.min(pagina * 10, registros.length)} de ${registros.length} · Página ${pagina} de ${paginas}`
      : '0 categorías';
    anterior.disabled = ocupado || pagina <= 1;
    siguiente.disabled = ocupado || pagina >= paginas;
  }
}
export async function gestionarCategorias(destino) {
  if (ocupado || modal.open && !descartar()) return;
  ambito = destino;
  pagina = 1;
  modal.classList.toggle('q-ui', visual());
  modal.classList.toggle('categorias-comerciales', ambito === 'productos');
  modal.classList.toggle('categorias-inventario', ambito === 'inventario');
  modal.classList.toggle('q-modal--animado', visual());
  navegacion.hidden = !visual();
  // Cada ámbito conserva sus IDs, API y adaptadores de distribución independientes.
  const clases = [
    [formulario, 'q-formulario'], [nombre, 'q-control'],
    [guardar, 'q-btn q-btn--principal'],
    [document.getElementById('categorias-cancelar-edicion'), 'q-btn'],
    [filas.closest('table'), 'q-tabla'],
  ];
  clases.forEach(([elemento, lista]) => lista.split(' ').forEach((clase) => elemento.classList.toggle(clase, visual())));
  cargaVista.replaceChildren();
  cargando = false;
  guardar.disabled = false;
  limpiar();
  error();
  document.getElementById('categorias-titulo').textContent = destino === 'productos'
    ? 'Categorías comerciales' : 'Categorías de inventario';
  if (!modal.open) modal.showModal();
  const peticion = cargar();
  const actual = version;
  try { await peticion; }
  catch (e) { if (actual === version) error(e.status ? e.message : 'No se pudieron cargar las categorías.'); }
}
async function operar(operacion) {
  if (ocupado || visual() && cargando) return;
  ocupado = true;
  const restaurar = visual() ? ocuparBoton(guardar, 'Guardando…') : () => {};
  if (visual()) nombre.readOnly = true;
  guardar.disabled = true;
  formulario.setAttribute('aria-busy', 'true');
  error();
  if (visual()) renderizar();
  let guardada = false;
  try {
    await operacion();
    guardada = true;
    limpiar();
    document.dispatchEvent(new CustomEvent('qente:categorias-actualizadas', { detail: { ambito } }));
    toast('Categoría actualizada.', 'exito');
    await cargar();
  } catch (e) { error(visual() && guardada ? 'La categoría se guardó, pero no se pudo actualizar el listado. Reintenta la lectura.'
    : e.status ? e.message : 'No se pudo completar la operación.'); }
  finally {
    ocupado = false;
    guardar.disabled = false;
    restaurar();
    if (visual()) {
      guardar.textContent = idEdicion ? 'Guardar nombre' : 'Crear categoría';
      if (!cargaVista.childElementCount) renderizar();
    }
    if (visual()) nombre.readOnly = false;
    formulario.removeAttribute('aria-busy');
  }
}
formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();
  if (!nombre.value.trim()) { nombre.focus(); error('El nombre es obligatorio.'); return; }
  operar(() => idEdicion
    ? apiCategorias(ambito).editar(idEdicion, nombre.value)
    : apiCategorias(ambito).crear(nombre.value));
});
filas.addEventListener('click', (evento) => {
  if (ocupado || visual() && cargando) return;
  const boton = evento.target.closest('[data-accion]');
  if (!boton) return;
  const categoria = registros.find((c) => c.id === Number(boton.dataset.id));
  if (!categoria) return;
  if (boton.dataset.accion === 'editar') {
    if (!descartar()) return;
    idEdicion = categoria.id;
    nombre.value = categoria.nombre;
    inicial = nombre.value;
    guardar.textContent = 'Guardar nombre';
    error();
    nombre.focus();
  } else {
    if (!descartar()) return;
    if (categoria.estado && !confirm(`¿Desactivar la categoría "${categoria.nombre}"?`)) return;
    operar(() => apiCategorias(ambito).estado(categoria.id, categoria.estado ? 0 : 1));
  }
});
document.getElementById('categorias-cancelar-edicion').addEventListener('click', () => { if (!ocupado && descartar()) limpiar(); });
function cerrar() {
  if (ocupado || !descartar()) return;
  version++;
  finalizarCarga();
  cargando = false;
  guardar.disabled = false;
  modal.close();
}
document.getElementById('categorias-cerrar').addEventListener('click', cerrar);
modal.addEventListener('cancel', (evento) => {
  if (visual()) { evento.preventDefault(); cerrar(); }
  else if (ocupado) evento.preventDefault();
});
