'use strict';
// FIX-02: exclusivamente integridad/seguridad/persistencia en temporal. Sin UI.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { migrarBase } = require('../server/migrations/base');
const { migrarInventario } = require('../server/migrations/inventario');
const { migrarProveedores } = require('../server/migrations/proveedores');
const { migrarCompras } = require('../server/migrations/compras');
const { migrarComprasFix } = require('../server/migrations/compras-fix-01');
const { migrarComprasFix02 } = require('../server/migrations/compras-fix-02');
const { claveCategoria } = require('../server/migrations/catalogo');
const { crearServicioCompras } = require('../server/services/compras');
const { crearServicioProveedores } = require('../server/services/proveedores');
const { registrarDentro } = require('../server/services/movimientos');
const { crearServicioComprobantes, validarArchivo, MAX_BYTES } = require('../server/services/comprobantes-compras');
const { crearRespaldo } = require('../server/respaldo');
const actor = { usuario: 'Fixture FIX-02' };
function abrir(ruta) {
  const d = new DatabaseSync(ruta); d.function('clave_categoria', { deterministic: true }, claveCategoria);
  d.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=10000; PRAGMA journal_mode=WAL;'); return d;
}
if (!isMainThread) {
  const d = abrir(workerData.ruta), s = crearServicioCompras(d);
  try {
    parentPort.postMessage({ preparado: true });
    Atomics.wait(new Int32Array(workerData.barrera), 0, 0);
    const c = s.recibir(workerData.id, { lineas: workerData.lineas, clave_operacion: workerData.clave }, actor);
    parentPort.postMessage({ recibidas: c.recibidas });
  } catch (error) { parentPort.postMessage({ error: error.message }); }
  finally { d.close(); }
} else principal().catch((e) => { console.error(e); process.exitCode = 1; });
async function principal() {
  const carpeta = fs.mkdtempSync(path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode', 'qente-fix-02-'));
  process.env.NODE_ENV = 'test'; process.env.DB_PATH = path.join(carpeta, 'aislada.db');
  let db = abrir(process.env.DB_PATH);
  let n = 0; const clave = () => `fix-02-prueba-${String(++n).padStart(8, '0')}`;
  function esquema(d) { migrarBase(d); migrarInventario(d); migrarProveedores(d); migrarCompras(d); migrarComprasFix(d); }
  function fixture(d) {
    d.exec(`INSERT INTO proveedores(nombre,presencial,domicilio,en_linea) VALUES ('Fixture A',1,1,1),('Fixture B',1,0,0);
      INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario,estado) VALUES
      (1,'Fixture kg',1,1,0,0,NULL,1),(2,'Fixture NULL positivo',1,1,5,0,NULL,1),
      (3,'Fixture cero',1,1,2,0,0,1);`);
  }
  // Construir evidencia del esquema anterior sin usar el servicio nuevo.
  function historica(d) {
    d.exec(`INSERT INTO compras(proveedor_id,proveedor_nombre,proveedor_documento,proveedor_observaciones,fecha,total_centimos,usuario,modificado_por,modalidad)
      VALUES(1,'Fixture A','','','2026-12-03',1000,'Fixture FIX-02','Fixture FIX-02','presencial');
      INSERT INTO compra_lineas(compra_id,insumo_id,articulo,presentacion,contenido,unidad_medida_id,unidad,cantidad,cantidad_ingresada,cantidad_base,unidad_base_id,unidad_base,precio_real_centimos,subtotal_centimos,oferta_observaciones)
      VALUES(1,1,'Fixture kg','Legado 1kg',1,1,'kg',1,1,1,1,'kg',1000,1000,'');`);
    const m = registrarDentro(d, { insumo_id: 1, tipo: 'entrada', cantidad: 1, unidad_medida_id: 1,
      motivo: 'Recepción CMP-000001', clave_operacion: 'compra-1-linea-1' }, actor, 'compra:1', { adquisicion: { costo_unitario: 10, costo_total: 10 } });
    d.exec(`UPDATE insumos SET costo_unitario=10 WHERE id=1;
      INSERT INTO recepciones_compra VALUES(1,1,1,'kg',1,1000,0,1,NULL,10,10);
      UPDATE compras SET estado='recibida',recibido_en='2026-12-03T00:00:00Z',recibido_por='Fixture FIX-02' WHERE id=1;`);
    return m;
  }
  const foto = () => JSON.stringify(['compras', 'compra_lineas', 'insumos', 'movimientos_inventario', 'compra_linea_recepciones',
    'compra_recepcion_eventos', 'compra_recepcion_valoraciones', 'operaciones_compra', 'adquisiciones_compra', 'adquisicion_compras']
    .map((t) => db.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all()));
  try {
    esquema(db); fixture(db); const m = historica(db);
    const antesMigracion = db.prepare('SELECT * FROM movimientos_inventario').all();
    const stocks = db.prepare('SELECT * FROM insumos').all();
    const respaldoPrevio = crearRespaldo(db, process.env.DB_PATH, { prefijo: 'fixture-pre-fix-02' });
    migrarComprasFix02(db); migrarComprasFix02(db);
    assert.deepEqual(db.prepare('SELECT * FROM movimientos_inventario').all(), antesMigracion);
    assert.deepEqual(db.prepare('SELECT * FROM insumos').all(), stocks);
    assert.equal(db.prepare('SELECT movimiento_id FROM compra_linea_recepciones WHERE linea_id=1').get().movimiento_id, m.id);
    let s = crearServicioCompras(db);
    assert.equal(s.obtener(1).recibidas, 1);
    assert.equal(s.recibir(1, { lineas: [1], clave_operacion: clave() }, actor).estado, 'recibida');
    assert.deepEqual(db.prepare('SELECT * FROM movimientos_inventario').all(), antesMigracion);
    const linea = (extra = {}) => ({ insumo_id: 1, presentacion: 'Manual', contenido: 1, unidad_medida_id: 1,
      cantidad: 1, precio_real: '20.00', modalidad: 'presencial', ...extra });
    const datos = (ls = [linea()]) => ({ fecha: '2026-12-03', observaciones: '', clave_operacion: clave(),
      grupos: [{ proveedor_id: 1, lineas: ls }] });
    const p = crearServicioProveedores(db);
    const oferta = p.guardarOferta(null, { proveedor_id: 1, insumo_id: 1, presentacion: 'Bolsa 500g', cantidad: 500,
      unidad_medida_id: 2, precio_referencial: '12.00', entrega_estimada_dias: 3 });
    const compraDatos = datos([linea(), linea({ modalidad: 'domicilio', presentacion: oferta.presentacion, contenido: 500,
      unidad_medida_id: 2, oferta_id: oferta.id, oferta_version: oferta.version }), linea({ insumo_id: 3, modalidad: 'en_linea' })]);
    let c = s.guardarAdquisicion(compraDatos, actor).compras[0];
    assert.equal(s.calcularAdquisicion(compraDatos).compras_generadas, 1);
    assert.equal(c.lineas.length, 3); assert.equal(c.total_centimos, 6000); assert.equal(c.lineas[1].entrega_estimada_dias, 3);
    assert.equal(new Set(c.lineas.map((l) => l.id)).size, 3);
    const id = c.id, ids = c.lineas.map((l) => l.id);
    let previo = foto();
    const r1 = { version: c.version, clave_operacion: clave(), lineas: [ids[0]] };
    c = s.recibir(id, r1, actor);
    assert.equal(c.estado, 'pendiente'); assert.equal(c.recibidas, 1); assert.equal(c.total_centimos, 6000);
    assert.equal(db.prepare('SELECT stock_actual,costo_unitario FROM insumos WHERE id=1').get().stock_actual, 2);
    assert.equal(db.prepare('SELECT costo_unitario FROM insumos WHERE id=1').get().costo_unitario, 15);
    previo = foto(); s.recibir(id, r1, actor); assert.equal(foto(), previo); // respuesta perdida
    s.recibir(id, { ...r1, clave_operacion: clave() }, actor);
    assert.deepEqual(db.prepare('SELECT stock_actual,costo_unitario FROM insumos WHERE id=1').get(),
      Object.assign(Object.create(null), { stock_actual: 2, costo_unitario: 15 }));
    assert.equal(db.prepare('SELECT count(*) n FROM compra_linea_recepciones WHERE linea_id=?').get(ids[0]).n, 1);
    assert.throws(() => s.cancelar(id, { version: c.version, clave_operacion: clave() }, actor), /recepciones/);
    assert.throws(() => s.guardar(id, { ...compraDatos.grupos[0], fecha: compraDatos.fecha, version: c.version, clave_operacion: clave() }, actor), /recepciones/);
    c = s.recibir(id, { version: c.version, clave_operacion: clave(), lineas: [ids[1]] }, actor);
    assert.equal(c.estado, 'pendiente'); assert.equal(c.recibidas, 2);
    assert.equal(db.prepare('SELECT stock_actual FROM insumos WHERE id=1').get().stock_actual, 2.5);
    assert.equal(db.prepare('SELECT costo_unitario FROM insumos WHERE id=1').get().costo_unitario, 20);
    c = s.recibir(id, { version: c.version, clave_operacion: clave(), lineas: [ids[2]] }, actor);
    assert.equal(c.estado, 'recibida'); assert.equal(c.recibidas, 3);
    assert.equal(db.prepare('SELECT costo_unitario FROM insumos WHERE id=3').get().costo_unitario, 20 / 3);
    const stockFinal = db.prepare('SELECT * FROM insumos').all();
    s.recibir(id, { clave_operacion: clave() }, actor); // repetición general
    assert.deepEqual(db.prepare('SELECT * FROM insumos').all(), stockFinal);
    assert.equal(db.prepare("SELECT count(*) n FROM movimientos_inventario WHERE origen=?").get(`compra:${id}`).n, 3);
    const multi = datos();
    multi.grupos.push({ proveedor_id: 2, lineas: [linea()] });
    assert.equal(s.guardarAdquisicion(multi, actor).compras.length, 2);
    assert.equal(s.guardarAdquisicion(multi, actor).compras.length, 2);
    assert.throws(() => s.calcularAdquisicion({ ...datos(), grupos: [multi.grupos[0], multi.grupos[0]] }), /una compra por proveedor/);
    assert.throws(() => s.calcularAdquisicion({ ...datos(), grupos: [{ proveedor_id: 2, lineas: [linea({ modalidad: 'domicilio' })] }] }), /modalidad/);
    const bloqueada = s.guardarAdquisicion(datos([linea(), linea({ insumo_id: 2 })]), actor).compras[0];
    previo = foto();
    assert.throws(() => s.recibir(bloqueada.id, { clave_operacion: clave(), lineas: bloqueada.lineas.map((l) => l.id) }, actor), /costo desconocido/);
    assert.equal(foto(), previo);
    // Fallo después de una entrada: rollback integral, incluyendo movimiento/valoración.
    db.exec(`CREATE TRIGGER fixture_fallo BEFORE INSERT ON compra_linea_recepciones WHEN NEW.linea_id=${bloqueada.lineas[0].id}
      BEGIN SELECT RAISE(ABORT,'Fallo inyectado'); END;`);
    previo = foto();
    assert.throws(() => s.recibir(bloqueada.id, { clave_operacion: clave(), lineas: [bloqueada.lineas[0].id] }, actor), /Fallo inyectado/);
    assert.equal(foto(), previo); db.exec('DROP TRIGGER fixture_fallo');
    const rollback = s.guardarAdquisicion(datos([linea(), linea({ modalidad: 'domicilio' })]), actor).compras[0];
    db.exec(`CREATE TRIGGER fixture_fallo_segunda BEFORE INSERT ON compra_linea_recepciones WHEN NEW.linea_id=${rollback.lineas[1].id}
      BEGIN SELECT RAISE(ABORT,'Fallo segunda línea'); END;`);
    previo = foto();
    assert.throws(() => s.recibir(rollback.id, { clave_operacion: clave(), lineas: rollback.lineas.map((l) => l.id) }, actor), /Fallo segunda/);
    assert.equal(foto(), previo); db.exec('DROP TRIGGER fixture_fallo_segunda');
    // Registro y recepción inicial selectiva, sin nueva cabecera al finalizar.
    const inicial = datos([linea(), linea({ modalidad: 'domicilio', entrega_estimada_dias: 0 })]);
    inicial.grupos[0].recibir_lineas = [0];
    const parcial = s.guardarAdquisicion(inicial, actor).compras[0];
    assert.equal(parcial.recibidas, 1); assert.equal(parcial.estado, 'pendiente');
    // Dos conexiones reales parten a la vez, con claves distintas sobre la misma línea.
    const barrera = new SharedArrayBuffer(4);
    const trabajos = [1, 2].map((i) => new Worker(__filename, { workerData: { ruta: process.env.DB_PATH, barrera,
      id: parcial.id, lineas: [parcial.lineas[1].id], clave: clave() } }));
    await Promise.all(trabajos.map((w) => new Promise((resolve, reject) => { w.once('message', resolve); w.once('error', reject); })));
    const resultados = trabajos.map((w) => new Promise((resolve, reject) => { w.once('message', resolve); w.once('error', reject); }));
    Atomics.store(new Int32Array(barrera), 0, 1); Atomics.notify(new Int32Array(barrera), 0);
    assert.ok((await Promise.all(resultados)).every((r) => r.recibidas === 2), 'Ambas sesiones retornan sin doble entrada');
    assert.equal(s.obtener(parcial.id).recibidas, 2);
    assert.equal(db.prepare('SELECT count(*) n FROM movimientos_inventario WHERE clave_operacion=?').get(`compra-${parcial.id}-linea-${parcial.lineas[1].id}`).n, 1);
    // Comprobantes: evidencia BLOB privada, quotas y respaldo consistente.
    const a = crearServicioComprobantes(db);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ9sAAAAASUVORK5CYII=', 'base64');
    // Fixture PNG con CRC calculado para no depender de metadatos externos.
    let pos = 8;
    while (pos < png.length) {
      const len = png.readUInt32BE(pos); let crc = 0xffffffff;
      for (const b of png.subarray(pos + 4, pos + 8 + len)) { crc ^= b; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
      png.writeUInt32BE((crc ^ 0xffffffff) >>> 0, pos + 8 + len); pos += len + 12;
    }
    function pdfFixture(comentario = '') {
      const cabecera = `%PDF-1.4\n% ${comentario}\n`;
      const objeto1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
      const objeto2 = '2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n';
      const cuerpo = cabecera + objeto1 + objeto2;
      return Buffer.from(cuerpo + `xref\n0 3\n0000000000 65535 f \n${String(cabecera.length).padStart(10, '0')} 00000 n \n${String(cabecera.length + objeto1.length).padStart(10, '0')} 00000 n \ntrailer\n<< /Size 3 /Root 1 0 R >>\nstartxref\n${cuerpo.length}\n%%EOF\n`);
    }
    const pdf = pdfFixture();
    previo = foto(); a.referencia(id, { referencia: 'F-02' }, actor);
    const adjunto = a.adjuntar(id, 'Factura.png', 'image/png', png, actor);
    assert.equal(a.adjuntar(id, 'Duplicado.png', 'image/png', png, actor).id, adjunto.id);
    a.adjuntar(id, 'Factura.pdf', 'application/pdf', pdf, actor);
    assert.equal(foto(), previo);
    assert.equal(s.obtener(id).comprobante, 'F-02');
    assert.throws(() => a.adjuntar(id, '../Factura.png', 'image/png', png, actor), /Nombre/);
    assert.throws(() => a.adjuntar(id, 'falso.png', 'image/png', Buffer.from('<html>'), actor), /Contenido/);
    assert.throws(() => a.adjuntar(id, 'falso.pdf', 'application/pdf', png, actor), /Contenido/);
    assert.throws(() => a.adjuntar(id, 'grande.pdf', 'application/pdf', Buffer.alloc(MAX_BYTES + 1), actor), /5 MiB/);
    assert.throws(() => a.adjuntar(id, 'Factura.png', 'image/png', png, null), /identificado/);
    assert.throws(() => a.archivo(1, adjunto.id), /no encontrado/);
    assert.throws(() => validarArchivo('falso.jpg', 'image/jpeg', pdf), /Contenido/);
    assert.throws(() => validarArchivo('activo.pdf', 'application/pdf', pdfFixture('/JavaScript')), /Contenido/);
    const cuotaCompra = s.guardarAdquisicion(datos(), actor).compras[0];
    for (let k = 0; k < 10; k++) a.adjuntar(cuotaCompra.id, `Fixture-${k}.pdf`, 'application/pdf', pdfFixture(String(k)), actor);
    assert.throws(() => a.adjuntar(cuotaCompra.id, 'Extra.pdf', 'application/pdf', pdfFixture('extra'), actor), /10 adjuntos/);
    const bytesCompra = s.guardarAdquisicion(datos(), actor).compras[0];
    for (let k = 0; k < 6; k++) db.prepare(`INSERT INTO compra_adjuntos(compra_id,nombre,mime,contenido,sha256,usuario) VALUES (?,'Fixture cuota.pdf','application/pdf',zeroblob(?),?,'Fixture')`)
      .run(bytesCompra.id, MAX_BYTES, `fixture-cuota-${k}`);
    assert.throws(() => a.adjuntar(bytesCompra.id, 'Extra.pdf', 'application/pdf', pdf, actor), /30 MiB/);
    const backup = crearRespaldo(db, process.env.DB_PATH, { prefijo: 'fixture-adjuntos' });
    const copia = abrir(backup);
    assert.deepEqual(Buffer.from(copia.prepare('SELECT contenido FROM compra_adjuntos WHERE id=?').get(adjunto.id).contenido), png); copia.close();
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    db.close(); db = abrir(process.env.DB_PATH); s = crearServicioCompras(db);
    assert.equal(s.obtener(parcial.id).recibidas, 2);
    assert.equal(s.obtener(id).adjuntos.length, 2);
    // HTTP focalizado: middleware administrativo real sobre la conexión aislada.
    // Inyectar solo db.js evita importar su apertura automática o server/index.js.
    const { randomBytes, createHash } = require('node:crypto');
    const token = randomBytes(32).toString('hex'), cookie = randomBytes(32).toString('hex');
    process.env.ADMIN_TOKEN = token;
    const config = require('../server/config');
    config.adminToken = token;
    assert.equal(path.resolve(config.dbPath), path.resolve(process.env.DB_PATH));
    const marca = require('../server/seguridad-pruebas').validarBasePruebas(config);
    const rutaModulo = require.resolve('../server/db');
    require.cache[rutaModulo] = { id: rutaModulo, filename: rutaModulo, loaded: true, exports: { db } };
    const express = require('express'), app = express();
    const adminId = Number(db.prepare("INSERT INTO administradores(usuario,password_hash,salt) VALUES ('Fixture HTTP','fixture','fixture')").run().lastInsertRowid);
    db.prepare('INSERT INTO sesiones_admin VALUES (?,?,?)').run(createHash('sha256').update(cookie).digest('hex'), adminId, Date.now() + 60000);
    app.use(express.json({ limit: '100kb' }));
    app.use((req, res, next) => {
      res.set('X-Qente-Test-DB', marca);
      if (req.get('X-Qente-Test-DB') !== marca) return res.status(403).end();
      next();
    });
    app.use('/api/admin/compras', require('../server/middleware/admin').requiereAdmin, require('../server/routes/compras'));
    const http = await new Promise((resolve) => { const h = app.listen(0, '127.0.0.1', () => resolve(h)); });
    try {
      const base = `http://127.0.0.1:${http.address().port}`;
      async function pedir(ruta, opciones = {}) {
        const r = await fetch(base + ruta, { ...opciones, headers: { 'X-Qente-Test-DB': marca, ...opciones.headers } });
        assert.equal(r.headers.get('X-Qente-Test-DB'), marca);
        return r;
      }
      const ruta = `/api/admin/compras/${id}/adjuntos/${adjunto.id}`;
      assert.equal((await pedir(ruta)).status, 401);
      assert.equal((await pedir(ruta, { headers: { Authorization: 'Bearer invalido' } })).status, 403);
      const r = await pedir(ruta, { headers: { Authorization: `Bearer ${token}` } });
      assert.equal(r.status, 200); assert.equal(r.headers.get('X-Content-Type-Options'), 'nosniff');
      assert.match(r.headers.get('Content-Security-Policy'), /sandbox/);
      assert.match(r.headers.get('Cache-Control'), /no-store/);
      assert.deepEqual(Buffer.from(await r.arrayBuffer()), png);
      assert.equal((await pedir(`/api/admin/compras/1/adjuntos/${adjunto.id}`, { headers: { Authorization: `Bearer ${token}` } })).status, 404);
      const pdfId = s.obtener(id).adjuntos.find((a) => a.mime === 'application/pdf').id;
      assert.match((await pedir(`/api/admin/compras/${id}/adjuntos/${pdfId}`, { headers: { Authorization: `Bearer ${token}` } })).headers.get('Content-Disposition'), /^attachment/);
      const subir = `/api/admin/compras/${id}/adjuntos`;
      const uploadHeaders = { 'Content-Type': 'image/png', 'X-Archivo-Nombre': 'Factura.png', Cookie: `qente_sesion=${cookie}` };
      assert.equal((await pedir(subir, { method: 'POST', body: png, headers: { ...uploadHeaders, Origin: 'https://otro.invalid' } })).status, 403);
      assert.equal((await pedir(subir, { method: 'POST', body: png, headers: { ...uploadHeaders, Origin: base } })).status, 201);
      assert.equal((await pedir(subir, { method: 'POST', body: Buffer.alloc(MAX_BYTES + 1), headers: uploadHeaders })).status, 413);
      assert.equal((await pedir(subir, { method: 'POST', body: png, headers: { ...uploadHeaders, 'X-Archivo-Nombre': '%0d%0aarchivo.png' } })).status, 400);
      assert.equal((await pedir(subir, { method: 'POST', body: png, headers: { 'Content-Type': 'image/png', 'X-Archivo-Nombre': 'Factura.png' } })).status, 401);
    } finally { await new Promise((resolve) => http.close(resolve)); delete require.cache[rutaModulo]; }
    // Migración aborta ante evidencia incompleta y revierte el esquema.
    const mal = abrir(path.join(carpeta, 'historico-inconsistente.db'));
    try {
      esquema(mal); fixture(mal);
      mal.exec(`INSERT INTO compras(proveedor_id,proveedor_nombre,proveedor_documento,proveedor_observaciones,fecha,total_centimos,usuario,modificado_por,estado,recibido_en,recibido_por)
        VALUES(1,'Fixture','','','2026-12-03',0,'Fixture','Fixture','recibida','2026-12-03','Fixture');`);
      assert.throws(() => migrarComprasFix02(mal), /inconsistente/);
      assert.equal(mal.prepare("SELECT count(*) n FROM pragma_table_info('compra_lineas') WHERE name='modalidad'").get().n, 0);
      assert.equal(mal.prepare('SELECT 1 FROM migraciones_qente WHERE version=?').get('QENTE-008-FIX-02'), undefined);
    } finally { mal.close(); }
    const previa = abrir(respaldoPrevio);
    try {
      previa.exec(`CREATE TRIGGER fixture_fallo_migracion BEFORE INSERT ON migraciones_qente WHEN NEW.version='QENTE-008-FIX-02'
        BEGIN SELECT RAISE(ABORT,'Fallo final migración'); END`);
      assert.throws(() => migrarComprasFix02(previa), /Fallo final migración/);
      assert.equal(previa.prepare("SELECT count(*) n FROM pragma_table_info('compra_lineas') WHERE name='modalidad'").get().n, 0);
      assert.deepEqual(previa.prepare('SELECT * FROM movimientos_inventario').all(), antesMigracion);
    } finally { previa.close(); }
    console.log('FIX-02 OK: agrupación, recepción progresiva/CPP, idempotencia/concurrencia, rollback, historia, BLOB y respaldo.');
    console.log(`Bases aisladas conservadas: ${carpeta}`);
  } finally { db.close(); }
}
