# QENTE-MVP-FINAL — Consolidación local

2026-12-04. **Implementado localmente; verificación crítica aislada.**
Sin aceptación visual, commit, push, despliegue ni migración operativa.

## Implementaciones y correcciones

- Reportes: indicadores comparativos tabulados y selector de una perspectiva por
  sección; tabla inicial, orden del conjunto completo, selección entre páginas,
  detalle de fila/compra, encabezados fijos, desplazamiento controlado, importes
  alineados, filas alternadas y subtotales. Conserva gráficos complementarios
  y exportación XLSX/PDF/impresión de **todo el filtro**.
- Se reutilizan las diez secciones. Se añadieron perspectivas de artículos
  críticos/adquiridos, frecuencia de merma, composición por presentación,
  rendimiento comercial y cobros por método/operación.
- Filtros: la navegación enviaba `null` y `aplicarContexto` fallaba antes de poblar
  fechas/agrupación. Ahora acepta contexto ausente, calcula el período vigente y
  sincroniza agrupación interna/selector. Predeterminado: **Este mes**; fechas ISO
  internamente, presentación nativa del navegador; obligatorias únicamente en
  rango personalizado. Selectores aprobados de producto/presentación conservados.
- Campana: contador, desplegable paginado, lectura individual/todas persistente
  por administrador. Entidad, identificador, fecha, prioridad, destino y resolución
  separados de lectura. Índice único por causa activa; otra recurrencia genera
  otra ocurrencia. Recuperación es información histórica, no una alerta pendiente.
- Fuente compartida `server/services/notificaciones.js`: agotados, stock bajo,
  compras por recibir, pedidos por entregar, entregados sin cobrar, composición
  inválida, caja anterior abierta, diferencias de cierre y recuperación.
  También conserva devoluciones pendientes y mermas recientes.
- Reconciliación antes/después de escrituras administrativas y al consultar la
  campana; actualización cliente al operar/abrir y cada 60 segundos con la
  aplicación visible. Las recargas no generan nuevas ocurrencias.
  Un fallo de sincronización se registra sin revertir una operación comercial
  confirmada; la próxima lectura reintenta.
- Encabezado: Caja abierta/cerrada desde el servicio existente, acceso a
  Ventas → Caja; sin sistema de turnos ni módulo de navegación nuevo.
- Dashboard conserva gráficas/controles independientes; sus alertas usan la fuente
  compartida. UI-FINAL-01, vitrina, históricos y bases demo/operativa conservados.
  Nuevos componentes reutilizan escala, skeletons, estados y feedback.

## Comprobaciones y resultados

En bases temporales aisladas con `NODE_ENV=test`:

| Comando | Resultado |
|---|---|
| `node test/integridad-analitica.cjs` | OK: recepción/CPP, reservas/consumo, reconocimiento, cobros, históricos/NULL, anulación/devolución, filtros, exportación completa XLSX/PDF/HTML y HTTP privado |
| `node test/integridad-comprobantes-ventas.cjs` | OK: PDF BLOB/snapshots, concurrencia, fallo/reintento sin recobro, anulación, descarga privada y reapertura |
| `node test/integridad-mvp-final.cjs` | OK: nueve acontecimientos, migración idempotente, rollback, resolución/lectura separadas, recurrencia, persistencia por usuario, ausencia de ventas, coherencia con Dashboard y HTTP 401/400/403 |

Integridad SQLite/FK correcta; respaldo previo y reapertura sin pendientes
comprobados. Sintaxis de JS modificados comprobada.
Sin pruebas UI/E2E, suites generales ni comprobaciones remotas.

## Migración y publicación pendiente

Nueva migración **QENTE-MVP-FINAL**: `notificaciones`,
`notificaciones_lecturas`, índice único de causa activa y registro en el diario.
Aditiva, transaccional e idempotente; respaldo previo del runner.
**No aplicada sobre la base operativa ni la demo existente.**

Tras autorización explícita para publicar:

1. Completar el checklist manual y revisar los cambios locales.
2. Verificar Node >=22.13, `NODE_ENV=production`, autenticación y `DB_PATH`
   absoluta existente en el volumen persistente Railway.
3. Obtener copia consistente verificada:
   `node scripts/respaldar-db.js <base-absoluta> <carpeta-absoluta>`.
   Conservarla fuera del repositorio y comprobar su restaurabilidad.
4. Publicar solo código autorizado; nunca bases, secretos, respaldos ni demo.
   Coordinar ventana de migración.
5. `npm start`: el runner respalda y aplica pendientes. Comprobar integridad,
   campana/caja, catálogo/históricos y persistencia tras reinicio.
   Ante fallos detener y seguir restauración documentada; no borrar WAL/SHM
   ni crear otra base silenciosamente.

## Aceptación manual pendiente y límites

- [ ] Primera entrada a Reportes sin Limpiar: fechas/agrupación válidas;
  períodos y rango personalizado completo/incompleto.
- [ ] Diez secciones: perspectivas, orden, selección, detalle, paginación,
  comparaciones y exportaciones con más de diez registros.
- [ ] Campana: acontecimientos, contador, lectura individual/todas, nueva sesión,
  corrección de causas y recurrencias.
- [ ] Destinos/contexto, Caja real y conservación del Dashboard interactivo.
- [ ] Escritorio al 100 %, pantalla baja/móvil, teclado/foco, contraste,
  skeletons, errores y estados sin actividad comercial.

Los destinos abren módulo/apartado y conservan el identificador de entidad;
no abren automáticamente formularios de edición. Cambios SQL externos se
reconcilian al consultar: no se reconstruyen transiciones intermedias sin
observación. Diferencias históricas de caja permanecen como evidencia; leer
no borra causas ni modifica cierres inmutables.
No se certifica aceptación visual ni publicación.

## Archivos

`public/admin.html`, `public/css/mvp-final.css`, `public/js/{admin,api,analitica,notificaciones}.js`,
`public/js/analitica/{estado,controlador,componentes}.js`,
`server/almacenamiento.js`, `server/routes/{admin,notificaciones}.js`,
`server/services/{analitica,notificaciones}.js`, `server/migrations/notificaciones.js`,
`test/integridad-mvp-final.cjs` y documentación de estado/arquitectura/pruebas.
