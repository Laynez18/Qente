# QENTE — Diseño visual administrativo

Base extraída al 2026-12-02. Evidencia: [diagnóstico UI-001](QENTE-UI-001.md).
**E = existente; R = referencia confirmada por el propietario en UI-001;
P = propuesta pendiente de aprobación/implementación.**
Estos documentos no autorizan cambiar código ni reglas de negocio.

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

## 3. Estándares de componentes propuestos (P)

Derivan de R; adopción por componente/módulo, no cambio global inmediato.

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

**Tamaños propuestos, no valores ya implantados:** escala de espaciado compartida
4/8/12/16/20/24/32/40/48px; excepciones específicas permitidas. Cuerpo/controles
administrativos preferentemente .875–1rem, ayudas .75–.875rem, títulos internos
1–1.4rem, indicador2rem; evitar texto operativo inferior a .75rem.
Normalizar a pesos cargados400/500/600/700 antes de solicitar fuentes nuevas.
Radios8/14 existentes; sombras pequeñas o ninguna en superficies rutinarias.
Objetivo táctil44px en acciones frecuentes; no asumir que todos los actuales42px
ya cumplen el objetivo. Botón icon-only con nombre accesible y tooltip opcional.

## 4. Estados de contenido y operaciones (P)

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

## 5. Skeletons y movimiento (P; no existentes como sistema)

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

Propuesta: usar180ms como base; 120–180ms interacción, hasta200ms apertura/cierre;
opacity y transform breves, sin rebote/sombra expansiva, sin `transition:all`
nuevo. Selección/estado por transición de fondo/borde; expansión solo si aporta
comprensión y sin interferir con foco/lectura. Contenido cargado con fade opcional,
no animar cada tecla/recálculo. Cancelar animaciones obsoletas.
Reduced-motion: contenido/estado final inmediato, skeleton estático; jamás esperar
`animationend` para guardar, cerrar o liberar controles.

## 6. Notificaciones (E a preservar; mejoras P)

Conservar `toast(mensaje,tipo='info')`, una instancia, reemplazo del último mensaje
y3600ms. Éxito/error ya diferenciados; información y advertencia requieren tratamiento
visual propio. Proponer icono/etiqueta además del color, texto claro, contraste y
sombra ligera en el ámbito administrativo. No crear una cola/centro de notificaciones.
Prevenir duplicados en el punto que dispara la operación; no disparar toast por
cualquier actualización de costo. Errores importantes permanecen también inline.

Evaluar manualmente ubicación móvil/dialog/topbar, sin tapar Guardar/Cancelar.
No cambiar las posiciones públicas por carrito/checkout. El toast en body no
atraviesa top layer de dialog por aumentar z-index.
Si se aprueba cierre manual, habilitar solo ese botón, preservar no-interferencia
del resto y revisar teclado/anuncio; no está implementado hoy ni es obligatorio
para mantener la lógica adecuada. Modificar duración, colas o semántica ARIA de
severidad requiere decisión explícita, no una reforma silenciosa de util.js.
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

## 8. Plantillas propuestas (P; composiciones flexibles)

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

## 9. Arquitectura técnica propuesta (P)

Sin reorganización completa, frameworks, dependencias o cambios de API:

- Mantener tokens raíz existentes; añadir aliases/escala administrativa en un
  futuro `public/css/admin-componentes.css`, cargado solo por admin.html.
- Namespace de adopción `.q-ui` en módulo/dialog intervenido. Clases de ejemplo:
  `.q-btn`, `.q-panel`, `.q-indicador`, `.q-estado`, `.q-campo`, `.q-tabla`,
  `.q-dialog`, `.q-paginacion`, `.q-skeleton`; nombres finales por aprobar.
  No activar todo el panel colocando el namespace globalmente desde el primer paso.
- Cargar base nueva después de estilos de estructura y antes de extensiones de
  módulos; preservar precedencias del legado hasta cada adaptación autorizada.
  Evitar selectores por ID y `!important` adicionales en componentes.
- JS opcional en `public/js/ui/`: `estado.js` (carga/vacío/error), `modal.js`
  (apertura/foco/cierre con callbacks), `paginacion.js` (render/eventos) solo cuando
  varios consumidores lo requieran. No copiar módulos enteros dentro de helpers.
- Continuar usando `util.js`/`api.js`; adaptar presentación de toast de forma
  compatible y limitada al admin. No crear un segundo toast ni acoplarlo al negocio.
- Borradores, filtros aplicados, conversión, costos, autorizaciones y reintentos
  permanecen en los gestores/servicios existentes; un componente recibe datos y
  callbacks, no importa módulos específicos ni abre consultas por sí mismo.
- Conservar CSS de cada módulo para anchos/columnas, resumen, imágenes y contenidos
  propios. Adaptadores temporales permiten `.inventario-*` junto al nuevo opt-in.
  Extraer por componente después de comparar consumidores, no reemplazo masivo.

Riesgos/cascade: [UI-001](QENTE-UI-001.md). Adopción y aprobación: [Plan](PLAN_IMPLEMENTACION.md).
