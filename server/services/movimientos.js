'use strict';

const { convertir, sumar, multiplicar } = require('./conversiones');
const TIPOS = ['stock_inicial', 'entrada', 'salida', 'ajuste_positivo', 'ajuste_negativo', 'merma'];
const MOTIVOS_MERMA = ['Vencimiento', 'Derrame', 'Deterioro', 'Rotura', 'Error de preparación', 'Otros'];
function fallo(mensaje, status = 400) { throw Object.assign(new Error(mensaje), { status }); }
function transaccion(db, operacion) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const resultado = operacion();
    db.exec('COMMIT');
    return resultado;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
function unidad(db, id) {
  if (!Number.isSafeInteger(id) || id <= 0) fallo('Unidad inválida.');
  const u = db.prepare('SELECT * FROM unidades_medida WHERE id=?').get(id);
  if (!u) fallo('Unidad inexistente.');
  return u;
}
function calcular(operacion) {
  try { return operacion(); }
  catch (error) { fallo(error.message); }
}
// Solo invocable desde servicios autenticados. No recibe usuario/origen del body HTTP.
function registrarDentro(db, d, responsable, origen, { inicial = false, adquisicion = null } = {}) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) fallo('Se requiere un objeto JSON.');
  if (!TIPOS.includes(d.tipo) || (d.tipo === 'stock_inicial' && !inicial)) fallo('Tipo de movimiento inválido.');
  if (typeof d.clave_operacion !== 'string' || !/^[a-zA-Z0-9_-]{16,100}$/.test(d.clave_operacion)) fallo('Se requiere una clave de operación única de 16 a 100 caracteres.');
  if (!Number.isSafeInteger(d.insumo_id) || d.insumo_id <= 0) fallo('Artículo inválido.');
  if (typeof d.cantidad !== 'number' || !Number.isFinite(d.cantidad) || d.cantidad < 0 ||
      d.cantidad > 1e12 || (!inicial && d.cantidad === 0)) fallo('Cantidad inválida; debe ser positiva y no superar 10^12.');
  if (typeof d.motivo !== 'string' || !d.motivo.trim() || d.motivo.length > 500) fallo('El motivo es obligatorio (máximo 500 caracteres).');
  if (d.observacion !== undefined && (typeof d.observacion !== 'string' || d.observacion.length > 2000)) fallo('Observación inválida.');
  if (d.tipo === 'merma' && !MOTIVOS_MERMA.includes(d.motivo)) fallo('Motivo de merma inválido.');
  if (!responsable?.usuario) fallo('Responsable no identificado.', 403);
  const solicitud = JSON.stringify([d.insumo_id, d.tipo, d.cantidad, d.unidad_medida_id,
    d.motivo.trim(), (d.observacion || '').trim(), responsable.id ?? null, responsable.usuario, origen]);
  const previo = db.prepare('SELECT * FROM movimientos_inventario WHERE clave_operacion=?').get(d.clave_operacion);
  if (previo) {
    if (previo.solicitud !== solicitud) fallo('La clave de operación ya fue utilizada con otros datos.', 409);
    return previo;
  }
  const i = db.prepare('SELECT * FROM insumos WHERE id=? AND estado=1').get(d.insumo_id);
  if (!i) fallo('Artículo activo no encontrado.', 404);
  const ingresada = unidad(db, d.unidad_medida_id), base = unidad(db, i.unidad_medida_id);
  const cantidad = calcular(() => convertir(d.cantidad, ingresada, base));
  const signo = ['salida', 'ajuste_negativo', 'merma'].includes(d.tipo) ? -1 : 1;
  const stock = calcular(() => sumar(i.stock_actual, signo * cantidad));
  if (stock < 0) fallo('Existencia insuficiente: no se permite stock negativo.', 409);
  // Compatible con herramientas que migran solo Inventario (anteriores a Ventas).
  if (signo < 0 && db.prepare("SELECT 1 FROM sqlite_master WHERE name='ventas_reservas' AND type='table'").get()) {
    const reservado = require('./reservas').reservado(db, i.id);
    if (stock < reservado) fallo('Existencias comprometidas por reservas comerciales.', 409);
  }
  if (stock > 1e12 || cantidad > 1e12) fallo('La cantidad resultante supera el límite permitido.');
  // Opción interna de Compras, nunca aceptada desde el body de movimientos.
  if (adquisicion && (d.tipo !== 'entrada' || !Number.isFinite(adquisicion.costo_unitario) ||
      adquisicion.costo_unitario < 0 || adquisicion.costo_unitario > 1e12 ||
      !Number.isFinite(adquisicion.costo_total) || adquisicion.costo_total < 0)) fallo('Costo de adquisición inválido.');
  const costo = adquisicion ? adquisicion.costo_unitario : i.costo_unitario;
  // El costo vigente puede ser un promedio periódico ya aproximado a REAL.
  // Aproximar solo el resultado económico final; cantidades/saldos siguen estrictos.
  const total = adquisicion ? adquisicion.costo_total : costo === null ? null : calcular(() => multiplicar(cantidad, costo, false));
  db.prepare("UPDATE insumos SET stock_actual=?, actualizado_en=datetime('now') WHERE id=?").run(stock, i.id);
  const resultado = db.prepare(`INSERT INTO movimientos_inventario
    (insumo_id,tipo,cantidad_ingresada,unidad_ingresada_id,unidad_ingresada,cantidad_convertida,
     unidad_base_id,unidad_base,stock_anterior,stock_resultante,costo_unitario,costo_total,
     motivo,observacion,administrador_id,usuario,origen,clave_operacion,solicitud)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(i.id, d.tipo, d.cantidad, ingresada.id, ingresada.abreviatura, cantidad, base.id,
      base.abreviatura, i.stock_actual, stock, costo, total, d.motivo.trim(),
      (d.observacion || '').trim(), responsable.id ?? null, responsable.usuario, origen, d.clave_operacion, solicitud);
  return db.prepare('SELECT * FROM movimientos_inventario WHERE id=?').get(Number(resultado.lastInsertRowid));
}
function registrar(db, datos, responsable, origen) {
  return transaccion(db, () => registrarDentro(db, datos, responsable, origen));
}
module.exports = { TIPOS, MOTIVOS_MERMA, transaccion, unidad, calcular, registrarDentro, registrar };
