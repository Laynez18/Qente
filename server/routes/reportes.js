'use strict';
const express=require('express');
const {responder}=require('../services/catalogo-util');
function crearRouterReportes(db) {
  const router=express.Router(),s=require('../services/analitica').crearServicioAnalitica(db);
  router.get('/:seccion/exportar/:formato',async(req,res,next)=>{
    try {
      const formatos={xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pdf:'application/pdf',html:'text/html; charset=utf-8'};
      const formato=req.params.formato;if(!formatos[formato])return res.status(400).json({error:'Formato inválido.'});
      const exportar=require('../services/exportar-reportes'),reporte=exportar.ordenarReporte(s.consultar(req.params.seccion,req.query),req.query.ordenes);
      const archivo=await exportar[formato==='xlsx'?'excel':formato](reporte);
      res.set({'Content-Type':formatos[formato],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
        'Content-Disposition':`${formato==='html'?'inline':'attachment'}; filename="QENTE-${req.params.seccion}.${formato}"`,
        'Content-Security-Policy':"sandbox allow-modals; default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'"}).send(archivo);
    }catch(error){if(error.status)return res.status(error.status).json({error:error.message});next(error);}
  });
  // Paneles independientes del Dashboard ejecutivo.
  router.get('/dashboard/:panel',responder((req)=>s.consultarPanel(req.params.panel,req.query)));
  router.get('/:seccion',responder((req)=>s.consultar(req.params.seccion,req.query)));
  return router;
}
module.exports={crearRouterReportes};
