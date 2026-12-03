/**
 * Qente — Panel de administración.
 */
import { apiAdmin, apiCategorias, apiAuth } from './api.js?v=qente-005-c';
import { cargarInventario } from './inventario.js?v=qente-ui-costos-01';
import { gestionarCategorias } from './categorias.js?v=qente-ui-003';
import { abrirPresentaciones, presentacionesOcupadas, presentacionesConCambios } from './presentaciones.js?v=qente-ui-005';
import { cargarRecetas } from './recetas.js?v=qente-ui-costos-01';
import { cargarProveedores } from './proveedores.js?v=qente-ui-costos-01';
import { cargarCompras } from './compras.js?v=qente-ui-comprobantes-01';
import { cargarVentas } from './ventas.js?v=qente-009-a-fix-01';
import { cargarUsuarios } from './usuarios.js?v=qente-010';
import { cargarConfiguracionDemo } from './configuracion-demo.js?v=qente-010';
import { formatoMoneda, escapar, formatearFecha, toast } from './util.js?v=qente-ui-003';
import { iniciarToastAdmin } from './ui/toast-admin.js?v=qente-ui-003';
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-003';

iniciarToastAdmin();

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
  if (destino === 'ventas') cargarVentas(cargarPedidos, vistaDashboard === 'pedidos' ? 'despacho' : null);
  if (destino === 'inventario') cargarInventario();
  if (destino === 'recetas') cargarRecetas();
  if (destino === 'proveedores') cargarProveedores();
  if (destino === 'compras') cargarCompras();
  if (destino === 'usuarios') cargarUsuarios();
  if (destino === 'configuracion') cargarConfiguracionDemo();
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
document.getElementById('inventario-entradas').addEventListener('click', () => navegarModulo('compras'));
document.getElementById('inventario-consultar-mermas').addEventListener('click', () => navegarModulo('reportes'));
document.addEventListener('qente:abrir-producto-receta', async (evento) => {
  navegarModulo('productos');
  try {
    await cargarProductos();
    const producto = await apiAdmin.obtenerProducto(evento.detail.productoId);
    abrirModalProducto(producto);
  } catch (e) { toast(e.message, 'error'); }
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
const tipoProductos = document.getElementById('productos-tipo');
const filtroPresentaciones = document.getElementById('productos-presentacion');
let paginaProductos = 1;
let productosListos = false;
let versionProductos = 0;
let peticionProductos;
let temporizadorProductos;
let listaProductos = { datos: [], total: 0, paginas: 1 };
let totalProductos = 0;
let totalPresentaciones = 0;
let categoriasComerciales = [];
let imagenOriginalProducto = '';
let guardandoProducto = false;
let finalizarCargaProductos = () => {};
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
  const paginas = listaProductos.paginas;
  const inicio = (listaProductos.pagina - 1) * listaProductos.limite;
  const visibles = listaProductos.datos;
  contenedor.innerHTML = `
    <table class="q-tabla">
      <caption class="sr-only">Catálogo comercial</caption>
      <thead><tr>
        <th scope="col">Imagen</th><th scope="col">Nombre del producto</th>
        <th scope="col">Categoría comercial</th><th scope="col">Tipo de producto</th>
        <th scope="col">Presentaciones</th><th scope="col">Precio de venta</th>
        <th scope="col">Estado</th><th scope="col">Acciones</th>
      </tr></thead>
      <tbody>${visibles.length ? visibles.map((p) => `
        <tr class="${p.estado ? '' : 'q-fila--inactiva'}">
          <td><span class="producto-miniatura q-miniatura" data-producto-imagen="${p.id}" role="img" aria-label="Sin imagen">
            <svg class="admin-icon" aria-hidden="true"><use href="#icon-productos"></use></svg>
          </span></td>
          <td><strong>${escapar(p.nombre)}</strong>
            ${p.destacado ? '<span class="badge badge--activo" title="Destacado">★</span>' : ''}
            <span class="producto-descripcion">${escapar(p.descripcion)}</span>
          </td>
          <td>${escapar(p.categoria)}</td>
          <td><span class="q-estado q-tono--${p.tipo === 'directo' ? 'info' : p.tipo === 'preparado' ? 'exito' : 'advertencia'}">${p.tipo === 'directo' ? '↗ Venta directa' : p.tipo === 'preparado' ? '✓ Preparado' : '◷ Sin clasificar'}</span></td>
          <td>${p.presentaciones_activas} ${p.presentaciones_activas === 1 ? 'activa' : 'activas'}</td>
          <td class="q-importe">${p.minimo_centimos === null ? 'Sin presentaciones activas'
            : p.minimo_centimos === p.maximo_centimos ? formatoMoneda.format(p.minimo_centimos / 100)
              : `${formatoMoneda.format(p.minimo_centimos / 100)}–${formatoMoneda.format(p.maximo_centimos / 100)}`}</td>
          <td><span class="q-estado q-tono--${p.estado ? 'exito' : 'neutral'}">${p.estado ? '✓ Activo' : '— Inactivo'}</span>
            <small class="producto-descripcion">${p.estado ? (p.disponible ? 'Disponible' : 'No disponible') : 'Fuera de la vitrina'}</small></td>
          <td><div class="q-acciones">
            <button type="button" class="q-btn q-btn--compacto" data-editar="${p.id}">Editar / presentaciones</button>
            <button type="button" class="q-btn q-btn--compacto q-btn--${p.estado ? 'destructivo' : 'reactivar'}" data-estado-producto="${p.id}">${p.estado ? 'Desactivar' : 'Reactivar'}</button>
          </div></td>
        </tr>`).join('') : '<tr><td colspan="8" class="inventario-empty-cell">No hay productos que coincidan con la búsqueda y los filtros.</td></tr>'}
      </tbody>
    </table>`;
  if (!visibles.length) {
    contenedor.replaceChildren(crearEstado(totalProductos ? 'sin-coincidencias' : 'vacio', {
      mensaje: totalProductos ? 'Prueba otra búsqueda o limpia los filtros.' : 'Agrega tu primer producto para configurar su carta comercial.',
      accion: () => document.getElementById(totalProductos ? 'productos-limpiar' : 'btn-nuevo-producto').click(),
      textoAccion: totalProductos ? 'Limpiar filtros' : 'Agregar producto',
    }));
  }
  contenedor.dataset.qEstado = 'disponible';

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
  document.getElementById('productos-total').textContent = totalProductos;
  document.getElementById('productos-total-presentaciones').textContent = totalPresentaciones;
  document.getElementById('productos-resultados').textContent = listaProductos.total
    ? `Mostrando ${inicio + 1}–${inicio + visibles.length} de ${listaProductos.total} resultados · ${totalProductos} registrados`
    : `0 resultados · ${totalProductos} registrados`;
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
    boton.className = 'q-btn q-btn--compacto';
    boton.textContent = n;
    boton.dataset.pagina = n;
    boton.setAttribute('aria-label', `Página ${n}`);
    if (n === paginaProductos) boton.setAttribute('aria-current', 'page');
    numeros.append(boton);
    anterior = n;
  });
}

async function cargarProductos() {
  clearTimeout(temporizadorProductos);
  const version = ++versionProductos;
  peticionProductos?.abort();
  peticionProductos = new AbortController();
  const { signal } = peticionProductos;
  productosListos = false;
  const contenedor = document.getElementById('tabla-productos');
  contenedor._productos = [];
  finalizarCargaProductos();
  const finalizar = iniciarCarga(contenedor, { tipo: 'catalogo', filas: 5, mensaje: 'Cargando catálogo comercial' });
  finalizarCargaProductos = finalizar;
  const indicadores = ['productos-total', 'productos-total-presentaciones'].map((id) =>
    iniciarCarga(document.getElementById(id), { tipo: 'valor' }));
  document.getElementById('productos-resultados').textContent = 'Cargando catálogo…';
  document.getElementById('productos-anterior').disabled = true;
  document.getElementById('productos-siguiente').disabled = true;
  document.getElementById('productos-numeros').replaceChildren();
  document.getElementById('productos-error').classList.add('oculto');
  const params = { pagina: paginaProductos, limite: PRODUCTOS_POR_PAGINA };
  if (busquedaProductos.value.trim()) params.q = busquedaProductos.value.trim();
  if (categoriaProductos.value) params.categoria_id = categoriaProductos.value;
  if (estadoProductos.value !== '') params.estado = estadoProductos.value;
  if (tipoProductos.value) params.tipo = tipoProductos.value;
  if (filtroPresentaciones.value) params.presentaciones = filtroPresentaciones.value;
  try {
    const [lista, resumen, categorias] = await Promise.all([
      apiAdmin.listarProductos(params, signal), apiAdmin.resumenProductos(signal), apiCategorias('productos').listar(),
    ]);
    if (version !== versionProductos) return;
    listaProductos = lista;
    paginaProductos = lista.pagina;
    totalProductos = resumen.total;
    totalPresentaciones = resumen.presentaciones;
    contenedor._productos = lista.datos;
    categoriasComerciales = categorias;
    const seleccion = categoriaProductos.value;
    categoriaProductos.replaceChildren(new Option('Todas las categorías', ''));
    categorias.forEach((c) => {
      categoriaProductos.add(new Option(`${c.nombre}${c.estado ? '' : ' (inactiva)'}`, c.id));
    });
    categoriaProductos.value = categorias.some((c) => String(c.id) === seleccion) ? seleccion : '';
    if (seleccion && !categoriaProductos.value) paginaProductos = 1;
    actualizarCategoriasFormulario(document.getElementById('p-categoria').value);
    productosListos = true;
    renderizarProductos();
  } catch (error) {
    if (version !== versionProductos || error.name === 'AbortError') return;
    const mensaje = error.status ? error.message : 'No se pudo conectar con el servidor.';
    contenedor.replaceChildren(crearEstado('conexion', { mensaje, accion: cargarProductos, textoAccion: 'Reintentar', anunciar: false }));
    const aviso = document.getElementById('productos-error');
    aviso.textContent = mensaje;
    aviso.classList.remove('oculto');
    document.getElementById('productos-total').textContent = '—';
    document.getElementById('productos-total-presentaciones').textContent = '—';
    document.getElementById('productos-resultados').textContent = 'No se pudo cargar el catálogo.';
  } finally {
    finalizar();
    indicadores.forEach((limpiar) => limpiar());
  }
}

function filtrarProductos() {
  clearTimeout(temporizadorProductos);
  paginaProductos = 1;
  cargarProductos();
}
busquedaProductos.addEventListener('input', () => {
  paginaProductos = 1;
  versionProductos++;
  peticionProductos?.abort();
  finalizarCargaProductos();
  clearTimeout(temporizadorProductos);
  temporizadorProductos = setTimeout(cargarProductos, 300);
});
categoriaProductos.addEventListener('change', filtrarProductos);
estadoProductos.addEventListener('change', filtrarProductos);
tipoProductos.addEventListener('change', filtrarProductos);
filtroPresentaciones.addEventListener('change',filtrarProductos);
document.getElementById('productos-limpiar').addEventListener('click', () => {
  busquedaProductos.value = '';
  categoriaProductos.value = '';
  estadoProductos.value = '';
  tipoProductos.value = '';
  filtroPresentaciones.value = '';
  filtrarProductos();
});
document.getElementById('productos-anterior').addEventListener('click', () => {
  if (paginaProductos > 1) { paginaProductos--; cargarProductos(); }
});
document.getElementById('productos-siguiente').addEventListener('click', () => {
  paginaProductos++;
  cargarProductos();
});
document.getElementById('productos-numeros').addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-pagina]');
  if (!boton) return;
  paginaProductos = Number(boton.dataset.pagina);
  cargarProductos();
});

document.getElementById('tabla-productos')?.addEventListener('click', async (evento) => {
  const contenedor = document.getElementById('tabla-productos');

  const editar = evento.target.closest('[data-editar]');
  if (editar) {
    if (editar.disabled) return;
    const id = Number(editar.dataset.editar);
    const restaurar = ocuparBoton(editar, 'Abriendo…');
    try { abrirModalProducto(await apiAdmin.obtenerProducto(id)); }
    catch (error) { toast(error.message, 'error'); }
    finally { restaurar(); }
    return;
  }

  const borrar = evento.target.closest('[data-estado-producto]');
  if (borrar) {
    if (borrar.disabled) return;
    const id = Number(borrar.dataset.estadoProducto);
    const producto = (contenedor._productos || []).find((p) => p.id === id);
    if (!producto) return;

    if (producto.estado && !confirm(`¿Desactivar "${producto.nombre}"? Se conservará el registro y dejará de aparecer en la vitrina.`)) return;

    const restaurar = ocuparBoton(borrar);
    try {
      await apiAdmin.estadoProducto(id, producto.estado ? 0 : 1);
      toast(producto.estado ? 'Producto desactivado' : 'Producto reactivado', 'exito');
      cargarProductos();
      cargarResumen();
    } catch (error) {
      toast(error.message, 'error');
    } finally { restaurar(); }
  }
});

// --------------------------------------------------- Modal de producto ---
const modalProducto = document.getElementById('modal-producto');
const formProducto = document.getElementById('form-producto');
// Adopción acotada: los IDs y validaciones heredadas se mantienen.
document.querySelectorAll('#modulo-productos input, #modulo-productos select, #modal-producto input:not([type="checkbox"]):not([type="hidden"]), #modal-producto select, #modal-producto textarea')
  .forEach((e) => e.classList.add('q-control'));
document.querySelectorAll('#modal-producto .campo__error').forEach((e, i) => {
  e.id = `producto-campo-error-${i}`;
  const control = e.closest('.campo').querySelector('input,select,textarea');
  control.setAttribute('aria-describedby', [control.getAttribute('aria-describedby'), e.id].filter(Boolean).join(' '));
});
let borradorProductoInicial = '';
let focoProducto;
const borradorProducto = () => JSON.stringify([...formProducto.elements]
  .filter((e) => e.id && e.id !== 'p-precio' && e.type !== 'hidden')
  .map((e) => [e.id, e.type === 'checkbox' ? e.checked : e.value]));
function actualizarVistaProducto() {
  const tipo = document.getElementById('p-tipo').value;
  document.getElementById('p-tipo-ayuda').textContent = tipo === 'preparado'
    ? 'Configura los ingredientes de cada presentación con el editor de Recetas.'
    : tipo === 'directo' ? 'Vincula cada presentación a su artículo de Inventario.'
      : 'Pendiente de clasificación. No se inventará una composición.';
  const contenedor = document.getElementById('producto-imagen-preview');
  const url = urlImagenProducto(document.getElementById('p-imagen').value);
  contenedor.textContent = url ? '' : 'Sin imagen';
  contenedor.setAttribute('aria-label', url ? 'Vista previa del producto' : 'Sin imagen');
  if (!url) return;
  const imagen = new Image();
  imagen.alt = '';
  imagen.referrerPolicy = 'no-referrer';
  imagen.addEventListener('error', () => {
    if (imagen.parentNode === contenedor) {
      contenedor.textContent = 'Imagen no disponible';
      contenedor.setAttribute('aria-label', 'Imagen no disponible');
    }
  }, { once: true });
  imagen.src = url;
  contenedor.append(imagen);
}
document.getElementById('p-imagen').addEventListener('change', actualizarVistaProducto);
document.getElementById('p-tipo').addEventListener('change', actualizarVistaProducto);
function actualizarCategoriasFormulario(seleccion = '') {
  const selector = document.getElementById('p-categoria');
  selector.replaceChildren(new Option('Selecciona una categoría', ''));
  categoriasComerciales.filter((c) => c.estado || String(c.id) === String(seleccion)).forEach((c) => {
    selector.add(new Option(`${c.nombre}${c.estado ? '' : ' (inactiva)'}`, c.id));
  });
  selector.value = seleccion;
}
document.getElementById('productos-gestionar-categorias').addEventListener('click', () => gestionarCategorias('productos'));
document.addEventListener('qente:categorias-actualizadas', (evento) => {
  if (evento.detail.ambito === 'productos') cargarProductos();
});
let versionPrecioPresentacion = 0;
document.addEventListener('qente:presentaciones-actualizadas', async (evento) => {
  const actual = ++versionPrecioPresentacion;
  cargarProductos();
  try {
    const producto = await apiAdmin.obtenerProducto(evento.detail.productoId);
    if (actual === versionPrecioPresentacion && Number(document.getElementById('producto-id').value) === producto.id) {
      mostrarPrecioComercial(producto);
    }
  } catch (error) { toast(error.message,'error'); }
});
function mostrarPrecioComercial(producto) {
  document.getElementById('p-precio').value = producto?.precio ?? '';
  document.getElementById('p-precio').readOnly = Boolean(producto);
  document.getElementById('p-precio').required = !producto;
  document.getElementById('p-precio-label').textContent = !producto ? 'Precio inicial Individual (S/) *'
    : producto.presentacion_predeterminada_id ? 'Precio predeterminado (S/) · solo lectura'
      : 'Último precio conservado (S/) · sin predeterminada activa';
  document.getElementById('p-precio-nota').textContent = !producto
    ? 'Al registrar se crea Individual: 1 unidad, activa y predeterminada.'
    : 'El precio solo cambia mediante una presentación predeterminada activa.';
}

function abrirModalProducto(producto = null) {
  focoProducto = document.activeElement;
  formProducto.reset();
  formProducto.querySelectorAll('.campo').forEach((c) => c.classList.remove('invalido'));
  formProducto.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));

  document.getElementById('producto-id').value = producto?.id ?? '';
  document.getElementById('p-nombre').value = producto?.nombre ?? '';
  document.getElementById('p-descripcion').value = producto?.descripcion ?? '';
  document.getElementById('p-imagen').value = producto?.imagen ?? '';
  imagenOriginalProducto = producto?.imagen ?? '';
  mostrarPrecioComercial(producto);
  actualizarCategoriasFormulario(producto?.categoria_id ?? '');
  document.getElementById('p-tipo').value = producto?.tipo ?? '';
  document.getElementById('p-tipo').required = !producto;
  document.getElementById('p-estado').value = producto?.estado ?? 1;
  document.getElementById('producto-form-error').classList.add('oculto');
  document.getElementById('p-disponible').checked = producto ? !!producto.disponible : true;
  document.getElementById('p-destacado').checked = producto ? !!producto.destacado : false;
  document.getElementById('producto-presentaciones-ayuda').textContent = producto
    ? 'Administra las presentaciones en este mismo editor. Cada operación se guarda por separado.'
    : 'Guarda el producto para administrar sus presentaciones. Se creará Individual automáticamente.';
  document.getElementById('p-tipo').options[0].hidden = !producto;
  modalProducto.classList.toggle('producto-nuevo', !producto);
  actualizarVistaProducto();
  borradorProductoInicial = borradorProducto();
  precioInicialProducto = document.getElementById('p-precio').value;

  document.getElementById('titulo-modal-producto').textContent = producto
    ? `Editar · ${producto.nombre}`
    : 'Nuevo producto';

  modalProducto.classList.add('abierto');
  document.body.style.overflow = 'hidden';
  abrirPresentaciones(producto?.id ?? null);
  document.getElementById('p-nombre').focus();
}

let precioInicialProducto = '';
function cerrarModalProducto(forzar = false) {
  if (guardandoProducto && forzar !== true) return;
  if (presentacionesOcupadas()) { toast('Espera a que termine la operación de presentaciones.'); return; }
  const precioNuevo = !document.getElementById('producto-id').value
    && document.getElementById('p-precio').value !== precioInicialProducto;
  if (forzar !== true && (borradorProducto() !== borradorProductoInicial || precioNuevo || presentacionesConCambios())
    && !confirm('¿Descartar los cambios sin guardar del producto y la presentación? Las operaciones ya guardadas se conservarán.')) return;
  abrirPresentaciones(null);
  modalProducto.classList.remove('abierto');
  document.body.style.overflow = '';
  const id = document.getElementById('producto-id').value;
  (focoProducto?.isConnected ? focoProducto
    : document.querySelector(`[data-editar="${Number(id)}"]`) || document.getElementById('btn-nuevo-producto')).focus();
}
modalProducto.addEventListener('keydown', (evento) => {
  if (document.querySelector('dialog[open]')) return;
  if (evento.key === 'Escape') { evento.preventDefault(); cerrarModalProducto(); }
  if (evento.key !== 'Tab') return;
  const elementos = [...modalProducto.querySelectorAll('button,input,select,textarea,[tabindex="0"]')]
    .filter((e) => !e.disabled && e.getClientRects().length);
  const primero = elementos[0], ultimo = elementos.at(-1);
  if (evento.shiftKey && document.activeElement === primero) { evento.preventDefault(); ultimo?.focus(); }
  else if (!evento.shiftKey && document.activeElement === ultimo) { evento.preventDefault(); primero?.focus(); }
});

document.getElementById('btn-nuevo-producto')?.addEventListener('click', () => abrirModalProducto());
document.getElementById('cerrar-modal-producto')?.addEventListener('click', cerrarModalProducto);
document.getElementById('cancelar-producto')?.addEventListener('click', cerrarModalProducto);
modalProducto?.addEventListener('click', (e) => {
  if (e.target === modalProducto) cerrarModalProducto();
});

formProducto?.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (guardandoProducto) return;
  if (presentacionesOcupadas()) { toast('Espera a que termine la operación de presentaciones.'); return; }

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
  const precioValido = /^\d+(?:\.\d{1,2})?$/.test(precio) && Number.isFinite(precioNum) && precioNum >= 0 && precioNum <= 1e9;
  let imagenValida = !imagen || (imagen === imagenOriginalProducto && !/^[a-z][a-z0-9+.-]*:/i.test(imagen));
  if (!imagenValida) {
    try { const url = new URL(imagen); imagenValida = ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password; }
    catch { imagenValida = false; }
  }

  campoNombre.classList.toggle('invalido', !nombre);
  campoPrecio.classList.toggle('invalido', !precioValido);
  campoCategoria.classList.toggle('invalido', !categoria);
  campoImagen.classList.toggle('invalido', !imagenValida);
  for (const campo of formProducto.querySelectorAll('.campo')) {
    campo.querySelector('input,select,textarea')?.setAttribute('aria-invalid', String(campo.classList.contains('invalido')));
  }

  if (!nombre || !precioValido || !categoria || !imagenValida) {
    formProducto.querySelector('.invalido input, .invalido select')?.focus();
    toast('Revisa los campos marcados', 'error');
    return;
  }

  const datos = {
    nombre,
    descripcion: document.getElementById('p-descripcion').value.trim(),
    precio,
    categoria_id: Number(categoria),
    tipo: document.getElementById('p-tipo').value || null,
    estado: Number(document.getElementById('p-estado').value),
    imagen,
    disponible: document.getElementById('p-disponible').checked,
    destacado: document.getElementById('p-destacado').checked,
  };
  if (id) delete datos.precio;

  const boton = formProducto.querySelector('button[type="submit"]');
  if (presentacionesConCambios() && !confirm('Hay una presentación sin guardar. ¿Guardar el producto y descartar ese borrador?')) return;
  guardandoProducto = true;
  const restaurar = ocuparBoton(boton, 'Guardando…');
  const controles = [...formProducto.querySelectorAll('input,select,textarea')].map((e) => [e, e.disabled]);
  controles.forEach(([e]) => { e.disabled = true; });
  formProducto.setAttribute('aria-busy', 'true');

  try {
    if (id) {
      await apiAdmin.actualizarProducto(Number(id), datos);
      toast('Producto actualizado', 'exito');
    } else {
      await apiAdmin.crearProducto(datos);
      toast('Producto creado', 'exito');
      paginaProductos = 1;
    }

    cerrarModalProducto(true);
    cargarProductos().then(() => {
      if (!modalProducto.classList.contains('abierto') && !document.querySelector('dialog[open]')) {
        (document.querySelector(`[data-editar="${Number(id)}"]`) || document.getElementById('btn-nuevo-producto')).focus();
      }
    });
    cargarResumen();
  } catch (error) {
    controles.forEach(([e, disabled]) => { e.disabled = disabled; });
    const mensaje = document.getElementById('producto-form-error');
    mensaje.textContent = [error.message, ...Object.values(error.datos?.campos || {})].join(' ');
    mensaje.classList.remove('oculto');
    const ids = { nombre: 'p-nombre', descripcion: 'p-descripcion', precio: 'p-precio',
      categoria_id: 'p-categoria', imagen: 'p-imagen', tipo: 'p-tipo', estado: 'p-estado' };
    let primero;
    Object.keys(error.datos?.campos || {}).forEach((campo) => {
      const elemento = document.getElementById(ids[campo] || '');
      elemento?.closest('.campo')?.classList.add('invalido');
      elemento?.setAttribute('aria-invalid', 'true');
      if (!primero && elemento) primero = elemento;
    });
    primero?.focus();
    toast(error.message, 'error');
  } finally {
    guardandoProducto = false;
    restaurar();
    controles.forEach(([e, disabled]) => { e.disabled = disabled; });
    formProducto.removeAttribute('aria-busy');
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
    document.dispatchEvent(new CustomEvent('qente:pedido-actualizado'));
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
