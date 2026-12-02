# QENTE — Plan de la línea Mejoras visuales

2026-12-02. **Propuesta para revisión; no autoriza ejecutar UI-002..007.**
Base: [UI-001](QENTE-UI-001.md), [Diseño visual](DISENO_VISUAL.md).
Todas las implementaciones futuras requieren autorización explícita y validación
manual por el propietario con asistencia de ChatGPT. Sin publicación automática.

## 1. Orden, alcance y dependencias

| Intervención | Alcance acotado propuesto | Depende de | Validación manual de salida |
|---|---|---|---|
| UI-001 | Diagnóstico, inventario/tokens, estándares propuestos y este plan. **Solo documentación, terminado para revisión** | 006-A/FIX-01 como referencia | Propietario revisa prioridades, criterios y propuestas; no hay UI nueva que aprobar visualmente |
| UI-002 | Identidad administrativa compartida: aliases/escala, namespace opt-in, botones, campos, paneles/indicadores, tablas, estados y focus. No restilar todo el panel | Aprobación UI-001 | Muestra mínima autorizada de componentes en contexto real; contraste/teclado/densidad; módulos sin opt-in y vitrina intactos |
| UI-003 | Skeletons reales, estados de carga, microanimaciones/reduced-motion y presentación de toast compatible | Base UI-002 | Carga rápida/lenta/error sin demora artificial; sin saltos, anuncios duplicados ni bloqueo de acciones; toast móvil/dialog y default3600ms conservado |
| UI-004 | Plantillas HTML/JS nativas documentadas y utilidades visuales solo necesarias para consumidores reales; formulario/modal/paginación/estados | UI-002; UI-003 para integrar cargas | Vacío/error/pendiente distinguibles; foco, cancelación y borrador coherentes en plantilla aplicable; sin framework interno |
| UI-005 | Adaptar Productos y su configuración de Presentaciones/categorías a componentes aprobados, preservando contratos y reglas | UI-002/004; UI-003 para cargas | Miniaturas/fallback, filtros/limpiar, páginas10, estados, precios solo donde corresponde, predeterminada, modal y enlace de composición |
| UI-006 | Adaptar Inventario, alertas, edición y formularios/historial operativos sin tocar existencias/reglas | UI-002/004; UI-003 para cargas | Activo/inactivo, búsqueda/filtros, páginas10, costos desconocidos, alertas persistentes, focus y distinción stock/actividad; sin movimiento por cambio visual |
| UI-007 | Adoptar base compartida en Recetas y retirar únicamente overrides que ya estén sustituidos/validados | UI-002/003/004 y experiencia UI-005/006 | Igual referencia aprobada: ambas modalidades, 10/5, borradores completos, cálculo íntegro, unknown/negativos, Cancelar/X/Escape y navegación desde Productos |

Orden recomendado: **aprobar UI-001 → UI-002 → UI-003 → UI-004 → UI-005 →
UI-006 → UI-007**. UI-004 puede diseñarse en paralelo conceptual con UI-003,
sin delegación ni desarrollo automático. No iniciar simultáneamente adaptaciones
de módulos que comparten `inventario.css`/categorías.

## 2. Agrupaciones para ahorrar tiempo

- **UI-002 + núcleo visual de UI-004:** recomendable como un lote autorizado con
  secciones/evidencias separadas. Definir componentes y documentar plantillas al
  mismo tiempo evita volver a estudiar los mismos selectores. No incluye adaptar
  módulos completos ni construir abstracciones JS especulativas.
- **UI-003:** mantener revisión separada; notificaciones compartidas, top layer y
  estados asíncronos tienen riesgo diferente a cambiar espaciados.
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

## 4. Puertas de decisión antes de implementar

- Aprobar namespace/nombres, alcance inicial y escala tipográfica/espaciado propuesta.
- Confirmar conservar geometría rectangular de Recetas para acciones rutinarias,
  sin cambiar el login ni la vitrina como efecto colateral.
- Mantener lógica toast: singleton/reemplazo/3600ms. Decidir si se añade cierre
  manual; severidad visual info/advertencia sin colas ni nuevos avisos de negocio.
- Acordar tratamiento progresivo de modal overlay comercial frente a dialogs.
  No prometer una migración de modales en UI-002 ni confirmación universal del borrador.
- Elegir bloque real mínimo para demostrar UI-002/003 sin crear pantalla de datos
  ficticios o un módulo adicional. Un prototipo aislado solo con autorización.
- La referencia 006-A está confirmada visualmente por la solicitud UI-001; los
  nuevos estándares y su implementación siguen pendientes de aprobación.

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

Próxima acción: propietario revisa/aprueba UI-001 y decide alcance de UI-002
(o agrupación UI-002 + núcleo UI-004). Hasta entonces, **detenerse**.
No hacer commits, push, despliegues ni activar nuevos estilos automáticamente.
