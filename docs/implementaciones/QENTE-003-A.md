# QENTE-003-A — Arquitectura y navegación administrativa

## Alcance y estado actual

Actualización estructural y visual sobre QENTE-003, conservando el inventario
funcional de QENTE-004-B. Este documento es la referencia vigente para la
distribución administrativa; QENTE-003 y QENTE-004-A describen etapas anteriores.

No se modificaron backend, SQLite, endpoints, autenticación ni vitrina. No se
reactivaron pedidos públicos. No se agregaron funcionalidades de negocio, datos
de ejemplo, dependencias, commits o despliegues.

## Distribución y responsabilidades

La sidebar presenta exactamente este orden. «Cerrar sesión» permanece abajo,
fuera del área desplazable de opciones en escritorio. Se mantienen encabezado,
usuario/rol de sesión, turno neutral, notificaciones neutrales y adaptación móvil.

| Orden | Módulo | Responsabilidad futura | Disponible actualmente |
|---|---|---|---|
| 1 | Dashboard | Indicadores generales y económicos, resumen de ventas, alertas de inventario, productos más vendidos y notificaciones operativas | Resumen real anterior, pedidos recientes de consulta y acceso existente a Mensajes |
| 2 | Productos | Carta comercial, categorías, precios, imágenes, descripciones, presentaciones/tamaños propios, disponibilidad y acceso a composición/receta | Herramienta comercial anterior trasladada íntegramente: listado, creación, edición, eliminación, disponibilidad y destacados |
| 3 | Ventas | Punto de venta, pedidos, cobros/métodos de pago, preparación, despacho, historial, apertura/cierre de caja, movimientos monetarios y anulaciones | Herramienta anterior de pedidos: listado, detalle, actualización y cambio de estado |
| 4 | Inventario | Artículos físicos: materias primas, terminados, bebidas embotelladas, envases/complementos; existencias, unidades, movimientos, mermas, vencimientos y alertas | Implementación QENTE-004-B conservada, con terminología visual «artículos» |
| 5 | Proveedores | Proveedores, información comercial/contactos, artículos suministrados e historial de adquisiciones | Contenedor descriptivo pendiente |
| 6 | Compras | Órdenes, adquisiciones, recepción, reposición, presentaciones de compra, conversiones y costos de adquisición | Contenedor descriptivo pendiente |
| 7 | Recetas | Selección de productos comerciales existentes; artículos/ingredientes, cantidades, unidades, recetas por presentación, composiciones y costos de preparación | Contenedor descriptivo pendiente |
| 8 | Usuarios y roles | Usuarios, roles, permisos y control de accesos | Contenedor descriptivo pendiente; el login existente no cambia |
| 9 | Reportes | Ventas, compras, inventario, costos, márgenes/rentabilidad, mermas/pérdidas y caja | Contenedor descriptivo pendiente |
| 10 | Configuración | Parámetros generales del negocio, preferencias administrativas y configuración operativa | Contenedor descriptivo pendiente |

**No crear módulos independientes de Caja, Pedidos, Despacho o Costos.**
Caja, Pedidos y Despacho son responsabilidades internas de Ventas.
No se implementaron las pestañas internas propuestas para ningún módulo.
Se conservan únicamente los accesos preexistentes Resumen/Mensajes de Dashboard.

## Reubicación sin duplicaciones

- **Productos:** `#modulo-productos` contiene el único `#vista-productos` y
  `#tabla-productos`. Conserva el mismo modal `#modal-producto`, los mismos
  eventos y llamadas HTTP. No se copió el catálogo ni se creó otra tabla.
- **Ventas:** `#modulo-ventas` contiene el único `#vista-pedidos` y
  `#tabla-pedidos`. El botón «Ver todos» del Dashboard ahora abre Ventas.
  Los cambios de estado permanecen en Ventas; los pedidos recientes del
  Dashboard son de consulta, reutilizando el mismo renderizador.
- **Mensajes:** consulta y eliminación siguen accesibles desde
  **Dashboard → Mensajes**. No se agregó un undécimo módulo.
- **Inventario:** conserva modal, registro, edición sin cambios de stock actual,
  desactivación, búsqueda, filtros, paginación, indicadores y alertas de QENTE-004-B.
  «Agregar producto» pasa a «Agregar artículo», también en títulos y mensajes
  propios del frontend. Se mantienen IDs, nombres de campos y contratos de API.
- **Recetas:** solo título, descripción y aviso de desarrollo pendiente.

## Principios obligatorios para futuras intervenciones

Estas reglas son decisiones de arquitectura, **no funcionalidades implementadas
en QENTE-003-A**.

### 1. Productos comerciales frente a artículos físicos

Un producto comercial representa lo que se vende al cliente; un artículo de
inventario representa lo que se almacena, controla y consume físicamente.
Se deben relacionar ambos conceptos sin duplicar existencias.

### 2. Venta directa

Un producto sin preparación se vinculará directamente con un artículo y una
cantidad de consumo, sin exigir una receta de preparación.
Ejemplo ilustrativo: comprar una caja de 25 chocotejas registra 25 unidades;
vender una chocoteja consume una unidad del mismo artículo.

### 3. Productos preparados y recetas compartidas

Una receta definirá artículos, cantidades y unidades de consumo del producto
preparado. Por ejemplo, un frappuccino podría consumir 24 g de café, 200 ml de
leche, 20 g de azúcar y un vaso. Son cantidades ilustrativas, no datos registrados.
Productos y Recetas deberán acceder a la **misma receta**, sin duplicar datos
ni lógica de composición o costos.

### 4. Presentaciones de venta

Cada producto podrá definir sus propias presentaciones, características,
capacidades y precios. Frappuccino pequeño, mediano y grande podrán tener
recetas y precios diferentes. No imponer tamaños o capacidades universales.

### 5. Compra, recepción y unidades base

Un artículo podrá comprarse en bolsas, cajas, paquetes, botellas o sacos, con
conversiones compatibles a unidades base:

- Peso: gramos.
- Volumen: mililitros.
- Cantidad: unidades.

Ejemplo: 10 bolsas de café de 1 kg equivalen a 10 000 gramos.
Las presentaciones de compra son independientes de las presentaciones de venta.
**Una orden de compra no incrementa stock: solo su recepción física lo hará.**
No realizar conversiones entre dimensiones incompatibles.

### 6. Existencias únicas

El mismo artículo podrá ser ingrediente y producto de venta directa. No se
crearán existencias separadas por cada uso comercial.
Contemplar posteriormente envases abiertos y cerrados cuando corresponda.

### 7. Costos distribuidos

No habrá un módulo independiente de Costos:

- Compras: adquisición.
- Inventario: costo unitario del artículo.
- Recetas: preparación.
- Productos: precios comerciales.
- Reportes: márgenes, rentabilidad y pérdidas.

### 8. Alertas y notificaciones centralizadas

Stock bajo y sin stock deben proceder de la misma lógica del backend para
Inventario, Dashboard y Notificaciones, sin nuevos cálculos paralelos.
QENTE-004-B ya concentra esa lógica en `server/services/inventario.js` y expone
`/api/admin/inventario/resumen`; reutilizarla cuando se integren los demás módulos.

## Archivos modificados y navegación

- `public/admin.html`: orden de opciones, iconos, contenedores, traslado de las
  herramientas únicas y terminología de artículos.
- `public/js/admin.js`: mapa de diez módulos; despacho hacia los cargadores
  existentes y compatibilidad con los accesos `data-ir`.
- `public/js/inventario.js`: únicamente textos visibles, sin cambios de negocio.
- `public/css/admin.css`: desplazamiento de opciones y estilos de descripciones.
- `docs/QENTE-003-A.md`: esta referencia.
- `docs/QENTE-003.md`, `docs/QENTE-004-A.md`, `docs/QENTE-004-B.md`: notas de
  evolución para distinguir documentación histórica de la estructura vigente.

La navegación sigue en `/admin.html`, sin rutas nuevas. `data-modulo` coincide
con `#modulo-<nombre>` y con `MODULOS` en `admin.js`. Los destinos antiguos
`resumen` y `mensajes` se resuelven a Dashboard, `productos` a Productos y
`pedidos` a Ventas mediante `MODULO_POR_VISTA`. Al autenticar o recargar una
sesión válida se abre Dashboard → Resumen. Las URLs de recursos modificados
se versionan para reducir incompatibilidades por caché.

## Pendientes, incidencias y límites

- QENTE-004-B está implementado en el código, no revertido. Sus comprobaciones
  previas de integridad fueron aisladas; no equivalen a validación visual/manual
  ni demuestran un despliegue en Railway. Ver `docs/QENTE-004-B.md`.
- La persistencia continúa usando `insumos`, `categorias_insumo` y sus endpoints.
  «Artículos» es terminología de interfaz, no una migración ni un segundo almacén.
  Algunos errores devueltos por el backend pueden mantener el término «insumo».
- Aún no existen vínculos producto-artículo/receta, presentaciones personalizadas,
  conversiones a unidades base ni consumos automáticos por venta.
  El inventario actual conserva las unidades de QENTE-004-B sin conversiones.
- No se implementan movimientos (QENTE-004-C), entradas, salidas, mermas, compras,
  recepción, proveedores, lotes, vencimientos, caja, POS, pagos o recetas.
- Dashboard conserva sus métricas reales anteriores; no incorpora todavía los
  indicadores, rankings o alertas nuevos de la arquitectura futura.
- Las restricciones actuales sobre pedidos públicos se mantienen intactas.
- Se comprobó únicamente sintaxis básica. No se ejecutaron pruebas automatizadas,
  recorridos de navegación ni operaciones de datos. El propietario realizará la
  revisión visual y funcional; los recorridos antiguos que dependan de accesos
  comerciales dentro de Dashboard deberán adaptarse a su nueva ubicación.
