# QENTE-009-A — Diseño visual del módulo Ventas

2026-12-03. **Autorizado e implementado localmente; pendiente de revisión visual/
funcional manual y aceptación del propietario.** MVP de alta fidelidad visual.
No inicia la persistencia comercial de Ventas, cobros, Caja ni consumo de stock.

## Entrega y datos reales

- Cuatro apartados internos: Punto de venta, Pedidos y despacho, Caja e Historial
  de ventas. Sidebar y sus diez módulos conservados. Sin cambios de Compras.
- POS con catálogo ~65 % y pedido ~35 %, adaptable a una columna. Tarjetas con
  imagen real lazy, espacio reservado, fallback institucional ante ausencia/error,
  nombre, precio mínimo real («Desde» si varias presentaciones), número de
  presentaciones activas, clasificación preparado/directo y acción rápida.
  Buscador remoto con debounce 300 ms, categorías activas y paginación de doce
  productos para el catálogo visual. No es una regla nueva del catálogo comercial.
- Lecturas administrativas existentes: productos activos, categorías comerciales,
  detalle de producto y presentaciones. Antes de agregar se vuelve a consultar
  producto/presentaciones: una activa permite alta directa en el borrador,
  múltiples requieren selección inline, sin modal. Se comprueba disponibilidad
  **comercial**, nunca se presenta como verificación de existencias físicas.
- Borrador por presentación: modalidad en mesa/para llevar, mesa requerida cuando
  corresponde, cantidades, precios unitarios consultados, subtotales, notas por
  línea/generales, retirada y limpieza confirmada. Cantidades enteras 1..9999 como
  límite de interacción temporal, no regla backend aprobada. Importes calculados
  en céntimos seguros únicamente para presentación, sin descuentos/impuestos
  inventados. Precio cambiado al volver a agregar se informa y actualiza desde
  consulta real. Se conserva borrador al filtrar, paginar o cambiar de apartado.
- Resumen visible/sticky cuando ancho/altura lo permiten. Ir al pedido, foco,
  carga real con skeleton, consulta ocupada sin doble incorporación, errores/
  reintentos y cancelación/invalidez de respuestas obsoletas. No retrasos artificiales.
- Cobro inline, resumen completo y total; Efectivo/Yape/Plin/Tarjeta, recibido y
  vuelto temporales para efectivo, alerta de insuficiencia, regreso sin perder
  borrador. Confirmación muestra **«Cobro no registrado»** y conserva el pedido:
  no pago, venta, ticket, notificación de éxito ni movimiento de Caja ficticios.
- Caja: estado «No disponible · sin integración», apertura, resumen del turno,
  ingresos por medio, diseño de movimiento y cierre, efectivo esperado/declarado
  y diferencia. Valores desconocidos «—», nunca caja ficticia abierta/cerrada ni
  ingresos cero asumidos. Sin saldo real, la diferencia no se inventa ni se
  calcula desde el pedido temporal. Formularios conservan datos y notifican
  explícitamente que no se registró la operación.
- Historial: estructura operativa con nueve columnas, búsqueda, fechas/medio/
  estado, Filtrar/Limpiar, contador y paginación de diez pendientes de integración.
  No endpoint de ventas cobradas disponible: no filas ficticias ni pedidos
  presentados como ventas pagadas. Detalle desplegable identificado como plantilla
  sin registro asociado; no comprobante ni reglas de estados definitivas aprobadas.

## Pedidos existentes y compatibilidad

GET `/api/admin/pedidos` alimenta tablero de Pendiente / En preparación / Listo /
Entregado, tarjetas con código real, modalidad/cliente, ítems/cantidades/notas,
tiempo transcurrido desde fecha válida y acción siguiente **de vista previa**.
Actualizar renueva datos/tiempos; cancelados/otros estados se contabilizan fuera
de esas columnas. Entregados permite consultar información existente, sin
afirmar que el importe histórico acredita un pago.

Limitación del contrato legado: no conserva presentación, mesa ni clasificación
de preparación por línea. Se señalan como no registradas, sin reconstruir historia
desde productos mutables actuales. Preparado/directo sí se diferencia en catálogo
y borrador, donde existe tipo real. No se crearon endpoints para suplir estos datos.

Se conserva la **gestión anterior de pedidos** en un desplegable interno de
Pedidos y despacho, con DOM/IDs/funciones existentes. Se identifica que sus
selectores **sí cambian estados de pedidos reales** mediante el endpoint previo;
no es una función nueva de cobro ni consumo de stock. Abrirla consulta datos;
después de un cambio exitoso, un evento actualiza el tablero nuevo.
Los botones de siguiente estado del tablero nuevo no ejecutan ese PATCH ni simulan
una transición. El acceso «Ver todos» de pedidos desde Dashboard abre despacho.
Pedidos públicos siguen bloqueados; no se modifican configuración ni backend.

## Archivos y alcance

- Nuevos `public/js/ventas.js`, `public/css/ventas.css` y este informe.
- `public/admin.html`: contenedor/app de Ventas, preservación del panel legado,
  CSS propio y versión del entrypoint.
- `public/js/admin.js`: import/carga de Ventas, destino de acceso legado y evento
  tras cambio de estado **ya existente**.
- `docs/ESTADO_PROYECTO.md`, `docs/AGENTS.md`: continuidad.

Componentes `.q-ui`, formularios/tablas/mensajes/semántica, `feedback.js`,
`ocuparBoton`, toast singleton y movimiento reducido existentes. CSS únicamente
de disposición de Ventas, sin cambios de base compartida, login o vitrina.
Sin nuevos endpoints/API wrappers, tablas, migraciones, dependencias, movimientos
financieros ni escrituras del nuevo gestor. Ningún cambio de Compras, Inventario,
costos, precios o Recetas. Sin servidor/base operativa, Railway, commits, push
o despliegues. Borrador/formularios en memoria; recargar/cerrar los pierde tras
aviso de cambios, sin localStorage. No recuperación entre sesiones.

## Comprobaciones y revisión pendiente

Solo `node --check public/js/ventas.js`, `node --check public/js/admin.js`,
revisión estática de HTML/IDs/selectores/imports, contratos existentes y
`git diff --check`. No pruebas automatizadas de interfaz, funcionales/E2E/suites,
servidor ni consultas HTTP ejecutadas durante esta implementación.
No certifica apariencia renderizada ni constituye aceptación del propietario.

Revisión manual propuesta:
1. Anchos de escritorio/tablet/móvil, proporción catálogo/pedido, imágenes válidas/
   ausentes/rotas, carga/error/reintento, categorías/búsqueda/páginas.
2. Presentación única/múltiples, tipo preparado/directo, no disponibilidad comercial
   y ausencia explícita de garantía de stock.
3. Cantidades/retirada/notas, cambio de búsqueda sin perder borrador, mesa obligatoria,
   limpieza, aviso al recargar y precios/subtotales/total.
4. Regreso desde cobro, cuatro medios, recibido/vuelto/cero/insuficiencia; confirmar
   no genera ventas ni borra pedido.
5. Tablero con pedidos reales y campos legados desconocidos; consultar/actualizar;
   herramienta anterior y cambio real de estado solo cuando el propietario lo decida.
6. Caja sin estado/saldos inventados, formularios temporales y diferencia desconocida;
   filtros/detalle del historial claramente pendientes.
7. Teclado/foco, zoom, scroll, resumen sticky, reduced-motion y toast.

Compras 008-B/C y Mejoras visuales conservan sus validaciones pendientes, sin
inferir aceptación por autorizar esta etapa. Esperar revisión del propietario;
no iniciar integración funcional de Ventas, Caja ni Reportes automáticamente.
