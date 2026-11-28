# Paquete de revisión del libro de eventos inmutable (Kanten Ops, subetapa 1.2)

Fecha de generación: ver el commit que contiene este archivo. Este documento reúne en un solo archivo lo que hace falta para revisar el diseño, sin acceso al repositorio. **Es confidencial.**

## Instrucciones para quien revisa

Eres un revisor técnico de seguridad y de bases de datos. Si eres un modelo de IA, dilo en tu informe: el propietario del proyecto necesita saber que esta revisión no es la de una persona técnica, y la tuya no la sustituye.

**Contexto.** Kanten Ops es un SaaS multi-tenant para operaciones de campo. Esta pieza es el libro de eventos inmutable: una cadena SHA-256 por cliente, calculada siempre en el servidor, en PostgreSQL sobre Supabase, que registra fichajes y otros eventos y no se puede modificar sin que se note. Es lo más caro de rehacer cuando ya hay datos, porque el contrato del evento y la fórmula del hash quedan fijados por los eventos ya escritos. Todo lo probado se hizo con datos inventados sobre una imitación de Supabase, no sobre un proyecto real.

**Tu trabajo.** Intenta romperlo, no confirmarlo. No me digas que está bien salvo que hayas buscado activamente cómo fallaría y puedas decir qué intentaste. Busca en concreto:

1. Fugas entre clientes por las funciones `SECURITY DEFINER` (`ledger.ingerir_evento`, `ledger.leer_eventos`, `ledger.verificar_mi_cadena` y las internas), y escalada de privilegios o ejecución de funciones internas por los roles de la API (`anon`, `authenticated`, `service_role`).
2. Formas de que un usuario autenticado de un cliente escriba un evento con cliente, trabajador, zona, autor, secuencia, hash u hora de recepción que no le corresponden.
3. Ambigüedad en la serialización del hash (colisiones entre campos) o fallos de la fórmula, y todo lo que el hash no cubre y debería cubrir.
4. Condiciones de carrera: duplicados, huecos de secuencia, bloqueos, creación de particiones.
5. Denegación de servicio: contenidos, llamadas repetidas al verificador, rechazos que llenan tablas.
6. Lo que el verificador no detecta de una manipulación hecha con acceso de propietario.
7. Cualquier contradicción entre lo que los documentos prometen y lo que el código hace.

**Límites ya conocidos, que no hace falta reportar.** Un propietario o superusuario de la base puede saltarse disparadores y permisos (se mitiga con cabeceras publicadas fuera de la base). La firma del dispositivo se guarda y entra en el hash, pero no se verifica hasta la subetapa 1.3. La copia externa programada de cabeceras y el sellado RFC 3161 no existen todavía. El procedimiento que borra eventos antiguos al cumplir la retención no está escrito. El entorno de pruebas imita Supabase.

**Si puedes ejecutar código.** Con PostgreSQL 16 y pgTAP, los archivos de este paquete bastan para reproducir los ataques: carga primero `supabase_stub.sql`, luego la migración de la 1.1 y la de la 1.2, y los datos de `nucleo.sql`. Marca como V (reproducido) lo que hayas ejecutado y como NV lo que solo sea razonamiento.

**Qué devolver.** Un documento corto, en español, con exactamente tres listas:

1. **Lo que hay que cambiar antes de construir encima**, con severidad (alta, media, baja), descripción, cómo reproducirlo y corrección propuesta.
2. **Lo que puede esperar al final**, con el motivo.
3. **Lo que leíste sin objeciones**, diciendo qué intentaste para encontrar un fallo.

Al final, una sola línea: si firmarías el diseño del contrato del evento y de la fórmula del hash tal cual, o qué cambiarías antes. Sin adornos.

## Contenido del paquete

1. Guía del programador revisor.
2. Decisión D-030 y el informe de cierre de la subetapa 1.2.
3. Pruebas y datos de prueba de la 1.2.
4. La migración de la 1.2 (el libro).
5. La migración de la 1.1 (núcleo multi-tenant y RLS), de la que depende.
6. El entorno simulado de Supabase y los datos de la prueba de aislamiento.
7. La implementación independiente en Node de la fórmula y los vectores compartidos.


---

## 1. Guía del programador revisor

Archivo: `docs/GUIA_PROGRAMADOR_REVISOR.md`

```markdown
# Guía para el programador revisor: libro de eventos inmutable (subetapa 1.2)

27 de noviembre de 2026. El propietario decidió que el revisor lee el libro antes de que se construya nada encima. Hasta que dé su visto bueno por escrito, la subetapa 1.3 (que usa el libro) no empieza. Lo que ya revisaron fueron tres agentes de IA, y ninguna persona técnica ha leído este código.

## Qué se le pide

Tres cosas, en este orden. Primero, decir si la fórmula del hash y el contrato del evento son los que quiere conservar, porque cambiarlos después exige una versión nueva del algoritmo y los eventos ya escritos no se reescriben. Segundo, intentar romper el aislamiento entre clientes y la inmutabilidad. Tercero, anotar lo que habría que cambiar antes de usar datos reales. Con una hora de lectura atenta de los archivos 1 a 4 suele bastar para opinar sobre el diseño.

## Qué leer, en este orden

1. `supabase/migrations/20261127000100_libro_inmutable.sql`, secciones «Fórmulas» y «Contenido del evento»: `ledger.hash_evento` y `ledger.extraer`. Pregunta clave: ¿el hash cubre todo lo que debe cubrir y nada ambiguo?
2. La misma migración, sección «Ingestión»: `ledger.ingerir` (interna) e `ledger.ingerir_evento` (API). Pregunta clave: ¿puede un usuario de un cliente escribir o leer algo de otro, o decidir su propio número de secuencia, su hora de recepción o su autor?
3. Las últimas líneas de la migración (permisos de ejecución) y el `revoke` previo. Pregunta clave: ¿solo tres funciones son ejecutables por la API?
4. `ledger.verificar_cadena` y los disparadores `solo_insercion_*` y `auditar_core`. Pregunta clave: ¿qué manipulación de un propietario pasaría inadvertida?
5. `docs/INFORME_SUBETAPA_1_2.md`, secciones «Lo que no pude comprobar» y «Riesgo que queda», y D-030 en `docs/REGISTRO_DE_DECISIONES.md`.
6. La base de la 1.1 solo en lo que el libro toca: `app.current_tenant_id()`, `app.current_rol()` y `core.trabajador`.

## Cómo ejecutarlo

Hace falta PostgreSQL 16 con pgTAP y `pg_prove`, y Node 22.

```
scripts/db-test.sh                       # 505 comprobaciones, con un PostgreSQL temporal
scripts/db-test-restauracion.sh          # volcar, restaurar y verificar el libro
scripts/db-bench-ledger.sh 10 8 50000    # concurrencia y tiempo de verificación
node --test "scripts/*.test.mjs"         # vectores y segunda implementación en Node
```

Ninguno toca una base real: todos levantan un PostgreSQL efímero con un entorno simulado de Supabase (`supabase/tests/support/supabase_stub.sql`).

## Dónde atacar

* Un usuario con rol de operario, sin segundo factor, intentando escribir un evento de otro trabajador, otro cliente, otro dispositivo o con una secuencia propia.
* Un contenido que haga que las columnas y el texto guardado digan cosas distintas, o que dos serializaciones den el mismo hash con significado distinto.
* Una función `SECURITY DEFINER` que alcance algo que el llamante no debería. Todas llevan `search_path` vacío, y una prueba lo comprueba.
* La carrera entre dos escrituras del mismo cliente y entre la creación de una partición y una escritura.
* Lo que el verificador no mira. El informe declara que reescribir la cadena entera con hashes coherentes solo lo delata una cabecera guardada fuera de la base.

## Límites ya conocidos, que no hace falta reportar

El propietario o un superusuario de la base puede saltarse disparadores y permisos. La firma del dispositivo no se verifica hasta la 1.3. La copia externa programada de cabeceras y el sellado RFC 3161 no existen todavía. El entorno es una imitación de Supabase. El procedimiento que borra eventos antiguos al cumplir la retención no está escrito.

## Qué devolver

Un archivo en `docs/` con tres listas: lo que debe cambiar antes de construir encima (bloquea la 1.3), lo que puede esperar al final con su motivo, y lo que se leyó sin objeciones. Con eso, el equipo corrige, repite las pruebas y registra la respuesta en el estado del proyecto.

```


---

## 2a. Informe de cierre de la subetapa 1.2

Archivo: `docs/INFORME_SUBETAPA_1_2.md`

```markdown
# Informe de cierre de la subetapa 1.2: libro de eventos inmutable

27 de noviembre de 2026. Marcas: [V] comprobado por Kanten ejecutándolo, [NV] sin comprobar. **Ninguna persona técnica ha revisado este trabajo.** Lo construyó un agente y lo revisaron otros tres agentes de IA (seguridad, comprobación funcional y lógica de negocio), cada uno sin haber visto cómo se escribió. Fuentes del diseño: `docs/PLAN_FASE_1.md` (secciones 4 a 7), el paquete L1 (`03_datos_y_seguridad.md`, `05_plan_pruebas.md`) y las decisiones D-022 y D-030.

## Qué se construyó

Una migración (`supabase/migrations/20261127000100_libro_inmutable.sql`) con el esquema `ledger`: el libro de eventos particionado por mes, una cadena SHA-256 por cliente que calcula siempre el servidor, la cadena de cada dispositivo, lotes con árbol de Merkle, cabeceras publicadas fuera del libro, puntos de control para la retención, un registro inmutable de las acciones de administración y un verificador que recalcula todo desde cero. Por la API solo hay tres funciones: registrar un evento, leer eventos y verificar la cadena propia. Una implementación independiente en Node (`scripts/ledger-ref.mjs`) contrasta la fórmula del hash y el árbol con vectores compartidos. Las decisiones están en D-030.

## Qué garantiza [V]

Sobre un PostgreSQL 16 con un entorno simulado de Supabase, 505 comprobaciones pasan (308 de la 1.1 y 197 nuevas), más cuatro pruebas de las propias reglas en Node y dos scripts de integración.

* **Cero modificaciones aceptadas (L1-S-19, S-20).** Ningún rol de la API, ni el de servicio, ni los cinco de la aplicación, actualiza, borra, vacía o inserta en las tablas del libro. El propietario tampoco: lo impide un disparador en cada tabla y en cada partición, también al vaciar una partición directamente. Vaciar `lote` lo impide además la clave foránea de `sello`.
* **Una alteración hecha como propietario se detecta (L1-S-21).** Cambiar un evento, cambiar un evento y recalcular su hash, borrar uno intermedio, cambiar una columna sin tocar el contenido, cambiar la firma o su marca de verificación, alterar la raíz de un lote o corromper el contenido se detectan, y el verificador informa del primer evento afectado sin fallar. Reescribir la cola entera con hashes coherentes pasa la verificación interna, y solo lo delata una cabecera guardada fuera de la base. Truncar la cola se detecta con esa misma cabecera.
* **Restauración (L1-S-22).** `scripts/db-test-restauracion.sh` vuelca el libro, lo restaura en otra base y comprueba que la cadena verifica y que la cabeza coincide con la del origen. Con un evento menos, el verificador dice «esperaba el 50 y encontró el 51».
* **Duplicados cero (L1-O-04).** El mismo evento enviado dos veces, también reserializado con otro orden de claves, devuelve «duplicado» sin escribir. Con otro contenido se rechaza y se registra con su autor, con un tope de cien filas por hora y autor. Dos eventos en la misma posición de la cadena de un dispositivo se guardan los dos, marcados como bifurcados (ver la revisión externa). La base impide dos eventos con el mismo número de secuencia en un cliente.
* **Aislamiento entre clientes.** El cliente sale del claim firmado. Un trabajador o una zona de otro cliente, o de otra sede, se rechazan. Un identificador de cliente escrito dentro del contenido se rechaza como clave no permitida. Cada cliente tiene su secuencia y su génesis. Un operario solo escribe y lee lo propio, un supervisor solo lo de sus sedes, y el superadministrador no lee ni escribe eventos. Verificar la cadena exige ser administrador con segundo factor.
* **Contrato del evento cerrado (D-022).** Método de captura y nivel de garantía obligatorios, con nombres `declared_*` porque los declara el cliente y el servidor no puede comprobarlos, origen tipado entre aparato, servidor y tercero con campos de aparato solo para el primero, lista cerrada de claves, identificadores en minúsculas, claves repetidas rechazadas, sin texto libre y con la hora declarada acotada entre 2020 y 2099.
* **Llegada sin orden.** Cinco dispositivos con 145 eventos entregados en orden aleatorio dan una secuencia sin huecos y una cadena que verifica, y el único hueco real se señala sin falsas alertas.
* **Retención.** Con un punto de control, los eventos antiguos de un cliente se pueden retirar y el resto sigue verificando. Sin punto de control, el verificador lo señala. Tras retirarlo todo, la secuencia continúa desde el punto de control.
* **Concurrencia (L1-R-05).** Ocho clientes sobre un mismo cliente producen 8.009 eventos en 10 s (unos 800 por segundo), sin huecos ni repetidos y con el verificador conforme. Repartidos en ocho clientes, unos 4.100 por segundo. Este número es de esta máquina y sirve para comparar, no para dimensionar Supabase.
* **Verificación (L1-R-09).** 55.478 eventos se verifican en 9,5 s, unos 170 microsegundos por evento, de modo que un millón de eventos rondaría los tres minutos [NV, extrapolado].
* **Las pruebas detectan fallos.** Diez mutaciones deliberadas de la migración final (fórmula del hash sin la secuencia o sin la firma, claves abiertas, sin control de bifurcación, sin tope de rechazos, baja sin marcar, corrección de otro trabajador, verificador sin comprobar la raíz de los lotes, sin punto de control y cabeceras externas sin validar) rompen alguna prueba, y otras cuatro sobre la versión anterior (disparador que no rechaza, función interna expuesta, sin comprobar el trabajador y fórmula del hash) también. Las de la raíz de los lotes y las de cabeceras externas sobrevivieron a la primera tanda y obligaron a añadir pruebas. Fijar la fórmula del hash lo detectan solo los vectores de Node, porque el verificador usa la misma función, y por eso existe la segunda implementación.

## Revisión independiente

Los tres revisores aportaron más de treinta puntos entre hallazgos, huecos y decisiones sin registrar. La revisión de seguridad no halló ningún fallo de gravedad alta y reprodujo seis de gravedad media. Se corrigieron, cada uno con su prueba: los rechazos sin ritmo ni autor, el tamaño de firma y algoritmo sin límite, el verificador sin instantánea consistente (daba falsas discrepancias con carga), los trabajadores de baja o caducados (ahora se aceptan marcados, para no perder evidencia), el supervisor con trabajadores sin sede, la lectura que ocultaba eventos de un trabajador borrado, la auditoría que solo cubría dos tablas, las cabeceras externas mal formadas que contaban como verificadas, las columnas fuera del hash, la unicidad de la secuencia, la carrera al crear una partición, las claves repetidas en el JSON, el contenido corrupto que hacía fallar al verificador, el actor nulo confundido con el identificador nulo, las zonas de otra sede, y el bloqueo asesor que un usuario podía derivar. De la revisión de lógica de negocio se aplicaron el método y el nivel de garantía obligatorios, el origen tipado, la lista cerrada de claves, el autor y la firma dentro del hash, el punto de control de retención y la corrección solo del mismo trabajador. De la comprobación funcional, los falsos rechazos por mayúsculas o reserialización, y los mutantes que sobrevivían. Una prueba destapó además un error propio: una expresión regular con 512 repeticiones, que PostgreSQL no admite (el límite es 255).

## Revisión externa independiente

Después de este informe, un agente de IA con contexto limpio y sin intervención de ninguna persona técnica leyó el paquete completo (`docs/PAQUETE_REVISION_LIBRO.md`), reprodujo ataques y concluyó que firmaría la fórmula del hash pero **no todavía el contrato del evento**. Se corrigieron sus cinco hallazgos principales (D-033): la bifurcación ya no descarta evidencia, el punto de control de retención exige una cabecera publicada, los campos declarados por el cliente se nombran como tales, la auditoría usa una lista blanca de columnas, y escribir o leer exige que el rol siga vigente. También se impidió modificar el seudónimo y el cliente de un trabajador. Cada corrección tiene su prueba y su mutante, y la suite pasó de 467 a 482 comprobaciones.

Una segunda lectura de IA, limitada a esos cambios, no halló regresiones y señaló cinco puntos (D-035). Se corrigieron cuatro: el falso enlace roto tras una bifurcación, la cuenta del trabajador ausente de la auditoría (ahora como huella), el respaldo del punto de control cuando se retira todo el libro, y la cabecera de la base registrada después del punto de control que contaba como respaldo. La suite pasó a 489 comprobaciones y los cuatro arreglos tienen mutante. El quinto punto, que un dispositivo sin autenticar puede manipular el estado de su propia cadena, **no se puede cerrar hasta la 1.3**, que verifica la firma. Siguen sin resolver, por pertenecer a la 1.3 y la 1.5, el rechazo sin rastro de eventos de un rol dado de baja, la falta de tope a la bifurcación, el límite de 200 alertas sin orden y la auditoría ante un cambio de cliente. Lo que dejó para el final está en D-033. **Esa lectura corrigió el diseño, pero sigue siendo de una IA, y no sustituye la de una persona técnica**, que el plan exige antes de datos reales.

Una tercera revisión de IA, con el modelo de mayor capacidad y ataques ejecutados (informe en `docs/REVISION_IA_3_LIBRO.md`), no halló ambigüedad en la fórmula del hash (18.000 casos contrastados con Node, 0 discrepancias) ni cruces entre clientes por la API, y señaló cinco puntos que se corrigieron con prueba y mutante (D-036): la sustitución completa del libro con un punto de control inventado, la suplantación de tipos por el esquema temporal, los permisos por defecto que no se retiraban, el reintento tras un cambio de estado y la cuenta del usuario en claro dentro del libro y la auditoría, que pasa a ser un seudónimo con clave destruible. Siguen sin resolver, por pertenecer a la 1.3, la 1.5 y la 1.8, diez puntos menores recogidos en ese informe.

## Lo que no pude comprobar [NV]

1. **Supabase real.** El entorno es una imitación. Queda sin comprobar el comportamiento de PostgREST, los privilegios por defecto del proyecto, el `statement_timeout` de los roles de la API y el uso de `pg_dump` y `pg_restore` gestionados. La restauración se ensayó con `--disable-triggers`, y es un paso que el procedimiento real debe repetir.
2. **Firma del dispositivo.** Se guarda, entra en el hash y su marca de verificación vale siempre falso hasta la 1.3. Hoy un usuario autenticado de un cliente puede declarar un dispositivo y una calidad de hora que nadie ha comprobado. El campo `registrado_por` deja constancia de quién lo escribió.
3. **Reloj.** La hora declarada por el dispositivo es de confianza baja. La de recepción la fija el servidor, y cruzar un cambio de mes con el reloj real no se pudo forzar.
4. **Volumen y varios nodos.** Nada por encima de 56.000 eventos en un cliente ni con réplicas.
5. **Sellado RFC 3161.** No existe cliente. La tabla `sello` está lista y un lote sin sello no bloquea el fichaje, pero el reintento y la caída de la autoridad (L1-S-36) no se pueden probar sin la 1.2b y su aprobación.

## Riesgo que queda

1. **Alto, conocido.** Frente a quien tenga acceso de propietario, la defensa son las cabeceras publicadas fuera de la base. Hoy no existe ningún trabajo programado que publique cabeceras ni selle lotes, de modo que reescribir la cadena entera pasa inadvertido hasta que exista esa copia externa (1.8). La puerta se cumple en el entorno de pruebas pasando la cabecera a mano.
2. **Medio.** Sin límite de ritmo por dispositivo (L1-S-32), solo por autor y por hora en los rechazos. Se resuelve con la identidad de dispositivo de la 1.3.
3. **Medio.** `verificar_mi_cadena` es un cálculo caro. Se reutiliza el resultado de la última hora, pero con cientos de miles de eventos puede chocar con el límite de tiempo de la API. La verificación periódica por un trabajo programado, y en su caso incremental, es de la 1.8.
4. **Medio.** El contrato es cerrado pero un código de método o un identificador sin espacios (`JuanPerez`) cabe en el alfabeto permitido. Reduce mucho la probabilidad de que un dato personal entre en un libro que no se puede borrar, sin eliminarla del todo.
5. **Medio, jurídico.** La retención de cuatro años y el borrado de datos personales por destrucción de clave tienen un diseño (punto de control y seudónimo), pero no un procedimiento de retirada ni un dictamen. El procedimiento privilegiado es de la 1.8 y el dictamen de las consultas a abogados (D-019).
6. **Bajo.** Hay tablas previstas por el plan que no existen todavía: `contador_visto` y `ancla_tiempo` llegan con la 1.3 y `aceptacion_texto` con la 1.5. El `lote_sellado` del plan se llama `lote`.
7. **Bajo.** Un superadministrador de plataforma no tiene cadena de auditoría propia (sus acciones no pertenecen a ningún cliente). Queda como hueco declarado.

## Puntos críticos para el programador revisor

Léanse primero, en este orden: `ledger.hash_evento` y `ledger.extraer` (la fórmula y el contrato), `ledger.ingerir` y `ledger.ingerir_evento` (el control de cliente, de rol y de idempotencia), las tres concesiones de ejecución del final de la migración y el `revoke` previo, `ledger.verificar_cadena`, y los disparadores `solo_insercion_*` y `auditar_core`. El libro es lo que más cuesta rehacer una vez haya datos, y el contrato del evento no se puede cambiar sin una versión nueva de la fórmula.

## Siguiente paso

Subetapa 1.3, dispositivos, verificador y provisión, que añade la identidad del dispositivo, la verificación de su firma y los contadores de placa. En paralelo puede abrirse la 1.4, el experimento sin red. Antes de usar datos reales hace falta probar las migraciones contra un proyecto de Supabase real.

```


---

## 2b. Decisiones D-030 y D-033

**D-030. Decisiones técnicas de la subetapa 1.2, libro de eventos inmutable** (27-11-2026) [R]. Las toma el equipo de construcción bajo D-019 y las contrastan tres revisores independientes (seguridad, comprobación funcional y lógica de negocio), todos agentes de IA y sin intervención de una persona técnica. Primero, el hash del tenant se calcula en el servidor con una sola fórmula (`ledger.hash_evento`, algoritmo `sha256-v1`) sobre el texto exacto recibido, con campos de ancho fijo o longitud explícita, génesis distinta por tenant y la hora de recepción en microsegundos dentro del hash, de modo que una segunda implementación en Node la contrasta con vectores compartidos y no hay que normalizar JSON. Segundo, entran también en el hash el autor del registro, el estado del trabajador al llegar, el estado de la cadena de dispositivo y la firma con su algoritmo y su marca de verificación, porque una columna que el hash no cubre se puede alterar sin que se note. Tercero, el contrato del evento es cerrado: lista de claves fija, método de captura y nivel de garantía obligatorios (D-022), origen tipado entre aparato, servidor y tercero con campos de aparato solo para el primero, identificadores en minúsculas, claves repetidas rechazadas y ningún texto libre, porque lo que entra en el libro no se puede borrar. La posición viaja como compromiso y los datos personales viven en `trabajador_pii`. Cuarto, el orden de la cadena del tenant es el de recepción, con secuencia sin huecos, y la cadena de cada dispositivo se marca al llegar y se recalcula en el verificador, lo que cierra la decisión abierta de CLAUDE.md sobre eventos creados sin red en varios dispositivos. Quinto, la unicidad vive en `ledger.evento_clave` porque la clave primaria de una tabla particionada debe incluir la columna de partición. Sexto, la escritura de cada cadena se serializa con un bloqueo de fila sobre el tenant que ningún rol de la API puede alcanzar, en lugar de un bloqueo asesor derivable por un usuario. Séptimo, solo tres funciones son ejecutables por la API y los eventos de servidor o de terceros entran por funciones internas. Octavo, un trabajador de baja o con pase caducado no pierde su evidencia: el evento se acepta y queda marcado, y las reglas de jornada de la 1.5 deciden qué hacer con él. Noveno, la retención de cuatro años se hace por tenant con un punto de control verificable y no soltando particiones mensuales compartidas entre clientes. El procedimiento privilegiado que archiva y borra eventos queda para la 1.8. Décimo, los rechazos (evento repetido con otro contenido y bifurcación del dispositivo) no lanzan excepción, se registran con su autor y con un tope de cien por hora y autor, y la verificación del administrador reutiliza el resultado de la última hora. Undécimo, la capa del motor inmutable queda en un esquema propio, `ledger`, y Core solo lo llama por funciones, lo que cierra esa decisión abierta de CLAUDE.md. Lo que no cubre y queda declarado en `docs/INFORME_SUBETAPA_1_2.md`: la verificación de la firma del dispositivo (1.3), el límite de ritmo por dispositivo, la copia externa programada de cabeceras (1.8), el sellado RFC 3161 (1.2b, necesita aprobación 7) y el procedimiento de retirada de eventos. Fuente: `supabase/migrations/20261127000100_libro_inmutable.sql` y `supabase/tests/database/03_libro_inmutable.test.sql`.

**D-033. Cambios del libro tras la revisión externa independiente** (28-11-2026) [R]. Un agente de IA con contexto limpio leyó el paquete de revisión completo, reprodujo ataques en un PostgreSQL temporal y concluyó que firmaría la fórmula del hash pero no el contrato del evento hasta resolver tres puntos. Se resolvieron esos tres y otros dos, todos antes de que exista ningún dato, porque cambian el esquema o la semántica y no se pueden rehacer después. Primero, un evento cuya posición en la cadena del dispositivo ya está ocupada **no se descarta**: se guarda marcado como bifurcado, junto al otro, porque un dispositivo no verificado podía ocupar la posición de otro y borrar así evidencia legítima. La decisión sobre cuál vale la toma la verificación de firma de la subetapa 1.3. Segundo, un punto de control de retención solo verifica si lo respalda una cabecera publicada antes, y el verificador informa de si el respaldo es el aportado desde fuera (fuerte) o solo el de la propia base (débil), porque retirar el principio de la cadena con un punto de control propio era indistinguible de borrar ese principio. Tercero, todo lo que declara el cliente y el servidor no puede comprobar (método, nivel de garantía, atestación y calidad de la hora) pasa a llamarse `declared_*` en el contrato y `*_declarado` en las columnas, y el nivel real se calculará en tablas aparte por el servidor, de modo que el nombre del campo no afirma lo que no se ha verificado. Cuarto, la auditoría de administración guarda solo las columnas que cada disparador declara y no la fila entera, y deja fuera el seudónimo y la cuenta de un trabajador, porque una columna nueva con datos personales entraba sola en una tabla que no se puede borrar y esas dos juntas enlazaban para siempre persona y seudónimo. Quinto, escribir y leer en el libro exige que el rol del claim siga vigente en `core.rol_usuario`, y las sedes del supervisor salen de esa tabla, porque un claim dura lo que el token aunque se haya retirado el rol. Además, `worker_ref` y `tenant_id` de un trabajador no se pueden modificar. Quedan para el final, con su motivo en el informe: la creación de particiones con un bloqueo fuerte (la resuelve un trabajo programado en la 1.8), los números con exponente, el falso positivo del verificador cuando todo está retirado, la llamada programada de `verificar_auditoria`, `boot_id` y `t_mono` obligatorios para una PWA pura (se decide con la 1.4), la sal de `pos_commit` y la exposición del esquema por la API. Fuente: `supabase/migrations/20261127000100_libro_inmutable.sql` y su archivo de pruebas.


---

## 3a. Pruebas pgTAP de la 1.2

Archivo: `supabase/tests/database/03_libro_inmutable.test.sql`

```sql
-- Subetapa 1.2: libro inmutable. Cubre L1-S-19 a S-22, L1-S-36 (parcial), L1-O-04 y el aislamiento
-- entre clientes del esquema ledger. Todo con datos sintéticos y dentro de una transacción.
begin;
select no_plan();
\ir fixtures/nucleo.sql
\ir fixtures/vectores_ledger.sql

-- Ayudas -----------------------------------------------------------------------------------
create table tests.w as
  select 'a1'::text as n, worker_ref, tenant_id from core.trabajador where id = tests.id('tr-a1')
  union all select 'a2', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-a2')
  union all select 'a3', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-a3')
  union all select 'b1', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-b1');
grant select on tests.w to authenticated;

-- Contenido del evento n de un dispositivo, encadenado con los anteriores del mismo dispositivo.
create function tests.contenido(p_dev uuid, p_n int, p_worker text, p_extra jsonb default '{}')
returns text language plpgsql stable as $$
declare
  v_prev text := repeat('0', 64);
  v_c text;
  i int;
begin
  for i in 1 .. p_n loop
    v_c := (jsonb_build_object(
      'event_id', md5('ev:' || p_dev || ':' || i)::uuid, 'origen', 'aparato', 'device_id', p_dev, 'device_seq', i,
      'device_prev_hash', v_prev, 'worker_ref', (select worker_ref from tests.w where n = p_worker),
      'event_type', 'entrada', 'schema_version', 1,
      't_wall', '2026-11-27T08:00:00+01:00', 't_mono', i * 1000,
      'boot_id', md5('boot')::uuid, 'declared_time_quality', 'anclada', 'declared_metodo', 'nfc_sdm', 'declared_g_level', 3) || case when i = p_n then p_extra else '{}' end)::text;
    if i < p_n then v_prev := encode(sha256(convert_to(v_c, 'UTF8')), 'hex'); end if;
  end loop;
  return v_c;
end $$;
grant execute on function tests.contenido(uuid, int, text, jsonb) to authenticated;

-- Contenido con el evento anterior ya corrompido a mano (enlace roto), para una cadena rota.
create function tests.ing(p_c text) returns jsonb language sql as $$ select ledger.ingerir_evento(p_c) $$;
grant execute on function tests.ing(text) to authenticated;

-- Intenta una sentencia con un rol y devuelve el SQLSTATE o 'ok'.
create function tests.intentar(p_rol text, p_sql text) returns text language plpgsql as $$
declare v_r text;
begin
  if p_rol in ('operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin') then
    perform tests.actuar(p_rol, 'a');
  else
    reset role;
    execute 'set local role ' || quote_ident(p_rol);
  end if;
  begin
    execute p_sql;
    v_r := 'ok';
  exception when others then
    v_r := sqlstate;
  end;
  reset role;
  return v_r;
end $$;

create function tests.intentar_sql(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;

-- Evento de servidor, sin aparato.
create function tests.contenido_servidor(p_n int, p_worker text, p_extra jsonb default '{}')
returns text language sql stable as $$
  select (jsonb_build_object('event_id', md5('srv:' || p_n)::uuid, 'origen', 'servidor',
    'worker_ref', (select worker_ref from tests.w where n = p_worker), 'event_type', 'correccion',
    'schema_version', 1, 't_wall', '2026-11-27T09:00:00Z', 'declared_time_quality', 'anclada',
    'declared_metodo', 'servidor', 'declared_g_level', 0) || p_extra)::text $$;

-- 1. Catálogo -------------------------------------------------------------------------------
select is(
  (select coalesce(string_agg(c.relname, ', '), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'ledger' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  '', 'toda tabla de ledger, particiones incluidas, tiene RLS activada');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid
            join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'ledger'),
  0::bigint, 'ledger no tiene políticas: ningún rol de la API llega a sus tablas');
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
          unnest(array['anon', 'authenticated', 'service_role']) r,
          unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p
    where n.nspname = 'ledger' and c.relkind in ('r', 'p') and has_table_privilege(r, c.oid, p)),
  0::bigint, 'ningún rol de la API tiene permisos sobre las tablas de ledger');
select is(
  (select string_agg(p.proname, ', ' order by p.proname)
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and has_function_privilege('authenticated', p.oid, 'execute')
      and p.proname in ('ingerir_evento', 'leer_eventos', 'verificar_mi_cadena')),
  'ingerir_evento, leer_eventos, verificar_mi_cadena', 'la API ejecuta las tres funciones previstas');
select is(
  (select coalesce(string_agg(p.proname, ', '), '')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and has_function_privilege('authenticated', p.oid, 'execute')
      and p.proname not in ('ingerir_evento', 'leer_eventos', 'verificar_mi_cadena')
      and p.prokind = 'f' and (p.prosecdef or p.proname in ('ingerir', 'sellar_lote', 'verificar_cadena'))),
  '', 'las funciones internas del libro no son ejecutables por la API');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and has_function_privilege('anon', p.oid, 'execute') and p.prosecdef),
  0::bigint, 'anon no ejecuta ninguna función SECURITY DEFINER de ledger');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and has_function_privilege('service_role', p.oid, 'execute')),
  0::bigint, 'service_role tampoco ejecuta ninguna función de ledger');
select is(
  (select coalesce(string_agg(p.proname, ', '), '')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')),
  '', 'toda función SECURITY DEFINER de ledger fija su search_path');
select is(
  (select coalesce(string_agg(p.proname, ', '), '')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and p.prosrc ilike '%auth.jwt%'),
  '', 'ninguna función de ledger lee el JWT directamente');
select is(
  (select coalesce(string_agg(c.relname, ', '), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'ledger' and c.relkind in ('r', 'p')
      and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  '', 'toda tabla de ledger lleva tenant_id');
select cmp_ok((select count(*) from pg_inherits i join pg_class c on c.oid = i.inhparent
                where c.relname = 'evento' and c.relnamespace = 'ledger'::regnamespace), '>=', 37::bigint,
  'ledger.evento está particionada por mes con al menos 37 particiones');
select is(
  (select count(*) from pg_inherits i join pg_class c on c.oid = i.inhrelid
    where i.inhparent = 'ledger.evento'::regclass
      and not exists (select 1 from pg_trigger t where t.tgrelid = c.oid and t.tgname = 'solo_insercion_vaciado')),
  0::bigint, 'cada partición rechaza TRUNCATE por disparador propio');
select is(ledger.asegurar_particion('2031-05-15T00:00:00Z'), 'evento_203105', 'la partición que falta se crea');
select is(ledger.asegurar_particion('2031-05-20T00:00:00Z'), 'evento_203105', 'y repetir la llamada no falla');
select is((select count(*) from pg_trigger t where t.tgrelid = 'ledger.evento_203105'::regclass
            and t.tgname in ('solo_insercion_vaciado', 'solo_insercion_fila')), 2::bigint,
  'la partición nueva también queda protegida');

-- 2. Vectores compartidos con la implementación de referencia en Node --------------------------
select is(encode(ledger.genesis((select tenant from vec_base)), 'hex'), (select genesis from vec_base),
  'la génesis coincide con el vector de Node');
select is(
  (select count(*) from vec_evento v, vec_base b
    where encode(ledger.hash_evento(b.tenant, v.seq, decode(v.prev, 'hex'), v.recibido, v.actor, v.trab, v.cad,
                                    v.firma, v.firma_alg, v.verif, v.contenido), 'hex') <> v.hash),
  0::bigint, 'el hash del evento coincide con los vectores de Node (autor, firma, estados, tildes y microsegundos)');
select is((select count(*) from vec_evento v where encode(ledger.hash_dispositivo(v.contenido), 'hex') <> v.hash_dispositivo),
  0::bigint, 'el hash de dispositivo coincide con los vectores de Node');
select is(
  (select count(*) from vec_merkle m
    where encode(ledger.raiz_merkle(array(select sha256(convert_to('hoja-' || i, 'UTF8')) from generate_series(0, m.n - 1) i order by i)), 'hex') <> m.raiz),
  0::bigint, 'las raíces de Merkle de 1 a 9 hojas coinciden con los vectores de Node');

-- 3. Ingestión por la API --------------------------------------------------------------------
select tests.actuar('operario', 'a');
select is((tests.ing(tests.contenido(tests.id('d1'), 1, 'a1'))) ->> 'seq', '1', 'primer evento: secuencia 1');
select is((tests.ing(tests.contenido(tests.id('d1'), 2, 'a1'))) ->> 'estado', 'creado', 'segundo evento creado');
select is((tests.ing(tests.contenido(tests.id('d1'), 3, 'a1'))) ->> 'cadena_dispositivo', 'continua', 'cadena de dispositivo continua');
select is((tests.ing(tests.contenido(tests.id('d1'), 2, 'a1'))) ->> 'estado', 'duplicado', 'L1-O-04: el mismo evento enviado dos veces devuelve duplicado');
select is((tests.ing(tests.contenido(tests.id('d1'), 2, 'a1'))) ->> 'seq', '2', 'y con la misma secuencia');
select is((tests.ing(tests.contenido(tests.id('d1'), 2, 'a1', '{"declared_g_level":4}'))) ->> 'motivo', 'evento_repetido_distinto',
  'mismo event_id con otro contenido se rechaza');
select is(
  (tests.ing(jsonb_set(tests.contenido(tests.id('d1'), 2, 'a1')::jsonb, '{event_id}', to_jsonb(md5('otro')::uuid::text))::text)) ->> 'cadena_dispositivo',
  'bifurcada', 'otro evento en una posición ya ocupada del dispositivo se guarda marcado como bifurcado, sin descartar ninguno');
reset role;
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a')), 4::bigint, 'el libro tiene cuatro eventos: los tres del dispositivo y el bifurcado');
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a') and device_id = tests.id('d1') and device_seq = 2), 2::bigint, 'los dos eventos que ocupan la misma posición del dispositivo se conservan');
select is((select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
            where a ->> 'device_id' = tests.id('d1')::text and a ->> 'tipo' = 'bifurcacion'), 1::bigint, 'el verificador informa de la bifurcación');
select is((select estado_cadena_dispositivo from ledger.evento where tenant_id = tests.id('tenant-a') and device_id = tests.id('d1') and device_seq = 2 order by seq limit 1),
          'continua', 'y el primero que llegó conserva su estado');
select is((select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-a') and tipo in
           ('evento_repetido_distinto', 'bifurcacion_cadena_dispositivo')), 2::bigint, 'el repetido con otro contenido y la bifurcación quedan en el registro de seguridad');
select is((select prev_hash from ledger.evento where tenant_id = tests.id('tenant-a') and seq = 2),
          (select hash from ledger.evento where tenant_id = tests.id('tenant-a') and seq = 1), 'el evento 2 enlaza con el hash del 1');
select is((select prev_hash from ledger.evento where tenant_id = tests.id('tenant-a') and seq = 1),
          ledger.genesis(tests.id('tenant-a')), 'el evento 1 enlaza con la génesis del tenant');
select is((select (ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok'), 'true', 'el verificador acepta la cadena');

-- Validaciones: se rechazan sin intentar corregir.
select tests.actuar('operario', 'a');
select throws_ok($$select tests.ing('no es json')$$, '22023', null, 'contenido que no es JSON');
select throws_ok($$select tests.ing('[1,2]')$$, '22023', null, 'contenido que no es un objeto');
select throws_ok(format($$select tests.ing(%L)$$, (tests.contenido(tests.id('d9'), 1, 'a1')::jsonb - 'boot_id')::text), '22023', null, 'falta un campo obligatorio');
select throws_ok(format($$select tests.ing(%L)$$, jsonb_set(tests.contenido(tests.id('d9'), 1, 'a1')::jsonb, '{device_seq}', '1.5')::text), '22023', null, 'device_seq decimal');
select throws_ok(format($$select tests.ing(%L)$$, jsonb_set(tests.contenido(tests.id('d9'), 1, 'a1')::jsonb, '{t_wall}', '"2026-11-27T08:00:00"')::text), '22023', null, 't_wall sin zona horaria');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'a1', jsonb_build_object('anchor_proof', repeat('x', 9000)))), '22023', null, 'contenido de más de 8192 bytes');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'b1')), '42501', null, 'trabajador de otro cliente');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'a1', jsonb_build_object('zona_id', tests.id('zona-b1')))), '42501', null, 'zona de otro cliente');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'a1', jsonb_build_object('corrige_event_id', md5('nadie')::uuid))), '22023', null, 'corrección de un evento que no existe');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'a3')), '42501', null, 'un operario no registra eventos de otro trabajador');
select lives_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'a1', jsonb_build_object('zona_id', tests.id('zona-a1')))), 'zona propia aceptada');
select lives_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 2, 'a1', jsonb_build_object('corrige_event_id', md5('ev:' || tests.id('d9') || ':1')::uuid))), 'corrección de un evento propio aceptada');
-- Un tenant_id forjado dentro del contenido no tiene efecto: manda el claim.
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 3, 'a1', jsonb_build_object('tenant_id', tests.id('tenant-b')))), '22023', null, 'un tenant_id dentro del contenido no es una clave permitida');
reset role;
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-b')), 0::bigint, 'nada cayó en la cadena del otro cliente');

select tests.actuar('supervisor', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d8'), 1, 'a2')), '42501', null, 'el supervisor no registra fuera de sus sedes');
select lives_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d8'), 1, 'a3')), 'el supervisor registra dentro de sus sedes');
select tests.actuar('dispatcher', 'a');
select lives_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d7'), 1, 'a2')), 'el dispatcher registra en todo su cliente');

select tests.sin_sesion();
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d6'), 1, 'a1')), '42501', null, 'sin claim no se registra nada');
select tests.actuar('operario', 'a', 'aal2', 1000);
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d6'), 1, 'a1')), '42501', null, 'con claim caducado no se registra nada');
select tests.actuar('superadmin', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d6'), 1, 'a1')), '42501', null, 'el superadministrador no escribe en el libro de un cliente');
reset role;

-- 4. Cadena de dispositivo con llegada desordenada ---------------------------------------------
select tests.actuar('dispatcher', 'a');
select is((tests.ing(tests.contenido(tests.id('d2'), 2, 'a1'))) ->> 'cadena_dispositivo', 'predecesor_ausente', 'evento 2 antes que el 1: se marca');
select is((tests.ing(tests.contenido(tests.id('d2'), 1, 'a1'))) ->> 'cadena_dispositivo', 'continua', 'el 1 llega después y encaja con el sucesor');
select is((tests.ing(tests.contenido(tests.id('d2'), 3, 'a1'))) ->> 'cadena_dispositivo', 'continua', 'el 3 encaja');
select is((tests.ing(tests.contenido(tests.id('d3'), 1, 'a1'))) ->> 'cadena_dispositivo', 'continua', 'dispositivo 3, evento 1');
select is((tests.ing(tests.contenido(tests.id('d3'), 3, 'a1'))) ->> 'cadena_dispositivo', 'predecesor_ausente', 'dispositivo 3, evento 3 sin el 2');
-- Enlace roto: el evento 2 declara un hash anterior que no es el del evento 1.
select is((tests.ing(jsonb_set(tests.contenido(tests.id('d4'), 2, 'a1')::jsonb, '{device_prev_hash}', to_jsonb(repeat('a', 64)))::text)) ->> 'cadena_dispositivo', 'predecesor_ausente', 'enlace roto sin predecesor se marca como ausente');
select tests.ing(tests.contenido(tests.id('d4'), 1, 'a1'));
reset role;
select is((select estado_cadena_dispositivo from ledger.evento where tenant_id = tests.id('tenant-a') and device_id = tests.id('d4') and device_seq = 2),
          'predecesor_ausente', 'el estado de ingestión no se reescribe: queda el que había al llegar');
select is(
  (select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
    where a ->> 'device_id' = tests.id('d4')::text and a ->> 'tipo' = 'enlace_roto'),
  1::bigint, 'el verificador detecta el enlace roto con los datos completos');
select is(
  (select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
    where a ->> 'device_id' = tests.id('d3')::text and a ->> 'tipo' = 'hueco'),
  1::bigint, 'el verificador señala el hueco del dispositivo 3');
select is(
  (select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
    where a ->> 'device_id' = tests.id('d2')::text),
  0::bigint, 'el dispositivo con llegada desordenada pero completa no genera alertas');

-- 5. Solo inserción (L1-S-19 y S-20) ----------------------------------------------------------
select is(
  (select count(*) from unnest(array['evento', 'evento_clave', 'lote', 'sello', 'cabecera_externa', 'auditoria_admin']) t,
          unnest(array['anon', 'authenticated', 'service_role', 'operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin']) r,
          unnest(array['update ledger.%I set tenant_id = tenant_id', 'delete from ledger.%I', 'truncate ledger.%I',
                       'insert into ledger.%I select * from ledger.%I limit 0']) s
    where tests.intentar(r, case when s like '%select *%' then format(s, t, t) else format(s, t) end) <> '42501'),
  0::bigint, 'ningún rol, incluidos servicio y los cinco de la aplicación, modifica, borra, vacía ni inserta en las tablas del libro');
select throws_ok($$update ledger.evento set worker_ref = worker_ref$$, '42501', 'La tabla evento_202611 es de solo inserción', 'el propietario tampoco: lo rechaza el disparador (update)');
select throws_ok($$delete from ledger.evento$$, '42501', 'La tabla evento_202611 es de solo inserción', 'el propietario tampoco: lo rechaza el disparador (delete)');
select throws_ok($$truncate ledger.evento$$, '42501', 'La tabla evento es de solo inserción', 'el propietario tampoco: lo rechaza el disparador (truncate)');
select throws_ok($$truncate ledger.evento_202611$$, '42501', 'La tabla evento_202611 es de solo inserción', 'ni vaciando una partición directamente');
select throws_ok($$update ledger.auditoria_admin set actor = null$$, '42501', 'La tabla auditoria_admin es de solo inserción', 'la auditoría de administración es de solo inserción');

-- 6. Manipulación como propietario y detección (L1-S-21) ---------------------------------------
select ledger.publicar_cabecera(tests.id('tenant-a'), 'prueba') as cab \gset
select is((select (ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok'), 'true', 'antes de manipular, la cadena verifica con su cabecera publicada');

savepoint s1;
set local session_replication_role = replica;
update ledger.evento set contenido = contenido || ' ' where tenant_id = tests.id('tenant-a') and seq = 2;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'primera_discrepancia' ->> 'seq', '2', 'alterar el contenido de un evento se detecta en ese evento');
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'false', 'y la cadena deja de verificar');
rollback to savepoint s1;

savepoint s2;
set local session_replication_role = replica;
update ledger.evento set contenido = contenido || ' ',
  hash = ledger.hash_evento(tenant_id, seq, prev_hash, t_received, registrado_por, trabajador_estado,
                            estado_cadena_dispositivo, firma, firma_alg, firma_verificada, contenido || ' ')
 where tenant_id = tests.id('tenant-a') and seq = 2;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'primera_discrepancia' ->> 'seq', '2', 'recalcular el hash del evento alterado no basta: falla hash de dispositivo y enlace');
select ok(exists (select 1 from jsonb_array_elements((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'detalle') d
                   where d ->> 'seq' = '3' and d ->> 'motivo' = 'enlace_con_el_anterior_roto'), 'el evento siguiente delata el enlace roto');
rollback to savepoint s2;

savepoint s3;
set local session_replication_role = replica;
delete from ledger.evento where tenant_id = tests.id('tenant-a') and seq = 2;
set local session_replication_role = origin;
select ok((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'detalle' @> '[{"motivo": "hueco_o_repeticion_de_secuencia"}]'::jsonb, 'borrar un evento intermedio deja un hueco de secuencia');
rollback to savepoint s3;

savepoint s4;
set local session_replication_role = replica;
update ledger.evento set worker_ref = md5('otro')::uuid where tenant_id = tests.id('tenant-a') and seq = 1;
set local session_replication_role = origin;
select ok((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'detalle' @> '[{"seq": 1, "motivo": "columnas_distintas_del_contenido"}]'::jsonb, 'cambiar una columna sin tocar el contenido también se detecta');
rollback to savepoint s4;

-- Reescribir toda la cola con hashes consistentes solo lo detecta una cabecera publicada fuera.
savepoint s5;
set local session_replication_role = replica;
create temp table nuevo as
  with recursive r(seq, prev, hash) as (
    select e.seq, ledger.genesis(e.tenant_id),
           ledger.hash_evento(e.tenant_id, e.seq, ledger.genesis(e.tenant_id), e.t_received, e.registrado_por, e.trabajador_estado,
                              e.estado_cadena_dispositivo, e.firma, e.firma_alg, e.firma_verificada, e.contenido || ' ')
      from ledger.evento e where e.tenant_id = tests.id('tenant-a') and e.seq = 1
    union all
    select e.seq, r.hash, ledger.hash_evento(e.tenant_id, e.seq, r.hash, e.t_received, e.registrado_por, e.trabajador_estado,
                                             e.estado_cadena_dispositivo, e.firma, e.firma_alg, e.firma_verificada, e.contenido || ' ')
      from r join ledger.evento e on e.tenant_id = tests.id('tenant-a') and e.seq = r.seq + 1)
  select * from r;
update ledger.evento e set contenido = e.contenido || ' ', prev_hash = n.prev, hash = n.hash,
       hash_dispositivo = ledger.hash_dispositivo(e.contenido || ' ')
  from nuevo n where e.tenant_id = tests.id('tenant-a') and e.seq = n.seq;
update ledger.evento_clave k set hash_dispositivo = e.hash_dispositivo
  from ledger.evento e where e.tenant_id = k.tenant_id and e.event_id = k.event_id and k.tenant_id = tests.id('tenant-a');
delete from ledger.cabecera_externa where tenant_id = tests.id('tenant-a');
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'una cadena reescrita entera y coherente pasa la verificación interna (límite conocido)');
select is((ledger.verificar_cadena(tests.id('tenant-a'), jsonb_build_array(:'cab'::jsonb - 'tenant_id'))) ->> 'ok', 'false', 'pero la cabecera guardada fuera de la base la delata');
rollback to savepoint s5;

-- Truncar la cola.
savepoint s6;
set local session_replication_role = replica;
delete from ledger.evento where tenant_id = tests.id('tenant-a') and seq = (select max(seq) from ledger.evento where tenant_id = tests.id('tenant-a'));
set local session_replication_role = origin;
select ok((ledger.verificar_cadena(tests.id('tenant-a'), jsonb_build_array(:'cab'::jsonb - 'tenant_id'))) -> 'detalle'
          @> '[{"motivo": "cola_truncada_o_evento_ausente_frente_a_cabecera"}]'::jsonb, 'truncar la cola se detecta con una cabecera externa posterior');
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'false', 'y con la cabecera del propio libro también, si no la borraron');
rollback to savepoint s6;

-- 7. Lotes de Merkle ----------------------------------------------------------------------------
select is((ledger.sellar_lote(tests.id('tenant-a'), 4)) ->> 'seq_hasta', '4', 'el primer lote cubre los cuatro primeros eventos');
select is((select encode(raiz, 'hex') from ledger.lote where tenant_id = tests.id('tenant-a') and seq_desde = 1),
  encode(ledger.raiz_merkle(array(select hash from ledger.evento where tenant_id = tests.id('tenant-a') and seq <= 4 order by seq)), 'hex'),
  'su raíz es la de Merkle de esos hashes');
select is((ledger.sellar_lote(tests.id('tenant-a'), 4)) ->> 'seq_desde', '5', 'el segundo lote empieza donde terminó el primero');
select is((select encode(raiz_anterior, 'hex') from ledger.lote where tenant_id = tests.id('tenant-a') and seq_desde = 5),
  (select encode(raiz, 'hex') from ledger.lote where tenant_id = tests.id('tenant-a') and seq_desde = 1), 'los lotes se encadenan');
select ok((ledger.sellar_lote(tests.id('tenant-a'), 1000)) is not null, 'el resto se sella');
select is(ledger.sellar_lote(tests.id('tenant-a')), null::jsonb, 'sin eventos nuevos no se crea lote');
select is((select (ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok'), 'true', 'la cadena con lotes verifica');
-- L1-S-36 (parcial): un lote sin sello de ninguna autoridad no bloquea el fichaje.
select tests.actuar('dispatcher', 'a');
select lives_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d5'), 1, 'a1')), 'con lotes pendientes de sello, el fichaje sigue funcionando');
reset role;
savepoint s7;
set local session_replication_role = replica;
update ledger.lote set raiz = sha256('x') where tenant_id = tests.id('tenant-a') and seq_desde = 1;
set local session_replication_role = origin;
select ok((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'detalle' @> '[{"motivo": "lote_no_coincide"}]'::jsonb, 'alterar la raíz de un lote se detecta');
rollback to savepoint s7;
-- La raíz del último lote no tiene un siguiente que la delate: solo la comprobación de Merkle.
savepoint s7b;
set local session_replication_role = replica;
update ledger.lote set raiz = sha256('x')
 where tenant_id = tests.id('tenant-a') and seq_hasta = (select max(seq_hasta) from ledger.lote where tenant_id = tests.id('tenant-a'));
set local session_replication_role = origin;
select ok((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'detalle' @> '[{"motivo": "lote_no_coincide"}]'::jsonb, 'alterar la raíz del último lote se detecta por el árbol de Merkle');
rollback to savepoint s7b;

-- 8. Aislamiento entre clientes ----------------------------------------------------------------
select tests.actuar('operario', 'b');
select is((tests.ing(tests.contenido(tests.id('e1'), 1, 'b1'))) ->> 'seq', '1', 'el cliente B tiene su propia secuencia desde 1');
reset role;
select isnt((select prev_hash from ledger.evento where tenant_id = tests.id('tenant-b') and seq = 1),
            (select prev_hash from ledger.evento where tenant_id = tests.id('tenant-a') and seq = 1), 'cada cliente arranca de su propia génesis');
select tests.actuar('dispatcher', 'a');
select is((select count(*) from ledger.leer_eventos(1, 1000) where worker_ref = (select worker_ref from tests.w where n = 'b1')), 0::bigint, 'A no lee eventos de B');
select cmp_ok((select count(*) from ledger.leer_eventos(1, 1000)), '>', 5::bigint, 'el dispatcher de A lee los eventos de su cliente');
select tests.actuar('dispatcher', 'b');
select is((select count(*) from ledger.leer_eventos(1, 1000)), 1::bigint, 'el dispatcher de B solo ve el suyo');
select tests.actuar('operario', 'a');
select is((select count(distinct worker_ref) from ledger.leer_eventos(1, 1000)), 1::bigint, 'el operario solo lee eventos de su propio trabajador');
select tests.actuar('supervisor', 'a');
select is((select count(*) from ledger.leer_eventos(1, 1000) where worker_ref = (select worker_ref from tests.w where n = 'a2')), 0::bigint, 'el supervisor no lee eventos de sedes ajenas');
select tests.actuar('superadmin', 'a');
select throws_ok($$select * from ledger.leer_eventos(1, 10)$$, '42501', null, 'el superadministrador no lee eventos de ningún cliente');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select ledger.verificar_mi_cadena()$$, '42501', null, 'verificar la cadena exige segundo factor');
select tests.actuar('supervisor', 'a');
select throws_ok($$select ledger.verificar_mi_cadena()$$, '42501', null, 'y rol de administrador');
select tests.actuar('admin_tenant', 'b');
select is((select ledger.verificar_mi_cadena() ->> 'n_eventos'), '1', 'el administrador de B verifica solo la cadena de B');
select tests.actuar('admin_tenant', 'a');
select is((select (ledger.verificar_mi_cadena() ->> 'ok')), 'true', 'el administrador de A verifica la suya');
reset role;

-- 9. Registro inmutable de administración --------------------------------------------------------
select cmp_ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a')), '>=', 5::bigint,
  'las altas de roles y módulos de la simulación quedaron en la auditoría de A');
select is((select ledger.verificar_auditoria(tests.id('tenant-a')) ->> 'ok'), 'true', 'la cadena de auditoría verifica');
select tests.actuar('admin_tenant', 'a');
update core.rol_usuario set sedes = array[tests.id('sede-a1'), tests.id('sede-a2')] where user_id = tests.id('user-supervisor-a');
reset role;
select is((select actor from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') order by seq desc limit 1),
          ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-admin_tenant-a'), false), 'el cambio de rol registra al administrador que lo hizo, con su seudónimo');
select ok((select antes is not null and despues is not null and accion = 'update' from ledger.auditoria_admin
            where tenant_id = tests.id('tenant-a') order by seq desc limit 1), 'con el antes y el después');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and despues like '%' || tests.id('user-supervisor-a')::text || '%'),
  0::bigint, 'ningún registro de A aparece en la cadena de B');
savepoint s8;
set local session_replication_role = replica;
update ledger.auditoria_admin set accion = 'x' where tenant_id = tests.id('tenant-a') and seq = 2;
set local session_replication_role = origin;
select is((ledger.verificar_auditoria(tests.id('tenant-a'))) -> 'primera_discrepancia' ->> 'seq', '2', 'alterar la auditoría se detecta');
rollback to savepoint s8;

-- 10. Propiedad: cinco dispositivos entregan en orden aleatorio ---------------------------------
select setseed(0.42);
create temp table lluvia as
  select d, n, tests.contenido(tests.id('p' || d), n, 'a1') as c
    from generate_series(1, 5) d, generate_series(1, 30) n
   where not (d = 3 and n = 10);
select count(ledger.ingerir(tests.id('tenant-a'), c, null, null, false)) from (select c from lluvia order by random()) q;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'tras 145 eventos en orden aleatorio la cadena recalculada desde cero verifica');
select is(
  (select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
    where a ->> 'device_id' = tests.id('p3')::text and a ->> 'tipo' = 'hueco'), 1::bigint, 'el único hueco real se marca y ninguno más');
select is(
  (select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
    where a ->> 'device_id' in (select tests.id('p' || d)::text from generate_series(1, 5) d where d <> 3)), 0::bigint,
  'los dispositivos completos no generan alertas aunque llegaran desordenados');
select cmp_ok((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a') and estado_cadena_dispositivo = 'predecesor_ausente'),
  '>', 10::bigint, 'el orden aleatorio produjo llegadas con predecesor ausente, como ocurre sin red');
select is((select count(distinct seq) = count(*) and min(seq) = 1 and max(seq) = count(*) from ledger.evento where tenant_id = tests.id('tenant-a')),
  true, 'la secuencia del cliente no tiene huecos ni repetidos');

-- 11. Contrato cerrado y reglas de ingestión añadidas tras la revisión -------------------------------
reset role;
insert into core.trabajador (id, tenant_id, estado, caduca_en, sede_id) values
  (tests.id('tr-baja'), tests.id('tenant-a'), 'baja', null, tests.id('sede-a1')),
  (tests.id('tr-temp'), tests.id('tenant-a'), 'temporal', now() - interval '2 days', tests.id('sede-a1')),
  (tests.id('tr-nosede'), tests.id('tenant-a'), 'activo', null, null);
insert into tests.w select 'baja', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-baja');
insert into tests.w select 'temp', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-temp');
insert into tests.w select 'nosede', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-nosede');

select tests.actuar('operario', 'a');
select throws_ok(format($$select tests.ing(%L)$$, upper(tests.contenido(tests.id('c1'), 1, 'a1'))), '22023', null, 'los identificadores en mayúsculas se rechazan');
select throws_ok(format($$select tests.ing(%L)$$, (tests.contenido(tests.id('c1'), 1, 'a1')::jsonb - 'declared_metodo')::text), '22023', null, 'el método de captura es obligatorio');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c1'), 1, 'a1', '{"declared_g_level": 9}')), '22023', null, 'el nivel de garantía va de 0 a 5');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c1'), 1, 'a1', '{"nota": "Juan Pérez"}')), '22023', null, 'una clave fuera de la lista no entra: ni notas ni nombres');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c1'), 1, 'a1', '{"anchor_proof": "Juan Pérez"}')), '22023', null, 'ni texto libre en un campo de código');
select throws_ok(format($$select tests.ing(%L)$$, replace(tests.contenido(tests.id('c1'), 1, 'a1'), '"declared_metodo"', '"declared_g_level": 1, "declared_metodo"')), '22023', null, 'una clave repetida en el JSON se rechaza');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c1'), 1, 'a1', '{"t_wall": "2099-12-31T00:00:00Z"}'::jsonb || '{"t_wall": "2101-01-01T00:00:00Z"}')), '22023', null, 't_wall fuera del rango de cordura');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido_servidor(1, 'a1')), '42501', null, 'por la API no se registran eventos de servidor');
select throws_ok(format($$select ledger.ingerir_evento(%L, decode(repeat('ab', 129), 'hex'), 'ed25519')$$, tests.contenido(tests.id('c1'), 1, 'a1')), '22023', null, 'una firma de más de 128 bytes se rechaza');
select throws_ok(format($$select ledger.ingerir_evento(%L, decode('abcd', 'hex'), 'rsa-medio')$$, tests.contenido(tests.id('c1'), 1, 'a1')), '22023', null, 'un algoritmo de firma fuera de la lista se rechaza');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c1'), 1, 'a1', jsonb_build_object('zona_id', tests.id('zona-a2')))), '42501', null, 'una zona de otra sede del mismo cliente se rechaza');
reset role;
select tests.actuar('dispatcher', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c3'), 1, 'a3', jsonb_build_object('corrige_event_id', md5('ev:' || tests.id('d1') || ':1')::uuid))), '22023', null, 'una corrección debe ser del mismo trabajador que el evento corregido');
reset role;
select tests.actuar('supervisor', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c4'), 1, 'nosede')), '42501', null, 'el supervisor no escribe por un trabajador sin sede');
reset role;
select tests.actuar('dispatcher', 'a');
select is((tests.ing(tests.contenido(tests.id('c5'), 1, 'baja'))) ->> 'trabajador', 'baja', 'un trabajador de baja no pierde su evidencia: se acepta marcado');
select is((tests.ing(tests.contenido(tests.id('c6'), 1, 'temp'))) ->> 'trabajador', 'temporal_caducado', 'un pase temporal caducado también queda marcado');
reset role;
-- Un evento de servidor entra por la función interna, sin aparato.
select is((ledger.ingerir(tests.id('tenant-a'), tests.contenido_servidor(1, 'a1'), null, null, false, tests.id('user-admin_tenant-a'))) ->> 'cadena_dispositivo',
  'no_aplica', 'un evento de servidor no necesita dispositivo');
select is((select registrado_por from ledger.evento where tenant_id = tests.id('tenant-a') and origen = 'servidor' limit 1),
  tests.id('user-admin_tenant-a'), 'y queda registrado quién lo escribió');
select throws_ok(format($$select ledger.ingerir(%L, %L, null, null, false)$$, tests.id('tenant-a'),
  tests.contenido_servidor(2, 'a1', jsonb_build_object('device_id', tests.id('dx')))), '22023', null, 'un evento que no es de aparato no puede llevar campos de aparato');
select is((ledger.ingerir(tests.id('tenant-a'), tests.contenido_servidor(1, 'a1'), null, null, false)) ->> 'estado', 'duplicado', 'el evento de servidor repetido es idempotente');
-- Una reserialización del mismo evento (otro orden de claves y espacios) es el mismo evento.
select tests.actuar('operario', 'a');
select is((tests.ing((tests.contenido(tests.id('d1'), 3, 'a1')::jsonb)::text)) ->> 'estado', 'duplicado', 'reserializar el JSON no produce un falso rechazo');
-- Firma guardada y cubierta por el hash.
select is((ledger.ingerir_evento(tests.contenido(tests.id('f1'), 1, 'a1'), decode(repeat('ab', 64), 'hex'), 'ecdsa-p256-sha256')) ->> 'estado', 'creado', 'una firma bien formada se guarda');
reset role;
savepoint s9;
set local session_replication_role = replica;
update ledger.evento set firma_verificada = true where tenant_id = tests.id('tenant-a') and firma is not null;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'false', 'marcar una firma como verificada a mano rompe el hash');
rollback to savepoint s9;
savepoint s10;
set local session_replication_role = replica;
update ledger.evento set firma = decode(repeat('cd', 64), 'hex') where tenant_id = tests.id('tenant-a') and firma is not null;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'false', 'cambiar la firma guardada también');
rollback to savepoint s10;
savepoint s11;
set local session_replication_role = replica;
update ledger.evento set contenido = 'no-json' where tenant_id = tests.id('tenant-a') and seq = 1;
set local session_replication_role = origin;
select lives_ok($$select ledger.verificar_cadena(tests.id('tenant-a'))$$, 'un contenido corrupto no hace fallar al verificador');
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'false', 'lo informa como discrepancia');
rollback to savepoint s11;

-- Límite de rechazos por autor y hora.
select ledger.ingerir(tests.id('tenant-a'), tests.contenido_servidor(7, 'a1'), null, null, false, tests.id('user-dispatcher-a'));
select count(ledger.ingerir(tests.id('tenant-a'), tests.contenido_servidor(7, 'a1', jsonb_build_object('declared_g_level', 1 + i % 5)), null, null, false, tests.id('user-dispatcher-a')))
  from generate_series(1, 150) i;
select is((select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-a') and tipo = 'evento_repetido_distinto'
            and detalle ->> 'actor' = tests.id('user-dispatcher-a')::text), 100::bigint, '150 envíos repetidos del mismo autor dejan como mucho 100 filas de rechazo por hora');

-- Unicidad, borrado de trabajadores, auditoría ampliada y cabeceras externas.
select is(tests.intentar_sql(format('insert into ledger.evento_clave (tenant_id, event_id, seq, t_received, hash_dispositivo)
  select tenant_id, gen_random_uuid(), seq, t_received, hash_dispositivo from ledger.evento_clave where tenant_id = %L and seq = 1', tests.id('tenant-a'))),
  '23505', 'la base impide dos eventos con el mismo seq en un cliente');
select is(tests.intentar_sql(format('delete from core.trabajador where id = %L', tests.id('tr-a1'))), '23503', 'un trabajador con eventos no se borra');
select cmp_ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and objeto = 'core.trabajador'), '>', 0::bigint, 'las altas de trabajadores entran en la auditoría de administración');
select cmp_ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and objeto in ('core.sede', 'core.zona')), '>', 0::bigint, 'y las de sedes y zonas');
select is((select count(*) from ledger.auditoria_admin where objeto = 'core.trabajador_pii'), 0::bigint, 'los datos personales cifrados no se copian a la auditoría');
select throws_ok($$select ledger.verificar_cadena(tests.id('tenant-a'), '[{"seq": 1}]'::jsonb)$$, '22023', null, 'una cabecera externa sin hash se rechaza');
select throws_ok($$select ledger.verificar_cadena(tests.id('tenant-a'), '[{"hash": "00"}]'::jsonb)$$, '22023', null, 'una cabecera externa sin seq se rechaza');
select throws_ok($$select ledger.verificar_cadena(tests.id('tenant-a'), '{}'::jsonb)$$, '22023', null, 'y una que no es lista');
select lives_ok($$select ledger.publicar_cabecera(tests.id('tenant-a'), 'dos-veces'); select ledger.publicar_cabecera(tests.id('tenant-a'), 'dos-veces')$$, 'publicar dos veces la misma cabecera no falla');
select isnt(ledger.hash_auditoria(tests.id('tenant-a'), 1, ledger.genesis(tests.id('tenant-a')), now(), null, 'a', 'o', null, null),
            ledger.hash_auditoria(tests.id('tenant-a'), 1, ledger.genesis(tests.id('tenant-a')), now(), '00000000-0000-0000-0000-000000000000', 'a', 'o', null, null),
  'un actor nulo y el identificador nulo dan hashes distintos');
select tests.actuar('admin_tenant', 'a');
select is((select ledger.verificar_mi_cadena() ->> 'de_cache'), 'true', 'la verificación del administrador reutiliza el resultado de la última hora');
reset role;

-- 12. Inmutabilidad también para el propietario, en todas las tablas con datos ------------------------
select ledger.sellar_lote(tests.id('tenant-a'));
select ledger.crear_punto_control(tests.id('tenant-a'), (select max(seq_hasta) from ledger.lote where tenant_id = tests.id('tenant-a')));
insert into ledger.sello (tenant_id, seq_hasta, autoridad, token)
  select tenant_id, seq_hasta, 'autoridad-de-prueba', '\x00' from ledger.lote where tenant_id = tests.id('tenant-a') limit 1;
select is(
  (select coalesce(string_agg(t, ', '), '') from unnest(array['evento', 'evento_clave', 'lote', 'sello', 'cabecera_externa', 'punto_control', 'verificacion', 'auditoria_admin']) t
    where not exists (select 1 from ledger.evento where false) and (select (xpath('/row/c/text()', query_to_xml(format('select count(*) c from ledger.%I', t), false, true, '')))[1]::text::int) = 0),
  '', 'todas las tablas del libro tienen datos para la prueba siguiente');
select is(
  (select coalesce(string_agg(t || ' / ' || o || ' = ' || tests.intentar_sql(format(o, t)), '; '), '')
     from unnest(array['evento', 'evento_clave', 'lote', 'sello', 'cabecera_externa', 'punto_control', 'verificacion', 'auditoria_admin']) t,
          unnest(array['update ledger.%I set tenant_id = tenant_id', 'delete from ledger.%I', 'truncate ledger.%I']) o
    where tests.intentar_sql(format(o, t)) <> '42501'
      -- Vaciar lote lo impide antes la clave foránea de sello: protección equivalente.
      and not (t = 'lote' and o like 'truncate%' and tests.intentar_sql(format(o, t)) = '0A000')),
  '', 'el propietario no modifica, borra ni vacía ninguna tabla del libro: lo impide el disparador');

-- 13. Retención con punto de control -----------------------------------------------------------------
select ledger.ingerir(tests.id('tenant-b'), tests.contenido_servidor(21, 'b1'), null, null, false);
select ledger.ingerir(tests.id('tenant-b'), tests.contenido_servidor(22, 'b1'), null, null, false);
select ledger.ingerir(tests.id('tenant-b'), tests.contenido_servidor(23, 'b1'), null, null, false);
select ledger.sellar_lote(tests.id('tenant-b'), 2);
select ledger.sellar_lote(tests.id('tenant-b'), 2);
select is((select count(*) from ledger.lote where tenant_id = tests.id('tenant-b')), 2::bigint, 'dos lotes de dos eventos en el cliente B');
select throws_ok($$select ledger.crear_punto_control(tests.id('tenant-b'), 3)$$, '22023', null, 'un punto de control solo se crea al final de un lote');
-- La cabecera se publica ANTES de crear el punto de control: el orden es parte del respaldo.
select ledger.publicar_cabecera(tests.id('tenant-b'), 'retencion', 2) as cab_cp \gset
select ledger.crear_punto_control(tests.id('tenant-b'), 2);

-- Sin cabecera publicada del punto de control, retirar el principio no verifica (hallazgo de la
-- revisión externa: era indistinguible de borrar el principio de la cadena).
savepoint s12a;
set local session_replication_role = replica;
delete from ledger.cabecera_externa where tenant_id = tests.id('tenant-b') and seq = 2;
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b') and seq <= 2;
delete from ledger.evento where tenant_id = tests.id('tenant-b') and seq <= 2;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-b'))) -> 'primera_discrepancia' ->> 'motivo', 'punto_de_control_sin_cabecera_publicada',
  'retirar el principio con un punto de control sin cabecera publicada no verifica');
rollback to savepoint s12a;

-- Una cabecera de la base registrada DESPUÉS del punto de control no lo respalda.
savepoint s12b;
select ledger.publicar_cabecera(tests.id('tenant-b'), 'tarde', 2);
set local session_replication_role = replica;
delete from ledger.cabecera_externa where tenant_id = tests.id('tenant-b') and seq = 2 and destino = 'retencion';
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b') and seq <= 2;
delete from ledger.evento where tenant_id = tests.id('tenant-b') and seq <= 2;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-b'))) -> 'primera_discrepancia' ->> 'motivo', 'punto_de_control_sin_cabecera_publicada',
  'una cabecera de la base publicada después del punto de control no lo respalda');
rollback to savepoint s12b;

savepoint s12;
set local session_replication_role = replica;
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b') and seq <= 1;
delete from ledger.evento where tenant_id = tests.id('tenant-b') and seq <= 1;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-b'))) -> 'primera_discrepancia' ->> 'motivo', 'inicio_sin_punto_de_control', 'retirar eventos sin punto de control no verifica');
rollback to savepoint s12;

savepoint s13;
set local session_replication_role = replica;
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b') and seq <= 2;
delete from ledger.evento where tenant_id = tests.id('tenant-b') and seq <= 2;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'ok', 'true', 'con punto de control respaldado por una cabecera publicada, los eventos retirados no impiden verificar el resto');
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'inicio_respaldado_por', 'cabecera_en_la_base', 'y se informa de que el respaldo es la tabla de la propia base');
select is((ledger.verificar_cadena(tests.id('tenant-b'), jsonb_build_array(:'cab_cp'::jsonb - 'tenant_id'))) ->> 'inicio_respaldado_por', 'cabecera_externa_aportada', 'con la copia guardada fuera, el respaldo es el fuerte');
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'n_eventos', '2', 'y quedan los dos eventos conservados');
rollback to savepoint s13;

savepoint s14;
select ledger.sellar_lote(tests.id('tenant-b'), 10);
select ledger.publicar_cabecera(tests.id('tenant-b'), 'retencion-2', (select max(seq_hasta) from ledger.lote where tenant_id = tests.id('tenant-b')));
select ledger.crear_punto_control(tests.id('tenant-b'), (select max(seq_hasta) from ledger.lote where tenant_id = tests.id('tenant-b')));
set local session_replication_role = replica;
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b');
delete from ledger.evento where tenant_id = tests.id('tenant-b');
set local session_replication_role = origin;
select is((ledger.ingerir(tests.id('tenant-b'), tests.contenido_servidor(24, 'b1'), null, null, false)) ->> 'seq',
  (select (max(seq) + 1)::text from ledger.punto_control where tenant_id = tests.id('tenant-b')), 'tras retirar todo, la secuencia continúa desde el punto de control');
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'ok', 'true', 'y la cadena sigue verificando');
rollback to savepoint s14;

-- 14a. Bifurcación con un sucesor que encadena con el primer evento de la posición.
select tests.actuar('dispatcher', 'a');
select tests.ing(tests.contenido(tests.id('f1'), 1, 'a1'));
select tests.ing(tests.contenido(tests.id('f1'), 2, 'a1'));
select tests.ing(jsonb_set(tests.contenido(tests.id('f1'), 2, 'a1')::jsonb, '{event_id}', to_jsonb(md5('f1-otro')::uuid::text))::text);
select is((tests.ing(tests.contenido(tests.id('f1'), 3, 'a1'))) ->> 'cadena_dispositivo', 'continua', 'el sucesor del primero de una posición bifurcada es continuo al llegar');
reset role;
select is((select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
            where a ->> 'device_id' = tests.id('f1')::text and a ->> 'tipo' = 'enlace_roto'), 0::bigint,
  'y el verificador no da un falso enlace roto por la bifurcación');
select is((select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
            where a ->> 'device_id' = tests.id('f1')::text and a ->> 'tipo' = 'bifurcacion'), 1::bigint, 'pero sí informa de la bifurcación');

-- 14. Cambios tras la revisión externa independiente ------------------------------------------------------
-- 1.2: un claim vigente no basta cuando la persona ya no tiene el rol.
savepoint s15;
delete from core.rol_usuario where user_id = tests.id('user-dispatcher-a');
select tests.actuar('dispatcher', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('r1'), 1, 'a1')), '42501', null, 'con el rol borrado, el claim todavía vigente ya no escribe en el libro');
select throws_ok($$select * from ledger.leer_eventos(1, 10)$$, '42501', null, 'ni lee el libro');
reset role;
rollback to savepoint s15;
savepoint s16;
update core.rol_usuario set sedes = array[tests.id('sede-a2')] where user_id = tests.id('user-supervisor-a');
select tests.actuar('supervisor', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('r2'), 1, 'a3')), '42501', null, 'las sedes del supervisor salen de la tabla y no del claim: con la sede quitada, no escribe');
reset role;
rollback to savepoint s16;

-- 1.4a: la auditoría guarda solo las columnas declaradas.
alter table core.trabajador add column nombre_claro text;
update core.trabajador set nombre_claro = 'Juan Perez', estado = 'baja' where id = tests.id('tr-a3');
select is((select count(*) from ledger.auditoria_admin where despues like '%Juan Perez%' or antes like '%Juan Perez%'), 0::bigint,
  'una columna nueva con datos personales no entra en la auditoría que no se puede borrar');
select is((select count(*) from ledger.auditoria_admin where objeto = 'core.trabajador' and (despues like '%worker_ref%' or despues like '%"user_id"%')), 0::bigint,
  'ni el seudónimo ni la cuenta en claro del trabajador');
select is((select count(*) from ledger.auditoria_admin where coalesce(despues, antes)::jsonb ? 'tenant_id' is not true), 0::bigint,
  'toda fila de auditoría trae las columnas esperadas: una lista mal escrita no falla en silencio');
select is((select despues::jsonb ->> 'estado' from ledger.auditoria_admin where objeto = 'core.trabajador' order by seq desc limit 1), 'baja',
  'pero sí queda lo que se audita: el estado');
-- Reasignar un trabajador a otra cuenta deja rastro (con la huella de la cuenta, no en claro).
update core.trabajador set user_id = tests.id('user-dispatcher-a') where id = tests.id('tr-a2');
select isnt((select antes::jsonb ->> 'cuenta' from ledger.auditoria_admin where objeto = 'core.trabajador' order by seq desc limit 1),
            (select despues::jsonb ->> 'cuenta' from ledger.auditoria_admin where objeto = 'core.trabajador' order by seq desc limit 1),
  'reasignar la cuenta de un trabajador deja un rastro distinguible');

-- 1.5: el seudónimo y el cliente de un trabajador no cambian.
select is(tests.intentar_sql(format('update core.trabajador set worker_ref = gen_random_uuid() where id = %L', tests.id('tr-a1'))), '42501', 'worker_ref de un trabajador no se modifica');
select is(tests.intentar_sql(format('update core.trabajador set tenant_id = %L where id = %L', tests.id('tenant-b'), tests.id('tr-a1'))), '42501', 'ni su cliente');
select is(tests.intentar_sql(format('update core.trabajador set estado = %L where id = %L', 'baja', tests.id('tr-a2'))), 'ok', 'otros cambios, como darlo de baja, siguen permitidos');

-- Todo el libro retirado con un punto de control sin cabecera tampoco verifica.
savepoint s17;
select ledger.sellar_lote(tests.id('tenant-b'), 100);
select ledger.crear_punto_control(tests.id('tenant-b'), (select max(seq_hasta) from ledger.lote where tenant_id = tests.id('tenant-b')));
set local session_replication_role = replica;
delete from ledger.cabecera_externa where tenant_id = tests.id('tenant-b');
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b');
delete from ledger.evento where tenant_id = tests.id('tenant-b');
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-b'))) -> 'primera_discrepancia' ->> 'motivo', 'punto_de_control_sin_cabecera_publicada',
  'retirar todo el libro con un punto de control sin cabecera publicada tampoco verifica');
rollback to savepoint s17;

-- Tercera revisión de IA (D-036).
-- A3: la API solo ejecuta las tres funciones previstas, y una función nueva nace sin permiso.
select is((select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'ledger' and has_function_privilege('authenticated', p.oid, 'execute')),
          'ingerir_evento,leer_eventos,verificar_mi_cadena', 'solo tres funciones de ledger son ejecutables por la API');
savepoint s19;
create function ledger.futura_interna(p_x int) returns int language sql as $$ select 1 $$;
select is(has_function_privilege('authenticated', 'ledger.futura_interna(int)', 'execute'), false, 'una función nueva en ledger no nace ejecutable por la API');
select is(has_function_privilege('service_role', 'ledger.futura_interna(int)', 'execute'), false, 'ni por el rol de servicio');
rollback to savepoint s19;
-- A2: todas las funciones de la aplicación fijan exactamente pg_catalog, pg_temp.
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('app', 'core', 'ledger', 'secure') and p.prokind = 'f'
              and not coalesce(p.proconfig, '{}') @> array['search_path=pg_catalog, pg_temp']), 0::bigint,
          'toda función de app, core, ledger y secure fija search_path = pg_catalog, pg_temp');
-- A4: el reintento de un evento propio ya guardado da duplicado aunque el estado haya cambiado.
savepoint s20;
select tests.actuar('operario', 'a');
select is((tests.ing(tests.contenido(tests.id('f9'), 1, 'a1'))) ->> 'estado', 'creado', 'se registra el evento original');
reset role;
update core.trabajador set user_id = tests.id('user-dispatcher-a') where id = tests.id('tr-a1');
select tests.actuar('operario', 'a');
select is((tests.ing(tests.contenido(tests.id('f9'), 1, 'a1'))) ->> 'estado', 'duplicado', 'el reintento tras reasignar la cuenta del trabajador da duplicado y no un error');
reset role;
rollback to savepoint s20;
-- A1: un libro sustituido entero con un punto de control inventado no verifica frente a las cabeceras auténticas.
savepoint s21;
select ledger.sellar_lote(tests.id('tenant-b'), 100);
select ledger.publicar_cabecera(tests.id('tenant-b'), 'externo') as cab_ext \gset
select (:'cab_ext'::jsonb ->> 'seq')::bigint as seq_ext \gset
set local session_replication_role = replica;
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b');
delete from ledger.evento where tenant_id = tests.id('tenant-b');
delete from ledger.lote where tenant_id = tests.id('tenant-b');
delete from ledger.cabecera_externa where tenant_id = tests.id('tenant-b');
delete from ledger.punto_control where tenant_id = tests.id('tenant-b');
insert into ledger.punto_control (tenant_id, seq, hash, raiz_lote, creado_en)
  values (tests.id('tenant-b'), :seq_ext + 10, sha256('inventado'), sha256('inventado2'), now() - interval '1 day');
insert into ledger.cabecera_externa (tenant_id, seq, hash, destino, registrada_en)
  values (tests.id('tenant-b'), :seq_ext + 10, sha256('inventado'), 'externo', now() - interval '2 days');
set local session_replication_role = origin;
select ledger.ingerir(tests.id('tenant-b'), tests.contenido_servidor(900, 'b1'), null, null, false);
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'ok', 'true', 'sin cabeceras de fuera, la sustitución no se ve (límite conocido)');
select is((ledger.verificar_cadena(tests.id('tenant-b'), jsonb_build_array(:'cab_ext'::jsonb - 'tenant_id'))) -> 'primera_discrepancia' ->> 'motivo',
          'cabeceras_externas_no_contrastables', 'con la cabecera auténtica aportada, la sustitución por un punto de control inventado se detecta');
rollback to savepoint s21;

-- A5: el libro y la auditoría no guardan la cuenta en claro, y destruir la clave rompe el enlace.
savepoint s22;
select tests.actuar('operario', 'a');
select tests.ing(tests.contenido(tests.id('f8'), 1, 'a1'));
reset role;
select is((select count(*) from ledger.evento where registrado_por = tests.id('user-operario-a')), 0::bigint, 'ningún evento guarda la cuenta de auth en claro');
select isnt((select registrado_por from ledger.evento where tenant_id = tests.id('tenant-a') and device_id = tests.id('f8')), null::uuid, 'pero sí un seudónimo del autor');
select is((select registrado_por from ledger.evento where tenant_id = tests.id('tenant-a') and device_id = tests.id('f8')),
          ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-operario-a'), false), 'que coincide con el que deriva la clave del cliente');
select isnt(ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-operario-a')), ledger.seudonimo_autor(tests.id('tenant-b'), tests.id('user-operario-a')),
  'el seudónimo de la misma cuenta es distinto en cada cliente');
select is((select count(*) from ledger.auditoria_admin where despues like '%' || tests.id('user-supervisor-a')::text || '%' or antes like '%' || tests.id('user-supervisor-a')::text || '%'), 0::bigint,
  'la auditoría no guarda la cuenta de ningún usuario en claro');
delete from secure.clave_autor where tenant_id = tests.id('tenant-a') and user_id = tests.id('user-operario-a');
select is(ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-operario-a'), false), null::uuid, 'sin la clave no se puede volver a derivar el seudónimo');
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'y destruir la clave no rompe la verificación de la cadena');
rollback to savepoint s22;
select is(tests.intentar('authenticated', 'select ledger.seudonimo_autor(gen_random_uuid(), gen_random_uuid())'), '42501', 'la función de seudónimos no es ejecutable por la API');

-- Estado final: tras todo lo anterior, los dos clientes siguen verificando.
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'al terminar, la cadena del cliente A verifica');
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'ok', 'true', 'al terminar, la cadena del cliente B verifica');

select * from finish();
rollback;

```


---

## 4. Migración de la 1.2: el libro

Archivo: `supabase/migrations/20261127000100_libro_inmutable.sql`

```sql
-- Subetapa 1.2: libro de eventos inmutable.
-- Fuentes: docs/PLAN_FASE_1.md (secciones 4.3 a 4.5, 6 y 7) y
-- docs/paquetes_lineas/L1_presencia_jornada/03_datos_y_seguridad.md (secciones 3 y 4).
--
-- Reglas que esta migración impone:
--  1. El esquema ledger no es accesible por tabla desde la API. Solo tres funciones.
--  2. El hash de la cadena del tenant se calcula siempre en el servidor, con una sola
--     fórmula (ledger.hash_evento) que usan la ingestión y el verificador.
--  3. Todas las tablas del libro son de solo inserción: REVOKE más disparador. Un propietario
--     o superusuario puede saltarse ambos; eso se detecta con el verificador y con cabeceras
--     publicadas fuera de la base (ledger.cabecera_externa y el parámetro del verificador).
--  4. La firma del dispositivo se guarda y entra en el hash, pero su verificación llega en 1.3
--     con las claves. Hasta entonces firma_verificada es siempre false.
--  5. El contrato del evento es cerrado: lista de claves fija, origen tipado (el aparato es una
--     modalidad y no una dependencia), método y nivel de garantía obligatorios, sin texto libre.
--  6. La retención de cuatro años se hace por tenant con un punto de control verificable
--     (ledger.punto_control), no soltando particiones compartidas entre clientes.

create schema if not exists ledger;
revoke all on schema ledger from public, anon, authenticated;
grant usage on schema ledger to authenticated;
-- Retirar el permiso por defecto solo funciona sin la cláusula IN SCHEMA: PostgreSQL concede
-- EXECUTE a PUBLIC de forma global, y una función nueva nacería ejecutable por la API.
alter default privileges for role postgres revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Fórmulas (única fuente). Vectores de contraste en supabase/tests/vectors/.
-- ---------------------------------------------------------------------------

create function ledger.uuid_bytes(p uuid) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select decode(replace(p::text, '-', ''), 'hex') $$;

create function ledger.micros(p timestamptz) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select int8send((extract(epoch from p) * 1000000)::bigint) $$;

-- Cabecera de una cadena vacía: distinta para cada tenant.
create function ledger.genesis(p_tenant uuid) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select sha256(convert_to('KANTEN-LEDGER-V1-GENESIS', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant)) $$;

-- Codificaciones de ancho fijo o con longitud, sin ambigüedad entre campos. Un valor nulo se
-- distingue siempre de cualquier otro, incluido el identificador nulo.
create function ledger.opt_uuid(p uuid) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select case when p is null then '\x0000000000000000000000000000000000'::bytea
                  else '\x01'::bytea || ledger.uuid_bytes(p) end $$;

create function ledger.campo(p text) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select int8send(case when p is null then -1 else octet_length(convert_to(p, 'UTF8')) end)
             || coalesce(convert_to(p, 'UTF8'), ''::bytea) $$;

create function ledger.campo_bytes(p bytea) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select int8send(case when p is null then -1 else octet_length(p) end) || coalesce(p, ''::bytea) $$;

-- hash = SHA-256( 'KANTEN-LEDGER-V1' 00 tenant seq prev t_recibido_en_microsegundos
--                 registrado_por estado_trabajador estado_cadena_dispositivo firma firma_alg
--                 firma_verificada longitud(contenido) contenido ).
-- El identificador del evento, el dispositivo y todo lo que declara el cliente viajan dentro de
-- contenido, y el verificador comprueba que las columnas coinciden con él.
create function ledger.hash_evento(
  p_tenant uuid, p_seq bigint, p_prev bytea, p_recibido timestamptz, p_registrado_por uuid,
  p_trabajador_estado text, p_estado_cadena text, p_firma bytea, p_firma_alg text,
  p_firma_verificada boolean, p_contenido text
) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(
    convert_to('KANTEN-LEDGER-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(p_tenant) || int8send(p_seq) || p_prev || ledger.micros(p_recibido)
    || ledger.opt_uuid(p_registrado_por) || ledger.campo(p_trabajador_estado) || ledger.campo(p_estado_cadena)
    || ledger.campo_bytes(p_firma) || ledger.campo(p_firma_alg)
    || case when p_firma_verificada then '\x01'::bytea else '\x00'::bytea end
    || int8send(octet_length(convert_to(p_contenido, 'UTF8'))) || convert_to(p_contenido, 'UTF8'))
$$;

-- Hash de la cadena del dispositivo: lo que el dispositivo firma y encadena.
create function ledger.hash_dispositivo(p_contenido text) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select sha256(convert_to(p_contenido, 'UTF8')) $$;

-- Árbol de Merkle con hojas SHA-256(00 hash) y nodos SHA-256(01 izq der). Un nodo impar sube
-- sin cambios, lo que coincide con el árbol de la RFC 6962.
create function ledger.raiz_merkle(p_hojas bytea[]) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp
as $$
declare
  v_nivel bytea[] := '{}';
  v_sig bytea[];
  i int;
begin
  if coalesce(array_length(p_hojas, 1), 0) = 0 then
    raise exception 'Un lote sin eventos no tiene raíz' using errcode = '22023';
  end if;
  for i in 1 .. array_length(p_hojas, 1) loop
    v_nivel := v_nivel || sha256('\x00'::bytea || p_hojas[i]);
  end loop;
  while array_length(v_nivel, 1) > 1 loop
    v_sig := '{}';
    i := 1;
    while i <= array_length(v_nivel, 1) loop
      if i < array_length(v_nivel, 1) then
        v_sig := v_sig || sha256('\x01'::bytea || v_nivel[i] || v_nivel[i + 1]);
      else
        v_sig := v_sig || v_nivel[i];
      end if;
      i := i + 2;
    end loop;
    v_nivel := v_sig;
  end loop;
  return v_nivel[1];
end
$$;

-- ---------------------------------------------------------------------------
-- Contenido del evento: validación y extracción en un solo sitio.
-- ---------------------------------------------------------------------------

create type ledger.campos_evento as (
  event_id uuid, origen text, device_id uuid, device_seq bigint, device_prev_hash text,
  worker_ref uuid, zona_id uuid, event_type text, schema_version int,
  t_wall timestamptz, t_mono bigint, boot_id uuid, time_quality_declarado text,
  metodo_declarado text, g_level_declarado smallint, attestation_declarado text, corrige_event_id uuid
);

create function ledger.es_uuid(p text) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select p ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' $$;

-- El contrato es cerrado. Solo se aceptan estas claves, con estos tipos. Los textos libres no
-- existen: los identificadores y códigos usan un alfabeto restringido, de modo que nombres,
-- notas o coordenadas no entran en un libro que no se puede borrar. La posición viaja como
-- compromiso (pos_commit) y los datos personales viven en core.trabajador_pii.
create function ledger.extraer(p_contenido text) returns ledger.campos_evento
language plpgsql stable set search_path = pg_catalog, pg_temp
as $$
declare
  j jsonb;
  r ledger.campos_evento;
  k text;
  v_origen text;
  v_permitidas constant text[] := array[
    'event_id', 'origen', 'device_id', 'device_seq', 'device_prev_hash', 'boot_id', 't_mono',
    'worker_ref', 'zona_id', 'event_type', 'schema_version', 't_wall', 'declared_time_quality',
    'declared_metodo', 'declared_g_level', 'declared_attestation_level', 'corrige_event_id', 'anchor_type', 'anchor_proof',
    'time_anchor_id', 'pos_commit', 'geocerca', 'precision_m', 'edad_s', 'trust_score',
    'trust_reasons', 'rules_version'];
  v_codigo constant text := '^[A-Za-z0-9_.:+/=-]{1,255}$';
begin
  if octet_length(convert_to(p_contenido, 'UTF8')) > 8192 then
    raise exception 'El contenido supera los 8192 bytes' using errcode = '22023';
  end if;
  begin
    j := p_contenido::jsonb;
  exception when others then
    raise exception 'El contenido no es JSON válido' using errcode = '22023';
  end;
  if jsonb_typeof(j) <> 'object' then
    raise exception 'El contenido debe ser un objeto JSON' using errcode = '22023';
  end if;
  -- Una clave repetida haría que las columnas y el texto guardado dijeran cosas distintas.
  if (select count(*) from json_object_keys(p_contenido::json)) <> (select count(*) from jsonb_object_keys(j)) then
    raise exception 'El contenido repite una clave' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(j) loop
    if k <> all (v_permitidas) then
      raise exception 'Clave no permitida en el contenido: %', left(k, 40) using errcode = '22023';
    end if;
  end loop;

  foreach k in array array['event_id', 'worker_ref'] loop
    if jsonb_typeof(j -> k) is distinct from 'string' or not ledger.es_uuid(j ->> k) then
      raise exception 'Campo % ausente o no es un identificador en minúsculas', k using errcode = '22023';
    end if;
  end loop;
  foreach k in array array['zona_id', 'corrige_event_id'] loop
    if j ? k and (jsonb_typeof(j -> k) is distinct from 'string' or not ledger.es_uuid(j ->> k)) then
      raise exception 'Campo % no es un identificador en minúsculas', k using errcode = '22023';
    end if;
  end loop;
  if jsonb_typeof(j -> 'event_type') is distinct from 'string' or (j ->> 'event_type') !~ '^[a-z][a-z0-9_.]{1,63}$' then
    raise exception 'event_type no es válido' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'declared_metodo') is distinct from 'string' or (j ->> 'declared_metodo') !~ '^[a-z][a-z0-9_.]{1,63}$' then
    raise exception 'metodo ausente o no válido' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'declared_g_level') is distinct from 'number' or (j ->> 'declared_g_level') !~ '^[0-5]$' then
    raise exception 'g_level debe ser un entero de 0 a 5' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'schema_version') is distinct from 'number' or (j ->> 'schema_version') !~ '^[1-9][0-9]{0,3}$' then
    raise exception 'schema_version debe ser un entero positivo' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 't_wall') is distinct from 'string'
     or (j ->> 't_wall') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' then
    raise exception 't_wall debe ser una fecha ISO 8601 con zona' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'declared_time_quality') is distinct from 'string'
     or (j ->> 'declared_time_quality') not in ('anclada', 'no_anclada', 'sospechosa') then
    raise exception 'time_quality no es válido' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'origen') is distinct from 'string' or (j ->> 'origen') not in ('aparato', 'servidor', 'tercero') then
    raise exception 'origen debe ser aparato, servidor o tercero' using errcode = '22023';
  end if;
  v_origen := j ->> 'origen';

  -- Los campos de aparato solo existen en eventos de aparato.
  if v_origen = 'aparato' then
    foreach k in array array['device_id', 'boot_id'] loop
      if jsonb_typeof(j -> k) is distinct from 'string' or not ledger.es_uuid(j ->> k) then
        raise exception 'Campo % ausente o no es un identificador en minúsculas', k using errcode = '22023';
      end if;
    end loop;
    if jsonb_typeof(j -> 'device_seq') is distinct from 'number' or (j ->> 'device_seq') !~ '^[1-9][0-9]{0,17}$' then
      raise exception 'device_seq debe ser un entero positivo' using errcode = '22023';
    end if;
    if jsonb_typeof(j -> 't_mono') is distinct from 'number' or (j ->> 't_mono') !~ '^[0-9]{1,18}$' then
      raise exception 't_mono debe ser un entero no negativo' using errcode = '22023';
    end if;
    if jsonb_typeof(j -> 'device_prev_hash') is distinct from 'string' or (j ->> 'device_prev_hash') !~ '^[0-9a-f]{64}$' then
      raise exception 'device_prev_hash debe ser un hash hexadecimal de 64 caracteres' using errcode = '22023';
    end if;
  elsif j ?| array['device_id', 'device_seq', 'device_prev_hash', 'boot_id', 't_mono'] then
    raise exception 'Un evento que no es de aparato no lleva campos de aparato' using errcode = '22023';
  end if;

  if j ? 'declared_attestation_level' and (jsonb_typeof(j -> 'declared_attestation_level') is distinct from 'string'
       or (j ->> 'declared_attestation_level') not in ('ninguna', 'plataforma', 'hardware')) then
    raise exception 'attestation_level no es válido' using errcode = '22023';
  end if;
  foreach k in array array['anchor_type', 'anchor_proof', 'time_anchor_id'] loop
    if j ? k and (jsonb_typeof(j -> k) is distinct from 'string' or (j ->> k) !~ v_codigo) then
      raise exception 'Campo % no es un código válido', k using errcode = '22023';
    end if;
  end loop;
  if j ? 'pos_commit' and (jsonb_typeof(j -> 'pos_commit') is distinct from 'string' or (j ->> 'pos_commit') !~ '^[0-9a-f]{64}$') then
    raise exception 'pos_commit debe ser un hash hexadecimal de 64 caracteres' using errcode = '22023';
  end if;
  if j ? 'geocerca' and (jsonb_typeof(j -> 'geocerca') is distinct from 'string'
       or (j ->> 'geocerca') not in ('dentro', 'fuera', 'desconocida')) then
    raise exception 'geocerca no es válida' using errcode = '22023';
  end if;
  foreach k in array array['precision_m', 'edad_s', 'trust_score', 'rules_version'] loop
    if j ? k and (jsonb_typeof(j -> k) is distinct from 'number' or (j ->> k) !~ '^[0-9]{1,9}$') then
      raise exception 'Campo % debe ser un entero no negativo', k using errcode = '22023';
    end if;
  end loop;
  if j ? 'trust_reasons' and (jsonb_typeof(j -> 'trust_reasons') is distinct from 'array'
       or jsonb_array_length(j -> 'trust_reasons') > 20
       or exists (select 1 from jsonb_array_elements(j -> 'trust_reasons') x
                   where jsonb_typeof(x) is distinct from 'string' or (x #>> '{}') !~ '^[a-z0-9_.]{1,64}$')) then
    raise exception 'trust_reasons debe ser una lista de hasta 20 códigos' using errcode = '22023';
  end if;

  r.event_id := (j ->> 'event_id')::uuid;
  r.origen := v_origen;
  r.device_id := (j ->> 'device_id')::uuid;
  r.device_seq := (j ->> 'device_seq')::bigint;
  r.device_prev_hash := j ->> 'device_prev_hash';
  r.worker_ref := (j ->> 'worker_ref')::uuid;
  r.zona_id := (j ->> 'zona_id')::uuid;
  r.event_type := j ->> 'event_type';
  r.schema_version := (j ->> 'schema_version')::int;
  begin
    r.t_wall := (j ->> 't_wall')::timestamptz;
  exception when others then
    raise exception 't_wall no es una fecha válida' using errcode = '22023';
  end;
  -- Cota de cordura: el servidor no corrige la hora declarada, pero rechaza lo absurdo.
  if r.t_wall < timestamptz '2020-01-01 00:00:00+00' or r.t_wall >= timestamptz '2100-01-01 00:00:00+00' then
    raise exception 't_wall fuera del rango admitido (2020 a 2099)' using errcode = '22023';
  end if;
  r.t_mono := (j ->> 't_mono')::bigint;
  r.boot_id := (j ->> 'boot_id')::uuid;
  r.time_quality_declarado := j ->> 'declared_time_quality';
  r.metodo_declarado := j ->> 'declared_metodo';
  r.g_level_declarado := (j ->> 'declared_g_level')::smallint;
  r.attestation_declarado := j ->> 'declared_attestation_level';
  r.corrige_event_id := (j ->> 'corrige_event_id')::uuid;
  return r;
end
$$;

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

-- Libro de eventos, particionado por mes de recepción. La clave primaria incluye la columna de
-- partición, de modo que la unicidad de event_id, de seq y de device_seq vive en evento_clave.
create table ledger.evento (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq bigint not null check (seq >= 1),
  t_received timestamptz not null,
  event_id uuid not null,
  origen text not null check (origen in ('aparato', 'servidor', 'tercero')),
  device_id uuid,
  device_seq bigint,
  device_prev_hash text,
  hash_dispositivo bytea not null check (octet_length(hash_dispositivo) = 32),
  estado_cadena_dispositivo text not null
    check (estado_cadena_dispositivo in ('continua', 'predecesor_ausente', 'rota', 'bifurcada', 'no_aplica')),
  worker_ref uuid not null,
  zona_id uuid,
  event_type text not null,
  schema_version int not null,
  t_wall timestamptz not null,
  t_mono bigint,
  boot_id uuid,
  time_quality_declarado text not null,
  metodo_declarado text not null,
  g_level_declarado smallint not null check (g_level_declarado between 0 and 5),
  attestation_declarado text check (attestation_declarado in ('ninguna', 'plataforma', 'hardware')),
  corrige_event_id uuid,
  registrado_por uuid,
  trabajador_estado text not null check (trabajador_estado in ('activo', 'baja', 'temporal_vigente', 'temporal_caducado')),
  contenido text not null,
  firma bytea check (octet_length(firma) <= 128),
  firma_alg text check (firma_alg in ('ecdsa-p256-sha256', 'ed25519')),
  firma_verificada boolean not null default false,
  prev_hash bytea not null check (octet_length(prev_hash) = 32),
  hash bytea not null check (octet_length(hash) = 32),
  hash_alg text not null default 'sha256-v1' check (hash_alg = 'sha256-v1'),
  primary key (tenant_id, seq, t_received),
  check ((origen = 'aparato') = (device_id is not null)),
  check ((origen = 'aparato') = (device_seq is not null)),
  check ((origen = 'aparato') = (device_prev_hash is not null)),
  check ((origen = 'aparato') = (estado_cadena_dispositivo <> 'no_aplica')),
  check ((firma is null) = (firma_alg is null)),
  check (not firma_verificada or firma is not null)
) partition by range (t_received);

create index evento_dispositivo_idx on ledger.evento (tenant_id, device_id, device_seq);
create index evento_trabajador_idx on ledger.evento (tenant_id, worker_ref, t_wall);

-- Índice de unicidad: un event_id, un seq y un device_seq por tenant y dispositivo, para siempre.
create table ledger.evento_clave (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  seq bigint not null,
  t_received timestamptz not null,
  device_id uuid,
  device_seq bigint,
  hash_dispositivo bytea not null,
  primary key (tenant_id, event_id),
  unique (tenant_id, seq),
  unique (tenant_id, seq)
);
create index evento_clave_dispositivo_idx on ledger.evento_clave (tenant_id, device_id, device_seq);

-- Lote sellado: raíz Merkle de un rango contiguo de eventos y enlace con el lote anterior.
create table ledger.lote (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq_desde bigint not null check (seq_desde >= 1),
  seq_hasta bigint not null check (seq_hasta >= seq_desde),
  n_eventos bigint not null check (n_eventos = seq_hasta - seq_desde + 1),
  raiz bytea not null check (octet_length(raiz) = 32),
  raiz_anterior bytea not null check (octet_length(raiz_anterior) = 32),
  hash_alg text not null default 'sha256-merkle-v1' check (hash_alg = 'sha256-merkle-v1'),
  creado_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, seq_hasta),
  unique (tenant_id, seq_desde)
);

-- Sello de una autoridad externa (RFC 3161) sobre la raíz de un lote. Un lote sin sello está
-- pendiente y se reintenta, sin bloquear el fichaje. El cliente de sellado llega en 1.2b y
-- entonces esta tabla guardará también la raíz que cubre el token.
create table ledger.sello (
  tenant_id uuid not null,
  seq_hasta bigint not null,
  autoridad text not null check (length(btrim(autoridad)) > 0),
  token bytea not null,
  registrado_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, seq_hasta, autoridad),
  foreign key (tenant_id, seq_hasta) references ledger.lote (tenant_id, seq_hasta) on delete restrict
);

-- Cabecera de la cadena publicada fuera del libro. La copia que importa es la que se guarda
-- en otro proveedor: esta tabla es el registro de lo publicado.
create table ledger.cabecera_externa (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq bigint not null check (seq >= 0),
  hash bytea not null check (octet_length(hash) = 32),
  destino text not null check (length(btrim(destino)) > 0),
  registrada_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, seq, destino)
);

-- Punto de control para la retención: al retirar eventos antiguos de un tenant (archivo y
-- borrado por un procedimiento privilegiado de la subetapa 1.8) el verificador arranca desde
-- el hash y la raíz de lote guardados aquí. Solo se crea sobre el final de un lote.
create table ledger.punto_control (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq bigint not null check (seq >= 1),
  hash bytea not null check (octet_length(hash) = 32),
  raiz_lote bytea not null check (octet_length(raiz_lote) = 32),
  creado_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, seq)
);

-- Resultado de la última verificación pedida por un administrador, para no repetir un cálculo
-- caro cada vez.
create table ledger.verificacion (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  calculada_en timestamptz not null,
  solicitada_por uuid,
  resultado jsonb not null,
  primary key (tenant_id, calculada_en)
);

-- Registro inmutable de las acciones de administración, con cadena propia por tenant.
create table ledger.auditoria_admin (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq bigint not null check (seq >= 1),
  registrado_en timestamptz not null,
  actor uuid,
  accion text not null check (length(btrim(accion)) > 0),
  objeto text not null,
  antes text,
  despues text,
  prev_hash bytea not null check (octet_length(prev_hash) = 32),
  hash bytea not null check (octet_length(hash) = 32),
  primary key (tenant_id, seq)
);

-- Para el límite de rechazos por usuario (core.registro_seguridad es de la subetapa 1.1).
create index registro_seguridad_ritmo_idx on core.registro_seguridad (tenant_id, tipo, creado_en);

-- ---------------------------------------------------------------------------
-- Inmutabilidad: disparadores y permisos
-- ---------------------------------------------------------------------------

create function ledger.rechazar_modificacion() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  raise exception 'La tabla % es de solo inserción', tg_table_name using errcode = '42501';
end
$$;

create trigger solo_insercion_fila before update or delete on ledger.evento
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on ledger.evento
  for each statement execute function ledger.rechazar_modificacion();

do $$
declare t text;
begin
  foreach t in array array['evento_clave', 'lote', 'sello', 'cabecera_externa', 'punto_control',
                           'verificacion', 'auditoria_admin'] loop
    execute format('create trigger solo_insercion_fila before update or delete on ledger.%I
                    for each row execute function ledger.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on ledger.%I
                    for each statement execute function ledger.rechazar_modificacion()', t);
  end loop;
end $$;

-- Las particiones heredan el disparador de fila. El de vaciado se crea en cada una, porque
-- TRUNCATE sobre una partición no dispara el de la tabla padre. Dos sesiones que crean la misma
-- partición a la vez se resuelven por el error de tabla duplicada, sin bloqueos que un usuario
-- pudiera retener.
create function ledger.asegurar_particion(p_ts timestamptz) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ini timestamptz := date_trunc('month', p_ts at time zone 'UTC') at time zone 'UTC';
  v_fin timestamptz := v_ini + interval '1 month';
  v_nombre text := 'evento_' || to_char(v_ini at time zone 'UTC', 'YYYYMM');
begin
  if to_regclass('ledger.' || v_nombre) is not null then
    return v_nombre;
  end if;
  begin
    execute format('create table ledger.%I partition of ledger.evento for values from (%L) to (%L)',
                   v_nombre, v_ini, v_fin);
    execute format('create trigger solo_insercion_vaciado before truncate on ledger.%I
                    for each statement execute function ledger.rechazar_modificacion()', v_nombre);
    execute format('alter table ledger.%I enable row level security', v_nombre);
    execute format('revoke all on ledger.%I from public, anon, authenticated, service_role', v_nombre);
  exception when duplicate_table then
    null;
  end;
  return v_nombre;
end
$$;

-- Particiones de los próximos tres años. La ingestión crea la que falte.
select ledger.asegurar_particion(make_timestamptz(2026, 11, 1, 0, 0, 0, 'UTC') + (n || ' months')::interval)
  from generate_series(0, 36) n;

alter table ledger.evento enable row level security;
alter table ledger.evento_clave enable row level security;
alter table ledger.lote enable row level security;
alter table ledger.sello enable row level security;
alter table ledger.cabecera_externa enable row level security;
alter table ledger.punto_control enable row level security;
alter table ledger.verificacion enable row level security;
alter table ledger.auditoria_admin enable row level security;

-- Sin ninguna política y sin ningún permiso para la API: solo las funciones del propietario.
revoke all on all tables in schema ledger from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Bloqueo por tenant, rechazos y cadena de auditoría de administración
-- ---------------------------------------------------------------------------

-- Serializa la escritura de las cadenas de un tenant con un bloqueo de fila que ningún rol de la
-- API puede alcanzar. FOR NO KEY UPDATE no estorba a las claves foráneas que apuntan al tenant.
create function ledger.bloquear_tenant(p_tenant uuid) returns void
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  perform 1 from core.tenant t where t.id = p_tenant for no key update;
  if not found then
    raise exception 'El cliente no existe' using errcode = '23503';
  end if;
end
$$;

-- Rechazo registrado con autor y con tope por hora, para que repetir un envío malo no llene el
-- registro de seguridad.
create function ledger.registrar_rechazo(p_tenant uuid, p_tipo text, p_detalle jsonb, p_actor uuid) returns void
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if (select count(*) from core.registro_seguridad r
       where r.tenant_id = p_tenant and r.tipo = p_tipo and r.creado_en > now() - interval '1 hour'
         and (r.detalle ->> 'actor') is not distinct from p_actor::text) < 100 then
    insert into core.registro_seguridad (tenant_id, tipo, detalle)
    values (p_tenant, p_tipo, p_detalle || jsonb_build_object('actor', p_actor));
  end if;
end
$$;

create function ledger.hash_auditoria(
  p_tenant uuid, p_seq bigint, p_prev bytea, p_registrado timestamptz, p_actor uuid,
  p_accion text, p_objeto text, p_antes text, p_despues text
) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(
    convert_to('KANTEN-AUDIT-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(p_tenant) || int8send(p_seq) || p_prev || ledger.micros(p_registrado)
    || ledger.opt_uuid(p_actor)
    || ledger.campo(p_accion) || ledger.campo(p_objeto) || ledger.campo(p_antes) || ledger.campo(p_despues))
$$;

-- Interna: no la ejecuta ningún rol de la API.
create function ledger.registrar_auditoria(
  p_tenant uuid, p_actor uuid, p_accion text, p_objeto text, p_antes text, p_despues text
) returns bigint
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_seq bigint;
  v_prev bytea;
  v_t timestamptz := clock_timestamp();
begin
  perform ledger.bloquear_tenant(p_tenant);
  select a.seq, a.hash into v_seq, v_prev
    from ledger.auditoria_admin a where a.tenant_id = p_tenant order by a.seq desc limit 1;
  if v_seq is null then
    v_seq := 0;
    v_prev := ledger.genesis(p_tenant);
  end if;
  v_seq := v_seq + 1;
  insert into ledger.auditoria_admin (tenant_id, seq, registrado_en, actor, accion, objeto, antes, despues, prev_hash, hash)
  values (p_tenant, v_seq, v_t, p_actor, p_accion, p_objeto, p_antes, p_despues, v_prev,
          ledger.hash_auditoria(p_tenant, v_seq, v_prev, v_t, p_actor, p_accion, p_objeto, p_antes, p_despues));
  return v_seq;
end
$$;

-- Seudónimo del autor. El libro y la auditoría no guardan la cuenta (auth.users) en claro junto
-- al seudónimo del trabajador: guardan un seudónimo derivado con una clave por cliente y cuenta.
-- Destruir esa clave (secure.clave_autor) deja los eventos sin enlace posible con la persona
-- y sin tocar el hash. El valor es SHA-256(clave de 32 bytes || cuenta): con entradas de
-- longitud fija no hay extensión de mensaje, y quien no tiene la clave no puede revertirlo.
create table secure.clave_autor (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  user_id uuid not null,
  clave bytea not null check (octet_length(clave) = 32),
  creada_en timestamptz not null default now(),
  primary key (tenant_id, user_id)
);
alter table secure.clave_autor enable row level security;

create function ledger.seudonimo_autor(p_tenant uuid, p_user uuid, p_crear boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_clave bytea;
begin
  if p_tenant is null or p_user is null then
    return null;
  end if;
  select k.clave into v_clave from secure.clave_autor k where k.tenant_id = p_tenant and k.user_id = p_user;
  if v_clave is null then
    if not p_crear then
      return null;
    end if;
    insert into secure.clave_autor (tenant_id, user_id, clave)
    values (p_tenant, p_user, sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')))
    on conflict (tenant_id, user_id) do nothing;
    select k.clave into v_clave from secure.clave_autor k where k.tenant_id = p_tenant and k.user_id = p_user;
  end if;
  return substr(encode(sha256(v_clave || ledger.uuid_bytes(p_user)), 'hex'), 1, 32)::uuid;
end
$$;

-- Disparador de auditoría para las tablas privilegiadas de core. No se engancha a
-- trabajador_pii: guardaría datos personales en una tabla que no se puede borrar. Un cambio
-- dentro del mismo tenant se anota una vez, con antes y después. Si cambia el tenant, cada
-- cadena recibe su propio registro.
create function ledger.auditar_core() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_antes text;
  v_despues text;
begin
  -- Solo se guardan las columnas que cada disparador declara: una columna nueva con datos
  -- personales no entra sola en una tabla que no se puede borrar.
  if tg_op <> 'INSERT' then
    select jsonb_object_agg(e.key, e.value)::text into v_antes from jsonb_each(to_jsonb(old)) e where e.key = any (tg_argv);
  end if;
  if tg_op <> 'DELETE' then
    select jsonb_object_agg(e.key, e.value)::text into v_despues from jsonb_each(to_jsonb(new)) e where e.key = any (tg_argv);
  end if;
  -- La cuenta que autoriza a un operario a escribir por un trabajador, y la cuenta de cada rol,
  -- es lo que más importa auditar. Se guarda su seudónimo (ledger.seudonimo_autor), nunca el
  -- identificador de la cuenta ni un hash sin clave, que se revierte con la lista de usuarios.
  if tg_table_name in ('trabajador', 'rol_usuario') then
    if tg_op <> 'INSERT' then
      v_antes := (coalesce(v_antes, '{}')::jsonb || jsonb_build_object('cuenta', ledger.seudonimo_autor(old.tenant_id, old.user_id)))::text;
    end if;
    if tg_op <> 'DELETE' then
      v_despues := (coalesce(v_despues, '{}')::jsonb || jsonb_build_object('cuenta', ledger.seudonimo_autor(new.tenant_id, new.user_id)))::text;
    end if;
  end if;
  -- Un superadministrador de plataforma no tiene tenant: sus altas no entran en una cadena de
  -- cliente. Queda como hueco conocido del informe de la subetapa.
  if tg_op <> 'INSERT' and old.tenant_id is not null then
    perform ledger.registrar_auditoria(old.tenant_id, ledger.seudonimo_autor(old.tenant_id, auth.uid()), lower(tg_op),
      tg_table_schema || '.' || tg_table_name, v_antes, v_despues);
  end if;
  if tg_op <> 'DELETE' and new.tenant_id is not null
     and (tg_op = 'INSERT' or new.tenant_id is distinct from old.tenant_id) then
    perform ledger.registrar_auditoria(new.tenant_id, ledger.seudonimo_autor(new.tenant_id, auth.uid()), lower(tg_op),
      tg_table_schema || '.' || tg_table_name, v_antes, v_despues);
  end if;
  return null;
end
$$;

create trigger auditar after insert or update or delete on core.rol_usuario
  for each row execute function ledger.auditar_core('tenant_id', 'rol', 'sedes');
create trigger auditar after insert or update or delete on core.modulo_tenant
  for each row execute function ledger.auditar_core('tenant_id', 'modulo', 'activo');
create trigger auditar after insert or update or delete on core.trabajador
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'sede_id', 'estado', 'caduca_en');
create trigger auditar after insert or update or delete on core.sede
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'zona_horaria');
create trigger auditar after insert or update or delete on core.zona
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'sede_id');

-- El seudónimo de un trabajador y su cliente no cambian nunca: cambiarlos dejaría huérfanos sus
-- eventos o los entregaría a otro trabajador.
create function ledger.proteger_trabajador() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if new.worker_ref is distinct from old.worker_ref or new.tenant_id is distinct from old.tenant_id then
    raise exception 'worker_ref y tenant_id de un trabajador no se modifican' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger_trabajador before update on core.trabajador
  for each row execute function ledger.proteger_trabajador();

-- Un trabajador con eventos en el libro no se borra: se da de baja. El borrado de sus datos
-- personales se hace destruyendo su clave, no la fila de seudónimo.
create function ledger.impedir_borrado_con_eventos() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if exists (select 1 from ledger.evento e where e.tenant_id = old.tenant_id and e.worker_ref = old.worker_ref) then
    raise exception 'El trabajador tiene eventos en el libro: use la baja lógica' using errcode = '23503';
  end if;
  return old;
end
$$;
create trigger impedir_borrado_con_eventos before delete on core.trabajador
  for each row execute function ledger.impedir_borrado_con_eventos();

-- ---------------------------------------------------------------------------
-- Ingestión
-- ---------------------------------------------------------------------------

-- Interna. La llaman la función de la API de abajo y, desde 1.3, la de dispositivos y las
-- funciones del servidor que generan eventos propios. Recibe el tenant ya resuelto por quien la
-- llama y no lo lee de ningún dato del cliente.
create function ledger.ingerir(
  p_tenant uuid, p_contenido text, p_firma bytea, p_firma_alg text, p_firma_verificada boolean,
  p_actor uuid default null
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c ledger.campos_evento;
  w core.trabajador%rowtype;
  v_hd bytea;
  v_t timestamptz;
  v_clave ledger.evento_clave%rowtype;
  v_anterior text;
  v_estado text;
  v_test text;
  v_cw uuid;
  v_seq bigint;
  v_prev bytea;
  v_hash bytea;
begin
  c := ledger.extraer(p_contenido);
  if p_firma is not null and (octet_length(p_firma) > 128 or p_firma_alg is null
       or p_firma_alg not in ('ecdsa-p256-sha256', 'ed25519')) then
    raise exception 'Firma o algoritmo no válidos' using errcode = '22023';
  end if;
  if p_firma is null and (p_firma_alg is not null or coalesce(p_firma_verificada, false)) then
    raise exception 'Hay metadatos de firma sin firma' using errcode = '22023';
  end if;
  v_hd := ledger.hash_dispositivo(p_contenido);

  -- Serializa la inserción del tenant: la secuencia no tiene huecos ni repetidos.
  perform ledger.bloquear_tenant(p_tenant);

  -- Idempotencia, antes de las comprobaciones que dependen de estado que puede cambiar (sede,
  -- zona, cuenta): un reintento de un evento ya guardado no puede dar un error definitivo.
  -- Antes: el mismo event_id con el mismo contenido (aunque se reserialice) devuelve el
  -- mismo resultado y no escribe nada. Con otro contenido es un intento sospechoso.
  select * into v_clave from ledger.evento_clave k where k.tenant_id = p_tenant and k.event_id = c.event_id;
  if found then
    select e.contenido into v_anterior from ledger.evento e
     where e.tenant_id = p_tenant and e.seq = v_clave.seq and e.t_received = v_clave.t_received;
    if v_clave.hash_dispositivo = v_hd or v_anterior::jsonb = p_contenido::jsonb then
      return jsonb_build_object('estado', 'duplicado', 'seq', v_clave.seq);
    end if;
    perform ledger.registrar_rechazo(p_tenant, 'evento_repetido_distinto',
      jsonb_build_object('event_id', c.event_id, 'seq', v_clave.seq), p_actor);
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'evento_repetido_distinto');
  end if;

  select * into w from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = c.worker_ref;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  -- Un evento sin red puede llegar después de la baja del trabajador, y rechazarlo perdería
  -- evidencia. Se acepta y se marca el estado del trabajador al llegar. Las reglas de
  -- jornada de la subetapa 1.5 deciden qué hacer con él.
  v_test := case when w.estado = 'baja' then 'baja'
                 when w.estado = 'temporal' and w.caduca_en <= clock_timestamp() then 'temporal_caducado'
                 when w.estado = 'temporal' then 'temporal_vigente'
                 else 'activo' end;
  if c.zona_id is not null and not exists (
       select 1 from core.zona z where z.tenant_id = p_tenant and z.id = c.zona_id
          and (w.sede_id is null or z.sede_id = w.sede_id)) then
    raise exception 'La zona no pertenece al cliente o a la sede del trabajador' using errcode = '42501';
  end if;
  if c.corrige_event_id is not null then
    select e.worker_ref into v_cw
      from ledger.evento_clave k
      join ledger.evento e on e.tenant_id = k.tenant_id and e.seq = k.seq and e.t_received = k.t_received
     where k.tenant_id = p_tenant and k.event_id = c.corrige_event_id;
    if not found then
      raise exception 'El evento corregido no existe en el cliente' using errcode = '22023';
    elsif v_cw <> c.worker_ref then
      raise exception 'Una corrección debe ser del mismo trabajador que el evento corregido' using errcode = '22023';
    end if;
  end if;

  if c.origen = 'aparato' then
    -- Bifurcación: otro evento ya ocupa esa posición en la cadena del dispositivo. No se descarta
    -- ninguno, porque un dispositivo no verificado puede ocupar la posición de otro y borrar así
    -- la evidencia legítima. Ambos quedan guardados, marcados, y la firma de la 1.3 decide.
    if exists (select 1 from ledger.evento_clave k
                where k.tenant_id = p_tenant and k.device_id = c.device_id and k.device_seq = c.device_seq) then
      v_estado := 'bifurcada';
      perform ledger.registrar_rechazo(p_tenant, 'bifurcacion_cadena_dispositivo',
        jsonb_build_object('device_id', c.device_id, 'device_seq', c.device_seq, 'event_id', c.event_id), p_actor);
    else
      -- Continuidad de la cadena del dispositivo. Un evento sin red puede llegar antes que su
      -- predecesor: se marca y el verificador lo resuelve con los datos completos.
      if c.device_seq = 1 then
        v_estado := case when c.device_prev_hash = repeat('0', 64) then 'continua' else 'rota' end;
      elsif exists (select 1 from ledger.evento_clave k
                     where k.tenant_id = p_tenant and k.device_id = c.device_id and k.device_seq = c.device_seq - 1
                       and encode(k.hash_dispositivo, 'hex') = c.device_prev_hash) then
        v_estado := 'continua';
      elsif exists (select 1 from ledger.evento_clave k
                     where k.tenant_id = p_tenant and k.device_id = c.device_id and k.device_seq = c.device_seq - 1) then
        v_estado := 'rota';
      else
        v_estado := 'predecesor_ausente';
      end if;
      -- Si el sucesor ya llegó y ninguno encadena con este evento, la cadena está rota.
      if exists (select 1 from ledger.evento e where e.tenant_id = p_tenant and e.device_id = c.device_id
                  and e.device_seq = c.device_seq + 1)
         and not exists (select 1 from ledger.evento e where e.tenant_id = p_tenant and e.device_id = c.device_id
                          and e.device_seq = c.device_seq + 1 and e.device_prev_hash = encode(v_hd, 'hex')) then
        v_estado := 'rota';
      end if;
    end if;
  else
    v_estado := 'no_aplica';
  end if;

  select e.seq, e.hash into v_seq, v_prev
    from ledger.evento e where e.tenant_id = p_tenant order by e.seq desc limit 1;
  if v_seq is null then
    -- Tras retirar eventos antiguos el último punto de control es la cabeza.
    select pc.seq, pc.hash into v_seq, v_prev
      from ledger.punto_control pc where pc.tenant_id = p_tenant order by pc.seq desc limit 1;
  end if;
  if v_seq is null then
    v_seq := 0;
    v_prev := ledger.genesis(p_tenant);
  end if;
  v_seq := v_seq + 1;
  v_t := clock_timestamp();
  perform ledger.asegurar_particion(v_t);
  v_hash := ledger.hash_evento(p_tenant, v_seq, v_prev, v_t, p_actor, v_test, v_estado,
                               p_firma, p_firma_alg, coalesce(p_firma_verificada, false), p_contenido);

  insert into ledger.evento (tenant_id, seq, t_received, event_id, origen, device_id, device_seq, device_prev_hash,
    hash_dispositivo, estado_cadena_dispositivo, worker_ref, zona_id, event_type, schema_version, t_wall, t_mono,
    boot_id, time_quality_declarado, metodo_declarado, g_level_declarado, attestation_declarado, corrige_event_id, registrado_por, trabajador_estado,
    contenido, firma, firma_alg, firma_verificada, prev_hash, hash)
  values (p_tenant, v_seq, v_t, c.event_id, c.origen, c.device_id, c.device_seq, c.device_prev_hash,
    v_hd, v_estado, c.worker_ref, c.zona_id, c.event_type, c.schema_version, c.t_wall, c.t_mono,
    c.boot_id, c.time_quality_declarado, c.metodo_declarado, c.g_level_declarado, c.attestation_declarado, c.corrige_event_id, p_actor, v_test,
    p_contenido, p_firma, p_firma_alg, coalesce(p_firma_verificada, false), v_prev, v_hash);
  insert into ledger.evento_clave (tenant_id, event_id, seq, t_received, device_id, device_seq, hash_dispositivo)
  values (p_tenant, c.event_id, v_seq, v_t, c.device_id, c.device_seq, v_hd);

  return jsonb_build_object('estado', 'creado', 'seq', v_seq, 'hash', encode(v_hash, 'hex'),
                            'cadena_dispositivo', v_estado, 'trabajador', v_test);
end
$$;

-- API: el tenant sale del claim firmado y nunca de un dato de la petición. Por esta vía solo se
-- registran eventos de aparato: los de servidor y de terceros los generan funciones internas.
create function ledger.ingerir_evento(p_contenido text, p_firma bytea default null, p_firma_alg text default null)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_rol core.rol := app.current_rol();
  c ledger.campos_evento;
  w core.trabajador%rowtype;
  v_sedes uuid[];
  v_dup bigint;
begin
  if v_tenant is null or v_rol is null or v_rol = 'superadmin' then
    raise exception 'Sin permiso para registrar eventos' using errcode = '42501';
  end if;
  -- El claim puede estar vigente después de perder el rol (dura lo que el token). Para escribir en
  -- el libro se confirma contra la tabla de roles, y las sedes del supervisor salen de ella.
  select r.sedes into v_sedes from core.rol_usuario r
   where r.user_id = auth.uid() and r.tenant_id = v_tenant and r.rol = v_rol;
  if not found then
    raise exception 'El rol del usuario ya no está vigente' using errcode = '42501';
  end if;
  c := ledger.extraer(p_contenido);
  if c.origen <> 'aparato' then
    raise exception 'Por esta vía solo se registran eventos de aparato' using errcode = '42501';
  end if;
  -- Reintento de un evento propio ya guardado: se contesta duplicado aunque el ámbito haya
  -- cambiado desde entonces. Solo a quien lo registró y con el mismo contenido.
  select k.seq into v_dup from ledger.evento_clave k
    join ledger.evento e on e.tenant_id = k.tenant_id and e.seq = k.seq and e.t_received = k.t_received
   where k.tenant_id = v_tenant and k.event_id = c.event_id and e.registrado_por = ledger.seudonimo_autor(v_tenant, auth.uid(), false)
     and (k.hash_dispositivo = ledger.hash_dispositivo(p_contenido) or e.contenido::jsonb = p_contenido::jsonb);
  if found then
    return jsonb_build_object('estado', 'duplicado', 'seq', v_dup);
  end if;
  select * into w from core.trabajador t where t.tenant_id = v_tenant and t.worker_ref = c.worker_ref;
  if found then
    if v_rol = 'operario' and w.user_id is distinct from auth.uid() then
      raise exception 'Un operario solo registra eventos propios' using errcode = '42501';
    elsif v_rol = 'supervisor' and not coalesce(w.sede_id = any (v_sedes), false) then
      raise exception 'El trabajador está fuera del ámbito del supervisor' using errcode = '42501';
    end if;
  end if;
  return ledger.ingerir(v_tenant, p_contenido, p_firma, p_firma_alg, false, ledger.seudonimo_autor(v_tenant, auth.uid()));
end
$$;

-- Lectura: supervisores, dispatchers y administradores ven los eventos de su cliente (el
-- supervisor, solo los de sus sedes) y el operario solo los suyos. Un evento cuyo trabajador ya
-- no existe sigue siendo visible para dispatcher y administrador.
create function ledger.leer_eventos(p_desde bigint default 1, p_limite int default 100)
returns table (seq bigint, event_id uuid, origen text, worker_ref uuid, event_type text, metodo_declarado text,
               g_level_declarado smallint, t_wall timestamptz, t_received timestamptz, time_quality_declarado text,
               cadena_dispositivo text, trabajador_estado text, firma_verificada boolean, hash text,
               contenido text)
language plpgsql security definer stable set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_rol core.rol := app.current_rol();
  v_sedes uuid[];
begin
  if v_tenant is null or v_rol is null or v_rol = 'superadmin' then
    raise exception 'Sin permiso para leer eventos' using errcode = '42501';
  end if;
  select r.sedes into v_sedes from core.rol_usuario r
   where r.user_id = auth.uid() and r.tenant_id = v_tenant and r.rol = v_rol;
  if not found then
    raise exception 'El rol del usuario ya no está vigente' using errcode = '42501';
  end if;
  return query
    select e.seq, e.event_id, e.origen, e.worker_ref, e.event_type, e.metodo_declarado, e.g_level_declarado, e.t_wall,
           e.t_received, e.time_quality_declarado, e.estado_cadena_dispositivo, e.trabajador_estado,
           e.firma_verificada, encode(e.hash, 'hex'), e.contenido
      from ledger.evento e
      left join core.trabajador w on w.tenant_id = e.tenant_id and w.worker_ref = e.worker_ref
     where e.tenant_id = v_tenant and e.seq >= p_desde
       and (v_rol in ('dispatcher', 'admin_tenant')
            or (v_rol = 'supervisor' and w.sede_id = any (v_sedes))
            or (v_rol = 'operario' and w.user_id = auth.uid()))
     order by e.seq
     limit least(greatest(p_limite, 1), 1000);
end
$$;

-- ---------------------------------------------------------------------------
-- Lotes, puntos de control, cabeceras y verificador (internas)
-- ---------------------------------------------------------------------------

create function ledger.sellar_lote(p_tenant uuid, p_max int default 100000) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_desde bigint;
  v_hasta bigint;
  v_prev bytea;
  v_hojas bytea[];
  v_raiz bytea;
begin
  perform ledger.bloquear_tenant(p_tenant);
  select l.seq_hasta + 1, l.raiz into v_desde, v_prev
    from ledger.lote l where l.tenant_id = p_tenant order by l.seq_hasta desc limit 1;
  if v_desde is null then
    select pc.seq + 1, pc.raiz_lote into v_desde, v_prev
      from ledger.punto_control pc where pc.tenant_id = p_tenant order by pc.seq desc limit 1;
  end if;
  if v_desde is null then
    v_desde := 1;
    v_prev := ledger.genesis(p_tenant);
  end if;
  select array_agg(e.hash order by e.seq), max(e.seq) into v_hojas, v_hasta
    from (select e2.seq, e2.hash from ledger.evento e2
           where e2.tenant_id = p_tenant and e2.seq >= v_desde order by e2.seq limit p_max) e;
  if v_hojas is null then
    return null;
  end if;
  v_raiz := ledger.raiz_merkle(v_hojas);
  insert into ledger.lote (tenant_id, seq_desde, seq_hasta, n_eventos, raiz, raiz_anterior)
  values (p_tenant, v_desde, v_hasta, v_hasta - v_desde + 1, v_raiz, v_prev);
  return jsonb_build_object('seq_desde', v_desde, 'seq_hasta', v_hasta, 'raiz', encode(v_raiz, 'hex'));
end
$$;

-- Registra el hash del evento y la raíz del lote en p_seq, que debe ser el final de un lote.
create function ledger.crear_punto_control(p_tenant uuid, p_seq bigint) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_hash bytea;
  v_raiz bytea;
begin
  perform ledger.bloquear_tenant(p_tenant);
  select l.raiz into v_raiz from ledger.lote l where l.tenant_id = p_tenant and l.seq_hasta = p_seq;
  if not found then
    raise exception 'El punto de control debe coincidir con el final de un lote' using errcode = '22023';
  end if;
  select e.hash into v_hash from ledger.evento e where e.tenant_id = p_tenant and e.seq = p_seq;
  if v_hash is null then
    raise exception 'El evento del punto de control no existe' using errcode = '22023';
  end if;
  insert into ledger.punto_control (tenant_id, seq, hash, raiz_lote) values (p_tenant, p_seq, v_hash, v_raiz)
    on conflict do nothing;
  return jsonb_build_object('seq', p_seq, 'hash', encode(v_hash, 'hex'), 'raiz_lote', encode(v_raiz, 'hex'));
end
$$;

-- Publicar dos veces la misma cabecera en el mismo destino no es un error: un trabajo
-- programado sin eventos nuevos debe poder repetirse.
create function ledger.publicar_cabecera(p_tenant uuid, p_destino text, p_seq bigint default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_seq bigint;
  v_hash bytea;
begin
  perform ledger.bloquear_tenant(p_tenant);
  -- Con p_seq se publica la cabecera de un evento concreto, que es lo que se hace con el punto
  -- de control antes de retirar eventos antiguos.
  select e.seq, e.hash into v_seq, v_hash
    from ledger.evento e where e.tenant_id = p_tenant and (p_seq is null or e.seq = p_seq)
   order by e.seq desc limit 1;
  if v_seq is null and p_seq is not null then
    raise exception 'No existe un evento con esa secuencia' using errcode = '22023';
  end if;
  if v_seq is null then
    select pc.seq, pc.hash into v_seq, v_hash
      from ledger.punto_control pc where pc.tenant_id = p_tenant order by pc.seq desc limit 1;
  end if;
  if v_seq is null then
    v_seq := 0;
    v_hash := ledger.genesis(p_tenant);
  end if;
  insert into ledger.cabecera_externa (tenant_id, seq, hash, destino) values (p_tenant, v_seq, v_hash, p_destino)
    on conflict do nothing;
  return jsonb_build_object('tenant_id', p_tenant, 'seq', v_seq, 'hash', encode(v_hash, 'hex'));
end
$$;

-- Respaldo de un punto de control: una cabecera aportada desde fuera (fuerte), o una cabecera de
-- la propia base registrada ANTES de crear el punto (débil, porque ambas viven en la misma base).
create function ledger.respaldo_punto_control(p_tenant uuid, p_seq bigint, p_hash bytea, p_creado timestamptz, p_externas jsonb)
returns text
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select case
    when exists (select 1 from jsonb_array_elements(coalesce(p_externas, '[]'::jsonb)) j
                  where (j.value ->> 'seq')::bigint = p_seq and decode(j.value ->> 'hash', 'hex') = p_hash)
      then 'cabecera_externa_aportada'
    when exists (select 1 from ledger.cabecera_externa ce
                  where ce.tenant_id = p_tenant and ce.seq = p_seq and ce.hash = p_hash and ce.registrada_en <= p_creado)
      then 'cabecera_en_la_base'
    else 'ninguna' end
$$;

-- Anota una discrepancia en la lista, con tope de 50 entradas.
create function ledger.anotar(p_lista jsonb, p_seq bigint, p_motivo text, p_extra jsonb default '{}'::jsonb) returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select case when jsonb_array_length(p_lista) >= 50 then p_lista
              else p_lista || (jsonb_build_object('seq', p_seq, 'motivo', p_motivo) || p_extra) end
$$;

-- Recalcula la cadena desde cero y la contrasta con lotes, puntos de control y cabeceras.
-- p_externas es una lista [{"seq": n, "hash": "hex"}] guardada fuera de la base, que es la
-- comparación que importa cuando quien manipula tiene acceso de propietario. Todo se acota al
-- mayor seq visible al empezar, de modo que una carga concurrente no produce falsas discrepancias.
create function ledger.verificar_cadena(p_tenant uuid, p_externas jsonb default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ini timestamptz := clock_timestamp();
  v_tope bigint;
  v_min bigint;
  e record;
  l record;
  cp ledger.punto_control%rowtype;
  x record;
  c ledger.campos_evento;
  v_esp bigint := 1;
  v_prev bytea := ledger.genesis(p_tenant);
  v_raiz_ant bytea := ledger.genesis(p_tenant);
  v_ult_lote bigint := 0;
  v_n bigint := 0;
  v_ult_seq bigint := 0;
  v_ult_hash bytea := ledger.genesis(p_tenant);
  v_disc jsonb := '[]'::jsonb;
  v_ndisc int := 0;
  v_primera jsonb := null;
  v_hojas bytea[];
  v_lotes int := 0;
  v_cab int := 0;
  v_cab_nv int := 0;
  v_hash_ext bytea;
  v_alertas jsonb;
  v_motivo text;
  v_respaldo text := null;
  v_floor bigint;
  v_maxext bigint;
begin
  -- Entradas externas mal formadas se rechazan: un fichero truncado no puede contar como bueno.
  if p_externas is not null then
    if jsonb_typeof(p_externas) <> 'array' then
      raise exception 'Las cabeceras externas deben ser una lista' using errcode = '22023';
    end if;
    for x in select j.value from jsonb_array_elements(p_externas) j loop
      if jsonb_typeof(x.value) <> 'object' or jsonb_typeof(x.value -> 'seq') is distinct from 'number'
         or (x.value ->> 'seq') !~ '^[0-9]{1,18}$' or jsonb_typeof(x.value -> 'hash') is distinct from 'string'
         or (x.value ->> 'hash') !~ '^[0-9a-f]{64}$' then
        raise exception 'Cabecera externa mal formada: se necesitan seq y hash de 64 hexadecimales' using errcode = '22023';
      end if;
    end loop;
  end if;

  select coalesce(max(ev.seq), 0), min(ev.seq) into v_tope, v_min from ledger.evento ev where ev.tenant_id = p_tenant;

  -- Con eventos retirados, la verificación arranca en el punto de control anterior al primero.
  if v_min is not null and v_min > 1 then
    select * into cp from ledger.punto_control pc where pc.tenant_id = p_tenant and pc.seq = v_min - 1;
    if not found then
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, v_min, 'inicio_sin_punto_de_control');
      v_primera := jsonb_build_object('seq', v_min, 'motivo', 'inicio_sin_punto_de_control');
    else
      v_prev := cp.hash;
      v_raiz_ant := cp.raiz_lote;
      v_ult_lote := cp.seq;
      -- Retirar el principio con un punto de control propio es indistinguible de borrar el
      -- principio, salvo que una cabecera publicada antes respalde ese punto.
      v_respaldo := ledger.respaldo_punto_control(p_tenant, cp.seq, cp.hash, cp.creado_en, p_externas);
      if v_respaldo = 'ninguna' then
        v_ndisc := v_ndisc + 1;
        v_disc := ledger.anotar(v_disc, cp.seq, 'punto_de_control_sin_cabecera_publicada');
        v_primera := coalesce(v_primera, jsonb_build_object('seq', cp.seq, 'motivo', 'punto_de_control_sin_cabecera_publicada'));
      end if;
    end if;
    v_floor := v_min - 1;
    v_esp := v_min;
  elsif v_min is null then
    select * into cp from ledger.punto_control pc where pc.tenant_id = p_tenant order by pc.seq desc limit 1;
    if found then
      v_ult_hash := cp.hash;
      v_ult_seq := cp.seq;
      v_floor := cp.seq;
      -- Si se retiró todo el libro, el punto de control necesita el mismo respaldo.
      v_respaldo := ledger.respaldo_punto_control(p_tenant, cp.seq, cp.hash, cp.creado_en, p_externas);
      if v_respaldo = 'ninguna' then
        v_ndisc := v_ndisc + 1;
        v_disc := ledger.anotar(v_disc, cp.seq, 'punto_de_control_sin_cabecera_publicada');
        v_primera := coalesce(v_primera, jsonb_build_object('seq', cp.seq, 'motivo', 'punto_de_control_sin_cabecera_publicada'));
      end if;
    end if;
  end if;

  for e in select * from ledger.evento ev where ev.tenant_id = p_tenant and ev.seq <= v_tope order by ev.seq loop
    v_n := v_n + 1;
    if e.seq <> v_esp then
      v_motivo := 'hueco_o_repeticion_de_secuencia';
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, e.seq, v_motivo, jsonb_build_object('esperada', v_esp));
      v_primera := coalesce(v_primera, jsonb_build_object('seq', e.seq, 'motivo', v_motivo));
      v_esp := e.seq;
    end if;
    if e.prev_hash <> v_prev then
      v_motivo := 'enlace_con_el_anterior_roto';
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, e.seq, v_motivo);
      v_primera := coalesce(v_primera, jsonb_build_object('seq', e.seq, 'motivo', v_motivo));
    end if;
    if e.hash <> ledger.hash_evento(e.tenant_id, e.seq, e.prev_hash, e.t_received, e.registrado_por,
                                    e.trabajador_estado, e.estado_cadena_dispositivo, e.firma, e.firma_alg,
                                    e.firma_verificada, e.contenido) then
      v_motivo := 'hash_no_coincide';
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, e.seq, v_motivo);
      v_primera := coalesce(v_primera, jsonb_build_object('seq', e.seq, 'motivo', v_motivo));
    end if;
    if e.hash_dispositivo <> ledger.hash_dispositivo(e.contenido) then
      v_motivo := 'hash_dispositivo_no_coincide';
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, e.seq, v_motivo);
      v_primera := coalesce(v_primera, jsonb_build_object('seq', e.seq, 'motivo', v_motivo));
    end if;
    -- Las columnas de consulta deben coincidir con el contenido que el hash cubre.
    begin
      c := ledger.extraer(e.contenido);
      if (c.event_id, c.origen, c.device_id, c.device_seq, c.device_prev_hash, c.worker_ref, c.zona_id,
          c.event_type, c.schema_version, c.t_wall, c.t_mono, c.boot_id, c.time_quality_declarado, c.metodo_declarado,
          c.g_level_declarado, c.attestation_declarado, c.corrige_event_id)
         is distinct from
         (e.event_id, e.origen, e.device_id, e.device_seq, e.device_prev_hash, e.worker_ref, e.zona_id,
          e.event_type, e.schema_version, e.t_wall, e.t_mono, e.boot_id, e.time_quality_declarado, e.metodo_declarado,
          e.g_level_declarado, e.attestation_declarado, e.corrige_event_id) then
        raise exception 'columnas distintas del contenido';
      end if;
    exception when others then
      v_motivo := 'columnas_distintas_del_contenido';
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, e.seq, v_motivo);
      v_primera := coalesce(v_primera, jsonb_build_object('seq', e.seq, 'motivo', v_motivo));
    end;
    v_prev := e.hash;
    v_ult_seq := e.seq;
    v_ult_hash := e.hash;
    v_esp := e.seq + 1;
  end loop;

  -- Cada evento debe tener su clave de unicidad, y viceversa, con los mismos datos.
  if (select count(*) from ledger.evento_clave k where k.tenant_id = p_tenant and k.seq <= v_tope
                                                   and k.seq >= coalesce(v_min, 1)) <> v_n
     or exists (select 1 from ledger.evento_clave k join ledger.evento ev
                  on ev.tenant_id = k.tenant_id and ev.event_id = k.event_id
                 where k.tenant_id = p_tenant and ev.seq <= v_tope
                   and (k.seq, k.t_received, k.device_id, k.device_seq, k.hash_dispositivo)
                       is distinct from (ev.seq, ev.t_received, ev.device_id, ev.device_seq, ev.hash_dispositivo)) then
    v_ndisc := v_ndisc + 1;
    v_disc := ledger.anotar(v_disc, null, 'claves_y_eventos_no_coinciden');
    v_primera := coalesce(v_primera, jsonb_build_object('seq', null, 'motivo', 'claves_y_eventos_no_coinciden'));
  end if;

  -- Los puntos de control que aún tienen su evento deben coincidir con él.
  for x in select pc.seq, pc.hash from ledger.punto_control pc
            join ledger.evento ev on ev.tenant_id = pc.tenant_id and ev.seq = pc.seq
           where pc.tenant_id = p_tenant and ev.hash <> pc.hash loop
    v_ndisc := v_ndisc + 1;
    v_disc := ledger.anotar(v_disc, x.seq, 'punto_de_control_no_coincide');
    v_primera := coalesce(v_primera, jsonb_build_object('seq', x.seq, 'motivo', 'punto_de_control_no_coincide'));
  end loop;

  -- Lotes: rangos contiguos, enlace con el anterior y raíz recalculada.
  for l in select * from ledger.lote lo
            where lo.tenant_id = p_tenant and lo.seq_hasta <= v_tope and lo.seq_hasta > v_ult_lote
            order by lo.seq_hasta loop
    v_lotes := v_lotes + 1;
    select array_agg(ev.hash order by ev.seq) into v_hojas
      from ledger.evento ev where ev.tenant_id = p_tenant and ev.seq between l.seq_desde and l.seq_hasta;
    if l.seq_desde <> v_ult_lote + 1 or l.raiz_anterior <> v_raiz_ant
       or coalesce(array_length(v_hojas, 1), 0) <> l.n_eventos
       or l.raiz is distinct from (case when v_hojas is null then null else ledger.raiz_merkle(v_hojas) end) then
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, l.seq_hasta, 'lote_no_coincide');
      v_primera := coalesce(v_primera, jsonb_build_object('seq', l.seq_hasta, 'motivo', 'lote_no_coincide'));
    end if;
    v_raiz_ant := l.raiz;
    v_ult_lote := l.seq_hasta;
  end loop;

  -- Cabeceras publicadas, las de la tabla y las que se aportan desde fuera. Una cabecera
  -- anterior al primer evento conservado solo se puede contrastar con un punto de control.
  for x in
    select ce.seq, ce.hash from ledger.cabecera_externa ce where ce.tenant_id = p_tenant
    union all
    select (j.value ->> 'seq')::bigint, decode(j.value ->> 'hash', 'hex')
      from jsonb_array_elements(coalesce(p_externas, '[]'::jsonb)) j
  loop
    if x.seq = 0 then
      v_hash_ext := ledger.genesis(p_tenant);
    elsif v_min is not null and x.seq < v_min then
      select pc.hash into v_hash_ext from ledger.punto_control pc where pc.tenant_id = p_tenant and pc.seq = x.seq;
      if v_hash_ext is null then
        v_cab_nv := v_cab_nv + 1;
        continue;
      end if;
    else
      select ev.hash into v_hash_ext from ledger.evento ev where ev.tenant_id = p_tenant and ev.seq = x.seq;
    end if;
    v_cab := v_cab + 1;
    if v_hash_ext is null then
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, x.seq, 'cola_truncada_o_evento_ausente_frente_a_cabecera');
      v_primera := coalesce(v_primera, jsonb_build_object('seq', x.seq, 'motivo', 'cola_truncada_o_evento_ausente_frente_a_cabecera'));
    elsif v_hash_ext <> x.hash then
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, x.seq, 'hash_distinto_de_la_cabecera_externa');
      v_primera := coalesce(v_primera, jsonb_build_object('seq', x.seq, 'motivo', 'hash_distinto_de_la_cabecera_externa'));
    end if;
  end loop;

  -- Si se aportan cabeceras desde fuera y ninguna se puede contrastar con lo que hay en la base
  -- (todas son anteriores al primer punto conservado), el libro pudo ser sustituido entero con un
  -- punto de control inventado, y la verificación no puede darse por buena. La cabecera más
  -- reciente que se publica fuera siempre llega, como mínimo, hasta el punto de control.
  if p_externas is not null and jsonb_array_length(p_externas) > 0 and v_floor is not null then
    select max((j.value ->> 'seq')::bigint) into v_maxext from jsonb_array_elements(p_externas) j;
    if v_maxext < v_floor then
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, v_maxext, 'cabeceras_externas_no_contrastables');
      v_primera := coalesce(v_primera, jsonb_build_object('seq', v_maxext, 'motivo', 'cabeceras_externas_no_contrastables'));
    end if;
  end if;

  -- Cadenas de dispositivo: huecos y enlaces rotos. No invalidan el libro (un evento sin red
  -- puede perderse o tardar), pero se informan.
  select coalesce(jsonb_agg(a), '[]'::jsonb) into v_alertas from (
    select jsonb_build_object('device_id', d.device_id, 'tipo', d.tipo, 'device_seq', d.device_seq) as a
      from (
        select ev.device_id, ev.device_seq,
               case when lag(ev.device_seq) over w = ev.device_seq then 'bifurcacion'
                    when lag(ev.device_seq) over w is null and ev.device_seq > 1 then 'hueco_al_inicio'
                    when lag(ev.device_seq) over w is not null and ev.device_seq <> lag(ev.device_seq) over w + 1 then 'hueco'
                    when lag(ev.device_seq) over w is not null
                         and not exists (select 1 from ledger.evento p
                                          where p.tenant_id = ev.tenant_id and p.device_id = ev.device_id
                                            and p.device_seq = ev.device_seq - 1
                                            and encode(p.hash_dispositivo, 'hex') = ev.device_prev_hash) then 'enlace_roto'
                    when ev.device_seq = 1 and ev.device_prev_hash <> repeat('0', 64) then 'enlace_roto'
               end as tipo
          from ledger.evento ev where ev.tenant_id = p_tenant and ev.origen = 'aparato' and ev.seq <= v_tope
        window w as (partition by ev.device_id order by ev.device_seq, ev.seq)
      ) d where d.tipo is not null limit 200) q;

  return jsonb_build_object(
    'ok', v_ndisc = 0, 'n_eventos', v_n, 'ultima_seq', v_ult_seq, 'ultimo_hash', encode(v_ult_hash, 'hex'),
    'discrepancias', v_ndisc, 'primera_discrepancia', v_primera, 'detalle', v_disc,
    'alertas_dispositivo', v_alertas, 'lotes_verificados', v_lotes, 'cabeceras_verificadas', v_cab,
    'cabeceras_no_verificables', v_cab_nv, 'inicio_respaldado_por', v_respaldo,
    'duracion_ms', round(extract(epoch from clock_timestamp() - v_ini) * 1000));
end
$$;

-- Recalcula la cadena de auditoría de administración de un tenant.
create function ledger.verificar_auditoria(p_tenant uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a record;
  v_esp bigint := 1;
  v_prev bytea := ledger.genesis(p_tenant);
  v_n bigint := 0;
  v_primera jsonb := null;
begin
  for a in select * from ledger.auditoria_admin x where x.tenant_id = p_tenant order by x.seq loop
    v_n := v_n + 1;
    if v_primera is null and (
         a.seq <> v_esp or a.prev_hash <> v_prev
         or a.hash <> ledger.hash_auditoria(a.tenant_id, a.seq, a.prev_hash, a.registrado_en, a.actor,
                                           a.accion, a.objeto, a.antes, a.despues)) then
      v_primera := jsonb_build_object('seq', a.seq);
    end if;
    v_prev := a.hash;
    v_esp := a.seq + 1;
  end loop;
  return jsonb_build_object('ok', v_primera is null, 'n_registros', v_n, 'primera_discrepancia', v_primera);
end
$$;

-- Verificación para el administrador del cliente, con segundo factor. Es un cálculo caro, de
-- modo que se reutiliza el resultado de la última hora. La verificación periódica es un trabajo
-- programado de la subetapa 1.8.
create function ledger.verificar_mi_cadena() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_prev record;
  v_res jsonb;
  v_t timestamptz := clock_timestamp();
begin
  if not app.soy_admin_con_mfa() or v_tenant is null then
    raise exception 'Solo un administrador con segundo factor verifica la cadena' using errcode = '42501';
  end if;
  select vv.resultado, vv.calculada_en into v_prev from ledger.verificacion vv
   where vv.tenant_id = v_tenant order by vv.calculada_en desc limit 1;
  if found and v_prev.calculada_en > v_t - interval '1 hour' then
    return v_prev.resultado || jsonb_build_object('de_cache', true, 'calculada_en', v_prev.calculada_en);
  end if;
  v_res := ledger.verificar_cadena(v_tenant);
  insert into ledger.verificacion (tenant_id, calculada_en, solicitada_por, resultado)
  values (v_tenant, v_t, auth.uid(), v_res);
  return v_res || jsonb_build_object('de_cache', false, 'calculada_en', v_t);
end
$$;

-- ---------------------------------------------------------------------------
-- Permisos de ejecución: tres funciones para la API y nada más.
-- ---------------------------------------------------------------------------

revoke all on all functions in schema ledger from public, anon, authenticated, service_role;
grant execute on function ledger.ingerir_evento(text, bytea, text) to authenticated;
grant execute on function ledger.leer_eventos(bigint, int) to authenticated;
grant execute on function ledger.verificar_mi_cadena() to authenticated;

```


---

## 5. Migración de la 1.1: núcleo multi-tenant y RLS

Archivo: `supabase/migrations/20261125000100_nucleo_multitenant.sql`

```sql
-- Subetapa 1.1: núcleo multi-tenant y aislamiento por RLS.
-- Fuentes: docs/PLAN_FASE_1.md (secciones 4.3 a 4.5 y 6) y
-- docs/paquetes_lineas/L1_presencia_jornada/03_datos_y_seguridad.md (secciones 1, 2 y 9).
--
-- Reglas que esta migración impone:
--  1. Una sola función, app.current_tenant_id(), lee el tenant del claim firmado. Ninguna
--     política lo lee de otro sitio y ninguna petición lo recibe como dato de confianza.
--  2. RLS activada y al menos una política en toda tabla de core. Una prueba lo comprueba.
--  3. El claim lo emite el servidor (hook) a partir de core.rol_usuario. Los metadatos de
--     usuario, que el cliente puede modificar, no entran nunca en el claim.
--  4. Las acciones de administración exigen un segundo factor (aal2).
--  5. El superadministrador de plataforma no lee datos de negocio sin una sesión de soporte
--     abierta, con motivo, caducidad y consentimiento del administrador del cliente.

create schema if not exists app;
create schema if not exists core;
create schema if not exists secure;

revoke all on schema app, core, secure from public;
grant usage on schema app to authenticated;
grant usage on schema core to authenticated;
-- secure no es accesible para ningún rol de la API. Solo funciones SECURITY DEFINER.
revoke all on schema secure from anon, authenticated;

create type core.rol as enum ('operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin');

-- ---------------------------------------------------------------------------
-- Funciones auxiliares (esquema app). Única vía al claim.
-- ---------------------------------------------------------------------------

-- Claims de la petición. PostgREST ya rechaza un token caducado, y esto es la segunda barrera
-- dentro de la base de datos.
create function app.claims() returns jsonb
language sql stable set search_path = pg_catalog, pg_temp
as $$
  -- Falla cerrado: sin exp, con exp mal formado o caducado, el claim se trata como ausente.
  select case
    when (auth.jwt() ->> 'exp') ~ '^[0-9]{1,11}$'
         and (auth.jwt() ->> 'exp')::bigint > extract(epoch from now())::bigint
      then auth.jwt()
    else '{}'::jsonb
  end
$$;

create function app.current_tenant_id() returns uuid
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select case
    when (app.claims() ->> 'kanten_tenant_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (app.claims() ->> 'kanten_tenant_id')::uuid
    else null
  end
$$;

create function app.current_rol() returns core.rol
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select case
    when (app.claims() ->> 'kanten_rol') in ('operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin')
      then (app.claims() ->> 'kanten_rol')::core.rol
    else null
  end
$$;

-- Ámbito: sedes a las que tiene acceso el supervisor o el operario.
create function app.current_sedes() returns uuid[]
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select coalesce(
    (select array_agg(e::uuid)
       from jsonb_array_elements_text(
              case when jsonb_typeof(app.claims() -> 'kanten_sedes') = 'array'
                   then app.claims() -> 'kanten_sedes' else '[]'::jsonb end) as e
      where e ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
    '{}'::uuid[])
$$;

create function app.tiene_mfa() returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$ select coalesce(app.claims() ->> 'aal', '') = 'aal2' $$;

create function app.en_mi_tenant(p_tenant uuid) returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$ select p_tenant is not null and p_tenant = app.current_tenant_id() $$;

create function app.soy_admin_con_mfa() returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$ select coalesce(app.current_rol() = 'admin_tenant', false) and app.tiene_mfa() $$;

-- ---------------------------------------------------------------------------
-- Tablas de core
-- ---------------------------------------------------------------------------

create table core.tenant (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(btrim(nombre)) > 0),
  pais text not null default 'ES' check (pais ~ '^[A-Z]{2}$'),
  creado_en timestamptz not null default now()
);

create table core.sede (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) > 0),
  zona_horaria text not null default 'Europe/Madrid',
  creado_en timestamptz not null default now(),
  unique (tenant_id, id)
);

create table core.zona (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  sede_id uuid not null,
  nombre text not null check (length(btrim(nombre)) > 0),
  creado_en timestamptz not null default now(),
  -- La clave compuesta impide referenciar una sede de otro tenant.
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);

-- Sin datos personales: solo un seudónimo (worker_ref). Los datos personales viven en trabajador_pii.
create table core.trabajador (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null unique default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  sede_id uuid,
  estado text not null default 'activo' check (estado in ('activo', 'baja', 'temporal')),
  caduca_en timestamptz,
  creado_en timestamptz not null default now(),
  check (estado <> 'temporal' or caduca_en is not null),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);

-- Datos personales cifrados. La clave de cada trabajador vive en secure.clave_trabajador.
create table core.trabajador_pii (
  trabajador_id uuid primary key,
  tenant_id uuid not null,
  nombre_cifrado bytea,
  documento_cifrado bytea,
  contacto_cifrado bytea,
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete cascade
);

-- Fuente del claim. Un superadministrador de plataforma no pertenece a ningún tenant.
create table core.rol_usuario (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tenant_id uuid references core.tenant (id) on delete restrict,
  rol core.rol not null,
  sedes uuid[] not null default '{}',
  creado_en timestamptz not null default now(),
  check ((rol = 'superadmin') = (tenant_id is null))
);

create table core.modulo_tenant (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  modulo text not null check (length(btrim(modulo)) > 0),
  activo boolean not null default false,
  primary key (tenant_id, modulo)
);

-- De solo inserción: cada aceptación de las condiciones de servicio queda registrada.
create table core.aceptacion_tos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  version text not null check (length(btrim(version)) > 0),
  aceptada_por uuid not null,
  aceptada_en timestamptz not null default now()
);

-- De solo inserción. El administrador del cliente abre la sesión, con motivo y caducidad,
-- y nombra al agente de soporte. Sin consentimiento del cliente no hay acceso.
create table core.sesion_soporte (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  agente uuid not null,
  ticket text not null check (length(btrim(ticket)) >= 3),
  motivo text not null check (length(btrim(motivo)) >= 10),
  consentimiento_por uuid not null,
  consentimiento_en timestamptz not null default now(),
  inicio timestamptz not null default now(),
  fin timestamptz not null,
  check (fin > inicio and fin <= inicio + interval '8 hours'),
  unique (tenant_id, id)
);

-- De solo inserción: cerrar una sesión antes de su caducidad se registra aparte.
create table core.sesion_soporte_cierre (
  sesion_id uuid primary key,
  tenant_id uuid not null,
  cerrada_por uuid not null,
  cerrada_en timestamptz not null default now(),
  -- La clave compuesta impide cerrar la sesión de soporte de otro cliente.
  foreign key (tenant_id, sesion_id) references core.sesion_soporte (tenant_id, id) on delete restrict
);

-- Rechazos de seguridad (retención corta, sin datos personales innecesarios).
-- Solo lo escriben funciones del servidor.
create table core.registro_seguridad (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  tipo text not null check (length(btrim(tipo)) > 0),
  detalle jsonb not null default '{}'::jsonb,
  creado_en timestamptz not null default now()
);

create table secure.clave_trabajador (
  trabajador_id uuid primary key,
  tenant_id uuid not null,
  clave bytea not null,
  creada_en timestamptz not null default now(),
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete cascade
);

create index on core.sede (tenant_id);
create index on core.zona (tenant_id, sede_id);
create index on core.trabajador (tenant_id, sede_id);
create index on core.trabajador (user_id);
create index on core.rol_usuario (tenant_id);
create index on core.sesion_soporte (agente, tenant_id);

-- ---------------------------------------------------------------------------
-- Funciones que consultan tablas protegidas. SECURITY DEFINER con ruta de búsqueda fija.
-- ---------------------------------------------------------------------------

create function app.es_superadmin(p_user uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select exists (select 1 from core.rol_usuario where user_id = p_user and rol = 'superadmin') $$;

-- Para la política de alta de sesiones: solo un administrador con segundo factor puede preguntar
-- si un usuario es superadministrador.
create function app.es_agente_valido(p_user uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select app.soy_admin_con_mfa() and app.es_superadmin(p_user) $$;

-- Verdadero solo si quien consulta es un superadministrador con una sesión de soporte
-- vigente sobre ese tenant: dentro de su ventana y sin cierre anticipado.
create function app.soporte_abierto(p_tenant uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(app.current_rol() = 'superadmin', false)
     and app.es_superadmin(auth.uid())
     and exists (
       select 1 from core.sesion_soporte s
        where s.tenant_id = p_tenant
          and s.agente = auth.uid()
          and now() >= s.inicio and now() < s.fin
          and not exists (select 1 from core.sesion_soporte_cierre c where c.sesion_id = s.id))
$$;

-- Hook de Supabase Auth (Custom Access Token). Emite tenant, rol y ámbito a partir de
-- core.rol_usuario. Borra antes cualquier claim con nuestro prefijo que pudiera venir del cliente.
create function app.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v record;
  claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
begin
  claims := claims - 'kanten_tenant_id' - 'kanten_rol' - 'kanten_sedes';
  select ru.tenant_id, ru.rol, ru.sedes into v
    from core.rol_usuario ru
   where ru.user_id = (event ->> 'user_id')::uuid;
  if found then
    claims := claims || jsonb_build_object(
      'kanten_tenant_id', v.tenant_id,
      'kanten_rol', v.rol,
      'kanten_sedes', to_jsonb(v.sedes));
  end if;
  return jsonb_set(event, '{claims}', claims);
end
$$;

-- Las sedes del ámbito de un usuario deben ser de su propio tenant.
create function core.validar_sedes_rol() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if cardinality(new.sedes) > 0 and (
       select count(*) from core.sede s
        where s.tenant_id = new.tenant_id and s.id = any (new.sedes)
     ) <> cardinality(new.sedes) then
    raise exception 'Alguna sede del ámbito no pertenece al tenant del usuario'
      using errcode = '23514';
  end if;
  return new;
end
$$;

create trigger validar_sedes_rol before insert or update on core.rol_usuario
  for each row execute function core.validar_sedes_rol();

-- Los instantes de las tablas de evidencia los fija el servidor, nunca el cliente.
create function core.fijar_instantes() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_table_name = 'aceptacion_tos' then
    new.aceptada_en := now();
  elsif tg_table_name = 'sesion_soporte' then
    new.inicio := now();
    new.consentimiento_en := now();
  elsif tg_table_name = 'sesion_soporte_cierre' then
    new.cerrada_en := now();
  end if;
  return new;
end
$$;
create trigger fijar_instantes before insert on core.aceptacion_tos
  for each row execute function core.fijar_instantes();
create trigger fijar_instantes before insert on core.sesion_soporte
  for each row execute function core.fijar_instantes();
create trigger fijar_instantes before insert on core.sesion_soporte_cierre
  for each row execute function core.fijar_instantes();

-- Un trabajador solo se enlaza con un usuario que tenga rol en su mismo cliente.
create function core.validar_usuario_trabajador() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if new.user_id is not null and not exists (
       select 1 from core.rol_usuario ru where ru.user_id = new.user_id and ru.tenant_id = new.tenant_id) then
    raise exception 'El usuario enlazado no tiene rol en el cliente del trabajador' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger validar_usuario_trabajador before insert or update of user_id, tenant_id on core.trabajador
  for each row execute function core.validar_usuario_trabajador();

-- Tablas de solo inserción: se rechaza modificar, borrar y vaciar, para cualquier rol.
create function core.rechazar_modificacion() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  raise exception 'La tabla % es de solo inserción', tg_table_name using errcode = '42501';
end
$$;

create trigger solo_insercion_fila before update or delete on core.aceptacion_tos
  for each row execute function core.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on core.aceptacion_tos
  for each statement execute function core.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on core.sesion_soporte
  for each row execute function core.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on core.sesion_soporte
  for each statement execute function core.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on core.sesion_soporte_cierre
  for each row execute function core.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on core.sesion_soporte_cierre
  for each statement execute function core.rechazar_modificacion();

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------

revoke all on all tables in schema core from public, anon;
revoke all on all tables in schema secure from public, anon, authenticated;
revoke all on all functions in schema app from public, anon;
grant execute on all functions in schema app to authenticated;
-- El hook solo lo ejecuta Supabase Auth.
revoke execute on function app.custom_access_token_hook(jsonb) from public, anon, authenticated;
-- es_superadmin solo la usan otras funciones del servidor, no la API.
revoke execute on function app.es_superadmin(uuid) from authenticated;
grant usage on schema app to supabase_auth_admin;
grant execute on function app.custom_access_token_hook(jsonb) to supabase_auth_admin;

grant select on core.tenant to authenticated;
grant select, insert, update, delete on
  core.sede, core.zona, core.trabajador, core.trabajador_pii, core.rol_usuario
  to authenticated;
-- Los módulos los activa la plataforma (rol de servicio), no el cliente.
grant select on core.modulo_tenant to authenticated;
grant select, insert on core.aceptacion_tos, core.sesion_soporte, core.sesion_soporte_cierre to authenticated;
grant select on core.registro_seguridad to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table core.tenant enable row level security;
alter table core.sede enable row level security;
alter table core.zona enable row level security;
alter table core.trabajador enable row level security;
alter table core.trabajador_pii enable row level security;
alter table core.rol_usuario enable row level security;
alter table core.modulo_tenant enable row level security;
alter table core.aceptacion_tos enable row level security;
alter table core.sesion_soporte enable row level security;
alter table core.sesion_soporte_cierre enable row level security;
alter table core.registro_seguridad enable row level security;
-- secure: RLS activada y sin ninguna política. Nadie de la API llega.
alter table secure.clave_trabajador enable row level security;

-- tenant: cada cual ve el suyo. Sin escritura desde la API.
create policy tenant_leer on core.tenant for select to authenticated
  using (app.en_mi_tenant(id) or app.soporte_abierto(id));

-- sede
create policy sede_leer on core.sede for select to authenticated
  using ((app.en_mi_tenant(tenant_id)
          and (app.current_rol() in ('admin_tenant', 'dispatcher') or id = any (app.current_sedes())))
         or app.soporte_abierto(tenant_id));
create policy sede_insertar on core.sede for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy sede_actualizar on core.sede for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy sede_borrar on core.sede for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- zona
create policy zona_leer on core.zona for select to authenticated
  using ((app.en_mi_tenant(tenant_id)
          and (app.current_rol() in ('admin_tenant', 'dispatcher') or sede_id = any (app.current_sedes())))
         or app.soporte_abierto(tenant_id));
create policy zona_insertar on core.zona for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy zona_actualizar on core.zona for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy zona_borrar on core.zona for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- trabajador: el operario solo ve su propia ficha. El supervisor, las de su ámbito.
create policy trabajador_leer on core.trabajador for select to authenticated
  using ((app.en_mi_tenant(tenant_id)
          and (app.current_rol() in ('admin_tenant', 'dispatcher')
               or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
               or (app.current_rol() = 'operario' and user_id = auth.uid())))
         or app.soporte_abierto(tenant_id));
create policy trabajador_insertar on core.trabajador for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy trabajador_actualizar on core.trabajador for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy trabajador_borrar on core.trabajador for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- trabajador_pii: solo el administrador con segundo factor y el propio trabajador.
-- El soporte de plataforma no ve datos personales ni con sesión abierta.
create policy pii_leer on core.trabajador_pii for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.soy_admin_con_mfa()
              or (app.current_rol() = 'operario'
                  and exists (select 1 from core.trabajador t
                               where t.id = trabajador_pii.trabajador_id and t.user_id = auth.uid()))));
create policy pii_insertar on core.trabajador_pii for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy pii_actualizar on core.trabajador_pii for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy pii_borrar on core.trabajador_pii for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- rol_usuario: cada cual ve el suyo. El administrador, los de su tenant. Nadie crea superadministradores.
create policy rol_leer on core.rol_usuario for select to authenticated
  using (user_id = auth.uid()
         or (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant')
         or app.soporte_abierto(tenant_id));
create policy rol_insertar on core.rol_usuario for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa() and rol <> 'superadmin');
create policy rol_actualizar on core.rol_usuario for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa() and rol <> 'superadmin');
create policy rol_borrar on core.rol_usuario for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- modulo_tenant
create policy modulo_leer on core.modulo_tenant for select to authenticated
  using (app.en_mi_tenant(tenant_id) or app.soporte_abierto(tenant_id));

-- aceptacion_tos
create policy tos_leer on core.aceptacion_tos for select to authenticated
  using ((app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant') or app.soporte_abierto(tenant_id));
create policy tos_insertar on core.aceptacion_tos for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa() and aceptada_por = auth.uid());

-- sesion_soporte: la abre el administrador del cliente, que da el consentimiento. La ve el
-- cliente y el propio agente.
create policy soporte_leer on core.sesion_soporte for select to authenticated
  using ((app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant') or agente = auth.uid());
create policy soporte_insertar on core.sesion_soporte for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa()
              and consentimiento_por = auth.uid() and app.es_agente_valido(agente));

create policy cierre_leer on core.sesion_soporte_cierre for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy cierre_insertar on core.sesion_soporte_cierre for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa() and cerrada_por = auth.uid());

-- registro_seguridad: el administrador lee el de su tenant. Solo lo escriben funciones del servidor.
create policy seguridad_leer on core.registro_seguridad for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');

```


---

## 6a. Entorno simulado de Supabase

Archivo: `supabase/tests/support/supabase_stub.sql`

```sql
-- Entorno mínimo que imita lo que Supabase ya trae en un proyecto real: los roles de la API,
-- el esquema auth con la tabla de usuarios y las funciones auth.jwt() y auth.uid().
-- Solo se carga en la base de pruebas local. Nunca forma parte de las migraciones.
-- Límite conocido: es una imitación. La verificación contra un proyecto Supabase real
-- queda como paso aparte (informe de cierre de la subetapa 1.1).

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    create role supabase_auth_admin nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    create role authenticator noinherit login;
  end if;
end $$;

grant anon, authenticated, service_role to authenticator;

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

create or replace function auth.jwt() returns jsonb
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')
  )::jsonb
$$;

create or replace function auth.uid() returns uuid
language sql stable
as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;

create or replace function auth.role() returns text
language sql stable
as $$ select nullif(auth.jwt() ->> 'role', '') $$;

grant usage on schema auth to anon, authenticated, service_role, supabase_auth_admin;
grant execute on all functions in schema auth to anon, authenticated, service_role, supabase_auth_admin;

```


---

## 6b. Datos de prueba (nucleo.sql)

Archivo: `supabase/tests/database/fixtures/nucleo.sql`

```sql
-- Empresa simulada para las pruebas de aislamiento: dos clientes (A y B) con datos sintéticos.
-- Nada de aquí es real. Se carga dentro de cada archivo de prueba, que termina con rollback.

create schema tests;
grant usage on schema tests to anon, authenticated;
-- El esquema de ayudas de prueba conserva el permiso por defecto; el de ledger no (A3 de la revisión 3).
alter default privileges for role postgres in schema tests grant execute on functions to public;

-- Identificadores deterministas para poder referirse a las filas por nombre.
create function tests.id(p text) returns uuid
language sql immutable as $$ select md5('kanten-prueba:' || p)::uuid $$;
grant execute on function tests.id(text) to anon, authenticated;

-- Tablas de negocio con tenant_id, y la tabla tenant, que se identifica por id.
create function tests.tablas() returns text[]
language sql immutable as $$
  select array['tenant', 'sede', 'zona', 'trabajador', 'trabajador_pii', 'rol_usuario',
               'modulo_tenant', 'aceptacion_tos', 'sesion_soporte', 'sesion_soporte_cierre',
               'registro_seguridad']
$$;
grant execute on function tests.tablas() to anon, authenticated;

-- Simula la petición de un usuario con su claim ya firmado por el servidor.
-- p_rol: operario, supervisor, dispatcher, admin_tenant o superadmin. p_t: 'a' o 'b'.
create function tests.actuar(p_rol text, p_t text, p_aal text default 'aal2', p_exp bigint default null)
returns void language plpgsql as $$
declare
  v_user uuid := case p_rol when 'superadmin' then tests.id('user-superadmin')
                            else tests.id('user-' || p_rol || '-' || p_t) end;
  v_claims jsonb;
begin
  reset role;
  v_claims := jsonb_build_object(
    'sub', v_user, 'role', 'authenticated', 'aal', p_aal,
    'exp', coalesce(p_exp, extract(epoch from now())::bigint + 3600));
  if p_rol <> 'superadmin' then
    v_claims := v_claims || jsonb_build_object(
      'kanten_tenant_id', tests.id('tenant-' || p_t),
      'kanten_rol', p_rol,
      'kanten_sedes', case when p_rol in ('operario', 'supervisor')
                           then jsonb_build_array(tests.id('sede-' || p_t || '1'))
                           else '[]'::jsonb end);
  else
    v_claims := v_claims || jsonb_build_object('kanten_rol', 'superadmin');
  end if;
  perform set_config('request.jwt.claims', v_claims::text, true);
  set local role authenticated;
end $$;
grant execute on function tests.actuar(text, text, text, bigint) to authenticated;

create function tests.sin_sesion() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role authenticated;
end $$;

-- ---------------------------------------------------------------------------
-- Datos
-- ---------------------------------------------------------------------------
insert into core.tenant (id, nombre) values
  (tests.id('tenant-a'), 'Empresa simulada A'),
  (tests.id('tenant-b'), 'Empresa simulada B');

insert into core.sede (id, tenant_id, nombre) values
  (tests.id('sede-a1'), tests.id('tenant-a'), 'Sede A1'),
  (tests.id('sede-a2'), tests.id('tenant-a'), 'Sede A2'),
  (tests.id('sede-b1'), tests.id('tenant-b'), 'Sede B1');

insert into core.zona (id, tenant_id, sede_id, nombre) values
  (tests.id('zona-a1'), tests.id('tenant-a'), tests.id('sede-a1'), 'Zona A1'),
  (tests.id('zona-a2'), tests.id('tenant-a'), tests.id('sede-a2'), 'Zona A2'),
  (tests.id('zona-b1'), tests.id('tenant-b'), tests.id('sede-b1'), 'Zona B1');

insert into auth.users (id, email)
select tests.id('user-' || r || '-' || t), r || '-' || t || '@prueba.invalid'
  from unnest(array['operario', 'supervisor', 'dispatcher', 'admin_tenant']) r,
       unnest(array['a', 'b']) t;
insert into auth.users (id, email) values
  (tests.id('user-superadmin'), 'superadmin@prueba.invalid'),
  (tests.id('user-huerfano'), 'huerfano@prueba.invalid');

insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
select tests.id('user-' || r || '-' || t), tests.id('tenant-' || t), r::core.rol,
       case when r in ('operario', 'supervisor') then array[tests.id('sede-' || t || '1')] else '{}'::uuid[] end
  from unnest(array['operario', 'supervisor', 'dispatcher', 'admin_tenant']) r,
       unnest(array['a', 'b']) t;
insert into core.rol_usuario (user_id, tenant_id, rol) values
  (tests.id('user-superadmin'), null, 'superadmin');

insert into core.trabajador (id, tenant_id, user_id, sede_id) values
  (tests.id('tr-a1'), tests.id('tenant-a'), tests.id('user-operario-a'), tests.id('sede-a1')),
  (tests.id('tr-a2'), tests.id('tenant-a'), null, tests.id('sede-a2')),
  (tests.id('tr-a3'), tests.id('tenant-a'), null, tests.id('sede-a1')),
  (tests.id('tr-b1'), tests.id('tenant-b'), tests.id('user-operario-b'), tests.id('sede-b1')),
  (tests.id('tr-b2'), tests.id('tenant-b'), null, tests.id('sede-b1'));

insert into core.trabajador_pii (trabajador_id, tenant_id, nombre_cifrado) values
  (tests.id('tr-a1'), tests.id('tenant-a'), '\x0102'),
  (tests.id('tr-a2'), tests.id('tenant-a'), '\x0304'),
  (tests.id('tr-b1'), tests.id('tenant-b'), '\x0506');

insert into core.modulo_tenant (tenant_id, modulo, activo) values
  (tests.id('tenant-a'), 'turnos', true),
  (tests.id('tenant-b'), 'turnos', false);

insert into core.aceptacion_tos (tenant_id, version, aceptada_por) values
  (tests.id('tenant-a'), 'v1', tests.id('user-admin_tenant-a')),
  (tests.id('tenant-b'), 'v1', tests.id('user-admin_tenant-b'));

-- Sesión de soporte ya caducada sobre B: no debe dar acceso a nadie.
-- Se desactivan los triggers solo aquí, porque el servidor siempre fija inicio a now().
set local session_replication_role = replica;
insert into core.sesion_soporte (id, tenant_id, agente, ticket, motivo, consentimiento_por, inicio, fin) values
  (tests.id('sesion-b-vieja'), tests.id('tenant-b'), tests.id('user-superadmin'), 'T-000',
   'Sesión antigua ya caducada de la simulación', tests.id('user-admin_tenant-b'),
   now() - interval '3 hours', now() - interval '2 hours');
set local session_replication_role = origin;

insert into core.registro_seguridad (tenant_id, tipo) values
  (tests.id('tenant-a'), 'prueba'), (tests.id('tenant-b'), 'prueba');

insert into secure.clave_trabajador (trabajador_id, tenant_id, clave) values
  (tests.id('tr-a1'), tests.id('tenant-a'), '\xaa'),
  (tests.id('tr-b1'), tests.id('tenant-b'), '\xbb');

```


---

## 7a. Implementación de referencia en Node

Archivo: `scripts/ledger-ref.mjs`

```javascript
// Implementación de referencia del libro inmutable (hash_alg sha256-v1), escrita aparte del SQL.
// Sirve para contrastar la fórmula del servidor con una segunda implementación: si SQL y Node
// discrepan en un vector, uno de los dos tiene un error. Los vectores están en
// supabase/tests/vectors/ledger_v1.json y se repiten en 03_libro_inmutable.test.sql.
import { createHash } from 'node:crypto';

const sha256 = (...partes) => {
  const h = createHash('sha256');
  for (const p of partes) h.update(p);
  return h.digest();
};
const uuidBytes = (u) => Buffer.from(u.replaceAll('-', ''), 'hex');
const int8 = (n) => {
  const b = Buffer.alloc(8);
  b.writeBigInt64BE(BigInt(n));
  return b;
};

export const genesis = (tenant) =>
  sha256(Buffer.from('KANTEN-LEDGER-V1-GENESIS'), Buffer.from([0]), uuidBytes(tenant));

// Microsegundos desde la época a partir de una cadena ISO con zona. Se evita Date, que solo
// llega a milisegundos, y se trabaja con la parte fraccionaria como texto.
export const micros = (iso) => {
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/.exec(iso);
  if (!m) throw new Error(`Fecha no válida: ${iso}`);
  const seg = BigInt(Date.parse(`${m[1]}${m[3]}`)) / 1000n;
  return seg * 1000000n + BigInt((m[2] ?? '').padEnd(6, '0') || '0');
};

// Codificaciones con presencia o longitud, iguales a ledger.opt_uuid, ledger.campo y
// ledger.campo_bytes del servidor.
const optUuid = (u) => (u == null ? Buffer.alloc(17) : Buffer.concat([Buffer.from([1]), uuidBytes(u)]));
const campo = (t) => {
  if (t == null) return int8(-1);
  const b = Buffer.from(t, 'utf8');
  return Buffer.concat([int8(b.length), b]);
};
const campoBytes = (b) => (b == null ? int8(-1) : Buffer.concat([int8(b.length), b]));

// hash = SHA-256( 'KANTEN-LEDGER-V1' 00 tenant seq prev micros registrado_por estado_trabajador
//                 estado_cadena firma firma_alg firma_verificada longitud(contenido) contenido ).
export const hashEvento = ({ tenant, seq, prev, recibido, registradoPor = null, trabajadorEstado,
  estadoCadena, firma = null, firmaAlg = null, firmaVerificada = false, contenido }) => {
  const c = Buffer.from(contenido, 'utf8');
  return sha256(
    Buffer.from('KANTEN-LEDGER-V1'), Buffer.from([0]),
    uuidBytes(tenant), int8(seq), prev, int8(micros(recibido)),
    optUuid(registradoPor), campo(trabajadorEstado), campo(estadoCadena),
    campoBytes(firma), campo(firmaAlg), Buffer.from([firmaVerificada ? 1 : 0]),
    int8(c.length), c);
};

export const hashDispositivo = (contenido) => sha256(Buffer.from(contenido, 'utf8'));

export const raizMerkle = (hojas) => {
  if (hojas.length === 0) throw new Error('Un lote sin eventos no tiene raíz');
  let nivel = hojas.map((h) => sha256(Buffer.from([0]), h));
  while (nivel.length > 1) {
    const sig = [];
    for (let i = 0; i < nivel.length; i += 2) {
      sig.push(i + 1 < nivel.length ? sha256(Buffer.from([1]), nivel[i], nivel[i + 1]) : nivel[i]);
    }
    nivel = sig;
  }
  return nivel[0];
};

// Árbol de la RFC 6962 por definición recursiva, para contrastar el método por niveles.
export const raizMerkleRfc6962 = (hojas) => {
  const mth = (xs) => {
    if (xs.length === 1) return sha256(Buffer.from([0]), xs[0]);
    let k = 1;
    while (k * 2 < xs.length) k *= 2;
    return sha256(Buffer.from([1]), mth(xs.slice(0, k)), mth(xs.slice(k)));
  };
  return mth(hojas);
};

// Cadena completa a partir de eventos en orden de recepción.
export const cadena = (tenant, eventos) => {
  let prev = genesis(tenant);
  return eventos.map((e, i) => {
    const hash = hashEvento({ ...e, tenant, seq: i + 1, prev });
    const fila = { seq: i + 1, prev: prev.toString('hex'), hash: hash.toString('hex') };
    prev = hash;
    return fila;
  });
};

```


---

## 7b. Vectores compartidos

Archivo: `supabase/tests/vectors/ledger_v1.json`

```json
{
  "tenant": "11111111-1111-4111-8111-111111111111",
  "device": "22222222-2222-4222-8222-222222222222",
  "genesis": "7be069fed07b93dd5c82e4efd64618879157b7087226ee6b3b25ec75dd575c47",
  "eventos": [
    {
      "recibido": "2026-11-27T10:00:01.100001Z",
      "registradoPor": null,
      "trabajadorEstado": "activo",
      "estadoCadena": "continua",
      "firma": null,
      "firmaAlg": null,
      "firmaVerificada": false,
      "contenido": "{\"event_id\":\"55555551-5555-4555-8555-555555555555\",\"origen\":\"aparato\",\"device_id\":\"22222222-2222-4222-8222-222222222222\",\"device_seq\":1,\"device_prev_hash\":\"0000000000000000000000000000000000000000000000000000000000000000\",\"worker_ref\":\"33333333-3333-4333-8333-333333333333\",\"event_type\":\"entrada\",\"schema_version\":1,\"t_wall\":\"2026-11-27T08:01:00.123456+01:00\",\"t_mono\":1000,\"boot_id\":\"44444444-4444-4444-8444-444444444444\",\"declared_time_quality\":\"anclada\",\"declared_metodo\":\"nfc_sdm\",\"declared_g_level\":3}",
      "hashDispositivo": "b3d19d8a4621118e8648046bc91cf900837c900f94c69743d240efc4bc173b71",
      "seq": 1,
      "prev": "7be069fed07b93dd5c82e4efd64618879157b7087226ee6b3b25ec75dd575c47",
      "hash": "b23c159b778926ba12afd565d4cec2cabe77f90c9b064f4ba3149c7059e9d767"
    },
    {
      "recibido": "2026-11-27T10:00:02.200002Z",
      "registradoPor": "66666666-6666-4666-8666-666666666666",
      "trabajadorEstado": "temporal_vigente",
      "estadoCadena": "continua",
      "firma": "4c083f461ec66071e1c90d7a4e0315b45b0873adf4c414d7d50ed18193ed82894c083f461ec66071e1c90d7a4e0315b45b0873adf4c414d7d50ed18193ed8289",
      "firmaAlg": "ecdsa-p256-sha256",
      "firmaVerificada": false,
      "contenido": "{\"event_id\":\"55555552-5555-4555-8555-555555555555\",\"origen\":\"aparato\",\"device_id\":\"22222222-2222-4222-8222-222222222222\",\"device_seq\":2,\"device_prev_hash\":\"b3d19d8a4621118e8648046bc91cf900837c900f94c69743d240efc4bc173b71\",\"worker_ref\":\"33333333-3333-4333-8333-333333333333\",\"event_type\":\"entrada\",\"schema_version\":1,\"t_wall\":\"2026-11-27T08:02:00.123456+01:00\",\"t_mono\":2000,\"boot_id\":\"44444444-4444-4444-8444-444444444444\",\"declared_time_quality\":\"anclada\",\"declared_metodo\":\"nfc_sdm\",\"declared_g_level\":3}",
      "hashDispositivo": "d3c10f2945cdbde12ab3d07631e8f049c91eb52b7194e097f01c97326042cb27",
      "seq": 2,
      "prev": "b23c159b778926ba12afd565d4cec2cabe77f90c9b064f4ba3149c7059e9d767",
      "hash": "424c98c75b03fd7b2ff6b47a6fb218ebab6669209bdaeda5f7d8f7c14de36d8f"
    },
    {
      "recibido": "2026-11-27T10:00:03.300003Z",
      "registradoPor": null,
      "trabajadorEstado": "baja",
      "estadoCadena": "no_aplica",
      "firma": "aa",
      "firmaAlg": "ed25519",
      "firmaVerificada": true,
      "contenido": "{\"event_id\":\"55555553-5555-4555-8555-555555555555\",\"origen\":\"servidor\",\"worker_ref\":\"33333333-3333-4333-8333-333333333333\",\"event_type\":\"correccion\",\"schema_version\":1,\"t_wall\":\"2026-11-27T08:03:00Z\",\"declared_time_quality\":\"anclada\",\"declared_metodo\":\"servidor\",\"declared_g_level\":0,\"nota_solo_para_el_vector\":\"acentuación ñ é ü 日本 😀\"}",
      "hashDispositivo": "9321ffee630e98e386764bb7f4e599426a7341bf511f647a8ece4ade598ba7f7",
      "seq": 3,
      "prev": "424c98c75b03fd7b2ff6b47a6fb218ebab6669209bdaeda5f7d8f7c14de36d8f",
      "hash": "62b62223d46b23b6cbcc9dda25bf0533b486697685734af8ad824812fdd8c191"
    }
  ],
  "merkle": [
    {
      "n": 1,
      "raiz": "4fd390b5d15be8001c070435b585a4abd28529c26d0e1e55736592ed60b4feb7"
    },
    {
      "n": 2,
      "raiz": "5973631bf612451032afd352b6e8d0bccab9423024c5efbfdce24abacca8d501"
    },
    {
      "n": 3,
      "raiz": "fbbf6202a55a3efdc1a833ef61508ca29a924fae006a5982cdb9bef4dbbb637e"
    },
    {
      "n": 4,
      "raiz": "978ad3815c996aeb79476ba599cce3bb3a7e8627955117d02458e7efc19b182d"
    },
    {
      "n": 5,
      "raiz": "13bfd081835dff4df6f8be07ae6e0c0c6606a695bb37e72805b689afd34d2fe1"
    },
    {
      "n": 6,
      "raiz": "10d92f296c65686db58f3b140baefb467ff2a8dfa43fcded161e80b851bf74ac"
    },
    {
      "n": 7,
      "raiz": "69f06ec9c1656458e4073d0c91625a8e0fa0b32eb4b3c7822311769fc10b8bbf"
    },
    {
      "n": 8,
      "raiz": "6b4a401932e14df7c8c3dde41cc171a2b257fd5d9b592e03db7f46db99077132"
    },
    {
      "n": 9,
      "raiz": "bb5343a1e14836dded9a516adca7b175deae4f8d50a0b3179f2cdb316e169acd"
    }
  ]
}

```
