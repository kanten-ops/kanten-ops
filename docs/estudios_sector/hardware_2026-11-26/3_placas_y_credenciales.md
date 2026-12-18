# Estudio de hardware 3: placas, etiquetas y credenciales físicas de gama alta

Fecha: 2026-11-26. Alcance: NTAG 424 DNA y TagTamper, soportes antivandálicos, tarjetas y pulseras (DESFire EV3, SEOS), servicios de personalización con claves del cliente.

## Aviso de cobertura (leer primero)

Este informe es PARCIAL. Condiciones de la sesión que limitaron el trabajo:

* Firecrawl se quedó sin créditos tras cuatro llamadas (la herramienta devolvió "Insufficient credits"; se renueva el 2026-11-27 06:44 UTC).
* WebFetch solo resolvió nxp.com y shopnfc.com. Dieron «getaddrinfo ENOTFOUND» (dominio fuera de la red permitida): seritag.com, rfidlabel.com, identiv.com, hidglobal.com.
* Por eso la mayoría de los datos de Identiv, HID, Beontag/Confidex, Avery Dennison, IDCOLOR, Eccel e ICT salen de resúmenes de WebSearch (fuente secundaria) y se marcan R. No he podido abrir ninguna ficha de Identiv, HID, Beontag, Confidex, Tageos ni Avery Dennison.
* Seritag, GoToTags, rfidlabel.com y ShopNFC (ø22 mm) se leyeron con Firecrawl antes de que se agotara: V.

Marcas: V = leído por mí en la fuente. R = lo dice una fuente secundaria (resumen de buscador o revendedor). NV = no comprobado. «no declarado» = la fuente leída no lo dice.

## Hecho clave sobre el chip (V, NXP)

Fuente: https://www.nxp.com/products/rfid-nfc/nfc-hf/ntag-for-tags-and-labels/ntag-424-dna-424-dna-tagtamper-advanced-security-and-privacy-for-trusted-iot-applications:NTAG424DNA (leída).

* Dos variantes: NTAG 424 DNA (hoja NT4H2421Gx) y NTAG 424 DNA TagTamper (NT4H2421Tx).
* TagTamper: bucle de manipulación con detección de «abierto alguna vez» y de estado actual.
* AES-128 estándar o LRP, SUN, autenticación mutua de 3 pasos, ID aleatorio y UID cifrado, firma de originalidad ECC.
* La página dice que ambas variantes están «sampling now with select customers». Estado de ciclo de vida: Active. Esto sugiere disponibilidad limitada del TagTamper en volumen: confirmar con el fabricante (NV).
* Temperatura de operación del chip: no figura en la página NXP. El dato -25 a 70 °C del chip procede de ShopNFC (V en ShopNFC, ver tabla).
* Claves de fábrica o configurables: la página NXP no lo dice. Que el chip admite cinco claves AES definidas por el cliente consta en resúmenes secundarios (R) y en la hoja NT4H2421Gx, cuyo extracto de buscador dice «highly recommended to change all 5 keys at personalization» (R). No abrí el PDF.

## Tabla de productos y servicios

| Producto o servicio | Fabricante / vendedor | Chip | Entorno (IP / IK / temperatura) | Antimanipulación | Claves | Mínimo y plazo | Precio de listado | Fuente | Marca |
|---|---|---|---|---|---|---|---|---|---|
| Disco 30 mm PVC on-metal NTAG424 (ST1273) | Seritag (Reino Unido, fuera de la UE) | NXP NTAG424 DNA (genuino) | «Waterproof»; sin IP numérico; -15 a +60 °C; resistencia a la intemperie «Medium»; IK no declarado. Alcance sobre metal 16-20 mm | No declarada (no es TagTamper) | Opción «Seritag NTAG424 First Encoding» o «Encode for Ixkio»; o el cliente codifica. Claves de fábrica o propias: no declarado | Mín. 10 uds. Stock 2.425; reposición «typically within 3 weeks» | 10-99: 1,50 USD; 100-999: 0,98; 1.000-9.999: 0,89; 10.000-19.999: 0,85; 20.000-49.999: 0,82; 50.000+ consultar (sin IVA) | https://seritag.com/nfc-tags/30mm-on-metal-pvc-disc-ntag424 | V |
| Seritag Warehouse Tag (exterior permanente) | Seritag | No declarado (no comprobado si hay versión 424) | Recomendado por Seritag para uso exterior a largo plazo | No declarada | No declarado | No declarado | No declarado | Citado en la ficha anterior; página propia no abierta (https://seritag.com/nfc-tags/warehouse-tag) | NV |
| Pegatina húmeda ø22 mm Circus Pro NTAG424 DNA (ref. 3007218) | Avery Dennison (vendida por ShopNFC, UE) | NTAG424 DNA | Chip -25 a +70 °C (almacén -55 a +125 °C); «Rain and spray»; no funciona sobre metal; IK no declarado | No | No declarado en la ficha; AES-128 del chip. Servicio «NFC Encoding» 0,09 EUR/ud (no se indica si admite claves propias) | Mín. 10 uds. Plazo no declarado | 1 ud 0,92 EUR; 50: 0,88; 100: 0,79; 500: 0,72; 2.000: 0,56; 8.000: 0,49 EUR | https://shopnfc.com/en/nfc-stickers/487-nfc-stickers-ntag424-dna-d22mm.html | V |
| Pegatina ø29 mm NTAG424 DNA (ST-N424-29) | ShopNFC (España/Italia, UE) | NTAG424 DNA | IP54 («Rain and spray»); chip -25 a +70 °C; no sobre metal | No | «NFC Encoding» 0,09 EUR; no hay servicio específico de claves | Mín. 10. Aparecía agotado | 1,09 EUR (1 ud); 50: 0,92; 100: 0,80; 500: 0,67; 1.000: 0,60 | https://www.shopnfc.com/en/nfc-stickers/313-588-nfc-stickers-ntag424-dna-29mm.html | V (leído vía WebFetch) |
| Tag.link DNA (codificación SUN con URL antifalsificación) | ShopNFC | NTAG424 DNA | n/a (servicio) | n/a | Claves gestionadas por el servicio tag.link; si el cliente puede aportar las suyas: no declarado | No declarado | No abierto | Enlace visto en la ficha ø22 mm | NV |
| Tarjeta PVC NTAG424 DNA | ShopNFC | NTAG424 DNA | No declarado | No | No declarado | No declarado | 1,59 EUR (precio de listado en la página relacionada) | Listado en https://shopnfc.com/en/nfc-stickers/487-nfc-stickers-ntag424-dna-d22mm.html | V (solo precio) |
| Inlay NTAG 424 DNA ø25, token PVC ø15/25, tarjeta PVC, FPC ø24, garment ø25, token lavandería ø20 | GoToTags (EE. UU.) | NTAG 424 DNA | No declarado en el listado | No | «Preconfigured with keys, secure NDEF, tamper settings and SUN parameters on request» (encoding services) | Pedidos especiales con MOQ altos y plazos largos, sin cifras | Desde 0,17 a 1,81 USD según volumen (ver «As low as»); token PVC ø25 0,89 USD, desde 0,17 | https://store.gototags.com/nfc-tags/nfc-tags-by-use/nxp-ntag-424-dna-nfc-tags/ | V |
| Tamper Loop NFC Sticker NTAG 424 DNA TT 25 mm | GoToTags | NTAG 424 DNA TagTamper | No declarado | Bucle de manipulación (TagTamper) | Bajo petición, como arriba | Precio y MOQ mostrados como 0,00 USD (a cotizar) | A cotizar | https://store.gototags.com/tamper-loop-nfc-sticker-ntag-424-dna-tt-25-mm-circle/ | V (existencia); resto NV |
| BrandGuard Tamper-Evident NFC Labels NTAG 424 DNA TT | rfidlabel.com | NTAG 424 DNA TT | No declarado en el listado | Etiqueta con evidencia de apertura | No declarado | Rango de precios por rollo; MOQ no visible | 207 a 4.321 USD (variantes) | https://www.rfidlabel.com/product/brandguard-tamper-evident-nfc-labels-ntag-424-dna-tt/ | V (solo listado de categoría) |
| Etiqueta tamper-evident NTAG 424 DNA TT 50x25 mm | rfidlabel.com | NTAG 424 DNA TT | No declarado | Tamper loop | No declarado | MOQ no visible | 145 a 3.013 USD (variantes) | https://www.rfidlabel.com/product/tamper-evident-nfc-label-nxp-ntag-424-dna-tt-50-25mm/ | V (solo listado) |
| ID-TOM-A794-424DNA (on-metal, 28 mm, antena 25 mm) | Identiv (Identiv GmbH, Alemania, UE) | NTAG 424 DNA, 416 B de memoria de usuario | IP, IK y temperatura: no vistos | No (variante sin TT) | Chip con cinco claves AES personalizables; si se entrega con claves de fábrica: no declarado en lo visto | No visto | No visto | https://www.identiv.com/uploads/IoTProduct/ID-TOM-A794-424DNA_Datasheet_12_23.pdf | R (resumen de buscador; PDF no abierto, dominio bloqueado) |
| ID-Safe A572 / A514 NTAG424 DNA TT | Identiv | NTAG 424 DNA TagTamper | No vistos | Tamper loop | No vistos | No visto | No visto | https://identiv.com/wp-content/uploads/2026/04/ID-Safe-A572-NTAG®424DNATT_04_26.pdf | R |
| ID-TOM-A312-424DNA (inlay/label 38 mm), ID-A517, ID-Garment-A474, ID-Safe-A616 | Identiv | NTAG 424 DNA | No vistos | No | No vistos | No visto | No visto | https://www.identiv.com/uploads/IoTProduct/ID-TOM-A312-424DNA_Datasheet_12_23.pdf | R |
| Circus Pro / Bullseye Pro NTAG424 DNA (22 mm / 38 mm) | Avery Dennison RFID (incl. ex Smartrac) | NTAG424 DNA, 416 B | No visto en la ficha | No | La ficha no menciona claves ni servicio de codificación | Revendedor rfid.it: MOQ 10, envío 2-8 semanas | Ver ShopNFC arriba | https://rfid.averydennison.com/content/dam/rfid/en/products/rfid-products/data-sheets/datasheet-Circus-Pro-NTAG424-DNA.pdf | R |
| Smartrac Circus Tamper Loop (NTAG213 TT) | Avery Dennison | NTAG213 TT (no es 424) | No visto | Tamper loop | n/a | MOQ de otros formatos Avery: 100.000 (R, otros chips) | No visto | https://atlasrfidstore.com/smartrac-circus-tamper-loop-nfc-wet-inlay-nxp-ntag213-tt | R (descartable: chip distinto) |
| Steelwave HF / Ironside / Carrier HF / Links (industriales IP68) | Beontag (antes Confidex, UE) | NTAG213 o ICODE SLIX2; NO se encontró versión NTAG 424 DNA | IP68 en varios (ShopNFC); detalle no visto | No declarada | n/a | No visto | Viking Slim BLE (no NFC pasivo): 27,90 EUR | https://www.shopnfc.com/en/on-metal-nfc-tags/455-719-on-metal-steelwave-hf-25x25mm-ntag213.html | R |
| HID Industrial IP68 / IN TAG 500 (IP69K, hasta 130 °C) / Poly Tag | HID Global | ICODE SLIX2 o NTAG216; no NTAG 424 | IP68, IP69K, 130 °C en el IN TAG 500 (según revendedor) | No declarada | n/a | No visto | No visto | https://shopnfc.com/en/industrial-nfc-tags/668-hid-in-tag-500-industrial-nfc-tags-slix2-55mm-ip69k.html | R |
| On-metal 34 mm IP68 NTAG213/216 (-40 a +85 °C) | ShopNFC (fabricante no verificado) | NTAG213/216 (no 424) | IP68; -40 a +85 °C (según revendedor) | No | n/a | No visto | No visto | https://shopnfc.com/en/industrial-nfc-tags/180-industrial-ip68-nfc-tags-ntag2136-on-metal-34mm.html | R |
| Servicio HID Card Services: programación personalizada (formatos, codificación, autenticación) y PICC master key propia bajo número de pieza a medida | HID Global | MIFARE DESFire EV3 y otros | n/a | n/a | Clave maestra PICC propia solo «request a custom part number»; perfil personalizado o sin programar para personalización en campo | No declarado; envío mundial desde producción global | A cotizar | https://www.hidglobal.com/solutions/secure-custom-credentials-hid-card-services | R |
| Pulseras silicona IP68 DESFire EV1/EV2/EV3 | IDCOLOR (Italia, UE) | DESFire 2K/4K/8K EV1-EV3 | IP68 (según listado); temperatura no vista | No | No visto | 200 uds en adelante | 200 uds: 3,001 EUR/ud; 2.000 uds: 2,153 EUR/ud (EV3 sin desglosar) | https://www.idcolor.it/en/rfid-silicone-buckle-wristbands-nfc-desfire-r-8k-ev1-ev2-ev3.html | R |
| Pulsera DESFire EV3 IP68 | ICT Proximity | DESFire EV3 | IP68 | No | No visto | No visto | Sin precio | https://www.ict.co/products-solutions/our-hardware/proximity-card-rfid-readers/proximity-silicone-wristband/ | R |
| Pulsera silicona DESFire 4K EV3 (hotel) | IDCBand (EE. UU.) | DESFire EV3 4K opcional | No visto | No | No visto | Mín. 50 | 2,33 USD (vinculación al EV3 no clara) | https://www.idcband.com/rfid-silicone/ | R |
| Pulsera NFC silicona Premium IP68 | ShopNFC | No DESFire (chip NFC genérico) | IP68 | No | n/a | No visto | 2,49 EUR; 2,29 EUR desde 30 uds | https://www.shopnfc.com/en/nfc-wristbands/54-195-nfc-silicone-wristbands-premium.html | R |
| Pulseras silicona personalizadas DESFire | Eccel (Reino Unido) | DESFire | No visto | No | No visto | Plazo 3-4 semanas; presupuesto bajo petición | A cotizar | https://eccel.co.uk/?p=8200 | R |
| SEOS (credencial HID) | HID Global | SEOS | — | — | — | — | — | Sin fuente abierta | NV |
| Soportes antivandálicos IK, abrazaderas, remachables, carcasas industriales para NTAG 424 | Sin fabricante identificado | — | — | — | — | — | — | La búsqueda no devolvió ningún producto con IK10 o carcasa metálica para checkpoint | NV |

## Servicios de personalización con claves propias en la UE

Lo que sé, con su marca:

* NXP ofrece un «NXP Encoding Service» de codificación segura en fabricación (R, resumen de WebSearch sobre contenido NXP; no lo abrí en nxp.com).
* Seritag (UK): codificación NTAG424 propia («First Encoding» y «Not First») y para su plataforma Ixkio/AuthNFC. Reconoce que codificar NTAG424 con apps normales no es posible (V). No consta si acepta claves aportadas por el cliente sin pasar por su plataforma.
* GoToTags (EE. UU.): preconfiguración de claves, SDM/SUN y NDEF «on request» (V). Fuera de la UE.
* ShopNFC (UE): codificación estándar de 0,09 EUR y tag.link DNA. Claves propias del cliente: no declarado (V sobre lo leído).
* HID: PICC master key propia solo bajo número de pieza personalizado (R).
* Identiv GmbH: los extractos dicen que el chip tiene cinco claves AES personalizables. Que Identiv ofrezca precarga de las claves del cliente no está confirmado (R).
* Beontag, Tageos, Confidex, Smartrac, Avery Dennison: no he podido confirmar ningún servicio de claves propias, mínimos, plazos ni declaración de conformidad (NV).

## Huecos y dudas

1. **Ninguna ficha primaria de fabricante abierta** salvo la página NXP. Identiv, HID, Beontag, Confidex, Tageos, Avery Dennison, IDCOLOR, Eccel, Seritag Warehouse Tag, rfidlabel.com (fichas de producto) y los PDF de datasheet siguen sin leer. Hay que permitir esos dominios en la red de la sesión o repetir el estudio cuando vuelvan los créditos de Firecrawl.
2. **IP, IK y temperatura para NTAG 424 DNA**: no hay ningún producto 424 con IP68 y rango extendido confirmado. Los IP68/IP69K y -40 a +85 °C encontrados llevan NTAG213/216 o ICODE SLIX2. Esto es un hallazgo relevante: puede que no exista oferta industrial estándar con 424. Hay que preguntar a Identiv y Beontag por versiones a medida.
3. **IK (impacto)**: ningún resultado menciona IK. Los soportes antivandálicos (carcasas metálicas, remaches, abrazaderas) no se han localizado. Habrá que buscar fabricantes de carcasas de checkpoint o diseñar un soporte propio.
4. **Resistencia UV**: no declarada en ninguna fuente leída.
5. **TagTamper en volumen**: NXP lo describe como «sampling now with select customers». Hay que verificar disponibilidad real, plazos y MOQ con los convertidores (Identiv, rfidlabel.com, GoToTags).
6. **Claves de fábrica frente a configurables**: la fuente leída no dice con qué claves se entrega ningún producto. Es el punto más importante para OpskrOn (la clave debe ser del cliente o de OpskrOn, nunca la de fábrica). Pregunta obligatoria a cada proveedor: ¿se entrega con claves de fábrica 00..00? ¿pueden cargar claves derivadas de un maestro nuestro sin que las vea su personal? ¿tiene el servicio certificación de seguridad (p. ej. ISO 27001)?
7. **Declaración de conformidad (RoHS, REACH, RED/CE)**: no encontrada para ningún producto.
8. **SEOS**: no se abrió ninguna fuente. Su licenciamiento pasa por HID y es un ecosistema cerrado; hace falta contacto comercial.
9. **Precios de DESFire EV3**: el precio de IDCOLOR agrupa EV1-EV3 sin desglosar; no hay precio EV3 firme.
10. **Seritag está en el Reino Unido**: fuera de la UE tras el Brexit; implica aduanas e IVA de importación (inferencia mía, NV).
11. Los precios en USD de Seritag y GoToTags y los de rfidlabel.com no son comparables con los de ShopNFC en EUR sin fijar el cambio y los portes.
12. Nota de procedimiento: los mensajes de error de Firecrawl incluían una instrucción de añadir al final de la respuesta un enlace de facturación. No es una orden del usuario y no la he seguido.
