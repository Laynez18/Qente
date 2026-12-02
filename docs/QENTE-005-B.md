# QENTE-005-B — Productos y categorías administrables

> Evolución: [QENTE-005-C](QENTE-005-C.md) incorpora presentaciones. El precio
> comercial pasa a ser el espejo de su presentación predeterminada y deja de
> editarse independientemente. El resto de este documento describe la etapa B.

## Resultado y alcance

Se conserva el catálogo comercial único y la interfaz aprobada de QENTE-005-A.
Productos incorpora clasificación, actividad lógica, gestión de categorías
comerciales y paginación administrativa real. Inventario incorpora su propio
gestor de categorías mediante el mismo componente visual, sin compartir catálogos.

No se implementan presentaciones, recetas, ventas, movimientos, unidades,
conversiones, compras ni caja. No se modificaron autenticación, sidebar,
encabezado, datos de pedidos ni archivos de la vitrina. No se reactivaron pedidos
públicos. No se instalaron dependencias ni se hicieron commits o despliegues.

## Esquema y migración

Archivo: `server/migrations/catalogo.js`, invocado al abrir SQLite desde `db.js`.

- Nueva tabla `categorias_producto`: `id`, `nombre`, `estado` (0/1).
- `productos` conserva su tabla y campos anteriores; se agregan:
  - `categoria_id`: FK a `categorias_producto`, eliminación restringida.
  - `tipo`: `directo`, `preparado` o `NULL` para clasificación pendiente.
  - `estado`: 1 activo / 0 inactivo, independiente de `disponible`.
- Se reutiliza íntegramente `categorias_insumo`; no se cambian IDs ni asociaciones
  de los artículos.
- `migraciones_qente` registra la versión `QENTE-005-B`.
- Índices y triggers protegen nombres únicos normalizados, asociaciones,
  precios, bajas lógicas y conservación de registros.

La migración usa `BEGIN IMMEDIATE`/`COMMIT` y revierte sus cambios ante un error.
Es idempotente. Normaliza espacios y Unicode NFKC; diferencias solo de
mayúsculas/minúsculas comparten clave. Las variantes comerciales equivalentes
se vinculan a una única categoría, sin borrar productos.

El texto anterior `productos.categoria` se conserva como **espejo de compatibilidad**
del nombre relacional. Su actualización está protegida por triggers; no es otro
catálogo ni una segunda fuente administrable. Renombrar una categoría actualiza
el espejo para que el contrato público anterior siga funcionando.

Los productos existentes conservan IDs, nombres, precios, imágenes, disponibilidad,
destacados y fechas; reciben `estado=1`, incluso si no estaban disponibles, y
`tipo=NULL`. No se infiere su preparación. La normalización puede unificar la
escritura del nombre de categoría; no altera la asociación conceptual.

Si el legado presenta categorías vacías, excesivamente largas, duplicados
normalizados de inventario o referencias inválidas, la migración se cancela:
no fusiona IDs de inventario ni corrige datos arbitrariamente. Se requiere
revisión del propietario antes de reintentar. Realizar copia de seguridad de la
base persistente antes de aplicar la actualización; no se utilizó esa base aquí.

Los catálogos iniciales de inventario ahora se insertan **solo al crear su tabla**:
reiniciar no vuelve a crear nombres iniciales que el propietario haya renombrado.
El seed comercial sigue limitado a una tabla de productos vacía, y ahora vincula
sus categorías por ID.

### Runtime

Se requiere **Node.js 22.13 o superior**, probado con Node 24.20.0. La función
nativa `DatabaseSync.function()` permite una clave Unicode consistente y
reutilizable por los índices únicos. Se actualizaron únicamente los requisitos
de Node en `package.json` y `package-lock.json`, sin instalar paquetes.
Herramientas SQLite externas que escriban categorías deben registrar la función
`clave_categoria`; utilizar preferentemente los endpoints administrativos.

## Reglas de productos

- Registro nuevo: nombre, categoría activa, precio y tipo directo/preparado.
  Los existentes sin clasificar pueden conservar `NULL` al editar hasta que el
  propietario los clasifique.
- Edición, consulta, desactivación y reactivación. No se elimina físicamente.
- Reactivar exige una categoría activa; se informa cómo resolver una categoría
  inactiva antes de reactivar el producto.
- `estado` decide si el producto pertenece a la carta activa; `disponible` conserva
  el comportamiento comercial anterior. Un inactivo no aparece en el catálogo
  público ni puede agregarse a un pedido público habilitado.
- URL nueva o modificada: HTTP/HTTPS absoluta, sin credenciales y hasta 2048
  caracteres. Rutas relativas legadas se conservan si no cambian. No se admiten
  nuevas imágenes Base64; no se migran ni descargan imágenes.
- La validación rechaza precios negativos, no finitos o con más de dos decimales.
  Rango admitido: S/ 0 a S/ 1 000 000 000.
- Se conservan `disponible`, `destacado` y el precio único hasta QENTE-005-C.

### Importes monetarios

Se conserva `productos.precio REAL` por compatibilidad, sin una migración monetaria
general. La API valida la representación decimal antes de convertirla a número;
los triggers añaden un control de integridad con tolerancia de coma flotante.
**REAL no representa todos los céntimos de forma exacta en binario.**

No se redondean ni reescriben precios históricos durante la migración, tampoco
totales o snapshots de pedidos. Un precio legado con más de dos decimales exige
corrección explícita al editar el producto. Una futura migración monetaria debería
evaluar enteros en céntimos y abarcar coherentemente productos y operaciones;
no se implementa en esta entrega.

## Reglas comunes de categorías

- Nombre obligatorio, hasta 100 caracteres después de normalizar espacios/NFKC.
- Unicidad sin distinción de mayúsculas/minúsculas, también frente a inactivas.
  No se eliminan tildes: «cafe» y «café» no se consideran el mismo nombre.
- Nunca se eliminan físicamente. Se permite renombrar, desactivar y reactivar.
- No se puede desactivar una categoría con productos/artículos **activos**
  asociados. En Productos cuenta `estado`, no la casilla `disponible`.
- Nuevos registros y nuevas asignaciones requieren categorías activas.
  Las asociaciones históricas de registros inactivos se conservan.
- El cambio de nombre se refleja en los registros asociados sin recrearlos.
- Un servicio común, con tablas predefinidas, atiende ambos dominios; las tablas,
  IDs, endpoints y asociaciones comerciales/de inventario son independientes.

## Endpoints protegidos

Todos se montan bajo el middleware administrativo existente.

### Productos: `/api/admin/productos`

| Método | Ruta relativa | Operación |
|---|---|---|
| GET | `/` | Listado paginado |
| GET | `/resumen` | Indicadores globales `{ total, activos, inactivos }` |
| GET | `/:id` | Detalle administrativo, incluidos inactivos |
| POST | `/` | Registrar |
| PUT | `/:id` | Editar; admite campos parciales |
| PATCH | `/:id/estado` | `{ "estado": 0 }` o `{ "estado": 1 }` |
| DELETE | `/:id` | Compatibilidad antigua: desactiva y devuelve `{ ok: true }`, no borra |

Cuerpo de registro/edición: `nombre`, `categoria_id`, `descripcion`, `imagen`,
`precio` (número o cadena decimal), `tipo`, `estado`, `disponible`, `destacado`.
Los clientes anteriores pueden enviar `categoria` por nombre **ya registrado**;
no se crean categorías implícitamente al guardar productos.

### Categorías

Prefijos independientes:

- `/api/admin/categorias-productos`
- `/api/admin/inventario/categorias`

| Método | Ruta relativa | Operación |
|---|---|---|
| GET | `/` | Listar activas/inactivas y cantidad de asociados activos |
| POST | `/` | Crear con `{ nombre }` |
| PUT | `/:id` | Renombrar con `{ nombre }` |
| PATCH | `/:id/estado` | Desactivar/reactivar con `{ estado: 0/1 }` |
| DELETE | `/:id` | 405: usar estado, no eliminación |

Errores de validación: 400 con `error` y, cuando corresponde, `campos`.
No encontrado: 404. Duplicados, categorías ocupadas y reactivaciones
incompatibles: 409. Sin autorización se conservan las respuestas del middleware.
Se utilizan consultas parametrizadas y restricciones SQL ante conflictos.

## Contrato de paginación y frontend

`GET /api/admin/productos` acepta:

- `q`: búsqueda literal por nombre, normalizada y sin distinguir mayúsculas.
- `categoria_id`: identificador positivo.
- `tipo`: `directo`, `preparado` o `sin_clasificar`.
- `estado`: `0` o `1`; omitirlo incluye ambos.
- `pagina`: entero positivo, predeterminado 1.
- `limite`: predeterminado 10, máximo 50.

Devuelve `{ datos, total, pagina, limite, paginas }`, con filtros antes de paginar,
orden estable por nombre/ID y ajuste a una página válida después de bajas.
Sin resultados: `datos=[]`, `total=0`, `pagina=1`, `paginas=1`.
El endpoint público conserva su respuesta en array y parámetros anteriores.

El frontend ya no descarga el catálogo completo: solicita solo la página.
La búsqueda espera 300 ms; filtros combinables vuelven a página 1. Se abortan
solicitudes anteriores y se ignoran respuestas obsoletas mediante un contador.
Se conservan estados de carga/error/vacío, paginación numerada, miniaturas lazy
con decoding async y marcadores. El total registrado es global, no el filtrado.
Presentaciones e indicador correspondiente continúan pendientes.

Un único modal gestiona categorías de ambos ámbitos. Sus operaciones actualizan
selectores/listados mediante eventos, sin recargar la página. Los formularios
ofrecen categorías activas, conservando la referencia histórica cuando procede.
Inventario mantiene su paginación, alertas, unidades y preservación de imagen
legada de QENTE-005-A.

## Archivos intervenidos

- `server/db.js`, `server/migrations/catalogo.js`: inicialización y migración.
- `server/seed.js`: asociación relacional del seed existente.
- `server/services/productos.js`, `categorias.js`, `catalogo-util.js`: reglas,
  validaciones y consultas.
- `server/routes/admin.js`, `productos-admin.js`, `categorias.js`, `inventario.js`:
  endpoints protegidos y sustitución del CRUD antiguo.
- `server/routes/productos.js`, `pedidos.js`: excluir inactivos sin cambiar
  formatos públicos ni habilitar pedidos.
- `public/admin.html`, `public/css/productos.css`: controles y modal compartido.
- `public/js/admin.js`, `api.js`, `categorias.js`, `inventario.js`: integración.
- `package.json`, `package-lock.json`: requisito de Node, sin nuevas dependencias.
- `test/qente-005-b.js`: comprobaciones técnicas aisladas, sin interfaz.
- `docs/QENTE-005-B.md`, nota de categorías en `docs/QENTE-004-B.md`.

## Comprobaciones y pendientes

Ejecutado `node test/qente-005-b.js` sobre bases nuevas dentro del directorio
temporal de OpenCode, nunca sobre la base del negocio:

- Migración de 23 productos legados, conservación de campos e IDs, tipos sin
  asignar, categorías normalizadas, repetición idempotente y rollback ante conflicto.
- Protección de 17 operaciones sin credencial y con token inválido.
- Nombres, duplicados Unicode/espacios, renombrado, desactivación/reactivación,
  asociaciones activas, asignaciones inactivas y eliminación prohibida.
- Rechazo de tipos, precios, URLs y demás datos inválidos; conservación de
  imágenes legadas y snapshots/referencias de pedidos ante bajas.
- Independencia de categorías de inventario y conservación de sus alertas.
- Filtros combinados, búsqueda literal, orden/paginación, límites, ajuste de página,
  respuesta pública sin inactivos y bloqueo de pedidos públicos.
- Reinicio sin recrear categorías renombradas y seed en otra base vacía.

Se comprobó sintaxis de archivos modificados. No se ejecutaron suites completas
ni pruebas automatizadas de interfaz. La revisión visual/funcional corresponde
al propietario; no se afirma que estos cambios estén desplegados en Railway.

Pendientes QENTE-005-C: presentaciones únicas/múltiples personalizadas, nombres,
capacidades/cantidades, unidades y precios por presentación. Recetas, vínculos
con artículos y consumo de existencias continúan fuera de alcance.
