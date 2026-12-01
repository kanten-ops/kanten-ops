# Guía: ver la app de Kanten en tu iPhone y en tu Android

29 de noviembre de 2026. Esta guía es para una persona que no programa. Sigue los pasos en orden y no te saltes ninguno. Cada paso dice qué escribir, qué verás en pantalla y qué hacer si no sale. Al final hay dos capturas que debes enviar de vuelta.

Lo que vas a conseguir: una app llamada «Kanten Dev» instalada en tu iPhone y en tu Android que, al abrirla, muestra la palabra «Kanten» y si el teléfono tiene red o no. Es el contenedor vacío, el paso 1 de la nota `docs/descubrimiento/T_apps_nativas.md`. No guarda datos, no pide permisos y no tiene funciones de negocio. Sirve para comprobar que la herramienta con la que se construyen las apps funciona en tus aparatos.

## Reglas que no cambian

**No pegues contraseñas, claves, certificados ni códigos en el chat, nunca.** Esto incluye tu contraseña de Apple, el código de verificación que Apple te envía, el código PIN del teléfono, archivos con extensión `.p12`, `.p8`, `.cer`, `.mobileprovision`, `.jks` o `.keystore`, y cualquier texto que empiece por `-----BEGIN`. Cuando Xcode o Android Studio te pidan una contraseña, la escribes tú en esa ventana y no la copias a ningún sitio. Si algo falla y quieres enseñar el error, copia solo el texto rojo del error o haz una captura, y antes de enviarla comprueba que no se ve ninguna clave ni correo.

**No se publica nada.** Esta guía no sube nada a TestFlight, a la App Store, a Google Play ni a ningún sitio. Solo instala la app en tus dos teléfonos con un cable. Publicar exige tu orden expresa, por escrito, en otra conversación (D-065). Si Xcode o Android Studio te ofrecen «Distribute App», «Archive», «Upload» o «Publish», no pulses nada de eso.

**El identificador de la app es de desarrollo.** La app se llama «Kanten Dev» y su identificador es `com.kantenops.dev`. El definitivo se fija después de la búsqueda de marca del 1 de diciembre de 2026. No lo cambies salvo lo que indica el paso 6, y no publiques nada con él.

## Paso 0. Qué necesitas antes de empezar

* Tu Mac con conexión a internet, con la carpeta `~/Proyectos/kanten-ops` que ya usas.
* Tu iPhone con su cable de carga al Mac. Si el Mac solo tiene puertos USB-C y el cable es Lightning, hace falta un cable Lightning a USB-C.
* Tu Android con su cable de carga y datos. Algunos cables baratos solo cargan y no transmiten datos: si el Mac no ve el teléfono, prueba con otro cable.
* Tu Apple ID (el correo y la contraseña con los que entras en iCloud). No hace falta pagar nada para este paso.
* Unas dos horas la primera vez, sobre todo por las descargas de Xcode y Android Studio.

## Paso 1. Instalar las herramientas

Se instalan una sola vez. Las versiones exactas de Xcode y Android Studio que pide esta versión de Capacitor no se pudieron comprobar desde esta sesión [NV]: instala siempre la última versión estable que ofrezcan sus páginas oficiales y, si más adelante algo se queja de la versión, enséñanos el mensaje.

**1.1 Node 22.** Abre la aplicación Terminal (Cmd + Espacio, escribe «Terminal» y pulsa Intro). Escribe esto y pulsa Intro:

```
node -v
```

Si ves `v22.` seguido de números (por ejemplo `v22.23.5`), ya lo tienes y puedes pasar al 1.2. Si ves un número menor (`v20`, `v18`) o el mensaje `command not found: node`, instala Node 22 con Homebrew, que ya está en tu lista de pendientes de instalación:

```
brew install node@22
brew link --overwrite node@22
node -v
```

Al terminar, `node -v` debe mostrar `v22.` y números. Si Homebrew no está instalado todavía, para aquí y avisa: primero se instala Homebrew.

**1.2 Xcode (para el iPhone).** Abre la App Store del Mac, busca «Xcode» (de Apple) y pulsa «Obtener» o «Instalar». Pesa muchos gigabytes y tarda. Cuando termine, ábrelo una vez desde Launchpad. Aparecerá una ventana de acuerdo de licencia: pulsa «Agree» y escribe la contraseña de tu Mac si la pide (esa la escribes tú, en esa ventana). Puede que ofrezca «Install» para componentes adicionales o plataformas de iOS: acepta y espera a que termine. Cuando veas la pantalla de bienvenida de Xcode («Welcome to Xcode»), ciérrala.

Después, en Terminal, comprueba que el sistema usa esa Xcode:

```
xcode-select -p
```

Debe responder una ruta que termina en `/Xcode.app/Contents/Developer`. Si responde `/Library/Developer/CommandLineTools`, escribe `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`, pulsa Intro, escribe la contraseña de tu Mac (no se ve mientras la escribes, es normal) y pulsa Intro otra vez.

**1.3 Android Studio (para el Android).** Descárgalo de la página oficial `developer.android.com/studio` (elige la versión de Mac que corresponda a tu procesador: «Apple chip» si tu Mac es de 2021 o posterior, «Intel chip» si es anterior; en el menú Apple, «Acerca de este Mac» lo dice). Abre el archivo `.dmg` y arrastra Android Studio a Aplicaciones. Ábrelo. El asistente de primera ejecución te pregunta si importas ajustes (di que no), te ofrece una instalación «Standard» (elígela) y descarga el SDK de Android, que tarda unos minutos. Al terminar verás la pantalla de bienvenida de Android Studio. No hace falta instalar Java aparte: Android Studio lo trae.

## Paso 2. Traer el código y prepararlo

En Terminal:

```
cd ~/Proyectos/kanten-ops
git pull
git branch --show-current
```

La última línea debe decir `claude/eager-dijkstra-a4k5is`. Si dice otra cosa, avisa antes de seguir y no cambies de rama por tu cuenta.

Comprueba que están las carpetas de las apps:

```
ls
```

En la lista deben aparecer `android` e `ios` y el archivo `capacitor.config.ts`. Si no aparecen, el código del paso 1 todavía no se ha subido a GitHub: avisa y espera, esta guía no se puede seguir sin ellos.

Instala las piezas del proyecto (tarda uno o dos minutos y escribe muchas líneas):

```
npm ci
```

Al terminar verás una línea que empieza por `added` y dice cuántos paquetes se instalaron, y otra que dice `found 0 vulnerabilities`. Pueden salir avisos amarillos que empiezan por `npm warn`: no importan.

Ahora prepara la web que va dentro de la app y cópiala a los dos proyectos:

```
npm run app:sync
```

Verás primero la compilación de Next (líneas como `Creating an optimized production build`, `Compiled successfully` y una tabla con rutas `/`, `/_not-found`, `/~offline` y `/manifest.webmanifest`) y después las de Capacitor, que acaban con algo así:

```
✔ Copying web assets from out-app to android/app/src/main/assets/public
✔ Copying web assets from out-app to ios/App/App/public
[info] Sync finished in 0.1s
```

Si en cambio ves la palabra `Error` o `Failed`, copia el texto del error y envíalo; no sigas.

## Paso 3. El iPhone

**3.1 Conectar el iPhone y confiar en el Mac.** Conecta el iPhone al Mac con el cable y desbloquéalo. Aparecerá la pregunta «¿Confiar en este ordenador?» (en inglés, «Trust This Computer?»). Pulsa «Confiar» y escribe el código de tu iPhone en el propio teléfono. En el Mac puede aparecer también una ventana que pide permiso para que el accesorio se conecte: permítelo.

**3.2 Abrir el proyecto en Xcode.** En Terminal:

```
npx cap open ios
```

Se abre Xcode con el proyecto. La primera vez, abajo o arriba verás una barra que dice «Resolving Package Dependencies» o «Fetching»: Xcode está descargando una pieza de Capacitor. Espera a que desaparezca, puede tardar un minuto o dos. Si ves un error rojo sobre «Package», comprueba que tienes internet y pulsa en el menú File, Packages, Reset Package Caches, y luego File, Packages, Resolve Package Versions.

**3.3 Elegir tu equipo (tu Apple ID).** En la columna de la izquierda, arriba del todo, hay un icono azul con el nombre `App`. Púlsalo. En el centro aparece una lista con «TARGETS» y una entrada `App`: púlsala y luego, en la fila de pestañas, pulsa «Signing & Capabilities». Marca «Automatically manage signing». En el desplegable «Team»:

* Si ves tu nombre con «(Personal Team)» o el de tu cuenta de pago, elígelo.
* Si el desplegable dice «None» o «Add an Account…», pulsa «Add an Account…», entra con tu Apple ID en la ventana que se abre (la contraseña y el código de verificación los escribes tú ahí, no en el chat), cierra la ventana y elige tu equipo en el desplegable.

Debajo, en «Bundle Identifier», debe poner `com.kantenops.dev`. Si Xcode dice en rojo «Failed to register bundle identifier» o «The app identifier is not available», significa que ese identificador está tomado por otra cuenta: cámbialo solo para tu prueba añadiendo tus iniciales, por ejemplo `com.kantenops.dev.tunombre`, y avísanos de que lo hiciste. No lo uses en nada más.

**3.4 Activar el modo desarrollador en el iPhone.** Desde iOS 16 el teléfono lo exige. En el iPhone: Ajustes, Privacidad y seguridad, y baja hasta «Modo desarrollador». Esa opción solo aparece después de que el iPhone se haya conectado una vez a Xcode con el cable. Actívala, el iPhone pedirá reiniciarse y al volver a encender pedirá confirmar con «Activar» y tu código. Si no ves «Modo desarrollador», vuelve a Xcode, elige tu iPhone como destino (paso siguiente) y pulsa ▶ una vez: aunque falle, hace que aparezca.

**3.5 Elegir el iPhone y ejecutar.** En la barra de arriba de Xcode hay un desplegable con un nombre de simulador, por ejemplo «iPhone 17». Pulsa y elige tu iPhone, que aparece por su nombre bajo «iOS Device» (si aparece en gris o con «Unavailable», desbloquéalo y espera unos segundos). Pulsa el botón ▶ de arriba a la izquierda. Xcode compila (arriba se ve «Build Succeeded» al acabar) e instala la app.

La primera vez es normal que falle con un mensaje parecido a «Could not launch App» o «Untrusted Developer». Es la protección del iPhone. En el iPhone: Ajustes, General, «VPN y gestión de dispositivos» (en algunas versiones «Gestión de dispositivos»), pulsa tu Apple ID bajo «App de desarrollador», pulsa «Confiar en …» y confirma. Vuelve a Xcode y pulsa ▶ otra vez. La app «Kanten Dev» se abre sola en el iPhone.

Con una cuenta gratuita de Apple, la app caduca a los siete días y hay que repetir el ▶ desde Xcode para renovarla [R, no comprobado en tu cuenta]. Si tu cuenta es la de pago, el límite es mayor. No importa para esta prueba.

## Paso 4. El Android

**4.1 Activar la depuración por USB en el teléfono.** En el Android: Ajustes, «Acerca del teléfono» (a veces dentro de «Información del sistema»), y pulsa siete veces seguidas sobre «Número de compilación». Aparecerá un aviso de que ya eres desarrollador. Vuelve a Ajustes, entra en «Sistema» y luego «Opciones de desarrollador» (la ruta cambia según la marca; si no la encuentras, busca «desarrollador» en el buscador de Ajustes). Activa «Depuración por USB».

**4.2 Conectar el cable.** Conecta el Android al Mac. En el teléfono aparece «¿Permitir la depuración por USB?» con una huella o código. Marca «Permitir siempre desde este ordenador» y pulsa «Permitir». Si el teléfono muestra una notificación «Cargando este dispositivo por USB», púlsala y elige «Transferencia de archivos»: algunas marcas lo necesitan para que el Mac lo vea.

**4.3 Abrir el proyecto en Android Studio.** En Terminal:

```
npx cap open android
```

Se abre Android Studio con el proyecto. Abajo a la derecha verás una barra de progreso («Gradle sync», «Downloading…», «Indexing…»). La primera vez descarga cosas y tarda varios minutos. Espera a que termine del todo. Si aparece un aviso que ofrece «Update Gradle» o «Upgrade Android Gradle Plugin», no aceptes actualizar: pulsa «Remind me later» o cierra el aviso, para no cambiar lo que viene del proyecto. Si pregunta si confías en el proyecto («Trust Project»), pulsa «Trust Project».

**4.4 Elegir el teléfono y ejecutar.** En la barra de arriba hay un desplegable con el nombre del aparato (al principio puede decir «No Devices» o el nombre de un emulador). Púlsalo y elige tu teléfono por su modelo. Si no aparece, comprueba el cable, el paso 4.1 y 4.2, y desbloquea el teléfono. Pulsa el triángulo verde ▶ («Run»). Android Studio compila e instala, y al terminar la app «Kanten Dev» se abre sola en el teléfono. Abajo, en la pestaña «Build», verás «BUILD SUCCESSFUL».

## Paso 5. Qué debes ver y qué debes enviar de vuelta

En los dos teléfonos debe verse una pantalla casi vacía con tres líneas:

```
Kanten
Con red
Plataforma: ios        (o «Plataforma: android» en el Android)
```

La palabra «Kanten» va en letras grandes. Si pone «Plataforma: web», la app no está corriendo como app: avisa.

Haz estas capturas, en cada teléfono, y envíalas en el chat:

1. **Con red.** Con el teléfono conectado al wifi o a datos, abre la app y haz una captura de la pantalla. En el iPhone: botón lateral y subir volumen a la vez. En el Android: botón de encendido y bajar volumen a la vez (en algunas marcas es deslizar tres dedos).
2. **Sin red.** Con la app abierta, activa el modo avión (en el iPhone, desliza desde la esquina superior derecha y pulsa el icono del avión; en el Android, desliza desde arriba y pulsa «Modo avión»). Si el wifi se vuelve a conectar solo, apágalo también. Espera cinco segundos sin cerrar la app. El texto debe cambiar de «Con red» a «Sin red». Haz la captura. Después desactiva el modo avión y comprueba que vuelve a decir «Con red».

Envía también, por cada teléfono, estas tres cosas escritas: el modelo del teléfono, la versión del sistema (en Ajustes, «Acerca de») y si «Sin red» tardó más de unos segundos en aparecer. Con eso basta: no hace falta ninguna otra cosa. «Con red» significa que el teléfono se cree conectado, no que internet funcione; un wifi sin salida a internet puede seguir diciendo «Con red», y eso se anotará como observación, no como fallo.

## Si algo falla

| Qué ves | Qué hacer |
|---|---|
| `node -v` no muestra `v22.` | Repite el paso 1.1. Con otra versión, `npm ci` puede quejarse. |
| `npm ci` termina con `Error` | Copia el texto del error y envíalo. No uses `npm install`: cambiaría archivos del proyecto. |
| Xcode: «Signing requires a development team» | No has elegido equipo: paso 3.3. |
| Xcode: «Failed to register bundle identifier» | Paso 3.3, añadir tus iniciales al identificador de tu prueba y avisar. |
| iPhone: «Untrusted Developer» al abrir | Paso 3.5: confiar en tu Apple ID desde Ajustes. |
| Xcode no ve el iPhone | Cable de datos, iPhone desbloqueado, «Confiar» pulsado y Modo desarrollador activado. |
| Android Studio no ve el teléfono | Pasos 4.1 y 4.2; prueba otro cable y «Transferencia de archivos». |
| Android Studio: avisos de «Update Gradle» | No actualizar (paso 4.3). |
| Pantalla blanca o negra en la app | Haz una captura y envíala con la hora aproximada. No la reinstales varias veces. |

## Cuando termines

Cierra Xcode y Android Studio. No hay nada que guardar ni subir. Envía las capturas y las notas del paso 5 al chat. Con eso el equipo pasa al paso 2 de la nota (almacenamiento y la prueba de cincuenta eventos sin red en tus dos aparatos). Todo se hace con datos ficticios.

## Paso 2 de la nota: la cola sin red dentro de la app (añadido el 1-12-2026)

Este apartado es para cuando el paso 1 ya funcionó en tus teléfonos. La app trae ahora, debajo de «Con red», un bloque llamado «Cola sin red (paso 2)» con tres contadores (pendientes, enviados y rechazados), un recibo con un código corto como `K7-M2QX` y tres botones. Todo son datos ficticios: el trabajador y el dispositivo son identificadores al azar creados en el teléfono. Lo que se guarda va cifrado en el teléfono. En este paso la app guarda en IndexedDB, igual que la página de prueba que ya usaste; el SQLite cifrado nativo llega después y esta prueba se repetirá con él.

**Preparar.** En el Mac, en Terminal: `cd ~/Proyectos/kanten-ops`, `git pull`, `npm ci` y `npm run app:sync`. Después instala la app otra vez en cada teléfono como en los pasos 3 y 4 (botón ▶). Arranca también el servidor de prueba y el túnel como en `docs/PROTOCOLO_PRUEBA_MOVILES.md` (ventana A: `cd experimentos/sin-red`, `npm install` y `npm run servir`; ventana B: `cloudflared tunnel --url http://localhost:8787`). El servidor se actualizó hoy para aceptar a la app; si ya lo tenías abierto, ciérralo con Ctrl+C y vuelve a lanzarlo después del `git pull`.

**Conectar la app al servidor de prueba.** En la app, en el campo «Dirección del servidor de prueba», escribe la dirección del túnel seguida de `/ingerir`, por ejemplo `https://palabras-al-azar.trycloudflare.com/ingerir`, y toca fuera del campo. La app la recuerda. Si el túnel cambia de dirección, cámbiala aquí. Con el campo vacío nada sale del teléfono.

**Qué probar en cada teléfono, en este orden, anotando lo que ves:**

1. Activa el modo avión (y apaga el wifi si se reconecta solo). Toca «Guardar 50 eventos de prueba». Debe decir «Pendientes: 50» y el recibo «Guardado en tu móvil, pendiente de envío».
2. Cierra la app del todo (en iPhone, desliza hacia arriba desde abajo y aparta la app; en Android, botón de apps recientes y aparta la app). Ábrela otra vez. Debe seguir diciendo «Pendientes: 50».
3. Reinicia el teléfono con el modo avión puesto. Abre la app. Debe seguir diciendo «Pendientes: 50».
4. Quita el modo avión con la app abierta y espera hasta quince segundos sin tocar nada. Debe pasar sola a «Pendientes: 0» y «Enviados: 50», y el recibo a «Guardado en tu móvil, enviado a las HH:MM». Si no cambia sola, toca «Enviar ahora» y anota que hizo falta.
5. En el Mac, abre en el navegador `http://localhost:8787/estado`. El número `distintos` debe ser 50 por cada teléfono que haya subido (100 si subieron los dos) y nunca mayor.
6. Repite el paso 1 y, con 50 pendientes, quita y pon el modo avión varias veces seguidas mientras envía. Al final deben quedar 0 pendientes y `distintos` debe haber subido exactamente 50.

**Qué enviar de vuelta.** Por teléfono: modelo y versión del sistema, el resultado de cada paso (sí o no, con la cifra que veías), si el paso 4 se envió solo o hizo falta «Enviar ahora», cuánto tardó más o menos en guardar los 50 en el paso 1 y una captura del bloque tras el paso 4. Si aparece algún «Rechazados» distinto de 0 o un texto rojo, copia ese texto tal cual. No envíes la dirección del túnel: no hace falta y deja de funcionar al cerrarlo.

**Al terminar,** Ctrl+C en las dos ventanas de Terminal. El túnel y el servidor se cierran y los eventos de prueba se pierden con ellos, que es lo esperado.
