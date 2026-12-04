'use strict';
const express = require('express');
const { responder } = require('../services/catalogo-util');
function crearRouterVentas(db) {
  const router = express.Router(), servicio = require('../services/ventas').crearServicioVentas(db);
  const comprobantes = require('../services/comprobantes-ventas').crearServicioComprobantesVentas(db);
  const autor = (req) => req.admin ?? { usuario: 'Integración administrativa (Bearer)' };
  // Montado después del middleware administrativo y su control de origen.
  router.get('/', responder((req) => servicio.listar(req.query)));
  router.get('/resumen', responder(() => servicio.resumen()));
  router.post('/calcular', responder((req) => servicio.calcular(req.body)));
  router.post('/', responder((req) => servicio.registrar(req.body, autor(req)), 201));
  router.get('/:id', responder((req) => servicio.obtener(Number(req.params.id))));
  router.post('/:id/comprobante/emitir', async(req,res,next)=>{
    try {res.json(await comprobantes.emitir(Number(req.params.id)));}catch(error){if(error.status)return res.status(error.status).json({error:error.message});next(error);}
  });
  router.get('/:id/comprobante/pdf',(req,res,next)=>{
    try {
      const c=comprobantes.obtener(Number(req.params.id),true);
      if(!c.archivo)return res.status(409).json({error:'Emisión pendiente; reintenta únicamente la emisión.'});
      res.set({'Content-Type':'application/pdf','Content-Length':String(c.tamano),
        'Content-Disposition':`${req.query.ver==='1'?'inline':'attachment'}; filename="${c.codigo}.pdf"`,
        'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
        'Content-Security-Policy':"sandbox; default-src 'none'; frame-ancestors 'self'"}).send(Buffer.from(c.archivo));
    } catch(error) {if(error.status)return res.status(error.status).json({error:error.message});next(error);}
  });
  router.post('/:id/entregar', responder((req) => servicio.entregar(Number(req.params.id), req.body, autor(req))));
  return router;
}
module.exports = { crearRouterVentas };
