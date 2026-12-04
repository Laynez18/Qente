# QENTE-011-B — Analítica de abastecimiento

2026-12-03 (Perú). Implementación local, verificación focalizada satisfactoria;
sin aceptación manual ni publicación. No migraciones nuevas.

Servicio inyectable `server/services/analitica.js`, ruta privada GET
`/api/admin/reportes/:seccion`, montada tras autenticación/origen existentes.
Secciones: inventario, compras, costos, proveedores, mermas, productos.
Reutiliza 011-A/012-A, recetas/complementos/conversiones/reservas existentes.

Consulta todos los registros filtrados antes de agregar. Cabecera de compra
no se multiplica por líneas/recepciones. Recepciones tienen fecha propia, no pago.
Inventario físico/disponible/reservas y valoración actual, distribución por
categoría, Kardex y tipos de movimiento. No suma cantidades de unidades distintas.
Compras: estado parcial, evolución, proveedor/artículo/categoría/modalidad/precios.
CPP histórico: recepciones antiguas y eventos FIX-02, sin duplicar ni reconstruir
evidencia; costo anterior/desconocido y porcentaje sobre cero son NULL.
Proveedores: adquisiciones/participación, referencias snapshot frente a precios
reales de misma presentación, intervalo administrativo registro–recepción
(no supuesto plazo de transporte). Sin cambio operativo de Proveedores.
Mermas: detalle y agrupaciones por artículo/categoría/motivo/fecha, conocido
separado de desconocido. Productos: composición directa/preparada/complementos,
precios/costos/márgenes **estimados actuales**, no resultados históricos.

Categorías actuales de artículos se identifican como actuales: ese legado no
guardaba categoría histórica. Los snapshots de compra/proveedor/precios y bases
históricas sí se preservan. En costos no se promedian artículos/bases distintos.
Sin selección única los indicadores escalares requieren elegir un artículo
(búsqueda exacta que lo deje como único); tablas muestran toda evidencia.

Frontend recibe modelos completos compartidos gráfico/tabla, ordena antes de
paginar localmente diez; los indicadores no se limitan a esa página. Lecturas
reales con skeleton y error. Filtros desde/hasta, grupo, q, estado y según sección
categoría/tipo. Zona America/Lima; inventario/costos actuales no son saldos de
fechas anteriores. Cálculo en memoria adecuado al MVP, no warehouse.
Exportación/comparaciones generales siguen en 011-C.

Archivos nuevos: services/analitica.js, routes/reportes.js,
test/integridad-analitica.cjs, este informe.
Modificados: routes/admin, API, analitica.js y sus
adaptadores/controlador/componentes, import en admin.js, documentación central.

`node test/integridad-analitica.cjs` satisfactorio: NODE_ENV=test, DB_PATH
`%LOCALAPPDATA%\Temp\opencode\qente-analitica-SgvT9s\aislada.db`.
Runner completo/respaldo, compras sin multiplicar, recepción parcial, CPP
histórico, valores NULL, proveedores/productos/mermas, filtros y límites Lima.
Sintaxis del servicio satisfactoria. Sin UI/E2E/base operativa/infraestructura.
Manual pendiente: seis secciones, filtros/orden/paginación, gráfico/tabla,
precisión de costos, estados vacíos/error, móvil/teclado.

Siguiente autorizado: 011-C, ventas/rentabilidad/Caja, comparaciones y
exportaciones completas, después 012-B. UI-FINAL excluido.
