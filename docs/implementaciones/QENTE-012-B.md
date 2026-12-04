# QENTE-012-B — Dashboard operativo compartido

2026-12-03 (Perú). Implementado localmente/verificado en SQLite temporal.
Sin aceptación manual, migración operativa, commits ni publicación.

Dashboard consume `/api/admin/reportes/dashboard`, **mismo servicio analítico**
que Reportes, misma lectura transaccional/filtros/calendario/comparación.
No segundo sistema de cálculos ni tablas de estadísticas.

Indicadores: ventas, cobros, costo histórico, ganancia/margen bruto, compras,
valor de inventario, ticket, pedidos actuales/por cobrar/por entregar, mermas y
estado de caja. Ventas/cobros/compras/costos separados; costos faltantes hacen
incompleta la rentabilidad. Situación operativa actual no se presenta como saldo
histórico del período. No simula cero cuando una fuente no es calculable.

Gráficos con tabla alternativa del mismo modelo: evolución de ventas/costos/
ganancia, compras, productos vendidos (ordenados por unidades), contribución,
categorías, horarios de finalización y métodos de pago. Orden/paginación/exportación
compartidos con Reportes. Series completas exportables, sin limitarse a diez.

Alertas: stock bajo/agotado desde `resumenStock(db)`, ahora extraído del resumen
existente de Inventario para reutilizarlo sin abrir db.js al importar. La expresión
de estado se comparte también con su listado y analítica; semántica intacta.
Compras reutiliza su resumen existente, que añade contador de líneas pendientes
según mismas relaciones de recepción. Pedidos reutiliza ventas.resumen;
Caja su sesión activa. Devoluciones pendientes por estado persistido y mermas
últimos siete días desde misma consulta de Mermas. Accesos a módulo/reporte
correspondiente; estado de caja lleva a Caja, no a horarios laborales.

Inventario solo añade bajo stock físico una anotación de reservado/disponible,
sin nuevas pestañas ni paneles analíticos. Sin CSS global/zoom/UI-FINAL.
Usuarios/roles y Configuración siguen demostrativos; vitrina/pedidos públicos intactos.

## Archivos y verificación

Nuevo: `server/services/estado-stock.js` y este informe.
Ampliados: services/analitica, inventario y resumen de compras;
frontend analitica/configuracion/controlador/adaptadores/componentes,
inventario.js, API y versiones admin/analitica/admin.html.
Sin migraciones de 011-B/C ni 012-B.

`node test/integridad-analitica.cjs`: satisfactorio, NODE_ENV=test,
DB_PATH `%LOCALAPPDATA%\Temp\opencode\qente-analitica-umyVQZ\aislada.db`.
Incluye igualdad de indicadores Dashboard/Reportes, igualdad de alertas con
fuente operativa, pendientes reales de recepción/pedidos, estado de caja,
costos incompletos, GET/descarga XLSX privados y filtros inválidos.
Conserva escenarios 011-B/C, sin navegador/UI/E2E.
Sintaxis de todos los JS/CJS modificados/nuevos satisfactoria.
`npm audit --omit=dev --json`: cero vulnerabilidades de producción.
Vulnerabilidad alta de desarrollo ws/Puppeteer sigue registrada en 009-D,
sin audit fix ni actualización fuera de alcance.

## Cierre y límites

Las seis fases tienen implementación local y evidencia focalizada; **esto no es
aceptación integral ni certificación de producción**. Validación manual pendiente
de todas las entregas, Compras incluida; INC-002 y seguimientos no se cierran.
SQLite operativa no fue abierta/migrada; tres migraciones nuevas solo en temporal
con respaldo/runner comprobados. Pruebas HTTP crean y cierran servidores locales
aislados, nunca importan server/index.js para arrancar la aplicación.

Próximo: revisión manual del propietario y registro de incidencias/aceptaciones.
Planificar aplicación controlada de migraciones/publicación únicamente con su
autorización; no ejecutar automáticamente. UI-FINAL sigue sin autorización.
Limitaciones MVP: operaciones completas, una caja, no bancario/SUNAT; analítica
consulta conjuntos en memoria (no warehouse), categorías antiguas de artículos
no existían como snapshots y se etiquetan actuales; PDF WinAnsi e impresión
confirmada por usuario en navegador, series exportadas tabuladas sin SVG.

### Verificación final conjunta

2026-12-03 Perú / 2026-12-04 UTC, NODE_ENV=test, todas las bases dentro de
`%LOCALAPPDATA%\Temp\opencode\` y conservadas, nunca en data/.

| Comando | Subcarpeta aislada | Resultado |
|---|---|---|
| `node test/integridad-ventas.cjs` | `qente-ventas-3tSlmv/aislada.db` | OK; incluye sumas decimales exactas 0.1+0.2, costo cero/NULL y concurrencia |
| `node test/integridad-caja.cjs` | `qente-caja-SOjCYL/aislada.db` | OK |
| `node test/integridad-comprobantes-ventas.cjs` | `qente-comprobantes-2PGx0O/aislada.db` | OK |
| `node test/integridad-analitica.cjs` | `qente-analitica-1V1bEd/aislada.db` | OK, incluye Dashboard y exportación privada |

`node --check` de todos los JS/CJS modificados y nuevos: OK.
`git diff --check`: OK, solo avisos LF/CRLF. Revisión documental: sin credenciales,
tokens, bases ni respaldos en contenido versionable. Rama master sobre 8365d4e,
todo el trabajo de esta ejecución sigue local sin commit/staging/push/despliegue.
No se inició servidor operativo ni se ejecutó interfaz automatizada.
