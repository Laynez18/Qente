/**
 * Qente — Panel de administración.
 */
import { apiAdmin, apiProductos, apiAuth } from './api.js?v=qente-004-b';
import { cargarInventario } from './inventario.js?v=qente-005-a';
import { formatoMoneda, escapar, formatearFecha, toast } from './util.js';

// El panel usa exclusivamente la cookie HttpOnly; eliminar tokens antiguos.
try {
  localStorage.removeItem('qente_token');
} catch {
  // Si el navegador bloquea el almacenamiento, la sesión por cookie sigue siendo válida.
}

const vistaLogin = document.getElementById('vista-login');
const vistaPanel = document.getElementById('vista-panel');
const formLogin = document.getElementById('form-login');
const inputUsuario = document.getElementById('usuario');
const inputPassword = document.getElementById('password');
const errorLogin = document.getElementById('login-error');
const botonLogin = formLogin.querySelector('button[type="submit"]');
const textoBotonLogin = botonLogin.querySelector('.login-submit__label');
let loginEnCurso = false;

const ESTADOS = ['pendiente', 'preparando', 'listo', 'entregado', 'cancelado'];

// ---------------------------------------------------------------- Login ---
formLogin?.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (loginEnCurso) return;

  const usuario = inputUsuario.value.trim();
  const password = inputPassword.value;

  errorLogin.textContent = '';
  errorLogin.classList.add('oculto');
  [inputUsuario, inputPassword].forEach((input) => {
    const vacio = input === inputUsuario ? !usuario : !password;
    input.closest('.campo').classList.toggle('invalido', vacio);
    input.setAttribute('aria-invalid', String(vacio));
  });
  if (!usuario || !password) {
    (!usuario ? inputUsuario : inputPassword).focus();
    return;
  }

  loginEnCurso = true;
  botonLogin.disabled = true;
  textoBotonLogin.textContent = 'Verificando…';
  formLogin.setAttribute('aria-busy', 'true');

  let admin;
  try {
    admin = await apiAuth.login(usuario, password);
  } catch (error) {
    errorLogin.textContent = error.status
      ? error.message
      : 'No se pudo conectar con el servidor. Revisa tu conexión e intenta nuevamente.';
    errorLogin.classList.remove('oculto');
    return;
  } finally {
    loginEnCurso = false;
    botonLogin.disabled = false;
    textoBotonLogin.textContent = 'Iniciar sesión';
    formLogin.removeAttribute('aria-busy');
  }

  // Los errores de presentación del panel no son errores de credenciales o conexión.
  formLogin.reset();
  mostrarPanel(admin);
});

// Validación propia con mensajes y foco; si el script no carga, permanece la nativa.
formLogin.noValidate = true;
[inputUsuario, inputPassword].forEach((input) => {
  input.addEventListener('input', () => {
    input.closest('.campo').classList.remove('invalido');
    input.removeAttribute('aria-invalid');
  });
});

function mostrarPanel(admin) {
  document.getElementById('admin-usuario').textContent = admin.usuario;
  document.getElementById('admin-rol').textContent =
    admin.rol === 'superadmin' ? 'Superadministrador' : admin.rol;
  vistaLogin.classList.add('oculto');
  vistaPanel.classList.remove('oculto');
  navegarVista('resumen');
}

function mostrarLogin() {
  vistaPanel.classList.add('oculto');
  vistaLogin.classList.remove('oculto');
  formLogin.reset();
  document.getElementById('admin-usuario').textContent = '';
  document.getElementById('admin-rol').textContent = '';
}

async function salir() {
  try {
    await apiAuth.logout();
    mostrarLogin();
  } catch (error) {
    toast('No se pudo cerrar la sesión. Intenta nuevamente.', 'error');
  }
}

// ------------------------------------------------------------ Navegación ---
const nav = document.getElementById('admin-nav');
const herramientas = document.getElementById('admin-herramientas');
const MODULOS = {
  dashboard: 'Dashboard',
  productos: 'Productos',
  ventas: 'Ventas',
  inventario: 'Inventario',
  proveedores: 'Proveedores',
  compras: 'Compras',
  recetas: 'Recetas',
  usuarios: 'Usuarios y roles',
  reportes: 'Reportes',
  configuracion: 'Configuración',
};
const VISTAS_DASHBOARD = ['resumen', 'mensajes'];
const MODULO_POR_VISTA = {
  resumen: 'dashboard',
  mensajes: 'dashboard',
  productos: 'productos',
  pedidos: 'ventas',
};

function navegarModulo(destino, vistaDashboard = 'resumen') {
  if (!Object.hasOwn(MODULOS, destino)) return;
  nav.querySelectorAll('[data-modulo]').forEach((boton) => {
    const activo = boton.dataset.modulo === destino;
    boton.classList.toggle('activo', activo);
    if (activo) boton.setAttribute('aria-current', 'page');
    else boton.removeAttribute('aria-current');
  });
  document.querySelectorAll('[data-admin-modulo]').forEach((modulo) => {
    modulo.classList.toggle('oculto', modulo.id !== `modulo-${destino}`);
  });
  document.getElementById('admin-titulo').textContent = MODULOS[destino];
  if (destino === 'dashboard') {
    const seleccion = VISTAS_DASHBOARD.includes(vistaDashboard) ? vistaDashboard : 'resumen';
    herramientas.querySelectorAll('[data-vista]').forEach((boton) => {
      const activo = boton.dataset.vista === seleccion;
      boton.classList.toggle('activo', activo);
      boton.setAttribute('aria-pressed', String(activo));
    });
    VISTAS_DASHBOARD.forEach((vista) => {
      document.getElementById(`vista-${vista}`).classList.toggle('oculto', vista !== seleccion);
    });
    if (seleccion === 'resumen') cargarResumen();
    else cargarMensajes();
  }
  if (destino === 'productos') cargarProductos();
  if (destino === 'ventas') cargarPedidos();
  if (destino === 'inventario') cargarInventario();
}

function navegarVista(destino) {
  if (!Object.hasOwn(MODULO_POR_VISTA, destino)) return;
  navegarModulo(MODULO_POR_VISTA[destino], destino);
}

nav?.addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-modulo]');
  if (boton) navegarModulo(boton.dataset.modulo);
});

herramientas?.addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-vista]');
  if (boton) navegarVista(boton.dataset.vista);
});

document.getElementById('admin-salir')?.addEventListener('click', salir);
document.getElementById('inventario-proveedores')?.addEventListener('click', () => {
  navegarModulo('proveedores');
});

// Conserva los accesos "Ver todos" dentro del resumen.
document.addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-ir]');
  if (!boton) return;

  navegarVista(boton.dataset.ir);
});

// --------------------------------------------------------------- Resumen ---
async function cargarResumen() {
  try {
    const resumen = await apiAdmin.resumen();

    document.getElementById('stats').innerHTML = `
      <div class="stat">
        <div class="stat__valor">${resumen.productos}</div>
        <div class="stat__etiqueta">Productos</div>
      </div>
      <div class="stat">
        <div class="stat__valor">${resumen.disponibles}</div>
        <div class="stat__etiqueta">Disponibles</div>
      </div>
      <div class="stat">
        <div class="stat__valor">${resumen.pedidos}</div>
        <div class="stat__etiqueta">Pedidos</div>
      </div>
      <div class="stat">
        <div class="stat__valor">${resumen.pendientes}</div>
        <div class="stat__etiqueta">Pendientes</div>
      </div>
      <div class="stat">
        <div class="stat__valor">${formatoMoneda.format(resumen.ingresos)}</div>
        <div class="stat__etiqueta">Ingresos</div>
      </div>
      <div class="stat">
        <div class="stat__valor">${resumen.mensajes}</div>
        <div class="stat__etiqueta">Mensajes</div>
      </div>`;

    // Pedidos recientes (máx. 5)
    const pedidos = await apiAdmin.pedidos();
    document.getElementById('pedidos-recientes').innerHTML = tablaPedidos(pedidos.slice(0, 5), false);
  } catch (error) {
    if (error.status === 401 || error.status === 403) {
      mostrarLogin();
      toast('Sesión expirada. Vuelve a entrar.', 'error');
    } else {
      toast(error.message, 'error');
    }
  }
}

// ------------------------------------------------------------- Productos ---
const busquedaProductos = document.getElementById('productos-busqueda');
const categoriaProductos = document.getElementById('productos-categoria');
const estadoProductos = document.getElementById('productos-estado');
let paginaProductos = 1;
let productosListos = false;
let versionProductos = 0;
const PRODUCTOS_POR_PAGINA = 10;

function urlImagenProducto(valor) {
  if (typeof valor !== 'string' || !valor.trim()) return '';
  try {
    const url = new URL(valor.trim(), window.location.origin);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function renderizarProductos() {
  if (!productosListos) return;
  const contenedor = document.getElementById('tabla-productos');
  const todos = contenedor._productos || [];
  const termino = busquedaProductos.value.trim().toLocaleLowerCase('es');
  // Filtrar el catálogo completo antes de recortar la página visible.
  const filtrados = todos.filter((p) =>
    p.nombre.toLocaleLowerCase('es').includes(termino) &&
    (!categoriaProductos.value || p.categoria === categoriaProductos.value) &&
    (estadoProductos.value === '' || Number(p.disponible) === Number(estadoProductos.value))
  );
  const paginas = Math.max(1, Math.ceil(filtrados.length / PRODUCTOS_POR_PAGINA));
  paginaProductos = Math.min(paginaProductos, paginas);
  const inicio = (paginaProductos - 1) * PRODUCTOS_POR_PAGINA;
  const visibles = filtrados.slice(inicio, inicio + PRODUCTOS_POR_PAGINA);
  contenedor.innerHTML = `
    <table class="inventario-table">
      <caption class="sr-only">Catálogo comercial</caption>
      <thead><tr>
        <th scope="col">Imagen</th><th scope="col">Nombre del producto</th>
        <th scope="col">Categoría comercial</th><th scope="col">Tipo de producto</th>
        <th scope="col">Presentaciones</th><th scope="col">Precio de venta</th>
        <th scope="col">Estado</th><th scope="col">Acciones</th>
      </tr></thead>
      <tbody>${visibles.length ? visibles.map((p) => `
        <tr>
          <td><span class="producto-miniatura" data-producto-imagen="${p.id}" role="img" aria-label="Sin imagen">
            <svg class="admin-icon" aria-hidden="true"><use href="#icon-productos"></use></svg>
          </span></td>
          <td><strong>${escapar(p.nombre)}</strong>
            ${p.destacado ? '<span class="badge badge--activo" title="Destacado">★</span>' : ''}
            <span class="producto-descripcion">${escapar(p.descripcion)}</span>
          </td>
          <td>${escapar(p.categoria)}</td>
          <td><span class="producto-pendiente">Pendiente</span></td>
          <td><span class="producto-pendiente">Pendiente</span></td>
          <td>${formatoMoneda.format(p.precio)}</td>
          <td><span class="badge ${p.disponible ? 'badge--activo' : 'badge--inactivo'}">${p.disponible ? 'Disponible' : 'No disponible'}</span></td>
          <td><div class="acciones">
            <button type="button" class="icono-btn" data-editar="${p.id}" aria-label="Editar producto" title="Editar">✏️</button>
            <button type="button" class="icono-btn icono-btn--peligro" data-borrar="${p.id}" aria-label="Eliminar producto" title="Eliminar">🗑️</button>
          </div></td>
        </tr>`).join('') : '<tr><td colspan="8" class="inventario-empty-cell">No hay productos que coincidan con la búsqueda y los filtros.</td></tr>'}
      </tbody>
    </table>`;

  // Crear imágenes solo para esta página; el resto del catálogo no tiene nodos img.
  visibles.forEach((producto) => {
    const url = urlImagenProducto(producto.imagen);
    if (!url) return;
    const marcador = contenedor.querySelector(`[data-producto-imagen="${producto.id}"]`);
    const respaldo = marcador.firstElementChild.cloneNode(true);
    const imagen = document.createElement('img');
    imagen.alt = '';
    imagen.loading = 'lazy';
    imagen.decoding = 'async';
    imagen.referrerPolicy = 'no-referrer';
    imagen.addEventListener('error', () => {
      marcador.replaceChildren(respaldo);
      marcador.setAttribute('aria-label', 'Imagen no disponible');
    }, { once: true });
    marcador.setAttribute('aria-label', `Imagen de ${producto.nombre}`);
    imagen.src = url;
    marcador.replaceChildren(imagen);
  });
  document.getElementById('productos-total').textContent = todos.length;
  document.getElementById('productos-resultados').textContent = filtrados.length
    ? `Mostrando ${inicio + 1}–${inicio + visibles.length} de ${filtrados.length} resultados · ${todos.length} registrados`
    : `0 resultados · ${todos.length} registrados`;
  document.getElementById('productos-anterior').disabled = paginaProductos <= 1;
  document.getElementById('productos-siguiente').disabled = paginaProductos >= paginas;
  const numeros = document.getElementById('productos-numeros');
  numeros.replaceChildren();
  const mostrar = new Set([1, paginas]);
  for (let n = Math.max(1, paginaProductos - 2); n <= Math.min(paginas, paginaProductos + 2); n++) mostrar.add(n);
  let anterior = 0;
  [...mostrar].sort((a, b) => a - b).forEach((n) => {
    if (anterior && n > anterior + 1) {
      const puntos = document.createElement('span');
      puntos.textContent = '…';
      numeros.append(puntos);
    }
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.textContent = n;
    boton.dataset.pagina = n;
    boton.setAttribute('aria-label', `Página ${n}`);
    if (n === paginaProductos) boton.setAttribute('aria-current', 'page');
    numeros.append(boton);
    anterior = n;
  });
}

async function cargarProductos() {
  const version = ++versionProductos;
  productosListos = false;
  const contenedor = document.getElementById('tabla-productos');
  contenedor._productos = [];
  contenedor.innerHTML = '<div class="loader"><div class="spinner"></div><p>Cargando…</p></div>';
  document.getElementById('productos-total').textContent = '—';
  document.getElementById('productos-resultados').textContent = 'Cargando catálogo…';
  document.getElementById('productos-anterior').disabled = true;
  document.getElementById('productos-siguiente').disabled = true;
  document.getElementById('productos-numeros').replaceChildren();
  try {
    const productos = await apiProductos.listar();
    if (version !== versionProductos) return;
    contenedor._productos = productos;
    const seleccion = categoriaProductos.value;
    const categorias = [...new Set(productos.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b, 'es'));
    categoriaProductos.replaceChildren(new Option('Todas las categorías', ''));
    const sugerencias = document.getElementById('lista-categorias');
    sugerencias.replaceChildren();
    categorias.forEach((nombre) => {
      categoriaProductos.add(new Option(nombre, nombre));
      const opcion = document.createElement('option');
      opcion.value = nombre;
      sugerencias.append(opcion);
    });
    categoriaProductos.value = categorias.includes(seleccion) ? seleccion : '';
    if (seleccion && !categoriaProductos.value) paginaProductos = 1;
    productosListos = true;
    renderizarProductos();
  } catch (error) {
    if (version !== versionProductos) return;
    contenedor.innerHTML = `<p>${escapar(error.message)}</p>`;
    document.getElementById('productos-total').textContent = '—';
    document.getElementById('productos-resultados').textContent = 'No se pudo cargar el catálogo.';
  }
}

function filtrarProductos() {
  paginaProductos = 1;
  renderizarProductos();
}
busquedaProductos.addEventListener('input', filtrarProductos);
categoriaProductos.addEventListener('change', filtrarProductos);
estadoProductos.addEventListener('change', filtrarProductos);
document.getElementById('productos-limpiar').addEventListener('click', () => {
  busquedaProductos.value = '';
  categoriaProductos.value = '';
  estadoProductos.value = '';
  filtrarProductos();
});
document.getElementById('productos-anterior').addEventListener('click', () => {
  if (paginaProductos > 1) { paginaProductos--; renderizarProductos(); }
});
document.getElementById('productos-siguiente').addEventListener('click', () => {
  paginaProductos++;
  renderizarProductos();
});
document.getElementById('productos-numeros').addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-pagina]');
  if (!boton) return;
  paginaProductos = Number(boton.dataset.pagina);
  renderizarProductos();
});

document.getElementById('tabla-productos')?.addEventListener('click', async (evento) => {
  const contenedor = document.getElementById('tabla-productos');

  const editar = evento.target.closest('[data-editar]');
  if (editar) {
    const id = Number(editar.dataset.editar);
    const producto = (contenedor._productos || []).find((p) => p.id === id);
    if (producto) abrirModalProducto(producto);
    return;
  }

  const borrar = evento.target.closest('[data-borrar]');
  if (borrar) {
    const id = Number(borrar.dataset.borrar);
    const producto = (contenedor._productos || []).find((p) => p.id === id);
    if (!producto) return;

    if (!confirm(`¿Eliminar "${producto.nombre}"? Esta acción no se puede deshacer.`)) return;

    try {
      await apiAdmin.borrarProducto(id);
      toast('Producto eliminado', 'exito');
      cargarProductos();
      cargarResumen();
    } catch (error) {
      toast(error.message, 'error');
    }
  }
});

// --------------------------------------------------- Modal de producto ---
const modalProducto = document.getElementById('modal-producto');
const formProducto = document.getElementById('form-producto');

function abrirModalProducto(producto = null) {
  formProducto.reset();
  formProducto.querySelectorAll('.campo').forEach((c) => c.classList.remove('invalido'));

  document.getElementById('producto-id').value = producto?.id ?? '';
  document.getElementById('p-nombre').value = producto?.nombre ?? '';
  document.getElementById('p-descripcion').value = producto?.descripcion ?? '';
  document.getElementById('p-imagen').value = producto?.imagen ?? '';
  document.getElementById('p-precio').value = producto?.precio ?? '';
  document.getElementById('p-categoria').value = producto?.categoria ?? '';
  document.getElementById('p-disponible').checked = producto ? !!producto.disponible : true;
  document.getElementById('p-destacado').checked = producto ? !!producto.destacado : false;

  document.getElementById('titulo-modal-producto').textContent = producto
    ? 'Editar producto'
    : 'Nuevo producto';

  modalProducto.classList.add('abierto');
  document.body.style.overflow = 'hidden';
}

function cerrarModalProducto() {
  modalProducto.classList.remove('abierto');
  document.body.style.overflow = '';
}

document.getElementById('btn-nuevo-producto')?.addEventListener('click', () => abrirModalProducto());
document.getElementById('cerrar-modal-producto')?.addEventListener('click', cerrarModalProducto);
document.getElementById('cancelar-producto')?.addEventListener('click', cerrarModalProducto);
modalProducto?.addEventListener('click', (e) => {
  if (e.target === modalProducto) cerrarModalProducto();
});

formProducto?.addEventListener('submit', async (evento) => {
  evento.preventDefault();

  const id = document.getElementById('producto-id').value;
  const nombre = document.getElementById('p-nombre').value.trim();
  const precio = document.getElementById('p-precio').value;
  const categoria = document.getElementById('p-categoria').value.trim();
  const imagen = document.getElementById('p-imagen').value.trim();

  const campoNombre = document.getElementById('p-nombre').closest('.campo');
  const campoPrecio = document.getElementById('p-precio').closest('.campo');
  const campoCategoria = document.getElementById('p-categoria').closest('.campo');
  const campoImagen = document.getElementById('p-imagen').closest('.campo');

  const precioNum = Number(precio);
  const precioValido = precio !== '' && Number.isFinite(precioNum) && precioNum >= 0;
  const imagenValida = !imagen || Boolean(urlImagenProducto(imagen));

  campoNombre.classList.toggle('invalido', !nombre);
  campoPrecio.classList.toggle('invalido', !precioValido);
  campoCategoria.classList.toggle('invalido', !categoria);
  campoImagen.classList.toggle('invalido', !imagenValida);

  if (!nombre || !precioValido || !categoria || !imagenValida) {
    toast('Revisa los campos marcados', 'error');
    return;
  }

  const datos = {
    nombre,
    descripcion: document.getElementById('p-descripcion').value.trim(),
    precio: precioNum,
    categoria,
    imagen,
    disponible: document.getElementById('p-disponible').checked,
    destacado: document.getElementById('p-destacado').checked,
  };

  const boton = formProducto.querySelector('button[type="submit"]');
  boton.disabled = true;
  boton.textContent = 'Guardando…';

  try {
    if (id) {
      await apiAdmin.actualizarProducto(Number(id), datos);
      toast('Producto actualizado', 'exito');
    } else {
      await apiAdmin.crearProducto(datos);
      toast('Producto creado', 'exito');
      paginaProductos = 1;
    }

    cerrarModalProducto();
    cargarProductos();
    cargarResumen();
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    boton.disabled = false;
    boton.textContent = 'Guardar';
  }
});

// -------------------------------------------------------------- Pedidos ---
function tablaPedidos(pedidos, permitirCambios = true) {
  if (!pedidos || pedidos.length === 0) {
    return '<p style="text-align:center;padding:30px">Todavía no hay pedidos.</p>';
  }

  return `
    <table class="tabla tabla--compacta">
      <thead>
        <tr>
          <th>#</th>
          <th>Cliente</th>
          <th>Entrega</th>
          <th class="numero">Total</th>
          <th>Fecha</th>
          <th>Estado</th>
        </tr>
      </thead>
      <tbody>
        ${pedidos
          .map(
            (p) => `
          <tr>
            <td><strong>#${p.id}</strong></td>
            <td>
              <strong>${escapar(p.cliente)}</strong>
              <br><span style="color:var(--gris);font-size:0.82rem">${escapar(p.telefono || '—')}</span>
            </td>
            <td>${p.tipo === 'delivery' ? '🛵 Delivery' : '🥡 Recoger'}</td>
            <td class="numero">${formatoMoneda.format(p.total)}</td>
            <td style="font-size:0.82rem;color:var(--gris)">${escapar(formatearFecha(p.creado_en))}</td>
            <td>
              ${permitirCambios ? `<select class="select-estado" data-estado="${p.id}">
                ${ESTADOS.map(
                  (e) => `<option value="${e}" ${e === p.estado ? 'selected' : ''}>${e}</option>`
                ).join('')}
              </select>` : `<span class="badge">${escapar(p.estado)}</span>`}
            </td>
          </tr>
          ${
            p.items?.length
              ? `<tr>
                   <td colspan="6" style="padding:0">
                     <div class="pedido-detalle">
                       <ul>
                         ${p.items
                           .map(
                             (i) =>
                               `<li><span>${escapar(i.nombre)} × ${i.cantidad}</span>
                                     <strong>${formatoMoneda.format(i.precio * i.cantidad)}</strong></li>`
                           )
                           .join('')}
                       </ul>
                       ${p.direccion ? `<p style="margin-top:8px">📍 ${escapar(p.direccion)}</p>` : ''}
                       ${p.notas ? `<p style="margin-top:4px">📝 ${escapar(p.notas)}</p>` : ''}
                     </div>
                   </td>
                 </tr>`
              : ''
          }`
          )
          .join('')}
      </tbody>
    </table>`;
}

async function cargarPedidos() {
  const contenedor = document.getElementById('tabla-pedidos');
  contenedor.innerHTML = '<div class="loader"><div class="spinner"></div><p>Cargando…</p></div>';

  try {
    const pedidos = await apiAdmin.pedidos();
    contenedor.innerHTML = tablaPedidos(pedidos);
  } catch (error) {
    contenedor.innerHTML = `<p>${escapar(error.message)}</p>`;
  }
}

document.getElementById('tabla-pedidos')?.addEventListener('change', async (evento) => {
  const select = evento.target.closest('[data-estado]');
  if (!select) return;

  const id = Number(select.dataset.estado);

  try {
    await apiAdmin.cambiarEstado(id, select.value);
    toast('Estado actualizado', 'exito');
    cargarResumen();
  } catch (error) {
    toast(error.message, 'error');
    cargarPedidos();
  }
});

document.getElementById('btn-recargar-pedidos')?.addEventListener('click', () => {
  cargarPedidos();
  toast('Pedidos actualizados');
});

// ------------------------------------------------------------- Mensajes ---
async function cargarMensajes() {
  const contenedor = document.getElementById('tabla-mensajes');
  contenedor.innerHTML = '<div class="loader"><div class="spinner"></div><p>Cargando…</p></div>';

  try {
    const mensajes = await apiAdmin.mensajes();

    if (mensajes.length === 0) {
      contenedor.innerHTML = '<p style="text-align:center;padding:30px">No hay mensajes todavía.</p>';
      return;
    }

    contenedor.innerHTML = `
      <table class="tabla tabla--compacta">
        <thead>
          <tr>
            <th>Remitente</th>
            <th>Mensaje</th>
            <th>Fecha</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${mensajes
            .map(
              (m) => `
            <tr>
              <td>
                <strong>${escapar(m.nombre)}</strong>
                ${m.email ? `<br><a href="mailto:${escapar(m.email)}" style="font-size:0.82rem">${escapar(m.email)}</a>` : ''}
                ${m.telefono ? `<br><span style="font-size:0.82rem;color:var(--gris)">${escapar(m.telefono)}</span>` : ''}
              </td>
              <td style="max-width:420px">${escapar(m.mensaje)}</td>
              <td style="font-size:0.82rem;color:var(--gris);white-space:nowrap">${escapar(formatearFecha(m.creado_en))}</td>
              <td>
                <button class="icono-btn icono-btn--peligro" data-borrar-mensaje="${m.id}" title="Eliminar">🗑️</button>
              </td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`;
  } catch (error) {
    contenedor.innerHTML = `<p>${escapar(error.message)}</p>`;
  }
}

document.getElementById('tabla-mensajes')?.addEventListener('click', async (evento) => {
  const boton = evento.target.closest('[data-borrar-mensaje]');
  if (!boton) return;

  if (!confirm('¿Eliminar este mensaje?')) return;

  try {
    await apiAdmin.borrarMensaje(Number(boton.dataset.borrarMensaje));
    toast('Mensaje eliminado', 'exito');
    cargarMensajes();
    cargarResumen();
  } catch (error) {
    toast(error.message, 'error');
  }
});

document.getElementById('btn-recargar-mensajes')?.addEventListener('click', () => {
  cargarMensajes();
  toast('Mensajes actualizados');
});

// ------------------------------------------------------- Auto-refresco ---
// Actualiza el resumen cada 60 segundos mientras el panel está visible.
setInterval(() => {
  if (!vistaPanel.classList.contains('oculto')) {
    cargarResumen();
  }
}, 60000);

// --------------------------------------------------------------- Arranque ---
// Validar la sesión en el servidor antes de mostrar el dashboard.
apiAuth.sesion()
  .then((admin) => { if (admin) mostrarPanel(admin); })
  .catch((error) => {
    if (error.status !== 401) toast('No se pudo comprobar la sesión.', 'error');
  });
