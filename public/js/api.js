/**
 * Qente — Capa de comunicación con el servidor.
 * Centraliza todas las llamadas HTTP para no repetir fetch en cada vista.
 */

const API_BASE = '/api';

async function peticion(ruta, opciones = {}) {
  const { headers = {}, ...resto } = opciones;

  const config = {
    ...resto,
    // Se fusionan los headers en vez de sobrescribirlos: el Content-Type
    // debe sobrevivir siempre, de lo contrario express.json() no parsea el cuerpo.
    headers: { 'Content-Type': 'application/json', ...headers },
  };

  if (config.body && typeof config.body !== 'string') {
    config.body = JSON.stringify(config.body);
  }

  const respuesta = await fetch(`${API_BASE}${ruta}`, config);

  let datos = null;
  const tipo = respuesta.headers.get('content-type') || '';

  if (tipo.includes('application/json')) {
    datos = await respuesta.json();
  }

  if (!respuesta.ok) {
    const error = new Error(datos?.error || `Error ${respuesta.status}`);
    error.status = respuesta.status;
    error.datos = datos;
    throw error;
  }

  if (config.method && config.method !== 'GET' && !ruta.startsWith('/admin/notificaciones'))
    document.dispatchEvent(new CustomEvent('qente:operacion-confirmada'));
  return datos;
}

// ------------------------------------------------------------- Productos ---
export const apiProductos = {
  listar: (params = {}) => {
    const query = new URLSearchParams();
    for (const [clave, valor] of Object.entries(params)) {
      if (valor !== undefined && valor !== null && valor !== '') {
        query.set(clave, valor);
      }
    }
    const qs = query.toString();
    return peticion(`/productos${qs ? `?${qs}` : ''}`);
  },

  categorias: () => peticion('/productos/categorias'),
  obtener: (id) => peticion(`/productos/${id}`),
};

// --------------------------------------------------------------- Pedidos ---
export const apiPedidos = {
  crear: (datos) => peticion('/pedidos', { method: 'POST', body: datos }),
  obtener: (id) => peticion(`/pedidos/${id}`),
};

// -------------------------------------------------------------- Mensajes ---
export const apiMensajes = {
  enviar: (datos) => peticion('/mensajes', { method: 'POST', body: datos }),
};

// ----------------------------------------------------------------- Admin ---
export const apiVentas = {
  listar: (params, signal) => peticion(`/admin/ventas?${new URLSearchParams(params)}`, { signal }),
  resumen: (signal) => peticion('/admin/ventas/resumen', { signal }),
  obtener: (id) => peticion(`/admin/ventas/${id}`),
  calcular: (datos, signal) => peticion('/admin/ventas/calcular', { method: 'POST', body: datos, signal }),
  registrar: (datos) => peticion('/admin/ventas', { method: 'POST', body: datos }),
  entregar: (id, datos) => peticion(`/admin/ventas/${id}/entregar`, { method: 'POST', body: datos }),
  emitir: (id) => peticion(`/admin/ventas/${id}/comprobante/emitir`, { method: 'POST', body: {} }),
};
export const apiReportes = {
  consultar: (seccion,params,signal) => peticion(`/admin/reportes/${seccion}?${new URLSearchParams(params)}`,{signal}),
  dashboard: (panel,params,signal) => peticion(`/admin/reportes/dashboard/${panel}?${new URLSearchParams(params)}`,{signal}),
};
export const apiCaja = {
  activa: () => peticion('/admin/caja/activa'),
  sesiones: (pagina = 1) => peticion(`/admin/caja/sesiones?pagina=${pagina}`),
  detalle: (id) => peticion(`/admin/caja/sesiones/${id}`),
  abrir: (datos) => peticion('/admin/caja/abrir', { method: 'POST', body: datos }),
  manual: (id, datos) => peticion(`/admin/caja/sesiones/${id}/movimientos`, { method: 'POST', body: datos }),
  cerrar: (id, datos) => peticion(`/admin/caja/sesiones/${id}/cerrar`, { method: 'POST', body: datos }),
  registrarCobrar: (datos) => peticion('/admin/caja/registrar-cobrar', { method: 'POST', body: datos }),
  cobrar: (id, datos) => peticion(`/admin/caja/pedidos/${id}/cobrar`, { method: 'POST', body: datos }),
  cancelar: (id, datos) => peticion(`/admin/caja/pedidos/${id}/cancelar`, { method: 'POST', body: datos }),
  devolver: (id, datos) => peticion(`/admin/caja/pedidos/${id}/devolver`, { method: 'POST', body: datos }),
};
export const apiCompras = {
  calcularAdquisicion: (datos, signal) => peticion('/admin/compras/adquisiciones/calcular', { method: 'POST', body: datos, signal }),
  guardarAdquisicion: (datos) => peticion('/admin/compras/adquisiciones', { method: 'POST', body: datos }),
  listar: (params, signal) => peticion(`/admin/compras?${new URLSearchParams(params)}`, { signal }),
  resumen: (signal) => peticion('/admin/compras/resumen', { signal }),
  obtener: (id, signal) => peticion(`/admin/compras/${id}`, { signal }),
  calcular: (datos, signal) => peticion('/admin/compras/calcular', { method: 'POST', body: datos, signal }),
  recepcion: (id, signal) => peticion(`/admin/compras/${id}/recepcion`, { signal }),
  guardar: (id, datos) => peticion(`/admin/compras${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: datos }),
  recibir: (id, datos) => peticion(`/admin/compras/${id}/recibir`, { method: 'POST', body: datos }),
  cancelar: (id, datos) => peticion(`/admin/compras/${id}/cancelar`, { method: 'POST', body: datos }),
  comprobante: (id, referencia) => peticion(`/admin/compras/${id}/comprobante`, { method: 'PATCH', body: { referencia } }),
  adjuntar: async (id, archivo) => {
    const r = await fetch(`${API_BASE}/admin/compras/${id}/adjuntos`, { method: 'POST',
      headers: { 'Content-Type': archivo.type || 'application/octet-stream', 'X-Archivo-Nombre': encodeURIComponent(archivo.name) },
      body: archivo });
    const d = await r.json();
    if (!r.ok) throw Object.assign(new Error(d.error || 'No se pudo adjuntar el comprobante.'), { status: r.status });
    return d;
  },
};
export const apiProveedores = {
  listar: (params, signal) => peticion(`/admin/proveedores?${new URLSearchParams(params)}`, { signal }),
  resumen: (signal) => peticion('/admin/proveedores/resumen', { signal }),
  catalogos: (signal) => peticion('/admin/proveedores/catalogos', { signal }),
  obtener: (id, signal) => peticion(`/admin/proveedores/${id}`, { signal }),
  guardar: (id, datos) => peticion(`/admin/proveedores${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: datos }),
  estado: (id, datos) => peticion(`/admin/proveedores/${id}/estado`, { method: 'PATCH', body: datos }),
  ofertas: (params, signal) => peticion(`/admin/proveedores/ofertas?${new URLSearchParams(params)}`, { signal }),
  ofertasDisponibles: (params, signal) => peticion(`/admin/proveedores/ofertas/disponibles?${new URLSearchParams(params)}`, { signal }),
  oferta: (id, signal) => peticion(`/admin/proveedores/ofertas/${id}`, { signal }),
  guardarOferta: (id, datos) => peticion(`/admin/proveedores/ofertas${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: datos }),
  estadoOferta: (id, datos) => peticion(`/admin/proveedores/ofertas/${id}/estado`, { method: 'PATCH', body: datos }),
  calcular: (datos, signal) => peticion('/admin/proveedores/ofertas/calcular', { method: 'POST', body: datos, signal }),
  articulos: (params, signal) => peticion(`/admin/proveedores/articulos?${new URLSearchParams(params)}`, { signal }),
};

export const apiComplementos = {
  catalogos: (signal) => peticion('/admin/recetas/complementos/catalogos', { signal }),
  articulos: (params, signal) => peticion(`/admin/recetas/complementos/articulos?${new URLSearchParams(params)}`, { signal }),
  listar: (params, signal) => peticion(`/admin/recetas/complementos?${new URLSearchParams(params)}`, { signal }),
  obtener: (id, signal) => peticion(`/admin/recetas/complementos/${id}`, { signal }),
  guardar: (id, datos) => peticion(`/admin/recetas/complementos${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: datos }),
  estado: (id, datos) => peticion(`/admin/recetas/complementos/${id}/estado`, { method: 'PATCH', body: datos }),
  calcular: (datos, signal) => peticion('/admin/recetas/complementos/calcular', { method: 'POST', body: datos, signal }),
};
export const apiRecetas = {
  listar: (params, signal) => peticion(`/admin/recetas?${new URLSearchParams(params)}`, { signal }),
  resumen: () => peticion('/admin/recetas/resumen'),
  catalogos: () => peticion('/admin/recetas/catalogos'),
  articulos: (params, signal) => peticion(`/admin/recetas/articulos?${new URLSearchParams(params)}`, { signal }),
  obtener: (id) => peticion(`/admin/recetas/presentaciones/${id}`),
  calcular: (id, datos) => peticion(`/admin/recetas/presentaciones/${id}/calcular`, { method: 'POST', body: datos }),
  copiar: (id, origen_id) => peticion(`/admin/recetas/presentaciones/${id}/copiar`, { method: 'POST', body: { origen_id } }),
  guardar: (id, datos) => peticion(`/admin/recetas/presentaciones/${id}`, { method: 'PUT', body: datos }),
  estado: (id, revision_id, estado) => peticion(`/admin/recetas/presentaciones/${id}/estado`, { method: 'PATCH', body: { revision_id, estado } }),
};
export const apiPresentaciones = {
  listar: (productoId, signal) => peticion(`/admin/productos/${productoId}/presentaciones`, { signal }),
  crear: (productoId, datos) => peticion(`/admin/productos/${productoId}/presentaciones`, { method: 'POST', body: datos }),
  editar: (productoId, id, datos) => peticion(`/admin/productos/${productoId}/presentaciones/${id}`, { method: 'PUT', body: datos }),
  estado: (productoId, id, estado) => peticion(`/admin/productos/${productoId}/presentaciones/${id}/estado`, { method: 'PATCH', body: { estado } }),
  predeterminada: (productoId, id) => peticion(`/admin/productos/${productoId}/presentaciones/${id}/predeterminada`, { method: 'PATCH', body: {} }),
};

export function apiCategorias(ambito) {
  const rutas = { productos: '/admin/categorias-productos', inventario: '/admin/inventario/categorias' };
  const ruta = rutas[ambito];
  if (!ruta) throw new Error('Ámbito de categorías inválido.');
  return {
    listar: () => peticion(ruta),
    crear: (nombre) => peticion(ruta, { method: 'POST', body: { nombre } }),
    editar: (id, nombre) => peticion(`${ruta}/${id}`, { method: 'PUT', body: { nombre } }),
    estado: (id, estado) => peticion(`${ruta}/${id}/estado`, { method: 'PATCH', body: { estado } }),
  };
}

export const apiInventario = {
  catalogos: () => peticion('/admin/inventario/catalogos'),
  resumen: (signal) => peticion('/admin/inventario/resumen', { signal }),
  listar: (params, signal) => peticion(`/admin/inventario/insumos?${new URLSearchParams(params)}`, { signal }),
  obtener: (id) => peticion(`/admin/inventario/insumos/${id}`),
  crear: (datos) => peticion('/admin/inventario/insumos', { method: 'POST', body: datos }),
  editar: (id, datos) => peticion(`/admin/inventario/insumos/${id}`, { method: 'PUT', body: datos }),
  desactivar: (id) => peticion(`/admin/inventario/insumos/${id}/desactivar`, { method: 'PATCH', body: {} }),
  reactivar: (id) => peticion(`/admin/inventario/insumos/${id}/reactivar`, { method: 'PATCH', body: {} }),
  selector: (historial = false) => peticion(`/admin/inventario/selector${historial ? '?ambito=historial' : ''}`),
  movimientos: (params) => peticion(`/admin/inventario/movimientos?${new URLSearchParams(params)}`),
  registrarMovimiento: (datos) => peticion('/admin/inventario/movimientos', { method: 'POST', body: datos }),
};

export const apiAuth = {
  login: (usuario, password) => peticion('/auth/login', {
    method: 'POST', body: { usuario, password },
  }),
  sesion: () => peticion('/auth/sesion'),
  logout: () => peticion('/auth/logout', { method: 'POST' }),
};

function tokenAdmin() {
  return localStorage.getItem('qente_token') || '';
}

export const apiAdmin = {
  listarProductos: (params, signal) => peticion(`/admin/productos?${new URLSearchParams(params)}`, { signal }),
  resumenProductos: (signal) => peticion('/admin/productos/resumen', { signal }),
  obtenerProducto: (id) => peticion(`/admin/productos/${id}`),
  estadoProducto: (id, estado) => peticion(`/admin/productos/${id}/estado`, { method: 'PATCH', body: { estado } }),
  resumen: () => peticion('/admin/resumen', { headers: { Authorization: `Bearer ${tokenAdmin()}` } }),

  pedidos: () => peticion('/admin/pedidos', { headers: { Authorization: `Bearer ${tokenAdmin()}` } }),

  cambiarEstado: (id, estado) =>
    peticion(`/pedidos/${id}/estado`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenAdmin()}` },
      body: { estado },
    }),

  mensajes: () => peticion('/admin/mensajes', { headers: { Authorization: `Bearer ${tokenAdmin()}` } }),

  borrarMensaje: (id) =>
    peticion(`/admin/mensajes/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenAdmin()}` },
    }),

  crearProducto: (datos) =>
    peticion('/admin/productos', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenAdmin()}` },
      body: datos,
    }),

  actualizarProducto: (id, datos) =>
    peticion(`/admin/productos/${id}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokenAdmin()}` },
      body: datos,
    }),

  borrarProducto: (id) =>
    peticion(`/admin/productos/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenAdmin()}` },
    }),
};
