# QENTE-UI-FINAL-01 — Escala y componentes administrativos

2026-12-03 (Perú). **Implementado localmente; aceptación visual pendiente.**
Autorización expresa: escala/distribución + complemento de estandarización global.
Base: auditoría UI-AUD-001, sin repetir diagnóstico. Inicio Git: master,
HEAD `3529e50`, árbol limpio; plan maestro conservado.

## Cambios realmente aplicados

Tokens tipográficos/dimensionales en `admin-componentes.css`, heredables desde
admin-body y q-ui. Consumidores locales corregidos, no una hoja de overrides
paralela ni una multiplicación por 0.8. Referencia rem=16px; no se modifica html.

| Elemento | Antes | Ahora |
|---|---|---|
| Texto heredado administrativo | 16px / LH1.65 | 13px / LH1.4 |
| Texto ordinario q-ui/controles/tablas | 14px / LH1.5 | 13px / LH1.4 |
| Ayudas pequeñas | 12px | 12px, sin reducción |
| Título de módulo | 20.8–28.8px núcleo; shell27.2–35.2 | 22px |
| Título modal compartido | 22.4px | 18px |
| Título de sección | 18px | 14px |
| Valor indicador compartido | 32px | 26px; Analítica22→24 |
| Precio / total POS | 16.8 / 24px | 16 / 24px, mantienen jerarquía |
| Cabecera shell (mínimo) | 80px | 64px (−20%) |
| Menú lateral | 236px; 210≤900 | 192px; 184≤900 |
| Navegación lateral | padding12×14, gap6, icono20 | padding8×10, gap4, icono18, mínimo36 |
| Contenido shell | 32 / clamp20–44 /48px | 22 / clamp16–32 /32px |
| Botón/campo ordinario | mínimo44px (POS40, Analítica38) | mínimo36px |
| Botón compacto | 36px (Analítica30) | 32px; no reducción acumulada |
| Superficie de icono / miniatura | 44 /48px | 36 /40px |
| Panel / encabezado q-ui | padding20 /24px | 16 /18px |
| Celda ordinaria | td16px, th12×16px | td10×12px, th8×12px |
| Fila de texto simple, estimación CSS | ~54px | ~39.2px; **no altura medida** |
| Paso circular Compras/POS | 26px | 22px compartidos |
| Lateral editor Recetas/Proveedores | 280px | 224px |
| Tabla Productos/Inventario (mínimo) | 1100px | 900px |
| Tabla Recetas / Kardex | 1000 /1400px | 820 /1120px |
| POS categoría / panel pedido | 140 /320–350px | 112 /300–320px |
| POS tarjetas / selección imagen | mínimo150px /96×96 | mínimo128px /80×80 |
| POS padding catálogo/pedido | 16px | 12px |
| Configuración lateral / tarjetas demo | 230 /mínimo280px | 190 /mínimo224px |

Las dimensiones de controles son mínimos, no alturas fijas que recorten contenido.
Con pointer:coarse, controles/compactos conservan mínimo44px y campos16px;
breakpoints apilan columnas y mantienen scroll accesible. Acciones de tablas
ahora horizontales con wrap contextual; códigos/estados/importes sin saltos
innecesarios, nombres/notas envolventes. No se ocultan columnas, módulos o datos.
Se conserva ancho útil de formularios; no se estrechan todos los modales un20%.
Compras ya compacta conserva celdas8×10px/13px. Totales y ayudas no se reducen
indiscriminadamente. Se neutraliza scale heredado del modal de Producto solo
en administración; sin zoom, scale ni cambio de fuente raíz como mecanismo.

## Estandarización efectiva en los diez módulos

- q-ui y adaptadores administrativos legados comparten fuentes/controles,
  estados de foco/hover/active/disabled/loading, tablas, filtros, paginación,
  errores/vacíos e indicadores. Selección persiste mediante aria-current,
  aria-pressed, aria-selected y clases existentes; filtros conservan su valor.
  Acciones momentáneas solo reciben active/inset, nunca selección artificial.
- Se conserva la paleta institucional indicada. Analítica reutiliza colores
  semánticos existentes en lugar de otro conjunto de azules/verdes.
- Skeletons: indicadores/valores, tablas con columnas inferidas o explícitas,
  catálogo con proporción de imagen y contenido analítico con tarjetas/gráficos.
  Productos usa skeleton tabular, no tarjetas; Mensajes usa carga/vacío/error
  compartidos. Demos sin petición real no reciben skeletons/esperas ficticias.
- Toast existente, misma instancia, abajo izquierda. Popover manual progresivo
  en top layer, reubicado dentro del dialog nativo o modal legado activo:
  visible y cierre accesible sobre el formulario; fallback fixed sin otra pila.
  Icono/título/mensaje/cierre manual. Éxito4.5s, información5s, advertencia8s,
  error12s. El util compartido admite duración opt-in; vitrina/login mantienen
  presentación/duración anterior sin registrar el presentador administrativo.
- Microanimaciones compartidas140–180ms (legado150ms); reduced-motion sin
  animaciones/transiciones. Spinner/skeleton conservan su ritmo de actividad.
- Se reutilizan bloqueos/feedback de registros, edición, baja/reactivación,
  recepción, entrega, cobro, cancelación y demos. Se completa busy en Mensajes
  y recargas. Recargas no anuncian éxito antes de terminar la lectura.
- Exportación conserva endpoint/filtros/formato: botón ocupado durante generación,
  error real y éxito solo tras HTTP correcto/blob recibido. No promete guardado
  en disco ni impresión completada; el navegador conserva esa confirmación.

## Archivos y comprobaciones

Once hojas administrativas existentes modificadas: admin, admin-componentes,
inventario, inventario-ui, productos, recetas, proveedores, compras, ventas,
analitica, admin-demo. `public/admin.html`: versiones CSS/JS y q-ui en Mensajes.
JS con cambios de presentación: admin.js, analitica/controlador.js, util.js,
ui/feedback.js y ui/toast-admin.js. Otros gestores/importadores solo actualizan
versiones para compartir esas mismas instancias, no reglas ni peticiones de negocio.
No se cambian backend, API/contratos, SQLite, dependencias, styles.css/menu.css,
portada o menú público. Sin commits/push/despliegue.

Comprobaciones estáticas: `node --check` en todos los JS modificados, satisfactorio;
delimitadores CSS balanceados y ausencia de zoom/scale, satisfactorio;
`git diff --check` sin errores (avisos LF/CRLF). Revisión de alcance mediante Git.
Sin servidor, bases, pruebas operativas, UI/E2E, navegador ni capturas automáticas.
Documentación revisada sin secretos.

## Validación pendiente y continuidad

Propietario: escritorio al100% (1366×768 como recorrido sugerido), pantalla baja,
móvil/táctil y teclado; comparar cualitativamente con referencia80%. Recorrer los
diez módulos/modales, tablas/acciones, formulario completo POS/Compras, pasos,
selección/hover/foco, cargas/vacío/error, toast con modal abierto/cerrado/cierre
manual y exportación. Revisar legibilidad, contraste y ausencia de desbordamientos.
No hay medición visual ni garantía de equivalencia exacta al80% o conformidad AA.
No se declara aceptación ni se cierran incidencias previas. Próxima acción:
revisión manual y correcciones focalizadas que indique el propietario, sin
rediseños individuales automáticos ni nuevas modificaciones funcionales.
