# QENTE — Reglas de negocio

Consolidación al 2026-12-02. Fuentes: QENTE-001/002, QENTE-003-A,
QENTE-004-B/C y QENTE-005-A/B/C. Estado de aceptación y despliegue:
[ESTADO_PROYECTO.md](ESTADO_PROYECTO.md).

**Vigente/implementada** describe el comportamiento documentado del código local;
no certifica aceptación integral ni funcionamiento remoto. **Diseño aprobado
futuro** fija orientación, no autoriza implementarla ahora. **Por decidir**
no constituye regla definitiva.

**Orientación aprobada al cierre 2026-12-03:** QENTE se presenta como prototipo
funcional de alta fidelidad, con prioridad en diseño visual, UX y presentación
comercial. No cambia las reglas funcionales/integridad siguientes ni convierte
contenedores pendientes en módulos implementados. Próxima intervención planificada:
[QENTE-008 — Compras](QENTE-008.md), con alcance de ejecución por confirmar.

## 1. Dominios y módulos — decisiones aprobadas

- Producto comercial: lo que se ofrece al cliente. Artículo de inventario:
  lo que se almacena y controla físicamente. Son entidades distintas.
- Categorías comerciales y de inventario son catálogos independientes, aunque
  utilicen un componente de administración común.
- La vitrina sigue diferenciada del sistema administrativo.
- Orden de módulos: Dashboard, Productos, Ventas, Inventario, Proveedores,
  Compras, Recetas, Usuarios y roles, Reportes, Configuración; salida al final.
- Caja, pedidos y despacho se contemplan dentro de Ventas, sin módulos nuevos
  independientes. Costos se distribuyen entre los módulos correspondientes.
- No cargar ejemplos como si fueran datos operativos del propietario.

## 2. Productos comerciales — vigente

Referencias: [005-B](QENTE-005-B.md), [005-C](QENTE-005-C.md).

- Un catálogo comercial, no una tabla/producto duplicado por tamaño.
- Nombre y categoría comercial activa obligatorios al registrar.
- Nuevos productos requieren tipo `directo` o `preparado`; legados sin clasificar
  mantienen `NULL` hasta clasificación explícita.
  Los vínculos/recetas se configuran por presentación desde QENTE-006.
- `estado` activo/inactivo es independiente de `disponible`.
  Inactivos no aparecen en la vitrina ni se agregan a pedidos públicos habilitados.
  Disponibilidad comercial no equivale a existencia física.
- Se permiten destacados y descripción; no inferir stock por estas banderas.
- Baja lógica y reactivación; no eliminación física. Reactivar requiere categoría
  activa y presentación predeterminada activa válida.
- Una imagen por producto; nuevas/modificadas mediante URL HTTP/HTTPS absoluta,
  sin credenciales y hasta 2048 caracteres. Rutas relativas legadas se conservan
  si no cambian. No Base64 nuevo, subida de archivos ni imagen por presentación.
- Listado administrativo filtrado **antes** de paginar en backend; 10 por defecto,
  máximo 50. Mantener búsqueda, filtros, contadores reales y miniaturas lazy.
- El catálogo público conserva su contrato; no se añadió selector público de tamaños.

## 3. Categorías — vigente

Para ambos catálogos, sin mezclar IDs ni asociaciones:

- Nombre obligatorio, máximo 100 caracteres después de normalizar espacios y NFKC.
- Unicidad sin distinguir mayúsculas/minúsculas, incluyendo registros inactivos.
  No se eliminan tildes: nombres sin/con tilde pueden ser distintos.
- Crear, renombrar, desactivar y reactivar; no eliminar físicamente.
- No desactivar con productos/artículos **activos** asociados.
  En Productos se consulta `estado`, no `disponible`.
- Nuevas asignaciones requieren categorías activas; asociaciones históricas
  de inactivos se conservan.
- Renombrar conserva IDs y relaciones. En Productos se actualiza el texto espejo
  `productos.categoria`, necesario para compatibilidad pública.
- No crear categorías implícitas al guardar productos con un nombre no registrado.
- Renombrar «Otros» no debe causar su recreación en cada arranque.
  El comportamiento antiguo de 004-B fue corregido en 005-B.

## 4. Presentaciones comerciales — vigente

Referencia normativa detallada: [005-C](QENTE-005-C.md).

- Gestión dentro de Productos, no otro módulo ni tamaños universales.
- Nombre propio por producto, cantidad/capacidad, unidad existente, precio,
  estado y fechas. Nombres únicos por producto también frente a inactivas.
- Cantidad positiva y finita, hasta `10^12`; en unidades de conteo debe ser entera.
  La unidad de conteo se reconoce según las reglas documentadas en 005-C.
- Un producto activo debe tener al menos una presentación activa y exactamente
  una predeterminada activa propia.
- `productos.presentacion_predeterminada_id` es la fuente única; el indicador
  `predeterminada` de la API se calcula, no se mantiene como otra bandera.
- No desactivar la última activa de un producto activo.
- Desactivar la predeterminada reasigna primero a otra activa de menor ID del
  mismo producto, dentro de una transacción.
- Un producto inactivo puede quedar sin presentación activa y con puntero nulo;
  para reactivarlo debe recuperarse una predeterminada activa.
- Crear/reactivar una presentación asigna predeterminada si falta.
- No trasladar presentaciones entre productos ni eliminarlas físicamente.
- La migración genera Individual, 1 unidad, con precio existente, activa y
  predeterminada para productos sin presentaciones. Es un valor provisional,
  **no** una deducción de tamaño/capacidad real.
- Al registrar un producto se genera su Individual; otras presentaciones se
  administran después desde su edición.
- Rangos y filtros única/múltiples consideran solo presentaciones activas.
  El indicador global cuenta activas de todos los productos registrados,
  incluidos padres inactivos; no confundirlo con cantidad de productos.
- Reglas sobre el producto toman su estado **guardado**, no un cambio pendiente
  del formulario general.

## 5. Precios y operaciones monetarias — vigente

- Precios de presentación no negativos, finitos y con hasta dos decimales.
  Máximo `100000000000` céntimos (S/ 1 000 000 000).
- `precio_centimos` entero es el valor exacto de la presentación.
- `productos.precio REAL` es espejo de la predeterminada, sincronizado por
  triggers; no se edita independientemente en un producto existente.
- Producto inactivo sin predeterminada activa conserva su último precio compatible,
  identificado como tal; no se inventa una nueva presentación para ese caso.
- Precios legados no representables con dos decimales cancelan la migración C;
  no redondear silenciosamente.
- Precios/snapshots históricos de pedidos no se reescriben al cambiar catálogo.
- El backend de pedidos recalcula precios desde SQLite y guarda pedido/items
  transaccionalmente; importes enviados por el carrito no son autoridad.
- Pedidos históricos y espejo comercial continúan en REAL. No afirmar una
  migración monetaria general de todo el sistema.
- Costo unitario de inventario no equivale al precio comercial ni está migrado
  a céntimos; puede ser `NULL` si no se informó.

## 6. Inventario y artículos — vigente

Referencias: [004-B](QENTE-004-B.md), [005-A](QENTE-005-A.md),
[005-B](QENTE-005-B.md).

- UI usa «artículos»; tablas/endpoints conservan `insumos`. No existe otro almacén.
- Alta, edición, consulta, búsqueda, filtros, paginación de 10 en UI, indicadores,
  desactivación lógica confirmada y reactivación. Todos/Activos/Inactivos; inactivos
  grises conservan existencias, costos, relaciones e historia.
- Alta permite `stock_inicial`; edición **no** ajusta stock actual.
  Backend rechaza `stock_actual` en registro/edición y `stock_inicial` en edición.
- Stock actual/mínimo y costo informado: números finitos entre 0 y `10^12`;
  admiten decimales y se almacenan como REAL. No imponer ahora la restricción
  de enteros de las presentaciones a todas las cantidades de inventario.
- Categoría activa, unidad existente, textos y relaciones válidos.
- Indicadores, alertas, selectores operativos y movimientos nuevos excluyen
  inactivos; listado administrativo e historial permiten consultarlos.
  Reactivar exige categoría activa. No borrar físicamente artículos/movimientos.
- La UI no muestra/edita imágenes de artículos desde 005-A. El campo histórico
  `imagen_url` se conserva y reenvía al editar para evitar que un PUT lo vacíe.
  Esto no recupera imágenes perdidas anteriormente ni implementa control de concurrencia.
- No crear artículos de ejemplo ni tomar los productos de la carta como insumos.

### Unidades y costos — vigente en QENTE-004-C

Catálogo existente: kilogramo (`kg`), gramo (`g`), litro (`l`), mililitro (`ml`),
unidad (`ud`). Referencias por ID; no renombrar o recrear IDs arbitrariamente.
Cada artículo define su base propia; **no se imponen g/ml**. Conversión central
kg↔g, l↔ml, ud↔ud. No convertir entre masa, volumen y cantidad sin equivalencia
específica aprobada (ninguna implementada). Sin cajas/paquetes/botellas.
Los demás módulos deberán convertir a la base antes de afectar stock/costos.
Cambio de base convierte stock/mínimo y costo inversamente, sin reinterpretarlos;
bloquea incompatibilidad, pérdida decimal representable y límites excedidos.
Mínimo/costo se envían en base anterior sin cambiarlos simultáneamente; otra
corrección se guarda después. Historial conserva su propia base snapshot.
No hay gestor de unidades.
Capacidad comercial de una presentación no representa un consumo físico.

Costo expresado por unidad base; `NULL` desconocido, no gratuito; cero sí es un
costo informado. Valor de existencias = stock × costo, desconocido si falta costo.
Aritmética decimal intermedia sin redondeos prematuros; persiste REAL, con rechazo
de escrituras que perderían precisión decimal. No se aprobó costo promedio ponderado.

### Movimientos, ajustes y mermas — vigente en QENTE-004-C

- Toda afectación de stock y movimiento comparten transacción; stock no negativo.
  La edición general no ajusta stock (salvo conversión física equivalente de base).
- Stock inicial se registra incluso si es cero. Artículos legados reciben saldo
  de apertura con stock/costo vigentes, sin duplicar existencias ni inventar historia.
- Tipos centrales: stock inicial, entrada, salida, ajuste positivo/negativo, merma;
  saldo de apertura exclusivamente de migración. Entrada ordinaria corresponde
  a recepción de Compras: no hay flujo comercial paralelo en Inventario.
- Mermas y ajustes requieren cantidad positiva, unidad compatible, motivo y
  confirmación UI. Merma: Vencimiento, Derrame, Deterioro, Rotura, Error de
  preparación, Otros; observación opcional.
- Cada movimiento conserva cantidades/unidades ingresadas y base, saldos,
  costos aplicados disponibles, motivo/observación, fecha UTC, responsable y origen.
  No se edita ni borra; cambios económicos posteriores no reescriben snapshots.
- Clave de operación única y huella impiden duplicación en reintentos idénticos;
  reutilizar clave con datos/responsable/origen distintos da conflicto.
- Historial operativo por artículo, tipo y rango de días UTC, descendente, 10 por
  página. Análisis económicos/gráficos de pérdidas pertenecen a Reportes.
- Acciones rápidas: entradas → Compras, consultar mermas → Reportes, proveedores
  → Proveedores; registro de merma, ajuste e historial permanecen en Inventario.
  Destinos no implementados muestran pendiente, nunca operaciones ficticias.

Contrato y límites técnicos: [QENTE-004-C](QENTE-004-C.md). Implementación local
pendiente de validación funcional/visual y aceptación del propietario.

### Estados y alertas — vigente

Una expresión central en `server/services/inventario.js` determina:

| Condición | Estado |
|---|---|
| Stock igual a cero, incluso con mínimo cero | Sin stock |
| Stock positivo menor que el mínimo | Stock bajo |
| Stock positivo igual o superior al mínimo | En stock |

Actividad lógica y estado de stock son conceptos distintos. Alertas excluyen
inactivos, no duplican artículos y muestran hasta 10 por última actualización.
No son historial de movimientos. Los filtros del listado no cambian indicadores
globales. Dashboard/Notificaciones futuros deberán reutilizar la misma lógica;
su integración completa aún no existe.

## 7. Autenticación y pedidos públicos — vigente

- Login del navegador por usuario/contraseña con rol actual único `superadmin`.
  No registro público ni gestión implementada de usuarios/roles.
- Contraseña con scrypt y sal; sesiones con identificador aleatorio, hash en
  SQLite y vencimiento fijo a 8 horas. Sin renovación por actividad.
- Cookie HttpOnly, SameSite=Strict y Secure en producción; logout invalida sesión.
- Validación de origen, JSON en POST de autenticación, límite de 5 intentos por IP
  en 15 minutos, contador en memoria. No considerarlo control multiinstancia.
- Cuenta inicial solo si no existe ningún administrador. Configurar credenciales
  fuertes antes de publicarla; cambiar variables después no reemplaza su contraseña.
  Recuperación/cambio de contraseña no están implementados como módulo.
- ADMIN_TOKEN se mantiene solo como alternativa para integraciones, no se requiere
  para una sesión válida. No restaurar el login por token en localStorage.
- Mantener autorización de `/api/admin/*` y de cambio de estado de pedidos.
- **Pedidos públicos deshabilitados** por defecto y por decisión actual.
  Su reactivación requiere alcance explícito; valor exacto `PEDIDOS_PUBLICOS=true`.
  No basta ocultar botones: backend debe impedir creación cuando están desactivados.
- Carrito/checkout y gestión histórica se conservan sin convertirlos en nuevo POS.
- Consulta pública por ID de pedido conserva un riesgo histórico de enumeración/
  datos personales documentado en 001; no darlo por corregido sin intervención.

## 8. Recetas y vinculación comercial — vigente en QENTE-006

Referencia: [QENTE-006](QENTE-006.md), implementación local pendiente de validación
manual y aceptación del propietario.

- Venta directa: cada presentación vincula exactamente un artículo activo,
  cantidad consumida y unidad compatible; varias presentaciones pueden compartir
  artículo con cantidades diferentes. Gestión desde Presentaciones en Productos.
- Preparado: una receta activa por presentación, al menos un ingrediente (máximo
  técnico 100), sin duplicar artículos ni productos por tamaños.
- No se permiten recetas en directo ni vínculos directos en preparado. Cambio de
  tipo exige desactivar primero composiciones incompatibles; no se borran.
- Cantidades positivas, finitas, hasta 10^12; conteo entero, también al convertir
  a base. Artículos/presentaciones activos al guardar/activar, sin exigir stock.
- Cantidad/unidad ingresadas se conservan. Equivalencias y costos se calculan
  con el servicio central y base/costo vigentes de Inventario, sin cambiar su base,
  crear stocks o costos duplicados ni redondear prematuramente.
- Costo faltante → costo total incompleto/desconocido, no cero. Precio comercial
  solo se modifica en Productos. Diferencia y margen bruto son estimados, no
  utilidad neta; precio cero no tiene margen porcentual calculable.
- Copiar composición entre presentaciones del mismo preparado crea un borrador
  independiente, no modifica el origen y requiere guardar en destino.
- Editar conserva revisión anterior e ingredientes; baja/reactivación lógica.
  Sin DELETE ni sobrescritura de detalles históricos. Control de revisión esperada
  previene guardado sobre versión obsoleta.
- Presentaciones/productos/categorías o artículos inactivos invalidan el uso
  operativo de composición activa. Mostrar pendientes, desactivadas e inválidas,
  sin reparar/borrar automáticamente relaciones.
- Crear/editar/copiar/desactivar/reactivar **no modifica existencias ni movimientos**.
  Operación interna obtiene consumos/costos por presentación para Ventas futura,
  sin descuento, reserva ni integración comercial ejecutada.
- Módulo Recetas: búsqueda/filtros producto/categoría/configuración, 10 por página,
  incluye preparados sin receta. Desde Recetas se abre el producto asociado.

## 9. Diseño aprobado futuro — no implementado ni habilitado por este documento

Orientaciones de [003-A](QENTE-003-A.md), a desarrollar con alcance autorizado:

- **Vinculaciones/recetas:** implementadas por presentación en 006; no implican
  descuento comercial ni implementación de Ventas.
- **Existencias únicas:** un artículo puede ser ingrediente y venta directa sin
  crear stocks separados por uso comercial.
- **Compra/recepción:** presentaciones de compra independientes de venta; una
  orden no aumenta stock, solo la recepción física.
- **Unidades/movimientos:** la orientación histórica de base universal g/ml quedó
  sustituida por base propia del artículo en 004-C. Conversiones y movimiento
  central ya implementados; recepción/consumo integrados siguen pendientes.
- **Ventas:** consumo de inventario, pagos, caja y despacho dentro de Ventas.
- **Costos/rentabilidad:** adquisición en Compras, costo unitario en Inventario,
  preparación en Recetas, precios en Productos y márgenes/pérdidas en Reportes.
- Considerar posteriormente envases abiertos/cerrados, lotes y vencimientos.

### Proveedores y catálogo de abastecimiento — QENTE-007

Implementación local pendiente de aceptación: [QENTE-007](QENTE-007.md).
Proveedor informal válido con nombre y al menos una modalidad independiente:
presencial/domicilio/en línea. Documento, contacto, dirección y demás datos son
opcionales. Ocultar modalidades conserva datos; borrarlos exige confirmación.
Observaciones solo informativas, nunca restricciones automáticas.

Ofertas relacionan artículos existentes y unidades compatibles; no crean artículos
ni presentaciones comerciales. Un proveedor admite múltiples artículos y múltiples
presentaciones por artículo; distintos proveedores pueden ofrecer el mismo artículo.
Nombre de presentación único normalizado por proveedor/artículo, incluso inactivo.
Documento único por tipo+número cuando se informa; nombres de proveedor no únicos.

Cantidad positiva/finita y conversión centralizada; conteos enteros donde corresponde.
Precio referencial nullable en céntimos, desconocido distinto de cero, dos decimales
y tope central. Fecha del precio asignada por servidor al cambiarlo; equivalente por
unidad base calculado, no segundo precio editable. Sin rangos/promedios ni historial
de cotizaciones. Unidades y IDs de Inventario existentes, sin duplicar almacenes.

Disponibilidad efectiva requiere proveedor/artículo/oferta activos y conversión
válida. Desactivar proveedor conserva ofertas; reactivarlo no reactiva las bajas
individuales. Relaciones conservadas, sin eliminación física ni traslado de oferta
a otro proveedor/artículo. Ediciones con versión esperada; conflictos requieren reabrir.
Solo se crean ofertas nuevas con proveedor/artículo activos.

Ninguna operación de Proveedores cambia existencias/costos de Inventario, Recetas
o precios de venta. Catálogo = referencia; Compras = adquisición real;
Inventario = existencias/costo vigente; Recetas = preparación; Productos = venta;
Reportes = análisis histórico. Compras guardará su snapshot y permitirá adquisiciones
sin oferta previa; no está implementado aquí. Valoración se definirá en QENTE-008.

## 10. Propuestas y decisiones por definir

004-C aprueba las conversiones iniciales, no redondeo prematuro, mermas, ajustes,
trazabilidad y prohibición de stock negativo descritas arriba.
Siguen por definir método de valoración de compras a diferentes precios,
anulaciones y devoluciones, reservas, cierres de caja, nuevos permisos o auditoría.
Definirlas con el propietario en la intervención correspondiente.

La adopción futura de PostgreSQL y una migración monetaria integral están
pospuestas, sin plan de ejecución autorizado. No crear funcionalidad basándose
en ejemplos ilustrativos de recetas, bolsas, botellas o productos de los informes.
