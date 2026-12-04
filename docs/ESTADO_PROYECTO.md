# QENTE — Estado y continuidad

Actualizado: **2026-12-03, QENTE-009-FIX-02 implementado localmente**. Fuente de continuidad,
no certificación de despliegue. Guía: [AGENTS.md](../AGENTS.md).
Reglas: [REGLAS_NEGOCIO.md](REGLAS_NEGOCIO.md).
Arquitectura: [ARQUITECTURA.md](ARQUITECTURA.md).
Pruebas: [PRUEBAS.md](PRUEBAS.md).

## 1. Situación general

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
| Dashboard | Resumen y mensajes existentes; sin cambios recientes |
| Productos | Catálogo, categorías, presentaciones y acceso a recetas; UI-005 local pendiente de validación |
| Ventas | 009-FIX-02 local: POS tres etapas, Pedidos actuales tabulares y previsión de complementos; sin ventas/pagos persistentes; aceptación manual pendiente |
| Inventario | QENTE-004-C consolidado localmente; UI-006 local; validación manual pendiente |
| Proveedores | QENTE-007 + FIX-01/FIX-02 locales; funcional pausado; validación manual pendiente |
| Compras | 008-B/C, FIX-01 y UI-008-A locales; FIX-02 implementado/verificado en temporal; aceptación integral pendiente |
| Recetas | Composición existente + complementos por categoría funcionales en SQLite (009-FIX-02 local); migración operativa y validación manual pendientes |
| Usuarios y roles | QENTE-010: frontend demostrativo local, estado en memoria; sin cuentas/permisos efectivos, aceptación manual pendiente |
| Reportes | Contenedor pendiente; sin implementación |
| Configuración | QENTE-010: preferencias demostrativas por sección, solo en memoria; configuración real intacta, aceptación manual pendiente |
| Vitrina pública | Activa; pedidos públicos deshabilitados por defecto |

## 3. Intervenciones recientes relevantes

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

| Ámbito | Pendiente | Evidencia |
|---|---|---|
| Compras integral | Revisión manual incluyendo FIX-02: una compra por proveedor, recepción progresiva/CPP, adjuntos y tres etapas | Informe FIX-02 |
| Terminología de Compras | Implementado «Recibido» y «Confirmar recepción» en FIX-02; revisar manualmente | Autorización del propietario |
| Formulario de vinculación | Mejora visual de la vinculación de artículos a proveedores | No iniciada |
| Modalidades de adquisición | Revisión visual de presencial, domicilio y online | No iniciada |
| Formularios compactos | Aplicación futura de etapas/densidad a otros módulos | Solo planificada |
| UI-005/UI-006/UI-007 | Validación visual/funcional y aceptación | Informes visuales |
| QENTE-009-A + FIX-01 | POS amplio, presentaciones/cantidades, memoria/foco/scroll/móvil, despacho/pago separados, Caja e historial | Informe 009-A-FIX-01 |
| QENTE-010 | Usuarios/roles/permisos y Configuración demostrativos: datos, filtros, estados, guardado/cancelación, navegación y móvil | Informe QENTE-010 |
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

- Validación manual de la terminología implementada en FIX-02.
- Alcance y diseño de la mejora visual de vinculación de artículos a proveedores.
- Revisión visual de las modalidades de adquisición.
- Adopción futura de formularios compactos en otros módulos, sin autorización global.
- **QENTE-UI-008-B:** borradores persistentes en SQLite; no iniciado.
- **Minimapa de Proveedores** y enlace superior a Google Maps; mejora futura,
  sin datos, proveedor ni alcance técnico acordados.
- **Ventas persistente:** no autorizada; 009-A es solo diseño visual.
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

**Orden de desarrollo aprobado tras finalizar la validación de Compras:**
1. Ventas.
2. Usuarios y roles.
3. Reportes.
4. Configuración.
5. Dashboard (último módulo funcional).
6. Consolidación visual general.

No iniciar automáticamente. Responsabilidades analíticas y futuros costos
históricos de ventas: REGLAS_NEGOCIO §10; visualización: DISENO_VISUAL.
Planificación registrada, no implementación de Reportes/Dashboard/historiales.

Esperar la **validación manual de Ventas/Recetas 009-FIX-02**; no avanzar a integración
persistente de Ventas/Caja ni consumo de complementos. También permanece pendiente la
validación integral del propietario sobre Compras (008-B/C, FIX-01,
UI-008-A y FIX-02) y la presentación de costos UI-COSTOS-01 en los cuatro módulos,
incluida conservación de precisión al editar, y las marcas de comprobantes
UI-COMPROBANTES-01 al cargar/reconsultar. Después, confirmar el siguiente
alcance antes de implementar.

Esperar también revisión manual de QENTE-010. Su autorización adelanta únicamente
las demostraciones de Usuarios/roles y Configuración, sin iniciar Reportes,
Dashboard, consolidación general o integración operativa de esos módulos.

No iniciar automáticamente UI-008-B, Ventas persistente, Reportes ni backend de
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
