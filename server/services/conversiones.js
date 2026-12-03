'use strict';

// Aritmética decimal antes de persistir en REAL; sin redondear cantidades/costos.
function decimal(valor) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) throw new Error('Número no finito.');
  const [mantisa, exponente = '0'] = String(valor).split('e');
  const [entero, fraccion = ''] = mantisa.split('.');
  return { n: BigInt(entero + fraccion), e: Number(exponente) - fraccion.length };
}
function numero(n, e, estricto = true) {
  const resultado = Number(`${n}e${e}`);
  if (!Number.isFinite(resultado)) throw new Error('Resultado fuera de rango.');
  const vuelta = decimal(resultado);
  const minimo = Math.min(e, vuelta.e);
  if (estricto && n * 10n ** BigInt(e - minimo) !== vuelta.n * 10n ** BigInt(vuelta.e - minimo)) {
    throw new Error('La operación perdería precisión; utiliza cantidades de menor precisión.');
  }
  return resultado;
}
function sumar(a, b, estricto = true) {
  const x = decimal(a), y = decimal(b), e = Math.min(x.e, y.e);
  return numero(x.n * 10n ** BigInt(x.e - e) + y.n * 10n ** BigInt(y.e - e), e, estricto);
}
function multiplicar(a, b, estricto = true) {
  const x = decimal(a), y = decimal(b);
  return numero(x.n * y.n, x.e + y.e, estricto);
}
const UNIDADES = {
  kg: { dimension: 'masa', exponente: 3 },
  g: { dimension: 'masa', exponente: 0 },
  l: { dimension: 'volumen', exponente: 3 },
  ml: { dimension: 'volumen', exponente: 0 },
  ud: { dimension: 'cantidad', exponente: 0 },
};
function factor(origen, destino) {
  if (origen.id === destino.id) return 0;
  const a = UNIDADES[origen.abreviatura], b = UNIDADES[destino.abreviatura];
  if (!a || !b || a.dimension !== b.dimension) throw new Error('Unidades incompatibles: no existe una equivalencia definida.');
  return a.exponente - b.exponente;
}
function convertir(cantidad, origen, destino) {
  const desplazamiento = factor(origen, destino);
  const d = decimal(cantidad);
  return numero(d.n, d.e + desplazamiento);
}
module.exports = { UNIDADES, convertir, sumar, multiplicar };
