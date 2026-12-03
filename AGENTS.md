# QENTE — Entrada para agentes

QENTE es un MVP de alta fidelidad visual de gestión integral de cafeterías,
desarrollado sobre una vitrina existente, con prioridad en diseño, UX y presentación
comercial. Una sesión nueva **no es un proyecto nuevo**.

Antes de trabajar:
1. Leer obligatoriamente [docs/AGENTS.md](docs/AGENTS.md).
2. Leer [docs/ESTADO_PROYECTO.md](docs/ESTADO_PROYECTO.md).
3. Consultar las reglas y documentación del módulo solicitado, sin cargar todo el histórico.
4. Verificar Git cuando corresponda y continuar desde el último punto documentado.

Después de cada intervención, actualizar estado, reglas e incidencias pertinentes.
Antes de limpiar la sesión, seguir el protocolo de continuidad de `docs/AGENTS.md`.

Restricciones esenciales:
- No ampliar alcance, rehacer trabajo ni ejecutar pendientes automáticamente.
- No hacer commits, push, despliegues ni cambios de infraestructura sin autorización.
- No sobrescribir bases operativas ni borrar manualmente WAL/SHM.
- Producción SQLite exige almacenamiento persistente; nunca crear una base silenciosamente.
- Pruebas destructivas solo en bases temporales aisladas; revisión visual principalmente manual.
- No publicar bases, respaldos, contraseñas, tokens u otros secretos.

Las instrucciones detalladas de `docs/AGENTS.md` son la guía de trabajo para
**todo el repositorio**, no únicamente para los archivos de `docs/`.
