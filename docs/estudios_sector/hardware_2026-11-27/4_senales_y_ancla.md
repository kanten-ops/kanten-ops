# Área 4 del estudio de hardware: señales independientes y ancla local de tiempo y lugar

Fecha: 27-11-2026. Estado: repetición del área 4 según D-024, sin tope de precio y por capacidad. Parte del borrador parcial del 26-11-2026, pero cada dato del borrador se ha releído o queda marcado como pendiente. Actualizado el 28-11-2026: las marcas y datos cambiados se explican en la sección «Verificado el 28-11-2026», al final. Actualizado el 29-11-2026 para Kontakt.io: sus lecturas están en la sección «Verificado el 29-11-2026», también al final.

Marcas: V leído en la fuente completa o en su página principal. V* extracto o resumen leído por una herramienta (buscador, resumen de página o fragmento de datasheet), que no sustituye a la lectura entera. R fuente secundaria, comentario o resumen de buscador. NV sin verificar o propuesta de OpskrOn. Desde el 28-11-2026, V también se aplica a extractos literales de la fuente primaria obtenidos con la herramienta de extracción, según la regla de esa revisión. La lectura entera de cada norma queda pendiente para cualquier uso jurídico.

Nota sobre la lectura del 27-11-2026. Firecrawl no tenía créditos. El error indica que la cuota se repone el 28-11-2026 a las 06:44 UTC, y no el 27-11 como decía el borrador. La lectura se hizo con WebFetch y WebSearch. La red de la sesión no resuelve kontakt.io, cassianetworks.com, advantech.com, support.blacklinesafety.com, wiki.teltonika-gps.com, rfc-editor.org, ietf.org, arxiv.org, boe.es, eur-lex.europa.eu, ec.europa.eu, gsc-europa.eu, esa.int ni conceptosjuridicos.com. Por eso casi todos los datos de fabricante siguen en V* o R.

## 1. Resumen

La pregunta de esta área es qué señal independiente puede corroborar una lectura de placa y cómo se ancla el tiempo sin red. La respuesta corta tiene cinco partes.

La primera es que ninguna baliza comercial leída demuestra que autentica sus anuncios de forma verificable. La Teltonika EYE Beacon emite un identificador fijo, sin firma ni rotación en su ficha (V del borrador, confirmado en su datasheet de búsqueda, V*). Kontakt.io declara cifrado obligatorio en su firmware 4.0 y un barajado de identificadores cada 24 horas, sin nombrar el cifrado (V* de su documentación de soporte). Eddystone-EID rota identificadores que solo el servicio registrado puede resolver (V). Una baliza, por tanto, prueba que un objeto estuvo cerca de un punto, no que lo estuviera una persona concreta. Sirve como corroboración de proximidad y nunca como prueba de presencia.

La segunda es que el ancla local no existe como producto. Las pasarelas BLE (Cassia), los routers (Teltonika) y los mini PC (Advantech) transportan datos, pero ninguno declara co-firmar eventos ajenos ni sellar tiempo sin red. El candidato más serio en seguridad sigue siendo la Cassia X2000. Su datasheet confirma un chip TPM y firmware firmado por certificado (V), y una nota de prensa añade arranque seguro y almacenamiento seguro (V*). El datasheet fija IP66 y no IP67 (V), y lista marcado CE, FCC, IC, SRRC y CB, pero no RED (V). El Advantech UNO-137 tiene TPM 2.0 en su datasheet (V), pero el datasheet leído corresponde al UNO-137 sin la sigla V2, y no hemos leído su arranque seguro ni el tipo de pila de su reloj de tiempo real.

La tercera es que el tiempo fiable sin red exige dos piezas. Una es un reloj de hardware con respaldo, cuya fiabilidad no está confirmada en ninguna ficha leída. La otra es un sello externo cuando la evidencia debe valer fuera de la empresa. RFC 3161 define el protocolo de sello, que firma solo el resumen del dato y usa una clave reservada al sello (V). El sello cualificado eIDAS tiene presunción de exactitud de fecha y hora (V, artículo 41 del Reglamento 910/2014). Un nodo sin red puede guardar el resumen del evento y el orden, y pedir el sello cuando vuelva la conexión. Esa idea es propuesta de OpskrOn (NV).

La cuarta es que la posición de exterior tiene una defensa nueva. Galileo OSNMA, la autenticación de los mensajes de navegación, se declaró operativa el 24-07-2025 y es gratuita (V, página del Centro Europeo de Servicios GNSS). Solo protege las señales que la lleven, y el receptor debe soportarla (NV).

La quinta es que la localización continua de trabajadores es el punto más sensible. Un UWB o un beacon que siga a una persona pueden chocar con la política del producto (la IA no evalúa personas, D-024 y la sección 11 del CLAUDE.md) y con la normativa laboral española y europea. La recomendación de este informe es corroborar en el momento del fichaje, dentro de la sede, sin trayectoria, sin datos fuera de la jornada y con alternativa.

Precios, de forma resumida. La EYE Beacon cuesta entre 28 y 79 USD según tienda (V* del borrador, con divergencia fuerte). El YubiHSM 2 cuesta unos 650 euros netos y entre 760 y 816 euros con IVA según país (V*, del borrador), pero un reseller austriaco muestra el YubiHSM 2 FIPS por 1.050 euros con IVA, fuera del rango del borrador (V*, sin resolver). El Nitrokey HSM 2 cuesta 109 euros en la tienda del fabricante y 104,90 euros en un reseller alemán (V*); la cifra de 91 euros del borrador no apareció. El Microchip ATECC608B cuesta 0,782 euros netos en cantidad 1 en Farnell España y 0,811 euros netos a partir de 100 unidades en RS Irlanda (V*), y el 0,64 del borrador no apareció. No hay precio público leído para UWB, Quuppa, Kinexon ni Blackline.

## 2. Tabla de candidatos

| Candidato | Categoría | Papel posible | Dato clave | Fuente | Marca |
|---|---|---|---|---|---|
| Teltonika EYE Beacon (BTSID1) | Baliza BLE | Proximidad al punto de fichaje | ID estático; iBeacon y Eddystone; CR2450; IP67 y CE RED en la variante ATEX | Ficha del borrador; resumen del datasheet de búsqueda | V (sin firma), R (IP67, CE RED) |
| Minew B10 | Pulsador BLE | Botón de emergencia | Cifrado o autenticación no declarados | PDF del fabricante, extracto | V* |
| Minew i10, MBS02, MBM02, MBM03 | Baliza BLE | Proximidad interior | Autonomía de 6 a 10 años según modelo | Artículo del fabricante | R |
| Minew MBM04 | Ancla y repetidor BLE | Relé de señal de hasta 100 etiquetas | Sin datos de seguridad | Titular del buscador | V* |
| Kontakt.io Secure Profile | Baliza BLE con cifrado | Corroboración con identificador rotatorio | Cifrado obligatorio en FW 4.0; barajado cada 24 h opcional; cifrado no nombrado | Documentación de soporte, fragmento (no releída el 28-11; la búsqueda devolvió solo artículos de blog). El 29-11 la sección Security de la ficha de Tags describe el barajado de iBeacon y Eddystone, sin nombrar el Secure Profile (V) | V* |
| Eddystone-EID | Protocolo abierto | Identificador efímero resoluble por el servicio | Repositorio archivado el 29-12-2022; EID de 8 bytes; cálculo en documento aparte | Página del repositorio, leída el 28-11-2026 | V |
| Cassia X2000 | Pasarela BLE | Transporte y posible nodo de corroboración | TPM; firmware firmado por certificado; IP66 en el datasheet; CE listado y RED no listado; arranque seguro según nota de prensa | Datasheet del fabricante de 2021 (V); nota de prensa (V*) | V y V* |
| Cassia E1000 y X1000 | Pasarela BLE | Alternativa interior | Kit E1000 a 384,35 USD; X1000 IP65 | Borrador y referencia secundaria | V* y R |
| Cassia ATX2000 | Pasarela en zona ATEX | Solo si hay zona clasificada | Sin ficha leída | Enlace del borrador | NV |
| Advantech UNO-137 V2 | Nodo de borde sin ventilador | Cómputo y reloj local | TPM 2.0 (V en el datasheet del UNO-137; V* en la ficha del V2); -40 a 70 °C con flujo de aire (V); procesador del datasheet leído, Atom E3940, distinto del borrador; pila de RTC sin tipo | Datasheet del UNO-137 de 2023 y búsqueda sobre la ficha del V2 | V y V*; NV para tensión y procesador del V2 |
| Advantech ECU-1051 | Pasarela ARM | Candidato débil | Sin seguridad declarada | Borrador | V* |
| Blackline G7c | Trabajador solitario | Alarma y evidencia de seguridad, no fichaje | ATEX Sira 17ATEX2083X con Ex da ia IIC T4 Ga; IP67; 1.100 mAh y 18 h de uso normal; cifrado no descrito | Declaración UE y fichas de reseller | R |
| Teltonika RUTX11 y RUTX50 | Router industrial | Transporte | Fin de pedidos el 03-02-2027 | Borrador | V* |
| Teltonika RUT241 | Router 4G | Transporte con VPN | Certificados X.509 y VPN; TPM no declarado | Datasheet de tercero | V* |
| Galileo OSNMA | GNSS autenticado | Posición de exterior anti suplantación | Operativo desde el 24-07-2025; gratuito; corte del 06-10-2026 sin verificar | Página del GSC, leída el 28-11-2026 | V (fecha y gratuidad); R (corte) |
| Pozyx | UWB | Localización interior de precisión | Precisión de 10 a 30 cm; sin precio público leído | Comparativa secundaria | R |
| Sewio | UWB | Localización interior | Sin precio ni seguridad leídos | Búsqueda | NV |
| Quuppa | BLE con ángulo de llegada | Localización interior | Según fuente secundaria no es UWB; sin precio público | Comparativa secundaria | R |
| Kinexon | UWB o BLE según fuente | Localización industrial | Sin precio público | Comparativa secundaria | R |
| Vulnerabilidades en RTLS UWB | Riesgo | Ataques de intermediario | Dos sistemas comerciales con fallos graves; fabricantes sin identificar | Informe de Nozomi Networks | R |
| YubiHSM 2 v2.4 | HSM USB | Claves de firma no exportables en el servidor | Unos 650 EUR netos; 760 a 816 EUR con IVA (borrador) | Tiendas oficiales del fabricante (borrador) | V* (sin releer el precio oficial) |
| YubiHSM 2 FIPS | HSM USB | Igual, con certificación FIPS 140-3 | Borrador: 1.149,50 a 1.187,50 EUR con IVA. Hoy: 1.050 EUR total con IVA y un segundo importe de 1.140 EUR en un reseller austriaco | Tiendas oficiales (borrador); reseller austriaco (28-11-2026) | V* con contradicción sin resolver |
| Nitrokey HSM 2 | HSM USB | Alternativa de código abierto | 109 EUR en la tienda del fabricante, con la leyenda «By inquiry only»; 104,90 EUR en un reseller alemán; el 91 EUR del borrador no apareció | Tienda del fabricante y BerryBase, 28-11-2026 | V* |
| Microchip ATECC608B | Elemento seguro | Identidad del nodo | 0,782 EUR neto en cantidad 1 (Farnell ES); 0,811 EUR neto a partir de 100 (RS IE); el 0,64 del borrador no apareció | Distribuidores, 28-11-2026 | V* |
| Infineon OPTIGA TPM SLB9670 | TPM | Identidad del nodo | Sin dato leído | Ninguna | NV |
| RFC 3161 | Protocolo de sello de tiempo | Sello externo del evento | Firma del resumen; clave reservada al sello; exige fuente de tiempo fiable; sin tolerancia numérica en el extracto leído | rfc-editor.org, leído el 28-11-2026 | V |
| Sello cualificado eIDAS | Servicio de confianza | Presunción de fecha y hora | Presunción en el artículo 41, apartado 2; requisitos en el 42, de los que solo se leyó el encabezado | EUR-Lex, Reglamento 910/2014, leído el 28-11-2026 | V |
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

Qué es. Dos enfoques para que el identificador cambie. En Eddystone-EID, el beacon emite un identificador efímero de 8 bytes que solo el servicio registrado puede resolver (V). La especificación está archivada en GitHub desde el 29-12-2022 (V) y no describe la generación del identificador en esa página, que remite a un documento aparte (V). Ese documento no se ha leído. En Kontakt.io, el firmware 4.0 hace obligatorio el cifrado de comunicaciones, y el barajado de identificadores cada 24 horas es opcional. El cifrado concreto no está nombrado en la documentación leída, ni en la releída el 29-11-2026 (V* y V de ausencia).

Cómo se usa. El beacon se registra en un servicio, que conoce la clave para resolver cada identificador. El nodo local o el servidor consulta la resolución para saber qué baliza era.

Con qué se combina. Con la lectura de placa en el mismo momento, y con una ventana de tiempo corta.

Para qué sirve. Reduce el rastreo por terceros, porque el identificador cambia y no se puede asociar sin la clave.

Por qué sí. Es el único enfoque leído que cambia el identificador.

Por qué no todavía. No está confirmado que el cifrado de Kontakt.io sea auténtico frente a reproducción. El principio general es que una firma sola no evita la reproducción de un anuncio capturado (R, según el resumen del trabajo arXiv 2107.05868). El borrador citaba ese trabajo como si analizara Eddystone-EID. El trabajo, titulado Security and Privacy of Wireless Beacon Systems, trata balizas en general (R). Hay que leerlo entero antes de usarlo como argumento. Además, la rotación de Eddystone-EID depende de que el servicio resuelva el identificador, lo que hace al servicio un punto de dependencia. El 29-11-2026, la documentación de soporte de Kontakt.io describe el barajado de identificadores de sus dispositivos, iBeacon y Eddystone, para evitar la suplantación y la clonación (V). Ese texto no nombra el Secure Profile ni prueba su cifrado, así que no sirve como prueba de resistencia a la reproducción. Un blog de integración dice, en un fragmento de búsqueda, que los paquetes del Secure Profile van cifrados y firmados (R). No se usa como base, porque no se ha leído completo.

Veredicto. Condicionado a una prueba de reproducción en un laboratorio con la baliza real. Sin esa prueba, no se usa como prueba.

### 3.3 Pasarelas BLE (Cassia X2000, E1000, X1000, ATX2000)

Qué es. Pasarelas que reciben anuncios BLE y los envían a una red IP. La X2000 tiene CPU ARM Cortex-A5, 1 GB de RAM y 4 GB de eMMC según una ficha de tercero (R). Su datasheet declara un chip TPM y firmware firmado por certificado (V). Una nota de prensa añade arranque seguro y almacenamiento seguro (V*).

Cómo se usa. Se instalan en el centro para recoger las balizas de la sede y reenviar las lecturas al servidor, que es quien verifica.

Con qué se combina. Con balizas de identificador rotatorio, y con una alimentación estable.

Para qué sirve. Como transporte de la corroboración y, si la X2000 cumple, como nodo con identidad propia.

Por qué sí. Es el candidato con más seguridad declarada. El TPM permite una clave de identidad del nodo, y el firmware firmado por certificado busca garantizar su autenticidad (V).

Por qué no todavía. El datasheet fija IP66 y no IP67 (V), así que la IP67 del borrador queda sin respaldo hasta una nueva fuente. El datasheet lista marcado CE, FCC, IC, SRRC y CB, pero no RED (V). Tampoco se ha leído si tiene reloj con respaldo ni cuánto aguanta sin alimentación. Sin reloj propio, no es ancla de tiempo. Su precio, según el borrador, va de 698,61 USD para el kit X2000 con un año de licencia a 837,68 USD con tres meses de nube (V*). La ficha no confirma que opere sin nube.

Veredicto. Candidato a nodo de transporte con identidad, pendiente de confirmar RED, reloj y operación sin nube. Su IP66 es el grado de protección que declara el fabricante. No es ancla de tiempo tal como está.

### 3.4 Nodo de borde (Advantech UNO-137 V2)

Qué es. Mini PC industrial sin ventilador. El borrador citaba un procesador Intel Atom x6413E o x6425RE y 8 GB de DDR4. El datasheet del UNO-137 leído hoy, que no lleva la sigla V2, lista un Intel Atom E3940 a 1,6 GHz (V), así que el procesador del V2 queda sin verificar (NV). Tiene TPM 2.0 (V en el datasheet del UNO-137 y V* en la ficha del V2). El rango de entrada de 10 a 36 V CC no se ha leído (NV). Un fragmento de datasheet menciona una pila de RTC sin tipo (V*).

Cómo se usa. Como nodo local que guarda eventos cifrados, sella el orden de los eventos y los envía cuando vuelve la red. Sería la base de un nodo propio, con software de OpskrOn sobre sistema operativo estándar.

Con qué se combina. Con un elemento seguro o el TPM para la clave de identidad, con un SAI para el apagón, y con el reloj de la pila.

Para qué sirve. Como computación local que puede sostener la cola de eventos sin red, que es la exigencia de la sección 8 del CLAUDE.md.

Por qué sí. Tiene TPM 2.0 y un intervalo de temperatura amplio. Es modular y sin ventilador, adecuado para armario.

Por qué no todavía. No hemos leído el arranque seguro, el tipo de pila, el cifrado de disco ni el SAI (NV). El datasheet da de -40 a 70 °C con 0,7 m/s de flujo de aire (V). El valor de -40 a 60 °C del borrador no aparece en ese documento, así que la cifra debe confirmarse en el manual de la configuración exacta. El TPM es una identidad, no un reloj. Un nodo de borde propio exige además asumir obligaciones de fabricante si se vende como producto (borrador de la visión de hardware, decisión abierta).

Veredicto. Candidato a computación del nodo, pendiente de leer el manual completo. No decide por sí solo el ancla.

### 3.5 Trabajador solitario (Blackline G7c)

Qué es. Dispositivo de detección de gas y de seguridad del trabajador, con detección de caídas, alarma SOS y comunicación celular (R). La declaración UE de conformidad cita el certificado ATEX Sira 17ATEX2083X, con marcado Ex da ia IIC T4 Ga (R). Tiene IP67 según un distribuidor y una ficha francesa (R). Batería de ion-litio de 1.100 mAh con unas 18 horas de uso normal (R, una sola ficha).

Cómo se usa. Lo lleva el trabajador. Envía eventos al sistema del fabricante, que los sella con hora y lugar.

Con qué se combina. No se combina con el fichaje de OpskrOn. Sería una fuente independiente de posición en exterior o en zonas peligrosas, cuando el centro lo exige por seguridad laboral.

Para qué sirve. Para la seguridad del trabajador en zonas con riesgo de gas, no para acreditar presencia. Su uso como prueba de fichaje sería un desvío de finalidad.

Por qué no. No declara autenticación ni firma de evidencia en lo leído, y el cifrado de datos no está descrito (R). Sus datos van al servicio del fabricante. Como fuente de presencia choca con el principio de minimización y con la finalidad de seguridad.

Veredicto. No para fichaje. Sí como referencia de un modelo de seguridad que el cliente pueda contratar aparte, con su propio contrato de encargo.

### 3.6 GNSS con autenticación (Galileo OSNMA)

Qué es. Un mecanismo que autentica los mensajes de navegación de Galileo, de modo que el receptor puede verificar que la posición procede de satélites reales y no de un simulador (R). La página del GSC declara el servicio inicial de OSNMA operativo desde el 24 de julio de 2025 y gratuito, accesible a todos los usuarios del servicio abierto (V). Hubo un corte breve el 06-10-2026 (R, no releído). La señal de autenticación complementaria, SAS, sigue en pruebas (R).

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

Qué es. Chips o dispositivos que guardan una clave privada y firman sin exportarla. El YubiHSM 2 es un HSM USB con firma y generación de claves dentro del dispositivo (V* de la ficha de producto). El Nitrokey HSM 2 es una alternativa de código abierto (R), con 109 euros en la tienda del fabricante y 104,90 euros en un reseller alemán (V*). El Microchip ATECC608B es un elemento seguro de bajo coste, con claves y certificados guardados en el chip (R). El Infineon OPTIGA TPM no tiene precio leído (NV).

Cómo se usa. El servidor o el nodo firma el evento con una clave que nunca sale del dispositivo. El verificador comprueba la firma con la clave pública.

Con qué se combina. Con el sellado de tiempo, con el registro de dispositivos revocables y con el servidor de OpskrOn.

Para qué sirve. Para la identidad del nodo y para la firma de la cadena SHA-256 de la que habla el CLAUDE.md, sección 5. En el diseño de D-022, la verificación vive en el servidor, de modo que la clave de firma debe estar en el servidor, en un HSM de la UE.

Por qué sí. Es la pieza que hace creíble una clave de firma, y es barata en el caso del ATECC608B. La clave del HSM de servidor es la que sostiene el valor de la evidencia.

Por qué no en el nodo. El YubiHSM 2 es un dispositivo USB de sobremesa, poco práctico para una PDA o un armario de campo. El ATECC608B exige diseño de placa propia (H2 del borrador, decisión posterior). Un elemento en el nodo solo prueba la identidad del nodo, no la del trabajador.

Veredicto. Sí para el servidor, con un HSM certificado, en la UE. Sí para el nodo, con un elemento seguro, si y cuando se diseñe el nodo propio (H2).

### 3.9 Sello de tiempo: RFC 3161 y sello cualificado eIDAS

Qué es. RFC 3161 es el protocolo para pedir a una autoridad de sellado (TSA) un sello que demuestra que un dato existía en un momento. Solo se envía el resumen del dato. La TSA firma el resumen con una clave reservada solo para sellos y la fecha de su reloj. La RFC exige una fuente de tiempo fiable (V). En el extracto leído no aparece una tolerancia numérica, que queda en la política de cada TSA (V*). Es una norma de agosto de 2001 (V), y su actualización por la RFC 5816 no se ha confirmado en el texto leído (V*). El sello cualificado eIDAS es un servicio de confianza regulado. Según el artículo 41, apartado 2, del Reglamento 910/2014, un sello cualificado goza de presunción de exactitud de la fecha y hora que indica, y de integridad del dato al que se vincula (V, EUR-Lex, leído el 28-11-2026). El artículo 42 enumera los requisitos, y solo se leyó su encabezado (V). La lista completa queda pendiente.

Cómo se usa. El sistema envía el resumen de cada lote de eventos a la TSA cuando hay red. La respuesta se guarda junto al evento. Cualquiera puede verificarla con la clave pública de la TSA, sin confiar en OpskrOn.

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

El Dictamen 2/2017 del Grupo del Artículo 29 sobre el tratamiento de datos en el trabajo, identificado como WP 249, es la referencia europea. La ficha del portal de la Comisión, leída hoy, fecha el elemento el 23/06/2017 y no contiene el texto del dictamen (V). Por tanto, el portal no confirma el 8 de junio de 2017 que citaba el borrador. Esa fecha de adopción aparece en una copia del texto publicada por un tercero (R). La copia dice que el consentimiento es muy improbable como base del tratamiento en el trabajo, salvo que la persona pueda negarse sin consecuencias adversas. Añade que la localización de vehículos es sensible, que exige un test de proporcionalidad, y que los datos de posición pueden registrarse sin presentarlos al empleador (R, copia de tercero).

La LOPDGDD, artículo 90, regula el uso de sistemas de geolocalización en el trabajo. En el texto del BOE leído hoy, el apartado 1 permite al empleador tratar los datos obtenidos por esos sistemas para ejercer las funciones de control previstas en el artículo 20.3 del Estatuto de los Trabajadores, dentro de su marco legal y con sus límites (V). El apartado 2 obliga a informar previamente, de forma expresa, clara e inequívoca, sobre la existencia y características de estos dispositivos, y sobre el posible ejercicio de los derechos de acceso, rectificación, limitación del tratamiento y supresión (V). La crítica doctrinal a la generalidad de esa habilitación es una lectura de comentarios (R). El artículo 20 bis del Estatuto no se ha releído hoy (NV).

La guía de la AEPD sobre protección de datos en las relaciones laborales, actualizada en diciembre de 2025 y de 80 páginas, dice que la finalidad del registro de jornada es comprobar cuándo la persona trabajadora empieza y termina su tiempo de trabajo, «pero no verificar dónde se encuentra en cada momento» (V). Añade que el registro no debe incluir más datos personales que los imprescindibles (V). Sobre vehículos con seguimiento, pide que la persona pueda desactivar temporalmente la localización en circunstancias especiales, y que los datos de localización solo estén disponibles cuando el dispositivo sea objeto de denuncia o se extravíe (V). Una FAQ de la AEPD indica que, con carácter general, el registro de jornada no precisa el consentimiento de la persona trabajadora (V*, fragmento de búsqueda).

La Directiva ePrivacy, en su artículo 5(3), regula el acceso a información almacenada en equipos terminales. Un escaneo BLE desde el móvil del trabajador podría caer en su ámbito, según la lectura amplia que hace parte de la doctrina (R). Las Directrices 2/2023 del CEPD sobre el alcance técnico del artículo 5(3) no tratan las balizas de forma expresa, y no se encontró una resolución sobre balizas (R y NV).

Sobre el RGPD, los artículos 5, 6, 35 y 88 sobre minimización, base jurídica, evaluación de impacto y tratamiento en el empleo no se leyeron hoy (NV). La evaluación de impacto es probablemente exigible para seguimiento sistemático de trabajadores, pero eso debe confirmarlo el abogado (NV).

Consecuencias para el diseño, que son propuesta de OpskrOn (NV).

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

1. Cassia X2000: marcado RED (el datasheet de 2021 lista CE, FCC, IC, SRRC y CB, pero no RED), reloj con respaldo, operación sin nube y arranque seguro del propio equipo (el datasheet no lo menciona). Hay que leer la declaración UE de conformidad y el manual completo. La ficha de producto devolvió una imagen y no se pudo leer.
2. Advantech UNO-137 V2: arranque seguro, tipo de pila del RTC, cifrado de disco, SAI, procesador del V2 y temperatura de la configuración exacta. El datasheet leído hoy es del UNO-137 y lista un Atom E3940. La ficha del V2 que cita el borrador devolvió 404.
3. Blackline G7c: cifrado de datos y autenticación de eventos.
4. Kontakt.io Secure Profile: cifrado concreto y resistencia a la reproducción. El 29-11-2026 la búsqueda en la base de soporte devolvió 24 resultados, y los visibles son de producto y de gestión sin nombrar el cifrado del Secure Profile. Falta la documentación técnica del Secure Profile, que debe pedirse a Kontakt.io.
5. Eddystone-EID: el documento eid-computation.md, al que la página remite para el cálculo del identificador y que no se ha leído.
6. Trabajo arXiv 2107.05868: lectura completa, para confirmar el alcance exacto del argumento sobre firmas.
7. Teltonika EYE Beacon: datasheet completo, para confirmar IP67 y CE RED, y la lista de certificados, que varía entre documentos (EAC aparece como pendiente en unos y como sí en otros).
8. Galileo OSNMA: soporte de los receptores de los terminales del borrador.
9. UWB: documentación de seguridad de Pozyx, Sewio, Kinexon y Quuppa, y precios.
10. Infineon OPTIGA TPM: precio y certificación.
11. Nitrokey HSM 2: precio oficial, porque la tienda del fabricante muestra 109 euros con la leyenda «By inquiry only» y un reseller, 104,90.
12. Sellos eIDAS: precio de un prestador cualificado de la UE, y lista completa de requisitos del artículo 42. El artículo 41 ya se leyó.
13. RTC: tipo de pila o supercondensador, autonomía y deriva en el aparato real.
14. Wi-Fi como señal de presencia, no investigado en esta pasada.
15. Sensores de terceros, como contadores de personas, sensores de puerta o lectores de matrícula, no investigados.
16. Ancla de evidencia como producto, con las búsquedas pendientes de «secure time stamping appliance» y «evidence appliance». La ausencia de producto es hallazgo de una búsqueda parcial, no una prueba.
17. YubiHSM 2: precio oficial de las dos versiones. Un reseller austriaco muestra el FIPS v2.2 con 1.050 euros con IVA, y el borrador lo sitúa entre 1.149,50 y 1.187,50.
18. ATECC608B: precio a 1 y a 100 unidades en más distribuidores, porque el 0,64 del borrador no apareció.

## 7. Correcciones al borrador del 26-11-2026

1. El trabajo arXiv 2107.05868 trata balizas BLE en general. El borrador lo citaba como si analizara Eddystone-EID (R).
2. Quuppa no es UWB según la fuente secundaria leída. El borrador lo agrupaba con las empresas de ultrabanda ancha.
3. La reposición de créditos de Firecrawl es el 28-11-2026 a las 06:44 UTC, no el 27-11.
4. El borrador afirmaba que el esquema de cifrado de Kontakt.io no se podía leer. Ahora consta que el firmware 4.0 hace obligatorio el cifrado, aunque el algoritmo no está nombrado (V* y R).
5. El borrador marcaba el CE RED de la EYE Beacon como no declarado. La variante ATEX de su datasheet lo lista (R).
6. La presunción de exactitud del sello eIDAS está en el artículo 41, y los requisitos en el 42 (V, leídos el 28-11-2026).
7. El borrador decía que la fecha de adopción del WP 249 se verificó en el portal de la Comisión. El portal muestra 23/06/2017 como fecha del elemento. La fecha de adopción, 8 de junio de 2017, figura en una copia de tercero del texto (R).
8. La Cassia X2000 declara IP66 en su datasheet (V). La IP67 del borrador no tiene respaldo.
9. El borrador asignaba al Advantech UNO-137 V2 un procesador Intel Atom x6413E o x6425RE. El datasheet del UNO-137 leído hoy lista un Atom E3940. Puede tratarse de otra versión, y queda abierto.
10. La cifra de 91 euros del Nitrokey HSM 2 no apareció. La tienda del fabricante muestra 109 euros (V*).
11. El borrador situaba el YubiHSM 2 FIPS entre 1.149,50 y 1.187,50 euros con IVA. Un reseller austriaco muestra 1.050 euros con IVA, y un segundo importe de 1.140 euros sin precisar cuál vale (V*, sin resolver).
12. El borrador decía que el ATECC608B costaba entre 0,64 y 0,80 euros por unidad. El precio de 0,782 euros confirma el rango en cantidad 1, pero el distribuidor RS muestra 0,811 euros a partir de 100 unidades (V*).

## 8. Lo que no pude comprobar

Firecrawl no tenía créditos durante toda la sesión del 27-11-2026. La cuota se repone el 28-11-2026 a las 06:44 UTC. El 28-11-2026 Firecrawl sí tenía créditos, y la sección «Verificado el 28-11-2026» recoge lo leído con esa herramienta.

El 27-11-2026 la red bloqueó varios dominios. El 28-11-2026 resolvieron los de RFC Editor, BOE, EUR-Lex, GSC, Comisión Europea, AEPD, Kontakt.io, Cassia y Advantech, aunque la ficha del V2 de Advantech devolvió 404. No se intentaron IETF, arXiv ni ESA, y Blackline y Teltonika siguen sin releerse. Los datos que vienen de búsquedas quedan como V* o R, nunca como V.

No se confirmó ningún precio de sello cualificado, de UWB ni de Blackline. No se confirmó que exista un ancla de evidencia comercial, porque esa búsqueda no se hizo.

Las lecturas por WebFetch del 27-11-2026 son resúmenes de un modelo sobre la página completa. Las lecturas del 28-11-2026 con Firecrawl en modo de cita literal son extractos de la fuente, no lecturas del documento completo. Donde la cifra importa para una decisión, debe verse en la fuente sin resumir.

Este informe no sustituye la revisión de un abogado sobre la base jurídica del tratamiento, ni la declaración de conformidad de cada fabricante.

## Verificado el 28-11-2026

Se leyó con Firecrawl en modo de cita literal la página o el PDF indicado, y con búsquedas acotadas cuando la página no devolvió texto. Un dato queda en V cuando su texto viene literalmente de la fuente primaria leída hoy, y en V* cuando viene de un fragmento de búsqueda. Ninguna marca subió sin leer la fuente. Las lecturas fueron extractos dirigidos, así que las normas deben leerse enteras antes de cualquier uso jurídico.

| Fuente | URL | Qué se leyó | Resultado |
|---|---|---|---|
| RFC 3161 | https://www.rfc-editor.org/rfc/rfc3161 | Fuente fiable de tiempo, firma del resumen, clave reservada al sello, fecha de agosto de 2001 | Confirmado (V). Sin tolerancia numérica en el extracto. RFC 5816 no confirmada (V*) |
| LOPDGDD, artículo 90 | https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673 | Apartados 1 y 2 | Confirmado (V). Artículo 20 bis del Estatuto no releído |
| Reglamento eIDAS 910/2014 | https://eur-lex.europa.eu/eli/reg/2014/910/oj | Artículo 41 y encabezado del artículo 42 | Confirmado (V). Lista del artículo 42 pendiente |
| OSNMA de Galileo | https://www.gsc-europa.eu/galileo/services/galileo-open-service-navigation-message-authentication-osnma | Inicio operativo el 24 de julio de 2025; gratuito | Confirmado (V). Corte de 06-10-2026 sin verificar |
| Eddystone-EID | https://github.com/google/eddystone/tree/master/eddystone-eid | Archivado el 29-12-2022; EID de 8 bytes; cálculo en documento aparte | Confirmado (V). Documento aparte no leído |
| Kontakt.io Secure Profile | Búsqueda sobre kontakt.io | Solo artículos de blog | Sin confirmar. Queda V* de soporte |
| Cassia X2000, datasheet de 2021 | https://www.hannovermesse.de/apollo/hannover_messe_2021/obs/Binary/A1088797/Cassia%20X2000%20Datasheet.pdf | IP66; de -40 a 65 °C; TPM; firmware firmado; CE, FCC, IC, SRRC, CB | IP66 confirmado (V), IP67 sin respaldo. RED no listado (V) |
| Cassia X2000, nota de prensa | https://www.prnewswire.com/news-releases/cassia-networks-announces-the-release-of-the-x2000-bluetooth-gateway-301215474.html | TPM para arranque y almacenamiento seguros (fragmento) | V* |
| Cassia X2000, ficha de producto | https://www.cassianetworks.com/products/x2000 | Devolvió una imagen | No leída |
| Advantech UNO-137, datasheet de 2023 | https://advdownload.advantech.com/productfile/PIS/UNO-137/file/UNO-137_DS(052223)20230526114112.pdf | TPM 2.0 en fragmento; procesador Atom E3940; de -40 a 70 °C con 0,7 m/s; 1 x RTC battery (fragmento) | TPM 2.0 y temperatura confirmados (V) para el UNO-137. Procesador del V2 sin verificar. Tipo de pila no leído |
| Advantech UNO-137 V2, ficha | https://www.advantech.com/en-us/products/uno-137-v2 | Devolvió 404. La búsqueda sobre la ficha del V2 dio TPM 2.0 y de -40 a 70 °C | Ficha no leída. Fragmento de búsqueda (V*) |
| WP 249, portal de la Comisión | https://ec.europa.eu/newsroom/article29/items/610169 | Fecha del elemento 23/06/2017; sin texto del dictamen | Contradice la verificación del 8 de junio que citaba el borrador (V) |
| WP 249, copia de tercero | https://collab.dpa.gr/wp-content/uploads/2023/07/WP29_Opinion-2-2017-on-data-processing-at-work.pdf | Adoptado el 8 de junio de 2017; consentimiento; vehículos; proporcionalidad | R. Copia de tercero, no portal oficial |
| Guía de la AEPD sobre relaciones laborales | https://www.aepd.es/guias/la-proteccion-de-datos-en-las-relaciones-laborales.pdf | Actualización de diciembre de 2025; finalidad del registro sin ubicación; minimización; vehículos | V (extractos de un documento de 80 páginas) |
| FAQ de la AEPD sobre registro de jornada | https://www.aepd.es/preguntas-frecuentes/3-proteccion-de-datos-en-el-ambito-laboral | Sin consentimiento con carácter general | V* (fragmento de búsqueda) |
| YubiHSM 2 FIPS v2.2 | https://www.yubikey-shop.at/products/yubihsm-2-fips | 1.050 euros total con IVA y un importe de 1.140 euros | V*. Contradice el borrador |
| YubiHSM 2, tienda oficial | Yubico | No leída | Sin verificar |
| Nitrokey HSM 2 | https://shop.nitrokey.com/shop/nkhs2-nitrokey-hsm-2-7 y BerryBase | 109,00 euros con la leyenda «By inquiry only»; 104,90 euros en BerryBase | V*. El 91 euros del borrador no apareció |
| ATECC608B | Farnell España (ATECC608B-MAHDA-S) y RS Irlanda | 0,782 euros neto en cantidad 1; 0,811 euros neto a partir de 100 | V*. El límite alto del borrador queda superado |

Las contradicciones con fuente primaria son siete. El portal de la Comisión no confirma la fecha de adopción del WP 249. La Cassia es IP66 y no IP67. El procesador del datasheet del UNO-137 no coincide con el del borrador para el V2. La temperatura de 60 °C no aparece en el datasheet leído. La cifra de 91 euros del Nitrokey no aparece. El precio del ATECC608B supera el tope del borrador en 100 unidades. El FIPS del YubiHSM 2 tiene una cifra distinta en el reseller austriaco.

Para el diseño, lo leído refuerza dos decisiones que son propuesta de OpskrOn y no están aprobadas por el propietario (NV). La primera es que la corroboración de presencia no guarde trayectoria, porque la guía de la AEPD sitúa la finalidad del registro en el horario y no en la ubicación. La segunda es que la pasarela de referencia sea la Cassia X2000 solo si se confirma RED y reloj, dado que su IP66 es el dato firme.

## Verificado el 29-11-2026

Se releyeron con Firecrawl las fuentes de Kontakt.io. Las marcas siguen las reglas de la cabecera: V para lectura de la página completa, V* para fragmento de búsqueda y R para fuente secundaria.

| Fuente | URL | Qué se leyó | Resultado |
|---|---|---|---|
| Política de seguridad de Kontakt.io (versión EE. UU., modificada el 30-03-2026) | https://kontakt.io/legal-documents/security/ | Cifrado en tránsito con TLS 1.2 o superior; cifrado en reposo en AWS con claves gestionadas en KMS sobre HSM FIPS 140-2; controles de acceso y registro | V para la política corporativa. No describe el cifrado de la baliza ni la resistencia a la reproducción (V de ausencia) |
| Ficha de soporte «Tags settings and information» | https://support.kontakt.io/hc/en-gb/articles/15522202024604-Tags-settings-and-information | Pestaña Security: barajado de identificadores iBeacon y Eddystone para evitar suplantación y clonación, configurado por la API de gestión de dispositivos | V para el barajado de los dispositivos Tag. No nombra el Secure Profile ni el algoritmo |
| Búsqueda en la base de soporte (29-11-2026) | https://support.kontakt.io/hc/en-gb/search?query=secure+profile+encryption | 24 resultados. Los visibles son de producto, gestión o planificación, y ninguno es el documento técnico | V de la búsqueda. Sin artículo técnico del Secure Profile entre los visibles |
| Búsqueda web de Kontakt.io Secure Profile (29-11-2026) | Extracto de un blog de integración (adapptor.com.au) | Paquetes del Secure Profile cifrados y firmados | R. Fragmento, no leído completo |

Resultado de la sesión: el cifrado concreto del Secure Profile y su resistencia a la reproducción siguen sin verificar (NV). La prueba de reproducción con una baliza real sigue siendo necesaria. Queda por pedir a Kontakt.io el documento técnico del Secure Profile, con el algoritmo, el formato del mensaje, el mecanismo anti-reproducción y la dependencia de su servicio para resolver identificadores.

Contradicción nueva: ninguna de las fuentes leídas hoy contradice el borrador. Sí cambia un punto: la política de seguridad describe cifrado en reposo y en tránsito para la plataforma, pero no para el anuncio BLE. No debe leerse como garantía del Secure Profile.
