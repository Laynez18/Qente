# QENTE-008-FIX-01 — Experiencia de adquisición y consulta

2026-12-03. **Autorizado e implementado localmente; revisión funcional/visual
manual pendiente. Aceptación de QENTE-008-B/C suspendida hasta validar esta
corrección.** No se acepta ninguna entrega ni se publica por este registro.

## Experiencia entregada

- Principal exclusiva de indicadores, filtros, estados, listado y gestión.
  Nueva adquisición/edición abre formulario independiente amplio (`dialog`,
  hasta 1440px). Consulta/recepción/cancelación usan otro formulario independiente;
  nunca se abren simultáneamente. Revisar adquisición cambia de paso dentro del
  mismo formulario, sin ventanas superpuestas. Cerrar conserva listado, filtros,
  búsqueda y página; volver al listado conserva borrador en memoria.
- Flujo único **artículo → ofertas → condiciones → líneas → revisión**.
  Sin modos Por proveedor/Por artículo ni botón Buscar artículo. Búsqueda de
  artículos a 300ms, respuestas obsoletas invalidadas, cargas/errores/reintento,
  contador y cinco artículos por página. Ofertas del artículo desplegadas bajo
  su encabezado, cinco por página; condiciones/canales en detalle desplegable.
- Proveedor opcional como filtro textual, modalidad, precio mínimo/máximo por
  presentación y orden. Limpiar no borra líneas. Ordenamiento global previo a
  paginación por costo equivalente/base, precio, días estimados a domicilio o
  proveedor. Solo se comparan ofertas del mismo artículo. NULL después de valores
  conocidos; cero sigue siendo conocido. Rango de precio excluye desconocidos.
  No se deducen días a partir del texto libre histórico de Proveedores.
- Ofertas muestran proveedor, presentación/contenido/unidad, precio/equivalente,
  fecha del precio, modalidades, dirección/horario, plazo/canal cuando existen.
  Estimación de domicilio separada de recepción. Presencial no significa
  disponibilidad inmediata; Online no implica integración o pedido externo.
- Configuración inline de condiciones antes de incorporar: proveedor de oferta o
  selección manual de proveedor activo, modalidad, presentación, contenido/unidad,
  cantidad, referencia y precio real; días manuales opcionales sin oferta.
  Múltiples modalidades exigen elección; referencia inicial editable, desconocido
  nunca se reemplaza por cero. Unidades compatibles del selector de artículos;
  al editar legados, el backend valida la compatibilidad de la unidad elegida.
- Selección por **ID de oferta**, no por artículo: dos presentaciones distintas
  del mismo proveedor/artículo se incorporan independientemente. Check verde,
  «Agregada», fondo/borde suave y tachado solo del nombre de presentación; precios
  legibles. Duplicados de oferta bloqueados en interfaz y backend; cantidades se
  modifican en líneas. Retirar actualiza selección/contador sin recarga de página.
- Cinco líneas por página, sin recortar payload ni importes. Artículo/proveedor/
  modalidad/presentación, cantidad, referencia/real, equivalencia estimada,
  subtotal y edición/retiro. No nuevo campo de notas por línea; las notas
  históricas se conservan en edición y consulta, solo lectura. Observaciones
  generales opcionales, sin eliminar información histórica.
- Resumen informativo por grupo, cantidades separadas por presentación, proveedor,
  modalidad/plazo, subtotales, comprobante independiente, total y número explícito
  de compras. No se suman kg, litros o unidades incompatibles.
- Registrar y recibir muestra grupos **inicialmente no seleccionados**. Solo los
  físicamente recibidos completos y sin impedimentos pueden marcarse; los demás
  se guardan pendientes. No hay recepción parcial por compra. La revisión de
  varios grupos no promete un saldo/costo futuro agregado: se recalcula por
  compra dentro de la transacción.
- Código de compra como enlace subrayado accesible a consulta independiente:
  identidad/fecha/responsable/modalidad/comprobante, artículos/condiciones/
  cantidades/unidades/equivalencias, referencia histórica/real/subtotal, total,
  artículos distintos/líneas, recepción/plazo y observaciones. Acciones solo
  según estado. Recibidas y canceladas no editables.

## Persistencia, modalidades y agrupación

Migración aditiva **QENTE-008-FIX-01**, registrada tras 008-BC:

- `ofertas_proveedor.entrega_estimada_dias`: REAL opcional, 0..10^12, decimales
  admitidos. Solo aplicable a domicilio. NULL desconocido; cero es estimación
  explícita, no disponibilidad ni recepción confirmadas.
- `compras.modalidad`, `entrega_estimada_dias`, `condiciones_adquisicion` (snapshot
  JSON de dirección/horario, texto de plazo o canales de adquisición).
- `compra_lineas.entrega_estimada_dias` snapshot.
- `adquisiciones_compra` y `adquisicion_compras`: clave/huella de lote y enlaces
  FK a las compras generadas, inmutables.

No reinterpretar compras antiguas: modalidad/días NULL y condiciones `{}`; no se
inventan datos históricos ni se reescriben movimientos, compras recibidas o notas.
El campo numérico nuevo de ofertas se añade al editor de Proveedores con su
validación, borrador y persistencia; ninguna otra adaptación funcional de ese módulo.

Una compra sigue perteneciendo a **un proveedor**. El borrador se separa
determinísticamente por proveedor + modalidad + plazo numérico de domicilio
(NULL y cero son condiciones distintas). Condiciones de entrega diferentes
producen compras independientes para no mezclar recepciones. Hasta 50 grupos y
200 líneas en el lote; cada compra conserva los límites monetarios previos en
céntimos. El total agregado debe ser entero seguro.

Servidor revalida proveedores/artículos activos, modalidad habilitada y oferta/
versión, cantidades/unidades y céntimos. Oferta repetida en el lote o grupos
repetidos se rechazan. Datos de cliente no son autoridad de equivalencias,
precios referenciales ni snapshots del proveedor.

El lote comparte un único `BEGIN IMMEDIATE`, incluyendo cabeceras/líneas,
comprobantes, relaciones idempotentes y recepciones elegidas. Un fallo revierte
**todo**, incluso una entrada y valoración realizadas antes del fallo de otro
grupo. Reintento con misma clave/huella/responsable devuelve las compras; datos
distintos dan 409. No hay reintento automático.

CPP, conversiones y movimientos se reutilizan sin cambios. Stock positivo con
costo desconocido mantiene bloqueo de recepción; se permite registrar
ese grupo pendiente. Compras recibidas, movimientos y snapshots antiguos intactos.
Editar una compra sigue actualizando un único grupo; para desdoblar adquisiciones
se usa un borrador nuevo, no se divide retrospectivamente una compra existente.
Legados sin modalidad requieren elegirla antes de confirmar su edición.

## API

- Existente GET `/api/admin/proveedores/ofertas/disponibles`: `comparar=1` exige
  `insumo_id`; admite `q_proveedor`, `modalidad`, `precio_min`, `precio_max`,
  `orden=equivalente|precio|tiempo|proveedor`, `pagina`; cinco ofertas por página.
  Sin `comparar=1` se conserva el contrato anterior de diez. Se reutilizan las
  consultas de artículos/proveedores existentes.
- POST `/api/admin/compras/adquisiciones/calcular`: fecha, observaciones y grupos
  (proveedor/modalidad/comprobante/líneas/recibir); valida sin escribir.
- POST `/api/admin/compras/adquisiciones`: mismo cuerpo + clave de operación;
  retorna `{compras:[...]}`. Recepción explícita por grupo.
- Guardar/editar/calcular compra individual conserva rutas y compatibilidad;
  añade modalidad y snapshots necesarios. Endpoints protegidos por autenticación/
  origen administrativo existente. Responsable del servidor, SQL parametrizado.

## Archivos y continuidad

Nuevos: `server/migrations/compras-fix-01.js`,
`public/js/compras-adquisicion.js`, `public/js/compras-vistas.js`,
`test/integridad-compras-fix-01.cjs` y este informe.

Modificados: `server/almacenamiento.js`, `server/services/compras.js`,
`proveedores.js`, `server/routes/compras.js`; `public/js/compras.js` (listado/
consulta separados del editor), `proveedores.js` (solo días de oferta), `api.js`,
`admin.js` (versiones), `public/admin.html` (versiones), `public/css/compras.css`;
`test/integridad-compras.cjs` (migración requerida); informe 008-BC, estado, reglas,
arquitectura y guía de agentes.

Se preservaron los cambios previos locales de **QENTE-009-A**, incluidos sus
documentos, CSS/gestor y cableado en entrypoints compartidos. No se modificaron
Ventas, stock/costos/Recetas/Productos fuera de los servicios existentes invocados
al recibir. No nuevas dependencias, Railway, reinicialización, commits/push/despliegue.

## Comprobaciones y revisión pendiente

- `node test/integridad-compras-fix-01.cjs`: pasó exclusivamente sobre SQLite
  temporal aislado bajo `%LOCALAPPDATA%/Temp/opencode/qente-008-fix-integridad-*`.
  Migración conservadora/idempotente/rollback sobre legado recibido, NULL/cero/
  negativos, modalidades/grupos independientes, lote atómico, recepción selectiva,
  fallo posterior a una recepción sin cambios parciales, duplicados, snapshots,
  FK/integridad y persistencia tras cerrar/reabrir.
- `node test/integridad-compras.cjs`: pasó, comprobación técnica focalizada de
  compatibilidad de compras/recepción/CPP anteriores sobre otra base temporal.
- Sintaxis JS y revisión estática de contratos/IDs/imports/CSS/diff.
  **Sin servidor, base operativa, UI/E2E ni suites funcionales automatizadas.**
  Migración preparada, no aplicada sobre datos operativos.

Revisión manual del propietario junto con ChatGPT: formulario ancho/contexto de
listado/foco, artículo primero/búsqueda 300ms/páginas5, filtros/orden/NULL/cero,
dirección/canales/modalidades/plazos, dos presentaciones del mismo artículo,
selección/retirada/borradores/páginas5, comprobantes por grupo y totales, registro
atómico/recepción selectiva, detalle histórico/enlace y edición de legados,
errores/reintentos/versiones, móvil/zoom/sticky/scroll/reduced-motion.

Los borradores y claves de reintento de la interfaz permanecen en memoria. Al
forzar recarga/cierre pueden perderse: verificar historial antes de recrear una
adquisición cuyo resultado fue incierto. No se implantó recuperación entre sesiones.
Próxima acción: revisión del propietario; mantener suspendida la aceptación 008-B/C.
