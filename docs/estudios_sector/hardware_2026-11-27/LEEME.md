# Estudio de hardware, repetición del 27-11-2026: estado

Cinco informes, uno por área, escritos el 27-11-2026 por agentes de lectura con modelo barato. **Todavía no son fichas de decisión** y no sirven para comprar nada (D-024).

Por qué no se completó. Los créditos de Firecrawl se reponen el **28-11-2026 a las 06:44 UTC**, no el 27 como decía el borrador anterior, de modo que ningún agente pudo usarlos. Además, la red de la sesión no resuelve los dominios de los fabricantes y de las normas (nxp.com, acs.com.hk, elatec-rfid.com, identiv.com, seritag.com, zebra.com, sunmi.com, samsung.com, docs.samsungknox.com, developer.mozilla.org, w3.org, rfc-editor.org, eur-lex.europa.eu, boe.es y otros). Los agentes trabajaron con extractos de buscador y revendedores, de modo que casi todo está marcado R o NV, y lo leído el 26-11 se rebajó a V26 o V*.

Lo que sí aportan. Cada informe fija qué falta por leer y en qué orden, y corrige errores del borrador del 26-11. Los hallazgos más útiles, todos pendientes de confirmar en fuente primaria:

* Ningún lector leído declara de forma explícita el modo SDM/SUN del NTAG 424 DNA. El ACR1552U es el candidato más sólido para provisión y se prueba con una placa real antes de elegir (área 1).
* En NTAG 424 DNA con SUN el servidor recibe una URL verificable, de modo que la lectura podría no exigir aplicación ni Web NFC. Es una inferencia hasta probarlo con placa y aparato reales (área 2).
* No se ha encontrado ninguna etiqueta 424 que reúna IP68, resistencia a impactos y temperatura extendida. MIFARE DESFire EV3 es la alternativa con autenticación criptográfica, y NXP ofrece cargar claves y dominio del cliente en fábrica (área 3).
* La cuota de 10 000 consultas diarias de Play Integrity aplica a proyectos no vinculados a Play Console, y una PWA no tiene atestación de dispositivo. Sin MDM no hay borrado local garantizado en terminales sin conexión, y eso queda como decisión del propietario (área 5).
* Quuppa es BLE y no UWB, y el artículo arXiv 2107.05868 trata balizas en general y no Eddystone-EID (corrección al borrador, área 4).

Para cerrar el estudio. Repetir las lecturas con Firecrawl a partir del 28-11-2026 06:44 UTC, o ampliar los dominios permitidos de la sesión, y solo entonces redactar las fichas de qué, cómo, con qué, para qué y por qué que el propietario aprueba. Hasta entonces no se compra ni se configura hardware.

Archivos: `1_lectores_y_acceso.md`, `2_terminales_y_pdas.md`, `3_placas_y_credenciales.md`, `4_senales_y_ancla.md`, `5_gestion_y_atestacion.md`.
