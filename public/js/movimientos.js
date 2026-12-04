import { apiInventario } from './api.js?v=qente-004-c';
import { toast } from './util.js?v=qente-ui-final-01';
import { formatoCosto, formatoImporte as dinero } from './costos-formato.js?v=qente-ui-costos-01';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-final-01';

const $ = (id) => document.getElementById(id);
const form = $('movimiento-form'), modal = $('movimiento-modal');
const campo = (nombre) => form.elements.namedItem(nombre);
const formato = new Intl.NumberFormat('es-PE', { maximumSignificantDigits: 17 });
const cantidad = (n) => formato.format(n);
const unidades = { kg: ['masa', 1000], g: ['masa', 1], l: ['volumen', 1000], ml: ['volumen', 1], ud: ['cantidad', 1] };
const tipos = { stock_inicial: 'Stock inicial', saldo_apertura: 'Saldo de apertura', entrada: 'Entrada',
  salida: 'Salida', ajuste_positivo: 'Ajuste positivo', ajuste_negativo: 'Ajuste negativo', merma: 'Merma' };
let articulos = [], catalogo = [], esMerma = false, guardando = false;
let clave, solicitudAnterior;
let versionApertura = 0, cargandoMovimiento = false;
let finalizarMovimiento = () => {};
let borradorInicial = '';
const borrador = () => JSON.stringify([...new FormData(form)]);
function error(id, mensaje = '') {
  $(id).textContent = mensaje;
  $(id).classList.toggle('oculto', !mensaje);
}
function articuloActual() { return articulos.find((i) => i.id === Number(campo('insumo_id').value)); }
function actualizarArticulo() {
  const i = articuloActual();
  campo('unidad_medida_id').replaceChildren();
  if (!i) {
    $('mov-disponible').textContent = 'No hay artículos activos disponibles.';
    $('mov-guardar').disabled = true;
    estimar();
    return;
  }
  $('mov-guardar').disabled = false;
  $('mov-disponible').textContent = `Existencia disponible: ${cantidad(i.stock_actual)} ${i.unidad_abreviatura}`;
  catalogo.filter((u) => u.id === i.unidad_medida_id ||
    (unidades[u.abreviatura] && unidades[i.unidad_abreviatura] &&
     unidades[u.abreviatura][0] === unidades[i.unidad_abreviatura][0]))
    .forEach((u) => campo('unidad_medida_id').add(new Option(`${u.nombre} (${u.abreviatura})`, u.id)));
  campo('unidad_medida_id').value = i.unidad_medida_id;
  estimar();
}
function estimar() {
  const i = articuloActual(), u = catalogo.find((u) => u.id === Number(campo('unidad_medida_id').value));
  let texto = 'Costo estimado: desconocido';
  if (i && u && i.costo_unitario !== null && campo('cantidad').value !== '') {
    const factor = u.id === i.unidad_medida_id ? 1 : unidades[u.abreviatura][1] / unidades[i.unidad_abreviatura][1];
    const total = Number(campo('cantidad').value) * factor * i.costo_unitario;
    if (Number.isFinite(total)) texto = `Costo estimado ${esMerma ? 'de la pérdida' : 'del ajuste'}: ${dinero(total)}`;
  }
  $('mov-costo').textContent = `${texto}. Vista orientativa; el servidor valida y conserva el costo al confirmar.`;
  const entrada = !esMerma && campo('tipo').value === 'ajuste_positivo';
  const consecuencias = $('mov-consecuencia').closest('section');
  consecuencias.classList.toggle('q-tono--exito', entrada);
  consecuencias.classList.toggle('q-tono--error', !entrada);
  $('mov-consecuencia').textContent = esMerma
    ? '↓ Merma: descontará existencias del artículo seleccionado y registrará una pérdida con su motivo. No puede deshacerse desde el historial.'
    : entrada ? '↑ Ajuste positivo: aumentará las existencias y conservará un movimiento con su motivo.'
      : '↓ Ajuste negativo: descontará existencias y conservará un movimiento con su motivo.';
}
async function abrir(merma) {
  if (guardando || cargandoMovimiento || modal.open && !form.classList.contains('oculto')) return;
  const actual = ++versionApertura;
  cargandoMovimiento = true;
  esMerma = merma;
  $('movimiento-titulo').textContent = merma ? 'Registrar merma' : 'Ajustar existencias';
  form.classList.add('oculto');
  error('mov-error');
  if (!modal.open) modal.showModal();
  const finalizar = iniciarCarga($('movimiento-carga'), { tipo: 'formulario', filas: 4 });
  finalizarMovimiento = finalizar;
  error('inventario-error');
  try {
    const [lista, datos] = await Promise.all([apiInventario.selector(), apiInventario.catalogos()]);
    if (actual !== versionApertura) return;
    articulos = lista; catalogo = datos.unidades;
    esMerma = merma;
    form.reset(); clave = null; solicitudAnterior = null;
    error('mov-error');
    campo('insumo_id').replaceChildren(...articulos.map((i) => new Option(i.nombre, i.id)));
    $('movimiento-titulo').textContent = merma ? 'Registrar merma' : 'Ajustar existencias';
    $('mov-cantidad-label').textContent = merma ? 'Cantidad perdida *' : 'Cantidad de la diferencia *';
    $('mov-tipo-campo').classList.toggle('oculto', merma);
    $('mov-motivo-merma').classList.toggle('oculto', !merma);
    $('mov-motivo-ajuste').classList.toggle('oculto', merma);
    campo('motivo_ajuste').required = !merma;
    actualizarArticulo();
    borradorInicial = borrador();
    form.classList.remove('oculto');
    campo('insumo_id').focus();
  } catch (e) {
    if (actual === versionApertura) $('movimiento-carga').replaceChildren(crearEstado('conexion', {
      mensaje: e.status ? e.message : 'No se pudo cargar el formulario.',
      accion: () => abrir(merma), textoAccion: 'Reintentar lectura',
    }));
  } finally {
    finalizar();
    if (actual === versionApertura) cargandoMovimiento = false;
  }
}
$('inventario-merma').addEventListener('click', () => abrir(true));
$('inventario-ajuste').addEventListener('click', () => abrir(false));
campo('insumo_id').addEventListener('change', actualizarArticulo);
campo('unidad_medida_id').addEventListener('change', estimar);
campo('cantidad').addEventListener('input', estimar);
campo('tipo').addEventListener('change', estimar);
function cerrarMovimiento() {
  if (guardando) return;
  if (!form.classList.contains('oculto') && borrador() !== borradorInicial
    && !confirm('¿Descartar el movimiento sin registrar? No se modificarán las existencias.')) return;
  versionApertura++;
  finalizarMovimiento();
  cargandoMovimiento = false;
  modal.close();
}
$('mov-cancelar').addEventListener('click', cerrarMovimiento);
$('movimiento-cerrar').addEventListener('click', cerrarMovimiento);
modal.addEventListener('cancel', (e) => { e.preventDefault(); cerrarMovimiento(); });
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (guardando || cargandoMovimiento || form.classList.contains('oculto') || !form.reportValidity()) return;
  const datos = { insumo_id: Number(campo('insumo_id').value),
    tipo: esMerma ? 'merma' : campo('tipo').value,
    cantidad: Number(campo('cantidad').value), unidad_medida_id: Number(campo('unidad_medida_id').value),
    motivo: (esMerma ? campo('motivo_merma').value : campo('motivo_ajuste').value).trim(),
    observacion: campo('observacion').value.trim() };
  if (!(datos.cantidad > 0)) { error('mov-error', 'La cantidad debe ser mayor que cero.'); return; }
  if (!confirm(`¿Confirmar ${tipos[datos.tipo].toLowerCase()} de ${cantidad(datos.cantidad)} ${campo('unidad_medida_id').selectedOptions[0]?.textContent} para "${articuloActual()?.nombre}"?`)) return;
  const solicitud = JSON.stringify(datos);
  if (solicitud !== solicitudAnterior) { clave = crypto.randomUUID(); solicitudAnterior = solicitud; }
  datos.clave_operacion = clave;
  guardando = true;
  $('movimiento-cerrar').disabled = true;
  const restaurar = ocuparBoton($('mov-guardar'), 'Registrando…');
  form.setAttribute('aria-busy', 'true');
  // Bloquear cambios mientras la solicitud está en vuelo.
  [...form.elements].forEach((el) => { el.disabled = true; });
  error('mov-error');
  try {
    const movimiento = await apiInventario.registrarMovimiento(datos);
    modal.close();
    toast(`${tipos[datos.tipo]} registrada. Stock: ${cantidad(movimiento.stock_resultante)} ${movimiento.unidad_base}.`, 'exito');
    document.dispatchEvent(new CustomEvent('qente:inventario-actualizado'));
  } catch (e) { error('mov-error', e.message); }
  finally {
    guardando = false;
    $('movimiento-cerrar').disabled = false;
    [...form.elements].forEach((el) => { el.disabled = false; });
    restaurar();
    form.removeAttribute('aria-busy');
  }
});

let pagina = 1, paginas = 1, version = 0;
let abriendoHistorial = false;
let finalizarHistorial = () => {};
const historial = $('historial-modal'), filtros = $('historial-filtros');
const tonoMovimiento = (tipo) => ['stock_inicial', 'saldo_apertura', 'entrada', 'ajuste_positivo'].includes(tipo)
  ? { tono: 'exito', signo: '↑ Entrada' } : { tono: tipo === 'merma' ? 'error' : 'advertencia', signo: '↓ Salida' };
async function cargarHistorial() {
  const actual = ++version;
  const params = Object.fromEntries([...new FormData(filtros)].filter(([, v]) => v));
  params.pagina = pagina;
  error('historial-error');
  $('historial-anterior').disabled = true;
  $('historial-siguiente').disabled = true;
  $('historial-filas').replaceChildren();
  $('historial-pagina').textContent = 'Cargando movimientos…';
  finalizarHistorial();
  const finalizar = iniciarCarga($('historial-carga'), { tipo: 'tabla', filas: 5, columnas: 8 });
  finalizarHistorial = finalizar;
  $('historial-filas').closest('.q-tabla-contenedor').classList.add('oculto');
  try {
    const lista = await apiInventario.movimientos(params);
    if (actual !== version) return;
    pagina = lista.pagina; paginas = lista.paginas;
    const filas = lista.datos.map((m) => {
      const tr = document.createElement('tr');
      [m.articulo, `${tipos[m.tipo]} / ${m.origen}`, new Date(m.creado_en).toLocaleString('es-PE'),
        `${cantidad(m.cantidad_ingresada)} ${m.unidad_ingresada} → ${cantidad(m.cantidad_convertida)} ${m.unidad_base}`,
        `${cantidad(m.stock_anterior)} → ${cantidad(m.stock_resultante)} ${m.unidad_base}`,
        `${formatoCosto(m.costo_unitario)} por ${m.unidad_base} / ${dinero(m.costo_total)}`,
        m.usuario, `${m.motivo}${m.observacion ? ` · ${m.observacion}` : ''}`].forEach((texto) => {
        const td = document.createElement('td'); td.textContent = texto; tr.append(td);
      });
      const tipo = tonoMovimiento(m.tipo);
      const etiqueta = document.createElement('span');
      etiqueta.className = `q-estado q-tono--${tipo.tono}`;
      etiqueta.textContent = `${tipo.signo} · ${tipos[m.tipo] || m.tipo}`;
      const origen = document.createElement('small');
      origen.className = 'q-ayuda';
      origen.textContent = `Origen: ${m.origen}`;
      tr.cells[1].replaceChildren(etiqueta, origen);
      [3, 4, 5].forEach((n) => tr.cells[n].classList.add('q-cifras'));
      tr.cells[4].textContent = `Anterior: ${cantidad(m.stock_anterior)} → Posterior: ${cantidad(m.stock_resultante)} ${m.unidad_base}`;
      return tr;
    });
    if (!filas.length) {
      const tr = document.createElement('tr'), td = document.createElement('td');
      td.colSpan = 8;
      td.append(crearEstado('vacio', { mensaje: 'No hay movimientos para estos filtros. Prueba otro período o limpia los filtros.' }));
      tr.append(td); filas.push(tr);
    }
    $('historial-filas').replaceChildren(...filas);
    $('historial-pagina').textContent = `Página ${pagina} de ${paginas} · ${lista.total} registros`;
    $('historial-anterior').disabled = pagina <= 1;
    $('historial-siguiente').disabled = pagina >= paginas;
  } catch (e) {
    if (actual === version) {
      error('historial-error', e.message);
      $('historial-pagina').textContent = 'Sin datos disponibles';
      $('historial-carga').replaceChildren(crearEstado('conexion', { mensaje: 'No se pudo cargar el Kardex.',
        accion: cargarHistorial, textoAccion: 'Reintentar lectura', anunciar: false }));
    }
  } finally {
    finalizar();
    if (actual === version && !$('historial-carga').childElementCount) {
      $('historial-filas').closest('.q-tabla-contenedor').classList.remove('oculto');
    }
  }
}
$('inventario-historial').addEventListener('click', async () => {
  if (abriendoHistorial || historial.open) return;
  abriendoHistorial = true;
  const restaurar = ocuparBoton($('inventario-historial'), 'Abriendo…');
  try {
    const lista = await apiInventario.selector(true);
    $('historial-articulo').replaceChildren(new Option('Todos', ''),
      ...lista.map((i) => new Option(`${i.nombre}${i.estado ? '' : ' (inactivo)'}`, i.id)));
    filtros.reset(); pagina = 1;
    if (!historial.open) historial.showModal();
    await cargarHistorial();
  } catch (e) { error('inventario-error', e.message); }
  finally { abriendoHistorial = false; restaurar(); }
});
filtros.addEventListener('submit', (e) => { e.preventDefault(); pagina = 1; cargarHistorial(); });
$('historial-anterior').addEventListener('click', () => { if (pagina > 1) { pagina--; cargarHistorial(); } });
$('historial-siguiente').addEventListener('click', () => { if (pagina < paginas) { pagina++; cargarHistorial(); } });
$('historial-limpiar').addEventListener('click', () => { filtros.reset(); pagina = 1; cargarHistorial(); });
$('historial-cerrar').addEventListener('click', () => historial.close());
historial.addEventListener('close', () => { version++; finalizarHistorial(); });
