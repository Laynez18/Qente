// Definición compartida; las etiquetas no implican que exista una fuente integrada.
const definir = (titulo, indicadores, analisis, columnas, agrupaciones = ['dia', 'semana', 'mes', 'ano']) =>
  ({ titulo, indicadores: indicadores.split('|'), analisis: analisis.split('|'), columnas: columnas.split('|'), agrupaciones });
export const reportes = {
  resumen: definir('Resumen general', 'Ventas|Cobros|Compras|Costo de ventas|Ganancia bruta|Margen bruto|Valor del inventario|Mermas',
    'Evolución económica|Comparaciones temporales|Distribución económica', 'Período|Ventas|Cobros|Compras|Costo de ventas|Ganancia bruta'),
  ventas: definir('Ventas', 'Importe de ventas|Ventas finalizadas|Ticket promedio|Unidades vendidas|Pendientes de cobro|Pedidos cancelados',
    'Evolución de ventas|Ventas por categoría|Ventas por producto|Ventas por presentación|Ventas por modalidad|Ventas por horario|Métodos de pago',
    'Código|Fecha y hora|Modalidad|Productos|Importe|Pago|Estado', ['hora', 'dia', 'semana', 'mes', 'ano']),
  compras: definir('Compras', 'Importe adquirido|Compras registradas|Pendientes|Recibidas|Parcialmente recibidas|Canceladas',
    'Adquisiciones — página consultada|Evolución de adquisiciones|Compras por proveedor|Compras por artículo|Compras por categoría|Compras por modalidad|Precios reales|Comparación temporal',
    'Código|Proveedor|Fecha|Importe|Estado|Líneas recibidas'),
  inventario: definir('Inventario', 'Total de artículos|Artículos activos|Artículos inactivos|Disponibles|Stock bajo|Agotados|Valor de existencias',
    'Valor conocido — página consultada|Distribución por categoría|Entradas y salidas|Ajustes|Consumo comercial|Movimientos|Kardex detallado',
    'Artículo|Categoría|Existencias|Unidad base|Costo promedio unitario|Valor de existencias', []),
  costos: definir('Historial de costos', 'Costo promedio unitario actual|Costo promedio anterior|Variación absoluta|Variación porcentual|Precio real de adquisición',
    'Evolución del costo promedio|Comparación de precios por proveedor|Costos actuales — consulta tabular',
    'Fecha|Artículo|Operación de origen|Proveedor|Cantidad adquirida|Costo de adquisición|Costo promedio anterior|Costo promedio resultante|Variación'),
  rentabilidad: definir('Rentabilidad', 'Ventas reconocidas|Costo histórico de ventas|Ganancia bruta histórica|Margen bruto histórico',
    'Evolución de márgenes|Rentabilidad por producto|Rentabilidad por presentación|Rentabilidad por categoría|Mayor contribución económica|Márgenes bajos o negativos',
    'Producto|Presentación|Ventas|Costo histórico|Ganancia bruta|Margen bruto|Base de valoración'),
  productos: definir('Productos y recetas', 'Productos activos|Presentaciones comerciales|Recetas configuradas|Composiciones pendientes|Costo de preparación estimado|Costo de complementos estimado',
    'Precio mínimo activo — página consultada|Productos más vendidos|Productos menos vendidos|Distribución por categoría|Preparados y venta directa|Márgenes estimados|Artículos utilizados',
    'Producto|Tipo|Presentaciones activas|Precio mínimo activo|Disponibilidad', []),
  proveedores: definir('Proveedores', 'Proveedores registrados|Proveedores activos|Con compras en el período|Importe adquirido|Operaciones|Artículos abastecidos',
    'Artículos asociados — página consultada|Participación en adquisiciones|Precios reales por proveedor|Referencial frente a real|Tiempos de abastecimiento',
    'Proveedor|Estado|Artículos asociados|Modalidades', []),
  mermas: definir('Mermas', 'Operaciones de merma|Pérdidas conocidas|Operaciones con costo desconocido',
    'Evolución de pérdidas|Mermas por artículo|Mermas por categoría|Mermas por motivo|Mayores pérdidas económicas',
    'Fecha|Artículo|Cantidad|Unidad|Motivo|Costo unitario aplicado|Pérdida conocida'),
  caja: definir('Caja', 'Ingresos efectivos|Egresos efectivos|Saldo esperado|Aperturas|Cierres|Diferencias de caja',
    'Evolución de cobros|Efectivo físico y pagos digitales|Métodos de pago|Historial de movimientos|Historial de sesiones',
    'Fecha|Sesión|Tipo|Medio|Importe|Responsable|Diferencia', ['hora', 'dia', 'semana', 'mes']),
};
export const dashboard = {
  titulo: 'Dashboard', agrupaciones: ['dia', 'semana', 'mes'],
  indicadores: ['Ventas', 'Cobros', 'Costo histórico de ventas', 'Ganancia bruta', 'Margen bruto', 'Compras', 'Valor del inventario', 'Ticket promedio', 'Pedidos actuales','Pedidos por cobrar','Pedidos por entregar','Mermas','Estado de caja'],
  analisis: ['Evolución económica: ventas / costo de ventas / ganancia bruta', 'Compras y flujo de caja', 'Productos más vendidos', 'Mayor contribución económica', 'Ventas por categoría', 'Horarios de mayor demanda', 'Métodos de pago'],
  columnas: ['Período', 'Ventas', 'Costo de ventas', 'Ganancia bruta'],
};
export const periodos = [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['semana', 'Esta semana'], ['mes', 'Este mes'], ['mes_anterior', 'Mes anterior'], ['ano', 'Este año'], ['personalizado', 'Rango personalizado']];
export const nombresGrupo = { hora: 'Por hora', dia: 'Por día', semana: 'Por semana', mes: 'Por mes', ano: 'Por año' };
export const advertencias = {
  resumen: 'Ventas, cobros y adquisiciones son conceptos distintos. Comparaciones económicas pendientes de fuentes analíticas compartidas.',
  rentabilidad: 'Histórica y estimada no son equivalentes. No se calcula utilidad neta ni ganancias restando compras a ventas; se requiere costo histórico aplicado.',
  costos: 'Los costos actuales no reconstruyen su historia. No se recalculan retrospectivamente ganancias usando el promedio vigente.',
  mermas: 'Cantidades físicas y pérdidas monetarias se separan. Costo desconocido no equivale a pérdida cero.',
  caja: 'Efectivo físico y pagos digitales se distinguen. Sin fuente de Caja no se afirma apertura, saldo ni movimientos.',
  compras: 'Adquisiciones registradas, recepciones físicas y pagos se distinguen. El importe no acredita pago.',
};
