# QENTE-UI-DASHBOARD — Dashboard ejecutivo interactivo

Estado: **implementado localmente y verificado de forma técnica focalizada**.
Sin revisión visual automatizada, aceptación del propietario, commit, push ni
despliegue.

## Alcance

Rediseño exclusivo del Dashboard administrativo sobre la autoridad analítica
existente. Reportes conserva su controlador, filtros y presentación. No se
modificaron reglas comerciales, la base operativa ni los contratos de Reportes.

- Se retiró el formulario global de filtros del Dashboard.
- Cada gráfica tiene estado, rango y controles propios; modificar una no recarga
  ni altera las demás.
- Los datos provienen de ventas finalizadas/pagadas, costos históricos de
  `ventas_consumos`, compras y estados operativos reales. No se reconstruyen
  costos históricos con el CPP actual ni se simulan valores.

## Paneles

| Panel | Contenido | Controles |
|---|---|---|
| Pulso operativo | Caja, inventario y pedidos actuales | Accesos a Caja, Inventario y Pedidos |
| Ventas, costos y ganancia | Área de ventas, líneas de costo histórico y ganancia bruta | Rango, día/semana/mes/trimestre/año, comparar, leyenda |
| Producto y presentación | Precio promedio, costo unitario histórico, margen y contribución | Producto, presentación, vista, granularidad, comparar |
| Ranking comercial | Barras por unidades, ingresos, ganancia o margen | Métrica, nivel producto/presentación, rango, comparar |
| Demanda | Mapa de calor 7 días × 24 horas | Unidades/ventas, rango, comparar |
| Métodos de pago | Dona de cobros netos y devoluciones | Rango, leyenda interactiva, comparar |
| Categorías | Composición apilada de ventas y detalle | Rango, leyenda interactiva, comparar |
| Compras y costos | Importe, cantidad base y costo real por unidad base | Insumo, métrica, granularidad, comparar |
| Alertas operativas | Stock, compras, pedidos, devoluciones, mermas y caja | Acceso directo al módulo/reporte |

Cada gráfico incluye tooltips con valor y fecha, leyendas interactivas cuando
aplica, estado vacío explícito y enlace al reporte detallado correspondiente.

## Implementación

- `server/services/analitica.js`: lectura común de ventas reconocidas,
  agrupación trimestral, métricas y `consultarPanel(panel, filtros)`.
- `server/routes/reportes.js`: `GET /api/admin/reportes/dashboard/:panel` con
  lista cerrada de paneles y las mismas validaciones de fechas.
- `public/js/api.js`: `apiReportes.dashboard(panel, params, signal)`.
- `public/js/analitica/dashboard.js`: composición, controles independientes,
  gráficos SVG, mapa de calor, ranking, dona, alertas y accesibilidad básica.
- `public/css/dashboard.css`: rejilla responsive de 12 columnas, paneles de
  distinto tamaño, estados seleccionados, microanimaciones y escala global QENTE.
- `public/js/analitica.js`, `public/js/admin.js`, `public/admin.html`: montaje del
  nuevo módulo y versiones de carga. Reportes no cambia de módulo.

## Corrección del reloj demo

El generador `scripts/demo.js` solo sustituía `strftime`, `datetime` y `date` de
SQLite. Los servicios de ventas y caja usan `new Date()` de JavaScript, por lo que
`finalizado_en`, `entregado_en` y `caja_sesiones.cerrado_en` quedaban en la fecha
real de generación y las series históricas no eran coherentes.

Se amplió el reloj simulado para sustituir también `Date`/`Date.now` durante la
generación y restaurarlo al cerrar. Tras regenerar, los sellos abarcan
`2026-06-04`–`2026-12-04` UTC y la analítica reconoce ventas en los seis meses.

## Verificación ejecutada

- `node --check` sobre servicio analítico, ruta, API y módulos del Dashboard.
- Consulta directa de los ocho paneles contra `data/demo/qente-demo.db`:
  respuestas disponibles, series y métricas coherentes; comparación y trimestre
  operativos; producto/presentación inválidos responden 404.
- Servidor demo local: `GET /api/admin/reportes/dashboard/{economia,operacion}`
  respondió 200; panel inexistente 404; CSS y JS del Dashboard 200.
- Regeneración demo: conteos e integridad exigidos por el generador correctos;
  1 500 ventas distribuidas entre junio y diciembre; 183 sesiones de caja con
  cierre histórico.
- Total analítico demo: S/ 24 753.53 vendidos, S/ 7 504.21 de costo histórico y
  S/ 17 249.32 de ganancia bruta.

No se ejecutaron pruebas de UI automatizadas, suites generales, pruebas sobre la
base operativa, commits, push ni despliegues.

## Límites y pendientes

- Revisión visual manual del propietario: composición, densidad, contraste,
  tooltips, teclado, responsive y comportamiento con datos operativos reales.
- La aceptación no se infiere de la verificación técnica.
- Reportes mantiene su interfaz actual; el enlace «Ver reporte» abre la sección
  analítica correspondiente.
