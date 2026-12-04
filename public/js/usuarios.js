import { crearEstadoUsuarios, validarUsuario, validarRol, modulosPermisos, permisosValidos, acciones } from './usuarios-estado.js?v=qente-010';
import { e, boton, campo, activo, tabla, marcaDemo, notificar, normalizar } from './ui/demo.js?v=qente-ui-final-01';
import { crearEstado } from './ui/feedback.js?v=qente-ui-final-01';

const raiz = document.getElementById('modulo-usuarios'), $ = (id) => document.getElementById(`usr-${id}`);
let estado = crearEstadoUsuarios(), montado = false, editor = null, foco = null, inicial = '';
function montar() {
  raiz.innerHTML = `<header class="q-encabezado"><div><h2 class="q-encabezado__titulo">Usuarios y roles</h2><p class="q-encabezado__descripcion">Organiza el equipo y sus responsabilidades. No modifica cuentas reales.</p></div>${boton('+ Agregar usuario', 'nuevo', 'q-btn--principal', 'id="usr-principal"')}</header>
    <div class="demo-aviso">${marcaDemo}<span class="q-ayuda">Ejemplos ficticios identificados; sin contraseñas ni control de acceso efectivo.</span></div>
    <div id="usr-indicadores" class="q-indicadores q-indicadores--cuatro"></div>
    <div id="usr-aviso"></div>
    <nav class="demo-tabs" aria-label="Apartados de usuarios">${boton('Usuarios', 'pestana', '', 'data-pestana="usuarios" aria-controls="usr-usuarios"')}${boton('Roles y permisos', 'pestana', '', 'data-pestana="roles" aria-controls="usr-roles"')}</nav>
    <section id="usr-usuarios" class="q-panel"><h3 class="q-panel__titulo">Equipo demostrativo</h3>
      <form id="usr-filtros" class="q-filtros">${campo('usr-q', 'q', 'Buscar nombre o usuario', '', 'maxlength="100" placeholder="Buscar…" autocomplete="off"', 'search')}
      <label class="q-campo"><span>Rol</span><select id="usr-f-rol" class="q-control"></select></label>
      <label class="q-campo"><span>Estado</span><select id="usr-f-estado" class="q-control"><option value="">Todos</option><option value="activo">Activos</option><option value="inactivo">Inactivos</option></select></label>${boton('Limpiar filtros', 'limpiar')}</form>
      <div id="usr-listado"></div><footer class="q-paginacion"><span id="usr-contador" role="status"></span><nav class="q-acciones" aria-label="Paginación de usuarios">${boton('Anterior', 'anterior', '', 'id="usr-anterior"')}<span id="usr-pagina"></span>${boton('Siguiente', 'siguiente', '', 'id="usr-siguiente"')}</nav></footer></section>
    <section id="usr-roles" hidden aria-labelledby="usr-roles-titulo"><h3 id="usr-roles-titulo" class="q-panel__titulo">Roles y permisos demostrativos</h3><div id="usr-tarjetas" class="demo-tarjetas"></div></section>
    <dialog id="usr-modal" class="q-ui q-modal q-modal--animado demo-modal" aria-labelledby="usr-titulo"><form id="usr-form">
      <header class="q-modal__encabezado"><div><h3 id="usr-titulo" class="q-modal__titulo"></h3><span class="q-ayuda">Solo demostración · no ingresar datos sensibles</span></div>${boton('✕', 'cerrar', 'q-cierre', 'aria-label="Cerrar formulario"')}</header>
      <div class="q-modal__contenido"><div id="usr-error"></div><div id="usr-campos"></div></div>
      <footer class="q-modal__pie">${boton('Cancelar', 'cerrar', '', 'id="usr-cancelar"')}<button id="usr-guardar" type="submit" class="q-btn q-btn--principal">Guardar demostración</button></footer>
    </form></dialog>`;
  raiz.addEventListener('click', actuar);
  $('filtros').addEventListener('submit', (ev) => ev.preventDefault());
  for (const id of ['q', 'f-rol', 'f-estado']) $(id).addEventListener(id === 'q' ? 'input' : 'change', () => {
    estado.filtros = { q: $('q').value, rol: $('f-rol').value, estado: $('f-estado').value }; estado.pagina = 1; renderListado();
  });
  $('form').addEventListener('submit', guardar);
  $('form').addEventListener('input', (ev) => { ev.target.setCustomValidity?.(''); $('error').replaceChildren(); });
  $('form').addEventListener('change', (ev) => { ev.target.setCustomValidity?.(''); if (ev.target.matches('[data-permiso]')) actualizarMatriz(); });
  $('modal').addEventListener('cancel', (ev) => { ev.preventDefault(); cerrar(); });
  $('modal').addEventListener('close', () => { editor = null; $('campos').replaceChildren(); (foco?.isConnected ? foco : $('principal')).focus(); });
}
function render() {
  $('principal').textContent = estado.pestana === 'usuarios' ? '+ Agregar usuario' : '+ Crear rol';
  for (const t of ['usuarios', 'roles']) $(t).hidden = estado.pestana !== t;
  raiz.querySelectorAll('[data-pestana]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pestana === estado.pestana)));
  $('indicadores').innerHTML = [['Total de usuarios', estado.usuarios.length, 'usuarios', 'info'], ['Usuarios activos', estado.usuarios.filter((u) => u.activo).length, 'usuarios', 'exito'], ['Usuarios inactivos', estado.usuarios.filter((u) => !u.activo).length, 'usuarios', 'neutral'], ['Roles disponibles', estado.roles.filter((r) => r.activo).length, 'usuarios', 'advertencia']].map(([t, n, icon, tono]) =>
    `<article class="q-indicador q-tono--${tono}"><svg class="q-indicador__icono q-icono" aria-hidden="true"><use href="#icon-${icon}"></use></svg><div><h3 class="q-indicador__etiqueta">${t}</h3><strong class="q-indicador__valor">${n}</strong><small class="q-indicador__ayuda">Datos demostrativos globales</small></div></article>`).join('');
  $('f-rol').innerHTML = '<option value="">Todos los roles</option>' + estado.roles.map((r) => `<option value="${r.id}">${e(r.nombre)}${r.activo ? '' : ' (inactivo)'}</option>`).join('');
  $('q').value = estado.filtros.q; $('f-rol').value = estado.filtros.rol; $('f-estado').value = estado.filtros.estado;
  renderListado();
  $('tarjetas').innerHTML = estado.roles.map((r) => `<article class="q-panel q-interactivo demo-rol"><div class="demo-fila"><h4 class="q-panel__titulo">${e(r.nombre)}</h4>${activo(r.activo)}</div><p class="q-ayuda">${e(r.descripcion || 'Sin descripción')}</p><dl class="demo-metricas"><div><dt>Usuarios asociados</dt><dd>${estado.usuarios.filter((u) => u.rol === r.id).length}</dd></div><div><dt>Permisos demostrativos</dt><dd>${r.permisos.length} / ${permisosValidos.length}</dd></div></dl><div class="q-acciones">${boton('Configurar permisos', 'rol-editar', 'q-btn--principal q-btn--compacto', `data-id="${r.id}"`)}${boton('Ver usuarios', 'asociados', 'q-btn--compacto', `data-id="${r.id}"`)}${boton(r.activo ? 'Desactivar' : 'Activar', 'rol-estado', `q-btn--compacto ${r.activo ? 'q-btn--destructivo' : 'q-btn--reactivar'}`, `data-id="${r.id}"`)}</div></article>`).join('');
}
function renderListado() {
  const f = estado.filtros, q = normalizar(f.q);
  const datos = estado.usuarios.filter((u) => normalizar(`${u.nombre} ${u.usuario}`).includes(q) && (!f.rol || f.rol === u.rol) && (!f.estado || u.activo === (f.estado === 'activo')));
  const paginas = Math.max(1, Math.ceil(datos.length / 10)); estado.pagina = Math.min(estado.pagina, paginas);
  $('listado').innerHTML = tabla(['Usuario', 'Nombre de usuario', 'Rol asignado', 'Estado', 'Acciones'], datos.slice((estado.pagina - 1) * 10, estado.pagina * 10).map((u) =>
    `<tr class="${u.activo ? '' : 'q-fila--inactiva'}"><td><div class="demo-identidad"><span class="demo-avatar" aria-hidden="true">${e(u.nombre.split(/\s+/).slice(0, 2).map((v) => v[0]).join(''))}</span><strong>${e(u.nombre)}</strong></div></td><td>${e(u.usuario)}</td><td>${e(estado.roles.find((r) => r.id === u.rol)?.nombre || 'Rol no disponible')}</td><td>${activo(u.activo)}</td><td><div class="q-acciones">${boton('Consultar', 'usuario-ver', 'q-btn--compacto', `data-id="${u.id}"`)}${boton('Editar', 'usuario-editar', 'q-btn--compacto', `data-id="${u.id}"`)}${boton(u.activo ? 'Desactivar' : 'Activar', 'usuario-estado', `q-btn--compacto ${u.activo ? 'q-btn--destructivo' : 'q-btn--reactivar'}`, `data-id="${u.id}"`)}</div></td></tr>`).join(''), 'Usuarios demostrativos');
  if (!datos.length) $('listado').append(crearEstado(estado.usuarios.length ? 'sin-coincidencias' : 'vacio', { mensaje: 'No hay usuarios demostrativos que mostrar.', accion: () => { estado.filtros = { q: '', rol: '', estado: '' }; estado.pagina = 1; render(); }, textoAccion: 'Limpiar filtros' }));
  $('contador').textContent = `${datos.length} resultados · ${estado.usuarios.length} usuarios demostrativos · 10 por página`;
  $('pagina').textContent = `${estado.pagina} / ${paginas}`; $('anterior').disabled = estado.pagina <= 1; $('siguiente').disabled = estado.pagina >= paginas;
}
function datosFormulario() {
  const f = $('form').elements;
  if (editor.tipo === 'usuario') return { nombre: f.nombre.value.trim(), usuario: f.usuario.value.trim(), correo: f.correo.value.trim(), telefono: f.telefono.value.trim(), rol: f.rol.value, activo: f.activo.checked };
  return { nombre: f.nombre.value.trim(), descripcion: f.descripcion.value.trim(), activo: f.activo.checked,
    permisos: [...$('campos').querySelectorAll('[data-permiso]:checked')].map((n) => n.dataset.permiso).sort() };
}
function huella() { return editor && !editor.consulta ? JSON.stringify(datosFormulario()) : ''; }
function abrir(tipo, id, b, consulta = false) {
  foco = b; editor = { tipo, id, consulta };
  const d = (tipo === 'usuario' ? estado.usuarios : estado.roles).find((d) => d.id === id);
  $('error').replaceChildren();
  $('titulo').textContent = consulta ? 'Consultar usuario demostrativo' : `${id ? 'Editar' : 'Crear'} ${tipo === 'usuario' ? 'usuario' : 'rol y permisos'} · demostración`;
  if (tipo === 'usuario') {
    $('campos').innerHTML = `<div class="demo-form-grid">${campo('usr-nombre', 'nombre', 'Nombre completo *', d?.nombre, 'required minlength="2" maxlength="100" autocomplete="off"')}${campo('usr-usuario', 'usuario', 'Nombre de usuario *', d?.usuario, 'required minlength="3" maxlength="40" pattern="[a-zA-Z0-9._\\-]+" autocomplete="off"')}${campo('usr-correo', 'correo', 'Correo electrónico (opcional)', d?.correo, 'maxlength="254" autocomplete="off"', 'email')}${campo('usr-telefono', 'telefono', 'Teléfono (opcional)', d?.telefono, 'maxlength="25" autocomplete="off"', 'tel')}
      <label class="q-campo"><span>Rol *</span><select id="usr-rol" name="rol" class="q-control" required><option value="">Selecciona un rol</option>${estado.roles.filter((r) => r.activo || r.id === d?.rol).map((r) => `<option value="${r.id}" ${r.id === d?.rol ? 'selected' : ''}>${e(r.nombre)}${r.activo ? '' : ' (inactivo)'}</option>`).join('')}</select></label>
      <label class="demo-switch"><input id="usr-activo" name="activo" type="checkbox" ${d?.activo !== false ? 'checked' : ''}><span>Usuario activo</span></label></div><p class="q-ayuda">Este formulario no crea accesos al sistema ni solicita contraseñas.</p>`;
  } else {
    $('campos').innerHTML = `<div class="demo-form-grid">${campo('usr-nombre', 'nombre', 'Nombre del rol *', d?.nombre, 'required minlength="2" maxlength="60"')}<label class="q-campo"><span>Descripción</span><textarea id="usr-descripcion" name="descripcion" class="q-control" maxlength="300" rows="2">${e(d?.descripcion)}</textarea></label><label class="demo-switch"><input id="usr-activo" name="activo" type="checkbox" ${d?.activo !== false ? 'checked' : ''}><span>Rol activo</span></label></div>
      <div class="demo-fila"><h4 class="q-panel__titulo">Matriz de permisos</h4><div class="q-acciones">${boton('Seleccionar todo', 'permisos-todos', 'q-btn--compacto')}${boton('Limpiar selección', 'permisos-limpiar', 'q-btn--compacto')}</div></div>
      <p class="q-ayuda">Solo acciones pertinentes a cada módulo. No modifican autorizaciones reales.</p>
      ${tabla(['Módulo', ...Object.values(acciones)], modulosPermisos.map(([id, label, disponibles]) => `<tr><th scope="row"><label><input type="checkbox" data-modulo-permisos="${id}" aria-label="Seleccionar permisos de ${label}"> ${label}</label></th>${Object.entries(acciones).map(([a, texto]) => `<td>${disponibles.includes(a) ? `<input type="checkbox" data-permiso="${id}:${a}" aria-label="${texto} en ${label}" ${d?.permisos.includes(`${id}:${a}`) ? 'checked' : ''}>` : '<span class="q-ayuda" aria-label="No aplica">—</span>'}</td>`).join('')}</tr>`).join(''), 'Permisos demostrativos por módulo')}
      <p id="usr-permisos-contador" class="q-ayuda" role="status"></p>`;
    actualizarMatriz();
  }
  $('guardar').hidden = consulta; $('cancelar').textContent = consulta ? 'Cerrar' : 'Cancelar';
  $('campos').querySelectorAll('input,select,textarea').forEach((n) => { n.disabled = consulta; });
  inicial = huella(); $('modal').showModal();
  (consulta ? $('cancelar') : $('nombre')).focus();
}
function actualizarMatriz() {
  for (const [id] of modulosPermisos) {
    const inputs = [...$('campos').querySelectorAll(`[data-permiso^="${id}:"]`)], n = inputs.filter((n) => n.checked).length;
    const cabecera = $('campos').querySelector(`[data-modulo-permisos="${id}"]`);
    cabecera.checked = n === inputs.length; cabecera.indeterminate = n > 0 && n < inputs.length;
  }
  $('permisos-contador').textContent = `${$('campos').querySelectorAll('[data-permiso]:checked').length} permisos seleccionados (demostrativos)`;
}
function cerrar() { if (!editor || huella() === inicial || confirm('¿Descartar los cambios demostrativos sin guardar?')) $('modal').close(); }
function error(campoId, mensaje) {
  $('error').replaceChildren(crearEstado('validacion', { mensaje }));
  const n = $(`${campoId}`); n?.setCustomValidity?.(mensaje); n?.focus(); n?.reportValidity?.();
}
function guardar(ev) {
  ev.preventDefault(); if (!editor || editor.consulta || !$('form').reportValidity()) return;
  const d = datosFormulario(), lista = editor.tipo === 'usuario' ? estado.usuarios : estado.roles;
  const fallo = (editor.tipo === 'usuario' ? validarUsuario : validarRol)(d, estado, editor.id);
  if (fallo) { error(...fallo); return; }
  if (editor.id && lista.find((d) => d.id === editor.id).activo && !d.activo && !confirm('¿Desactivar este registro demostrativo?')) return;
  if (editor.id) Object.assign(lista.find((d) => d.id === editor.id), d);
  else lista.push({ id: crypto.randomUUID(), ...d });
  $('modal').close(); render(); notificar('Registro guardado');
}
function cambiarEstado(tipo, id) {
  const d = (tipo === 'usuario' ? estado.usuarios : estado.roles).find((d) => d.id === id); if (!d) return;
  const siguiente = { ...d, activo: !d.activo };
  const fallo = (tipo === 'usuario' ? validarUsuario : validarRol)(siguiente, estado, id);
  if (fallo) { $('aviso').replaceChildren(crearEstado('validacion', { mensaje: fallo[1] })); $('aviso').scrollIntoView({ block: 'nearest' }); return; }
  if (!confirm(`¿${d.activo ? 'Desactivar' : 'Activar'} «${d.nombre}» únicamente en la demostración?`)) return;
  d.activo = !d.activo; $('aviso').replaceChildren(); render(); notificar('Estado actualizado');
}
function actuar(ev) {
  const b = ev.target.closest('[data-demo]'); if (b) {
    const a = b.dataset.demo, id = b.dataset.id;
    if (a === 'pestana') { estado.pestana = b.dataset.pestana; render(); }
    if (a === 'nuevo') abrir(estado.pestana === 'usuarios' ? 'usuario' : 'rol', null, b);
    if (a === 'usuario-ver' || a === 'usuario-editar') abrir('usuario', id, b, a === 'usuario-ver');
    if (a === 'rol-editar') abrir('rol', id, b);
    if (a === 'cerrar') cerrar();
    if (a === 'usuario-estado' || a === 'rol-estado') cambiarEstado(a.startsWith('usuario') ? 'usuario' : 'rol', id);
    if (a === 'asociados') { estado.pestana = 'usuarios'; estado.filtros = { q: '', rol: id, estado: '' }; estado.pagina = 1; render(); $('f-rol').focus(); }
    if (a === 'limpiar') { estado.filtros = { q: '', rol: '', estado: '' }; estado.pagina = 1; render(); $('q').focus(); }
    if (a === 'anterior' || a === 'siguiente') { estado.pagina += a === 'anterior' ? -1 : 1; renderListado(); }
    if (a === 'permisos-todos' || a === 'permisos-limpiar') { $('campos').querySelectorAll('[data-permiso]').forEach((n) => { n.checked = a === 'permisos-todos'; }); actualizarMatriz(); }
  }
  if (ev.target.matches('[data-modulo-permisos]')) {
    $('campos').querySelectorAll(`[data-permiso^="${ev.target.dataset.moduloPermisos}:"]`).forEach((n) => { n.checked = ev.target.checked; }); actualizarMatriz();
  }
}
window.addEventListener('beforeunload', (ev) => { if (editor && huella() !== inicial) { ev.preventDefault(); ev.returnValue = ''; } });
document.getElementById('admin-salir')?.addEventListener('click', () => {
  if (montado) { $('modal').close(); editor = null; $('campos').replaceChildren(); $('error').replaceChildren(); $('aviso').replaceChildren(); estado = crearEstadoUsuarios(); render(); }
});
export function cargarUsuarios() { if (!montado) { montar(); montado = true; render(); } }
