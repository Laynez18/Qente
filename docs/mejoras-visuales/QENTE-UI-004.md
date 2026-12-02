# QENTE-UI-004 — Núcleo visual de plantillas compartidas

2026-12-02. **Núcleo visual/documental implementado junto con UI-002** por
autorización del propietario. No declarar UI-004 completo: controladores,
skeletons, cargas dinámicas y adopciones por módulo no forman parte de esta entrega.
Validación manual pendiente; sin nuevos módulos, pantallas de muestra o datos simulados.

Base: [componentes disponibles](QENTE-UI-002.md),
[diseño vigente](DISENO_VISUAL.md), [plan](PLAN_IMPLEMENTACION.md).
Las estructuras siguientes son **HTML de referencia, no archivos ejecutables ni
un motor de plantillas**. Los comentarios indican dónde el gestor existente
inserta datos reales con `textContent`/nodos seguros. No copiar IDs entre instancias.
Conectar eventos/ARIA y contratos del módulo cuando se autorice cada adopción;
un botón de ejemplo sin handler no es una operación implementada.

## 1. Gestión y listado

```html
<section class="q-ui" aria-labelledby="gestion-titulo">
  <header class="q-encabezado">
    <div><h2 class="q-encabezado__titulo" id="gestion-titulo">Gestión</h2>
      <p class="q-encabezado__descripcion"><!-- Descripción de la responsabilidad real --></p></div>
    <button class="q-btn q-btn--principal" type="button">Agregar registro</button>
  </header>
  <form class="q-filtros">
    <div class="q-campo"><label class="q-etiqueta" for="gestion-busqueda">Buscar</label>
      <input class="q-control" id="gestion-busqueda" name="q" type="search"></div>
    <!-- Selectores propios con label, nombre y valores reales -->
    <div class="q-acciones"><button class="q-btn q-btn--principal" type="submit">Filtrar</button>
      <button class="q-btn" type="button">Limpiar filtros</button></div>
  </form>
  <div class="q-tabla-contenedor" role="region" aria-label="Listado" tabindex="0">
    <table class="q-tabla">
      <caption><!-- Ámbito del listado --></caption>
      <thead><tr><th scope="col">Registro</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
      <tbody><!-- Filas reales; vacío, error y carga se distinguen por el gestor --></tbody>
    </table>
  </div>
  <nav class="q-paginacion" aria-label="Paginación del listado">
    <span class="q-contador" role="status">Sin datos cargados.</span>
    <div class="q-paginacion__paginas">
      <button class="q-btn" type="button" disabled>Anterior</button>
      <!-- Página actual/total y números con aria-current="page", o selector etiquetado -->
      <button class="q-btn" type="button" disabled>Siguiente</button>
    </div>
  </nav>
</section>
```

El gestor conserva 10 por página, filtra antes de paginar y vuelve a página1 al
aplicar/limpiar. El CSS no escucha submits ni pagina datos. Selección alternativa:

```html
<!-- Insertar dentro de un contenedor .q-ui; valores/números reales del gestor -->
<div class="q-paginacion__paginas">
  <label class="q-etiqueta" for="gestion-pagina">Página</label>
  <select class="q-control" id="gestion-pagina"><!-- opciones de páginas --></select>
</div>
```

## 2. Catálogo comercial

Usar gestión/listado con columnas del contrato comercial, no duplicar productos:

```html
<div class="q-ui">
  <div class="q-tabla-contenedor" role="region" aria-label="Catálogo comercial" tabindex="0">
    <table class="q-tabla">
      <caption>Presentaciones y datos comerciales</caption>
      <thead><tr><th scope="col">Producto</th><th scope="col">Presentaciones</th>
        <th scope="col">Precio</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
      <tbody><!-- El gestor crea solo las filas de la página actual.
        En la celda de producto: .q-miniatura con img real lazy/async,
        o marcador accesible si falta/falla; nombre y descripción.
        Precio real con .q-importe; estado textual con .q-estado y tono.
        Acciones agrupadas en .q-acciones. --></tbody>
    </table>
  </div>
</div>
```

No insertar URLs/miniaturas de ejemplo ni cambiar formatos de precio/costo.
La plantilla no convierte la vitrina en panel ni exige imagen para Inventario.

## 3. Formulario / modal

Puede utilizarse como formulario en página, sin obligar a envolver todo en modal:

```html
<dialog class="q-ui q-modal" aria-labelledby="edicion-titulo">
  <div class="q-modal__encabezado">
    <h2 class="q-modal__titulo" id="edicion-titulo">Editar registro</h2>
    <button class="q-cierre" type="button" aria-label="Cerrar edición">✕</button>
  </div>
  <form id="edicion-form" class="q-formulario">
    <div class="q-modal__contenido">
      <div class="q-grupo">
        <div class="q-campo">
          <label class="q-etiqueta" for="edicion-nombre">Nombre *</label>
          <input class="q-control" id="edicion-nombre" required aria-describedby="edicion-ayuda">
          <small class="q-campo__ayuda" id="edicion-ayuda">Campo obligatorio.</small>
          <!-- En error: aria-invalid="true", describir también el mensaje asociado -->
        </div>
        <!-- q-campo con input type=number, select o textarea según el módulo.
             readonly se identifica como solo lectura; disabled no sustituye readonly. -->
      </div>
      <!-- Error de operación inline con role=alert, sin borrar el borrador -->
    </div>
    <div class="q-modal__pie">
      <button class="q-btn" type="button">Cancelar</button>
      <button class="q-btn q-btn--principal" type="submit">Guardar</button>
    </div>
  </form>
</dialog>
```

Solo estilo de modal: el consumidor mantiene su apertura, cierre, foco, confirmación
y limpieza. No migrar overlays existentes copiando este ejemplo. Ocupado:
`disabled` + `aria-busy` + texto «Guardando…», con bloqueo en el gestor.
Si hay edición paginada de 5 elementos, conservar el arreglo/borrador completo;
Cancelar, X y Escape llaman al mismo cierre cuando el módulo adopte ese patrón.
No crear un segundo sistema de confirmaciones.

## 4. Gestión de categorías

Conservar `categorias.js` y su ámbito comercial/inventario. Estructura adaptable:

```html
<section class="q-ui" aria-labelledby="categorias-ref-titulo">
  <h2 class="q-panel__titulo" id="categorias-ref-titulo">Categorías</h2>
  <form class="q-formulario">
    <div class="q-campo"><label class="q-etiqueta" for="categorias-ref-nombre">Nombre *</label>
      <input class="q-control" id="categorias-ref-nombre" required></div>
    <div class="q-formulario__acciones">
      <button class="q-btn" type="button">Cancelar edición</button>
      <button class="q-btn q-btn--principal" type="submit">Guardar nombre</button>
    </div>
  </form>
  <div class="q-tabla-contenedor">
    <table class="q-tabla"><caption><!-- Ámbito real del catálogo --></caption>
      <thead><tr><th scope="col">Nombre</th><th scope="col">Estado</th>
        <th scope="col">Asociados activos</th><th scope="col">Acciones</th></tr></thead>
      <tbody><!-- Datos del gestor compartido; Editar/Desactivar/Reactivar --></tbody>
    </table>
  </div>
</section>
```

La adaptación futura usa los IDs/eventos vigentes, no los IDs ilustrativos.
No mezclar catálogos ni crear gestor nuevo. Las restricciones comerciales no se
deducen de la etiqueta visual de estado.

## 5. Detalle de registro

```html
<section class="q-ui" aria-labelledby="detalle-titulo">
  <div class="q-panel">
    <h2 class="q-panel__titulo" id="detalle-titulo">Detalle</h2>
    <dl class="q-detalle"><!-- Cada dato real: div con dt (etiqueta) y dd (valor).
      Unknown explícito; cantidades/importes con q-cifras, no inputs falsamente editables. --></dl>
    <div class="q-acciones"><!-- Acciones autorizadas del registro --></div>
  </div>
</section>
```

Datos históricos y costos actuales no se confunden. Un bloque lateral/sticky es
específico del módulo y de la resolución; no se impone como plantilla universal.

## 6. Historial operativo

```html
<section class="q-ui" aria-labelledby="historial-ref-titulo">
  <h2 class="q-panel__titulo" id="historial-ref-titulo">Historial de operaciones</h2>
  <form class="q-filtros">
    <div class="q-campo"><label class="q-etiqueta" for="historial-ref-desde">Desde</label>
      <input class="q-control" type="date" name="desde" id="historial-ref-desde"></div>
    <div class="q-campo"><label class="q-etiqueta" for="historial-ref-hasta">Hasta</label>
      <input class="q-control" type="date" name="hasta" id="historial-ref-hasta"></div>
    <!-- Selectores reales de artículo/tipo, semántica UTC/local del módulo -->
    <div class="q-acciones"><button class="q-btn q-btn--principal" type="submit">Filtrar</button>
      <button class="q-btn" type="button">Limpiar filtros</button></div>
  </form>
  <div class="q-tabla-contenedor" role="region" aria-label="Historial" tabindex="0">
    <table class="q-tabla"><caption><!-- Ámbito y orden reales --></caption>
      <thead><tr><th scope="col">Fecha</th><th scope="col">Registro</th>
        <th scope="col">Operación</th><th scope="col">Responsable</th></tr></thead>
      <tbody><!-- Registros históricos reales sin acciones de borrado --></tbody>
    </table>
  </div>
  <!-- q-paginacion: 10 principales según contrato vigente -->
</section>
```

No cambiar fechas, orden, auditabilidad ni reglas de integridad para adaptar estilos.

## 7. Indicadores

```html
<div class="q-ui q-indicadores">
  <article class="q-indicador q-tono--info">
    <span class="q-indicador__icono">
      <svg class="q-icono" aria-hidden="true"><use href="#icon-reportes"></use></svg>
    </span>
    <div><h3 class="q-indicador__etiqueta"><!-- Etiqueta real --></h3>
      <strong class="q-indicador__valor"><!-- Valor real o — mientras no está disponible --></strong>
      <small class="q-indicador__ayuda"><!-- Ámbito/período del indicador --></small></div>
  </article>
</div>
```

Variación `.q-indicadores--cuatro` para distribución 4/2/1, ya consumida por Recetas.
Color no significa valor por sí solo: etiqueta e icono explícitos. Sin skeleton ni
estadísticas de ejemplo; no convertir ausencia de datos en cero.

## 8. Reportes (solo estructura, módulo no implementado)

```html
<section class="q-ui" aria-labelledby="reportes-ref-titulo">
  <header class="q-encabezado"><div>
    <h2 class="q-encabezado__titulo" id="reportes-ref-titulo">Reportes</h2>
    <p class="q-encabezado__descripcion"><!-- Alcance autorizado del reporte --></p>
  </div></header>
  <!-- q-filtros: período/dimensiones reales cuando exista el módulo -->
  <!-- q-indicadores: solo datos disponibles y calculados por su autoridad -->
  <section class="q-panel" aria-label="Estado de implementación">
    <p class="q-ayuda">Funcionalidad pendiente de implementación.</p>
  </section>
  <!-- Tablas/gráficos solo cuando se aprueben y existan datos, no simulaciones -->
</section>
```

Esta referencia no se agrega al panel ni implementa Reportes, exportaciones o gráficos.

## Estado, dependencias y trabajo restante

- Implementado: CSS compartido de UI-002 y estas ocho composiciones documentales.
  Consumidor ejecutable real: únicamente encabezado/indicadores de Recetas.
- No implementado: nuevas utilidades JS, controladores, gestores de filtros/páginas,
  skeletons, notificaciones, animaciones o adaptación completa de las ocho plantillas.
  Ningún ejemplo altera el modelo ni exige distribución idéntica a todos los módulos.
- Dependencias actuales: tokens/fuentes globales, CSS administrativos heredados y
  sprite en admin.html. No crear pantalla de showcase o framework interno.
- Validación: revisión estática de referencias/estructura; sin pruebas renderizadas
  ni funcionales. Propietario validará adopciones concretas y accesibilidad.
- Próximo trabajo solo con autorización: resto de UI-004 según consumidores reales
  y UI-003/005/006/007. Consultar estas plantillas antes de crear estilos propios.
