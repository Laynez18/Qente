/**
 * Limpia los datos de prueba de la base de datos.
 * Uso: node test/limpiar.js
 */
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync('./data/qente.db');

const productos = db.prepare("DELETE FROM productos WHERE nombre = ?").run('Producto desde navegador');
db.exec('DELETE FROM pedido_items; DELETE FROM pedidos; DELETE FROM mensajes;');

console.log(`Productos de prueba eliminados: ${productos.changes}`);
console.log(`Productos restantes: ${db.prepare('SELECT COUNT(*) AS c FROM productos').get().c}`);
console.log(`Pedidos restantes: ${db.prepare('SELECT COUNT(*) AS c FROM pedidos').get().c}`);
console.log(`Mensajes restantes: ${db.prepare('SELECT COUNT(*) AS c FROM mensajes').get().c}`);
