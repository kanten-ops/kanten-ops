# Paquete del modelo C: placa NFC y móvil

Versión 0.5, borrador para revisión, 24 de noviembre de 2026 (2026-11-24). Mercado inicial: España, en euros, con diseño preparado para variantes por país.

Este es el paquete piloto. Reúne en un solo lugar todo lo necesario para entender, comprar, instalar, probar y dar soporte al modelo C antes de ejecutarlo. Si el formato convence, se repite para los demás modelos, de uno en uno.

## Qué contiene

| Archivo | Para qué sirve |
|---|---|
| `OpskrOn_modelo_C_paquete_completo.pdf` | El documento completo en A4, listo para imprimir (60 páginas). |
| `OpskrOn_modelo_C_checklist_instalacion.pdf` | Lista de comprobación del instalador (2 páginas). |
| `OpskrOn_modelo_C_hojas_pruebas.pdf` | Hojas de resultados de las pruebas, con casillas, evidencia y firma (11 páginas, en A4 horizontal). |
| `lista_materiales.csv` | Materiales y precios de referencia, con su confianza y su fecha. UTF-8 con BOM, separador punto y coma y decimales con coma. Las columnas "cantidad", "precio unitario EUR" y "subtotal por centro EUR" solo llevan números. Los rangos y las aclaraciones van en la columna "nota". |
| `imagenes/` | Fotografías de ejemplo (creadas con IA) para ilustrar la instalación. |
| `diagramas/` | Diagramas técnicos en SVG: montaje por capas, flujo del dato y plano tipo de un centro. |
| `fuentes_editables/` | Los textos en Markdown de cada parte, para editarlos y volver a generar el PDF. |

## Cómo está organizado el documento completo

* **Parte 0.** Resumen y alcance.
* **Parte 1.** Hardware y tiendas de referencia, en tres gamas.
* **Parte 2.** Guía de instalación y puesta en marcha, con su lista de comprobación.
* **Parte 3.** Plan de pruebas, con ataques previstos, criterios de aceptación y hojas de resultados.
* **Parte 4.** Garantía y soporte en sus dos sentidos (hardware y servicio), normativa, protección de datos y anexo internacional.

## Cómo leer la confianza de los datos

* **V.** Verificado en la página oficial o del vendedor el 21 de noviembre de 2026.
* **R.** Reportado por una fuente secundaria.
* **NV.** No verificado, o propuesta.
* **por definir.** Decisión comercial o legal pendiente.

## Lo que este paquete no es

* No es asesoramiento legal. Cualquier cláusula debe revisarla un abogado en España.
* Las pruebas y los tiempos de instalación son protocolos propuestos, escritos sin hardware delante. Se validan con el piloto.
* Las fotografías son imágenes de ejemplo creadas con IA y no muestran un producto concreto.
* Las características del chip NTAG 424 DNA se contrastaron con cinco documentos de NXP leídos completos el 2026-11-21. Su URL, revisión, páginas y huella SHA-256 constan en `docs/descubrimiento/FUENTES_NXP.md`. Los PDF no se incluyen en el repositorio. Siguen sin respaldo en NXP la compatibilidad de cada lector USB, el comportamiento de Chrome ante un contador agotado, si los incrementos del contador consumen ciclos de escritura y el comportamiento de iPhone.
* Dos puntos de diseño quedan como decisiones abiertas para el propietario: la regla de contadores fuera de orden, que se aparta del mínimo que exige NXP (plan de pruebas, sección 5.1), y la gradación de la penalización por hueco en el contador (`docs/MODELO_REPORTE_ACCESO_SEGURO.md`, sección 6).

## Cómo se preparó

Cuatro agentes especializados trabajaron en paralelo: investigación de hardware y tiendas, redacción de la guía de instalación, diseño del plan de pruebas y análisis de garantías y normativa. El resultado se unificó, se verificó contra páginas oficiales y de tiendas cuando fue posible, y se maquetó para imprimir.

## Registro de cambios

* **Versión 0.5 (2026-11-24).** La etiqueta NTAG 424 DNA antimanipulación deja de darse por inexistente en el mercado: no se encontró en ShopNFC ni en rfid.it, Identiv lista inlays NTAG 424 DNA TT y Tageos ofrece sellos antimanipulación, ambos **[R]**, y queda pedir presupuesto (resumen, hardware, guía de instalación y plan de pruebas, C-B-17).
* **Versión 0.5 (2026-11-24), segunda corrección.** Web NFC baja de [V] a **[R]** como afirmación de que solo Chrome para Android lo soporta, hasta releer MDN y caniuse, y se aclara que la limitación del iPhone es del cliente web y que un contenedor nativo la resuelve. El estado del real decreto de registro digital se actualiza (dictamen crítico del 23 de marzo de 2026, fuentes hasta el 21 de octubre sin aprobación, **[NV]**) y la guía de la AEPD sobre biometría se cita con la redacción de la lectura directa.
* **Versión 0.4 (2026-11-21).** Se aplican las correcciones de la reverificación del chip contra NXP, con documento y página. "Firma de la etiqueta" pasa a "MAC de la etiqueta (CMAC)". Se corrige la cifra de etiquetas (0,79 a 1,08 euros en el tramo de 100 unidades) y el coste de material por centro (2,4 a 3,2 euros de etiquetas, sin precio para soportes y cubiertas). Se reconcilia el criterio CA-14 con la guía de instalación. La lista de materiales usa saltos de línea reales y columnas numéricas limpias. Las hojas de pruebas no parten los identificadores y la del bloque U incluye la tabla de tareas C-U-01 a C-U-08. Se unifica la versión en todo el paquete.
* **Versiones 0.1 a 0.3 (2026-11-21).** Versiones intermedias que mostraban numeraciones distintas (el README decía 0.2, la portada 0.1 y el plan de pruebas 0.1 y 0.3). La 0.3 del plan de pruebas incorporó la lectura completa de la guía de Chrome sobre Web NFC. Todas quedan sustituidas por la 0.4, y esta por la 0.5.
