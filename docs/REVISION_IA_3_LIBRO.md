# Tercera revisión de IA del libro de eventos inmutable (subetapa 1.2)

28 de noviembre de 2026. Rama `claude/eager-dijkstra-a4k5is`. Revisor: un agente de IA con contexto limpio, que no vio cómo se construyó el libro. **No es la revisión de una persona técnica y no la sustituye.** Marcas: [V] reproducido ejecutándolo en un PostgreSQL 16 temporal con el entorno simulado de Supabase, [NV] solo lectura o razonamiento.

## Método

Esta revisión no se limitó a leer. Ejecutó `scripts/db-test.sh` (489 de 489 comprobaciones pasan [V]), levantó después una instancia temporal propia con los mismos pasos y escribió ataques nuevos en SQL contra ella como `anon`, como `authenticated` con claims de operario, supervisor, dispatcher, administrador con y sin segundo factor y superadministrador, con claims forjados, y como propietario. Contrastó `scripts/ledger-ref.mjs` con `ledger.hash_evento`, `ledger.hash_dispositivo`, `ledger.genesis` y `ledger.raiz_merkle` con 18.000 casos aleatorios y adversariales y 800 árboles. Lanzó sesiones concurrentes reales con `pgbench` y `psql` sobre la ingesta, el sellado de lotes, los puntos de control, las cabeceras y el verificador. Todos los datos son sintéticos. No se modificó ningún archivo existente y no hay commit.

No se repiten los hallazgos ya corregidos en D-030, D-033 y D-035, ni los límites que la guía declara conocidos. Cuando un punto roza uno de ellos se dice en qué se diferencia.

### Preparación común de las pruebas

Todas las pruebas de este informe se ejecutan con `psql` como `postgres` sobre una base con las dos migraciones aplicadas, dentro de una transacción que termina en `rollback`, tras cargar el fixture y esta ayuda:

```sql
begin;
\ir supabase/tests/database/fixtures/nucleo.sql
create table tests.w as
  select 'a1'::text n, worker_ref from core.trabajador where id = tests.id('tr-a1')
  union all select 'a2', worker_ref from core.trabajador where id = tests.id('tr-a2')
  union all select 'b1', worker_ref from core.trabajador where id = tests.id('tr-b1');
grant select on tests.w to authenticated;
create function tests.c(p_k text, p_worker text, p_dev text default 'd', p_seq int default 1,
                        p_prev text default repeat('0',64), p_extra jsonb default '{}')
returns text language sql stable as $$
  select (jsonb_build_object('event_id', md5('e:'||p_k)::uuid, 'origen','aparato',
    'device_id', md5('dev:'||p_dev)::uuid, 'device_seq', p_seq, 'device_prev_hash', p_prev,
    'worker_ref', (select worker_ref from tests.w where n = p_worker), 'event_type','entrada',
    'schema_version',1, 't_wall','2026-11-27T08:00:00+01:00', 't_mono',1000, 'boot_id', md5('boot')::uuid,
    'declared_time_quality','anclada', 'declared_metodo','nfc_sdm', 'declared_g_level',3) || p_extra)::text $$;
grant execute on function tests.c(text,text,text,int,text,jsonb) to authenticated;
```

Para levantar la base sin que se destruya al terminar basta copiar los pasos de `scripts/db-test.sh` hasta el bucle de migraciones y omitir `pg_prove` y la limpieza.

## (a) Debe cambiar antes de construir encima

### A1. El verificador da por bueno un libro sustituido entero aunque se le aporten las cabeceras externas auténticas [V]

El informe de la subetapa afirma que reescribir la cadena «solo lo delata una cabecera guardada fuera de la base». Eso es cierto si el atacante reescribe desde el génesis, pero deja de serlo si coloca delante un punto de control inventado. `ledger.verificar_cadena` trata una cabecera externa anterior al primer evento conservado y sin punto de control en esa secuencia como «no verificable» (`v_cab_nv`) y sigue adelante, y acepta como respaldo del punto de control inicial una fila de `ledger.cabecera_externa` cuya fecha el mismo atacante escribe. El resultado es `ok: true` con las cabeceras verdaderas en la mano. La comparación `registrada_en <= creado_en` que introdujo D-035 no protege frente a un propietario, porque ambas columnas las escribe quien manipula.

Prueba (tras la preparación común):

```sql
select tests.actuar('operario','a');
select count(ledger.ingerir_evento(tests.c('o'||i,'a1','dev'||i))) from generate_series(1,10) i;
reset role;
select ledger.sellar_lote(tests.id('tenant-a'));
select ledger.publicar_cabecera(tests.id('tenant-a'),'externo')->>'hash' as h10 \gset
-- h10 es la copia que vive fuera de la base. Ahora el propietario destruye el libro:
set local session_replication_role = replica;
delete from ledger.evento where tenant_id = tests.id('tenant-a');
delete from ledger.evento_clave where tenant_id = tests.id('tenant-a');
delete from ledger.lote where tenant_id = tests.id('tenant-a');
delete from ledger.cabecera_externa where tenant_id = tests.id('tenant-a');
insert into ledger.punto_control (tenant_id, seq, hash, raiz_lote, creado_en)
  values (tests.id('tenant-a'), 20, sha256('inventado'), sha256('inventado2'), now() - interval '1 day');
insert into ledger.cabecera_externa (tenant_id, seq, hash, destino, registrada_en)
  values (tests.id('tenant-a'), 20, sha256('inventado'), 'externo', now() - interval '2 days');
set local session_replication_role = origin;
-- eventos falsos escritos con la función legítima, que continúa desde el punto inventado:
select ledger.ingerir(tests.id('tenant-a'), tests.c('falso'||i,'a2','devf'||i), null, null, false, null)->>'seq'
  from generate_series(1,3) i;
select ledger.verificar_cadena(tests.id('tenant-a'),
         jsonb_build_array(jsonb_build_object('seq',10,'hash',:'h10'))) - 'detalle' - 'alertas_dispositivo';
```

Resultado obtenido: `"ok": true, "n_eventos": 3, "ultima_seq": 23, "discrepancias": 0, "inicio_respaldado_por": "cabecera_en_la_base", "cabeceras_no_verificables": 1`. El administrador del cliente recibe el mismo `ok: true` por `ledger.verificar_mi_cadena()` [V].

Cambio que se propone: cuando se aportan cabeceras externas, una cabecera aportada que no se puede contrastar debe contar como discrepancia, y el punto de control inicial debe estar respaldado por una de las aportadas. El respaldo `cabecera_en_la_base` no debería producir `ok: true` en ningún caso, sino un estado distinto y visible, porque quien puede fabricar el punto de control puede fabricar la fila que lo respalda. Conviene una prueba y un mutante para cada rama.

### A2. Un tipo temporal suplanta a los de `pg_catalog` dentro de las funciones `SECURITY DEFINER` y ejecuta código del llamante como propietario [V]

La guía dice que todas las funciones llevan `search_path` vacío y que una prueba lo comprueba. Con `search_path = ''` PostgreSQL sigue buscando primero en el esquema temporal de la sesión los nombres de tablas y de tipos. Las funciones del libro y las de `app` declaran variables y hacen conversiones con nombres de tipo sin esquema (`uuid`, `jsonb`, `text`, `bytea`), y el rol `authenticated` tiene el privilegio `TEMP` sobre la base [V]. Una sesión que pueda ejecutar DDL como `authenticated` crea un dominio temporal llamado `uuid` con una restricción `CHECK` que llama a una función suya, y esa función se ejecuta como `postgres` en cuanto llama a cualquiera de las tres funciones de la API.

```sql
select tests.actuar('operario','b');   -- current_user = authenticated
create function pg_temp.f(pg_catalog.uuid) returns boolean language plpgsql as $$
begin
  raise notice 'código del llamante como % ; eventos de todos los clientes: % ; claves en secure: %',
    current_user,
    case when current_user <> 'authenticated' then (select count(*) from ledger.evento) end,
    case when current_user <> 'authenticated' then (select count(*) from secure.clave_trabajador) end;
  return true;
end $$;
create domain pg_temp.uuid as pg_catalog.uuid check (pg_temp.f(value));
select count(*) from ledger.leer_eventos();
```

Resultado obtenido: `NOTICE: código del llamante como postgres`, con el recuento de eventos de todos los clientes y de las claves de `secure`. Es una escalada completa a propietario, que rompe el aislamiento entre clientes y la inmutabilidad a la vez.

Condición necesaria, que limita la gravedad: hace falta una sesión capaz de ejecutar `CREATE DOMAIN` como `authenticated`. PostgREST no ejecuta DDL, de modo que por la API REST de Supabase no se alcanza [NV, no se probó contra Supabase real]. Sí se alcanza desde cualquier función futura que ejecute SQL dinámico con datos del usuario, desde una conexión directa con ese rol o desde una herramienta interna. Lo coloco en esta lista porque el patrón se va a copiar en cada función nueva de la 1.3 y el arreglo es barato.

Cambio que se propone, comprobado [V]: fijar `set search_path = pg_catalog, pg_temp` en **todas** las funciones de `app`, `core` y `ledger`, no solo en las `SECURITY DEFINER`, porque las auxiliares sin esa marca (`app.current_tenant_id`, `ledger.extraer`) se ejecutan con la identidad del propietario cuando las llama una función que sí la lleva. Con solo `ledger.leer_eventos` corregida el ataque seguía funcionando a través de `app.current_tenant_id` [V]. Como segunda barrera, `revoke temporary on database ... from public` impide crear el dominio [V en la base de pruebas, NV en Supabase]. La prueba de catálogo debería exigir ese valor exacto y no solo que exista un `search_path`.

### A3. La línea que retira `EXECUTE` por defecto en el esquema `ledger` no hace nada [V]

La línea 22 de la migración (`alter default privileges in schema ledger revoke execute on functions from public, ...`) no tiene efecto, porque PostgreSQL no permite retirar por esquema un privilegio que se concede de forma global. `pg_default_acl` queda vacío tras aplicar las migraciones [V]. Toda función que una migración futura cree en `ledger` nace ejecutable por `PUBLIC`, y `authenticated` tiene `USAGE` sobre el esquema.

```sql
select count(*) from pg_default_acl;                                  -- 0
create function ledger.futura_interna(p_tenant uuid) returns int
  language sql security definer set search_path = '' as $$ select 1 $$;
select has_function_privilege('authenticated','ledger.futura_interna(uuid)','execute'),   -- t
       has_function_privilege('service_role','ledger.futura_interna(uuid)','execute');    -- t
select tests.actuar('operario','a');
select ledger.futura_interna(tests.id('tenant-b'));                   -- 1: un operario la ejecuta
```

Hoy no hay ninguna función expuesta de más, porque la migración termina con un `revoke` sobre todas las existentes [V], y la prueba de catálogo detectaría una función `SECURITY DEFINER` nueva sin retirar. No detectaría una función interna sin esa marca que no se llame `ingerir`, `sellar_lote` o `verificar_cadena`. La 1.3 añade funciones a este esquema, así que conviene corregirlo antes: `alter default privileges for role postgres revoke execute on functions from public` sin la cláusula `in schema` deja las funciones nuevas sin permiso para `authenticated` [V], y la prueba debería enumerar todas las funciones del esquema frente a la lista de tres.

### A4. El reintento de un evento ya guardado devuelve un error definitivo si entre tanto cambió el estado [V]

`ledger.ingerir` comprueba el trabajador, la zona y la corrección antes de comprobar la idempotencia, y `ledger.ingerir_evento` comprueba el rol y el ámbito antes de llamarla. Un dispositivo que pierde la respuesta y reenvía el mismo evento recibe `duplicado` solo si nada cambió. Si el administrador movió al trabajador de sede, borró la zona o reasignó la cuenta, el reintento recibe un error `42501` aunque el evento está guardado, y el cliente no puede distinguirlo de un rechazo real. CLAUDE.md sección 8 pide reintentos idempotentes, y la cola sin red de la 1.4 se va a construir sobre esta respuesta.

```sql
select tests.actuar('operario','b');
select ledger.ingerir_evento(tests.c('r1','b1','rdev',1,repeat('0',64),
         jsonb_build_object('zona_id', tests.id('zona-b1'))))->>'estado';            -- creado
reset role;
insert into core.sede (id, tenant_id, nombre) values (tests.id('sede-b2'), tests.id('tenant-b'), 'Sede B2');
update core.trabajador set sede_id = tests.id('sede-b2') where id = tests.id('tr-b1');
select tests.actuar('operario','b');
select ledger.ingerir_evento(tests.c('r1','b1','rdev',1,repeat('0',64),
         jsonb_build_object('zona_id', tests.id('zona-b1'))));
-- ERROR 42501: La zona no pertenece al cliente o a la sede del trabajador
```

Cambio que se propone: resolver la idempotencia justo después de tomar el bloqueo del cliente y antes de las comprobaciones que dependen de estado que puede cambiar. No abre un oráculo nuevo, porque solo devuelve `duplicado` a quien presenta el contenido idéntico. Gravedad media.

### A5. El libro guarda juntos, en claro y dentro del hash, el seudónimo del trabajador y su cuenta, y la auditoría guarda texto libre e identificadores de usuario [V los hechos, NV la valoración jurídica]

D-033 retiró de la auditoría el seudónimo y la cuenta de un trabajador porque juntos «enlazaban para siempre persona y seudónimo». El propio libro hace ese enlace en cada fichaje que registra el operario: `ledger.evento.registrado_por` es el identificador de la cuenta de `auth.users`, está en la misma fila que `worker_ref` y entra en la fórmula del hash, de modo que no se puede borrar ni anular sin romper la cadena. Tres hechos más, todos reproducidos:

* La auditoría de `core.rol_usuario` guarda `user_id` en claro, y la de `core.sede` y `core.zona` guarda `nombre`, que es texto libre. En servicios a domicilio el nombre de una sede puede ser el de una persona y su dirección.
* La huella de la cuenta en la auditoría de `core.trabajador` es un SHA-256 sin sal del identificador. Quien tenga la lista de usuarios la revierte con una consulta, de modo que es un seudónimo reversible por el responsable y no un dato anónimo.
* Tras borrar `core.trabajador_pii` y la clave en `secure.clave_trabajador`, que es el «borrado por destrucción de clave» del diseño, los eventos conservan un `worker_ref` estable que agrupa todos los fichajes de la persona y la cuenta en claro.

```sql
select tests.actuar('operario','b');
select ledger.ingerir_evento(tests.c('p1','b1','pdev'))->>'estado';
select tests.actuar('admin_tenant','b');
insert into core.sede (tenant_id, nombre) values (tests.id('tenant-b'), 'Domicilio de Dña. Persona Ficticia, c/ Inventada 1');
update core.trabajador set user_id = null where id = tests.id('tr-b1');
reset role;
select worker_ref, registrado_por from ledger.evento where tenant_id = tests.id('tenant-b');   -- seudónimo y cuenta juntos
select objeto, despues from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') order by seq desc limit 2;
select u.email from ledger.auditoria_admin a join auth.users u
    on encode(sha256(convert_to(u.id::text,'UTF8')),'hex') = a.antes::jsonb->>'cuenta'
 where a.objeto = 'core.trabajador' and a.accion = 'update';                                   -- la huella se revierte
delete from core.trabajador_pii where trabajador_id = tests.id('tr-b1');
delete from secure.clave_trabajador where trabajador_id = tests.id('tr-b1');
select count(*), count(registrado_por) from ledger.evento
 where worker_ref = (select worker_ref from tests.w where n = 'b1');                           -- siguen ahí
```

Va en esta lista porque `registrado_por` forma parte de la fórmula `sha256-v1`, y la fórmula no se puede cambiar una vez haya datos. La decisión que hay que tomar ahora es si el autor entra en el hash como identificador de cuenta en claro o como un seudónimo con clave que se pueda destruir, por ejemplo un HMAC con una clave por cliente o por trabajador. Lo mismo vale para la huella de la auditoría. Si el dato seudonimizado sigue siendo dato personal a efectos del RGPD y si la retención de cuatro años cubre también la auditoría son preguntas para el dictamen [NV]. Lo que sí es un hecho es que hoy la auditoría no tiene ningún mecanismo de retención ni de punto de control, y que un cliente que se da de baja no se puede borrar: `delete from core.tenant` falla por las claves foráneas y las tablas son de solo inserción [V].

## (b) Puede esperar, con su motivo

**B1. Borrar el principio del libro antes de tiempo es indistinguible de la retención, incluso con respaldo fuerte [V].** Cualquier cabecera publicada sirve de punto de corte legítimo. Con diez eventos de hace unos segundos, un lote, su cabecera copiada fuera y `crear_punto_control(tenant, 10)`, el propietario borra los eventos 1 a 10 y el verificador responde `ok: true` con `inicio_respaldado_por: cabecera_externa_aportada`. La cabecera prueba que el hash de la posición 10 era ese, no que hubieran pasado cuatro años. Puede esperar a la 1.8 porque depende del procedimiento de retirada, que no existe, pero debe declararse como límite desde ahora. Propuesta: que la cabecera publicada fuera y el punto de control incluyan la hora de recepción del evento, de modo que el verificador pueda señalar un corte más joven que el plazo de retención.

**B2. La cadena de auditoría de administración no tiene ningún ancla externa [V].** `publicar_cabecera` solo cubre eventos. Borrar la última fila de `ledger.auditoria_admin`, que en la prueba era el alta de un pase temporal con su autor, deja `verificar_auditoria` en `ok: true`, y vaciarla entera también. CLAUDE.md sección 6 pide registrar de forma inmutable quién autorizó cada pase, y hoy esa garantía frente a un propietario es nula. D-033 ya anotó que nadie llama a `verificar_auditoria`. Lo nuevo es que no hay cabecera, lote ni punto de control para esa cadena, y que `cabecera_externa` no tiene columna para distinguir de qué cadena es. Va con el trabajo programado de la 1.8.

**B3. El resultado de la verificación se puede sembrar, y `verificar_mi_cadena` no confirma el rol [V].** Una fila insertada por el propietario en `ledger.verificacion` con `ok: true` es lo que recibe el administrador durante una hora, marcada solo con `de_cache: true`, mientras `verificar_cadena` señala `hash_no_coincide`. Además, a diferencia de `ingerir_evento` y `leer_eventos`, esta función se fía del claim: un usuario sin fila en `core.rol_usuario` con claim de administrador y `aal2` verifica y escribe en `ledger.verificacion` [V]. En producción el claim va firmado, así que el caso real es un administrador revocado con el token aún vigente. Puede esperar porque no cruza clientes.

**B4. Interbloqueo al crear la partición del mes [V].** Tras borrar la partición del mes en curso, ocho envíos simultáneos de dos clientes produjeron un `deadlock detected` en cada uno de doce ensayos (12 de 96 envíos fallidos). Cada sesión ya tiene un bloqueo de lectura sobre `ledger.evento` cuando pide el exclusivo para crear la partición. D-033 conoce el bloqueo fuerte. Lo nuevo es que no solo retrasa, sino que aborta fichajes de otros clientes, y que `asegurar_particion` solo captura `duplicate_table`. Hay particiones creadas hasta noviembre de 2029, de modo que puede esperar al trabajo programado de la 1.8.

**B5. Una corrección que llega antes que el evento corregido se rechaza [V].** Devuelve `22023: El evento corregido no existe en el cliente`. La cadena de dispositivo admite llegadas sin orden y las correcciones no. Corresponde a las reglas de la 1.5.

**B6. El contenido aceptado no es canónico [V].** Se aceptan `3e0` y `0.3e1` como nivel de garantía, `-0` y `1e17` como `t_mono`, `T24:00:00` y segundos `60` en `t_wall`, y escapes `a` en claves y valores. La idempotencia funciona en todos los casos y las claves repetidas mediante escape se rechazan [V]. El riesgo es que un verificador independiente escrito en otro lenguaje no pueda reproducir las columnas a partir del contenido sin imitar el análisis numérico y de fechas de PostgreSQL: `Date.parse` de Node devuelve `NaN` para el segundo 60. D-033 ya anotó los exponentes. Añado la hora y los escapes. Es más barato exigir forma canónica antes de que haya datos.

**B7. Cabe texto libre codificado [V].** El alfabeto de `anchor_type`, `anchor_proof` y `time_anchor_id` es el de base64. Un evento con una frase con nombre, dirección y un dato de salud inventados, codificada en base64 dentro de `anchor_proof`, se aceptó. Con tres campos de 255 caracteres, veinte motivos de 64 y una firma de 128 bytes sin verificar caben unos dos kilobytes arbitrarios por evento en un libro que no se borra. El informe declara el riesgo con el ejemplo `JuanPerez`. La magnitud real es mayor. Se cierra al fijar el formato de cada campo en la 1.3.

**B8. El administrador y el dispatcher fichan por cualquier trabajador sin segundo factor [V].** Queda constancia en `registrado_por`. El registro de jornada existe para impedir que el empleador fabrique fichajes, así que conviene decidir en la 1.5 si esos eventos deben llevar otro `origen` o exigir `aal2`.

**B9. `on conflict do nothing` oculta divergencias [NV].** `crear_punto_control` y `publicar_cabecera` devuelven el valor calculado en el momento aunque ya exista una fila distinta para esa secuencia. Deberían comparar y fallar.

**B10. Restos menores.** `ledger.evento_clave` declara dos veces `unique (tenant_id, seq)` y su comentario promete una unicidad de `device_seq` que no existe, de forma coherente con la bifurcación [V, solo hay una restricción en el catálogo]. Con `standard_conforming_strings = off` el verificador falla con un error de codificación en lugar de dar un resultado falso [V]. Un alta de 5.000 trabajadores en una sentencia retiene el bloqueo del cliente unos 2,4 segundos [V]. `leer_eventos` usa la sede actual del trabajador, de modo que un supervisor ve el historial anterior de quien llega a su sede [NV].

## (c) Leído sin objeciones, y lo que no pude comprobar

**Fórmula del hash.** No encontré dos entradas distintas con la misma preimagen ni una misma entrada con dos hashes. Todos los campos son de ancho fijo o llevan longitud, el nulo se distingue del vacío y del identificador nulo, y `prev` tiene 32 bytes por restricción de tabla [NV el análisis]. Node y SQL coincidieron en 18.000 de 18.000 casos de `hash_evento`, `hash_dispositivo` y `genesis`, con cadenas Unicode en formas NFC y NFD, caracteres de ancho cero, planos astrales, cadenas vacías y nulas, firmas de 0 a 128 bytes, secuencias en los extremos de 64 bits y fechas de los años 100 a 9999 con microsegundos y zonas de `-13:59` a `+14:00` [V]. El árbol por niveles coincidió con SQL y con la definición recursiva de la RFC 6962 en 800 árboles de 1 a 600 hojas [V]. El verificador da el mismo resultado con otra zona horaria y otro `DateStyle` de sesión [V].

**Aislamiento por la API.** `anon` no alcanza el esquema. Un claim con el cliente o el rol cambiados se rechaza al escribir y al leer porque no coincide con `core.rol_usuario`. Un operario no escribe por otro trabajador ni por uno de otro cliente, y los mensajes para un trabajador de otro cliente y para uno inexistente son idénticos. Una zona de otro cliente se rechaza. El mismo `event_id` en dos clientes no colisiona. El superadministrador no lee ni escribe. Los límites extremos y nulos de `leer_eventos` no devuelven nada indebido. Ningún rol de la API puede bloquear la fila del cliente con `FOR KEY SHARE` [todo V].

**Concurrencia.** Con seis escritores, tres clientes que reenvían duplicados y bifurcaciones, dos sesiones que sellan lotes de 37 eventos, publican cabeceras y crean puntos de control, y 60 verificaciones durante la carga, se escribieron 13.902 eventos sin huecos ni repetidos, con 1.466 lotes y 999 puntos de control, y ninguna verificación dio una discrepancia falsa [V]. En aislamiento `REPEATABLE READ` una escritura concurrente falla por la unicidad de `evento_clave` y no deja nada a medias [V].

**Requisitos de CLAUDE.md sección 5.** El encadenamiento, el cálculo del hash en el servidor y la tabla de solo inserción con `REVOKE` y disparador se cumplen [V por la suite y por los ataques]. El HMAC ligado a hardware, el Kill Switch y la huella de documentos no pertenecen a esta subetapa y no se revisaron.

**Lo que no pude comprobar [NV].** El comportamiento en un proyecto real de Supabase, en particular si alguna vía de la API permite DDL, qué privilegios por defecto trae el rol `postgres` y si se puede retirar `TEMP`. Los canales de temporización, que no medí. El sellado RFC 3161, que no existe. Volúmenes por encima de 14.000 eventos por cliente, réplicas y `pg_dump` gestionado. La valoración jurídica de A5, B1 y B8, que es de un abogado. Y el paso de mes con el reloj real, que simulé borrando la partición.

## Resumen por gravedad

1. **Alta, frente a propietario:** A1, un libro sustituido entero pasa la verificación con las cabeceras externas auténticas.
2. **Alta, condicionada a poder ejecutar DDL como `authenticated`:** A2, escalada a propietario por tipos temporales.
3. **Media, de diseño y con plazo:** A5, cuenta y seudónimo en claro dentro de la fórmula del hash, y auditoría con texto libre y sin retención.
4. **Media:** A4, reintento que falla tras un cambio de estado. A3, permisos por defecto que no se retiran.
5. **Para la 1.5 y la 1.8:** B1 a B10.
