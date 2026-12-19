# Cláusula 5. Soporte de plataforma con acceso autorizado por la empresa

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Marcas V, R y NV como en `README.md`.

## 1. Finalidad

Regular cómo puede el personal de OpskrOn ver datos de una empresa cliente para atender una incidencia. El diseño elegido por el propietario es más estricto que el del mercado: nadie de OpskrOn entra por iniciativa propia; entra solo con una sesión que abre y cierra el administrador de la empresa. La cláusula debe convertir ese mecanismo técnico en una instrucción documentada del responsable (artículo 28.3.a del RGPD, R), dejar claro qué pasa cuando la empresa no abre la sesión y repartir la responsabilidad.

## 2. Qué hace el producto hoy

* El administrador de la empresa abre la sesión con segundo factor reciente y con un motivo de 10 a 500 caracteres, por una duración de 1 a 8 horas y hasta 20 sesiones al día. El superadministrador de la plataforma no puede abrirla: recibe un rechazo con el detalle `consentimiento_empresa` [V en D-100, `20270117000100_funciones_grupo_y_soporte.sql`, 353 comprobaciones y 32 mutantes detectados; NV con un servicio alojado].
* Cada apertura, cierre y lectura queda anotada en la cadena de la empresa; el resumen que ve el agente devuelve cinco campos; la empresa lista sus sesiones; los agentes elegibles se registran en una tabla de solo inserción (`plataforma.agente_soporte`, N85) [V en D-100 y D-104].
* El texto informativo a las personas trabajadoras dice que OpskrOn accede a los datos de una empresa solo para prestarle el servicio y, para dar soporte, solo con una sesión que abre y cierra la propia empresa y que queda registrada (`src/privacidad/textos.ts`, línea 237) [V en el código].
* Una cuenta sin empresa puede aceptar una invitación de administrador de grupo con un perfil limitado: no tiene acceso de soporte [V en D-104].
* No existe acceso de emergencia por parte de OpskrOn. Si la empresa no abre una sesión, el soporte no puede ver datos [V en D-100].

## 3. Cómo lo hacen otros

| Proveedor | Qué regula | Fuente | Marca |
|---|---|---|---|
| Sesame | Durante toda la prestación el cliente autoriza al personal de Sesame, **previa petición suya**, a acceder a las cuentas de los usuarios o del cliente para resolver dudas o incidencias (7). Soporte por formulario y chat en horario laboral. El 98 por ciento de disponibilidad se promete con esfuerzos razonables | https://legal.sesamehr.com/wp-content/uploads/2026/07/EN-General-Terms-and-Conditions_Updated.docx.pdf | V |
| Deputy | El cliente concede a Deputy acceso a los datos del cliente y a la instalación del cliente durante la suscripción, incluso remoto, para prestar soporte estándar y vigilar el uso lícito; debe hacer lo que Deputy pida razonablemente para permitirlo (2.1) | https://www.deputy.com/terms/subscription-agreement | V |
| Zendesk | No tiene cláusula específica de acceso del personal de soporte a la cuenta; el soporte estándar se describe en la documentación y el soporte mejorado o los niveles de servicio se aplican solo si se compran (1.4) | https://www.zendesk.com/company/agreements-and-terms/main-services-agreement/ | V |
| Factorial | En lo leído no hay cláusula de acceso del soporte; solo la obligación de notificar accesos no autorizados (4.4, 7.6) y que el onboarding es orientación y no servicio técnico (2.6) | https://factorial.es/terminos-condiciones | V |
| Kenjo | En lo leído no aparece una cláusula de acceso del soporte | https://hr.kenjo.io/hubfs/offer/gtc/hp/Kenjo_ES_CGC_current.pdf | V (sobre lo leído) |
| Stripe | Entrega informes de auditoría y, una vez al año, cuestionarios de seguridad (3.1.g) | https://stripe.com/legal/dpa | V |

**Qué se aprende.** Los proveedores leídos prevén acceso del soporte como parte del servicio y lo cubren con una autorización general (Deputy, durante toda la suscripción) o con una autorización «previa petición» (Sesame). OpskrOn está por encima del estándar en control: sesión por solicitud, motivo escrito, duración limitada y rastro inmutable. Eso es una ventaja contractual, pero también significa que un cliente que no abra la sesión no recibirá ayuda sobre datos, y esa consecuencia debe estar escrita.

## 4. Textos alternativos

### Versión A. Protectora de OpskrOn

> **Acceso de soporte.** OpskrOn solo accederá a los datos de la Empresa para prestar soporte cuando un administrador de la Empresa abra una sesión de soporte desde el Servicio, con el motivo y la duración que elija. Esa apertura constituye una instrucción documentada de la Empresa para el tratamiento necesario para resolver la incidencia descrita en el motivo. La sesión se cierra automáticamente al vencer la duración o por decisión de la Empresa.
>
> **Sin sesión, sin acceso.** Si la Empresa no abre una sesión, OpskrOn no podrá diagnosticar incidencias que dependan de ver datos y no responderá de los retrasos que resulten. Los plazos de respuesta se suspenden mientras la Empresa no abra la sesión.
>
> **Registro.** OpskrOn conserva el registro de las sesiones y de lo consultado durante [cuatro] años, para auditoría y para atender reclamaciones.

**Riesgo que cubre.** Convierte la apertura de la sesión en una instrucción documentada y suspende los plazos si la empresa no coopera, lo que protege a OpskrOn frente a reclamaciones por incidencias lentas. **Riesgo que deja.** No cubre la información a trabajadores ni a representantes, y puede entenderse como un traslado del riesgo de falta de soporte al cliente.

### Versión B. Equilibrada

> Igual que A, con estos añadidos.
>
> **Alcance mínimo.** Durante la sesión, el personal autorizado de OpskrOn solo verá los datos estrictamente necesarios para la incidencia, no los copiará ni los extraerá fuera del Servicio y no los usará para otra finalidad. OpskrOn mantendrá una lista de personas autorizadas, sujetas a un deber de confidencialidad, y la facilitará a la Empresa a petición.
>
> **Transparencia.** La Empresa puede ver en el Servicio, en cualquier momento, cada sesión abierta, su motivo, su duración, la persona de OpskrOn que accedió y cada lectura realizada. OpskrOn avisará a la Empresa si detecta cualquier acceso fuera de una sesión autorizada.
>
> **Información a las personas trabajadoras.** OpskrOn facilita a la Empresa el texto informativo sobre este acceso para que lo incluya en la información que da a su plantilla, y la Empresa es responsable de entregarla.
>
> **Soporte urgente.** Si la Empresa necesita atención urgente y su administrador no puede abrir la sesión, designará una segunda persona administradora; OpskrOn no usará ningún otro medio de acceso.

**Riesgo que cubre.** Cubre las expectativas razonables de un cliente profesional y da base a la respuesta que debe darse a un inspector o a una persona trabajadora que pregunte quién ve sus datos. **Riesgo que deja.** Si el abogado concluye que hay que informar a la representación legal de la plantilla (N88), la cláusula debe recogerlo. La figura de la segunda persona administradora puede ser imposible para autónomos y microempresas (un solo administrador), por lo que se necesita una alternativa.

### Versión C. Favorable al cliente

> Igual que B, y además: cada sesión requiere el acuerdo previo de dos administradores de la Empresa cuando esta tenga dos o más; OpskrOn notifica a la persona delegada de protección de datos o al contacto de privacidad designado de cada apertura, en el momento; la Empresa puede revocar la sesión en cualquier momento y OpskrOn perderá el acceso de forma inmediata; las personas de OpskrOn que accedan están identificadas por su nombre y la Empresa puede vetarlas; OpskrOn paga una penalización de [importe] por cada acceso fuera de sesión; y el soporte presta sus servicios dentro de la Unión Europea [R, proveedor].

**Riesgo que cubre.** Es la que mejor responde a un cliente público o con representación sindical fuerte. **Riesgo que deja.** Añade fricción y coste a cada incidencia; con un solo fundador, un veto a su personal es un riesgo de continuidad. Una penalización por cada acceso fuera de sesión es difícil de justificar si el diseño impide técnicamente que ocurra (NV).

## 5. Orientación provisional del equipo

La versión B. El texto debe presentar el control de sesión como una garantía de la empresa y no como un límite del servicio, y debe aclarar que los plazos de atención no corren sin sesión. Hay que acordar con el propietario un canal alternativo de soporte para incidencias que no dependen de datos (estado del servicio, facturación, errores de la aplicación sin datos personales).

## 6. Preguntas para el abogado

1. **N70.** ¿Es suficiente el acceso de soporte abierto por el administrador, con motivo, duración, límite diario y rastro en la cadena, para cumplir las instrucciones documentadas del responsable y las medidas del artículo 32 del RGPD? ¿Es una instrucción documentada la apertura de la sesión por el administrador?
2. ¿Hay que informar a las personas trabajadoras y a su representación del acceso del soporte, y con qué contenido (N88)?
3. ¿Quién responde si el administrador que abre la sesión actúa sin autorización de la empresa (por ejemplo, un administrador desleal)? ¿Y si el propio administrador es una persona afectada por la incidencia?
4. ¿Cómo debe tratarse a las personas de OpskrOn que acceden (confidencialidad, formación, acuerdo de personal)? **N85:** ¿qué información y retención corresponden a los datos del propio personal de soporte que se guardan en el registro de agentes?
5. ¿Puede OpskrOn suspender los plazos de atención mientras la empresa no abre sesión sin que se considere una limitación abusiva en un contrato con autónomos o consumidores (N91)?
6. ¿Es necesario un acceso de emergencia de OpskrOn en caso de brecha de seguridad o de incidente grave, y cómo se documentaría?

## 7. Lo que no se pudo comprobar

No se leyó el acuerdo de encargo de ningún proveedor sobre acceso del personal. No hay dictamen sobre si la sesión del administrador es una instrucción documentada. Las funciones de soporte y de auditoría se probaron en un entorno local con datos simulados; no se probaron contra el servicio alojado, y `docs/ESTADO_REAL_19-12-2026.md` advierte de que algunas pantallas dependían de funciones que se cerraron más tarde (D-UI-11, D-100, D-104).
