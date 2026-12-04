// Presentación únicamente: sin HTTP, datos de negocio ni reintentos de escrituras.
const cargas = new WeakMap();
const botones = new WeakMap();
const nodo = (etiqueta, clase) => Object.assign(document.createElement(etiqueta), { className: clase });
const acotar = (n, maximo) => Math.max(1, Math.min(maximo, Number(n) || 1));

export function crearSkeleton(tipo = 'listado', { filas = 3, columnas = 4 } = {}) {
  const tipos = ['indicador', 'tabla', 'listado', 'formulario', 'catalogo', 'valor', 'tarjetas', 'contenido'];
  if (!tipos.includes(tipo)) throw new Error('Variante de skeleton desconocida.');
  const raiz = nodo(tipo === 'valor' ? 'span' : 'div', `q-ui q-skeleton q-skeleton--${tipo}`);
  raiz.setAttribute('aria-hidden', 'true');
  const linea = (clase = '') => nodo('span', `q-skeleton__pieza q-skeleton__linea ${clase}`);
  if (tipo === 'contenido') raiz.append(crearSkeleton('tarjetas', { filas: 4 }));
  if (tipo === 'valor') { raiz.append(linea('q-skeleton__valor')); return raiz; }
  for (let i = 0; i < (tipo === 'indicador' ? 1 : acotar(filas, 10)); i++) {
    const fila = nodo('div', 'q-skeleton__fila');
    if (tipo === 'tabla') {
      fila.style.setProperty('--q-skeleton-columnas', acotar(columnas, 10));
      for (let c = 0; c < acotar(columnas, 10); c++) fila.append(linea());
    } else {
      if (['indicador', 'tarjetas', 'listado', 'catalogo'].includes(tipo)) {
        fila.append(nodo('span', `q-skeleton__pieza ${tipo === 'catalogo' ? 'q-skeleton__imagen' : 'q-skeleton__icono'}`));
      }
      const cuerpo = nodo('div', 'q-skeleton__cuerpo');
      cuerpo.append(linea(), linea(['indicador', 'tarjetas'].includes(tipo) ? 'q-skeleton__valor' : 'q-skeleton__corta'));
      fila.append(cuerpo);
    }
    raiz.append(fila);
  }
  return raiz;
}

// El consumidor llama finalizar en finally/cancelación. Un cierre viejo no limpia
// una carga nueva del mismo bloque; nunca se restauran resultados de filtros viejos.
export function iniciarCarga(elemento, opciones = {}) {
  cargas.get(elemento)?.();
  const tabla = elemento.matches('table,tbody') ? elemento.closest('table') : elemento.querySelector('table');
  const columnas = opciones.columnas ?? tabla?.querySelectorAll('thead tr:first-child th').length;
  const skeleton = crearSkeleton(opciones.tipo || 'listado', { ...opciones, columnas: columnas || 4 });
  const anterior = { busy: elemento.getAttribute('aria-busy'), label: elemento.getAttribute('aria-label'),
    alto: elemento.style.minHeight };
  const alto = elemento.getBoundingClientRect().height;
  if (alto > 0) elemento.style.minHeight = `${alto}px`;
  elemento.setAttribute('aria-busy', 'true');
  elemento.setAttribute('aria-label', opciones.mensaje || 'Cargando información');
  elemento.replaceChildren(skeleton);
  const finalizar = () => {
    if (cargas.get(elemento) !== finalizar) return;
    cargas.delete(elemento);
    skeleton.remove();
    elemento.style.minHeight = anterior.alto;
    for (const [atributo, valor] of [['aria-busy', anterior.busy], ['aria-label', anterior.label]]) {
      if (valor === null) elemento.removeAttribute(atributo); else elemento.setAttribute(atributo, valor);
    }
  };
  cargas.set(elemento, finalizar);
  return finalizar;
}

export function crearEstado(tipo, { titulo, mensaje = '', accion, textoAccion, anunciar = true } = {}) {
  const estados = {
    cargando: ['◷', 'Cargando información', 'info'],
    guardando: ['◷', 'Guardando', 'info'],
    procesando: ['◷', 'Procesando', 'info'],
    completado: ['✓', 'Operación completada', 'exito'],
    error: ['!', 'Error de operación', 'error'],
    vacio: ['○', 'Sin registros', 'neutral'],
    'sin-coincidencias': ['⌕', 'Sin coincidencias', 'advertencia'],
    conexion: ['!', 'No se pudo cargar la información', 'error'],
    validacion: ['!', 'Revisa los datos ingresados', 'error'],
    pendiente: ['◷', 'Funcionalidad pendiente', 'advertencia'],
    disponible: ['✓', 'Información disponible', 'exito'],
  };
  if (!estados[tipo]) throw new Error('Estado visual desconocido.');
  const [simbolo, defecto, tono] = estados[tipo];
  const raiz = nodo('div', `q-ui q-mensaje q-tono--${tono}`);
  if (anunciar) raiz.setAttribute('role', ['error', 'conexion', 'validacion'].includes(tipo) ? 'alert' : 'status');
  const icono = nodo('span', 'q-mensaje__icono'); icono.setAttribute('aria-hidden', 'true'); icono.textContent = simbolo;
  const contenido = nodo('div', 'q-mensaje__contenido');
  const encabezado = nodo('strong', 'q-mensaje__titulo'); encabezado.textContent = titulo || defecto;
  const texto = nodo('p', 'q-mensaje__texto'); texto.textContent = mensaje;
  contenido.append(encabezado, texto);
  if (accion && textoAccion) {
    const boton = nodo('button', 'q-btn'); boton.type = 'button'; boton.textContent = textoAccion;
    boton.addEventListener('click', accion); contenido.append(boton);
  }
  raiz.append(icono, contenido); return raiz;
}

export function ocuparBoton(boton, texto = 'Procesando…') {
  if (botones.has(boton)) return () => {};
  const hijos = [...boton.childNodes], disabled = boton.disabled;
  const busy = boton.getAttribute('aria-busy'), ancho = boton.style.minWidth, alto = boton.style.minHeight;
  const rect = boton.getBoundingClientRect();
  boton.style.minWidth = `${rect.width}px`; boton.style.minHeight = `${rect.height}px`;
  boton.disabled = true; boton.setAttribute('aria-busy', 'true');
  const indicador = nodo('span', 'q-ui q-actividad'); indicador.setAttribute('aria-hidden', 'true');
  const etiqueta = nodo('span', 'q-procesando-texto'); etiqueta.textContent = texto;
  boton.replaceChildren(indicador, etiqueta);
  const restaurar = () => {
    if (botones.get(boton) !== restaurar) return;
    botones.delete(boton); boton.replaceChildren(...hijos); boton.disabled = disabled;
    boton.style.minWidth = ancho; boton.style.minHeight = alto;
    if (busy === null) boton.removeAttribute('aria-busy'); else boton.setAttribute('aria-busy', busy);
  };
  botones.set(boton, restaurar); return restaurar;
}
