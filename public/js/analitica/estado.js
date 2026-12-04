import { periodos } from './configuracion.js?v=qente-011-012-a';
const dia = 86400000;
const iso = (d) => d.toISOString().slice(0, 10);
function fechaLima() { return new Date(new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) + 'T00:00:00Z'); }
export function rango(periodo) {
  const hoy = fechaLima(), y = hoy.getUTCFullYear(), m = hoy.getUTCMonth();
  const inicio = { hoy, ayer: new Date(+hoy - dia), semana: new Date(+hoy - ((hoy.getUTCDay() + 6) % 7) * dia),
    mes: new Date(Date.UTC(y, m, 1)), mes_anterior: new Date(Date.UTC(y, m - 1, 1)), ano: new Date(Date.UTC(y, 0, 1)) }[periodo] || hoy;
  const fin = periodo === 'ayer' ? inicio : periodo === 'mes_anterior' ? new Date(Date.UTC(y, m, 0)) : hoy;
  return { desde: iso(inicio), hasta: iso(fin) };
}
export function compararRango(desde, hasta) {
  const a = Date.parse(`${desde}T00:00:00Z`), b = Date.parse(`${hasta}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a > b || iso(new Date(a)) !== desde || iso(new Date(b)) !== hasta) throw new Error('Indica un rango de fechas válido.');
  const dias = Math.round((b - a) / dia) + 1;
  return { desde: iso(new Date(a - dias * dia)), hasta: iso(new Date(a - dia)) };
}
export function crearEstado(modo) {
  return { modo, seccion: modo === 'dashboard' ? 'dashboard' : 'resumen', periodo: 'mes', ...rango('mes'), comparar: false,
    grupo: 'dia', filtros: {}, vistas: {}, tipos: {}, ordenes: {}, pagina: 1, version: 0, datos: null };
}
export function filtroActual(s) { return s.filtros[s.seccion] ||= { q: '', estado: '' }; }
export function aplicarContexto(s, c = {}) {
  if (periodos.some(([id]) => id === c.periodo)) s.periodo = c.periodo;
  if (c.desde && c.hasta) { compararRango(c.desde, c.hasta); s.desde = c.desde; s.hasta = c.hasta; }
  else if (c.periodo && c.periodo !== 'personalizado') Object.assign(s, rango(c.periodo));
}
