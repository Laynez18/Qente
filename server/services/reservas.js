'use strict';
const { sumar } = require('./conversiones');
function registrarFuncionesReservas(db) {
  // Triggers con la misma suma decimal que los servicios, no SUM binario SQLite.
  db.function('sumar_reservas', { deterministic: true }, (json) =>
    JSON.parse(json || '[]').reduce((n, cantidad) => sumar(n, cantidad), 0));
  db.function('sumar_cantidad_reservada', { deterministic: true }, (a,b) => sumar(a,b));
}
function reservado(db, id) {
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name='ventas_reservas' AND type='table'").get()) return 0;
  // Suma decimal central, sin redondear cantidades ni sumar unidades distintas.
  return db.prepare("SELECT cantidad FROM ventas_reservas WHERE insumo_id=? AND estado='activa'").all(id)
    .reduce((n, r) => sumar(n, r.cantidad), 0);
}
function disponibilidad(db, i) {
  const reservas = reservado(db, i.id);
  return { reservas, disponible: sumar(i.stock_actual, -reservas) };
}
module.exports = { reservado, disponibilidad, registrarFuncionesReservas };
