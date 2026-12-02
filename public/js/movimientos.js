import { apiInventario } from './api.js?v=qente-004-c';
import { toast } from './util.js?v=qente-ui-003';

const $ = (id) => document.getElementById(id);
const form = $('movimiento-form'), modal = $('movimiento-modal');
const campo = (nombre) => form.elements.namedItem(nombre);
const formato = new Intl.NumberFormat('es-PE', { maximumSignificantDigits: 17 });
const cantidad = (n) => formato.format(n);
const dinero = (n) => n === null ? 'Desconocido' : `S/ ${cantidad(n)}`;
const unidades = { kg: ['masa', 1000], g: ['masa', 1], l: ['volumen', 1000], ml: ['volumen', 1], ud: ['cantidad', 1] };
const tipos = { stock_inicial: 'Stock inicial', saldo_apertura: 'Saldo de apertura', entrada: 'Entrada',
  salida: 'Salida', ajuste_positivo: 'Ajuste positivo', ajuste_negativo: 'Ajuste negativo', merma: 'Merma' };
let articulos = [], catalogo = [], esMerma = false, guardando = false;
let clave, solicitudAnterior;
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
}
async function abrir(merma) {
  error('inventario-error');
  try {
    const [lista, datos] = await Promise.all([apiInventario.selector(), apiInventario.catalogos()]);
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
    if (!modal.open) modal.showModal();
  } catch (e) { error('inventario-error', e.message); }
}
$('inventario-merma').addEventListener('click', () => abrir(true));
$('inventario-ajuste').addEventListener('click', () => abrir(false));
campo('insumo_id').addEventListener('change', actualizarArticulo);
campo('unidad_medida_id').addEventListener('change', estimar);
campo('cantidad').addEventListener('input', estimar);
$('mov-cancelar').addEventListener('click', () => { if (!guardando) modal.close(); });
modal.addEventListener('cancel', (e) => { if (guardando) e.preventDefault(); });
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (guardando || !form.reportValidity()) return;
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
    [...form.elements].forEach((el) => { el.disabled = false; });
  }
});

let pagina = 1, paginas = 1, version = 0;
const historial = $('historial-modal'), filtros = $('historial-filtros');
async function cargarHistorial() {
  const actual = ++version;
  const params = Object.fromEntries([...new FormData(filtros)].filter(([, v]) => v));
  params.pagina = pagina;
  error('historial-error');
  $('historial-anterior').disabled = true;
  $('historial-siguiente').disabled = true;
  $('historial-filas').replaceChildren();
  try {
    const lista = await apiInventario.movimientos(params);
    if (actual !== version) return;
    pagina = lista.pagina; paginas = lista.paginas;
    const filas = lista.datos.map((m) => {
      const tr = document.createElement('tr');
      [m.articulo, `${tipos[m.tipo]} / ${m.origen}`, new Date(m.creado_en).toLocaleString('es-PE'),
        `${cantidad(m.cantidad_ingresada)} ${m.unidad_ingresada} → ${cantidad(m.cantidad_convertida)} ${m.unidad_base}`,
        `${cantidad(m.stock_anterior)} → ${cantidad(m.stock_resultante)} ${m.unidad_base}`,
        `${dinero(m.costo_unitario)} por ${m.unidad_base} / ${dinero(m.costo_total)}`,
        m.usuario, `${m.motivo}${m.observacion ? ` · ${m.observacion}` : ''}`].forEach((texto) => {
        const td = document.createElement('td'); td.textContent = texto; tr.append(td);
      });
      return tr;
    });
    if (!filas.length) {
      const tr = document.createElement('tr'), td = document.createElement('td');
      td.colSpan = 8; td.textContent = 'No hay movimientos para estos filtros.'; tr.append(td); filas.push(tr);
    }
    $('historial-filas').replaceChildren(...filas);
    $('historial-pagina').textContent = `Página ${pagina} de ${paginas} · ${lista.total} registros`;
    $('historial-anterior').disabled = pagina <= 1;
    $('historial-siguiente').disabled = pagina >= paginas;
  } catch (e) {
    if (actual === version) { error('historial-error', e.message); $('historial-pagina').textContent = 'Sin datos disponibles'; }
  }
}
$('inventario-historial').addEventListener('click', async () => {
  try {
    const lista = await apiInventario.selector(true);
    $('historial-articulo').replaceChildren(new Option('Todos', ''),
      ...lista.map((i) => new Option(`${i.nombre}${i.estado ? '' : ' (inactivo)'}`, i.id)));
    filtros.reset(); pagina = 1;
    if (!historial.open) historial.showModal();
    await cargarHistorial();
  } catch (e) { error('inventario-error', e.message); }
});
filtros.addEventListener('submit', (e) => { e.preventDefault(); pagina = 1; cargarHistorial(); });
$('historial-anterior').addEventListener('click', () => { if (pagina > 1) { pagina--; cargarHistorial(); } });
$('historial-siguiente').addEventListener('click', () => { if (pagina < paginas) { pagina++; cargarHistorial(); } });
$('historial-cerrar').addEventListener('click', () => historial.close());
