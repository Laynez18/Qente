'use strict';

const crypto = require('node:crypto');
const config = require('../config');
const { obtenerSesion, mismoOrigen, tokenCookie } = require('../auth');

/**
 * Middleware de protección para las rutas del panel de administración.
 * Compara el token recibido contra ADMIN_TOKEN usando timingSafeEqual
 * para evitar ataques de temporización.
 */
function requiereAdmin(req, res, next) {
  res.set('Cache-Control', 'no-store');
  const admin = obtenerSesion(req);
  if (admin) {
    req.admin = admin;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      return mismoOrigen(req, res, next);
    }
    return next();
  }

  if (!config.adminToken) {
    if (tokenCookie(req)) {
      return res.status(401).json({ error: 'Sesión no iniciada o expirada.' });
    }
    return res.status(503).json({ error: 'Acceso administrativo sin configurar. Contacta al responsable del sistema.' });
  }

  const header = req.get('authorization') || '';
  const recibido = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!recibido) {
    return res.status(401).json({ error: 'Falta el token de administración.' });
  }

  const esperado = Buffer.from(String(config.adminToken));
  const dado = Buffer.from(recibido);

  const ok =
    esperado.length === dado.length && crypto.timingSafeEqual(esperado, dado);

  if (!ok) {
    return res.status(403).json({ error: 'Token inválido.' });
  }

  next();
}

module.exports = { requiereAdmin };
