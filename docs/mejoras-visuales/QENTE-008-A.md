# QENTE-008-A — Diseño visual del módulo Compras

**Evolución posterior:** [QENTE-008-B/C](../implementaciones/QENTE-008-BC.md) autorizado e implementado
localmente, conectando este diseño con registro/recepción/valoración reales.
Este informe conserva el alcance exclusivamente visual de 008-A; no describe
el estado funcional posterior ni implica su aceptación por el propietario.

2026-12-03. **Autorizado e implementado localmente; pendiente de revisión visual
y aceptación del propietario.** Intervención exclusivamente visual. No inicia
QENTE-008-B/C ni define reglas de recepción o valoración.

## Entrega

- Encabezado, Nueva compra, cuatro indicadores, filtros por código/proveedor,
  estado y fechas, estructura de tabla y paginación principal de diez.
  Los indicadores muestran «—», no ceros inventados. Sin endpoint de Compras,
  historial, contador y filtros identifican explícitamente la integración pendiente;
  no se consulta un endpoint inexistente ni se inventan compras.
- Editor integrado a todo el ancho, proveedor buscable/paginado, fecha local,
  comprobante y observaciones. Dos modalidades convergen en el mismo borrador:
  ofertas por proveedor o búsqueda por artículo. Desde Inventario se puede
  incorporar en unidad base sin oferta previa; no se crean presentaciones nuevas.
- Ofertas efectivamente disponibles, equivalencia recibida del servidor y precio
  referencial separado del precio real (inicialmente desconocido, nunca copiado
  como adquisición confirmada). Cantidad de presentaciones, precio real,
  observaciones por línea y retirada; cinco líneas visibles, todas conservadas
  en memoria y en los totales. Distinción de artículos por ID.
- Resumen de artículos, presentaciones, referencia, subtotales conocidos,
  importes por definir y total. Sticky solo con ancho y altura suficientes.
  Operaciones aritméticas frontend **estimativas**, no autoridad de stock,
  conversiones, precios definitivos o valoración. No redefine precisión de dominio.
- Detalle individual del **borrador**, con todos sus artículos, documento,
  cantidades, equivalencias, precios, observaciones e importe.
  Registrar compra abre revisión; Registrar y recibir abre recepción con
  observaciones y confirmación revisable. La confirmación muestra «Recepción no
  registrada» y aviso de integración pendiente, nunca éxito ficticio.
  Código sin asignar, estado «Borrador sin registrar»; estados operativos
  pendiente/recibida/cancelada diferenciados como leyenda, no como registros.
- Volver al historial o navegar conserva el borrador; descarte confirmado solo
  ante datos distintos del estado inicial. Aviso al abandonar/recargar con cambios.
  Cierre de revisión conserva datos y devuelve foco. Sin localStorage ni persistencia:
  cerrar/recargar tras aceptar abandonar pierde el borrador.
- Reutilización `.q-ui`, componentes, `feedback.js`, skeletons durante lecturas
  reales, vacíos/sin coincidencias/error/reintento, toast único y movimiento
  reducido heredado. No se simula carga del historial no integrado.
  Consultas cancelables por bloque, respuestas antiguas invalidadas y paginación
  sin repetir páginas finales cuando artículos/ofertas tienen distinta extensión.

## Integración y archivos

- Nuevos `public/js/compras.js` y `public/css/compras.css`.
- `public/admin.html`: contenedor existente, CSS propio y versión del entrypoint.
- `public/js/admin.js`: import y carga exclusivamente al abrir Compras.
- `public/js/api.js`: wrapper GET `ofertasDisponibles` de la ruta **ya existente**.
  Compras importa una versión nueva para evitar caché antigua de ese wrapper.
- Documentación: este informe, estado, nota de continuidad en QENTE-008 y guía.

Lecturas usadas: GET proveedores activos, ofertas disponibles y artículos activos
del servicio de Proveedores (este consulta el Inventario existente).
No escrituras HTTP, endpoints nuevos, backend, tablas, migraciones, base operativa,
stock, costos, reglas, sidebar ni cambios funcionales de otros módulos.
Los cambios documentales previos del propietario se conservaron.

## Comprobaciones y límites

Comprobaciones estáticas de sintaxis JS, integración de IDs/imports/selectores,
contratos de lectura y diff. No servidor, consultas HTTP ejecutadas, bases,
pruebas automatizadas funcionales/UI/E2E ni suites. No certifica apariencia
renderizada o funcionamiento integral; requiere revisión manual.
Sin commits, push, despliegues ni infraestructura.

### Revisión manual propuesta

1. Abrir Compras: ancho, cuatro indicadores sin datos ficticios, filtros/fechas,
   leyenda, tabla y aviso de integración pendiente.
2. Buscar proveedores/artículos reales; comprobar paginación, errores/reintento,
   búsqueda sin coincidencias y ambas modalidades hacia el mismo editor.
3. Incorporar más de cinco líneas; cambiar página, editar/retirar y comprobar
   total completo, precios desconocidos/cero y diferencias referencial/real.
4. Cambiar proveedor con líneas: confirmar descarte contextual; revisar retorno,
   borrador conservado, confirmación de descarte y aviso al recargar.
5. Revisar detalle y recepción: todos los artículos, observaciones, foco/teclado,
   confirmación sin registro ni efectos operativos.
6. Móvil, zoom, altura baja, scroll y resumen sticky; reduced-motion, cargas reales
   y toast dentro del dialog sin tapar acciones.

No hay recepción parcial, historial persistente, cancelación operativa, método de
valoración ni revisión de compras guardadas en esta entrega. Sus recorridos reales
requieren alcance funcional posterior autorizado. Esperar revisión del propietario;
no iniciar QENTE-008-B ni QENTE-008-C automáticamente.
