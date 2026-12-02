# QENTE-UI-001 — Diagnóstico del panel administrativo

2026-12-02. **Diagnóstico y planificación exclusivamente documental.**
Git limpio al inicio. Sin cambios de HTML/CSS/JS, backend, BD, API, vitrina o Railway;
sin servidores, pruebas funcionales/visuales, E2E, suites, commits, push o despliegues.
Inspección estática: no certifica contraste renderizado, accesibilidad ni UX real.

Continuidad: [Estado](../ESTADO_PROYECTO.md).
Entregables: [Diseño](DISENO_VISUAL.md) y [Plan](PLAN_IMPLEMENTACION.md).

## 1. Referencias y aprobación

Se consultaron `AGENTS.md`, `docs/AGENTS.md`, estado, QENTE-006 y su FIX-01,
QENTE-006-A, QENTE-003-A, 005-A/005-C y 004-B/004-C (apartados pertinentes de UI).
Los informes antiguos describen etapas anteriores, no el estado funcional actual.

La solicitud UI-001 identifica **QENTE-006-A como referencia visual y dinámica
aprobada por el propietario**. Se registra esa confirmación posterior a su informe,
que decía pendiente. No implica aprobación de este nuevo sistema de componentes,
aceptación funcional integral de 006/FIX-01, certificación de accesibilidad o despliegue.
Identidad/semántica se conservan; extracción, tamaños recomendados, skeletons y
arquitectura propuestos requieren aprobación y autorización de implementación.

## 2. Mapa real de archivos y dependencias

`public/admin.html` carga fuentes Google (Inter 400/500/600/700, Playfair Display
600/700 y sus variantes declaradas), después CSS en este orden:

| Archivo | Responsabilidad y dependencia |
|---|---|
| `public/css/styles.css` | `:root`, reset, tipografía, `.btn`, `.campo`, `.tabla`, toast, loader/spinner, reduced-motion; compartido con vitrina |
| `public/css/menu.css` | Menú/carrito/checkout **y** legado administrativo: `.modal-overlay`, `.modal`, `.panel`, `.stat`, `.badge`, `.icono-btn` |
| `public/css/admin.css` | Login, topbar/sidebar, navegación, contenido, iconos y placeholders; override del legado |
| `public/css/inventario.css` | Componentes `.inventario-*` usados también por Productos, categorías, Presentaciones y Recetas; no exclusivo de Inventario pese a su comentario inicial |
| `public/css/productos.css` | Extensiones comerciales: miniaturas, tabla de 960px, páginas numéricas, modal y categorías |
| `public/css/recetas.css` | Referencia semántica 006-A, limitada a `#modulo-recetas`/`#receta-modal`; sobreescribe estilos anteriores |

No hay bundler ni framework. La cascada y los selectores son dependencias reales.
Los sufijos `?v=...` de CSS/importaciones ES invalidan caché; adoptar componentes
requiere revisar la cadena de carga, no solo el archivo nuevo.

| JavaScript/HTML | Función actual |
|---|---|
| `public/js/admin.js` | Sesión, navegación de diez módulos, Productos, dashboard/pedidos/mensajes y modal comercial heredado |
| `public/js/api.js` | HTTP y errores compartidos; no es componente visual ni debe mezclarse con su extracción |
| `public/js/util.js` | `toast`, formatos, escape y utilidades públicas; sus cambios pueden afectar vitrina |
| `public/js/categorias.js` | Un gestor real compartido por catálogos comercial/inventario, con ámbitos separados |
| `public/js/presentaciones.js` | Formulario/lista dentro de Productos; eventos para actualizar precio/listado |
| `public/js/inventario.js` | Tabla, indicadores/alertas, búsqueda/filtros, alta/edición y estado de artículos |
| `public/js/movimientos.js` | Mermas/ajustes, estimación orientativa e historial operativo |
| `public/js/recetas.js` | Listado/modal compartido preparado/directo, estados, borradores, cálculo y paginación visual |
| `public/admin.html` | Shell, símbolos SVG, tablas/formularios, templates de inventario y dialogs/overlay |

No se inspeccionó exhaustivamente backend ni se abrió BD: no es necesario para
proponer la capa de presentación.

## 3. Inventario de componentes

**R** reutilizable ahora como patrón/implementación existente; **M** necesita
normalización/adaptación; **N** no existe como componente compartido.

| Familia | Hallazgo | Estado |
|---|---|---|
| Tokens | Paleta, fuentes, radios, sombras y transición centralizados en `styles.css` | R; M para escala de espaciado/tipografía administrativa |
| Encabezados | Shell `h1` + encabezado de módulo; Recetas añade superficie crema y acción principal | R patrón Recetas; M para evitar jerarquías inconsistentes |
| Indicadores | `.stat` del dashboard, `.inventario-stat`, overrides semánticos de Recetas | R estructuras; M consolidación optativa |
| Botones | `.btn` pill con sombras, `.inventario-primary/secondary` rectangulares, `.icono-btn` y reglas por IDs | M; no sustituir globalmente |
| Tablas | `.tabla` café/blanco y `.inventario-table` crema/gris; Recetas añade hover/jerarquía | M; conservar anchos/columnas propios |
| Estados | `.badge` de legado, `.inventario-status`, `.receta-badge`; mapas JS específicos | R textos/semántica; M representación común sin mezclar estados de negocio |
| Formularios | `.campo`, `.form-grilla`, `required/min/max/step`, `reportValidity`, errores backend | R; M asociaciones accesibles/espaciado/estado ocupado |
| Categorías | Un gestor para ambos ámbitos; modal, tabla y formulario realmente compartidos | R, no crear una segunda implementación |
| Modales | Overlay comercial frente a `<dialog>` en Inventario, categorías, movimientos, historial y Recetas | M convivencia/accesibilidad; N controlador visual común |
| Confirmación | `window.confirm`, no componente de confirmación personalizado | R nativo; componente propio solo si se aprueba |
| Cancelación con cambios | FIX-01 compara composición completa, limpia editor e invalida respuestas; no estándar general | R patrón; M antes de extraer (dato específico del módulo) |
| Paginación | 10 por página principal; Productos con números, Inventario/Recetas anterior/siguiente; Recetas interno 5 + selector | R comportamientos; N renderizador/patrón común desacoplado |
| Filtros | Debounce 300ms, reinicio a página 1; Limpiar en Productos/Recetas; Inventario despliega filtros sin Limpiar equivalente | M consistencia sin imponer autosubmit a todo |
| Cargas | Texto «Cargando…», números «—», tablas vaciadas, loader/spinner | R; N skeletons estructurales |
| Notificaciones | Singleton `toast` y alertas de stock persistentes separadas | R lógica; M presentación/semántica de cuatro severidades |
| Imágenes | Miniatura comercial 48×48, lazy/async, fallback; sin imágenes nuevas de Inventario | R, no convertir fallback en carga infinita |
| Iconos | Sprite SVG en HTML + `.admin-icon`; Recetas usa además ✓/◷/!/— y flechas | R; M consistencia de símbolos/tamaños accesibles |
| Plantillas | HTML y renderizadores por módulo, sin catálogo formal de plantillas reutilizables | N documentación/ejemplos de composición |

## 4. Dinámica y estados existentes

- Navegación muestra/oculta secciones, sin recarga completa. `CustomEvent`
  actualiza relaciones entre categorías/presentaciones/composición e inventario.
  Reutilizar estos eventos; no sustituir por recarga global ni un bus adicional.
- Productos, Inventario, Presentaciones y Recetas usan contadores de versión y/o
  `AbortController`. Recetas invalida cálculos, búsqueda y editor al cerrar.
  No todos los requests auxiliares están abortados; cancelar visualmente una
  operación no implica que una escritura haya sido cancelada en servidor.
- Recetas conserva todos los ingredientes, aunque muestre 5, y calcula con el
  backend. Cambios de cantidad/unidad/artículo solicitan cálculo inmediato.
  No hay que convertir esta frecuencia de red en obligación universal.
- `tipo` en Recetas filtra en cliente reuniendo páginas existentes; los lotes de
  artículos de 10 se dividen visualmente en dos de 5. No extrapolar esta solución
  específica a todos los módulos ni cambiar API para normalizar la UI.
- FIX-01 conserva filtros/búsqueda/página al cancelar. Su confirmación de cambios
  es para cierre del editor; **no** garantiza protección de borrador ante todo
  cambio de producto/presentación o navegación general.
- Bloqueos `guardando/ocupado`, `disabled`, `fieldset` y `try/finally` previenen
  envíos repetidos en distintos gestores. «Guardando…» y `aria-busy` no se aplican
  uniformemente (sí en login/categorías/Presentaciones/Inventario; Recetas usa
  sobre todo bloqueo de controles). No hay política única de reintentos UI.
- Carga, error y vacío tienen mensajes separados en varios gestores; no todos
  distinguen «sin registros» de «sin coincidencias». Un error no debe ser cero
  existencias, cero resultados ni una configuración válida ficticia.
- Skeletons no encontrados. Recetas no contiene un sistema nuevo de animaciones:
  utiliza estados/selecciones y la infraestructura CSS existente.

## 5. Notificaciones: preservar la lógica adecuada

Evidencia: `public/js/util.js:23-42`, `public/css/styles.css:622-661,706-734`.

- Una sola `.toast`, creada en `body`, `role="status"`; texto mediante `textContent`.
- Cada llamada reemplaza contenido/clase y reinicia temporizador **3600ms**.
  No hay cola ni acumulación de nodos; tampoco deduplicación explícita de mensajes.
- Tipos con estilo propio: `exito`/`error`; `info` predeterminado usa café oscuro;
  advertencia no tiene variante diferenciada. No hay icono ni cierre manual.
- Abajo/derecha a 26px, máximo 400px; móvil (≤620px) márgenes 18px.
  CSS también contiene posiciones para carrito/checkout públicos.
- `pointer-events:none`: no tapa clics. Sombras grandes y entrada con rebote
  320ms pueden suavizarse en el panel sin cambiar temporizador/reemplazo.
- Un toast en `body` puede quedar detrás de la capa superior de `<dialog>`;
  `z-index:999` no resuelve esa jerarquía. Riesgo inferido, no reproducido aquí.
  Evaluar mensajes dentro del dialog para errores, no sustituir su feedback por toast.
- Alertas de Inventario: lista de stock bajo/sin stock, persistente y basada en
  datos del negocio. El icono superior de notificaciones sigue neutral/no disponible;
  no hay un centro de alertas implementado que deba simularse.

Recomendación: mantener firma, singleton y duración. Cuatro severidades visuales,
iconos y contraste administrativos; cierre manual es **opción por aprobar**, no
pretexto para rediseñar cola/lógica. Un botón requeriría habilitar eventos solo
en ese control sin volver el toast completo un obstáculo.

## 6. Riesgos principales y accesibilidad

1. **Cascada acoplada:** `.inventario` da base a otros módulos; Recetas aún tiene
   reglas específicas en `inventario.css`, luego overrides por ID en `recetas.css`.
   Borrar selectores o mover el archivo rompe más que el aspecto de Recetas.
2. **Especificidad:** `:is(#modulo-recetas,#receta-modal)` tiene peso de ID.
   Cambiarlo por una clase compartida altera precedencias; copiarlo como global
   conserva deuda y puede cambiar botones/tablas de módulos no intervenidos.
3. **Identidad fragmentada:** `--cafe:#6f4e37` frente a acento inventario/login
   `#753c3c`, superficies semánticas hardcoded frente a mezclas de Recetas.
4. **Legibilidad:** ayudas de 0.65rem (10.4px con raíz 16), estados de 0.7rem,
   encabezados de tabla de 0.73rem; en trabajo repetitivo conviene elevar mínimos.
   Inter se solicita en 400/500/600/700, pero Recetas declara 550/650: no asumir
   que esos pesos intermedios se descargan como fuente variable.
5. **Accesibilidad parcial:** focus global y reducido-movimiento ya existen;
   mensajes `role=alert`, `aria-live`, nombres de iconos, `aria-current/pressed`
   aparecen en distintos puntos. Asociaciones `aria-describedby/invalid` y
   `aria-busy` no son uniformes. Revisar especialmente campos dinámicos y tablas
   sin `scope`/caption explícitos, sin declarar inválidas todas las tablas por ello.
6. **Dos clases de modal:** el overlay de Productos no aporta por sí solo
   semántica/foco/Escape nativos de dialog; el JS inspeccionado no implementa
   contención de foco general. Recetas puede abrirse encima del overlay comercial:
   revisar retorno de foco y scroll al cerrar, no migrarlos todos a la vez.
7. **Contraste no certificado:** medir pares finales, no solo el token. Vigilar
   texto blanco sobre ámbar, bordes `--linea`, grises claros y mezclas transparentes;
   focus `.campo` elimina outline y usa sombra/borde, mientras Recetas añade outline.
8. **Adaptación existente, no validada aquí:** tablas con scroll horizontal
   (480/570/650/960px mínimos), modales altos y resumen sticky pueden producir
   desplazamientos anidados o foco fuera de vista en móvil/zoom.
9. **Duplicación funcional local:** helpers de error, render de páginas, bloqueo,
   limpieza y formatos se repiten; no todos tienen la misma semántica. No fusionar
   precios comerciales de dos decimales con costos fraccionarios/unknown.
10. **Alcance público:** `styles.css`, `menu.css` y `util.js` también sirven la vitrina;
    no limpiar legado ni cambiar globales como consecuencia automática de este plan.

## 7. Recomendación

Adoptar tokens existentes y un namespace administrativo **optativo** por módulo/
dialog; clases nuevas de componentes sin IDs y adaptadores temporales al legado.
Extraer solo patrones con consumidores reales, manteniendo reglas, estados de
dominio y modelos de borrador en su módulo. No construir framework interno.
Orden/dependencias y posibles agrupaciones: [PLAN_IMPLEMENTACION](PLAN_IMPLEMENTACION.md).

Solo se crean estos tres documentos y se actualizan `docs/ESTADO_PROYECTO.md` y
`docs/AGENTS.md`. Comprobación documental de rutas/diff; no se ejecutó frontend.
**Detenerse: revisión y aprobación del diagnóstico/estándares antes de UI-002.**
