/**
 * La vitrina comienza desactivada y solo se habilita si el servidor lo indica.
 * Un fallo de red nunca habilita las compras.
 */
export const configuracion = await fetch('/api/configuracion', { cache: 'no-store' })
  .then((respuesta) => respuesta.ok ? respuesta.json() : {})
  .catch(() => ({}));

export const pedidosPublicos = configuracion.pedidosPublicos === true;

if (pedidosPublicos) {
  document.documentElement.classList.add('pedidos-habilitados');
}
