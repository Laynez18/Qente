# QENTE-009-C — Caja, cobros y cancelaciones

2026-12-03. Implementado localmente; comprobación focalizada satisfactoria.
Sin aceptación manual, migración operativa ni publicación.

## Alcance y reutilización

Una caja física, sesión única activa por índice parcial, apertura explícita
con fondo cero permitido y responsable confirmado. Apertura/cierre no son
ingreso/egreso comercial. Movimientos y cobros inmutables.

Reutiliza POS/cobro, snapshots, reservas, movimientos de inventario, q-ui,
feedback y middleware administrativo. Caja tiene controlador propio sin sistema
visual paralelo. Encabezado identifica sesión, no horario laboral.

Cobro completo por pedido en Efectivo/Yape/Plin/Tarjeta. Backend toma importe del
pedido; recibido/vuelto solo efectivo; movimiento por importe neto del pedido.
Cobro antes o después de entregar, sin afectar stock; finaliza automáticamente.
Registro+cobro inicial comparte transacción con pedido/reservas. Falta de sesión
solicita apertura explícita y conserva pedido. No verifica pagos bancarios externos.

Sesiones/movimientos consultables, desglose por método; efectivo esperado =
inicial + cobros/ingresos efectivos − egresos/devoluciones efectivos.
Cierre guarda esperado/declarado/diferencia; sesiones cerradas no admiten escritura.
Movimientos manuales no sustituyen cobro ni devolución ni automatizan pagos de Compras.

Cancelación con motivo conserva originales; libera reservas. Pérdidas declaradas
por artículo/base (máximo su reserva) generan solo esa merma vinculada. Sin pérdida
no descuenta. Entregado conserva consumo/costos y rechaza merma duplicada.
Pagado cancelado queda operativo con devolución pendiente. Devolución completa
confirmada se enlaza al cobro original y a sesión activa de ejecución, por su método
original, incluso si la sesión del cobro ya cerró. No entrada automática de alimentos
al stock. Recuperación física futura exige operación explícita existente.

Fuera MVP: cobros/entregas/devoluciones parciales, métodos combinados, cajas
múltiples, horarios laborales, descuentos avanzados e integraciones bancarias.

## Migración y contratos

Migración `QENTE-009-C`, `server/migrations/caja.js`, aditiva/transaccional/
idempotente tras 009-B en runner protegido con respaldo. Tablas
`caja_{sesiones,cobros,devoluciones,movimientos,operaciones}`,
`ventas_cancelaciones`, `ventas_mermas`. FK/UNIQUE/CHECK y triggers de conservación.

API autenticada `/api/admin/caja`:
GET `/activa`, `/sesiones?pagina`, `/sesiones/:id`;
POST `/abrir`, `/sesiones/:id/movimientos`, `/sesiones/:id/cerrar`,
`/registrar-cobrar`, `/pedidos/:id/{cobrar,cancelar,devolver}`.
Escrituras con clave_operacion, datos/autor vinculados. Métodos e importes en
céntimos; cobro inicial dentro de `cobro`. Cancelación: motivo y mermas opcionales
`[{insumo_id,cantidad}]` en base reservada. Devolución: motivo/confirmado.
Consultar detalles por GET; nunca mutación financiera por GET.
SessionStorage conserva solicitudes inciertas; formularios/borradores se conservan
ante rechazo. Claves persistentes + UNIQUE por pedido/cobro previenen duplicación.

## Verificación

2026-12-03: `node test/integridad-caja.cjs` satisfactorio,
NODE_ENV=test y DB_PATH absoluta
`%LOCALAPPDATA%\Temp\opencode\qente-caja-bvc4px\aislada.db`.
Incluye dos workers para apertura simultánea, fondo cero, cobros antes/después
de entrega, efectivo/vuelto y digital, cobro único/reintento, cierre/diferencia,
devolución en sesión posterior, cancelación sin pérdida/con merma parcial,
rollback de registro+cobro, migración/rollback/idempotencia, FK/integridad,
reapertura persistente y HTTP real aislado de autenticación/control de origen.
`node test/integridad-ventas.cjs` satisfactorio otra vez:
`qente-ventas-T4ckZV/aislada.db`. Sintaxis de caja.js y ventas.js satisfactoria.
Sin interfaz automatizada, bases operativas, suites generales ni infraestructura.

## Archivos y continuidad

Nuevos: migración/servicio/ruta caja.js, public/js/caja.js,
test/integridad-caja.cjs, este informe.
Modificados: almacenamiento, routes/admin, services/ventas, API/ventas/admin
frontend y admin.html; documentación central.
Manual pendiente: apertura/confirmación, registro+cobro, cobro posterior, cierre,
cancelación/merma, devolución y navegación/móvil/teclado; no aceptación inferida.
El acceso a anulaciones de operaciones finalizadas se completa con historial 009-D.
Siguiente: **009-D**, emisión PDF BLOB única/reintentable y consulta histórica
con filtros/comprobante/anulación. Ninguna nueva autorización necesaria.
