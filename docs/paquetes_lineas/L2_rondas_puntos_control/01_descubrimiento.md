# L2 Rondas y puntos de control: nota de descubrimiento

Versión 0.2, 24 de noviembre de 2026. Cumple la regla de CLAUDE.md sección 9: antes de construir, qué existe ya, con qué licencia y qué se decide. Las marcas son **[V]** leído en la fuente hoy, **[R]** fuente secundaria o listado de buscador, **[NV]** sin verificar.

## 1. Límites de esta búsqueda

Se consultaron tres vías. La búsqueda web general devolvió páginas de productos y listados de directorios. La API de búsqueda de GitHub respondió, pero la API por repositorio no estaba habilitada para esta sesión, de modo que las licencias de proyectos concretos salen del listado de búsqueda **[R]** salvo cuando se leyó el archivo LICENSE directamente. El BOE respondió y se leyó el texto consolidado de la Ley 5/2014. Wikipedia y las webs de los proveedores de rondas (por ejemplo Omnigo) no resolvieron desde esta red, de modo que todo lo dicho sobre los productos comerciales procede de resúmenes de buscador y es **[R]**. Los precios de los competidores de rondas no se encontraron y siguen **[NV]**, igual que en el informe E de la auditoría.

## 2. Código abierto

### 2.1 Resultado

El catálogo de reutilización ya anotó que no había un proyecto abierto maduro de rondas de vigilancia **[R, descubrimiento/C_operaciones_competidores.md fila 16]**. Se comprobó de nuevo con la API de búsqueda de GitHub el 21 de noviembre de 2026 con las consultas «guard tour», «guard patrol management», «security guard patrol app checkpoint», «rondas vigilancia nfc» y «nfc tag patrol tour inspection app». Los resultados fueron repositorios personales de 0 a 9 estrellas, la mayoría sin licencia declarada, de pruebas de concepto o de trabajos escolares. Ninguno muestra señales de proyecto mantenido con usuarios. La conclusión del catálogo se confirma, con la cautela de que una búsqueda por palabras no demuestra ausencia **[R]**.

| Proyecto | Qué es | Licencia | Fecha del último cambio | Decisión |
|---|---|---|---|---|
| felmonon/GuardTrack | App de rondas con geocercas y sesiones | MIT, archivo LICENSE leído **[V]** | 24 de marzo de 2026 **[R]** | Estudiar. Cero estrellas y proyecto de una persona, no se adopta |
| danaikointa-maker/Smart-Guard-Tour | App de guard tour | GPL-3.0 según el listado **[R]**, archivo sin leer | 9 de noviembre de 2026 **[R]** | Descartar, copyleft. No se lee su código |
| imranbru99/security-guard-patrol-management, Greenleaph/security-patrol-management-system, asoamin6450-coder/PatrolApp, kenyaauditions-coder/gssg-guard-management, hachiman404/Guard-Patrol y otros | Prototipos de rondas con QR, turnos y seguimiento | Sin licencia o MIT según el listado **[R]** | 2019 a 2026 **[R]** | No se usan. Sin licencia no hay derecho de uso |

### 2.2 Piezas abiertas útiles para construir L2

L2 no necesita un motor externo de rondas. Sí puede apoyarse en piezas ya catalogadas y en dos nuevas.

| Pieza | Para qué en L2 | Licencia | Decisión |
|---|---|---|---|
| Dexie, serwist, WebCrypto, idb | Cola offline cifrada y service worker | Ya decididas en el catálogo | Adoptar, sin cambios |
| pgmq y pg_cron de Supabase | Evaluador de plazos y cola de notificaciones en el servidor | Servicio de Supabase | Adoptar. La granularidad mínima de pg_cron y su fiabilidad bajo carga se prueban en L2-R-04 **[NV]** |
| Resend y React Email | Correo de alertas | Servicio y MIT | Adoptar |
| Web Push detrás de una interfaz | Aviso en el móvil, nunca crítico | Estándar | Adoptar con la salvedad de iOS del modelo de presencia sección 2.5 |
| Supabase Realtime | Alertas en vivo en el panel, un canal por tenant | Servicio de Supabase | Adoptar |
| croner (planificación por expresión tipo cron) | Calcular las ocurrencias de una plantilla de ronda | MIT, LICENSE leído **[V]**, versión 11.0.1 en npm **[R]** | Candidata. Alternativa propia con tablas de días y franjas, porque las ventanas de ronda son más simples que cron |
| rrule (reglas de recurrencia iCalendar) | Excepciones, festivos y calendarios | BSD-3-Clause según npm **[R]**, LICENSE no leído | Candidata, a decidir al construir |
| luxon | Zonas horarias IANA, horario de verano | MIT según npm **[R]** | Adoptar. La ventana de una ronda se define en la hora local de la sede |
| ODK XLSForm y ODK Central | Listas de comprobación por punto como formulario versionado | Apache-2.0 en ambos **[V, catálogo]** | Adaptar la idea, no el servidor. El esquema de checklist de L3 será el mismo |
| pdfmake | Informe de ronda | MIT **[V, catálogo]** | Adoptar, con huella SHA-256 del informe registrada en el libro |

Para la verificación del mensaje de la etiqueta rige la decisión ya tomada en el catálogo: verificador SDM propio en el servidor, contrastado con los vectores de AN12196 y de AN10922 **[V, informe G de la auditoría]**. L2 no añade nada nuevo en este punto.

## 3. Soluciones comerciales de referencia

Los productos de rondas comparten un catálogo de funciones muy estable, lo que ayuda a no inventar. Lo que sigue es **[R]**, tomado de resultados de búsqueda del 21 de noviembre de 2026 y del informe C del catálogo.

| Producto | Rasgos relevantes |
|---|---|
| Omnigo Guard Tour | Alerta a supervisores cuando una ronda empieza tarde, termina tarde o se detiene antes de completarse, con notificaciones a uno o varios correos o teléfonos |
| TimeTec Patrol | Sustituye el dispositivo dedicado por un móvil Android con NFC y avisa si un guardia llega tarde o demasiado pronto a un punto |
| Trackforce (el nombre comercial actual de esta marca, y su relación con TrackTik y Valiant, está sin resolver entre los informes y se deja **NV**) | Avisos en tiempo real del progreso de la ronda, incluidos los puntos omitidos. Puntos por NFC, QR o geolocalización. Alerta de trabajador solitario aparte |
| Patrol Points y su producto hermano QR-Patrol | NFC, QR y balizas, desde móvil o tableta |
| PatrolTech | Precio de entrada citado de 29 dólares al mes por 10 puntos de control **[R]**, no verificado en la web del proveedor |
| Silvertrac, FlexPatrol, XPressEntry, Pancomp Secure | Ronda con NFC, y en algunos casos GPS, incidencias y informes. Sin precios por centro públicos **[NV]** |
| CheckingPlan de Vodafone | QR de validez fija y sin necesidad de internet, y NFC sin confirmar: tres informes (B, D y E) no confirman la ronda con NFC. Probablemente servicios generales y facility, a falta de leer la ficha de Vodafone **[R]**. Sin precios por centro públicos **[NV]** |

Se toma como patrón la ruta con orden y ventanas, las alertas de inicio tardío, fin tardío y ronda incompleta, varios medios de lectura, incidencias con foto e informes para el cliente final. OpskrOn aporta lo que esas fichas no muestran: MAC dinámico por lectura validado en servidor, nivel de garantía visible, trabajo sin red con calidad de tiempo, libro de solo inserción y auditoría de cambios de regla, con tiempos mínimos y máximos entre puntos como regla de primera clase. Que ningún competidor lo ofrezca es una ausencia de búsqueda y no una prueba **[NV]**.

## 4. Decisión por componente

| Componente de L2 | Decisión | Razón |
|---|---|---|
| Lectura de punto, validación de mensaje SDM, libro de eventos, dispositivos registrados, cola offline | **Adoptar lo ya decidido para L1 y el modelo C** | Es el mismo flujo. Un punto es una placa de tipo ronda |
| Modelo de ruta, punto, ronda programada, ejecución y estados | **Construir** | No hay proyecto abierto maduro. El modelo se diseña desde los patrones funcionales de los comerciales |
| Evaluador de plazos y alertas, con latido y vigilante externo | **Construir sobre pg_cron y pgmq** | La lógica es propia. La infraestructura se adopta |
| Notificaciones y acuse | **Adoptar proveedores y construir el registro de entrega y el escalado** | El riesgo principal de la línea es que un aviso no llegue, y no se delega a un proveedor sin trazabilidad |
| Editor de rutas y de puntos | **Adaptar** shadcn/ui, TanStack Table y croquis con capa SVG | Reutiliza el sistema de diseño del panel |
| Listas de comprobación por punto | **Adaptar** el modelo XLSForm versionado, compartido con L3 | Evita dos motores de formularios |
| Informe de ronda | **Adoptar** pdfmake | Ya decidido para las actas de L3 |
| Plantillas estándar y configuración en tres niveles | **Construir sobre el motor de política común** | Es el mismo mecanismo de L1, con tipos de regla propios |
| Corroboración externa y ancla local | **Aplazar** | Fuera de la primera ronda según el catálogo |

## 5. Pendiente antes de construir

Leer los LICENSE de rrule y luxon, comparar dos productos comerciales con prueba gratuita para confirmar el comportamiento sin red real **[NV]**, medir la granularidad de pg_cron en el plan contratado y leer el reglamento de desarrollo de la Ley 5/2014.
