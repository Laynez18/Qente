# ☕ Qente — MVP de alta fidelidad visual para cafeterías

> **Continuidad y operación vigente:** leer [AGENTS.md](AGENTS.md),
> [Estado del proyecto](docs/ESTADO_PROYECTO.md),
> [Reglas de negocio](docs/REGLAS_NEGOCIO.md),
> [Arquitectura](docs/ARQUITECTURA.md) y [Pruebas](docs/PRUEBAS.md).
> Las secciones históricas de este README no sustituyen las reglas actuales de
> bajas lógicas, presentaciones, migraciones e inicialización protegida de
> producción. Node mínimo: **22.13+**. El propietario confirmó la persistencia
> de datos en QENTE-006; la configuración exacta de Railway y su volumen no se
> verificaron en DOC-002-B.

Cafetería de especialidad en **Nasca, Perú**. MVP de gestión integral sobre la
vitrina existente, priorizando diseño y UX; frontend
en HTML/CSS/JS puro y backend Node.js + Express + SQLite.

---

## ⚡ Puesta en marcha

```bash
npm install
npm start
```

Y listo. Abre en el navegador:

| Dirección | Qué es |
|---|---|
| http://localhost:3000 | Sitio web de la cafetería |
| http://localhost:3000/menu.html | Menú completo con carrito |
| http://localhost:3000/admin.html | Panel de administración |

**Acceso administrativo:** abre `/admin.html` e inicia sesión. La cuenta inicial
se crea con `ADMIN_USUARIO` y `ADMIN_PASSWORD`; si no se configuran, se usa el
acceso inicial temporal descrito en `.env.example`. Antes del primer arranque
público, configura credenciales privadas fuertes en Railway o `.env`.
Se crean solo si no existe ningún administrador: cambiar estas variables después
no reemplaza la contraseña de una cuenta existente.

La contraseña se guarda con scrypt y sal aleatoria. Las sesiones duran 8 horas,
se almacenan en SQLite y usan una cookie HttpOnly (Secure en producción).
El dashboard existente se abre tras iniciar sesión; no hay registro público.

`ADMIN_TOKEN` sigue siendo opcional para integraciones con la API, no para el login
del navegador. Sin sesión ni token configurado, la API administrativa devuelve 503.

**Railway:** la persistencia remota fue confirmada por el propietario en
QENTE-006, pero la configuración exacta de volumen y `DB_PATH` no se verificó en
DOC-002-B. La configuración objetivo sigue siendo un volumen persistente en
`/data`, `DB_PATH=/data/qente.db`, `NODE_ENV=production` y HTTPS. Sin volumen se
pueden perder cuentas, sesiones y datos al redesplegar. No asumir que la
inicialización autorizada en QENTE-DOC-001 ya se ejecutó.

**Modo actual:** vitrina digital, sin pedidos públicos. Consulta [QENTE-001](docs/implementaciones/QENTE-001.md)
para la configuración, reactivación y limitaciones de seguridad.

> En Windows, si PowerShell bloquea los scripts de npm, usa `npm.cmd install` y `npm.cmd start`.

---

## 🧩 Qué hace el prototipo

### Para el cliente
- **Portada** con hero, valores, destacados desde la base de datos, historia,
  horarios, ubicación y formulario de contacto.
- **Menú completo** con filtros por categoría, buscador en vivo y precios en soles.
- **Carrito, checkout y confirmación:** implementación conservada, desactivada en
  modo vitrina. Los pedidos públicos no están habilitados por defecto.

### Para el dueño (panel `/admin`)
- **Login y navegación** con diez módulos administrativos; la presencia de una
  opción en el menú no demuestra que el módulo esté implementado.
- **Productos, Inventario, Recetas, Proveedores y Compras** tienen implementación
  local y validaciones manuales pendientes, según sus informes.
- **Ventas** cuenta con un diseño visual local (QENTE-009-A); no registra ventas,
  pagos, Caja ni consumo de stock todavía.
- **Usuarios y roles, Reportes y Configuración** siguen como contenedores pendientes.
- La descripción detallada y el estado de aceptación están en
  [docs/ESTADO_PROYECTO.md](docs/ESTADO_PROYECTO.md).

---

## 🗂️ Estructura

```
Qente/
├── AGENTS.md                 # Guía permanente para agentes
├── README.md
├── docs/                     # Estado, arquitectura, reglas, pruebas e informes
├── public/                   # Vitrina y panel administrativo
├── server/                   # Express, SQLite, rutas, servicios y migraciones
├── scripts/                  # Inicialización y respaldo explícitos
├── test/                     # Comprobaciones técnicas e históricos
└── data/                     # Datos locales ignorados por Git
```

La estructura detallada y las responsabilidades de cada archivo están en
[docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) §2.

---

## 🔌 API

> **Resumen histórico/parcial.** Esta tabla describe la API inicial de la vitrina
> y no sustituye los contratos vigentes. Los endpoints administrativos actuales
> incluyen Productos, Inventario, Recetas, Proveedores y Compras; consultar
> [ARQUITECTURA.md](docs/ARQUITECTURA.md) y el informe del módulo correspondiente.
> Las bajas de catálogo son lógicas: no se eliminan físicamente registros con historia.

### Pública

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/productos` | Lista productos. Acepta `?categoria=`, `?q=`, `?destacado=1` |
| `GET` | `/api/productos/categorias` | Categorías con su conteo |
| `GET` | `/api/productos/:id` | Un producto |
| `POST` | `/api/pedidos` | Crea un pedido |
| `GET` | `/api/pedidos/:id` | Consulta un pedido por código |
| `POST` | `/api/mensajes` | Envía un mensaje de contacto |

### Autenticación

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/auth/login` | JSON `{ "usuario": "...", "password": "..." }`; establece cookie de sesión |
| `GET` | `/api/auth/sesion` | Usuario autenticado o `null`, sin datos de contraseña |
| `POST` | `/api/auth/logout` | Requiere Content-Type JSON; invalida sesión y elimina cookie |

Login: máximo 5 intentos por IP en 15 minutos (contador en memoria, se reinicia
con el proceso; pensado para una sola instancia). Las peticiones del navegador
se validan contra el mismo origen.

### Administración (sesión por cookie o `Authorization: Bearer <token>`)

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/admin/resumen` | Métricas del panel |
| `GET` | `/api/admin/pedidos` | Todos los pedidos con items |
| `PATCH` | `/api/pedidos/:id/estado` | Cambia el estado del pedido (requiere token) |
| `GET` | `/api/admin/mensajes` | Lista los mensajes |
| `DELETE` | `/api/admin/mensajes/:id` | Elimina un mensaje |
| `POST` | `/api/admin/productos` | Crea un producto |
| `PUT` | `/api/admin/productos/:id` | Actualiza un producto |
| `DELETE` | `/api/admin/productos/:id` | Elimina un producto |

---

## 🔒 Decisiones de seguridad

- **El total se recalcula siempre en el servidor.** El cliente envía solo `producto_id` y `cantidad`; los precios salen de la base de datos. Nunca se confía en el precio que viaja desde el navegador.
- **El token del admin se compara con `crypto.timingSafeEqual`** para evitar ataques de temporización.
- **Consultas SQL parametrizadas** en todas las rutas — sin concatenación de strings.
- **Transacciones SQLite** para pedidos: si falla un item, no se crea el pedido a medias.
- **Límite de 100 KB** en el cuerpo de las peticiones JSON.

El panel usa sesiones con vencimiento y contraseñas protegidas con scrypt.
El token privado se conserva únicamente como alternativa para integraciones.
Usa HTTPS y credenciales fuertes en producción; `admin/admin` es solo un acceso inicial temporal.

---

## 🎨 Paleta de colores

| Variable | Color | Uso |
|---|---|---|
| `--cafe` | `#6f4e37` | Botones principales, encabezados de tabla |
| `--cafe-oscuro` | `#4a3225` | Hover de botones, secciones oscuras |
| `--cafe-humo` | `#d7c4b3` | Detalles, bordes, acentos |
| `--blanco` | `#ffffff` | Fondos generales de página |
| `--crema` | `#faf7f2` | Secciones alternas |
| `--negro` | `#1c1917` | Texto sobre fondo claro |

**Regla de contraste:** texto **blanco** sobre fondos café, texto **negro** sobre fondos claros.

---

## 📝 Personalización

### Cambiar los datos del negocio
Edita `server/config.js`:

```js
negocio: {
  nombre: 'Qente',
  ciudad: 'Nasca, Perú',
  direccion: 'Av. Los Incas 245, Nasca',
  telefono: '+51 9 999 999 999',
  email: 'hola@qente.pe',
  horario: 'Lun a Dom · 7:00 AM – 10:00 PM',
}
```

Después actualiza a mano los mismos datos en `public/index.html` y `public/menu.html`.

### Cambiar el menú
Los productos se gestionan **desde el panel** (`/admin.html`). Para cambiar los datos iniciales y resetear la base:

```bash
npm run seed
```

> `seed.js` solo inserta si la tabla está vacía y no actualiza productos existentes.
> **No borrar una base operativa para “resetear”.** Para desarrollo, usa una
> `DB_PATH` temporal aislada; la creación o inicialización de una base nueva
> requiere procedimiento explícito y autorización (ver `docs/ARQUITECTURA.md`).

### Cambiar el token del admin
Copia `.env.example` a `.env` y cambia `ADMIN_TOKEN`:

```bash
copy .env.example .env
```

Genera un token privado, por ejemplo con `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
No lo publiques ni lo agregues al código. Reinicia el servidor después de cambiar `.env`.

### Cambiar los colores
Todo está en variables CSS al inicio de `public/css/styles.css`.

---

## 🛠️ Scripts

| Comando | Qué hace |
|---|---|
| `npm start` | Inicia el servidor |
| `npm run dev` | Inicia con recarga automática (`node --watch`) |
| `npm run seed` | Inserta los datos iniciales del menú |
| `npm test` | Corre las pruebas de API y de interfaz |
| `npm run test:api` | Solo pruebas de API (`test/e2e.js`) |
| `npm run test:ui` | Solo pruebas de navegador (`test/frontend.js`) |
| `npm run test:qente-001` | Regresión aislada de vitrina, autorización y reactivación; inicia sus propios servidores |
| `npm run test:auth` | Login, cookies, sesiones, seguridad y persistencia con base aislada |
| `npm run limpiar` | Destructivo; solo base temporal aislada (ver docs/PRUEBAS.md) |

### Pruebas

La política vigente, el aislamiento obligatorio, los scripts existentes y las
restricciones sobre pruebas destructivas están en
[docs/PRUEBAS.md](docs/PRUEBAS.md). La validación funcional y visual es
principalmente manual por el propietario; no ejecutar suites generales, UI o E2E
por rutina. `npm run limpiar` es destructivo y solo puede usarse sobre una base
temporal aislada, nunca sobre datos operativos.

> Los scripts descritos aquí y en la tabla son históricos: su existencia no es
> una orden de ejecución. No usar producción como fixture.

---

## 📦 Dependencias

| Dependencia | Para qué |
|---|---|
| `express` | Servidor HTTP y rutas |
| `puppeteer-core` | Solo para las pruebas de interfaz (devDependency) |

La base de datos usa el módulo nativo `node:sqlite`, así que no hay compilación
nativa ni dependencias de base de datos que instalar. El módulo existe desde
Node 22.5, pero el proyecto exige **Node.js 22.13+** por `package.json` y por
`DatabaseSync.function()`; los mínimos antiguos de 22.5/22.12 no son válidos.

---

## 🚀 Próximos pasos (si se convierte en producto real)

- [x] Login administrativo con contraseñas hasheadas (scrypt) y sesiones
- [ ] Pasarela de pagos (Culqi, Mercado Pago, Yape)
- [ ] Notificaciones por WhatsApp (API de Twilio o WhatsApp Business)
- [ ] Historial de pedidos por cliente
- [ ] PostgreSQL para multi-sucursal (pospuesto; SQLite es el motor actual y no hay plan autorizado)
- [ ] Fotografías reales en `public/img/` y campo `imagen` por producto
- [ ] Impresión de tickets en la cocina
