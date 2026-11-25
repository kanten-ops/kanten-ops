# Plan del sitio web público de Kanten Ops

Versión 0.1, borrador para aprobación del propietario, 24 de noviembre de 2026. Incluye la nota de descubrimiento. Este plan no construye ni publica nada: no se ha comprado ni registrado ningún dominio, no se ha creado ningún proyecto ni cuenta y no se ha escrito código. Según la sección 9 de `CLAUDE.md`, el plan se propone, se aprueba y solo entonces se ejecuta. **No es asesoramiento legal.**

**Cómo leer la confianza de los datos.** [V] significa leído en la fuente durante esta preparación. [R] significa fuente secundaria. [NV] significa sin verificar o propuesta propia. [por definir] marca una decisión o una cifra pendiente. Los datos sin marca describen el diseño de Kanten, que sigue en papel, y no un hecho del mundo.

## 1. Resumen de una página

**Qué es este sitio.** Es la web pública de Kanten Ops: un escaparate honesto que explica qué será el servicio, cómo se obtiene la evidencia de presencia y de trabajo de campo, qué límites tiene y cómo participar en un piloto. Hoy todo Kanten está en diseño y documentación, sin código, sin producto y sin clientes de pago, y el sitio lo dirá en su primera pantalla. Habla de lo que será y del piloto, nunca de lo que ya existe.

**A quién habla.** Primero a gerentes y supervisores de pymes de servicios de campo, con las empresas de limpieza de varios centros como primer caso. Después al comprador del cliente final, que puede exigir prueba de presencia, y a abogados y asesores que revisarán el producto antes de recomendarlo.

**Qué no es.** No es el panel de clientes, que es el panel mínimo de la fase 1 y vive en otra aplicación con inicio de sesión. No es una tienda: no vende en línea. No es un manual del producto ni un espacio de soporte. No es un catálogo de hardware ni una lista de precios.

**Qué se propone.** Un sitio estático, rápido y accesible, en español, con el idioma preparado para ampliarse, que no envía datos a terceros al cargar y no usa analítica de visitantes al arrancar. El objetivo no es tráfico sino conversaciones: captar los primeros pilotos mediante un formulario de contacto mínimo. Se construye con el nombre provisional leído de `marca.config.json`, primero como prototipo privado, y se publica solo cuando se cumplan diez puertas medibles (sección 9).

**Qué conviene retrasar, y por qué.** Tres cosas.

* La **publicación pública**, hasta resolver el nombre, el dominio y la existencia de la sociedad. El aviso legal exige denominación, domicilio y NIF del prestador [V, Ley 34/2002, artículo 10], y la sociedad todavía no existe. Publicar antes obliga a retirar o rehacer el sitio si el nombre cambia, y puede llamar la atención de titulares de nombres parecidos [NV].
* Las páginas de **sectores, hardware y sobre la empresa**, porque describirían lo que aún no se ha validado, probado o constituido.
* **Cualquier inversión en el sitio antes de las conversaciones de verificación** del plan de verificación (E0). Si esas conversaciones no confirman el dolor, el sitio habla a nadie. Un prototipo privado sirve ya como apoyo en esas conversaciones.

**Qué se pide al propietario.** Cinco aprobaciones numeradas, una por una (sección 12): aprobar el plan, aprobar el nombre para publicar, decidir el dominio, aprobar el alojamiento y su coste antes de contratar, y aprobar las páginas legales tras la revisión. Y una respuesta previa: si fue el propietario quien registró kantenops.com el 15 de noviembre de 2026.

**Riesgos principales.** Nombre en riesgo de colisión, sociedad sin constituir, promesas que el producto aún no sostiene, datos personales del formulario, dependencias de terceros y un sitio que quede desactualizado.

## 2. Objetivos y audiencia

### 2.1 Objetivos medibles, por definir

El sitio existe para abrir conversaciones, no para vender. Los objetivos se miden en solicitudes y conversaciones. Las metas numéricas quedan [por definir] hasta saber cuántas conversaciones puede atender el propietario.

| Objetivo | Indicador | Meta |
|---|---|---|
| Captar los primeros pilotos | Solicitudes de piloto recibidas por el formulario que encajan con el perfil (servicios de campo, varios centros) | [por definir] |
| Abrir conversaciones de descubrimiento | Conversaciones mantenidas con personas que llegaron por el sitio | [por definir] |
| Calidad de las solicitudes | Proporción de solicitudes que encajan con el perfil | [por definir] |
| Entender qué es y qué no es | Lectores del perfil que, tras 30 segundos en Inicio, explican correctamente qué es y qué no es (prueba con cinco personas) | Propuesta: cuatro de cinco [NV] |
| Capacidad de respuesta | Tiempo hasta la primera respuesta del propietario | Propuesta: dos días laborables [NV] |

**Fuera de objetivo:** ventas en línea, volumen de visitas, posicionamiento en buscadores y captación de suscriptores. No hay analítica de visitantes al arrancar. La medición sale del propio formulario, que incluye una pregunta opcional sobre cómo conoció el sitio, y de un registro manual del propietario. Es una medición pobre a propósito: cada herramienta de analítica añade trabajo legal y una dependencia, y con decenas de visitas no aporta nada que el propietario no sepa leyendo las solicitudes.

### 2.2 Audiencia

| Audiencia | Qué busca | Qué necesita ver | Estado |
|---|---|---|---|
| Gerentes y supervisores de pymes de servicios de campo, con limpieza multicentro primero | Saber si esto les sirve y qué tendrían que hacer | Una explicación sin jerga, el recorrido de un toque de placa, el aviso de estado, el programa de pilotos | Primer segmento del plan |
| Comprador del cliente final (responsable de contratos de servicios) | Saber si puede exigir o valorar esta evidencia a sus contratas | Qué prueba y qué no prueba el informe de presencia, con el nivel de garantía | Hipótesis: quién compra no está validado (V3 del plan de verificación) |
| Abogados y asesores (laboralistas, gestorías, delegados de protección de datos) | Comprobar que el producto no promete lo que no puede | Seguridad y privacidad explicadas en llano, con límites declarados y responsabilidades del cliente | Audiencia que valida y recomienda |

El vocabulario sale del campo y del glosario de una página ya escrito: fichaje, parte, ronda, centro, turno, cuadrante. El esquema del producto es neutro (sede, zona, trabajador, evento), pero el sitio habla el idioma de quien lo lee.

## 3. Reglas de contenido

Estas reglas valen para cada texto, imagen y metadato del sitio. Se aplican con una lista de términos vigilados que las pruebas buscan en cada compilación (sección 10) y con un registro de afirmaciones que enlaza cada frase factual con su fuente y su marca.

1. **No se anuncia «IA» como línea ni como promesa de resultado.** La nota de diseño de la capa de IA fija que no se vende IA y que nunca se promete un resultado «con IA»: se describe el resultado. Si alguna función del sitio usara IA de cara al visitante, se declararía, pero el sitio no incluye ninguna.
2. **No se afirma que la marca esté registrada ni protegida.** Sin símbolos ® ni ™, sin «marca registrada», sin «protegido por». No se ha consultado ningún registro oficial y el encargo al agente de propiedad industrial sigue pendiente.
3. **No se promete lo que no existe.** Sin clientes, sin producto, sin certificaciones. Los textos usan el futuro y expresiones como «será», «se prevé» y «diseñado». Una banda de estado en Inicio dice que el servicio está en diseño. No hay capturas de un producto que no existe: las maquetas llevan el rótulo «Maqueta ilustrativa».
4. **No se afirma cumplimiento legal ni certificación.** Prohibido: «cumple el RGPD», «cumple la ley de registro de jornada», «homologado», «certificado», «con validez legal», «ISO 27001». Permitido: «complemento de su evaluación de riesgos» y «el cumplimiento es responsabilidad de la empresa cliente».
5. **Frase de alcance. Propuesta pendiente de aprobación del propietario [NV]:** «Kanten registra y protege la evidencia de que alguien estuvo en un lugar y realizó una tarea, y hace más difícil falsearla. No verifica la calidad del trabajo, no certifica el cumplimiento de ninguna norma y no sustituye la responsabilidad de la empresa que presta el servicio.» Hasta su aprobación no se publica. Una observación crítica: «protege» y «registra» describen el diseño, no un hecho. Conviene que la frase vaya precedida del aviso de estado o que se redacte en futuro («registrará»). Es una decisión del propietario con el abogado.
6. **Sin precios públicos al arranque**, salvo decisión del propietario. El aviso legal exige informar con claridad del precio solo cuando el servicio haga referencia a precios [V, artículo 10.1.f]. Tampoco hay cifras de ahorro ni de rendimiento.
7. **Sin fotos de clientes ni datos reales.** Ni logotipos, ni testimonios, ni casos con nombre. Los ejemplos de informe usan datos ficticios y lo dicen. Las imágenes creadas con IA llevan el pie «Imagen de ejemplo creada con IA», pero al arrancar se prefieren los diagramas propios: ya se descartaron imágenes con códigos QR o lectores inventados por el modelo, y una foto de un producto que no existe induce a error.
8. **Lenguaje sobre evidencia.** Se dice «evidencia de presencia con un nivel de garantía», «el registro es íntegro, no consta alteración posterior» y «objetivos de entrega medidos y publicados». No se dice «inmutable», «infalsificable», «a prueba de fraude», «sin fraude», «libro cualificado», «el primero», «el único» ni «nadie ofrece esto». El panorama competitivo muestra que el funcionamiento sin red, el NFC y el libro encadenado ya los anuncian otros, de modo que no se presentan como exclusivos.
9. **Límites visibles.** El sitio dice que persisten el compañero que ficha por otro, el préstamo voluntario del móvil y la colusión; que un iPhone no alcanza el mismo nivel que un Android con Chrome mientras no exista contenedor nativo; que el registro no garantiza su aceptación ante un tribunal o la Inspección; y que el trabajador debe tener una alternativa real al móvil personal.
10. **Sin competidores nombrados, sin cifras de mercado.** Las cifras de fuentes secundarias del plan no se publican.

| Permitido | No permitido |
|---|---|
| «Evidencia de presencia con un nivel de garantía» | «Prueba legal», «fichaje infalsificable» |
| «El registro es íntegro: no consta alteración posterior» | «Registro inmutable a prueba de manipulación» |
| «Diseñado para funcionar sin conexión» | «Funciona en cualquier sitio» |
| «Buscamos las primeras empresas para un piloto» | «Ya confían en nosotros», «líder» |
| «El cumplimiento es responsabilidad de la empresa cliente» | «Le garantiza el cumplimiento» |
| «No usa biometría por defecto» | «Sin sesgos», «cumple el Reglamento de IA» |

## 4. Mapa del sitio y contenido por página

![Mapa del sitio público propuesto de Kanten Ops](diagramas_sitio/mapa_sitio.svg)

El mapa distingue lo que se construye al arrancar de lo que se retrasa. Al arrancar hay seis páginas de contenido y cuatro legales. Las direcciones no contienen el nombre de la marca y llevan el idioma como prefijo, de modo que un cambio de nombre no rompe enlaces.

| Página | Etapa | Por qué |
|---|---|---|
| Inicio | Arranque | Es el escaparate y lleva el aviso de estado |
| Producto y líneas | Arranque | Explica qué se podrá contratar, sin precios |
| Cómo funciona | Arranque | Es lo que más convence al comprador y al asesor |
| Seguridad y privacidad | Arranque | Es lo que lee el abogado y fija los límites |
| Programa de pilotos | Arranque | Es la única acción que el sitio pide |
| Recursos y glosario | Arranque, mínimo | El glosario de una página ya está escrito |
| Páginas legales (cuatro) | Arranque, con revisión | Son obligatorias antes de publicar |
| Sectores | Después | Los casos de otros sectores son hipótesis sin cliente |
| Para quién | Después | Al arrancar se funde con Inicio y con Pilotos |
| Hardware y servicio | Después | No hay hardware fabricado ni probado en campo |
| Sobre la empresa | Después | No hay sociedad ni equipo que presentar |

Cada esquema indica qué dice la página, qué la respalda y qué acción pide. «Qué prueba» se entiende con honestidad: el sitio no prueba que el producto funcione, porque no existe. Prueba que el diseño está escrito, revisado y con sus límites declarados.

### 4.1 Inicio

**Qué dice.** Una frase de propuesta («evidencia verificable de presencia y de trabajo de campo»), el problema en tres líneas de campo, el recorrido de un toque de placa en cuatro pasos, la banda de estado («en diseño, buscamos pilotos») y el bloque de lo que Kanten no es, con la frase de alcance si se aprueba.
**Qué prueba.** El diagrama del recorrido del evento, que ya existe en la descripción ampliada, y la lista de límites. No hay cifras ni logotipos.
**Qué pide.** Una sola acción, «Ver el programa de pilotos», y un enlace secundario a «Cómo funciona».

### 4.2 Producto y las seis líneas

**Qué dice.** Que el servicio se organiza en líneas activables por cliente: L1 presencia y jornada, L2 rondas, L3 órdenes y mantenimiento, L4 turnos y cuadrantes y L5 visitantes y accesos, cada una con una frase, un ejemplo de campo y su estado («diseñada, sin implementar»). Dice que el primer piloto se centra en L1. Sobre L6, seguridad y emergencias, se propone una nota en lugar de una ficha: está desactivada por defecto, no entra en los pilotos, no es una central de alarmas y no llama al 112. La razón es que L6 roza una actividad que la Ley 5/2014 reserva a empresas autorizadas, y publicitarla sin la puerta de activación cumplida invita a malentendidos. Es una decisión del propietario (sección 12, D3).
**Qué prueba.** Los paquetes de línea escritos, con su estado de «ninguna prueba ejecutada» a la vista, si el propietario lo aprueba.
**Qué pide.** Leer «Cómo funciona» y, para quien reconozca su caso, ir a Pilotos.

### 4.3 Cómo funciona

**Qué dice.** Tres bloques. La captura: el trabajador toca una placa, escanea un código o pasa una tarjeta, con la idea de que el móvil personal no es el único camino. La evidencia: cada evento se registra con hora, lugar, dispositivo y un nivel de garantía de G1 a G5 con sus motivos, en un libro de solo añadir donde cualquier alteración posterior se puede detectar. Los niveles de garantía, con la tabla de lo que cubren y de lo que dejan abierto. Una tabla honesta de qué ocurre sin red.
**Qué prueba.** El diseño del evento y el comportamiento del chip NTAG 424 DNA, contrastado con la hoja técnica y la nota de aplicación del fabricante [V, según la descripción ampliada]. Siguen sin respaldo el comportamiento del navegador ante un contador agotado y el de iPhone ante la placa, y la página lo dice.
**Qué pide.** Seguir a Seguridad y privacidad o a Pilotos.

### 4.4 Sectores

**Qué dice.** Que la limpieza multicentro es el primer caso de validación y no el límite del producto, con una frase sobre vigilancia y rondas, mantenimiento reglamentario, suplencias urgentes y obra con subcontratas como casos que se quieren validar. El caso de ascensores se presenta como hipótesis [NV].
**Qué prueba.** Nada todavía: ningún cliente ha validado esos casos. Por eso la página se retrasa.
**Qué pide.** Contar el propio caso por el formulario de pilotos.

### 4.5 Para quién

**Qué dice.** Tres perfiles: la empresa de servicios, su cliente final y su asesor, cada uno con la pregunta que se hace y el sitio donde está la respuesta. Al arrancar no es página: son tres párrafos de Inicio.
**Qué prueba.** Que el producto separa quién usa, quién paga y quién revisa, algo que el plan de verificación aún debe confirmar con compradores reales.
**Qué pide.** Escribir desde el punto de vista de cada perfil.

### 4.6 Seguridad y privacidad

**Qué dice.** En llano y con límites: cómo se separan los datos de cada cliente, cómo se registran los dispositivos y cómo se revocan, qué se guarda y qué no (sin biometría por defecto, sin seguimiento continuo de la posición, posición solo en el instante del evento), qué se hace con las claves y quién es responsable de qué. El cliente es responsable del tratamiento y Kanten encargada, el cliente informa a sus trabajadores y a su representación, y ofrece una alternativa al móvil personal. Termina con «Lo que Kanten no puede garantizar».
**Qué prueba.** El mapa de amenazas y las capas de seguridad del diseño. No hay auditoría externa, ni prueba de intrusión, ni certificación, y la página lo dice con esas palabras. ISO 27001 y ENS se planifican y no se anuncian antes de tenerlos.
**Qué pide.** Escribir para recibir la ficha técnica en una conversación, o solicitar un piloto.

### 4.7 Hardware y servicio

**Qué dice.** Qué se prevé: placas NFC que se venden, terminales y PDAs solo bajo petición y con custodia, instalación y soporte, y una nota de que la garantía de hardware y el nivel de servicio no tienen cifras todavía. Explica que una placa vendida funciona solo mientras el servicio la reconoce.
**Qué prueba.** El paquete del modelo C y la nota de modelos de propiedad. Nada está fabricado ni probado en campo.
**Qué pide.** Nada nuevo. Se retrasa hasta que exista una prueba de banco con un lector real.

### 4.8 Programa de pilotos con formulario

**Qué dice.** A quién busca (empresas de servicios de campo, primero limpieza con varios centros), qué probarán (L1 con placas NFC y móviles Android), qué se les pedirá (un responsable, tiempo, información previa a sus trabajadores y una alternativa al móvil personal), qué no se promete y cómo es el proceso: contacto, conversación, acuerdo de piloto escrito, instalación y medición. Las condiciones económicas y la duración están [por definir].
**Qué prueba.** El plan de piloto escrito: tres a cinco clientes de diez a cuarenta centros durante ocho a doce semanas [NV, propuesta del plan], que el sitio presenta como orientación y no como compromiso.
**Qué pide.** Rellenar el formulario de contacto (sección 8.4). Es la acción principal del sitio.

### 4.9 Recursos y glosario

**Qué dice.** El glosario de una página, con las palabras del campo, la oferta, la tecnología y las normas, y la explicación de las marcas de confianza si se decide mostrarlas. Más adelante, guías breves.
**Qué prueba.** Que el vocabulario es coherente con el resto de la documentación.
**Qué pide.** Volver a Cómo funciona o a Pilotos. No pide datos ni ofrece boletín.

### 4.10 Sobre la empresa

**Qué dice.** Quién está detrás, con nombre, domicilio y datos mercantiles. Hoy no hay sociedad ni equipo que presentar. Se retrasa hasta que exista; mientras tanto, el aviso legal cubre la identificación del prestador.
**Qué prueba.** Los datos del Registro Mercantil, cuando existan.
**Qué pide.** Contactar.

### 4.11 Páginas legales

**Qué dicen.** Aviso legal, política de privacidad, política de cookies y condiciones del programa piloto (sección 5). Se enlazan desde el pie de todas las páginas.
**Qué prueban.** Que el prestador está identificado y que la recogida de datos está explicada.
**Qué piden.** Nada: se leen. Las revisa un abogado antes de publicarse.

## 5. Páginas legales mínimas y qué debe revisar un abogado

**Esto no es asesoramiento legal.** Se leyeron en la fuente dos textos. La Ley 34/2002, de servicios de la sociedad de la información y de comercio electrónico, se leyó en boe.es, texto consolidado con última actualización publicada el 23/01/2025 [V]. La guía sobre el uso de las cookies de la AEPD, versión de mayo de 2024, se leyó en aepd.es [V]. El texto del RGPD y de la LOPDGDD no se leyó en esta preparación y se marca [NV].

### 5.1 Aviso legal y datos del prestador

La ley obliga al prestador a disponer de medios para que destinatarios y órganos competentes accedan de forma permanente, fácil, directa y gratuita a su nombre o denominación social, su domicilio o el de un establecimiento permanente en España, su correo electrónico y otro dato de contacto directo; los datos de inscripción en el Registro Mercantil; los datos de autorización administrativa si su actividad la exige; su NIF; y, si el servicio hace referencia a precios, el precio claro y con impuestos [V, artículo 10.1]. La obligación se cumple con incluir esos datos en el propio sitio [V, artículo 10.2]. La ley se aplica a prestadores establecidos en España [V, artículo 2.1]. Hoy no hay sociedad, de modo que el aviso legal no se puede completar: es la razón principal para no publicar todavía. Las comunicaciones comerciales por vía electrónica deben ser claramente identificables y quien las hace también [V, artículo 20.1], y está prohibido enviar comunicaciones promocionales por correo electrónico que no se hubieran solicitado o autorizado expresamente [V, artículo 21.1]. Por eso el sitio no ofrece boletín al arrancar y solo responde a quien escribe.

### 5.2 Política de privacidad (RGPD)

El formulario recoge datos personales de un contacto profesional: nombre, correo, empresa y mensaje. La política debe explicar, según el RGPD [NV, no leído aquí], quién es el responsable, para qué se usan los datos, con qué base jurídica, durante cuánto tiempo, a quién se comunican (el alojamiento y el servicio de correo son encargados) y cómo se ejercen los derechos, así como cualquier transferencia fuera de la UE. El abogado decide la base jurídica del formulario y el texto de información por capas.

### 5.3 Política de cookies y consentimiento

El artículo 22.2 permite almacenar o recuperar datos en el equipo del visitante solo con su consentimiento tras información clara y completa, salvo el almacenamiento o acceso técnico estrictamente necesario para transmitir una comunicación o para prestar un servicio expresamente solicitado [V]. La guía de la AEPD añade tres datos que importan aquí [V]. Las cookies de análisis o medición no están exentas del consentimiento, aunque el grupo de trabajo europeo las consideró de bajo riesgo si son de primera parte, tratan datos agregados con finalidad estadística, se informa de su uso y se ofrece la posibilidad de negarse. Si se usa un botón para aceptar, debe haber otro para rechazar con textos como «Rechazar cookies», en la primera capa. Las cookies de preferencias elegidas por el usuario, como el idioma, pueden quedar exentas si se limitan a ese fin.

El diseño evita el problema: el sitio no usa cookies de terceros ni analítica con cookies, y el selector de idioma no guarda nada en el equipo. Si el abogado confirma que no hay almacenamiento ni acceso al equipo, la política se reduce a declararlo y no hace falta banner. Si se añadiera analítica o cualquier recurso de terceros que lo exigiera, se necesitaría un gestor de consentimiento (sección 7). Si la medición sin cookies cae fuera del artículo 22.2 lo decide el abogado [NV].

### 5.4 Condiciones del programa piloto

Es el texto que explica qué es el piloto, no los Términos de Servicio del producto, que se firman con cada cliente. Debe cubrir: objeto y duración [por definir], qué aporta cada parte, tratamiento de datos de prueba y encargo de tratamiento, información previa a trabajadores y alternativa al móvil personal, confidencialidad, ausencia de garantías sobre funciones en diseño, límite de responsabilidad, propiedad de equipos y de claves según la nota de modelos de propiedad, y cómo se sale. La página pública resume y remite al acuerdo escrito que se firma con cada piloto.

### 5.5 Qué debe revisar el abogado

1. Si el sitio es un servicio de la sociedad de la información sujeto a la ley y qué datos del prestador deben figurar mientras no haya sociedad.
2. Aviso legal completo, con los datos mercantiles.
3. Base jurídica y texto informativo del formulario, plazo de conservación de las solicitudes y respuesta a quien escribe.
4. Contratos de encargo con el alojamiento y con el servicio de correo, y cualquier transferencia fuera de la UE de logs, correo o red de distribución.
5. Si la medición sin cookies, o la ausencia de analítica, deja el sitio fuera del artículo 22.2, y la política de cookies resultante.
6. Todas las afirmaciones comerciales, empezando por la frase de alcance, las expresiones sobre evidencia y niveles de garantía y el aviso de estado.
7. Las condiciones del piloto y su coordinación con el acuerdo de piloto.
8. Si resulta exigible algún requisito de accesibilidad para este tipo de sitio [NV]; el objetivo técnico se fija en la sección 8.
9. El uso del nombre y los avisos sobre marca, junto con el agente de propiedad industrial.

## 6. Marca y dominio

Nada de esta sección se ha comprado ni registrado. Las consultas de dominio se repitieron hoy, 24 de noviembre de 2026, contra el servicio RDAP de Verisign y solo leen [V].

| Opción | Estado leído | Riesgo | Puerta |
|---|---|---|---|
| kanten.com | Registrado desde el 19 de marzo de 1996, vence el 20 de marzo de 2027, servidores de GoDaddy, última modificación el 28 de febrero de 2026, titular no visible [V] | Un titular con el dominio exacto desde hace treinta años puede tener marca o nombre comercial [NV]. Un acercamiento directo puede encarecer una compra [NV] | El agente identifica al titular y valora una compra por intermediario. No se contacta directamente. No se depende de este dominio |
| kantenops.com | Registrado el 15 de noviembre de 2026, vence el 15 de noviembre de 2028, servidores de Bluehost [V]. Si lo registró el propietario o un tercero **está por aclarar** | Si es de un tercero, alguien lo registró justo antes de este trabajo y hay que saber quién es antes de invertir en el nombre. Si es del propietario, a título personal habrá que cederlo a la sociedad | Responder la pregunta D1. Si es de un tercero, actuación según el agente |
| kanten-ops.com | No consta registrado: el servicio responde 404 [V] | Un 404 no garantiza que siga libre ni impide una reserva en un registrador. El guion se confunde al dictar el correo [NV] | Opción de reserva. No se compra mientras el nombre esté en duda |
| Otras extensiones (.es, .io, .app y variantes) | No comprobables desde este entorno [V, fallo de acceso] | Sin evaluar | Comprobar con un registrador, por ejemplo la consulta de .es en Red.es [NV] |

**El nombre.** El nombre Kanten y los de las capas son provisionales. La búsqueda preliminar no pudo consultar ningún registro oficial de marcas y encontró nombres cercanos en el mismo sector de software, con riesgo alto a priori en uno de ellos (Kantan Software) y medio a alto en otro (Kantar), todos sin comprobar en registro [R]. El informe del agente es el que decide, no esta nota.

**Cómo se construye con un nombre que puede cambiar.** El sitio lee el nombre, el sufijo, el descriptor y las capas del archivo `docs/presentacion/identidad/assets/build/marca.config.json`, y los colores y tipografías de `tokens.json`, que ya declara el nombre como provisional. Ningún texto, imagen de metadatos ni dirección de correo contiene el nombre escrito a mano: se rellenan en la compilación. Cambiar de nombre significa cambiar un archivo y recompilar. El dominio y el correo de contacto son variables de entorno, no texto. Las direcciones del sitio no contienen la marca.

**Puertas de publicación relativas a marca y dominio.**

1. El informe de anterioridades está recibido y el propietario ha decidido por escrito, con el riesgo a la vista, seguir con el nombre o cambiarlo (A2).
2. El dominio está decidido y su titular es la sociedad, o se ha previsto la cesión (A3).
3. La sociedad existe y los datos del aviso legal están completos.

Si el propietario decide publicar sin cumplir alguna, debe quedar escrito como decisión asumida con su riesgo, y esta nota recomienda no hacerlo con la primera.

**Qué se decide con el agente de propiedad industrial.** El informe de anterioridades de los signos y territorios del encargo ya redactado; el riesgo de cada coincidencia; si se protege solo el nombre principal o también las submarcas; qué hacer con kanten.com y kantenops.com; quién es titular de la marca y cuándo se cede; si el sitio puede usar el nombre antes de presentar solicitud; y el texto de los avisos de marca en el pie. Mientras tanto, no se encarga logotipo definitivo, papelería ni material de marca, y el sitio usa la identidad provisional.

## 7. Descubrimiento: lo que ya existe

Según `CLAUDE.md`, antes de construir se registra lo que existe, su licencia leída del archivo LICENSE y una decisión de adoptar, adaptar o construir. Las licencias se leyeron en raw.githubusercontent.com el 24 de noviembre de 2026 [V]. La API de GitHub devolvió 403, por lo que faltan fechas de actividad. La documentación de next-intl no fue accesible desde este entorno. Política: solo licencias permisivas en lo que se publica; AGPL, GPL y BSL se estudian y no se incorporan.

| Capacidad | Pieza | Licencia | Decisión |
|---|---|---|---|
| Marco web y generación estática | Next.js | MIT [V] | **Adoptar** con exportación estática, que la documentación oficial describe y que no admite redirecciones, cabeceras ni la optimización de imágenes por defecto [V]. Coincide con el stack del producto |
| Alternativas de marco | Astro, Eleventy, Hugo | MIT [V], MIT [V], Apache-2.0 [V] | **Estudiar** como plan B si la medición del prototipo no cumple el presupuesto de peso |
| Estilos | Tailwind CSS | MIT [V] | **Adoptar** |
| Componentes de interfaz | shadcn/ui, con Radix | MIT [V], MIT [V] | **Adoptar** solo los componentes usados (botón, campos, acordeón) |
| Iconos | Lucide | ISC [V] | **Adoptar** |
| Componentes de 21st.dev | Catálogo de terceros | Licencia por autor, sin campo único | **No incorporar** salvo licencia declarada y registrada |
| Tipografías | Space Grotesk e Inter | SIL OFL 1.1 [V, según `tokens.json`] | **Adoptar**, alojadas en el propio sitio con Fontsource (MIT [V]), sin cargar nada de servidores de fuentes de terceros |
| Idiomas | next-intl | MIT [V] | **Adoptar**. Su compatibilidad con la exportación estática queda por comprobar en el prototipo [NV] |
| Correo | React Email, SDK de Resend | MIT [V], MIT [V] | **Adoptar** detrás de una interfaz. El servicio de Resend, su región y su contrato de encargo quedan por verificar [NV] |
| Protección contra abusos | ALTCHA, prueba de trabajo autoalojada | MIT [V] | **Adoptar**. No llama a servicios de terceros. Se completa con un campo trampa, tiempo mínimo y límite de envíos, que se **construye** por ser trivial |
| Analítica sin cookies | Umami | MIT [V] | **Aplazar**. Exige servidor y base de datos propios. No se instala al arrancar |
| | Plausible, Matomo | AGPL-3.0 [V], GPL-3.0 [V] | **Solo estudio** |
| | GoatCounter | EUPL 1.2 modificada [V], con copyleft | **Solo estudio**; como herramienta externa exigiría aval legal |
| Gestor de consentimiento | CookieConsent de Orest Bida, Klaro | MIT [V], BSD-3-Clause [V] | **Adoptar solo si hiciera falta**. Un banner propio se descarta por las exigencias de la AEPD |
| Alojamiento y red de distribución | Proveedores de alojamiento estático con residencia en la UE | Servicios, no se leyó licencia | **Pendiente de aprobación** (A4). Criterios en la sección 8.5. Ningún proveedor se ha contactado ni contratado |
| Constructores de sitios como servicio | Servicios de terceros | No evaluados a fondo | **Descartar** para este sitio: dejan fuera de control los recursos que se cargan [NV] |
| Pruebas | Playwright, Lighthouse CI, html-validate | Apache-2.0 [V], Apache-2.0 [V], MIT [V] | **Adoptar** |
| | axe-core | MPL-2.0 [V] | **Adoptar solo como herramienta de pruebas**, sin incluirlo en lo publicado. Es copyleft por archivo: queda para aval |
| | Pa11y | LGPL-3.0 [V] | **Solo estudio** |
| | Nu Html Checker | Licencia tipo MIT [V] | **Adoptar** como validador |
| Imagen para compartir en redes | Generadores como satori | MPL-2.0 [V] | **Descartar**. Una imagen estática hecha a mano basta |
| Diagramas | Los diagramas SVG del repositorio | Propios | **Adoptar y reutilizar**, más el mapa de esta nota |

Tres notas críticas. Primera, el sitio no necesita un marco con servidor, y Next.js exportado a estático es suficiente pero no es el más ligero: si la medición muestra más peso del presupuesto, se pasa a Astro sin cambiar el contenido, porque los textos viven en archivos de contenido. Segunda, la analítica con licencia AGPL no se incorpora aunque los informes la recomienden: se estudia. Tercera, ningún proveedor de correo o alojamiento está verificado en cuanto a región y contrato de encargo, y es el punto que más depende de datos que hoy no se tienen.

## 8. Opciones técnicas y recomendación

### 8.1 Opciones comparadas

| Opción | A favor | En contra | Veredicto |
|---|---|---|---|
| Next.js con exportación estática | Mismo stack que el producto, mismo equipo de herramientas, next-intl para idiomas | Más JavaScript que un generador mínimo [NV]. Sin cabeceras ni redirecciones propias: las pone el alojamiento [V] | **Recomendada** |
| Astro | Menos JavaScript por defecto [R] | Otra herramienta que mantener | Plan B |
| Eleventy o Hugo | Muy ligeros | Otro lenguaje de plantillas, sin los componentes del producto | Plan C |
| Constructor de sitios de terceros | Rápido de empezar | Recursos y datos fuera de control, dependencia [NV] | Descartada |

### 8.2 Requisitos de la solución

* **Estático y rápido.** Páginas generadas en la compilación, sin servidor en la ruta de lectura. El peso y el rendimiento objetivo están [por definir]. Propuesta de partida [NV]: sin imágenes pesadas, menos de 200 KB de transferencia por página sin contar las tipografías, tipografías en WOFF2 con subconjunto de caracteres, resultados «buenos» en los tres indicadores de experiencia de carga que publica Google (carga del elemento principal, respuesta a la interacción y estabilidad visual) y puntuación de Lighthouse de al menos 90 en móvil.
* **Accesible.** Objetivo propuesto: WCAG 2.2 nivel AA [NV, por definir]. Los contrastes mínimos de `tokens.json` ya fijan 4,5 para texto normal, 3,0 para texto grande y 3,0 para elementos no textuales [V]. Navegación completa con teclado, foco visible, textos alternativos, etiquetas de formulario, errores anunciados y página legible a 320 píxeles de ancho sin desplazamiento horizontal [NV].
* **Español primero y preparado para otros idiomas.** Textos en archivos de contenido por idioma y dirección con prefijo `/es/`. No se publica ningún otro idioma hasta revisar la traducción, porque la traducción de textos legales y de límites exige revisión jurídica por país. Las etiquetas `hreflang` se añaden con el segundo idioma.
* **Sin datos a terceros al cargar.** Cero peticiones a dominios ajenos al propio: tipografías, iconos, vídeos, mapas y botones sociales se alojan en el sitio o no se usan. Se verifica con una prueba automática que registra cada petición.
* **SEO básico y datos estructurados.** Título y descripción únicos por página, dirección canónica, mapa del sitio y archivo de robots, y etiquetas para compartir. Datos estructurados mínimos: organización, sitio y migas de pan. Organización solo cuando exista la sociedad, porque describe una entidad real. **No** se marca el servicio como aplicación de software mientras no exista el producto, porque lo describiría como existente. El prototipo privado lleva `noindex`, y quitarlo es una puerta (P10).

### 8.3 Cabeceras y seguridad

Como la exportación estática de Next.js no gestiona cabeceras [V], las pone el alojamiento: política estricta de contenido que solo permita recursos propios, HTTPS obligatorio, bloqueo de incrustación, política de referencias restrictiva y sin permisos de dispositivo. La lista concreta se fija con la persona técnica en la etapa 1.

### 8.4 Formulario de contacto

* **Datos mínimos:** nombre, correo profesional, empresa, número de centros en rangos y un mensaje opcional. Una pregunta opcional sobre cómo conoció el sitio. No se pide teléfono, ni DNI, ni datos de trabajadores, y el formulario avisa de que no se escriban.
* **Qué ocurre con los datos.** El mensaje llega a un buzón del propietario. No se guarda en una base de datos propia. Solo se anota un registro técnico mínimo sin la dirección IP completa, si el abogado lo acepta. Plazo de borrado [por definir].
* **Protección contra abusos:** campo trampa, tiempo mínimo de rellenado, prueba de trabajo ALTCHA, límite de envíos por periodo, validación y límites de tamaño en el servidor y comprobación del origen.
* **Sin respuesta automática al correo escrito.** Cualquiera puede teclear la dirección de un tercero y convertir el formulario en un emisor de correo no solicitado, lo que además toca el artículo 21 [V]. Al enviar, la pantalla confirma recepción y las respuestas las escribe una persona.
* **Dónde se ejecuta.** Un formulario necesita un trozo de servidor. Opciones: una función en el proyecto de Supabase del producto, coherente con el stack, o una función del propio alojamiento. Ninguna se crea ahora. Se decide en E2 junto con el alojamiento, porque ambas introducen un encargado de tratamiento. **Mientras no exista, el prototipo muestra el formulario sin enviar nada** y no se recoge ningún dato real.
* **Solución provisional opcional.** Un correo visible con enlace de contacto elimina el servidor y el riesgo de spam a cambio de menos solicitudes. Es una opción razonable para el primer mes y una decisión del propietario (D4).

### 8.5 Criterios para el alojamiento

1. Alojamiento de archivos estáticos con servidores para visitantes de la UE o garantías contractuales equivalentes, a confirmar por el abogado.
2. Cabeceras personalizables y HTTPS automático.
3. Vista previa privada protegida con contraseña para la etapa 1.
4. Registros con retención corta y sin la IP completa [NV].
5. Coste fijo conocido, aprobado por el propietario antes de contratar (A4). Esta nota no cita precios.
6. Salida fácil: un sitio estático es portable, y la cuenta se abre a nombre de la sociedad o se prevé su cesión.

## 9. Puertas de calidad antes de publicar

Cada puerta es una comprobación con resultado sí o no. Una sola puerta incumplida bloquea la publicación.

| Puerta | Comprobación medible |
|---|---|
| P1 Marca y dominio | Informe de anterioridades recibido y decisión escrita del propietario sobre el nombre (A2) y el dominio (A3), o decisión asumida con su riesgo anotado |
| P2 Sociedad | Los datos del artículo 10 de la ley (denominación, domicilio, correo, Registro Mercantil, NIF) completos en el aviso legal [V] |
| P3 Revisión legal | Aviso, privacidad, cookies y condiciones del piloto revisados por un abogado, con informe escrito y cambios aplicados (A5) |
| P4 Contenido | Cero coincidencias de la lista de términos vigilados. Cada afirmación factual en el registro con fuente y marca. Frase de alcance aprobada o descartada. Revisión del propietario página por página |
| P5 Accesibilidad | Cero fallos críticos o graves de axe en todas las páginas, recorrido completo con teclado, contraste según `tokens.json` y revisión manual con un lector de pantalla. El nivel exacto de WCAG queda por definir |
| P6 Rendimiento | Resultados de Lighthouse en móvil y escritorio por encima de los umbrales fijados, con tres ejecuciones, y peso por página dentro del presupuesto [por definir] |
| P7 Privacidad técnica | Cero peticiones a dominios de terceros, cero cookies salvo las estrictamente necesarias y declaradas, cabeceras de seguridad presentes |
| P8 Formulario | Envío real recibido en el buzón, bloqueo de abuso comprobado con envíos automáticos, borrado programado verificado y ausencia de respuesta automática |
| P9 Alojamiento | Criterios de la sección 8.5 cumplidos y coste aprobado por escrito antes de contratar (A4) |
| P10 Aprobación y operación | Aprobación final del propietario por escrito, persona designada para responder solicitudes en el plazo fijado, plan de retirada del sitio probado y `noindex` retirado solo en este momento |

## 10. Pruebas

**Rápidas, en cada cambio.** Deben ejecutarse en minutos [por definir]: validación del HTML, comprobación de tipos y de estilo, compilación completa, búsqueda de enlaces rotos, búsqueda de los términos vigilados (por ejemplo «inmutable», «certificado», «cumple», «garantizado», «marca registrada», «primero», «único», «a prueba de», «sin fraude», los símbolos ® y ™ y el símbolo del euro), comprobación de que ninguna página pide recursos a dominios ajenos, comprobación del peso de cada página contra el presupuesto, axe sobre las páginas clave y pruebas del formulario con un servidor simulado.

**Completas, antes de publicar.** Lighthouse en móvil y escritorio con tres ejecuciones, axe en todas las páginas y revisión manual con teclado y lector de pantalla, comprobación de contraste, lectura a 320 píxeles de ancho y con ampliación de texto, formulario de extremo a extremo contra el buzón real, envío automático de un lote de solicitudes para comprobar el bloqueo [por definir el tamaño], revisión de cabeceras en el alojamiento, comprobación de `robots`, mapa del sitio y etiquetas para compartir, verificación de que el prototipo está `noindex` y de que la versión publicada no lo está, revisión de cada afirmación del registro y la prueba de comprensión con cinco lectores del perfil.

## 11. Etapas, entregables y reparto

![Etapas del sitio web y aprobaciones del propietario](diagramas_sitio/puertas_publicacion.svg)

| Etapa | Entregables | Puerta de entrada |
|---|---|---|
| E0 Contenido y estructura | Plan aprobado, textos de cada página, registro de afirmaciones, lista de términos vigilados y borrador de textos legales | A1 |
| E1 Prototipo privado | Sitio con el nombre provisional, acceso protegido y `noindex`, formulario sin envío real y pruebas funcionando | E0 completa |
| E2 Revisión legal y de marca | Informe de anterioridades, decisión de nombre y dominio, textos legales revisados, alojamiento y coste aprobados, datos de la sociedad | E1 completa |
| E3 Publicación | Puertas P1 a P10 cumplidas, aprobación final, despliegue y plan de operación | E2 completa |

Las etapas E0 y E1 no cuestan nada más que trabajo y no dependen del nombre, el dominio ni la sociedad. E2 depende de terceros y puede alargarse. No se fijan fechas ni plazos [por definir].

| Quién | Qué hace |
|---|---|
| Propietario | Responde a D1, aprueba (A1 a A5), revisa cada página, habla con las personas del campo y es titular de las decisiones sobre nombre, dominio y alcance |
| Agentes | Redactan textos y registro de afirmaciones, construyen el prototipo, ejecutan las pruebas y mantienen las notas de descubrimiento. No publican, ni compran, ni contratan |
| Abogado | Revisa las páginas legales y las afirmaciones, y responde a la lista de la sección 5.5 |
| Agente de propiedad industrial | Informe de anterioridades, estrategia de marca y recomendación sobre dominios |
| Persona técnica | Revisa alojamiento, cabeceras, formulario y el despliegue. Hoy no existe y el plan de verificación ya la señala como carencia |
| Diseñador | Intervención puntual para revisar legibilidad y accesibilidad del prototipo. No rediseña la identidad: la identidad definitiva espera a la resolución del nombre |

## 12. Riesgos y decisiones abiertas

### 12.1 Riesgos

| Riesgo | Por qué importa | Mitigación |
|---|---|---|
| Nombre en riesgo de colisión | Publicar sobre un nombre que se cambie obliga a retirar el sitio y puede alertar a titulares parecidos [NV] | Nada se publica antes de P1. El sitio se compila desde un archivo de configuración |
| Sociedad sin constituir | El aviso legal no se puede completar y la titularidad de marca y dominio queda en personas físicas | P2. Cesión prevista si hay registro previo |
| Prometer lo que no existe | Defrauda al lector y compromete al propietario | Reglas de contenido, banda de estado, registro de afirmaciones y términos vigilados |
| Afirmar cumplimiento legal | El cliente podría confiar en una garantía que no existe | Regla 4 y revisión del abogado |
| Datos personales del formulario | Un buzón con datos de contacto es un tratamiento con obligaciones | Datos mínimos, sin respuesta automática, borrado programado, política revisada |
| Dependencias de terceros | Cada recurso externo envía la IP del visitante a un tercero [NV] | Cero peticiones externas como puerta P7 |
| Spam y abuso | Un formulario abierto atrae correo basura | Protección en capas (sección 8.4) |
| Sitio desactualizado | Una web con afirmaciones viejas es peor que no tenerla | Fecha de revisión en el pie, revisión con cada cambio del producto y plan de retirada |
| Demanda sin validar | Si V1 a V5 no se confirman, el sitio no tiene a quién hablarle | No invertir más allá de E1 hasta tener las conversaciones de verificación |
| Divergencia con el resto de documentos | El sitio, la presentación y la descripción pueden contradecirse | Una sola fuente de textos: la descripción ampliada, con registro de afirmaciones |

### 12.2 Aprobaciones numeradas, una por una

| N.º | Aprobación | Cuándo | Qué se aprueba exactamente |
|---|---|---|---|
| A1 | Aprobar este plan | Antes de empezar E0 y E1 | El alcance reducido, el orden de etapas, las reglas de contenido y las diez puertas. Autoriza el prototipo privado y nada más |
| A2 | Aprobar el nombre para publicar | Tras el informe de anterioridades | Que el nombre se publica, con el riesgo que el informe describa. Si no, se cambia el archivo de configuración |
| A3 | Decidir el dominio | Con el agente de marca y tras responder D1 | Qué dominio se usa y a nombre de quién |
| A4 | Aprobar el alojamiento y su coste | Antes de contratar nada | Proveedor, región, contrato de encargo y coste |
| A5 | Aprobar las páginas legales | Tras la revisión del abogado | Aviso, privacidad, cookies y condiciones del piloto en su versión final |

### 12.3 Otras decisiones abiertas

* **D1.** ¿Registró el propietario kantenops.com el 15 de noviembre de 2026? Es la pregunta más urgente de la sección 6.
* **D2.** Frase de alcance: aprobar, reformular en futuro o descartar.
* **D3.** Nota sobre L6 en el sitio: mostrarla como se propone, mostrar la línea completa u omitirla.
* **D4.** Formulario: correo visible solo durante el primer periodo, o formulario con función en servidor.
* **D5.** Sin analítica de visitantes al arrancar: confirmar. Recomendación: sí.
* **D6.** Solo español al arranque: confirmar. Recomendación: sí.
* **D7.** Precios públicos: no al arrancar, salvo decisión del propietario.
* **D8.** Imágenes de ejemplo creadas con IA: ninguna al arrancar salvo decisión expresa.
* **D9.** Qué se muestra del estado: confirmar que la banda de estado dice sin rodeos que no hay producto ni clientes.
* **D10.** Publicar solo tras constituir la sociedad. Recomendación: sí.

## 13. Anexo: borradores de texto para revisión

**BORRADOR PARA REVISIÓN DEL PROPIETARIO. No sustituye la revisión legal.** Todo el texto es propuesta [NV]. Los nombres se rellenan desde `marca.config.json` y aquí aparecen con el nombre provisional.

### 13.1 Inicio

**Banda de estado.** Kanten Ops está en fase de diseño. Todavía no hay producto en funcionamiento ni clientes. Buscamos las primeras empresas con las que probarlo.

**Título.** Evidencia verificable de presencia y de trabajo de campo.

**Subtítulo.** Kanten Ops será un servicio para empresas que trabajan fuera de la oficina y necesitan demostrar que alguien estuvo en un sitio y cumplió una tarea.

**El problema.** El trabajo de campo sucede lejos de un ordenador fijo. Un parte en papel se pierde. Un fichaje basado solo en la posición del móvil falla en interiores y se puede simular. Quien presta el servicio, su cliente y quien revisa necesitan algo más fiable que un papel firmado a posteriori.

**Cómo será.**

1. La persona toca una placa en la pared, escanea un código o pasa una tarjeta por un terminal.
2. El dispositivo guarda el evento. Si no hay cobertura, lo conserva cifrado y lo envía al volver la red.
3. El servidor valida el evento y lo añade a un registro donde solo se puede añadir, de modo que cualquier alteración posterior se puede detectar.
4. La empresa ve cada evento con un nivel de garantía y los motivos de ese nivel.

**Qué verá la empresa.** Cada registro dice cuánto respaldo tiene y por qué. Un nivel alto no declara la verdad de un hecho: dice con qué factores se obtuvo.

**Lo que Kanten no es.** No es un sistema de nómina ni de contabilidad. No es una central de alarmas. No hace seguimiento continuo de la posición ni usa biometría por defecto. No sustituye a su asesor. [Propuesta pendiente de aprobación] Kanten registrará la evidencia de que alguien estuvo en un lugar y realizó una tarea, y hará más difícil falsearla. No verifica la calidad del trabajo, no certifica el cumplimiento de ninguna norma y no sustituye la responsabilidad de la empresa que presta el servicio.

**Límites.** Ningún sistema impide que un compañero fiche por otro o que alguien preste su móvil. Kanten lo dificulta y lo señala para revisión, pero no lo elimina. En iPhone el nivel será inferior al de un Android con Chrome mientras no exista una aplicación instalable. Su aceptación como prueba ante un tribunal o la Inspección no depende de Kanten.

**Acción.** Ver el programa de pilotos.

**Pie.** Documento en construcción. Última revisión: [fecha]. Aviso legal, privacidad y cookies.

### 13.2 Programa de pilotos

**Título.** Programa de pilotos.

**Qué es.** Una prueba real, con pocas empresas, antes de ofrecer el servicio de forma general. Aprenderemos juntos qué funciona en su día a día y qué no.

**A quién buscamos.** Empresas de servicios de campo, empezando por limpieza con varios centros. Orientativamente, entre diez y cuarenta centros [por definir].

**Qué probaremos.** El registro de presencia y jornada con placas NFC leídas por móviles Android. Para quien use iPhone se prevén otras vías, con un nivel de garantía inferior que le explicaremos.

**Qué le pedimos.** Una persona responsable en su empresa, tiempo para las conversaciones y para revisar los resultados, información previa a sus trabajadores y a su representación, y una alternativa real y sin coste al móvil personal para quien no quiera usarlo. El cumplimiento laboral y de protección de datos es responsabilidad de su empresa.

**Qué no prometemos.** Que el producto esté terminado: está en diseño. Que el registro sea aceptado como prueba por un tribunal o la Inspección. Que nadie pueda ficharse de forma fraudulenta. Ni hardware, precios o garantías definitivas.

**Cómo es el proceso.** Contacto, conversación para ver si encaja, acuerdo de piloto por escrito, instalación y medición. Las condiciones económicas y la duración se acuerdan por escrito con cada empresa. Esta página no publica precios.

**Formulario.** Nombre. Correo profesional. Empresa. Número de centros (rangos). Mensaje (opcional). ¿Cómo conoció esta página? (opcional). Casilla para confirmar que ha leído la política de privacidad [forma exacta, por definir con el abogado]. Aviso: no escriba datos personales de sus trabajadores.

**Información de privacidad, primera capa.** Usaremos sus datos solo para responder a su solicitud. Responsable: [denominación social]. Más información en la política de privacidad. Plazo de conservación: [por definir].

**Mensaje al enviar.** Hemos recibido su solicitud. Le responderá una persona, normalmente en [plazo por definir]. No enviaremos mensajes automáticos ni comunicaciones comerciales que no haya pedido.

## Anexo B. Fuentes leídas y límites de verificación

| Fuente | Resultado |
|---|---|
| Ley 34/2002 en boe.es, artículos 2, 10, 20, 21 y 22 | Leída, texto consolidado con actualización del 23/01/2025 [V] |
| Guía de cookies de la AEPD, mayo de 2024, en aepd.es | Leída en el PDF [V] |
| LICENSE de Next.js, Astro, Eleventy, Hugo, Tailwind CSS, shadcn/ui, next-intl, React Email, SDK de Resend, CookieConsent, Klaro, Umami, Plausible, Matomo, GoatCounter, ALTCHA, axe-core, Pa11y, Lighthouse CI, Playwright, Nu Html Checker, html-validate, Fontsource, Radix, Lucide, satori y Jekyll | Leídos en raw.githubusercontent.com [V] |
| Exportación estática de Next.js en nextjs.org | Leída [V] |
| RDAP de Verisign para kanten.com, kantenops.com y kanten-ops.com | Consultado el 24 de noviembre de 2026 [V] |
| next-intl.dev | No accesible desde este entorno; compatibilidad con exportación estática sin verificar [NV] |
| RGPD, LOPDGDD, textos de accesibilidad aplicables y condiciones de proveedores de alojamiento y correo | No leídos [NV] |
| API de GitHub | 403: faltan fechas de actividad de los repositorios |
| Registros oficiales de marcas | No consultados. El informe profesional es el que decide |

Los umbrales de rendimiento, los plazos y las metas numéricas son propuestas sin calibrar. Las normas y los textos legales deben revisarlos un abogado.
