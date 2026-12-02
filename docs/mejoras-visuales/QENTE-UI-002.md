# QENTE-UI-002 — Componentes visuales compartidos

2026-12-02. UI-001 aprobado por el propietario; autorizado UI-002 junto al núcleo
visual de UI-004. **Implementado localmente, pendiente de validación manual y
aceptación de esta entrega.** Sin commits, push ni despliegues.

## Base implementada

`public/css/admin-componentes.css`, cargado **solo** en `public/admin.html`:
`styles → menu → admin → inventario → admin-componentes → productos → recetas`.
Base después de las dependencias heredadas y antes de las extensiones de módulo.
Nueva URL `?v=qente-ui-002`; `recetas.css` versionado igual por su extracción acotada.
No se cambiaron JS/importaciones, login, vitrina, backend, BD ni contratos.

Opt-in `.q-ui` en un contenedor del bloque o en el propio componente raíz cuando
está soportado. No está en body ni en todo el módulo Recetas. Todas las reglas
nuevas se limitan a `.q-ui`; sin IDs, `!important`, animaciones, controladores o
dependencias. Los componentes no deducen actividad, stock, costos ni autorizaciones.

### Aliases y escalas

- `--q-principal`, `--q-principal-hover`, `--q-cafe-claro`, `--q-secundario`:
  variables café existentes (principal, oscuro, claro, cristal).
- `--q-superficie`, `--q-fondo`, `--q-fondo-acento`, `--q-texto`,
  `--q-texto-secundario`, `--q-borde`: blanco/crema/crema-humo/negro/gris/línea.
- `--q-exito`, `--q-advertencia`, `--q-error`, `--q-info`, `--q-neutral`:
  semánticos existentes; `--q-tono` selecciona el acento del componente.
- `--q-fuente` / `--q-fuente-titulo`: Inter / Playfair existentes.
- `--q-espacio-1..9`: 4/8/12/16/20/24/32/40/48px.
- `--q-radio-sm` / `--q-radio`: aliases de 8/14px; `--q-sombra`: sombra-sm.
- `--q-texto-xs/sm/base`: .75/.875/1rem; `--q-titulo-seccion`: 1.125rem;
  `--q-valor`: 2rem. Pesos cargados 400/500/600/700; cifras tabulares.

Colores por aliases, no nueva paleta HEX. Las mezclas semánticas conservan el
patrón de Recetas; existen fondos/colores de respaldo antes de `color-mix`.
Bordes de controles y botones usan texto secundario/café claro para diferenciarlos
de superficies; no se certifica contraste renderizado mediante revisión estática.

## Clases disponibles

Todas dentro de un opt-in `.q-ui`, salvo las raíces combinadas indicadas:

| Familia | Clases |
|---|---|
| Encabezado | `.q-encabezado`, `__identidad`, `__titulo`, `__descripcion`; raíz `.q-ui.q-encabezado` soportada |
| Panel | `.q-panel`, `--elevado`, `__titulo`; sin sombra por defecto |
| Indicadores | `.q-indicadores`, `--cuatro`; raíces combinadas soportadas; `.q-indicador`, `__icono`, `__etiqueta`, `__valor`, `__ayuda` |
| Botón | `.q-btn` secundario por defecto; `--principal`, `--informativo`, `--destructivo`, `--reactivar`, `--icono`, `--compacto` |
| Estado | `.q-estado` + modificador de tono; texto e icono aportados explícitamente por el consumidor |
| Tonos | `.q-tono--exito/info/advertencia/error/neutral`, también sobre raíz `.q-ui`; café por defecto |
| Tabla | `.q-tabla-contenedor`, `.q-tabla`, `.q-fila--inactiva`, `.q-importe`, `.q-tabla__vacio` |
| Imagen | `.q-miniatura` 48×48, `object-fit:cover`; carga/fallback a cargo del módulo |
| Formulario | `.q-formulario`, `.q-grupo`, `.q-campo`, `.q-etiqueta`, `.q-control`, `.q-campo__ayuda`, `.q-campo__error`, `.q-formulario__acciones` |
| Modal visual | `.q-modal`, `__encabezado`, `__titulo`, `__contenido`, `__pie`, `.q-cierre`; raíz `.q-ui.q-modal` soportada |
| Filtros/páginas | `.q-filtros`, `.q-paginacion`, `.q-paginacion__paginas`, `.q-contador`; `.q-btn[aria-current="page"]` para página activa |
| Auxiliares | `.q-icono` SVG20px/stroke1.7, `.q-cifras`, `.q-ayuda`, `.q-acciones`, `.q-detalle` para `dl` |

`__nombre` y `--variante` en la tabla son sufijos completos de su familia, no
clases independientes. Ejemplo: `q-indicador__valor`, `q-btn--principal`.

### Estados y responsabilidades

- Hover/active/focus/disabled con estados estáticos, sin nuevas transiciones.
  Focus 3px info/offset3; controles frecuentes44px, compactos36px (usar con criterio).
- Procesamiento: `aria-busy="true"` + texto «Guardando…» y `disabled` **del gestor**.
  CSS solo representa; no evita envíos por sí mismo.
- `aria-disabled` también tiene aspecto deshabilitado; para operaciones preferir
  `<button disabled>`. Un enlace con ARIA no queda bloqueado por CSS.
- `readonly`, `disabled` y `aria-invalid="true"` tienen presentación diferenciada.
  Mensajes/ayudas se asocian con `aria-describedby`, errores dinámicos con ARIA;
  el componente no valida ni transforma datos.
- Modal: solo estilos y backdrop; no se llama `showModal`, no se gestiona foco/
  confirmación/limpieza ni se alteran aperturas/guardados existentes.
- Tabla: scroll horizontal, mínimo640px, sin ocultar columnas. El consumidor puede
  acotar su ancho según contexto. Inactivo conserva legibilidad y texto de estado.
- Paginación: solo apariencia. No se cambia 10 principal/5 interna contextual,
  filtros, resultados, borradores o cálculos existentes.

## Ejemplos mínimos

```html
<section class="q-ui" aria-label="Acciones del formulario">
  <div class="q-formulario__acciones">
    <button class="q-btn" type="button">Cancelar</button>
    <button class="q-btn q-btn--principal" type="submit" form="formulario-del-modulo">Guardar</button>
  </div>
  <span class="q-estado q-tono--advertencia"><span aria-hidden="true">◷</span>Pendiente</span>
</section>
```

El ejemplo es estructural: el formulario y los handlers deben existir en el
consumidor; no es una operación ejecutable añadida al panel.

```html
<div class="q-ui">
  <button class="q-btn q-btn--destructivo" type="button">Desactivar</button>
  <button class="q-btn q-btn--reactivar" type="button">Reactivar</button>
  <button class="q-btn q-btn--principal" type="button" disabled aria-busy="true">Guardando…</button>
  <button class="q-btn q-btn--icono" type="button" aria-label="Editar registro">
    <svg class="q-icono" aria-hidden="true"><use href="#icon-productos"></use></svg>
  </button>
</div>
```

Plantillas de ocho tipos: [QENTE-UI-004](QENTE-UI-004.md).

## Consumidor real y dependencias verificadas

Únicamente encabezado y cuatro indicadores de Recetas. El botón conserva
`recetas-crear`; valores conservan `recetas-productos`, `recetas-configuradas`,
`recetas-pendientes`, `recetas-directas`. El JS los accede por ID/textContent;
no depende de las clases retiradas de esos dos bloques. Sin nuevos eventos.

Se sustituyeron solo sus clases visuales y se retiraron de `recetas.css` las reglas
duplicadas correspondientes (incluido padding móvil del antiguo encabezado).
Se mantienen fondos suaves, iconos, colores semánticos, título, textos, valores
2rem y estructura cuatro/dos/una tarjeta. Ajustes de escala: etiquetas .875rem,
ayuda .75rem, gap16px, radios8/14 y botón44px/600; validación visual pendiente.

`#modulo-recetas` sigue `.inventario`; tabla, filtros, editor, badges y lógica
continúan heredados. Se mantienen `inventario.css`, `productos.css`, `recetas.css`,
fuentes y sprite SVG. No se globalizó CSS por ID ni se adaptaron otros bloques.

## Comprobaciones / archivos / límites

Archivos: nuevo CSS; `public/admin.html`; extracción local de
`public/css/recetas.css`; documentación UI-002/UI-004, diseño, plan, estado y guía.
Solo comprobaciones estáticas: estructura/sintaxis léxica de CSS/HTML, referencias
de clases/variables/archivos, conservación de IDs, ausencia de cambios JS/eventos,
orden de carga, opt-in restringido y `git diff --check`.
No se ejecutaron pruebas funcionales/visuales/UI/E2E/suites ni servidor/base.
La revisión léxica no sustituye un parser CSS completo ni validación renderizada.

Pendiente manual: aspecto del encabezado/indicadores frente a 006-A, datos reales,
botón de configuración, teclado/focus, ancho320/768/1366, zoom y legibilidad;
verificar ausencia de cambios fuera del bloque y en login/vitrina.
Componentes sin consumidor real todavía (tablas/formularios/modales/paginación y
variantes de botones) están implementados en CSS y documentados, **no adaptados ni
validados visualmente en módulos**.

No hay skeletons, animaciones nuevas, cambios de toast, JS genérico ni migración
de modales. UI-004 es solo núcleo visual/documental; UI-003/005/006/007 y el resto
de UI-004 no se ejecutan automáticamente. Detenerse y esperar validación del propietario.
