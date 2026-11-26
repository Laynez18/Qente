/**
 * Qente — Lógica del carrito de compra.
 * Persiste en localStorage y se sincroniza entre páginas.
 */
import { apiPedidos } from './api.js';
import { pedidosPublicos } from './configuracion.js';
import { formatoMoneda, toast } from './util.js';

const CLAVE = 'qente_carrito';

/** Devuelve los items del carrito guardados en localStorage. */
export function leerCarrito() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE) || '[]');
    return Array.isArray(datos) ? datos : [];
  } catch {
    return [];
  }
}

function guardarCarrito(items) {
  localStorage.setItem(CLAVE, JSON.stringify(items));
  document.dispatchEvent(new CustomEvent('carrito:cambiado', { detail: items }));
}

/** Añade un producto al carrito. Si ya existe, suma la cantidad. */
export function agregar(producto, cantidad = 1) {
  if (!pedidosPublicos) return;
  const items = leerCarrito();
  const existente = items.find((i) => i.id === producto.id);

  if (existente) {
    existente.cantidad = Math.min(existente.cantidad + cantidad, 99);
  } else {
    items.push({
      id: producto.id,
      nombre: producto.nombre,
      precio: producto.precio,
      categoria: producto.categoria,
      imagen: producto.imagen,
      cantidad,
    });
  }

  guardarCarrito(items);
  toast(`"${producto.nombre}" agregado al pedido`, 'exito');
}

/** Cambia la cantidad de un item. Si llega a 0, lo elimina. */
export function cambiarCantidad(id, cantidad) {
  const items = leerCarrito()
    .map((i) => (i.id === id ? { ...i, cantidad: Math.max(0, Math.min(cantidad, 99)) } : i))
    .filter((i) => i.cantidad > 0);

  guardarCarrito(items);
}

/** Elimina un item del carrito. */
export function eliminar(id) {
  guardarCarrito(leerCarrito().filter((i) => i.id !== id));
}

/** Vacía por completo el carrito. */
export function vaciar() {
  guardarCarrito([]);
}

/** Calcula el total del carrito. */
export function total() {
  return leerCarrito().reduce((acc, i) => acc + i.precio * i.cantidad, 0);
}

/** Número total de unidades en el carrito. */
export function cantidadTotal() {
  return leerCarrito().reduce((acc, i) => acc + i.cantidad, 0);
}

/** Envía el pedido al servidor y devuelve el pedido creado. */
export async function enviarPedido(datos) {
  if (!pedidosPublicos) throw new Error('Los pedidos públicos están desactivados.');
  const items = leerCarrito().map((i) => ({ producto_id: i.id, cantidad: i.cantidad }));
  const pedido = await apiPedidos.crear({ ...datos, items });
  vaciar();
  return pedido;
}
