'use strict';
const { db } = require('../db');
const { nombreNormalizado, claveCategoria } = require('../migrations/catalogo');
const { fallo, idValido, objeto } = require('./catalogo-util');
const { precioCentimos, unidadConteo } = require('./importes');
const composiciones = require('./recetas').crearServicioRecetas(db);

const AGREGADO_PRESENTACIONES = `LEFT JOIN (
  SELECT producto_id,COUNT(*) AS activas,MIN(precio_centimos) AS minimo_centimos,
    MAX(precio_centimos) AS maximo_centimos
  FROM presentaciones_producto WHERE estado=1 GROUP BY producto_id
) pr ON pr.producto_id=p.id`;

function producto(id) {
  idValido(id);
  const p = db.prepare('SELECT id,nombre,precio,estado,presentacion_predeterminada_id FROM productos WHERE id=?').get(id);
  if (!p) fallo('Producto no encontrado.', {}, 404);
  return p;
}
function obtener(productoId, id) {
  idValido(id);
  const fila = db.prepare(`SELECT pp.*,u.nombre AS unidad,u.abreviatura,
    (p.presentacion_predeterminada_id=pp.id) AS predeterminada
    FROM presentaciones_producto pp JOIN productos p ON p.id=pp.producto_id
    JOIN unidades_medida u ON u.id=pp.unidad_medida_id
    WHERE pp.producto_id=? AND pp.id=?`).get(productoId,id);
  if (!fila) fallo('Presentación no encontrada para este producto.', {}, 404);
  const configuracion = composiciones.obtener(id);
  return { ...fila, predeterminada: Number(Boolean(fila.predeterminada)),
    configuracion: { estado: configuracion.estado_configuracion, tipo: configuracion.tipo,
      costo_estado: configuracion.costo_estado, errores: configuracion.errores } };
}
function listar(productoId) {
  const p = producto(productoId);
  return {
    producto: p,
    datos: db.prepare('SELECT id FROM presentaciones_producto WHERE producto_id=? ORDER BY id').all(productoId)
      .map((fila) => obtener(productoId,fila.id)),
    unidades: db.prepare('SELECT id,nombre,abreviatura,unidad_conteo(nombre,abreviatura) AS es_conteo FROM unidades_medida ORDER BY id').all(),
  };
}
function transaccion(operacion) {
  db.exec('BEGIN IMMEDIATE');
  try { const resultado = operacion(); db.exec('COMMIT'); return resultado; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}
function asegurarPredeterminada(productoId, excluida = null) {
  const p = producto(productoId);
  const candidata = db.prepare(`SELECT id FROM presentaciones_producto
    WHERE producto_id=? AND estado=1 AND id IS NOT ?
    ORDER BY (id=?) DESC,id LIMIT 1`).get(productoId,excluida,p.presentacion_predeterminada_id);
  if (!candidata && p.estado) fallo('No se puede desactivar la última presentación activa de un producto activo.', {}, 409);
  if ((candidata?.id ?? null) !== p.presentacion_predeterminada_id) {
    db.prepare('UPDATE productos SET presentacion_predeterminada_id=? WHERE id=?').run(candidata?.id ?? null,productoId);
  }
}
function validar(productoId, datos, actual = null) {
  objeto(datos);
  if (datos.producto_id !== undefined && datos.producto_id !== productoId) fallo('La presentación pertenece al producto de la URL.');
  if (datos.predeterminada !== undefined) fallo('Selecciona la predeterminada mediante la operación correspondiente.');
  const d = { ...(actual || {}), ...datos };
  if (typeof d.nombre !== 'string') fallo('El nombre es obligatorio.', { nombre: 'Ingresa un nombre.' });
  const nombre = nombreNormalizado(d.nombre);
  if (!nombre || nombre.length > 100) fallo('Nombre obligatorio, máximo 100 caracteres.', { nombre: 'Revisa el nombre.' });
  const duplicada = db.prepare(`SELECT id FROM presentaciones_producto
    WHERE producto_id=? AND clave_categoria(nombre)=? AND id!=?`).get(productoId,claveCategoria(nombre),actual?.id ?? 0);
  if (duplicada) fallo('Ya existe una presentación con ese nombre en este producto, incluso si está inactiva.', {}, 409);
  const unidad = Number.isSafeInteger(d.unidad_medida_id)
    ? db.prepare('SELECT id,nombre,abreviatura FROM unidades_medida WHERE id=?').get(d.unidad_medida_id) : null;
  if (!unidad) fallo('Selecciona una unidad existente.', { unidad_medida_id: 'Unidad inválida.' });
  if (typeof d.cantidad !== 'number' || !Number.isFinite(d.cantidad) || d.cantidad <= 0 || d.cantidad > 1e12 ||
    (unidadConteo(unidad.nombre,unidad.abreviatura) && !Number.isSafeInteger(d.cantidad))) {
    fallo('Cantidad positiva y finita; para unidades debe ser entera.', { cantidad: 'Revisa la cantidad comercial.' });
  }
  const estado = d.estado === undefined ? 1 : d.estado;
  if (![0,1].includes(estado)) fallo('El estado debe ser 0 o 1.');
  const centimos = datos.precio === undefined && actual ? actual.precio_centimos : precioCentimos(datos.precio);
  return { nombre, cantidad: d.cantidad, unidad_medida_id: unidad.id, estado, centimos };
}
function crear(productoId, datos) {
  return transaccion(() => {
    producto(productoId);
    const d = validar(productoId,datos);
    const info = db.prepare(`INSERT INTO presentaciones_producto
      (producto_id,nombre,cantidad,unidad_medida_id,precio_centimos,estado) VALUES (?,?,?,?,?,?)`)
      .run(productoId,d.nombre,d.cantidad,d.unidad_medida_id,d.centimos,d.estado);
    asegurarPredeterminada(productoId);
    return obtener(productoId,Number(info.lastInsertRowid));
  });
}
function editar(productoId,id,datos) {
  return transaccion(() => {
    producto(productoId);
    const actual = obtener(productoId,id);
    const d = validar(productoId,datos,actual);
    if (actual.estado && !d.estado) asegurarPredeterminada(productoId,id);
    db.prepare(`UPDATE presentaciones_producto SET nombre=?,cantidad=?,unidad_medida_id=?,
      precio_centimos=?,estado=?,actualizado_en=datetime('now') WHERE id=? AND producto_id=?`)
      .run(d.nombre,d.cantidad,d.unidad_medida_id,d.centimos,d.estado,id,productoId);
    asegurarPredeterminada(productoId);
    return obtener(productoId,id);
  });
}
function estado(productoId,id,datos) {
  objeto(datos);
  if (![0,1].includes(datos.estado)) fallo('El estado debe ser 0 o 1.');
  return editar(productoId,id,{ estado: datos.estado });
}
function predeterminada(productoId,id) {
  return transaccion(() => {
    producto(productoId);
    const actual = obtener(productoId,id);
    if (!actual.estado) fallo('La presentación predeterminada debe estar activa.', {}, 409);
    db.prepare('UPDATE productos SET presentacion_predeterminada_id=? WHERE id=?').run(id,productoId);
    return obtener(productoId,id);
  });
}
module.exports = { AGREGADO_PRESENTACIONES, listar, obtener, crear, editar, estado, predeterminada };
