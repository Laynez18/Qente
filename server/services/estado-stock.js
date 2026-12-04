'use strict';
// Fuente única operativa, sin abrir SQLite al importarse.
const ESTADO_STOCK_SQL=`CASE WHEN i.stock_actual=0 THEN 'sin_stock'
  WHEN i.stock_actual<i.stock_minimo THEN 'stock_bajo' ELSE 'en_stock' END`;
function resumenStock(db) {
  const base=`WITH inventario AS (SELECT i.*,u.abreviatura unidad_abreviatura,
    ${ESTADO_STOCK_SQL} estado_stock FROM insumos i JOIN unidades_medida u ON u.id=i.unidad_medida_id)`;
  return {indicadores:db.prepare(`${base} SELECT count(*) total,
    coalesce(sum(estado_stock='en_stock'),0) en_stock,coalesce(sum(estado_stock='stock_bajo'),0) stock_bajo,
    coalesce(sum(estado_stock='sin_stock'),0) sin_stock FROM inventario WHERE estado=1`).get(),
    alertas:db.prepare(`${base} SELECT id,nombre,stock_actual,stock_minimo,unidad_abreviatura,estado_stock,actualizado_en
      FROM inventario WHERE estado=1 AND estado_stock IN ('stock_bajo','sin_stock')
      ORDER BY actualizado_en DESC,id DESC LIMIT 10`).all(),limite_alertas:10};
}
module.exports={ESTADO_STOCK_SQL,resumenStock};
