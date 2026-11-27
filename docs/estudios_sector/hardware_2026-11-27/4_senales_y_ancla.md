# Área 4 del estudio de hardware: señales independientes y ancla local de tiempo y lugar

Fecha: 27-11-2026. Estado: repetición del área 4 según D-024, sin tope de precio y por capacidad. Parte del borrador parcial del 26-11-2026, pero cada dato del borrador se ha releído o queda marcado como pendiente.

Marcas: V leído en la fuente completa o en su página principal. V* extracto o resumen leído por una herramienta (buscador, resumen de página o fragmento de datasheet), que no sustituye a la lectura entera. R fuente secundaria, comentario o resumen de buscador. NV sin verificar o propuesta de Kanten.

Nota sobre la lectura de hoy. Firecrawl no tenía créditos. El error indica que la cuota se repone el 28-11-2026 a las 06:44 UTC, y no el 27-11 como decía el borrador. La lectura se hizo con WebFetch y WebSearch. La red de la sesión no resuelve kontakt.io, cassianetworks.com, advantech.com, support.blacklinesafety.com, wiki.teltonika-gps.com, rfc-editor.org, ietf.org, arxiv.org, boe.es, eur-lex.europa.eu, ec.europa.eu, gsc-europa.eu, esa.int ni conceptosjuridicos.com. Por eso casi todos los datos de fabricante siguen en V* o R.

## 1. Resumen

La pregunta de esta área es qué señal independiente puede corroborar una lectura de placa y cómo se ancla el tiempo sin red. La respuesta corta tiene cinco partes.

La primera es que ninguna baliza comercial leída demuestra que autentica sus anuncios de forma verificable. La Teltonika EYE Beacon emite un identificador fijo, sin firma ni rotación en su ficha (V del borrador, confirmado en su datasheet de búsqueda, V*). Kontakt.io declara cifrado obligatorio en su firmware 4.0 y un barajado de identificadores cada 24 horas, sin nombrar el cifrado (V* de su documentación de soporte). Eddystone-EID rota identificadores que solo el servicio registrado puede resolver (V*). Una baliza, por tanto, prueba que un objeto estuvo cerca de un punto, no que lo estuviera una persona concreta. Sirve como corroboración de proximidad y nunca como prueba de presencia.

La segunda es que el ancla local no existe como producto. Las pasarelas BLE (Cassia), los routers (Teltonika) y los mini PC (Advantech) transportan datos, pero ninguno declara co-firmar eventos ajenos ni sellar tiempo sin red. El candidato más serio en seguridad es la Cassia X2000, con TPM para arranque y almacenamiento seguros y firmware firmado (R). Su IP67 y su marcado RED no están confirmados. El Advantech UNO-137 V2 tiene TPM 2.0 (V*), pero no hemos leído su arranque seguro ni el tipo de pila de su reloj de tiempo real.

La tercera es que el tiempo fiable sin red exige dos piezas. Una es un reloj de hardware con respaldo, cuya fiabilidad no está confirmada en ninguna ficha leída. La otra es un sello externo cuando la evidencia debe valer fuera de la empresa. RFC 3161 define el protocolo de sello, que firma solo el resumen del dato y usa una clave reservada al sello (V*). El sello cualificado eIDAS tiene presunción de exactitud de fecha y hora (R, artículo 41 del Reglamento 910/2014). Un nodo sin red puede guardar el resumen del evento y el orden, y pedir el sello cuando vuelva la conexión. Esa idea es propuesta de Kanten (NV).

La cuarta es que la posición de exterior tiene una defensa nueva. Galileo OSNMA, la autenticación de los mensajes de navegación, se declaró operativa el 24-07-2025 y es gratuita (R, comunicado de la Comisión y del programa Galileo). Solo protege las señales que la lleven, y el receptor debe soportarla (NV).

La quinta es que la localización continua de trabajadores es el punto más sensible. Un UWB o un beacon que siga a una persona pueden chocar con la política del producto (la IA no evalúa personas, D-024 y la sección 11 del CLAUDE.md) y con la normativa laboral española y europea. La recomendación de este informe es corroborar en el momento del fichaje, dentro de la sede, sin trayectoria, sin datos fuera de la jornada y con alternativa.

Precios, de forma resumida. La EYE Beacon cuesta entre 28 y 79 USD según tienda (V* del borrador, con divergencia fuerte). El YubiHSM 2 cuesta unos 650 euros netos y entre 760 y 816 euros con IVA según país (V*). El Nitrokey HSM 2 cuesta entre 91 y 109 euros con IVA, según la fuente (R, cifras inconsistentes). El Microchip ATECC608B cuesta entre 0,64 y 0,80 euros por unidad neta (R, distribuidores). No hay precio público leído para UWB, Quuppa, Kinexon ni Blackline.

## 2. Tabla de candidatos

| Candidato | Categoría | Papel posible | Dato clave | Fuente | Marca |
|---|---|---|---|---|---|
| Teltonika EYE Beacon (BTSID1) | Baliza BLE | Proximidad al punto de fichaje | ID estático; iBeacon y Eddystone; CR2450; IP67 y CE RED en la variante ATEX | Ficha del borrador; resumen del datasheet de búsqueda | V (sin firma), R (IP67, CE RED) |
| Minew B10 | Pulsador BLE | Botón de emergencia | Cifrado o autenticación no declarados | PDF del fabricante, extracto | V* |
| Minew i10, MBS02, MBM02, MBM03 | Baliza BLE | Proximidad interior | Autonomía de 6 a 10 años según modelo | Artículo del fabricante | R |
| Minew MBM04 | Ancla y repetidor BLE | Relé de señal de hasta 100 etiquetas | Sin datos de seguridad | Titular del buscador | V* |
| Kontakt.io Secure Profile | Baliza BLE con cifrado | Corroboración con identificador rotatorio | Cifrado obligatorio en FW 4.0; barajado cada 24 h opcional; cifrado no nombrado | Documentación de soporte, fragmento | V* |
| Eddystone-EID | Protocolo abierto | Identificador efímero resoluble por el servicio | Repositorio archivado desde el 29-12-2022 | GitHub, resumen de página | V* |
| Cassia X2000 | Pasarela BLE | Transporte y posible nodo de corroboración | TPM para arranque seguro; firmware firmado por certificado; IP66 en un distribuidor, IP67 no confirmado | Nota de prensa y ficha de tercero | R |
| Cassia E1000 y X1000 | Pasarela BLE | Alternativa interior | Kit E1000 a 384,35 USD; X1000 IP65 | Borrador y referencia secundaria | V* y R |
| Cassia ATX2000 | Pasarela en zona ATEX | Solo si hay zona clasificada | Sin ficha leída | Enlace del borrador | NV |
| Advantech UNO-137 V2 | Nodo de borde sin ventilador | Cómputo y reloj local | TPM 2.0; -40 a 70 °C en un listado y -40 a 60 °C en otro; 10 a 36 V CC; pila de reloj sin tipo | Búsqueda sobre ficha y listados | V* (TPM) y NV (resto) |
| Advantech ECU-1051 | Pasarela ARM | Candidato débil | Sin seguridad declarada | Borrador | V* |
| Blackline G7c | Trabajador solitario | Alarma y evidencia de seguridad, no fichaje | ATEX Sira 17ATEX2083X con Ex da ia IIC T4 Ga; IP67; 1.100 mAh y 18 h de uso normal; cifrado no descrito | Declaración UE y fichas de reseller | R |
| Teltonika RUTX11 y RUTX50 | Router industrial | Transporte | Fin de pedidos el 03-02-2027 | Borrador | V* |
| Teltonika RUT241 | Router 4G | Transporte con VPN | Certificados X.509 y VPN; TPM no declarado | Datasheet de tercero | V* |
| Galileo OSNMA | GNSS autenticado | Posición de exterior anti suplantación | Operativo desde el 24-07-2025; gratuito; un corte breve el 06-10-2026 | Comunicados de la Comisión y de EUSPA | R |
| Pozyx | UWB | Localización interior de precisión | Precisión de 10 a 30 cm; sin precio público leído | Comparativa secundaria | R |
| Sewio | UWB | Localización interior | Sin precio ni seguridad leídos | Búsqueda | NV |
| Quuppa | BLE con ángulo de llegada | Localización interior | Según fuente secundaria no es UWB; sin precio público | Comparativa secundaria | R |
| Kinexon | UWB o BLE según fuente | Localización industrial | Sin precio público | Comparativa secundaria | R |
| Vulnerabilidades en RTLS UWB | Riesgo | Ataques de intermediario | Dos sistemas comerciales con fallos graves; fabricantes sin identificar | Informe de Nozomi Networks | R |
| YubiHSM 2 v2.4 | HSM USB | Claves de firma no exportables en el servidor | Unos 650 EUR netos; 760 a 816 EUR con IVA | Tiendas oficiales del fabricante | V* |
| YubiHSM 2 FIPS | HSM USB | Igual, con certificación FIPS 140-3 | 1.149,50 a 1.187,50 EUR con IVA | Tiendas oficiales | V* |
| Nitrokey HSM 2 | HSM USB | Alternativa de código abierto | 91 EUR con IVA (reseller UE); 99 a 109 EUR (fabricante, cifras distintas) | Tienda del fabricante y reseller | R |
| Microchip ATECC608B | Elemento seguro | Identidad del nodo | 0,64 a 0,80 EUR por unidad neta | Distribuidores (Farnell, TME) | R |
| Infineon OPTIGA TPM SLB9670 | TPM | Identidad del nodo | Sin dato leído | Ninguna | NV |
| RFC 3161 | Protocolo de sello de tiempo | Sello externo del evento | Firma del resumen; clave reservada al sello; sin tolerancia numérica | Texto de la RFC vía buscador | V* |
| Sello cualificado eIDAS | Servicio de confianza | Presunción de fecha y hora | Presunción en el artículo 41; requisitos en el 42 | Comentarios y texto parcial del reglamento | R |
| Roughtime | Protocolo IETF en borrador | Hora firmada y verificable | Borrador draft-ietf-ntp-roughtime, revisión 15 de diciembre de 2025; exige red | Datatracker vía buscador | V* |
| RTC con pila o supercondensador | Reloj de hardware | Mantener la hora sin red | Fiabilidad y deriva no confirmadas en ninguna ficha leída | Ninguna | NV |
| Wi-Fi como señal de presencia | Señal | Corroboración de lugar en interior | No investigado en esta pasada | Ninguna | NV |
| Contadores de personas, sensores de puerta | Sensor de terceros | Corroboración de acceso | Solo categoría | Ninguna | NV |

## 3. Fichas por candidato

### 3.1 Balizas de identificación (Teltonika EYE Beacon, Minew)

Qué es. Un emisor BLE pequeño que anuncia un identificador fijo, en formato iBeacon o Eddystone. La EYE Beacon usa una pila CR2450 y declara entre 4 y 10 años según el intervalo de anuncio (V del borrador). Las balizas Minew cubren desde identificadores de proximidad hasta botones de pánico (R y V*).

Cómo se usa. Un móvil o un lector del centro escucha el anuncio durante el fichaje y registra que el identificador estaba al alcance. El servidor recibe el identificador y la hora, y compara con el registro de la sede.

Con qué se combina. Con la placa NFC o el QR, que son el dato principal. La baliza solo añade una señal de proximidad al punto.

Para qué sirve. Para dar una corroboración barata de que el aparato o la placa estaban en la sede. Sirve también para detectar un fichaje hecho a distancia cuando la placa se usa desde fuera.

Por qué sí. Es barata, no necesita red y el servidor puede comprobar el identificador.

Por qué no como prueba. Sin firma ni rotación, cualquiera puede copiar el identificador y reenviarlo desde otro lugar. Esto vale tanto para la EYE Beacon como para cualquier baliza con identificador fijo (V). Una baliza en un bolso o en un coche prueba lo mismo que una en la muñeca, es decir, nada sobre la persona.

Veredicto. Condicionado. Solo como corroboración de grado bajo, y nunca como fuente única de presencia.

### 3.2 Balizas con identificador rotatorio (Kontakt.io Secure Profile, Eddystone-EID)

Qué es. Dos enfoques para que el identificador cambie. En Eddystone-EID, el beacon emite un identificador efímero de 8 bytes que solo el servicio registrado puede resolver (V*). La especificación está archivada en GitHub desde el 29-12-2022 y no describe la generación del identificador en esa página, que remite a un documento aparte (V*). En Kontakt.io, el firmware 4.0 hace obligatorio el cifrado de comunicaciones, y el barajado de identificadores cada 24 horas es opcional. El cifrado concreto no está nombrado en la documentación leída (V*).

Cómo se usa. El beacon se registra en un servicio, que conoce la clave para resolver cada identificador. El nodo local o el servidor consulta la resolución para saber qué baliza era.

Con qué se combina. Con la lectura de placa en el mismo momento, y con una ventana de tiempo corta.

Para qué sirve. Reduce el rastreo por terceros, porque el identificador cambia y no se puede asociar sin la clave.

Por qué sí. Es el único enfoque leído que cambia el identificador.

Por qué no todavía. No está confirmado que el cifrado de Kontakt.io sea auténtico frente a reproducción. El principio general es que una firma sola no evita la reproducción de un anuncio capturado (R, según el resumen del trabajo arXiv 2107.05868). El borrador citaba ese trabajo como si analizara Eddystone-EID. El trabajo, titulado Security and Privacy of Wireless Beacon Systems, trata balizas en general (R). Hay que leerlo entero antes de usarlo como argumento. Además, la rotación de Eddystone-EID depende de que el servicio resuelva el identificador, lo que hace al servicio un punto de dependencia.

Veredicto. Condicionado a una prueba de reproducción en un laboratorio con la baliza real. Sin esa prueba, no se usa como prueba.

### 3.3 Pasarelas BLE (Cassia X2000, E1000, X1000, ATX2000)

Qué es. Pasarelas que reciben anuncios BLE y los envían a una red IP. La X2000 tiene CPU ARM Cortex-A5, 1 GB de RAM y 4 GB de eMMC según una ficha de tercero (R). Declara un chip TPM para arranque seguro y almacenamiento seguro, y firmware firmado por certificado (R).

Cómo se usa. Se instalan en el centro para recoger las balizas de la sede y reenviar las lecturas al servidor, que es quien verifica.

Con qué se combina. Con balizas de identificador rotatorio, y con una alimentación estable.

Para qué sirve. Como transporte de la corroboración y, si la X2000 cumple, como nodo con identidad propia.

Por qué sí. Es el candidato con más seguridad declarada. El TPM permite una clave de identidad del nodo, y el firmware firmado impide instalar código ajeno (R).

Por qué no todavía. No se ha confirmado IP67, que el distribuidor sitúa en IP66 (R). No hay marcado RED leído, solo CE listado (R). Tampoco se ha leído si tiene reloj con respaldo ni cuánto aguanta sin alimentación. Sin reloj propio, no es ancla de tiempo. Su precio, según el borrador, va de 698,61 USD para el kit X2000 con un año de licencia a 837,68 USD con tres meses de nube (V*). La ficha no confirma que opere sin nube.

Veredicto. Candidato a nodo de transporte con identidad, pendiente de confirmar IP, RED, reloj y operación sin nube. No es ancla de tiempo tal como está.

### 3.4 Nodo de borde (Advantech UNO-137 V2)

Qué es. Mini PC industrial sin ventilador, con procesador Intel Atom x6413E o x6425RE y 8 GB de DDR4. Rango de entrada de 10 a 36 V CC (V*). Tiene TPM 2.0 (V*), y su ficha menciona un LED de pila de RTC, sin tipo ni capacidad (V*).

Cómo se usa. Como nodo local que guarda eventos cifrados, sella el orden de los eventos y los envía cuando vuelve la red. Sería la base de un nodo propio, con software de Kanten sobre sistema operativo estándar.

Con qué se combina. Con un elemento seguro o el TPM para la clave de identidad, con un SAI para el apagón, y con el reloj de la pila.

Para qué sirve. Como computación local que puede sostener la cola de eventos sin red, que es la exigencia de la sección 8 del CLAUDE.md.

Por qué sí. Tiene TPM 2.0 y un intervalo de temperatura amplio. Es modular y sin ventilador, adecuado para armario.

Por qué no todavía. No hemos leído el arranque seguro, el tipo de pila, el cifrado de disco ni el SAI (NV). La temperatura varía entre listados (de -40 a 60 °C y de -40 a 70 °C), lo que obliga a leer el manual de la configuración exacta. El TPM es una identidad, no un reloj. Un nodo de borde propio exige además asumir obligaciones de fabricante si se vende como producto (borrador de la visión de hardware, decisión abierta).

Veredicto. Candidato a computación del nodo, pendiente de leer el manual completo. No decide por sí solo el ancla.

### 3.5 Trabajador solitario (Blackline G7c)

Qué es. Dispositivo de detección de gas y de seguridad del trabajador, con detección de caídas, alarma SOS y comunicación celular (R). La declaración UE de conformidad cita el certificado ATEX Sira 17ATEX2083X, con marcado Ex da ia IIC T4 Ga (R). Tiene IP67 según un distribuidor y una ficha francesa (R). Batería de ion-litio de 1.100 mAh con unas 18 horas de uso normal (R, una sola ficha).

Cómo se usa. Lo lleva el trabajador. Envía eventos al sistema del fabricante, que los sella con hora y lugar.

Con qué se combina. No se combina con el fichaje de Kanten. Sería una fuente independiente de posición en exterior o en zonas peligrosas, cuando el centro lo exige por seguridad laboral.

Para qué sirve. Para la seguridad del trabajador en zonas con riesgo de gas, no para acreditar presencia. Su uso como prueba de fichaje sería un desvío de finalidad.

Por qué no. No declara autenticación ni firma de evidencia en lo leído, y el cifrado de datos no está descrito (R). Sus datos van al servicio del fabricante. Como fuente de presencia choca con el principio de minimización y con la finalidad de seguridad.

Veredicto. No para fichaje. Sí como referencia de un modelo de seguridad que el cliente pueda contratar aparte, con su propio contrato de encargo.

### 3.6 GNSS con autenticación (Galileo OSNMA)

Qué es. Un mecanismo que autentica los mensajes de navegación de Galileo, de modo que el receptor puede verificar que la posición procede de satélites reales y no de un simulador (R). El comunicado oficial declara el servicio operativo desde el 24-07-2025 y gratuito en todo el mundo (R). Hubo un corte breve el 06-10-2026 (R). La señal de autenticación complementaria, SAS, sigue en pruebas (R).

Cómo se usa. Un receptor compatible comprueba la autenticación en cada posición. Si falla, el sistema marca la posición como no fiable.

Con qué se combina. Con una geocerca de sede, solo en exterior, y con el reloj del receptor.

Para qué sirve. Para la posición de exterior en obras o en lugares de trabajo sin techo, donde la placa no llega. Sirve para comprobar que el trabajador estuvo en el punto, no para vigilarlo.

Por qué sí. Es el único mecanismo leído que comprueba la autenticidad de la posición sin depender de un operador. Es gratuito.

Por qué no todavía. No está confirmado que el receptor de los terminales del borrador lo soporte (NV). La autenticación no cubre todas las señales, y el receptor debe leerla (NV). En interior no funciona. La geocerca de exterior también es un dato de localización, con la misma sensibilidad laboral que cualquier seguimiento.

Veredicto. Condicionado. Solo para exterior, solo en el momento del fichaje, y solo si el receptor declara soporte de OSNMA.

### 3.7 Localización UWB y RTLS

Qué es. Sistemas que miden distancia por radio de banda ultraancha, con precisión de decímetros. Pozyx y Sewio son proveedores UWB (R). Quuppa usa BLE con ángulo de llegada y no es UWB, según fuente secundaria (R). Kinexon usa UWB o BLE según fuente (R). El estándar IEEE 802.15.4z mejora la seguridad de la distancia, pero su versión segura obliga a elegir entre seguridad y rendimiento de la medida (R). FiRa certifica perfiles de medida segura (R).

Cómo se usa. Se instalan anclas fijas en la sede y etiquetas en el trabajador o en la placa. El sistema calcula la posición en tiempo real.

Con qué se combina. Con la placa, para comprobar que la persona estaba a menos de unos metros del punto de fichaje.

Para qué sirve. Para corroborar presencia con mucha precisión en interior. Es la única señal leída que puede distinguir una habitación de otra.

Por qué no. Es una trayectoria continua en la mayoría de las configuraciones, y eso choca con el principio de proporcionalidad. Hay informes de vulnerabilidades en sistemas UWB, con ataques de intermediario y manipulación de posición (R, Nozomi Networks; los fabricantes no se identifican en la búsqueda). No hay precio público para Pozyx, Sewio, Quuppa ni Kinexon (R). La seguridad por 802.15.4z de cada proveedor no está confirmada (NV).

Veredicto. Condicionado a que el producto tenga modo de punto puntual, sin trayectoria, y a que su seguridad de distancia sea verificable. Antes de elegir, hay que pedir la documentación a cada proveedor. No se recomienda ahora.

### 3.8 Elementos seguros y HSM

Qué es. Chips o dispositivos que guardan una clave privada y firman sin exportarla. El YubiHSM 2 es un HSM USB con firma y generación de claves dentro del dispositivo (V* de la ficha de producto). El Nitrokey HSM 2 es una alternativa de código abierto, con precios que varían según la fuente (R). El Microchip ATECC608B es un elemento seguro de bajo coste, con claves y certificados guardados en el chip (R). El Infineon OPTIGA TPM no tiene precio leído (NV).

Cómo se usa. El servidor o el nodo firma el evento con una clave que nunca sale del dispositivo. El verificador comprueba la firma con la clave pública.

Con qué se combina. Con el sellado de tiempo, con el registro de dispositivos revocables y con el servidor de Kanten.

Para qué sirve. Para la identidad del nodo y para la firma de la cadena SHA-256 de la que habla el CLAUDE.md, sección 5. En el diseño de D-022, la verificación vive en el servidor, de modo que la clave de firma debe estar en el servidor, en un HSM de la UE.

Por qué sí. Es la pieza que hace creíble una clave de firma, y es barata en el caso del ATECC608B. La clave del HSM de servidor es la que sostiene el valor de la evidencia.

Por qué no en el nodo. El YubiHSM 2 es un dispositivo USB de sobremesa, poco práctico para una PDA o un armario de campo. El ATECC608B exige diseño de placa propia (H2 del borrador, decisión posterior). Un elemento en el nodo solo prueba la identidad del nodo, no la del trabajador.

Veredicto. Sí para el servidor, con un HSM certificado, en la UE. Sí para el nodo, con un elemento seguro, si y cuando se diseñe el nodo propio (H2).

### 3.9 Sello de tiempo: RFC 3161 y sello cualificado eIDAS

Qué es. RFC 3161 es el protocolo para pedir a una autoridad de sellado (TSA) un sello que demuestra que un dato existía en un momento. Solo se envía el resumen del dato. La TSA firma el resumen con una clave reservada solo para sellos y la fecha de su reloj. La RFC exige una fuente de tiempo fiable, pero no fija una tolerancia numérica, que deja a la política de cada TSA (V*). Es una norma de 2001, actualizada por la RFC 5816 (V*). El sello cualificado eIDAS es un servicio de confianza regulado. Según el Reglamento 910/2014, tiene presunción de exactitud de fecha y hora, y de integridad del dato (artículo 41), y sus requisitos están en el artículo 42 (R, comentarios y texto parcial, sin acceso a EUR-Lex).

Cómo se usa. El sistema envía el resumen de cada lote de eventos a la TSA cuando hay red. La respuesta se guarda junto al evento. Cualquiera puede verificarla con la clave pública de la TSA, sin confiar en Kanten.

Con qué se combina. Con la cadena SHA-256 del libro de eventos. El sello valida la fecha del último bloque, y la cadena valida el orden de los anteriores.

Para qué sirve. Para que la evidencia sea fechable por un tercero, sobre todo si hay litigio laboral o un cliente la impugna.

Por qué sí. Es un estándar abierto, con verificación independiente. Es el único mecanismo leído que da fecha sin depender de un reloj del nodo.

Por qué no solo con él. Exige red, y el nodo trabaja sin red. El sello llega en diferido, de modo que durante el corte la evidencia no tiene fecha externa. Eso se resuelve con el orden de la cadena y con el reloj del nodo. Cada evento queda marcado como pendiente de sello hasta su respuesta (NV, propuesta).

Veredicto. Sí, como ancla de fecha externa en diferido. El sello cualificado se contrata a un prestador de la UE, con precio y contrato por escrito (D-027). No se ha leído ningún precio de sello.

### 3.10 Reloj sin red: RTC con respaldo y Roughtime

Qué es. El RTC es un reloj de hardware alimentado por pila o supercondensador, que mantiene la hora sin red. Roughtime es un protocolo en borrador del IETF en el que un servidor devuelve una hora firmada, y el cliente comprueba que la respuesta es posterior a su petición (V*). Usa un radio de incertidumbre y puede contrastarse con varios servidores. Requiere red, aunque no requiere confiar en la ruta.

Cómo se usa. El RTC da la hora cuando no hay red. Al volver la red, Roughtime o el sello de la sección 3.9 corrigen la deriva y dejan constancia de ella.

Con qué se combina. Con el sello de tiempo y con el registro de la deriva en el libro.

Para qué sirve. Para que el nodo tenga una hora razonable durante cortes largos, y para demostrar después cuánto se desvió.

Por qué sí. El RTC es el único componente que sirve sin red, y Roughtime aporta una prueba firmada de la hora cuando hay conexión.

Por qué no todavía. Ninguna ficha leída confirma el tipo de pila, su autonomía ni la deriva del RTC de los candidatos (NV). Roughtime es un borrador, no un estándar, y la búsqueda no confirmó si hay una revisión posterior a la 15 (V*).

Veredicto. Sí como requisito del nodo. El tipo de reloj se elige con una prueba de deriva en el aparato real, no con una ficha.

### 3.11 Routers Teltonika (RUTX11, RUTX50, RUT241)

Qué es. Routers industriales con LTE o 5G, Wi-Fi y, en el caso del RUT241, VPN y certificados X.509 (V*).

Cómo se usan. Como transporte de las lecturas del nodo al servidor.

Por qué no como ancla. Transportan datos y no sellan tiempo ni firman eventos (V* y borrador). El RUTX11 y el RUTX50 tienen fin de pedidos el 03-02-2027 (V*). No conviene diseñar sobre ellos. Sus sustitutos (RUTM11, RUTM16, RUTM50, RUTC16, RUTC50) no se han leído.

Veredicto. Transporte, nunca ancla.

## 4. Privacidad y proporcionalidad en la UE y en España

La señal de presencia es un dato personal cuando se vincula a una persona, y un dato de localización cuando da una posición. En el ámbito laboral aplican el RGPD, la Directiva ePrivacy, el Estatuto de los Trabajadores y la LOPDGDD. Hay que distinguir lo leído de lo supuesto.

El Dictamen 2/2017 del Grupo del Artículo 29 sobre el tratamiento de datos en el trabajo, identificado como WP 249, es la referencia europea. Su identidad y fecha de adopción, el 8 de junio de 2017, se verificaron en el portal de la Comisión (V*). Su contenido sobre localización de trabajadores no se leyó entero. Según un comentario, incluye los datos de localización de dispositivos inteligentes entre los tratamientos que pueden ser invasivos (R). Según otro, recomienda no usar el consentimiento como base habitual en el trabajo (R).

La LOPDGDD, artículo 90, regula el derecho a la intimidad frente a sistemas de geolocalización en el trabajo. Según comentarios, permite al empleador tratar esos datos para controlar el cumplimiento de sus funciones, en el marco del artículo 20.3 del Estatuto, y obliga a informar de los derechos de acceso, rectificación, limitación y supresión (R). La doctrina critica que esa habilitación sea genérica y no exija una justificación concreta (R). El artículo 20 bis del Estatuto reconoce el derecho a la intimidad frente a la geolocalización (R). El texto oficial del BOE no fue accesible desde la sesión, así que debe cotejarse antes de cualquier uso (NV).

La Directiva ePrivacy, en su artículo 5(3), regula el acceso a información almacenada en equipos terminales. Un escaneo BLE desde el móvil del trabajador podría caer en su ámbito, según la lectura amplia que hace parte de la doctrina (R). Las Directrices 2/2023 del CEPD sobre el alcance técnico del artículo 5(3) no tratan las balizas de forma expresa, y no se encontró una resolución sobre balizas (R y NV).

Sobre el RGPD, los artículos 5, 6, 35 y 88 sobre minimización, base jurídica, evaluación de impacto y tratamiento en el empleo no se leyeron hoy (NV). La evaluación de impacto es probablemente exigible para seguimiento sistemático de trabajadores, pero eso debe confirmarlo el abogado (NV).

Consecuencias para el diseño, que son propuesta de Kanten (NV).

La corroboración se hace en el momento del fichaje, nunca de forma continua. No se guarda trayectoria. El identificador no lleva el nombre del trabajador y se guarda solo el tiempo necesario para el registro legal. La señal solo puede sumar grado a la evidencia, nunca bajarlo ni decidir sobre la persona, lo que es coherente con la política de IA que no evalúa personas. Hay siempre una alternativa sin baliza, como la placa o el QR, y el trabajador recibe información previa. Las balizas de terceros que no son del centro, como las de un vehículo o de un objeto, no se leen.

## 5. Riesgos de suplantación

Clonado de balizas de identificador fijo. La EYE Beacon es el caso leído (V). Sin rotación, el identificador se copia con un teléfono.

Reproducción de anuncios firmados o cifrados. Una firma no evita la reproducción de un anuncio capturado, según el principio general (R). Hace falta un desafío temporal, como un número aleatorio que el emisor deba incluir, o una ventana de tiempo corta en el servidor (NV).

Proximidad de un objeto y no de una persona. Un identificador en un bolso o en un coche prueba lo mismo que una baliza en la muñeca (V). Ninguna baliza sustituye al factor de la persona, que es la placa con su mensaje dinámico o el segundo factor.

Ataques de intermediario en UWB. Hay informes de fallos graves en sistemas comerciales (R). La medida de distancia debe ser de un perfil seguro verificable antes de aceptarla (NV).

Suplantación de posición en exterior. Galileo OSNMA autentica las señales que lo llevan, lo que mitiga el engaño por simuladores, pero no todas las señales ni todos los receptores (R y NV).

Manipulación del reloj. Un RTC desviado o un servidor de hora falso desplazan la fecha. Roughtime, con firma y varios servidores, y el sello externo mitigan el riesgo. El reloj del nodo no debe ser la única fuente de fecha (NV).

Robo o clonado de la clave del nodo. Un elemento seguro o un TPM hace más difícil extraer la clave (R). Un nodo robado debe poder revocarse de forma remota, como exige la sección 5 del CLAUDE.md, y el servidor debe rechazar sus eventos.

Cuenta del propio trabajador. El móvil personal puede simular cualquier señal que el sistema espere, y el servidor no puede saber quién lo sostiene (NV). Esto es un límite del método, no un fallo de una pieza concreta, y debe declararse en el informe de presencia.

## 6. Lo que sigue sin verificar

1. Cassia X2000: IP67, marcado RED, reloj con respaldo y operación sin nube. Hay que leer la declaración UE de conformidad y el manual completo.
2. Advantech UNO-137 V2: arranque seguro, tipo de pila del RTC, cifrado de disco, SAI y temperatura de la configuración exacta.
3. Blackline G7c: cifrado de datos y autenticación de eventos.
4. Kontakt.io Secure Profile: cifrado concreto y resistencia a la reproducción.
5. Eddystone-EID: el documento de cálculo del identificador, que la página remite a otro archivo.
6. Trabajo arXiv 2107.05868: lectura completa, para confirmar el alcance exacto del argumento sobre firmas.
7. Teltonika EYE Beacon: datasheet completo, para confirmar IP67 y CE RED, y la lista de certificados, que varía entre documentos (EAC aparece como pendiente en unos y como sí en otros).
8. Galileo OSNMA: soporte de los receptores de los terminales del borrador.
9. UWB: documentación de seguridad de Pozyx, Sewio, Kinexon y Quuppa, y precios.
10. Infineon OPTIGA TPM: precio y certificación.
11. Nitrokey HSM 2: precio, porque las fuentes dan cifras distintas.
12. Sellos eIDAS: precio de un prestador cualificado de la UE, y texto oficial de los artículos 41 y 42.
13. RTC: tipo de pila o supercondensador, autonomía y deriva en el aparato real.
14. Wi-Fi como señal de presencia, no investigado en esta pasada.
15. Sensores de terceros, como contadores de personas, sensores de puerta o lectores de matrícula, no investigados.
16. Ancla de evidencia como producto, con las búsquedas pendientes de «secure time stamping appliance» y «evidence appliance». La ausencia de producto es hallazgo de una búsqueda parcial, no una prueba.

## 7. Correcciones al borrador del 26-11-2026

1. El trabajo arXiv 2107.05868 trata balizas BLE en general. El borrador lo citaba como si analizara Eddystone-EID (R).
2. Quuppa no es UWB según la fuente secundaria leída. El borrador lo agrupaba con las empresas de ultrabanda ancha.
3. La reposición de créditos de Firecrawl es el 28-11-2026 a las 06:44 UTC, no el 27-11.
4. El borrador afirmaba que el esquema de cifrado de Kontakt.io no se podía leer. Ahora consta que el firmware 4.0 hace obligatorio el cifrado, aunque el algoritmo no está nombrado (V* y R).
5. El borrador marcaba el CE RED de la EYE Beacon como no declarado. La variante ATEX de su datasheet lo lista (R).
6. La presunción de exactitud del sello eIDAS está en el artículo 41, y los requisitos en el 42 (R).

## 8. Lo que no pude comprobar

Firecrawl no tenía créditos durante toda la sesión. La cuota se repone el 28-11-2026 a las 06:44 UTC. Por eso no se releyeron fichas completas de fabricante con esa herramienta.

La red de la sesión bloquea los dominios de fabricantes (Kontakt.io, Cassia, Advantech, Blackline y Teltonika), los de normas y de la UE (IETF, RFC Editor, BOE, EUR-Lex, Comisión Europea, GSC, ESA) y arXiv. Si se permiten, hay que repetir las lecturas de la lista de «sigue sin verificar». Los datos que vienen de búsquedas quedan como V* o R, nunca como V.

No se confirmó ningún precio de sello cualificado, de UWB ni de Blackline. No se confirmó que exista un ancla de evidencia comercial, porque esa búsqueda no se hizo.

Las lecturas por WebFetch son resúmenes de un modelo sobre la página completa. Donde la cifra importa para una decisión, debe verse en la fuente sin resumir.

Este informe no sustituye la revisión de un abogado sobre la base jurídica del tratamiento, ni la declaración de conformidad de cada fabricante.
