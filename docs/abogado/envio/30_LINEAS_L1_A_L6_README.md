# Paquetes por línea de servicio de OpskrOn

Versión 0.2, borrador para revisión, 24 de noviembre de 2026. Mercado inicial: España, en euros, con diseño preparado para variantes por país. Quedan fuera de alcance la nómina, las finanzas y la contabilidad, tanto de la empresa interna como de servicio a terceros. OpskrOn entrega evidencia que el cliente exporta a su propio sistema de nómina.

Cada línea es un servicio que se vende. Los modelos de captura (A a H) son la forma de obtener la evidencia y tienen sus propios paquetes en `docs/paquetes/`, de los que hoy solo existe el del modelo C.

## Qué contiene cada paquete

Cada carpeta lleva ocho o nueve documentos en Markdown, de 00 a 07 u 08, más diagramas vectoriales, y dos PDF listos para imprimir.

| Documento | Para qué sirve |
|---|---|
| 00 Resumen | Qué es, quién lo compra y lo usa, qué incluye y qué no, decisiones abiertas. |
| 01 Descubrimiento | Qué existe ya, con su licencia leída del archivo LICENSE, y la decisión de adoptar, adaptar o construir. |
| 02 Producto y roles | Flujos por rol, pantallas, reglas configurables en tres niveles y casos simples, complejos y combinados. |
| 03 Datos y seguridad | Modelo de datos neutro, aislamiento entre clientes, libro inmutable, amenazas concretas y cómo se previenen, se detectan y se responden. |
| 04 Puesta en marcha y soporte | Alta del cliente, instalación, formación, soporte, ciclo de vida de los equipos y plan de salida. |
| 05 Plan de pruebas | Pruebas con identificador por línea y bloque, criterios de aceptación del piloto, trazabilidad y hojas imprimibles. |
| 06 Legal y datos | Solo marca y resume lo aplicable, con su fuente y su grado de confianza. No es asesoramiento. |
| 07 u 08 Imágenes propuestas | Lista de imágenes realistas por generar y su descripción. |

## Líneas

| Carpeta | Línea | PDF completo | Hojas de prueba | Pruebas |
|---|---|---|---|---|
| `L1_presencia_jornada` | Presencia y jornada | `OpskrOn_L1_paquete_completo.pdf` | `OpskrOn_L1_hojas_pruebas.pdf` | 122 |
| `L2_rondas_puntos_control` | Rondas y puntos de control | `OpskrOn_L2_paquete_completo.pdf` | `OpskrOn_L2_hojas_pruebas.pdf` | 95 |
| `L3_ordenes_mantenimiento` | Órdenes y mantenimiento | `OpskrOn_L3_paquete_completo.pdf` | `OpskrOn_L3_hojas_pruebas.pdf` | 85 |
| `L4_turnos_cuadrantes` | Turnos y cuadrantes | `OpskrOn_L4_paquete_completo.pdf` | `OpskrOn_L4_hojas_pruebas.pdf` | 104 |
| `L5_visitantes_accesos` | Visitantes y accesos | `OpskrOn_L5_paquete_completo.pdf` | `OpskrOn_L5_hojas_pruebas.pdf` | 86 |
| `L6_seguridad_emergencias` | Seguridad y emergencias, desactivada por defecto | `OpskrOn_L6_paquete_completo.pdf` | `OpskrOn_L6_hojas_pruebas.pdf` | 71 |

Cada línea tiene además su ZIP descargable en esta misma carpeta: `paquete_L1.zip` a `paquete_L6.zip`.

## Cómo leer la confianza de los datos

* **V.** Leído en la fuente oficial o primaria durante la preparación.
* **R.** Fuente secundaria.
* **NV.** Sin verificar o propuesta.
* **por definir.** Decisión pendiente.

Los PDF unifican la notación. En los Markdown de L1, L4 y L5 las marcas aparecen en negrita o entre paréntesis, y en los de L4 a veces sin signos.

## Decisiones transversales abiertas

Aparecen en varias líneas y conviene resolverlas una sola vez.

1. **Borrado de datos personales frente al libro inmutable** y plazo de conservación. Aparece en L1, L3, L4 y L5, y debe validarlo un abogado.
2. **PWA pura o contenedor nativo.** Condiciona iPhone, el segundo plano, las notificaciones, la cámara y la atestación del dispositivo.
3. **Contadores de la placa fuera de orden.** Excepción deliberada al mínimo que exige NXP, con controles compensatorios.
4. **Cadena del libro por tenant o por dispositivo**, aún sin aprobar.
5. **Ley 5/2014 de Seguridad Privada.** Afecta a las rondas de vigilancia de L2 y a la monitorización de SOS de L6.
6. **Dominio grabado en cada placa y custodia de claves maestras.** Hay que cerrarlas antes del primer lote.
7. **Motor de sincronización sin red**, PowerSync o cola propia, pendiente del experimento de tres días.

## Registro de cambios

* **Versión 0.2 (2026-11-24).** Se aplican a los seis paquetes las correcciones del estudio del panorama competitivo que les afectan: la etiqueta NTAG 424 DNA antimanipulación deja de darse por inexistente en el mercado (Identiv y Tageos, **R**, presupuesto pendiente), Web NFC baja de V a R como afirmación de que solo Chrome para Android lo soporta, el estado del real decreto de registro digital se actualiza (dictamen crítico del 23 de marzo de 2026, fuentes hasta el 21 de octubre sin aprobación, **NV**), el fichaje asistido del modelo G lleva una reserva normativa pendiente de un laboralista, CheckingPlan pasa a QR con NFC sin confirmar y la guía de la AEPD sobre biometría se cita con la redacción de la lectura directa. El número de pruebas no cambia.

## Límites

* Los paquetes son diseño y documentación. Todavía no hay código ni pruebas con dispositivos reales.
* Las extensiones superan el objetivo previsto de 18.000 palabras, por las tablas de pruebas. Se pueden podar.
* Los diagramas y las imágenes propuestas no se han contrastado con un diseñador. Las fotografías de los paquetes aún no se han generado.
* Las cifras de precios, plazos y umbrales son propuestas marcadas NV, y todo lo legal necesita revisión profesional.
