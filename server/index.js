'use strict';

const path = require('node:path');
const express = require('express');

const config = require('./config');
const { contarProductos } = require('./db');
const { sembrar } = require('./seed');
const { sembrarAdministrador } = require('./auth');

const app = express();
// Railway termina HTTPS en su proxy frontal.
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

// ---------------------------------------------------------------- Middlewares
app.use(express.json({ limit: '100kb' }));

// Log simple de cada petición.
app.use((req, res, next) => {
  const inicio = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - inicio;
    const marca = res.statusCode >= 400 ? '✗' : '✓';
    console.log(`${marca} ${req.method} ${req.originalUrl} → ${res.statusCode} (${ms}ms)`);
  });
  next();
});

// ---------------------------------------------------------------- API pública
app.get('/api/configuracion', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  if (process.env.NODE_ENV === 'test') {
    // Solo un servidor de pruebas aislado puede habilitar los clientes destructivos.
    try {
      res.set('X-Qente-Test-DB', require('./seguridad-pruebas').validarBasePruebas(config));
    } catch { /* No publicar marca de pruebas sobre una base operativa. */ }
  }
  res.json({ pedidosPublicos: config.pedidosPublicos });
});

app.use('/api/productos', require('./routes/productos'));
app.use('/api/pedidos', require('./routes/pedidos'));
app.use('/api/mensajes', require('./routes/mensajes'));

// ---------------------------------------------------------------- API admin
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin/inventario', require('./routes/inventario'));
app.use('/api/admin', require('./routes/admin'));

// ---------------------------------------------------------------- Frontend
const publicDir = path.join(__dirname, '..', 'public');

app.use(
  express.static(publicDir, {
    extensions: ['html'],
    maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
  })
);

// Cualquier ruta no-API cae al frontend (soporte para vistas SPA simples).
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Endpoint no encontrado.' });
  }
  res.sendFile(path.join(publicDir, 'index.html'));
});

// Manejo centralizado de errores.
app.use((err, _req, res, _next) => {
  console.error('Error no controlado:', err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

// ---------------------------------------------------------------- Arranque
function iniciar() {
  sembrarAdministrador();
  sembrar();

  app.listen(config.port, () => {
    console.log('');
    console.log('  ☕  Qente — cafetería de Nasca');
    console.log('  ─────────────────────────────────────────');
    console.log(`  Sitio web   →  http://localhost:${config.port}`);
    console.log(`  Panel admin →  http://localhost:${config.port}/admin`);
    console.log(`  Base datos  →  ${config.dbPath}`);
    console.log(`  Productos   →  ${contarProductos()} cargados`);
    console.log('  ─────────────────────────────────────────');
    console.log('  Ctrl+C para detener el servidor.');
    console.log('');
  });
}

iniciar();

module.exports = app;
