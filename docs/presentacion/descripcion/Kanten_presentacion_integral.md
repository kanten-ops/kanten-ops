# OpskrOn: presentación integral del sistema

Versión 1.0, 13 de diciembre de 2026. Describe la naturaleza completa del producto: qué es, qué hace, cómo está construido, cómo se vende, cómo se instala, cómo se protege y qué límites declara. No describe el estado de avance de la construcción, que se lleva en `docs/ESTADO_Y_PENDIENTES.md`.

**Cómo leer las cifras y los nombres.** Los precios son hipótesis de trabajo sin respaldo de clientes y no constituyen una oferta. Los niveles de garantía y sus porcentajes de cobertura son estimaciones de diseño, sin medición en campo. Los nombres de línea, de plan y de nivel de hardware están aprobados para uso interno, y ninguno se ha comprobado como marca registrable. Nada de lo que sigue es asesoramiento jurídico, y el marco legal debe revisarlo un abogado antes de vender.

## 1. Qué es OpskrOn

OpskrOn es un servicio de evidencia verificable para el trabajo de campo. Convierte cada entrada, salida, ronda, orden de trabajo, turno y visita en un evento firmado por un dispositivo registrado, ordenado en un libro donde solo se puede añadir, y acompañado por un nivel de garantía que dice cuánto respalda ese evento y por qué. Combina software en la nube (SaaS multiempresa), aplicaciones para móviles, tabletas y terminales, hardware pasivo y activo opcional, y servicios de implantación y soporte.

El producto es genérico y configurable. La limpieza multicentro es el primer caso de validación y no el límite del alcance: el vocabulario del sistema es neutro (sede, zona, trabajador, evento) y el cliente configura su política a partir de plantillas estándar que puede modificar. Quedan fuera la paquetería masiva y la logística de última milla.

Cuatro ideas sostienen la propuesta. La **trazabilidad inmutable** hace que cualquier alteración posterior de un registro se pueda detectar. La **resiliencia sin red** hace que el trabajo continúe cuando no hay cobertura. El **despliegue modular por niveles** permite que cada cliente active solo lo que necesita y pague por ello. La **seguridad criptográfica** liga cada evento a un dispositivo concreto y protege los datos de cada cliente frente a los demás.

## 2. El problema que resuelve

Una empresa de servicios debe demostrar a sus trabajadores, a su cliente final y a la Inspección que alguien estuvo en un sitio y cumplió una tarea. El papel firmado a posteriori no convence, el fichaje genérico se apoya en señales débiles como un código que se fotografía o una posición que se falsea, y las soluciones de oficina presuponen un ordenador fijo y una conexión estable que el trabajo de campo no ofrece.

El problema aparece con claridad en la limpieza multicentro, donde muchas sedes pequeñas tienen pocos trabajadores que se desplazan entre ellas. Aparece también en la vigilancia, donde el cliente exige saber que alguien pasó por cada punto en orden y dentro de una ventana horaria. Se repite en el mantenimiento reglamentario, donde cada revisión debe quedar registrada por quien tiene la habilitación exigida, en las suplencias urgentes, donde hay que dejar escrito quién autorizó a una persona ajena a entrar y hasta cuándo, y en las obras con subcontratas, donde el contratista principal debe saber quién está dentro y con qué permiso.

OpskrOn responde registrando cada evento con grado y motivos, funcionando sin red, sin exigir un ordenador por sede, marcando las anomalías en lugar de bloquear el trabajo, dejando rastro de cada corrección y entregando evidencia, no nómina.

## 3. Qué entiende OpskrOn por evidencia

El libro demuestra **integridad**: que un dispositivo registrado emitió un evento en ese orden y que nadie lo modificó después. No demuestra por sí solo **autenticidad**, es decir, quién sostenía el dispositivo ni dónde estaba. Por eso OpskrOn combina factores de categorías distintas que responden a tres preguntas separadas: quién ficha, dónde y cuándo, y con qué dispositivo. La hora y el lugar se guardan como evidencias distintas y ninguna se da por buena sin contraste.

OpskrOn no declara que una persona estuvo en un sitio. Presenta evidencia de presencia con un grado y unos motivos legibles, y una persona decide qué hacer con ella. Una puntuación de confianza baja abre una revisión humana y nunca declara fraude por sí sola.

## 4. A quién sirve

El cliente es una empresa de servicios con trabajo distribuido: Facility Services, mantenimiento técnico, control de activos y servicios profesionales. Dentro de cada cliente, el sistema atiende a cinco roles con interfaces distintas.

| Rol | Qué hace | Qué no puede hacer |
|---|---|---|
| Operario | Ficha, recorre rondas, ejecuta órdenes, consulta su cuadrante y su propio registro, pide correcciones | Editar eventos ni ver los de otros |
| Supervisor | Ve quién está dentro, resuelve entradas sin salida, revisa eventos dudosos, atiende alertas, corrige con motivo | Borrar ni editar: toda corrección es un evento nuevo |
| Dispatcher o call center | Ve qué sedes están cubiertas, reasigna rondas y órdenes no atendidas | Configurar política ni dar de alta personas |
| Administrador del cliente | Configura sedes, política, plantillas y cuadrantes, da de alta personas y dispositivos, emite pases, revoca equipos, exporta el registro | Cambiar el pasado ni ver otros clientes |
| Superadministrador de plataforma | Opera el servicio, mantiene plantillas, activa módulos por cliente | Acceder a los datos de negocio de un cliente |

Existen además vistas de solo lectura para un auditor o inspector temporal, con verificador de hashes, y para la representación de los trabajadores.

## 5. Arquitectura de oferta

La oferta se compone de seis tipos de producto que se combinan por cliente y por zona. Un cliente compra funciones, y el nivel de garantía actúa como multiplicador aparte.

### 5.1 La plataforma y sus tres capas

La plataforma lleva la marca **OpskrOn** y se organiza en tres capas. **OpskrOn Flow** es el núcleo operativo: órdenes de servicio, fichajes, recursos, asignación de tareas y sincronización de manuales y PDF sin red. **OpskrOn Pulse** es la monitorización: panel en vivo, geocercas, alertas, rutas del día entendidas como la lista de sedes y tareas planificadas, y estado de terminales. **OpskrOn Veritas** es la seguridad y la auditoría: libro inmutable con cadena SHA-256, autenticación ligada al dispositivo y actas de servicio firmadas.

### 5.2 Las seis líneas de servicio

Cada línea se activa y se factura por separado, y la primera se incluye en la plataforma base.

| Línea | Qué resuelve | Núcleo funcional |
|---|---|---|
| **Presencia** | Entrada, salida y jornada con evidencia | Fichaje por varios métodos, emparejado de entradas y salidas, cola de revisión, correcciones por adición con segunda aprobación, pases temporales, exportación a la Inspección con verificador independiente, portal del trabajador |
| **Rondas** | Rutas de puntos de control con orden y ventanas de tiempo | Placa en cada punto, evaluador de plazos en el servidor que abre el aviso aunque el móvil no conecte, informe de ronda para el cliente final |
| **Órdenes** | Trabajo correctivo, preventivo y de inspección | Nueve estados con puertas en el servidor, activos con QR o placa, manuales sin red con huella, ejecución guiada, actas firmadas por trabajador y cliente, caducidad de certificaciones |
| **Turnos** | Quién trabaja dónde y cuándo | Cuadrantes versionados, reglas de descanso y de jornada como datos, cambios de turno con comprobación, ausencias y vacaciones, variables de nómina exportables |
| **Visitas** | Quién entra, a quién visita y cuándo sale | Preregistro, registro en recepción o con QR, lista de presentes sin red, pase de lista de emergencia, pases temporales de 1 a 24 horas |
| **Aviso** | Apoyo al trabajador solitario, desactivado por defecto | Aviso de inactividad con confirmación, check-in periódico, botón SOS, plazo vivo en el servidor |

La línea Aviso solo se activa con cuatro llaves simultáneas: un indicador de plataforma con segundo aprobador, un registro de activación firmado, un contrato específico aceptado y una política de protección con al menos dos canales y dos personas verificadas. No es una central receptora de alarmas, no llama al 112 y no se vende por grado de garantía.

### 5.3 Módulos transversales

Los módulos se activan por cliente con interruptores y se apoyan en una línea. Incluyen las credenciales físicas NFC, el asistente de consulta sobre manuales locales, el dictado de notas y la lectura en voz alta, el libro de ausencias y vacaciones, las variables de nómina, el portal del trabajador, la exportación verificable a la Inspección, la revisión periódica de accesos, un servidor de consulta de solo lectura por cliente, las automatizaciones con avisos por mensajería, y la marca blanca con paneles propios. Un grupo de módulos de monitorización avanzada (biometría verificada en el propio dispositivo, estimación de riesgo individual, productividad con IA) se diseña con compuertas de cumplimiento, permanece apagado por defecto y solo se ofrece por decisión expresa del propietario con asesoramiento jurídico.

### 5.4 Planes de garantía

El plan se aplica por zona, de modo que una oficina puede estar en Esencial y una caja fuerte en Reforzado.

| Plan | Garantía | Qué produce | Hardware típico |
|---|---|---|---|
| **Esencial** | G1 a G2 | Integridad del libro y detección por reglas | Móviles de los trabajadores, sin hardware de OpskrOn |
| **Reforzado** | G3 a G4 | Presencia física con contador y código de autenticación de la placa | Placas NFC por sede, tableta o terminal fijo |
| **Crítico** | G5 | Lo anterior más ancla local, señales independientes y sello externo | Terminales gestionados, custodia por contrato |

### 5.5 Hardware y servicios

El hardware se ofrece en tres niveles: **Básico** (los móviles del cliente, sin coste de equipo), **Industrial** (kiosco fijo con NFC) y **Gestionado** (terminales rugerizados, con opción de hardware como servicio bajo contrato de custodia). Los servicios comprenden implantación, formación, soporte, un kit de cumplimiento y la exportación para la Inspección.

## 6. Los modelos de captura y los niveles de garantía

Un modelo de captura es la forma física de obtener la evidencia de presencia. La línea decide qué se registra y el modelo decide cómo se capta. Un cliente combina modelos por zona y fija una garantía mínima por zona. El diseño parte de una idea: el móvil personal no puede ser el único camino, porque obligar a usarlo es una práctica que la jurisprudencia citada por un asesor desaconseja y porque algunos equipos no leen NFC desde el navegador.

| Modelo | Qué es | Garantía |
|---|---|---|
| A, QR fijo | Código impreso que el móvil escanea | G1 con riesgo declarado |
| B, QR rotativo | Pantalla del centro que muestra un código que caduca en segundos | G3 |
| C, placa NFC y móvil | Placa con chip NTAG 424 DNA que el móvil toca, es el modelo prioritario | G4 |
| D, terminal con tarjeta | Terminal fijo con NFC y tarjeta personal, sin depender del móvil personal | G4, G5 con corroboración |
| E, ancla local | Nodo del centro que cofirma por la red local, funciona sin internet | G5 |
| F, señales del cliente | Alarmas, armarios de llaves, control de accesos y sensores que corroboran | Suma y sube el nivel |
| G, puente de cuadrilla | El supervisor recoge los toques por Bluetooth o NFC local | G3 |
| H, PDA rugerizada | PDA con escáner, NFC nativo y firma táctil, para guantes y entornos hostiles | G4 |

Los cinco niveles de garantía son una etiqueta técnica y no una promesa legal. G1 combina QR fijo, geocerca puntual, firma de dispositivo y hora del servidor. G2 añade reglas de anomalía y cola de revisión. G3 usa un QR rotativo de ventana corta. G4 exige la placa NFC con mensaje dinámico. G5 suma ancla local, corroboración independiente y terminales gestionados con atestación y sello externo. Tres amenazas persisten hasta el nivel más alto porque la criptografía no las resuelve: el compañero que ficha por otro, el préstamo voluntario del móvil y la colusión con un supervisor. La defensa es la detección, la auditoría y la separación de funciones, y el producto lo declara abiertamente.

En la placa NFC, el chip genera un mensaje único en cada toque con un contador de 24 bits y un código de autenticación que solo produce quien tiene la clave. Cada placa lleva claves propias derivadas de una clave maestra que no sale nunca del servidor, y la carga de claves la realiza una herramienta propia de OpskrOn, sin entregar secretos a terceros. La aplicación añade posición, hora y la firma de su propio dispositivo, y el servidor valida todo y rechaza contadores repetidos.

## 7. Arquitectura técnica

### 7.1 Cliente

La **aplicación nativa es el canal principal** para todos los perfiles, en iPhone, Android, tabletas y terminales rugerizados, con una sola base de código. Una **aplicación web ligera** (Next.js, con un objetivo de peso inferior a 5 MB) cubre los casos en que es necesaria y útil: el primer acceso sin instalar, el visitante con código QR, el portal en un ordenador y el verificador público de evidencias.

La cola local de eventos está cifrada. Se implementa sobre una base local con una interfaz de almacenamiento que permite pasar a SQLite en el contenedor nativo. La clave de firma del dispositivo es no exportable, y la aplicación decide con una pregunta rectora que gobierna todo el diseño: qué ocurre sin red.

### 7.2 Servidor y datos

El servidor se apoya en Postgres con autenticación, almacenamiento cifrado y funciones de borde. Cada tabla de negocio lleva un identificador de cliente y el aislamiento entre clientes lo impone la propia base de datos mediante políticas por fila, nunca solo la aplicación. El identificador de cliente se lee de un dato firmado de la sesión mediante una función única, y ningún dispositivo envía el suyo como dato de confianza. Una tabla sin política de aislamiento no se incorpora al producto, y cada cambio de estructura incluye una prueba con dos clientes distintos.

La configuración es de **tres niveles**: estándar de plataforma, ajustes del cliente y ajustes por centro, con mínimos de plataforma que el administrador no puede bajar. Las reglas se guardan como **datos versionados**, no como código, de modo que cada decisión puede citar la versión y la fuente que la fundó. Las reglas nuevas pueden evaluarse en modo sombra, calculando su efecto sobre eventos de prueba sin aplicarlo, antes de publicarse.

### 7.3 Libro inmutable

Cada evento guarda el hash del evento anterior de su cadena, con una cadena por cliente y otra por dispositivo. La tabla es de solo inserción: se revocan los permisos de modificar y borrar, y un disparador rechaza esas operaciones. El hash lo calcula el servidor, no el cliente. Un verificador recalcula la cadena y la compara con cabeceras guardadas fuera del proveedor principal, y periódicamente la raíz de la cadena se envía a una autoridad de sellado externa. El orden de la cadena con eventos creados sin red en varios dispositivos es el de recepción, con la cadena del dispositivo marcada y recalculada por el verificador. Las correcciones se registran siempre como eventos nuevos por adición.

### 7.4 Funcionamiento sin red

Fichar, tocar una placa, recorrer una ronda, ejecutar una orden con los manuales ya descargados, ver la lista de presentes en su último estado y editar un cuadrante funcionan sin conexión. Los eventos se encolan cifrados y se envían al recuperar la red, con reintentos idempotentes y un ritmo moderado por debajo del límite del servidor. La hora de un evento sin red se calcula con un ancla firmada del servidor más un contador monótono, y se marca su calidad: anclada, no anclada o sospechosa. Una revocación no surte efecto hasta que el dispositivo se reconecta, y los eventos anteriores se aceptan como retenidos y se revisan. Los avisos que dependen del servidor, como los de la línea Aviso, tienen plazo vivo en el servidor y degradan de forma declarada si no llegan.

### 7.5 Interfaces y consola

Cada rol tiene su interfaz por perfil, con una carcasa común y interruptores que determinan qué módulos ve cada cliente. La consola de administración permite configurar sedes, política, dispositivos, pases, cuadrantes y exportaciones, con vista previa del impacto de cada cambio de política, vigencia futura y sin efecto retroactivo. Un editor de paneles y la marca blanca permiten adaptar la presentación al cliente.

## 8. Seguridad

La seguridad no descansa en una sola pieza sino en capas que se complementan, de modo que si una falla las demás limitan el daño o dejan rastro.

1. **Aislamiento entre clientes** impuesto por la base de datos con políticas por fila y verificado con pruebas de dos clientes en cada cambio.
2. **Libro inmutable** con hash en el servidor, cadenas por cliente y por dispositivo, verificación periódica y sellado externo.
3. **Firmas y claves.** Cada dispositivo firma sus eventos con una clave de curva elíptica no exportable. Cada placa NFC tiene claves propias derivadas de una maestra custodiada en el servidor.
4. **Dispositivos registrados y revocables.** Un equipo se da de alta con un código de un solo uso, queda pendiente de aprobación y puede pasar a revocado con motivo y autor. Se rechaza y se registra toda petición de un equipo no registrado o revocado.
5. **Kill switch remoto.** El administrador del cliente o el superadministrador revoca un dispositivo con efecto inmediato en el servidor y ordena el borrado de los datos de la aplicación al reconectarse. En un móvil personal solo se borran los datos de la aplicación.
6. **Auditoría.** Todas las acciones administrativas quedan en un registro inmutable con autor y motivo, y el cliente puede abrir un acceso temporal de solo lectura a un auditor, con paquete exportado y verificador independiente.
7. **Protección de datos desde el diseño.** La posición se toma solo en el instante del fichaje, sin seguimiento continuo. La biometría está desactivada por defecto. El libro contiene un seudónimo y no el nombre del trabajador, cuyos datos viven en una tabla separada y cifrada que se puede suprimir al terminar el plazo de conservación sin romper la cadena.
8. **Documentos cifrados.** Los manuales se guardan cifrados, su huella SHA-256 se registra en la base de datos y el dispositivo la comprueba al descargarlos.

OpskrOn declara con claridad lo que no puede garantizar: quién sostenía el dispositivo, un reenvío en vivo con un navegador, el estado del equipo del trabajador sin una aplicación nativa, la hora exacta de cada toque sin red, la entrega de avisos por redes que no controla, y el valor probatorio final, que decide quien juzga. Antes de manejar datos reales de personas se prevén una prueba de penetración externa y las certificaciones correspondientes.

## 9. Pases temporales

Para suplencias urgentes, un administrador del cliente emite pases de 1 a 24 horas. Se registra de forma inmutable quién los autorizó, caducan por diseño y cada sede dispone de una cuota proporcional a su plantilla. Los Términos de Servicio establecen que OpskrOn es un proveedor de herramientas de trazabilidad y que la responsabilidad laboral y legal de contrataciones y suplencias recae en la empresa cliente. La aceptación de los términos se registra por cliente.

## 10. Inteligencia artificial

OpskrOn no vende inteligencia artificial: la usa como motor interno de sus productos y servicios. La política es de **IA que no evalúa personas**: ninguna decisión automatizada recae sobre trabajadores y ninguna salida de IA altera la evidencia. Las capacidades diseñadas son el dictado de notas a texto, con confirmación de la persona, borrado del audio tras la transcripción y servidor propio en la Unión Europea, la lectura en voz alta de descripciones, pasos y valores, y un asistente que responde consultas sobre manuales descargados al dispositivo. Queda descartada la clonación de voces, la identificación por la voz y la inferencia de estados de ánimo. No se entrena con datos de clientes en el arranque, y la recogida de datos de los pilotos para mejora exige consentimiento, retención definida y una cláusula revisada por un abogado.

## 11. Hardware y logística

Ningún aparato es una dependencia obligatoria: cada uno es una modalidad de captura que entra por una interfaz común y declara su garantía. El ecosistema comprende placas NTAG 424 DNA en pegatina o en disco antimetal, lectores de provisión que usa solo OpskrOn para preparar las placas, móviles y tabletas Android con NFC, terminales fijos de recepción, terminales y PDA rugerizados para vigilancia y exteriores, lectores Bluetooth para tabletas Apple, y, como horizonte, nodos de ancla local y un terminal propio con atestación.

La logística sigue un ciclo de vida: el cliente solicita placas, OpskrOn las prepara y personaliza con claves propias, las envía con su identificador, el cliente las instala siguiendo la guía con fotografías y, al instalarse, queda asociada la placa a su sede. Si una pieza falla, se abre un caso con su identificador, se provisionan las claves de la pieza nueva antes del envío y, al instalar la nueva, se revoca la antigua con el autor registrado. La garantía contractual de hardware, entre empresas, se propone con plazos que no superen la que OpskrOn obtenga de su fabricante, con exclusiones por vandalismo, instalación distinta de la indicada, manipulación del chip y fuerza mayor.

El soporte de campo para el lector de provisión es mínimo: basta un lector para preparar las placas de todos los clientes, y solo OpskrOn lo usa. Para fichar no hace falta ningún lector adicional, porque el trabajador usa el NFC de su propio móvil o el de la tableta o el terminal de la sede.

## 12. Propuesta comercial

### 12.1 Qué se vende

El cliente paga una **plataforma base** que incluye la primera línea (con una hipótesis de entre 39 y 79 euros por cliente y mes), líneas adicionales por sede o por trabajador, un multiplicador de plan según la garantía de cada zona, y hardware y servicios aparte.

| Concepto | Hipótesis de precio |
|---|---|
| Presencia, plan Esencial | 4 a 6 euros por sede y mes, más 1,50 a 2,50 por trabajador activo |
| Presencia, plan Reforzado | Se añaden 5 a 9 euros por sede y 0,80 a 1,20 por trabajador |
| Presencia, plan Crítico | Se añaden 25 a 60 euros por sede, hardware aparte |
| Rondas | 1,50 a 3 euros por punto y mes, con mínimo de 10 puntos |
| Órdenes | 4 a 8 euros por sede, 1 a 2 por trabajador y 10 a 15 por usuario de gestión |
| Turnos | 1 a 2 euros por trabajador activo |
| Visitas | 15 a 40 euros por sede, con cuota de pases incluida |
| Aviso | 3 a 7 euros por trabajador protegido |

Estas cifras son hipótesis de agente sin respaldo de clientes y se validarán con los primeros pilotos. Los precios de ejemplo y el mensaje principal del sitio quedan en espera hasta completar el desarrollo.

### 12.2 Propuesta de valor

OpskrOn ofrece evidencia con nivel de garantía visible en lugar de promesas de prueba o de cumplimiento legal, funcionamiento real sin red, ausencia de ordenador por sede, hardware pasivo de bajo coste que sustituye a los terminales caros, una elección explícita de método de presencia por zona, y un registro exportable con verificador que corre sin depender de OpskrOn. Frente al fichaje genérico, la diferencia está en que el grado de cada evento y sus motivos son visibles, en que las anomalías se marcan sin bloquear a quien trabaja, y en que ningún dato se corrige sin dejar rastro.

El lenguaje comercial se limita a lo que el sistema puede sostener. No se promete cumplimiento legal ni valor probatorio, no se usan presiones de venta como cuentas atrás o cupones, y el tono es sobrio, técnico y honesto con los límites.

### 12.3 Canales y expansión

El mercado inicial es España, en euros, con un diseño que prepara otros países. La expansión prevista incluye un segundo país tras la madurez, con revisión legal por país, una región de datos por cliente (Europa al inicio y otras regiones después), plantillas para otros sectores que se aprovechan de la receta de implantación, y la posibilidad de revender hardware como servicio o ofrecer un aparato propio según el estudio de mercado.

## 13. Implantación y soporte

### 13.1 Del contrato a la puesta en marcha

La implantación sigue seis pasos: firma del contrato de encargo de tratamiento y de los Términos de Servicio, entrega al cliente del texto informativo para los trabajadores y comunicación a su representación, alta de sedes, zonas, trabajadores y dispositivos con importación masiva, publicación de la política de presencia con vista previa de impacto, instalación de placas con guía fotográfica, y puesta en marcha en paralelo con el registro actual durante un periodo de prueba antes de abandonarlo.

### 13.2 Formación y soporte

El soporte se presta a los administradores designados por el cliente, no a los trabajadores. Se estructura en cuatro niveles: autoservicio con base de conocimiento y diagnóstico guiado en la consola, soporte remoto en horario contratado, escalado técnico para incidencias de sincronización y libro, y soporte en sitio para instalación y sustitución de placas. Los tiempos de respuesta, la disponibilidad y los créditos de servicio se fijan en el contrato y no se cifran aquí.

### 13.3 Plan de salida

El cliente puede exportar todo su registro con un verificador independiente que comprueba los hashes sin depender de OpskrOn. La supresión de datos personales al terminar el plazo de conservación no rompe la cadena, porque el libro contiene seudónimos.

## 14. Marco legal y protección de datos

El cliente es el responsable del tratamiento y OpskrOn el encargado, con contrato conforme al artículo 28 del RGPD. La base jurídica es la obligación legal de registro de jornada (artículo 34.9 del Estatuto de los Trabajadores, con conservación de cuatro años) y no el consentimiento. La posición se toma solo al fichar, con información previa expresa a trabajadores y representantes. El uso del móvil personal se ofrece siempre con una alternativa real y sin coste para quien no pueda o no quiera usarlo. La biometría exige justificación, evaluación de impacto y alternativa, y por eso está apagada por defecto. OpskrOn ofrece plantillas de evaluación de impacto y el cliente decide.

El cliente acepta que es responsable del tratamiento, de la información a los trabajadores y de la consulta a su representación, que los avisos de convenio son orientativos y no certifican cumplimiento, que la responsabilidad laboral de contrataciones y suplencias es suya, y que OpskrOn no garantiza el valor probatorio, solo ofrece integridad y trazabilidad. La normativa de producto (marcado CE, equipos radioeléctricos, residuos de aparatos, ciberresiliencia y responsabilidad por productos defectuosos) se revisa antes de comercializar el hardware, y las líneas de Rondas y Aviso requieren además revisión jurídica por su cercanía con la ley de seguridad privada.

## 15. Lo que OpskrOn no es

OpskrOn no es un sistema de nómina, de finanzas ni de contabilidad: entrega horas, ausencias y pluses exportables, y no calcula salarios. No es una central de alarmas ni una empresa de seguridad privada. No usa biometría ni seguimiento continuo de la posición por defecto. No optimiza turnos de forma automática, porque el empleo es un uso de alto riesgo en el reglamento europeo de IA. No abre puertas ni tornos: registra y valida, no acciona. No garantiza que un registro sea veraz ante un tribunal ni que el cliente cumpla la ley.

## 16. Resumen en una página

OpskrOn es un SaaS B2B modular para operaciones de campo que convierte presencia, rondas, órdenes, turnos y visitas en evidencia verificable. Su base técnica es un libro inmutable con hash en el servidor, aislamiento por cliente impuesto en la base de datos, firma por dispositivo registrado y revocable, y una cola cifrada que funciona sin red. Su oferta se compone de seis líneas activables, ocho modelos de captura con cinco niveles de garantía, tres planes (Esencial, Reforzado, Crítico) y tres niveles de hardware (Básico, Industrial, Gestionado). Su prioridad es la placa NFC con claves propias de OpskrOn, que permite fichar con el móvil del trabajador sin instalar un ordenador por sede. Su política de IA no evalúa personas, su política de datos minimiza y seudonimiza, y sus límites están declarados sin adornos. Su primer caso de validación es la limpieza multicentro en España, y su diseño es genérico para cualquier operación con trabajo distribuido.
