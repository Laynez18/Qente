'use strict';

const { fallo, idValido, entero, objeto } = require('./catalogo-util');
const { convertir, sumar, multiplicar } = require('./conversiones');
const { unidadConteo } = require('./importes');
const { transaccion } = require('./movimientos');
const TABLAS = { preparado: 'recetas_presentacion', directo: 'vinculaciones_directas' };

// Inyección de conexión: reutilizable sin abrir la base operativa al importarlo.
function crearServicioRecetas(db) {
  const base = `SELECT pp.*,p.nombre AS producto,p.tipo,p.estado AS producto_estado,
    p.categoria_id,c.nombre AS categoria,c.estado AS categoria_estado
    FROM presentaciones_producto pp JOIN productos p ON p.id=pp.producto_id
    JOIN categorias_producto c ON c.id=p.categoria_id`;
  function presentacion(id) {
    idValido(id);
    const p = db.prepare(`${base} WHERE pp.id=?`).get(id);
    if (!p) fallo('Presentación no encontrada.', {}, 404);
    return p;
  }
  function revision(p) {
    if (!TABLAS[p.tipo]) return null;
    return db.prepare(`SELECT * FROM ${TABLAS[p.tipo]} WHERE presentacion_id=?
      ORDER BY estado DESC,id DESC LIMIT 1`).get(p.id) ?? null;
  }
  function detalles(p, r) {
    if (!r) return [];
    return p.tipo === 'directo' ? [{ insumo_id: r.insumo_id, cantidad: r.cantidad, unidad_medida_id: r.unidad_medida_id }] :
      db.prepare('SELECT insumo_id,cantidad,unidad_medida_id FROM ingredientes_receta WHERE receta_id=? ORDER BY id').all(r.id);
  }
  function unidadesCompatibles(id, abreviatura) {
    return db.prepare('SELECT * FROM unidades_medida ORDER BY id').all().filter((u) => {
      try { convertir(1, u, { id, abreviatura }); return true; } catch { return false; }
    }).map((u) => ({ ...u, es_conteo: unidadConteo(u.nombre, u.abreviatura) }));
  }
  function evaluarIngredientes(ingredientes, estricto = true) {
    if (!Array.isArray(ingredientes) || !ingredientes.length || ingredientes.length > 100) {
      fallo('Se requieren entre 1 y 100 ingredientes.');
    }
    const usados = new Set();
    return ingredientes.map((d) => {
      objeto(d); idValido(d.insumo_id); idValido(d.unidad_medida_id);
      if (usados.has(d.insumo_id)) fallo('No repitas un artículo en la misma receta.');
      usados.add(d.insumo_id);
      if (typeof d.cantidad !== 'number' || !Number.isFinite(d.cantidad) || d.cantidad <= 0 || d.cantidad > 1e12) fallo('Las cantidades deben ser positivas y no superar 10^12.');
      const i = db.prepare(`SELECT i.*,u.nombre AS unidad_base_nombre,u.abreviatura AS unidad_base
        FROM insumos i JOIN unidades_medida u ON u.id=i.unidad_medida_id WHERE i.id=?`).get(d.insumo_id);
      const u = db.prepare('SELECT * FROM unidades_medida WHERE id=?').get(d.unidad_medida_id);
      if (!i || !u) fallo('Artículo o unidad inexistente.');
      const errores = [];
      if (!i.estado) errores.push('Artículo inactivo');
      let cantidad_base = null, costo = null;
      try {
        if (unidadConteo(u.nombre, u.abreviatura) && !Number.isSafeInteger(d.cantidad)) throw new Error('La cantidad en unidades de conteo debe ser entera.');
        cantidad_base = convertir(d.cantidad, u, { id: i.unidad_medida_id, abreviatura: i.unidad_base });
        if (unidadConteo(i.unidad_base_nombre, i.unidad_base) && !Number.isSafeInteger(cantidad_base)) throw new Error('El consumo en unidades de conteo debe ser entero.');
        if (!(cantidad_base > 0) || cantidad_base > 1e12) throw new Error('Equivalencia fuera del rango permitido.');
        // Compatible con costo promedio periódico REAL; conversión física estricta.
        costo = i.costo_unitario === null ? null : multiplicar(cantidad_base, i.costo_unitario, false);
      } catch (e) { errores.push(e.message); }
      if (estricto && errores.length) fallo(`${i.nombre}: ${errores.join('. ')}`);
      return { insumo_id: i.id, articulo: i.nombre, articulo_estado: i.estado, cantidad: d.cantidad,
        unidad_medida_id: u.id, unidad_ingresada: u.abreviatura, cantidad_base,
        unidad_base_id: i.unidad_medida_id, unidad_base: i.unidad_base,
        costo_unitario: i.costo_unitario, costo, errores };
    });
  }
  function calcular(p, r, ingredientes) {
    const errores = [];
    if (!p.estado) errores.push('Presentación inactiva');
    if (!p.producto_estado) errores.push('Producto inactivo');
    if (!p.categoria_estado) errores.push('Categoría comercial inactiva');
    for (const i of ingredientes) errores.push(...i.errores.map((e) => `${i.articulo}: ${e}`));
    let costo_total = null;
    if (ingredientes.length && ingredientes.every((i) => i.costo !== null)) {
      try { costo_total = ingredientes.reduce((total, i) => sumar(total, i.costo, false), 0); }
      catch (e) { errores.push(e.message); }
    }
    const precio = p.precio_centimos / 100;
    let diferencia = null;
    try { diferencia = costo_total === null ? null : sumar(precio, -costo_total, false); }
    catch (e) { errores.push(e.message); }
    const estado_configuracion = !r ? 'pendiente' : !r.estado ? 'inactiva' : errores.length ? 'invalida' : 'configurada';
    return { presentacion_id: p.id, presentacion: p.nombre, presentacion_estado: p.estado,
      producto_id: p.producto_id, producto: p.producto, producto_estado: p.producto_estado,
      tipo: p.tipo, categoria_id: p.categoria_id, categoria: p.categoria,
      revision_id: r?.id ?? null, estado: r?.estado ?? null, estado_configuracion,
      errores, ingredientes: ingredientes.map((i) => ({ ...i,
        unidades_compatibles: unidadesCompatibles(i.unidad_base_id, i.unidad_base) })), cantidad_ingredientes: ingredientes.length,
      costo_total, costo_estado: costo_total === null ? 'incompleto' : 'completo',
      precio_centimos: p.precio_centimos, diferencia_bruta: diferencia,
      margen_bruto_porcentaje: diferencia === null || precio === 0 ? null : diferencia / precio * 100 };
  }
  function obtener(id) {
    const p = presentacion(id), r = revision(p);
    return calcular(p, r, r ? evaluarIngredientes(detalles(p, r), false) : []);
  }
  function validarPresentacion(p) {
    if (!TABLAS[p.tipo]) fallo('Clasifica primero el producto como preparado o venta directa.');
    if (!p.estado) fallo('Reactiva la presentación antes de configurar o reactivar su composición.');
  }
  function borrador(id, datos) {
    objeto(datos);
    const p = presentacion(id);
    validarPresentacion(p);
    if (p.tipo === 'directo' && (!Array.isArray(datos.ingredientes) || datos.ingredientes.length !== 1)) fallo('Una presentación directa requiere exactamente un artículo.');
    const ingredientes = evaluarIngredientes(datos.ingredientes);
    return calcular(p, { estado: 1 }, ingredientes);
  }
  function guardar(id, datos, usuario) {
    objeto(datos);
    return transaccion(db, () => {
      const p = presentacion(id);
      validarPresentacion(p);
      const actual = revision(p);
      if (datos.revision_id !== (actual?.id ?? null)) fallo('La configuración cambió. Vuelve a abrirla antes de guardar.', {}, 409);
      const evaluado = borrador(id, datos);
      if (evaluado.errores.some((e) => !['Producto inactivo', 'Categoría comercial inactiva'].includes(e))) fallo(evaluado.errores.join('. '));
      if (typeof usuario !== 'string' || !usuario) fallo('Responsable no identificado.', {}, 403);
      const tabla = TABLAS[p.tipo];
      // Nueva revisión: nunca borrar ni sobrescribir ingredientes consolidados.
      db.prepare(`UPDATE ${tabla} SET estado=0,actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE presentacion_id=? AND estado=1`).run(id);
      let resultado;
      if (p.tipo === 'preparado') {
        resultado = db.prepare('INSERT INTO recetas_presentacion(presentacion_id,anterior_id,usuario) VALUES (?,?,?)').run(id, actual?.id ?? null, usuario);
        const insertar = db.prepare('INSERT INTO ingredientes_receta(receta_id,insumo_id,cantidad,unidad_medida_id) VALUES (?,?,?,?)');
        for (const i of evaluado.ingredientes) insertar.run(Number(resultado.lastInsertRowid), i.insumo_id, i.cantidad, i.unidad_medida_id);
      } else {
        const i = evaluado.ingredientes[0];
        resultado = db.prepare(`INSERT INTO vinculaciones_directas
          (presentacion_id,anterior_id,insumo_id,cantidad,unidad_medida_id,usuario) VALUES (?,?,?,?,?,?)`)
          .run(id, actual?.id ?? null, i.insumo_id, i.cantidad, i.unidad_medida_id, usuario);
      }
      return obtener(id);
    });
  }
  function cambiarEstado(id, datos) {
    objeto(datos);
    if (![0, 1].includes(datos.estado)) fallo('Estado inválido.');
    return transaccion(db, () => {
      const p = presentacion(id), r = revision(p);
      if (!r || datos.revision_id !== r.id) fallo('La configuración cambió o no existe. Actualiza la vista.', {}, 409);
      if (datos.estado === 1) {
        validarPresentacion(p);
        const evaluado = calcular(p, { ...r, estado: 1 }, evaluarIngredientes(detalles(p, r)));
        if (evaluado.errores.length) fallo(evaluado.errores.join('. '));
      }
      db.prepare(`UPDATE ${TABLAS[p.tipo]} SET estado=?,actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`).run(datos.estado, r.id);
      return obtener(id);
    });
  }
  function catalogos() {
    return {
      productos: db.prepare('SELECT id,nombre,estado FROM productos ORDER BY nombre COLLATE NOCASE,id').all(),
      categorias: db.prepare('SELECT id,nombre FROM categorias_producto ORDER BY nombre COLLATE NOCASE,id').all(),
      presentaciones: db.prepare(`${base} ORDER BY pp.producto_id,pp.id`).all(),
    };
  }
  function listar(query) {
    // Ambas modalidades usan el mismo editor; no se crean recetas para directos.
    const condiciones = ['pp.estado=1'], params = [];
    if (query.q !== undefined) {
      if (typeof query.q !== 'string' || query.q.length > 150) fallo('Búsqueda inválida.');
      condiciones.push("(instr(clave_categoria(p.nombre),clave_categoria(?))>0 OR instr(clave_categoria(pp.nombre),clave_categoria(?))>0)");
      params.push(query.q.trim(), query.q.trim());
    }
    for (const [campo, columna] of [['producto_id', 'p.id'], ['categoria_id', 'p.categoria_id']]) {
      if (query[campo] !== undefined) { condiciones.push(`${columna}=?`); params.push(entero(query[campo])); }
    }
    if (query.estado !== undefined && !['pendiente', 'configurada', 'inactiva', 'invalida'].includes(query.estado)) fallo('Estado de configuración inválido.');
    // Estado/costo dependen de Inventario vigente; filtrar ANTES de paginar.
    let datos = db.prepare(`${base} WHERE ${condiciones.join(' AND ')}
      ORDER BY p.nombre COLLATE NOCASE,p.id,pp.id`).all(...params).map((p) => obtener(p.id));
    if (query.estado) datos = datos.filter((p) => p.estado_configuracion === query.estado);
    const total = datos.length, paginas = Math.max(1, Math.ceil(total / 10));
    const pagina = Math.min(entero(query.pagina, 1), paginas);
    return { datos: datos.slice((pagina - 1) * 10, pagina * 10), total, pagina, paginas, limite: 10 };
  }
  function resumen() {
    return db.prepare(`SELECT
      (SELECT COUNT(*) FROM productos WHERE tipo='preparado' AND estado=1) AS productos_preparados,
      (SELECT COUNT(*) FROM recetas_presentacion r JOIN presentaciones_producto pp ON pp.id=r.presentacion_id
        JOIN productos p ON p.id=pp.producto_id WHERE r.estado=1 AND pp.estado=1 AND p.estado=1 AND p.tipo='preparado') AS recetas_configuradas,
      (SELECT COUNT(*) FROM presentaciones_producto pp JOIN productos p ON p.id=pp.producto_id
        WHERE p.tipo='preparado' AND p.estado=1 AND pp.estado=1 AND NOT EXISTS
        (SELECT 1 FROM recetas_presentacion r WHERE r.presentacion_id=pp.id AND r.estado=1)) AS sin_receta,
      (SELECT COUNT(*) FROM vinculaciones_directas v JOIN presentaciones_producto pp ON pp.id=v.presentacion_id
        JOIN productos p ON p.id=pp.producto_id WHERE v.estado=1 AND pp.estado=1 AND p.estado=1 AND p.tipo='directo') AS vinculaciones_directas`).get();
  }
  function articulos(query) {
    if (typeof (query.q ?? '') !== 'string' || (query.q ?? '').length > 150) fallo('Búsqueda inválida.');
    const pagina = entero(query.pagina, 1);
    const datos = db.prepare(`SELECT i.id,i.nombre,i.unidad_medida_id,u.abreviatura AS unidad_base,
      i.costo_unitario FROM insumos i JOIN unidades_medida u ON u.id=i.unidad_medida_id
      WHERE i.estado=1 AND instr(clave_categoria(i.nombre),clave_categoria(?))>0
      ORDER BY i.nombre COLLATE NOCASE,i.id LIMIT 11 OFFSET ?`).all((query.q ?? '').trim(), (pagina - 1) * 10);
    return { datos: datos.slice(0, 10).map((i) => ({ ...i, unidades: unidadesCompatibles(i.unidad_medida_id, i.unidad_base) })),
    pagina, siguiente: datos.length > 10 };
  }
  function copiar(destinoId, origenId) {
    const destino = presentacion(destinoId), origen = presentacion(origenId);
    validarPresentacion(destino);
    if (destino.tipo !== 'preparado' || origen.tipo !== 'preparado' || destino.producto_id !== origen.producto_id || destino.id === origen.id) fallo('Solo se puede copiar desde otra presentación del mismo producto preparado.');
    const r = revision(origen);
    if (!r) fallo('La presentación de origen no tiene composición.');
    // Solo devuelve un borrador independiente; no escribe ni modifica el origen.
    return borrador(destinoId, { ingredientes: detalles(origen, r) });
  }
  function historial(id) {
    const p = presentacion(id);
    return Object.entries(TABLAS).flatMap(([tipo, tabla]) =>
      db.prepare(`SELECT * FROM ${tabla} WHERE presentacion_id=? ORDER BY id DESC`).all(id)
        .map((r) => ({ ...r, tipo, ingredientes: detalles({ ...p, tipo }, r) })));
  }
  // Contrato interno para Ventas FUTURAS. Sin comprobar stock ni generar movimientos.
  function obtenerConsumoPresentacion(id) {
    const resultado = obtener(id);
    if (resultado.estado_configuracion !== 'configurada') fallo('Presentación pendiente, inactiva o con composición inválida.', {}, 409);
    return resultado;
  }
  return { obtener, borrador, guardar, cambiarEstado, catalogos, listar, resumen, articulos, copiar, historial, obtenerConsumoPresentacion };
}
module.exports = { crearServicioRecetas };
