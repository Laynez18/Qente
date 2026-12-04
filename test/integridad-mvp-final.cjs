'use strict';
// Sólo integridad/persistencia/seguridad. Nunca abre la base operativa ni usa navegador.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
async function main() {
  const carpeta = fs.mkdtempSync(path.join(process.env.LOCALAPPDATA,'Temp','opencode','qente-mvp-final-'));
  process.env.NODE_ENV='test'; process.env.DB_PATH=path.join(carpeta,'aislada.db');
  let db = new DatabaseSync(process.env.DB_PATH);
  try {
    require('../server/migrations/base').migrarBase(db);
    db.exec(`INSERT INTO productos(id,nombre,precio,categoria) VALUES(1,'Fixture',8,'Fixture');
      INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario,estado)
      VALUES(1,'Fixture artículo',1,5,100,5,1,1);`);
    db.close(); db=require('../server/almacenamiento').abrirAlmacenamiento({produccion:false,dbPath:process.env.DB_PATH});
    require('../server/migrations/notificaciones').migrarNotificaciones(db); // Idempotencia.
    db.exec("UPDATE productos SET tipo='directo'");
    const servicio=()=>require('../server/services/notificaciones').crearServicioNotificaciones(db);
    let n=servicio(), lista=n.listar('admin:1');
    const inicial=require('../server/services/analitica').crearServicioAnalitica(db);
    assert.equal(inicial.consultar('ventas').estado_datos,'sin_registros');
    assert.equal(inicial.consultarPanel('economia').estado_datos,'sin_registros');
    assert.ok(lista.datos.some((r)=>r.tipo==='composicion_invalida'));
    assert.equal(n.listar('admin:1').total,lista.total);
    n.leer('admin:1','todas');
    assert.equal(n.listar('admin:1').no_leidas,0);
    assert.ok(n.listar('admin:2').no_leidas>0);
    assert.ok(n.activas().some((r)=>r.tipo==='composicion_invalida')); // Leída != resuelta.
    const pp=db.prepare('SELECT id FROM presentaciones_producto').get().id, autor={usuario:'Fixture'}, clave=()=>({clave_operacion:crypto.randomUUID()});
    require('../server/services/recetas').crearServicioRecetas(db).guardar(pp,{revision_id:null,ingredientes:[{insumo_id:1,cantidad:2,unidad_medida_id:5}]},autor.usuario);
    n.sincronizar(); assert.ok(n.listar('admin:1').datos.find((r)=>r.tipo==='composicion_invalida').resuelta_en);
    const mov = (tipo,cantidad)=>require('../server/services/movimientos').registrar(db,{...clave(),insumo_id:1,tipo,cantidad,unidad_medida_id:5,motivo:'Fixture'},autor,'inventario');
    mov('salida',100);
    db.exec("CREATE TRIGGER fixture_notificacion_fallo BEFORE INSERT ON notificaciones BEGIN SELECT RAISE(ABORT,'Fixture rollback'); END");
    assert.throws(()=>n.sincronizar(),/Fixture rollback/);
    db.exec('DROP TRIGGER fixture_notificacion_fallo');
    n.sincronizar();
    const agotado=n.listar('admin:1').datos.find((r)=>r.tipo==='sin_stock');
    assert.equal(agotado.prioridad,'critica'); n.leer('admin:1',agotado.id);
    assert.equal(n.listar('admin:1').datos.find((r)=>r.id===agotado.id).resuelta_en,null);
    mov('entrada',2); n.sincronizar();
    assert.ok(n.activas().some((r)=>r.tipo==='stock_bajo'));
    assert.ok(!n.activas().some((r)=>r.tipo==='sin_stock'));
    mov('entrada',98); n.sincronizar();
    assert.equal(n.listar('admin:1').datos.filter((r)=>r.tipo==='recuperacion').length,1);
    const total=n.listar('admin:1').total; n.sincronizar(); assert.equal(n.listar('admin:1').total,total);
    mov('salida',100); n.sincronizar();
    assert.equal(n.listar('admin:1').datos.filter((r)=>r.tipo==='sin_stock').length,2); // Nueva ocurrencia.
    mov('entrada',100); n.sincronizar();
    db.exec("INSERT INTO proveedores(id,nombre,presencial,domicilio,en_linea) VALUES(1,'Fixture',1,0,0)");
    const compras=require('../server/services/compras').crearServicioCompras(db);
    const c=compras.guardar(null,{...clave(),proveedor_id:1,fecha:new Date().toISOString().slice(0,10),
      lineas:[{insumo_id:1,presentacion:'Unidad',contenido:1,unidad_medida_id:5,cantidad:10,precio_real:2,modalidad:'presencial'}]},autor);
    n.sincronizar(); assert.ok(n.activas().some((r)=>r.tipo==='compra_pendiente'));
    compras.recibir(c.id,{...clave(),version:c.version,lineas:c.lineas.map((l)=>l.id)},autor);
    n.sincronizar(); assert.ok(!n.activas().some((r)=>r.tipo==='compra_pendiente'));
    const caja=require('../server/services/caja').crearServicioCaja(db), ventas=require('../server/services/ventas').crearServicioVentas(db);
    // Fixture histórica explícita y aislada; no altera sesiones existentes.
    db.prepare(`INSERT INTO caja_sesiones(codigo,abierto_por,abierto_en,inicial_centimos,observacion_apertura) VALUES('FIX-ANTERIOR','Fixture','2020-01-01T12:00:00Z',1000,'Fixture')`).run();
    n.sincronizar(); assert.ok(n.activas().some((r)=>r.tipo==='caja_anterior'));
    const p=ventas.registrar({...clave(),modalidad:'llevar',lineas:[{presentacion_id:pp,cantidad:1}]},autor);
    n.sincronizar(); assert.ok(n.activas().some((r)=>r.tipo==='pedido_pendiente'));
    ventas.entregar(p.id,clave(),autor); n.sincronizar();
    assert.ok(n.activas().some((r)=>r.tipo==='pedido_sin_cobrar'));
    caja.cobrar(p.id,{...clave(),metodo:'Yape'},autor); n.sincronizar();
    assert.ok(!n.activas().some((r)=>r.tipo==='pedido_sin_cobrar'));
    caja.cerrar(caja.activa().id,{...clave(),declarado_centimos:900,confirmado:true,observacion:'Fixture diferencia'},autor);
    n.sincronizar(); assert.ok(n.activas().some((r)=>r.tipo==='caja_diferencia'));
    assert.ok(!n.activas().some((r)=>r.tipo==='caja_anterior'));
    const analitica=require('../server/services/analitica').crearServicioAnalitica(db), rango={desde:'2000-01-01',hasta:'2099-12-31'};
    const rep=analitica.consultar('rentabilidad',rango), dash=analitica.consultarPanel('economia',rango);
    assert.equal(rep.metricas['Ganancia bruta histórica'].valor,dash.metricas.ganancia);
    assert.deepEqual(analitica.consultarPanel('operacion').alertas,n.activas());
    assert.throws(()=>n.leer('admin:1',0));
    n.leer('admin:1','todas');
    const totalFinal=n.listar('admin:1').total;
    db.close(); db=require('../server/almacenamiento').abrirAlmacenamiento({produccion:false,dbPath:process.env.DB_PATH}); n=servicio();
    assert.equal(n.listar('admin:1').total,totalFinal); assert.equal(n.listar('admin:1').no_leidas,0);
    // HTTP privado y rechazo de CSRF sobre la conexión temporal, sin servidor operativo.
    const modulo=require.resolve('../server/db'); require.cache[modulo]={id:modulo,filename:modulo,loaded:true,exports:{db}};
    const token=crypto.randomBytes(32).toString('hex'), sesion=crypto.randomBytes(32).toString('hex');
    require('../server/config').adminToken=token;
    db.prepare("INSERT INTO administradores(id,usuario,password_hash,salt) VALUES(1,'Fixture','fixture','fixture')").run();
    db.prepare('INSERT INTO sesiones_admin(token_hash,administrador_id,expira_en) VALUES(?,?,?)')
      .run(crypto.createHash('sha256').update(sesion).digest('hex'),1,Date.now()+60000);
    const marca=require('../server/seguridad-pruebas').validarBasePruebas(require('../server/config'));
    const express=require('express'),app=express(); app.use(express.json());
    app.use((req,res,next)=>{res.set('X-Qente-Test-DB',marca);if(req.get('X-Qente-Test-DB')!==marca)return res.sendStatus(403);next();});
    app.use('/api/admin/notificaciones',require('../server/middleware/admin').requiereAdmin,require('../server/routes/notificaciones').crearRouterNotificaciones(db));
    const h=await new Promise((resolve)=>{const servidor=app.listen(0,'127.0.0.1',()=>resolve(servidor));});
    try {
      const url=`http://127.0.0.1:${h.address().port}/api/admin/notificaciones`, headers={'X-Qente-Test-DB':marca,Authorization:`Bearer ${token}`};
      assert.equal((await fetch(url,{headers:{'X-Qente-Test-DB':marca}})).status,401);
      const r=await fetch(url,{headers}); assert.equal(r.status,200); assert.equal(r.headers.get('X-Qente-Test-DB'),marca);
      assert.equal((await fetch(url+'?pagina=-1',{headers})).status,400);
      assert.equal((await fetch(url+'/todas/leer',{method:'POST',headers})).status,200);
      assert.equal((await fetch(url+'/todas/leer',{method:'POST',headers:{'X-Qente-Test-DB':marca,Cookie:`qente_sesion=${sesion}`,Origin:'https://origen-ajeno.invalid'}})).status,403);
    } finally {await new Promise((resolve)=>h.close(resolve)); delete require.cache[modulo];}
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
    console.log('MVP-FINAL OK: migración idempotente, nueve acontecimientos, resolución/lectura separadas, recurrencia sin duplicados, lectura por administrador persistente y coherencia Dashboard.');
  } finally { db.close(); }
}
main().catch((error)=>{console.error(error);process.exitCode=1;});
