'use strict';
// Solo integridad/persistencia/conversión/seguridad en temporal, sin UI.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { migrarBase } = require('../server/migrations/base');
const { migrarCatalogo, claveCategoria } = require('../server/migrations/catalogo');
const { migrarPresentaciones, registrarFuncionesPresentaciones } = require('../server/migrations/presentaciones');
const { migrarInventario } = require('../server/migrations/inventario');
const { migrarRecetas } = require('../server/migrations/recetas');
const { migrarComplementos } = require('../server/migrations/complementos');
const { crearServicioRecetas } = require('../server/services/recetas');
const { crearServicioComplementos } = require('../server/services/complementos');
const { crearRespaldo } = require('../server/respaldo');
async function main() {
  const carpeta = fs.mkdtempSync(path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode', 'qente-complementos-'));
  process.env.NODE_ENV = 'test'; process.env.DB_PATH = path.join(carpeta, 'aislada.db');
  let db = new DatabaseSync(process.env.DB_PATH);
  const funciones = () => { db.function('clave_categoria', { deterministic: true }, claveCategoria); registrarFuncionesPresentaciones(db); db.exec('PRAGMA foreign_keys=ON'); };
  function preparar(d) {
    d.exec('PRAGMA foreign_keys=ON'); migrarBase(d);
    d.exec(`INSERT INTO productos(id,nombre,precio,categoria) VALUES(1,'Fixture bebida A',8,'Fixture bebidas'),(2,'Fixture bebida B',6,'Fixture bebidas'),(3,'Fixture alimento',4,'Fixture alimentos');
      INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario,estado) VALUES
      (1,'Fixture ingrediente kg',1,1,10,0,40,1),(2,'Fixture sobres',1,5,100,0,0.10,1),
      (3,'Fixture inactivo',1,5,10,0,0,0),(4,'Fixture costo NULL',1,5,5,0,NULL,1);`);
    migrarCatalogo(d); d.exec("UPDATE productos SET tipo='preparado'"); migrarPresentaciones(d); migrarInventario(d); migrarRecetas(d);
  }
  const foto = () => JSON.stringify(['insumos', 'movimientos_inventario', 'productos', 'ingredientes_receta', 'recetas_presentacion', 'pedidos', 'pedido_items']
    .map((t) => db.prepare(`SELECT * FROM ${t} ORDER BY id`).all()));
  try {
    preparar(db); funciones();
    const recetas = crearServicioRecetas(db), pp = db.prepare('SELECT id FROM presentaciones_producto WHERE producto_id IN (1,2) ORDER BY producto_id').all();
    for (const p of pp) recetas.guardar(p.id, { revision_id: null, ingredientes: [{ insumo_id: 1, cantidad: 10, unidad_medida_id: 2 }] }, 'Fixture');
    const antes = foto(), backup = crearRespaldo(db, process.env.DB_PATH, { prefijo: 'fixture-pre-complementos' });
    migrarComplementos(db); migrarComplementos(db);
    assert.equal(foto(), antes); assert.equal(db.prepare('SELECT count(*) n FROM complementos_servicio').get().n, 0);
    for (const t of ['insumos', 'movimientos_inventario']) for (const accion of ['INSERT', 'UPDATE', 'DELETE'])
      db.exec(`CREATE TRIGGER fixture_${t}_${accion} BEFORE ${accion} ON ${t} BEGIN SELECT RAISE(ABORT,'Inventario no debe cambiar'); END;`);
    let s = crearServicioComplementos(db);
    const categoria = db.prepare('SELECT categoria_id FROM productos WHERE id=1').get().categoria_id;
    const alimento = db.prepare('SELECT categoria_id FROM productos WHERE id=3').get().categoria_id;
    const datos = { categoria_id: categoria, insumo_id: 2, cantidad: 2, unidad_medida_id: 5 };
    let r = s.guardar(null, datos, 'Fixture');
    assert.equal(s.resolver(categoria, 3)[0].cantidad_base, 6);
    assert.equal(s.resolver(alimento, 3).length, 0);
    assert.throws(() => s.guardar(null, datos, 'Fixture'), /UNIQUE/);
    for (const cantidad of [0, -1, NaN, Infinity, 1e13]) assert.throws(() => s.guardar(null, { ...datos, cantidad }, 'Fixture'), /Cantidad/);
    assert.throws(() => s.guardar(null, { ...datos, cantidad: 1.5 }, 'Fixture'), /enteras/);
    assert.throws(() => s.guardar(null, { ...datos, insumo_id: 3 }, 'Fixture'), /activos/);
    assert.throws(() => s.guardar(null, { ...datos, unidad_medida_id: 1 }, 'Fixture'), /convert|compat|familia|unidades/i);
    assert.throws(() => s.guardar(null, { ...datos, categoria_id: 9999 }, 'Fixture'), /activos/);
    assert.throws(() => s.guardar(null, datos, ''), /Responsable/);
    assert.throws(() => db.prepare("INSERT INTO complementos_servicio(categoria_id,insumo_id,cantidad,unidad_medida_id,usuario) VALUES (9999,2,1,5,'Fixture')").run(), /FOREIGN KEY/);
    r = s.guardar(r.id, { ...datos, cantidad: 3, version: r.version }, 'Fixture');
    assert.equal(r.cantidad_base, 3);
    assert.throws(() => s.guardar(r.id, { ...datos, version: 1 }, 'Fixture'), /cambió/);
    r = s.cambiarEstado(r.id, { version: r.version, estado: 0 }, 'Fixture'); assert.equal(s.resolver(categoria, 1).length, 0);
    r = s.cambiarEstado(r.id, { version: r.version, estado: 1 }, 'Fixture');
    const calculo = s.preliminar({ lineas: pp.map((p) => ({ presentacion_id: p.id, cantidad: 3 })) });
    assert.equal(calculo.consumos.find((i) => i.insumo_id === 2).cantidad_base, 18);
    assert.equal(calculo.consumos.find((i) => i.insumo_id === 1).cantidad_base, 0.06);
    assert.equal(calculo.costo_comercial, 4.2); assert.equal(calculo.disponible, true);
    const gramos = s.guardar(null, { ...datos, insumo_id: 1, cantidad: 20, unidad_medida_id: 2 }, 'Fixture');
    assert.equal(s.resolver(categoria, 3).find((i) => i.id === gramos.id).cantidad_base, 0.06);
    const solapado = s.preliminar({ lineas: [{ presentacion_id: pp[0].id, cantidad: 3 }] });
    assert.equal(solapado.costo_comercial, null); assert.equal(solapado.disponible, null); assert.ok(solapado.consumos.some((i) => i.solapamiento));
    s.cambiarEstado(gramos.id, { version: gramos.version, estado: 0 }, 'Fixture');
    const desconocido = s.guardar(null, { ...datos, insumo_id: 4, cantidad: 1 }, 'Fixture');
    assert.equal(s.preliminar({ lineas: [{ presentacion_id: pp[0].id, cantidad: 1 }] }).costo_comercial, null);
    s.cambiarEstado(desconocido.id, { version: desconocido.version, estado: 0 }, 'Fixture');
    assert.equal(s.articulos({ q: "';DROP TABLE insumos;--" }).total, 0);
    assert.equal(s.articulos({ q: 'Fixture', categoria_inventario_id: '1', categoria_id: String(categoria) }).limite, 5);
    assert.ok(s.articulos({ categoria_id: String(categoria) }).relacionados.some((r) => r.insumo_id === 2 && r.estado));
    db.exec(`CREATE TRIGGER fixture_fallo BEFORE UPDATE ON complementos_servicio BEGIN SELECT RAISE(ABORT,'Fallo inyectado'); END;`);
    assert.throws(() => s.guardar(r.id, { ...datos, cantidad: 4, version: r.version }, 'Fixture'), /Fallo inyectado/);
    assert.equal(s.obtener(r.id).cantidad, 3); db.exec('DROP TRIGGER fixture_fallo');
    assert.equal(foto(), antes);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok'); assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    db.close(); db = new DatabaseSync(process.env.DB_PATH); funciones(); s = crearServicioComplementos(db);
    assert.equal(s.obtener(r.id).cantidad, 3); assert.equal(s.obtener(r.id).estado, 1);
    const fallo = new DatabaseSync(backup);
    try {
      fallo.function('clave_categoria', { deterministic: true }, claveCategoria); registrarFuncionesPresentaciones(fallo);
      fallo.exec("CREATE TRIGGER fixture_version BEFORE INSERT ON migraciones_qente WHEN NEW.version='QENTE-009-FIX-02' BEGIN SELECT RAISE(ABORT,'Fallo migración'); END;");
      assert.throws(() => migrarComplementos(fallo), /Fallo migración/);
      assert.equal(fallo.prepare("SELECT 1 FROM sqlite_master WHERE name='complementos_servicio'").get(), undefined);
    } finally { fallo.close(); }
    // Seguridad HTTP focalizada: conexión temporal inyectada, no arranque operativo.
    const crypto = require('node:crypto'), token = crypto.randomBytes(32).toString('hex');
    process.env.ADMIN_TOKEN = token;
    const config = require('../server/config'); config.adminToken = token;
    assert.equal(config.dbPath, process.env.DB_PATH);
    const marca = require('../server/seguridad-pruebas').validarBasePruebas(config);
    const moduloDB = require.resolve('../server/db');
    require.cache[moduloDB] = { id: moduloDB, filename: moduloDB, loaded: true, exports: { db } };
    const express = require('express'), app = express();
    app.use(express.json());
    app.use((req, res, next) => { res.set('X-Qente-Test-DB', marca); if (req.get('X-Qente-Test-DB') !== marca) return res.sendStatus(403); next(); });
    app.use('/api/admin/recetas/complementos', require('../server/middleware/admin').requiereAdmin, require('../server/routes/complementos').crearRouterComplementos(db));
    const servidor = await new Promise((resolve) => { const h = app.listen(0, '127.0.0.1', () => resolve(h)); });
    try {
      const base = `http://127.0.0.1:${servidor.address().port}/api/admin/recetas/complementos`;
      const consulta = async (extra = {}) => { const r = await fetch(base, { ...extra, headers: { 'X-Qente-Test-DB': marca, ...extra.headers } }); assert.equal(r.headers.get('X-Qente-Test-DB'), marca); return r; };
      assert.equal((await consulta()).status, 401);
      assert.equal((await consulta({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })).status, 401);
      assert.equal((await consulta({ headers: { Authorization: 'Bearer incorrecto' } })).status, 403);
      assert.equal((await consulta({ headers: { Authorization: `Bearer ${token}` } })).status, 200);
      assert.equal((await consulta({ method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...datos, cantidad: 0 }) })).status, 400);
      assert.equal((await consulta({ method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...datos, categoria_id: alimento }) })).status, 201);
    } finally { await new Promise((resolve) => servidor.close(resolve)); delete require.cache[moduloDB]; }
    assert.equal(foto(), antes);
    console.log('Complementos OK: migración/rollback, FK/duplicados, versiones, conversiones, consolidación/solapamientos, NULL, persistencia, seguridad y stock intacto.');
    console.log(`Base aislada conservada: ${carpeta}`);
  } finally { db.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
