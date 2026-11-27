# Terminales, PDAs, tabletas de firma y teléfonos: área 2 del estudio de hardware

Fecha: 27-11-2026. Repite y completa el borrador de 26-11-2026 (`docs/estudios_sector/hardware_2026-11-26/2_terminales_y_pdas.md`) conforme a D-024. Sin tope de precio, por capacidad.

Marcas usadas:

- **V**: leído hoy en la fuente primaria, con URL. En esta revisión ningún dato alcanzó V, por la razón que se explica abajo.
- **R**: fuente secundaria, fragmento de buscador o dato del borrador de 26-11 que no se pudo releer hoy.
- **NV**: sin verificar.

## Resumen

Esta revisión no pudo leer ninguna fuente primaria. Firecrawl no tenía créditos y su límite se restablece el 28-11-2026 a las 06:44 UTC. Desde la sesión, WebFetch no resolvió sunmi.com, zebra.com, developer.mozilla.org ni support.apple.com, y developer.android.com devolvió 404. Por eso todos los datos de este informe llevan R o NV. Lo que sigue son resúmenes de fragmentos de buscador y de fuentes secundarias, y deben releerse en la fuente antes de cualquier ficha de decisión. Los datos del borrador de 26-11 marcados como V se han degradado a R, porque no se pudieron releer hoy.

El hallazgo que más pesa para la arquitectura es el de la lectura de la placa. Según la documentación secundaria consultada, un NTAG 424 DNA en modo SUN entrega en el registro NDEF una URL con un criptograma AES-128 que cambia en cada lectura, y el servidor verifica ese criptograma. Si el sistema operativo abre esa URL al tocar la placa, el aparato no necesita una aplicación propia ni la API Web NFC. Web NFC solo funciona en Chrome para Android, según caniuse y web.dev, y no existe en Safari para iOS. Por tanto Web NFC no es requisito del camino principal de fichaje. Este razonamiento es inferencia de esta revisión y está en NV hasta probarlo con una placa real y con los aparatos concretos.

En Android, el modo de kiosco de Android Enterprise exige que el aparato esté gestionado por un EMM con cuenta de Google Play gestionada, y que la aplicación de fichaje esté en la lista permitida. Un terminal de kiosco es, por tanto, un despliegue gestionado y no un aparato suelto. En iPhone, la lectura de etiquetas en segundo plano existe desde el iPhone XS según la documentación de Apple leída a través de un fragmento de buscador. Solo admite registros NDEF con URL, la abre en Safari tras una notificación y exige que el teléfono se haya desbloqueado una vez desde el arranque. No se ha probado con NTAG 424 DNA.

Entre los candidatos, la mejor base documental corresponde a Zebra TC22 y TC27 y a Samsung Galaxy XCover7 Enterprise Edition, con soporte de actualizaciones de hasta siete años reportado en fuentes secundarias, aunque una fuente alemana da cinco. Los Ulefone Armor tienen NFC documentado en varios modelos, pero sus datos de versión de Android se contradicen entre fuentes. No se encontró ningún dato de Oukitel con NFC. El Sunmi V3 MIX sigue siendo el candidato de recepción con impresora, pero no pudo releerse. Para las tabletas de firma, Wacom STU-430 y STU-540 tienen precios de tienda en Europa, aunque no se confirmó un SDK para Android.

## 1. Tabla de candidatos

| Modelo | Fabricante | Tipo | NFC | Android y soporte | GMS y gestión | IP / IK | Precio de listado | Disponibilidad UE | Fuente principal | Marca |
|---|---|---|---|---|---|---|---|---|---|---|
| TC22 / TC27 | Zebra | Móvil rugerizado, 6" (TC27 con pantalla mayor) | ISO 14443 A y B, FeliCa, ISO 15693, emulación de tarjeta; Mifare y NFC Forum tipo 2 a 5 según una página de Zebra | Versión de Android no determinada; la hoja china indica actualizable a Android 16 | Zebra indica control de qué servicios GMS corren y se describe como Android Enterprise Recommended | IP68 y IP65 con batería | No leído | Hojas de especificaciones publicadas para UK, DE, FR, IT y ES (LATAM) | zebra.com spec sheet, vía buscador (https://zebra.com/us/en/products/spec-sheets/mobile-computers/handheld/tc22-tc27.html) | R |
| Galaxy XCover7 Enterprise Edition | Samsung | Móvil rugerizado, 6,6" | Listado en la guía de producto de Samsung (sin detalle de estándares) | Android 14 de fábrica según Conrad (R, borrador); soporte de 7 años de SO y seguridad según GSMArena y Bechtle; Telekom dice 5 años | Knox Suite con 12 meses incluidos; después requiere licencia | IP68, MIL-STD-810H | 217 EUR en gomibo.lu (borrador, no releído) | Sí, en Alemania (Telekom, Bechtle) y Luxemburgo | GSMArena (https://m.gsmarena.com/samsung_commits_to_8_years_of_support_for_enterprise_tablets_7_years_for_enterprise_phones-news-62099.php); Bechtle UK (https://www.bechtle.com/gb/shop/samsung-galaxy-xcover7-enterprise-edit--4786931--p) | R |
| Galaxy Tab Active5 | Samsung | Tableta rugerizada | No leído | No leído | Knox citado en prensa, no verificado | IP68, MIL-STD-810H (borrador) | No leído | No leído | Borrador de 26-11, fuente secundaria | R |
| CT30 XP | Honeywell | Móvil rugerizado | No leído | Garantía de Android 11 a 13, con compromiso para 14 y 15 si Qualcomm lo soporta (borrador) | No leído | IP67 | No leído | No leído | Ficha de Honeywell citada en el borrador, no releída | R |
| EDA52 | Honeywell | Móvil de bolsillo para campo | No leído | No leído | No leído | IP67 | No leído | No leído | Datasheet citada en el borrador, no releída | R |
| Memor 11 | Datalogic | PDA táctil | No leído | Android 13; variante EMEA con GMS y variante China sin GMS | GMS en EMEA y resto del mundo; Datalogic Mobility Suite para bloqueo | No leído | No leído | No leído | Catálogo de Datalogic citado en el borrador | R |
| Skorpio X5 | Datalogic | PDA industrial de mano | No leído | Android 10 con GMS, validada Android Enterprise Recommended; soporte actual no leído | GMS | No leído | No leído | No leído | Manual citado en el borrador | R |
| Memor 12-17, Memor 30-35 | Datalogic | PDAs Android | No leído | No leído | No leído | No leído | No leído | No leído | Solo localizadas | NV |
| V3 MIX | Sunmi | Tableta de 10,1" con impresora, escáner 1D y 2D | Tipo A y B, Mifare, FeliCa, ISO 14443 e ISO 15693 (según borrador) | SUNMI OS 4.0 sobre Android 13 (según borrador); años de soporte no declarados | Variante GMS en tienda; Sunmi Remote Assistance; modo kiosco no declarado | No declarado; temperatura 0 a 45 °C | 532,40 EUR en shopnfc.com (borrador) | Sí, por tienda NFC | sunmi.com y shopnfc.com citados en el borrador, no releídos hoy | R |
| Armor 27T Plus | Ulefone | Móvil rugerizado, Android 15, 6,78" | Sí | Android 15 | No leído | No leído (rugerizado, sin grado IP en el fragmento) | No leído | No leído | Gizmochina (https://www.gizmochina.com/?p=726681) | R |
| Armor X12 Pro | Ulefone | Móvil rugerizado económico, 5,45" | Sí, para pagos y transporte | No leído | No leído | IP68 | Unos 127 EUR en aio.lv | Sí, por tienda letona | aio.lv (https://aio.lv/en/product--ulefone-uf-ax12pbk--10661994.md) | R |
| Armor 26 Ultra | Ulefone | Móvil rugerizado 5G, 6,78" | Sí | Android 13 según aio.lv y GSMArena | No leído | No leído | No leído | Sí, por tienda letona | GSMArena (https://www.gsmarena.com/ulefone_armor_26_ultra-12979.php) | R |
| Armor 22 Pro | Ulefone | Móvil rugerizado | No leído | Android 16 según GSMArena, con fecha de lanzamiento agosto de 2026 | No leído | No leído | No leído | No leído | GSMArena (https://www.gsmarena.com/device-14890.php) | R |
| Armor X32 | Ulefone | Móvil rugerizado económico | Sí | Android 14 | No leído | No leído | No leído | No leído | Notebookcheck | R |
| Modelos Oukitel | Oukitel | Móvil rugerizado | No encontrado | No encontrado | No encontrado | No encontrado | No encontrado | No encontrado | Búsqueda sin resultado útil | NV |
| Wacom STU-430 | Wacom | Tableta de firma 4,2" | No aplica | No aplica | Sin SDK Android confirmado | No aplica | 186,99 EUR (Bélgica) a 261,67 EUR (Austria) | Sí | Bechtle, MediaMarkt (https://www.bechtle.com/be/shop/wacom-stu-430-signature-set--4403761--p) | R |
| Wacom STU-540 | Wacom | Tableta de firma 5" | No aplica | No aplica | Tradeinn cita SDK en C++, .NET y Java; Android no confirmado | No aplica | 279,95 EUR (LDLC) a 334,99 EUR (Tradeinn, con IVA) | Sí | LDLC (https://www.ldlc.com/en/product/PB00671583.html), Tradeinn (https://www.tradeinn.com/techinn/en/wacom-stu-540-graphics-tablet/137343685/p) | R |
| iPhone (generaciones XS en adelante) | Apple | Teléfono | Lectura de etiquetas en segundo plano desde XS | iOS, sin dato de versión mínima para la lectura en segundo plano | Gestión por MDM de Apple, no evaluada | No aplica | No aplica | Sí | Documentación de Apple (https://developer.apple.com/documentation/corenfc/adding-support-for-background-tag-reading.md), vía buscador | R |
| Tabletas Apple | Apple | Tableta | No se lee NFC | No aplica | No evaluada | No aplica | No aplica | Sí | Borrador, sin fuente primaria | NV |

## 2. Mecanismos que condicionan los aparatos

Estas fichas no son aparatos, pero deciden qué aparato sirve.

### 2.1 Lectura de la placa NTAG 424 DNA en modo SUN

- **Qué es.** Un chip NXP que, en modo SUN (Secure Unique NFC), entrega en su mensaje NDEF una URL con un criptograma AES-128 que cambia en cada lectura. El servidor de Kanten verifica el criptograma.
- **Cómo se usa.** Al tocar la placa, el teléfono lee la URL y la envía al servidor, que valida la lectura y registra el fichaje. Según fuentes secundarias, no hace falta aplicación en el teléfono.
- **Con qué se combina.** Cualquier lector NFC que abra URL en modo NDEF. En Android, el sistema puede abrir la URL en el navegador. En iPhone, la lectura en segundo plano abre la URL en Safari tras una notificación.
- **Para qué sirve.** Garantizar que la marca de presencia procede de una placa física y no de una copia del identificador. El servidor, no el aparato, verifica el criptograma (principio D-022).
- **Por qué sí.** Es coherente con el principio de que el aparato es una modalidad y no una dependencia, porque la verificación vive en el servidor. Fuentes secundarias, Wakdev (https://www.wakdev.com/en/knowledge-base/nfc-chips/nxp-ntag424-dna.html) y Wiot (https://wiot-group.com/think/en/products/nxp-semiconductors-ntag-424-dna-ntag-424-dna-tagtamper/), lo describen así (R).
- **Por qué no, o qué falta.** La hoja de datos de NXP (https://www.nxp.com/products/NTAG424DNA) no se leyó. La construcción exacta del CMAC, los contadores y los desplazamientos SDM quedan en NV. La afirmación de que el NTAG 424 DNA es ISO 14443 tipo A, que aparece en el borrador, tampoco se comprobó en la hoja de datos (NV). No se ha probado ningún aparato con esta placa.

### 2.2 Web NFC en el navegador

- **Qué es.** La API NDEFReader, que permite a una página web leer etiquetas NFC sin aplicación.
- **Soporte por plataforma.** Chrome en Android es el único soporte generalizado. Safari en iOS no lo soporta. Chrome de escritorio, Edge y Firefox tampoco (caniuse, https://caniuse.com/webnfc, R; web.dev, https://web.dev/nfc, R).
- **Discrepancia.** Caniuse indica soporte en Chrome Android desde la versión 151, y web-features Explorer da la versión 100. No se resolvió cuál es correcta (NV).
- **Por qué no es requisito.** Si la URL de la placa se abre por el propio sistema, la página puede cargarse sin usar Web NFC. Web NFC solo serviría para leer la placa dentro de la página sin salir de ella.
- **Requisito de GMS.** El borrador afirma que Chrome para Android exige servicios de Google. No se confirmó (NV).

### 2.3 Modo kiosco de Android Enterprise

- **Qué es.** Un modo en el que el aparato solo ejecuta una lista permitida de aplicaciones, mediante lock task mode.
- **Cómo se usa.** Requiere aprovisionamiento como dispositivo dedicado, normalmente con un EMM que sea DPC publicado en Google Play y que cree cuentas de Google Play gestionadas. Según Ivanti, el aparato debe estar antes inscrito como totalmente gestionado. Según HCL, requiere Android 10 o superior y el rol de Device Owner (ambas R, documentación de fabricantes de EMM).
- **Con qué se combina.** Un EMM, por ejemplo Ivanti, HCL o la consola del fabricante del terminal.
- **Para qué sirve.** Evitar que el trabajador cambie de aplicación o toque ajustes en un terminal de puesto fijo.
- **Por qué sí.** Es la forma estándar de bloquear un terminal de puesto en Android. Resuelve la gestión sin depender de un proveedor concreto.
- **Por qué no, o qué falta.** Depende de GMS para la gestión y de un EMM de pago o con licencia. Los requisitos de versión de Google varían según la función (R). La página oficial de Google no se pudo abrir desde la sesión, así que los requisitos son R.

### 2.4 Lectura de etiquetas en segundo plano en iPhone

- **Qué es.** La lectura automática de etiquetas NDEF con URL que hace el sistema iOS sin abrir la aplicación.
- **Cómo se usa.** Se toca la etiqueta, aparece una notificación y al pulsarla se abre la URL en Safari, porque Safari gestiona las URL sin app registrada. Las aplicaciones solo reciben estas lecturas mediante enlaces universales, no mediante esquemas propios (R, documentación de Apple vía buscador).
- **Requisitos.** Desde el iPhone XS según Apple. El teléfono debe desbloquearse una vez tras el arranque. No funciona si hay una sesión Core NFC o un pago Apple Pay en curso, ni con la cámara activa o en modo avión (R, guía de terceros).
- **Para qué sirve.** Un fichaje sin aplicación en iPhone, si la URL de la placa llega al servidor.
- **Por qué sí.** Cubre el iPhone sin aplicación nativa, que es el mayor parque de teléfonos personales de muchos clientes, según el borrador de requisitos.
- **Por qué no, o qué falta.** No se probó con NTAG 424 DNA ni con el mensaje SUN. El borrador de requisitos ya lo marca como NV. El mínimo de iOS para la lectura en segundo plano no se confirmó en esta revisión. La notificación exige un toque, lo que alarga el fichaje frente a un toque directo (NV).

## 3. Fichas de candidatos

### 3.1 Zebra TC22 y TC27

- **Qué es.** Móviles rugerizados Android de Zebra. El TC27 tiene pantalla mayor que el TC22.
- **Cómo se usa.** Como terminal de mano en campo, con escáner y NFC, gestionado por el sistema de Zebra o por un EMM.
- **Con qué se combina.** Android Enterprise en modo kiosco, Zebra OneVision o un EMM de terceros, y placas NTAG 424 DNA.
- **Para qué sirve.** Un terminal de puesto o de campo con garantía de caídas, sellado IP68 y gestión de servicios GMS.
- **Por qué sí.** Es el candidato con más documentación de NFC leída, con los estándares que cubren el chip de la placa. Zebra dice que la gestión de servicios GMS y las actualizaciones están controladas. Los datos son R.
- **Por qué no, o qué falta.** La versión de Android de cada unidad no se confirmó. No hay precio de listado, y Zebra cotiza por distribuidor (NV). La página de Zebra no pudo abrirse. Tampoco se comprobó si el soporte de SO es de cinco o más años (NV).

### 3.2 Samsung Galaxy XCover7 Enterprise Edition

- **Qué es.** Móvil rugerizado de Samsung, con la variante Enterprise que incluye Knox Suite y un soporte ampliado.
- **Cómo se usa.** Como teléfono de fichaje con placa, con Chrome para Android y lectura de NFC, o en puesto con Knox.
- **Con qué se combina.** Knox Suite y Knox Manage, para gestión y kiosco; el EMM de la empresa cliente.
- **Para qué sirve.** Un móvil rugerizado para quien ficha en campo y no quiere usar su teléfono personal.
- **Por qué sí.** Soporte de SO y seguridad de siete años según GSMArena y Bechtle (R). Knox Suite incluido un año.
- **Por qué no, o qué falta.** Telekom indica cinco años, y no se resolvió la discrepancia (NV). La licencia de Knox cuesta después del primer año (R). El precio de 217 EUR procede del borrador y no se releyó. La presencia de NFC en la ficha no se confirmó más allá de la guía de producto (NV).

### 3.3 Samsung Galaxy Tab Active5

- **Qué es.** Tableta rugerizada de Samsung.
- **Por qué no, en esta revisión.** El borrador no tiene datos de NFC ni de Android, y no se pudo releer. Queda sin decisión. Como tableta de puesto, su pantalla puede servir a un supervisor, pero no se evaluó como terminal de fichaje (NV).

### 3.4 Sunmi V3 MIX

- **Qué es.** Tableta de 10,1 pulgadas con impresora térmica, escáner 1D y 2D, y NFC de varios tipos. Corre SUNMI OS sobre Android 13 según el borrador.
- **Cómo se usa.** Como terminal de recepción con impresión, quiosco de visitas o lista de evacuación impresa.
- **Con qué se combina.** Sunmi Remote Assistance para gestión, o un EMM con modo kiosco.
- **Para qué sirve.** Un puesto de recepción que imprime, que el borrador mencionaba como uso de H1.
- **Por qué sí.** Cubre la lectura de placas sin que el teléfono sea el canal, y tiene impresora integrada.
- **Por qué no, o qué falta.** La ficha de sunmi.com no pudo releerse, y su dato de NFC y de IP sigue siendo del borrador (R). No se confirmó la versión de GMS ni el soporte de años. El precio procede de shopnfc.com y no se verificó. La temperatura de 0 a 45 °C limita el uso en exterior.

### 3.5 Honeywell CT30 XP y EDA52

- **Qué es.** CT30 XP es un móvil rugerizado IP67; EDA52 es un móvil de bolsillo para campo, también IP67.
- **Por qué no, en esta revisión.** Los datos vienen del borrador, con la garantía de Android del CT30 XP (11 a 13, con compromiso para 14 y 15 según Qualcomm). El NFC y el soporte de GMS no se comprobaron. Sin precio de listado. La hoja de datos de Honeywell no pudo abrirse desde la sesión, así que queda como candidata de segundo nivel (R o NV según el dato).

### 3.6 Datalogic Memor 11 y Skorpio X5

- **Qué es.** Memor 11 es una PDA táctil con Android 13, y Skorpio X5 es una PDA industrial de mano con Android 10 y GMS.
- **Cómo se usa.** Como PDA de puesto con escáner, con Datalogic Mobility Suite para despliegue y bloqueo, o con Android Enterprise.
- **Por qué sí.** Es una opción PDA con gestión propia, y la variante EMEA del Memor 11 incluye GMS.
- **Por qué no.** La variante china del Memor 11 no tiene GMS, lo que la descarta si se requiere Chrome y servicios de Google. El Skorpio X5 usa Android 10, cuyo soporte actual no se verificó (NV). Ningún precio fue leído.

### 3.7 Ulefone Armor (27T Plus, X12 Pro, 26 Ultra, 22 Pro, X32)

- **Qué es.** Móviles rugerizados económicos de Ulefone con NFC en varios modelos.
- **Cómo se usa.** Como móvil de fichaje para trabajador con placa, en el nivel de hardware más barato.
- **Con qué se combina.** Chrome para Android y un EMM si se quiere gestionar.
- **Para qué sirve.** Un canal de bajo coste para trabajadores sin móvil compatible o para el nivel de hardware de entrada.
- **Por qué sí.** El precio de listado de algunos modelos es bajo (127 EUR para el X12 Pro), y varios declaran NFC.
- **Por qué no.** La versión de Android se contradice entre fuentes para el 26 Ultra (13) y el 22 Pro (16). No se leyó soporte de seguridad ni certificación de gestión. Las fuentes son tiendas y agregadores, no Ulefone. No hay datos de GMS. Antes de ofrecer un Ulefone, hay que leer su ficha oficial.

### 3.8 Oukitel

- **Qué es.** Fabricante de móviles rugerizados, citado en CLAUDE.md como PDA para modo kiosco.
- **Por qué no, en esta revisión.** La búsqueda no devolvió especificaciones de Oukitel con NFC, versión de Android, GMS ni precio. Queda sin datos. Recomendación: leer la ficha oficial de un modelo rugerizado concreto, con NFC, antes de cualquier decisión (NV).

### 3.9 iPhone

- **Qué es.** Teléfono de Apple. Desde el XS lee etiquetas NDEF con URL en segundo plano.
- **Cómo se usa.** Se toca la placa, aparece la notificación y se abre la URL en Safari. La aplicación es opcional.
- **Con qué se combina.** Placas NTAG 424 DNA, un servidor que verifique el criptograma y el MDM de Apple si la empresa lo usa.
- **Para qué sirve.** Fichar con placa en el teléfono personal de quien lo tenga, sin instalar nada.
- **Por qué sí.** Es probablemente el camino sin coste con más alcance, si el criptograma se valida con la URL de la notificación. Esto queda como hipótesis.
- **Por qué no, o qué falta.** No se probó con NTAG 424 DNA. El teléfono necesita un desbloqueo tras el arranque. La notificación exige un toque. La lectura cancelada por Apple Pay o por la cámara puede fallar en momentos de uso real (NV). El iPhone sin NFC o anterior al XS usa el QR de respaldo.

### 3.10 Tabletas Apple

- **Qué es.** iPad y similares.
- **Por qué no.** Según el borrador, no leen NFC (NV). Este informe no lo comprobó en fuente primaria, así que la afirmación se mantiene sin verificar. Sirven para paneles de supervisor y para escanear QR, no para fichar con placa.

### 3.11 Tabletas de firma Wacom STU-430 y STU-540

- **Qué es.** Tabletas de firma electrónica con pantalla LCD y lápiz, de 4,2 y 5 pulgadas.
- **Cómo se usa.** Para capturar la firma del trabajador o del cliente en un acta de servicio, con su salida en el documento firmado.
- **Con qué se combina.** Un SDK de desarrollo y el software Wacom Sign Pro PDF, que se incluye con el STU-540 según LDLC.
- **Para qué sirve.** Recoger la firma de un acta de servicio en el momento de la entrega del trabajo, dentro de la capa Veritas del producto.
- **Por qué sí.** Tienen precio de tienda europeo y el STU-540 incluye lápiz y software de PDF (R).
- **Por qué no, o qué falta.** No se confirmó un SDK para Android. Tradeinn cita SDK en C++, .NET y Java. Hay que consultar a Wacom si existe un SDK Android y su coste. Los precios varían por país y por IVA, y algunos fragmentos son de finales de 2025 o principios de 2026 (R). La tableta no es un terminal de fichaje, así que su papel es limitado (aplicación de firma en acta).

## 4. Qué no encaja en el criterio de D-022 y D-024

Ningún aparato de esta lista es una dependencia de Kanten. Ninguno debe imponer campos al evento. El criterio de «por qué sí» de cada ficha se apoya en que el aparato sea una modalidad que entra por la misma interfaz. Ninguna ficha cierra precio de instalación, de soporte ni de gestión por EMM, porque ninguna fuente leída los da.

## 5. Lo que sigue sin verificar

- Todas las fichas técnicas de fabricante, porque ninguna fuente primaria fue releída hoy.
- La versión de Android y los años de soporte de cada aparato, excepto los datos de Samsung XCover7 y de Zebra según fuentes secundarias.
- La presencia de GMS y el modo de gestión de cada modelo.
- Los precios de Zebra, Honeywell y Datalogic, que cotizan por distribuidor.
- La lectura de NTAG 424 DNA en SUN por cada aparato, incluido el iPhone en modo de segundo plano.
- La necesidad real de GMS para Chrome y para Web NFC.
- La discrepancia de versión de Web NFC entre caniuse (151) y web-features (100).
- La disponibilidad de cada modelo en la UE y la certificación CE y RED.

## 6. Lo que no pude comprobar

- **Firecrawl.** Sin créditos desde esta sesión. El límite se restablece el 28-11-2026 a las 06:44 UTC. Se intentó una búsqueda y una lectura de página y ambas fallaron por falta de créditos.
- **Dominios no resueltos desde la sesión.** sunmi.com, zebra.com, developer.mozilla.org y support.apple.com. Hay que permitirlos en la configuración de red de la sesión para releer las fichas.
- **Respuesta 404.** developer.android.com devolvió 404 en la página de modo kiosco. Se usó un resultado de búsqueda sobre developers.google.com.
- **Fabricantes sin datos.** Oukitel, Honeywell (datasheet no releída), Datalogic (catálogos no releídos), Chainway, Newland, Unitech, Urovo, Panasonic Toughbook, Samsung XCover Pro, XCover6 Pro, Zebra EC y ET, Sunmi L3, M3 y CPad, y los terminales fijos de control de presencia. No se buscaron por el límite de créditos y de red.
- **Precios de gama alta.** Zebra, Honeywell y Datalogic cotizan por distribuidor. No se obtuvo ningún precio.
- **Pruebas físicas.** Ningún aparato se ha probado con placas NTAG 424 DNA. Las afirmaciones sobre lectura SUN y lectura en segundo plano son hipótesis hasta la prueba.
- **Hoja de datos del NTAG 424 DNA.** No se leyó. Los detalles criptográficos quedan en NV.
- **Fuentes contradictorias.** Samsung (siete frente a cinco años de soporte), Web NFC (versión 151 frente a 100) y Ulefone (versión de Android del 26 Ultra y del 22 Pro).

## 7. Próximos pasos propuestos

1. Reponer créditos de Firecrawl o permitir los dominios indicados, y releer en fuente primaria las fichas de Zebra TC22 y TC27, Samsung XCover7 Enterprise, Sunmi V3 MIX y la hoja de datos del NTAG 424 DNA.
2. Consultar a Wacom sobre el SDK para Android y su coste.
3. Probar con un iPhone real y una placa real si la URL SUN abre Safari y se valida en el servidor.
4. Preguntar a un proveedor europeo de Zebra y Samsung por el precio de listado y por el soporte de gestión.
5. Presentar cada decisión con la ficha de cinco respuestas, con la marca de cada dato (D-024).
