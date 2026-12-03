# QENTE-UI-008-A — Formulario de compras por etapas

2026-12-03. **Implementado localmente; revisión visual/funcional manual y
aceptación pendientes.** Evoluciona el formulario de QENTE-008-FIX-01, sin aceptar
008-B/C ni modificar sus servicios, persistencia o reglas de valoración.

## Alcance entregado

Un único formulario independiente, dentro del mismo `dialog`, con exactamente:

1. **Selección de artículos:** búsqueda dinámica con debounce de 300 ms, filtros,
   orden y cinco artículos/ofertas por página. Comparación compacta en tabla,
   condiciones desplegables y marca de oferta agregada, sin duplicar la oferta.
   Selecciones de múltiples proveedores/presentaciones y adquisición sin oferta.
   La selección manual pide proveedor/nombre; contenido/unidad se definen en
   Cantidades. No pide cantidad adquirida, precio real, comprobante ni notas.
2. **Cantidades:** tabla editable de cinco líneas por página, con estado completo
   en memoria al paginar. Precio referencial, cantidad, precio real, equivalencia
   base y subtotal. Presentaciones manuales permiten definir nombre/contenido/
   unidad en un desplegable. Precio desconocido permanece vacío, no cero.
   Resumen de artículos diferentes, suma de cantidades de presentaciones
   adquiridas y consolidación únicamente por artículo/unidad base compatible.
   Importes y equivalencias de esta etapa se identifican como estimados.
   Conversiones manuales pendientes consultan el cálculo existente, sin escritura
   y solo después de informar un precio real, sin sustituirlo por cero.
3. **Confirmación:** fecha, observación general opcional, modalidad por grupo o
   por línea, condiciones/plazos, comprobante por compra y subtotales. Cambiar
   modalidad/plazo reagrupa por proveedor/modalidad/plazo; NULL y cero siguen
   siendo diferentes. Los comprobantes se trasladan al reagrupar; se bloquea
   una unión con comprobantes distintos para evitar su pérdida silenciosa.
   Resumen de compras a generar/actualizar, artículos diferentes y total
   definitivo únicamente después del cálculo válido del servidor.

Encabezado compacto, indicador horizontal de etapas y acciones inferiores
permanecen fuera del scroll. Espacio de trabajo/lateral aproximadamente 70/30
en escritorio; paneles acotados con scroll independiente. En pantalla estrecha
o de poca altura se apilan con scroll del cuerpo y tablas horizontales.
Reutiliza `.q-ui`, tablas, controles y feedback compartidos; CSS limitado a Compras.

## Integridad y continuidad

- Navegación anterior conserva selecciones, cantidades, precios, condiciones,
  comprobantes y observación. Validaciones para avanzar y foco al campo/línea
  incorrectos, incluso fuera de la página visible. Cerrar/Escape/cancelar solicita
  confirmación si hay cambios; recargar advierte de la pérdida del borrador.
- **Registrar pendiente** y **Registrar y recibir** conservan los contratos
  existentes. Solo se reciben grupos marcados explícitamente como físicamente
  completos y habilitados por el servidor; plazos no acreditan recepción.
  Edición conserva una sola compra y su proveedor.
- Respuestas obsoletas se invalidan. Un resultado de escritura incierto conserva
  payload/clave originales, bloquea cambios/cierre y permite reintentar
  exclusivamente la misma operación.
- Borrador solo en memoria JavaScript. No localStorage, SQLite, autoguardado ni
  recuperación entre sesiones. **QENTE-UI-008-B permanece futuro, no iniciado.**
- No cambia agrupación backend, recepción completa, CPP, movimientos, historial,
  endpoints, migraciones o persistencia. No interviene Ventas ni otros módulos.

## Archivos

- `public/js/compras-adquisicion.js`: formulario, estado y navegación de etapas.
- `public/css/compras.css`: disposición/tabla/resúmenes exclusivos del asistente.
- `public/js/compras.js`, `public/js/admin.js`, `public/admin.html`: solo versiones
  de caché/importación para cargar el controlador y estilo actualizados.
- Este informe, `docs/ESTADO_PROYECTO.md`, `docs/AGENTS.md` y
  `docs/mejoras-visuales/PLAN_IMPLEMENTACION.md`: continuidad.

## Comprobación y revisión pendiente

Comprobaciones estáticas: `node --check` sobre los tres JS modificados y
`git diff --check`. Verificación de ausencia de cambios en backend, API,
Proveedores y archivos de Ventas. Git estaba limpio al iniciar esta intervención;
los cambios anteriores ya formaban parte del árbol existente, no se descartaron.

No se ejecutaron servidor, consultas HTTP, pruebas UI/E2E, suites funcionales/
generales, migraciones ni pruebas sobre bases operativas. No commit, push,
despliegue o infraestructura.

Revisión manual del propietario:

- Seleccionar más de cinco líneas/ofertas, cambiar filtros/páginas y retroceder
  por las tres etapas, comprobando conservación de todos los datos.
- Presentaciones manuales, conversiones compatibles/incompatibles, precio
  desconocido/cero, validación de cantidades e importes; consolidación sin mezclar
  unidades ni artículos.
- Mismo proveedor con modalidades/plazos distintos, comprobantes al dividir/
  unir grupos, edición pendiente histórica y restricción de una compra.
- Registro pendiente, recepción explícita selectiva y bloqueos por valoración;
  error de red y reintento con el mismo lote, sin duplicaciones.
- Cancelación/Escape, foco, teclado, móvil/zoom, scroll y encabezado/acciones
  accesibles. La implementación estática no certifica esta validación.

Próxima acción: revisión manual, no ejecutar automáticamente nuevas etapas.
Aplicación futura de estos principios a otros módulos solo planificada y con
autorización específica; no constituye un rediseño general aprobado.
