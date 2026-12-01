# Informe de correcciones de seguridad de la subetapa 1.3 y del paso 2 de las apps

1 de diciembre de 2026. Rama `claude/eager-dijkstra-a4k5is`, sin commit ni push. Marcas: [V] comprobado ejecutándolo en este entorno (Linux, Node 22, PostgreSQL 16 con pgTAP, Chrome sin interfaz), [R] fuente secundaria, [NV] sin comprobar. **Ninguna persona técnica ha revisado este trabajo.** Lo hizo un agente a partir de una revisión de seguridad de IA que dejó tres hallazgos altos (A1 a A3), siete medios (M1 a M7) y ocho bajos (B1 a B8). Las decisiones están en D-071 de `docs/REGISTRO_DE_DECISIONES.md`.

## Método

Para cada hallazgo corregido se escribió primero la prueba, se vio fallar contra el código anterior y después se corrigió el código hasta que pasó. Las pruebas de base de datos nuevas se ejecutaron contra la migración sin corregir con una copia de la suite que conservaba las ayudas de dos argumentos y capturaba las excepciones: fallaron 16 aserciones nuevas (las 222, 224, 226, 229 a 233, 235 a 238 y 240 a 243 de aquella ejecución), y las de M1 no llegaban a compilar porque las funciones aún no tenían el argumento del valor aleatorio [V]. Las pruebas de Node nuevas fallaron antes de tocar `src/cola` y `firma.ts`: 6 en `transporte.test.ts` y `piezas.test.ts`, 4 en `cola-eventos.test.ts` y el archivo entero de `firma.test.ts`, que importaba una función que no existía [V]. Para cada regla nueva se añadió además un mutante a `scripts/db_mutantes_1_3.py`.

La migración `supabase/migrations/20261201000100_dispositivos.sql` se corrigió en su sitio y no con una migración nueva, porque no se ha aplicado en ningún proyecto alojado y sus mutantes apuntan a ese archivo.

## Lo corregido

**A1, un evento retenido bloqueaba la cola.** `borde_ingerir` contesta `{"estado":"retenido"}` con HTTP 200 cuando guarda un evento para revisión humana, y el teléfono lo trataba como respuesta desconocida, es decir, como pasajero: lo reintentaba y, como el transporte se detiene en el primer pasajero, no subía nada de lo que venía detrás. Ahora `interpretarRespuesta` reconoce `retenido` y la cola tiene ese estado propio, con su motivo, que no bloquea, no activa la espera exponencial y no se reenvía solo. La razón de no reintentarlo es que el servidor ya lo tiene guardado de forma duradera y contestaría lo mismo, gastando ritmo; el texto cifrado se conserva porque el servidor reconoce el evento por su contenido y, si se descarta, es la única copia que tiene la persona. `reconsultarRetenido` lo devuelve a la cola a petición. En la base, un retenido descartado contesta ahora `rechazado` con motivo `retenido_descartado`, en lugar de `retenido` para siempre. La pantalla muestra el contador «En revisión» y el recibo «Guardado en tu móvil, en revisión en el servidor». Pruebas: pgTAP (retenido pendiente, descartado y admitido), `transporte.test.ts`, dos pruebas de `cola-eventos.test.ts` y dos pasos del extremo a extremo, que hacen pasar la cola real por la lógica de la función de borde y la base real: contador de placa menor, retenido, el siguiente se sube, no hay petición nueva al sincronizar otra vez y, tras la admisión de un administrador, la reconsulta da duplicado [V].

**A2, el exceso de ritmo se daba por rechazado.** El límite de 60 eventos por minuto y dispositivo contestaba `rechazado`, y un teléfono que volvía a tener red con más de 60 eventos acumulados perdía los que pasaban del límite. Ahora `borde_ingerir` devuelve `{"estado":"reintentar","motivo":"ritmo_excedido","espera_s":n}`, la función de borde lo convierte en HTTP 429 con `Retry-After`, el transporte lee la espera y la cola espera al menos eso sin contarlo como rechazo. Además la cola no envía más de 50 eventos nuevos por minuto y esa pausa no es un fallo. El recuento imita al servidor: un duplicado no cuenta y un intento sin respuesta tampoco, porque la primera versión contaba todos los intentos y se pausaba un minuto sin motivo tras unas caídas de red; lo detectaron las pruebas del experimento en Chrome y quedó fijado con una prueba unitaria que falla con el recuento anterior [V]. Pruebas: 150 eventos acumulados suben todos, ninguno rechazado, en al menos tres ventanas y sin que el servidor simulado tenga que frenar; con la pausa propia desactivada, el servidor frena, la cola espera lo que pide y también suben los 150 sin ningún rechazo; pgTAP del estado, el motivo y los segundos; y un paso del extremo a extremo con el 429 real [V].

**A3, los errores definitivos de la base salían como 500.** Un `worker_ref` inexistente o una zona ajena hacían que `ledger.ingerir` lanzara 42501, la función de borde lo convertía en 500 y el teléfono lo reintentaba sin fin. Ahora `borde_ingerir` comprueba antes de tocar la placa que el trabajador existe (`trabajador_desconocido`) y que la zona es del cliente y de la sede del trabajador (`zona_no_valida`), y envuelve la parte que escribe en un bloque que captura 22023 y 42501, deshace lo escrito, registra la alerta `evento_no_admitido` con el código y devuelve `rechazado` con `contenido_no_valido` o `sin_permiso`. La función de borde traduce lo que aún se escape con `respuestaDeErrorBase`: 22023 a 422, 42501 a 403 y el resto a 500 sin detalle. La cola marca los 4xx con motivo como rechazados sin bloquear. Pruebas: pgTAP con trabajador inexistente, zona de otro cliente, zona de otra sede y corrección de un evento inexistente (un 22023 del libro), `firma.test.ts`, `transporte.test.ts` y un paso del extremo a extremo [V].

**M2, retenidos sin tope.** Un dispositivo, por ejemplo uno robado que declara horas anteriores a su revocación, podía llenar `evento_retenido` y la cola de revisión. Ahora hay un tope de 50 retenidos pendientes por dispositivo; por encima, el evento se rechaza con `demasiados_retenidos`, sin retenerlo, sin consumir la lectura de la placa y con la alerta `retenidos_tope_excedido`. Pruebas pgTAP [V].

**M4, placa de otra zona sin `zona_id`.** Exigir la zona en todo evento con placa no es viable, porque el teléfono no sabe de qué placa es el mensaje: el UID va cifrado. Se compara la sede de la placa (la suya o la de su zona) con la del trabajador, con la alerta `placa_de_otra_sede`, y la zona exacta queda en la lectura de placa enlazada al evento. Si el evento declara zona se sigue exigiendo que sea la de la placa. Pruebas pgTAP: la placa de otra sede se rechaza sin consumir la lectura y la misma lectura vale para un trabajador de su sede [V]. Lo que no cubre: una placa de otra zona de la misma sede del trabajador sigue valiendo si el evento no declara zona, lo que se considera correcto porque el trabajador de una sede puede trabajar en cualquiera de sus zonas.

**M5, el mensaje de placa en la cola.** `CLAVES_PERMITIDAS` incluye `sdm`, la cola valida su formato cerrado de 32 y 16 hexadecimales y exige que vaya con `nfc_sdm`, igual que `borde_ingerir`. La prueba del contrato lee ahora la última definición de `ledger.extraer` en todas las migraciones, en orden, y comprueba que es la de la 1.3 [V].

**M1, repetición de /estado y /borrado.** Se guarda cada valor aleatorio en `dispositivos.nonce_usado` durante quince minutos, el triple del margen de cinco que admite el borde, y la repetición se rechaza con `nonce_repetido` y alerta. La tabla lleva `tenant_id`, RLS y una política de solo lectura, sin permiso para la API, y la purga se hace al usarla. `borde_estado` y `borde_confirmar_borrado` reciben el valor como tercer argumento. Al probarlo apareció un fallo que la revisión no citaba: la misma firma servía para consultar el estado y para confirmar el borrado, así que quien grabara una consulta podía confirmar un borrado que no se hizo. Los dos mensajes llevan ahora prefijos distintos. Pruebas: pgTAP, `firma.test.ts` y cuatro pasos del extremo a extremo [V].

## Lo diferido y lo documentado

M3 (la clave de envoltura como parámetro de `set_config` y los registros de Postgres), M6 (el alcance real del cifrado en IndexedDB, que comparte almacén con su clave) y M7 (el administrador con segundo factor recibe las claves de las placas que provisiona) quedan como supuestos y riesgos 9 a 11 en `docs/INFORME_SUBETAPA_1_3.md`, con lo que habría que comprobar o cambiar. **B1 a B8 no se han redactado**: el encargo los nombra sin su texto y el repositorio no contiene la revisión, así que en ese informe figuran como pendientes en lugar de inventarlos.

## Resultados de la verificación

Ejecutados en este orden al terminar, sobre el árbol final [V]:

| Comando | Resultado |
|---|---|
| `npm run lint` | Salida 0, sin avisos |
| `npm run typecheck` | Salida 0 |
| `npm test` | 107 pruebas, 107 pasan, 0 fallan (antes 95; 12 nuevas) |
| `npm run licenses` | 487 paquetes, 6 con excepción escrita; todas permitidas. Sin dependencias nuevas |
| `scripts/db-test.sh` | 756 comprobaciones, todas pasan: 290 de `01_aislamiento`, 18 de `02_catalogo_y_hook`, 197 de `03_libro_inmutable` y 251 de `04_dispositivos` (antes 220). Las 725 anteriores siguen y se suman 31 |
| `scripts/db-test-dispositivos-e2e.sh` | 20 pasos, todos pasan (antes 12; 8 nuevos) |
| `python3 scripts/db_mutantes_1_3.py` | 31 de 31 mutantes detectados (antes 23; 8 nuevos) |

Además, sin que lo pidiera el encargo: `npm run build:app` termina sin errores y las 8 pruebas del experimento `experimentos/sin-red` pasan en Chrome sin interfaz con Playwright, incluidas las dos que cargan la app exportada [V].

Cambios en pruebas existentes, sin quitar ninguna aserción: las ayudas `tests.estado_dev` y `tests.confirmar_borrado` de la suite pgTAP pasan un valor aleatorio nuevo en cada llamada; las comparaciones de contadores de la cola incluyen `retenidos: 0`; dos pruebas de estrés de la cola avanzan el reloj un minuto entre intentos para respetar el límite de 50 por minuto, de modo que lo ejercitan junto con los fallos de red (el ciclo de 200 pasó con las semillas 1, 7, 99, 314, 2718 y la de siempre); y la prueba de `firma.test.ts` de estado y borrado firma el borrado con su propio mensaje.

Dos limitaciones de las pruebas. Primera: el mutante antiguo «contador repetido aceptado» sigue sin hacer fallar una aserción concreta; lo detecta la clave primaria de `lectura_placa`, que aborta la suite, como ya decía el informe de la 1.3. Segunda: la evidencia de «falla antes» de los pasos nuevos del extremo a extremo no se tomó, porque el guion importa piezas que antes no existían; la de esos casos viene de pgTAP y de las pruebas de Node.

## Lo que no se pudo comprobar [NV]

1. **Deno y Supabase alojado.** `supabase/functions/dispositivos/index.ts` sigue sin ejecutarse: no se ha visto el 429 con `Retry-After`, ni que postgres.js entregue el SQLSTATE en `code` como supone `respuestaDeErrorBase`. El extremo a extremo lo imita con psql en modo detallado.
2. **Móviles reales.** La pausa por ritmo, el estado retenido y la pantalla nueva no se han visto en un iPhone ni en un Android.
3. **Registros de Postgres** (M3): el comportamiento descrito es de memoria y no se ha comprobado.
4. **La herramienta de provisión real** (M7) no existe todavía; el supuesto de que no conserva las claves no se puede comprobar.

## Riesgo que queda

1. **Medio.** El recuento propio de la cola no ve los eventos que el servidor procesó sin que llegara la respuesta, así que puede pasar del límite del servidor; entonces el servidor pide esperar y la cola espera, sin perder nada, como prueba el caso sin pausa propia.
2. **Medio.** Un retenido solo se reconsulta a petición. Hasta que haya un aviso del servidor o una pantalla para la persona (1.7), puede quedar «en revisión» en el teléfono aunque un administrador ya lo haya decidido.
3. **Medio.** M3, M6 y M7 siguen abiertos como supuestos, con el detalle en el informe de la 1.3.
4. **Bajo.** El tope de 50 retenidos, el límite propio de 50 por minuto y la retención de quince minutos de los valores aleatorios son fijos y deben pasar a la política versionada de la 1.5.
5. **Bajo.** Cambiar la firma de `borde_estado` y `borde_confirmar_borrado` y el mensaje firmado de estado obliga a que la app use la versión nueva cuando se conecte en el paso 3; ningún teléfono los usa todavía.

## Hallazgos bajos de la revisión (B1 a B8), registrados por el equipo coordinador

Estos ocho hallazgos no se corrigieron en esta pasada y quedan como riesgos asumidos hasta su subetapa. Marca V: leído en el código por el revisor.

* **B1.** El `selector` del código de alta es único globalmente, tiene 1.048.576 valores y no se purga. Las colisiones al emitir crecen con el uso, y un alta sin sesión y sin límite de ritmo en el borde permite probar selectores y gastar sus cinco intentos. El ataque exige del orden de un millón de peticiones por código. Pendiente: límite de ritmo en el borde y purga de códigos caducados.
* **B2.** La provisión permite crear la fila de un UID ajeno que aún no existe, y el UID es único globalmente, de modo que quien lo reserva impide al legítimo provisionarlo, y el error revela que el UID existe en otro cliente. Pendiente: mensaje de error neutro y comprobación de propiedad del UID.
* **B3.** `/estado` y `/borrado` distinguen 403 de 400, lo que sirve de oráculo de existencia de un `dispositivo_id`, aunque el UUID es aleatorio. Pendiente: respuesta única y límite de ritmo en el borde.
* **B4.** `supabase/config.toml` solo expone `public` y `graphql_public`, así que las funciones concedidas a `authenticated` no son alcanzables por PostgREST hasta exponer el esquema o crear envoltorios. Si se expone, RLS protege los `select`. Pendiente: decidir la exposición en la 1.7.
* **B5.** El cliente aún no firma ni usa la función de borde, y el panel de prueba acepta cualquier URL, incluida `http://`. Es solo de prueba con datos ficticios. Pendiente: paso 3 de las apps.
* **B6.** El cliente no interpreta la orden `borrar_datos_app` y la trata como un rechazo, de modo que el kill switch de CLAUDE.md, sección 5, queda pendiente del paso 3 de las apps.
* **B7.** El catálogo de reutilización no tenía filas de Dexie ni de fake-indexeddb. Corregido por el agente de correcciones.
* **B8.** Las excepciones LGPL de `@img/sharp-*` vienen de la 1.0 y son de servidor, y no hay dependencias nuevas AGPL, GPL ni BSL en lo revisado. Las dependencias de Deno (`npm:postgres`, `npm:@supabase/supabase-js`) no pasan por el inventario de licencias. Pendiente: inventariarlas.
