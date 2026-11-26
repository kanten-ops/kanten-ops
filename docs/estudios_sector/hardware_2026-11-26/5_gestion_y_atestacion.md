# Gestión de dispositivos, atestación y NFC en iOS y Android

Fecha de la investigación: 26-11-2026. Alcance: estudio sin tope de precio, hardware como modalidad intercambiable.

Leyenda: **V** leído por mí en la fuente indicada; **R** lo dice una fuente secundaria (resultado de búsqueda, blog, comparativa); **NV** no pude comprobarlo en esta sesión (conocimiento previo o inferencia, a verificar antes de decidir). «No declarado» significa que la fuente leída no lo dice.

Limitación de la sesión: el entorno solo permitía llegar a `developer.android.com`, `developer.chrome.com`, `developer.apple.com` (con sufijo `.md` en la URL se obtiene el texto real; sin él devuelve una página vacía) y `www.nxp.com`. Hosts que no pude leer: `developer.mozilla.org`, `source.android.com`, `www.w3.org`, `docs.samsungknox.com`, `techdocs.zebra.com`, `support.apple.com`, `caniuse.com`, `www.acs.com.hk` (403). Por eso Knox, Zebra, Apple Business Manager/MDM, WebAuthn/passkeys-attestation y los lectores externos quedan en gran parte como R o NV.

---

## 1. Web NFC en Chrome para Android

| Dato | Estado | Marca | Fuente |
|---|---|---|---|
| Lanzado en Chrome 89 para Android. Solo Android figura como plataforma. | Posible | V | https://developer.chrome.com/docs/capabilities/nfc |
| `makeReadOnly()` requiere Chrome 100 o posterior. | Limitación | V | idem |
| Solo marcos de nivel superior sobre HTTPS (contexto seguro). | Requisito | V | idem |
| Permiso `"nfc"` solicitado con un gesto del usuario (clic). `scan()`, `write()` y `makeReadOnly()` pueden mostrar aviso. | Requisito | V | idem |
| Solo NDEF. Tipos de registro: texto, `url`, `absolute-url`, MIME, smart poster, externos. | Posible | V | idem |
| No hay E/S de bajo nivel (ISO-DEP, NFC-A/B/F), ni peer-to-peer, ni emulación de tarjeta (HCE). | No posible | V | idem |
| Sin lectura en segundo plano. La página debe estar visible. Con pantalla apagada o dispositivo bloqueado no hay acceso NFC. | No posible | V | idem |
| Alcance aproximado de 5 a 10 cm. | Dato | V | idem |
| En Android el sistema operativo procesa la etiqueta antes de que Web NFC pueda responder. | Limitación | V | idem |
| Firefox y Safari: no declarado en lo que pude leer (MDN y caniuse inaccesibles). Safari en iOS no implementa Web NFC según mi conocimiento previo. | Sin dato | NV | — |

**Etiqueta NTAG 424 DNA con URL dinámica.**
- La NTAG 424 DNA ofrece Secure Dynamic Messaging (SUN): en cada lectura añade a la URL NDEF contador y CMAC (AES-128), de modo que una lectura NDEF estándar devuelve un mensaje verificable. V: https://www.nxp.com/products/rfid-nfc/mifare-hf/mifare-desfire/ntag-424-dna-tagtamper-secure-sdm-ntag-424-dna:NTAG424DNA
- Web NFC lee registros NDEF `url`. Por tanto, **`NDEFReader.scan()` debería entregar la URL con los parámetros mirrorizados** (UID cifrado, contador, CMAC), que el servidor valida con la clave AES. Esto es una deducción de dos fuentes V; la combinación exacta (NTAG 424 DNA + `NDEFReader`) **no la vi documentada en ninguna fuente**. Búsqueda: no encontré fuente que lo confirme de extremo a extremo (R, negativo). Marca: **NV, requiere prueba física** con un teléfono Android y una etiqueta configurada.
- Lo que Web NFC **no** puede hacer: la autenticación AES de tres pasos con la etiqueta, ni leer ficheros protegidos, ni cambiar claves (exige ISO 7816 / ISO-DEP, fuera de alcance según la fuente de Chrome). Es decir, la PWA solo puede verificar la prueba SUN en el servidor, no autenticar la etiqueta de forma interactiva.
- Android 16 y 17: las etiquetas con URL http/https lanzan `ACTION_VIEW` en lugar de `ACTION_NDEF_DISCOVERED`, y desde Android 17 aparece una notificación «abrir enlace» que exige interacción. Afecta al despacho de etiquetas a apps nativas; el efecto sobre Web NFC con la página en primer plano **no está declarado**. V para el texto: https://developer.android.com/develop/connectivity/nfc/nfc
- Android 16: el usuario recibe aviso con la primera intención NFC de una app y puede bloquearla (Ajustes > Apps > Acceso especial > Abrir por NFC). V, misma fuente.

**Aplicación nativa Android (contenedor):** puede usar `IsoDep`, `NfcA` y las demás tecnologías de `android.nfc.tech`, por lo que puede hacer la autenticación completa de la NTAG 424 DNA. La fuente dice que implica escribir la pila de protocolo propia. V: https://developer.android.com/develop/connectivity/nfc/nfc. La lista `tech-list` de la misma página incluye `IsoDep`.

---

## 2. iOS: Core NFC, segundo plano, ISO 7816, Safari y PWA instalada

| Dato | Estado | Marca | Fuente |
|---|---|---|---|
| Core NFC lee etiquetas tipo 1 a 5 con NDEF y puede escribir. Disponible desde iOS 11. No está disponible en extensiones de app. Requiere dispositivo con NFC. | Posible | V | https://developer.apple.com/documentation/corenfc.md |
| `NFCTagReaderSession` detecta ISO 7816, ISO 15693, FeliCa y MIFARE. Disponible desde iOS/iPadOS 13.0. | Posible | V | https://developer.apple.com/documentation/corenfc/nfctagreadersession.md |
| Requiere el entitlement `com.apple.developer.nfc.readersession.formats` y `NFCReaderUsageDescription` no vacío. | Requisito | V | idem |
| Para ISO 7816 hay que listar los AID en `com.apple.developer.nfc.readersession.iso7816.select-identifiers`. La sesión hace SELECT de cada AID en orden y llama al delegado tras el primer éxito. | Requisito | V | https://developer.apple.com/documentation/corenfc/nfciso7816tag.md |
| `NFCISO7816Tag.sendCommand(apdu:)` envía APDU y recibe la respuesta. Disponible desde iOS 13. | Posible | V | idem |
| El AID `D2760000850101` (aplicación NDEF de DESFire / NFC Forum T4T) entrega la etiqueta como `NFCISO7816Tag`. Sin él, DESFire llega como `NFCMiFareTag`. | Dato | V | https://developer.apple.com/documentation/corenfc/nfctagreadersession.md |
| Solo una sesión de lectura activa a la vez; las demás se encolan. | Limitación | V | idem |
| `NFCTagReaderSession` no admite AID de pago. `NFCPaymentTagReaderSession` (iOS 26.0 o posterior) solo en la UE y exige entitlement de desarrollo solicitado a Apple. No es relevante para una etiqueta de autenticación genérica. | Limitación | V | idem y https://developer.apple.com/documentation/corenfc/nfcpaymenttagreadersession.md |
| Lectura en segundo plano: iPhone XS y posteriores. El sistema muestra una notificación por cada etiqueta nueva y entrega los datos a la app tras tocarla. Con el iPhone bloqueado pide desbloquear. | Posible | V | https://developer.apple.com/documentation/corenfc/adding-support-for-background-tag-reading.md |
| Segundo plano: solo lee un registro NDEF URI (TNF well-known, tipo «U»), el primero si hay varios. La URI debe ser universal link o un esquema admitido (http/https, mailto, sms, tel, FaceTime, Maps, HomeKit). **No admite esquemas personalizados.** | Limitación | V | idem |
| Segundo plano no disponible si: nunca se desbloqueó, hay sesión Core NFC en curso, Apple Pay/Wallet en uso, cámara en uso o modo avión. | Limitación | V | idem |
| Si ninguna app instalada reclama el universal link, el sistema abre el enlace en Safari. | Dato | V | idem |

**Qué implica para la NTAG 424 DNA en iOS.**
- Una app nativa puede hacer autenticación ISO 7816 con la etiqueta: declara el AID de la aplicación NDEF/DNA en `select-identifiers`, abre `NFCTagReaderSession` con sondeo ISO 14443 y envía APDU. La documentación de Apple confirma el mecanismo de SELECT y `sendCommand`. V.
- Los AID concretos de la NTAG 424 DNA (por ejemplo `D2760000850101` para NDEF, `D2760000850100` para la aplicación DESFire nativa) los conozco por la documentación de NXP, **no los leí en esta sesión**. NV.
- Comportamiento real con la NTAG 424 DNA: una consulta de búsqueda devolvió un hilo del foro de desarrolladores de Apple donde una sesión arrancaba y no llegaba la detección con esa etiqueta. No pude leer la respuesta. R, sin resolución. Hay que probar con hardware real.
- Para la lectura con URL dinámica (SUN) en segundo plano no hace falta ningún entitlement de ISO 7816, solo Associated Domains y un universal link (V, por la fuente de segundo plano). Es la vía sin app nativa más cercana en iPhone, pero abre Safari o la app asociada, no una PWA instalada.
- Entitlement necesario más allá de la capacidad estándar «Near Field Communication Tag Reading» (activable en Xcode): **no declarado** ninguno adicional para ISO 7816 distinto de la lista de AID. La documentación de Apple solo menciona la solicitud especial para `NFCPaymentTagReaderSession`. V (por ausencia en las páginas leídas).

**Safari y PWA instalada en iOS.**
- No encontré en la documentación de Apple leída ninguna API web de NFC. Safari y las PWA añadidas a la pantalla de inicio **no tienen Web NFC**: NV (conocimiento previo; caniuse y MDN inaccesibles).
- Lo único que una PWA puede recibir de NFC en iPhone es indirecto: el usuario toca la etiqueta, el sistema abre el universal link en Safari (o en la app asociada). Una PWA instalada no se asocia como app a un universal link: **NV**, hay que probarlo.
- Consecuencia: en iPhone, el flujo NFC fiable exige contenedor nativo o lector externo (sección 5).

---

## 3. Atestación del dispositivo

### 3.1 Play Integrity API (Android)

- Verdictos: `deviceIntegrity` (dispositivo genuino y certificado, o instancia genuina de Google Play Games para PC), `appIntegrity` (binario sin modificar reconocido por Play), `accountDetails` (instalada o comprada en Google Play). V: https://developer.android.com/google/play/integrity/overview
- Niveles de dispositivo, de más a menos confianza: `MEETS_STRONG_INTEGRITY` (Android 13 o posterior; exige señales respaldadas por hardware y parche de seguridad reciente), `MEETS_DEVICE_INTEGRITY`, `MEETS_BASIC_INTEGRITY`. Antes de Android 13 `MEETS_DEVICE_INTEGRITY` usa atestación por hardware cuando existe y software como respaldo. V, misma fuente.
- Verdictos opcionales: `appAccessRiskVerdict`, `playProtectVerdict`, `recentDeviceActivity`, `deviceRecall` (beta). V, misma fuente.
- Mínimo: Android 6.0 (API 23) con la biblioteca v1.4.0 o posterior; con v1.3.0 o anterior, Android 5.0 (solicitudes estándar) y 4.4 (clásicas). V, misma fuente. En la página de solicitudes estándar se declara «Android 5.0 o superior». V: https://developer.android.com/google/play/integrity/standard
- Las solicitudes estándar incluyen `requestHash` (máximo 500 bytes) para ligar el token a la petición, con protección automática contra repetición. El servidor descifra el token llamando a `playintegrity.googleapis.com` con cuenta de servicio. V: misma fuente estándar.
- Cuota por defecto: 10 000 solicitudes diarias en total entre todas las instalaciones, ampliable bajo petición. V: página de resumen.
- **Qué garantiza a una aplicación web: nada.** La API es de apps Android. Un navegador no puede pedir un token. La documentación leída no menciona uso web. V (ausencia). Solo sirve para un contenedor nativo Android.
- Depende de Google Play (verdicto de cuenta y de reconocimiento de la app). Un dispositivo sin servicios de Google (muchos rugerizados de gama baja con ROM propia) o una app instalada fuera de Play pierde esas señales. Inferencia a partir de V; **no declarado** de forma explícita para dispositivos sin GMS.
- La propia documentación pide no usarla como único mecanismo antifraude. V.

### 3.2 Android Key Attestation

- Demuestra a un servidor que una clave está en un almacén de claves respaldado por hardware y describe sus propiedades. Niveles `TrustedEnvironment` y `StrongBox`. V: https://developer.android.com/privacy-and-security/security-key-attestation
- Raíz de confianza: dispositivos certificados para Google Play lanzados con Android 7.0 o posterior usan la raíz de atestación de Google. La atestación no fue obligatoria hasta Android 8.0 (API 26). V, misma fuente.
- Nueva raíz ECDSA que empieza a firmar cadenas el 1 de febrero de 2026 (el servidor debe incluirla). V, misma fuente.
- Revocación: lista de estado publicada en `https://android.googleapis.com/attestation/status`; hay que comprobarla en cada cadena. V.
- Desde Android 16 los dispositivos nuevos solo admiten Remote Key Provisioning (RKP), que permite revocar por dispositivo. RKP tiene validez corta y hay que comprobarla. V.
- Si la raíz no es la de Google, Google no hace ninguna afirmación de seguridad. Dispositivos anteriores a Android 7.0 producen atestación por software con clave pública conocida: no fiable. V.
- La validación debe hacerse en un servidor, no en el dispositivo. V.
- Atestación de identificadores (serie, IMEI, fabricante) disponible a un propietario de dispositivo mediante `DevicePolicyManager.generateKeyPair(..., idAttestationFlags)` con `ID_TYPE_BASE_INFO`, `ID_TYPE_SERIAL`, `ID_TYPE_IMEI`, `ID_TYPE_MEID`, `ID_TYPE_INDIVIDUAL_ATTESTATION`. V: https://developer.android.com/reference/android/app/admin/DevicePolicyManager. Versión mínima de Android de esas constantes: no declarada en la parte que leí (la página tiene 998 769 caracteres y solo leí los primeros 100 000).
- **Esta es la mejor opción para «con qué garantía el dispositivo es el que dice ser» en Android con contenedor nativo**: clave generada en hardware, cadena verificable, estado de arranque en la extensión, y con modo propietario de dispositivo, identificadores del hardware. El campo de estado de arranque verificado está en el esquema de la extensión, que reside en `source.android.com` (no leído): NV.

### 3.3 Apple App Attest y DeviceCheck

- `DCAppAttestService`: disponible desde iOS/iPadOS 14.0, macOS 11.0, tvOS 15.0, watchOS 9.0, visionOS 1.0. Crea una clave en la Secure Enclave, pide a Apple que la certifique y genera aserciones. V: https://developer.apple.com/documentation/devicecheck/dcappattestservice.md
- Garantía declarada: la clave pertenece a una instancia válida de la app y se generó en hardware Apple; las peticiones se firman con ella. Requiere un App ID registrado. No se debe confiar en la lógica de la app para verificar el resultado: validación en el servidor. V: https://developer.apple.com/documentation/devicecheck/establishing-your-app-s-integrity.md
- Compatibilidad: no todos los dispositivos la admiten (comprobar `isSupported`). Extensiones: solo Action, extensible SSO y watchOS; las demás no se admiten aunque `isSupported` sea verdadero. V, misma fuente.
- **Las claves no sobreviven a reinstalación, migración de dispositivo ni restauración desde copia.** Hay que repetir el alta. V, misma fuente. Implicación de producto: la identidad de dispositivo basada en App Attest cambia con la reinstalación; el alta debe poder reaprobarse sin perder la cadena de auditoría.
- Debe generarse una clave por usuario y dispositivo, no compartirla. V, misma fuente.
- DeviceCheck (dos bits por dispositivo): token efímero, el servidor consulta o actualiza `bit0` y `bit1` con un JWT firmado con clave de desarrollador (ES256). Hay endpoints de desarrollo y producción. Incluye validación del token del dispositivo. V: https://developer.apple.com/documentation/devicecheck/accessing-and-modifying-per-device-data.md. Persistencia ante reinstalación: no declarada en esa página (NV: se sabe por uso que los bits persisten, a confirmar).
- App Attest es una API nativa; **no está disponible para contenido web**. V (por ausencia en la documentación; confirmación explícita NV).
- Managed Device Attestation (MDM, ACME): la página que intenté leer devolvió 404. Marca NV. Según mi conocimiento previo, atestigua propiedades de dispositivo supervisado/gestionado a un servidor ACME en iOS 16 o posterior. A verificar.

### 3.4 WebAuthn y passkeys con atestación

Fuentes primarias no accesibles (W3C, MDN y la página de Chrome sobre AAGUID devolvieron error o 404). Lo que sigue es V solo donde se indica.

- Android: Credential Manager implementa passkeys sobre WebAuthn desde Android 9 (API 28). Las passkeys pueden sincronizarse entre dispositivos (Windows, iOS, Linux incluidos) y funcionan con Chrome, Edge y Safari. V: https://developer.android.com/identity/passkeys
- Consecuencia clave: **una passkey sincronizada no demuestra qué dispositivo es** (la clave privada se guarda en un proveedor como Google Password Manager y puede viajar). Inferencia directa de la fuente V.
- Formatos de atestación de WebAuthn (`packed`, `tpm`, `android-key`, `apple`, `fido-u2f`, `none`), preferencias de transmisión (`none`, `indirect`, `direct`, `enterprise`) y el comportamiento de atestación empresarial: **NV**, no leído en esta sesión. Mi conocimiento previo es que los navegadores de consumo suelen devolver `none` salvo atestación `enterprise` gestionada por política, y que una clave de seguridad FIDO2 física (por ejemplo, YubiKey) da una atestación directa del modelo del autenticador. A verificar contra la especificación WebAuthn nivel 3.
- Para identificar un terminal (no un usuario), la ruta WebAuthn sólo da garantía real con claves ligadas al dispositivo y atestación `direct` o `enterprise`, y su disponibilidad depende de navegador y política. NV.

---

## 4. Gestión de flota

| Solución | Qué ofrece | Estado | Marca | Fuente |
|---|---|---|---|---|
| Android lock task mode (modo kiosco) | Lista blanca de apps por un DPC; oculta notificaciones, Inicio y Recientes; el usuario no puede salir. Android 5.0 o posterior en dispositivo totalmente gestionado; usuarios secundarios afiliados desde 8.0; usuarios secundarios desde 9.0. Desde 9.0 el DPC puede lanzar cualquier app en modo kiosco. Quitar el paquete de la lista blanca lo termina de forma remota (Android 6.0 o posterior). | Posible | V | https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode |
| Android `wipeData` | Borra el dispositivo, con indicadores para almacenamiento externo, datos de protección de restablecimiento (FRP), borrado silencioso y eUICC. | Posible | V | https://developer.android.com/reference/android/app/admin/DevicePolicyManager |
| Atestación de ID por propietario de dispositivo | Ver 3.2. | Posible | V | idem |
| Modos Android Enterprise (totalmente gestionado, dedicado, perfil de trabajo), provisión por QR y zero-touch | Página oficial no accesible (404). | — | NV | — |
| Samsung Knox | Knox Mobile Enrollment (alta automática en el MDM, se reinicia tras un restablecimiento), Knox Manage (control remoto, ubicación, borrado), Knox Guard (bloqueo y borrado sin cliente instalado ni red), Knox Vault (subsistema aislado con procesador y memoria propios), Knox Device Health Attestation. | Posible | R (resultados de búsqueda de Samsung; `docs.samsungknox.com` inaccesible) | https://www.samsung.com/uk/support/mobile-devices/key-features-of-the-knox-suite/ y el libro blanco https://docs.samsungknox.com/admin/fundamentals/whitepaper/samsung-knox-mobile-security/assets/Knox-security-white-paper-r1.pdf |
| Zebra StageNow / OEMConfig | StageNow prepara dispositivos Zebra. OEMConfig se basa en las configuraciones gestionadas de Google y se entrega mediante el MDM. MX 15.3 solo en Android 14 o posterior; MX 15.1 solo en Android 13 o posterior. Kiosco de una o varias apps disponible según proveedores. Un proveedor lista TC22 y TC27 como compatibles; una guía de BigFix exige Android 10 o posterior. | Posible | R (resultados de búsqueda; `techdocs.zebra.com` inaccesible) | https://techdocs.zebra.com/stagenow/latest/about/ (no leída) |
| Apple Business Manager, supervisión, MDM, Lost Mode, `EraseDevice` | No pude leer ninguna página (support.apple.com bloqueado; las dos páginas de `developer.apple.com/documentation/devicemanagement` dieron 404). | — | NV | — |
| MDM con alojamiento UE | Hexnode: región Frankfurt (R). Ivanti: nube soberana en centro de datos alemán (R). baramundi: datos en centros alemanes, 4 a 8 EUR por dispositivo y mes (R, blog comparativo). Cortado: Berlín, alojado en Azure Frankfurt (R). Appaloosa: Francia, SecNumCloud (R). Jamf: empresa estadounidense; un análisis de blog dice que sus datos de nube quedan bajo jurisdicción de EE. UU. (R, a contrastar). Todo MDM de Apple envía notificaciones por los APNs de Apple, alojados en EE. UU. (R). SOTI y Miradore: sin dato. | Posible | R | https://www.hexnode.com/blogs/data-sovereignty-in-2025-why-your-mdm-must-reside-in-your-region/ , https://www.ivanti.com/resources/solution-briefs/digital-sovereignty-for-mobile-device-management , https://europeanpurpose.com/category/mdm |

Lectura práctica (inferencia, NV como recomendación): en Android, el modo propietario de dispositivo con lock task mode da kiosco real, borrado remoto y atestación de ID; Knox y Zebra añaden alta sin contacto y control de hardware específico. En iOS el equivalente exige dispositivos supervisados desde Apple Business Manager con un MDM; la página de condiciones exactas no se pudo leer.

---

## 5. Lectores NFC externos con iPhone, iPad y Android

Poco comprobado por restricciones de red. Todo R salvo indicación.

- ACS ACR1255U-J1 (lector NFC seguro por Bluetooth): la ficha lista ISO 14443 tipo A y B, MIFARE, FeliCa y la mayoría de etiquetas NFC; iOS 8.0 o posterior en la ficha; en la página de controladores aparece un EVK de BLE para iOS (SmartCardIO) con soporte APDU extendido desde iOS 9.0. R (resultados de búsqueda de acs.com.hk y documentos de terceros; la página directa dio 403). Fuentes: https://www.acs.com.hk/en/driver/403/acr1255u-j1-acs-secure-bluetooth®-nfc-reader/ y https://ssweb1.azurewebsites.net/whitepapers/ACR1255U-J1.pdf
- Que el lector deje pasar los comandos nativos de DESFire y de la NTAG 424 DNA (autenticación AES, SDM) a través del EVK de iOS: **no confirmado**. Había un hilo de NXP sobre TapLinx con DESFire EV2/EV3 en iOS sin respuesta visible. NV.
- En iPhone, un lector externo evita la restricción de Core NFC y de Safari, pero Apple no lo documenta: depende del SDK del fabricante y de que la app sea nativa (o de un puente). NV para PWA pura; la ruta Web Bluetooth/WebUSB en Safari iOS no está disponible según mi conocimiento previo (NV).
- En Android, un lector USB o Bluetooth con PC/SC o SDK propio funciona desde app nativa; desde PWA solo mediante Web USB o Web Bluetooth de Chrome, que no verifiqué. NV.
- Otros fabricantes (HID, Identiv, Feitian) y la compatibilidad concreta con iPad por USB-C: no investigados. NV.

---

## 6. Tabla: qué garantía da cada mecanismo

| Mecanismo | Qué prueba al servidor | Qué NO prueba | Plataforma y versión mínima | ¿Sirve a PWA pura? | Marca |
|---|---|---|---|---|---|
| Web NFC + NDEF (URL SUN de NTAG 424 DNA) | Que una etiqueta física con clave AES conocida por el servidor estuvo presente en una lectura (contador y CMAC). Es prueba de la etiqueta. | Identidad del teléfono. Con la etiqueta clonada por lectura de URL, el contador limita la repetición. No autentica a la etiqueta de forma interactiva. | Chrome 89 en Android (V). iOS: no | Sí en Android; no en iOS | V (Web NFC), NV (combinación con SUN) |
| App nativa Android + `IsoDep` | Autenticación AES interactiva con la etiqueta (desafío-respuesta) | Identidad del teléfono por sí sola | Android, API 10 o posterior para lectura/escritura (V) | No, requiere contenedor | V |
| App nativa iOS + `NFCTagReaderSession` ISO 7816 | Igual que la anterior en iPhone | Identidad del teléfono | iOS 13 o posterior; iPhone con NFC (V) | No | V (API); NV (prueba con NTAG 424 DNA) |
| Lectura en segundo plano iOS | Solo que se leyó una URL y se abrió un enlace | Cualquier cosa sobre el dispositivo | iPhone XS o posterior (V) | Abre Safari, no la PWA | V |
| Android Key Attestation | Clave generada en hardware (TEE o StrongBox), propiedades de la clave, versión de SO y parche, estado de arranque; con propietario de dispositivo, identificadores de hardware | Que la app sea la tuya (se comprueba con el nombre de paquete y el certificado de firma dentro de la extensión: NV); que el usuario sea quien dice | Hardware desde Android 7.0 con GMS (V); obligatoria desde 8.0 (V) | No | V |
| Play Integrity API | Dispositivo certificado, app reconocida por Play, licencia de Play; opcionalmente parche reciente y riesgo de acceso | Que la clave del dispositivo sea única y estable; no funciona sin GMS/Play (inferencia) | Android 6.0 o posterior con biblioteca reciente (V); `MEETS_STRONG_INTEGRITY` Android 13 o posterior (V) | No | V |
| Apple App Attest | Clave en Secure Enclave, certificada por Apple, de una instancia de tu app (App ID) | Persistencia: se pierde al reinstalar o restaurar (V). No identifica usuario | iOS 14 o posterior (V) | No | V |
| DeviceCheck (2 bits) | Que Apple reconoce un token de dispositivo y guarda dos bits por dispositivo y desarrollador | Integridad de la app | Disponible en iOS (versión: no leída) | No | V (mecanismo) |
| Passkey WebAuthn (sincronizable) | Posesión de una credencial de un proveedor de credenciales | **No demuestra un dispositivo concreto** (puede sincronizarse) | Android 9 o posterior con Credential Manager (V) | Sí | V (sincronización), NV (atestación) |
| Passkey o clave FIDO2 ligada al dispositivo con atestación `direct`/`enterprise` | Modelo de autenticador y, según el caso, hardware | Depende de política y navegador | — | Sí, con restricciones | NV |
| Modo propietario de dispositivo + MDM (Android) | Que el terminal está inscrito, bajo política, con kiosco y borrado remoto | No es un secreto criptográfico por sí solo; combinar con Key Attestation | Android 5.0 o posterior (lock task, V) | No (necesita agente) | V |
| MDM supervisado de Apple | Inscripción, supervisión, borrado remoto | Condiciones exactas no leídas | — | No | NV |

Reglas de decisión derivadas (para el equipo, no son hechos de fuente):
1. Una PWA pura **no puede** dar garantía de dispositivo mayor que «clave WebCrypto/WebAuthn del navegador», salvo claves de seguridad FIDO2 físicas con atestación. Ni Play Integrity ni App Attest ni Key Attestation son accesibles desde el navegador.
2. Para garantía alta hace falta contenedor nativo (Android e iOS) con Key Attestation y App Attest, y MDM para el kiosco y el borrado.
3. En iPhone, la lectura NFC fiable de la NTAG 424 DNA exige app nativa o lector externo. En Android la PWA basta para la prueba SUN.
4. Esto responde a la decisión abierta del CLAUDE.md sobre «PWA pura o contenedor nativo» y sobre el mecanismo de «HMAC ligado a hardware»: la evidencia leída apunta a contenedor nativo para los niveles Industrial y Crítico, y PWA para el nivel Liviano con garantía baja y declarada.

---

## 7. Huecos y dudas

1. **Web NFC con NTAG 424 DNA**: sin fuente que lo confirme de extremo a extremo. Prueba de laboratorio necesaria en Android (varias marcas, incluidas Ulefone y Oukitel: no hay dato sobre su soporte NFC ni si Chrome recibe la etiqueta antes de que el sistema abra la URL).
2. **Efecto de Android 16/17** (URL http/https lanza `ACTION_VIEW`, notificación «abrir enlace» en 17) sobre la lectura con Web NFC con la página en primer plano: no declarado. Puede romper el flujo de «tocar y continuar». Verificar con dispositivos Android 16 y 17.
3. **iOS y NTAG 424 DNA con `NFCTagReaderSession`**: un hilo del foro de Apple sugiere detección fallida; sin resolución leída. Probar con AID `D2760000850101` incluido y excluido, e iPhone reales.
4. **Safari y PWA instalada en iOS**: ausencia de Web NFC solo por conocimiento previo (NV). Falta confirmar con caniuse o WebKit si hay novedades en iOS 26.
5. **Android Key Attestation**: no leí el esquema de la extensión (`source.android.com` bloqueado). Falta confirmar campos de estado de arranque verificado, parche, y nivel de seguridad, y qué versiones de Android los exponen. También las versiones mínimas de `ID_TYPE_*`.
6. **Play Integrity en terminales sin Google Play Services** (típicos de PDA baratas con ROM propia): no declarado. Si el parque incluye esos equipos, solo queda Key Attestation (si la raíz es la de Google, lo cual no ocurrirá sin certificación GMS: «Google no hace ninguna afirmación»).
7. **Apple Business Manager, supervisión, Lost Mode, `EraseDevice`, Managed Device Attestation y Declarative Device Management**: sin lectura primaria. Imprescindible antes de prometer el borrado remoto en iOS.
8. **WebAuthn**: formatos de atestación, `enterprise`, política en navegadores y claves de seguridad: sin lectura primaria (W3C bloqueado).
9. **Knox y Zebra**: solo fuentes secundarias. Falta la lista de dispositivos compatibles con Knox Attestation y con StageNow/OEMConfig (versión de Android por modelo), y los precios (el estudio es sin tope pero conviene cuantificar). `docs.samsungknox.com` y `techdocs.zebra.com` hay que permitirlos en la red de la sesión.
10. **Lectores externos**: sin confirmar el paso de comandos nativos de DESFire/NTAG 424 DNA a través del SDK de iOS de ACS, ni alternativas de otros fabricantes ni la compatibilidad con iPad por USB-C. `www.acs.com.hk` devolvió 403.
11. **MDM europeos**: solo blogs y material de proveedor. Falta contrastar con los contratos y subencargados de tratamiento. APNs de Apple y los servicios de Google (FCM, Play Integrity) procesan datos fuera de la UE: implicación RGPD no analizada.
12. **Clave por reinstalación en iOS**: App Attest pierde la clave al reinstalar o restaurar. El diseño de «terminal registrado con clave propia» y la cadena SHA-256 deben contemplar la re-inscripción sin romper la trazabilidad.
13. **Cuotas y dependencia de terceros**: Play Integrity (10 000 solicitudes diarias por defecto) y la disponibilidad de Apple (el servidor de atestación de Apple) son puntos de fallo sin red. Lo que ocurre offline (principio del CLAUDE.md, sección 8) no está resuelto: ambas atestaciones requieren conexión en el momento de emitirlas; las aserciones de App Attest y las firmas con clave de Key Attestation sí pueden generarse sin red y verificarse después.
