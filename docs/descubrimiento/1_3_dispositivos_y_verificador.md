# Descubrimiento de la subetapa 1.3: dispositivos, verificador SDM y provisión

Fecha: 2026-11-28. Cumple la regla «Descubrimiento antes de construir» (CLAUDE.md, sección 9) para la subetapa 1.3 de `docs/PLAN_FASE_1.md`. Marcas: **V** leído en la fuente durante esta sesión, **R** fuente secundaria o recordado sin releer, **NV** sin verificar. Toda estimación de esfuerzo es NV.

Esta nota parte de lo que ya dicen `CATALOGO_REUTILIZACION.md`, `B_offline_nfc_ledger.md` y `FUENTES_NXP.md`, y no repite la búsqueda general. Añade tres cosas que esos documentos no tenían: la licencia releída del archivo LICENSE de cada candidato, una lectura del código de los dos verificadores permisivos que corrige el plan, y varias comprobaciones ejecutadas hoy que no necesitan hardware.

## 1. Cómo se leyó y qué quedó fuera

La API de GitHub no estaba habilitada para esta sesión, de modo que `gh api` fue rechazado. Cada LICENSE se descargó con `curl` desde `raw.githubusercontent.com` y se leyó su cabecera, lo que cuenta como lectura en la fuente [V]. No hay fechas de último commit ni estrellas, igual que en el informe B. Las versiones de paquetes salen de los registros de npm y PyPI [V].

El host `www.nxp.com` devolvió HTTP 403 desde el proxy de la sesión, así que AN12196 y AN10922 no se pudieron releer hoy. Las páginas y los datos de esos documentos se toman de `FUENTES_NXP.md`, que los leyó el 2026-11-21, y del plan de pruebas del modelo C en `docs/paquetes/modelo_c/fuentes_editables/03_plan_pruebas.md`, prueba C-B-09. Donde hoy se reprodujo un vector, el valor esperado procede de esas notas o del README de un proyecto, y se indica.

Tampoco se pudo leer `nfcdeveloper.com` (sin respuesta) ni las condiciones de TapLinx más allá de un fragmento de búsqueda.

## 2. Dónde engancha el libro ya construido

Se leyó `supabase/migrations/20261127000100_libro_inmutable.sql` solo para ubicar los tres puntos de enganche de la 1.3.

1. **Firma del dispositivo.** `ledger.evento` guarda `firma`, `firma_alg` (`ecdsa-p256-sha256` o `ed25519`) y `firma_verificada`, que hoy vale siempre falso. La función interna `ledger.ingerir(p_tenant, p_contenido, p_firma, p_firma_alg, p_firma_verificada, p_actor)` ya acepta el indicador, y la función de la API `ledger.ingerir_evento` lo fija en falso. `ledger.hash_dispositivo(contenido)` es SHA-256 del texto UTF-8 de `contenido`. Por tanto el dispositivo firma con ECDSA y SHA-256 los bytes exactos de `contenido`, y verificar esa firma equivale a verificarla sobre `hash_dispositivo`. El texto debe conservarse tal como llegó, sin reserializar.
2. **Identidad del dispositivo.** El evento ya declara `device_id`, `device_seq` y `device_prev_hash`, y la ingestión registra bifurcaciones y huecos en la cadena del dispositivo, pero no existe ninguna tabla de dispositivos [V, búsqueda en las dos migraciones]. El informe de 1.2 lo dice: la identidad de dispositivo, el límite de ritmo por dispositivo (L1-S-32) y la tabla `contador_visto` llegan con la 1.3.
3. **Contadores de placa.** El libro no contiene ninguna referencia a placa, contador ni NFC [V]. La 1.3 crea `contador_visto`, las placas y sus épocas, y las claves de `secure`.

Quedan por crear según el plan: `core.dispositivo`, `core.clave_dispositivo`, `core.codigo_alta`, `secure.clave_maestra_tenant`, `secure.clave_placa_derivada`, `l1.placa` y `ledger.contador_visto`.

## 3. Pieza A: verificador del mensaje SDM/SUN

### 3.1 Qué existe

| Candidato | Lenguaje | Licencia leída | Marca | Lo que se vio |
|---|---|---|---|---|
| `nfc-developer/sdm-backend` | Python (Flask, pycryptodome) | MIT, «Copyright (c) 2019 Michał Leszczyński» | V | Implementa AN12196 de forma completa: modo AES y modo LRP, clave de sesión con SV2, MAC truncado a los bytes de índice impar, descifrado de datos de fichero. La clave de archivo se obtiene mediante una función del UID, que encaja con el modelo de OpskrOn. |
| `hamza-arshad/ntag424-dna-verify` | Node.js, sin dependencias | Archivo LICENSE: Apache-2.0, «Copyright 2025 Hamza Arshad». Además `package.json` y el árbol del README dicen MIT, y el pie del README dice Apache-2.0 | V (LICENSE) | **No implementa el MAC de NXP.** Ver 3.2. |
| `johnnyb/nfc-sun-decoder` | Go | MIT | V (LICENSE). El README describe MAC con clave de sesión y solo PICCData, pero el código no se leyó | Candidato a segundo contraste. |
| `johnnyb/ntag424-java` | Java | MIT | V | Biblioteca de la etiqueta, no verificador de servidor. API inestable según su README. |
| `AndroidCrypto/Ntag424SdmFeature` | Java, Android | MIT | V | Aplicación de ejemplo ligada a artículos. |
| `nikeee/node-ntag424` (paquete `ntag424`) | TypeScript | **GNU AGPL v3** | V | No se usa ni se abre. |
| `Just-Ipavon/Sphragis` | Python | **GNU GPL v3** | V | No se usa ni se abre. |
| Servicios comerciales de verificación | n/a | n/a | NV | No se encontró ni se leyó ninguno con términos aplicables. |

### 3.2 Hallazgo: `ntag424-dna-verify` no sirve como contraste de NXP

El plan y el informe B nombran a hamza-arshad como una de las dos implementaciones permisivas de contraste. Al leer su `src/verify.js` y `src/crypto.js` el rol no se sostiene. Calcula el CMAC directamente con la clave de archivo sobre el texto de la URL y toma los primeros 8 bytes. AN12196 exige derivar una clave de sesión de MAC con el vector SV2 (`3C C3 00 01 00 80` seguido de UID y contador), calcular el CMAC con esa clave y quedarse con los bytes de índice impar. El código de sdm-backend lo hace así [V], el de hamza-arshad no [V]. Sus pruebas construyen las URL con su propia función, de modo que solo comprueban que el código es coherente consigo mismo [V, `test/verify.test.js`]. Su diversificación de claves usa una etiqueta y el UID, no el algoritmo con AID e identificador de sistema de AN10922. Y el ejemplo de su README combina cadenas que son las de NXP (`EF963FF7828658A599F3041510671E88` y `94EED9EE65337086`) con un UID distinto del que esas cadenas descifran, como se comprueba en 6.1.

Consecuencia: un verificador que coincida con hamza-arshad podría rechazar todas las placas reales. La puerta de 1.3 debe contrastar contra implementaciones que sí siguen la nota de NXP. Se propone **sdm-backend como primer contraste** y **nfc-sun-decoder como segundo**, previa lectura y ejecución del segundo (NV), o en su defecto un guion propio con `cryptography` de Python escrito desde AN12196. Esta enmienda cambia el texto de la puerta de 1.3 del plan y debe registrarse en `REGISTRO_DE_DECISIONES.md`.

Aparte, sdm-backend deriva sus claves por UID con HMAC-SHA256 propio y no con AN10922 [V, `libsdm/derive.py`]. Sirve de oráculo para el MAC y el descifrado, no para la derivación.

### 3.3 Primitivas

| Candidato | Licencia leída | Marca | Uso |
|---|---|---|---|
| AES-CMAC | Ninguna librería estándar: Web Crypto no ofrece CMAC | R | |
| `aes-cmac` 4.0.0 (rosek86) | MIT, «Copyright (c) 2020 Krzysztof Rosiński». Publicado el 2025-05-21, `engines` pide Node 20.19.2 o superior, sin dependencias | V | Compatibilidad con Deno NV |
| `@noble/ciphers` 2.4.0 | MIT (Paul Miller) | V | Su README lista AES en ECB, CBC, CTR, GCM y otros, y no menciona CMAC [V]. No cubre la pieza |
| `pgcrypto` | Viene con Postgres | V | `encrypt(…,'aes-ecb/pad:none')` basta para escribir CMAC en PL/pgSQL, ver 6.1 |
| `cryptography` de Python 50.0.2 | Apache-2.0 o BSD-3-Clause (campo del registro de PyPI) | V (registro). El archivo LICENSE general remite a LICENSE.APACHE y LICENSE.BSD | Contraste en pruebas |

### 3.4 Decisión de la pieza A: **construir**, con contraste

El verificador se escribe desde AN12196 y AN10922, sin abrir los proyectos copyleft. La lógica es corta: descifrar PICCData con AES-CBC y vector inicial cero, comprobar la etiqueta y la longitud del UID, derivar la clave de archivo por UID, calcular la clave de sesión y el MAC, comparar en tiempo constante y decidir por contador. Ningún proyecto permisivo leído la implementa de forma que se pueda adoptar sin cambios: la única fiel a NXP es sdm-backend, en Python y con otro modelo de claves.

Se propone que la comprobación viva **en Postgres, en PL/pgSQL con `pgcrypto`**, dentro de una función `SECURITY DEFINER`, porque así las claves de `secure` no salen de la base, la decisión de contador y la inserción en el libro ocurren en una sola transacción, y el verificador queda cubierto por pgTAP. En 6.1 se comprueba que es viable. La alternativa, una Edge Function en Deno con CMAC propio o `aes-cmac`, obligaría a llevar la clave maestra a otro entorno. La elección final la toma y registra el equipo de construcción, con la revisión del revisor técnico.

No se adopta código AGPL ni GPL. De los candidatos de este apartado caen en ese caso `node-ntag424` y Sphragis. Se estudia el modelo y se reimplementa.

Esfuerzo que evita: los vectores y el contraste ahorran el diseño de la comprobación y reducen el riesgo de un error silencioso, estimado en dos a cuatro días [NV]. La lógica no se ahorra.

## 4. Pieza B: alta de dispositivo con código de un solo uso

### 4.1 Qué existe

No hay un componente que se pueda adoptar. Lo que existe son patrones:

| Referencia | Licencia leída | Marca | Qué aporta |
|---|---|---|---|
| RFC 8628, concesión de autorización de dispositivo de OAuth 2.0 | Estándar del IETF | R, no releído hoy | Código corto de usuario con caducidad y límite de intentos para unir un dispositivo sin teclado |
| `ory/hydra` | Apache-2.0 | V (LICENSE). Que implemente RFC 8628 es R | Referencia del flujo |
| `keycloak/keycloak` | Apache-2.0 | V (LICENSE). Soporte del flujo de dispositivo R | Referencia del flujo |
| `spiffe/spire` | Apache-2.0 | V (LICENSE). Fichas de unión de un solo uso R | Patrón de ficha de un solo uso para registrar un nodo |
| `juanfont/headscale` | BSD-3-Clause | V (LICENSE). Claves de preautorización con caducidad y un uso R | Patrón de ficha para unir un cliente |
| Odoo Community, kiosco con token | LGPL v3 | V (ya leída en el catálogo) | Idea de dispositivo con token. No se copia |
| Passkeys experimentales de Supabase Auth | Servicio | V (informe B) | Pensadas para iniciar sesión, no para registrar un dispositivo de captura |

### 4.2 Decisión: **construir**

Es una tabla, una función de canje y pruebas, y ninguno de los proyectos anteriores trae esquema reutilizable para Postgres con RLS. El diseño propuesto, a revisar [NV]: el administrador emite un código aleatorio de entropía suficiente, se guarda solo su hash con tenant, rol emisor y caducidad corta, se canjea una vez con bloqueo de fila, y el canje exige que el dispositivo presente su clave pública ECDSA P-256 junto con una firma del propio código, para probar que posee la clave privada. El canje y cada emisión van al registro de administración inmutable del libro. El límite de intentos fallidos por código y por origen forma parte del diseño. Los textos de pantalla y las plantillas son propios.

Esfuerzo que evita: ninguno apreciable. Los patrones aclaran el diseño.

## 5. Pieza C: verificar firmas ECDSA P-256 en el servidor

### 5.1 Qué existe

| Candidato | Licencia leída | Marca | Lo que se vio |
|---|---|---|---|
| Web Crypto `crypto.subtle.verify` con ECDSA P-256 y SHA-256 | Estándar, sin dependencia | V para Node 22.23.5 (6.2). Deno NV | La firma de Web Crypto es la concatenación de r y s en 64 bytes (formato IEEE P1363). Los registros usan SPKI de 91 bytes |
| `pg_ecdsa_verify` (joelonsql) 1.2.4 | MIT, «Copyright 2024 Joel Jakobsson» | V (LICENSE y Cargo.toml) | Extensión de Postgres en Rust con pgrx, `secp256r1` con SHA-256, Postgres 13 a 18 según su README. Es una extensión nativa: que Supabase la ofrezca es NV, y lo más probable es que no |
| `truthly/pg-webauthn` | MIT | V (LICENSE) | WebAuthn en SQL puro que depende de `pg_ecdsa_verify` |
| `@noble/curves` 2.4.0 | MIT | V (registro y LICENSE) | Que incluya NIST P-256 no figura en la parte leída de su README, NV |
| `cryptography` de Python | Apache-2.0 o BSD-3-Clause | V (registro) | Contraste en pruebas |
| `@simplewebauthn/server` | MIT | V (LICENSE) | Verifica aserciones de WebAuthn con `authenticatorData`, no una firma simple de Web Crypto. Solo aplica al acceso de administradores |
| Wycheproof (Google), vectores de ECDSA P-256 con SHA-256 en formato P1363 | Apache-2.0 | V (LICENSE y JSON leído) | 262 vectores: 173 válidos y 89 inválidos |
| Postgres puro sin extensión | n/a | NV | Se podría escribir aritmética de curva con `numeric`, pero no existe una implementación revisada. Se descarta salvo medición |

### 5.2 Decisión: **construir con Web Crypto en una Edge Function y contrastar**

Se propone una función de borde que lee la clave pública del dispositivo, verifica la firma con la API nativa, y llama a `ledger.ingerir` con `p_firma_verificada` en verdadero. No requiere dependencias de criptografía. El coste es que la base confía en la función de borde para ese indicador, de modo que su credencial pasa a ser parte de la base de confianza y debe revisarla el revisor técnico. Si se midiera una alternativa en Postgres puro con rendimiento aceptable, quedaría más limpia, pero hoy no hay base para elegirla.

Pruebas: los 262 vectores de Wycheproof, un contraste con `cryptography` y los casos propios de formato (firma de longitud distinta de 64 bytes, firma con r o s igual a cero o mayor que el orden, clave de otra curva).

No hay código AGPL, GPL ni BSL en esta pieza.

Esfuerzo que evita: la criptografía de curva no se escribe. La integración sí.

## 6. Comprobaciones hechas hoy sin hardware

Los guiones están en el directorio temporal de la sesión y no se incorporan al repositorio. Se describen para que la construcción los rehaga como pruebas.

### 6.1 CMAC, descifrado de PICCData y derivación en Postgres

Con `cryptography` 50.0.1 de Python:

* Los vectores de RFC 4493 de mensaje vacío y de 16 bytes dan los valores publicados. El de 40 bytes se probó solo en PL/pgSQL. Los valores esperados de RFC 4493 se tomaron de memoria [R] y coinciden con la salida, lo que los confirma de forma indirecta.
* Con claves a cero, `EF963FF7828658A599F3041510671E88` descifra a `C7 04DE5F1EACC040 3D0000 …`, es decir UID `04DE5F1EACC040` y contador 61 en orden little endian. Coincide con lo que `03_plan_pruebas.md` (C-B-09) toma de AN12196 p.11 y 14 a 16 [V en el plan, R aquí porque el PDF no se releyó].
* La clave de sesión derivada con SV2 y el CMAC de entrada vacía, truncado a los bytes de índice impar, dan **`94EED9EE65337086`**, la cadena que aparece en el README de sdm-backend y en el de hamza-arshad [R como valor esperado].
* La derivación de AN10922 para AES-128 con clave `00112233445566778899AABBCCDDEEFF` y entrada `01 ‖ 04782E21801D80 ‖ 3042F5 ‖ 4E585020416275` da **`A8DD63A3B89D54B37CA802473FDA9175`**. Ese valor esperado lo recordé sin releerlo en el PDF [NV hasta contrastarlo con las p.7 y 8 de AN10922]. Una coincidencia de 128 bits no es casual, pero el contraste formal queda pendiente.

En una base Postgres 16 local y efímera con `pgcrypto`, un CMAC escrito en unas veinte líneas de PL/pgSQL con `encrypt(…,'aes-ecb/pad:none')` y `decrypt_iv(…,'aes-cbc/pad:none')` reprodujo los tres vectores de RFC 4493, el MAC `94eed9ee65337086` y la clave de AN10922. Eso prueba que el verificador cabe en PL/pgSQL. No sustituye a las pruebas de la 1.3.

La nota de la sección 3.2 sobre hamza-arshad se desprende de aquí: sus cadenas corresponden al UID `04DE5F1EACC040`, no al `04A23BC1D52A80` que declara su README.

### 6.2 Firma ECDSA P-256 de Web Crypto

En Node 22.23.5, `crypto.subtle`:

* Genera un par con `extractable: false` y la clave privada lo mantiene.
* Firma 64 bytes y exporta la clave pública en 91 bytes SPKI.
* Esa firma verifica en Node y en `cryptography` de Python tras convertir r y s a DER, y una firma alterada se rechaza.
* Los **262 vectores de Wycheproof** en formato P1363 dan el resultado esperado en los 262 casos, sin ninguno discrepante. No había vectores de resultado «aceptable» en este archivo.

Falta repetir esto en Deno, que es lo que ejecutan las Edge Functions de Supabase. No hay Deno en este entorno [V].

## 7. Pieza D: herramienta de provisión con lector USB

### 7.1 Qué existe

| Candidato | Licencia leída | Marca | Lo que se vio |
|---|---|---|---|
| `lucia-malickova/ntag424-pcsc` | MIT, «Copyright (c) 2026 Modelos Inteligencia Artificial S.L.» | V | Versión 0.1 beta. Su README dice que la prueba con etiquetas reales sigue en curso y que el flujo completo se probó contra un simulador. Escribe la URL, activa SUN con claves propias y verifica. Solo actúa sobre etiquetas de fábrica. Modo por lotes. Depende de `cryptography` y `pyscard` |
| `pyscard` 2.3.2 | **LGPL v2.1** | V (LICENSE y registro) | Dependencia dinámica de una herramienta interna de escritorio. No se modifica ni se copia |
| `pokusew/nfc-pcsc` | MIT según el registro | R (informe B). Sin LICENSE en la rama probada | Sin publicaciones desde 2021. Se evita |
| `nfc-tools/libnfc` | LGPL v3 | V (informe B) | Se descarta |
| NXP TagXplorer y TapLinx | Propietarias. Un fragmento de la EULA de TapLinx para Android prohíbe usarlo como producto independiente y menciona una restricción sobre uso comercial | R (fragmento de búsqueda), NV el alcance | No se usan |
| NFC Developer App (nfcdeveloper.com) | NV | NV | Sin respuesta del sitio. Alternativa sin código para un piloto pequeño, sin evaluar |
| `RfidResearchGroup/proxmark3` y `obsttube/mfrc522_ntag424dna` | NV | NV | Citados en el README de ntag424-pcsc como contraste de estructura de bytes. No se leyó su licencia |

### 7.2 Lo que ntag424-pcsc no cubre y OpskrOn necesita

Según su README [V]: genera claves aleatorias por lote y las guarda en un archivo `keys.json`, usa la clave 1 para cifrar PICCData y la clave 2 para el MAC, y cambia las claves 1, 2 y 0. Los puntos que el plan exige y que no figuran:

1. **Claves diversificadas por UID.** Ninguna derivación. OpskrOn necesita que la clave de archivo sea función del UID y de la época.
2. **Obtención de claves del servidor.** El plan dice que la herramienta pide al servidor las claves derivadas y nunca guarda la maestra. El README solo conoce un archivo local.
3. **Las cinco claves.** La nota B recoge que se cambian las cinco en la provisión (hoja técnica p.14). El README menciona solo tres.
4. **Época de clave y estado de la placa**, registro en `l1.placa` y reanudación sin dejar placas a medias (prueba C-B-13).
5. **Lector.** Solo se nombra el ACS ACR1252U. La compatibilidad de otros lectores con la autenticación de NTAG 424 DNA es NV.

### 7.3 Decisión: **adaptar**

Se parte de ntag424-pcsc, tras ejecutar su suite contra el simulador (NV, no se ejecutó hoy) y revisar su código línea a línea, y se conserva el aviso MIT. Se sustituye el origen de las claves y se añaden los cinco puntos. `pyscard` se **adopta** como dependencia, con aval legal si la política de licencias lo exige para una herramienta que no se distribuye al cliente. Esfuerzo que evita: la capa de comandos APDU y de autenticación EV2, estimada en una a dos semanas [NV]. Todo cambio de claves en una placa real es irreversible, de modo que no se prueba en placas de producción.

## 8. Qué se comprueba sin hardware y qué exige placa o lector

| Comprobación | Sin hardware | Exige |
|---|---|---|
| CMAC de RFC 4493, vector de AN10922, descifrado y MAC de AN12196 | Sí. Hecho hoy con reservas de 6.1 | |
| Resto de los vectores de AN12196 (p.9 a 17) y diferencial contra sdm-backend con claves aleatorias | Sí, con un guion que genere mensajes con el oráculo y los verifique en la base | Contrastar los valores con el PDF de NXP |
| Contadores, repetición, reserva, MAC alterado (L1-S-01 a S-06, S-39) | Sí, con mensajes sintéticos | |
| Antigüedad del mensaje (S-08) | Sí | |
| Firma ECDSA, alta, revocación, dispositivo no registrado (S-23 a S-25) | Sí en Postgres local y con Deno, con claves generadas por guion | Revocación medida en menos de 60 segundos con red real |
| Placa en reserva (S-26) | Sí | |
| Herramienta de provisión | Solo contra el simulador de su repositorio (NV) | Placa NTAG 424 DNA y lector. Compatibilidad real del lector |
| Plantilla NDEF y desplazamientos reales (C-B-06, C-B-07) | No | Placa y lector |
| Incremento real del contador, lecturas múltiples por toque en móviles (C-B-15) | No | Placas y móviles |
| Web Crypto no exportable en Android e iPhone reales, persistencia de la clave | No | Móviles (B5, L1-D) |

## 9. Orden de construcción recomendado dentro de la 1.3

1. **Vectores y utilidades.** Archivos de vectores con su procedencia y licencia (RFC 4493, AN10922, AN12196, Wycheproof con el aviso de Apache-2.0) junto a los de `supabase/tests/vectors/`. Un oráculo de desarrollo con sdm-backend o con un guion de `cryptography`, que no se distribuye. Se excluyen los dos valores de AN12196 que `FUENTES_NXP.md` marca como no utilizables: la URL de ejemplo de la p.10 y el resultado de diversificación de la p.37.
2. **Criptografía de la placa en SQL.** CMAC, derivación por UID con época, descifrado de PICCData y cálculo del MAC, con pgTAP contra los vectores y diferencial contra el oráculo.
3. **Esquema.** Migración con `core.dispositivo`, `core.clave_dispositivo`, `core.codigo_alta`, `secure.clave_maestra_tenant`, `secure.clave_placa_derivada`, `l1.placa` y `ledger.contador_visto`, con RLS en cada tabla y prueba de aislamiento entre dos tenants.
4. **Alta y revocación de dispositivos**, con los dos modos del kill switch, registro en la auditoría inmutable y límite de ritmo por dispositivo.
5. **Verificación de firma** en la función de borde, con Wycheproof también en Deno, y conexión con `ledger.ingerir`.
6. **Decisión de contador y estados de placa** conectada a la ingestión, con las pruebas S de la puerta.
7. **Herramienta de provisión** adaptada, probada contra el simulador y después con lector y placas reales.
8. **Pruebas B5** con móviles, lector y placas, y revisión del revisor técnico sobre verificador, derivación y firma.

Los pasos 1 a 6 se pueden construir y probar ya, sin gastar dinero y sin datos reales: usan Postgres local con `pgcrypto` y pgTAP, Node o Deno locales y claves y mensajes sintéticos. El paso 7 puede escribirse contra el simulador. El paso 8 y el paso 7 con hardware exigen comprar un lote mínimo de placas y dos lectores, que son aprobaciones del propietario, y exigen decidir la custodia de claves y el dominio grabado antes de cualquier lote de producción (aprobación 10).

## 10. Decisiones

| Pieza | Decisión | Esfuerzo que evita [NV] |
|---|---|---|
| Verificador SDM | **Construir** desde AN12196 y AN10922. Contraste con sdm-backend (MIT) y nfc-sun-decoder (MIT), no con hamza-arshad | 2 a 4 días de diseño y riesgo de error silencioso |
| CMAC | **Construir** unas veinte líneas sobre `pgcrypto`, o **adaptar** `aes-cmac` (MIT) si se opta por Deno | Horas |
| Derivación de claves por UID | **Construir** según AN10922, con época por placa | Ninguno apreciable |
| Alta con código de un solo uso | **Construir**, con RFC 8628 y SPIRE como referencia de diseño | Ninguno |
| Verificación de firma ECDSA | **Construir** sobre Web Crypto en una función de borde, con Wycheproof y `cryptography` como contraste | La criptografía de curva |
| Herramienta de provisión | **Adaptar** ntag424-pcsc (MIT). **Adoptar** pyscard como dependencia | 1 a 2 semanas |
| Copyleft | `node-ntag424` (AGPL v3) y Sphragis (GPL v3): estudiar y reimplementar. `libnfc` (LGPL v3) y `nfc-pcsc`: descartar y evitar | |

## 11. Dudas que quedan

1. Contrastar con los PDF de NXP los vectores de AN10922 (p.7 y 8) y de AN12196 (p.9 a 17), porque hoy `nxp.com` estaba bloqueado. El valor de AN10922 se recordó sin releer.
2. Si Deno ejecuta los 262 vectores de Wycheproof y la verificación de ECDSA igual que Node.
3. Si `nfc-sun-decoder` implementa de forma fiel el MAC de AN12196. Solo se leyó su README y su LICENSE.
4. Dónde reside la clave maestra por tenant en ejecución: el plan la custodia fuera de la base del libro y a la vez prevé `secure.clave_maestra_tenant`. Verificar en PL/pgSQL exige que la base la vea. Hay que decidir si se cifra con la bóveda de Supabase (NV) o con otra solución, y si la copia sellada queda fuera.
5. La decisión de «evento anterior a una revocación que llega después» (S-25) depende de una hora que declara el dispositivo y que nadie ha comprobado. Hay que definir con qué referencia se compara.
6. Si pyscard (LGPL) como dependencia de la herramienta de escritorio necesita aval legal bajo la política de licencias.
7. Compatibilidad de lectores distintos del ACR1252U con la autenticación de NTAG 424 DNA.
8. Confirmar que el simulador de pruebas de ntag424-pcsc corre y qué cubre.
9. Si `aes-cmac` funciona en Deno, o si se prefiere el CMAC en PL/pgSQL.

## 12. Reservas para futuras actualizaciones

Material útil que no se usa ahora, con su licencia leída y su enlace.

| Qué | Licencia | Marca | Enlace | Para qué |
|---|---|---|---|---|
| `libsdm/lrp.py` de sdm-backend (LRP, AN12304) | MIT | V | https://github.com/nfc-developer/sdm-backend | Si se activa el modo LRP (AN12321) |
| `johnnyb/ntag424-java` | MIT | V | https://github.com/johnnyb/ntag424-java | Si hay contenedor nativo Android con LRP |
| `AndroidCrypto/Ntag424SdmFeature` | MIT | V | https://github.com/AndroidCrypto/Ntag424SdmFeature | Referencia para un cliente nativo |
| `pg_ecdsa_verify` | MIT | V | https://github.com/joelonsql/pg_ecdsa_verify | Verificar ECDSA dentro de Postgres si el proveedor lo permite |
| `truthly/pg-webauthn` | MIT | V | https://github.com/truthly/pg-webauthn | WebAuthn de administradores en SQL |
| `@noble/curves` y `@noble/ciphers` | MIT | V | https://github.com/paulmillr/noble-curves y https://github.com/paulmillr/noble-ciphers | Segunda implementación de ECDSA, si P-256 está incluida |
| `aes-cmac` | MIT | V | https://github.com/rosek86/aes-cmac | CMAC en Deno |
| `@simplewebauthn/server` | MIT | V | https://github.com/MasterKale/SimpleWebAuthn | Acceso WebAuthn de administradores |
| Wycheproof | Apache-2.0 | V | https://github.com/google/wycheproof | Vectores de ECDSA y de otras primitivas |
| `ory/hydra`, `keycloak/keycloak`, `spiffe/spire`, `smallstep/certificates` | Apache-2.0 | V (LICENSE) | https://github.com/ory/hydra, https://github.com/keycloak/keycloak, https://github.com/spiffe/spire, https://github.com/smallstep/certificates | Referencia de alta de dispositivos y emisión de credenciales |
| `juanfont/headscale` | BSD-3-Clause | V | https://github.com/juanfont/headscale | Referencia de claves de preautorización |

## 13. Cambios que esta nota pide al plan

1. En la puerta de 1.3, sustituir «coincide con las dos implementaciones permisivas de contraste» por «coincide con sdm-backend y con un segundo contraste fiel a NXP», y dejar constancia de que hamza-arshad no implementa el MAC de NXP.
2. Añadir a los entregables de 1.3 el cambio de las cinco claves, la época de clave, y el diferencial automatizado contra el oráculo.
3. Registrar la decisión de que el verificador SDM viva en Postgres y la verificación de firma en una función de borde, con su razón, y pedir la revisión del revisor técnico sobre la credencial de la función.
