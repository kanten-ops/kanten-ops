# Investigación de hardware para el modelo C (móvil del trabajador + placa NFC NTAG 424 DNA)

Fecha de consulta: 2026-11-21. Contexto leído: `CLAUDE.md` y la sección 2.7 de `docs/MODELO_REPORTE_ACCESO_SEGURO.md` (una a dos etiquetas por centro, variante antimanipulación, coste de material estimado en 5 a 10 euros por centro antes de esta investigación (los precios leídos dan de 2,4 a 3,2 euros de etiquetas, sección 6), lector USB y guion propio para alta masiva).

## 0. Limitaciones de esta investigación (leer primero)

En la primera sesión, `WebFetch` falló en todos los dominios probados (www.nxp.com, www.shopnfc.com, rfid.it) con `getaddrinfo ENOTFOUND`, de modo que no había ningún dato [V]. Las lecturas posteriores con `curl` cambiaron ese estado (ver el registro de cambios): las fichas de ShopNFC y rfid.it se leyeron el 21-11-2026 y la documentación de NXP se leyó completa el 21-11-2026 (hoja técnica NT4H2421Gx, AN12196, hoja NT4H2421Tx, AN10922 y AN12321, con URL, revisión, páginas y huella SHA-256 en `docs/descubrimiento/FUENTES_NXP.md`). Lo que sigue como **[R]** procede de resúmenes de búsqueda. Los precios pueden estar desfasados, no siempre indican si llevan IVA y no incluyen envío. Los datos que no aparecieron en ninguna fuente se marcan **[NV]** y no se rellenan.

Leyenda: [V] verificado en página del vendedor o fabricante; [R] fuente secundaria o fragmento de búsqueda; [NV] no verificado.

### Registro de cambios

* **Versión 0.5 (2026-11-24).** Se aplican dos correcciones del estudio del panorama competitivo. El hueco de la etiqueta antimanipulación con NTAG 424 DNA se reformula como "no se encontró en ShopNFC ni en rfid.it", con Identiv y Tageos como fabricantes que la declaran **[R]** y presupuesto pendiente. La afirmación de que Web NFC solo funciona en Chrome para Android baja de [V] a **[R]** en las secciones 5 y 7.

* **Versión 0.4 (2026-11-21).** Se lee la documentación de NXP y se aplican las correcciones de su reverificación. Las filas de producto, códigos de pedido, nota de aplicación y distancia pasan a [V] con página. Se retira el aviso de 404 y la discrepancia "sampling", que no figura en ningún documento de NXP leído. La prueba de recepción incluye la firma de originalidad (Read_Sig). Se acotan con datos del chip las pruebas de lectores. Se aclara que el chip TagTamper solo se ofrece en oblea y que no se encontró una etiqueta antimanipulación con NTAG 424 DNA en los catálogos consultados.

* **2026-11-21 (tercer intento, con curl por Bash):** curl sí resuelve los hosts permitidos. Se leyeron ahora las páginas de ShopNFC (https://www.shopnfc.com y https://shopnfc.com) y rfid.it, y se subieron a **[V]** los datos que constan abajo (con la etiqueta "[V] 2026-11-21"). En ese momento nxp.com devolvió HTTP 404 en todas las rutas probadas y las filas de NXP siguieron en [R]; la situación se resolvió después con la descarga de los PDF (versión 0.4). Tampoco se pudo consultar acs.com.hk (no permitido), así que la compatibilidad de ACR122U y ACR1252U sigue [NV]. Cambios de contenido: (a) el disco antimetal NTAG 424 DNA de ShopNFC (Ø29 y Ø22) figura **sin stock** hoy; (b) tablas de volumen completas de ShopNFC y rfid.it; (c) nuevas filas: tarjeta PVC NTAG 424 DNA, Circus Pro, antimetal Ø22, uTrust 3700 F con precio, envío a España; (d) kit de gama alta recalculado con datos reales parciales.

* 2026-11-21 (segundo intento, tras el aviso de que se habían permitido nxp.com, shopnfc.com y rfid.it): `WebFetch` volvió a fallar con `getaddrinfo ENOTFOUND` para www.nxp.com, www.shopnfc.com y rfid.it, también tras reintentar unos 20 segundos más tarde (la resolución DNS sigue sin funcionar desde esta sesión). **No cambió ningún dato ni ninguna etiqueta de confianza; sigue sin haber [V].** Las tareas 1 a 5 de la revisión quedan pendientes hasta que el host resuelva desde la sesión (puede que la política de red se aplique solo a sesiones nuevas o que la propagación no haya terminado).

## 1. Chip y documentación oficial de NXP

| Dato | Detalle | Fuente | Confianza |
|---|---|---|---|
| Producto | NTAG 424 DNA (NT4H2421Gx), IC seguro NFC Forum Type 4 Tag e ISO/IEC 14443A capas 1 a 4; AES-128 con cinco claves del cliente (más cuatro claves de originalidad de NXP); SUN (Secure Unique NFC) con mensaje único por toque. Existen además versiones GS (NDEF y claves preprogramados por NXP) y GC (configurable por el cliente) | Hoja técnica NT4H2421Gx Rev. 3.0, p.1, p.2 (§2.3), p.4, p.8, p.14 y p.15; AN12196 p.3 y p.6 | [V] |
| Códigos de pedido | NT4H2421G0DUD (oblea FFC de 120 µm), NT4H2421G0DUF (oblea FFC de 75 µm) y NT4H2421G0DA8 (módulo MOA8), con sufijo /02. Variantes TagTamper NT4H2421TTDUD y NT4H2421TTDUF, solo en oblea y sin módulo MOA8 | Hoja técnica NT4H2421Gx p.4 Tabla 1; hoja NT4H2421Tx p.4 Tabla 1 | [V] |
| Hoja técnica | NT4H2421Gx, Rev. 3.0 del 31-01-2019, doc. 465430, 97 páginas ("Product data sheet"). Descargada y leída completa el 21-11-2026, con huella SHA-256 en `docs/descubrimiento/FUENTES_NXP.md` | https://www.nxp.com/docs/en/data-sheet/NT4H2421Gx.pdf | [V] |
| Nota de aplicación SDM | AN12196 "NTAG 424 DNA and NTAG 424 DNA TagTamper features and hints", Rev. 2.0 del 04-03-2025, doc. 507220, 59 páginas. Cubre personalización, configuración, cálculos en backend, mirroring SDM y generación de SUN. Es la fuente de los vectores de prueba (la hoja técnica no trae ninguno) | https://www.nxp.com/docs/en/application-note/AN12196.pdf (p.1, p.55) | [V] |
| Modo LRP | AN12321 "NTAG 424 DNA (TagTamper) features and hints, modo LRP", Rev. 1.0 del 15-01-2019, 15 páginas. Solo trata la autenticación y la mensajería en modo LRP y no contiene vectores de SDM. El modo LRP es irreversible (AN12196 p.40) | https://www.nxp.com/docs/en/application-note/AN12321.pdf | [V] |
| Explicación de terceros | Serie AndroidCrypto sobre SDM/SUN y demo en GitHub | https://github.com/AndroidCrypto/Ntag424SdmFeature | [R] |
| Distancia | Hasta 10 cm. Es un máximo que depende de la antena y del lector | Hoja técnica NT4H2421Gx p.1 y p.2 (§2.1) | [V] |


Nota de diseño relevante: SDM viene **deshabilitado de fábrica** **[V]** (hoja técnica NT4H2421Gx p.10, §8.2.3.1, y AN12196 p.31); se activa con el guion de provisión (cambio de claves, configuración del archivo NDEF y mirroring según AN12196). Ninguna ficha de vendedor consultada afirma que SDM venga preconfigurado, salvo una versión de rfid.it "con el enlace anti-falsificación tag.link DNA ya programado" **[R]**, que sería un servicio de tercero y no sirve para el backend propio de OpskrOn.

## 2. Etiquetas y placas NTAG 424 DNA

Todas las cifras son precio por unidad en euros. Salvo indicación, **no consta si incluyen IVA**; ShopNFC y rfid.it son tiendas europeas B2B/B2C y suelen mostrar precios sin IVA para empresas, pero no está comprobado **[NV]**.

| Gama | Formato | Producto y tienda | Precio unitario | Fuente | Conf. |
|---|---|---|---|---|---|
| Económica | Pegatina redonda Ø22 mm, wet inlay con chip NXP NTAG424 DNA, AES-128 y SUN; "works on metal: No"; resistencia "rain and spray"; 256 bytes para NDEF; -25 a +70 °C; origen Malasia; en stock; mínimo 10 uds | ShopNFC "NFC Stickers NTAG424 DNA ø22mm": 0,92 € (10 uds); escala 50: 0,88; 100: 0,79; 500: 0,72; 2000: 0,56; 8000: 0,49. La página no indica si el precio lleva IVA | 0,92 / 0,79 a 100 / 0,49 a 8000 | https://www.shopnfc.com/en/nfc-stickers/487-nfc-stickers-ntag424-dna-d22mm.html | [V] 2026-11-21 |
| Económica | Etiqueta PET flexible 25 mm (versión ShopNFC, no abierta hoy) | ShopNFC: 1,09 € base; tramos citados por la búsqueda poco fiables | 1,09 base | https://www.shopnfc.com/en/nfc-hard-tags/553-nfc-garment-tags-ntag424-dna-in-flexible-pet-25mm.html | [R] |
| Económica | Etiqueta PET flexible Ø25 mm, antena de cobre Ø23 mm, 440 µm, chip "NXP NTAG424 DNA with AES-128", pensada para textil (ref. I00PADNE9023, Identiv/Beontag); en stock; mínimo 10 uds; disponible preprogramada con enlace anticopia (servicio de tercero) | rfid.it (Italia): 1,09 € base; 50: 0,99; 100: 0,82; 500: 0,76; 1000: 0,69; 5000: 0,64. IVA no indicado en la página | 1,09 / 0,82 a 100 / 0,64 a 5000 | https://rfid.it/en/nfc-tag-identiv/5308-flexible-pet-25mm-nfc-tag-with-ntag424-dna-chip.html | [V] 2026-11-21 |
| Económica | Pegatina Circus Pro Ø22 (Avery Dennison, ref. 3007218), IC "NXP NTAG424", ISO 14443A, 416 bytes, PET/aluminio, adhesivo RA-5; "no funciona sobre metal" | rfid.it: 50: 0,88; 100: 0,79; 500: 0,72; 2000: 0,56; 8000: 0,49 (mismos precios que ShopNFC, misma casa matriz Sinfotech) | 0,79 a 100 | https://rfid.it/en/avery-dennison/1354-circus-pro-nxp-ntag424-dna-o-22-wet-3-layer-hf-nfc.html | [V] 2026-11-21 |
| Media | Disco antimetal Ø29 mm, blanco, IP54, "Support AES-128 encryption and SUN message", personalizable por serigrafía (tiradas menores de 500). **SIN STOCK hoy** ("Out of stock. Please check availability with our staff") | ShopNFC "On-metal Round NFC Tags NTAG424 DNA ø29mm": base 1,19 €; 50: 1,07; 100: 0,94; 500: 0,84; 1000: 0,77; mínimo 10 uds | 1,19 / 0,94 a 100 / 0,77 a 1000 | https://www.shopnfc.com/en/on-metal-nfc-tags/351-618-on-metal-round-nfc-tags-ntag424-dna-o29mm.html | [V] 2026-11-21 |
| Media | Disco antimetal Ø22 mm, blanco, IP54, misma descripción. **SIN STOCK hoy** | ShopNFC: 50: 1,22; 100: 1,08; 500: 0,95 (tramo de 1000 no extraído); base 1,35 € según listado relacionado | 1,35 / 1,08 a 100 | https://shopnfc.com/en/on-metal-nfc-tags/868-1723-on-metal-round-nfc-tags-ntag424-dna-o22mm.html | [V] 2026-11-21 |
| Media | Pegatina Ø29 mm (versión no metal) | ShopNFC, referencia 313-nfc-stickers-ntag424-dna-29mm; precio no extraído | [NV] | https://www.shopnfc.com/en/nfc-stickers/313-nfc-stickers-ntag424-dna-29mm.html | [R] sin precio |
| Media | Disco PET flexible Ø22 mm "Circus Flex Pro" | ShopNFC; precio no extraído | [NV] | https://www.shopnfc.com/en/nfc-tags-in-pvc/500-circus-flex-pro-ntag424-dna.html | [R] sin precio |
| Media | Etiqueta termoadhesiva 35 mm para tejidos (uniformes, no para pared) | ShopNFC: 1,29 € | 1,29 | https://shopnfc.com/en/wearable-nfc-tags/747-heat-sealable-nfc-tags-for-fabrics-ntag424-dna-35mm.html | [R] |
| Alta | Antimetal rígido 47x78 mm NTAG 424 DNA | Listado en USD en Lectronz (vendedor individual, fuera de la UE): 2,50 USD, sin escala por cantidad | 2,50 USD | https://lectronz.com/products/ntag424-dna-nfc-tags-secure-authentication | [R], fuera de UE |
| Alta | Tarjeta ISO PVC 85,6x54x0,76 mm con NXP NTAG 424 DNA, IP68, personalizable; en stock | rfid.it: base 1,59 €; 200: 0,95; 800: 0,65; 2000: 0,53; 6000: 0,49. Es tarjeta (no placa de pared ni antimanipulación) | 1,59 / 0,95 a 200 | https://rfid.it/en/rfid-iso-cards-hf/1703-iso-cards-ntag-424-dna.html | [V] 2026-11-21 |
| Alta | Antimanipulación NTAG 424 DNA TagTamper (NT4H2421TT) | NXP la cataloga solo en oblea FFC (NT4H2421TTDUD y TTDUF, sin módulo), de modo que exige un inlay con lazo en dos pads hecho a medida. **No hay revendedor europeo con precio**: ni ShopNFC ni rfid.it la listan en las páginas leídas hoy | [NV] | https://www.nxp.com/docs/en/data-sheet/NT4H2421Tx.pdf (p.4, p.44 a 46) | [V] existencia y formato en oblea; precio [NV] |
| Alta | Pegatina destructible "Tamper Proof NFC Stickers NTAG213 18x37 mm" | Las destructibles encontradas usan **NTAG213**, no NTAG 424 DNA: rfid.it 0,79 €; ShopNFC 0,67 / 0,79 (listados relacionados leídos hoy) | 0,67 a 0,79 (NTAG213, no sirve para SDM) | https://www.shopnfc.com/en/nfc-stickers/305-tamper-proof-nfc-stickers-ntag213-25mm.html | [R] |
| Alta | Etiqueta industrial IP68 HID | ShopNFC "Industrial IP68 HID Poly Tag ICODE SLIX2 / NTAG216 34 mm": chip distinto, no es NTAG 424 DNA | n/a | https://www.shopnfc.com/en/industrial-nfc-tags/420-822-industrial-ip68-hid-poly-tag-icode-slix2-ntag216-34mm.html | [R] |

Hallazgos relevantes para el diseño:

* **Antimanipulación con NTAG 424 DNA:** no se encontró una etiqueta **antimanipulación (destructible) con NTAG 424 DNA** en ShopNFC ni en rfid.it **[V]**; las destructibles listadas usan NTAG213. NXP solo documenta antimanipulación eléctrica (el chip TagTamper detecta la rotura de un lazo y solo se ofrece en oblea, hoja NT4H2421Tx p.4, p.44 y 45). Una destructible mecánica con el chip normal no figura en NXP, y ninguna de las dos es una pegatina estándar. Para el nivel alto habría que pedir presupuesto a medida (inlay destructible o TagTamper) a ShopNFC, rfid.it o a un fabricante de inlays, o resolver la antimanipulación con la carcasa y el adhesivo (sección 3). **[NV]** Un fabricante sí la declara: Identiv lista inlays NTAG 424 DNA TT en seco, húmedo o etiqueta (ficha de abril de 2026), y Tageos ofrece sellos antimanipulación con un chip que no se contrastó con SUN. No se confirmó distribución europea ni stock **[R]**. Lo que corresponde es pedir presupuesto a Identiv y a Tageos.
* **Tarjetas y discos PVC/epoxi NTAG 424 DNA:** no se obtuvieron precios; rfid.it y ShopNFC tienen catálogo de tarjetas NFC, pero no se extrajo el precio de la variante 424 DNA **[NV]**.
* **Envío y plazos (ShopNFC, https://shopnfc.com/en/content/1-shipping, [V] 2026-11-21):** España está en la Zona 1 de Europa: envío gratuito (más lento) en aprox. 6-10 días laborables, o exprés en 2-3 días laborables desde 8,90 €; los precios de envío de esa página son "taxes excluded"; los pedidos se envían normalmente al día siguiente del pago; los productos personalizados tienen plazo propio en su ficha. Mínimo de pedido por producto: 10 uds en todas las fichas leídas hoy. rfid.it tiene la misma matriz (Sinfotech S.r.l., IVA IT03424760134); no se pudo leer su política de envío (la URL /en/delivery devolvió 404). **El IVA de los precios de producto no figura en las fichas** [NV].
* **Chip genuino:** las fichas de ShopNFC y rfid.it declaran "NXP NTAG424 DNA" y la de Circus Pro "IC: NXP NTAG424" (inlay Avery Dennison), y la ShopNFC lista origen Malasia [V]; eso es una declaración del vendedor, no una prueba de autenticidad del chip. GetVersion y el UID no prueban autenticidad. Recomendación: comprobar al recibir el lote la firma de originalidad ECDSA (curva secp224r1) con el comando Read_Sig, libre si no hay Random ID, además de GetVersion (hoja técnica p.58, p.59 y p.83; AN12196 p.25, p.26, p.47 y p.48, con vector de prueba en las dos últimas). Protege de copias masivas de circuitos que no son de NXP, no de la emulación de un chip concreto **[V]**.
* Nota sobre incoherencias: las tablas de volumen de ShopNFC que devolvió la búsqueda para la etiqueta PET de 25 mm no son monótonas (1,12 por 50 frente a 1,09 base), seguramente por un error de resumen de la búsqueda. Verificar en la página.

## 3. Soportes, adhesivos y cubiertas

Es el apartado más débil: la búsqueda no halló cajas de pared transparentes ni cubiertas antivandálicas específicas para placas NFC con precio en euros.

| Elemento | Dato encontrado | Precio | Fuente | Conf. |
|---|---|---|---|---|
| Cinta 3M VHB 4910F 12 mm x 33 m x 1 mm (transparente) | Un distribuidor belga la lista a 120 € sin IVA por rollo; otro (Solbi-mural, España) la lista sin precio extraído | 120 € sin IVA (BE) | https://www.bruneau.be/en/product/vhb-high-performance-adhesive-tape-4910f-12-mm-x-33-m/8239507 ; https://solbi-mural.com/en/double-sided-adhesive-tapes/99-3m-vhb-acrylic-foam-tape-4910f-33m-x-12mm-x-1mm-roll-4001895594083.html | [R] |
| Cinta 3M VHB 4910F 25 mm x 33 m (RS España) | Aprox. 146 a 149 € según cantidad, "precio indicativo" | ~146-149 | https://es.rs-online.com/web/p/cintas-de-espuma/1747315 | [R] |
| Cinta 3M VHB 4910F 19 mm x 33 m (RS España) | 119,43 € por unidad; RS indica que esa referencia deja de estar disponible | 119,43 | https://es.rs-online.com/web/p/cintas-de-espuma/2209906 | [R] |
| Alternativa más económica de VHB, 4936P gris 12 mm x 33 m (Hoffmann España) | Existe la referencia; precio no extraído | [NV] | https://www.hoffmann-group.com/ES/es/hoe/p/7000072384- | [R] sin precio |
| Soporte de pared 25 mm con tornillos de repuesto | Soporte impreso en 3D en eBay.de; sin precio en el fragmento | [NV] | https://www.ebay.de/itm/325723218279 | [R] sin precio |
| Tornillería | Un vendedor recomienda tornillos avellanados de 4,8 mm para pared o madera | [NV] | (fuente: guía de instalación de TimeTec, https://timeteccloud.com/download/brochure/NFC_installation.pdf) | [R] |
| Antena y soporte para metal | FEIG "ID NFC MetalTag Antenna" existe como alternativa industrial de gama alta; sin precio | [NV] | https://www.feig.de/en/rfid-and-barcode-systems/id-nfc-metaltag-antenna/ | [R] |
| Placas de pared, marcos, carcasas transparentes, cubiertas antivandálicas, separadores antimetal | No localizados con precio en euros | [NV] | n/d | [NV] |

Observación de coste: un rollo de VHB cuesta del orden de 100 a 150 € (≈3,6 a 4,5 €/m), pero con tiras de 2 a 3 cm por placa el coste por centro es de céntimos. Aun así, el rollo exige una compra inicial grande; para empezar convendría comprar pegatinas VHB precortadas o un rollo pequeño **[NV]**.

Recomendación técnica general (conocimiento propio, no verificado en esta sesión): sobre superficies metálicas, usar etiqueta antimetal con ferrita, no una normal con separador casero; y no pegar etiquetas normales directamente a metal, porque el campo se anula **[NV]**.

## 4. Lectores USB PC/SC para provisionar

| Modelo | Precio encontrado | Tienda/fuente | Conf. | Comentario |
|---|---|---|---|---|
| ACS ACR122U (PN532, 13,56 MHz) | 54,52 € con IVA (Alemania) | BerryBase, https://www.berrybase.de/es/acs-acr122u-usb-nfc-card-reader | [R] | Único precio que declara IVA |
| ACS ACR122U | 74,00 € + 1,49 € envío (PT) / + 2,99 € (IE), PVP tachado 149 €; IVA no indicado | Fruugo, https://www.fruugo.pt/acr122u-a9-usb-nfc-card-reader-writer-contactless-rfid-wireless-card-reader/p-439507060-921559905 | [R] | Marketplace, discrepancia de precio con BerryBase (54,52 frente a 74) |
| ACS ACR122U | Ficha en España sin precio visible | The RFID Store (outlet, sin garantía) https://www.therfidstore.eu/en/outlet/1942-usb-nfc-reader-acr122u-acr122u.html | [R] sin precio | |
| ACS ACR1252U-M1 (NFC Reader III) | 40,99 € (Letonia), con validez hasta 2026-07-18, ya caducada | aio.lv, https://aio.lv/en/product--actis-acr1252u-m1--7085642.md | [R] | Precio posiblemente desactualizado |
| ACS ACR1252U-M1 | 68,00 USD | Tienda ACS https://store.acs.com.hk/products/342/acr1252u-usb-nfc-reader-iii-nfc-forum-certified-reader/na/ | [R] | |
| ACS ACR1252U-M1 | Disponible con precio en EUR con IVA en Galaxus (DE/AT/NL/FR/IT/CH), importe no extraído | https://www.galaxus.de/en/s1/product/acs-acr1252u-m1-nfc-reader-iii-usb-card-readers-22768279 | [R] sin precio | |
| ACR1252U de Carlo Gavazzi | 206,92 € sin IVA (RS Irlanda); 149,51 € (Mouser) | https://ie.rs-online.com/web/p/monitoring-relays/1651485 | [R] | Producto distinto de ACS, no confundir; un foro de DigiKey duda de si es un ACS rebautizado |
| Identiv uTrust 3700 F | rfid.it: 39,96 € (10 uds) y 34,96 € (25 uds); en stock; PC/SC 2.01.14, Windows, macOS, Linux, Android; compatibilidad declarada: ISO 14443-3 A/B, NFC Forum tipos 1-4, NTAG, DESFire EV1/EV2/EV3, etc. (**la página no nombra expresamente NTAG 424 DNA**); drivers en la web de Hirsch Secure; la ficha dice "compatible con TagXplorer de NXP". Precio unitario base no visible (solo el escalado desde 10 uds) | https://rfid.it/en/identiv/424-utrust-3700-f-nfc-reader-writer.html | [V] 2026-11-21 (precio y especificaciones); compatibilidad exacta con 424 DNA [NV] | |
| HID Omnikey 5022/5422 | No se consultó | n/d | [NV] | |
| ACR123U (orientado a pagos) | 182,85 € en rfid.it | https://rfid.it/es/acs/438-acr123u-nfc-reader-for-contactless-payments.html | [R] | No es la gama necesaria |

Compatibilidad con NTAG 424 DNA: **no pude verificarla.** Las búsquedas no devolvieron ninguna fuente sobre los límites del ACR122U o del ACR1252U con la autenticación AES y los APDU ISO 14443-4. Lo que sí consta: NXP indica que el chip cumple ISO/IEC 14443 capas 1 a 4 **[V]** (hoja técnica p.1 y p.8); ACS documenta comandos compatibles con ACR122U en sus lectores nuevos (manual ACM1252U) **[R]**; ShopNFC recomienda el Identiv uTrust 3700 F con TagXplorer, lo que sugiere que es un lector probado **[R]**. Hay un hilo de la comunidad NXP donde se pregunta si el ACR122V-A9 puede escribir NTAG 424 DNA, sin respuesta visible (https://community.nxp.com/t5/Other-NXP-Products/TagXplorer-compatibility/m-p/1546380) **[R]**. Mi conocimiento previo (no verificado aquí **[NV]**) es que el ACR122U (basado en PN532) puede pasar APDU mediante el comando de transmisión directa, pero con limitaciones de longitud de trama y de modo extendido que pueden afectar a los comandos con CMAC; y que el ACR1252U es más fiable con ISO 14443-4. Datos del chip que acotan la prueba **[V]**: tramas de hasta 128 bytes, comandos con Lc de un byte (APDU cortos) y encadenamiento admitido (hoja técnica NT4H2421Gx p.2, p.8 Tabla 4, p.17 y p.44 Tabla 22). Que cada lector admita esas secuencias no figura en NXP y hay que probarlo con hardware **[NV]**.

**Recomendación:** comprar una unidad de cada candidato (ACR1252U-M1 y uTrust 3700 F) y probar el guion de provisión completo (autenticación, cambio de claves, configuración SDM) antes de pedir lotes.

## 5. Móviles Android con NFC

Precios en euros con IVA, tomados de resúmenes de búsqueda en tiendas o comparadores españoles; las ofertas cambian con frecuencia y las de Black Friday (noviembre) pueden estar vigentes.

| Gama | Modelo | Precio | Fuente | Conf. | Nota |
|---|---|---|---|---|---|
| Económica | Samsung Galaxy A16 5G (4 GB/128 GB) | 113 a 119 € (desde) | https://www.kimovil.com/es/donde-comprar-samsung-galaxy-a16-5g-6gb-128gb ; https://www.kimovil.com/es/frequency-checker/ES/samsung-galaxy-a16-5g | [R] | **Verificar que sea la variante 5G y que incluya NFC**; Geeknetic indica que en España se vendieron variantes 4G y 5G (https://www.geeknetic.es/comparador-precios/smartphones/samsung-galaxy-a16/) y no pude confirmar el NFC en las fichas |
| Media | Samsung Galaxy A36 5G (6 GB/128 GB) | 379 € de lanzamiento (marzo 2025); ya con rebajas, actual **[NV]** | https://global.techradar.com/es-es/phones/samsung-galaxy-phones/samsung-galaxy-a36-analisis-el-movil-que-te-recomiendo-si-quieres-un-samsung-barato-pero-que-este-a-la-altura | [R] | NFC no confirmado en fuente |
| Rugerizada económica | Oukitel WP53 Pro | 169 € (PcComponentes, vendedor Telephone Mall), NFC y 11.000 mAh | https://www.pccomponentes.com/smartphone-moviles/4g/dual-sim/octa-core/ulefone | [R] | URL de listado; localizar la ficha concreta |
| Rugerizada económica | Ulefone Armor X12 Pro | 158,99 € (IP68/IP69K, MIL-STD-810H); NFC no confirmado | https://www.pccomponentes.com/ulefone-armor-x12-pro-4g-4gb-64gb-545-verde-negro | [R] | Pantalla pequeña (5,45") |
| Rugerizada media | Ulefone Armor 27T 12/256 GB | 228,99 € (Powerplanet) | https://www.powerplanetonline.com/es/moviles-ulefone-armor?page=2 | [R] | NFC no confirmado en el fragmento |
| Rugerizada alta | Ulefone Armor 30 4G 12/512 GB | 394,37 € (PcComponentes), NFC incluido | https://www.pccomponentes.com/ulefone-armor-30-4g-12gb-512gb-695-negro | [R] | |
| Rugerizada de empresa | Samsung Galaxy XCover7 128 GB (IP68, batería extraíble 4.050 mAh) | **Precio no visible** en la página de Samsung España | https://www.samsung.com/es/smartphones/others/galaxy-xcover7-black-128gb-sm-g556bzkdeeb | [R] sin precio | Opción preferible para flotas por soporte y ciclo de actualizaciones; pedir cotización |
| Referencia | Xataka, "Mejores móviles rugerizados 2026" (Armor 29 Ultra desde 229,99 €) | n/a | https://www.xataka.com/seleccion/mejores-moviles-rugerizados | [R] | |

Nota sobre iPhone (Apple, fuente primaria en el resultado de búsqueda, no abierta): las iPhone XS y posteriores admiten lectura de etiquetas en segundo plano; un NDEF con URL se trata como un enlace universal y, **si no hay una app registrada, lo gestiona Safari y solo procesa el primer registro URL**; no admite esquemas de URL propios. Esto respalda lo escrito en la sección 2.7: el toque abre Safari y no la PWA instalada. Fuentes: https://developer.apple.com/documentation/corenfc/adding-support-for-background-tag-reading.md y https://developer.apple.com/videos/play/tech-talks/702 **[R]**. La parte "Web NFC solo en Chrome para Android" **no se verificó en esta sesión** (la búsqueda no cubrió MDN ni caniuse) y pasa de [V] a **[R]**, porque caniuse y MDN dan versiones distintas de Chrome. Se mantiene en [R] hasta releer ambas.

## 6. Kits de instalación por centro: coste estimado

Supuesto: 2 etiquetas por centro (entrada y salida) más 1 de repuesto (3 unidades), precio unitario del tramo de 100 uds, tiras de adhesivo y cubierta según gama. Los costes de soportes y cubiertas son **[NV]** porque no se obtuvieron precios; se dejan como "pendiente" y no se estiman al alza ni a la baja. Todos los importes sin IVA salvo que se indique lo contrario, y sin envío.

| Concepto | Económica | Media | Alta |
|---|---|---|---|
| Etiqueta | Pegatina Ø22, 0,79 € a 100 uds [V 2026-11-21] (ShopNFC o rfid.it Circus Pro) | Disco antimetal Ø29, 0,94 € a 100 uds [V], **pero sin stock hoy**; alternativa antimetal Ø22, 1,08 € [V], también sin stock | Antimetal Ø22 a 1,08 € [V, sin stock] o tarjeta PVC 0,95 € a 200 uds [V]; **no se encontró antimanipulación NTAG 424 DNA a la venta** (solo NTAG213 a 0,67-0,79 €, que no admite SDM) |
| Unidades por centro | 3 | 3 | 3 |
| Coste de etiquetas | **2,37 €** [V] | **2,82 €** [V, si hay stock] | **3,24 €** (3 x 1,08 antimetal Ø22) [V, si hay stock]; sin componente antimanipulación |
| Adhesivo (VHB u otro) | céntimos [NV] | céntimos [NV] | céntimos [NV] |
| Soporte o cubierta | ninguno (pegatina bajo cinta transparente) [NV] | soporte plástico o impreso en 3D [NV] | cubierta transparente con tornillería antivandálica: no encontrada con precio [NV] |
| **Total de material por centro** | **≈ 2,4 € + pendiente** | **≈ 2,8 € + pendiente** | **≈ 3,2 € de etiquetas + cubierta antimanipulación pendiente de presupuesto** |

La gama alta sigue **sin presupuesto completo** con precios reales: las páginas de ShopNFC y rfid.it leídas hoy no ofrecen NTAG 424 DNA antimanipulación (ni TagTamper) ni carcasas o cubiertas de pared. Habría que pedir presupuesto personalizado (ShopNFC tiene página de petición a medida: https://shopnfc.com/en/content/16-custom-nfc-request, no leída). Gastos de envío a España no incluidos: gratuito (6-10 días laborables) o exprés desde 8,90 € [V, ShopNFC].

Conclusión parcial: con los datos de las fichas, el coste de las etiquetas por sí solo está muy por debajo de la estimación de 5 a 10 euros por centro de la sección 2.7. El margen restante cubriría adhesivo y soporte económicos, pero **no hay base para afirmar el coste real de la gama alta**.

Costes no recurrentes del proyecto, no por centro:

* Lector de provisión: una a dos unidades; uTrust 3700 F a 39,96 € (10 uds) o 34,96 € (25 uds) en rfid.it [V 2026-11-21]; ACR122U y ACR1252U aprox. 41 a 74 € [R] (sección 4).
* Móvil por trabajador, solo si la empresa lo entrega: de 113 a 119 € (económica), 379 € de lanzamiento (media) o 160 a 395 € (rugerizada), según sección 5 [R]. No forma parte del kit por centro; es un coste por trabajador o por equipo.
* IVA: añadir un 21 % general en España si los precios no lo incluyen.

## 7. Dudas y lo que falta verificar

1. **NXP:** resuelto. Los cinco documentos de NXP (hoja técnica NT4H2421Gx, AN12196, hoja NT4H2421Tx, AN10922 y AN12321) se descargaron de nxp.com con HTTP 200 el 21-11-2026 y están registrados con su revisión, páginas y huella SHA-256 en `docs/descubrimiento/FUENTES_NXP.md`. Siguen sin acceso: berrybase.de, rs-online.com, pccomponentes.com, samsung.com, acs.com.hk, developer.apple.com (no permitidos).
2. **Hoja técnica y AN12196:** hecho. Las revisiones vigentes leídas son Rev. 3.0 (31-01-2019) y Rev. 2.0 (04-03-2025). El estado comercial "sampling" no figura en ninguno de los documentos de NXP leídos y se retira la discrepancia.
3. **SDM de fábrica:** confirmar con cada vendedor si las etiquetas llegan con SDM deshabilitado y con las claves por defecto (todo ceros), y si el vendedor puede entregarlas con una clave maestra propia de OpskrOn (servicio de personalización por lote).
4. **Compatibilidad del lector:** la ficha de rfid.it del uTrust 3700 F no nombra NTAG 424 DNA (solo NTAG y DESFire) y no se pudo leer la documentación de ACS; probar con hardware el flujo completo (AES, cambio de claves, configuración SDM) en ACR122U, ACR1252U-M1 y Identiv uTrust 3700 F; ninguna fuente lo confirma. Acotar la prueba con los datos del chip: tramas de hasta 128 bytes, APDU cortos y encadenamiento (hoja técnica p.2, p.8, p.17 y p.44). Documentar el resultado en el guion de provisión.
5. **Etiqueta antimanipulación con NTAG 424 DNA:** pedir presupuesto a Identiv (inlays NTAG 424 DNA TT, ficha de abril de 2026 **[R]**) y a Tageos (sellos antimanipulación, chip sin contrastar con SUN **[R]**), con plazo, mínimo y posibilidad de personalizar con claves de OpskrOn, además de la variante TagTamper de NXP (NT4H2421TT, que solo se vende en oblea y exige un inlay con lazo hecho a medida) o de un inlay destructible; si no hay, definir el control de manipulación en la carcasa y el adhesivo.
6. **Formatos sin precio:** discos PVC/epoxi, tarjetas, placas antimetal con ferrita de tamaño mayor, y plazos y mínimos de cada formato.
7. **Soportes:** buscar con precio carcasas transparentes, marcos, separadores antimetal y cubiertas antivandálicas (por ejemplo en ShopNFC, rfid.it, Hoffmann, RS, Bricomart o proveedores de rotulación); el hallazgo actual es solo cinta VHB y un soporte impreso en 3D.
8. **VHB:** el rollo de 12 mm cuesta unos 120 € sin IVA en Bélgica [R]; buscar formato precortado o alternativa más barata para volúmenes bajos.
9. **Móviles:** confirmar NFC en cada ficha oficial (A16 5G, A36, Armor 27T, X12 Pro), diferenciar 4G y 5G del A16, obtener el precio actual del XCover7 y de otras rugerizadas de empresa, y consultar el soporte de actualizaciones y de MDM/modo kiosco.
10. **Web NFC:** releer MDN y caniuse para confirmar que solo Chrome para Android lo soporta y desde qué versión (la sección 2.7 del modelo lo marcaba [V], pero esta sesión no lo confirmó y las dos fuentes difieren). Hasta entonces figura como [R].
11. **IVA y envíos:** comprobar si cada tienda muestra precios con o sin IVA y el coste de envío a España; en compras intracomunitarias B2B con NIF-IVA puede aplicarse inversión del sujeto pasivo.
12. **Autenticidad del chip:** la prueba de recepción debe incluir la verificación de la firma de originalidad ECDSA (Read_Sig, curva secp224r1, con clave pública y vector en AN12196 p.47 y 48), además de GetVersion y la lectura de UID, que por sí solos no prueban autenticidad (hoja técnica p.83).
