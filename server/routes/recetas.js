'use strict';
const express = require('express');
const { db } = require('../db');
const { responder, fallo } = require('../services/catalogo-util');
const servicio = require('../services/recetas').crearServicioRecetas(db);
const router = express.Router();
// Montado exclusivamente después de requiereAdmin en routes/admin.js.
router.get('/', responder((req) => servicio.listar(req.query)));
router.get('/catalogos', responder(() => servicio.catalogos()));
router.get('/resumen', responder(() => servicio.resumen()));
router.get('/articulos', responder((req) => servicio.articulos(req.query)));
router.get('/presentaciones/:id', responder((req) => servicio.obtener(Number(req.params.id))));
router.get('/presentaciones/:id/historial', responder((req) => servicio.historial(Number(req.params.id))));
router.post('/presentaciones/:id/calcular', responder((req) => servicio.borrador(Number(req.params.id), req.body)));
router.post('/presentaciones/:id/copiar', responder((req) => servicio.copiar(Number(req.params.id), req.body?.origen_id)));
router.put('/presentaciones/:id', responder((req) => servicio.guardar(Number(req.params.id), req.body, req.admin?.usuario ?? 'Integración administrativa (Bearer)')));
router.patch('/presentaciones/:id/estado', responder((req) => servicio.cambiarEstado(Number(req.params.id), req.body)));
router.delete('/presentaciones/:id', responder(() => fallo('No se permite eliminar configuraciones: utiliza desactivación.', {}, 405)));
module.exports = router;
