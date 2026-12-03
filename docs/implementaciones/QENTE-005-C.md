# QENTE-005-C — Presentaciones comerciales

## Cambios y alcance

- Presentaciones personalizadas dentro del formulario de edición de Productos,
  sin otro módulo ni productos duplicados por tamaño.
- Consulta, registro, edición, desactivación/reactivación y selección de la
  predeterminada. Una imagen por producto, sin imágenes por presentación.
- Listado comercial con cantidad de presentaciones activas, precio único/rango
  de activos y filtro de presentación única/múltiple aplicado antes de paginar.
- Indicador global real de presentaciones activas, conservando categorías,
  filtros, búsqueda con debounce, paginación de 10 e imágenes lazy.

No se implementan recetas, ingredientes, vínculos con inventario, consumos,
conversiones, botellas abiertas, ventas, caja ni costos de preparación.
No se modificaron registros de inventario ni unidades. Sin dependencias,
commits, despliegues, suites completas o pruebas automatizadas de interfaz.

## Persistencia y respaldo previo

Incidencia: [QENTE-005-INC-01](../incidencias/QENTE-005-INC-01.md).

La configuración local resuelve `data/qente.db`, fuera de carpetas temporales.
Se inspeccionó en modo lectura, **sin importar el módulo que migra SQLite**.
Contiene 21 productos y un esquema anterior a Inventario/QENTE-005-B:
Chocolate caliente existe sin imagen; no existe tabla de artículos para
comprobar Granos de café. No se puede identificar este archivo local como la
base que el propietario está utilizando en Railway o en otro servidor.
La posible pérdida reportada no se reprodujo ni tiene causa confirmada.

Se creó un respaldo consistente de SQLite antes de cambiar las migraciones:

`data/backups/qente-pre-005-c-2026-12-02T04-28-03-308Z.db`

Incluye manifiesto JSON con cantidades/hashes. Integridad: `ok`.
Al terminar, los hashes de los campos originales de productos, pedidos,
items y mensajes coinciden con ese respaldo; el archivo local no se sustituyó.

Se actualizó **una copia aislada del respaldo**, no el original: se conservaron
los campos previos de los 21 productos, incluidas imágenes, precios y categorías,
y se generaron 21 presentaciones Individual. Integridad referencial correcta.
No se inventaron artículos para compensar la ausencia de Inventario en esa copia.

Además, el arranque ahora realiza un respaldo consistente mediante `VACUUM INTO`
antes de cualquier esquema/seed/migración pendiente de QENTE-005-C sobre una
base existente. Verifica la ruta abierta y la integridad de la copia. Si falla,
no continúa con migraciones. Los respaldos quedan junto a la base, en `backups/`,
con fecha/PID y manifiesto; deben conservarse en el volumen persistente.
Un reinicio con QENTE-005-C ya aplicada no repite la migración ni este respaldo.

**Antes de publicar:** confirmar el `DB_PATH` real y volumen de Railway, y revisar
el respaldo generado allí. No sobrescribir una base actual con el archivo local
antiguo. Esta intervención no verifica ni modifica el despliegue remoto.

## Modelo de datos

Nueva tabla `presentaciones_producto`:

- `id`, `producto_id` (FK restringida a `productos`).
- `nombre`, único por producto mediante la normalización de QENTE-005-B.
- `cantidad` positiva/finita, hasta `10^12`, almacenada como REAL.
- `unidad_medida_id` (FK restringida a `unidades_medida` existente).
- `precio_centimos`: INTEGER exacto, de 0 a `100000000000` céntimos.
- `estado` 0/1, `creado_en`, `actualizado_en`.

En `productos` se agrega `presentacion_predeterminada_id`, FK a una presentación.
Este puntero es la **única fuente del indicador predeterminado**: la API devuelve
`predeterminada=0/1` calculado al comparar IDs, sin duplicar banderas que puedan
contradecirse. Los triggers exigen pertenencia y actividad del destino.

Se reutilizan las unidades existentes sin renombrarlas ni modificar sus IDs.
Las unidades de conteo se reconocen por nombre unidad/unidades o abreviatura
ud/u/und/unid. Su cantidad debe ser entera. No se convierten capacidades
comerciales en consumos físicos de inventario.

## Migración

Archivo: `server/migrations/presentaciones.js`; versión `QENTE-005-C` registrada
en `migraciones_qente`. Ejecución transaccional e idempotente.

Cada producto sin presentaciones recibe **Individual, 1 unidad, precio comercial
existente, activa y predeterminada**, incluido un producto comercial inactivo.
Son valores provisionales solicitados, no una inferencia de su tamaño real.
Se conservan IDs, imágenes, categorías, descripciones, fechas y relaciones.

Un precio legado inválido o con más de dos decimales **cancela la migración**:
no se redondea silenciosamente. También se cancela si falta una unidad existente
llamada «unidad» o si aparecen relaciones inconsistentes. El propietario deberá
resolver el dato correspondiente usando el respaldo como referencia.

Los nuevos productos también reciben su Individual en la misma operación de
registro. El seed anterior continúa funcionando y no duplica presentaciones
al reiniciar.

## Reglas de negocio e integridad

- Producto activo: al menos una presentación activa y exactamente una
  predeterminada activa propia.
- Nombres únicos dentro del producto, incluyendo presentaciones inactivas;
  nombres iguales en productos diferentes sí se permiten.
- Cantidades positivas/finitas; para unidades de conteo, enteras.
- Precios no negativos y hasta dos decimales, convertidos a céntimos antes de guardar.
- No se eliminan físicamente ni se trasladan presentaciones a otro producto.
- No se puede desactivar la última activa de un producto activo.
- Al desactivar la predeterminada, se selecciona otra activa del mismo producto
  (menor ID) **antes** de desactivarla y dentro de la misma transacción.
- Si el producto está inactivo puede quedar sin presentaciones activas, con
  puntero nulo. Para reactivarlo necesita antes una presentación activa/predeterminada.
- La creación/reactivación de una presentación asigna predeterminada si faltaba.
- El precio histórico de pedidos y todas las existencias quedan intactos.

Validaciones en API, consultas parametrizadas, claves foráneas, índices y
triggers protegen cantidades, pertenencia, precio espejo y bajas lógicas.
Las operaciones que afectan varias filas usan `BEGIN IMMEDIATE` y rollback
ante errores.

## Endpoints administrativos

Prefijo: `/api/admin/productos/:productoId/presentaciones`.
Protección: middleware administrativo existente del router padre.

| Método | Ruta relativa | Operación |
|---|---|---|
| GET | `/` | Producto, presentaciones activas/inactivas y unidades de consulta |
| POST | `/` | Registrar |
| PUT | `/:id` | Editar |
| PATCH | `/:id/estado` | `{ "estado": 0/1 }` |
| PATCH | `/:id/predeterminada` | Elegir una presentación activa propia |
| DELETE | `/:id` | 405; utilizar estado |

Cuerpo de registro/edición: `nombre`, `cantidad`, `unidad_medida_id`, `precio`
(número o cadena decimal), `estado`. El indicador `predeterminada` es de lectura;
su selección utiliza el endpoint específico. La pertenencia se valida también
al editar y cambiar estados: un ID de otro producto devuelve 404.

El listado `/api/admin/productos` agrega `presentaciones=unica|multiples`;
omitirlo incluye todos. Mantiene `{ datos,total,pagina,limite,paginas }`.
Cada producto incluye `presentaciones_activas`, `minimo_centimos`,
`maximo_centimos` y el ID predeterminado. Rangos y filtros solo consideran
presentaciones activas, incluso al consultar productos comerciales inactivos.
El resumen agrega `presentaciones`: total global de presentaciones activas de
todos los productos registrados, no solo los productos activos.

## Compatibilidad y uso de la interfaz

La vitrina conserva el contrato anterior y no muestra un selector de tamaños.
`productos.precio` continúa como espejo REAL para sus consumidores existentes:
los triggers lo sincronizan al cambiar la predeterminada o su precio entero.
No se permiten cambios independientes de ese importe desde la edición general.
No se reactivan pedidos públicos.

En un producto nuevo, el formulario pide el precio inicial para Individual.
Después de guardar se puede volver a Editar para añadir o personalizar sus
presentaciones, sin repetir los datos generales del producto.
En edición, el precio general es de solo lectura; si no hay predeterminada
activa, se identifica como el último importe conservado.

La sección de presentaciones está debajo del formulario general, dentro del
mismo modal. Tiene su propio formulario, listado de estados y botón de selección
predeterminada. Los cambios actualizan listado/rangos/indicador y precio de lectura.
El estado del producto utilizado para las reglas es el **guardado**, no un cambio
aún pendiente en su formulario general.

El contador usa página/límite reales y la cantidad de filas devuelta por el
backend. Se comprobaron respuestas sin resultados, primera/última página,
21 resultados con una fila en página 3 y ajuste de páginas fuera de rango.
Su apariencia y navegación siguen pendientes de revisión manual.

## Archivos modificados

- `server/db.js`, `server/respaldo.js`: respaldo previo e inicialización.
- `server/migrations/presentaciones.js`: esquema, migración y triggers.
- `server/services/importes.js`, `presentaciones.js`, `productos.js`,
  `catalogo-util.js`: validaciones, transacciones y consultas.
- `server/routes/presentaciones.js`, `productos-admin.js`: endpoints protegidos.
- `public/admin.html`, `public/css/productos.css`: formulario y listado.
- `public/js/api.js`, `admin.js`, `presentaciones.js`: integración.
- `test/qente-005-c.js`: comprobaciones técnicas aisladas.
- `docs/QENTE-005-C.md`, `docs/incidencias/QENTE-005-INC-01.md` y nota en
  `docs/QENTE-005-B.md`.

## Verificación y limitaciones

Ejecutado `node test/qente-005-c.js`, exclusivamente con bases temporales:

- Conservación del legado, incluido Chocolate caliente con imagen y Granos de
  café con sus existencias; respaldos consistentes y bloqueo ante fallo de respaldo.
- Migración idempotente y rollback de un precio legado no representable en céntimos.
- Autenticación, nombres, cantidades, precios enteros, pertenencia y bajas lógicas.
- Predeterminada activa, sustitución transaccional y sincronización de la vitrina.
- Rangos sin precios inactivos, filtros antes de paginar, límites y contadores.
- Arranque con seed, integridad referencial y ninguna modificación de artículos,
  unidades, categorías o snapshots de pedidos durante las operaciones de presentaciones.

Se comprobó sintaxis. No se ejecutaron suites completas ni pruebas automatizadas
de interfaz. Los ejemplos de comprobación existen solo en bases aisladas, no en
la base del negocio.

Limitaciones: las cantidades comerciales siguen siendo REAL; los importes nuevos
se almacenan exactamente como enteros, pero el espejo comercial y los pedidos
anteriores siguen usando REAL. No hay imágenes por presentación, conversiones,
recetas o selección de tamaños en la vitrina. No se diagnostica una pérdida de
datos remota a partir de la discrepancia local descrita en la incidencia.
