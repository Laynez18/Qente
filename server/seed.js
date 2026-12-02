'use strict';

/**
 * Datos iniciales del menú de Qente.
 * Se inserta solo si la tabla de productos está vacía.
 */
const { db, contarProductos } = require('./db');
const { claveCategoria } = require('./migrations/catalogo');

const CATEGORIAS = ['Café', 'Bebidas frías', 'Repostería', 'Combos'];

const PRODUCTOS = [
  // ---------------------------------------------------------------- Café
  {
    nombre: 'Espresso',
    descripcion: 'Doble shot de café de altura de Nasca, notes de cacao y panela.',
    precio: 6.00,
    categoria: 'Café',
    destacado: 1,
  },
  {
    nombre: 'Americano',
    descripcion: 'Espresso cortado con agua caliente. Intenso y sin azúcar.',
    precio: 7.00,
    categoria: 'Café',
    destacado: 1,
  },
  {
    nombre: 'Latte',
    descripcion: 'Espresso con leche texturizada y arte latte. Clásico de la casa.',
    precio: 10.00,
    categoria: 'Café',
    destacado: 1,
  },
  {
    nombre: 'Cappuccino',
    descripcion: 'Tercería exacta de espresso, leche y espuma abundante.',
    precio: 10.00,
    categoria: 'Café',
    destacado: 0,
  },
  {
    nombre: 'Mocha',
    descripcion: 'Espresso, chocolate 70% y leche con crema de avellana.',
    precio: 12.00,
    categoria: 'Café',
    destacado: 0,
  },
  {
    nombre: 'Flat White',
    descripcion: 'Microespuma de leche sedosa sobre un ristretto.',
    precio: 11.00,
    categoria: 'Café',
    destacado: 0,
  },
  {
    nombre: 'Cortado',
    descripcion: 'Espresso con un golpe corto de leche en vaso pequeño.',
    precio: 6.50,
    categoria: 'Café',
    destacado: 0,
  },
  {
    nombre: 'Café de olla',
    descripcion: 'Café percolado con panela y canela, servido en jarra de barro.',
    precio: 8.00,
    categoria: 'Café',
    destacado: 0,
  },

  // ------------------------------------------------------- Bebidas frías
  {
    nombre: 'Cold Brew',
    descripcion: 'Extracción en frío de 18 horas. Suave, con cuerpo y sin amargor.',
    precio: 12.00,
    categoria: 'Bebidas frías',
    destacado: 1,
  },
  {
    nombre: 'Frappé de café',
    descripcion: 'Espresso, hielo, leche y sugar. Con topping a elección.',
    precio: 13.00,
    categoria: 'Bebidas frías',
    destacado: 0,
  },
  {
    nombre: 'Limonada frozen',
    descripcion: 'Limón, hierbabuena y hielo licuado. Refrescante y sin café.',
    precio: 10.00,
    categoria: 'Bebidas frías',
    destacado: 0,
  },
  {
    nombre: 'Matcha latte',
    descripcion: 'Ceremonial grade con leche de avena o regular.',
    precio: 13.00,
    categoria: 'Bebidas frías',
    destacado: 0,
  },
  {
    nombre: 'Chocolate caliente',
    descripcion: 'Chocolate 70% fundido con leche. Sin polvo, sin atajos.',
    precio: 10.00,
    categoria: 'Bebidas frías',
    destacado: 0,
  },

  // ---------------------------------------------------------- Repostería
  {
    nombre: 'Croissant de mantequilla',
    descripcion: 'Hojaldre French con mantequilla francesa, horneado cada mañana.',
    precio: 8.00,
    categoria: 'Repostería',
    destacado: 1,
  },
  {
    nombre: 'Torta de chocolate',
    descripcion: 'Ganache de chocolate 70% y bizcocho húmedo de cacao.',
    precio: 12.00,
    categoria: 'Repostería',
    destacado: 1,
  },
  {
    nombre: 'Sándwich de jamón y queso',
    descripcion: 'Pan de masa madre, jamón cocido y queso gratinado.',
    precio: 11.00,
    categoria: 'Repostería',
    destacado: 0,
  },
  {
    nombre: 'Alfajor de chocolate',
    descripcion: 'Ganache de chocolate blanco con manjar y coco rallado.',
    precio: 7.00,
    categoria: 'Repostería',
    destacado: 0,
  },
  {
    nombre: 'Cheesecake de maracuyá',
    descripcion: 'Base de galleta, queso crema y coulis de maracuyá.',
    precio: 12.00,
    categoria: 'Repostería',
    destacado: 0,
  },

  // -------------------------------------------------------------- Combos
  {
    nombre: 'Combo Desayuno',
    descripcion: 'Cappuccino + croissant de mantequilla. Para empezar el día bien.',
    precio: 16.00,
    categoria: 'Combos',
    destacado: 1,
  },
  {
    nombre: 'Combo Mediodía',
    descripcion: 'Latte + sándwich de jamón y queso + jugo de naranja.',
    precio: 26.00,
    categoria: 'Combos',
    destacado: 0,
  },
  {
    nombre: 'Combo Tarde',
    descripcion: 'Cold brew + torta de chocolate. El plan perfecto de la tarde.',
    precio: 22.00,
    categoria: 'Combos',
    destacado: 0,
  },
];

function sembrar() {
  if (require('./config').produccion) {
    console.log('Producción: seed comercial automático deshabilitado.');
    return;
  }
  const total = contarProductos();

  if (total > 0) {
    console.log(`✓ La base ya tiene ${total} producto(s). No se insertó nada.`);
    return;
  }

  const insertar = db.prepare(`
    INSERT INTO productos (nombre, descripcion, precio, categoria, destacado, categoria_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    for (const p of PRODUCTOS) {
      let categoria = db.prepare('SELECT id FROM categorias_producto WHERE clave_categoria(nombre)=?').get(claveCategoria(p.categoria));
      if (!categoria) {
        categoria = { id: Number(db.prepare('INSERT INTO categorias_producto(nombre) VALUES (?)').run(p.categoria).lastInsertRowid) };
      }
      insertar.run(
        p.nombre,
        p.descripcion,
        p.precio,
        p.categoria,
        p.destacado ? 1 : 0,
        categoria.id
      );
    }
    db.exec('COMMIT');
    console.log(`✓ ${PRODUCTOS.length} productos insertados en ${CATEGORIAS.length} categorías.`);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

if (require.main === module) {
  sembrar();
}

module.exports = { sembrar, CATEGORIAS };
