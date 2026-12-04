/**
 * Qente — Utilidades compartidas del frontend.
 */

export const formatoMoneda = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 2,
});

/** Emoji representativo según la categoría del producto. */
export function emojiDe(categoria = '') {
  const mapa = {
    'Café': '☕',
    'Bebidas frías': '🧊',
    'Repostería': '🥐',
    'Combos': '🍽️',
  };
  return mapa[categoria] || '🍵';
}

// Extensión de presentación optativa; la vitrina no registra ningún presentador.
let presentacionToast;
export function configurarPresentacionToast(presentador) {
  presentacionToast = presentador;
}
function presentarToast(elemento, mensaje, tipo) {
  if (!presentacionToast) return;
  const claseOriginal = elemento.className;
  try { return presentacionToast(elemento, mensaje, tipo); }
  catch {
    // Un fallo visual no convierte una operación completada en un error.
    elemento.textContent = mensaje; elemento.className = claseOriginal;
    document.body.appendChild(elemento);
  }
}

/** Muestra un toast (notificación) en la esquina inferior derecha. */
export function toast(mensaje, tipo = 'info') {
  let elemento = document.querySelector('.toast');

  if (!elemento) {
    elemento = document.createElement('div');
    elemento.className = 'toast';
    elemento.setAttribute('role', 'status');
    document.body.appendChild(elemento);
  }

  elemento.textContent = mensaje;
  elemento.className = `toast visible${tipo === 'error' ? ' toast--error' : ''}${
    tipo === 'exito' ? ' toast--exito' : ''
  }`;

  clearTimeout(elemento._temporizador);
  const presentacion = presentarToast(elemento, mensaje, tipo);
  elemento._temporizador = setTimeout(() => {
    elemento.className = 'toast';
    presentarToast(elemento, mensaje, tipo);
  }, presentacion?.duracion ?? 3600);
}

/** Escapa texto para insertarlo de forma segura en el DOM. */
export function escapar(texto = '') {
  const div = document.createElement('div');
  div.textContent = String(texto);
  return div.innerHTML;
}

/** Formatea una fecha ISO de SQLite a formato legible en español. */
export function formatearFecha(iso) {
  if (!iso) return '';
  // SQLite devuelve "YYYY-MM-DD HH:MM:SS" en UTC.
  const fecha = new Date(iso.replace(' ', 'T') + 'Z');
  if (Number.isNaN(fecha.getTime())) return iso;

  return fecha.toLocaleString('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/** Inicializa el menú móvil y el estado del header al hacer scroll. */
export function initHeader() {
  const header = document.querySelector('.header');
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.nav');

  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const abierto = nav.classList.toggle('abierto');
      toggle.setAttribute('aria-expanded', String(abierto));
    });

    // Cerrar el menú al hacer clic en un enlace.
    nav.addEventListener('click', (evento) => {
      if (evento.target.classList.contains('nav__link')) {
        nav.classList.remove('abierto');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  if (header) {
    const alScroll = () => {
      header.classList.toggle('header--scrolled', window.scrollY > 12);
    };
    window.addEventListener('scroll', alScroll, { passive: true });
    alScroll();
  }
}

/** Marca como activo el enlace de navegación de la página actual. */
export function initNavActiva() {
  const actual = window.location.pathname.replace(/\/$/, '') || '/index.html';
  document.querySelectorAll('.nav__link').forEach((enlace) => {
    const href = enlace.getAttribute('href');
    if (href === actual || (actual === '/' && href === '/index.html')) {
      enlace.classList.add('activo');
    }
  });
}
