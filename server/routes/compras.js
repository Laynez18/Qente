'use strict';
const express = require('express');
const { db } = require('../db');
const { responder, fallo } = require('../services/catalogo-util');
const servicio = require('../services/compras').crearServicioCompras(db);
const { crearServicioComprobantes, MAX_BYTES } = require('../services/comprobantes-compras');
const comprobantes = crearServicioComprobantes(db);
const router = express.Router();
const responsable = (req) => req.admin ? { id: req.admin.id, usuario: req.admin.usuario } : { usuario: 'Integración administrativa (Bearer)' };
// Autenticación y protección de origen aplicadas por el router administrativo padre.
router.get('/', responder((req) => servicio.listar(req.query)));
router.get('/resumen', responder(() => servicio.resumen()));
router.post('/calcular', responder((req) => servicio.calcular(req.body)));
router.post('/adquisiciones/calcular', responder((req) => servicio.calcularAdquisicion(req.body)));
router.post('/adquisiciones', responder((req) => servicio.guardarAdquisicion(req.body, responsable(req)), 201));
router.get('/:id/recepcion', responder((req) => servicio.recepcion(Number(req.params.id))));
router.patch('/:id/comprobante', responder((req) => comprobantes.referencia(Number(req.params.id), req.body, responsable(req))));
router.post('/:id/adjuntos', express.raw({ type: ['image/jpeg', 'image/png', 'application/pdf'], limit: MAX_BYTES, inflate: false }),
  responder((req) => {
    let nombre;
    try { nombre = decodeURIComponent(req.get('X-Archivo-Nombre') || ''); } catch { fallo('Nombre de archivo inválido.'); }
    return comprobantes.adjuntar(Number(req.params.id), nombre, req.get('Content-Type'), req.body, responsable(req));
  }, 201));
router.get('/:id/adjuntos/:adjunto', (req, res, next) => {
  try {
    const a = comprobantes.archivo(Number(req.params.id), Number(req.params.adjunto));
    res.set({ 'Content-Type': a.mime, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "sandbox; default-src 'none'; frame-ancestors 'none'",
      'Content-Disposition': `${req.query.descargar === '1' || a.mime === 'application/pdf' ? 'attachment' : 'inline'}; filename="comprobante-${a.id}.${a.mime === 'application/pdf' ? 'pdf' : a.mime === 'image/png' ? 'png' : 'jpg'}"; filename*=UTF-8''${encodeURIComponent(a.nombre).replace(/['()]/g, (c) => '%' + c.charCodeAt(0).toString(16))}` });
    res.send(Buffer.from(a.contenido));
  } catch (error) { next(error); }
});
router.get('/:id', responder((req) => servicio.obtener(Number(req.params.id))));
router.post('/', responder((req) => servicio.guardar(null, req.body, responsable(req)), 201));
router.put('/:id', responder((req) => servicio.guardar(Number(req.params.id), req.body, responsable(req))));
router.post('/:id/recibir', responder((req) => servicio.recibir(Number(req.params.id), req.body, responsable(req))));
router.post('/:id/cancelar', responder((req) => servicio.cancelar(Number(req.params.id), req.body, responsable(req))));
router.delete('/:id', responder(() => fallo('Las compras no se eliminan físicamente.', {}, 405)));
router.use((error, _req, res, _next) => {
  const status = error.status >= 400 && error.status < 600 ? error.status : 500;
  res.status(status).json({ error: status === 413 ? 'Archivo demasiado grande (máximo 5 MiB).' : status < 500 ? error.message : 'No se pudo procesar el comprobante.' });
});
module.exports = router;
