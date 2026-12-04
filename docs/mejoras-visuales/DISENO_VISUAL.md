# QENTE — Diseño visual administrativo

Base extraída al 2026-12-02. Evidencia: [diagnóstico UI-001](QENTE-UI-001.md).
**E = existente; R = referencia confirmada por el propietario en UI-001;
P = propuesta pendiente de aprobación/implementación; I = implementado localmente,
pendiente de validación manual.**

**Vigencia:** esta es la norma visual del panel administrativo. El estado de
implementación y aceptación de cada módulo está en
[ESTADO_PROYECTO.md](../ESTADO_PROYECTO.md); esta norma no autoriza por sí sola
nuevas adaptaciones ni reanudar módulos pausados.

**PRE-CLEAN / UI-AUD-001 (2026-12-03):** [auditoría de escala](QENTE-UI-AUD-001.md)
con contraste Git de FIX-02 y propuesta centralizada para UI-FINAL. El propietario
informa mejor densidad al80 % transversalmente; objetivo futuro al100 %, sin zoom
ni rediseño. Escala candidata22/18/14/13/12px, precio16/total24: **propuesta por
validar, no estándar aplicado**. Porcentajes orientativos, no reducción automática.
Ningún CSS fue modificado por la auditoría; esperar autorización.

Aclaración de vigencia: las secciones de base/valores extraídas en UI-001/002
describen antecedentes, no toda la cascada actual. Ya existen tokens de espacio
y múltiples consumidores q-ui (incluidos Ventas, demos y Analítica). Persisten
adaptadores/valores literales; el mapa actual y sus límites están en UI-AUD-001.
La acción Inventario → Historial de costos ya existe en011-A; el historial
analítico íntegro continúa pendiente. No repetir la auditoría documental DOC-002-B.

## Principios operativos y analíticos aprobados — planificación futura

**011-A / 012-A implementados localmente:** composición analítica compacta a
100 %, indicadores homogéneos, filtros horizontales adaptables y navegación
interna, sin zoom ni consolidación global. Gráficos SVG sobrios con tabla
alternativa del mismo modelo/filas; alcance parcial y consultas actuales siempre
declarados. Pendiente ≠ cero; ejes sin valores no simulan datos. Exportación
deshabilitada hasta contar con resultados íntegros. Fuentes/validación:
[Reportes](QENTE-011-A.md) y [Dashboard](QENTE-012-A.md).

- Operación cotidiana compacta en Inventario, Productos, Proveedores, Compras,
  Recetas y Ventas; sin paneles estadísticos que correspondan a Reportes.
- Reportes priorizará tablas detalladas, gráficos, indicadores, búsquedas,
  filtros, ordenamiento, paginación, comparaciones y exportación. Incluir
  **«Visualizar en tabla» junto a filtros y exportación**. Gráficos y tablas
  representarán los mismos datos y respetarán exactamente los mismos filtros.
- Dashboard ofrecerá visión ejecutiva amplia: indicadores, gráficos, tendencias,
  alertas, comparaciones, enlaces a reportes y consulta tabular. Será el último
  módulo funcional; la alternancia gráfica/tabular es exclusiva de estos dos
  módulos, no un rediseño de pantallas operativas.
- Inventario no incorporará paneles de historial de costos; futura acción rápida
  hacia Reportes. Responsabilidades/fuentes y precisión: REGLAS_NEGOCIO §10;
  orden de ejecución: ESTADO_PROYECTO. Son decisiones aprobadas, no funcionalidades
  implementadas ni autorización para iniciarlas.

## Base disponible — UI-002 + núcleo visual UI-004 (I)

El propietario aprueba UI-001 y autoriza esta base, no la adaptación masiva del panel.
Disponible `public/css/admin-componentes.css`, opt-in `.q-ui`; consumidor real:
solo encabezado y tarjetas de Recetas. Catálogo de clases/aliases/limitaciones:
[QENTE-UI-002](QENTE-UI-002.md). Ocho plantillas HTML documentadas:
[núcleo UI-004](QENTE-UI-004.md), **no UI-004 completo**.

Los futuros módulos deben consultar este documento y reutilizar componentes
disponibles antes de crear estilos propios. CSS específico solo para diferencias
reales del módulo; no copiar estilos de Recetas por ID ni activar `.q-ui` en todo
el panel. Ningún estándar visual autoriza cambios de datos/reglas o API.
**Actualización UI-003:** [infraestructura dinámica disponible](QENTE-UI-003.md):
skeletons, mensajes de contenido, feedback de botones, microanimaciones y toast
administrativo compatible. No incluye controladores genéricos ni adaptación integral.
**Adaptaciones locales registradas:** UI-005 en Productos, UI-006 en Inventario,
UI-007 en Recetas y QENTE-UI-008-A en el formulario de Compras. Todas están
implementadas localmente y pendientes de validación manual; no implican aceptación
de otras entregas ni cierre de Mejoras visuales. Informes:
[UI-005](QENTE-UI-005.md), [UI-006](QENTE-UI-006.md), [UI-007](QENTE-UI-007.md),
[UI-008-A](QENTE-UI-008-A.md). Recetas/006-A conserva su condición de referencia
visual/dinámica aprobada. Proveedores funcional sigue pausado; minimapa y enlace
a Google Maps son mejoras futuras, no implementadas.

### Obligatorio para nuevos módulos

Adoptar desde su creación los componentes/plantillas compartidos, `.q-ui`, estados
de contenido, skeletons para cargas asíncronas apropiadas, toast existente mejorado,
feedback de operaciones, microanimaciones discretas, filtros/paginación coherentes
y accesibilidad/adaptación. No duplicar componentes disponibles ni reconstruir la
base. Evitar skeleton de formulario completo durante recálculos parciales.
Los gestores conservan negocio, API, borradores, guardas y limpieza de cada carga.
Productos tiene adopción local UI-005 pendiente de validación y Compras usa el
formulario por etapas UI-008-A. No iniciar otras adaptaciones ni reanudar
Proveedores sin autorización.

## 1. Identidad y valores reales (E)

Fuente principal: `public/css/styles.css:7-43`. Reutilizar, no inventar otra paleta.

| Familia | Variable | Valor actual |
|---|---|---|
| Marrón | `--cafe` / `--cafe-claro` | `#6f4e37` / `#8b6a4f` |
| Marrón oscuro | `--cafe-oscuro` | `#4a3225` |
| Secundarios café | `--cafe-cristal` / `--cafe-humo` | `#a67c52` / `#d7c4b3` |
| Superficies | `--blanco` / `--crema` / `--crema-humo` | `#ffffff` / `#faf7f2` / `#f2ece3` |
| Texto | `--negro` / `--gris` / `--gris-claro` | `#1c1917` / `#6b625c` / `#a8a09a` |
| Líneas | `--linea` | `#e8e1d8` |
| Éxito | `--exito` | `#2f7d4f` |
| Advertencia | `--advertencia` | `#b7791f` |
| Error | `--peligro` | `#b4403a` |
| Información | `--info` | `#2d6a8f` |

**Variaciones existentes que no son nuevos tokens globales:** acento Inventario
`#753c3c`; login botón `#753c3c`/hover `#653232`, superficie `#d7d7d7`, icono
`#b27c70`, texto secundario `#514b47`. No normalizar el login sin alcance específico.
Estados heredados: verde fondo/texto `#dcf0e4/#226244`, ámbar `#fdf3d8/#8a5a10`,
rojo `#f7dede/#8f302b`, azul `#dcebf7/#1e5a80`, gris `#eceae7/#6b625c`.
`badge--entregado` violeta `#e4e0f5/#463a86` pertenece al legado de pedidos;
no extenderlo como nueva semántica universal ni cambiarlo en esta intervención.
Inactivos Inventario: texto `#737373`, fondo `#f1f1f1`, etiqueta `#666/#ddd`.

### Tipografía y geometría (E)

| Uso | Valores reales |
|---|---|
| Cuerpo | Inter, `-apple-system`, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif; body 16px/1.65 |
| Títulos | Playfair Display, Georgia, Times New Roman, serif; global 600/1.18, letter-spacing -0.01em |
| Shell administrativo | h1 `clamp(1.7rem,3vw,2.2rem)` |
| Encabezado Recetas | 700, `clamp(1.3rem,2.2vw,1.8rem)`/1.3; descripción .86rem |
| Secciones/modal Recetas | 650/.95–1rem, Inter; título modal 700/1.4rem, Playfair |
| Campos/ayudas | Global campo .95rem, etiqueta .87rem/600; Inventario controles .82rem, notas .78rem, small .65rem; Recetas etiqueta .8rem/600 |
| Tablas | Global th .85rem/600, td .93rem; inventario th .73rem, td .82rem; Recetas hereda tamaños y th 700 |
| Indicadores | Inventario 1.6rem; Recetas 2rem con cifras tabulares; legacy dashboard 2rem Playfair |
| Economía Recetas | Valores 1.15rem/700, costo total 1.4rem; etiquetas .74rem/550; cifras tabulares |
| Pesos adicionales | Recetas usa 550/650; fuentes solicitadas en HTML: Inter 400/500/600/700, no presumir variantes intermedias reales |
| Espaciados | No existe escala tokenizada: frecuentes 6/8/10/12/14/16/18/20/22/24/28/32px; campo global mb18 y gap20 |
| Panel Recetas | Padding18; cabecera24; gaps14/18/22; tabla celdas12; badges5×10 y gap6 |
| Bordes | Panel/tabla/control típicamente 1px `--linea`; campos globales 1.5px; `.btn` 2px |
| Acentos Recetas | Cabecera izquierda4px; indicador arriba3px; errores/economía lateral3px |
| Radios | `--radio-sm:8px`, `--radio:14px`, `--radio-lg:22px`; pill999px; icono Inventario10px |
| Sombras | `--sombra-sm:0 1px 3px rgba(28,25,23,.08)`; `--sombra:0 4px 16px rgba(28,25,23,.09)`; `--sombra-lg:0 12px 36px rgba(28,25,23,.14)` |
| Diferencias de botones | `.btn` padding13×26, pill, .94rem, sombra; Inventario min-height42, padding10×16, radio8; Recetas conserva geometría Inventario, café y peso650 |
| Contenedores | Ancho global1180px; shell header80/sidebar236px (210≤900); tabla mínimos480 categorías/570 editor/650 general/960 Productos |
| Modales | Base dialog660px o ancho−32, alto `100dvh−48`; Productos860px; historial1200px; Recetas1320px/96vw |
| Iconografía | Sprite SVG 24×24 en admin.html; `.admin-icon`20px, stroke1.7, currentColor, extremos redondos; tarjetas40px o44px, iconos20px; miniaturas48×48 |

### Superficies semánticas de Recetas (E/R)

`--receta-tono` referencia café/éxito/info/advertencia/peligro/gris:
tarjeta mezcla 5% tono con blanco; icono12%; badge fondo9%, borde25%, texto80%
tono + negro; error fondo7%; aviso de costo fondo10%, texto70% advertencia+negro.
No son colores HEX nuevos. Cabeceras usan crema-humo, formularios blanco sobre
crema, tarjetas sin sombra. Acciones hover café-oscuro; secundaria crema-humo.
Focus local: outline3px info, offset3px. Global:3px café-cristal, offset2.

## 2. Semántica a conservar (R)

| Color | Uso | Señal adicional indispensable |
|---|---|---|
| Marrón | Identidad/acción principal | Verbo claro, jerarquía de tamaño/posición |
| Verde | Éxito, configuración válida, resultado positivo | ✓ / texto «válida»; resultado numérico/etiqueta |
| Azul | Información/venta directa | Icono y «Venta directa», no solo azul |
| Ámbar | Advertencia/pendiente | ◷/aviso y acción para resolver |
| Rojo | Error, pérdida, acción destructiva | !/mensaje, signo/pérdida, verbo «Desactivar» |
| Gris | Ayuda/estado inactivo | «Inactivo» visible; no usar opacidad que impida leer |

Actividad, configuración, disponibilidad y stock **no son sinónimos**.
El componente visual recibe una etiqueta/tono; no deduce reglas de stock o recetas.
Costos desconocidos no equivalen a cero. Formato económico no redondea el valor
guardado ni cambia precios/costos de dominio.

## 3. Estándares de componentes (base visual I; comportamiento según consumidor)

**Preferencia aprobada en 009-FIX-02 para futura consolidación general:** tomar la
comodidad observada al 80 % como referencia de escala al 100 %, sin CSS zoom ni
transformación global. Reducir moderadamente textos sobredimensionados (1–2px),
homogeneizar tipografía y jerarquizar por peso/color/posición/espacio; destacar
solo títulos principales, precios/totales/indicadores. No sacrificar legibilidad,
separación ni foco. Implementado únicamente en POS; no autoriza adaptar otros
módulos automáticamente. Formularios con campos condicionales usan columnas
`minmax(0,1fr)`, controles acotados y adaptación estrecha, sin desbordamientos.
POS reutiliza el patrón circular de Compras en un solo dialog, sin modificarlo.

Derivan de R; base CSS implementada en UI-002. Su adopción completa y los
comportamientos que requieren JS siguen por módulo/autorización. No hay controlador
genérico ni migración de modales. Ver clases concretas y ejemplos en UI-002.

| Componente | Estándar propuesto |
|---|---|
| Encabezado | Título y descripción breve, una acción principal; h1 del shell y niveles internos coherentes. Superficie crema-humo/acento café como Recetas, sin duplicar encabezados innecesariamente |
| Panel/indicador | Icono, etiqueta legible, valor tabular destacado, ayuda opcional; fondo suave y acento semántico. Métricas globales diferenciadas de resultados filtrados |
| Botón principal | Marrón; Guardar/Crear/acción dominante. Guardando/Procesando conserva ancho, deshabilita repetición y muestra texto; sin salto vertical obligatorio |
| Secundario | Contorno café/neutral para Cancelar, Editar, Filtrar auxiliar, Limpiar. En barra de filtros, Filtrar puede ser principal del bloque, no otra acción dominante de página |
| Desactivar/retirar | Rojo discreto + verbo, confirmación contextual cuando procede; no renombrar bajas lógicas como Eliminar |
| Reactivar | Verbo visible, verde/neutral según contexto, nunca estilo destructivo |
| Tabla | Encabezado crema-humo/café, separación1px, hover suave, acciones agrupadas, badge textual. Inactivos diferenciados sin ocultar texto/relaciones |
| Campo | Label persistente, obligación en texto y `required`, ayuda vinculada, mensaje concreto, focus visible. `readonly` explícito y distinto de edición/disabled |
| Formulario | Agrupar por tarea, Guardar y Cancelar juntos; errores dentro del formulario y foco al campo/página afectados; jamás depender solo de toast |
| Modal | Título accesible, foco inicial/retorno, Escape/X/Cancelar coherentes, scroll interno usable. Preferir dialog en desarrollos nuevos; adaptar legado por separado |
| Cancelación | Patrón FIX-01 para edición con borrador: comparar datos guardables, confirmar solo diferencias, limpiar/invalidadar requests, reabrir desde datos guardados. No imponer aviso por búsqueda/paginación |
| Filtros | Búsqueda, selects, Filtrar y Limpiar juntos; al aplicar/limpiar página1 y resultados sincronizados. Debounce300ms para búsqueda remota donde ya aporte valor |
| Paginación | Principal10 como estándar general; anterior/siguiente y contador. Números o selector según contexto; interna5 solo cuando convenga, sin recortar datos del borrador/cálculos |
| Estado de registro | Texto+icono+tono; inactivo sigue consultable si el módulo lo permite. Sin convertir estado genérico en regla de autorización |
| Resumen económico | Solo lectura, costo/precio/diferencia/margen separados; unknown explícito. Sticky solo cuando cabe y no oculta controles/errores |
| Precisión visual de costos | UI-COSTOS-01: helper compartido, costos unitarios/promedios hasta 4 decimales e importes 2; diminutos no aparentan cero. Edición/cálculos conservan valores originales. «Costo promedio unitario» solo para costo ponderado de existencias |

**Escala implementada en `.q-ui` (no global):** espaciado compartido
4/8/12/16/20/24/32/40/48px; excepciones específicas permitidas. Cuerpo/controles
administrativos preferentemente .875–1rem, ayudas .75–.875rem, títulos internos
1–1.4rem, indicador2rem; evitar texto operativo inferior a .75rem.
La base usa pesos cargados400/500/600/700 sin solicitar fuentes nuevas.
Radios8/14 existentes; sombras pequeñas o ninguna en superficies rutinarias.
Botones/controles nuevos44px; compactos36px para contextos adecuados. No asumir que
los actuales42px heredados ya están adaptados. Botón icon-only con nombre accesible.

## 4. Estados de contenido y operaciones (infraestructura UI-003 I)

Disponible `public/js/ui/feedback.js`: `crearEstado`, `iniciarCarga` y `ocuparBoton`.
Contratos, clases, ejemplos y consumidores reales en [UI-003](QENTE-UI-003.md).
No todos los módulos antiguos están adaptados. Los mensajes/acciones proceden
del consumidor; las utilidades no hacen HTTP ni deciden estados de negocio.

| Estado | Presentación / comportamiento |
|---|---|
| Cargando | Skeleton o loader del bloque real, `aria-busy`, sin valores ficticios ni interacción con datos aún no cargados |
| Sin registros | Explicar qué falta y ofrecer alta si autorizada; distinto de «falló la carga» |
| Sin coincidencias | Mantener controles y permitir Limpiar filtros; no invitar a crear duplicados |
| Error de conexión | Mensaje reconocible y reintento de lectura; conservar búsqueda/borrador; no anunciar stock/costo cero |
| Error de validación | Mensaje junto al campo y resumen si son varios, `aria-invalid/describedby`, foco sin borrar valores |
| Disponible | Reemplazar placeholder por contenido sin saltos evitables; no animar continuamente tablas |
| Pendiente de desarrollo | Mensaje explícito; navegación puede abrir contenedor pendiente, nunca datos/éxitos simulados |
| Guardando/procesando | Bloqueo solo del ámbito de operación, texto visible, `try/finally`; no prometer que cerrar aborta una escritura enviada |
| Completada | Actualizar bloques afectados y toast breve existente; no recargar toda la página |
| Fallida | Rehabilitar controles, mantener borrador y mostrar causa; distinguir error de lectura del resultado incierto de una escritura |

Versiones/request IDs invalidan respuestas obsoletas; abortar lecturas anteriores
cuando corresponda. Reintentos de escritura **no** automáticos sin garantía
idempotente del contrato existente. No añadir idempotencia/backend desde diseño UI.
Borrador y página visible son estados distintos: paginar no guarda ni borra.
Recalcular inmediatamente solo donde sea útil y con autoridad backend; no trasladar
conversiones, validaciones definitivas o cálculos financieros a componentes genéricos.

## 5. Skeletons y movimiento (I en UI-003; adopción antigua parcial)

Variantes `indicador/tabla/listado/formulario/catalogo/valor` de `crearSkeleton`;
`.q-skeleton` y piezas decorativas, sin valores simulados. `iniciarCarga` devuelve
limpieza, reserva altura y protege cargas sucesivas. `ocuparBoton` restaura el
estado anterior. Cada gestor debe finalizar también en error/cancelación.

| Skeleton | Estructura propuesta |
|---|---|
| Indicador | Bloques de icono, etiqueta y valor, con dimensiones de tarjeta final |
| Tabla | Cabecera real + filas placeholder del bloque visible, no cientos de filas ocultas; mantener altura razonable |
| Listado | Filas con icono/texto/acción según el listado real |
| Formulario con datos previos | Grupos de campos/acciones ocupando espacio real; impedir editar mientras faltan datos |
| Catálogo con imagen | Reservar 48×48 y líneas de texto; lazy por página, error de imagen termina en fallback, no skeleton permanente |

Solo durante carga real; no retrasar peticiones, datos ni desbloqueos para exhibirlos.
Reutilizar datos estables en refrescos cuando sea seguro; no mostrar resultados
viejos como si coincidieran con filtros nuevos. No forzar un mínimo de duración;
evitar desmontar todo el formulario durante un recálculo. Skeletons decorativos
`aria-hidden`, un único mensaje de carga por bloque. Sin destellos continuos.

Movimiento existente: `--transicion`180ms; toast320ms con rebote; overlay180ms y
modal300ms; spinner850ms; animación pública `flotar`2400ms (no trasladar al panel).
Existe regla global `prefers-reduced-motion` que reduce duración a0.01ms/una vuelta
y desactiva scroll suave.

Implementado en la base optativa: interacción140ms, cambio/modal180ms (máximo200);
opacity y transform breves, sin rebote/sombra expansiva, sin `transition:all`
nuevo. Selección/estado por transición de fondo/borde; expansión solo si aporta
comprensión y sin interferir con foco/lectura. Contenido cargado con fade opcional,
no animar cada tecla/recálculo. Cancelar animaciones obsoletas.
Reduced-motion: contenido/estado final inmediato, skeleton estático; jamás esperar
`animationend` para guardar, cerrar o liberar controles.

## 6. Notificaciones (I en UI-003, solo presentación administrativa)

Conservar `toast(mensaje,tipo='info')`, una instancia, reemplazo del último mensaje
y3600ms. Presentador administrativo diferencia éxito/error/advertencia/información
con icono/etiqueta/color, texto claro, borde semántico y sombra ligera.
`configurarPresentacionToast` es optativo; se registra solo desde admin. Sin cola,
centro de notificaciones, cierre manual o cambios de presentación pública/login.
Prevenir duplicados en el punto que dispara la operación; no disparar toast por
cualquier actualización de costo. Errores importantes permanecen también inline.

Evaluar manualmente ubicación móvil/dialog/topbar, sin tapar Guardar/Cancelar.
No cambiar las posiciones públicas por carrito/checkout. Para top layer, el
presentador mueve la **misma** instancia al modal activo y la devuelve al cerrar;
no intenta resolverlo solo con z-index ni crea clones/dialogs extra.
Se conserva `role=status`; atomicidad administrativa y ubicación requieren
validación manual. Cierre manual expresamente excluido de UI-003.
Alertas persistentes de stock/negocio siguen en sus módulos, no expiran con el toast.

## 7. Accesibilidad y adaptable (P salvo base existente)

- Objetivo WCAG AA: contraste4.5:1 texto normal,3:1 grande y componentes/foco según
  contexto. Comprobar pares finales, mezclas y estados; **no certificados en UI-001**.
- Tab/Shift+Tab, Enter/Espacio y Escape predecibles; foco visible sin quedar bajo
  sticky/sidebar. Confirmación accesible, no doble diálogo accidental.
- Labels, instrucciones de obligatoriedad, errores asociados; regiones vivas
  discretas para cálculo sin anunciar toda la tabla en cada tecla.
- Encabezados de tabla, caption/nombre cuando convenga, `scope`/relaciones claras.
  Tabla larga puede desplazarse horizontalmente; no ocultar columnas críticas
  automáticamente ni convertir todo a tarjetas sin evaluar el módulo.
- Probar manualmente 320/375/768/1024/1366px, zoom200% y menor altura/teclado móvil;
  son escenarios propuestos, no breakpoints que deban codificarse todos.
- Referencias existentes: shell900/700/520; login760; inventario1150/520;
  Recetas1000/600 y altura700; toast620. Consolidar por contenido, no por moda.
  Recetas conserva resumen sticky solo en ancho>1000 y altura>700; en menor espacio,
  flujo normal. Revisar scroll anidado de resumen/modal.

## 8. Plantillas documentadas (núcleo visual UI-004 I; adopción pendiente)

Estructuras HTML concretas y responsabilidades en [QENTE-UI-004](QENTE-UI-004.md).
No se agregaron pantallas ni datos simulados; un ejemplo documental no es un
consumidor ejecutable.

| Plantilla | Bloques reutilizables y variación permitida |
|---|---|
| Gestión/listado | Encabezado + indicadores opcionales + filtros + tabla/lista + estados + paginación |
| Catálogo de productos | Gestión + miniatura/fallback, precio/presentaciones, estados comerciales; sin exigir imagen a Inventario |
| Formulario | Identificación + grupos de campos + ayuda/errores + acciones; modal o página según extensión |
| Categorías | Mismo gestor con ámbito explícito, tabla y edición/alta; no mezclar IDs ni catálogos |
| Detalle | Encabezado/identidad + datos de solo lectura + relaciones + acciones pertinentes |
| Historial | Filtros fecha/tipo/artículo + tabla cronológica + paginación; no inferir que registros son editables |
| Indicadores | Tarjetas de valor/etiqueta/icono y ámbito de datos, estados de carga/desconocido |
| Reportes | Filtros de período + indicadores + espacio opcional para tabla/gráfico futuro; sin crear gráficos ficticios ni implementar Reportes |

No todos los módulos necesitan indicadores, sidebar interna o resumen económico.
Las plantillas organizan presentación, no constituyen nuevos módulos ni funcionalidades.

## 9. Arquitectura técnica (base I; utilidades/adopciones posteriores P)

Sin reorganización completa, frameworks, dependencias o cambios de API:

- Tokens raíz conservados; aliases/escala administrativa implementados en
  `public/css/admin-componentes.css`, cargado solo por admin.html.
- Namespace de adopción `.q-ui` por bloque/dialog intervenido. Clases disponibles:
  `.q-btn`, `.q-panel`, `.q-indicador`, `.q-estado`, `.q-campo`, `.q-tabla`,
  `.q-modal` (nombre definitivo de la base visual), `.q-paginacion`.
  `.q-skeleton`, `.q-mensaje`, `.q-actividad` y movimiento optativo añadidos en UI-003.
  No activar todo el panel colocando el namespace globalmente desde el primer paso.
- Base nueva cargada después de estructura/Inventario y antes de extensiones de
  módulos; preservar precedencias del legado hasta cada adaptación autorizada.
  Evitar selectores por ID y `!important` adicionales en componentes.
- Implementado en `public/js/ui/`: `feedback.js` (cargas/mensajes/botones) y
  `toast-admin.js` (presentación/ubicación compatible del toast).
  No existen controladores genéricos de modal/paginación; no crearlos sin
  consumidores/autorización ni copiar módulos enteros dentro de helpers.
- Continuar usando `util.js`/`api.js`; adaptar presentación de toast de forma
  compatible y limitada al admin. No crear un segundo toast ni acoplarlo al negocio.
- Borradores, filtros aplicados, conversión, costos, autorizaciones y reintentos
  permanecen en los gestores/servicios existentes; un componente recibe datos y
  callbacks, no importa módulos específicos ni abre consultas por sí mismo.
- Conservar CSS de cada módulo para anchos/columnas, resumen, imágenes y contenidos
  propios. Adaptadores temporales permiten `.inventario-*` junto al nuevo opt-in.
  Extraer por componente después de comparar consumidores, no reemplazo masivo.

Riesgos/cascade: [UI-001](QENTE-UI-001.md). Adopción y aprobación: [Plan](PLAN_IMPLEMENTACION.md).
