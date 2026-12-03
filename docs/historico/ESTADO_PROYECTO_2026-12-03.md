# QENTE — Estado y continuidad (archivo histórico)

> **Copia histórica de `docs/ESTADO_PROYECTO.md` al 2026-12-03, antes de
> QENTE-DOC-002-B.** No es el estado vigente. Contiene la cronología acumulada
> hasta esa fecha, incluidas intervenciones posteriores a QENTE-DOC-001; no
> atribuir esos acontecimientos a DOC-001. El estado actual está en
> [../ESTADO_PROYECTO.md](../ESTADO_PROYECTO.md).

Actualizado: **2026-12-03, QENTE-UI-008-A implementado localmente; revisión manual pendiente**. Fuente de continuidad, no certificación
de despliegue. Guía: [AGENTS.md](../../AGENTS.md). Reglas: [REGLAS_NEGOCIO.md](../REGLAS_NEGOCIO.md).
Arquitectura: [ARQUITECTURA.md](../ARQUITECTURA.md).

## 1. Punto exacto de continuidad

**QENTE-UI-008-A — Formulario de compras por etapas implementado localmente.**
Esperar revisión manual del propietario; [informe](../mejoras-visuales/QENTE-UI-008-A.md).
Exactamente **Selección de artículos → Cantidades → Confirmación**, en el mismo
formulario independiente. Encabezado/pasos/acciones estables, área principal y
lateral ~70/30 adaptable, tablas compactas y cinco líneas por página.
Selección sin cantidades/precio real/comprobantes/notas; Cantidades conserva todo
el borrador y consolida por artículo/base compatible; Confirmación configura
grupos/modalidades/plazos/comprobantes y muestra total definitivo validado.
Recepción solo explícita por grupo; reintentos inciertos mantienen payload/clave
y bloquean edición/cierre. Borrador solo JavaScript; UI-008-B no iniciado.

Solo controlador/estilo de adquisición y versiones de caché en entradas.
Backend/API/Proveedores/Ventas sin cambios. Sintaxis JS y diff estáticos; sin
servidor, UI/E2E, suites, consultas HTTP ni acceso/migración de bases.
Git limpio al iniciar esta intervención; cambios actuales locales sin commit,
push o despliegue. Documentación actualizada en informe, guía y plan visual.
Aceptación de 008-B/C sigue suspendida; no iniciar rediseño global ni otras etapas.
Las notas FIX-01 siguientes son antecedentes: su configuración previa queda
sustituida por las tres etapas de UI-008-A, no sus reglas/servicios.

**QENTE-008-FIX-01 — Experiencia de adquisición/consulta autorizada e implementada
localmente. Aceptación de 008-B/C suspendida hasta validar esta corrección.**
Esperar revisión manual del propietario. [Informe](../incidencias/QENTE-008-FIX-01.md).

Listado exclusivo; adquisición/edición y consulta/recepción independientes,
sin modales superpuestos. Flujo desde artículo, búsqueda dinámica 300ms y
comparación por artículo/proveedor/modalidad/precio, cinco artículos/ofertas/líneas
por página. Ofertas seleccionadas individualmente, sin duplicación de presentación.
Configuración previa de cantidad/precio/modalidad, adquisición manual sin oferta,
resumen agrupado/comprobantes y compras independientes por proveedor/modalidad/plazo.
Registro conjunto atómico e idempotente; recepción completa solo de los grupos
marcados explícitamente como recibidos, resto pendientes. CPP y guardas conservados.

Migración aditiva `QENTE-008-FIX-01`: días opcionales de oferta a domicilio,
modalidad/condiciones/plazo históricos y enlaces de adquisición agrupada. Legados
conservan modalidad/plazo desconocidos. Proveedores solo añade el campo numérico
necesario. Código del listado enlaza a detalle histórico de solo lectura y acciones
permitidas. Cerrar conserva contexto; borrador/reintentos en memoria, sin recuperación
entre sesiones al forzar recarga.

Comprobaciones técnicas aisladas `test/integridad-compras-fix-01.cjs` y
`test/integridad-compras.cjs`: satisfactorias. Migración/rollback, persistencia,
FK, snapshots, grupos, recepción selectiva/atomicidad, NULL/cero/duplicados y CPP.
Solo sintaxis y revisión estática adicionales; sin servidor, base operativa,
UI/E2E ni suites funcionales. No Railway, reinicialización, commits, push o despliegue.
Archivos y contratos completos en el informe; incluye dos gestores frontend
separados y vistas compartidas, servicios/rutas/API/migración y CSS de Compras.

**Cambios previos QENTE-009-A conservados**, tanto en archivos propios como
cableado/documentación compartidos. Git tenía esos cambios pendientes al iniciar;
no se descartaron ni se dieron por publicados/aceptados. No intervenir Ventas ni
otras etapas. Validación manual pendiente: diseño/contexto/foco, filtros/orden,
selección/borradores/comprobantes, grupos/recepción, consulta histórica y móvil.
Las notas siguientes conservan el histórico de entregas, no sustituyen este punto.

**QENTE-009-A — Diseño visual de Ventas autorizado e implementado localmente.
Esperar revisión visual/funcional manual del propietario. No iniciar persistencia
de Ventas/Caja ni nuevas etapas automáticamente.** [Informe](../mejoras-visuales/QENTE-009-A.md).

Cuatro apartados internos: POS, Pedidos y despacho, Caja, Historial de ventas.
Catálogo comercial real con imágenes/fallback, búsqueda/categorías, presentaciones
y borrador temporal; distribución ~65/35 adaptable. Cobro inline con cuatro medios
y vuelto de efectivo, sin pagos/ventas reales. Caja e historial con plantillas
claramente pendientes, sin registros, aperturas o importes financieros inventados.
Tablero consulta pedidos existentes; los campos históricos no disponibles se
señalan, sin inferir presentaciones/mesa/preparación. Gestión anterior conservada
en desplegable identificado: sus selectores mantienen cambios reales de estados,
no financieros. Botones nuevos del tablero son de vista previa.

Archivos nuevos: `public/js/ventas.js`, `public/css/ventas.css`, `docs/QENTE-009-A.md`.
Integración mínima en `public/admin.html`, `public/js/admin.js`; continuidad en
este estado y `docs/AGENTS.md`. Git limpio al comenzar; Compras y backend intactos.
Solo sintaxis JS/revisión estática/diff; sin pruebas UI/funcionales/E2E/suites,
servidor, consultas HTTP ejecutadas, bases, nuevos endpoints, migraciones,
stock/costos, infraestructura, commits, push o despliegues.

Pendiente manual: imágenes, presentaciones, cantidades/notas/mesa/borrador,
vuelto, tablero/legado, estados sin datos, móvil/zoom/foco/scroll/sticky.
Compras 008-B/C conserva validación y aceptación pendientes; no se reabre ni modifica.
La autorización 009-A sustituye el bloqueo histórico de iniciar **su diseño visual**,
no autoriza Ventas persistente ni acepta entregas anteriores.

**QENTE-008-B/C — Compras funcional e integración autorizadas conjuntamente e
implementadas localmente. Esperar validación funcional/visual del propietario.
No iniciar Ventas.** Informe: [QENTE-008-BC](../implementaciones/QENTE-008-BC.md).

Enfoque actualizado: **MVP de alta fidelidad visual de gestión integral de
cafeterías**, priorizando diseño/UX/flujos reales, sobre lo existente.
El propietario aprobó expresamente promedio ponderado móvil: convertir a base
actual; stock positivo con costo NULL bloquea recepción completa; stock cero usa
adquisición; costo cero conocido participa como cero; aritmética exacta previa,
única aproximación del cociente final a REAL. Céntimos enteros de Compras,
snapshots históricos intactos y transacción única para recepción/stock/costos.
Política completa en `REGLAS_NEGOCIO.md` §9.1.

Registro pendiente, edición/cancelación solo de pendientes, historial/indicadores/
filtros reales y recepción completa atómica (incluido registrar+recibir).
Editor 008-A conservado, búsqueda por proveedor/artículo/oferta o sin oferta,
cinco resultados y cinco líneas por página, referencia como precio inicial editable,
presentaciones personalizables, resumen completo y revisión backend antes de
confirmar. Impedimentos diferenciados sin cambios parciales, claves idempotentes,
versionado, snapshots y responsables del servidor.

Migración `QENTE-008-BC` aditiva y registrada tras 007; **solo comprobada en
SQLite temporal**, sin abrir/migrar ni sustituir bases operativas. No servidor,
Railway, infraestructura, commits, push ni despliegues. Comprobación técnica
`node test/integridad-compras.cjs` pasó: atomicidad/rollback, conversiones,
costos/NULL/cero, céntimos, inmutabilidad, snapshots/reintentos/versiones.
Sintaxis/revisión estática; sin UI/E2E ni suites funcionales automatizadas.
También pasó `node test/integridad-inventario.cjs`, comprobación técnica aislada
del servicio central (migración, rollback, no negativos e historial inmutable).

Archivos/endpoints/checklist en informe 008-BC. Backend nuevo de Compras y
valoración, migración/router; integraciones mínimas en runner/router admin,
API/entrypoints y editor/CSS existentes. Compatibilidad económica acotada en
movimientos/conversiones/Recetas para costos REAL periódicos, sin cambiar
cantidades estrictas, recetas, precios comerciales ni frontend de otros módulos.
Documentación: informe, estado, reglas, arquitectura, guías y notas 008/008-A.
Git estaba limpio al iniciar esta intervención; no se descartaron cambios ajenos.

Pendiente: validación manual integral (listado/formularios/5-10 páginas, costos,
recepción/stock/alertas/Kardex, borradores/reintentos, accesibilidad/móvil).
Recuperación de clave de intento tras forzar recarga no implementada: verificar
historial antes de recrear una compra de resultado incierto. No declarar aprobación
de esta entrega, 008-A o Mejoras visuales previas. Proveedores funcional pausado.
No iniciar Ventas/Reportes ni nuevas etapas automáticamente.

Las notas siguientes conservan la evolución histórica; la autorización conjunta
008-B/C sustituye únicamente sus bloqueos de ejecución de Compras.

**QENTE-008-A — Diseño visual de Compras autorizado e implementado localmente.
Esperar revisión visual del propietario. No iniciar QENTE-008-B/C.**
Informe: [QENTE-008-A](../mejoras-visuales/QENTE-008-A.md).

Editor integrado, consultas reales de proveedores/ofertas/artículos, dos modalidades
de búsqueda y borrador temporal con cinco líneas por página, precios referenciales/
reales separados y resumen completo adaptable. Detalle y recepción como vistas
previas explícitas; Registrar compra/Registrar y recibir no persisten ni alteran stock.
Historial/indicadores/filtros operativos pendientes de integración, sin registros
ficticios ni ceros simulados. No se definió valoración.

Archivos de esta intervención: nuevos `public/js/compras.js`, `public/css/compras.css`;
integración mínima en `public/admin.html`, `public/js/admin.js` y wrapper de lectura
de ruta existente en `public/js/api.js`. Documentación: informe 008-A, este estado,
nota en `docs/QENTE-008.md` y `docs/AGENTS.md`. Cambios documentales previos preservados.
Comprobaciones solo estáticas/sintaxis/diff; sin servidor, pruebas UI/funcionales/
E2E/suites, consultas HTTP ejecutadas ni base operativa. Sin backend, endpoints
nuevos, migraciones, stock/costos/reglas, commits, push o despliegues.
Validación manual pendiente: navegación, borradores, búsquedas/páginas, cálculos
estimativos, errores, teclado/foco, móvil/zoom/sticky y recepción sin efectos.
Mejoras visuales/UI-005/006/007 siguen sin aceptación integral; Proveedores pausado.

La autorización de 008-A sustituye únicamente la espera de implementación **visual**
descrita en el cierre histórico siguiente; no autoriza Compras funcional.

**Próxima intervención planificada: [QENTE-008 — Compras](../implementaciones/QENTE-008.md).**
En la siguiente sesión, recuperar contexto mínimo y presentar/confirmar su alcance
antes de implementar. Este cierre solo autoriza/documenta la planificación;
no inicia Compras ni sus reglas de recepción/valoración. Sustituye las notas
históricas de no planificar Compras. No iniciar Ventas ni Reportes.

### Decisiones vigentes y estado real

- **Aprobado como enfoque (actualizado en 008-B/C):** QENTE es un **MVP de alta fidelidad visual**,
  priorizando diseño visual, experiencia de usuario y presentación comercial.
  Continúa sobre lo existente, sin rehacer módulos, simular operaciones exitosas
  ni debilitar seguridad, persistencia o integridad. No implica preparación
  certificada para producción ni aprobación integral de entregas.
- **Autorizado e implementado:** UI-005 (Productos/presentaciones/categorías),
  UI-006 (Inventario/categorías/mermas/ajustes/Kardex) y UI-007 (Recetas).
  Se reutilizan UI-002/003/núcleo UI-004 y Recetas/006-A, sin cambios backend/API/
  BD/reglas. Referencias, archivos y checklists en sus informes.
- **Pendiente de aceptación:** validación visual/funcional manual del propietario
  junto con ChatGPT de UI-005/006/007 y entregas previas sin confirmación.
  **Mejoras visuales no se declara cerrada ni aprobada.** UI-001 sí tiene
  aprobación documentada; UI-004 continúa siendo núcleo parcial, no entrega total.
- **Proveedores:** funcional pausado; QENTE-007/FIX-01/FIX-02/artículos relacionados
  ya implementados, aceptación pendiente según su informe. **Minimapa y enlace
  superior a Google Maps** quedan registrados como mejoras futuras solicitadas,
  no implementadas en este cierre; datos, ubicación y alcance técnico por acordar.

### Registro de la sesión y cierre

Avances: Productos con editor por secciones y presentaciones de cinco; Inventario
con estados/indicadores reales y flujos reorganizados; Recetas consolidada sin
perder páginas 10/5/5, borrador/copia/cálculo completo ni cancelación FIX-01.
Detalle: [UI-005](../mejoras-visuales/QENTE-UI-005.md),
[UI-006](../mejoras-visuales/QENTE-UI-006.md),
[UI-007](../mejoras-visuales/QENTE-UI-007.md).

**Archivos de implementación de estas intervenciones:** `public/admin.html`;
`public/css/productos.css`, `inventario-ui.css` (nuevo), `recetas.css`;
`public/js/admin.js`, `categorias.js`, `presentaciones.js`, `inventario.js`,
`movimientos.js`, `recetas.js`. El historial/alcance individual está en cada informe.
Se conservaron las ediciones documentales anteriores de QENTE-007.

**Este cierre modifica solo documentación:** `AGENTS.md`, `docs/AGENTS.md`,
`docs/ESTADO_PROYECTO.md`, `docs/REGLAS_NEGOCIO.md`, `docs/QENTE-007.md`,
`docs/QENTE-008.md` (nuevo), `docs/mejoras-visuales/DISENO_VISUAL.md`,
`PLAN_IMPLEMENTACION.md` y `QENTE-UI-005.md`, `QENTE-UI-006.md`, `QENTE-UI-007.md`.

**Evidencia:** las implementaciones anteriores solo tuvieron las comprobaciones
estáticas descritas en sus informes, no pruebas funcionales/visuales/UI/E2E/suites.
En este cierre: lectura documental y consulta Git; **sin pruebas ni cambios de
código**, servidor, bases, migraciones, infraestructura, commits, push o despliegues.
`git status --short` estaba limpio al comenzar el cierre; los cambios anteriores
ya no figuraban pendientes. No se investigó cómo se incorporaron ni se verificó
publicación/remoto. El árbol limpio no prueba aceptación, commit del agente o despliegue.

**Incidencias/limitaciones abiertas:** no se añaden diagnósticos ni se cierran
incidencias sin evidencia. UI-006 no tiene vista previa API de equivalencia/saldo
posterior; permanece documentada, sin nuevas fórmulas. Pendientes comunes:
ancho/móvil/zoom/scroll, foco y retorno entre overlay/dialog, borradores y páginas,
costos cero/desconocidos, doble envío/error/reintento y reduced-motion. QENTE-007
conserva sus validaciones; INC-002 y demás incidencias de §6 no cambian de estado.
Persistencia confirmada por el propietario previamente; no reinicializar ni
reabrir diagnósticos de infraestructura por rutina.

### Inicio recomendado después de `/clean`

Leer `AGENTS.md` → `docs/AGENTS.md` → este punto de continuidad →
`docs/QENTE-008.md`. Consultar solo reglas/arquitectura/proveedores y estándares
pertinentes allí enlazados, revisar Git y confirmar el alcance de Compras.
No ejecutar automáticamente validaciones o pendientes ni retomar Proveedores.
Sesión preparada documentalmente para `/clean`; el comando no se ejecuta aquí.

### Entrega previa UI-007 (aceptación pendiente)

**QENTE-UI-007 — Adaptación visual de Recetas autorizada e implementada localmente.
Detenerse para validación manual del propietario junto con ChatGPT. No declarar
cerrada ni aprobada la etapa de Mejoras visuales.** Se preservó la UX 006-A/FIX-01:
distribución, directo/preparado, cinco artículos/ingredientes, borrador completo,
copia, cálculo backend y cancelación. Componentes compartidos sustituyen estilos
genéricos duplicados; costos/precio/margen del listado usan datos API existentes.
[Informe, archivos, limitaciones y checklist](../mejoras-visuales/QENTE-UI-007.md).

Solo sintaxis JS, HTML/DOM/IDs/importaciones/CSS/diff y comparación estática de
payload/huella/resumen/cierre con HEAD. Sin servidor, pruebas funcionales/UI/E2E/
suites, bases, commits, push ni despliegues. Sin cambios backend/API/reglas o
otros módulos. Cambios previos conservados. UI-005/UI-006 y validaciones anteriores
siguen pendientes; autorizar UI-007 no las acepta. No iniciar Compras, Ventas ni
Reportes; Proveedores funcional permanece pausado.

### Intervención previa UI-006 (aceptación pendiente)

**QENTE-UI-006 — Adaptación visual de Inventario autorizada e implementada
localmente. Detenerse para validación manual del propietario junto con ChatGPT.**
Catálogo/indicadores/alertas, formulario por secciones, categorías, mermas,
ajustes y Kardex adoptan UI-002/003/núcleo UI-004, con Recetas/Productos como
referencia. Equivalencia y saldo posterior de vista previa quedan pendientes por
falta de datos API; sin añadir fórmulas ni cambiar backend/API/BD/reglas.
Informe/archivos/checklist: [QENTE-UI-006](../mejoras-visuales/QENTE-UI-006.md).

Solo comprobaciones estáticas: sintaxis JS, HTML/IDs/referencias/import map,
CSS e imports y diff. Sin servidor, pruebas funcionales/UI/E2E/suites, bases,
commits, push ni despliegues. Cambios anteriores conservados. UI-005 sigue
pendiente de aceptación; autorizar UI-006 no la aprueba. Proveedores pausado;
no iniciar Compras, Ventas ni Reportes. UI-007 fue autorizada posteriormente,
según la continuidad vigente anterior.

### Intervención previa UI-005 (aceptación pendiente)

**QENTE-UI-005 — Adaptación visual de Productos autorizada e implementada
localmente; detenerse para validación manual del propietario.** Catálogo, editor
por secciones, presentaciones (cinco por página) y categorías comerciales (diez),
componentes UI-002/003/núcleo UI-004 y Recetas/006-A como referencia. Overlay
conservado, borradores/descartes, foco, cargas y procesamiento; sin cambios
backend/API/BD/reglas ni otros módulos. Detalle, archivos, limitaciones y checklist:
[QENTE-UI-005](../mejoras-visuales/QENTE-UI-005.md).

Solo comprobaciones estáticas: sintaxis de tres JS, HTML/IDs/referencias/import
map, CSS y diff. Sin servidor, pruebas funcionales/UI/E2E/suites ni bases.
Cambios documentales anteriores conservados. Sin commits, push o despliegues.
Implementado no significa aprobado, validado visualmente ni publicado.
Proveedores permanece pausado; no iniciar Compras, Ventas ni UI-007.
UI-006 fue autorizada después, según la continuidad vigente anterior.
Recetas/006-A sigue como referencia, no se ha modificado su editor.

### Cierre documental previo de QENTE-007 (histórico conservado)

**Estado real:** QENTE-007 y sus correcciones están implementados; el propietario
manifestó que el módulo funciona, pero no confirmó aceptación integral de FIX-01,
FIX-02 ni del complemento de artículos relacionados. Sus recorridos visuales,
formularios, paginación de cinco, retorno/contexto y errores siguen pendientes
de validación manual. FIX-01 corresponde a la corrección documentada originalmente
como **QENTE-007-LAYOUT-01**; no son dos implementaciones distintas.

**Evidencia y archivos:** implementación base, archivos y comprobación técnica
SQLite `:memory:` en [QENTE-007](../implementaciones/QENTE-007.md). FIX-01 modificó CSS propio y versión
en HTML; FIX-02/complemento modificaron gestor/CSS de Proveedores y versiones de
`admin.js`/`admin.html`, más informe y estado. En los fixes solo se hicieron
comprobaciones estáticas/sintaxis; no pruebas UI/funcionales ni BD operativa.
Incidencias visuales atendidas en código, no cerradas como aceptadas. Sin nuevos
bloqueos técnicos conocidos; las incidencias históricas de §6 conservan su estado.

**Este cierre es solo documental:** actualiza estado, informe de 007, plan,
diseño y guía de continuidad; no modifica código, datos o infraestructura ni
ejecuta pruebas adicionales. `git status --short` estaba limpio al iniciar el
cierre: las modificaciones de implementación anteriores ya no aparecen como
pendientes en el árbol. Esto no prueba publicación, despliegue ni aprobación.
El agente no realizó commits, push ni despliegues; conservar las nuevas ediciones
documentales. Preparado para `/clean`, sin ejecutar automáticamente la siguiente etapa.

**QENTE-007-FIX-02:** integración visual/dinámica de Proveedores tomando Recetas
como referencia. Ficha cohesionada, formularios por secciones y editor amplio con
resumen; «Artículos relacionados» permanente bajo el editor, buscador propio y
cinco ofertas/resultados visibles, sin cambiar las páginas API de diez. Etiquetas
de artículos ya relacionados, nuevas presentaciones y acceso a reactivación.
Contexto/borradores conservados y refresco tras operaciones sin recargar página.
Solo gestor/CSS de Proveedores, versiones de carga y documentación; sin backend,
BD, contratos, reglas o cambios en otros módulos. Sintaxis/revisión estática,
sin ejecución UI/funcional. Detalle en [QENTE-007](../implementaciones/QENTE-007.md).
**Pendiente de validación del propietario**, sin commits/push/despliegues.

**Corrección posterior QENTE-007-LAYOUT-01:** distribución visual de Proveedores
ajustada localmente para ocupar el ancho administrativo, contener tablas y adaptar
indicadores/filtros/formularios/ficha. Solo CSS propio y versión de carga; detalle
en [QENTE-007](../implementaciones/QENTE-007.md). Sin cambios funcionales/BD ni pruebas de interfaz.
Pendiente de validación visual del propietario; sin commits/push/despliegues.

**Última intervención:** [QENTE-007](../implementaciones/QENTE-007.md), Proveedores y catálogo de
abastecimiento implementados localmente. Tres apartados internos, CRUD/bajas lógicas,
modalidades dinámicas, ficha/contactos/notas, ofertas sobre artículos existentes,
precios referenciales céntimos/NULL/cero y equivalentes centralizados. Filtros,
indicadores reales, 10 por página y adopción de UI-002/003/núcleo UI-004.
Migración aditiva QENTE-007 registrada; solo comprobada en SQLite `:memory:`.
Sin cambios en stock/costos/Recetas/precios comerciales, Compras, vitrina o Railway.
Sintaxis e integridad técnica aislada satisfactorias; sin pruebas funcionales
exhaustivas/UI/E2E/suites ni BD operativa. **Pendiente de validación manual**.
Sin commits/push/despliegues. Cambios previos de Mejoras visuales conservados.
No iniciar QENTE-008 ni otras etapas hasta recibir autorización independiente.

**Intervención previa:** [QENTE-UI-003](../mejoras-visuales/QENTE-UI-003.md), última
infraestructura transversal antes de retomar funcionalidad. Implementación local:
skeletons/ciclo de carga, estados de contenido, feedback de botones, movimiento/
reduced-motion y toast administrativo único/3600ms/cuatro severidades, visible en
dialog mediante reubicación de la misma instancia. Integración mínima en Recetas,
sin adaptación completa ni cambios backend/BD/API/reglas/cálculos/login/vitrina.
Solo comprobaciones estáticas; sin pruebas funcionales/visuales/UI/E2E/suites,
servidor, bases, commits, push o despliegues. **Pendiente de validación manual.**
Se conservaron los cambios locales previos de UI-002/núcleo UI-004 sin descartarlos.

**Decisión histórica del propietario en UI-003 (UI-005 reprogramada en este cierre):** UI-005/006/007 quedaban **aplazadas** hasta
finalizar las funcionalidades principales. Homogeneización final posteriormente.
Los nuevos módulos deben usar los componentes, plantillas, skeletons, notificaciones,
estados y feedback compartidos desde su creación. Siguiente etapa: desarrollo
funcional de **Proveedores**, posteriormente autorizado e implementado en QENTE-007.
La aceptación manual de UI-003 no se infiere de esa autorización.

**Intervención previa:** [QENTE-UI-002](../mejoras-visuales/QENTE-UI-002.md) junto al
[núcleo visual UI-004](../mejoras-visuales/QENTE-UI-004.md), autorizados tras aprobación
de UI-001. Implementados localmente; **pendientes de validación manual y aceptación**.
Nueva base `public/css/admin-componentes.css` opt-in `.q-ui`, aliases/escala y clases
visuales de encabezados, indicadores, botones, tablas, estados, formularios, modales,
filtros y paginación. Adopción real solo encabezado/cuatro indicadores de Recetas;
IDs y eventos conservados, sin cambios JS. Ocho plantillas HTML documentales;
**UI-004 no está completo**. Sin skeletons, animaciones nuevas, cambios de toast o
controladores genéricos. Backend/BD/API/reglas/cálculos intactos.
Solo comprobaciones estáticas; sin pruebas funcionales/visuales/UI/E2E, servidor,
bases, commits, push ni despliegues. **Detenerse y esperar validación del propietario.**

**Intervención previa:** [QENTE-UI-001](../mejoras-visuales/QENTE-UI-001.md),
diagnóstico y planificación del sistema de diseño, **exclusivamente documental**.
Se inventariaron frontend, tokens, componentes, toast, cargas/modales y riesgos.
Nuevos [estándares](../mejoras-visuales/DISENO_VISUAL.md) y
[plan UI-002..007](../mejoras-visuales/PLAN_IMPLEMENTACION.md), pendientes de aprobación.
Sin modificar HTML/CSS/JS, backend, bases, API, vitrina o Railway; sin servidor,
pruebas funcionales/visuales/E2E/suites, commits, push ni despliegues.
UI-001 aprobado por el propietario al autorizar UI-002; el diagnóstico histórico
no certifica comportamiento renderizado ni autoriza otras etapas automáticamente.

**Confirmación en la solicitud UI-001:** QENTE-006-A es referencia visual/dinámica
aprobada por el propietario para esta línea. Prevalece sobre su nota histórica de
validación pendiente en ese aspecto; no implica aceptación funcional integral de
006/FIX-01, pruebas de accesibilidad ni aprobación del sistema compartido propuesto.

**Última intervención funcional:** QENTE-006-FIX-01, cancelación de composiciones,
documentada en [QENTE-006](../implementaciones/QENTE-006.md#qente-006-fix-01--cancelación-de-composiciones).
Cancelar junto a Guardar, confirmación solo ante diferencias del borrador completo,
cierre común con X/Escape y limpieza temporal sin recargar listado ni perder sus
filtros/búsqueda/página. Reabrir carga datos guardados. Solo frontend del editor,
versiones de carga y documentación; backend/BD/reglas intactos. Agua: artículo
normal de Inventario, sin clasificaciones nuevas. Implementado localmente; pendiente
de validación manual/aceptación. Sintaxis y revisión estática, sin pruebas
funcionales/UI/E2E, servidor, bases, commits, push o despliegues.

**Intervención previa:** [QENTE-006-A](../implementaciones/QENTE-006-A.md), UX de «Recetas y composición
comercial», implementada localmente; pendiente de validación manual/aceptación.
Semántica visual, limpieza de filtros, ambas modalidades en listado de presentaciones
activas, 10 registros principales y 5 ingredientes/artículos visibles. Borrador
completo conservado al paginar; recálculo backend de todos los ingredientes y resumen
económico diferenciado. Solo ajustes de lectura indispensables en servicio de Recetas,
sin nuevos contratos HTTP, escrituras, migraciones o modificación de bases.
Comprobaciones estáticas/sintaxis; no servidor, UI automatizada, E2E ni suites.
Sin commits, push o despliegues; archivos y validación en el informe.

**Implementación funcional previa:** [QENTE-006](../implementaciones/QENTE-006.md), recetas por presentación y
vinculación de venta directa con Inventario, implementada localmente sin commit,
push ni despliegue; pendiente de validación manual y aceptación. Incluye revisión
histórica, costos vigentes, copia de composición y acceso desde Presentaciones.
Migración QENTE-006 solo ejecutada en temporal; comprobación mínima de integridad,
transacciones y stock/movimientos intactos pasó. No se implementó Ventas.

**Confirmación nueva del propietario en 006:** los datos se mantienen en el
almacenamiento persistente de Railway. Se registra su confirmación, sin inspección
remota de esta sesión. No reinicializar ni descartar bases actuales; la autorización
histórica de nueva base de prueba no autoriza intervenir sobre los datos actuales.
No se infiere aceptación funcional de 004-C ni de 006.

**Intervención anterior:** [QENTE-004-C](../implementaciones/QENTE-004-C.md), consolidación funcional
de Inventario **local, sin commit ni despliegue; pendiente de validación y aceptación**.
Incluye reactivación/listado de inactivos, conversiones, costos explícitos,
movimientos atómicos, mermas, ajustes e historial. Migración nueva QENTE-004-C,
solo ejecutada en bases temporales; no se abrió la base operativa ni Railway.
No se ejecutaron pruebas funcionales automatizadas, UI/E2E ni suites generales:
únicamente sintaxis y comprobación mínima aislada de migración/transacciones,
no negativos, unicidad e inmutabilidad (pasó). Detalle y validación manual en informe.
La solicitud de 006 autoriza continuar funcionalmente; la aceptación manual de
004-C sigue sin constancia. No declarar aprobada ninguna entrega sin confirmación.

**Implementación técnica previa:** QENTE-INC-002-FIX-01, preparada **localmente,
sin commit ni despliegue**. Protege apertura de SQLite en producción, primera
creación explícita, respaldos y migraciones versionadas. Sus pruebas técnicas
aisladas pasaron según su informe; no se repitieron aquí.

**Decisión nueva del propietario en QENTE-DOC-001:** conservar SQLite,
descartar los datos actuales de prueba e inicializar una base nueva.
La autorización de esa estrategia está registrada; **no se ha ejecutado ni
verificado** inicialización, montaje o persistencia. Esta tarea documental no
autoriza ejecutar acciones de infraestructura, migraciones o despliegues.
No extender este permiso a otros registros operativos que aparezcan después.

## 2. Aprobación, implementación y aceptación

«Alcance autorizado» no significa «entrega aceptada». Los informes documentan
implementación y algunas decisiones aprobadas; no hay constancia suficiente
para dar aceptación integral por el propietario a todas las entregas.

| Intervención | Implementación/evidencia documentada | Aceptación y continuidad |
|---|---|---|
| [QENTE-001](../implementaciones/QENTE-001.md) | Vitrina sin pedidos públicos y protección administrativa; pruebas históricas aisladas | Implementada; autenticación de navegador evolucionó en 002. Aceptación integral no registrada |
| [QENTE-002](../implementaciones/QENTE-002.md) | Login usuario/contraseña, sesiones SQLite, superadmin; pruebas históricas de seguridad y UI | Implementada; no equivale a gestión de usuarios/roles. Aceptación integral no registrada |
| [QENTE-003](../implementaciones/QENTE-003.md) | Encabezado/sidebar iniciales y herramientas existentes | Implementada; navegación sustituida por 003-A. Revisión manual final no registrada |
| QENTE-003-FIX-01 (en QENTE-003) | Feedback/login, protección frente a localStorage y versionado para caché; adecuación visual posterior del login | Correcciones documentadas; no se reprodujo globalmente el bloqueo reportado. Confirmación manual pendiente de constancia |
| [QENTE-003-A](../implementaciones/QENTE-003-A.md) | Diez módulos, Productos y Ventas separados del Dashboard, terminología artículos | Diseño de organización aprobado; implementación descrita. Aceptación visual/funcional final no registrada |
| [QENTE-004-A](../mejoras-visuales/QENTE-004-A.md) | Estructura visual de Inventario | Histórica, evolucionó a 004-B; la distribución figura aprobada en 004-B |
| [QENTE-004-B](../implementaciones/QENTE-004-B.md) | Alta/edición/desactivación de artículos, indicadores, alertas y paginación; integridad técnica aislada | Implementada, conservada en etapas posteriores; revisión manual pendiente de constancia |
| [QENTE-005-A](../mejoras-visuales/QENTE-005-A.md) | Interfaz comercial, imágenes lazy; retiro visual de imágenes de inventario preservando campo | Interfaz descrita como aprobada en 005-B; no prueba aceptación de toda la funcionalidad posterior |
| [QENTE-005-B](../implementaciones/QENTE-005-B.md) | Productos relacionales, tipo/estado, categorías independientes y paginación backend; pruebas técnicas aisladas | Implementada; aceptación final/manual no registrada. Precio/presentaciones evolucionaron en 005-C |
| [QENTE-005-C](../implementaciones/QENTE-005-C.md) | Presentaciones personalizadas, céntimos, predeterminada, filtros/rangos; comprobaciones aisladas aprobadas | Implementada; revisión visual pendiente. El diagnóstico identificó el commit de esta etapa desplegado, no aceptación |
| [QENTE-005-INC-01](../incidencias/QENTE-005-INC-01.md) | Discrepancia de base local, respaldo local antiguo e investigación inicial | Seguimiento integrado en INC-002; no declarar recuperación |
| [QENTE-INC-002](../incidencias/QENTE-INC-002.md) | Diagnóstico de SQLite efímero y reinicializaciones entre despliegues | **Abierta**; causa de infraestructura documentada, recuperación no demostrada |
| [QENTE-INC-002-FIX-01](../incidencias/QENTE-INC-002-FIX-01.md) | Protecciones locales, baseline versionada y CLI; pruebas técnicas aisladas aprobadas | **Local sin publicar**, infraestructura y persistencia real pendientes |
| QENTE-DOC-001 | Guías permanentes y protocolos de continuidad | Documentación preparada; pendiente revisión del propietario |
| [QENTE-004-C](../implementaciones/QENTE-004-C.md) | Consolidación Inventario, migración y comprobación mínima de integridad aislada | Local; validación funcional/visual y aceptación pendientes |
| [QENTE-006](../implementaciones/QENTE-006.md) | Recetas/vínculos por presentación, costos vigentes e integridad aislada | Local sin publicación en esta intervención; aceptación manual pendiente |
| [QENTE-006-A](../implementaciones/QENTE-006-A.md) | Jerarquía visual, modalidades unificadas, filtros y paginación visual 5/10 | Referencia visual confirmada en UI-001; aceptación funcional integral no inferida |
| QENTE-006-FIX-01 (en QENTE-006) | Cancelar, detección de cambios y limpieza del editor compartido | Local; validación manual pendiente |
| [QENTE-UI-001](../mejoras-visuales/QENTE-UI-001.md) | Diagnóstico, identidad/estándares y plan progresivo, solo documentación | Aprobado al autorizar UI-002 + núcleo visual UI-004; otras etapas requieren autorización |
| [QENTE-UI-002](../mejoras-visuales/QENTE-UI-002.md) | Base CSS optativa, consumidor acotado en Recetas | Local; validación manual pendiente |
| [QENTE-UI-004](../mejoras-visuales/QENTE-UI-004.md) | Solo núcleo visual y ocho plantillas documentadas | Parcial; sin controladores ni adopción integral |
| [QENTE-UI-003](../mejoras-visuales/QENTE-UI-003.md) | Infraestructura dinámica y adopción mínima Recetas/toast | Validación manual pendiente; UI-005 implementada después, UI-006/007 aplazadas |
| [QENTE-UI-005](../mejoras-visuales/QENTE-UI-005.md) | Productos, presentaciones y categorías comerciales adaptados localmente; comprobaciones estáticas | Autorizada/implementada, pendiente validación manual y aceptación; detenerse |
| [QENTE-UI-006](../mejoras-visuales/QENTE-UI-006.md) | Inventario/categorías/mermas/ajustes/Kardex adaptados localmente; solo comprobaciones estáticas | Autorizada/implementada; validación manual y aceptación pendientes; UI-007 autorizada después |
| [QENTE-UI-007](../mejoras-visuales/QENTE-UI-007.md) | Recetas consolidada sobre 006-A y componentes compartidos; solo comprobaciones estáticas | Autorizada/implementada; pendiente validación manual y aceptación, Mejoras visuales no cerrada |
| [QENTE-007](../implementaciones/QENTE-007.md) | Proveedores y catálogo referencial; migración/integridad aislada | Local; validación manual pendiente; sin Compras/Reportes |
| [QENTE-008-A](../mejoras-visuales/QENTE-008-A.md) | Diseño visual integrado de Compras | Local; evolucionado funcionalmente en 008-B/C, sin aceptación manual inferida |
| [QENTE-008-B/C](../implementaciones/QENTE-008-BC.md) | Registro, edición/cancelación, historial y recepción completa con CPP aprobado; integridad técnica aislada | Local; aceptación suspendida hasta validar FIX-01; sin migración operativa de la intervención |
| [QENTE-008-FIX-01](../incidencias/QENTE-008-FIX-01.md) | Formularios independientes, artículo primero, comparación/grupos y recepción selectiva de compras completas, snapshots y días estimados | Local; integridad aislada satisfactoria, revisión manual pendiente |
| [QENTE-009-A](../mejoras-visuales/QENTE-009-A.md) | Diseño visual de Ventas, catálogo/pedidos reales y POS/cobro/Caja temporales; legado conservado | Local; revisión manual pendiente, sin persistencia nueva de Ventas |
| QENTE-007-FIX-01 / LAYOUT-01 | Distribución/ancho, tablas y formularios | Implementado; validación visual pendiente |
| QENTE-007-FIX-02 + complemento | Cohesión, editor único y artículos relacionados, páginas visuales de cinco | Implementado; validación manual pendiente; desarrollo funcional pausado |

**Aprobaciones explícitas disponibles:** organización modular y separación
producto/artículo; diseño futuro documentado en 003-A; conservar SQLite y
almacenamiento independiente en FIX-01; nueva base con descarte de datos de
prueba en DOC-001. No convertir esto en aprobación de nuevas funcionalidades.

## 3. Funcionalidad actual y módulos pendientes

- Vitrina y catálogo públicos conservados, contacto y pedidos públicos deshabilitados.
- Login y sesión superadmin; Dashboard con resumen/mensajes anteriores.
- Productos: catálogo único, categorías, tipo, estado, disponibilidad, una imagen,
  presentaciones propias y acceso a recetas/vínculos con Inventario por presentación.
- Inventario: artículos independientes, estados activo/inactivo y reactivación,
  unidades base propias, conversiones compatibles y costos explícitos;
  movimientos transaccionales de stock inicial, saldos de apertura, mermas y
  ajustes; historial paginado, alertas e indicadores sobre activos.
- Ventas: diseño visual 009-A con POS/borrador/cobro/Caja temporales, catálogo real
  y tablero de pedidos existentes; conserva la herramienta histórica de cambios
  de estado. Sin registro nuevo de ventas, pagos, Caja o consumo de inventario.
- Recetas y composición comercial: ambas modalidades desde el módulo y desde
  Productos; costos actuales, copia preparada, estados y revisiones. Listado de
  presentaciones activas, filtros de tipo, limpieza y 10 por página; editor de
  5 ingredientes visibles sin perder borrador ni excluirlos del costo total.
  No modifican stock; operación interna de consumo preparada, no integrada con Ventas.
- Proveedores: gestión/ficha, modalidades y ofertas referenciales independientes
  de Inventario/Recetas/Productos; disponibles por proveedor/artículo e integradas
  con Compras sin modificar sus precios referenciales.
- Compras: adquisiciones pendientes editables/cancelables, historial/indicadores
  reales y recepción completa atómica, snapshots y promedio ponderado móvil
  autorizado; implementación local 008-B/C, validación manual pendiente.
- Usuarios y roles, Reportes y Configuración
  siguen como contenedores pendientes. El login no implementa esos módulos.
- Recepción comercial completa implementada en 008-B/C. No consumos por venta,
  lotes ni vencimientos.
  Movimientos/conversiones/mermas ya implementados
  localmente en 004-C, sin validación funcional manual todavía.

## 4. Configuración local frente a Railway

| Ámbito | Estado conocido |
|---|---|
| Runtime local/código | Node mínimo 22.13+, Express 5, SQLite nativo; CommonJS backend/ES modules frontend |
| Base local predeterminada | `data/qente.db` contra raíz del repo, distinta de Railway |
| Última inspección local de datos | 21 productos antiguos sin imágenes; sin Inventario/B/C; ver INC-002. No reabierta aquí |
| Railway, última evidencia diagnóstica | Qente / production, dominio `qente-production.up.railway.app`, base `/app/data/qente.db`, sin volumen |
| Respaldo remoto | No obtenido; SSH reportó falta de claves registradas en diagnóstico/fix |
| Objetivo aprobado, no verificado | Volumen `/data`, `DB_PATH=/data/qente.db`, `NODE_ENV=production`, una réplica; mount path proporcionado por Railway |
| Inicialización nueva | Autorizada para datos actuales de prueba; **pendiente de ejecución coordinada** |
| Persistencia actual | Propietario confirma en QENTE-006 datos conservados en almacenamiento persistente; no inspeccionado remotamente en esta sesión |

No se consultó Railway durante DOC-001: no tratar la evidencia previa como
una lectura actual. No asumir que la autorización ya aplicó variables o volumen.
La confirmación posterior de 006 prevalece sobre la incertidumbre histórica de
persistencia. No se conoce aquí la configuración remota exacta ni se presume que
el diagnóstico anterior describa el entorno actual. No ejecutar inicialización.

## 5. Git y cambios locales que deben conservarse

Inicio QENTE-007: árbol local con cambios de UI-002/003/núcleo UI-004, conservados.
007 añade migración/servicio/router, gestor/CSS, comprobación técnica aislada e
informe. Integra únicamente runner, router admin, API/navegación/contenedor y
documentación pertinente; lista completa en su informe. Sin commits/push/despliegues.

Inicio UI-003: cambios previos UI-002/núcleo UI-004 sin commit, conservados.
Se añaden `public/js/ui/feedback.js`, `toast-admin.js` e informe UI-003; se amplía
CSS compartido y se integran cargas/feedback en Recetas y presentación toast.
`util.js` conserva firma/singleton/duración; otros gestores administrativos solo
actualizan importaciones/versiones para compartir esa misma instancia de módulo.
Detalle de archivos y limitaciones en UI-003; sin commits/push/despliegues.

Inicio UI-002: Git limpio. Archivos: nuevo `public/css/admin-componentes.css`,
`public/admin.html`, extracción acotada de `public/css/recetas.css`; informes
UI-002/UI-004, diseño, plan, esta continuidad y `docs/AGENTS.md`.
Sin modificación JavaScript, backend ni módulos completos. Sin commits/push/despliegues.

Inicio de UI-001: Git limpio. Solo se crean los tres documentos de
`docs/mejoras-visuales/` y se actualizan este estado y `docs/AGENTS.md`.
La revisión fue estática de frontend/documentos; sin tocar código funcional.
Sin commits/push/despliegues en esta intervención.

Inicio de FIX-01: Git limpio. Cambios: `public/admin.html`, `public/js/recetas.js`,
`public/js/admin.js` (versión importada), `docs/QENTE-006.md` y este estado.
Sin cambios backend ni otros módulos; sin commits/push/despliegues.

Inicio de 006-A: Git limpio. Cambios nuevos restringidos al módulo/editor Recetas,
consultas de lectura, versiones de carga y documentación; lista en su informe.
No hubo commits/push/despliegues en esta intervención.

Inicio de 006: Git limpio, HEAD `7571793`, «versión 0.7». Los cambios anteriores
ya estaban incorporados localmente; las notas siguientes describen el estado
histórico de DOC-001/004-C y no prueban su publicación remota. Archivos de 006
detallados en su informe; sin commits/push/despliegues de esta intervención.

Git al inicio de DOC-001: HEAD `d6f07de`, «versión 0.7»
(2026-12-02T00:01:36-05:00). INC-002 registró ese commit en el despliegue
diagnosticado; no se verificó el remoto de nuevo en esta intervención.

Cambios previos del fix presentes al inicio, **no revertir ni dar por publicados**:

- Modificados: `.env.example`, `.gitignore`, `server/config.js`, `db.js`,
  `index.js`, `respaldo.js`, `seed.js`, `test/e2e.js`, `frontend.js`, `limpiar.js`.
- Sin seguimiento: informes INC-002/FIX-01, `scripts/inicializar-db.js`,
  `scripts/respaldar-db.js`, `server/almacenamiento.js`,
  `server/migrations/base.js`, `server/seguridad-pruebas.js`, `test/persistencia.js`.

DOC-001 modifica/crea únicamente:

- `AGENTS.md`: entrada breve.
- `docs/AGENTS.md`: guía detallada trasladada y actualizada.
- `docs/ESTADO_PROYECTO.md`, `REGLAS_NEGOCIO.md`, `ARQUITECTURA.md`.
- Notas de continuidad en `docs/incidencias/QENTE-INC-002.md`,
  `QENTE-INC-002-FIX-01.md`, `QENTE-005-INC-01.md`.
- Nota de referencias vigentes en `README.md`.

Estas rutas abreviadas dentro de un mismo directorio se refieren a los archivos
de ese directorio, no a archivos nuevos en la raíz. Sin commits/push/despliegues
durante DOC-001. Los informes y cambios sin seguimiento también deben conservarse
antes de cambiar de máquina: no están protegidos por GitHub.

004-C añade/modifica backend de inventario y migración, frontend administrativo,
`test/integridad-inventario.cjs` y documentación. Lista exacta en su informe.
`server/almacenamiento.js` conserva el fix previo y añade únicamente el registro de
la nueva migración. Ningún cambio previo fue descartado.

## 6. Incidencias y diferencias documentales

- **INC-002:** propietario confirma persistencia en 006; anotado en incidencia.
  Sin verificación técnica remota nueva ni recuperación de archivos antiguos;
  cierre documental formal pendiente. No repetir inicialización/infraestructura.
- **005-INC-01:** reporte inicial de imágenes/Granos de café; la base local antigua
  no permitía identificar la remota. INC-002 amplía el diagnóstico; las coincidencias
  en fixtures no son datos del propietario recuperados.
- **003-FIX-01:** correcciones de feedback y recursos antiguos de login; el
  bloqueo global no fue reproducido y no consta confirmación manual final.
- AGENTS anterior decía Node 22.12, ausencia de runner, seed sin distinción de
  producción, auth solo por token y limpieza relativa a cwd. La guía nueva
  corrige esas instrucciones según 005-B/002/FIX-01, sin cambiar código.
- README e informes antiguos aún describen borrado físico, esquema inicial o
  presentaciones pendientes: son etapas anteriores. B/C y estas guías describen
  el estado actual; no borrar el historial.
- Los informes FIX-01/INC-002 originalmente pedían autorización para descartar
  datos. DOC-001 registra la autorización posterior y la diferencia de alcance.
- «Pruebas aprobadas» no significa «aceptado por el propietario», ni publicación
  de código implica que el archivo SQLite sobrevivió a un despliegue.

## 7. Próxima acción concreta y decisiones pendientes

**Continuidad vigente FIX-01:** revisión manual del propietario de
`QENTE-008-FIX-01.md`; 008-B/C con aceptación suspendida. Conservar Ventas 009-A
y sus pendientes sin iniciar integración funcional, publicación ni migración operativa.

**Continuidad vigente 009-A:** esperar revisión visual/funcional manual de
`QENTE-009-A.md`. No desarrollar Ventas persistente/Caja/Reportes ni publicar
automáticamente. Preservar Compras y las validaciones pendientes.

**Continuidad vigente 008-B/C:** esperar validación funcional/visual del propietario
del informe `QENTE-008-BC.md`, no iniciar Ventas ni publicar/migrar datos operativos
automáticamente. Las notas siguientes son antecedentes.

**Continuidad posterior QENTE-008-A:** esperar revisión visual del propietario del
informe `QENTE-008-A.md`. No iniciar 008-B/C ni integración persistente automáticamente.
El resto de esta sección conserva la planificación histórica y restricciones.

**Próxima intervención planificada: QENTE-008 — Compras**, conforme al cierre
2026-12-03 de §1. Recuperar el contexto de `QENTE-008.md` y confirmar alcance antes
de implementar. UI-005/UI-006/UI-007 conservan validación/aceptación pendientes;
Mejoras visuales no cerrada. Proveedores queda pausado con minimapa y enlace
superior a Google Maps como mejoras futuras, no implementadas en el cierre.
No iniciar Ventas/Reportes ni definir valoración unilateralmente.
No ejecutar ninguna implementación del plan automáticamente. FIX-01 y aspectos
funcionales anteriores sin aceptación expresa conservan su validación manual
pendiente; 006-A se toma como referencia visual confirmada. No implementar Ventas ni
publicar/migrar bases operativas automáticamente. Persistencia confirmada por el
propietario; no iniciar nueva base ni ejecutar pendientes de infraestructura.

Referencia histórica del procedimiento FIX-01, no pendiente ejecutable sobre los
datos actuales ni autorización de reinicialización:

1. Confirmar servicio/entorno, estado actual y acceso disponible con autorización.
2. Revisar el procedimiento de mantenimiento de FIX-01: algunos cambios de
   volumen/variables/start command pueden disparar despliegues.
3. Autorizar por separado la publicación del código local y los cambios de
   infraestructura/despliegues. Ninguna sesión debe ejecutarlos automáticamente.
4. Preparar volumen y backend en mantenimiento; inicializar explícitamente
   solo en un destino inexistente, nunca borrar/sobrescribir para forzar el comando.
5. Verificar con el propietario supervivencia de un dato autorizado entre
   reinicio y despliegue real, credenciales HTTPS y respaldo externo.
6. Registrar evidencia y decidir cierre de INC-002 únicamente después.

Pendiente: aceptación funcional/visual de 006 y anteriores sin constancia,
cierre documental de INC-002 tras la confirmación de persistencia, y autorización
separada de publicación/migración operativa. No solicitar ni ejecutar nueva
inicialización por las notas históricas. No desarrollar Ventas automáticamente.

## 8. Registro de comprobaciones de DOC-001

Lectura documental y de estructura, `git status --short`, historial reciente e
inspección puntual del cableado de almacenamiento. Revisión documental de enlaces
y consistencia de estados; `git diff --check -- AGENTS.md README.md docs` sin
errores de espacios (solo avisos LF/CRLF). **No se ejecutaron pruebas automatizadas**, servidores,
scripts de inicialización/respaldo, migraciones o comandos Railway.
Los resultados técnicos citados pertenecen a sus informes originales.

Para continuar después de `/clean`, seguir el protocolo de inicio de
`docs/AGENTS.md`; no depender del historial del chat.
