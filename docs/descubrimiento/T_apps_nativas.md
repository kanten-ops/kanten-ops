# Descubrimiento: cómo hacer las apps nativas con una sola base de código compartida con la PWA

Fecha: 2026-11-29. Cumple la regla «Descubrimiento antes de construir» (CLAUDE.md, sección 9) para la decisión D-062, que ordena construir apps para iPhone, Android, tabletas y PDAs rugerizadas en modo kiosco en paralelo con la PWA, y que remite la elección de herramienta a esta nota. Marcas: **V** leído hoy en la fuente, con su URL; **R** fuente secundaria o recordado sin releer hoy; **NV** sin verificar. Toda estimación de esfuerzo es NV. El criterio de licencias es el de D-045: se adoptan MIT, ISC, BSD, Apache-2.0, PostgreSQL License, Zlib y CC0; LGPL solo como dependencia sin modificar; AGPL, GPL y BSL se estudian y no se incorporan; toda licencia no listada se decide al descubrirla.

## 1. Cómo se leyó y qué quedó fuera

Cada LICENSE se descargó con `curl` desde `raw.githubusercontent.com` y se leyó su cabecera [V]. Las versiones y fechas de publicación salen del registro de npm (`registry.npmjs.org`), de crates.io, de pub.dev y de `storage.googleapis.com/flutter_infra_release/releases/releases_linux.json` [V]. Las páginas de `developer.apple.com` y `developer.android.com` se leyeron con `curl`; las que se construyen con JavaScript (la documentación de Core NFC y de Xcode) devolvieron una carcasa vacía y no cuentan como leídas. La API de GitHub devolvió 403, así que no hay fechas de último commit ni estrellas, y el «mantenimiento» se mide por la fecha de la última versión publicada.

Tres hosts no se pudieron leer. `support.google.com` no resuelve desde esta sesión, de modo que la tarifa de Google Play y su política de ubicación se toman de un resumen de búsqueda [R] y quedan por contrastar con la página oficial (hay que permitir ese host en la red de la sesión). `capacitorjs.com`, `nextjs.org`, `tauri.app` y `docs.flutter.dev` tampoco responden; se sustituyó por los repositorios de documentación en GitHub (`ionic-team/capacitor-docs`, `vercel/next.js`, `tauri-apps/plugins-workspace`), que sí se leyeron [V]. No se leyó la política de Google sobre apps de control horario ni la lista completa de «Data safety». No se contrató ni se registró nada.

Un aviso sobre las versiones de Capacitor. La rama `main` de su repositorio de documentación ya describe **Capacitor 9** (exige Xcode 27.0 y Android Studio 2026.1.4), pero la versión estable en npm sigue siendo la 8.6.3 y la 9 va por `9.0.0-rc.1` [V, npm, 2026-11-25]. Esta nota propone la 8.x estable, y todos los plugins leídos declaran compatibilidad con la mayor 8.

## 2. Qué se reutiliza de lo que ya existe en el repositorio

La PWA actual es Next 16.4.6 con React 19.3.1, next-intl, Serwist y una cabecera de seguridad propia en `next.config.ts` [V, lectura del repositorio]. No hay todavía lógica de negocio en `src/`: solo la página inicial, la página sin conexión, el manifiesto y el service worker. Eso es una ventaja, porque la decisión de arquitectura se toma antes de escribir las pantallas. De los estudios previos se reutilizan tres piezas. La cola de eventos del experimento `experimentos/sin-red/cola.js` (69 líneas sobre Dexie, con cifrado AES-GCM y deduplicación por `event_id`) ya separa «crear», «contar» y «subir», y D-061 pidió dejar el almacenamiento detrás de una interfaz para pasar a SQLite. La nota `1_3_dispositivos_y_verificador.md` fija que el dispositivo firma con ECDSA P-256 y SHA-256 los bytes exactos del campo `contenido`, y que el servidor verifica con Web Crypto en una función de borde; la firma de Web Crypto es la concatenación de r y s en 64 bytes (formato P1363) [V, esa nota]. Y el verificador de la placa NTAG 424 DNA vive en el servidor, de modo que el móvil solo necesita **leer la URL NDEF** y enviarla, como pide la tarea.

## 3. Lo que Kanten necesita de una app nativa

La lista sale de D-061 y D-062 y de la tarea. Se numera para poder cruzarla con cada opción.

| Letra | Capacidad | Detalle |
|---|---|---|
| a | NFC | Leer la URL NDEF de una NTAG 424 DNA con SDM/SUN en iPhone y Android, sin autenticar con claves en el móvil. Lectura avanzada opcional |
| b | Almacenamiento | SQLite cifrado o equivalente con una cola de eventos fiable |
| c | Atestación y claves | App Attest (iOS), Play Integrity (Android), clave ECDSA P-256 en Secure Enclave o Keystore para firmar eventos |
| d | Segundo plano | Enviar la cola cuando haya red, sin depender de que la persona abra la app |
| e | Kiosco | Android lock task o dispositivo propietario; alternativa en iPad |
| f | Geolocalización | Posición puntual en el fichaje con permiso explicado, y geocerca evaluada en local |
| g | Notificaciones | Locales y remotas |
| h | Bluetooth | Puente de cuadrilla: el supervisor recolecta eventos de otros dispositivos |
| i | Cámara | Escanear QR |

## 4. Las cinco opciones comparadas

### 4.1 Licencia y mantenimiento de la herramienta

| Opción | Licencia leída | Marca | Última versión y fecha | Fuente |
|---|---|---|---|---|
| Capacitor | MIT, «Copyright (c) 2017-present Drifty Co.» | V | `@capacitor/core` 8.6.3, 2026-11-25; 9.0.0-rc.1 el mismo día | https://raw.githubusercontent.com/ionic-team/capacitor/main/LICENSE y https://registry.npmjs.org/@capacitor%2Fcore |
| React Native con Expo | Expo: MIT, «Copyright (c) 2015-present 650 Industries». React Native: MIT, «Copyright (c) Meta Platforms» | V | `expo` 58.1.0, 2026-11-26; `react-native` 0.88.1, 2026-10-27 | https://raw.githubusercontent.com/expo/expo/main/LICENSE y https://raw.githubusercontent.com/facebook/react-native/main/LICENSE |
| Flutter | BSD de tres cláusulas, «Copyright 2014 The Flutter Authors» (texto de la licencia leído). Dart SDK: también BSD, «Copyright 2012, the Dart project authors» | V | Flutter estable 3.50.1, 2026-11-20 | https://raw.githubusercontent.com/flutter/flutter/master/LICENSE y https://storage.googleapis.com/flutter_infra_release/releases/releases_linux.json |
| Nativo puro Swift y Kotlin | Swift: Apache-2.0 con «Runtime Library Exception» (la cláusula aparece en el archivo). Kotlin: Apache-2.0 | V | Kotlin: último publicado en Maven Central 2.5.0-RC2, 2026-11-25 (versión candidata). Swift: no se leyó | https://raw.githubusercontent.com/swiftlang/swift/main/LICENSE.txt, https://raw.githubusercontent.com/JetBrains/kotlin/master/license/LICENSE.txt y https://repo1.maven.org/maven2/org/jetbrains/kotlin/kotlin-stdlib/maven-metadata.xml |
| Tauri móvil (v2) | Doble: Apache-2.0 o MIT. El `LICENSE.spdx` del repositorio declara ambas; los archivos `LICENSE_MIT` y `LICENSE_APACHE` no están en la raíz de la rama leída, y crates.io marca `Apache-2.0 OR MIT` | V (SPDX y crates.io), texto de licencia no leído | crate `tauri` 2.13.0, 2026-11-28 | https://raw.githubusercontent.com/tauri-apps/tauri/dev/LICENSE.spdx y https://crates.io/api/v1/crates/tauri |

Todas son permisivas según D-045. Las cinco están mantenidas con publicaciones de las últimas semanas, así que el mantenimiento no discrimina. Lo que discrimina es el ecosistema de plugins y cuánto del código de la PWA sobrevive.

### 4.2 Cómo reutiliza el código de la PWA

**Capacitor** empaqueta una aplicación web dentro de un WebView (WKWebView en iPhone, el WebView del sistema en Android) y expone los plugins nativos por un puente de JavaScript. El código de React y Next se reutiliza casi entero, con una condición que la documentación de Next fija: la app debe exportarse como sitio estático (`output: 'export'`). Esa exportación **no admite** Server Actions, rewrites, `headers()`, el archivo `proxy` (antes middleware), rutas dinámicas sin `generateStaticParams()` ni Route Handlers que dependan de la petición [V, https://raw.githubusercontent.com/vercel/next.js/canary/docs/01-app/02-guides/static-exports.mdx, líneas 284 a 301]. En el repositorio actual solo choca `headers()` en `next.config.ts`, y el servicio de Serwist, que dentro del WebView no hace falta porque los archivos van empaquetados. Como el cliente de Kanten habla con Supabase desde el navegador y el servidor es la base de datos, la exportación estática encaja con la arquitectura. Apple lo exige además por otra razón: la guía 4.2 dice que una app debe ir más allá de «un sitio web reempaquetado» [V, https://developer.apple.com/app-store/review/guidelines/], de modo que cargar la PWA remota con `server.url` no es una opción para la tienda; los archivos van dentro del binario y la app aporta funciones nativas (NFC, claves, atestación, kiosco) que justifican su existencia.

**React Native con Expo** comparte el lenguaje (TypeScript), React y la lógica sin interfaz (cola, reglas de política, serialización canónica, cliente de Supabase), pero **no comparte las pantallas con Next**: se escriben con componentes nativos (`View`, `Text`) y no con HTML y CSS, y los componentes de shadcn/ui, Recharts, TanStack Table y MapLibre GL JS que el catálogo adopta para el panel no corren en React Native. Expo Router puede generar una versión web con react-native-web, pero eso reemplazaría a Next, no lo reutilizaría. En la práctica son dos capas de interfaz (web para supervisores y administradores, nativa para operarios) con lógica común, y eso exige separar la lógica en un paquete sin dependencia de DOM.

**Flutter** usa Dart: no comparte código con la PWA de Next. Su compilación web podría sustituir a la PWA, pero contradiría el catálogo (shadcn, MapLibre, Serwist) y D-061, que mantiene la PWA como canal. Duplica toda la lógica de dominio (cadena de hashes, política, cola) en otro lenguaje.

**Nativo puro** no comparte nada con la PWA: tres bases de código (TypeScript, Swift, Kotlin) con la misma lógica de cola, serialización canónica y reglas de política, y tres suites de pruebas. Es la mejor integración con el sistema y el peor reparto de esfuerzo para un equipo pequeño.

**Tauri móvil y PWA envuelta mínima.** Tauri 2 genera apps para iOS y Android con un WebView y un núcleo en Rust; su documentación y sus plugins oficiales cubren NFC, biometría, lector de códigos, geolocalización y SQL en Android y iOS [V, READMEs de https://github.com/tauri-apps/plugins-workspace]. La reutilización de la interfaz es la misma que en Capacitor (también exige una exportación estática), pero el núcleo es Rust y la capa nativa a medida se escribe en Rust más Kotlin y Swift. Cada plugin leído exige Rust 1.65 como mínimo y los de geolocalización y SQL piden Rust 1.94 [V], y aquí no hay experiencia ni herramientas de Rust. La «PWA envuelta mínima» sin plugins (un WebView que carga la PWA) no sirve: no da ninguno de los puntos a a h y arriesga la guía 4.2.

### 4.3 Soporte de lo que Kanten necesita

Resumen por opción. «Plugin» significa que existe un paquete mantenido y leído; «propio» significa código nativo que hay que escribir; «parcial» indica una limitación leída.

| Capacidad | Capacitor 8 | React Native + Expo | Flutter | Nativo puro | Tauri 2 móvil |
|---|---|---|---|---|---|
| a NFC, leer URL NDEF | Plugin (MPL-2.0 u otros), o propio | Plugin `react-native-nfc-manager` (MIT) | Plugin `nfc_manager` (MIT) | Core NFC y NfcAdapter | Plugin oficial `tauri-plugin-nfc` |
| a NFC avanzado (APDU ISO 7816) | Propio en iPhone; el plugin leído no lo cubre | Plugin: «NDEF, NFC-A, ISO-DEP» en ambas plataformas | Plugin `nfc_manager` (no se leyó el alcance) | Directo | No se leyó el alcance |
| b SQLite cifrado | Plugin SQLCipher (MIT) | `expo-sqlite`, `op-sqlite` (MIT) | `drift`, `sqflite_sqlcipher` | GRDB o SQLCipher, Room | `tauri-plugin-sql` sin cifrado leído |
| c Clave en hardware | Plugin P-256 (MIT) | Módulo propio o `react-native-keychain` | `flutter_secure_storage`, P-256 propio | Directo | Propio |
| c App Attest y Play Integrity | Plugins (MPL-2.0, MIT) | `@expo/app-integrity` (MIT) | Propio o paquete no evaluado | Directo | Propio |
| d Segundo plano | Parcial (ver 5.4) | `expo-background-task` | `workmanager` | Directo | Propio |
| e Kiosco Android | Parcial; hace falta código propio | Propio | Propio | Directo | Propio |
| f Geolocalización | Plugin oficial (MIT) | `expo-location` | `geolocator` (MIT) | Directo | Plugin oficial |
| g Notificaciones | Plugins oficiales (MIT) | `expo-notifications` | `firebase_messaging` | Directo | Parcial |
| h Bluetooth, rol central | Plugin (MIT) | `react-native-ble-plx` (MIT, última versión 2026-02-18) | `flutter_reactive_ble`; `flutter_blue_plus` tiene licencia propia no permisiva | Directo | Sin plugin leído |
| h Bluetooth, rol periférico | No hay plugin leído; propio | No evaluado | No evaluado | Directo | No evaluado |
| i Cámara y QR | Plugins (MIT, Apache-2.0) | `expo-camera`, `vision-camera` (MIT) | `mobile_scanner` (BSD-3) | Directo | Plugin oficial |

Las licencias y versiones de cada paquete se detallan en la sección 5 para Capacitor, que es la opción propuesta; para las demás opciones solo se leyeron las licencias que aparecen en esta tabla (`nfc_manager` MIT, `geolocator` MIT, `mobile_scanner` BSD-3, `drift` MIT y `react-native-nfc-manager` MIT, todas por su archivo LICENSE [V]) y las fechas de última versión (`nfc_manager` 4.4.0 de 2026-11-15, `geolocator` 14.1.2 de 2026-10-19, `drift` 2.35.4 de 2026-11-08 y `mobile_scanner` 7.5.0 de 2026-11-01 en pub.dev; `react-native-nfc-manager` 4.3.0 de 2026-11-16 y `@expo/app-integrity` 58.0.2 de 2026-10-01 en npm [V]). Dos hechos de esa tabla pesan en la decisión. `react-native-nfc-manager` declara compatibilidad con ISO-DEP y NDEF en iOS y Android, pero exige la Nueva Arquitectura de React Native 0.76 o superior y una compilación de desarrollo de Expo, no Expo Go [V, README]. Y `flutter_blue_plus` publica su licencia como «FlutterBluePlus License 1.6», que reserva la libertad amplia para uso personal, investigación y educación [V, https://raw.githubusercontent.com/boskokg/flutter_blue_plus/HEAD/LICENSE.md]; no está en la lista de D-045 y por tanto no se adopta.

## 5. Capacitor en detalle: plugins, licencias y lo que hay que escribir

### 5.1 Plugins leídos

Todas las licencias de la columna «Licencia» salen del archivo LICENSE del repositorio o, donde se indica, del campo `license` del registro de npm. Las fechas son las de la última versión publicada.

| Función | Plugin y versión | Licencia | Marca | Mantenimiento | Notas leídas |
|---|---|---|---|---|---|
| Núcleo | `@capacitor/core`, `ios`, `android`, `cli` 8.6.3 | MIT | V | 2026-11-25 | Exige Node 22 o superior en el CLI [V, registro]. Gestor de dependencias por defecto en iOS: Swift Package Manager desde Capacitor 8 [V, `capacitor-docs`] |
| NFC (a) | `@capgo/capacitor-nfc` 8.3.11 | **MPL-2.0** (archivo LICENSE: «Mozilla Public License Version 2.0») | V | 2026-11-14 | Escanea y escribe NDEF; sesión NDEF por defecto en iPhone y sesión de etiqueta opcional con el permiso `com.apple.developer.nfc.readersession.formats`; en iPhone `transceive` solo admite comandos ISO 15693 o MIFARE, no APDU de ISO 7816 [V, README]. Anuncia «Standard NFC Forum Tags (Type 1-4)» y no menciona NTAG 424 DNA ni SDM |
| NFC alternativo | `@exxili/capacitor-nfc` 0.0.14 | MIT según npm; su repositorio no tiene LICENSE en la raíz | R | 2026-09-07 | Versión 0.0.x, solo lee y escribe NDEF |
| NFC de pago | `@capawesome-team/capacitor-nfc` | MIT declarada, pero distribuido como «Sponsorware», sin paquete público en npm (404); su repositorio está marcado como obsoleto y movido a un monorepo | V (README y 404 de npm) | n/a | No se usa: el código solo está disponible para patrocinadores y pide no redistribuirlo |
| SQLite cifrado (b) | `@capacitor-community/sqlite` 8.1.1 | MIT | V | 2026-08-06 | Cifrado con SQLCipher en Android e iOS; en web usa IndexedDB sin cifrado. Avisa de que SQLCipher puede exigir una autoclasificación anual de exportación de cifrado en EE. UU. SQLCipher es BSD de Zetetic [V, https://raw.githubusercontent.com/sqlcipher/sqlcipher/master/LICENSE.md] |
| Clave de hardware (c) | `@perfood/capacitor-crypto-api` 8.0.0 | MIT | V | 2026-01-22 (hace diez meses) | Claves P-256 en Secure Enclave y en StrongBox o TEE; firma ECDSA, ECDH y derivación; devuelve la firma en DER y trae `derToP1363` [V, README] |
| Clave de hardware, alternativa | `@aparajita/capacitor-secure-storage` 8.0.1 | MIT | V | 2026-09-23 | Guarda secretos en Keychain y Keystore. Sirve para la clave del cifrado de SQLite |
| Atestación (c) | `@capgo/capacitor-app-attest` 8.2.21 | **MPL-2.0** | V | 2026-11-13 | App Attest en iPhone y Play Integrity Standard en Android con una API común (`prepare`, `createAttestation`, `createAssertion`); `createAssertion` firma la carga útil de cada petición. Exige validar todo en el servidor |
| Atestación Android | `@capawesome/capacitor-app-integrity` 0.1.2 | MIT (LICENSE del paquete en el monorepo) | V | 2026-09-02 | Solo Play Integrity; versión 0.1.x |
| Atestación Android | `@capacitor-community/play-integrity` 8.0.0 | MIT según npm; no se encontró LICENSE en la raíz de su repositorio | R | 2025-12-26 | |
| Atestación, verificación en servidor | `node-app-attest` 2.2.0 | MIT | V | 2026-11-13 | Implementa la verificación de App Attest en JavaScript |
| Segundo plano (d) | `@capacitor/background-runner` 4.0.0 | MIT | V | 2026-10-30 | Ejecuta JavaScript fuera del WebView; en iPhone exige los modos de fondo «Background fetch» y «Background processing» y registrar la tarea en `AppDelegate.swift` [V, README] |
| Segundo plano | `@capawesome/capacitor-background-task` 8.0.3 | MIT | V | 2026-09-02 | Tiempo corto al pasar a segundo plano (alcance exacto NV) |
| Kiosco Android (e) | `@capgo/capacitor-android-kiosk` 8.3.5 | **MPL-2.0** | V | 2026-11-12 | Modo inmersivo, bloqueo de teclas, «establecer como lanzador» y reinicio de la app tras arrancar. **No** habla de lock task ni de dispositivo propietario [V, README]. Para iPad remite a «Acceso guiado» |
| Geolocalización (f) | `@capacitor/geolocation` 8.2.6 | MIT (repositorio `ionic-team/capacitor-geolocation`) | V | 2026-11-27 | Posición puntual en primer plano |
| Notificaciones (g) | `@capacitor/local-notifications` 8.3.1 y `@capacitor/push-notifications` 8.1.3 | MIT | V | 2026-08-19 y 2026-10-02 | Las remotas dependen de FCM y APNs; `@capacitor-firebase/messaging` 8.6.0 (Apache-2.0) es la alternativa de FCM |
| Bluetooth (h) | `@capacitor-community/bluetooth-le` 8.4.0 | MIT | V | 2026-11-18 | **Solo rol central**: no anuncia ni sirve GATT. Remite a otros plugins para el rol periférico. En iPhone exige `NSBluetoothAlwaysUsageDescription` |
| Cámara y QR (i) | `@capacitor/barcode-scanner` 3.1.5 (MIT, «Copyright (c) 2024 OutSystems») y `@capacitor-mlkit/barcode-scanning` 8.2.2 (Apache-2.0) | MIT y Apache-2.0 | V | 2026-11-27 y 2026-10-31 | El segundo usa ML Kit de Google; las condiciones de ML Kit no se leyeron (NV) |
| Almacén de preferencias | `@capacitor/preferences` 8.0.1 | MIT | V | 2026-02-12 | Para configuración pequeña, no para la cola |

**Licencia MPL-2.0 y D-045.** Tres de los plugins más útiles (NFC, App Attest y kiosco) son de Capgo y están bajo MPL-2.0, que no figura en la lista de D-045. La MPL-2.0 es un copyleft por archivo: obliga a publicar los cambios que se hagan a los archivos del propio plugin, pero no contagia el código de la app que los usa. Se propone tratarla igual que la LGPL: se admite como dependencia **sin modificar**, anotada en el catálogo, y si hubiera que tocar sus archivos se reimplementa. Es una decisión del equipo de construcción que debe registrarse; mientras tanto ninguno de esos tres plugins pasa a la compilación de producción. Además, el README de Capgo anuncia que sus plugins se mantienen «con uso intensivo de IA» y que una persona revisa más de 50 solicitudes al día [V]; no es un defecto, pero implica un ritmo de cambios alto que obliga a fijar versiones exactas.

### 5.2 Lo que ningún plugin leído resuelve y hay que escribir

**Lectura de la URL SDM en iPhone con garantías.** El plugin de Capgo lee mensajes NDEF con `NFCNDEFReaderSession`. Una NTAG 424 DNA con SDM expone un archivo NDEF cuyo contenido (UID, contador y MAC de la URL) se genera en cada lectura; que la sesión NDEF de Core NFC lo entregue correctamente es plausible y es lo que hace la lectura de cualquier etiqueta con SDM [R], pero **ningún plugin leído lo prueba** y hay que comprobarlo con una placa real (paso 4 del orden de construcción). Si el plugin falla, el plan B es un plugin propio de unas pocas decenas de líneas en Swift (`NFCNDEFReaderSession` o `NFCTagReaderSession` con selección de la aplicación NDEF) y otro en Kotlin (`NfcAdapter.enableReaderMode`, que además evita que Android abra otras aplicaciones al acercar la placa) [R]. Para la lectura avanzada con autenticación de claves, ya descartada del móvil por diseño, haría falta ISO 7816 con identificadores de aplicación declarados en `Info.plist`, y eso tampoco lo cubre ningún plugin leído.

**Firma de eventos con clave de hardware.** `capacitor-crypto-api` cubre la generación y la firma P-256, pero su última versión tiene diez meses, no admite atestación de clave en Android y devuelve la firma en DER, de modo que el servidor debe aceptar DER o convertir a P1363 (el plugin trae el conversor). Hay que escribir la capa que firma exactamente los bytes de `contenido`, que adjunta la cadena de certificados de atestación de la clave en Android y que registra el identificador de clave de App Attest en iPhone. Esa capa es TypeScript sobre los plugins; solo se baja a Swift o Kotlin si el plugin resulta insuficiente.

**Atestación en servidor.** Los plugins solo producen tokens. La verificación de App Attest (cadena de certificados de Apple, contador, identidad de la app) y la decodificación de Play Integrity (que se hace con una llamada a un servicio de Google) viven en una función de borde y en nuevas tablas de `core`. Para la clave de hardware en Android existe otro camino sin Play Integrity: la atestación de claves de Keystore con cadena de certificados hasta la raíz de Google. La documentación de Android dice que ese esquema se aplica a los dispositivos «que han pasado las pruebas para llevar las aplicaciones de Google, incluido Google Play, y salieron con Android 7.0 o superior», y que la atestación no fue obligatoria hasta Android 8.0 [V, https://developer.android.com/privacy-and-security/security-key-attestation]. Un terminal rugerizado barato sin certificación de Google puede no tener cadena válida; el nivel de garantía de ese dispositivo debe bajar y declararse (`attestation_level`), no fallar en silencio.

**Kiosco Android real.** El plugin de Capgo da pantalla inmersiva y un lanzador, que es una barrera débil. El lock task de Android exige que una aplicación controladora de política de dispositivo (DPC) incluya el paquete en la lista permitida con `DevicePolicyManager.setLockTaskPackages()`; sin DPC, `startLockTask()` degrada a «fijar pantalla», del que la persona puede salir cuando quiera [V, https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode]. La misma guía admite un único paquete que combina kiosco y mini DPC. Hay que escribir en Kotlin ese mini DPC (receptor de administración del dispositivo, lista de paquetes, inicio de lock task, relanzado tras reinicio) y un plugin de Capacitor que lo exponga. Convertir un terminal en dispositivo propietario exige un procedimiento de aprovisionamiento con el dispositivo recién restablecido (por ejemplo `adb shell dpm set-device-owner`) [R, sin leer hoy], y muchas PDAs rugerizadas traen su propio gestor de dispositivos, que puede ser alternativa [NV]. En iPad la alternativa leída es «Acceso guiado», un ajuste del sistema que activa la persona o un MDM [R, README del plugin de Capgo]; no existe API de la app para activarlo sin gestión de dispositivos [NV].

**Bluetooth periférico para el puente de cuadrilla.** El rol central ya lo cubre el plugin leído, pero un supervisor que «recolecta» eventos de otros móviles necesita que alguno de los dos extremos sea periférico (anuncio y servidor GATT), y eso no está cubierto. La alternativa más corta es NFC entre dispositivo y placa o QR entre pantallas. Se propone dejar el puente de cuadrilla fuera de la primera ronda (es el modelo 4 de CLAUDE.md, no el del piloto) y decidirlo con una prueba aparte.

**Envío en segundo plano.** `background-runner` ejecuta JavaScript fuera del WebView pero **sin acceso al DOM**, y no se leyó si puede abrir la base SQLite que usa el plugin de la app (NV). En iPhone los trabajos de fondo los planifica el sistema, sin garantía de hora [R]. El diseño debe asumir que la cola se vacía casi siempre al abrir la app y al pasar a segundo plano, y que el envío periódico es un extra. Eso es coherente con el servidor idempotente (CLAUDE.md, sección 8): un reenvío tardío no duplica eventos.

### 5.3 Lo que Capacitor no cambia

El almacenamiento web no es seguro frente al sistema operativo: la guía de almacenamiento de Capacitor dice que el sistema reclama el almacenamiento local de los WebView si falta espacio, que lo mismo ocurre con IndexedDB en iOS, y que la solución es SQLite nativo [V, https://raw.githubusercontent.com/ionic-team/capacitor-docs/main/docs/main/guides/storage.md]. Eso refuerza lo que ya midió el propietario con la PWA: en la app nativa la cola va en SQLite cifrado, no en Dexie. La PWA conserva Dexie detrás de la misma interfaz.

## 6. Compilar e instalar en un iPhone y un Android propios desde un Mac

### 6.1 Android, sin coste

Instalar en un Android propio no cuesta nada. Android Studio es gratuito, y la documentación oficial indica activar «Opciones de desarrollador» y «Depuración USB» en el dispositivo y conectarlo por cable o por Wi-Fi [V, https://developer.android.com/studio/run/device]. En macOS no hace falta instalar un controlador USB [V, misma página]. La documentación de Capacitor pide Android Studio y el SDK de Android para un nivel de API 26 o superior (para Capacitor 9) y señala que el JDK lo instala Android Studio [V, `capacitor-docs`]. El APK de depuración se instala sin cuenta de Google. Con eso se prueban NFC, cámara, ubicación, SQLite cifrado y la clave en Keystore. La atestación con Play Integrity necesita un proyecto de Google Cloud y, para que el veredicto de aplicación sea «reconocido», que la app esté en Google Play, incluso en una pista de prueba interna [R]; sin eso el servidor verá un veredicto de versión no reconocida [NV].

### 6.2 iPhone: lo que se puede y lo que no sin pagar

Aquí la tarea tiene una trampa, y se lee en la propia tabla de Apple. La página «Compare memberships» indica que registrarse gratis con un Apple Account da acceso a **pruebas en dispositivo con Xcode** (la misma marca de acceso que los miembros de pago) [V, https://developer.apple.com/support/compare-memberships/]. Pero la tabla «Supported capabilities (iOS)» muestra que las capacidades **App Attest, Near Field Communication (NFC) Tag Reading, Push notifications y Associated domains solo están disponibles con el programa de pago** (columnas ADP y ADEP), mientras que «Background modes», «Data protection», «Keychain sharing» y «Wireless Accessory Configuration» sí lo están con la cuenta gratuita [V, https://developer.apple.com/help/account/reference/supported-capabilities-ios, leído hoy en el HTML de la tabla].

La consecuencia es directa. Con la cuenta gratuita de Apple se puede compilar e instalar en un iPhone propio y probar: la app y el WebView, SQLite cifrado, ubicación puntual, cámara y QR, Bluetooth en rol central, segundo plano y una clave P-256 del Secure Enclave. **No se puede** leer una placa NFC con la app, ni probar App Attest, ni recibir notificaciones remotas. En un iPhone sin cuenta de pago, la lectura de la placa sigue siendo posible con la app «Cámara» o el lector del sistema (lectura en segundo plano de etiquetas con URL), pero eso no ejercita la app. La instrucción de D-062, «sin pagar cuentas de tienda», choca con la lectura NFC y la atestación en iPhone: ambas exigen el Apple Developer Program (**99 USD al año** [V, https://developer.apple.com/programs/, «$99 annual membership»]). Esa membresía no es publicar en la App Store, pero cuesta lo mismo y requiere la aprobación del propietario. Este es el punto principal de las preguntas abiertas.

Además, una app firmada con cuenta gratuita caduca a los pocos días y hay que reinstalarla, y el número de apps instaladas está limitado [R, lo conocido de «Personal Team»; la página de Apple que lo detalla se construye con JavaScript y no se pudo leer, NV]. Hace falta activar el «Modo desarrollador» en el iPhone y conectarlo al Mac con cable [R, NV]. Xcode se instala desde la App Store de Mac, junto con las herramientas de línea de comandos; Capacitor 8 usa Swift Package Manager y no requiere CocoaPods [V, `capacitor-docs`].

### 6.3 Qué cuestan las cuentas, según sus páginas

| Cuenta | Precio | Marca | Fuente | Nota |
|---|---|---|---|---|
| Apple Developer Program | 99 USD anuales | V | https://developer.apple.com/programs/ | Incluye App Store Connect y TestFlight. La inscripción gratuita con un Apple Account solo da pruebas en dispositivo con Xcode (ver 6.2) |
| Google Play Console | 25 USD, pago único, igual para cuentas personales y de organización | R, resumen de búsqueda de la página oficial de Google | https://support.google.com/googleplay/android-developer/answer/6112435 (no se pudo leer: el host no resuelve en esta sesión) | Las cuentas personales creadas después del 13 de noviembre de 2023 deben hacer una prueba cerrada con al menos 12 personas durante 14 días continuos antes de publicar, y las cuentas de organización están exentas pero piden un número D-U-N-S [R, misma búsqueda; contrastar con la página de Google] |

Ninguna cuenta se contrató ni se creó. Para un producto de empresa conviene la cuenta de organización de Google, que exige tener entidad (aprobación 10 del plan), y la de Apple a nombre de la organización, que pide un número D-U-N-S [NV, no leído hoy].

## 7. Qué exige la revisión de tienda para una app de control horario con ubicación

Se leyeron las guías de revisión de Apple y la documentación de Android sobre ubicación. Las políticas de Google Play no se pudieron leer.

**Apple** [V, https://developer.apple.com/app-store/review/guidelines/]:

* **5.1.1(i)** exige enlace a una política de privacidad en los metadatos de App Store Connect y dentro de la app, que identifique qué datos se recogen, cómo y para qué, a qué terceros (incluidos SDK de analítica) se comparten, la retención y borrado, y cómo se revoca el consentimiento o se pide el borrado.
* **5.1.1(ii)** exige consentimiento y cadenas de propósito claras para la ubicación y la cámara; **5.1.1(iii)** pide minimizar datos; **5.1.1(iv)** pide respetar la negativa y, «donde sea posible», ofrecer una alternativa (el ejemplo de la guía es que, si la persona no comparte ubicación, se le ofrezca escribir una dirección).
* **5.1.2(i)** dice que la app **no puede exigir** que se activen funciones del sistema, entre ellas los servicios de ubicación, para acceder a sus funciones. Esto es un conflicto potencial para una geocerca obligatoria. El diseño debe permitir fichar sin ubicación, con el evento marcado «sin posición» y la política del tenant decidiendo si lo acepta.
* **5.1.5** exige que la ubicación sea directamente relevante a las funciones de la app.
* **5.1.1(v)** exige ofrecer borrado de cuenta dentro de la app cuando la app permite crear cuentas. En Kanten las cuentas las crea la empresa, no la persona; hay que decidir cómo se compagina con el libro inmutable (PLAN_FASE_1.md, sección 7, fila «Borrado de datos personales frente al libro»: se destruye la clave por trabajador y la cadena sigue verificando).
* **4.2** pide funciones que la eleven por encima de un sitio web reempaquetado (ver 4.2).
* **4.2.6** rechaza las apps creadas con una plantilla o un servicio de generación de apps salvo que las envíe el proveedor del contenido, y admite un modelo de binario único que aloje a varios clientes. Para Kanten significa **una sola app multi-tenant** y no una app distinta por cliente.
* **5.1.1(ix)** pide que las apps de campos muy regulados las envíe una entidad jurídica y no un desarrollador individual. El control horario no figura en los ejemplos que da la guía, pero la cuenta debe ser de organización [NV].

**Android y Google Play.** La documentación de Android distingue ubicación en primer plano y en segundo plano. Una función que comparte la ubicación de forma continua, o que usa la API de geocercas (Geofencing), cuenta como **ubicación en segundo plano**, que Play restringe a las apps que la necesitan para su función principal y que cumplen requisitos de política adicionales [V, https://developer.android.com/training/location/permissions]. Kanten toma la posición solo en el instante del fichaje y evalúa la geocerca en el propio dispositivo con una lista local de sedes (CLAUDE.md, sección 2): eso es ubicación **en primer plano y puntual**, no la API de geocercas, y evita pedir el permiso de segundo plano y su formulario. Debe mantenerse así, y por eso conviene que la geocerca sea una comparación de distancia en TypeScript compartido con la PWA. La política de datos de Google (formulario «Seguridad de los datos», política de privacidad accesible y divulgación destacada antes de pedir ubicación) es lo que se conoce de forma general [R, NV], y hay que leerla con el host permitido antes de enviar nada.

**Para ambas.** Datos de contacto de soporte, política de privacidad pública a nombre de la entidad, descripción del uso de cada permiso y cuenta de demostración con datos ficticios para el revisor [NV, práctica habitual]. Los textos legales los prepara el abogado después de construir (CLAUDE.md, sección 9), y nada de esto se envía sin aprobación del propietario.

## 8. Comparación y decisión

| Criterio | Capacitor | React Native + Expo | Flutter | Nativo puro | Tauri móvil |
|---|---|---|---|---|---|
| Código compartido con la PWA de Next | Interfaz y lógica | Solo lógica | Ninguno | Ninguno | Interfaz y lógica |
| Lenguajes que el equipo debe dominar | TypeScript, más Swift y Kotlin para plugins propios | TypeScript, más módulos nativos | Dart | TypeScript, Swift, Kotlin | TypeScript, Rust, Swift, Kotlin |
| NFC con URL NDEF | Plugin con una duda por probar, o propio | Plugin maduro | Plugin | Directo | Plugin oficial |
| Atestación y clave de hardware | Plugins, uno solo con MPL-2.0 | `@expo/app-integrity` | Propio | Directo | Propio |
| Kiosco | Propio en Kotlin | Propio | Propio | Directo | Propio |
| Riesgo de revisión de tienda (guía 4.2) | Bajo si lleva funciones nativas | Bajo | Bajo | Ninguno | Bajo |
| Coste de mantener dos canales | Bajo: un código web | Medio: dos interfaces | Alto | Muy alto | Medio |

**Decisión: adaptar Capacitor 8 como contenedor de una exportación estática de la PWA de Next, con una capa de adaptadores de plataforma, y escribir como código nativo propio solo lo que ningún plugin cubre (kiosco con lock task, firma y atestación si los plugins no bastan, y NFC si el plugin falla con la placa real).** La razón principal es que es la única opción que reutiliza la interfaz y la lógica de la PWA, que es lo que D-062 pide («una sola base de código»). La segunda es que el catálogo ya adopta componentes web (shadcn/ui, Recharts, TanStack Table, MapLibre) que Capacitor ejecuta y React Native y Flutter obligarían a reescribir. La tercera es que los plugins para NFC, SQLite cifrado, clave de hardware, atestación y cámara existen, están al día y, salvo tres con MPL-2.0, son MIT o Apache-2.0. Se descarta Flutter por no compartir nada, nativo puro por triplicar la lógica, y Tauri por la carga de Rust sin ventaja sobre Capacitor. React Native con Expo queda como **reserva seria**, no como descarte: su soporte de NFC con ISO-DEP en las dos plataformas es mejor que el de Capacitor, y si la prueba con la placa real falla de forma irresoluble en iPhone, el criterio de cambio es el de la sección 12.

**Esfuerzo que evita [NV].** Reutilizar la interfaz web de la PWA en lugar de una segunda interfaz nativa evita entre 6 y 10 semanas de pantallas duplicadas. Los plugins de SQLite cifrado, cámara y geolocalización evitan unas 2 a 3 semanas de código nativo. Los de NFC y atestación, si funcionan, evitan 1 a 2 semanas por plataforma. Escribir el kiosco, la capa de firma y la verificación de atestación en servidor no se evita.

## 9. Arquitectura propuesta de una sola base de código

La propuesta separa lo que depende de la plataforma por una interfaz, tal como pide D-061 para el almacenamiento y D-022 para los dispositivos. Se usa un monorepo de npm workspaces dentro de `kanten-ops` (sin cambiar de herramienta de construcción), con las carpetas siguientes. Los nombres son una propuesta [NV]:

```
kanten-ops/
  src/                      PWA de Next (existente). Pasa a exportación estática para el contenedor
  packages/
    nucleo/                 TypeScript sin DOM ni Node: serialización canónica, hash, política de turnos y presencia,
                            geocerca por distancia, cola (lógica), cliente de ingestión, tipos del evento
    plataforma/             Interfaces: ProveedorAlmacen, ProveedorClave, ProveedorAtestacion, LectorPresencia,
                            ProveedorUbicacion, ProveedorKiosco, ProveedorNotificacion
    plataforma-web/         Implementaciones web: Dexie, WebCrypto no exportable, Web NFC en Chrome Android, ubicación del navegador
    plataforma-nativa/      Implementaciones sobre plugins de Capacitor: SQLite cifrado, clave P-256 de hardware,
                            App Attest y Play Integrity, NFC, geolocalización de Capacitor
  apps/
    contenedor/             Proyecto Capacitor: capacitor.config.ts, directorios ios/ y android/ generados
      plugins-propios/
        kanten-kiosco/      Kotlin: mini DPC y lock task. Solo Android
        kanten-nfc/         Swift y Kotlin: lectura NDEF si el plugin de terceros falla (reserva)
        kanten-firma/       Swift y Kotlin: firma y atestación si los plugins no bastan (reserva)
  supabase/                 Sin cambios: tablas, RLS, ledger, función de ingestión
    functions/atestacion/   Verificación de App Attest y de Play Integrity (nueva)
  experimentos/sin-red/     Banco de pruebas existente; se amplía con el protocolo nativo
```

**Qué se comparte con la PWA.** Toda la interfaz (rutas, componentes, mensajes de next-intl), `packages/nucleo`, el cliente de Supabase y las pruebas unitarias. Los vectores de firma y de hash se comparten entre cliente y servidor, como exige el plan (sección 7). **Qué es específico de cada plataforma.** Las implementaciones de `plataforma-web` frente a `plataforma-nativa`, los permisos y las capacidades de cada sistema (`Info.plist`, entitlements, `AndroidManifest.xml`), el kiosco (solo Android), App Attest (solo iPhone) y Play Integrity (solo Android). **Qué no se hace.** No se carga la PWA remota dentro del contenedor, no se duplica la lógica en Swift y Kotlin y no se crea una app por cliente.

**Cambios en la PWA que habilitan esto y conviene tomar ya.** Sacar la lógica de dominio de los componentes hacia `packages/nucleo`; no usar Server Actions ni Route Handlers que dependan de la petición, ni `headers()` en el código de la interfaz (las cabeceras de seguridad de la PWA se pasan a Vercel con `vercel.json`, y el contenedor las sustituye por una política de seguridad de contenido propia en el `index.html` y por la configuración nativa); y retirar `output: 'export'` de la PWA principal, que sigue en servidor, y construir el contenedor con una segunda configuración de Next. Dónde se hace la segunda construcción (misma rama o carpeta) se decide al empezar [NV].

## 10. Orden de construcción en pasos pequeños, probables en un iPhone y un Android reales

Cada paso tiene un criterio de éxito observable en el aparato. Sin cuenta de pago de Apple se pueden hacer los pasos 1 a 3 y 5 a 6 en el iPhone, y todos en el Android. Los pasos 4 y 7 en iPhone necesitan el Apple Developer Program. Todo con datos ficticios.

1. **Contenedor vacío.** Capacitor 8 con una página mínima exportada de Next. Éxito: la app arranca en el iPhone y en el Android y muestra «Kanten» sin red; la página sin conexión de la PWA no hace falta dentro del contenedor.
2. **Interfaz de plataforma y almacenamiento.** `ProveedorAlmacen` con Dexie y con `@capacitor-community/sqlite` cifrado, y la clave de cifrado guardada en Keychain o Keystore. Éxito: el protocolo de `experimentos/sin-red` (50 eventos sin red, recarga, cierre y reinicio del móvil, subida sin pérdidas ni duplicados) pasa en los dos aparatos con SQLite, y se mide el coste de cifrado en el Android de gama baja.
3. **Clave de hardware y firma.** P-256 en Secure Enclave y en Keystore; firma de los bytes de `contenido`; la función de borde de la 1.3 la verifica. Éxito: el servidor acepta la firma de ambos aparatos, rechaza una alterada y, tras revocar el dispositivo, rechaza una firma válida. En Android se registra si la clave quedó en StrongBox o en el TEE.
4. **Lectura NFC.** Una placa NTAG 424 DNA ya provisionada con la herramienta de la 1.3. Éxito: la app lee la URL NDEF con UID, contador y MAC en cada toque y el verificador del servidor la acepta; el contador sube con cada toque; se anota cuántas lecturas por toque se producen. En iPhone exige cuenta de pago. Si el plugin de Capgo no lee la URL dinámica, se escribe `kanten-nfc` y se repite.
5. **Ubicación puntual y geocerca.** Pedir el permiso solo al fichar, con el texto explicado, y evaluar la geocerca en local. Éxito: el permiso nunca se pide al abrir la app, el fichaje sin permiso queda marcado «sin posición» y no se pide ubicación en segundo plano.
6. **Cámara y QR.** Lector del QR dinámico del modelo 1. Éxito: se lee el QR de otra pantalla con luz normal y escasa en los dos aparatos.
7. **Atestación.** App Attest en iPhone y Play Integrity en Android, con verificación en `supabase/functions/atestacion` y `attestation_level` por dispositivo. Éxito: un iPhone y un Android reales quedan en un nivel registrado; un emulador o un APK modificado quedan en un nivel inferior. En Android sin Google Play se prueba la cadena de Keystore. La atestación de iPhone exige cuenta de pago; la de Android exige proyecto de Google Cloud (R).
8. **Kiosco Android.** `kanten-kiosco` con mini DPC en una tableta o PDA de prueba restablecida. Éxito: la app arranca tras reinicio, no se puede salir con los botones y el administrador la libera con una orden autenticada. En iPad se documenta Acceso guiado.
9. **Envío en segundo plano y notificaciones.** `background-runner` o la tarea corta al pasar a segundo plano, y notificaciones locales; las remotas exigen cuenta de pago en iPhone y un proyecto de Firebase. Éxito: eventos pendientes suben al volver la red con la app en segundo plano, o se documenta que solo suben al abrirla.
10. **Binario firmado de prueba.** Compilación de lanzamiento en el Mac, con el tamaño medido (el objetivo de la PWA era menos de 5 MB; el binario nativo será mayor y el criterio se define aquí [NV]).
11. **Publicación.** No sin la aprobación del propietario: Apple Developer Program, Google Play Console, política de privacidad revisada por el abogado y prueba cerrada de 12 personas si la cuenta de Google es personal.

## 11. Riesgos

* **NFC y atestación en iPhone exigen pagar el programa de Apple.** Comprobado hoy en la tabla de capacidades. Si el propietario no lo aprueba, el iPhone queda fuera de las pruebas de NFC y de atestación, y la lectura de placa se hace con la lectura del sistema sin pasar por la app.
* **El plugin de NFC más usado tiene licencia MPL-2.0 y ningún plugin prueba SDM/SUN.** Mitigación: el paso 4 y el plan B propio.
* **Plugins jóvenes o dependientes de un mantenedor.** `capacitor-crypto-api` tiene diez meses sin publicar, `@capawesome/capacitor-app-integrity` está en 0.1.2 y `@exxili/capacitor-nfc` en 0.0.14. Se fijan versiones exactas, se revisa el código antes de adoptar y la capa `plataforma` permite sustituir uno sin tocar el núcleo.
* **El WebView no es el navegador.** Safari y Chrome ofrecen APIs (Web NFC, Service Worker) que dentro de WKWebView no existen o se comportan distinto; la PWA y el contenedor pueden divergir. Mitigación: las mismas pruebas de interfaz en las dos y la interfaz de plataforma.
* **Revisión de Apple.** Cabe un rechazo por 4.2 si la app parece un sitio reempaquetado, o por 5.1.2 si la ubicación se hace obligatoria; el diseño con ficha «sin posición» lo reduce.
* **Atestación frente a terminales baratos.** Una PDA rugerizada sin certificación de Google puede no producir cadena de atestación de Keystore ni veredicto de Play Integrity: su nivel de garantía baja y se declara.
* **Exportación de cifrado.** SQLCipher puede exigir una autoclasificación anual de exportación en EE. UU. [V, README del plugin]; se consulta con el abogado.
* **Doble canal.** Cada cambio se prueba en PWA y en contenedor. El equipo asume ese coste (D-062); el repositorio debe tener un conjunto de pruebas de la interfaz de plataforma que corra contra las dos implementaciones.
* **Datos del iPhone.** WebKit puede borrar el almacenamiento de una web sin instalar tras un tiempo sin uso [R, `experimentos/sin-red/README.md`]; en el contenedor la cola está en SQLite nativo, que no sufre esa eliminación, aunque borrar la app sí la vacía y entonces no hay forma de saber qué faltaba por subir; la clave de dispositivo y el kill switch deben cubrir ese caso.

## 12. Preguntas abiertas

1. **¿Aprueba el propietario el Apple Developer Program (99 USD al año) para probar NFC y atestación en el iPhone?** Sin esa aprobación los pasos 4, 7 y 9 no se pueden probar en iPhone. Es una decisión de gasto que no se da por supuesta.
2. **¿Se admite la MPL-2.0 como dependencia sin modificar (como la LGPL en D-045)?** Propuesta del equipo de construcción; falta registrarla en `REGISTRO_DE_DECISIONES.md`.
3. **¿Lee el plugin de NFC la URL dinámica de una NTAG 424 DNA con SDM en iPhone y en Android?** Solo se resuelve con una placa real y el lector de la 1.3. El criterio de cambio a React Native: si el paso 4 falla en iPhone con el plugin y con el plugin propio, o si la mayoría de las capacidades de los pasos 3, 4 y 7 acaban en código nativo propio, se reabre la elección y se compara con Expo y su módulo de NFC.
4. ¿Puede `background-runner` abrir la base SQLite cifrada del plugin? ¿O el envío periódico se escribe como tarea nativa?
5. ¿Qué alcance tiene el puente de cuadrilla en la primera ronda? El rol periférico de Bluetooth no está cubierto por ningún plugin leído.
6. ¿Qué dispositivos de kiosco se prueban? Hace falta una tableta o PDA que se pueda restablecer para fijarla como propietaria, y saber si su fabricante trae su propio gestor.
7. ¿Qué cuenta de organización (entidad, D-U-N-S) se usará en las tiendas, y cuándo existe? Depende de la aprobación 10 del plan.
8. ¿Se mantiene la exportación estática y la PWA servida desde Vercel en dos configuraciones, o se separa en dos aplicaciones?
9. Leer con el host permitido las páginas de Google Play (tarifa, política de ubicación, «Seguridad de los datos») y las de Apple de capacidades, antes de preparar cualquier envío.
10. Contrastar el límite de apps y la caducidad de los perfiles de cuenta gratuita de Apple con su documentación, que hoy no se pudo leer.

## 13. Reservas para futuras actualizaciones

Material útil que no se usa ahora, con su licencia leída y su enlace.

| Qué | Licencia | Marca | Enlace | Para qué |
|---|---|---|---|---|
| React Native 0.88.1, Expo 58.1.0 y `react-native-nfc-manager` 4.3.0 | MIT | V | https://github.com/facebook/react-native, https://github.com/expo/expo y https://github.com/revtel/react-native-nfc-manager | Plan B si Capacitor no lee la placa en iPhone |
| `@expo/app-integrity` 58.0.2 | MIT (npm) | R | https://www.npmjs.com/package/@expo/app-integrity | Atestación en el plan B |
| `react-native-ble-plx` 3.5.1 | MIT (npm) | R | https://www.npmjs.com/package/react-native-ble-plx | Bluetooth central en el plan B |
| `tauri-plugin-nfc` 2.4.2, `-geolocation` 2.5.0, `-barcode-scanner` 2.5.3, `-biometric` 2.5.0 y `-sql` 2.6.0 | MIT o Apache-2.0 (el archivo `LICENSE_MIT` de `plugins-workspace` se leyó: MIT, «Tauri Apps Contributors») | V | https://github.com/tauri-apps/plugins-workspace | Si algún día se prefiere Rust |
| `node-app-attest` 2.2.0 | MIT | V | https://github.com/uebelack/node-app-attest | Verificar App Attest en la función de borde, tras leer su código |
| `@capacitor-firebase/app-check` 8.6.0 y `@capacitor-firebase/messaging` 8.6.0 | Apache-2.0 (npm) | R | https://github.com/capawesome-team/capacitor-firebase | App Check de Firebase y FCM, si se adopta Firebase |
| `@capgo/capacitor-native-biometric` 8.9.3 | MPL-2.0 | V (npm) | https://github.com/Cap-go/capacitor-native-biometric | Biometría para desbloquear la clave de hardware |
| `@capacitor/background-runner` 4.0.0 | MIT | V | https://github.com/ionic-team/capacitor-background-runner | Envío en segundo plano |
| `@capawesome/capacitor-background-task` 8.0.3 | MIT | V | https://github.com/capawesome-team/capacitor-plugins | Tarea corta al pasar a segundo plano |
| `@capacitor-community/background-geolocation` 1.3.2 | MIT | V | https://github.com/capacitor-community/background-geolocation | No se usa: Kanten no hace seguimiento continuo (CLAUDE.md, sección 2) |
| `@transistorsoft/capacitor-background-geolocation` 9.8.1 | LICENSE del repositorio MIT, pero npm lo marca «CUSTOM» | V (repositorio), R (npm) | https://github.com/transistorsoft/capacitor-background-geolocation | No se usa: seguimiento continuo, licencia ambigua |
| Documentación de Capacitor | MIT del repositorio principal; el de documentación no se leyó | V (Capacitor) | https://github.com/ionic-team/capacitor-docs | Guías de iOS, Android y almacenamiento |
| Capacitor 9.0.0-rc.1 | MIT | V (npm) | https://www.npmjs.com/package/@capacitor/core | Migración cuando salga la versión estable y los plugins la sigan |
| `flutter_blue_plus` | Licencia propia («FlutterBluePlus License 1.6») | V | https://github.com/boskokg/flutter_blue_plus | No se adopta: no figura en D-045 |
| `@capawesome-team/capacitor-nfc` | MIT declarada, código solo para patrocinadores | V | https://github.com/capawesome-team/capacitor-plugins | No se usa; sirve de referencia de API |

## 14. Cambios que esta nota pide

1. Registrar en `REGISTRO_DE_DECISIONES.md` la elección de Capacitor 8 con exportación estática, la admisión de MPL-2.0 sin modificar y la excepción documentada de iPhone sin cuenta de pago.
2. Añadir a `CATALOGO_REUTILIZACION.md` las filas de Capacitor, SQLite cifrado, clave de hardware, atestación, NFC y kiosco, con las marcas de arriba, y dejar constancia de que `flutter_blue_plus` no se adopta.
3. Corregir en `PLAN_FASE_1.md` (sección 7) la fila «PWA pura o contenedor nativo» para reflejar D-062, sin cambiar el calendario de la fase 1.
