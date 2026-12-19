# Cláusula 4. Propiedad y uso de los datos agregados, del grupo y de las mejoras con datos del piloto

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Marcas V, R y NV como en `README.md`.

## 1. Finalidad

Fijar qué puede hacer OpskrOn con información derivada del uso del servicio y con datos de empresas piloto, y qué no. Son tres usos distintos que conviene no mezclar en una sola frase:

1. **Métricas técnicas y de uso agregadas** para operar, asegurar y mejorar el servicio (la cláusula 14 de la plantilla 03).
2. **Agregados por empresa para el administrador de un grupo** (nivel de grupo, N67): una comunicación que va al cliente, no a OpskrOn.
3. **Datos de empresas piloto para evaluar y mejorar** funciones propias de OpskrOn, incluidas las que usan modelos (capa de IA, `docs/NOTA_DISENO_CAPA_IA.md`).

Además, la cláusula debe decir a quién pertenecen las mejoras del producto que nacen de esa experiencia.

## 2. Qué hace el producto hoy

* La plantilla 03, cláusula 14, dice que OpskrOn trata como responsable propio solo los datos de contacto y facturación de la persona o empresa que contrata, los registros de seguridad de la plataforma y las métricas técnicas agregadas y sin datos de personas identificables, y que no usa para sus propios fines los datos de las personas trabajadoras. Añade que la cláusula «se redacta con asesoramiento jurídico antes de firmar» [R, plantilla 03].
* `CLAUDE.md` sección 11: OpskrOn no vende IA, la usa como motor interno; ninguna decisión automatizada sobre trabajadores y ninguna salida de IA altera la evidencia; los datos de piloto se recogen con consentimiento, retención definida y cláusula de uso para mejora, que revisa un abogado antes del primer piloto; no se entrena con datos de clientes en el arranque [V en el repositorio].
* La nota de diseño de la capa de IA dice que usar datos para mejorar un modelo propio exige una cláusula en el contrato de encargo y una base jurídica, porque un encargado no puede decidir por su cuenta usar datos del cliente para fines propios; que la figura de OpskrOn está sin verificar; que el consentimiento del trabajador es una base frágil por el desequilibrio laboral según la AEPD; y que los conjuntos de evaluación viven en tablas y almacenes aparte, con RLS, sin copia a desarrollo y con borrado criptográfico (`docs/NOTA_DISENO_CAPA_IA.md`, línea 290) [R].
* El nivel de grupo muestra al administrador de grupo agregados por empresa (trabajadores activos, horas, incidencias, alertas por tipo, facturación), con umbral de tres personas, periodo de 7 a 63 días y un máximo de 120 consultas por hora; la empresa ve cuándo consulta el grupo y consiente con el texto `grupo-v1`, que **aún no está escrito** (N67, N68) [V en `docs/diseno/NIVEL_DE_GRUPO.md`; NV con servicio alojado].

## 3. Cómo lo hacen otros

| Proveedor | Qué dice | Fuente | Marca |
|---|---|---|---|
| Factorial | Factorial y sus filiales pueden usar información analítica y estadística agregada para mejorar la plataforma, después de anonimizarla de forma que no identifique a los usuarios (10.4). Puede mencionar el nombre de la empresa, el alcance contratado y el número de empleados con fines de referencia, no datos personales (10.7). En las funciones de IA, el cliente concede una licencia limitada sobre sus datos de entrada solo para prestar el servicio (10.13) | https://factorial.es/terminos-condiciones | V |
| Deputy | Puede usar información de uso del cliente, incluidos datos del cliente, solo en forma agregada o de composición estadística, combinada con otros datos de manera que no identifique al cliente, a sus empleados ni a sus usuarios (6.2.b.ii). Esa licencia es mundial, perpetua, irrevocable y gratuita y sobrevive a la terminación | https://www.deputy.com/terms/subscription-agreement | V |
| Zendesk | El cliente conserva la titularidad de los datos del servicio y «instruye» a Zendesk a usarlos para prestar, proteger y mejorar sus productos (3.1). Puede usar sugerencias del cliente sin restricción (6.2) | https://www.zendesk.com/company/agreements-and-terms/main-services-agreement/ | V |
| Sesame | No usa los datos del cliente para entrenar modelos de IA sin su consentimiento expreso (11). El cliente autoriza usar su marca en portales de Sesame con fines promocionales (9). Las mejoras y desarrollos derivados son de Sesame (9) | https://legal.sesamehr.com/wp-content/uploads/2026/07/EN-General-Terms-and-Conditions_Updated.docx.pdf | V |
| Kenjo | Cada parte usa la información confidencial solo para la relación contractual, no para fines propios ni de terceros (13.2) | https://hr.kenjo.io/hubfs/offer/gtc/hp/Kenjo_ES_CGC_current.pdf | V |
| Toggl | Los datos de la organización son del dueño de la organización (12.2); Toggl conserva la propiedad intelectual del servicio (5.6). No consta en lo leído un uso agregado | https://toggl.com/legal/terms/ | V |
| Stripe | Es responsable independiente para fines propios como prevención del fraude, cumplimiento legal y mejora de producto (2), lo que ilustra el modelo de dos papeles | https://stripe.com/legal/dpa | V |

**Qué se aprende.** Tres modelos. Deputy y Factorial se reservan un uso agregado y anonimizado, con la diferencia de que Deputy lo hace perpetuo e irrevocable. Zendesk usa una fórmula distinta: el cliente «instruye» el uso para mejorar, lo que cambia la base (instrucción del responsable) pero deja la duda de si una instrucción así puede cubrir fines propios del encargado (art. 28.10 del RGPD, R). Sesame y Kenjo prefieren una promesa de no uso, y Sesame la hace expresa para el entrenamiento de modelos. Para OpskrOn, la política de «IA que no evalúa personas» y la regla de no entrenar con datos de clientes en el arranque encajan con el modelo Sesame y Kenjo; el modelo Deputy es más agresivo y exigiría anonimizar de verdad.

## 4. Textos alternativos

### Versión A. Protectora de OpskrOn

> **Métricas y datos agregados.** La Empresa autoriza a OpskrOn a obtener, a partir del uso del Servicio, métricas técnicas y estadísticas agregadas y anonimizadas, y a usarlas durante y después del contrato para operar, proteger, mejorar y desarrollar sus productos y servicios, para estudios de mercado y para su publicación en forma agregada. Esos datos no identifican a la Empresa ni a ninguna persona y son propiedad de OpskrOn.
>
> **Pilotos.** Durante un piloto, la Empresa autoriza a OpskrOn a usar los datos generados por su uso del Servicio, incluidos los datos de personas trabajadoras tras seudonimizarlos, para evaluar y mejorar las funciones de OpskrOn, incluidas las que usan modelos de lenguaje o de reconocimiento. La Empresa informará de ello a sus personas trabajadoras.
>
> **Mejoras.** Las mejoras, desarrollos y sugerencias que surjan del uso del Servicio, incluidas las que aporte la Empresa, son propiedad de OpskrOn, que podrá usarlas sin restricción.

**Riesgo que cubre.** Da a OpskrOn libertad para mejorar y para construir un conjunto de datos propio. **Riesgo que deja.** Es la versión más contraria a la política escrita del propietario («no se entrena con datos de clientes en el arranque», «IA que no evalúa personas») y choca con el artículo 28.10 del RGPD si OpskrOn usa datos de trabajadores para fines propios sin ser responsable de ese tratamiento y sin base jurídica; la propia nota de la capa de IA afirma que el consentimiento del trabajador es frágil. Sin dictamen, no es defendible y puede ser un riesgo reputacional con clientes y con la AEPD.

### Versión B. Equilibrada

> **Métricas técnicas.** OpskrOn puede tratar métricas técnicas y de uso del Servicio, sin datos identificativos de personas, para operar, proteger y mejorar el Servicio. Cuando difunda resultados lo hará solo de forma agregada y anonimizada, con un umbral mínimo de [diez] empresas y sin identificar a ninguna. La anonimización es una operación de tratamiento que OpskrOn realiza como responsable y de la que la Empresa queda informada.
>
> **Agregados del grupo.** Los agregados por empresa que ve un administrador de grupo son un servicio contratado por la Empresa y no un uso propio de OpskrOn. Los datos que ve el grupo son los listados en el texto de la aceptación del grupo; OpskrOn no usa esos agregados para otra finalidad.
>
> **Datos de piloto.** OpskrOn no usa datos de la Empresa para entrenar modelos ni para fines propios sin un anexo de piloto firmado. El anexo fijará la finalidad, los datos concretos, la retención máxima [doce meses], la forma de seudonimización, el lugar de almacenamiento y el borrado criptográfico al terminar, y la Empresa informará a sus personas trabajadoras. Los datos de piloto no se usan para evaluar a ninguna persona ni para construir perfiles individuales.
>
> **Mejoras.** El software, la documentación y las mejoras del Servicio son de OpskrOn. Las sugerencias de la Empresa podrán usarse sin compensación, sin que ello suponga cesión de datos personales ni de información confidencial.

**Riesgo que cubre.** Es coherente con lo que el propietario ya decidió y con la nota de capa de IA, y separa las tres cosas. **Riesgo que deja.** El umbral de empresas y el período de retención son propuestas del equipo (NV). Si el abogado exige que el uso para mejora sea un tratamiento con su propia base jurídica y con información a los trabajadores, el anexo de piloto se vuelve una pieza pesada para empresas pequeñas.

### Versión C. Favorable al cliente

> OpskrOn no usará datos de la Empresa, ni siquiera agregados o anonimizados, para otra finalidad que la prestación del Servicio, salvo que la Empresa lo apruebe por escrito en cada caso. OpskrOn podrá medir el funcionamiento técnico del Servicio con métricas que no contengan datos de personas ni de la Empresa. Los datos de piloto se usan únicamente para el diagnóstico de fallos del Servicio durante el piloto y se borran al terminar; no se emplean para evaluar ni entrenar modelos. Toda mejora que nazca de una petición específica de la Empresa y que esta pague será de uso exclusivo de la Empresa durante [doce] meses.

**Riesgo que cubre.** Es la que genera más confianza en clientes sensibles y la más sencilla de explicar a las personas trabajadoras. **Riesgo que deja.** Anula la capacidad de OpskrOn de aprender de los pilotos y de mejorar los modelos; con un solo fundador, eso limita la hoja de ruta y el valor de la empresa. La exclusividad temporal de mejoras complica el desarrollo y su cobro.

## 5. Orientación provisional del equipo

La versión B por defecto, que es la más cercana a la regla del propietario, con las cifras sin verificar entre corchetes. El texto de `grupo-v1` debe escribirse junto con esta cláusula, porque dice cómo el administrador de cada empresa acepta que el grupo reciba agregados. Si el abogado concluye que OpskrOn no puede hacer ningún uso propio sin ser responsable de tratamiento, se pasa a la versión C y se retrasa la mejora con datos reales hasta tener los pilotos con anexo.

## 6. Preguntas para el abogado

1. **N67.** ¿Los agregados por empresa que ve el administrador de grupo son datos personales o anónimos? ¿Qué papel tiene el grupo (destinatario, responsable independiente o corresponsable) y qué umbral y periodo mínimos son defendibles ante la inferencia por diferencias en empresas pequeñas?
2. **N68.** ¿Qué debe decir el texto jurídico de la versión `grupo-v1` del consentimiento y quién queda obligado?
3. ¿Puede OpskrOn, como encargada, anonimizar datos de las personas trabajadoras para fines propios? ¿Qué base jurídica necesita la anonimización en sí y qué debe decir el contrato (artículo 28.10 del RGPD y artículo 33.2 de la LOPDGDD, R)?
4. ¿Es defendible una licencia perpetua e irrevocable sobre datos agregados, como la de Deputy, o es mejor un uso limitado a la duración del contrato y a la mejora del servicio?
5. **N79.** ¿Qué plazo y qué base sostienen la foto de evidencia en un piloto y qué pasa si después se usara con una herramienta que identifique a la persona?
6. ¿Basta un anexo de piloto firmado por la empresa para usar datos de personas trabajadoras en la evaluación de funciones, o hace falta además información individual y un consentimiento con las limitaciones de la AEPD?
7. ¿A quién pertenecen las mejoras que nacen de una petición pagada por un cliente? ¿Puede el cliente pedir exclusividad?
8. ¿Cómo se redacta la prohibición de entrenar modelos de terceros con los datos del cliente (N82)?

## 7. Lo que no se pudo comprobar

Las condiciones de Toggl se leyeron solo en parte (100.000 de 476.344 caracteres), así que puede haber una cláusula de uso agregado que no se vio. No se leyó el acuerdo de encargo de ningún proveedor salvo Stripe. La AEPD sobre consentimiento en el ámbito laboral no se leyó: es una afirmación de la nota de IA del repositorio (R). No hay dictamen del abogado sobre la figura de OpskrOn para la anonimización.
