# Terminales y PDAs profesionales con NFC: informe PARCIAL

Fecha: 2026-11-26. Estado: investigación interrumpida. Los créditos de Firecrawl se agotaron (se reponen el 2026-11-27 a las 06:44 UTC) y WebFetch no resuelve hosts fuera de la lista permitida de la sesión (barcodes.bg, prod-edam.honeywell.com). zebra.com devolvió 406 y samsung.com/es y /uk devolvieron 404. Solo hay un modelo leído en ficha del fabricante. El resto se apoya en fragmentos de buscador, y se marca así.

Marcas: V = leído por mí en la fuente. R = fragmento de fuente secundaria o de buscador, sin abrir el documento completo. NV = no comprobado. «no declarado» = no figura en lo leído.

## Tabla

| Modelo | Fabricante | Tipo | NFC | Android y soporte | GMS | Kiosco / MDM | IP/IK | Precio | Fuente | Marca |
|---|---|---|---|---|---|---|---|---|---|---|
| V3 MIX (T5701) | Sunmi | Tableta 10,1" con impresora, escáner 1D/2D, uso móvil o de sobremesa | Tipo A y B, Mifare, FeliCa, ISO/IEC 14443 e ISO 15693 (cubre NTAG 424 DNA, que es 14443-A) | SUNMI OS 4.0 sobre Android 13; años de soporte no declarados | La web dice que GMS solo existe en dispositivos Android (no en doble sistema); hay variante GMS en tienda | Sunmi Remote Assistance (gestión remota); modo kiosco y Android Enterprise no declarados | IP/IK no declarados; temperatura de trabajo 0 a 45 °C; batería sustituible 7,2 V / 2600 mAh; 670 g | 532,40 EUR (antes 605 EUR), variante GMS, tienda NFC | https://www.sunmi.com/en/v3-mix/ ; https://shopnfc.com/en/sunmi-nfc-terminals/675-sunmi-v3-mix-smart-mobile-terminal-gms.html | Ficha técnica V; precio R |
| TC22 / TC27 | Zebra | Móvil rugerizado, pantalla 6", 5G | ISO 14443 A y B, FeliCa, ISO 15693, emulación de tarjeta | Android no leído; años de soporte NV | NV | NV | IP68 e IP65 | no declarado en lo leído | https://stc-istok.com.ua/ru/index.php?controller=attachment&id_attachment=1117 ; https://eshop.kodys.sk/user/related_files/tc22-tc27-2.pdf | R (fragmento de la hoja de especificaciones) |
| Galaxy XCover7 Enterprise Edition | Samsung | Móvil rugerizado, 6,6", 128 GB | NFC no leído; muy probable pero NV | Android 14 de fábrica (según Conrad); política de parches NV | Probable (Samsung estándar), NV | Knox Suite citado en prensa; resto NV | IP68, MIL-STD-810H, caída de 1,5 m | 217 EUR (gomibo.lu, Luxemburgo) | https://www.conrad.com/en/p/samsung-galaxy-xcover-7-enterprise-edition-eu-128-gb-black-eec-a-a-g-16-8-cm-6-6-inch-smartphone-3435934.html ; https://www.gomibo.lu/en/samsung-galaxy-xcover-7-enterprise-edition ; https://gagadget.com/en/samsung-galaxy-xcover-7/381842-samsung-unveiled-the-galaxy-xcover-7-a-smartphone-with-mil-std-810h-and-ip68-protection/ | R |
| Galaxy Tab Active5 | Samsung | Tableta rugerizada | NV | NV | NV | NV | IP68, MIL-STD-810H | no declarado | https://primetel.com.cy/samsung-galaxy-xcover7-galaxy-tab-active5-are-now-official-5494 | R |
| CT30 XP | Honeywell | Móvil rugerizado | NV | Cada versión de Android garantizada de 11 a al menos 13, con compromiso para 14 y 15 si Qualcomm las soporta | NV | NV | IP67 | no declarado | https://prod-edam.honeywell.com/content/dam/honeywell-edam/sps/ppr/en-au/public/products/mobile-computers/handheld-computers/ct30xp/documents/ct30-xp-mobile-computer-datasheet-en.pdf ; https://automation.honeywell.com/us/en/products/productivity-solutions/mobile-computers/handheld-computers/ct30-xp-handheld-computer | R |
| EDA52 | Honeywell | Móvil de bolsillo para servicio de campo | NV | NV | NV | NV | IP67 | no declarado | https://ipsiscan.com/wp-content/uploads/2025/10/IPSi-Honeywell-EDA52-Datasheet.pdf | R |
| Memor 11 | Datalogic | PDA táctil | NV | Android 13; variante EMEA con GMS, variante China sin GMS | Sí en EMEA+ROW (referencia 944900001), no en China | Datalogic Mobility Suite (despliegue y bloqueo); Android Enterprise NV | no leído | no declarado | https://www.datalogic.com/eng/retail-manufacturing-transportation-logistics-healthcare-gs1-digital-link-other-applications/mobile-computers/memor-11-pd-934.html | R (catálogo de fabricante visto en fragmento) |
| Skorpio X5 | Datalogic | PDA industrial de mano | NV | Android 10 con GMS, validado Android Enterprise Recommended; muy antiguo, soporte actual NV | Sí | Android Enterprise Recommended | no leído | no declarado | https://www.hant.pl/instrukcje/kolektory-danych/datalogic/instrukcja-obslugi-kolektora-datalogic-scorpio-x5.pdf | R |
| Memor 12-17, Memor 30-35 | Datalogic | PDAs Android | NV | NV | NV | NV | NV | no declarado | https://www.datalogic.com/eng/retail-transportation-logistics-healthcare-gs1-digital-link/mobile-computers/memor-12-17-pd-1102.html | NV (solo localizadas) |

## Huecos y dudas

Sin investigar por agotamiento de créditos y bloqueo de red: Zebra EC y ET, resto de la serie TC, Samsung XCover Pro y XCover6 Pro, Panasonic Toughbook, Sunmi L3, M3 y CPad, Urovo, Chainway, Newland, Unitech, Ulefone y Oukitel rugerizados, y terminales fijos de control de presencia o quiosco. Faltan también todos los precios de gama alta (Zebra, Honeywell, Datalogic cotizan por distribuidor).

Datos pendientes de lectura primaria en los modelos de la tabla: años de soporte y parches (excepto lo dicho de Honeywell), GMS, modo kiosco o MDM, IK, temperatura, batería sustituible, escáner y certificación CE/RED.

Puntos de arquitectura a verificar en pruebas físicas con NTAG 424 DNA: que el lector del terminal lea NDEF con SDM/SUN. El texto «ISO 14443 tipo A» es necesario pero no prueba la lectura de NDEF dinámico. Web NFC exige Chrome en Android con GMS, de modo que los equipos sin GMS (Memor 11 China, Sunmi sin GMS) obligarían a app nativa o PWA con contenedor, lo que enlaza con la decisión abierta de PWA frente a contenedor nativo.

Sitios no leídos: zebra.com (406), samsung.com/es y /uk (404), barcodes.bg y prod-edam.honeywell.com (red de la sesión).

Para completar: reponer créditos de Firecrawl (reinicio 2026-11-27 06:44 UTC) o permitir esos hosts, y repetir.
