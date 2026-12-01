'use strict';

const express = require('express');
const {
  obtenerSesion, mismoOrigen, verificarCredenciales, crearSesion, borrarSesion,
} = require('../auth');

const router = express.Router();
const intentos = new Map();
const VENTANA = 15 * 60 * 1000;

router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
router.use(mismoOrigen);

router.post('/login', async (req, res) => {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'Se requiere JSON.' });
  }
  const ahora = Date.now();
  for (const [ip, entrada] of intentos) {
    if (entrada.hasta <= ahora) intentos.delete(ip);
  }
  const clave = req.ip;
  const entrada = intentos.get(clave) || { cantidad: 0, hasta: ahora + VENTANA };
  if (entrada.cantidad >= 5 || (!intentos.has(clave) && intentos.size >= 10000)) {
    res.set('Retry-After', String(Math.max(1, Math.ceil((entrada.hasta - ahora) / 1000))));
    return res.status(429).json({ error: 'Demasiados intentos. Intenta de nuevo en 15 minutos.' });
  }
  entrada.cantidad++;
  intentos.set(clave, entrada);

  const { usuario, password } = req.body || {};
  if (typeof usuario !== 'string' || typeof password !== 'string' ||
      !usuario.trim() || !password || usuario.length > 100 || password.length > 256) {
    return res.status(400).json({ error: 'Ingresa un usuario y una contraseña válidos.' });
  }
  const admin = await verificarCredenciales(usuario.trim(), password);
  if (!admin) return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });

  intentos.delete(clave);
  crearSesion(req, res, admin);
  res.json({ id: admin.id, usuario: admin.usuario, rol: admin.rol });
});

router.get('/sesion', (req, res) => {
  const admin = obtenerSesion(req);
  res.json(admin);
});

router.post('/logout', (req, res) => {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'Se requiere JSON.' });
  }
  borrarSesion(req, res);
  res.json({ ok: true });
});

module.exports = router;
