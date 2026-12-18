# L3, nota de descubrimiento

Versión 0.2, 24 de noviembre de 2026. Cumple la regla de la sección 9 de `CLAUDE.md`: antes de definir nada se averigua qué existe, con la licencia leída del archivo LICENSE, y se decide adoptar, adaptar o construir. No se incorpora código AGPL, GPL ni BSL: se estudia y se reimplementa.

## 1. Método y límites

Las licencias se leyeron el 21 de noviembre de 2026 desde el LICENSE de la rama principal en `raw.githubusercontent.com`, y las versiones y fechas de publicación desde el registro de npm. Ambas lecturas llevan la marca **V**. Los sitios de los productos comerciales no se pudieron consultar, así que sus precios y funciones son **R**, tomados de los informes C y E de `docs/descubrimiento/`. La API de GitHub no estuvo disponible y faltan fechas de actividad. Una licencia leída en el archivo prevalece sobre el README. Esta nota reutiliza el catálogo de reutilización y solo investiga lo que L3 añade.

## 2. Gestión de mantenimiento y órdenes de campo

| Proyecto | Licencia leída | Decisión |
|---|---|---|
| Atlas CMMS (Grashjs/cmms) | GNU AGPL v3 **[V]**; oferta comercial aparte **[R]** | Estudiar el modelo, no copiar (sección 7) |
| ERPNext, mantenimiento y activos | GNU GPL v3 **[V]** | Solo idea de calendario de mantenimiento |
| Odoo Community | LGPL v3 **[V]**; Enterprise propietario **[R]** | Solo idea de kiosco con token |
| Snipe-IT, Part-DB, Homebox | GNU AGPL v3 **[V]** | Descartados |
| GLPI | GNU GPL v3 **[V]** | Descartado: es gestión de TI |
| openMAINT | AGPL con condición de logotipo **[R]**, sin leer | Solo idea de relación activo y espacio |
| InvenTree, Ralph | MIT y Apache 2.0 **[V]** | Resuelven inventario de piezas y activos de centros de datos; sin interés directo |
| MaintainX, UpKeep, Limble, Fiix | Propietarios; de 20 a 75 USD por usuario y mes según plan, y Fiix con plan gratuito de 25 preventivos **[R]** | Benchmark; no se integran ni copian |

**Decisión: construir.** Ninguna pieza abierta cabe en las reglas: las permisivas resuelven otro problema y las que resuelven este son copyleft. Además, un sistema ajeno parte de una cuenta única y de órdenes editables, y L3 necesita `tenant_id` en un claim firmado, RLS, libro de solo inserción y cola cifrada sin red desde el primer día. Atlas es un monolito de Java con modelo propio de un solo cliente **[R, informe C]**. La parte propia es lo que ningún producto consultado documenta: bloqueo por cualificación, tarjeta única con bloqueo de foto, conflictos sin red con propuestas pendientes y acta verificable sin fiarse del proveedor. Que no lo documenten no prueba que no lo tengan, porque no se leyeron sus sitios **[NV]**.

## 3. Formularios y ejecución sin red

| Proyecto | Licencia leída | Decisión |
|---|---|---|
| ODK Collect y ODK Central | Apache 2.0 **[V]** | Adaptar el modelo: formulario versionado y envío idempotente. Collect es Android nativo |
| Enketo Express | Apache 2.0 **[V]** | Vigilar; ofrece formularios web con modo sin red según su documentación **[R]** |
| KoboToolbox | AGPL v3 **[V, informe C]** | Descartado |
| SurveyJS survey-core | MIT **[V]**; el editor visual es comercial **[R]** | Evaluar solo si un prototipo ahorra trabajo |

**Decisión: adaptar el modelo y construir el ejecutor.** Una plantilla es una lista ordenada de pasos con tipo (instrucción, medición, foto, dosificación, confirmación, seguridad), condiciones y versión, y cada paso se envía con un identificador que permite reintentos idempotentes. La tarjeta única, con un gesto por pantalla y bloqueo hasta confirmar una foto, no encaja en un motor de formularios que presenta campos y no secuencias bloqueantes **[NV]**.

## 4. Actas en PDF y firma

| Pieza | Licencia y estado leídos | Decisión |
|---|---|---|
| pdfmake | MIT; versión 0.3.15 del 20 de nov. de 2026 **[V]** | Adoptar |
| pdfkit, @react-pdf/renderer, jsPDF | MIT **[V]** | Alternativas; no se evalúa su estado |
| Gotenberg | MIT **[V]**, con componentes de terceros sin revisar **[NV]** | Descartado: añade un servicio |
| iText | AGPL o comercial **[V]** | Descartado |
| pdf-lib | MIT **[V]**; sin publicaciones desde 2021 **[R, informe E]** | Descartado por abandono |
| signature_pad | MIT; versión 5.1.5 del 20 de nov. de 2026 **[V]** | Adoptar para la firma en pantalla |
| @signpdf/signpdf, pyHanko | MIT **[V]**; signpdf 4.0.0 del 19 de oct. de 2026 **[V]** | Vigilar, para un sello electrónico del PDF |
| Documenso, DocuSeal | AGPL v3 **[V, informes C y E]** | Descartados |
| OpenSign | AGPL con un directorio de licencia propia **[V parcial]** | Descartado hasta leerla entera |
| Prestadores cualificados comerciales | De pago; el informe E cita a Signaturit y ValidatedID **[NV]** | Vigilar para el plan Crítico |

**Decisión.** Se adopta pdfmake con una sola definición de documento para el resguardo del dispositivo y el acta del servidor, aunque hay que probar que rinda igual en ambos **[NV]**. No se exigen los mismos bytes en dos generaciones: se registra la huella H del PDF entregado. Si pdfmake no cubre PDF/A, dato **NV**, el prototipo lo dirá. La firma manuscrita con signature_pad es una firma electrónica simple; no se construye ni se integra una plataforma de firma y la cualificada se compra. Si un servicio externo AGPL evita la obligación de abrir el código queda para un abogado.

## 5. QR, fotos y aritmética

| Pieza | Licencia y estado leídos | Decisión |
|---|---|---|
| jsQR | Apache 2.0; última publicación 24 de abr. de 2021 **[V]** | Candidata para leer QR en iPhone; probar |
| html5-qrcode | Apache 2.0; última publicación 15 de abr. de 2023 **[V]** | Alternativa más pesada |
| qrcode (node-qrcode) | MIT; 1.5.4 de ago. de 2024 **[V]** | Adoptar para generar etiquetas |
| browser-image-compression | MIT; última publicación mar. de 2023 **[V]** | Candidata; si no, el lienzo del navegador |
| c2pa-js | MIT **[V]** | Vigilar: la firma de procedencia en captura exige app nativa o SDK **[R]** |
| decimal.js | MIT; 10.6.0 de jul. de 2025 **[V]** | Candidata para la dosificación |
| BarcodeDetector, getUserMedia, SubtleCrypto, Web Speech API | Estándares del navegador, con soporte parcial en el primero **[R]** | Adoptar los tres últimos; no depender del primero |

Las fotos se capturan con la cámara en directo, se dibujan en un lienzo y salen como JPEG comprimido sin metadatos de posición, con su SHA-256 calculado por SubtleCrypto. La dosificación usa aritmética decimal y nunca coma flotante, porque un redondeo mal hecho en una dosis es un fallo de seguridad.

## 6. Piezas heredadas

Cola local (Dexie, Apache 2.0, 4.4.7 de oct. de 2026 **[V]**, o PowerSync según el experimento de tres días), service worker con Serwist, claves WebCrypto no extraíbles, pgmq y pg_cron, sellado con FreeTSA o un proveedor cualificado, pgTAP y el verificador SDM propio. L3 no decide nada nuevo sobre ellas: si cambia el motor de sincronización, cambia la implementación de la cola y no su contrato.

## 7. Qué se estudia de Atlas CMMS

Se leyeron los nombres de clases, campos y estados del modelo de Atlas (AGPL v3). No se copió código, texto ni estructura de tablas.

| Concepto en Atlas **[V, nombres leídos]** | Idea que se toma | Dónde difiere OpskrOn |
|---|---|---|
| Orden con estados abierta, en curso, en espera y completada, solicitud y plan preventivo de origen | Una orden conserva su origen | Nueve estados, no reabribles, estado como proyección de eventos |
| Campo de firma y de quién completó y cuándo | La firma pertenece al cierre | La firma es un evento ligado a una huella, no un campo editable |
| Activo con ubicación, activo padre, código de barras e identificador NFC | Jerarquía y etiqueta física | Mensaje firmado con contador, QR opaco, baja que conserva historial |
| Tareas con valor y notas, y plantilla de tareas | Pasos como datos | Plantilla versionada, paso de seguridad con foto, dosificación y medición con rango |
| Contadores, piezas, equipos y mano de obra | Existen en un CMMS completo | Fuera de L3 en esta fase |

## 8. Lo que hay que construir y pendientes

Construir: el libro de L3 con su máquina de estados; la tarjeta única y el bloqueo de foto; la calculadora de dosificación; el control de cualificaciones con caché; los conflictos sin red; la carga canónica del acta con su verificador; el manifiesto firmado de manuales; y el generador de pruebas de aislamiento para las tablas de L3.

Pendientes: leer el LICENSE completo de OpenSign, Gotenberg y openMAINT; confirmar que pdfmake rinde igual en navegador y servidor y si cubre PDF/A; probar jsQR y html5-qrcode con cámaras de gama baja; consultar a un abogado la obligación AGPL con servicios externos; sustituir los precios **R** por datos leídos en los sitios oficiales; y buscar si existe un formato abierto de acta de mantenimiento aceptado en algún sector **[NV]**.
