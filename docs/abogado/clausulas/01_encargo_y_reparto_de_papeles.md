# Cláusula 1. Contrato de encargo y reparto entre encargada y responsable

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Marcas V, R y NV como en `README.md`.

## 1. Finalidad

Dejar por escrito, en el alta pública y en los Términos, quién decide sobre los datos de las personas trabajadoras (la empresa cliente, como responsable), quién los trata por su cuenta (OpskrOn, como encargada), qué pocos datos trata OpskrOn por cuenta propia (cuenta, facturación, seguridad) y cómo se reparten la responsabilidad y las obligaciones de ayuda. Es la cláusula que decide si el artículo 28 del RGPD se cumple con una aceptación en pantalla.

## 2. Qué hace el producto hoy

* La plantilla 03 (`docs/plantillas_rgpd/03_contrato_encargado_tratamiento.md`) ya recoge las ocho obligaciones del artículo 28.3 del RGPD [R, la plantilla dice haberlo leído], cinco anexos (descripción, medidas, subencargados, devolución y brecha) y una cláusula 14 que separa lo que OpskrOn trata por cuenta propia de lo que trata por cuenta de la empresa. Su cláusula 15 remite la responsabilidad al contrato principal y a la ley, sin tope propio.
* El alta pública exige aceptar por separado las condiciones y el encargo, pero las anota juntas en una sola fila inmutable con una versión combinada (`supabase/functions/_shared/alta_publica.ts`, líneas 10 a 12 y 97 a 100) [V en el código]. La pantalla dice «se anotan por separado»: es una incoherencia que recoge la pregunta N76.
* La pantalla enlaza a `/es/legal/encargo`, una página que no existe (N77) [V].
* La cuenta, el correo, la facturación y la seguridad de OpskrOn se tratan como responsable propio; los datos de trabajo, como encargada (`sitio/src/lib/legal.ts`, secciones «Quién es responsable de qué») [V en el código].
* El nivel de grupo y el soporte de plataforma añaden dos papeles que el contrato no contempla todavía (N67, N70).
* Los subencargados de hoy, según el estado del repositorio: Supabase para base de datos, autenticación y almacenamiento (región de la UE [R]); Vercel para alojar el sitio y la app web; Stripe para el cobro; un proveedor de correo; y un proveedor de modelo de lenguaje en la función `asistente` (N82).

## 3. Cómo lo hacen otros

| Proveedor | Qué hace | Fuente | Marca |
|---|---|---|---|
| Factorial | Se declara encargado de los datos del cliente «por cuenta del Cliente, como responsable». Remite a un acuerdo de tratamiento aparte, que no se pudo leer (R, por su política de privacidad). Su tope general de responsabilidad es de doce meses de cuotas y el cliente debe contratar sus propios seguros para lo que lo supere (11.4) | FAC 10.1 y 11.4 | V |
| Toggl | El dueño de la organización es responsable y Toggl encargado (13.2); las instrucciones del dueño prevalecen sobre las de otros usuarios (12.2). Los datos pertenecen a la organización | TOG 12.2 y 13.2 | V |
| Sesame | El tratamiento de la base de datos del cliente se rige por un contrato de encargo «contenido en estas condiciones» (11); no se entrenan modelos de IA con datos del cliente sin su consentimiento expreso | SES 11 | V |
| Kenjo | Las partes cumplen cada una su normativa; el contrato de encargo va como anexo 1 y forma parte del contrato (13.1) | KEN 13.1 | V |
| Zendesk | El cliente conserva la titularidad de sus datos y les da instrucciones; el DPA aplica a los datos personales del servicio (3.1 y 3.2) | ZEN 3.1 y 3.2 | V |
| Stripe | Es encargada en parte de su actividad y responsable independiente en otras (fraude, cumplimiento legal, mejora de producto) (2). Los subencargados están publicados y avisa con 30 días de antelación, con derecho de oposición razonado; si el cliente se opone, Stripe puede no prestar el servicio que dependa de ese subencargado (3.2). Tras la terminación, el cliente elige borrar o devolver (3.1.h). Entrega informes de auditoría una vez al año (3.1.g) | STR 2, 3.1 y 3.2 | V |
| Personio | Acuerdo de encargo propio con apartados de devolución y supresión y de responsabilidad | `hr.personio.de/hubfs/08-2023_Personio DPA_DE_Version 08-2023_final.pdf` | R |

**Qué se aprende.** Primero, los proveedores leídos separan el contrato principal del acuerdo de encargo; de los acuerdos de encargo no se leyó ninguno salvo el de Stripe, así que no consta si aplican al segundo el tope del primero (Factorial lo apunta en su anexo de Verifactu, R). Stripe, por su parte, dice que no responde de reclamaciones de interesados cuando siguió las instrucciones del cliente (3.4). Segundo, el aviso de nuevos subencargados con derecho de oposición es práctica corriente (Stripe, 30 días). Tercero, el mercado trata el contrato de encargo como parte integrante de las condiciones, sin firma manuscrita, lo que apoya el modelo de aceptación en pantalla de OpskrOn, pero eso es una constatación de práctica, no una conclusión jurídica.

## 4. Textos alternativos

Los textos siguientes sustituyen o completan las cláusulas 5, 14 y 15 de la plantilla 03. `[ ]` marca lo que el abogado o el propietario deben fijar.

### Versión A. Protectora de OpskrOn

> **Papeles.** La Empresa es responsable del tratamiento de los datos de sus personas trabajadoras y de las demás personas que registre en el Servicio. OpskrOn es su encargada. OpskrOn es responsable del tratamiento de los datos de contacto y de facturación de la persona que contrata, de los registros de seguridad de la plataforma y de las métricas técnicas del Servicio, únicamente para las finalidades de la cláusula [14].
>
> **Subencargados.** La Empresa autoriza con carácter general los subencargados de la lista vigente publicada en [dirección]. OpskrOn comunicará cambios en esa lista con [15] días de antelación. Si la Empresa se opone con razones de protección de datos dentro de ese plazo y las partes no hallan alternativa en [15] días, la Empresa podrá resolver el contrato sin más responsabilidad para OpskrOn que devolver la parte del precio ya pagado y no consumido.
>
> **Responsabilidad.** La responsabilidad de OpskrOn por el tratamiento como encargada se rige por el tope y las exclusiones del contrato de servicio. OpskrOn no responde de las sanciones ni de las reclamaciones derivadas de instrucciones de la Empresa ni de la falta de información o de base jurídica de la Empresa frente a sus personas trabajadoras. La Empresa mantendrá indemne a OpskrOn de las reclamaciones de terceros derivadas de ello.

**Riesgo que cubre.** Limita la exposición económica de OpskrOn al mismo tope que el servicio y traslada a la empresa la carga de informar y de fundamentar el tratamiento, que es lo que dicen los Términos actuales. **Riesgo que deja.** Un juez o la AEPD pueden no admitir que un encargado limite su responsabilidad frente a los interesados (artículo 82 del RGPD, NV, lo mira el abogado), y una cláusula de indemnidad tan amplia puede rechazarse como desproporcionada si el cliente no la negoció. Un cliente grande no la aceptará.

### Versión B. Equilibrada

> **Papeles.** Igual que la versión A y, además, OpskrOn describe en el anexo I qué datos trata por cuenta propia y se compromete a no usarlos para otras finalidades sin acuerdo escrito.
>
> **Subencargados.** Autorización general con lista pública y aviso de [30] días antes de incorporar o sustituir uno. La Empresa puede oponerse con razones fundadas dentro de ese plazo. Si OpskrOn no puede ofrecer el Servicio sin el nuevo subencargado, la Empresa podrá resolver sin penalización los módulos afectados y recibirá el reembolso proporcional del precio ya pagado. OpskrOn impone a cada subencargado las mismas obligaciones de este contrato y responde ante la Empresa de su incumplimiento.
>
> **Responsabilidad.** Cada parte responde de los daños que cause por incumplir este contrato o la normativa de protección de datos que le corresponde. La responsabilidad total de OpskrOn por incumplimientos de este contrato queda sujeta a un límite propio de [dos veces] las cantidades pagadas por la Empresa en los doce meses anteriores, separado del límite general del contrato de servicio, sin perjuicio de la responsabilidad que no pueda limitarse por ley. Ninguna parte limita su responsabilidad frente a las personas interesadas. Si una parte paga a una persona interesada una indemnización por una infracción de la otra, podrá reclamarle la parte que le corresponda.
>
> **Instrucciones.** La configuración que la Empresa fije en la herramienta y las peticiones que haga a través de las funciones del Servicio son instrucciones documentadas. OpskrOn avisará si una instrucción le parece contraria a la normativa de protección de datos.

**Riesgo que cubre.** Sigue el patrón de tope propio para datos que se ve en la práctica de otros proveedores y es más fácil de defender ante un cliente profesional. **Riesgo que deja.** El tope de dos veces las cuotas puede ser pequeño para un cliente que trate muchos datos con poca facturación; hay que definir con el abogado si hace falta un mínimo absoluto o un seguro.

### Versión C. Favorable al cliente

> **Papeles y subencargados.** Autorización específica: la Empresa aprueba la lista inicial de subencargados al firmar y OpskrOn solo puede añadir o sustituir uno con [60] días de preaviso y con el consentimiento de la Empresa, que no denegará sin motivo razonable. Si la Empresa lo deniega, puede resolver sin penalización.
>
> **Responsabilidad.** OpskrOn responde sin tope de las sanciones y las indemnizaciones que sufra la Empresa por una infracción de OpskrOn en su condición de encargada, y mantiene un seguro de responsabilidad civil que cubra riesgos de protección de datos por al menos [importe]. OpskrOn entregará el certificado del seguro a petición.
>
> **Auditoría.** La Empresa o un auditor que designe puede auditar a OpskrOn una vez al año y tras cualquier brecha, con [15] días de aviso.

**Riesgo que cubre.** Es la que mejor se parece a lo que pide un cliente grande o público y la que menos objeciones tendrá en una licitación. **Riesgo que deja.** Sin tope, un solo incidente puede superar con mucho el patrimonio de una empresa recién constituida con un solo fundador; la cláusula es inviable sin seguro y sin capital que la respalden.

## 5. Orientación provisional del equipo

La versión B para clientes profesionales, con la mejora de aceptar la versión C solo si el cliente la pide y OpskrOn tiene seguro. Esta orientación es provisional y la decide el abogado. Para el alta pública hay un asunto previo: publicar el texto en `/es/legal/encargo`, con su versión, y anotar en filas separadas la aceptación de las condiciones y la del encargo, o dejar de decir en la pantalla que se anotan por separado.

## 6. Preguntas para el abogado

1. **N76.** ¿Basta una aceptación en pantalla, registrada con su fecha y versión, como forma escrita del artículo 28.3 del RGPD? ¿Qué debe anotarse para acreditar quién aceptó y con qué capacidad, sobre todo en el caso de un autónomo, un equipo pequeño o una persona que da de alta a una empresa ajena?
2. **N77.** ¿Qué texto concreto debe ser el contrato que se acepta en el alta, con qué anexo de subencargados y quién lo mantiene cuando cambian?
3. ¿Puede un encargado limitar contractualmente su responsabilidad frente al responsable por infracciones del RGPD y frente a los interesados? ¿Cómo encaja el artículo 82.5 del RGPD (NV) con un tope?
4. ¿Es válida la autorización general de subencargados con aviso y derecho de oposición, o hace falta autorización específica cuando se tratan datos de personas trabajadoras? ¿Qué pasa si el subencargado cambia de país?
5. La cláusula 14 de la plantilla 03 declara que OpskrOn trata por cuenta propia métricas técnicas agregadas y registros de seguridad. ¿Es compatible con el artículo 28.10 del RGPD y con el artículo 33.2 de la LOPDGDD (ambos R, plantilla 03)? Ver cláusula 4 de esta carpeta.
6. ¿Cómo se refleja el papel de OpskrOn frente al administrador de grupo (N67) y frente al soporte de plataforma (N70) dentro del mismo contrato?
7. ¿Debe el contrato de encargo recoger la transferencia a Stripe y al proveedor del modelo de lenguaje, o cada uno tiene su propio acuerdo (N90, N82)?

## 7. Lo que no se pudo comprobar

El acuerdo de encargo de Factorial, Deputy, Zendesk, Sesame (su contrato de encargo está dentro de condiciones que no se leyeron en esa parte) y Kenjo (anexo 1) no se leyó. Los apartados citados de Stripe vienen de una lectura con herramienta. Los papeles de cada subencargado no se contrastaron con sus acuerdos públicos, salvo Stripe.
