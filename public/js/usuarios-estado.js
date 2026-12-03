// Dominio temporal de demostración. No representa cuentas o permisos efectivos.
export const acciones = { consultar: 'Consultar', registrar: 'Registrar', editar: 'Editar', anular: 'Anular', exportar: 'Exportar', administrar: 'Administrar' };
export const modulosPermisos = [
  ['dashboard', 'Dashboard', ['consultar']],
  ['productos', 'Productos', ['consultar', 'registrar', 'editar', 'administrar']],
  ['ventas', 'Ventas', ['consultar', 'registrar', 'editar', 'anular']],
  ['inventario', 'Inventario', ['consultar', 'registrar', 'editar', 'exportar']],
  ['proveedores', 'Proveedores', ['consultar', 'registrar', 'editar']],
  ['compras', 'Compras', ['consultar', 'registrar', 'editar', 'anular']],
  ['recetas', 'Recetas', ['consultar', 'registrar', 'editar']],
  ['usuarios', 'Usuarios y roles', ['consultar', 'registrar', 'editar', 'administrar']],
  ['reportes', 'Reportes', ['consultar', 'exportar']],
  ['configuracion', 'Configuración', ['consultar', 'editar', 'administrar']],
];
export const permisosValidos = modulosPermisos.flatMap(([id, , lista]) => lista.map((a) => `${id}:${a}`));
export function crearEstadoUsuarios() {
  return {
    pestana: 'usuarios', pagina: 1, filtros: { q: '', rol: '', estado: '' },
    usuarios: [
      { id: 'demo-u1', nombre: 'Administrador de ejemplo', usuario: 'demo.admin', correo: '', telefono: '', rol: 'demo-r1', activo: true },
      { id: 'demo-u2', nombre: 'Barista de ejemplo', usuario: 'demo.barista', correo: '', telefono: '', rol: 'demo-r2', activo: true },
      { id: 'demo-u3', nombre: 'Encargado de ejemplo', usuario: 'demo.encargado', correo: '', telefono: '', rol: 'demo-r3', activo: false },
    ],
    roles: [
      { id: 'demo-r1', nombre: 'Administrador', descripcion: 'Ejemplo de administración integral.', activo: true, permisos: [...permisosValidos] },
      { id: 'demo-r2', nombre: 'Barista', descripcion: 'Ejemplo de atención y preparación.', activo: true, permisos: ['ventas:consultar', 'ventas:registrar', 'recetas:consultar', 'inventario:consultar'] },
      { id: 'demo-r3', nombre: 'Encargado', descripcion: 'Ejemplo de supervisión de abastecimiento.', activo: true, permisos: ['ventas:consultar', 'compras:consultar', 'compras:registrar', 'inventario:consultar', 'proveedores:consultar'] },
    ],
  };
}
const clave = (v) => String(v).trim().toLowerCase();
export function validarUsuario(d, estado, id) {
  if (d.nombre.length < 2 || d.nombre.length > 100) return ['nombre', 'Indica un nombre de 2 a 100 caracteres.'];
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(d.usuario)) return ['usuario', 'Usa de 3 a 40 letras, números, puntos, guiones o guion bajo.'];
  if (estado.usuarios.some((u) => u.id !== id && clave(u.usuario) === clave(d.usuario))) return ['usuario', 'Ese usuario ya existe en la demostración.'];
  if (d.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correo)) return ['correo', 'Revisa el correo electrónico.'];
  if (d.telefono && !/^[+\d][\d ()-]{4,24}$/.test(d.telefono)) return ['telefono', 'Revisa el teléfono (de 5 a 25 caracteres).'];
  const rol = estado.roles.find((r) => r.id === d.rol);
  const anterior = estado.usuarios.find((u) => u.id === id);
  if (!rol || !rol.activo && (d.activo || anterior?.rol !== rol.id)) return ['rol', 'Selecciona un rol activo.'];
  return null;
}
export function validarRol(d, estado, id) {
  if (d.nombre.length < 2 || d.nombre.length > 60) return ['nombre', 'Indica un nombre de 2 a 60 caracteres.'];
  if (estado.roles.some((r) => r.id !== id && clave(r.nombre) === clave(d.nombre))) return ['nombre', 'Ese rol ya existe en la demostración.'];
  if (d.descripcion.length > 300) return ['descripcion', 'La descripción admite 300 caracteres.'];
  if (!d.activo && estado.usuarios.some((u) => u.rol === id && u.activo)) return ['activo', 'Desactiva o reasigna primero los usuarios activos de este rol.'];
  if (d.permisos.some((p) => !permisosValidos.includes(p))) return ['nombre', 'Permiso demostrativo no disponible.'];
  return null;
}
