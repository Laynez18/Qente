// Comprobación técnica acotada. Solo SQLite :memory:, sin servidor/config/db.js.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { migrarBase } = require('../server/migrations/base');
const { migrarCatalogo } = require('../server/migrations/catalogo');
const { migrarPresentaciones } = require('../server/migrations/presentaciones');
const { migrarInventario } = require('../server/migrations/inventario');
const { migrarRecetas } = require('../server/migrations/recetas');
const { migrarProveedores } = require('../server/migrations/proveedores');
const { crearServicioProveedores } = require('../server/services/proveedores');
const db = new DatabaseSync(':memory:');
try {
  db.exec('PRAGMA foreign_keys=ON');
  for (const migrar of [migrarBase, migrarCatalogo, migrarPresentaciones, migrarInventario, migrarRecetas]) migrar(db);
  // Fixture local aislado, no alta ni ajuste sobre datos operativos.
  const litro = db.prepare("SELECT id FROM unidades_medida WHERE abreviatura='l'").get().id;
  const gramo = db.prepare("SELECT id FROM unidades_medida WHERE abreviatura='g'").get().id;
  const categoria = db.prepare('SELECT id FROM categorias_insumo LIMIT 1').get().id;
  const insumo = Number(db.prepare('INSERT INTO insumos(nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario) VALUES (?,?,?,?,?,?)')
    .run('Artículo aislado', categoria, litro, 17, 0, 5).lastInsertRowid);
  const tablas = ['insumos', 'unidades_medida', 'categorias_insumo', 'productos', 'presentaciones_producto',
    'recetas_presentacion', 'ingredientes_receta', 'movimientos_inventario'];
  const snapshot = () => JSON.stringify(Object.fromEntries(tablas.map((t) => [t, db.prepare(`SELECT * FROM ${t}`).all()])));
  const antes = snapshot();
  migrarProveedores(db);
  migrarProveedores(db);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM migraciones_qente WHERE version='QENTE-007'").get().n, 1);
  const s = crearServicioProveedores(db);
  assert.equal(s.listar({}).total, 0); // Preparación SQL y contrato de paginación.
  assert.ok(s.catalogos().categorias.length);
  const p = s.guardarProveedor(null, { nombre: 'Proveedor aislado', modalidades: ['presencial'], direccion: 'Referencia que debe conservarse' });
  assert.throws(() => s.guardarProveedor(p.id, { ...p, direccion: '' }), /Confirma/);
  assert.equal(s.obtener(p.id).direccion, p.direccion);
  const d = { proveedor_id: p.id, insumo_id: insumo, presentacion: 'Caja', cantidad: 12, unidad_medida_id: litro, precio_referencial: '48.00' };
  const o = s.guardarOferta(null, d);
  assert.equal(o.precio_centimos, 4800);
  assert.equal(o.precio_por_base, 4);
  assert.equal(o.unidades.some((u) => u.id === litro), true);
  assert.throws(() => s.guardarOferta(null, { ...d, presentacion: 'Unidad incompatible', unidad_medida_id: gramo }), /incompatibles/);
  assert.throws(() => s.guardarOferta(null, { ...d, presentacion: 'Cantidad cero', cantidad: 0 }), /Cantidad/);
  assert.throws(() => s.guardarOferta(null, { ...d, presentacion: 'Importe inválido', precio_referencial: '1.234' }), /decimales/);
  assert.throws(() => s.guardarOferta(null, d), /Ya existe/);
  assert.throws(() => s.guardarProveedor(p.id, { ...p, version: 0 }), /cambió/);
  const desconocido = s.guardarOferta(null, { ...d, presentacion: 'Sin precio', precio_referencial: null });
  const gratis = s.guardarOferta(null, { ...d, presentacion: 'Precio cero', precio_referencial: 0 });
  assert.equal(desconocido.precio_por_base, null);
  assert.equal(gratis.precio_por_base, 0);
  assert.throws(() => s.guardarOferta(o.id, { ...d, version: o.version, precio_referencial: null }), /Confirma/);
  assert.throws(() => db.prepare('INSERT INTO ofertas_proveedor(proveedor_id,insumo_id,presentacion,cantidad,unidad_medida_id) VALUES (?,?,?,?,?)')
    .run(p.id, 999999, 'FK inválida', 1, litro), /FOREIGN KEY/);
  s.estadoOferta(o.id, { estado: 0, version: o.version });
  const inactivo = s.estadoProveedor(p.id, { estado: 0, version: p.version });
  assert.equal(s.ofertasDisponibles({}).total, 0);
  s.estadoProveedor(p.id, { estado: 1, version: inactivo.version });
  assert.equal(s.obtenerOferta(o.id).estado, 0); // No reactivación individual implícita.
  assert.equal(s.ofertasDisponibles({}).total, 2);
  assert.throws(() => db.prepare('DELETE FROM proveedores WHERE id=?').run(p.id), /No se permite/);
  assert.throws(() => db.prepare('DELETE FROM ofertas_proveedor WHERE id=?').run(o.id), /No se permite/);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.equal(snapshot(), antes, 'Proveedores no debe escribir datos de otros módulos');
  const routerAdmin = readFileSync(new URL('../server/routes/admin.js', import.meta.url), 'utf8');
  const autorizacion = routerAdmin.indexOf('router.use(requiereAdmin)'), montaje = routerAdmin.indexOf("router.use('/proveedores'");
  assert.ok(autorizacion >= 0 && montaje > autorizacion);
  const middleware = readFileSync(new URL('../server/middleware/admin.js', import.meta.url), 'utf8');
  assert.ok(middleware.includes('return mismoOrigen(req, res, next)'));
  console.log('QENTE-007: migración idempotente, FK, importes, conversión, bajas lógicas y aislamiento OK (:memory:).');
} finally { db.close(); }
