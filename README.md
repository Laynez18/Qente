# ☕ Qente — MVP de alta fidelidad visual para cafeterías

> **Continuidad y operación vigente:** leer [AGENTS.md](AGENTS.md),
> [Estado del proyecto](docs/ESTADO_PROYECTO.md),
> [Reglas de negocio](docs/REGLAS_NEGOCIO.md) y
> [Arquitectura](docs/ARQUITECTURA.md). Las secciones históricas de este README
> no sustituyen las reglas actuales de bajas lógicas, presentaciones,
> migraciones e inicialización protegida de producción. Node mínimo: **22.13+**.
> El fix de persistencia está preparado localmente; su configuración en Railway
> y la supervivencia de datos entre despliegues siguen pendientes de verificar.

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
es **admin / admin** (rol `superadmin`). Antes del primer arranque público, configura
`ADMIN_USUARIO` y `ADMIN_PASSWORD` con credenciales privadas en Railway o `.env`.
Se crean solo si no existe ningún administrador: cambiar estas variables después
no reemplaza la contraseña de una cuenta existente.

La contraseña se guarda con scrypt y sal aleatoria. Las sesiones duran 8 horas,
se almacenan en SQLite y usan una cookie HttpOnly (Secure en producción).
El dashboard existente se abre tras iniciar sesión; no hay registro público.

`ADMIN_TOKEN` sigue siendo opcional para integraciones con la API, no para el login
del navegador. Sin sesión ni token configurado, la API administrativa devuelve 503.

**Railway:** monta un volumen persistente, por ejemplo en `/data`, configura
`DB_PATH=/data/qente.db` y `NODE_ENV=production`, y utiliza HTTPS.
Sin volumen se pueden perder cuentas, sesiones y datos al redesplegar.

**Modo actual:** vitrina digital, sin pedidos públicos. Consulta [QENTE-001](docs/QENTE-001.md)
para la configuración, reactivación y limitaciones de seguridad.

> En Windows, si PowerShell bloquea los scripts de npm, usa `npm.cmd install` y `npm.cmd start`.

---

## 🧩 Qué hace el prototipo

### Para el cliente
- **Portada** con hero, valores, destacados cargados desde la base de datos, historia, horarios, ubicación y formulario de contacto.
- **Menú completo** con filtros por categoría, buscador en vivo y precios en soles.
- **Carrito, checkout y confirmación:** implementación conservada, desactivada en modo vitrina.

### Para el dueño (panel `/admin`)
- **Resumen** con métricas: productos, disponibles, pedidos, pendientes, ingresos y mensajes.
- **CRUD de productos**: crear, editar, eliminar, activar/desactivar y marcar como destacado.
- **Gestión de pedidos**: ver detalle de cada pedido y cambiar su estado (pendiente → preparando → listo → entregado / cancelado).
- **Mensajes de contacto**: leer y eliminar.
- **Auto-refresco** del resumen cada 60 segundos.

---

## 🗂️ Estructura

```
Qente/
├── package.json
├── .env.example              # Plantilla de configuración
├── server/
│   ├── index.js              # Servidor Express + middlewares
│   ├── config.js             # Configuración (.env)
│   ├── db.js                 # Conexión SQLite + esquema
│   ├── seed.js               # Datos iniciales del menú
│   ├── middleware/admin.js   # Protección por token
│   └── routes/
│       ├── productos.js      # API pública del menú
│       ├── pedidos.js        # Creación y estado de pedidos
│       ├── mensajes.js       # Formulario de contacto
│       └── admin.js          # API protegida del panel
├── public/                   # ← Frontend
│   ├── index.html
│   ├── menu.html
│   ├── admin.html
│   ├── css/
│   │   ├── styles.css        # Sistema de diseño
│   │   └── menu.css          # Menú, carrito y admin
│   ├── js/
│   │   ├── api.js            # Capa HTTP
│   │   ├── util.js           # Utilidades compartidas
│   │   ├── app.js            # Header, carrito, checkout, contacto
│   │   ├── home.js           # Lógica de la portada
│   │   ├── menu.js           # Lógica del menú
│   │   ├── carrito.js        # Estado del carrito
│   │   └── admin.js          # Lógica del panel
│   └── img/
├── test/                     # Pruebas automatizadas
│   ├── e2e.js                # Pruebas de la API
│   ├── frontend.js           # Pruebas en navegador real
│   └── limpiar.js            # Limpieza de datos de prueba
└── data/qente.db             # Se crea solo (ignorada por git)
```

---

## 🔌 API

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

> `seed.js` solo inserta si la tabla está vacía. Para empezar de cero, borra `data/qente.db` y vuelve a ejecutar `npm start`.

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
| `npm run limpiar` | Borra los datos de prueba de la base |

### Pruebas

El proyecto trae dos suites que verifican que todo funciona de verdad:

Para `npm test`, inicia primero el servidor con la misma configuración (`PORT`, `ADMIN_TOKEN`)
que los tests; ambos cargan `.env`. Usa una base desechable mediante `DB_PATH`, no datos del
negocio. Las pruebas de compra se ejecutan solo si el servidor habilita `PEDIDOS_PUBLICOS=true`.
`npm run test:qente-001` usa base temporal y token aleatorio propios, sin necesitar configurar `.env`.

- **`test/e2e.js`** — ejecuta el módulo real `public/js/api.js` contra el servidor y comprueba la API: listado, filtros, creación de pedidos, cálculo de total en el servidor, CRUD del admin y rechazo de tokens inválidos.
- **`test/frontend.js`** — abre Chrome headless y recorre las tres páginas: renderizado del menú, filtros, buscador, flujo completo de pedido (agregar → carrito → checkout → confirmación), login del admin, creación de productos, cambio de estados y diseño responsive en móvil. Además falla si hay **cualquier error de consola**.

Las capturas de pantalla de la suite de interfaz se guardan en `test/capturas/`.

> La suite de interfaz necesita Chrome instalado. Se usa el Chrome del sistema, no se descarga ningún navegador.

---

## 📦 Dependencias

| Dependencia | Para qué |
|---|---|
| `express` | Servidor HTTP y rutas |
| `puppeteer-core` | Solo para las pruebas de interfaz (devDependency) |

La base de datos usa el módulo nativo `node:sqlite` (disponible desde Node 22.5),
así que no hay compilación nativa ni dependencias de base de datos que instalar.

**Requisito para las dependencias bloqueadas:** Node.js 22.12 o superior.

---

## 🚀 Próximos pasos (si se convierte en producto real)

- [x] Login administrativo con contraseñas hasheadas (scrypt) y sesiones
- [ ] Pasarela de pagos (Culqi, Mercado Pago, Yape)
- [ ] Notificaciones por WhatsApp (API de Twilio o WhatsApp Business)
- [ ] Historial de pedidos por cliente
- [ ] Migrar de SQLite a PostgreSQL para multi-sucursal
- [ ] Fotografías reales en `public/img/` y campo `imagen` por producto
- [ ] Impresión de tickets en la cocina
