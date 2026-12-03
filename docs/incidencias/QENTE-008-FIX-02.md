# QENTE-008-FIX-02 — Consolidación y recepción progresiva

2026-12-03. **Autorizado e implementado localmente; aceptación funcional/visual
manual pendiente.** El propietario confirma que la actualización de Inventario
funciona; esto no equivale a aceptación integral de Compras.

## Causa y alcance

La separación observada era intencional en FIX-01: `claveGrupo()` del frontend
usaba proveedor/modalidad/plazo y `validarAdquisicion()` exigía esa misma clave.
No era una duplicación de importes causada por Inventario.

FIX-02 sustituye esa regla por **una compra por proveedor y operación**. Las
modalidades, presentaciones, artículos y plazos no crean nuevas cabeceras.
El servidor rechaza proveedores repetidos en el lote; no fusiona historia.
Modalidad, condiciones snapshot y plazo pertenecen a cada línea. Se validan
contra el proveedor y la oferta vigente; el catálogo actual no tiene una matriz
de modalidades independiente por oferta: su consulta hereda las del proveedor.
No se inventa una matriz ni se rediseña Proveedores.

## Recepción e integridad

- Checklist por línea: artículo, presentación, cantidades, modalidad, estado y
  selección explícita. Las casillas no escriben stock; **Confirmar recepción**
  recibe completas solo las líneas seleccionadas, sin cantidades parciales.
- Cada línea tiene ID SQLite y evidencia en `compra_linea_recepciones`:
  PK por línea, movimiento UNIQUE/FK y trigger de correspondencia de compra/
  artículo/origen/clave. La entrada conserva su clave determinista UNIQUE
  `compra-{id}-linea-{id}`. Movimientos y evidencias son inmutables.
- `BEGIN IMMEDIATE` engloba selección/estado, conversión a base actual, stock,
  movimiento, CPP, evidencia por línea, evento/valoración por artículo y estado
  general. El CPP agrupa todas las presentaciones del artículo **de la confirmación
  actual**, con las guardas vigentes de NULL/cero y cálculo exacto intermedio.
- Repetición con misma clave devuelve la compra; clave reutilizada con otros
  datos da conflicto. Con clave nueva, una línea ya recibida se omite sin entrada
  ni recálculo de CPP. Una entrada sin evidencia correspondiente bloquea la
  confirmación para revisión de integridad. No hay reintento automático.
- Pendiente mientras falte una línea; **Recibido** al completar todas, sin entrada
  general adicional. Progreso en lista, consulta y recepción. Totales/indicadores
  siguen contando cabeceras e importes originales, no eventos de recepción.
- Tras la primera recepción se bloquea la edición comercial de toda la compra
  (no solo sus líneas recibidas), evitando sustituir IDs, cambiar el total o
  reescribir snapshots. Se permite recibir pendientes y actualizar comprobantes.
  Cancelación con alguna recepción bloqueada en servicio y SQLite. Sin
  devoluciones, reversión ni movimientos compensatorios.

## Comprobantes protegidos

Referencia opcional actualizable desde consulta, también en compras recibidas,
sin modificar la cabecera comercial. JPG/JPEG/PNG/PDF adjuntables desde esa
misma consulta después de registrar; el formulario de adquisición lo indica.
No se requieren para registrar/recibir. Subir archivos es una operación separada;
si varios archivos fallan, los ya confirmados se conservan y se puede reintentar.

Los archivos son BLOB de la **misma SQLite persistente**, no archivos públicos,
carpetas temporales ni rutas de usuario. Se incluyen automáticamente en el
`VACUUM INTO`, su hash y verificación; no se requiere otra variable o volumen.
Mantener la copia externa del respaldo completo según Arquitectura.

Límites técnicos: 5 MiB/archivo, 10 archivos/compra, 30 MiB/compra. Validación de
nombre (sin rutas/controles), extensión y MIME concordantes, firma/estructura
JPEG/PNG/PDF; PNG verifica CRC y descompresión acotada, dimensiones limitadas
en imágenes. PDF comprueba cabecera/índice/fin y rechaza indicadores explícitos
de contenido activo/cifrado. **No es un antivirus ni una sanitización completa
de documentos.** PDF se descarga siempre; imágenes pueden consultarse en una
pestaña protegida. Respuestas `nosniff`, `no-store` y CSP sandbox. Acceso/subida/
descarga tras autenticación administrativa; escrituras de sesión mantienen
control de origen. SHA-256 por compra evita duplicar adjuntos al reintentar.

## Migración

`QENTE-008-FIX-02`, después de FIX-01, transaccional e idempotente; el runner
conserva respaldo previo y no arranca si falla. **No ejecutada en bases reales.**

Antes de alterar el esquema verifica totales de detalles, correspondencia de
cada entrada antigua con compra/línea/clave, cantidades/unidades/importe y
valoración agregada existente. Detecta entradas huérfanas o evidencia en compras
no recibidas. Ante discrepancia aborta, sin inventar entradas/costos ni reparar
la historia. Recibidas antiguas se vinculan a sus movimientos existentes y
conservan estado, cantidades, CPP, responsables y fecha general; no se fusionan.
Modalidades/condiciones de cabecera se copian a las líneas como snapshots;
NULL históricos siguen desconocidos. Valoraciones antiguas se conservan intactas
en su tabla; las nuevas tienen eventos separados.

Un bloqueo en una base operativa deberá notificarse y analizarse antes de
continuar; esta entrega no certifica la correspondencia de datos remotos.

## Contratos

Base administrativa: `/api/admin/compras`.

- Lotes existentes: un `grupo` por proveedor; `lineas[].modalidad` y plazo por
  línea. `recibir_lineas` opcional son **índices** de las líneas del grupo al
  registrar atómicamente. `recibir:true` conserva compatibilidad como recepción
  de todas las líneas nuevas. El frontend usa selección explícita por línea.
- `POST /:id/recibir`: `{clave_operacion, version?, lineas:[IDs persistentes],
  observaciones_recepcion?}`. Sin `lineas` mantiene la acción general sobre
  pendientes; no repite las recibidas. Una versión obsoleta bloquea nuevas
  recepciones; una selección ya recibida es no-op.
- GET detalle/lista: `recibidas`, estado y progreso; detalle añade evidencia por
  línea, adjuntos sin BLOB y valoraciones. GET recepción añade previsión por
  línea pendiente; el servidor revalida la selección al confirmar.
- `PATCH /:id/comprobante`: `{referencia}`.
- `POST /:id/adjuntos`: cuerpo binario, MIME permitido y `X-Archivo-Nombre`
  codificado con `encodeURIComponent`. Parser acotado posterior a autenticación.
- `GET /:id/adjuntos/:adjunto[?descargar=1]`: contenido protegido, nunca URL pública.

## Archivos y evidencias

- `server/migrations/compras-fix-02.js`, `server/almacenamiento.js`: migración/runner.
- `server/services/compras.js`: agrupación, snapshots, recepción y restricciones.
- `server/services/comprobantes-compras.js`, `server/routes/compras.js`: archivos/
  referencia protegidos; no se cambia el servicio central de Inventario/CPP.
- `public/js/compras-adquisicion.js`, `compras.js`, `compras-vistas.js`, `api.js`:
  tres etapas conservadas, modalidades/recepción por línea, consulta/comprobantes.
- `public/js/admin.js`, `public/admin.html`: versiones de importación/caché.
- `test/integridad-compras-fix-02.cjs`: comprobación focalizada.
- Estado, Reglas, Arquitectura y Pruebas actualizados; AGENTS e informes previos
  no se amplían. Reorganización DOC-002-B previa preservada, sin rehacerla.

Comando: `node test/integridad-compras-fix-02.cjs`.
Entorno `NODE_ENV=test`, `DB_PATH` absoluta en
`%LOCALAPPDATA%\Temp\opencode\qente-fix-02-*`. Bases y respaldos conservados
aislados. Comprueba modalidades/presentaciones/artículos por proveedor y
proveedores distintos; recepción sucesiva/final, CPP y NULL/cero; replay y
respuesta perdida; dos workers/conexiones simultáneos con claves distintas;
rollback tras movimiento y tras segunda línea; migración histórica idempotente
y abortos/rollback; adjuntos/cuotas, reapertura y BLOB recuperable del respaldo.
Incluye HTTP local **solo de seguridad** con middleware real, conexión temporal
inyectada y marca `X-Qente-Test-DB`: denegación sin sesión/token, origen ajeno,
límite de tamaño, nombre inválido, acceso a archivo de otra compra, descarga PDF
y headers. No importa el arranque operativo ni abre `data/`.

Resultado: comprobación focalizada satisfactoria; sintaxis de los 11 JS afectados
y `git diff --check` satisfactorios (solo avisos LF/CRLF). Última ejecución
registrada en `qente-fix-02-cYzTS0` dentro del temporal indicado; otras ejecuciones
aisladas previas también se conservaron. Verificado sin cambios en los servicios
centrales de movimientos/CPP, Proveedores y archivos propios de Ventas.
No suites UI/E2E/generales, navegador, bases reales,
infraestructura, staging, commits, push o despliegues.

## Próxima acción

Revisión manual del propietario: tres etapas/paginación/retroceso, modalidades sin
traslado de filas, una cabecera por proveedor, referencias/adjuntos, checklist/
progreso, confirmaciones sucesivas y consulta histórica/móvil/foco.
No iniciar UI-008-B, Ventas ni mejoras de otros módulos. Aceptación integral
de Compras pendiente; no confundir las evidencias técnicas con aceptación.
