/**
 * Qente — Carga de los productos destacados en la portada.
 */
import { apiProductos } from './api.js';
import { formatoMoneda, escapar, emojiDe, toast } from './util.js';
import { agregar } from './carrito.js';
import { pedidosPublicos } from './configuracion.js';

const contenedor = document.getElementById('destacados');

async function cargarDestacados() {
  if (!contenedor) return;

  try {
    const productos = await apiProductos.listar({ destacado: '1' });

    if (productos.length === 0) {
      contenedor.innerHTML = '<p class="centrado">Pronto publicaremos nuestros favoritos.</p>';
      return;
    }

    contenedor.innerHTML = productos
      .map(
        (p) => `
        <article class="card">
          <div class="card__imagen">${escapar(emojiDe(p.categoria))}</div>
          <div class="card__cuerpo">
            <h3>${escapar(p.nombre)}</h3>
            <p>${escapar(p.descripcion)}</p>
            <div class="producto__pie">
              <span class="producto__precio">
                ${formatoMoneda.format(p.precio)} <small>/ ${escapar(p.categoria)}</small>
              </span>
              ${pedidosPublicos ? `<button class="btn btn--primario btn--sm" data-agregar="${p.id}" ${p.disponible ? '' : 'disabled'}>${p.disponible ? 'Agregar' : 'Agotado'}</button>` : `<span>${p.disponible ? 'Disponible' : 'Agotado'}</span>`}
            </div>
          </div>
        </article>`
      )
      .join('');

    // Delegar el clic en los botones "Agregar".
    contenedor.addEventListener('click', async (evento) => {
      const boton = evento.target.closest('[data-agregar]');
      if (!pedidosPublicos || !boton || boton.disabled) return;

      const id = Number(boton.dataset.agregar);
      const producto = productos.find((p) => p.id === id);
      if (!producto) return;

      agregar(producto);
    });
  } catch (error) {
    console.error(error);
    contenedor.innerHTML = `
      <p class="centrado">No pudimos cargar los favoritos.
      <br><button class="btn btn--secundario btn--sm" id="reintentar">Reintentar</button></p>`;

    document.getElementById('reintentar')?.addEventListener('click', () => {
      toast('Reintentando…');
      cargarDestacados();
    });
  }
}

cargarDestacados();
