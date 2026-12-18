# L6: producto y roles

Versión 0.2, 24 de noviembre de 2026. Describe qué hace L6, quién interviene y qué ve cada uno, incluido el caso sin red. Los tiempos son **propuestas NV** que debe fijar la evaluación de riesgos de cada cliente y confirmar el plan de pruebas. El vocabulario del esquema es neutro: sede, zona, trabajador, evento.

## 1. Principios de diseño

Seis reglas rigen todo el producto y se verifican en `05_plan_pruebas.md`.

1. **Fallar avisando.** Si el sistema no sabe si el trabajador está bien, trata la duda como alerta. El silencio nunca cuenta como «todo en orden».
2. **El plazo vive en el servidor.** El móvil no decide cuándo vence una sesión. Solo pide prórrogas. Si el móvil se apaga, pierde cobertura o el sistema operativo lo suspende, el plazo vence igualmente y el servidor abre la alerta.
3. **Más de un canal y más de una persona.** Ninguna alerta depende de un canal o de un responsable.
4. **El acuse es humano.** Un recibo de SMS o una notificación entregada no cierran nada. La cadena avanza hasta que una persona asume la alerta.
5. **Nada de degradación silenciosa.** Cuando un canal o el dispositivo no están sanos, el trabajador y el responsable lo ven, y la sesión no se inicia si la comprobación previa falla.
6. **Ningún límite de coste ni de frecuencia descarta una alerta real.** Las cuotas de SMS, los límites por dispositivo y los topes de facturación degradan el aviso a un registro y a una señal, pero no lo suprimen.

## 2. Modos

### 2.1 Aviso de inactividad (temporizador de hombre muerto)

El trabajador abre una **sesión de trabajo solitario** en una sede y una zona, elige la duración prevista dentro del máximo que permite la política y pulsa «Empezar». El servidor fija el vencimiento. Mientras no vence, el trabajador puede cerrar la sesión con «He terminado, estoy bien» o prorrogarla. Algunos segundos antes del vencimiento (preaviso, 60 segundos como propuesta **NV**), el móvil suena, vibra y muestra una pantalla de confirmación. Si el trabajador confirma, el vencimiento se mueve. Si no, el servidor abre la alerta y empieza el escalado.

El preaviso es local. Depende de que el teléfono ejecute la aplicación. Si no la ejecuta, el servidor no espera el preaviso: el vencimiento es el mismo. El preaviso reduce falsas alarmas, no aporta seguridad.

### 2.2 Check in periódico

Para sesiones largas, la política define un intervalo (propuesta de partida de 60 minutos **NV**, ajustable por zona). Cada intervalo la aplicación pide una confirmación sin sonido estridente en el primer minuto y con alarma audible después. Cada confirmación recibida mueve el vencimiento hasta la siguiente. Una confirmación perdida no abre alerta por sí sola. Se abre cuando se supera el margen de tolerancia que la política define (por ejemplo, un check in más el preaviso). Así se evita escalar por un fallo de red de unos minutos y se escala sin depender del móvil si la ausencia persiste.

### 2.3 Botón SOS

Visible en la pantalla de sesión activa y accesible desde la pantalla de bloqueo cuando el sistema operativo lo permita. Para evitar pulsaciones accidentales requiere una pulsación sostenida de 2 segundos y abre una cuenta atrás de 10 segundos con «Cancelar» (ambas cifras **NV**, configurables). Pasada la cuenta atrás, el SOS se envía a la cadena como alerta de prioridad máxima, sin preaviso al trabajador.

Dos decisiones deliberadas. Primera, **no hay ruta corta al 112 dentro del producto**: la pantalla incluye un botón «Llamar al 112» que abre el marcador del teléfono, porque la llamada es del trabajador y no de OpskrOn. Segunda, la cancelación durante el SOS exige el mismo factor que la apertura de sesión del dispositivo (passkey o PIN local), y existe un **código de coacción opcional**: un PIN distinto que parece cancelar pero mantiene la alerta y la marca como «cancelación bajo coacción». Se propone como mitigación del abuso descrito en `03_datos_y_seguridad.md` y requiere decisión del cliente.

### 2.4 Aviso de caída: modo reservado

No se implementa. Un navegador no ofrece una detección de caídas fiable en segundo plano, el plan descarta el «hombre caído por sensores» como Won't **[V, plan]**, y un proveedor del sector sostiene que no se puede asegurar la fiabilidad de una aplicación en un teléfono desconocido **[R, opinión comercial]**. El modo queda en el modelo de datos como un tipo de señal (`signal_type = fall_detected`) que solo aceptaría un dispositivo de tercero registrado, como señal F del modelo de presencia, tras superar la puerta de activación con ese dispositivo. Mientras tanto, la interfaz no menciona caídas.

### 2.5 Combinación habitual

La política estándar propuesta para un primer piloto combina inactividad y check in, sin SOS. El SOS se añade solo con dispositivo de empresa. El aviso de caída no se ofrece.

## 3. Estados de protección

El trabajador y el responsable ven siempre uno de cuatro estados, con texto, icono y color distinguibles sin depender del color.

| Estado | Significado | Qué hace el sistema |
|---|---|---|
| Protección activa | Dispositivo sano, permisos concedidos, cadena sana y canario reciente correcto | Permite iniciar y mantener sesiones |
| Protección degradada | Falta algo no esencial: batería baja, un canal con fallo, señal débil, canario antiguo | Permite continuar. Muestra el motivo y la acción. Avisa al responsable |
| Protección no disponible | Falta algo esencial: sin red al iniciar, cadena sin dos canales sanos, permisos revocados, política sin responsables verificados | Impide iniciar una sesión. En una sesión en curso muestra el aviso en rojo, ofrece alternativas manuales y el servidor mantiene el plazo |
| Protección inactiva | L6 no activada para esta sede, zona o trabajador | No muestra los mandos |

## 4. Escalado de alertas

La cadena se define por política (tres niveles de configuración, sección 6) y es la misma para inactividad y SOS salvo los tiempos. El valor por defecto propuesto **[NV, a fijar con la evaluación de riesgos del cliente]**:

| Paso | Quién | Canales | Plazo de acuse | Si no hay acuse |
|---|---|---|---|---|
| 0. Preaviso | Trabajador | Sonido, vibración y pantalla en el móvil | 60 s (solo inactividad) | El servidor abre la alerta |
| 1 | Responsable 1 (supervisor de la sede o de turno) | Push, SMS y llamada automática en paralelo | 120 s | Pasa al paso 2 y repite el aviso |
| 2 | Responsable 2 (otro supervisor o dispatcher) | SMS y llamada automática en paralelo, push | 120 s | Pasa al paso 3 |
| 3 | Responsable 3 (guardia del cliente o central propia del cliente) | SMS y llamada, con segunda ronda de llamada | 180 s | Marca «alerta sin atender» |
| 4. Alerta sin atender | Todos los anteriores y el administrador del tenant | Todos | Hasta cierre manual | Repite cada intervalo hasta que alguien asume |

Cuatro puntos que merecen precisión.

* **Los canales de un mismo paso van en paralelo**, no en cascada, porque cada segundo de espera de un canal fallido es un segundo perdido.
* **Acuse y asunción son dos cosas.** «Acuso» dice «lo he visto». «Asumo» dice «yo me encargo». La cadena para solo con una asunción. Un acuse sin asunción en un plazo configurable reanuda el escalado, porque un responsable que ve y no actúa es un modo de fallo.
* **OpskrOn no es responsable de emergencias.** Cuando una alerta queda sin atender, la plataforma avisa a los administradores y responsables del cliente. OpskrOn recibe solo telemetría técnica de entrega, para soporte, y no actúa sobre la alerta.
* **El 112 lo decide una persona.** La pantalla del responsable ofrece «Llamar al trabajador» y «Llamar al 112», ambas como enlaces de marcación del teléfono del responsable. El producto no marca ni transmite nada a los servicios de emergencia.

## 5. Flujos por rol y pantallas

Las pantallas se describen con su contenido y sus estados. Son diseño, no maquetas.

### 5.1 Trabajador solitario (móvil de empresa o terminal, PWA o contenedor)

**T1. Comprobación previa.** Aparece al pulsar «Empezar sesión de trabajo solitario». Comprueba y muestra con tics y cruces: red disponible ahora, batería por encima del umbral, permiso de notificaciones concedido, sonido no silenciado, modo «no molestar» sin bloqueo de la aplicación, dispositivo registrado y no revocado, hora del dispositivo coherente con la del servidor, cadena con al menos dos canales y dos responsables verificados, y último canario correcto. Estados: *todo correcto* (botón «Continuar»), *aviso* (continúa con motivo visible), *bloqueado* (no continúa, muestra qué falta y cómo resolverlo, incluido «Avise a su responsable por otro medio»). Sin red, esta pantalla no permite iniciar sesión: una sesión necesita que el servidor guarde el plazo.

**T2. Datos de la sesión.** Sede y zona precargadas, duración prevista con máximo de política, intervalo de check in, y la línea «Quién será avisado: nombre del responsable 1 y 2». Un cuadro opcional «Declarar zona sin cobertura» permite indicar una ventana sin red prevista (ver sección 7).

**T3. Sesión activa.** Contador de tiempo hasta el próximo check in o vencimiento. Estado de protección en cabecera. Botones grandes: «Estoy bien» (prorroga), «Terminar sesión», «SOS» (pulsación sostenida) y «Llamar al 112». Estados: *conectado*, *sin conexión* (banda roja, texto «Sin conexión: el servidor seguirá vigilando su plazo. Si necesita ayuda, llame al 112 o por teléfono a su responsable»), *batería baja*, *plazo próximo*.

**T4. Preaviso.** Pantalla completa, sonido y vibración. Texto «¿Está bien? Confirme en 60 s» con el segundo restante y botón de confirmación único. Si el factor local lo exige, se pide passkey o PIN. Si no hay confirmación, el estado pasa a «Alerta abierta, se está avisando a su responsable».

**T5. SOS y cuenta atrás.** Pulsación sostenida, cuenta atrás de 10 segundos con «Cancelar», y tras el envío estado «SOS enviado, esperando respuesta». Estados: *enviado y recibido por el servidor*, *en cola, no enviado* (texto destacado «NO ENVIADO. Llame al 112 o a su responsable ahora», con botón «Enviar SMS preparado» que abre la aplicación de mensajes con el texto y la zona ya redactados, enviado por el propio trabajador), *acusado por X*, *asumido por X*.

**T6. Cierre.** «He terminado, estoy bien» cierra la sesión y lo registra. Una sesión cerrada tras una alerta abierta no cierra la alerta: la resuelve el responsable.

### 5.2 Responsable de respuesta (móvil o ordenador)

**R1. Notificación y enlace.** Push, SMS o llamada con un mensaje corto: nombre del trabajador, sede, tipo de alerta (inactividad o SOS), hora y un enlace firmado de un solo uso a la alerta. La llamada automática lee el mismo contenido y pide una tecla para acusar y otra para asumir. El texto se redacta sin datos innecesarios (no incluye posición en el SMS).

**R2. Detalle de la alerta.** Trabajador, teléfono con botón de llamada, sede, zona, hora de inicio de sesión, último check in, estado de conexión del dispositivo, posición registrada al inicio de sesión y, en un SOS, la capturada con el pulsado (con su precisión y su antigüedad, o «sin posición»). Botones: «Acusar», «Asumir», «Llamar al trabajador», «Llamar al 112», «Escalar ahora», «Cerrar como falsa alarma» y «Cerrar como incidencia». Estados: *abierta*, *acusada*, *asumida*, *escalada a siguiente*, *cerrada*.

**R3. Cola de alertas.** Lista de alertas del tenant, filtrada por las zonas del responsable, con indicador de las que llevan tiempo sin asunción. Un contador de alertas sin atender permanece fijo en cabecera.

### 5.3 Admin del tenant (ordenador)

**A1. Política de protección.** Tres capas (plataforma, tenant, centro) con vista de cuál aplica a cada zona y valor heredado. Modos activados, duraciones máximas, intervalos, tiempos de escalado, margen de tolerancia, código de coacción. Vista previa de impacto antes de publicar: «afecta a N trabajadores y a M sesiones activas». Una política nueva no cambia las sesiones en curso.

**A2. Cadena de escalado.** Pasos con personas, canales y plazos. No permite publicar una cadena con menos de dos canales distintos o menos de dos personas verificadas. Cada contacto muestra la fecha de su última verificación y su estado (verificado, caducado, sin verificar).

**A3. Salud de canales.** Resultado del canario por canal, con última prueba correcta, tasa de entrega de las últimas pruebas, y recibos pendientes. Alerta visible si un canal lleva demasiado sin prueba.

**A4. Simulacros y falsas alarmas.** Calendario de simulacros, resultados de cada uno (tiempos de acuse), y cuadro de falsas alarmas por zona y trabajador agregado, con la regla de que no se usa para evaluar el rendimiento de personas.

**A5. Activación.** Estado de la puerta del tenant (condiciones cumplidas y pendientes), contrato aceptado, última revisión. Sin la puerta cerrada, todo lo anterior está oculto.

### 5.4 SuperAdmin de plataforma (ordenador)

**S1. Consola de activación.** Cambia el flag con doble aprobación. Muestra solo estados técnicos y registros, nunca contenido de alertas ni datos de trabajadores. **S2. Salud de proveedores.** Estado de los proveedores de SMS, voz y push, canarios globales y guardián externo. Toda acción queda en el libro de eventos.

### 5.5 Prevención de riesgos del cliente y representación de los trabajadores

Consultan políticas y sus versiones, informes de simulacros y resultados agregados. La representación de los trabajadores accede a la política vigente y a su texto informativo, como ya prevé el marco de roles. No ven alertas individuales salvo acuerdo expreso del cliente.

## 6. Configuración en tres niveles

Las reglas se guardan como datos versionados, nunca como código. Cada versión es inmutable y las sesiones guardan la versión con la que empezaron.

| Nivel | Quién lo fija | Qué define | Ejemplo |
|---|---|---|---|
| Plataforma | OpskrOn | Plantilla estándar: todos los modos apagados, límites máximos y mínimos, canales admitidos, mínimos de seguridad (dos canales, dos personas, canario) | La política estándar no puede publicarse con menos de dos canales |
| Tenant | Admin del tenant | Modos activados, duraciones, intervalos, tiempos, cadena de escalado base, textos, código de coacción | Inactividad y check in activados, SOS desactivado |
| Centro o zona | Admin del tenant o del centro | Ajustes locales dentro de los límites del tenant: intervalo más corto en un sótano, ventana sin cobertura declarada, responsables locales | Sala de calderas con check in cada 30 minutos |

Un ajuste de centro nunca puede relajar un mínimo de plataforma ni del tenant. Solo endurece. La regla evita que una configuración local deje a un trabajador sin cadena.

## 7. Qué ocurre sin red o con mala cobertura

Es la pregunta central de la línea. La respuesta tiene cinco partes.

**7.1 Para iniciar.** No se inicia sesión sin red. El plazo debe estar guardado en el servidor antes de que el trabajador pierda la cobertura. Si el trabajador no tiene red en el punto de partida, la aplicación le indica que avise a su responsable por otro medio y no ofrece una sesión «local».

**7.2 Durante la sesión sin red.** El plazo ya está en el servidor y sigue su curso. Las confirmaciones se guardan en la cola local cifrada con su marca de tiempo monótona y se envían al recuperar la red, con reintento idempotente. Si el vencimiento ocurre antes de que llegue la confirmación, la alerta se abre igualmente. Es el coste aceptado del principio de fallar avisando: una cobertura mala produce falsas alarmas. Para reducirlas existen la tolerancia y la declaración de zona sin cobertura.

**7.3 Zona sin cobertura declarada.** El trabajador, o la política para una zona conocida, declara una ventana en la que se espera estar sin red y su duración máxima. El servidor mantiene el plazo, pero aplica un margen mayor antes de la alerta y la alerta lleva la etiqueta «ventana sin cobertura declarada», visible para el responsable. La ventana no apaga la vigilancia. Solo la retrasa de forma acordada. Si una zona está siempre sin cobertura, la evaluación del cliente debe resolverlo con otro medio, y L6 no se ofrece como único.

**7.4 SOS sin red.** El SOS no puede llegar al servidor sin red. La aplicación lo guarda en la cola, lo marca de prioridad máxima, intenta enviarlo cada vez que detecta red, muestra «NO ENVIADO» de forma permanente y ofrece tres alternativas manuales siempre visibles: llamar al 112, llamar al responsable y enviar el SMS preparado. Cuando el SOS llega al servidor, el responsable ve «SOS emitido hace X minutos, sin red desde entonces» con prioridad máxima. El servidor no puede saber que el SOS existió hasta que llega. Por eso un SOS puro sin red no se promete, y la pantalla lo dice.

**7.5 Terminal apagado o sin batería.** El servidor ve la ausencia de confirmaciones y el plazo vence. Es el caso en que el plazo del servidor cumple su función.

Los estados de la aplicación sin red están en `diagramas/estados_sin_red.svg`.

## 8. Casos simples, complejos y combinados

| Caso | Clase en el marco | Configuración propuesta | Qué se ofrece | Qué no |
|---|---|---|---|---|
| Limpiadora de oficinas que trabaja sola de noche en un edificio con wifi y cobertura (X1) | SIMPLE | Inactividad con duración de la jornada de ruta, check in cada 60 minutos, responsable 1 y 2 de empresa | Paquete L6 Inactividad | SOS en la primera ola |
| Técnico de mantenimiento en un cuarto técnico de un hotel, con buena cobertura (K4) | COMBINADA ligera | Zonas con check in más corto, cadena que incluye recepción nocturna y el responsable de mantenimiento | Inactividad y check in, con SOS si el piloto lo supera | Detección de caída |
| Técnico de campo en un parque renovable con zonas sin cobertura (K11) | COMPLEJA | Ventanas sin cobertura declaradas por zona, check in al salir de la zona, sesiones por orden de trabajo | Inactividad con ventanas declaradas | SOS como protección principal, porque sin red no llega |
| Vigilante de ronda nocturna en un polígono (K2) | COMBINADA | La seguridad privada tiene su propio régimen y servicios de alarma (art. 5 y 47 de la Ley 5/2014 **[V]**) | Solo inactividad como apoyo | Presentarlo como servicio de vigilancia o central |
| Planta industrial en una parada con trabajos en caliente y espacios confinados (K9, X5) | COMBINADA alta | Plan de emergencia, vigía y lista de presentes del cliente | **L6 no se ofrece como medida preventiva.** Queda fuera de alcance, como ya dice el marco | Cualquier promesa de respuesta |
| Hospital, zona técnica con riesgo medio y trabajador solo (K1) | COMBINADA | Cadena con control de acceso del hospital, política por zona | L6 Inactividad si la evaluación lo admite | Datos de pacientes en el sistema |

**Regla de admisibilidad.** L6 se ofrece como complemento solo para riesgo laboral medio según el eje E06 del marco. Con riesgo alto (espacios confinados, trabajo en caliente, alturas extremas, atmósferas especiales) no se ofrece como medida preventiva. Podría convivir con un sistema certificado y un procedimiento del cliente, y esa decisión es del cliente con su técnico de prevención.

**Casos combinados.** Varias empresas con trabajadores solitarios en un mismo centro generan cadenas cruzadas. Cada empresa define su cadena con sus responsables, y el tenant del cliente final ve el estado agregado sin datos personales ajenos. La coordinación de actividades empresariales del art. 24 de la Ley 31/1995 **[V]** sigue siendo del cliente.

## 9. Lo que L6 usa del resto de OpskrOn

L6 se apoya en la presencia (L1) para conocer sede y zona, en el registro de dispositivos y el Kill Switch, en el libro de eventos de solo inserción y en los roles del marco. Revocar un dispositivo con una sesión activa abre una alerta de «dispositivo revocado durante sesión».
