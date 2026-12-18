# L6: legal y datos

Versión 0.2, 24 de noviembre de 2026. **Este documento no es asesoramiento legal.** Solo marca y resume lo encontrado con su fuente y su grado de confianza, y enumera lo que debe revisar un abogado en España, un técnico de prevención y un asegurador antes de activar L6. Marcas: **V** leído en texto oficial durante esta preparación, **R** fuente secundaria, **NV** sin verificar. Las citas literales se limitan a lo imprescindible. Todo texto consolidado se leyó del BOE por su API de datos abiertos, y la Directiva 2024/2853 de la copia en español de la auditoría previa. Los textos consolidados mezclan versiones y pueden haber cambiado después.

## 1. Mapa de normas

| Norma | Qué dice según la fuente | Marca | Por qué importa a L6 |
|---|---|---|---|
| Ley 5/2014 de Seguridad Privada, art. 5.1.g | Es actividad de seguridad privada «la explotación de centrales para la conexión, recepción, verificación y, en su caso, respuesta y transmisión de las señales de alarma, así como la monitorización de cualesquiera señales de dispositivos auxiliares para la seguridad de personas, de bienes muebles o inmuebles o de cumplimiento de medidas impuestas, y la comunicación a las Fuerzas y Cuerpos de Seguridad» | **V** (BOE-A-2014-3649) | La redacción de «monitorización de señales de dispositivos auxiliares para la seguridad de personas» es amplia. Debe un abogado decir si recibir un SOS y avisar a personas designadas por el cliente cae dentro |
| Ley 5/2014, art. 5.2 | Las actividades de las letras a) a g) solo pueden prestarlas empresas de seguridad privada | **V** | OpskrOn no es empresa de seguridad privada |
| Ley 5/2014, art. 5.3 | Las entidades pueden constituir, con autorización previa, centrales de alarmas de uso propio para señales de sistemas instalados en bienes de su titularidad, sin dar servicio a terceros | **V** | Un cliente que atiende alertas con su propio personal podría plantear si necesita autorización. No está claro si un dispositivo de trabajador entra en «bienes de su titularidad». Pregunta abierta |
| Ley 5/2014, art. 5.1.f | La instalación y el mantenimiento de sistemas conectados a centrales de alarmas son actividad de seguridad privada | **V** | Aplica si OpskrOn instalara un pulsador conectado a una central |
| Ley 5/2014, art. 6.1.b y c | Quedan fuera de la ley la venta de equipos técnicos de seguridad electrónica no conectados a centrales, y la conexión a centrales de «alarmas de tipo técnico o asistencial» | **V** | La venta de equipos sin conexión a central queda fuera. Si un SOS de trabajador es una alarma «asistencial» es una duda de calificación **NV** |
| Ley 5/2014, art. 47 | Los servicios de gestión de alarmas consisten en recepción, verificación no personal y transmisión a las Fuerzas y Cuerpos. La respuesta la prestan vigilantes | **V** | Define lo que L6 no hace: no verifica ni transmite a la Policía |
| Ley 5/2014, arts. 57 y 59 | Contienen infracciones de empresas de seguridad (entre ellas, no transmitir alarmas reales o comunicar falsas alarmas por negligencia o falta de verificación) y de usuarios (uso de aparatos de alarma no homologados que puedan causar grave daño) | **V** para la existencia del texto. Calificación y aplicación a OpskrOn **NV** | Muestra el nivel de exposición si L6 se considerara central o sistema de alarma |
| Ley 31/1995 de Prevención de Riesgos Laborales, art. 14 | Derecho a una protección eficaz. Deber del empresario de garantizar la seguridad y la salud «en todos los aspectos relacionados con el trabajo». El recurso a servicios externos «complementará» las acciones del empresario «sin que por ello le eximan del cumplimiento de su deber». El coste de las medidas «no deberá recaer en modo alguno sobre los trabajadores» | **V** (BOE-A-1995-24292) | L6 no desplaza la responsabilidad del cliente, y el coste no puede trasladarse al trabajador (móvil y datos) |
| Ley 31/1995, art. 20 | El empresario debe analizar las posibles situaciones de emergencia y adoptar medidas de primeros auxilios, lucha contra incendios y evacuación, y organizar las relaciones con servicios externos «de forma que quede garantizada la rapidez y eficacia de las mismas» | **V** | Es el encaje de la respuesta a una alerta. Corresponde al cliente |
| Ley 31/1995, art. 24 | Cooperación y coordinación entre empresas que concurren en un mismo centro | **V** | Aplica a OpskrOn si instala en un centro del cliente, según la auditoría D. Alcance concreto del RD 171/2004 **NV** (el art. 4 del real decreto se leyó en la auditoría C como **V**) |
| Ley 31/1995, ausencia de «solitario» y «aislado» | El texto consolidado descargado no contiene esas palabras | **V** (búsqueda sobre el texto) | La obligación específica sobre trabajo solitario se deriva de preceptos generales o de otra norma que no se leyó. Encargo a un técnico de prevención |
| Directiva (UE) 2024/2853, art. 4.1 | «Producto» es cualquier bien mueble, incluso incorporado o interconectado, e incluye «los programas informáticos» | **V** | El software de L6 y el hardware, si lo hubiera, son producto. Si un servicio alojado cuenta como «programa informático» es cuestión del abogado: la lectura secundaria dice que el software es producto sea cual sea el modo de suministro **[R, Cleary Gottlieb]** |
| Directiva 2024/2853, art. 6 | La indemnización cubre muerte o lesiones corporales, incluidos daños a la salud psicológica reconocidos médicamente | **V** | L6 es la línea donde un fallo puede producir esos daños |
| Directiva 2024/2853, art. 7.2.i | Entre las circunstancias para valorar el carácter defectuoso figura, para un producto «cuya finalidad sea precisamente evitar daños», «el eventual incumplimiento de dicha finalidad» | **V** | Una alerta no entregada podría considerarse incumplir la finalidad de un producto de seguridad. Es el punto jurídico más sensible de L6 |
| Directiva 2024/2853, art. 7.2.a, f, h | Entre las circunstancias figuran la presentación, el etiquetado y las instrucciones; los requisitos de ciberseguridad pertinentes para la seguridad; y las necesidades del grupo de usuarios | **V** | La comunicación comercial y la documentación forman parte de la valoración del defecto, de ahí el lenguaje prohibido |
| Directiva 2024/2853, art. 15 | La responsabilidad no puede estar «limitada o excluida, en relación con la persona perjudicada, por una disposición contractual o por el Derecho nacional» | **V** | Una cláusula de exclusión entre OpskrOn y el cliente no protege frente al trabajador lesionado. La distribución del coste entre ambos queda para recursos y seguros |
| Directiva 2024/2853, arts. 16 y 17 | Prescripción de tres años desde el conocimiento del daño, del defecto y del responsable. Caducidad de diez años desde la puesta en servicio, o veinticinco por lesión corporal latente | **V** | Marca la duración razonable de conservación de evidencia propia |
| Directiva 2024/2853, art. 22 y fecha de aplicación | Los Estados miembros ponen en vigor las normas a más tardar el 9 de diciembre de 2026. Aplica a productos introducidos o puestos en servicio después de esa fecha | **V** para el art. 22. Aplicación temporal **V según la auditoría D**. Transposición en España **NV** | Cualquier L6 que se active ya cae dentro. Hay que leer la norma española |
| Real Decreto 188/2016, arts. 2 y 13 | Define equipo radioeléctrico y fabricante. Un importador o distribuidor que comercializa con su nombre o marca pasa a ser fabricante | **V** (BOE-A-2016-4444) | Un pulsador es un equipo radioeléctrico si emite ondas intencionadamente. Con marca propia, OpskrOn sería fabricante |
| Real Decreto 188/2016, art. 3.3.g | Posibles requisitos delegados de compatibilidad con funciones que garanticen el acceso a servicios de emergencia, según categorías que se publican | **V** para el texto, clases afectadas **NV** | Si algún pulsador llega a necesitar acceso a servicios de emergencia, esta norma puede imponer requisitos |
| RED, Reglamento Delegado 2022/30 de ciberseguridad | Se aplica a equipos conectados hasta el 10 de diciembre de 2027 y lo deroga el Reglamento Delegado 2026/339 con efectos desde el 11 de diciembre de 2027 | **V** para la derogación, **R** para la aplicación desde 2025 (auditoría D) | Un pulsador de marca propia conectado ya estaría afectado |
| Reglamento (UE) 2024/2847 (ciberresiliencia), art. 14 | Notificación de vulnerabilidades explotadas e incidentes graves, aplicable desde el 11 de septiembre de 2026. El resto, desde el 11 de diciembre de 2027 | **V** para fechas, alcance sobre software de OpskrOn **NV** (auditoría D) | Un procedimiento de notificación debe existir antes de ofrecer L6 |
| RGPD y LOPDGDD (arts. 87 a 91) | Información previa, expresa y clara para la geolocalización laboral (art. 90). El art. 87 solo regula dispositivos facilitados por el empleador | **V** según la lectura del documento 04 **[no releído aquí]** | Posición solo al inicio y en SOS. Móvil de empresa |
| Reglamento de Datos (UE) 2023/2854 | Cambio de proveedor y acceso a datos de productos conectados | **V** fechas, alcance **NV** | Cláusula de salida (ver `04`) |
| Reglamento de IA y puntuación de confianza | No aplica a L6, que no puntúa a personas | n/a | L6 no incorpora puntuación de confianza |

## 2. Lo que el producto decide por diseño a la luz de lo anterior

OpskrOn no recibe, verifica ni transmite señales a las Fuerzas y Cuerpos de Seguridad (lo que describe el art. 47 de la Ley 5/2014) y no responde a alertas: solo envía notificaciones a las personas que el cliente designa. La distinción entre enrutar notificaciones y monitorizar señales es la que debe aclarar el abogado. Con central de terceros, el servicio lo presta una empresa autorizada con su propio contrato y OpskrOn sería proveedor de la integración. El producto se presenta como complemento, porque la documentación comercial y las pantallas forman parte de la valoración del defecto (art. 7.2.a de la Directiva) y una redacción prohibida es un riesgo legal además de reputacional. El contrato no usa una exclusión de lesiones como protección principal, pues no vincula al trabajador perjudicado (art. 15). No hay hardware de marca propia, porque cada nivel de fabricante acumula RED, ciberresiliencia, residuos de aparatos y pilas, como señala la auditoría D.

## 3. Qué debe revisar un abogado en España

1. Calificación de L6 frente a la Ley 5/2014: arts. 5.1.g, 5.2, 5.3, 6.1.c y 47, para tres arquitecturas (solo notificación al personal del cliente, notificación con integración a central de terceros, y pulsador conectado a central).
2. Si el cliente que atiende las alertas con su personal necesita autorización de central de uso propio.
3. Alcance de la Directiva 2024/2853 sobre un SaaS, sobre el software con efectos en la seguridad de personas y sobre los servicios conexos, y el estado de su transposición en España.
4. Contrato específico de L6 y Términos: reparto de responsabilidades con el cliente, deberes del cliente, objetivos de servicio sin garantía, derecho de suspensión, recursos entre las partes, límites de responsabilidad que sean válidos y la compatibilidad con la imposibilidad de limitar frente al perjudicado.
5. Responsabilidad de OpskrOn como empresa concurrente en centros del cliente (art. 24 de la Ley 31/1995 y RD 171/2004).
6. Protección de datos: evaluación de impacto de L6, texto informativo a trabajadores, representantes y responsables de respuesta, papel de OpskrOn (encargado o corresponsable), retención y borrado frente al libro inmutable, subencargados y transferencias (SMS, voz, push).
7. Publicidad y lenguaje comercial: la tabla de términos prohibidos del resumen, y si una afirmación puede considerarse engañosa. **NV**, no se citó norma.
8. Si cabe ofrecer L6 en un entorno multiempresa y cómo repartir responsabilidades.
9. Si una anulación de la exclusión de lesiones afecta a la póliza (ver sección 5).
10. Calificación de los canales de voz y SMS si OpskrOn revende conectividad a terceros (Ley 11/2022, **NV**).

## 4. Qué debe revisar un técnico de prevención

* Si el trabajo solitario de cada cliente concreto es de riesgo medio, y cuándo exige medidas adicionales que L6 no puede ser.
* Qué dice la normativa y la guía técnica española aplicable al trabajo en solitario, que esta preparación no pudo leer.
* Cómo se integra L6 en el plan de emergencia y qué tiempo de respuesta necesita la tarea. Los tiempos de `02` son propuestas y no valen para una tarea de riesgo concreta.
* Formación, simulacros y verificación de cobertura en las zonas.

## 5. Qué debe revisar un asegurador

La póliza debe analizarla un corredor con el texto delante. Preguntas que L6 obliga a hacer **[NV]**:

1. Cobertura de responsabilidad civil de explotación y de producto para daños personales derivados de una alerta no entregada o tardía, con límites y franquicias.
2. Exclusiones: lesiones corporales, dolo o negligencia grave, servicios de seguridad, software y «errores y omisiones tecnológicos», y si L6 se considera actividad de seguridad.
3. Si el seguro de ciberriesgo cubre la indisponibilidad de proveedores (SMS, voz, nube) y cuáles de sus consecuencias personales.
4. Cobertura retroactiva y de reclamaciones tardías, dado que los plazos de la Directiva llegan a diez y veinticinco años **[V para plazos]**.
5. Condiciones de las pruebas: si el asegurador exige un informe de pruebas, una certificación o un piloto controlado.
6. Si cubre la actividad de la integración con una central de terceros.
7. Qué cambios (versiones, proveedores, países) obligan a avisar al asegurador.

Si no hay una póliza con cobertura de lesiones por L6, la puerta de activación no se cierra (condición G-14).

## 6. Temas del contrato específico (no es redacción de cláusulas)

Objeto y límites del servicio, incluida la declaración de que no es central ni sistema de alarma certificado. Deberes del cliente: evaluación de riesgos, plan de emergencia, responsables disponibles, dispositivos de empresa, cobertura, formación, contactos al día y no utilizar L6 en riesgo alto. Objetivos de entrega medidos y la metodología, sin garantía. Estados de degradación y derecho de OpskrOn a bloquear inicios. Aviso de fallos de entrega. Datos: encargo, retención, posición y derecho de los trabajadores. Suspensión por mal uso (vigilancia, rendimiento). Pruebas y simulacros. Seguro de cada parte. Vigencia, baja y exportación. Cambio de proveedores y de funciones. Auditoría y verificación de hashes.

## 7. Límites de esta preparación

No se leyó ninguna norma técnica (BS 8484, BS 9518, EN 50518). No se leyó la guía de la Comisión sobre el ámbito de la Directiva de equipos radioeléctricos, ni el RD 171/2004 entero, ni las Notas Técnicas de Prevención. El texto de la Directiva de productos se leyó en español de una copia anterior, sin los considerandos. La transposición española de esa directiva y de NIS2 no está confirmada. La calificación de cada pregunta de la sección 3 es una hipótesis de trabajo y no una conclusión.
