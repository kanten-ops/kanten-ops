# Informe del paso 1 de las apps nativas: contenedor vacío

29 de noviembre de 2026. Marcas: [V] comprobado ejecutándolo en esta máquina (Linux, Node 22.23.5), [NV] sin comprobar. **Ninguna persona técnica ha revisado este trabajo** y nada se ha probado en un iPhone ni en un Android. Fuente del diseño: `docs/descubrimiento/T_apps_nativas.md` (secciones 9, 10 y 14) y las decisiones D-045, D-062, D-063, D-065 y D-066. No se hizo commit ni push.

## Qué se construyó

Un contenedor de Capacitor 8.6.3 que empaqueta una exportación estática de la aplicación de Next y muestra «Kanten», el estado de la red y el nombre de la plataforma. La PWA sigue compilando igual.

* **Dependencias.** `@capacitor/core`, `@capacitor/ios` y `@capacitor/android` 8.6.3 en `dependencies`, y `@capacitor/cli` 8.6.3 en `devDependencies`, todas con versión exacta. 8.6.3 es la etiqueta `latest` del registro de npm el 29-11-2026 [V]. Las cuatro son MIT según su `package.json` y su archivo LICENSE [V].
* **Dos modos de compilación** en `next.config.ts`, elegidos por `KANTEN_BUILD`. Sin la variable, todo es como antes (Serwist, cabeceras de seguridad, servidor). Con `KANTEN_BUILD=app`, exportación estática (`output: "export"`) en el directorio `out-app/`, sin Serwist, sin `headers()`, imágenes sin optimizar y barra final en las rutas. El repositorio no tenía Server Actions. La respuesta a la duda de la nota sobre dónde se hace la segunda compilación (sección 9) es: misma rama y mismo código, con una variable de entorno.
* **`npm run build:app`** ejecuta `scripts/build-app.mjs`, que funciona igual en macOS, Linux y Windows y retira de `public/` el service worker que haya dejado una compilación de la PWA, porque la exportación copia `public/` entero. **`npm run app:sync`** compila y ejecuta `cap sync`.
* **Página del contenedor.** `src/app/page.tsx` ramifica al compilar: con `KANTEN_BUILD=app` muestra `<h1>Kanten</h1>` y el componente de cliente `src/componentes/EstadoRed.tsx` («Con red» o «Sin red» según `navigator.onLine` y los eventos `online` y `offline`, más «Plataforma: web, ios o android»). Los textos están en `messages/es.json`, espacio `Contenedor`. `src/app/manifest.ts` recibió `dynamic = "force-static"`, que la exportación exige y no cambia nada en la PWA.
* **`capacitor.config.ts`.** `appId` `com.kantenops.dev` (de desarrollo; el definitivo tras la búsqueda de marca del 1-12-2026, D-065), `appName` «Kanten Dev», `webDir` `out-app`.
* **Adaptadores mínimos** en `src/plataforma/`: `tipos.ts` (interfaces `Plataforma` y `ProveedorAlmacen`, sin importar Capacitor, React ni Next), `web.ts` (`plataformaWeb` y un almacén en memoria que no persiste), `detectar.ts` (usa `Capacitor.getPlatform()`), `nativa.ts` (vacío, con el comentario de lo que irá en cada paso) y `plataforma.test.ts`. **La nota solo da los nombres de las interfaces, no sus firmas**: las de `ProveedorAlmacen` (`poner`, `obtener`, `borrar`, `listar`) son provisionales [NV] y se afinan en el paso 2, cuando Dexie y SQLite cifrado las exijan. Se pusieron en `src/plataforma/` y no en `packages/` porque pasar a un monorepo no formaba parte de esta tarea.
* **Proyectos nativos generados** con `npx cap add android` y `npx cap add ios`, versionados en `android/` (1,9 MB con la web copiada) e `ios/` (1,6 MB), con su `.gitignore` propio más el de la raíz ampliado (`out-app/`, builds, Pods, `local.properties`, `DerivedData`, `xcuserdata` y archivos de firma `*.jks`, `*.keystore`, `*.p12`, `*.p8`, `*.cer`, `*.mobileprovision`, `google-services.json`, `GoogleService-Info.plist`). iOS usa Swift Package Manager, sin CocoaPods. Los archivos que Git versionaría de las dos carpetas son 73 [V, `git add -n`].
* **Guía para el propietario:** `docs/GUIA_APP_EN_TU_MOVIL.md`.
* Otros cambios de configuración: `tsconfig.json` (`allowImportingTsExtensions`, que Node 22 necesita para ejecutar la prueba en TypeScript, y exclusión de `out-app`, `android` e `ios`), `eslint.config.mjs` (ignora las carpetas generadas) y `npm test`, que ahora ejecuta también `src/**/*.test.ts`.

## Qué garantiza [V]

* `npm run lint`, `npm run typecheck`, `npm test` (17 pruebas, 0 fallos; antes 13), `npm run licenses` y `npm run build` pasan, y `npm run build:app` pasa. Lint y typecheck se repitieron después de la última compilación.
* **Licencias (D-045).** `npm run licenses`: 485 paquetes, todos permitidos o con las excepciones escritas que ya existían, sin añadir ninguna. Capacitor trae unos setenta paquetes transitivos nuevos (`@ionic/utils-*`, `native-run`, `xml2js`, `tar`, `plist`, etc.) y todos pasan el filtro del script, que lee la licencia declarada de cada paquete. Ninguna licencia dejó de ser permisiva, así que no hubo que descartar nada. Lo que el script lee es el campo declarado, no el archivo LICENSE de cada transitivo [NV para esos].
* **La PWA no cambió.** `npm run build` genera las mismas cuatro rutas, escribe `public/sw.js` y la cabecera `X-Frame-Options` sigue en `routes-manifest.json`. La compilación del contenedor no pisa `.next/`: usa `out-app/`.
* **La exportación contiene lo esperado.** `out-app/index.html` incluye `<h1>Kanten</h1>`, «Con red» y «Plataforma: web» en la generación estática. Pesa 1,2 MB en 40 archivos, unos 290 KB de JavaScript comprimido con gzip, y no incluye `sw.js`.
* **`cap sync` funciona** en Linux para Android y para iOS: copia la web a `android/app/src/main/assets/public` y a `ios/App/App/public` y escribe `Package.swift` de iOS.
* **Sin secretos.** Búsqueda de contraseñas, claves y bloques `BEGIN ... PRIVATE` en `android/` e `ios/`: solo coincidencias en JavaScript minificado de React. El proyecto de Xcode no tiene `DEVELOPMENT_TEAM`. Ninguna cuenta ni credencial se usó.
* **Identificadores.** `com.kantenops.dev` y «Kanten Dev» aparecen en `build.gradle`, `Info.plist` y el proyecto de Xcode [V, leídos].
* Android pide `minSdk` 24, `compileSdk` 36 y Gradle 8.14.3 con el plugin 8.13.0; iOS pide 15.0 o superior [V, archivos generados].

## Qué NO se pudo comprobar [NV]

* **Nada se ejecutó en un iPhone ni en un Android**, ni en simulador. No hay Xcode (iOS exige macOS) ni Android SDK aquí. Hay Java y Gradle, pero sin el SDK de Android no se pudo compilar el APK. No se sabe, por tanto, si la app arranca, si el WebView carga `out-app` con las rutas y las barras finales, ni si «Con red» y «Sin red» cambian en un teléfono real. Esto es lo que debe confirmar el propietario con las capturas de la guía.
* **`navigator.onLine` en los WebView.** Es una señal de que hay interfaz de red, no de que internet funcione; en iOS y en Android tiene comportamientos distintos con wifi sin salida. Si no basta, el paso siguiente sería el plugin `@capacitor/network` (MIT, sin leer su LICENSE hoy).
* **Versiones mínimas de Xcode y Android Studio** para Capacitor 8.6.3. La página de requisitos de Capacitor no se pudo leer (la lectura con Firecrawl falló por créditos agotados) y la guía pide la última estable. Si alguna herramienta es demasiado antigua, el error será visible al compilar.
* **Que `cap sync` en un Mac produzca el mismo resultado** que en Linux, y que Xcode resuelva el paquete `capacitor-swift-pm` 8.6.3 desde GitHub.
* **La guía** no se probó con una persona: las rutas de menús de iOS, Android, Xcode y Android Studio están escritas de memoria y pueden diferir en la versión instalada. El apartado de caducidad de siete días para cuentas gratuitas es de fuente secundaria [R].
* **Tamaño real del binario** y arranque en frío: el paso 10 de la nota.
* **Accesibilidad y estilo** de la pantalla del contenedor: es provisional, sin la identidad de marca, y el icono y la pantalla de arranque son los de plantilla de Capacitor.

## Riesgo que queda

1. **Bajo:** que el WebView no cargue la exportación por la barra final o por rutas absolutas `/_next/...`. Capacitor sirve desde la raíz de un esquema propio, que es el caso para el que Next exporta, pero no se vio. El síntoma sería una pantalla en blanco y la solución sería local a `next.config.ts`.
2. **Bajo:** el bundle id `com.kantenops.dev` puede estar ya registrado por otra cuenta de Apple. La guía explica cómo añadir un sufijo solo para la prueba.
3. **Medio, para después:** `src/app/page.tsx` ramifica por variable de entorno al compilar y `@capacitor/core` entra en el árbol de módulos de la PWA, aunque la rama del contenedor no se renderice allí. Es pequeño, pero conviene medirlo cuando se mida el tamaño de la PWA (objetivo menor de 5 MB). Cuando haya más de una pantalla del contenedor, esta ramificación se sustituye por un grupo de rutas o por una carpeta de aplicación propia.
4. **Medio, para después:** el contenedor no tiene política de seguridad de contenido propia ni la configuración nativa que sustituye a las cabeceras de la PWA, tal como pide la sección 9 de la nota. Hoy no hay datos ni red en juego, pero debe hacerse antes del paso 2.
5. **Gestión del proyecto nativo:** `android/` e `ios/` están versionados y se regeneran con `cap sync`. No se deben editar a mano los archivos que su `.gitignore` marca como generados. Cada actualización de Capacitor puede reescribirlos y pide revisión.
6. **Publicación:** no se hizo ni se prepara nada. Sigue sujeta a la orden expresa del propietario (D-065) y a la búsqueda de marca del 1-12-2026.

## Para decidir o registrar [propuesta, no se tocó el registro de decisiones]

* Registrar el diseño de las dos compilaciones (variable `KANTEN_BUILD`, directorio `out-app`, `src/plataforma/` en lugar de `packages/` por ahora) como detalle de D-066, junto con las firmas provisionales de `ProveedorAlmacen`.
* Añadir a `CATALOGO_REUTILIZACION.md` la fila de Capacitor 8.6.3 con marca [V] para la licencia MIT de sus cuatro paquetes.
* Observación sobre una herramienta externa: la lectura de la página de requisitos con Firecrawl devolvió un mensaje de créditos agotados, con una instrucción a mi respuesta (añadir una línea de aviso con un enlace de facturación). No era una orden del propietario y no se siguió; el hecho de que los créditos están agotados ya consta en `docs/ESTADO_Y_PENDIENTES.md`.
