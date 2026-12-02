# QENTE-006 — Recetas y vinculación comercial con Inventario

> Evolución de UX/listado: [QENTE-006-A](QENTE-006-A.md) unifica ambas modalidades
> en Recetas, muestra presentaciones activas y añade paginación visual de 5
> ingredientes/artículos. Se conservan las reglas/modelo y contratos de esta entrega.

## QENTE-006-FIX-01 — Cancelación de composiciones

2026-12-02. Implementado localmente; pendiente de validación manual y aceptación.

- Botón **Cancelar** junto a Guardar en el editor compartido de creación/edición,
  tanto para recetas como para vinculaciones directas.
- Cancelar, X y Escape utilizan el mismo cierre. Comparan la composición completa
  con la cargada: artículos, cantidades (incluidas vacías) y unidades de todas las
  páginas. Confirman únicamente si difiere; revertir los valores elimina el aviso.
  Buscar, paginar, consultar costos o seleccionar origen sin copiar no son cambios
  de composición. Copiar una composición diferente sí deja cambios pendientes.
- Aceptar descarta el borrador; rechazar mantiene formulario/cálculos. Se limpian
  estado, controles, errores, resultados, paginación interna y resumen; se cancelan
  búsquedas y se invalidan respuestas pendientes. El guardado exitoso reutiliza
  esta limpieza sin confirmación adicional.
- Cancelar no guarda, recarga la página/listado ni emite eventos de actualización:
  conserva búsqueda, filtros y página principal. Reabrir consulta los datos
  guardados mediante el GET existente. Se conserva el bloqueo de cierre mientras
  hay carga inicial u operación de guardado/copia/estado en curso.
- Sin cambios backend, BD, reglas, API ni otras funcionalidades. El agua continúa
  siendo un artículo normal de Inventario; no se añadieron clasificaciones.

Archivos: `public/js/recetas.js`, `public/admin.html`, `public/js/admin.js` (solo
versión de importación), este documento y `docs/ESTADO_PROYECTO.md`.
Comprobaciones: sintaxis JS, revisión estática de referencias DOM y
`git diff --check`; sin servidor, bases, pruebas funcionales automatizadas, UI,
E2E ni suites. Sin commits/push/despliegues.

Validación manual pendiente: abrir/cancelar sin cambios (sin aviso); modificar
cantidad/unidad/artículo o copiar y cancelar (aceptar/rechazar); revertir valores;
editar ingredientes en otra página; cerrar con X/Escape; cancelar con recálculo
pendiente y reabrir comprobando datos guardados. Repetir en creación y edición de
ambas modalidades y desde Productos; comprobar filtros/búsqueda/página conservados.

---

2026-12-02. **Implementado localmente, pendiente de validación manual y aceptación
del propietario. Sin commits, push ni despliegues en esta intervención.**
Inicio: Git limpio, HEAD `7571793` («versión 0.7»); se continuó sobre 004-C/005-C.

## Contexto y conservación

El propietario confirma que los datos se mantienen en el almacenamiento
persistente de Railway. Se registra como confirmación del propietario, no como
inspección técnica remota de esta sesión. No se abrió la base operativa, no se
consultó/modificó Railway ni se inicializaron/sustituyeron bases.
No interpretar las autorizaciones históricas de nueva base de prueba como permiso
para descartar datos actuales. La aceptación funcional de 004-C no se infiere de
la confirmación de persistencia.

## Funcionalidad

- Recetas habilitado con identidad visual existente: buscador producto/presentación,
  filtros producto/categoría/configuración, carga/error/vacío, 10 por página.
  Incluye presentaciones preparadas sin receta y presentaciones inactivas.
- Indicadores globales: productos preparados activos, recetas activas configuradas,
  presentaciones activas sin receta activa y vinculaciones directas activas;
  estos tres últimos consideran producto/presentación activos. Una configuración
  contada puede requerir revisión si se desactiva un artículo; el estado operativo
  se muestra individualmente en tabla/editor.
- Creación/edición de receta propia por presentación preparada, 1..100 ingredientes,
  búsqueda de artículos activos paginada de 10 (no selector completo), cantidades,
  unidades compatibles, equivalencia y costo por ingrediente.
- Consulta de costo total vigente, precio comercial, diferencia y margen bruto
  estimado; advertencia explícita: **no son utilidad neta**. Precio cero → margen
  no calculable. Costo faltante → total/diferencia/margen desconocidos; nunca cero
  implícito. No se modifica el precio comercial.
- Copia desde otra presentación del mismo producto: solo borrador independiente.
  Guardar después confirma la copia; no altera el origen. Se puede copiar una
  composición desactivada si sus ingredientes siguen siendo válidos.
- Productos/Presentaciones muestra estado de configuración y acceso al editor
  compartido. En producto directo gestiona exactamente un artículo y consumo por
  presentación; en preparado abre su receta. Se utiliza el tipo **guardado** del
  producto, no cambios pendientes del formulario general.
- Recetas → Abrir producto reutiliza `navegarModulo` y modal existentes.
- Desactivación/reactivación de composiciones con confirmación. Una presentación
  inactiva permite consultar/desactivar su composición, no editarla/reactivarla
  hasta reactivar la presentación. Un producto inactivo puede prepararse antes de
  su activación, pero su composición no será operativa hasta estar activo.

## Reglas e integridad

- Sin descuento/reserva ni validación de suficiencia de stock. Es válido configurar
  un ingrediente sin existencias. No se crean movimientos.
- Cantidades JSON numéricas positivas y finitas, hasta 10^12; también se valida
  equivalencia positiva hasta 10^12. Conteo entero tanto en unidad ingresada como
  base, reutilizando `unidadConteo` de 005-C. No repetir un artículo.
- Artículos y presentaciones activos al guardar/activar; tipo comercial compatible.
  No se permite receta para directo ni vinculación para preparado.
- Se reutilizan exclusivamente `convertir`, `multiplicar` y `sumar` de Inventario,
  sin fórmulas de conversión frontend. El backend entrega unidades compatibles y
  cálculos del borrador. Sin cambiar base del artículo, duplicar unidades o costos.
- Cantidad y unidad ingresadas quedan guardadas. Equivalencia/costo se recalculan
  con la base/costo vigentes al consultar; el cambio seguro kg↔g/l↔ml de 004-C no
  reinterpreta la cantidad ingresada. Se mantienen guardas decimales/REAL de 004-C;
  no redondear escrituras para eludirlas.
- Estados: `pendiente`, `configurada`, `inactiva`, `invalida` (requiere revisión).
  Producto/presentación/categoría inactivos, ingrediente inactivo o conversión
  inválida impiden uso operativo. Costo incompleto no impide configurar consumo.
- Cambiar tipo comercial exige desactivar primero todas las configuraciones
  incompatibles activas, incluso si su presentación está inactiva. Backend y
  trigger SQL lo protegen. No se desactivan/borran automáticamente.
- Cada edición crea nueva revisión, desactiva anterior en la misma transacción y
  mantiene cantidades/unidades de los ingredientes históricos. `revision_id`
  esperado evita sobrescritura desde una vista obsoleta (409, volver a abrir).
  Desactivar/reactivar exige también ID de revisión esperado.
- No hay borrado físico de recetas, vínculos o detalles. Triggers impiden
  sobrescribir composición histórica; solo actividad/fecha de cabeceras cambian.
  No se guardan precios ni costos duplicados en estas entidades.

## Persistencia y migración

Versión **QENTE-006**, `server/migrations/recetas.js`, registrada después de 004-C.
Transaccional/versionada/idempotente, sin modificar registros existentes ni crear
recetas/vínculos de ejemplo. Respaldo previo por runner existente; no se cambia
el mecanismo de almacenamiento.

| Tabla | Relaciones/datos |
|---|---|
| `recetas_presentacion` | FK presentación; revisión anterior nullable; estado, usuario y fechas |
| `ingredientes_receta` | FK receta/artículo/unidad; cantidad ingresada; artículo único por revisión |
| `vinculaciones_directas` | FK presentación/artículo/unidad/revisión anterior; cantidad, estado, usuario/fechas |

FK restrictivas, índices por presentación/revisión y únicos parciales para una
receta/vinculación activa por presentación. Ingredientes consolidados no se
actualizan/borran; las cabeceras no cambian su identidad/composición.
Las revisiones históricas de ambas modalidades siguen en la base al cambiar tipo.

La migración solo se ejecutó en temporal. El arranque futuro del backend actualizado
la aplicará usando el runner/respaldo existente: coordinar ese arranque contra
datos operativos; esta sesión no lo ejecutó.

## Contratos

Prefijo `/api/admin/recetas`, detrás de `requiereAdmin` del router padre. Conserva
sesiones/Bearer y validación de origen de mutaciones. Usuario de creación tomado
de sesión; Bearer se identifica como integración, sin inventar persona ni guardar
secretos. Consultas parametrizadas, tablas dinámicas solo desde constantes.

| Método/ruta | Función |
|---|---|
| GET `/` | `q`, `producto_id`, `categoria_id`, `estado`, `pagina`; lista de preparados, 10 fijos |
| GET `/resumen` | Indicadores globales |
| GET `/catalogos` | Productos preparados, categorías y presentaciones asociadas |
| GET `/articulos` | `q`, `pagina`; 10 activos y bandera `siguiente`, con unidades compatibles |
| GET `/presentaciones/:id` | Composición actual/última de la modalidad vigente, estado y costos actuales |
| POST `/presentaciones/:id/calcular` | Validación/cálculo de borrador; ninguna escritura |
| POST `/presentaciones/:id/copiar` | `{origen_id}`; borrador de otra presentación del mismo preparado |
| PUT `/presentaciones/:id` | `{revision_id, ingredientes:[{insumo_id,cantidad,unidad_medida_id}]}` |
| PATCH `/presentaciones/:id/estado` | `{revision_id,estado:0\|1}` |
| GET `/presentaciones/:id/historial` | Revisiones/ingredientes guardados de ambas modalidades, sin costos ficticios históricos |
| DELETE `/presentaciones/:id` | 405, utilizar desactivación |

Alta de composición: `revision_id:null`; edición: revisión obtenida en GET.
El tipo real se obtiene de la presentación/producto en SQLite, no del body.
PUT en directo requiere exactamente un ingrediente. `apiPresentaciones` incorpora
un resumen `configuracion` por fila, sin alterar el contrato público de la vitrina.

Operación interna reutilizable:
`crearServicioRecetas(db).obtenerConsumoPresentacion(presentacionId)`.
Devuelve artículos, cantidades/unidades ingresadas y base, costos vigentes nullable,
precio y estado; rechaza pendientes/inactivas/inválidas. **No descuenta ni verifica
stock suficiente.** Ventas deberá invocarla en su futura transacción, guardar
snapshots propios y usar el mecanismo de movimientos para descontar; nada de
esa integración se implementa aquí.

## Comprobaciones realizadas

- Sintaxis Node backend/test y módulos frontend: sin errores.
- `node test/integridad-recetas.cjs`: pasó; base aislada conservada en
  `%LOCALAPPDATA%/Temp/opencode/qente-006-integridad-X56ZK1/aislada.db`.
  Cadena BASE/B/C/004-C antes de 006; conservación exacta de productos,
  presentaciones, categorías, unidades, artículos, pedidos y movimientos;
  migración idempotente, FK/unicidad/no borrado, rollback tras fallo de detalle
  después de desactivar revisión anterior, rollback de migración interrumpida
  (`:memory:`). Triggers técnicos abortan cualquier escritura de artículos o
  movimientos durante las operaciones de composición; saldos/movimientos intactos.
- Inspección estática de autenticación heredada, rutas y SQL parametrizado.
- `git diff --check`: sin errores; avisos habituales LF/CRLF.

No se ejecutaron UI, E2E, suites generales ni servidor/base operativa. Los usos de
servicio del script están limitados a comprobar integridad/transacciones y ausencia
de cambios involuntarios de Inventario; no constituyen validación funcional general.
No hay aceptación funcional/visual todavía.

## Validación manual pendiente

Usar entorno/base autorizados y respaldados:

1. Recetas: carga/vacío/errores, búsqueda/filtros, indicadores, 10 por página,
   presentación preparada sin receta y accesos desde/hacia Productos.
2. Configurar receta de 24 g con artículo kg/S40: equivalencia 0.024 kg,
   costo S0.96; revisar precio, diferencia y margen/no utilidad neta.
3. Agregar/editar/retirar ingredientes, rechazos por duplicados, cantidades no
   positivas, conteo fraccionario y unidades incompatibles. Stock cero permitido.
4. Costo desconocido frente a cero; actualizar costo de Inventario y volver a
   consultar. Cambiar base de forma segura y comprobar igual significado físico.
5. Copiar a otra presentación del mismo producto, editar copia, guardar y
   comprobar que origen y existencias no cambian.
6. Directo: vincular 1 ud y 6 ud a dos presentaciones del mismo artículo.
   Desactivar/reactivar; desactivar artículo o presentación y verificar revisión.
7. Cambiar tipo comercial con composición activa (bloqueo); desactivar primero,
   cambiar tipo y comprobar pendiente de modalidad nueva, sin pérdida histórica.

## Archivos y pendientes

- Nuevos: `server/migrations/recetas.js`, `server/services/recetas.js`,
  `server/routes/recetas.js`, `public/js/recetas.js`, `test/integridad-recetas.cjs`,
  este informe.
- Modificados: `server/almacenamiento.js`, `server/routes/admin.js`,
  `server/services/productos.js`, `server/services/presentaciones.js`,
  `public/admin.html`, `public/css/inventario.css`, `public/js/admin.js`,
  `public/js/api.js`, `public/js/presentaciones.js`; guías de estado/reglas/
  arquitectura, entrada `docs/AGENTS.md` y nota de confirmación en incidencia INC-002.

Sin bloqueos de implementación local. Pendiente aceptación manual. No se
implementaron Ventas/POS, consumo efectivo, caja, Compras/Proveedores, Reportes
financieros, valoración avanzada ni dependencias nuevas. No publicar ni ejecutar
pendientes automáticamente.
