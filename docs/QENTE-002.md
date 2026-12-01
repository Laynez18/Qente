# QENTE-002 — Login del superadministrador

## Qué se hizo

Se habilitó el inicio de sesión en `/admin.html` con **usuario y contraseña**,
en lugar del token que solicitaba antes la página.

El alcance fue conectar el login con el backend y guardar la cuenta y sus
sesiones en SQLite. **No se creó un dashboard nuevo**: al entrar se muestra
el resumen del panel que ya existía, dentro de la misma página.

Las instrucciones de este documento reemplazan la parte de autenticación por
token del navegador descrita en [QENTE-001](QENTE-001.md).

## Cómo usarlo

1. Iniciar el servidor con `npm start` (`npm.cmd start` en Windows si es necesario).
2. Abrir `/admin.html`.
3. Ingresar las credenciales iniciales, si no se configuraron otras:
   - **Usuario:** `admin`
   - **Contraseña:** `admin`
4. Se abre el resumen del dashboard existente.
5. Al recargar, la sesión sigue activa mientras no haya vencido.
6. El botón **Salir** invalida la sesión en el servidor y elimina su cookie.

El formulario muestra errores de acceso y deshabilita el botón mientras verifica
las credenciales. Si no puede cerrar la sesión por un fallo de conexión, avisa:
no presenta un cierre exitoso que no haya confirmado el servidor.

## Base de datos

Se reutiliza la base SQLite indicada por `DB_PATH`. No se agregó otro motor ni
una dependencia de base de datos.

Se incorporaron dos tablas nuevas mediante `CREATE TABLE IF NOT EXISTS`:

| Tabla | Qué almacena |
|---|---|
| `administradores` | ID, usuario único, hash de contraseña, sal, rol y fecha de creación |
| `sesiones_admin` | Hash del identificador de sesión, administrador relacionado y vencimiento |

La cuenta inicial tiene el rol `superadmin`. Por ahora es el único rol admitido:
no se implementaron gestión de usuarios ni distintos niveles de permisos.

Al iniciar el servidor, se crea la cuenta **solo si no existe ningún administrador**.
Los reinicios y despliegues no sobrescriben una cuenta existente.
Las tablas y registros de productos, pedidos y mensajes se conservan.

## Cómo funciona el acceso

1. El navegador envía usuario y contraseña a `POST /api/auth/login`.
2. El backend busca al administrador y comprueba la contraseña.
3. Si es correcta, genera un identificador aleatorio de sesión y guarda su hash
   en SQLite, con una vigencia fija de **8 horas**.
4. El navegador recibe el identificador en una cookie llamada `qente_sesion`.
5. Esa cookie acompaña las consultas administrativas del mismo sitio.
6. El middleware valida la sesión antes de autorizar el acceso a los datos.

Al cargar `admin.html`, el frontend consulta la sesión y solo muestra el dashboard
si el servidor confirma que está activa. La protección real está en la API:
no depende únicamente de ocultar elementos HTML.

### Endpoints incorporados

| Método | Ruta | Resultado |
|---|---|---|
| `POST` | `/api/auth/login` | Valida `{ "usuario": "...", "password": "..." }`, crea la sesión y devuelve ID, usuario y rol |
| `GET` | `/api/auth/sesion` | Devuelve ID, usuario y rol, o `null` si no existe una sesión válida |
| `POST` | `/api/auth/logout` | Invalida la sesión actual y elimina su cookie |

Los POST de autenticación requieren `Content-Type: application/json`.
Las respuestas de autenticación y de la API administrativa utilizan `Cache-Control: no-store`.

## Medidas de seguridad

- **Contraseñas:** hash scrypt con una sal aleatoria por cuenta; no se guardan en texto plano.
- **Sesiones:** identificadores aleatorios; SQLite guarda únicamente su hash.
- **Cookie:** `HttpOnly` para impedir su lectura desde JavaScript y `SameSite=Strict`
  para restringir su envío entre sitios. En producción también utiliza `Secure`.
- **Origen:** se rechazan orígenes ajenos en autenticación y en operaciones de
  escritura autorizadas por sesión.
- **Intentos:** máximo 5 intentos por IP en una ventana de 15 minutos.
  Un acceso exitoso reinicia el contador de esa IP.
- **Errores:** un acceso incorrecto no revela si falló el usuario o la contraseña.
- **SQL:** consultas parametrizadas.
- **Compatibilidad:** sigue protegida la ruta
  `PATCH /api/pedidos/:id/estado`, aunque esté fuera de `/api/admin`.

El panel deja de guardar el token administrativo en `localStorage` y elimina
la clave antigua `qente_token` al cargar.

### Qué pasa con `ADMIN_TOKEN`

Se conserva como alternativa para integraciones que ya utilicen
`Authorization: Bearer <token>`. No es necesario para entrar con usuario y contraseña.

Sin sesión válida ni token configurado, la API administrativa conserva la respuesta
503 para accesos sin credencial. Una cookie de sesión con formato válido pero
vencida o invalidada recibe 401, permitiendo que el panel solicite entrar de nuevo.

## Configuración y Railway

Antes del **primer arranque con una base sin administradores**, se pueden definir:

```env
ADMIN_USUARIO=admin
ADMIN_PASSWORD=una-contrasena-larga-y-privada
```

Si no se definen, se crea `admin/admin`, tal como se solicitó.
**Estas credenciales son débiles y no deben mantenerse en una web pública.**

Cambiar `ADMIN_PASSWORD` después de crear la cuenta **no cambia la contraseña
guardada**. En esta entrega no se implementaron pantalla ni comando de cambio
o recuperación de contraseña. No se debe borrar la base del negocio para
recrear la cuenta.

Para Railway:

1. Desplegar los archivos modificados; estos cambios no se publicaron automáticamente.
2. Usar Node.js 22.12 o superior.
3. Montar un volumen persistente, por ejemplo en `/data`.
4. Configurar `DB_PATH=/data/qente.db`, apuntando a la base que se desea usar.
   Cambiar la ruta no copia una base anterior: si tiene datos, hay que conservarlos
   y trasladarlos mediante un procedimiento separado.
5. Definir `NODE_ENV=production` y utilizar el dominio HTTPS.
6. Configurar las credenciales iniciales privadas antes del primer arranque.

En producción, Express confía en un proxy frontal para reconocer el HTTPS de
Railway y validar el origen. Sin volumen persistente pueden perderse cuentas,
sesiones y demás datos al reemplazar el contenedor.

## Archivos principales

| Archivo | Cambio |
|---|---|
| `server/db.js` | Tablas de administradores y sesiones, sin borrar datos existentes |
| `server/config.js` | Variables `ADMIN_USUARIO` y `ADMIN_PASSWORD` |
| `server/auth.js` | Creación inicial de cuenta, contraseñas, sesiones, cookies y validación de origen |
| `server/routes/auth.js` | Endpoints de login, sesión y logout; límite de intentos |
| `server/middleware/admin.js` | Autorización por sesión, manteniendo compatibilidad con el token |
| `server/index.js` | Registro de rutas, creación inicial de cuenta y configuración del proxy |
| `public/admin.html` | Formulario de usuario y contraseña, y mensajes de error |
| `public/js/admin.js` | Login, apertura del panel, restauración y cierre de sesión |
| `public/js/api.js` | Llamadas HTTP de autenticación centralizadas |
| `test/auth.js` | Pruebas aisladas de autenticación y navegador |
| `test/frontend.js`, `test/qente-001.js` | Adaptación del login de las pruebas existentes |
| `package.json` | Comando `npm run test:auth` |
| `README.md` | Instrucciones de acceso, seguridad y despliegue |

Los cambios que ya existían en `.env.example` no fueron sobrescritos.

## Verificación realizada

Se utilizaron servidores y bases desechables, sin ejecutar limpieza sobre datos
del negocio.

- `npm.cmd run test:auth`: aprobado. Incluye credenciales incorrectas y correctas,
  cookies, hashes, autorización, origen, rotación de sesión, reinicio del servidor,
  expiración, logout, límite de intentos y configuración HTTPS detrás del proxy.
  También verifica login, dashboard, recarga, salida y ancho móvil en Chrome.
- `npm.cmd run test:qente-001`: aprobado. Conserva vitrina, autorización, pedidos,
  reactivación y navegación del panel.
- Suites API e interfaz existentes, con servidor separado y base desechable:
  **9 pruebas API y 37 pruebas de interfaz aprobadas**.

Las pruebas en navegador usan Chrome local; `test:auth` admite `CHROME_PATH`.
Para las suites existentes, mantener servidor y pruebas con la misma configuración
y una cuenta inicial correspondiente a `ADMIN_USUARIO` y `ADMIN_PASSWORD`.

## Límites de esta entrega

- No se agregó registro público, gestión de administradores, recuperación de
  contraseña ni autenticación de dos factores.
- No se desarrollaron nuevos módulos del dashboard.
- El límite por IP se guarda en memoria y se reinicia con el proceso; no se
  comparte entre múltiples instancias.
- Las sesiones vencen a las 8 horas desde su creación; no se renuevan por actividad.
- La verificación se hizo localmente; falta desplegar y comprobar el entorno real de Railway.
