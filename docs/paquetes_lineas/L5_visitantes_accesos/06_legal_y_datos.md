# L5, marco legal y de datos

Este documento marca y resume, con la fuente y la marca de confianza, lo que afecta a L5. **No es asesoramiento jurídico.** Los textos de las normas se leyeron en fuentes oficiales cuando se indica **V**. Todo lo demás es **R** o **NV** y un abogado en España debe revisarlo antes de usar ninguna cláusula, plantilla o texto de cartel de este paquete (CLAUDE.md, sección 9, y plan de negocio, requisitos previos del primer cliente, **R** interno).

## 1. Cómo se leyeron las fuentes

* **Reglamento (UE) 2016/679 (RGPD):** texto en castellano leído en el BOE, ficha DOUE-L-2016-80807, el 21 de noviembre de 2026. EUR-Lex devolvió respuesta vacía desde este entorno.
* **Ley Orgánica 3/2018 (LOPDGDD):** texto consolidado leído en el BOE, BOE-A-2018-16673.
* **Ley 31/1995 de prevención de riesgos laborales:** artículos 24 y 28 leídos en el BOE (BOE-A-1995-24292).
* **Real Decreto 171/2004 de coordinación de actividades empresariales:** artículos 4 y 7 leídos en el BOE (BOE-A-2004-1848), a partir de la copia de la auditoría.
* **Texto refundido de la Ley General de la Seguridad Social:** artículo 139 leído en el BOE (BOE-A-2015-11724).
* **Texto refundido de la Ley sobre Infracciones y Sanciones en el Orden Social (LISOS):** artículo 22 leído en la copia de la auditoría.
* **No leído:** el reglamento general sobre inscripción de empresas y afiliación, la Ley 14/1994 de empresas de trabajo temporal, las guías y modelos de cartel de la AEPD, las directrices del CEPD, el Estatuto de los Trabajadores y los convenios. Se marcan **NV**.

## 2. Protección de datos de visitantes

### 2.1 Quién es quién

* **El cliente es el responsable del tratamiento** de los datos de sus visitantes y de sus sustitutos, y **OpskrOn es el encargado**, con contrato de encargo (modelo del plan de negocio y de la auditoría D, **R** interno). El artículo 28 del RGPD no se ha leído (**NV**).
* OpskrOn puede actuar como responsable de sus propios tratamientos (registros técnicos, métricas de producto, gestión de cuentas de administradores). Hay que decidir y separar esos tratamientos (auditoría D, **R** interno).
* Los visitantes son terceros sin relación laboral con el cliente, y sus datos los obtiene el cliente del propio visitante, o del anfitrión que lo preregistra, que obtiene el dato de otra fuente.

### 2.2 Principios aplicables (RGPD artículo 5, **V**)

El texto leído exige tratamiento lícito, leal y transparente, fines determinados y explícitos, minimización («adecuados, pertinentes y limitados a lo necesario»), exactitud, limitación del plazo de conservación («no más tiempo del necesario»), integridad y confidencialidad, y responsabilidad proactiva del responsable. La minimización y la limitación del plazo son el origen de las decisiones de producto de L5: nombre declarado por defecto, documento exhibido sin copia, retención de 30 días y borrado programado.

### 2.3 Base jurídica

El artículo 6.1 del RGPD (**V**) enumera las bases: consentimiento, ejecución de un contrato o medidas precontractuales, obligación legal, intereses vitales, misión de interés público y interés legítimo del responsable o de un tercero, siempre que no prevalezcan los intereses o derechos y libertades del interesado. Para L5 el análisis propuesto es:

| Tratamiento | Base que el cliente podría invocar | Marca |
|---|---|---|
| Registro de visita con fin de seguridad y control de acceso | Interés legítimo del cliente, con ponderación documentada | **NV**, decisión del cliente y su abogado |
| Visita de un contratista con contrato vigente | Ejecución del contrato o interés legítimo | **NV** |
| Recuento en una evacuación | Intereses vitales de las personas presentes, o interés legítimo | **NV** |
| Fotografía opcional del visitante | Consentimiento o interés legítimo según el caso | **NV** |
| Datos del sustituto | Relación laboral o contractual del cliente con esa persona | **NV** |

OpskrOn no elige la base por el cliente. La plantilla del kit incluye una ponderación de interés legítimo en blanco, para que el cliente la complete (**NV**).

### 2.4 Información al interesado

* **Cuando los datos los da el propio visitante,** el artículo 11 de la LOPDGDD (**V**) permite dar la información básica en una primera capa, con la identidad del responsable, la finalidad y la posibilidad de ejercer los derechos de los artículos 15 a 22 del RGPD, e indicar una dirección electrónica o medio para acceder al resto de la información. Esa es la estructura del aviso del quiosco.
* **Cuando los datos no los da el interesado,** el artículo 14 del RGPD (**V**) exige informar de la identidad del responsable, los fines y la base jurídica, las categorías de datos, los destinatarios, el plazo de conservación, los derechos, la fuente de los datos y la existencia de decisiones automatizadas. El plazo para hacerlo es «dentro de un plazo razonable y a más tardar dentro de un mes», o en la primera comunicación si los datos se usan para comunicarse con la persona. **Esto afecta a dos casos de L5:** el visitante preregistrado por un anfitrión y el sustituto cuyos datos introduce un administrador. En ambos, la invitación o la pantalla de activación incluye el aviso. Las excepciones del apartado 5 del artículo 14 no se han leído (**NV**).
* **Cartelería.** El artículo 22.4 de la LOPDGDD (**V**) regula el dispositivo informativo de videovigilancia, con identificación de la existencia del tratamiento, del responsable y de la posibilidad de ejercer derechos, y permite incluir un código de conexión o dirección de internet. Es una norma de videovigilancia, no de registro de visitas. Por analogía, el cartel de L5 podría contener esos tres elementos y un código QR a la segunda capa. El modelo de cartel de la AEPD no se ha leído (**NV**). Si el cliente tiene cámaras, su cartel es independiente.

### 2.5 Derechos

El artículo 15 del RGPD (**V**) da al interesado derecho a saber si se tratan sus datos y a acceder a ellos, a conocer fines, categorías, destinatarios, plazo y origen, y a reclamar ante la autoridad de control. El artículo 17 (**V**) da derecho de supresión sin dilación indebida, entre otros casos cuando los datos ya no son necesarios, y el apartado 3.b excluye la supresión cuando el tratamiento es necesario para cumplir una obligación legal. L5 ofrece al administrador las herramientas de exportación y borrado, y la verificación de la identidad del solicitante es manual. El plazo de respuesta del artículo 12 no se ha leído (**NV**).

### 2.6 Seguridad, diseño y brechas

* **Artículo 32 (V):** medidas apropiadas al riesgo, incluyendo seudonimización, cifrado, confidencialidad, integridad, disponibilidad y resiliencia, y capacidad de restaurar el acceso.
* **Artículo 25 (V):** protección de datos desde el diseño y por defecto, con la seudonimización y la minimización como ejemplos. Es el fundamento de los valores por defecto de L5.
* **Artículo 33 (V):** notificación de la violación a la autoridad de control sin dilación indebida y, de ser posible, a más tardar 72 horas después de tener constancia. La obligación es del responsable. El plazo de aviso del encargado al responsable no se ha leído en el texto (**NV**).
* **Artículo 35 (V):** evaluación de impacto cuando sea probable un alto riesgo. Entre los casos del apartado 3 figura el tratamiento a gran escala de categorías especiales. Si un cliente trata en L5 a menores, a pacientes o a visitantes de zonas de seguridad, debe valorar esta evaluación antes de activar la línea. La lista de tratamientos de la AEPD no se ha leído (**NV**).

### 2.7 Decisiones automatizadas

Las alertas de L5 son para revisión humana. El artículo 22 del RGPD no se ha leído en esta sesión (**NV**). La auditoría D lo señala para la puntuación de confianza. Ninguna consecuencia sobre una persona depende solo de una alerta de L5.

### 2.8 Biometría y fotografía

El artículo 9.1 del RGPD (**V**) prohíbe, salvo excepciones del apartado 2, el tratamiento de datos biométricos dirigidos a identificar de manera unívoca a una persona física, y de datos de salud, entre otras categorías. Cuándo una fotografía pasa a ser dato biométrico depende de si se somete a un tratamiento técnico específico, un matiz que no se ha leído en fuente oficial (**NV**). La guía de la AEPD sobre biometría en el control de presencia fue anulada por la Audiencia Nacional por razones formales, sin valorar el fondo (**V** en el modelo de presencia, **NV** según la auditoría D, que no pudo reverificarlo). Los principios del RGPD siguen vigentes. La postura de OpskrOn para L5 es no ofrecer reconocimiento facial y dejar la fotografía desactivada por defecto.

## 3. Conservación

| Dato | Plazo propuesto por OpskrOn (NV) | Apoyo |
|---|---|---|
| Datos identificativos del visitante | 30 días tras la salida | No hay plazo legal general localizado. Un registro de una administración autonómica fija 30 días para visitantes de su edificio (**R**). El artículo 22.3 de la LOPDGDD fija un máximo de un mes para imágenes de videovigilancia (**V**), por analogía. |
| Contacto de preregistro | 24 horas tras la visita | Minimización (artículo 5.1.c y e, **V**). |
| Eventos de L5 en el libro | Sin datos personales: referencias y compromisos | Apartado 8 de `03_datos_y_seguridad.md`. |
| Fichajes del sustituto | Los del registro de jornada de L1, cuatro años según el plan | **R** interno. El texto del artículo 34.9 del Estatuto de los Trabajadores no se ha leído (**NV**). |
| Contacto de entrega de SMS | Retención corta, por definir | **NV**. |
| Registro de lecturas y de acciones de administración | Plazo por definir con el abogado | **NV**. Es un dato de personal del cliente y de OpskrOn. |

Excepciones: si el cliente declara una incidencia o reclamación, puede congelar el registro de una visita con motivo. El artículo 22.3 de la LOPDGDD (**V**) contempla conservar más tiempo para acreditar actos contra personas, bienes o instalaciones. El alcance del bloqueo del artículo 32 de la LOPDGDD no se ha leído (**NV**). Hay sectores con obligaciones propias de registro de accesos, como la obra o la seguridad privada, que no se han investigado (**NV**).

## 4. Prevención de riesgos laborales

* **Cooperación entre empresas.** El artículo 24 de la Ley 31/1995 (**V**) obliga a cooperar a las empresas cuyos trabajadores desarrollan actividades en un mismo centro. El empresario titular del centro debe adoptar medidas para que los demás empresarios reciban información e instrucciones sobre los riesgos y las medidas de emergencia (apartado 2). Quien contrata o subcontrata obras o servicios de su propia actividad en sus centros debe vigilar el cumplimiento de la normativa por los contratistas (apartado 3).
* **Coordinación.** El Real Decreto 171/2004 (**V**, artículos 4 y 7) extiende el deber de cooperación a todas las empresas y autónomos concurrentes, existan o no relaciones jurídicas entre ellos. La información debe ser suficiente y darse antes del inicio de las actividades, y por escrito cuando los riesgos sean graves o muy graves. El empresario titular debe informar a los demás de los riesgos propios del centro y de las medidas de emergencia.
* **Trabajadores temporales.** El artículo 28 de la Ley 31/1995 (**V**) establece que los trabajadores con relaciones temporales o de duración determinada, y los contratados por empresas de trabajo temporal, disfrutan del mismo nivel de protección en seguridad y salud que los demás, y que el empresario debe garantizar que, antes de iniciar su actividad, reciban información sobre los riesgos a los que van a estar expuestos y la formación suficiente y adecuada al puesto.
* **Qué implica para los pases a sustitutos.** Un sustituto con un pase de unas horas es un trabajador que va a ejercer una actividad en un centro y entra en el ámbito de los artículos citados, **de manera que la formación y la información previas son responsabilidad del empresario del cliente, y un pase no las sustituye** (conclusión de producto sobre textos leídos, **NV** en cuanto a su aplicación a cada tipo de relación). L5 ofrece el soporte técnico de requisitos previos: registra la entrega de la información y exige la confirmación del sustituto, nada más. No verifica contenido ni formación.
* **OpskrOn como empresa concurrente.** Cuando OpskrOn instala equipos en centros del cliente con su personal o con instaladores, puede ser empresa concurrente y debe cumplir la coordinación (auditoría D, **V** para el artículo 24 y **V** ahora para los artículos 4 y 7 del real decreto). La guía de instalación del modelo C deja este punto pendiente.
* **Otras obligaciones preventivas** (evaluación de riesgos del puesto, vigilancia de la salud, formación según el artículo 19, planes de emergencia): no leídas (**NV**).
* **Evacuación.** El plan de emergencia y su alcance son del cliente. L5 es una ayuda de recuento. La normativa específica de planes de autoprotección y evacuación no se ha investigado (**NV**).

## 5. Seguridad Social de los sustitutos

* **Obligación de alta.** El artículo 139.1 de la LGSS (**V**) obliga a los empresarios a solicitar la afiliación al sistema de los trabajadores que ingresen a su servicio y a comunicar su ingreso y cese para el alta y la baja en el Régimen General.
* **Infracción.** El artículo 22 de la LISOS (**V**), apartado 2, tipifica como grave no solicitar, en tiempo y forma, la afiliación inicial o el alta de los trabajadores que ingresen al servicio del empresario, considerando una infracción por cada trabajador afectado. La cuantía de la sanción en vigor no se ha leído y no se cita aquí (**NV**). La copia de la ley consultada contenía las cuantías originales en pesetas y su conversión, y puede no reflejar las revisiones posteriores.
* **Momento del alta.** Que el alta deba solicitarse antes del inicio de la prestación del servicio es un criterio general que no se ha leído en el reglamento de afiliación (**NV**). La auditoría D lo marca como omisión de fondo (**NV**).
* **Tipos de relación del sustituto.** La relación puede ser un empleado propio de otra sede, una contratación directa, un trabajador de una empresa de trabajo temporal, un empleado de una subcontrata o un autónomo. Las consecuencias en alta y cotización son distintas para cada una y no se han analizado (**NV**), por lo que el campo «relación con el cliente» del pase es informativo y lo declara el cliente.
* **Implicación de producto.** Un pase de 1 a 24 horas permite que alguien acceda y fiche en cuestión de minutos desde su emisión. Eso puede facilitar que se empiece a trabajar antes de formalizar el alta (**R** interno, auditoría D). L5 no puede ni debe verificarlo. La mitigación del diseño es la atestación del administrador antes de emitir, el texto de uso aceptable en los Términos, el límite de 24 horas, el registro inmutable de quién autorizó y un informe de recurrencia por persona que el cliente puede revisar. Un abogado laboral debe validar que esa mitigación basta para que OpskrOn no figure como instrumento, y si hace falta algo más (decisión abierta 10).

## 6. Responsabilidad del cliente y Términos de Servicio

CLAUDE.md, sección 6, establece que los Términos de Servicio fijan que OpskrOn es un proveedor de herramientas de trazabilidad y que la responsabilidad laboral y legal de contrataciones y suplencias recae en la empresa cliente, y que la aceptación se registra por tenant. Contenido que el abogado debería valorar para L5 (propuesta, **NV**):

1. Definición del servicio como herramienta de registro y trazabilidad, sin control de puertas ni verificación laboral.
2. Responsabilidad del cliente sobre las contrataciones, las altas, las cotizaciones, la formación preventiva y la información a trabajadores y visitantes.
3. Atestaciones obligatorias en la emisión de pases y su valor como declaración del cliente.
4. Política de uso aceptable: prohibición de usar los pases para trabajo sin alta y de recoger datos excesivos de visitantes.
5. Derecho de suspensión del servicio ante un uso abusivo, y qué se conserva como prueba.
6. Contrato de encargo del tratamiento con subencargados, transferencias, plazos de aviso de brechas y asistencia en derechos.
7. Limitación de responsabilidad conforme a la normativa de condiciones generales de la contratación (Ley 7/1998, **R** interno, la auditoría D señala que no se puede excluir el dolo, **NV**).
8. Aceptación por tenant con versión, quién aceptó y cuándo, y efecto de una versión nueva.
9. Cláusulas de salida, portabilidad y borrado (Reglamento de Datos, **V** en fechas y **NV** en alcance).

Un límite honesto: aunque los Términos trasladen la responsabilidad, no impiden que un tercero, por ejemplo una autoridad, pregunte a OpskrOn. El diseño debe limitar lo que OpskrOn conserva sobre los sustitutos y aun así permitir demostrar quién autorizó cada pase.

## 7. Otras normas que rozan L5

| Norma | Relación con L5 | Marca |
|---|---|---|
| Reglamento de Ciberresiliencia (UE) 2024/2847, artículo 14 | Notificación de vulnerabilidades explotadas desde el 11 de septiembre de 2026, con alcance sobre el software de OpskrOn sin determinar | Fechas **V** (informe D), alcance **NV** |
| Reglamento de Datos (UE) 2023/2854 | Cambio de proveedor y acceso a datos de terminales conectados | Fechas **V** (informe D), alcance **NV** |
| Reglamento de IA (UE) 2024/1689 con el ómnibus 2026/1744 | L5 no incorpora reconocimiento facial ni inferencia de emociones. Las reglas de anomalía no puntúan a visitantes | Fechas **V**, clasificación **NV** |
| Ley de Servicios de la Sociedad de la Información | Correos de invitación. Probablemente transaccionales y no comerciales | **NV** |
| Seguridad privada (Ley 5/2014) | Si un cliente usa L5 como recepción de un servicio de vigilancia, hay que confirmar que OpskrOn no presta ese servicio | **NV**, auditoría D |
| Transferencias internacionales (RGPD, capítulo V) | Proveedor de SMS, de correo y de sellado de tiempo: país y mecanismo | **NV**, auditoría D |
| Servicios de telecomunicaciones | Posible exigencia si OpskrOn revende conectividad con terminales | **NV** |

## 9. Qué debe revisar un abogado

Antes del primer cliente de pago con L5:

1. Redacción de los Términos, del contrato de encargo y de la política de uso aceptable con las cláusulas del apartado 6.
2. Si la mitigación del apartado 5 basta para no ser instrumento de trabajo sin alta, y la actuación de OpskrOn ante un uso abusivo.
3. Base jurídica por defecto de la plantilla y modelo de ponderación del interés legítimo.
4. Texto del aviso en dos capas, del aviso del sustituto, del cartel y de la invitación.
5. Plazo de conservación por defecto y excepciones por sector (obra, seguridad privada, sanidad).
6. Si el compromiso con la clave destruida deja de ser dato personal y si el borrado criptográfico cumple el artículo 17 (decisión abierta 4).
7. Si OpskrOn necesita delegado de protección de datos y registro de actividades como encargado.
8. Alcance de la obligación de evaluación de impacto para el cliente, por sector, y el contenido de la plantilla.
9. Encaje de la fotografía opcional y de la política de no ofrecer reconocimiento.
10. Efecto de los pases sobre la prevención de riesgos (formación e información previas) y sobre la coordinación entre empresas, también cuando OpskrOn instala.
11. Transferencias y subencargados, incluido el proveedor de SMS.
12. Cómo y cuándo se avisa de una brecha al cliente y qué plazo contractual es compatible con el artículo 33.
13. Cualquier cláusula de responsabilidad, seguro de responsabilidad civil y de ciberriesgo.
