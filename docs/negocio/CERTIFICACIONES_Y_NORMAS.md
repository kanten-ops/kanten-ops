# Certificaciones y normas que OpskrOn podría solicitar, y cómo lograrlas

Versión 0.1, 19 de diciembre de 2026. Responde a la pregunta del propietario sobre qué ISO o certificaciones podría ostentar OpskrOn y cómo las lograría. **Es un análisis del equipo para decisión del propietario; no es asesoramiento legal ni una oferta de certificación.** Ninguna de estas certificaciones se ha solicitado ni se tiene. Los plazos y costes son orientativos y la mayoría son NV: vienen de blogs de empresas que venden la certificación o su consultoría, no de presupuestos de un certificador. El propietario decide cuáles se piden y cuándo se gasta.

**Marcas.** V: leído en la fuente indicada el 19-12-2026 (código, documento del repositorio o página pública). R: extracto de buscador, fuente secundaria o dato que afirma otro documento. NV: sin verificar, o estimación del equipo.

**Actualización del 19-12-2026 (tarde).** El sistema de gestión de seguridad de la información que la sección 2 daba por inexistente se ha redactado como borrador en `docs/seguridad/iso27001/` (alcance, políticas, activos y riesgos, declaración de aplicabilidad de los 93 controles, procedimientos y registros, plan de implantación y paquete de confianza para clientes). Sigue sin aprobarse ni operarse, y esta nota no cambia ninguna afirmación del documento: no hay certificaciones. Las fichas y la hoja de ruta de abajo son el análisis previo.

**Regla que ya rige.** Hasta tener una certificación no se afirma, ni se sugiere, en ningún texto público (`docs/PLAN_SITIO_WEB.md`, línea 60: prohibido «certificado», «homologado» e «ISO 27001») [R, documento del repositorio]. El repositorio ya decía que ISO 27001, ENS y SOC 2 se describen y se planifican, y que se piden solo cuando un cliente concreto las exija (`docs/negocio/ORGANIGRAMA_DE_RECURSOS.md`, línea 153) [R]. Este documento no cambia esa regla.

## 1. Lectura rápida

| Orden | Norma o certificación | Para qué sirve a OpskrOn | Esfuerzo | Plazo orientativo | Coste orientativo | Cuándo |
|---|---|---|---|---|---|---|
| 0 | Higiene demostrable y CSA STAR nivel 1 (autoevaluación) | Responder cuestionarios de seguridad con evidencia | Bajo | Semanas a 3 meses (NV) | Sobre todo tiempo; el coste del nivel 1 no consta (NV) | Ahora |
| 1 | Prueba de intrusión externa | Evidencia independiente antes de vender | Bajo a medio | Semanas (NV) | De miles de euros (NV, `docs/descubrimiento/D_seguridad_calidad_devops.md`) | Antes del primer cliente de pago |
| 2 | ISO/IEC 27001 | Reconocimiento general en pymes medianas y grandes y requisito de muchos pliegos | Alto para un fundador solo | 6 a 12 meses (NV) | De 10.000 a 20.000 euros el primer año en una pequeña empresa (R) | Cuando haya clientes que lo pidan y sociedad |
| 2 | ENS, categoría media | Vender a administraciones públicas y a quien les presta servicios | Alto | NV | NV | Si aparecen contratos públicos |
| 3 | CSA STAR nivel 2 | Prueba de seguridad de servicio en la nube, sobre ISO 27001 o SOC 2 | Medio sobre lo anterior | NV | NV | Tras la ISO 27001 |
| 3 | SOC 2 tipo I y tipo II | Clientes norteamericanos y multinacionales | Alto | Tipo I de 3 a 6 meses y tipo II de 6 a 15 (R) | Tipo I de 7.500 a 60.000 dólares y tipo II de 12.000 a 100.000 (R) | Solo con clientes que lo exijan |
| 3 | ISO/IEC 27701 | Gestión de privacidad como encargado y responsable | Medio | NV | NV | Tras la ISO 27001 |
| 4 | ISO 22301, ISO 9001, ISO/IEC 42001, 27017 y 27018 | Casos concretos de cliente | Medio a alto | Ver cada ficha | Ver cada ficha | Solo por petición |
| H | Marcado CE, directiva de equipos radioeléctricos, Reglamento de Ciberresiliencia, EN 303 645 | Solo si OpskrOn vende un aparato con su marca | Alto | NV | NV | Solo si el propietario decide hardware propio |
| L | Registro de jornada y seguridad privada | No hay certificación de software; hay requisitos | Depende | Depende | Depende | Seguimiento |

## 2. Qué cubre ya el repositorio y qué falta

Cada ficha indica qué parte cubre el repositorio. Aquí va el balance general para que no se lea cada vez.

**Lo que existe y está probado en entorno local con datos sintéticos [V en `docs/APRENDIZAJES.md`, `CLAUDE.md` y `docs/ESTADO_REAL_19-12-2026.md`; NV con un servicio alojado]:**

* Aislamiento entre empresas con seguridad a nivel de fila en cada tabla y una prueba de aislamiento entre dos empresas por migración.
* Libro de eventos de solo inserción con encadenamiento SHA-256 calculado en el servidor y un verificador independiente.
* Documentos cifrados en almacenamiento privado con su huella SHA-256.
* Claves por dispositivo, rechazo de dispositivos no registrados o revocados y borrado remoto de los datos de la aplicación.
* Segundo factor para las operaciones sensibles y un registro inmutable de los cambios de administración.
* Acceso de soporte solo con sesión abierta por la empresa y registrada.
* 723 pruebas de aplicación (722 pasan, 1 omitida), 6.548 comprobaciones de base de datos y 109 del sitio; pruebas con mutantes; revisión de licencias; compilación limpia antes de publicar.
* Registro de decisiones con marcas V, R y NV, y plantillas RGPD (registro de actividades, información, encargo, evaluación de impacto, brechas, conservación y derechos).

**Lo que falta, por orden de importancia para cualquier certificación [V en `ESTADO_REAL_19-12-2026.md`, salvo lo marcado]:**

1. Una persona o entidad jurídica que sea la organización certificada: la sociedad no existe.
2. Un sistema de gestión documentado: política de seguridad, inventario de activos, registro de riesgos, declaración de aplicabilidad, gestión de proveedores, formación, revisión por la dirección y auditoría interna (NV: no se han buscado en el repositorio documentos con esos nombres).
3. Operación comprobada: copias de seguridad con restauración probada, monitorización (el SDK de Sentry no está instalado), correo transaccional y avisos, y un procedimiento de continuidad.
4. Gestión de secretos y vulnerabilidades: rotación pendiente de las claves de servicio, la secreta y la clave JWT del proyecto de ensayo, y los avisos del asesor de Supabase (`docs/APRENDIZAJES.md`, sección 2).
5. Revisión independiente (hoy a cero), prueba de intrusión externa y verificación en teléfonos y servicio alojado.
6. Un segundo custodio de claves y un plan para la ausencia del fundador único.

## 3. Fichas

### 3.1 ISO/IEC 27001, sistema de gestión de seguridad de la información

* **Qué demuestra al cliente.** Que existe un sistema de gestión de la seguridad con riesgos evaluados, controles elegidos y revisados y una auditoría independiente. Es la certificación que más piden las cuentas medianas y los pliegos; Sesame, Factorial y TimeTac la anuncian [R: G2 para Sesame, https://www.g2.com/products/sesame-hr/discuss; tabla comparativa de Factorial, https://factorial.es/factorial-vs-sesamehr; `docs/estudios_sector/fuentes_panorama/R1_europa.md` para TimeTac].
* **Esfuerzo.** Alto para un fundador único (NV): redactar el sistema, evaluar riesgos, aplicar controles, hacer una auditoría interna, una revisión por la dirección y atender dos fases de auditoría.
* **Plazo.** NV. Las fuentes leídas no dan una cifra fiable; el equipo supone de 6 a 12 meses para una empresa pequeña con el producto ya construido, y debe contrastarlo con un presupuesto.
* **Coste.** Un blog de Factorial y otras guías citan de 10.000 a 20.000 euros en total el primer año para una empresa pequeña, con una auditoría inicial de entre 5.000 y 15.000 euros según otra fuente [R: https://factorial.es/blog/cuanto-cuesta-certificarse-iso-27001/; https://pcg.io/insights/iso-27001-certification-costs; https://heydata.eu/en/magazine/iso-27001-costs-2026-certification-sme]. Fuentes comerciales, NV como presupuesto.
* **Qué cubre el repositorio.** Muchos de los controles tecnológicos del anexo A: control de acceso, cifrado, registro y no repudio del libro, aislamiento, desarrollo seguro y pruebas, gestión de claves y borrado remoto.
* **Qué falta.** Ver el apartado 2: sistema documentado, gestión de riesgos y de proveedores, continuidad, formación, auditoría interna y una organización constituida.
* **Quién certifica y acredita.** Certifica una entidad de certificación y acredita ENAC. En España operan AENOR, BSI, Bureau Veritas, SGS, TÜV, Applus y DNV [R: https://www.aenor.com/en/certificacion/empresas/tecnologias-de-la-informacion/seguridad-informacion; una búsqueda de resumen]. Hay que comprobar en el directorio de ENAC que la entidad está acreditada para ese esquema antes de contratar (NV). Un blog español observa que las empresas de software suelen certificar solo el servicio que ofrecen y no toda la organización, lo que reduce el alcance y el coste [R, mismo resultado de búsqueda].
* **Cómo se logra.** (1) Constituir la sociedad. (2) Fijar el alcance: el servicio alojado de OpskrOn y sus apps. (3) Hacer un análisis de brechas con un consultor o con la entidad. (4) Cerrar las brechas del apartado 2. (5) Auditoría interna y revisión por la dirección. (6) Auditoría de certificación en dos fases. (7) Auditorías de seguimiento anuales y renovación a los tres años (NV, funcionamiento general de los esquemas ISO).
* **Marca de fuentes.** Coste R; plazo NV; la versión de la norma (2022, publicada en España como UNE-EN ISO/IEC 27001:2023) es R (`docs/estudios_sector/fuentes_panorama/E_ecosistema_canales_integraciones.md`, fila O05).

### 3.2 ISO/IEC 27701, gestión de la información de privacidad

* **Qué demuestra.** Que la empresa gestiona los datos personales con un sistema auditado, como responsable o como encargada. Útil para OpskrOn porque es encargada de los datos de las personas trabajadoras de sus clientes.
* **Novedad.** Se republicó el 14 de octubre de 2025 y, según BSI y DNV, ya no depende de implantar la ISO/IEC 27001; las reglas de transición de los certificados existentes no están cerradas [R: https://www.dnv.com/news/2025/iso-iec-27701-standard-update-release/; https://www.bsigroup.com/en-GB/products-and-services/standards-services/iso-iec-27701-key-changes-and-guidance/]. Una página de DNV de Canadá la sigue presentando como extensión de la 27001: hay que confirmar con la norma.
* **Esfuerzo y plazo.** Medio sobre la 27001 (NV); plazo y coste NV.
* **Qué cubre el repositorio.** Las siete plantillas RGPD, el diseño de derechos dentro de la app, la política de conservación, el procedimiento de brechas, el registro de decisiones sobre datos y las medidas del anexo II del encargo.
* **Qué falta.** Registro de actividades de OpskrOn como encargada y como responsable propia, evaluaciones de impacto reales, contratos de subencargados firmados, procedimiento operativo de derechos y las respuestas del abogado (D1, D2, N67 a N85).
* **Quién certifica.** Las mismas entidades de certificación; el esquema de acreditación de ENAC para 27701 debe confirmarse (NV).
* **Cómo se logra.** Después de las respuestas del abogado de la ola 1 y de la ISO 27001, o junto con ella.

### 3.3 ISO 9001, gestión de la calidad

* **Qué demuestra.** Procesos de calidad documentados y mejorados. Rara vez es un requisito de compra de un SaaS, salvo en licitaciones.
* **Esfuerzo, plazo, coste.** Medio. Una guía británica cita de 3.000 a 8.000 libras el primer año de una pequeña empresa con consultoría, y otra, de 10.000 a 15.000 dólares como mínimo [R: https://www.dataguard.com/iso-9001/certification/cost/]. NV como presupuesto en España.
* **Qué cubre el repositorio.** Un proceso de trabajo muy documentado: descubrimiento antes de construir, registro de decisiones, informes de subetapa con lo garantizado y lo no comprobado, pruebas con mutantes. Es más que muchas pymes.
* **Qué falta.** Manual y política de calidad, indicadores, gestión de reclamaciones de clientes, auditoría interna.
* **Quién acredita.** ENAC acredita a AENOR para la ISO 9001 en todos los sectores [R: https://www.en.aenor.com/certificacion/calidad/iso-9001].
* **Cuándo.** Fase 4, solo si un pliego la exige.

### 3.4 ISO 22301, continuidad de negocio

* **Qué demuestra.** Que existe un plan probado para seguir sirviendo ante una interrupción. Interesa a los grandes operadores de facility services que piden continuidad.
* **Coste y plazo.** Una guía comercial cita de 10.000 a 30.000 dólares de auditoría en pymes y de 30.000 a 75.000 dólares en tres años, con 3 a 6 meses de preparación y de 2 a 3 de auditoría [R: https://www.vanta.com/resources/iso-22301-certification-cost; https://www.cyberarrow.io/blog/iso-22301-certification/]. AENOR indica haber emitido más de veinte certificados; no se confirmó la acreditación de ENAC para este esquema (R, NV) [https://www.aenor.com/en/certificacion/empresas/tecnologias-de-la-informacion/continuidad-negocio].
* **Qué cubre el repositorio.** Casi nada propio: el servicio alojado depende de los planes de continuidad de Supabase y Vercel (R). La cola cifrada sin red es una capacidad de resiliencia del cliente, no un plan de continuidad del proveedor.
* **Qué falta.** Análisis de impacto, plan de recuperación, copias con restauración probada, pruebas periódicas y un segundo operador.
* **Cuándo.** Fase 4. La verdadera prioridad previa es comprobar las copias y tener un segundo custodio de claves.

### 3.5 ISO/IEC 42001, gestión de la inteligencia artificial

* **Qué demuestra.** Que la organización gobierna sus sistemas de IA con riesgos, responsabilidades y controles. Es voluntaria; los proveedores de SaaS están dentro de su ámbito y no requiere haber certificado antes la ISO 27001 [R: fuentes de BSI y de un blog de cumplimiento, https://www.bsigroup.com/en-GB/products-and-services/standards/iso-42001-ai-management-system/; https://sprinto.com/hub/iso-42001-accreditation-bodies/].
* **Quién acredita.** Las entidades acreditadas por organismos reconocidos por el IAF, como ANAB o UKAS; BSI anunció su acreditación de ANAB en marzo de 2026 y su certificado número 50 en noviembre de 2026 [R: https://www.bsigroup.com/en-PH/insights-and-media/media-centre/press-releases/2026/march/bsi-secures-anab-accreditation-to-certify-isoiec-42001/]. La vía en España con ENAC no se pudo confirmar (NV).
* **Qué cubre el repositorio.** La política de «IA que no evalúa personas», la nota de diseño de la capa de IA con peldaños de riesgo y el registro de decisiones (`docs/NOTA_DISENO_CAPA_IA.md`) [V].
* **Qué falta.** Inventario de sistemas de IA, evaluación de impacto de cada uno, clasificación bajo el Reglamento de IA con el abogado (N82), un sistema de gestión.
* **Cuándo.** Solo si el módulo de asistente crece y un cliente lo exige. No sustituye la clasificación jurídica del Reglamento de IA.

### 3.6 SOC 2, tipo I y tipo II

* **Qué demuestra.** Un informe de un auditor de contabilidad (CPA) que atestigua que los controles de seguridad están diseñados (tipo I) o funcionan durante un periodo (tipo II). Es una **atestación**, no una certificación; la CSA STAR de nivel 2 la reconoce como base [V: https://cloudsecurityalliance.org/star]. Stripe ofrece sus informes SOC 1 y SOC 2 a petición [V: https://stripe.com/legal/dpa].
* **Esfuerzo, plazo y coste.** Tipo I de 3 a 6 meses y tipo II de 6 a 15, con un periodo de observación de 3 a 12 meses; tipo I de 7.500 a 60.000 dólares y tipo II de 12.000 a 100.000, o de 15.000 a 75.000 según otra fuente [R: https://drata.com/grc-central/soc-2/type-1-vs-type-2; https://soc2auditors.org/insights/soc-2-type-1-vs-type-2/]. Fuentes de empresas que venden automatización de cumplimiento: NV como presupuesto.
* **Qué cubre el repositorio.** Los controles técnicos de seguridad y disponibilidad que se probaron en local.
* **Qué falta.** Lo del apartado 2 y, para el tipo II, un periodo de operación con evidencia continua.
* **Quién lo emite.** Una firma de contabilidad autorizada del AICPA, no ENAC (NV, conocimiento general).
* **Cuándo.** Solo con clientes de Estados Unidos o multinacionales; para el mercado español la ISO 27001 y el ENS tienen más peso (NV).

### 3.7 ENS, Esquema Nacional de Seguridad

* **Qué demuestra.** Que un sistema cumple las medidas del Esquema para vender a administraciones públicas, y a operadores privados que les prestan servicios, según la categoría del sistema [V: https://www.enac.es/documents/7020/15713/np-esquema-ens/e518dc60-5b66-4d54-81cb-a6f343c803e7, nota de ENAC que se refiere a la regulación vigente en 2017].
* **Categorías.** Básica: basta una autoevaluación y una declaración de conformidad. Media y alta: auditoría formal por una entidad de certificación acreditada [V en esa nota; R que siga igual con el Real Decreto 311/2022, que no se leyó].
* **Quién certifica y acredita.** Solo entidades acreditadas por ENAC según UNE-EN ISO/IEC 17065 (V, misma nota; ENAC publica sus criterios en el documento RDE-24, R). AENOR fue la primera acreditada en 2017; Audertis (2018) y Kiwa-IVAC (para el Real Decreto 311/2022) también [R: https://www.kiwa.com/es-ec/es/noticias/2022/certificacionesquemanacionalseguridad/]. BSI publicó en diciembre de 2025 un proceso de certificación del ENS (R). La autoridad del Esquema es el Centro Criptológico Nacional, con las guías CCN-STIC (R).
* **Esfuerzo, plazo, coste.** Alto y NV. Una fuente comercial dice que el ENS comparte una parte importante de requisitos con la ISO 27001 y el RGPD (R, un artículo del blog de Factorial recogido por el buscador, sin abrirlo; Factorial es competidor), lo que sugiere hacerlo después de la ISO 27001 y no antes.
* **Qué cubre el repositorio.** Aislamiento, cifrado, registro, control de acceso, gestión de dispositivos.
* **Qué falta.** Categorización del sistema, política de seguridad conforme al Esquema, declaración de aplicabilidad, auditoría.
* **Cuándo.** Solo si hay contratos públicos concretos.

### 3.8 CSA STAR

* **Qué demuestra.** Nivel 1: una autoevaluación con el cuestionario CAIQ, registrada públicamente. Nivel 2: auditoría de tercero que combina el CAIQ con una certificación ISO/IEC 27001 o una atestación SOC 2 [V: https://cloudsecurityalliance.org/star]. La página no da precios.
* **Uso para OpskrOn.** El nivel 1 es el único peldaño de seguridad de nube que cuesta casi solo tiempo, y sirve para responder a los cuestionarios de clientes con un documento estándar. El nivel 2 requiere la ISO 27001 o el SOC 2.
* **Qué cubre el repositorio.** Las respuestas del CAIQ se pueden rellenar con lo que existe y con una nota honesta de lo que falta.
* **Quién lo hace.** La Cloud Security Alliance; para el nivel 2, un auditor de su directorio.

### 3.9 ISO/IEC 27017 y 27018

* **Qué son.** Guías de controles de seguridad para servicios en la nube (27017) y de protección de datos personales en nubes públicas actuando como encargado (27018). Suelen añadirse al alcance de una certificación de ISO 27001 (NV: no se leyeron las normas ni la práctica de los certificadores).
* **Encaje.** OpskrOn es a la vez servicio en la nube y encargada de datos personales de trabajadores, de modo que las dos tienen sentido como ampliación posterior.
* **Cuándo.** Con o después de la 27001, si un cliente las pide. Preguntar al certificador qué esquema y qué acreditación aplica (NV).

### 3.10 EN 303 645 y ETSI TS 103 701

* **Qué son.** Requisitos básicos de ciberseguridad para dispositivos de consumo conectados y la especificación de ensayo asociada; los laboratorios (DEKRA, TÜV SÜD, Bureau Veritas, Intertek) evalúan contra la TS 103 701, y el BSI alemán publica una guía complementaria [R: https://www.etsi.org/deliver/etsi_ts/103700_103799/103701/01.01.01_60/ts_103701v010101p.pdf; https://www.tuvsud.com/en-gb/services/product-certification/ps-cert/certification-mark-for-consumer-iot-products-etsi-en-303-645].
* **Aplicabilidad.** Es una norma de dispositivos **de consumo**. Un terminal profesional de fichaje puede quedar fuera de su ámbito (NV). Es un posible marco de referencia voluntario si OpskrOn llega a fabricar su propio terminal.
* **Para equipos de terceros.** OpskrOn no necesita esta certificación para revender tabletas o PDA de otros; debe pedir al fabricante su documentación de conformidad (cláusula 10 de `docs/abogado/clausulas/`).

### 3.11 Marcado CE, equipos radioeléctricos (RED) y Reglamento de Ciberresiliencia (CRA)

* **Marcado CE y RED.** El marcado CE y la directiva de equipos radioeléctricos exigen desde el 1 de agosto de 2025 requisitos de ciberseguridad (artículos 3.3.d, e y f) a ciertas categorías de equipos radioeléctricos conectados, con las normas armonizadas EN 18031 [R: guía del Gobierno de España, https://digital.gob.es/content/dam/portal-mtdfp/avance-digital/telecomunicacion-e-infraestructuras-digitales/areas_interes/equipos-telecomunicacion/documents/Guia-aplicacion-EN-18031.pdf; no se comprobaron las categorías exactas de la regulación delegada]. Según el documento de catálogo, la reventa solo se hace con marcado CE y declaración de conformidad (`docs/negocio/CATALOGO_DE_PRODUCTOS.md`) [R]. Una etiqueta NFC pasiva puede no ser un equipo radioeléctrico a estos efectos (NV).
* **Reglamento de Ciberresiliencia.** Las obligaciones de notificación de vulnerabilidades explotadas e incidentes graves se aplican desde el **11 de septiembre de 2026**, y las obligaciones principales desde el **11 de diciembre de 2027** [V: https://commission.europa.eu/news-and-media/news/safer-and-more-secure-digital-products-2026-09-11_en]. Las notificaciones son de alerta temprana a las 24 horas, notificación a las 72 y un informe final a los 14 días o al mes, a través de una plataforma única que opera la ENISA (V, misma página). Se aplican a «productos con elementos digitales», desde dispositivos hasta software y aplicaciones, incluidos los que ya estaban en el mercado (V, misma página).
* **Pregunta nueva para el abogado.** ¿Es OpskrOn **fabricante** de un producto con elementos digitales por su app nativa distribuida en tiendas, y desde cuándo? La página de la Comisión no trata si el servicio alojado queda fuera, ni qué pasa con importadores y distribuidores (los resultados de buscador no coinciden: unos dicen que no hay obligaciones propias hasta diciembre de 2027). Hoy ya está en vigor la obligación de notificar. Esta pregunta se añadió el 19-12-2026 como N101 (P1) en `docs/abogado/PREGUNTAS_NUEVAS.md`.
* **Terminal con marca propia.** Si el propietario decide hardware propio (H2, H3; el grado G5 con atestación «asume obligaciones de fabricante» según el catálogo, V), OpskrOn debería afrontar CE, RED y CRA como fabricante, con una evaluación de ciberresiliencia antes de diciembre de 2027 (`docs/PLAN_NEGOCIO_Y_PRODUCTO.md`, línea 194, R).
* **Residuos.** RD 110/2015 (R) para la venta y el alquiler de equipos eléctricos y electrónicos, pregunta E1 del dossier.
* **Cuándo.** CRA: ya, como verificación jurídica. El resto, solo si hay hardware propio.

### 3.12 Software de registro de jornada

* **Certificación.** No se encontró ningún esquema oficial de certificación del software de registro de jornada en España. Lo que existe son **requisitos**: hoy, el artículo 34.9 del Estatuto de los Trabajadores (registro diario, cuatro años) [V según `docs/abogado/PAQUETE_PARA_EL_ABOGADO.md`], y un real decreto de registro digital cuyo estado cambia según la fuente: unas dicen que el Consejo de Ministros lo aprobó el 30 de septiembre de 2025 y otras que sigue sin publicarse en el BOE a fecha de julio y diciembre de 2026 [R: https://www.hsfkramer.com/es/notes/madrid/2025-posts/ebulletin-digitalizacion-del-registro-de-jornada-novedades-y-obligaciones-octubre-2025; https://www.skello.io/es/blog/ley-registro-horario-digital-espana-guia-empresas; https://www.wolterskluwer.com/es-es/expert-insights/puntos-clave-del-registro-horario]. Hay que comprobarlo en el BOE.
* **Qué pedirá probablemente.** Registro digital sin papel, trazabilidad de autoría y autorización de cada cambio, conservación de cuatro años y acceso para la Inspección [R, mismas fuentes]. Es justamente el diseño del libro y de las correcciones por adición de OpskrOn (V en el repositorio).
* **No confundir.** El Real Decreto 723/2026, al que remiten el dossier y las capacidades (art. 3.2.k), trata la información sobre sistemas automatizados que deciden; no es el real decreto de registro digital (V en `docs/PREGUNTAS_PARA_ABOGADOS.md`, línea 27 y T4).
* **Otros países.** NV. Depende de los países objetivo que fije el propietario; el repositorio descarta Japón, China, India y Corea del Sur por ahora (`docs/estudios_sector/panorama_competitivo_mundial.md`, línea 287, R) y tiene estudios regionales de Europa, América Latina y Estados Unidos (`docs/descubrimiento/O_region_*.md`) que no se leyeron para esta ficha.
* **Acción.** Seguir el BOE y mapear los requisitos cuando se publique. Mientras tanto, no decir «cumple» (regla vigente).

### 3.13 Seguridad privada, si se vende rondas

* **Qué dice la ley.** La vigilancia y protección de bienes y establecimientos es actividad de seguridad privada (artículo 5.1.a de la Ley 5/2014); los servicios de las letras a a g solo pueden prestarse por empresas de seguridad privada (5.2); las empresas y entidades no pueden usar a sus empleados para esas funciones (7.1); y prestar servicios de seguridad privada sin autorización es infracción muy grave (57.1.a) [V, leído el 21-11-2026 en la API de datos abiertos del BOE: `docs/paquetes_lineas/L2_rondas_puntos_control/06_legal_y_datos.md`].
* **Qué implica para OpskrOn.** OpskrOn vende una herramienta de registro de rondas, no atiende alertas ni avisa a fuerzas de seguridad, y usa vocabulario neutro (V en el mismo documento). Mientras siga así, no es una empresa de seguridad privada y no necesita su autorización (conclusión pendiente de la ola 4 con el abogado; preguntas S1 a S4).
* **Certificaciones del sector.** Una central receptora de alarmas con la norma EN 50518 es un ejemplo de certificación del sector (SoloProtect, R en el repositorio); solo sería relevante si OpskrOn prestara ese servicio, y hoy no lo hace.
* **Qué pedirán los clientes.** Los clientes que son empresas de seguridad privada pedirán a OpskrOn ISO 27001 o ENS, como cualquier gran operador (R, `docs/estudios_sector/fuentes_panorama/E_ecosistema_canales_integraciones.md`, línea 241).

## 4. Hoja de ruta por fases, de lo que cuesta poco a lo que cuesta más

La hoja depende de que el propietario apruebe cada gasto. Las fases no son fechas: son umbrales. Las cifras de tiempo y de dinero son NV.

### Fase 0. Higiene demostrable (coste casi nulo, trabajo interno, de semanas a tres meses)

1. Política de seguridad de la información de dos a cuatro páginas, inventario de activos, registro de riesgos y registro de proveedores y subencargados, todos reutilizables después para la ISO 27001.
2. Rotar las claves pendientes y cerrar los avisos del asesor de Supabase antes de cualquier dato real (V en `docs/APRENDIZAJES.md`).
3. Comprobar una restauración de copia de seguridad y documentar el resultado; instalar monitorización de errores.
4. Rellenar el CAIQ de CSA STAR nivel 1 con una nota sincera de lo que falta, y un cuestionario de seguridad estándar prerrellenado.
5. Publicar una política de divulgación de vulnerabilidades y una página de confianza que diga solo lo que es verdad y está probado, con las marcas de cada afirmación.
6. Documentar el procedimiento de brechas (plantilla 05), el registro de actividades y la evaluación de impacto de las funciones de fichaje con datos de ejemplo.
7. Verificar con el abogado si OpskrOn ya es fabricante a efectos del Reglamento de Ciberresiliencia (pregunta nueva).
8. Segundo custodio de las claves maestras y plan de continuidad, ver `docs/negocio/VENTAJAS_Y_DESVENTAJAS_DEL_MODELO.md`, punto 2.

### Fase 1. Evidencia independiente (coste de miles de euros, de uno a tres meses)

1. Prueba de intrusión externa, que `docs/descubrimiento/D_seguridad_calidad_devops.md` ya llama necesaria antes de vender el nivel Crítico (R; el coste «de miles de euros» es NV).
2. Revisión independiente de la arquitectura y del código crítico, que hoy está a cero.
3. Constitución de la sociedad y seguro de responsabilidad civil profesional y de ciberriesgo.
4. Análisis de brechas contra la ISO 27001 con un consultor o con la entidad de certificación.

### Fase 2. Certificación base (cuando haya clientes que la pidan)

1. ISO/IEC 27001 con alcance el servicio alojado y sus apps, con una entidad acreditada por ENAC.
2. ENS categoría media, solo si aparecen contratos públicos, aprovechando lo hecho para la ISO 27001.
3. CSA STAR nivel 2, apoyado en la ISO 27001.

### Fase 3. Ampliaciones por cliente

1. ISO/IEC 27701 y, si el certificador lo recomienda, 27017 y 27018.
2. SOC 2 tipo I y después tipo II, solo para clientes de Estados Unidos o multinacionales.

### Fase 4. Casos concretos

ISO 22301, ISO 9001 e ISO/IEC 42001 cuando un pliego o un cliente grande las exija. CE, RED, CRA y EN 303 645 solo si el propietario decide un terminal con marca propia.

## 5. Lo que no se pudo comprobar

* Ningún plazo ni coste se contrastó con un presupuesto de entidad de certificación; vienen de blogs de empresas que venden consultoría o automatización de cumplimiento, y el de la ISO 27001 en España viene de un blog de un competidor (Factorial).
* No se verificó en el directorio de ENAC qué entidades están acreditadas hoy para cada esquema (27001, 27701, 22301, ENS).
* No se leyeron las normas ISO ni el Real Decreto 311/2022; las descripciones de cada norma son de fuentes secundarias o conocimiento general (NV).
* La nota de ENAC sobre las categorías del ENS corresponde a la regulación de 2017; hay que confirmarlo con el Real Decreto 311/2022.
* El estado del real decreto de registro digital de jornada es contradictorio entre fuentes (R). Hay que consultar el BOE.
* No se confirmó si la app nativa o el servicio alojado de OpskrOn son productos con elementos digitales a efectos del Reglamento de Ciberresiliencia.
* Se tomaron las certificaciones de competidores (Sesame, Factorial, TimeTac) de comparativas y de listados de terceros, no de sus certificados.

## 6. Proyección local e internacional (19-12-2026)

Pregunta del propietario: qué certificados se pueden y se necesita conseguir para proyectar el producto en lo local y en lo internacional. No es para ahora. Todo lo marcado NV son datos de conocimiento general que no se leyeron en fuente y que el abogado y el certificador deben confirmar por país.

| Ámbito | Certificado o norma | Se necesita | Cuándo | Marca |
|---|---|---|---|---|
| Cualquier país | ISO/IEC 27001 (con 27701 de privacidad) | Es el certificado que más piden las cuentas medianas y grandes en todos los mercados. Con él se contestan casi todos los cuestionarios | Fase 2, cuando haya clientes que lo pidan | R (este documento, ficha 3.1) |
| España | ENS categoría media | Solo para vender a administraciones públicas y a quien les presta servicios | Si aparecen contratos públicos | R |
| España | Cumplimiento RGPD y LOPDGDD demostrable (registro de actividades, contrato de encargo, evaluaciones de impacto, procedimiento de brechas) | Se necesita para todas las ventas. No es un certificado: se demuestra con documentos | Ya está redactado en `docs/plantillas_rgpd/` | V |
| Unión Europea | Reglamento de Ciberresiliencia, solo si se vende hardware con marca propia; notificación de vulnerabilidades desde el 11-09-2026 | Pregunta N101 para el abogado | Antes de abrir | V (páginas de la Comisión) |
| Unión Europea | Esquema europeo de certificación de nube (EUCS) | Todavía en definición. No actuar | Seguimiento | NV |
| Norteamérica | SOC 2 tipo I y II | Lo piden clientes de Estados Unidos y multinacionales en lugar de la ISO 27001 | Solo con clientes que lo exijan | R |
| Reino Unido | Cyber Essentials | Esquema barato que piden proveedores de clientes británicos | Si se vende allí | NV |
| Colombia | Cumplimiento de la Ley 1581 de 2012 de protección de datos y registro de bases de datos ante la Superintendencia de Industria y Comercio, cuando aplique | Se necesita antes de operar allí con datos de personas | Antes del primer cliente colombiano, con abogado local | NV |
| Colombia | ISO/IEC 27001 con un organismo acreditado por ONAC, o por ENAC si el certificador es europeo y el alcance es el servicio alojado | El certificado ISO 27001 se reconoce internacionalmente; para pliegos locales puede exigirse un certificador acreditado en el país | Cuando un cliente lo pida | NV |
| México, Chile, Brasil y otros | Leyes locales de datos (LFPDPPP, Ley 19.628 y su reforma, LGPD) y acreditadores propios (ema, INN, Inmetro) | Se necesita conocer la ley de cada país antes de vender. La ISO 27001 sirve como base común | Por país, con abogado local | NV |
| Hardware con marca propia | Marcado CE, directiva RED, EN 303 645 | Solo si OpskrOn vende un terminal propio. Con equipos de terceros no | Solo si el propietario decide hardware propio | R |
| Seguridad privada | Habilitación y normativa sectorial si se vende rondas como servicio de vigilancia | No es certificación de software. Seguimiento | Antes de vender rondas a empresas de seguridad privada | R |

**Orden recomendado para proyectar.** Primero lo que casi no cuesta y se reutiliza para todo (fase 0 y 1 de la hoja de ruta). Después la ISO/IEC 27001 como certificado único que abre casi todos los mercados, con 27701 cuando los clientes pidan privacidad. SOC 2 y las normas locales solo cuando un cliente de ese mercado las pida. Nada de esto bloquea la construcción.

## 7. Qué ISO son visibles para este producto (19-12-2026)

Pregunta del propietario: qué ISO son viables para OpskrOn, si es posible la ISO 9001 y la ISO de seguridad industrial. Estos datos son de conocimiento general y no se leyeron en el texto de las normas, que no es de acceso libre (NV). El certificador confirma alcance y requisitos.

| Norma | Qué es | Aplica a OpskrOn | Veredicto | Cuándo |
|---|---|---|---|---|
| ISO/IEC 27001 | Seguridad de la información | Sí, al servicio alojado y a las apps | La principal. Es posible y es la de más valor | Fase 2 |
| ISO/IEC 27701 | Privacidad, extensión de la 27001 | Sí, como encargada del tratamiento | Posible tras la 27001 | Fase 3 |
| ISO 9001 (la familia 9000 incluye la 9000 de vocabulario y la 9004 de mejora; solo la 9001 se certifica) | Gestión de la calidad de procesos | Sí: diseño y desarrollo, soporte, instalación y atención al cliente | Posible y asumible para una empresa pequeña; da orden de procesos y la piden algunos pliegos. Aprovecha lo ya documentado en pruebas y decisiones | Fase 3 o 4, o antes si un pliego la pide |
| ISO 45001 (seguridad y salud en el trabajo, es la «de seguridad industrial» certificable) | Gestión de la seguridad y salud laboral de una organización | **No a OpskrOn como software.** Sí a sus clientes (limpieza, mantenimiento, vigilancia, que la piden en sus pliegos) | OpskrOn no necesita certificarla. Lo útil es que el producto ayude a un cliente a demostrar su 45001: rondas con evidencia, partes con firma, incidencias, control de activos y formación registrada. Si OpskrOn instala hardware en obra, sus instaladores sí deben cumplir la prevención de riesgos laborales vigente, sin certificado | Producto: mejoras de módulo. Certificado propio: no |
| IEC 62443 | Ciberseguridad de sistemas de control industrial | No: OpskrOn no controla maquinaria ni procesos industriales | No aplicable | No |
| ISO/IEC 20000-1 | Gestión de servicios de TI (soporte, incidentes, cambios, niveles de servicio) | Sí, como servicio alojado con soporte | Posible y encaja con la gracia de arranque y los niveles de soporte; menos demandada que la 27001 | Fase 4 |
| ISO 22301 | Continuidad de negocio | Sí, parcialmente | Posible; la prioridad previa son las copias, la restauración probada y un segundo custodio de claves | Fase 4 |
| ISO/IEC 42001 | Gestión de sistemas de IA | Solo por el asistente; OpskrOn no vende IA | Posible si un cliente lo pide; la política «IA que no evalúa personas» ya existe | Fase 4 |
| ISO/IEC 27017 y 27018 | Controles en la nube y privacidad en la nube pública | Sí, apoyadas en la 27001 | Posibles como ampliación | Fase 3 |
| ISO/IEC 29110 | Ciclo de vida de software para entidades muy pequeñas | Sí, hecha a la medida de empresas de menos de 25 personas | Posible y barata; reconocida sobre todo en América Latina; sirve de escalón antes de la 9001 | Opcional |
| ISO 10002 | Gestión de quejas de clientes | Parcialmente | Cubierta por el procedimiento de soporte; no hace falta certificarla | No |
| ISO 37001 | Antisoborno | Solo si se vende a administraciones públicas | Solo si un pliego la pide | Fase 4 |
| ISO 14001 | Medio ambiente | No como software. El hardware (RAEE, baterías) se rige por normativa, no por certificado | No necesaria | No |

**Respuestas cortas.** La ISO 9001 es posible. La de seguridad industrial en sentido estricto, la ISO 45001, no la necesita OpskrOn como proveedor de software, pero sí es una oportunidad de producto porque la piden los clientes de limpieza, mantenimiento y vigilancia. El orden para proyectar sigue siendo ISO 27001 primero.

## 8. Certificar antes del primer cliente: corrección de un argumento (19-12-2026)

El propietario cuestionó la frase «certificar sin clientes es justamente lo que abre la primera venta». Tiene razón en lo esencial: el argumento daba por hecho que el comprador espera, y en la práctica no suele esperar. Todo lo que sigue es conocimiento general del equipo, no leído en las normas ni en un certificador (NV), y lo confirma el certificador al presupuestar.

**Qué pasa de verdad con un comprador que exige la ISO 27001.** Su compra tiene fecha y la certificación de un proveedor nuevo tarda entre seis y doce meses desde que el sistema de gestión empieza a operar. Un comprador que la pone como condición para cerrar compra, casi siempre, a un proveedor que ya la tiene. Algunos aceptan un compromiso con fecha, por ejemplo un auditor contratado y la auditoría de fase 1 programada, pero eso depende de cada comprador y no se puede prometer.

**Qué piden en realidad la mayoría de las cuentas.** Los clientes del mercado de OpskrOn (limpieza, mantenimiento, vigilancia, servicios de campo) casi nunca exigen el certificado. Piden evidencia de seguridad: un cuestionario respondido, el contrato de encargo del tratamiento firmado, la lista de subencargados, las políticas, la prueba de copias y restauración y, en cuentas medianas, el informe de una prueba de penetración. Con eso se cierra la mayoría de las ventas pequeñas y medianas.

**Qué compra certificar antes del primer cliente.** Es posible, pero el sistema no tendría meses de operación real que auditar (registros, auditoría interna, revisión de la dirección) y el coste del certificador y del tiempo no tendría ingresos detrás. Es una apuesta del propietario, no una consecuencia lógica de la falta de clientes.

**Lo que se puede hacer sin gastar en certificador.** Dejar el sistema de gestión redactado y operando (lo prepara el agente de la ISO 27001), tener un cuestionario de seguridad respondido de antemano y listo para enviar, y fijar un criterio claro: se contrata al certificador cuando una cuenta concreta lo exija y su valor cubra el coste, o cuando las ventas permitan pagarlo. La prueba de penetración externa sí conviene antes, porque la piden más cuentas que el certificado y el propietario decide cuándo gastarla.
