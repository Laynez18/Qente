'use strict';
const { fallo, objeto, idValido, entero } = require('./catalogo-util');
const { nombreNormalizado, claveCategoria } = require('../migrations/catalogo');
const { convertir } = require('./conversiones');
const { precioCentimos, unidadConteo } = require('./importes');
const { transaccion } = require('./movimientos');

const MODALIDADES = ['presencial', 'domicilio', 'en_linea'];
const TEXTOS = { nombre: 150, nombre_comercial: 200, documento_numero: 50, direccion: 500,
  referencia: 500, maps_url: 2048, horario: 300, contacto: 150, telefono: 50, whatsapp: 50,
  correo: 254, plazo_entrega: 300, condiciones_entrega: 2000, web_url: 2048,
  catalogo_url: 2048, medio_contacto: 300, observaciones: 4000 };
function texto(valor, max, campo, obligatorio = false) {
  if (typeof valor !== 'string' || valor.length > max || (obligatorio && !valor.trim())) fallo(`Revisa ${campo} (máximo ${max} caracteres).`, { [campo]: 'Valor inválido.' });
  return valor.trim();
}
function url(valor, campo) {
  if (!valor) return '';
  try {
    const u = new URL(valor);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) throw new Error();
    if (campo === 'maps_url' && !(u.hostname === 'maps.app.goo.gl' || u.hostname === 'goo.gl' ||
      /(^|\.)google\.(com|com\.pe|es)$/.test(u.hostname))) throw new Error();
  } catch { fallo(`Enlace inválido en ${campo}. Usa HTTP/HTTPS sin credenciales${campo === 'maps_url' ? ' de Google Maps' : ''}.`, { [campo]: 'Enlace no permitido.' }); }
  return valor;
}
function comprobarVersion(actual, datos) {
  objeto(datos);
  if (datos.version !== actual.version) fallo('El registro cambió. Vuelve a abrirlo antes de guardar.', {}, 409);
}
function confirmarDescarte(actual, datos, campos) {
  const borrados = campos.filter((k) => actual?.[k] !== null && actual?.[k] !== undefined && actual[k] !== '' &&
    (datos[k] === null || datos[k] === ''));
  if (borrados.length && datos.confirmar_descarte !== true) fallo(`Confirma el borrado de los datos de: ${borrados.join(', ')}.`, { confirmar_descarte: 'Se requiere confirmación expresa.' }, 409);
}
function crearServicioProveedores(db) {
  const BASE_OFERTA = `SELECT o.*,p.nombre AS proveedor,p.estado AS proveedor_estado,
    i.nombre AS articulo,i.estado AS articulo_estado,i.unidad_medida_id AS unidad_base_id,
    i.categoria_id,c.nombre AS categoria,u.nombre AS unidad_ingresada_nombre,u.abreviatura AS unidad_ingresada,
    b.nombre AS unidad_base_nombre,b.abreviatura AS unidad_base,
    p.presencial,p.domicilio,p.en_linea,p.direccion,p.horario,p.plazo_entrega,p.web_url,p.catalogo_url,p.medio_contacto
    FROM ofertas_proveedor o JOIN proveedores p ON p.id=o.proveedor_id
    JOIN insumos i ON i.id=o.insumo_id JOIN categorias_insumo c ON c.id=i.categoria_id
    JOIN unidades_medida u ON u.id=o.unidad_medida_id JOIN unidades_medida b ON b.id=i.unidad_medida_id`;
  function salidaProveedor(p) {
    return { ...p, codigo: `PRV-${String(p.id).padStart(6, '0')}`,
      modalidades: MODALIDADES.filter((k) => p[k] === 1) };
  }
  function obtener(id) {
    idValido(id);
    const p = db.prepare(`SELECT p.*,(SELECT COUNT(DISTINCT insumo_id) FROM ofertas_proveedor WHERE proveedor_id=p.id) AS articulos_asociados
      FROM proveedores p WHERE p.id=?`).get(id);
    if (!p) fallo('Proveedor no encontrado.', {}, 404);
    return salidaProveedor(p);
  }
  function paginar(base, condiciones, params, query, transformar) {
    const where = condiciones.length ? ` WHERE ${condiciones.join(' AND ')}` : '';
    const total = db.prepare(`SELECT COUNT(*) n FROM (${base}${where})`).get(...params).n;
    const paginas = Math.max(1, Math.ceil(total / 10)), pagina = Math.min(entero(query.pagina, 1), paginas);
    const datos = db.prepare(`${base}${where} ORDER BY id DESC LIMIT 10 OFFSET ?`).all(...params, (pagina - 1) * 10).map(transformar);
    return { datos, total, pagina, paginas, limite: 10 };
  }
  function filtroEstado(query, columna, condiciones, params) {
    if (query.estado === undefined || query.estado === 'todos') return;
    if (!['activos', 'inactivos'].includes(query.estado)) fallo('Estado inválido.');
    condiciones.push(`${columna}=?`); params.push(query.estado === 'activos' ? 1 : 0);
  }
  function buscar(valor) { return texto(valor, 150, 'búsqueda'); }
  function listar(query) {
    const condiciones = [], params = [];
    filtroEstado(query, 'p.estado', condiciones, params);
    if (query.modalidad !== undefined && query.modalidad !== '') {
      if (!MODALIDADES.includes(query.modalidad)) fallo('Modalidad inválida.');
      condiciones.push(`p.${query.modalidad}=1`); // Lista cerrada, no SQL del cliente.
    }
    if (query.q !== undefined) {
      condiciones.push(`(instr(clave_categoria(p.nombre),clave_categoria(?))>0 OR
        instr(clave_categoria(p.nombre_comercial),clave_categoria(?))>0 OR instr(clave_categoria(p.documento_numero),clave_categoria(?))>0)`);
      const q = buscar(query.q); params.push(q, q, q);
    }
    return paginar(`SELECT p.*,(SELECT COUNT(DISTINCT insumo_id) FROM ofertas_proveedor WHERE proveedor_id=p.id) AS articulos_asociados FROM proveedores p`,
      condiciones, params, query, salidaProveedor);
  }
  function resumen() {
    return db.prepare(`SELECT COUNT(*) AS total,COALESCE(SUM(estado=1),0) AS activos,
      COALESCE(SUM(estado=0),0) AS inactivos,
      (SELECT COUNT(DISTINCT o.insumo_id) FROM ofertas_proveedor o JOIN proveedores p ON p.id=o.proveedor_id
       WHERE o.estado=1 AND p.estado=1) AS articulos_vinculados FROM proveedores`).get();
  }
  function validarProveedor(datos, actual) {
    objeto(datos);
    const d = { ...(actual || {}), ...datos };
    const salida = {};
    for (const [k, max] of Object.entries(TEXTOS)) salida[k] = texto(d[k] ?? '', max, k, k === 'nombre');
    salida.nombre = nombreNormalizado(salida.nombre);
    salida.documento_tipo = d.documento_tipo ?? '';
    if (!['', 'RUC', 'DNI', 'CE', 'OTRO'].includes(salida.documento_tipo)) fallo('Tipo de documento inválido.');
    if (!Array.isArray(d.modalidades) || !d.modalidades.length || new Set(d.modalidades).size !== d.modalidades.length ||
        d.modalidades.some((m) => !MODALIDADES.includes(m))) fallo('Selecciona al menos una modalidad válida.', { modalidades: 'Obligatorio.' });
    for (const m of MODALIDADES) salida[m] = Number(d.modalidades.includes(m));
    for (const campo of ['maps_url', 'web_url', 'catalogo_url']) salida[campo] = url(salida[campo], campo);
    if (salida.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(salida.correo)) fallo('Correo electrónico inválido.', { correo: 'Revisa el correo.' });
    if (salida.whatsapp && (!/^\+?[\d\s()-]{3,50}$/.test(salida.whatsapp) ||
      salida.whatsapp.replace(/\D/g, '').length < 3)) fallo('WhatsApp debe ser un número, con código de país si corresponde.');
    if (salida.documento_numero && db.prepare(`SELECT id FROM proveedores WHERE documento_tipo=? AND clave_categoria(documento_numero)=? AND id<>?`)
      .get(salida.documento_tipo, claveCategoria(salida.documento_numero), actual?.id ?? 0)) fallo('Ese documento ya está registrado, incluso si el proveedor está inactivo.', {}, 409);
    confirmarDescarte(actual, { ...salida, confirmar_descarte: datos.confirmar_descarte }, [...Object.keys(TEXTOS).filter((k) => k !== 'nombre'), 'documento_tipo']);
    return salida;
  }
  function guardarProveedor(id, datos) {
    return transaccion(db, () => {
      const actual = id === null ? null : obtener(id);
      if (actual) comprobarVersion(actual, datos);
      const d = validarProveedor(datos, actual), campos = [...Object.keys(TEXTOS), 'documento_tipo', ...MODALIDADES];
      if (actual) {
        db.prepare(`UPDATE proveedores SET ${campos.map((k) => `${k}=?`).join(',')},
          version=version+1,actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`)
          .run(...campos.map((k) => d[k]), id);
      } else {
        id = Number(db.prepare(`INSERT INTO proveedores(${campos.join(',')}) VALUES (${campos.map(() => '?').join(',')})`)
          .run(...campos.map((k) => d[k])).lastInsertRowid);
      }
      return obtener(id);
    });
  }
  function estadoProveedor(id, datos) {
    objeto(datos);
    if (![0, 1].includes(datos.estado)) fallo('Estado inválido.');
    return transaccion(db, () => {
      const p = obtener(id); comprobarVersion(p, datos);
      db.prepare("UPDATE proveedores SET estado=?,version=version+1,actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(datos.estado, id);
      return obtener(id);
    });
  }
  function equivalencia(d) {
    const errores = [];
    let cantidad_base = null, precio_por_base = null;
    try {
      cantidad_base = convertir(d.cantidad,
        { id: d.unidad_medida_id, abreviatura: d.unidad_ingresada },
        { id: d.unidad_base_id, abreviatura: d.unidad_base });
      if (!(cantidad_base > 0)) throw new Error('Equivalencia no positiva.');
      if ((unidadConteo(d.unidad_ingresada_nombre, d.unidad_ingresada) && !Number.isSafeInteger(d.cantidad)) ||
          (unidadConteo(d.unidad_base_nombre, d.unidad_base) && !Number.isSafeInteger(cantidad_base))) throw new Error('Las cantidades de conteo deben ser enteras.');
      if (d.precio_centimos !== null) {
        precio_por_base = (d.precio_centimos / 100) / cantidad_base;
        if (!Number.isFinite(precio_por_base)) throw new Error('Equivalente referencial fuera de rango.');
      }
    } catch (e) { errores.push(e.message); }
    return { cantidad_base, precio_por_base, errores };
  }
  function salidaOferta(o) {
    const e = equivalencia(o), motivos = [...e.errores];
    if (!o.estado) motivos.push('Oferta inactiva');
    if (!o.proveedor_estado) motivos.push('Proveedor inactivo');
    if (!o.articulo_estado) motivos.push('Artículo inactivo');
    return { ...o, ...e, disponible: motivos.length === 0, motivos_no_disponible: motivos };
  }
  function obtenerOferta(id) {
    idValido(id);
    const o = db.prepare(`${BASE_OFERTA} WHERE o.id=?`).get(id);
    if (!o) fallo('Oferta no encontrada.', {}, 404);
    return { ...salidaOferta(o), unidades: articulo(o.insumo_id).unidades };
  }
  function listarOfertas(query, soloDisponibles = false) {
    const condiciones = [], params = [];
    filtroEstado(query, 'o.estado', condiciones, params);
    for (const [campo, columna] of [['proveedor_id', 'o.proveedor_id'], ['insumo_id', 'o.insumo_id'], ['categoria_id', 'i.categoria_id']]) {
      if (query[campo] !== undefined) { condiciones.push(`${columna}=?`); params.push(entero(query[campo])); }
    }
    for (const [campo, columna] of [['q_proveedor', 'p.nombre'], ['q_articulo', 'i.nombre']]) {
      if (query[campo] !== undefined) { condiciones.push(`instr(clave_categoria(${columna}),clave_categoria(?))>0`); params.push(buscar(query[campo])); }
    }
    if (soloDisponibles) condiciones.push('o.estado=1 AND p.estado=1 AND i.estado=1');
    const lista = paginar(BASE_OFERTA, condiciones, params, query, salidaOferta);
    // Conversiones incompatibles heredadas nunca se ofrecerán a futuras Compras.
    if (soloDisponibles && lista.datos.some((o) => !o.disponible)) fallo('Hay ofertas con conversión inválida; revisar el catálogo.', {}, 409);
    return lista;
  }
  function unidadesCompatibles(i) {
    return db.prepare('SELECT * FROM unidades_medida ORDER BY id').all().filter((u) => {
      try { convertir(1, u, { id: i.unidad_medida_id, abreviatura: i.unidad_base }); return true; } catch { return false; }
    }).map((u) => ({ ...u, es_conteo: unidadConteo(u.nombre, u.abreviatura) }));
  }
  function articulo(id) {
    idValido(id);
    const i = db.prepare(`SELECT i.id,i.nombre,i.estado,i.categoria_id,i.unidad_medida_id,
      u.nombre AS unidad_base_nombre,u.abreviatura AS unidad_base FROM insumos i
      JOIN unidades_medida u ON u.id=i.unidad_medida_id WHERE i.id=?`).get(id);
    if (!i) fallo('Artículo no encontrado.', {}, 404);
    return { ...i, unidades: unidadesCompatibles(i) };
  }
  function articulos(query) {
    return paginar(`SELECT i.id,i.nombre FROM insumos i`, ['i.estado=1', 'instr(clave_categoria(i.nombre),clave_categoria(?))>0'],
      [buscar(query.q ?? '')], query, (i) => articulo(i.id));
  }
  function validarOferta(datos, actual = null, vistaPrevia = false) {
    objeto(datos);
    const d = { ...(actual || {}), ...datos };
    idValido(d.proveedor_id); idValido(d.insumo_id); idValido(d.unidad_medida_id);
    if (actual && (d.proveedor_id !== actual.proveedor_id || d.insumo_id !== actual.insumo_id)) fallo('No se puede trasladar una oferta a otro proveedor/artículo. Registra otra y desactiva la anterior.');
    const p = obtener(d.proveedor_id), i = articulo(d.insumo_id);
    if (!actual && (!p.estado || !i.estado)) fallo('Las nuevas ofertas requieren proveedor y artículo activos.');
    const u = db.prepare('SELECT * FROM unidades_medida WHERE id=?').get(d.unidad_medida_id);
    if (!u) fallo('Unidad inexistente.');
    const presentacion = nombreNormalizado(texto(d.presentacion, 150, 'presentacion', true));
    if (typeof d.cantidad !== 'number' || !Number.isFinite(d.cantidad) || d.cantidad <= 0 || d.cantidad > 1e12) fallo('Cantidad positiva y finita hasta 10^12.');
    const precio = datos.precio_referencial === undefined && actual ? actual.precio_centimos :
      d.precio_referencial === null || d.precio_referencial === '' || d.precio_referencial === undefined ? null : precioCentimos(d.precio_referencial);
    const observaciones = texto(d.observaciones ?? '', 2000, 'observaciones');
    const dias = d.entrega_estimada_dias ?? null;
    if (dias !== null && (typeof dias !== 'number' || !Number.isFinite(dias) || dias < 0 || dias > 1e12)) fallo('El tiempo estimado debe ser un número de días no negativo, o quedar vacío.');
    const e = equivalencia({ cantidad: d.cantidad, unidad_medida_id: u.id, unidad_ingresada: u.abreviatura,
      unidad_ingresada_nombre: u.nombre, unidad_base_id: i.unidad_medida_id,
      unidad_base: i.unidad_base, unidad_base_nombre: i.unidad_base_nombre, precio_centimos: precio });
    if (e.errores.length) fallo(e.errores.join('. '));
    if (db.prepare(`SELECT id FROM ofertas_proveedor WHERE proveedor_id=? AND insumo_id=? AND clave_categoria(presentacion)=? AND id<>?`)
      .get(p.id, i.id, claveCategoria(presentacion), actual?.id ?? 0)) fallo('Ya existe esa presentación para este artículo/proveedor, incluso si está inactiva.', {}, 409);
    if (!vistaPrevia) confirmarDescarte(actual, { precio_centimos: precio, observaciones, confirmar_descarte: datos.confirmar_descarte }, ['precio_centimos', 'observaciones']);
    return { proveedor_id: p.id, insumo_id: i.id, presentacion, cantidad: d.cantidad, unidad_medida_id: u.id,
      precio_centimos: precio, observaciones, entrega_estimada_dias: dias, ...e, unidad_base: i.unidad_base };
  }
  function guardarOferta(id, datos) {
    return transaccion(db, () => {
      const actual = id === null ? null : obtenerOferta(id);
      if (actual) comprobarVersion(actual, datos);
      const d = validarOferta(datos, actual);
      if (actual) {
        db.prepare(`UPDATE ofertas_proveedor SET presentacion=?,cantidad=?,unidad_medida_id=?,precio_centimos=?,
          precio_actualizado_en=CASE WHEN precio_centimos IS NOT ? THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE precio_actualizado_en END,
          observaciones=?,entrega_estimada_dias=?,version=version+1,actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`)
          .run(d.presentacion, d.cantidad, d.unidad_medida_id, d.precio_centimos, d.precio_centimos, d.observaciones, d.entrega_estimada_dias, id);
      } else {
        id = Number(db.prepare(`INSERT INTO ofertas_proveedor(proveedor_id,insumo_id,presentacion,cantidad,unidad_medida_id,
          precio_centimos,precio_actualizado_en,observaciones,entrega_estimada_dias) VALUES (?,?,?,?,?,?,CASE WHEN ? IS NULL THEN NULL ELSE strftime('%Y-%m-%dT%H:%M:%fZ','now') END,?,?)`)
          .run(d.proveedor_id, d.insumo_id, d.presentacion, d.cantidad, d.unidad_medida_id, d.precio_centimos, d.precio_centimos, d.observaciones, d.entrega_estimada_dias).lastInsertRowid);
      }
      return obtenerOferta(id);
    });
  }
  function estadoOferta(id, datos) {
    objeto(datos);
    if (![0, 1].includes(datos.estado)) fallo('Estado inválido.');
    return transaccion(db, () => {
      const o = obtenerOferta(id); comprobarVersion(o, datos);
      if (datos.estado && (!o.proveedor_estado || !o.articulo_estado || o.errores.length)) fallo('Reactiva primero el proveedor/artículo y revisa la conversión.');
      db.prepare("UPDATE ofertas_proveedor SET estado=?,version=version+1,actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(datos.estado, id);
      return obtenerOferta(id);
    });
  }
  function catalogos() {
    return { modalidades: MODALIDADES, categorias: db.prepare('SELECT id,nombre FROM categorias_insumo ORDER BY nombre').all() };
  }
  function compararOfertas(q) {
    const articuloId = entero(q.insumo_id);
    if (!articuloId) fallo('Selecciona primero un artículo para comparar sus ofertas.');
    const modalidad = q.modalidad || '';
    if (modalidad && !MODALIDADES.includes(modalidad)) fallo('Modalidad inválida.');
    const min = q.precio_min ? precioCentimos(q.precio_min) : null, max = q.precio_max ? precioCentimos(q.precio_max) : null;
    if (min !== null && max !== null && min > max) fallo('El rango de precios no es válido.');
    const orden = q.orden || 'equivalente';
    if (!['equivalente', 'precio', 'tiempo', 'proveedor'].includes(orden)) fallo('Ordenamiento inválido.');
    let filas = db.prepare(`${BASE_OFERTA} WHERE o.insumo_id=? AND o.estado=1 AND p.estado=1 AND i.estado=1`).all(articuloId).map(salidaOferta);
    const buscarProveedor = claveCategoria(buscar(q.q_proveedor || ''));
    filas = filas.filter((o) => o.disponible && (!modalidad || o[modalidad]) &&
      (!buscarProveedor || claveCategoria(o.proveedor).includes(buscarProveedor)) &&
      (min === null || o.precio_centimos !== null && o.precio_centimos >= min) &&
      (max === null || o.precio_centimos !== null && o.precio_centimos <= max));
    const valor = (o) => orden === 'equivalente' ? o.precio_por_base : orden === 'precio' ? o.precio_centimos :
      orden === 'tiempo' ? (!modalidad || modalidad === 'domicilio') && o.domicilio ? o.entrega_estimada_dias : null : o.proveedor;
    filas.sort((a, b) => {
      const x = valor(a), y = valor(b);
      if (x === null || y === null) return x === y ? a.id - b.id : x === null ? 1 : -1;
      return (typeof x === 'string' ? x.localeCompare(y, 'es') : x - y) || a.id - b.id;
    });
    const total = filas.length, paginas = Math.max(1, Math.ceil(total / 5)), pagina = Math.min(entero(q.pagina, 1), paginas);
    return { datos: filas.slice((pagina - 1) * 5, pagina * 5), total, paginas, pagina, limite: 5 };
  }
  return { obtener, listar, resumen, catalogos, guardarProveedor, estadoProveedor, obtenerOferta, listarOfertas,
    guardarOferta, estadoOferta, calcularOferta: (d) => {
      objeto(d);
      return validarOferta(d, d.oferta_id === undefined ? null : obtenerOferta(d.oferta_id), true);
    }, articulos,
    ofertasDisponibles: (q) => q.comparar === '1' ? compararOfertas(q) : listarOfertas(q, true) };
}
module.exports = { crearServicioProveedores };
