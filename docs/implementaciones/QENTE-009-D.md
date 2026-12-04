# QENTE-009-D — Comprobantes internos e historial comercial

2026-12-03 (Perú). Implementado y verificado técnicamente en temporal.
No aceptación manual, migración operativa ni publicación.

## Alcance

- Plantilla institucional QENTE adaptada a PDF real desde snapshots de pedido/
  pago: código, fecha de emisión, responsable, modalidad/mesa, productos/
  presentaciones, cantidades, precios/subtotales/total, método y efectivo/vuelto.
  Sin validez tributaria, sin SUNAT ni precios actuales del catálogo.
- Original PDF en BLOB SQLite, metadatos privados, código único por cobro/pedido.
  Registro documental pendiente dentro de la transacción de cobro, emisión después
  del commit. Fallo documental jamás repite/revierte pago. Reintento solo emite.
  Dos emisiones concurrentes conservan el primer archivo persistido.
- Anulación conserva archivo y metadatos originales, añade autor/motivo/fecha.
  Las descargas no reescriben el PDF para marcarlo retroactivamente.
- Acciones desde detalle de pedidos pagados/historial: visualizar, descargar,
  imprimir en visor PDF nativo y reintentar emisión pendiente sin cobrar.
- Historial backend persistente de finalizadas/canceladas sin obligaciones,
  búsqueda, fechas, modalidad, entrega, método, responsable, contador y diez por
  página. Fechas por finalización/cancelación en calendario de Perú. Detalle
  comercial/composición/cobro/cancelación/devolución/comprobante desde snapshots.
  Anulación de entregadas/pagadas accesible desde Historial; devuelve operación
  a Pedidos actuales mientras falte devolución efectiva.
- Reutiliza q-ui, POS, tabla, estados, skeletons de consultas reales, botones
  ocupados, notificaciones y diálogos. Sin cambio dimensional global.

## Dependencia justificada

`pdf-lib` (cinco paquetes instalados, sin scripts), PDF generado en servidor sin
Chromium, binarios externos ni nueva infraestructura. Fuente Helvetica estándar
WinAnsi: español/acentos soportados. Caracteres fuera de esa codificación pueden
dejar emisión pendiente; nunca se sustituyen silenciosamente caracteres/precios.
Fuente Unicode incrustada sería mejora focalizada si el catálogo lo requiere.
La impresión abre el PDF original en el visor del navegador; el propietario
confirma la impresión desde ese visor. No impresión silenciosa.

`npm audit --omit=dev --json`: sin vulnerabilidades de producción.
`npm audit --json`: una vulnerabilidad alta en `ws@8.22.2`, dependencia de
desarrollo de `puppeteer-core@25.16.0` (GHSA-37g9-w4hg-h9qr). No se ejecutó
audit fix ni se actualizó la cadena de navegador fuera de alcance.

## Migración y contratos

`QENTE-009-D`, `server/migrations/comprobantes-ventas.js`, tras 009-C, runner
con respaldo previo. Aditiva/transaccional/idempotente. Tabla
`ventas_comprobantes` con BLOB/tamaño/tipo/código/pedido/cobro/emisión/estado/
anulación/error; UNIQUE, FK y conservación de original. Cobros modernos previos
crean metadatos pendientes, sin emitir archivos ni inferir pagos legados.

Rutas privadas:
- POST `/api/admin/ventas/:id/comprobante/emitir`: emisión/reintento único.
- GET `/api/admin/ventas/:id/comprobante/pdf`: archivo original descargable;
  `?ver=1` permite visor nativo. no-store/nosniff/CSP sandbox, autorización
  administrativa existente. PDF pendiente devuelve 409.
- GET `/api/admin/ventas?vista=historial`: suma filtros q, desde/hasta,
  modalidad, entrega, pago, metodo y usuario; fecha Lima. No estadísticas.
- Rutas de cobro 009-C intentan emitir solo después de confirmar el cobro;
  respuesta incluye estado documental. Éxito de cobro no afirma éxito de PDF.

## Comprobaciones

`node test/integridad-comprobantes-ventas.cjs`: satisfactorio.
NODE_ENV=test, DB_PATH absoluta:
`%LOCALAPPDATA%\Temp\opencode\qente-comprobantes-lq3nQz\aislada.db`.
Verifica runner completo/respaldo previo en temporal, migración con rollback,
PDF parseable/BLOB, concurrencia/única emisión, fallo y reintento sin cobrar,
precios históricos, anulación sin pérdida de original, filtros históricos,
descarga administrativa HTTP y reapertura/FK/integridad.
Sintaxis ventas.js y git diff --check satisfactorios (solo avisos LF/CRLF).
No UI/E2E, datos operativos, infraestructura, commits ni despliegues.

## Archivos, validación y continuidad

Nuevos: migración/servicio `comprobantes-ventas.js`,
test/integridad-comprobantes-ventas.cjs y este informe.
Modificados: almacenamiento, services/ventas, routes/ventas y caja, API/ventas/
admin frontend/admin.html, package.json/lock y documentación central.
Conservado trabajo previo del HEAD inicial 8365d4e.

Manual pendiente: plantilla PDF/paginación/acentos, descarga/visor/impresión,
pendiente/reintento/anulado, historial/filtros/detalle y navegación, escritorio/
móvil/teclado. Las revisiones visuales son estáticas, no aceptación.

**Próximo punto: FASE 4 / QENTE-011-B**, ya autorizado. Reutilizar base
`public/js/analitica/{configuracion,estado,adaptadores,componentes,controlador}.js`
y datos de Compras/recepciones/valoraciones/Inventario/Proveedores/Recetas.
Crear servicio analítico inyectable compartido y agregaciones sobre todos los
registros filtrados; luego 011-C comercial y 012-B Dashboard. Esas tres fases
no se implementaron aquí; no confundir bases 011-A/012-A con analítica completa.
No hace falta nueva autorización. UI-FINAL sigue excluido.

Actualización de cierre: 011-B/C y 012-B completados localmente después de esta
fase; ver estado vigente/012-B. Pedidos legados conservan consulta de solo lectura
separada en Ventas, diez por página y pago explícitamente no registrado.
