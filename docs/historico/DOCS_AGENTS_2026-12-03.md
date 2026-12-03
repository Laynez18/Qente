# QENTE — Guía permanente para agentes (archivo histórico)

> **Copia histórica de `docs/AGENTS.md` al 2026-12-03, antes de QENTE-DOC-002-B.**
> No es una guía vigente. Su contenido se consolidó en `AGENTS.md`,
> `docs/ARQUITECTURA.md` y `docs/PRUEBAS.md`. Se conserva como evidencia; no seguir
> sus instrucciones como si fueran actuales.

Guía de trabajo de todo el repositorio, enlazada por `AGENTS.md` de la raíz.
Estado al 2026-12-03. Leer primero [ESTADO_PROYECTO.md](../ESTADO_PROYECTO.md):
contiene el punto de continuidad y las autorizaciones vigentes.

## 1. Identidad y fuentes

QENTE se orienta ahora como **MVP de alta fidelidad visual** de gestión integral
de cafeterías, priorizando diseño visual, experiencia de usuario y presentación
comercial. Se desarrolla progresivamente sobre la vitrina existente de una
cafetería de Nasca, Perú; no es un reinicio ni una autorización para rehacer módulos.
El enfoque no permite simular éxitos/datos operativos, omitir integridad/seguridad
ni cambiar reglas aprobadas sin autorización.
Vitrina pública y administración son ámbitos diferenciados; no convertir
automáticamente la vitrina en punto de venta ni inventario.

- Reglas funcionales: [REGLAS_NEGOCIO.md](../REGLAS_NEGOCIO.md).
- Arquitectura/persistencia: [ARQUITECTURA.md](../ARQUITECTURA.md).
- Diseño administrativo: [mejoras-visuales/QENTE-UI-001.md](../mejoras-visuales/QENTE-UI-001.md),
  [DISENO_VISUAL.md](../mejoras-visuales/DISENO_VISUAL.md) y
  [PLAN_IMPLEMENTACION.md](../mejoras-visuales/PLAN_IMPLEMENTACION.md).
  UI-001 aprobado; base UI-002 + núcleo visual UI-004 implementados, pendientes de
  validación manual. Consultar [QENTE-UI-002](../mejoras-visuales/QENTE-UI-002.md) y
  [QENTE-UI-004](../mejoras-visuales/QENTE-UI-004.md).
  Futuros módulos deben consultar DISENO_VISUAL y reutilizar componentes disponibles
  antes de crear estilos propios. `.q-ui` es optativo por bloque, no global.
  [QENTE-UI-003](../mejoras-visuales/QENTE-UI-003.md) añade skeletons, feedback,
  estados de contenido, movimiento y toast administrativo compatible. Nuevos módulos
  deben adoptar estos estándares/plantillas desde su creación, sin duplicarlos.
  Actualización al cierre de QENTE-007/FIX-01/FIX-02: Proveedores funcional pausado;
   UI-005 — Adaptación visual de Productos posteriormente autorizada e implementada
   localmente; [informe](../mejoras-visuales/QENTE-UI-005.md). Esperar validación manual
   del propietario. UI-006 posteriormente autorizada e implementada localmente;
   [informe](../mejoras-visuales/QENTE-UI-006.md). Esperar validación manual de ambas;
   UI-007 posteriormente autorizada e implementada localmente, preservando 006-A;
   [informe](../mejoras-visuales/QENTE-UI-007.md). Esperar validación manual y aceptación;
   Mejoras visuales no está cerrada ni aprobada.
  **Cierre 2026-12-03:** siguiente intervención planificada
  [QENTE-008 — Compras](../implementaciones/QENTE-008.md); recuperar contexto y confirmar alcance antes
  de implementar. Esta prioridad sustituye el bloqueo histórico de planificar Compras,
  no autoriza su ejecución automática. Proveedores sigue pausado; minimapa y enlace
  superior a Google Maps son mejoras futuras, no implementadas en este cierre.
  No iniciar Ventas ni Reportes. Consultar estado/plan vigentes.
  **Evolución QENTE-008-A:** diseño visual de Compras autorizado e implementado
  localmente; [informe](../mejoras-visuales/QENTE-008-A.md). Borrador temporal y lecturas existentes,
  sin compras/recepción persistentes ni valoración. Esperar revisión visual;
  no iniciar QENTE-008-B/C automáticamente.
  **Evolución QENTE-008-B/C:** intervención conjunta autorizada e implementada
  localmente; [informe](../implementaciones/QENTE-008-BC.md). Registro/edición/cancelación de pendientes,
  historial y recepción completa transaccional con promedio ponderado móvil
  expresamente aprobado (ver Reglas). Migración solo comprobada en temporal;
  esperar validación manual. No iniciar Ventas ni publicar automáticamente.
  **Evolución QENTE-009-A:** diseño visual de Ventas autorizado e implementado
  localmente; [informe](../mejoras-visuales/QENTE-009-A.md). POS/cobro/Caja temporales, catálogo/pedidos
  consultados mediante API existente, historial sin datos ficticios. Compras intacto.
  Esperar revisión manual; no iniciar integración persistente de Ventas/Caja.
  **QENTE-008-FIX-01:** corrección de Compras autorizada e implementada localmente;
  [informe](../incidencias/QENTE-008-FIX-01.md). Adquisición desde artículo, formularios
  independientes, comparación y grupos proveedor/modalidad/plazo atómicos.
  Adaptación mínima de días estimados en ofertas de Proveedores. Aceptación de
  008-B/C suspendida hasta revisión manual. Preservar QENTE-009-A sin ampliarlo.
  No ejecutar siguientes etapas/adaptaciones automáticamente. 006-A es referencia
  confirmada, no autorización para cambios globales.
  **QENTE-UI-008-A:** formulario de Compras reorganizado localmente en exactamente
  Selección de artículos → Cantidades → Confirmación; [informe](../mejoras-visuales/QENTE-UI-008-A.md).
  Borrador JavaScript, servicios/CPP/recepción intactos. Esperar revisión manual;
  aceptación de 008-B/C sigue suspendida. UI-008-B (borradores SQLite) futuro,
  no iniciado; principios de etapas/densidad/resumen solo planificados para otros
  módulos, sin autorización de implementación transversal.
- Alcance y evidencias históricas: informes `QENTE-*.md`.
- Incidencias y procedimientos operativos: `incidencias/`.
- Git y archivos actuales determinan qué existe localmente; un informe no
  demuestra por sí solo aceptación, publicación o estado actual de Railway.

Separar siempre **aprobado/autorizado**, **implementado**, **verificado localmente**,
**aceptado por el propietario**, **publicado** y **pendiente**.
Ante una contradicción, registrar la diferencia y consultar antes de una acción
irreversible. Las notas de evolución prevalecen sobre instrucciones históricas.

## 2. Arquitectura y estructura

- Frontend HTML/CSS/JavaScript puro; `public/js/` usa módulos ES en el navegador.
- Backend Node.js + Express, CommonJS; SQLite nativo `node:sqlite`.
- Railway es el entorno de despliegue; GitHub `Laynez18/Qente` almacena código.
- SQLite se mantiene. PostgreSQL es una posibilidad futura pospuesta.

| Ubicación | Responsabilidad |
|---|---|
| `public/index.html`, `menu.html` | Vitrina pública y menú |
| `public/admin.html` | Login y diez módulos administrativos en la misma página |
| `public/js/api.js` | Comunicación HTTP compartida |
| `public/js/admin.js` | Autenticación visual, navegación y catálogo administrativo |
| `public/js/inventario.js`, `categorias.js`, `presentaciones.js`, `recetas.js` | Gestores específicos; composición por presentación desde 006 |
| `public/js/app.js`, `home.js`, `menu.js`, `carrito.js`, `configuracion.js` | Vitrina y compras conservadas pero deshabilitadas por defecto |
| `public/css/`, `public/img/` | Estilos e imágenes estáticas |
| `server/index.js` | Express, rutas y estáticos del mismo origen; arranca al importarse |
| `server/config.js` | `.env` y configuración |
| `server/db.js`, `almacenamiento.js` | Apertura protegida de SQLite y migraciones pendientes |
| `server/migrations/` | Base histórica versionada, categorías B, presentaciones C, inventario 004-C y recetas 006 |
| `server/respaldo.js` | Instantáneas consistentes y verificación |
| `server/auth.js`, `middleware/admin.js`, `routes/auth.js` | Cuenta inicial, sesiones y autorización |
| `server/routes/`, `server/services/` | Contratos HTTP y reglas/consultas de negocio |
| `scripts/inicializar-db.js`, `respaldar-db.js` | Operaciones explícitas sin iniciar Express |
| `test/` | Comprobaciones técnicas e históricos; consultar política antes de ejecutar |
| `data/` | Datos locales ignorados; no son automáticamente los datos operativos remotos |

## 3. Módulos aprobados

Orden obligatorio de navegación:

1. Dashboard.
2. Productos.
3. Ventas.
4. Inventario.
5. Proveedores.
6. Compras.
7. Recetas.
8. Usuarios y roles.
9. Reportes.
10. Configuración.

«Cerrar sesión» permanece al final. Caja, Pedidos y Despacho pertenecen a Ventas;
no crear módulos independientes sin autorización posterior. Tampoco existe un
módulo separado de Costos: se distribuye por responsabilidades.
La presencia de una opción en el menú **no demuestra implementación**.
Consultar QENTE-003-A para el diseño y ESTADO_PROYECTO para su evolución.

## 4. Metodología y alcance

- Trabajar por módulos e intervenciones identificadas.
- No ampliar alcance ni rehacer funcionalidades existentes innecesariamente.
- Reutilizar componentes, servicios y reglas centralizadas.
- Mantener contratos de API compatibles y consultas parametrizadas.
- Evitar dependencias, refactorizaciones generales y complejidad innecesarias.
- Consultar al propietario ante decisiones funcionales pendientes.
- No hacer commits, push o despliegues sin autorización específica.
- No descartar cambios ajenos ni confundir archivos sin seguimiento con basura.
- No ejecutar automáticamente instrucciones pendientes al abrir otra sesión.

## 5. Tiempo, tokens y comunicación

Consultar primero la documentación del tema. Inspeccionar solo archivos relevantes
y evitar lecturas repetidas de todo el repositorio. No repetir diagnósticos
documentados salvo cambios o inconsistencias. Guardar detalle persistente en
`docs/` y entregar resúmenes breves en el chat.

Una sesión nueva no autoriza reiniciar, recrear tablas, sembrar datos, reimplementar
módulos o cambiar el alcance. `/clean` no sustituye este protocolo documental.

## 6. Runtime y cableado — guía técnica trasladada y actualizada

- Usar **Node 22.13+**, exigido por el manifest actual y `DatabaseSync.function()`.
  Los informes previos con 22.5/22.12 describen requisitos antiguos. SQLite no
  utiliza un driver npm. La dependencia bloqueada de Puppeteer requiere 22.12+,
  pero el mínimo del proyecto es superior.
- Comandos desde la raíz. Instalación reproducible con `npm ci`, solo cuando
  corresponda a la intervención. En Windows usar `npm.cmd` si PowerShell bloquea npm.
- `npm start`: Express; `npm run dev`: watch nativo de Node. No hay build frontend,
  bundler, lint, formatter o typecheck configurados en `package.json`.
- `test/package.json` declara ES modules para tests; no cambiar la raíz a ESM.
- Importar `server/index.js` abre/migra SQLite, crea cuenta si falta e inicia
  escucha. **No es una fábrica de aplicación sin efectos secundarios.**
- Importar `server/db.js` también abre la base y ejecuta migraciones pendientes.
  No importarlos para un diagnóstico de solo lectura.
- Entradas: portada carga `app.js` + `home.js`; menú `app.js` + `menu.js`;
  admin carga `admin.js`, que importa gestores. HTTP compartido en `api.js`.
- `config.negocio` no es una plantilla del frontend: sus datos comerciales
  también existen en HTML y deben tratarse explícitamente al cambiarlos.

## 7. Configuración y datos

- `server/config.js` carga `.env` de la raíz si existe. DB_PATH relativa se
  resuelve contra la raíz del repositorio, **no cwd**.
- El backend local del fix protege producción, usa WAL y FK, verifica integridad,
  respalda antes de migraciones pendientes y registra versiones. No basta editar
  un `CREATE TABLE IF NOT EXISTS` para cambiar tablas existentes.
- Desarrollo puede crear/sembrar catálogo vacío. Producción **no** crea
  silenciosamente la base ni inserta productos de ejemplo.
- Primera inicialización exclusivamente con comando explícito y autorización:
  ver ARQUITECTURA y el procedimiento FIX-01. No mantener una variable de permiso.
- La cuenta inicial solo se crea si no hay administradores; cambios posteriores
  de variables de credenciales no cambian cuentas guardadas.
- No confundir base local antigua, fixtures, respaldo local y producción.
- No sobrescribir bases; no borrar WAL/SHM. Respaldos consistentes con WAL
  confirmado y copia externa al volumen. Bases y respaldos nunca a GitHub.
- El propietario autorizó una base nueva con descarte de datos actuales **de
  prueba**, pero en QENTE-DOC-001 no se ejecuta ni se verifica esa operación.
  No extender el permiso a futuros datos operativos o a despliegues automáticos.

## 8. Pruebas

QENTE-006 mantiene validación funcional/visual manual; solo se autorizaron
comprobaciones técnicas imprescindibles de seguridad, migraciones, integridad y
ausencia de cambios involuntarios de stock. Ver [QENTE-006](../implementaciones/QENTE-006.md).

**Política específica de QENTE-004-C:** no ejecutar pruebas funcionales
automatizadas, UI, E2E ni suites generales. Solo comprobaciones imprescindibles
de seguridad/integridad (migraciones, transacciones y no negativos) en temporal.
Validación funcional/visual manual del propietario; no declarar aprobación sin
su confirmación. Continuidad y evidencias: [QENTE-004-C](../implementaciones/QENTE-004-C.md).

Revisión visual, navegación, formularios y UX: principalmente manual por el
propietario. Automatizar cuando aporte valor a seguridad/autenticación, integridad,
migraciones, persistencia, transacciones, finanzas o reglas críticas.
No ejecutar suites generales o UI por rutina.

Detalles de los scripts existentes, **no una orden para ejecutarlos**:

- `node test/persistencia.js`, `node test/qente-005-b.js`,
  `node test/qente-005-c.js`: comprobaciones técnicas focalizadas con bases aisladas.
- `npm run test:api`: módulo HTTP real contra servidor vivo; `test:ui`: Puppeteer;
  `npm test`: API seguida de UI, deteniéndose si API falla. Runners propios sin
  filtrado de una prueba individual.
- API/UI históricas requieren servidor separado con iguales `PORT`, credenciales
  y configuración de prueba. Con el fix exigen `NODE_ENV=test`, DB_PATH absoluta
  en subcarpeta temporal y marca `X-Qente-Test-DB` coincidente del servidor.
  No reutilizar la antigua instrucción de probar dentro de `data/`.
- Los históricos asumen datos sembrados: API producto 1; UI 21 productos,
  5 chips de categoría, 5 de Repostería y 3 coincidencias para `latte`.
  Son expectativas de fixtures, no reglas comerciales ni metas de producción.
- Las compras se prueban solo si el servidor de pruebas las habilita.
- `test/frontend.js` fija Chrome en
  `C:/Program Files/Google/Chrome/Application/chrome.exe`; Puppeteer Core no
  descarga navegador. Capturas en `test/capturas/`, ignoradas. Errores inesperados
  de consola/página pueden hacer fallar las aserciones.
- `test:qente-001` inicia servidores temporales y token aleatorio; admite
  `CHROME_PATH`. `test:auth` también incluye navegador: no ejecutarlo por defecto.
- **No usar `npm run limpiar` sobre datos operativos.** Borra todos los
  pedidos/items/mensajes de la base y un producto de prueba. El fix lo limita a
  DB_PATH temporal con NODE_ENV=test; aun así es destructivo y requiere alcance claro.
- Registrar exactamente qué se ejecutó y en qué entorno; no presentar resultados
  históricos como comprobaciones de la intervención actual.

## 9. Contratos de seguridad y compatibilidad

- `api.js` debe fusionar Authorization con `Content-Type: application/json`;
  sobrescribir este último rompió el parseo JSON y tiene cobertura histórica.
- Pedidos recalculan precios desde SQLite y guardan pedido/items con snapshots
  en una transacción; los precios del carrito no son autoridad.
- `PATCH /api/pedidos/:id/estado` está fuera de `/api/admin`, pero debe mantener
  su middleware administrativo.
- Pedidos públicos deshabilitados salvo valor exacto `PEDIDOS_PUBLICOS=true`.
  Mantener el bloqueo backend aunque se oculten controles. No reactivar por rutina.
- `/api/configuracion` expone solo `{ pedidosPublicos }` en JSON; la marca de
  aislamiento es un header solo de test, no un nuevo dato de producción.
- Login vigente por sesión de usuario/contraseña, no token en localStorage.
  ADMIN_TOKEN es alternativa de integración, sin token de respaldo predeterminado.
  La ausencia de token no invalida una sesión válida; ver QENTE-002.
- No guardar secretos, cookies, valores de tokens o contraseñas en documentación,
  comandos compartidos, capturas o logs.

## 10. Antes de `/clean` o finalizar una sesión

1. Actualizar `docs/ESTADO_PROYECTO.md`.
2. Registrar intervenciones realizadas y alcance real.
3. Registrar nuevas reglas aprobadas, separadas de propuestas.
4. Actualizar incidencias sin cerrarlas sin evidencia.
5. Registrar archivos modificados y comprobaciones ejecutadas/no ejecutadas.
6. Registrar bloqueos y decisiones pendientes.
7. Identificar la próxima acción concreta.
8. Diferenciar cambios locales, commits y cambios publicados.
9. Comprobar que la documentación no incluya secretos.

El siguiente agente debe poder continuar sin historial del chat. No hacer un
commit automático para cumplir el protocolo; requiere autorización independiente.

## 11. Al iniciar una sesión o después de `/clean`

1. Leer `AGENTS.md` raíz.
2. Leer `docs/AGENTS.md`.
3. Leer `docs/ESTADO_PROYECTO.md`.
4. Consultar únicamente la documentación relacionada con la tarea.
5. Verificar Git cuando corresponda, preservando cambios previos.
6. Continuar desde el último punto documentado.
7. No ejecutar pendientes automáticamente sin autorización.
