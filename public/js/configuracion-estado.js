// Preferencias exclusivamente demostrativas: no reflejan configuración efectiva.
export const secciones = [
  { id: 'general', titulo: 'General', icono: 'configuracion', descripcion: 'Identidad del negocio. Los datos empresariales no verificados se dejan vacíos.', campos: [
    { id: 'nombre', label: 'Nombre comercial', tipo: 'text', valor: 'Qente', requerido: true, max: 100 },
    { id: 'razon', label: 'Razón social (no informada)', tipo: 'text', valor: '', max: 150 },
    { id: 'ruc', label: 'RUC (no informado)', tipo: 'text', valor: '', max: 11 },
    { id: 'direccion', label: 'Dirección (no verificada)', tipo: 'text', valor: '', max: 200 },
    { id: 'telefono', label: 'Teléfono (no verificado)', tipo: 'tel', valor: '', max: 25 },
    { id: 'correo', label: 'Correo electrónico (no verificado)', tipo: 'email', valor: '', max: 254 },
    { id: 'moneda', label: 'Moneda', tipo: 'select', valor: 'PEN', opciones: [['PEN', 'Soles (PEN)']] },
    { id: 'zona', label: 'Zona horaria', tipo: 'select', valor: 'America/Lima', opciones: [['America/Lima', 'Perú · America/Lima']] },
  ] },
  { id: 'operaciones', titulo: 'Operaciones', icono: 'ventas', descripcion: 'Preferencias de atención, no reglas efectivas del POS.', campos: [
    { id: 'mesa', label: 'Atención en mesa', tipo: 'check', valor: true },
    { id: 'llevar', label: 'Atención para llevar', tipo: 'check', valor: true },
    { id: 'anticipado', label: 'Cobro anticipado', tipo: 'check', valor: true },
    { id: 'posterior', label: 'Cobro posterior', tipo: 'check', valor: true },
    { id: 'caja', label: 'Caja principal única', tipo: 'check', valor: true, lectura: true },
    { id: 'confirmarMesa', label: 'Recordar identificación de mesa', tipo: 'check', valor: true },
    { id: 'nota', label: 'Preferencia general de atención', tipo: 'text', valor: '', max: 300 },
  ] },
  { id: 'pagos', titulo: 'Métodos de pago', icono: 'ventas', descripcion: 'Disponibilidad demostrativa; no modifica los métodos de cobro de Ventas.', campos:
    ['Efectivo', 'Yape', 'Plin', 'Tarjeta'].map((label) => ({ id: label.toLowerCase(), label, tipo: 'check', valor: true })) },
  { id: 'inventario', titulo: 'Inventario', icono: 'inventario', descripcion: 'Solo avisos y presentación; sin cambios de existencias, unidades o valoración.', campos: [
    { id: 'bajo', label: 'Mostrar alerta de stock bajo', tipo: 'check', valor: true },
    { id: 'agotado', label: 'Mostrar artículos agotados', tipo: 'check', valor: true },
    { id: 'avisos', label: 'Avisos relacionados con existencias', tipo: 'check', valor: true },
    { id: 'unidad', label: 'Mostrar unidad base junto a cantidades', tipo: 'check', valor: true },
    { id: 'detalle', label: 'Preferencia de lectura', tipo: 'select', valor: 'compacta', opciones: [['compacta', 'Compacta'], ['detallada', 'Detallada']] },
  ] },
  { id: 'notificaciones', titulo: 'Notificaciones', icono: 'notificaciones', descripcion: 'Canales de aviso simulados; no se crean alertas operativas.', campos:
    [['stock', 'Stock bajo'], ['agotados', 'Artículos agotados'], ['compras', 'Compras pendientes'], ['pedidos', 'Pedidos pendientes'], ['caja', 'Recordatorios de caja']]
      .map(([id, label]) => ({ id, label, tipo: 'check', valor: true })) },
  { id: 'apariencia', titulo: 'Apariencia', icono: 'configuracion', descripcion: 'Vista previa local. La paleta y los estilos globales permanecen intactos.', campos: [
    { id: 'densidad', label: 'Densidad de interfaz', tipo: 'select', valor: 'compacta', opciones: [['compacta', 'Compacta'], ['comoda', 'Cómoda']] },
    { id: 'animaciones', label: 'Animaciones en esta vista previa', tipo: 'check', valor: true },
    { id: 'ayudas', label: 'Mostrar ayudas en la vista previa', tipo: 'check', valor: true },
    { id: 'identidad', label: 'Identidad institucional QENTE', tipo: 'check', valor: true, lectura: true },
  ] },
  { id: 'seguridad', titulo: 'Seguridad', icono: 'usuarios', descripcion: 'Preferencias futuras; no cambian autenticación, duración de sesiones o acceso efectivo.', campos: [
    { id: 'sesion', label: 'Recordatorio visual de sesión', tipo: 'check', valor: true },
    { id: 'criticas', label: 'Confirmación de operaciones críticas', tipo: 'check', valor: true },
    { id: 'avisos', label: 'Avisos de seguridad', tipo: 'check', valor: true },
    { id: 'acceso', label: 'Revisión de administración de acceso', tipo: 'check', valor: true },
  ] },
  { id: 'sistema', titulo: 'Sistema', icono: 'configuracion', descripcion: 'Información del código disponible; no es un diagnóstico del despliegue remoto.', campos: [] },
];
export function crearEstadoConfiguracion() {
  const guardado = Object.fromEntries(secciones.map((s) => [s.id, Object.fromEntries(s.campos.map((c) => [c.id, c.valor]))]));
  return { seccion: 'general', guardado, borrador: structuredClone(guardado), revisadas: [] };
}
export function validarConfiguracion(id, d) {
  const s = secciones.find((s) => s.id === id);
  for (const c of s.campos) {
    const v = d[c.id];
    if (c.tipo === 'check') { if (typeof v !== 'boolean') return [c.id, 'Preferencia no válida.']; continue; }
    if (typeof v !== 'string' || c.requerido && !v.trim() || c.max && v.length > c.max) return [c.id, 'Completa el campo dentro de la longitud permitida.'];
    if (c.tipo === 'select' && !c.opciones.some(([id]) => id === v)) return [c.id, 'Selecciona una opción disponible.'];
  }
  if (id === 'general') {
    if (d.ruc && !/^\d{11}$/.test(d.ruc)) return ['ruc', 'El RUC debe quedar vacío o contener 11 dígitos. No se verifica su validez empresarial.'];
    if (d.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correo)) return ['correo', 'Revisa el correo electrónico.'];
    if (d.telefono && !/^[+\d][\d ()-]{4,24}$/.test(d.telefono)) return ['telefono', 'Revisa el teléfono.'];
  }
  if (id === 'operaciones' && (!d.mesa && !d.llevar || !d.anticipado && !d.posterior)) return ['mesa', 'Conserva al menos una modalidad de atención y una opción de momento de cobro en la demostración.'];
  if (id === 'pagos' && !Object.values(d).some(Boolean)) return ['efectivo', 'Conserva al menos un método demostrativo activo.'];
  return null;
}
