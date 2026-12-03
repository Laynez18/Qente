'use strict';
// Fracciones decimales exactas. No convertir productos/sumas monetarias a Number
// antes de la división final. Solo el costo final se aproxima al REAL autorizado.
function fraccion(valor) {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0) throw new Error('Valor de costo o cantidad inválido.');
  const [m, exp = '0'] = String(valor).split('e'), [a, b = ''] = m.split('.');
  const e = Number(exp) - b.length, n = BigInt(a + b);
  return e >= 0 ? [n * 10n ** BigInt(e), 1n] : [n, 10n ** BigInt(-e)];
}
function suma([a, b], [c, d]) { return [a * d + c * b, b * d]; }
function producto([a, b], [c, d]) { return [a * c, b * d]; }
function dividirFinal([a, b], [c, d]) {
  const n = a * d, den = b * c;
  if (den <= 0n) throw new Error('Cantidad de recepción inválida.');
  if (n === 0n) return 0;
  // Longitud suficiente para la conversión final a binary64, incluso subnormales.
  // No fija decimales de negocio ni redondea a céntimos.
  const escala = 10n ** 700n;
  const texto = (n * escala / den).toString().padStart(701, '0');
  const resultado = Number(`${texto.slice(0, -700)}.${texto.slice(-700)}`);
  if (!Number.isFinite(resultado) || resultado < 0 || resultado > 1e12 || resultado === 0) throw new Error('Costo resultante fuera de rango o no representable.');
  return resultado;
}
function costoAdquisicion(centimos, cantidad) { return dividirFinal([BigInt(centimos), 100n], fraccion(cantidad)); }
function promedio(stock, costo, centimos, cantidad) {
  if (stock > 0 && costo === null) throw new Error('Existencias positivas con costo desconocido.');
  const anterior = stock === 0 ? [0n, 1n] : producto(fraccion(stock), fraccion(costo));
  return dividirFinal(suma(anterior, [BigInt(centimos), 100n]), suma(fraccion(stock), fraccion(cantidad)));
}
module.exports = { costoAdquisicion, promedio };
