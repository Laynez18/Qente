'use strict';

const express = require('express');
const { db } = require('../db');
const config = require('../config');
const { requiereAdmin } = require('../middleware/admin');

const router = express.Router();

const ESTADOS = ['pendiente', 'preparando', 'listo', 'entregado', 'cancelado'];

/**
 * POST /api/pedidos
 * El total SIEMPRE se recalcula en el servidor usando los precios de la base
 * de datos. Nunca se confía en el precio que envía el cliente.
 *
 * Body esperado:
 * { cliente, tipo, telefono, direccion, notas, items: [{ producto_id, cantidad }] }
 */
router.post('/', (req, res) => {
  if (!config.pedidosPublicos) {
    return res.status(403).json({ error: 'Los pedidos públicos están desactivados.' });
  }

  const { cliente, tipo, telefono, direccion, notas, items } = req.body || {};

  if (!cliente || !String(cliente).trim()) {
    return res.status(400).json({ error: 'El nombre del cliente es obligatorio.' });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'El pedido no tiene productos.' });
  }

  if (tipo && !['recoger', 'delivery'].includes(tipo)) {
    return res.status(400).json({ error: 'Tipo de entrega inválido.' });
  }

  // --- Validación y búsqueda de precio de cada item ---
  const consulta = db.prepare(
    'SELECT id, nombre, precio, disponible FROM productos WHERE id = ? AND estado = 1'
  );

  const itemsValidos = [];
  for (const item of items) {
    const producto = consulta.get(Number(item.producto_id));
    const cantidad = Math.floor(Number(item.cantidad) || 0);

    if (!producto) {
      return res.status(400).json({ error: `Producto ${item.producto_id} no existe.` });
    }

    if (cantidad < 1 || cantidad > 99) {
      return res.status(400).json({ error: `Cantidad inválida para "${producto.nombre}".` });
    }

    if (!producto.disponible) {
      return res
        .status(409)
        .json({ error: `"${producto.nombre}" ya no está disponible.`, producto_id: producto.id });
    }

    itemsValidos.push({
      producto_id: producto.id,
      nombre: producto.nombre,
      precio: producto.precio,
      cantidad,
    });
  }

  const total = itemsValidos.reduce((acc, i) => acc + i.precio * i.cantidad, 0);

  // --- Transacción: pedido + items ---
  const insertarPedido = db.prepare(`
    INSERT INTO pedidos (cliente, tipo, telefono, direccion, notas, total, estado)
    VALUES (?, ?, ?, ?, ?, ?, 'pendiente')
  `);

  const insertarItem = db.prepare(`
    INSERT INTO pedido_items (pedido_id, producto_id, nombre, precio, cantidad)
    VALUES (?, ?, ?, ?, ?)
  `);

  let pedidoId;
  db.exec('BEGIN');
  try {
    const resPedido = insertarPedido.run(
      String(cliente).trim(),
      tipo === 'delivery' ? 'delivery' : 'recoger',
      String(telefono || '').trim(),
      String(direccion || '').trim(),
      String(notas || '').trim(),
      total
    );

    pedidoId = Number(resPedido.lastInsertRowid);

    for (const i of itemsValidos) {
      insertarItem.run(pedidoId, i.producto_id, i.nombre, i.precio, i.cantidad);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Error al crear pedido:', err);
    return res.status(500).json({ error: 'No se pudo registrar el pedido.' });
  }

  const pedido = db.prepare('SELECT * FROM pedidos WHERE id = ?').get(pedidoId);
  const itemsGuardados = db
    .prepare('SELECT * FROM pedido_items WHERE pedido_id = ?')
    .all(pedidoId);

  res.status(201).json({ ...pedido, items: itemsGuardados });
});

/** GET /api/pedidos/:id — permite consultar el estado con el código recibido. */
router.get('/:id', (req, res) => {
  const pedido = db.prepare('SELECT * FROM pedidos WHERE id = ?').get(Number(req.params.id));

  if (!pedido) {
    return res.status(404).json({ error: 'Pedido no encontrado.' });
  }

  const items = db
    .prepare('SELECT * FROM pedido_items WHERE pedido_id = ?')
    .all(pedido.id);

  res.json({ ...pedido, items });
});

/** PATCH /api/pedidos/:id/estado — solo para administración. */
router.patch('/:id/estado', requiereAdmin, (req, res) => {
  const { estado } = req.body || {};

  if (!ESTADOS.includes(estado)) {
    return res.status(400).json({
      error: `Estado inválido. Permitidos: ${ESTADOS.join(', ')}.`,
    });
  }

  const pedido = db.prepare('SELECT id FROM pedidos WHERE id = ?').get(Number(req.params.id));

  if (!pedido) {
    return res.status(404).json({ error: 'Pedido no encontrado.' });
  }

  db.prepare('UPDATE pedidos SET estado = ? WHERE id = ?').run(estado, pedido.id);

  res.json(db.prepare('SELECT * FROM pedidos WHERE id = ?').get(pedido.id));
});

module.exports = router;
