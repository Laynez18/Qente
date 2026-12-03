# QENTE-009-A-FIX-01 — Consolidación visual de Ventas

2026-12-03. **Autorizado e implementado localmente; validación manual y aceptación
pendientes.** Evolución de 009-A; no implica aceptación integral de Compras.

## Entrega

- POS independiente en `dialog` casi de pantalla completa, con encabezado compacto,
  categorías verticales (Todos y categorías comerciales reales), catálogo de
  tarjetas/imágenes/precios reales y pedido a la derecha. Scroll independiente
  en escritorio; distribución adaptable y controles horizontales de cantidad.
  Total/acciones fuera del scroll del contenido del pedido.
- Selección inline amplia dentro del POS: nombre/imagen si disponible,
  presentaciones activas/precio real, cantidad horizontal y subtotal antes de
  **Agregar al pedido**. Se conserva la consulta de precios/disponibilidad comercial,
  sin afirmar existencia física ni modificar catálogo. Ahora también la presentación
  única permite elegir cantidad antes de incorporar.
- Pedido conserva productos/presentaciones/cantidades/notas/modalidad/mesa en
  memoria al buscar, paginar, cambiar categoría y cerrar/reabrir el POS.
  Volver a Ventas/Escape conserva; Descartar y recargar advierten ante cambios.
  Sin localStorage ni recuperación entre sesiones.
- **Registrar y cobrar** abre revisión de cobro existente; **Registrar pedido**
  indica integración pendiente conservando el mismo borrador. Ninguna registra
  venta, pedido persistente, pago, consumo o reserva. Confirmar cobro mantiene
  «Cobro no registrado». El futuro modelo admite cobro antes/después de entregar.
- Despacho: tres columnas Pendiente/Entregado/Cancelado, con código, fecha/hora,
  modalidad/mesa disponible, productos/presentaciones/cantidades, notas, importe,
  estado de pedido y pago independiente. Campos ausentes se identifican como no
  registrados. Acciones de entrega/cobro/cancelación explícitamente pendientes;
  solo Consultar muestra datos reales, sin ejecutar PATCH.
- Compatibilidad: estados históricos `preparando`/`listo` aparecen como
  **pendientes de entrega**, con nota de conservación; no se reescriben ni
  eliminan. Otros estados desconocidos se contabilizan fuera del tablero.
  El panel legado y sus handlers/backend se conservan ocultos en DOM/código,
  sin mostrar sus selectores de etapas en la nueva operación.
- Caja principal única: estado no disponible, fondo inicial, ingresos/egresos,
  efectivo esperado/declarado/diferencia, medios, movimientos y formularios
  temporales de apertura/cierre. Sin asumir fondo cero, saldos ni sesiones.
- Historial conservado con diez columnas operativas: código, fecha/hora,
  modalidad/mesa, productos/cantidades, importe, método, estado de pedido,
  estado de pago, responsable y consulta. Búsqueda/filtros/limpieza, contador y
  paginación diseñados pero sin consulta de ventas persistentes disponible:
  no se muestran registros ficticios ni se atribuyen pagos a pedidos antiguos.

## Reglas y limitaciones

REGLAS_NEGOCIO §9.4 registra decisiones aprobadas de estados/pagos, caja única,
complementos obligatorios por producto y escenario de merma vinculada a pedido.
Perfiles en Recetas y cantidades preliminares (dos sobres de cada endulzante/
bebida, un sorbete/bebida fría) son **propuestas**, no valores implementados.
Apertura semiautomática, momento de consumo/reserva, cancelaciones/devoluciones,
sesiones/cierres e integración de mermas/snapshots siguen pendientes de definición.
Nada se configura en Recetas/Inventario ni se descuenta/cobra automáticamente.

## Archivos y comprobaciones

- `public/js/ventas.js`, `public/css/ventas.css`: diseño/interacción de Ventas.
- `public/js/admin.js`, `public/admin.html`: solo versiones de carga/caché.
- Este informe, ESTADO_PROYECTO, REGLAS_NEGOCIO y PLAN_IMPLEMENTACION: continuidad.

`node --check` en ventas.js/admin.js y `git diff --check`; revisión estática de
IDs, markup, imports, controles y ausencia de nuevas llamadas de escritura.
Sin navegador, UI/E2E/suites generales, servidor, consultas HTTP ejecutadas,
bases, tablas/migraciones, cambios de API/backend, movimientos/precios/costos,
pedidos públicos, otros módulos, commits, push o despliegues. Git limpio al iniciar.

Pendiente manual: escritorio/móvil/zoom, scroll y acciones visibles, imágenes/
fallback, selección única/múltiple y cantidad/subtotal, memoria al navegar/cerrar,
descarte/foco/teclado, mesa requerida, cobro antes/después solo como revisión,
datos legados/estado de pago no inferido, Caja principal e historial sin datos.
Esperar al propietario; no iniciar integración persistente automáticamente.
