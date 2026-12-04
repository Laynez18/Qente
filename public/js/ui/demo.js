// Composición visual para los dos módulos demostrativos; sin servicios ni persistencia.
import { escapar, toast } from '../util.js?v=qente-ui-final-01';
export const e = (v) => escapar(String(v ?? '')).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const boton = (texto, accion, clase = '', extra = '') => `<button type="button" class="q-btn ${clase}" data-demo="${accion}" ${extra}>${texto}</button>`;
export const campo = (id, nombre, label, valor = '', extra = '', tipo = 'text') => `<label class="q-campo" for="${id}"><span class="q-etiqueta">${label}</span><input class="q-control" id="${id}" name="${nombre}" type="${tipo}" value="${e(valor)}" ${extra}></label>`;
export const activo = (v) => `<span class="q-estado q-tono--${v ? 'exito' : 'neutral'}">${v ? '✓ Activo' : '— Inactivo'}</span>`;
export const tabla = (titulos, filas, label) => `<div class="q-tabla-contenedor" role="region" aria-label="${e(label)}" tabindex="0"><table class="q-tabla"><thead><tr>${titulos.map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table></div>`;
export const marcaDemo = '<span class="q-estado q-tono--info">◈ Demostración · solo en memoria</span>';
export const notificar = (texto) => toast(`${texto} · cambio demostrativo, sin persistencia.`, 'info');
export const normalizar = (v) => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-PE').trim();
