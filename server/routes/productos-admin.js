'use strict';
const express = require('express');
const productos = require('../services/productos');
const { responder } = require('../services/catalogo-util');
const router = express.Router();
// El router padre ya aplica requiereAdmin.
router.use('/:productoId/presentaciones', require('./presentaciones'));
router.get('/', responder((req) => productos.listar(req.query)));
router.get('/resumen', responder(() => productos.resumen()));
router.get('/:id', responder((req) => productos.obtener(Number(req.params.id))));
router.post('/', responder((req) => productos.crear(req.body), 201));
router.put('/:id', responder((req) => productos.editar(Number(req.params.id), req.body)));
router.patch('/:id/estado', responder((req) => productos.estado(Number(req.params.id), req.body)));
// Compatibilidad: DELETE antiguo es ahora baja lógica, nunca borra.
router.delete('/:id', responder((req) => {
  productos.estado(Number(req.params.id), { estado: 0 });
  return { ok: true };
}));
module.exports = router;
