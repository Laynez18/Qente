# QENTE-009-FIX-02 — POS, pedidos actuales y complementos

2026-12-03. **Implementado localmente; revisión manual/aceptación pendientes.**
Complementos funcionales en SQLite; registro/finanzas de Ventas siguen pendientes.

## POS y pedidos

- Mismo dialog amplio, ahora con tres etapas circulares **Pedido → Confirmación
  → Registro**. Navegar conserva selección/cantidades/notas/modalidad/mesa; no abre
  ventanas sucesivas. Cobro existente se revisa dentro de Registro.
- Escala local homogénea ~14px en textos/controles; separación de campos y tarjetas,
  pesos/color/posición para jerarquía. Sin CSS zoom ni transformaciones globales.
  Modalidad y mesa en columnas `minmax(0,1fr)`, controles acotados de altura
  uniforme y una columna en pantalla estrecha. Mesa solo cuando corresponde.
- **Pedidos actuales** reemplaza despacho por tabla compacta, búsqueda, filtros
  independientes de entrega/pago, contador, diez por página e indicadores.
  Código abre detalle de productos/presentaciones/cantidades/notas disponibles.
  Cobro reutiliza formulario existente sin tocar el borrador de otro cliente.
  Estados históricos de preparación se leen como pendientes de entrega, sin
  reescribirlos; presentación/mesa/pago ausentes siguen «No registrado».
- Se documentan finalización automática al estar entregado y completamente
  pagado, paso al historial y permanencia de cancelados con reembolso pendiente.
  **No hay todavía modelo persistente de pago/venta que permita ejecutar esto**.
  Los registros existentes no se dan por cobrados; «Por cobrar» cuenta únicamente
  estados de pago explícitos, no deudas inferidas de datos ausentes.
- Registrar sin cobro, registrar+cobrar, confirmar entrega y cancelar permanecen
  identificados como pendientes; no se crean registros locales fingiendo
  persistencia. Por ello no se cierra/vacía el POS como si se hubiera registrado.
  El futuro guardado exitoso deberá incorporar una sola operación a actuales,
  cerrar el formulario y liberar POS; cobrar/entregar no deben duplicarla.
- Comprobante interno: plantilla QENTE sin validez tributaria, con identidad,
  operación/fecha/responsable/pago y tabla de productos/presentaciones/cantidades/
  precios/subtotales/total. Sin operación confirmada no hay emisión: PDF e imprimir
  quedan deshabilitados y pendientes. Sin SUNAT ni pagos/comprobantes ficticios.

## Complementos funcionales

- Apartado interno de Recetas, sin módulo lateral nuevo. Selección explícita de
  categoría comercial por ID, búsqueda de artículos activos por nombre/categoría
  de Inventario, cinco artículos/página y marcas de relaciones activas/inactivas.
  No hay códigos visibles de artículos, creación de artículos ni semillas.
- Cantidad obligatoria por producto y unidad compatible; alta, edición con versión,
  baja/reactivación y listado inferior de cinco relaciones/página. Cantidad
  inicial vacía: no se fija ni inserta «dos sobres». Contexto conservado y lecturas
  actualizadas después de guardar; solicitudes obsoletas invalidadas.
- `complementos_servicio`: FK a categoría comercial/artículo/unidad, cantidad,
  estado, versión y autor/fechas; índice UNIQUE parcial por categoría/artículo
  activo. Sin borrado físico. Categoría/artículo activos al crear/reactivar;
  cantidades positivas/convertibles, conteos enteros y límites centrales.
- Migración aditiva **QENTE-009-FIX-02**, transaccional e idempotente, registrada en
  el runner existente con respaldo previo. No modifica recetas ni existencias,
  no crea categorías/artículos/relaciones predeterminadas. No aplicada a base real.
- `crearServicioComplementos(db).resolver(categoriaId, numeroProductos)` devuelve
  relaciones/snapshots y cantidades convertidas/costos. No depende del nombre de
  una categoría. `preliminar({lineas:[{presentacion_id,cantidad}]})` combina recetas/
  vinculaciones existentes y servicio, consolida artículos en base y evalúa stock
  y costo comercial sin cambiar precio al cliente ni reservar/descontar.
- Preparación y servicio se mantienen separados. Si un artículo participa en
  ambos, **se informa solapamiento y se deja costo/disponibilidad por revisar**:
  no se decide arbitrariamente si sumar o deduplicar, no se reescriben recetas.
  Costo NULL no es cero; precisión interna intacta. Stock suficiente no acredita
  reserva ni garantía futura. Revalidación/snapshots al confirmar venta quedan
  para la futura persistencia de Ventas.

## Contratos y archivos

Rutas `/api/admin/recetas/complementos`, detrás del middleware administrativo
existente y control de origen:
GET `/`, `/catalogos`, `/articulos`, `/:id`; POST `/`, `/calcular`;
PUT `/:id`; PATCH `/:id/estado`. Escrituras con validación backend y transacción,
edición/estado con versión esperada. Búsquedas/listas a cinco; FK/índice protegen
duplicación incluso fuera del frontend.

- `server/migrations/complementos.js`, `server/almacenamiento.js`.
- `server/services/complementos.js`, `server/routes/complementos.js`,
  integración mínima en `server/routes/recetas.js`.
- `public/js/complementos.js`, `recetas.js`, `ventas.js`, `api.js`;
  `public/css/ventas.css`, versiones de entrada en `admin.js`/`admin.html`.
- `test/integridad-complementos.cjs`; estado/reglas/diseño/plan y referencias
  técnicas en Arquitectura/Pruebas. Compras/Proveedores intactos.

## Evidencia y continuidad

`node test/integridad-complementos.cjs`: satisfactorio; `NODE_ENV=test` y DB_PATH
absoluta en `%LOCALAPPDATA%\Temp\opencode\qente-complementos-*`.
Última ejecución completa: carpeta `qente-complementos-mzFjs6`, conservada.
Comprueba conservación, respaldo previo, migración idempotente/rollback, FK,
duplicados/estados/versiones, conversiones, multiplicación por productos y
consolidación, costo NULL/solapamientos, reapertura y stock/movimientos intactos.
HTTP local solo de seguridad con conexión aislada inyectada, middleware real y
marca X-Qente-Test-DB: sin autorización/inválida, lectura autorizada, validación
y alta autorizada. No importa el arranque operativo.
Sintaxis de once JS y `git diff --check`; sin UI/E2E/suites generales.

No base operativa, infraestructura, cambios de autenticación, consumo/CPP,
movimientos financieros, pedidos públicos, Reportes/Dashboard, commits, push o
despliegues. Git limpio al iniciar; cambios locales.
Próxima acción: propietario valida etapas/retroceso/mesa/escala a 100 %, tabla/
filtros/detalle/cobro pendiente, configuración real de complementos y previsión
con categorías/presentaciones múltiples, inactivos, conversiones y solapamientos.
