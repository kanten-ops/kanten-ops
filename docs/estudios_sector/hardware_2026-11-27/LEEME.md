# Estudio de hardware sin tope de precio: estado al 28-11-2026

Cinco informes, uno por área. **Todavía no son fichas de decisión** y no sirven para comprar nada (D-024). Sustituyen a los borradores del 26-11-2026 (`../hardware_2026-11-26/`) en todo lo que los contradicen.

## Qué se hizo y qué no

El 27-11 los agentes trabajaron sin Firecrawl (sin créditos) y con casi todo en fuente secundaria. El 28-11 se repitió la lectura con Firecrawl y varios dominios que estaban bloqueados (nxp.com, acs.com.hk, identiv.com, rfc-editor.org, eur-lex.europa.eu, boe.es y otros) ya resolvieron. Cada agente subió a V, con su URL y la fecha, solo lo que leyó en la fuente primaria: 14 marcas en el área 1, 10 en la 2, 19 en la 3, 16 en la 4 y 14 en la 5. **Los créditos de Firecrawl se agotaron a mitad de la repetición**, y varias lecturas quedaron sin hacer. Según el aviso de la herramienta, el cupo se repone el **29-11-2026 a las 06:44 UTC** (el 27-11 se dijo, por error, el 28).

Una limitación común: las fichas y hojas de datos se leyeron con consulta dirigida sobre el documento y no como texto completo, de modo que una ausencia es un hallazgo de la extracción y no una prueba. Antes de decidir una compra hay que abrir el documento completo.

## Lo verificado que más importa

* **Área 1, lectores.** El único lector leído en fuente primaria que declara el modo SDM/SUN del NTAG 424 DNA es el software NT4H de D-Logic (µFR Nano, Nano Online, Classic, Classic CS, Advance y XL). El ACR1552U confirma ISO 14443 partes 1 a 4, ranura SAM ISO 7816 clase A y soporte de iOS y iPadOS 16 o superior. El uTrust 3700 F no nombra NTAG ni DESFire. AN10922 trata la diversificación de claves con SAM AV3 y no la autenticación AES del NTAG 424. El APDU extendido de 64 kB del ACR1552U no aparece en su ficha. Ambos, D-Logic y ACR1552U, pasan a prueba prioritaria con una placa real.
* **Área 2, terminales.** Samsung declara hasta 7 años de actualizaciones de seguridad (no de sistema operativo). Oukitel sí tiene NFC y Wacom sí publica SDK para Android, al contrario de lo que decía el borrador, aunque su página no nombra las STU-430 ni STU-540. El modo de tarea fija de Android existe desde Android 5.0. MDN da Chrome para Android 89 para la lectura con Web NFC, y caniuse da otra cifra que no encaja, sin resolver. Apple no nombra el iPhone XS y dice «nunca desbloqueado» y no «desde el arranque».
* **Área 3, placas.** NXP solo lista el TagTamper como oblea troceada, con muestreo para clientes seleccionados, de modo que el soporte lo integra un tercero. La hoja del TagTamper se contradice a sí misma en la retención (50 años y 20 años). Seritag no publica la reposición de tres semanas. Identiv no declara tamper en las fichas leídas. NXP recomienda DESFire EV2 para diseños nuevos antes que EV3 en su hoja.
* **Área 4, señales y ancla.** La Cassia X2000 es IP66 y no IP67. El UNO-137 de Advantech lista un Atom E3940 y no los procesadores del borrador. El ATECC608B a 100 unidades cuesta 0,811 euros, el Nitrokey 109 euros en su tienda oficial, y un revendedor da 1.050 euros con IVA para el YubiHSM 2 FIPS. La guía de la AEPD dice que el registro de jornada sirve para comprobar cuándo empieza y termina el trabajo «pero no verificar dónde se encuentra en cada momento», lo que apoya no guardar trayectoria. Eso es una propuesta de OpskrOn sin aprobar y no una conclusión jurídica.
* **Área 5, gestión y atestación.** Hexnode Pro cuesta 2,20 dólares (no 1,98), Miradore Premium 3,30 mensual o 2,75 anual (no 4), Jamf for Mobile 5,75 y Fleet Premium 7. Jamf no es solo Apple. Las páginas de Knox y de precios de Miradore dan 404 en las direcciones que se tenían. Chrome 145 trae Device Bound Session Credentials solo para Windows.

## Lo que sigue sin verificar

Precios de fabricante en lectores y terminales, licencias de SDK, certificaciones CE y RED, Android de fábrica y soporte de Zebra TC22/TC27 y de la XCover7, ShopNFC, GoToTags, Beontag y Confidex (las cuatro lecturas se rechazaron por créditos), el coste y el plazo del servicio de claves propias de NXP, el comportamiento de iPhone con SDM en Safari, el borrado remoto con el dispositivo sin conexión en cada gestor, y Kontakt.io. El texto del WP 249 se leyó en una copia de tercero.

## Para cerrar el estudio

1. Repetir las lecturas pendientes a partir del **29-11-2026 06:44 UTC**, o ampliar los créditos. Es un gasto, de modo que decide el propietario.
2. Probar con una placa NTAG 424 DNA y los lectores prioritarios (D-Logic µFR y ACR1552U), y con un iPhone y un Android reales. Es lo único que despeja la mayor incógnita de todas.
3. Solo entonces redactar las fichas de qué, cómo, con qué, para qué y por qué, que el propietario aprueba. Hasta entonces no se compra ni se configura nada.

Archivos: `1_lectores_y_acceso.md`, `2_terminales_y_pdas.md`, `3_placas_y_credenciales.md`, `4_senales_y_ancla.md`, `5_gestion_y_atestacion.md`.

## Actualización del 29-11-2026

Con los créditos repuestos se repitieron las lecturas de ShopNFC, GoToTags, Beontag y Confidex (24 llamadas), del servicio de claves de NXP, de Samsung XCover7 y de Kontakt.io (13 llamadas). Quedaron sin leer la versión de Android y el soporte de Zebra TC22 y TC27, porque el acceso reforzado a su página fue denegado y no se repitió. Hay seis contradicciones nuevas con la fuente primaria, recogidas en el informe de placas, entre ellas que el tamper loop de GoToTags figura descatalogado. Las fichas de compra del lote de prueba están en `FICHAS_PARA_APROBAR.md` y **esperan la aprobación del propietario**: no se ha comprado ni pedido nada.
