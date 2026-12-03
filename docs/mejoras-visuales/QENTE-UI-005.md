# QENTE-UI-005 — Adaptación visual de Productos

> Cierre de sesión 2026-12-03: implementación conservada, aceptación manual aún
> pendiente; no se repiten comprobaciones ni se cambia código en este cierre.
> Nuevo enfoque: prototipo funcional de alta fidelidad, prioridad visual/UX/
> presentación comercial sin cambiar reglas. Próxima intervención planificada:
> [QENTE-008 — Compras](../QENTE-008.md), alcance de ejecución por confirmar.
> Esta planificación posterior sustituye el aplazamiento histórico de Compras,
> no la validación pendiente ni autoriza desarrollarla automáticamente.

2026-12-02. **Alcance autorizado e implementado localmente; pendiente de
validación visual/funcional y aceptación del propietario.** Sin commits, push ni
despliegues. Referencia: Recetas/006-A; base UI-002/003/núcleo visual UI-004.

## Alcance realizado

- Catálogo a ancho disponible, encabezado y acciones jerarquizadas, dos indicadores
  globales reales, filtros y limpieza existentes, contador y páginas de diez.
  Tabla desplazable dentro de su contenedor, miniaturas lazy/fallback, importes,
  tipos con texto/tono, activos/inactivos y acciones textuales agrupadas.
- Overlay comercial conservado, sin migrarlo a `dialog`. Editor amplio con
  formulario de producto y gestión de presentaciones en el mismo entorno;
  en pantallas menores se apilan. Alta sin panel de presentaciones inexistentes.
  Información general, categoría, imagen/vista previa, tipo, precio de referencia
  y estado/acciones organizados por secciones. Identidad del producto en el título.
- Presentaciones: formulario primero, registros debajo; cinco por página, contador
  y navegación reales sobre la lista completa existente, sin alterar API.
  Nombre, cantidad/unidad, precio, estado, predeterminada y composición visibles.
  Refresco después de operaciones, conservación del producto y página válida.
  El precio de referencia del producto sigue siendo de solo lectura al editar.
- Categorías: adaptación optativa **solo para `ambito === 'productos'`**,
  formulario/lista, estados/acciones y páginas visuales de diez cuando exceden
  esa cantidad. Inventario mantiene su presentación/listado sin paginación nueva.
  Se reutiliza el gestor y el dialog existentes, no se duplican catálogos.
- Acceso al editor compartido de Recetas desde cada presentación conservado;
  sin cambios en dicho editor, sus cálculos ni sus contratos.
- Cargas reales con skeletons y limpieza, errores/vacíos diferenciados, reintento
  solo de lectura, indicadores de procesamiento y guardas contra doble envío.
  Escritura confirmada y fallo de refresco se distinguen. Fallos conservan
  borradores; no se reintenta automáticamente una escritura.
- Confirmación solo por diferencias del borrador al cancelar/cerrar/cambiar
  edición. Las operaciones de presentación ya guardadas no se revierten por
  cancelar el producto. Guardar producto advierte si descarta una presentación
  pendiente. X, fondo, Cancelar y Escape comparten cierre; foco inicial, retorno
  y contención Tab en overlay, sin competir con el dialog de Recetas.

## Componentes reutilizados

`admin-componentes.css`: `.q-ui`, encabezado, indicadores, panel, controles,
botones, etiquetas semánticas, miniatura, tabla, acciones, formularios, filtros,
paginación y contenido/movimiento. Adaptadores propios solo en `productos.css`.
`ui/feedback.js`: `iniciarCarga`, `crearEstado`, `ocuparBoton`. Toast administrativo
existente: misma instancia, severidades y duración, sin segundo sistema.
Plantillas UI-004 de catálogo/formulario/categorías; patrón UX de 006-A para
edición y listado paginado, sin copiar lógica de recetas ni costos.

## Archivos

- `public/admin.html`: estructuras, clases, versiones e import map.
- `public/css/productos.css`: distribución y adaptadores comerciales.
- `public/js/admin.js`: presentación del catálogo/editor, cargas, foco y borrador.
- `public/js/presentaciones.js`: lista de cinco, feedback y contexto/borrador.
- `public/js/categorias.js`: adopción comercial condicional.
- Este informe, `docs/ESTADO_PROYECTO.md`,
  `docs/mejoras-visuales/PLAN_IMPLEMENTACION.md`, nota vigente en
  `docs/mejoras-visuales/DISENO_VISUAL.md` y `docs/AGENTS.md`.

El import map resuelve la URL anterior de categorías a la versión UI-005 para
**ambos** consumidores. Evita dos instancias con listeners duplicados sin editar
`inventario.js`; requiere un navegador moderno con soporte de import maps.
Los cinco documentos ya modificados al comenzar se conservaron; no se modificó
el informe previo de Proveedores en esta intervención.

## Comprobaciones y límites

Únicamente sintaxis de los tres JS mediante `node --input-type=module --check`,
revisión estática de HTML (balance, IDs únicos, referencias DOM/import map),
CSS/importaciones y `git diff --check`. Sin servidor, suites, pruebas funcionales,
UI automatizada, E2E, bases ni migraciones. No certifican apariencia renderizada.

Sin cambios de backend, API, BD, reglas, dependencias, vitrina, Inventario,
Proveedores o editor de Recetas. Se mantienen integridad, validación backend,
bajas lógicas, creación de Individual y reglas de predeterminada.
Las tablas conservan columnas y scroll interno; no se garantiza ausencia de
scroll horizontal en pantallas estrechas. Confirmaciones nativas `confirm`
existentes, sin nuevo controlador universal de modales.

## Validación manual pendiente

1. Ancho/jerarquía/contraste, escritorio/móvil, zoom 200 %, bajo viewport y
   teclado; scroll de tablas y overlay, foco/Tab/Escape y retorno al cerrar.
2. Búsqueda y todos los filtros, limpiar desde página posterior, contador y
   diez productos; carga lenta, error/reintento, vacío y sin coincidencias.
3. Alta/edición con imagen ausente/errónea/legada, tipos y categoría histórica;
   vista previa, validación inline, precio inicial frente a precio de solo lectura.
4. Más de cinco presentaciones, borrador al paginar, alta/edición, predeterminada,
   baja/reactivación y restricciones de última activa; refrescos y contexto.
5. Descartar solo con diferencias, errores sin perder borrador, doble envío y
   fallo de refresco después de guardado; no confundir cancelar con deshacer.
6. Categorías comerciales con más de diez, estados/confirmaciones y asociaciones;
   abrir luego categorías de Inventario y comprobar aislamiento y una sola operación.
7. Abrir/cerrar composición desde presentación; relación correcta y retorno al
   producto sin modificar el editor de Recetas, stock ni vitrina.
8. Toast en overlay/dialog, reduced-motion y controles no bloqueados tras fallos.

**Detenerse para validación manual.** Proveedores pausado; no iniciar Compras,
Ventas, UI-006 ni UI-007. No declarar aprobación ni publicación.
