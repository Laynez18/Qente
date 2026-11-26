/**
 * Qente — Lógica de la página de menú: filtros, búsqueda y tarjetas.
 */
import { apiProductos } from './api.js';
import { formatoMoneda, escapar, emojiDe, toast } from './util.js';
import { agregar } from './carrito.js';
import { pedidosPublicos } from './configuracion.js';

const contenedor = document.getElementById('productos');
const filtros = document.getElementById('filtros');
const busqueda = document.getElementById('busqueda');

let categoriaActual = 'Todas';
let todosLosProductos = [];

// ------------------------------------------------------------- Renderizado ---
function pintar(productos) {
  if (!contenedor) return;

  if (productos.length === 0) {
    contenedor.innerHTML = `
      <div class="loader" style="grid-column:1/-1">
        <div style="font-size:2.6rem;opacity:0.4">🔍</div>
        <p>No encontramos nada con esos filtros.</p>
      </div>`;
    return;
  }

  contenedor.innerHTML = productos
    .map(
      (p) => `
      <article class="producto ${p.disponible ? '' : 'producto--agotado'}">
        <div class="producto__imagen">
          ${escapar(emojiDe(p.categoria))}
          ${
            p.destacado
              ? '<span class="producto__insignia">Favorito</span>'
              : p.disponible
                ? ''
                : '<span class="producto__insignia producto__insignia--agotado">Agotado</span>'
          }
        </div>
        <div class="producto__cuerpo">
          <div class="producto__categoria">${escapar(p.categoria)}</div>
          <h3 class="producto__nombre">${escapar(p.nombre)}</h3>
          <p class="producto__descripcion">${escapar(p.descripcion)}</p>
          <div class="producto__pie">
            <span class="producto__precio">${formatoMoneda.format(p.precio)}</span>
            ${pedidosPublicos ? `<button class="btn btn--primario btn--sm"
                    data-agregar="${p.id}"
                    ${p.disponible ? '' : 'disabled'}>
              ${p.disponible ? 'Agregar' : 'Agotado'}
            </button>` : `<span>${p.disponible ? 'Disponible' : 'Agotado'}</span>`}
          </div>
        </div>
      </article>`
    )
    .join('');
}

function filtrar() {
  const termino = busqueda.value.trim().toLowerCase();

  let resultado = todosLosProductos;

  if (categoriaActual !== 'Todas') {
    resultado = resultado.filter((p) => p.categoria === categoriaActual);
  }

  if (termino) {
    resultado = resultado.filter(
      (p) =>
        p.nombre.toLowerCase().includes(termino) ||
        p.descripcion.toLowerCase().includes(termino) ||
        p.categoria.toLowerCase().includes(termino)
    );
  }

  pintar(resultado);
}

// ------------------------------------------------------------------ Carga ---
async function cargarProductos() {
  if (!contenedor) return;

  try {
    const [productos, categorias] = await Promise.all([
      apiProductos.listar(),
      apiProductos.categorias(),
    ]);

    todosLosProductos = productos;

    // Construir los chips de categoría.
    if (filtros) {
      categorias.forEach(({ categoria, total }) => {
        const chip = document.createElement('button');
        chip.className = 'chip';
        chip.dataset.categoria = categoria;
        chip.textContent = `${categoria} (${total})`;
        filtros.appendChild(chip);
      });
    }

    filtrar();
  } catch (error) {
    console.error(error);
    contenedor.innerHTML = `
      <div class="loader" style="grid-column:1/-1">
        <p>No pudimos cargar el menú. ¿El servidor está corriendo?</p>
        <button class="btn btn--secundario btn--sm" id="reintentar">Reintentar</button>
      </div>`;

    document.getElementById('reintentar')?.addEventListener('click', () => {
      toast('Reintentando…');
      cargarProductos();
    });
  }
}

// ------------------------------------------------------------- Eventos ---
filtros?.addEventListener('click', (evento) => {
  const chip = evento.target.closest('.chip');
  if (!chip) return;

  categoriaActual = chip.dataset.categoria;
  filtros.querySelectorAll('.chip').forEach((c) => c.classList.remove('activo'));
  chip.classList.add('activo');

  filtrar();
});

let temporizador;
busqueda?.addEventListener('input', () => {
  clearTimeout(temporizador);
  temporizador = setTimeout(filtrar, 180);
});

contenedor?.addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-agregar]');
   if (!pedidosPublicos || !boton || boton.disabled) return;

  const id = Number(boton.dataset.agregar);
  const producto = todosLosProductos.find((p) => p.id === id);
  if (!producto) return;

  agregar(producto);
});

cargarProductos();
