# Placas, etiquetas y credenciales físicas: área 3 del estudio de hardware (repetición)

Fecha: 2026-11-27. Actualizado el 29-11-2026 con lectura en fuente primaria, según las secciones «Verificado el 28-11-2026» y «Verificado el 29-11-2026». Marco: D-024 (estudio sin tope de precio, por capacidad) y D-022 (el aparato es una modalidad de captura, la verificación vive en el servidor).

Marcas de este documento:

* **V**: leído en la fuente primaria, con URL. Las lecturas del 28-11-2026 y del 29-11-2026 llevan esa fecha entre paréntesis.
* **V26**: leído en la fuente el 26-11-2026 por el borrador. No se ha releído.
* **R**: fuente secundaria. Incluye revendedores, resúmenes de buscador, extractos y foros.
* **NV**: sin comprobar.

Método. Las cifras de los PDF de NXP y de Identiv se extrajeron con una consulta dirigida sobre el documento completo, que devuelve el valor y su página. No es una lectura íntegra del texto. Las cifras que decidan una compra deben cotejarse con el PDF abierto.

**Aviso de cobertura (actualizado el 29-11-2026).** Las lecturas del 28-11-2026 se mantienen: las hojas y la nota de NXP, la página de producto y la de servicios de NXP, dos páginas de Identiv con su ficha A794 y la ficha de Seritag ST1273. El 29-11-2026, con los créditos repuestos, se leyeron en fuente primaria la página de servicios de NXP y la ficha del chip NT4H2421G0DA8 (sección 3.11), y también las páginas de ShopNFC (inicio, listado NTAG DNA, cinco fichas de producto y servicio de codificación), GoToTags (inicio, catálogo NTAG 424 DNA, tres fichas de producto y listado general) y Beontag (inicio, categorías on-metal e inlays estándar, listado general y nota de prensa sobre Confidex). Confidex no tiene catálogo localizado: confidex.fi redirige a Beontag. En esta lectura se ejecutaron 24 llamadas de las 25 permitidas. Los PDF de datos de los productos de tienda no se abrieron, de modo que la mayoría de IP, IK y temperaturas de tienda siguen en R o NV, y el IVA de los precios de tienda queda NV.

## 1. Resumen

Para demostrar que una etiqueta física concreta se ha leído en un momento concreto, el candidato más maduro sigue siendo el NTAG 424 DNA. Usa AES-128, autenticación mutua de tres pasos (R, no releída) y un mensaje SUN que incluye un contador y un código de autenticación (CMAC). La hoja de NXP y la nota AN12196 confirman cómo se configura el SUN, cómo se calcula el CMAC y cómo lo verifica el servidor (V, 28-11-2026). La variante TagTamper añade detección de apertura. NXP indica en su ficha de producto que ambas variantes están «sampling now with select customers» (V, 28-11-2026, ficha revisada el 23-12-2025). Ese muestreo, junto con que NXP solo lista el TagTamper como oblea troceada, obliga a preguntar por la disponibilidad en volumen antes de diseñar sobre él.

Ningún producto con NTAG 424 DNA que se haya encontrado reúne IP68, resistencia a impactos (IK) y un rango extendido de temperatura declarados. La hoja del chip no menciona IP ni IK, y su operación va de -25 a +70 °C (V, 28-11-2026). La ficha del A794 de Identiv tampoco declara IP ni IK, y da -20 a +70 °C para la etiqueta (V). En tienda, la tarjeta PVC de ShopNFC declara IP68 en su hoja de datos, sin IK ni temperatura propia (V, 29-11-2026), y la tarjeta de GoToTags declara IP67 y -25 a +70 °C (V, 29-11-2026). Las etiquetas industriales IP68 y de alta temperatura que sí existen llevan NTAG 213, NTAG 216 o ICODE SLIX2, que no ofrecen autenticación criptográfica del toque (R y V de listado, 29-11-2026). Para exterior, el 424 disponible en tienda es una pegatina on-metal de ø22 mm con IP54 declarada (V, 29-11-2026) o una tarjeta con IP67 o IP68 según el vendedor. No se ha identificado ningún soporte antivandálico con IK.

La alternativa con autenticación criptográfica fuera del NTAG 424 es MIFARE DESFire EV3. NXP lo describe como «compatible with NTAG DNA» en su SUN, tanto en la ficha del producto como en la hoja Rev. 3.1 (V, 28-11-2026). La hoja da -25 a +85 °C de operación para el chip, pero recomienda EV2 para diseños nuevos (V), así que la compatibilidad de los lectores queda sin resolver (NV). Hay tarjetas IP68 de revendedores europeos con mínimos bajos (R). La pulsera DESFire EV3 no publica en lo leído ni IP, ni temperatura, ni precio. NTAG 223 DNA ofrece SUN con AES-128 y CMAC en un chip de 144 bytes (V, hoja Rev. 3.2, 06-02-2026). Su hoja no declara autenticación mutua ni canal cifrado, sino verificación de contraseña (PWD_AUTH), y la clave SUNCMAC viene a 00h y debe programarla y bloquearla el cliente (V). La diferencia de garantías frente al 424 sigue siendo una inferencia (NV), pero ahora se apoya en la hoja.

Lo que más pesa en la seguridad del sistema no es el formato de la etiqueta, sino quién genera y guarda las claves AES del chip. NXP ofrece un servicio en el que el cliente aporta sus claves y su dominio. Las claves se insertan en fábrica, derivadas de un maestro guardado en módulos de seguridad FIPS 140-2 nivel 3 (V, folleto de NXP y página de servicios). La página no publica precio, mínimo, plazo ni distribuidor, y el dominio propio se enlaza por DNS al servicio de NXP (V), lo que añade una dependencia que hay que evaluar. La hoja del NTAG 424 DNA fija el valor de fábrica de las claves en 16 bytes a 00h (V, p.14). Los informes de fallos de autenticación en chips supuestamente vírgenes siguen sin comprobar (NV). Seritag indica que el comprador codifica sus discos (V), y la ficha de Identiv no declara precarga de claves (V). GoToTags indica que puede preconfigurar claves, SDM y NDEF bajo petición (V, 29-11-2026), y ShopNFC codifica chips que aporta el cliente sin declarar qué claves usa (V, 29-11-2026). Ningún proveedor leído confirma en su ficha con qué claves entrega el chip de fábrica.

Antes de elegir se necesitan las fichas pendientes: los datasheets de Identiv de los modelos ID-Safe (A572, A514, A616 y A680) y de ID-TOM A312, las fichas de ShopNFC, GoToTags, Beontag y Confidex, la ficha de DESFire EV3 para tarjetas y pulseras, y la documentación de ACS para el lector. Tampoco se han abierto los PDF de datos de ShopNFC y GoToTags, que serían la fuente de IP, IK y temperatura de sus productos. Sin ellas, ninguna cifra de IP, IK o temperatura de un producto concreto con NTAG 424 pasa de R.

## 2. Tabla de candidatos

Los precios están en moneda de listado, sin IVA cuando la fuente lo indica. Los tramos son unidades.

| Candidato | Proveedor (país) | Chip | Entorno (IP, IK, temperatura, metal) | Antimanipulación | Claves | Mínimo y plazo | Precio de listado | Marca |
|---|---|---|---|---|---|---|---|---|
| Disco on-metal 30 mm PVC (ST1273) | Seritag (Reino Unido, fuera de la UE) | NTAG 424 DNA | Sin IP ni IK declarados; «waterproof»; -15 a +60 °C de operación; lectura sobre metal de 16 a 20 mm (V) | No | El comprador codifica el disco con herramientas de Seritag o de Ixkio (V) | MOQ 10; «Stock Item - Immediate Dispatch»; 2.425 uds en stock (V) | 10-99: 1,50 USD; 100-999: 0,98; 1.000-9.999: 0,89; 10.000-19.999: 0,85; 20.000-49.999: 0,82; sin IVA (V) | V (28-11-2026, seritag.com/nfc-tags/30mm-on-metal-pvc-disc-ntag424). Envíos a la UE y aduanas no figuran en la ficha |
| Pegatina ø22 mm Circus Pro (ref. 3007218, ShopNFC) | Avery Dennison, vendida por ShopNFC (UE) | NTAG 424 DNA | Chip -25 a +70 °C y almacén -55 a +125 °C (V, ficha de ShopNFC, 29-11-2026); «rain and spray»; no sobre metal; IP y IK no declarados (V) | No | No declarado; codificación «NFC Encoding» 0,09 EUR/ud, claves no declaradas (V) | MOQ 10; en stock; plazo no declarado (V) | 1 ud 0,92 EUR; 50: 0,88; 100: 0,79; 500: 0,72; 2.000: 0,56; 8.000: 0,49. IVA no indicado (NV) | V (29-11-2026, shopnfc.com/en/nfc-stickers/487-nfc-stickers-ntag424-dna-d22mm.html) |
| Pegatina ø29 mm (ST-N424-29) | ShopNFC (España/Italia, UE) | NTAG 424 DNA | IP54 declarado en tienda (V26); chip -25 a +70 °C (V, hoja NXP); no sobre metal | No | «NFC Encoding» 0,09 EUR; claves propias no declaradas | MOQ 10; aparecía agotado | 1 ud 1,09 EUR; 50: 0,92; 100: 0,80; 500: 0,67; 1.000: 0,60 | V26. No figura en el listado NTAG DNA de ShopNFC leído el 29-11-2026 (V de ausencia en esa página). Su ficha no se ha releído |
| Inlay NTAG 424 DNA ø25 mm (34EJ25CNVM) | GoToTags (EE. UU., fuera de la UE) | NTAG 424 DNA | -25 a +70 °C; antena ø22 mm; 0,16 mm de grosor; resistente al agua; sin IP ni IK declarados; REACH y RoHS (V) | No | Preconfiguración de claves, SDM y NDEF «bajo petición» (V, categoría, 29-11-2026); claves de la ficha no declaradas | MOQ 10; stock normal, envío inmediato (V) | USD: 10 uds 0,94; 100: 0,79; 1.000: 0,68; 10.000: 0,45 (V). IVA no indicado (NV). Contradice el R de 0,60 a 1.000 uds | V (29-11-2026, store.gototags.com/simple-nfc-inlay-ntag-424-dna-25-mm-circle/) |
| Tamper loop NTAG 424 DNA TT 25 mm (TZKPLQENSX) | GoToTags | NTAG 424 DNA TT, 416 bytes | No declarado; no es antimetal (V) | Bucle de manipulación (V) | No declarado en la ficha | Descatalogado, sin stock (V). MOQ 500 en la ficha (V) | No publicado (V). Alternativa listada: tamper loop NTAG213 TT ø25 mm a 0,74 USD | V (29-11-2026, store.gototags.com/tamper-loop-nfc-sticker-ntag-424-dna-tt-25-mm-circle/). Ya no es una opción de compra |
| Tarjeta PVC 85 × 54 mm (0501600702) | ShopNFC (UE) | NTAG 424 DNA | IP68 y totalmente impermeable en la hoja de datos; no sobre metal; temperatura e IK no declarados (V) | No | No declarado; codificación 0,09 EUR/ud (V) | MOQ 10; impresión estándar de 7 a 20 días laborables, express de 2 a 10 (V) | 1,59 EUR; 50: 1,49; 200: 0,95; 800: 0,65; 2.000: 0,53; 6.000: 0,49. IVA no indicado (NV) | V (29-11-2026, shopnfc.com/en/nfc-cards/596-1098-nfc-cards-in-pvc-ntag424-dna.html) |
| Tarjeta PVC 85,5 × 54 mm (3E89WNJZVY) | GoToTags (EE. UU., fuera de la UE) | NTAG 424 DNA | -25 a +70 °C; IP67 declarada; impermeable; REACH y RoHS (V) | No | Preconfiguración bajo petición (V, categoría) | MOQ 10; «Normally Stocked» y envío inmediato en la especificación, pero «out of stock» en los metadatos de la misma página (V) | USD: 10 uds 0,80; 100: 0,77; 1.000: 0,62; desde 10.000 bajo presupuesto (V) | V (29-11-2026, store.gototags.com/nfc-pvc-card-ntag-424-dna/). Contradicción de disponibilidad |
| Etiqueta textil ø25 mm (I00PADNE9023) | ShopNFC (UE) | NTAG 424 DNA | -20 a +70 °C; resiste lavados domésticos (probada hasta 100 ciclos según la ficha); sin IP ni IK declarados; no sobre metal (V) | No | No declarado | MOQ 10 (V) | 1,09 EUR; 50: 0,99; 100: 0,82; 500: 0,76; 1.000: 0,69; 5.000: 0,64 (V). IVA no indicado (NV) | V (29-11-2026, shopnfc.com/en/nfc-hard-tags/553-nfc-garment-tags-ntag424-dna-in-flexible-pet-25mm.html) |
| Etiqueta textil termosellable ø35 mm (AC-N424-TS2) | ShopNFC (UE) | NTAG 424 DNA | Pico de resistencia de 120 °C; lavado doméstico ISO 6330; «totalmente impermeable» en la hoja (V); temperatura de operación no declarada | No | Protección con contraseña soportada (V) | MOQ 10 (V) | 1,29 EUR; 50: 1,20; 100: 1,15; 500: 1,09; 1.000: 0,99; 5.000: 0,88 (V). IVA no indicado (NV) | V (29-11-2026, shopnfc.com/en/wearable-nfc-tags/747-heat-sealable-nfc-tags-for-fabrics-ntag424-dna-35mm.html) |
| TagTamper NXP (oblea, NT4H2421TTDUD y TTDUF) | NXP (fabricante del chip) | NTAG 424 DNA TagTamper | Operación -25 a +70 °C (V, hoja NT4H2421Tx) | Sí: TTPermStatus y TTCurrStatus en el SUN; apertura irreversible (V) | Como el 424 estándar | Solo oblea troceada de 120 o 75 µm, MOQ 1 oblea (V, folleto de octubre de 2019). «Sampling now with select customers» (V) | No figura en la fuente | V (28-11-2026, nxp.com) |
| Etiqueta tamper-evident 50x25 mm NTAG 424 DNA TT; BrandGuard TT | rfidlabel.com (EE. UU., fuera de la UE) | NTAG 424 DNA TT | No declarado | Evidencia de apertura | No declarado | MOQ no visible | 145 a 3.013 USD; 207 a 4.321 USD según variante | Solo listado: V26 |
| ID-TOM-A794-424DNA (on-metal 28 mm, antena 25 mm) | Identiv (Alemania, UE) | NTAG 424 DNA, 416 B de usuario (V) | Operación -20 a +70 °C; almacén un año en desecante a 10-25 °C (V). IP, IK y medición sobre metal no declarados en la ficha (V) | No declarado en la ficha (V) | Cinco claves AES personalizables; precarga de claves del cliente no declarada (V) | No figura en la ficha (V) | No figura en la ficha (V) | V (28-11-2026, identiv.com/wp-content/uploads/2025/11/ID-TOM-A794-424DNA_Datasheet.pdf, ficha de 12/23). La hoja describe un inlay y una etiqueta de PET blanco, sin uso sobre metal |
| ID-A517-NTAG 424 DNA (familia NXP de Identiv) | Identiv | NTAG 424 DNA | IP, IK y temperatura no figuran en la página (V) | No figura en la página (V) | No figura en la página (V) | No figura (V) | No figura (V) | V (28-11-2026, identiv.com/product-family/id-nxp-ntag424-dna/). Ficha PDF no abierta |
| ID-Safe A572 y A514 NTAG 424 DNA TT | Identiv | NTAG 424 DNA TT | No visto | Tamper loop | No visto | NV | NV | R. Ficha de A572 con fecha 04/26 (R). No aparecen en las páginas leídas hoy (NV) |
| Circus Tamper Loop NTAG213 TT | Avery Dennison | NTAG 213 TT | No visto | Tamper loop | No aplica | Otros formatos del fabricante: 100.000 uds (R) | NV | R. Descartado: chip distinto |
| Pegatina on-metal 30 mm IP68 | ShopNFC | NTAG 213 | IP68 | No | No aplica | NV | 1 ud 0,89 EUR; 5.000: 0,53 | R (hoy). Descartado para 424 |
| Beontag Ironside Micro (antes Confidex) | Beontag (UE) | NTAG 213 o ICODE SLIX2 | IP68; -35 a +85 °C según listado de Beontag (R) | No | No aplica | NV | NV | R. El listado de ShopNFC de hoy la vende como NTAG 213 IP68 a 1,98 EUR (V, listado). No hay versión 424 con IP68. La ficha de Beontag no se ha releído |
| Beontag Heatwave Ultra / Tough | Beontag | UCODE 7xm, UHF, sin NFC | Hasta 235 °C | No | No aplica | NV | NV | R. Descartado: no es NFC |
| HID IN TAG 500 y Poly Tag | HID Global | ICODE SLIX2 o NTAG 216 | IP68, IP69K y 130 °C según revendedor | No | No aplica | NV | NV | R. Descartado para 424 |
| Pulsera silicona IP68 DESFire EV1/EV2/EV3 | IDCOLOR (Italia, UE) | DESFire EV1 a EV3 | IP68 según listado | No | No visto | 200 uds | 200 uds: 3,001 EUR; 2.000: 2,153 EUR (EV3 sin desglosar) | R (borrador de 26-11, no releído) |
| Pulsera DESFire EV3 2K (4095) | Hirsch | DESFire EV3 2K | Sin IP, temperatura ni precio publicados en lo leído | No | NV | Posibles cargos de puesta a punto y MOQ | NV | R (resumen de buscador) |
| Tarjeta PVC DESFire EV3 4K IP68 | rfid.it (Italia) y ShopNFC (UE) | DESFire EV3 | IP68 (PVC); -35 a +50 °C (R) | No | No visto | rfid.it: MOQ 20; ShopNFC: MOQ 10 | rfid.it: desde 1,15 EUR a 2.000 uds; ShopNFC: 1,49 EUR a 50 uds | R (revendedores, hoy) |
| Tarjeta DESFire EV3 2K HID IP68 | Gallagher (Nueva Zelanda) | DESFire EV3 2K | IP68; -25 a +50 °C (R) | No | NV | NV | NV | R. Discrepa con el -35 de otros listados |
| Compuesto DESFire EV3 8K | IDWholesaler (EE. UU.) | DESFire EV3 8K | NV | No | NV | MOQ 200 | 3,35 USD | R |
| NTAG 223 DNA con SUN | NXP (fabricante del chip) | NTAG 223 DNA, 144 bytes | Operación -25 a +70 °C; almacén -55 a +125 °C (V) | No | AES-128 en CMAC de 8 bytes; clave SUNCMAC a 00h al entregarse, el cliente la programa y la bloquea (V) | NV | NV | V (28-11-2026, NT2H2331G0 Rev. 3.2, 06-02-2026). StatusDetect (NT2H2331S0) no abierta |
| Personalización con claves del cliente | NXP (Trust Provisioning y servicios de codificación) | NTAG 424 DNA | No aplica | No aplica | Claves del cliente derivadas de un maestro en módulos FIPS 140-2 nivel 3; dominio propio enlazado por DNS al servicio de NXP (V) | No figura en la página de servicios (V) | No figura (V) | V (28-11-2026 y 29-11-2026, páginas «Value-Add NFC Services» y folleto). Coste y plazo sin fuente |
| SEOS (HID) | HID Global | SEOS | NV | NV | NV | NV | NV | NV. Sin fuente abierta |
| Soportes antivandálicos con IK10 o carcasas para checkpoint | Sin fabricante identificado | NA | NA | NA | NA | NA | NA | NV |

## 3. Fichas por candidato

### 3.1 NTAG 424 DNA (chip NXP)

**Qué es.** Chip NFC de tipo 4 con AES-128 y un mensaje dinámico (SUN o SDM). En cada toque genera un UID, un contador y un CMAC. El UID y el contador pueden ir en claro o cifrados (V, 28-11-2026, AN12196, p.24 y 31). La hoja NT4H2421Gx, Rev. 3.0 de 31-01-2019, declara cinco claves AES configurables (V). La autenticación mutua de tres pasos y la firma de originalidad ECC siguen siendo R, no releídas.

**Cómo se usa.** El servidor guarda las claves de cada etiqueta y su último contador. Cada toque envía una URL con el mensaje SUN. El servidor deriva las claves de sesión, calcula el CMAC y lo compara, y exige que el contador sea mayor que el anterior (V, AN12196, p.9, 14 y 17). La configuración del SUN se hace con el comando ChangeFileSettings (V, AN12196, p.31). El aparato solo transporta la lectura, lo que es coherente con D-022. La nota de NXP indica que los dispositivos con NFC abren el enlace sin ninguna aplicación instalada (V, AN12196, p.2). Eso confirma la lectura sin app en el teléfono, aunque no se ha probado con los aparatos de OpskrOn (NV).

**Con qué se combina.** Un lector NFC que lea tipo 4 y un servicio que cargue las claves, ya sea el de NXP o el de la plataforma de OpskrOn. Además, un backend con el registro de contadores por etiqueta.

**Para qué sirve.** Para demostrar que una etiqueta física concreta se ha leído en un momento concreto. No demuestra quién la sostenía. Esa distinción debe figurar en cualquier texto que hable de presencia.

**Por qué sí.** Es el chip con más documentación primaria leída en esta área (V, 28-11-2026): hoja estándar, hoja TagTamper, nota AN12196 y ficha de producto. Su contador y su CMAC son los que pide el modelo C del repositorio (`docs/MODELO_REPORTE_ACCESO_SEGURO.md`, según la nota `FUENTES_NXP.md`).

**Por qué no como única opción.** No se ha leído ningún producto con este chip que tenga IP68 e IK declarados. La hoja del chip no menciona IP ni IK (V). Su operación es de -25 a +70 °C y su almacén de -55 a +125 °C (V, 28-11-2026). Las cifras de temperatura de las etiquetas comerciales son de cada etiqueta y no del chip (ver la sección 4).

### 3.2 NTAG 424 DNA TagTamper

**Qué es.** La misma familia con un bucle conductor que detecta apertura. La hoja NT4H2421Tx, Rev. 3.0 de 31-01-2019, indica que el estado de apertura viaja en el mensaje SUN como TTPermStatus y TTCurrStatus (sección 9.3.5), que la apertura queda grabada de forma irrevocable y que el estado se mide al arrancar (secciones 1 y 10.2) (V, 28-11-2026).

**Cómo se usa.** El bucle se integra en el soporte: un adhesivo, una etiqueta o un precinto. El estado viaja en el mensaje SUN, de modo que el servidor puede saber si el soporte se abrió. NXP solo lista el TagTamper como oblea troceada de 120 o 75 µm con MOQ de una oblea (V, folleto de NXP de octubre de 2019). No hay en su catálogo una etiqueta ni un módulo TagTamper, de modo que el soporte lo integra un fabricante de etiquetas o el propio cliente.

**Con qué se combina.** Un soporte con bucle de dos pads, el mismo servidor de verificación y una regla de negocio para tratar un estado de apertura.

**Para qué sirve.** Detectar que un soporte exterior o un precinto ha sido manipulado. Es el caso de uso que pide la capa de credenciales de alta gama.

**Por qué sí.** Es la única opción con 424 y detección de manipulación que aparece en fuentes oficiales.

**Por qué no todavía.** La ficha de producto de NXP, revisada el 23-12-2025, dice que el estándar y el TagTamper están «sampling now with select customers» (V, 28-11-2026). Eso significa que no hay venta abierta en volumen. Identiv afirma en un resumen de 04/26 que ya lo incluye (R), pero las dos fichas de Identiv leídas hoy no declaran tamper (V), así que esa afirmación queda sin confirmar (NV). Tampoco se sabe el mínimo ni el plazo para un fabricante de etiquetas. La hoja NT4H2421Tx se contradice en su retención de datos. Declara 50 años en la página 2 y en la Tabla 2 de la página 5, y 20 años en la Tabla 100 de la página 92, con la misma condición de Tamb de 22 °C (V, 28-11-2026). Eso exige preguntar al fabricante qué cifra es la vigente.

### 3.3 Discos antimetal NTAG 424 DNA: Seritag

**Qué es.** Disco PVC de 30 mm con NTAG 424 DNA, «waterproof», para superficies metálicas, con alcance de lectura sobre metal de 16 a 20 mm (V, 28-11-2026).

**Cómo se usa.** Se pega sobre un soporte metálico, por ejemplo un bastidor o un armario de control, y el lector lo lee como cualquier 424. El comprador codifica el disco. La ficha ofrece «Seritag NTAG424 First Encoding», «Seritag NTAG424 Encoding (Not First)» y codificación para Ixkio Tag Manager (V). La ficha no dice con qué claves se codifica. Para verificación con claves propias, la codificación debe hacerse con esas claves y no con la plataforma del proveedor.

**Con qué se combina.** La codificación del propio comprador o la de Seritag, un lector y el servidor.

**Para qué sirve.** Una placa barata para metal en interior, con lectura confirmada a corta distancia.

**Por qué sí.** Es el único disco antimetal con 424 que se ha leído, con precio por tramos, MOQ 10 y stock inmediato (V, 28-11-2026).

**Por qué no.** No declara IP ni IK. Sí declara temperatura de operación de -15 a +60 °C (V). Sus precios están en USD sin IVA, así que no son comparables con los de la UE sin fijar cambio y portes. El borrador citaba una reposición «typically within 3 weeks». La ficha no recoge ese plazo y indica «Stock Item - Immediate Dispatch» (V), así que ese dato se retira. Está en el Reino Unido, así que implica aduanas e IVA de importación tras el Brexit, algo que es inferencia propia y no se ha comprobado (NV). La ficha no dice nada sobre envíos a la UE (V).

### 3.4 Pegatinas y discos 424 de catálogo UE: ShopNFC y Avery Dennison

**Qué es.** Pegatinas de ø22 mm (Avery Circus Pro, V) y de ø29 mm (ST-N424-29, V26), una pegatina on-metal de ø22 mm (SC-N424-22, V), una tarjeta PVC, una etiqueta textil de ø25 mm y otra termosellable de ø35 mm, todas con NTAG 424 DNA y vendidas por ShopNFC en la UE.

**Cómo se usan.** Las pegatinas de ø22 y ø29 mm se pegan sobre superficies no metálicas. La ø22 mm tiene «rain and spray», no declara IP y su chip declara -25 a +70 °C, cifra que confirma la hoja de NXP (V, 28-11-2026 y 29-11-2026). La ø29 mm declara IP54 en la tienda (V26), tiene el mismo rango de chip y no figura hoy en el listado NTAG DNA (V de ausencia). La on-metal de ø22 mm sí se usa sobre metal, declara IP54 y «rain and spray», y tiene -25 a +70 °C de chip y -55 a +125 °C de almacén (V, 29-11-2026). La tarjeta PVC declara IP68 y totalmente impermeable (V, 29-11-2026). La etiqueta textil de 35 mm admite un pico de 120 °C y lavado ISO 6330 (V, 29-11-2026). Las fichas PDF no se han abierto.

**Con qué se combinan.** Codificación de ShopNFC de 0,09 EUR por unidad, que escribe URL y otros registros en chips comprados allí o aportados por el cliente (V, 29-11-2026). La ficha no dice qué claves usa ni si entrega las de fábrica. Para claves propias, la codificación tendría que hacerla el cliente o confirmarse con ShopNFC (NV).

**Para qué sirven.** Placa de bajo coste para interior o exterior ligero, con compra en UE y MOQ 10. La on-metal sirve para activos metálicos en interior o exterior ligero.

**Por qué sí.** Son pegatinas y tarjetas 424 con precio en EUR, stock declarado y punto de venta en la UE (V26 y V, 29-11-2026). Permiten una prueba de protocolo económica.

**Por qué no como solución final.** Ninguna declara IK ni resistencia a UV. Solo la on-metal va sobre metal, y ninguna de las pegatinas de ø22 mm declara IP. Además, no se sabe si la codificación del proveedor entrega las claves de fábrica. Es un candidato para la fase de prueba y no para el producto.

### 3.5 Inlays, token y tamper loops: GoToTags

**Qué es.** Inlays y formatos (tokens, tarjetas, FPC, prendas) con NTAG 424 DNA. La categoría NTAG 424 DNA leída el 29-11-2026 lista nueve productos (V): inlay ø25 mm, token de lavado ø20 mm, inlay húmedo de 16 mm, prenda ø25 mm, tokens PVC de ø25 y ø15 mm, tarjeta PVC, FPC de ø24 mm y el tamper loop TT, que figura como descatalogado. GoToTags ofrece preconfiguración de claves, SDM, NDEF y parámetros SUN «bajo petición» (V, 29-11-2026). Las fichas de los productos se leyeron en el inlay ø25 mm, la tarjeta PVC y el tamper loop TT (V, 29-11-2026).

**Cómo se usa.** Como inlay, se integra en una carcasa propia. Como token o tarjeta, se entrega ya formateado.

**Con qué se combina.** La preconfiguración de GoToTags, o un proceso propio si se acepta el formato de inlay.

**Para qué sirve.** Un formato en el que la carcasa la diseña el cliente, con precio bajo en volumen. En el inlay de 25 mm, la ficha da 0,68 USD a 1.000 uds y 0,45 USD a 10.000 uds (V, 29-11-2026). El R anterior de 0,60 USD a 1.000 uds queda contradicho.

**Por qué no.** Está en EE. UU., fuera de la UE. La preconfiguración de claves supone que el cliente confía en el proveedor para las claves finales, lo que choca con el requisito de que nadie fuera de OpskrOn vea las claves. El texto general de la tienda indica que las personalizaciones tienen MOQ de 500 uds y unas tres semanas de plazo (V, 29-11-2026), pero no hay cifras por producto. El tamper loop TT está descatalogado y sin precio (V), así que la tarjeta y el token con 424 son los únicos formatos con tamper activo que se podrían pedir, y ninguno de los dos declara antimanipulación. Las fichas PDF no se han abierto.

### 3.6 Identiv: ID-TOM, ID-Safe y ID-A517

**Qué es.** Fichas de Identiv con NTAG 424 DNA. Hoy se ha leído la del ID-TOM A794 (ficha de 12/23). Declara cinco claves AES personalizables y 416 bytes de usuario (V, 28-11-2026). La página de familia lista también el A517, que no declara tamper, IP, IK ni temperatura en la página (V). El buscador de productos de Identiv muestra los ID-Safe A616 y A680 con NTAG 424 DNA, que no se han leído (R, extracto). Los modelos A572 y A514 del borrador no aparecen en las páginas leídas hoy (NV). Identiv también presenta el ID-TOM A312 de dos formas distintas: la página de familia lo describe como 424DNA (V), y el extracto del buscador lo describe como NTAG 213 (R). Eso es una contradicción interna del sitio que hay que resolver con la ficha del A312.

**Cómo se usa.** Como etiqueta de la gama Identiv, pegada o integrada según el formato.

**Con qué se combina.** La codificación del fabricante, si acepta claves de OpskrOn, o la codificación propia. Identiv también aparece en el repositorio como posible proveedor del lector uTrust 3700 F (ver `PETICIONES_DE_PRESUPUESTO.md`), pero esa compatibilidad no está confirmada (NV).

**Para qué sirve.** Es el fabricante europeo más directo para 424 con ficha pública, si las fichas lo confirman.

**Por qué sí, y por qué no todavía.** Sí porque publica fichas de 424 con claves personalizables. No todavía porque la ficha del A794 no declara IP, IK, medición sobre metal, tamper ni precarga de claves (V). La presencia de un 424 con tamper loop en Identiv sigue sin confirmarse (NV).

### 3.7 Industriales IP68 y de alta temperatura: Beontag, Confidex, HID

**Qué es.** Etiquetas industriales con IP68, IP69K y rangos de hasta 130 °C o 235 °C. Son NTAG 213, NTAG 216, ICODE SLIX2 o UCODE UHF según el caso (R).

**Cómo se usan.** Para activos metálicos o expuestos, con lectura NFC o UHF.

**Con qué se combinan.** Lectores NFC de tipo 2, o UHF en el caso de Heatwave.

**Para qué sirven.** Como ancla física no criptográfica o como identificador de activo. No como prueba de presencia.

**Por qué no para la prueba de presencia.** No tienen cifrado ni CMAC: un toque copiado es idéntico a uno original. Heatwave no es NFC. En las categorías de Beontag leídas el 29-11-2026 (on-metal e inlays estándar) no aparece ninguna etiqueta NTAG 424 con IP68 declarada (V). El filtro de chip de los inlays estándar sí incluye NXP NTAG424, pero no se ha identificado el producto ni su ficha (NV). En HID no se ha encontrado una versión 424 con IP68 o rango extendido (R). Hay que pedirla a medida (ver `PETICIONES_DE_PRESUPUESTO.md`). Confidex: confidex.fi redirige a una nota de prensa de Beontag sobre la compra de Confidex, de 19-05-2022 (V, 29-11-2026), y no se ha localizado un catálogo de Confidex con NTAG 424 (NV). Los listados de ShopNFC de productos Confidex son NTAG 213 con IP68 o IP67 (V de listado).

### 3.8 MIFARE DESFire EV3 con SDM/SUN

**Qué es.** Chip de tarjeta de NXP, con AES y un esquema de seguridad por aplicaciones, archivos y derechos de acceso. La ficha del producto indica que el SUN se activa con SDM y que es «compatible with NTAG DNA» (V, 28-11-2026, nxp.com/products/MF3DHx3). La hoja Rev. 3.1, de 11-01-2024, dice lo mismo (V, p.4 y p.12).

**Cómo se usa.** Se crea un archivo NDEF estándar dentro de la aplicación y se activa SDM en ese archivo. Las claves y los derechos se gestionan con comandos propios. No tiene bits OTP como el NTAG, así que todo se controla con derechos de acceso (R, no releído). La hoja indica que las claves de aplicación del juego activo se inicializan con la clave por defecto y que NXP carga claves DAM para su servicio AppXplorer (V, p.3 y p.16). Eso exige comprobar qué claves trae cada tarjeta antes de usarla (NV).

**Con qué se combina.** Un lector que hable DESFire EV3 (no confirmado para móviles, NV), un backend que entienda el formato SDM del EV3, y un proveedor de tarjetas o pulseras.

**Para qué sirve.** Una credencial física con autenticación en la tarjeta o la pulsera, que puede convivir con el mismo patrón de verificación en servidor.

**Por qué sí.** Hay tarjetas IP68 de revendedores de la UE con MOQ bajo (rfid.it: MOQ 20; ShopNFC: MOQ 10) y precios entre 1,15 y 1,49 EUR (R).

**Por qué no todavía.** Las pulseras (Hirsch, IDCOLOR, ICT) no publican temperatura, IP ni precio fiable en lo leído (R). Para el chip, la hoja da -25 a +85 °C de operación y -55 a +125 °C de almacén, y 25 años de retención a 25 °C (V, p.7 y p.19). Esas cifras son del chip y no de la tarjeta. Los listados de tarjeta dan -35 a +50 °C o -25 a +50 °C (R). La hoja recomienda EV2 para diseños nuevos (V, p.14), pero no dice si el SDM exige la mensajería EV2 o la EV3 (NV). La compatibilidad con los lectores de móvil y las claves no son intercambiables con las del NTAG 424, algo que es inferencia propia (NV).

### 3.9 NTAG 223 DNA con SUN

**Qué es.** Chip NFC de tipo 2, con 144 bytes de usuario, retención de diez años y 100.000 ciclos de escritura. Tiene SUN con CMAC de 8 bytes sobre AES-128 (V, 28-11-2026, hoja NT2H2331G0 Rev. 3.2, de 06-02-2026, p.1, 3, 5 y 21). La ficha de la variante StatusDetect (NT2H2331S0) no se ha abierto.

**Cómo se usa.** Como un SUN básico: cada toque produce una URL con datos y un código de autenticación. La clave SUNCMAC viene a 00h al salir de fábrica, y la hoja obliga a bloquearla tras programarla (V, p.19 y p.22). Con la clave a 00h, cualquiera que la conozca podría calcular el código, así que la programación de la clave es un requisito de seguridad (inferencia propia).

**Con qué se combina.** Un lector NFC de tipo 2 y un servidor que verifique el MAC.

**Para qué sirve.** Una etiqueta barata con verificación de lectura, para casos de bajo riesgo.

**Por qué no como sustituto del 424.** La hoja no declara autenticación mutua ni canal cifrado. Declara verificación de contraseña (PWD_AUTH) y AES para el CMAC (V, p.12, 23 y 34). Por eso las garantías sobre la escritura y sobre el acceso a los datos son menores que en el 424, según inferencia propia (NV en cuanto a su alcance práctico).

### 3.10 Etiquetas industriales NTAG 213 o 216 sin criptografía

**Qué es.** Etiquetas IP68 con NTAG 213 o 216, por ejemplo la pegatina on-metal de 30 mm de ShopNFC (IP68, 0,89 EUR a una unidad, 0,53 EUR a 5.000 uds, R), o la Ironside Micro de Beontag.

**Por qué no para presencia.** Carecen de SUN y de CMAC. Son útiles solo como ancla física no criptográfica, por ejemplo para identificar un punto de control. Esto debe quedar escrito en la ficha de cada uso.

### 3.11 Personalización con claves del cliente: NXP

**Qué es.** Un servicio de NXP que permite al cliente aportar sus propias claves y su dominio. Las claves se insertan en la fábrica de NXP, derivadas de un maestro guardado en módulos de seguridad FIPS 140-2 de nivel 3 (V, 28-11-2026, folleto de NXP de octubre de 2019 y página «Value-Add NFC Services», revisada el 18-01-2023). Según la página, la opción de claves propias pertenece al servicio de autenticación y redirección. El dominio propio se enlaza al servicio por DNS, tanto en ese servicio como en el de validación y redirección (V).

**Cómo se usa.** OpskrOn pediría chips al fabricante o a un distribuidor, enviaría las claves derivadas de su maestro o usaría las de NXP, y configuraría el dominio del servicio. El servidor verificaría las URL con esas claves.

**Con qué se combina.** Un maestro de claves propio, guardado fuera del personal de producción, y el servidor de verificación. Las claves de la aplicación no deben pasar por el mismo sitio que las de fábrica.

**Para qué sirve.** Garantizar que ningún chip sale con claves de fábrica y que la clave final solo la conoce OpskrOn. Esto cumple el punto más importante de `FUENTES_NXP.md` y de `PETICIONES_DE_PRESUPUESTO.md` (ver la sección 4).

**Por qué sí.** Es la única vía de claves propias que se ha encontrado en fuentes oficiales de NXP (V).

**Por qué no todavía.** La página no publica precio, mínimo, plazo, cotización ni distribuidores (V, 28-11-2026, y de nuevo V de ausencia el 29-11-2026, con la página de servicios leída ese día). La parte segura de la página exige iniciar sesión y pedir acceso, y no se ha pedido (V). Hay que preguntar a NXP y a los proveedores el coste y el plazo del servicio de claves propias, y si ofrecen el mismo servicio sin depender de NXP para validar.

**Lectura del 29-11-2026.** La página de servicios de NXP (nxp.com/pages/nfc-services:NFC-SERVICES, revisada el 18-01-2023, leída hoy en fuente primaria) describe dos opciones de autenticación. En la de autenticación y redirección, el cliente puede elegir sus propias claves y su propio dominio, y enlazar su DNS al servicio de NXP (V). Ese servicio gestiona en un entorno FIPS 140-2 de nivel 3 las operaciones criptográficas, con mensajes SUN, autenticación y cifrado (V). En la de autenticación «standalone», el cliente gestiona sus etiquetas, pero NXP guarda sus claves secretas dedicadas en el mismo entorno (V). Por tanto, según el texto de NXP, la verificación criptográfica con claves propias se apoya en el servicio de NXP (V). La página no dice si un cliente puede verificar por su cuenta con sus claves, y esa pregunta queda como NV.

**Chip de catálogo, leído el 29-11-2026.** La ficha de la referencia NT4H2421G0DA8 (nxp.com/part/NT4H2421G0DA8, leída hoy) es un NTAG 424 DNA de catálogo cuya denominación indica «Default Key» (V). No es el servicio de claves propias. Declara una cantidad mínima de pedido de 28.000 unidades, un plazo de entrega de 39 semanas y un precio orientativo de 0,24 USD a partir de 1.000 unidades (V). Declara además 22.184 unidades en stock, con envío habitual en 1 a 2 días laborables, sin precisar si están en NXP o en distribuidores (V). Esas cifras corresponden al chip de catálogo y no sirven para presupuestar el servicio de claves.

## 4. Lo que sigue sin verificar

Las siguientes afirmaciones no tienen una fuente primaria leída. Las que se resolvieron hoy llevan su marca V.

* **Temperatura del chip NTAG 424 DNA**: resuelta. La hoja NT4H2421Gx da -25 a +70 °C de operación y -55 a +125 °C de almacén (V, 28-11-2026). La temperatura de cada etiqueta sigue siendo del fabricante de la etiqueta.
* **Claves de fábrica**: la hoja fija 16 bytes a 00h (V, p.14). La ficha de la referencia de catálogo NT4H2421G0DA8 la denomina «Default Key» (V, nxp.com, leída el 29-11-2026). Los informes de fallos de autenticación en chips supuestamente vírgenes siguen sin comprobar (NV). GoToTags ofrece preconfiguración bajo petición (V, 29-11-2026), sin declarar qué claves entrega por defecto. Ningún proveedor confirma en su ficha con qué claves entrega su producto.
* **IP, IK y temperatura de los NTAG 424 con adhesivo**: el A794 de Identiv no declara IP ni IK (V). ShopNFC declara IP54 en su pegatina on-metal ø22 mm e IP68 en su tarjeta PVC, y GoToTags declara IP67 en su tarjeta (V, 29-11-2026), pero sin ficha PDF. Ningún proveedor declara IK. Beontag no tiene una ficha 424 identificada (NV) y Confidex no tiene catálogo 424 localizado (NV).
* **Resistencia a UV**: no declarada en ninguna fuente leída (NV).
* **IK de cualquier soporte**: ninguna fuente lo declara, y no se ha identificado ningún soporte antivandálico.
* **TagTamper en volumen**: la disponibilidad queda como «sampling now with select customers» (V). El mínimo es una oblea (V, folleto de 2019). El precio y el plazo siguen sin fuente (NV).
* **Precios y plazos de Seritag**: verificados el 28-11-2026 (V). ShopNFC y GoToTags se leyeron el 29-11-2026 en sus fichas de producto (V), pero sus plazos de entrega solo figuran de forma general, y ninguna ficha indica si el precio incluye IVA (NV). rfidlabel.com sigue en V26.
* **Declaración UE de conformidad, RoHS y REACH**: GoToTags declara REACH y RoHS en la ficha de su inlay ø25 mm y de su tarjeta PVC (V, 29-11-2026), pero no se ha encontrado una declaración UE de conformidad de ningún producto. La ficha del A794 tampoco las menciona (V).
* **Compatibilidad del lector ACR1555U con NTAG 424 DNA** y su autenticación AES: sin cambios. La decisión sobre el lector pertenece al área 1 (`docs/estudios_sector/hardware_2026-11-26/1_lectores_y_acceso.md`).
* **Compatibilidad de DESFire EV3 con móviles NFC**: no comprobada (NV). La hoja recomienda EV2 para diseños nuevos, lo que añade una duda sobre el EV3 (NV).
* **Pulseras DESFire EV3**: temperatura, IP y precio sin fuente primaria (NV).
* **Aduanas e IVA** de la compra a Seritag tras el Brexit: inferencia propia, sin comprobar (NV).
* **Coste y condiciones del servicio de claves de NXP**: no figuran en las páginas leídas, incluida la de servicios releída el 29-11-2026 (V). Sin cifras (NV).
* **SEOS**: sin fuente abierta. Su licencia pasa por HID y es un ecosistema cerrado.
* **Retención del TagTamper**: resuelta como contradicción interna de la hoja NT4H2421Tx (V). Queda pendiente la cifra vigente, que solo puede confirmar el fabricante.
* **Dependencia del servicio de NXP para validar URL**: parcialmente resuelta. Con claves propias, la página de servicios de NXP sitúa las operaciones criptográficas en su servicio de autenticación (V, 29-11-2026). Queda abierto si la validación puede hacerse sin ese servicio (NV), ver 3.11.

## Verificado el 28-11-2026

Fuentes leídas hoy en nxp.com, identiv.com y seritag.com. Todas las cifras de NXP son extracciones dirigidas con página, como se explica en el método.

| Fuente (URL) | Qué se leyó | Resultado |
|---|---|---|
| nxp.com/docs/en/data-sheet/NT4H2421Gx.pdf (Rev. 3.0, 31-01-2019) | Temperaturas, retención, SDM, claves | Confirmado: operación -25 a +70 °C y almacén -55 a +125 °C (p.87); retención 50 años (p.2, 5, 87); claves de fábrica a 00h (p.14); SDM por ChangeFileSettings. Sin IP ni IK |
| nxp.com/docs/en/data-sheet/NT4H2421Tx.pdf (Rev. 3.0, 31-01-2019) | Retención, temperatura, tamper | Contradicción confirmada: 50 años (p.2 y Tabla 2, p.5) frente a 20 años (Tabla 100, p.92). Apertura irreversible y estado en el SUN (secciones 1, 9.3.5 y 10.2) |
| nxp.com/docs/en/application-note/AN12196.pdf (Rev. 2.0, 04-03-2025) | SDM, verificación, claves | Confirma ChangeFileSettings, UID mirror, SDMReadCtr y CMAC. Los dispositivos con NFC abren el enlace sin app (p.2). Recomienda configurar todas las claves en personalización (p.37) |
| nxp.com ficha NTAG424DNA (revisada 23-12-2025) | Estado y referencias | «Sampling now with select customers» para ambas variantes. Cinco referencias de pedido |
| nxp.com/docs/en/brochure/NTAG424_BROCHURE.pdf (octubre de 2019, rev. 1) | Presentaciones, MOQ, servicio de claves | TagTamper solo en oblea de 120 o 75 µm, MOQ 1 oblea. Claves derivadas en HSM FIPS 140-2 nivel 3 |
| nxp.com/pages/nfc-services:NFC-SERVICES (revisada 18-01-2023) | Claves y dominio propios | Dominio propio enlazado por DNS. Sin precio, mínimo, plazo, distribuidores ni dato sobre la validación |
| nxp.com/docs/en/data-sheet/MF3D_H_X3_SDS.pdf (Rev. 3.1, 11-01-2024) y nxp.com/products/MF3DHx3 | SDM, temperatura, retención | SUN por SDM «compatible with NTAG DNA» (p.4 y 12). Operación -25 a +85 °C (p.19). Retención 25 años a 25 °C (p.7). EV2 recomendado para diseños nuevos (p.14) |
| nxp.com/docs/en/data-sheet/NT2H2331G0.pdf (Rev. 3.2, 06-02-2026) | SUN, temperatura, retención, claves | SUN con CMAC de 8 bytes sobre AES-128. Operación -25 a +70 °C. Retención 10 años. SUNCMAC a 00h y bloqueo obligatorio. Solo PWD_AUTH, sin autenticación mutua declarada |
| identiv.com ficha ID-TOM-A794-424DNA (12/23) | Claves, IP, IK, temperatura, tamper | Operación -20 a +70 °C, 416 B, cinco claves AES. No declara IP, IK, tamper, MOQ, precio ni precarga de claves |
| identiv.com/product-family/id-tom-hf/ | Fichas de ID-TOM | A794 y A312 listados como 424DNA, sin IP, IK, temperatura, tamper, claves, MOQ ni precio |
| identiv.com/product-family/id-nxp-ntag424-dna/ | Modelo A517 | Sin tamper, IP, IK, temperatura, claves, MOQ ni precio en la página |
| seritag.com/nfc-tags/30mm-on-metal-pvc-disc-ntag424 | ST1273 | Precios, MOQ 10, stock 2.425 con envío inmediato, codificación por el comprador. Sin IP ni IK. Operación -15 a +60 °C |

Qué contradijo la fuente primaria. La retención del TagTamper se confirma como contradicción dentro de la propia hoja. El plazo de reposición de tres semanas de Seritag no figura en su ficha, que indica stock con envío inmediato. Identiv no declara tamper en las fichas leídas, así que su presencia en un 424 TT queda sin confirmar. Seritag codifica por cuenta del comprador, no es un servicio de codificación del proveedor. El dominio propio de NXP se enlaza al servicio de NXP por DNS, lo que confirma la dependencia que el borrador solo suponía.

## Verificado el 29-11-2026

Fuentes leídas hoy en shopnfc.com, gototags.com, store.gototags.com y beontag.com. Todas las cifras de precio son las de la página en el momento de la lectura, en la moneda que muestra cada tienda. Los precios de tienda no indican IVA, salvo que la fuente lo diga.

| Fuente (URL) | Qué se leyó | Resultado |
|---|---|---|
| shopnfc.com/en/ (inicio) | Categorías y destacados | Sin fichas técnicas. Vende Confidex Ironside Micro NTAG 213 IP68 (1,98 EUR) y Steelwave Micro II NTAG 213 IP67 (1,60 EUR), ambos con chip NTAG 213 |
| shopnfc.com/en/70-ntag-dna (categoría NTAG DNA) | Listado de productos NTAG 424 DNA | Seis productos 424 con tramos: pegatina ø22 mm, on-metal ø22 mm, prenda ø25 mm, inlay ø38 mm, tarjeta PVC y textil ø35 mm. El ø29 mm no figura. Los demás productos del listado son NTAG 210 o NTAG 213 |
| shopnfc.com/en/on-metal-nfc-tags/868-1723-... (SC-N424-22) | Ficha on-metal ø22 mm | Sobre metal, IP54 («rain and spray»), chip -25 a +70 °C, almacén -55 a +125 °C, retención 50 años. Tramos de 1,35 a 0,88 EUR, MOQ 10, en stock. Sin IK ni claves declaradas. Impresión: negra 1 a 2 días, UV 1 a 5 días, offset 6 a 8 semanas |
| shopnfc.com/en/nfc-stickers/487-nfc-stickers-ntag424-dna-d22mm.html (3007218) | Ficha pegatina ø22 mm | No sobre metal. Sin IP declarada. Chip -25 a +70 °C. Tramos de 0,92 a 0,49 EUR, MOQ 10, en stock. Origen Malasia |
| shopnfc.com/en/nfc-hard-tags/553-... (I00PADNE9023) | Ficha etiqueta textil ø25 mm | -20 a +70 °C, 440 µm, antena de cobre ø23 mm, lavado probado hasta 100 ciclos según la ficha, «fully waterproof». Tramos de 1,09 a 0,64 EUR, MOQ 10. Origen Singapur |
| shopnfc.com/en/wearable-nfc-tags/747-... (AC-N424-TS2) | Ficha textil termosellable ø35 mm | Pico de 120 °C, lavado ISO 6330, «fully waterproof», protección con contraseña soportada. Sin temperatura de operación declarada. Tramos de 1,29 a 0,88 EUR, MOQ 10. Origen Taiwán |
| shopnfc.com/en/nfc-cards/596-1098-... (0501600702) | Ficha tarjeta PVC | IP68, totalmente impermeable, no sobre metal, retención 50 años. Tramos de 1,59 a 0,49 EUR, MOQ 10. Impresión negra 1 a 2 días; estándar de 7 a 20 días laborables, express de 2 a 10. Origen Malasia |
| shopnfc.com/en/nfc-services/30-1310-... (codificación) | Servicio de codificación | 0,09 EUR por unidad, con tramos de 0,07 (1.000) a 0,03 EUR (100.000). Codifica chips del cliente, con bloqueo opcional. Programa URL y otros tipos bajo consulta. No dice qué claves usa |
| store.gototags.com/nfc-tags/ (y gototags.com) | Catálogo general y textos de compra | El texto general indica que los chips NTAG 424 DNA permiten preconfigurar claves, SDM, NDEF y SUN bajo petición. Las personalizaciones tienen MOQ de 500 uds y unas tres semanas (V). Las etiquetas estándar están en stock. gototags.com se leyó sin «www», porque la versión con «www» dio error de certificado TLS; no se usó skipTlsVerification |
| store.gototags.com/nfc-tags/nfc-tags-by-use/nxp-ntag-424-dna-nfc-tags/ | Catálogo NTAG 424 DNA | Nueve productos: inlay ø25 mm (0,94 USD; desde 0,45), token de lavado ø20 mm (1,81; desde 0,52), inlay húmedo de 16 mm (sin precio publicado), prenda ø25 mm (1,06; desde 0,37), tokens PVC ø25 mm (0,89; desde 0,17) y ø15 mm (0,89; desde 0,17), tarjeta PVC (0,80; desde 0,53), FPC ø24 mm (1,28; desde 0,96) y tamper loop TT (sin precio, descatalogado) |
| store.gototags.com/simple-nfc-inlay-ntag-424-dna-25-mm-circle/ (34EJ25CNVM) | Ficha inlay ø25 mm | -25 a +70 °C; antena ø22 mm; 0,16 mm; no sobre metal; resistente al agua; REACH y RoHS; stock normal; MOQ 10; vida útil de un año. USD: 0,94 (10 uds), 0,79 (100), 0,68 (1.000), 0,45 (10.000). El mismo producto y precio se venden en gototags.work |
| store.gototags.com/nfc-pvc-card-ntag-424-dna/ (3E89WNJZVY) | Ficha tarjeta PVC | IP67; REACH y RoHS; -25 a +70 °C; formato CR80 con 0,9 mm; no sobre metal; impresión directa a tarjeta. USD: 0,80 (10 uds), 0,77 (100), 0,62 (1.000). Stock: contradictorio en la misma página |
| store.gototags.com/tamper-loop-nfc-sticker-ntag-424-dna-tt-25-mm-circle/ (TZKPLQENSX) | Ficha tamper loop TT ø25 mm | Chip NTAG 424 DNA TT, 416 bytes, no sobre metal, MOQ 500, rollo de 1.000. Descatalogado, sin precio. Origen China. Alternativa: tamper loop NTAG213 TT ø25 mm a 0,74 USD |
| beontag.com (inicio) | Página principal | Sin productos NTAG 424 en la portada. Enlaza a la categoría de etiquetas RFID y NFC |
| beontag.com/rfid-tags-and-labels/category/on-metal-rfid/ | Categoría on-metal | 19 productos, casi todos UHF. El filtro de chip incluye NXP NTAG213 e ICODE SLIX2 y no incluye NTAG 424 (V de ausencia en el filtro). Heatwave Flag llega a 260 °C, pero es UHF |
| beontag.com/rfid-tags-and-labels/category/rfid-standard-inlays-and-labels/ | Inlays y etiquetas estándar | 29 productos. El filtro de chip incluye NXP NTAG424, pero el producto no se identifica en las fichas visibles |
| beontag.com/rfid-tags-and-labels/products/ | Listado general de RFID y NFC | 96 productos. El filtro de chip incluye NXP NTAG424. La Bio Paper Card (85,5 × 54 mm, HF NFC, variante con MIFARE DUOX) no declara IP ni temperatura en la vista. Su ficha no se ha abierto |
| beontag.com/press-releases/beontag-announces-acquisition-of-confidex/ | Nota de prensa | Beontag compró Confidex (fechada el 19-05-2022). Confidex fabrica RAIN RFID, NFC y BLE |
| confidex.fi | Página principal | Redirige a la nota de prensa de Beontag. No se ha leído ningún catálogo de Confidex (NV) |

Qué contradijo la fuente primaria el 29-11-2026. El tamper loop NTAG 424 DNA TT de GoToTags, que la lectura del 26-11 daba como existente, figura hoy como descatalogado y sin stock. El inlay ø25 mm de GoToTags cuesta 0,68 USD a 1.000 uds, no 0,60 como indicaba el R. La tarjeta PVC de GoToTags declara a la vez «Normally Stocked» y «out of stock» en la misma página. Para la misma familia de tarjeta, ShopNFC declara IP68 y GoToTags IP67, y ninguno de los dos cita la hoja del fabricante del chip para ese dato. El ø29 mm de ShopNFC no aparece en su listado NTAG DNA. La etiqueta textil de ShopNFC declara -20 a +70 °C de operación, mientras que el chip declara -25 a +70 °C.

## Lo que no pude comprobar

1. **Firecrawl (28-11-2026)**: los créditos se agotaron. El 29-11-2026, con los créditos repuestos, se ejecutaron 24 llamadas de las 25 permitidas (ver «Verificado el 29-11-2026»). No se rellenó ningún formulario de presupuesto ni de envío. Quedaron sin leer la categoría on-metal de ShopNFC (la respuesta fue demasiado grande para la lectura directa) y la página de inicio de GoToTags con «www», que dio error de certificado TLS. Esa página no se reintentó por otra vía; la lectura se hizo sin «www».
2. **Rutas cambiadas**: la página de producto del TagTamper de NXP y la de Seritag del borrador devuelven 404. Se localizaron las rutas vigentes. Los dominios nxp.com, identiv.com y seritag.com resuelven hoy.
3. **Fuente de las cifras de NXP**: se leyeron por consulta dirigida sobre el PDF completo, no por lectura íntegra. Las cifras que decidan una compra deben cotejarse con el PDF abierto.
4. **Fichas no leídas**: los PDF de datos de los productos de ShopNFC y GoToTags, la de Avery Dennison, la de Confidex (no encontrada), el producto NTAG 424 de Beontag (no identificado), rfidlabel.com, las hojas de ID-Safe A572, A514, A616 y A680 y de ID-TOM A312, la ficha StatusDetect NT2H2331S0, DESFire EV3 para tarjetas y pulseras (IDCOLOR, Hirsch, rfid.it, Gallagher), la documentación del ACR1555U y las declaraciones UE de conformidad de cualquier producto.
5. **Coste, plazo y mínimo del servicio de claves de NXP**: no figuran en las páginas leídas el 28-11 ni el 29-11. Queda por preguntar si la validación de URL puede hacerse sin el servicio de NXP (NV).

## Actualización del 29-11-2026

Firecrawl repuso su cupo el 29-11-2026. Con él se leyeron en fuente primaria la página de servicios de NXP y la ficha del chip de catálogo NT4H2421G0DA8, cuyas cifras se describen en la sección 3.11. La página del servicio de claves no aporta coste, mínimo ni plazo, y su parte segura exige acceso. Las lecturas de ShopNFC, GoToTags, Beontag y Confidex de ese mismo día se describen en la sección «Verificado el 29-11-2026». Los PDF de datos de sus productos siguen sin abrir.

Para cerrar el área quedan las lecturas del punto 4, en este orden: los PDF de datos de los productos de ShopNFC y GoToTags (en especial la on-metal ø22 mm de ShopNFC y el inlay de GoToTags), el producto NTAG 424 de Beontag, las hojas de ID-Safe y ID-TOM restantes, la ficha de DESFire EV3 para tarjetas y pulseras, y el manual del ACR1555U. Después se enviarán las peticiones de presupuesto del borrador de 26-11, que ya formulan las preguntas sobre claves, IP, IK, temperatura, MOQ y declaración de conformidad, y que ahora deben incluir el precio y el plazo del servicio de NXP. Ninguna de las cifras de este documento debe usarse en una decisión de compra antes de esas lecturas, en línea con D-024.
