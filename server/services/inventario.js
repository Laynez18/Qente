'use strict';

const { db } = require('../db');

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

function obtener(id) {
  if (!idValido(id)) fallo('ID de insumo inválido.');
  const insumo = db.prepare(`${CONSULTA_BASE} WHERE i.id = ? AND i.estado = 1`).get(id);
  if (!insumo) fallo('Insumo activo no encontrado.', {}, 404);
  return insumo;
}

function listar(query) {
  const paginaSolicitada = enteroConsulta(query.pagina, 1);
  const limite = enteroConsulta(query.limite, 10, 50);
  const condiciones = ['estado = 1'];
  const params = [];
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
  return { datos, total, pagina, limite, paginas };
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

function crear(datos) {
  const d = validar(datos);
  const resultado = db.prepare(`INSERT INTO insumos
    (nombre, categoria_id, unidad_medida_id, stock_actual, stock_minimo, costo_unitario, imagen_url, descripcion)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(d.nombre, d.categoria_id, d.unidad_medida_id,
    d.stock_inicial, d.stock_minimo, d.costo_unitario, d.imagen_url, d.descripcion);
  return obtener(Number(resultado.lastInsertRowid));
}

function editar(id, datos) {
  obtener(id);
  const d = validar(datos, true);
  db.prepare(`UPDATE insumos SET nombre = ?, categoria_id = ?, unidad_medida_id = ?,
    stock_minimo = ?, costo_unitario = ?, imagen_url = ?, descripcion = ?,
    actualizado_en = datetime('now') WHERE id = ? AND estado = 1`)
    .run(d.nombre, d.categoria_id, d.unidad_medida_id, d.stock_minimo, d.costo_unitario,
      d.imagen_url, d.descripcion, id);
  return obtener(id);
}

function desactivar(id) {
  obtener(id);
  db.prepare("UPDATE insumos SET estado = 0, actualizado_en = datetime('now') WHERE id = ? AND estado = 1").run(id);
  return { ok: true };
}

module.exports = { ESTADO_STOCK_SQL, catalogos, listar, obtener, resumen, crear, editar, desactivar };
