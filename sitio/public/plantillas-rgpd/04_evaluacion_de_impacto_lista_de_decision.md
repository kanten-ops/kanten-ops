# Evaluación de impacto: lista de decisión y esquema mínimo

> Este modelo es orientativo y no constituye asesoramiento legal; conviene que lo revise una persona profesional antes de usarlo.

| | |
|---|---|
| Finalidad | Decidir y dejar por escrito si el tratamiento de control horario y de partes de trabajo exige una evaluación de impacto antes de ponerlo en marcha, y, si la exige, tener el esquema mínimo para hacerla. |
| Quién lo rellena | La persona que gestiona la protección de datos en la empresa cliente, con el delegado de protección de datos si existe, y con la dirección y la representación de las personas trabajadoras cuando proceda. |
| Cuándo se usa | Antes de empezar a fichar con la herramienta y cada vez que cambie el riesgo, por ejemplo al activar la geolocalización, la foto o el cruce con otros sistemas. |
| Versión | 0.1, 19 de diciembre de 2026 |
| Marcas de fuente | V: leído en la fuente oficial el 19-12-2026. R: fuente secundaria o dato que afirma otro documento. NV: sin verificar. |

## Cómo usar este modelo

El RGPD exige hacer una evaluación de impacto antes del tratamiento cuando sea probable que este entrañe un alto riesgo para los derechos y libertades de las personas, en particular si usa nuevas tecnologías [V, art. 35.1 RGPD]. La exige en particular para la evaluación sistemática y exhaustiva de aspectos personales basada en tratamiento automatizado con efectos significativos, el tratamiento a gran escala de categorías especiales de datos y la observación sistemática a gran escala de una zona de acceso público [V, art. 35.3 RGPD]. Si hay delegado de protección de datos, se recaba su asesoramiento [V, art. 35.2 RGPD].

La AEPD publicó una lista de tipos de tratamiento que requieren evaluación de impacto, con once criterios. En la mayoría de los casos hace falta cuando el tratamiento cumple dos o más, y cuantos más reúna, mayor es la certeza [V, AEPD, lista del art. 35.4 RGPD]. La lista es orientativa y no exhaustiva. La AEPD también señala que en el registro de jornada, según el número de personas y el formato empleado (por ejemplo, con datos biométricos), podría ser necesaria una evaluación de impacto [V, AEPD, guía de relaciones laborales, apdo. 8], y que antes de implantar geolocalización debe hacerse cuando la tecnología es nueva o desconocida para el responsable [V, apdo. 4].

Esta lista de decisión te ayuda a puntuar, a decidir y a dejar la decisión por escrito. Aunque concluyas que no es obligatoria, conviene guardar la decisión y su motivo, porque el responsable debe poder demostrar que ha valorado el riesgo [V, art. 28.1 LOPDGDD]. Los ejemplos del apartado de ejemplo son ilustrativos y no son la conclusión correcta para tu caso.

Los campos que debes completar van entre corchetes, por ejemplo [empresa_nombre]. Sustituye cada campo por tu dato. La tabla siguiente explica qué poner en cada uno y da un ejemplo con datos de ejemplo. Después del modelo encontrarás el mismo texto ya rellenado con esos ejemplos.

## Campos

| Campo | Qué poner | Ejemplo |
|---|---|---|
| [empresa_nombre] Razón social | Responsable que hace el análisis. | Limpiezas Aurora S.L. |
| [tratamiento] Tratamiento analizado | Qué tratamiento valoras y con qué configuración. | Control horario con la aplicación móvil, tableta del centro y placa NFC; comprobación de lugar en modo aviso; foto opcional del lugar de trabajo |
| [n_personas] Personas afectadas | Número aproximado de personas trabajadoras y de centros. | 42 personas en 6 centros |
| [fecha_analisis] Fecha del análisis | Día en que haces la lista de decisión. | 2027-01-05 |
| [responsable_analisis] Quién la hace | Nombre y cargo de quien rellena y firma. | Marta Ejemplo, dirección de recursos humanos |
| [c1] Criterio 1 | Perfilado o valoración de personas (rendimiento, personalidad, comportamiento). Responde Sí, No o Dudoso, con una frase. | No: el sistema no valora ni puntúa a nadie |
| [c2] Criterio 2 | Decisiones automatizadas o que contribuyan en gran medida a ellas. | Dudoso: en modo aviso el sistema marca fichajes para revisión, pero no decide; en modo exigir rechazaría un fichaje fuera de zona |
| [c3] Criterio 3 | Observación, monitorización, geolocalización o control sistemático y exhaustivo. | Dudoso: hay un control del lugar solo al instante de fichar, sin seguimiento continuo |
| [c4] Criterio 4 | Categorías especiales de datos, infracciones penales o situación financiera. | No: no se cargan datos de salud ni se trata ningún dato de esas categorías |
| [c5] Criterio 5 | Datos biométricos para identificar de forma única. | No: no hay huella, rostro ni voz |
| [c6] Criterio 6 | Datos genéticos. | No |
| [c7] Criterio 7 | Datos a gran escala (número de personas, volumen, duración, alcance geográfico). | No: 42 personas en una provincia |
| [c8] Criterio 8 | Asociar o combinar bases de datos con fines distintos o de responsables distintos. | No |
| [c9] Criterio 9 | Personas vulnerables o en riesgo de exclusión, menores de 14 años, personas con discapacidad. | No |
| [c10] Criterio 10 | Nuevas tecnologías o uso innovador de tecnologías consolidadas. | Dudoso: la herramienta es nueva para la empresa |
| [c11] Criterio 11 | Tratamientos que impidan ejercer derechos o utilizar un servicio o ejecutar un contrato. | No |
| [g1] Geolocalización: finalidad | ¿La finalidad es registrar la hora de inicio y fin y no verificar la ubicación en cada momento? | Sí: solo se comprueba la zona al fichar |
| [g2] Geolocalización: información previa | ¿Has informado antes, de forma expresa, clara e inequívoca, a las personas y a sus representantes de la existencia y las características del dispositivo y de sus derechos? | Sí, con la capa corta y completa y la comunicación a la representación |
| [g3] Geolocalización: proporcionalidad | ¿Existen medios menos invasivos para alcanzar la misma finalidad? | Se ofrece la tableta del centro sin comprobación de lugar a quien no use el móvil |
| [g4] Geolocalización: fuera de la jornada | ¿Queda garantizado que no se pide la posición fuera del fichaje y que no hay seguimiento continuo? | Sí: la aplicación solo pide la posición en el instante de fichar |
| [g5] Geolocalización: medios personales | ¿Obligas a usar el móvil personal para geolocalizar? | No: hay alternativa sin móvil personal |
| [g6] Geolocalización: base jurídica | ¿Tu base es el contrato y las facultades de control del artículo 20.3 del ET y no el consentimiento? | Sí |
| [v1] Cámaras: información previa | ¿Tienes cámaras o grabación de sonidos en el centro? Si las tienes, ¿has informado antes, de forma expresa, clara y concisa, a las personas y a sus representantes? | No hay cámaras con finalidad de control laboral |
| [v2] Cámaras: lugares de descanso | ¿Hay cámaras o grabación de sonidos en vestuarios, aseos, comedores o zonas de descanso? Esto está prohibido. | No |
| [v3] Cámaras: sonido | ¿Grabas sonido? Solo se admite si hay riesgos relevantes para la seguridad y con proporcionalidad e intervención mínima. | No |
| [v4] Cámaras: plazo | ¿Conservas las imágenes más de un mes, salvo que se necesiten para acreditar un acto contra personas, bienes o instalaciones? | No aplica |
| [v5] Cámaras: combinación con biometría | ¿Combinas cámaras con reconocimiento facial o huella para controlar el acceso? | No |
| [puntos_si] Número de criterios en Sí | Cuenta los criterios del 1 al 11 respondidos con Sí. | 0 |
| [puntos_dudoso] Número de criterios dudosos | Cuenta los criterios respondidos con Dudoso. | 3 |
| [decision] Decisión | Hacer EIPD, no hacerla o hacerla por prudencia, con una frase de motivo. | Hacer una evaluación de impacto sencilla con el esquema de la parte F, porque tres criterios siguen dudosos y la comprobación de zona afecta a todas las personas que fichan con el móvil. Si el delegado concluye que no es obligatoria, se guarda esa conclusión y su motivo |
| [fecha_revision] Próxima revisión | Fecha o hecho que obliga a repetir el análisis. | 2027-07-05 o antes si cambia la configuración |

## Modelo

### Parte A. Datos del análisis

| Concepto | Contenido |
|---|---|
| Responsable | [empresa_nombre] |
| Tratamiento analizado | [tratamiento] |
| Personas afectadas | [n_personas] |
| Fecha | [fecha_analisis] |
| Persona que lo hace | [responsable_analisis] |

### Parte B. Los once criterios de la lista de la AEPD

Marca Sí, No o Dudoso y escribe una frase de motivo.

| Nº | Criterio de la AEPD (resumen) | Respuesta |
|---|---|---|
| 1 | Perfilado o valoración de personas, incluidos desempeño en el trabajo, personalidad y comportamiento | [c1] |
| 2 | Decisiones automatizadas o que contribuyen en gran medida a ellas | [c2] |
| 3 | Observación, monitorización, supervisión, geolocalización o control sistemático y exhaustivo | [c3] |
| 4 | Categorías especiales de datos (artículo 9), condenas o infracciones penales o situación financiera | [c4] |
| 5 | Datos biométricos para identificar de manera única | [c5] |
| 6 | Datos genéticos para cualquier fin | [c6] |
| 7 | Datos a gran escala | [c7] |
| 8 | Asociación, combinación o enlace de bases de datos de tratamientos con fines o responsables distintos | [c8] |
| 9 | Datos de personas vulnerables o en riesgo de exclusión, incluidos menores de 14 años y personas con discapacidad | [c9] |
| 10 | Nuevas tecnologías o uso innovador de tecnologías consolidadas | [c10] |
| 11 | Tratamientos que impiden ejercer derechos, usar un servicio o ejecutar un contrato | [c11] |

Cómo leer el resultado. Dos o más criterios marcados exigen en la mayoría de los casos una evaluación de impacto, salvo que el tratamiento figure en la lista de tratamientos que no la requieren [V, AEPD, lista del art. 35.4]. Un criterio dudoso cuenta como marcado hasta que lo resuelvas con tu delegado de protección de datos o tu asesoría.

Criterios en Sí: [puntos_si]. Criterios dudosos: [puntos_dudoso].

### Parte C. Preguntas de la AEPD sobre geolocalización en el trabajo

Basadas en la guía de la AEPD sobre protección de datos en las relaciones laborales, apartado 4, y en el artículo 90 de la LOPDGDD. Responde cada una con Sí o No y una frase. Un No en la información previa, la proporcionalidad o los medios personales indica que debes corregir antes de seguir.

| Nº | Pregunta | Respuesta |
|---|---|---|
| G1 | ¿La finalidad es el registro horario (hora de inicio y fin) y no verificar la ubicación de la persona en cada momento? | [g1] |
| G2 | ¿Has informado previamente, de forma expresa, clara e inequívoca, a las personas y a sus representantes de la existencia y las características del dispositivo y de sus derechos de acceso, rectificación, limitación y supresión? | [g2] |
| G3 | ¿Has valorado si hay medios menos invasivos para lograr la misma finalidad (proporcionalidad)? | [g3] |
| G4 | ¿Queda garantizado que no se pide la posición fuera del tiempo de trabajo y que no hay observación continua? | [g4] |
| G5 | ¿Evitas obligar a la persona a aportar medios personales, como su móvil, para la geolocalización? | [g5] |
| G6 | ¿Tu base jurídica es el contrato y las facultades de control del empleador y no el consentimiento? | [g6] |

Recuerda que, si la tecnología es nueva o desconocida para tu empresa, la AEPD indica que debe hacerse una evaluación de impacto antes de implantarla y valorar después si cumple los principios de proporcionalidad y subsidiariedad [V, AEPD, apdo. 4].

### Parte D. Preguntas de la AEPD sobre videovigilancia en el trabajo

Basadas en el artículo 89 de la LOPDGDD, en la guía de relaciones laborales y en la guía de videocámaras de la AEPD. OpskrOn no usa cámaras de vigilancia. Responde solo si tu empresa las tiene.

| Nº | Pregunta | Respuesta |
|---|---|---|
| V1 | ¿Has informado previamente, de forma expresa, clara y concisa, a las personas y a sus representantes del uso de cámaras con fines de control laboral? | [v1] |
| V2 | ¿Hay cámaras o grabación de sonidos en vestuarios, aseos, comedores o zonas de descanso? | [v2] |
| V3 | ¿Grabas sonidos? Solo se admiten si son relevantes los riesgos para las instalaciones, bienes y personas, con proporcionalidad e intervención mínima. | [v3] |
| V4 | ¿Conservas las imágenes más de un mes, salvo que debas conservarlas para acreditar actos contra personas, bienes o instalaciones? | [v4] |
| V5 | ¿Combinas las cámaras con reconocimiento facial o huella para controlar el acceso? | [v5] |

La guía de videocámaras indica que podría ser necesaria una evaluación de impacto cuando la videovigilancia se complementa con reconocimiento facial o huella dactilar [V, AEPD, guía de videocámaras, apdo. 2.3.5].

### Parte E. Decisión

Decisión: [decision].

Próxima revisión: [fecha_revision].

Firma de la persona responsable y, si existe, informe del delegado de protección de datos.

### Parte F. Esquema mínimo si la evaluación es necesaria

El artículo 35.7 del RGPD fija el contenido mínimo. Úsalo como índice y desarróllalo con tu delegado de protección de datos y tu asesoría.

1. Descripción sistemática del tratamiento y de sus fines, con el interés legítimo si lo invocas. Incluye qué datos, de quién, con qué herramienta, qué configuración (métodos de fichaje, comprobación de lugar, foto, firma) y quién accede.
2. Necesidad y proporcionalidad respecto de la finalidad. Explica por qué el sistema elegido es el menos invasivo que cumple el registro de jornada y qué alternativas has descartado.
3. Riesgos para los derechos y libertades de las personas: acceso indebido, uso para fines distintos, control excesivo, errores en el registro, pérdida de datos y rechazos automáticos injustos.
4. Medidas para afrontar los riesgos: garantías, seguridad y mecanismos que demuestren el cumplimiento, como el contrato de encargo, la información previa, la consulta a la representación y la política de conservación.
5. Opinión de las personas afectadas o de sus representantes cuando proceda [V, art. 35.9 RGPD].
6. Revisión cuando cambie el riesgo [V, art. 35.11 RGPD].

## Ejemplo rellenado

Datos de ejemplo para entender el modelo. No son una recomendación ni una conclusión para tu caso.

### Parte A. Datos del análisis

| Concepto | Contenido |
|---|---|
| Responsable | Limpiezas Aurora S.L. |
| Tratamiento analizado | Control horario con la aplicación móvil, tableta del centro y placa NFC; comprobación de lugar en modo aviso; foto opcional del lugar de trabajo |
| Personas afectadas | 42 personas en 6 centros |
| Fecha | 2027-01-05 |
| Persona que lo hace | Marta Ejemplo, dirección de recursos humanos |

### Parte B. Los once criterios de la lista de la AEPD

Marca Sí, No o Dudoso y escribe una frase de motivo.

| Nº | Criterio de la AEPD (resumen) | Respuesta |
|---|---|---|
| 1 | Perfilado o valoración de personas, incluidos desempeño en el trabajo, personalidad y comportamiento | No: el sistema no valora ni puntúa a nadie |
| 2 | Decisiones automatizadas o que contribuyen en gran medida a ellas | Dudoso: en modo aviso el sistema marca fichajes para revisión, pero no decide; en modo exigir rechazaría un fichaje fuera de zona |
| 3 | Observación, monitorización, supervisión, geolocalización o control sistemático y exhaustivo | Dudoso: hay un control del lugar solo al instante de fichar, sin seguimiento continuo |
| 4 | Categorías especiales de datos (artículo 9), condenas o infracciones penales o situación financiera | No: no se cargan datos de salud ni se trata ningún dato de esas categorías |
| 5 | Datos biométricos para identificar de manera única | No: no hay huella, rostro ni voz |
| 6 | Datos genéticos para cualquier fin | No |
| 7 | Datos a gran escala | No: 42 personas en una provincia |
| 8 | Asociación, combinación o enlace de bases de datos de tratamientos con fines o responsables distintos | No |
| 9 | Datos de personas vulnerables o en riesgo de exclusión, incluidos menores de 14 años y personas con discapacidad | No |
| 10 | Nuevas tecnologías o uso innovador de tecnologías consolidadas | Dudoso: la herramienta es nueva para la empresa |
| 11 | Tratamientos que impiden ejercer derechos, usar un servicio o ejecutar un contrato | No |

Cómo leer el resultado. Dos o más criterios marcados exigen en la mayoría de los casos una evaluación de impacto, salvo que el tratamiento figure en la lista de tratamientos que no la requieren [V, AEPD, lista del art. 35.4]. Un criterio dudoso cuenta como marcado hasta que lo resuelvas con tu delegado de protección de datos o tu asesoría.

Criterios en Sí: 0. Criterios dudosos: 3.

### Parte C. Preguntas de la AEPD sobre geolocalización en el trabajo

Basadas en la guía de la AEPD sobre protección de datos en las relaciones laborales, apartado 4, y en el artículo 90 de la LOPDGDD. Responde cada una con Sí o No y una frase. Un No en la información previa, la proporcionalidad o los medios personales indica que debes corregir antes de seguir.

| Nº | Pregunta | Respuesta |
|---|---|---|
| G1 | ¿La finalidad es el registro horario (hora de inicio y fin) y no verificar la ubicación de la persona en cada momento? | Sí: solo se comprueba la zona al fichar |
| G2 | ¿Has informado previamente, de forma expresa, clara e inequívoca, a las personas y a sus representantes de la existencia y las características del dispositivo y de sus derechos de acceso, rectificación, limitación y supresión? | Sí, con la capa corta y completa y la comunicación a la representación |
| G3 | ¿Has valorado si hay medios menos invasivos para lograr la misma finalidad (proporcionalidad)? | Se ofrece la tableta del centro sin comprobación de lugar a quien no use el móvil |
| G4 | ¿Queda garantizado que no se pide la posición fuera del tiempo de trabajo y que no hay observación continua? | Sí: la aplicación solo pide la posición en el instante de fichar |
| G5 | ¿Evitas obligar a la persona a aportar medios personales, como su móvil, para la geolocalización? | No: hay alternativa sin móvil personal |
| G6 | ¿Tu base jurídica es el contrato y las facultades de control del empleador y no el consentimiento? | Sí |

Recuerda que, si la tecnología es nueva o desconocida para tu empresa, la AEPD indica que debe hacerse una evaluación de impacto antes de implantarla y valorar después si cumple los principios de proporcionalidad y subsidiariedad [V, AEPD, apdo. 4].

### Parte D. Preguntas de la AEPD sobre videovigilancia en el trabajo

Basadas en el artículo 89 de la LOPDGDD, en la guía de relaciones laborales y en la guía de videocámaras de la AEPD. OpskrOn no usa cámaras de vigilancia. Responde solo si tu empresa las tiene.

| Nº | Pregunta | Respuesta |
|---|---|---|
| V1 | ¿Has informado previamente, de forma expresa, clara y concisa, a las personas y a sus representantes del uso de cámaras con fines de control laboral? | No hay cámaras con finalidad de control laboral |
| V2 | ¿Hay cámaras o grabación de sonidos en vestuarios, aseos, comedores o zonas de descanso? | No |
| V3 | ¿Grabas sonidos? Solo se admiten si son relevantes los riesgos para las instalaciones, bienes y personas, con proporcionalidad e intervención mínima. | No |
| V4 | ¿Conservas las imágenes más de un mes, salvo que debas conservarlas para acreditar actos contra personas, bienes o instalaciones? | No aplica |
| V5 | ¿Combinas las cámaras con reconocimiento facial o huella para controlar el acceso? | No |

La guía de videocámaras indica que podría ser necesaria una evaluación de impacto cuando la videovigilancia se complementa con reconocimiento facial o huella dactilar [V, AEPD, guía de videocámaras, apdo. 2.3.5].

### Parte E. Decisión

Decisión: Hacer una evaluación de impacto sencilla con el esquema de la parte F, porque tres criterios siguen dudosos y la comprobación de zona afecta a todas las personas que fichan con el móvil. Si el delegado concluye que no es obligatoria, se guarda esa conclusión y su motivo.

Próxima revisión: 2027-07-05 o antes si cambia la configuración.

Firma de la persona responsable y, si existe, informe del delegado de protección de datos.

### Parte F. Esquema mínimo si la evaluación es necesaria

El artículo 35.7 del RGPD fija el contenido mínimo. Úsalo como índice y desarróllalo con tu delegado de protección de datos y tu asesoría.

1. Descripción sistemática del tratamiento y de sus fines, con el interés legítimo si lo invocas. Incluye qué datos, de quién, con qué herramienta, qué configuración (métodos de fichaje, comprobación de lugar, foto, firma) y quién accede.
2. Necesidad y proporcionalidad respecto de la finalidad. Explica por qué el sistema elegido es el menos invasivo que cumple el registro de jornada y qué alternativas has descartado.
3. Riesgos para los derechos y libertades de las personas: acceso indebido, uso para fines distintos, control excesivo, errores en el registro, pérdida de datos y rechazos automáticos injustos.
4. Medidas para afrontar los riesgos: garantías, seguridad y mecanismos que demuestren el cumplimiento, como el contrato de encargo, la información previa, la consulta a la representación y la política de conservación.
5. Opinión de las personas afectadas o de sus representantes cuando proceda [V, art. 35.9 RGPD].
6. Revisión cuando cambie el riesgo [V, art. 35.11 RGPD].

## Qué hace OpskrOn por ti

> **Qué hace OpskrOn por ti**
>
> - Configura el tratamiento de modo que muchas respuestas sean favorables: no hay biometría, no hay perfilado ni puntuación de personas, la posición se toma solo al fichar y se descarta, y no hay seguimiento continuo [V, CLAUDE.md y migraciones].
> - Te da la ficha técnica de lo que guarda el servicio, que sirve de base para la descripción sistemática del esquema (parte F, punto 1).
> - Te da los datos de la seguridad del servicio (anexo II del contrato de encargo) para el punto 4 del esquema.
> - Te ayuda a hacer la evaluación como encargada: aporta la información que necesites y asiste en las obligaciones de los artículos 32 a 36 del RGPD [V, art. 28.3.f RGPD].

## Qué sigue siendo tuyo

> **Qué sigue siendo tuyo.** OpskrOn es proveedor de herramientas de trazabilidad: la responsabilidad laboral y de protección de datos de cada empresa es de esa empresa.
>
> - Decidir si necesitas una evaluación de impacto y hacerla. La obligación es del responsable [V, art. 35.1 RGPD].
> - Responder con sinceridad según tu configuración real: la herramienta ofrece modos distintos, como avisar o exigir la zona, y tu elección cambia las respuestas.
> - Consultar al delegado de protección de datos si lo has designado [V, art. 35.2 RGPD].
> - Recabar la opinión de las personas afectadas o de sus representantes cuando proceda [V, art. 35.9 RGPD].
> - Repetir el análisis cuando cambies la configuración o el volumen.

## Fuentes y marcas

| Fuente | Qué se leyó | Marca |
|---|---|---|
| Reglamento (UE) 2016/679 (RGPD) | Texto oficial del DOUE L 119, de 4.5.2016, alojado en boe.es (DOUE-L-2016-80807). Leídos, total o parcialmente: arts. 4.12, 5.1, 6.1, 9.1, 12 a 18, 20 a 22, 25, 28, 30, 32 a 35, 37, 44 y 46. No se comprobó la versión consolidada de EUR-Lex ni modificaciones posteriores. | V |
| Ley Orgánica 3/2018 (LOPDGDD), BOE-A-2018-16673 | Texto consolidado leído en la API de datos abiertos del BOE el 19-12-2026: arts. 11, 12, 13, 28, 29, 31, 32, 33, 87, 88, 89, 90 y 91. | V |
| AEPD, «Listas de tipos de tratamientos de datos que requieren evaluación de impacto (art. 35.4 RGPD)» | Lista de once criterios leída en aepd.es el 19-12-2026. La lista de tratamientos que no requieren evaluación (art. 35.5) no se ha leído. | V |
| AEPD, «La protección de datos en las relaciones laborales» (guía actualizada en diciembre de 2025) | Leída en aepd.es el 19-12-2026: apartado 8 (registro de jornada), apartado 4 (geolocalización), apartado de videovigilancia y apartado de decisiones automatizadas. Cita sentencias y dictámenes del Grupo del Artículo 29 que no se han leído por separado [R]. | V |
| AEPD, «Guía sobre el uso de videocámaras para seguridad y otras finalidades» (febrero de 2025) | Leídos los apartados 2.3.5 (evaluación de impacto) y 4.1 el 19-12-2026. | V |
| Repositorio de OpskrOn: migraciones SQL de supabase/migrations, CLAUDE.md y documentos de docs/ | Lo que dicen los textos sobre el funcionamiento del producto se leyó en esas migraciones y documentos el 19-12-2026. Describe el diseño y el código, no un despliegue probado. Confírmalo con OpskrOn para la versión que contrates. | V |

## Dudas para tu abogado

Puntos que este modelo no resuelve y que conviene consultar con una persona profesional del derecho.

- Quién hace la evaluación cuando la herramienta es de un proveedor: el cliente, el proveedor o ambos, y si basta una plantilla común.
- Si la comprobación de zona al fichar es observación o geolocalización sistemática y exhaustiva a efectos del criterio 3 de la AEPD.
- Si el nivel de garantía del fichaje y la cola de revisión del supervisor cuentan como decisión automatizada (criterio 2) o perfilado (criterio 1).
- Si la foto de evidencia al fichar, cuando muestra a una persona, convierte el tratamiento en más intrusivo y qué base y plazo la sostienen.
