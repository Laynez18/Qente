# QENTE-011-A — Base visual de Reportes

2026-12-03. **Implementado localmente; comprobación estática básica realizada.
Validación visual/funcional y aceptación pendientes del propietario.**

## Alcance

Reportes dispone de diez secciones internas: Resumen general, Ventas, Compras,
Inventario, Costos, Rentabilidad, Productos y recetas, Proveedores, Mermas y Caja.
Indicadores y bloques contemplan el contenido solicitado por sección, sin
inventar series ni completar cifras ausentes con cero.

Encabezado compacto, navegación horizontal, siete períodos, fechas personalizadas,
agrupación temporal compatible, comparación con rango anterior de igual número
de días, filtros específicos, limpiar/actualizar, tabla alternativa y exportación
pendiente. El calendario usa Perú. Los períodos se conservan al cambiar sección;
las búsquedas/estados se guardan por sección para no cruzar filtros incompatibles.
Las agrupaciones y comparaciones preparan el contrato visual: **no agregan ni
calculan series históricas todavía**. Catálogos actuales indican que no responden
a fechas históricas. Filtros sin adaptador están deshabilitados explícitamente.

Componentes q-ui: encabezados, paneles, indicadores, controles, botones, tablas,
paginación, skeletons y mensajes de validación/error/reintento. CSS exclusivo
compacto al 100 %, sin zoom, sin extensión tipográfica a otros módulos.
Gráficos SVG nativos ligeros, barras/líneas/distribución, leyendas de distribución
y tooltips nativos; sin librería nueva. Las consultas categóricas reales solo
permiten barras/distribución, no falsas tendencias de líneas.

Tabla y gráfico derivan del **mismo modelo y filas**, con selección de vista y
tipo retenidas; cambiar la vista no consulta ni cambia datos. Ordenamiento
ascendente/descendente local de la página, contador, diez registros por página
remota, subtotales monetarios conocidos identificados como parciales y región
desplazable. No se suman unidades físicas. Valores desconocidos no se completan
con cero ni se omiten silenciosamente de una distribución porcentual.
Gráficos vacíos son ejes sin datos y mensaje pendiente, no skeletons perpetuos.
Las exportaciones Excel/PDF/impresión están deshabilitadas incluso para consultas
parciales; se prepara la composición QENTE, fechas, filtros, indicadores,
tablas/totales/gráficos, no un documento definitivo.

## Fuentes inspeccionadas y reutilizadas

Todas son GET existentes, sin cambios de backend ni escrituras:

| Fuente | Aprovechamiento actual | Límite explícito |
|---|---|---|
| `/api/admin/compras` | Período, código/proveedor, estado, conteo filtrado, diez operaciones y barras de importes | Página, no total monetario del período; recepción no acredita pago |
| `/api/admin/compras/:id` | Consulta de compra por código: líneas, precios reales, recepción y valoración registrada | Solo lectura, sin duplicar formulario operativo |
| `/api/admin/inventario/insumos` | Artículos, categoría, existencias/unidad, CPP y valoración actuales; nombre/estado de stock | No saldo ni costo histórico; página, no valoración integral |
| `/api/admin/productos` | Productos/tipo, presentaciones activas y precio mínimo activo | No ventas, demanda ni margen |
| `/api/admin/proveedores` | Catálogo, estado, artículos asociados, modalidades | No adquisiciones ni calificaciones inferidas |

Costos muestra una **consulta tabular actual separada** debajo del historial
pendiente: no disfraza el CPP actual de historial. Inventario incorpora solamente
«Historial de costos», que navega a esta sección. No añade pestañas ni gráficos
a Inventario. Compras parcialmente recibidas se reconocen en las filas por las
recepciones registradas; filtro/agregado específico sigue pendiente.

## Arquitectura compartida y archivos

- `public/js/analitica/configuracion.js`: indicadores, secciones, análisis,
  columnas y agrupaciones.
- `estado.js`: filtros/rangos/comparación/contexto; sin cálculos económicos.
- `adaptadores.js`: lecturas, alcance y transformación a modelo tabular/gráfico.
- `componentes.js`: presentación, costos/importes centralizados, orden/vistas.
- `controlador.js`: render, eventos, cargas reales abortables, errores,
  navegación contextual y consulta de detalle.
- `public/js/analitica.js`: entradas de Reportes/Dashboard y limpieza al salir.
- `public/css/analitica.css`: composición y densidad exclusivas.
- `public/admin.html`, `public/js/admin.js`: hosts, carga y navegación. Se retira
  el resumen anterior que etiquetaba como ingresos importes de pedidos sin
  evidencia de cobros; Mensajes se conserva como herramienta del Dashboard.

Dashboard consume la misma configuración/estado/modelos/componentes, no duplica
fórmulas ni establece otra fuente de verdad. [Entrega 012-A](QENTE-012-A.md).
La futura API analítica deberá entregar alcance, filtros aplicados, granularidad,
series, totales completos, valores desconocidos y comparación; reemplazar
adaptadores, no rehacer vistas. No se implementó ese backend.

## Dependencias siguientes — no ejecutadas

**011-B:** Compras y recepciones/valoraciones, Inventario, movimientos y ofertas
de Proveedores ya existen como consultas operativas. Faltan agregados compartidos,
Kardex analítico, historial cronológico íntegro del CPP, comparaciones de precios,
mermas valoradas con desconocidos y vínculos de origen. No unir páginas ni
reconstruir historia por suposiciones. Conservar filtros de artículo/categoría/
movimiento; los aún no conectados están identificados.

**011-C:** Productos, presentaciones, recetas y complementos de servicio ofrecen
configuración/costos actuales; no prueban ventas realizadas. Ventas/pedidos
persistentes completos, cobros, snapshots del costo histórico, finalización,
cancelaciones/reembolsos y sesiones/movimientos de caja siguen siendo
dependencias de 009. Faltan servicios comerciales analíticos y exportación.

Semántica económica respetada: ventas reconocidas ≠ cobros efectivos;
compras registradas ≠ recepciones ≠ pagos; costo de ventas = costo histórico
correspondiente; ganancia bruta = ventas reconocidas menos ese costo; margen
bruto = ganancia bruta/ventas con base válida; inventario = valoración de
existencias; mermas = pérdidas de existencias; flujo de caja = entradas/salidas
efectivas. No utilidad neta sin gastos ni ganancias usando compras o CPP actual
retrospectivo. Rentabilidad histórica y estimada están diferenciadas.

## Verificación y límites

Solo sintaxis JS, integridad estática de referencias/importaciones/estructura y
`git diff --check`; sin interfaz automatizada, suites generales, servidor ni DB.
Resultado: siete archivos JS con sintaxis correcta, 26 importaciones locales
existentes, IDs HTML únicos/hosts presentes y llaves CSS equilibradas.
Diff de backend, API y módulos operativos JS sin cambios; Inventario solo añade
el acceso contextual en HTML y su navegación en el coordinador administrativo.
No se ejecutaron consultas operativas para validar cifras reales: adaptación
inspeccionada estáticamente; conexión y resultados se validan manualmente.
Sin backend/tablas/migraciones, reglas económicas, autenticación/permisos,
vitrina, cambios funcionales a módulos operativos, commits/push/despliegues.
Git limpio al comenzar esta intervención.

Validación manual: navegación y retención de filtros, fechas, búsqueda/paginación,
orden/vista compartida, lectura de costos pequeños/desconocidos/cero, detalle,
errores/reintento, teclado/foco, 100 % de zoom, móvil, movimiento reducido,
acceso desde Inventario y ausencia de interferencias operativas.
