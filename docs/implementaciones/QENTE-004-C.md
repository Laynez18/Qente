# QENTE-004-C — Consolidación funcional de Inventario

Fecha: 2026-12-02. **Implementado localmente; pendiente de validación y aceptación
del propietario. Sin commit, push ni despliegue.**

## Alcance y hallazgos

La baja de artículos ya era lógica (`estado=0`); desaparecían porque listado y
detalle exigían actividad. No se encontró borrado físico en los contratos
comerciales: DELETE heredado de Productos cambia estado y Presentaciones utiliza
estado con reasignación transaccional de predeterminada. No se modificaron estos
módulos. Se preservaron los cambios locales previos de FIX-01/DOC-001.

Inventario incorpora:

- Filtro Todos (inicial), Activos e Inactivos, filas inactivas grises y reactivación.
  Desactivación con confirmación; registros, stock, costo e historial conservados.
  Reactivar exige categoría activa. Inactivos no se editan ni admiten movimientos
  nuevos; quedan fuera de selectores operativos, indicadores y alertas.
- Búsqueda, categoría, estado de stock y paginación conservados (UI: 10).
- Costo explícito por unidad base y valor `stock × costo`; `NULL` = desconocido,
  distinto de cero. La imagen histórica sigue conservándose sin mostrarla.
- Registro funcional de merma: cantidad/unidad compatible, existencia disponible,
  motivo, observación, estimación de pérdida y confirmación.
  Motivos: Vencimiento, Derrame, Deterioro, Rotura, Error de preparación, Otros.
- Ajustes positivos/negativos de **cantidad de diferencia**, no reemplazo de saldo,
  con motivo obligatorio y confirmación.
- Historial descendente por fecha/ID, 10 por página, filtros artículo (incluye
  inactivos), tipo y fechas. Rango inclusivo de días UTC, fecha visible local.
  Muestra también conversión, origen, observación y costos históricos.
- Accesos a Compras, Reportes y Proveedores mediante `navegarModulo` existente.
  Destinos muestran pendiente; no simulan recepción ni análisis.

## Conversión y precisión

Cada artículo conserva su unidad base; no se imponen g/ml. Servicio reutilizable
`server/services/conversiones.js`: kg ↔ g, l ↔ ml, ud ↔ ud, identidad para el mismo
ID. Dimensiones distintas/desconocidas se rechazan salvo identidad del mismo ID;
no hay equivalencias específicas comerciales ni gestión de nuevas unidades.

Conversión, suma/resta y producto de costos usan coeficiente decimal BigInt y
exponente antes de convertir al almacenamiento REAL existente. Sin redondear a
céntimos ni a un número fijo de decimales. Se rechaza una escritura si el resultado
decimal no sobrevive al viaje por la representación numérica JS. **No es una
migración a decimal arbitrario ni elimina los límites de REAL.** El valor agregado
de existencias es orientativo, convertido una vez a Number para mostrar; no se
utiliza para modificar stock. La estimación frontend tampoco es autoridad.

Cambio de unidad en PUT, en transacción:

- Convierte stock y mínimo con el factor directo y costo con el inverso.
- El cliente envía mínimo/costo todavía en la base anterior; se rechaza modificar
  ambos conceptos simultáneamente con la base. Primero guardar conversión, después
  hacer una edición económica separada. La UI lo explica y conserva etiqueta anterior.
- Rechaza incompatibilidad, pérdida de precisión y valores fuera de 0..10^12.
- No modifica movimientos antiguos: contienen IDs y abreviaturas snapshot de sus
  unidades, cantidad ingresada/convertida y saldos de aquella base.

Ejemplo aprobado para validación manual: 10 kg, S/40/kg; pérdida de 24 g →
0.024 kg, S/0.96, saldo 9.976 kg. Cambio posterior a g → 9976 g y S/0.04/g.

## Movimiento central y contratos

`server/services/movimientos.js` recibe una conexión, datos, responsable y origen.
`registrar` abre `BEGIN IMMEDIATE`, consulta stock actual, valida artículo activo,
convierte, verifica límites, actualiza stock e inserta movimiento, o revierte todo.
`registrarDentro` permite al alta compartir su transacción exterior; es interno,
no otro endpoint. Tipos soportados: stock_inicial, entrada, salida,
ajuste_positivo, ajuste_negativo, merma. Entradas/salidas quedan preparadas para
integración; **no** se exponen como recepción manual comercial.

Snapshots: identificador, artículo, tipo, cantidad/unidad ingresada, cantidad
convertida/base, saldo anterior/resultante, costo unitario/total nullable, motivo,
observación, instante UTC, administrador nullable, usuario, origen, clave y
huella de solicitud. Sesión: ID/usuario del middleware; Bearer: responsable
«Integración administrativa (Bearer)», sin inventar persona ni guardar secretos.
Saldo de apertura: usuario técnico de migración, administrador nulo.

Rutas bajo `/api/admin/inventario`, todas tras `requiereAdmin`:

| Ruta | Contrato |
|---|---|
| GET `/insumos` | Añade `estado=todos\|activos\|inactivos`, por defecto todos; conserva filtros y paginación; añade `valor_existencias` nullable |
| GET `/insumos/:id` | Detalle también de inactivos |
| POST `/insumos` | Alta existente + `clave_operacion` obligatoria; stock inicial registrado atómicamente, incluso cero |
| PUT `/insumos/:id` | Activos, sin edición directa de stock; conversión segura de base |
| PATCH `/insumos/:id/desactivar` | Baja lógica, idempotente |
| PATCH `/insumos/:id/reactivar` | Reactivación sin pérdida de datos |
| GET `/selector` | Artículos activos para operaciones; `ambito=historial` incluye inactivos |
| POST `/movimientos` | Solo `merma`, `ajuste_positivo`, `ajuste_negativo` |
| GET `/movimientos` | `insumo_id`, `tipo`, `desde`, `hasta`, `pagina`; 10 fijos |

POST movimiento recibe `insumo_id`, `tipo`, `cantidad` positiva finita hasta 10^12,
`unidad_medida_id`, `motivo` (máx. 500), `observacion` opcional (máx. 2000),
`clave_operacion` (16..100 caracteres alfanuméricos, guion/guion bajo).
Responsable, origen y costo no se aceptan como autoridad del body.
Consultas parametrizadas; validación backend. El middleware existente conserva
sesión/Bearer y protección de origen para mutaciones con sesión.

Clave única + solicitud normalizada: repetir misma clave/datos/responsable/origen
devuelve el movimiento existente sin descontar otra vez; datos distintos → 409.
La misma protección cubre alta completa mediante `operaciones_alta_inventario`.
La UI reutiliza clave al reintentar sin cambiar datos; una nueva apertura del
formulario es una operación nueva. Integraciones futuras deben persistir y
reutilizar su clave, no generar otra en cada reintento.

## Migración

`server/migrations/inventario.js`, versión **QENTE-004-C**, registrada después
de 005-C en `almacenamiento.js`. Transaccional, versionada e idempotente.

- Nuevas tablas: `movimientos_inventario`, `operaciones_alta_inventario`.
- Inserta un `saldo_apertura` por artículo existente, activo o inactivo:
  anterior cero, resultante stock existente, costo vigente si se conoce.
  **No actualiza ni duplica existencias**, ni atribuye fechas/costos históricos.
  Su fecha es la de la migración, no la del origen real de la mercancía.
- FK restrictivas, índices por fecha/artículo, clave de operación única.
- Triggers impiden UPDATE/DELETE de movimientos y DELETE de artículos.
- Si un costo total de apertura no puede representarse sin pérdida decimal,
  cancela íntegramente: revisar el caso, no redondear saldos para forzarla.
- El runner conserva respaldo previo de base existente con pendientes. No se
  sustituyó/reinicializó ninguna base ni se cambió el mecanismo de respaldo.

Solo ejecutada sobre fixtures aislados. **No se ejecutó sobre data/ ni producción.**
Al próximo arranque del backend actualizado quedará pendiente/aplicará según el
runner existente; coordinar base/destino y respaldo antes de ese arranque.

## Comprobaciones y validación (apartado 11 sustituido)

No se ejecutaron pruebas funcionales automatizadas, UI, E2E ni suites generales.

- Sintaxis: `node --check` en los 7 archivos backend/test nuevos o modificados;
  frontend con `Get-Content -Raw <archivo> | node --input-type=module --check`
  en admin/api/inventario/movimientos. Sin errores.
  Un primer intento con redirección `<` fue rechazado por PowerShell antes de
  ejecutar Node; se corrigió al pipe indicado.
- `node test/integridad-inventario.cjs`: comprobación mínima de datos, pasó.
  Ejecutada dos veces con bases nuevas diferentes; última:
  `%LOCALAPPDATA%/Temp/opencode/qente-004-c-integridad-nTlAdU/aislada.db`.
  Bases conservadas, sin borrado de archivos.
  Verifica conservación exacta de artículos activos/inactivos durante migración,
  versión/saldos idempotentes, rollback de migración interrumpida, rechazo de
  stock negativo sin escritura, rollback tras fallo de inserción posterior al
  UPDATE, clave única ante reintento/conflicto, inmutabilidad y PRAGMA integridad/FK.
  La simulación adicional de migración interrumpida usa SQLite `:memory:`.
- Inspección estática de autorización y baja lógica de Productos/Presentaciones;
  no se probaron funcionalmente ni se modificaron.
- `git diff --check`: sin errores de espacios; avisos de LF/CRLF del entorno.

No se comprobó visualmente ni se certificó funcionamiento HTTP/end-to-end.
Pruebas funcionales y visuales corresponden al propietario, con asistencia de
ChatGPT. **Esta intervención no está aprobada/aceptada hasta su confirmación.**

### Guía breve para validación manual

Usar una base temporal autorizada; no arrancar contra la base operativa por rutina:

1. Alta con stock y costo desconocido/cero; comprobar movimiento inicial.
2. Buscar/filtrar/paginar; desactivar, localizar en gris, reactivar y comprobar
   cantidades/costos. Confirmar exclusión de inactivos en operaciones/alertas.
3. Ejemplo kg/g anterior; cambiar base conservando mínimo/costo, comprobar historia
   en base original; intentar masa↔volumen y cambio simultáneo de costo (rechazo).
4. Registrar merma y ajustes ±, confirmar costos históricos y alertas; intentar
   descontar más de lo disponible. Revisar motivo/observación y errores.
5. Consultar historial con filtros y más de 10 movimientos; fechas UTC/local.
6. Probar los seis accesos rápidos: tres formularios/vistas y tres destinos
   pendientes. Comprobar estado pendiente, sin datos ni éxitos simulados.
7. Comprobar desactivación/reactivación existentes en Productos/Presentaciones.

## Archivos de esta intervención

- Backend: `server/almacenamiento.js`, `server/migrations/inventario.js`,
  `server/services/conversiones.js`, `movimientos.js`, `inventario.js`,
  `server/routes/inventario.js`.
- Frontend: `public/admin.html`, `public/js/admin.js`, `api.js`, `inventario.js`,
  `movimientos.js`, `public/css/inventario.css`. Versiones de recursos actualizadas.
- Comprobación: `test/integridad-inventario.cjs`.
- Documentación: este informe, `ESTADO_PROYECTO.md`, `REGLAS_NEGOCIO.md`,
  `ARQUITECTURA.md`, nota de entrada en `docs/AGENTS.md`.

## Pendientes y bloqueos

Validación/aceptación manual; persistencia real/infraestructura INC-002 aún abierta.
No hay bloqueo de implementación local. No autorizados: publicación, Railway o
arranque/migración de bases operativas. Pendientes: recepción Compras, Recetas,
consumo por Ventas, Reportes analíticos, cajas/paquetes/botellas, lotes/vencimientos,
política de costo promedio ponderado, anulaciones/devoluciones. No implementar
pendientes automáticamente ni crear módulos independientes para ellos.
