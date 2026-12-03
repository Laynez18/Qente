# QENTE-010 — Usuarios, roles y Configuración demostrativos

2026-12-03. **Autorizado e implementado localmente; aceptación visual/funcional
manual pendiente.** Alcance demostrativo para la versión actual del MVP.

## Entrega

- Usuarios/Roles: pestañas, indicadores globales dinámicos, tabla con iniciales,
  nombre/usuario/rol/estado/acciones, búsqueda local inmediata, filtros, limpieza,
  contador y páginas de diez. Tres usuarios claramente ficticios como ejemplos;
  no se consultan ni representan las cuentas administrativas reales.
- Formulario independiente `dialog` amplio/compacto para crear, editar y consultar
  usuarios; correo/teléfono opcionales, validaciones y unicidad de usuario dentro
  de la demostración. Activación/desactivación con confirmación, sin contraseñas.
- Roles iniciales Administrador/Barista/Encargado; creación, edición de nombre/
  descripción, activación, usuarios asociados y matriz de permisos para los diez
  módulos. Acciones pertinentes, selección individual/por módulo/general,
  limpieza, contador, guardar/cancelar con confirmación si hay cambios.
  No asignar roles inactivos a nuevos usuarios ni activar usuarios con rol
  inactivo. Desactivar un rol exige desactivar o reasignar antes sus usuarios
  activos. Los usuarios inactivos pueden conservar la asociación histórica
  temporal a un rol inactivo.
- Configuración: navegación lateral General, Operaciones, Métodos de pago,
  Inventario, Notificaciones, Apariencia, Seguridad y Sistema; guardado/cancelación
  por sección, validaciones y marca de borradores sin guardar. Navegar conserva
  tanto los valores guardados en memoria como los borradores de otras secciones.
- Identidad Qente con su marca tipográfica actual de la vitrina (☕ Qente);
  razón social/RUC/dirección/contactos no verificados vacíos, sin inventar empresa.
  Moneda PEN y zona America/Lima. Caja principal única de solo lectura;
  atención mesa/llevar y cobro antes/después contemplados visualmente.
- Métodos Efectivo/Yape/Plin/Tarjeta, avisos de existencias/notificaciones,
  preferencias de seguridad y apariencia solo demostrativos. Apariencia tiene
  vista previa local de densidad/animación/ayudas, sin temas ni estilos globales.
- Sistema muestra tecnologías del proyecto y versión **declarada** 1.0.0 en
  package.json, no versión remota certificada. Respaldar/restaurar/mantenimiento
  son controles pendientes deshabilitados, sin ejecutar ninguna operación.

## Aislamiento y componentes

Estado central simple separado del render/eventos/validaciones en cada módulo,
sin API, almacenamiento del navegador, backend ni persistencia definitiva.
Los datos sobreviven a navegación interna, no a recarga. Pulsar Salir reinicia
solo estas demostraciones, sin intervenir el logout/autenticación; no existe
sincronización ni integración con identidades reales.
No ingresar información sensible. Guardados/toasts identifican explícitamente
el carácter demostrativo; permisos/preferencias no se aplican a otros módulos.

Reutiliza `.q-ui`, paneles/indicadores/tablas/controles/botones/tonos/foco,
`q-interactivo`, modal animado, `crearEstado` y toast compartidos.
Solo CSS acotado para distribución, iniciales, matriz y vista previa.
No skeletons ni demoras: todos los datos son síncronos/locales y no hay carga
real que representar. Preferencias de movimiento reducido respetadas.

## Archivos y comprobaciones

- `public/js/usuarios-estado.js`, `public/js/usuarios.js`.
- `public/js/configuracion-estado.js`, `public/js/configuracion-demo.js`.
- `public/js/ui/demo.js`: composición visual mínima para ambos consumidores.
- `public/css/admin-demo.css`: disposición exclusiva de ambos módulos.
- `public/admin.html`, `public/js/admin.js`: contenedores, estilos/importaciones
  y activación desde la navegación existente; autenticación/sesiones intactas.
- Este informe, ESTADO_PROYECTO y PLAN_IMPLEMENTACION: continuidad.

Sintaxis Node de los seis JS nuevos/modificado; `git diff --check` y revisión
estática de aislamiento, IDs, navegación/imports y valores escapados.
Verificado sin cambios en backend/API/Ventas/Inventario/Recetas/vitrina.
Sin servidor, bases, migraciones, pruebas UI/E2E/funcionales automatizadas,
dependencias, consolidación visual global, commits, push o despliegues.
Git limpio al iniciar; cambios locales.

Pendiente manual: alta/edición/consulta, validaciones/duplicados, estados de
usuario/rol, permisos por nivel y cancelación, más de diez usuarios/filtros,
preferencias y borradores entre secciones/módulos, salida/recarga, foco/Escape/
teclado/scroll/móvil/movimiento reducido. Backend, persistencia, seguridad y
permisos efectivos requieren futuras intervenciones autorizadas; no iniciarlos.
