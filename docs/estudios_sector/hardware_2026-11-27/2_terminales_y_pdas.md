# Terminales, PDAs, tabletas de firma y teléfonos: área 2 del estudio de hardware

Fecha: 27-11-2026. Revisión de verificación en fuente primaria: 28-11-2026 (ver la sección «Verificado el 28-11-2026»). Repite y completa el borrador de 26-11-2026 (`docs/estudios_sector/hardware_2026-11-26/2_terminales_y_pdas.md`) conforme a D-024. Sin tope de precio, por capacidad.

Marcas usadas:

- **V**: leído en la fuente primaria. Las marcas V de esta revisión llevan la fecha de lectura (28-11-2026) y la URL en la sección de verificación. Cuando Firecrawl devolvió una copia en caché de fecha anterior a hoy, la página se releyó en vivo antes de asignar V.
- **R**: fuente secundaria, extracto de buscador o dato del borrador de 26-11 que no se pudo releer en la fuente primaria.
- **NV**: sin verificar.

Nota de método. Firecrawl devuelve para cada página una extracción que responde a una pregunta concreta. Las marcas V de este informe se asignan a los datos que esa extracción cita de la página. Cuando el dato verificado es una ausencia, es decir, la ficha no declara algo, la marca V recae sobre esa ausencia y así se indica.

## Resumen

La revisión del 28-11-2026 leyó en fuente primaria las fichas oficiales de Zebra TC22 y TC27, Sunmi V3 MIX, Samsung Galaxy XCover7 (ficha business del modelo SM-G556B), Oukitel WP68 Air 5G, Ulefone Armor 22 Pro y Armor 26 Ultra, la documentación de Wacom para su SDK, la documentación de Android sobre modo kiosco, la de Apple sobre lectura de etiquetas en segundo plano, y la de MDN sobre NDEFReader. También leyó la tabla de caniuse para Web NFC. Firecrawl se quedó sin créditos en la última tanda, de modo que la documentación completa de Android sobre despacho NFC, la de Chrome sobre Web NFC y la página de versiones de Android de Zebra quedan sin leer. El 29-11-2026 se repuso el cupo y se releyó la ficha de Samsung; la página de Zebra fue denegada y sigue sin leer (ver la actualización al final).

Lo que más pesa para la arquitectura sigue siendo la lectura de la placa. La documentación de Apple confirma que el iPhone lee en segundo plano un registro URI, muestra una notificación y, si ninguna app gestiona el enlace, abre la URL en Safari (V). Confirma también que la lectura en segundo plano solo ocurre con el iPhone en uso, y que no funciona si el aparato nunca se ha desbloqueado, si hay una sesión de Core NFC en curso, si Apple Pay o la cámara están en uso, o en modo avión (V). La página no nombra el iPhone XS, de modo que ese dato sigue en R. La hipótesis del camino sin aplicación en iPhone queda abierta hasta probarla con una placa real. La prueba con NTAG 424 DNA sigue pendiente (NV).

La discrepancia de versiones de Web NFC queda resuelta en lo esencial. MDN, leído hoy, indica que NDEFReader está disponible en Chrome para Android desde la versión 89, que el método makeReadOnly llegó con la versión 100, y que Safari y Firefox no lo soportan (V). El 100 de web-features corresponde, por tanto, a makeReadOnly y no al lector, y el 151 de caniuse del borrador no aparece en MDN. La tabla de caniuse leída hoy muestra 158 para Chrome Android, cifra que no encaja con MDN y que no se puede explicar desde aquí (NV). Web NFC no es requisito del camino principal, y sus condiciones de uso son contexto seguro y permiso del usuario (V).

En Android, la documentación oficial indica que el modo lock task existe desde Android 5.0, que el gestor de políticas debe incluir en lista permitida cada aplicación con `setLockTaskPackages()` y que el aparato debe estar totalmente administrado (V). Esto contradice el requisito de Android 10 que el borrador atribuía a HCL, que puede ser un requisito de ese EMM y no de Android. La exigencia de una cuenta de Google Play gestionada no aparece en esa página (NV).

Entre los candidatos, Zebra TC22 y TC27 queda confirmada en NFC (ISO 14443 A y B, Mifare, FeliCa, ISO 15693, tipos NFC Forum 2 a 5 y emulación de tarjeta), en IP68 e IP65 y en la caída de 1,5 m con funda según MIL-STD-810H (V). Su versión de Android y sus años de soporte no figuran en la ficha (NV). Samsung XCover7 tiene en su ficha oficial soporte de actualizaciones de seguridad «up to seven years», lo que contradice los cinco años que el borrador atribuía a Telekom (R). La ficha no declara cuántas actualizaciones de versión de sistema recibe, de modo que el borrador se corrige: el siete corresponde a seguridad y no a sistema operativo. Sunmi V3 MIX queda confirmado con SUNMI OS 4.0 sobre Android 13 y con NFC tipo A y B, Mifare, FeliCa, ISO 14443 e ISO 15693 (V). Ulefone Armor 22 Pro declara Android 16 en su ficha oficial (V), y Armor 26 Ultra declara NFC y Google Pay sin versión de Android (V de ausencia). Oukitel contradice el borrador: su ficha oficial del WP68 Air 5G declara NFC, Android 16.0 e IP68 con IP69K (V). Wacom tiene un SDK para Android con licencia de evaluación (V), y su resumen oficial nombra los modelos STU-430 y STU-540. La página del SDK para Android no nombra ninguna tableta STU, así que la compatibilidad de la tableta con ese SDK queda sin confirmar (NV).

## 1. Tabla de candidatos

| Modelo | Fabricante | Tipo | NFC | Android y soporte | GMS y gestión | IP / IK | Precio de listado | Disponibilidad UE | Fuente principal | Marca |
|---|---|---|---|---|---|---|---|---|---|---|
| TC22 / TC27 | Zebra | Móvil rugerizado, 6" según borrador (R); TC27 con pantalla mayor | ISO 14443 A y B, Mifare, FeliCa, ISO 15693, NFC Forum tipos 2, 3, 4 y 5, emulación de tarjeta (HCE), pagos sin contacto con Apple ECP y Google Smart Tap | Versión de Android de fábrica y años de actualizaciones de seguridad no figuran en la ficha (V de ausencia). La ficha remite a zebra.com/android-versions, no leída: el 29-11-2026 el intento fue denegado por el control de permisos de la herramienta y no se repitió (NV). La cifra de Android 16 de la hoja china sigue sin verificar | Zebra declara que el administrador controla qué servicios GMS corren, y el icono de compatibilidad muestra Android Enterprise Recommended (V) | IP68 y IP65 con batería según IEC; caída de 1,5 m sobre hormigón con funda según MIL-STD-810H (V) | No leído; Zebra cotiza por distribuidor | Hojas de especificaciones publicadas para UK, DE, FR, IT y ES según borrador (R) | zebra.com, ficha oficial TC22/TC27, leída 28-11-2026 con proxy reforzado | V (NFC, IP, gestión); NV (Android y años) |
| Galaxy XCover7 Enterprise Edition | Samsung | Móvil rugerizado, 6,6" según borrador (R) | NFC: «Yes» en la ficha oficial (V) | Seguridad: «up to seven years of security maintenance releases», 7 años desde el primer lanzamiento global según la política de 2024 (V). Número de actualizaciones de versión de SO no declarado (V de ausencia). Android de fábrica no figura en la ficha releída el 29-11-2026, que solo dice «Android» (V de ausencia). Los manuales de usuario de la misma página se titulan «Android 17» (publicado el 09-11-2026) y «Android 16» (23-04-2026). Eso es un indicio y no una declaración de la versión de fábrica (NV; el borrador dice 14 según Conrad, R). Contradice los 5 años de Telekom (R) | Knox Suite Enterprise de un año incluido; la ficha dice que se puede extender uno o más años, sin precio (V) | IP68, MIL-STD-810H según borrador (R, no releído) | 217 EUR en gomibo.lu según borrador (R) | Sí, en Alemania y Luxemburgo (R) | samsung.com, ficha business SM-G556B, leída 28-11-2026; metadatos con fecha 2025-05-07 | V (NFC, seguridad, Knox); R (IP, precio); NV (Android de fábrica) |
| Galaxy Tab Active5 | Samsung | Tableta rugerizada | No leído | No leído | Knox citado en prensa, no verificado | IP68, MIL-STD-810H (borrador) | No leído | No leído | Borrador de 26-11, fuente secundaria. Las noticias sobre Tab Active5 Pro son de otro modelo y no se usan | R |
| CT30 XP | Honeywell | Móvil rugerizado | No leído | Garantía de Android 11 a 13, con compromiso para 14 y 15 si Qualcomm lo soporta (borrador) | No leído | IP67 | No leído | No leído | Ficha de Honeywell citada en el borrador, no releída | R |
| EDA52 | Honeywell | Móvil de bolsillo para campo | No leído | No leído | No leído | IP67 | No leído | No leído | Datasheet citada en el borrador, no releída | R |
| Memor 11 | Datalogic | PDA táctil | No leído | Android 13; variante EMEA con GMS y variante China sin GMS | GMS en EMEA y resto del mundo; Datalogic Mobility Suite para bloqueo | No leído | No leído | No leído | Catálogo de Datalogic citado en el borrador | R |
| Skorpio X5 | Datalogic | PDA industrial de mano | No leído | Android 10 con GMS, validada Android Enterprise Recommended; soporte actual no leído | GMS | No leído | No leído | No leído | Manual citado en el borrador | R |
| Memor 12-17, Memor 30-35 | Datalogic | PDAs Android | No leído | No leído | No leído | No leído | No leído | No leído | Solo localizadas | NV |
| V3 MIX | Sunmi | Tableta de 10,1" con impresora térmica de 58 u 80 mm, escáner 1D y 2D | Tipo A y B, Mifare, FeliCa, ISO/IEC 14443 e ISO 15693 (V) | SUNMI OS 4.0 sobre Android 13 (V). Años de soporte no declarados (V de ausencia) | Gestión remota con SUNMI DMP y Remote Assistance (V). La nota oficial dice que GMS solo existe en dispositivos Android no duales, sin nombrar el modelo (NV). Modo kiosco no mencionado (V de ausencia) | No declarado (V de ausencia); operación de 0 a 45 °C (V) | 532,40 EUR en shopnfc.com según borrador (R); sunmi.com no publica precio | Sí, por tienda NFC (R) | sunmi.com/en/v3-mix/, leída 28-11-2026 | V (NFC, Android, temperatura); R (precio); NV (GMS en el modelo) |
| Armor 27T Plus | Ulefone | Móvil rugerizado, Android 15, 6,78" | Sí | Android 15 | No leído | No leído | No leído | No leído | Gizmochina (https://www.gizmochina.com/?p=726681) | R |
| Armor X12 Pro | Ulefone | Móvil rugerizado económico, 5,45" | Sí, para pagos y transporte | No leído | No leído | IP68 | Unos 127 EUR en aio.lv | Sí, por tienda letona | aio.lv (https://aio.lv/en/product--ulefone-uf-ax12pbk--10661994.md) | R |
| Armor 26 Ultra | Ulefone | Móvil rugerizado 5G, 6,78", 120 Hz | NFC y Google Pay (V) | Versión de Android no figura en la ficha oficial (V de ausencia). El Android 13 de GSMArena y aio.lv sigue en R | No declara Google Mobile Services; declara Google Pay (V de ausencia) | IP68 según IEC 60529 e IP69K (V) | 559,99 USD en ulefone.com (V) | Sí, por tienda letona (R) | ulefone.com/products/armor-26-ultra, leída en vivo 28-11-2026 | V (NFC, IP, precio); R (Android 13) |
| Armor 22 Pro | Ulefone | Móvil rugerizado, 6,58" FHD+ 120 Hz | NFC con Google Pay y tarjetas de transporte (V) | Android 16 (V). Confirma el dato de GSMArena (R) | No declara Google Mobile Services (V de ausencia) | IP68 y IP69K (V) | 239,99 USD en ulefone.com (V) | No leído | ulefone.com/products/armor-22-pro, leída en vivo 28-11-2026 | V |
| Armor X32 | Ulefone | Móvil rugerizado económico | Sí | Android 14 (Notebookcheck, R) | No leído | No leído | No leído | No leído | Notebookcheck | R |
| WP68 Air 5G | Oukitel | Móvil rugerizado 5G, 6,88" HD+ | NFC (V) | Android 16.0 (V). Años de seguridad no declarados (V de ausencia) | No declara Google Mobile Services ni Google Play (V de ausencia) | IP68 e IP69K; MIL-STD-810H (V) | 419,99 USD en oukitel.com (V) | No leído; no hay precio en euros | oukitel.com/products/oukitel-wp68-air-rugged-phone, leída en vivo 28-11-2026 | V |
| WP27 4G y WP66 5G | Oukitel | Móviles rugerizados | NFC según extracto de buscador (R) | Android 13 (WP27) y Android 16 (WP66) según extractos de buscador (R) | No leído | No leído | No leído | No leído | Extractos de oukitel.com en buscador, no leídos | R |
| Wacom STU-430 | Wacom | Tableta de firma 4,2" | No aplica | No aplica | SDK para Android con licencia de evaluación (V). El resumen oficial de Wacom nombra el STU-430 entre los dispositivos soportados (V). La página del SDK para Android no lo nombra | No aplica | 186,99 EUR (Bélgica) a 261,67 EUR (Austria) según Bechtle y MediaMarkt (R) | Sí | developer-docs.wacom.com, leída 28-11-2026 (SDK y lista de modelos); precios en R | V (SDK, lista); NV (uso con Android); R (precios) |
| Wacom STU-540 | Wacom | Tableta de firma 5" | No aplica | No aplica | Mismo SDK. El resumen oficial de Wacom nombra el STU-540 (V). Compatibilidad con Android no confirmada (NV) | No aplica | 279,95 EUR (LDLC) a 334,99 EUR (Tradeinn, con IVA) según R | Sí | developer-docs.wacom.com, leída 28-11-2026; precios de LDLC y Tradeinn (R) | V (SDK, lista); NV (uso con Android); R (precios) |
| iPhone (con lectura en segundo plano) | Apple | Teléfono | Lectura en segundo plano de registros URI (V). La página no nombra el iPhone XS, dato del borrador (R) | iOS, sin dato de versión mínima para la lectura en segundo plano (NV) | Gestión por MDM de Apple, no evaluada | No aplica | No aplica | Sí | developer.apple.com, copia en caché de hoy, leída 28-11-2026 | V (funcionamiento); R (XS) |
| Tabletas Apple | Apple | Tableta | No se lee NFC (borrador) | No aplica | No evaluada | No aplica | No aplica | Sí | Borrador, sin fuente primaria | NV |

## 2. Mecanismos que condicionan los aparatos

Estas fichas no son aparatos, pero deciden qué aparato sirve.

### 2.1 Lectura de la placa NTAG 424 DNA en modo SUN

- **Qué es.** Un chip NXP que, en modo SUN (Secure Unique NFC), entrega en su mensaje NDEF una URL con un criptograma AES-128 que cambia en cada lectura. El servidor de OpskrOn verifica el criptograma. La hoja de datos de NXP no se leyó en esta revisión, así que la descripción sigue en R.
- **Cómo se usa.** Al tocar la placa, el teléfono lee la URL y la envía al servidor, que valida la lectura y registra el fichaje. Según fuentes secundarias, no hace falta aplicación en el teléfono (R).
- **Con qué se combina.** Cualquier lector NFC que abra URL en modo NDEF. En iPhone, la lectura en segundo plano abre la URL en Safari tras una notificación (V, Apple). En Android, la documentación de NFC describe que ACTION_NDEF_DISCOVERED tiene prioridad en el despacho de etiquetas (R, extracto de búsqueda; la página completa no se pudo leer por falta de créditos).
- **Para qué sirve.** Garantizar que la marca de presencia procede de una placa física y no de una copia del identificador. El servidor, no el aparato, verifica el criptograma (principio D-022).
- **Por qué sí.** Es coherente con el principio de que el aparato es una modalidad y no una dependencia, porque la verificación vive en el servidor (R, por el diseño del borrador).
- **Por qué no, o qué falta.** La ficha de Zebra declara lectura de etiquetas NFC Forum tipo 4 (V). Que el NTAG 424 DNA sea de ese tipo no está comprobado en la hoja de NXP (NV). La construcción exacta del CMAC, los contadores y los desplazamientos SDM quedan en NV. La afirmación de que el NTAG 424 DNA es ISO 14443 tipo A tampoco se comprobó en la hoja de datos (NV). No se ha probado ningún aparato con esta placa.

### 2.2 Web NFC en el navegador

- **Qué es.** La API NDEFReader, que permite a una página web leer etiquetas NFC sin aplicación.
- **Soporte por plataforma.** MDN indica que NDEFReader está disponible en Chrome para Android desde la versión 89, y que makeReadOnly requiere Chrome para Android 100. Safari y Firefox no lo soportan (V, developer.mozilla.org, última modificación del 3-4-2025, leída hoy). La tabla de caniuse, leída hoy, muestra Chrome de escritorio sin soporte (R, extracción de una tabla dinámica).
- **Discrepancia, resuelta en lo esencial.** Según MDN, el 100 corresponde a makeReadOnly y no al lector, de modo que el dato de web-features no es el de la disponibilidad del lector. El 151 del borrador no aparece en MDN (V). El extracto de búsqueda de la documentación de Chrome dice «Web NFC is available on Android in Chrome 89» (R, no leído completo). La cifra de 158 que caniuse muestra hoy para Chrome Android no encaja con MDN y no se puede explicar desde aquí (NV).
- **Condiciones de uso.** Requiere contexto seguro (HTTPS) y solicita permiso al usuario cuando se llama a scan() o write() (V, MDN).
- **Por qué no es requisito.** Si la URL de la placa se abre por el propio sistema, la página puede cargarse sin usar Web NFC. Web NFC solo serviría para leer la placa dentro de la página sin salir de ella.
- **Requisito de GMS.** El borrador afirma que Chrome para Android exige servicios de Google. No se confirmó en MDN ni en la documentación leída (NV).

### 2.3 Modo kiosco de Android Enterprise

- **Qué es.** Un modo en el que el aparato solo ejecuta una lista permitida de aplicaciones, mediante lock task mode (V, developer.android.com, leída en vivo el 28-11-2026).
- **Cómo se usa.** El gestor de políticas del dispositivo, DPC, debe incluir en lista permitida cada aplicación con `DevicePolicyManager.setLockTaskPackages()`, y solo las aplicaciones de esa lista se ejecutan en el modo (V). La tabla de la página asocia el modo a un dispositivo totalmente administrado para Android 5.0 o superior (V). La página no nombra el Device Owner que el borrador citaba de HCL (V de ausencia). El requisito de Android 10 del borrador se contradice con la versión mínima que publica Google, que es Android 5.0 (V). Si un EMM exige una versión más reciente, es requisito de su producto y no de Android (NV).
- **Con qué se combina.** Un EMM que actúe como DPC, por ejemplo Ivanti o HCL, o la consola del fabricante del terminal (R).
- **Para qué sirve.** Evitar que el trabajador cambie de aplicación o toque ajustes en un terminal de puesto fijo.
- **Por qué sí.** Es la forma estándar de bloquear un terminal de puesto en Android, documentada por Google (V).
- **Por qué no, o qué falta.** La página no menciona Google Play ni los servicios de Google (V de ausencia), así que la exigencia de una cuenta de Google Play gestionada del borrador queda en R. La gestión depende de un EMM de pago o con licencia (R).

### 2.4 Lectura de etiquetas en segundo plano en iPhone

- **Qué es.** La lectura automática de etiquetas con un registro URI que hace iOS sin abrir la aplicación. Apple confirma que el sistema inspecciona el mensaje NDEF en busca de ese registro (V, developer.apple.com, copia en caché de hoy).
- **Cómo se usa.** El sistema muestra una notificación cada vez que lee una etiqueta nueva. Al pulsarla, entrega los datos a la aplicación adecuada, y si ninguna app está asociada al enlace universal, abre el enlace en Safari (V). La notificación exige un toque (V).
- **Requisitos.** La página leída no nombra el iPhone XS, de modo que ese dato del borrador sigue en R. Apple dice que el dispositivo no debe haberse desbloqueado nunca, no que deba desbloquearse «desde el arranque» como decía el borrador (V). Si el iPhone está bloqueado, el sistema pide desbloquearlo antes de entregar los datos (V). La lectura en segundo plano solo ocurre cuando el iPhone está en uso (V). No funciona con una sesión de Core NFC en curso, con Apple Pay en uso, con la cámara activa o en modo avión (V).
- **Para qué sirve.** Un fichaje sin aplicación en iPhone, si la URL de la placa llega al servidor.
- **Por qué sí.** Cubre el iPhone sin aplicación nativa, que es el mayor parque de teléfonos personales de muchos clientes, según el borrador de requisitos (R).
- **Por qué no, o qué falta.** No se probó con NTAG 424 DNA ni con el mensaje SUN (NV). El mínimo de iOS para la lectura en segundo plano no se confirmó en esta revisión (NV).

## 3. Fichas de candidatos

### 3.1 Zebra TC22 y TC27

- **Qué es.** Móviles rugerizados Android de Zebra. El TC27 tiene pantalla mayor que el TC22 según borrador (R).
- **Cómo se usa.** Como terminal de mano en campo, con escáner y NFC, gestionado por el sistema de Zebra o por un EMM.
- **Con qué se combina.** Android Enterprise en modo kiosco, Zebra OneVision o un EMM de terceros, y placas NTAG 424 DNA (R, por el diseño del borrador).
- **Para qué sirve.** Un terminal de puesto o de campo con resistencia a caídas, sellado IP68 y control de servicios GMS.
- **Por qué sí.** La ficha oficial documenta NFC con tipos NFC Forum 2 a 5 y emulación de tarjeta (V), IP68 e IP65 con batería y caídas según MIL-STD-810H (V), y el control de servicios GMS por parte del administrador (V). Es la ficha con mejor base documental de los candidatos.
- **Por qué no, o qué falta.** La ficha no nombra la versión de Android de fábrica ni los años de actualizaciones de seguridad (V de ausencia). Remite a zebra.com/android-versions, que no se ha podido leer. En la lectura del 29-11-2026 la petición fue denegada por el control de permisos de la herramienta y no se repitió (NV). No hay precio en la ficha, y Zebra cotiza por distribuidor (R).

### 3.2 Samsung Galaxy XCover7 Enterprise Edition

- **Qué es.** Móvil rugerizado de Samsung, con la variante Enterprise que incluye Knox Suite y un soporte ampliado. La ficha leída es la ficha business del modelo SM-G556B, que la propia Samsung presenta como Enterprise Edition en sus textos de garantía y de soporte (V).
- **Cómo se usa.** Como teléfono de fichaje con placa, con Chrome para Android y lectura de NFC, o en puesto con Knox (R).
- **Con qué se combina.** Knox Suite y Knox Manage, para gestión y kiosco, y el EMM de la empresa cliente (R).
- **Para qué sirve.** Un móvil rugerizado para quien ficha en campo y no quiere usar su teléfono personal.
- **Por qué sí.** La ficha oficial declara NFC, Knox Suite de un año, garantía de tres años y actualizaciones de seguridad «up to seven years» (V).
- **Por qué no, o qué falta.** Telekom indica cinco años, pero la fuente primaria de Samsung indica hasta siete para actualizaciones de seguridad. La discrepancia queda resuelta a favor de Samsung (V frente a R). El borrador hablaba de siete años de SO y seguridad, y la ficha solo sostiene seguridad: no declara cuántas actualizaciones de versión de sistema recibe (V de ausencia). La versión de Android de fábrica no figura en la ficha, releída el 29-11-2026 (V de ausencia). Los títulos de los manuales de la misma página sugieren Android 17, pero no declaran la versión de fábrica (NV). El precio de 217 EUR procede de un revendedor y no se verificó (R).

### 3.3 Samsung Galaxy Tab Active5

- **Qué es.** Tableta rugerizada de Samsung.
- **Por qué no, en esta revisión.** No se leyó en la revisión del 28-11. El borrador no tiene datos de NFC ni de Android. Las noticias de Samsung sobre el Tab Active5 Pro, con Android 15, son de otro modelo y no se usan. Queda sin decisión. Como tableta de puesto, su pantalla puede servir a un supervisor, pero no se evaluó como terminal de fichaje (NV).

### 3.4 Sunmi V3 MIX

- **Qué es.** Tableta de 10,1 pulgadas con impresora térmica de 58 u 80 mm, escáner 1D y 2D, y NFC. Corre SUNMI OS 4.0 sobre Android 13 (V).
- **Cómo se usa.** Como terminal de recepción con impresión, quiosco de visitas o lista de evacuación impresa (R, por el diseño del borrador).
- **Con qué se combina.** SUNMI DMP para gestión remota (V). El modo kiosco no aparece en la ficha, así que se mantiene como opción de EMM (NV).
- **Para qué sirve.** Un puesto de recepción que imprime, que el borrador mencionaba como uso de H1.
- **Por qué sí.** Cubre la lectura de placas con NFC tipo A y B (V) y tiene impresora integrada (V).
- **Por qué no, o qué falta.** La ficha no declara IP ni años de soporte (V de ausencia). La temperatura de funcionamiento de 0 a 45 °C limita el uso en exterior (V). La nota de GMS de la ficha no nombra el modelo (NV). El precio procede de shopnfc.com y no se verificó (R). Un blog comparativo (R) menciona SUNMI OS 4.0 sobre Android 14 en otra variante de la línea; la ficha oficial de este modelo dice Android 13.

### 3.5 Honeywell CT30 XP y EDA52

- **Qué es.** CT30 XP es un móvil rugerizado IP67; EDA52 es un móvil de bolsillo para campo, también IP67 (R).
- **Por qué no, en esta revisión.** No se leyeron las fichas de Honeywell en la revisión del 28-11. Los datos vienen del borrador, con la garantía de Android del CT30 XP (11 a 13, con compromiso para 14 y 15 según Qualcomm). El NFC y el soporte de GMS no se comprobaron. Sin precio de listado. Queda como candidata de segundo nivel (R o NV según el dato).

### 3.6 Datalogic Memor 11 y Skorpio X5

- **Qué es.** Memor 11 es una PDA táctil con Android 13, y Skorpio X5 es una PDA industrial de mano con Android 10 y GMS (R).
- **Cómo se usa.** Como PDA de puesto con escáner, con Datalogic Mobility Suite para despliegue y bloqueo, o con Android Enterprise (R).
- **Por qué sí.** Es una opción PDA con gestión propia, y la variante EMEA del Memor 11 incluye GMS (R).
- **Por qué no.** La variante china del Memor 11 no tiene GMS, lo que la descarta si se requiere Chrome y servicios de Google. El Skorpio X5 usa Android 10, cuyo soporte actual no se verificó (NV). Ningún precio fue leído.

### 3.7 Ulefone Armor (27T Plus, X12 Pro, 26 Ultra, 22 Pro, X32)

- **Qué es.** Móviles rugerizados económicos de Ulefone. Las fichas oficiales del Armor 22 Pro y del Armor 26 Ultra declaran NFC (V).
- **Cómo se usa.** Como móvil de fichaje para trabajador con placa, en el nivel de hardware más barato (R, por el diseño del borrador).
- **Con qué se combina.** Chrome para Android y un EMM si se quiere gestionar (R).
- **Para qué sirve.** Un canal de bajo coste para trabajadores sin móvil compatible o para el nivel de hardware de entrada.
- **Por qué sí.** El Armor 22 Pro declara Android 16, NFC con Google Pay y tarjetas de transporte, IP68 e IP69K, y 239,99 USD en la web del fabricante (V). El Armor 26 Ultra declara NFC, IP68 e IP69K, y 559,99 USD (V).
- **Por qué no.** La contradicción del borrador entre Android 13 y Android 16 se resuelve así: el 22 Pro es Android 16 (V), y la ficha oficial del 26 Ultra no declara versión de Android (V de ausencia), de modo que el 13 de GSMArena y aio.lv sigue en R. Ninguna de las dos fichas declara Google Mobile Services ni Google Play, solo Google Pay (V de ausencia). El 27T Plus, el X12 Pro y el X32 no se leyeron (R). Las fichas son de la web del fabricante, pero no declaran años de actualizaciones de seguridad (V de ausencia).

### 3.8 Oukitel

- **Qué es.** Fabricante de móviles rugerizados, citado en CLAUDE.md como PDA para modo kiosco. Su ficha oficial del WP68 Air 5G declara NFC, Android 16.0, MIL-STD-810H, IP68 e IP69K, y se vende a 419,99 USD (V).
- **Cómo se usa.** Como móvil de fichaje con placa, si su precio y su soporte lo justifican (R, por el diseño del borrador).
- **Por qué sí.** Es el primer fabricante de la lista con NFC y Android 16 declarados en su propia web (V). Los modelos WP27 4G y WP66 5G aparecen con NFC en extractos de buscador (R, no leídos).
- **Por qué no, o qué falta.** La ficha no declara Google Mobile Services ni Google Play, ni años de actualizaciones de seguridad (V de ausencia). Los precios están en dólares y no hay precio en euros ni disponibilidad en la UE (NV). El borrador afirmaba que no había datos de NFC en Oukitel, y esa afirmación queda contradicha por la ficha oficial.

### 3.9 iPhone

- **Qué es.** Teléfono de Apple. Según la documentación de Apple leída hoy, lee en segundo plano etiquetas con un registro URI (V). El inicio de esa función en el iPhone XS no aparece en la página leída (R).
- **Cómo se usa.** Se toca la placa, aparece la notificación y, si ninguna app gestiona el enlace, se abre la URL en Safari (V). La aplicación es opcional (V).
- **Con qué se combina.** Placas NTAG 424 DNA, un servidor que verifique el criptograma y el MDM de Apple si la empresa lo usa (R, por el diseño del borrador).
- **Para qué sirve.** Fichar con placa en el teléfono personal de quien lo tenga, sin instalar nada.
- **Por qué sí.** Es probablemente el camino sin coste con más alcance, si el criptograma se valida con la URL de la notificación. Sigue siendo hipótesis (NV) hasta la prueba con placa real.
- **Por qué no, o qué falta.** No se probó con NTAG 424 DNA. El teléfono debe haberse desbloqueado alguna vez y estar en uso (V). La notificación exige un toque (V). La lectura no funciona con Apple Pay en uso, con la cámara activa o en modo avión (V). El iPhone sin esa función usa el QR de respaldo (R).

### 3.10 Tabletas Apple

- **Qué es.** iPad y similares.
- **Por qué no.** Según el borrador, no leen NFC (NV). Esta revisión no lo comprobó en fuente primaria, así que la afirmación se mantiene sin verificar. Sirven para paneles de supervisor y para escanear QR, no para fichar con placa (R, por el diseño del borrador).

### 3.11 Tabletas de firma Wacom STU-430 y STU-540

- **Qué es.** Tabletas de firma electrónica con pantalla LCD y lápiz, de 4,2 y 5 pulgadas (R, por el borrador).
- **Cómo se usa.** Para capturar la firma del trabajador o del cliente en un acta de servicio, con su salida en el documento firmado (R).
- **Con qué se combina.** El Signature SDK de Wacom, que tiene una versión para Android (V). El software Wacom Sign Pro PDF se incluye con el STU-540 según LDLC (R).
- **Para qué sirve.** Recoger la firma de un acta de servicio en el momento de la entrega del trabajo, dentro de la capa Veritas del producto.
- **Por qué sí.** La documentación oficial de Wacom publica el SDK para Android, con «evaluation license agreements», y nombra el STU-430 y el STU-540 entre los dispositivos soportados (V). Los precios de tienda europeos son R.
- **Por qué no, o qué falta.** La página del SDK para Android nombra como dispositivos probados la serie Galaxy Note y el Wacom Cintiq Hybrid, y ninguna tableta STU (V). El resumen general sí lista los STU, pero no confirma que la combinación STU con Android funcione (NV). No se leyó el coste ni el tipo de licencia de producción más allá de la evaluación (NV). Los precios varían por país y por IVA (R). La tableta no es un terminal de fichaje, así que su papel es limitado (aplicación de firma en acta).

## 4. Qué no encaja en el criterio de D-022 y D-024

Ningún aparato de esta lista es una dependencia de OpskrOn. Ninguno debe imponer campos al evento. El criterio de «por qué sí» de cada ficha se apoya en que el aparato sea una modalidad que entra por la misma interfaz. Ninguna ficha cierra precio de instalación, de soporte ni de gestión por EMM, porque ninguna fuente leída los da.

## 5. Lo que sigue sin verificar

- La versión de Android de fábrica y los años de soporte de Zebra TC22 y TC27. La ficha remite a una página no leída.
- La versión de Android de fábrica de la XCover7 Enterprise, y el número de actualizaciones de versión de sistema que recibe. La ficha de Samsung no lo declara.
- La versión de Android del Armor 26 Ultra. La ficha oficial no la declara.
- La presencia de GMS en el Sunmi V3 MIX, y en los Ulefone y Oukitel. Ninguna ficha leída lo declara por modelo.
- Los precios de Zebra, Honeywell y Datalogic, que cotizan por distribuidor, y los precios en euros de Oukitel y Ulefone.
- La compatibilidad de las tabletas STU-430 y STU-540 con el SDK para Android, y el coste de su licencia de producción.
- La lectura de NTAG 424 DNA en modo SUN por cada aparato, incluido el iPhone en modo de segundo plano.
- La versión mínima de iOS para la lectura en segundo plano, y si el iPhone XS la tiene.
- La cifra de 158 que caniuse muestra para Chrome Android, que no coincide con MDN.
- La necesidad real de GMS para Chrome y para Web NFC.
- La disponibilidad de cada modelo en la UE y la certificación CE y RED.

## 6. Lo que no pude comprobar

- **Créditos de Firecrawl.** Tres llamadas de la última tanda fallaron por falta de créditos diarios. No se leyeron la documentación completa de Android sobre despacho NFC (solo un extracto de búsqueda), la de Chrome sobre Web NFC (solo un extracto de búsqueda) ni la página de versiones de Android de Zebra. El mensaje de error indica que el saldo diario se repone el 29-11-2026 a las 06:44 UTC.
- **Dominios.** Esta revisión no encontró dominios bloqueados por la red. zebra.com devolvió 406 con el proxy básico y se leyó con el proxy reforzado.
- **Fuentes contradictorias, resueltas o no.** Samsung (siete frente a cinco años: resuelta a favor de la fuente primaria, con el matiz de seguridad frente a sistema operativo). Web NFC (versiones 89, 100, 151 y 158: resueltas salvo la cifra de caniuse, que queda sin explicar). Ulefone (Android del 26 Ultra: sin dato oficial, sin resolver).
- **Fabricantes sin lectura.** Honeywell, Datalogic, Chainway, Newland, Unitech, Urovo, Panasonic Toughbook, Samsung XCover Pro, XCover6 Pro, Zebra EC y ET, Sunmi L3, M3 y CPad, los Ulefone 27T Plus, X12 Pro y X32, y los modelos de Oukitel que solo aparecen en extractos. No se leyeron.
- **Pruebas físicas.** Ningún aparato se ha probado con placas NTAG 424 DNA. Las afirmaciones sobre lectura SUN y lectura en segundo plano son hipótesis hasta la prueba.
- **Hoja de datos del NTAG 424 DNA.** No se leyó en esta revisión, porque no estaba entre las fuentes del encargo. Los detalles criptográficos quedan en NV.

## 7. Próximos pasos propuestos

1. Leer la página de versiones de Android de Zebra, que sigue pendiente, además de la documentación completa de Android sobre despacho NFC y la de Chrome sobre Web NFC. Los créditos se repusieron el 29-11-2026.
2. Leer la hoja de datos del NTAG 424 DNA de NXP para confirmar el tipo de etiqueta y el modo SUN.
3. Consultar a Wacom si la tableta STU-540 funciona con el SDK para Android y cuál es el coste y la licencia de producción.
4. Probar con un iPhone real y una placa real si la URL SUN abre Safari y se valida en el servidor.
5. Pedir a Samsung la versión de Android de fábrica de la XCover7 Enterprise y el número de actualizaciones de versión de sistema.
6. Preguntar a un proveedor europeo de Zebra y Samsung por el precio de listado y por el soporte de gestión.
7. Presentar cada decisión con la ficha de cinco respuestas, con la marca de cada dato (D-024).

## Verificado el 28-11-2026

Todas las lecturas se hicieron con Firecrawl el 28-11-2026. Hubo 32 llamadas: 29 correctas y 3 fallidas por falta de créditos. Las páginas con fecha de caché anterior a hoy se releyeron en vivo.

- **zebra.com, ficha TC22/TC27** (https://www.zebra.com/us/en/products/spec-sheets/mobile-computers/handheld/tc22-tc27.html). El proxy básico devolvió 406 y el reforzado la leyó dos veces. Lectura: NFC, IP, caídas, control de GMS e icono de Android Enterprise Recommended. Sin versión de Android ni años de soporte. Resultado: NFC e IP pasan a V. La versión de Android queda en NV.
- **sunmi.com, V3 MIX** (https://www.sunmi.com/en/v3-mix/). Lectura: SUNMI OS 4.0 sobre Android 13, NFC tipo A y B, Mifare, FeliCa, ISO 14443 e ISO 15693, 0 a 45 °C, SUNMI DMP. Sin IP ni años declarados. Resultado: confirma el borrador salvo la presencia de GMS en el modelo, que queda en NV.
- **samsung.com, ficha business SM-G556B** (https://www.samsung.com/levant/business/smartphones/xcover/galaxy-xcover7-sm-g556bzkdm06/). Lectura: seguridad «up to seven years» con nota de 7 años desde el primer lanzamiento según la política de 2024; Knox Suite Enterprise de un año; garantía de tres años; NFC «Yes». Sin versión de fábrica ni número de actualizaciones de sistema. Resultado: contradice los cinco años de Telekom, y matiza el borrador (seguridad, no sistema operativo).
- **oukitel.com, WP68 Air 5G** (https://oukitel.com/products/oukitel-wp68-air-rugged-phone). La lectura en vivo dio Android 16.0, NFC, MIL-STD-810H, IP68 e IP69K, y 419,99 USD. Resultado: contradice la ausencia de NFC en Oukitel del borrador. La copia en caché de Firecrawl era de 27-11-2026 a las 07:13 UTC, y la lectura en vivo es de hoy.
- **ulefone.com, Armor 22 Pro** (https://www.ulefone.com/products/armor-22-pro). Lectura en vivo: Android 16 OS, NFC con Google Pay y tarjetas de transporte, IP68 e IP69K, 239,99 USD. Resultado: confirma Android 16 del borrador.
- **ulefone.com, Armor 26 Ultra** (https://www.ulefone.com/products/armor-26-ultra). Lectura en vivo: NFC y Google Pay, IP68 según IEC 60529, IP69K, 559,99 USD. Sin versión de Android. Resultado: el Android 13 del borrador queda en R, sin confirmar ni contradecir.
- **developer-docs.wacom.com, Android SDK** (https://developer-docs.wacom.com/docs/sdk-for-signature/android/). Lectura: SDK Signature-SDK-Android.zip con «evaluation license agreements»; dispositivos probados Galaxy Note y Cintiq Hybrid; sin versión mínima de Android. Resultado: el SDK existe (V), pero no se confirma ninguna tableta STU.
- **developer-docs.wacom.com, overview** (https://developer-docs.wacom.com/docs/sdk-for-signature/overview/). Lectura: lista STU-430 y STU-540 como dispositivos y Windows y Android como plataformas. Resultado: V para la lista, sin confirmar la combinación STU con Android.
- **developer.android.com, lock task mode** (https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode). Lectura en vivo: Android 5.0 o superior; setLockTaskPackages(); dispositivo totalmente administrado en la tabla; sin mención de Google Play. Resultado: contradice el requisito de Android 10 del borrador.
- **developer.android.com, visión general de NFC** (https://developer.android.com/develop/connectivity/nfc). Lectura en vivo, página actualizada el 16-11-2026. No describe el despacho de ACTION_NDEF_DISCOVERED ni Web NFC. Resultado: sin cambio de marca. El despacho queda en R por el extracto de la página de NFC basics.
- **developer.mozilla.org, NDEFReader** (https://developer.mozilla.org/en-US/docs/Web/API/NDEFReader). Lectura: Chrome para Android desde 89; makeReadOnly desde 100; sin soporte en Safari ni en Firefox; contexto seguro y permiso del usuario. Resultado: resuelve la discrepancia de Web NFC en favor de 89 para el lector.
- **caniuse.com, web-nfc** (https://caniuse.com/web-nfc). Lectura: muestra Chrome Android 158 como soportado y Chrome de escritorio sin soporte. Resultado: no coincide con MDN ni con el extracto de Chrome. La cifra queda en R y la diferencia sin explicar.
- **developer.apple.com, Adding Support for Background Tag Reading** (https://developer.apple.com/documentation/corenfc/adding-support-for-background-tag-reading). Copia en caché de hoy a las 06:10 UTC. Lectura: registro URI, notificación, apertura en Safari, condiciones de desbloqueo y de uso. Resultado: confirma el funcionamiento (V) y corrige «desde el arranque» por «nunca desbloqueado». No nombra el iPhone XS, que queda en R.
- **Pendientes por créditos.** developer.android.com/develop/connectivity/nfc/nfc (despacho de ACTION_NDEF_DISCOVERED, solo extracto), developer.chrome.com/docs/capabilities/nfc (Chrome 89, solo extracto) y zebra.com/android-versions (no leída; ver la actualización del 29-11-2026).

## Actualización del 29-11-2026

Con el cupo repuesto se releyó la ficha de Samsung y se intentó la página de versiones de Zebra. Esta última quedó bloqueada y no se intentó por otra vía.

- **samsung.com, ficha business SM-G556B** (https://www.samsung.com/levant/business/smartphones/xcover/galaxy-xcover7-sm-g556bzkdm06/, leída el 29-11-2026). Es la ficha regional de samsung.com para Jordania (levant), no la española, y así se cita. Confirma NFC «Yes», «up to seven years of security maintenance releases» con la nota de siete años desde el primer lanzamiento global según la política de seguridad de 2024, y Knox Suite Enterprise de un año, ampliable. La ficha dice «OS: Android» sin número de versión (V de ausencia). Los manuales de usuario de la misma página se titulan «User Manual (Android 17)», publicado el 09-11-2026, y «User Manual (Android 16)», publicado el 23-04-2026. Eso sugiere Android 17, pero no es una declaración de la versión de fábrica, así que se queda en NV. Resultado: la versión de fábrica sigue sin verificarse, y los siete años siguen siendo de seguridad y no de versiones de sistema.
- **zebra.com/android-versions** (no leída). La petición con proxy reforzado fue denegada por el control de permisos de la herramienta, no por la red, y no se repitió. Quedan en NV la versión de Android de fábrica y los años de actualizaciones de seguridad de TC22 y TC27.

Contradicciones nuevas: ninguna en las fichas leídas hoy. La versión de Android que sugieren los manuales de Samsung (17) no coincide con la del borrador (14, según Conrad), y queda sin resolver hasta que Samsung la declare.
