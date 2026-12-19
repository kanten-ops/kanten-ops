# Cláusula 2. Limitación de responsabilidad y garantía de resultado frente a evidencia verificable

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Marcas V, R y NV como en `README.md`.

## 1. Finalidad

OpskrOn vende trazabilidad inmutable y evidencia verificable, y a la vez dice en sus Términos que sus registros son un apoyo y que no garantiza que un tribunal o la Inspección los acepten como prueba. La cláusula debe resolver esa tensión: qué promete OpskrOn con precisión (que el sistema detecta cualquier alteración de lo registrado y que la verificación funciona como está documentada), qué no promete (el resultado jurídico o laboral que obtenga la empresa) y hasta dónde llega su responsabilidad económica cuando falla lo primero.

## 2. Qué hace el producto hoy

* Los Términos de `sitio/src/lib/legal.ts` dicen, en secciones separadas [V en el código]: la empresa es la única responsable de sus obligaciones laborales, fiscales y de protección de datos; los avisos sobre descansos o convenios son orientativos; los registros son un apoyo y no se garantiza que un tribunal, la Inspección u otra autoridad los acepte como prueba; no se garantiza un servicio ininterrumpido ni libre de errores y los compromisos de nivel de servicio solo existen por escrito; y «en la medida que permita la ley» OpskrOn no responde de daños indirectos ni de las decisiones laborales de la empresa.
* El libro de eventos es de solo inserción, cada evento incluye el hash del anterior y lo calcula el servidor; un verificador independiente recalcula la cadena [V en `CLAUDE.md` sección 5 y en la migración `20261127000100_libro_inmutable.sql`; NV con un servicio alojado, nada se probó en teléfono real].
* El texto de privacidad afirma que la fecha y hora del fichaje las pone el servidor y que las correcciones se hacen solo por adición con aprobación de otra persona (`src/privacidad/textos.ts`) [V en el código].
* **Prohibido en lo público**: afirmar «cumple el RGPD», «cumple la ley de registro de jornada», «homologado», «certificado», «con validez legal» o «ISO 27001» (`docs/PLAN_SITIO_WEB.md`, regla 4 de la línea 60) [R, documento del repositorio]. La cláusula debe ser coherente con esa regla.
* Ni un seguro de responsabilidad civil ni un capital social respaldan hoy a OpskrOn, que ni siquiera está constituida.

## 3. Cómo lo hacen otros

| Proveedor | Tope y exclusiones | Garantía de funcionamiento | Responsabilidad del cliente por el cumplimiento legal | Fuente | Marca |
|---|---|---|---|---|---|
| Zendesk | Ninguna parte responde de daños indirectos ni de pérdida de datos y de lucro; tope de lo pagado o por pagar en los 12 meses anteriores; quedan fuera del tope las obligaciones de pago, usos prohibidos, confidencialidad (salvo datos del servicio e incidentes de seguridad), indemnizaciones, infracción de propiedad intelectual y lo que la ley no permita limitar (10.1, 10.2, 12) | Garantiza que el servicio funcionará sustancialmente como la documentación; el remedio único es corregirlo con esfuerzo razonable o, si no se puede, terminar con reembolso del prepago (8.2); «tal cual» para lo demás (8.3) | No consta en lo leído | ZEN | V |
| Factorial | Tope de 12 meses pagados, o doce veces la última cuota si lleva menos (11.3); exclusión de indirectos y lucro cesante; el cliente contrata sus propios seguros por encima del tope (11.4); la reclamación debe notificarse por escrito en 20 días naturales desde que se conoce el hecho (11.6) | Plataforma «tal cual» sin garantías sobre validez, exactitud o disponibilidad (11.1); ninguna información oral o escrita crea garantías adicionales (11.5) | En el anexo de Verifactu declara que no da asesoramiento legal ni fiscal y que responde por su parte según los términos; el usuario es siempre responsable del tratamiento | FAC; FACV | V; R |
| Sesame | Daños directos hasta lo pagado en 24 meses; excluye consecuenciales, pérdida o inexactitud de datos, fallo de mecanismos de seguridad e interrupción de negocio; sin perjuicio de lo que la ley no permita limitar (13) | «Tal cual»; el cliente es el único responsable de los resultados obtenidos y no se admiten reclamaciones por especificaciones que el cliente crea debidas (12); 98 por ciento de disponibilidad con esfuerzos comercialmente razonables (7) | «El mero hecho de contratar los servicios no equivale ni garantiza el cumplimiento de la normativa de gestión de jornada»; los servicios son herramientas y el cliente es responsable de cumplir (13, «Regulatory Compliance») | SES | V |
| Kenjo | Doce veces la retribución media de los doce meses anteriores por evento (11.5); responde sin límite del dolo y de daños a la vida, integridad o salud (11.3) y solo por negligencia leve en obligaciones contractuales sustanciales y daños previsibles (11.4); sin responsabilidad por pérdida de datos si el cliente no hizo copias (11.6) | Excluye la responsabilidad objetiva por defectos iniciales (11.2) | El cliente examina el servicio en el periodo de prueba (7.1) | KEN | V |
| Deputy | 12 meses de cuotas; 100 dólares en servicios gratuitos (10.1); exclusión de lucro e indirectos (10.2); un año para reclamar (10.3) | «Tal cual» (8.4) | El cliente responde de la exactitud y legalidad de sus datos (3.5.b) y de que el uso, incluidos los resultados, cumpla la ley (3.5.c). En el motor de reglas de pago, copia de tosdr.org: el cliente es el único responsable de pagar correctamente y la exactitud del motor no se garantiza | DEP; DEPP | V; R |
| Toggl | 12 meses o 50 euros si no pagó (16.1.d); no se aplican el tope ni las exclusiones a dolo, negligencia grave ni a muerte o lesiones por producto defectuoso (16.2) | «Tal cual»; sin garantía de idoneidad, exactitud o funcionamiento sin errores (6.4, 15) | No consta en lo leído | TOG | V |
| ClockShark y Clockspot | 6 meses y 12 meses de cuotas respectivamente | No consta | No consta | CSH; CSP | R |

**Qué se aprende.** Primero, el tope de lo pagado en 12 meses es el estándar entre los proveedores leídos; solo Sesame llega a 24 y Kenjo se queda en una cifra parecida a doce meses. Segundo, ninguno promete que el registro tendrá valor legal: los dos proveedores de fichaje más cercanos a OpskrOn (Sesame y Deputy) declaran que contratar el servicio no garantiza el cumplimiento y que el cliente es el responsable. Tercero, algunos separan una garantía mínima de funcionamiento (Zendesk 8.2, con remedio único) de la renuncia general, y ese es el patrón útil para OpskrOn, porque permite prometer algo exacto y medible sobre la integridad sin prometer lo que depende de un juez. Cuarto, solo Kenjo y Toggl dejan sin tope el dolo y la negligencia grave por escrito; otros dicen «lo que la ley no permita limitar», que es lo mismo con menos precisión.

## 4. Textos alternativos

La estructura propuesta separa tres planos que hoy están mezclados: (a) garantía técnica de integridad, (b) renuncia a garantizar el resultado jurídico y (c) tope económico.

### Versión A. Protectora de OpskrOn

> **Naturaleza del Servicio.** El Servicio es una herramienta tecnológica. OpskrOn no garantiza que los registros, informes o comprobaciones que genere sean aceptados por un tribunal, la Inspección de Trabajo y Seguridad Social u otra autoridad, ni que su uso baste para cumplir obligaciones laborales, fiscales o de protección de datos de la Empresa. La Empresa es la única responsable de ese cumplimiento.
>
> **Garantías.** Salvo lo expresamente previsto en este contrato, el Servicio se presta «tal cual» y según disponibilidad. OpskrOn no garantiza un funcionamiento ininterrumpido ni libre de errores.
>
> **Límites.** La responsabilidad total de OpskrOn por cualquier causa queda limitada a los daños directos y no excederá del precio pagado por la Empresa en los [doce] meses anteriores al hecho. OpskrOn no responde de daños indirectos, lucro cesante, pérdida de datos más allá de la restauración desde la última copia, sanciones administrativas impuestas a la Empresa ni decisiones laborales basadas en el Servicio. Las reclamaciones se notificarán por escrito dentro de [veinte] días desde que la Empresa conozca el hecho. Estos límites no se aplican en la medida en que la ley no permita limitarlos.
>
> **Seguros.** La Empresa contratará los seguros necesarios para cubrir los daños que excedan de este límite.

**Riesgo que cubre.** Mantiene la exposición de OpskrOn en una cifra previsible, igual que la práctica de los proveedores leídos. **Riesgo que deja.** Contradice el propio mensaje comercial de «evidencia verificable»: un cliente puede alegar que OpskrOn no cumple ni lo que anuncia, y una cláusula que niega toda garantía puede considerarse contradictoria con el objeto del contrato (NV). Un plazo de 20 días para reclamar puede no ser razonable en B2B cuando el daño se descubre en una inspección posterior (NV). No se aplica la salvedad de dolo y negligencia grave en voz alta.

### Versión B. Equilibrada

> **Naturaleza del Servicio y lo que OpskrOn no garantiza.** Igual que la versión A en cuanto al resultado ante autoridades y al cumplimiento normativo de la Empresa.
>
> **Garantía de integridad.** OpskrOn garantiza que, mientras el Servicio esté activo, los eventos registrados en el libro de la Empresa no pueden modificarse ni borrarse mediante las funciones del Servicio y que el procedimiento de verificación descrito en [documentación] detecta cualquier alteración de la cadena registrada. Si la verificación demuestra una alteración, OpskrOn, a su elección, corregirá la causa, entregará un informe de lo ocurrido y, si la causa es imputable a OpskrOn, devolverá el precio del periodo afectado. Esta garantía no cubre eventos introducidos con datos erróneos por la Empresa o por sus personas usuarias, ni la hora de dispositivos sin conexión hasta que lleguen al servidor [precisar].
>
> **Garantía de funcionamiento.** OpskrOn garantiza que el Servicio funcionará sustancialmente conforme a la documentación. Si no, la Empresa lo comunicará en [treinta] días y OpskrOn lo corregirá con esfuerzo razonable; si no pudiera, cualquiera de las partes podrá resolver y OpskrOn devolverá el precio del periodo no consumido. Este es el remedio ante el incumplimiento de la garantía de funcionamiento.
>
> **Límites.** La responsabilidad total de cada parte queda limitada a los daños directos y no excederá del precio pagado en los [doce] meses anteriores. Se excluyen indirectos y lucro cesante. El tope y las exclusiones no se aplican al dolo, a la negligencia grave, a los daños a las personas ni a lo que la ley no permita limitar. Para infracciones del contrato de encargo rige el límite propio que figure en él.
>
> **Sanciones.** OpskrOn no responde de las sanciones impuestas a la Empresa por incumplimientos laborales, fiscales o de protección de datos que no deriven de un incumplimiento de OpskrOn.

**Riesgo que cubre.** Convierte el mensaje comercial en una promesa medible y limitada, de modo que el cliente tiene algo que reclamar si el libro falla y OpskrOn no promete lo que no controla. **Riesgo que deja.** Si «detecta cualquier alteración» resulta falso por un defecto del código, la garantía se vuelve contra OpskrOn; por eso hay que redactarla con el equipo técnico y limitar la promesa al procedimiento documentado. La hora del dispositivo sin conexión es un punto técnico abierto (D-030, orden de recepción) que el abogado debe ver con el equipo.

### Versión C. Favorable al cliente

> Igual que la B con estas diferencias: el tope general es de [veinticuatro] meses; la garantía de integridad incluye, además de la devolución del precio, una indemnización por los costes razonables de reconstruir y certificar la cadena y de atender un requerimiento oficial directamente causado por la alteración; la reclamación se notifica en [seis] meses; OpskrOn mantiene un seguro de responsabilidad civil profesional y de ciberriesgo por al menos [importe] y lo acredita a petición.

**Riesgo que cubre.** Es la oferta que más confianza genera en cuentas medianas y públicas. **Riesgo que deja.** Dobla la exposición económica de OpskrOn y exige un seguro que hoy no existe; no es viable antes de constituir la sociedad.

## 5. Orientación provisional del equipo

La versión B, con una frase cierta en lo público y no una frase absoluta. El texto de marketing debe decir «los eventos no se pueden modificar con el producto y se puede comprobar que no se han alterado», nunca «válido ante la Inspección». La decisión final de cifras (doce o veinticuatro meses, plazo de reclamación y seguro) es del propietario, con el abogado.

## 6. Preguntas para el abogado

1. **N92 y M3.** ¿Es válida la limitación de responsabilidad entre profesionales y qué límites impone la ley (dolo, negligencia grave, daños a personas) aunque el contrato no los diga? ¿Es abusiva o ineficaz si el cliente es un autónomo o un consumidor (artículo 3 del texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios, V)?
2. ¿Puede un proveedor excluir su responsabilidad por una función cuya finalidad anunciada es garantizar la integridad de un registro? ¿Qué consecuencia tiene que el mensaje comercial diga «evidencia verificable»?
3. ¿Qué puede prometer OpskrOn de la integridad sin garantizar el valor probatorio (T6)? Revisar el texto de garantía de integridad de la versión B.
4. ¿Es razonable un plazo de reclamación de 20 días, de seis meses o ninguno?
5. ¿Debe haber un tope separado para infracciones de protección de datos (cláusula 1)? ¿Cuál es el efecto de un tope frente a los interesados?
6. ¿Qué seguro de responsabilidad civil profesional y de ciberriesgo conviene contratar antes del primer cliente y con qué cobertura mínima?
7. ¿Debe incluirse la sanción administrativa de la Inspección como pérdida excluida o indemnizable?
8. Si el cliente usa el registro con un convenio o un reglamento que exige características que OpskrOn no ofrece, ¿qué responsabilidad queda?

## 7. Lo que no se pudo comprobar

Las condiciones de Zendesk, Deputy, Toggl y Factorial se leyeron con una herramienta que resume, no en texto completo literal. No se leyó el anexo de cumplimiento de Deputy para jornada (solo un extracto de buscador de su motor de reglas de pago). No se comprobó qué dice la ley española sobre la validez de estos topes; todas las referencias a normas aquí son preguntas, no conclusiones. No se sabe si las condiciones de Clockify limitan la responsabilidad (NV).
