'use strict';

const express = require('express');
const { db } = require('../db');
const { requiereAdmin } = require('../middleware/admin');

const router = express.Router();

// Todas las rutas requieren sesión administrativa o el token privado de integración.
router.use(requiereAdmin);
// Capturar cambios confirmados, incluso si otro operador no tiene la campana abierta.
const notificaciones = require('../services/notificaciones').crearServicioNotificaciones(db);
router.use((req,res,next)=>{
  if (!['GET','HEAD','OPTIONS'].includes(req.method) && !req.path.startsWith('/notificaciones')) {
    try { notificaciones.sincronizar(); }
    catch (error) { console.error('No se pudo consultar las alertas previas:',error.message); }
    res.on('finish',()=>{
      if (res.statusCode<400) try { notificaciones.sincronizar(); }
      catch (error) { console.error('No se pudo actualizar las alertas operativas:',error.message); }
    });
  }
  next();
});
router.use('/notificaciones', require('./notificaciones').crearRouterNotificaciones(db));
router.use('/productos', require('./productos-admin'));
router.use('/categorias-productos', require('./categorias').crearRouterCategorias('productos'));
router.use('/recetas', require('./recetas'));
router.use('/proveedores', require('./proveedores'));
router.use('/compras', require('./compras'));
router.use('/ventas', require('./ventas').crearRouterVentas(db));
router.use('/caja', require('./caja').crearRouterCaja(db));
router.use('/reportes', require('./reportes').crearRouterReportes(db));

/**
 * GET /api/admin/pedidos — lista todos los pedidos con sus items.
 */
router.get('/pedidos', (_req, res) => {
  const pedidos = db
    .prepare('SELECT * FROM pedidos ORDER BY datetime(creado_en) DESC')
    .all();

  const detalle = db.prepare('SELECT * FROM pedido_items WHERE pedido_id = ?');

  const conItems = pedidos.map((p) => ({
    ...p,
    items: detalle.all(p.id),
  }));

  res.json(conItems);
});

/**
 * GET /api/admin/mensajes
 */
router.get('/mensajes', (_req, res) => {
  const mensajes = db
    .prepare('SELECT * FROM mensajes ORDER BY datetime(creado_en) DESC')
    .all();

  res.json(mensajes);
});

/**
 * DELETE /api/admin/mensajes/:id
 */
router.delete('/mensajes/:id', (req, res) => {
  const info = db.prepare('DELETE FROM mensajes WHERE id = ?').run(Number(req.params.id));

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Mensaje no encontrado.' });
  }

  res.json({ ok: true });
});

/**
 * GET /api/admin/resumen — métricas rápidas del panel.
 */
router.get('/resumen', (_req, res) => {
  const productos = db.prepare('SELECT COUNT(*) AS total FROM productos').get().total;
  const disponibles = db
    .prepare('SELECT COUNT(*) AS total FROM productos WHERE disponible = 1 AND estado = 1')
    .get().total;
  const pedidos = db.prepare('SELECT COUNT(*) AS total FROM pedidos').get().total;
  const pendientes = db
    .prepare("SELECT COUNT(*) AS total FROM pedidos WHERE estado = 'pendiente'")
    .get().total;
  const ingresos = db
    .prepare(
      `SELECT COALESCE(SUM(total), 0) AS total FROM pedidos WHERE estado != 'cancelado'`
    )
    .get().total;
  const mensajes = db.prepare('SELECT COUNT(*) AS total FROM mensajes').get().total;

  res.json({ productos, disponibles, pedidos, pendientes, ingresos, mensajes });
});

module.exports = router;
