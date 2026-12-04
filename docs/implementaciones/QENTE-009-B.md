# QENTE-009-B — Ventas operativas

2026-12-03. Implementación local; sin aceptación manual ni publicación.
Autorización: plan maestro de cierre funcional del propietario, fases secuenciales
009-B → 009-C → 009-D → 011-B → 011-C → 012-B. UI-FINAL excluido.

## Implementación

- Reutiliza POS de tres etapas, catálogo, recetas/vínculos, complementos,
  conversiones, movimientos, feedback y autenticación administrativa.
- Pedidos actuales predeterminado; POS como botón de encabezado, no pestaña.
  Tabla/filtros/paginación backend de diez e indicadores globales reales.
- Tablas modernas separadas del legado; ningún registro histórico convertido,
  eliminado o clasificado financieramente por inferencia.
- Precio calculado por servidor en céntimos; si cambió el precio revisado, exige
  nueva revisión. Snapshots de línea/composición inmutables, por presentación.
- Registro y reservas consolidadas por artículo/base bajo BEGIN IMMEDIATE.
  Solapamientos preparación/servicio bloquean registro. Cantidades configuradas,
  sin semillas ni nombres codificados. El registro no mueve stock.
- Entrega completa transaccional: reservas originales, salida central única por
  artículo, costos por componente y detalle, responsable/fecha. No recalcula
  receta ni CPP. Costo NULL distinto de cero. Rollback completo ante error.
- Ajustes/mermas y cambios directos de stock no pueden invadir reservas;
  cambio de base bloqueado mientras haya reservas activas. API de Inventario
  añade `reservas` y `disponible`; sin nuevas pestañas.
- Guardas SQLite usan funciones `sumar_reservas`/`sumar_cantidad_reservada`,
  registradas por el runner y servicio inyectable, con aritmética decimal central.
  No SUM binario ni tolerancias arbitrarias para decidir suficiencia. Herramientas
  externas de escritura deben registrar las funciones centrales de almacenamiento,
  igual que clave_categoria/unidad_conteo; sin ellas fallan cerradas.
- Reintentos de registro preservan payload/clave en sessionStorage de la pestaña;
  resultado incierto bloquea otro registro hasta resolverlo. Escritura ocupa botón,
  impide cambios/cierre del POS, limpia borrador solo tras respuesta confirmada.

## Migración y contratos

`QENTE-009-B`, `server/migrations/ventas.js`, registrada al final del runner
protegido con respaldo previo. Aditiva/versionada/transaccional/idempotente.
Tablas `ventas_{pedidos,lineas,composicion,reservas,consumos,operaciones}`.
FK, UNIQUE, CHECK e inmutabilidad de historia. Legado `/api/pedidos` y
`/api/admin/pedidos` intactos; pedidos públicos siguen deshabilitados.

API privada `/api/admin/ventas`:
GET listado (`pagina`, `q`, `entrega`, `pago`, `vista=historial`), `/resumen`,
`/:id`; POST `/calcular`, `/`, `/:id/entregar`.
Registro: `clave_operacion`, modalidad mesa/llevar, mesa cuando corresponde,
observaciones, líneas de presentacion_id/cantidad/observaciones/precio_centimos
(último solo como revisión, no autoridad). Entrega: clave_operacion.
Responsable del middleware, nunca del body. Misma clave/datos/autor retorna
operación existente; otros datos dan 409.

## Evidencia técnica

`node test/integridad-ventas.cjs`: satisfactorio el 2026-12-03.
NODE_ENV=test, DB_PATH absoluta:
`%LOCALAPPDATA%\Temp\opencode\qente-ventas-pmeCiq\aislada.db`.
Prueba de dos workers/conexiones concurrentes, solo una reserva de 60 sobre 100;
persistencia por reapertura, legado intacto, snapshots, conversión g/kg,
complementos multiplicados, bloqueo de solapamientos, entrega/idempotencia,
costos NULL, guardas de stock/base, fallo inyectado/rollback e integridad/FK.
`node --check public/js/ventas.js`: satisfactorio.
Sin UI/E2E, suites generales, base operativa, infraestructura, commit ni despliegue.

## Archivos y pendientes

Nuevos: migración/servicio/ruta `ventas.js`, `services/reservas.js`, test y este
informe. Modificados: almacenamiento, routes/admin, services/movimientos e
inventario, public/js/api, ventas, admin y public/admin.html; documentos centrales.

Manual pendiente: POS, guardado/error/reintento tras recarga, consulta/filtros,
teclado/móvil, entrega y actualización de Inventario. No implica aceptación.
Cobro inicial, cancelación/liberación y Caja corresponden a 009-C; PDF/historial
completo a 009-D. Pedidos legados siguen disponibles por contratos previos.
Siguiente punto: QENTE-009-C, con una sola caja/sesión activa, cobro/devolución
completos, sin parciales ni métodos combinados.

Reverificación final incluye 0.1 + 0.2 sobre stock 0.3 en triggers/entrega y costo
conocido cero, además de NULL. Evidencia final conjunta en 012-B.
