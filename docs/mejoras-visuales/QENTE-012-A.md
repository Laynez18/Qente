# QENTE-012-A — Base visual del Dashboard

2026-12-03. **Implementado localmente; revisión manual y aceptación pendientes.**

## Resultado

Visión ejecutiva compacta con período/fechas, comparación equivalente preparada,
actualización y acceso a Reportes. Ocho indicadores: ventas, cobros, ganancia
bruta, margen bruto, compras, valor del inventario, ticket promedio y pedidos
actuales. Sin fuente analítica válida muestran «No disponible», nunca ingresos
inferidos de pedidos ni caja ficticia.

Estructuras para evolución ventas/costo de ventas/ganancia bruta, compras/flujo
de caja, demanda y contribución de productos, categorías, horarios y medios de
pago. Cada bloque ofrece tabla alternativa del mismo modelo; sin fuente hay
mensaje pendiente, no puntos ilustrativos ni skeleton permanente. Cambios
porcentuales soportan sentido económico favorable explícito, no color verde
automático al aumentar. Las series múltiples y comparaciones reales se conectarán
en 012-B; no están calculadas en A.

Situación operativa separada del período histórico:

- Stock bajo/agotado y distribución suficiente/bajo/agotado desde
  `GET /api/admin/inventario/resumen`.
- Alertas del **mismo endpoint** operativo, con límite de diez declarado.
- Compras pendientes desde `GET /api/admin/compras/resumen`.
- Recepciones pendientes, pedidos por entregar/cobrar, caja y mermas recientes:
  no disponibles, sin inferencias ni datos demostrativos.

La distribución actual del stock tiene barras/distribución y tabla del mismo
modelo; se cuentan artículos activos, no cantidades de unidades incompatibles.
Errores parciales se muestran sin convertir fuentes fallidas a cero.

Accesos contextuales a POS, Pedidos actuales, Inventario, Compras y reportes de
ventas, costos, mermas/rentabilidad. Reportes recibe el período y las fechas del
Dashboard; los accesos operativos conservan navegación existente y seleccionan
apartado cuando está soportado, sin alterar filtros/reglas de otros módulos.
No hay formularios operativos duplicados. Mensajes continúa como herramienta.

## Reutilización, archivos y continuidad

Misma base `public/js/analitica/`, entrada `public/js/analitica.js`,
`public/css/analitica.css` y hosts/navegación en `public/admin.html` y
`public/js/admin.js`. q-ui y formateadores existentes; SVG sin dependencias.
Detalle de componentes, contratos/fuentes, semántica económica y comprobaciones:
[QENTE-011-A](QENTE-011-A.md), sin duplicar el informe.

**012-B no ejecutado:** integrar resúmenes de los servicios compartidos de
011-B/011-C, indicadores económicos, comparación previa, series múltiples,
alertas reales de recepciones/ventas/caja y navegación con filtros más precisos.
No crear cálculo paralelo o segunda fuente de alertas. Los ocho indicadores
económicos requieren alcance de período confirmado y costo histórico donde
corresponda; no se completan con catálogos actuales.

Solo comprobaciones estáticas básicas; sin UI automatizada ni consultas a base
operativa. Pendientes manuales: escala/legibilidad, distribución adaptable,
lecturas y errores parciales, vista tabla/gráfico, teclado/foco, contexto de
Reportes y accesos a módulos operativos. Sin backend, DB, publicación ni
aceptación declarada.
