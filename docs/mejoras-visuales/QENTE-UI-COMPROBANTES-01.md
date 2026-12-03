# QENTE-UI-COMPROBANTES-01 — Identificación visual de adjuntos

2026-12-03. **Implementado localmente; validación manual pendiente.**

Consulta de Compras muestra «Sin comprobante adjunto» cuando `adjuntos` está
vacío y «✓ Comprobante adjuntado» con `q-estado q-tono--exito` cuando hay archivos
guardados. Una referencia textual o un archivo seleccionado sin guardar no
acreditan adjunto. Nombres, consulta/descarga y carácter opcional intactos.
Estado reconstruido desde API al guardar satisfactoriamente y al reconsultar.

La lógica existente añade archivos, **no soporta sustitución**. La primera carga
se identifica como «Adjuntar comprobante» y las posteriores como «Adjuntar más
archivos», aclarando que no sustituyen los existentes. Sin nuevas operaciones.

Archivos: render de `public/js/compras.js`; versiones de caché en
`public/js/admin.js` y `public/admin.html`. Componentes existentes, sin CSS,
backend, almacenamiento, CPP, cantidades o movimientos modificados.

Comprobaciones: `node --check` en ambos JS y `git diff --check`; revisión estática
del estado basado en archivos confirmados y recarga desde API. Sin pruebas UI,
servidor, bases, commits, push o despliegues. Cambios previos de costos preservados.
Pendiente manual: compra sin archivos (incluso con referencia), archivo elegido
sin guardar, carga inicial, nuevas cargas, regreso a consulta y descarga.

En las fuentes existentes se registran además decisiones aprobadas de
responsabilidades/analítica y orden de desarrollo, **solo como planificación**.
Validación manual de Compras favorable en los recorridos comunicados por el
propietario; aceptación integral todavía pendiente.
