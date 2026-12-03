'use strict';
const express = require('express');
const { db } = require('../db');
const { responder, fallo } = require('../services/catalogo-util');
const servicio = require('../services/compras').crearServicioCompras(db);
const router = express.Router();
const responsable = (req) => req.admin ? { id: req.admin.id, usuario: req.admin.usuario } : { usuario: 'Integración administrativa (Bearer)' };
// Autenticación y protección de origen aplicadas por el router administrativo padre.
router.get('/', responder((req) => servicio.listar(req.query)));
router.get('/resumen', responder(() => servicio.resumen()));
router.post('/calcular', responder((req) => servicio.calcular(req.body)));
router.get('/:id/recepcion', responder((req) => servicio.recepcion(Number(req.params.id))));
router.get('/:id', responder((req) => servicio.obtener(Number(req.params.id))));
router.post('/', responder((req) => servicio.guardar(null, req.body, responsable(req)), 201));
router.put('/:id', responder((req) => servicio.guardar(Number(req.params.id), req.body, responsable(req))));
router.post('/:id/recibir', responder((req) => servicio.recibir(Number(req.params.id), req.body, responsable(req))));
router.post('/:id/cancelar', responder((req) => servicio.cancelar(Number(req.params.id), req.body, responsable(req))));
router.delete('/:id', responder(() => fallo('Las compras no se eliminan físicamente.', {}, 405)));
module.exports = router;
