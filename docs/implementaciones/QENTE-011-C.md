# QENTE-011-C — Analítica comercial y exportaciones

2026-12-03 (Perú). Implementación local, comprobaciones focalizadas satisfactorias;
sin aceptación manual/publicación. No tablas estadísticas ni migraciones nuevas.

## Fuentes y reglas aplicadas

Servicio compartido 011-B ampliado a ventas, rentabilidad, caja y resumen.
Venta vigente reconocida por `finalizado_en` (entregado y pagado); se excluyen
canceladas. Entregas/pagos tienen sus propias fechas y no equivalen a ventas.
Una anulación posterior excluye la venta vigente de su período original; no se
resta otra vez el importe al ejecutar la devolución. No contabilidad fiscal.

Costos por componentes capturados al entregar; nunca CPP actual. Ganancia bruta
= venta reconocida − sus costos históricos. Margen sobre venta positiva; costo
faltante deja rentabilidad incompleta, cero sigue conocido. No se restan compras,
ni se presenta utilidad neta. Desglose preparación/directo/complemento y producto/
presentación/categoría, ordenable por contribución o margen.

Consumo de entregadas anuladas se muestra como pérdida separada: no vuelve al
stock, no se duplica como merma ni como costo de venta vigente. Mermas explícitas
antes de entregar permanecen en reporte de Mermas. Cobros brutos/devoluciones
efectivas separados; devoluciones solo al ejecutarse, no al crear obligación.
Sesiones/fondo inicial/movimientos manuales/cobros/devoluciones/cierre/diferencias
con su método y fecha. Fondo inicial nunca ingreso comercial.

Todas las consultas de un reporte comparten transacción de lectura SQLite.
Indicadores sobre todos los registros filtrados; gráfico/tabla mismo modelo,
orden y página local de diez. Serie hora/día/semana lunes/mes/año, calendario
America/Lima; compras con día comercial no inventan hora.
Comparación anterior de igual número de días; base cero/desconocida no da
porcentaje engañoso. Estados actuales no se comparan como historia.
Sin registros/incompleto/disponible se indican explícitamente, carga/error en UI.

## Exportaciones y contratos

GET privado `/api/admin/reportes/:seccion/exportar/{xlsx,pdf,html}`:
filtros del reporte, comparación y ordenes JSON validados contra columnas del
modelo. Ignora página visible y exporta todos los registros/series/indicadores.
Identidad QENTE, generación/zona/período/filtros/alcances y totales/contadores.
No mezcla datos ilustrativos. Series se exportan tabuladas; SVG no incrustado.

XLSX real con `write-excel-file` (+fflate, dos paquetes, sin scripts); texto
como celda String (sin fórmulas provenientes de datos). PDF con pdf-lib existente,
documento multipágina; impresión mediante HTML escapado, CSP sandbox y función
Imprimir del navegador. No nuevas dependencias de navegador/infraestructura.
PDF mantiene la limitación WinAnsi de 009-D; XLSX/HTML permiten Unicode.

Archivos nuevos: `server/services/exportar-reportes.js`, este informe.
Ampliados: services/analitica, routes/reportes, frontend analitica/adaptadores/
controlador/componentes/configuracion, API/imports; package.json/lock.
El adaptador ya no conserva una segunda ruta de cálculo por páginas operativas.

## Evidencia y pendientes

`node test/integridad-analitica.cjs`: satisfactorio el 2026-12-03,
NODE_ENV=test y DB_PATH absoluta:
`%LOCALAPPDATA%\Temp\opencode\qente-analitica-2Wsv3Y\aislada.db`.
Doce ventas finalizadas, cobro sin entrega y entrega sin cobro separados, CPP
modificado sin cambiar costos históricos, costo NULL, anulación/devolución sin
doble resta, anterior cero, XLSX con registros más allá de diez, PDF parseable,
HTML escapado y ordenamiento. Conserva casos 011-B. Sin UI/E2E/base operativa.

Manual pendiente: cifras/alcances sobre datos reales, períodos/comparaciones,
tablas/gráficos/orden/páginas, XLSX/PDF/impresión, accesibilidad/móvil.
Próximo: 012-B, mismo servicio para Dashboard. No requiere nueva autorización.
