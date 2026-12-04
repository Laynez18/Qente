'use strict';
const express = require('express');
const { responder } = require('../services/catalogo-util');
function crearRouterCaja(db) {
  const router = express.Router(), s = require('../services/caja').crearServicioCaja(db);
  const comprobantes = require('../services/comprobantes-ventas').crearServicioComprobantesVentas(db);
  const autor = (req) => req.admin ?? { usuario: 'Integración administrativa (Bearer)' };
  router.get('/activa', responder(() => s.activa()));
  router.get('/sesiones', responder((req) => s.sesiones(req.query)));
  router.get('/sesiones/:id', responder((req) => s.detalle(Number(req.params.id))));
  router.post('/abrir', responder((req) => s.abrir(req.body,autor(req)),201));
  router.post('/sesiones/:id/movimientos', responder((req) => s.manual(Number(req.params.id),req.body,autor(req))));
  router.post('/sesiones/:id/cerrar', responder((req) => s.cerrar(Number(req.params.id),req.body,autor(req))));
  const cobrar = (inicial) => async(req,res,next)=>{
    try {
      const p=inicial?s.registrarCobrar(req.body,autor(req)):s.cobrar(Number(req.params.id),req.body,autor(req));
      // El pago ya está confirmado. Un fallo de PDF no devuelve error de cobro.
      try {await comprobantes.emitir(p.id);}catch {/* Metadatos pendientes creados dentro del cobro. */}
      res.status(inicial?201:200).json(require('../services/ventas').crearServicioVentas(db).obtener(p.id));
    }catch(error){if(error.status)return res.status(error.status).json({error:error.message});next(error);}
  };
  router.post('/registrar-cobrar', cobrar(true));
  router.post('/pedidos/:id/cobrar', cobrar(false));
  router.post('/pedidos/:id/cancelar', responder((req) => s.cancelar(Number(req.params.id),req.body,autor(req))));
  router.post('/pedidos/:id/devolver', responder((req) => s.devolver(Number(req.params.id),req.body,autor(req))));
  return router;
}
module.exports = { crearRouterCaja };
