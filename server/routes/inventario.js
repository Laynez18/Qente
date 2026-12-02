'use strict';

const express = require('express');
const { requiereAdmin } = require('../middleware/admin');
const inventario = require('../services/inventario');
const router = express.Router();

router.use(requiereAdmin);
router.use('/categorias', require('./categorias').crearRouterCategorias('inventario'));

function responder(operacion, status = 200) {
  return (req, res, next) => {
    try {
      res.status(status).json(operacion(req));
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message, campos: error.campos });
      next(error);
    }
  };
}

router.get('/catalogos', responder(() => inventario.catalogos()));
router.get('/resumen', responder(() => inventario.resumen()));
router.get('/selector', responder((req) => {
  if (req.query.ambito && req.query.ambito !== 'historial') throw Object.assign(new Error('Ámbito inválido.'), { status: 400 });
  return inventario.selector(req.query.ambito !== 'historial');
}));
router.get('/movimientos', responder((req) => inventario.historial(req.query)));
const responsable = (req) => req.admin ? { id: req.admin.id, usuario: req.admin.usuario } :
  { usuario: 'Integración administrativa (Bearer)' };
router.post('/movimientos', responder((req) => inventario.registrarMovimiento(req.body, responsable(req)), 201));
router.get('/insumos', responder((req) => inventario.listar(req.query)));
router.get('/insumos/:id', responder((req) => inventario.obtener(Number(req.params.id))));
router.post('/insumos', responder((req) => inventario.crear(req.body, responsable(req)), 201));
router.put('/insumos/:id', responder((req) => inventario.editar(Number(req.params.id), req.body)));
router.patch('/insumos/:id/desactivar', responder((req) => inventario.desactivar(Number(req.params.id))));
router.patch('/insumos/:id/reactivar', responder((req) => inventario.reactivar(Number(req.params.id))));

module.exports = router;
