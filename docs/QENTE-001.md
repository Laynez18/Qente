# QENTE-001 — Vitrina y acceso administrativo

> **Actualización:** el login del navegador por token descrito aquí fue reemplazado
> por usuario, contraseña y sesiones. Consulta [QENTE-002 — Login del
> superadministrador](QENTE-002.md) para la operación actual. Este documento conserva
> el diagnóstico y las decisiones de la etapa de vitrina.

## Diagnóstico y decisión de alcance

- Frontend estático con módulos ES en `public/`; Express CommonJS en `server/`.
- SQLite nativo: `productos`, `pedidos`, `pedido_items`, `mensajes`. No se cambia el esquema.
- Carrito persistente en `public/js/carrito.js`; apertura y checkout en `app.js`;
  botones de compra en `home.js` y `menu.js`, estructura HTML en portada y menú.
- El catálogo comparte productos con administración, pero no necesita crear pedidos.
- El pie de ambas páginas ya tenía un enlace funcional a `/admin.html`: se conserva sin duplicarlo.
- `/admin.html` contiene login y panel. Valida el token guardado antes de mostrar el panel;
  no requiere una nueva ruta de login. `/admin` también sirve el mismo HTML.
- Existían un token de respaldo conocido, una credencial visible en el login y un
  `PATCH /api/pedidos/:id/estado` sin autorización. Se corrigen sin reconstruir autenticación.

## Operación

1. Copiar `.env.example` a `.env` si no existe, sin sobrescribir una configuración propia.
2. Generar un secreto: `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
3. Asignarlo a `ADMIN_TOKEN` y mantener `PEDIDOS_PUBLICOS=false`.
4. Reiniciar con `npm start`; abrir `/admin.html` e ingresar el token privado.

Sin `ADMIN_TOKEN`, el sitio sigue disponible y las operaciones administrativas devuelven 503.
El token no se entrega mediante `/api/configuracion` ni se imprime en el login.
Una credencial válida guardada permite entrar directamente; «Salir» la borra del navegador.
Esto es persistencia de una credencial, **no una sesión de servidor con caducidad**.

## Desactivación y reactivación

La única fuente de activación es `config.pedidosPublicos`, derivada de
`PEDIDOS_PUBLICOS === 'true'`; su valor por omisión es falso.

- `POST /api/pedidos` devuelve 403 cuando está desactivado, incluso con token administrativo.
- `GET /api/configuracion` publica solo `{ pedidosPublicos }`, sin caché.
- La interfaz oculta carrito y checkout por defecto mediante CSS. Los módulos consultan
  la configuración antes de habilitarlos; un fallo de red deja las compras desactivadas.
- Los productos se siguen mostrando con precio, categoría y disponibilidad.
- No se borran implementaciones, tablas, registros ni carritos guardados.
- La consulta individual `GET /api/pedidos/:id` se conserva; la gestión administrativa
  sigue disponible con token. El cambio de estado ahora exige autorización.

Para reactivar: establecer `PEDIDOS_PUBLICOS=true`, reiniciar el servidor y recargar
las páginas abiertas. Regresan botones, carrito y checkout, sin reconstrucción.
Los textos comerciales se mantienen neutrales y no requieren cambios.

## Verificación

`npm run test:qente-001` inicia servidores propios sobre una base temporal y usa un
token aleatorio; requiere Chrome (ruta Windows predeterminada o variable `CHROME_PATH`).
No usa ni limpia `data/qente.db`.

Cobertura automatizada:
- Bloqueo de creación con y sin token; consulta del pedido histórico.
- Rechazo sin token y con token inválido de ocho operaciones administrativas,
  incluidas creación/edición/borrado de productos y cambio de estado.
- Cambio de estado autorizado y lectura administrativa de pedidos.
- Catálogo, búsqueda, categorías, ocultación de compras, menú móvil y contacto.
- Enlace del pie, login, acceso con credencial guardada, salida y ausencia de
  errores de consola/página en el recorrido de vitrina y administración.
- Reactivación de botones, carrito, formulario y creación vía API.
- Bloqueo administrativo sin secreto configurado y conservación de registros en
  la base aislada entre reinicios.

Resultados ejecutados con Node 24.20.0 y Chrome local:
- `npm run test:qente-001`: todos los grupos aprobados.
- Suites históricas sobre servidores y bases temporales independientes:
  modo vitrina, **7 API + 26 UI** aprobadas; modo reactivado,
  **9 API + 37 UI** aprobadas, incluida confirmación de pedido en navegador.
- Node emite una advertencia de detección de módulos ES al importar `api.js` desde
  los tests históricos; no es un error de consola del navegador. No se cambia el
  tipo de módulos del backend para silenciarla.
- El primer intento de la nueva prueba necesitó esperar la animación del carrito;
  tras corregir la sincronización, la ejecución completa pasó.

Los tests históricos `npm test` siguen necesitando un servidor separado y datos
sembrados. Cargan `.env`, usan `PORT` y `ADMIN_TOKEN`; omiten flujos de compra en modo
vitrina. No ejecutar `npm run limpiar` sobre datos reales: borra todos los pedidos y mensajes.

## Archivos intervenidos

| Archivo | Motivo |
|---|---|
| `server/config.js` | Opción central de pedidos y eliminación del secreto de respaldo |
| `server/index.js` | Exponer únicamente el indicador público de pedidos |
| `server/routes/pedidos.js` | Bloquear creación en modo vitrina y autorizar cambio de estado |
| `server/middleware/admin.js` | Denegar operaciones si no hay secreto configurado |
| `public/js/configuracion.js` (nuevo) | Consultar indicador y habilitar UI solo con respuesta afirmativa |
| `public/js/app.js` | Bloquear apertura y confirmación de checkout desactivado |
| `public/js/carrito.js` | Bloquear agregado y envío desactivados, conservando persistencia |
| `public/js/home.js`, `public/js/menu.js` | Omitir botones de compra; mostrar disponibilidad |
| `public/css/menu.css` | Ocultar carrito y checkout antes de cargar JavaScript |
| `public/index.html`, `public/menu.html` | Sustituir invitaciones a comprar por textos de vitrina |
| `public/admin.html` | Quitar credencial pública; conservar login y panel |
| `.env.example` | Secreto sin valor y pedidos desactivados |
| `test/e2e.js`, `test/frontend.js` | Respetar modo vitrina y configuración administrativa privada |
| `test/qente-001.js` (nuevo) | Regresión aislada con servidores y base temporales |
| `package.json` | Comando `test:qente-001` |
| `README.md`, `AGENTS.md` | Actualizar operación y evitar instrucciones obsoletas |
| `docs/QENTE-001.md` (nuevo) | Informe, reactivación y riesgos |

No se modifica el enlace del pie porque ya era funcional. No se modifica `api.js`,
el esquema SQLite, la implementación de gestión administrativa ni los registros del negocio.

## Endpoints afectados y conservados

| Endpoint | Resultado |
|---|---|
| `GET /api/configuracion` | Nuevo; solo publica el indicador de pedidos |
| `POST /api/pedidos` | 403 por defecto; implementación original disponible al reactivar |
| `PATCH /api/pedidos/:id/estado` | Ahora exige token; 401 sin token, 403 con token inválido |
| `/api/admin/*` y cambio de estado | 503 sin `ADMIN_TOKEN`; mantienen Bearer si está configurado |
| `GET /api/pedidos/:id` | Conservado sin cambios |
| Catálogo, categorías y contacto | Conservados y probados |

## Seguridad y pendientes

- Se conserva el token Bearer compartido y su almacenamiento en `localStorage`:
  no hay usuarios, roles, caducidad, revocación individual ni auditoría.
- Un secreto fuerte y HTTPS son requisitos operativos; no se ha configurado un
  despliegue ni certificado. No se añade limitación de intentos en este ticket.
- Si antes se usaba el secreto predeterminado publicado, hay que rotarlo. No se
  modifica automáticamente `.env` ni se introduce otra credencial de respaldo.
- La consulta pública por ID conserva datos personales del pedido y permite
  enumeración; se documenta como riesgo pendiente, sin cambiar el contrato aquí.
- El HTML administrativo es descargable, como antes; no contiene registros ni
  credenciales. La seguridad de operaciones y datos reside en la autorización API,
  no en ocultar elementos del DOM.
- La prueba de conservación comprueba la base aislada; la base del negocio no se abre
  ni se inspecciona. La ausencia de cambios de esquema se verifica por lectura del diff.
- Usuarios, sesiones seguras, roles y otras reformas estructurales requieren una
  intervención autorizada aparte.
