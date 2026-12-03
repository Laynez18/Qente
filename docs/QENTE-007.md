# QENTE-007 — Proveedores y catálogo de abastecimiento

## Continuidad vigente — cierre 2026-12-03

Proveedores funcional permanece pausado. UI-005/006/007 se implementaron después
del cierre histórico inferior; sus validaciones siguen pendientes. La siguiente
intervención planificada es [QENTE-008 — Compras](QENTE-008.md), no iniciada ni
autorizada automáticamente por este cierre.

**Mejoras futuras solicitadas para Proveedores (no implementadas ni validadas
en este cierre):** incorporar un **minimapa** en la experiencia del proveedor y
un **enlace superior a Google Maps**. Ubicación exacta, datos de dirección/
coordenadas, comportamiento, proveedor de mapas y alcance técnico por confirmar
antes de ejecutar; no introducir claves, dependencias ni servicios externos ahora.
No confundir estas mejoras futuras con FIX-01/FIX-02/artículos relacionados,
que ya están implementados y conservan su aceptación manual pendiente.

Nuevo enfoque: prototipo funcional de alta fidelidad, priorizando diseño/UX y
presentación comercial sin cambiar reglas/integridad. No implica aprobación
integral de Proveedores ni cierre de las incidencias visuales sin evidencia.
Este cierre solo actualiza documentos; no añade código, pruebas o despliegues.

## Cierre documental antes de `/clean` — 2026-12-02

**Proveedores queda pausado funcionalmente.** Próxima intervención planificada:
**QENTE-UI-005 — Adaptación visual de Productos**, sin iniciarla aquí.
No iniciar Compras ni Ventas. Recetas/006-A se conserva como referencia aprobada.
La indicación final histórica de no iniciar adaptaciones queda sustituida por
esta nueva planificación, no por una autorización de implementación en este cierre.

| Entrega | Implementado | Aprobación/evidencia real |
|---|---|---|
| QENTE-007 | Catálogo independiente, proveedores/ofertas, persistencia y gestión | Alcance autorizado; propietario informa que funciona. Sin aceptación integral registrada |
| FIX-01, antes denominado LAYOUT-01 | Ancho disponible, grids, filtros, tablas/acciones, formulario y móvil | Corrección solicitada e implementada; validación visual pendiente |
| FIX-02 | Jerarquía de Recetas, secciones, ficha/editor amplio, resumen, contexto y páginas visuales de cinco | Experiencia solicitada como referencia; implementación pendiente de validación manual |
| Complemento de FIX-02 | «Artículos relacionados» permanente, búsqueda independiente, conteos por artículo, nuevas presentaciones y acceso a reactivación | Solicitado e implementado junto a FIX-02; sin confirmación de aceptación posterior |

**Nomenclatura:** FIX-01 y QENTE-007-LAYOUT-01 identifican la misma corrección de
distribución, no dos cambios diferentes. No consta otro complemento independiente
de FIX-01. El complemento de artículos relacionados forma parte de FIX-02 y está
descrito abajo; no debe registrarse como pendiente de implementación.

**Archivos de las correcciones:** FIX-01: `public/css/proveedores.css`,
`public/admin.html`, este informe y estado. FIX-02/complemento: además
`public/js/proveedores.js` y versionado en `public/js/admin.js`. La lista de backend,
migración, API y comprobación aislada corresponde solo a la implementación base
(sección Archivos), no a los fixes visuales. Contratos, reglas, Inventario,
Productos, Recetas y persistencia no se cambiaron en estos fixes.

**Comprobaciones ya realizadas, no repetidas:** base: sintaxis, referencias,
montaje autenticado revisado estáticamente e integridad técnica en SQLite
`:memory:`; FIX-01: CSS/referencias y `git diff --check`; FIX-02/complemento:
sintaxis ES, referencias/importaciones/IDs, delimitadores CSS, versionado y
`git diff --check`. Sin ejecución de interfaz, E2E, suites o base operativa.
El cierre solo lee/actualiza documentos y consulta Git; **no añade pruebas**.

**Incidencias:** estrechez/desbordamiento y experiencia fragmentada cuentan con
correcciones de código, no con cierre visual aceptado. Pendientes: escritorio/
móvil/zoom, scroll de tablas, grupos dinámicos, más de diez ofertas y resultados
divididos de cinco, buscadores independientes, nuevas presentaciones y coincidencias
inactivas, retorno/posición, descarte, borrador durante cambios de estado, errores,
concurrencia, precio desconocido/cero y skeletons/toast. Se conservan los pendientes
de la entrega base. Leer todas las páginas del proveedor implica más consultas;
no se midió su rendimiento ni se autorizó cambiar el contrato para optimizarlo.

No nuevos bloqueos técnicos conocidos ni cambios en incidencias de infraestructura.
Git estaba limpio al comenzar este cierre; no inferir de ello publicación remota.
Sin cambios de código/BD/infraestructura, pruebas adicionales, commits, push o
despliegues durante el cierre. Continuidad actualizada en estado/plan/guía.

## QENTE-007-FIX-02 — Cohesión de ficha, formularios y relaciones

Referencia directa: `docs/QENTE-006-A.md` y editor/CSS actuales de Recetas,
consultados sin modificarlos. El propietario informa que Proveedores funciona;
esta mejora de experiencia queda **pendiente de validación manual**.

- Ficha con identificación/contacto, notas informativas destacadas y relaciones
  en el mismo entorno. Formulario del proveedor por secciones, modalidades y
  contacto compartido; datos ocultos y confirmaciones conservados.
- Editor único de ofertas más amplio, panel de captura y resumen lateral dinámico
  (en móvil pasa al flujo). Los equivalentes siguen calculados por el backend.
  Editar desde la lista inferior reutiliza el mismo dialog, sin superponer otro;
  cambiar un borrador solicita confirmación. Guardar/Cancelar vuelve a la ficha
  del proveedor seleccionado, conservando búsquedas, página y posición.
- Sección **«Artículos relacionados» permanentemente debajo del formulario**:
  artículo, presentación, cantidad/unidad, precio/equivalente, fecha, estado y
  edición/baja/reactivación. Buscador independiente y cinco ofertas por página,
  también en la ficha; los listados generales mantienen diez.
- Búsqueda dinámica de Inventario con cinco resultados, selección señalada,
  número real de ofertas por artículo (incluidas inactivas), acciones «Relacionar»
  o «Nueva presentación». Coincidencias de presentación muestran el registro
  existente y facilitan editar/reactivar; la unicidad sigue validada en backend.
- Tras escribir se refrescan relaciones, contadores e indicadores sin recargar
  la página ni sustituir el formulario durante cálculos/cambios de estado.
  Se conserva el control de versión: solo se avanza la versión del borrador por
  un cambio de estado propio que no encubra una edición concurrente.

**Sin contratos nuevos:** se recorren las páginas existentes de diez ofertas del
proveedor para contar todas sus relaciones y buscar/paginar cinco en memoria.
Los resultados de Inventario se subdividen en dos páginas visuales de cinco por
lote existente. Esto puede requerir más lecturas para proveedores con muchas
ofertas; no se contabiliza solo la página visible. Caché de presentación invalidada
tras escrituras, solicitudes cancelables y respuestas obsoletas ignoradas.
No tablas, reglas, conversiones duplicadas, Compras ni cambios en otros gestores.

Archivos: `public/js/proveedores.js`, `public/css/proveedores.css`; únicamente
versionado en `public/js/admin.js` y `public/admin.html`, este informe y estado.
Comprobaciones: sintaxis JS, referencias/importaciones/IDs, delimitadores CSS y
`git diff --check`. Sin ejecutar frontend, pruebas UI/E2E, suites, servidor o BD.
Pendiente manual: cinco resultados/ofertas con más de diez registros, búsquedas
independientes, selección y nuevas presentaciones, coincidencia inactiva, edición/
cancelación con retorno, cambios de estado sin perder borrador, errores y móvil.
Sin commits, push ni despliegues; detenerse para validación del propietario.

## QENTE-007-FIX-01 — Corrección visual de distribución (antes LAYOUT-01)

Se corrige exclusivamente `public/css/proveedores.css` (versionado en
`public/admin.html`): módulo al 100% del área disponible, grid principal con
`minmax(0,1fr)` y mínimos intrínsecos acotados en paneles/contenido. No se cambian
sidebar ni márgenes administrativos, ni se oculta el overflow de toda la página.
Indicadores y filtros se distribuyen según el ancho disponible; acciones de filtro
en fila propia. Tablas con ancho mínimo legible y acciones apiladas, scroll horizontal
solo en su contenedor cuando no caben. Se amplía el modal hasta 880px, se acotan
controles, se separan grupos/ficha y se mantiene una columna en formularios móviles.
Todos los selectores nuevos quedan dentro de Proveedores; sin cambios funcionales,
API, BD o reglas. Revisión estática CSS/referencias y `git diff --check`;
sin navegador ni pruebas automatizadas de interfaz. Validación visual del propietario
pendiente, especialmente anchos intermedios, móvil, ficha y formularios.
Sin commits, push ni despliegues.

2026-12-02. **Implementado localmente; validación funcional/visual y aceptación
del propietario pendientes.** Sin commits, push, despliegues ni cambios Railway.
Los cambios locales anteriores de UI-002/003/núcleo UI-004 se conservaron.

## Alcance entregado

- Un módulo, tres apartados internos: gestionar, catálogo y ficha del proveedor.
- Alta/edición/consulta, código `PRV-000001` generado desde ID, baja lógica y
  reactivación. Nombre obligatorio, documento/contacto/dirección opcionales;
  al menos una modalidad independiente (presencial/domicilio/en línea).
- Campos dinámicos por modalidad; contacto compartido. Ocultar conserva datos
  (también al guardar). Borrar información existente requiere confirmación
  explícita, validada igualmente en backend con `confirmar_descarte:true`.
- Observaciones informativas destacadas, sin restricciones automáticas.
  Enlaces externos HTTP/HTTPS, Google Maps y WhatsApp manual; sin APIs externas.
- Indicadores globales reales: registrados/activos/inactivos y artículos distintos
  con ofertas activas de proveedores activos (no cantidad de ofertas).
- Búsqueda por nombre/documento/nombre comercial, estado y modalidad. Catálogo
  por nombre de proveedor/artículo, categoría de Inventario y estado de oferta.
  Filtrar/Limpiar, contador y paginación backend de 10; inactivos diferenciados.
- Ofertas por proveedor/artículo/presentación de compra. Artículos y unidades
  existentes; selección paginada de activos sin crear artículos ni duplicarlos.
  Desde la ficha se gestionan directamente todas sus ofertas, incluidas inactivas.
- Precio opcional en céntimos; `NULL` desconocido, `0` conocido y gratuito.
  Equivalente calculado en backend con `conversiones.js`, no editable/persistido
  como segundo precio. Cálculo de borrador sin escritura ni reemplazar formulario.
- Fecha UTC del precio asignada por servidor al primer precio conocido y cuando
  cambia o se borra; no cambia al editar solo notas. No historial de cotizaciones.
- Se reutilizan CSS/UI-002, plantillas UI-004 y helpers UI-003: skeleton de cargas
  reales, mensajes de contenido/error/reintento, busy buttons, guardas, toast y
  movimiento/reduced-motion. CSS propio solo para disposición del módulo.
  Confirmaciones nativas de descarte/cambio de estado, sin nueva librería.

## Persistencia e integridad

Migración **QENTE-007**, transaccional, idempotente y aditiva, registrada después
de QENTE-006 en `almacenamiento.js`. Conserva el respaldo previo y las protecciones
existentes: no abre ni sustituye una BD operativa como parte de esta intervención.

| Entidad | Contenido y relaciones |
|---|---|
| `proveedores` | Identificación, tres flags de modalidad, contacto/ubicación/comercial, notas, estado, versión y fechas |
| `ofertas_proveedor` | FK RESTRICT a proveedor, `insumos` y `unidades_medida`; presentación de compra, cantidad/unidad, precio céntimos nullable, fecha de precio, notas, estado, versión y fechas |

No tablas de compras ni reportes. Un proveedor puede suministrar múltiples artículos
y un artículo puede tener múltiples proveedores/presentaciones. Las presentaciones
de abastecimiento **no** son `presentaciones_producto`.

Unicidad: tipo+número de documento normalizado, solo si se informó número;
proveedor+artículo+nombre normalizado de presentación, incluso si están inactivos.
Nombres de proveedor no únicos: se permiten homónimos/informales sin documento.
Duplicado desactivado debe editarse/reactivarse, no recrearse.

Validaciones: campos acotados, tipos/IDs, cantidades finitas positivas hasta 10^12,
unidades compatibles, conteos enteros cuando corresponde, precio no negativo con
máximo dos decimales y tope central `importes.js`. URL sin esquemas ejecutables/
credenciales; Maps restringido a dominios Google. Consultas parametrizadas; solo
columna de modalidad interpolada desde lista cerrada. HTML/textos y atributos
escapados, enlaces `noopener noreferrer`. No descargas ni consultas externas.

Escrituras en transacciones `BEGIN IMMEDIATE`, versión esperada contra ediciones
obsoletas (`409`, reabrir antes de guardar). No borrado físico: triggers lo impiden;
DELETE HTTP devuelve 405. Una oferta existente no se traslada a otro proveedor/
artículo: registrar otra y desactivar la anterior conserva sus relaciones.

**Disponibilidad efectiva = proveedor activo + artículo activo + oferta activa +
conversión válida.** Desactivar proveedor no cambia sus ofertas. Reactivarlo no
reactiva las desactivadas individualmente. Nuevas ofertas requieren proveedor y
artículo activos; reactivar oferta exige ambos activos y conversión válida.
Se permite consultar/corregir datos administrativos inactivos sin hacerlos
disponibles. Las notas y el desconocimiento del precio no bloquean disponibilidad.

Ninguna escritura del servicio toca Inventario, movimientos, costos, Recetas,
Productos ni precios de venta. No calcula rangos/promedios de proveedores.
La valoración de Inventario corresponde a QENTE-008 y sigue sin definirse aquí.

## API administrativa

Prefijo `/api/admin/proveedores`, protegido por `requiereAdmin` del router padre
(sesión HttpOnly o token privado existente; control de mismo origen para escrituras
con sesión). No rutas públicas nuevas ni cambios en autenticación/permisos.

| Método y ruta relativa | Contrato |
|---|---|
| GET `/` | `q`, `estado=todos/activos/inactivos`, `modalidad`, `pagina`; datos/total/pagina/paginas/limite=10 |
| GET `/resumen` | Indicadores globales |
| GET `/catalogos` | Modalidades y categorías de Inventario, incluidas históricas |
| GET `/:id` | Ficha, código/modalidades y contador de artículos distintos asociados |
| POST `/`, PUT `/:id` | Alta/edición; edición con `version`; `modalidades` array; datos ocultos conservados |
| PATCH `/:id/estado` | `{estado:0/1,version}` |
| GET `/articulos` | `q`, `pagina`; artículos activos y unidades compatibles |
| GET `/ofertas` | `q_proveedor`, `q_articulo`, `proveedor_id`, `insumo_id`, `categoria_id`, `estado`, `pagina`; 10 por página |
| GET `/ofertas/disponibles` | Mismos filtros, solo efectivamente disponibles; sin selección/compra |
| GET `/ofertas/:id` | Oferta, precio/equivalente calculado, disponibilidad/motivos y unidades compatibles |
| POST `/ofertas/calcular` | Borrador con IDs, presentación, cantidad/unidad y `precio_referencial` nullable; `oferta_id` opcional al editar; no persiste |
| POST `/ofertas`, PUT `/ofertas/:id` | Oferta; `precio_referencial` en soles convertido a céntimos; edición con `version` |
| PATCH `/ofertas/:id/estado` | `{estado:0/1,version}` |
| DELETE `/:id`, `/ofertas/:id` | Rechazado, 405 |

GET oferta devuelve `precio_centimos`, `cantidad_base`, `precio_por_base` en soles,
`precio_actualizado_en`, `version`, `disponible` y motivos. Importe por unidad base
calculado sin redondeo de persistencia; visualización monetaria con formato compartido.
`crearServicioProveedores(db)` exporta consultas reutilizables; solo depende de una
conexión inyectada, no abre SQLite al importarse.

### Preparación futura, no implementación de Compras

Compras podrá consultar ofertas disponibles por artículo o proveedor, leer
presentación/precio/versión/fecha y guardar su **propio snapshot** al adquirir.
No debe tratar FK a oferta mutable como precio histórico ni aceptar disponibilidad
antigua sin revalidar. Precio real, compra sin oferta, recepción y valoración serán
parte de su intervención; no hay esa operación ni tablas de snapshot aquí.
Reportes usará hechos históricos de Compras/Inventario/Ventas, no reconstruirá
adquisiciones a partir del precio referencial actual. No reportes implementados.

## Archivos

Nuevos: `server/migrations/proveedores.js`, `server/services/proveedores.js`,
`server/routes/proveedores.js`, `public/js/proveedores.js`, `public/css/proveedores.css`,
`test/qente-007-integridad.js` y este informe.

Modificados por 007: registro de migración en `server/almacenamiento.js`, montaje
protegido en `server/routes/admin.js`, fachada HTTP `public/js/api.js`, activación en
`public/js/admin.js`, contenedor/estilos/versionado y texto del acceso desde
Inventario en `public/admin.html`. Documentación: estado, reglas y arquitectura.
Los otros cambios visibles en Git pertenecen a Mejoras visuales previas;
no se ejecutaron UI-005/006/007 ni se adaptaron los módulos existentes.

## Comprobaciones y límites de evidencia

- Sintaxis de los archivos JS nuevos/modificados (Node; frontend como módulo ES).
- `node test/qente-007-integridad.js`: **solo SQLite `:memory:`**, sin importar
  config/db/index, sin archivos de BD, servidor, cuentas o red. Cadena de
  migraciones real, QENTE-007 repetida, FK/integridad, nulabilidad/céntimos,
  conversión incompatible, cantidades, unicidad, versión, descarte, no eliminación,
  no reactivación implícita y snapshot intacto de tablas de otros módulos.
  Resultado satisfactorio tras corregir fixture sin `stock_minimo` obligatorio;
  el primer intento falló antes de ejecutar 007 y no afectó datos operativos.
- Revisión estática del montaje tras autenticación/mismo origen, referencias,
  imports, carga CSS y `git diff --check`. No se prueba HTTP autenticado en vivo.
- Sin suites generales, pruebas funcionales exhaustivas, navegador/UI/E2E,
  servidor de aplicación ni apertura/migración de base operativa.

**Pendientes del propietario:** navegación y móvil, filtros/contadores/páginas,
CRUD informal y modalidades combinadas, ocultar/reabrir sin perder datos,
confirmación de borrado/descarte, enlaces, ofertas múltiples y equivalencias,
precio vacío/cero, desactivación/reactivación, error/conexión, doble envío y
conflicto entre dos editores. Verificar visualmente skeletons/toast/dialog.

Sin bloqueos técnicos conocidos. No se declara aprobación. Proveedores pausado,
con validación manual pendiente; no iniciar Compras/QENTE-008 ni Ventas.
La siguiente intervención planificada es UI-005, según el cierre documental superior.
