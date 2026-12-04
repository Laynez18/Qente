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
  if(!['hora','dia','semana','mes','trimestre','ano'].includes(q.grupo||'dia'))fallo('Agrupación inválida.');
  if(typeof(q.q??'')!=='string'||(q.q??'').length>150)fallo('Búsqueda inválida.');
  if(q.modalidad&&!['mesa','llevar'].includes(q.modalidad))fallo('Modalidad inválida.');
  if(q.metodo&&!['Efectivo','Yape','Plin','Tarjeta'].includes(q.metodo))fallo('Método inválido.');
  if(q.tipo&&!['stock_inicial','saldo_apertura','entrada','salida','ajuste_positivo','ajuste_negativo','merma'].includes(q.tipo))fallo('Tipo de movimiento inválido.');
  for(const k of ['categoria_id','insumo_id','producto_id','presentacion_id'])if(q[k]&&!/^[1-9]\d*$/.test(String(q[k])))fallo('Identificador de filtro inválido.');
  return {...q,desde,hasta,grupo:q.grupo||'dia',q:(q.q||'').trim().toLocaleLowerCase('es-PE')};
}
function diaLima(v) {
  // SQLite histórico datetime es UTC aunque no tenga sufijo.
  if(!v)return '';
  const s=String(v),n=/^\d{4}-\d{2}-\d{2} /.test(s)?s.replace(' ','T')+'Z':s;
  const d=new Date(n);return Number.isFinite(+d)?new Date(+d-5*3600000).toISOString().slice(0,10):'';
}
function partesLima(v) {
  if(!v)return null;
  const s=String(v),n=/^\d{4}-\d{2}-\d{2} /.test(s)?s.replace(' ','T')+'Z':s;
  const d=new Date(n);if(!Number.isFinite(+d))return null;
  const local=new Date(+d-5*3600000);
  return {dia:(local.getUTCDay()+6)%7,hora:local.getUTCHours(),fecha:local.toISOString().slice(0,10)};
}
function periodo(v,f,comercial=false) {const d=comercial?v:diaLima(v);return d>=f.desde&&d<=f.hasta;}
function grupo(v,f,comercial=false) {
  let d=comercial?v:diaLima(v);
  if(f.grupo==='hora')return comercial?`${d} (sin hora)`:new Date(new Date(/^\d{4}-\d{2}-\d{2} /.test(v)?v.replace(' ','T')+'Z':v).getTime()-5*3600000).toISOString().slice(0,13);
  if(f.grupo==='mes')return d.slice(0,7);
  if(f.grupo==='trimestre')return `${d.slice(0,4)}-T${Math.floor((Number(d.slice(5,7))-1)/3)+1}`;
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
  // Una sola lectura de ventas reconocidas por período. Los costos provienen de
  // los consumos históricos capturados al entregar; nunca del CPP actual.
  function datosVentas(f,{costos=true}={}) {
    const pedidos=todos('ventas_pedidos'),lineas=todos('ventas_lineas');
    const componentes=costos?db.prepare(`SELECT c.*,v.costo_total,v.costo_unitario FROM ventas_composicion c LEFT JOIN ventas_consumos v ON v.composicion_id=c.id`).all():[];
    const coincide=(p)=>!f.q||String(p.codigo??'').toLocaleLowerCase('es-PE').includes(f.q)||
      String(p.usuario??'').toLocaleLowerCase('es-PE').includes(f.q)||
      lineas.some((l)=>l.pedido_id===p.id&&[l.producto,l.presentacion].some((v)=>String(v??'').toLocaleLowerCase('es-PE').includes(f.q)));
    const reconocidas=pedidos.filter((p)=>p.entrega==='entregado'&&p.pago==='pagado'&&p.finalizado_en&&
      periodo(p.finalizado_en,f)&&coincide(p)&&(!f.modalidad||p.modalidad===f.modalidad));
    const ids=new Set(reconocidas.map((p)=>p.id)),porPedido=new Map(reconocidas.map((p)=>[p.id,p])),porLinea=new Map();
    for(const c of componentes) {
      if(!porLinea.has(c.linea_id))porLinea.set(c.linea_id,[]);
      porLinea.get(c.linea_id).push(c);
    }
    const vendidas=lineas.filter((l)=>ids.has(l.pedido_id)).map((l)=>{
      const cs=porLinea.get(l.id)||[],costo=cs.length?conocido(cs,'costo_total'):null;
      const venta=l.subtotal_centimos/100;
      return {...l,venta,costo,ganancia:costo===null?null:venta-costo,finalizado_en:porPedido.get(l.pedido_id).finalizado_en,
        preparacion:conocido(cs.filter((c)=>c.origen==='preparacion'),'costo_total'),
        directo:conocido(cs.filter((c)=>c.origen==='venta_directa'),'costo_total'),
        complemento:conocido(cs.filter((c)=>c.origen==='complemento'),'costo_total')};
    });
    return {pedidos,lineas,componentes,reconocidas,vendidas};
  }
  function totales(series) {
    const suma=(k)=>series.length&&series.every((r)=>r[k]!==null&&Number.isFinite(r[k]))?series.reduce((n,r)=>n+r[k],0):null;
    const venta=suma('venta'),costo=suma('costo'),ganancia=suma('ganancia'),cantidad=suma('cantidad');
    return {venta,costo,ganancia,cantidad,margen:ganancia===null||!venta?null:ganancia/venta*100,
      ticket:cantidad?venta/cantidad:null};
  }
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
      agregar('Artículos críticos',[columna('nombre','Artículo'),columna('estado_stock','Estado'),columna('stock_actual','Stock','numero'),columna('stock_minimo','Mínimo','numero'),columna('unidad','Base')],activos.filter((r)=>r.estado_stock!=='en_stock'),'nombre','stock_actual','Estado actual. No sumar cantidades de bases incompatibles.');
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
        agregar('Artículos adquiridos',[columna('compra_id','Compra','numero'),columna('proveedor','Proveedor'),columna('articulo','Artículo'),columna('presentacion','Presentación'),columna('cantidad','Presentaciones','numero'),columna('cantidad_base','Cantidad base','numero'),columna('unidad_base','Base'),columna('importe','Subtotal','moneda'),columna('recibido_en','Recepción UTC')],detalles,'articulo','importe','Adquisiciones vigentes por fecha comercial; cantidades de bases diferentes no se suman.');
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
      agregar('Frecuencia por motivo',[columna('grupo','Motivo'),columna('operaciones','Operaciones','numero')],agrupar(filas.map((r)=>({...r,operaciones:1})),(r)=>r.motivo,['operaciones']),'grupo','operaciones');
    } else if(seccion==='productos') {
      const productos=todos('productos'),pps=todos('presentaciones_producto'),composiciones=[];
      const filas=pps.map((p)=>{
        const producto=productos.find((r)=>r.id===p.producto_id),r=recetas.obtener(p.id);
        const comp=complementos.resolver(r.categoria_id,1),solapa=comp.some((c)=>r.ingredientes.some((i)=>i.insumo_id===c.insumo_id));
        const servicio=comp.some((c)=>c.errores.length)?null:conocido(comp,'costo');
        const costo=r.estado_configuracion!=='configurada'||solapa||servicio===null||r.costo_total===null?null:sumar(r.costo_total,servicio,false);
        if (buscar({producto:r.producto,presentacion:r.presentacion},['producto','presentacion'])&&(!f.categoria_id||r.categoria_id===Number(f.categoria_id))) {
          for (const [origen,componentes] of [['Preparación / directo',r.ingredientes],['Complemento de servicio',comp]])
            for (const i of componentes) composiciones.push({producto:r.producto,presentacion:r.presentacion,articulo:i.articulo,origen,cantidad_base:i.cantidad_base,unidad_base:i.unidad_base,costo:i.costo});
        }
        return {producto_id:r.producto_id,producto:r.producto,presentacion:r.presentacion,tipo:r.tipo,activo:producto.estado&&p.estado?1:0,categoria_id:r.categoria_id,categoria:r.categoria,configuracion:r.estado_configuracion,
          precio:p.precio_centimos/100,preparacion:r.costo_total,complementos:servicio,relaciones:comp.length,costo,margen:costo===null||p.precio_centimos===0?null:(p.precio_centimos/100-costo)/(p.precio_centimos/100)*100};
      }).filter((r)=>buscar(r,['producto','presentacion'])&&(!f.categoria_id||r.categoria_id===Number(f.categoria_id)));
      metrica('Productos activos',new Set(filas.filter((r)=>r.activo).map((r)=>r.producto_id)).size);metrica('Presentaciones comerciales',filas.length);
      extras.registros_fuente=filas.length;
      metrica('Recetas configuradas',filas.filter((r)=>r.tipo==='preparado'&&r.configuracion==='configurada').length);
      metrica('Composiciones pendientes',filas.filter((r)=>r.configuracion!=='configurada').length);
      metrica('Costo de preparación estimado',null,'moneda','Por presentación; no suma capacidades incompatibles.');metrica('Costo de complementos estimado',null,'moneda','Por presentación; consultar tabla.');
      agregar('Productos, composiciones y márgenes estimados',[columna('producto','Producto'),columna('presentacion','Presentación'),columna('tipo','Tipo'),columna('categoria','Categoría'),columna('activo','Activo','numero'),columna('configuracion','Composición'),columna('relaciones','Complementos configurados','numero'),columna('preparacion','Preparación/directo','costo'),columna('complementos','Complementos','costo'),columna('costo','Costo estimado completo','costo'),columna('precio','Precio comercial','moneda'),columna('margen','Margen estimado %','numero')],filas,'producto','margen','Estimaciones actuales, no rentabilidad histórica. Solapamiento/configuración inválida: costo incompleto.');
      const rendimiento=consultar('ventas',{...q,comparar:'false'});
      agregar('Composición por presentación',[columna('producto','Producto'),columna('presentacion','Presentación'),columna('articulo','Artículo'),columna('origen','Origen'),columna('cantidad_base','Cantidad base','numero'),columna('unidad_base','Base'),columna('costo','Costo estimado','costo')],composiciones,'articulo','costo','Composición y costos actuales por unidad comercial, no consumo ni costo histórico.');
      modelos.push(...rendimiento.modelos.filter((m)=>['Productos vendidos','Presentaciones vendidas'].includes(m.titulo)));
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
        const {pedidos,lineas,componentes,reconocidas,vendidas}=datosVentas(f);
        const coincide=(p)=>buscar(p,['codigo','usuario'])||(!f.q?true:lineas.some((l)=>l.pedido_id===p.id&&buscar(l,['producto','presentacion'])));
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
          const cobros=db.prepare('SELECT c.*,p.codigo FROM caja_cobros c JOIN ventas_pedidos p ON p.id=c.pedido_id').all()
            .filter((r)=>periodo(r.creado_en,f)&&buscar(r,['codigo','metodo']));
          agregar('Cobros por método y operación',[columna('codigo','Pedido'),columna('creado_en','Fecha de cobro UTC'),columna('metodo','Método'),columna('importe','Cobrado','moneda')],cobros.map((r)=>({...r,importe:r.importe_centimos/100})),'codigo','importe','Fecha efectiva del cobro; no acredita venta finalizada ni descuenta devoluciones.');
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
  // Paneles del Dashboard ejecutivo. Cada uno se consulta por separado para que
  // sus controles no alteren las demás gráficas y reutiliza la misma autoridad
  // analítica: ventas finalizadas, costos históricos y estados operativos.
  function seriesEconomia(f) {
    const {vendidas}=datosVentas(f);
    const series=agrupar(vendidas,(r)=>grupo(r.finalizado_en,f),['cantidad','venta','costo','ganancia'])
      .map((r)=>({...r,margen:r.ganancia===null||r.venta===0?null:r.ganancia/r.venta*100,
        ticket:r.cantidad?r.venta/r.cantidad:null}));
    return {series,metricas:totales(series)};
  }
  const paneles={
    economia(f) { return seriesEconomia(f); },
    producto(f) {
      const catalogo=db.prepare(`SELECT pp.id presentacion_id,pp.nombre presentacion,pp.producto_id,
        p.nombre producto,p.categoria FROM presentaciones_producto pp JOIN productos p ON p.id=pp.producto_id
        WHERE pp.estado=1 AND p.estado=1 ORDER BY p.nombre,pp.nombre`).all();
      const {vendidas}=datosVentas(f);
      let productoId=Number(f.producto_id)||null,presentacionId=Number(f.presentacion_id)||null;
      if(presentacionId) {
        const pp=catalogo.find((r)=>r.presentacion_id===presentacionId);
        if(!pp)fallo('Presentación comercial no disponible.',{},404);
        productoId=pp.producto_id;
      }
      if(!productoId) {
        const conteo=new Map();
        for(const l of vendidas)conteo.set(l.producto_id,(conteo.get(l.producto_id)||0)+l.cantidad);
        productoId=[...conteo.entries()].sort((a,b)=>b[1]-a[1])[0]?.[0]??catalogo[0]?.producto_id??null;
      }
      if(productoId&&!catalogo.some((r)=>r.producto_id===productoId))fallo('Producto comercial no disponible.',{},404);
      const filtradas=vendidas.filter((l)=>l.producto_id===productoId&&(!presentacionId||l.presentacion_id===presentacionId));
      const series=agrupar(filtradas,(r)=>grupo(r.finalizado_en,f),['cantidad','venta','costo','ganancia'])
        .map((r)=>({...r,precio:r.cantidad?r.venta/r.cantidad:null,
          costo_unitario:r.cantidad&&r.costo!==null?r.costo/r.cantidad:null,
          margen:r.ganancia===null||r.venta===0?null:r.ganancia/r.venta*100}));
      const t=totales(series);
      return {series,catalogo,seleccion:{producto_id:productoId,presentacion_id:presentacionId,
        producto:catalogo.find((r)=>r.producto_id===productoId)?.producto??'Sin producto',
        presentacion:presentacionId?catalogo.find((r)=>r.presentacion_id===presentacionId)?.presentacion??'':''},
        metricas:{...t,precio:t.cantidad?t.venta/t.cantidad:null,costo_unitario:t.cantidad&&t.costo!==null?t.costo/t.cantidad:null}};
    },
    ranking(f) {
      const dimension=f.dimension==='presentacion'?'presentacion':'producto';
      const metrica=['unidades','ingresos','ganancia','margen'].includes(f.metrica)?f.metrica:'unidades';
      const {vendidas}=datosVentas(f);
      const series=agrupar(vendidas,(r)=>dimension==='producto'?r.producto:`${r.producto} / ${r.presentacion}`,
        ['cantidad','venta','costo','ganancia'])
        .map((r)=>({...r,margen:r.ganancia===null||r.venta===0?null:r.ganancia/r.venta*100}));
      const val=(r)=>metrica==='unidades'?r.cantidad:metrica==='ingresos'?r.venta:metrica==='ganancia'?r.ganancia:r.margen;
      series.sort((a,b)=>(val(b)??-Infinity)-(val(a)??-Infinity));
      return {series:series.slice(0,12),total:series.length,metrica,dimension,metricas:totales(series)};
    },
    demanda(f) {
      const metrica=f.metrica==='ventas'?'ventas':'unidades';
      const {vendidas}=datosVentas(f,{costos:false});
      const filas=Array.from({length:7},(_,dia)=>({dia,valores:Array.from({length:24},()=>({unidades:0,ventas:0}))}));
      let unidades=0,ventas=0;
      for(const l of vendidas) {
        const p=partesLima(l.finalizado_en);if(!p)continue;
        filas[p.dia].valores[p.hora].unidades+=l.cantidad;
        filas[p.dia].valores[p.hora].ventas+=l.venta;
        unidades+=l.cantidad;ventas+=l.venta;
      }
      const max=Math.max(0,...filas.flatMap((fila)=>fila.valores.map((v)=>v[metrica])));
      return {filas,metrica,max,metricas:{unidades,ventas,operaciones:vendidas.length},
        dias:['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']};
    },
    pagos(f) {
      const ms=todos('caja_movimientos').filter((r)=>periodo(r.creado_en,f));
      const operaciones=(metodo,tipo)=>ms.filter((r)=>r.metodo===metodo&&r.tipo===tipo);
      const dinero=(filas)=>filas.reduce((n,r)=>n+r.importe_centimos,0)/100;
      const series=['Efectivo','Yape','Plin','Tarjeta'].map((metodo)=>{
        const cobros=dinero(operaciones(metodo,'cobro')),devoluciones=dinero(operaciones(metodo,'devolucion'));
        return {grupo:metodo,cobros,devoluciones,neto:cobros-devoluciones,operaciones:operaciones(metodo,'cobro').length};
      });
      const cobros=series.reduce((n,r)=>n+r.cobros,0),devoluciones=series.reduce((n,r)=>n+r.devoluciones,0);
      return {series,metrica:'neto',metricas:{cobros,devoluciones,neto:cobros-devoluciones}};
    },
    categorias(f) {
      const {vendidas}=datosVentas(f);
      const series=agrupar(vendidas,(r)=>r.categoria||'Sin categoría',['cantidad','venta','costo','ganancia'])
        .map((r)=>({...r,margen:r.ganancia===null||r.venta===0?null:r.ganancia/r.venta*100}))
        .sort((a,b)=>b.venta-a.venta);
      return {series,metrica:'venta',metricas:totales(series)};
    },
    abastecimiento(f) {
      const catalogo=db.prepare(`SELECT i.id,i.nombre,u.abreviatura unidad FROM insumos i
        JOIN unidades_medida u ON u.id=i.unidad_medida_id WHERE i.estado=1 ORDER BY i.nombre`).all();
      const insumoId=Number(f.insumo_id)||catalogo[0]?.id||null;
      const metrica=['importe','costo_base','cantidad_base'].includes(f.metrica)?f.metrica:'importe';
      const compras=todos('compras').filter((c)=>c.estado!=='cancelada'&&periodo(c.fecha,f,true));
      const porId=new Map(compras.map((c)=>[c.id,c])),mapa=new Map(),usadas=new Set();
      for(const l of todos('compra_lineas')) {
        if(!porId.has(l.compra_id)||(insumoId&&l.insumo_id!==insumoId))continue;
        const k=grupo(porId.get(l.compra_id).fecha,f,true);
        if(!mapa.has(k))mapa.set(k,{grupo:k,importe:0,cantidad_base:0,compras:new Set()});
        const t=mapa.get(k);t.importe+=l.subtotal_centimos/100;t.cantidad_base+=l.cantidad_base;t.compras.add(l.compra_id);usadas.add(l.compra_id);
      }
      const series=[...mapa.values()].map((t)=>({grupo:t.grupo,importe:t.importe,cantidad_base:t.cantidad_base,
        costo_base:t.cantidad_base?t.importe/t.cantidad_base:null,compras:t.compras.size}))
        .sort((a,b)=>String(a.grupo).localeCompare(String(b.grupo),'es'));
      const importe=series.reduce((n,r)=>n+r.importe,0),cantidad_base=series.reduce((n,r)=>n+r.cantidad_base,0);
      const seleccion=catalogo.find((r)=>r.id===insumoId);
      return {series,catalogo,metrica,seleccion:{insumo_id:insumoId,insumo:seleccion?.nombre??'Sin insumo',unidad:seleccion?.unidad??''},
        metricas:{importe,cantidad_base,costo_base:cantidad_base?importe/cantidad_base:null,compras:usadas.size}};
    },
    operacion() {
      const stock=resumenStock(db),compras=require('./compras').crearServicioCompras(db).resumen(),
        pedidos=require('./ventas').crearServicioVentas(db).resumen(),caja=require('./caja').crearServicioCaja(db).activa();
      const hoy=diaLima(new Date().toISOString()),desde7=new Date(Date.parse(hoy)-6*DIA).toISOString().slice(0,10);
      const movimientos=todos('caja_movimientos'),insumos=todos('insumos').filter((i)=>i.estado);
      const cobrosHoy=movimientos.filter((r)=>r.tipo==='cobro'&&diaLima(r.creado_en)===hoy).reduce((n,r)=>n+r.importe_centimos,0)/100;
      const sesiones7=todos('caja_sesiones').filter((r)=>r.cerrado_en&&periodo(r.cerrado_en,{desde:desde7,hasta:hoy}));
      const diferencias7=sesiones7.reduce((n,r)=>n+(r.diferencia_centimos??0),0)/100;
      const valorInventario=insumos.every((i)=>i.costo_unitario!==null)?insumos.reduce((n,i)=>n+i.stock_actual*i.costo_unitario,0):null;
      const devoluciones=db.prepare("SELECT count(*) n FROM ventas_pedidos WHERE entrega='cancelado' AND pago='devolucion_pendiente'").get().n;
      const mermas7=db.prepare(`SELECT count(*) n FROM movimientos_inventario WHERE tipo='merma' AND substr(creado_en,1,10)>=?`).get(desde7).n;
      const grupos=[
        {clave:'caja',titulo:'Caja',estado:caja?'Abierta':'Sin sesión',tono:caja?'exito':'neutral',
          datos:[{etiqueta:'Saldo esperado',valor:caja?caja.esperado_actual_centimos/100:null,tipo:'moneda'},
            {etiqueta:'Cobros de hoy',valor:cobrosHoy,tipo:'moneda'},{etiqueta:'Diferencias 7 días',valor:diferencias7,tipo:'moneda'}],
          destino:{modulo:'reportes',seccion:'caja'},accion:'Abrir Caja'},
        {clave:'inventario',titulo:'Inventario',estado:stock.indicadores.sin_stock?'Atención':'Estable',
          tono:stock.indicadores.sin_stock?'error':stock.indicadores.stock_bajo?'advertencia':'exito',
          datos:[{etiqueta:'Valor de existencias',valor:valorInventario,tipo:'moneda'},
            {etiqueta:'Stock bajo',valor:stock.indicadores.stock_bajo,tipo:'numero'},{etiqueta:'Agotados',valor:stock.indicadores.sin_stock,tipo:'numero'}],
          destino:{modulo:'inventario'},accion:'Ver Inventario'},
        {clave:'pedidos',titulo:'Pedidos',estado:pedidos.por_entregar||pedidos.por_cobrar?'Pendientes':'Al día',
          tono:pedidos.por_entregar||pedidos.por_cobrar?'advertencia':'exito',
          datos:[{etiqueta:'Pedidos actuales',valor:pedidos.actuales,tipo:'numero'},
            {etiqueta:'Por entregar',valor:pedidos.por_entregar,tipo:'numero'},{etiqueta:'Por cobrar',valor:pedidos.por_cobrar,tipo:'numero'}],
          destino:{modulo:'ventas',apartado:'despacho'},accion:'Ver Pedidos'},
      ];
      const compartidas=require('./notificaciones').crearServicioNotificaciones(db).activas();
      return {grupos,alertas:compartidas,metricas:{valor_inventario:valorInventario,stock_bajo:stock.indicadores.stock_bajo,
        agotados:stock.indicadores.sin_stock,compras_pendientes:compras.pendientes,
        pedidos_por_entregar:pedidos.por_entregar,pedidos_por_cobrar:pedidos.por_cobrar,
        cobros_hoy:cobrosHoy,diferencias_7d:diferencias7,mermas_7d:mermas7}};
    },
  };
  function consultarPanel(panel,q={}) {
    if(!Object.hasOwn(paneles,panel))fallo('Panel de dashboard no disponible.',{},404);
    const f=filtros(q),r=paneles[panel](f);
    if(panel!=='operacion'&&(q.comparar===true||q.comparar==='true')) {
      const a=Date.parse(f.desde),dias=Math.round((Date.parse(f.hasta)-a)/DIA)+1;
      const anterior={...f,comparar:'false',desde:new Date(a-dias*DIA).toISOString().slice(0,10),hasta:new Date(a-DIA).toISOString().slice(0,10)};
      if(panel==='producto'&&r.seleccion) {
        anterior.producto_id=r.seleccion.producto_id;
        if(r.seleccion.presentacion_id)anterior.presentacion_id=r.seleccion.presentacion_id;
        else delete anterior.presentacion_id;
      }
      if(panel==='abastecimiento'&&r.seleccion)anterior.insumo_id=r.seleccion.insumo_id;
      const prev=paneles[panel](anterior),variaciones={};
      for(const [k,v] of Object.entries(r.metricas||{}))if(typeof v==='number'&&typeof prev.metricas?.[k]==='number')
        variaciones[k]=prev.metricas[k]===0?null:(v-prev.metricas[k])/Math.abs(prev.metricas[k])*100;
      r.comparacion={rango:{desde:anterior.desde,hasta:anterior.hasta},metricas:prev.metricas||{},
        series:prev.series||[],filas:prev.filas||[],variaciones};
    }
    const filas=r.series||r.filas||[];
    return {panel,filtros:f,...r,estado_datos:panel==='operacion'?'disponible':filas.length?'disponible':'sin_registros',
      fuente:'Servicios analíticos compartidos · datos persistentes reales.',
      generado_en:new Date().toISOString(),zona_horaria:'America/Lima'};
  }
  return {consultar:(seccion,q={})=>{
    db.exec('BEGIN');
    try {const r=consultar(seccion,q);db.exec('COMMIT');return r;}
    catch(error){db.exec('ROLLBACK');throw error;}
  },consultarPanel:(panel,q={})=>{
    db.exec('BEGIN');
    try {const r=consultarPanel(panel,q);db.exec('COMMIT');return r;}
    catch(error){db.exec('ROLLBACK');throw error;}
  }};
}
module.exports={crearServicioAnalitica,filtros,periodo,grupo,agrupar,modelo,columna,conocido};
