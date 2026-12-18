# Área 1: lectores NFC/RFID y control de acceso (versión completa, 27-11-2026, verificada el 28-11-2026)

Fecha: 27-11-2026. Actualizado el 28-11-2026 con lecturas en fuente primaria (sección 7). Sustituye al borrador parcial de 26-11-2026 (`hardware_2026-11-26/1_lectores_y_acceso.md`), que no se modifica. Este documento sigue D-024: cada decisión de hardware se presenta con su ficha y la marca de verificación de cada dato.

Estado: parcialmente verificado. Los créditos de Firecrawl se repusieron el 28-11-2026 y se leyeron en fuente primaria los datos de NXP, ACS, Identiv, FEIG, Elatec y D-Logic que indica la sección 7. Quedan sin leer los precios de fabricante, las licencias de los SDK de cada proveedor y buena parte de los lectores de la sección 5. Este documento no autoriza ninguna compra.

## Marcas

- **V**: leído el 28-11-2026 en la fuente primaria. Cada V remite a una fuente con código F1 a F9, cuya URL y resultado constan en la sección 7.
- **V\***: marcado V en una lectura del 24 o 26-11-2026, según consta en el repositorio. No se ha releído hoy.
- **R**: fuente secundaria. Incluye fragmentos de buscador y snippets de revendedores.
- **NV**: sin verificar. Es la propuesta de OpskrOn o una inferencia.

## 1. Resumen

Ningún lector leído en fuente primaria declara de forma explícita el modo SDM/SUN del NTAG 424 DNA, con una excepción. El software NT4H de D-Logic declara lectura SDM y SUN para los modelos µFR Nano, Nano Online, Classic, Classic CS, Advance y XL (F9, V). El uTrust 3700 F de Identiv no lo declara en su hoja de datos (F6, V), aunque un distribuidor sí lo anunciaba (R). La ficha vigente del CPR74 de FEIG no menciona el NTAG 424 DNA (F7, V), y la matriz de transpondedores de Elatec para FW 5.20 tampoco lo nombra (F8, V).

El criterio que importa sigue siendo una prueba concreta: que el lector transmita APDU ISO/IEC 14443-4 sin alterarlas y que la autenticación AES del chip funcione con una placa real. Ninguna ficha basta para decidirlo, y la sección 4 fija esa prueba.

Por capacidad, el ACR1552U de ACS sigue siendo candidato para provisión. Su ficha declara ISO 14443 tipo A y B, partes 1 a 4, una ranura SAM ISO 7816 de clase A y soporte para iOS y iPadOS 16 o superior (F4 y F5, V). Ha perdido la ventaja que tenía en el borrador: su ficha no nombra el NTAG 424 DNA, y el dato de APDU extendido de 64 kB no aparece en F4 ni en F5. Su precio de tienda ronda los 46 a 50 euros (R).

El software de D-Logic para µFR merece la prueba prioritaria junto con el ACR1552U, porque es el único fabricante leído que declara SDM y SUN. Su origen, la licencia de su SDK y su precio no se han leído (NV). El µFR Zero del borrador no aparece en la lista de modelos de F9 (V).

Para control de acceso, el HID Signo y el AXIS A4130-E declaran credenciales como Seos, iCLASS SE y DESFire, y no declaran NTAG 424 DNA (R, no reverificado). Un lector de puerta no es necesario para fichar con la placa: el móvil lee la URL de la placa sin lector propio. El control de acceso se trata como camino separado, con sus propias credenciales.

Conclusión operativa: no se recomienda comprar ningún lector hasta superar la prueba de la sección 4. La compra de D-016 sigue suspendida por D-024, y este estudio no autoriza ninguna compra.

## 2. Tabla de candidatos

### 2.1 Chip de referencia (NTAG 424 DNA)

| Dato | Valor | Marca | Fuente |
|---|---|---|---|
| Temperatura de operación | -25 a 70 °C | V | F1, parámetro Tamb del datasheet Rev. 3.0 (31-01-2019) |
| Memoria de usuario | 416 bytes | V | F1: tres ficheros de 32, 256 y 128 bytes, que suman 416 |
| Alcance | Hasta 10 cm, según la antena | V\* | Misma hoja, no releído el alcance |
| Contador SDMReadCtr | 24 bits sin signo | V | F1: "SDMReadCtr is a 24-bit unsigned integer". El comportamiento al llegar al límite sigue V\* |
| ISO/IEC 14443-4 y NFC Forum T4T | Sí | V | F1: cumple ISO/IEC 14443A-2/-3/-4; el título es "Secure NFC T4T compliant IC" |
| SDM/SUN con AES-128 en cada lectura | Sí | V | F1: "AES-128 cryptographic operation and a new Secure Unique NFC (SUN) Message feature"; F2 describe la verificación en servidor |
| AN12196, Rev. 2.0 | 4-03-2025 | V | F2, título "NTAG 424 DNA and NTAG 424 DNA TagTamper features and hints" |
| AN10922 | Diversificación de claves CMAC, Rev. 2.2 | V | F3: trata la diversificación de claves con MIFARE SAM AV3. No describe la autenticación AES del NTAG 424 DNA. Corrige la fila del borrador |
| Tarjeta/pegatina NTAG 424 DNA, 0,79 euros a 100 unidades | Precio de tienda | V\* | Estudio exhaustivo, 24-11. No hay precio de fabricante en F1 |

### 2.2 Lectores de provisión por USB (sobremesa)

| Producto | Fabricante | NTAG 424 DNA / SDM | Interfaz y seguridad | Precio | IP/IK | Marca por dato | Fuente |
|---|---|---|---|---|---|---|---|
| ACR1552U | ACS | No declarado en la ficha (F5) ni en la TSP 1.08 (F4), V. ISO 14443-4 sí: "ISO 14443 Type A & B Parts 1-4" (F5, V). APDU extendido de 64 kB: no aparece en F4 ni en F5 | USB-A o USB-C, PC/SC, CCID. Una ranura SAM ISO 7816 clase A (F4, V). Windows, Linux, macOS, Android, iOS y iPadOS 16 o superior (F5, V) | 46,49 € (aio.lv, con IVA); 49,90 € (ShopNFC) | No declarado (F5, V) | Interfaz, SAM, SO e ISO 14443-4: V. Precio: R. Diversificación y autenticación mutua con SAM: solo en la versión china de la ficha (R) | F4, F5 (28-11); precios de búsqueda de hoy |
| uTrust 3700 F | Identiv | No declarado. La hoja de datos (F6, V) nombra MIFARE Classic, Ultralight, Plus y la familia DESFire, FeliCa, Calypso, CD21 y NFC Forum Tag Types 1 a 4. No nombra NTAG ni DESFire EV1 a EV3 | USB CCID, PC/SC. Temperatura de funcionamiento de 0 a 50 °C (F6, V). Android 8 o superior: V\* | 44,96 € (ShopNFC), 44,955 € (rfid.it), 39,96 € desde 10 unidades | No declarado en F6 | Hoja del fabricante: V. Anuncio del distribuidor: R, no confirmado | F6 (28-11); distribuidor rfidlabel.com (R) |
| uTrust 3700 IG | Identiv | No declarado | USB, PC/SC, CE, RoHS2, REACH, WEEE declarados por el vendedor | 105,00 € | IP65; 0 a 60 °C | Precio y datos: V\*. Compatibilidad: NV | Estudio exhaustivo, 24-11 |
| TWN4 MultiTech (T4DT-FB2BEL y similares) | Elatec | No nombrado. La matriz de transpondedores para FW 5.20 (F8, V) lista NTAG2xx y MIFARE DESFire EV1, EV2, EV3 y Light, y no menciona NTAG 4xx, NTAG 424 DNA, SUN ni SDM | USB (teclado, COM virtual, CCID/PC/SC 2.01), RS-232, dos ranuras SAM, SDK (V\*) | No obtenido | No declarado | Matriz: V, extraída por consulta y no leída tabla a tabla. Ficha de SAM y SDK: V\* | F8 (28-11); ficha técnica de Elatec, leída el 26-11 |
| ACR1252U | ACS | No declarado. ISO 14443-4 no verificado en lo leído | USB, PC/SC | 48,30 € (ShopNFC) | No declarado | Precio: V\*. Resto: NV | Estudio exhaustivo, 24-11 |
| ID CPR74 (módulo OEM) | FEIG | La ficha vigente (F7, V) no menciona NTAG 424 DNA ni SDM. Declara soporte de alto nivel para MIFARE DESFire y MIFARE PLUS. La nota de prensa de 2019 no se ha releído (R) | Módulo con 4 sockets SAM (F7, V). SDK para Windows, Linux y Raspberry Pi (F7, V). ISO 14443-4 no mencionado | No obtenido | No declarado | F7 (V, última modificación 19-12-2024); nota de 2019 sin releer | feig.de (F7, 28-11) |
| ID CPR30pro, CPR70, CPR40 | FEIG | ISO 14443-4 completo en el CPR30pro, según resumen de búsqueda. NTAG 424 DNA no vinculado | No leída | No obtenido | No leído | R | feig.de (no leído) |
| µFR Nano, Classic, Advance y XL (D-Logic) | D-Logic | Lectura SDM y SUN para NT4H, declarada por el fabricante en su software (F9, V). µFR Zero no aparece en la lista (V) | USB\* y SDK con ejemplo en consola C (F9, V). Licencia del SDK: no declarada (NV) | No obtenido | No leído | F9 (V, metadatos de la página con fecha 14-11-2022) | d-logic.com (F9, 28-11) |
| OMNIKEY 5427 CK / 5022 | HID | NTAG 424 DNA no mencionado. Snippets citan iCLASS Seos, MIFARE Classic, DESFire EV1 y EV2 | No leída | 198,00 € (5427 CK, V\* como lector de apoyo Bluetooth) | No leído | Precio: V\*. Resto: R | ermes-online.it (no resuelve); estudio exhaustivo |
| PaSoRi RC-S300 | Sony | No comprobado. Snippets citan ISO 14443 A/B, ISO 18092 y FeliCa | USB | No obtenido | No leído | R | Snippet de tienda |

\* El tipo de interfaz de D-Logic es V\*, según el borrador, porque la página de F9 no lo detalla.

### 2.3 Lectores de provisión por Bluetooth o de apoyo

| Producto | Fabricante | NTAG 424 DNA / SDM | Interfaz | Precio | IP/IK | Marca por dato | Fuente |
|---|---|---|---|---|---|---|---|
| ACR1555U | ACS | No comprobado | BLE 5.2 con AES-128, USB-C, PC/SC, CCID; iPadOS 16 o posterior según la ficha de ShopNFC | 95,00 € (83,60 € desde 10) | No declarado | Precio: V\* (estudio exhaustivo) y R (ShopNFC). Compatibilidad: NV | ShopNFC, referencia LS-ACR1555U |
| ACR1255U-J1 | ACS | No declarado. ISO 14443-4 sí. Cifrado AES-128 del enlace BLE | BLE 4.0, USB CCID, PC/SC, batería | No obtenido | No declarado | V\* (borrador de 26-11) | acs.com.hk/…/403 (no releída hoy). La URL del ACR1252U del borrador devuelve este modelo |

### 2.4 Control de acceso (puertas y torniquetes)

Estas filas no se han releído en esta versión. Su marca sigue siendo R.

| Producto | Fabricante | NTAG 424 DNA / SDM | Credenciales declaradas | Interfaz | IP/IK | Precio | Marca por dato | Fuente |
|---|---|---|---|---|---|---|---|---|
| HID Signo 40 | HID (ASSA ABLOY) | No declarado | Seos, iCLASS SE, iCLASS, DESFire EV1, EV2 y EV3, MIFARE Classic. Apple Wallet y HID Mobile Access vía NFC | OSDP con canal seguro | No leído | No obtenido | R | hidglobal.com/products/readers/signo/40 (solo fragmento de búsqueda) |
| AXIS A4130-E | Axis | No mencionado | DESFire EV1 y EV2; la página regional añade EV3 (las páginas discrepan) | OSDP | IP65, IK07 (snippet) | No obtenido | R | axis.com (no resuelve en el borrador) |
| 2N, lector NFC OSDP 13,56 MHz (pedido 9151023) | 2N | No declarado | Mifare, HID iClass, DESFire, NFC | OSDP | No leído | No obtenido | R | 2n.com (fragmento de búsqueda) |

## 3. Fichas por candidato

Cada ficha responde a qué es, cómo se usa, con qué se combina, para qué sirve y por qué sí o por qué no. Las marcas de cada dato están en la tabla de la sección 2.

### Ficha 1. ACR1552U (ACS), lector de provisión de sobremesa

**Qué es.** Lector USB de sobremesa con ranura SAM. Lee tarjetas ISO 14443 tipo A y B, habla ISO 14443-4 y expone una interfaz PC/SC (F4, F5, V).

**Cómo se usa.** En provisión, OpskrOn envía APDU al chip desde una aplicación en el ordenador de preparación: selección de la aplicación NDEF, autenticación AES, cambio de claves y configuración de SDM. La ranura SAM ISO 7816 clase A (F4, V) podría guardar una clave maestra fuera del ordenador. La ficha no dice que la ranura sirva para diversificar claves. Ese dato solo aparece en la versión china de la ficha (R). El lector no verifica nada: solo transporta.

**Con qué se combina.** Con una aplicación de provisión propia (por construir o por adoptar tras revisar licencia, según el catálogo de reutilización), con el chip NTAG 424 DNA y con un SAM si se decide esa vía. La custodia de claves la define la política pendiente de aprobación 10.

**Para qué sirve.** Preparar las placas de cada centro, sin depender de la marca del móvil del cliente y sin pasar por el lector del cliente.

**Por qué sí.** Su ficha declara ISO 14443 partes 1 a 4, una ranura SAM y soporte para iOS y iPadOS 16 o superior (F5, V). Eso lo mantiene como candidato a probar. Precio de tienda de 46 a 50 euros (R). Hay un sustituto oficial del ACR122U, que ACS declara fuera de producción (V\*).

**Por qué no todavía.** Su ficha no nombra el NTAG 424 DNA ni SDM (F5, V). El dato de APDU extendido de 64 kB no aparece en la TSP 1.08 (F4) ni en la ficha (F5), así que deja de ser un argumento. La compatibilidad con la autenticación AES del chip sigue sin declararse. Hay que probarlo con una placa real antes de comprar.

**Prueba que lo decide.** Con una placa NTAG 424 DNA de fábrica: selección de la aplicación NDEF, autenticación AES, cambio de una clave de prueba y lectura de la URL con SDM. Si las cuatro pasan, queda aprobado para provisión.

### Ficha 2. uTrust 3700 F (Identiv), lector de provisión barato

**Qué es.** Lector USB de sobremesa, con interfaz CCID y PC/SC, para tarjetas sin contacto y NFC (F6, V).

**Cómo se usa.** Igual que la ficha 1, pero sin ranura SAM declarada (F6 no la menciona). Las claves deberían guardarse en el servidor o en el ordenador de preparación.

**Con qué se combina.** Con la misma aplicación de provisión que el ACR1552U. Su soporte en Android 8 o superior lo haría útil para una prueba de lectura de NDEF desde un terminal Android, pero esto no se ha probado.

**Para qué sirve.** Provisión de bajo coste si pasa la prueba.

**Por qué sí.** Es el más barato de los lectores de sobremesa leídos (44,96 euros, V\*) y su hoja de datos es pública y está leída (F6, V).

**Por qué no.** La hoja de datos no nombra el NTAG ni el DESFire EV1 a EV3 (F6, V). Corrige la marca V\* del borrador, que decía lo contrario. El distribuidor sí anuncia el NTAG 424 DNA (R), pero eso no sustituye a la declaración del fabricante, que no existe en F6. Se descarta como lector principal.

### Ficha 3. TWN4 MultiTech (Elatec), lector de provisión multifrecuencia

**Qué es.** Lector de sobremesa para tarjetas LF y HF. Se puede configurar con firmware y opciones. Admite teclado USB, puerto COM virtual, RS-232, CCID/PC/SC 2.01 y SDK con aplicaciones dentro del lector (V\*).

**Cómo se usa.** En provisión, la aplicación de OpskrOn se conecta por PC/SC o por COM virtual, o carga una aplicación en el propio lector a través del SDK. Sus dos ranuras SAM permitirían diversificación de claves, igual que en el ACR1552U, aunque esto no se ha releído.

**Con qué se combina.** Con el SDK de Elatec, con sus SAM y con el chip NTAG 424 DNA. La compatibilidad depende del firmware y de las opciones instaladas.

**Para qué sirve.** Provisión y, si el cliente lo pidiese, lectura en puerta por protocolo de Elatec.

**Por qué sí.** Tiene dos SAM y SDK (V\*). Es un fabricante con documentación técnica amplia.

**Por qué no.** La matriz de transpondedores para FW 5.20 no menciona NTAG 4xx ni NTAG 424 DNA (F8, V). Eso no prueba que el modelo no lo lea, porque la matriz se extrajo por consulta y la versión de firmware del modelo concreto no se conoce (NV). No hay precio. Hay que pedir la matriz al fabricante y revisar la versión de firmware del modelo.

### Ficha 4. ID CPR74 (FEIG), módulo OEM

**Qué es.** Módulo de lectura integrable en un equipo de terceros, sin carcasa propia. Su ficha vigente lo describe como módulo con 4 sockets SAM y soporte de alto nivel para MIFARE DESFire y PLUS (F7, V).

**Cómo se usa.** Dentro de un quiosco o de un terminal propio, enlazado al equipo por su interfaz de módulo.

**Con qué se combina.** Con un microcontrolador o un equipo anfitrión que controle el módulo, con sus SDK para Windows, Linux y Raspberry Pi (F7, V), y con el chip NTAG 424 DNA si se confirma.

**Para qué sirve.** Modalidad de quiosco fijo (modelo 2 del producto), o un lector propio en el futuro horizonte H2 de la visión de hardware.

**Por qué sí.** La ficha vigente confirma SAM y DESFire (F7, V), lo que lo hace interesante para un quiosco.

**Por qué no todavía.** La afirmación de NTAG 424 DNA que aparecía en el borrador venía de una nota de prensa de 2019 (R). La ficha vigente no la repite (F7, V), y la nota no se ha releído. Sin esa confirmación no hay base para el módulo en la prueba de provisión. El precio no se obtuvo y la ficha no muestra clasificación IP. Un módulo OEM exige un proceso de integración y certificación que no se ha valorado.

### Ficha 5. µFR Nano y familia µFR (D-Logic), lectores OEM con SDK

**Qué es.** Lectores multiprotocolo de tipo OEM. Su página de software NT4H declara lectura SDM y SUN del NTAG 424 DNA para los modelos µFR Nano, Nano Online, Classic, Classic CS, Advance y XL, como hardware recomendado (F9, V). El µFR Zero no aparece en esa lista (V).

**Cómo se usa.** Como lector de provisión o de quiosco, controlado por el SDK del fabricante, cuyo ejemplo está escrito en consola C (F9, V).

**Con qué se combina.** Con su SDK, que exige revisar la licencia antes de adoptar código. La página no declara la licencia (NV), y la política de OpskrOn exige leer el archivo LICENSE y evitar código copyleft.

**Para qué sirve.** Alternativa de provisión junto al ACR1552U, o lector de quiosco de bajo coste.

**Por qué sí.** Es el único fabricante leído en fuente primaria que declara lectura SDM y SUN del NTAG 424 DNA (F9, V). Eso lo sitúa a la cabeza de la prueba de la sección 4, junto con el ACR1552U.

**Por qué no todavía.** La página no dice la licencia del SDK, el precio ni el país de origen del fabricante (NV). La declaración es de software y no prueba por sí sola que el lector entregue las APDU sin filtrar. Eso es el paso 1 de la prueba. El µFR Zero del borrador queda fuera de la declaración. Se incluye como vía a probar, no como candidato aprobado.

### Ficha 6. ACR1252U (ACS), lector de sobremesa de uso general

**Qué es.** Lector USB de sobremesa de la familia de ACS, muy extendido en tiendas.

**Cómo se usa.** Para lectura de tarjetas y de NDEF desde un ordenador. Para provisión, dependería de si expone APDU sin filtrar.

**Con qué se combina.** Con PC/SC y con cualquier aplicación que hable con el lector.

**Para qué sirve.** Un lector de coste reducido para pruebas de lectura de NDEF, sin SAM.

**Por qué no.** No hay declaración de NTAG 424 DNA ni de ISO 14443-4 en lo leído (NV). Hay una confusión de modelos en el borrador: la URL del ACR1252U devuelve el ACR1255U-J1, con BLE. El precio de 48,30 euros (V\*) no compensa una compatibilidad sin declarar frente al ACR1552U, que ya tiene la ficha leída (F5). Su nombre aparece en DISPOSITIVOS_Y_REQUISITOS.md como lector de provisión por probar, y conviene corregir ese documento cuando se apruebe la compra.

### Ficha 7. ACR1555U (ACS), lector Bluetooth de apoyo

**Qué es.** Lector de bolsillo con Bluetooth 5.2, cifrado AES-128 en el enlace y USB-C. Declara compatibilidad con iPadOS 16 o posterior según ShopNFC (R).

**Cómo se usa.** Como lector de apoyo para tabletas que no tienen NFC, con una aplicación nativa que se conecte por Bluetooth.

**Con qué se combina.** Con una aplicación nativa para iOS o Android, que no existe todavía en OpskrOn.

**Para qué sirve.** Solo para provisionar o leer desde una tableta Apple, con aplicación nativa propia. Esta opción no entra en la fase 1.

**Por qué no.** El borrador documenta que su emulación de teclado entrega solo el UID, que se puede copiar, y OpskrOn no se apoya en el UID (DISPOSITIVOS, sección 5). No hay declaración de NTAG 424 DNA (NV). Aunque el precio es conocido (95 euros, V\*), no se compra. La consulta al vendedor del borrador sigue pendiente.

**Dato relevante para el iPhone.** Desde el iPhone XS, el sistema lee la placa en segundo plano y abre su URL en Safari, sin lector propio (R, ShopNFC). NXP describe que los dispositivos con NFC integrado abren el enlace sin aplicación dedicada (F2, V). Si la URL con SDM llega al servidor y este la verifica, el iPhone podría fichar sin ninguna aplicación ni lector. Esa conclusión para Safari en iOS sigue sin probarse (NV).

### Ficha 8. OMNIKEY 5427 CK y 5022 (HID), lectores de sobremesa y de apoyo

**Qué es.** Lectores de sobremesa de HID para tarjetas de control de acceso. El 5427 CK tiene Bluetooth y se usa como lector de apoyo en el estudio exhaustivo.

**Cómo se usa.** Lectura de credenciales de acceso (Seos, iCLASS, MIFARE, DESFire) en un puesto de administración.

**Con qué se combina.** Con el software de HID y con PC/SC.

**Para qué sirve.** Lectura de credenciales de acceso, no provisión de NTAG 424 DNA.

**Por qué no.** Ningún dato leído nombra el NTAG 424 DNA ni SDM (R). Su precio de 198 euros (V\*) lo haría caro frente a los candidatos de provisión. Se descarta para el fichaje con placa.

### Ficha 9. CPR30pro, CPR70 y CPR40 (FEIG), lectores de sobremesa y módulos

**Qué es.** Familia de lectores 13,56 MHz de FEIG, de sobremesa o módulo.

**Cómo se usa.** Lectura de tarjetas ISO 14443 A y B en puestos de control de acceso, o como módulo en un equipo propio.

**Con qué se combina.** Con sus SDK y su interfaz de módulo.

**Para qué sirve.** Solo como alternativa de módulo si el CPR74 se confirma y el fabricante ofrece versión de sobremesa.

**Por qué no.** El NTAG 424 DNA no está vinculado a estos modelos en lo leído (R). Las fichas no se han releído. No se priorizan.

### Ficha 10. PaSoRi RC-S300 (Sony)

**Qué es.** Lector de sobremesa USB para FeliCa y tarjetas ISO 14443.

**Cómo se usa.** En ecosistemas de pago y transporte con tecnología FeliCa.

**Para qué sirve.** Nada en el alcance de OpskrOn.

**Por qué no.** Su foco es FeliCa, sin declaración de NTAG 424 DNA (R). Se descarta por no servir al chip de la placa.

### Ficha 11. AXIS A4130-E, lector de puerta con OSDP

**Qué es.** Lector de puerta para exterior con OSDP, según el snippet de búsqueda (R).

**Cómo se usa.** Montado en puerta o torniquete, se conecta a un controlador de acceso por OSDP y entrega la credencial leída.

**Con qué se combina.** Con controladores de acceso que hablen OSDP y con credenciales DESFire.

**Para qué sirve.** Control de acceso físico para el módulo de "Check-in de accesos" (feature flag por tenant) y para credenciales físicas, si el cliente lo pide.

**Por qué no para SDM.** Declara DESFire EV1 y EV2 (EV3 según la página regional), y no menciona NTAG 424 DNA (R). Un lector de puerta que lea solo UID o credenciales DESFire no verifica el mensaje dinámico de la placa. Además, la página regional y la global discrepan sobre EV3.

**Por qué sí en el horizonte de acceso.** Su grado de protección IP65 e IK07 (R) encaja en exteriores, pero esto no tiene que ver con el fichaje con placa.

### Ficha 12. HID Signo 40, lector de acceso con Apple Wallet

**Qué es.** Lector de acceso de HID con soporte de credenciales móviles.

**Cómo se usa.** En puertas con controlador OSDP, con credenciales Seos, iCLASS SE, DESFire o Apple Wallet (R).

**Con qué se combina.** Con controladores de acceso y con el ecosistema de HID Mobile Access.

**Para qué sirve.** Acceso físico con credenciales de HID y Apple Wallet, sin relación con el fichaje por NTAG 424 DNA.

**Por qué no para SDM.** Sus credenciales declaradas no incluyen NTAG 424 DNA ni SDM (R). La inferencia de que sus medidas de seguridad no verifican mensajes SUN es de OpskrOn y no está declarada por HID (NV). Confirmarlo exige la documentación para desarrolladores de HID o contacto directo.

### Ficha 13. 2N, lector NFC OSDP 13,56 MHz (pedido 9151023)

**Qué es.** Lector de acceso de 2N con OSDP y NFC, pensado para sus porteros IP.

**Cómo se usa.** En puertas de los porteros de 2N, con OSDP cifrado (R).

**Con qué se combina.** Con porteros y controladores de 2N.

**Para qué sirve.** Acceso físico en instalaciones que ya usen 2N.

**Por qué no para SDM.** Declara Mifare, HID iClass, DESFire y NFC, pero no NTAG 424 DNA (R). Su precio no se obtuvo (NV). No se recomienda para el fichaje con placa.

### Descartados sin ficha completa

- **ACR122U (ACS).** Fuera de producción, con falsificaciones que ACS advierte (V\*, según el borrador). El chip no está declarado. ACS propone el ACR1552U como sustituto.

## 4. Prueba mínima antes de comprar

Esta prueba la hace OpskrOn con un lector real y una placa real. No se contrata a nadie y no requiere compra hasta que se apruebe.

1. Enumerar el lector y confirmar que transmite APDU ISO/IEC 14443-4 sin filtrar. Los candidatos con ficha de ISO 14443-4 leída son el ACR1552U (F5, V) y el µFR, cuya ficha de SDM no lo detalla.
2. Seleccionar la aplicación NDEF del NTAG 424 DNA y leer su NDEF con SDM desactivado.
3. Autenticar con AES en una clave de prueba, cambiarla y repetir la autenticación.
4. Activar SDM, leer la URL generada y verificar en servidor el CMAC y el contador SDMReadCtr. El procedimiento de verificación del CMAC está descrito en AN12196 (F2, V). El cálculo de referencia debe implementarse y probarse con la placa.
5. Repetir la lectura desde un móvil Android con Chrome y desde un iPhone XS o posterior. NXP describe que los dispositivos con NFC integrado abren la URL sin aplicación (F2, V), pero no prueba Safari en iOS (NV).

Criterio: los cinco pasos pasan en el mismo lector, con el mismo chip. Si el lector falla en el 1 o el 3, queda descartado para provisión. Por el resultado de la sección 7, el orden de prueba es D-Logic (µFR Nano) y ACR1552U, con el Identiv uTrust 3700 F descartado como lector de provisión principal salvo que el fabricante lo declare.

## 5. Lo que sigue sin verificar

- Compatibilidad del NTAG 424 DNA y de la autenticación AES en los lectores de la sección 2. Por fuente primaria no hay declaración en ACR1552U, uTrust 3700 F, CPR74 ni TWN4 MultiTech. La de D-Logic es de software y para modelos concretos.
- Versión de firmware del TWN4 MultiTech y ficha técnica completa de su tabla de transpondedores.
- Versión de firmware del CPR74 y la nota de prensa de 2019 que anunciaba NTAG 424 DNA.
- Licencia y condiciones de uso del SDK de cada candidato. La página de D-Logic no lo declara, y las de ACS, FEIG y Elatec no se han leído en este punto.
- Precios de listado de los fabricantes. Ninguna ficha leída hoy (F4, F5, F6, F7, F9) muestra precio, y el precio de F1 tampoco. Todos los precios de esta versión son de tienda.
- Certificaciones CE y RED, y disponibilidad en la UE, para la mayoría de los modelos.
- País de origen y presencia en la UE de D-Logic.
- Lectores no cubiertos hoy: HID Signo y iCLASS SE (solo búsqueda), Nedap, Salto, Dormakaba, Assa Abloy, Suprema, Paxton, Elatec TWN4 Slim y Palm, FEIG ID CPR44 e ISC.MR.
- Relación entre el SAM del ACR1552U y la diversificación de claves de AN10922, que describe el SAM AV3 de NXP. No hay fuente que diga que el SAM del ACR1552U sea de esa familia (NV).
- Si el iPhone abre en Safari una URL de SDM y el servidor la acepta sin aplicación.
- Si el lector de provisión puede cambiar claves del chip de fábrica. El estudio exhaustivo y el borrador dan por supuesto que sí, pero ninguna fuente leída lo confirma. F1 describe cinco claves AES definidas por el cliente, pero no el procedimiento de provisión.

## 6. Lo que no pude comprobar

- **Créditos de Firecrawl.** Repuestos el 28-11-2026. El borrador de 27-11 decía que se reponían a las 06:44 UTC, y las lecturas de hoy se hicieron después de esa hora.
- **Dominios.** Hoy resolvieron `www.nxp.com`, `www.acs.com.hk`, `files.identiv.com`, `www.feig.de` y `www.d-logic.com`, que estaban bloqueados en el borrador de 27-11. No se reintentaron hoy `www.mifare.net`, `www.axis.com`, `ermes-online.it`, `2n.com` ni los distribuidores de precio (ShopNFC, aio.lv, rfid.it, rfidlabel.com).
- **Extracción por consulta.** Las fichas se leyeron con consulta dirigida y no como texto completo. Una ausencia ("no aparece") es un hallazgo de la extracción. Para las declaraciones decisivas conviene abrir el PDF completo antes de la compra. Es el caso de la matriz de Elatec, de 7 páginas.
- **Precios y licencias de fabricante.** No se encontraron en las fuentes leídas hoy.
- **Lectores de la familia Elatec TWN4 MultiTech.** Su ficha técnica de SAM y SDK sigue siendo V\* y no se ha releído.

## 7. Verificado el 28-11-2026

Método. Se hicieron 10 lecturas con consulta dirigida (`formats: query`) y 6 búsquedas, 16 llamadas a Firecrawl en total. Una búsqueda sobre Elatec dio resultado vacío y se repitió con términos más amplios. La lectura de la matriz de Elatec se hizo dos veces, con preguntas distintas, para reducir el riesgo de que la primera no captara una fila.

Fuentes leídas, con URL y resultado:

- **F1.** Datasheet NTAG 424 DNA, NT4H2421Gx, Rev. 3.0 de 31-01-2019. https://www.nxp.com/docs/en/data-sheet/NT4H2421Gx.pdf. Confirma AES-128 y SUN, cinco claves AES, SDMReadCtr de 24 bits, cumplimiento de ISO/IEC 14443-4, temperatura de -25 a 70 °C y tres ficheros de 32, 256 y 128 bytes.
- **F2.** AN12196, Rev. 2.0 de 4-03-2025. https://www.nxp.com/docs/en/application-note/AN12196.pdf. Describe la verificación del CMAC en servidor con SDMMetaReadKey y PICCENCData. Afirma que los dispositivos NFC integrados, como móviles y tabletas, abren el enlace sin aplicación dedicada. Dice que SDMReadCtr aumenta en uno en la primera lectura de una sesión.
- **F3.** AN10922, "Symmetric key diversifications", Rev. 2.2 de 2-07-2019. https://www.nxp.com/docs/en/application-note/AN10922.pdf. Describe algoritmos de diversificación de claves con CMAC soportados por el MIFARE SAM AV3. No trata la autenticación AES del NTAG 424 DNA.
- **F4.** Ficha técnica ACR1552U, TSP-ACR1552U-1.08. https://www.acs.com.hk/en/download-manual/13248/TSP-ACR1552U-1.08.pdf. Declara ISO 14443 tipo A y B, partes 1 a 4, comandos APDU sin contacto extendidos, una ranura SAM ISO 7816 estándar y las tecnologías ISO 15693, ISO 18092 y MIFARE. No nombra NTAG, NTAG 424 DNA, SDM, AES ni APDU de 64 kB. No da fecha de la versión.
- **F5.** Ficha de producto ACR1552U. https://www.acs.com.hk/en/products/575/acr1552u-usb-nfc-reader-iv/. Declara USB-A o USB-C, Windows, Linux, macOS, Android y iOS o iPadOS 16 o superior, la ranura SAM de clase A y las tecnologías ISO 14443 A y B, MIFARE, FeliCa, ISO 15693, ISO 18092 y NFC. No indica IP ni precio.
- **F6.** Hoja de datos uTrust 3700 F. https://files.identiv.com/products/smart-card-readers/contactless/3700/uTrust_3700_F_Contactless_Smart_Card_Reader.pdf. Declara MIFARE Classic, Ultralight, Plus y la familia DESFire, FeliCa, Calypso, CD21 y NFC Forum Tag Types 1 a 4, y temperatura de 0 a 50 °C. No nombra NTAG, NTAG 424 DNA ni SDM, ni la IP ni el precio.
- **F7.** Ficha de producto ID CPR74. https://www.feig.de/en/rfid-and-barcode-systems/id-cpr74/ (última modificación 19-12-2024). Declara 4 sockets SAM, soporte de alto nivel para MIFARE DESFire y PLUS, y SDK para Windows, Linux y Raspberry Pi. No menciona NTAG 424 DNA, SDM, ISO 14443-4 ni firmware.
- **F8.** Matriz de transpondedores de Elatec para FW 5.20. https://www.elatec-rfid.com/fileadmin/Documents/Data-Sheet/elatec-transponder-matrix-from-fw-5-20-en.pdf. Cubre TWN4 Mini, TWN4 MultiTech y TWN4 con frontal NXP. Lista NTAG2xx, MIFARE Classic, Classic EV1, DESFire EV1/EV2/EV3/Light, Mini, Plus S y X, Smart MX, Ultralight, Ultralight C y EV1, e ICODE SLI. No menciona NTAG 4xx, NTAG 424 DNA ni SDM.
- **F9.** Página "NT4H NTAG 424 DNA Tag Read/Write Software", de D-Logic. https://www.d-logic.com/nfc-rfid-reader-sdk/software/nt4h-ntag-424-dna-tag-read-write-software/. Declara lectura SDM y SUN, y un ejemplo de consola en C para µFR. Hardware recomendado: µFR Nano, Nano Online, Classic, Classic CS, Advance y XL. No declara licencia, precio ni versión del software.

Resultado frente a lo que decía el borrador:

1. **Contradicción.** El uTrust 3700 F no declara NTAG ni DESFire EV1 a EV3 (F6). El borrador lo daba como V\* con esas declaraciones.
2. **Contradicción.** El AN10922 no trata la autenticación AES del NTAG 424 DNA (F3). Trata la diversificación de claves con el SAM AV3.
3. **Contradicción.** La lista de D-Logic incluye µFR Nano y no µFR Zero (F9). El borrador citaba el Zero como declarado.
4. **Lo que no se sostiene.** La ficha vigente del CPR74 no menciona NTAG 424 DNA (F7). La afirmación de 2019 queda sin releer, y no basta como declaración vigente.
5. **Lo que no aparece.** El APDU extendido de 64 kB del ACR1552U no está en F4 ni en F5. Se retira como argumento a favor.
6. **Confirmado.** ISO 14443-4 del ACR1552U, con partes 1 a 4 (F4 y F5). La ranura SAM ISO 7816 clase A (F4, F5). Soporte iOS y iPadOS 16 o superior (F5). Temperatura de -25 a 70 °C y SDMReadCtr de 24 bits del NTAG 424 DNA (F1). AN12196 Rev. 2.0 (F2).
7. **Confirmado con matiz.** La conclusión de que el móvil abre la URL sin aplicación (F2) se sostiene para NXP. La prueba en iPhone con Safari sigue pendiente.
8. **Solo en fuente secundaria.** La diversificación de claves y la autenticación mutua del SAM del ACR1552U aparecen en la versión china de la ficha (acs.com.hk/en/products/576, extracto de búsqueda, R). La versión inglesa no lo dice.

Lo que no se pudo comprobar hoy: precios de fabricante, licencias de SDK salvo la ausencia de licencia en F9, versión de firmware de CPR74 y TWN4 MultiTech, y la presencia de D-Logic en la UE.

Correcciones al borrador de 27-11 que se recomiendan aplicar en el repositorio, sin hacerlas aquí:

- Quitar del ACR1552U el dato de APDU extendido de 64 kB, o marcarlo como no verificado, en `DISPOSITIVOS_Y_REQUISITOS.md` y en el estudio exhaustivo.
- Corregir la lista de D-Logic: el µFR Zero no figura en la declaración de SDM.
- Corregir la descripción de AN10922 en cualquier documento que lo cite como fuente de autenticación AES.
- Retirar del CPR74 la afirmación de NTAG 424 DNA, o marcarla como de 2019 y no vigente.
- Sustituir el "Por qué no" del uTrust 3700 F por la lectura de F6.

Archivos fuente de esta verificación: ninguno se guarda en el repositorio. Las URL de F1 a F9 bastan para repetir la lectura.
