# Nota de diseño de la capa de IA de OpskrOn

Versión 0.1, borrador para aprobación, 24 de noviembre de 2026. Esta nota propone un diseño y no lo implementa: OpskrOn no tiene todavía código ni clientes de pago. Cada dato lleva su marca: **[V]** leído hoy en la fuente (texto oficial o archivo LICENSE), **[R]** fuente secundaria o dato citado por otro documento, **[NV]** sin verificar, y **[por definir]** para umbrales y plazos que solo se pueden fijar con datos reales de campo. **No es asesoramiento jurídico.** Un abogado en España debe revisar todo el marco legal antes de comercializar nada. Los límites de verificación de esta nota, entre ellos los sitios que no se pudieron abrir, están en el anexo B.

## 1. Resumen y respuesta honesta

El propietario quiere retomar tres capacidades que el análisis había dejado fuera por prudencia: análisis de calidad de fotos, detección compleja de anomalías y reconocimiento de voz. La respuesta honesta tiene tres partes.

**La tecnología y las licencias no son el obstáculo.** Existen modelos de voz con código y pesos bajo licencia MIT [V], bibliotecas de visión con licencia Apache [V], métodos estadísticos de anomalías con licencias permisivas [V] y herramientas para probar la resistencia a instrucciones ocultas [V].

**La prudencia anterior tenía otras tres razones que siguen en pie.** La legal: la salida de estas capacidades acaba casi siempre en una opinión sobre el trabajo de una persona, y el anexo III, punto 4, del Reglamento de IA clasifica como alto riesgo los sistemas que asignan tareas según comportamientos individuales o supervisan y evalúan el rendimiento de los trabajadores, con obligaciones exigibles desde el 2 de diciembre de 2027 [V]. La de datos: OpskrOn no tiene un solo dato de campo, y un modelo de voz, de foto o de anomalías no se valida con datos sintéticos. La de plataforma: el producto debe funcionar sin red, en móviles económicos y con una aplicación ligera.

**La ruta propuesta tiene puertas.** Cada capacidad sube por peldaños con una puerta medible. Los bajos se pueden construir ya: dictado de notas con confirmación de la persona, comprobación técnica de fotos y anomalías de dispositivo y de cadena. Los altos, como puntuar la calidad de fotos, los modelos aprendidos de anomalías y las órdenes de voz abiertas, dependen de datos que solo darán los pilotos y de un dictamen que puede convertirlos en sistemas de alto riesgo. El último peldaño de cada escalera queda cerrado por política. La nota separa además las anomalías técnicas, de bajo riesgo y alto valor, de las de comportamiento de personas, donde está el riesgo legal.

La premisa comercial se mantiene: OpskrOn vende evidencia y trabajo de campo, y la IA es el motor interno que lo hace más barato de atender, más fácil de empezar y más creíble. No anunciarla como línea no dispensa de informar de ella a quien la usa o la sufre (sección 9).

## 2. Premisa y principios

### 2.1 Premisa

Los clientes de OpskrOn piden un registro íntegro, un parte que se completa en menos tiempo y un alta que no exige formación. No piden inteligencia artificial. La IA entra donde baja el coste o sube la confianza: en la atención al cliente y en el alta, donde reduce horas humanas; en el arranque, donde convierte una hoja de cálculo en un borrador de configuración; y en el núcleo de evidencia, donde las comprobaciones técnicas, por ejemplo de una foto, refuerzan lo que el libro ya garantiza. Nunca sustituye a una persona en una decisión sobre otra.

Esto no equivale a ocultarla. Hay que declararla en la documentación y en el producto aunque no sea un reclamo: el artículo 50 del Reglamento de IA exige informar a quien interactúa con un sistema de IA [V]; el Real Decreto 723/2026 obliga al empleador a informar por escrito a cada trabajador de la existencia de sistemas algorítmicos o automatizados de decisión y, si deciden condiciones de trabajo, de sus pautas y reglas [V]; y el artículo 64.4.d del Estatuto de los Trabajadores da a la representación legal el derecho a conocer sus parámetros y reglas [V]. OpskrOn entregará a cada cliente una ficha de transparencia por función con IA o con reglas automáticas.

### 2.2 Principios

1. **No se vende IA.** Se venden productos y servicios de evidencia de presencia y de trabajo de campo. Ninguna línea, plan ni módulo lleva IA en su nombre.
2. **Una sola capa gobernada.** Todo uso de un modelo pasa por la pasarela de la sección 4, sin llamadas sueltas.
3. **La IA nunca crea ni altera evidencia.** La evidencia nace en el dispositivo y en el servidor con las reglas del libro. Una salida de modelo solo entra como anotación derivada, confirmada por una persona.
4. **Ninguna decisión automatizada sobre trabajadores.** La IA no propone ni ejecuta sanciones, descartes, puntuaciones de rendimiento ni clasificaciones de personas. La revisión humana debe ser real: la AEPD señala que quien revisa debe poder valorar críticamente el resultado y apartarse de él sin quedar condicionado de hecho [V].
5. **El trabajo sin red no se rompe.** El núcleo no espera a la pasarela: sin ella, el producto funciona sin IA.
6. **Datos en la UE y encargo de tratamiento.** Todo modelo y subencargado se registra con país, transferencia, retención y prohibición de entrenar con datos de clientes.
7. **Minimización.** Los modelos reciben seudónimos y no nombres ni documentos, y no se conserva audio. Imágenes y contenido solo se guardan si una política lo manda.
8. **Tope de coste.** Hay tope por cliente, por trabajador y por tarea, con degradación hacia un modelo más barato o hacia el funcionamiento sin IA. Los valores son [por definir].
9. **Prohibido por política.** Inferir emociones, identificar o verificar por voz o por cara, clonar voces, ordenar a trabajadores y puntuar a visitantes. Lo que pueda ser de alto riesgo exige una decisión expresa del propietario.
10. **Lo que no se mide no se activa.** Cada tarea tiene conjunto de evaluación, responsable humano y una puerta medible antes de pasar a producción.

### 2.3 Lenguaje comercial permitido

La descripción ampliada fija el lenguaje de promesas (sección 4.3). Para la IA se añade una regla: nunca se promete un resultado «con IA». Se describe el resultado.

| Permitido | No permitido |
|---|---|
| «La foto se comprueba al momento: si sale borrosa, la aplicación pide repetirla» | «Detecta el fraude con IA» |
| «Parte dictado y confirmado por la persona» | «Reconocimiento por voz del trabajador» |
| «Avisos para revisar, con el motivo a la vista, que decide una persona» | «Puntuación de rendimiento» o «ranking de equipos» |
| «Evidencia de presencia con un nivel de garantía» | «Cumple el Reglamento de IA» o «sin sesgos» |
| «Alta guiada: sube tu hoja de cálculo y revisa el borrador» | «Automático, sin revisión» |
| «Ficha de transparencia de cada función automática» | «IA que evalúa la calidad de tu plantilla» |

## 3. Los tres niveles y la condición previa de datos

### 3.1 En el producto

Son las funciones que ve el cliente o el trabajador: lectura en voz alta, dictado de notas, comprobación técnica de fotos, avisos de anomalías, asistente sobre manuales, traducción de instrucciones, importador de plantillas y configurador de sedes. Es el nivel con más riesgo legal, porque trata datos de trabajadores.

### 3.2 En la operación de OpskrOn

Son las tareas internas donde un agente o un modelo ahorra horas humanas: respuesta asistida en soporte de primer nivel con base de conocimiento, borradores de informes de implantación a partir de métricas sin datos personales, análisis de registros sin datos personales, vigilancia de plazos normativos y revisión de textos comerciales contra la lista de términos prohibidos. Siguen las reglas del organigrama para agentes de IA: trabajan en desarrollo y preproducción con datos sintéticos, no tocan producción ni secretos, y toda salida con consecuencias la aprueba una persona. Es el nivel de menor riesgo y retorno más rápido.

### 3.3 En la logística de equipos

Son las tareas sobre placas, tarjetas, terminales, lectores y baterías: reposición, devoluciones, fallos y fin de vida. La auditoría B inventarió 32 activos y el organigrama reconoce que no existe todavía un inventario por identificador ni recepción de lotes [R]. Este nivel es el que menos necesita IA hoy y el que más necesita datos.

### 3.4 Condición previa: el registro de activos

Ningún modelo de previsión de fallos o de stock tiene sentido sin un registro de activos por identificador, con lote, fabricante, fecha de alta, instalación, centro, asignación, sustitución, devolución, avería y baja. Con tres a cinco clientes en E1 habrá decenas de placas y pocos terminales, cifras con las que no se estima ninguna tasa de fallo. La secuencia es registrar por identificador, alertar por reglas simples, como stock mínimo y garantía próxima a vencer, y solo con un año de histórico y cientos de unidades, [por definir], probar una previsión con modelos. Hasta entonces la logística no usa IA.

## 4. Arquitectura: una pasarela de IA única

![La pasarela de IA, con sus siete etapas, el registro de uso y el límite con el libro de evidencia.](diagramas_ia/pasarela_ia.svg)

### 4.1 Las siete etapas

Toda petición a un modelo recorre siete etapas, en este orden y sin atajos.

1. **Identidad y cliente.** La pasarela lee el cliente del claim firmado de la sesión mediante la función auxiliar única del proyecto. Ninguna petición lleva su propio `tenant_id` como dato de confianza (CLAUDE.md, sección 4).
2. **Manifiesto de la tarea.** Cada tarea es un dato versionado, como las reglas de política: propósito, clase de dato permitida, clase de riesgo, modelos permitidos, tope, necesidad de aprobación humana, conjunto de evaluación y estado. Una tarea sin manifiesto no se ejecuta. Sigue los tres niveles de configuración (plataforma, cliente y centro) y se activa por feature flag de cliente.
3. **Redacción y seudónimos.** El texto pasa por un detector de datos personales antes de salir. El libro ya usa seudónimos de trabajador y la pasarela envía esas referencias. Microsoft Presidio, con licencia MIT [V], incluye un reconocedor del NIF español [V]; su precisión sobre nombres, NIE y teléfonos en textos de campo no está medida [NV].
4. **Topes.** Contadores por cliente, por trabajador y por tarea, en unidades de uso (llamadas, minutos de audio, imágenes, tokens) y no en dinero. Al superar el tope, la tarea degrada a un modelo más barato, a una respuesta en caché o al modo sin IA. El dato individual del tope no se muestra a supervisores, para que no sirva de vigilancia.
5. **Elección del modelo.** Una tabla decide según la tarea y la clase de dato. Un manual puede ir a un proveedor de la UE con contrato. Los eventos seudonimizados solo van a modelos propios o a proveedores de la UE con encargo, sin retención ni entrenamiento. La voz y las imágenes con posibles personas solo van a modelos propios o locales. Los datos biométricos y de categorías especiales no se envían nunca.
6. **Validación de la salida.** Se valida contra un esquema, se escapa antes de mostrarse y nunca se interpreta como instrucción. Una salida fuera de esquema hace que la tarea falle hacia el modo sin IA.
7. **Aprobación humana.** Lo que produce texto con efectos, anotaciones o configuración pasa por una persona con tiempo, información y autoridad para cambiarlo. La pasarela registra las discrepancias con la propuesta: una ausencia sistemática de discrepancias indica dependencia práctica del modelo, según la AEPD [V], y se revisa.

### 4.2 Registro de uso y libro inmutable

Cada llamada deja una fila en un registro de solo inserción: tarea y versión, modelo y versión, huella de la entrada, unidades, latencia, resultado, evento al que ayuda y decisión humana. No guarda contenido por defecto, y si una tarea lo necesita, su manifiesto lo declara con plazo y base. Lleva una cadena por cliente y su raíz entra en el lote de sellado del libro. El Reglamento de IA exige a quien despliega sistemas de alto riesgo conservar sus registros al menos seis meses [V], de modo que el diseño ya los conserva.

El libro de evidencia queda fuera del alcance de la IA. Una sugerencia confirmada, por ejemplo una nota dictada o una marca de foto borrosa, se escribe como evento derivado de un tipo separado, con el sistema y la persona como autores, la versión de la tarea y la huella del evento o del objeto al que se refiere. El evento original no cambia y su hash no se recalcula. Los informes muestran el origen: «sugerido por el sistema, confirmado por esta persona». Los datos personales de la anotación viven en la tabla borrable y el libro conserva solo el seudónimo.

### 4.3 Aislamiento entre clientes

Manifiestos, contadores, registro de uso y muestras de evaluación llevan `tenant_id` y RLS, y cada migración incluye la prueba entre dos clientes que exige CLAUDE.md. Las cachés se clavan por cliente. Los índices de manuales, si se usa pgvector, con licencia PostgreSQL según el descubrimiento E [R], son por cliente. No se ajusta ni se entrena ningún modelo con datos de varios clientes, y un prompt nunca incluye datos de otro. El acceso de soporte al registro de uso pide motivo, ticket y consentimiento del administrador.

### 4.4 Qué ocurre sin red

| Capacidad | Sin red |
|---|---|
| Lectura en voz alta | Funciona con las voces del dispositivo |
| Dictado | Solo con un modelo local descargado. Si no, la persona escribe. No existe cola de audios pendientes |
| Fotos | Las pruebas deterministas, como nitidez y exposición, corren en el dispositivo. Las pesadas esperan a la sincronización y quedan «pendientes de comprobar» |
| Anomalías | Se calculan en el servidor tras sincronizar. Los eventos sin red ya entran en cuarentena por la calidad del tiempo |
| Asistente sobre manuales | Muestra los pasajes descargados. La respuesta redactada espera a la red |
| Pasarela caída | Toda ruta con IA falla hacia el modo sin IA. El camino de la evidencia nunca llama a la pasarela de forma síncrona |

### 4.5 Versiones, evaluación y defensa frente a instrucciones ocultas

Cada tarea fija modelos y versión. Cambiar de modelo o de prompt es un cambio con revisión: se prueba contra el conjunto de evaluación de la tarea, corre primero en modo sombra y se activa por cliente. Promptfoo, MIT [V], versiona casos y compara versiones; jiwer, Apache 2.0 [V], mide el error de palabras en voz. Dos rutas por tarea reducen la dependencia de proveedor, con ese conjunto como prueba de equivalencia.

Los manuales de clientes, las notas, el texto de una foto y la voz ambiente son datos no fiables. La AEPD describe la inyección directa e indirecta, el envenenamiento de memorias y de índices de consulta, y la mayor exposición de los sistemas multimodales, y recomienda separar datos e instrucciones, limitar los privilegios de las herramientas y validar las entradas en cada etapa [V]. Su «Regla de 2» dice que un componente no debe reunir a la vez entrada no controlada, acceso a información sensible y capacidad de actuar [V]. OpskrOn la adopta: las tareas son de un solo propósito, leen y proponen, y ninguna tiene herramienta para escribir evidencia, cambiar permisos o enviar mensajes. Cada versión pasa pruebas de manipulación con garak, Apache 2.0 [V], PyRIT, MIT [V], y casos de intrusión de promptfoo, más un corpus propio con PDF, notas, fotos con texto y audio con órdenes ocultas.

### 4.6 Adoptar, adaptar, construir

LiteLLM tiene licencia MIT salvo su carpeta `enterprise` [V]; ofrece un proxy con claves y presupuestos por usuario y equipo [NV] y es el candidato a **adaptar** tras una prueba de tres días, según la regla de descubrimiento. El plan B es **construir** una pasarela fina sobre funciones del servidor y contadores en Postgres, con pgmq y pg_cron del catálogo. Langfuse, MIT salvo sus carpetas `ee` [V], serviría para trazas, pero estas guardan contenido y el registro propio basta para empezar. Seldon Alibi Detect queda descartado por su licencia BSL 1.1 [V].

## 5. Catálogo de experiencias por riesgo y valor

La escala de riesgo es: **R0** sin datos de personas; **R1** datos seudonimizados sin efecto sobre personas; **R2** datos de personas con confirmación humana; **R3** posible evaluación de personas o contenido sensible, con posible alto riesgo; **R4** prohibido por política. Las etapas son las del plan de verificación: E0 verificación, E1 rebanada completa, E2 profundizar, E3 más líneas, E4 más sectores, E5 madurez.

| ID | Experiencia | Nivel | Valor | Riesgo | Etapa | Puerta principal |
|---|---|---|---|---|---|---|
| P1 | Lectura en voz alta con voces del dispositivo | Producto | Medio | R0 | E1 | Ya decidida. Probar voces en gama baja |
| P2 | Importador asistido de plantillas y hojas de cálculo | Producto | Alto | R1 | E1 a E2 | Solo cabeceras y muestras sintéticas. Aprueba el administrador |
| P3 | Configurador de sedes, zonas y política desde una descripción | Producto | Alto | R1 | E2 | Borrador versionado con vista previa |
| P5 | Dictado de notas y partes (V1) | Producto | Alto | R2 | E2 | Sección 6.1 |
| P6 | Comprobación técnica de fotos (F1) | Producto | Alto | R2 | E3 | Sección 6.2 |
| P7 | Asistente sobre manuales con citas obligatorias | Producto | Medio | R1 | E3 | Embeddings en español y prueba con PDF hostiles |
| P9 | Puntuación de confianza con motivos, por reglas (A0) | Producto | Alto | R3 | E1 | Dictamen jurídico y ficha de transparencia |
| P10 | Anomalías técnicas de dispositivo y cadena (A1) | Producto | Alto | R1 | E2 | Sección 6.3 |
| P11 | Anomalías estadísticas por zona y dispositivo (A2) | Producto | Medio | R2 | E3 | Etiquetas de supervisores del piloto |
| P12 | Reconocimiento de elementos en foto (F2) | Producto | Medio | R3 | E4 | Precisión y decisión sobre alto riesgo |
| P13 | Calidad de foto como ayuda de muestreo (F3) | Producto | Medio | R3 | E4 a E5 | Acuerdo entre inspectores y dictamen |
| P14 | Modelos aprendidos de anomalías (A3) | Producto | Medio | R3 | E4 a E5 | Falsos positivos y sesgo medidos |
| P15 | Órdenes de voz abiertas con borrador (V3) | Producto | Bajo | R2 | E4 | Cero acciones sin confirmar |
| O1 | Soporte de primer nivel asistido con base de conocimiento | Operación | Alto | R1 | E2 | Aprueba una persona, sin datos personales |
| O2 | Agentes de desarrollo bajo revisión humana | Operación | Alto | R0 | Ya en marcha | Reglas del organigrama 9.4 |
| O3 | Vigilancia de plazos, triaje de incidencias con metadatos y revisión de textos comerciales contra términos prohibidos | Operación | Medio | R0 a R1 | E0 a E2 | Una persona revisa cada cifra y cada texto |
| L1 | Trazabilidad de equipos por identificador, sin IA | Logística | Alto | R0 | E1 | Registro de activos |
| L2 | Alertas de reposición y garantía por reglas, sin IA | Logística | Medio | R0 | E2 | Umbrales por definir con el primer lote |
| L3 | Previsión de stock y de fallos con modelos | Logística | Medio | R0 | E4 a E5 | Histórico por identificador de un año o más [por definir] |
| X | Inferir emociones, fatiga o salud; identificar o verificar por voz o cara; clonar voces; ordenar a trabajadores; puntuar visitantes | Cualquiera | n/a | R4 | Nunca | Cerrado por política |

P2, P3, O1 y P5 son la primera tanda, con mejor relación entre valor y riesgo. P9 es especial: ya forma parte del diseño de L1 y es la pieza con mayor exposición legal que OpskrOn tiene hoy, porque puntúa eventos de trabajadores.

## 6. Ruta para retomar las tres capacidades

![Las tres escaleras de voz, fotos y anomalías, con su etapa y su puerta entre peldaños.](diagramas_ia/escalera_capacidades.svg)

### 6.0 Lo que cambia respecto a la prudencia anterior

El propietario dice que había más miedo que razones. Acierta en la disponibilidad de recursos y se queda corto en tres cosas. El cuello de botella no es el modelo sino la **etiqueta**: nadie ha etiquetado fotos, audios ni eventos de OpskrOn, y los fraudes confirmados serán raros, por lo que un detector supervisado no es viable y uno no supervisado marca lo raro, no lo fraudulento. El riesgo legal **está en el destino de la salida y no en el modelo**: la misma comprobación de nitidez es inocua si ayuda a repetir una foto y es sensible si alimenta un resultado por trabajador. Y la **capacidad de revisión humana** es hoy nula, porque el organigrama reconoce que no hay un perfil técnico humano que apruebe las piezas críticas [R], y los agentes no pueden absorber esa revisión.

### 6.1 Escalera A: voz

#### V0. Lectura en voz alta (E1)

Ya decidido: la voz del dispositivo lee descripciones, pasos y valores, sin capturar audio. Es la base del resto, porque la lectura de vuelta controla las cifras dictadas. Piper queda descartado por su licencia, según el catálogo de reutilización [R].

#### V1. Dictado de notas y partes (E2)

**Qué se construye.** Un botón de pulsar y hablar en la nota o el parte, nunca un micrófono abierto. El audio se transcribe a un borrador editable que la persona lee, corrige y confirma con un gesto deliberado. Solo entonces nace el evento de nota, con la persona como autora y la marca «dictado» con la versión del modelo. El audio se descarta al terminar la transcripción, y no se encola ni se guarda. No se identifica al hablante, no se calcula huella de voz y no se infiere emoción, cansancio ni salud. Las cifras y unidades de seguridad, como dosis o medidas, no se aceptan sin lectura de vuelta con la voz sintética y confirmación.

**Recursos.** Adaptar, no construir. En un servidor propio en la UE, faster-whisper, MIT [V], con modelos de la familia Whisper, cuyo código y pesos publica OpenAI bajo MIT [V]. En el dispositivo, Transformers.js, Apache 2.0 [V], con un modelo pequeño de descarga opcional, o sherpa-onnx, Apache 2.0 [V]; los modelos que carguen llevan licencia propia [NV]. whisper.cpp, MIT [V], solo con contenedor nativo. Un servicio comercial en la UE es posible, como la familia Voxtral de Mistral, con modelos abiertos Apache 2.0 y español [R], pero exige encargo de tratamiento y retención cero [NV]. El reconocimiento integrado del navegador no sirve para datos de trabajadores: en Chrome suele enviar el audio a un servidor del fabricante, sin encargo [NV].

**Datos y etiquetas.** Un corpus propio de frases guiadas, con vocabulario del dominio, acentos y ruido de campo, grabado por voluntarios. En el piloto, la tasa de edición de la persona sobre el borrador, sin audio.

**Avisos y consentimientos.** El cliente informa a los trabajadores y activa la función por centro. Es opcional y siempre cabe escribir. No se apoya en el consentimiento del trabajador, base frágil en el empleo según la AEPD [V]. Los voluntarios del corpus no son empleados de un cliente y firman un consentimiento explícito y revocable.

**Evaluación.** Error de palabras y de caracteres en español con ruido, por acento y dispositivo; error en cifras y unidades; texto inventado en silencio y ruido, fallo que se describe en esta familia [NV]; tasa de edición en el piloto. Umbrales: [por definir].

**Riesgo legal y revisión.** La voz es un dato personal y, si se procesa para identificar, es biométrica del artículo 9 del RGPD [V]. La AEPD advierte que el análisis de la voz puede revelar salud y problemas físicos o psicológicos [V], y el Reglamento de IA prohíbe inferir emociones en el trabajo [V]. El abogado revisa el texto informativo, el artículo 89 de la LOPDGDD, que admite grabar sonidos solo ante riesgos relevantes para la seguridad y con proporcionalidad [V], si el pulsar y hablar queda fuera de ese supuesto [NV], y el contrato con cualquier subencargado.

**Puerta.** Corpus superado en gama baja, evaluación de impacto firmada por el cliente piloto, servidor propio o contrato de subencargado listos, y arquitectura y seguridad cubiertas por personas.

#### V2. Navegación con vocabulario cerrado (E3)

Una docena de órdenes que no cambian estado, como «siguiente», «repetir» o «leer paso», útiles con guantes. Se hacen con detección local de palabras clave, con sherpa-onnx [V] si admite esa función [NV], o con botones grandes. Los datos son frases guiadas en ruido y la evaluación mide falsas activaciones por hora y rechazos, [por definir]. Una escucha continua sería grabación de sonido y queda descartada: la orden exige pulsar. **Puerta:** error medido en campo y cero efectos sobre la evidencia.

#### V3. Órdenes ricas con borrador y confirmación (E4)

El trabajador dicta una frase abierta y un modelo de lenguaje, a través de la pasarela, la convierte en un borrador estructurado, por ejemplo «anota dos sacos en la orden de hoy». Un toque lo confirma y nada se ejecuta sin él. Los datos son frases reales de pilotos, solo de quien lo acepte, y la evaluación mide borradores correctos y borradores peligrosos, [por definir]. El riesgo es una orden mal entendida o una voz ambiente que dé instrucciones, y se acota con el pulsar, la confirmación y la regla de 2 [V]. **Puerta:** cero acciones sin confirmar en las pruebas de manipulación.

#### V4. Cerrado por política

Identificar o verificar al trabajador por voz, inferir emoción, estrés, fatiga o salud, clonar voces y fichar por voz. La voz no prueba presencia y es biométrica en cuanto se usa para reconocer a alguien. Reabrirlo exige cambio de política, evaluación de impacto y decisión expresa del propietario.

### 6.2 Escalera B: fotos

#### F0. La foto como objeto sellado (E2 a E3)

Ya diseñada en L3: cámara en directo sin galería, marca en el píxel, huella y firma de dispositivo, y sin posición en los metadatos. No usa IA. Una reserva: una aplicación web quizá no garantice en todos los navegadores que la foto venga de la cámara y no de la galería [NV], así que depende de la decisión entre PWA y contenedor nativo.

#### F1. Integridad técnica de la foto (E3)

**Qué se construye.** Comprobaciones sobre la foto y no sobre su contenido: nitidez, exposición, resolución, duplicado exacto y casi duplicado entre órdenes, indicios de foto de una pantalla, y coherencia con lo que OpskrOn ya genera (hora del ancla, firma del dispositivo, marca en el píxel). Las pruebas deterministas corren en el dispositivo y piden repetir al instante, lo que mejora la evidencia en origen. Las comparaciones entre órdenes corren en el servidor y marcan la foto «para revisar». El resultado es sobre la foto, nunca sobre la persona, y no se agrega por trabajador.

**Una colisión de diseño.** La política de L3 elimina los metadatos de las fotos y esta comprobación los necesita. Además, una foto de cámara en directo desde la web suele llegar sin EXIF, y el EXIF se falsifica con facilidad. Se propone no fiarse del EXIF de cámara, leerlo solo si existe y antes de eliminarlo, y apoyar la coherencia en lo que OpskrOn firma por sí mismo.

**Recursos.** Adoptar OpenCV, Apache 2.0 [V], para nitidez y exposición; imagehash, de tipo BSD [V], para la huella perceptual; exifr, MIT [V], para metadatos. Para la foto de pantalla no hay pieza lista [NV]: se construye con heurísticas de moiré y bordes y, si no bastan, un clasificador pequeño con fotos propias. Detectar imágenes generadas por IA no es fiable hoy [NV]; la defensa es la procedencia: cámara en directo, firma y marca.

**Datos y avisos.** Fotos de pilotos etiquetadas (bien, borrosa, oscura, pantalla, duplicada) y los motivos de retirada del supervisor. Degradaciones sintéticas para fijar umbrales de nitidez y luz, que sí se pueden fabricar; las fotos de pantalla reales las toman personas con dispositivos reales. Se mantienen la instrucción de L3 de no fotografiar personas y la retención por categoría.

**Evaluación.** Precisión y exhaustividad por tipo de marca, falsos rechazos por sesión de trabajo, que miden cuánta repetición molesta, y tiempo añadido. Umbrales: [por definir] con fotos reales de varios centros.

**Riesgo legal y revisión.** Bajo, sin agregado por persona. Las fotos pueden captar a terceros, que son datos personales. El abogado revisa la retención, el bloqueo de datos frente al libro inmutable y que el resultado no evalúe a la persona.

**Puerta.** Umbrales calibrados con fotos reales de varios centros, falsos rechazos bajo un máximo [por definir] y política de retención de fotos aprobada.

#### F2. Reconocer elementos requeridos (E4)

**Qué se construye.** Para las plantillas que lo pidan, comprobar si aparece un elemento exigido: un cartel de suelo mojado, un extintor en su sitio, una bolsa de residuos. El resultado es «detectado», «no detectado» o «dudoso», se muestra al trabajador en el momento y ayuda al supervisor a elegir qué mirar. Nunca rechaza una orden ni puntúa a nadie.

**Recursos.** Tres vías: clasificación sin ejemplos con open_clip, MIT [V], con pesos de licencia propia [NV]; un modelo de visión y lenguaje, con el repositorio de Qwen2.5-VL bajo Apache 2.0 [V] y pesos por ficha [NV]; o un clasificador pequeño por elemento. Se evita la familia YOLO de Ultralytics, que es AGPL v3 [V]. Los modelos de visión y lenguaje son los más expuestos a texto malicioso dentro de la imagen [V].

**Datos y evaluación.** Cientos de fotos por elemento, con variedad de luz y ángulo [por definir], etiquetadas por supervisores, y un conjunto de prueba bloqueado. Se mide precisión y exhaustividad por elemento, tasa de «dudoso» y comparación con un supervisor.

**Riesgo legal y revisión.** Aquí empieza la zona de riesgo: comprobar si un paso del trabajo se hizo puede leerse como supervisión del rendimiento, y el borrador de la Comisión lo interpreta de forma amplia [R]. Se mitiga evaluando el estado del objeto, sin agregar por trabajador y con decisión humana. El abogado dictamina si es alto riesgo y si cabe la excepción de tarea limitada o preparatoria del artículo 6.3 [V], que no ampara elaborar perfiles de personas [V].

**Puerta.** F1 en producción con precisión medida, dictamen escrito, decisión del propietario sobre aceptar o no obligaciones de alto riesgo y evaluación de impacto del cliente.

#### F3. Calidad de la foto como ayuda de muestreo (E4 a E5)

**Qué se construye.** Una puntuación ordinal de la calidad visible de una tarea, usada solo para decidir qué tareas revisa antes un inspector, nunca como juicio sobre el trabajo ni sobre la persona. Se calibra con inspectores y se muestra solo al inspector y en agregados por zona o tipo de tarea.

**Por qué es lo más difícil de la nota.** La limpieza bien hecha es subjetiva y cambia con cada pliego. Antes de entrenar hay que medir el acuerdo entre inspectores, por ejemplo con un coeficiente kappa: si los humanos no coinciden, el modelo no se puede validar. Hacen falta miles de fotos etiquetadas por varios inspectores [por definir], cifra que no darán tres a cinco clientes. Y la foto no se desvincula del todo de la persona, porque la orden la tiene asignada, de modo que la clasificación jurídica sigue abierta.

**Recursos y datos.** IQA-PyTorch, la opción natural para puntuar calidad de imagen, tiene licencia PolyForm Noncommercial [V] y se descarta. Se construye sobre un modelo de imagen permisivo con ajuste fino sobre etiquetas propias de inspectores seudonimizados, con Label Studio, Apache 2.0 [V]. **Evaluación:** acuerdo entre inspectores y correlación del modelo con su consenso, [por definir]. **Avisos:** al cliente y a su representación, conforme al artículo 64.4.d del Estatuto [V].

**Riesgo legal y revisión.** Alto. Es el peldaño más cercano al anexo III, punto 4, letra b, y elaborar perfiles de personas deja en alto riesgo cualquier sistema del anexo III [V]. El dictamen es previo y, si resulta alto riesgo, la decisión es aceptar las obligaciones de proveedor o no ofrecerlo.

**Puerta.** Acuerdo entre inspectores medido, correlación con su consenso sobre un mínimo [por definir], dictamen escrito y decisión expresa del propietario.

#### F4. Cerrado por política

Reconocimiento facial, identificación de personas en fotos, inferencia de emociones, fatiga o salud, y detección de equipos de protección sobre personas, que equivale a videovigilancia. Reabrirlo pasa por el artículo 89 de la LOPDGDD, el artículo 9 del RGPD y una decisión expresa.

### 6.3 Escalera C: anomalías

Hay dos clases de anomalía y la ruta las separa. La **técnica** es cuando el dispositivo, el contador, el reloj o la cadena se comportan de forma imposible o inconsistente, y es de alto valor y bajo riesgo legal. La **de comportamiento** es cuando una persona hace algo distinto de lo habitual, y es la que cae en perfiles, evaluación y alto riesgo.

#### A0. Reglas y puntuación de confianza con motivos (E1)

**Qué se construye.** Lo que ya diseña L1: puntuación de confianza y motivos legibles, con versión de reglas, y cola de revisión. Se propone un cambio: la puntuación pertenece al **evento** y al nivel de garantía, no a la persona. No se muestra agregada por trabajador, y el indicador «tasa de revisiones por trabajador» de T-L1-23 pasa a ser por zona o dispositivo. **Recursos:** construir en SQL y en el motor de reglas versionadas; no hay modelos. **Datos:** resultado de la revisión del supervisor. **Avisos:** ficha de transparencia con reglas y motivos.

**Riesgo legal y revisión.** Es el peldaño con más preguntas abiertas hoy. Una regla escrita a mano quizá no sea un «sistema de IA», que según el Reglamento infiere de la entrada cómo generar resultados [V], pero esa conclusión es [NV]. Aun así puede ser elaboración de perfiles, que el RGPD define incluyendo evaluar la fiabilidad o el comportamiento [V], y el TJUE ha declarado, según la AEPD, que una puntuación puede ser en sí una decisión automatizada si quien decide se apoya mucho en ella [V]. El Real Decreto 723/2026 habla de sistemas algorítmicos o automatizados de decisión sin limitarse a la IA [V], con alcance exacto [NV]. El abogado dictamina estos puntos antes de E1.

**Puerta.** Dictamen escrito, ficha de transparencia, prueba de aislamiento entre dos clientes y falsos positivos medidos en el piloto [por definir].

#### A1. Anomalías técnicas de dispositivo y cadena (E2)

Reglas deterministas de integridad: contadores repetidos o fuera de orden, reloj incoherente con el ancla, huecos en la secuencia de un dispositivo, un dispositivo con dos personas en poco tiempo, ráfagas idénticas y fotos duplicadas. Se construyen con las colas y tareas programadas de Postgres del catálogo, sobre los datos del libro. La evaluación mide la precisión sobre casos sembrados en un simulador de dispositivos y sobre la cola real. El riesgo legal es bajo porque describe dispositivos y no personas. **Puerta:** simulador con fallos inyectados y piloto con etiquetas de supervisores.

#### A2. Estadística por zona y dispositivo con aviso «para revisar» (E3)

**Qué se construye.** Líneas base robustas por zona, dispositivo y franja horaria, con mediana y desviación absoluta, medias móviles y detección de cambios de nivel, y avisos «para revisar» con motivo y gráfica. Las unidades de análisis son zona, dispositivo y cliente, no persona. **Recursos:** scikit-learn, BSD-3 [V], y ruptures, BSD-2 [V]. **Datos:** semanas de eventos de pilotos. **Evaluación:** precisión de los avisos según supervisores, falsos positivos por supervisor y semana, tiempo de resolución y un máximo de avisos por supervisor y día, todo [por definir]. Con pocos problemas reales, hasta una tasa baja de falsos positivos da más avisos falsos que verdaderos. **Riesgo legal:** medio, porque los patrones de zona afectan a quien trabaja allí; el abogado revisa que no se pueda reconstruir una vista por persona. **Puerta:** semanas de datos con etiquetas, falsos positivos bajo el máximo y dictamen sobre el agregado.

#### A3. Modelos aprendidos sobre eventos (E4 a E5)

**Qué se construye.** Modelos no supervisados o semisupervisados, como bosques de aislamiento, sobre rasgos técnicos de los eventos. **Recursos:** scikit-learn [V] y PyOD, BSD-2 [V]; SHAP, MIT [V], para explicar, sabiendo que explicar un bosque de aislamiento es más difícil que explicar una regla; Evidently, Apache 2.0 [V], para vigilar la deriva. Alibi Detect queda descartado por BSL [V]. **Datos:** meses de eventos, que no se mezclan entre clientes sin cláusula y base [NV]. **Evaluación:** la AEPD detalla lo que debe constar en una auditoría verificable: finalidad y alcance, versión, variables probadas, tasas de error, impactos diferenciados, eficacia de la supervisión humana, incidentes y medidas [V]. Se mide también el efecto sobre turnos de noche, jornadas parciales y patrones atípicos legítimos, que el modelo marcará por raros. El artículo 4 bis del Reglamento permite tratar excepcionalmente categorías especiales de datos para detectar sesgos, con condiciones estrictas [V]. **Riesgo legal:** alto. **Puerta:** dictamen, decisión del propietario sobre alto riesgo, falsos positivos y sesgo medidos, y auditoría verificable.

#### A4. Cerrado hasta decisión expresa

Perfiles por persona, detección de colusión con análisis de grafos entre trabajadores, predicción de la propensión de una persona al fraude y ordenación de trabajadores. Es elaboración de perfiles en el trabajo, que el artículo 6, apartado 3, deja siempre en alto riesgo [V]. OpskrOn aborda la colusión por otras vías: separación de funciones, muestreo y auditoría del cliente, que ya figuran en L3.

## 7. Qué puede hacer el motor de desarrollo y qué no

El propietario dice que el motor de programación de OpskrOn, agentes de IA bajo revisión de personas, debe poder desarrollar e implantar estas capacidades. Es cierto en una parte, y esa parte debe quedar escrita.

**Puede, bajo revisión.** Integrar modelos y servicios a través de la pasarela. Montar canalizaciones de audio, imagen y eventos. Construir bancos de evaluación: error de palabras, precisión por marca de foto, reproducción de eventos. Generar degradaciones sintéticas de fotos y flujos sintéticos de eventos para probar canalizaciones y regresiones. Escribir las pruebas de manipulación con garak, PyRIT y promptfoo. Redactar fichas de transparencia, plantillas de evaluación de impacto y notas de descubrimiento, siempre como borrador [NV]. Vigilar la deriva de modelos y licencias.

**No puede.** Validar en condiciones reales de campo, porque exige datos, dispositivos y personas reales. Fijar umbrales. Etiquetar el conjunto de oro, tarea de supervisores e inspectores. Aprobar riesgos legales ni la clasificación de un sistema. Firmar contratos ni encargos de tratamiento. Sustituir la revisión humana de seguridad de la pasarela, del aislamiento entre clientes y de la criptografía. Manejar datos reales de clientes ni grabaciones de trabajadores. Declarar «seguro» un peldaño porque pasen las pruebas.

**Controles propios.** El conjunto de evaluación está bloqueado, tiene dueño humano y ningún agente lo edita, para no optimizar contra la prueba. Un agente que construye una función no la revisa en solitario. Cada tarea tiene un responsable humano y un revisor legal. La AEPD advierte contra cargar sobre la supervisión humana un fallo que es de diseño [V], así que también se revisa el diseño. Y mientras los perfiles de arquitectura y seguridad no estén cubiertos por personas, nada por encima de V0, A0 y A1 debe empezar.

## 8. Recogida de datos desde el primer piloto

El objetivo es conservar la opción de entrenar y evaluar más adelante sin perder la privacidad. La regla es guardar **etiquetas y rasgos, no contenido bruto**, salvo en conjuntos de evaluación pequeños, separados y con plazo.

| Señal o etiqueta | De dónde sale | Para qué | Base y aviso | Retención |
|---|---|---|---|---|
| Resultado de la revisión del supervisor sobre un evento marcado (confirmado, falso positivo, motivo) | Cola de revisión | Evaluar anomalías. Es la etiqueta más valiosa y no cuesta nada | Parte del tratamiento del cliente, con información a los trabajadores | Como el evento |
| Motivos y versión de reglas de cada puntuación; calidad del tiempo, nivel de garantía, dispositivo y navegador | Libro | Reproducir, auditar y dar contexto | Idem | Como el evento |
| Rasgos técnicos de foto (nitidez, brillo, tamaño, huella perceptual), foto retirada y motivo | Dispositivo, servidor y evento de retirada | Calibrar F1 | Idem | Mientras exista la foto y un plazo [por definir] |
| Fotos de un conjunto de evaluación | Cliente piloto que lo acepta por contrato, sin personas | Evaluar F1 y F2 | Aviso a trabajadores y acuerdo con el cliente | Plazo corto y borrado, en almacén separado |
| Transcripción propuesta y corrección de la persona, sin audio | Dictado | Medir la tasa de edición | Igual que la nota | Igual que la nota |
| Audio de voluntarios con frases guiadas | Corpus propio | Evaluar el reconocimiento | Consentimiento explícito y revocable de personas que no son empleados de un cliente | Hasta terminar la evaluación y borrado [por definir] |
| Calificaciones ordinales de inspectores sobre fotos | Herramienta de etiquetado | Acuerdo entre inspectores | Acuerdo con el cliente, inspector seudonimizado | [por definir] |
| Uso de la pasarela: unidades, coste, latencia, resultado y decisión humana | Registro de uso | Coste y calidad | Dato de operación, sin contenido | [por definir] |

Cuatro reglas completan la tabla. **Separar:** los conjuntos de evaluación viven en tablas y almacenes aparte, con RLS, sin copia a desarrollo y con borrado criptográfico, y el libro solo guarda seudónimos. **Cláusula:** usar datos para mejorar un modelo propio de OpskrOn exige una cláusula en el contrato de encargo y una base jurídica, porque un encargado no puede decidir por su cuenta usar datos del cliente para fines propios; la figura de OpskrOn está [NV] y necesita abogado. **Consentimiento:** el del trabajador es una base frágil por el desequilibrio laboral, según la AEPD [V], y por eso los corpus de voz se hacen con voluntarios ajenos. **Protocolo:** cada conjunto lleva su protocolo de evaluación escrito antes de ver resultados y una prueba bloqueada, para que la medición futura sea comparable.

## 9. Marco legal, solo marcado y resumido

No es asesoramiento jurídico. La última columna dice qué debe revisar un abogado. El Reglamento (UE) 2024/1689 se leyó en la publicación del Diario Oficial reproducida por el BOE, y el Reglamento (UE) 2026/1744 en la copia del Diario Oficial descargada de EUR-Lex por la auditoría D, porque hoy EUR-Lex devolvió un desafío anti automatización. No se leyó el texto consolidado ni se comprobaron correcciones posteriores [NV].

| Tema | Qué dice | Fuente y marca | Qué revisa el abogado |
|---|---|---|---|
| Fechas del Reglamento de IA | Aplicable en general desde el 2 de agosto de 2026. Capítulos I y II, con alfabetización y prácticas prohibidas, desde el 2 de febrero de 2025. Alto riesgo del anexo III desde el **2 de diciembre de 2027** y del anexo I desde el 2 de agosto de 2028. El Reglamento 2026/1744 se adoptó el 8 de julio de 2026, se publicó el 24 de julio y entró en vigor a los tres días, el 27 de julio | Art. 113 reformado por el art. 1, punto 40, del Reglamento 2026/1744 [V] | Correcciones posteriores y fecha aplicable a cada función |
| Prácticas prohibidas | Prohibido inferir emociones en el trabajo salvo por motivos médicos o de seguridad, con multas de hasta 35 millones de euros o el 7 % del volumen de negocios. Las prohibiciones nuevas del 2 de diciembre de 2026 se refieren a contenido sexual sintético y no afectan a OpskrOn | Art. 5.1.f y 99.3; art. 5.1 letras b bis y b ter [V] | Alcance de «emociones» frente a texto; directrices de la Comisión sobre prácticas prohibidas, no leídas [NV] |
| Alto riesgo en empleo | Anexo III, punto 4, letra b: decidir condiciones laborales, **asignar tareas a partir de comportamientos individuales** o **supervisar y evaluar el rendimiento y el comportamiento**. Excepciones del art. 6.3, salvo si se elaboran perfiles; quien las invoque debe documentarlo y registrarse. Un «sistema de IA» infiere de su entrada cómo generar resultados, y no consta que una regla escrita a mano lo sea. El borrador de directrices de la Comisión, del 19 de mayo de 2026, lee «supervisar y evaluar» de forma amplia y dice que la intervención humana no cambia la clasificación | Anexo III, arts. 3.1, 6.3 y 6.4 [V]; reglas escritas a mano [NV]; borrador [R] | Clasificación de A0, F2, F3, A3 y L4; texto final de las directrices [NV] |
| Papeles y deberes | Quien pone su nombre o marca a un sistema es proveedor; quien lo usa bajo su autoridad es responsable del despliegue. El empleador informa a trabajadores y representantes antes de usar un sistema de alto riesgo, encomienda la supervisión a personas competentes y conserva los registros seis meses | Arts. 3, 25 y 26.2, 26.6 y 26.7 [V] | Si OpskrOn es proveedor de sus funciones de IA [NV] |
| Transparencia y alfabetización | Informar a quien interactúa con un sistema de IA, y marcar el contenido sintético, con plazo al 2 de diciembre de 2026 para sistemas ya en el mercado. Proveedores y usuarios adoptan medidas de alfabetización sin exigir un nivel a cada persona | Arts. 50, 111.4 y 4 reformados [V] | Aplicación a resúmenes y traducciones; registro de formación |
| Decisiones automatizadas | Derecho a no ser objeto de una decisión basada únicamente en tratamiento automatizado con efectos jurídicos o similares, con garantías mínimas de intervención humana, expresión de punto de vista e impugnación. La evaluación de impacto es obligatoria ante evaluación sistemática de aspectos personales | Arts. 22, 4.4 y 35.3.a RGPD [V] | Aplicación a la puntuación y a F3 |
| Criterio de la AEPD | La presencia formal de una persona no excluye el art. 22. La supervisión debe ser material, con tiempo, autoridad y registro de discrepancias. Cita las sentencias SCHUFA (C-634/21) y Dun & Bradstreet Austria (C-203/22) | Nota de 7 de octubre de 2026 [V] | Diseño de la revisión humana |
| Transparencia laboral | El Real Decreto 723/2026, en vigor desde el 5 de octubre de 2026, obliga a informar por escrito de los sistemas algorítmicos o automatizados de decisión y, si deciden jornada o asignación de tareas, de sus pautas, criterios y reglas. El Real Decreto-ley 39/2026, de 17 de noviembre, lo modifica en un alcance no leído | Art. 3.2.k y BOE-A-2026-19200 [V]; RDL 39/2026, solo encabezado [V], contenido [NV] | Si L4 y A0 son «sistemas de decisión»; ficha por función |
| Representación y trabajo | La representación legal tiene derecho a conocer los parámetros y reglas de algoritmos o IA que afecten a condiciones de trabajo o empleo | Art. 64.4.d ET [V] | Kit para el cliente |
| Voz y biometría | La grabación de sonidos se admite solo ante riesgos relevantes para la seguridad, con proporcionalidad. El tratamiento biométrico para identificar es categoría especial. La Audiencia Nacional anuló el 30 de junio de 2026 la guía de la AEPD de noviembre de 2023, por razones de forma y sin entrar en el fondo, y cabe casación | Art. 89 LOPDGDD, art. 9 RGPD y guía [V]; anulación [R] | Estado de la guía y encaje del pulsar y hablar |

## 10. Riesgos y decisiones abiertas

### 10.1 Riesgos

| Riesgo | Mitigación en esta nota |
|---|---|
| Que una función de IA acabe evaluando personas sin quererlo | Puntuaciones sobre eventos, nunca sobre personas, y sin agregado por trabajador. Clasificación por un abogado antes de cada peldaño de riesgo R3 |
| Fuga de datos personales a proveedores | Redacción, seudónimos, clases de dato por modelo, encargo de tratamiento, retención cero y modelos propios para voz e imagen |
| Inyección de instrucciones por manuales, notas, fotos o voz | Regla de 2, tareas de un solo propósito, salida validada y sin herramientas de escritura, pruebas por versión |
| Sesgo, por ejemplo de acento en voz o de patrones de turnos atípicos | Medición por grupo en la evaluación, avisos solo «para revisar», sin consecuencias automáticas |
| Coste sin control y dependencia de un proveedor | Topes con degradación al modo sin IA, dos rutas por tarea y conjunto de evaluación para cambiar |
| Falsa validación porque los agentes pasan sus pruebas, o falta de capacidad humana para revisar | Conjunto de oro bloqueado y humano, puertas con datos de campo y arranque limitado a V0, A0 y A1 hasta cubrir arquitectura y seguridad |
| Promesas comerciales que superan al diseño | Lista de lenguaje permitido y ficha de transparencia |

### 10.2 Decisiones abiertas para el propietario

1. **Política de IA que no evalúa personas.** Se recomienda aprobarla: puntuaciones sobre eventos, sin agregado por trabajador y sin ordenación. La alternativa es aceptar el régimen de alto riesgo, con gestión de riesgos, gobierno de datos, registros, supervisión humana, evaluación de conformidad y registro, lo que hoy es desproporcionado para una empresa sin ingresos. Esta decisión fija si F2, F3 y A3 se construyen y cómo.
2. **Mover la voz de «fuera del alcance inicial» a E2, solo el peldaño V1.** La decisión se registra en el historial antes de implementar, y se elige entre modelo en el dispositivo, servidor propio en la UE o proveedor en la UE con encargo. Se recomienda servidor propio, que evita terceros.
3. **Datos de piloto y cláusula de uso para mejora.** Aprobar las señales de la sección 8, el consentimiento y la retención, y encargar al abogado la cláusula que permita evaluar y mejorar, con OpskrOn como encargado o como responsable propio.
4. **Pasarela.** Autorizar una prueba de tres días de LiteLLM frente a una pasarela propia.
5. **PWA o contenedor nativo.** Condiciona la cámara en directo, los modelos locales y el tamaño de la aplicación.
6. **Revisión humana.** Cubrir arquitectura y seguridad con personas competentes en evaluación de modelos, y registrar la formación en IA del artículo 4.
7. **Metadatos y topes.** Decidir si las fotos se leen antes de eliminar sus metadatos, y fijar unidades y valores de los topes por cliente, trabajador y tarea.
8. **Encargo al abogado.** Dictamen sobre A0, L4, F2 y F3, y sobre la ficha de transparencia que exigen el Real Decreto 723/2026 y el artículo 64.4.d del Estatuto.
9. **Lenguaje comercial.** Adoptar la lista de la sección 2.3.

Ninguna de estas decisiones tiene hoy estado de aprobada. Las que se aprueben se registran en el historial de decisiones antes de implementarse (CLAUDE.md, sección 9).

## Anexo A. Nota de descubrimiento: recursos y licencias leídas

Licencias leídas hoy del archivo LICENSE de cada repositorio en raw.githubusercontent.com, salvo indicación. Los pesos de modelos tienen licencia propia que no se pudo leer (Hugging Face no era accesible) [NV].

| Recurso | Uso | Licencia leída | Decisión |
|---|---|---|---|
| openai/whisper | Reconocimiento de voz, código y pesos | MIT, y el README dice que el código y los pesos son MIT [V] | Adaptar |
| SYSTRAN/faster-whisper | Servidor propio de voz | MIT [V] | Adoptar |
| ggml-org/whisper.cpp | Voz en contenedor nativo | MIT [V] | Vigilar |
| k2-fsa/sherpa-onnx | Voz en dispositivo y palabras clave | Apache 2.0 [V] | Vigilar |
| huggingface/transformers.js | Modelos en el navegador | Apache 2.0 [V] | Adoptar tras prueba |
| jitsi/jiwer | Tasa de error de palabras | Apache 2.0 [V] | Adoptar |
| opencv/opencv | Nitidez, exposición | Apache 2.0 [V] | Adoptar |
| JohannesBuchner/imagehash | Huella perceptual | Tipo BSD [V] | Adoptar |
| MikeKovarik/exifr | Metadatos | MIT [V] | Adoptar |
| mlfoundations/open_clip | Clasificación sin ejemplos | MIT [V]; pesos aparte [NV] | Vigilar |
| QwenLM/Qwen2.5-VL | Modelo de visión y lenguaje | Apache 2.0 en el repositorio [V]; pesos por ficha [NV] | Vigilar |
| scikit-learn, PyOD, ruptures | Anomalías | BSD-3, BSD-2, BSD-2 [V] | Adoptar |
| microsoft/presidio | Redacción de datos personales | MIT [V] | Adaptar tras prueba |
| BerriAI/litellm | Pasarela | MIT salvo carpeta `enterprise` [V] | Adaptar tras prueba |
| langfuse/langfuse | Trazas | MIT salvo carpetas `ee` [V] | Vigilar |
| promptfoo, NVIDIA/garak, Azure/PyRIT | Evaluación y pruebas de manipulación | MIT, Apache 2.0, MIT [V] | Adoptar |
| Vosk, SHAP, Evidently, LLM Guard, Label Studio, CVAT, Ollama, vLLM | Citados en el texto | Apache 2.0, MIT o BSD según el proyecto, leídas en cada LICENSE [V] | Ver texto |
| **ultralytics/ultralytics** | Detección de objetos | **AGPL v3** [V] | **Descartar** |
| **SeldonIO/alibi-detect** | Detección de anomalías | **BSL 1.1** [V] | **Descartar** |
| **chaofengc/IQA-PyTorch** | Calidad de imagen | **PolyForm Noncommercial** [V] | **Descartar** |
| Voxtral de Mistral | Voz comercial o abierta | Apache 2.0 en modelos abiertos [R] | Vigilar |
| microsoft/onnxruntime | Ejecución de modelos | No se encontró el archivo en la ruta probada [NV] | Leer antes de adoptar |

## Anexo B. Límites de verificación

* **EUR-Lex** devolvió hoy un desafío anti automatización en todas las rutas y no se pudo releer. El Reglamento 2026/1744 se leyó en la copia del Diario Oficial que descargó la auditoría D, y el Reglamento 2024/1689 en su publicación reproducida por el BOE. El RGPD se leyó en su copia del BOE.
* **BOE** y **aepd.es** se leyeron directamente: LOPDGDD, Estatuto consolidado, Real Decreto 723/2026, encabezado del Real Decreto-ley 39/2026, nota de la AEPD de 7 de octubre de 2026, orientaciones sobre IA agéntica de febrero de 2026 y guía de biometría de noviembre de 2023.
* **No accesibles** desde esta sesión: huggingface.co, mistral.ai, developer.mozilla.org, webaudio.github.io, artificialintelligenceact.eu, digital-strategy.ec.europa.eu, edpb.europa.eu, data.europa.eu, arxiv.org, op.europa.eu, dirittobancario.it y github.com como página web. La API de GitHub devolvió 403.
* **Secundarias [R]:** la anulación de la guía de biometría (comentarios de despachos y prensa), el borrador de directrices de la Comisión y Voxtral. **No leído:** la sentencia, las directrices de la Comisión sobre prácticas prohibidas y sobre la definición de sistema de IA, la documentación de LiteLLM y el Real Decreto-ley 39/2026 más allá de su encabezado.
