# QENTE-004-A — Estructura visual de inventario

> Etapa visual inicial. [QENTE-004-B](../implementaciones/QENTE-004-B.md) incorporó la funcionalidad
> actual, conservada por [QENTE-003-A](../implementaciones/QENTE-003-A.md). Esta última cambia la
> terminología visual a «artículos» y sitúa el catálogo comercial en Productos.

## Cambios realizados

- Se reutiliza el título «Inventario» de la navegación del panel y se agrega la
  descripción, junto al botón «+ Agregar producto» en la parte superior derecha.
- Cuatro indicadores con iconos y guiones: total de insumos, stock en buen estado,
  stock bajo y próximos pedidos.
- Distribución principal aproximada 72% / 28%: listado a la izquierda; alertas y
  acciones rápidas a la derecha. Se apila en pantallas pequeñas.
- Buscador, categorías, filtros, tabla de seis columnas, contador y paginación.
  La tabla muestra un estado vacío, sin registros ficticios.
- Plantilla HTML inerte para futuras filas con espacio de imagen e iconos de
  edición/eliminación. Leyenda y estilos de estados verde, amarillo y rojo.
- Alertas sin datos y controles no implementados deshabilitados e identificados
  como pendientes. «Gestionar proveedores» abre el módulo existente, que continúa
  pendiente de desarrollo.

## Archivos intervenidos

- `public/admin.html`: reemplazo exclusivo del contenedor de Inventario, enlace
  al CSS específico y actualización de la versión del script.
- `public/css/inventario.css`: estilos limitados a `.inventario`.
- `public/js/admin.js`: conexión del acceso rápido a `navegarModulo('proveedores')`.
- `docs/QENTE-004-A.md`: este resumen.

## Alcance y pendientes

No se consultan productos del menú ni se utilizan como insumos. No se modificaron
backend, SQLite, autenticación, encabezado, sidebar ni contenido de otros módulos.
No hay CRUD, cálculos, búsqueda, filtros, paginación ni alertas reales todavía.
No se instalaron dependencias ni se realizaron commits o despliegues.

Verificación limitada a sintaxis y estructura básica de los archivos modificados.
Sin pruebas automatizadas ni suites de regresión. La revisión visual queda a cargo
del propietario.
