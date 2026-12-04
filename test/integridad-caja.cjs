'use strict';
const assert = require('node:assert/strict'), crypto = require('node:crypto');
const fs = require('node:fs'), path = require('node:path');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { DatabaseSync } = require('node:sqlite');
const { crearServicioCaja } = require('../server/services/caja');
const { crearServicioVentas } = require('../server/services/ventas');
const autor = { usuario:'Fixture' };
function abrirConexion(archivo) {
  const db = new DatabaseSync(archivo);
  db.function('clave_categoria',{deterministic:true},require('../server/migrations/catalogo').claveCategoria);
  require('../server/migrations/presentaciones').registrarFuncionesPresentaciones(db);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=10000');
  return db;
}
if (!isMainThread) {
  const db=abrirConexion(workerData.archivo); parentPort.postMessage('listo');
  Atomics.wait(new Int32Array(workerData.inicio),0,0);
  try { crearServicioCaja(db).abrir({clave_operacion:crypto.randomUUID(),inicial_centimos:0,confirmado:true},autor); parentPort.postMessage({ok:true}); }
  catch(error) {parentPort.postMessage({ok:false,mensaje:error.message});}
  finally {db.close();}
} else main().catch((error)=>{console.error(error);process.exitCode=1;});
async function main() {
  const carpeta=fs.mkdtempSync(path.join(process.env.LOCALAPPDATA,'Temp','opencode','qente-caja-'));
  process.env.NODE_ENV='test'; process.env.DB_PATH=path.join(carpeta,'aislada.db');
  let db=abrirConexion(process.env.DB_PATH);
  try {
    require('../server/migrations/base').migrarBase(db);
    db.exec(`INSERT INTO productos(id,nombre,precio,categoria) VALUES(1,'Fixture directo',8,'Fixture categoría');
      INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario,estado)
      VALUES(1,'Fixture artículo',1,5,100,0,1,1);`);
    require('../server/migrations/catalogo').migrarCatalogo(db);
    db.exec("UPDATE productos SET tipo='directo'");
    require('../server/migrations/presentaciones').migrarPresentaciones(db);
    require('../server/migrations/inventario').migrarInventario(db);
    require('../server/migrations/recetas').migrarRecetas(db);
    require('../server/migrations/complementos').migrarComplementos(db);
    require('../server/migrations/ventas').migrarVentas(db);
    const migrar = require('../server/migrations/caja').migrarCaja;
    db.exec("CREATE TRIGGER fixture_migracion BEFORE INSERT ON migraciones_qente WHEN NEW.version='QENTE-009-C' BEGIN SELECT RAISE(ABORT,'Fallo migración'); END;");
    assert.throws(()=>migrar(db),/Fallo migración/);
    assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE name='caja_sesiones'").get(),undefined);
    db.exec('DROP TRIGGER fixture_migracion'); migrar(db); migrar(db); db.exec('PRAGMA journal_mode=WAL');
    const pp=db.prepare('SELECT id FROM presentaciones_producto').get().id;
    require('../server/services/recetas').crearServicioRecetas(db).guardar(pp,{revision_id:null,ingredientes:[{insumo_id:1,cantidad:2,unidad_medida_id:5}]},autor.usuario);
    let ventas=crearServicioVentas(db), caja=crearServicioCaja(db);
    const clave=()=>({clave_operacion:crypto.randomUUID()});
    const datos=()=>({...clave(),modalidad:'llevar',observaciones:'',lineas:[{presentacion_id:pp,cantidad:1}]});
    const stock=()=>db.prepare('SELECT stock_actual FROM insumos WHERE id=1').get().stock_actual;
    const pendiente=ventas.registrar(datos(),autor);
    assert.throws(()=>caja.cobrar(pendiente.id,{...clave(),metodo:'Yape'},autor),/Abre una sesión/);
    assert.equal(stock(),100);
    const apertura={...clave(),inicial_centimos:1000,confirmado:true,observacion:'Fixture'};
    let sesion=caja.abrir(apertura,autor);
    assert.equal(caja.abrir(apertura,autor).id,sesion.id);
    assert.throws(()=>caja.abrir({...clave(),inicial_centimos:0,confirmado:true},autor),/Ya existe/);
    const pago={...clave(),metodo:'Efectivo',recibido_centimos:1000};
    let p=caja.cobrar(pendiente.id,pago,autor);
    assert.equal(p.pago,'pagado'); assert.equal(stock(),100);
    assert.equal(p.cobro.vuelto_centimos,200);
    assert.equal(caja.detalle(sesion.id).esperado_actual_centimos,1800);
    assert.equal(caja.cobrar(p.id,pago,autor).id,p.id);
    assert.throws(()=>caja.cobrar(p.id,{...clave(),metodo:'Yape'},autor),/ya registrado/);
    p=ventas.entregar(p.id,clave(),autor); assert.ok(p.finalizado_en); assert.equal(stock(),98);
    // Una venta finalizada cancelada pasa a operativas hasta devolver el dinero.
    caja.cancelar(p.id,{...clave(),motivo:'Fixture anulación',mermas:[]},autor);
    assert.equal(ventas.obtener(p.id).pago,'devolucion_pendiente');
    assert.equal(ventas.listar().total,1); assert.equal(ventas.listar({vista:'historial'}).total,0);
    assert.equal(stock(),98);
    // Pago después de entregar; digital no aumenta efectivo.
    let despues=ventas.registrar(datos(),autor); ventas.entregar(despues.id,clave(),autor);
    despues=caja.cobrar(despues.id,{...clave(),metodo:'Plin',referencia:'Fixture digital'},autor);
    assert.ok(despues.finalizado_en); assert.equal(caja.detalle(sesion.id).esperado_actual_centimos,1800);
    assert.equal(caja.detalle(sesion.id).metodos.Plin.cobros,800);
    caja.manual(sesion.id,{...clave(),tipo:'ingreso',metodo:'Efectivo',importe_centimos:200,motivo:'Fixture'},autor);
    caja.manual(sesion.id,{...clave(),tipo:'egreso',metodo:'Efectivo',importe_centimos:100,motivo:'Fixture'},autor);
    let cierre=caja.cerrar(sesion.id,{...clave(),declarado_centimos:1850},autor);
    assert.equal(cierre.esperado_centimos,1900); assert.equal(cierre.diferencia_centimos,-50);
    assert.throws(()=>caja.manual(sesion.id,{...clave(),tipo:'ingreso',metodo:'Efectivo',importe_centimos:1,motivo:'Fixture'},autor),/Abre/);
    // Apertura concurrente: solo una sesión nueva puede quedar abierta.
    const inicio=new SharedArrayBuffer(4);
    const workers=[0,1].map(()=>{
      const w=new Worker(__filename,{workerData:{archivo:process.env.DB_PATH,inicio}});
      let listo;const preparado=new Promise((resolve)=>{listo=resolve;});
      const resultado=new Promise((resolve,reject)=>{w.on('message',(m)=>m==='listo'?listo():resolve(m));w.on('error',reject);});
      return {preparado,resultado};
    });
    await Promise.all(workers.map((w)=>w.preparado));
    Atomics.store(new Int32Array(inicio),0,1);Atomics.notify(new Int32Array(inicio),0,2);
    assert.equal((await Promise.all(workers.map((w)=>w.resultado))).filter((r)=>r.ok).length,1);
    sesion=caja.activa();
    const devolucion={...clave(),motivo:'Fixture devolución efectiva',confirmado:true};
    assert.equal(caja.devolver(p.id,devolucion,autor).pago,'reembolsado');
    assert.equal(caja.devolver(p.id,devolucion,autor).pago,'reembolsado');
    assert.equal(caja.detalle(sesion.id).metodos.Efectivo.devoluciones,800);
    assert.equal(ventas.listar().total,0);
    assert.throws(()=>caja.devolver(p.id,{...clave(),motivo:'Fixture',confirmado:true},autor),/No existe/);
    // Registro+cobro son atómicos; fallo al insertar movimiento revierte reservas/pedido/pago.
    const conteos=()=>JSON.stringify(['ventas_pedidos','ventas_reservas','caja_cobros'].map((t)=>db.prepare(`SELECT count(*) n FROM ${t}`).get().n));
    const antes=conteos();
    db.exec("CREATE TRIGGER fixture_fallo BEFORE INSERT ON caja_movimientos WHEN NEW.tipo='cobro' BEGIN SELECT RAISE(ABORT,'Fallo cobro'); END;");
    assert.throws(()=>caja.registrarCobrar({...datos(),cobro:{metodo:'Tarjeta'}},autor),/Fallo cobro/);
    assert.equal(conteos(),antes);db.exec('DROP TRIGGER fixture_fallo');
    const inicial={...datos(),cobro:{metodo:'Tarjeta',referencia:'Fixture'}};
    const inicialPago=caja.registrarCobrar(inicial,autor);
    assert.equal(inicialPago.pago,'pagado');assert.equal(caja.registrarCobrar(inicial,autor).id,inicialPago.id);
    // Cancelación sin pérdidas libera toda reserva. Con pérdida explícita solo descuenta esa parte.
    const sinPerdida=ventas.registrar(datos(),autor), antesStock=stock();
    caja.cancelar(sinPerdida.id,{...clave(),motivo:'Fixture sin preparación'},autor);
    assert.equal(stock(),antesStock);assert.ok(ventas.obtener(sinPerdida.id).reservas.every((r)=>r.estado==='liberada'));
    const conPerdida=ventas.registrar(datos(),autor);
    assert.throws(()=>caja.cancelar(conPerdida.id,{...clave(),motivo:'Fixture',mermas:[{insumo_id:1,cantidad:3}]},autor),/pérdida/);
    assert.equal(ventas.obtener(conPerdida.id).entrega,'pendiente');
    caja.cancelar(conPerdida.id,{...clave(),motivo:'Fixture preparado perdido',mermas:[{insumo_id:1,cantidad:1}]},autor);
    assert.equal(stock(),antesStock-1);
    assert.equal(db.prepare('SELECT count(*) n FROM ventas_mermas').get().n,1);
    assert.throws(()=>db.prepare('DELETE FROM caja_movimientos').run(),/historia/);
    assert.throws(()=>db.prepare('UPDATE caja_cobros SET importe_centimos=1').run(),/inmutable/);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
    // Seguridad HTTP real focalizada: conexión temporal inyectada, cookie/origen existentes.
    const moduloDB=require.resolve('../server/db');
    require.cache[moduloDB]={id:moduloDB,filename:moduloDB,loaded:true,exports:{db}};
    const token=crypto.randomBytes(32).toString('hex');
    require('../server/config').adminToken=token;
    const cookie=crypto.randomBytes(32).toString('hex');
    db.prepare("INSERT INTO administradores(id,usuario,password_hash,salt) VALUES(1,'Fixture','fixture','fixture')").run();
    db.prepare('INSERT INTO sesiones_admin(token_hash,administrador_id,expira_en) VALUES (?,?,?)').run(crypto.createHash('sha256').update(cookie).digest('hex'),1,Date.now()+60000);
    const config=require('../server/config'), marca=require('../server/seguridad-pruebas').validarBasePruebas(config);
    const express=require('express'),app=express();app.use(express.json());
    app.use((req,res,next)=>{res.set('X-Qente-Test-DB',marca);if(req.get('X-Qente-Test-DB')!==marca)return res.sendStatus(403);next();});
    app.use('/api/admin/ventas',require('../server/middleware/admin').requiereAdmin,require('../server/routes/ventas').crearRouterVentas(db));
    app.use('/api/admin/caja',require('../server/middleware/admin').requiereAdmin,require('../server/routes/caja').crearRouterCaja(db));
    const h=await new Promise((resolve)=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
    try {
      const base=`http://127.0.0.1:${h.address().port}/api/admin`;
      const consultar=async(ruta,op={})=>{const r=await fetch(base+ruta,{...op,headers:{'X-Qente-Test-DB':marca,...op.headers}});assert.equal(r.headers.get('X-Qente-Test-DB'),marca);return r;};
      assert.equal((await consultar('/ventas')).status,401);
      assert.equal((await consultar('/caja/activa',{headers:{Authorization:`Bearer ${token}`}})).status,200);
      assert.equal((await consultar('/caja/abrir',{method:'POST',headers:{Cookie:`qente_sesion=${cookie}`,Origin:'https://otro.invalid','Content-Type':'application/json'},body:'{}'})).status,403);
      assert.equal((await consultar('/ventas',{method:'POST',headers:{Cookie:`qente_sesion=${cookie}`,'Content-Type':'application/json'},body:'{}'})).status,400);
    } finally {await new Promise((resolve)=>h.close(resolve));delete require.cache[moduloDB];}
    db.close(); db=abrirConexion(process.env.DB_PATH);
    assert.equal(crearServicioVentas(db).obtener(p.id).pago,'reembolsado');
    assert.equal(crearServicioCaja(db).detalle(cierre.id).diferencia_centimos,-50);
    console.log(`Caja C OK: sesiones concurrentes, cobros antes/después, vuelto, idempotencia, digitales, cierre, devolución posterior, cancelación/merma, rollback y HTTP autenticado/origen. Base: ${process.env.DB_PATH}`);
  } finally {db.close();}
}
