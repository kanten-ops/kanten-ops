# Estudio exhaustivo de hardware para los ocho modelos de captura de OpskrOn

Fecha de consulta: 2026-11-24. Autor: analista de producto y hardware. Este estudio cubre los modelos A a H de la descripción ampliada, ordenados de la implantación más rápida a la más robusta, con los equipos concretos que cada uno necesita, sus requisitos mínimos, el nivel de garantía que alcanza, el tiempo de instalación, el coste relativo, los modos de fallo, el ciclo de vida y una prueba rápida de aceptación. No es asesoramiento legal ni una oferta comercial, y no modifica ningún otro archivo del repositorio.

## 0. Hallazgo principal y cómo leer este documento

El hallazgo principal es que el hardware útil para la primera pyme de limpieza es barato y ya se vende en Europa, y que lo caro y lo incierto son tres cosas que no son el chip: el soporte antimanipulación de la placa, el terminal fijo del modelo D y el nodo del modelo E. Una etiqueta NTAG 424 DNA de pared cuesta entre 0,79 y 1,08 euros en el tramo de 100 unidades según el listado de ShopNFC leído hoy, y el lector de provisión cuesta de 45 a 105 euros. Un terminal Android con NFC cuesta de 300 a 750 euros según el listado. En cambio, no se encontró en las fuentes accesibles ningún soporte antivandálico para placas con precio, ningún nodo de ancla local como producto, ni una etiqueta antimanipulación con NTAG 424 DNA con stock en tienda. El resumen por modelo, el orden de rápido a robusto y la recomendación de arranque están en las secciones 4, 5 y 6.

Cada dato lleva su marca, según el criterio del repositorio: **[V]** leído en la fuente oficial o en la página del vendedor, **[R]** fuente secundaria o dato trasladado de un documento previo del repositorio sin releer la fuente, **[NV]** sin verificar o propuesta de OpskrOn. Los datos leídos hoy llevan la fecha 2026-11-24. Los precios de listado de las tiendas no indican si incluyen IVA, de modo que se tratan como precios sin confirmar el IVA, y ninguno incluye envío, instalación ni mano de obra. No se leyó ningún precio de instalación, de soporte antivandálico ni de nodo local, y por eso esos conceptos quedan sin cifra. Las estimaciones de coste internas que ya figuran en `docs/MODELO_REPORTE_ACCESO_SEGURO.md` se citan como NV y nunca se mezclan con los precios leídos.

## 1. Método y estado de lectura de las fuentes

Se leyeron con `curl` los hosts permitidos: las fichas de producto y las categorías de ShopNFC y rfid.it (misma matriz, Sinfotech), la hoja técnica NT4H2421Gx y la de la variante TagTamper de NXP, los textos en español de las directivas y reglamentos de EUR-Lex, el texto consolidado de tres reales decretos en el BOE, tres artículos de es.wikipedia.org y el archivo del protocolo Eddystone-EID en GitHub. Se probó una vez cada host de los fabricantes de terminales, lectores e inlays y de los organismos de normalización, y todos fueron rechazados por el proxy del entorno sin que se intentara ningún rodeo. Las huellas SHA-256 de las dos hojas técnicas de NXP coinciden con las que constan en `docs/descubrimiento/FUENTES_NXP.md`.

| Fuente | Qué se leyó | Estado |
|---|---|---|
| nxp.com, hoja NT4H2421Gx Rev. 3.0 | Temperatura de operación, retención, ciclos de escritura, ESD, capacidad de entrada y alcance (Tablas 96 y 97, p.87; p.1 y p.2) | [V, releído hoy] |
| nxp.com, hoja NT4H2421Tx Rev. 3.0 | Mismos límites de la variante TagTamper (-25 a 70 °C) y retención de 20 años en la tabla de características | [V, releído hoy] |
| shopnfc.com y rfid.it | Categorías, fichas y precios de listado de etiquetas, lectores, terminales, tabletas, balizas y pasarelas | [V, 2026-11-24] |
| eur-lex.europa.eu | Directivas 2014/53/UE, 2014/35/UE, 2011/65/UE, 2012/19/UE y 2014/30/UE, y reglamentos (CE) 765/2008 y (UE) 2023/1542, en español | V para los artículos citados; 2012/19/UE y 2014/30/UE descargadas sin análisis detallado |
| boe.es | Reales decretos 188/2016, 110/2015 y 219/2013 (texto consolidado) | V para los artículos citados |
| es.wikipedia.org | Códigos IP e IK, NFC, Bluetooth de baja energía, iBeacon | R |
| github.com | Eddystone-EID (README) y licencia Apache-2.0 de google/eddystone | V |
| Fabricantes y organismos (ver sección 7.3) | Nada | Bloqueados, NV |

## 2. Catálogo de componentes leídos

Esta sección reúne los componentes concretos que aparecen en las fuentes accesibles. No es una lista de compra: es el inventario sobre el que se construyen los modelos de la sección 4. Los precios son de listado, en euros, y la disponibilidad que muestra cada tienda cambia con frecuencia.

### 2.1 Chips, etiquetas, tarjetas y antimanipulación

| Componente | Dato leído | Marca |
|---|---|---|
| Pegatina Ø22 mm NTAG 424 DNA (ShopNFC) | Precio base 0,92; 0,79 a 100 unidades; 0,56 a 2000; en stock; no funciona sobre metal | V 2026-11-24 |
| Disco antimetal Ø22 mm NTAG 424 DNA (ShopNFC) | Base 1,35; 1,08 a 100; 0,95 a 500; 0,88 a 1000; **en stock con existencias altas hoy**, a diferencia del 21 de noviembre, cuando figuraba sin stock | V 2026-11-24 |
| Disco antimetal Ø29 mm NTAG 424 DNA (ShopNFC) | Base 1,19; 0,94 a 100; sigue sin stock | V 2026-11-24 |
| Tarjeta PVC NTAG 424 DNA | rfid.it 0,95 a 200 unidades (leído el 21 de noviembre); ShopNFC 1,59 de precio base hoy | V |
| Etiqueta PET flexible 25 mm NTAG 424 DNA | 1,09 de precio base en ambas tiendas | V |
| Pegatinas con lazo antimanipulación (rfid.it) | NTAG213 TT a 0,748 y un precinto de corcho NTAG213 TT a 0,965. Son otro chip, distinto del NTAG 424 DNA, y no sirven para el mensaje dinámico del diseño | V el precio y el chip; que no ofrezcan SUN, NV |
| Precinto eléctrico Seal Tag eTamper HF (rfid.it) | Chip ICODE SLIX, de 2,86 a 2,98, con cable de 60 mm. Es ISO 15693 y no un NTAG 424 DNA | V |
| Inlay NTAG 424 DNA TT (Identiv) y sellos antimanipulación (Tageos) | No se pudo leer a ningún fabricante. Sigue pendiente de presupuesto | R |
| Chip NTAG 424 DNA TagTamper (NXP) | Solo en oblea, con lazo en dos pads que exige un inlay a medida; retención de 20 años en su tabla de características | V |
| Servicio de codificación (ShopNFC) | 0,09 por etiqueta, con escalado hasta 0,03 a 100.000. Programa la mayoría de chips NTAG e ICODE, y la ficha solo habla de URL. Que acepte claves propias y SDM no consta | V el precio; la capacidad para SDM, NV |
| Chip NTAG 424 DNA | -25 a 70 °C de operación, -55 a 125 °C de almacenamiento, retención de 50 años a 22 °C, 200.000 ciclos de escritura, ESD de 2 kV, 416 bytes de usuario, alcance de hasta 10 cm dependiente de la antena | [V, hoja NT4H2421Gx p.1, p.2 y p.87] |
| Contador SDMReadCtr | 24 bits; al llegar al límite configurado o a FFFFFF, la lectura devuelve error | [V, hoja NT4H2421Gx §9.3] |

### 2.2 Lectores de provisión y de mesa

| Componente | Precio de listado | Dato relevante | Marca |
|---|---|---|---|
| Identiv uTrust 3700 F | 44,96 (ShopNFC), 44,955 (rfid.it); 39,96 desde 10 unidades | PC/SC, Windows, macOS, Linux, Android 8 o superior; la ficha nombra NTAG y DESFire EV1 a EV3, no el NTAG 424 DNA | V |
| ACS ACR1252U | 48,30 (ShopNFC) | ShopNFC lo cita con el ACR122U entre los más comunes. Compatibilidad con NTAG 424 DNA sin respaldo | V el precio; compatibilidad NV |
| Identiv uTrust 3700 IG | 105,00 | **IP65**, temperatura de operación de 0 a 60 °C, CE, RoHS2, REACH y WEEE declarados por el vendedor | V |
| Identiv uTrust 3720F | 89,00 | Multi ISO | V |
| D-Logic uFR Nano | 59,00 | Lector USB con SDK | V |
| D-Logic uFR Zero Online Lite | 99,00 | Wi-Fi y BLE, envía HTTP POST, TCP y UDP, programable, alcance ISO 14443 de 75 mm. La ficha nombra NTAG21x y MIFARE | V |
| D-Logic uFR Zero Online con Ethernet | 145,00 | Ethernet además de Wi-Fi y BLE; sin stock hoy | V |
| ACR1555U | 95,00 | Multi ISO, listado como lector Bluetooth | V |
| HID OMNIKEY 5427 CK Gen2 | 198,00 | LF y HF con Bluetooth | V |
| Socket Mobile D751 DuraScan | 389,00 | Lector Bluetooth HF y NFC con IP54 | V |
| TSL 2173 | 827,97 | Lector Bluetooth vestible | V |
| LabKey Next, Mini y Glass | 116,10 a 179,10 | Lectores NFC de control de accesos; unidades de control de 242,00 a 459,00 | V |

La guía de lectores de ShopNFC recuerda que hay que comprobar la compatibilidad con el chip, el sistema operativo y el software, y que los lectores de ISO 14443 cubren las familias NTAG y MIFARE. Ninguna ficha leída nombra expresamente el NTAG 424 DNA, y por eso la compatibilidad con la autenticación AES y los comandos de SDM sigue sin verificar para todos los lectores, como ya constaba en el paquete del modelo C.

### 2.3 Terminales, tabletas, PDAs y móviles

| Componente | Precio de listado | Datos leídos | Marca |
|---|---|---|---|
| Samsung Galaxy XCover7 Enterprise Edition 128 GB | 299,00 (últimas unidades) | Android 14, pantalla de 6,6 pulgadas, NFC, batería extraíble de 4050 mAh, IP68, MIL-STD-810H declarado | V |
| Samsung Galaxy Tab Active5 5G Enterprise Edition | 529,00 (sin stock) | 8 pulgadas, NFC, IP68, MIL-STD-810H, caída de 1,5 m, batería extraíble de 5050 mAh, uso con guantes | V |
| Sunmi L3 (doble NFC, escáner 2D) | 479,60 | Android 14 con GMS, doble NFC, IP68, 6,8 pulgadas, batería de 5000 mAh intercambiable en caliente, huella, Wi-Fi 6E, 4G, BLE 5.2 | V |
| Sunmi M3 | 338,80 | Android 14 con GMS, NFC, IP65, 6,8 pulgadas, GPS, Wi-Fi 6E | V |
| Sunmi V3 (terminal POS con NFC, sin GMS) | 337,92 | Terminal portátil con NFC; sin servicios de Google | V |
| Sunmi CPad 11 pulgadas con NFC | 470,80 | Android 14 con GMS, NFC, USB-C, BLE 5.3, 4G; versión de 14 pulgadas a 646,80 | V |
| Landi M20SE sin escáner | 346,75 (sin stock) | Android 13, batería extraíble de 3500 mAh, caída de 1,2 m, -10 a +50 °C, CE y RoHS y WEEE declarados. La ficha leída no menciona NFC | [V; NFC no confirmado] |
| Chainway P100 BC, tableta rugerizada de 11 pulgadas | 683,93 (rfid.it) | 4G, NFC y escáner 2D, Android 14 | V |
| Oona 22 con NFC frontal | 606,17 (Android 12) y 1103,62 (Android 13) en rfid.it | Terminal de pantalla grande con NFC frontal | V |
| Newland NQuire 1000 Manta III, microquiosco de 10 pulgadas | 743,40 (rfid.it) | Android 13, PoE y Ethernet, 4G, kit de montaje en pared, cámara de 8 MP. El NFC no figura en la ficha leída | [V; NFC no confirmado] |
| Funda Mobilis REFUGE para terminal de mano | 20,90 | Funda de transporte, no soporte de pared | V |
| Samsung Galaxy A16 5G, Oukitel WP53 Pro, Ulefone Armor X12 Pro, Armor 27T y Armor 30 | De 113 a 394,37 en los comparadores consultados el 21 de noviembre | Varios sin NFC confirmado; el Armor 30 con NFC incluido | [R, sin releer] |
| Zebra TC22 y TC27, Datalogic Memor 20, Honeywell CT30 XP, Crosscall | Sin precio | Terminales de gama empresarial citados por un informe previo | R |

### 2.4 Balizas Bluetooth, pasarelas y sensores

| Componente | Precio de listado | Datos leídos | Marca |
|---|---|---|---|
| Confidex Viking Classic | 31,90 | BLE 5.1 con NFC para configurar, **IP69K**, -20 a +60 °C, dos pilas CR2477, vida estimada de hasta 8 años según uso, Eddystone UID, URL y TLM, alcance de hasta 200 m, configuración con una app Android con NFC | V |
| Confidex Viking Slim | 27,90 | IP67, con o sin acelerómetro | V |
| Confidex Viking Tough | 61,00 | Industrial | V |
| Confidex Viking Micro CR2032 | 9,70 (rfid.it) | Eddystone con intervalo de 5 s y telemetría | V |
| Ingics iBS05 y iBS05i (iBeacon) | 19,00 | Baliza BLE | V |
| Ingics iBS09 | 49,00 | BLE 5, IPX7, pila CR2450 o USB-C, de 4,9 a 5,6 años de pila según el vendedor, -20 a +60 °C, modo iBeacon | V |
| Ingics iBS06, insignia con NFC y BLE | 37,90 | Insignia | V |
| Ingics iBS05H, sensor de apertura | 24,90 | Corrobora la apertura de un armario o puerta | V |
| Ingics iBS09PIR, sensor de movimiento | 59,00 | IPX7 | V |
| Ingics iGS03, pasarela BLE | 69,00 | Wi-Fi, Ethernet con PoE o LTE; TCP, HTTP y MQTT; -20 a +60 °C en Wi-Fi y PoE, -20 a +50 °C en LTE; CE y FCC | V |
| Ingics iGS03MP, pasarela industrial | 129,00 | Wi-Fi y LTE de respaldo, GNSS opcional | V |
| Eddystone-EID | Identificador efímero cifrado que cambia periódicamente y que solo resuelve el servicio donde se registró; el protocolo recomienda rotar también la dirección del dispositivo | [V, GitHub google/eddystone, licencia Apache-2.0] |

Las fichas leídas de las balizas Viking listan Eddystone UID, URL y TLM, y no consta que ninguna de las balizas leídas implemente EID. Sin ello, un identificador fijo de baliza se puede copiar, y esa deducción es propia **[NV]**.

### 2.5 Soportes, cubiertas y consumibles

La búsqueda no localizó con precio ninguna cubierta transparente atornillada, caja antivandálica, soporte de pared antimanipulación para tabletas ni separador de ferrita. Lo único con cifra procede del paquete del modelo C: un rollo de cinta VHB de 12 mm cuesta en torno a 120 euros sin IVA en un distribuidor belga **[R]**, una cantidad que por centro se reduce a céntimos **[NV]**. Los soportes de pared y los cargadores de alimentación continua de los modelos B, D y H quedan por tanto sin precio y sin proveedor, y se resolverán con una petición de presupuesto a ShopNFC (que ofrece peticiones a medida), a un proveedor de rotulación o de cerrajería técnica.

## 3. Requisitos mínimos propuestos

La tabla separa lo que se leyó de lo que OpskrOn propone como mínimo. Las columnas de propuesta son decisiones de producto y no un dato de fuente, y por eso llevan la marca NV hasta que el piloto las valide.

| Requisito | Dato leído | Mínimo propuesto por OpskrOn | Marca |
|---|---|---|---|
| NFC del móvil o terminal | El chip cumple ISO/IEC 14443 capas 1 a 4 y NFC Forum Tipo 4 [V, NXP]. Web NFC solo en Chrome para Android, con discrepancia entre MDN y caniuse [R] | NFC integrado y comprobado en la ficha del modelo exacto, no por la gama | V el chip; R Web NFC |
| iPhone | Desde el iPhone XS se lee en segundo plano y el NDEF con URL lo abre el sistema, de modo que sin app propia lo gestiona Safari [R, vendedor y Apple a través de informes previos] | Tratar el iPhone como modelo A, o como C solo con contenedor nativo | R |
| Android | No se leyó un mínimo oficial. Un tercero indica que la política KIOSK de Android Management exige Android 10 [R] | Android 10 o superior en terminales fijos y PDAs, con parches de seguridad vigentes | [R; NV la propuesta] |
| Batería | XCover7 EE 4050 mAh, Tab Active5 5050 mAh, Sunmi L3 5000 mAh, Landi M20SE 3500 mAh [V], todas con batería sustituible según la ficha | Autonomía que cubra el turno completo con el brillo y el NFC previstos, y batería sustituible en terminales de mano | V los datos; NV la propuesta |
| Protección IP | IP65 en uTrust 3700 IG y Sunmi M3, IP68 en XCover7, Tab Active5 y Sunmi L3, IP69K en Viking Classic, IPX7 en iBS09 [V]. IP65 protege contra chorros, IP67 e IP68 contra la inmersión y el IP69K de la norma DIN 40050-9 contra alta presión y temperatura [R, Wikipedia] | IP54 en interior, IP65 en zonas de limpieza con agua, IP67 o superior en exterior | V las fichas; R el significado; NV la propuesta |
| Impacto | Caída de 1,2 m en Landi M20SE y de 1,5 m en Tab Active5 [V]. El código IK10 equivale a 20 julios, el IK08 a 5 y el IK07 a 2 [R, Wikipedia; norma EN 62262] | IK07 en zonas de paso y IK08 en acceso público para soportes y cubiertas de pared | [R; NV la propuesta] |
| Temperatura | Chip de -25 a 70 °C [V]. uTrust 3700 IG de 0 a 60 °C, Landi M20SE de -10 a +50 °C, balizas de -20 a +60 °C [V] | Interior sin exigencia especial; exterior solo con un componente que declare un rango que cubra la superficie al sol y el frío del emplazamiento | V los datos; la inferencia sobre el sol, NV |
| Alimentación de terminales fijos | PoE en Manta III y en la pasarela iGS03 con Ethernet [V] | Alimentación continua con cargador de tipo certificado o PoE, y modo de bajo consumo de pantalla | [V; NV la propuesta] |

Hay una consecuencia de diseño del chip que ayuda a la planificación. El contador del chip llega a 16.777.215 lecturas antes de dar error, y a razón de 100 toques diarios por placa tarda más de cuatrocientos años en agotarse, de modo que el contador no limita la vida de la placa. Esa cuenta es aritmética sobre un dato V y un supuesto de uso propio. La retención de 50 años y los 200.000 ciclos de escritura de la hoja técnica [V] tampoco limitan la vida de la placa, aunque el paquete del modelo C advierte que no consta si los incrementos del contador consumen ciclos de escritura.

## 4. Estudio por modelo

Cada modelo repite la misma estructura para que se puedan comparar. Los tiempos de instalación son propuestas de protocolo escritas sin hardware delante **[NV]** y se miden en el piloto, salvo el modelo C, donde la guía de instalación ya propone cifras. Los niveles de garantía G1 a G5 proceden de la descripción ampliada y sus coberturas son estimaciones sin datos medidos **[NV]**.

### 4.1 Modelo A, QR fijo (G1)

El modelo A es el más rápido y el más barato porque no lleva electrónica: se imprime un código, se pega y se escanea con la cámara del móvil del trabajador. Sirve de respaldo universal para el iPhone y para los puntos donde no se puede colocar una placa, y declara con honestidad que prueba poco, porque el código se puede fotografiar y reenviar.

| Aspecto | Detalle | Marca |
|---|---|---|
| Equipos y componentes | Lámina o pegatina impresa con el QR, laminado y adhesivo. El único equipo electrónico es el móvil del trabajador, con cámara y la PWA. No se leyó ningún precio de impresión | NV |
| Requisitos mínimos | Cámara con enfoque, navegador compatible con la PWA, laminado resistente a la limpieza, y zona de colocación donde no se pueda tapar con otro código | NV |
| Nivel de garantía | G1, con el riesgo declarado de fotografía, GPS falso y préstamo del móvil | R |
| Tiempo de instalación | De 5 a 10 minutos por punto, sin provisión ni curado largo | NV |
| Coste relativo | Muy bajo. No se leyó una fuente de precio, y no se cifra | NV |
| Modos de fallo y mantenimiento | Desgaste y desprendimiento, tapado con una copia, fotografía reenviada, código comprometido que obliga a rotarlo e imprimir de nuevo. Se revisa en cada visita de supervisión | NV |
| Ciclo de vida y retirada | Sin batería ni residuo electrónico. Al retirar el centro se revoca el identificador del código en la plataforma y se destruye la lámina | NV |
| Prueba rápida de aceptación | Escanear el código con tres móviles Android y dos iPhone en la luz real del centro, comprobar que un código revocado se rechaza y que el mismo código usado fuera de la geocerca genera una anomalía. Duración estimada de 15 minutos | NV |

### 4.2 Modelo B, QR que cambia (G3)

El modelo B sustituye el papel por una pantalla que muestra un código con caducidad de segundos, de modo que lo que se prueba es haber visto la pantalla hace poco. Es rápido de instalar si el centro ya tiene una tableta, pero introduce un dispositivo alimentado que hay que vigilar.

| Aspecto | Detalle | Marca |
|---|---|---|
| Equipos y componentes | Una tableta Android por centro, soporte de pared antirrobo, cargador de alimentación continua o PoE con adaptador, red Wi-Fi o SIM, y un modo kiosco gestionado. Referencias leídas: Sunmi CPad de 11 pulgadas con NFC a 470,80, versión de 14 pulgadas a 646,80, Galaxy Tab Active5 a 529,00 (sin stock). El soporte no tiene precio | V los precios; NV el soporte |
| Requisitos mínimos | Pantalla legible con la luz del local, hora sincronizada, brillo fijo, arranque automático de la aplicación en kiosco, recuperación tras corte eléctrico, IP54 en interior y soporte que impida retirar la tableta con facilidad. La validación sin red se degrada, como ya advierte el diseño | R el diseño; NV la propuesta |
| Nivel de garantía | G3, que resuelve el QR fotografiado pero no el reenvío en vivo ni el préstamo del móvil | R |
| Tiempo de instalación | De 30 a 60 minutos por centro con la tableta enrolada de antemano | NV |
| Coste relativo | Medio. Una tableta por centro, del orden de cientos de euros según el listado, más soporte y alimentación sin precio. Es el modelo cuyo coste por centro más pesa en una pyme con muchos centros pequeños | V el orden de los precios |
| Modos de fallo y mantenimiento | Pantalla apagada o bloqueada, deriva del reloj, pérdida de Wi-Fi, batería degradada, robo o rotura, actualización del sistema que interrumpe el kiosco. Mantenimiento con un sistema de gestión de dispositivos y revisión periódica | NV |
| Ciclo de vida y retirada | La batería de ion de litio es el elemento limitante y no se leyó ninguna vida útil. Al retirar se ordena el borrado remoto, se recoge el equipo y se gestiona como residuo con batería (ver sección 8) | [NV; V la regulación de baterías] |
| Prueba rápida de aceptación | Apagar la red y comprobar la validación degradada, cambiar la hora de la tableta y confirmar que se detecta, fotografiar un código y usarlo tras su caducidad, y desenchufar la alimentación para medir la autonomía y el rearranque. Duración estimada de 30 minutos | NV |

### 4.3 Modelo G, puente de cuadrilla (G3)

El modelo G se trata aquí antes que el C porque su nivel de garantía es el mismo que el del B, y no por su rapidez. El supervisor recoge los toques de su cuadrilla por NFC o Bluetooth y los sube cuando hay red. Tiene una reserva normativa seria: una única fuente secundaria afirma que el borrador de real decreto de registro digital exigiría que solo la propia persona trabajadora registre su jornada, y por eso el diseño no lo vende como estándar hasta que lo revise un laboralista **[R, fuente única]**.

| Aspecto | Detalle | Marca |
|---|---|---|
| Equipos y componentes | Terminal del supervisor con NFC y BLE (XCover7 EE a 299,00, Sunmi M3 a 338,80, Sunmi L3 a 479,60), lector Bluetooth de apoyo opcional (ACR1555U a 95,00, OMNIKEY 5427 CK a 198,00, Socket Mobile D751 a 389,00), funda (Mobilis REFUGE a 20,90), batería externa, y etiquetas o tarjetas NTAG 424 DNA para la cuadrilla | V los precios; NV el conjunto |
| Requisitos mínimos | NFC y Bluetooth 5, batería que cubra el turno (de 4050 a 5000 mAh en los ejemplos), aplicación nativa porque el navegador de iPhone no admite Bluetooth web, almacenamiento cifrado de la cola y reglas claras de orden de eventos | V las baterías; R el límite del iPhone |
| Nivel de garantía | G3 | R |
| Tiempo de instalación | De 30 a 60 minutos por supervisor para enrolar el terminal y formar a la cuadrilla. No hay obra en el centro | NV |
| Coste relativo | Medio. Un terminal por supervisor, de 300 a 480 euros en los ejemplos, y no por centro | V el orden de los precios |
| Modos de fallo y mantenimiento | Batería del supervisor, pérdida o robo del terminal, supervisor ausente, sincronización con muchos eventos acumulados y el problema abierto del orden de la cadena con eventos offline de varios dispositivos. Mantenimiento con gestión de dispositivos y actualizaciones | [NV; R la decisión abierta] |
| Ciclo de vida y retirada | Terminal de empresa con ciclo de parches del fabricante, que Samsung y Crosscall anuncian con cifras contradictorias o no verificadas. Retirada con borrado remoto | R |
| Prueba rápida de aceptación | Simular veinte toques de cuadrilla sin cobertura, subirlos al recuperar la red y comprobar que no hay duplicados, que el orden de la cadena es el esperado y que un toque repetido se rechaza. Duración estimada de 45 minutos | NV |

### 4.4 Modelo C, placa NFC con móvil (G4 en Android con Chrome)

El modelo C es la pieza prioritaria del producto y la que mejor relación entre nivel de garantía y coste ofrece. La placa lleva un chip pasivo NTAG 424 DNA que genera un mensaje único en cada toque, y la aplicación del móvil añade posición, hora y firma del dispositivo. Todo lo que sigue amplía el paquete del modelo C con los datos releídos hoy.

| Aspecto | Detalle | Marca |
|---|---|---|
| Equipos y componentes | Por centro, tres etiquetas (entrada, salida y reserva): pegatina Ø22 a 0,79, disco antimetal Ø22 a 1,08 o Ø29 a 0,94 en el tramo de 100. Para provisionar, un lector (uTrust 3700 F a 44,96, ACR1252U a 48,30) y la herramienta propia. Para fijar, cinta VHB y cubierta atornillada sin precio. Sobre metal, una etiqueta antimetal o un separador de ferrita. Como móvil, un Android con NFC (XCover7 EE a 299,00 como referencia empresarial) | V los precios; NV la cubierta |
| Requisitos mínimos | Móvil Android con NFC y Chrome, porque Web NFC solo funciona allí según las fuentes secundarias consultadas. Temperatura de la placa de -25 a 70 °C. La pegatina solo declara resistencia a lluvia y salpicaduras, el disco antimetal IP54. Exterior con cubierta sellada y tornillería inoxidable | R Web NFC; V el chip y las fichas |
| Nivel de garantía | G4 en Android con Chrome y menor en iPhone, que abre Safari y no la PWA instalada, salvo con contenedor nativo. Deja abiertos el relé en vivo, el préstamo del móvil y la etiqueta recolocada | R |
| Tiempo de instalación | De 45 a 60 minutos en un centro pequeño, de 1,5 a 2,5 horas en uno mediano y de 2,5 a 4 horas con exteriores, más hasta 24 horas de curado del adhesivo antes de la prueba final. La provisión en oficina lleva de 2 a 5 minutos por placa | [NV, guía de instalación del modelo C] |
| Coste relativo | Muy bajo en material por centro: 2,37 euros con pegatinas y 3,24 con discos antimetal Ø22, a partir de los precios del tramo de 100 (cálculo propio sobre datos V). Se añaden por proyecto uno o dos lectores, de 45 a 105 euros. El móvil del trabajador no se incluye. La cubierta antimanipulación queda sin precio | V los precios; cálculo propio |
| Modos de fallo y mantenimiento | Despegado o raspado, pintura o metal bajo la placa que anula el campo, vandalismo, relé en vivo, descuido del instalador al no revocar la antigua, y navegador que cambia el soporte de Web NFC. Mantenimiento con revisión periódica propuesta, reserva ya provisionada y revocación al sustituir | NV las periodicidades; R Web NFC |
| Ciclo de vida y retirada | Sin batería: retención de 50 años y 200.000 escrituras, y un contador que no se agota en la práctica [V, sección 3]. Al retirar, se revocan las claves, se recoge la placa y se anota la baja en el libro. Que una placa pasiva cuente como aparato eléctrico a efectos de residuos sigue abierto (sección 8) | V el chip; NV la clasificación |
| Prueba rápida de aceptación | Leer cada placa con dos móviles distintos, comprobar que el contador crece y que el mensaje repetido se rechaza, y verificar en la recepción del lote la firma de originalidad con Read_Sig, que protege de copias de circuitos de otra marca pero no de la emulación de un chip concreto. Sobre metal, repetir treinta toques en la superficie real. Duración estimada de 20 minutos por centro | R los protocolos; V que la firma de originalidad exista |

### 4.5 Modelo D, terminal fijo con tarjeta personal (G4, G5 con corroboración)

El modelo D invierte el reparto del C: el lugar lo da un terminal fijo de la empresa y la persona lo aporta una tarjeta. Elimina la dependencia del móvil personal, y por eso ofrece una alternativa real al trabajador que no quiere usar el suyo.

| Aspecto | Detalle | Marca |
|---|---|---|
| Equipos y componentes | Un terminal fijo con NFC por acceso: Sunmi M3 a 338,80, Sunmi CPad de 11 pulgadas a 470,80, Tab Active5 a 529,00, Chainway P100 BC a 683,93. Como alternativa, el microquiosco Newland Manta III a 743,40, con PoE y kit de pared pero con NFC sin confirmar, que obligaría a añadir un lector, por ejemplo el uTrust 3700 IG de IP65 a 105,00. Tarjetas de PVC con NTAG 424 DNA a 0,95 desde 200 unidades. Soporte antimanipulación, alimentación continua y SIM o red sin precio | V los precios; NV el resto |
| Requisitos mínimos | NFC frontal o lector externo, Android 10 o superior para el modo kiosco, alimentación continua o PoE, IP54 en interior, soporte con grado IK07 o IK08, PIN en el terminal contra el préstamo de tarjetas y cola cifrada local para trabajar sin red | R Android 10; NV el resto |
| Nivel de garantía | G4, y G5 con corroboración independiente | R |
| Tiempo de instalación | De 1 a 2 horas por terminal, con enrolado previo en el sistema de gestión y prueba de lectura en sitio | NV |
| Coste relativo | Medio a alto por acceso: de 300 a 750 euros por terminal según el listado, más soporte y conectividad sin precio, y alrededor de un euro por tarjeta. Es más caro por centro que el modelo C y más barato por trabajador cuando la plantilla es estable | V el orden; NV la comparación |
| Modos de fallo y mantenimiento | Tarjeta prestada o perdida, batería, pantalla rota, robo del terminal, red caída, actualización que saca el terminal del kiosco. Mantenimiento con gestión remota y el interruptor de revocación inmediata de CLAUDE.md | NV |
| Ciclo de vida y retirada | La batería y la pantalla limitan. Al retirar, borrado remoto, recogida y gestión de residuos con batería. Las tarjetas se revocan por separado, con el autor registrado en el libro | NV |
| Prueba rápida de aceptación | Leer veinte tarjetas, comprobar el PIN, cortar la red y verificar la cola cifrada, reiniciar y confirmar que el terminal vuelve al kiosco, y probar el borrado remoto. Duración estimada de 45 minutos | NV |

### 4.6 Modelo H, PDA rugerizada (G4)

El modelo H se reserva para zonas críticas, vigilancia nocturna, guantes y entornos hostiles. La lectura de NFC es nativa, lo que permite validaciones más ricas que en el navegador.

| Aspecto | Detalle | Marca |
|---|---|---|
| Equipos y componentes | Sunmi L3 a 479,60 (IP68, doble NFC, escáner 2D, batería intercambiable en caliente), Sunmi M3 a 338,80 (IP65), XCover7 EE a 299,00 (IP68, MIL-STD-810H), variante del L3 con escáner Zebra a 646,80, Chainway P100 BC a 683,93. El Landi M20SE a 346,75 no declara NFC en la ficha leída. Ulefone y Oukitel, nombrados en CLAUDE.md, no se pudieron leer. Complementos: funda, base de carga y batería de repuesto sin precio, salvo la funda Mobilis a 20,90 | V los precios; NV las bases |
| Requisitos mínimos | NFC nativo, IP65 como mínimo y mejor IP68, caída de 1,2 a 1,5 m, temperatura de -10 a +50 °C o más, batería sustituible, actualizaciones de seguridad durante todo el contrato y compatibilidad con gestión de dispositivos | V los datos de ficha; NV la propuesta |
| Nivel de garantía | G4 | R |
| Tiempo de instalación | De 15 a 30 minutos por unidad para enrolar y probar, sin obra | NV |
| Coste relativo | Medio a alto por equipo, del orden de 300 a 700 euros según el listado, y es un coste por puesto o por turno más que por centro | V el orden |
| Modos de fallo y mantenimiento | Batería, caídas por encima de lo certificado, pantalla rayada, pérdida, y fin de parches. Con batería sustituible, el cambio es inmediato en campo | V que existan baterías sustituibles; NV el resto |
| Ciclo de vida y retirada | El ciclo de parches se anuncia con cifras que difieren entre revendedores (Samsung de 5 a 7 años) o sin verificar (Crosscall, 7 años) **[R]**. Retirada con borrado remoto y recogida de batería como residuo | R |
| Prueba rápida de aceptación | Cincuenta lecturas con guantes de trabajo, caída de prueba desde la altura certificada en un entorno controlado, medición de la autonomía de un turno completo y borrado remoto. Duración estimada de 60 minutos | NV |

### 4.7 Modelo F, señales independientes del cliente (se suma y sube el nivel)

El modelo F no es un método principal: corrobora otro modelo con sistemas que el cliente ya tiene, como una alarma, un armario de llaves, un control de accesos o un sensor. La cobertura real de cada fabricante está sin verificar **[R]**, y la telemática de vehículos y el vídeo se descartan por su riesgo laboral.

| Aspecto | Detalle | Marca |
|---|---|---|
| Equipos y componentes | Integración con los sistemas del cliente por API o exportación. Si el cliente no tiene ninguno, piezas que OpskrOn puede aportar: sensores de apertura (Ingics iBS05H a 24,90), de movimiento (iBS09PIR a 59,00), pasarela BLE (iGS03 a 69,00) y lectores de control de accesos (LabKey Next a 116,10, unidades de control de 242,00 a 459,00). Deister y Loxone aparecen en informes previos como fabricantes con llaves y accesos, sin lectura propia | V los precios; R los fabricantes |
| Requisitos mínimos | Reloj sincronizado con el del sistema del cliente, correspondencia clara entre credencial y persona, base jurídica para tratar esas señales, y un acuerdo de integración con el cliente | NV |
| Nivel de garantía | No tiene nivel propio: suma una corroboración independiente y puede subir el resultado hasta G5 | R |
| Tiempo de instalación | Desde horas, con un sensor, hasta semanas, con una integración que depende del cliente | NV |
| Coste relativo | Muy variable. Los componentes aportados por OpskrOn cuestan de 25 a 460 euros por pieza en el listado, y la integración con sistemas ajenos no tiene cifra | V el rango; sin dato la integración |
| Modos de fallo y mantenimiento | Cambios de firmware o de configuración en el sistema del cliente, desfase de reloj, baja de credenciales no comunicada, y sensor con pila agotada. Se mantiene con un inventario de integraciones y alertas por señal ausente | NV |
| Ciclo de vida y retirada | Al terminar el contrato se desconectan las integraciones, se borran los mapas de credenciales y se devuelven o retiran los sensores propios | NV |
| Prueba rápida de aceptación | Provocar un evento de prueba en el sistema del cliente, como un desarmado o una apertura, y comprobar que llega con hora y persona correctas al libro y que se correlaciona con el toque principal. Duración estimada de 30 minutos | NV |

### 4.8 Modelo E, ancla local (G5)

El modelo E añade un nodo del centro que co firma el evento por la red local, también sin internet, y alcanza el nivel más alto. Entra en la segunda fase del plan y exige un certificado HTTPS local válido. No se encontró ningún producto de ancla local en las fuentes accesibles: es un componente que OpskrOn tendría que definir, de modo que lo que sigue es una descripción de clases de componentes y no una lista de modelos.

| Aspecto | Detalle | Marca |
|---|---|---|
| Equipos y componentes | Un nodo de red local de bajo consumo con almacenamiento cifrado, alimentación con respaldo por batería o SAI, conmutador con PoE, enrutador y certificado HTTPS local. Piezas leídas que cubren una parte: lector uFR Zero Online con Ethernet a 145,00, que envía HTTP POST y se programa, y pasarela iGS03 con PoE a 69,00. Ningún nodo completo con precio. Las estimaciones internas de 50 a 150 euros por centro del modelo de acceso seguro son una cifra propia | V las piezas; NV el nodo y su coste |
| Requisitos mínimos | Ethernet o PoE, reloj fiable con sincronización, arranque verificado, claves protegidas contra extracción física, certificado local con renovación, y funcionamiento sin internet durante al menos un turno completo | NV |
| Nivel de garantía | G5, junto con corroboración independiente y terminales gestionados con atestación | R |
| Tiempo de instalación | De 2 a 4 horas por centro, más la configuración de red del cliente | NV |
| Coste relativo | Medio a alto. Al coste del nodo se suman la instalación y la coordinación con el responsable de red del cliente, que no tienen cifra. Solo compensa donde la exigencia máxima lo justifica | NV |
| Modos de fallo y mantenimiento | Corte eléctrico, cambio de la red del cliente, certificado caducado, deriva del reloj, robo del nodo y fin de soporte del firmware. Mantenimiento con renovación automática de certificados, vigilancia remota y reposición | NV |
| Ciclo de vida y retirada | Si OpskrOn comercializa el nodo con su marca, asume las obligaciones de fabricante, incluida la ciberresiliencia del software que lo acompañe (sección 8). Al retirar se borran las claves, se recoge el nodo y se retira el certificado | R la ciberresiliencia; NV el resto |
| Prueba rápida de aceptación | Desconectar internet y comprobar la co firma, cortar y restablecer la corriente y verificar el rearranque, caducar el certificado en un banco y comprobar el aviso, y medir el retardo de la co firma. Duración estimada de 60 minutos | NV |

## 5. Comparación entre modelos, de rápido a robusto

La tabla ordena los modelos por nivel de garantía creciente y, dentro de la misma garantía, por la dependencia de infraestructura nueva. Se muestra además el orden por rapidez de implantación, porque los dos criterios no coinciden: el modelo B se instala antes que el C pero alcanza una garantía menor.

| Orden de robustez | Modelo | Garantía | Orden por rapidez | Tiempo por centro | Hardware por centro, precio de listado | Depende de red | Depende del móvil personal | Debilidad principal |
|---|---|---|---|---|---|---|---|---|
| 1 | A QR fijo | G1 | 1 | De 5 a 10 min por punto [NV] | Sin precio leído | No para escanear | Sí | Se fotografía y se reenvía |
| 2 | B QR que cambia | G3 | 2 | De 30 a 60 min [NV] | Tableta de 471 a 529 euros más soporte | Para validar sin degradación | Sí | Reenvío en vivo y dispositivo alimentado |
| 3 | G puente de cuadrilla | G3 | 4 | De 30 a 60 min por supervisor [NV] | Terminal de 299 a 479 euros por supervisor | No, sube después | No | Reserva normativa y orden de eventos |
| 4 | C placa NFC y móvil | G4 | 3 | De 45 a 60 min en centro pequeño [NV] | De 2,37 a 3,24 euros de etiquetas más lector por proyecto | No, cola cifrada | Sí | Relé en vivo e iPhone sin contenedor nativo |
| 5 | D terminal con tarjeta | G4, G5 con corroboración | 5 | De 1 a 2 h por terminal [NV] | Terminal de 339 a 743 euros más soporte | No, cola cifrada | No | Tarjeta prestada y coste por acceso |
| 6 | H PDA rugerizada | G4 | 6 | De 15 a 30 min por unidad [NV] | De 299 a 684 euros por equipo | No, cola cifrada | No | Coste por puesto y ciclo de parches |
| 7 | F señales del cliente | Suma | 7 | De horas a semanas [NV] | De 25 a 460 euros por pieza propia | Según el sistema | No | Depende de cada sistema del cliente |
| 8 | E ancla local | G5 | 8 | De 2 a 4 h [NV] | Sin precio leído; 50 a 150 euros interno [NV] | No, funciona sin internet | No | Producto por definir y certificado local |

Dos matices explican el orden. El modelo G queda por debajo del C solo por su nivel de garantía, y su rapidez de implantación es menor que la del C porque exige aplicación nativa. El modelo F queda por encima de los demás en robustez potencial porque eleva el resultado, pero no se puede desplegar solo.

## 6. Recomendaciones de arranque para la primera pyme de limpieza con varios centros

La recomendación respeta la idea de que el móvil personal no puede ser el único camino y la de que los centros pequeños, numerosos y con pocos trabajadores favorecen la placa. Se propone un arranque en cuatro pasos, cada uno aprobado antes de ejecutarse, como pide CLAUDE.md.

**Paso 1, semana inicial: modelo A como respaldo y modelo C en dos centros piloto.** Se imprime un QR por centro como respaldo para iPhone y para cualquier fallo de la placa, y se instalan placas NTAG 424 DNA en dos centros con móvil Android con NFC. La compra mínima del piloto, con los precios de listado, es de 100 pegatinas Ø22 a 0,79 euros, que suman 79 euros, un lote de discos antimetal Ø22 a 1,08 euros para las puertas metálicas, y dos lectores para probar la compatibilidad antes de comprar más: el uTrust 3700 F a 44,96 euros y el ACR1252U a 48,30 euros. Cada línea de ShopNFC exige un mínimo de 10 unidades. Con 3 etiquetas por centro, 100 pegatinas cubren más de 30 centros. Los móviles Android de los trabajadores son los suyos, con las precauciones jurídicas de la descripción ampliada, y el terminal de empresa de referencia para supervisores es el XCover7 EE a 299,00 euros.

**Paso 2: ampliar el modelo C a todos los centros y resolver el iPhone.** Si más de una pequeña parte de la plantilla usa iPhone, se decide entre mantener el modelo A para ellos o encargar el contenedor nativo, que resuelve a la vez el NFC en iOS, la atestación y las claves de dispositivo. La decisión se toma con un criterio numérico: la proporción de iPhone en el piloto.

**Paso 3: modelo D donde haya un acceso fijo y una plantilla estable.** Un terminal Android con NFC de la gama de 340 a 530 euros y tarjetas a alrededor de un euro. Se despliega solo en los centros donde el móvil personal es un problema real o la alternativa sin coste para el trabajador no está documentada. El modelo B se usa únicamente donde ya exista una tableta, porque su garantía es menor que la del C y su coste de tableta por centro es mayor.

**Paso 4: los demás modelos solo bajo demanda.** El modelo H aparece si el cliente tiene vigilancia nocturna o entornos con guantes, algo poco frecuente en limpieza. El G queda condicionado a la revisión de un laboralista sobre el real decreto de registro digital. El E y el F se ofrecen cuando un cliente exija el máximo nivel y se haya definido el producto del nodo.

**Qué no comprar todavía.** No se compran cubiertas ni soportes de pared hasta tener presupuesto, no se compra un lote grande de discos antimetal Ø29, que siguen sin stock, y no se compra ningún lector adicional hasta que el piloto compruebe cuál ejecuta el flujo completo de autenticación y configuración de SDM.

## 7. Proveedores y fabricantes candidatos

### 7.1 Estado de lectura

La tabla separa lo leído de lo que solo se conoce por informes previos. Un candidato sin lectura se marca NV, con el host que habría que permitir. Las columnas de estado se refieren a esta sesión.

| Candidato | País | Qué ofrece | Estado de lectura | Host a permitir si no se leyó |
|---|---|---|---|---|
| ShopNFC y rfid.it (Sinfotech) | Italia | Etiquetas, tarjetas, lectores, terminales, balizas, pasarelas, codificación, peticiones a medida | [V, leídos hoy] | Ninguno |
| NXP | Países Bajos | Chip NTAG 424 DNA y TagTamper | [V, hojas técnicas releídas] | Ninguno |
| Identiv y Hirsch Secure | Estados Unidos | Lectores uTrust y inlays NTAG 424 DNA TT | [R; ficha de lector leída en ShopNFC] | www.identiv.com y el host de Hirsch Secure, por confirmar |
| ACS | Hong Kong | Lectores ACR122U, ACR1252U y otros | Solo el precio en ShopNFC; la ficha oficial no | www.acs.com.hk y store.acs.com.hk |
| D-Logic | Croacia [NV] | Lectores uFR, incluidos los de Wi-Fi y Ethernet | Ficha en ShopNFC leída; sitio oficial no | www.d-logic.com |
| HID Global | Estados Unidos | OMNIKEY | Solo precio en ShopNFC | www.hidglobal.com |
| Socket Mobile | Estados Unidos | Lector Bluetooth D751 | Solo precio en ShopNFC | www.socketmobile.com |
| Samsung | Corea del Sur | XCover7 EE, Tab Active5, Knox | Ficha de ShopNFC leída; sitio oficial no | www.samsung.com |
| Sunmi | China | Terminales L3, M3, V3, CPad | Fichas de ShopNFC leídas; sitio oficial no | www.sunmi.com |
| Landi | China | M20SE y M10SE | Ficha de ShopNFC leída; sitio oficial no | www.landi.com |
| Newland | China | Microquiosco Manta III y lectores | Ficha de rfid.it leída; sitio oficial no | www.newlandaidc.com |
| Chainway y Oona | China | Tabletas rugerizadas y de pantalla grande | Listado de rfid.it leído | www.chainway.net |
| Confidex, ahora Beontag, e Ingics | Finlandia, Taiwán [NV] | Balizas y sensores BLE, pasarelas | Fichas de ShopNFC leídas; sitios oficiales no | www.beontag.com y www.ingics.com |
| Tageos | Francia | Inlays y sellos antimanipulación | [R; sitio no leído] | www.tageos.com |
| Avery Dennison | Estados Unidos | Inlays Circus Pro | Ficha de rfid.it leída | www.averydennison.com |
| Zebra, Honeywell, Datalogic, Crosscall | Varios | Terminales de gama empresarial | [R, sin lectura] | www.zebra.com, www.honeywell.com, www.datalogic.com y www.crosscall.com |
| Ulefone y Oukitel | China | Móviles rugerizados de gama baja, nombrados en CLAUDE.md | [R, sin lectura] | www.ulefone.com y www.oukitel.com |
| Deister, FEIG | Alemania | Rondas, llaves y antenas para metal | [R, sin lectura] | www.deister.com y www.feig.de |

### 7.2 Hallazgos que corrigen documentos previos

Hay tres datos leídos hoy que conviene incorporar a los documentos del repositorio, sin que este estudio los modifique. El disco antimetal NTAG 424 DNA de Ø22 mm de ShopNFC figura hoy en stock con existencias altas, y la lista de materiales lo marca como sin stock el 21 de noviembre. El lector uTrust 3700 F tiene un precio de listado de 44,96 euros, coherente con los 39,96 euros de la lista de materiales, que corresponden al tramo de 10 unidades. Las pegatinas antimanipulación disponibles en rfid.it usan NTAG213 TT y no el NTAG 424 DNA, lo que refuerza que la antimanipulación del modelo C sigue necesitando un presupuesto a medida.

### 7.3 Hosts bloqueados que se probaron una vez

Se probaron y fueron rechazados por el proxy, sin rodeos, estos hosts: www.ulefone.com, www.oukitel.com, www.zebra.com, www.honeywell.com, www.crosscall.com, www.samsung.com, www.identiv.com, www.acs.com.hk, www.feig.de, www.deister.com, www.beontag.com, www.tageos.com, www.sunmi.com, www.landi.com, www.newlandaidc.com, www.ingics.com, www.d-logic.com, www.hidglobal.com, www.socketmobile.com, www.chainway.net, www.averydennison.com, www.datalogic.com, www.mobilis.com, www.etsi.org, www.iec.ch, www.cenelec.eu, ec.europa.eu, www.miteco.gob.es, avance.digital.gob.es, www.nordicsemi.com, www.eurosmart.com, developer.mozilla.org, caniuse.com, www.bluetooth.com y nfc-forum.org. Las normas de IEC, CENELEC y ETSI son de pago, de modo que permitir esos hosts no garantiza poder leerlas.

## 8. Normas y certificaciones aplicables al hardware

Esta sección recoge solo lo que se leyó. Lo que no se pudo leer figura al final como pendiente.

### 8.1 Marcado CE y evaluación de la conformidad

El marcado CE lo coloca únicamente el fabricante o su representante autorizado, y con él el fabricante asume la responsabilidad de la conformidad con todos los requisitos de armonización aplicables **[V, Reglamento (CE) n.º 765/2008, artículo 30]**. Una declaración UE de conformidad y la documentación técnica se conservan hasta diez años después de la introducción en el mercado del equipo radioeléctrico **[V, Directiva 2014/53/UE, artículo 10.4]**. Un importador o distribuidor que comercializa un equipo con su nombre o marca, o lo modifica de forma que afecte a su conformidad, asume las obligaciones del fabricante **[V, Real Decreto 188/2016, artículo 13]**. Es la consecuencia directa de decidir entre revender y marcar con marca propia: si OpskrOn vende hardware de otras marcas con su CE, sus obligaciones son las de un distribuidor, y si lo comercializa con su nombre, son las de un fabricante. El propietario ya señaló que OpskrOn tendrá hardware de marca propia, de modo que esa decisión es la primera de la sección 9.

### 8.2 Directiva de equipos radioeléctricos y lectores NFC

La Directiva 2014/53/UE se aplica a los equipos que emiten o reciben intencionadamente ondas radioeléctricas a fines de radiocomunicación o radiodeterminación, y define las ondas radioeléctricas como las de frecuencias inferiores a 3000 GHz, lo que incluye los 13,56 MHz del NFC **[V, artículos 2.1.1 y 2.1.4]**. Los requisitos esenciales son la seguridad y la salud, la compatibilidad electromagnética conforme a la Directiva 2014/30/UE y el uso eficiente del espectro, y para ciertas categorías la protección de los datos personales, la protección contra el fraude y la no degradación de la red **[V, artículo 3]**. El texto leído no menciona RFID, etiquetas ni NFC, y de ahí que el tratamiento de cada pieza sea una interpretación:

| Pieza | Tratamiento | Marca |
|---|---|---|
| Móvil, tableta o PDA con NFC | Equipo radioeléctrico con el marcado CE de su fabricante. OpskrOn, si solo lo revende, es distribuidor y comprueba el CE, la documentación y las instrucciones en castellano | V el marco; NV la aplicación |
| Lector NFC alimentado, de mesa o integrado en un terminal | Genera un campo de 13,56 MHz con el que se comunica con la etiqueta, lo que encaja en la definición del artículo 2.1.1. Los lectores leídos declaran CE, RoHS2, REACH y WEEE en la ficha del vendedor. Esa declaración es del vendedor y no sustituye a la declaración UE de conformidad | V el texto y la declaración del vendedor; NV la conclusión |
| Etiqueta o placa NFC pasiva | Eurosmart sostiene que los productos RFID pasivos sin batería no son equipo radioeléctrico a efectos de la RED, y hay posiciones contrarias. No se pudo leer la guía de la Comisión | [R, posiciones en conflicto] |
| Equipo conectado a internet | El Reglamento Delegado (UE) 2022/30 exige requisitos de ciberseguridad desde el 1 de agosto de 2025 y el Reglamento Delegado (UE) 2026/339 lo deroga desde el 11 de diciembre de 2027, cuando se aplica el Reglamento de Ciberresiliencia (UE) 2024/2847 en bloque, con notificaciones desde el 11 de septiembre de 2026 | R |

La recomendación de proceso es pedir al fabricante de las placas una declaración escrita de si el producto es equipo radioeléctrico, o su declaración UE de conformidad, conservarla, y consultar al ministerio competente si el fabricante no la da. Para los lectores y terminales que OpskrOn venda o alquile, se exige la declaración UE de conformidad antes de comprar el lote.

### 8.3 Seguridad eléctrica y compatibilidad electromagnética

La Directiva de baja tensión 2014/35/UE se aplica al material eléctrico con una tensión nominal de entre 50 y 1000 V en corriente alterna y de entre 75 y 1500 V en corriente continua **[V, artículo 1]**. Los cargadores y fuentes de alimentación de los terminales fijos se mueven en ese entorno, y los propios terminales de baja tensión quedan cubiertos por el requisito de seguridad de la Directiva de equipos radioeléctricos. La compatibilidad electromagnética remite a la Directiva 2014/30/UE, descargada pero no analizada en detalle. Las normas armonizadas concretas, como la serie ETSI EN 300 330 para dispositivos de corto alcance en 13,56 MHz o la norma de seguridad de equipos de tecnología de la información, no se pudieron leer y se citan solo como pendientes de lectura **[NV]**.

### 8.4 RoHS

La Directiva 2011/65/UE prohíbe en los aparatos eléctricos y electrónicos introducidos en el mercado el plomo, el mercurio, el cromo hexavalente y los polibromobifenilos y polibromodifeniléteres por encima del 0,1 % en peso de material homogéneo, y el cadmio por encima del 0,01 % **[V, artículo 4 y anexo II]**. Cubre, entre otras categorías, los equipos de informática y telecomunicaciones, los instrumentos de vigilancia y control y los demás aparatos no clasificados **[V, anexo I]**. El fabricante elabora la documentación técnica, hace el control interno del módulo A, redacta la declaración UE de conformidad y coloca el marcado CE **[V, artículo 7]**. España la transpone con el Real Decreto 219/2013, que define los aparatos eléctricos y electrónicos con los mismos límites de tensión de 1000 V en alterna y 1500 V en continua **[V, artículo 3]**. Si OpskrOn comercializa sus placas con marca propia, debe poder aportar el control RoHS del fabricante del inlay.

### 8.5 Residuos de aparatos y baterías

El Real Decreto 110/2015 obliga a los productores de aparatos eléctricos y electrónicos a inscribirse en el Registro Integrado Industrial **[V, artículo 8]** y a organizar la recogida separada de los residuos profesionales mediante sistemas de responsabilidad ampliada **[V, artículo 26]**. Productor es, entre otros, quien fabrica con su marca o revende aparatos con su marca **[R, artículo 3.h, leído en el informe de normativa del modelo C y no releído hoy]**. Si una placa pasiva es un aparato eléctrico y electrónico sigue abierto: la definición incluye los aparatos que necesitan "campos electromagnéticos para funcionar", y una etiqueta pasiva funciona alimentada por el campo del lector **[V el texto; NV la clasificación]**. Los lectores y terminales lo son sin duda.

Para las baterías, el Reglamento (UE) 2023/1542 obliga a que las baterías portátiles incorporadas en un producto sean fácilmente extraíbles y sustituibles por el usuario final con herramientas comerciales, con instrucciones disponibles en línea, y esa obligación se aplica desde el 18 de febrero de 2027 **[V, artículos 11 y de aplicación, en el texto original]**. Se exceptúan, entre otros, los aparatos diseñados específicamente para un entorno sujeto a salpicaduras, corrientes de agua o inmersión y destinados a ser lavables o aclarables, cuya batería puede ser extraíble solo por profesionales independientes **[V, artículo 11.2.a]**. Que un terminal rugerizado de campo encaje en esa excepción no se puede afirmar con el texto leído, porque exige que esté destinado a ser lavable o aclarable, y es una cuestión para un abogado de producto. Las enmiendas posteriores al texto original no se revisaron **[NV]**. El Real Decreto 106/2008 sobre pilas, vigente en España, no se pudo leer **[NV]**.

### 8.6 Grados IP e IK

Los códigos IP proceden de la norma IEC 60529, y el IP69K de la norma alemana DIN 40050-9, pensada para equipos sometidos a chorros de alta presión y temperatura **[R, Wikipedia]**. El código IK, definido en la norma EN 62262, asigna 5 julios al IK08 y 20 julios al IK10 **[R, Wikipedia]**. Las fichas leídas declaran estos grados, y la comprobación efectiva queda para las pruebas de aceptación de cada lote. Las normas completas no se pudieron leer.

### 8.7 Protección de datos y otras normas de producto

La Directiva (UE) 2024/2853 de responsabilidad por productos defectuosos se aplica a los productos puestos en el mercado después del 9 de diciembre de 2026 e incluye el software **[R]**. El detalle de datos personales y registro de jornada de cada modelo está en `docs/MODELO_REPORTE_ACCESO_SEGURO.md`. La prevención de riesgos laborales de la instalación, incluido el trabajo en altura, no se ha verificado **[NV]**.

## 9. Decisiones para el propietario

1. **Revender o marcar con marca propia.** Condiciona el CE, la RoHS, la RED, la inscripción como productor, la garantía y la ciberresiliencia. La recomendación de los informes previos es revender terminales y lectores y limitar la marca propia a la placa personalizada fabricada por un tercero, tras consultar al ministerio. Esta decisión no puede delegarse en un agente.
2. **Presupuesto de antimanipulación.** Autorizar la petición a Identiv, Beontag y Tageos de una etiqueta antimanipulación con NTAG 424 DNA, con plazo, mínimo, claves propias y declaración de conformidad.
3. **Soportes y cubiertas.** Autorizar una petición de presupuesto a ShopNFC y a un proveedor de rotulación o cerrajería técnica para cubierta atornillada y soporte de pared de tabletas, con grado IK07 o IK08.
4. **Compra del piloto.** Aprobar la compra mínima del paso 1 de la sección 6: pegatinas Ø22, discos antimetal Ø22 y dos lectores, para probar la compatibilidad con el NTAG 424 DNA antes de pedir lotes.
5. **Contenedor nativo.** Decidir con un criterio numérico, la proporción de iPhone y la necesidad de atestación, si el cliente será PWA pura o llevará contenedor nativo, lo que también resuelve el modelo G y la atestación del modelo D.
6. **Permisos de red.** Autorizar los hosts de la sección 7.3 que interesen, empezando por Samsung, Identiv, ACS, Beontag, Tageos, Sunmi y MDN con caniuse, para releer Web NFC y cerrar la lectura de los fabricantes.
7. **Terminal fijo del modelo D.** Elegir una gama única de terminal para reducir el soporte, y comprobar en la ficha oficial que incluye NFC.
8. **Revisión laboralista del modelo G.** Pedir la revisión antes de ofrecerlo como estándar.
9. **Producto del modelo E.** Decidir si OpskrOn definirá un nodo propio o lo pospone hasta que un cliente lo exija.

## 10. Lo que este estudio no es

No incluye ningún precio de instalación, de mano de obra, de soporte ni de nodo, porque ninguna fuente leída los ofrece. Los tiempos de instalación, las periodicidades de mantenimiento y los mínimos propuestos son protocolos escritos sin hardware delante y se validan con el piloto. Los precios de listado cambian con frecuencia, no indican el IVA y no incluyen envío. Los niveles de garantía son estimaciones sin datos medidos. Ninguna ficha leída confirma la compatibilidad de un lector con el NTAG 424 DNA ni la de un terminal con el modo kiosco, y los dos puntos se prueban con hardware real antes de comprar lotes.
