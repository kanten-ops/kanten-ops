# Cláusulas conflictivas de OpskrOn con texto alternativo para el abogado

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Cada archivo de esta carpeta toma una cláusula delicada del modelo de OpskrOn, explica para qué sirve, recoge cómo la redactan otros proveedores con la URL leída, propone tres redacciones alternativas (protectora de OpskrOn, equilibrada y favorable al cliente) y cierra con las preguntas que debe contestar el especialista. Ningún texto de esta carpeta es una decisión: son materiales para que el abogado guíe y ayude a construir los contratos. OpskrOn no tiene departamento jurídico, así que el abogado no solo revisa: corrige, descarta y redacta.

## 1. Orden de revisión

El orden sigue lo que bloquea una decisión ya construida y, dentro de eso, lo que más depende de otras cláusulas. Las columnas de preguntas remiten a `docs/abogado/PREGUNTAS_NUEVAS.md` (N67 a N102) y al dossier `docs/PREGUNTAS_PARA_ABOGADOS.md` (D, T, M, PI, S, E, X).

| Orden | Archivo | Qué resuelve | Bloquea | Preguntas ligadas | Especialista |
|---|---|---|---|---|---|
| 1 | `01_encargo_y_reparto_de_papeles.md` | Quién es responsable y quién encargado, subencargados, responsabilidad del encargo y página de encargo que no existe | Apertura del alta pública | N76, N77, N70, N82, N90, D3, D7 | Datos |
| 2 | `02_limitacion_de_responsabilidad_y_garantia.md` | Tope de responsabilidad y qué se garantiza de la evidencia verificable | Términos de servicio | N92, M3, T6 | Mercantil |
| 3 | `03_borrado_criptografico_y_libro_inmutable.md` | Supresión frente a libro de solo inserción | Esquema de datos antes de datos reales | D1, D2, N69, N71, N80 | Datos |
| 4 | `04_datos_agregados_y_mejoras_con_datos_del_piloto.md` | Uso de métricas, agregados y datos de piloto por OpskrOn | Cláusula 14 del encargo, nivel de grupo, primer piloto | N67, N68, N79, N82, D3 | Datos |
| 5 | `05_soporte_de_plataforma_con_acceso_autorizado.md` | Acceso del soporte solo con sesión abierta por la empresa | Cláusula de soporte del encargo | N70, N85, N88 | Datos |
| 6 | `06_geocerca_y_rechazo_automatico.md` | Modo «exigir», alternativa de fichaje y reparto de responsabilidad | Valor por defecto de la geocerca | N73, N86, N88, D6, T4 | Datos y laboral |
| 7 | `07_suspension_baja_y_devolucion_de_datos.md` | Impago, suspensión sin romper el registro de jornada, exportación y borrado | Términos y anexo IV del encargo | N83, N92, M7 | Mercantil y datos |
| 8 | `08_prepago_de_60_meses.md` | Licencia de uso prepagada, precio congelado, devolución y continuidad | Oferta del prepago | N93, M7 | Mercantil |
| 9 | `09_alquiler_de_hardware_custodia_y_kill_switch.md` | Permanencia, daños, valor de rescate y revocación remota | Oferta de alquiler y acta | N94, N100, M5, M6, E1 | Mercantil y producto |
| 10 | `10_precios_y_disponibilidad_de_hardware.md` | Precios publicados con nota de verificación, disponibilidad, garantía de proveedor | Publicación de precios de hardware en `opskron.com` | N96, N100, M15, E1 | Mercantil |
| 11 | `11_periodo_de_gracia_y_acta_de_aceptacion.md` | Aceptación tras la instalación y temporizador de vencimiento | Instalación de la primera sede | N94, M5 | Mercantil |

Lo que cada versión busca. **A, protectora de OpskrOn:** minimiza riesgo propio y es la que probablemente defendería un proveedor sin músculo financiero. **B, equilibrada:** es la que el equipo cree más defendible ante un cliente profesional y ante un juez. **C, favorable al cliente:** muestra hasta dónde se puede ceder para ganar confianza. El equipo no recomienda una versión de forma firme: cada archivo termina con una orientación provisional que el abogado puede descartar.

## 2. Marcas de fuente

**V**: leído por el equipo en la fuente indicada el 19-12-2026. Cuando la fuente es una condición contractual de un tercero, V significa que se leyó su texto o su extracto de lectura de la URL citada; las frases de este paquete son paráfrasis y las citas literales son de menos de quince palabras. Dos documentos (Sesame y Kenjo) se leyeron en texto completo con extracción de PDF. El resto se leyó con una herramienta que resume la página y la sección numérica que se cita viene de esa lectura: el abogado debe contrastar el literal antes de apoyarse en ella.

**R**: fragmento de buscador, fuente secundaria o dato que afirma otro documento del repositorio sin que se haya vuelto a leer.

**NV**: sin verificar. Toda referencia a una norma que este paquete no leyó en texto oficial es una pista para el especialista y lleva NV o R. Se incluyen las pocas que `docs/abogado/PAQUETE_PARA_EL_ABOGADO.md` marca V (artículo 10.1 de la Ley 34/2002, artículos 89 y 90 de la LOPDGDD y artículo 3 del texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios).

**No se copia texto protegido.** Las condiciones de otros proveedores sirven para aprender su estructura, sus plazos y sus importes. Ningún texto alternativo de esta carpeta reproduce cláusulas ajenas; todos están escritos para la naturaleza de OpskrOn.

## 3. Fuentes leídas, con su estado

| Clave | Proveedor y documento | URL | Marca | Observación |
|---|---|---|---|---|
| ZEN | Zendesk, Main Services Agreement | https://www.zendesk.com/company/agreements-and-terms/main-services-agreement/ | V | Lectura con herramienta, secciones 1.4, 3, 4.2, 7, 8, 10 y 12 |
| FAC | Factorial, términos y condiciones (España) | https://factorial.es/terminos-condiciones | V | Se leyeron 100.000 de 106.939 caracteres; faltan los últimos 6.939 |
| SES | Sesame HR, General Terms and Conditions (versión en inglés, ruta de julio de 2026) | https://legal.sesamehr.com/wp-content/uploads/2026/07/EN-General-Terms-and-Conditions_Updated.docx.pdf | V | Texto completo extraído del PDF. No incluye el anexo de encargo, que remite a otro documento |
| KEN | Kenjo, Condiciones Generales de Contratación (España), versión del 29 de abril de 2026 | https://hr.kenjo.io/hubfs/offer/gtc/hp/Kenjo_ES_CGC_current.pdf | V | Texto completo extraído del PDF. Se rige por el derecho alemán según su estructura; se usa como modelo de estructura, no de contenido |
| DEP | Deputy, Subscription Agreement | https://www.deputy.com/terms/subscription-agreement | V | Lectura con herramienta |
| TOG | Toggl Track, Terms of Service | https://toggl.com/legal/terms/ | V | Se leyeron 100.000 de 476.344 caracteres |
| SAM | Samsara, Hardware Terms of Service | https://samsara.com/legal/samsara-hardware-terms-of-service | V | No contiene devoluciones ni tope de responsabilidad; los remite a otros documentos |
| SAMR | Samsara, política de garantía y devoluciones (extracto de buscador) | https://www.samsara.com/hardware-warranty | R | No se abrió el documento |
| KIS | Kisi, Hardware Return and Warranty Policy | https://getkisi.com/legal/hardware-policy | V | Lectura con herramienta |
| STR | Stripe, Data Processing Agreement | https://stripe.com/legal/dpa | V | Lectura con herramienta, secciones 2, 3.1 y 3.2 |
| EDPB | CEPD, Directrices 02/2025 sobre cadenas de bloques | https://www.edpb.europa.eu/documents/guideline/guidelines-022025-on-processing-of-personal-data-through-blockchain_en | V el contenido de los apartados citados; R la fecha de adopción de la versión 2.0 (7 de julio de 2026) | Las directrices hablan de cadenas de bloques y el libro de OpskrOn no lo es: ver cláusula 3 |
| SESG | Sesame HR, dosier de fichaje por WhatsApp con casilla «Bloquear fichajes» | https://assets.sesamehr.com/hubfs/ES%20-%20Sesame%20HR%20-%20%20Owner%20-%20Sesame%20WhatsApp-1.pdf | R | Extracto de buscador |
| JIB | Jibble, restringir localizaciones con geovallas | https://www.jibble.io/es/ayuda/restriccion-de-localizaciones-con-geovallas | R | Extracto de buscador |
| AEPD | AEPD, guía de control de presencia con sistemas biométricos | https://www.aepd.es/guias/guia-control-presencia-biometrico.pdf | R | No leída. Un resultado de buscador sugiere una revisión del criterio de la AEPD en 2026 que no se pudo confirmar |
| MOV | Movistar, condiciones de alquiler de terminales (histórico) | https://www.movistar.es/rpmm/estaticos/residencial/fijo/lineas-individuales/historico/contrato-alquiler-terminales-hasta-030616.pdf | R | Contrato de consumo de telefonía, solo como referencia de estructura |
| UNC | UNCITRAL, notas sobre contratos de computación en la nube, término y terminación | https://uncitral.un.org/en/cloud/term%20and%20termination | R | La página devolvió 403; solo se vio el extracto de buscador |
| DEPP | Deputy, términos del motor de reglas de pago (copia en tosdr.org) | https://edit.tosdr.org/documents/14462 | R | Extracto de buscador |
| FACV | Factorial, anexo de facturas Verifactu | https://factorial.es/anexo-tc-envio-facturas-verifactu | R | Extracto de buscador |
| CSH, CSP | ClockShark y Clockspot, términos | https://www.clockshark.com/terms y https://www.clockspot.com/terms | R | Solo el importe del tope, según extracto |

**Proveedores pedidos que no se pudieron leer.** Clockify: la URL de términos que se probó (`clockify.me/terms-of-service`) devolvió 404 y el buscador no la encontró, así que **NV**. Personio: aparecen sus condiciones generales (https://personio.com/gtc) y su acuerdo de encargo (`hr.personio.de/hubfs/08-2023_Personio DPA_DE_Version 08-2023_final.pdf`), pero la lectura de la primera se agotó por límite de peticiones y la segunda no se abrió; solo se sabe por buscador (R) que el acuerdo trata la devolución y supresión de datos y la responsabilidad en dos apartados propios. Factorial: su acuerdo de tratamiento de datos no apareció en las búsquedas y su contenido es NV. Kenjo, Sesame y Deputy: sus acuerdos de encargo de datos no se leyeron.

## 4. Lo que se aprende de todos, en una tabla

Cuatro proveedores leídos de verdad ponen el tope de responsabilidad en el entorno de doce meses de cuotas, y uno en veinticuatro. Esa cifra será la referencia contra la que el abogado decida si OpskrOn puede ofrecer más o menos.

| Aspecto | Zendesk | Factorial | Sesame | Kenjo | Deputy | Toggl |
|---|---|---|---|---|---|---|
| Tope de responsabilidad | 12 meses pagados, con excepciones (12) | 12 meses; si hay menos, doce veces la última cuota mensual (11.3) | Daños directos hasta lo pagado en 24 meses (13) | Unas doce cuotas mensuales medias por evento (11.5); sin límite en dolo y daños a personas (11.3) | 12 meses; 100 dólares en servicios gratuitos (10.1) | 12 meses o 50 euros si no hay cuota (16.1) |
| Plazo para reclamar | No consta en lo leído | 20 días naturales desde que se conoce el hecho (11.6) | No consta | Aviso del defecto sin retraso (11.6) | Un año (10.3) | No consta en lo leído |
| Servicio «tal cual» | Sí (8.3), con garantía de funcionamiento sustancial (8.2) | Sí (11.1) | Sí (12), con garantía de titularidad | No; excluye la responsabilidad objetiva por defectos iniciales (11.2) | Sí (8.4) | Sí (6.4, 15) |
| Suspensión por impago | A partir de 30 días de retraso (7.5) | 30 días naturales (8.5) | Se reserva suspender, sin plazo (4) | Con aviso sin demora; resolución a las cuatro semanas (8.2) | Con diez días de preaviso (5.4) | Más de seis días de retraso (6.7) |
| Datos tras la baja | Exportación hasta 30 días después (3.4) | Bloqueo 30 días y un año; luego destrucción (10.5) | Copia pedida en el primer mes; cuenta bloqueada un mes y luego borrada (15, 7) | 30 días de transición con ayuda (6.2) | Pedir exportación 30 días antes de la baja (2.3) | Sin ventana fija (21.1) |
| Reembolso del prepago | No reembolsable salvo excepciones (4.2) | Ninguno (15.6) | Ninguno (5, 15) | Reembolso proporcional si cambia el servicio de forma sustancial (3.5) | Solo si termina por incumplimiento (11.4) | No (7.5), con desistimiento de consumidor (20) |
| Acceso del soporte | No hay cláusula específica | No hay cláusula específica en lo leído | Con petición previa del cliente (7) | No consta | Concedido al contratar, incluso remoto (2.1) | No consta |
| Uso de datos agregados | El cliente instruye usarlos para mejorar (3.1) | Estadísticas agregadas tras anonimizar (10.4) | Sin entrenar IA con datos del cliente salvo consentimiento (11) | Confidencialidad, sin uso para fines propios (13.2) | Uso agregado perpetuo e irrevocable (6.2) | No consta en lo leído |

## 5. Cómo pedimos que conteste el abogado

Con la ficha del anexo A del dossier (respuesta, fundamento con norma y artículo, condiciones, riesgo residual, qué cambia en los documentos y fecha de revisión), una por cláusula y por pregunta. Se agradece un «depende» con su porqué antes que una certeza sin fundamento. Si una pregunta es de otro especialista, que lo diga y la remita. Cada cláusula termina con una sección de preguntas y otra con lo que no se pudo comprobar.

## 6. Límites de este paquete

* Las cifras de dinero, plazos y porcentajes de los textos son propuestas del equipo o ejemplos tomados de otros proveedores. Ninguna es una decisión del propietario ni una oferta. Van entre corchetes cuando el equipo no tiene base para fijarlas.
* Ningún texto se ha probado con un cliente real ni en un tribunal. El producto está construido al 68 por ciento y verificado al 38 por ciento según la estimación del equipo (`docs/ESTADO_REAL_19-12-2026.md`); lo que cada cláusula describe del producto es lo que dicen el código y las migraciones, no un despliegue probado.
* La sociedad no está constituida y los datos del titular están vacíos: todos los textos usan «OpskrOn» y «el Proveedor» como marcador.
* Pregunta nueva que surgió de esta carpeta: si OpskrOn ya es «fabricante» de un producto con elementos digitales a efectos del Reglamento de Ciberresiliencia, cuyas obligaciones de notificación se aplican desde el 11 de septiembre de 2026 (V, https://commission.europa.eu/news-and-media/news/safer-and-more-secure-digital-products-2026-09-11_en). Ya está recogida como N101 (P1) en `docs/abogado/PREGUNTAS_NUEVAS.md`. Ver `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`, ficha 3.11.
* El derecho aplicable se da por español. Kenjo y Sesame usan el derecho de su sede; sirven de estructura, no de fundamento.
