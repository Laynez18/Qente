'use strict';

const MAX_CENTIMOS = 100000000000;
function precioCentimos(valor) {
  const texto = typeof valor === 'number' || typeof valor === 'string' ? String(valor) : '';
  if (!/^\d+(?:\.\d{1,2})?$/.test(texto)) {
    throw Object.assign(new Error('El precio debe ser no negativo y tener como máximo dos decimales.'), { status: 400 });
  }
  const [entero, decimales = ''] = texto.split('.');
  const centimos = Number(entero) * 100 + Number(decimales.padEnd(2, '0'));
  if (!Number.isSafeInteger(centimos) || centimos > MAX_CENTIMOS) {
    throw Object.assign(new Error('Precio fuera de rango (máximo S/ 1 000 000 000).'), { status: 400 });
  }
  return centimos;
}
function unidadConteo(nombre, abreviatura) {
  const normalizar = (valor) => String(valor).trim().toLocaleLowerCase('es');
  return Number(['unidad', 'unidades'].includes(normalizar(nombre)) ||
    ['ud', 'u', 'und', 'unid'].includes(normalizar(abreviatura)));
}
module.exports = { precioCentimos, MAX_CENTIMOS, unidadConteo };
