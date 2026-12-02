'use strict';
const express = require('express');
const servicio = require('../services/presentaciones');
const { responder, fallo } = require('../services/catalogo-util');
const router = express.Router({ mergeParams: true });
// Protegido por requiereAdmin en el router administrativo padre.
const producto = (req) => Number(req.params.productoId);
router.get('/', responder((req) => servicio.listar(producto(req))));
router.post('/', responder((req) => servicio.crear(producto(req),req.body),201));
router.put('/:id', responder((req) => servicio.editar(producto(req),Number(req.params.id),req.body)));
router.patch('/:id/estado', responder((req) => servicio.estado(producto(req),Number(req.params.id),req.body)));
router.patch('/:id/predeterminada', responder((req) => servicio.predeterminada(producto(req),Number(req.params.id))));
router.delete('/:id', responder(() => fallo('Las presentaciones no se eliminan: utiliza su estado.',{},405)));
module.exports = router;
