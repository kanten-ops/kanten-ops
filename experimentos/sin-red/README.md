# Experimento 1.4: cola de eventos sin red

Banco de pruebas de la subetapa 1.4 del plan de la fase 1. No forma parte de la aplicación y no se compila con ella. Contiene una cola propia sobre IndexedDB con Dexie (Apache 2.0, licencia leída en `node_modules/dexie/LICENSE`), un servidor simulado que deduplica por `event_id` como el libro de la 1.2 y que puede perder respuestas a propósito, una página de prueba manual (`index.html`) y las pruebas automáticas del protocolo.

## Cómo se ejecuta

```
cd experimentos/sin-red
npm install
npm test            # ocho pruebas en Chromium con Playwright (app.test.mjs necesita antes `npm run build:app` en la raíz)
npm run servir      # sirve la página manual en http://localhost:8787
```

Las pruebas necesitan Chromium y Playwright instalados en la máquina. La integración continua no las ejecuta todavía.

## Qué se probó aquí [V, 27-11-2026, Chromium de escritorio]

Cincuenta eventos creados sin red sobreviven a recargar y a cerrar y reabrir el navegador, y suben sin pérdidas ni duplicados. Con un 35 % de respuestas perdidas después de procesar, los reintentos terminan con exactamente cincuenta eventos distintos en el servidor, y hubo reenvíos reconocidos como duplicados. Dos pestañas que escriben a la vez no pierden eventos. El contenido guardado va cifrado con AES-GCM y la clave es no exportable. Cifrar y guardar cuesta unos 0,65 ms por evento (500 eventos en 327 ms). Borrar los datos del sitio vacía la cola, y entonces no hay forma de saber qué faltaba por subir.

## Qué NO se probó y exige dispositivos reales [NV]

* **iPhone con la PWA instalada y sin instalar**, que es la mayor incógnita. Safari puede borrar el almacenamiento de un sitio tras siete días sin uso cuando la PWA no está instalada [R]. WebKit no está instalado en esta máquina.
* **Android con Chrome** real, con la PWA instalada y sin instalar.
* **Reinicio del móvil**, memoria baja y cierre forzado de la aplicación.
* **Almacenamiento persistente** (`navigator.storage.persist()`) y lo que el sistema concede.
* **Coste del cifrado en un móvil de gama baja**, que el escritorio no representa.
* **La comparación con PowerSync**, que necesita su servicio (en la nube o autoalojado) y por tanto una cuenta y posiblemente gasto. No se ha hecho ni se hará sin aprobación del propietario. La licencia del servicio, y no solo la del SDK, se confirma por escrito antes de adoptarlo.
* **Subida mediante la función de ingestión real** del libro. Aquí el servidor es una simulación, y la conexión con `ledger.ingerir_evento` llega en la 1.3, cuando haya identidad de dispositivo.

## Protocolo manual para móviles

Hace falta publicar la página en una dirección HTTPS, porque el cifrado y el almacenamiento persistente exigen un contexto seguro y un móvil no llega a `localhost`. Con la página abierta: apagar la red (modo avión), pulsar «Crear 50 eventos», comprobar el estado, recargar, cerrar y reabrir la aplicación, repetir en la PWA instalada y sin instalar, reiniciar el móvil, volver a abrir, encender la red y pulsar «Subir pendientes». El resultado esperado es cincuenta enviados, cero pendientes, y en el servidor cincuenta eventos distintos. Anotar por plataforma qué pasa y cuánto tarda.

## Decisión pendiente

La hipótesis del plan es que la cola propia basta en E1, porque la línea L1 baja poco y sube eventos de solo inserción. Con estos resultados no hay motivo para descartarla, pero la decisión se toma con el informe del experimento en iPhone y Android reales, que escribe y firma el propietario o el programador revisor, no un agente.
