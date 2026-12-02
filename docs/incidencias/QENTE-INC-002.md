# QENTE-INC-002 — Diagnóstico crítico de persistencia

> **Actualización QENTE-006 (2026-12-02):** el propietario confirma que los datos
> se mantienen en almacenamiento persistente de Railway. Esta confirmación
> prevalece sobre la incertidumbre operativa histórica; no se inspeccionó Railway
> ni se cambió infraestructura en 006. No reinicializar/descartar bases actuales
> basándose en la autorización anterior de datos de prueba. Cierre documental
> formal pendiente; no se declara recuperación de archivos antiguos ni se infiere
> aceptación de módulos funcionales. Los pasos siguientes son históricos.

> **Actualización documental QENTE-DOC-001 (2026-12-02):** el propietario autorizó
> descartar los datos actuales de prueba e inicializar una base nueva. No se
> ejecutó esa operación en esta intervención; montaje, inicialización,
> publicación del fix y persistencia entre despliegues siguen sin verificar.
> Esta autorización posterior sustituye el bloqueo de decisión sobre esos datos,
> no la necesidad de coordinar y autorizar acciones de infraestructura.
> Incidencia **abierta**. Continuidad: [Estado del proyecto](../ESTADO_PROYECTO.md).

> Seguimiento: [QENTE-INC-002-FIX-01](QENTE-INC-002-FIX-01.md) prepara las
> protecciones del backend y el procedimiento de traslado. No se modificó Railway
> ni se obtuvo aún el respaldo remoto (SSH bloqueado). Incidencia **abierta**
> hasta preservar/inicializar con autorización y verificar despliegues reales.
> Las descripciones de inicialización y limpieza de este diagnóstico corresponden
> al código anterior al fix; consultar el seguimiento para su evolución.

Fecha: 2026-12-02. Horas del informe en **UTC** (Perú: UTC−5).
Intervención exclusivamente diagnóstica. No se ejecutaron servidores, seeds,
migraciones, restauraciones, pruebas ni cambios de configuración o de registros.
Solo se añade este informe. No se hicieron commits ni despliegues.

**Clasificación:** **confirmado** = observado en archivos, código, API o Railway;
**probable** = inferencia sustentada, sin comprobación directa completa;
**no verificado** = evidencia o acceso insuficiente. Los síntomas del propietario
se identifican como reportados, no como consultas directas a SQLite remoto.

## 1. Síntomas

**Confirmado como reporte del propietario:** inventario vacío, categorías nuevas
ausentes y «Otros» otra vez con su nombre original; desapariciones anteriores
de imágenes y Granos de café. Las altas persistían tras Ctrl+Shift+R.

**Confirmado por consulta pública:** el servicio Qente de Railway devuelve ahora
21 productos activos, ninguno con imagen. Chocolate caliente, ID 13, tiene
`imagen=""`. Todos esos productos tienen `creado_en="2026-12-02 05:02:01"`.
Esto es distinto de la base local, cuyos productos datan de noviembre.

## 2. Inventario de bases encontradas

**Confirmado.** Búsqueda recursiva de `.db`, `.sqlite`, `.sqlite3`, WAL y SHM en:

- Repositorio y `C:\Users\Laynez\Desktop`, incluyendo los directorios anteriores
  de proyectos y `Desktop\UTP\Herramientas` (solo contiene Qente).
- `C:\Users\Laynez\Documents`, `.opencode`, `AppData\Local\opencode`,
  `AppData\Local\Temp\opencode` y directorios temporales con prefijo Qente.
- Búsqueda complementaria de archivos Qente y respaldos `.bak`, `.backup`,
  `.zip`, `.7z`, `.tar`, `.gz` en Downloads, OneDrive, `.local\share\opencode`
  y `.config\opencode`.

Se encontraron **22 bases relacionadas y 14 archivos auxiliares**. No aparecieron
bases Qente `.sqlite`/`.sqlite3` ni otros respaldos Qente en las rutas complementarias.
Se excluyeron archivos de otros proyectos: facturación Bob, AgroFlow/Django y
configuraciones de Minecraft; sus tablas o cabeceras no corresponden a Qente.
No es una búsqueda de todo el disco ni de medios externos.

### 2.1 Rutas absolutas y procedencia

| ID | Ruta absoluta | Clasificación |
|---|---|---|
| D01 | `C:\Users\Laynez\Desktop\UTP\Herramientas\Qente\data\qente.db` | Base local antigua; no es la base remota |
| D02 | `C:\Users\Laynez\Desktop\UTP\Herramientas\Qente\data\backups\qente-pre-005-c-2026-12-02T04-28-03-308Z.db` | Respaldo de D01 |
| D03 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-004-b-CHglSO\integridad.db` | Prueba técnica |
| D04 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-b-DRZYXc\aislada.db` | Prueba B |
| D05 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-b-OdV3Af\aislada.db` | Prueba B |
| D06 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-b-OdV3Af\arranque.db` | Prueba de seed B |
| D07 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-b-zymjx2\aislada.db` | Prueba B |
| D08 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-b-zymjx2\arranque.db` | Prueba de seed B |
| D09 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-c-HUFOzx\aislada.db` | Prueba C, datos sintéticos |
| D10 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-c-HUFOzx\backups\qente-pre-005-c-2026-12-02T04-49-31-416Z-26976.db` | Respaldo de prueba D09 |
| D11 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-c-bloqueada-MQwnoA\base.db` | Prueba de fallo de respaldo |
| D12 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-c-bloqueada-jZrDI4\base.db` | Prueba de fallo de respaldo |
| D13 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-c-copia-FpuB81\backups\qente-pre-005-c-2026-12-02T04-40-29-476Z-40556.db` | Respaldo de copia del legado local |
| D14 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-c-copia-FpuB81\copia.db` | Copia local migrada durante la tarea anterior |
| D15 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-c-ishNuP\aislada.db` | Prueba C, datos sintéticos |
| D16 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-c-ishNuP\arranque.db` | Prueba de seed C |
| D17 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-005-c-ishNuP\backups\qente-pre-005-c-2026-12-02T04-52-10-423Z-39504.db` | Respaldo de prueba D15 |
| D18 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-auth-DTgZmb\auth.db` | Prueba de autenticación |
| D19 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-auth-N61fVq\auth.db` | Prueba de autenticación |
| D20 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-full-ENYCaV\test.db` | Pruebas anteriores |
| D21 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-legacy-dueAjs\false.db` | Prueba de pedidos deshabilitados |
| D22 | `C:\Users\Laynez\AppData\Local\Temp\opencode\qente-legacy-dueAjs\true.db` | Prueba de pedidos habilitados |

Las bases temporales **no son recuperaciones del negocio**: rutas, manifiestos y
fixtures de `test/qente-005-b.js` y `test/qente-005-c.js` documentan su procedencia.
No se identificó otra copia operativa local con los datos recientes.

### 2.2 Metadatos y SHA-256 de los archivos principales

Tamaño en bytes; fecha de modificación del archivo, no fecha del último registro.
En WAL, un principal de 4096 bytes no implica una base vacía.

| ID | Bytes | Modificación UTC | SHA-256 |
|---|---:|---|---|
| D01 | 4096 | 2026-11-10T01:59:14.741Z | `97e8d54f8a7255106f66cf1b213c4a4d7b558d21310b1c2bfedc3d0d526dddda` |
| D02 | 36864 | 2026-12-02T04:28:03.321Z | `f1231b555de6e7753f02186699026229cd9087d71226b570633bfff60099cd54` |
| D03 | 94208 | 2026-12-02T00:47:59.054Z | `f44c7577f88c6f8badf5e86b0cfc30869105819b25fe6247915815cb963b9dfb` |
| D04 | 122880 | 2026-12-02T03:49:36.666Z | `00c2e39ad45dc4577231f764d95f751442b2a823c642c084a82bc650198beb7e` |
| D05 | 122880 | 2026-12-02T03:54:04.883Z | `7f1a2158c6f7075b390e08903047a07be2a4f6219203c1e4bc50fc76319a8404` |
| D06 | 122880 | 2026-12-02T03:54:04.862Z | `999f2a631acb21d5aa0d561123a73deb2b505f623097e2bd22bf1148c974b81b` |
| D07 | 122880 | 2026-12-02T03:59:23.820Z | `43e53f26a7943f3f28434b8948dbb089c9d8c1eb24b067fa87999cf16dd7e96b` |
| D08 | 122880 | 2026-12-02T03:59:23.781Z | `154ca680d0e1f1ef851a6be991b733db2606d4b5394660b6a0a24c2a46203574` |
| D09 | 147456 | 2026-12-02T04:49:33.009Z | `d63198b1a6698027238ab8636c02360ae48603ed8107aebede5e41eca422d38a` |
| D10 | 77824 | 2026-12-02T04:49:31.431Z | `78734a4a9b74753c336f013c1857c65f1ac01bf37a3a3c8cf8db32b0c3f865b1` |
| D11 | 77824 | 2026-12-02T04:52:10.641Z | `f4b075800319fbd98df9d691f7e9a44f8231e43bbfccb073bdb5644831c2fcac` |
| D12 | 77824 | 2026-12-02T04:49:31.635Z | `b2e53613c5a192d43df5bd0e7811009b0c8ade41aa899f02562dac4b9de1b6f3` |
| D13 | 36864 | 2026-12-02T04:40:29.490Z | `242c61684e87bf827406bd66066ea2aa48c652a0c9b6e5c4d4da777c3854e524` |
| D14 | 143360 | 2026-12-02T04:40:29.522Z | `e8b5bc09f67c781e5b69983be282dadc6c1621823ac3ceba504feb707ad5478a` |
| D15 | 147456 | 2026-12-02T04:52:12.152Z | `b122fb59e8f237062daabae5294403425571b24371d2ad243e253ba9f3d667cc` |
| D16 | 143360 | 2026-12-02T04:52:12.136Z | `619b918751b0765b8d660a1bcc581e45f188245a5b55fdc5b1b58e8e37ca6721` |
| D17 | 77824 | 2026-12-02T04:52:10.441Z | `d88d1a454fa8dc7b5f867b4c8db7599daa5850c24e8e787075cea5c071f790a8` |
| D18 | 4096 | 2026-12-01T23:24:42.802Z | `97e8d54f8a7255106f66cf1b213c4a4d7b558d21310b1c2bfedc3d0d526dddda` |
| D19 | 4096 | 2026-12-01T23:23:04.337Z | `97e8d54f8a7255106f66cf1b213c4a4d7b558d21310b1c2bfedc3d0d526dddda` |
| D20 | 4096 | 2026-12-01T23:23:50.580Z | `97e8d54f8a7255106f66cf1b213c4a4d7b558d21310b1c2bfedc3d0d526dddda` |
| D21 | 4096 | 2026-11-26T06:57:38.767Z | `97e8d54f8a7255106f66cf1b213c4a4d7b558d21310b1c2bfedc3d0d526dddda` |
| D22 | 4096 | 2026-11-26T06:57:56.648Z | `97e8d54f8a7255106f66cf1b213c4a4d7b558d21310b1c2bfedc3d0d526dddda` |

### 2.3 Tablas y cantidades leídas incluyendo WAL

Grupos de tablas (excluido `sqlite_sequence`):

- **L**: `mensajes`, `pedido_items`, `pedidos`, `productos`.
- **A**: L + `administradores`, `sesiones_admin`.
- **I**: A + `categorias_insumo`, `insumos`, `unidades_medida`.
- **B**: I + `categorias_producto`, `migraciones_qente`.
- **C**: B + `presentaciones_producto`.
- **F** (fixture previo a C): `categorias_insumo`, `categorias_producto`, `insumos`,
  `migraciones_qente`, `pedido_items`, `pedidos`, `productos`, `unidades_medida`.

`—` significa que la tabla no existe, **no** cero registros.
Imágenes = productos cuyo campo `imagen` no está vacío, sin validar disponibilidad
del recurso. Las cantidades incluyen registros activos e inactivos.

| ID | Tablas | Productos | Con imagen | Insumos | Cat. comerciales | Cat. inventario | Presentaciones | Migraciones: versión y aplicada_en UTC |
|---|---|---:|---:|---:|---:|---:|---:|---|
| D01 | L | 21 | 0 | — | — | — | — | Ninguna |
| D02 | L | 21 | 0 | — | — | — | — | Ninguna |
| D03 | I | 1 | 0 | 0 | — | 6 | — | Ninguna |
| D04 | B | 42 | 2 | 1 | 3 | 4 | — | B: 2026-12-02 03:49:35 |
| D05 | B | 44 | 5 | 1 | 3 | 4 | — | B: 2026-12-02 03:54:03 |
| D06 | B | 21 | 0 | 0 | 4 | 6 | — | B: 2026-12-02 03:54:04 |
| D07 | B | 44 | 5 | 1 | 3 | 4 | — | B: 2026-12-02 03:59:20 |
| D08 | B | 21 | 0 | 0 | 4 | 6 | — | B: 2026-12-02 03:59:23 |
| D09 | C | 44 | 23 | 1 | 2 | 2 | 78 | B/C: 2026-12-02 04:49:31 |
| D10 | F | 23 | 23 | 1 | 2 | 2 | — | B: 2026-12-02 04:49:31 |
| D11 | F | 23 | 23 | 1 | 2 | 2 | — | B: 2026-12-02 04:52:10 |
| D12 | F | 23 | 23 | 1 | 2 | 2 | — | B: 2026-12-02 04:49:31 |
| D13 | L | 21 | 0 | — | — | — | — | Ninguna |
| D14 | C | 21 | 0 | 0 | 4 | 6 | 21 | B/C: 2026-12-02 04:40:29 |
| D15 | C | 44 | 23 | 1 | 2 | 2 | 78 | B/C: 2026-12-02 04:52:10 |
| D16 | C | 21 | 0 | 0 | 4 | 6 | 21 | B/C: 2026-12-02 04:52:12 |
| D17 | F | 23 | 23 | 1 | 2 | 2 | — | B: 2026-12-02 04:52:10 |
| D18 | A | 21 | 0 | — | — | — | — | Ninguna |
| D19 | A | 21 | 0 | — | — | — | — | Ninguna |
| D20 | A | 21 | 0 | — | — | — | — | Ninguna |
| D21 | L | 21 | 0 | — | — | — | — | Ninguna |
| D22 | L | 21 | 0 | — | — | — | — | Ninguna |

B y C en esta columna representan `QENTE-005-B` y `QENTE-005-C`.
La ausencia de un marcador QENTE-004-B no demuestra ausencia de sus tablas:
Inventario se inicializaba directamente desde `server/db.js`.

### 2.4 Archivos WAL/SHM

La ruta absoluta de cada auxiliar es **exactamente la ruta absoluta del ID en
2.1 seguida del sufijo indicado**. No son bases independientes: sus tablas,
conteos y migraciones son los del conjunto correspondiente en 2.3.
No se localizaron otros auxiliares Qente en la enumeración.

| Archivo | Bytes | Modificación UTC observada | SHA-256 |
|---|---:|---|---|
| D01 + `-wal` | 663352 | 2026-11-10T02:31:42.394Z | `c883a9fc5be550563a51d02724b3b79434f3f7c1f4f1e213ef1fb3bb8a3db31b` |
| D01 + `-shm` | 32768 | 2026-12-02T05:17:43.301Z | `8478c5c769869cdae783357c2a4d00a211783a709389587996951728de781398` |
| D02 + `-wal` | 0 | 2026-12-02T04:28:03.327Z | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| D02 + `-shm` | 32768 | 2026-12-02T05:17:43.285Z | `fd4c9fda9cd3f9ae7c962b0ddf37232294d55580e1aa165aa06129b8549389eb` |
| D18 + `-wal` | 238992 | 2026-12-01T23:24:48.108Z | `ce838f3758552083ec7e33f172f3be541ad16e781542e0298c9cad5d7761a951` |
| D18 + `-shm` | 32768 | 2026-12-02T05:17:43.049Z | `9eb5db32a32f180e97450c6e382c3ea9de260dd1bf6757d6a39f713f243d5251` |
| D19 + `-wal` | 238992 | 2026-12-01T23:23:17.710Z | `580a4be246f508b2439053052541f3b983c82682b88ab83955e343cb1edb7032` |
| D19 + `-shm` | 32768 | 2026-12-02T05:17:43.063Z | `3de2321fffa77c53b5996059d535a68d8782fe26912222c1afeee1c0f9842a06` |
| D20 + `-wal` | 280192 | 2026-12-01T23:24:15.120Z | `9c7481d7e4d8dfc32bcead0ead9c5c804d11d90be2f0d6967f3de59cdbc85b53` |
| D20 + `-shm` | 32768 | 2026-12-02T05:17:43.077Z | `1dd078ad491cb7faae8c6eb1b586120f8283e285a582d85b0f0185057f18db37` |
| D21 + `-wal` | 152472 | 2026-11-26T06:57:51.833Z | `35af0794998d43449b341c9530b17848fdd68789beb22cb8f3610f7519c8b6a5` |
| D21 + `-shm` | 32768 | 2026-12-02T05:17:43.091Z | `3b8ca2b10a4ea715f32051e72141e0e73a7d06993ead9853fa2700da27e55ef1` |
| D22 + `-wal` | 222512 | 2026-11-26T06:58:14.963Z | `da12ccbc37f66fd262d941ea0a9e915f9844a5b079d6923d60d0a4a96f0904f2` |
| D22 + `-shm` | 32768 | 2026-12-02T05:17:43.103Z | `a5d83f6adfdd2a8144f6dc7523dd382793130bc80b45a3519f72fb605f866b04` |

Lecturas exclusivamente con `DatabaseSync(..., { readOnly: true })`, sin
importar módulos de la aplicación; consultas SELECT/PRAGMA de inspección.
**Advertencia forense:** SQLite en modo lectura puede actualizar su índice
compartido SHM al abrir WAL. Las fechas SHM observadas coinciden con la inspección;
estos hashes son de una captura durante el diagnóstico, no una prueba de
inmutabilidad de los auxiliares. No se ejecutaron checkpoints ni escrituras de
registros. No debe confundirse el hash del principal con el del estado lógico
completo. Para futuras pericias, preservar primero principal y auxiliares mediante
un procedimiento forense autorizado.

## 3. Base utilizada por la aplicación

### Railway: confirmado por plano de control, logs y API pública

- Proyecto `upbeat-curiosity`, servicio **Qente**, entorno **production**.
- Repositorio desplegado `Laynez18/Qente`, rama `master`.
- Dominio `https://qente-production.up.railway.app`.
- Despliegue actual `66c3b4c1-959d-439e-aef5-9760f52facf4`, commit
  `d6f07dec0dd6715f8a7859b9c275677b9fa88a8a`, «versión 0.7».
- Creado `2026-12-02T05:01:41.807Z`; instancia RUNNING, despliegue SUCCESS.
- Log de arranque: **`Base datos → /app/data/qente.db`**.
- **Cero volúmenes** en el proyecto y en la consulta del servicio/entorno.

**Probable:** este dominio es el que consulta el propietario, por correspondencia
del repositorio, servicio y síntomas. No se inspeccionó su navegador ni se confirmó
personalmente la URL abierta. Si usa otro dominio/entorno, debe contrastarse antes
de cualquier recuperación.

### Local: confirmado, no confundir con Railway

No hay `.env` en la raíz ni se hallaron `.env.local`, `.env.production` o
`.env.development` en raíz y directorios padre revisados. Solo `.env.example`.
En el entorno del diagnóstico no están definidas `DB_PATH` ni `PORT`.
La ruta local por defecto es D01.

Se consultaron procesos Windows y puertos: no apareció un servidor Node Qente
ni un puerto de escucha perteneciente a Node. El proceso Node observado corresponde
al runtime de herramientas de Codex, no a `server/index.js`.
Por tanto, no existe un servidor local Qente activo cuyo directorio de trabajo
pueda identificarse; solo está confirmado el directorio de esta sesión:
`C:\Users\Laynez\Desktop\UTP\Herramientas\Qente`.

## 4. Configuración efectiva de persistencia

**Confirmado en Railway**, consulta filtrada sin publicar credenciales:

| Variable/recurso | Resultado |
|---|---|
| `DB_PATH` | No definida en las variables consultadas del servicio |
| `RAILWAY_VOLUME_MOUNT_PATH` | No definida |
| Volúmenes | Lista vacía |
| `NODE_ENV` | No definida en las variables consultadas |
| `PORT` | No definida en las variables consultadas; el puerto efectivo de proceso no se inspeccionó |
| Builder | Railpack |
| Comando personalizado de inicio | Nulo; el paquete define `npm start` → `node server/index.js` |
| Predeploy configurado | Nulo |
| Réplicas configuradas | Una |

`server/config.js:10-25` carga `.env` de la raíz y usa
`path.resolve(__dirname, '..', DB_PATH || './data/qente.db')`.
Las rutas relativas se resuelven contra **la raíz del proyecto, no contra cwd**.
Una ruta absoluta se respeta.

**Confirmado en código:** `npm start`, `npm run dev` y `node server/index.js`
desde la misma copia del repositorio y con iguales variables seleccionan la misma
base. Cambiar solo cwd no explica bases distintas con la configuración actual.
Sí las seleccionan un `DB_PATH` distinto, otra copia del repositorio o un entorno
remoto distinto. El historial inicial y actual mantienen esta resolución.

`test/limpiar.js` es una excepción: abre `./data/qente.db` contra cwd, ignora
configuración y borra pedidos/items/mensajes y un producto de prueba.
**No se ejecutó.** No explica el vaciado de inventario o categorías.

**Conclusión confirmada de configuración:** `/app/data/qente.db` no está respaldada
por un volumen persistente de Railway. El almacenamiento local de un contenedor
no constituye persistencia entre reemplazos de despliegue.

## 5. Comparación de registros y respaldos

### Local y respaldo solicitado

**Confirmado:** D01 y D02 tienen exactamente las mismas filas en sus cuatro
tablas. `PRAGMA quick_check` devuelve `ok` en ambas.

- 21 productos; todos sin imagen. Chocolate caliente ID 13, creado
  `2026-11-10 02:03:26`, con imagen vacía.
- Cero pedidos, items y mensajes.
- Sin tablas de Inventario, categorías administrables o presentaciones.
- Sin registros operativos recientes del propietario localizables allí.

El manifiesto `D02 + ".json"` identifica explícitamente D01 como origen, fecha
`2026-12-02T04:28:03.334Z`, integridad `ok` y 21 productos.
El hash de productos del manifiesto es
`68fdc95097575b028904e8b07dfba212bee847b475990461f740dc32f2b35371`.
La comparación nueva con `SELECT * ORDER BY id` y JSON de filas produce en
**ambas** bases `66754bbd62fb2d054a57904359233e0f809cc95d6e36cf1d02eb1ff94506d440`.
No se equiparan hashes de serializaciones diferentes: la igualdad se comprobó
usando el mismo procedimiento en ambas bases. El SHA-256 binario figura en 2.2.

D13 es otra instantánea del mismo legado; D14 es su copia migrada, con 21
Individual, sin imágenes ni inventario. Ninguna contiene los registros remotos.

### Hallazgos en fixtures, no datos recuperados

**Confirmado:** D09–D12, D15 y D17 contienen Granos de café ID 7,
stock 3.75, y Chocolate caliente ID 1 con imagen `https://example.com/1.jpg`.
`test/qente-005-c.js:44-47` fabrica expresamente esos datos, incluyendo
`https://example.com/granos.jpg`. **No son las imágenes ni el artículo
recuperados del propietario.**

Las bases B aisladas contienen «Artículo de control» y categorías como
«Café renovado», «Nombre editado», «Categoría libre», «Inventario renombrado»
e «Inventario inactivo». Son datos de las pruebas, no evidencia de categorías
personalizadas del negocio.

«Otros» aparece como categoría inicial en las bases que contienen el catálogo
de inventario correspondiente. No se encontró una copia operativa con el nombre
personalizado reportado.

### Manifiestos restantes

**Confirmado:** los manifiestos de D10, D13 y D17 declaran como origen,
respectivamente, D09, D14 y D15, con integridad `ok` y fechas coherentes con
sus nombres. D10/D17 son respaldos sintéticos; D13 es copia del legado local.
El más reciente cronológicamente es D17, **pero no es un respaldo operativo**.
Ningún respaldo local encontrado contiene los registros operativos más recientes.

### Remoto

**Confirmado por GET público a las 05:21:43Z:** 21 productos activos,
0 con imagen, cuatro categorías visibles: Café, Bebidas frías, Repostería, Combos;
todos creados a las 05:02:01. Son conteos públicos, no un censo de inactivos.

**No verificado directamente:** tablas, SHA-256, tamaño, WAL/SHM, migraciones y
conteos administrativos del SQLite remoto. No se pudo abrir ese archivo.
La variable de integración `ADMIN_TOKEN` no está disponible y no se creó sesión
ni se usaron credenciales por defecto para obtener acceso administrativo.
El inventario vacío y los cambios desaparecidos se apoyan además en el reporte
del propietario; no se presentan como SELECT remoto realizado.

## 6. Evidencia de causa raíz

### Secuencia temporal confirmada

| UTC, 2026-12-02 | Evidencia retenida de Railway |
|---|---|
| 02:51:20 | Despliegue `108585aa-bff7-4167-b5e2-163c6bc635e6`, commit `8c7dbcc` |
| 02:51:38 | Log: `21 productos insertados en 4 categorías`; base `/app/data/qente.db` |
| 03:04:41 | `PUT /api/admin/productos/13` → 200 |
| 03:33:22 y 03:35:20 | `POST /api/admin/inventario/insumos` → 201 |
| 04:01:50 | Nuevo despliegue `aac36885-4ad7-41b4-8f8a-8725feb1fe30`, commit `e522e42` |
| 04:02:17 | Otra vez `21 productos insertados en 4 categorías`; misma ruta textual |
| 04:07:38 | `POST /api/admin/categorias-productos` → 201 |
| 04:08:08 | `POST /api/admin/productos` → 201; posteriores ediciones de producto 22 → 200 |
| 04:16:36 | `PUT /api/admin/inventario/categorias/6` → 200; la categoría inicial 6 es Otros |
| 04:17:16 y 04:18:06 | Dos `POST /api/admin/inventario/insumos` → 201 |
| 04:18:39 y 04:18:45 | `PUT /api/admin/inventario/insumos/2` → 200 |
| 05:01:41 | Nuevo despliegue `66c3b4c1-959d-439e-aef5-9760f52facf4`, commit `d6f07de` |
| 05:02:01 | **Tercera inserción de 21 productos iniciales**; `/app/data/qente.db` |
| 05:21:43 | API actual: 21 activos creados a las 05:02:01, sin imágenes |

Los despliegues anteriores aparecen como **REMOVED**. Los logs confirman
operaciones de escritura exitosas antes del reemplazo, pero no contienen sus
cuerpos: no permiten recuperar nombres, cantidades, precios o URLs exactos.
La edición de ID 13 no demuestra por sí sola qué campo se cambió.

### Causa raíz y grado de certeza

**Confirmado:** el servicio utiliza SQLite dentro del contenedor sin volumen
persistente. En cada uno de estos arranques el seed encontró la tabla de productos
vacía; no es una suposición basada solo en la interfaz. La API confirma que los
productos actuales fueron creados en el último arranque.

**Conclusión fuertemente sustentada (probable en cuanto a la desaparición de
cada registro reportado):** al reemplazar el contenedor por un despliegue nuevo,
la aplicación selecciona una base nueva en el mismo nombre de ruta, no el archivo
del contenedor anterior. La inicialización reconstruye catálogos iniciales.
Esto explica conjuntamente inventario vacío, categorías desaparecidas, «Otros»
original, imágenes vacías y supervivencia a recargas de navegador.

No hay evidencia de que QENTE-005-C haya borrado la base operativa mediante un
DELETE masivo. El problema ya se observa en el salto anterior a C.
**No verificado:** recuperación física del archivo del contenedor retirado o
eliminación irreversible de sus bloques. «REMOVED» no prueba pérdida definitiva
de toda copia que pudiera conservar Railway.

### Revisión de inicialización e historial Git

**Confirmado por revisión estática y Git** (`c388669`, `e522e42`, `d6f07de`,
y configuración inicial `fd89155`/`7eccd29`):

| Componente | Comportamiento observado | ¿Sobrescribe datos existentes? |
|---|---|---|
| `server/db.js:14-17` | Crea carpeta y abre SQLite; si falta archivo crea una base nueva | No sustituye un archivo existente |
| Esquema base | `CREATE TABLE IF NOT EXISTS` | No elimina tablas existentes |
| QENTE-004-B, `c388669` | Inserta categorías iniciales con `ON CONFLICT(nombre) DO NOTHING` en cada arranque | No renombra ni borra; **puede reintroducir Otros** tras renombrarla |
| QENTE-005-B, `e522e42` | Categorías de inventario iniciales solo si no existía su tabla | No vuelve a insertar Otros en una tabla existente |
| Unidades iniciales | `INSERT ... ON CONFLICT(nombre) DO NOTHING` | Inserta faltantes; no reemplaza IDs ni existencias |
| `migrations/catalogo.js` | Transacción con marcador B; normaliza espacios/nombres de inventario y crea enlaces comerciales faltantes | Sí normaliza nombres, no restablece Otros ni vacía inventario |
| `migrations/presentaciones.js` | Transacción con marcador C; Individual faltantes, puntero y espejo de precio | Actualiza precio/puntero; no elimina insumos, imágenes o categorías |
| `server/seed.js:169-199` | Si hay productos, no inserta nada; si no hay, inserta los 21 iniciales | No reemplaza filas existentes |
| `server/respaldo.js` | `VACUUM INTO` a nombre nuevo cuando procede; comprueba copia y genera manifiesto | No restaura ni copia sobre la base de origen |
| `server/index.js` | Importa DB, inicializa y ejecuta seed al arrancar | Puede poblar una base nueva; por eso no se ejecutó |
| Pruebas B/C | Asignan `DB_PATH` temporal antes de cargar aplicación | Modifican fixtures, no configuran Railway |
| Pruebas API/UI generales | Escriben contra el servidor elegido | Riesgo de uso contra producción; no se ejecutaron aquí |
| `test/limpiar.js` | DELETE de pedidos/items/mensajes y producto de prueba | Destructivo acotado; no inventario/categorías |

No se encontraron en las rutas de inicialización revisadas operaciones de
sustitución de SQLite, restauración automática, DROP de tablas de negocio,
cambio de cwd ni selección temporal accidental para el servicio remoto.
No hay archivos DB versionados ni historial Git de bases recuperables;
no hay Dockerfile/Railway/Nixpacks/Procfile versionados que monten persistencia.
Git recupera código, **no** las escrituras del contenedor remoto.

El reinserto de categorías de QENTE-004-B es un hallazgo adicional, capaz de
explicar la reaparición aislada de «Otros» en esa versión, pero **no** el conjunto
de pérdidas ni el último evento: B ya había cambiado ese comportamiento.

El respaldo de C se ejecuta solo si el archivo ya existía y tenía tablas.
En una base nueva del contenedor nuevo no puede rescatar el archivo anterior.
Además, respaldar en `backups/` junto a una base efímera no protege frente a la
pérdida de todo ese contenedor.

## 7. Información recuperable

- **Confirmado:** el catálogo local antiguo de 21 productos es legible desde D01
  y D02, pero no contiene inventario ni imágenes del propietario.
- **Confirmado:** los productos activos del despliegue actual son consultables
  por API pública. No equivalen a recuperar las altas anteriores.
- **Confirmado:** logs retenidos conservan fechas, rutas, IDs y resultados de
  algunas operaciones; ayudan a reconstruir una cronología, no sus contenidos.
- **No verificado:** archivos o snapshots internos de Railway del despliegue
  `aac36885...` (el más reciente que confirma altas anteriores al incidente),
  o de `108585aa...` para datos de la etapa anterior.
- **No verificado:** exportaciones manuales, capturas, históricos del navegador
  o respaldos fuera de las rutas inspeccionadas que tenga el propietario.

**No se identificó un respaldo operativo recuperable con las últimas altas.**
Los fixtures con nombres coincidentes no deben restaurarse ni mezclarse.

## 8. Información no localizada

| Información | Resultado A/B/C/D/E solicitado |
|---|---|
| URL operativa de Chocolate caliente | **E**: no localizada; hay imagen vacía local/remota y URL sintética en pruebas |
| Granos de café del propietario y sus existencias | **E**: no localizado como registro operativo; coincidencias solo sintéticas |
| Categorías comerciales personalizadas recientes | **E**: logs confirman al menos un alta remota, pero no su contenido |
| Categorías de inventario personalizadas y nuevo nombre de Otros | **E**: log de edición de categoría 6, sin cuerpo; no hay copia operativa localizada |
| Producto creado antes del último despliegue (ID 22) | **E**: alta y ediciones confirmadas en logs; contenido no recuperado |
| Datos ocultos solo por interfaz/filtros | **C no verificado**: sin SELECT remoto ni consulta administrativa completa |
| Sobrescritura o borrado de filas en la misma base | **D no demostrado**: evidencia apunta a base nueva, no a UPDATE/DELETE masivo |
| Datos existentes en otra base/respaldo del negocio | **A/B no confirmados** en las fuentes accesibles |

No se declara pérdida definitiva.

## 9. Propuesta de recuperación — no ejecutada

1. Confirmar con el propietario dominio/entorno y evitar nuevos despliegues o
   reemplazos mientras se investiga. No reiniciar para intentar «recuperar».
2. Autorizar un acceso remoto de diagnóstico: SSH está bloqueado por ausencia
   de claves registradas. No se registró ninguna ni se modificó el servicio.
3. Con acceso autorizado, preservar el SQLite actual y auxiliares de forma
   consistente, inventariar `/app/data` y respaldos del contenedor **sin ejecutar
   la aplicación**. Obtener hash, tablas, cantidades y contenido administrativo.
4. Consultar soporte Railway por recuperación/snapshot de los contenedores
   REMOVED, prioritariamente el despliegue `aac36885...`. No redesplegar una
   versión antigua como método de recuperación: recupera código, no su disco.
5. Pedir exportaciones y URLs/capturas que conserve el propietario. Inspeccionar
   cualquier copia recuperada en lectura y comprobar fechas, IDs e integridad.
6. Solo tras autorización y validación, preparar una restauración o consolidación
   **en archivo nuevo**, conservar todas las fuentes y decidir conflictos.
   D02 no debe sobrescribir producción: perdería cualquier dato remoto actual
   y no resolvería los registros ausentes.

## 10. Propuesta para evitar futuras pérdidas — no implementada

- Montar un volumen persistente y configurar un `DB_PATH` absoluto dentro del
  punto de montaje; comprobar que la ruta realmente abierta pertenece al volumen.
- Preservar/exportar primero cualquier dato vigente antes de cambiar el despliegue.
- Separar explícitamente desarrollo, pruebas y producción; prohibir pruebas y
  scripts de limpieza sobre una base operativa.
- Impedir que producción arranque silenciosamente con una base vacía inesperada;
  diferenciar la primera inicialización autorizada de la pérdida de almacenamiento.
- Registrar ruta efectiva, identificador de base/instancia, migraciones y existencia
  previa sin exponer secretos. Alertar ante un seed inesperado en producción.
- Respaldos consistentes con WAL, retención fuera del contenedor y del único
  volumen; verificar recuperación en entorno aislado.
- Después de corregir infraestructura, realizar una prueba autorizada de
  persistencia entre reemplazos de despliegue, no solo Ctrl+Shift+R.

## 11. Limitaciones y cierre

- **Confirmado:** se accedió a metadatos, variables filtradas y logs de Railway
  mediante su CLI ya autenticada; no hubo link, cambio de variables ni despliegue.
  `railway status` local indicó inicialmente que no había proyecto enlazado;
  se consultó después el proyecto explícitamente sin crear enlace.
- **Confirmado:** no hay claves SSH registradas según la CLI. No se pudo abrir
  SQLite remoto, conocer su cwd de proceso por SSH, enumerar sus backups/WAL,
  ni consultar archivos de contenedores retirados.
- La ausencia de volumen está comprobada en la configuración actual; no se
  dispone de una auditoría histórica completa de montajes/variables.
- No se inspeccionó la sesión del navegador del propietario. No se autenticó
  vía login ni se crearon sesiones administrativas.
- Los logs consultados son históricos acotados (hasta 2000 líneas por despliegue);
  ausencia de una operación en ellos no prueba que nunca ocurrió.
- La búsqueda local no cubre otros equipos, discos externos, todo AppData,
  papelera, archivos borrados o snapshots privados del proveedor.
- Los hashes de archivos/auxiliares son capturas puntuales; las aperturas SQLite
  fueron readOnly, pero SHM puede variar como se documenta en 2.4.

**Resultado:** causa de infraestructura confirmada — SQLite remoto sin volumen
persistente — y evidencia de reinicialización del catálogo tras despliegues.
La relación con cada dato ausente es altamente probable; su recuperación física
sigue sin verificar. No se aplicó ninguna corrección. Se requiere autorización
del propietario antes de modificar código, infraestructura, datos o migraciones.
