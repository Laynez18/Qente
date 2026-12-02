# QENTE-005-A — Interfaz administrativa de Productos

## Cambios visuales

- Productos conserva su título y ubicación de QENTE-003-A; incorpora descripción,
  «Agregar producto», acceso deshabilitado a «Gestionar categorías», contador real
  de productos y espacio explícitamente pendiente para presentaciones.
- Tabla comercial con imagen, nombre/descripción, categoría, tipo, presentaciones,
  precio, disponibilidad y acciones. Tipo y presentaciones muestran «Pendiente»:
  no existen aún en el modelo.
- Se reutilizan las tarjetas, controles y tabla de `inventario.css`, aplicando sus
  clases visuales al contenedor comercial. Esto no comparte datos, catálogos ni
  lógica de inventario. `productos.css` contiene solo ajustes específicos.

## Funcionalidades conservadas

Registro, edición, eliminación con confirmación, disponibilidad, destacados,
precios, descripciones y categoría comercial como texto. Se reutilizan el modal,
sus IDs y las llamadas API existentes, sin otro catálogo.

Se añade el campo comercial de URL de imagen al modal, utilizando el campo
`imagen` que ya aceptaban los endpoints. No se agregaron endpoints ni columnas.
Las sugerencias de categoría y su filtro se obtienen del catálogo comercial
real, sin utilizar `categorias_insumo`. La categoría de un producto sigue siendo
editable como texto, igual que antes.

## Búsqueda, filtros y paginación

- Habilitados: búsqueda por nombre, categoría comercial, disponibilidad y limpiar
  filtros. La búsqueda no incluye la descripción.
- El único dato de estado disponible es `disponible`: se presenta como
  **Disponible / No disponible**. No se inventa un estado administrativo
  activo/inactivo ni se confunde disponibilidad comercial con stock.
- Deshabilitados y marcados pendientes: directo/preparado y presentación
  única/múltiple. El acceso a categorías tampoco abre un formulario simulado.
- El endpoint existente devuelve el catálogo completo. Temporalmente se filtra
  en memoria **antes** de paginar, con un máximo de 10 productos por página.
- Anterior, Siguiente, números de página e indicador de resultados. Los números
  muestran extremos y páginas cercanas con puntos suspensivos cuando corresponde.
- Buscar o cambiar filtros vuelve a la primera página. Limpiar filtros también.
  Tras guardar/eliminar se recarga el catálogo y se ajusta la página al rango
  válido; un registro nuevo vuelve a la primera página sin borrar los filtros.

## Estrategia de imágenes comerciales

- Miniaturas uniformes de 48 × 48, `object-fit: cover`, `loading="lazy"`,
  `decoding="async"` y marcador accesible si falta la imagen o falla su carga.
- Primero se filtra y recorta la página; solo después se crean los nodos `img`
  de los productos visibles. No se crean imágenes ocultas de otras páginas.
- URL HTTP/HTTPS o ruta relativa resuelta en el mismo origen; no se admiten
  protocolos como `data:` ni URLs con credenciales desde este formulario.
- Se guarda únicamente la cadena de URL/ruta, nunca contenido Base64.
  No se añaden almacenamiento externo ni subidas de archivos.
- El resto de la vitrina no se modifica. Las validaciones de URL nuevas son
  exclusivamente del frontend; el backend existente no se ha alterado.

### Retirada de imágenes de Inventario

Se eliminan campo URL, marcador de miniatura y creación de imágenes del listado
de artículos. No se elimina `insumos.imagen_url` ni se borran sus datos.

**Precaución del contrato actual:** el PUT de inventario reemplaza `imagen_url`
y omitirlo lo convertiría en una cadena vacía. Por ello, al abrir la edición se
conserva el valor recibido en `imagenConservada` y se reenvía al guardar, sin
mostrarlo ni editarlo. Al crear un artículo se envía una cadena vacía.
La comprobación realizada es estática del flujo de lectura/envío; la edición
funcional y la conservación en el entorno real quedan para revisión manual.
No se añadió control de concurrencia frente a cambios de otros clientes.

## Archivos modificados

- `public/admin.html`: interfaz de Productos, campo comercial de imagen y retirada
  de controles/miniaturas de Inventario.
- `public/js/admin.js`: listado comercial, filtros, paginación, imágenes y
  conservación de las operaciones del modal.
- `public/js/inventario.js`: retirada de renderizado de imágenes y conservación
  del valor existente al editar.
- `public/css/productos.css`: ajustes comerciales sobre componentes reutilizados.
- `docs/QENTE-005-A.md`: este resumen.

Las URLs de los módulos JavaScript modificados se versionan para evitar archivos
anteriores en caché. No se modificaron backend, SQLite, autenticación ni vitrina.

## Pendientes para QENTE-005-B y QENTE-005-C

- **QENTE-005-B:** paginación real desde backend y contratos de búsqueda/filtros
  compatibles. Definir el modelo de categorías comerciales administrables,
  independientes del inventario, con creación, edición y desactivación.
- **QENTE-005-C:** gestión de presentación única o múltiples presentaciones
  personalizadas, con nombre, cantidad/capacidad, unidad y precio por presentación.
  Los tipos comerciales y enlaces futuros a recetas requieren soporte del modelo,
  no se implementan en esta entrega.
- Ejemplos de diseño futuro, no registros creados: chocoteja individual;
  sándwich de presentación única; frappuccino pequeño/mediano/grande; whisky
  por copa o botella. No se imponen tamaños universales.
- El alcance exacto de las etapas futuras deberá confirmarse antes de
  implementar tablas, formularios o reglas nuevas.

Verificación limitada a sintaxis básica y revisión estática. Sin pruebas
automatizadas, operaciones sobre datos, dependencias, commits o despliegues.
La revisión visual y funcional será manual por el propietario.
