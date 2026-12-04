'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {PDFDocument}=require('pdf-lib');
async function main() {
  const carpeta=fs.mkdtempSync(path.join(process.env.LOCALAPPDATA,'Temp','opencode','qente-comprobantes-'));
  process.env.NODE_ENV='test';process.env.DB_PATH=path.join(carpeta,'aislada.db');
  let db=new DatabaseSync(process.env.DB_PATH);
  const funciones=()=>{
    db.function('clave_categoria',{deterministic:true},require('../server/migrations/catalogo').claveCategoria);
    require('../server/migrations/presentaciones').registrarFuncionesPresentaciones(db);db.exec('PRAGMA foreign_keys=ON');
  };
  try {
    funciones();require('../server/migrations/base').migrarBase(db);
    db.exec(`INSERT INTO productos(id,nombre,precio,categoria) VALUES(1,'Fixture café',8,'Fixture categoría');
      INSERT INTO insumos(id,nombre,categoria_id,unidad_medida_id,stock_actual,stock_minimo,costo_unitario,estado)
      VALUES(1,'Fixture artículo',1,5,100,0,1,1);`);
    require('../server/migrations/catalogo').migrarCatalogo(db);db.exec("UPDATE productos SET tipo='directo'");
    require('../server/migrations/presentaciones').migrarPresentaciones(db);
    require('../server/migrations/inventario').migrarInventario(db);
    require('../server/migrations/recetas').migrarRecetas(db);
    require('../server/migrations/complementos').migrarComplementos(db);
    require('../server/migrations/ventas').migrarVentas(db);
    require('../server/migrations/caja').migrarCaja(db);
    const migrar=require('../server/migrations/comprobantes-ventas').migrarComprobantesVentas;
    db.exec("CREATE TRIGGER fixture_migracion BEFORE INSERT ON migraciones_qente WHEN NEW.version='QENTE-009-D' BEGIN SELECT RAISE(ABORT,'Fallo migración'); END;");
    assert.throws(()=>migrar(db),/Fallo migración/);
    assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE name='ventas_comprobantes'").get(),undefined);
    db.exec('DROP TRIGGER fixture_migracion');migrar(db);migrar(db);
    // Verifica además el runner completo y su respaldo previo, sin importar db.js.
    db.close();db=require('../server/almacenamiento').abrirAlmacenamiento({produccion:false,dbPath:process.env.DB_PATH});
    const pp=db.prepare('SELECT id FROM presentaciones_producto').get().id;
    const autor={usuario:'Fixture responsable'},clave=()=>({clave_operacion:crypto.randomUUID()});
    require('../server/services/recetas').crearServicioRecetas(db).guardar(pp,{revision_id:null,ingredientes:[{insumo_id:1,cantidad:1,unidad_medida_id:5}]},autor.usuario);
    let caja=require('../server/services/caja').crearServicioCaja(db);
    const ventas=require('../server/services/ventas').crearServicioVentas(db);
    caja.abrir({...clave(),inicial_centimos:0,confirmado:true},autor);
    const datos={...clave(),modalidad:'mesa',mesa:'8',observaciones:'Fixture',
      lineas:[{presentacion_id:pp,cantidad:2}],cobro:{metodo:'Efectivo',recibido_centimos:2000}};
    const p=caja.registrarCobrar(datos,autor);
    assert.equal(p.comprobante.estado,'pendiente');
    const crear=require('../server/services/comprobantes-ventas').crearServicioComprobantesVentas;
    const fallo=crear(db,{generar:async()=>{throw new Error('Fallo PDF');}});
    assert.equal((await fallo.emitir(p.id)).tamano,null);
    assert.equal(ventas.obtener(p.id).pago,'pagado');
    assert.equal(db.prepare('SELECT count(*) n FROM caja_cobros').get().n,1);
    db.prepare('UPDATE presentaciones_producto SET precio_centimos=9999 WHERE id=?').run(pp);
    const s=crear(db),[a,b]=await Promise.all([s.emitir(p.id),s.emitir(p.id)]);
    assert.equal(a.id,b.id);assert.equal(a.estado,'disponible');
    const original=Buffer.from(s.obtener(p.id,true).archivo);
    const pdf=await PDFDocument.load(original);assert.ok(pdf.getPageCount()>0);assert.equal(pdf.getTitle(),`QENTE - ${a.codigo}`);
    assert.deepEqual(Buffer.from((await s.emitir(p.id),s.obtener(p.id,true).archivo)),original);
    assert.equal(ventas.obtener(p.id).items[0].precio_centimos,800);
    assert.throws(()=>db.prepare('UPDATE ventas_comprobantes SET archivo=? WHERE pedido_id=?').run(Buffer.from('alterado'),p.id),/inmutable/);
    assert.throws(()=>db.prepare('DELETE FROM ventas_comprobantes').run(),/borrar/);
    ventas.entregar(p.id,clave(),autor);
    assert.equal(ventas.listar({vista:'historial',usuario:'Fixture',modalidad:'mesa',metodo:'Efectivo'}).total,1);
    assert.equal(ventas.listar({vista:'historial',desde:'1999-01-01',hasta:'1999-12-31'}).total,0);
    assert.throws(()=>ventas.listar({desde:'2026-02-31'}),/Fecha/);
    caja.cancelar(p.id,{...clave(),motivo:'Fixture anulación'},autor);
    assert.equal(s.obtener(p.id).estado,'anulado');assert.deepEqual(Buffer.from(s.obtener(p.id,true).archivo),original);
    caja.devolver(p.id,{...clave(),motivo:'Fixture devolución',confirmado:true},autor);
    // Descarga protegida y contenido original; no arranque operativo.
    const modulo=require.resolve('../server/db');require.cache[modulo]={id:modulo,filename:modulo,loaded:true,exports:{db}};
    const token=crypto.randomBytes(32).toString('hex'),config=require('../server/config');config.adminToken=token;
    const marca=require('../server/seguridad-pruebas').validarBasePruebas(config);
    const express=require('express'),app=express();app.use(express.json());
    app.use((req,res,next)=>{res.set('X-Qente-Test-DB',marca);if(req.get('X-Qente-Test-DB')!==marca)return res.sendStatus(403);next();});
    app.use('/api/admin/ventas',require('../server/middleware/admin').requiereAdmin,require('../server/routes/ventas').crearRouterVentas(db));
    const h=await new Promise((resolve)=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
    try {
      const base=`http://127.0.0.1:${h.address().port}/api/admin/ventas/${p.id}/comprobante`;
      const get=async(sufijo,auth=true,method='GET')=>{
        const r=await fetch(base+sufijo,{method,headers:{'X-Qente-Test-DB':marca,...(auth?{Authorization:`Bearer ${token}`}:{})}});
        assert.equal(r.headers.get('X-Qente-Test-DB'),marca);return r;
      };
      assert.equal((await get('/pdf',false)).status,401);
      const r=await get('/pdf');assert.equal(r.status,200);assert.match(r.headers.get('content-disposition'),/attachment/);
      assert.equal(r.headers.get('content-type'),'application/pdf');assert.deepEqual(Buffer.from(await r.arrayBuffer()),original);
      assert.equal((await get('/emitir',true,'POST')).status,200);
      assert.equal(db.prepare('SELECT count(*) n FROM caja_cobros').get().n,1);
    }finally{await new Promise((resolve)=>h.close(resolve));delete require.cache[modulo];}
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
    db.close();db=new DatabaseSync(process.env.DB_PATH);funciones();
    assert.deepEqual(Buffer.from(crear(db).obtener(p.id,true).archivo),original);
    console.log(`Comprobantes D OK: runner/respaldo, migración/rollback, PDF BLOB, emisión concurrente única, fallo/reintento sin cobrar, snapshots, anulación, historial/filtros, descarga privada y reapertura. Base: ${process.env.DB_PATH}`);
  }finally{db.close();}
}
main().catch((error)=>{console.error(error);process.exitCode=1;});
