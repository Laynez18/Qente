'use strict';
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const { fallo,idValido } = require('./catalogo-util');
const { transaccion } = require('./movimientos');
const { crearServicioVentas } = require('./ventas');
const dinero = (n) => `S/ ${(n/100).toFixed(2)}`;
// Emisión desde snapshots; no consulta precios ni identidades mutables del catálogo.
async function generarPDF(p,c) {
  const pdf=await PDFDocument.create();
  pdf.setTitle(`QENTE - ${c.codigo}`);pdf.setAuthor('QENTE');
  pdf.setCreationDate(new Date(c.emitido_en));pdf.setModificationDate(new Date(c.emitido_en));
  const normal=await pdf.embedFont(StandardFonts.Helvetica), fuerte=await pdf.embedFont(StandardFonts.HelveticaBold);
  let pagina,y;
  function nueva() {
    pagina=pdf.addPage([595.28,841.89]);y=792;
    pagina.drawText('QENTE',{x:42,y,size:23,font:fuerte,color:rgb(0.22,0.32,0.25)});y-=28;
    pagina.drawText('Comprobante interno sin validez tributaria',{x:42,y,size:11,font:fuerte});y-=24;
    pagina.drawText(`${c.codigo} | Pedido ${p.codigo}`,{x:42,y,size:9,font:normal});y-=24;
    pagina.drawText('Documento interno. No es una boleta electrónica fiscal ni documento SUNAT.',{x:42,y:27,size:8,font:normal});
  }
  function texto(valor,bold=false) {
    const font=bold?fuerte:normal, size=10, ancho=510;
    // Ajuste por ancho real, sin cortar textos históricos largos.
    for (const parrafo of String(valor).split(/\r?\n/)) {
      let linea='';
      for (const letra of parrafo) {
        if (font.widthOfTextAtSize(linea+letra,size)>ancho) {
          if(y<65)nueva();pagina.drawText(linea,{x:42,y,size,font});y-=15;linea='';
        }
        linea+=letra;
      }
      if(y<65)nueva();if(linea)pagina.drawText(linea,{x:42,y,size,font});y-=17;
    }
  }
  nueva();
  texto(`Emisión: ${new Date(c.emitido_en).toLocaleString('es-PE',{timeZone:'America/Lima'})} (Perú)`);
  texto(`Responsable: ${p.cobro.usuario}`);
  texto(`Modalidad: ${p.modalidad==='mesa'?'En mesa':'Para llevar'}${p.mesa?` | Mesa ${p.mesa}`:''}`);
  texto('Producto / presentación | Cantidad | Precio unitario | Subtotal',true);
  for(const i of p.items) texto(`${i.producto} / ${i.presentacion} | ${i.cantidad} | ${dinero(i.precio_centimos)} | ${dinero(i.subtotal_centimos)}`);
  texto(`TOTAL: ${dinero(p.total_centimos)}`,true);
  texto(`Método de pago: ${p.cobro.metodo}`);
  if(p.cobro.metodo==='Efectivo') {
    texto(`Recibido: ${dinero(p.cobro.recibido_centimos)} | Vuelto: ${dinero(p.cobro.vuelto_centimos)}`);
  }
  if(p.cobro.referencia)texto(`Referencia: ${p.cobro.referencia}`);
  if(p.observaciones)texto(`Observaciones: ${p.observaciones}`);
  return Buffer.from(await pdf.save());
}
function crearServicioComprobantesVentas(db,{generar=generarPDF}={}) {
  function obtener(id,archivo=false) {
    idValido(id);
    const c=db.prepare(`SELECT id,codigo,pedido_id,cobro_id,emitido_en,tipo,mime,tamano,estado,error_emision,
      anulado_en,anulado_por,motivo_anulacion${archivo?',archivo':''} FROM ventas_comprobantes WHERE pedido_id=?`).get(id);
    if(!c)fallo('Este pedido no tiene un cobro confirmado.',{},404);
    return c;
  }
  async function emitir(id) {
    const c=obtener(id,true);
    if(c.archivo)return obtener(id);
    try {
      const p=crearServicioVentas(db).obtener(id);
      const archivo=await generar(p,c);
      if(!Buffer.isBuffer(archivo)||archivo.length<10||!archivo.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('PDF inválido');
      return transaccion(db,()=>{
        db.prepare(`UPDATE ventas_comprobantes SET archivo=?,tamano=?,error_emision=NULL,
          estado=CASE WHEN estado='anulado' THEN 'anulado' ELSE 'disponible' END WHERE pedido_id=? AND archivo IS NULL`)
          .run(archivo,archivo.length,id);
        return obtener(id);
      });
    } catch(error) {
      // No se revierte ni se vuelve a cobrar. Error público sin detalles internos.
      db.prepare("UPDATE ventas_comprobantes SET error_emision='No se pudo emitir el PDF; reintente la emisión.' WHERE pedido_id=? AND archivo IS NULL").run(id);
      return obtener(id);
    }
  }
  return {obtener,emitir};
}
module.exports={crearServicioComprobantesVentas,generarPDF};
