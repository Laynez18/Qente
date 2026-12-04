import { escapar } from '../util.js?v=qente-ui-003';
import { formatoCosto, formatoImporte } from '../costos-formato.js?v=qente-ui-costos-01';
export const e = (v) => escapar(String(v ?? '')).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const boton = (t, a, extra = '', clase = '') => `<button type="button" class="q-btn ${clase}" data-an="${a}" ${extra}>${t}</button>`;
export function valor(v, tipo) {
  if (tipo === 'costo') return formatoCosto(v);
  if (v === null || v === undefined) return 'No disponible';
  if (tipo === 'moneda') return formatoImporte(v);
  if (tipo === 'numero') return Number.isFinite(v) ? v.toLocaleString('es-PE', { maximumSignificantDigits: 17 }) : 'No disponible';
  return String(v);
}
export function indicadores(labels, datos = {}) {
  return `<div class="q-indicadores an-indicadores">${labels.map((label) => {
    const d = datos[label], cambio = d?.variacion, tono = Number.isFinite(cambio) && d?.favorable
      ? cambio === 0 ? 'neutral' : (cambio > 0) === (d.favorable === 'sube') ? 'exito' : 'error' : 'neutral';
    return `<article class="q-indicador q-tono--${tono}"><div><h3 class="q-indicador__etiqueta">${e(label)}</h3><strong class="q-indicador__valor">${e(valor(d?.valor, d?.tipo || 'numero'))}</strong><small class="q-indicador__ayuda">${e(d?.alcance || 'Información no disponible')}</small><small class="an-variacion" title="Una variación solo recibe un color favorable si su significado económico está definido.">${Number.isFinite(cambio) ? `${cambio > 0 ? '↑' : cambio < 0 ? '↓' : '='} ${Math.abs(cambio).toLocaleString('es-PE', { maximumFractionDigits: 2 })} %` : e(d?.comparacion||'Sin comparación solicitada')}</small></div></article>`;
  }).join('')}</div>`;
}
export function ordenar(modelo, orden) {
  const datos = [...modelo.filas];
  if (!orden || !modelo.columnas.some((c) => c.key === orden.key)) return datos;
  return datos.sort((a, b) => {
    const x = a[orden.key], y = b[orden.key];
    if (x == null) return y == null ? 0 : 1; if (y == null) return -1;
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es-PE', { numeric: true })) * orden.direccion;
  });
}
export function indicadoresTabla(datos = {}) {
  return `<details class="q-panel an-indicadores-tabla" open><summary>Indicadores del filtro y comparación temporal</summary><div class="q-tabla-contenedor" tabindex="0"><table class="q-tabla"><thead><tr><th>Indicador</th><th>Actual</th><th>Anterior</th><th>Variación</th><th>Alcance</th></tr></thead><tbody>${Object.entries(datos).map(([n,m])=>`<tr><th scope="row">${e(n)}</th><td class="an-numero">${e(valor(m.valor,m.tipo))}</td><td class="an-numero">${e(valor(m.anterior,m.tipo))}</td><td class="an-numero ${m.variacion<0?'an-negativo':''}">${Number.isFinite(m.variacion)?e(m.variacion.toFixed(2))+' %':e(m.comparacion||'Sin comparación')}</td><td>${e(m.alcance)}</td></tr>`).join('')}</tbody></table></div></details>`;
}
function tabla(modelo, filas, key, orden, estado) {
  return `<div class="q-tabla-contenedor" role="region" aria-label="${e(modelo.titulo)}" tabindex="0"><table class="q-tabla"><thead><tr><th>Selección</th>${modelo.columnas.map((c) => `<th scope="col" aria-sort="${orden?.key === c.key ? orden.direccion === 1 ? 'ascending' : 'descending' : 'none'}">${boton(`${e(c.label)} ↕`, 'ordenar', `data-key="${key}" data-columna="${c.key}"`, 'q-btn--compacto')}</th>`).join('')}</tr></thead><tbody>${filas.map((r) => {
    const id = e(`${key}:${modelo.filas.indexOf(r)}`), seleccion = estado.seleccion?.[`${key}:${modelo.filas.indexOf(r)}`];
    return `<tr class="${seleccion?'an-seleccionada':''}"><td><input type="checkbox" data-fila="${id}" aria-label="Seleccionar fila" ${seleccion?'checked':''}>${boton('Detalle','detalle-fila',`data-key="${key}" data-indice="${modelo.filas.indexOf(r)}"`,'q-btn--compacto')}</td>${modelo.columnas.map((c) => `<td class="${['moneda','costo','numero'].includes(c.tipo)?'an-numero':''} ${['ganancia','margen','variacion','diferencia'].includes(c.key)&&r[c.key]<0?'an-negativo':''}">${c.key === 'codigo' && r.compra_id ? boton(e(r[c.key]), 'compra', `data-id="${r.compra_id}"`, 'q-btn--compacto') : e(valor(r[c.key], c.tipo))}</td>`).join('')}</tr>`;
  }).join('') || `<tr><td colspan="${modelo.columnas.length+1}" class="q-tabla__vacio">${modelo.pendiente ? 'Fuente pendiente de integración; no representa un resultado cero.' : 'Sin coincidencias para la consulta.'}</td></tr>`}</tbody></table></div>`;
}
function grafico(modelo, filas, tipo) {
  const puntos = filas.map((r, i) => ({ x: i, label: r[modelo.etiqueta], y: r[modelo.valor] }));
  if (!puntos.length || !puntos.some((p) => Number.isFinite(p.y))) return `<div class="an-sin-datos"><svg viewBox="0 0 500 120" aria-hidden="true"><path d="M20 10V100H480M20 30H480M20 65H480" /></svg><span>${modelo.pendiente ? 'Pendiente de integración' : 'Sin valores conocidos para graficar'}</span></div>`;
  const max = Math.max(1, ...puntos.map((p) => Number.isFinite(p.y) ? p.y : 0)), min = Math.min(0, ...puntos.map((p) => Number.isFinite(p.y) ? p.y : 0)), ancho = 500, paso = 450 / puntos.length;
  const col = modelo.columnas.find((c) => c.key === modelo.valor);
  if (tipo === 'distribucion') {
    if (!puntos.every((p) => Number.isFinite(p.y) && p.y >= 0)) return '<p class="q-ayuda">La distribución requiere valores conocidos no negativos. Consulta la tabla para ver valores faltantes o negativos.</p>';
    const total = puntos.reduce((t, p) => t + p.y, 0);
    if (total === 0) return '<p class="q-ayuda">Todos los valores consultados son cero; no hay proporciones para representar.</p>';
    return `<div class="an-distribucion" role="img" aria-label="${e(modelo.titulo)}">${puntos.map((p, i) => {
      const porcentaje = p.y / total * 100;
      return `<span class="an-segmento an-serie-${i % 4}" style="width:${porcentaje}%" title="${e(p.label)}: ${e(valor(p.y, col?.tipo))}">${porcentaje >= 8 ? `${porcentaje.toFixed(1)}%` : ''}</span>`;
    }).join('')}</div><ul class="an-leyenda">${puntos.map((p) => `<li>${e(p.label)}: ${e(valor(p.y, col?.tipo))}</li>`).join('')}</ul>`;
  }
  const x = (p) => 30 + paso * (p.x + .5), y = (p) => 130 - (p.y - min) / (max - min) * 105, cero = y({ y: 0 });
  return `<svg class="an-grafico" viewBox="0 0 ${ancho} 170" role="img" aria-label="${e(modelo.titulo)}"><title>${e(modelo.titulo)}. Alternativa tabular disponible.</title><path class="an-ejes" d="M20 15V135H485"/><text x="2" y="13">${e(valor(max, col?.tipo))}</text>
    ${tipo === 'lineas' ? puntos.slice(1).filter((p, i) => Number.isFinite(p.y) && Number.isFinite(puntos[i].y)).map((p) => `<path class="an-trazo" d="M${x(puntos[p.x - 1])} ${y(puntos[p.x - 1])}L${x(p)} ${y(p)}"/>`).join('') : ''}
    <path class="an-ejes" d="M20 ${cero}H485"/>${puntos.map((p) => Number.isFinite(p.y) ? `${tipo === 'lineas' ? `<circle class="an-punto" cx="${x(p)}" cy="${y(p)}" r="4">` : `<rect class="an-barra" x="${x(p) - paso * .32}" y="${Math.min(y(p), cero)}" width="${paso * .64}" height="${Math.abs(cero - y(p))}">`}<title>${e(p.label)}: ${e(valor(p.y, col?.tipo))}</title>${tipo === 'lineas' ? '</circle>' : '</rect>'}<text x="${x(p)}" y="154" text-anchor="middle">${e(String(p.label).slice(0, 12))}</text>` : `<text x="${x(p)}" y="125" text-anchor="middle">N/D</text>`).join('')}</svg>`;
}
export function bloque(modelo, key, estado) {
  const todas = ordenar(modelo, estado.ordenes[key]);
  const paginas=Math.max(1,Math.ceil(todas.length/10)),pagina=Math.max(1,Math.min(estado.paginasModelos?.[key]||1,paginas));
  const filas = modelo.completo?todas.slice((pagina-1)*10,pagina*10):todas, vista = modelo.soloTabla || (estado.vistas[key] || (estado.modo === 'reportes' ? 'tabla' : 'grafico')) === 'tabla' ? 'tabla' : estado.tipos[key] || 'barras';
  const tipos = [['lineas', 'Líneas'], ['barras', 'Barras'], ['distribucion', 'Distribución']];
  const monetario = modelo.columnas.find((c) => c.key === modelo.valor && c.tipo === 'moneda');
  // Total solo de los mismos valores conocidos visibles; nunca cantidades físicas.
  const conocidos = filas.filter((r) => Number.isFinite(r[modelo.valor]));
  const total = monetario && filas.length ? `<p class="q-ayuda">Subtotal conocido de esta página: ${conocidos.length ? e(formatoImporte(conocidos.reduce((n, r) => n + r[modelo.valor], 0))) : 'Desconocido'} · ${filas.length - conocidos.length} valores desconocidos. Los indicadores usan todo el filtro.</p>` : '';
  const totalFiltro = monetario && modelo.completo ? `<p class="q-ayuda"><strong>Total del filtro ${todas.some((r)=>!Number.isFinite(r[modelo.valor]))?'(subtotal conocido; incompleto)':''}: ${todas.length && !todas.some((r)=>Number.isFinite(r[modelo.valor]))?'No disponible':e(formatoImporte(todas.reduce((n,r)=>n+(Number.isFinite(r[modelo.valor])?r[modelo.valor]:0),0)))}</strong></p>` : '';
  return `<section class="q-panel an-bloque"><header class="an-fila"><div><h3 class="q-panel__titulo">${e(modelo.titulo)}</h3><small class="q-ayuda">${e(modelo.alcance || 'Servicio analítico pendiente')}</small></div><div class="q-acciones">${!modelo.soloTabla ? `${boton(vista === 'tabla' ? 'Visualizar gráfico' : 'Visualizar en tabla', 'vista', `data-key="${key}" aria-pressed="${vista === 'tabla'}"`, 'q-btn--compacto')}<label class="an-tipo"><span class="an-sr">Tipo de gráfico</span><select class="q-control" data-grafico="${key}">${tipos.map(([id, t]) => `<option value="${id}" ${(estado.tipos[key] || 'barras') === id ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}${modelo.completo?boton('Exportar reporte','exportar','data-formato="xlsx"','q-btn--compacto'):''}</div></header>
    ${vista === 'tabla' ? tabla(modelo, filas, key, estado.ordenes[key], estado) : grafico(modelo, filas, vista)}
    ${total}${totalFiltro}<footer class="q-paginacion"><span class="q-contador">${modelo.pendiente ? 'Resultados no disponibles' : `${modelo.total} resultados · ${filas.length} visibles · orden ${modelo.completo?'de todo el filtro':'de la página'}`}</span>${modelo.completo?`<nav class="q-acciones">${boton('Anterior','pagina-local',`data-key="${key}" data-delta="-1" ${pagina<=1?'disabled':''}`)}<span>${pagina}/${paginas} · 10 por página</span>${boton('Siguiente','pagina-local',`data-key="${key}" data-delta="1" ${pagina>=paginas?'disabled':''}`)}</nav>`:modelo.remoto ? `<nav class="q-acciones" aria-label="Paginación de ${e(modelo.titulo)}">${boton('Anterior', 'pagina', `data-delta="-1" ${modelo.pagina <= 1 ? 'disabled' : ''}`, 'q-btn--compacto')}<span>${modelo.pagina} / ${modelo.paginas} · 10 por página</span>${boton('Siguiente', 'pagina', `data-delta="1" ${modelo.pagina >= modelo.paginas ? 'disabled' : ''}`, 'q-btn--compacto')}</nav>` : ''}</footer></section>`;
}
export function modeloPendiente(titulo, columnas) {
  return { titulo, columnas: columnas.map((label, i) => ({ key: `c${i}`, label })), filas: [], total: null, pendiente: true };
}
