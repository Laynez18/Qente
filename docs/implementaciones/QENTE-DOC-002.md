# QENTE-DOC-002-B — Consolidación y reorganización documental

**Tipo:** intervención exclusivamente documental. **Fecha:** 2026-12-03.
**Estado:** implementado localmente; pendiente de revisión del propietario.
No se modificó código, configuración, dependencias, base de datos ni infraestructura.
Sin staging, commits, push ni despliegues.

Plan de referencia: [QENTE-DOC-002-PLAN](../historico/QENTE-DOC-002-PLAN.md).

## 1. Resultado

- Una única guía permanente: `AGENTS.md`.
- Estado vigente separado del histórico en `docs/ESTADO_PROYECTO.md`.
- Fuentes únicas por ámbito: arquitectura, reglas y pruebas.
- Informes clasificados por responsabilidad real, sin renombrar identificadores.
- Histórico conservado en `docs/historico/`.
- Cero enlaces Markdown relativos rotos.

## 2. Lectura obligatoria

| Momento | Documentos | Líneas | Palabras | Bytes |
|---|---|---:|---:|---:|
| Antes | `AGENTS.md` + `docs/AGENTS.md` + `ESTADO_PROYECTO.md` | 989 | 7.911 | 67.912 |
| Después | `AGENTS.md` + `ESTADO_PROYECTO.md` | 234 | 1.595 | 12.563 |
| Reducción | — | **76,3 %** | **79,8 %** | **81,5 %** |

`AGENTS.md` quedó en 104 líneas (objetivo orientativo 60–100) y
`ESTADO_PROYECTO.md` en 130 líneas (objetivo 80–150). Se priorizó no perder
contenido relevante sobre cumplir el límite exacto.

El total de `docs/` pasó de 36 a 39 archivos (7.941 → 8.392 líneas; 497.702 →
522.471 bytes) porque se conservaron dos copias históricas y se creó `PRUEBAS.md`.
Ese crecimiento no afecta la lectura obligatoria ni se carga por rutina.

## 3. Archivos trasladados

| Origen | Destino |
|---|---|
| `docs/QENTE-001.md`, `002`, `003`, `003-A`, `004-B`, `004-C`, `005-B`, `005-C`, `006`, `006-A`, `007`, `008`, `008-BC` | `docs/implementaciones/` |
| `docs/QENTE-004-A.md`, `005-A` | `docs/mejoras-visuales/` |
| `docs/QENTE-008-A.md`, `009-A` | `docs/mejoras-visuales/` |
| `docs/QENTE-008-FIX-01.md` | `docs/incidencias/` |
| `docs/QENTE-DOC-002-PLAN.md` | `docs/historico/` |
| `docs/AGENTS.md` | Eliminado tras consolidar; copia en `docs/historico/DOCS_AGENTS_2026-12-03.md` |
| `docs/ESTADO_PROYECTO.md` (versión anterior) | Copia en `docs/historico/ESTADO_PROYECTO_2026-12-03.md` |

`QENTE-004-A` y `QENTE-005-A` se clasificaron como visuales por su contenido
predominante. `QENTE-006-A` permanece en `implementaciones/` porque incluye cambios
funcionales mínimos además del diseño. No se fragmentó ningún informe.

## 4. Documentos consolidados

| Contenido | Origen | Destino |
|---|---|---|
| Identidad, método, restricciones, inicio/cierre y estados de evidencia | `AGENTS.md` raíz + `docs/AGENTS.md` §1, §4, §5, §10, §11 | `AGENTS.md` |
| Arquitectura, mapa de archivos, runtime, configuración y contratos de seguridad | `docs/AGENTS.md` §2, §6, §7, §9 + `ARQUITECTURA.md` | `docs/ARQUITECTURA.md` |
| Política de validación, aislamiento, scripts y pruebas destructivas | `docs/AGENTS.md` §8 + `ARQUITECTURA.md` §8 + `README.md` | `docs/PRUEBAS.md` (nuevo) |
| Estado vigente, pendientes y próxima acción | `docs/ESTADO_PROYECTO.md` | `docs/ESTADO_PROYECTO.md` reescrito |
| Cronología e instrucciones históricas | `docs/ESTADO_PROYECTO.md` anterior | `docs/historico/ESTADO_PROYECTO_2026-12-03.md` |

## 5. Duplicaciones resueltas

- Protocolo de inicio y cierre: ahora solo en `AGENTS.md`.
- Orden de módulos: norma en `REGLAS_NEGOCIO.md` §1; `AGENTS.md` no repite la lista.
- Runtime, configuración y contratos técnicos: solo en `ARQUITECTURA.md`.
- Política y scripts de prueba: solo en `PRUEBAS.md`; `README.md` y `ARQUITECTURA.md` enlazan.
- Persistencia: configuración en `ARQUITECTURA.md`; estado y certeza en `ESTADO_PROYECTO.md`;
  evidencia histórica en las incidencias.
- Continuidad de Compras: concentrada en `ESTADO_PROYECTO.md`; cada informe conserva
  un aviso breve.
- Cronología de Mejoras visuales: retirada de `DISENO_VISUAL.md` y `PLAN_IMPLEMENTACION.md`;
  el estado vive en `ESTADO_PROYECTO.md`.

## 6. Contradicciones corregidas

- Node mínimo unificado en 22.13+; se aclara que 22.5/22.12 son mínimos antiguos.
- Persistencia: se distingue «confirmada por el propietario en QENTE-006» de
  «configuración exacta de Railway no verificada».
- README: se retiró la invitación a borrar `data/qente.db` para resetear y se
  advirtió que las bajas de catálogo son lógicas.
- README: se marcaron como históricas/parciales las descripciones antiguas de
  funcionalidades, endpoints, estructura y pruebas.
- `QENTE-008.md`: marcado como planificación histórica superada; se eliminó la
  afirmación de que Compras seguía siendo un contenedor pendiente.
- Se retiraron las frases «próxima intervención QENTE-008» de `DISENO_VISUAL.md`,
  `PLAN_IMPLEMENTACION.md` y los avisos de UI-005/UI-006/UI-007.
- Cabeceras de `ARQUITECTURA.md` y `REGLAS_NEGOCIO.md` actualizadas a FIX-01/UI-008-A.
- Los tres enlaces a `QENTE-UI-008-A.md` apuntan ahora a `mejoras-visuales/`.

## 7. Información histórica preservada

- Copia íntegra de la guía anterior: `docs/historico/DOCS_AGENTS_2026-12-03.md`.
- Copia íntegra del estado anterior, con su cronología y registro Git:
  `docs/historico/ESTADO_PROYECTO_2026-12-03.md`.
- Plan de auditoría: `docs/historico/QENTE-DOC-002-PLAN.md`.
- Informes de Compras conservados como intervenciones independientes:
  `implementaciones/QENTE-008.md`, `implementaciones/QENTE-008-BC.md`,
  `mejoras-visuales/QENTE-008-A.md`, `incidencias/QENTE-008-FIX-01.md`,
  `mejoras-visuales/QENTE-UI-008-A.md`.
- Incidencias y evidencias sin cambios de contenido: `incidencias/`.
- Las menciones históricas a rutas antiguas dentro de informes se conservaron;
  solo se recalcularon los enlaces para que sigan resolviendo.
- No se atribuyeron hechos posteriores a QENTE-DOC-001.

## 8. Comprobaciones realizadas

- `git status --short` y `git log -1 --oneline` antes de intervenir:
  árbol limpio salvo el plan de auditoría; `HEAD 1fb0215`, «versión 0.8».
- Copia temporal de `docs/`, `AGENTS.md` y `README.md` antes de modificar.
- Comprobador de enlaces relativos sobre `AGENTS.md`, `README.md` y todos los `.md`
  de `docs/`: **0 enlaces rotos**.
- Búsqueda de frases obsoletas en documentos vivos: sin resultados salvo la
  aclaración intencional sobre versiones antiguas de Node.
- Verificación de que `docs/AGENTS.md` no existe y `AGENTS.md` raíz sí.
- Medición de líneas, palabras y bytes antes y después.
- No se ejecutaron servidores, pruebas funcionales, migraciones ni despliegues.

## 9. Pendientes y límites

- La aceptación de esta reorganización corresponde al propietario.
- El README conserva secciones históricas marcadas; una reescritura completa no
  estaba autorizada.
- Los informes históricos pueden contener instrucciones ya superadas como parte
  de su registro; no son estado vigente.
- Compras sigue en validación integral; terminología, vinculación de artículos,
  modalidades, formularios compactos, minimapa, UI-008-B y Ventas persistente
  siguen pendientes según `ESTADO_PROYECTO.md`.
- No se cerró ninguna incidencia ni se declaró aceptación alguna.
