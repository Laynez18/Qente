# QENTE-008-B/C — Gestión e integración funcional de Compras

**Evolución QENTE-008-FIX-01:** aceptación de 008-B/C **suspendida** por el
propietario hasta completar y validar [esta corrección](../incidencias/QENTE-008-FIX-01.md).
Implementación local: formularios independientes, artículo primero, comparación
dinámica y borrador agrupado multiproveedor/modalidad/plazo con registro atómico.
Conserva una compra por proveedor, CPP y recepción completa; validar manualmente.
El alcance y las pantallas siguientes documentan la entrega anterior.

2026-12-03. **Intervención conjunta autorizada e implementada localmente. Pendiente
de validación funcional/visual y aceptación del propietario.** No se publicó,
desplegó ni aplicó la migración sobre una base operativa.

## Autorización y alcance

QENTE se define como **MVP de alta fidelidad visual** para gestión integral de
cafeterías, sobre lo existente. Se conserva el editor 008-A; no se rehace el módulo.
El propietario aprobó expresamente el promedio ponderado móvil y sus condiciones
de costo NULL/cero, conversión previa, aproximación final REAL y transacción única.
Regla definitiva: [REGLAS_NEGOCIO §9.1](../REGLAS_NEGOCIO.md#91-compras-y-recepción--qente-008-bc).

### Funcionalidades

- Compras/importe del mes (importe excluye canceladas), pendientes y recibidas
  globales. Mes calendario de Perú sobre fecha de compra. Datos reales; indicadores
  recargados tras cada escritura exitosa, sin ceros ficticios en fallos.
- Búsqueda por código/proveedor snapshot, fecha y estado, limpiar, contador,
  diez compras por página. Pendiente ámbar, recibida verde, cancelada gris.
- Proveedor activo único; búsqueda por proveedor o artículo. Comparación de oferta,
  contenido/unidad, equivalencia, referencia/precio por base, fecha y notas.
  Ofertas e Inventario sin oferta previa son dos vistas del mismo buscador:
  máximo cinco resultados visibles, sin cambiar la paginación API existente.
- Precio real inicial desde referencia, editable; sin referencia permanece vacío
  y debe informarse. Cero explícito permitido. Diferencias semánticas no bloquean.
  Presentaciones personalizadas sin crear ofertas/unidades; cambio de presentación
  de un artículo desde el buscador, o edición de contenido/unidad/nombre. Personalizar
  desvincula referencia/oferta para no atribuirle datos ajenos.
- Borrador de cinco líneas por página, todas incluidas en payload/resumen. Artículos
  distintos por ID, número de líneas e importe completo; cantidades/precios editables,
  retirada y observaciones. Resumen sticky en espacio suficiente.
- Registro pendiente sin cambios de Inventario, edición de pendientes con versión,
  cancelación sin existencias/costos. Registrar y recibir o recibir pendiente:
  recepción completa, inmutable y sin eliminación física.
- Revisión backend de importes/conversiones antes de confirmar, detalle único de
  compras/borradores, observaciones de recepción y aceptación explícita de recepción
  física. Previa de stock/costo/promedio; impedimentos persistentes diferenciados
  y botón bloqueado. Costos desconocidos indican cómo resolverlos en Inventario
  con sustento real, nunca sugieren inventarlos ni ajustarlos a cero.
- Consultas con skeleton/error/reintento y cancelación de respuestas obsoletas;
  busy buttons, bloqueo de doble envío, toast compartido y refrescos parciales.
  Un solo dialog; foco/retorno, borrador conservado al volver y comparación de
  datos guardables para descarte/aviso al abandonar.

## Integridad, importes y valoración

- Migración aditiva/versionada `QENTE-008-BC`: `compras`, `compra_lineas`,
  `recepciones_compra`, `operaciones_compra`, índices y triggers. FK RESTRICT,
  compras no eliminables, recibidas/canceladas y sus líneas inmutables; recepción
  y operaciones idempotentes no editables/borrables. Pendientes pueden sustituir
  líneas durante edición explícita.
- Servicios inyectan SQLite; no abrir base al importar el servicio. Runner mantiene
  respaldo previo a pendientes, protección de producción e integridad.
- Importes en céntimos enteros, precios de máximo dos decimales y límite central
  S/ 1 000 000 000. Subtotales con fracción de céntimo se rechazan sin redondear.
  Entre 1 y 200 líneas; cantidades finitas positivas hasta 10^12 y conteos físicos
  enteros. Unidades compatibles mediante conversiones centrales.
- Snapshots de proveedor/documento/notas, artículo, presentación/unidades, oferta/
  versión/precio/fecha/notas, real y subtotales. Al recibir se conserva adicionalmente
  base vigente/cantidad/stock/costos de adquisición/previo/promedio por artículo.
  Cambiar catálogos después no reescribe compras/movimientos.
- Oferta revalidada al guardar, con proveedor/artículo/version; se puede comprar
  sin oferta. Su futura baja o cambio de precio no bloquea la recepción histórica.
  Proveedor y artículos sí deben estar activos. La base puede haber cambiado:
  recepción reconvierte la cantidad física guardada a la base **actual**.
- CPP agrupa todas las líneas del artículo; fracciones BigInt exactas para
  productos/sumas previos, única aproximación del cociente final a REAL.
  Stock positivo + costo NULL bloquea **toda** la recepción; stock cero usa
  adquisición, costo conocido cero participa como cero. No usar último precio.
- Crear+recibir, recibir una pendiente y cualquier modificación de stock/costo/
  movimiento/snapshot/estado/operación idempotente comparten `BEGIN IMMEDIATE`.
  Un fallo revierte todo. Clave + huella + responsable evitan dobles intentos;
  versión/estado impiden recepción nueva de una compra ya recibida.
- `movimientos.registrarDentro` recibe costos de adquisición únicamente por opción
  interna del servicio autenticado; nunca desde el body del endpoint genérico.
  Movimientos de compra reflejan adquisición real, no el promedio confundido con
  precio de compra. Los movimientos históricos anteriores siguen intactos.
- Compatibilidad indispensable con costos periódicos: productos económicos de
  movimientos y productos/sumas/diferencia de costos de Recetas admiten resultado
  final REAL sin declarar incompleta una receta por ese promedio. Se amplía
  `sumar` con flag optativo, **estricto por defecto**. No se cambian cantidades,
  conversiones/saldos estrictos, composiciones, precios ni interfaz de Recetas.

## API administrativa

Prefijo `/api/admin/compras`, tras `requiereAdmin` del padre, sesión/Bearer y
protección de origen de escrituras existentes. Responsable derivado en servidor.

| Método/ruta relativa | Uso |
|---|---|
| GET `/` | `q`, `estado`, `desde`, `hasta`, `pagina`; 10 registros, total/paginas |
| GET `/resumen` | Indicadores globales, mes y céntimos |
| GET `/:id` | Cabecera/identidad snapshot, líneas y valoración histórica |
| POST `/calcular` | Validar borrador, importes y previa de recepción; sin escritura |
| GET `/:id/recepcion` | Previa de recepción pendiente con impedimentos/valoración |
| POST `/` | Crear pendiente; `recibir:true` crea+recibe en una sola transacción |
| PUT `/:id` | Editar pendiente con versión; `recibir:true` guarda+recibe atómicamente |
| POST `/:id/recibir` | Recepción completa, versión/clave y observaciones |
| POST `/:id/cancelar` | Cancelar pendiente, versión y clave |
| DELETE `/:id` | Rechazado, 405 |

Cabecera de guardado: proveedor, fecha AAAA-MM-DD, comprobante/observaciones, líneas,
clave; versión al editar, `recibir` boolean opcional. Líneas: artículo, oferta/versión
opcional, presentación, contenido/unidad, cantidad de presentaciones, precio real en
soles (convertido centralmente a céntimos), observación. Backend ignora autoridad
de totales/costos/responsable/estado enviados por cliente.

Respuestas de error claras, conflictos 409; misma clave con mismo payload retorna
la compra existente. UI no reintenta escrituras automáticamente: conserva payload
y clave en memoria si el resultado es incierto, bloquea nuevos cambios y permite
reintentar exactamente el mismo intento. Si se fuerza recarga/cierre, verificar
historial antes de volver a crear: la recuperación de claves entre sesiones
no está implementada y el borrador no se guarda localmente.

## Archivos

Nuevos:
- `server/migrations/compras.js`
- `server/services/compras.js`, `server/services/valoracion-compras.js`
- `server/routes/compras.js`
- `test/integridad-compras.cjs`
- `docs/QENTE-008-BC.md`

Modificados:
- `server/almacenamiento.js`, `server/routes/admin.js`
- `server/services/movimientos.js`, `conversiones.js`, `recetas.js` (compatibilidad económica acotada)
- `public/js/compras.js`, `api.js`, `admin.js`
- `public/css/compras.css`, `public/admin.html` (versiones)
- `README.md`, `AGENTS.md`, `docs/AGENTS.md`, `ESTADO_PROYECTO.md`, `REGLAS_NEGOCIO.md`,
  `ARQUITECTURA.md`, `QENTE-008.md`, `QENTE-008-A.md` (continuidad).

## Comprobaciones y validación pendiente

- `node test/integridad-compras.cjs`: pasó en SQLite aislado bajo
  `%LOCALAPPDATA%/Temp/opencode/qente-008-bc-integridad-*`; sin datos operativos.
  Comprobó migración conservadora/idempotente/rollback, FK/integridad, cantidades/
  unidades/céntimos, límites, snapshots, NULL/cero, promedio periódico,
  agrupación/base cambiada, costos históricos, claves/reintentos/versiones,
  inmutabilidad, recepción sin parciales y rollback después de movimientos/costos.
- Sintaxis JS y revisión estática de integración, autenticación heredada, contratos
  y diff. No se ejecutaron pruebas automatizadas funcionales/UI/E2E ni suites.
  No se inició servidor ni se consultó Railway ni una base operativa.
- `node test/integridad-inventario.cjs`: pasó, comprobación técnica focalizada de
  compatibilidad del servicio central, también en SQLite temporal (migración,
  rollback, no negativos, unicidad e historial inmutable).

Revisión manual del propietario junto con ChatGPT:
1. Listado/indicadores/filtros reales, vacíos, errores y páginas de diez.
2. Buscar proveedor/artículo, comparar ofertas, cinco resultados, incorporadas,
   sin oferta previa y sustitución/personalización de presentación.
3. Más de cinco líneas; precio inicial/reales/NULL/cero, diferencias, unidades,
   fracciones de céntimo, borrador/descartes y resumen de todas las líneas.
4. Registrar pendiente (stock intacto), editar/versiones, cancelar sin stock.
5. Recibir completo / registrar+recibir, stock/costos/Kardex/alertas/Recetas
   actualizados al consultarlos; impedimentos y resolución de costo desconocido.
6. Reintentos, doble clic, pérdida de respuesta/resultado incierto y dos sesiones.
7. Detalle histórico tras cambiar ofertas/nombres/base; responsables/fechas.
8. Foco/dialog, móvil/zoom/scroll/sticky, reducido movimiento y toast.

No implica aceptación de 008-A ni de Mejoras visuales previas. No se implementan
recepciones parciales, devoluciones/anulaciones de recibidas, cuentas por pagar,
órdenes avanzadas, aprobaciones, automatización, lotes, facturación electrónica,
Caja ni Reportes. No iniciar Ventas. Sin commits, push, despliegues ni cambios de
infraestructura. Próxima acción: esperar validación manual del propietario.
