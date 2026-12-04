'use strict';
const { fallo, idValido, entero, objeto } = require('./catalogo-util');
const { convertir, multiplicar, sumar } = require('./conversiones');
const { unidadConteo } = require('./importes');
const { transaccion, calcular } = require('./movimientos');
const { crearServicioRecetas } = require('./recetas');
function crearServicioComplementos(db) {
  const base = `SELECT r.*,c.nombre categoria,c.estado categoria_estado,i.nombre articulo,i.estado articulo_estado,
    i.costo_unitario,i.stock_actual,i.unidad_medida_id unidad_base_id,b.abreviatura unidad_base,
    u.abreviatura unidad,u.nombre unidad_nombre,b.nombre unidad_base_nombre
    FROM complementos_servicio r JOIN categorias_producto c ON c.id=r.categoria_id
    JOIN insumos i ON i.id=r.insumo_id JOIN unidades_medida u ON u.id=r.unidad_medida_id
    JOIN unidades_medida b ON b.id=i.unidad_medida_id`;
  function evaluar(r, numero = 1) {
    const errores = []; let cantidad_base = null, costo = null;
    if (!r.articulo_estado) errores.push('Artículo inactivo');
    if (!r.categoria_estado) errores.push('Categoría comercial inactiva');
    try {
      const q = multiplicar(r.cantidad, numero);
      cantidad_base = convertir(q, { id: r.unidad_medida_id, abreviatura: r.unidad }, { id: r.unidad_base_id, abreviatura: r.unidad_base });
      if (!(cantidad_base > 0) || cantidad_base > 1e12) throw new Error('Cantidad base fuera de rango');
      if (unidadConteo(r.unidad_nombre, r.unidad) && !Number.isSafeInteger(q) ||
        unidadConteo(r.unidad_base_nombre, r.unidad_base) && !Number.isSafeInteger(cantidad_base)) throw new Error('Las cantidades de conteo deben ser enteras');
      costo = r.costo_unitario === null ? null : multiplicar(cantidad_base, r.costo_unitario, false);
    } catch (error) { errores.push(error.message); }
    return { ...r, cantidad_productos: numero, cantidad_base, costo, errores };
  }
  function obtener(id) {
    idValido(id); const r = db.prepare(`${base} WHERE r.id=?`).get(id);
    if (!r) fallo('Relación no encontrada.', {}, 404);
    return evaluar(r);
  }
  function validar(d) {
    objeto(d); idValido(d.categoria_id); idValido(d.insumo_id); idValido(d.unidad_medida_id);
    if (typeof d.cantidad !== 'number' || !Number.isFinite(d.cantidad) || d.cantidad <= 0 || d.cantidad > 1e12) fallo('Cantidad positiva inválida.');
    const c = db.prepare('SELECT * FROM categorias_producto WHERE id=?').get(d.categoria_id);
    const i = db.prepare('SELECT i.*,u.abreviatura,u.nombre unidad_nombre FROM insumos i JOIN unidades_medida u ON u.id=i.unidad_medida_id WHERE i.id=?').get(d.insumo_id);
    const u = db.prepare('SELECT * FROM unidades_medida WHERE id=?').get(d.unidad_medida_id);
    if (!c?.estado || !i?.estado || !u) fallo('Selecciona categoría comercial y artículo activos, y una unidad existente.');
    const r = evaluar({ ...d, categoria_estado: c.estado, articulo_estado: i.estado, unidad: u.abreviatura,
      unidad_nombre: u.nombre, unidad_base_id: i.unidad_medida_id, unidad_base: i.abreviatura,
      unidad_base_nombre: i.unidad_nombre, costo_unitario: i.costo_unitario });
    if (r.errores.length) fallo(r.errores.join('. '));
  }
  function guardar(id, d, usuario) {
    if (!usuario) fallo('Responsable no identificado.', {}, 403);
    return transaccion(db, () => {
      validar(d);
      if (id === null) id = Number(db.prepare('INSERT INTO complementos_servicio(categoria_id,insumo_id,cantidad,unidad_medida_id,usuario) VALUES (?,?,?,?,?)')
        .run(d.categoria_id, d.insumo_id, d.cantidad, d.unidad_medida_id, usuario).lastInsertRowid);
      else {
        const r = obtener(id);
        if (r.version !== d.version) fallo('La relación cambió; actualiza antes de guardar.', {}, 409);
        db.prepare(`UPDATE complementos_servicio SET categoria_id=?,insumo_id=?,cantidad=?,unidad_medida_id=?,
          version=version+1,usuario=?,actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`)
          .run(d.categoria_id, d.insumo_id, d.cantidad, d.unidad_medida_id, usuario, id);
      }
      return obtener(id);
    });
  }
  function cambiarEstado(id, d, usuario) {
    objeto(d); if (![0, 1].includes(d.estado) || !usuario) fallo('Estado o responsable inválido.');
    return transaccion(db, () => {
      const r = obtener(id);
      if (r.version !== d.version) fallo('La relación cambió; actualiza la vista.', {}, 409);
      if (d.estado) validar(r);
      db.prepare(`UPDATE complementos_servicio SET estado=?,version=version+1,usuario=?,
        actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`).run(d.estado, usuario, id);
      return obtener(id);
    });
  }
  function paginar(datos, q) {
    const total = datos.length, paginas = Math.max(1, Math.ceil(total / 5)), pagina = Math.min(entero(q.pagina, 1), paginas);
    return { datos: datos.slice((pagina - 1) * 5, pagina * 5), total, paginas, pagina, limite: 5 };
  }
  function listar(q = {}) {
    const params = [], filtro = [];
    if (q.categoria_id) { filtro.push('r.categoria_id=?'); params.push(entero(q.categoria_id)); }
    return paginar(db.prepare(`${base}${filtro.length ? ` WHERE ${filtro.join(' AND ')}` : ''} ORDER BY r.estado DESC,r.id DESC`).all(...params).map((r) => evaluar(r)), q);
  }
  function articulos(q = {}) {
    if (typeof (q.q ?? '') !== 'string' || (q.q ?? '').length > 150) fallo('Búsqueda inválida.');
    const params = [(q.q ?? '').trim()], filtros = ['i.estado=1', 'instr(clave_categoria(i.nombre),clave_categoria(?))>0'];
    if (q.categoria_inventario_id) { filtros.push('i.categoria_id=?'); params.push(entero(q.categoria_inventario_id)); }
    const todos = db.prepare(`SELECT i.id,i.nombre,i.categoria_id,i.unidad_medida_id,u.abreviatura unidad_base
      FROM insumos i JOIN unidades_medida u ON u.id=i.unidad_medida_id WHERE ${filtros.join(' AND ')} ORDER BY i.nombre COLLATE NOCASE,i.id`).all(...params);
    const categoria = q.categoria_id ? entero(q.categoria_id) : null;
    const relaciones = categoria ? db.prepare('SELECT id,insumo_id,estado FROM complementos_servicio WHERE categoria_id=? ORDER BY estado DESC,id DESC').all(categoria) : [];
    const pagina = paginar(todos, q), unidades = db.prepare('SELECT * FROM unidades_medida ORDER BY id').all();
    pagina.datos = pagina.datos.map((i) => ({ ...i, unidades: unidades.filter((u) => {
      try { convertir(1, u, { id: i.unidad_medida_id, abreviatura: i.unidad_base }); return true; } catch { return false; }
    }) }));
    return { ...pagina, relacionados: relaciones };
  }
  function catalogos() {
    return { categorias: db.prepare('SELECT id,nombre,estado FROM categorias_producto ORDER BY nombre').all(),
      categorias_inventario: db.prepare('SELECT id,nombre FROM categorias_insumo WHERE estado=1 ORDER BY nombre').all(),
      unidades: db.prepare('SELECT * FROM unidades_medida ORDER BY id').all() };
  }
  function resolver(categoriaId, numero) {
    idValido(categoriaId);
    if (!Number.isSafeInteger(numero) || numero <= 0 || numero > 1e12) fallo('Número de productos inválido.');
    return db.prepare(`${base} WHERE r.categoria_id=? AND r.estado=1 ORDER BY r.id`).all(categoriaId).map((r) => evaluar(r, numero));
  }
  function preliminar(d) {
    objeto(d);
    if (!Array.isArray(d.lineas) || !d.lineas.length || d.lineas.length > 200) fallo('Selecciona entre 1 y 200 presentaciones.');
    const recetas = crearServicioRecetas(db), usados = new Set(), categorias = new Map(), preparacion = [], errores = [];
    for (const l of d.lineas) {
      objeto(l); idValido(l.presentacion_id);
      if (usados.has(l.presentacion_id)) fallo('No repitas presentaciones en el cálculo.');
      usados.add(l.presentacion_id);
      if (!Number.isSafeInteger(l.cantidad) || l.cantidad <= 0 || l.cantidad > 1e12) fallo('Cantidad de productos inválida.');
      const r = recetas.obtener(l.presentacion_id);
      if (r.estado_configuracion !== 'configurada') errores.push(`${r.producto}: composición pendiente o inválida`);
      errores.push(...r.errores);
      const n = sumar(categorias.get(r.categoria_id) || 0, l.cantidad);
      if (n > 1e12) fallo('Cantidad agregada fuera de rango.');
      categorias.set(r.categoria_id, n);
      for (const i of r.ingredientes) {
        const cantidad_base = i.cantidad_base === null ? null : calcular(() => multiplicar(i.cantidad_base, l.cantidad));
        preparacion.push({ ...i, presentacion_id: l.presentacion_id, revision_id: r.revision_id,
          cantidad_productos: l.cantidad, cantidad_base, origen: 'preparacion',
          costo: cantidad_base === null || i.costo_unitario === null ? null : calcular(() => multiplicar(cantidad_base, i.costo_unitario, false)) });
      }
    }
    const servicio = [...categorias].flatMap(([id, n]) => resolver(id, n));
    servicio.forEach((r) => errores.push(...r.errores.map((e) => `${r.articulo}: ${e}`)));
    const mapa = new Map();
    for (const i of [...preparacion, ...servicio.map((r) => ({ ...r, origen: 'servicio' }))]) {
      const origen = i.origen;
      if (!mapa.has(i.insumo_id)) mapa.set(i.insumo_id, { insumo_id: i.insumo_id, articulo: i.articulo,
        unidad_base: i.unidad_base, unidad_base_id: i.unidad_base_id, preparacion: 0, servicio: 0,
        costo_unitario: i.costo_unitario, stock_actual: db.prepare('SELECT stock_actual FROM insumos WHERE id=?').get(i.insumo_id).stock_actual });
      const g = mapa.get(i.insumo_id);
      g[origen] = i.cantidad_base === null || g[origen] === null ? null : sumar(g[origen], i.cantidad_base);
    }
    const consumos = [...mapa.values()].map((g) => {
      const solapamiento = g.preparacion > 0 && g.servicio > 0;
      if (solapamiento) errores.push(`${g.articulo}: presente en preparación y servicio; revisar la asignación, sin deduplicación automática`);
      const cantidad_base = solapamiento || g.preparacion === null || g.servicio === null ? null : sumar(g.preparacion, g.servicio);
      if (cantidad_base > 1e12) fallo('Consumo agregado fuera de rango.');
      return { ...g, solapamiento, cantidad_base, costo: cantidad_base === null || g.costo_unitario === null ? null : multiplicar(cantidad_base, g.costo_unitario, false) };
    });
    const costo_comercial = errores.length || consumos.some((g) => g.costo === null) ? null : consumos.reduce((t, g) => sumar(t, g.costo, false), 0);
    return { preparacion, complementos: servicio, consumos, errores: [...new Set(errores)], costo_comercial,
      disponible: errores.length || consumos.some((g) => g.cantidad_base === null) ? null : consumos.every((g) => g.stock_actual >= g.cantidad_base),
      solo_prevision: true };
  }
  return { obtener, listar, guardar, cambiarEstado, catalogos, articulos, resolver, preliminar };
}
module.exports = { crearServicioComplementos };
