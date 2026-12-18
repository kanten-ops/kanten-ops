# Descubrimiento B: sincronización sin conexión, PWA, NFC y registro verificable

Fecha de la investigación: 2026-11-21. Confianza: **[V]** leído en la fuente ahora (LICENSE, README, registro npm, documentación), **[R]** fuente secundaria o resultado de búsqueda, **[NV]** no verificado o estimación. Limitaciones de acceso en esta sesión: la API de GitHub (api.github.com) quedó bloqueada, así que no pude leer fechas de último commit ni estrellas; uso en su lugar la fecha de última publicación en npm o PyPI y los LICENSE leídos desde raw.githubusercontent.com. Los sitios de producto (powersync.com, dexie.org, electric-sql.com) no respondieron a curl, de modo que precios y afirmaciones de producto son [R] salvo que se indique.

---

## PARTE 1. Motores de sincronización offline-first

### 1.1 Tabla comparativa

| Candidato | Qué resuelve | Licencia (cómo se verificó) | Última publicación | Conflictos y cola de subida | PWA o nativo | Coste | Veredicto |
|---|---|---|---|---|---|---|---|
| **PowerSync** ([powersync-js](https://github.com/powersync-ja/powersync-js), [powersync-service](https://github.com/powersync-ja/powersync-service)) | SQLite local sincronizado con Postgres mediante replicación lógica. Integración oficial con Supabase | Clientes Apache-2.0 [V: LICENSE y registro npm de @powersync/web 2.7.0]. Servicio: el LICENSE y package.json de `powersync-service` en la rama main dicen Apache-2.0 [V]; las páginas de licencias de PowerSync todavía mencionan FSL y una nota de versión (v1.28.3) dice que pasó a Apache-2.0 [R]. Conclusión: el propio repositorio ya es Apache-2.0 | @powersync/web 2026-11-09; service-core 2026-11-18 [V] | Cola de subida local (tabla de operaciones CRUD) que el cliente vacía con tu función `uploadData()` hacia Supabase; la resolución de conflictos la decides tú en el servidor [R]. Las reglas de descarga (sync rules o sync streams) no se aplican a lo que se sube, por lo que la seguridad de escritura sigue en tu RLS [R] | Web con SQLite en WebAssembly sobre OPFS o IndexedDB. Para Safari en iOS la documentación recomienda `OPFSCoopSyncVFS`, y avisa de que Safari a veces no libera bloqueos tras recargar y la base puede no abrirse [V, documentación leída por Context7]. OPFS puede fallar en navegación privada [V] | Open Edition gratis autoalojada. Nube: plan Pro de pago por uso; un agregador cita 49 USD al mes [R, contradice la página oficial, que no da cifra] | **ADOPTAR en un spike** (ver sección 1.3) |
| **ElectricSQL** + TanStack DB ([electric](https://github.com/electric-sql/electric)) | Solo lectura: sincroniza "shapes" de Postgres hacia el cliente en tiempo real | Apache-2.0 [V: LICENSE de electric; @electric-sql/client 1.5.28 Apache-2.0] | client 2026-09-09; pglite 2026-11-19 [V] | Las escrituras las resuelve otra pieza: TanStack DB con transacciones optimistas y un paquete de transacciones offline (marzo 2026). Una RFC de TanStack admite que sin soporte offline de primera clase se pierden datos o hay que construir persistencia y reintentos propios [R] | Web nativo (no necesita SQLite) | Núcleo gratis; nube de pago [NV precio] | **VIGILAR**. Útil para bajar manuales y rutas, no resuelve la cola de eventos |
| **RxDB** ([rxdb](https://github.com/pubkey/rxdb)) | Base NoSQL reactiva con replicación; hay plugin de replicación para Supabase | Núcleo Apache-2.0 [V: package.json y LICENSE.txt]. Almacenamiento OPFS, SQLite y plugin de cifrado: premium de pago [R: rxdb.info/premium] | 17.6.0, 2026-10-05 [V] | Protocolo de replicación con cola y resolución de conflictos configurable por colección [R]. Replicación con Supabase vía PostgREST y Realtime [R] | Web nativo con almacenamiento Dexie/IndexedDB gratuito | Premium desde unos 99 USD al mes facturado anualmente [R, tercero sin confirmar] | **VIGILAR**. Núcleo válido, pero lo que queremos (OPFS, cifrado) está tras pago |
| **Dexie** ([Dexie.js](https://github.com/dexie/Dexie.js)) | Envoltorio ligero de IndexedDB. Sin sincronización propia | Apache-2.0 [V: registro npm 4.4.7; LICENSE leído, HTTP 200] | 2026-10-19 [V] | No incluye cola ni sync: la cola sería propia | Web nativo, muy usado | Gratis | **ADOPTAR solo si se construye cola propia** |
| **Dexie Cloud** | Sincronización y autenticación alojadas por Dexie | Addon Apache-2.0 [V: dexie-cloud-addon 4.4.16]. El servidor es privado y la licencia de servidor es de uso interno de la empresa compradora: alojar a terceros como inquilinos exige una licencia por empresa [R] | 2026-10-19 [V] | Sincronización con su propio backend, no Postgres de Supabase | Web | 0,12 USD por usuario y mes, mínimo 25 puestos [R, páginas de Dexie contradictorias] | **DESCARTAR**: duplica el backend y rompe el modelo multi-tenant con RLS |
| **WatermelonDB** ([WatermelonDB](https://github.com/Nozbe/WatermelonDB)) | ORM reactivo sobre SQLite para React Native; en web usa LokiJS | MIT [V: registro npm] | 0.28.0, 2025-04-07 [V] | Protocolo pull/push propio con marcas de tiempo; el backend lo implementas tú | Nativo con SQLite; web con adaptador Loki, sin mantenimiento según el plan [R] | Gratis | **VIGILAR** solo si se decide contenedor nativo |
| **Zero** de Rocicorp ([mono](https://github.com/rocicorp/mono)) | Consultas sincronizadas contra Postgres, muy rápido | Apache-2.0 [V: LICENSE de mono y registro npm @rocicorp/zero 1.12.0] | 2026-11-12 [V] | Según su documentación solo lectura sin conexión; las escrituras exigen servidor [R] | Web | Gratis; autoalojar el servicio zero-cache | **DESCARTAR** para fichajes: no cubre escritura offline |
| **Replicache** | Predecesor de Zero | Licencia apuntada a roci.dev/terms, no es SPDX [V: registro npm] | 15.3.0, 2025-07-02 [V] | Mutadores con reejecución | Web | Mantenimiento | **DESCARTAR**: sustituido por Zero |
| **TinyBase** ([tinybase](https://github.com/tinyplex/tinybase)) | Almacén reactivo pequeño con sincronización CRDT | MIT [V: npm 10.1.0] | 2026-11-12 [V] | CRDT propio, sin integración de Postgres [NV] | Web | Gratis | **VIGILAR**. No encaja con Postgres |
| **Automerge** | CRDT genérico | MIT [V: @automerge/automerge 3.5.0] | 2026-09-16 [V] | Fusión CRDT automática | Web | Gratis | **DESCARTAR**: nuestros eventos son de solo inserción, no se fusionan |

### 1.2 Hechos que condicionan la decisión

1. Nuestros eventos de fichaje son de solo inserción con idempotencia por `event_id`. No hay edición concurrente de la misma fila, así que no necesitamos CRDT ni resolución de conflictos sofisticada. Esa necesidad solo aparece en datos editables (órdenes, turnos, cuadrantes).
2. PowerSync gestiona justo lo difícil que no queremos escribir: SQLite en navegador con OPFS, multi-pestaña, subida transaccional con reintentos y descarga por reglas. Su `uploadData()` llama a Supabase con el cliente normal, de modo que las políticas RLS siguen decidiendo qué se acepta [R].
3. Riesgo concreto en iPhone: el propio PowerSync documenta bloqueos de Safari al recargar con OPFS [V]. El spike debe probarse en un iPhone real.
4. Expulsión de almacenamiento en iOS: la tapa de 7 días sobre almacenamiento escribible por script se aplica a Safari y no a la PWA añadida a la pantalla de inicio, que cuenta sus propios días de uso [R: WebKit]. Desde iOS 17 la cuota de una PWA instalada iguala a la del navegador [R]. Quedan dudas sobre cookies (errores abiertos de WebKit) [R]. Mitigación: pedir `navigator.storage.persist()`, subir pronto y mostrar el estado "pendiente de subir".
5. PowerSync no cifra la base local por defecto con una clave nuestra; el cifrado de eventos pendientes habría que añadirlo por encima [NV].

---

## PARTE 2. NFC: lectura web, verificación SDM/SUN y configuración de etiquetas

### 2.1 Hechos de plataforma

| Hecho | Fuente | Confianza |
|---|---|---|
| Web NFC (`NDEFReader`) solo funciona en Chrome para Android, requiere HTTPS y un gesto del usuario, y se limita a NDEF: no hay acceso de bajo nivel (ISO-DEP, NFC-A) ni emulación de tarjeta. Safari en iOS no lo soporta en ninguna versión listada | developer.chrome.com y caniuse (resultados de búsqueda) | [R] |
| Una NTAG 424 DNA con SUN no escribe en cada toque: al leerla refleja (mirroring) sobre los marcadores de una plantilla NDEF el UID y el contador, en claro o cifrados según la configuración, y un CMAC truncado a 8 bytes. Solo persiste el contador. Web NFC puede leer ese registro NDEF, por lo que **la lectura funciona sin red** en Android. En iPhone el toque abre la URL en el navegador | AN12196 Rev. 2.0 p.6 y p.8 y hoja técnica NT4H2421Gx Rev. 3.0 p.12, p.34 y p.36, leídas completas el 21-11-2026 (ver `docs/descubrimiento/FUENTES_NXP.md`). Lo de Web NFC y iPhone sale de la guía de Chrome | [V] |
| Web NFC no puede autenticarse contra la etiqueta, ni escribirla con claves propias. La personalización (cambiar claves, activar SUN) usa comandos APDU nativos | Limitación de NDEF-only en Chrome | [R] |
| Consecuencia de diseño: la verificación del CMAC exige la clave AES de la etiqueta. Guardarla en el móvil sería un riesgo. Por tanto **el servidor verifica al sincronizar** y el móvil solo guarda el mensaje crudo, tal como ya recoge el documento de modelo, sección 2.7. NXP recomienda no guardar claves en el dispositivo NFC y custodiar la clave o clave maestra en un HSM del backend; validar sin servidor exige un elemento seguro o un SAM | AN12196 p.49 (§8.1) y p.50 (§8.2) | [V] |

### 2.2 Verificación SDM/SUN (servidor)

| Candidato | Lenguaje | Licencia (verificada) | Actividad | Encaje y riesgos | Veredicto |
|---|---|---|---|---|---|
| [hamza-arshad/ntag424-dna-verify](https://github.com/hamza-arshad/ntag424-dna-verify) | Node.js, sin dependencias | Apache-2.0 [V: LICENSE] | Fecha no leída (sin API de GitHub). No aparece en el registro npm bajo ese nombre [V], así que se usaría como código de referencia o copia | Descifra PICCData, valida CMAC y detecta repetición por contador. Dice estar probado en producción, sin evidencia independiente. Hay que portarlo a Deno o Node en Edge Functions | **ADAPTAR** como referencia de la implementación y de las pruebas |
| [nfc-developer/sdm-backend](https://github.com/nfc-developer/sdm-backend) | Python Flask | MIT [V] | README apunta a la nota AN12196; las búsquedas indican que lleva años sin cambios [R] | Ejemplo canónico, útil para cruzar resultados y como segundo vector de prueba | **ADAPTAR** (referencia) |
| [johnnyb/ntag424-java](https://github.com/johnnyb/ntag424-java) y su decodificador [nfc-sun-decoder](https://github.com/johnnyb/nfc-sun-decoder) | Java | MIT [V: ntag424-java] ; decodificador no leído [NV] | El autor avisa de que la API es inestable y se basa en la hoja de datos NT4H2421Gx [V] | Cubre también modo LRP (AN12321). Solo útil si hubiera servicio Java | **VIGILAR** |
| [AndroidCrypto/Ntag424SdmFeature](https://github.com/AndroidCrypto/Ntag424SdmFeature) | Java/Android | MIT [V, rama master] | Ejemplo de app, derivado de la biblioteca anterior [R] | Útil si más adelante hay contenedor nativo Android que lea y configure sin Web NFC | **VIGILAR** |
| Bergblau/[pylibsdm](https://codeberg.org/Bergblau/pylibsdm) | Python | Apache-2.0 [V: metadatos PyPI] | Solo una versión `1.0.0a0.dev2` de 2023-07-02 [V]: alfa abandonada | Descifra y valida y también aprovisiona | **VIGILAR** (sirve como lectura de la lógica) |
| crate `ntag424` (Rust) y `barnettlynn/nfctools` (Go) | Rust, Go | No pude leer la licencia: docs.rs y crates.io no respondieron [NV] | Crate en versión 0.1.0 [R] | No hay biblioteca Go confirmada que verifique SDM | **VIGILAR** |
| npm `ntag424` ([nikeee/node-ntag424](https://github.com/nikeee/node-ntag424)) | Node.js | **AGPL-3.0** [V: LICENSE y registro npm] | 0.3.10, 2026-09-01 [V] | **No incorporar su código.** Un SaaS que lo enlace quedaría obligado a publicar su código fuente completo | **DESCARTAR (AGPL)** |
| [Just-Ipavon/Sphragis](https://github.com/Just-Ipavon/Sphragis) | Python | **GPL-3.0** [V: LICENSE] | Validado contra vectores oficiales según su README [R] | Copyleft fuerte. Solo se puede leer para aprender | **DESCARTAR (GPL)** |

**Conclusión del bloque.** No existe una biblioteca madura, auditada y con licencia permisiva que podamos adoptar sin más. Sí hay dos implementaciones permisivas (Apache y MIT) para contrastar resultados y los vectores de prueba de las notas de aplicación AN12196 y AN10922 de NXP (la hoja técnica NT4H2421Gx no trae ninguno). La verificación completa son unas decenas de líneas: derivar claves por etiqueta, descifrar PICCData con AES, calcular CMAC según AN12196 y comparar el contador. El trabajo real es el modelo de claves (clave maestra, diversificación por UID, rotación) y las pruebas.
Para el CMAC en Edge Functions (Deno), Web Crypto no ofrece CMAC. Opciones con licencia permisiva verificadas: `@noble/ciphers` 2.4.0 MIT [V] (si incluye CMAC es [NV], comprobar en su documentación) y `aes-cmac` 4.0.0 MIT, publicado 2025-05-21 [V]. Evitar `node-aes-cmac` (0.1.1, 2014 [V]).

### 2.3 Configuración de etiquetas con lector PC/SC

| Candidato | Qué resuelve | Licencia (verificada) | Última publicación | Encaje y riesgos | Veredicto |
|---|---|---|---|---|---|
| [lucia-malickova/ntag424-pcsc](https://github.com/lucia-malickova/ntag424-pcsc) | Script Python que escribe la URL, activa SUN con claves propias y verifica; modo por lotes con lector USB (ACS ACR1252U) | MIT [V: LICENSE] | Versión 0.1 beta, copyright 2026 [V] | Es justo la herramienta del dueño. Pero es muy nuevo, de una empresa pequeña y solo probado contra un simulador, según su propio README ("las pruebas con etiquetas reales siguen en curso") [V]. Depende de `pyscard` y `cryptography` | **ADAPTAR** como base, tras probar con etiquetas y lector reales y revisar el código línea a línea |
| [pyscard](https://github.com/LudovicRousseau/pyscard) | Acceso Python a lectores PC/SC | LGPL-2.1 [V: LICENSE] | 2.3.2, 2026-10-27 [V] | Usarlo como dependencia dinámica de una herramienta de escritorio interna es compatible con LGPL; no modificarlo ni copiar su código | **ADOPTAR** (dependencia) |
| [nfc-pcsc](https://github.com/pokusew/nfc-pcsc) | Node.js sobre PC/SC | MIT [V: registro npm; LICENSE no existe en la rama probada] | 0.8.1, **2021-02-18** [V] | Sin publicaciones desde 2021. Su dependencia `@pokusew/pcsclite` es de 2020 [V] (ISC). Envejecido en Node moderno [NV] | **VIGILAR / evitar** frente a pyscard |
| [libnfc](https://github.com/nfc-tools/libnfc) | Biblioteca C para lectores NFC | LGPL-3.0 [V: COPYING] | No leída [NV] | No habla bien con APDU de NTAG 424 en lectores PC/SC corrientes y es más difícil de instalar | **DESCARTAR** para este caso |
| NFC Developer App (nfcdeveloper.com) | App móvil para configurar etiquetas, citada por sdm-backend | No verificada [NV] | [NV] | Podría servir como alternativa sin código para un piloto pequeño | **VIGILAR** |

**Riesgo operativo.** Antes de comprar lectores en cantidad, probar que el modelo exacto admite los comandos de autenticación de NTAG 424 DNA (secuencia AuthenticateEV2First y cifrado de comandos). Un lector USB compatible cuesta unas decenas de euros [NV].

---

## PARTE 3. PWA, cifrado local, passkeys y QR rotativo

| Candidato | Qué resuelve | Licencia (verificada) | Última publicación | Encaje y riesgos | Veredicto |
|---|---|---|---|---|---|
| [Serwist](https://github.com/serwist/serwist) (`@serwist/next` 9.5.15) | Service worker y precaché para Next.js, sucesor mantenido de la integración de Workbox | MIT [V: registro npm] | 2026-11-17 [V]; requiere Next >= 14 [V] | Mantenimiento activo. La compatibilidad con la versión concreta de Next que usemos y con el bundler es [NV]: probar en el esqueleto | **ADOPTAR** |
| [Workbox](https://github.com/GoogleChrome/workbox) (7.4.1) | Biblioteca de service workers de Google | MIT [V] | 2026-05-04 [V] | Válida, pero sin integración propia para App Router de Next. Serwist se apoya en ella | **VIGILAR** (alternativa) |
| WebCrypto con claves no exportables | `crypto.subtle.generateKey` con `extractable: false`, ECDSA P-256 y AES-GCM, guardadas como `CryptoKey` en IndexedDB | Estándar del navegador, sin coste | n/a | La clave no sale del perfil del navegador pero tampoco está ligada a hardware ni tiene atestación; se pierde si el usuario borra los datos del sitio (ya señalado en el plan). Sirve para firmar eventos y cifrar la cola local | **ADOPTAR** (estándar, sin biblioteca) |
| [idb-keyval](https://github.com/jakearchibald/idb-keyval) 6.3.0 | Almacén clave-valor mínimo sobre IndexedDB, útil para guardar `CryptoKey` | Apache-2.0 [V] | 2026-07-08 [V] | Trivial. Con PowerSync o Dexie no hace falta | **VIGILAR** |
| [SimpleWebAuthn](https://github.com/MasterKale/SimpleWebAuthn) (`@simplewebauthn/server` 14.1.0, `browser` 14.0.0) | Registro y verificación de passkeys en servidor y navegador | MIT [V: registro npm] | server 2026-11-06 [V] | Exige Node >= 22 en su campo `engines` [V]; el uso en Deno (Edge Functions de Supabase) es [NV] y debe probarse | **ADOPTAR** si se necesita passkey por fichaje o como segundo factor propio |
| Passkeys de Supabase Auth | Inicio de sesión con passkey integrado (`signInWithPasskey`, `registerPasskey`) | Servicio Supabase | Documentación vigente | La documentación de Supabase lo marca **experimental**, con API que puede cambiar sin aviso y activación explícita en el cliente [V, leída en supabase.com]. Cambiar el identificador del sitio invalida todas las passkeys [V]. Está pensado para iniciar sesión, no para firmar cada fichaje | **VIGILAR** para el inicio de sesión; **ADOPTAR SimpleWebAuthn** si queremos desafíos por evento |
| [otpauth](https://github.com/hectorm/otpauth) 9.6.0 | TOTP y HOTP en JavaScript, para el QR rotativo | MIT [V: registro npm] | 2026-11-02 [V] | Genera y valida códigos de ventana corta en cliente y servidor. Un QR rotativo exige que el terminal que lo muestra tenga reloj fiable o conexión [NV] | **ADOPTAR** |
| speakeasy | TOTP antiguo | MIT [V] | 2.0.0, **2016-01-27** [V] | Abandonado | **DESCARTAR** |

**Límites de almacenamiento y expulsión.** Ver sección 1.2, punto 4. Datos resumidos: las PWA instaladas en iPhone tienen su propio contador de días de uso y desde iOS 17 una cuota igual a la del navegador; `persist()` se concede por heurística, p. ej. si está instalada [R]. Pendiente de probar en dispositivos reales.

---

## PARTE 4. Registro inmutable, sellado de tiempo y colas en Postgres

### 4.1 Tabla de candidatos

| Candidato | Qué resuelve | Licencia (verificada) | Estado | Encaje y riesgos | Veredicto |
|---|---|---|---|---|---|
| **Cadena SHA-256 en SQL con disparadores** | Libro de solo inserción con hash encadenado por tenant, calculado en el servidor | Sin dependencia: `pgcrypto` (viene con Supabase) | Patrón descrito en varios artículos: disparador `BEFORE INSERT` que lee la cola de la cadena, hash = SHA-256(hash anterior, contenido), bloqueo de la fila final o bloqueo consultivo por tenant para evitar carreras, y `REVOKE UPDATE, DELETE` más un disparador que rechaza ambos [R: artículos de DEV, appmaster y otros; no encontré guía oficial de Supabase] | Es lo que pide CLAUDE.md. Límites conocidos: es evidencia de manipulación, no prevención; borrar los eventos más recientes no se detecta sin anclaje externo; el verificador debe ser de confianza; los borrados por RGPD chocan con la inmutabilidad [R] | **ADAPTAR / construir en SQL** |
| Árbol de Merkle por lote + sello externo | Prueba de inclusión de un evento y anclaje periódico de la raíz | Construcción propia (SQL o Edge Function) | Idea ya recogida en el modelo, sección 4 | Una raíz por lote por tenant, sellada con RFC 3161. Las pruebas de inclusión son pocas líneas | **ADAPTAR** (propio) |
| [immudb](https://github.com/codenotary/immudb) | Base de datos inmutable con pruebas criptográficas | **BSL 1.1** (Business Source License) [V: LICENSE]. Uso productivo permitido salvo ofrecerlo a terceros como servicio que compita con las versiones de pago de Codenotary | Activa [NV] | Duplicaría el almacén y rompería el aislamiento por RLS; licencia con restricción para SaaS | **DESCARTAR** |
| [Tessera](https://github.com/transparency-dev/tessera) | Biblioteca Go de logs de transparencia por teselas, sucesora de Trillian | Apache-2.0 [V] | Su README la calificaba como versión **beta** (v0.2.0) y lista controladores para GCP, AWS y sistema de archivos POSIX, **no Postgres** [V] | Pensada para logs públicos grandes. Añadir un servicio Go ajeno al stack, sin soporte Supabase | **VIGILAR** como inspiración |
| [Trillian](https://github.com/google/trillian) | Predecesor de Tessera | Apache-2.0 [V] | En **modo de mantenimiento** según su README [R, búsqueda] | Almacenamiento MySQL | **DESCARTAR** |
| [Sigstore Rekor](https://github.com/sigstore/rekor) y Rekor v2 | Registro de transparencia para firmas de software | Apache-2.0 [V] | Rekor v1 en mantenimiento; Rekor v2 basado en Tessera [R] | Pensado para artefactos de software, no para eventos de fichaje | **DESCARTAR** (inspiración de pruebas de inclusión) |
| [OpenTimestamps](https://github.com/opentimestamps/opentimestamps-client) | Sellado gratuito anclado a Bitcoin | Cliente **LGPL-3.0** [V: LICENSE]; biblioteca JS LGPL-3.0, última publicación 2021-01-29 [V: npm] | Cliente Python activo [NV]; verificar exige un nodo Bitcoin local [V: README] | La prueba tarda horas en consolidarse. Sin valor probatorio cualificado en UE. LGPL permite uso como herramienta externa | **VIGILAR** (segundo ancla opcional) |
| RFC 3161 con FreeTSA | Sello de tiempo estándar gratuito | Servicio gratuito; sus condiciones de uso y su disponibilidad en producción hay que leerlas [R]. Mi sesión no pudo conectar con freetsa.org (proxy rechazó el host) [V] | Operativo según la web [R] | Útil en desarrollo y como respaldo | **ADOPTAR** para pruebas y plan básico, tras revisar condiciones |
| RFC 3161 con DigiCert o Sectigo | Servidor público de sellado de tiempo | Servicios de proveedor; Sectigo tiene un punto distinto para el sellado cualificado eIDAS (`/qualified`) [R] | Sectigo: declaración de prácticas eIDAS v1.1.1 de octubre de 2024 [R] | No hallé precio por sello en ninguna fuente [NV]. Un sello cualificado eIDAS tiene presunción de exactitud en la UE; confirmar con abogado qué valor concreto aporta [NV] | **ADAPTAR** como opción de pago por tenant |
| Utimaco, SSL.com y otros TSP | Sellado cualificado como servicio | Comerciales | Utimaco ofrece prueba de 30 días; SSL.com incluye 2.500 sellos al año con su plan C2PA [R] | Precios [NV] | **VIGILAR** |
| Clientes RFC 3161 en código | Construir la petición y validar la respuesta | [pkijs](https://github.com/PeculiarVentures/PKI.js) 4.0.1 BSD-3-Clause (2026-10-27) [V]; `@peculiar/x509` MIT [V]; o `openssl ts` desde un entorno con OpenSSL [NV] | Activas [V] | El cliente estándar para Deno o Node no está comprobado; se puede lanzar el sellado desde una Edge Function con `pkijs` [NV] | **ADAPTAR** |

### 4.2 Qué reutilizar y qué escribir

- **Reutilizar:** `pgcrypto` y los mecanismos nativos de Postgres (permisos, disparadores) para la cadena, y un servicio estándar RFC 3161 para el anclaje. Ninguna solución lista "para usar" cumple a la vez Postgres con RLS, aislamiento por tenant y licencia compatible con SaaS.
- **Escribir (poco):** una función SQL de inserción que bloquea por tenant, calcula el hash en servidor y rechaza UPDATE y DELETE; una función de verificación de la cadena; una tarea programada que calcula la raíz Merkle del lote y pide el sello.
- **Orden con eventos offline en varios dispositivos:** el modelo ya propone cadena por dispositivo firmada en cliente más cadena global en servidor con el orden de llegada al servidor. Ninguna herramienta lo resuelve por nosotros; es una decisión de diseño.

### 4.3 Colas y tareas en Postgres

| Candidato | Qué resuelve | Licencia (verificada) | Estado | Encaje | Veredicto |
|---|---|---|---|---|---|
| [pgmq](https://github.com/tembo-io/pgmq) / Supabase Queues | Cola de mensajes en Postgres con tiempo de visibilidad, archivo y reintentos | Licencia PostgreSQL [V: LICENSE] | Integrada en Supabase como "Queues"; entrega única dentro de la ventana de visibilidad [V, documentación Supabase] | Por defecto no se expone por la API. Si se expone, hay que activar RLS en las tablas `q_` y conceder permisos a `pgmq_public` [V] | **ADOPTAR** para sellado, informes y avisos |
| [pg_cron](https://github.com/citusdata/pg_cron) | Planificador dentro de Postgres | Licencia permisiva tipo PostgreSQL (copyright Citus Data) [V: LICENSE] | Soportado en Supabase [V] | Con `pg_net` puede invocar Edge Functions. `pg_net` está en beta, admite solo POST JSON y unos 200 peticiones por segundo [V] | **ADOPTAR** |

**Aviso.** La cola offline del cliente (eventos pendientes de subir) no es pgmq: es la cola local del motor de sincronización. pgmq es para trabajo del servidor.

---

## Qué NO deberíamos construir

| Pieza | Por qué no | Qué usar |
|---|---|---|
| Motor propio de SQLite en navegador con OPFS, multi-pestaña y subida transaccional | Es la parte más frágil (bloqueos de Safari, expulsión de datos, pestañas). Ahorro estimado de 2 a 4 semanas de trabajo y pruebas [NV] | PowerSync web, si el spike lo confirma |
| CRDT o resolución de conflictos genérica | Los eventos de fichaje son de solo inserción con `event_id` idempotente; solo los datos editables (órdenes, turnos) necesitan reglas simples | Última escritura gana con control de versión en el servidor |
| Base de datos inmutable aparte (immudb, Trillian, Tessera) | Rompe el aislamiento por RLS, añade un servicio y, en el caso de immudb, una licencia BSL con restricciones para SaaS | Cadena SHA-256 en Postgres más sello RFC 3161 |
| Autoridad de sellado de tiempo propia | El valor probatorio viene de que sea un tercero independiente | FreeTSA para empezar, un TSP cualificado eIDAS de pago como opción |
| Biblioteca criptográfica propia (AES, CMAC, SHA-256, ECDSA) | Riesgo alto y nulo valor diferencial | WebCrypto en el navegador y una biblioteca MIT auditada para CMAC; hay que implementar solo la lógica de SDM, que es corta |
| Servidor de passkeys desde cero | Complejo y propenso a errores | SimpleWebAuthn (MIT) o las passkeys de Supabase Auth cuando salgan de experimental |
| Código copiado de proyectos AGPL o GPL (`ntag424` de npm, Sphragis) | Copyleft: obligaría a abrir el código del SaaS | Leer para aprender y reimplementar desde cero a partir de AN12196 |
| Cola de tareas del servidor | Ya existe y viene en Supabase | pgmq y pg_cron |
| App móvil para configurar etiquetas | El navegador no puede hacerlo | Script de escritorio con lector USB (base: ntag424-pcsc tras revisarlo) |

## Decisiones recomendadas

### 1. Decisión abierta de CLAUDE.md: motor de sincronización o cola propia

**Recomendación: no construir la capa de sincronización a mano. Hacer un spike corto con PowerSync y, si pasa el criterio de salida, adoptarlo. Mantener un plan B con cola propia sobre Dexie.**

Razones, con su base:
- PowerSync tiene clientes y servicio con licencia Apache-2.0 [V], integración oficial con Supabase [R], SDK web con OPFS y soporte documentado para Safari en iOS [V] y publicaciones muy recientes (noviembre de 2026) [V]. Resuelve también la descarga de manuales y rutas, que una cola propia no cubre.
- El riesgo principal no es la licencia sino Safari: la propia documentación admite que la base puede no abrirse tras recargar [V].
- Ninguno de los candidatos con escrituras offline reales resulta mejor: Electric no resuelve escrituras [R], Zero es de solo lectura sin conexión [R], Dexie Cloud trae su propio backend y una licencia de servidor que no encaja con multi-tenant [R], RxDB pone tras pago OPFS y cifrado [R], WatermelonDB solo encaja con contenedor nativo [V fecha, R funcionamiento].
- Patrón recomendado: el cliente escribe en una tabla local de eventos y `uploadData()` llama a una función RPC de Supabase que inserta en el libro (el servidor calcula el hash, comprueba la firma del dispositivo y la clave de idempotencia). Así RLS y la cadena SHA-256 siguen dentro de Postgres. Esto es un diseño por confirmar [NV], no algo probado.

**Spike de 3 días (criterio de salida):**
- Android Chrome, iPhone con PWA instalada y iPhone sin instalar: crear 50 eventos sin red, recargar, cerrar y reabrir, y subir al volver la conexión sin duplicados.
- Dos pestañas abiertas a la vez; borrar datos del sitio; reinicio del teléfono.
- Cifrado de la cola con una clave WebCrypto no exportable y su coste de rendimiento.
- Si falla Safari en el piloto, caer al plan B (cola sobre Dexie, esfuerzo propio estimado de 5 a 8 días y más mantenimiento [NV]) o diferir iPhone a un contenedor nativo.

### 2. Libro inmutable

**Recomendación: implementarlo en SQL con disparadores sobre Postgres, con árbol de Merkle por lote y sello RFC 3161, sin adoptar ninguna base de datos de registro.** Ningún proyecto abierto revisado encaja con Postgres con RLS y licencia compatible con SaaS. Lo que se escribe es pequeño: función de inserción con bloqueo por tenant, rechazo de UPDATE y DELETE, verificador y tarea periódica de sellado. Ahorro de reutilizar `pgcrypto`, pg_cron y pgmq: la infraestructura entera de colas y planificación [NV en días]. Plan comercial: FreeTSA o similar en el plan básico y sello cualificado eIDAS como complemento de pago, con revisión legal de su valor.

### 3. NFC y SDM

- Escribir en OpskrOn el verificador SDM (servidor), contrastándolo contra los vectores de NXP (AN12196 y AN10922; la hoja técnica NT4H2421Gx no trae vectores) y contra las dos implementaciones permisivas (hamza-arshad, Apache-2.0, y sdm-backend, MIT).
- Verificar siempre en el servidor al sincronizar; no llevar claves AES al móvil.
- Condicionantes de NXP para el modelo de claves: con PICCData cifrado la clave SDMMetaRead no se diversifica por UID, porque el servidor no conoce el UID hasta descifrar (AN12196 p.10); se asignan roles a las cinco claves, con la clave 0 solo para la herramienta de alta; se cambian las cinco claves en la provisión (hoja técnica p.14); se guarda una época o versión de clave por etiqueta; y el contador de autenticaciones fallidas bloquea una clave al acumular 1.000 fallos (se restan 10 por cada autenticación correcta) y retrasa las respuestas tras 50 seguidos (AN12196 p.43).
- Herramienta de alta masiva: partir de ntag424-pcsc (MIT, beta) con pyscard, tras una prueba con el lector y las etiquetas reales.
- Prohibir copiar o enlazar `ntag424` de npm (AGPL) y Sphragis (GPL).

### 4. PWA y crypto

Serwist para el service worker, WebCrypto con claves no exportables para firma y cifrado local, `navigator.storage.persist()` en el arranque, SimpleWebAuthn para passkeys por evento y otpauth para el QR rotativo. Las passkeys nativas de Supabase se usan solo para el inicio de sesión y mientras sigan experimentales, bajo vigilancia.

### 5. Colas y tareas

Supabase Queues (pgmq) y pg_cron, con RLS activado en cualquier cola expuesta y sin exponer `postgres` ni `service_role` al cliente [V].

## Dudas por verificar

1. Licencia real del servicio de PowerSync: el repositorio dice Apache-2.0 [V], pero las páginas de licencias del producto todavía citan FSL [R]. Pedir confirmación por escrito antes de depender de él y guardar copia del LICENSE de la versión que se despliegue.
2. Precio actual de PowerSync Pro (el agregador dice 49 USD al mes [R], no confirmado) y límites del plan.
3. Si las tablas de solo inserción de PowerSync cubren nuestro caso (evitar que el cliente actualice o borre filas) y cómo se combinan con una RPC de inserción [NV].
4. Comportamiento exacto de PowerSync en Safari de iPhone con PWA instalada, y de `persist()` en iOS actual.
5. Cifrado de la base local en PowerSync con clave propia [NV].
6. Compatibilidad de Serwist con la versión de Next y el empaquetador elegidos.
7. SimpleWebAuthn en Deno (Edge Functions de Supabase); su campo `engines` pide Node >= 22 [V].
8. CMAC en Deno: `@noble/ciphers` no menciona CMAC en su README [V]; confirmar en su código o usar `aes-cmac` (MIT, 2025) tras revisarlo.
9. Licencia y estado del crate Rust `ntag424` y de la biblioteca Go citada: no pude leerlos (docs.rs y crates.io no respondieron).
10. Fechas de último commit y estrellas de todos los repositorios: no se pudieron leer porque la API de GitHub no estaba habilitada; las fechas dadas son de publicación en npm o PyPI.
11. Condiciones de uso y disponibilidad de FreeTSA (mi sesión no pudo conectar) y precios por sello de Sectigo, DigiCert, Utimaco y SSL.com; valor probatorio real del sello cualificado, a confirmar con abogado.
12. Si el lector USB elegido soporta los comandos de NTAG 424 DNA, y si ntag424-pcsc funciona con etiquetas reales (su propio README dice que las pruebas con hardware están en curso).
13. Modelo de claves de las etiquetas (clave maestra, diversificación por UID, rotación y sustitución de etiquetas), con los condicionantes de NXP de la recomendación 3.
14. Orden de la cadena global con eventos de varios dispositivos y política de cuarentena por antigüedad: decisión de diseño pendiente, no de herramienta.
15. Licencias de PostGIS (GPLv2) ya señaladas en el plan: no tocadas en este informe.
