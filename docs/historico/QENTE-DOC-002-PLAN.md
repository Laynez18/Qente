# QENTE-DOC-002-A — Auditoría documental y plan de reorganización

**Tipo:** auditoría y planificación. **Fecha:** 2026-12-03.
**Estado:** propuesta; **no se modificó ningún documento existente, código, configuración, base de datos ni infraestructura.**
**Entregable único:** este archivo. La ejecución correspondería a QENTE-DOC-002-B, previa autorización.

---

## 0. Resumen ejecutivo

La documentación de QENTE no sufre un problema de falta de contenido, sino de **crecimiento por acumulación**. Cada intervención añadió estado, continuidad y repetidores de reglas a documentos que deberían ser estables. El resultado es un corpus correcto en fondo pero costoso y propenso a contradicciones de vigencia.

Hallazgos principales:

1. **35 documentos Markdown** en `docs/`: **7.110 líneas, 55.071 palabras y 443.298 bytes**.
2. La **lectura obligatoria actual** (`AGENTS.md` + `docs/AGENTS.md` + `docs/ESTADO_PROYECTO.md`) suma **989 líneas, 7.914 palabras y 67.912 bytes**.
3. `docs/ESTADO_PROYECTO.md` concentra **686 líneas**, de las cuales aproximadamente **495 (72 %)** son narrativa histórica, continuidad repetida o registro de Git, no estado vigente.
4. `docs/AGENTS.md` dedica **73 de sus 277 líneas** a una cronología de UI-005…UI-008-A dentro de una guía que se declara permanente.
5. Existen **12 duplicaciones confirmadas**, **12 contradicciones confirmadas**, **1 causa raíz de enlaces rotos** (3 apariciones), **6 problemas de clasificación** y **6 solapamientos de responsabilidad**.
6. El problema previamente identificado sobre `QENTE-UI-008-A.md` es real: el archivo está en `docs/mejoras-visuales/`, pero tres documentos lo enlazan como si estuviera en `docs/`.
7. El trío `QENTE-008.md` / `QENTE-008-A.md` / `QENTE-008-BC.md` **no tiene duplicación real de alcance**: son planificación, informe visual e informe funcional. La duplicación está en los avisos de continuidad añadidos después, no en el contenido propio.
8. `docs/AGENTS.md` **es eliminable** tras trasladar su contenido técnico a `ARQUITECTURA.md`, `PRUEBAS.md` y `AGENTS.md`. Es viable y recomendable.
9. La reorganización propuesta reduce la lectura obligatoria a **~400–480 líneas / ~28–35 KB**, es decir, **~51–60 % menos líneas** y **~48–59 % menos bytes**.
10. Todo el conocimiento técnico, las reglas aprobadas y las evidencias históricas pueden conservarse moviéndolas, no borrándolas.

**Veredicto:** reorganización viable sin pérdida de conocimiento, con riesgo principal en la reescritura de enlaces y en el traslado del histórico de `ESTADO_PROYECTO.md`.

---

## 1. Alcance, método y límites

### 1.1 Inspeccionado

- `AGENTS.md` de la raíz.
- `docs/AGENTS.md`, `docs/ESTADO_PROYECTO.md`, `docs/ARQUITECTURA.md`, `docs/REGLAS_NEGOCIO.md`.
- Estructura completa de `docs/` (35 archivos).
- Informes `QENTE-008.md`, `QENTE-008-A.md`, `QENTE-008-BC.md`, `QENTE-008-FIX-01.md` y `QENTE-UI-008-A.md`.
- `docs/mejoras-visuales/DISENO_VISUAL.md` y `PLAN_IMPLEMENTACION.md` (encabezados y secciones de continuidad).
- Encabezados y secciones de estado de `QENTE-007.md`, `QENTE-009-A.md` y de las incidencias.
- `README.md` como fuente externa de duplicación.
- Grafo de enlaces relativos entre documentos Markdown.

### 1.2 No inspeccionado en profundidad

- Código fuente, dependencias, configuración, bases de datos o infraestructura.
- Informes antiguos completos; solo se abrieron cuando fue necesario para resolver duplicación o vigencia.
- No se ejecutaron servidores, pruebas, migraciones ni comandos de escritura.

### 1.3 Línea base

- `git status --short`: sin cambios pendientes al iniciar esta auditoría.
- `HEAD`: `1fb0215`, mensaje «versión 0.8».
- Los cinco commits recientes comparten el mismo mensaje genérico, lo que reduce la trazabilidad histórica desde Git; la documentación es la principal fuente de contexto.

### 1.4 Criterio de clasificación

| Código | Significado |
|---|---|
| **N0** | Lectura obligatoria al iniciar cualquier sesión |
| **N1** | Consulta por ámbito (negocio, arquitectura, pruebas) |
| **N2** | Informe de la intervención concreta |
| **N3** | Histórico o auditoría; no se lee por rutina |

| Etiqueta | Significado |
|---|---|
| **P** | Guía permanente |
| **I** | Informe de implementación |
| **V** | Documento visual o de diseño |
| **X** | Incidencia o corrección |
| **H** | Histórico o superado |

---

## 2. Diagnóstico general

### 2.1 Causa raíz

No hay una regla de **fuente única por materia**. Como consecuencia:

- El estado vigente se escribe en `ESTADO_PROYECTO.md`, pero también en `docs/AGENTS.md`, en `DISENO_VISUAL.md`, en `PLAN_IMPLEMENTACION.md` y en el encabezado de cada informe.
- Las reglas comerciales se repiten en `REGLAS_NEGOCIO.md`, `ESTADO_PROYECTO.md`, `ARQUITECTURA.md` y los informes.
- Los procedimientos técnicos se repiten en `AGENTS.md`, `ARQUITECTURA.md`, `README.md` e incidencias.
- La continuidad se escribe en cinco lugares con fechas distintas; el lector debe reconstruir cuál es la última.

### 2.2 Focos cuantificados

| Foco | Evidencia | Impacto |
|---|---|---|
| `ESTADO_PROYECTO.md` §1 | líneas 7–440, ~434 líneas | Estado vigente mezclado con historial |
| `ESTADO_PROYECTO.md` §5 | líneas 537–603, ~67 líneas | Registro Git histórico dentro del estado |
| `docs/AGENTS.md` §1 | líneas 7–79, ~73 líneas | Cronología en guía permanente |
| Avisos «próxima intervención QENTE-008» | 5 documentos | Pendiente ya ejecutado |
| Historia de persistencia | 5 documentos | Versiones distintas de la misma verdad |
| Política CPP | 5 documentos | Regla aprobada repetida con matices |

### 2.3 Severidad

| Severidad | Problemas | Consecuencia |
|---|---|---|
| **Alta** | Duplicación AGENTS/ESTADO, histórico en ESTADO, enlaces rotos, «QENTE-008 pendiente» en 5 archivos, contradicciones de README | Un agente puede iniciar con contexto equivocado |
| **Media** | Clasificación irregular, ausencia de `PRUEBAS.md`, solapamiento arquitectura/persistencia, fila UI-008-A ausente | Lectura innecesaria y búsqueda manual |
| **Baja** | Fechas de cabecera desactualizadas, naming QENTE-008-A vs QENTE-UI-008-A | Ruido y confusión menor |

---

## 3. Verificación de los problemas previamente identificados

| # | Problema previo | Veredicto | Evidencia |
|---|---|---|---|
| 1 | Duplicación parcial entre `AGENTS.md` y `docs/AGENTS.md` | **CONFIRMADO** | Restricciones, protocolo de inicio/cierre, identidad y enlaces repetidos; `AGENTS.md` delega y `docs/AGENTS.md` vuelve a explicar lo mismo |
| 2 | Acumulación de estados históricos en `docs/AGENTS.md` | **CONFIRMADO** | §1 (73 líneas) narra UI-005, UI-006, UI-007, UI-008-A, 008-B/C, FIX-01 y 009-A |
| 3 | `QENTE-008-FIX-01.md` fuera de `incidencias/` | **CONFIRMADO** | Está en `docs/`; es una corrección con informe propio y la estructura objetivo ubica correcciones en `incidencias/` |
| 4 | Referencia incorrecta a `QENTE-UI-008-A.md` desde `docs/AGENTS.md` | **CONFIRMADO** | `docs/AGENTS.md:66` enlaza `QENTE-UI-008-A.md`; el archivo real está en `docs/mejoras-visuales/` |

Ampliación del punto 4: el mismo enlace roto aparece en `docs/ESTADO_PROYECTO.md:10` y en `docs/mejoras-visuales/PLAN_IMPLEMENTACION.md:5`. Son tres síntomas de una única causa y deben corregirse juntos.

---

## 4. Inventario documental

### 4.1 Documentos principales

| Archivo | Líneas | Palabras | Bytes | Clase | Responsabilidad actual | Uso |
|---|---:|---:|---:|---|---|---|
| `AGENTS.md` | 26 | 186 | 1.417 | P | Entrada y restricciones; delega en `docs/AGENTS.md` | N0 |
| `docs/AGENTS.md` | 277 | 2.080 | 16.930 | P | Guía permanente + cronología + arquitectura + pruebas | N0 |
| `docs/ESTADO_PROYECTO.md` | 686 | 5.648 | 49.565 | P | Estado, historial, matriz, Railway, Git e incidencias | N0 |
| `docs/ARQUITECTURA.md` | 380 | 2.588 | 21.426 | P | Arquitectura, persistencia, migraciones, respaldos | N1 |
| `docs/REGLAS_NEGOCIO.md` | 462 | 3.918 | 30.137 | P | Reglas comerciales aprobadas y orientaciones | N1 |
| `docs/PRUEBAS.md` | — | — | — | P | **No existe**; política dispersa | — |

Subtotal guías: **1.831 líneas / 120.475 bytes** incluyendo `AGENTS.md` raíz.

### 4.2 Informes en la raíz de `docs/`

| Archivo | Líneas | Palabras | Bytes | Clase | Observación |
|---|---:|---:|---:|---|---|
| `QENTE-001.md` | 137 | 1.187 | 8.369 | I | Vitrina y acceso |
| `QENTE-002.md` | 180 | 1.296 | 8.766 | I | Login y sesiones |
| `QENTE-003.md` | 141 | 1.188 | 8.695 | I | Panel inicial; navegación superada por 003-A |
| `QENTE-003-A.md` | 162 | 1.259 | 9.661 | I | Diseño de navegación; aún referenciado por Reglas |
| `QENTE-004-A.md` | 41 | 292 | 2.148 | H | Estructura visual superada por 004-B |
| `QENTE-004-B.md` | 118 | 850 | 6.338 | I | Gestión de insumos |
| `QENTE-004-C.md` | 189 | 1.417 | 11.449 | I | Consolidación de Inventario |
| `QENTE-005-A.md` | 102 | 792 | 5.814 | I | Interfaz de Productos |
| `QENTE-005-B.md` | 224 | 1.587 | 12.019 | I | Productos/categorías |
| `QENTE-005-C.md` | 204 | 1.458 | 11.101 | I | Presentaciones |
| `QENTE-006.md` | 226 | 1.693 | 14.077 | I | Recetas + FIX-01 embebido |
| `QENTE-006-A.md` | 92 | 762 | 5.823 | I | UX de Recetas |
| `QENTE-007.md` | 283 | 2.333 | 19.061 | I | Proveedores + FIX-01/FIX-02 embebidos |
| `QENTE-008.md` | 56 | 402 | 3.375 | H | Planificación superada por implementación |
| `QENTE-008-A.md` | 91 | 698 | 5.701 | V | Diseño visual de Compras |
| `QENTE-008-BC.md` | 174 | 1.319 | 11.215 | I | Compras funcional |
| `QENTE-008-FIX-01.md` | 161 | 1.162 | 10.358 | X | Corrección de adquisición |
| `QENTE-009-A.md` | 115 | 940 | 7.508 | V | Diseño visual de Ventas |

Subtotal informes raíz: **2.696 líneas / 161.478 bytes**.

### 4.3 Incidencias

| Archivo | Líneas | Palabras | Bytes | Clase | Observación |
|---|---:|---:|---:|---|---|
| `incidencias/QENTE-005-INC-01.md` | 67 | 477 | 3.602 | X | Seguimiento integrado en INC-002 |
| `incidencias/QENTE-INC-002.md` | 510 | 4.494 | 33.308 | X | Diagnóstico extenso; evidencia única |
| `incidencias/QENTE-INC-002-FIX-01.md` | 402 | 2.683 | 21.746 | X | Backend + procedimiento Railway |

Subtotal incidencias: **979 líneas / 58.656 bytes**.

### 4.4 Mejoras visuales

| Archivo | Líneas | Palabras | Bytes | Clase | Observación |
|---|---:|---:|---:|---|---|
| `DISENO_VISUAL.md` | 318 | 2.916 | 23.043 | V | Norma visual; encabezado de continuidad obsoleto |
| `PLAN_IMPLEMENTACION.md` | 167 | 1.432 | 11.922 | V | Plan; §6 contradice su propio encabezado |
| `QENTE-UI-001.md` | 182 | 1.763 | 13.757 | V | Diagnóstico y aprobación |
| `QENTE-UI-002.md` | 144 | 944 | 8.400 | V | Componentes compartidos |
| `QENTE-UI-003.md` | 166 | 1.265 | 10.431 | V | Infraestructura dinámica |
| `QENTE-UI-004.md` | 247 | 1.128 | 11.805 | V | Núcleo de plantillas |
| `QENTE-UI-005.md` | 108 | 843 | 6.810 | V | Productos |
| `QENTE-UI-006.md` | 102 | 794 | 6.712 | V | Inventario |
| `QENTE-UI-007.md` | 101 | 772 | 6.504 | V | Recetas |
| `QENTE-UI-008-A.md` | 95 | 691 | 5.722 | V | Formulario de Compras por etapas |

Subtotal mejoras visuales: **1.630 líneas / 105.106 bytes**.

### 4.5 Totales

| Ámbito | Archivos | Líneas | Palabras | Bytes |
|---|---:|---:|---:|---:|
| Guías permanentes | 4 | 1.805 | 14.232 | 118.058 |
| Informes raíz | 18 | 2.696 | 20.607 | 161.478 |
| Incidencias | 3 | 979 | 7.654 | 58.656 |
| Mejoras visuales | 10 | 1.630 | 12.556 | 105.106 |
| **Total `docs/`** | **35** | **7.110** | **55.071** | **443.298** |

No se incluye `README.md`: **281 líneas / 1.767 palabras / 12.045 bytes**.

---

## 5. Duplicaciones confirmadas

| ID | Tema | Dónde se repite | Problema | Destino propuesto |
|---|---|---|---|---|
| D-01 | Protocolo de inicio de sesión | `AGENTS.md` 7–14; `docs/AGENTS.md` §11; `ESTADO_PROYECTO.md` «Inicio recomendado»; `QENTE-008.md` «Recuperación mínima»; `README.md` | Cuatro versiones con distinto orden de lectura | `AGENTS.md` únicamente |
| D-02 | Protocolo de cierre / `/clean` | `AGENTS.md` 13–14; `docs/AGENTS.md` §10; `ESTADO_PROYECTO.md` §7 | Duplicado y con matices distintos | `AGENTS.md` únicamente |
| D-03 | Restricciones esenciales | `AGENTS.md` 16–22; `docs/AGENTS.md` §4 y §7; `REGLAS_NEGOCIO.md` §10; informes | Repetición literal o casi literal | `AGENTS.md`; reglas comerciales solo en `REGLAS_NEGOCIO.md` |
| D-04 | Orden de los diez módulos | `docs/AGENTS.md` §3; `REGLAS_NEGOCIO.md` §1; `ESTADO_PROYECTO.md` §3 | Tres fuentes con el mismo contenido | `REGLAS_NEGOCIO.md` §1 como norma; `AGENTS.md` solo recordatorio breve |
| D-05 | Runtime Node/Express/SQLite | `AGENTS.md` §6; `ARQUITECTURA.md` §1; `README.md`; `ESTADO_PROYECTO.md` §4 | Cuatro copias; README contradice la versión mínima | `ARQUITECTURA.md` §1 |
| D-06 | Tabla de responsabilidades de archivos | `docs/AGENTS.md` §2; `ARQUITECTURA.md` §2 | Tablas parcialmente distintas | `ARQUITECTURA.md` §2 |
| D-07 | Política y scripts de prueba | `AGENTS.md` §8; `ARQUITECTURA.md` §8; `README.md` «Pruebas»; cada informe | Dispersa y desactualizada en README | `docs/PRUEBAS.md` |
| D-08 | Persistencia SQLite/Railway | `ARQUITECTURA.md` §3–5; `ESTADO_PROYECTO.md` §4; `INC-002`; `INC-002-FIX-01`; `README.md` | Cinco versiones con fechas y certezas distintas | `ARQUITECTURA.md` §3–5; incidencia conserva evidencia |
| D-09 | Promedio ponderado móvil (CPP) | `REGLAS_NEGOCIO.md` §9.1; `ARQUITECTURA.md` §6.4; `QENTE-008-BC.md`; `QENTE-008-FIX-01.md`; `ESTADO_PROYECTO.md` §1 | Fórmula y condiciones repetidas | `REGLAS_NEGOCIO.md` §9.1 como norma; los demás resumen y enlazan |
| D-10 | Continuidad de Compras | `QENTE-008.md`; `QENTE-008-A.md`; `QENTE-008-BC.md`; `QENTE-008-FIX-01.md`; `QENTE-UI-008-A.md`; `ESTADO_PROYECTO.md`; `docs/AGENTS.md` | Avisos de evolución acumulados | `ESTADO_PROYECTO.md` tabla única de evolución; un aviso corto por informe |
| D-11 | Continuidad de Mejoras visuales | `docs/AGENTS.md` §1; `DISENO_VISUAL.md`; `PLAN_IMPLEMENTACION.md` §1 y §6; `ESTADO_PROYECTO.md` §1 y §7; informes UI | Cinco versiones del mismo estado | `ESTADO_PROYECTO.md`; `PLAN_IMPLEMENTACION.md` solo plan |
| D-12 | Evidencia «implementado ≠ aceptado» | `AGENTS.md` §1; `ESTADO_PROYECTO.md` §2; encabezados de todos los informes | Repetición útil pero excesiva | Mantener una definición en `AGENTS.md`; informes usan una línea estándar |

**Nota:** D-09 y D-12 son duplicaciones parcialmente justificadas: la norma debe estar en un solo lugar, pero los informes necesitan un resumen operativo. La consolidación debe reducir la copia literal, no eliminar el resumen.

---

## 6. Contradicciones, obsolescencia y clasificación

### 6.1 Contradicciones confirmadas

| ID | Contradicción | Evidencia | Resolución propuesta |
|---|---|---|---|
| C-01 | Node mínimo 22.13+ vs 22.12+ | `AGENTS.md:153`, `ARQUITECTURA.md:29`, `README.md:8` frente a `README.md:268` | Unificar en 22.13+; README enlaza a Arquitectura |
| C-02 | Persistencia pendiente vs confirmada | `README.md:9–10` y `46–48` frente a `ESTADO_PROYECTO.md:529` y `ARQUITECTURA.md:69–73` | Distinguir «persistencia confirmada por el propietario» de «configuración Railway no verificada» |
| C-03 | Borrado físico vs baja lógica | `README.md:66` y endpoints `DELETE` frente a `REGLAS_NEGOCIO.md` §2, §3, §6 | README debe marcar esa sección como histórica; reglas vigentes mandan |
| C-04 | Compras pendiente vs implementada | `QENTE-008.md:24` frente a `QENTE-008-BC.md` y `QENTE-008-FIX-01.md` | Marcar `QENTE-008.md` como histórico superado |
| C-05 | Próxima intervención QENTE-008 | `DISENO_VISUAL.md:11`, `PLAN_IMPLEMENTACION.md:158`, `QENTE-UI-005.md:7`, `QENTE-UI-006.md:7`, `QENTE-UI-007.md:7`, `ESTADO_PROYECTO.md:164` y `:644` | Eliminar la frase de los documentos vivos; en históricos, sustituir por enlace a la tabla de evolución |
| C-06 | `PLAN_IMPLEMENTACION.md` internamente contradictorio | Encabezado línea 3 dice UI-008-A; §6 línea 158 dice QENTE-008 pendiente | Reescribir §6 como «histórico» |
| C-07 | «Continuidad vigente» con orden inverso | `ESTADO_PROYECTO.md` §1 sitúa UI-008-A como última; §7 abre con FIX-01 | Una sola sección «Continuidad vigente» |
| C-08 | `docs/AGENTS.md` dice «no iniciar Ventas» y luego documenta 009-A | §1, líneas 44 y 54–57 | Convertir §1 en histórico; el estado vigente va a ESTADO |
| C-09 | Cabecera de Arquitectura desactualizada | `ARQUITECTURA.md:3` cita 008-B/C y omite FIX-01/UI-008-A | Actualizar a «008-FIX-01 / UI-008-A» |
| C-10 | Cabecera de Reglas desactualizada | `REGLAS_NEGOCIO.md:3` cita 008-B/C pero incluye §9.2 FIX-01 | Actualizar alcance de la consolidación |
| C-11 | Matriz de ESTADO omite UI-008-A | Tabla §2, líneas 447–480 | Añadir fila |
| C-12 | Enlaces a `QENTE-UI-008-A.md` | `docs/AGENTS.md:66`, `ESTADO_PROYECTO.md:10`, `PLAN_IMPLEMENTACION.md:5` | Enlazar `mejoras-visuales/QENTE-UI-008-A.md` |

### 6.2 Información obsoleta o pendientes ya implementados

| ID | Elemento obsoleto | Estado real | Acción |
|---|---|---|---|
| O-01 | «Compras permanece como contenedor pendiente» (`QENTE-008.md:24`) | Implementado en 008-B/C, FIX-01 y UI-008-A | Marcar histórico |
| O-02 | «No iniciar QENTE-008-B/C» (`ESTADO_PROYECTO.md:140`) | Implementado | Conservar como histórico, no como instrucción |
| O-03 | «Próxima intervención QENTE-008» (5 archivos) | Ejecutada y evolucionada | Eliminar de documentos vivos |
| O-04 | «No iniciar Ventas» en `docs/AGENTS.md` | 009-A implementado localmente | Precisar «no iniciar Ventas persistente» |
| O-05 | README describe CRUD, dashboard y API antiguos | Estado actual tiene diez módulos y más endpoints | Reescribir o marcar histórico |
| O-06 | README dice que la persistencia sigue pendiente de verificar | Propietario confirmó persistencia en 006 | Matizar |
| O-07 | README exige Node 22.12 | Mínimo real 22.13+ | Corregir |
| O-08 | README explica pruebas sin aislamiento `NODE_ENV=test` | Política actual exige base temporal y cabecera de test | Enlazar a `PRUEBAS.md` |
| O-09 | README invita a borrar `data/qente.db` para reiniciar | Regla: no borrar bases; solo desarrollo explícito | Precisar y advertir |
| O-10 | Notas «próxima QENTE-008» en UI-005/006/007 | Superadas | Reemplazar por enlace histórico |

### 6.3 Clasificación incorrecta

| ID | Documento | Clasificación actual | Clasificación propuesta | Motivo |
|---|---|---|---|---|
| K-01 | `QENTE-008-FIX-01.md` | Raíz de `docs/` | `docs/incidencias/` | Corrección con informe propio; la estructura objetivo agrupa correcciones ahí |
| K-02 | `QENTE-008-A.md` | Raíz de `docs/` | `docs/mejoras-visuales/` | Es un informe exclusivamente visual |
| K-03 | `QENTE-009-A.md` | Raíz de `docs/` | `docs/mejoras-visuales/` | Es un informe exclusivamente visual |
| K-04 | `QENTE-008.md` | Raíz de `docs/`, parece informe | `docs/implementaciones/` con marca histórica | Es planificación superada, no implementación |
| K-05 | `QENTE-004-A.md` | Raíz de `docs/`, parece vigente | `docs/implementaciones/` con marca histórica | Superado por 004-B |
| K-06 | `docs/AGENTS.md` | Guía permanente | Eliminar tras consolidar | Responsabilidad difusa entre guía, estado y arquitectura |

**Regla propuesta para evitar nuevas inconsistencias:** una corrección con informe propio va a `incidencias/`; una corrección documentada dentro del informe del módulo permanece en él. Así se conservan FIX-01/FIX-02 de QENTE-007 y FIX-01 de QENTE-006 sin fragmentarlos.

### 6.4 Responsabilidades superpuestas

| ID | Solapamiento | Documentos | Fuente única propuesta |
|---|---|---|---|
| S-01 | Arquitectura y configuración | `docs/AGENTS.md` §2/§6/§7 vs `ARQUITECTURA.md` §1–6 | `ARQUITECTURA.md` |
| S-02 | Pruebas | `AGENTS.md` §8 vs `ARQUITECTURA.md` §8 vs `README.md` | `docs/PRUEBAS.md` |
| S-03 | Persistencia y Railway | `ARQUITECTURA.md` §3–5 vs `INC-002-FIX-01` §4 | `ARQUITECTURA.md` para configuración; incidencia para evidencia y procedimiento histórico |
| S-04 | Estado del proyecto | `ESTADO_PROYECTO.md` vs `docs/AGENTS.md` §1 vs `PLAN_IMPLEMENTACION.md` §1/§6 | `ESTADO_PROYECTO.md` |
| S-05 | Reglas comerciales | `REGLAS_NEGOCIO.md` vs `ESTADO_PROYECTO.md` §1 y §3 | `REGLAS_NEGOCIO.md` |
| S-06 | Evidencias de intervención | Informes vs `ESTADO_PROYECTO.md` §1/§2 | Informe para detalle; ESTADO solo estado y enlace |

### 6.5 Enlaces internos incorrectos

| ID | Archivo:línea | Enlace | Destino real |
|---|---|---|---|
| L-01 | `docs/AGENTS.md:66` | `QENTE-UI-008-A.md` | `mejoras-visuales/QENTE-UI-008-A.md` |
| L-02 | `docs/ESTADO_PROYECTO.md:10` | `QENTE-UI-008-A.md` | `mejoras-visuales/QENTE-UI-008-A.md` |
| L-03 | `docs/mejoras-visuales/PLAN_IMPLEMENTACION.md:5` | `../QENTE-UI-008-A.md` | `QENTE-UI-008-A.md` |

Causa raíz única: el archivo se creó en `mejoras-visuales/` y se enlazó desde tres contextos con rutas distintas. No hay más enlaces `.md` rotos en el corpus actual.

### 6.6 Posibles problemas (no confirmados como error)

| ID | Posible problema | Motivo para no afirmarlo | Recomendación |
|---|---|---|---|
| P-01 | README documenta credenciales iniciales por defecto | Es documentación de arranque, no un secreto real | Mantener solo como advertencia; no repetir credenciales en informes |
| P-02 | «Pruebas aprobadas» puede leerse como aceptación | Los documentos ya distinguen aceptación; el riesgo es de lectura rápida | Reforzar el vocabulario en AGENTS, no reescribir todos los informes |
| P-03 | `QENTE-008-A` y `QENTE-UI-008-A` parecen duplicados por el nombre | Son intervenciones distintas y secuenciales | Añadir tabla de correspondencia; no renombrar |
| P-04 | La matriz de ESTADO usa «Implementada» en 001/002 | No consta aceptación integral, pero el matiz está en la columna siguiente | Unificar estados con la tabla propuesta |
| P-05 | `INC-002-FIX-01` es a la vez incidencia e implementación | Su contenido es técnico y probatorio | Mantener en `incidencias/`; no mover |
| P-06 | Los informes antiguos citan `docs/AGENTS.md` | Es evidencia de archivos modificados, no una instrucción viva | No reescribir; añadir nota global de consolidación |

---

## 7. Análisis específico de la línea Compras

### 7.1 ¿Duplicación real o separación legítima?

**Separación legítima.** Cada documento cumple una función distinta:

| Documento | Función | Vigencia | ¿Duplica a otro? |
|---|---|---|---|
| `QENTE-008.md` | Planificación previa y restricciones de alcance | **Superado** | No; su contenido es único, pero su estado está obsoleto |
| `QENTE-008-A.md` | Informe visual con borrador temporal | Histórico de alcance | No; describe una entrega sin persistencia |
| `QENTE-008-BC.md` | Informe funcional, migración, API y CPP | Vigente como base funcional | No; es la referencia técnica de la entrega funcional |
| `QENTE-008-FIX-01.md` | Corrección del flujo de adquisición | **Vigente para el flujo actual** | Sustituye parcialmente el flujo de 008-B/C, no lo duplica |
| `QENTE-UI-008-A.md` | Reorganización del formulario en tres etapas | Vigente para la UX actual | Evoluciona FIX-01; no repite su alcance |

La impresión de duplicación proviene de los **avisos de evolución** que cada informe recibió después: cinco encabezados explican la misma cadena. La solución no es fusionar informes, sino concentrar la cadena en una tabla de ESTADO y dejar un aviso de una línea por informe.

### 7.2 Problemas específicos

- `QENTE-008.md` conserva una sección «Recuperación mínima en la próxima sesión» que ya no aplica; debe marcarse como histórica.
- `QENTE-008-A.md` afirma que no hay historial persistente; es correcto para su alcance, pero puede confundir si se lee sin el aviso de 008-B/C.
- `QENTE-008-BC.md` tiene la aceptación suspendida; debe seguir siendo explícito para no declarar aprobación.
- `QENTE-008-FIX-01.md` es la fuente del flujo actual de adquisición; debe ser el documento principal para esa parte, sin obligar a leer 008-B/C completo.
- `QENTE-UI-008-A.md` es la fuente de la UX actual del formulario; no debe confundirse con `QENTE-008-A`.

### 7.3 Tabla de evolución propuesta para ESTADO

| Etapa | Aporte | Estado | Informe |
|---|---|---|---|
| QENTE-008 | Planificación de Compras | Superada | `implementaciones/QENTE-008.md` |
| QENTE-008-A | Diseño visual con borrador temporal | Histórica | `mejoras-visuales/QENTE-008-A.md` |
| QENTE-008-B/C | Registro, recepción, CPP, API y migración | Implementada localmente; aceptación suspendida | `implementaciones/QENTE-008-BC.md` |
| QENTE-008-FIX-01 | Adquisición desde artículo, grupos y recepción selectiva | Implementada localmente; revisión pendiente | `incidencias/QENTE-008-FIX-01.md` |
| QENTE-UI-008-A | Formulario en tres etapas | Implementada localmente; revisión pendiente | `mejoras-visuales/QENTE-UI-008-A.md` |

---

## 8. Información que debe conservarse

Ninguna consolidación puede perder estos contenidos. Se indica dónde viven hoy y dónde deben quedar.

### 8.1 Identidad y método

1. QENTE como MVP de alta fidelidad visual sobre la vitrina existente de Nasca; no es un proyecto nuevo.
2. Separación entre vitrina pública y administración.
3. Orden de los diez módulos; Caja/Pedidos/Despacho dentro de Ventas; sin módulo de Costos.
4. Vocabulario de evidencia: aprobado/autorizado, implementado, verificado localmente, aceptado, publicado y pendiente.
5. Restricciones: no ampliar alcance, no rehacer, no commits/push/despliegues sin autorización, no sobrescribir bases, no borrar WAL/SHM, no publicar secretos.
6. Protocolo de inicio y cierre de sesión; `/clean` no sustituye la documentación.

### 8.2 Arquitectura y operación

7. Frontend HTML/CSS/JS con módulos ES; backend Node.js + Express CommonJS; SQLite nativo.
8. Node 22.13+; `npm start`, `npm run dev`; sin build, bundler, lint ni typecheck.
9. Importar `server/index.js` o `server/db.js` abre/migra la base y puede iniciar escucha; no usarlo para diagnóstico de solo lectura.
10. `DB_PATH` relativa se resuelve contra la raíz del repositorio, no contra `cwd`.
11. WAL, claves foráneas, verificación de integridad, respaldo previo a migraciones y registro versionado.
12. Lista de migraciones: `QENTE-BASE-001`, `QENTE-005-B`, `QENTE-005-C`, `QENTE-004-C`, `QENTE-006`, `QENTE-007`, `QENTE-008-BC`, `QENTE-008-FIX-01`.
13. Inicialización explícita de producción y prohibición de creación silenciosa.
14. Cuenta inicial solo si no hay administradores; cambiar variables después no reemplaza credenciales.
15. Respaldos con `VACUUM INTO`, copia fuera del volumen y recuperación solo con autorización.

### 8.3 Contratos de seguridad

16. `api.js` fusiona `Authorization` con `Content-Type: application/json`.
17. Pedidos recalculan precios desde SQLite y guardan snapshots en transacción.
18. `PATCH /api/pedidos/:id/estado` mantiene middleware administrativo aunque esté fuera de `/api/admin`.
19. Pedidos públicos deshabilitados salvo `PEDIDOS_PUBLICOS=true` exacto; el backend debe bloquear aunque se oculten controles.
20. `/api/configuracion` expone solo `{ pedidosPublicos }`; la marca de aislamiento es cabecera de test.
21. Login por sesión de usuario/contraseña; `ADMIN_TOKEN` solo como alternativa de integración.
22. No guardar secretos, cookies, tokens ni contraseñas en documentación, capturas o logs.

### 8.4 Reglas comerciales

23. Producto comercial y artículo de inventario son entidades distintas.
24. Categorías comerciales y de inventario independientes; unicidad normalizada; baja lógica.
25. Presentaciones por producto, predeterminada única y activa; precios en céntimos; espejo `productos.precio`.
26. Inventario con base propia por artículo; conversiones kg↔g, l↔ml, ud↔ud; costo desconocido distinto de cero.
27. Movimientos inmutables, transaccionales, con clave de operación y huella; stock no negativo.
28. Mermas, ajustes, saldos de apertura e historial; estados Sin stock / Stock bajo / En stock.
29. Autenticación, sesiones de 8 horas, cookie HttpOnly/SameSite/Secure y límite de intentos.
30. Recetas: directo con vínculo único; preparado con receta activa; no descuentan stock.
31. Proveedores: catálogo referencial independiente de stock, costos y precios comerciales.
32. Compras: una compra por proveedor, estados pendiente/recibida/cancelada, recepción completa e inmutable.
33. CPP aprobado: conversión previa a base, agrupación por artículo, bloqueo con stock positivo y costo `NULL`, aritmética BigInt y aproximación final a REAL.

### 8.5 Evidencias y continuidad

34. Aprobaciones y autorizaciones: UI-001; 006-A como referencia visual; nueva base con descarte de datos de prueba; persistencia confirmada en 006; CPP en 008-B/C.
35. Suspensión de aceptación de 008-B/C hasta validar FIX-01.
36. Validaciones manuales pendientes de UI-005/006/007, UI-008-A, 008-B/C y FIX-01.
37. INC-002 abierta; recuperación no demostrada; cierre documental pendiente.
38. INC-002-FIX-01: backend preparado, infraestructura y publicación pendientes.
39. 005-INC-01 y 003-FIX-01 conservan su estado y evidencia.
40. Histórico de Git de DOC-001: HEAD `d6f07de`; cambios locales del fix; lista de archivos sin seguimiento.
41. Procedimiento Railway de FIX-01: fases A–D, mantenimiento, volumen, traslado, respaldo y verificación.
42. Próximas acciones: UI-008-B futuro, Ventas persistente no iniciada, Reportes/Usuarios/Configuración pendientes.

---

## 9. Estructura objetivo

### 9.1 Principio

Cada documento debe ser **fuente principal de un único ámbito**. Cuando otro documento necesite el dato, resume y enlaza; no lo copia.

### 9.2 Organización propuesta

| Documento | Responsabilidad exclusiva | Qué no debe contener |
|---|---|---|
| `AGENTS.md` | Guía permanente: identidad breve, restricciones, método, protocolo de inicio/cierre, mapa de documentos, vocabulario de evidencia | Arquitectura, tablas de base, historial, estado de módulos |
| `docs/ESTADO_PROYECTO.md` | Estado vigente, continuidad, pendientes, matriz de aceptación, próxima acción | Narrativa histórica extensa, procedimientos técnicos, reglas comerciales |
| `docs/ARQUITECTURA.md` | Arquitectura, configuración, persistencia, migraciones, contratos técnicos, respaldos | Estado de aceptación, historial de intervenciones, reglas comerciales |
| `docs/REGLAS_NEGOCIO.md` | Reglas comerciales aprobadas y orientaciones futuras | Detalle de archivos, estado de implementación, procedimientos de prueba |
| `docs/PRUEBAS.md` | Política de validación, aislamiento, scripts existentes, fixtures, evidencias | Reglas de negocio, estado de módulos |
| `docs/implementaciones/` | Informes de desarrollo por intervención | Estado vigente consolidado |
| `docs/incidencias/` | Incidencias y correcciones con informe propio | Reglas nuevas o estado general |
| `docs/mejoras-visuales/` | Diseño, planificación e intervenciones visuales | Reglas comerciales o contratos de backend |

### 9.3 Árbol propuesto

```text
AGENTS.md
README.md
docs/
├── ESTADO_PROYECTO.md
├── ARQUITECTURA.md
├── REGLAS_NEGOCIO.md
├── PRUEBAS.md                      (nuevo)
├── implementaciones/               (nuevo)
│   ├── QENTE-001.md … QENTE-007.md
│   ├── QENTE-008.md                (planificación histórica)
│   ├── QENTE-008-BC.md
│   ├── QENTE-DOC-001.md            (histórico consolidado; nuevo)
│   └── QENTE-DOC-002.md            (informe de la reorganización; se creará en B)
├── incidencias/
│   ├── QENTE-005-INC-01.md
│   ├── QENTE-INC-002.md
│   ├── QENTE-INC-002-FIX-01.md
│   └── QENTE-008-FIX-01.md
└── mejoras-visuales/
    ├── DISENO_VISUAL.md
    ├── PLAN_IMPLEMENTACION.md
    ├── QENTE-UI-001.md … QENTE-UI-008-A.md
    ├── QENTE-008-A.md
    └── QENTE-009-A.md
```

### 9.4 ¿Eliminar `docs/AGENTS.md`?

**Viable y recomendable, con condiciones.**

Distribución de su contenido:

| Sección de `docs/AGENTS.md` | Destino |
|---|---|
| §1 identidad y fuentes | `AGENTS.md` (versión breve); estado histórico a `ESTADO_PROYECTO.md` e informes |
| §1 evolución UI-005…UI-008-A | `ESTADO_PROYECTO.md` (tabla) + informes ya existentes |
| §2 arquitectura y estructura | `ARQUITECTURA.md` §2 |
| §3 módulos aprobados | `AGENTS.md` (recordatorio) + `REGLAS_NEGOCIO.md` §1 (norma) |
| §4 metodología | `AGENTS.md` |
| §5 tiempo, tokens y comunicación | `AGENTS.md` |
| §6 runtime y cableado | `ARQUITECTURA.md` |
| §7 configuración y datos | `ARQUITECTURA.md`; autorización concreta a `ESTADO_PROYECTO.md` |
| §8 pruebas | `docs/PRUEBAS.md` |
| §9 contratos de seguridad | `ARQUITECTURA.md` |
| §10 antes de `/clean` | `AGENTS.md` |
| §11 al iniciar sesión | `AGENTS.md` |

Condiciones para eliminar:

1. Trasladar primero todo el contenido único; no borrar antes de migrar.
2. Mantener `AGENTS.md` por debajo de ~220 líneas para no recrear el problema.
3. Actualizar los enlaces vivos a `docs/AGENTS.md` (`AGENTS.md`, `ESTADO_PROYECTO.md`).
4. Conservar las menciones históricas en informes como evidencia de archivos modificados; no reescribirlas.
5. Añadir una nota de trazabilidad: «`docs/AGENTS.md` se consolidó en `AGENTS.md`, `ARQUITECTURA.md` y `PRUEBAS.md` en QENTE-DOC-002».
6. Si se desea continuidad de enlaces externos, dejar una redirección de tres líneas durante una revisión; no es necesaria para los enlaces internos.

**No se recomienda** mantener `docs/AGENTS.md` como guía paralela: volvería a divergir.

### 9.5 Contenido mínimo de `docs/PRUEBAS.md`

- Principio: validación funcional/visual principalmente manual; automatizar solo seguridad, integridad, migraciones, persistencia, transacciones, finanzas o reglas críticas.
- Prohibición de suites generales/UI/E2E por rutina.
- Aislamiento obligatorio: `NODE_ENV=test`, `DB_PATH` absoluta en subcarpeta temporal, cabecera `X-Qente-Test-DB` coincidente.
- Inventario de scripts existentes, marcado explícitamente como «no una orden de ejecución».
- Fixtures históricos: producto 1; 21 productos; chips de categoría; 5 de Repostería; 3 coincidencias para `latte`.
- `npm run limpiar` es destructivo; solo base temporal y alcance claro.
- Chrome del sistema en `test/frontend.js`; capturas ignoradas.
- Registro exacto de qué se ejecutó, dónde y con qué resultado.
- Prohibición de presentar resultados históricos como comprobaciones de la intervención actual.

---

## 10. Matriz de origen y destino de contenidos

| # | Origen | Contenido | Destino | Acción |
|---|---|---|---|---|
| 1 | `AGENTS.md` | Identidad, entrada, restricciones | `AGENTS.md` | Reescribir y conservar |
| 2 | `AGENTS.md` | Protocolo de lectura y cierre | `AGENTS.md` | Absorber versiones de `docs/AGENTS.md` |
| 3 | `docs/AGENTS.md` §1 | Identidad y fuentes | `AGENTS.md` + `ESTADO_PROYECTO.md` | Resumir; histórico a informes |
| 4 | `docs/AGENTS.md` §1 | Cronología UI-005…UI-008-A | `ESTADO_PROYECTO.md` tabla de evolución + informes | Mover y eliminar narrativa duplicada |
| 5 | `docs/AGENTS.md` §2 | Tabla de responsabilidades | `ARQUITECTURA.md` §2 | Ampliar |
| 6 | `docs/AGENTS.md` §3 | Orden de módulos | `AGENTS.md` + `REGLAS_NEGOCIO.md` §1 | Recordatorio + norma |
| 7 | `docs/AGENTS.md` §4 | Metodología y alcance | `AGENTS.md` | Mover |
| 8 | `docs/AGENTS.md` §5 | Tiempo, tokens, comunicación | `AGENTS.md` | Mover |
| 9 | `docs/AGENTS.md` §6 | Runtime y cableado | `ARQUITECTURA.md` | Mover |
| 10 | `docs/AGENTS.md` §7 | Configuración y datos | `ARQUITECTURA.md` | Mover; autorización a ESTADO |
| 11 | `docs/AGENTS.md` §8 | Política y scripts de prueba | `docs/PRUEBAS.md` | Mover y ampliar |
| 12 | `docs/AGENTS.md` §9 | Contratos de seguridad | `ARQUITECTURA.md` | Mover |
| 13 | `docs/AGENTS.md` §10 | Protocolo de cierre | `AGENTS.md` | Mover |
| 14 | `docs/AGENTS.md` §11 | Protocolo de inicio | `AGENTS.md` | Mover |
| 15 | `ESTADO_PROYECTO.md` §1 | Continuidad vigente | `ESTADO_PROYECTO.md` §1 | Reescribir a ≤60 líneas |
| 16 | `ESTADO_PROYECTO.md` §1 | Bloques históricos UI-005…009-A | `docs/implementaciones/QENTE-DOC-001.md` + informes | Mover, no borrar |
| 17 | `ESTADO_PROYECTO.md` §2 | Matriz de aceptación | `ESTADO_PROYECTO.md` §3 | Compactar; añadir UI-008-A |
| 18 | `ESTADO_PROYECTO.md` §3 | Funcionalidad actual | `ESTADO_PROYECTO.md` §4 | Compactar |
| 19 | `ESTADO_PROYECTO.md` §4 | Railway y persistencia | `ARQUITECTURA.md` §3 | Mover configuración; estado a ESTADO |
| 20 | `ESTADO_PROYECTO.md` §5 | Registro Git | `ESTADO_PROYECTO.md` §6 + `QENTE-DOC-001.md` | Reducir a estado actual |
| 21 | `ESTADO_PROYECTO.md` §6 | Incidencias | `docs/incidencias/` + tabla en ESTADO | Fuente única en incidencias |
| 22 | `ESTADO_PROYECTO.md` §7 | Próxima acción | `ESTADO_PROYECTO.md` §7 | Conservar solo lo vigente |
| 23 | `ESTADO_PROYECTO.md` §8 | Comprobaciones DOC-001 | `docs/implementaciones/QENTE-DOC-001.md` | Mover |
| 24 | `ARQUITECTURA.md` §3–5 | Persistencia e inicialización | `ARQUITECTURA.md` | Mantener; quitar duplicación con ESTADO |
| 25 | `ARQUITECTURA.md` §6.4–6.5 | CPP e integración de Compras | `ARQUITECTURA.md` + `REGLAS_NEGOCIO.md` §9.1 | Resumen técnico; norma en Reglas |
| 26 | `ARQUITECTURA.md` §8 | Pruebas y despliegue | `docs/PRUEBAS.md` + `ARQUITECTURA.md` | Repartir |
| 27 | `REGLAS_NEGOCIO.md` §1–10 | Reglas aprobadas | `REGLAS_NEGOCIO.md` | Mantener; solo actualizar enlaces/cabecera |
| 28 | `README.md` | Secciones históricas y duplicadas | `README.md` | Limpiar o marcar histórico |
| 29 | Informes raíz | Implementaciones | `docs/implementaciones/` | Mover |
| 30 | `QENTE-008-A`, `QENTE-009-A` | Informes visuales | `docs/mejoras-visuales/` | Mover |
| 31 | `QENTE-008-FIX-01` | Corrección de Compras | `docs/incidencias/` | Mover |
| 32 | `DISENO_VISUAL`, `PLAN_IMPLEMENTACION` | Norma y plan visual | `docs/mejoras-visuales/` | Mantener; quitar continuidad duplicada |
| 33 | Incidencias existentes | Evidencia | `docs/incidencias/` | Mantener |
| 34 | `docs/AGENTS.md` | Resto tras migración | — | Eliminar |

---

## 11. Archivos que se propone mover, consolidar o eliminar

### 11.1 Mover

| Acción | Archivos | Destino |
|---|---|---|
| Mover | `QENTE-001.md`, `QENTE-002.md`, `QENTE-003.md`, `QENTE-003-A.md`, `QENTE-004-A.md`, `QENTE-004-B.md`, `QENTE-004-C.md`, `QENTE-005-A.md`, `QENTE-005-B.md`, `QENTE-005-C.md`, `QENTE-006.md`, `QENTE-006-A.md`, `QENTE-007.md`, `QENTE-008.md`, `QENTE-008-BC.md` | `docs/implementaciones/` |
| Mover | `QENTE-008-A.md`, `QENTE-009-A.md` | `docs/mejoras-visuales/` |
| Mover | `QENTE-008-FIX-01.md` | `docs/incidencias/` |

### 11.2 Consolidar

| Acción | Origen | Destino |
|---|---|---|
| Consolidar | `docs/AGENTS.md` §2, §6, §7, §9 | `docs/ARQUITECTURA.md` |
| Consolidar | `docs/AGENTS.md` §8 + `ARQUITECTURA.md` §8 + `README.md` «Pruebas» | `docs/PRUEBAS.md` (nuevo) |
| Consolidar | `docs/AGENTS.md` §4, §5, §10, §11 | `AGENTS.md` |
| Consolidar | `docs/AGENTS.md` §3 | `AGENTS.md` + `REGLAS_NEGOCIO.md` §1 |
| Consolidar | `ESTADO_PROYECTO.md` §1 histórico + §5 Git + §8 DOC-001 | `docs/implementaciones/QENTE-DOC-001.md` (nuevo) |
| Consolidar | Avisos de evolución de Compras | `ESTADO_PROYECTO.md` tabla única |
| Consolidar | Avisos de continuidad de Mejoras visuales | `ESTADO_PROYECTO.md` + `PLAN_IMPLEMENTACION.md` |
| Consolidar | README secciones de API/estructura/pruebas | Enlaces a `docs/`; marcar histórico |

### 11.3 Eliminar

| Acción | Archivo | Condición |
|---|---|---|
| Eliminar | `docs/AGENTS.md` | Solo después de completar la matriz de traslado y actualizar enlaces vivos |
| No eliminar | Cualquier informe, incidencia o documento visual | Se conserva como evidencia; como máximo se marca «histórico» |

### 11.4 Crear

| Archivo | Contenido |
|---|---|
| `docs/PRUEBAS.md` | Política, aislamiento, scripts, fixtures y evidencias |
| `docs/implementaciones/QENTE-DOC-001.md` | Histórico consolidado de DOC-001 y de la continuidad acumulada |
| `docs/implementaciones/QENTE-DOC-002.md` | Informe de la reorganización, al ejecutar la fase B |
| `docs/implementaciones/` | Carpeta contenedora |
| `docs/QENTE-DOC-002-PLAN.md` | Este documento |

**No se propone renombrar** ningún identificador (`QENTE-008-A`, `QENTE-UI-008-A`, etc.). Renombrar rompería trazabilidad y enlaces sin aportar claridad suficiente.

---

## 12. Referencias que deberán actualizarse

### 12.1 Enlaces vivos concretos

| Archivo | Referencia actual | Cambio |
|---|---|---|
| `AGENTS.md` | `docs/AGENTS.md` | Eliminar enlace; la guía pasa a ser el propio `AGENTS.md` |
| `AGENTS.md` | Protocolo en `docs/AGENTS.md` | Incorporar en el mismo archivo |
| `ESTADO_PROYECTO.md:4` | `[AGENTS.md](../../AGENTS.md)` | `[AGENTS.md](../../AGENTS.md)` |
| `ESTADO_PROYECTO.md:10` | `QENTE-UI-008-A.md` | `mejoras-visuales/QENTE-UI-008-A.md` |
| `ESTADO_PROYECTO.md` | Enlaces a informes raíz | Prefijar `implementaciones/` |
| `ESTADO_PROYECTO.md` | Enlaces a `QENTE-008-A` y `QENTE-009-A` | Prefijar `mejoras-visuales/` |
| `ESTADO_PROYECTO.md` | Enlaces a `QENTE-008-FIX-01` | Prefijar `incidencias/` |
| `ARQUITECTURA.md` | Enlaces a `QENTE-004-C`, `006`, `007`, `008-BC` | Prefijar `implementaciones/` |
| `ARQUITECTURA.md:327` | `QENTE-008-FIX-01.md` | `incidencias/QENTE-008-FIX-01.md` |
| `REGLAS_NEGOCIO.md` | Enlaces a informes raíz | Prefijar `implementaciones/` |
| `REGLAS_NEGOCIO.md:397` | `QENTE-008-FIX-01.md` | `incidencias/QENTE-008-FIX-01.md` |
| `PLAN_IMPLEMENTACION.md:5` | `../QENTE-UI-008-A.md` | `QENTE-UI-008-A.md` |
| `PLAN_IMPLEMENTACION.md` | `../QENTE-008.md` | `../implementaciones/QENTE-008.md` |
| `DISENO_VISUAL.md` | `../QENTE-007.md`, `../QENTE-008.md` | `../implementaciones/...` |
| `QENTE-UI-005.md`, `006`, `007` | `../QENTE-008.md` | `../implementaciones/QENTE-008.md` |
| `QENTE-008-A.md` | `QENTE-008-BC.md` | `../implementaciones/QENTE-008-BC.md` |
| `QENTE-008-BC.md` | `QENTE-008-FIX-01.md` | `../incidencias/QENTE-008-FIX-01.md` |
| `QENTE-008-BC.md` | `REGLAS_NEGOCIO.md` | `../REGLAS_NEGOCIO.md` |
| `QENTE-008.md` | `QENTE-008-A.md` | `../mejoras-visuales/QENTE-008-A.md` |
| `README.md:50` | `docs/QENTE-001.md` | `docs/implementaciones/QENTE-001.md` |
| `README.md` | Enlaces a `docs/ESTADO`, `docs/REGLAS`, `docs/ARQUITECTURA` | Sin cambio de carpeta |

### 12.2 Reglas de reescritura por carpeta

| Desde | Hacia | Prefijo |
|---|---|---|
| `docs/implementaciones/` | Guías en `docs/` | `../` |
| `docs/implementaciones/` | `incidencias/` | `../incidencias/` |
| `docs/implementaciones/` | `mejoras-visuales/` | `../mejoras-visuales/` |
| `docs/implementaciones/` | Otro informe de la misma carpeta | Sin prefijo |
| `docs/mejoras-visuales/` | `implementaciones/` | `../implementaciones/` |
| `docs/incidencias/` | `implementaciones/` | `../implementaciones/` |
| `docs/` (guías) | `implementaciones/` | `implementaciones/` |
| Raíz (`README.md`) | `docs/implementaciones/` | `docs/implementaciones/` |

### 12.3 Menciones históricas que no deben reescribirse

`QENTE-004-C.md`, `QENTE-006.md`, `QENTE-007.md`, `QENTE-009-A.md`, `QENTE-UI-001.md`, `QENTE-UI-005.md` y `QENTE-UI-008-A.md` mencionan `docs/AGENTS.md` como archivo modificado en su intervención. Son evidencia histórica: se conservan y se cubren con la nota global de consolidación.

### 12.4 Verificación obligatoria

Antes de cerrar la fase B, ejecutar un comprobador de enlaces relativos sobre todo `docs/` y `README.md`. Criterio: **cero destinos `.md` inexistentes** (ignorando anclas).

---

## 13. Optimización del contexto

### 13.1 Lectura obligatoria actual

| Documento | Líneas | Palabras | Bytes |
|---|---:|---:|---:|
| `AGENTS.md` | 26 | 186 | 1.417 |
| `docs/AGENTS.md` | 277 | 2.080 | 16.930 |
| `docs/ESTADO_PROYECTO.md` | 686 | 5.648 | 49.565 |
| **Total** | **989** | **7.914** | **67.912** |

### 13.2 Perfiles de lectura propuestos

| Nivel | Documentos | Cuándo |
|---|---|---|
| **N0 — Inicio** | `AGENTS.md` + `ESTADO_PROYECTO.md` | Siempre |
| **N1 — Ámbito** | Sección concreta de `REGLAS_NEGOCIO.md`, `ARQUITECTURA.md` o `PRUEBAS.md` | Según la tarea |
| **N2 — Intervención** | Un informe de `implementaciones/` o `mejoras-visuales/` | Solo el módulo afectado |
| **N3 — Histórico** | `incidencias/`, informes superados, anexo histórico | Solo para resolver una contradicción o auditar |

### 13.3 Protocolo de recuperación optimizado

1. **Verificar Git** en modo lectura (`git status --short`, `git log -1 --oneline`).
2. **Leer `AGENTS.md` completo.** Es la única guía permanente.
3. **Leer `ESTADO_PROYECTO.md` completo**, con presupuesto objetivo ≤260 líneas.
4. **Clasificar la tarea**:
   - Regla comercial → sección concreta de `REGLAS_NEGOCIO.md`.
   - Persistencia, API, migraciones → sección concreta de `ARQUITECTURA.md`.
   - Validación → `PRUEBAS.md`.
   - Módulo → informe del módulo.
   - Incidencia → documento de `incidencias/`.
5. **Leer solo las secciones necesarias**, no el documento entero, cuando el índice lo permita.
6. **No leer historial** salvo contradicción, incidente abierto o auditoría.
7. **Antes de cerrar**: actualizar `ESTADO_PROYECTO.md`; añadir regla solo si fue aprobada; actualizar `ARQUITECTURA.md` solo si cambió el sistema; registrar evidencia en el informe correspondiente.
8. **No crear un nuevo documento** si el contenido pertenece a uno existente.

### 13.4 Presupuesto de lectura sugerido

| Tipo de intervención | Presupuesto blando |
|---|---|
| Consulta o ajuste menor | ≤600 líneas |
| Intervención funcional de un módulo | ≤1.000 líneas |
| Intervención transversal | ≤1.500 líneas |
| Auditoría histórica | Sin límite, bajo necesidad justificada |

Estos presupuestos son orientativos; no autorizan omitir una regla de seguridad o integridad.

### 13.5 Estimación de reducción

Objetivo: `AGENTS.md` 180–220 líneas; `ESTADO_PROYECTO.md` 220–260 líneas.

| Escenario | Actual | Objetivo | Reducción |
|---|---:|---:|---:|
| Lectura obligatoria (líneas) | 989 | 400–480 | **51–60 %** |
| Lectura obligatoria (palabras) | 7.914 | 3.100–3.700 | **53–61 %** |
| Lectura obligatoria (bytes) | 67.912 | 28.000–35.000 | **48–59 %** |
| Intervención funcional típica (guías + reglas + arquitectura + informe) | ~1.900–2.200 líneas | ~800–1.000 líneas | **~55 %** |
| Contexto completo de Compras (7 documentos) | ~2.235 líneas | ~850–950 líneas | **~58–62 %** |

La reducción no proviene de borrar conocimiento, sino de **eliminar la lectura de historial y de copias** durante el trabajo rutinario.

---

## 14. Plan de reorganización (QENTE-DOC-002-B)

### 14.1 Principios de ejecución

- Solo documentación: `.md` en `docs/`, `AGENTS.md` y, si se autoriza, `README.md`.
- No tocar código, configuración, dependencias, base de datos ni infraestructura.
- No ejecutar servidores, pruebas funcionales, migraciones ni despliegues.
- No hacer commits, push ni staging.
- Mover, no borrar, salvo duplicación literal verificada.
- Mantener identificadores y nombres de archivo; solo cambia la carpeta.
- Cada cambio debe tener un destino en la matriz de §10.

### 14.2 Fases

| Fase | Objetivo | Tareas | Salida |
|---|---|---|---|
| **B0 — Línea base** | Poder revertir sin Git | Registrar `git status`, HEAD, tamaños y grafo de enlaces; copia externa de `docs/` en carpeta temporal | Evidencia inicial |
| **B1 — Pruebas** | Fuente única de validación | Crear `docs/PRUEBAS.md` con §8 de AGENTS, §8 de ARQUITECTURA y pruebas de README | Documento nuevo |
| **B2 — Arquitectura** | Absorber contenido técnico | Trasladar §2, §6, §7 y §9 de `docs/AGENTS.md`; actualizar cabecera y migraciones | `ARQUITECTURA.md` ampliado |
| **B3 — Estado** | Separar vigente de histórico | Crear `docs/implementaciones/QENTE-DOC-001.md`; reescribir `ESTADO_PROYECTO.md`; añadir UI-008-A; tabla de evolución de Compras | ESTADO ≤260 líneas |
| **B4 — Guía única** | Eliminar duplicación permanente | Reescribir `AGENTS.md`; absorber §4, §5, §10 y §11; eliminar `docs/AGENTS.md`; actualizar enlaces | `AGENTS.md` ≤220 líneas |
| **B5 — Carpetas** | Clasificación definitiva | Mover informes a `implementaciones/`, `incidencias/` y `mejoras-visuales/`; recalcular enlaces | Árbol objetivo |
| **B6 — README** | Quitar contradicciones externas | Corregir Node, persistencia, CRUD, pruebas y base; marcar secciones históricas | README coherente |
| **B7 — Verificación** | Cerrar sin regresiones | Comprobador de enlaces; búsqueda de frases obsoletas; revisión de tamaños; diff documental | Informe QENTE-DOC-002 |
| **B8 — Cierre** | Dejar continuidad | Actualizar ESTADO con el resultado; registrar comprobaciones; solicitar aceptación | Estado actualizado |

### 14.3 Orden crítico

1. B1 y B2 antes de tocar `docs/AGENTS.md`.
2. B3 antes de B4: el histórico debe estar preservado antes de eliminar la guía.
3. B4 antes de B5: los enlaces vivos deben apuntar al nuevo `AGENTS.md` antes de mover archivos.
4. B5 antes de B7: la verificación de enlaces se hace sobre el árbol final.
5. B6 puede omitirse si el propietario prefiere limitar el alcance a `docs/`; en ese caso se marca como pendiente.

### 14.4 Búsquedas de control para la fase B

Frases que deben desaparecer de documentos vivos:

- `Próxima intervención planificada: QENTE-008`
- `Compras permanece como contenedor pendiente`
- `No iniciar QENTE-008-B/C` como instrucción vigente
- `docs/AGENTS.md` como enlace vivo
- `QENTE-UI-008-A.md` sin prefijo `mejoras-visuales/`

Frases que deben seguir existiendo donde corresponda:

- `promedio ponderado móvil`
- `stock positivo` + `costo NULL` + `bloquear`
- `NODE_ENV=test`
- `X-Qente-Test-DB`
- `PEDIDOS_PUBLICOS=true`
- `no borrar WAL/SHM`
- `aceptación suspendida`

### 14.5 Criterios de aceptación

| # | Criterio | Verificación |
|---|---|---|
| 1 | Cero enlaces `.md` relativos rotos | Script de enlaces |
| 2 | Ningún documento vivo enlaza `docs/AGENTS.md` | Búsqueda |
| 3 | `AGENTS.md` ≤220 líneas y `ESTADO_PROYECTO.md` ≤260 | Conteo |
| 4 | Lectura obligatoria ≤480 líneas y ≤35 KB | Conteo |
| 5 | Toda fila de la matriz §10 tiene destino | Revisión manual |
| 6 | No se perdió contenido técnico, comercial o probatorio | Diff + revisión por ámbito |
| 7 | Una sola fuente por materia | Tabla §9.2 |
| 8 | Sin cambios en código/configuración/BD | `git status` filtrado |
| 9 | Sin commits, push ni despliegues | `git log` sin cambios |
| 10 | Informes históricos conservados; solo cambia su ruta o un aviso | Diff |

### 14.6 Reversión

- La copia externa de B0 permite restaurar el árbol documental completo.
- Si se detecta pérdida de contenido, restaurar el archivo afectado desde la copia y reintentar solo esa fila de la matriz.
- No usar `git reset` ni descartar cambios sin autorización.
- Si el propietario rechaza un movimiento de carpeta, devolver el archivo a su ruta original y actualizar los enlaces.

### 14.7 Estimación de esfuerzo

| Fase | Esfuerzo relativo |
|---|---|
| B0 | Muy bajo |
| B1 | Medio |
| B2 | Medio |
| B3 | Alto |
| B4 | Medio |
| B5 | Medio |
| B6 | Bajo |
| B7 | Medio |
| B8 | Bajo |

Total estimado: **2–2,5 sesiones de trabajo documental**, sin ejecución de código.

---

## 15. Riesgos de la consolidación

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Romper enlaces al mover archivos | Alta | Medio | Reescritura mecánica por carpeta + comprobador final |
| Perder detalle histórico al resumir ESTADO | Alta | Alto | Crear `QENTE-DOC-001.md` antes de reescribir; auditar fila por fila |
| Recrear el problema con un `AGENTS.md` demasiado largo | Media | Alto | Límite de 220 líneas y revisión de contenido |
| Duplicar reglas al trasladarlas a Arquitectura | Media | Medio | Reglas comerciales solo en `REGLAS_NEGOCIO.md`; Arquitectura enlaza |
| Clasificar mal una corrección | Media | Bajo | Regla de §6.3; no fragmentar informes existentes |
| Confundir QENTE-008-A con QENTE-UI-008-A | Media | Bajo | Tabla de evolución y nombres sin renombrar |
| Ampliar alcance hacia README o código | Media | Medio | B6 es opcional y requiere autorización; código fuera de alcance |
| Cambios Git no deseados | Baja | Alto | No usar `git mv` con staging; no commits; copia externa |

---

## 16. Decisiones que requieren autorización

Antes de QENTE-DOC-002-B, confirmar:

1. **Eliminar `docs/AGENTS.md`** tras el traslado (recomendado) o conservarlo como redirección temporal.
2. **Mover informes** a `docs/implementaciones/` (recomendado) y aceptar la actualización masiva de enlaces relativos.
3. **Mover `QENTE-008-A.md` y `QENTE-009-A.md`** a `docs/mejoras-visuales/` (recomendado) o dejarlos en implementaciones.
4. **Mover `QENTE-008-FIX-01.md`** a `docs/incidencias/` (recomendado) o a `implementaciones/`.
5. **Crear `docs/implementaciones/QENTE-DOC-001.md`** para preservar el histórico que hoy vive en ESTADO.
6. **Incluir o excluir `README.md`** en la fase B. Se recomienda incluirlo solo para corregir contradicciones, sin reescribir todo el documento.
7. **Confirmar que `QENTE-008.md`** se conserva como histórico en `implementaciones/`, no se elimina.

---

## 17. Conclusión y siguiente paso

La documentación de QENTE es recuperable sin pérdida: el problema es de **organización y vigencia**, no de contenido. La intervención más rentable es separar el estado vigente del historial, consolidar la guía permanente en `AGENTS.md`, crear `PRUEBAS.md` y ordenar los informes por responsabilidad.

Resultado esperado de QENTE-DOC-002-B:

- Una guía permanente única.
- Un estado vigente breve y fiable.
- Una fuente única para arquitectura, reglas, pruebas e informes.
- Cero enlaces rotos.
- Reducción aproximada del 55 % en la lectura obligatoria.
- Ninguna pérdida de reglas, contratos ni evidencias históricas.

**No se ha modificado ningún documento existente.** A la espera de autorización para QENTE-DOC-002-B.
