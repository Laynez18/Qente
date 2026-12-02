# QENTE-006-A — UX de Recetas y composición comercial

2026-12-02. Identificador verificado libre antes de intervenir.
**Implementación local, pendiente de validación manual/aceptación del propietario.**
Git limpio al inicio; sin commits, push ni despliegues en esta intervención.

## Cambios

- Título interno «Recetas y composición comercial». Listado de todas las
  presentaciones comerciales activas: preparados, directos y legados sin clasificar
  (estos últimos requieren clasificación en Productos, sin inventar configuración).
- Filtro Todos/Preparados/Venta directa. Botón Limpiar filtros junto a Filtrar:
  restablece búsqueda, producto, categoría, tipo y configuración; página 1 y recarga.
  Se cancelan búsquedas anteriores para no reemplazar resultados con respuestas viejas.
- Jerarquía de secciones, tarjetas de indicadores con iconos/valores destacados,
  fondos suaves y variables institucionales. Marrón para acciones principales,
  verde para válido/positivo, azul para información/directos, ámbar para pendiente/
  advertencia, rojo para inválido/pérdidas/retirar/desactivar, gris para secundario/
  inactivo. Estados con texto e icono; no dependen solo del color.
- Estilos hover/focus/selección y acciones primarias/secundarias diferenciadas.
  CSS nuevo limitado a `#modulo-recetas` y `#receta-modal`, sin afectar otros módulos.
- Editor compartido para ambas modalidades desde Recetas y los accesos existentes
  de Productos. Preparado mantiene ingredientes; directo mantiene un solo artículo
  vinculado, no se convierte en receta artificial.
- Ingredientes: **5 visibles**, anterior/siguiente, selector de página, contador
  visibles/total. Se conserva el arreglo completo y el texto pendiente de cantidad
  al paginar. Agregar lleva a la página del nuevo ingrediente; retirar ajusta a una
  página válida. Copiar inicia en página 1. No cambia el límite técnico existente
  de 100 ingredientes ni las reglas de validación.
- Búsqueda de artículos: 5 visibles, navegación y señal de «Agregado». Cada lote
  existente de API de 10 se divide visualmente en dos páginas de 5, sin perder
  resultados ni modificar el contrato.
- Recálculo inmediato solicitado al backend al cambiar artículo/cantidad/unidad,
  siempre enviando todos los ingredientes. Versionado ignora respuestas obsoletas;
  paginar no reescribe cantidades ni usa una receta parcial para calcular/guardar.
  Validación previa dirige a la página de una cantidad inválida no visible;
  backend sigue siendo la autoridad y valida la composición completa.
- Costo individual desglosado; resumen de solo lectura con costo total, precio,
  ganancia/pérdida y margen bruto estimados, avisos por costo desconocido y
  aclaración «no es utilidad neta». Cero no se confunde con desconocido.
  Resumen lateral fijo al desplazar en pantallas anchas/altas; en resolución
  reducida pasa al flujo normal. No se duplicó la lógica de conversiones/costos.

## Cambios mínimos de consulta, sin cambiar persistencia

`server/services/recetas.js`: únicamente consultas de catálogo/listado para dejar
de excluir venta directa y listar presentaciones activas. Se reutilizan las
entidades, operaciones y reglas de 006; no se cambia ninguna escritura.

**No hay migración, cambio de esquema, ruta, parámetro HTTP o formato de respuesta.**
El alcance de registros del listado/catálogo se amplía expresamente por la solicitud.
Para no añadir un parámetro `tipo` al contrato, ese filtro visual reúne las páginas
existentes y filtra antes de paginar 10 resultados en cliente. Los demás filtros
siguen utilizando la consulta existente. Esto puede implicar más lecturas cuando
se selecciona tipo; no se inventan contadores ni se filtra solo la página visible.
Los indicadores conservan sus definiciones y datos globales de 006.

No se abrió/modificó base alguna ni se ejecutó servidor o migración. No se tocaron
Inventario, Productos ni su presentación independiente; sus accesos reutilizan el
editor compartido mejorado. `admin.js` solo cambia la versión importada de Recetas;
`admin.html` añade estilos/versiones y modifica las dos áreas de este módulo.
Sin dependencias, cambios de Railway, existencias, reglas comerciales o API de escritura.

## Archivos

- `public/css/recetas.css` (nuevo).
- `public/js/recetas.js`, `public/admin.html`, `public/js/admin.js`.
- `server/services/recetas.js` (consultas de lectura únicamente).
- Este informe, `docs/ESTADO_PROYECTO.md`, nota de evolución en `docs/QENTE-006.md`.

## Comprobaciones y pendientes

Sintaxis de JS frontend y backend modificados, revisión estática de referencias
DOM/IDs y `git diff --check`. Sin suites, UI automatizada, E2E ni pruebas funcionales.
No se ejecutó la comprobación histórica de 006: abriría una base temporal y aquí
no es necesario modificar ninguna base.

Validación manual pendiente del propietario:

1. Contraste, tarjetas, teclado/focus, hover y disposición en escritorio/móvil.
2. Filtrar tipos con más de 10 resultados combinados y limpiar todos los filtros
   desde una página posterior; comprobar controles/resultados sincronizados.
3. Editar más de 5 ingredientes, cambiar páginas, agregar y quitar el último de
   una página; verificar persistencia del borrador y contador.
4. Buscar más de 5 artículos, recorrer ambas mitades y siguiente lote sin omisiones.
5. Cantidad/unidad y costos vigentes en preparados/directos; verificar total de
   ingredientes no visibles, cero/desconocido, margen negativo y precio cero.
6. Copia, guardado, baja/reactivación y accesos desde Productos conservados; comprobar
   que configurar no cambia existencias. Validar resumen lateral según resolución.

Sin bloqueos locales. No declarar la intervención aprobada hasta confirmación.
