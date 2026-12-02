'use strict';

function fallo(error, campos = {}, status = 400) {
  throw Object.assign(new Error(error), { status, campos });
}
function idValido(id) {
  if (!Number.isSafeInteger(id) || id < 1) fallo('Identificador inválido.');
  return id;
}
function entero(valor, defecto, maximo = Number.MAX_SAFE_INTEGER) {
  if (valor === undefined) return defecto;
  if (typeof valor !== 'string' || !/^[1-9]\d*$/.test(valor) || !Number.isSafeInteger(Number(valor)) || Number(valor) > maximo) {
    fallo('Parámetro numérico inválido.');
  }
  return Number(valor);
}
function objeto(datos) {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) fallo('Se requiere un objeto JSON.');
}
function responder(operacion, status = 200) {
  return (req, res, next) => {
    try {
      res.status(status).json(operacion(req));
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message, campos: error.campos });
      if (error.code?.startsWith('ERR_SQLITE') && /UNIQUE constraint|No se permite|No se puede|categoría.*activa|presentación|presentaciones|precio comercial/i.test(error.message)) {
        return res.status(409).json({ error: /UNIQUE constraint/i.test(error.message) ? 'Ya existe un registro con ese nombre en este ámbito.' : error.message });
      }
      next(error);
    }
  };
}
module.exports = { fallo, idValido, entero, objeto, responder };
