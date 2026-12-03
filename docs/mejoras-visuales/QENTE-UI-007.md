# QENTE-UI-007 — Adaptación visual de Recetas

> Cierre de sesión 2026-12-03: implementación conservada, validación/aceptación
> pendientes; Mejoras visuales no está cerrada ni aprobada. Sin código ni pruebas
> nuevas. Enfoque aprobado: prototipo funcional de alta fidelidad con prioridad
> visual/UX/presentación comercial, sin alterar integridad/reglas.
> Próxima intervención planificada: [QENTE-008 — Compras](../QENTE-008.md),
> confirmando alcance antes de implementar. Esta prioridad posterior sustituye
> el aplazamiento histórico de Compras, no las validaciones pendientes.

2026-12-02. **Autorizada e implementada localmente; pendiente de validación manual
y aceptación del propietario. Mejoras visuales no se declara cerrada ni aprobada.**
Referencias consultadas: QENTE-006/FIX-01, QENTE-006-A, estado y estándares
UI-002/003/núcleo UI-004. UI-005/UI-006 y cambios documentales anteriores conservados.

## Revisión y adopción

Se mantuvo la distribución de 006-A: identidad, copia, buscador, composición debajo
del buscador y resumen lateral. Se sustituyeron únicamente estilos genéricos
duplicados de etiquetas, botones, controles, paneles, tablas y paginación por
componentes compartidos. CSS propio queda para columnas, anchos, búsqueda, detalle
de ingredientes y resumen económico; no se reemplaza indiscriminadamente la UX.

- `.q-ui` en el módulo, además del editor ya optativo; encabezado/indicadores
  existentes conservados. Filtros reordenables con espacio para búsqueda, acciones
  agrupadas, Limpiar, tabla desplazable, diez registros y contador visibles/total.
- Tipos preparado/directo y estados reales `configurada`, `pendiente`, `invalida`
  (etiqueta «Pendiente de revisión») e `inactiva` («Desactivada») usan `.q-estado`
  con iconos/texto/tonos compartidos, sin cambiar condiciones de negocio.
- Costos legibles y precio/margen en el listado reutilizan los valores ya
  entregados por la API, sin peticiones extra ni nuevas fórmulas. Cero, desconocido,
  margen no calculable y resultados positivos/negativos siguen diferenciados.
- Editor más amplio, identidad y secciones reconocibles; inputs/selects compartidos,
  encabezados de tabla accesibles, regiones desplazables y acciones claras.
  Directo conserva un único artículo y recibe títulos/ayudas/acento informativo
  propios, sin convertirlo en receta artificial.
- Cinco resultados del buscador y cinco ingredientes visibles, mismos contadores,
  navegación, «Agregado» y borrador completo; sin límites nuevos. Se conserva la
  copia y el recálculo backend de todos los ingredientes, visibles o no.
- Resumen económico preservado: costo, precio de solo lectura, ganancia/pérdida y
  margen, estados desconocido/cero y advertencia «no es utilidad neta». Usa tonos
  compartidos; conserva sticky en espacio amplio y flujo normal en ancho ≤1000
  o alto ≤700, sin fórmulas/conversiones nuevas.
- Skeletons/cargas/errores y feedback UI-003 existentes conservados; se completa
  limpieza del skeleton de búsqueda al cancelar/cerrar. Consulta manual de costos
  con botón ocupado y resumen `aria-busy`, sin desmontar el formulario.
  Foco inicial sin robarlo si el usuario ya interactuó durante una carga.
- Guardar/Cancelar/desactivar/reactivar mantienen revisiones, bloqueo, confirmaciones
  y limpieza de FIX-01. Cancelar no recarga listado ni pierde filtros/búsqueda/página.
  El acceso desde Productos sigue usando el mismo editor y eventos.

## Componentes reutilizados

`admin-componentes.css`: `.q-encabezado`, `.q-indicador`, `.q-panel`, `.q-btn`,
`.q-control`, `.q-cierre`, `.q-estado`, `.q-tono--*`, `.q-tabla/contenedor`,
`.q-formulario`, `.q-filtros`, `.q-paginacion`, `.q-contenido`, movimiento y
reduced-motion. Plantillas UI-004 de listado/formulario/indicadores.
`ui/feedback.js`: `iniciarCarga`, `crearEstado`, `ocuparBoton`.
Toast único existente, sin cambiar duración ni crear otro presentador.

## Archivos y comprobaciones

- `public/admin.html`: solo áreas de Recetas/editor y versiones de carga UI-007.
- `public/css/recetas.css`: retirada de duplicación y adaptadores específicos.
- `public/js/recetas.js`: presentación, clases, ayudas/modalidad y ciclo visual.
- `public/js/admin.js`: solo versión importada de Recetas en esta intervención.
- Este informe, estado, plan, diseño y guía de agentes.

Solo comprobaciones estáticas: sintaxis de los dos JS, HTML balanceado/IDs únicos/
referencias DOM/importaciones/import map, llaves CSS y `git diff --check`.
Comparación con HEAD: payload completo, huella de borrador, cierre FIX-01 y
presentación de cálculos (salvo clases CSS) conservados; cinco visibles intactos.
Sin servidor, pruebas funcionales, UI automatizada/E2E/suites, bases ni migraciones.
Sin cambios backend/API/reglas/costos/conversiones/precios/existencias, dependencias,
Productos, Inventario o Proveedores; sin commits, push ni despliegues.

## Limitaciones y validación manual

No se detectó necesidad de ampliar el backend. El filtro por tipo conserva la
lectura de páginas previa al filtrado de 006-A, sin optimización funcional.
Tablas anchas mantienen scroll interno, no se ocultan columnas. Desde Productos
conviven el overlay existente y **un** editor nativo en top layer; no se modifica
el formulario padre ni se crean modales extra. Layout, contraste, teclado/foco,
retorno desde el editor y convivencia requieren evidencia manual, no certificación.

Validar con el propietario:
1. Listado/indicadores globales, tipos/estados, búsqueda/limpieza, contador/páginas10;
   costos y márgenes cero/negativos/desconocidos y precio cero.
2. Más de cinco artículos/ingredientes, «Agregado», paginación conservando cantidades
   vacías/pendientes; cálculo y guardado incluyen el conjunto completo.
3. Copia entre presentaciones, preparación y directo; equivalencia/costo del
   servidor, sin nuevas reglas ni cambios de stock/precio.
4. Guardar/error/desactivar/reactivar, revisión obsoleta, doble envío, descarte con/
   sin diferencias, X/Escape/Cancelar y reabrir; filtros y contexto conservados.
5. Acceso desde Productos, top layer/toast y foco/retorno; sin modales adicionales.
6. Escritorio/móvil/zoom200 %, viewport bajo, scroll/sticky, carga/fallo/reintento,
   cancelación con búsqueda/recálculo en vuelo y reduced-motion.

**Detenerse para validación manual. No iniciar Compras, Ventas ni Reportes.
No inferir aceptación de UI-005/UI-006 ni cierre de Mejoras visuales.**
