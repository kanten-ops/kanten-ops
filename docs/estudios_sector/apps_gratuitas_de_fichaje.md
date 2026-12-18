# Aplicaciones gratuitas de fichaje y control horario: qué suelo fijan y dónde se quedan cortas para el trabajo de campo

Versión 0.1, borrador para revisión, 24 de noviembre de 2026. Este estudio profundiza en los planes gratuitos y de prueba y no repite el informe general `mercado/A_presencia_jornada_turnos.md`. No es asesoramiento legal, no cita precios y deja fuera nómina, finanzas y contabilidad. Cada dato lleva su marca: [V] leído hoy en la web oficial del proveedor, [R] fuente secundaria o resumen de buscador, [NV] sin verificar o inferencia propia. Una afirmación de un proveedor sobre sí mismo sigue siendo marketing aunque la haya leído yo en su web: la marca V dice que la leí, no que sea cierta.

## 1. Resumen y conclusiones

Doce aplicaciones estudiadas, siete leídas directamente en su web oficial (Jibble, Clockify, Connecteam, Homebase, Sesame HR, Factorial y Woffu) y cinco por fuente secundaria o con lectura parcial (Kronjop, Bixpe, Rolda, TimeTrex Community y Kimai). De las siete leídas, solo cuatro tienen de verdad un plan gratuito permanente: Jibble, Clockify, Connecteam y Homebase. Sesame, Factorial y Woffu ofrecen prueba gratuita y no plan gratuito, de modo que en España el suelo gratuito lo fijan herramientas extranjeras y no las suites españolas.

1. **El suelo gratuito es un botón en el móvil con hora, ubicación opcional y exportación, no una prueba del lugar.** Lo que dan gratis las herramientas leídas es registro de entrada y salida, pausas, ubicación puntual y un informe. Ninguna de las siete páginas oficiales muestra cadena de integridad, verificador de un tercero ni grado de garantía por evento.
2. **Los límites del plan gratuito son de tamaño y de historial, y casi todos se rompen justo en la operación de campo.** Clockify limita a cinco usuarios activos, Connecteam a diez, Homebase a un centro y diez empleados con historial de noventa días, y Jibble anuncia usuarios ilimitados. El kiosco compartido, que es lo que necesita un centro pequeño sin ordenador, es de pago en Clockify, aparece solo en el plan superior para QR y PIN en Woffu y no tiene plan claro en Homebase.
3. **OpskrOn no debe competir por el hueco gratuito de Jibble.** Jibble anuncia gratis kiosco, NFC, PIN, geovalla, facial y trabajo sin red para usuarios ilimitados [V]. Lo que no anuncia es lo que OpskrOn vende: NFC autenticado, grado visible, historial inalterable con verificador y prueba ante un tercero. Un cliente de limpieza que solo necesite "un registro" se quedará con lo gratuito, y OpskrOn tiene que aceptarlo y ganar al cliente que necesita probar el lugar.
4. **Hay requisitos del registro de jornada que los planes gratuitos no parecen cubrir sin trabajo manual del cliente.** Los más claros son la conservación de cuatro años (Homebase Basic guarda noventa días [V], Clockify Free solo deja informes de 31 días y CSV de pago [V]), la corrección con rastro (Clockify Free impide que nadie edite el tiempo de otro [V]) y el acceso exportable para la Inspección. Esto es lectura de funciones, no dictamen jurídico.
5. **Lo que hay que igualar es la fricción cero.** Alta en minutos, un solo botón, tablet compartida como kiosco, PIN por trabajador desde el primer día, panel de "quién ha fichado", recordatorios, exportación a gestoría y marca de entrada hecha sin red. OpskrOn no vencerá a Jibble en facilidad, pero puede no perder contra ella en la primera semana.

## 2. Método y límites de la evidencia

Esta sesión tenía habilitados siete dominios que leí con `curl` y cabecera de navegador, porque son páginas con mucho JavaScript: `jibble.io` y `help.jibble.io`, `clockify.me`, `connecteam.com` y `help.connecteam.com`, `joinhomebase.com`, `sesamehr.es`, `factorial.es` y `woffu.com`. Extraje el texto de las páginas de precios, de fichaje, de kiosco, de trabajo sin red y de privacidad. Marco V lo que aparece en esas páginas y marco R lo que sale de resúmenes de WebSearch, que a su vez citan directorios y blogs de competidores. Las reseñas de usuarios y las críticas a otro producto que escribe un competidor llevan sesgo comercial, y las marco como tal.

Hay límites que condicionan la lectura:

- **Dominios sin acceso.** El proxy rechazó la conexión a `capterra.com`, `g2.com`, `protecciondatos-lopd.com`, `rankia.com`, `kronjop.com`, `bixpe.com`, `apps.apple.com`, `timetrex.com`, `kimai.org`, `skello.es`, `facilityapps.com`, `toggl.com`, `holded.com`, `tamigo.com`, `timetac.com`, `kenjo.io`, `intratime.es` y `clockin.es`. Todo lo que cito de ellos es R y procede de un buscador. Solo pude leer el archivo LICENSE de Kimai en `raw.githubusercontent.com`, que es AGPL v3 [V].
- **Páginas ilegibles.** La página `woffu.com/control-horario/` devolvió contenido comprimido que no pude decodificar, de modo que de Woffu solo cuento lo de su página de precios y su portada. La página de seguridad de Sesame devolvió un cuerpo vacío. El centro de ayuda de Jibble que alcancé (`help.jibble.io`) se presenta como "Jibble 1 Legacy Team" y sus artículos de planes son de 2022 y 2023, de modo que los uso como indicio y no como estado actual.
- **Tablas con celdas vacías.** El texto extraído de las tablas de Connecteam y Homebase no distingue qué columna está vacía. Donde eso afecta a una conclusión, lo digo y no asigno la función a un plan.
- **Reseñas.** No pude leer reseñas en sus webs ni hilos de foros. Las quejas de la sección 3 vienen de resúmenes de buscador sobre Capterra, G2 y Trustpilot, y de artículos de competidores (Jibble sobre Clockify y Bixpe, Clockify sobre Jibble y Connecteam, Timeero y TimeTrex sobre otros). Todas son R.
- **Aplicaciones no instaladas.** No instalé ninguna app ni probé ningún plan, así que no he comprobado cómo se comporta ninguna sin red ni cuánto tarda el alta. Lo que sé de funcionamiento viene de lo que cada proveedor escribe.

## 3. Las doce aplicaciones, una a una

### 3.1 Jibble (V, `jibble.io`, `help.jibble.io`)

**Plan gratuito y límite.** La página de precios abre con "Free forever, unlimited users" [V], y su FAQ confirma que es gratis para usuarios ilimitados con fichaje móvil y web, hojas de horas básicas e integraciones con Slack, Teams y QuickBooks [V]. La parrilla de funciones de esa página lista junto al temporizador el modo sin red, el kiosco, el reconocimiento facial, el selfi, la geovalla, el GPS, "NFC y PIN", las ausencias, los informes y la exportación a XLS o CSV, pero no dice cuáles son de pago [V, la página no muestra el reparto]. La página del kiosco se titula "100% FREE Online Kiosk" y asegura identificación por cara, etiqueta NFC o PIN con sello de hora y ubicación y funcionamiento sin red [V]. Los límites de administradores, kioscos y centros no aparecen en ninguna de las páginas que leí. El artículo de ayuda, antiguo, separa tres planes: Basic con reconocimiento facial, GPS, geovalla, claves en el kiosco y modo sin red; Premium con varios administradores, aprobación de hojas de horas, historial ilimitado y exportación; y Ultimate con facturación a clientes y capturas de pantalla [V, 2023, legacy]. Las reseñas hablan de un máximo de dos ubicaciones, un horario de trabajo y un kiosco en el plan gratuito, y de exportaciones y varios administradores reservados al plan de pago [R, Timeero y Clockify, competidores]. Una de ellas da un radio mínimo de geovalla de 300 metros [R, Timeero]. Las fuentes discrepan sobre si la geovalla es gratuita, y mi lectura es que **el límite real del plan gratuito no está publicado en una página que yo haya podido leer**.

**Cómo se ficha y qué pasa sin red.** Botón en el móvil, navegador, aplicación de escritorio, extensión de Chrome, Slack o Teams, y kiosco en tablet o en ordenador con lector NFC externo o cámara [V]. Su ayuda sobre trabajo sin red es la más detallada de las siete: sin conexión solo se puede fichar, los recordatorios y las salidas automáticas se desactivan, el GPS depende de la señal del móvil y, si hay restricciones de actividad o GPS, "los miembros del equipo pueden saltárselas y añadir entradas sin esa información cuando están sin red" [V]. Las entradas sin red se marcan como tales y, si chocan con una entrada que un administrador añade desde el servidor, la que cuenta es la del servidor y la otra queda con un icono de "conflicto sin red" [V]. Es la admisión explícita de la debilidad que OpskrOn resuelve con la calidad de tiempo marcada.

**Evidencia, datos y cumplimiento.** La portada promete "hojas de pago a prueba de manipulación y un rastro de auditoría completo" y "registros con ubicación, listos para auditoría" [V, marketing]. No leí qué registra cuando alguien edita un fichaje, ni cadena de hashes, ni sellos de un tercero. Los datos de Jibble 2 se guardan en AWS Irlanda y los de la versión antigua en Virginia del Norte [V, política de privacidad]. La política dice también que puede transferir datos personales fuera del EEE con cláusulas contractuales tipo [V]. Sobre biometría, afirma que trata plantillas cifradas y no guarda imágenes faciales en bruto para comparar, y su página de biometría ofrece alternativas sin biometría (NFC, RFID, código de barras, PIN) [V]. Su menú de recursos enumera una página de "leyes de control horario de la UE" y no leí en las páginas de producto ninguna afirmación sobre el registro de jornada español, ni sobre conservación de cuatro años ni sobre acceso de la Inspección. No vi anuncios en las páginas.

**Muro y críticas.** El muro aparece al querer más administradores, aprobación, historial y exportación, según las reseñas [R]. Las críticas repetidas son fallos y bloqueos de la aplicación, sin posibilidad de fichar, sin soporte en el plan gratuito, modo sin red inconsistente según GetApp y errores tras modificar entradas según Trustpilot [R, resúmenes de buscador].

### 3.2 Clockify (V, `clockify.me`)

**Plan gratuito y límite.** Es el plan más recortado que leí. La página de precios anuncia el plan gratuito "para hasta 5 usuarios" con tiempo ilimitado, hojas de horas, calendario, aplicación móvil y de escritorio "incluso sin conexión", actividad del equipo e informes [V]. El artículo de ayuda "Actualizaciones del plan gratuito" precisa los límites: cinco usuarios activos incluido el propietario, y los demás se desactivan al terminar la prueba automática; 30 llamadas a la API por hora y tres webhooks; informes limitados a 31 días por consulta; exportación a CSV y Excel solo en planes de pago, con PDF disponible; proyectos públicos para todos; y cada usuario edita solo sus propias entradas, con el permiso de editar el tiempo de otros fijado en "nadie" [V]. El propio artículo recomienda al propietario exportar los datos del año como CSV "para cumplimiento legal o archivo" [V].

**Cómo se ficha y qué pasa sin red.** Temporizador en la web y en la aplicación, hoja de horas y, solo en planes de pago, kiosco. La parrilla de planes sitúa el kiosco desde Basic, el kiosco personalizable y el QR personal del trabajador para entrar en el kiosco desde Standard, y la captura de foto en el kiosco y el GPS desde Pro [V]. No vi NFC, reconocimiento facial ni PIN. El funcionamiento sin red se anuncia para las aplicaciones móviles y de escritorio [V, afirmación de una línea], sin el detalle de Jibble.

**Evidencia, datos y cumplimiento.** El bloqueo de entradas pasadas ("lock time"), la aprobación de hojas de horas y el informe de asistencia y horas extra empiezan en Standard, y el registro de auditoría con el que ver "qué entradas se añadieron a mano y cuándo" solo está en Enterprise [V]. La región de datos configurable (UE en Alemania, Reino Unido, Estados Unidos o Australia) es de Pro [V]. El plan gratuito, por tanto, no tiene registro de auditoría ni región de la UE elegible. No leí ninguna afirmación sobre el registro de jornada español.

**Muro y críticas.** El muro es aquí tamaño y funciones: el sexto usuario, el kiosco, el CSV, el informe de más de un mes. Al pasar a un plan de pago, todos los usuarios ocupan un puesto de pago y el cupo gratuito deja de aplicarse [V]. Los usuarios que ya estaban en el plan gratuito lo han criticado con reseñas de una estrella tras el cambio de abril de 2026 [R, Jibble, competidor].

### 3.3 Connecteam (V, `connecteam.com`)

**Plan gratuito y límite.** El "Small Business Plan" es gratis de por vida para hasta diez usuarios y promete "todos los centros y todas las funciones" con un asterisco que remite a la tabla [V]. Los planes de pago se cobran por centro de trabajo y por usuario, con un tramo de treinta usuarios en el plan básico [V]. Un análisis de un competidor afirma que el tope de diez cuenta también a los empleados que se fueron [R, Workyard], lo que importaría mucho en un sector con rotación; no lo he podido contrastar.

**Cómo se ficha y qué pasa sin red.** Entrada y salida en tiempo real con GPS, estación de kiosco para varios usuarios (marcada como incluida en todos los planes de la tabla), marcas de ubicación GPS, mapa de entradas, y fichaje con NFC con validación del ID y recordatorio de salida olvidada, más salida automática al salir de una geovalla para los fichajes por NFC [V]. La tabla no permite saber con certeza cuáles de esas filas incluye el plan gratuito. Mi extracción muestra el kiosco, la indicación de edición de hoja de horas y el fichaje en tiempo real en todos los planes, y las marcas GPS y el NFC en cinco de seis columnas [V, ambiguo]. La página de precios no menciona trabajo sin red, y varias reseñas coinciden en que **no hay modo sin red** [R].

**Evidencia, datos y cumplimiento.** Hay "indicación de edición de hoja de horas" en todos los planes de la tabla [V], que es lo más cercano a un rastro que ofrece un plan gratuito de los leídos, aunque no muestra quién ni por qué. La fila "ver hojas de horas de más de los últimos 30 días" falta en una de las columnas, y no puedo decir cuál [V, ambiguo]. No vi alojamiento, región ni nada sobre registro de jornada español. Un resumen de reseñas señala consumo de batería por el GPS y pérdida del GPS en vivo al pasar de diez usuarios [R, TimeTrex y Timeero, competidores].

**Muro y críticas.** El muro es el usuario once, o antes si cuentan los dados de baja, y el paso del plan básico al avanzado para varios relojes y geovallas [V]. Las críticas son la falta de modo sin red, la batería, las notificaciones excesivas y el escalado de coste por centros [R].

### 3.4 Homebase (V, `joinhomebase.com`)

**Plan gratuito y límite.** El plan Basic es gratuito para un centro y hasta diez empleados [V]. Incluye programación básica, seguimiento básico de tiempo, fichaje en tablet, ordenador o terminal de punto de venta, intercambio de turnos y "gestionar y almacenar hojas de horas hasta 90 días" [V]. Los planes de pago se cobran por centro con empleados ilimitados. La parrilla coloca la gestión de hojas de horas de "más de cuatro años" y el fichaje por ubicación en el bloque de tiempo avanzado, junto a las horas extra y los recordatorios, sin distinguir columnas [V, ambiguo], y el texto de la página de fichaje dice que la foto al fichar en una tablet compartida es del plan Essentials o superior [V].

**Cómo se ficha y qué pasa sin red.** Cada empleado recibe un PIN al crear la cuenta y ficha desde cualquier móvil, tablet o terminal sin hardware adicional [V]. La página anuncia "modos de kiosco y sin red", GPS y geovalla sin precisar plan ni cómo se comporta sin red [V, afirmación]. Su respuesta al fichaje por compañero es el PIN único por empleado [V], que como todo PIN solo protege mientras nadie lo comparta.

**Evidencia, datos y cumplimiento.** No leí registro de cambios, hash, región de datos ni cualquier mención al registro de jornada español: es un producto de mercado estadounidense. Las reseñas se quejan de imprecisión del GPS, de costes y comisiones y de que el reloj móvil y otras funciones requieren planes de pago [R].

**Muro.** El segundo centro, el empleado número once, la foto al fichar y, según la tabla, el historial de más de noventa días y el fichaje por ubicación.

### 3.5 Sesame HR (V, `sesamehr.es`)

**Plan gratuito y límite.** No tiene plan gratuito en lo que leí: la página de precios ofrece "Prueba gratis" y planes por empleado y mes con un importe mínimo mensual, que Sesame presenta como "paga solo por lo que usas" [V]. El control horario va incluido desde el plan más bajo, en nivel "Business", y las ausencias y los turnos también, con los turnos marcados como "TREND"; la API y el conector con asistentes de IA no entran en los dos planes más bajos [V]. El tope práctico es, por tanto, el mínimo de plantilla que cobra por adelantado, no un límite de uso.

**Cómo se ficha y qué pasa sin red.** Es la oferta de métodos más amplia que leí. Aplicación, panel web, reloj inteligente, WhatsApp, terminal fijo y el "Sesame Kiosco", que convierte cualquier tablet Android o iPad en terminal con cinco métodos: huella con lectores Suprema, reconocimiento facial con antisuplantación, tarjetas NFC compatibles con las existentes, QR dinámico personal desde el móvil y PIN [V]. La página no dice qué métodos incluye cada plan [V, la página no lo muestra]. Anuncia "Fichaje 100% offline": la aplicación guarda la hora y sincroniza al recuperar la red, y el PIN "funciona en modo offline" [V, afirmación]. No explica cómo protege la hora sin red.

**Evidencia, datos y cumplimiento.** Es el proveedor que más se acerca a hablar el lenguaje del registro de jornada: dice cumplir "con registros digitales inalterables, trazabilidad total de horas extra y acceso inmediato para Inspección", recuerda que desde 2019 hay que registrar cada día y conservar los registros cuatro años y avisa de que el real decreto digital "a noviembre de 2026 sigue sin aprobarse" [V, marketing]. Su flujo de corrección es que el trabajador solicita el cambio con un justificante y el mánager lo aprueba desde el móvil [V]. No leí cómo logra la inalterabilidad, ni dónde se alojan los datos, ni la región. Las reseñas de Capterra España dan 4,3 sobre 5 con 71 opiniones y citan fallos de geolocalización, el fichaje editado por un administrador que siempre figura como "en oficina", fallos constantes de la aplicación y deficiencias en el facial [R].

**Muro.** No hay muro gratuito porque no hay plan gratuito: hay prueba. El muro es el contrato.

### 3.6 Factorial (V, `factorial.es`)

**Plan gratuito y límite.** Sin plan gratuito: "Solicitar presupuesto personalizado" y "Pedir una demo", con una sección de preguntas sobre el periodo de prueba cuyas respuestas no se cargaron en el texto que obtuve [V]. Todos los planes incluyen su "Factorial Core" (documentos, firma, directorio, informes, comunicados), y el control horario, las ausencias y los turnos son módulos que se contratan [V].

**Cómo se ficha y qué pasa sin red.** Geolocalización y alertas de fichaje fuera de límites en la aplicación, lectura de código QR para registrar el tiempo in situ, fichaje web, notificaciones recordatorias y fichaje automatizado opcional [V]. No leí kiosco, NFC, facial ni trabajo sin red [V, la página no los muestra].

**Evidencia, datos y cumplimiento.** Ofrece "aprobación de registro horario", compensación de horas extra e informes "listos para auditorías" y "para posibles inspecciones" [V, marketing], y se presenta como "el programa de control horario top en España". No leí cadena de integridad, conservación de cuatro años ni región de datos. Las reseñas lo elogian en usabilidad y critican el soporte, las subidas de precio de módulos y que su fichaje con geolocalización es para algunos insuficiente [R].

### 3.7 Woffu (V, `woffu.com`)

**Plan gratuito y límite.** Tampoco tiene plan gratuito: el "Plan Lite" es para "autónomos o microempresas hasta 10 empleados con una política horaria simple", se cobra por usuario activo con facturación mensual o anual y tiene botón "Pruébalo gratis" [V]. El plan Pro y el Enterprise son a medida. El cobro por usuario activo es el modelo más compatible con una plantilla que rota, y Woffu lo anuncia como argumento ("paga solo por los usuarios activos") [V].

**Cómo se ficha y qué pasa sin red.** La tabla de comparación es la más útil de las siete para ver el muro de métodos. En Lite: fichaje por aplicación móvil, ordenador o tablet, restricciones por dirección IP y geolocalización, exportación a Excel y PDF y plantillas básicas de informes. En Pro: centros, horarios, calendarios y convenios ilimitados y reglas de presencia mínima. En **Enterprise: fichaje por código QR y por PIN**, OCR, integración con dispositivos biométricos, API y ERP, y los fichajes por WhatsApp, Slack o Teams "bajo demanda" [V]. Los turnos son un módulo "bajo demanda" incluso en Enterprise [V]. No leí nada sobre trabajo sin red.

**Evidencia, datos y cumplimiento.** Anuncia cumplimiento del "RD 8/2019", informes "en un clic" para cualquier auditoría y sincronización con A3, SAP, Sage, Meta4 y Neikom [V, marketing]. No leí región de datos ni cadena de integridad. Las opiniones de Capterra España son 4,2 sobre 5 con 16 reseñas, con la aplicación móvil por detrás de la de escritorio como queja principal [R].

### 3.8 Kronjop (R)

No pude leer su web (`kronjop.com` rechazada por el proxy). Las fuentes secundarias describen un sistema con hash encadenado y sello de tiempo RFC 3161 emitido por una autoridad acreditada, informes "listos para Inspección" y fichaje por aplicación y QR [R, comparativas de directorios y blogs]. Sobre el plan gratuito se contradicen: una tabla de julio de 2026 lo marca "No (prueba gratuita)", otra página dice que hay plan gratuito ilimitado en usuarios con fichaje manual y automático, y un comparador lo describe como "plan gratuito bajo petición" [R]. Lo trato como **prueba gratuita, no plan gratuito, hasta leer su web**. Es el competidor más cercano al diferencial de libro verificable y es el único de los doce que dice tener algo parecido a una cadena, sin que ninguna fuente independiente lo audite [R].

### 3.9 Bixpe (R)

`bixpe.com` no se pudo leer. Un resumen de buscador y un artículo de Jibble sobre Bixpe (competidor) coinciden en que su plan gratuito no tiene límite de usuarios y permite fichar desde móvil, ordenador o tablet, registrar inicio, fin y pausas con motivo, geolocalización en cada fichaje y recordatorios por correo si alguien olvida fichar; el plan Premium añade gestión de proyectos, notificaciones en tiempo real e "historial de fichajes de hasta cuatro años", con una prueba de siete días y posibilidad de volver al plan gratuito [R]. Esa frase sugiere que la conservación de cuatro años es una función del plan de pago, y es una inferencia mía [NV]. Las críticas citadas son errores al registrar la jornada y la complejidad de crear horarios [R].

### 3.10 Rolda (R)

Aparece en la ficha de la App Store como aplicación gratuita de registro horario para pymes, que permite registrar entradas, salidas y descansos, diseñada para iPad, con un desarrollador en A Coruña [R, resumen de buscador; `apps.apple.com` bloqueado]. No hay reseñas ni límites visibles, y no puedo confirmar su conformidad con la normativa. Se incluye como muestra de la oferta de microaplicaciones de tienda: son gratuitas, sin muro, y no tienen un solo dato verificable de integridad.

### 3.11 TimeTrex Community (R)

Edición comunitaria, de código abierto y autoalojada, con usuarios ilimitados y nómina incluida, sin soporte [R, resumen de buscador y reseña]. La documentación de TimeTrex dice que la aplicación móvil de pago guarda los fichajes en una base local cifrada cuando falta la red y los envía después, y no está claro que la edición comunitaria lo incluya [R]. La licencia de TimeTrex sigue sin leerse (las notas de L1 la dejan NV), de modo que no puede entrar en código de OpskrOn sin esa lectura [NV].

### 3.12 Kimai (V la licencia, R lo demás)

Registro de tiempo por proyecto, autoalojado, sin límite de usuarios, con un modo de fichaje que solo permite registros de entrada y salida y evita ediciones retroactivas según un agregador [R]. La licencia es AGPL v3 [V, `raw.githubusercontent.com/kimai/kimai/main/LICENSE`], y las notas de L1 ya la descartan como código. Mide horas facturables y no presencia, y no documenta kiosco, geolocalización ni trabajo sin red en lo que pude ver [NV].

### 3.13 Otras que aparecen y no estudié (R)

Toggl Track y Shiftbase aparecen en comparativas como opciones con plan gratuito: la primera para tres usuarios según una comparativa de Jibble, y la segunda con plan gratuito para hasta quince empleados pero sin fichaje, que exige el plan de pago [R, competidor]. Holded solo ofrece prueba de catorce días según el mismo tipo de fuente [R]. No las cuento entre las doce.

## 4. Matrices comparativas

### 4.1 Plan gratuito y su límite

| Aplicación | ¿Plan gratuito permanente? | Usuarios | Centros | Historial | Exportación | Correcciones | Ausencias | Turnos | Fotos |
|---|---|---|---|---|---|---|---|---|---|
| Jibble | Sí, usuarios ilimitados [V] | Ilimitados [V] | Límite no publicado en lo leído; dos según reseñas [R] | Ilimitado solo en Premium en la ayuda antigua [V, legacy] | XLS y CSV anunciados, plan no dicho [V] | No leído | Sí, anunciadas [V] | Horarios de trabajo, uno en gratuito [R] | Selfi anunciado, plan no dicho [V] |
| Clockify | Sí, hasta 5 usuarios [V] | 5 activos [V] | No aplica | Informes de 31 días [V] | PDF; CSV y Excel de pago [V] | Cada uno edita lo suyo, nadie edita lo ajeno [V] | De pago (Standard) [V] | De pago (Pro) [V] | Foto en kiosco de pago (Pro) [V] |
| Connecteam | Sí, hasta 10 usuarios [V] | 10 [V] | "Todos" anunciado [V]; un reloj [V, ambiguo] | Más de 30 días, ambiguo [V] | Hoja exportable [V, ambiguo] | Indicación de edición [V] | Sí (anunciado) [V] | Sí, según plan [V] | No leído |
| Homebase | Sí, Basic [V] | 10 [V] | 1 [V] | 90 días [V] | Hoja exportable [V] | No leído | Solo petición de ausencia no pagada [V] | Programación básica [V] | De pago (Essentials) [V] |
| Sesame HR | No, prueba [V] | Por empleado, mínimo mensual [V] | Sin límite leído | Cuatro años citados como obligación [V] | Informes, formato no leído | Solicitud con justificante y aprobación [V] | Sí [V] | Módulo [V] | No leído |
| Factorial | No, presupuesto [V] | Por persona [V] | Sin límite leído | No leído | Informes [V, genérico] | Aprobación de registro [V] | Sí [V] | Módulo [V] | No leído |
| Woffu | No, prueba del plan Lite [V] | Lite para hasta 10 [V] | Ilimitados solo desde Pro [V] | No leído | Excel y PDF desde Lite [V] | No leído | Sí [V] | Módulo bajo demanda [V] | No leído |
| Kronjop | No, prueba (contradictorio) [R] | No leído | No leído | No leído | No leído | No leído | No leído | No leído | No leído |
| Bixpe | Sí, usuarios ilimitados [R] | Ilimitados [R] | No leído | Cuatro años en Premium [R] | No leído | Pausas con motivo [R] | No leído | No leído | Captura de foto citada [R] |
| Rolda | Sí, gratuita en tienda [R] | No leído | No leído | No leído | No leído | No leído | No leído | No leído | No leído |
| TimeTrex Community | Sí, autoalojada [R] | Ilimitados [R] | Sin límite [R] | El que guarde el cliente [NV] | Sí, por ser abierta [NV] | Sí, a cargo del cliente [NV] | Sí [R] | Sí [R] | No leído |
| Kimai | Sí, autoalojada [R] | Ilimitados [R] | Sin límite [R] | El que guarde el cliente [NV] | CSV y Excel [R] | Modo de fichaje sin ediciones [R] | Sí, módulo [R] | No [R] | No leído |

### 4.2 Métodos de fichaje y en qué plan están

| Aplicación | Botón en móvil | QR | NFC | GPS o geovalla | Facial | Kiosco o tablet compartida | PIN | Sin red |
|---|---|---|---|---|---|---|---|---|
| Jibble | Sí, gratuito [V] | No leído | Anunciado gratuito [V] | Anunciado gratuito [V] | Anunciado gratuito [V] | Anunciado gratuito [V] | Anunciado gratuito [V] | Sí, con límites; salta restricciones [V] |
| Clockify | Sí, gratuito [V] | QR personal en kiosco, Standard [V] | No leído | Pro [V] | No leído | Desde Basic; personalizable en Standard [V] | No leído | Anunciado en las apps [V] |
| Connecteam | Sí [V] | No leído | Sí, plan no dicho [V] | Sí, con ambigüedad de plan [V] | No leído | Sí, en la tabla [V] | No leído | No, según reseñas [R] |
| Homebase | Sí [V] | No leído | No leído | Bloque avanzado, ambiguo [V] | Foto en Essentials o superior, no facial [V] | Sí, tablet, ordenador y TPV [V] | Sí, gratuito [V] | Anunciado, plan no dicho [V] |
| Sesame HR | Sí [V] | QR dinámico personal [V] | Tarjetas NFC [V] | Sí, citado [V] | Sí, con antisuplantación [V] | Kiosco en tablet Android o iPad [V] | Sí [V] | Sí, anunciado [V] |
| Factorial | Sí [V] | Lectura de QR en la app [V] | No leído | Sí, con alertas [V] | No leído | No leído | No leído | No leído |
| Woffu | Sí, desde Lite [V] | Solo Enterprise [V] | No leído | IP y geolocalización desde Lite [V] | Biométricos solo Enterprise [V] | Tablet en Lite [V] | Solo Enterprise [V] | No leído |
| Kronjop | Sí [R] | Sí, dinámico según una fuente [R] | No leído | Citado [R] | No leído | No leído | No leído | No leído |
| Bixpe | Sí, también PC y tableta [R] | No leído | No leído | Sí, en cada fichaje [R] | No leído | Tableta [R] | No leído | No leído |
| Rolda | Sí, iPad [R] | No leído | No leído | No leído | No leído | iPad [R] | No leído | No leído |
| TimeTrex Community | Sí [R] | No leído | No leído | Geocerca [R] | Biometría en equipos [R] | Quiosco, plan no dicho [R] | No leído | Local cifrado en la app de pago [R] |
| Kimai | Sí, web [R] | No | No | No leído | No | No | No | No leído |

### 4.3 Evidencia, datos y cumplimiento

| Aplicación | Rastro de ediciones | Sello o integridad | Alojamiento y región UE | Dice cumplir el registro español | Facial y datos |
|---|---|---|---|---|---|
| Jibble | Marketing de "auditoría completa", sin detalle [V] | No leído | Irlanda (Jibble 2), Virginia (antigua) [V] | No leído en producto [V] | Plantillas cifradas, alternativas sin biometría [V] |
| Clockify | Auditoría solo Enterprise; bloqueo de entradas desde Standard [V] | No leído | Región UE (Alemania) solo Pro [V] | No leído [V] | Foto de kiosco en Pro [V] |
| Connecteam | Indicación de edición [V] | No leído | No leído | No leído | No leído |
| Homebase | No leído | No leído | No leído | No (mercado de EE. UU.) [NV] | Foto desde Essentials [V] |
| Sesame HR | Solicitud con justificante y aprobación [V] | "Inalterables", sin mecanismo [V] | No leído | Sí, con cuatro años e Inspección [V, marketing] | Huella y facial ofrecidos, sin texto de protección de datos en lo leído [V] |
| Factorial | Aprobación de registro [V] | No leído | No leído | Sí, "cumple con la ley" [V, marketing] | No leído |
| Woffu | No leído | No leído | No leído | Sí, RD 8/2019 [V, marketing] | Biométricos solo Enterprise [V] |
| Kronjop | No leído | Hash y RFC 3161 declarados [R] | No leído | Sí, "Inspección" [R] | No leído |
| Bixpe | No leído | No leído | No leído | Cuatro años en Premium [R] | Captura de foto citada [R] |
| Rolda | No leído | No leído | No leído | Afirmado en la ficha [R] | No leído |
| TimeTrex Community | A cargo del cliente [NV] | No [NV] | El del cliente [NV] | No [NV] | Biometría en equipos de pago [R] |
| Kimai | Modo sin ediciones retroactivas [R] | No | El del cliente [NV] | No [NV] | No |

## 5. Qué garantía G1 a G5 alcanzaría realmente cada método y qué ataque lo vence

Los grados son los de OpskrOn: G1 QR fijo, G2 con reglas de anomalía, G3 QR que cambia o puente, G4 placa NFC autenticada o terminal con tarjeta o PDA, G5 ancla local. Pongo el grado equivalente que alcanzaría cada método de los competidores si se midiera con la escala de OpskrOn. Es una **inferencia mía [NV]**: ningún competidor publica un grado, y el equivalente depende de detalles de implementación que las páginas no dan.

| Método de los competidores | Quién | Grado equivalente en OpskrOn [NV] | Ataques que lo vencen |
|---|---|---|---|
| Botón en el móvil sin otra señal | Todas | G1 como mucho, y solo con hora de servidor | El compañero que ficha con el móvil o las credenciales de otro; fichar desde casa; editar después |
| Botón con GPS o geovalla | Jibble, Woffu, Factorial, Connecteam, Homebase | G1 con señal débil, G2 con reglas de anomalía | Ubicación simulada en Android [R, guías de proveedores citadas en el informe A]; el modo sin red de Jibble, que permite fichar saltándose la restricción de GPS [V]; radios de geovalla grandes [R]; el compañero con el teléfono |
| QR de centro escaneado con el móvil | Factorial | G1 si es fijo, G3 si rota en una pantalla con reloj fiable. Las páginas no dicen cuál [V, no consta] | Foto del QR fijo reenviada a quien no está; QR rotativo compartido en tiempo real si la ventana es larga; el compinche |
| QR personal del trabajador leído por una tablet | Sesame, Clockify (Standard), Woffu (Enterprise) | G1 a G2: la identidad la da el QR y el lugar la tablet | Captura de pantalla del QR de otro; el compañero con el móvil ajeno; llevarse la tablet |
| PIN en kiosco compartido | Jibble, Sesame, Homebase, Woffu (Enterprise) | G1 | El compañero que conoce el PIN o lo ve digitarlo; Homebase presenta el PIN único como su defensa [V] |
| NFC con tarjeta o etiqueta y lector o móvil | Jibble, Sesame, Connecteam | G2: "valida el ID de NFC" [V, Connecteam] indica lectura del identificador, no de un mensaje autenticado [NV] | Tarjeta clonada o emulada con un teléfono; pasar la tarjeta al compañero; etiquetas copiables |
| Reconocimiento facial con antisuplantación | Jibble, Sesame | Fuera de la escala de OpskrOn, que excluye la biometría. Técnicamente daría identidad fuerte con presencia en el terminal | Foto, pantalla, vídeo o deepfake frente a la cámara, que los proveedores dicen frenar con "profundidad" y "antisuplantación" [V, marketing]; plantilla filtrada; falsos rechazos en gama baja [R, reseña de Sesame] |
| Selfi o foto al fichar | Jibble, Homebase (Essentials), Clockify (Pro, kiosco) | Evidencia complementaria, no grado | Foto de una foto; foto que nadie revisa; datos personales sin base |
| Trabajo sin red | Jibble, Sesame, Clockify, Homebase | G1 con sello de calidad de tiempo, que no vi | Cambiar la hora del dispositivo; ubicación simulada y sincronizar después; Jibble marca la entrada como "sin red" pero la deja pasar [V] |
| Corrección por administrador | Todas | Sin grado: es un problema de trazabilidad | Edición sin rastro en planes gratuitos: Clockify solo registra auditoría en Enterprise [V]; Connecteam solo indica que hubo edición [V]; Sesame exige justificante y aprobación [V]; ninguna muestra cadena de integridad [V, no consta en lo leído] |

Dos lecturas. La primera: ningún método gratuito leído pasa de G2 sin recurrir a la biometría, y la biometría queda en el terreno de la guía de la AEPD de noviembre de 2023 que ya recoge el informe A [R], que OpskrOn evita por diseño. La segunda: el ataque más barato, el compañero que ficha por otro, lo frena casi toda la oferta con una sola idea débil, el PIN o el QR personal, y lo frena de verdad la placa NFC autenticada junto a un grado visible, que ningún competidor leído ofrece.

## 6. Lo que hacen bien y debemos igualar

1. **Alta en minutos.** Jibble promete configuración en menos de dos minutos [V, marketing] y Homebase da a cada empleado un PIN al crear su cuenta [V]. OpskrOn no puede exigir una visita de instalación para empezar a registrar en el nivel básico.
2. **Un solo botón y poca pantalla.** Sesame: "fichar te llevará dos segundos" [V, marketing]; Factorial: entrada y salida "deslizando el dedo" [V]. En un centro pequeño, el acto debe caber en un toque.
3. **Kiosco en cualquier tablet.** Sesame, Jibble, Homebase y Clockify convierten una tablet o un ordenador en kiosco, y Jibble acepta un lector NFC externo y una cámara externa [V]. OpskrOn necesita la misma pieza barata para centros sin ordenador.
4. **Panel de quién ha fichado.** Jibble ofrece un panel en tiempo real con "quién está fichado y en qué trabaja" y Homebase avisa de la entrada tardía [V]. Es lo que los supervisores abren cada mañana.
5. **Recordatorios y notificaciones.** Factorial, Woffu, Jibble y Homebase envían recordatorios de fichar [V]. Atacan el fallo más repetido, el olvido.
6. **Resolución visible de conflictos sin red.** Jibble explica qué cuenta cuando hay una entrada sin red y otra del servidor y deja decidir [V]. OpskrOn debe documentar lo mismo, con el grado visible.
7. **Indicación de que un fichaje fue editado.** Connecteam la incluye en todos los planes [V]. Es un mínimo que OpskrOn supera con una corrección por adición con autor y motivo.
8. **Cobro por usuario activo.** Woffu lo hace argumento [V], y encaja con una plantilla de limpieza que rota. OpskrOn ya prevé trabajador activo y sede; conviene enseñarlo con ejemplos.
9. **Integraciones de exportación.** Woffu cita A3, SAP, Sage, Meta4 y Neikom [V]; Jibble, QuickBooks, Xero y Deel [V]. Para el cliente español, la gestoría es la integración que decide.
10. **Un plan gratuito que no engaña.** Connecteam y Homebase dicen el tope de usuarios y centros en la misma página de precios [V]. Clockify, en cambio, lo ha recortado y ha recibido críticas por avisar poco [R].

## 7. Lo que no cubren para la operación de campo con centros pequeños

Esta sección usa el suelo gratuito como referencia y dice, con la evidencia leída, qué falta para el caso de OpskrOn: muchos centros de una a pocas personas, sin ordenador fijo y con rotación.

**Kiosco por centro.** El kiosco es la pieza natural para un centro sin ordenador y es donde los planes gratuitos se cierran. Clockify lo pone desde su plan más bajo de pago y el QR del kiosco en Standard [V]. Woffu coloca QR y PIN en Enterprise [V]. Sesame necesita una tablet por centro y cobra con un importe mínimo mensual [V]. Jibble es la excepción: el kiosco se anuncia gratuito, y su límite de kioscos no consta en lo leído. Para un cliente con veinte centros, el cálculo de una tablet por centro con su gestión no aparece en ningún plan gratuito.

**QR o placa por punto.** Los métodos de las páginas leídas identifican a la persona (QR personal, tarjeta, PIN, cara) y no al punto de trabajo. Ninguna página muestra una placa o un QR fijo por zona con mensaje autenticado que pruebe estar en ese punto. El QR de Factorial y el de Sesame son personales o de centro, y no consta si rotan [V]. La idea de OpskrOn de una placa por zona, con un grado mínimo por zona, no tiene equivalente en lo leído.

**Prueba física del lugar.** La prueba de lugar de la oferta gratuita es el GPS o la geovalla, que las reseñas critican por imprecisión (Sesame, Homebase) [R], que los proveedores de seguridad de Estados Unidos citan como vencible con ubicación simulada [R], y que la propia ayuda de Jibble reconoce que se salta sin red [V]. Connecteam añade consumo de batería con el seguimiento continuo [R], que OpskrOn descarta por diseño.

**Funcionamiento sin red.** Lo anuncian Jibble, Sesame, Clockify y Homebase [V] y falta en Connecteam [R]. Solo Jibble describe sus límites, y los describe como fallos de seguridad que el cliente debe aceptar. Ninguno describe calidad de tiempo, ancla firmada ni cola cifrada.

**Prueba ante un tercero.** Los informes "listos para la Inspección" son una promesa de formato: Sesame habla de registros "inalterables" y Factorial de informes "para inspecciones" [V], pero ninguna de las páginas leídas muestra un verificador que alguien ajeno al proveedor pueda ejecutar, ni cadena de integridad, ni sello de un tercero. El único que dice algo parecido es Kronjop, y es R [R]. Para un cliente de limpieza que debe probar horas por centro a quien le paga el servicio, ninguna función gratuita responde a esa pregunta.

**Rotación.** El modelo por usuario activo (Woffu) y el de usuarios ilimitados (Jibble) soportan la rotación. Los topes duros (Clockify con cinco, Connecteam con diez, Homebase con diez por centro) la penalizan, y el análisis de un competidor sugiere que Connecteam cuenta también a los dados de baja [R, sin contrastar]. Una plantilla de limpieza con rotación alta se queda sin cupo gratuito antes que una oficina.

**Móvil personal.** Salvo el kiosco, la oferta gratuita supone que cada trabajador usa su móvil. La obligación de aportar el móvil propio es una cuestión que el informe A ya recoge como límite de la empresa [R]. OpskrOn ofrece la salida con tarjeta, terminal y puente de cuadrilla, que ningún plan gratuito leído ofrece.

## 8. Riesgos para OpskrOn y argumentos que justifican pagar

**Riesgos.**

1. **Que la pyme de limpieza se quede con lo gratuito.** Jibble anuncia gratis, para usuarios ilimitados, casi todo lo que OpskrOn pone en el nivel de entrada, y Bixpe y Rolda lo ofrecen en España sin muro de usuarios [V, R]. El riesgo es mayor en centros de una persona y sin cliente final exigente.
2. **El mínimo que fija el suelo gratuito es más alto de lo supuesto.** Kiosco, NFC, PIN, geovalla, selfi, facial y trabajo sin red ya se anuncian gratuitos en Jibble [V], y las suites españolas anuncian conformidad con el registro de jornada con informes "listos para Inspección" [V]. OpskrOn no puede presentar nada de eso como diferencial.
3. **El discurso de la inalterabilidad se está ocupando.** Sesame habla de registros inalterables y Kronjop declara hash y sello de tiempo [V, R]. El diferencial que queda es demostrarlo ante un tercero.
4. **El plan de entrada de OpskrOn sin coste está por decidir.** El panorama competitivo lo marca como mínimo ausente [R].
5. **La lectura puede estar desfasada.** Hay planes gratuitos en cambio constante: Clockify recortó el suyo en abril de 2026 [V, R]. Cualquier tabla de este estudio caduca en meses.
6. **No leí el producto, solo sus páginas.** Las funciones anunciadas pueden no existir tal cual o fallar, como indican las reseñas de geolocalización [R].

**Argumentos que sí justifican pagar a OpskrOn.** Ninguno es verdad hasta que un piloto lo confirme, y por eso van como hipótesis [NV].

1. **Probar el lugar y no solo la persona.** La placa autenticada por zona con grado visible responde a la pregunta del cliente final que paga por horas en un centro, cosa que el suelo gratuito no hace.
2. **Prueba ante un tercero.** Un paquete exportable con verificador, que cualquier tercero ejecuta sin fiarse del proveedor, frente a la promesa de formato "listo para Inspección".
3. **Centro sin ordenador y con rotación.** Kiosco por centro, tarjeta y puente de cuadrilla, con alta de un trabajador en minutos, frente a topes de usuarios y a una tablet que gestiona el cliente.
4. **Corrección con rastro por defecto.** Clockify Free no deja corregir y su auditoría es de Enterprise [V]; Connecteam solo indica que hubo edición [V].
5. **Conservación y acceso preparados.** Cuatro años con exportación sin trabajo manual, frente a noventa días en Homebase Basic [V] o informes de 31 días en Clockify Free [V].
6. **Sin biometría ni seguimiento continuo.** Un argumento comercial y jurídico frente a quienes ofrecen facial por defecto, con la reserva de que necesita validación de un abogado.
7. **Instalación y soporte.** Una oferta que los planes gratuitos no incluyen y que las reseñas echan en falta, aunque Jibble anuncia sesiones de configuración con un experto [V].

## 9. Cuándo un plan gratuito deja a la empresa en riesgo legal: qué requisitos no parece cubrir cada uno

Esta sección no es asesoramiento legal ni una valoración de cumplimiento. Marca, para cada plan gratuito, qué requisitos del registro de jornada no he visto cubiertos en lo que leí. Los requisitos que uso son los del artículo 34.9 del Estatuto de los Trabajadores tal como los resumen los propios proveedores y el informe A: registro diario con hora de inicio y fin, conservación durante cuatro años y disponibilidad para la persona trabajadora, sus representantes y la Inspección. El texto de la ley no lo leí hoy, de modo que el requisito es [NV] en su literalidad, aunque Sesame lo cita en su web [V]. Falta además el real decreto digital, que Sesame da todavía por no aprobado en noviembre de 2026 [V] y cuya redacción final no he leído.

| Requisito | Jibble gratuito | Clockify Free | Connecteam Small Business | Homebase Basic | Bixpe gratuito | Autoalojadas |
|---|---|---|---|---|---|---|
| Hora de inicio y fin cada día | Cubierto en lo anunciado [V] | Cubierto en lo anunciado [V] | Cubierto [V] | Cubierto [V] | Cubierto [R] | Cubierto [R] |
| Conservación de cuatro años | Historial ilimitado solo en Premium en la ayuda antigua [V, legacy]; no confirmado [NV] | Informes de 31 días; CSV de pago; exportación anual por el propietario [V]. Cuatro años dependen de que el cliente exporte cada año | Más de 30 días, ambiguo [V] | Hojas de horas de 90 días en Basic [V] | Cuatro años solo en Premium, según una fuente [R] | Depende de las copias del cliente [NV] |
| Acceso del trabajador a su propio registro | No leído | Sin función específica leída; cada usuario edita lo suyo [V] | No leído | No leído | No leído | Depende de la configuración [NV] |
| Acceso de representantes e Inspección | Sin función específica leída | Sin función específica leída | Sin función específica leída | Sin función específica leída | Sin función específica leída | A cargo del cliente [NV] |
| Corrección con motivo y aprobación | No leído | Nadie edita el tiempo de otro [V] | Solo indicación de edición [V] | No leído | Pausas con motivo [R] | A cargo del cliente [NV] |
| Rastro de quién modificó qué | No leído | Auditoría solo Enterprise [V] | Indicación de edición, sin autor [V] | No leído | No leído | No [NV] |
| Integridad frente a manipulación | No leído | No leído | No leído | No leído | No leído | No [NV] |
| Alojamiento en la UE | Irlanda en Jibble 2 [V] | Región UE solo en Pro [V] | No leído | No leído | No leído | El del cliente [NV] |
| Protección de datos con biometría | Plantillas cifradas, con alternativas [V] | Foto en kiosco de pago [V] | No leído | Foto en Essentials [V] | Captura de foto citada [R] | No aplica |

Lo que se desprende, siempre como lectura de funciones: el plan gratuito de Clockify es el que menos encaja, porque no deja a nadie corregir una entrada ajena, limita el historial consultable y deja la auditoría para el plan más caro; el de Homebase tiene un historial de 90 días en la parte que leí; y el de Jibble tiene el alojamiento europeo más claro pero no muestra un registro de modificaciones. En todos los casos el propio cliente tendría que organizar la conservación de cuatro años, el acceso de la Inspección y de los representantes, y la explicación a la persona trabajadora, que son obligaciones de la empresa y no de la herramienta. Sesame, Factorial y Woffu declaran cumplir el registro, sin plan gratuito, y su declaración es de marketing [V]. El texto de la ley y la redacción final del real decreto deben comprobarse con un abogado laboralista antes de afirmar nada fuera de este documento.

## 10. Pendientes de verificación

1. Leer el límite real de administradores, kioscos y centros del plan gratuito de Jibble en su aplicación o en un plan de precios actual, porque ninguna página leída lo muestra.
2. Comprobar en la tabla de Connecteam qué columna incluye cada fila (kiosco, NFC, marcas GPS, hojas de más de 30 días) y si el tope de diez usuarios cuenta a los dados de baja.
3. Comprobar en la tabla de Homebase en qué plan están el fichaje por ubicación y las hojas de horas de más de cuatro años, y cómo funciona su modo sin red.
4. Abrir `kronjop.com` y `bixpe.com` cuando los habilite el proxy, para confirmar su plan gratuito y el sello de tiempo de Kronjop.
5. Instalar y probar el alta, el kiosco y el modo sin red de Jibble, Clockify y Homebase en un dispositivo de gama baja con la red cortada.
6. Probar si algún kiosco guarda y muestra un registro de modificaciones por administrador, y qué dato sale al exportar.
7. Leer reseñas de usuarios en sus webs y en foros, que en esta sesión solo llegaron por resúmenes de buscador.
8. Contrastar con un abogado laboralista los requisitos de la sección 9 y la redacción final del real decreto, y la posición de la AEPD sobre fotos al fichar.
