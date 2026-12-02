import { apiCategorias } from './api.js?v=qente-005-b';
import { toast } from './util.js?v=qente-ui-003';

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

function error(mensaje = '') {
  errorVista.textContent = mensaje;
  errorVista.classList.toggle('oculto', !mensaje);
}
function limpiar() {
  idEdicion = null;
  formulario.reset();
  guardar.textContent = 'Crear categoría';
}
async function cargar() {
  const actual = ++version;
  filas.replaceChildren();
  const datos = await apiCategorias(ambito).listar();
  if (actual !== version) return;
  registros = datos;
  if (!datos.length) {
    const fila = filas.insertRow();
    const celda = fila.insertCell();
    celda.colSpan = 4;
    celda.textContent = 'No hay categorías registradas.';
  }
  datos.forEach((categoria) => {
    const fila = filas.insertRow();
    [categoria.nombre, categoria.estado ? 'Activa' : 'Inactiva', categoria.asociados_activos].forEach((texto) => {
      fila.insertCell().textContent = texto;
    });
    const acciones = fila.insertCell();
    for (const [accion, texto] of [['editar', 'Editar'], ['estado', categoria.estado ? 'Desactivar' : 'Reactivar']]) {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'inventario-secondary';
      boton.dataset.id = categoria.id;
      boton.dataset.accion = accion;
      boton.textContent = texto;
      acciones.append(boton);
    }
  });
}
export async function gestionarCategorias(destino) {
  if (ocupado) return;
  ambito = destino;
  limpiar();
  error();
  document.getElementById('categorias-titulo').textContent = destino === 'productos'
    ? 'Categorías comerciales' : 'Categorías de inventario';
  if (!modal.open) modal.showModal();
  try { await cargar(); }
  catch (e) { error(e.status ? e.message : 'No se pudieron cargar las categorías.'); }
}
async function operar(operacion) {
  if (ocupado) return;
  ocupado = true;
  guardar.disabled = true;
  formulario.setAttribute('aria-busy', 'true');
  error();
  try {
    await operacion();
    limpiar();
    document.dispatchEvent(new CustomEvent('qente:categorias-actualizadas', { detail: { ambito } }));
    toast('Categoría actualizada.', 'exito');
    await cargar();
  } catch (e) { error(e.status ? e.message : 'No se pudo completar la operación.'); }
  finally {
    ocupado = false;
    guardar.disabled = false;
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
  if (ocupado) return;
  const boton = evento.target.closest('[data-accion]');
  if (!boton) return;
  const categoria = registros.find((c) => c.id === Number(boton.dataset.id));
  if (!categoria) return;
  if (boton.dataset.accion === 'editar') {
    idEdicion = categoria.id;
    nombre.value = categoria.nombre;
    guardar.textContent = 'Guardar nombre';
    error();
    nombre.focus();
  } else {
    if (categoria.estado && !confirm(`¿Desactivar la categoría "${categoria.nombre}"?`)) return;
    operar(() => apiCategorias(ambito).estado(categoria.id, categoria.estado ? 0 : 1));
  }
});
document.getElementById('categorias-cancelar-edicion').addEventListener('click', () => { if (!ocupado) limpiar(); });
document.getElementById('categorias-cerrar').addEventListener('click', () => { if (!ocupado) modal.close(); });
modal.addEventListener('cancel', (evento) => { if (ocupado) evento.preventDefault(); });
