/**
 * Qente — Lógica compartida del sitio: menú, carrito, checkout y contacto.
 */
import * as carrito from './carrito.js';
import { pedidosPublicos } from './configuracion.js';
import { apiMensajes } from './api.js';
import { initHeader, initNavActiva, toast, formatoMoneda, escapar, emojiDe } from './util.js';

// ---------------------------------------------------------------- Header ---
initHeader();
initNavActiva();

// -------------------------------------------------------------- Carrito ---
const overlay = document.querySelector('.carrito-overlay');
const panel = document.querySelector('.carrito-panel');
const itemsContenedor = document.querySelector('.carrito-items');
const totalElemento = document.querySelector('.carrito-total strong');
const btnFinalizar = document.querySelector('.carrito-finalizar');

function abrirCarrito() {
  if (!pedidosPublicos) return;
  overlay?.classList.add('abierto');
  panel?.classList.add('abierto');
  document.body.classList.add('carrito-abierto');
  document.body.style.overflow = 'hidden';
}

function cerrarCarrito() {
  overlay?.classList.remove('abierto');
  panel?.classList.remove('abierto');
  document.body.classList.remove('carrito-abierto');
  if (!modalOverlay?.classList.contains('abierto')) {
    document.body.style.overflow = '';
  }
}

document.querySelector('.carrito-btn')?.addEventListener('click', abrirCarrito);
overlay?.addEventListener('click', cerrarCarrito);
document.querySelector('.carrito-cerrar')?.addEventListener('click', cerrarCarrito);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    cerrarCarrito();
    cerrarModal();
  }
});

function renderCarrito() {
  if (!pedidosPublicos) return;
  const items = carrito.leerCarrito();

  // Contador del header
  document.querySelectorAll('.carrito-btn__contador').forEach((nodo) => {
    const total = carrito.cantidadTotal();
    nodo.textContent = total;
    nodo.dataset.vacio = total === 0 ? 'true' : 'false';
  });

  if (!itemsContenedor) return;

  if (items.length === 0) {
    itemsContenedor.innerHTML = `
      <div class="carrito-vacio">
        <div class="carrito-vacio__icono">☕</div>
        <h3>Tu pedido está vacío</h3>
        <p>Elige algo rico del menú y te lo preparamos.</p>
      </div>`;
    if (totalElemento) totalElemento.textContent = formatoMoneda.format(0);
    if (btnFinalizar) btnFinalizar.disabled = true;
    return;
  }

  itemsContenedor.innerHTML = items
    .map(
      (item) => `
      <div class="carrito-item" data-id="${item.id}">
        <div class="carrito-item__emoji">${escapar(emojiDe(item.categoria))}</div>
        <div>
          <div class="carrito-item__nombre">${escapar(item.nombre)}</div>
          <div class="carrito-item__precio">${formatoMoneda.format(item.precio)} c/u</div>
          <div class="carrito-item__controles">
            <button class="cantidad-btn" data-accion="restar" aria-label="Quitar uno">−</button>
            <span class="cantidad-valor">${item.cantidad}</span>
            <button class="cantidad-btn" data-accion="sumar" aria-label="Agregar uno">+</button>
          </div>
        </div>
        <div class="carrito-item__total">${formatoMoneda.format(item.precio * item.cantidad)}</div>
      </div>`
    )
    .join('');

  if (totalElemento) totalElemento.textContent = formatoMoneda.format(carrito.total());
  if (btnFinalizar) btnFinalizar.disabled = false;
}

// Delegación de eventos para los botones de cantidad.
itemsContenedor?.addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-accion]');
  if (!boton) return;

  const id = Number(boton.closest('.carrito-item').dataset.id);
  const item = carrito.leerCarrito().find((i) => i.id === id);
  if (!item) return;

  if (boton.dataset.accion === 'sumar') {
    carrito.cambiarCantidad(id, item.cantidad + 1);
  } else {
    carrito.cambiarCantidad(id, item.cantidad - 1);
  }
});

document.addEventListener('carrito:cambiado', renderCarrito);
renderCarrito();

// ------------------------------------------------------- Modal checkout ---
const modalOverlay = document.querySelector('.modal-overlay');
const modalBody = document.querySelector('.modal__body');

function abrirModal(contenidoHTML) {
  if (!pedidosPublicos) return;
  if (!modalOverlay || !modalBody) return;
  modalBody.innerHTML = contenidoHTML;
  modalOverlay.classList.add('abierto');
  document.body.classList.add('modal-abierto');
  document.body.style.overflow = 'hidden';
}

function cerrarModal() {
  modalOverlay?.classList.remove('abierto');
  document.body.classList.remove('modal-abierto');
  if (!panel?.classList.contains('abierto')) {
    document.body.style.overflow = '';
  }
}

document.querySelector('.modal__cerrar')?.addEventListener('click', cerrarModal);
modalOverlay?.addEventListener('click', (e) => {
  if (e.target === modalOverlay) cerrarModal();
});

const FORMULARIO_PEDIDO = `
  <form id="form-pedido" novalidate>
    <div class="campo">
      <label>¿Cómo lo quieres recibir?</label>
      <div class="radio-opciones">
        <label class="radio-opcion">
          <input type="radio" name="tipo" value="recoger" checked>
          <span class="radio-opcion__titulo">Recoger en el local</span>
          <span class="radio-opcion__desc">Listo en ~10 minutos</span>
        </label>
        <label class="radio-opcion">
          <input type="radio" name="tipo" value="delivery">
          <span class="radio-opcion__titulo">Delivery a domicilio</span>
          <span class="radio-opcion__desc">Nasca centro y alrededores</span>
        </label>
      </div>
    </div>

    <div class="campo">
      <label for="cliente">Tu nombre *</label>
      <input type="text" id="cliente" name="cliente" required autocomplete="name">
      <div class="campo__error">Escribe tu nombre.</div>
    </div>

    <div class="campo">
      <label for="telefono">Teléfono / WhatsApp *</label>
      <input type="tel" id="telefono" name="telefono" required autocomplete="tel" placeholder="9XX XXX XXX">
      <div class="campo__error">Necesitamos un número para confirmarte.</div>
    </div>

    <div class="campo" id="campo-direccion" hidden>
      <label for="direccion">Dirección de entrega *</label>
      <input type="text" id="direccion" name="direccion" placeholder="Av. / Jr. y número, referencia">
      <div class="campo__error">Indícanos a dónde lo llevamos.</div>
    </div>

    <div class="campo">
      <label for="notas">Notas (opcional)</label>
      <textarea id="notas" name="notas" rows="3" placeholder="Sin azúcar, extra caliente, etc."></textarea>
    </div>

    <button type="submit" class="btn btn--primario btn--bloque">Confirmar pedido</button>
  </form>`;

btnFinalizar?.addEventListener('click', () => {
  if (!pedidosPublicos) return;
  if (carrito.leerCarrito().length === 0) {
    toast('Tu pedido está vacío', 'error');
    return;
  }
  abrirModal(FORMULARIO_PEDIDO);
  iniciarFormularioPedido();
});

function iniciarFormularioPedido() {
  const form = document.getElementById('form-pedido');
  if (!form) return;

  // Mostrar/ocultar dirección según el tipo de entrega.
  const campoDireccion = document.getElementById('campo-direccion');
  form.querySelectorAll('input[name="tipo"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      campoDireccion.hidden = radio.value !== 'delivery' || !radio.checked;
    });
  });

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    if (!pedidosPublicos) return;

    const datos = Object.fromEntries(new FormData(form));
    let valido = true;

    // Validación manual.
    form.querySelectorAll('[required]').forEach((campo) => {
      const contenedor = campo.closest('.campo');
      const vacio = !campo.value.trim();
      const esDireccion = campo.name === 'direccion' && datos.tipo === 'delivery';

      if (esDireccion && vacio) {
        contenedor.classList.add('invalido');
        valido = false;
      } else if (campo.name !== 'direccion' && vacio) {
        contenedor.classList.add('invalido');
        valido = false;
      } else {
        contenedor.classList.remove('invalido');
      }
    });

    if (!valido) {
      toast('Revisa los campos marcados', 'error');
      return;
    }

    const boton = form.querySelector('button[type="submit"]');
    boton.disabled = true;
    boton.textContent = 'Enviando…';

    try {
      const pedido = await carrito.enviarPedido({
        cliente: datos.cliente,
        tipo: datos.tipo,
        telefono: datos.telefono,
        direccion: datos.tipo === 'delivery' ? datos.direccion : '',
        notas: datos.notas || '',
      });

      abrirModal(`
        <div class="exito">
          <div class="exito__icono">✓</div>
          <h3>¡Pedido confirmado!</h3>
          <p>Gracias, ${escapar(pedido.cliente)}. Te avisamos por WhatsApp
             cuando esté listo.</p>
          <div class="exito__codigo">#${pedido.id}</div>
          <p style="margin-top:10px;font-size:0.86rem">Total: <strong>${formatoMoneda.format(
            pedido.total
          )}</strong></p>
          <button class="btn btn--primario btn--bloque" data-cerrar-modal style="margin-top:20px">
            Entendido
          </button>
        </div>`);

      modalBody.querySelector('[data-cerrar-modal]')?.addEventListener('click', cerrarModal);
      cerrarCarrito();
    } catch (error) {
      toast(error.message || 'No se pudo enviar el pedido', 'error');
      boton.disabled = false;
      boton.textContent = 'Confirmar pedido';
    }
  });
}

// ------------------------------------------------------------- Contacto ---
const formContacto = document.getElementById('form-contacto');

formContacto?.addEventListener('submit', async (evento) => {
  evento.preventDefault();

  const datos = Object.fromEntries(new FormData(formContacto));
  const boton = formContacto.querySelector('button[type="submit"]');
  boton.disabled = true;
  boton.textContent = 'Enviando…';

  try {
    await apiMensajes.enviar(datos);
    formContacto.reset();
    toast('Mensaje enviado. Te responderemos muy pronto.', 'exito');
  } catch (error) {
    toast(error.message || 'No se pudo enviar el mensaje', 'error');
  } finally {
    boton.disabled = false;
    boton.textContent = 'Enviar mensaje';
  }
});
