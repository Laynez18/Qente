'use strict';

const express = require('express');
const { db } = require('../db');

const router = express.Router();

/**
 * POST /api/mensajes — formulario de contacto.
 */
router.post('/', (req, res) => {
  const { nombre, email, telefono, mensaje } = req.body || {};

  if (!nombre || !String(nombre).trim()) {
    return res.status(400).json({ error: 'El nombre es obligatorio.' });
  }

  if (!mensaje || !String(mensaje).trim()) {
    return res.status(400).json({ error: 'El mensaje no puede estar vacío.' });
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) {
    return res.status(400).json({ error: 'El correo no tiene un formato válido.' });
  }

  const info = db
    .prepare(
      `INSERT INTO mensajes (nombre, email, telefono, mensaje)
       VALUES (?, ?, ?, ?)`
    )
    .run(
      String(nombre).trim(),
      String(email || '').trim(),
      String(telefono || '').trim(),
      String(mensaje).trim()
    );

  res.status(201).json({
    id: Number(info.lastInsertRowid),
    ok: true,
    mensaje: 'Mensaje recibido. Te responderemos muy pronto.',
  });
});

module.exports = router;
