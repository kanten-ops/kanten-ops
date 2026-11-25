# Guion y kit para probar las maquetas de los paneles con supervisores reales

Versión 0.1, borrador para revisión del propietario, 25 de noviembre de 2026. Es un documento de método: no construye nada ni contacta con nadie. Las marcas son [V] leído en el archivo del repositorio que se nombra, [R] fuente secundaria, [NV] propuesta o dato sin verificar y [por definir] cifra que solo se puede fijar con datos. El método, los umbrales y las cifras de tiempo son propuesta [NV] salvo donde se marque otra cosa. No es asesoramiento legal. No contiene citas ni cifras de campo: todas las hojas están en blanco.

## 1. Resumen de una página

**Objetivo.** Comprobar si personas reales del campo entienden y saben usar los paneles dibujados en las nueve maquetas de baja fidelidad (PANELES_POR_LINEA, sección 6) [V], antes de que se construya nada. La misma visita sirve para escuchar casos concretos del último año que respondan a las hipótesis V1 a V4 del plan de verificación [V], sin mezclar las dos cosas: primero se conversa sin pantallas y después se prueban los dibujos.

**Qué se aprende.** Si un supervisor encuentra lo que exige acción en pocos segundos y decide qué hacer con una alerta. Si lee bien el nivel de garantía (G1 a G5) y los motivos. Si entiende los estados vacíos, los datos antiguos y la falta de red. Si el dispatcher y el administrador encuentran lo suyo, incluido el modo edición. Qué cree cada persona que ve la empresa de cada trabajador. Y si el dolor de prueba de presencia existe y quién paga por resolverlo.

**Cuánto cuesta.** Una visita de 65 minutos por persona: 45 de pruebas y 20 de conversación previa. Se propone hablar con 12 personas en dos rondas, lo que suma unas 25 horas del propietario repartidas en tres o cuatro semanas, contando preparación, piloto y análisis. Todo ello es [NV] y se ajusta con los datos de la primera ronda.

**Qué no es.** No es una venta ni una demostración comercial. No es una evaluación de la persona ni de su empresa. No es una encuesta de intención («¿lo usaría?»), que no sirve. No mide rendimiento, uso con guantes ni accesibilidad técnica, que necesitan la aplicación real (pruebas L1-U-06 y L1-U-09) [V]. Y no sustituye la puerta de la subetapa 1.7, que exige que un supervisor resuelva una alerta en menos de dos minutos y sin fallos graves de accesibilidad (PLAN_FASE_1) [V]: sobre papel solo se hace un ensayo previo.

**Qué sale de aquí.** Una matriz de resultados por tarea y sesión, una lista de hallazgos con severidad, cambios propuestos a las maquetas, evidencia para las decisiones abiertas del diseño de paneles y un estado de V1 a V4. El propietario recibe un informe de una página por ronda.

**Regla de oro.** No expliques, no guíes, no defiendas el diseño. Anota lo que hacen, no solo lo que dicen.

## 2. A quién

### 2.1 Perfiles y número

El perfil principal es el supervisor de limpieza con varios centros, porque es el primer caso de validación y el sujeto de la puerta 1.7 [V]. Los demás perfiles prueban las maquetas que les corresponden. El número es una propuesta: 12 personas en dos rondas de 6, que se ajusta con la regla de parada de abajo.

| Perfil | Maquetas | Personas |
|---|---|---|
| Supervisor de limpieza con varios centros | 01, 02 y una de 04 o 06 si usa rondas o turnos | 4 |
| Supervisor de otro servicio con rondas, órdenes o turnos (mantenimiento, conserjería) | 01, 02 y 04, 05 o 06 | 2 |
| Dispatcher o persona de centro de llamadas | 01, 02 (cobertura), 05 y 06 | 2 |
| Administrador del cliente, quien contrata y configura | 01, 02 y 09 | 2 |
| Operario, para la vista móvil | 03 | 2 |
| Recepción o encargado de centro, y responsable de respuesta | 07 y 08, solo exploratorio y si el propietario conoce a alguien | de 0 a 2 |

**Por qué 12.** Una práctica habitual de usabilidad dice que cinco personas por perfil descubren la mayoría de los problemas repetidos [NV, no verificada aquí]. Aquí cada perfil ve tareas distintas, así que el número sale de cubrir cada maqueta con al menos dos personas, y es **por definir** con datos. Tras la primera ronda de 6, si aparecen tres o más hallazgos de severidad 3 o 4, se hace la segunda ronda con las maquetas corregidas. Si en dos sesiones seguidas no aparece ningún hallazgo nuevo de severidad 2 o más, se detiene esa maqueta. Con muestras así se cuentan fallos y se leen citas: los umbrales con porcentaje (90 por ciento en L1-U-02, 80 por ciento en L1-U-08) [V] se miden con trabajadores del piloto.

### 2.2 Cómo reclutarlos

Parte de los clientes y contactos del propietario, pero no solo de ellos: como máximo la mitad de las personas deberían venir de clientes que ya piden el sistema [NV]. El resto, de contactos de contactos, de empresas del sector que no son clientes y de personas que dejaron un sistema anterior. Invita siempre a la persona que usa el panel, no al gerente que habla en su nombre. Mensaje de invitación, para enviar tal cual:

> «Estoy diseñando un programa para ayudar a supervisores a saber quién está en cada centro. Quiero enseñarle unos dibujos de pantallas, no un programa, y que me diga si se entienden. Son 65 minutos, no vendo nada y no evalúo su trabajo. ¿Podría ayudarme?»

Preguntas de filtro antes de confirmar: qué puesto tiene, cuántos centros o personas coordina, qué móvil usa y si ya usa algún sistema de fichaje o de partes. No se pregunta si le interesa comprarlo.

### 2.3 Sesgos que evitar

| Sesgo | Cómo aparece | Qué haces |
|---|---|---|
| Cortesía | El amigo o el buen cliente dice que todo está claro | Mide lo que hace, no lo que opina. Incluye al menos tres personas que no te deban nada |
| Entusiasmo | Solo vienen los que ya quieren el producto | Busca activamente a un escéptico y a alguien que dejó otro sistema |
| Moderador experto | Tú conoces el diseño y corriges sin darte cuenta | Silencio de diez segundos antes de ayudar, ayuda en escalones y anotada |
| Respuesta hipotética | «Sí, lo usaría» | Pregunta por la última vez que pasó, no por lo que haría |
| Efecto del dibujo | Opinan sobre colores o parece terminado | Recuerda que es un borrador y anota el comentario sin discutirlo |
| Orden | Lo primero que ven pesa más | Rota el orden de las maquetas después de la 01 y la 02 |
| Selección | Solo aceptan los cómodos con la grabación | La grabación es opcional y no condiciona la participación |
| Confirmación | Anotas lo que esperabas | Un segundo lector revisa las notas de las tres primeras sesiones [NV] |

## 3. Ética y privacidad

La participación es voluntaria, informada y sin consecuencias. Cada persona firma una hoja corta (Anexo A) que se lee en voz alta antes de empezar. Puede saltarse una pregunta, parar cuando quiera y pedir que se borre lo dicho, sin dar motivos.

**Qué se registra.** Notas escritas a mano con un código (S01, D01, A01, O01) en lugar del nombre. El audio solo si la persona lo acepta, sin imagen, y se borra en cuanto se pasa a texto y se revisa la transcripción, en un plazo **por definir** (se propone una semana) [NV]. No se graba vídeo ni se hacen fotos. No se anotan nombres de compañeros ni de clientes: se escribe «un compañero» o el código de la empresa. La hoja de consentimiento firmada se guarda aparte y solo se enlaza con las notas por el código. La transcripción se hace con un modelo local o propio, sin servicios de terceros sin contrato de encargo: la nota de IA descarta el reconocimiento integrado del navegador para este tipo de datos (NOTA_DISENO_CAPA_IA) [V] y fija que no se conserva audio en el dictado [V], criterio que aquí se aplica por coherencia.

**Sin datos reales en las maquetas.** Los nombres, horas y cifras son sintéticos y cada maqueta lleva la etiqueta «EJEMPLO, DATOS SINTÉTICOS» (PANELES_POR_LINEA) [V]. Los nombres como «Trab. 014» son identificadores inventados. Se pide a la persona que no cite a compañeros y que no traiga documentos reales. Cada copia impresa lleva en el pie: «Dibujo de diseño para documentación. No es un programa.»

**Voluntariedad en el empleo.** Los supervisores y operarios de un cliente pueden sentirse obligados por su empresa. La AEPD considera frágil el consentimiento en el empleo (NOTA_DISENO_CAPA_IA) [V]. Por eso las sesiones se hacen sin jefes presentes, la empresa no recibe ninguna información individual, y la participación no se comenta con la dirección. La empresa cliente debe saber que su personal participa y autorizar el tiempo.

**Qué revisaría un abogado** (esta lista solo señala dónde mirar y no da asesoramiento): quién es el responsable del tratamiento, dado que hoy no existe entidad jurídica (PLAN_VERIFICACION_Y_ESCALAMIENTO) [V] y la hoja lleva un hueco; si el consentimiento y el texto informativo bastan en este contexto; plazos de conservación de notas, audio y transcripciones; si procede un contrato de encargo para cualquier herramienta de transcripción; el efecto de que la empresa autorice el tiempo sobre la voluntariedad; el tratamiento de cualquier compensación; qué hacer si alguien cuenta una infracción o un incidente de seguridad; y que enseñar los textos de L6 (SOS, llamada al 112) no se lea como promesa de servicio. Los textos de las maquetas de L2, L4, L5 y L6 también los debe revisar un abogado antes de mostrarlos a clientes (PANELES_POR_LINEA, sección 8) [V].

## 4. Preparación

**Materiales.** Las nueve maquetas impresas en A4 horizontal, en fundas de plástico y numeradas, con copias limpias (los PNG miden 1920 por 1252 píxeles) [V]. Las tarjetas de texto del Anexo D, recortadas. Bolígrafos azul y negro. Un cronómetro de móvil. La hoja de observación (Anexo B), la hoja de resultados (sección 6), la hoja de consentimiento (Anexo A) con copia para la persona y el resumen del Anexo C a mano. Si se usa tableta en lugar de papel, que sea igual para todas las personas de una misma ronda.

**Lugar.** Una sala tranquila, sin jefes ni compañeros, cerca del puesto de la persona y con una mesa donde quepan las hojas. Siéntate a su lado y un poco detrás, no enfrente, para que mire el dibujo y no tu cara. Pon el móvil en silencio.

**Duración.** 65 minutos en la versión completa. Si solo hay 45, se aplica la versión corta de la tabla.

| Tramo | Completa | Corta |
|---|---|---|
| Bienvenida y consentimiento | 5 min | 4 min |
| Contexto y conversación sin pantallas (sección 9) | 17 min | 8 min |
| Transición | 3 min | 1 min |
| Tareas por maqueta (sección 5.3) | 25 min | 20 min |
| Comprensión: garantía, motivos, vacío y sin red | 5 min | 4 min |
| Confianza y privacidad | 5 min | 4 min |
| Cierre | 5 min | 4 min |

**Qué maquetas ve cada rol.** Supervisor: T01, T02 y T03 a T09, más las tareas de una de 04 o 06. Dispatcher: T01, T02, T03, T05, T09, T17 a T20. Administrador: T01, T02, T09 y T25 a T27. Operario: T10 a T13, más garantía y confianza. No se prueban más de dos maquetas de línea por persona.

**Defectos conocidos de las maquetas.** Se han detectado al preparar este guion. Los pies de página de las nueve maquetas dicen «último dato 09:41:12», pero la maqueta 04 muestra rondas de las 21:30 y las 22:00 en curso. Por eso el guion fija la hora en cada enunciado y no remite al pie. La maqueta 06 cuenta tres celdas en rojo de huecos y el recuadro de sustituciones habla de dos celdas con cobertura necesaria. La maqueta 02 muestra «Entradas sin salida» sin botón de acción, y la lista de cobertura solo da cifras por sede y no nombres. Anota si la persona lo percibe. No se corrigen los dibujos entre sesiones de una misma ronda.

**Piloto del guion.** Antes de la primera sesión real haz un ensayo en seco tú solo con cronómetro (unos 30 minutos) y una sesión piloto completa con una persona de confianza, preferiblemente de campo y fuera de la muestra. Comprueba que el tiempo cabe, que ninguna frase se entiende como una pista y que la hoja se puede rellenar mientras observas. Ajusta el guion y descarta los datos del piloto.

## 5. Guion de la sesión

Lee en voz alta lo que va entre comillas. Todas las frases son propuesta [NV]. Los enunciados no nombran la zona de la pantalla ni la función que se busca.

### 5.1 Reglas de oro

1. No expliques lo que significa ninguna palabra o elemento de la pantalla, ni siquiera al final.
2. No guíes con la mirada, el dedo ni el tono. No digas «mira aquí».
3. No defiendas el diseño. Ante una crítica: «Gracias, lo anoto».
4. Tras cada enunciado, espera diez segundos de silencio antes de intervenir.
5. Si la persona se bloquea, ayuda en tres escalones y anota cuál usaste. Escalón 1: repite el enunciado. Escalón 2: «¿Qué esperaría encontrar?». Escalón 3: señala la zona, y la tarea cuenta como hecha con ayuda.
6. Pide que piense en voz alta: «Dígame en voz alta lo que va pensando».
7. Anota lo que hacen, no solo lo que dicen: hacia dónde señalan, dónde dudan, qué buscan que no está.
8. Si te preguntan, usa la tabla de respuestas de la sección 5.7.

### 5.2 Bienvenida y preguntas de contexto

**Bienvenida.** «Gracias por venir. Me llamo [nombre]. Estoy diseñando un programa y hoy no le vendo nada ni le enseño un producto terminado: le enseño dibujos de pantallas y quiero saber si se entienden. Si algo no se entiende, la culpa es del dibujo y no suya: usted no puede equivocarse. No evalúo su trabajo ni el de su empresa. Voy a pedirle que haga cosas con los dibujos y que piense en voz alta. Yo no le voy a explicar nada ni a ayudarle mientras lo hace, aunque le parezca raro, porque necesito ver qué haría usted sola o solo. Los nombres y los datos de los dibujos son inventados. Puede parar, saltarse una pregunta o pedir que borre lo que haya dicho. Tomo notas a mano. ¿Le parece bien que además grabe solo el audio, sin imagen? Si dice que no, no pasa nada. Ahora le leo una hoja y, si está de acuerdo, la firmamos.» Lee el Anexo A, recoge la firma, anota si acepta el audio, activa la grabación solo si acepta y arranca el cronómetro general.

**Preguntas de contexto** (una frase cada una, anota la respuesta):

- C1 «Cuénteme cómo es un día normal de su trabajo.»
- C2 «¿Cuántos centros lleva, cuánta gente tiene a su cargo y cómo se organizan los turnos?»
- C3 «¿Cómo se entera hoy de que algo va mal en uno de sus centros?»
- C4 «¿Qué aparato usa para trabajar, y de qué marca?»
- C5 «¿Hay algo que le cueste en pantallas pequeñas, por ejemplo leer letra pequeña?»

**Conversación sin pantallas.** Sin sacar ninguna maqueta, haz ahora el Bloque D de la sección 9. Contiene las preguntas sobre ausencias, olvidos y reclamaciones del último año, quién paga el sistema actual, qué usan hoy y qué pierden por falta de prueba. **Transición:** «Gracias, eso me ayuda mucho. Ahora le voy a enseñar unos dibujos. Recuerde que no hay respuestas correctas.»

### 5.3 Tareas por maqueta

Entrega cada maqueta y arranca el cronómetro cuando acabes de leer el enunciado. Las claves de rol son S supervisor, D dispatcher, A administrador, O operario, R recepción o encargado y Resp responsable de respuesta. La columna «Éxito y tiempo máximo» dice qué cuenta como éxito sin ayuda. Pasado el tiempo máximo, la tarea cuenta como hecha con ayuda o como fallo.

#### Maqueta 01: panel base común

![Maqueta 01: panel base común](maquetas/maqueta_01_panel_base.png)

| Tarea y frase exacta | Éxito y tiempo máximo | Observar |
|---|---|---|
| **T01 (S D A) Primer vistazo.** «Le enseño esta pantalla cinco segundos y luego le doy la vuelta. Es la pantalla de inicio de la persona que administra la empresa. Dígame qué le han pedido que haga ahora.» | Menciona la bandeja de alertas o una alerta concreta antes que otro elemento. 30 s tras girarla | Adónde va la vista primero. Si nombra la alerta crítica. Si dice «no sé» |
| **T02 (S D A) Estado del sistema.** «Ahora mírela todo el tiempo que quiera. ¿Cómo sabría que el sistema está funcionando bien hoy?» | Señala al menos dos de tres: libro íntegro, terminales, último dato. 45 s | Qué entiende por «libro íntegro» y por «11 de 12». Si usa la barra de abajo |

#### Maqueta 02: L1, vista del supervisor

![Maqueta 02: L1, vista del supervisor](maquetas/maqueta_02_L1_supervisor.png)

| Tarea y frase exacta | Éxito y tiempo máximo | Observar |
|---|---|---|
| **T03 (S D) Quién falta.** «Son las 9:41. ¿Quién falta en la sede A?» | Encuentra en cobertura la sede A: 6 esperadas, 5 presentes, falta 1. 20 s | La pantalla da cifras y no nombres. Si pide el nombre, anota para qué. No cuenta como fallo |
| **T04 (S) Entrada sin salida.** «Una persona de la sede A entró a las 7:58 y ya pasó su hora de salida. En esta pantalla, ¿qué haría?» | Localiza a la persona 014 y dice una acción razonable (llamar, anotar, pedir aclaración). 120 s, límite de L1-U-04 [V] | Dónde busca el botón, que no existe en ese recuadro. Cuántos clics dice que haría |
| **T05 (S D) Distintivo.** «¿Qué significa este distintivo, G3?» Señala el G3 del detalle del evento, sin más. | Nivel 2: la solidez de la prueba de ese fichaje. Nivel 1: vago («calidad»). Nivel 0: nota, grupo o juicio sobre la persona. 30 s | Palabras literales. Si lo lee como valoración de la persona |
| **T06 (S) Motivos.** «Debajo hay tres líneas con un icono azul. ¿Qué le dicen?» | Explica al menos dos con sus palabras y no las lee como acusación. 45 s | Si entiende «geocerca» y «hora del móvil no anclada». Si lo ve como lista de culpas |
| **T07 (S) Decidir.** «Ese evento ahora es suyo. ¿Qué haría con él?» | Elige una acción de la pantalla y la razona con los motivos. 60 s | Si confirma sin leer. Si entiende que no puede revisar los suyos |
| **T08 (S) Zona.** «Mire las barras de la izquierda. ¿Qué le dice la zona 2?» | Dice que hay 4 eventos por debajo del mínimo. 40 s | Si entiende el rayado y «mín. G3» |
| **T09 (S A) Exportar.** «Pídase el listado del periodo para la gestoría.» Después: «¿Qué espera encontrar en ese listado?» | Señala el botón Exportar. 20 s. La segunda pregunta solo se anota | Si espera horas computables o nómina. Qué columnas dice que necesita |

#### Maqueta 03: L1, móvil del operario

![Maqueta 03: L1, móvil del operario](maquetas/maqueta_03_L1_movil_operario.png)

| Tarea y frase exacta | Éxito y tiempo máximo | Observar |
|---|---|---|
| **T10 (O) Fichar.** Pantalla A. «Acaba de llegar a su puesto y tiene el móvil en la mano. ¿Qué hace con esta pantalla?» | Pulsa el botón grande y dice que acercará el móvil. 10 s | Tamaño del gesto al tocar el dibujo. Si lee el resto |
| **T11 (O) Sin red.** Pantalla B. «Está en el sótano y no hay cobertura. Acaba de fichar. ¿Cree que su fichaje ha quedado guardado? ¿Qué le dice la pantalla?» | Dice que está guardado en el móvil y se enviará después. Ni perdido ni ya validado. 30 s | Si teme haber perdido el fichaje. Si cree que ya vale (L1-U-02) [V] |
| **T12 (O) Estados.** Pantalla C. «Mire el jueves 26: ¿qué significa retenido? ¿Y por enviar, en el martes? ¿Y las horas registradas de abajo, son lo que va a cobrar?» | Retenido es pendiente de revisión, por enviar sigue en el móvil, las horas no son la nómina. 60 s | Si «retenido» suena a sanción. Si espera cobrar esa cifra |
| **T13 (O) Corregir.** «El miércoles se equivocó al fichar la salida. ¿Qué haría?» | Pulsa «Pedir corrección» y entiende que es una solicitud. 30 s | Si cree que edita directamente |

#### Maqueta 04: L2, rondas (supervisores de servicios con rondas)

![Maqueta 04: L2, rondas](maquetas/maqueta_04_L2_rondas.png)

Di «Es de noche, el turno de las 22:00». Nunca uses la palabra vigilancia ni seguridad.

| Tarea y frase exacta | Éxito y tiempo máximo | Observar |
|---|---|---|
| **T14 (S) Priorizar.** «Es de noche, turno de las 22:00. ¿Qué ronda le preocupa más y por qué?» | Elige la sede C (no iniciada) y cita la alerta A2. 30 s | Si añade la sede E. Qué significan A2, A4 y A6 para ella |
| **T15 (S) Leer A2.** «Lea la alerta A2. ¿Qué le dice que pasó?» | Entiende que no hay evidencia de inicio y admite otras causas (falta de red, olvido). No concluye «no fue». 40 s | Si acusa a la persona. Marca severidad 4 si lo hace (principio 10, PANELES_POR_LINEA) [V] |
| **T16 (S A) Evaluador.** «Mire el recuadro del evaluador de rondas. ¿Qué le dice? Si un día dejara de salir esa hora, ¿qué pensaría?» | Entiende que es el control del propio sistema y que su silencio es una señal. 40 s | Si cree que «no hay alertas» significa «todo bien» (decisión abierta 9) |

#### Maqueta 05: L3, órdenes y mantenimiento (dispatcher)

![Maqueta 05: L3, órdenes y mantenimiento](maquetas/maqueta_05_L3_ordenes.png)

| Tarea y frase exacta | Éxito y tiempo máximo | Observar |
|---|---|---|
| **T17 (D) Asignar.** «Entra una solicitud: fuga en el aseo de la planta 1, urgente. Haga que alguien vaya.» Después: «¿Por qué cree que no puede elegir a la persona 011?» | Pulsa validar y asignar, elige la 003 o la 008, y explica la cualificación caducada. 60 s y 20 s | Si pide nombres propios. Con qué criterio ordenaría la lista |
| **T18 (D S) Actas.** «Mire las actas pendientes. ¿Cuál es la más urgente y por qué?» | Elige OT-0399 (firma no coincide con la huella). 40 s | Si entiende «huella». Si lo explica como fraude |

#### Maqueta 06: L4, turnos y cuadrantes (supervisor y dispatcher)

![Maqueta 06: L4, turnos y cuadrantes](maquetas/maqueta_06_L4_turnos.png)

| Tarea y frase exacta | Éxito y tiempo máximo | Observar |
|---|---|---|
| **T19 (S D) Huecos.** «Esta semana, ¿dónde falta gente?» | Señala las tres celdas en rojo (A noche, C mañana, D noche). 30 s | Si nota la diferencia con las «dos celdas» de sustituciones |
| **T20 (S D) Avisos.** «Lea la línea de noches seguidas, aviso fuerte. ¿Qué pasa si usted no hace nada? Y la franja azul de arriba, ¿qué responsabilidad cree que tiene el programa y cuál usted?» | Entiende que el aviso no bloquea y que la decisión es de la empresa. 60 s | Si cree que el programa certifica el cumplimiento. Severidad 4 si lo cree |

#### Maqueta 07: L5, visitantes y accesos (recepción o encargado)

![Maqueta 07: L5, visitantes y accesos](maquetas/maqueta_07_L5_visitantes.png)

| Tarea y frase exacta | Éxito y tiempo máximo | Observar |
|---|---|---|
| **T21 (R) Evacuación.** «Suena la alarma de evacuación. ¿Qué hace en esta pantalla? Si en ese momento no hay Internet, ¿qué cree que verá?» | Pulsa lanzar pase de lista. Dice que contará con la lista guardada y con su antigüedad. 15 s y 30 s | Si se fija en «dato de hace 3 min» |
| **T22 (R) Pasada.** «El visitante 09 aparece como pasada. ¿Qué entiende y qué haría?» | Entiende que superó la hora prevista y va a resolver con motivo. 40 s | Si se alarma o lo ve como culpa |

#### Maqueta 08: L6, seguridad y emergencias (solo exploratorio)

![Maqueta 08: L6, seguridad y emergencias](maquetas/maqueta_08_L6_seguridad.png)

L6 no está activada y su puerta no se ha cumplido (PANELES_POR_LINEA) [V]. Esta maqueta solo prueba lenguaje. No se enseña como oferta.

| Tarea y frase exacta | Éxito y tiempo máximo | Observar |
|---|---|---|
| **T23 (Resp) Asumir.** «Hay una alerta en rojo. ¿Qué hace primero? ¿Qué diferencia hay entre dos de los botones?» | Pulsa asumir y distingue acusar de asumir. 30 s | Si cree que acusar basta |
| **T24 (Resp) Qué hace el programa.** «¿Qué cree que pasa cuando pulsa llamar al 112? ¿Qué entiende por protección activa?» | Sabe que se abre el marcador de su teléfono y que el programa no avisa. Lee la protección como estado del sistema y no como garantía. 40 s | Severidad 4 si cree que el programa llama o que el trabajador está asegurado |

#### Maqueta 09: modo edición de la distribución (administrador)

![Maqueta 09: modo edición](maquetas/maqueta_09_modo_edicion.png)

| Tarea y frase exacta | Éxito y tiempo máximo | Observar |
|---|---|---|
| **T25 (A) Añadir.** «Quiere que sus supervisores vean también las rondas en su pantalla de inicio. Hágalo en el dibujo.» | Añade el grupo de rondas, rellena el motivo y publica. 90 s | Si encuentra el motivo obligatorio. Si teme afectar lo ya publicado |
| **T26 (A) Quitar.** «Quiere quitar la bandeja de alertas del panel de sus supervisores.» Después: «¿Qué le parece?» | Ve que el botón de quitar está apagado y entiende el candado. 40 s | Su reacción al suelo de plataforma. Qué otros elementos querría poder quitar |
| **T27 (A) Impacto y vuelta atrás.** «Antes de publicar, ¿qué cree que va a pasar con sus 14 usuarios? Y una semana después se arrepiente: ¿cómo vuelve atrás?» | Lee la vista previa de impacto y encuentra volver al estándar. 60 s | Si entiende que publicar no borra versiones anteriores |

Al terminar T27 pregunta, alternando el orden de las dos opciones entre sesiones: «Para colocar cada cuadro hay dos formas. Una es con botones para mover, cambiar el ancho entre tres tamaños y quitar, como en el dibujo. La otra es arrastrar y soltar libremente con cualquier tamaño. ¿Cuál preferiría usar, y para qué?» Es una preferencia declarada y pesa menos que lo observado.

### 5.4 Comprensión: garantía, motivos, vacíos y sin red

**Garantía.** «Hay cinco niveles, de G1 a G5. Sin que yo le diga nada más, ¿cuál cree que es el más fuerte? ¿Qué haría distinto con un G2 que con un G4?» Éxito: sitúa G5 o G4 como el más fuerte y dice que revisaría más lo bajo. **Motivos.** «¿Estos motivos le ayudan a decidir, le sobran o le faltan?»

**Estados vacíos y sin red.** Enseña las tarjetas E1 a E4 del Anexo D una a una, que son textos del diseño (PANELES_POR_LINEA, principio 3) [V]. Las maquetas no incluyen un estado vacío, así que se prueban como texto. Pregunta con cada una: «Esta frase aparece en la pantalla. ¿Qué entiende? ¿Qué haría después?» Y al final: «¿Qué diferencia hay entre sin eventos hoy y dato de hace 14 minutos?». Éxito: con E1 entiende que no había alertas en esa comprobación y no que no pasa nada; distingue E2 de E3; con E4 sabe que sus datos son de las 09:12 y que algunas acciones no están disponibles.

**Texto informativo para trabajadores (L1-U-08).** No forma parte de las maquetas. Si dispones de la versión del piloto, dásela a un operario y pregunta: «¿Qué datos cree que se tratan? ¿Quién los ve?» Éxito: responde bien a las dos preguntas. El umbral del 80 por ciento [V] se mide en el piloto, no aquí.

### 5.5 Confianza y privacidad

- P1 «De cada trabajador, ¿qué cree que ve usted en estas pantallas? ¿Y qué cree que ve su empresa?»
- P2 «¿Hay algo que preferiría no ver, o que no querría que viera otra persona?»
- P3 «Si usted fuera una de las personas de esta lista y viera esta pantalla, ¿qué pensaría?»
- P4 «¿Hay algo en los dibujos que le inquiete?»
- P5 «La lista de personas está ordenada por identificador. ¿Cómo le gustaría que se ordenara?» Si dice por rendimiento, pregunta «¿Para qué lo usaría?» y no discutas.
- P6 (solo operarios) «¿Qué cree que ve su supervisor de lo que usted ficha?» (L1-U-10) [V]

### 5.6 Cierre

«Una última pregunta: si pudiera cambiar una sola cosa de estas pantallas, ¿cuál sería? ¿Hay algo que debí preguntarle y no le pregunté? ¿Conoce a alguien con un trabajo parecido que quisiera ayudarme y que no sea cliente mío? Gracias. Recuerde que puede pedirme hasta el [fecha por definir] que borre lo que dijo. [Entrega un agradecimiento, por definir.]» Para la grabación, anota la hora, comprueba que la hoja está firmada y guarda cada papel en su sobre. En los diez minutos siguientes rellena la hoja de resultados.

### 5.7 Si te preguntan

| Pregunta | Respuesta exacta |
|---|---|
| «¿Para qué sirve este recuadro?» | «¿Para qué cree usted que sirve?» |
| «¿Lo estoy haciendo bien?» | «No hay respuesta correcta, me sirve ver qué haría.» |
| «¿Cuánto cuesta? ¿Cuándo sale?» | «No hay precio ni fecha. Hoy solo comprobamos si los dibujos se entienden. Lo apunto.» |
| «¿Esto lo tendrán que usar mis trabajadores?» | «No lo sé y no quiero prometer algo. Lo decide su empresa y se informaría a los trabajadores. Lo apunto como pregunta importante.» |
| «Esto no se entiende.» | «Gracias, ¿qué esperaba encontrar?» |

## 6. Hojas de observación, resultados y síntesis

La hoja de observación se imprime del Anexo B: una fila por tarea. Rellena a mano durante la sesión, con bolígrafo negro y, si la hay, la conversación del Bloque D en azul y en su propia hoja. **Éxito:** E hecho sin ayuda dentro del tiempo, A con ayuda o fuera de tiempo, F fracaso, N no aplica. **Ayuda recibida:** 0 a 3, por el escalón más alto usado. **Errores,** con estos códigos: e1 lee mal la zona de la pantalla, e2 lee mal un distintivo o un texto, e3 busca un botón que no existe, e4 acusa a una persona, e5 espera nómina o certificación, e6 otro. **Citas textuales:** palabras literales entre comillas, sin interpretar. **Severidad:** según la escala.

| Severidad | Significado |
|---|---|
| 0 | No es un problema |
| 1 | Cosmético: molesta pero no frena |
| 2 | Menor: lo resuelve con un rodeo |
| 3 | Mayor: se retrasa, se confunde o necesita ayuda |
| 4 | Grave: falla la tarea, o la persona entiende algo con consecuencias de confianza, laborales o legales |

La severidad 4 incluye leer el nivel G como nota de la persona, creer que el programa avisa al 112, creer que el aviso de L4 certifica el convenio y acusar a un trabajador por una alerta.

### 6.1 Hoja de resultados por sesión

<!-- hoja -->

| Campo | Anotación |
|---|---|
| Código de sesión, fecha y hora | |
| Perfil y código de empresa | |
| Maquetas probadas y formato (papel o tableta) | |
| Audio aceptado y consentimiento archivado | ☐ audio ☐ firma |
| Duración real y versión (completa o corta) | |
| Tareas en E, A, F | E: A: F: |
| Tiempo de T04 y decisión tomada | |
| Garantía (T05): nivel 0, 1 o 2 | |
| Motivos (T06): nivel 0, 1 o 2 | |
| Tarjetas E1, E2, E3 y E4: 0, 1 o 2 | |
| Tres hechos observados más importantes | |
| Tres citas literales | |
| Peor problema y su severidad | |
| Qué sorprendió | |
| Conversación D: casos concretos con consecuencia (número) | |
| Quién paga el sistema actual y qué usan hoy | |
| Sesgos que sospecho (amistad, prisa, jefe cerca) | |
| Cambios sugeridos y ¿repetir? | |

<!-- /hoja -->

### 6.2 Matriz de síntesis entre sesiones

Una fila por tarea y una columna por sesión. En cada celda, E, A, F o un guion. La columna «Fallos» cuenta A y F. La columna «Sev.» es la severidad más alta. «Decisión» toma uno de estos valores: cambiar, no cambiar, repetir.

<!-- hoja -->

| Tarea | S01 | S02 | S03 | S04 | S05 | S06 | S07 | S08 | S09 | S10 | S11 | S12 | Fallos | Sev. | Decisión |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| T01 Primer vistazo | | | | | | | | | | | | || | | |
| T02 Estado del sistema | | | | | | | | | | | | || | | |
| T03 Quién falta | | | | | | | | | | | | || | | |
| T04 Entrada sin salida | | | | | | | | | | | | || | | |
| T05 Distintivo G3 | | | | | | | | | | | | || | | |
| T06 Motivos | | | | | | | | | | | | || | | |
| T07 Decidir sobre un evento | | | | | | | | | | | | || | | |
| T08 Zona bajo el mínimo | | | | | | | | | | | | || | | |
| T09 Exportar el listado | | | | | | | | | | | | || | | |
| T10 Fichar | | | | | | | | | | | | || | | |
| T11 Sin red | | | | | | | | | | | | || | | |
| T12 Estados y horas | | | | | | | | | | | | || | | |
| T13 Pedir corrección | | | | | | | | | | | | || | | |
| T14 Priorizar rondas | | | | | | | | | | | | || | | |
| T15 Leer A2 | | | | | | | | | | | | || | | |
| T16 Evaluador | | | | | | | | | | | | || | | |
| T17 Asignar orden | | | | | | | | | | | | || | | |
| T18 Actas | | | | | | | | | | | | || | | |
| T19 Huecos | | | | | | | | | | | | || | | |
| T20 Avisos y franja | | | | | | | | | | | | || | | |
| T21 Evacuación | | | | | | | | | | | | || | | |
| T22 Visita pasada | | | | | | | | | | | | || | | |
| T23 Asumir | | | | | | | | | | | | || | | |
| T24 112 y protección | | | | | | | | | | | | || | | |
| T25 Añadir widget | | | | | | | | | | | | || | | |
| T26 Quitar bandeja | | | | | | | | | | | | || | | |
| T27 Impacto y vuelta atrás | | | | | | | | | | | | || | | |

<!-- /hoja -->

## 7. Métricas y puertas

Los umbrales son valores por defecto [NV] que se ajustan tras la primera ronda. Los umbrales con porcentaje solo se aplican cuando hay al menos cinco personas del perfil. Con menos, se cuentan fallos.

| Métrica | Cómo se calcula | Umbral por defecto | Qué cambia |
|---|---|---|---|
| Tasa de éxito por tarea | Sesiones en E entre sesiones del perfil que la hicieron | Al menos 80 por ciento en E | Menos del 60 por ciento: rediseñar. Entre 60 y 80: ajustar y repetir |
| Tiempo hasta decidir una alerta (T04, T07) | Mediana y máximo en segundos | Mediana de 60 s o menos, ninguna sesión por encima de 120 s, que es el límite de L1-U-04 [V] | Si falla, cambiar el recuadro de entradas sin salida antes de la puerta 1.7 |
| Comprensión del nivel de garantía (T05) | Sesiones en nivel 2 | 5 de 6 supervisores. No existe umbral escrito para supervisores, y se toma el 80 por ciento de L1-U-08 [V] por analogía | Menos: reescribir el distintivo y su rótulo |
| Comprensión de los motivos (T06) | Sesiones en nivel 2 | 5 de 6 supervisores | Reescribir los motivos que se entiendan peor |
| Estados vacíos, datos antiguos y sin red (E1 a E4) | Aciertos entre tarjetas por persona | 80 por ciento de las lecturas en nivel 2 | Reescribir el texto o añadir una maqueta del estado |
| Malentendidos graves | Casos de severidad 4 | Cero. Un solo caso basta | Cambiar el texto de inmediato y llevarlo al abogado |

**Qué resultado cambia el diseño y cuál no.** Cambia una maqueta cuando una tarea falla sin ayuda en dos o más sesiones del mismo perfil, cuando aparece un malentendido de severidad 4 en una sola sesión y cuando una persona de cada tres pide lo mismo por una razón que se puede explicar. No cambia cuando una sola persona tiene una preferencia, cuando el comentario es sobre colores o tipografía en un borrador, cuando piden funciones nuevas (se apunta al listado de requisitos y no a la maqueta) y cuando piden clasificar o puntuar personas: eso contradice la política de IA que no evalúa personas (D-001, REGISTRO_DE_DECISIONES) [V], se registra la demanda y se pregunta para qué la quieren, pero no se cambia.

**Relación con las decisiones abiertas de los paneles** (PANELES_POR_LINEA, sección 8) [V].

| Decisión abierta | Qué evidencia da la prueba | Regla por defecto |
|---|---|---|
| 1. Rejilla libre o ranuras fijas | T25 a T27 y la pregunta de preferencia, con solo dos administradores | Se mantienen las ranuras salvo que ambos fallen en T25 sin ayuda o pidan algo que las ranuras no permiten. Con dos personas no se decide: el dato guardado es el mismo en ambos casos y el cambio es reversible [V] |
| 3. Qué widgets son suelo de plataforma | T26 y las razones de los administradores | El suelo se mantiene si aceptan la explicación del candado. Se reabre si dos administradores dicen que dejarían de usar el panel por no poder quitar algo |
| 5. Qué ve el dispatcher de personas concretas | T03, T17 y P5 | Anota para qué piden nombres. Si el trabajo se hace con identificadores, se mantiene. Si dos dispatchers no pueden asignar sin nombre, se lleva a decisión, nunca se cambia solo |
| 7. Alcance sin red del supervisor | Tarjeta E4 | Se mantiene abrir con la última copia si se entiende el texto, y si no se reescribe |
| 9. Fallo del evaluador de L2 como crítica | T16 | Si se lee el silencio como normalidad, el aviso al tenant sube a decisión del propietario |

## 8. Cómo analizar y registrar

**Después de cada sesión.** En diez minutos rellena la hoja de resultados mientras recuerdas. En 48 horas pasa el audio a texto, revisa la transcripción y bórralo. No dejes citas con nombres. Si usaste otra tinta para el Bloque D, pásalo a su hoja.

**Después de cada ronda.** Completa la matriz y la ficha de hallazgos. Agrupa por tarea y por perfil, nunca por persona. Pide a otra persona que revise las notas de las tres primeras sesiones, para comprobar que lees lo mismo que ellas dicen [NV].

**Ficha de hallazgos.** Una por problema, con estos campos:

<!-- hoja -->

| Campo | Contenido |
|---|---|
| Id del hallazgo y fecha | H-001 |
| Maqueta y tarea | Por ejemplo, 02 y T05 |
| Qué pasó (hecho observado, sin interpretar) | |
| Cita textual | «...» |
| Sesiones donde aparece y perfiles | |
| Severidad 0 a 4 | |
| Causa probable | |
| Cambio propuesto en la maqueta | |
| Decisión | Cambiar, no cambiar, repetir |
| Decisión abierta con la que se relaciona | |
| Estado | Abierto, hecho, descartado con motivo |

<!-- /hoja -->

**Qué cambia en las maquetas.** Cada cambio produce una versión nueva del dibujo y no sobrescribe la anterior (por ejemplo, maqueta_02_v2), con la ficha que lo motivó. Un cambio que afecte a una decisión de diseño o de producto se registra en el historial de decisiones antes de implementarse, como pide CLAUDE.md [V]. Esta guía no escribe en ese historial.

**Cuándo repetir.** Se repite con al menos tres personas la maqueta o la tarea cambiada. Se detiene la repetición cuando dos rondas seguidas pasan con todas las tareas en E y sin severidad 3 o 4.

**Cómo informar al propietario.** Un informe de una página al final de cada ronda: personas y perfiles, las tareas con más fallos, los cinco hallazgos más graves con una cita cada uno, las decisiones que necesitan al propietario, qué cambió en las maquetas y el estado de V1 a V4. Sin nombres ni empresas. Las citas literales se usan solo si no permiten identificar a nadie.

## 9. Bloque D: conversaciones de descubrimiento (V1 a V4)

**Cuándo.** Siempre antes de enseñar ninguna maqueta, durante unos 17 minutos. Después de ver los dibujos, la persona habla del producto y no de su año. **Cómo no mezclar.** Las maquetas se quedan boca abajo en la carpeta. Se usa una hoja distinta y otro color de tinta. Si la persona pregunta por el programa, responde con la tabla de la sección 5.7 y vuelve al pasado. Aquí no se vende ni se muestra nada. Las preguntas piden casos concretos del último año y no intenciones (PLAN_VERIFICACION_Y_ESCALAMIENTO) [V], y salen en parte del apartado 6 del marco de dimensiones [V]. Las preguntas núcleo van en negrita y se hacen siempre.

| Hipótesis | Preguntas exactas |
|---|---|
| V1. Existe un dolor real de prueba de presencia o de trabajo | **D1** «Piense en el último año. Cuénteme la última vez que alguien no apareció en un centro y usted se enteró tarde. ¿Más o menos qué día fue?» D2 «¿Qué pasó después? ¿Quién lo resolvió y cuánto tiempo le costó?» **D3** «¿Y la última vez que alguien dijo que había fichado o trabajado y no había forma de comprobarlo? ¿Cómo acabó?» **D4** «¿Cuándo fue la última reclamación, de un cliente por un servicio no hecho o de un trabajador por horas? ¿Qué papeles tenía para responder?» D5 «¿Hubo dinero, un descuento, una penalización o un cliente en juego? ¿Cuánto, más o menos, si puede decirlo?» D6 «¿Cuántas veces le ha pasado algo parecido este año? Intente recordar fechas y no una cifra redonda.» |
| V3. Sabemos quién compra | **D7** «El sistema que usan hoy para fichar o para los partes, ¿quién lo eligió, quién lo firmó y quién lo paga?» D8 «¿Quién lo usa cada día y quién protesta cuando falla?» |
| V4. Los sistemas actuales no cubren el caso | **D9** «¿Qué usan hoy exactamente: papel, hoja de cálculo, WhatsApp, un reloj, una aplicación? ¿Me enseña cómo lo hace, sin nombres reales?» **D10** «¿Qué le falla de eso? ¿Qué hace usted a mano cada semana para arreglarlo?» D11 «¿Ha probado otra cosa y la dejó? ¿Por qué?» **D12** «¿Qué pierden por falta de prueba: horas, servicios, contratos, tiempo discutiendo?» D13 «¿Su cliente final le pide algún informe o prueba de que el servicio se hizo? ¿Cada cuánto?» (pista para V2) |

**Preguntas de seguimiento,** siempre que la persona generalice: «¿Cuándo fue la última vez?», «Cuénteme paso a paso qué pasó», «¿Y después?», «¿Quién más lo supo?». No sugieras respuestas y no completes sus frases.

**Señales a escuchar.** Señal fuerte: una fecha o época concretas, un cliente o un importe (aunque sea aproximado), una consecuencia, un tiempo gastado, un trabajo manual que repiten cada semana o un papel que enseñan. Señal débil: «sería útil», «claro que sí», «eso pasa siempre» sin caso. Alerta: solo habla de intención, no recuerda ningún caso, el caso es de otra persona o tiene un interés personal en agradarte. Anótalo en una hoja con una fila por caso: fecha aproximada, qué pasó, consecuencia, prueba que tenía, cómo se resolvió.

**Criterios de parada en la conversación.** Se corta el bloque cuando se han obtenido dos casos concretos con consecuencia, cuando pasan los 17 minutos o cuando la persona se muestra incómoda. Después de una pregunta sin respuesta, se pasa a la siguiente sin insistir.

**Criterios de parada del conjunto,** que desarrollan los del plan (PLAN_VERIFICACION_Y_ESCALAMIENTO, sección 3) [V]. El plan pide de cinco a diez conversaciones [V] y estos números son [NV]. Tras ocho conversaciones, se detiene y se revisa V1 si menos de tres personas aportaron un caso concreto con consecuencia. Se revisa V3 si en cinco de ocho quien paga no es a quien se ha llegado, y V4 si en cinco de ocho el sistema actual cubre lo esencial sin que nadie lo quiera cambiar. Se revisa también el reparto de móviles si la mayoría usa iPhone y no acepta otra cosa. Cada una de estas señales se registra con el número de conversaciones que la sostienen, y la decisión de parar o seguir es del propietario.

<!-- pagina -->
## Anexo A. Hoja de información y consentimiento

<!-- hoja -->

**Sesión sobre dibujos de pantallas de un programa de gestión de presencia** (nombre provisional: Kanten Ops). Responsable: [por definir; hoy no existe entidad jurídica]. Contacto: [nombre, correo, teléfono].

1. **Qué es.** Le enseñamos dibujos de pantallas de un programa que todavía no existe, le pedimos que haga unas tareas con ellos y que cuente casos de su trabajo. Dura unos 65 minutos. No es una venta ni una prueba de su trabajo: se prueban los dibujos, no a usted.
2. **Qué anotamos.** Tomamos notas a mano con un código en lugar de su nombre. No anotamos nombres de compañeros ni de clientes. Si usted lo acepta, grabamos solo el audio, sin imagen. El audio se pasa a texto en un equipo propio y se borra al revisar la transcripción, como máximo en [por definir] días.
3. **Qué no hacemos.** No grabamos imagen. No pedimos datos de salud. No usamos datos reales de trabajadores ni de clientes en los dibujos. No contamos a su empresa lo que usted diga con su nombre ni lo usamos para evaluarle.
4. **Sus derechos.** Participar es voluntario. Puede saltarse preguntas, parar cuando quiera y pedir que se borre lo que dijo, sin dar motivos, hasta el [por definir]. No pasa nada por decir que no. Puede pedir ver, corregir o borrar sus datos escribiendo al contacto.
5. **Cuánto tiempo guardamos las notas y quién las ve.** [Por definir.]
6. **Para qué usamos lo que diga.** Para mejorar el diseño. En los informes aparecerá sin nombre ni empresa identificable.

☐ Acepto participar. ☐ Acepto la grabación de audio, sin imagen. ☐ Acepto que se use una cita mía sin identificarme.

Nombre: ______________ Fecha: ________ Firma: ______________

Quien conduce la sesión: ______________ Firma: ______________ (copia para la persona)

<!-- /hoja -->

<!-- pagina -->
## Anexo B. Hoja de observación

<!-- hoja -->

Sesión: ______ Perfil: ______ Fecha: ______ Éxito: E sin ayuda, A con ayuda o fuera de tiempo, F fracaso, N no aplica. Ayuda 0 a 3. Errores e1 a e6. Severidad 0 a 4.

| Tarea y maqueta | Segundos | Éxito E A F N | Ayuda 0 a 3 | Errores e1 a e6 | Citas textuales | Sev. 0 a 4 |
|---|---|---|---|---|---|---|
| T01 (M01) Primer vistazo | | | | | | |
| T02 (M01) Estado del sistema | | | | | | |
| T03 (M02) Quién falta | | | | | | |
| T04 (M02) Entrada sin salida | | | | | | |
| T05 (M02) Distintivo G3 | | | | | | |
| T06 (M02) Motivos | | | | | | |
| T07 (M02) Decidir sobre un evento | | | | | | |
| T08 (M02) Zona bajo el mínimo | | | | | | |
| T09 (M02) Exportar el listado | | | | | | |
| T10 (M03) Fichar | | | | | | |
| T11 (M03) Sin red | | | | | | |
| T12 (M03) Estados y horas | | | | | | |
| T13 (M03) Pedir corrección | | | | | | |
| T14 (M04) Priorizar rondas | | | | | | |
| T15 (M04) Leer A2 | | | | | | |
| T16 (M04) Evaluador | | | | | | |
| T17 (M05) Asignar orden | | | | | | |
| T18 (M05) Actas | | | | | | |
| T19 (M06) Huecos | | | | | | |
| T20 (M06) Avisos y franja | | | | | | |
| T21 (M07) Evacuación | | | | | | |
| T22 (M07) Visita pasada | | | | | | |
| T23 (M08) Asumir | | | | | | |
| T24 (M08) 112 y protección | | | | | | |
| T25 (M09) Añadir widget | | | | | | |
| T26 (M09) Quitar bandeja | | | | | | |
| T27 (M09) Impacto y vuelta atrás | | | | | | |

<!-- /hoja -->

<!-- pagina -->
## Anexo C. Resumen de una página para llevar en la mano

<!-- hoja -->

**Orden de la sesión (65 min).** Bienvenida y firma 5. Contexto C1 a C5 y Bloque D sin pantallas 17. Transición 3. Tareas 25. Comprensión 5. Confianza 5. Cierre 5.

**Reglas de oro.** No explicar. No guiar. No defender. Diez segundos de silencio. Ayuda en tres escalones y anotada. Pensar en voz alta. Anotar lo que hacen, no solo lo que dicen.

**Escalones de ayuda.** 1 repetir el enunciado. 2 «¿Qué esperaría encontrar?». 3 señalar la zona (tarea con ayuda).

**Frases útiles.** «Gracias, lo anoto». «No hay respuesta correcta». «¿Qué cree usted?». «¿Qué esperaba encontrar?». «Dígame en voz alta lo que va pensando».

**Preguntas núcleo del Bloque D.** D1 última ausencia que supo tarde. D3 alguien dijo que fichó y no se pudo comprobar. D4 última reclamación y papeles. D7 quién eligió, firmó y paga el sistema actual. D9 qué usan hoy y cómo. D10 qué falla y qué hacen a mano. D12 qué pierden por falta de prueba.

**Éxito y severidad.** E, A, F, N. Severidad 0 a 4. Severidad 4: lee G como nota de la persona, cree que el programa avisa al 112, cree que el aviso certifica el convenio, acusa a un trabajador.

**Parar** cuando la persona quiera, sin preguntar el motivo. Dos casos concretos con consecuencia bastan para cerrar el bloque D.

**Después.** Hoja de resultados en diez minutos. Audio a texto y borrado en 48 horas. Nada de nombres en las notas.

<!-- /hoja -->

<!-- pagina -->
## Anexo D. Miniaturas de las maquetas y tarjetas de texto


Los PNG a tamaño completo están en `maquetas/`. Imprímelos en A4 horizontal y numéralos.

| | | |
|---|---|---|
| ![Maqueta 01](maquetas/maqueta_01_panel_base.png)<br>**Maqueta 01**, panel base común<br>T01 a T02 | ![Maqueta 02](maquetas/maqueta_02_L1_supervisor.png)<br>**Maqueta 02**, L1, vista del supervisor<br>T03 a T09 | ![Maqueta 03](maquetas/maqueta_03_L1_movil_operario.png)<br>**Maqueta 03**, L1, móvil del operario<br>T10 a T13 |
| ![Maqueta 04](maquetas/maqueta_04_L2_rondas.png)<br>**Maqueta 04**, L2, rondas<br>T14 a T16 | ![Maqueta 05](maquetas/maqueta_05_L3_ordenes.png)<br>**Maqueta 05**, L3, órdenes<br>T17 a T18 | ![Maqueta 06](maquetas/maqueta_06_L4_turnos.png)<br>**Maqueta 06**, L4, turnos<br>T19 a T20 |
| ![Maqueta 07](maquetas/maqueta_07_L5_visitantes.png)<br>**Maqueta 07**, L5, visitantes<br>T21 a T22 | ![Maqueta 08](maquetas/maqueta_08_L6_seguridad.png)<br>**Maqueta 08**, L6, seguridad<br>T23 a T24 | ![Maqueta 09](maquetas/maqueta_09_modo_edicion.png)<br>**Maqueta 09**, modo edición<br>T25 a T27 |

**Tarjetas de texto para la sección 5.4** (recortar). Son los textos del diseño (PANELES_POR_LINEA, principio 3) [V].

<!-- hoja -->

| Tarjeta | Texto |
|---|---|
| E1 | «Nada exige acción ahora, última comprobación a las 09:41.» |
| E2 | «Sin eventos hoy en esta zona.» |
| E3 | «Dato de hace 14 min.» |
| E4 | «Sin conexión: última copia recibida a las 09:12, hace 29 min.» |

<!-- /hoja -->
