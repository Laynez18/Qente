import { crearAnalitica } from './analitica/controlador.js?v=qente-ui-final-01';
import { crearDashboard } from './analitica/dashboard.js?v=qente-ui-dashboard-01';
let reportes, dashboard;
export function cargarReportes(contexto) {
  reportes ||= crearAnalitica(document.getElementById('modulo-reportes'), 'reportes');
  reportes.abrir(contexto);
}
export function cargarDashboard() {
  dashboard ||= crearDashboard(document.getElementById('dashboard-analitico'));
  dashboard.abrir();
}
document.getElementById('admin-salir')?.addEventListener('click', () => { reportes?.limpiar(); dashboard?.limpiar(); });
