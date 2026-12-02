# QENTE-005-INC-01 — Persistencia reportada antes de presentaciones

> Informe inicial conservado. [QENTE-INC-002](QENTE-INC-002.md) amplía la
> investigación e identifica SQLite remoto en almacenamiento efímero;
> [FIX-01](QENTE-INC-002-FIX-01.md) prepara protecciones locales.
> No se recuperaron aquí las imágenes/artículos operativos. La incidencia general
> sigue abierta hasta verificar persistencia real. Estado y autorización posterior
> de base nueva de prueba: [ESTADO_PROYECTO.md](../ESTADO_PROYECTO.md).

## Reporte y alcance

El propietario reportó una posible desaparición anterior de imágenes y artículos,
incluyendo Chocolate caliente y Granos de café. Los registros introducidos de
nuevo permanecen tras recargar forzadamente el navegador. La causa no está
confirmada. No se ha reproducido una eliminación durante esta intervención.

## Inspección local previa, sin ejecutar migraciones

- Configuración resuelta por `server/config.js` en esta sesión:
  `C:\Users\Laynez\Desktop\UTP\Herramientas\Qente\data\qente.db`.
- `DB_PATH` no está establecido en este entorno: se usa la ruta predeterminada
  del repositorio. No es una ruta temporal.
- Lectura con SQLite en modo `readOnly`, sin importar `server/db.js`.
- La base contiene 21 productos y las tablas anteriores de pedidos/mensajes,
  pero **no** `insumos`, `categorias_insumo`, `unidades_medida`,
  `categorias_producto` ni `presentaciones_producto`.
- Chocolate caliente: ID 13, `imagen=''`. Granos de café no aparece como producto;
  no es posible buscarlo como artículo porque no existe la tabla de inventario.
- `PRAGMA quick_check`: `ok`.

Este archivo local conserva un esquema anterior a QENTE-004-B/005-B; no permite
corroborar los artículos e imágenes que el propietario ve actualmente.
No se asume que sea la base del servidor abierto en su navegador.
Railway, su volumen y el entorno de un proceso ya desplegado no fueron accesibles
desde esta inspección. Una diferencia de entorno/ruta es una posibilidad,
**no una causa demostrada**. No se amplió la investigación ni se sustituyó la base.

## Respaldo consistente

Antes de modificar código de migración se creó, mediante la API de backup de
SQLite (incluye el estado confirmado de WAL, no una copia aislada del `.db`):

`data/backups/qente-pre-005-c-2026-12-02T04-28-03-308Z.db`

Su manifiesto `.db.json` registra ruta de origen, fecha, cantidades y hashes por
tabla. `PRAGMA integrity_check` del respaldo: `ok`.
`data/` está excluido de Git; el respaldo no se incorpora al repositorio.

El hash de los productos, antes de esta intervención, es:
`68fdc95097575b028904e8b07dfba212bee847b475990461f740dc32f2b35371`.

## Medidas de QENTE-005-C

- El arranque crea un respaldo consistente antes de cualquier esquema/migración
  pendiente de presentaciones en una base existente. Si el respaldo falla,
  se detiene el arranque, sin continuar con migraciones.
- No se borran ni reinsertan productos, imágenes o registros de inventario.
- Las comprobaciones que modifican datos utilizan bases aisladas, incluyendo
  una copia del respaldo local. La conservación se verifica comparando registros
  previos con los posteriores y comprobando la integridad referencial.
- La base local original no se migra durante las comprobaciones.
- Antes de publicar, el propietario debe confirmar el `DB_PATH` del servidor
  que realmente utiliza y que Railway tiene un volumen persistente. No trasladar
  el archivo local antiguo sobre la base actual de Railway.

El resultado de las comprobaciones posteriores se registra en `docs/QENTE-005-C.md`.
