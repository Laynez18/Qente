'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
async function main() {
const carpeta=fs.mkdtempSync(path.join(process.env.LOCALAPPDATA,'Temp','opencode','qente-analitica-'));
process.env.NODE_ENV='test';process.env.DB_PATH=path.join(carpeta,'aislada.db');
let db=new DatabaseSync(process.env.DB_PATH);
try {
  db.function('clave_categoria',{deterministic:true},require('../server/migrations/catalogo').claveCategoria);
  require('../server/migrations/presentaciones').registrarFuncionesPresentaciones(db);db.exec('PRAGMA foreign_keys=ON');
  require('../server/migrations/base').migrarBase(db);
  db.exec(`INSERT INTO productos(id,nombre,precio,categoria) VALUES(1,'Fixture comercial',8,'Fixture categoría');
    INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario,estado)
    VALUES(1,'Fixture artículo',1,5,100,5,1,1),(2,'Fixture desconocido',1,1,2,1,NULL,1);`);
  db.close();db=require('../server/almacenamiento').abrirAlmacenamiento({produccion:false,dbPath:process.env.DB_PATH});
  db.exec("UPDATE productos SET tipo='directo'");
  const pp=db.prepare('SELECT id FROM presentaciones_producto').get().id,autor={usuario:'Fixture'},clave=()=>({clave_operacion:crypto.randomUUID()});
  require('../server/services/recetas').crearServicioRecetas(db).guardar(pp,{revision_id:null,ingredientes:[{insumo_id:1,cantidad:2,unidad_medida_id:5}]},autor.usuario);
  db.exec("INSERT INTO proveedores(id,nombre,presencial,domicilio,en_linea) VALUES(1,'Fixture proveedor',1,0,0)");
  const compras=require('../server/services/compras').crearServicioCompras(db);
  const linea={insumo_id:1,presentacion:'Fixture unidad',contenido:1,unidad_medida_id:5,cantidad:10,precio_real:2,modalidad:'presencial'};
  const c=compras.guardar(null,{...clave(),proveedor_id:1,fecha:'2026-12-03',lineas:[linea,{...linea,presentacion:'Fixture otro',cantidad:5}]},autor);
  compras.recibir(c.id,{...clave(),version:c.version,lineas:[c.lineas[0].id]},autor);
  const s=require('../server/services/analitica').crearServicioAnalitica(db),rango={desde:'2000-01-01',hasta:'2099-12-31',grupo:'dia'};
  const r=s.consultar('compras',rango);
  assert.equal(r.metricas['Importe adquirido'].valor,30);
  assert.equal(r.metricas['Compras registradas'].valor,1);
  assert.equal(r.metricas['Parcialmente recibidas'].valor,1);
  assert.equal(r.modelos.find((m)=>m.titulo==='Recepciones efectivas').filas.length,1);
  assert.equal(r.modelos.find((m)=>m.titulo==='Recepciones efectivas').filas[0].importe,20);
  const i=s.consultar('inventario',rango);
  assert.equal(i.metricas['Valor de existencias'].valor,null);
  assert.equal(i.modelos[0].filas.find((r)=>r.id===1).stock_actual,110);
  assert.equal(s.consultar('costos',rango).modelos[0].filas.length,1);
  assert.equal(s.consultar('proveedores',{...rango,estado:'activos'}).metricas['Importe adquirido'].valor,30);
  const mov=require('../server/services/movimientos');
  mov.registrar(db,{...clave(),insumo_id:1,tipo:'merma',cantidad:1,unidad_medida_id:5,motivo:'Derrame'},autor,'inventario');
  mov.registrar(db,{...clave(),insumo_id:2,tipo:'merma',cantidad:1,unidad_medida_id:1,motivo:'Derrame'},autor,'inventario');
  const m=s.consultar('mermas',rango);
  assert.equal(m.metricas['Operaciones de merma'].valor,2);
  assert.equal(m.metricas['Operaciones con costo desconocido'].valor,1);
  assert.equal(m.modelos.find((r)=>r.titulo==='Mermas por motivo').filas[0].costo_total,null);
  assert.equal(s.consultar('productos',rango).modelos[0].filas[0].configuracion,'configurada');
  const fuera=s.consultar('compras',{desde:'1999-01-01',hasta:'1999-12-31'});assert.equal(fuera.metricas['Importe adquirido'].valor,0);
  assert.equal(s.consultar('inventario',{...rango,q:"'; DROP TABLE insumos;--"}).modelos[0].filas.length,0);
  assert.throws(()=>s.consultar('compras',{desde:'2026-02-31'}),/Fecha/);
  const {periodo,grupo}=require('../server/services/analitica');
  assert.equal(periodo('2026-12-04T04:59:59Z',{desde:'2026-12-03',hasta:'2026-12-03'}),true);
  assert.equal(periodo('2026-12-04T05:00:00Z',{desde:'2026-12-03',hasta:'2026-12-03'}),false);
  assert.equal(grupo('2026-12-07T05:00:00Z',{grupo:'semana'}),'2026-12-07');
  const ventas=require('../server/services/ventas').crearServicioVentas(db),caja=require('../server/services/caja').crearServicioCaja(db);
  caja.abrir({...clave(),inicial_centimos:1000,confirmado:true},autor);
  const pedido=()=>({...clave(),modalidad:'llevar',lineas:[{presentacion_id:pp,cantidad:1}]});
  const registrados=[];
  for(let j=0;j<12;j++) {
    const p=caja.registrarCobrar({...pedido(),cobro:{metodo:j%2?'Yape':'Efectivo',recibido_centimos:1000}},autor);
    ventas.entregar(p.id,clave(),autor);registrados.push(p);
  }
  const entregadoSinCobro=ventas.registrar(pedido(),autor);ventas.entregar(entregadoSinCobro.id,clave(),autor);
  const cobradoSinEntrega=caja.registrarCobrar({...pedido(),cobro:{metodo:'Plin'}},autor);
  let rv=s.consultar('ventas',rango),rr=s.consultar('rentabilidad',rango),rc=s.consultar('caja',rango);
  assert.equal(rv.metricas['Importe de ventas'].valor,96);
  assert.equal(rv.metricas['Ventas finalizadas'].valor,12);
  assert.equal(rc.metricas['Cobros totales'].valor,104);
  assert.equal(rc.metricas['Ingresos efectivos'].valor,48); // No incluye fondo inicial ni digitales.
  assert.ok(rr.metricas['Costo histórico de ventas'].valor>0);
  const costoOriginal=rr.metricas['Costo histórico de ventas'].valor;
  db.exec('UPDATE insumos SET costo_unitario=999 WHERE id=1');
  assert.equal(s.consultar('rentabilidad',rango).metricas['Costo histórico de ventas'].valor,costoOriginal);
  const resumen=s.consultar('resumen',rango);
  assert.equal(resumen.metricas.Ventas.valor,96);assert.equal(resumen.metricas.Cobros.valor,104);
  assert.equal(s.consultar('ventas',{...rango,comparar:'true'}).metricas['Importe de ventas'].variacion,null);
  caja.cancelar(registrados[0].id,{...clave(),motivo:'Fixture anulación posterior'},autor);
  assert.equal(s.consultar('ventas',rango).metricas['Importe de ventas'].valor,88);
  assert.equal(s.consultar('rentabilidad',rango).modelos.find((r)=>r.titulo==='Consumo conservado de operaciones anuladas').filas.length,1);
  caja.devolver(registrados[0].id,{...clave(),motivo:'Fixture devolución',confirmado:true},autor);
  assert.equal(s.consultar('caja',rango).metricas.Devoluciones.valor,8);
  assert.equal(s.consultar('ventas',rango).metricas['Importe de ventas'].valor,88); // No resta dos veces.
  // Falta de costo real: no se convierte en cero ni se usa el CPP actual.
  db.exec('UPDATE insumos SET costo_unitario=NULL WHERE id=1');
  const desconocido=caja.registrarCobrar({...pedido(),cobro:{metodo:'Tarjeta'}},autor);
  ventas.entregar(desconocido.id,clave(),autor);
  assert.equal(s.consultar('rentabilidad',rango).metricas['Ganancia bruta histórica'].valor,null);
  const exp=require('../server/services/exportar-reportes');
  rv=s.consultar('ventas',rango);assert.equal(rv.modelos[0].filas.length,12);
  const xlsx=await exp.excel(rv),zip=require('fflate').unzipSync(xlsx);
  assert.ok(zip['xl/worksheets/sheet1.xml']);
  const contenido=Object.values(zip).map((b)=>Buffer.from(b).toString('utf8')).join('');
  assert.ok(contenido.includes(desconocido.codigo)); // Incluye registro más allá de la primera página.
  const pdf=await exp.pdf(rv);assert.ok((await require('pdf-lib').PDFDocument.load(pdf)).getPageCount()>0);
  const html=exp.html({...rv,notas:['<script>malicioso</script>']});
  assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'));
  const orden=exp.ordenarReporte(rv,JSON.stringify({'ventas-0':{key:'codigo',direccion:-1}}));
  assert.equal(orden.modelos[0].filas[0].codigo,[...rv.modelos[0].filas].map((r)=>r.codigo).sort((a,b)=>b.localeCompare(a,'es-PE',{numeric:true}))[0]);
  assert.ok(cobradoSinEntrega.id);
  const dash=s.consultar('dashboard',rango),rep=s.consultar('resumen',rango);
  for(const nombre of ['Ventas','Cobros','Compras','Ganancia bruta','Margen bruto','Valor del inventario','Ticket promedio'])assert.equal(dash.metricas[nombre].valor,rep.metricas[nombre].valor);
  assert.deepEqual(dash.alertas,require('../server/services/estado-stock').resumenStock(db).alertas);
  assert.equal(dash.operacion.find(([n])=>n==='Líneas por recibir')[1],1);
  assert.equal(dash.operacion.find(([n])=>n==='Pedidos por cobrar')[1],ventas.resumen().por_cobrar);
  assert.equal(dash.operacion.find(([n])=>n==='Estado de caja')[1],'Abierta');
  assert.equal(dash.estado_datos,'incompleta');
  // Seguridad de lectura/exportación y coherencia de filtro, con conexión temporal inyectada.
  const modulo=require.resolve('../server/db');require.cache[modulo]={id:modulo,filename:modulo,loaded:true,exports:{db}};
  const token=crypto.randomBytes(32).toString('hex'),config=require('../server/config');config.adminToken=token;
  const marca=require('../server/seguridad-pruebas').validarBasePruebas(config);
  const express=require('express'),app=express();app.use(express.json());
  app.use((req,res,next)=>{res.set('X-Qente-Test-DB',marca);if(req.get('X-Qente-Test-DB')!==marca)return res.sendStatus(403);next();});
  app.use('/api/admin/reportes',require('../server/middleware/admin').requiereAdmin,require('../server/routes/reportes').crearRouterReportes(db));
  const h=await new Promise((resolve)=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  try {
    const base=`http://127.0.0.1:${h.address().port}/api/admin/reportes`;
    const get=async(ruta,auth=true)=>{
      const r=await fetch(base+ruta,{headers:{'X-Qente-Test-DB':marca,...(auth?{Authorization:`Bearer ${token}`}:{})}});
      assert.equal(r.headers.get('X-Qente-Test-DB'),marca);return r;
    };
    assert.equal((await get('/dashboard',false)).status,401);
    const params=new URLSearchParams(rango);
    assert.equal((await (await get('/dashboard?'+params)).json()).metricas.Ventas.valor,dash.metricas.Ventas.valor);
    const excel=await get('/ventas/exportar/xlsx?'+params);
    assert.equal(excel.status,200);assert.match(excel.headers.get('content-type'),/spreadsheetml/);
    assert.equal((await get('/ventas/exportar/xlsx?'+params,false)).status,401);
    assert.equal((await get('/ventas?desde=2026-02-31')).status,400);
  }finally{await new Promise((resolve)=>h.close(resolve));delete require.cache[modulo];}
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  console.log(`Analítica B/C OK: abastecimiento, reconocimiento/finalización, ventas vs cobros, costos históricos/NULL, anulaciones sin doble efecto, comparación base cero, XLSX/PDF/HTML completos y calendario Lima. Base: ${process.env.DB_PATH}`);
} finally {db.close();}
}
main().catch((error)=>{console.error(error);process.exitCode=1;});
