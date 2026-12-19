# Cláusula 3. Borrado criptográfico y libro inmutable

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Marcas V, R y NV como en `README.md`.

## 1. Finalidad

Decir a la empresa cliente y a las personas trabajadoras, con palabras ciertas, qué se puede borrar y qué no cuando alguien ejerce el derecho de supresión o termina el servicio, dado que el libro de eventos está diseñado para que nada se modifique ni se borre. La cláusula debe cuadrar tres exigencias que tiran en sentidos opuestos: el derecho a la supresión (artículo 17 del RGPD), la obligación de la empresa de conservar el registro de jornada cuatro años (artículo 34.9 del Estatuto de los Trabajadores) y la promesa comercial de que el libro no se puede alterar.

## 2. Qué hace el producto hoy

* El libro de eventos solo admite inserciones: se revocan `UPDATE`, `DELETE` y `TRUNCATE` y un disparador los rechaza. Cada evento incluye el hash del anterior y lo calcula el servidor [V en `CLAUDE.md` sección 5 y en la migración `20261127000100_libro_inmutable.sql`].
* El libro guarda una referencia seudonimizada de trabajador (`worker_ref`), no el nombre. Los datos personales viven aparte, cifrados con una clave propia de cada persona, y la supresión se hace destruyendo esa clave [V en el registro de decisiones, D-030, y en las migraciones; NV con un servicio alojado].
* Hay más sitios con seudónimos o referencias de solo inserción: la auditoría del grupo (`grupo.auditoria`, autor seudonimizado), las solicitudes de derechos (`privacidad.solicitud`, con un texto libre que no se puede borrar) y las lecturas NFC retenidas (`fich.nfc_retenido`) [V en `docs/abogado/PREGUNTAS_NUEVAS.md`, fila D1].
* La retención declarada del registro de jornada es de cuatro años; la plantilla 06 propone bloquear tras ese plazo y ejecutar una retirada de eventos antiguos del libro que **todavía no se ha ejecutado** (N80) [V en `docs/plantillas_rgpd/06_politica_de_conservacion_por_tipo_de_dato.md`].
* Las plantillas citan, como pista, el artículo 17.3.b del RGPD (la supresión no procede si el tratamiento es necesario para cumplir una obligación legal), el artículo 32 de la LOPDGDD (bloqueo antes de suprimir) y el artículo 33.3 de la LOPDGDD (si una ley obliga a conservar, se devuelven los datos al responsable) [R, plantillas 03 y 06].

## 3. Cómo lo hacen otros y qué dice el regulador

| Fuente | Qué dice | Marca |
|---|---|---|
| Factorial, 10.5 | Tras 30 días desde la cancelación, los datos quedan bloqueados un año y luego se destruyen definitivamente de sus sistemas. Ofrece extracción en autoservicio (10.6). https://factorial.es/terminos-condiciones | V |
| Toggl, 12.3 y 21.1.c | Los datos de una organización cerrada pueden borrarse salvo que la ley obligue a conservarlos. https://toggl.com/legal/terms/ | V |
| Zendesk, 3.4 y 7.4 | Borra los datos del servicio conforme a su política de supresión; el cliente puede exportar hasta 30 días después de la terminación, salvo datos ya borrados con arreglo a la política. https://www.zendesk.com/company/agreements-and-terms/main-services-agreement/ | V |
| Stripe, 3.1.h | Al terminar, el usuario elige borrar o devolver los datos personales y sus copias; Stripe puede conservarlos si lo exige la ley o para ejercer sus derechos. https://stripe.com/legal/dpa | V |
| Kenjo, 6.2 y 6.3 | Tras 30 días de transición con asistencia, elimina los datos del cliente salvo obligación legal de conservación, sin derecho de retención. https://hr.kenjo.io/hubfs/offer/gtc/hp/Kenjo_ES_CGC_current.pdf | V |
| Sesame, 7 y 15 | Cuenta bloqueada un mes y luego borrada; copia de la base de datos pedida en el primer mes. https://legal.sesamehr.com/wp-content/uploads/2026/07/EN-General-Terms-and-Conditions_Updated.docx.pdf | V |
| CEPD, Directrices 02/2025 sobre cadenas de bloques | Evitar guardar datos personales en una cadena si choca con los principios; guardarlos fuera de la cadena facilita corregir o suprimir. El cifrado no saca el dato del ámbito del RGPD (apartado 51); un hash con sal o con clave sigue siendo dato personal y los datos y las claves deben guardarse fuera de la cadena (52); un compromiso criptográfico que oculte perfectamente el dato, una vez borrados el dato original y su testigo, deja de revelar nada útil (53); si se guarda algo en cadena debe servir como prueba de existencia con los datos de verificación fuera (54); la supresión debe poder hacerse anonimizando lo que está en cadena y borrando lo enlazado fuera (103); cifrado o hash en cadena complica la supresión y no se recomienda (104); si la supresión o anonimización es imposible, no deben guardarse datos personales en la cadena (Recomendación 11). https://www.edpb.europa.eu/documents/guideline/guidelines-022025-on-processing-of-personal-data-through-blockchain_en | V el contenido; R la fecha (versión 2.0, 7 de julio de 2026) |

**Qué se aprende.** Primero, el mercado no tiene un libro inmutable y por eso no ofrece un modelo directo: lo habitual es borrar tras un plazo de bloqueo. Segundo, el CEPD trata de cadenas de bloques; el libro de OpskrOn es una tabla con encadenamiento en una base de datos de un solo operador, no una cadena distribuida. Si esas directrices se aplican por analogía es una pregunta para el abogado (NV), pero sus criterios sirven de contraste: un seudónimo con clave destruida solo es anónimo si nada permite volver a identificar a la persona, y el hash encadenado por sí solo no es el problema, lo es lo que lo vincula a una persona.

## 4. Textos alternativos

Se proponen para el anexo IV del contrato de encargo y para el texto informativo a las personas trabajadoras. Tres puntos técnicos se declaran aparte para que el abogado juzgue qué decirle al cliente: qué queda en el libro después de suprimir, quién lo conserva y cuánto tiempo.

### Versión A. Protectora de OpskrOn

> **Naturaleza del libro.** El registro de eventos de la Empresa está diseñado para no admitir modificaciones ni borrados mientras el Servicio esté activo. Cada evento enlaza con el anterior mediante una huella criptográfica y se identifica a la persona con una referencia seudónima, no con su nombre.
>
> **Supresión.** Cuando la Empresa, como responsable, ordene suprimir los datos de una persona, OpskrOn destruirá la clave que permite relacionar la referencia seudónima con sus datos identificativos, y suprimirá los datos identificativos y de contacto. La referencia seudónima, la hora del evento y la huella permanecerán en el libro mientras la Empresa deba conservar el registro de jornada y atender posibles responsabilidades. La Empresa reconoce que esa conservación es necesaria para cumplir una obligación legal y para la formulación, el ejercicio o la defensa de reclamaciones, y es la responsable de informar de ello a las personas afectadas.
>
> **Al terminar el servicio.** OpskrOn entregará el libro y la herramienta de verificación a la Empresa y lo suprimirá de sus sistemas en los plazos del anexo IV, salvo la copia bloqueada que la ley exija.

**Riesgo que cubre.** Es coherente con lo ya construido y no promete más de lo que hace el sistema. **Riesgo que deja.** Si el abogado concluye que el seudónimo, sin la clave, sigue siendo dato personal (D1), la cláusula sería insuficiente y la empresa quedaría sin el instrumento para cumplir la supresión. Traslada a la empresa la información a las personas trabajadoras, lo que puede no gustar a un cliente pequeño.

### Versión B. Equilibrada

> Igual que la versión A, con estos añadidos.
>
> **Información sobre lo que queda.** OpskrOn facilitará a la Empresa, con su respuesta a una petición de supresión, un certificado que indique qué categorías de dato se han suprimido, cuáles se conservan bloqueadas, por qué y hasta cuándo.
>
> **Retirada tras el plazo legal.** Transcurrido el plazo de conservación obligatoria que la Empresa haya configurado, OpskrOn retirará del libro los eventos de las personas afectadas mediante un procedimiento que preserve la verificabilidad de la cadena restante, y lo documentará en el certificado de supresión. OpskrOn pondrá en marcha ese procedimiento antes de [fecha] y hasta entonces informará de que no está disponible.
>
> **Dato de la solicitud.** Los textos libres de las solicitudes de derechos se conservan únicamente el tiempo necesario para acreditar su atención y no se usan para otra finalidad.

**Riesgo que cubre.** Adopta el compromiso que la propia plantilla 06 deja pendiente y da al cliente algo que enseñar a la AEPD. **Riesgo que deja.** OpskrOn promete un procedimiento que aún no está construido (N80). Hay que decidir si se promete antes de implementarlo; las reglas del repositorio exigen que ninguna función se publicite sin estar probada.

### Versión C. Favorable al cliente

> **Diseño sin datos personales en el libro.** OpskrOn garantiza que el libro de la Empresa no contiene datos personales distintos de una referencia que, sin las claves que custodia únicamente la Empresa, no permite identificar a la persona. A petición del responsable, OpskrOn destruirá las claves y suprimirá los datos enlazados en [treinta] días y entregará el certificado de supresión. Si la Autoridad de control o un órgano judicial declara que lo que permanece en el libro es dato personal, OpskrOn adaptará el diseño a su costa y sin coste para la Empresa en [noventa] días y responderá de las consecuencias que resulten de no haberlo hecho antes.

**Riesgo que cubre.** Responde a la crítica más probable de un cliente grande y desplaza el riesgo a OpskrOn. **Riesgo que deja.** Compromete a OpskrOn a cambiar el esquema del libro en el futuro (un cambio profundo para una cadena ya escrita) y la promesa de que solo la Empresa custodie las claves choca con el modelo actual, donde las claves por persona viven en el servicio de OpskrOn.

## 5. Orientación provisional del equipo

La versión A para el contrato mientras no exista dictamen sobre D1 y D2, con el compromiso de la B solo cuando el procedimiento de retirada esté construido y probado. Ninguna versión debe afirmar «borrado total» ni «anonimización» sin que el abogado lo confirme. Mientras tanto, el texto informativo debe decir que el libro es de solo inserción y qué se conserva, y no esconderlo.

## 6. Preguntas para el abogado

1. **D1.** ¿Es dato personal la referencia seudonimizada que queda en el libro después de destruir la clave de la persona? ¿Cambia algo que el libro esté en una base de datos de un solo operador y no en una cadena distribuida?
2. **D2.** ¿Basta destruir la clave de los datos personales de una persona como supresión, o hace falta eliminar los registros? ¿Se aplica el artículo 17.3.b del RGPD durante los cuatro años del artículo 34.9 del Estatuto de los Trabajadores, y qué debe suceder cuando termina ese plazo?
3. **N80.** ¿Qué plazo de prescripción usar para bloquear cada categoría y cuándo cumple el bloqueo del artículo 32 de la LOPDGDD el procedimiento de retirada de eventos antiguos, que todavía no está construido?
4. **N69 y N71.** Los seudónimos de autor de la auditoría del grupo y las lecturas retenidas del NFC, ¿siguen la misma regla?
5. ¿Pueden aplicarse por analogía las Directrices 02/2025 del CEPD sobre cadenas de bloques a un libro encadenado en una base de datos de un solo operador? ¿Qué criterios de esas directrices conviene seguir de todos modos?
6. ¿Debe la empresa o OpskrOn conservar el libro después de la baja, y quién responde si ambas lo borran antes de que termine el plazo de cuatro años? Ver el anexo IV de la plantilla 03.
7. ¿Qué debe decir el texto informativo a la persona trabajadora para no inducir a error sobre lo que se borra?

## 7. Lo que no se pudo comprobar

No se probó el procedimiento de supresión por destrucción de clave con un servicio alojado ni con datos reales. No se leyeron las Directrices 02/2025 completas, solo la ficha que publica el CEPD y apartados citados. No hay dictamen del abogado. El procedimiento de retirada de eventos antiguos no existe todavía.
