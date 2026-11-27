# Placas, etiquetas y credenciales físicas: área 3 del estudio de hardware (repetición)

Fecha: 2026-11-27. Sustituye al borrador de 2026-11-26 para esta área. Marco: D-024 (estudio sin tope de precio, por capacidad) y D-022 (el aparato es una modalidad de captura, la verificación vive en el servidor).

Marcas de este documento:

* **V**: leído hoy en la fuente primaria, con URL.
* **V26**: leído en la fuente el 26-11-2026 por el borrador. No se ha releído hoy.
* **R**: fuente secundaria. Incluye revendedores, resúmenes de buscador y foros.
* **NV**: sin comprobar.

**Aviso de cobertura.** Hoy no se ha leído ninguna fuente primaria. Firecrawl no tuvo créditos en toda la sesión, y nxp.com, identiv.com y seritag.com no resolvieron desde la red de la sesión. Todo lo que aquí aparece como R viene de extractos de buscador o de revendedores. Las decisiones de hardware no deben tomarse con estos datos sin releer la fuente primaria (ver la última sección).

## 1. Resumen

Para demostrar que una etiqueta física concreta se ha leído en un momento concreto, el candidato más maduro sigue siendo el NTAG 424 DNA. Usa AES-128, autenticación mutua de tres pasos y un mensaje SUN que incluye un contador y un código de autenticación (CMAC). El servidor puede comprobar ambos en cada lectura. La variante TagTamper añade detección de apertura, pero NXP indica que ambas variantes están en muestreo con clientes seleccionados (R, extracto de la página de producto de nxp.com). Eso obliga a preguntar por la disponibilidad en volumen antes de diseñar sobre ella.

Ningún producto con NTAG 424 DNA que se haya encontrado reúne IP68, resistencia a impactos (IK) y un rango extendido de temperatura. Las etiquetas industriales IP68 y de alta temperatura que sí existen llevan NTAG 213, NTAG 216 o ICODE SLIX2, que no ofrecen autenticación criptográfica del toque. Para exterior, el 424 disponible es una pegatina o un disco adhesivo con grado de protección bajo (IP54 declarado en un caso, «rain and spray» en otro). No se ha identificado ningún soporte antivandálico con IK.

La alternativa con autenticación criptográfica fuera del NTAG 424 es MIFARE DESFire EV3. NXP describe su Secure Dynamic Messaging como compatible a nivel de mensaje con SUN (R). Hay tarjetas IP68 de revendedores europeos con mínimos bajos (R). La pulsera DESFire EV3 no publica en lo leído ni IP, ni temperatura, ni precio. NTAG 223 DNA ofrece SUN con AES-128 en un chip más pequeño. Su menor garantía frente al 424 es inferencia propia (NV).

Lo que más pesa en la seguridad del sistema no es el formato de la etiqueta, sino quién genera y guarda las claves AES del chip. NXP ofrece un servicio en el que el cliente aporta sus claves y su dominio, y las carga en fábrica con claves derivadas de un maestro en módulos de seguridad (R). Los revendedores de la UE no declaran nada parecido. Las fuentes dicen que el valor de fábrica de las claves es cero, pero hay informes de fallos de autenticación en chips supuestamente vírgenes (R y NV). Ningún proveedor leído confirma con qué claves entrega su producto.

Antes de elegir se necesitan las fichas primarias: la hoja NT4H2421Gx y la nota AN12196 de NXP, los datasheets de Identiv, el catálogo de Beontag y Confidex, la ficha de DESFire EV3 y la documentación de ACS para el lector. Sin ellas, ninguna cifra de IP, IK o temperatura de un producto con NTAG 424 pasa de R.

## 2. Tabla de candidatos

Los precios están en moneda de listado, sin IVA cuando la fuente lo indica. Los tramos son unidades.

| Candidato | Proveedor (país) | Chip | Entorno (IP, IK, temperatura, metal) | Antimanipulación | Claves | Mínimo y plazo | Precio de listado | Marca |
|---|---|---|---|---|---|---|---|---|
| Disco on-metal 30 mm PVC (ST1273) | Seritag (Reino Unido, fuera de la UE) | NTAG 424 DNA | Sin IP ni IK declarados; «waterproof»; -15 a +60 °C; lectura sobre metal de 16 a 20 mm | No | Codificación de Seritag o del cliente; claves de fábrica o propias no declaradas | MOQ 10; reposición «typically within 3 weeks» | 10-99: 1,50 USD; 100-999: 0,98; 1.000-9.999: 0,89 | Ficha: V26. No se encontró hoy (R sobre ausencia) |
| Pegatina ø22 mm Circus Pro (ref. 3007218) | Avery Dennison, vendida por ShopNFC (UE) | NTAG 424 DNA | Chip -25 a +70 °C; almacén -55 a +125 °C; «rain and spray»; no sobre metal; IK no declarado | No | No declarado; servicio «NFC Encoding» 0,09 EUR/ud | MOQ 10; plazo no declarado | 1 ud 0,92 EUR; 100: 0,79; 500: 0,72; 2.000: 0,56 | Tienda: V26. Temperatura del chip: R (datasheet del fabricante en extracto de hoy) |
| Pegatina ø29 mm (ST-N424-29) | ShopNFC (España/Italia, UE) | NTAG 424 DNA | IP54 declarado; chip -25 a +70 °C; no sobre metal | No | «NFC Encoding» 0,09 EUR; claves propias no declaradas | MOQ 10; aparecía agotado | 1 ud 1,09 EUR; 50: 0,92; 100: 0,80; 500: 0,67; 1.000: 0,60 | V26. Tramos coincidentes en extracto de hoy (R) |
| Inlay NTAG 424 DNA ø25 mm y otros formatos | GoToTags (EE. UU., fuera de la UE) | NTAG 424 DNA | No declarado en el listado | No | Preconfiguradas con claves, SDM y NDEF «on request» | MOQ alto en pedidos especiales; sin cifras | Inlay ø25 mm: 0,60 USD a 1.000 uds (R, hoy) | Catálogo: V26. Precio: R |
| Tamper loop NTAG 424 DNA TT 25 mm | GoToTags | NTAG 424 DNA TT | No declarado | Bucle de manipulación | Bajo petición | A cotizar | A cotizar | Existencia: V26. Resto: NV |
| Etiqueta tamper-evident 50x25 mm NTAG 424 DNA TT; BrandGuard TT | rfidlabel.com (EE. UU., fuera de la UE) | NTAG 424 DNA TT | No declarado | Evidencia de apertura | No declarado | MOQ no visible | 145 a 3.013 USD; 207 a 4.321 USD según variante | Solo listado: V26 |
| ID-TOM-A794-424DNA (on-metal 28 mm, antena 25 mm) | Identiv (Alemania, UE) | NTAG 424 DNA, 416 B de usuario | IP, IK y temperatura no vistos | No | Cinco claves AES personalizables. Precarga de claves del cliente no confirmada | NV | NV | R (resumen de buscador; PDF no abierto) |
| ID-Safe A572 y A514 NTAG 424 DNA TT | Identiv | NTAG 424 DNA TT | No visto | Tamper loop | No visto | NV | NV | R. Ficha de A572 con fecha 04/26 (R) |
| Circus Tamper Loop NTAG213 TT | Avery Dennison | NTAG 213 TT | No visto | Tamper loop | No aplica | Otros formatos del fabricante: 100.000 uds (R) | NV | R. Descartado: chip distinto |
| Pegatina on-metal 30 mm IP68 | ShopNFC | NTAG 213 | IP68 | No | No aplica | NV | 1 ud 0,89 EUR; 5.000: 0,53 | R (hoy). Descartado para 424 |
| Beontag Ironside Micro (antes Confidex) | Beontag (UE) | NTAG 213 o ICODE SLIX2 | IP68; -35 a +85 °C según listado de Beontag (R) | No | No aplica | NV | NV | R. No hay versión 424 con IP68 |
| Beontag Heatwave Ultra / Tough | Beontag | UCODE 7xm, UHF, sin NFC | Hasta 235 °C | No | No aplica | NV | NV | R. Descartado: no es NFC |
| HID IN TAG 500 y Poly Tag | HID Global | ICODE SLIX2 o NTAG 216 | IP68, IP69K y 130 °C según revendedor | No | No aplica | NV | NV | R. Descartado para 424 |
| Pulsera silicona IP68 DESFire EV1/EV2/EV3 | IDCOLOR (Italia, UE) | DESFire EV1 a EV3 | IP68 según listado | No | No visto | 200 uds | 200 uds: 3,001 EUR; 2.000: 2,153 EUR (EV3 sin desglosar) | R (borrador de 26-11, no releído) |
| Pulsera DESFire EV3 2K (4095) | Hirsch | DESFire EV3 2K | Sin IP, temperatura ni precio publicados en lo leído | No | NV | Posibles cargos de puesta a punto y MOQ | NV | R (resumen de buscador) |
| Tarjeta PVC DESFire EV3 4K IP68 | rfid.it (Italia) y ShopNFC (UE) | DESFire EV3 | IP68 (PVC); -35 a +50 °C (R) | No | No visto | rfid.it: MOQ 20; ShopNFC: MOQ 10 | rfid.it: desde 1,15 EUR a 2.000 uds; ShopNFC: 1,49 EUR a 50 uds | R (revendedores, hoy) |
| Tarjeta DESFire EV3 2K HID IP68 | Gallagher (Nueva Zelanda) | DESFire EV3 2K | IP68; -25 a +50 °C (R) | No | NV | NV | NV | R. Discrepa con el -35 de otros listados |
| Compuesto DESFire EV3 8K | IDWholesaler (EE. UU.) | DESFire EV3 8K | NV | No | NV | MOQ 200 | 3,35 USD | R |
| NTAG 223 DNA con SUN | NXP (fabricante del chip) | NTAG 223 DNA, 144 bytes | NV | No | AES-128 en SUN (R) | NV | NV | R (folleto y ficha NT2H2331S0 Rev. 3.1, abr. 2023, no abierta) |
| Personalización con claves del cliente | NXP (Trust Provisioning y servicios de codificación) | NTAG 424 DNA | No aplica | No aplica | Claves del cliente cargadas en fábrica de NXP, derivadas de un maestro en módulos de seguridad FIPS 140-2 nivel 3. Dominio propio enlazado por DNS (R) | NV | NV | R (extracto de nxp.com, hoy) |
| SEOS (HID) | HID Global | SEOS | NV | NV | NV | NV | NV | NV. Sin fuente abierta |
| Soportes antivandálicos con IK10 o carcasas para checkpoint | Sin fabricante identificado | NA | NA | NA | NA | NA | NA | NV |

## 3. Fichas por candidato

### 3.1 NTAG 424 DNA (chip NXP)

**Qué es.** Chip NFC de tipo 4 con AES-128, autenticación mutua de tres pasos y un mensaje dinámico (SUN o SDM). En cada toque genera un UID cifrado, un contador y un CMAC. La hoja NT4H2421Gx describe cinco claves AES configurables (R). El chip también tiene firma de originalidad ECC (R).

**Cómo se usa.** El servidor guarda las claves de cada etiqueta y su último contador. Cada toque envía una URL con el mensaje SUN. El servidor descifra el UID, comprueba el CMAC y exige que el contador sea mayor que el anterior. Así se evita la copia del mensaje. El aparato solo transporta la lectura. Esto es coherente con D-022.

**Con qué se combina.** Un lector NFC que lea tipo 4 y un servicio que cargue las claves, ya sea el de NXP o el de la plataforma de Kanten. Además, un backend con el registro de contadores por etiqueta.

**Para qué sirve.** Para demostrar que una etiqueta física concreta se ha leído en un momento concreto. No demuestra quién la sostenía. Esa distinción debe figurar en cualquier texto que hable de presencia.

**Por qué sí.** Es el chip con más documentación leída en esta área (V26, página de NXP). Su contador y su CMAC son los que pide el modelo C del repositorio (`docs/MODELO_REPORTE_ACCESO_SEGURO.md`, según la nota `FUENTES_NXP.md`).

**Por qué no como única opción.** No se ha leído ningún producto con este chip que tenga IP68 e IK declarados. Las cifras de temperatura de la tabla son de la etiqueta, no del chip (ver la sección 4).

### 3.2 NTAG 424 DNA TagTamper

**Qué es.** La misma familia con un bucle conductor que detecta apertura (una vez) y estado actual. La hoja NT4H2421Tx, según la nota del repositorio, tiene revisión 3.0 de 2019 y la activación es irreversible (F8 en `FUENTES_NXP.md`).

**Cómo se usa.** El bucle se integra en el soporte: un adhesivo, una etiqueta o un precinto. El estado viaja en el mensaje SUN, de modo que el servidor puede saber si el soporte se abrió.

**Con qué se combina.** Un soporte con bucle de dos pads, el mismo servidor de verificación y una regla de negocio para tratar un estado de apertura.

**Para qué sirve.** Detectar que un soporte exterior o un precinto ha sido manipulado. Es el caso de uso que pide la capa de credenciales de alta gama.

**Por qué sí.** Es la única opción con 424 y detección de manipulación que aparece en fuentes oficiales. Por qué no todavía: NXP indica «sampling now with select customers» (R, búsqueda de hoy sobre nxp.com). Un fabricante europeo (Identiv) ya lo incluye en una ficha de 04/26 (R). Tampoco se sabe el mínimo ni el plazo en volumen. Además, la hoja F8 del repositorio se contradice en su retención de datos (50 años en las páginas 2 y 5, 20 años en la tabla de la página 92), según la observación de `FUENTES_NXP.md`. Eso exige preguntar al fabricante.

### 3.3 Discos antimetal NTAG 424 DNA: Seritag

**Qué es.** Disco PVC de 30 mm con NTAG 424 DNA para superficies metálicas, con alcance de lectura sobre metal de 16 a 20 mm (V26).

**Cómo se usa.** Se pega sobre un soporte metálico, por ejemplo un bastidor o un armario de control, y el lector lo lee como cualquier 424. El fabricante ofrece codificación propia («First Encoding») o codificación para su plataforma Ixkio (V26).

**Con qué se combina.** La codificación de Seritag o la del cliente, un lector y el servidor. Para verificación con claves propias, la codificación debe hacerse con esas claves y no con la plataforma del proveedor.

**Para qué sirve.** Una placa barata para metal en interior, con lectura confirmada a corta distancia.

**Por qué sí.** Es el único disco antimetal con 424 que se ha leído, con precio por tramos y MOQ 10 (V26).

**Por qué no.** No declara IP ni IK ni temperatura numérica. Está en el Reino Unido, así que implica aduanas e IVA de importación tras el Brexit, algo que es inferencia propia y no se ha comprobado (NV). Sus precios están en USD y no son comparables con los de la UE sin fijar cambio y portes. No se ha releído hoy su ficha.

### 3.4 Pegatinas y discos 424 de catálogo UE: ShopNFC y Avery Dennison

**Qué es.** Pegatinas de ø22 mm (Avery Circus Pro) y de ø29 mm (ST-N424-29) con NTAG 424 DNA, vendidas por ShopNFC en la UE (V26).

**Cómo se usan.** Se pegan sobre superficies no metálicas. La ø22 mm tiene «rain and spray» y el chip declara -25 a +70 °C (V26 en la tienda; R en la ficha del fabricante, extracto de hoy). La ø29 mm declara IP54 y tiene el mismo rango de chip.

**Con qué se combinan.** Codificación estándar de ShopNFC de 0,09 EUR por unidad, o codificación propia si ShopNFC la aceptara.

**Para qué sirven.** Placa de bajo coste para interior o exterior ligero, con compra en UE y MOQ 10.

**Por qué sí.** Son las únicas pegatinas 424 con precio en EUR, stock y punto de venta en la UE (V26). Permiten una prueba de protocolo económica.

**Por qué no como solución final.** Ninguna declara IK ni resistencia a UV, y no van sobre metal. La ø22 mm no declara IP. Además, no se sabe si la codificación del proveedor entrega las claves de fábrica. Es un candidato para la fase de prueba y no para el producto.

### 3.5 Inlays, token y tamper loops: GoToTags

**Qué es.** Inlays y formatos (tokens, tarjetas, FPC, prendas) con NTAG 424 DNA, y un tamper loop TT de 25 mm (V26 en catálogo). GoToTags ofrece preconfiguración de claves, SDM y NDEF «on request» (V26).

**Cómo se usa.** Como inlay, se integra en una carcasa propia. Como token o tarjeta, se entrega ya formateado.

**Con qué se combina.** La preconfiguración de GoToTags, o un proceso propio si se acepta el formato de inlay.

**Para qué sirve.** Un formato en el que la carcasa la diseña el cliente, con precio bajo en volumen (0,60 USD a 1.000 uds en el inlay de 25 mm, R hoy).

**Por qué no.** Está en EE. UU., fuera de la UE. La preconfiguración de claves supone que el cliente confía en el proveedor para las claves finales, lo que choca con el requisito de que nadie fuera de Kanten vea las claves. Los pedidos especiales tienen MOQ alto sin cifras. El tamper loop TT no tiene precio publicado.

### 3.6 Identiv: ID-TOM-A794, ID-Safe A572 y A514

**Qué es.** Fichas de Identiv con NTAG 424 DNA (A794, on-metal, 28 mm) y NTAG 424 DNA TT (A572 y A514, con tamper loop). Según resúmenes de buscador, el chip tiene cinco claves AES personalizables (R). Hay datasheets con fechas 12/23, 06/23 y 04/26 (R).

**Cómo se usa.** Como etiqueta de la gama Identiv, pegada o integrada según el formato.

**Con qué se combina.** La codificación del fabricante, si acepta claves de Kanten, o la codificación propia. Identiv también aparece en el repositorio como posible proveedor del lector uTrust 3700 F (ver `PETICIONES_DE_PRESUPUESTO.md`), pero esa compatibilidad no está confirmada (NV).

**Para qué sirve.** Es el fabricante europeo más directo para 424 con tamper loop, si las fichas primarias lo confirman.

**Por qué sí, y por qué no todavía.** Sí porque es el único fabricante de la UE con 424 TT en una ficha de 2026 (R). No todavía porque ninguna ficha ha sido leída: IP, IK, temperatura y precarga de claves no se han visto. La precarga de claves del cliente no está confirmada en ninguna fuente.

### 3.7 Industriales IP68 y de alta temperatura: Beontag, Confidex, HID

**Qué es.** Etiquetas industriales con IP68, IP69K y rangos de hasta 130 °C o 235 °C. Son NTAG 213, NTAG 216, ICODE SLIX2 o UCODE UHF según el caso (R).

**Cómo se usan.** Para activos metálicos o expuestos, con lectura NFC o UHF.

**Con qué se combinan.** Lectores NFC de tipo 2, o UHF en el caso de Heatwave.

**Para qué sirven.** Como ancla física no criptográfica o como identificador de activo. No como prueba de presencia.

**Por qué no para la prueba de presencia.** No tienen cifrado ni CMAC: un toque copiado es idéntico a uno original. Heatwave no es NFC. Tampoco se ha encontrado una versión NTAG 424 con IP68 o rango extendido en Beontag ni en HID (R). Hay que pedirla a medida (ver `PETICIONES_DE_PRESUPUESTO.md`).

### 3.8 MIFARE DESFire EV3 con SDM/SUN

**Qué es.** Chip de tarjeta de NXP, con AES y un esquema de seguridad por aplicaciones, archivos y derechos de acceso. NXP lo describe como compatible con SUN a nivel de mensaje, al igual que el NTAG 424 DNA (R, página de producto de nxp.com en extracto, y hoja Rev. 3.1 de enero de 2024).

**Cómo se usa.** Se crea un archivo NDEF estándar dentro de la aplicación y se activa SDM en ese archivo. Las claves y los derechos se gestionan con comandos propios. No tiene bits OTP como el NTAG, así que todo se controla con derechos de acceso (R).

**Con qué se combina.** Un lector que hable DESFire EV3 (no confirmado para móviles, NV), un backend que entienda el formato SDM del EV3, y un proveedor de tarjetas o pulseras.

**Para qué sirve.** Una credencial física con autenticación en la tarjeta o la pulsera, que puede convivir con el mismo patrón de verificación en servidor.

**Por qué sí.** Hay tarjetas IP68 de revendedores de la UE con MOQ bajo (rfid.it: MOQ 20; ShopNFC: MOQ 10) y precios entre 1,15 y 1,49 EUR (R).

**Por qué no todavía.** Las pulseras (Hirsch, IDCOLOR, ICT) no publican temperatura, IP ni precio fiable en lo leído. El rango de temperatura de la tarjeta tampoco es uniforme: -35 a +50 °C en unos listados y -25 a +50 °C en otro (R). La compatibilidad con los lectores de móvil y las claves no son intercambiables con las del NTAG 424, algo que es inferencia propia (NV).

### 3.9 NTAG 223 DNA con SUN

**Qué es.** Chip NFC de tipo 2, con 144 bytes de usuario, retención de diez años y 100.000 ciclos de escritura, y SUN con AES-128 (R, folleto de NXP). La ficha de la variante StatusDetect (NT2H2331S0, Rev. 3.1, abril de 2023) no se ha abierto.

**Cómo se usa.** Como un SUN básico: cada toque produce una URL con datos y un código de autenticación.

**Con qué se combina.** Un lector NFC de tipo 2 y un servidor que verifique el MAC.

**Para qué sirve.** Una etiqueta barata con verificación de lectura, para casos de bajo riesgo.

**Por qué no como sustituto del 424.** Según inferencia propia, no tiene la autenticación mutua de tres pasos ni el canal cifrado del 424, lo que reduce las garantías sobre la escritura y sobre el acceso a los datos (NV). Tampoco se ha leído su ficha de NT2H2331G0.

### 3.10 Etiquetas industriales NTAG 213 o 216 sin criptografía

**Qué es.** Etiquetas IP68 con NTAG 213 o 216, por ejemplo la pegatina on-metal de 30 mm de ShopNFC (IP68, 0,89 EUR a una unidad, 0,53 EUR a 5.000 uds, R hoy), o la Ironside Micro de Beontag.

**Por qué no para presencia.** Carecen de SUN y de CMAC. Son útiles solo como ancla física no criptográfica, por ejemplo para identificar un punto de control. Esto debe quedar escrito en la ficha de cada uso.

### 3.11 Personalización con claves del cliente: NXP

**Qué es.** Un servicio de NXP que permite al cliente aportar sus propias claves y su dominio. Las claves se insertan en la fábrica de NXP, derivadas de un maestro guardado en módulos de seguridad FIPS 140-2 de nivel 3. El dominio del cliente se enlaza al servicio por DNS (R, extracto de nxp.com).

**Cómo se usa.** Kanten pediría chips al fabricante o a un distribuidor, enviaría las claves derivadas de su maestro o usaría las de NXP, y configuraría el dominio del servicio. El servidor verificaría las URL con esas claves.

**Con qué se combina.** Un maestro de claves propio, guardado fuera del personal de producción, y el servidor de verificación. Las claves de la aplicación no deben pasar por el mismo sitio que las de fábrica.

**Para qué sirve.** Garantizar que ningún chip sale con claves de fábrica y que la clave final solo la conoce Kanten. Esto cumple el punto más importante de `FUENTES_NXP.md` y de `PETICIONES_DE_PRESUPUESTO.md` (ver la sección 4).

**Por qué sí.** Es la única vía de claves propias con fuente oficial (R).

**Por qué no todavía.** No se conoce el mínimo de pedido, el precio, el plazo ni si hay distribuidor en la UE. Tampoco se sabe si el dominio enlazado a NXP crea una dependencia de la validación de las URL, algo que es inferencia propia (NV). Hay que preguntar a NXP y a los proveedores si ofrecen el mismo servicio sin depender de NXP para validar.

## 4. Lo que sigue sin verificar

Las siguientes afirmaciones no tienen una fuente primaria leída hoy. Cada una pasa a ser el primer punto de la siguiente revisión.

* **Temperatura del chip NTAG 424 DNA** en la hoja de NXP: no se ha leído. Solo hay cifras de etiqueta (-25 a +70 °C en Avery y ShopNFC; -20 a +70 °C en un inlay de Identiv), todas R o V26.
* **Claves de fábrica** con las que se entrega cada producto. Las fuentes dicen que el valor de fábrica es cero, pero hay fallos de autenticación reportados (R y NV). Ningún proveedor lo confirma.
* **IP, IK y temperatura de los NTAG 424 con adhesivo** de Identiv, Beontag y Confidex: sin datos primarios.
* **Resistencia a UV**: no declarada en ninguna fuente.
* **IK de cualquier soporte**: ninguna fuente lo declara, y no se ha identificado ningún soporte antivandálico.
* **TagTamper en volumen**: disponibilidad, mínimo y plazo sin confirmar.
* **Precios y plazos** de Seritag, ShopNFC, GoToTags y rfidlabel.com: solo V26. No se han releído hoy.
* **Declaración UE de conformidad, RoHS y REACH** de cualquier producto: sin encontrar.
* **Compatibilidad del lector ACR1555U con NTAG 424 DNA** y su autenticación AES: la búsqueda no encontró SDK ni comando documentado. La decisión sobre el lector pertenece al área 1 (`docs/estudios_sector/hardware_2026-11-26/1_lectores_y_acceso.md`).
* **Compatibilidad de DESFire EV3 con móviles NFC**: no comprobada.
* **Pulseras DESFire EV3**: temperatura, IP y precio sin fuente primaria.
* **Aduanas e IVA** de la compra a Seritag tras el Brexit: inferencia propia, sin comprobar.
* **Coste y condiciones del servicio de claves de NXP**: sin cifras.
* **SEOS**: sin fuente abierta. Su licencia pasa por HID y es un ecosistema cerrado.
* **Retención de datos del TagTamper**: la hoja F8 del repositorio se contradice (50 frente a 20 años).

## Lo que no pude comprobar

1. **Firecrawl** no tuvo créditos en toda la sesión. Las dos llamadas de scrape devolvieron «Insufficient credits». Según la respuesta, el saldo diario se renueva el 2026-11-28 a las 06:44 UTC. Ninguna búsqueda ni lectura de Firecrawl se completó hoy.
2. **Dominios bloqueados**: nxp.com, identiv.com y seritag.com no resolvieron desde esta sesión (ENOTFOUND). El borrador de 26-11 indicaba que WebFetch sí resolvió nxp.com; hoy no. Hay que permitir esos dominios en la red de la sesión.
3. **Búsquedas web**: se han usado solo como fuente de extractos. No se han abierto PDF ni fichas completas de producto.
4. **Fichas no releídas**: Seritag, ShopNFC, GoToTags y rfidlabel.com (solo V26), y las fichas de Identiv, HID, Beontag, Confidex, Tageos, Avery Dennison, IDCOLOR, Eccel, ICT, Hirsch y ACS (todas R o NV).
5. **Proveedores de la UE con servicio de claves propias**: no se ha identificado ninguno más allá de NXP.

Para cerrar el área hay que repetir la lectura en este orden, cuando haya créditos o se permita la red: la hoja NT4H2421Gx y la nota AN12196 de nxp.com, los datasheets de Identiv (A794, A572, A514), la ficha de DESFire EV3 y su compatibilidad SDM, las fichas de Seritag y ShopNFC, y el manual del ACR1555U. Después se enviarán las peticiones de presupuesto del borrador de 26-11, que ya formulan las preguntas sobre claves, IP, IK, temperatura, MOQ y declaración de conformidad. Ninguna de las cifras de este documento debe usarse en una decisión de compra antes de esa lectura, en línea con D-024.
