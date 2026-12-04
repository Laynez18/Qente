# QENTE-UI-AUD-001 — PRE-CLEAN y auditoría estática de escala

2026-12-03. **Diagnóstico y documentación terminados; ninguna corrección visual
implementada. QENTE-UI-FINAL es una propuesta, no está autorizado ni iniciado.**

## 1. Evidencia y alcance

Lectura de AGENTS, estado, diseño/plan y selectivamente informes 009-FIX-02,
010, 011-A/012-A; inspección de CSS administrativos, carga de hojas y contratos
representativos. No se repite DOC-002-B ni se auditan exhaustivamente funciones.

Git al comenzar: `HEAD 79e388d` («versión 0.9»). FIX-02 está incorporado en ese
commit; su padre `a15e3ee` contiene QENTE-010. Comparación válida:
`git diff a15e3ee 79e388d -- public/css/ventas.css` y
`git show a15e3ee:public/css/ventas.css`. Las hojas compartidas
`admin-componentes.css`, `styles.css` y `admin.css` no cambiaron entre ambas
referencias. Ventas CSS del árbol actual conserva la versión de `79e388d`.
La existencia de commits locales **no demuestra push, despliegue ni migración**.

Ya había trabajo 011-A/012-A sin commit al iniciar:

- Modificados: `public/admin.html`, `public/js/admin.js`,
  `docs/ESTADO_PROYECTO.md`, `docs/mejoras-visuales/DISENO_VISUAL.md`,
  `docs/mejoras-visuales/PLAN_IMPLEMENTACION.md`.
- Nuevos sin seguimiento: informes `QENTE-011-A.md`, `QENTE-012-A.md`,
  `public/css/analitica.css`, `public/js/analitica.js` y
  `public/js/analitica/{configuracion,estado,adaptadores,componentes,controlador}.js`.
- Esta auditoría añade este informe y actualiza únicamente los tres documentos
  de continuidad compartidos. No sobrescribe ni elimina el trabajo anterior.

**Convenciones:** px equivalentes de rem suponen raíz inicial de 16px; el CSS fija
body a 16px, no la preferencia raíz del navegador. Porcentajes:
`(actual − anterior) / anterior × 100`. Son declaraciones y deducciones de
cascada, **no getComputedStyle, medidas de pantalla ni comprobaciones visuales**.
Pesos/line-height indicados son CSS, no verificación de archivos de fuente.
No se dispone de una captura/resolución comparable del 80 % y 100 %.

## 2. Qué hizo realmente QENTE-009-FIX-02

Se añadió un bloque al final de `public/css/ventas.css:151–186`; no sustituyó ni
centralizó los bloques previos. «Escala homogénea ~14px» describe parte del POS,
no todos sus textos ni una reducción universal. L=local; C=compartido; H=heredado.
En la tabla, V=`public/css/ventas.css`, C=`public/css/admin-componentes.css`.
Las líneas corresponden al archivo actual; el antecedente está en Git.

| Elemento / selector y archivo | Antes a15e3ee | Actual 79e388d / árbol | Δ absoluto; relativo | Peso antes→actual | Line-height antes→actual | Origen |
|---|---|---|---|---|---|---|
| Texto ordinario `.ven-pos-modal[open]`, V:93/152 | Sin font-size local; 16px heredables del body | .875rem ≈14px | −2px; −12.5 % sobre esa herencia | Heredado, sin cambio | 1.5→1.5 por `.q-ui` | H→L; LH C |
| Botón ordinario `.ven-pos-modal .q-btn`, V:153; C:116–125 | .875rem ≈14px | .875rem ≈14px | 0; 0 % | 600→600 | 1.5→1.5 | C→L para tamaño |
| Campo ordinario `.ven-pos-modal .q-control`, V:153; C:181–185 | .875rem ≈14px | .875rem ≈14px | 0; 0 % | 400→400 | 1.5→1.5 | C→L para tamaño |
| Botón presentación `.ven-pos-modal .ven-presentacion.q-btn`, V:128/153 | .8125rem ≈13px | .875rem ≈14px: regla posterior de igual especificidad | +1px; +7.69 % | 600→600 | 1.5→1.5 | L y C |
| Nombre producto `.ven-pos-modal .ven-producto h4`, V:23/107/155 | .875rem ≈14px | Igual | 0; 0 % | 600→600 | 1.4→1.4 | L |
| Nombre línea `.ven-pos-modal .ven-linea h4`, V:35/155 | .875rem ≈14px | Igual | 0; 0 % | 600→600 | 1.4→1.4 | L |
| Precio `.ven-pos-modal .ven-precio`, V:108 | 1.05rem ≈16.8px | Igual | 0; 0 % | 700→700 | H 1.5→1.5 | L / H |
| Total `.ven-pos-modal .ven-total strong`, V:42/120 | 1.5rem ≈24px | Igual | 0; 0 % | 700→700 | 1.3→1.3 | L |
| Cifra cobro `.ven-pos-modal .ven-cobro-cifra`, V:47/160 | clamp(2rem,4vw,3rem) ≈32–48px | 1.75rem ≈28px | −4 a −20px; −12.5 a −41.67 % según viewport previo | 700→700 | H 1.5→1.5 | L / H |
| Título POS `.ven-pos-cabecera .q-modal__titulo`, V:95; C:214 | 1.15rem ≈18.4px | Igual | 0; 0 % | 700→700 | 1.4→1.4 | L sobre C |
| Título panel `.ven-pos-modal .q-panel__titulo`, V:103; C:84 | 1rem ≈16px | Igual | 0; 0 % | 600→600 | 1.5→1.5 | L sobre C |
| Ayuda pie `.ven-ticket-pie .q-ayuda`, V:122 | .75rem ≈12px | Igual | 0; 0 % | H, sin cambio | 1.5→1.5 | L / H |
| Estados `.q-estado`, C:154–161 | .75rem ≈12px | Igual | 0; 0 % | 600→600 | H 1.5→1.5 | C |
| Tabla POS `.q-tabla th/td`, C:167–168 | .875rem ≈14px | Igual | 0; 0 % | th700 / tdH, sin cambio | H 1.5→1.5 | C |
| Modalidad/mesa `.ven-atencion label`, V:163 | No existe el mismo bloque/estructura comparable | .875rem ≈14px | No comparable; no atribuir una reducción | H; regla no fija peso | 1.5 explícito | L nuevo |
| Etapas `.ven-pasos .q-btn`, V:165–185 | Elemento inexistente | 14px ordinario / 13px ≤600px | No comparable | C600 | C1.5 | L nuevo / C |

El rango del cobro es matemático sobre los extremos del clamp, no una medida
anterior recuperada a una resolución concreta. En elementos nuevos no se inventa
un tamaño anterior. Nombres/precios/totales no bajaron respecto a FIX-01.
`font-size` del contenedor no reemplaza tamaños explícitos de hijos.

### Cambios dimensionales del mismo diff

| Regla en V | Antes | Actual | Diferencia / alcance |
|---|---|---|---|
| `.ven-pos-modal .ven-producto-cuerpo` :106/156 | padding10, gap6 | padding12, gap8 | **+20 % / +33.33 %** |
| `.ven-pos-modal .ven-linea` :113/157 | padding vertical8 por lado | 12 por lado | **+50 %**; +8px combinados |
| `.ven-pos-modal .ven-catalogo` / `.ven-ticket` :101/109/159 | padding12 | 16 | **+33.33 %** |
| `.ven-pos-modal .q-control` :154; C:182 | min-height44 / padding8×12 ordinarios | min-height40 / padding8×10 | −4px (−9.09 %) mínimo; −16.67 % horizontal |
| `.ven-cantidad input` :116 | ancho65, mínimo36, padding6 | Iguales por especificidad mayor | No se convierte en campo40 de manera universal |
| `.ven-linea textarea.q-control` :117 | mínimo36, padding6×8 | Iguales por especificidad mayor | Excepción a la homogeneidad declarada |
| `.ven-layout` escritorio :96/158 | 150px / flexible / minmax(330,370) | 140 / flexible / minmax(320,350) | Categoría −6.67 %; extremos pedido −3.03 % / −5.41 % |
| `.ven-layout` ≤1100 :134/177 | categoría115, pedido320 | 105 / 300 | −8.70 % / −6.25 % |
| `.ven-layout` ≤850 o alto≤550 :138/180 | categoría110 | 100 | −9.09 % |
| `.ven-layout` ≤600 :146 y bloque final | categoría90 | 100 por media posterior aplicable | **+11.11 %**; contradicción de cascada |
| `.ven-pos-modal[open]` :93/152 | Dos filas de grid | Tres filas | Nueva navegación ocupa alto; sin reducción de cabecera |
| `.ven-atencion` :161–164 | Sin equivalente | 2 columnas, gap16, max680, control height40; 1 columna ≤600 | Alineación nueva, no ahorro demostrado |

Botones normales mantienen mínimo44, compactos36 y medios de pago70
(C:122/151; V:46): FIX-02 no redujo esas alturas. Contenido multilínea puede
superar cualquier mínimo. Tarjeta mantiene imagen4:3, mínimo de columna150
(125 en móvil) y foto de selección96×96. No se redujeron esas imágenes.

## 3. Auditoría dimensional transversal

| Área / referencia | Declaraciones representativas | Diagnóstico estático |
|---|---|---|
| Shell `admin.css:3–4,152–244` | Cabecera mínimo80, padding16×28, gap24; sidebar236 (210≤900), padding24/16/18; contenido32 / clamp(20,3vw,44) /48 | Consumo de alto/ancho previo al módulo; título principal27.2–35.2px más separación28 y encabezados locales |
| Navegación `admin.css:219–238` | Botón14.08px, padding12×14, gap12; icono20; separación6; Salir margin-top16 | Diez módulos + salida pueden requerir scroll; sidebar y nav tienen ambos overflow-y:auto |
| Núcleo C:20–43,63–125 | Texto12/14/16, sección18, valor32; LH1.5; encabezado padding24, panel20, icono44; botón mínimo44 | Núcleo reutilizable, aún de densidad cómoda y sin un token para cada altura/padding de control |
| Tablas C:164–173 | Texto14, th padding12×16, td16; mínimo640; solo `.q-importe` usa nowrap | Una línea de td tendría ~54px con LH21 +32+border1, **estimación**, no altura verificada; acciones apiladas elevan más |
| Legado `styles.css:469–531`, `menu.css:253–288,409–430` | Tabla td14.88/padding15×18; tabla compacta13.92/padding11×14; `.campo` mb18, etiqueta13.92, input15.2; modal body26/panel body24 | Coexisten `.tabla`, `.inventario-table`, `.q-tabla`, `.campo` y `.q-campo`; Mensajes/editor de Producto conservan adaptadores legados |
| Inventario `inventario.css:12–85`, `inventario-ui.css:9–37` | Legado controles13.12/mín42, th11.68, td13.12; q-ui14/mín44; tabla1100, Kardex1400; acciones en columna | No toda regla vieja está activa: depende de clases/selector. UI-006 fuerza columnas verticales y mínimos anchos que incrementan scroll/filas |
| Productos `productos.css:41–86` | Tabla1100; acciones columna y último td≥220; miniatura48; editor1440; dos columnas, gap24; sección20; controles44 | Acciones/previews gobiernan densidad además de letra; botones de presentaciones a ancho completo |
| Recetas `recetas.css:10–77` | Sección18, etiquetas14; tabla1000; acciones verticales; modal1440; lateral280/gap22; celdas12; valores18.4/22.4 | Separaciones18/22/24 conviven con tokens; mayor especificidad por ID dificulta cambios globales |
| Proveedores `proveedores.css:17–35,57–80` | Filtros≥200; tablas960/1120; th/td overflow-wrap:anywhere; acción grid1col; modal1120/1320, lateral280 | Riesgo de corte de códigos/fechas/estados; acciones verticales aun en escritorio. Pausa funcional no equivale a ausencia de UI |
| Compras `compras.css:78–152` | Form1540×min(900,alto−24); grid7:3 con lateral≥260; tabla13/padding8×10; campo mínimo40; paso26 | Ya tiene densidad tabular menor que núcleo. Pasos duplican patrón POS; en móvil botón de paso mínimo56, no bajar automáticamente |
| Ventas V:91–186 | Dialog alto−16; grid catálogo/pedido, scroll por regiones; etapas padding20; precio16.8 y total24; aumentos del §2 | FIX-02 mejora alineación/flujo, pero no equivale a escala80 %. Columnas fijas/paddings limitan área útil |
| Usuarios/Configuración `admin-demo.css:7–35` | Tarjetas≥280, campos núcleo44; switch≥48; config lateral230/gap20; avatar40; modal1100 | Hereda núcleo; vista previa «cómoda» padding24 es **solo demo**, no preferencia real de densidad |
| Analítica `analitica.css:2–69` | Texto14, compacto13, secundario12; títulos20/15; indicador22; controles38, botones36/30; tabla conserva td16 del núcleo; filtros conservan padding20 compartido | Consolidación local parcial: botón compacto no compacta la fila; muchos paneles pendientes con gráfico vacío100px pueden alargar la página |
| Paginación C:197; módulos | Padding vertical16 núcleo; Recetas14×18; inventario footer16×20; analítica padding-top10, texto12 | Geometría repetida/distinta; nav anidado con `.q-paginacion` puede acumular espacios; revisar DOM antes de unificar |

Ejemplo orientativo: una opción de una línea heredando LH1.65 tendría
14.08×1.65+24 ≈47.2px; diez opciones + nueve gaps6 + padding42 +
salida~47.2 + margen16 ≈731.5px, más cabecera80 ≈811.5px de viewport.
Es **estimación** sin medir bordes/contenido real; no garantiza que todos los
módulos quepan a una resolución concreta. No resolverlo ocultando módulos.

### Inconsistencias y centralización real

1. Ya hay tokens de paleta, familias, espacio, tipografía, tiempos y estados en
   `.q-ui`; skeleton/feedback/toast en `public/js/ui/`. **No crear otro sistema
   visual**: falta completar adopción y resolver excepciones.
2. Tres capas: global público/legado, shell y q-ui con adaptadores. Cargar las
   hojas en `admin.html:13–25` no activa todas las reglas: contrastar clases/cascada.
3. Repetidos14px literales: cambiar `--q-texto-sm` no cambia POS/Analítica locales,
   títulos por ID, `.btn` o `.campo`. No basta cambiar una variable.
4. El diseño conserva descripciones históricas («solo Recetas», «no existe escala
   tokenizada»); el código actual ya tiene más consumidores y tokens de espacio.
   Se añade aclaración de vigencia, sin repetir DOC-002-B.
5. Mínimos1100/1400, envoltura indiscriminada y acciones1col son problemas
   distintos. Proponer nowrap **solo** para códigos, fechas/estados breves y
   cifras; envolver nombres/notas y mantener scroll horizontal accesible.
   No truncar información sin alternativa.
6. POS conserva bloques original/FIX-01/FIX-02: aumentos/overrides y media90
   anulada por100; tablero de tarjetas conserva CSS aunque actuales usa tabla.
   No borrar reglas sin verificar consumidores.
7. Scroll intencional en sidebar/nav, catálogo/categorías/ticket, modales/cuerpos,
   tablas y laterales sticky. `body overflow-x:hidden` puede ocultar desbordamiento
   exterior: no se comprobó que ocurra ni cuántas barras son visibles.
   No quitar scroll a costa de ocultar acciones/foco.
8. HTML solicita Inter400/500/600/700 y Playfair600/700. Pesos intermedios o
   heredados no prueban variantes cargadas; jerarquizar con600/700/color/posición.
9. SVG20/stroke1.7 y badges son reutilizables; conviven Unicode y superficies
   40/44/48, no geometría única. Conservar etiquetas y objetivos accesibles.

## 4. Propuesta QENTE-UI-FINAL — pendiente de aprobación

Referencia manual del propietario: mejor distribución al80 %. Es evidencia
cualitativa transversal, no aceptación de cada módulo ni orden de multiplicar
todo por0.8. Sin CSS zoom, transformaciones globales ni cambios de html/vitrina.

### Escala inicial a evaluar, no implementada

| Rol | Candidato | Evaluación frente al código |
|---|---|---|
| Título principal |22px| Shell27.2–35.2: reducción mayor a10–15 %; evaluar encabezados duplicados |
| Formulario |18px| Cerca del POS18.4; reduce modal compartido22.4 |
| Sección |14px| Núcleo18 y analítica15: reducción no uniforme |
| General / etiquetas / campos / botones / tablas |13px| 14→13 es−7.14 %; body16→13 es−18.75 %. No aplicar10–15 % universalmente |
| Secundario |12px| Ya existe12; no reducir ayudas11–12 ni gráficos9 indiscriminadamente |
| Precio destacado |16px| Cercano a POS16.8; no tratarlo como texto ordinario |
| Total principal |24px| POS ya24; indicador núcleo32 no tiene por qué igualar todo total |

Referencias solicitadas: tipografía10–15 %; botones/campos, espacios, cabecera,
sidebar, navegación y tarjetas15–20 %; filas15–25 %; iconos10–15 %. Son
**orientativas**, no aprobación de cada valor. Ejemplos a contrastar: cabecera
80→64–68; sidebar236→190–200; controles44→36–38; padding20→16–17;
iconos20→17–18 con objetivo de interacción mayor. No reaplicar reducciones a
componentes ya compactos ni reducir indiscriminadamente objetivos táctiles.

### Estrategia centralizada

1. Confirmar alcance, resolución y recorridos manuales al100 %, con capturas80 %
   orientativas. Priorizar funciones MVP; auditoría no autoriza FINAL.
2. Mapear consumidores/especificidad y consolidar **en el núcleo existente**:
   roles tipográficos/LH, mínimos/paddings de controles, filas/superficies e
   icono/objetivo. Shell conserva `--admin-*`. No hoja paralela de overrides.
3. Shell y títulos duplicados primero; q-ui y adaptadores legados administrativos
   después. No compactar `styles.css` global afectando vitrina: alcance admin.
4. Tablas: padding/LH y acciones horizontales con wrap contextual; columnas
   compactas específicas, no nowrap universal. Preservar filtros/búsqueda,
   páginas de diez donde corresponda y precisión económica.
5. Tarjetas/POS: imagen/cuerpo/gap y proporción catálogo/pedido juntos; no
   estrechar pedido hasta provocar más saltos. Homologar pasos circulares26px
   de Compras/POS como componente compartido, sin rehacer controladores.
6. Lotes por módulo, retirar solo overrides sustituidos demostrablemente.
   Preservar identidad, semántica, foco, skeleton de cargas reales, feedback,
   notificaciones, microanimaciones/movimiento reducido.
7. Validar manualmente por propietario: escritorio100 %, pantalla baja, móvil,
   teclado/foco, textos largos, códigos/fechas/estados, acciones, scroll/tablas,
   modales/etapas y carga/vacío/error. Aceptación por lote, no por valor CSS.

## 5. Estado funcional recuperable

Inspección estática contrastada con informes. «Técnica previa» es evidencia
registrada, no prueba repetida. Sin aceptación integral ni despliegue reciente
demostrado para estas entregas.

| Ámbito | Implementado realmente | Evidencia / pendiente |
|---|---|---|
| Ventas/POS | Catálogo/presentaciones reales, borrador en memoria, tres etapas/revisión | Sintaxis previa; manual/aceptación pendientes. Registro POS persistente no implementado |
| Pedidos actuales | Lee `/admin/pedidos`; tabla/filtros/detalle/pago separado | Acciones nuevas entrega/cancelación/finalización pendientes |
| Persistencia pedidos/ventas | **Existen** tablas y POST legado `/api/pedidos` condicionado a `pedidosPublicos`; consulta y PATCH de estado legado | No equivale al POS moderno con presentaciones/pagos/snapshots; no se consultó/activó DB/config remota |
| Cobros | Formulario/revisión temporal | No pago/venta financiero nuevo; no inferir deuda/pago de campos ausentes |
| Caja | UI principal, apertura/movimientos/cierre de revisión | Sin sesiones/saldo/movimientos efectivos integrados |
| Comprobante interno | Plantilla no tributaria no emitida | PDF/impresión pendientes de operación confirmada; sin SUNAT |
| Complementos | CRUD/versiones/estados SQLite, migración y resolver/previsión | Prueba aislada previa satisfactoria en FIX-02; no reaplicada. Migración operativa/aceptación sin evidencia |
| Consumo inventario | Recepciones Compras, mermas/ajustes operativos existentes; previsión receta/servicio | Consumo/reserva por venta/reversión pendientes; previsión no mueve stock/CPP |
| Costos históricos | CPP actual, movimientos y snapshots de recepción existentes | No historial analítico íntegro ni costo histórico por venta; no reconstruir con CPP actual |
| Usuarios/roles | QENTE-010 demo en memoria/matriz ficticia identificada | Sintaxis previa; sin cuentas nuevas, persistencia ni permisos efectivos; manual pendiente |
| Configuración | Demo por ocho secciones/vista previa local | No aplica preferencias a producción/autenticación; manual pendiente |
| Reportes | 011-A: diez secciones, gráfico/tabla compartidos, GET parciales actuales/período según fuente | Técnica estática previa, no cifras verificadas contra DB; agregados/series/comparaciones/exportación pendientes |
| Dashboard | 012-A base ejecutiva, adaptadores de resúmenes/alertas Inventario/Compras y accesos | Ocho KPI sin integración económica; lecturas/manual pendientes; 012-B no ejecutado |

Fuentes: `public/js/ventas.js`, `server/routes/{pedidos,admin}.js`,
`server/services/complementos.js`, `public/js/{usuarios,configuracion-demo}.js`,
`public/js/analitica/{adaptadores,controlador}.js` e informes recientes.
No declarar inexistente toda persistencia de pedidos porque el POS no registra;
no tomar «ingresos» del resumen legado como cobro real.

## 6. Continuidad PRE-CLEAN

- Última implementación:011-A/012-A local sin commit, técnica estática documentada,
  aceptación pendiente. Última intervención terminada ahora:UI-AUD-001
  **documental**. No queda corrección visual en ejecución.
- Trabajo local: lista Git del §1 más este informe; conservar tras `/clean`.
  No commit/stash/reset/restore/clean automático. 009-FIX-02/010 ya tienen
  commits locales; publicación remota no inspeccionada.
- Aprobado: identidad, separación operativo/analítico, etapas, no datos
  operativos ficticios, desconocido≠cero, objetivo de densidad transversal al100 %
  sin zoom global. Valores candidatos aún propuestos.
- Observación manual nueva: preferencia80 %, encabezado/sidebar grandes,
  scroll, tipografía/espacios inconsistentes, filas/acciones/tarjetas grandes.
  No acepta 009/010/011/012. Se conserva la evidencia favorable **parcial** de
  Compras ya registrada en el estado.
- INC-002/INC-002-FIX-01 y seguimientos continúan abiertos según estado §5.
  No reabrir diagnósticos de infraestructura ni cerrar incidencias. Hallazgos
  visuales quedan aquí pendientes de corrección autorizada.
- Prioridad MVP recomendada, **a confirmar**: validar Compras/entregas recientes;
  acordar contrato persistente Ventas/pedidos/cobros/caja, costo histórico,
  consumo/reversiones y comprobante. Después011-B abastecimiento,011-C comercial,
  012-B ejecutivo según fuentes. Usuarios/Configuración efectivos requieren otro
  alcance; hoy se permiten demostrativos. Bases visuales no completan el MVP.
- Próxima acción inmediata: revisión del diagnóstico y autorización del
  propietario. UI-FINAL puede planificarse por lotes sin desplazar dependencias
  funcionales ni cambiar automáticamente el orden aprobado.
- Recuperación mínima: AGENTS → ESTADO_PROYECTO → este informe → diseño/plan.
  Para funcionalidad, solo informe009-FIX-02,010 u011-A/012-A correspondiente y
  secciones pertinentes de REGLAS/ARQUITECTURA/PRUEBAS. No cargar histórico ni
  repetir DOC-002-B. `/clean` no ejecutado.

## 7. Límites y comprobaciones de esta intervención

Solo lectura/búsquedas y Git log/show/diff/status; modificaciones Markdown.
Sin CSS/HTML/JS/backend, DB, migración, servidor, tests, navegador, automatización,
commits/push/despliegues ni `/clean`. Revisión del diff documental para comprobar
alcance y ausencia de secretos; no se registran credenciales ni datos operativos.
`git diff --check`: sin errores de espacios; solo avisos de normalización LF/CRLF.
El estado final conserva las mismas rutas de código modificadas/sin seguimiento
que al inicio; la nueva ruta de esta intervención es únicamente este Markdown.

Pintado real, alto de filas/tarjetas, cascada completa por estado, fuentes
descargadas, barras visibles, contraste y legibilidad al100 % quedan pendientes
de revisión manual. No se garantiza equivalencia exacta al80 %.
