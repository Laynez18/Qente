'use strict';

const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { db } = require('./db');
const config = require('./config');

const scrypt = promisify(crypto.scrypt);
const COOKIE = 'qente_sesion';
const DURACION = 8 * 60 * 60 * 1000;
const cookieOpciones = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

function sembrarAdministrador() {
  // Nunca reemplazar credenciales existentes durante un reinicio o despliegue.
  if (db.prepare('SELECT id FROM administradores LIMIT 1').get()) return;
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(config.adminPassword, salt, 64).toString('hex');
  db.prepare('INSERT INTO administradores (usuario, password_hash, salt) VALUES (?, ?, ?)')
    .run(config.adminUsuario, hash, salt);
  if (config.adminPassword === 'admin') {
    console.warn('⚠ Cuenta inicial con contraseña admin. Configura ADMIN_PASSWORD antes del primer arranque público.');
  }
}

function tokenCookie(req) {
  const cookies = (req.get('cookie') || '').split(';');
  const cookie = cookies.find((valor) => valor.trim().startsWith(`${COOKIE}=`));
  const token = cookie ? cookie.trim().slice(COOKIE.length + 1) : '';
  return /^[a-f0-9]{64}$/.test(token) ? token : '';
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function obtenerSesion(req) {
  const token = tokenCookie(req);
  if (!token) return null;
  return db.prepare(`
    SELECT a.id, a.usuario, a.rol
    FROM sesiones_admin s JOIN administradores a ON a.id = s.administrador_id
    WHERE s.token_hash = ? AND s.expira_en > ?
  `).get(hashToken(token), Date.now()) || null;
}

function mismoOrigen(req, res, next) {
  const origin = req.get('origin');
  // Los clientes no-browser pueden omitir Origin; los POST exigen JSON.
  if (origin && origin !== `${req.protocol}://${req.get('host')}`) {
    return res.status(403).json({ error: 'Origen no permitido.' });
  }
  if (req.get('sec-fetch-site') === 'cross-site') {
    return res.status(403).json({ error: 'Origen no permitido.' });
  }
  next();
}

async function verificarCredenciales(usuario, password) {
  const admin = db.prepare('SELECT * FROM administradores WHERE usuario = ?').get(usuario);
  // Ejecutar scrypt incluso si el usuario no existe.
  const hash = await scrypt(password, admin?.salt || 'qente-usuario-inexistente', 64);
  const esperado = admin ? Buffer.from(admin.password_hash, 'hex') : Buffer.alloc(64);
  return crypto.timingSafeEqual(hash, esperado) && admin ? admin : null;
}

function crearSesion(req, res, admin) {
  const ahora = Date.now();
  db.prepare('DELETE FROM sesiones_admin WHERE expira_en <= ?').run(ahora);
  borrarSesion(req, res);
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sesiones_admin (token_hash, administrador_id, expira_en) VALUES (?, ?, ?)')
    .run(hashToken(token), admin.id, ahora + DURACION);
  res.cookie(COOKIE, token, { ...cookieOpciones, maxAge: DURACION });
}

function borrarSesion(req, res) {
  const token = tokenCookie(req);
  if (token) db.prepare('DELETE FROM sesiones_admin WHERE token_hash = ?').run(hashToken(token));
  res.clearCookie(COOKIE, cookieOpciones);
}

module.exports = {
  sembrarAdministrador, obtenerSesion, mismoOrigen, tokenCookie,
  verificarCredenciales, crearSesion, borrarSesion,
};
