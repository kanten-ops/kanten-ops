# Informe del paso 3 de las apps nativas: la aplicación completa dentro del contenedor

17 de diciembre de 2026. Rama `bloque/nativa`, creada desde 6ae0ddc. Marcas: V comprobado ejecutándolo en esta máquina (Linux, Node 22.23.5, JDK 21, Chromium sin interfaz con Playwright), R fuente secundaria o lectura del código fuente de una dependencia, NV sin comprobar. **Nada se ha ejecutado en un iPhone ni en un Android, ni en simulador ni en emulador**: aquí no hay ninguno. Ninguna persona técnica ha revisado este trabajo. No se publicó nada, no se pidió ningún secreto y no hubo push.

## Qué se construyó

**1. La aplicación completa exportada.** `npm run build:app` exporta las 95 rutas a `out-app`: acceso, invitaciones, app del trabajador (inicio, planificación, fichaje, solicitudes, cuenta, conocimiento, asistente, rondas, visitas, activos, tareas, hojas, documentos y el resto) y también la consola, el quiosco y las pantallas públicas, sin servidor de Next y sin Serwist. Dos problemas reales que el paso 2 no había visto y que se arreglaron:

* Capacitor devuelve el `index.html` de la raíz para cualquier ruta sin extensión o con barra final (leído en `WebViewLocalServer.java` y `Router.swift` de 8.6.3 [R]). Una recarga en `/app/fichaje/` hidrataría la raíz con la ruta equivocada. `src/componentes/RescateRuta.tsx` guarda la ruta pedida antes de hidratar y la entrada la recupera.
* La dirección del servidor y la clave pública se fijan al compilar y nunca se escriben en el repositorio: `scripts/build-app.mjs` lee `KANTEN_SUPABASE_URL` y `KANTEN_SUPABASE_ANON_KEY` (o las `NEXT_PUBLIC_` de siempre, o el archivo `.env.app.local`, que Git ignora). La dirección tiene por defecto el proyecto de ensayo. **No pude obtener la clave pública**: la herramienta de Supabase del entorno respondió «You do not have permission to perform this action». El APK entregado se compila por tanto sin clave, y la app permite pegarla una vez en «Conexión y pruebas del móvil» (`src/lib/conexion-local.ts`), donde se rechaza una clave secreta o de otro rol.

**2. Plugins detrás de adaptadores, con su interruptor** (`src/plataforma/`). Versiones exactas de la línea 8, licencia leída del LICENSE de cada paquete instalado [V]:

| Capacidad | Paquete | Licencia | Adaptador | Interruptor |
|---|---|---|---|---|
| Base cifrada | `@capacitor-community/sqlite` 8.1.1 | MIT | `almacen-sqlite-nativo.ts`, `seleccion.ts` | `almacenSqlite`, encendido |
| NFC | `@capgo/capacitor-nfc` 8.3.12 | MPL-2.0 | `nfc.ts`, `ndef.ts`, `src/rondas/nfc.ts` | `nfc`, encendido |
| Ubicación puntual | `@capacitor/geolocation` 8.2.6 | MIT | `ubicacion.ts` | `geolocalizacion`, encendido |
| Avisos locales | `@capacitor/local-notifications` 8.3.1 | MIT | `notificaciones.ts` | `notificacionesLocales`, encendido |
| Avisos remotos | `@capacitor/push-notifications` 8.1.3 | MIT | `notificaciones.ts` | `notificacionesPush`, **apagado** |
| Atestación | `@capgo/capacitor-app-attest` 8.2.21 | MPL-2.0 | `atestacion.ts` | `atestacion`, **apagado** |
| Kiosco Android | `@capgo/capacitor-android-kiosk` 8.3.5 | MPL-2.0 | `kiosco.ts` | `kiosco`, **apagado** |
| QR | `html5-qrcode` (ya estaba) | Apache-2.0 | `EscanerQr.tsx` sin cambios | sin interruptor |

La cola, el perfil sin red, las bandejas y el conocimiento ya no abren IndexedDB directamente: llaman a `crearAlmacenLocal` y `crearClaveLocal`. En la web siguen siendo IndexedDB y WebCrypto; en el contenedor son SQLite con SQLCipher, con la frase generada por la app y custodiada por el sistema, y la clave AES-GCM guardada dentro de esa base cifrada para que datos y clave vivan y mueran juntos. La posición se pide solo al llamar a «fichar» y, si se niega, se ficha sin posición (regla de Apple). Los tres plugins MPL-2.0 se usan sin modificar, con excepción escrita en `scripts/license-exceptions.json`, nota en `AVISOS_DE_TERCEROS.md` y fila en `CATALOGO_REUTILIZACION.md`. El QR se queda con html5-qrcode: Capacitor concede la cámara al WebView (`BridgeWebChromeClient.onPermissionRequest` pide CAMERA en Android y `requestMediaCapturePermissionFor` la concede en iPhone [R, lectura del código]); no se instaló plugin de escáner porque las condiciones de ML Kit no se han leído y el de OutSystems no tiene versión para Capacitor 8 [R, registro de npm].

**Pantalla «Conexión y pruebas del móvil»** (`/diagnostico`, enlazada desde «Entrar» y «Cuenta» solo en la app): pega la clave pública y prueba una por una la base cifrada, la ubicación, el NFC, el QR, un aviso en 5 segundos, el kiosco, la atestación y los interruptores.

**Permisos y capacidades.** `AndroidManifest.xml`: cámara, ubicación gruesa y fina (no la de segundo plano), NFC y notificaciones, con todas las características `required=false`. `Info.plist`: `NFCReaderUsageDescription`, `NSCameraUsageDescription` y `NSLocationWhenInUseUsageDescription` en español, y el modo de fondo `remote-notification`. `ios/App/App/App.entitlements` con lectura de etiquetas NFC, App Attest y `aps-environment`; `App.gratis.entitlements`, vacío, para firmar con un Apple ID gratuito. Ambos están enlazados en el proyecto de Xcode.

**Android compilado.** SDK en `/home/user/android-sdk` (cmdline-tools 13114758, plataforma 36, build-tools 36.0.0, platform-tools 37.0.3, licencias aceptadas). `npm run app:apk` (`scripts/compilar-apk.mjs`) hace todo el recorrido en macOS, Linux y Windows.

**Documentos.** `docs/GUIA_APP_EN_TU_MOVIL.md` reescrita para la app completa; `docs/PROTOCOLO_PRUEBA_MOVILES.md` con el guion de once pruebas por capacidad y las capturas que se piden; D-NAT-1 al final de `docs/REGISTRO_DE_DECISIONES.md`.

## Qué verifiqué [V]

* `npm run typecheck` sin salida de errores. `npx eslint .`: 0 errores y 5 avisos que ya existían. `npm test`: 582 pruebas, 581 pasan, 0 fallan, 1 omitida. `npm run licenses`: 608 paquetes, 10 con excepción escrita, OK.
* `npm run build` (PWA) y `npm run build:app` pasan; la PWA no cambia (usa `.next`, el contenedor usa `out-app`).
* **Pruebas nuevas, 28 en total.** `src/plataforma/nativo.test.ts` (interruptores, lectura NDEF de URI y de texto, el adaptador del plugin de SQLite pasando el contrato de almacén completo con y sin la fila `ios_columns`, almacén diferido, clave guardada en el almacén), `src/cola/cola-nativa.test.ts` (la cola sobre ese almacén y esa clave: 50 eventos sin red que sobreviven al cierre y suben sin pérdidas ni duplicados, cierre con envío en vuelo y 60 ciclos de caída con escrituras interrumpidas, cero pérdidas, cero duplicados y cadena íntegra) y `src/lib/conexion-local.test.ts`. El adaptador se probó contra un doble con la forma de `SQLiteDBConnection` sobre `node:sqlite`: prueba la traducción y la lógica, **no el plugin ni SQLCipher**.
* **Navegación como la sirve Capacitor** (`scripts/app-contenedor/recorrido-navegacion.mjs`, 16 comprobaciones, todas pasan): servidor que imita las reglas de Capacitor, acceso contra el servidor simulado local con la dirección fijada al compilar, barra inferior sin que el servidor reciba HTML de ninguna ruta, recarga profunda en `/app/fichaje/` que vuelve a su pantalla, y la pantalla de pruebas con sus respaldos web. Capturas en `/tmp/claude-0/s/079110742797/scratchpad/nativa/` (N01 a N04). Las llamadas a Supabase salieron al servidor simulado local, no al proyecto de ensayo.
* **Recorrido de navegador existente de la parte web** (`scripts/e2e/recorrido.mjs`, con dos parámetros de entorno añadidos para usar mi base y mi servidor): 35 comprobaciones pasan y se interrumpe por un `waitFor` agotado en el mismo punto que el código base 6ae0ddc, comprobado compilando y ejecutando el commit base (35 pasan, misma interrupción). No es una regresión mía, pero tampoco lo arreglé.
* **Android compila.** `./gradlew assembleDebug` pasa (tras reintentos por 429 de Maven Central, como se esperaba). APK en `/tmp/claude-0/s/079110742797/scratchpad/kanten-dev-debug.apk`, **20 335 065 bytes (19,4 MiB)**, SHA-256 `42d81f3812db066726797ad223ed7089725c0c85fc442ee03ced903a5582d501`, firmado con la clave de depuración de Android. Lo leí con `aapt2` y `apksigner`: paquete `com.kantenops.dev`, nombre «Kanten Dev», `targetSdk` 36, permisos y características como se declararon, `libsqlcipher.so` para cuatro arquitecturas, la web con la dirección del proyecto de ensayo y sin clave. `./gradlew lintDebug`: 0 errores y 17 avisos. **No afirmo que el APK arranque.**
* **iPhone, hasta donde Linux llega.** `npx cap sync ios` pasa y `ios/App/CapApp-SPM/Package.swift` incluye los siete plugins (apuntan a `node_modules`, por eso hace falta `npm ci` en el Mac). `Info.plist` y los dos archivos de entitlements se validaron como plist; el proyecto de Xcode quedó con llaves y paréntesis equilibrados. **No se puede compilar iOS aquí.**

## Qué NO pude comprobar [NV]

1. **Todo lo que ocurre en un teléfono**: que el APK instale y arranque, que el WebView sirva las rutas como dice la lectura del código, que SQLCipher abra la base y `executeSet` con transacción sea atómico ante un corte, el coste del cifrado en un Android de gama baja, si la cámara de html5-qrcode funciona dentro del WebView de cada sistema, si la placa NTAG 424 DNA con SDM se lee con el plugin de Capgo (la nota ya decía que ningún plugin lo prueba; el plan B es un plugin propio), cuántas lecturas salen por toque en iPhone, la concesión de ubicación y de avisos, las alarmas exactas de Android 12 o superior y el modo kiosco.
2. **La clave pública del proyecto de ensayo.** Sin ella no hay acceso desde el APK entregado hasta que se pegue (guía, A.4) o se recompile con `.env.app.local`. Tampoco hice ninguna llamada al proyecto alojado.
3. **Compilar y firmar en Xcode**, la resolución de paquetes de Swift desde GitHub, y si Xcode acepta `App.entitlements` con la cuenta del propietario. Los pasos de ese Mac están en la guía, parte B.
4. **Passkeys y WebAuthn dentro del WebView.** Los segundos factores y la llave del teléfono usan WebAuthn, que liga la credencial a un dominio; el origen de la app es `https://localhost` o `capacitor://localhost`. Es probable que el registro de llaves falle en la app nativa y que el TOTP sí funcione, pero no lo probé.
5. **Enlaces con el origen de la página.** Algunas pantallas de la consola y de visitas construyen enlaces públicos con `window.location.origin` (etiquetas QR de activos, enlaces de rondas, invitaciones). Dentro de la app saldrían como `https://localhost/...`. Son pantallas de administración, que hoy se usan desde la web; no lo toqué por ser de otros bloques.
6. **El kiosco real.** El plugin solo da pantalla inmersiva y bloqueo de teclas; el bloqueo de tarea de Android sigue pidiendo un DPC propio en Kotlin, que no se escribió. La atestación no tiene función de borde que la verifique. Los avisos remotos no tienen proyecto de Firebase ni clave de APNs.

## Riesgo que queda

1. **Alto hasta que alguien lo ejecute: todo lo nativo está sin arrancar.** La lógica y las traducciones están probadas en Node; el comportamiento de cada plugin sale de leer su API y su código, no de usarlo.
2. **Medio: permisos fusionados que Google Play pregunta al publicar.** Los plugins añaden al manifiesto `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, `FOREGROUND_SERVICE_SPECIAL_USE` y receptores de arranque (el kiosco los trae aunque esté apagado) y `USE_BIOMETRIC` (SQLite). Hay que declararlos en el formulario de la Play Console o quitarlos con `tools:node="remove"` antes de publicar. En iPhone, el modo de fondo `remote-notification` está declarado con el interruptor de avisos remotos apagado; Apple puede preguntarlo. SQLCipher puede exigir la autoclasificación anual de exportación de cifrado de EE. UU. al publicar.
3. **Medio: fusión con el otro agente.** Toqué `package.json` (siete dependencias nuevas y el guion `app:apk`), `package-lock.json`, `.gitignore`, `next.config.ts` (variable `NEXT_PUBLIC_KANTEN_APP`), `scripts/license-exceptions.json`, `scripts/e2e/recorrido.mjs` (dos variables de entorno), y de la aplicación solo lo mínimo: `src/app/page.tsx`, `src/app/acceso/page.tsx`, `src/app/app/cuenta/page.tsx`, `src/app/diagnostico/page.tsx`, `src/lib/app-trabajador.tsx`, `src/lib/supabase.ts`, `src/rondas/nfc.ts`, `src/visitas/posicion.ts` y las líneas de importación de siete montajes de almacén (`src/cola/cola-app.ts`, `cola-sesion.ts`, `cola-operaciones-app.ts`, `src/sinred/almacenes.ts`, `ProveedorBandeja.tsx`, `ProveedorEquipo.tsx`, `servicio-cliente.ts`). No toqué `navegacion.ts`, `sitio/` ni `supabase/`.
4. **Medio: datos antiguos.** Un teléfono que ya tenía la app del paso 2 conserva su cola en IndexedDB, que la versión nueva ya no lee. Es una app de desarrollo con datos ficticios; no hay migración.
5. **Bajo: Capacitor 9 ya existe** (`latest` en npm el 17-12-2026) y el proyecto sigue en 8.6.3 con plugins de la línea 8.

## Lo que sigue y es del propietario

* Ejecutar el guion de `docs/PROTOCOLO_PRUEBA_MOVILES.md` en Android (con el APK) y en iPhone (compilando en el Mac), y devolver las capturas.
* Poner la clave pública (guía, A.4), o fijarla en `.env.app.local` y recompilar.
* En Xcode: elegir su equipo, comprobar las capacidades de `App.entitlements` o cambiar al archivo gratuito, y ejecutar en el iPhone. Con firma y certificados siempre en su Mac, nunca por el chat.
* Decidir si se quitan del manifiesto de Android los permisos del kiosco y las alarmas exactas hasta que se usen.
