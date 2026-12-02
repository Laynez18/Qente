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
router.get('/insumos', responder((req) => inventario.listar(req.query)));
router.get('/insumos/:id', responder((req) => inventario.obtener(Number(req.params.id))));
router.post('/insumos', responder((req) => inventario.crear(req.body), 201));
router.put('/insumos/:id', responder((req) => inventario.editar(Number(req.params.id), req.body)));
router.patch('/insumos/:id/desactivar', responder((req) => inventario.desactivar(Number(req.params.id))));

module.exports = router;
