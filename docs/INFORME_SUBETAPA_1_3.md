# Informe de la subetapa 1.3: dispositivos, verificador y provisión (pasos 1 a 6, sin hardware)

1 de diciembre de 2026. Rama `claude/eager-dijkstra-a4k5is`, sin commit. **Actualización del mismo día:** una revisión de seguridad de IA encontró fallos en el contrato entre la base, la función de borde y la cola del teléfono; están corregidos y documentados en `docs/INFORME_CORRECCIONES_SEGURIDAD_1_3.md` (D-071), y las cifras de este informe son las anteriores a esa corrección. Marcas: [V] comprobado por Kanten ejecutándolo en este entorno, [R] tomado de una fuente secundaria, [NV] sin comprobar. **Ninguna persona técnica ha revisado este trabajo**, y tampoco lo ha revisado todavía otro agente de IA. Lo construyó un agente siguiendo `docs/PLAN_FASE_1.md` (secciones 6 a 8), la nota `docs/descubrimiento/1_3_dispositivos_y_verificador.md` y las decisiones D-030, D-036, D-039, D-045, D-054, D-062 y D-066. Las decisiones técnicas nuevas están en D-070.

## Qué se construyó

**Vectores y oráculo (paso 1).** `scripts/sdm_oraculo.py` es una implementación propia escrita desde AN12196, AN10922 y RFC 4493 con la librería `cryptography`, que trae su propio AES y su propio CMAC. Reproduce los cuatro vectores de RFC 4493, el ejemplo de diversificación de AN10922, el mensaje de AN12196 con claves a cero (UID `04DE5F1EACC040`, contador 61, MAC `94EED9EE65337086`) y tres mensajes más de las pruebas de sdm-backend, uno de ellos con datos de entrada en el MAC y otro con claves no nulas [V]. Genera `supabase/tests/vectors/sdm_v1.json` y el fixture SQL `vectores_sdm.sql`, con 15 claves derivadas, 25 mensajes de un escenario de placas y 200 mensajes aleatorios para el contraste diferencial, y `comprobar` falla si los archivos no están al día. `scripts/sdm_contraste_sdm_backend.py` pasa esos mensajes por sdm-backend (MIT), descargado aparte y usado solo como programa de desarrollo: acepta los 217 válidos con el mismo UID y contador y rechaza los 651 alterados (MAC, PICCData o clave con un bit cambiado), sin ninguna discrepancia [V].

**Verificador y derivación en la base (paso 2).** La migración `supabase/migrations/20261201000100_dispositivos.sql` escribe en PL/pgSQL con pgcrypto el CMAC, la diversificación de AN10922 (con su rama de relleno, que difiere de CMAC cuando la entrada es corta), el descifrado de PICCData, el MAC de SDM y la derivación `kanten-sdm-v1` descrita en D-070. La clave maestra de cada cliente se guarda solo envuelta con una clave que la base no guarda y que el servicio de confianza fija por transacción. Las pruebas usan maestras y envoltura ficticias. La misma criptografía está en TypeScript sobre WebCrypto (`supabase/functions/_shared/sdm.ts`) y pasa los mismos vectores, de modo que hay tres implementaciones independientes que coinciden: SQL, TypeScript y el oráculo de Python, más sdm-backend como cuarta para el MAC [V].

**Esquema `dispositivos` (paso 3).** Cinco tablas con `tenant_id`, RLS y políticas solo de lectura: `dispositivo`, `codigo_alta`, `placa`, `lectura_placa` (el `contador_visto` del plan, de solo inserción) y `evento_retenido`. Las claves envueltas viven en `secure.clave_maestra_sdm`, sin políticas y sin permisos para nadie de la API. Toda escritura pasa por funciones con `search_path = pg_catalog, pg_temp` y sin `EXECUTE` para `PUBLIC`. La API ejecuta exactamente cuatro funciones y el rol `kanten_borde` siete, que no se solapan. Las acciones de ciclo de vida (emisión de código, alta, revocación, confirmación de borrado, provisión, cambio de estado de placa, revisión de retenidos) van a la cadena inmutable de auditoría con el actor seudonimizado como en el libro, sin cuentas en claro y sin claves.

**Alta, revocación y kill switch (paso 4).** El administrador con segundo factor emite un código de un solo uso que caduca a los 15 minutos. La función de borde comprueba que quien lo canjea posee la clave privada, y la base limita a cinco los intentos por código. La revocación tiene efecto en la petición siguiente, con dos modos, y la orden de borrado se entrega al reconectar con alcance «solo datos de la aplicación» en un móvil personal (D-054). El superadministrador solo revoca con una sesión de soporte abierta.

**Firma ECDSA P-256 (paso 5).** `supabase/functions/_shared/firma.ts` importa la clave SPKI, verifica firmas r ‖ s de 64 bytes, construye los mensajes de alta, de estado y de evento con prefijos distintos, y contiene la lógica de la función de borde con las dependencias inyectadas. El dispositivo firma los bytes UTF-8 exactos del contenido, que es lo que el libro guarda y resume en `hash_dispositivo`. Si la firma verifica, la función llama a `dispositivos.borde_ingerir`, que vuelve a comprobar dispositivo, huella, cuenta, rol, revocación, ritmo, ámbito y placa, y solo entonces llama a `ledger.ingerir` con la firma marcada como verificada, dentro del hash. La entrada de Deno (`supabase/functions/dispositivos/index.ts`) solo conecta piezas y **no se ha ejecutado** [NV].

**Enlace con el libro sin romper sus invariantes.** La fórmula `sha256-v1` no cambia y los eventos de la 1.2 siguen verificando. Solo se reescriben dos funciones del libro: `ledger.extraer` admite la clave opcional `sdm`, con formato cerrado de 32 y 16 hexadecimales, para que el mensaje de la placa quede dentro del contenido firmado, y `ledger.ingerir_evento` rechaza por la vía sin firma el identificador de un dispositivo registrado, cualquier mensaje de placa y, si el cliente activa el módulo `dispositivo_registrado_obligatorio`, todo evento de aparato. Los reintentos de eventos ya guardados siguen contestando duplicado antes de esas reglas. Las 505 comprobaciones de la 1.1 y la 1.2 siguen pasando, y la API de `ledger` sigue siendo de tres funciones [V].

**Estados, épocas y contadores (paso 6).** Placas `en_provision`, `activa`, `reserva`, `revocada` y `retirada`, con las dos últimas finales y el UID único para siempre. La época sube al reprovisionar y los mensajes de la anterior se rechazan. El contador sigue las reglas de D-070: repetido se rechaza, menor nunca visto se retiene, salto grande se marca y alerta, hora antigua se marca.

**Herramienta de provisión como diseño y simulador.** `supabase/functions/_shared/provision.ts` contiene la lógica de la herramienta separada del lector: pide al servidor las cinco claves y las anteriores, cambia las ranuras autenticándose con la clave actual, configura SDM, lee una vez y confirma, y reanuda un corte probando en cada ranura la clave nueva y la anterior. `PlacaSimulada` imita lo que importa a esa lógica, no los APDU. Al probar la reanudación apareció un fallo de diseño real, que se corrigió en la base: pedir claves de una placa que sigue en provisión subía la época y dejaba la placa a medias sin forma de recuperarla; ahora conserva la época.

## Pruebas por requisito

| Requisito | Qué se comprueba | Dónde | Resultado |
|---|---|---|---|
| Puerta: vectores AN12196 | Descifrado, UID, contador 61 y MAC con claves a cero, más tres de sdm-backend | Oráculo, pgTAP 04, `sdm.test.ts` | [V] los valores; [R] su procedencia, porque el PDF de NXP sigue sin poder leerse desde aquí |
| Puerta: vector AN10922 | `A8DD63A3B89D54B37CA802473FDA9175` | Oráculo, pgTAP, TypeScript | [V] que tres implementaciones coinciden; [NV] frente a las p.7 y 8 del PDF |
| Puerta: dos contrastes fieles a NXP | sdm-backend y oráculo propio con `cryptography` | `sdm_contraste_sdm_backend.py`, `sdm_oraculo.py` | [V] 217 aceptados, 651 rechazados, 0 discrepancias |
| L1-S-01 | Mismo mensaje con otro `event_id` | pgTAP, extremo a extremo | [V] rechazado por contador visto |
| L1-S-02 | Desde otro dispositivo registrado con firma válida | pgTAP | [V] rechazado |
| L1-S-03 | Contador menor nunca visto | pgTAP | [V] retenido para revisión y después contado como visto |
| L1-S-04 | PICCData de otra lectura o con un dígito cambiado | pgTAP, TypeScript, sdm-backend | [V] rechazado |
| L1-S-05 | MAC alterado, MAC recortado, UID cifrado de otra placa | pgTAP, extremo a extremo | [V] rechazado |
| L1-S-06 | UID de una placa copiado sin sus claves; mensaje de otro cliente | pgTAP | [V] en software; [NV] con una etiqueta clonada real |
| L1-S-08 | Mensaje guardado y presentado tras otras lecturas; hora declarada antigua | pgTAP | [V] detectado por contador y marcado por antigüedad; ver riesgo 3 |
| L1-S-23 | Dispositivo no registrado, otra clave, otro cliente | pgTAP, `firma.test.ts`, extremo a extremo | [V] rechazado y registrado |
| L1-S-24 | Petición tras la revocación | pgTAP, extremo a extremo | [V] rechazo inmediato (26 ms en local); [NV] los 60 segundos con red y móvil reales |
| L1-S-25 | Evento declarado anterior a la revocación | pgTAP | [V] retenido; admitido solo por otro administrador |
| L1-S-26 y F-28 | Placa en reserva, revocada, en provisión, activa | pgTAP | [V] solo la activa autentica; las demás alertan |
| L1-S-32 | Ritmo por dispositivo | pgTAP | [V] el evento 61 del minuto no entra; desde D-071 vuelve como «reintentar» con los segundos de espera, no como rechazo definitivo |
| L1-S-39 | Salto grande y contador máximo de 24 bits | pgTAP | [V] marcado sin denegar; [NV] miles de lecturas con una placa real |
| L1-F-29 | El UID antiguo no se reasigna | pgTAP | [V]; el método alternativo durante la sustitución es de la 1.5 |
| L1-F-31 | Segundo uso, caducidad, intentos, cuenta distinta | pgTAP, extremo a extremo | [V] |
| CLAUDE.md, sección 4 | Matriz de cinco roles y dos clientes sobre las cinco tablas, dos veces | pgTAP | [V] cero cruces |
| Firma ECDSA | 262 vectores de Wycheproof, clave no exportable, contraste con `cryptography` en los dos sentidos, firmas y claves malformadas | `firma.test.ts` | [V] en Node 22.23.5; [NV] en Deno |
| Provisión | Placa nueva, reprovisión, corte y reanudación, placa ajena | `provision.test.ts`, extremo a extremo | [V] con placa simulada; [NV] con lector y placa reales |

Cifras: 725 comprobaciones pgTAP pasan (505 previas y 220 nuevas en `04_dispositivos.test.sql`), 95 pruebas de Node (18 nuevas), 12 pasos del extremo a extremo (`scripts/db-test-dispositivos-e2e.sh`), y los 23 mutantes de `scripts/db_mutantes_1_3.py` se detectan todos. Uno de ellos, quitar la comprobación de contador repetido, no lo detecta una aserción sino la clave primaria de `lectura_placa`, que aborta la transacción: es una segunda barrera y no una prueba de la regla. El extremo a extremo usa una clave WebCrypto no exportable, la lógica real de la función de borde, la herramienta de provisión con una maestra generada al azar dentro de la base, 30 lecturas nuevas generadas en TypeScript que el verificador SQL acepta, y un verificador externo que vuelve a comprobar la firma con lo que guarda el libro. Tipos, análisis de estilo y licencias pasan. La integración continua ejecuta además el oráculo y el extremo a extremo, pero no se ha visto pasar en GitHub.

Corrección colateral: dos pruebas de la 1.2 fallaban desde el 1 de diciembre porque fijaban la partición de noviembre. Se cambiaron para usar el mes en curso, sin tocar la migración.

## Cómo se prueba en el Mac del propietario

En Linux basta `scripts/db-test.sh` (PostgreSQL 16 con pgTAP), `scripts/db-test-dispositivos-e2e.sh`, `npm test` y `python3 scripts/sdm_oraculo.py comprobar`. En el Mac, con Supabase CLI y Docker, `supabase db reset` aplica las tres migraciones y `scripts/db-test-supabase-local.sh` ejecuta las cuatro suites dentro del contenedor. Esa combinación no se ha ejecutado para la 1.3 [NV]: depende de que pgcrypto esté en el esquema `extensions`, como en los proyectos de Supabase, y de que la migración pueda crear el rol `kanten_borde`.

## Lo que no se pudo comprobar [NV]

1. **Placas y lectores reales (pasos 7 y 8).** Provisión con lector USB, compatibilidad del lector con la autenticación de NTAG 424 DNA, plantilla NDEF y desplazamientos, incremento real del contador, lecturas múltiples por toque, clonado físico. Exigen comprar un lote mínimo y lectores, que es aprobación del propietario, y la aprobación 10 antes de cualquier lote de producción. La capa de APDU se hará adaptando ntag424-pcsc con pyscard.
2. **Deno y Supabase alojado.** La entrada de la función de borde no se ha ejecutado, las versiones de sus dependencias son una propuesta, y no se ha comprobado WebCrypto en Deno con Wycheproof, la conexión directa con el rol `kanten_borde`, ni pgcrypto en un proyecto real.
3. **Móviles.** La clave no exportable y su persistencia en Android e iPhone reales, y la revocación en menos de 60 segundos con red.
4. **PDF de NXP.** AN12196 y AN10922 no se pudieron releer. Los valores coinciden entre implementaciones independientes y con sdm-backend, pero el de AN10922 sigue sin contrastar con la fuente.

## Riesgo que queda

1. **Alto, de confianza.** El indicador de firma verificada depende de la credencial de `kanten_borde`. Quien la tenga puede registrar eventos como verificados para cualquier dispositivo registrado. Se mitiga con una credencial solo en los secretos de la función, sin LOGIN en la migración, y con la revisión humana, pero no se elimina.
2. **Alto hasta que se active el módulo.** La vía sin firma de la 1.2 sigue abierta por defecto para aparatos no registrados. Para el piloto hay que activar `dispositivo_registrado_obligatorio` en cada cliente.
3. **Medio.** Un mensaje guardado y presentado antes de que nadie más lea la placa se acepta, porque la placa no lleva hora. La antigüedad solo se puede marcar con la hora que declara el dispositivo. Es el motivo del ancla de tiempo del plan.
4. **Medio.** La frontera de la revocación usa la hora declarada. Un móvil robado puede declarar una hora anterior y su evento queda retenido, no aceptado, de modo que el daño es carga de revisión. La revisión humana de retenidos no tiene interfaz hasta la 1.7.
5. **Medio.** La clave de envoltura llega a la base por un parámetro de sesión. No se guarda, pero un registro de sentencias mal configurado en el servidor podría recogerla si alguien la fijara con un `SET` en lugar de `set_config` dentro de una función. Hay que revisar la configuración de registros del proyecto.
6. **Medio.** La custodia de la maestra fuera de la base, su copia sellada, su rotación y la reanudación tras rotar están sin procedimiento (aprobación 10). Si se rota la maestra durante una provisión cortada, la reanudación falla sin tocar la placa.
7. **Bajo.** El umbral del salto de contador (50), el de antigüedad (12 horas) y el ritmo (60 por minuto) son fijos en el código. Deben pasar a la política versionada de la 1.5.
8. **Bajo.** Siguen abiertos de la tercera revisión del libro el texto libre codificado en base64 (B7) y el rechazo sin rastro de eventos de un rol dado de baja, que no tocan a esta subetapa.

### Supuestos y riesgos añadidos tras la revisión de seguridad (01-12-2026, D-071)

Una revisión de seguridad de IA, posterior a este informe, dejó tres hallazgos altos (A1 a A3), siete medios (M1 a M7) y ocho bajos (B1 a B8). A1, A2, A3, M1, M2, M4 y M5 se corrigieron con pruebas que fallaban antes y pasan después (`docs/INFORME_CORRECCIONES_SEGURIDAD_1_3.md`). Los demás quedan aquí como supuestos y riesgos.

9. **Medio, de configuración (M3).** La función de borde fija la clave de envoltura con `select set_config('kanten.kek_sdm', $1, true)` dentro de cada transacción. El valor no queda en la base, pero viaja como parámetro de una sentencia, y PostgreSQL puede escribir los parámetros de las sentencias en su registro si el servidor tiene `log_statement = 'all'` (o `'mod'` con otras sentencias), si `log_min_duration_statement` registra la sentencia por lenta, o si un error se registra con sus parámetros [NV: comportamiento descrito de memoria, sin comprobarlo en este entorno ni en Supabase]. Supuesto: en el proyecto real esos ajustes no registran sentencias del rol `kanten_borde`, y quien tiene acceso a los registros de Postgres está dentro de la base de confianza. Antes del piloto hay que leer la configuración de registros del proyecto de Supabase (y su extensión de auditoría si la tiene activada), fijar para `kanten_borde` que no se registren sentencias ni parámetros si la plataforma lo permite, y comprobarlo con una sentencia de prueba y una clave ficticia. Alternativa si no se puede garantizar: desenvolver la maestra en la función de borde y pasar a la base solo claves de placa derivadas, lo que cambia el reparto de la criptografía de D-070.
10. **Medio, de alcance (M6).** El cifrado de la cola en IndexedDB usa una clave WebCrypto no exportable que se guarda en la misma IndexedDB del mismo origen. Lo que protege de verdad: que el contenido no se lea en claro en las herramientas del navegador ni en una copia de los archivos de la base hecha sin la clave, y que un texto cifrado movido a otro registro no se descifre. Lo que no protege: el código que se ejecute en ese origen (una inyección de script puede descifrar con la clave aunque no pueda exportarla), ni quien tenga acceso al almacenamiento del navegador en el dispositivo, porque el navegador guarda el material de la clave junto a los datos [NV: el formato en disco depende del navegador y no se ha inspeccionado]. Supuesto: la protección fuerte llega con el SQLite cifrado y la clave en Keychain o Keystore del contenedor nativo (paso 2 pendiente de las apps), y hasta entonces el cifrado en IndexedDB es una defensa en profundidad, no una barrera.
11. **Medio, de confianza (M7).** El administrador del cliente con segundo factor recibe, al provisionar, las cinco claves de la época en curso de cada placa que provisiona, y la clave de metadatos del cliente, que es la misma para todas sus placas. Con ellas puede fabricar mensajes válidos de esas placas, es decir, fichajes que parecen de presencia física, hasta que se reprovisionen; con la de metadatos puede leer el UID y el contador de cualquier placa de su cliente, pero no fabricar su MAC. Volver a pedir las claves de una placa activa sube la época y la deja en provisión, lo que deja de funcionar a la vista de todos y queda en la auditoría. Supuesto de confianza: el administrador del cliente es de confianza para las placas de su propio cliente, y la herramienta de provisión no conserva las claves después de escribirlas [NV: la herramienta real con lector no existe todavía]. Mitigaciones posibles en la 1.5: doble control para provisionar, reprovisión periódica y alerta cuando un mismo administrador provisiona y después ficha con esas placas.

Los ocho hallazgos bajos, una línea cada uno:

12. **B1.** Pendiente: el encargo nombra B1 a B8 sin su texto y el repositorio no contiene la revisión, de modo que no se redactan aquí para no inventarlos.
13. **B2.** Pendiente por el mismo motivo.
14. **B3.** Pendiente por el mismo motivo.
15. **B4.** Pendiente por el mismo motivo.
16. **B5.** Pendiente por el mismo motivo.
17. **B6.** Pendiente por el mismo motivo.
18. **B7.** Pendiente por el mismo motivo. No confundir con el B7 de la tercera revisión del libro citado en el punto 8.
19. **B8.** Pendiente por el mismo motivo.

El punto 7 queda ampliado: el tope de 50 retenidos pendientes por dispositivo y el límite propio de la cola de 50 eventos por minuto son también fijos y deben pasar a la política versionada de la 1.5.

## Puntos críticos para el revisor humano

En este orden: `dispositivos.cmac`, `dispositivos.an10922`, `dispositivos.sdm_mac` y `dispositivos.k_placa` contra los vectores; `dispositivos.verificar_sdm`; `dispositivos.borde_ingerir` y el orden de sus comprobaciones; las dos funciones del libro reescritas al final de la migración, comparándolas con las de la 1.2; `dispositivos.maestra`, la envoltura y el parámetro `kanten.kek_sdm`; los permisos del final de la migración; y `supabase/functions/_shared/firma.ts`. Después, la credencial de `kanten_borde` en el entorno real.

## Siguiente paso

Una revisión de IA independiente de esta subetapa, como se hizo con la 1.2, antes de construir encima. En paralelo, la 1.4 sigue esperando los móviles del propietario, y los pasos 7 y 8 esperan la aprobación de las fichas de hardware.
