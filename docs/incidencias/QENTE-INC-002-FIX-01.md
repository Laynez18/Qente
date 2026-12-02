# QENTE-INC-002-FIX-01 — Almacenamiento SQLite independiente

> **Seguimiento QENTE-DOC-001 (2026-12-02):** autorización recibida para descartar
> los datos actuales de prueba y partir de una base nueva. No se ejecutó
> inicialización ni cambio de Railway. La estrategia alternativa de base vacía
> deja de estar pendiente de esa decisión; ejecución de infraestructura,
> publicación y despliegue requieren coordinación/autorización separada.
> Los bloqueos de acceso/respaldo indicados abajo son evidencia del fix original;
> no hay nueva comprobación remota aquí. No cerrar INC-002.
> Ver [ESTADO_PROYECTO.md](../ESTADO_PROYECTO.md) para el punto actual.

Fecha: 2026-12-02. **Backend preparado; infraestructura pendiente. Incidencia abierta.**
No hubo commits, despliegues, cambios de variables/volúmenes, restauraciones ni
aperturas de bases operativas por este fix. Sin cambios de frontend o dependencias.

## 1. Estado y bloqueo de preservación

Se volvió a consultar Railway en modo diagnóstico:

- Servicio Qente, entorno production, proyecto `upbeat-curiosity`.
- La consulta de volúmenes sigue devolviendo `{"volumes":[]}`.
- SSH vuelve a responder `No registered SSH keys found`.
- La ruta efectiva identificada por los logs del diagnóstico es
  `/app/data/qente.db`; no se pudo reabrir ni inspeccionar su contenido actual.

**No se ha generado ni descargado un respaldo remoto en esta intervención.**
No se considera el respaldo local antiguo una copia de producción. Las bases de
pruebas tampoco sirven para sustituirla.

**Punto de detención:** obtener autorización para habilitar el acceso y preservar
la base vigente. Si no es posible recuperarla, solicitar autorización específica
para una base nueva y vacía. La aprobación de este trabajo de código **no** se
interpreta como permiso para descartar los datos remotos.

## 2. Cambios del backend

- `server/config.js`: conserva resolución relativa contra la raíz, registra
  `DB_PATH` declarada y detecta producción por `NODE_ENV=production` o por los
  identificadores de servicio/entorno de Railway.
- `server/almacenamiento.js`: en producción exige una ruta explícita absoluta,
  archivo existente y catálogo reconocible; verifica integridad y claves foráneas
  antes de modificar el esquema. Archivo vacío, ajeno, corrupto o inaccesible:
  error de arranque, no seed ni servidor escuchando.
- En Railway exige `RAILWAY_VOLUME_MOUNT_PATH`, destino dentro del montaje y
  comprobación de rutas reales para impedir enlaces fuera del volumen.
  La comprobación de ruta no sustituye comprobar el volumen en Railway.
- `server/db.js`: abre mediante esas protecciones. WAL/SHM quedan junto a la
  base por gestión de SQLite. No se eliminan ni trasladan manualmente.
- `server/migrations/base.js`: extracción del esquema histórico a la migración
  transaccional e idempotente `QENTE-BASE-001`. Las migraciones B/C **no cambian**.
  Una base existente recibe un respaldo antes de adoptar este marcador.
- Cada migración pendiente queda registrada en `migraciones_qente`, con log de
  éxito o fallo. El arranque registra ruta efectiva, cantidad pendiente e integridad.
  Sin pendientes no repite DDL/inserciones del esquema histórico ni respaldos.
- `server/seed.js`: no inserta productos de ejemplo en producción, ni siquiera
  en un catálogo vacío. Desarrollo conserva el comportamiento previo.
- `server/respaldo.js`: reutiliza `VACUUM INTO`, valida integridad/FK y genera
  manifiesto con conteos y SHA-256. Nombres únicos con UUID; nunca utiliza el
  archivo operativo como destino. El helper anterior sigue disponible.
- `scripts/respaldar-db.js`: respaldo manual desde conexión readOnly, sin
  importar `db.js`, migrar, sembrar o iniciar Express.
- `scripts/inicializar-db.js`: creación exclusiva mediante `wx`, con confirmación
  de la misma ruta absoluta; falla si ya existe cualquier archivo de destino.
  Crea esquema vacío de productos, no carga ejemplos ni inicia el servidor.
  **No existe variable persistente de autorización de inicialización.**
- `server/seguridad-pruebas.js`, `test/limpiar.js`, `test/e2e.js`,
  `test/frontend.js`: exigen `NODE_ENV=test` y DB_PATH absoluta en una subcarpeta
  temporal, comprobando rutas reales. Limpieza deja de abrir la ruta operativa
  por defecto. Los clientes API/UI comprueban además una marca del servidor.
- `server/index.js`: solo en un entorno test aislado añade `X-Qente-Test-DB`
  (hash de ruta) a la respuesta de configuración. Sin cambios del JSON o de
  contratos de producción. Impide ejecutar los clientes destructivos contra otro
  servidor/base por equivocación; no es un mecanismo contra un atacante.
- `.gitignore`: ignora SQLite, auxiliares y manifiestos también fuera de `data/`,
  y carpetas `backups/`. `.env.example`: distingue desarrollo de Railway.
- `test/persistencia.js`: comprobaciones técnicas descritas abajo.

Los registros comerciales, autenticación, imágenes, inventario y contratos de
API no se modificaron. El esquema histórico mantiene sus tablas/columnas y datos.

## 3. Configuración requerida y efectos de producción

| Configuración | Valor |
|---|---|
| Servicio / entorno | Qente / production |
| Volumen | Asociado a ese servicio y entorno |
| Mount path | `/data` |
| `DB_PATH` | `/data/qente.db` |
| `NODE_ENV` | `production` |
| `RAILWAY_VOLUME_MOUNT_PATH` | `/data`, proporcionada por Railway al montar el volumen |
| Réplicas | **1** |
| Inicio normal | `npm start` |

No simular un volumen definiendo solamente `RAILWAY_VOLUME_MOUNT_PATH`.
Verificar su existencia en Railway. No configurar DB_PATH en `/app`.

Revisión de efectos existentes de `NODE_ENV=production`:

- Express confía en un proxy: corresponde al proxy HTTPS de Railway.
- Cookies administrativas `Secure`: usar exclusivamente HTTPS; una prueba por
  HTTP local no reproduce el login de producción.
- Archivos estáticos con caché de una hora; revisar con recarga al publicar.
- Nuevas protecciones de persistencia y seed comercial deshabilitado.
- No cambia el hash de contraseña, sesiones guardadas, permisos ni pedidos públicos.

Conservar las variables de autenticación existentes. Antes de una **base nueva**,
configurar credenciales administrativas fuertes mediante el mecanismo existente;
no publicar una cuenta inicial con contraseña por defecto. No habilitar
`PEDIDOS_PUBLICOS` como parte de este cambio.

## 4. Orden seguro de intervención en Railway

**Todos los comandos de escritura siguientes son instrucciones para una fase
autorizada, no comandos ejecutados durante este trabajo.**

Identificadores comprobados en el diagnóstico:

```text
Proyecto: 6995a0e6-f559-4c45-bf76-466987c9cf54
Servicio: fa1f51c9-ddb9-488c-be2c-15be53979e8c
Entorno: production
```

En los ejemplos CLI de Windows utilizar `railway.cmd`; en otros sistemas,
`railway`. No es necesario enlazar el directorio si se indican los IDs.

### Fase A — preservar antes de tocar la infraestructura

1. Confirmar que el propietario está usando `qente-production.up.railway.app`
   y verificar el despliegue/instancia actual. Detener nuevas escrituras de
   usuarios de forma coordinada; anotar la hora del corte. No basta una copia
   tomada mientras continúan altas posteriores.
2. Autorizar y registrar una clave SSH del propietario, **sin reemplazar el
   contenedor**. La CLI disponible permite:

   ```powershell
   railway.cmd ssh keys add --key "<ruta de la clave pública del propietario>"
   railway.cmd ssh --project 6995a0e6-f559-4c45-bf76-466987c9cf54 --service fa1f51c9-ddb9-488c-be2c-15be53979e8c --environment production
   ```

3. El contenedor vigente puede no incluir los scripts nuevos. En su shell Linux
   se puede ejecutar este respaldo independiente del código de arranque:

   ```sh
   node <<'NODE'
   const fs = require('node:fs');
   const crypto = require('node:crypto');
   const { DatabaseSync } = require('node:sqlite');
   const origen = '/app/data/qente.db';
   if (!fs.statSync(origen).isFile()) throw Error('Origen no válido');
   const destino = '/tmp/qente-rescate-' + crypto.randomUUID() + '.db';
   const db = new DatabaseSync(origen, { readOnly: true });
   function funciones(d) {
     d.function('clave_categoria', { deterministic: true },
       require('/app/server/migrations/catalogo').claveCategoria);
     require('/app/server/migrations/presentaciones').registrarFuncionesPresentaciones(d);
   }
   function verificar(d) {
     if (d.prepare('PRAGMA integrity_check').all().some(r => r.integrity_check !== 'ok') ||
         d.prepare('PRAGMA foreign_key_check').all().length) throw Error('Integridad inválida');
   }
   let copia;
   try {
     funciones(db);
     verificar(db);
     db.prepare('VACUUM INTO ?').run(destino);
     copia = new DatabaseSync(destino, { readOnly: true });
     funciones(copia);
     verificar(copia);
     const tablas = Object.fromEntries(copia.prepare(
       "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
     ).all().map(({name}) => [name, copia.prepare(
       'SELECT count(*) n FROM "' + name.replaceAll('"','""') + '"'
     ).get().n]));
     const manifiesto = {
       origen, respaldo: destino, fecha: new Date().toISOString(),
       integridad: 'ok', tablas,
       sha256: crypto.createHash('sha256').update(fs.readFileSync(destino)).digest('hex')
     };
     fs.writeFileSync(destino + '.json', JSON.stringify(manifiesto, null, 2), {flag:'wx'});
     console.log(JSON.stringify(manifiesto, null, 2));
   } finally { copia?.close(); db.close(); }
   NODE
   ```

   Este script requiere la versión C actualmente diagnosticada; si el contenedor
   cambió, revisar primero las funciones de su esquema. No importa `server/db.js`.
   Incluye transacciones confirmadas del WAL aunque el servidor siga conectado.

4. Obtener la copia y su manifiesto **fuera del contenedor antes de cualquier
   nuevo despliegue**. Puede generarse una configuración OpenSSH con la CLI:

   ```powershell
   railway.cmd ssh config --project 6995a0e6-f559-4c45-bf76-466987c9cf54 --service fa1f51c9-ddb9-488c-be2c-15be53979e8c --environment production --alias qente-rescate
   ```

   Tras comprobar la conexión, transferir la instantánea mediante SSH/base64,
   evitando la redirección binaria de PowerShell antiguo. Sustituir `UUID` por
   el nombre exacto impreso por el script:

   ```powershell
   $base64 = & ssh qente-rescate "base64 -w0 /tmp/qente-rescate-UUID.db"
   if ($LASTEXITCODE -ne 0) { throw "Falló la descarga" }
   [IO.File]::WriteAllBytes("$PWD\qente-rescate-UUID.db", [Convert]::FromBase64String(($base64 -join "").Trim()))
   $json64 = & ssh qente-rescate "base64 -w0 /tmp/qente-rescate-UUID.db.json"
   if ($LASTEXITCODE -ne 0) { throw "Falló la descarga del manifiesto" }
   [IO.File]::WriteAllBytes("$PWD\qente-rescate-UUID.db.json", [Convert]::FromBase64String(($json64 -join "").Trim()))
   Get-FileHash -Algorithm SHA256 ".\qente-rescate-UUID.db"
   ```

   Confirmar que el transporte/base64 está disponible; si falla, **detenerse**,
   no continuar con el cambio de volumen. Comparar SHA-256 con el manifiesto,
   abrir la copia en lectura y validar integridad, tablas, conteos y registros
   del propietario. Conservar una segunda copia externa protegida.
   Ningún respaldo se considera obtenido solo porque exista en `/tmp`.

### Fase B — mantenimiento, volumen y configuración

Solo con una copia externa verificada o autorización explícita para nueva base:

1. Coordinar mantenimiento y desactivar temporalmente el despliegue automático
   por cambios Git desde Settings del servicio. No hacer push sin autorización.
2. Para impedir que un despliegue intermedio ejecute el backend antiguo contra
   una base nueva, usar temporalmente este **Start Command** en Settings → Deploy:

   ```sh
   node -e "console.log('Mantenimiento SQLite');setInterval(()=>{},3600000)"
   ```

   Aplicar el mantenimiento solo después de la preservación. No tiene HTTP ni
   SQLite y mantendrá el servicio no disponible. Si existe un healthcheck,
   coordinar su suspensión temporal antes; no usar el backend como healthcheck
   durante el traslado.
3. Railway → Qente → añadir/adjuntar un Volume al servicio **production** →
   Mount Path `/data`. Confirmar una sola réplica en Settings → Deploy/Scale.
   Alternativa CLI disponible:

   ```powershell
   railway.cmd volume --project 6995a0e6-f559-4c45-bf76-466987c9cf54 --service fa1f51c9-ddb9-488c-be2c-15be53979e8c --environment production add --mount-path /data --json
   ```

4. Variables del servicio Qente:

   ```powershell
   railway.cmd variable set --project 6995a0e6-f559-4c45-bf76-466987c9cf54 --service fa1f51c9-ddb9-488c-be2c-15be53979e8c --environment production --skip-deploys DB_PATH=/data/qente.db NODE_ENV=production
   ```

   `--skip-deploys` evita que **esa operación de variables** provoque un
   despliegue; no impide otros triggers. En Dashboard revisar los cambios
   pendientes antes de Apply/Deploy.
5. Publicar/desplegar el backend revisado solo con autorización, manteniendo
   el comando de mantenimiento hasta preparar la base. Confirmar volumen
   asociado y `RAILWAY_VOLUME_MOUNT_PATH=/data` en la instancia.

**Acciones potencialmente disruptivas:** añadir/adjuntar/modificar un volumen,
cambiar Start Command/escala, aplicar variables desde Dashboard, push con
autodeploy, Redeploy o `railway up` pueden reemplazar o reiniciar el servicio.
No se supone que crear un volumen conserve el disco del contenedor anterior.
La CLI de volúmenes consultada no ofrece `--skip-deploys` en `volume add`.
Tratar ese paso como susceptible de despliegue y mantener la protección anterior.

### Fase C — traslado de la copia o primera inicialización

**Ruta preferida: copia remota verificada.**

1. Revisar el volumen en Railway → Volume → archivos, o listar:

   ```powershell
   railway.cmd volume --project 6995a0e6-f559-4c45-bf76-466987c9cf54 --service fa1f51c9-ddb9-488c-be2c-15be53979e8c --environment production files --volume "<ID_VOLUMEN>" list / --json
   ```

2. Debe estar vacío de base operativa y sin conexiones SQLite. Si ya existen
   `qente.db`, WAL o SHM, detenerse y preservarlos; no borrarlos ni sobrescribirlos.
3. Subir **la instantánea consistente**, no el principal original abierto:

   ```powershell
   railway.cmd volume --project 6995a0e6-f559-4c45-bf76-466987c9cf54 --service fa1f51c9-ddb9-488c-be2c-15be53979e8c --environment production files --volume "<ID_VOLUMEN>" upload ".\qente-rescate-UUID.db" /qente.db --json
   ```

   `/qente.db` es relativa a la raíz del explorador del volumen; dentro del
   contenedor corresponde a `/data/qente.db`. No usar `--overwrite`.
   Verificar desde el contenedor SHA-256, integridad, conteos, permisos y ruta
   antes de habilitar escrituras. No trasladar SHM/WAL antiguos junto a la
   instantánea; esta ya incorpora los cambios confirmados.

**Alternativa: solo con autorización específica de base nueva.**

En el contenedor actualizado de mantenimiento, con volumen y variables ya
configurados, y comprobando que `/data/qente.db` no existe:

```sh
node scripts/inicializar-db.js --confirmar-base-nueva /data/qente.db
```

El argumento debe coincidir con `DB_PATH`. La creación es exclusiva, sin
productos de ejemplo; las categorías/unidades base pertenecen al esquema.
No queda ninguna autorización en variables. El comando no crea credenciales
administrativas: el arranque normal aplica el mecanismo ya existente.
Si falla a mitad, conservar e investigar el archivo; no borrarlo para reintentar.

### Fase D — arranque y comprobación real (pendiente)

1. Retirar el Start Command temporal y utilizar `npm start`, con una réplica.
2. Desplegar/iniciar solo con autorización. Revisar log `SQLite: /data/qente.db`,
   integridad y migraciones. Habrá respaldo previo si existen pendientes.
   Archivo ausente/inválido o montaje incorrecto: el backend debe **fallar cerrado**.
3. Comparar registros/conteos con la copia preservada y verificar login HTTPS.
   SQLite gestionará `/data/qente.db-wal`, `/data/qente.db-shm` y `backups/`.
4. Con el propietario, crear un dato identificable autorizado, reiniciar y luego
   hacer un despliegue real del backend; comprobar el mismo dato, categorías,
   imágenes y stock sin seed. Esta validación **no se ha ejecutado**.
5. Solo entonces documentar evidencia, retirar mantenimiento y decidir el cierre.
   No confundir recargar el navegador con probar persistencia entre despliegues.

## 5. Respaldos y recuperación posteriores

Una vez instalado el código actualizado, en shell del servicio:

```sh
node scripts/respaldar-db.js /data/qente.db /data/backups
```

No importa la aplicación ni migra. El origen se abre readOnly, se comprueba
integridad, se genera instantánea con WAL confirmado y se comprueba la copia.
El manifiesto contiene origen/destino, fecha, conteos y SHA-256, no credenciales.
Nombres únicos; el directorio destino puede ser distinto.

Descargar periódicamente cada instantánea cerrada y su manifiesto a almacenamiento
externo seguro, por ejemplo desde el explorador o:

```powershell
railway.cmd volume --project 6995a0e6-f559-4c45-bf76-466987c9cf54 --service fa1f51c9-ddb9-488c-be2c-15be53979e8c --environment production files --volume "<ID_VOLUMEN>" download /backups/<NOMBRE>.db ".\<NOMBRE>.db" --json
railway.cmd volume --project 6995a0e6-f559-4c45-bf76-466987c9cf54 --service fa1f51c9-ddb9-488c-be2c-15be53979e8c --environment production files --volume "<ID_VOLUMEN>" download /backups/<NOMBRE>.db.json ".\<NOMBRE>.db.json" --json
```

Comparar hashes y probar lectura/integridad en copia aislada. Respaldos en el
mismo volumen no protegen ante pérdida del volumen. No se configuraron servicios
externos, programadores, retención automática ni automatizaciones complejas.

Recuperación: mantenimiento sin conexiones → preservar estado actual → validar
respaldo en archivo separado → acordar reemplazo/ruta y conflictos → restaurar
solo con autorización → verificar antes del arranque. No mezclar una instantánea
con WAL/SHM de otro estado ni restaurar con la aplicación escribiendo.
No hay comando de restauración automático.

## 6. Futuras migraciones

- Añadir un archivo/version nueva y registrarla en la lista ordenada de
  `server/almacenamiento.js`; no editar una migración ya aplicada.
- Transacción explícita, marcador después del éxito, idempotencia y rollback.
  En reconstrucciones de tablas preservar IDs, relaciones, restricciones y filas.
- La lista de pendientes se determina sin escribir. Antes de cualquier pendiente,
  una base existente con tablas recibe una instantánea consistente verificada.
  Si falla el respaldo, no se ejecuta ninguna migración.
- Cada migración es transaccional individualmente; si falla una posterior,
  las anteriores confirmadas pueden quedar aplicadas. No se revierte toda la
  cadena automáticamente: revisar el respaldo y corregir con otra versión.
- Validar integridad/FK después, además de conservación de datos y contratos.
- El esquema puede seguir creando tablas/columnas, relaciones, índices y módulos;
  no queda congelado por separar almacenamiento.
- Registrar funciones SQL usadas por índices/constraints al abrir y respaldar.
- SQLite sigue usando una sola réplica; no compartir WAL entre réplicas.

## 7. Validaciones técnicas ejecutadas

`node test/persistencia.js` **aprobado**, exclusivamente con bases temporales:

- Resolución relativa independiente de cwd, absoluta conservada.
- Rechazo de DB_PATH ausente/relativa en producción y ausencia de creación implícita.
- Rechazo Railway sin montaje o fuera del montaje; destino permitido dentro.
- Inicialización CLI explícita y rechazo de segunda creación sobre archivo existente.
- Archivo vacío, inválido y SQLite ajeno rechazados sin inicializar.
- Persistencia entre procesos, categoría renombrada y ausencia de seed de productos.
- Integridad/FK, respaldo con conexión WAL abierta y datos confirmados incluidos.
- CLI de respaldo readOnly sin arranque/migraciones, manifiesto y nombres únicos.
- Conservación de producto/imagen/categoría/precio al migrar legado e idempotencia.
- Fallo de respaldo bloquea incluso la adopción de `QENTE-BASE-001`.
- Guardia de pruebas rechaza producción/base no temporal y acepta una ruta aislada.

`node test/qente-005-c.js` **aprobado** como comprobación técnica focalizada:
conservación de inventario, categorías, unidades e imágenes sintéticas, rollback,
presentaciones, precios, endpoints y autenticación sobre base temporal.
No es recuperación de datos del propietario ni prueba remota.

Comprobación de sintaxis y `git diff --check`. No se ejecutaron suites generales
ni pruebas automatizadas de interfaz. El caso de enlace simbólico del test de
persistencia se ejecuta solo en sistemas no Windows; está pendiente de validación
en Linux. Tampoco se simularon permisos Unix/ACL de Railway ni fallos de energía.
La marca test del endpoint se añadió como protección; no se ejecutó el cliente UI.

## 8. Pendientes y cierre

- Autorizar/habilitar acceso para rescatar la base remota y obtener copia externa,
  o autorizar expresamente una inicialización vacía si no es posible.
- Revisar y autorizar código/commit/publicación por separado.
- Autorizar mantenimiento, volumen, variables, traslado y despliegues.
- Comprobar el montaje y permisos reales en Linux, conteos, login y persistencia
  entre reinicio y despliegue reales junto con el propietario.

**QENTE-INC-002 permanece abierta.** Este cambio de backend por sí solo no hace
persistente el almacenamiento de Railway ni demuestra recuperación de datos.
