// Solo presentación. Nunca usar estas cadenas como valores de edición o cálculo.
const crear = (decimales) => new Intl.NumberFormat('es-PE', {
  style: 'currency', currency: 'PEN', minimumFractionDigits: 2, maximumFractionDigits: decimales,
});
const unitario = crear(4), importe = crear(2);
function mostrar(valor, formato, minimo) {
  if (!Number.isFinite(valor)) return 'Desconocido';
  // No presentar un costo positivo real como costo cero por redondeo visual.
  if (valor > 0 && valor < minimo / 2) return `< ${formato.format(minimo)}`;
  if (valor < 0 && valor > -minimo / 2) return `> ${formato.format(-minimo)}`;
  return formato.format(Object.is(valor, -0) ? 0 : valor);
}
export const formatoCosto = (valor) => mostrar(valor, unitario, 0.0001);
export const formatoImporte = (valor) => mostrar(valor, importe, 0.01);
