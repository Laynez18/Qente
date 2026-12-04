# QENTE — Arquitectura y persistencia

QENTE-MVP-FINAL (local): migración aditiva `QENTE-MVP-FINAL`, transaccional e
idempotente, registra notificaciones y lectura por administrador; respaldo previo
del runner existente. `GET /api/admin/notificaciones` y
`POST /api/admin/notificaciones/:id/leer` (`todas` o identificador) heredan
autenticación/origen privados. Fuente compartida con Dashboard; lectura y
resolución independientes. No aplicada en producción.

Referencia vigente del **código local** al 2026-12-03: QENTE-008-FIX-01 en backend
de Compras y QENTE-UI-008-A en su formulario. Estado operativo y autorizaciones:
[ESTADO_PROYECTO.md](ESTADO_PROYECTO.md). Reglas funcionales:
[REGLAS_NEGOCIO.md](REGLAS_NEGOCIO.md). Política de validación:
[PRUEBAS.md](PRUEBAS.md).

## 1. Arquitectura actual

```text
Navegador
  ├─ Vitrina: index.html / menu.html + módulos ES
  └─ Administración: admin.html + gestores ES
           │ mismo origen, HTTP JSON y cookie de sesión
           ▼
Node.js / Express (CommonJS)
  ├─ routes/ → services/ → SQLite nativo
  ├─ auth.js + middleware administrativo
  └─ sirve public/
           │
           ▼
server/db.js → almacenamiento.js
  ├─ config.js y comprobación de ruta/producción
  ├─ respaldo consistente antes de migraciones pendientes
  └─ migrations/ y validación de integridad
```

Frontend sin bundler/build, HTML/CSS/JavaScript directo. Backend CommonJS.
`test/package.json` permite tests ES modules sin convertir el backend.
Node mínimo **22.13+**, Express 5 y `node:sqlite`; no driver SQLite npm.
`package.json` es la referencia del runtime, no los mínimos antiguos de informes.
Railway despliega; GitHub `Laynez18/Qente` guarda código, nunca datos operativos.
PostgreSQL es una posible evolución futura, **no el motor de esta etapa**.
Enfoque vigente: **MVP de alta fidelidad visual** sobre la vitrina existente.

### Runtime y cableado

- Node mínimo **22.13+**, exigido por `package.json` y `DatabaseSync.function()`.
  SQLite usa el módulo nativo `node:sqlite`; no hay driver npm.
- Backend CommonJS; frontend con módulos ES. `test/package.json` declara ESM para
  tests sin convertir la raíz.
- Comandos desde la raíz: `npm start` (Express), `npm run dev` (watch nativo),
  `npm ci` para instalación reproducible cuando corresponda. En Windows puede
  requerirse `npm.cmd` si PowerShell bloquea los scripts.
- No hay build de frontend, bundler, lint, formatter ni typecheck configurados.
- Importar `server/index.js` abre/migra SQLite, crea la cuenta inicial si falta e
  inicia la escucha. Importar `server/db.js` también abre la base y ejecuta
  migraciones pendientes. **No usarlos para diagnóstico de solo lectura.**
- Entradas: portada carga `app.js` + `home.js`; menú `app.js` + `menu.js`;
  administración carga `admin.js`, que importa los gestores. HTTP compartido en
  `api.js`.
- `config.negocio` no es una plantilla del frontend: sus datos comerciales también
  existen en HTML y deben actualizarse explícitamente en ambos lugares.
- Railway despliega; GitHub `Laynez18/Qente` guarda código, nunca datos operativos.

## 2. Responsabilidades y contratos

**Evolución 009-B (2026-12-03):** nuevo dominio administrativo `/api/admin/ventas`,
aislado de pedidos públicos/legados. Migración aditiva `QENTE-009-B` al final del
runner con respaldo previo; snapshots/operaciones inmutables, reservas por
pedido/artículo/base, costos por componente. BEGIN IMMEDIATE serializa registro y
entrega. Stock reservado protegido en servicio central y triggers; base no cambia
con reservas activas. API de Inventario añade reservas/disponible sin cambiar
stock físico/CPP. Contratos/archivos/pruebas: [009-B](implementaciones/QENTE-009-B.md).
Sin migración operativa ni cambios de infraestructura.

**009-C:** migración `QENTE-009-C` tras 009-B, dominio privado `/api/admin/caja`,
servicio inyectable/transacciones inmediatas. UNIQUE de sesión abierta, pedido
cobrado y cobro devuelto; operaciones idempotentes y movimientos inmutables.
Hook interno de registro comparte transacción con cobro, no BEGIN anidado.
Cancelación conserva consumo y libera solo reservas activas; devoluciones vinculan
sesión efectiva/cobro original. [Contrato y evidencia](implementaciones/QENTE-009-C.md).

**009-D:** `QENTE-009-D` añade `ventas_comprobantes`, BLOB original privado e
inmutable. Metadatos pendientes creados transaccionalmente al cobrar; `pdf-lib`
emite después del commit y actualiza solo si no hay archivo. Reintento no cobra,
fallo mantiene pendiente; cancelación añade estado/motivo sin reescribir PDF.
Rutas `/api/admin/ventas/:id/comprobante/{emitir,pdf}` autenticadas. Historial
filtra fecha de finalización/cancelación en Perú. [009-D](implementaciones/QENTE-009-D.md).

**011-B:** `crearServicioAnalitica(db)` es autoridad compartida de consultas,
agregaciones y modelos gráfico/tabla, sin nueva tabla estadística ni mutaciones.
GET privado `/api/admin/reportes/:seccion`; filtros se validan, zona Lima,
agregación antes de paginar. Frontend recibe conjunto completo y pagina diez
sin limitar indicadores. [Alcance y fuentes](implementaciones/QENTE-011-B.md).

**011-C/012-B:** el mismo servicio integra reconocimiento por finalización,
costos de ventas_consumos, movimientos Caja y períodos comparables. Una
transacción de lectura por reporte/consulta ejecutiva, sin tablas estadísticas.
Exportar `/api/admin/reportes/:seccion/exportar/{xlsx,pdf,html}` usa todos los
registros/ordenes validados; write-excel-file (+fflate) para XLSX y pdf-lib para
PDF, sin navegador servidor. Estado de stock/resumen compartidos en estado-stock
sin abrir db.js. [011-C](implementaciones/QENTE-011-C.md) /
[012-B](implementaciones/QENTE-012-B.md). Tres nuevas migraciones totales:
009-B/C/D; ninguna de analítica. Sin infraestructura o base operativa modificadas.

- `server/index.js` registra rutas públicas/admin/auth y sirve `public/`.
  Importarlo abre/migra base y termina iniciando Express.
- `server/config.js` carga `.env` raíz si existe. DB_PATH relativa se resuelve
  contra raíz, no cwd; la absoluta se respeta.
- `server/services/` concentra reglas y consultas parametrizadas. El frontend
  comparte llamadas en `public/js/api.js`, no implementa una segunda autoridad.
- Autenticación por cookie/session SQLite, con Bearer opcional de integración.
  HTML administrativo público no implica acceso a registros: protege la API.
- El catálogo público conserva sus arrays/parámetros; administración usa listados
  paginados. Mantener contratos, validación de precios en backend y transacciones.
- `productos.categoria` y `productos.precio` son espejos de compatibilidad,
  protegidos por triggers. No tratarlos como fuentes independientes de edición.
- Navegación administrativa de diez módulos en la misma página. Inventario físico
  separado de catálogo comercial. QENTE-006 configura consumos por presentación;
  no ejecuta descuentos ni integra Ventas todavía.

### Mapa de archivos

| Ubicación | Responsabilidad |
|---|---|
| `public/index.html`, `menu.html` | Vitrina pública y menú |
| `public/admin.html` | Login y diez módulos administrativos en la misma página |
| `public/js/api.js` | Comunicación HTTP compartida |
| `public/js/admin.js` | Autenticación visual, navegación y catálogo administrativo |
| `public/js/inventario.js`, `categorias.js`, `presentaciones.js`, `recetas.js` | Gestores de catálogo, composición e inventario |
| `public/js/movimientos.js`, `proveedores.js` | Movimientos de Inventario y catálogo de abastecimiento |
| `public/js/compras.js`, `compras-adquisicion.js`, `compras-vistas.js` | Listado, adquisición y vistas compartidas de Compras |
| `public/js/ventas.js` | Diseño visual de Ventas; sin persistencia comercial nueva |
| `public/js/app.js`, `home.js`, `menu.js`, `carrito.js`, `configuracion.js` | Vitrina y compras conservadas, deshabilitadas por defecto |
| `public/css/`, `public/img/` | Estilos e imágenes estáticas |
| `server/index.js` | Express, rutas y estáticos del mismo origen; arranca al importarse |
| `server/config.js` | `.env` y configuración |
| `server/db.js`, `almacenamiento.js` | Apertura protegida de SQLite y migraciones pendientes |
| `server/migrations/` | Esquema histórico y migraciones versionadas |
| `server/respaldo.js` | Instantáneas consistentes y verificación |
| `server/auth.js`, `middleware/admin.js`, `routes/auth.js` | Cuenta inicial, sesiones y autorización |
| `server/routes/`, `server/services/` | Contratos HTTP y reglas/consultas de negocio |
| `scripts/inicializar-db.js`, `respaldar-db.js` | Operaciones explícitas sin iniciar Express |
| `test/` | Comprobaciones técnicas e históricos; ver PRUEBAS.md |
| `data/` | Datos locales ignorados; no son automáticamente los datos remotos |

### Tablas principales

| Dominio | Tablas |
|---|---|
| Comercial | `productos`, `categorias_producto`, `presentaciones_producto` |
| Inventario | `insumos`, `categorias_insumo`, `unidades_medida`, `movimientos_inventario`, `operaciones_alta_inventario` |
| Composición comercial | `recetas_presentacion`, `ingredientes_receta`, `vinculaciones_directas` |
| Herramientas históricas | `pedidos`, `pedido_items`, `mensajes` |
| Seguridad | `administradores`, `sesiones_admin` |
| Evolución | `migraciones_qente` |

Ver 005-B/005-C/006 para columnas, restricciones y endpoints. El tipo
directo/preparado determina la modalidad de composición por presentación en 006.

### Contratos de seguridad y compatibilidad

- `api.js` debe fusionar `Authorization` con `Content-Type: application/json`;
  sobrescribir este último rompió el parseo JSON y tiene cobertura histórica.
- Los pedidos recalculan precios desde SQLite y guardan pedido/items con snapshots
  en una transacción. Los precios del carrito no son autoridad.
- `PATCH /api/pedidos/:id/estado` está fuera de `/api/admin`, pero debe mantener
  su middleware administrativo.
- Pedidos públicos deshabilitados salvo valor exacto `PEDIDOS_PUBLICOS=true`.
  Mantener el bloqueo backend aunque se oculten controles.
- `/api/configuracion` expone solo `{ pedidosPublicos }` en JSON. La marca de
  aislamiento es una cabecera solo de test, no un dato de producción.
- Login vigente por sesión de usuario/contraseña, no por token en localStorage.
  `ADMIN_TOKEN` es una alternativa de integración sin token predeterminado; la
  ausencia de token no invalida una sesión válida (ver QENTE-002).
- No guardar secretos, cookies, tokens o contraseñas en documentación, capturas,
  comandos compartidos o logs.

## 3. Persistencia: decisión, evidencia y objetivo

**Actualización QENTE-006:** el propietario confirma datos conservados en
almacenamiento persistente de Railway. Sin inspección técnica remota nueva ni
cambios de infraestructura en esta sesión. Las evidencias/objetivos históricos
siguientes no describen necesariamente el entorno actual. No reinicializar bases
existentes basándose en permisos anteriores de datos de prueba.

**Decisión aprobada:** conservar SQLite e independizar sus archivos del ciclo de
despliegue mediante volumen persistente; PostgreSQL pospuesto.

**Última evidencia remota**, del diagnóstico INC-002 y seguimiento FIX-01:
base `/app/data/qente.db`, DB_PATH no definida, sin volumen. Logs muestran
reinserciones de los 21 productos iniciales tras reemplazos de despliegue.
Las escrituras previas tienen respuestas exitosas en logs, pero los cuerpos de
registros no se recuperaron. La causa de infraestructura está identificada;
no se declaró pérdida física definitiva de toda copia posible.

No se consultó Railway ni se abrió SQLite durante la consolidación documental.
No suponer que el despliegue ya utiliza las protecciones locales del fix.

### Configuración objetivo aprobada, pendiente de verificar

```text
Servicio: Qente
Entorno: production
Volumen persistente asociado al servicio
Mount Path: /data
DB_PATH=/data/qente.db
NODE_ENV=production
RAILWAY_VOLUME_MOUNT_PATH=/data  (proporcionada por Railway)
Réplicas: 1

/data/
├── qente.db
├── qente.db-wal
├── qente.db-shm
└── backups/
```

El propietario **autorizó descartar los datos actuales de prueba e inicializar
una base nueva** en QENTE-DOC-001. Es una autorización de estrategia, no constancia
de ejecución. Esta intervención documental no monta, inicializa, borra archivos,
publica código ni despliega. No extenderla a nuevos datos operativos.

La base local `data/qente.db` y su respaldo anterior a C son un legado antiguo,
no una copia del negocio remoto. Los fixtures de pruebas no son recuperación.

### Reglas de configuración local

- `server/config.js` carga `.env` de la raíz si existe. Una `DB_PATH` relativa se
  resuelve contra la raíz del repositorio, **no contra `cwd`**; la absoluta se respeta.
- Desarrollo puede crear/sembrar un catálogo vacío. Producción **no** crea la base
  silenciosamente ni inserta productos de ejemplo.
- `server/seed.js` solo actúa sobre catálogo vacío en desarrollo; nunca actualiza
  productos existentes.
- La cuenta inicial solo se crea si no hay administradores. Cambiar variables de
  credenciales después no reemplaza una cuenta existente.
- No confundir base local antigua, fixtures, respaldo local y producción.
- No editar un `CREATE TABLE IF NOT EXISTS` esperando cambiar una tabla existente;
  usar una migración nueva y registrada.

## 4. Protección de almacenamiento implementada localmente

`server/almacenamiento.js` centraliza apertura:

1. Detecta producción por NODE_ENV o identificadores Railway.
2. Exige DB_PATH explícita absoluta en producción.
3. En Railway exige la variable de montaje y comprueba destino/rutas reales
   dentro de él. Esta validación no sustituye revisar el volumen real del proveedor.
4. Arranque normal en producción exige archivo existente, catálogo reconocible,
   integridad y claves foráneas válidas antes de cambios de esquema.
5. Determina versiones pendientes sin escribir el diario.
6. Sobre una base existente con tablas, respalda antes de ejecutar pendientes;
   si falla el respaldo, no migra.
7. Habilita FK/WAL, ejecuta pendientes y verifica integridad final.
8. Registra ruta efectiva y resultado de migraciones, sin credenciales.

Archivo inexistente, vacío, ajeno, inválido o inaccesible: error, no nueva
inicialización silenciosa. El backend local puede fallar cerrado si se publica
antes de preparar volumen/base; coordinar mantenimiento.

`server/seed.js` no carga productos de ejemplo en producción. Desarrollo mantiene
seed solo si el catálogo está vacío; nunca actualiza productos existentes por seed.
La creación inicial de administrador conserva el mecanismo de QENTE-002 y exige
credenciales privadas fuertes antes de exposición pública.

Efectos existentes de NODE_ENV=production: proxy HTTPS confiable de un salto,
cookie Secure y caché de estáticos de una hora. No cambian roles ni contratos.

## 5. Primera inicialización explícita

Existe `scripts/inicializar-db.js`, sin importar `server/db.js` ni arrancar Express.
Con volumen/variables ya preparados y confirmación operativa del propietario:

```sh
node scripts/inicializar-db.js --confirmar-base-nueva /data/qente.db
```

La ruta confirmada debe ser absoluta e idéntica a DB_PATH. Creación exclusiva
`wx`: no acepta archivo existente, ni siquiera vacío. Ejecuta esquema/migraciones,
sin productos comerciales de ejemplo ni servidor escuchando.
No deja una variable permanente de permiso. El arranque posterior crea la cuenta
si falta con el mecanismo existente.

**Es referencia de procedimiento, no una orden al agente que lee este archivo.**
Si el destino existe, detenerse y consultar; no borrarlo para forzar el comando.
Si falla parcialmente, conservar e investigar el archivo.

## 6. Migraciones y evolución progresiva

Registro ordenado actual en `server/almacenamiento.js`:

| Versión | Archivo | Función |
|---|---|---|
| `QENTE-BASE-001` | `server/migrations/base.js` | Esquema histórico extraído y versionado por FIX-01 |
| `QENTE-005-B` | `server/migrations/catalogo.js` | Categorías relacionales, actividad y tipos comerciales |
| `QENTE-005-C` | `server/migrations/presentaciones.js` | Presentaciones, predeterminada y precio espejo |
| `QENTE-004-C` | `server/migrations/inventario.js` | Movimientos inmutables, apertura conservadora e idempotencia de altas |
| `QENTE-006` | `server/migrations/recetas.js` | Recetas/ingredientes y vínculos por presentación, revisiones e integridad de tipos |
| `QENTE-007` | `server/migrations/proveedores.js` | Proveedores y ofertas de abastecimiento referenciales, independientes de costos/stock |

Versiones con fecha en `migraciones_qente`; sin pendientes no repetir DDL ni
inserciones base. Bases que ya tienen B/C pueden necesitar adoptar BASE-001;
esto recibe respaldo previo, no significa que se hayan perdido B/C.

Toda nueva estructura debe añadirse mediante versión nueva y registro explícito
en el orden del runner. No basta modificar un CREATE IF NOT EXISTS.
Se permiten nuevas tablas, columnas, relaciones, índices, restricciones y
migraciones de datos, preservando IDs, filas y relaciones.

Cada migración es idempotente y transaccional donde corresponde; marcador después
del éxito, rollback ante fallo. La cadena **no es una transacción global**:
versiones anteriores confirmadas pueden quedar aplicadas si falla otra posterior.
No editar innecesariamente una ya aplicada; corregir con otra versión.

Las funciones SQL de índices/restricciones (`clave_categoria`, `unidad_conteo`)
deben registrarse al abrir/validar/respaldar con herramientas externas.
Probar conservación e integridad en bases aisladas antes de publicar.

### Inventario consolidado — QENTE-004-C

`services/conversiones.js` es independiente de SQLite: dimensiones, factores y
aritmética decimal BigInt intermedia, conservando REAL con guardas de precisión.
Cada artículo tiene su propia base; no se normaliza universalmente a g/ml.
`services/movimientos.js` recibe conexión/responsable/origen; transacción inmediata
para stock + snapshot histórico, clave única y huella para reintentos. El alta
comparte esa transacción y añade registro idempotente de creación. El cambio de
base transaccional convierte saldo/mínimo/costo sin modificar snapshots antiguos.

Rutas administrativas de inventario mantienen middleware de autenticación/origen;
exponen mermas/ajustes, reactivación y consulta paginada del historial, no recepción
comercial ni análisis. `public/js/movimientos.js` maneja formularios e historial;
los enlaces a destinos pendientes reutilizan `navegarModulo` de `admin.js`.
Contratos/migración y límites en [QENTE-004-C](implementaciones/QENTE-004-C.md).
Migración verificada solo en temporal; no aplicada sobre base operativa.

### Composición comercial — QENTE-006

`services/recetas.js` recibe conexión mediante `crearServicioRecetas(db)`, sin
efectos de apertura al importarse. Usa conversiones/aritmética de Inventario y
conteo de Presentaciones; cantidades y unidades ingresadas persistidas, costos y
base convertida consultados en tiempo actual, no duplicados en tablas nuevas.
Guardar usa `BEGIN IMMEDIATE`: desactiva revisión anterior, inserta nueva cabecera/
detalle y conserva todo el histórico; revisión esperada contra conflictos.

`obtenerConsumoPresentacion(id)` devuelve composición válida y costos para futura
integración con Ventas, **sin verificar suficiencia ni descontar stock**.
Las desactivaciones de entidades relacionadas se identifican al leer, no borran
configuraciones. Trigger y validación de Productos bloquean cambio de tipo con
composiciones incompatibles activas.

`routes/admin.js` monta `/recetas` tras autenticación; API incluye consulta, cálculo
de borradores, copia independiente, revisiones y estado. Presentaciones añade
resumen de configuración. `public/js/recetas.js` maneja módulo y editor compartido;
eventos integran Presentaciones y navegación de `admin.js`. El frontend no tiene
otra implementación de conversiones. Filtrado de configuración/costos vivos antes
de paginar en backend; 10 por página. Contratos completos: [QENTE-006](implementaciones/QENTE-006.md).

### 6.3. Proveedores y abastecimiento — QENTE-007

`proveedores` mantiene identificación/modalidades/contacto/notas, estado y versión.
`ofertas_proveedor` relaciona proveedor, `insumos` y `unidades_medida` mediante FK
RESTRICT; presentación de compra, cantidad, céntimos opcionales, fecha del precio,
notas, estado y versión. Unicidad documental parcial y presentación por proveedor/
artículo; bajas lógicas, no traslados de identidad ni eliminación física.

`crearServicioProveedores(db)` reutiliza `conversiones.js`/`importes.js` y transacciones.
Equivalente y disponibilidad se calculan al consultar, no actualizan Inventario.
`routes/admin.js` monta `/proveedores` después de `requiereAdmin`; listados de 10,
detalle, estado, cálculo de borrador y ofertas disponibles para integración futura.
Frontend `public/js/proveedores.js` y CSS propio de disposición reutilizan UI-002/
003/núcleo UI-004. Contratos completos: [QENTE-007](implementaciones/QENTE-007.md).

Proveedores no implementa Compras ni sus snapshots. La adquisición en 008-B/C
conserva precio real y referencia en su propio registro, sin depender del precio
mutable del catálogo ni exigir una oferta previa. Reportes permanece pendiente.
Comprobación técnica acotada en SQLite `:memory:`; no migración operativa ejecutada.

### 6.4. Compras y recepción — QENTE-008-B/C

Migración aditiva `QENTE-008-BC` registrada después de 007; conserva apertura
protegida, respaldo previo a pendientes y verificación de integridad. Se comprobó
solo en SQLite temporal, sin abrir ni migrar bases operativas durante la entrega.

| Entidad | Responsabilidad |
|---|---|
| `compras` | Proveedor/FK + identidad snapshot, documento/fecha/notas, estado, céntimos, versión, responsables e instantes |
| `compra_lineas` | Artículo/oferta/unidades/FK + snapshots, presentación/contenido/cantidad, base al registrar, precios/fecha/notas y subtotales |
| `recepciones_compra` | Cantidad en base aplicada, importe real, stock/costo previo y posterior, adquisición por artículo; inmutable |
| `operaciones_compra` | Clave idempotente, huella normalizada con responsable y compra asociada; inmutable |

`crearServicioCompras(db)` recibe conexión, sin apertura al importarse. Guardar,
editar, cancelar y recibir usan `BEGIN IMMEDIATE`, versión esperada y claves de
operación. Crear+recibir comparte la misma transacción. Proveedores/Inventario se
revalidan; consultas parametrizadas, campos SQL dinámicos solo desde objetos
normalizados del servidor. Precios/total enteros, validación central `importes.js`.

`valoracion-compras.js` usa fracciones BigInt exactas para calcular el promedio
ponderado autorizado y aproximar únicamente el costo final a REAL. Se agrupan todas
las presentaciones del artículo. Stock positivo sin costo bloquea recepción completa.
`movimientos.registrarDentro` registra cada entrada en la transacción exterior; una
opción **interna**, inaccesible al body HTTP, toma el costo/importe de adquisición
real para el snapshot. Luego se guarda el promedio como costo vigente de Inventario.
Movimientos previos intactos. Guardas estrictas de cantidad/conversión/saldo intactas;
resultados económicos REAL en movimientos/Recetas admiten costos periódicos.

`routes/admin.js` monta `/compras` tras autenticación y control de origen existente.
Contrato/lista completa: [QENTE-008-BC](implementaciones/QENTE-008-BC.md). GET paginados de diez,
resumen, detalle y recepción prevista; POST de cálculo sin escritura, creación,
recepción/cancelación y PUT de edición. Ningún endpoint público nuevo.

Frontend conserva `compras.js`/`compras.css` de 008-A, `.q-ui` y feedback compartido.
Buscadores visuales de cinco sobre API existente de diez, detalle de borrador de
cinco sin truncar payload/total, revisión backend antes de confirmar, dialog único.
Mutaciones bloqueadas mientras se envían; resultado incierto conserva exactamente
payload/clave para reintentar sin duplicación, sin reintento automático.
Inventario/alertas/costos de Recetas se consultan desde los servicios existentes,
sin copias de stock ni cambios de precios comerciales.

### 6.5. Evolución de Compras — QENTE-008-FIX-01

Migración aditiva registrada tras 008-BC, sin reescribir registros históricos:
`ofertas_proveedor.entrega_estimada_dias` nullable, `compras.modalidad`,
`entrega_estimada_dias` y `condiciones_adquisicion` JSON snapshot,
`compra_lineas.entrega_estimada_dias`. Legados: modalidad/plazo NULL, JSON `{}`.
`adquisiciones_compra` conserva clave/huella/responsable normalizado de lote;
`adquisicion_compras` enlaza sus compras por FK, con relaciones inmutables.
Runner conserva respaldo antes de pendientes y protección de apertura existentes.

`compras.guardarDentro` permite reutilizar guardar/recibir dentro de una única
transacción exterior, sin `BEGIN` anidados. Nuevo `guardarAdquisicion` valida
grupos por proveedor/modalidad/plazo, rechaza grupos/ofertas duplicados y genera
compras individuales; solo recibe grupos explícitos. Si falla un grupo, revierte
todo el lote. CPP/servicio central de movimientos no se modifican.

GET existente `/proveedores/ofertas/disponibles?comparar=1` exige un artículo:
normaliza disponibilidad/equivalencia con el servicio vigente, filtra y ordena
todos los resultados antes de paginar cinco. Modalidades/canales/plazo numérico
forman parte de la consulta autenticada. Contrato normal sin `comparar` sigue en
diez; no se duplica un catálogo de proveedores.

POST `/compras/adquisiciones/calcular` y `/compras/adquisiciones` montados en
router administrativo existente; mismo middleware de autenticación y origen.
Rutas individuales previas compatibles, con modalidad y snapshots opcionales
adicionales. `public/js/api.js` añade solo los wrappers del lote.

Frontend separa responsabilidades: `compras.js` listado/consulta/recepción;
`compras-adquisicion.js` formulario independiente, búsqueda 300ms, grupos y
recepción selectiva; `compras-vistas.js` componentes de lectura compartidos.
Un dialog por recorrido, nunca superpuestos. Contexto de listado y borrador en
memoria conservados; reintentos mantienen payload/clave mientras viva la sesión.
No recuperación persistente de borrador/clave al forzar cierre.
Detalle y consulta usan snapshots registrados, con información histórica
desconocida explícita. Informe/contratos: [FIX-01](incidencias/QENTE-008-FIX-01.md).
Comprobaciones solo en SQLite temporal; ninguna migración operativa ejecutada.

### 6.6. Formulario por etapas — QENTE-UI-008-A

El formulario de adquisición se reorganiza en tres etapas: Selección de artículos,
Cantidades y Confirmación. Es un cambio exclusivamente frontend sobre `compras.js`,
`compras.css` y `admin.html`; no altera servicios, API, migraciones, CPP ni
recepción. El borrador sigue en memoria JavaScript. Detalle y límites:
[QENTE-UI-008-A](mejoras-visuales/QENTE-UI-008-A.md).

### 6.7. Compras vigente — QENTE-008-FIX-02

Sustituye agrupación proveedor/modalidad/plazo y recepción completa de §6.4–6.5:
una cabecera por proveedor/operación, modalidad/condiciones/plazo en líneas y
recepción independiente completa por línea. CPP central intacto, aplicado sobre
las líneas de cada confirmación; estado final no genera otra entrada.
Contratos, restricciones, archivos y evidencias: [FIX-02](incidencias/QENTE-008-FIX-02.md).

Migración transaccional `QENTE-008-FIX-02` tras FIX-01, con respaldo previo del
runner. Prevalida correspondencia entre compra/detalles/entradas/valoraciones:
inconsistencia detiene la migración; no reconstruye movimientos ni costos.
Historia no fusionada y entradas antiguas no repetidas.

- `compra_lineas`: modalidad/condiciones snapshot adicionales.
- `compra_linea_recepciones`: PK por línea, movimiento UNIQUE/FK, fecha/
  responsable/observación; trigger valida correspondencia. Clave determinista
  UNIQUE de movimiento y evidencia inmutable impiden una segunda recepción.
- `compra_recepcion_eventos` y `compra_recepcion_valoraciones`: valoración
  por artículo/confirmación. `recepciones_compra` conserva valoraciones antiguas.
- `compra_comprobantes`: referencia actualizable separada de la cabecera.
- `compra_adjuntos`: BLOB/mime/nombre/SHA-256/autor/fecha privados, deduplicados
  por compra/hash. 5 MiB/archivo, 10 archivos/30 MiB por compra. Sin rutas físicas
  ni almacenamiento efímero adicional; heredan protección/persistencia de SQLite.

`BEGIN IMMEDIATE` serializa recepción/stock/CPP/movimiento/evidencia/estado.
Repetir líneas confirmadas no altera Inventario, incluso con clave nueva;
reintentar la misma clave exige misma solicitud/responsable. Edición comercial
y cancelación bloqueadas tras la primera recepción. Actualización de
comprobantes no modifica cantidades/importes/costos/estado comercial.

Subida binaria acotada después del middleware administrativo; validación de
nombre/extensión/MIME/contenido. GET autenticado, `nosniff`, `no-store`, CSP sandbox;
PDF siempre descargable, sin renderizar documentos activos en el origen de la
aplicación. No antivirus ni garantía de documento libre de malware.
Tres etapas, paginación y borrador JavaScript conservados; no UI-008-B.

### 6.8. Formato visual de costos — UI-COSTOS-01

`public/js/costos-formato.js` exporta `formatoCosto` (2–4 decimales) y
`formatoImporte` (2 decimales), solo para lectura en Inventario/Kardex, Compras,
Proveedores y Recetas. Un valor finito diminuto que redondearía a cero muestra
un límite explícito; desconocido y cero son distintos. No se modifica el modelo;
no se parsean cadenas de presentación ni se usan como valores de edición/payload.
Los inputs conservan el número original completo de API. Sin cambios de
almacenamiento/CPP. [Detalle](mejoras-visuales/QENTE-UI-COSTOS-01.md).

### 6.9. Complementos — QENTE-009-FIX-02

Migración aditiva `QENTE-009-FIX-02` con respaldo previo del runner existente:
`complementos_servicio` relaciona categoría comercial/artículo/unidad por FK,
cantidad por producto, estado/versión/autor/fechas e índice UNIQUE activo.
Sin semillas, consumo ni modificación de recetas. Servicio inyectable y rutas
administrativas en `/recetas/complementos`; resolución por categoría/cantidad y
previsión de composición/stock/costos sin escrituras. Solapamientos preparación/
servicio quedan por revisar, no se deduplican silenciosamente. Contratos,
archivos, límites y evidencia: [informe](implementaciones/QENTE-009-FIX-02.md).
POS tres etapas y Pedidos actuales siguen sin modelo persistente de venta/pago;
no se convierten registros históricos sin pago en ventas confirmadas.

## 7. Respaldos, WAL y recuperación

- `qente.db` es principal; WAL puede contener cambios confirmados aún no
  incorporados al principal; SHM coordina accesos. SQLite los gestiona.
- No copiar solo el principal activo, eliminar auxiliares ni mezclar archivos
  de estados diferentes. Una apertura readOnly puede actualizar SHM; tenerlo
  presente en pericias que exijan inmutabilidad byte a byte.
- `server/respaldo.js`: VACUUM INTO a archivo de nombre único, incorpora cambios
  confirmados del WAL; verifica integridad/FK y manifiesto con conteos/SHA-256.
- Desde FIX-02, los BLOB de comprobantes y sus metadatos están en la misma
  instantánea consistente: respaldar/restaurar la SQLite completa incluye adjuntos,
  sin coordinar carpetas externas. El hash protege la copia completa y cada
  adjunto conserva su SHA-256. No restaurar archivos de adjuntos por separado.
- Respaldo antes de migraciones pendientes y manual mediante:

  ```sh
  node scripts/respaldar-db.js /data/qente.db /data/backups
  ```

  Abre origen readOnly, sin app/seed/migraciones. El argumento describe un destino
  de copias, nunca el archivo operativo.
- Conservar copia **fuera del volumen**, verificar hash/integridad y ensayar
  recuperación aislada. Copias solo en `/data/backups` no protegen la pérdida
  de todo el volumen. No hay automatización externa compleja implementada.
- Recuperar solo con autorización y aplicación sin conexiones: preservar estado
  actual, validar copia separada, resolver destino/conflictos y verificar antes
  de habilitar escrituras. No hay restauración automática.
- Separar desarrollo, pruebas y producción; no versionar bases, WAL/SHM,
  respaldos o secretos. `.gitignore` ya cubre esos archivos/carpetas.

## 8. Pruebas, despliegue y límites de evidencia

La política vigente, el aislamiento obligatorio y el inventario de scripts están
en [PRUEBAS.md](PRUEBAS.md). Aquí solo se registran los límites de despliegue y
de evidencia.

`server/seguridad-pruebas.js` exige entorno de test, `DB_PATH` absoluta temporal
y rutas reales; API/UI destructivas comparan además la marca del servidor.
`test/limpiar.js` sigue siendo destructivo aunque rechace una base operativa.
No convertir una autorización de datos de prueba remotos en permiso para usar
producción como fixture.

Pruebas reportadas en FIX-01: persistencia entre procesos, rechazos, integridad,
WAL/respaldos, conservación e idempotencia; comprobación focalizada de C.
No se ejecutaron pruebas nuevas durante DOC-001. Linux/permisos/montaje reales
y persistencia entre despliegues siguen pendientes; lectura de un informe
no sustituye su comprobación.

Procedimiento exacto de Railway (mantenimiento, variables con skip-deploys,
volumen, traslado o base nueva y arranque): [FIX-01](incidencias/QENTE-INC-002-FIX-01.md).
Cambios de volumen, variables, start command y push pueden disparar despliegues.
No aplicarlos automáticamente por leer esta guía.

**Nota histórica de INC-002:** el criterio original era demostrar con el propietario que un dato
autorizado sobrevive a un despliegue real. `/clean`, recarga de navegador,
aprobación del diseño o pruebas temporales locales no demuestran ese resultado.
En 006 el propietario confirma persistencia; no hay inspección remota nueva ni
constancia adicional de recuperación de bases antiguas. Ver nota vigente de incidencia.
