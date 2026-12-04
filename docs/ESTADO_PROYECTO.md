# QENTE — Estado y continuidad

Actualizado: **2026-12-04, QENTE-MVP-FINAL implementado localmente y verificado en integridad aislada; aceptación manual y publicación pendientes**. Fuente de continuidad,
no certificación de despliegue. Guía: [AGENTS.md](../AGENTS.md).
Reglas: [REGLAS_NEGOCIO.md](REGLAS_NEGOCIO.md).
Arquitectura: [ARQUITECTURA.md](ARQUITECTURA.md).
Pruebas: [PRUEBAS.md](PRUEBAS.md).

## 1. Situación general

- **QENTE-MVP-FINAL implementado localmente:** Reportes tabular por perspectivas,
  filtros corregidos, campana persistente por administrador y fuente compartida
  con Dashboard, encabezado de Caja real. Tres comprobaciones críticas aisladas
  satisfactorias; sin UI automatizada, aceptación, commit/push/despliegue ni
  cambios en bases operativa/demo. Migración aditiva `QENTE-MVP-FINAL` pendiente
  en entornos operativos. [Alcance, evidencia, límites y publicación](implementaciones/QENTE-MVP-FINAL.md).
  Cierre local del alcance solicitado; no certificación de aceptación.

- **QENTE-UI-DASHBOARD implementado localmente:** Dashboard ejecutivo
  interactivo con paneles independientes de ventas/costos/ganancia, evolución por
  producto y presentación, ranking dinámico, demanda por día/hora, métodos de
  pago, categorías, compras/costos, pulso operativo y alertas accionables. Se
  retiró el formulario global de filtros y Reportes conserva su interfaz.
  [Informe](implementaciones/QENTE-UI-DASHBOARD.md). Verificación técnica
  focalizada y endpoints HTTP; sin pruebas de UI automatizadas, aceptación,
  commit, push ni despliegue.

- **QENTE-DATA-001 implementado/verificado en base demo aislada:** generador
  reproducible de seis meses (40 insumos, 8 proveedores, 30 productos, 50
  presentaciones, 150 compras, 1 500 ventas, caja diaria y mermas) que reutiliza
  los servicios reales y rechaza producción, Railway y rutas no identificadas
  como demo. [Informe y comandos](implementaciones/QENTE-DATA-001.md).
  `data/demo/qente-demo.db` está ignorado por Git; la base operativa no se tocó.
  Generación y arranque local con HTTP 200 comprobados; sin commit, push,
  despliegue ni aceptación del propietario.

- **QENTE-UI-FINAL-01 autorizado e implementado localmente**, incluido complemento
  global: escala efectiva en once hojas administrativas y excepciones locales,
  shell64px/sidebar192px, texto13px/controles36px (44px táctil), tablas/acciones
  compactas y feedback/skeletons/toast inferior izquierdo sobre modales.
  [Informe, comparación y validación pendiente](mejoras-visuales/QENTE-UI-FINAL-01.md).
  No es rediseño de módulos ni aceptación visual. Pruebas solo estáticas;
  backend/API/DB/infraestructura/vitrina intactos, sin servidor/UI automatizada.
  UI-FINAL-01 quedó incorporado en el commit local `b9a4848` («versión 0.9»);
  la aceptación visual del propietario sigue pendiente.
  Las notas previas «UI-FINAL no autorizado» describen el alcance anterior;
  esta autorización se limita a UI-FINAL-01 y su complemento.

- **Cierre funcional local del plan maestro:** 009-B/C/D, 011-B/C y 012-B tienen
  implementación y comprobaciones focalizadas aisladas. No aceptación integral,
  publicación ni prueba sobre datos reales. Informes por fase en implementaciones.
  **Siguiente acción vigente:** validación manual del propietario; no despliegue
  ni migración operativa automática. Los próximos puntos de fases anteriores
  registrados debajo son antecedentes de esta misma ejecución.
- Reportes/Dashboard consumen autoridad analítica compartida y datos reales:
  reconocimiento al finalizar, costos históricos, abastecimiento/caja, exportación
  completa XLSX/PDF/HTML y comparación temporal. [011-C](implementaciones/QENTE-011-C.md),
  [012-B](implementaciones/QENTE-012-B.md).
   Usuarios/Configuración continúan demostrativos; UI-FINAL-01 tiene autorización
   posterior específica indicada arriba.

- **011-B implementado/verificado en temporal**, servicio analítico
  compartido, seis secciones de abastecimiento con todos los registros filtrados.
  [Informe](implementaciones/QENTE-011-B.md).

- **Nuevo alcance vigente:** propietario autoriza ejecutar secuencialmente
  009-B/C/D → 011-B/C → 012-B; no esperar autorizaciones ya concedidas. No incluye
  UI-FINAL, backend de demos, infraestructura ni publicación. Las notas anteriores
  que pedían esperar autorización de estas fases quedan superadas por este plan.
- Git inicial de esta ejecución: `master`, HEAD `8365d4e`, árbol limpio (el
  trabajo previo 011-A/012-A/auditoría ya está incorporado; no se hizo commit aquí).
- **009-B implementado localmente**, integridad focalizada satisfactoria en base
  temporal; aceptación manual/migración operativa pendientes. Registro POS,
  reservas persistentes concurrentes, entrega/consumo/costos históricos:
  [informe y continuidad](implementaciones/QENTE-009-B.md).
  Estado histórico de módulos/tablas inferiores debe leerse con esta actualización.
- **009-C implementado/verificado en temporal**: Caja/sesión única, cobros
  antes/después, registro+cobro atómico, movimientos/cierre, cancelación con merma
  explícita y devoluciones posteriores. [Informe](implementaciones/QENTE-009-C.md).
  Sin aceptación manual ni migraciones en base operativa/publicación.
- **009-D implementado/verificado en temporal**: PDF original BLOB, emisión
  única/reintentable sin repetir cobro, anulación trazable y descarga privada;
  historial persistente con filtros/detalle. [Informe](implementaciones/QENTE-009-D.md).
  No hay proceso en ejecución. UI-FINAL no autorizado.
- Nuevas migraciones locales: QENTE-009-B, QENTE-009-C, QENTE-009-D; solo
  comprobadas en SQLite temporal. `pdf-lib` para PDF y `write-excel-file` para XLSX.
  Sin vulnerabilidades npm de producción; audit detecta `ws` alto en cadena
  de desarrollo Puppeteer, pendiente de tratamiento separado, sin audit fix.
- Comprobación final: cuatro scripts de integridad satisfactorios, sintaxis
  JS/CJS y diff sin errores. Rutas temporales/evidencia conjunta en
  [012-B, verificación final](implementaciones/QENTE-012-B.md#verificación-final-conjunta).
  No UI/E2E, servidor operativo, base real, infraestructura, staging, commits,
  push, despliegue ni /clean.

- QENTE es un **MVP de alta fidelidad visual** de gestión integral de cafeterías,
  sobre la vitrina existente. No es un reinicio ni una autorización para rehacer módulos.
- El proyecto se mantiene en SQLite. La persistencia remota fue confirmada por el
  propietario en QENTE-006; la configuración exacta de Railway y su volumen no se
  verificaron en esta intervención.
- Git al iniciar DOC-002-B: `HEAD 1fb0215`, «versión 0.8», árbol limpio.
  DOC-002-B solo modifica documentación; no hay commits, push ni despliegues.
- No se abrió, migró ni sobrescribió ninguna base operativa.
- No consta aceptación integral de las entregas visuales ni de Compras.
- El propietario confirma que Compras actualiza Inventario. FIX-02 autorizado:
  una compra por proveedor, modalidad/recepción por línea y comprobantes privados.
  Implementación y comprobaciones aisladas completadas; aceptación manual
  pendiente. [Informe y contratos](incidencias/QENTE-008-FIX-02.md).
- Validación manual informada favorable: agrupación por proveedor, modalidades
  distintas en una compra, detalles/condiciones, carga/descarga de comprobantes,
  checklist/confirmación y cambio a Recibido. **No es aceptación integral**.

## 2. Estado actual por módulo

| Módulo | Estado vigente |
|---|---|
| Dashboard | QENTE-UI-DASHBOARD conservado; MVP-FINAL comparte causas de alertas con la campana persistente. Gráficas y controles independientes, Mensajes conservado; aceptación manual pendiente |
| Productos | Catálogo, categorías, presentaciones y acceso a recetas; UI-005 local pendiente de validación |
| Ventas | 009-B/C/D locales: POS persistente, reservas/entrega/costos, cobros/Caja, cancelaciones/devoluciones, PDF BLOB e historial; técnica aislada satisfactoria, migración operativa/aceptación manual pendientes |
| Inventario | QENTE-004-C/UI-006 + 009-B: disponibilidad/reservas y consumo comercial protegido, CPP intacto; validación manual pendiente |
| Proveedores | QENTE-007 + FIX-01/FIX-02 locales; funcional pausado; validación manual pendiente |
| Compras | 008-B/C, FIX-01 y UI-008-A locales; FIX-02 implementado/verificado en temporal; aceptación integral pendiente |
| Recetas | Composición + complementos por categoría reutilizados por 009-B para reservas/snapshots/consumo; migración operativa y validación manual pendientes |
| Usuarios y roles | QENTE-010: frontend demostrativo local, estado en memoria; sin cuentas/permisos efectivos, aceptación manual pendiente |
| Reportes | MVP-FINAL local: diez secciones tabulares por perspectivas, indicadores comparativos, filtros iniciales corregidos, orden/selección/detalle/paginación; gráficos y exportación completa conservados. Técnica aislada OK; aceptación manual pendiente |
| Configuración | QENTE-010: preferencias demostrativas por sección, solo en memoria; configuración real intacta, aceptación manual pendiente |
| Vitrina pública | Activa; pedidos públicos deshabilitados por defecto |

## 3. Intervenciones recientes relevantes

- **QENTE-MVP-FINAL:** tablas/perspectivas y filtros de Reportes; notificaciones
  persistentes con resolución independiente de lectura; Caja real en encabezado.
  Dashboard gráfico conservado. Verificación aislada de analítica, comprobantes
  y notificaciones/migración/seguridad. Revisión manual y migración operativa
  pendientes. Cambios locales sin commit.

- **QENTE-UI-DASHBOARD:** rediseño ejecutivo del Dashboard con paneles y
  controles independientes (rango, granularidad, producto/presentación, métrica,
  comparación y leyendas), tooltips, mapa de calor, dona de pagos, categorías,
  compras/costos, pulso operativo y alertas accionables. Nuevo endpoint
  `GET /api/admin/reportes/dashboard/:panel`; Reportes no se rediseñó. Se corrigió
  el reloj simulado de `scripts/demo.js` para que los sellos de ventas y caja sean
  históricos. Sin pruebas UI automatizadas, commit, push ni despliegue.
  [Informe](implementaciones/QENTE-UI-DASHBOARD.md).

- **QENTE-DATA-001:** generador `scripts/demo.js` y comandos `demo:generar`,
  `demo:iniciar` y `demo:regenerar`. Base demo explícitamente marcada, fechado
  histórico mediante reloj simulado de SQLite y JavaScript, y verificación de
  integridad/coherencia al finalizar. No se modificaron interfaces ni módulos en
  esa intervención; Dashboard/Reportes quedaron fuera de aquel alcance.
  [Informe](implementaciones/QENTE-DATA-001.md). Git de trabajo con cambios
  locales sin commit.

- **QENTE-UI-FINAL-01:** consolidación visual efectiva transversal, sin zoom ni
  cambios funcionales; escala y componentes existentes aplicados en los diez
  módulos, versiones de carga actualizadas. [Informe](mejoras-visuales/QENTE-UI-FINAL-01.md).
  Sintaxis JS/delimitadores CSS/diff verificados, pintado/contraste/scroll y
  aceptación pendientes del propietario.

- **QENTE-UI-AUD-001 / PRE-CLEAN:** diagnóstico estático tipográfico/dimensional
  transversal y contraste FIX-02 mediante Git `a15e3ee → 79e388d`.
  FIX-02 conserva muchos textos14px, reduce texto heredable/cifra de cobro,
  aumenta presentación13→14 y varios paddings; no es una reducción global.
  [Informe y continuidad](mejoras-visuales/QENTE-UI-AUD-001.md).
  Propietario informa mejor distribución al80 % y problemas de escala en todo
  el panel; no constituye aceptación de módulos. UI-FINAL solo propuesto:
  tokens/núcleo existentes y shell, sin zoom ni rediseño; requiere autorización.
  Solo Markdown en esta auditoría; sin tests/servidor/DB ni cambios visuales.
  Git HEAD `79e388d`: FIX-02 y010 tienen commits locales, publicación no verificada.
  Trabajo011-A/012-A previo sin commit conservado, detallado en el informe.
  No quedan implementaciones en ejecución; próxima acción: revisión del
  diagnóstico y autorización del siguiente alcance. `/clean` no ejecutado.

- **QENTE-011-A / 012-A:** bases visuales de Reportes (diez secciones) y Dashboard
  ejecutivo, frontend analítico compartido, SVG/tabla del mismo modelo, filtros,
  períodos, comparación preparada, orden/paginación y exportaciones pendientes.
  GET existentes: listados/detalle de Compras, catálogo de Inventario/costos
  actuales, Productos/Proveedores; Dashboard reutiliza resúmenes/alertas reales
  de Inventario y Compras. Alcance de página/estado actual explícito, sin inventar
  agregados ni historial. Ventas/cobros/rentabilidad/caja y series históricas:
  integración pendiente, no cifras cero. Inventario solo suma acceso a Costos.
  [011-A](mejoras-visuales/QENTE-011-A.md) /
  [012-A](mejoras-visuales/QENTE-012-A.md). Git limpio al inicio; cambios locales
  sin backend/DB/commits/publicación. Solo comprobaciones estáticas básicas,
  sin UI automatizada ni consultas operativas. Próxima acción: validación manual;
  no ejecutar 011-B/011-C/012-B ni consolidación visual general automáticamente.

- **QENTE-009-FIX-02:** POS Pedido/Confirmación/Registro con indicador circular,
  escala local homogénea y mesa acotada/alineada. Pedidos actuales con tabla,
  filtros/paginación/indicadores y cobro reutilizado solo como revisión; pagos
  ausentes no se infieren. Plantilla interna no emitida, PDF/impresión pendientes.
  No hay infraestructura para registrar/cobrar/finalizar ventas: no vaciar POS
  como si hubiera registro ni introducir pedidos ficticios.
  Complementos internos de Recetas persistentes por categoría/artículo/unidad,
  versiones y UNIQUE activo, migración aditiva con respaldo previo y endpoints
  administrativos. Resolver/previsión de preparación+servicio consolidada,
  sin stock/CPP/movimientos. Solapamientos requieren revisión, sin deduplicación
  silenciosa. Sin semillas ni cantidades por defecto. [Informe](implementaciones/QENTE-009-FIX-02.md).
  Comprobación focalizada aislada `test/integridad-complementos.cjs` satisfactoria,
  sintaxis/diff; sin UI/suites generales/base operativa/infraestructura/publicación.
  Git limpio al iniciar. Próxima acción: revisión manual; no ejecutar otras etapas.

- **QENTE-010:** autorización específica de Usuarios/roles y Configuración como
  frontend dinámico demostrativo para el MVP actual, sin backend ni persistencia.
  Tabla/indicadores/filtros/paginación, formularios de usuarios, roles y matriz
  de permisos; ocho secciones de preferencias con borradores conservados.
  Datos ficticios explícitos, nunca cuentas operativas; sin contraseñas, permisos
  efectivos, configuración global o cambios de sesiones/autenticación.
  Se reinician al recargar o pulsar Salir. Reutiliza `.q-ui`/feedback/movimiento;
  sin skeletons artificiales. [Informe y archivos](implementaciones/QENTE-010.md).
  Sintaxis de seis JS/revisión estática/diff; sin pruebas UI/funcionales, servidor,
  bases, API nuevas, dependencias, commits o despliegues. Git limpio al iniciar.
  Validación manual pendiente; integración real será otro alcance autorizado.

- **QENTE-009-A-FIX-01:** autorización explícita de consolidación visual de Ventas
  sobre lo existente, aunque Compras aún no tiene aceptación integral.
  POS en dialog casi completo, categorías verticales/catálogo/pedido, selección
  de presentación y cantidad con subtotal, total/acciones accesibles y borrador
  conservado. Registro con/sin cobro solo de vista previa. Despacho muestra
  Pendiente/Entregado/Cancelado y pago independiente no inferido; los estados
  antiguos de preparación se leen como pendientes de entrega sin reescritura.
  Herramienta anterior permanece en DOM/código ocultos, no en nueva operación.
  Caja principal única e historial tabular con filtros de pedido/pago separados;
  sin datos financieros ficticios ni escrituras nuevas.
  Requisitos de complementos/mermas y propuestas de perfiles/apertura documentados
  en REGLAS §9.4, no implementados. [Informe](mejoras-visuales/QENTE-009-A-FIX-01.md).
  Solo JS/CSS de Ventas y versiones en admin.js/admin.html, más documentación
  requerida; sin backend/API/tablas/stock/CPP, servidor, UI automatizada, commits
  o despliegues. Git limpio al iniciar; revisión estática/sintaxis, pendiente manual.

- **QENTE-UI-COMPROBANTES-01:** estado visual «Sin comprobante adjunto» /
  «✓ Comprobante adjuntado» en verde semántico, derivado de archivos guardados.
  Nombres/descargas y carácter opcional conservados. La carga añade archivos,
  no admite sustitución; interfaz lo aclara. Solo render en `compras.js` y
  versiones de entrada en `admin.js`/`admin.html`; sin backend, CSS o datos.
  Sintaxis y diff estáticos; sin UI automatizada, servidor, bases o publicación.
  Cambios previos UI-COSTOS-01 preservados. [Informe](mejoras-visuales/QENTE-UI-COMPROBANTES-01.md).

- **QENTE-UI-COSTOS-01:** formato visual centralizado para Inventario, Compras,
  Proveedores y Recetas: costos unitarios/promedios hasta cuatro decimales,
  importes dos y valores diminutos explícitos, separados de desconocido/cero.
  «Costo promedio unitario» para existencias; edición mantiene valor original
  completo. Sin backend, migraciones, CSS, CPP, stock o movimientos.
  Sintaxis de nueve JS y aserciones del helper puro satisfactorias; sin UI/suites,
  bases, commits/push/despliegues. Git limpio al iniciar; entrega local pendiente
  de revisión manual. [Informe](mejoras-visuales/QENTE-UI-COSTOS-01.md).

- **QENTE-008-FIX-02:** agrupación solo por proveedor, condiciones por línea,
  recepción progresiva transaccional/antiduplicados y adjuntos BLOB en SQLite
  protegidos e incluidos en respaldos. Conserva tres etapas y CPP. Migración
  histórica con prevalidación/aborto; **no aplicada a datos operativos**.
  Tras recibir una línea se bloquean edición comercial y cancelación de la compra;
  comprobantes se pueden actualizar incluso recibida.
  [Informe/evidencias](incidencias/QENTE-008-FIX-02.md).

- **QENTE-UI-008-A:** formulario de Compras en tres etapas —Selección de artículos,
  Cantidades y Confirmación—; solo frontend, servicios y CPP intactos.
  [Informe](mejoras-visuales/QENTE-UI-008-A.md).
- **QENTE-008-FIX-01:** adquisición desde artículo, formularios independientes,
  comparación y grupos por proveedor/modalidad/plazo. Aceptación de 008-B/C
  suspendida hasta validarlo. [Informe](incidencias/QENTE-008-FIX-01.md).
- **QENTE-009-A:** diseño visual de Ventas; catálogo y pedidos reales, POS/Caja
  temporales, sin persistencia comercial nueva. [Informe](mejoras-visuales/QENTE-009-A.md).
- **QENTE-008-B/C:** registro, edición/cancelación, historial y recepción completa
  transaccional con promedio ponderado móvil aprobado.
  [Informe](implementaciones/QENTE-008-BC.md).
- **QENTE-UI-005/006/007:** adaptaciones visuales de Productos, Inventario y Recetas;
  implementadas localmente, sin aceptación registrada.
- **QENTE-DOC-002-B:** consolidación documental y reorganización por
  responsabilidades; lectura obligatoria reducida de 989 a 234 líneas.
  [Informe](implementaciones/QENTE-DOC-002.md).

## 4. Validaciones pendientes

**Prioridad visual vigente:** revisar manualmente QENTE-UI-DASHBOARD
(paneles/controles independientes, tooltips/fechas, leyendas, comparación,
responsive, estados vacíos y accesos) y UI-FINAL-01 al100% en
escritorio/pantalla baja/móvil, teclado/foco/contraste, diez módulos y modales,
tablas/acciones/etapas, skeletons, toast inferior izquierdo sobre formularios y
exportaciones. No se garantiza la equivalencia exacta a80% sin revisión manual.
Las validaciones funcionales del plan maestro siguen pendientes y no se sustituyen
con esta intervención.

**Nuevas 009-B/C/D:** validar manualmente POS/registro/reintento (incluida recarga),
reserva/entrega e Inventario, apertura/cobros/cierre, cancelación/merma/devolución,
historial/filtros/comprobante/visor/impresión y teclado/móvil. Técnica satisfactoria
en tres scripts aislados registrados en informes; no pruebas de UI ni aceptación.
PDF usa Helvetica WinAnsi (español); caracteres no soportados dejan emisión
pendiente sin alterar el cobro. No se hizo migración ni lectura de base operativa.

**011-B/C/012-B:** validar cifras/alcances, fechas Lima/agrupaciones/comparaciones,
tabla/gráfico/orden/páginas, información desconocida/cero/sin registros,
XLSX/PDF/impresión completos, alertas/accesos, accesibilidad/móvil.
Analítica usa conjuntos completos en memoria; las series se exportan tabuladas,
sin SVG. Categorías antiguas de artículos no se reconstruyen: etiqueta actual.

| Ámbito | Pendiente | Evidencia |
|---|---|---|
| QENTE-UI-DASHBOARD | Revisión visual/manual: composición, controles aislados, tooltips/fechas, leyendas, comparación, responsive, accesibilidad y accesos | Informe QENTE-UI-DASHBOARD; verificación técnica y HTTP focalizada |
| QENTE-MVP-FINAL | Aceptación de tablas/filtros, campana/lectura/resolución, Caja, accesos, responsive y estados vacíos; migración/publicación solo tras autorización | Informe MVP-FINAL; tres comprobaciones críticas aisladas satisfactorias |
| Compras integral | Revisión manual incluyendo FIX-02: una compra por proveedor, recepción progresiva/CPP, adjuntos y tres etapas | Informe FIX-02 |
| Terminología de Compras | Implementado «Recibido» y «Confirmar recepción» en FIX-02; revisar manualmente | Autorización del propietario |
| Formulario de vinculación | Mejora visual de la vinculación de artículos a proveedores | No iniciada |
| Modalidades de adquisición | Revisión visual de presencial, domicilio y online | No iniciada |
| Formularios compactos | Aplicación futura de etapas/densidad a otros módulos | Solo planificada |
| UI-005/UI-006/UI-007 | Validación visual/funcional y aceptación | Informes visuales |
| QENTE-009-A + FIX-01 | POS amplio, presentaciones/cantidades, memoria/foco/scroll/móvil, despacho/pago separados, Caja e historial | Informe 009-A-FIX-01 |
| QENTE-010 | Usuarios/roles/permisos y Configuración demostrativos: datos, filtros, estados, guardado/cancelación, navegación y móvil | Informe QENTE-010 |
| QENTE-009-FIX-02 | Etapas/escala POS, Pedidos actuales y complementos persistentes/previsión | Informe FIX-02; técnica aislada previa, no aceptación |
| QENTE-011-A/012-A | Bases analíticas, alcance de consultas, tabla/gráfico, accesos y adaptabilidad | Informes visuales; técnica estática, sin validar cifras en DB |
| QENTE-UI-AUD-001 | Revisar diagnóstico, escala candidata y siguiente alcance; UI-FINAL no iniciado | Auditoría estática; percepción80 % informada por propietario |
| Proveedores | Validación de 007, FIX-01, FIX-02 y artículos relacionados | Informe 007 |
| Entregas anteriores | Aceptación integral no registrada | Matriz histórica |

La aceptación de QENTE-008-B/C sigue **suspendida**; FIX-02 evoluciona FIX-01,
no sustituye la aceptación manual pendiente.
No se declara aceptación de ninguna intervención sin confirmación del propietario.

## 5. Incidencias abiertas

- **INC-002 — persistencia SQLite:** abierta. Persistencia confirmada por el
  propietario en 006; recuperación de archivos antiguos no demostrada. No reabrir
  diagnósticos de infraestructura por rutina. [Incidencia](incidencias/QENTE-INC-002.md).
- **INC-002-FIX-01:** backend preparado localmente; infraestructura, publicación y
  verificación real pendientes. [Informe](incidencias/QENTE-INC-002-FIX-01.md).
- **005-INC-01:** seguimiento de la discrepancia de base local; integrado en INC-002.
- **003-FIX-01:** correcciones de feedback/login; bloqueo global no reproducido.
- No se añadieron diagnósticos ni se cerraron incidencias en DOC-002-B.

## 6. Decisiones pendientes

**Vigencia tras plan maestro:** el propietario resolvió y autorizó reserva al
registrar, consumo al entregar, sesiones/cobros/cancelaciones/devoluciones
completos y costos históricos/PDF. Implementados en 009-B/C/D. Las menciones
posteriores a decisiones de esos ámbitos pendientes son antecedentes superados.
No se aprobaron perfiles reutilizables, parciales ni backend de las demos.

- Validación manual de la terminología implementada en FIX-02.
- Alcance y diseño de la mejora visual de vinculación de artículos a proveedores.
- Revisión visual de las modalidades de adquisición.
- Adopción futura de formularios compactos en otros módulos, sin autorización global.
- **QENTE-UI-008-B:** borradores persistentes en SQLite; no iniciado.
- **Minimapa de Proveedores** y enlace superior a Google Maps; mejora futura,
  sin datos, proveedor ni alcance técnico acordados.
- **Ventas/POS persistente moderno:** pendiente de alcance autorizado. Existen
  pedidos/items y endpoints legados (POST público condicionado a configuración,
  consulta y estados), pero no equivalen a registro POS/pagos/costos históricos.
- Ventas §9.4: momento de consumo/reserva, cancelaciones/devoluciones, mermas
  vinculadas, perfiles de complementos, cantidades preliminares, apertura
  semiautomática, sesiones/cierres y diseño de costos históricos por venta.
- FIX-02 aprueba e implementa relaciones explícitas de complementos por categoría,
  no perfiles reutilizables ni consumo. Momento de descuento y resolución de
  solapamientos preparación/servicio siguen por definir; no alterar recetas.
- Aceptación de las entregas visuales y de Compras.
- Usuarios/roles y Configuración: backend, persistencia y seguridad efectiva
  futuros, no autorizados por QENTE-010; demostraciones de la versión actual.

No definir unilateralmente valoración, devoluciones, anulaciones, permisos o
migraciones monetarias nuevas.

## 7. Persistencia y publicación conocidas

- SQLite se mantiene; PostgreSQL sigue pospuesto.
- El propietario confirmó en 006 que los datos se conservan en el almacenamiento
  persistente de Railway. No hubo inspección remota nueva en DOC-002-B.
- La autorización de QENTE-DOC-001 para descartar datos de prueba e inicializar
  una base nueva **no se ejecutó ni se verificó**.
- No se modificaron variables, volúmenes, `DB_PATH`, respaldos ni despliegues.
- El estado publicado no se comprobó; no inferir publicación por cambios locales.

## 8. Próxima acción

**Próxima acción vigente:** aceptación manual del checklist
[QENTE-MVP-FINAL](implementaciones/QENTE-MVP-FINAL.md), incluido Dashboard y
UI-FINAL-01 al 100 %. Registrar hallazgos sin inferir aprobación. Publicación y
migración operativa requieren autorización, respaldo y ventana coordinada.
No iniciar rediseños ni pendientes históricos automáticamente.

**Punto final vigente:** el propietario valida manualmente las seis fases y
Compras/entregas anteriores; registrar evidencia/incidencias sin inferir aceptación.
No queda fase del plan maestro en ejecución. Informes 009-B/C/D, 011-B/C y 012-B
permiten retomar sin repetir diagnósticos. Publicación/migración operativa necesitan
autorización y coordinación; SQLite/infraestructura remotas no se tocaron.
UI-FINAL-01 y MVP-FINAL implementados localmente; aceptación manual pendiente.
Incidencias previas y ws/Puppeteer dev permanecen abiertas.

### Antecedentes PRE-CLEAN (no instrucciones vigentes)

Las prohibiciones de iniciar las fases funcionales siguientes fueron superadas
por el plan maestro y su implementación local; siguen vigentes las restricciones
de infraestructura/publicación, demos y UI-FINAL.

**PRE-CLEAN:** continuidad preparada en [UI-AUD-001](mejoras-visuales/QENTE-UI-AUD-001.md).
Esperar revisión/autorización del propietario. Prioridad recomendada: validar
Compras y entregas recientes y acordar persistencia comercial/cobros/caja,
costos históricos y consumo antes de declarar MVP completo. Después integrar
011-B/011-C/012-B según fuentes. UI-FINAL es consolidación pendiente, no sustituye
esas funciones ni cambia el orden aprobado por sí sola. No ejecutar `/clean`
ni reanudar pendientes automáticamente.

**Orden de desarrollo aprobado tras finalizar la validación de Compras:**
1. Ventas.
2. Usuarios y roles.
3. Reportes.
4. Configuración.
5. Dashboard (último módulo funcional).
6. Consolidación visual general.

No iniciar automáticamente. Responsabilidades analíticas y futuros costos
históricos de ventas: REGLAS_NEGOCIO §10; visualización: DISENO_VISUAL.
011-A/012-A adelantan únicamente las bases visuales de Reportes/Dashboard y
lecturas sencillas existentes; no implementan servicios analíticos ni historiales.
Próxima acción concreta: propietario valida estas bases según sus informes.

Esperar la **validación manual de Ventas/Recetas 009-FIX-02**; no avanzar a integración
persistente de Ventas/Caja ni consumo de complementos. También permanece pendiente la
validación integral del propietario sobre Compras (008-B/C, FIX-01,
UI-008-A y FIX-02) y la presentación de costos UI-COSTOS-01 en los cuatro módulos,
incluida conservación de precisión al editar, y las marcas de comprobantes
UI-COMPROBANTES-01 al cargar/reconsultar. Después, confirmar el siguiente
alcance antes de implementar.

Esperar también revisión manual de QENTE-010. Usuarios/roles y Configuración
siguen demostrativos; 011-A/012-A no autorizan su integración operativa ni
la consolidación visual general.

No iniciar automáticamente UI-008-B, Ventas persistente, 011-B/011-C/012-B ni backend de
Usuarios/roles o Configuración. Proveedores funcional permanece pausado. Registrar cualquier
aceptación o corrección con evidencia en el informe correspondiente y actualizar
este estado.

FIX-02: `node test/integridad-compras-fix-02.cjs` satisfactorio, solo temporal
(`%LOCALAPPDATA%\Temp\opencode\qente-fix-02-*`), incluyendo concurrencia real,
migración/rollback, CPP, repetición, persistencia y seguridad HTTP focalizada.
Sintaxis y diff estáticos; sin UI/E2E/suites generales ni base operativa.
Archivos/contratos/límites en el informe. Cambios locales sin staging/commit/push/
despliegue; cambios documentales DOC-002-B previos preservados. No se reaudita la
reorganización ni se modifica AGENTS.

## 9. Referencias

- Reglas comerciales: [REGLAS_NEGOCIO.md](REGLAS_NEGOCIO.md).
- Arquitectura y persistencia: [ARQUITECTURA.md](ARQUITECTURA.md).
- Pruebas: [PRUEBAS.md](PRUEBAS.md).
- Informes funcionales: [implementaciones/](implementaciones/).
- Incidencias y correcciones: [incidencias/](incidencias/).
- Diseño e intervenciones visuales: [mejoras-visuales/](mejoras-visuales/).
- Histórico anterior a DOC-002-B: [ESTADO_PROYECTO_2026-12-03.md](historico/ESTADO_PROYECTO_2026-12-03.md).
- Auditoría y plan: [QENTE-DOC-002-PLAN.md](historico/QENTE-DOC-002-PLAN.md).
