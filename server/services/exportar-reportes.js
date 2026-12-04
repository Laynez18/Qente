'use strict';
const {PDFDocument,StandardFonts,rgb}=require('pdf-lib');
const writeExcelFile=require('write-excel-file/node').default;
const {fallo}=require('./catalogo-util');
const escapar=(v)=>String(v??'').replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function valor(v,tipo) {
  if(v===null||v===undefined)return 'Información incompleta / no disponible';
  if(tipo==='moneda')return `S/ ${v.toFixed(2)}`;
  if(tipo==='costo')return String(v); // No pierde precisión del costo en el documento.
  return String(v);
}
function ordenarReporte(reporte,ordenes) {
  if(!ordenes)return reporte;
  if(typeof ordenes!=='string'||ordenes.length>20000)fallo('Ordenamiento inválido.');
  let orden;try{orden=JSON.parse(ordenes);}catch{fallo('Ordenamiento inválido.');}
  if(!orden||typeof orden!=='object'||Array.isArray(orden))fallo('Ordenamiento inválido.');
  reporte.modelos.forEach((m,i)=>{
    const o=orden[`${reporte.seccion}-${i}`];if(!o)return;
    if(!m.columnas.some((c)=>c.key===o.key)||![1,-1].includes(o.direccion))fallo('Columna de orden inválida.');
    m.filas.sort((a,b)=>{
      const x=a[o.key],y=b[o.key];if(x==null)return y==null?0:1;if(y==null)return -1;
      return (typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'es-PE',{numeric:true}))*o.direccion;
    });
  });
  return reporte;
}
function filasDocumento(r) {
  const filas=[['QENTE',`Reporte: ${r.seccion}`],['Generado',r.generado_en],['Zona',r.zona_horaria],
    ['Período',`${r.filtros.desde} — ${r.filtros.hasta}`],['Filtros',JSON.stringify(r.filtros)],
    ['Indicador','Valor','Alcance','Período anterior','Variación %']];
  for(const [n,m]of Object.entries(r.metricas))filas.push([n,m.valor??'Información incompleta',m.alcance,m.anterior??'No aplica',m.variacion??'No calculable']);
  for(const m of r.modelos) {
    filas.push([], [m.titulo], [m.alcance], m.columnas.map((c)=>c.label));
    for(const f of m.filas)filas.push(m.columnas.map((c)=>f[c.key]??'Información incompleta'));
    filas.push(['Registros del filtro',m.total]);
  }
  for(const nota of r.notas||[])filas.push(['Nota',nota]);
  return filas;
}
async function excel(r) {
  const data=filasDocumento(r).map((row)=>row.map((v)=>({type:typeof v==='number'?Number:String,value:v})));
  return writeExcelFile(data,{sheet:'QENTE',columns:Array.from({length:15},()=>({width:24}))}).toBuffer();
}
async function pdf(r) {
  const doc=await PDFDocument.create(),normal=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle(`QENTE - ${r.seccion}`);doc.setAuthor('QENTE');
  let p,y;
  function pagina() {p=doc.addPage([842,595]);y=552;p.drawText(`QENTE | ${r.seccion}`,{x:30,y,size:16,font:bold,color:rgb(.22,.32,.25)});y-=24;}
  pagina();
  for(const row of filasDocumento(r)) {
    let linea='';
    for(const ch of row.map((v)=>String(v)).join(' | ').replace(/\r?\n/g,' / ')) {
      if(normal.widthOfTextAtSize(linea+ch,9)>780) {
        if(y<35)pagina();p.drawText(linea,{x:30,y,size:9,font:normal});y-=13;linea='';
      }
      linea+=ch;
    }
    if(y<35)pagina();if(linea)p.drawText(linea,{x:30,y,size:9,font:normal});y-=15;
  }
  return Buffer.from(await doc.save());
}
function html(r) {
  return `<!doctype html><html lang="es"><meta charset="utf-8"><title>QENTE · ${escapar(r.seccion)}</title><style>body{font:13px Arial;color:#263b2e;margin:24px}table{border-collapse:collapse;width:100%;margin:16px 0}th,td{border:1px solid #ccc;padding:5px;text-align:left;overflow-wrap:anywhere}h1{font-size:24px}h2{font-size:17px}thead{display:table-header-group}tr{break-inside:avoid}@media print{body{margin:0;font-size:10px}a{display:none}}@page{size:landscape;margin:12mm}</style><h1>QENTE · ${escapar(r.seccion)}</h1><p>Generado: ${escapar(r.generado_en)} · ${escapar(r.zona_horaria)}</p><p>Período: ${escapar(r.filtros.desde)} — ${escapar(r.filtros.hasta)}</p><p>Filtros: ${escapar(JSON.stringify(r.filtros))}</p><p>Utiliza Imprimir del navegador (Ctrl+P). Este documento contiene todos los registros del filtro, no solo la página visible.</p>
    <table><thead><tr><th>Indicador</th><th>Valor</th><th>Alcance</th><th>Anterior</th><th>Variación %</th></tr></thead><tbody>${Object.entries(r.metricas).map(([n,m])=>`<tr><td>${escapar(n)}</td><td>${escapar(valor(m.valor,m.tipo))}</td><td>${escapar(m.alcance)}</td><td>${escapar(valor(m.anterior,m.tipo))}</td><td>${escapar(m.variacion??'No calculable')}</td></tr>`).join('')}</tbody></table>
    ${r.modelos.map((m)=>`<h2>${escapar(m.titulo)}</h2><p>${escapar(m.alcance)} · ${m.total} registros</p><table><thead><tr>${m.columnas.map((c)=>`<th>${escapar(c.label)}</th>`).join('')}</tr></thead><tbody>${m.filas.map((f)=>`<tr>${m.columnas.map((c)=>`<td>${escapar(valor(f[c.key],c.tipo))}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${m.columnas.length}">Sin registros para el filtro</td></tr>`}</tbody></table>`).join('')}${(r.notas||[]).map((n)=>`<p>${escapar(n)}</p>`).join('')}</html>`;
}
module.exports={excel,pdf,html,ordenarReporte,filasDocumento};
