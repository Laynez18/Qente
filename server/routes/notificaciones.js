'use strict';
const express = require('express');
const { responder } = require('../services/catalogo-util');
function crearRouterNotificaciones(db) {
  const router = express.Router(), s = require('../services/notificaciones').crearServicioNotificaciones(db);
  const usuario = (req)=>req.admin ? `admin:${req.admin.id}` : 'integracion';
  router.get('/',responder((req)=>s.listar(usuario(req),Number(req.query.pagina||1))));
  router.post('/:id/leer',responder((req)=>s.leer(usuario(req),req.params.id==='todas'?'todas':Number(req.params.id))));
  return router;
}
module.exports = { crearRouterNotificaciones };
