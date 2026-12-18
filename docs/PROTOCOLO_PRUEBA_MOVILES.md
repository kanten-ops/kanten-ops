# Pruebas de la app de OpskrOn en un teléfono real

El primer apartado es el guion de la app nativa completa (17-12-2026, paso 3). El segundo conserva la prueba de la cola sin red en una página web que se hizo en la subetapa 1.4 (28-11-2026). Todo con datos ficticios y sin coste.

## Guion de la app nativa, una prueba por capacidad

Requisito: la app «OpskrOn Dev» instalada según `docs/GUIA_APP_EN_TU_MOVIL.md`, con la clave pública puesta y una cuenta de ensayo de un operario. Repetir en cada teléfono (Android y iPhone) y anotar si funciona, con la frase exacta que muestra la app. Las capturas son de pantalla completa; antes de enviarlas, comprueba que no se ve ninguna clave.

Para cada una, abre «Conexión y pruebas del móvil» (enlace pequeño bajo el formulario de «Entrar» o en «Cuenta»). Arriba debe decir «Estás dentro de la app (iPhone)» o «(Android)»; si dice «navegador», no se está probando lo nativo.

| N.º | Prueba | Cómo | Debe pasar | Captura a devolver |
|---|---|---|---|---|
| 1 | Base cifrada | Tarjeta «Base de datos del teléfono», «Probar» | «Funciona: … base SQLite cifrada del teléfono». Si dice «almacenamiento del navegador», falla | La tarjeta con el resultado |
| 2 | Fichar con red | Entrar, Fichaje, «Fichar entrada» | El fichaje aparece en «Fichajes de hoy» y pasa a «enviado a las HH:MM» | Pantalla de Fichaje con el recibo |
| 3 | Fichar sin red | Modo avión, «Fichar entrada» dos veces, cerrar la app del todo, reabrirla, quitar el modo avión y esperar 15 s | Tras reabrir siguen 2 fichajes «pendientes de envío»; al volver la red pasan a «enviado» solos, sin duplicados | Pantalla con los pendientes y otra con ellos enviados |
| 4 | Reinicio con pendientes | Modo avión, fichar, reiniciar el teléfono, abrir la app | Los pendientes siguen ahí (esto prueba que SQLite cifrado sobrevive; en el iPhone es lo que IndexedDB no garantizaba) | Pantalla tras el reinicio |
| 5 | QR | Tarjeta «Código QR», «Escanear código»; enseñar al teléfono un QR desde otra pantalla | Pide permiso de cámara una vez, abre la cámara y muestra «Leído: …». Probar con luz normal y escasa | Pantalla con el resultado |
| 6 | NFC | Tarjeta «Placa NFC», «Leer placa», acercar una placa NTAG 424 DNA o cualquier etiqueta NDEF | Muestra «Leída: https://…» con la URL de la placa. Si la placa trae el mensaje de OpskrOn, la URL lleva los parámetros del SDM. Anotar cuántas lecturas salen por toque y si el contador de la URL sube en cada toque. iPhone: hace falta cuenta de pago (paso B.4 de la guía) | Pantalla con la URL leída (tapa los parámetros largos si quieres) |
| 7 | Ubicación | Tarjeta «Ubicación», «Probar ubicación»; dar «Mientras se usa la app» | Pide permiso solo ahora, nunca al abrir la app. Muestra precisión y coordenadas. Después, negarlo en Ajustes y repetir: «Sin posición». Comprobar en Fichaje que sin permiso se puede fichar igual | Pantalla con el resultado y otra con el permiso negado |
| 8 | Aviso local | Tarjeta «Aviso en el teléfono», «Avisarme en 5 segundos», permitir notificaciones, bloquear la pantalla | Llega la notificación «OpskrOn Dev» en unos 5 s (en Android 12 o superior puede tardar hasta un minuto si el sistema no concede alarmas exactas; anotarlo) | Captura de la notificación |
| 9 | Kiosco (solo Android) | Encender el interruptor «Modo kiosco» (tarjeta «Interruptores»), cerrar y abrir la app, tarjeta «Modo kiosco», «Activar» | Pantalla completa y teclas bloqueadas. «Salir» lo desactiva. Anotar si se puede salir con el botón de inicio o con el de atrás: se espera que sí en algún caso, porque no es el bloqueo de empresa | Pantalla en modo kiosco y nota de qué teclas escapan |
| 10 | Atestación | Encender el interruptor «Atestación del aparato», reiniciar la app, tarjeta «Atestación», «Comprobar» | Dice si el aparato la admite y el formato. No envía nada | Pantalla con el resultado |
| 11 | Interruptores | Apagar «Base de datos cifrada», reiniciar la app, repetir la prueba 1 | Dice «almacenamiento del navegador»: el interruptor funciona. Volver a encenderlo | Pantalla con el resultado |

Anota también, por teléfono: modelo, versión del sistema, si la app tardó más de dos segundos en abrir y si el teclado tapa algún campo. El coste del cifrado en un Android de gama baja se mide guardando 50 fichajes sin red en la prueba 3 y anotando cuánto tarda el botón en responder cada vez (esperado: sin retardo apreciable).

## Prueba de la cola sin red en una página web (subetapa 1.4)

28 de noviembre de 2026. Sin coste: el túnel gratuito de Cloudflare no necesita cuenta. Solo se manejan datos sintéticos (eventos de prueba), nada real. Mientras el túnel esté abierto, la dirección es pública pero aleatoria y se cierra con Ctrl+C.

## Preparar el Mac (una vez)

En la Terminal, una línea cada vez:

1. `brew install node cloudflared`
2. `cd ~/Proyectos/kanten-ops/experimentos/sin-red` (ajuste la ruta si su carpeta es otra)
3. `npm install`

## Arrancar la prueba (cada vez)

Ventana de Terminal A:

1. `npm run servir` (debe decir `http://localhost:8787`; déjela abierta)

Ventana de Terminal B (menú Shell, Nueva ventana):

1. `cloudflared tunnel --url http://localhost:8787`
2. Busque en la salida una dirección que acaba en `trycloudflare.com` y empieza por `https://`. Esa es la que se abre en el teléfono.

## Qué hacer en cada teléfono

Repetir en iPhone (Safari) y en Android (Chrome). Anotar el resultado de cada paso.

1. Abrir la dirección en el teléfono, sin instalar nada. Debe verse la página de prueba.
2. Activar el modo avión. Pulsar «Crear 50 eventos». Comprobar que el estado muestra 50 pendientes.
3. Recargar la página. Siguen 50 pendientes. Cerrar el navegador del todo y reabrirlo. Siguen 50.
4. Reiniciar el teléfono (con el modo avión puesto). Volver a abrir la dirección. Siguen 50.
5. Quitar el modo avión. Pulsar «Subir pendientes». Esperado: 50 enviados, 0 pendientes.
6. Repetir los pasos 2 a 5 con la página instalada en la pantalla de inicio (Compartir, «Añadir a pantalla de inicio» en iPhone; menú, «Instalar app» en Android).
7. Dejar 50 eventos sin subir, no tocar el teléfono ocho días y comprobar si siguen (esto es lo que más interesa en iPhone). Si no se puede esperar, anotarlo como «no probado».

## Qué devolver

Una tabla breve por teléfono. Ejemplo:

| Prueba | iPhone Safari | iPhone instalada | Android Chrome | Android instalada |
|---|---|---|---|---|
| Recargar conserva 50 | | | | |
| Cerrar y reabrir conserva 50 | | | | |
| Reiniciar conserva 50 | | | | |
| Subida da 50 enviados, 0 pendientes | | | | |
| Tras 8 días siguen | | | | |
| Modelo y versión del sistema | | | | |

Cualquier mensaje de error o comportamiento raro, tal cual lo ve en pantalla. Con esto se escribe el informe del experimento.

## Al terminar

En ambas ventanas de Terminal, Ctrl+C. Con eso el túnel y el servidor se cierran.

## Cambios del 28-11-2026 tras la primera prueba en iPhone

Ver estado muestra ahora también lo que contó el servidor (`servidor.distintos` son los eventos distintos que recibió; debe coincidir con `enviados` de la página, sumando todos los teléfonos que hayan subido). El botón «Reiniciar la prueba en este teléfono» vacía la cola del teléfono para repetir desde cero. Para tener estos cambios hay que parar el servidor (Ctrl+C en su ventana), ejecutar `git pull origin claude/eager-dijkstra-a4k5is` y volver a lanzar `npm run servir`. El túnel puede seguir encendido.

## Resultados

**28-11-2026, primera tanda, informada por el propietario, sin cifras ni modelo todavía [V según el propietario].** Con la versión nueva del servidor, el propietario creó eventos sin red, reinició, comprobó que seguían, volvió a conectar y subió: el estado se actualizó y la verificación contra el servidor fue correcta. Faltan por registrar: modelo y versión del sistema del teléfono, si fue Safari normal o la página instalada, si el reinicio fue del teléfono, y las cifras finales de «pendientes», «enviados» y `servidor.distintos`. Sigue sin probarse: el Android, la página instalada en la pantalla de inicio de cada sistema y la espera de ocho días sin tocar el teléfono, que es la que decide si Safari conserva los datos.
