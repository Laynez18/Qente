'use strict';

const { db } = require('../db');
const { claveCategoria, nombreNormalizado } = require('../migrations/catalogo');
const { fallo, idValido, entero, objeto } = require('./catalogo-util');
const { AGREGADO_PRESENTACIONES } = require('./presentaciones');
const FROM = `FROM productos p JOIN categorias_producto c ON c.id=p.categoria_id ${AGREGADO_PRESENTACIONES}`;
const BASE = `SELECT p.*,c.nombre AS categoria_nombre,c.estado AS categoria_estado,
  COALESCE(pr.activas,0) AS presentaciones_activas,pr.minimo_centimos,pr.maximo_centimos ${FROM}`;
const salida = (p) => ({ ...p, categoria: p.categoria_nombre });

function obtener(id) {
  idValido(id);
  const producto = db.prepare(`${BASE} WHERE p.id=?`).get(id);
  if (!producto) fallo('Producto no encontrado.', {}, 404);
  return salida(producto);
}
function resumen() {
  return db.prepare(`SELECT COUNT(*) AS total,COALESCE(SUM(estado=1),0) AS activos,
    COALESCE(SUM(estado=0),0) AS inactivos,
    (SELECT COUNT(*) FROM presentaciones_producto WHERE estado=1) AS presentaciones
    FROM productos`).get();
}
function listar(query) {
  const solicitada = entero(query.pagina, 1);
  const limite = entero(query.limite, 10, 50);
  const condiciones = [];
  const params = [];
  if (query.q !== undefined) {
    if (typeof query.q !== 'string' || query.q.length > 150) fallo('Búsqueda inválida.');
    condiciones.push('instr(clave_categoria(p.nombre), clave_categoria(?)) > 0');
    params.push(query.q.trim());
  }
  if (query.categoria_id !== undefined) {
    condiciones.push('p.categoria_id=?');
    params.push(entero(query.categoria_id));
  }
  if (query.tipo !== undefined) {
    if (!['directo', 'preparado', 'sin_clasificar'].includes(query.tipo)) fallo('Tipo de producto inválido.');
    if (query.tipo === 'sin_clasificar') condiciones.push('p.tipo IS NULL');
    else { condiciones.push('p.tipo=?'); params.push(query.tipo); }
  }
  if (query.estado !== undefined) {
    if (!['0', '1'].includes(query.estado)) fallo('Estado inválido.');
    condiciones.push('p.estado=?');
    params.push(Number(query.estado));
  }
  if (query.presentaciones !== undefined) {
    if (!['unica','multiples'].includes(query.presentaciones)) fallo('Filtro de presentaciones inválido.');
    condiciones.push(query.presentaciones === 'unica' ? 'COALESCE(pr.activas,0)=1' : 'COALESCE(pr.activas,0)>1');
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS n ${FROM} ${where}`).get(...params).n;
  const paginas = Math.max(1, Math.ceil(total / limite));
  const pagina = Math.min(solicitada, paginas);
  const datos = db.prepare(`${BASE} ${where} ORDER BY p.nombre COLLATE NOCASE,p.id LIMIT ? OFFSET ?`)
    .all(...params, limite, (pagina - 1) * limite).map(salida);
  return { datos, total, pagina, limite, paginas };
}

function validar(datos, actual = null) {
  objeto(datos);
  const d = { ...(actual || {}), ...datos };
  const campos = {};
  const texto = (campo, maximo, obligatorio = false) => {
    const valor = d[campo] ?? '';
    if (typeof valor !== 'string' || valor.length > maximo || (obligatorio && !valor.trim())) {
      campos[campo] = `Revisa este campo (máximo ${maximo} caracteres).`;
      return '';
    }
    return valor.trim();
  };
  const nombre = texto('nombre', 150, true);
  const descripcion = texto('descripcion', 2000);
  const imagen = texto('imagen', 2048);
  // Conservar rutas relativas legadas sin admitir nuevos protocolos inseguros.
  const rutaLegada = actual && imagen === actual.imagen && !/^[a-z][a-z0-9+.-]*:/i.test(imagen);
  if (imagen && !rutaLegada) {
    try {
      const url = new URL(imagen);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error();
    } catch { campos.imagen = 'Utiliza una URL absoluta HTTP/HTTPS sin credenciales.'; }
  }
  const precioTexto = typeof d.precio === 'number' || typeof d.precio === 'string' ? String(d.precio) : '';
  const precio = Number(precioTexto);
  if (!/^\d+(?:\.\d{1,2})?$/.test(precioTexto) || !Number.isFinite(precio) || precio > 1e9) {
    campos.precio = 'Precio entre S/ 0 y S/ 1 000 000 000, con máximo dos decimales.';
  }
  let categoriaId = d.categoria_id;
  // Compatibilidad de clientes anteriores: solo resolver nombres ya registrados.
  if (datos.categoria_id === undefined && datos.categoria !== undefined) {
    categoriaId = typeof datos.categoria === 'string'
      ? db.prepare('SELECT id FROM categorias_producto WHERE clave_categoria(nombre)=?').get(claveCategoria(datos.categoria))?.id
      : undefined;
  }
  const categoria = Number.isSafeInteger(categoriaId)
    ? db.prepare('SELECT id,nombre,estado FROM categorias_producto WHERE id=?').get(categoriaId) : null;
  const estado = d.estado === undefined ? 1 : d.estado;
  if (![0, 1].includes(estado)) campos.estado = 'El estado debe ser 0 o 1.';
  if (!categoria || (!categoria.estado && (!actual || categoria.id !== actual.categoria_id || estado === 1))) {
    campos.categoria_id = 'Selecciona una categoría comercial activa.';
  }
  const tipo = d.tipo === '' || d.tipo === undefined ? null : d.tipo;
  if ((!actual && tipo === null) || (tipo !== null && !['directo', 'preparado'].includes(tipo))) {
    campos.tipo = 'Selecciona venta directa o preparado.';
  }
  for (const flag of ['disponible', 'destacado']) {
    if (d[flag] !== undefined && ![true, false, 0, 1].includes(d[flag])) campos[flag] = 'Valor booleano inválido.';
  }
  if (Object.keys(campos).length) fallo('Revisa los campos del producto.', campos);
  return {
    nombre: nombreNormalizado(nombre), descripcion, imagen, precio, categoria_id: categoria.id,
    categoria: categoria.nombre, tipo, estado,
    disponible: d.disponible === undefined ? 1 : Number(Boolean(d.disponible)),
    destacado: d.destacado === undefined ? 0 : Number(Boolean(d.destacado)),
  };
}
function crear(datos) {
  const d = validar(datos);
  const r = db.prepare(`INSERT INTO productos
    (nombre,descripcion,imagen,precio,categoria_id,categoria,tipo,estado,disponible,destacado)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).run(d.nombre,d.descripcion,d.imagen,d.precio,d.categoria_id,d.categoria,d.tipo,d.estado,d.disponible,d.destacado);
  return obtener(Number(r.lastInsertRowid));
}
function editar(id, datos) {
  const actual = obtener(id);
  if (datos?.precio !== undefined && Number(datos.precio) !== actual.precio) {
    fallo('El precio comercial se administra desde la presentación predeterminada.',{},409);
  }
  const d = validar(datos, actual);
  if (d.tipo !== actual.tipo) {
    const receta = db.prepare(`SELECT 1 FROM recetas_presentacion r JOIN presentaciones_producto pp ON pp.id=r.presentacion_id
      WHERE pp.producto_id=? AND r.estado=1 LIMIT 1`).get(id);
    const vinculacion = db.prepare(`SELECT 1 FROM vinculaciones_directas v JOIN presentaciones_producto pp ON pp.id=v.presentacion_id
      WHERE pp.producto_id=? AND v.estado=1 LIMIT 1`).get(id);
    if ((receta && d.tipo !== 'preparado') || (vinculacion && d.tipo !== 'directo')) {
      fallo('Desactiva primero las recetas o vinculaciones incompatibles desde las presentaciones antes de cambiar el tipo.', {}, 409);
    }
  }
  db.prepare(`UPDATE productos SET nombre=?,descripcion=?,imagen=?,precio=?,categoria_id=?,
    categoria=?,tipo=?,estado=?,disponible=?,destacado=? WHERE id=?`)
    .run(d.nombre,d.descripcion,d.imagen,d.precio,d.categoria_id,d.categoria,d.tipo,d.estado,d.disponible,d.destacado,id);
  return obtener(id);
}
function estado(id, datos) {
  objeto(datos);
  if (![0,1].includes(datos.estado)) fallo('El estado debe ser 0 o 1.');
  const actual = obtener(id);
  if (datos.estado === 1 && !actual.categoria_estado) fallo('Reactiva la categoría o cambia la categoría del producto antes de reactivarlo.', {}, 409);
  if (datos.estado === 1 && !actual.presentacion_predeterminada_id) fallo('Activa una presentación y selecciónala como predeterminada antes de reactivar el producto.',{},409);
  db.prepare('UPDATE productos SET estado=? WHERE id=?').run(datos.estado,id);
  return obtener(id);
}
module.exports = { obtener, listar, resumen, crear, editar, estado };
