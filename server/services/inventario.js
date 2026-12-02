'use strict';

const { db } = require('../db');
const { convertir, multiplicar } = require('./conversiones');
const movimientos = require('./movimientos');

// Única definición del estado operativo: reutilizable por futuros módulos.
const ESTADO_STOCK_SQL = `CASE
  WHEN i.stock_actual = 0 THEN 'sin_stock'
  WHEN i.stock_actual < i.stock_minimo THEN 'stock_bajo'
  ELSE 'en_stock' END`;
const CONSULTA_BASE = `SELECT i.*, c.nombre AS categoria, u.nombre AS unidad,
  u.abreviatura AS unidad_abreviatura, ${ESTADO_STOCK_SQL} AS estado_stock
  FROM insumos i
  JOIN categorias_insumo c ON c.id = i.categoria_id
  JOIN unidades_medida u ON u.id = i.unidad_medida_id`;
const ESTADOS_STOCK = ['en_stock', 'stock_bajo', 'sin_stock'];

function fallo(error, campos = {}, status = 400) {
  throw Object.assign(new Error(error), { status, campos });
}

function idValido(valor) {
  return Number.isSafeInteger(valor) && valor > 0;
}

function enteroConsulta(valor, predeterminado, maximo = Number.MAX_SAFE_INTEGER) {
  if (valor === undefined) return predeterminado;
  if (typeof valor !== 'string' || !/^[1-9]\d*$/.test(valor) ||
      !idValido(Number(valor)) || Number(valor) > maximo) fallo('Parámetros de paginación o categoría inválidos.');
  return Number(valor);
}

function catalogos() {
  return {
    categorias: db.prepare('SELECT id, nombre FROM categorias_insumo WHERE estado = 1 ORDER BY nombre').all(),
    unidades: db.prepare('SELECT id, nombre, abreviatura FROM unidades_medida ORDER BY id').all(),
  };
}

function obtener(id, soloActivo = false) {
  if (!idValido(id)) fallo('ID de insumo inválido.');
  const insumo = db.prepare(`${CONSULTA_BASE} WHERE i.id = ? ${soloActivo ? 'AND i.estado = 1' : ''}`).get(id);
  if (!insumo) fallo('Artículo no encontrado.', {}, 404);
  return conValor(insumo);
}

function conValor(i) {
  // Valor orientativo; nunca sustituye un costo desconocido por cero.
  return { ...i, valor_existencias: i.costo_unitario === null ? null : multiplicar(i.stock_actual, i.costo_unitario, false) };
}

function listar(query) {
  const paginaSolicitada = enteroConsulta(query.pagina, 1);
  const limite = enteroConsulta(query.limite, 10, 50);
  const condiciones = ['1=1'];
  const params = [];
  const actividad = query.estado ?? 'todos';
  if (!['todos', 'activos', 'inactivos'].includes(actividad)) fallo('Estado inválido.');
  if (actividad !== 'todos') {
    condiciones.push('estado = ?');
    params.push(actividad === 'activos' ? 1 : 0);
  }
  if (query.q !== undefined) {
    if (typeof query.q !== 'string' || query.q.length > 150) fallo('Búsqueda inválida.');
    // instr trata %, _ y comillas como texto, no como comodines SQL.
    condiciones.push('instr(lower(nombre), lower(?)) > 0');
    params.push(query.q.trim());
  }
  if (query.categoria_id !== undefined) {
    condiciones.push('categoria_id = ?');
    params.push(enteroConsulta(query.categoria_id));
  }
  if (query.estado_stock !== undefined) {
    if (!ESTADOS_STOCK.includes(query.estado_stock)) fallo('Estado de stock inválido.');
    condiciones.push('estado_stock = ?');
    params.push(query.estado_stock);
  }
  const base = `WITH inventario AS (${CONSULTA_BASE})`;
  const where = condiciones.join(' AND ');
  const total = db.prepare(`${base} SELECT COUNT(*) AS n FROM inventario WHERE ${where}`).get(...params).n;
  const paginas = Math.max(1, Math.ceil(total / limite));
  const pagina = Math.min(paginaSolicitada, paginas);
  const datos = db.prepare(`${base} SELECT * FROM inventario WHERE ${where}
    ORDER BY nombre COLLATE NOCASE, id LIMIT ? OFFSET ?`).all(...params, limite, (pagina - 1) * limite);
  return { datos: datos.map(conValor), total, pagina, limite, paginas };
}

function resumen() {
  const base = `WITH inventario AS (${CONSULTA_BASE})`;
  const indicadores = db.prepare(`${base} SELECT COUNT(*) AS total,
    COALESCE(SUM(estado_stock = 'en_stock'), 0) AS en_stock,
    COALESCE(SUM(estado_stock = 'stock_bajo'), 0) AS stock_bajo,
    COALESCE(SUM(estado_stock = 'sin_stock'), 0) AS sin_stock
    FROM inventario WHERE estado = 1`).get();
  const alertas = db.prepare(`${base} SELECT id, nombre, stock_actual, stock_minimo,
    unidad_abreviatura, estado_stock, actualizado_en
    FROM inventario WHERE estado = 1 AND estado_stock IN ('stock_bajo', 'sin_stock')
    ORDER BY actualizado_en DESC, id DESC LIMIT 10`).all();
  return { indicadores, alertas, limite_alertas: 10 };
}

function validar(datos, edicion = false) {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) fallo('Se requiere un objeto JSON.');
  if ('stock_actual' in datos || (edicion && 'stock_inicial' in datos)) {
    fallo('El stock actual solo podrá cambiar mediante movimientos.', { stock_inicial: 'No se permite modificar el stock actual.' });
  }
  const campos = {};
  const texto = (campo, maximo, obligatorio = false) => {
    const valor = datos[campo] ?? '';
    if (typeof valor !== 'string' || valor.length > maximo || (obligatorio && !valor.trim())) {
      campos[campo] = obligatorio ? `Campo obligatorio, máximo ${maximo} caracteres.` : `Máximo ${maximo} caracteres.`;
      return '';
    }
    return valor.trim();
  };
  const numero = (campo, opcional = false) => {
    const valor = datos[campo];
    if (opcional && (valor === undefined || valor === null || valor === '')) return null;
    if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0 || valor > 1e12) {
      campos[campo] = 'Ingresa un número entre 0 y 1 000 000 000 000.';
    }
    return valor;
  };
  const nombre = texto('nombre', 150, true);
  const descripcion = texto('descripcion', 2000);
  const imagen_url = texto('imagen_url', 2048);
  if (imagen_url) {
    try {
      const url = new URL(imagen_url);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error();
    } catch {
      campos.imagen_url = 'Utiliza una URL http o https sin credenciales.';
    }
  }
  const categoria_id = datos.categoria_id;
  const unidad_medida_id = datos.unidad_medida_id;
  if (!idValido(categoria_id) || !db.prepare('SELECT id FROM categorias_insumo WHERE id = ? AND estado = 1').get(categoria_id)) {
    campos.categoria_id = 'Selecciona una categoría activa.';
  }
  if (!idValido(unidad_medida_id) || !db.prepare('SELECT id FROM unidades_medida WHERE id = ?').get(unidad_medida_id)) {
    campos.unidad_medida_id = 'Selecciona una unidad válida.';
  }
  const stock_minimo = numero('stock_minimo');
  const costo_unitario = numero('costo_unitario', true);
  const stock_inicial = edicion ? undefined : numero('stock_inicial');
  if (Object.keys(campos).length) fallo('Revisa los campos del producto.', campos);
  return { nombre, categoria_id, unidad_medida_id, stock_minimo, costo_unitario, imagen_url, descripcion, stock_inicial };
}

function crear(datos, responsable) {
  const d = validar(datos);
  // El alta completa también es idempotente para no duplicar artículos al reintentar.
  if (typeof datos.clave_operacion !== 'string' || !/^[a-zA-Z0-9_-]{16,100}$/.test(datos.clave_operacion)) fallo('Se requiere una clave de operación válida.');
  return movimientos.transaccion(db, () => {
    const solicitud = JSON.stringify([d, responsable]);
    const previo = db.prepare('SELECT * FROM operaciones_alta_inventario WHERE clave=?').get(datos.clave_operacion);
    if (previo) {
      if (previo.solicitud !== solicitud) fallo('La clave ya se usó con otros datos.', {}, 409);
      return obtener(previo.insumo_id);
    }
    const resultado = db.prepare(`INSERT INTO insumos
      (nombre, categoria_id, unidad_medida_id, stock_actual, stock_minimo, costo_unitario, imagen_url, descripcion)
      VALUES (?, ?, ?, 0, ?, ?, ?, ?)`).run(d.nombre, d.categoria_id, d.unidad_medida_id,
      d.stock_minimo, d.costo_unitario, d.imagen_url, d.descripcion);
    const id = Number(resultado.lastInsertRowid);
    movimientos.registrarDentro(db, { insumo_id: id, tipo: 'stock_inicial', cantidad: d.stock_inicial,
      unidad_medida_id: d.unidad_medida_id, motivo: 'Stock inicial',
      clave_operacion: datos.clave_operacion }, responsable, 'inventario', { inicial: true });
    db.prepare('INSERT INTO operaciones_alta_inventario(clave,solicitud,insumo_id) VALUES (?,?,?)').run(datos.clave_operacion, solicitud, id);
    return obtener(id);
  });
}

function editar(id, datos) {
  return movimientos.transaccion(db, () => {
    const actual = obtener(id, true);
    const d = validar(datos, true);
    let stock = actual.stock_actual;
    if (actual.unidad_medida_id !== d.unidad_medida_id) {
      // En un cambio de base, mínimo/costo enviados deben seguir expresados en la
      // unidad anterior. Separar cambio de unidad de otras correcciones económicas.
      if (d.stock_minimo !== actual.stock_minimo || d.costo_unitario !== actual.costo_unitario) {
        fallo('Cambia la unidad por separado, sin modificar simultáneamente mínimo o costo.');
      }
      const anterior = movimientos.unidad(db, actual.unidad_medida_id);
      const nueva = movimientos.unidad(db, d.unidad_medida_id);
      stock = movimientos.calcular(() => convertir(stock, anterior, nueva));
      d.stock_minimo = movimientos.calcular(() => convertir(actual.stock_minimo, anterior, nueva));
      d.costo_unitario = actual.costo_unitario === null ? null :
        movimientos.calcular(() => convertir(actual.costo_unitario, nueva, anterior));
      if ([stock, d.stock_minimo, d.costo_unitario ?? 0].some((v) => v > 1e12)) fallo('El cambio de unidad supera los límites permitidos.');
    }
    db.prepare(`UPDATE insumos SET nombre=?, categoria_id=?, unidad_medida_id=?,
      stock_actual=?, stock_minimo=?, costo_unitario=?, imagen_url=?, descripcion=?,
      actualizado_en=datetime('now') WHERE id=?`)
      .run(d.nombre, d.categoria_id, d.unidad_medida_id, stock, d.stock_minimo, d.costo_unitario,
        d.imagen_url, d.descripcion, id);
    return obtener(id);
  });
}

function desactivar(id) {
  obtener(id);
  db.prepare("UPDATE insumos SET estado = 0, actualizado_en = datetime('now') WHERE id = ? AND estado = 1").run(id);
  return { ok: true };
}

function reactivar(id) {
  const i = obtener(id);
  if (!db.prepare('SELECT id FROM categorias_insumo WHERE id=? AND estado=1').get(i.categoria_id)) fallo('Reactiva primero la categoría del artículo.', {}, 409);
  db.prepare("UPDATE insumos SET estado=1, actualizado_en=datetime('now') WHERE id=?").run(id);
  return obtener(id);
}
function registrarMovimiento(datos, responsable) {
  if (!datos || !['merma', 'ajuste_positivo', 'ajuste_negativo'].includes(datos.tipo)) fallo('Inventario solo permite mermas y ajustes. Las entradas comerciales corresponden a Compras.');
  return movimientos.registrar(db, datos, responsable, 'inventario');
}
function historial(query) {
  const condiciones = ['1=1'], params = [];
  if (query.insumo_id !== undefined) { condiciones.push('m.insumo_id=?'); params.push(enteroConsulta(query.insumo_id)); }
  if (query.tipo !== undefined) {
    if (![...movimientos.TIPOS, 'saldo_apertura'].includes(query.tipo)) fallo('Tipo inválido.');
    condiciones.push('m.tipo=?'); params.push(query.tipo);
  }
  for (const [clave, operador] of [['desde', '>='], ['hasta', '<=']]) {
    if (query[clave] === undefined) continue;
    const valor = query[clave];
    if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor) ||
        !Number.isFinite(Date.parse(valor)) || new Date(valor).toISOString().slice(0, 10) !== valor) fallo('Fecha inválida.');
    condiciones.push(`m.creado_en ${operador} ?`);
    params.push(`${valor}T${clave === 'desde' ? '00:00:00.000' : '23:59:59.999'}Z`);
  }
  if (query.desde && query.hasta && query.desde > query.hasta) fallo('Rango de fechas inválido.');
  const where = condiciones.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) n FROM movimientos_inventario m WHERE ${where}`).get(...params).n;
  const paginas = Math.max(1, Math.ceil(total / 10)), pagina = Math.min(enteroConsulta(query.pagina, 1), paginas);
  const datos = db.prepare(`SELECT m.*, i.nombre AS articulo FROM movimientos_inventario m
    JOIN insumos i ON i.id=m.insumo_id WHERE ${where} ORDER BY m.creado_en DESC,m.id DESC LIMIT 10 OFFSET ?`).all(...params, (pagina - 1) * 10);
  return { datos, total, pagina, paginas, limite: 10 };
}
function selector(operativos = true) {
  return db.prepare(`${CONSULTA_BASE} ${operativos ? 'WHERE i.estado=1' : ''} ORDER BY i.nombre COLLATE NOCASE,i.id`).all();
}
module.exports = { ESTADO_STOCK_SQL, catalogos, listar, obtener, resumen, crear, editar, desactivar, reactivar, registrarMovimiento, historial, selector };
