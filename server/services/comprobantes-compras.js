'use strict';
const { createHash } = require('node:crypto');
const { inflateSync } = require('node:zlib');
const { fallo, idValido, objeto } = require('./catalogo-util');
const { transaccion } = require('./movimientos');
const MAX_BYTES = 5 * 1024 * 1024;
function crc32(b) {
  let n = 0xffffffff;
  for (const v of b) { n ^= v; for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0); }
  return (n ^ 0xffffffff) >>> 0;
}
function validarArchivo(nombre, mime, b) {
  if (typeof nombre !== 'string' || nombre.length > 150 || !nombre.trim() || /[\\/\x00-\x1f\x7f<>:"|?*]/.test(nombre) ||
    nombre.includes('..') || /[. ]$/.test(nombre)) fallo('Nombre de comprobante inválido.');
  if (!Buffer.isBuffer(b) || !b.length || b.length > MAX_BYTES) fallo('El archivo debe ocupar entre 1 byte y 5 MiB.', {}, 413);
  const ext = nombre.split('.').at(-1).toLowerCase();
  const valido = () => fallo('Contenido, formato o extensión de comprobante inválidos.');
  if (b.length < 12) valido();
  if (mime === 'image/png' && ext === 'png') {
    if (!b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) valido();
    let pos = 8, cabecera = false, fin = false; const datos = [];
    while (pos + 12 <= b.length) {
      const len = b.readUInt32BE(pos), tipo = b.toString('ascii', pos + 4, pos + 8);
      if (pos + 12 + len > b.length || len > MAX_BYTES || crc32(b.subarray(pos + 4, pos + 8 + len)) !== b.readUInt32BE(pos + 8 + len)) valido();
      if (!cabecera) {
        if (tipo !== 'IHDR' || len !== 13 || !b.readUInt32BE(pos + 8) || !b.readUInt32BE(pos + 12) ||
          b.readUInt32BE(pos + 8) * b.readUInt32BE(pos + 12) > 20000000) valido();
        cabecera = true;
      }
      if (tipo === 'IDAT') datos.push(b.subarray(pos + 8, pos + 8 + len));
      pos += len + 12;
      if (tipo === 'IEND') { if (len !== 0 || pos !== b.length) valido(); fin = true; break; }
    }
    if (!fin || !datos.length) valido();
    try { inflateSync(Buffer.concat(datos), { maxOutputLength: 100 * 1024 * 1024 }); } catch { valido(); }
  } else if (mime === 'image/jpeg' && ['jpg', 'jpeg'].includes(ext)) {
    if (b.readUInt16BE(0) !== 0xffd8 || b.readUInt16BE(b.length - 2) !== 0xffd9) valido();
    let pos = 2, dimensiones = false, escaneo = false;
    while (pos < b.length - 2) {
      if (b[pos++] !== 255) valido();
      while (b[pos] === 255) pos++;
      const marker = b[pos++];
      if (marker === 0xda) { escaneo = true; break; }
      if (pos + 2 > b.length) valido();
      const len = b.readUInt16BE(pos);
      if (len < 2 || pos + len > b.length) valido();
      if ([0xc0, 0xc1, 0xc2].includes(marker)) {
        if (len < 8 || !b.readUInt16BE(pos + 3) || !b.readUInt16BE(pos + 5) ||
          b.readUInt16BE(pos + 3) * b.readUInt16BE(pos + 5) > 20000000) valido();
        dimensiones = true;
      }
      pos += len;
    }
    if (!dimensiones || !escaneo) valido();
  } else if (mime === 'application/pdf' && ext === 'pdf') {
    const t = b.toString('latin1');
    if (!/^%PDF-1\.[0-7]/.test(t) && !/^%PDF-2\.0/.test(t)) valido();
    const final = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(t);
    if (!final || Number(final[1]) >= b.length || !/\/Root\s+\d+\s+\d+\s+R\b/.test(t)) valido();
    const indice = t.slice(Number(final[1]));
    if (!/^xref\s/.test(indice) && !/^\d+\s+\d+\s+obj\s*<<[\s\S]{0,2048}\/Type\s*\/XRef\b/.test(indice)) valido();
    // Defensa adicional, no antivirus. PDF siempre se sirve como descarga/sandbox.
    if (/\/(?:JavaScript|JS|Launch|EmbeddedFile|OpenAction|AA|RichMedia|Encrypt)\b/i.test(t)) valido();
  } else valido();
  return { nombre, mime, contenido: b, sha256: createHash('sha256').update(b).digest('hex') };
}
function crearServicioComprobantes(db) {
  function compra(id) { idValido(id); if (!db.prepare('SELECT 1 FROM compras WHERE id=?').get(id)) fallo('Compra no encontrada.', {}, 404); }
  function referencia(id, d, r) {
    objeto(d); compra(id);
    if (!r?.usuario) fallo('Responsable no identificado.', {}, 403);
    if (typeof d.referencia !== 'string' || d.referencia.length > 150) fallo('Referencia inválida.');
    // Versionado separado del contenido comercial, sin UPDATE de compras cerradas.
    db.prepare(`INSERT INTO compra_comprobantes(compra_id,referencia,actualizado_por) VALUES (?,?,?)
      ON CONFLICT(compra_id) DO UPDATE SET referencia=excluded.referencia,actualizado_por=excluded.actualizado_por,
      actualizado_en=strftime('%Y-%m-%dT%H:%M:%fZ','now')`).run(id, d.referencia.trim(), r.usuario);
    return { referencia: d.referencia.trim() };
  }
  function adjuntar(id, nombre, mime, contenido, r) {
    if (!r?.usuario) fallo('Responsable no identificado.', {}, 403);
    compra(id);
    const a = validarArchivo(nombre, mime, contenido);
    return transaccion(db, () => {
      const previo = db.prepare('SELECT id FROM compra_adjuntos WHERE compra_id=? AND sha256=?').get(id, a.sha256);
      if (previo) return previo; // respuesta perdida: no duplica el archivo
      const cuota = db.prepare('SELECT count(*) n,coalesce(sum(length(contenido)),0) bytes FROM compra_adjuntos WHERE compra_id=?').get(id);
      if (cuota.n >= 10 || cuota.bytes + contenido.length > 30 * 1024 * 1024) fallo('Máximo 10 adjuntos y 30 MiB por compra.', {}, 413);
      return { id: Number(db.prepare('INSERT INTO compra_adjuntos(compra_id,nombre,mime,contenido,sha256,usuario) VALUES (?,?,?,?,?,?)')
        .run(id, a.nombre, a.mime, a.contenido, a.sha256, r.usuario).lastInsertRowid) };
    });
  }
  function archivo(compraId, id) {
    compra(compraId); idValido(id);
    const a = db.prepare('SELECT * FROM compra_adjuntos WHERE compra_id=? AND id=?').get(compraId, id);
    if (!a) fallo('Comprobante no encontrado.', {}, 404);
    return a;
  }
  return { referencia, adjuntar, archivo };
}
module.exports = { crearServicioComprobantes, validarArchivo, MAX_BYTES };
