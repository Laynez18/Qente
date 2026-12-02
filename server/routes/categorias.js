'use strict';
const express = require('express');
const { servicioCategorias } = require('../services/categorias');
const { responder, fallo } = require('../services/catalogo-util');

// Ambos padres (/api/admin y /api/admin/inventario) aplican requiereAdmin.
function crearRouterCategorias(ambito) {
  const servicio = servicioCategorias(ambito);
  const router = express.Router();
  router.get('/', responder(() => servicio.listar()));
  router.post('/', responder((req) => servicio.crear(req.body), 201));
  router.put('/:id', responder((req) => servicio.editar(Number(req.params.id), req.body)));
  router.patch('/:id/estado', responder((req) => servicio.estado(Number(req.params.id), req.body)));
  router.delete('/:id', responder(() => fallo('Las categorías no se eliminan: utiliza su estado.', {}, 405)));
  return router;
}
module.exports = { crearRouterCategorias };
