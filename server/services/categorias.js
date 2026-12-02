'use strict';

const { db } = require('../db');
const { nombreNormalizado, claveCategoria } = require('../migrations/catalogo');
const { fallo, idValido, objeto } = require('./catalogo-util');
const MODELOS = {
  productos: { tabla: 'categorias_producto', registros: 'productos' },
  inventario: { tabla: 'categorias_insumo', registros: 'insumos' },
};

function servicioCategorias(ambito) {
  const modelo = MODELOS[ambito];
  if (!modelo) throw new Error('Ámbito de categorías no permitido.');
  const { tabla, registros } = modelo; // Identificadores internos, nunca provienen de SQL del usuario.
  function obtener(id) {
    idValido(id);
    const categoria = db.prepare(`SELECT id,nombre,estado FROM ${tabla} WHERE id=?`).get(id);
    if (!categoria) fallo('Categoría no encontrada.', {}, 404);
    return categoria;
  }
  function listar() {
    return db.prepare(`SELECT c.id,c.nombre,c.estado,
      (SELECT COUNT(*) FROM ${registros} r WHERE r.categoria_id=c.id AND r.estado=1) AS asociados_activos
      FROM ${tabla} c ORDER BY c.nombre COLLATE NOCASE,c.id`).all();
  }
  function validarNombre(datos, id = null) {
    objeto(datos);
    if (typeof datos.nombre !== 'string') fallo('El nombre es obligatorio.');
    const nombre = nombreNormalizado(datos.nombre);
    if (!nombre || nombre.length > 100) fallo('El nombre es obligatorio y admite hasta 100 caracteres.');
    const duplicado = db.prepare(`SELECT id FROM ${tabla} WHERE clave_categoria(nombre)=? AND id != ?`)
      .get(claveCategoria(nombre), id || 0);
    if (duplicado) fallo('Ya existe una categoría con ese nombre, incluso si está inactiva.', {}, 409);
    return nombre;
  }
  return {
    listar, obtener,
    crear(datos) {
      const nombre = validarNombre(datos);
      const resultado = db.prepare(`INSERT INTO ${tabla}(nombre) VALUES (?)`).run(nombre);
      return obtener(Number(resultado.lastInsertRowid));
    },
    editar(id, datos) {
      obtener(id);
      const nombre = validarNombre(datos, id);
      db.prepare(`UPDATE ${tabla} SET nombre=? WHERE id=?`).run(nombre, id);
      return obtener(id);
    },
    estado(id, datos) {
      obtener(id);
      objeto(datos);
      if (![0, 1].includes(datos.estado)) fallo('El estado debe ser 0 o 1.');
      if (datos.estado === 0 && db.prepare(`SELECT id FROM ${registros} WHERE categoria_id=? AND estado=1 LIMIT 1`).get(id)) {
        fallo(`No se puede desactivar: tiene ${ambito === 'productos' ? 'productos' : 'artículos'} activos asociados.`, {}, 409);
      }
      db.prepare(`UPDATE ${tabla} SET estado=? WHERE id=?`).run(datos.estado, id);
      return obtener(id);
    },
  };
}
module.exports = { servicioCategorias };
