# QENTE-UI-003 — Infraestructura dinámica administrativa

2026-12-02. **Implementado localmente, pendiente de validación manual y aceptación.**
Última intervención transversal antes de retomar funcionalidad. UI-005/006/007
**aplazadas hasta completar las funcionalidades principales**; siguiente etapa:
desarrollo funcional de **Proveedores**, con autorización separada, no iniciado aquí.

Se conservaron los cambios locales previos de UI-002/núcleo UI-004 encontrados
sin commit al inicio. No se repitió diagnóstico ni se reconstruyó la base.
Sin backend/BD/API/reglas/cálculos/stock/autenticación/Railway, dependencias,
commits, push ni despliegues. No se ejecutó servidor ni pruebas funcionales/
visuales/UI/E2E/suites.

## Componentes y utilidades disponibles

Base ampliada: `public/css/admin-componentes.css`; mismas variables y `.q-ui`.
Utilidad ES nativa: `public/js/ui/feedback.js?v=qente-ui-003`, sin HTTP o negocio.

| Componente | Clases / contrato |
|---|---|
| Skeleton | `crearSkeleton(tipo,{filas,columnas})`: `indicador`, `tabla`, `listado`, `formulario`, `catalogo` y `valor`; `.q-skeleton--VARIANTE`, piezas/líneas/icono/imagen |
| Ciclo de carga | `iniciarCarga(elemento,{tipo,filas,columnas,mensaje})` devuelve `finalizar()`; reserva altura previa, `aria-busy/label`, elimina placeholder y restaura atributos/altura |
| Mensajes de contenido | `crearEstado(tipo,{titulo,mensaje,accion,textoAccion,anunciar})`; devuelve nodo con `.q-mensaje`, icono/título/texto y acción opcional |
| Operación ocupada | `ocuparBoton(boton,texto)` devuelve `restaurar()`; conserva nodos, medidas mínimas, disabled/ARIA previos; `.q-actividad` e indicación textual |
| Contenido disponible | `.q-contenido[data-q-estado="disponible"]`, aparición breve; el consumidor cambia el atributo con datos reales |
| Tarjeta interactiva | `.q-interactivo`, hover y selección con `aria-selected/pressed`; no asignar a métricas que no sean interactivas |
| Etiquetas/botones | Transiciones de color/borde/fondo140ms, sin `transition:all` ni rebotes |
| Expansión | `.q-expansion` + `data-expandido="true"` y `.q-expansion__contenido`, 180ms; ARIA/inert/eventos son responsabilidad del consumidor |
| Modal | `.q-ui.q-modal--animado`, mejora CSS progresiva de dialog nativo, 180ms; apertura/cierre JS/foco/guardado existentes sin cambios |
| Toast administrativo | `.q-toast`, `__icono`, tono semántico; presentador exclusivo de admin, mantiene `.toast` singleton existente |

Estados de `crearEstado`: `cargando`, `guardando`, `procesando`, `completado`,
`error`, `vacio`, `sin-coincidencias`, `conexion`, `validacion`, `pendiente`,
`disponible`. Los estados no se deducen de datos de negocio; textos/acciones son
explícitos. `anunciar:false` evita duplicar alertas cuando ya hay error inline.

### Ciclos de vida y límites

- Skeleton solo entre inicio y finalización/cancelación de una lectura real.
  Ningún temporizador mínimo ni demora artificial. Piezas sin números/nombres
  ficticios y `aria-hidden`. `filas/columnas` representan geometría (máximo10),
  **no** límite de registros o ingredientes.
- El consumidor debe llamar a la limpieza en `finally` y al cancelar. Tokens por
  bloque impiden que una limpieza antigua borre una carga nueva; no se restauran
  resultados de filtros obsoletos. Un skeleton no es un spinner eterno de imagen:
  si falla una imagen, usar fallback del módulo.
- Ocupación restaura estado y conserva el contenido original del botón. Mantener
  etiqueta breve que quepa; el gestor sigue bloqueando por `ocupado/guardando`.
  `disabled` y texto previenen repetición interactiva; la guarda existente previene
  llamadas repetidas programáticas. No se interceptan todos los submits del panel.
- No se reintentan escrituras, alteran claves/idempotencia o recalculan importes.
  Acciones de Reintentar integradas aquí son solo lecturas existentes.
- Skeletons respiran discretamente durante carga; indicador gira solo mientras
  la operación está ocupada. Reduced-motion: variantes estáticas, sin giro/fade/
  desplazamientos innecesarios. No se espera `animationend` para liberar controles.
- Dialog usa `@starting-style` y transiciones discretas de display/overlay donde
  se soportan; en otros navegadores puede cerrar inmediatamente. `close()` y su
  semántica siguen siendo inmediatos; el dialog cerrado no intercepta clics.
  No se creó controlador genérico ni se migró el modal comercial.
- Expansión puramente visual no impide por sí sola foco en contenido colapsado;
  el futuro consumidor debe gestionar `inert` y `aria-expanded/hidden`.

## Toast: compatibilidad y top layer

`toast(mensaje,tipo='info')` conserva consulta de una única `.toast`, sustitución
del mensaje y temporizador de **3600ms**, sin colas ni cierre manual.

`util.js` añade una extensión opcional `configurarPresentacionToast(presentador)`.
Sin registro, su presentación pública sigue igual. Solo `admin.js` registra
`iniciarToastAdmin()` desde `ui/toast-admin.js`.

Con panel administrativo visible, presenta éxito verde, error rojo, advertencia
ámbar e información azul, todos con icono/título/texto, superficie/borde semánticos,
sombra pequeña y fade/desplazamiento8px de180ms. Tipos desconocidos se presentan
como información. El login mantiene presentación anterior.

Un observer exclusivo de atributos `open` registra el orden de dialogs; la misma
instancia toast se mueve al último **modal** abierto (no al modeless) y vuelve al
modal anterior/body al cerrarse. Se atienden cambios pendientes antes de situarlo,
sin `showModal()` adicional, clones o nuevos temporizadores. No se cambia la
presentación/ubicación pública. `pointer-events:none` evita tapar acciones.
El presentador conserva `role=status`, añade atomicidad; los errores importantes
siguen inline. Un fallo del presentador vuelve a la presentación básica sin
convertir una operación completada en error.

Límites pendientes de revisión manual: anuncios al reubicar la región viva,
visibilidad con varios dialogs, scroll/viewport móvil y compatibilidad de top
layer/transiciones. No se simularon estos recorridos con navegador.
La campana superior y las alertas de stock persistentes siguen independientes;
no se implementa centro de notificaciones ni expiración de alertas de negocio.

### Versionado necesario

Todos los consumidores administrativos y el presentador importan la misma
`util.js?v=qente-ui-003`: evita mezclar módulos ES cacheados y dos estados del
presentador. En Inventario, movimientos, categorías y Presentaciones solo cambian
esas versiones/importaciones y sus enlaces de carga, **no sus operaciones**.
La vitrina sigue con sus importaciones y aspecto previos, sin registro del hook.
Base CSS y entrada admin versionadas UI-003; orden de estilos UI-002 conservado.

## Integración inicial real, no adaptación completa

- Recetas: tabla e indicadores durante consulta real; estados distintos de vacío,
  filtro sin coincidencias y error. Limpiar o Reintentar conserva las reglas
  actuales; Reintentar lectura no es reenvío de guardado.
- Formulario: skeleton **solo en la carga inicial** de datos/catálogos; aparece
  el formulario al tener esos datos, sin esperar al buscador secundario.
  Buscar artículos usa skeleton de listado; errores/vacío no quedan como carga.
- Guardar, activar/desactivar y copiar muestran Guardando/Procesando y restauran
  controles con `finally`, usando la guarda `ocupado` ya existente.
- Apertura/cierre de dialog con CSS optativo; `Cancelar`, X, Escape, huella de
  composición, borradores, filtros, página y guardados no se sustituyen.
- No se reemplaza el formulario durante recálculo o cambios de ingredientes.
  Se mantienen cálculo backend íntegro, conversiones, unknown y paginación10/5.
- Indicador, catálogo con imágenes y mensajes restantes tienen infraestructura
  disponible, pero no se adaptó Productos/Inventario ni se creó showcase.

## Ejemplos para módulos nuevos

```js
import { iniciarCarga, crearEstado, ocuparBoton } from './ui/feedback.js?v=qente-ui-003';
// Dentro de la lectura existente; conservar su control de versiones/AbortController:
const finalizar = iniciarCarga(contenedor, { tipo: 'catalogo', filas: 3 });
try {
  // Consultar y renderizar datos reales usando el contrato del módulo.
} finally { finalizar(); } // También invocar al cancelar/iniciar otra búsqueda.

// En el handler existente, después de comprobar su guarda de procesamiento:
const restaurar = ocuparBoton(botonGuardar, 'Guardando…');
try {
  // Operación existente, sin reintentos automáticos.
} finally { restaurar(); }

contenedor.replaceChildren(crearEstado('pendiente', {
  mensaje: 'Esta funcionalidad todavía no está implementada.',
}));
```

Los comentarios no son operaciones de ejemplo exitosas ni API nuevas. Renderizar
datos antes de `finalizar()`; si no se renderiza nada, la limpieza elimina la carga
sin inventar resultados. Conservar consultas y borradores en el gestor de negocio.

## Archivos y comprobaciones

Nuevos: `public/js/ui/feedback.js`, `public/js/ui/toast-admin.js`, este informe.
Modificados: `public/css/admin-componentes.css`, `public/admin.html`,
`public/js/admin.js`, `recetas.js`, `util.js`; importaciones/versiones únicamente
en `inventario.js`, `movimientos.js`, `categorias.js`, `presentaciones.js`.
Documentación: diseño, plan, estado y guía de agentes.
Cambios previos de UI-002/núcleo UI-004 conservados sin descartarlos.

Solo sintaxis JS y comprobación estática de referencias/importaciones, clases/
delimitadores CSS, IDs/orden de estilos, consumidores y `git diff --check`.
La revisión CSS léxica no es un parser completo ni prueba de contraste renderizado.
No pruebas funcionales, visuales, UI, E2E, suites, servidor o base.

Pendiente manual: cargas rápidas/lentas/fallidas y canceladas, búsquedas consecutivas,
mensajes de contenido, Guardar/Procesar/restaurar tras error, doble clic, borrador/
cancelación, toast de cuatro tipos y sustitución/3600ms con dialogs anidados,
login/vitrina sin cambios, móvil/zoom y reduced-motion. Revisar que el editor no
se vacía al recalcular y que no quedan skeletons al finalizar.

**Detenerse para validación del propietario.** UI-005/006/007 aplazadas; homogeneización
final después de funcionalidades principales. Próximo desarrollo: Proveedores,
solo al recibir su alcance/autorización.
