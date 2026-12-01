'use strict';

const express = require('express');
const { db } = require('../db');
const { requiereAdmin } = require('../middleware/admin');

const router = express.Router();

// Todas las rutas requieren sesión administrativa o el token privado de integración.
router.use(requiereAdmin);

/**
 * GET /api/admin/pedidos — lista todos los pedidos con sus items.
 */
router.get('/pedidos', (_req, res) => {
  const pedidos = db
    .prepare('SELECT * FROM pedidos ORDER BY datetime(creado_en) DESC')
    .all();

  const detalle = db.prepare('SELECT * FROM pedido_items WHERE pedido_id = ?');

  const conItems = pedidos.map((p) => ({
    ...p,
    items: detalle.all(p.id),
  }));

  res.json(conItems);
});

/**
 * GET /api/admin/mensajes
 */
router.get('/mensajes', (_req, res) => {
  const mensajes = db
    .prepare('SELECT * FROM mensajes ORDER BY datetime(creado_en) DESC')
    .all();

  res.json(mensajes);
});

/**
 * DELETE /api/admin/mensajes/:id
 */
router.delete('/mensajes/:id', (req, res) => {
  const info = db.prepare('DELETE FROM mensajes WHERE id = ?').run(Number(req.params.id));

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Mensaje no encontrado.' });
  }

  res.json({ ok: true });
});

/**
 * POST /api/admin/productos — crear producto.
 */
router.post('/productos', (req, res) => {
  const { nombre, descripcion, precio, categoria, imagen, disponible, destacado } =
    req.body || {};

  if (!nombre || !String(nombre).trim()) {
    return res.status(400).json({ error: 'El nombre es obligatorio.' });
  }

  const precioNum = Number(precio);
  if (!Number.isFinite(precioNum) || precioNum < 0) {
    return res.status(400).json({ error: 'El precio debe ser un número válido.' });
  }

  if (!categoria || !String(categoria).trim()) {
    return res.status(400).json({ error: 'La categoría es obligatoria.' });
  }

  const info = db
    .prepare(
      `INSERT INTO productos (nombre, descripcion, precio, categoria, imagen, disponible, destacado)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(nombre).trim(),
      String(descripcion || '').trim(),
      precioNum,
      String(categoria).trim(),
      String(imagen || '').trim(),
      disponible === false || disponible === 0 ? 0 : 1,
      destacado === true || destacado === 1 ? 1 : 0
    );

  res.status(201).json(db.prepare('SELECT * FROM productos WHERE id = ?').get(info.lastInsertRowid));
});

/**
 * PUT /api/admin/productos/:id — actualizar producto.
 */
router.put('/productos/:id', (req, res) => {
  const id = Number(req.params.id);
  const actual = db.prepare('SELECT * FROM productos WHERE id = ?').get(id);

  if (!actual) {
    return res.status(404).json({ error: 'Producto no encontrado.' });
  }

  const { nombre, descripcion, precio, categoria, imagen, disponible, destacado } =
    req.body || {};

  const precioNum = precio !== undefined ? Number(precio) : actual.precio;
  if (!Number.isFinite(precioNum) || precioNum < 0) {
    return res.status(400).json({ error: 'El precio debe ser un número válido.' });
  }

  db.prepare(
    `UPDATE productos
        SET nombre = ?, descripcion = ?, precio = ?, categoria = ?,
            imagen = ?, disponible = ?, destacado = ?
      WHERE id = ?`
  ).run(
    nombre !== undefined ? String(nombre).trim() : actual.nombre,
    descripcion !== undefined ? String(descripcion).trim() : actual.descripcion,
    precioNum,
    categoria !== undefined ? String(categoria).trim() : actual.categoria,
    imagen !== undefined ? String(imagen).trim() : actual.imagen,
    disponible !== undefined ? (disponible === false || disponible === 0 ? 0 : 1) : actual.disponible,
    destacado !== undefined ? (destacado === true || destacado === 1 ? 1 : 0) : actual.destacado,
    id
  );

  res.json(db.prepare('SELECT * FROM productos WHERE id = ?').get(id));
});

/**
 * DELETE /api/admin/productos/:id
 */
router.delete('/productos/:id', (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM productos WHERE id = ?').run(id);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Producto no encontrado.' });
  }

  res.json({ ok: true });
});

/**
 * GET /api/admin/resumen — métricas rápidas del panel.
 */
router.get('/resumen', (_req, res) => {
  const productos = db.prepare('SELECT COUNT(*) AS total FROM productos').get().total;
  const disponibles = db
    .prepare('SELECT COUNT(*) AS total FROM productos WHERE disponible = 1')
    .get().total;
  const pedidos = db.prepare('SELECT COUNT(*) AS total FROM pedidos').get().total;
  const pendientes = db
    .prepare("SELECT COUNT(*) AS total FROM pedidos WHERE estado = 'pendiente'")
    .get().total;
  const ingresos = db
    .prepare(
      `SELECT COALESCE(SUM(total), 0) AS total FROM pedidos WHERE estado != 'cancelado'`
    )
    .get().total;
  const mensajes = db.prepare('SELECT COUNT(*) AS total FROM mensajes').get().total;

  res.json({ productos, disponibles, pedidos, pendientes, ingresos, mensajes });
});

module.exports = router;
