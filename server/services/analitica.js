'use strict';
// Una autoridad analítica, sin tablas de estadísticas ni importación de db.js.
const { fallo } = require('./catalogo-util');
const { sumar, multiplicar } = require('./conversiones');
const { disponibilidad } = require('./reservas');
const { crearServicioRecetas } = require('./recetas');
const { crearServicioComplementos } = require('./complementos');
const { ESTADO_STOCK_SQL,resumenStock } = require('./estado-stock');
const DIA=86400000;
const columna=(key,label,tipo='texto')=>({key,label,tipo});
const suma=(filas,key)=>filas.reduce((n,r)=>sumar(n,r[key],false),0);
const conocido=(filas,key)=>filas.every((r)=>r[key]!==null&&Number.isFinite(r[key]))?suma(filas,key):null;
function fecha(v) {
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fallo('Fecha analítica inválida.');
  return v;
}
function filtros(q) {
  const hoy=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const desde=fecha(q.desde||`${hoy.slice(0,7)}-01`),hasta=fecha(q.hasta||hoy);
  if(desde>hasta)fallo('Rango de fechas inválido.');
  if(!['hora','dia','semana','mes','ano'].includes(q.grupo||'dia'))fallo('Agrupación inválida.');
  if(typeof(q.q??'')!=='string'||(q.q??'').length>150)fallo('Búsqueda inválida.');
  if(q.modalidad&&!['mesa','llevar'].includes(q.modalidad))fallo('Modalidad inválida.');
  if(q.metodo&&!['Efectivo','Yape','Plin','Tarjeta'].includes(q.metodo))fallo('Método inválido.');
  if(q.tipo&&!['stock_inicial','saldo_apertura','entrada','salida','ajuste_positivo','ajuste_negativo','merma'].includes(q.tipo))fallo('Tipo de movimiento inválido.');
  for(const k of ['categoria_id','insumo_id'])if(q[k]&&!/^[1-9]\d*$/.test(String(q[k])))fallo('Identificador de filtro inválido.');
  return {...q,desde,hasta,grupo:q.grupo||'dia',q:(q.q||'').trim().toLocaleLowerCase('es-PE')};
}
function diaLima(v) {
  // SQLite histórico datetime es UTC aunque no tenga sufijo.
  if(!v)return '';
  const s=String(v),n=/^\d{4}-\d{2}-\d{2} /.test(s)?s.replace(' ','T')+'Z':s;
  const d=new Date(n);return Number.isFinite(+d)?new Date(+d-5*3600000).toISOString().slice(0,10):'';
}
function periodo(v,f,comercial=false) {const d=comercial?v:diaLima(v);return d>=f.desde&&d<=f.hasta;}
function grupo(v,f,comercial=false) {
  let d=comercial?v:diaLima(v);
  if(f.grupo==='hora')return comercial?`${d} (sin hora)`:new Date(new Date(/^\d{4}-\d{2}-\d{2} /.test(v)?v.replace(' ','T')+'Z':v).getTime()-5*3600000).toISOString().slice(0,13);
  if(f.grupo==='mes')return d.slice(0,7);
  if(f.grupo==='ano')return d.slice(0,4);
  if(f.grupo==='semana') {const n=new Date(d+'T00:00:00Z');n.setUTCDate(n.getUTCDate()-(n.getUTCDay()+6)%7);d=n.toISOString().slice(0,10);}
  return d;
}
function modelo(titulo,columnas,filas,etiqueta,valor,alcance='Todos los registros del filtro; no solo una página.') {
  return {titulo,columnas,filas,total:filas.length,pagina:1,paginas:1,remoto:false,etiqueta,valor,alcance,completo:true};
}
function agrupar(filas,clave,campos) {
  const mapa=new Map();
  for(const r of filas) {
    const k=clave(r);
    if(!mapa.has(k))mapa.set(k,{grupo:k,...Object.fromEntries(campos.map((c)=>[c,0]))});
    const t=mapa.get(k);
    for(const c of campos)t[c]=r[c]===null||t[c]===null?null:sumar(t[c],r[c],false);
  }
  return [...mapa.values()].sort((a,b)=>String(a.grupo).localeCompare(String(b.grupo),'es'));
}
function crearServicioAnalitica(db) {
  const recetas=crearServicioRecetas(db),complementos=crearServicioComplementos(db);
  const todos=(tabla)=>db.prepare(`SELECT * FROM ${tabla}`).all(); // Solo constantes internas.
  function consultar(seccion,q={}) {
    const f=filtros(q),metricas={},modelos=[],notas=[],extras={};
    const metrica=(nombre,valor,tipo='numero',alcance='Todos los registros filtrados.')=>{metricas[nombre]={valor,tipo,alcance};};
    const agregar=(...args)=>modelos.push(modelo(...args));
    const buscar=(r,campos)=>!f.q||campos.some((k)=>String(r[k]??'').toLocaleLowerCase('es-PE').includes(f.q));
    const estados={compras:['pendiente','parcial','recibida','cancelada'],proveedores:['activos','inactivos'],inventario:['en_stock','stock_bajo','sin_stock'],costos:['en_stock','stock_bajo','sin_stock']};
    if(f.estado&&estados[seccion]&&!estados[seccion].includes(f.estado))fallo('Estado analítico inválido.');
    if(seccion==='inventario') {
      const filas=db.prepare(`SELECT i.*,c.nombre categoria,u.abreviatura unidad,${ESTADO_STOCK_SQL} estado_stock FROM insumos i JOIN categorias_insumo c ON c.id=i.categoria_id JOIN unidades_medida u ON u.id=i.unidad_medida_id`).all()
        .map((i)=>({...i,...disponibilidad(db,i),valor:i.costo_unitario===null?null:multiplicar(i.stock_actual,i.costo_unitario,false),
          estado_stock:i.estado_stock}))
        .filter((r)=>buscar(r,['nombre'])&&(!f.estado||r.estado_stock===f.estado)&&(!f.categoria_id||r.categoria_id===Number(f.categoria_id)));
      const activos=filas.filter((r)=>r.estado);
      extras.registros_fuente=filas.length;
      metrica('Total de artículos',filas.length);metrica('Artículos activos',activos.length);metrica('Artículos inactivos',filas.length-activos.length);
      metrica('Disponibles',activos.filter((r)=>r.disponible>0).length);
      metrica('Stock bajo',activos.filter((r)=>r.estado_stock==='stock_bajo').length);metrica('Agotados',activos.filter((r)=>r.estado_stock==='sin_stock').length);
      metrica('Valor de existencias',conocido(activos,'valor'),'moneda','Valoración actual; incompleta si falta costo.');
      agregar('Existencias y reservas actuales',[columna('nombre','Artículo'),columna('categoria','Categoría'),columna('estado','Activo','numero'),columna('stock_actual','Físico','numero'),columna('reservas','Reservas','numero'),columna('disponible','Disponible','numero'),columna('unidad','Base'),columna('costo_unitario','CPP','costo'),columna('valor','Valor','moneda')],filas,'nombre','valor','Estado actual, no saldo histórico por período. No se suman cantidades incompatibles.');
      agregar('Distribución por categoría',[columna('grupo','Categoría'),columna('articulos','Artículos','numero')],agrupar(filas.map((r)=>({...r,articulos:1})),(r)=>r.categoria,['articulos']),'grupo','articulos');
      const ids=new Set(filas.map((r)=>r.id));
      const movimientos=todos('movimientos_inventario').filter((r)=>ids.has(r.insumo_id)&&periodo(r.creado_en,f)&&(!f.tipo||r.tipo===f.tipo));
      agregar('Kardex y movimientos',[columna('creado_en','Fecha UTC'),columna('insumo_id','Artículo ID','numero'),columna('tipo','Tipo'),columna('cantidad_ingresada','Cantidad original','numero'),columna('unidad_ingresada','Unidad original'),columna('cantidad_convertida','Cantidad base','numero'),columna('unidad_base','Base'),columna('stock_anterior','Anterior','numero'),columna('stock_resultante','Resultante','numero'),columna('costo_total','Valor','moneda'),columna('origen','Origen')],movimientos,'creado_en','costo_total');
      agregar('Entradas, salidas y ajustes (operaciones)',[columna('grupo','Tipo'),columna('operaciones','Operaciones','numero')],agrupar(movimientos.map((r)=>({...r,operaciones:1})),(r)=>r.origen==='ventas'?'consumo comercial':r.tipo,['operaciones']),'grupo','operaciones');
    } else if(['compras','proveedores','costos'].includes(seccion)) {
      const cabeceras=todos('compras'),lineas=todos('compra_lineas');
      const proveedorEstados=seccion==='proveedores'?new Map(todos('proveedores').map((r)=>[r.id,r.estado])):null;
      const recepciones=todos('compra_linea_recepciones'),porLinea=new Map(recepciones.map((r)=>[r.linea_id,r]));
      const compras=cabeceras.map((c)=>{
        const ls=lineas.filter((l)=>l.compra_id===c.id),n=ls.filter((l)=>porLinea.has(l.id)).length;
        return {...c,codigo:`CMP-${String(c.id).padStart(6,'0')}`,compra_id:c.id,recibidas:n,lineas:ls.length,importe:c.total_centimos/100,
          progreso:c.estado==='cancelada'?'cancelada':n===ls.length?'recibida':n?'parcial':'pendiente'};
      }).filter((r)=>periodo(r.fecha,f,true)&&buscar(r,['codigo','proveedor_nombre'])&&
        (seccion!=='compras'||!f.estado||r.progreso===f.estado||f.estado==='pendiente'&&r.estado==='pendiente')&&
        (seccion!=='proveedores'||!f.estado||proveedorEstados.get(r.proveedor_id)===(f.estado==='activos'?1:0)));
      const vigentes=compras.filter((r)=>r.estado!=='cancelada'),ids=new Set(vigentes.map((r)=>r.id));
      const articulos=new Map(db.prepare('SELECT id,categoria_id FROM insumos').all().map((r)=>[r.id,r]));
      const categorias=new Map(db.prepare('SELECT id,nombre FROM categorias_insumo').all().map((r)=>[r.id,r.nombre]));
      const detalles=lineas.filter((l)=>ids.has(l.compra_id)&&(!f.insumo_id||l.insumo_id===Number(f.insumo_id))&&(!f.categoria_id||articulos.get(l.insumo_id)?.categoria_id===Number(f.categoria_id)))
        .map((l)=>({...l,importe:l.subtotal_centimos/100,categoria:categorias.get(articulos.get(l.insumo_id)?.categoria_id)||'Sin categoría actual',
          proveedor:vigentes.find((c)=>c.id===l.compra_id).proveedor_nombre,costo_base:l.subtotal_centimos/100/l.cantidad_base,
          referencia:l.precio_referencial_centimos===null?null:l.precio_referencial_centimos/100,precio:l.precio_real_centimos/100,
          recibido_en:porLinea.get(l.id)?.recibido_en??null}));
      if(seccion==='compras') {
        extras.registros_fuente=compras.length;
        metrica('Importe adquirido',suma(vigentes,'importe'),'moneda','Fecha comercial; no acredita recepción ni pago.');
        metrica('Compras registradas',compras.length);
        for(const [n,e] of [['Pendientes','pendiente'],['Recibidas','recibida'],['Parcialmente recibidas','parcial'],['Canceladas','cancelada']])metrica(n,compras.filter((r)=>r.progreso===e).length);
        agregar('Adquisiciones registradas',[columna('codigo','Código'),columna('proveedor_nombre','Proveedor'),columna('fecha','Fecha comercial'),columna('importe','Importe','moneda'),columna('progreso','Estado'),columna('recibidas','Líneas recibidas','numero'),columna('lineas','Líneas','numero')],compras,'codigo','importe');
        agregar('Evolución de adquisiciones',[columna('grupo','Período'),columna('importe','Adquisiciones','moneda')],agrupar(vigentes,(r)=>grupo(r.fecha,f,true),['importe']),'grupo','importe');
        for(const [titulo,key] of [['Compras por proveedor','proveedor'],['Compras por artículo','articulo'],['Compras por categoría actual','categoria'],['Modalidades de adquisición','modalidad']])
          agregar(titulo,[columna('grupo',titulo),columna('importe','Adquisiciones','moneda')],agrupar(detalles,(r)=>r[key]??'No registrada',['importe']),'grupo','importe');
        const recibidas=lineas.filter((l)=>{const r=porLinea.get(l.id);return r&&periodo(r.recibido_en,f);}).map((l)=>({...l,recibido_en:porLinea.get(l.id).recibido_en,importe:l.subtotal_centimos/100}));
        agregar('Recepciones efectivas',[columna('recibido_en','Fecha UTC'),columna('compra_id','Compra','numero'),columna('articulo','Artículo'),columna('cantidad_ingresada','Cantidad','numero'),columna('unidad','Unidad'),columna('importe','Valor recibido','moneda')],recibidas,'recibido_en','importe','Fecha de recepción, independiente de fecha de adquisición. No acredita pago.');
        agregar('Precios reales de adquisición',[columna('articulo','Artículo'),columna('proveedor','Proveedor'),columna('presentacion','Presentación'),columna('precio','Precio real','moneda'),columna('costo_base','Costo por base','costo'),columna('unidad_base','Base')],detalles,'articulo','costo_base');
      } else if(seccion==='proveedores') {
        const ps=todos('proveedores').filter((r)=>buscar(r,['nombre'])&&(!f.estado||r.estado===(f.estado==='activos'?1:0)));
        extras.registros_fuente=ps.length;
        metrica('Proveedores registrados',ps.length);metrica('Proveedores activos',ps.filter((r)=>r.estado).length);
        const usados=new Set(vigentes.map((r)=>r.proveedor_id));metrica('Con compras en el período',usados.size);metrica('Importe adquirido',suma(vigentes,'importe'),'moneda');metrica('Operaciones',vigentes.length);metrica('Artículos abastecidos',new Set(detalles.map((r)=>r.insumo_id)).size);
        const total=suma(vigentes,'importe');
        const filas=ps.map((p)=>{const cs=vigentes.filter((c)=>c.proveedor_id===p.id),ds=detalles.filter((l)=>cs.some((c)=>c.id===l.compra_id)),importe=suma(cs,'importe');
          return {nombre:p.nombre,estado:p.estado?'Activo':'Inactivo',importe,operaciones:cs.length,articulos:new Set(ds.map((r)=>r.insumo_id)).size,participacion:total?importe/total*100:null};});
        agregar('Participación en adquisiciones',[columna('nombre','Proveedor'),columna('estado','Estado actual'),columna('importe','Adquisiciones','moneda'),columna('operaciones','Operaciones','numero'),columna('articulos','Artículos','numero'),columna('participacion','Participación %','numero')],filas,'nombre','importe');
        agregar('Referencial y real (snapshots)',[columna('proveedor','Proveedor'),columna('articulo','Artículo'),columna('presentacion','Presentación'),columna('referencia','Referencial registrado','moneda'),columna('precio','Real','moneda'),columna('costo_base','Real por base','costo'),columna('unidad_base','Base')],detalles,'proveedor','costo_base','Comparar el mismo artículo/base. La referencia es la guardada al comprar, nunca la oferta actual.');
        const tiempos=detalles.filter((r)=>r.recibido_en).map((r)=>({...r,dias:(Date.parse(r.recibido_en)-Date.parse(cabeceras.find((c)=>c.id===r.compra_id).creado_en))/DIA}));
        agregar('Intervalo registro–recepción verificable',[columna('proveedor','Proveedor'),columna('articulo','Artículo'),columna('recibido_en','Recepción UTC'),columna('dias','Días transcurridos','numero')],tiempos,'proveedor','dias','Intervalo administrativo observado, no promesa ni medición de transporte.');
      } else {
        const actuales=db.prepare('SELECT id,nombre,costo_unitario FROM insumos').all().filter((r)=>buscar(r,['nombre'])&&(!f.insumo_id||r.id===Number(f.insumo_id)));
        const hist=[...db.prepare(`SELECT v.*,c.recibido_en fecha,c.proveedor_nombre proveedor,c.id compra_id FROM recepciones_compra v JOIN compras c ON c.id=v.compra_id`).all(),
          ...db.prepare(`SELECT v.*,e.recibido_en fecha,c.proveedor_nombre proveedor,c.id compra_id FROM compra_recepcion_valoraciones v JOIN compra_recepcion_eventos e ON e.id=v.evento_id JOIN compras c ON c.id=e.compra_id`).all()]
          .filter((r)=>periodo(r.fecha,f)&&actuales.some((i)=>i.id===r.insumo_id)).map((r)=>({...r,articulo:actuales.find((i)=>i.id===r.insumo_id).nombre,
            variacion:r.costo_anterior===null?null:r.costo_resultante-r.costo_anterior,porcentaje:r.costo_anterior===null||r.costo_anterior===0?null:(r.costo_resultante-r.costo_anterior)/r.costo_anterior*100}));
        for(const [nombre,key] of [['Costo promedio unitario actual','costo_unitario']])metrica(nombre,actuales.length===1?actuales[0][key]:null,'costo','Solo calculable para un artículo seleccionado; no se promedian bases incompatibles.');
        extras.registros_fuente=hist.length;
        const ultimo=actuales.length===1?[...hist].sort((a,b)=>b.fecha.localeCompare(a.fecha))[0]:null;
        for(const [nombre,key,tipo] of [['Costo promedio anterior','costo_anterior','costo'],['Variación absoluta','variacion','costo'],['Variación porcentual','porcentaje','numero'],['Precio real de adquisición','costo_adquisicion','costo']])
          metrica(nombre,ultimo?.[key]??null,tipo,'Última evidencia del período para un único artículo; sin evidencia no se inventa un costo.');
        agregar('Evolución del costo promedio',[columna('fecha','Fecha UTC'),columna('articulo','Artículo actual'),columna('compra_id','Compra','numero'),columna('proveedor','Proveedor snapshot'),columna('cantidad','Cantidad recibida','numero'),columna('unidad_base','Base histórica'),columna('costo_adquisicion','Costo real por base','costo'),columna('costo_anterior','CPP anterior','costo'),columna('costo_resultante','CPP resultante','costo'),columna('variacion','Variación','costo'),columna('porcentaje','Variación %','numero')],hist.sort((a,b)=>a.fecha.localeCompare(b.fecha)),'fecha','costo_resultante','Solo evidencia histórica guardada; sin reconstruir costos ausentes. No comparar bases distintas.');
        agregar('Costos actuales',[columna('nombre','Artículo'),columna('costo_unitario','CPP actual','costo')],actuales,'nombre','costo_unitario','Estado actual, no historial.');
      }
    } else if(seccion==='mermas') {
      const filas=db.prepare(`SELECT m.*,i.nombre articulo,i.categoria_id,c.nombre categoria FROM movimientos_inventario m JOIN insumos i ON i.id=m.insumo_id JOIN categorias_insumo c ON c.id=i.categoria_id WHERE m.tipo='merma'`).all()
        .filter((r)=>periodo(r.creado_en,f)&&buscar(r,['articulo','motivo'])&&(!f.categoria_id||r.categoria_id===Number(f.categoria_id)));
      metrica('Operaciones de merma',filas.length);metrica('Pérdidas conocidas',suma(filas.filter((r)=>r.costo_total!==null),'costo_total'),'moneda','Subtotal conocido; no incluye costos desconocidos.');
      extras.registros_fuente=filas.length;
      metrica('Operaciones con costo desconocido',filas.filter((r)=>r.costo_total===null).length);
      agregar('Detalle de mermas',[columna('creado_en','Fecha UTC'),columna('articulo','Artículo'),columna('cantidad_ingresada','Cantidad','numero'),columna('unidad_ingresada','Unidad'),columna('motivo','Motivo'),columna('costo_unitario','Costo aplicado','costo'),columna('costo_total','Pérdida','moneda'),columna('origen','Origen'),columna('observacion','Detalle')],filas,'articulo','costo_total');
      for(const [titulo,key] of [['Mermas por artículo','articulo'],['Mermas por categoría actual','categoria'],['Mermas por motivo','motivo'],['Evolución de pérdidas',null]])
        agregar(titulo,[columna('grupo',titulo),columna('costo_total','Pérdida (incompleta si falta costo)','moneda')],agrupar(filas,(r)=>key?r[key]:grupo(r.creado_en,f),['costo_total']),'grupo','costo_total');
    } else if(seccion==='productos') {
      const productos=todos('productos'),pps=todos('presentaciones_producto');
      const filas=pps.map((p)=>{
        const producto=productos.find((r)=>r.id===p.producto_id),r=recetas.obtener(p.id);
        const comp=complementos.resolver(r.categoria_id,1),solapa=comp.some((c)=>r.ingredientes.some((i)=>i.insumo_id===c.insumo_id));
        const servicio=comp.some((c)=>c.errores.length)?null:conocido(comp,'costo');
        const costo=r.estado_configuracion!=='configurada'||solapa||servicio===null||r.costo_total===null?null:sumar(r.costo_total,servicio,false);
        return {producto_id:r.producto_id,producto:r.producto,presentacion:r.presentacion,tipo:r.tipo,activo:producto.estado&&p.estado?1:0,categoria_id:r.categoria_id,categoria:r.categoria,configuracion:r.estado_configuracion,
          precio:p.precio_centimos/100,preparacion:r.costo_total,complementos:servicio,relaciones:comp.length,costo,margen:costo===null||p.precio_centimos===0?null:(p.precio_centimos/100-costo)/(p.precio_centimos/100)*100};
      }).filter((r)=>buscar(r,['producto','presentacion'])&&(!f.categoria_id||r.categoria_id===Number(f.categoria_id)));
      metrica('Productos activos',new Set(filas.filter((r)=>r.activo).map((r)=>r.producto_id)).size);metrica('Presentaciones comerciales',filas.length);
      extras.registros_fuente=filas.length;
      metrica('Recetas configuradas',filas.filter((r)=>r.tipo==='preparado'&&r.configuracion==='configurada').length);
      metrica('Composiciones pendientes',filas.filter((r)=>r.configuracion!=='configurada').length);
      metrica('Costo de preparación estimado',null,'moneda','Por presentación; no suma capacidades incompatibles.');metrica('Costo de complementos estimado',null,'moneda','Por presentación; consultar tabla.');
      agregar('Productos, composiciones y márgenes estimados',[columna('producto','Producto'),columna('presentacion','Presentación'),columna('tipo','Tipo'),columna('categoria','Categoría'),columna('activo','Activo','numero'),columna('configuracion','Composición'),columna('relaciones','Complementos configurados','numero'),columna('preparacion','Preparación/directo','costo'),columna('complementos','Complementos','costo'),columna('costo','Costo estimado completo','costo'),columna('precio','Precio comercial','moneda'),columna('margen','Margen estimado %','numero')],filas,'producto','margen','Estimaciones actuales, no rentabilidad histórica. Solapamiento/configuración inválida: costo incompleto.');
    } else if(['ventas','rentabilidad','caja','resumen','dashboard'].includes(seccion)) {
      if(['resumen','dashboard'].includes(seccion)) {
        const comunes={...q,comparar:'false'};
        const v=consultar('ventas',comunes),r=consultar('rentabilidad',comunes),c=consultar('caja',comunes),
          a=consultar('compras',comunes),i=consultar('inventario',comunes),m=consultar('mermas',comunes);
        Object.assign(metricas,v.metricas,r.metricas,c.metricas,m.metricas);
        extras.registros_fuente=v.registros_fuente+c.registros_fuente+a.registros_fuente+i.registros_fuente+m.registros_fuente;
        metricas.Ventas=v.metricas['Importe de ventas'];metricas.Cobros=c.metricas['Cobros totales'];
        metricas.Compras=a.metricas['Importe adquirido'];metricas['Costo de ventas']=r.metricas['Costo histórico de ventas'];
        metricas['Ganancia bruta']=r.metricas['Ganancia bruta histórica'];metricas['Margen bruto']=r.metricas['Margen bruto histórico'];
        metricas['Valor del inventario']=i.metricas['Valor de existencias'];metricas.Mermas=m.metricas['Pérdidas conocidas'];
        modelos.push(r.modelos[0],a.modelos.find((r)=>r.titulo==='Evolución de adquisiciones'),v.modelos.find((r)=>r.titulo==='Productos vendidos'),r.modelos.find((r)=>r.titulo==='Rentabilidad por producto'),v.modelos.find((r)=>r.titulo==='Ventas por categoría'),v.modelos.find((r)=>r.titulo==='Ventas por horario'),c.modelos.find((r)=>r.titulo==='Métodos de pago'));
        modelos.push(v.modelos.find((r)=>r.titulo==='Evolución de ventas'),{...r.modelos[0],titulo:'Evolución del costo histórico de ventas',valor:'costo'});
        notas.push('Venta por fecha de finalización comercial, cobro por fecha efectiva. Compras no son gastos de venta. Sin utilidad neta.');
        if(seccion==='dashboard') {
          const stock=resumenStock(db),compras=require('./compras').crearServicioCompras(db).resumen();
          const pedidos=require('./ventas').crearServicioVentas(db).resumen(),caja=require('./caja').crearServicioCaja(db).activa();
          metricas['Pedidos por cobrar']={valor:pedidos.por_cobrar,tipo:'numero',alcance:'Estado operativo actual.'};
          metricas['Estado de caja']={valor:caja?'Abierta':'Sin sesión',tipo:'texto',alcance:'Estado operativo actual; no horario laboral.'};
          const devoluciones=db.prepare("SELECT count(*) n FROM ventas_pedidos WHERE entrega='cancelado' AND pago='devolucion_pendiente'").get().n;
          const hoy=diaLima(new Date().toISOString()),desde=new Date(Date.parse(hoy)-6*DIA).toISOString().slice(0,10);
          const recientes=consultar('mermas',{desde,hasta:hoy}).metricas['Operaciones de merma'].valor;
          extras.operacion=[['Artículos con stock bajo',stock.indicadores.stock_bajo,'inventario'],
            ['Artículos agotados',stock.indicadores.sin_stock,'inventario'],['Compras pendientes',compras.pendientes,'compras'],
            ['Líneas por recibir',compras.lineas_pendientes,'compras'],['Pedidos por entregar',pedidos.por_entregar,'ventas'],
            ['Pedidos por cobrar',pedidos.por_cobrar,'ventas'],['Devoluciones pendientes',devoluciones,'ventas'],
            ['Estado de caja',caja?'Abierta':'Sin sesión','ventas'],['Mermas últimos siete días',recientes,'mermas']];
          extras.alertas=stock.alertas;
          extras.stock=modelo('Estado operativo del inventario actual',[columna('estado','Estado'),columna('articulos','Artículos','numero')],
            [['Suficiente',stock.indicadores.en_stock],['Bajo',stock.indicadores.stock_bajo],['Agotado',stock.indicadores.sin_stock]].map(([estado,articulos])=>({estado,articulos})),'estado','articulos','Misma fuente operativa de Inventario; no suma unidades físicas.');
        }
      } else {
        const pedidos=todos('ventas_pedidos'),lineas=todos('ventas_lineas');
        const componentes=db.prepare(`SELECT c.*,v.costo_total,v.costo_unitario FROM ventas_composicion c LEFT JOIN ventas_consumos v ON v.composicion_id=c.id`).all();
        const coincide=(p)=>buscar(p,['codigo','usuario'])||(!f.q?true:lineas.some((l)=>l.pedido_id===p.id&&buscar(l,['producto','presentacion'])));
        const reconocidas=pedidos.filter((p)=>p.entrega==='entregado'&&p.pago==='pagado'&&p.finalizado_en&&periodo(p.finalizado_en,f)&&coincide(p)&&(!f.modalidad||p.modalidad===f.modalidad));
        const ids=new Set(reconocidas.map((p)=>p.id));
        const vendidas=lineas.filter((l)=>ids.has(l.pedido_id)).map((l)=>{
          const cs=componentes.filter((c)=>c.linea_id===l.id),costo=cs.length?conocido(cs,'costo_total'):null;
          const venta=l.subtotal_centimos/100;
          return {...l,venta,costo,ganancia:costo===null?null:venta-costo,
            preparacion:conocido(cs.filter((c)=>c.origen==='preparacion'),'costo_total'),
            directo:conocido(cs.filter((c)=>c.origen==='venta_directa'),'costo_total'),
            complemento:conocido(cs.filter((c)=>c.origen==='complemento'),'costo_total'),
            finalizado_en:reconocidas.find((p)=>p.id===l.pedido_id).finalizado_en};
        });
        const total=suma(vendidas,'venta'),costo=conocido(vendidas,'costo'),ganancia=costo===null?null:total-costo;
        if(seccion==='ventas') {
          extras.registros_fuente=reconocidas.length;
          const operacion=require('./ventas').crearServicioVentas(db).resumen();
          metrica('Importe de ventas',total,'moneda','Ventas vigentes finalizadas en el período; canceladas excluidas.');
          metrica('Ventas finalizadas',reconocidas.length);metrica('Ticket promedio',reconocidas.length?total/reconocidas.length:null,'moneda','Sin ventas el promedio no es cero.');
          metrica('Unidades vendidas',suma(vendidas,'cantidad'));
          metrica('Pendientes de cobro',operacion.por_cobrar,'numero','Estado operativo actual, no filtrado por período.');
          metrica('Pedidos actuales',operacion.actuales,'numero','Estado operativo actual.');metrica('Pedidos por entregar',operacion.por_entregar,'numero','Estado operativo actual.');
          metrica('Pedidos cancelados',pedidos.filter((p)=>p.cancelado_en&&periodo(p.cancelado_en,f)&&coincide(p)).length);
          agregar('Ventas finalizadas',[columna('codigo','Código'),columna('finalizado_en','Finalización UTC'),columna('modalidad','Modalidad'),columna('usuario','Responsable'),columna('importe','Venta neta vigente','moneda')],reconocidas.map((p)=>({...p,importe:p.total_centimos/100})),'codigo','importe');
          agregar('Evolución de ventas',[columna('grupo','Período'),columna('venta','Ventas','moneda')],agrupar(vendidas,(r)=>grupo(r.finalizado_en,f),['venta']),'grupo','venta');
          for(const [titulo,key] of [['Productos vendidos','producto'],['Presentaciones vendidas','presentacion'],['Ventas por categoría','categoria']])
            agregar(titulo,[columna('grupo',titulo),columna('cantidad','Unidades','numero'),columna('venta','Ventas','moneda')],agrupar(vendidas,(r)=>key==='presentacion'?`${r.producto} / ${r.presentacion}`:r[key],['cantidad','venta']).sort((a,b)=>b.cantidad-a.cantidad),'grupo',key==='categoria'?'venta':'cantidad');
          agregar('Ventas por modalidad',[columna('grupo','Modalidad'),columna('importe','Ventas','moneda')],agrupar(reconocidas.map((p)=>({...p,importe:p.total_centimos/100})),(p)=>p.modalidad,['importe']),'grupo','importe');
          agregar('Ventas por horario',[columna('grupo','Hora Perú'),columna('venta','Ventas','moneda')],agrupar(vendidas,(r)=>grupo(r.finalizado_en,{grupo:'hora'}).slice(-2),['venta']),'grupo','venta','Hora de finalización comercial, no hora de entrega ni de cobro.');
          agregar('Cancelaciones',[columna('codigo','Código'),columna('cancelado_en','Cancelación UTC'),columna('importe','Importe anulado','moneda'),columna('pago','Situación económica')],pedidos.filter((p)=>p.cancelado_en&&periodo(p.cancelado_en,f)&&coincide(p)).map((p)=>({...p,importe:p.total_centimos/100})),'codigo','importe');
          const devoluciones=db.prepare(`SELECT d.*,c.pedido_id,c.importe_centimos,c.metodo,p.codigo FROM caja_devoluciones d JOIN caja_cobros c ON c.id=d.cobro_id JOIN ventas_pedidos p ON p.id=c.pedido_id`).all().filter((r)=>periodo(r.creado_en,f)&&buscar(r,['codigo','usuario']));
          agregar('Devoluciones efectivas',[columna('codigo','Pedido'),columna('creado_en','Fecha UTC'),columna('metodo','Método'),columna('importe','Devuelto','moneda')],devoluciones.map((r)=>({...r,importe:r.importe_centimos/100})),'codigo','importe');
        } else if(seccion==='rentabilidad') {
          extras.registros_fuente=reconocidas.length;
          metrica('Ventas reconocidas',total,'moneda');metrica('Costo histórico de ventas',costo,'moneda','Costos capturados en entrega de las ventas reconocidas; NULL si falta alguno.');
          metrica('Ganancia bruta histórica',ganancia,'moneda');metrica('Margen bruto histórico',ganancia===null||total===0?null:ganancia/total*100);
          notas.push('Estimaciones actuales en Productos y recetas; esta sección usa exclusivamente costos históricos. No es utilidad neta.');
          const series=agrupar(vendidas,(r)=>grupo(r.finalizado_en,f),['venta','costo','ganancia']);
          agregar('Evolución económica: ventas / costo de ventas / ganancia bruta',[columna('grupo','Período'),columna('venta','Ventas','moneda'),columna('costo','Costo histórico','moneda'),columna('ganancia','Ganancia bruta','moneda')],series,'grupo','ganancia','Mismo período/ventas/costos históricos. NULL indica rentabilidad incompleta; sin utilidad neta.');
          for(const [titulo,key] of [['Rentabilidad por producto','producto'],['Rentabilidad por presentación','presentacion'],['Rentabilidad por categoría','categoria']]) {
            const rows=agrupar(vendidas,(r)=>key==='presentacion'?`${r.producto} / ${r.presentacion}`:r[key],['venta','costo','ganancia','preparacion','directo','complemento'])
              .map((r)=>({...r,margen:r.ganancia===null||r.venta===0?null:r.ganancia/r.venta*100}));
            agregar(titulo,[columna('grupo',titulo),columna('venta','Ventas','moneda'),columna('costo','Costo','moneda'),columna('ganancia','Contribución bruta','moneda'),columna('margen','Margen %','numero'),columna('preparacion','Preparación','costo'),columna('directo','Venta directa','costo'),columna('complemento','Complementos','costo')],rows.sort((a,b)=>(b.ganancia??-Infinity)-(a.ganancia??-Infinity)),'grupo','ganancia');
          }
          const canceladas=pedidos.filter((p)=>p.entrega==='cancelado'&&p.entregado_en&&periodo(p.cancelado_en,f));
          const perdidas=canceladas.map((p)=>({...p,costo:conocido(componentes.filter((c)=>c.pedido_id===p.id),'costo_total')}));
          agregar('Consumo conservado de operaciones anuladas',[columna('codigo','Pedido'),columna('cancelado_en','Cancelación UTC'),columna('costo','Pérdida de consumo histórico','moneda')],perdidas,'codigo','costo','No es costo de una venta vigente ni una merma adicional. Se muestra separado; devoluciones no vuelven a restar ventas ya anuladas.');
        } else {
          const ms=todos('caja_movimientos').filter((r)=>periodo(r.creado_en,f)&&buscar(r,['motivo','usuario'])&&(!f.metodo||r.metodo===f.metodo));
          extras.registros_fuente=ms.length;
          const cobros=ms.filter((r)=>r.tipo==='cobro'),devoluciones=ms.filter((r)=>r.tipo==='devolucion');
          const sumarTipo=(tipo,metodo)=>ms.filter((r)=>r.tipo===tipo&&(!metodo||r.metodo===metodo)).reduce((n,r)=>n+r.importe_centimos,0)/100;
          metrica('Cobros totales',sumarTipo('cobro'),'moneda','Cobros brutos efectivos; devoluciones mostradas separadamente.');
          metrica('Ingresos efectivos',sumarTipo('cobro','Efectivo')+sumarTipo('ingreso','Efectivo'),'moneda','Cobros y manuales de efectivo; no apertura.');
          metrica('Egresos efectivos',sumarTipo('egreso','Efectivo'),'moneda');metrica('Devoluciones',sumarTipo('devolucion'),'moneda');
          const sesion=require('./caja').crearServicioCaja(db).activa();
          metrica('Saldo esperado',sesion?sesion.esperado_actual_centimos/100:null,'moneda','Sesión activa actual; no saldo histórico del filtro.');
          metrica('Aperturas',ms.filter((r)=>r.tipo==='apertura').length);metrica('Cierres',ms.filter((r)=>r.tipo==='cierre').length);
          const ss=todos('caja_sesiones').filter((r)=>periodo(r.abierto_en,f)||r.cerrado_en&&periodo(r.cerrado_en,f));
          const cerradas=ss.filter((r)=>r.cerrado_en&&periodo(r.cerrado_en,f));
          metrica('Diferencias de caja',cerradas.reduce((n,r)=>n+r.diferencia_centimos,0)/100,'moneda','Sesiones cerradas en el período.');
          agregar('Movimientos financieros',[columna('creado_en','Fecha UTC'),columna('sesion_id','Sesión','numero'),columna('tipo','Tipo'),columna('metodo','Método'),columna('importe','Importe','moneda'),columna('motivo','Motivo'),columna('usuario','Responsable')],ms.map((r)=>({...r,importe:r.importe_centimos/100})),'creado_en','importe','Cada movimiento una vez. Apertura/cierre no son ingreso/egreso comercial.');
          agregar('Métodos de pago',[columna('grupo','Método'),columna('cobros','Cobros','moneda'),columna('devoluciones','Devoluciones','moneda'),columna('neto','Cobrado neto','moneda')],['Efectivo','Yape','Plin','Tarjeta'].map((m)=>({grupo:m,cobros:sumarTipo('cobro',m),devoluciones:sumarTipo('devolucion',m),neto:sumarTipo('cobro',m)-sumarTipo('devolucion',m)})),'grupo','neto');
          agregar('Evolución de cobros',[columna('grupo','Período'),columna('importe','Cobros','moneda')],agrupar(cobros.map((r)=>({...r,importe:r.importe_centimos/100})),(r)=>grupo(r.creado_en,f),['importe']),'grupo','importe');
          agregar('Sesiones de caja',[columna('codigo','Sesión'),columna('abierto_en','Apertura UTC'),columna('cerrado_en','Cierre UTC'),columna('inicial','Inicial','moneda'),columna('esperado','Esperado','moneda'),columna('declarado','Declarado','moneda'),columna('diferencia','Diferencia','moneda'),columna('abierto_por','Responsable apertura'),columna('cerrado_por','Responsable cierre')],ss.map((r)=>({...r,inicial:r.inicial_centimos/100,esperado:r.esperado_centimos===null?null:r.esperado_centimos/100,declarado:r.declarado_centimos===null?null:r.declarado_centimos/100,diferencia:r.diferencia_centimos===null?null:r.diferencia_centimos/100})),'codigo','diferencia');
        }
      }
    } else fallo('Sección analítica no disponible.',{},404);
    if(q.comparar===true||q.comparar==='true') {
      const a=Date.parse(f.desde),dias=Math.round((Date.parse(f.hasta)-a)/DIA)+1;
      const anterior={...q,comparar:'false',desde:new Date(a-dias*DIA).toISOString().slice(0,10),hasta:new Date(a-DIA).toISOString().slice(0,10)};
      const prev=consultar(seccion,anterior);
      for(const [nombre,m] of Object.entries(metricas)) {
        const p=prev.metricas[nombre]?.valor;
        const actual=/actual|por presentación|único artículo|seleccionado/i.test(m.alcance);
        m.anterior=actual?null:p;
        m.variacion=actual||!Number.isFinite(p)||!Number.isFinite(m.valor)||p===0?null:(m.valor-p)/Math.abs(p)*100;
        m.comparacion=actual?'No aplica a estado actual':p===0?'Base anterior cero; sin porcentaje':m.variacion===null?'Información insuficiente':null;
      }
    }
    return {seccion,filtros:f,metricas,modelos,catalogos:{categorias:db.prepare(`SELECT id,nombre FROM ${seccion==='productos'?'categorias_producto':'categorias_insumo'} ORDER BY nombre`).all()},
      ...extras,estado_datos:extras.registros_fuente===0?'sin_registros':Object.values(metricas).some((m)=>m.valor===null)?'incompleta':'disponible',
      fuente:'Servicios analíticos compartidos · datos persistentes reales.',notas,
      generado_en:new Date().toISOString(),zona_horaria:'America/Lima'};
  }
  return {consultar:(seccion,q={})=>{
    db.exec('BEGIN');
    try {const r=consultar(seccion,q);db.exec('COMMIT');return r;}
    catch(error){db.exec('ROLLBACK');throw error;}
  }};
}
module.exports={crearServicioAnalitica,filtros,periodo,grupo,agrupar,modelo,columna,conocido};
