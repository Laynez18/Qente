import { apiPresentaciones } from './api.js?v=qente-006';
import { formatoMoneda, toast } from './util.js?v=qente-ui-final-01';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-final-01';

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
let pagina = 1;
let cargando = false;
let lecturaDisponible = false;
let finalizarCarga = () => {};
let inicial = '';
const borrador = () => JSON.stringify([nombre.value, cantidad.value, unidad.value, precio.value, estado.value]);
export const presentacionesConCambios = () => Boolean(productoActual && borrador() !== inicial);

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
  inicial = borrador();
}
function renderizar() {
  filas.replaceChildren();
  const paginas = Math.max(1, Math.ceil(registros.length / 5));
  pagina = Math.min(pagina, paginas);
  const inicio = (pagina - 1) * 5;
  registros.slice(inicio, inicio + 5).forEach((p) => {
    const fila = filas.insertRow();
    fila.className = p.estado ? '' : 'q-fila--inactiva';
    [p.nombre, `${cantidades.format(p.cantidad)} ${p.abreviatura}`, formatoMoneda.format(p.precio_centimos / 100),
      p.estado ? 'Activa' : 'Inactiva', p.predeterminada ? 'Sí' : 'No',
      `${p.configuracion.estado}${p.configuracion.errores.length ? ` · ${p.configuracion.errores.join('. ')}` : ''}`].forEach((texto) => {
      const celda = fila.insertCell();
      celda.textContent = texto;
    });
    const etiqueta = (indice, texto, tono) => {
      const badge = document.createElement('span');
      badge.className = `q-estado q-tono--${tono}`;
      badge.textContent = texto;
      fila.cells[indice].replaceChildren(badge);
    };
    etiqueta(3, p.estado ? '✓ Activa' : '— Inactiva', p.estado ? 'exito' : 'neutral');
    etiqueta(4, p.predeterminada ? '★ Predeterminada' : '—', p.predeterminada ? 'exito' : 'neutral');
    fila.cells[2].classList.add('q-importe');
    const acciones = fila.insertCell();
    const opciones = [['editar','Editar'],['estado',p.estado ? 'Desactivar' : 'Reactivar']];
    if (p.configuracion.tipo) opciones.push(['composicion', p.configuracion.tipo === 'directo' ? 'Vincular Inventario' : 'Configurar receta']);
    if (p.estado && !p.predeterminada) opciones.push(['predeterminada','Usar como predeterminada']);
    opciones.forEach(([accion,texto]) => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = `q-btn q-btn--compacto${accion === 'estado' ? ` q-btn--${p.estado ? 'destructivo' : 'reactivar'}` : ''}`;
      boton.disabled = ocupado || cargando;
      boton.dataset.id = p.id;
      boton.dataset.accion = accion;
      boton.textContent = texto;
      acciones.append(boton);
    });
  });
  if (!registros.length) {
    const celda = filas.insertRow().insertCell();
    celda.colSpan = 7;
    celda.append(crearEstado('vacio', { mensaje: 'Agrega una presentación desde el formulario superior.' }));
  }
  porId('presentaciones-contador').textContent = registros.length
    ? `${inicio + 1}–${Math.min(inicio + 5, registros.length)} de ${registros.length} · Página ${pagina} de ${paginas}`
    : '0 presentaciones';
  porId('presentaciones-anterior').disabled = ocupado || cargando || pagina <= 1;
  porId('presentaciones-siguiente').disabled = ocupado || cargando || pagina >= paginas;
}
async function cargar() {
  const actual = ++version;
  controlador?.abort();
  controlador = new AbortController();
  cargando = true;
  lecturaDisponible = false;
  porId('presentacion-campos').disabled = true;
  guardar.disabled = true;
  finalizarCarga();
  const finalizar = iniciarCarga(porId('presentaciones-carga'), { tipo: 'tabla', filas: 5, columnas: 4 });
  finalizarCarga = finalizar;
  filas.closest('.q-tabla-contenedor').classList.add('oculto');
  porId('presentaciones-anterior').disabled = true;
  porId('presentaciones-siguiente').disabled = true;
  porId('presentaciones-contador').textContent = 'Cargando presentaciones…';
  try {
    const datos = await apiPresentaciones.listar(productoActual,controlador.signal);
    if (actual !== version) return;
    registros = datos.datos;
    unidades = datos.unidades;
    const seleccion = unidad.value;
    unidad.replaceChildren(new Option('Selecciona una unidad',''));
    unidades.forEach((u) => unidad.add(new Option(`${u.nombre} (${u.abreviatura})`,u.id)));
    unidad.value = seleccion;
    lecturaDisponible = true;
    error();
    renderizar();
  } catch (e) {
    if (actual === version && e.name !== 'AbortError') {
      porId('presentaciones-carga').replaceChildren(crearEstado('conexion', {
        mensaje: 'No se pudieron actualizar las presentaciones. No se reintentará ninguna escritura.',
        accion: () => cargar().catch((e) => error(e.message)), textoAccion: 'Reintentar lectura',
      }));
      porId('presentaciones-contador').textContent = 'Listado no disponible';
    }
    throw e;
  } finally {
    finalizar();
    if (actual === version) {
      cargando = false;
      guardar.disabled = ocupado || !lecturaDisponible;
      porId('presentacion-campos').disabled = ocupado || !lecturaDisponible;
      if (porId('presentaciones-carga').childElementCount === 0) {
        filas.closest('.q-tabla-contenedor').classList.remove('oculto');
        renderizar();
      }
    }
  }
}
export function abrirPresentaciones(id) {
  controlador?.abort();
  version++;
  finalizarCarga();
  cargando = false;
  lecturaDisponible = false;
  pagina = 1;
  productoActual = id;
  registros = [];
  unidades = [];
  limpiar();
  error();
  filas.replaceChildren();
  seccion.classList.toggle('oculto',!id);
  if (!id) return;
  guardar.disabled = true;
  cargar().catch((e) => {
    if (e.name !== 'AbortError' && productoActual === id) error(e.status ? e.message : 'No se pudieron cargar las presentaciones.');
  });
}
async function operar(operacion) {
  if (ocupado || cargando || !lecturaDisponible || !productoActual) return;
  if (document.querySelector('#form-producto button[type="submit"]').disabled) {
    toast('Espera a que termine el guardado del producto.');
    return;
  }
  ocupado = true;
  const foco = document.activeElement;
  const accionFoco = foco?.dataset.accion;
  const idFoco = foco?.dataset.id;
  const restaurar = ocuparBoton(guardar, 'Guardando…');
  const controles = [...formulario.querySelectorAll('input,select,button')].map((e) => [e, e.disabled]);
  controles.forEach(([e]) => { e.disabled = true; });
  renderizar();
  formulario.setAttribute('aria-busy','true');
  error();
  let guardada = false;
  try {
    await operacion();
    guardada = true;
    limpiar();
    document.dispatchEvent(new CustomEvent('qente:presentaciones-actualizadas', { detail: { productoId: productoActual } }));
    toast('Presentación actualizada.','exito');
    await cargar();
  } catch (e) {
    if (e.name !== 'AbortError') error(guardada
      ? 'La presentación se guardó, pero no se pudo actualizar el listado. Reintenta solo la lectura.'
      : e.status ? e.message : 'No se pudo confirmar la operación. Revisa el listado antes de volver a enviarla.');
  } finally {
    ocupado = false;
    controles.forEach(([e, disabled]) => { e.disabled = disabled; });
    restaurar();
    guardar.textContent = idEdicion ? 'Guardar cambios' : 'Guardar presentación';
    guardar.disabled = cargando || !lecturaDisponible;
    porId('presentacion-campos').disabled = cargando || !lecturaDisponible;
    formulario.removeAttribute('aria-busy');
    renderizar();
    if (!document.querySelector('dialog[open]') && seccion.getClientRects().length) {
      const destino = accionFoco && filas.querySelector(`[data-id="${Number(idFoco)}"][data-accion="${accionFoco}"]`);
      (destino || guardar).focus();
    }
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
porId('presentacion-cancelar').addEventListener('click', () => {
  if (!ocupado && (!presentacionesConCambios() || confirm('¿Descartar los cambios sin guardar de esta presentación?'))) limpiar();
});
porId('presentaciones-anterior').addEventListener('click', () => { if (!ocupado && !cargando && pagina > 1) { pagina--; renderizar(); } });
porId('presentaciones-siguiente').addEventListener('click', () => {
  if (!ocupado && !cargando && pagina * 5 < registros.length) { pagina++; renderizar(); }
});
filas.addEventListener('click', (evento) => {
  if (ocupado || cargando) return;
  const boton = evento.target.closest('[data-accion]');
  if (!boton) return;
  const p = registros.find((p) => p.id === Number(boton.dataset.id));
  if (!p) return;
  if (boton.dataset.accion === 'editar') {
    if (presentacionesConCambios() && !confirm('¿Descartar el borrador actual para editar otra presentación?')) return;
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
    inicial = borrador();
    error();
    nombre.focus();
  } else if (boton.dataset.accion === 'composicion') {
    document.dispatchEvent(new CustomEvent('qente:configurar-presentacion', { detail: { presentacionId: p.id } }));
  } else if (boton.dataset.accion === 'predeterminada') {
    if (presentacionesConCambios() && !confirm('Esta operación reiniciará el formulario. ¿Descartar su borrador?')) return;
    operar(() => apiPresentaciones.predeterminada(productoActual,p.id));
  } else {
    if (presentacionesConCambios() && !confirm('Esta operación reiniciará el formulario. ¿Descartar su borrador?')) return;
    if (p.estado && !confirm(`¿Desactivar "${p.nombre}"? Si es predeterminada se asignará otra activa, si existe.`)) return;
    operar(() => apiPresentaciones.estado(productoActual,p.id,p.estado ? 0 : 1));
  }
});
document.addEventListener('qente:composicion-actualizada', () => {
  if (productoActual && !ocupado) cargar().catch((e) => error(e.message));
});
