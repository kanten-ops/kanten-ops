# P. Software para sellado de tiempo y evidencia exportable y verificable

Fecha del estudio: 29 de noviembre de 2026. Área: sellado de tiempo de los lotes del libro (subetapa 1.2b), paquete de evidencia verificable por terceros (subetapa 1.6) y actas en PDF firmadas. Método: qué hay que construir, cómo, con qué ya existe, para qué y por qué.

Marcas: **V** leído hoy en la fuente, con su URL en el apartado 8. **R** fuente secundaria, dato heredado de los informes B y del catálogo, o campo de licencia que declara un registro sin leer el archivo LICENSE. **NV** sin verificar. Una licencia solo es V si se leyó el archivo LICENSE del repositorio o del paquete.

## 0. Cómo se investigó y qué bloqueó el proxy

Firecrawl no se usó. Se leyeron los archivos LICENSE y los READMEs desde `raw.githubusercontent.com`, y los metadatos (versión, fecha de publicación y licencia declarada) desde `registry.npmjs.org` y `pypi.org`. Esas tres fuentes respondieron con normalidad.

Los sitios de los prestadores y de los organismos no se pudieron leer. El sondeo devolvió código 000 para `freetsa.org`, `digicert.com`, `timestamp.digicert.com`, `sectigo.com`, `timestamp.sectigo.com`, `fnmt.es`, `camerfirma.com`, `lleida.net`, `signaturit.com`, `namirial.com`, `rfc-editor.org`, `opentimestamps.org` y `ec.europa.eu`. En tres de ellos (`freetsa.org`, `digicert.com` y `rfc-editor.org`) el error concreto fue un 403 del proxy al abrir el túnel. Según la guía de ese proxy, un 403 es una decisión de política del entorno: no se rodea ni se reintenta, y se anota el dominio bloqueado. El sondeo no distingue entre un bloqueo y otro fallo en los demás hosts, así que todos quedan como no leídos. Lo que no se pudo leer está en el apartado 7 como pendiente para el 30 de noviembre de 2026.

Dos correcciones al material anterior salen de esta lectura. El informe B indica que pkijs es el cliente RFC 3161 base, pero el paquete publicado no trae ningún módulo de sellado (apartado 2). Y el nombre `timestamp-authority`, citado como librería, no existe en npm ni en PyPI.

## 1. Qué hay que construir y por qué

El informe de la subetapa 1.2 deja pendiente el sello RFC 3161 de cada lote. La tabla `sello` ya existe y un lote sin sello no bloquea el fichaje, pero la defensa frente a quien tenga acceso de propietario depende de publicar cabeceras fuera de la base y de anclarlas con una fecha que un tercero pueda comprobar. Ese es el riesgo alto que el informe registra. Por eso el software de esta área tiene tres piezas: un cliente que pide el sello y guarda la respuesta, un paquete de evidencia que un tercero pueda comprobar sin cuenta de OpskrOn, y una firma PAdES de las actas con sello de tiempo.

Cada pieza tiene dos caminos de implementación. El cliente y el verificador pueden correr en el servidor, dentro de una Edge Function de Supabase, o en herramientas externas que cualquiera ejecute. La verificación independiente solo tiene sentido si al menos una parte se hace con herramientas que OpskrOn no controla. Esta división guía las decisiones de los apartados 2 a 6.

## 2. Clientes RFC 3161 y utilidades (familia 1)

El primer camino es `openssl ts`. El repositorio de OpenSSL está bajo Apache-2.0 **V** (archivo LICENSE.txt de la rama master). Contiene el módulo `crypto/ts`, con `ts_rsp_verify.c`, y la herramienta `apps/ts.c` **V**. Sirve para pedir sellos en pruebas y para que un tercero compruebe un sello con sus propias herramientas. No corre dentro de una Edge Function, así que su papel es de herramienta de pruebas y de verificación externa.

El segundo camino es el ecosistema TypeScript de Peculiar Ventures, que es el que encaja con una Edge Function en Deno. `pkijs` 4.0.1 tiene licencia BSD de tres cláusulas **V** (archivo LICENSE leído, con las cláusulas de redistribución y de nombre) y se publicó el 27 de octubre de 2026 **V**. Su README menciona RFC 3161, pero en el paquete publicado no aparece ningún archivo de sello **V**, por lo que no basta para pedir un sello. El esquema ASN.1 de la petición y la respuesta lo aporta `@peculiar/asn1-tsp` 3.1.0, publicado el 19 de noviembre de 2026, con licencia MIT declarada en npm **V registro, R licencia**, porque no se ubicó su repositorio para leer el LICENSE. Lo sostienen `asn1js` 4.1.0, BSD de tres cláusulas, publicado el 19 de noviembre de 2026 **V**, y `@peculiar/x509` 3.1.0, MIT **V** (LICENSE del repositorio leído). Este conjunto es el candidato para el cliente en el servidor, sujeto a una prueba en Deno, que no se ha hecho **NV**.

El tercer camino es Python. `rfc3161-client` tiene licencia Apache-2.0 **V** y su README lo describe como biblioteca Python que implementa el protocolo de RFC 3161 sobre un crate en Rust **V**. Su versión 1.0.9 se publicó el 14 de septiembre de 2026 **V**. `rfc3161ng` tiene licencia MIT **V** y su última versión, 2.1.3, es de 30 de octubre de 2020 **V**. Su README, en formato reStructuredText, habla de RFC 3161 sin confirmar uso reciente. Se vigila como referencia.

`node-forge` 1.4.4 se publicó el 23 de noviembre de 2026 **V**. Su LICENSE indica que se puede usar bajo BSD o bajo GPL-2.0, a elegir **V**. Su README no menciona sellado **V**. Es, además, la dependencia del ejemplo de firma de `@signpdf`, de modo que llega de forma indirecta a la firma de actas. La doble licencia exige revisión legal antes de depender de él.

**Tabla 1. Clientes y utilidades RFC 3161**

| Pieza | Qué aporta | Licencia | Última publicación | Riesgo | Decisión |
|---|---|---|---|---|---|
| `openssl ts` (OpenSSL) | Pedir, leer y verificar sellos desde línea de comandos | Apache-2.0 **V** (LICENSE.txt) | Versión NV; código de `crypto/ts` y `apps/ts.c` presente **V** | No corre en Edge Functions; depende de tener los certificados de la autoridad | **Adoptar** como herramienta de pruebas y de verificación externa |
| `rfc3161-client` (Python) | Petición y verificación RFC 3161 | Apache-2.0 **V** (LICENSE de la rama main) | 1.0.9, 14-09-2026 **V** | Biblioteca joven; exige servicio Python aparte | **Adaptar** como segundo verificador en las pruebas cruzadas |
| `rfc3161ng` (Python) | Implementación RFC 3161 con pyasn1 | MIT **V** (LICENSE leído) | 2.1.3, 30-10-2020 **V** | Sin versión reciente | **Vigilar** |
| `pkijs` (npm) | Criptografía y certificados en TypeScript | BSD-3 **V** (LICENSE leído) | 4.0.1, 27-10-2026 **V** | No trae módulo de sellado en el paquete **V** | **Adaptar** junto con `asn1js` y `@peculiar/asn1-tsp` |
| `asn1js` (npm) | Análisis y escritura de ASN.1 | BSD-3 **V** (LICENSE leído) | 4.1.0, 19-11-2026 **V** | Hay que ensamblar la TSP a mano con el esquema | **Adaptar** como base del cliente en Edge Function |
| `@peculiar/asn1-tsp` (npm) | Esquema ASN.1 de RFC 3161 | MIT **R** (declarada en npm, repositorio no ubicado) | 3.1.0, 19-11-2026 **V** | Licencia por confirmar; se usa con Deno sin probar **NV** | **Adaptar** tras leer su LICENSE y probar |
| `@peculiar/x509` (npm) | Certificados y cadenas | MIT **V** (LICENSE del repositorio) | 3.1.0, 27-10-2026 **V** | Compatibilidad con Deno **NV** | **Adaptar** si se usa el conjunto de Peculiar |
| `node-forge` (npm) | Criptografía y PKCS en JavaScript | BSD-3 o GPL-2.0 a elegir **V** | 1.4.4, 23-11-2026 **V** | Sin soporte de sellado **V**; doble licencia y dependencia indirecta | **Descartar** para el sello; **vigilar** su papel en la firma |
| `timestamp-authority` | Se cita como librería de sellado | No existe **V** (404 en npm y en PyPI) | n/a | Nombre incorrecto en el encargo | **Descartar** |

## 3. Autoridades de sellado de tiempo (familia 2)

No se pudo leer ninguna autoridad. Todo lo que sigue es **R**, procede del informe B y del catálogo, y no se ha comprobado en esta sesión. FreeTSA es un servicio gratuito que el catálogo propone para empezar. Sus condiciones de uso, su disponibilidad y si publica garantías no están leídas, y el proxy bloqueó su dominio **V**. DigiCert y Sectigo publican puntos de sellado; Sectigo tiene un punto distinto para el sellado cualificado eIDAS **R**, con una declaración de prácticas de octubre de 2024 **R**. Ninguna fuente leída indica precios por sello, así que no se afirma ninguno.

Sobre los prestadores cualificados (FNMT, Camerfirma, Lleida.net, Signaturit y Namirial) no hay dato verificado. No se afirma si publican API, ni cómo cobran, ni si su servicio de sellado figura en la lista de prestadores de confianza de la UE. Esa comprobación exige leer la lista de confianza de la Comisión, que también está bloqueada **V**. El informe B señala que un sello cualificado eIDAS tiene presunción de exactitud en la UE **R**. El valor de un servicio gratuito como FreeTSA no se ha verificado **NV**. El valor probatorio concreto de cada opción corresponde a un abogado, como ya recoge la sección de dudas del informe 1.2.

**Tabla 2. Autoridades y prestadores de sellado**

| Servicio | Lectura hoy | API y precio | Riesgo | Decisión |
|---|---|---|---|---|
| FreeTSA | Bloqueado por el proxy (403) **V**; datos de B **R** | No leído | Condiciones, disponibilidad y garantías sin verificar | **Vigilar**: usarlo solo en pruebas hasta leer sus condiciones. Corrige el «adoptar» del catálogo |
| DigiCert (sello público) | Bloqueado **V**; dato de B **R** | No leído | Sin garantía contractual conocida **NV** | **Vigilar** |
| Sectigo (sello público y cualificado) | Bloqueado **V**; dato de B **R** | No leído | Valor cualificado pendiente de leer **NV** | **Vigilar** como opción de pago |
| FNMT | Bloqueado **V** | Pendiente de lectura | Prestador español; sin dato verificado | **Vigilar**; leer el 30-11-2026 |
| Camerfirma | Bloqueado **V** | Pendiente de lectura | Sin dato verificado | **Vigilar**; leer el 30-11-2026 |
| Lleida.net | Bloqueado **V** | Pendiente de lectura | Sin dato verificado | **Vigilar**; leer el 30-11-2026 |
| Signaturit | Bloqueado **V** | Pendiente de lectura | Sin dato verificado | **Vigilar**; leer el 30-11-2026 |
| Namirial | Bloqueado **V** | Pendiente de lectura | Sin dato verificado | **Vigilar**; leer el 30-11-2026 |

## 4. Registros verificables y transparencia (familia 3)

Los registros de transparencia resuelven lo mismo que necesita OpskrOn: que un tercero compruebe que un dato estaba en un registro que no pudo alterarse sin dejar rastro. El patrón es publicar una raíz firmada con su tamaño y demostrar la inclusión de un elemento con una prueba de Merkle. Según el modelo público de Certificate Transparency, el registro publica cabeceras firmadas **NV**. El README de `certificate-transparency-go`, Apache-2.0 **V**, lo describe con referencias a RFC 6962 **V**. OpskrOn ya tiene el mismo patrón en su diseño: cabeceras publicadas fuera del libro, como ya indica el informe 1.2. La decisión es tomar la idea y no el código de estos proyectos.

Trillian está en modo de mantenimiento, según su README **V**, y Rekor v1 también **V**. Rekor v2 se construye sobre Tessera **V**. Tessera es Apache-2.0 **V** y su README lista almacenes para Google Cloud, AWS y sistemas de archivos POSIX, sin Postgres **V**, de modo que no encaja con Supabase. OpenTimestamps es LGPL-3.0 **V** y ancla en Bitcoin, pero su README indica que para verificar hace falta un nodo local de Bitcoin Core **V**, lo que lo hace inviable para un tercero común. `in-toto` define pasos firmados por responsables autorizados, con un diseño de layout y de enlaces firmados que se valida a mano o con herramientas **V** (Apache-2.0 **V** en el repositorio y en la biblioteca Python 3.1.0, publicada el 25 de abril de 2026 **V**). Su modelo de actores autorizados es una referencia útil para el registro de quién autorizó un pase, aunque no es una pieza que adoptar.

**Tabla 3. Registros verificables y referencias de diseño**

| Pieza | Qué enseña | Licencia | Estado verificado | Riesgo | Decisión |
|---|---|---|---|---|---|
| Certificate Transparency (`certificate-transparency-go`) | Cabeceras firmadas e inclusión de elementos | Apache-2.0 **V** (LICENSE leído) | Cita RFC 6962 **V**; el RFC 9162 no se pudo leer **NV** | Ninguno si solo se toma la idea | **Construir** la prueba de inclusión en Postgres con esta referencia |
| Trillian | Registro de transparencia sobre MySQL | Apache-2.0 **V** | Modo de mantenimiento **V** | Abandonado para nuevos registros | **Descartar** |
| Sigstore Rekor | Registro de firmas de software | Apache-2.0 **V** | v1 en mantenimiento **V**; v2 sobre Tessera **V** | Pensado para artefactos de software | **Descartar** como servicio; **estudiar** su forma de consulta |
| Tessera | Registro por teselas | Apache-2.0 **V** | Almacenes GCP, AWS y POSIX **V**; sin Postgres | Ajeno al stack | **Vigilar** |
| OpenTimestamps | Ancla en Bitcoin | LGPL-3.0 **V** (cliente y biblioteca JS) | Verificar exige nodo Bitcoin **V**; cliente Python 0.8.0 del 27-10-2026 **V** | Revisión legal por LGPL; verificación impracticable para terceros | **Vigilar** como ancla opcional |
| in-toto (atestaciones) | Pasos firmados por responsables autorizados | Apache-2.0 **V** (LICENSE leído) | Python 3.1.0, 25-04-2026 **V** | Orientado a cadenas de software | **Vigilar** como referencia de formato |

## 5. Firma y sellado de PDF, PAdES (familia 4)

Las actas se generan con pdfmake, que ya está adoptado en el catálogo con licencia MIT **V**. Pero generar un PDF no lo firma. La firma con sello de tiempo requiere otra pieza, y ahí hay tres candidatas con licencias permisivas. La primera es la familia `@signpdf` de Node, que es MIT **V** (LICENSE del repositorio `vbuch/node-signpdf`). Su versión 4.1.0 se publicó el 28 de noviembre de 2026 en los paquetes separados **V**, y la versión anterior `node-signpdf` 3.0.0 es de 9 de octubre de 2023 **V**. Su ejemplo usa `node-forge`, con la doble licencia que ya se comentó.

La segunda es `pyHanko`, con licencia MIT **V**. Su README declara soporte de sellos RFC 3161 y perfiles PAdES B-B, B-T, B-LT y B-LTA **V**, además de validación de firmas **V**. Su versión 0.38.2 se publicó el 19 de noviembre de 2026 **V**. Es la herramienta más completa de las leídas, pero necesita un servicio Python aparte en la arquitectura de OpskrOn, que hoy es TypeScript y Supabase. Su uso más claro es como verificador de referencia y como generador de pruebas.

La tercera es EU DSS, la biblioteca de la Comisión Europea para firmas y validación. Su licencia es LGPL-2.1 **V** (archivo LICENSE leído), y su repositorio de demostraciones, `esig/dss-demonstrations`, también es LGPL-2.1 **V**. Sus README no se leyeron en detalle sobre PAdES y sellado, y la versión actual no consta en lo leído **NV**. Su demostración pública está en `ec.europa.eu`, dominio que no respondió en el sondeo **V**, así que el verificador oficial de la Comisión no se ha leído. La LGPL exige revisión legal antes de integrarla. Su uso previsto es como herramienta externa de contraste, sin incorporar su código al producto.

Un punto de diseño que no sale de las fuentes y que exige revisión jurídica: una firma PAdES hecha con un certificado propio del tenant no equivale a una firma electrónica cualificada eIDAS. El valor de la firma depende del certificado y del prestador que lo emite **NV**. Esto se suma a la pregunta de la sección 3.

**Tabla 4. Firma y sellado de PDF**

| Pieza | Qué aporta | Licencia | Versión y fecha | Riesgo | Decisión |
|---|---|---|---|---|---|
| pdfmake | Generación de actas | MIT **V** (LICENSE leído) | Ya en el catálogo | No firma | **Adoptar** (sin cambio) |
| `@signpdf` (familia) | Firma PAdES en Node | MIT **V** (LICENSE leído) | 4.1.0, 28-11-2026 **V** | Depende de `node-forge` **V**; sellado B-T por probar **NV** | **Adaptar** tras prueba |
| pyHanko | Firma, sellado PAdES B-B a B-LTA y validación | MIT **V** (LICENSE leído) | 0.38.2, 19-11-2026 **V** | Servicio Python aparte | **Adoptar** como verificador y generador de pruebas |
| pdf-lib | Crear y editar PDF | MIT **V** (LICENSE.md leído) | 1.17.1, 06-11-2021 **V** | Sin actualizar desde 2021 **V** | **Vigilar** |
| EU DSS | Firma y validación de referencia de la UE | LGPL-2.1 **V** | Versión NV | Revisión legal de la LGPL | **Vigilar**; usar solo como herramienta externa de contraste |
| Demostración de DSS | Verificador web de la Comisión | LGPL-2.1 **V** (repositorio `esig/dss-demonstrations`) | Servicio en `ec.europa.eu`, bloqueado **V** | No leído en vivo | **Vigilar**; leer el 30-11-2026 |

## 6. Formatos de paquete verificable y prueba exportable (familia 5)

Un tercero debe poder comprobar la evidencia sin cuenta de OpskrOn. Eso exige tres cosas: un formato abierto y documentado, las pruebas criptográficas dentro del paquete y una vía de verificación que no dependa de OpskrOn. Los proyectos leídos aportan piezas de esa idea, pero ninguno resuelve el libro de OpskrOn entero.

`openssl ts` es la vía de verificación más sencilla para un tercero, porque cualquiera con OpenSSL puede comprobar un sello RFC 3161 con la cadena de la autoridad **V** (el código de `apps/ts.c` está en el repositorio). `rfc3161-client` y `pyHanko` son una segunda implementación independiente, que permite contrastar resultados, como hace el informe 1.2 con la segunda implementación en Node. El formato del paquete encaja con las ideas de in-toto y de los paquetes de Sigstore: el contenido, las pruebas y las firmas viajan juntos con instrucciones de verificación. Las definiciones de mensajes de Sigstore en protobuf son Apache-2.0 **V** (leídas en `sigstore/protobuf-specs`), y `sigstore-js` 5.0.1 también es Apache-2.0 **V**. C2PA ofrece manifiestos firmados con sellos para medios; `c2pa-rs` se publica bajo MIT o Apache-2.0 a elegir **V** y `c2pa-node` bajo MIT **V**. Su uso natural son imágenes y vídeo, no eventos de fichaje, así que se vigila.

La decisión que se propone es construir el formato del paquete y su verificador de referencia, y usar herramientas abiertas para comprobarlo. El paquete contendría el evento y su posición en la cadena, la prueba de Merkle del lote, la cabecera publicada, el sello RFC 3161 en DER y los certificados de la autoridad, junto con instrucciones para comprobarlo con `openssl ts` y con un segundo verificador. El verificador de referencia se publicaría bajo licencia permisiva. El riesgo principal es el mismo que señala el informe 1.2: el contrato del evento no cambia sin una versión nueva, así que el formato del paquete debe versionarse desde el primer día.

**Tabla 5. Formatos y verificación independiente**

| Pieza | Qué aporta | Licencia | Estado verificado | Riesgo | Decisión |
|---|---|---|---|---|---|
| `openssl ts -verify` | Verificación de sellos por un tercero | Apache-2.0 **V** | Código presente **V** | Exige cadena de la autoridad | **Adoptar** como vía de verificación externa |
| Paquete propio (formato y verificador) | Evidencia completa con instrucciones | Por definir | No existe | Versionado del formato | **Construir** sobre las piezas de esta tabla |
| Sigstore (protobuf y sigstore-js) | Mensajes y cliente de un formato firmado | Apache-2.0 **V** | Leídos en `sigstore/protobuf-specs` y `sigstore-js` **V** | Ajeno a sellos de OpskrOn | **Vigilar** como referencia de formato |
| in-toto | Atestaciones con actores autorizados | Apache-2.0 **V** | Python 3.1.0 **V** | Orientado a software | **Vigilar** |
| C2PA (`c2pa-rs`, `c2pa-node`) | Manifiestos firmados con sellos para medios | MIT o Apache-2.0 **V**; `c2pa-node` MIT **V** | Estado de mantenimiento **NV** | Encaja poco con eventos | **Vigilar** |
| OpenTimestamps | Verificación con Bitcoin | LGPL-3.0 **V** | Nodo local necesario **V** | Inviable para un tercero común | **Vigilar** |

## 7. Decisiones propuestas, riesgos y esfuerzo que se evita

La decisión principal es no construir un cliente RFC 3161 completo desde cero ni un verificador de firmas PDF desde cero. La pila propuesta reúne piezas permisivas, con dos excepciones: `node-forge` tiene doble licencia y EU DSS es LGPL. Se propone adoptar `openssl ts` y `pyHanko` como herramientas de prueba y de verificación externa, adaptar `pkijs` con `asn1js` y `@peculiar/asn1-tsp` para pedir el sello desde la Edge Function, adaptar `@signpdf` para firmar las actas tras probar el sellado B-T, y construir el formato del paquete y su verificador de referencia. Se descarta el nombre `timestamp-authority`, Trillian, Rekor como servicio y `node-forge` como cliente de sello. Se vigilan FreeTSA, los prestadores cualificados, DigiCert, Sectigo, OpenTimestamps, Tessera, in-toto, Sigstore y C2PA.

El catálogo de reutilización debe corregirse en dos puntos. El sellado de tiempo figura como «Adoptar» con FreeTSA, y esta lectura no lo permite: FreeTSA queda pendiente de sus condiciones. Y el catálogo no recoge la firma PAdES, que hoy no tiene pieza asignada.

Los riesgos que quedan son cuatro. Primero, las condiciones y la disponibilidad de los prestadores no se han leído. Segundo, la licencia de `@peculiar/asn1-tsp` no se ha leído, y la de EU DSS y OpenTimestamps es LGPL, que requiere revisión legal. Tercero, el valor probatorio de un sello gratuito, de un sello cualificado y de una firma PAdES con certificado propio no está establecido por ninguna fuente leída **NV**, y corresponde a un abogado. Cuarto, Deno no se ha probado con el conjunto de Peculiar **NV**.

Esfuerzo que evita **NV**: escribir desde cero el cliente RFC 3161, su verificación y la firma PAdES se estima en varias semanas de trabajo y de pruebas. Esa cifra es una estimación sin verificar. Usar las piezas de esta nota reduce ese trabajo a la lógica propia del libro, la petición del sello y el formato del paquete.

## 8. Fuentes leídas hoy

Licencias leídas en el archivo LICENSE: `raw.githubusercontent.com/PeculiarVentures/PKI.js/master/LICENSE`, `.../PeculiarVentures/ASN1.js/master/LICENSE`, `.../PeculiarVentures/x509/master/LICENSE`, `.../digitalbazaar/forge/main/LICENSE`, `.../trbs/rfc3161ng/master/LICENSE`, `.../openssl/openssl/master/LICENSE.txt`, `.../opentimestamps/opentimestamps-client/master/LICENSE`, `.../sigstore/rekor/main/LICENSE`, `.../sigstore/cosign/main/LICENSE`, `.../google/trillian/master/LICENSE`, `.../transparency-dev/tessera/main/LICENSE`, `.../google/certificate-transparency-go/master/LICENSE`, `.../in-toto/attestation/main/LICENSE`, `.../in-toto/in-toto/master/LICENSE`, `.../Hopding/pdf-lib/master/LICENSE.md`, `.../vbuch/node-signpdf/master/LICENSE`, `.../MatthiasValvekens/pyHanko/master/LICENSE`, `.../esig/dss/master/LICENSE`, `.../esig/dss-demonstrations/master/LICENSE.txt`, `.../sigstore/protobuf-specs/main/LICENSE`, `.../bpampuch/pdfmake/master/LICENSE`, `.../trailofbits/rfc3161-client/main/LICENSE`, `.../sigstore/sigstore-python/main/LICENSE`, `.../sigstore/sigstore-js/main/LICENSE`, `.../contentauth/c2pa-rs/main/LICENSE-MIT` y `LICENSE-APACHE`, `.../contentauth/c2pa-node-v2/main/LICENSE` y `.../contentauth/c2pa-node/main/LICENSE`.

READMEs leídos: `trailofbits/rfc3161-client`, `trbs/rfc3161ng` (README.rst), `google/trillian`, `transparency-dev/tessera`, `sigstore/rekor`, `google/certificate-transparency-go`, `opentimestamps/opentimestamps-client`, `esig/dss`, `esig/dss-demonstrations`, `MatthiasValvekens/pyHanko`, `vbuch/node-signpdf`, `Hopding/pdf-lib`, `in-toto/in-toto`, `sigstore/protobuf-specs`, `openssl/openssl` (presencia de `crypto/ts/ts_rsp_verify.c`, `apps/ts.c` y `crypto/ts/ts_req_utils.c`).

Registros: `registry.npmjs.org` para `pkijs`, `asn1js`, `@peculiar/x509`, `@peculiar/asn1-tsp`, `node-forge`, `timestamp-authority` (404), `pdf-lib`, `node-signpdf`, `@signpdf/signpdf`, `@signpdf/signer-p12`, `@signpdf/placeholder-plain`, `sigstore`, `@sigstore/sign`, `@sigstore/bundle`, `@contentauth/c2pa-node`, `javascript-opentimestamps`, `opentimestamps`, `aes-cmac`, `pdfjs-dist`. `pypi.org` para `rfc3161ng`, `rfc3161-client`, `pyhanko`, `pyscard`, `asn1crypto`, `in-toto`, `sigstore`, `opentimestamps-client`, `python-opentimestamps`, `pypdf`, `cryptography`, y `timestamp-authority` (404).

Bloqueados por el proxy o sin respuesta: `freetsa.org`, `digicert.com`, `timestamp.digicert.com`, `sectigo.com`, `timestamp.sectigo.com`, `fnmt.es`, `camerfirma.com`, `lleida.net`, `signaturit.com`, `namirial.com`, `rfc-editor.org`, `opentimestamps.org`, `ec.europa.eu`.

## 9. Lo que queda por leer

Se reintenta el 30 de noviembre de 2026, si el proxy permite esos dominios, y se decide con lo leído:

1. Condiciones de uso, disponibilidad y política de FreeTSA en `freetsa.org`, incluida su cadena de certificados.
2. Documentación de API y precios de los sellos de DigiCert y de Sectigo, incluido el punto cualificado.
3. Servicios de sellado y firma de FNMT, Camerfirma, Lleida.net, Signaturit y Namirial, con su API, su precio y su inclusión en la lista de confianza de la UE.
4. La lista de confianza de la Comisión (`eu-lotl.xml`) para confirmar qué prestadores tienen un servicio de sellado cualificado.
5. El demostrador de la Comisión (`webapp-demo/validation`) y la versión vigente de EU DSS.
6. El texto de RFC 3161 y de RFC 9162 en `rfc-editor.org`.
7. La licencia real de `@peculiar/asn1-tsp`, leyendo el repositorio donde se publica.
8. La versión vigente de OpenTimestamps en su sitio oficial.

Pendientes que no dependen del proxy: una prueba del cliente `pkijs` con `asn1js` y `@peculiar/asn1-tsp` dentro de Deno, una prueba de `@signpdf` con sello B-T, y la comprobación del sello con `openssl ts` y con `rfc3161-client` sobre el mismo lote. Y una consulta a abogado sobre el valor de un sello gratuito, de un sello cualificado y de una firma PAdES con certificado propio, que está prevista en las consultas previas al piloto.
