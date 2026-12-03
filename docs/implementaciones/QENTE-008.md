# QENTE-008 — Compras

> **Documento histórico de planificación.** Superado por
> [QENTE-008-BC](QENTE-008-BC.md),
> [QENTE-008-FIX-01](../incidencias/QENTE-008-FIX-01.md) y
> [QENTE-UI-008-A](../mejoras-visuales/QENTE-UI-008-A.md). No es estado vigente ni
> autorización para nuevas etapas. Se conserva como registro del alcance previsto.
> El estado actual de Compras está en [ESTADO_PROYECTO.md](../ESTADO_PROYECTO.md).

## Punto de partida

- QENTE se orienta a prototipo funcional de alta fidelidad: priorizar diseño,
  experiencia de usuario y presentación comercial, conservando las reglas,
  seguridad e integridad existentes. No reinventar el proyecto ni simular éxitos.
- En esta planificación, Compras era un contenedor pendiente; el acceso desde
  «Entrada de artículos» no demostraba recepción implementada. Esa situación fue
  superada por QENTE-008-B/C y su corrección FIX-01.
- Proveedores y ofertas referenciales ya existen en QENTE-007, con validación
  manual pendiente. Minimapa y enlace superior a Google Maps quedan para una
  mejora futura independiente de Proveedores, no como requisito de Compras.
- UI-005/006/007 implementadas localmente; pendientes de validación/aceptación.
  Recetas/006-A es referencia UX; reutilizar UI-002/003/núcleo UI-004 desde el inicio.
  No cerrar Mejoras visuales por pasar a esta intervención.

## Recuperación mínima en la próxima sesión

1. Leer `AGENTS.md`, `docs/AGENTS.md` y `docs/ESTADO_PROYECTO.md`; consultar Git.
2. Consultar `docs/REGLAS_NEGOCIO.md` (Compras futura, movimientos/costos y
   Proveedores), `docs/ARQUITECTURA.md` solo en lo pertinente y
   `docs/QENTE-007.md` («Preparación futura, no implementación de Compras»).
3. Consultar `docs/mejoras-visuales/DISENO_VISUAL.md` y
   `PLAN_IMPLEMENTACION.md`; revisar solo los componentes/archivos necesarios.
4. Presentar y confirmar con el propietario el alcance de Compras: recorridos,
   formularios, estados y qué debe ser funcional en esta entrega. No inferir
   órdenes, pagos, recepción, valoración o una política de costo nueva.
5. Antes de implementar, acordar cualquier necesidad de backend/API/persistencia
   y su autorización específica; no abrir/migrar bases operativas por rutina.

## Restricciones de continuidad

Ofertas actuales no son historial de adquisiciones. El diseño futuro documentado
prevé snapshots propios y revalidación; no afirmar que ya existen ni definir
reglas de recepción/valoración unilateralmente. Mantener catálogos independientes,
stock transaccional, costo desconocido distinto de cero y contratos existentes.
Sin commits, push, despliegues ni infraestructura sin autorización separada.

No se han modificado código/datos ni ejecutado pruebas para preparar este documento.
