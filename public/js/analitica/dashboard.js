// QENTE-UI-DASHBOARD. Composición ejecutiva con paneles independientes.
// Sólo presentación: la autoridad de datos sigue siendo el servicio analítico.
import { apiReportes } from '../api.js?v=qente-009-fix-02';
import { formatoCosto, formatoImporte } from '../costos-formato.js?v=qente-ui-costos-01';
import { escapar } from '../util.js?v=qente-ui-final-01';
import { iniciarCarga, crearEstado } from '../ui/feedback.js?v=qente-ui-final-01';

const DIA = 86400000;
const RANGOS = [['7d', '7 días', 7], ['30d', '30 días', 30], ['90d', '90 días', 90], ['365d', '12 meses', 365]];
const GRUPOS = [['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes'], ['trimestre', 'Trimestre'], ['ano', 'Año']];
const PALETA = ['#6f4e37', '#3f6f8f', '#4f8a63', '#b07d2b', '#8a5a7a', '#9a4d3f'];
const META = {
  operacion: { titulo: 'Pulso operativo', sub: 'Caja, inventario y pedidos en su estado actual.', kicker: 'Ahora' },
  economia: { titulo: 'Ventas, costos y ganancia', sub: 'Serie histórica de resultados reconocidos.', kicker: 'Resultado', grupos: true, reporte: 'rentabilidad' },
  producto: { titulo: 'Precio, costo y rentabilidad', sub: 'Evolución histórica del producto y sus presentaciones.', kicker: 'Producto', grupos: true, reporte: 'rentabilidad' },
  ranking: { titulo: 'Ranking comercial', sub: 'Orden dinámico según la métrica elegida.', kicker: 'Ranking', reporte: 'rentabilidad' },
  demanda: { titulo: 'Demanda por día y horario', sub: 'Intensidad de ventas finalizadas en el período.', kicker: 'Demanda', reporte: 'ventas' },
  pagos: { titulo: 'Métodos de pago', sub: 'Cobros efectivos y devoluciones del período.', kicker: 'Cobros', reporte: 'caja' },
  categorias: { titulo: 'Composición por categorías', sub: 'Participación de cada familia comercial.', kicker: 'Mezcla', reporte: 'ventas' },
  abastecimiento: { titulo: 'Compras y costos', sub: 'Adquisiciones y costo real por unidad base.', kicker: 'Abastecimiento', grupos: true, reporte: 'compras' },
  alertas: { titulo: 'Alertas operativas', sub: 'Situaciones reales que requieren atención.', kicker: 'Atención' },
};
const SECCIONES = [
  ['operacion', 'dash-panel--ancho'],
  ['economia', 'dash-panel--ocho'],
  ['alertas', 'dash-panel--cuatro'],
  ['producto', 'dash-panel--siete'],
  ['ranking', 'dash-panel--cinco'],
  ['demanda', 'dash-panel--siete'],
  ['pagos', 'dash-panel--cinco'],
  ['categorias', 'dash-panel--cinco'],
  ['abastecimiento', 'dash-panel--siete'],
];
const e = (v) => escapar(String(v ?? '')).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const numero = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });

function hoyLima() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function rangoDias(dias) {
  const hasta = hoyLima();
  const desde = new Date(Date.parse(`${hasta}T00:00:00Z`) - (dias - 1) * DIA).toISOString().slice(0, 10);
  return { desde, hasta };
}
function fmt(valor, tipo = 'numero') {
  if (valor === null || valor === undefined || !Number.isFinite(Number(valor))) return '—';
  if (tipo === 'moneda') return formatoImporte(Number(valor));
  if (tipo === 'costo') return formatoCosto(Number(valor));
  if (tipo === 'porcentaje') return `${numero.format(Number(valor))} %`;
  if (tipo === 'texto') return String(valor);
  return numero.format(Number(valor));
}
function compacto(valor) {
  if (!Number.isFinite(Number(valor))) return '—';
  const n = Number(valor);
  if (Math.abs(n) >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return numero.format(n);
}
function fechaEtiqueta(grupo) {
  const s = String(grupo ?? '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return new Date(`${s}T12:00:00Z`).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', timeZone: 'UTC' });
  }
  if (/^\d{4}-\d{2}$/.test(s)) return new Date(`${s}-01T12:00:00Z`).toLocaleDateString('es-PE', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  if (/^\d{4}-T\d$/.test(s)) return s.replace('-', ' ');
  return s;
}
function navegar(detalle) {
  document.dispatchEvent(new CustomEvent('qente:analitica-navegar', { detail: detalle }));
}
function vacio(mensaje = 'Sin movimientos en este rango') {
  return `<div class="dash-vacio" role="status"><svg viewBox="0 0 480 140" aria-hidden="true"><path d="M20 20V120H460M20 50H460M20 85H460"/><path class="dash-vacio__linea" d="M30 105 90 78 150 92 210 56 270 70 330 38 390 52 450 30"/></svg><strong>${e(mensaje)}</strong><span>Prueba otro rango o granularidad. No se simulan valores.</span></div>`;
}

function cifras(items, datos) {
  return `<div class="dash-cifras">${items.map((item) => {
    const variacion = datos?.comparacion?.variaciones?.[item.clave];
    return `<div class="dash-cifra"><span>${e(item.etiqueta)}</span><strong>${e(fmt(item.valor, item.tipo))}</strong>${Number.isFinite(variacion) ? `<small class="${variacion >= 0 ? 'dash-sube' : 'dash-baja'}" title="Variación frente al período anterior">${variacion >= 0 ? '↑' : '↓'} ${numero.format(Math.abs(variacion))} %</small>` : ''}</div>`;
  }).join('')}</div>`;
}
function leyenda(series, estado, panel) {
  if (!series.length) return '';
  return `<div class="dash-leyenda" role="group" aria-label="Series del gráfico">${series.map((s) => {
    const activa = estado.visibles?.[s.key] !== false;
    return `<button type="button" class="dash-leyenda__item ${activa ? '' : 'apagado'}" style="--serie:${s.color}" data-accion="serie" data-panel="${panel}" data-serie="${s.key}" aria-pressed="${activa}"><i aria-hidden="true"></i><span>${e(s.label)}</span>${s.total !== undefined ? `<b>${e(fmt(s.total, s.tipo))}</b>` : ''}</button>`;
  }).join('')}</div>`;
}
function segmentado(opciones, actual, accion, panel, etiqueta) {
  return `<div class="dash-segmentado" role="group" aria-label="${e(etiqueta)}">${opciones.map(([valor, texto]) => `<button type="button" class="${String(actual) === String(valor) ? 'activo' : ''}" data-accion="${accion}" data-panel="${panel}" data-valor="${e(valor)}" aria-pressed="${String(actual) === String(valor)}">${e(texto)}</button>`).join('')}</div>`;
}
function pie(panel, estado, datos) {
  const meta = META[panel];
  return `<footer class="dash-pie">${segmentado(RANGOS, estado.rango, 'rango', panel, 'Rango temporal')}${meta.grupos ? segmentado(GRUPOS, estado.grupo, 'grupo', panel, 'Granularidad temporal') : ''}<span class="dash-pie__rango">${e(datos.filtros.desde)} — ${e(datos.filtros.hasta)}</span></footer>`;
}
function botonComparar(panel, estado) {
  return `<button type="button" class="dash-chip ${estado.comparar ? 'activo' : ''}" data-accion="comparar" data-panel="${panel}" aria-pressed="${estado.comparar}" title="Superpone el período anterior equivalente">Comparar</button>`;
}
function enlaceReporte(seccion, etiqueta = 'Ver reporte') {
  return `<button type="button" class="dash-enlace" data-accion="reporte" data-seccion="${e(seccion)}">${e(etiqueta)} ↗</button>`;
}
function selector(panel, control, etiqueta, opciones, valor) {
  return `<label class="dash-select"><span>${e(etiqueta)}</span><select data-control="${control}" data-panel="${panel}">${opciones.map(([v, t]) => `<option value="${e(v)}" ${String(v) === String(valor) ? 'selected' : ''}>${e(t)}</option>`).join('')}</select></label>`;
}

function grafico(filas, series, opciones = {}) {
  const { visibles = {}, comparacion = [], alto = 250, vacioTexto, notaComparacion = false } = opciones;
  const activas = series.filter((s) => visibles[s.key] !== false);
  if (!filas.length || !activas.length) return vacio(vacioTexto);
  const hayValores = activas.some((s) => filas.some((r) => Number.isFinite(r[s.key])));
  if (!hayValores) return vacio(vacioTexto);
  const ancho = 760, ml = 54, mr = activas.some((s) => s.eje === 'der') ? 56 : 16, mt = 18, mb = 34;
  const utilX = ancho - ml - mr, utilY = alto - mt - mb, n = filas.length;
  const rango = (eje) => {
    const valores = [];
    for (const s of activas.filter((x) => (x.eje || 'izq') === eje)) {
      for (const r of filas) if (Number.isFinite(r[s.key])) valores.push(r[s.key]);
      for (const r of comparacion) if (r && Number.isFinite(r[s.key])) valores.push(r[s.key]);
    }
    const max = Math.max(1, ...valores), min = Math.min(0, ...valores);
    return { max, min };
  };
  const escala = { izq: rango('izq'), der: rango('der') };
  const x = (i) => ml + ((i + 0.5) / n) * utilX;
  const y = (v, eje = 'izq') => {
    const { max, min } = escala[eje] || escala.izq;
    return mt + ((max - v) / (max - min || 1)) * utilY;
  };
  const barras = activas.filter((s) => s.forma === 'barra');
  const anchoBarra = Math.min((utilX / Math.max(n, 1)) * 0.62, 46);
  const marcas = activas.map((s) => {
    const eje = s.eje || 'izq';
    if (s.forma === 'barra') {
      const indice = barras.indexOf(s), offset = barras.length > 1 ? (indice - (barras.length - 1) / 2) * anchoBarra * 1.12 : 0;
      return filas.map((r, i) => {
        if (!Number.isFinite(r[s.key])) return '';
        const base = y(0, eje), altoBarra = Math.abs(base - y(r[s.key], eje));
        const tip = `${fechaEtiqueta(r.grupo)} · ${s.label}: ${fmt(r[s.key], s.tipo)}`;
        return `<rect class="dash-barra" x="${x(i) - anchoBarra / 2 + offset}" y="${Math.min(base, y(r[s.key], eje))}" width="${anchoBarra}" height="${Math.max(2, altoBarra)}" rx="2" style="--serie:${s.color}" tabindex="0" data-tip="${e(tip)}"><title>${e(tip)}</title></rect>`;
      }).join('');
    }
    const puntos = filas.map((r, i) => Number.isFinite(r[s.key]) ? `${x(i)},${y(r[s.key], eje)}` : null);
    const trazo = puntos.filter(Boolean).join(' L ');
    const area = s.forma === 'area' && puntos.filter(Boolean).length > 1
      ? `<path class="dash-area" style="--serie:${s.color}" d="M${x(0)} ${y(0, eje)} L${trazo} L${x(n - 1)} ${y(0, eje)} Z"/>` : '';
    const linea = trazo ? `<path class="dash-linea" style="--serie:${s.color}" d="M${trazo}"/>` : '';
    const nodos = filas.map((r, i) => Number.isFinite(r[s.key]) ? `<circle class="dash-punto" cx="${x(i)}" cy="${y(r[s.key], eje)}" r="3.2" style="--serie:${s.color}" tabindex="0" data-tip="${e(`${fechaEtiqueta(r.grupo)} · ${s.label}: ${fmt(r[s.key], s.tipo)}`)}"><title>${e(`${fechaEtiqueta(r.grupo)} · ${s.label}: ${fmt(r[s.key], s.tipo)}`)}</title></circle>` : '').join('');
    return area + linea + nodos;
  }).join('');
  const comparacionMarcas = notaComparacion ? activas.map((s) => {
    const eje = s.eje || 'izq';
    const puntos = comparacion.map((r, i) => r && Number.isFinite(r[s.key]) ? `${x(i)},${y(r[s.key], eje)}` : null).filter(Boolean).join(' L ');
    return puntos ? `<path class="dash-comparacion" style="--serie:${s.color}" d="M${puntos}"/>` : '';
  }).join('') : '';
  const paso = Math.max(1, Math.ceil(n / 7));
  const ejes = Array.from({ length: 5 }, (_, i) => {
    const v = escala.izq.max - (escala.izq.max - escala.izq.min) * i / 4, yy = mt + utilY * i / 4;
    return `<line class="dash-guia" x1="${ml}" x2="${ancho - mr}" y1="${yy}" y2="${yy}"/><text class="dash-eje" x="${ml - 8}" y="${yy + 3}" text-anchor="end">${e(compacto(v))}</text>${activas.some((s) => s.eje === 'der') ? `<text class="dash-eje" x="${ancho - mr + 8}" y="${yy + 3}" text-anchor="start">${e(compacto(escala.der.max - (escala.der.max - escala.der.min) * i / 4))}</text>` : ''}`;
  }).join('');
  const etiquetas = filas.map((r, i) => (i % paso === 0 || i === n - 1) ? `<text class="dash-eje" x="${x(i)}" y="${alto - 10}" text-anchor="middle">${e(fechaEtiqueta(r.grupo))}</text>` : '').join('');
  return `<svg class="dash-grafico" viewBox="0 0 ${ancho} ${alto}" role="img" aria-label="${e(opciones.titulo || 'Gráfico de evolución')}"><title>${e(opciones.titulo || 'Gráfico de evolución')}. Los valores exactos aparecen al enfocar los puntos.</title>${ejes}<line class="dash-base" x1="${ml}" x2="${ancho - mr}" y1="${y(0)}" y2="${y(0)}"/>${marcas}${comparacionMarcas}${etiquetas}</svg>${notaComparacion ? '<p class="dash-nota">Línea punteada: período anterior equivalente.</p>' : ''}`;
}

function dona(series, opciones = {}) {
  const { key = 'neto', visibles = {}, tipo = 'moneda', vacioTexto = 'Sin cobros en el período' } = opciones;
  const activas = series.filter((s) => visibles[s.grupo] !== false && Number.isFinite(s[key]) && s[key] > 0);
  const total = activas.reduce((n, s) => n + s[key], 0);
  if (!total) return vacio(vacioTexto);
  const radio = 54, circunferencia = 2 * Math.PI * radio;
  let acumulado = 0;
  const arcos = activas.map((s) => {
    const largo = s[key] / total * circunferencia, offset = -acumulado;
    acumulado += largo;
    const color = PALETA[Math.max(0, series.indexOf(s)) % PALETA.length];
    return `<circle class="dash-dona__arco" cx="70" cy="70" r="${radio}" fill="none" stroke="${color}" stroke-width="17" stroke-dasharray="${largo} ${circunferencia - largo}" stroke-dashoffset="${offset}" transform="rotate(-90 70 70)" tabindex="0" data-tip="${e(`${s.grupo}: ${fmt(s[key], tipo)} · ${(s[key] / total * 100).toFixed(1)} %`)}"><title>${e(`${s.grupo}: ${fmt(s[key], tipo)} · ${(s[key] / total * 100).toFixed(1)} %`)}</title></circle>`;
  }).join('');
  return `<div class="dash-dona"><svg viewBox="0 0 140 140" role="img" aria-label="Distribución"><circle cx="70" cy="70" r="${radio}" fill="none" stroke="var(--q-borde)" stroke-width="17"/>${arcos}<text x="70" y="67" text-anchor="middle" class="dash-dona__total">${e(fmt(total, tipo))}</text><text x="70" y="84" text-anchor="middle" class="dash-dona__pie">Total</text></svg><ul class="dash-dona__leyenda">${series.map((s, i) => `<li><button type="button" class="${visibles[s.grupo] === false ? 'apagado' : ''}" data-accion="serie" data-panel="${opciones.panel}" data-serie="${e(s.grupo)}" aria-pressed="${visibles[s.grupo] !== false}"><i style="--serie:${PALETA[i % PALETA.length]}"></i><span>${e(s.grupo)}</span><strong>${e(fmt(s[key], tipo))}</strong><small>${total ? `${(s[key] / total * 100).toFixed(1)} %` : '—'}</small></button></li>`).join('')}</ul></div>`;
}

function mapaCalor(datos, estado) {
  const metrica = estado.metrica === 'ventas' ? 'ventas' : 'unidades';
  const max = Math.max(0, ...datos.filas.flatMap((f) => f.valores.map((v) => v[metrica])));
  if (!max) return vacio('Sin demanda registrada en el período');
  const horas = Array.from({ length: 24 }, (_, h) => h);
  return `<div class="dash-calor" role="img" aria-label="Mapa de calor de demanda por día y hora"><div class="dash-calor__horas"><span></span>${horas.map((h) => h % 3 === 0 ? `<span>${String(h).padStart(2, '0')}</span>` : '<span></span>').join('')}</div>${datos.filas.map((fila) => `<div class="dash-calor__fila"><span class="dash-calor__dia">${e(datos.dias[fila.dia])}</span><div class="dash-calor__celdas">${fila.valores.map((v, h) => {
    const valor = v[metrica], intensidad = max ? valor / max : 0;
    const tip = `${datos.dias[fila.dia]} ${String(h).padStart(2, '0')}:00 · ${fmt(valor, metrica === 'ventas' ? 'moneda' : 'numero')}`;
    return `<span class="dash-calor__celda" style="--intensidad:${intensidad.toFixed(3)}" tabindex="0" data-tip="${e(tip)}"><span class="dash-sr">${e(tip)}</span></span>`;
  }).join('')}</div></div>`).join('')}<div class="dash-calor__escala"><span>Menor</span><i></i><span>Mayor</span></div></div>`;
}

function ranking(datos, estado) {
  const metrica = estado.metrica;
  const valor = (r) => metrica === 'unidades' ? r.cantidad : metrica === 'ingresos' ? r.venta : metrica === 'ganancia' ? r.ganancia : r.margen;
  const tipo = metrica === 'unidades' ? 'numero' : metrica === 'margen' ? 'porcentaje' : 'moneda';
  const max = Math.max(1, ...datos.series.map((r) => Math.abs(valor(r) || 0)));
  const anteriores = new Map((datos.comparacion?.series || []).map((r) => [r.grupo, valor(r)]));
  if (!datos.series.length) return vacio('Sin ventas para el ranking');
  return `<ol class="dash-ranking">${datos.series.map((r, i) => {
    const actual = valor(r), anterior = anteriores.get(r.grupo);
    const variacion = Number.isFinite(actual) && Number.isFinite(anterior) && anterior !== 0 ? (actual - anterior) / Math.abs(anterior) * 100 : null;
    return `<li><button type="button" class="dash-ranking__fila" data-accion="reporte" data-seccion="rentabilidad" data-tip="${e(`${r.grupo} · ${fmt(actual, tipo)} · ${numero.format(r.cantidad)} unidades · margen ${fmt(r.margen, 'porcentaje')}`)}"> <span class="dash-ranking__puesto">${i + 1}</span><span class="dash-ranking__nombre">${e(r.grupo)}</span><span class="dash-ranking__track"><i style="width:${Math.max(3, Math.abs(actual) / max * 100)}%"></i></span><strong>${e(fmt(actual, tipo))}</strong>${Number.isFinite(variacion) ? `<small class="${variacion >= 0 ? 'dash-sube' : 'dash-baja'}">${variacion >= 0 ? '↑' : '↓'} ${numero.format(Math.abs(variacion))} %</small>` : '<small></small>'}</button></li>`;
  }).join('')}</ol>`;
}

function stackCategorias(datos, visibles = {}) {
  const series = datos.series.filter((r) => visibles[r.grupo] !== false);
  const total = series.reduce((n, r) => n + r.venta, 0);
  if (!total) return vacio('Sin ventas por categoría en el período');
  return `<div class="dash-stack" role="img" aria-label="Composición de ventas por categoría">${series.map((r) => `<span style="width:${r.venta / total * 100}%;--serie:${PALETA[datos.series.indexOf(r) % PALETA.length]}" tabindex="0" data-tip="${e(`${r.grupo}: ${fmt(r.venta, 'moneda')} · ${(r.venta / total * 100).toFixed(1)} %`)}"><title>${e(`${r.grupo}: ${(r.venta / total * 100).toFixed(1)} %`)}</title></span>`).join('')}</div><ul class="dash-categorias">${datos.series.map((r) => `<li><button type="button" class="dash-categorias__item ${visibles[r.grupo] === false ? 'apagado' : ''}" data-accion="serie" data-panel="categorias" data-serie="${e(r.grupo)}" aria-pressed="${visibles[r.grupo] !== false}"><i style="--serie:${PALETA[datos.series.indexOf(r) % PALETA.length]}"></i><span>${e(r.grupo)}</span><strong>${e(fmt(r.venta, 'moneda'))}</strong><small>${visibles[r.grupo] === false ? 'oculto' : `${(r.venta / total * 100).toFixed(1)} %`}</small></button></li>`).join('')}</ul>`;
}

function pulso(datos) {
  return `<div class="dash-pulso">${datos.grupos.map((g) => `<article class="dash-pulso__grupo dash-tono--${g.tono}"><header><span>${e(g.titulo)}</span><strong>${e(g.estado)}</strong></header><div class="dash-pulso__datos">${g.datos.map((d) => `<div><span>${e(d.etiqueta)}</span><b>${e(fmt(d.valor, d.tipo))}</b></div>`).join('')}</div><button type="button" class="dash-enlace" data-accion="navegar" data-modulo="${e(g.destino.modulo)}" data-seccion="${e(g.destino.seccion || '')}" data-apartado="${e(g.destino.apartado || '')}">${e(g.accion)} ↗</button></article>`).join('')}</div>`;
}
function alertas(datos) {
  if (!datos.alertas.length) return `<div class="dash-alerta-vacia"><span aria-hidden="true">✓</span><strong>Operación sin alertas pendientes</strong><p>No se inventan incidencias: la lista se actualiza con los servicios operativos.</p></div>`;
  return `<ul class="dash-alertas">${datos.alertas.map((a) => `<li><button type="button" class="dash-alerta dash-tono--${a.tono}" data-accion="navegar" data-modulo="${e(a.destino.modulo)}" data-seccion="${e(a.destino.seccion || '')}" data-apartado="${e(a.destino.apartado || '')}"><i aria-hidden="true"></i><span><strong>${e(a.titulo)}</strong><small>${e(a.detalle)}</small></span><b>${e(a.accion)} ↗</b></button></li>`).join('')}</ul>`;
}

export function crearDashboard(host) {
  const estado = {
    economia: { rango: '90d', grupo: 'semana', comparar: false, visibles: { venta: true, costo: true, ganancia: true }, datos: null, error: null },
    producto: { rango: '90d', grupo: 'semana', comparar: false, producto: '', presentacion: '', vista: 'precio', visibles: { precio: true, costo_unitario: true, margen: true, venta: true, ganancia: true }, datos: null, error: null },
    ranking: { rango: '30d', comparar: false, metrica: 'unidades', dimension: 'producto', datos: null, error: null },
    demanda: { rango: '90d', comparar: false, metrica: 'unidades', datos: null, error: null },
    pagos: { rango: '30d', comparar: false, visibles: {}, datos: null, error: null },
    categorias: { rango: '90d', comparar: false, visibles: {}, datos: null, error: null },
    abastecimiento: { rango: '90d', grupo: 'semana', comparar: false, insumo: '', metrica: 'mixto', visibles: { importe: true, costo_base: true }, datos: null, error: null },
    operacion: { datos: null, error: null },
  };
  const controladores = new Map();
  let montado = false;

  const cuerpo = (id) => host.querySelector(`[data-cuerpo="${id}"]`);

  function cabecera(id) {
    const meta = META[id];
    return `<header class="dash-panel__cabecera"><div class="dash-panel__titulo"><span class="dash-kicker">${e(meta.kicker)}</span><h3 id="dash-titulo-${id}">${e(meta.titulo)}</h3><p>${e(meta.sub)}</p></div><div class="dash-panel__controles" data-controles="${id}"></div></header>`;
  }

  function controles(id) {
    const contenedor = host.querySelector(`[data-controles="${id}"]`);
    if (!contenedor) return;
    const p = estado[id];
    let html = '';
    if (id === 'economia') html = `${botonComparar(id, p)}${enlaceReporte('rentabilidad')}`;
    if (id === 'producto') {
      const catalogo = p.datos?.catalogo || [];
      const productos = [...new Map(catalogo.map((c) => [c.producto_id, c.producto])).entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'es-PE'));
      const producto = p.producto || p.datos?.seleccion?.producto_id || '';
      const presentaciones = catalogo.filter((c) => String(c.producto_id) === String(producto));
      const vistas = [['precio', 'Precio y costo'], ['margen', 'Margen'], ['contribucion', 'Contribución']];
      html = `${selector(id, 'producto', 'Producto', productos.length ? productos.map(([v, t]) => [v, t]) : [['', 'Cargando…']], producto)}${selector(id, 'presentacion', 'Presentación', [['', 'Todas'], ...presentaciones.map((c) => [c.presentacion_id, c.presentacion])], p.presentacion)}${selector(id, 'vista', 'Vista', vistas, p.vista)}${botonComparar(id, p)}${enlaceReporte('rentabilidad')}`;
    }
    if (id === 'ranking') {
      const metricas = [['unidades', 'Unidades'], ['ingresos', 'Ingresos'], ['ganancia', 'Ganancia'], ['margen', 'Margen']];
      const dimensiones = [['producto', 'Productos'], ['presentacion', 'Presentaciones']];
      html = `${selector(id, 'metrica', 'Métrica', metricas, p.metrica)}${selector(id, 'dimension', 'Nivel', dimensiones, p.dimension)}${botonComparar(id, p)}${enlaceReporte('rentabilidad')}`;
    }
    if (id === 'demanda') {
      html = `${selector(id, 'metrica', 'Métrica', [['unidades', 'Unidades'], ['ventas', 'Ventas']], p.metrica)}${botonComparar(id, p)}${enlaceReporte('ventas')}`;
    }
    if (id === 'pagos') html = `${botonComparar(id, p)}${enlaceReporte('caja')}`;
    if (id === 'categorias') html = `${botonComparar(id, p)}${enlaceReporte('ventas')}`;
    if (id === 'abastecimiento') {
      const catalogo = p.datos?.catalogo || [];
      const insumo = p.insumo || p.datos?.seleccion?.insumo_id || '';
      html = `${selector(id, 'insumo', 'Insumo', catalogo.length ? catalogo.map((c) => [c.id, c.nombre]) : [['', 'Cargando…']], insumo)}${selector(id, 'metrica', 'Métrica', [['mixto', 'Importe y costo'], ['importe', 'Importe'], ['costo_base', 'Costo por base'], ['cantidad_base', 'Cantidad base']], p.metrica)}${botonComparar(id, p)}${enlaceReporte('compras')}`;
    }
    contenedor.innerHTML = html;
  }

  function parametros(id) {
    const p = estado[id];
    const rango = rangoDias(RANGOS.find((r) => r[0] === p.rango)?.[2] || 90);
    const q = { ...rango, grupo: p.grupo || 'dia', comparar: String(!!p.comparar) };
    if (id === 'producto') {
      if (p.producto) q.producto_id = p.producto;
      if (p.presentacion) q.presentacion_id = p.presentacion;
    }
    if (id === 'ranking') { q.metrica = p.metrica; q.dimension = p.dimension; }
    if (id === 'demanda') q.metrica = p.metrica;
    if (id === 'abastecimiento') {
      if (p.insumo) q.insumo_id = p.insumo;
      q.metrica = p.metrica === 'mixto' ? 'importe' : p.metrica;
    }
    return q;
  }

  async function cargar(id) {
    const objetivo = cuerpo(id);
    if (!objetivo) return;
    controladores.get(id)?.abort();
    const ctrl = new AbortController();
    controladores.set(id, ctrl);
    const fin = iniciarCarga(objetivo, { tipo: id === 'operacion' ? 'contenido' : 'contenido', mensaje: `Cargando ${META[id].titulo}` });
    const finAlertas = id === 'operacion' ? iniciarCarga(cuerpo('alertas'), { tipo: 'contenido', mensaje: 'Cargando alertas' }) : null;
    try {
      const datos = await apiReportes.dashboard(id, parametros(id), ctrl.signal);
      if (ctrl.signal.aborted) return;
      estado[id].datos = datos;
      estado[id].error = null;
      if (id === 'producto' && !estado.producto.producto) estado.producto.producto = datos.seleccion?.producto_id ?? '';
      if (id === 'abastecimiento' && !estado.abastecimiento.insumo) estado.abastecimiento.insumo = datos.seleccion?.insumo_id ?? '';
      fin(); finAlertas?.();
      renderPanel(id);
    } catch (error) {
      if (ctrl.signal.aborted) return;
      estado[id].error = error;
      fin(); finAlertas?.();
      renderPanel(id);
    }
  }

  function cargarTodo() {
    ['operacion', 'economia', 'producto', 'ranking', 'demanda', 'pagos', 'categorias', 'abastecimiento'].forEach((id) => cargar(id));
  }

  function cuerpoEconomia(p) {
    const d = p.datos;
    const series = [
      { key: 'venta', label: 'Ventas', tipo: 'moneda', color: PALETA[0], forma: 'area' },
      { key: 'costo', label: 'Costo histórico', tipo: 'moneda', color: PALETA[3], forma: 'linea' },
      { key: 'ganancia', label: 'Ganancia bruta', tipo: 'moneda', color: PALETA[2], forma: 'linea' },
    ];
    return `${cifras([{ etiqueta: 'Ventas', valor: d.metricas.venta, tipo: 'moneda', clave: 'venta' }, { etiqueta: 'Costo histórico', valor: d.metricas.costo, tipo: 'moneda', clave: 'costo' }, { etiqueta: 'Ganancia bruta', valor: d.metricas.ganancia, tipo: 'moneda', clave: 'ganancia' }, { etiqueta: 'Margen bruto', valor: d.metricas.margen, tipo: 'porcentaje', clave: 'margen' }], d)}${grafico(d.series, series, { visibles: p.visibles, comparacion: d.comparacion?.series || [], notaComparacion: p.comparar, titulo: 'Ventas, costos y ganancia bruta', vacioTexto: 'Sin ventas reconocidas en el período' })}
      ${leyenda(series.map((s) => ({ ...s, total: d.metricas[s.key === 'venta' ? 'venta' : s.key] })), p, 'economia')}${pie('economia', p, d)}`;
  }

  function cuerpoProducto(p) {
    const d = p.datos;
    const series = p.vista === 'margen'
      ? [{ key: 'margen', label: 'Margen %', tipo: 'porcentaje', color: PALETA[2], forma: 'linea' }]
      : p.vista === 'contribucion'
        ? [{ key: 'venta', label: 'Ventas', tipo: 'moneda', color: PALETA[0], forma: 'area' }, { key: 'ganancia', label: 'Ganancia bruta', tipo: 'moneda', color: PALETA[2], forma: 'linea' }]
        : [{ key: 'precio', label: 'Precio promedio', tipo: 'moneda', color: PALETA[0], forma: 'linea' }, { key: 'costo_unitario', label: 'Costo unitario histórico', tipo: 'costo', color: PALETA[3], forma: 'linea' }];
    const meta = d.seleccion || {};
    return `${cifras([{ etiqueta: 'Precio promedio', valor: d.metricas.precio, tipo: 'moneda', clave: 'precio' }, { etiqueta: 'Costo unitario', valor: d.metricas.costo_unitario, tipo: 'costo', clave: 'costo_unitario' }, { etiqueta: 'Margen', valor: d.metricas.margen, tipo: 'porcentaje', clave: 'margen' }, { etiqueta: 'Ganancia', valor: d.metricas.ganancia, tipo: 'moneda', clave: 'ganancia' }], d)}
      <p class="dash-contexto">${e(meta.producto || 'Producto')}${meta.presentacion ? ` · ${e(meta.presentacion)}` : ' · todas las presentaciones'} · ${numero.format(d.metricas.cantidad || 0)} unidades</p>
      ${grafico(d.series, series, { visibles: p.visibles, comparacion: d.comparacion?.series || [], notaComparacion: p.comparar, titulo: `Evolución de ${meta.producto || 'producto'}`, vacioTexto: 'Sin ventas del producto en el período' })}
      ${leyenda(series, p, 'producto')}${pie('producto', p, d)}`;
  }

  function cuerpoRanking(p) {
    const d = p.datos;
    const tipo = p.metrica === 'unidades' ? 'numero' : p.metrica === 'margen' ? 'porcentaje' : 'moneda';
    const etiqueta = p.metrica === 'unidades' ? 'Unidades vendidas' : p.metrica === 'ingresos' ? 'Ingresos totales' : p.metrica === 'ganancia' ? 'Ganancia total' : 'Margen global';
    return `${cifras([{ etiqueta, valor: p.metrica === 'unidades' ? d.metricas.cantidad : d.metricas[p.metrica === 'ingresos' ? 'venta' : p.metrica === 'ganancia' ? 'ganancia' : 'margen'], tipo, clave: p.metrica === 'unidades' ? 'cantidad' : p.metrica === 'ingresos' ? 'venta' : p.metrica }, { etiqueta: 'Ventas del período', valor: d.metricas.venta, tipo: 'moneda', clave: 'venta' }, { etiqueta: 'Ganancia bruta', valor: d.metricas.ganancia, tipo: 'moneda', clave: 'ganancia' }], d)}
      ${ranking(d, p)}<footer class="dash-pie"><span class="dash-pie__rango">${d.total} grupos · 12 visibles · ${e(d.filtros.desde)} — ${e(d.filtros.hasta)}</span>${segmentado(RANGOS, p.rango, 'rango', 'ranking', 'Rango temporal')}</footer>`;
  }

  function cuerpoDemanda(p) {
    const d = p.datos;
    const tipo = p.metrica === 'ventas' ? 'moneda' : 'numero';
    return `${cifras([{ etiqueta: 'Unidades', valor: d.metricas.unidades, tipo: 'numero', clave: 'unidades' }, { etiqueta: 'Ventas', valor: d.metricas.ventas, tipo: 'moneda', clave: 'ventas' }, { etiqueta: 'Operaciones', valor: d.metricas.operaciones, tipo: 'numero', clave: 'operaciones' }], d)}${mapaCalor(d, p)}<footer class="dash-pie"><span class="dash-pie__rango">${e(d.filtros.desde)} — ${e(d.filtros.hasta)} · ${e(tipo === 'moneda' ? 'ventas' : 'unidades')}</span>${segmentado(RANGOS, p.rango, 'rango', 'demanda', 'Rango temporal')}</footer>`;
  }

  function cuerpoPagos(p) {
    const d = p.datos;
    const series = d.series.map((r) => ({ ...r, color: PALETA[d.series.indexOf(r) % PALETA.length] }));
    return `${cifras([{ etiqueta: 'Cobrado neto', valor: d.metricas.neto, tipo: 'moneda', clave: 'neto' }, { etiqueta: 'Cobros', valor: d.metricas.cobros, tipo: 'moneda', clave: 'cobros' }, { etiqueta: 'Devoluciones', valor: d.metricas.devoluciones, tipo: 'moneda', clave: 'devoluciones' }], d)}${dona(series, { key: 'neto', visibles: p.visibles, panel: 'pagos' })}<footer class="dash-pie"><span class="dash-pie__rango">${e(d.filtros.desde)} — ${e(d.filtros.hasta)}</span>${segmentado(RANGOS, p.rango, 'rango', 'pagos', 'Rango temporal')}</footer>`;
  }

  function cuerpoCategorias(p) {
    const d = p.datos;
    return `${cifras([{ etiqueta: 'Ventas', valor: d.metricas.venta, tipo: 'moneda', clave: 'venta' }, { etiqueta: 'Ganancia bruta', valor: d.metricas.ganancia, tipo: 'moneda', clave: 'ganancia' }, { etiqueta: 'Categorías', valor: d.series.length, tipo: 'numero' }], d)}${stackCategorias(d, p.visibles)}<footer class="dash-pie"><span class="dash-pie__rango">${e(d.filtros.desde)} — ${e(d.filtros.hasta)}</span>${segmentado(RANGOS, p.rango, 'rango', 'categorias', 'Rango temporal')}</footer>`;
  }

  function cuerpoAbastecimiento(p) {
    const d = p.datos;
    const series = p.metrica === 'importe'
      ? [{ key: 'importe', label: 'Importe adquirido', tipo: 'moneda', color: PALETA[0], forma: 'barra' }]
      : p.metrica === 'costo_base'
        ? [{ key: 'costo_base', label: 'Costo real por base', tipo: 'costo', color: PALETA[3], forma: 'linea' }]
        : p.metrica === 'cantidad_base'
          ? [{ key: 'cantidad_base', label: `Cantidad base (${d.seleccion?.unidad || ''})`, tipo: 'numero', color: PALETA[2], forma: 'barra' }]
          : [{ key: 'importe', label: 'Importe adquirido', tipo: 'moneda', color: PALETA[0], forma: 'barra' }, { key: 'costo_base', label: 'Costo real por base', tipo: 'costo', color: PALETA[3], forma: 'linea', eje: 'der' }];
    return `${cifras([{ etiqueta: 'Importe', valor: d.metricas.importe, tipo: 'moneda', clave: 'importe' }, { etiqueta: 'Costo por base', valor: d.metricas.costo_base, tipo: 'costo', clave: 'costo_base' }, { etiqueta: 'Compras', valor: d.metricas.compras, tipo: 'numero', clave: 'compras' }], d)}<p class="dash-contexto">${e(d.seleccion?.insumo || 'Insumo')} · ${e(d.seleccion?.unidad || '')}</p>${grafico(d.series, series, { visibles: p.visibles, comparacion: d.comparacion?.series || [], notaComparacion: p.comparar, titulo: 'Compras y costos', vacioTexto: 'Sin compras del insumo en el período' })}${leyenda(series, p, 'abastecimiento')}${pie('abastecimiento', p, d)}`;
  }

  function renderPanel(id) {
    const p = estado[id];
    if (id === 'operacion') {
      const cuerpoPulso = cuerpo('operacion'), cuerpoAlertas = cuerpo('alertas');
      if (p.error) {
        const estadoError = crearEstado('conexion', { mensaje: p.error.message, accion: () => cargar('operacion'), textoAccion: 'Reintentar' });
        cuerpoPulso.replaceChildren(estadoError);
        cuerpoAlertas.replaceChildren(crearEstado('conexion', { mensaje: p.error.message }));
        return;
      }
      if (!p.datos) return;
      cuerpoPulso.innerHTML = pulso(p.datos);
      cuerpoAlertas.innerHTML = alertas(p.datos);
      return;
    }
    const destino = cuerpo(id);
    if (!destino) return;
    if (p.error) {
      destino.replaceChildren(crearEstado('conexion', { mensaje: p.error.message, accion: () => cargar(id), textoAccion: 'Reintentar lectura' }));
      return;
    }
    if (!p.datos) return;
    controles(id);
    const d = p.datos;
    if (id === 'economia') destino.innerHTML = cuerpoEconomia(p);
    if (id === 'producto') destino.innerHTML = cuerpoProducto(p);
    if (id === 'ranking') destino.innerHTML = cuerpoRanking(p);
    if (id === 'demanda') destino.innerHTML = cuerpoDemanda(p);
    if (id === 'pagos') destino.innerHTML = cuerpoPagos(p);
    if (id === 'categorias') destino.innerHTML = cuerpoCategorias(p);
    if (id === 'abastecimiento') destino.innerHTML = cuerpoAbastecimiento(p);
  }

  function construir() {
    host.innerHTML = `<div class="dash"><header class="dash-cabecera"><div><span class="dash-kicker">Panel ejecutivo</span><h2>Resumen del negocio</h2><p>Resultados reales, series históricas y estado operativo. Cada gráfica conserva su propio rango y controles.</p></div><div class="dash-cabecera__acciones"><button type="button" class="dash-chip" data-accion="actualizar">Actualizar tablero</button><button type="button" class="dash-enlace" data-accion="reportes">Ir a Reportes ↗</button></div></header><div class="dash-grid">${SECCIONES.map(([id, clase]) => `<section class="dash-panel ${clase}" data-panel="${id}" aria-labelledby="dash-titulo-${id}">${cabecera(id)}<div class="dash-cuerpo" data-cuerpo="${id}"></div></section>`).join('')}</div><div class="dash-tooltip" role="tooltip" hidden></div></div>`;
    montado = true;
    [...SECCIONES.map(([id]) => id)].forEach((id) => controles(id));
    cargarTodo();
  }

  function mostrarTip(texto, x, y) {
    const tip = host.querySelector('.dash-tooltip');
    if (!tip || !texto) return;
    tip.textContent = texto;
    tip.hidden = false;
    const ancho = tip.offsetWidth, alto = tip.offsetHeight;
    const left = Math.max(8, Math.min(window.innerWidth - ancho - 8, x + 12));
    const top = Math.max(8, y - alto - 10);
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }
  function ocultarTip() {
    const tip = host.querySelector('.dash-tooltip');
    if (tip) tip.hidden = true;
  }

  host.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-accion]');
    if (!boton) return;
    const accion = boton.dataset.accion, panel = boton.dataset.panel;
    if (accion === 'actualizar') { cargarTodo(); return; }
    if (accion === 'reportes') { navegar({ modulo: 'reportes', seccion: 'resumen' }); return; }
    if (accion === 'reporte') { navegar({ modulo: 'reportes', seccion: boton.dataset.seccion || 'resumen' }); return; }
    if (accion === 'navegar') {
      const detalle = { modulo: boton.dataset.modulo };
      if (boton.dataset.seccion) detalle.seccion = boton.dataset.seccion;
      if (boton.dataset.apartado) detalle.apartado = boton.dataset.apartado;
      navegar(detalle); return;
    }
    if (!panel || !estado[panel]) return;
    const p = estado[panel];
    if (accion === 'rango') { p.rango = boton.dataset.valor; cargar(panel); return; }
    if (accion === 'grupo') { p.grupo = boton.dataset.valor; cargar(panel); return; }
    if (accion === 'comparar') { p.comparar = !p.comparar; cargar(panel); return; }
    if (accion === 'serie') {
      if (panel === 'pagos' || panel === 'categorias') {
        const clave = boton.dataset.serie;
        const restantes = (p.datos?.series || []).filter((r) => r.grupo !== clave && p.visibles[r.grupo] !== false);
        if (!restantes.length) return;
        p.visibles[clave] = p.visibles[clave] === false;
        renderPanel(panel);
        return;
      }
      p.visibles[boton.dataset.serie] = p.visibles[boton.dataset.serie] === false;
      renderPanel(panel);
    }
  });

  host.addEventListener('change', (evento) => {
    const control = evento.target.dataset.control, panel = evento.target.dataset.panel;
    if (!control || !panel || !estado[panel]) return;
    const p = estado[panel];
    if (control === 'producto') { p.producto = evento.target.value; p.presentacion = ''; cargar(panel); return; }
    if (control === 'presentacion' || control === 'insumo' || control === 'dimension') { p[control] = evento.target.value; cargar(panel); return; }
    if (control === 'metrica') {
      p.metrica = evento.target.value;
      if (panel === 'demanda') renderPanel(panel); else cargar(panel);
      return;
    }
    if (control === 'vista') { p.vista = evento.target.value; renderPanel(panel); }
  });

  host.addEventListener('mouseover', (evento) => {
    const objetivo = evento.target.closest('[data-tip]');
    if (!objetivo) return;
    mostrarTip(objetivo.dataset.tip, evento.clientX, evento.clientY);
  });
  host.addEventListener('mousemove', (evento) => {
    if (!evento.target.closest('[data-tip]')) return;
    const tip = host.querySelector('.dash-tooltip');
    if (tip && !tip.hidden) mostrarTip(tip.textContent, evento.clientX, evento.clientY);
  });
  host.addEventListener('mouseout', (evento) => {
    if (!evento.relatedTarget || !evento.relatedTarget.closest?.('[data-tip]')) ocultarTip();
  });
  host.addEventListener('focusin', (evento) => {
    const objetivo = evento.target.closest('[data-tip]');
    if (!objetivo) return;
    const rect = objetivo.getBoundingClientRect();
    mostrarTip(objetivo.dataset.tip, rect.left + rect.width / 2, rect.top);
  });
  host.addEventListener('focusout', (evento) => {
    if (!evento.relatedTarget || !evento.relatedTarget.closest?.('[data-tip]')) ocultarTip();
  });
  host.addEventListener('scroll', ocultarTip, true);

  return {
    abrir() {
      if (!montado || !host.querySelector('.dash')) construir();
      else cargarTodo();
    },
    limpiar() {
      controladores.forEach((ctrl) => ctrl.abort());
      controladores.clear();
      host.replaceChildren();
      montado = false;
    },
  };
}
