# QENTE-UI-COSTOS-01 — Presentación de costos

2026-12-03. **Implementado localmente; validación manual pendiente.**

- `public/js/costos-formato.js` centraliza el formato de lectura: costos unitarios/
  promedios con dos a cuatro decimales, importes totales con dos, moneda PEN.
- Desconocido no es cero. Un positivo que redondearía a cero se muestra como
  `< S/ 0.0001` para costo unitario o `< S/ 0.01` para importe. El equivalente
  negativo diminuto usa `> -S/ …`; no se oculta el signo del resultado de Recetas.
- Inventario usa **Costo promedio unitario** para existencias y dos decimales para
  su valor total; Kardex distingue costo aplicado por unidad e importe total.
- Compras aplica cuatro decimales a costos de valoración/equivalentes por base;
  Proveedores a equivalentes referenciales; Recetas al costo promedio unitario
  base de ingredientes. Precios, subtotales, costos totales y diferencias monetarias
  mantienen dos decimales. No se denomina promedio a precios de oferta o costos
  de adquisición.
- Formato exclusivamente visual: no se modifica ningún número del modelo ni se
  reutilizan cadenas formateadas en cálculos/payloads. Inventario carga el valor
  original de API en edición (`step="any"`), sin limitarlo a cuatro decimales.
  Precios de oferta/compra conservan su edición existente en céntimos.

Archivos: helper anterior, `inventario.js`, `movimientos.js`, `proveedores.js`,
`recetas.js`, `compras-vistas.js`, `compras-adquisicion.js`; `compras.js` y
`admin.js` actualizan importaciones/versiones, `public/admin.html` etiquetas y
versión de entrada. Sin CSS ni cambios de estructura visual.

Comprobaciones: sintaxis Node de nueve JS; aserciones sobre el módulo puro
importado desde memoria (NULL/undefined/NaN, cero/-cero, 1/3, umbral 0.00005,
positivos diminutos incluido `Number.MIN_VALUE`, importes pequeños/negativos y
valor original intacto). Satisfactorias. `git diff --check` y ausencia de cambios
en `server/`, API, CSS y archivos propios de Ventas.

No bases, migraciones, servidor, UI automatizada, suites generales, historial de
costos, Reportes/Dashboard/Ventas, commits, push o despliegues. Git limpio al
iniciar; los cambios son locales. No cambia CPP, almacenamiento, stock ni
movimientos. No implica aceptación de Compras ni de otras entregas.

Próxima acción: propietario revisa formatos en los cuatro módulos y Kardex,
desconocido/cero/positivo diminuto y edición de un costo con más de cuatro
decimales, verificando que guardar sin cambiarlo conserva su valor original.
