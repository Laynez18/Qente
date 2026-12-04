# QENTE-DATA-001 — Datos de demostración

Estado: **implementado y verificado en base demo aislada**. Sin aceptación del
propietario, sin commit, push ni despliegue.

## Alcance

Generador reproducible de seis meses de operación ficticia para una base SQLite
independiente, reutilizando los servicios reales de catálogo, inventario,
proveedores, compras, recetas, complementos, ventas y caja. No modifica la base
operativa, no implementa Dashboard ni Reportes y no altera contratos de API.

## Comandos

```bash
npm run demo:generar     # crea data/demo/qente-demo.db
npm run demo:iniciar     # sirve la aplicación contra la base demo
npm run demo:regenerar   # elimina solo la base demo y la vuelve a generar
```

Opciones: `--db <ruta>` (debe contener `demo` en carpeta o nombre), `--seed <n>`,
`--port <n>` para `iniciar`, `--force` para reemplazar una base existente con
`generar`. La semilla por defecto es `20261203`.

## Aislamiento

- Ruta por defecto: `data/demo/qente-demo.db` (ignorada por Git mediante `data/`
  y `*.db`; nunca se versiona el archivo SQLite).
- El script rechaza `NODE_ENV=production` y variables de Railway.
- La ruta debe incluir `demo` en una carpeta o en el nombre del archivo y no
  puede ser la base operativa (`data/qente.db` o `DB_PATH` vigente).
- `regenerar` solo borra el archivo demo y sus `-wal`/`-shm` después de validar
  la ruta. No toca la base operativa.
- La base demo contiene la tabla `demo_qente`; `iniciar` comprueba ese marcador
  antes de arrancar el servidor.

## Generación

- Fechas: 183 días consecutivos que terminan el día anterior a la ejecución,
  con horas en zona `America/Lima`.
- Reloj simulado por conexión: sustituye los valores `now` de `strftime`,
  `datetime` y `date`, y también `Date`/`Date.now` de JavaScript durante la
  generación. Así los sellos creados por los servicios de ventas y caja
  (`finalizado_en`, `entregado_en`, `cerrado_en`) también son históricos. No se
  desactivan triggers de inmutabilidad, respaldos ni reglas de
  stock/CPP/reservas/caja.
- Catálogo: 40 insumos, 8 proveedores con ofertas referenciales, 30 productos,
  50 presentaciones, recetas por presentación y complementos por categoría.
- Operación: 150 compras (incluye pendientes y canceladas), 1 500 ventas
  completas (`registrado → entregado → cobrado`), 183 sesiones de caja diarias,
  1 500 cobros y 60 mermas.
- Variación simulada: costos de compra con tendencia/ciclo/ruido, dos ajustes
  de precios de venta (+4 % y +3 %), estacionalidad mensual, demanda por día de
  semana y por franja horaria, y métodos de pago variables.
- Reposición de emergencia: si una venta no encuentra stock, se registra una
  compra recibida para los insumos necesarios y se reemplaza una compra futura,
  conservando el total planificado. Si ya no quedan compras futuras, se usa un
  ajuste positivo de inventario para no alterar el total de compras.

## Verificación ejecutada

El generador ejecuta y exige estas comprobaciones antes de finalizar:

- `PRAGMA integrity_check` y `PRAGMA foreign_key_check`.
- Conteos: 40 insumos, 8 proveedores, 30 productos, 50 presentaciones, 150
  compras, 1 500 ventas, 183 sesiones de caja, 1 500 cobros y 60 mermas.
- Todas las ventas finalizadas y sin reservas activas.
- Sin stock negativo; el stock de cada insumo coincide con su último movimiento.
- Totales de venta iguales a la suma de líneas; cobros iguales a ventas pagadas.
- Cierres de caja coherentes con el efectivo esperado y sin sesiones abiertas.
- Variación comprobada de precios de venta y costos de compra.

Resultado de la ejecución local: `node scripts/demo.js regenerar` finalizó con
las comprobaciones anteriores en estado correcto: 40 insumos, 8 proveedores,
30 productos, 50 presentaciones, 150 compras, 1 500 ventas, 2 266 líneas de
venta, 183 sesiones de caja, 1 500 cobros, 60 mermas y S/ 24 753.53 vendidos
entre el 2026-06-04 y el 2026-12-03. Se sirvió la aplicación en
`http://127.0.0.1:3456/` con respuesta HTTP 200 contra la base demo.

## Límites y pendientes

- Datos ficticios para presentación; no son datos operativos ni acreditación.
- No se modificaron interfaces, Dashboard ni Reportes.
- No hay commit, push ni despliegue. Aceptación y revisión visual pendientes del
  propietario.
