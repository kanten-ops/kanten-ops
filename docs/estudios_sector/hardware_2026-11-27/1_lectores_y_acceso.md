# Área 1: lectores NFC/RFID y control de acceso (versión completa, 27-11-2026)

Fecha: 27-11-2026. Sustituye al borrador parcial de 26-11-2026 (`hardware_2026-11-26/1_lectores_y_acceso.md`), que no se modifica. Este documento sigue D-024: cada decisión de hardware se presenta con su ficha y la marca de verificación de cada dato.

Estado: incompleto en fuentes primarias. Firecrawl no tenía créditos durante esta sesión y se reponen el 28-11-2026 a las 06:44 UTC. Desde la sesión no resolvieron los dominios `www.nxp.com`, `www.acs.com.hk` y `www.elatec-rfid.com` (error de resolución DNS en WebFetch). El borrador de 26-11 ya indicaba que tampoco resolvían `files.identiv.com`, `feig.de`, `mifare.net`, `www.axis.com` y `ermes-online.it`. Por eso ningún dato se ha releído hoy en fuente primaria.

## Marcas

- **V**: leído hoy en la fuente primaria, con URL. Ningún dato de este documento cumple esta condición todavía.
- **V\***: marcado V en una lectura de fuente primaria del 24 o 26-11-2026, según consta en el repositorio (estudio exhaustivo y borrador de área 1). No se ha releído hoy. Es una marca heredada, no una verificación de hoy.
- **R**: fuente secundaria. Incluye resultados de búsqueda web de hoy (fragmentos de páginas que no se pudieron leer completas) y snippets citados en el borrador de 26-11.
- **NV**: sin verificar. Es la propuesta de Kanten o una inferencia.

## 1. Resumen

Ningún lector de los que se han podido revisar declara de forma explícita que lea el mensaje dinámico (SDM/SUN) del NTAG 424 DNA. Solo tres fuentes lo mencionan: la nota de prensa de FEIG de 2019 sobre el módulo CPR74 (R), un distribuidor que anuncia el uTrust 3700 F con NTAG 424 DNA (R, no confirmado por el fabricante), y una lista de compatibilidad de D-Logic para sus lectores µFR (R). Ninguna de las tres ha podido contrastarse con la hoja técnica del fabricante desde esta sesión.

El criterio que importa no es la marca del lector sino una prueba concreta: que el lector transmita APDU ISO/IEC 14443-4 sin alterarlas y que la autenticación AES del chip funcione con una placa real. Esto condiciona la decisión de compra, que sigue suspendida por D-024.

Por capacidad, el candidato más sólido para provisión es el **ACR1552U de ACS**. Sus datos V\* lo describen con APDU extendido de hasta 64 kB, USB y ranura SAM para diversificación de claves y autenticación mutua. Su precio de tienda en Europa, leído hoy como R, ronda los 46 a 50 euros. Su ficha no nombra el NTAG 424 DNA, así que queda pendiente de prueba.

El **uTrust 3700 F de Identiv** es más barato (44,96 euros, V\*), pero su ficha leída nombra NTAG y DESFire EV1 a EV3 y no el NTAG 424 DNA (V\*). No conviene elegirlo como lector de provisión principal sin probarlo antes.

El **TWN4 MultiTech de Elatec** tiene dos ranuras SAM y SDK (V\*), pero no hay precio ni confirmación del NTAG 424 DNA en lo leído.

Para control de acceso, el **HID Signo** y el **AXIS A4130-E** declaran credenciales como Seos, iCLASS SE y DESFire, y no declaran NTAG 424 DNA (R). Un lector de puerta no es necesario para fichar con la placa: el móvil lee la URL de la placa sin lector propio. El control de acceso se trata como camino separado, con sus propias credenciales, y no como lectura del mensaje dinámico.

Conclusión operativa: no se recomienda comprar ningún lector hasta superar la prueba de la sección 4. La compra de D-016 sigue suspendida por D-024, y este estudio no autoriza ninguna compra.

## 2. Tabla de candidatos

### 2.1 Chip de referencia (NTAG 424 DNA)

| Dato | Valor | Marca | Fuente |
|---|---|---|---|
| Temperatura de operación | -25 a 70 °C | V\* | Hoja NT4H2421Gx, páginas 1, 2 y 87 (leída el 24-11 según el estudio exhaustivo) |
| Memoria de usuario | 416 bytes | V\* | Misma hoja |
| Alcance | Hasta 10 cm, según la antena | V\* | Misma hoja |
| Contador SDMReadCtr | 24 bits; al llegar al límite configurado o a FFFFFF la lectura da error | V\* | Misma hoja, §9.3 |
| Compatibilidad ISO/IEC 14443-4 y NFC Forum T4T | Sí | R | Snippet de NXP en búsqueda previa, no releído |
| Mensaje dinámico (SDM/SUN) con AES-128 en cada toque; el teléfono envía la URL al servidor, que verifica | Sí | R | Búsqueda de hoy (nota técnica AN12196 y folleto NXP, solo fragmentos) |
| AN12196 existe; Rev. 2.0, 4 de marzo de 2025, "NTAG 424 DNA and NTAG 424 DNA TagTamper features and hints" | Sí | R | Búsqueda de hoy |
| AN10922 (autenticación AES) | No buscado | NV | Sin fuente hoy |
| Tarjeta/pegatina NTAG 424 DNA, 0,79 euros a 100 unidades | Precio | V\* | Estudio exhaustivo, 24-11 |

### 2.2 Lectores de provisión por USB (sobremesa)

| Producto | Fabricante | NTAG 424 DNA / SDM | Interfaz y seguridad | Precio | IP/IK | Marca por dato | Fuente |
|---|---|---|---|---|---|---|---|
| ACR1552U | ACS | No declarado en la ficha leída. ISO 14443-4 sí. APDU extendido hasta 64 kB. SAM para diversificación y autenticación mutua | USB-A o USB-C, PC/SC, CCID, teclado emulado. Ranura SAM ISO 7816 (R) | 46,49 € (aio.lv, con IVA); 49,90 € (ShopNFC, precio unitario) | No declarado | APDU, SAM y USB: V\*. Precio: R. NTAG 424: NV | acs.com.hk/…/575 (leída el 26-11); precios de búsqueda de hoy |
| uTrust 3700 F | Identiv | Un distribuidor lo anuncia con NTAG 424 DNA y NTAG 424 DNA TT. La ficha del fabricante nombra NTAG y DESFire EV1 a EV3, no el NTAG 424 DNA | USB CCID, PC/SC, Windows, macOS, Linux, Android 8 o superior | 44,96 € (ShopNFC), 44,955 € (rfid.it), 39,96 € desde 10 unidades | No declarado | Ficha: V\*. Anuncio del distribuidor: R. NTAG 424 DNA en el fabricante: NV | Estudio exhaustivo, 24-11; distribuidor rfidlabel.com (R) |
| uTrust 3700 IG | Identiv | No declarado | USB, PC/SC, CE, RoHS2, REACH, WEEE declarados por el vendedor | 105,00 € | IP65; 0 a 60 °C | Precio y datos: V\*. Compatibilidad: NV | Estudio exhaustivo, 24-11 |
| TWN4 MultiTech (T4DT-FB2BEL y similares) | Elatec | No nombrado en la ficha leída. Remite a una matriz de transpondedores no leída | USB (teclado, COM virtual, CCID/PC/SC 2.01), RS-232, dos ranuras SAM, SDK; transmisión transparente de datos RFID | No obtenido | No declarado | Ficha: V\*. Matriz de transpondedores: NV | Ficha técnica de Elatec, leída el 26-11 |
| ACR1252U | ACS | No declarado. ISO 14443-4 no verificado en lo leído | USB, PC/SC | 48,30 € (ShopNFC) | No declarado | Precio: V\*. Resto: NV | Estudio exhaustivo, 24-11 |
| ID CPR74 (módulo OEM) | FEIG | Nota de prensa 2019: firmware V.01.05.00 añade NTAG 424 DNA y DESFire EV2, con secure messaging dentro del firmware. La ficha del CPR74 no nombra el NTAG 424 DNA | No leída (ficha del fabricante no resuelve) | No obtenido | No leído | R (nota de prensa 2019, vía snippet) | mifare.net (R); feig.de no resuelve |
| ID CPR30pro, CPR70, CPR40 | FEIG | ISO 14443-4 completo en el CPR30pro, según resumen de búsqueda. NTAG 424 DNA no vinculado | No leída | No obtenido | No leído | R | feig.de (no leído) |
| µFR Zero y µFR Nano (OEM con SDK) | D-Logic | Listas de compatibilidad incluyen NTAG 4xx DNA. No se sabe si el SDK expone SDM | USB, SDK gratuito anunciado | No obtenido | No leído | R (búsqueda de hoy) | d-logic.com; webshop.d-logic.com (solo listados) |
| OMNIKEY 5427 CK / 5022 | HID | NTAG 424 DNA no mencionado. Snippets citan iCLASS Seos, MIFARE Classic, DESFire EV1 y EV2 | No leída | 198,00 € (5427 CK, V\* como lector de apoyo Bluetooth) | No leído | Precio: V\*. Resto: R | ermes-online.it (no resuelve); estudio exhaustivo |
| PaSoRi RC-S300 | Sony | No comprobado. Snippets citan ISO 14443 A/B, ISO 18092 y FeliCa | USB | No obtenido | No leído | R | Snippet de tienda |

### 2.3 Lectores de provisión por Bluetooth o de apoyo

| Producto | Fabricante | NTAG 424 DNA / SDM | Interfaz | Precio | IP/IK | Marca por dato | Fuente |
|---|---|---|---|---|---|---|---|
| ACR1555U | ACS | No comprobado | BLE 5.2 con AES-128, USB-C, PC/SC, CCID; iPadOS 16 o posterior según la ficha de ShopNFC | 95,00 € (83,60 € desde 10) | No declarado | Precio: V\* (estudio exhaustivo) y R (ShopNFC). Compatibilidad: NV | ShopNFC, referencia LS-ACR1555U |
| ACR1255U-J1 | ACS | No declarado. ISO 14443-4 sí. Cifrado AES-128 del enlace BLE | BLE 4.0, USB CCID, PC/SC, batería | No obtenido | No declarado | V\* (borrador de 26-11) | acs.com.hk/…/403 (no releída hoy). Nota: la URL del ACR1252U del borrador devuelve este modelo |

### 2.4 Control de acceso (puertas y torniquetes)

| Producto | Fabricante | NTAG 424 DNA / SDM | Credenciales declaradas | Interfaz | IP/IK | Precio | Marca por dato | Fuente |
|---|---|---|---|---|---|---|---|---|
| HID Signo 40 | HID (ASSA ABLOY) | No declarado | Seos, iCLASS SE, iCLASS, DESFire EV1, EV2 y EV3, MIFARE Classic. Apple Wallet y HID Mobile Access vía NFC | OSDP con canal seguro | No leído | No obtenido | R | hidglobal.com/products/readers/signo/40 (solo fragmento de búsqueda) |
| AXIS A4130-E | Axis | No mencionado | DESFire EV1 y EV2; la página regional añade EV3 (las páginas discrepan) | OSDP | IP65, IK07 (snippet) | No obtenido | R | axis.com (no resuelve) |
| 2N, lector NFC OSDP 13,56 MHz (pedido 9151023) | 2N | No declarado | Mifare, HID iClass, DESFire, NFC | OSDP | No leído | No obtenido | R | 2n.com/en-GB/products/rfid-card-reader-13-56mhz-nfc-osdp (fragmento de búsqueda) |

## 3. Fichas por candidato

Cada ficha responde a qué es, cómo se usa, con qué se combina, para qué sirve y por qué sí o por qué no. Las marcas de cada dato están en la tabla de la sección 2.

### Ficha 1. ACR1552U (ACS), lector de provisión de sobremesa

**Qué es.** Lector USB de sobremesa con ranura SAM. Lee tarjetas ISO 14443 A y B, habla ISO 14443-4 y expone una interfaz PC/SC.

**Cómo se usa.** En provisión, Kanten envía APDU al chip desde una aplicación en el ordenador de preparación: selección de la aplicación NDEF, autenticación AES, cambio de claves y configuración de SDM. La ranura SAM permitiría diversificar claves a partir de una clave maestra guardada en el módulo y no en el ordenador. El lector no verifica nada: solo transporta.

**Con qué se combina.** Con una aplicación de provisión propia (por construir o por adoptar tras revisar licencia, según el catálogo de reutilización), con el chip NTAG 424 DNA y con un SAM si se decide esa vía. La custodia de claves la define la política pendiente de aprobación 10.

**Para qué sirve.** Preparar las placas de cada centro, sin depender de la marca del móvil del cliente y sin pasar por el lector del cliente.

**Por qué sí.** Es el candidato con mejor capacidad declarada por capacidad (V\*): APDU extendido, SAM y USB. Precio de tienda de 46 a 50 euros (R). Hay un sustituto oficial del ACR122U, que ACS declara fuera de producción (V\*).

**Por qué no todavía.** Su ficha no nombra el NTAG 424 DNA ni SDM (V\*). La compatibilidad con la autenticación AES del chip es una inferencia del borrador, no una declaración. Además, el dato de ISO 14443-4 proviene de una lectura del 26-11 que no se pudo repetir hoy. Hay que probarlo con una placa real antes de comprar.

**Prueba que lo decide.** Con una placa NTAG 424 DNA de fábrica: selección de la aplicación NDEF, autenticación AES, cambio de una clave de prueba y lectura de la URL con SDM. Si las cuatro pasan, queda aprobado para provisión.

### Ficha 2. uTrust 3700 F (Identiv), lector de provisión barato

**Qué es.** Lector USB de sobremesa, con interfaz CCID y PC/SC. La familia uTrust 3700 es la de Identiv para tarjetas sin contacto.

**Cómo se usa.** Igual que la ficha 1, pero sin ranura SAM declarada. Las claves deberían guardarse en el servidor o en el ordenador de preparación.

**Con qué se combina.** Con la misma aplicación de provisión que el ACR1552U. Su soporte en Android 8 o superior lo haría útil para una prueba de lectura de NDEF desde un terminal Android, pero esto no se ha probado.

**Para qué sirve.** Provisión de bajo coste si pasa la prueba.

**Por qué sí.** Es el más barato de los lectores de sobremesa leídos (44,96 euros, V\*), con datos V\* de PC/SC y compatibilidad con varios sistemas.

**Por qué no.** Su ficha nombra NTAG y DESFire EV1 a EV3, no el NTAG 424 DNA (V\*). El distribuidor sí lo anuncia (R), pero eso no sustituye a la declaración del fabricante. Además, el enlace oficial de la hoja técnica no se pudo leer hoy. Se descarta como lector principal hasta pasar la prueba de la ficha 1.

### Ficha 3. TWN4 MultiTech (Elatec), lector de provisión multifrecuencia

**Qué es.** Lector de sobremesa para tarjetas LF y HF. Se puede configurar con firmware y opciones. Admite teclado USB, puerto COM virtual, RS-232, CCID/PC/SC 2.01 y SDK con aplicaciones dentro del lector.

**Cómo se usa.** En provisión, la aplicación de Kanten se conecta por PC/SC o por COM virtual, o carga una aplicación en el propio lector a través del SDK. Sus dos ranuras SAM permitirían diversificación de claves, igual que en el ACR1552U.

**Con qué se combina.** Con el SDK de Elatec, con sus SAM y con el chip NTAG 424 DNA. La compatibilidad depende del firmware y de las opciones instaladas, según la hoja de la familia TWN4 Slim (R).

**Para qué sirve.** Provisión y, si el cliente lo pidiese, lectura en puerta por protocolo de Elatec.

**Por qué sí.** Tiene dos SAM y SDK (V\*), y su ficha describe transmisión transparente de datos RFID (V\*). Es un fabricante con documentación técnica amplia.

**Por qué no.** No hay precio, la ficha no nombra el NTAG 424 DNA y la matriz de transpondedores no se ha podido leer (NV). La búsqueda de hoy no encontró confirmación explícita (R). Hay que pedir la matriz al fabricante y revisar la versión de firmware del modelo.

### Ficha 4. ID CPR74 (FEIG), módulo OEM

**Qué es.** Módulo de lectura integrable en un equipo de terceros, sin carcasa propia.

**Cómo se usa.** Dentro de un quiosco o de un terminal propio, enlazado al equipo por su interfaz de módulo. La nota de prensa de 2019 dice que el secure messaging del NTAG 424 DNA se ejecuta dentro del firmware, lo que significaría que el módulo gestiona la autenticación sin pasar las claves al equipo anfitrión (R).

**Con qué se combina.** Con un microcontrolador o un equipo anfitrión que controle el módulo, y con el chip NTAG 424 DNA.

**Para qué sirve.** Modalidad de quiosco fijo (modelo 2 del producto), o un lector propio en el futuro horizonte H2 de la visión de hardware.

**Por qué sí.** Es el único fabricante leído con una afirmación explícita de NTAG 424 DNA en firmware (R). Un módulo puede ser más robusto que un lector USB en un quiosco.

**Por qué no todavía.** La afirmación es de 2019 y no se ha releído la ficha actual (feig.de no resolvió). El precio no se obtuvo. Un módulo OEM exige un proceso de integración y certificación que no se ha valorado. Se mantiene como candidato a revisar cuando se pueda acceder al fabricante.

### Ficha 5. µFR Zero y µFR Nano (D-Logic), lectores OEM con SDK

**Qué es.** Lectores multiprotocolo de tipo OEM, con SDK anunciado como gratuito. Su listado de compatibilidad incluye NTAG 4xx DNA (R).

**Cómo se usa.** Como lector de provisión o de quiosco, controlado por el SDK del fabricante.

**Con qué se combina.** Con un SDK de terceros, que exigiría revisar su licencia antes de adoptarlo (la política de Kanten exige leer el archivo LICENSE y evitar código con licencia copyleft; esta condición aplica a cualquier SDK).

**Para qué sirve.** Alternativa de provisión si la prueba del ACR1552U falla, o para quiosco de bajo coste.

**Por qué sí.** Una lista de compatibilidad que nombra el NTAG 4xx DNA es más explícita que la de la mayoría de fabricantes leídos (R). El SDK parece accesible sin coste.

**Por qué no todavía.** La lista no dice si el SDK expone SDM ni el cifrado AES del chip (NV). No se ha leído el origen del fabricante, sus condiciones de licencia ni su presencia en la UE. No hay precio. Se incluye como vía a revisar, no como candidato aprobado.

### Ficha 6. ACR1252U (ACS), lector de sobremesa de uso general

**Qué es.** Lector USB de sobremesa de la familia Reader III de ACS, muy extendido en tiendas.

**Cómo se usa.** Para lectura de tarjetas y de NDEF desde un ordenador. Para provisión, dependería de si expone APDU sin filtrar.

**Con qué se combina.** Con PC/SC y con cualquier aplicación que hable con el lector.

**Para qué sirve.** Un lector de coste reducido para pruebas de lectura de NDEF, sin SAM.

**Por qué no.** No hay declaración de NTAG 424 DNA ni de ISO 14443-4 en lo leído (NV). Hay una confusión de modelos en el borrador: la URL del ACR1252U devuelve el ACR1255U-J1, con BLE. El precio de 48,30 euros (V\*) no compensa una compatibilidad sin declarar frente al ACR1552U. Además, su nombre aparece en DISPOSITIVOS_Y_REQUISITOS.md como lector de provisión por probar, y conviene corregir ese documento cuando se apruebe la compra.

### Ficha 7. ACR1555U (ACS), lector Bluetooth de apoyo

**Qué es.** Lector de bolsillo con Bluetooth 5.2, cifrado AES-128 en el enlace y USB-C. Declara compatibilidad con iPadOS 16 o posterior según ShopNFC (R).

**Cómo se usa.** Como lector de apoyo para tabletas que no tienen NFC, con una aplicación nativa que se conecte por Bluetooth.

**Con qué se combina.** Con una aplicación nativa para iOS o Android, que no existe todavía en Kanten.

**Para qué sirve.** Solo para provisionar o leer desde una tableta Apple, con aplicación nativa propia. Esta opción no entra en la fase 1.

**Por qué no.** El borrador documenta que su emulación de teclado entrega solo el UID, que se puede copiar, y Kanten no se apoya en el UID (DISPOSITIVOS, sección 5). No hay declaración de NTAG 424 DNA (NV). Aunque el precio es conocido (95 euros, V\*), no se compra. La consulta al vendedor del borrador sigue pendiente.

**Dato relevante para el iPhone.** Desde el iPhone XS, el sistema lee la placa en segundo plano y abre su URL en Safari, sin lector propio (R, ShopNFC, página sobre NFC y iPhone). Si la URL con SDM llega al servidor y este la verifica, el iPhone podría fichar sin ninguna aplicación ni lector. Esta es una inferencia de Kanten y debe probarse (NV).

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

**Por qué no.** El NTAG 424 DNA no está vinculado a estos modelos en lo leído (R). Las fichas no se pudieron abrir hoy. No se priorizan.

### Ficha 10. PaSoRi RC-S300 (Sony)

**Qué es.** Lector de sobremesa USB para FeliCa y tarjetas ISO 14443.

**Cómo se usa.** En ecosistemas de pago y transporte con tecnología FeliCa.

**Para qué sirve.** Nada en el alcance de Kanten Ops.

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

**Por qué no para SDM.** Sus credenciales declaradas no incluyen NTAG 424 DNA ni SDM (R). La inferencia de que sus medidas de seguridad, el canal OSDP seguro y la custodia de claves en elemento seguro, no verifican mensajes SUN es mía y no está declarada por HID (NV). Confirmarlo exige la documentación para desarrolladores de HID o contacto directo.

### Ficha 13. 2N, lector NFC OSDP 13,56 MHz (pedido 9151023)

**Qué es.** Lector de acceso de 2N con OSDP y NFC, pensado para sus porteros IP.

**Cómo se usa.** En puertas de los porteros de 2N, con OSDP cifrado (R).

**Con qué se combina.** Con porteros y controladores de 2N.

**Para qué sirve.** Acceso físico en instalaciones que ya usen 2N.

**Por qué no para SDM.** Declara Mifare, HID iClass, DESFire y NFC, pero no NTAG 424 DNA (R). Su precio no se obtuvo (NV). No se recomienda para el fichaje con placa.

### Descartados sin ficha completa

- **ACR122U (ACS).** Fuera de producción, con falsificaciones que ACS advierte (V\*, según el borrador). El chip no está declarado. ACS propone el ACR1552U como sustituto.

## 4. Prueba mínima antes de comprar

Esta prueba la hace Kanten con un lector real y una placa real. No se contrata a nadie y no requiere compra hasta que se apruebe.

1. Enumerar el lector y confirmar que transmite APDU ISO/IEC 14443-4 sin filtrar.
2. Seleccionar la aplicación NDEF del NTAG 424 DNA y leer su NDEF con SDM desactivado.
3. Autenticar con AES en una clave de prueba, cambiarla y repetir la autenticación.
4. Activar SDM, leer la URL generada y verificar en servidor el CMAC y el contador SDMReadCtr.
5. Repetir la lectura desde un móvil Android con Chrome y desde un iPhone XS o posterior.

Criterio: los cinco pasos pasan en el mismo lector, con el mismo chip. Si el lector falla en el 1 o el 3, queda descartado para provisión.

## 5. Lo que sigue sin verificar

- Compatibilidad del NTAG 424 DNA y de la autenticación AES en todos los lectores de la sección 2, salvo lo declarado por FEIG (R) y D-Logic (R).
- Matriz de transpondedores de Elatec y versión de firmware del TWN4 MultiTech.
- Ficha actual del CPR74 de FEIG y su versión de firmware.
- Hoja técnica de Identiv para el uTrust 3700 F, y declaración de NTAG 424 DNA TT del fabricante.
- Precios de listado de los fabricantes. Todos los precios de esta versión son de tienda.
- Certificaciones CE y RED y disponibilidad en la UE para la mayoría de los modelos.
- Licencia y condiciones de uso del SDK de cada candidato.
- Lectores no cubiertos hoy: HID Signo/iCLASS SE (solo búsqueda), Nedap, Salto, Dormakaba, Assa Abloy, Suprema, Paxton, Elatec TWN4 Slim y Palm, FEIG ID CPR44 e ISC.MR.
- AN10922 y su relación con el cálculo de la verificación en servidor.
- Si el iPhone abre en Safari una URL de SDM y el servidor la acepta sin aplicación.
- Si el lector de provisión puede cambiar claves del chip de fábrica. El estudio exhaustivo y el borrador dan por supuesto que sí, pero no hay fuente primaria que lo confirme.

## 6. Lo que no pude comprobar

- **Créditos de Firecrawl.** Agotados durante la sesión. Se reponen el 28-11-2026 a las 06:44 UTC. Ninguna lectura con Firecrawl se pudo hacer hoy.
- **Dominios bloqueados.** `www.nxp.com`, `www.acs.com.hk` y `www.elatec-rfid.com` no resolvieron desde esta sesión (error ENOTFOUND). Hay que permitirlos en la red de la sesión para releer las fuentes primarias. Del borrador de 26-11 siguen bloqueados `files.identiv.com`, `feig.de`, `www.mifare.net`, `www.axis.com` y `ermes-online.it`.
- **Hojas técnicas primarias de hoy.** No se pudo releer ni la nota técnica AN12196 ni las hojas de ACS, Elatec, Identiv, FEIG, Axis, HID y 2N. Los datos de esas fuentes llevan V\* o R y deben releerse antes de usarlos en una decisión.
- **Precios de listado.** Ningún fabricante consultado publica precio de listado en lo leído. Los precios de esta versión son de tienda y pueden cambiar.

Inconsistencias detectadas en el repositorio que conviene corregir cuando se apruebe la fase de compra: el borrador de área 1 y DISPOSITIVOS_Y_REQUISITOS.md mencionan el ACR1252U con dos modelos distintos (el ACR1252U y el ACR1255U-J1), y el borrador de área 1 marca el ACR1555U como NV en un sitio y como R en otro. Ninguna de estas correcciones se ha hecho en este documento.
