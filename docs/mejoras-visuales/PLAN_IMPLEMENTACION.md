# QENTE — Plan de la línea Mejoras visuales

## Actualización funcional — plan maestro / QENTE-009-B

009-B local reutiliza POS y q-ui: Pedidos actuales predeterminado, botón POS en
encabezado, tres etapas, consultas/escrituras reales y feedback existente.
Sigue 009-C/D → 011-B/C → 012-B por autorización expresa; no es consolidación
dimensional global ni aceptación manual. UI-FINAL permanece excluido.

009-C/D locales añaden Caja real y comprobante/historial con componentes existentes,
sin CSS global nuevo. Validación manual pendiente, incluida impresión en visor PDF.
Próximo alcance funcional vigente: 011-B, después 011-C/012-B; ya autorizados.

**Cierre funcional local:** 011-B/C y 012-B ya integrados en esta ejecución;
modelos completos compartidos gráfico/tabla, exportaciones y Dashboard real.
Revisión visual/funcional manual pendiente. No implica consolidación dimensional
global ni aceptación de las entregas. Próximo: validación del propietario;
UI-FINAL permanece sin autorización.

## Continuidad vigente — 2026-12-03, PRE-CLEAN / QENTE-UI-AUD-001

[Auditoría estática y continuidad](QENTE-UI-AUD-001.md) terminadas, solo
documentación. FIX-02 no redujo toda la escala: conservación14px, algunos aumentos
y cifra de cobro reducida; comparación Git registrada. Preferencia manual80 %
transversal y propuesta UI-FINAL centralizada, **sin implementación/autorización**.
No consolidar por porcentajes automáticos ni afectar vitrina.

Git HEAD79e388d contiene009-FIX-02;010 está en su padre.011-A/012-A siguen locales
sin commit; conservar sus archivos. Publicación no comprobada. Próxima acción:
propietario revisa diagnóstico y autoriza alcance; mantener como prioridades las
funciones MVP pendientes y su validación. No ejecutar FINAL,011-B/011-C/012-B ni
`/clean` automáticamente. Recuperación mínima y archivos pendientes en el informe.

## Última implementación — QENTE-011-A + QENTE-012-A

[Reportes 011-A](QENTE-011-A.md) y [Dashboard 012-A](QENTE-012-A.md) implementados
localmente con base analítica compartida y lecturas GET existentes de alcance
explícito. Sin backend analítico, datos inventados ni exportaciones definitivas.
Comprobaciones estáticas básicas; validación manual y aceptación pendientes.
011-B abastecimiento, 011-C comercial y 012-B integración ejecutiva **no ejecutados**;
dependencias/fuentes registradas en los informes. Próxima acción: revisión manual.

## Antecedente — QENTE-009-FIX-02

[009-FIX-02](../implementaciones/QENTE-009-FIX-02.md) implementado localmente:
POS de tres etapas, escala compacta homogénea/mesa alineada, tabla de Pedidos
actuales y plantilla de comprobante no emitida. Configuración persistente de
complementos dentro de Recetas; previsión sin consumo. Ventas/pagos/finalización
persistentes aún pendientes, sin éxitos ficticios. Esperar revisión manual.

Futura consolidación: preferencia de escala/jerarquía registrada en DISENO_VISUAL;
no aplicar zoom global ni extender ajustes automáticamente a otros módulos.
Preservar QENTE-010 demostrativo y las validaciones previas aún pendientes.

## Antecedente — QENTE-010

[QENTE-010](../implementaciones/QENTE-010.md) implementado localmente:
Usuarios/roles y Configuración como frontend dinámico **demostrativo durante la
versión actual del MVP**. Reutilizan `.q-ui`, indicadores, tablas, formularios,
dialog, feedback, foco/semántica y movimiento reducido; CSS solo de disposición,
sin consolidación global. Estado por módulo en memoria, sin skeletons artificiales.

Esperar revisión manual. Backend, persistencia, cuentas/permisos efectivos y
configuración real serán futuras intervenciones autorizadas. Esta excepción
adelanta solo ambas demostraciones; no inicia Reportes/Dashboard ni acepta
Compras/Ventas o entregas visuales anteriores.

## Antecedente — Ventas 009-A-FIX-01

[QENTE-009-A-FIX-01](QENTE-009-A-FIX-01.md) autorizado e implementado localmente:
POS independiente casi completo con categorías verticales/catálogo/pedido,
presentaciones y cantidad antes de agregar, total/acciones accesibles; despacho
de tres estados y pago separado; Caja principal única e historial operativo
con filtros y tabla conservados. Revisión manual pendiente. No autoriza ventas
persistentes, stock, pagos, complementos, mermas vinculadas o sesiones de caja.

Decisiones aprobadas y propuestas diferenciadas en REGLAS_NEGOCIO §9.4.
Esperar revisión manual de esta corrección y aceptación integral de Compras;
el orden futuro siguiente se conserva, sin iniciar otras etapas automáticamente.

## Antecedente — comprobantes y planificación analítica

[UI-COMPROBANTES-01](QENTE-UI-COMPROBANTES-01.md) implementado localmente:
identificación de presencia/ausencia de archivos guardados, sin cambiar su lógica.
Validación manual de Compras favorable en los recorridos informados, pero
aceptación integral aún pendiente. UI-COSTOS-01 sigue pendiente de revisión.

Tras finalizar validación de Compras: **Ventas → Usuarios y roles → Reportes →
Configuración → Dashboard → Consolidación visual general**. Orden aprobado,
sin inicio automático; Dashboard último módulo funcional, consolidación posterior.

Plan visual futuro: pantallas operativas compactas; Reportes como convergencia
analítica y Dashboard ejecutivo, con alternancia gráfica/tabular exclusiva.
Detalles normativos en [DISENO_VISUAL](DISENO_VISUAL.md); responsabilidades y
lista analítica preliminar en [REGLAS_NEGOCIO §10](../REGLAS_NEGOCIO.md).
Futuro acceso «Historial de costos» de Inventario a Reportes, sin panel adicional.
No se implementan aquí módulos, historiales ni controles analíticos.

## Antecedente — QENTE-UI-008-A

**[QENTE-UI-008-A](QENTE-UI-008-A.md) implementado localmente; revisión manual
pendiente.** Compras incorpora exactamente Selección de artículos → Cantidades →
Confirmación en su formulario independiente: encabezado/acciones estables,
indicador horizontal, tablas compactas, cinco líneas por página y resumen lateral
contextual ~70/30 adaptable. No cambia reglas, servicios, CPP o persistencia;
aceptación de 008-B/C sigue suspendida por FIX-01.
Borrador solo en JavaScript; UI-008-B (SQLite) no iniciado.

**Consolidación general futura (solo plan):** evaluar para otros formularios
etapas para separar decisiones, densidad controlada, filas/tablas compactas,
acciones accesibles y resúmenes contextuales con unidades compatibles.
Reutilizar `.q-ui` y patrones existentes, con alcance/validación específicos.
No implementar esta adopción en otros módulos ni iniciar rediseño global
automáticamente. Ventas 009-A y entregas visuales anteriores permanecen
pendientes de revisión, sin aceptación o publicación implícita.

Próxima acción: revisión manual del propietario según el informe UI-008-A;
sin UI/E2E/suites generales automatizadas, commits, push o despliegues.

## Antecedente de continuidad — 2026-12-03, antes de `/clean`

**UI-005/006/007 implementadas; validación manual/aceptación pendientes. Mejoras
visuales no se declara cerrada ni aprobada.** Siguiente intervención planificada:
[QENTE-008 — Compras](../implementaciones/QENTE-008.md), esperando confirmación de alcance para
ejecutar, sin retomarla automáticamente. Esta decisión sustituye las notas
históricas siguientes que aplazaban Compras, no las validaciones pendientes.

Enfoque aprobado: **prototipo funcional de alta fidelidad**, prioridad en diseño
visual, UX y presentación comercial. Compras debe adoptar los componentes/
plantillas y feedback compartidos desde el inicio, sin reconstruir la base ni
alterar reglas/integridad por razones de diseño.
Proveedores permanece pausado: **minimapa y enlace superior a Google Maps** son
mejoras futuras documentadas en QENTE-007, no implementadas en este cierre.
No iniciar Ventas/Reportes ni tareas de publicación/infraestructura.

## Evolución e implementaciones de 2026-12-02

2026-12-02. **UI-001 aprobado; UI-002 + núcleo visual UI-004 autorizados e
implementados localmente, pendientes de validación manual de esta entrega.**
UI-003 implementado localmente como última intervención transversal; pendiente
de validación manual. No autoriza implementar otros alcances automáticamente.
Base: [UI-001](QENTE-UI-001.md), [Diseño visual](DISENO_VISUAL.md).
**Actualización UI-007:** Recetas autorizada e implementada localmente preservando
006-A/FIX-01; [informe/checklist](QENTE-UI-007.md). Detenerse para validación manual.
**Mejoras visuales no está cerrada ni aprobada**; UI-005/UI-006 siguen pendientes
de aceptación. No iniciar Ventas ni Reportes.
**Actualización UI-006:** adaptación integral de Inventario autorizada expresamente
e implementada localmente; [informe/checklist](QENTE-UI-006.md). Esperar validación
manual. UI-007 quedó implementada posteriormente; no iniciar Ventas ni Reportes.
**Actualización UI-005:** alcance explícito autorizado e implementado localmente:
Productos, presentaciones y categorías comerciales. Pendiente validación manual
y aceptación; detenerse. [Informe y checklist](QENTE-UI-005.md).
**Antecedente al cierre de QENTE-007:** UI-005 fue la siguiente intervención
planificada y quedó implementada localmente; su aceptación sigue pendiente.
Proveedores funcional permanece pausado; no iniciar Ventas ni Reportes.
Todas las implementaciones futuras requieren autorización explícita y validación
manual por el propietario con asistencia de ChatGPT. Sin publicación automática.

## 1. Orden, alcance y dependencias

| Intervención | Alcance acotado propuesto | Depende de | Validación manual de salida |
|---|---|---|---|
| UI-001 | Diagnóstico y estándares. **Aprobado por el propietario al autorizar UI-002** | 006-A/FIX-01 como referencia | Aprobación registrada, no implica certificación visual/técnica |
| UI-002 | **Base CSS implementada**, opt-in solo en encabezado/indicadores Recetas; [informe](QENTE-UI-002.md) | UI-001 aprobado | Pendiente: apariencia, contraste/teclado/densidad; módulos sin opt-in y vitrina intactos |
| UI-003 | **Infraestructura implementada**, integración mínima Recetas y toast administrativo; [informe](QENTE-UI-003.md) | Base UI-002/núcleo UI-004 | Pendiente: carga/cancelación/error, reduced-motion, feedback, toast móvil/dialog y default3600ms |
| UI-004 | **Núcleo visual/documental implementado**: ocho estructuras HTML sobre CSS UI-002; [informe](QENTE-UI-004.md). Sin utilidades JS ni adopción integral | UI-002; UI-003 para futuras cargas | Validar uso en cada adopción futura; no declarar UI-004 completo |
| UI-005 | **Autorizada e implementada localmente:** Productos, editor por secciones, Presentaciones (cinco) y categorías comerciales (diez); overlay conservado | UI-002/003/núcleo UI-004 y Recetas/006-A | Pendiente validación manual: ancho/foco/móvil, cargas, filtros/páginas10, borradores, precios/predeterminada, composición y aislamiento de categorías |
| UI-006 | **Autorizada e implementada localmente:** Inventario, categorías, mermas/ajustes y Kardex | UI-002/003/núcleo UI-004 y referencias Recetas/Productos | Pendiente validación manual; cálculos/reglas intactos, equivalencia/saldo previo a confirmación pendientes sin API de vista previa |
| UI-007 | **Autorizada e implementada localmente:** consolidación de Recetas con componentes compartidos, preservando 006-A | UI-002/003/núcleo UI-004 y autorización específica | Pendiente validación manual: 10/5/5, borrador/copia/cálculos/cancelación, directo, foco, sticky/móvil, acceso desde Productos |

Orden vigente: **UI-005 → UI-006 → UI-007 (autorizaciones sucesivas)
→ validación manual**. No declarar cierre ni reordenar
otras funcionalidades automáticamente. Las validaciones anteriores de UI-002/003/
núcleo UI-004 y QENTE-007/FIX-01/FIX-02/complemento siguen pendientes donde no
consta aceptación expresa; no confundir la siguiente prioridad con su aprobación.
Nuevos módulos deben adoptar estándares, plantillas y dinámica desde su creación;
no acumular componentes duplicados para corregirlos al final.
No reanudar Proveedores, Compras o Ventas ni iniciar adaptaciones en este cierre.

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

La línea Mejoras visuales **no está cerrada ni aprobada**. UI-005, UI-006, UI-007
y QENTE-UI-008-A están implementadas localmente y pendientes de validación manual;
solo tuvieron comprobaciones estáticas. Compras integral (008-B/C, FIX-01 y
UI-008-A) sigue en revisión manual. Ventas persistente no está autorizada.
Proveedores funcional permanece pausado. El estado vigente, las fechas y las
evidencias están en [ESTADO_PROYECTO.md](../ESTADO_PROYECTO.md).
No hacer commits, push, despliegues ni activar nuevos estilos automáticamente.
