# Prueba de la cola sin red en un teléfono real (subetapa 1.4)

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
