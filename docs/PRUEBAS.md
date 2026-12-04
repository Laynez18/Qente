# QENTE — Pruebas y validación

Fuente única de la política de validación. La configuración de persistencia y
respaldos está en [ARQUITECTURA.md](ARQUITECTURA.md); las reglas de negocio en
[REGLAS_NEGOCIO.md](REGLAS_NEGOCIO.md).

## 1. Principio

La validación funcional, visual, de navegación, formularios y UX es
**principalmente manual** por el propietario. La automatización se reserva para
seguridad, autenticación, integridad, migraciones, persistencia, transacciones,
finanzas y reglas críticas.

Una comprobación técnica satisfactoria **no equivale** a aceptación del
propietario ni a publicación.

## 2. Qué se autoriza

- Comprobaciones técnicas focalizadas de seguridad, integridad y migraciones.
- Verificación de transacciones, no negatividad de stock, claves idempotentes y
  conservación de históricos.
- Comprobaciones de persistencia entre procesos o reaperturas, en bases aisladas.
- Revisión estática de sintaxis, contratos, IDs, importaciones, CSS y diff cuando
  no haya una prueba funcional autorizada.

## 3. Qué no se ejecuta por rutina

- Suites funcionales generales, UI o E2E.
- Pruebas de navegador sobre datos operativos.
- Migraciones, inicializaciones o respaldos sobre bases reales.
- Servidores, consultas HTTP o scripts de escritura sin alcance explícito.
- Pruebas destructivas fuera de una base temporal aislada.

No convertir una autorización de datos de prueba en permiso para usar producción
como fixture.

## 4. Aislamiento obligatorio

Toda prueba que abra o escriba una base debe cumplir:

1. `NODE_ENV=test`.
2. `DB_PATH` **absoluta** dentro de una subcarpeta temporal.
3. Marca `X-Qente-Test-DB` coincidente entre cliente y servidor cuando la prueba
   sea API/UI.
4. Rutas reales verificadas; no confiar solo en la variable.
5. Separación estricta de desarrollo, pruebas y producción.

No reutilizar la instrucción histórica de probar dentro de `data/`.

## 5. Scripts existentes

QENTE-MVP-FINAL: `node test/integridad-mvp-final.cjs` comprueba migración,
rollback, deduplicación, nueve acontecimientos, lectura por usuario, persistencia,
coherencia de alertas y acceso/origen HTTP en SQLite temporal.
Evidencia: [QENTE-MVP-FINAL](implementaciones/QENTE-MVP-FINAL.md).

La siguiente lista describe lo que existe; **no es una orden de ejecución**.

| Comando | Uso |
|---|---|
| `node test/persistencia.js` | Comprobación focalizada con base aislada |
| `node test/qente-005-b.js` | Comprobación técnica de catálogo/categorías |
| `node test/qente-005-c.js` | Comprobación técnica de presentaciones |
| `node test/integridad-inventario.cjs` | Migración, rollback, no negativos e historial inmutable |
| `node test/integridad-compras.cjs` | Compras, recepción, CPP, snapshots e idempotencia |
| `node test/integridad-compras-fix-01.cjs` | Adquisición agrupada, modalidades y recepción selectiva |
| `node test/integridad-compras-fix-02.cjs` | Integridad vigente: proveedor único, recepción por línea/CPP/concurrencia, historia, adjuntos y seguridad HTTP aislada |
| `node test/integridad-complementos.cjs` | 009-FIX-02: relaciones, migración/rollback/FK, conversiones, persistencia, consolidación/solapamientos, seguridad y ausencia de cambios de stock |
| `node test/integridad-ventas.cjs` | 009-B: SQLite temporal, registro/entrega, reservas con workers concurrentes, snapshots/costos, stock protegido y rollback |
| `node test/integridad-caja.cjs` | 009-C: sesiones concurrentes, cobros/cierre/devolución, cancelación/merma, rollback, persistencia y HTTP autenticado/origen, sin UI |
| `node test/integridad-comprobantes-ventas.cjs` | 009-D: PDF/BLOB, fallo/reintento/concurrencia, cobro no repetido, anulación, historial, descarga privada, runner/respaldo y reapertura aislados |
| `node test/integridad-analitica.cjs` | 011-B/C/012-B: agregaciones/CPP/NULL/calendario Lima, ventas vs cobros, costos históricos/anulaciones, XLSX/PDF/HTML completos, coherencia Dashboard/Reportes/alertas y HTTP privado |
| `npm run test:api` | Módulo HTTP real contra servidor vivo |
| `npm run test:ui` | Puppeteer sobre navegador real |
| `npm test` | API seguida de UI; se detiene si API falla |
| `npm run test:qente-001` | Servidores temporales y token aleatorio; admite `CHROME_PATH` |
| `npm run test:auth` | Login, cookies, sesiones y persistencia; incluye navegador |

Los runners no permiten filtrar una prueba individual. API/UI históricas
requieren un servidor separado con igual `PORT`, credenciales y configuración de
prueba.

FIX-02 autoriza exclusivamente su comprobación focalizada: bases/respaldos en
`%LOCALAPPDATA%\Temp\opencode\qente-fix-02-*`, `NODE_ENV=test` y `DB_PATH` absoluta.
Dos workers/conexiones verifican recepción simultánea; fallos inyectados verifican
rollback y migración conservadora. La comprobación HTTP local se limita a adjuntos/
autorización/origen/tamaño/headers con conexión aislada y marca coincidente; no
inicia `server/index.js`, no abre datos reales ni ejecuta UI/E2E/suites generales.
Los scripts anteriores de Compras conservan expectativas del esquema/reglas de
su entrega; no ejecutarlos como si certificaran FIX-02 sin adaptar sus fixtures.
Evidencias actuales: [QENTE-008-FIX-02](incidencias/QENTE-008-FIX-02.md).

## 6. Fixtures históricos

Los tests antiguos asumen datos sembrados:

- API: producto 1.
- UI: 21 productos; 5 chips de categoría; 5 de Repostería; 3 coincidencias para `latte`.

Son expectativas de fixtures, no reglas comerciales ni metas de producción.
Las compras se prueban solo si el servidor de pruebas las habilita.

## 7. Navegador y capturas

`test/frontend.js` fija Chrome en
`C:/Program Files/Google/Chrome/Application/chrome.exe`. Puppeteer Core no
descarga navegador. Las capturas se guardan en `test/capturas/`, que está
ignorada por Git. Errores inesperados de consola o página pueden hacer fallar
las aserciones.

## 8. Pruebas destructivas

`npm run limpiar` borra pedidos, items, mensajes y un producto de prueba. Es
destructivo incluso con las protecciones actuales.

- Solo puede ejecutarse sobre `DB_PATH` temporal con `NODE_ENV=test`.
- Requiere alcance explícito y registro previo.
- **Nunca** sobre datos operativos.
- No borrar WAL/SHM manualmente ni sobrescribir bases para “dejar limpio”.

## 9. Registro de evidencias

Cada intervención debe registrar:

- Comando o procedimiento exacto.
- Entorno y ruta de base utilizada.
- Resultado y limitaciones.
- Fecha y responsable.
- Diferencia entre comprobación de esta intervención y resultados históricos.

No presentar resultados de informes anteriores como comprobaciones nuevas.
No declarar aceptación sin confirmación del propietario.

## 10. Relación con otras fuentes

- Respaldos, WAL y recuperación: [ARQUITECTURA.md](ARQUITECTURA.md) §7.
- Reglas que una prueba no puede cambiar: [REGLAS_NEGOCIO.md](REGLAS_NEGOCIO.md).
- Checklists visuales: [PLAN_IMPLEMENTACION.md](mejoras-visuales/PLAN_IMPLEMENTACION.md).
- Evidencias por intervención: informes en `implementaciones/`, `incidencias/`
  y `mejoras-visuales/`.
