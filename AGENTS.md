# QENTE — Guía de trabajo para agentes

## 1. Identidad

QENTE es un MVP de alta fidelidad visual de gestión integral de cafeterías,
desarrollado sobre la vitrina existente de una cafetería de Nasca, Perú.
Una sesión nueva **no es un proyecto nuevo**. Vitrina pública y administración
son ámbitos diferenciados. El proyecto prioriza diseño, UX y presentación
comercial sin simular datos operativos, debilitar integridad/seguridad ni
cambiar reglas aprobadas.

## 2. Metodología

- Trabajar por módulos e intervenciones identificadas, sin ampliar alcance.
- No rehacer funcionalidades existentes ni descartar cambios ajenos.
- Reutilizar componentes, servicios y reglas centralizadas.
- Mantener contratos de API compatibles y consultas parametrizadas.
- Evitar dependencias, refactorizaciones generales y complejidad innecesaria.
- Consultar al propietario las decisiones funcionales pendientes.
- No ejecutar automáticamente pendientes al abrir otra sesión.
- Consultar primero la documentación del tema, inspeccionar solo archivos
  relevantes y no repetir diagnósticos documentados salvo cambios.
- Guardar el detalle en `docs/`, entregar resúmenes breves y no reiniciar,
  recrear tablas, sembrar datos ni reimplementar módulos por abrir otra sesión.

## 3. Restricciones esenciales

- No hacer commits, push, despliegues ni cambios de infraestructura sin autorización.
- No sobrescribir bases operativas ni borrar manualmente WAL/SHM.
- Producción SQLite exige almacenamiento persistente; no crear una base silenciosamente.
- Pruebas destructivas solo en bases temporales aisladas.
- Revisión visual/funcional principalmente manual por el propietario.
- No publicar bases, respaldos, credenciales, tokens ni otros secretos.
- No modificar el comportamiento del sistema para ajustarlo a la documentación.

## 4. Alcance y autorizaciones

- Ejecutar solo lo autorizado de forma explícita.
- Separar propuesta, autorización, implementación, verificación y aceptación.
- Ante una contradicción, registrar la diferencia y consultar antes de una acción irreversible.
- Las notas históricas no son instrucciones vigentes.
- No declarar aceptación sin evidencia del propietario.

## 5. Recuperación de contexto

1. Leer `AGENTS.md`.
2. Leer `docs/ESTADO_PROYECTO.md`.
3. Consultar únicamente las secciones y documentos del ámbito solicitado.
4. Verificar Git en modo lectura cuando corresponda.
5. Continuar desde el último punto documentado.
6. No cargar informes históricos por rutina.

## 6. Cierre de sesión y `/clean`

1. Actualizar `docs/ESTADO_PROYECTO.md`.
2. Registrar la intervención y el alcance real.
3. Registrar reglas nuevas solo si fueron aprobadas.
4. Actualizar incidencias sin cerrarlas sin evidencia.
5. Registrar archivos modificados y comprobaciones ejecutadas/no ejecutadas.
6. Registrar bloqueos y decisiones pendientes.
7. Identificar la próxima acción concreta.
8. Diferenciar cambios locales, commits y cambios publicados.
9. Comprobar que la documentación no incluya secretos.

El siguiente agente debe poder continuar sin el historial del chat. `/clean`
no sustituye este protocolo; no hacer un commit automático para cumplirlo.

## 7. Mapa documental

| Documento | Responsabilidad |
|---|---|
| `docs/ESTADO_PROYECTO.md` | Estado vigente, pendientes y continuidad |
| `docs/ARQUITECTURA.md` | Arquitectura, runtime, persistencia, migraciones, contratos, seguridad y respaldos |
| `docs/REGLAS_NEGOCIO.md` | Reglas comerciales aprobadas y propuestas diferenciadas |
| `docs/PRUEBAS.md` | Política de validación, aislamiento, scripts y evidencias |
| `docs/implementaciones/` | Informes de desarrollo funcional |
| `docs/incidencias/` | Incidencias y correcciones con informe propio |
| `docs/mejoras-visuales/` | Diseño, planificación e intervenciones visuales |
| `docs/historico/` | Material superado o de consulta histórica; no es estado vigente |

## 8. Clasificación de documentos nuevos

- Regla comercial aprobada → `REGLAS_NEGOCIO.md`.
- Decisión técnica, contrato o configuración → `ARQUITECTURA.md`.
- Procedimiento de validación → `PRUEBAS.md`.
- Informe funcional → `implementaciones/`.
- Corrección con informe independiente → `incidencias/`.
- Diseño o intervención exclusivamente visual → `mejoras-visuales/`.
- Informe funcional que incluye diseño visual → `implementaciones/`.
- Material superado → `historico/`.
- No crear un documento nuevo si el contenido pertenece a uno existente.

## 9. Estados de evidencia

- **Autorizado:** alcance aprobado, todavía no necesariamente ejecutado.
- **Implementado:** existe en el código o la documentación local.
- **Verificado:** existe una comprobación técnica registrada.
- **Aceptado:** confirmación explícita del propietario.
- **Publicado:** commit, despliegue o configuración remota confirmados.
- **Pendiente:** no ejecutado o sin evidencia suficiente.

No inferir un estado a partir de otro. «Implementado» no significa «aceptado»;
«publicado» no demuestra por sí solo que los datos persistieron.
