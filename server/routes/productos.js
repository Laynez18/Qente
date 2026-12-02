'use strict';

const express = require('express');
const { db } = require('../db');

const router = express.Router();

/**
 * GET /api/productos
 * Query opcional: ?categoria=Café&q=latte&destacado=1
 */
router.get('/', (req, res) => {
  const { categoria, q, destacado } = req.query;

  const condiciones = ['estado = 1'];
  const params = [];

  if (categoria && categoria !== 'Todas') {
    condiciones.push('categoria = ?');
    params.push(categoria);
  }

  if (q && String(q).trim()) {
    condiciones.push('(nombre LIKE ? OR descripcion LIKE ?)');
    const termino = `%${String(q).trim()}%`;
    params.push(termino, termino);
  }

  if (destacado === '1') {
    condiciones.push('destacado = 1');
  }

  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

  const filas = db
    .prepare(
      `SELECT id, nombre, descripcion, precio, categoria, imagen,
              disponible, destacado, creado_en
         FROM productos
         ${where}
        ORDER BY categoria, nombre`
    )
    .all(...params);

  res.json(filas);
});

/** GET /api/productos/categorias */
router.get('/categorias', (_req, res) => {
  const filas = db
    .prepare(
      `SELECT categoria, COUNT(*) AS total
         FROM productos
         WHERE estado = 1
         GROUP BY categoria
        ORDER BY categoria`
    )
    .all();

  res.json(filas);
});

/** GET /api/productos/:id */
router.get('/:id', (req, res) => {
  const producto = db
    .prepare(`SELECT id,nombre,descripcion,precio,categoria,imagen,disponible,destacado,creado_en
      FROM productos WHERE id = ? AND estado = 1`)
    .get(Number(req.params.id));

  if (!producto) {
    return res.status(404).json({ error: 'Producto no encontrado.' });
  }

  res.json(producto);
});

module.exports = router;
