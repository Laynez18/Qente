# QENTE-004-B — Gestión funcional de insumos

> Funcionalidad conservada por [QENTE-003-A](QENTE-003-A.md): la interfaz ahora
> dice «artículos», sin cambiar tablas, endpoints o reglas de esta entrega.
> Productos comerciales y pedidos se encuentran en Productos y Ventas.

## Cambios realizados

- Inventario conectado a SQLite, separado del catálogo comercial.
- Modal compartido para registro y edición, con categorías y unidades cargadas
  desde la base, validación, mensajes de error y confirmaciones.
- Listado de insumos activos, búsqueda por nombre, filtros por categoría y estado
  de stock, paginación de 10 registros y desactivación previa confirmación.
- Indicadores globales de insumos activos y alertas operativas reales. Los filtros
  del listado no cambian los indicadores generales.
- Se conserva la distribución visual aprobada, el login, encabezado y sidebar.

## Tablas incorporadas

| Tabla | Contenido |
|---|---|
| `categorias_insumo` | ID, nombre único y estado activo/inactivo |
| `unidades_medida` | ID, nombre y abreviatura únicos |
| `insumos` | ID, nombre, categoría, unidad, stock actual/mínimo, costo unitario nullable, URL de imagen, descripción, estado activo/inactivo y fechas |

Las tablas nuevas usan `STRICT`, restricciones de cantidades y claves foráneas
con eliminación restringida. `estado` representa actividad lógica, **no stock**.
Se crean al iniciar mediante `CREATE TABLE IF NOT EXISTS`.

Los catálogos iniciales se insertan sin sobrescribir registros existentes:
Café, Lácteos, Endulzantes, Especias, Desechables y Otros; kilogramo (`kg`),
gramo (`g`), litro (`l`), mililitro (`ml`) y unidad (`ud`).
No se generan insumos de ejemplo. No se altera el esquema ni los datos de `productos`.

## Endpoints

Todos requieren la autenticación administrativa existente (sesión por cookie
o token privado), bajo **`/api/admin/inventario`**:

| Método | Ruta relativa | Función |
|---|---|---|
| GET | `/catalogos` | Categorías activas y unidades |
| GET | `/resumen` | Indicadores generales y hasta 10 alertas |
| GET | `/insumos` | Listado paginado de activos |
| GET | `/insumos/:id` | Detalle de un insumo activo |
| POST | `/insumos` | Registro con stock inicial |
| PUT | `/insumos/:id` | Edición de campos, sin modificar stock actual |
| PATCH | `/insumos/:id/desactivar` | Desactivación lógica |

El listado admite `q`, `categoria_id`, `estado_stock`, `pagina` y `limite`
(predeterminado 10, máximo 50). Responde con `datos`, `total`, `pagina`, `limite`
y `paginas`. La búsqueda usa coincidencia literal por nombre con las reglas
de `lower()` de SQLite; no normaliza tildes.

Registro y edición reciben `nombre`, `categoria_id`, `unidad_medida_id`,
`stock_minimo`, `costo_unitario`, `imagen_url` y `descripcion`.
Solo el registro recibe además `stock_inicial`. Los campos numéricos se envían
como números JSON; costo omitido o `null` significa no informado.

## Reglas de negocio y seguridad

- `stock_actual = 0`: **Sin stock**, incluso si el mínimo es cero.
- Stock positivo menor al mínimo: **Stock bajo**.
- Stock positivo igual o superior al mínimo: **En stock**.
- El estado se calcula mediante una única expresión SQL en
  `server/services/inventario.js`, sin almacenarlo como columna independiente.
  El servicio de resumen queda reutilizable para futuros Dashboard,
  Notificaciones y Reportes, sin implementar esos módulos.
- Indicadores y alertas excluyen inactivos. Cada insumo aparece como máximo una
  vez en las alertas; se muestran hasta 10 por última actualización, no un historial.
- Cantidades y costo admiten cero y decimales finitos entre 0 y `10^12`.
  Se almacenan como `REAL`; no se implementan conversiones entre unidades.
- El backend rechaza `stock_actual` en registro/edición y `stock_inicial` en edición.
  El formulario de edición muestra el stock actual deshabilitado.
- Validación de categorías activas, unidades existentes, textos y URL HTTP/HTTPS
  sin credenciales; consultas parametrizadas y middleware administrativo existente.
- Los errores de validación devuelven 400 y `campos`; un insumo inexistente o
  desactivado devuelve 404. No existe eliminación física ni reactivación en esta entrega.

## Archivos modificados

- `server/db.js`: esquema y catálogos iniciales.
- `server/services/inventario.js`: validaciones, consultas y reglas centralizadas.
- `server/routes/inventario.js`, `server/index.js`: endpoints y registro protegido.
- `public/js/api.js`: llamadas HTTP centralizadas.
- `public/js/inventario.js`: listado, filtros, alertas, modal y guardado.
- `public/js/admin.js`: carga del inventario al navegar.
- `public/admin.html`, `public/css/inventario.css`: controles habilitados y modal.
- `docs/QENTE-004-B.md`: este resumen.

## Verificación y pendientes

Se comprobó sintaxis y, en una base aislada bajo el directorio temporal de OpenCode:
creación de tablas, catálogos idempotentes, conservación del esquema/datos
comerciales de control, claves foráneas, restricciones, límites de estados,
exclusión de inactivos, protección de los siete endpoints y rechazo de datos
inválidos o intentos de editar stock. Los registros transaccionales de
comprobación se revirtieron; no quedaron insumos de prueba persistidos.
No se abrió ni modificó la base del negocio.

No se ejecutaron suites completas ni pruebas de interfaz. Registro, edición,
búsqueda, filtros y paginación quedan para la revisión manual del propietario.
Sin dependencias nuevas, commits o despliegues.

Pendientes: trazabilidad del stock inicial y movimientos (QENTE-004-C), entradas,
salidas, mermas, Compras/próximos pedidos, proveedores, recetas, lotes,
vencimientos y gestión de catálogos. No se desarrolla ninguno en esta entrega.

## Incorporación posterior — QENTE-005-B

La gestión de categorías de inventario ya utiliza la tabla `categorias_insumo`
existente: listado, creación, renombrado, desactivación y reactivación mediante
`/api/admin/inventario/categorias`. El modal compartido con Productos mantiene
ambos catálogos independientes y actualiza selectores sin recargar la página.
Se rechazan nombres vacíos/duplicados y la desactivación con artículos activos.
No cambian los IDs ni las asociaciones de los artículos.
Detalles y migración: [QENTE-005-B](QENTE-005-B.md).
