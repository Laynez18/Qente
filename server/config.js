'use strict';

/**
 * Carga de variables de entorno (.env) usando el módulo nativo de Node.
 * Si el archivo no existe, el servidor sigue funcionando con los valores por defecto.
 */
const fs = require('node:fs');
const path = require('node:path');

const envPath = path.join(__dirname, '..', '.env');

if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const config = {
  produccion: process.env.NODE_ENV === 'production' || Boolean(process.env.RAILWAY_ENVIRONMENT_ID || process.env.RAILWAY_SERVICE_ID),
  dbPathDeclarado: process.env.DB_PATH || '',
  port: Number(process.env.PORT) || 3000,
  adminToken: process.env.ADMIN_TOKEN || '',
  adminUsuario: process.env.ADMIN_USUARIO || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'admin',
  pedidosPublicos: process.env.PEDIDOS_PUBLICOS === 'true',
  dbPath: path.resolve(
    __dirname,
    '..',
    process.env.DB_PATH || './data/qente.db'
  ),
  negocio: {
    nombre: 'Qente',
    ciudad: 'Nasca, Perú',
    direccion: 'Av.(foo) 123, Nasca',
    telefono: '+51 9 999 999 999',
    email: 'hola@qente.pe',
    horario: 'Lun a Dom · 7:00 AM – 10:00 PM',
  },
};

module.exports = config;
