import { crearAnalitica } from './analitica/controlador.js?v=qente-ui-final-01';
let reportes, dashboard;
export function cargarReportes(contexto) {
  reportes ||= crearAnalitica(document.getElementById('modulo-reportes'), 'reportes');
  reportes.abrir(contexto);
}
export function cargarDashboard(contexto) {
  dashboard ||= crearAnalitica(document.getElementById('dashboard-analitico'), 'dashboard');
  dashboard.abrir(contexto);
}
document.getElementById('admin-salir')?.addEventListener('click', () => { reportes?.limpiar(); dashboard?.limpiar(); });
