'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { claveCategoria, migrarCatalogo } = require('./migrations/catalogo');
const { registrarFuncionesPresentaciones, migrarPresentaciones } = require('./migrations/presentaciones');
const { VERSION, migrarBase } = require('./migrations/base');
const { migrarInventario } = require('./migrations/inventario');
const { migrarRecetas } = require('./migrations/recetas');
const { migrarProveedores } = require('./migrations/proveedores');
const { migrarCompras } = require('./migrations/compras');
const { migrarComprasFix } = require('./migrations/compras-fix-01');
const { migrarComprasFix02 } = require('./migrations/compras-fix-02');
const { migrarComplementos } = require('./migrations/complementos');
const { migrarVentas } = require('./migrations/ventas');
const { migrarCaja } = require('./migrations/caja');
const { migrarComprobantesVentas } = require('./migrations/comprobantes-ventas');
const { crearRespaldo, verificarIntegridad } = require('./respaldo');

function dentroDe(carpeta, archivo) {
  const relativo = path.relative(carpeta, archivo);
  return relativo !== '' && !relativo.startsWith(`..${path.sep}`) && relativo !== '..' && !path.isAbsolute(relativo);
}

function validarRuta(config) {
  if (!config.produccion) return;
  if (!config.dbPathDeclarado || !path.isAbsolute(config.dbPathDeclarado)) {
    throw new Error('Producción exige DB_PATH explícita y absoluta; no se abrirá una base por defecto.');
  }
  const railway = Boolean(process.env.RAILWAY_ENVIRONMENT_ID || process.env.RAILWAY_SERVICE_ID);
  const montaje = process.env.RAILWAY_VOLUME_MOUNT_PATH;
  if (railway && !montaje) throw new Error('Railway exige un volumen persistente montado antes del arranque.');
  if (montaje) {
    if (!path.isAbsolute(montaje) || !dentroDe(path.resolve(montaje), config.dbPath)) {
      throw new Error('DB_PATH debe estar dentro del volumen persistente.');
    }
    // Comprobar también el destino real: no aceptar enlaces que salgan del volumen.
    const volumenReal = fs.realpathSync(montaje);
    const padreReal = fs.realpathSync(path.dirname(config.dbPath));
    const destinoReal = fs.existsSync(config.dbPath) ? fs.realpathSync(config.dbPath) : path.join(padreReal, path.basename(config.dbPath));
    if (!dentroDe(volumenReal, destinoReal)) throw new Error('El destino real de SQLite está fuera del volumen.');
  }
}

function funciones(db) {
  db.function('clave_categoria', { deterministic: true }, claveCategoria);
  registrarFuncionesPresentaciones(db);
  require('./services/reservas').registrarFuncionesReservas(db);
}

function abrirAlmacenamiento(config, { inicializar = false } = {}) {
  validarRuta(config);
  let existia = fs.existsSync(config.dbPath);
  if (inicializar) {
    // Nunca aceptar una base existente, ni siquiera un archivo vacío.
    if (!config.produccion) fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
    fs.closeSync(fs.openSync(config.dbPath, 'wx'));
    existia = false;
  } else if (config.produccion && !existia) {
    throw new Error('La base esperada no existe. Restaurar una copia verificada o autorizar la inicialización por CLI.');
  }
  if (!config.produccion) fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

  // Inspección antes de modificar journal, esquema o datos.
  if (existia) {
    const lectura = new DatabaseSync(config.dbPath, { readOnly: true });
    try {
      funciones(lectura);
      verificarIntegridad(lectura);
      if (config.produccion) {
        if (!lectura.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='productos'").get()) {
          throw new Error('La base de producción no contiene el catálogo esperado; no se inicializará automáticamente.');
        }
        lectura.prepare('SELECT id,nombre,precio,categoria FROM productos LIMIT 0').all();
      }
    } finally { lectura.close(); }
  }

  const db = new DatabaseSync(config.dbPath);
  try {
    funciones(db);
    const tieneDiario = Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='migraciones_qente'").get());
    const aplicadas = tieneDiario ? new Set(db.prepare('SELECT version FROM migraciones_qente').all().map((r) => r.version)) : new Set();
    const migraciones = [[VERSION, migrarBase], ['QENTE-005-B', migrarCatalogo], ['QENTE-005-C', migrarPresentaciones], ['QENTE-004-C', migrarInventario], ['QENTE-006', migrarRecetas], ['QENTE-007', migrarProveedores], ['QENTE-008-BC', migrarCompras], ['QENTE-008-FIX-01', migrarComprasFix], ['QENTE-008-FIX-02', migrarComprasFix02], ['QENTE-009-FIX-02', migrarComplementos]];
    migraciones.push(['QENTE-009-B', migrarVentas]);
    migraciones.push(['QENTE-009-C', migrarCaja]);
    migraciones.push(['QENTE-009-D', migrarComprobantesVentas]);
    migraciones.push(['QENTE-MVP-FINAL', require('./migrations/notificaciones').migrarNotificaciones]);
    const pendientes = migraciones.filter(([version]) => !aplicadas.has(version));
    if (existia && pendientes.length && db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get()) {
      crearRespaldo(db, config.dbPath, { prefijo: aplicadas.has('QENTE-005-C') ? 'qente-pre-migracion' : 'qente-pre-005-c' });
    }
    db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
    for (const [version, migrar] of pendientes) {
      try {
        migrar(db);
        console.log(`Migración ${version}: aplicada.`);
      } catch (error) {
        console.error(`Migración ${version}: falló; no se iniciará el servidor.`);
        throw error;
      }
    }
    verificarIntegridad(db);
    console.log(`SQLite: ${config.dbPath}; migraciones pendientes: ${pendientes.length}; integridad: ok.`);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

module.exports = { abrirAlmacenamiento, validarRuta, dentroDe };
