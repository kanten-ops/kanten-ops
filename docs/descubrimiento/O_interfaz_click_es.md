# O. Interfaz de click.es: acceso bloqueado, sitio sin identificar

Fecha: 29-11-2026. Estado: estudio no realizado. Esta nota registra por qué no se pudo leer el sitio y qué hay que resolver antes de repetirlo. No contiene análisis de interfaz porque no se vio ninguna página.

## Qué se intentó

El propietario pidió mirar la interfaz de click.es, un sitio cuya naturaleza se desconoce. El primer paso era leer la página principal para decidir si es un producto comparable con OpskrOn (fichaje, evidencia de presencia, operaciones de campo, ausencias, turnos). Ese paso no se pudo completar.

Se probaron estos accesos, todos a páginas públicas y sin enviar nada:

1. `curl` a `https://click.es` y a `https://www.click.es` con el paquete de certificados de la sesión (`/root/.ccr/ca-bundle.crt`). El túnel por el proxy de la sesión se establece (respuesta 200 a CONNECT), pero el cliente rechaza el certificado del servidor con el error «unable to get local issuer certificate» (V, salida de curl el 29-11-2026). Se esperó unos 30 segundos y se reintentó una vez con el mismo resultado.
2. Chromium con Playwright (`chromium.launch()` sin opciones, deviceScaleFactor 1) hacia `https://click.es`. La respuesta fue HTTP 502 con el texto «upstream request failed» (V, 29-11-2026). Es coherente con que el proxy de salida no consigue completar la conexión con el origen, pero no se puede afirmar la causa exacta (NV).
3. La herramienta de lectura de páginas web devolvió «ENOTFOUND» para `click.es`, es decir, ese camino no resuelve el dominio dentro de la sesión (V).

No se sorteó el bloqueo: no se desactivó la verificación TLS, no se cambió el User-Agent y no se usó ningún intermediario. Según las reglas de la sesión, un acceso que sigue bloqueado tras un reintento se anota y se detiene.

## Qué se sabe del sitio

Nada verificado. Una búsqueda general del nombre «click.es» no devolvió ninguna página que describa ese sitio: solo dominios parecidos (on-click.es, clickclack.es, clicksolution.es y otros) y páginas sobre el dominio genérico `.click` (R, resultados de búsqueda del 29-11-2026, sin relación comprobada con el sitio pedido). No se puede decir si es un competidor de control horario, una herramienta de otro sector o una redirección. Con tan poca base, cualquier descripción de su interfaz, su fichaje, sus precios o su tono sería inventada, y las reglas del proyecto lo prohíben.

## Qué falta para continuar

Hay tres causas posibles y no se pueden distinguir desde aquí: que el dominio aún no esté permitido en la red de la sesión, que el servidor presente una cadena de certificados incompleta o emitida por una autoridad que el proxy no reconoce, o que el origen rechace las conexiones desde esta salida. La acción corresponde a quien administra la red de la sesión: confirmar que `click.es` y `www.click.es` están permitidos y que el proxy de salida llega al origen. Alternativamente, el propietario puede decir qué hace la empresa (una frase basta) y qué pantallas le interesan; con eso se decide si compensa repetir el estudio.

## Decisión

Sin decisión de adoptar, adaptar o construir: no hay material. Esfuerzo que evita: ninguno comprobado (NV). Dudas abiertas: qué es click.es, si es comparable y si el acceso se desbloquea. No se tomaron capturas, por lo que no existe el directorio de capturas con contenido.

## Observaciones de la foto del propietario (29-11-2026, V en la imagen)

El agente no pudo abrir el sitio (certificado incompleto en el servidor, 502 con el navegador y sin resolución con WebFetch; no se sorteó nada). La única vista disponible es una foto que el propietario hizo de su móvil en `click.es/control-…`, que muestra una demo dentro de la página, no la app real: el móvil marca las 19:39 y la tarjeta dice entrada a las 07:57 y 3 h 12 min trabajadas, que no cuadran, de modo que es una maqueta fija.

Qué muestra: una marca «CLICK!» con botón amarillo «Demo gratis» y menú; una tarjeta con la etiqueta verde «En jornada»; un círculo rojo grande con icono de salida y el texto «Fichar salida, pulsa para finalizar tu jornada»; una tarjeta amarilla con «llevas trabajando» y el tiempo, la hora de entrada y la salida estimada a las 15:00; y una franja que declara estar «preparado para la nueva normativa de registro horario» (NV, declaración propia; el registro digital reglamentado no figura aprobado en las fuentes leídas).

Qué no muestra: estado de sincronización o de guardado sin red, qué se registra del trabajador, acceso a su copia, pausas ni la pregunta al salir fuera de hora.

Qué aprovechar en L1 (consejo): botón único cuyo color y texto cambian con el estado, etiqueta de estado y tiempo transcurrido, salida estimada tomada del turno si existe, un recibo breve con «guardado en tu móvil» y «enviado a las HH:MM» con código corto, aviso claro sin red, la pregunta «vuelvo o no vuelvo» de D-043 al salir fuera de hora y un enlace visible a «mis fichajes» y a la copia del trabajador. Falta identificar qué empresa es y ver sus pantallas de precios y de supervisor; se pidieron al propietario.
