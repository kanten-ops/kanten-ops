# Informe de la subetapa 1.5a: flujos de L1 en la base de datos

1 de diciembre de 2026. Rama `claude/eager-dijkstra-a4k5is`, sin commit ni push. Marcas: [V] comprobado ejecutándolo en este entorno (Linux, PostgreSQL 16 con pgTAP, Node 22), [R] tomado de una fuente secundaria o de un documento del repositorio sin releer su fuente, [NV] sin comprobar. **Ninguna persona técnica ha revisado este trabajo, y tampoco otro agente de IA.** Lo construyó un agente bajo D-019 y D-064 siguiendo `docs/PLAN_FASE_1.md` (subetapa 1.5), la nota `docs/descubrimiento/1_5_flujos_l1.md` y las decisiones D-030, D-036, D-043, D-057, D-059, D-070 y D-071. Las decisiones técnicas nuevas están en D-072. Esta subetapa cubre solo la base de datos: el cliente, las pantallas, la cola local, la lectura de placa, el texto informativo con aceptación y la geocerca quedan para la parte b.

## Qué se construyó

La migración `supabase/migrations/20261202000100_flujos_l1.sql` crea dos esquemas, `l1` y `l4`, con dieciséis tablas, todas con `tenant_id`, RLS y políticas solo de lectura. Catorce son de solo inserción con el mismo disparador que el libro; solo el borrador del cuadrante y los adjuntos de ausencia se modifican, y siempre por funciones. Toda función fija `search_path = pg_catalog, pg_temp` y ninguna es ejecutable por `PUBLIC`, `anon`, `service_role` ni `kanten_borde`. La API ejecuta siete funciones de `l1` y catorce de `l4`, entre ellas la auxiliar `l4.es_vigente` que usa una política de lectura. El libro de presencia no cambió: ni su fórmula ni sus funciones, y sigue exponiendo tres funciones [V].

**Política en tres niveles.** Una tabla de versiones de solo inserción guarda plataforma (sin cliente), cliente y sede. La vigente en una fecha es la última con `valid_from` anterior o igual; una versión con vigencia pasada se rechaza, de modo que nada cambia lo ya evaluado. Cada versión declara de qué versión parte y lleva su huella SHA-256 calculada en el servidor. La resolución devuelve cada valor con su origen (plataforma, cliente, sede o suelo de plataforma): la sede solo cuenta si el cliente delegó el parámetro y la plataforma lo admite en sede, y el suelo vigente de la plataforma se impone al final, también sobre valores publicados antes de endurecerlo. Los documentos se validan dos veces: contra un esquema JSON guardado en la base, con un subconjunto de JSON Schema escrito en PL/pgSQL que sustituye a `pg_jsonschema`, y contra la especificación de cada parámetro (tipo, mínimo, máximo, listas permitidas y prohibidas, nivel que lo puede cambiar). Un documento de más de 16 KB o de más de seis niveles se rechaza sin recorrerlo. La plantilla sembrada es «Presencia reforzada v1» del paquete L1, con biometría, posición continua, ranking de personas y texto informativo obligatorio como suelos fijos, y con los umbrales que la 1.3 dejó en código.

**Emparejado de jornada.** `l1.tramos` recalcula la jornada desde el libro cada vez, aplicando las correcciones aprobadas, y cada tramo lleva la versión de política con la que se evaluó. Estados: válida, sospechosa por corta (por debajo de 120 segundos por defecto, NV), cierre automático, abierta, sin salida, sin entrada y repetido. Solo computa la válida dentro del pase. `l1.revisar_jornadas`, que la 1.8 programará con `pg_cron`, detecta jornadas abiertas pasado su límite (fin del turno publicado más la tolerancia, o 14 horas sin turno), deja una alerta y, si la política lo permite, añade al libro una salida automática de origen servidor, sin autor y con método `cierre_automatico`. También alerta de registros cortos, de eventos fuera de pase y de salidas temporales sin regreso. Repetirla no duplica nada.

**Salida por eventualidad (D-043).** La respuesta de un toque («vuelvo» o «no vuelvo», con categoría opcional) se guarda aparte del libro, enlazada a la salida. Solo la da la persona que salió, puede darla después y es una sola. Las categorías salen de una lista del cliente en la que la plantilla prohíbe los motivos de salud. Una salida que se desvía del fin previsto se marca, y sin respuesta queda «sin motivo», sin otra consecuencia.

**Correcciones por adición.** Propuesta y decisión son tablas distintas de solo inserción, con estados propuesta, aprobada y rechazada. Decide otra persona: el supervisor de la sede o el administrador con segundo factor, nunca quien propuso ni el trabajador afectado, y por encima de siete días de antigüedad solo el administrador. Aprobar añade al libro un evento `correccion.<tipo>` que referencia el original con `corrige_event_id`; el original no cambia.

**Pases temporales.** Los emite el administrador con segundo factor, de 1 a 24 horas, y crean o renuevan un trabajador temporal. El autorizante queda seudonimizado en el pase, en su huella y en la auditoría inmutable. La caducidad solo se amplía con otro pase; acortarla sí se puede.

**Libro de ausencias (D-057).** Cadena SHA-256 propia por cliente, con génesis distinta de la del libro de presencia y verificador. El saldo es la suma de los apuntes. La ausencia solicitada consume saldo al aprobarla otra persona y lo devuelve al cancelarse; la indisponibilidad declarada y la baja registrada no consumen saldo. El choque con un turno ya publicado da aviso y alerta sin bloquear. Los adjuntos guardan solo la huella y la referencia del objeto cifrado, fuera de la cadena, con retención por política, y solo los leen la persona y el administrador con segundo factor; el dispatcher no ve ausencias.

**Cuadrantes, ofertas e intercambios.** El borrador no llega a la persona. Publicar crea una versión numerada con hash encadenado y la anota en la auditoría. La persona solo ve sus turnos de la versión vigente. Antes de aceptar una oferta o un intercambio se comprueban el descanso entre jornadas (12 horas como mínimo, R) y el solapamiento de las dos partes; aprobar vuelve a comprobar, publica una versión nueva y actualiza el borrador para que la próxima publicación no deshaga el cambio.

**Rechazos.** Van al registro existente, `core.registro_seguridad`, con `ledger.registrar_rechazo` y su tope por hora y autor.

## Lo que garantiza, con su prueba

Todas las filas siguientes son [V] en este entorno, en `supabase/tests/database/05_flujos_l1.test.sql` (301 comprobaciones).

| Requisito | Qué se comprueba |
|---|---|
| CLAUDE.md, sección 4 | Matriz de cinco roles por dos clientes sobre las dieciséis tablas, con filas en ambos: cero lecturas ajenas y escritura directa denegada. Sin claim, con claim caducado y como superadministrador sin soporte no se ve nada. Las funciones tampoco cruzan clientes. Una cuenta sin rol vigente en la tabla no actúa aunque el claim lo diga |
| CLAUDE.md, sección 5 | Catorce tablas rechazan modificar, borrar y vaciar, también como propietario. Las cadenas de presencia, auditoría y ausencias verifican al terminar. Una alteración de la cadena de ausencias hecha saltando el disparador se detecta |
| L1-F-18 | Una versión con vigencia futura no cambia el presente; la vigencia retroactiva se rechaza; un evento de ayer se evalúa con la plantilla |
| L1-F-20 | La sede sobrescribe un parámetro delegado, hereda el resto y no toca uno no delegado; si el cliente retira la delegación, el ajuste de la sede deja de aplicarse |
| L1-F-21 y F-33 | Rebajar la conservación, activar la biometría o la posición continua, añadir un método biométrico o una categoría de salud se rechaza y se registra. Un suelo endurecido por la plataforma se impone desde su fecha |
| L1-S-31 | Ranking de personas y posición continua son suelos fijos desactivados |
| L1-S-33 | Un documento de 42 niveles se rechaza sin recorrerlo |
| L1-F-01 a F-06 | Pares de entrada y salida, varios el mismo día, salida sin entrada, doble toque marcado como repetido |
| Registros casi nulos | 30 segundos y cero segundos quedan como sospechosos y no computan |
| L1-F-09 | La salida automática es de origen servidor, sin autor, fechada en el fin previsto o en el límite, y no computa hasta corregirla; corregida, el tramo vuelve a ser válido |
| D-043 | Marca de desviación, «sin motivo», una sola respuesta, solo de la persona, categoría prohibida rechazada, una sola alerta sin regreso y ninguna con regreso |
| L1-F-10 a F-13 | Propuesta, aprobación por otra persona, rechazo, autoaprobación y revisión de lo propio rechazadas y registradas, umbral de antigüedad que exige administrador, original intacto y corrector enlazado, todo conservado |
| L1-F-15 | Pase de 8 horas emitido con autorizante y huella; 25 horas, 0 horas e inicio pasado rechazados; caducidad no ampliable a mano; renovación; fuera del pase no computa y alerta |
| D-057 | Saldo como suma, solicitud que consume, indisponibilidad que no, cancelación que devuelve, saldo insuficiente, autoaprobación rechazada, choque con turno avisado, adjunto visible solo para la persona y el administrador con segundo factor |
| RQ-L4-06 y RQ-L4-08 | Borrador invisible para la persona, versiones encadenadas y auditadas, persona que ve solo la versión vigente, oferta que incumple el descanso rechazada antes de aceptar, cesión e intercambio aprobados por un tercero |

## Resultados reales de los comandos

Ejecutados en este entorno sobre el árbol final [V]:

| Comando | Resultado |
|---|---|
| `npm run lint` | Salida 0, sin avisos |
| `npm run typecheck` | Salida 0 |
| `npm test` | 107 pruebas, 107 pasan, 0 fallan. Sin cambios en el código de Node |
| `npm run licenses` | 487 paquetes, 6 con excepción escrita; todas permitidas. Sin dependencias nuevas |
| `scripts/db-test.sh` | 1057 comprobaciones, todas pasan: 290 de `01_aislamiento`, 18 de `02_catalogo_y_hook`, 197 de `03_libro_inmutable`, 251 de `04_dispositivos` y 301 nuevas de `05_flujos_l1`. Las 756 anteriores siguen pasando |
| `scripts/db-test-restauracion.sh` | Todas pasan. Falló una vez durante la construcción, porque el disparador nuevo sobre `core.trabajador` llamaba a una función de `l1` y la copia solo incluye `app`, `core`, `secure` y `ledger`; la función se movió a `core` |
| `scripts/db-bench-ledger.sh 5 4 3000` | 8 de 8 clientes verificados, unas 3.400 transacciones por segundo, verificación de 6.998 eventos en 1,2 segundos |
| `scripts/db-test-dispositivos-e2e.sh` | 20 de 20 pasos |
| `python3 scripts/db_mutantes_1_3.py` | 31 de 31 mutantes detectados |
| `python3 scripts/db_mutantes_1_5a.py` | 38 de 38 mutantes detectados (resultado de la última ejecución, tras mover la función a `core`) |

Los 38 mutantes rompen a propósito suelos, delegación, vigencia, esquema, ámbito de rol, doble toque, duración mínima, salida automática, regreso, pase, anulación, segunda aprobación, umbral, referencia al original, caducidad, saldo, hash de ausencias, visibilidad de adjuntos, borrador y versiones, auditoría y encadenamiento de cuadrantes, y comprobación de descanso. Uno de ellos, «pase de más de 24 horas», no lo detecta una aserción sino la restricción de la tabla, que aborta la suite; es una segunda barrera, igual que el mutante de contador repetido de la 1.3. Durante la construcción se añadieron cuatro pruebas para que tres reglas que ninguna prueba tocaba quedaran cubiertas: que el dispatcher no escriba, que una cuenta sin rol vigente no actúe y que una salida con regreso no genere alerta.

## Lo que no se pudo comprobar [NV]

1. **Supabase alojado.** Nada se ha ejecutado contra un proyecto real ni por PostgREST. Los esquemas `l1` y `l4` no están expuestos en `supabase/config.toml`, igual que `ledger` y `dispositivos` (B4 de la 1.3).
2. **`pg_jsonschema`.** Si existe en el proyecto alojado, no se ha comprobado que dé los mismos resultados que el validador propio con los esquemas guardados.
3. **Cifras legales.** Cuatro años de conservación y doce horas de descanso vienen de los paquetes del repositorio (R); el texto oficial no se releyó. Los regímenes reducidos del RD 1561/1995 no están modelados. Los demás valores de la plantilla son propuestas (NV).
4. **Concurrencia de las funciones nuevas.** La cadena de ausencias usa el mismo bloqueo por cliente que el libro y la numeración de versiones de cuadrante bloquea la cabecera, pero no se ha ejecutado una prueba de carga concurrente sobre ellas.
5. **Zonas horarias y cambio de hora.** La agrupación de turnos partidos por día usa la zona de la sede; las pruebas usan Europe/Madrid en diciembre y no cubren el día del cambio de hora.

## Riesgo que queda

1. **Medio.** Los umbrales de la 1.3 (ritmo, tope de retenidos, salto de contador y antigüedad) están en la plantilla pero `dispositivos.borde_ingerir` sigue leyendo sus constantes. Hasta conectarlos, cambiar esos parámetros en la política no tiene efecto.
2. **Medio.** La salida automática no computa horas hasta que se corrija, y L1-F-15 se interpreta como «no computa y alerta» en lugar de un rechazo en la ingestión. Son decisiones de producto que debe confirmar un laboralista con el sistema construido.
3. **Medio.** La detección de jornadas abiertas y de eventualidades solo ocurre cuando alguien llama a `l1.revisar_jornadas`. Sin el trabajo programado de la 1.8, no hay alertas ni cierres.
4. **Medio.** La jornada se recalcula entera en cada consulta, con una resolución de política por evento. A la escala de las pruebas es rápido; con meses de eventos por trabajador no se ha medido (L1-R-06 es de la 1.7).
5. **Bajo.** El motivo de corrección y la categoría de salida son códigos cerrados; un caso que no encaje irá a «otro» hasta que exista la tabla borrable de texto libre.
6. **Bajo.** El validador de esquema es un subconjunto de JSON Schema: un esquema que use palabras clave no implementadas (`oneOf`, `$ref`, formatos) las ignoraría. Hoy los esquemas guardados solo usan las implementadas.
7. **Bajo.** Los mutantes de la 1.3 y de la 1.5a no corren en la integración continua; solo se ejecutan a mano.

Riesgos que dejó la revisión de seguridad de IA (D-073) y que se documentan sin cambiar el código:

8. **B3, bajo.** `l1.emitir_pase` en renovación no comprueba que la sede sea la del trabajador temporal ni limita cuántas renovaciones encadenadas de 24 horas se emiten, de modo que un administrador puede mantener a alguien como temporal indefinidamente pase a pase, aunque cada pase queda registrado con su autorizante.
9. **B4, bajo.** Las políticas de lectura usan el claim vigente mientras viva el JWT, igual que en la 1.1: quien pierde su rol sigue leyendo hasta que caduca el token, aunque las funciones que escriben confirman el rol contra la tabla.
10. **B5, bajo.** El supervisor ve las ausencias de categoría `baja` y `ausencia_justificada` de su sede, y que eso sea aceptable depende de lo que D-057 y el dictamen jurídico entiendan como dato de salud; los adjuntos siguen sin llegarle.
11. **B6, bajo.** Una sede con un parámetro delegado puede suavizarlo respecto al valor del cliente dentro de los límites de plataforma; es intencional, pero el cliente debe saberlo al delegar.
12. **B7, bajo.** No hay tope de ausencias por persona, de adjuntos por ausencia ni de intentos `no_valida` por oferta, de modo que una cuenta puede llenar esas tablas; el registro de rechazos sí tiene tope por hora.

## Puntos críticos para el revisor humano

En este orden: `l1.politica_vigente`, `l1.aplicar_suelo` y `l1.validar_valores`; `l1.tramos` y `l1.eventos_efectivos`, comparando con las reglas de D-043; `l1.decidir_correccion` y su orden de comprobaciones; `l1.emitir_pase` y `core.proteger_caducidad_pase`; `l4.apuntar`, `l4.hash_apunte` y `l4.verificar_ausencias`; `l4.comprobar_descanso` y `l4.decidir_oferta`; las políticas de lectura del final de la migración, en especial las de adjuntos y de turnos asignados.

## Correcciones posteriores

Una revisión de seguridad de IA independiente dejó un hallazgo alto (A1), diez medios (M1 a M10) y siete bajos. Se corrigieron A1, M1 a M10, B1 y B2 en la misma migración, con pruebas que fallaban antes y pasan después, y un fallo nuevo que apareció al corregir A1 (identificadores previsibles de los eventos de servidor). Los datos de este informe describen el estado anterior; el estado y las cifras actuales están en `docs/INFORME_CORRECCIONES_SEGURIDAD_1_5A.md` y en D-073.

## Siguiente paso

Una revisión de IA independiente de la 1.5a, como se hizo con la 1.2 y la 1.3. Después, la parte b de la 1.5 (cliente: lectura de placa, cola, texto informativo con aceptación, geocerca local, interfaz común de métodos) y el enlace de los umbrales de la 1.3 con la política.
