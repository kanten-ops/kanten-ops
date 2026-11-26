# Lectores NFC/RFID y control de acceso (informe PARCIAL)

Fecha: 2026-11-26. Estado: parcial. Firecrawl agotó sus créditos a mitad de la investigación y varios hosts (files.identiv.com, ermes-online.it, feig.de, mifare.net, axis.com) no resuelven desde esta sesión. Solo hay lectura primaria completa de ACS y Elatec. No se obtuvo ningún precio de listado. Todo lo no leído figura como «no declarado» o NV.

Marcas: V = leído por mí en la fuente. R = fuente secundaria (resultado de búsqueda, snippet). NV = no comprobado.

## Tabla

| Producto | Fabricante | Uso | NTAG 424 DNA / SDM / ISO 14443-4 | Interfaz | IP/IK | Precio | Fuente | Marca |
|---|---|---|---|---|---|---|---|---|
| ACR122U | ACS | Sobremesa | NTAG 424 DNA: no declarado. ISO 14443-4 (T=CL): sí. Conclusión: APDU posible, SDM sin declarar. | USB CCID, PC/SC, SAM opcional | no declarado | no obtenido | https://www.acs.com.hk/en/products/3/acr122u-usb-nfc-reader/ | V |
| ACR1255U-J1 (la URL /403/ de "acr1252u" devuelve este modelo) | ACS | Portátil BLE + USB | NTAG 424 DNA: no declarado. ISO 14443-4: sí. Cifrado AES-128 del enlace BLE. | BLE 4.0, USB CCID, PC/SC, batería | no declarado | no obtenido | https://www.acs.com.hk/en/products/403/acr1252u-usb-nfc-reader-iii-nfc-forum-certified-reader/ | V |
| ACR1552U (sustituto recomendado del ACR122U) | ACS | Sobremesa, provisión | NTAG 424 DNA: no declarado en la ficha. ISO 14443-4: sí. APDU extendido hasta 64 kB. SAM para diversificación de claves y autenticación mutua. | USB CCID, PC/SC, USB-A o USB-C, teclado emulado | no declarado | no obtenido | https://www.acs.com.hk/en/products/575/acr1552u-usb-nfc-reader-iv/ | V |
| ACR1555U | ACS | Portátil BLE | no comprobado | BLE | no comprobado | no obtenido | URL probada https://www.acs.com.hk/en/products/628/... devuelve 404; el enlace de la ficha del ACR1255U-J1 apunta a /products/622/ (sin leer) | NV |
| TWN4 MultiTech (T4DT-FB2BEL etc.) | Elatec | Sobremesa multifrecuencia LF/HF | NTAG 424 DNA: no nombrado en la ficha; remite a la «matriz de transpondedores» de Elatec (sin leer). ISO 14443A/B T=CL, transmisión transparente de datos con el medio RFID. | USB (teclado, COM virtual, CCID/PC/SC 2.01), RS-232, 2 ranuras SAM, SDK con apps en el lector | no declarado (rango -25 a +70 °C) | no obtenido | https://www.elatec-rfid.com/fileadmin/Documents/Data-Sheet/elatec-twn4-multitech-data-sheet-en.pdf | V |
| uTrust 3700 F | Identiv | Sobremesa | Un distribuidor (rfidlabel.com) lo anuncia con «NTAG 424 DNA» y «NTAG 424 DNA TT». No pude leer la ficha del fabricante. | USB CCID/PC/SC | no declarado | no obtenido | https://files.identiv.com/products/smart-card-readers/contactless/3700/uTrust_3700_F_Contactless_Smart_Card_Reader.pdf (no resuelve); distribuidor https://www.rfidlabel.com/product/identiv-utrust-3700-f-contactless-smart-card-reader/ | R |
| ID CPR74 (módulo OEM) | FEIG | Módulo integrable | Nota de prensa 2019: firmware V.01.05.00 añade NTAG 424 DNA y DESFire EV2, con el secure messaging dentro del firmware. La ficha del CPR74 no nombra NTAG 424 DNA. | no leída | no leído | no obtenido | https://www.mifare.net/feig-electronic-releases-new-firmware-to-support-nxp-mifare-desfire-ev2-and-ntag-424-dna/ ; https://feig.de/wp-content/uploads/Data_sheet_Identification_Modules_ID_CPR74.pdf (ninguno leído) | R |
| ID CPR30pro, ID CPR70, ID CPR40 | FEIG | Sobremesa / módulo | ISO 14443-4 completo (CPR30pro, nota al pie, según resumen de búsqueda). NTAG 424 DNA no vinculado. | no leída | no leído | no obtenido | https://feig.de/wp-content/uploads/Data_Sheet_Identification_Desktop_Reader_ID_CPR30pro.pdf | R |
| OMNIKEY 5427 CK / 5022 | HID | Sobremesa | Snippets: iCLASS Seos, MIFARE Classic, DESFire EV1/EV2. NTAG 424 DNA no mencionado. | no leída | no leído | no obtenido | https://ermes-online.it/en/readerswriters/omnikey-5427ck-en (no resuelve; solo snippet) | R |
| Sony PaSoRi RC-S300 | Sony | Sobremesa | Snippets de tiendas: ISO 14443 A/B, ISO 18092, FeliCa. NTAG 424 DNA no comprobado. | USB | no leído | no obtenido | https://www.smartcardfocus.com/shop/ilp/id~982/felica-rc-s300-desktop-usb-reader/p/index.shtml (solo snippet) | R |
| AXIS A4130-E | Axis | Pared/exterior | NTAG 424 DNA: no mencionado. DESFire EV1/EV2, según la página regional también EV3 (las páginas regionales discrepan). | OSDP | IP65, IK07 (snippet) | no obtenido | https://www.axis.com/products/axis-a4130-e (no resuelve; solo snippet) | R |

## Credenciales de gama alta (solo contexto)

- NTAG 424 DNA: cumple todas las capas de ISO/IEC 14443-4 y NFC Forum T4T según NXP. Fuente: https://www.nxp.com/docs/en/data-sheet/NT4H2421Gx.pdf (solo snippet) y https://www.nxp.com/products/rfid-nfc/nfc-hf/NTAG424DNA. Marca R.
- NTAG 424 DNA TT (detección de apertura): hoja de producto de NXP citada en un snippet; etiqueta TagTamper de terceros en https://www.rfidlabel.com/wp-content/uploads/2025/02/NXP-NTAG424-DNA-TagTamper-NFC-Label-datasheet-AZL-N424DT-CP3M-4924.pdf (solo snippet). Marca R.
- DESFire EV3 y HID Seos: no investigados.

## Huecos y dudas

1. Ningún precio obtenido. Hay que pedirlos a distribuidores UE (p. ej. smartcardfocus, Elatec, ACS Europa).
2. Ningún fabricante leído declara de forma explícita NTAG 424 DNA o SDM en su ficha. Los lectores de ACS y Elatec declaran ISO 14443-4 (T=CL) con APDU; eso permite autenticación AES y SDM en la práctica, pero es una inferencia mía y no una declaración. La única mención explícita fuera de NXP es de FEIG (CPR74, nota de prensa vía snippet) y de un distribuidor para el Identiv 3700 F.
3. Para SDM/SUN no hace falta lector con claves: el CMAC se verifica en servidor. El lector solo necesita leer el NDEF dinámico y, para provisión, transmitir APDU ISO 14443-4. Pendiente de validar con un lector real.
4. No cubiertos por falta de acceso: HID Signo/iCLASS SE, Nedap, Salto, Dormakaba, Assa Abloy, Suprema, Paxton, Elatec TWN4 Slim/Palm, Feig ID CPR44/ISC.MR; IP/IK, PoE, certificaciones CE/RED y disponibilidad UE de la mayoría de modelos.
5. Elatec: falta leer la matriz https://www.elatec-rfid.com/int/transponder-technology para confirmar NTAG 424 DNA.
6. ACR122U está fuera de producción y hay falsificaciones (V, página ACS); no recomendarlo. ACS propone el ACR1552U.
7. Pendiente tras reabrir red: permitir files.identiv.com, feig.de, www.mifare.net, www.axis.com, ermes-online.it y restablecer créditos de Firecrawl (se reponen a las 06:44 UTC del 2026-11-27), y repetir.
