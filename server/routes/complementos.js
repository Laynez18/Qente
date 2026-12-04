'use strict';
const express = require('express');
const { responder } = require('../services/catalogo-util');
function crearRouterComplementos(db) {
  const servicio = require('../services/complementos').crearServicioComplementos(db), router = express.Router();
  const usuario = (req) => req.admin?.usuario ?? 'Integración administrativa (Bearer)';
  // Se monta detrás de requiereAdmin y su control de origen, dentro de Recetas.
  router.get('/', responder((req) => servicio.listar(req.query)));
  router.get('/catalogos', responder(() => servicio.catalogos()));
  router.get('/articulos', responder((req) => servicio.articulos(req.query)));
  router.post('/calcular', responder((req) => servicio.preliminar(req.body)));
  router.get('/:id', responder((req) => servicio.obtener(Number(req.params.id))));
  router.post('/', responder((req) => servicio.guardar(null, req.body, usuario(req)), 201));
  router.put('/:id', responder((req) => servicio.guardar(Number(req.params.id), req.body, usuario(req))));
  router.patch('/:id/estado', responder((req) => servicio.cambiarEstado(Number(req.params.id), req.body, usuario(req))));
  return router;
}
module.exports = { crearRouterComplementos };
