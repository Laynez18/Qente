# QENTE-003 — Estructura básica del panel administrativo

> Etapa histórica. La navegación vigente de diez módulos y la reubicación de
> Productos/Pedidos se describen en [QENTE-003-A](QENTE-003-A.md). El inventario
> funcional posterior a esta etapa se conserva según [QENTE-004-B](QENTE-004-B.md).

## Cambios realizados

- Encabezado persistente de ancho completo con logotipo existente, nombre QENTE,
  turno «sin definir», notificaciones «no disponibles» e icono de cuenta.
- Usuario y rol obtenidos de la respuesta del login o de la sesión restaurada;
  se muestran mediante `textContent`. `superadmin` se presenta como «Superadministrador».
- Sidebar con iconos y siete módulos: Dashboard, Inventario, Proveedores, Compras,
  Usuarios y roles, Reportes y Configuración.
- Módulo activo resaltado y marcado con `aria-current`; título actualizado al navegar.
- Dashboard como vista inicial y seis contenedores explícitamente pendientes de desarrollo.
- «Cerrar sesión» en la parte inferior de la sidebar, conectado al cierre existente.
- Adaptación a pantallas pequeñas: la navegación lateral pasa encima del contenido.

## Archivos intervenidos

| Archivo | Cambio |
|---|---|
| `public/admin.html` | Encabezado, sidebar, contenedores y accesos a herramientas anteriores |
| `public/css/admin.css` | Estilos exclusivos del panel y adaptación responsive |
| `public/js/admin.js` | Navegación de módulos y herramientas; presentación de usuario y rol |
| `docs/QENTE-003.md` | Este resumen |

## Ubicación de las funcionalidades anteriores

Se conservan dentro de **Dashboard → Herramientas existentes**:

- **Resumen:** métricas existentes, pedidos recientes y actualización periódica.
- **Productos:** listado, creación, edición, eliminación, disponibilidad y destacados.
- **Pedidos:** listado, detalle y cambios de estado.
- **Mensajes:** consulta y eliminación.

El botón «Ver todos» del resumen sigue abriendo Pedidos. Se conserva el modal
de productos. Inventario permanece como contenedor: no se convierte la gestión
de productos existente en un nuevo sistema de inventario.

## Decisiones y alcance

- Se reutilizan favicon, tipografías, paleta y componentes existentes. Los iconos
  de navegación son SVG locales incluidos en el HTML, sin bibliotecas adicionales.
- No se facilitó un enlace o archivo de Figma en esta intervención; se siguió
  la distribución descrita: encabezado superior, sidebar y contenido.
- Navegación dentro de la misma página, sin nuevas rutas. Al iniciar o recargar
  una sesión válida se vuelve al Dashboard.
- No se modificaron backend, base de datos, endpoints ni mecanismos de autenticación.
  Solo se utiliza la información de sesión que ya devolvía QENTE-002.
- No se modificó la vitrina, ni se añadieron indicadores, formularios o lógica
  de negocio. No se hicieron commits ni despliegues.

## Verificación, pendientes y limitaciones

- `node --check public/js/admin.js`: correcto.
- HTML: revisión estática de etiquetas equilibradas e IDs únicos.
- CSS: 55 reglas aceptadas por el parser de Chrome, sin cargar el panel ni iniciar
  el servidor.
- Revisión del enlace estático entre módulos, contenedores, herramientas anteriores
  y llamadas existentes a login, consulta de sesión y logout.
- No se crearon pruebas automatizadas nuevas ni se ejecutaron suites de regresión.
- Las comprobaciones visuales, navegación e inicio/cierre de sesión quedan a cargo
  del propietario, según lo solicitado.
- Pendientes: desarrollo de los seis módulos nuevos, turnos, notificaciones y
  contraste visual con el prototipo de Figma cuando esté disponible.

## QENTE-003-FIX-01 — Integración del login

- **Incidencia:** se reportó que Entrar no abría el panel ni mostraba errores o
  validaciones. Se comparó el código con QENTE-002 (`f22141b`).
- **Diagnóstico:** los IDs, el botón `submit`, el endpoint y las referencias del
  Dashboard coinciden. Una inspección local de inicialización confirmó un listener
  `submit`, un botón habilitado y sin superposición, y ningún error de JavaScript.
  No se reprodujo el bloqueo global reportado ni se demostró un fallo del backend.
- **Causa comprobada del feedback incompleto:** el manejador terminaba con un
  `return` ante campos vacíos sin marcarlos ni enfocarlos; la validación nativa
  podía impedir que se ejecutara ese manejador. Además, la limpieza de
  `localStorage`, anterior al registro del evento, podía abortar la inicialización
  si el navegador rechazaba el acceso. Esto último es un riesgo identificado,
  no una causa confirmada del bloqueo observado por el propietario.
- **Corrección:** validación explícita con mensajes por campo, marcado accesible
  y foco en el primer campo vacío; mensaje visible para rechazos del servidor y
  otro para errores de conexión; bloqueo de solicitudes duplicadas y restitución
  del botón al terminar. La limpieza del token antiguo ya no puede interrumpir el
  login. Se mantiene el paso de la sesión recibida a `mostrarPanel(admin)` y se
  separan los errores de presentación del Dashboard de los de autenticación.
- **Archivos:** `public/admin.html`, `public/js/admin.js`,
  `public/css/admin.css` y este documento. `public/js/api.js` no necesitó cambios.
- **Verificación:** inspección técnica de inicialización sin servidor ni envío de
  credenciales, revisión de referencias y comprobación de sintaxis. Sin nuevas
  pruebas automatizadas, suites, cambios de backend, base de datos o credenciales.
  La validación funcional queda a cargo del propietario. Si persiste el bloqueo
  global, se necesitan los errores de Consola y la respuesta de `/api/auth/login`
  en Red del navegador afectado, sin compartir contraseña ni cookies.

### Seguimiento — `admin.js:19`, lectura de `value` sobre `null`

- La línea reportada coincide con la versión antigua (`7eccd29`):
  `document.getElementById('token').value.trim()`. El selector `#token` devuelve
  `null` porque el HTML actual utiliza `#usuario` y `#password`.
  En el archivo actual, la línea 19 no lee `value`: la traza indica una versión
  de JavaScript distinta de la revisada, compatible con caché o archivos antiguos
  servidos. No se ha inspeccionado la respuesta del navegador afectado.
- Corrección mínima: versionar la URL de `admin.js` en `admin.html` y la importación
  de `api.js` para solicitar los módulos actuales, sin restaurar el login por token.
- Revisados `#form-login`, `#usuario`, `#password`, `#login-error` y el botón
  `type="submit"`: coinciden con el HTML actual. Se conservan los mensajes de error,
  la validación, el marcado y el foco del primer campo vacío.
- Archivos de esta corrección: `public/admin.html`, `public/js/admin.js` y este
  documento. Sin cambios de backend, base de datos, diseño o autenticación.
  No se crearon ni ejecutaron pruebas automatizadas; validación funcional manual.
- Para comprobarlo manualmente, recargar la página sin caché (`Ctrl+Shift+R`):
  el HTML también podría estar almacenado. En Red debe aparecer
  `admin.js?v=qente-003-fix-01`. Si aún aparece `#token` en el script recibido,
  se está sirviendo una versión antigua y hay que revisar qué archivos se publicaron.

## Adecuación visual del login

- Vista a altura completa con columnas 52% / 48%: fotografía de café con capa
  oscura, marca, descripción y tres elementos informativos a la izquierda;
  formulario sobre gris `#D7D7D7` a la derecha.
- Se reutiliza el logotipo existente. No había fotografías locales; se agregó
  `public/img/login-cafe.jpg`, descargada de
  [Unsplash (archivo de origen)](https://images.unsplash.com/photo-1495474472287-4d71bcdd2085)
  ([licencia](https://unsplash.com/license)). Se sirve localmente, sin consultas
  a Unsplash al abrir el login.
- Campos con iconos, botón `#753C3C` con flecha, espacio para errores y leyenda
  de seguridad inferior. En móvil se oculta la columna informativa.
- Se conservan IDs, submit, validaciones, mensajes, bloqueo de envíos duplicados
  y transición al Dashboard. El único ajuste de JavaScript es actualizar el
  texto dentro de un span del botón para conservar la flecha durante y después
  del estado de carga.
- Archivos: `public/admin.html`, `public/css/admin.css`, `public/js/admin.js`,
  `public/img/login-cafe.jpg` y este documento. URLs de CSS y script versionadas
  para evitar recursos antiguos en caché.
- Sin cambios de dashboard, sidebar, autenticación, backend, base de datos o
  vitrina. Sin dependencias, pruebas automatizadas, suites, commits ni despliegues.
  Las comprobaciones visuales y funcionales quedan a cargo del propietario.
