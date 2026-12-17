# Guía: instalar la app completa de Kanten en tu Android y en tu iPhone

17 de diciembre de 2026. Esta guía es para una persona que no programa. Sigue los pasos en orden. Cada paso dice qué hacer, qué verás en pantalla y qué hacer si no sale. Todo se hace con datos ficticios y con el proyecto de ensayo.

Lo que vas a conseguir: una app llamada «Kanten Dev» en tu teléfono con la aplicación completa dentro. Al abrirla ves la pantalla de «Entrar»; después, la app del trabajador (Inicio, Turnos, Fichaje, Solicitudes y «Más», con Cuenta, Manuales, Asistente y Rondas). Ficha con la cola cifrada que guarda los fichajes cuando no hay red y los envía al volver. Lee códigos QR con la cámara, placas NFC, la ubicación solo en el instante de fichar y avisos del teléfono. La pantalla «Conexión y pruebas del móvil» comprueba cada una de esas cosas por separado.

**Lo que NO hace todavía:** no se puede publicar en ninguna tienda, las notificaciones que vienen del servidor, la atestación del aparato y el modo kiosco están apagadas hasta que existan sus configuraciones, y nada de esto se ha probado en un teléfono real (ver el informe `docs/INFORME_APP_PASO_3.md`). Tú eres quien lo prueba por primera vez: si algo falla, es información útil, no un error tuyo.

## Reglas que no cambian

**No pegues contraseñas, claves secretas, certificados ni códigos de verificación en el chat, nunca.** Esto incluye tu contraseña de Apple, el código que Apple te envía, el PIN del teléfono, archivos `.p12`, `.p8`, `.cer`, `.mobileprovision`, `.jks` o `.keystore`, y cualquier texto que empiece por `-----BEGIN`. Si algo falla y quieres enseñar el error, copia solo el texto rojo o haz una captura, y antes de enviarla comprueba que no se ve ninguna clave.

**La clave pública de Supabase es la única que va en el teléfono.** Se llama «anon» o «publishable» y está pensada para ir dentro de cualquier app o web. La clave «service_role» o cualquiera que se llame «secret» jamás se pega en la app ni en ningún archivo del proyecto: la app la rechaza si lo intentas.

**No se publica nada.** Esta guía no sube nada a TestFlight, a la App Store ni a Google Play. Si Xcode o Android Studio te ofrecen «Distribute App», «Archive», «Upload» o «Publish», no pulses nada de eso (D-065).

**El identificador es de desarrollo.** La app se llama «Kanten Dev» y su identificador es `com.kantenops.dev`. No lo cambies, salvo lo que indica el aviso del paso B.4, y no publiques nada con él.

## Dónde conseguir la clave pública del proyecto de ensayo

1. Entra en la web de Supabase con tu cuenta y abre el proyecto de ensayo.
2. Menú de la izquierda, «Project Settings», y dentro «API Keys» (en algunas versiones «API»).
3. Copia la clave que pone «anon» (empieza por `eyJ`) o la que pone «publishable» (empieza por `sb_publishable_`). No copies la que pone «service_role» ni «secret».
4. Pégala en tu teléfono (por ejemplo, envíatela a ti mismo por un mensaje) o en el archivo que indica el paso B.2. No la pegues en el chat con el equipo: aunque es pública, no hace falta.

## Parte A. Android: instalar el APK, sin Android Studio

Necesitas el archivo `kanten-dev-debug.apk` (unos 20 MB). La sesión de construcción lo deja en `/tmp/claude-0/s/079110742797/scratchpad/kanten-dev-debug.apk` junto con su huella SHA-256, que aparece en el informe. Si no lo tienes, o es antiguo, se compila con el Mac (apartado A.5).

**A.1 Pasar el APK al teléfono.** Cualquiera de estas vías: por cable USB (el teléfono aparece como unidad en el Mac; con Windows o Linux, directamente; en un Mac hace falta la aplicación gratuita Android File Transfer), por correo a ti mismo, o subiéndolo a tu Google Drive y abriéndolo desde la app Drive del teléfono. Comprueba que el archivo pesa unos 20 MB: si pesa unos KB, se descargó una página de error.

**A.2 Permitir la instalación.** Abre el archivo desde la app «Archivos» o «Drive» del teléfono. Android dice «Por seguridad, el teléfono no puede instalar aplicaciones desconocidas de esta fuente». Pulsa «Ajustes», activa «Permitir de esta fuente» y vuelve atrás. Después pulsa «Instalar». Si Google Play Protect dice «Aplicación no verificada» o «Analizar la aplicación», es normal en una app de desarrollo: pulsa «Instalar de todos modos» (o «Más detalles» y luego «Instalar de todos modos»). Al terminar ves «Aplicación instalada»; pulsa «Abrir».

**A.3 Primera pantalla.** Debes ver una tarjeta con «Entrar», los campos «Correo electrónico» y «Contraseña» y, si la app no lleva la clave incorporada, un aviso rojo que dice «Falta configurar la conexión con el servidor». Debajo hay un enlace pequeño, «Conexión y pruebas del móvil». Púlsalo.

**A.4 Poner la clave pública.** En la pantalla «Pruebas del móvil», la primera tarjeta es «Conexión con el servidor». En «Dirección del servidor» debe estar ya `https://dzpgjnicbxcvqwywfngt.supabase.co`. En «Clave pública» pega la clave (apartado anterior). Pulsa «Guardar». Debe decir «Guardada en este teléfono». Cierra la app del todo (botón de apps recientes, desliza la app hacia arriba) y ábrela otra vez. Ya no sale el aviso rojo y puedes entrar con una cuenta de ensayo. Si al guardar dice «Esa es una clave secreta» o «tiene el rol …», has copiado la clave equivocada.

**A.5 Si prefieres compilarlo tú (en el Mac).** Instala Android Studio una vez (descarga el SDK en la primera ejecución). En Terminal, en la carpeta del proyecto: `npm ci`, después crea un archivo llamado `.env.app.local` con una sola línea `KANTEN_SUPABASE_ANON_KEY=` seguida de la clave pública (Git lo ignora; no lo subas nunca) y ejecuta `npm run app:apk`. Verás la compilación de Next, las líneas de Capacitor y la de Gradle, que la primera vez descarga mucho y puede tardar 10 minutos; si dice `429 Too Many Requests`, es un límite pasajero del servidor de descargas: vuelve a ejecutar el mismo comando. Termina con `APK listo:`, el tamaño y la huella. El archivo queda en `out-apk/kanten-dev-debug.apk`.

**A.6 Qué verás una vez dentro.** Entras con el correo y la contraseña de la cuenta de ensayo de un operario. Abajo hay cinco botones: Inicio, Turnos, Fichaje, Solicitudes y «Más». «Más» abre una hoja con Cuenta, Mis dispositivos, Manuales y, según los módulos de la empresa de ensayo, Asistente, Rondas, Tareas y Visitas. En Fichaje, el botón grande «Fichar entrada» guarda el fichaje en el teléfono al instante y la línea de abajo dice si ya se envió o sigue pendiente.

## Parte B. iPhone: compilar en el Mac con Xcode

iOS solo se compila en un Mac, con Xcode. Nadie puede dar un instalador sin firmar para el iPhone: la firma es con tu Apple ID.

**B.0 Qué necesitas.** El Mac, el iPhone con su cable de datos, tu Apple ID, Node 22 (`node -v` debe empezar por `v22.`; si no, `brew install node@22`), Xcode de la App Store (ábrelo una vez y acepta la licencia) y unas dos horas la primera vez. Si Xcode no está bien enlazado, `xcode-select -p` debe terminar en `/Xcode.app/Contents/Developer`; si no, `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer` (la contraseña del Mac la escribes tú en esa ventana).

**B.1 Traer el código.** En Terminal: `cd ~/Proyectos/kanten-ops`, `git pull`, `git branch --show-current` (debe nombrar la rama que te indique el equipo) y `npm ci`. Al acabar, una línea que empieza por `added`.

**B.2 Poner la clave pública al compilar.** Crea en la carpeta del proyecto un archivo llamado `.env.app.local` con una sola línea: `KANTEN_SUPABASE_ANON_KEY=` y, pegada a continuación, la clave pública. Git lo ignora. (Si prefieres no hacerlo, compila sin ella y pégala en el teléfono como en el paso A.4.) Después: `npm run app:sync`. Verás la compilación de Next (`Compiled successfully` y una tabla larga de rutas) y las líneas de Capacitor: `Copying web assets from out-app to ios/App/App/public` y `Found 7 Capacitor plugins for ios`, que acaba con `Sync finished`. Si ves `Error`, copia el texto y envíalo.

**B.3 Abrir Xcode.** `npx cap open ios`. La primera vez, Xcode muestra «Resolving Package Dependencies» y descarga piezas de GitHub (Capacitor, SQLCipher y otras): puede tardar varios minutos. Los siete plugins están en `ios/App/CapApp-SPM/Package.swift`, que apunta a la carpeta `node_modules`: por eso hace falta el `npm ci` del paso B.1. Si ves un error rojo de «Package», comprueba internet y usa File, Packages, Reset Package Caches y luego Resolve Package Versions.

**B.4 Elegir tu equipo y el tipo de cuenta.** Pulsa el icono azul `App` arriba de la columna izquierda, el target `App` y la pestaña «Signing & Capabilities». Marca «Automatically manage signing» y en «Team» elige tu equipo. Si no aparece, «Add an Account…» y entra con tu Apple ID (la contraseña la escribes tú ahí).

* **Si tu cuenta es la de pago (Apple Developer Program, que D-065 dice que tienes):** debes ver las capacidades «Near Field Communication Tag Reading», «App Attest» y «Push Notifications» ya añadidas, porque vienen en `ios/App/App/App.entitlements`. Con ellas funcionan NFC y, cuando se configuren, la atestación y los avisos remotos.
* **Si usas un Apple ID gratuito:** Xcode dirá en rojo que «Personal development teams do not support» esas capacidades. Para probar sin ellas: pestaña «Build Settings», busca «Code Signing Entitlements» y cambia `App/App.entitlements` por `App/App.gratis.entitlements`. Perderás la lectura NFC en el iPhone y lo demás (QR, ubicación, cola cifrada y fichaje funcionan igual). No es un cambio para subir al repositorio.

En «Bundle Identifier» debe poner `com.kantenops.dev`. Si Xcode dice «Failed to register bundle identifier», lo tiene otra cuenta: añade tus iniciales (`com.kantenops.dev.tunombre`) solo para tu prueba y avisa.

**B.5 Modo desarrollador y ejecutar.** En el iPhone: Ajustes, Privacidad y seguridad, «Modo desarrollador» (aparece tras conectarlo una vez a Xcode); actívalo y confirma tras el reinicio. En Xcode, en el desplegable de arriba, elige tu iPhone (bajo «iOS Device») y pulsa ▶. Se ve «Build Succeeded» y la app se instala. La primera vez puede decir «Untrusted Developer»: en el iPhone, Ajustes, General, «VPN y gestión de dispositivos», tu Apple ID, «Confiar», y vuelve a pulsar ▶.

**B.6 Qué verás.** Lo mismo que en A.3 y A.6. Al abrir «Pruebas del móvil», el texto debe decir «Estás dentro de la app (iPhone)». Con cuenta gratuita, la app caduca a los siete días y hay que repetir ▶ [R, no comprobado en tu cuenta].

## Si algo falla

| Qué ves | Qué hacer |
|---|---|
| Pantalla blanca al abrir | Cierra la app del todo y ábrela. Si sigue, captura y envía con la hora. No reinstales varias veces. |
| «Falta configurar la conexión con el servidor» | No tiene clave pública: paso A.4. |
| «Correo o contraseña incorrectos» con una cuenta buena | La clave pública no es la de ese proyecto, o la dirección está mal. Paso A.4. |
| «Sin conexión con el servidor» con wifi | Pruébalo en el navegador del teléfono con la dirección del servidor; si allí tampoco abre, es la red. |
| En «Pruebas del móvil», «Base de datos» dice «almacenamiento del navegador» dentro de la app | El interruptor «Base de datos cifrada» está apagado o el plugin no cargó: enciéndelo, reinicia la app y envía captura. |
| La ubicación dice «Sin posición» | No diste el permiso o no hay señal. Se puede fichar igual. Ajustes del teléfono, Kanten Dev, Ubicación, «Mientras se usa la app». |
| La cámara no abre | Ajustes del teléfono, Kanten Dev, Cámara. |
| NFC: «El NFC está apagado» | Actívalo en Ajustes. |
| Android: Play Protect bloquea la instalación | «Más detalles», «Instalar de todos modos». |
| Xcode: «Signing requires a development team» | No has elegido equipo: B.4. |
| Xcode: «Failed to register bundle identifier» | Añade tus iniciales: B.4. |
| `npm run app:apk`: `429 Too Many Requests` | Límite pasajero de descargas: repite el comando. |
| `npm run app:apk`: «No encuentro el SDK de Android» | Instala Android Studio y ábrelo una vez, o fija `ANDROID_HOME`. |

## Qué devolver

Sigue el guion corto de `docs/PROTOCOLO_PRUEBA_MOVILES.md`: una prueba por capacidad y las capturas que pide. Con eso se completa el informe `docs/INFORME_APP_PASO_3.md`, que hoy dice qué quedó sin comprobar. No envíes claves ni la dirección de ningún túnel.
