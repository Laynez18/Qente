# QENTE — Plan de la línea Mejoras visuales

2026-12-02. **UI-001 aprobado; UI-002 + núcleo visual UI-004 autorizados e
implementados localmente, pendientes de validación manual de esta entrega.**
UI-003 implementado localmente como última intervención transversal; pendiente
de validación manual. No autoriza implementar otros alcances automáticamente.
Base: [UI-001](QENTE-UI-001.md), [Diseño visual](DISENO_VISUAL.md).
Todas las implementaciones futuras requieren autorización explícita y validación
manual por el propietario con asistencia de ChatGPT. Sin publicación automática.

## 1. Orden, alcance y dependencias

| Intervención | Alcance acotado propuesto | Depende de | Validación manual de salida |
|---|---|---|---|
| UI-001 | Diagnóstico y estándares. **Aprobado por el propietario al autorizar UI-002** | 006-A/FIX-01 como referencia | Aprobación registrada, no implica certificación visual/técnica |
| UI-002 | **Base CSS implementada**, opt-in solo en encabezado/indicadores Recetas; [informe](QENTE-UI-002.md) | UI-001 aprobado | Pendiente: apariencia, contraste/teclado/densidad; módulos sin opt-in y vitrina intactos |
| UI-003 | **Infraestructura implementada**, integración mínima Recetas y toast administrativo; [informe](QENTE-UI-003.md) | Base UI-002/núcleo UI-004 | Pendiente: carga/cancelación/error, reduced-motion, feedback, toast móvil/dialog y default3600ms |
| UI-004 | **Núcleo visual/documental implementado**: ocho estructuras HTML sobre CSS UI-002; [informe](QENTE-UI-004.md). Sin utilidades JS ni adopción integral | UI-002; UI-003 para futuras cargas | Validar uso en cada adopción futura; no declarar UI-004 completo |
| UI-005 | **Aplazada:** adaptación completa de Productos/Presentaciones/categorías | Funcionalidades principales completas y autorización posterior | Checklist comercial conservada para futura homogeneización |
| UI-006 | **Aplazada:** adaptación completa de Inventario | Funcionalidades principales completas y autorización posterior | Checklist operativa de stock/alertas, sin cambios de reglas |
| UI-007 | **Aplazada:** homogeneización completa de Recetas | Funcionalidades principales completas y autorización posterior | Referencia 006-A, borradores/cálculos/cancelación intactos |

Orden vigente: **validar UI-003 → desarrollo funcional de Proveedores con alcance
autorizado → funcionalidades principales → homogeneización final UI-005/006/007**.
No hay más intervenciones transversales previstas antes de retomar funcionalidad.
Nuevos módulos deben adoptar estándares, plantillas y dinámica desde su creación;
no acumular componentes duplicados para corregirlos al final.
No iniciar Proveedores ni adaptaciones automáticamente.

## 2. Agrupaciones para ahorrar tiempo

- **UI-002 + núcleo visual de UI-004:** agrupación autorizada y realizada con
  secciones/evidencias separadas. Definir componentes y documentar plantillas al
  mismo tiempo evita volver a estudiar los mismos selectores. No incluye adaptar
  módulos completos ni construir abstracciones JS especulativas.
- **UI-003:** intervención transversal implementada; validación independiente
  de notificaciones, top layer, estados asíncronos y reduced-motion.
- **UI-005 y UI-006:** reutilizar la checklist/contexto, pero entregar/validar por
  módulo. No agrupar una sustitución global de `.inventario-*`.
- **UI-007:** conservar etapa propia para demostrar equivalencia con la referencia
  visual antes de borrar overrides. Puede aprovechar los hallazgos de ambos módulos.
- Una agrupación reduce sesiones, no controles de alcance. Requiere aprobación
  explícita; conservar IDs UI-002..007 como trazabilidad, no renumerarlos por rutina.

## 3. Estrategia de adopción y reversibilidad

1. Elegir un componente con consumidores reales, inventariar sus reglas heredadas.
2. Añadir base administrativa opt-in sin editar tokens globales públicos.
3. Mantener IDs/eventos/contratos y las clases heredadas necesarias. No mover todo
   `recetas.css` a global ni retirar `inventario.css`.
4. Adaptar un bloque autorizado, comparar con referencia y verificar manualmente.
5. Eliminar solo duplicación demostrada dentro del bloque intervenido. Si falla,
   corregir/retirar el opt-in de ese bloque, sin resetear cambios ajenos.
6. Documentar qué consumidores usan realmente cada componente y qué legado queda;
   actualizar estado/guías al cerrar cada intervención.

No se prevé migración de datos, cambio backend ni dependencias. Si aparece una
necesidad de cambiar API, reglas, formato numérico o idempotencia, detenerla como
decisión fuera de esta línea; no camuflarla dentro de una mejora visual.

## 4. Decisiones vigentes y pendientes

- Autorizados/implementados namespace `.q-ui`, clases `.q-`, escala y geometría
  rectangular, sin cambio de login/vitrina. Validación de la entrega pendiente.
- Mantener lógica toast: singleton/reemplazo/3600ms. UI-003 implementa cuatro
  severidades visuales y excluye cierre manual, colas y nuevos avisos de negocio.
- Acordar tratamiento progresivo de modal overlay comercial frente a dialogs.
  No prometer una migración de modales en UI-002 ni confirmación universal del borrador.
- Bloque real UI-002: encabezado y cuatro indicadores de Recetas. No se creó
  prototipo/showcase ni pantalla de datos ficticios. UI-003 incorpora cargas,
  feedback y estados mínimos en Recetas, sin adaptación completa.
- La referencia 006-A está confirmada visualmente por la solicitud UI-001;
  base compartida autorizada no equivale a entrega aceptada por el propietario.

## 5. Checklist manual común de futuras entregas

Sin ejecutar nada de esta lista en UI-001:

- Operaciones rápidas/repetidas, teclado y focus; labels/errores comprensibles;
  textos pequeños/contraste en los pares realmente renderizados.
- Escritorio/tablet/móvil, zoom200%, viewport bajo/teclado móvil; tablas con scroll
  utilizable, sin acciones inaccesibles ni resumen sticky que tape contenido.
- Carga, datos, sin registros, sin coincidencias, conexión fallida, validación y
  funcionalidad pendiente distintos. Skeleton no visible tras fallo/aborto.
- Botones ocupados con texto, sin envíos dobles; errores conservan borrador.
  No usar el cierre visual como supuesta cancelación de una escritura en vuelo.
- Cálculo/selección/búsqueda responden sin recargar página; respuestas antiguas no
  pisan nuevas, filtros y contadores coinciden; limpiar regresa a primera página.
- Cancelar no modifica datos; confirmación solo cuando corresponde; todos los
  ingredientes/páginas conservados, guardado no incluye solo la página visible.
- Toast sin duplicación, no-interferencia, severidades legibles, duración preservada;
  alertas persistentes del negocio no desaparecen al expirar un aviso temporal.
- `prefers-reduced-motion`: sin giro/shimmer/desplazamientos innecesarios; operaciones
  no esperan animaciones. Navegación de módulos no intervenidos/vitrina conservada.

Las comprobaciones técnicas futuras se limitan a lo imprescindible para cada
alcance, sin suites generales/UI/E2E por rutina. No se ejecutaron pruebas en este
diagnóstico; los informes previos no son evidencias nuevas.

## 6. Continuidad

Próxima acción: propietario valida UI-003 y confirma aceptación/correcciones.
La siguiente etapa será Proveedores, solo al recibir su alcance/autorización.
UI-005/006/007 aplazadas; homogeneización final después de las funcionalidades
principales. Hasta entonces, **detenerse**, sin más trabajo transversal automático.
No hacer commits, push, despliegues ni activar nuevos estilos automáticamente.
