# Informe del paso 2 de las apps nativas: interfaz de almacenamiento y cola sin red

1 de diciembre de 2026. Marcas: [V] comprobado ejecutándolo en esta máquina (Linux, Node 22.23.5, Chrome for Testing 158 sin interfaz), [NV] sin comprobar. **Ninguna persona técnica ha revisado este trabajo** y nada se ha probado en un iPhone ni en un Android. Fuentes del diseño: `docs/descubrimiento/T_apps_nativas.md` (secciones 9 y 10, paso 2), CLAUDE.md (sección 8), `docs/INFORME_APP_PASO_1.md`, `experimentos/sin-red/` y el contrato de `ledger.ingerir_evento` en `supabase/migrations/20261127000100_libro_inmutable.sql`, que se leyó y no se cambió. No se hizo commit ni push, no se tocaron `supabase/`, `sitio/` ni los documentos de decisiones.

## Qué se construyó

**Interfaces definitivas** en `src/plataforma/tipos.ts`, que sustituyen a las provisionales del paso 1. `ProveedorAlmacen` guarda documentos JSON por colección con un índice textual opcional, lista en orden de identificador (con límite, sentido y continuación), cuenta por índice y tiene `aplicar`, una escritura atómica de varias operaciones, que es lo que permite guardar un evento y avanzar la cadena del dispositivo a la vez. `ProveedorClave` cifra y descifra con datos asociados autenticados. `Bloqueo` da exclusión mutua por nombre.

**Implementaciones de almacén**, las tres con la misma prueba de contrato (`src/plataforma/contrato-almacen.ts`, ocho comprobaciones):

* `almacen-memoria.ts`, para pruebas. Pasa los valores por JSON para fallar aquí y no en el teléfono si alguien guarda algo que no es JSON.
* `almacen-indexeddb.ts`, con **Dexie 4.4.7** (Apache-2.0, leída en `node_modules/dexie/LICENSE` [V]; es la versión `latest` de npm el 1-12-2026 y la misma del experimento). Una tabla con clave `[coleccion+id]` y un índice `[coleccion+indice+id]`. Dentro de la transacción solo se esperan operaciones de Dexie, la regla que el experimento ya respetaba.
* `almacen-sql.ts`, sobre una interfaz mínima `ConexionSql`. Es la base de `AlmacenSqlite`. **El plugin `@capacitor-community/sqlite` no se instaló**: el archivo documenta el hueco, el adaptador de unas veinte líneas que falta y lo que hay que medir en el teléfono. Fui algo más allá de «solo la interfaz» porque Node 22 trae `node:sqlite` sin instalar nada, y así el SQL del teléfono ya pasa la prueba de contrato y una de reversión de transacción; el día del plugin solo queda el adaptador. Los nombres de métodos del plugin citados en el comentario son de memoria [NV].

**Clave** en `clave-webcrypto.ts`: AES-GCM de 256 bits creada como **no exportable**, sobre con versión, vector inicial de 12 bytes y etiqueta. La persistente guarda el objeto `CryptoKey` en su propia base de IndexedDB; si dos pestañas la crean a la vez, una transacción hace que ambas acaben con la misma. **Bloqueo** en `bloqueo.ts`: Web Locks entre pestañas, con exclusión local de reserva.

**Cola** en `src/cola/`, sin DOM, sin Node y sin Capacitor:

* `cola-eventos.ts`, clase `ColaEventos`. Al encolar compone el contenido, le pone `event_id` (UUID v7 generado en el teléfono), `t_wall` en ISO 8601, `t_mono` (milisegundos monotónicos enteros) con su `boot_id`, y la **cadena del dispositivo**: `device_seq` consecutivo y `device_prev_hash`, el SHA-256 del texto exacto del evento anterior, que es lo que `ledger.ingerir` comprueba. Cifra el texto con el `event_id` como dato asociado y guarda evento y cabeza de cadena en una sola escritura atómica. Al sincronizar envía por lotes en orden de `device_seq`, marca `enviando` antes de enviar, casa las respuestas por `event_id` y nunca por posición, trata `duplicado` como éxito, deja `rechazado` con su motivo sin parar la cola, y ante un fallo pasajero vuelve a `pendiente` y espera de forma exponencial con fluctuación (base 2 s, tope 5 min). Lo que quedó `enviando` por un cierre a mitad vuelve a `pendiente` al abrir y al empezar cada envío. Ofrece contadores (pendientes, enviando, enviados, rechazados), últimos recibos, lista de rechazados, `reintentarRechazado` sin cambiar el contenido, `purgarEnviados` y avisos a quien escuche.
* `contenido.ts` valida al encolar el contrato cerrado de `ledger.extraer` (claves, identificadores en minúsculas, códigos, rangos, 8192 bytes) y fija el orden de las claves para que el mismo evento dé siempre los mismos bytes. Una prueba lee la migración y falla si su lista de claves cambia.
* `recibo.ts`: «Guardado en tu móvil, enviado a las HH:MM», «Guardado en tu móvil, pendiente de envío» o «…, no aceptado por el servidor», y un código de seis caracteres con el alfabeto de la maqueta del sitio (sin I, O, 0 ni 1).
* `transporte.ts`: interfaz `TransporteEventos`, traducción de respuestas HTTP (`interpretarRespuesta`) y `crearTransporteFetch`, que envía un evento por llamada, en orden, y se detiene en el primer fallo pasajero. `transporte-simulado.ts` imita la idempotencia del libro y reproduce caída de red, caída a mitad de lote, respuesta perdida tras procesar, 5xx antes y después de procesar, 409, respuestas desordenadas y la app que muere con la petición en vuelo.
* `cola-app.ts` monta la cola en la app con IndexedDB, clave WebCrypto y Web Locks, con dispositivo y trabajador ficticios creados al azar en el teléfono.

**Pantalla.** `src/componentes/PanelCola.tsx` aparece en la página del contenedor (`KANTEN_BUILD=app`) bajo «Con red»: contadores, último recibo con código, «Guardar un evento de prueba», «Guardar 50 eventos de prueba», «Enviar ahora» y el campo de la dirección del servidor de prueba. Envía al volver la red (evento `online`), al guardar y cada quince segundos si no está en espera. Los textos están en `messages/es.json`, espacio `Cola`. Se carga con importación dinámica, de modo que Dexie no entra en el JavaScript inicial; la PWA no muestra el panel.

**Banco de pruebas.** `experimentos/sin-red/servidor.mjs` acepta ahora también el cuerpo `{"p_contenido": ...}` y responde CORS, para que la app instalada hable con él por el túnel del protocolo. Nuevo `experimentos/sin-red/app.test.mjs`: la exportación `out-app` en Chrome con Playwright contra ese servidor.

**Dependencias.** `dexie` 4.4.7 en `dependencies` y `fake-indexeddb` 6.2.8 en `devDependencies`, versiones exactas. `fake-indexeddb` es Apache-2.0 según su `LICENSE` leído [V] y su última publicación es del 8-11-2026 según npm [V].

## Decisiones técnicas tomadas y su razón

1. **El código del recibo sigue el formato de la maqueta, `XX-XXXX`**, que es el que existe en `sitio/src/componentes/MaquetaFichaje.tsx`, y no el ejemplo «ABCD-12» del encargo, que no coincide con él. Además deja de ser aleatorio: sale de los seis últimos bytes del `event_id`, que son aleatorios en v4 y en v7, para que el mismo evento muestre el mismo código en el teléfono y, en el futuro, en el portal y en el verificador. 256 es múltiplo de 32, así que no hay sesgo.
2. **La cola es dueña de la cadena del dispositivo.** El contrato del libro exige `device_seq` y `device_prev_hash`; calcularlos en el mismo bloqueo y la misma escritura que el evento es lo único que evita huecos o bifurcaciones si la app muere al guardar. El hash del libro del cliente sigue calculándose en el servidor (CLAUDE.md, sección 5); este es el enlace de la cadena del aparato, que el servidor recalcula.
3. **Se valida el contrato al encolar.** Un evento mal formado falla delante de la persona y no se queda días en la cola para acabar rechazado.
4. **401, 408, 409, 425, 429 y 5xx son pasajeros; 22023 y 403 son definitivos.** 409 se reintenta porque el reintento acaba en «duplicado». 403 se marca rechazado con motivo y se conserva cifrado en el teléfono, con `reintentarRechazado` para cuando se restituya un permiso.
5. **Tras confirmarse el envío se borra el texto cifrado** y se conserva solo el estado y el recibo. `event_type` queda en claro para pintar el recibo; el trabajador, el método y las horas van cifrados.
6. **Panel deshabilitado hasta que la cola abre.** La prueba en navegador encontró que la pantalla mostraba «Pendientes: 0» y aceptaba la dirección del servidor antes de abrir la base, y esa dirección se perdía. Ahora muestra «…» y los controles están deshabilitados hasta entonces.

## Qué garantiza [V]

* `npm run lint`, `npm run typecheck`, `npm test`, `npm run licenses`, `npm run build` y `npm run build:app` pasan. `npm test` ejecuta 95 pruebas sin fallos; 64 son de `src/cola` y `src/plataforma` (el paso 1 tenía 4) y el resto son de `scripts/` y de las funciones de `supabase/` que construye otro agente. Licencias: 487 paquetes, sin excepciones nuevas.
* **Cero pérdidas y cero duplicados en 200 ciclos de caída y recuperación**, con eventos nuevos en cada ciclo, red mala el 60 % de los ciclos con todos los fallos simulados mezclados, cierres de la app con el envío en vuelo, escrituras interrumpidas al guardar y al anotar resultados. Al final el servidor tiene exactamente los eventos guardados, ninguno con contenido distinto, la cadena de cada dispositivo es íntegra y hubo reenvíos reconocidos como duplicados. Se repitió con **162 semillas distintas** sin un fallo.
* **Idempotencia tras éxito parcial**: con la conexión cortada a mitad de lote, el reintento recibe «duplicado» por exactamente lo procesado y nada se guarda dos veces. Igual con la respuesta perdida tras procesar.
* **Cierre a mitad de envío** con IndexedDB y clave persistentes: al reabrir, lo que quedaba «enviando» vuelve a pendiente, se sube sin pérdidas ni duplicados y la cadena sigue con el evento siguiente.
* **Rechazo con motivo que no bloquea**: el anterior y el siguiente se envían, el rechazado queda con su motivo y puede volver a la cola sin cambiar su contenido.
* **Orden FIFO**: con fallos de red, de corte a mitad y de respuesta perdida, la primera llegada de cada evento al servidor sigue el orden en que se guardaron, y cada lote va en orden.
* **Respuestas fuera de orden** y 5xx, 5xx tras procesar y 409: cada resultado se casa con su evento y todo termina enviado una sola vez.
* **Cifrado**: el registro guardado no contiene el trabajador ni el método; los bytes cifrados no contienen el evento; otra clave, otro `event_id` como dato asociado o un byte cambiado no descifran; la clave persistente tiene `extractable = false` y `exportKey` falla. Con una clave ajena la cola marca el evento como ilegible y sigue con los demás.
* **Contrato de almacén** pasado por memoria, IndexedDB (Dexie sobre `fake-indexeddb`) y SQL (`node:sqlite`), más persistencia al cerrar y reabrir en IndexedDB y en un archivo SQLite, y reversión de una transacción SQL que falla a mitad.
* **La app real exportada** (`out-app`) en Chrome sin interfaz: 50 eventos guardados sin acceso al servidor siguen tras recargar y tras cerrar y reabrir el navegador, no están en claro en IndexedDB, y al volver el servidor suben 50 distintos con cero duplicados y el recibo «enviado a las HH:MM»; con un 35 % de respuestas perdidas, 50 distintos y reenvíos reconocidos. Las seis pruebas anteriores del experimento siguen pasando con el servidor modificado.
* **Coste en escritorio**: guardar 50 eventos desde la pantalla tarda unos 200 ms en Chrome sin interfaz (unos 4 ms por evento, incluido el repintado de contadores tras cada uno). El experimento medía 0,65 ms por evento sin interfaz ni hash.

## Qué NO se pudo comprobar [NV]

* **Nada en un iPhone ni en un Android**, ni en simulador: aquí no hay Xcode ni SDK de Android. No se sabe si IndexedDB, Web Locks, WebCrypto con clave no exportable y el evento `online` se comportan igual en WKWebView (`capacitor://localhost`) y en el WebView de Android (`https://localhost`), si la llamada al túnel pasa CORS desde esos orígenes ni si los datos sobreviven al reinicio del teléfono dentro de la app. Lo debe probar el propietario con el apartado nuevo de `docs/GUIA_APP_EN_TU_MOVIL.md`.
* **El criterio de éxito del paso 2 de la nota no está cumplido todavía**: pide SQLite cifrado en los dos aparatos y medir el cifrado en el Android de gama baja. Lo que hay es la cola sobre IndexedDB en los dos canales y la implementación SQL probada en Node, sin plugin ni SQLCipher ni clave en Keychain o Keystore.
* **La atomicidad real de IndexedDB y de SQLite ante un corte de energía** no se puede provocar aquí. La prueba simula la interrupción antes o en lugar de la escritura; la garantía final es la del motor.
* **El servidor real.** No se llamó a `ledger.ingerir_evento` ni a la función de borde de la 1.3. El esquema `ledger` no está entre los esquemas expuestos de `supabase/config.toml` [V], y la función de borde que construye otro agente pide `{dispositivo_id, contenido, firma}`; el transporte admite ese cuerpo con `componerCuerpo`, pero la firma llega en el paso 3.
* **`navigator.onLine`** sigue siendo una señal débil; el envío periódico cada quince segundos cubre el caso de un wifi sin salida, pero no se midió en un teléfono.
* La pantalla es de prueba, sin revisión de accesibilidad ni de estilo.

## Riesgo que queda

1. **Medio: borrar los datos de la app o del sitio vacía la cola y la clave a la vez**, y no hay forma de saber qué faltaba por subir. Es el riesgo que ya anotaron el experimento y la nota (sección 11); lo cubren la clave de dispositivo y el kill switch, no esta capa.
2. **Medio: Safari puede borrar IndexedDB de una web sin instalar tras siete días sin uso** [R]. En el contenedor la cola debe pasar a SQLite nativo, que es el siguiente trabajo de este paso.
3. **Medio: `t_mono` y `boot_id` cambian en cada carga de la app**, porque `performance.now()` empieza de cero. La comparación monotónica solo vale dentro de una misma carga; una hora monotónica del sistema exigiría un plugin nativo.
4. **Bajo: la exclusión entre pestañas depende de Web Locks.** Sin él, dos pestañas podrían encolar a la vez y bifurcar la cadena; el servidor guarda ambos y los marca. En el contenedor solo hay una vista web.
5. **Bajo: el bloque de Dexie se emite también en la compilación de la PWA** como archivo aparte que la PWA no carga (unos 6 KB comprimidos). Se resuelve cuando la página del contenedor deje de ramificar por variable de entorno (riesgo 3 del paso 1).
6. **Bajo: crecimiento del almacén.** Los enviados se conservan sin texto cifrado, unos cientos de bytes cada uno; `purgarEnviados` existe pero nadie la llama todavía.

## Para decidir o registrar [propuesta; no se tocó el registro de decisiones]

* Registrar como detalle de D-066 las firmas definitivas de `ProveedorAlmacen`, `ProveedorClave` y `Bloqueo`, que la cola es dueña de la cadena del dispositivo, la tabla de errores pasajeros y definitivos, y que el código del recibo sale del `event_id` con el formato de la maqueta.
* Añadir a `CATALOGO_REUTILIZACION.md` las filas de Dexie 4.4.7 (Apache-2.0, adoptado en la app) y `fake-indexeddb` 6.2.8 (Apache-2.0, solo desarrollo).
* Siguiente trabajo del paso 2: instalar `@capacitor-community/sqlite` tras leer su LICENSE, escribir el adaptador a `ConexionSql`, guardar la frase de SQLCipher en Keychain o Keystore, ejecutar la prueba de contrato dentro de la app y medir en el Android de gama baja. Después, el paso 3 conecta la firma con `componerCuerpo`.
* Anotar en `docs/ESTADO_Y_PENDIENTES.md` este informe y la prueba pendiente del propietario.
