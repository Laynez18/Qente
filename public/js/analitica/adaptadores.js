// 011-B/C + 012-B: el backend compartido es la única autoridad analítica.
import { apiReportes } from '../api.js?v=qente-012-b';
const parametros=(s)=>({...s.filtros[s.seccion],desde:s.desde,hasta:s.hasta,grupo:s.grupo,comparar:String(s.comparar)});
export const consultarReporte=(s,signal)=>apiReportes.consultar(s.seccion,parametros(s),signal);
export const consultarDashboard=(signal,s)=>apiReportes.consultar('dashboard',parametros(s),signal);
export const filtrosEstado={
  compras:[['pendiente','Pendientes (incluye parciales)'],['parcial','Parcialmente recibidas'],['recibida','Recibidas'],['cancelada','Canceladas']],
  inventario:[['en_stock','Stock suficiente'],['stock_bajo','Stock bajo'],['sin_stock','Agotados']],
  proveedores:[['activos','Activos'],['inactivos','Inactivos']],
};
