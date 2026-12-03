# QENTE-UI-006 — Adaptación visual de Inventario

> Cierre de sesión 2026-12-03: implementación conservada, validación/aceptación
> pendientes; sin código ni pruebas nuevas. Vista previa de equivalencia/saldo
> posterior sigue pendiente, no se modifica el cálculo. Nuevo enfoque: prototipo
> funcional de alta fidelidad con prioridad visual/UX/comercial e integridad intacta.
> Próxima intervención planificada: [QENTE-008 — Compras](../QENTE-008.md),
> con alcance de ejecución por confirmar; no ejecutarla automáticamente ni
> interpretar las restricciones históricas siguientes como bloqueo de planificación.

2026-12-02. **Autorizada e implementada localmente, pendiente de validación
visual/funcional y aceptación del propietario.** Referencias: Recetas/006-A,
Productos/UI-005, UI-002/003/núcleo visual UI-004. La autorización no implica
aceptación de UI-005 ni de entregas anteriores.

## Cambios y componentes

- Catálogo a ancho completo; alertas y acciones rápidas debajo para no comprimir
  las ocho columnas. Encabezado y alta jerarquizados, cuatro indicadores globales:
  activos, stock suficiente, bajo y sin stock. Todos proceden de la API existente.
- Tabla con estados textuales/semánticos, inactivos y reactivación diferenciados,
  cantidades/unidades/costos legibles, diez por página y contador real. Filtros
  existentes conservados; nuevo Limpiar restablece actividad a Todos y página uno.
  Alertas siguen usando exclusivamente `estado_stock` del servidor.
- Artículos: secciones de información, categoría/unidad, stock/mínimo, costo,
  descripción y estado/acciones. Stock de edición sigue deshabilitado; no se
  reincorporan imágenes ni se alteran los datos conservados del campo legado.
  Guardar/Cancelar en formulario; Desactivar/Reactivar permanecen en el listado,
  sin habilitar edición de inactivos que el gestor anterior no permitía.
- Categorías de Inventario adoptan la experiencia UI-005 sobre el mismo gestor:
  formulario, lista inferior, estados/acciones, contador y páginas visuales de
  diez. Ámbitos/API/IDs independientes; estilos `.categorias-inventario`,
  sin extender los adaptadores comerciales a Inventario ni cambiar Productos.
- Mermas/ajustes: formulario por secciones, existencia disponible, cantidad/unidad,
  justificación, observaciones y consecuencias visibles antes de confirmar.
  Pérdida/ajuste negativo y positivo se distinguen por texto, flecha y tono.
  **Fórmulas originales de conversión y estimación de costo intactas.**
- Kardex informativo: etiquetas de tipos/entrada/salida, origen, saldos anterior/
  posterior, cantidades y costos snapshot, fechas locales/filtros UTC y responsable.
  Filtros, limpieza, contador y páginas existentes conservados. Sin gráficos,
  nuevas escrituras ni edición del historial.
- Skeletons solo durante lecturas reales; estados vacío/sin coincidencias/error,
  reintento exclusivamente de lectura, feedback de botones, bloqueo de doble envío,
  confirmación de descarte, foco visible y retorno. Versiones invalidan respuestas
  obsoletas al buscar/cerrar; cancelación no se confunde con abortar escrituras.
- Acciones rápidas con icono/título/ayuda: conservan sus destinos originales,
  incluidas Compras y Reportes pendientes y Proveedores existente.

Reutilización: `.q-ui`, encabezado, indicadores, panel, tabla, estados, controles,
botones/acciones, formularios, filtros/paginación, movimiento/reduced-motion;
plantillas UI-004 de gestión/formulario/categorías/historial.
`ui/feedback.js`: `iniciarCarga`, `crearEstado`, `ocuparBoton`. Toast administrativo
existente, sin duplicación ni cambio de duración/severidades.

## Limitaciones explícitas

- No hay endpoint de vista previa que entregue equivalencia base y saldo posterior
  antes de registrar una merma/ajuste. Se señalan como pendientes/no disponibles
  en esa etapa; **no se añaden cálculos locales ni se modifica el backend**.
  Tras confirmar, los valores reales permanecen disponibles en el Kardex.
- El costo estimado conserva la vista orientativa existente; cero y desconocido
  siguen siendo distintos. La autoridad de validación/cálculo es el servidor.
- Tablas anchas usan scroll interno sin ocultar columnas. Adaptación, contraste,
  foco y navegación requieren revisión manual; no se certifica WCAG.
- Categorías siguen usando el import map existente para una sola instancia del
  gestor, actualizado a UI-006; requiere navegador moderno compatible.

## Archivos y comprobaciones

- `public/admin.html`: adopción/estructuras de Inventario y versiones de carga.
- `public/css/inventario-ui.css` (nuevo): adaptadores exclusivos optativos.
- `public/js/inventario.js`, `movimientos.js`: presentación y ciclo de vida UI.
- `public/js/categorias.js`: adopción visual adicional para ámbito Inventario.
- `public/js/admin.js`: solo versión importada de Inventario en UI-006.
- Este informe, estado del proyecto, plan, diseño y guía de agentes.

Se conservaron todos los cambios previos de UI-005 y documentación de QENTE-007.
Solo sintaxis de los JS, HTML balance/IDs/referencias/import map, importaciones,
llaves CSS y `git diff --check`. Comparación estática con HEAD confirmó intactas
la tabla de conversiones y las fórmulas originales de estimación. Sin servidor, pruebas funcionales, suites,
UI automatizada/E2E, bases ni migraciones. Sin cambios backend/API/reglas,
dependencias, vitrina u otros módulos; sin commits, push ni despliegues.

## Validación manual pendiente

1. Ancho, densidad, móvil, zoom 200 %, teclado/foco, scroll de tablas/dialogs.
2. Indicadores/alertas globales frente a filtros; cuatro estados, inactivos,
   diez registros, búsqueda rápida y limpieza desde página posterior.
3. Alta/edición: stock de solo lectura, costo cero/desconocido, cambio de base
   conforme a restricciones existentes, errores/borrador/descarte/doble envío.
4. Categorías con más de diez: alta/edición/baja/reactivación y actualización;
   alternar ámbitos y verificar independencia respecto de Productos.
5. Merma/ajustes: selección, cantidades/unidades, costo orientativo, consecuencias,
   motivos/confirmaciones, fallos y cancelación; verificar movimientos reales
   manualmente en entorno apropiado, sin asumirlos probados aquí.
6. Kardex: tipos/entradas/salidas, snapshots/saldos/responsable, filtros UTC,
   limpiar, páginas/contador, vacío/error/reintento y cierre durante lectura.
7. Acciones rápidas: mismos destinos, sin funcionalidades ficticias de Compras/
   Reportes. Toast en dialogs, skeletons sin bloqueo residual y reduced-motion.

**Detenerse para validación manual. No iniciar UI-007, Compras, Ventas ni Reportes.**
