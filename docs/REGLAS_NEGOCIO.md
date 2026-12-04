# QENTE — Reglas de negocio

Consolidación al 2026-12-03, incluyendo QENTE-008-B/C, QENTE-008-FIX-01 y
QENTE-UI-008-A. Fuentes: QENTE-001/002, QENTE-003-A, QENTE-004-B/C y
QENTE-005-A/B/C. Estado de aceptación y despliegue:
[ESTADO_PROYECTO.md](ESTADO_PROYECTO.md). Esta es la fuente normativa de las
reglas comerciales; los informes solo las aplican o documentan.

**Vigente/implementada** describe el comportamiento documentado del código local;
no certifica aceptación integral ni funcionamiento remoto. **Diseño aprobado
futuro** fija orientación, no autoriza implementarla ahora. **Por decidir**
no constituye regla definitiva.

**Orientación vigente QENTE-008-B/C:** QENTE se presenta como MVP
de alta fidelidad visual, con prioridad en diseño visual, UX y presentación
comercial. No cambia las reglas funcionales/integridad siguientes ni convierte
contenedores pendientes en módulos implementados. Compras tiene implementación
local en [QENTE-008-B/C](implementaciones/QENTE-008-BC.md), pendiente de validación manual.

## 1. Dominios y módulos — decisiones aprobadas

### Plan maestro aprobado — 2026-12-03 (prevalece sobre pendientes históricos)

- Fases autorizadas: 009-B/C/D, 011-B/C y 012-B, secuenciales. Usuarios/roles y
  Configuración siguen demostrativos. UI-FINAL no autorizado.
- POS registra pedidos modernos con snapshots comerciales y composición
  congelada. Reserva persistente al registrar; disponible = físico − reservas.
  No sobrecomprometer stock ni invadir reservas con mermas/ajustes.
- Consumo exclusivamente al confirmar entrega completa; captura CPP aplicado y
  costo histórico por artículo/origen/detalle, sin revaloración retroactiva.
  Solapamientos ingrediente/complemento bloquean registro hasta corregir
  configuración; no cantidades predeterminadas ni deduplicación automática.
- Entrega/pago independientes; finalización automática al entregar y pagar.
  Cancelado sin obligaciones va a historial, devolución pendiente sigue operativo.
- Una caja física y una sesión activa; apertura explícita (cero permitido), cobro
  completo por pedido/método, efectivo y digitales separados. Saldo inicial no
  es ingreso comercial; compras no son egresos sin pago efectivo.
- Cancelación con motivo: libera reservas no consumidas, mantiene costos/consumos
  de entregas; merma solo por pérdida explícita sin duplicar consumo. Pagado
  cancelado exige devolución efectiva completa vinculada a cobro/sesión actual.
- Comprobante interno no tributario al pagar, PDF original BLOB SQLite; fallo de
  emisión no revierte ni repite cobro, emisión reintentable única. Sin SUNAT.
- Venta reconocida al finalizar comercialmente, por fecha de finalización;
  entregas/cobros separados, sin ventas canceladas vigentes. Rentabilidad solo
  con costos históricos correspondientes, incompleta si faltan, no utilidad neta.
- Analítica compartida Reportes/Dashboard, todos los registros filtrados, calendario
  empresarial America/Lima, exportación completa. Desconocido no equivale a cero.
- Fuera MVP: parciales/combinados, descuentos avanzados, más cajas, horarios
  laborales, integraciones bancarias. Implementación efectiva por fase en ESTADO.

**Aplicación local 011-C/012-B:** anulación excluye la venta vigente del período
original de finalización; devolución se registra por fecha efectiva sin volver
a restar una venta ya anulada. Consumo conservado de anuladas se expone como
pérdida separada, no COGS de ventas vigentes ni merma adicional.
Comparación anterior por igual número de días, semana inicia lunes, Lima.
La ausencia de base anterior o base cero no produce porcentaje automático.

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

Referencias: [005-B](implementaciones/QENTE-005-B.md), [005-C](implementaciones/QENTE-005-C.md).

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

Referencia normativa detallada: [005-C](implementaciones/QENTE-005-C.md).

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

Referencias: [004-B](implementaciones/QENTE-004-B.md), [005-A](mejoras-visuales/QENTE-005-A.md),
[005-B](implementaciones/QENTE-005-B.md).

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
de escrituras que perderían precisión decimal. **Evolución 008-B/C:** promedio
ponderado móvil aprobado; única aproximación final del costo a REAL, según §9.1.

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

Contrato y límites técnicos: [QENTE-004-C](implementaciones/QENTE-004-C.md). Implementación local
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

Referencia: [QENTE-006](implementaciones/QENTE-006.md), implementación local pendiente de validación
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

Orientaciones de [003-A](implementaciones/QENTE-003-A.md), a desarrollar con alcance autorizado:

- **Vinculaciones/recetas:** implementadas por presentación en 006; no implican
  descuento comercial ni implementación de Ventas.
- **Existencias únicas:** un artículo puede ser ingrediente y venta directa sin
  crear stocks separados por uso comercial.
- **Compra/recepción:** presentaciones de compra independientes de venta; una
  orden no aumenta stock, solo la recepción física.
- **Unidades/movimientos:** la orientación histórica de base universal g/ml quedó
  sustituida por base propia del artículo en 004-C. Conversiones y movimiento
   central ya implementados; recepción completa integrada en 008-B/C; consumo
   comercial por Ventas sigue pendiente.
- **Ventas:** consumo de inventario, pagos, caja y despacho dentro de Ventas.
- **Costos/rentabilidad:** adquisición en Compras, costo unitario en Inventario,
  preparación en Recetas, precios en Productos y márgenes/pérdidas en Reportes.
- Considerar posteriormente envases abiertos/cerrados, lotes y vencimientos.

### Proveedores y catálogo de abastecimiento — QENTE-007

Implementación local pendiente de aceptación: [QENTE-007](implementaciones/QENTE-007.md).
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
Reportes = análisis histórico. Compras conserva snapshots y permite adquisiciones
sin oferta previa en 008-B/C; no cambia el catálogo referencial.

### 9.1. Compras y recepción — QENTE-008-B/C

Autorizado e implementado localmente, pendiente de validación manual:
[QENTE-008-BC](implementaciones/QENTE-008-BC.md). MVP de alta fidelidad visual, no simulador.

- Una compra pertenece a un proveedor activo y contiene de 1 a 200 líneas de
  artículos activos. Búsqueda por proveedor/artículo; sin oferta previa se admite
  presentación personalizada y unidad existente compatible. No se crean ofertas
  ni se actualizan sus precios. No se crean nuevas unidades ni stocks separados.
- Cada línea registra presentación, contenido y unidad por presentación, número
  de presentaciones adquiridas, cantidad física, equivalencia base, precio real,
  subtotal y observación. Conteos físicos enteros cuando corresponde. Cantidades
  finitas positivas hasta 10^12, conversiones centrales y guardas de precisión.
- Si se selecciona oferta: validar proveedor/artículo/disponibilidad y versión
  vigente al guardar. Precio referencial sirve como valor real inicial editable;
  las diferencias no bloquean la compra. Sin referencia se exige precio real
  explícito: desconocido no es cero. Personalizar contenido/unidad/presentación
  desvincula la oferta; no altera el catálogo ni conserva una referencia engañosa.
- Precios reales/referenciales y subtotales/total se almacenan en **céntimos
  enteros**, reutilizando `importes.js` (máximo S/ 1 000 000 000 por precio/compra).
  Hasta dos decimales en precios. Subtotal = cantidad de presentaciones × precio;
  si produce fracciones de céntimo se rechaza y se solicita ajustar cantidad o
  precio, nunca redondear silenciosamente.
- Estados internos `pendiente`, `recibida`, `cancelada`; etiqueta final **Recibido**.
  Registrar crea pendiente sin afectar Inventario. Desde FIX-02 se reciben líneas
  completas independientemente; la compra permanece Pendiente hasta recibir todas.
  Edición comercial/cancelación solo sin recepciones confirmadas. Sin eliminación
  física, devoluciones ni reversión autorizada; comprobantes actualizables aparte.
- Registrar y recibir comparte **una única transacción** para cabecera, líneas,
  entradas, valoración, estado y clave idempotente. Recibir una pendiente hace
  lo mismo sobre el registro existente. Desde FIX-02, la unidad indivisible es
  cada línea seleccionada: no hay cantidades parciales dentro de ella. Cualquier
  impedimento o fallo revierte toda la confirmación seleccionada, sin efectos
  parciales; otras confirmaciones anteriores permanecen intactas.
- Proveedor/artículos deben seguir activos al recibir. No se exige que la oferta
  histórica permanezca activa o conserve su precio. La recepción convierte la
  cantidad física guardada a la **base actual** del artículo; conserva la base
  original de la compra y la base aplicada al recibir por separado.
- Snapshots propios de nombre/documento/notas de proveedor, artículo, unidades,
  oferta/version/fecha/notas/precio referencial y precio real. Cambios posteriores
  de catálogos no reescriben compras. Edición explícita solo antes de recibir
  sustituye sus líneas/snapshots; tras la primera recepción la compra conserva
  íntegros sus datos comerciales, IDs y total original.
- Responsable del registro/última modificación/recepción/cancelación procede del
  servidor. Instantes de operación UTC, fecha de compra como día comercial sin
  zona. Resumen mensual según calendario de Perú y fecha de compra; cuenta todas
  las compras del mes y excluye canceladas **solo del importe**. Pendientes y
  recibidas son indicadores globales, no afectados por los filtros del listado.
- Idempotencia por clave + solicitud normalizada + responsable: mismo intento
  devuelve compra existente; clave con otros datos da conflicto. Estado/versionado
  y clave única de entradas impiden dobles recepciones incluso con claves nuevas.

#### Política de valoración expresamente aprobada

**Presentación autorizada (UI-COSTOS-01):** costos unitarios/promedios con un
máximo habitual de cuatro decimales e importes con dos, sin reducir la precisión
interna/almacenada ni reutilizar lo redondeado al calcular o editar. Costos
desconocidos, cero y positivos diminutos se distinguen. El costo ponderado de las
existencias se denomina **Costo promedio unitario**. No cambia la fórmula siguiente.

El propietario autorizó el **costo promedio ponderado móvil**, incluyendo sus
condiciones de costo desconocido y aproximación final, durante QENTE-008-B/C:

`costo posterior = (stock anterior × costo anterior + importe real recibido) /
(stock anterior + cantidad recibida en unidad base)`

1. Convertir primero las cantidades físicas a la unidad base actual. Agrupar
   todas las líneas seleccionadas del mismo artículo: el promedio no depende del
   orden de sus presentaciones dentro de **esa confirmación**. Confirmaciones
   posteriores utilizan el stock/costo vigente en ese instante.
2. Stock anterior positivo y costo `NULL`: **bloquear toda la recepción**.
   Informar el artículo y pedir completar su costo por unidad base en Inventario
   con sustento real antes de reintentar. No asumir cero ni sobrescribir por el
   último precio. No corregir automáticamente existencias para eludir el bloqueo.
3. Stock anterior cero: usar importe recibido / cantidad recibida, incluso si
   el costo anterior era desconocido. Costo conocido cero sí participa como cero.
4. Numeradores/productos/sumas de valoración se calculan con fracciones BigInt
   exactas a partir de los decimales guardados y los céntimos. Sin redondeos
   intermedios; solo el cociente final se aproxima al REAL existente, sin fijar
   dos decimales para costos. Rechazar no finitos, límites o subdesbordamiento.
   No equivale a migrar SQLite a decimal arbitrario.
5. Stock, movimientos, costo nuevo, snapshots de valoración y estado comparten
   transacción. Movimientos de entrada conservan **costo de adquisición**, importe
   real y origen de compra; la valoración conserva costo previo y promedio nuevo.
   Ningún movimiento/compra anterior se recalcula o reescribe.
6. Compatibilidad de lectura/operaciones económicas con costos REAL periódicos:
   productos de costo en movimientos/Recetas y sumas económicas de Recetas
   admiten aproximación únicamente de su resultado REAL. Cantidades, conversiones
   y saldos mantienen las guardas estrictas; esto no modifica precios de venta.

### 9.2. Adquisición — FIX-01 con evolución aprobada FIX-02

FIX-02 sustituye expresamente la separación por modalidad/plazo y la recepción
completa por compra de FIX-01, conservando CPP, integridad y céntimos.
Informe vigente: [QENTE-008-FIX-02](incidencias/QENTE-008-FIX-02.md).
Aceptación integral de 008-B/C y correcciones pendiente del propietario.

- Pantalla principal solo indicadores/filtros/listado/gestión. Adquisición,
  edición, consulta y recepción en formularios independientes, con contexto del
  listado conservado. Artículo siempre como punto de partida; proveedor es filtro
  opcional, no requisito inicial. Compra manual sin oferta sigue permitida.
- Ofertas del mismo artículo se comparan por costo equivalente en la misma base,
  precio de presentación, días estimados de entrega a domicilio o nombre de
  proveedor, antes de paginar. Cinco artículos, cinco ofertas y cinco líneas
  visibles por página; el borrador contiene todos sus elementos.
- Filtrar proveedor/modalidad/rango de precio no elimina líneas. Precios y tiempos
  desconocidos se distinguen de cero y se ordenan detrás de conocidos; los rangos
  de precio solo incluyen precios conocidos. No interpretar texto libre como días.
- Modalidades existentes: `presencial` (Presencial), `domicilio` (A domicilio),
  `en_linea` (Online). Elegir por línea una modalidad habilitada del proveedor y
  compatible con la oferta cuando corresponda; validar también en backend.
  Presencial informa recojo/dirección/horario sin prometer disponibilidad
  inmediata; Online muestra canal cuando existe, sin integración externa.
- Oferta admite `entrega_estimada_dias` opcional, numérico finito no negativo
  (0..10^12; decimales admitidos), aplicable a domicilio. NULL desconocido, cero
  informado: ninguno confirma recepción. El dato de oferta no reescribe compras
  anteriores ni supone modificación de precio referencial.
- Selección por oferta/presentación, no por artículo: incorporar una presentación
  no selecciona todas las del artículo. No repetir una oferta como líneas; cambiar
  su cantidad desde las líneas. La selección persiste al buscar/filtrar/paginar.
  Personalizar nombre/contenido/unidad desvincula oferta y referencia; no la edita.
- Un borrador admite varios proveedores. Al confirmar genera **una compra por
  proveedor dentro de la operación**. Artículos, presentaciones, modalidades y
  plazos distintos se conservan en sus líneas, sin separarlas en otras compras
  ni tablas por modalidad. No fusionar compras históricas.
  Una compra continúa teniendo un solo proveedor, código, comprobante, estado
  e historial propios. No se transforma el modelo en compra multiproveedor.
- Cada grupo tiene comprobante opcional; observaciones generales del borrador se
  registran en sus compras. No nuevos campos de notas por línea; las notas
  históricas existentes se conservan, incluso al editar.
- Máximo 50 grupos y 200 líneas por adquisición. Límites monetarios previos por
  compra, importes en céntimos y total agregado entero seguro. No sumar cantidades
  de unidades incompatibles. Mostrar explícitamente número de compras a generar.
- Registro de todos los grupos y recepciones seleccionadas en una sola transacción.
  Cualquier fallo revierte cabeceras, líneas, movimientos, costos y vínculos del
  lote. Reintento con clave/huella/responsable idénticos devuelve compras existentes;
  clave con otros datos da conflicto. No reintentar con una clave nueva si el
  resultado es incierto.
- Registrar y confirmar recepción requiere elegir líneas físicamente recibidas;
  inicialmente ninguna marcada. Las no elegidas o con recepción impedida se
  registran pendientes. No marcar recibidas compras futuras por modalidad/plazo.
  Cada recepción revalida stock/costo/CPP; la finalización no genera otra entrada.
- Snapshots: modalidad, plazo y condiciones de adquisición **por línea**
  al registrar. Compras antiguas conservan NULL/`{}` donde no registraron esos datos;
  no se inventan modalidades, plazos ni canales históricos. Historial usa sus
  snapshots, nunca el precio actual de la oferta. Datos comerciales recibidos
  permanecen inmutables.
- Edición de una compra conserva un único grupo. Para dividir una adquisición en
  varias compras se registra un borrador nuevo, no se desdobla historia existente.
  Legados sin modalidad exigen elegirla al confirmar edición, no al consultarlos.

### 9.3. Recepción progresiva y comprobantes — QENTE-008-FIX-02

Reglas expresamente aprobadas por el propietario, 2026-12-03:

- Cada línea confirmada admite como máximo una entrada, con identificación y
  unicidad persistentes; nunca depender solo de casillas/botones. Reenvío,
  concurrencia, recarga u otra sesión no repiten stock/costo. Recepción,
  movimiento, responsable/fecha, valoración y estado comparten transacción.
- Compra Pendiente mientras quede una línea pendiente; Recibido solo con todas.
  Mostrar progreso. No crear otra compra al recibir ni duplicar importes al
  contabilizar recepciones. Acción **Confirmar recepción**.
- Número/referencia, JPG/JPEG/PNG/PDF son comprobantes opcionales; adjuntar/
  consultar/descargar protegidos administrativamente y con almacenamiento
  persistente incorporado al respaldo. Se pueden añadir después de registrar,
  incluso recibida, sin modificar importes, cantidades, costos o movimientos.
  Límites y controles técnicos en Arquitectura.
- Migración histórica conservadora e idempotente: vincular únicamente movimientos
  existentes verificados, sin nuevas entradas ni reconstrucción de costos. Ante
  inconsistencias detener y notificar, no reparar automáticamente.

### 9.4. Ventas — decisiones aprobadas en QENTE-009-A-FIX-01

2026-12-03. Consolidación **visual/documental** autorizada sobre 009-A, no ventas
persistentes, pagos reales o consumos. [Informe](mejoras-visuales/QENTE-009-A-FIX-01.md).

**Aprobado por el propietario:**
- Cafetería pequeña, una sola caja física y equipo reducido. POS independiente
  amplio, categorías comerciales existentes, catálogo real y pedido en memoria.
  Estados operativos de pedido: **Pendiente, Entregado, Cancelado**, separados
  del estado del pago. Se podrá cobrar antes o después de entregar; «Registrar
  y cobrar» / «Registrar pedido» pertenecen al mismo futuro modelo de pedido.
  No exigir registrar etapas manuales de preparación. No alterar estados/datos
  históricos destructivamente al simplificar la interfaz.
- Complementos obligatorios de servicio para productos determinados: bebidas
  calientes contemplan azúcar blanca, azúcar rubia y stevia; frías, además,
  sorbete. No asignar complementos de bebidas automáticamente a alimentos/otros.
  Deben usar artículos reales de Inventario y cantidades configurables según
  unidades vendidas, formar parte del costo comercial, no cobrarse como productos
  independientes y descontarse cuando corresponda según la futura regla de consumo.
- Derrame/deterioro/pérdida durante preparación: el pedido puede seguir Pendiente
  mientras se rehace. La pérdida será una merma vinculada al pedido, no otro
  estado. Evitar consumos duplicados, descontar complementos no perdidos,
  cancelaciones innecesarias o alteración incorrecta de costos históricos.
- Caja principal: estado, fondo inicial, efectivo esperado/declarado, ingresos/
  egresos, métodos, movimientos, apertura/cierre y diferencia; no asumir fondo
  cero. Historial operativo tabular conservado, distinto de analítica de Reportes.
- Ventas futuras deben conservar costos históricos aplicados, conforme a §10;
  la implementación exacta no se decide ni ejecuta en este diseño.

**Propuestas y reglas todavía pendientes; no implementar ni fijar en código:**
- Perfiles reutilizables de complementos gestionados en Recetas y asociados a
  presentaciones comerciales: propuesta técnica, no arquitectura aprobada.
  Dos sobres de **cada** endulzante/bebida y un sorbete/bebida fría son cantidades
  preliminares, no valores definitivos ni predeterminados implementados.
- Apertura semiautomática al primer intento de cobro sin sesión: confirmar fondo
  inicial conservando pedido; propuesta funcional pendiente.
- Momento exacto del descuento de inventario, reservas de pendientes, cancelación
  antes/después de preparación, devoluciones de pagos, integración de mermas,
  configuración de perfiles, sesiones/apertura/cierre de caja y diseño de
  snapshots/costos históricos por venta. Requieren autorización específica.

### 9.5. Evolución autorizada — QENTE-009-FIX-02

- POS en Pedido/Confirmación/Registro; Pedidos actuales sustituye despacho,
  tabular y compacto. Entrega Pendiente/Entregado/Cancelado y pago Pendiente de
  pago/Pagado/Reembolsado independientes. Finalización automática solo entregado
  y completamente pagado; pasa a historial. Cancelados con devolución pendiente
  permanecen identificados. Cobrar/entregar no duplican pedido. Implementación
  persistente/financiera pendiente: los registros antiguos sin pago no se
  clasifican como cobrados, adeudados o finalizados por inferencia.
- Registro exitoso futuro conserva operación, cierra formulario y libera POS;
  registra+cobra permanece actual si falta entregar. Hoy no se simula ese éxito.
  Comprobante interno sin validez tributaria solo desde operación confirmada;
  mientras no exista registro de venta, únicamente plantilla sin emisión/PDF/
  impresión definitivos, sin SUNAT.
- Complementos ahora se configuran explícitamente dentro de Recetas por ID de
  categoría comercial e ID interno de artículo real, con cantidad/unidad por
  producto, activación/desactivación y sin duplicados activos categoría/artículo.
  Dos sobres por endulzante siguen siendo referencia configurable, no semillas
  ni valores fijados. Alimentos no heredan relaciones por su nombre.
- Multiplicar por unidades comerciales vendidas y consolidar artículos en bases
  compatibles. Diferenciar preparación y servicio; no elevar precio al cliente,
  incluir costo comercial/disponibilidad y conservar snapshots en futura venta.
  Si hay un artículo en ambas composiciones, señalar y revisar, sin elegir una
  deduplicación automática ni modificar recetas existentes.
- Persistencia autorizada **solo para configuración de complementos**.
  Resolución/previsión no reserva, descuenta o genera movimientos; momento
  definitivo de consumo, pagos, reversiones y seguridad efectiva nuevos pendientes.
  CPP vigente sin cambios. Informe: [009-FIX-02](implementaciones/QENTE-009-FIX-02.md).

## 10. Responsabilidades operativas y analíticas — diseño aprobado

Decisión del propietario, 2026-12-03; **planificación futura, no implementación**:

- Inventario, Productos, Proveedores, Compras, Recetas y Ventas mantienen
  interfaces compactas, funcionales y orientadas a la operación cotidiana.
  No saturarlos con estadística propia de Reportes.
- **Reportes** centralizará la convergencia histórica, económica y analítica,
  aprovechando toda información útil real disponible y sus fuentes existentes,
  sin duplicaciones. Lista preliminar, no limitativa: historiales de ventas y
  compras; movimientos, valoración, rotación y disponibilidad de inventario;
  historial de costos y evolución de precios de adquisición; comparación de
  proveedores; mermas/pérdidas; costos de recetas y rentabilidad de productos;
  márgenes/ganancias brutas; métodos de pago; movimientos/diferencias de caja;
  actividad operativa de usuarios; comparaciones entre periodos y tendencias
  comerciales. Cada futura planificación deberá verificar qué datos existen;
  los no registrados requieren alcance autorizado, nunca datos simulados.
- **Dashboard** será el último módulo funcional: visión ejecutiva amplia con
  información de todos los módulos y acceso a Reportes. No cambia su posición
  en el menú. Orden de desarrollo y pendientes en ESTADO_PROYECTO.
- **Historial de costos:** no agregar paneles históricos a Inventario; en el
  futuro, solo una acción rápida «Historial de costos» hacia Reportes.
  Conservar precisión interna y formato visual UI-COSTOS-01. Las futuras ventas
  deberán guardar los costos históricos aplicados al momento de cada operación,
  sin sustituirlos después por el costo vigente.
- Alternancia gráfica/tabular exclusivamente en Reportes y Dashboard; sus
  principios visuales están en DISENO_VISUAL. Nada de esto autoriza iniciar
  módulos, historiales o nuevos registros automáticamente.

## 11. Propuestas y decisiones por definir

004-C aprueba las conversiones iniciales, no redondeo prematuro, mermas, ajustes,
trazabilidad y prohibición de stock negativo descritas arriba.
Valoración de Compras definida en §9.1. Siguen fuera de alcance anulaciones de
recibidas/devoluciones, reservas, cierres de caja, nuevos permisos o auditoría avanzada.
Definirlas con el propietario en la intervención correspondiente.

La adopción futura de PostgreSQL y una migración monetaria integral están
pospuestas, sin plan de ejecución autorizado. No crear funcionalidad basándose
en ejemplos ilustrativos de recetas, bolsas, botellas o productos de los informes.
