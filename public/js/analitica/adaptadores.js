import { apiCompras, apiInventario, apiProveedores, apiAdmin } from '../api.js?v=qente-009-fix-02';
const n = (v) => Number.isFinite(v) ? v : null;
const c = (key, label, tipo = 'texto') => ({ key, label, tipo });
const base = (d, titulo, columnas, filas, etiqueta, valor) => ({ titulo, columnas, filas, total: d.total,
  pagina: d.pagina, paginas: d.paginas, etiqueta, valor, remoto: true,
  alcance: 'Página consultada: el gráfico y la tabla usan los mismos registros. No son totales agregados del reporte.' });
export async function consultarReporte(s, signal) {
  const f = s.filtros[s.seccion] || {}, params = { pagina: s.pagina };
  if (f.q) params.q = f.q;
  const salida = { metricas: {}, principal: null, actuales: null, fuente: 'Integración analítica pendiente.' };
  if (s.seccion === 'compras') {
    const d = await apiCompras.listar({ ...params, desde: s.desde, hasta: s.hasta, ...(f.estado ? { estado: f.estado } : {}) }, signal);
    salida.metricas['Compras registradas'] = { valor: d.total, alcance: 'Todo el resultado filtrado · fecha comercial de compra' };
    salida.principal = base(d, 'Adquisiciones — página consultada', [c('codigo', 'Código'), c('proveedor', 'Proveedor'), c('fecha', 'Fecha'), c('importe', 'Importe', 'moneda'), c('estado', 'Estado'), c('progreso', 'Líneas recibidas')],
      d.datos.map((r) => ({ codigo: r.codigo, proveedor: r.proveedor_nombre, fecha: r.fecha, importe: n(r.total_centimos / 100),
        estado: r.estado === 'pendiente' && r.recibidas > 0 ? 'Parcialmente recibida' : ({ pendiente: 'Pendiente', recibida: 'Recibido', cancelada: 'Cancelada' })[r.estado], progreso: `${r.recibidas} / ${r.lineas}`, compra_id: r.id })), 'codigo', 'importe');
    salida.fuente = 'GET Compras · listado existente por período y filtros. Importes de la página, sin inferir pagos.';
  } else if (['inventario', 'costos'].includes(s.seccion)) {
    const d = await apiInventario.listar({ ...params, ...(f.estado ? { estado_stock: f.estado } : {}) }, signal);
    const filas = d.datos.map((r) => ({ articulo: r.nombre, categoria: r.categoria, cantidad: r.stock_actual,
      unidad: r.unidad_abreviatura, costo: r.costo_unitario, valor: r.valor_existencias, estado: r.estado_stock }));
    const actual = base(d, s.seccion === 'costos' ? 'Costo promedio unitario actual · no es historial' : 'Valor conocido — página consultada',
      [c('articulo', 'Artículo'), c('categoria', 'Categoría'), c('cantidad', 'Existencias', 'numero'), c('unidad', 'Unidad base'), c('costo', 'Costo promedio unitario', 'costo'), c('valor', 'Valor de existencias', 'moneda')], filas, 'articulo', 'valor');
    actual.alcance += ' Existencias actuales; las fechas no reconstruyen saldos ni costos anteriores. No se suman cantidades físicas.';
    if (s.seccion === 'costos') salida.actuales = { ...actual, soloTabla: true }; else salida.principal = actual;
    salida.fuente = 'GET Inventario · consulta actual por nombre/estado. No aplica período histórico.';
  } else if (s.seccion === 'proveedores') {
    const d = await apiProveedores.listar({ ...params, ...(f.estado ? { estado: f.estado } : {}) }, signal);
    salida.metricas['Proveedores registrados'] = { valor: d.total, alcance: 'Resultado del catálogo actual filtrado, no proveedores con compras en el período' };
    salida.principal = base(d, 'Artículos asociados — página consultada', [c('nombre', 'Proveedor'), c('estado', 'Estado'), c('articulos', 'Artículos asociados', 'numero'), c('modalidades', 'Modalidades')],
      d.datos.map((r) => ({ nombre: r.nombre, estado: r.estado ? 'Activo' : 'Inactivo', articulos: r.articulos_asociados, modalidades: r.modalidades.join(', ') })), 'nombre', 'articulos');
    salida.fuente = 'GET Proveedores · catálogo actual, no adquisiciones históricas ni calificaciones.';
  } else if (s.seccion === 'productos') {
    const d = await apiAdmin.listarProductos(params, signal);
    salida.principal = base(d, 'Precio mínimo activo — página consultada', [c('nombre', 'Producto'), c('tipo', 'Tipo'), c('presentaciones', 'Presentaciones activas', 'numero'), c('precio', 'Precio mínimo activo', 'moneda'), c('disponibilidad', 'Disponibilidad comercial')],
      d.datos.map((r) => ({ nombre: r.nombre, tipo: r.tipo || 'No clasificado', presentaciones: r.presentaciones_activas,
        precio: r.minimo_centimos === null ? null : r.minimo_centimos / 100, disponibilidad: r.disponible ? 'Disponible' : 'No disponible' })), 'nombre', 'precio');
    salida.fuente = 'GET Productos · precios comerciales actuales, no demanda, ventas ni rentabilidad histórica.';
  }
  return salida;
}
export async function consultarDashboard(signal) {
  const resultados = await Promise.allSettled([apiInventario.resumen(signal), apiCompras.resumen(signal)]);
  const inv = resultados[0].status === 'fulfilled' ? resultados[0].value : null;
  const compras = resultados[1].status === 'fulfilled' ? resultados[1].value : null;
  return { metricas: {}, fuente: 'Resumen operativo actual de Inventario y Compras. No está filtrado por período histórico.',
    errores: resultados.filter((r) => r.status === 'rejected').map((r) => r.reason.message),
    operacion: [
      ['Artículos con stock bajo', n(inv?.indicadores.stock_bajo), 'inventario'],
      ['Artículos agotados', n(inv?.indicadores.sin_stock), 'inventario'],
      ['Compras pendientes', n(compras?.pendientes), 'compras'],
      ['Líneas por recibir', null, 'compras'], ['Pedidos por entregar', null, 'ventas'],
      ['Pedidos por cobrar', null, 'ventas'], ['Estado de caja', null, 'ventas'], ['Mermas recientes', null, 'mermas'],
    ],
    alertas: inv?.alertas ?? null,
    stock: inv ? { titulo: 'Estado operativo del inventario actual', columnas: [c('estado', 'Estado'), c('articulos', 'Artículos activos', 'numero')],
      filas: [['Suficiente', inv.indicadores.en_stock], ['Bajo', inv.indicadores.stock_bajo], ['Agotado', inv.indicadores.sin_stock]].map(([estado, articulos]) => ({ estado, articulos })),
      total: 3, pagina: 1, paginas: 1, remoto: false, etiqueta: 'estado', valor: 'articulos',
      alcance: 'Misma definición y fuente de alertas de Inventario · solo estado actual, sin sumar cantidades de unidades diferentes.' } : null,
  };
}
export const filtrosEstado = {
  compras: [['pendiente', 'Pendientes'], ['recibida', 'Recibidas'], ['cancelada', 'Canceladas']],
  inventario: [['en_stock', 'Stock suficiente'], ['stock_bajo', 'Stock bajo'], ['sin_stock', 'Agotados']],
  costos: [['en_stock', 'Stock suficiente'], ['stock_bajo', 'Stock bajo'], ['sin_stock', 'Agotados']],
  proveedores: [['activos', 'Activos'], ['inactivos', 'Inactivos']],
};
