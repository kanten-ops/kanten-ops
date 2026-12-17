-- Pausas e incidencias del día (20270103000100). Cubre estructura (tenant_id, RLS, solo lectura, permisos, solo inserción), puerta de
-- módulo, configuración en tres niveles, pausa y reanudación por api.fichar con la misma verificación que la entrada y la salida,
-- libro intacto, horas netas, informe, las seis incidencias con su resolución automática, avisos escalonados a la cola, resolver
-- y justificar sin tocar lo detectado, y aislamiento entre dos clientes. Todo sintético.
begin;
select no_plan();
\ir fixtures/pausas.sql

-- Publica la política de presencia del cliente A (como administrador con segundo factor): igual que en las pruebas de fichaje.
create function tests.politica(p_valores jsonb, p_sede uuid default null, p_deleg jsonb default '[]') returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform tests.actuar('admin_tenant', 'a');
  r := l1.publicar_politica(case when p_sede is null then jsonb_build_object('valores', p_valores, 'delegables_sede', p_deleg)
                                 else jsonb_build_object('valores', p_valores) end, p_sede, clock_timestamp() + interval '1 millisecond');
  return r;
end $$;
select pg_sleep(0.01);

-- ===========================================================================================
-- 1. Estructura
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'pausas' and c.relkind = 'r'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de pausas lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'pausas' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'toda tabla de pausas tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'pausas' and c.relkind = 'r' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  0::bigint, 'toda tabla de pausas tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'pausas' and p.polcmd <> 'r'), 0::bigint, 'las políticas de pausas son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'pausas' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint,
  'nadie de la API escribe en las tablas de pausas');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'service_role']) r
            where n.nspname = 'pausas' and c.relkind = 'r' and has_table_privilege(r, c.oid, 'select')), 0::bigint,
  'anon y service_role no leen nada de pausas');
select is((select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'pausas' and t.tgname = 'solo_insercion_fila'), 5::bigint,
  'las cinco tablas de datos de pausas son de solo inserción');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'authenticated']) r
            where n.nspname = 'pausas' and p.proname not in ('ve_sede', 'es_gestor', 'mis_worker_refs') and has_function_privilege(r, p.oid, 'execute')),
  0::bigint, 'ninguna función interna de pausas la ejecuta la API (salvo las tres de las políticas)');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'public']) r
            where n.nspname = 'api' and p.proname like 'pausas\_%' and has_function_privilege(r, p.oid, 'execute')), 0::bigint,
  'anon y public no ejecutan ninguna función de api de pausas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'pausas\_%' and has_function_privilege('authenticated', p.oid, 'execute')), 8::bigint,
  'authenticated ejecuta las ocho funciones de api de pausas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'pausas') and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
              and p.proname like any (array['pausas\_%', 'evaluar%', 'validar%', 'tramos\_pausa', 'estado\_%', 'config\_%', 'neto', 'decidir'])), 0::bigint,
  'toda función SECURITY DEFINER de pausas fija su search_path');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'api' and c.relkind = 'v' and c.relname like 'pausas\_%' and coalesce(c.reloptions @> array['security_invoker=true'], false) is not true),
  0::bigint, 'toda vista de api de pausas es security_invoker');
select is((select count(*) from core.modulo_catalogo where modulo = 'pausas' and clase = 'funcional'), 1::bigint, 'el módulo pausas está en el catálogo');
select is((select count(*) from pausas.config_version where nivel = 'plataforma' and version = 1), 1::bigint, 'la plantilla estándar de plataforma está sembrada');

-- Contrato del libro: la pausa son dos eventos más de un libro que no cambia
select is((ledger.extraer(tests.evento(tests.wr('tr-a1'), 'pausa_inicio', now()))).event_type, 'pausa_inicio', 'el contrato cerrado del libro ya admite pausa_inicio');
select is((ledger.extraer(tests.evento(tests.wr('tr-a1'), 'pausa_fin', now()))).event_type, 'pausa_fin', 'y pausa_fin');

-- ===========================================================================================
-- 2. Validación de la configuración
-- ===========================================================================================
select is(cardinality(pausas.validar_valores((select valores from pausas.config_version where nivel = 'plataforma' and version = 1), true)), 0,
  'la plantilla de plataforma es completa y válida');
select is(cardinality(pausas.validar_valores('{"max_pausas_jornada": 3}', false)), 0, 'un nivel de cliente solo lleva lo que cambia');
select isnt(cardinality(pausas.validar_valores('{"max_pausas_jornada": 3}', true)), 0, 'pero la plantilla de plataforma exige todo');
select isnt(cardinality(pausas.validar_valores('{"max_pausas_jornada": 0}', false)), 0, 'un entero fuera de rango se rechaza');
select isnt(cardinality(pausas.validar_valores('{"max_pausas_jornada": "3"}', false)), 0, 'y un número escrito como texto');
select isnt(cardinality(pausas.validar_valores('{"clave_inventada": 1}', false)), 0, 'una clave desconocida se rechaza');
select isnt(cardinality(pausas.validar_valores('{"motivos": {"siesta": {"max_min": 10}}}', false)), 0, 'un motivo desconocido se rechaza');
select isnt(cardinality(pausas.validar_valores('{"motivos": {"comida": {"max_min": 1000}}}', false)), 0, 'una duración máxima por encima de 720 minutos se rechaza');
select isnt(cardinality(pausas.validar_valores('{"motivos": {"comida": {"pagada": "si"}}}', false)), 0, 'pagada ha de ser booleano');
select isnt(cardinality(pausas.validar_valores('{"destinatarios_responsable": "esto no es un correo"}', false)), 0, 'un destinatario que no es un correo se rechaza');
select is(cardinality(pausas.validar_valores('{"destinatarios_responsable": "a@prueba.invalid, b@prueba.invalid"}', false)), 0, 'dos correos separados por comas valen');
select isnt(cardinality(pausas.validar_valores('{"avisos_convenio": [{"codigo": "X", "texto": "t"}]}', false)), 0, 'un aviso de convenio con código mal formado se rechaza');
select is(cardinality(pausas.validar_valores('{"avisos_convenio": [{"codigo": "mi_convenio", "texto": "Texto orientativo", "marca": "NV"}]}', false)), 0,
  'y uno bien formado vale');
select isnt(cardinality(pausas.validar_valores(to_jsonb(repeat('x', 10)), false)), 0, 'un valor que no es objeto se rechaza');

-- ===========================================================================================
-- 3. Configuración en tres niveles
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is((api.pausas_config()) -> 'valores' -> 'motivos' -> 'comida' ->> 'max_min', '60', 'sin nada del cliente rige la plataforma');
select is((api.pausas_config()) -> 'origen' ->> 'motivos', 'plataforma', 'y se dice de dónde viene');
select is((api.pausas_publicar_config('{"motivos": {"comida": {"max_min": 45}}, "destinatarios_responsable": "jefe@prueba.invalid"}')) ->> 'version', '1',
  'el administrador publica la primera versión de la empresa');
select is((api.pausas_config()) -> 'valores' -> 'motivos' -> 'comida' ->> 'max_min', '45', 'la empresa cambia la duración de la comida');
select is((api.pausas_config()) -> 'valores' -> 'motivos' -> 'comida' ->> 'pagada', 'false', 'y hereda lo demás del motivo');
select is((api.pausas_config()) -> 'valores' -> 'motivos' -> 'descanso' ->> 'max_min', '20', 'los otros motivos siguen como en la plataforma');
select is((api.pausas_config()) -> 'origen' ->> 'destinatarios_responsable', 'tenant', 'el origen de lo que cambió es la empresa');
select throws_ok($$select api.pausas_publicar_config('{"max_pausas_jornada": 99}')$$, '22023', null, 'un valor fuera de rango no se publica');
select throws_ok($$select api.pausas_publicar_config('{"inventada": true}')$$, '22023', null, 'ni una clave desconocida');
select throws_ok($$select api.pausas_publicar_config('{"max_pausas_jornada": 4}', null, now() - interval '1 day')$$, '22023', null, 'una versión no entra con fecha pasada');
select is((api.pausas_publicar_config('{"max_pausas_jornada": 4}')) ->> 'version', '2', 'cada cambio es una versión nueva');
select is((api.pausas_config()) -> 'valores' ->> 'max_pausas_jornada', '4', 'la última versión vigente manda');
select is((api.pausas_config()) -> 'valores' -> 'motivos' -> 'comida' ->> 'max_min', '45', 'una versión nueva se mezcla con la vigente: lo que no toca se mantiene');
select is((api.pausas_config()) -> 'valores' ->> 'destinatarios_responsable', 'jefe@prueba.invalid', 'también el destinatario del aviso al responsable');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.pausas_publicar_config('{"max_pausas_jornada": 2}')$$, '42501', null, 'el supervisor no publica el nivel de empresa');
select is((api.pausas_publicar_config('{"motivos": {"descanso": {"max_min": 10}}}', tests.id('sede-a1'))) ->> 'nivel', 'sede', 'pero sí el de su centro');
select is((api.pausas_config(tests.id('sede-a1'))) -> 'valores' -> 'motivos' -> 'descanso' ->> 'max_min', '10', 'el centro cambia el descanso');
select is((api.pausas_config(tests.id('sede-a1'))) -> 'origen' ->> 'motivos', 'sede', 'el origen es el centro');
select is((api.pausas_config(tests.id('sede-a1'))) -> 'valores' ->> 'max_pausas_jornada', '4', 'y hereda lo de la empresa');
select throws_ok($$select api.pausas_publicar_config('{"max_pausas_jornada": 2}', tests.id('sede-a2'))$$, '42501', null, 'el supervisor no publica el centro de otro');
select is((api.pausas_publicar_config('{"motivos": {"descanso": null}}', tests.id('sede-a1'))) ->> 'version', '2', 'un motivo nulo quita los cambios del centro en ese motivo');
select is((api.pausas_config(tests.id('sede-a1'))) -> 'valores' -> 'motivos' -> 'descanso' ->> 'max_min', '20', 'y vuelve a heredar de la plataforma');
select is((api.pausas_publicar_config('{"motivos": {"descanso": {"max_min": 10}}}', tests.id('sede-a1'))) ->> 'version', '3', 'se vuelve a poner');
select tests.actuar('admin_tenant', 'a');
select is((api.pausas_publicar_config('{"max_pausas_jornada": null}', null)) ->> 'version', '3', 'una clave nula quita la clave de la empresa');
select is((api.pausas_config()) -> 'valores' ->> 'max_pausas_jornada', '6', 'y vuelve a heredar de la plataforma');
select is((api.pausas_publicar_config('{"max_pausas_jornada": 4}', null)) ->> 'version', '4', 'se vuelve a poner');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.pausas_config(tests.id('sede-a2'))$$, '42501', null, 'ni lo consulta');
select tests.actuar('operario', 'a');
select throws_ok($$select api.pausas_config()$$, '42501', null, 'el operario no consulta los ajustes');
select throws_ok($$select api.pausas_publicar_config('{"max_pausas_jornada": 2}')$$, '42501', null, 'ni los publica');
select tests.actuar('dispatcher', 'a');
select throws_ok($$select api.pausas_publicar_config('{"max_pausas_jornada": 2}')$$, '42501', null, 'el dispatcher tampoco');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.pausas_publicar_config('{"max_pausas_jornada": 2}')$$, '42501', null, 'el administrador sin segundo factor no publica');
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.pausas_publicar_config('{"max_pausas_jornada": 2}', tests.id('sede-a1'))$$, '42501', null, 'el administrador de B no toca un centro de A');
select is((api.pausas_config()) -> 'valores' -> 'motivos' -> 'comida' ->> 'max_min', '60', 'B sigue con la plantilla de plataforma');
select is((api.pausas_config()) -> 'valores' ->> 'max_pausas_jornada', '6', 'y no ve lo que A publicó');
reset role;
select is((select count(*) from pausas.config_version where tenant_id = tests.id('tenant-a')), 7::bigint, 'A tiene siete versiones propias: cuatro de empresa y tres de centro');
select is((select valores -> 'motivos' -> 'comida' ->> 'max_min' from pausas.config_version where tenant_id = tests.id('tenant-a') and nivel = 'tenant' and version = 2), '45',
  'cada versión guardada es completa para su nivel');
select throws_ok($$update pausas.config_version set valores = '{}' where nivel = 'tenant'$$, null, null, 'una versión no se modifica ni siendo propietario');
select throws_ok($$delete from pausas.config_version$$, null, null, 'ni se borra');
select throws_ok($$select pausas.publicar_plataforma((select valores from pausas.config_version where nivel = 'plataforma' limit 1), now() - interval '1 day')$$, '22023', null,
  'la plataforma tampoco publica con fecha pasada');
select is((pausas.config_vigente(tests.id('tenant-a'), tests.id('sede-a1'), now() - interval '1 hour') -> 'valores' -> 'motivos' -> 'comida' ->> 'max_min'), '60',
  'la configuración de una hora anterior a las versiones sigue siendo la de plataforma');
select is((pausas.config_vigente(tests.id('tenant-a'), null, timestamptz '2020-06-01 00:00:00+00') -> 'versiones' ->> 'plataforma') is not null, true,
  'un evento anterior a la primera versión de plataforma usa la primera, no se queda sin reglas');
-- Volver a la configuración sencilla para el resto de la prueba: sin destinatario ni cambios del centro.

-- ===========================================================================================
-- 4. Pausa y reanudación por api.fichar
-- ===========================================================================================
-- Reglas del cliente A vigentes desde el 1 de diciembre: descanso de hasta 10 minutos, comida de hasta 45, cuatro pausas por jornada.
select tests.cfg('{"motivos": {"descanso": {"max_min": 10}, "comida": {"max_min": 45}}, "max_pausas_jornada": 4, "destinatarios_responsable": "jefe@prueba.invalid"}');
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'pausa_inicio', tests.h('06:50'), 'descanso')) ->> 'motivo', 'pausa_sin_jornada', 'no se pausa fuera de una jornada abierta');
select is((tests.f('tr-a1', 'pausa_fin', tests.h('06:51'))) ->> 'motivo', 'sin_pausa_abierta', 'ni se reanuda sin pausa');
select is((tests.f('tr-a1', 'entrada', tests.h('07:00'))) ->> 'estado', 'creado', 'la entrada de las 8:00 locales entra como siempre');
select is((tests.f('tr-a1', 'pausa_fin', tests.h('07:30'))) ->> 'motivo', 'sin_pausa_abierta', 'con jornada pero sin pausa tampoco se reanuda');
select is((tests.f('tr-a1', 'pausa_inicio', tests.h('07:31'), 'otro')) ->> 'motivo', 'motivo_no_permitido', 'el motivo «otro» no está permitido por defecto');
select is((tests.f('tr-a1', 'pausa_inicio', tests.h('07:32'), 'siesta')) ->> 'motivo', 'motivo_no_valido', 'un motivo inventado se rechaza');
reset role;
select is((select count(*) from pausas.pausa), 0::bigint, 'los rechazos no dejan detalle de pausa');
select is((select (pausas.estado_en(tests.id('tenant-a'), tests.wr('tr-a1'), tests.h('08:00'))) ->> 'dentro'), 'true', 'el servidor ve la jornada abierta');
select is((select (pausas.estado_en(tests.id('tenant-a'), tests.wr('tr-a1'), tests.h('08:00'))) ->> 'en_pausa'), 'false', 'y que no está en pausa');
select tests.actuar('operario', 'a');
-- Pausa 1: descanso de 8 minutos
select is((tests.f('tr-a1', 'pausa_inicio', tests.h('09:00'), 'descanso', tests.id('p1'))) ->> 'estado', 'creado', 'la pausa de descanso entra');
select is((tests.f('tr-a1', 'pausa_inicio', tests.h('09:01'), 'comida')) ->> 'motivo', 'ya_en_pausa', 'no se pausa dos veces');
select is((tests.f('tr-a1', 'pausa_fin', tests.h('09:08'), null, tests.id('p1f'))) ->> 'estado', 'creado', 'la reanudación entra');
select is((tests.f('tr-a1', 'pausa_fin', tests.h('09:09'))) ->> 'motivo', 'sin_pausa_abierta', 'y no se reanuda dos veces');
-- Pausa 2: comida de 40 minutos; pausa 3: gestión pagada de 20; pausa 4: sin motivo (descanso por defecto) de 5.
select is((tests.f('tr-a1', 'pausa_inicio', tests.h('11:00'), 'comida', tests.id('p2'))) ->> 'estado', 'creado', 'la comida entra');
select is((tests.f('tr-a1', 'pausa_fin', tests.h('11:40'))) ->> 'estado', 'creado', 'y se reanuda');
select is((tests.f('tr-a1', 'pausa_inicio', tests.h('12:30'), 'gestion', tests.id('p3'))) ->> 'estado', 'creado', 'la gestión entra');
select is((tests.f('tr-a1', 'pausa_fin', tests.h('12:50'))) ->> 'estado', 'creado', 'y se reanuda');
select is((tests.f('tr-a1', 'pausa_inicio', tests.h('13:30'), null, tests.id('p4'))) ->> 'estado', 'creado', 'una pausa sin motivo entra como descanso');
select is((tests.f('tr-a1', 'pausa_fin', tests.h('13:35'))) ->> 'estado', 'creado', 'y se reanuda');
select is((tests.f('tr-a1', 'pausa_inicio', tests.h('14:00'), 'descanso')) ->> 'motivo', 'demasiadas_pausas', 'la quinta pausa supera el máximo de cuatro por jornada');
select is((tests.f('tr-a1', 'salida', tests.h('15:00'))) ->> 'estado', 'creado', 'la salida entra como siempre');
reset role;

select is((select count(*) from pausas.pausa), 4::bigint, 'quedan cuatro detalles de pausa');
select is((select motivo || ':' || pagada || ':' || cuenta_descanso || ':' || max_min from pausas.pausa where event_id = tests.id('p1')), 'descanso:false:true:10',
  'el descanso queda no pagado, cuenta como descanso y con su máximo de 10');
select is((select motivo || ':' || pagada || ':' || cuenta_descanso || ':' || max_min from pausas.pausa where event_id = tests.id('p3')), 'gestion:true:false:30',
  'la gestión queda pagada y no cuenta como descanso');
select is((select motivo from pausas.pausa where event_id = tests.id('p4')), 'descanso', 'sin motivo, descanso');
select is((select count(*) from pausas.pausa where config_hash !~ '^[0-9a-f]{64}$' or octet_length(huella) <> 32), 0::bigint, 'cada pausa guarda la huella de la configuración y la suya');
select is((select huella = pausas.huella_pausa(p) from pausas.pausa p where event_id = tests.id('p1')), true, 'la huella de la pausa la fija el servidor');
select throws_ok($$update pausas.pausa set motivo = 'comida'$$, null, null, 'el detalle de una pausa no se modifica');
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a') and event_type in ('pausa_inicio', 'pausa_fin')), 8::bigint,
  'el libro tiene ocho eventos de pausa: cuatro inicios y cuatro reanudaciones');
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a') and event_type in ('pausa_inicio', 'pausa_fin') and origen <> 'aparato'), 0::bigint,
  'todos de origen aparato, como la entrada y la salida');
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'la cadena SHA-256 del cliente verifica con las pausas dentro');
select is((select count(*) from fich.verificacion where tenant_id = tests.id('tenant-a')), 10::bigint, 'cada evento aceptado, también la pausa, deja su verificación de método y grado');
select is((select g_verificado::int from fich.verificacion where event_id = tests.id('p1')), 1, 'la pausa se verifica con el mismo grado que el fichaje');
select is((select metodo from fich.verificacion where event_id = tests.id('p1')), 'sesion_app', 'y con el mismo método');
select is((select foto_requerida or firma_requerida from fich.verificacion where event_id = tests.id('p1')), false, 'sin foto ni firma en la pausa');
-- La jornada de siempre no cambia: un tramo válido de 8 horas.
select is((select count(*) from l1.tramos(tests.id('tenant-a'), tests.wr('tr-a1'), tests.h('00:00'), tests.h('23:00')) where estado = 'valida' and computa and duracion_s = 28800), 1::bigint,
  'l1.tramos sigue viendo una jornada válida de ocho horas');
-- Pausas derivadas
select is((select string_agg(motivo || ':' || estado || ':' || duracion_s, ' ' order by inicio) from pausas.tramos_pausa(tests.id('tenant-a'), tests.wr('tr-a1'), tests.h('00:00'), tests.h('23:00'))),
  'descanso:cerrada:480 comida:cerrada:2400 gestion:cerrada:1200 descanso:cerrada:300', 'el servidor deriva las cuatro pausas con su duración');
-- Horas netas
select is((select brutos_s::int || ':' || pagada_s::int || ':' || no_pagada_s::int || ':' || n_pausas from pausas.neto(tests.id('tenant-a'), tests.wr('tr-a1'), tests.h('00:00'), tests.h('23:00'))),
  '28800:1200:3180:4', 'brutas 8 h, pausas pagadas 20 min, no pagadas 53 min y cuatro pausas');
select is(horario.minutos_fichados(tests.id('tenant-a'), tests.wr('tr-a1'), tests.h('00:00'), tests.h('23:00')), 427::numeric,
  'los minutos fichados son netos: 480 menos 53 de pausas no pagadas');

-- ===========================================================================================
-- 5. La pausa se rige por las mismas reglas de fichaje que la entrada y la salida
-- ===========================================================================================
-- Un reintento del mismo evento es un duplicado y no deja una segunda pausa.
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'entrada', tests.h('07:00', '2026-12-11'))) ->> 'estado', 'creado', 'el segundo operario entra el día 11');
select tests.contenido(tests.wr('tr-a2'), 'pausa_inicio', tests.h('09:00', '2026-12-11'), tests.id('q1')) as c \gset
select is((api.fichar(:'c', null, '{"pausa": {"motivo": "comida"}}')) ->> 'estado', 'creado', 'la pausa entra');
select is((api.fichar(:'c', null, '{"pausa": {"motivo": "comida"}}')) ->> 'estado', 'duplicado', 'y su reintento es un duplicado');
select is((api.fichar(:'c', null, '{"pausa": {"motivo": "comida"}}')) ->> 'motivo', null, 'sin rechazo');
select is(tests.avanzar(tests.wr('tr-a2'), :'c')::text, '', 'la cadena del dispositivo avanza');
reset role;
select is((select count(*) from pausas.pausa where event_id = tests.id('q1')), 1::bigint, 'una sola pausa guardada');
select is((select count(*) from ledger.evento where event_id = tests.id('q1')), 1::bigint, 'y un solo evento en el libro');
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'pausa_fin', tests.h('09:10', '2026-12-11'))) ->> 'estado', 'creado', 'se reanuda');

-- Un operario solo pausa por sí mismo.
select tests.actuar('operario', 'a');
select throws_ok(format('select api.fichar(%L)', tests.contenido(tests.wr('tr-a2'), 'pausa_inicio', tests.h('10:00', '2026-12-11'))), '42501', null,
  'un operario no registra la pausa de otro');

-- Método admitido: la política de la sede manda igual para la pausa que para la entrada.
select is((tests.politica('{"metodos_permitidos": ["qr_dinamico"], "g_minimo": 1}')) ->> 'estado', 'publicada', 'la sede solo admite el QR');
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'pausa_inicio', tests.h('10:00', '2026-12-11'), 'descanso')) ->> 'motivo', 'metodo_no_admitido_en_la_sede',
  'una pausa con un método que la sede no admite se rechaza');
select is((tests.f('tr-a2', 'salida', tests.h('10:01', '2026-12-11'))) ->> 'motivo', 'metodo_no_admitido_en_la_sede', 'igual que una salida');
-- Grado mínimo: con g_minimo 2 la sesión de la app (grado 1) no basta, tampoco para la pausa.
select is((tests.politica('{"metodos_permitidos": ["sesion_app", "qr_dinamico", "pin_kiosco", "passkey"], "g_minimo": 2}')) ->> 'estado', 'publicada', 'la sede pide grado 2');
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'pausa_inicio', tests.h('10:00', '2026-12-11'), 'descanso')) ->> 'motivo', 'garantia_insuficiente', 'la pausa necesita el mismo grado que el fichaje');
select is((tests.f('tr-a2', 'salida', tests.h('10:01', '2026-12-11'))) ->> 'motivo', 'garantia_insuficiente', 'igual que la salida');
select is((tests.politica('{"metodos_permitidos": ["sesion_app", "qr_dinamico", "pin_kiosco", "passkey"], "g_minimo": 1}')) ->> 'estado', 'publicada', 'y se vuelve al grado 1');
select tests.actuar_operario2();

-- Salida con la pausa abierta: la salida la cierra.
select is((tests.f('tr-a2', 'pausa_inicio', tests.h('10:00', '2026-12-11'), 'comida', tests.id('q2'))) ->> 'estado', 'creado', 'otra pausa el día 11');
select is((tests.f('tr-a2', 'salida', tests.h('12:00', '2026-12-11'))) ->> 'estado', 'creado', 'la salida con la pausa abierta entra');
reset role;
select is((select string_agg(estado || ':' || duracion_s, ' ' order by inicio) from pausas.tramos_pausa(tests.id('tenant-a'), tests.wr('tr-a2'), tests.h('00:00', '2026-12-11'), tests.h('23:00', '2026-12-11'))),
  'cerrada:600 cerrada_por_salida:7200', 'la salida cierra la pausa abierta y se marca');
select is((select pagada_s::int || ':' || no_pagada_s::int from pausas.neto(tests.id('tenant-a'), tests.wr('tr-a2'), tests.h('00:00', '2026-12-11'), tests.h('23:00', '2026-12-11'))),
  '0:7800', 'todo el tiempo de pausa no pagada se descuenta de la jornada');

-- Motivo obligatorio desde el 13 de diciembre.
select tests.cfg('{"motivos": {"descanso": {"max_min": 10}, "comida": {"max_min": 45}}, "max_pausas_jornada": 4, "destinatarios_responsable": "jefe@prueba.invalid", "motivo_obligatorio": true}',
  null, tests.h('00:00', '2026-12-13'));
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'entrada', tests.h('07:00', '2026-12-13'))) ->> 'estado', 'creado', 'entrada el día 13');
select is((tests.f('tr-a2', 'pausa_inicio', tests.h('09:00', '2026-12-13'))) ->> 'motivo', 'motivo_obligatorio', 'si la empresa lo exige, una pausa sin motivo se rechaza');
select is((tests.f('tr-a2', 'pausa_inicio', tests.h('09:00', '2026-12-13'), 'descanso')) ->> 'estado', 'creado', 'con motivo entra');
select is((tests.f('tr-a2', 'pausa_fin', tests.h('09:06', '2026-12-13'))) ->> 'estado', 'creado', 'se reanuda');
select is((tests.f('tr-a2', 'salida', tests.h('13:00', '2026-12-13'))) ->> 'estado', 'creado', 'y sale');

-- Módulo no contratado: la pausa se rechaza y lo demás sigue igual.
reset role;
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-b') and modulo = 'pausas';
select tests.actuar('operario', 'b');
select is((tests.f('tr-b1', 'entrada', tests.h('07:00'))) ->> 'estado', 'creado', 'sin el módulo, la entrada sigue entrando');
select is((tests.f('tr-b1', 'pausa_inicio', tests.h('09:00'), 'descanso')) ->> 'motivo', 'modulo_no_contratado', 'pero la pausa se rechaza');
select throws_ok($$select api.pausas_config()$$, '42501', null, 'y los ajustes no se consultan');
select throws_ok($$select api.pausas_evaluar()$$, '42501', null, 'ni se evalúan las incidencias');
select is((api.pausas_mi_estado()) ->> 'activo', 'false', 'la app lo sabe: el módulo no está activo');
reset role;
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-b') and event_type like 'pausa%'), 0::bigint, 'y no queda nada en el libro');
update core.modulo_tenant set activo = true where tenant_id = tests.id('tenant-b') and modulo = 'pausas';

-- Estado para la app
select tests.actuar('operario', 'a');
select is((api.pausas_mi_estado()) ->> 'activo', 'true', 'con el módulo, la app recibe su estado');
select is((api.pausas_mi_estado()) -> 'estado' ->> 'dentro', 'false', 'el operario del día 10 ya salió');
select is((api.pausas_mi_estado()) -> 'config' -> 'motivos' -> 'comida' ->> 'permitida', 'true', 'con las reglas de su centro');
select is((api.pausas_mi_estado()) -> 'config' ->> 'descanso_minimo_min', '15', 'y el descanso mínimo');
select is(jsonb_typeof((api.pausas_mi_estado()) -> 'config' -> 'avisos_convenio'), 'array', 'y los avisos de convenio orientativos');

-- ===========================================================================================
-- 6. Incidencias del día: detección, resolución automática y avisos escalonados
-- ===========================================================================================
-- Día 10 de diciembre. Una persona de la sede A2 (sin cuenta, la registra su supervisor) tiene turno de 8:00 a 16:00 y no ficha.
reset role;
insert into tests.k values ('turno-a3', (tests.turno('tr-a3', tests.h('07:00'), tests.h('15:00')))::text);
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('07:09')) ->> 'nuevas')::int, 0, 'antes de la tolerancia de diez minutos no hay incidencia');
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('07:11')) ->> 'nuevas')::int, 1, 'pasada la tolerancia, no fichó la entrada a tiempo');
select is((select tipo || ':' || dia || ':' || sede_id from pausas.incidencia where tenant_id = tests.id('tenant-a')), 'sin_entrada:2026-12-10:' || tests.id('sede-a2'),
  'es de la sede A2 y del día 10 (hora local)');
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('07:12')) ->> 'nuevas')::int, 0, 'evaluar otra vez no la duplica');
select is((select canales from pausas.aviso where nivel = 'trabajador'), array['app'], 'primero se avisa al trabajador, en la app');
select is((select count(*) from pausas.aviso where nivel = 'responsable'), 0::bigint, 'y todavía no al responsable');
select is((select count(*) from avisos.cola), 0::bigint, 'sin cuenta de correo conocida no se encola ningún correo del trabajador');
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('07:40')) ->> 'avisos_responsable')::int, 0, 'a los 29 minutos tampoco al responsable');
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('07:42')) ->> 'avisos_responsable')::int, 1, 'pasados los 30 minutos configurados, sí');
select is((select canales from pausas.aviso where nivel = 'responsable'), array['panel', 'correo_en_cola'], 'en el panel y con un correo en la cola');
select is((select destinatario || ':' || plantilla || ':' || estado from avisos.cola), 'jefe@prueba.invalid:pausas_escalado:en_cola', 'el correo queda en cola, sin enviarse');
select is((select count(*) from avisos.cola where enviado_en is not null), 0::bigint, 'no se envía ningún correo');
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('07:43')) ->> 'avisos_responsable')::int, 0, 'el aviso al responsable sale una sola vez');
-- Llega tarde: lo registra su supervisor y la incidencia se cierra sola.
select tests.actuar_sup2();
select is((tests.f('tr-a3', 'entrada', tests.h('07:50'))) ->> 'estado', 'creado', 'el supervisor de A2 registra la entrada tardía');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('07:55')) ->> 'cerradas_solas')::int, 1, 'la incidencia de entrada se cierra sola');
select is((select estado || ':' || origen from pausas.incidencia_estado where tenant_id = tests.id('tenant-a')), 'resuelta:automatico', 'queda registrada como resolución automática');
select is((select pausas.estado_de(tenant_id, id) from pausas.incidencia limit 1), 'resuelta', 'y su estado es resuelta');
-- Olvida la salida.
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('15:20')) ->> 'nuevas')::int, 0, 'dentro de la tolerancia de salida no hay incidencia');
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('15:31')) ->> 'nuevas')::int, 1, 'pasada, olvidó fichar la salida');
select is((select count(*) from pausas.incidencia where tipo = 'sin_salida' and worker_ref = tests.wr('tr-a3')), 1::bigint, 'es de la persona de A2');
select tests.actuar_sup2();
select is((tests.f('tr-a3', 'salida', tests.h('16:00'))) ->> 'estado', 'creado', 'el supervisor registra la salida tardía');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('16:05')) ->> 'cerradas_solas')::int, 1, 'la de salida también se cierra sola');
select is((select count(*) from pausas.incidencia where tipo = 'sin_descanso' and worker_ref = tests.wr('tr-a3')), 1::bigint,
  'y su jornada de más de seis horas sin pausa deja una incidencia de descanso mínimo');
select is((select detalle ->> 'requerido_min' || ':' || (detalle ->> 'descanso_min') from pausas.incidencia where tipo = 'sin_descanso' and worker_ref = tests.wr('tr-a3')), '15:0',
  'con el descanso exigido y el que tuvo');
select is((select count(*) from pausas.incidencia where worker_ref = tests.wr('tr-a1')), 0::bigint,
  'la jornada del día 10 con 48 minutos de descanso y ninguna pausa excedida no deja incidencias');

-- Día 11: la pausa que cerró la salida dura dos horas.
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('12:30', '2026-12-11')) ->> 'nuevas')::int, 1, 'el día 11 solo se detecta una pausa excedida');
select is((select tipo || ':' || (detalle ->> 'minutos') || ':' || (detalle ->> 'max_min') from pausas.incidencia where worker_ref = tests.wr('tr-a2')), 'pausa_excedida:120:45',
  'una comida de 120 minutos con máximo de 45');
select is((select canales from pausas.aviso a join pausas.incidencia i on i.id = a.incidencia_id where i.worker_ref = tests.wr('tr-a2') and a.nivel = 'trabajador'),
  array['app', 'correo_en_cola'], 'esta persona sí tiene correo: el aviso sale también a la cola');
select is((select destinatario || ':' || plantilla from avisos.cola where plantilla = 'pausas_aviso_trabajador'), 'operario2-a@prueba.invalid:pausas_aviso_trabajador',
  'el correo del trabajador queda en cola');

-- Día 12: entrada sin salida, con turno hasta las 16:00 locales.
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'entrada', tests.h('07:00', '2026-12-12'))) ->> 'estado', 'creado', 'entra el día 12 y no sale');
reset role;
select isnt(tests.turno('tr-a2', tests.h('07:00', '2026-12-12'), tests.h('15:00', '2026-12-12')), null, 'turno publicado para el día 12');
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('15:40', '2026-12-12')) ->> 'nuevas')::int, 1, 'con el turno acabado y la tolerancia pasada, salida olvidada');
select is((select detalle ? 'limite' from pausas.incidencia where tipo = 'sin_salida' and worker_ref = tests.wr('tr-a2')), true, 'queda el límite que superó');
select is((l1.revisar_jornadas(tests.id('tenant-a'), tests.h('23:00', '2026-12-12')) ->> 'cierres')::int, 1, 'la revisión periódica de jornadas la cierra con una salida automática');
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('23:30', '2026-12-12')) ->> 'cerradas_solas')::int, 0,
  'una salida automática no resuelve la incidencia: sigue abierta hasta que alguien la revise');
select is((select count(*) from pausas.incidencia where tipo = 'sin_salida' and worker_ref = tests.wr('tr-a2')), 1::bigint, 'y no se duplica');
select is((select pausas.estado_de(tenant_id, id) from pausas.incidencia where tipo = 'sin_salida' and worker_ref = tests.wr('tr-a2')), 'abierta', 'sigue abierta');

-- Día 13: seis horas con seis minutos de descanso.
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('13:30', '2026-12-13')) ->> 'nuevas')::int, 1, 'el día 13 salta el descanso mínimo');
select is((select detalle ->> 'descanso_min' || '/' || (detalle ->> 'requerido_min') from pausas.incidencia where tipo = 'sin_descanso' and worker_ref = tests.wr('tr-a2')), '6/15',
  'seis minutos de descanso frente a quince exigidos');

-- Día 14: fichajes fuera de la zona y pausa abierta que se pasa.
select tests.actuar('admin_tenant', 'a');
select is((api.fijar_geocerca(tests.id('sede-a1'), 'poligono',
  '[[-3.7040,40.4165],[-3.7030,40.4165],[-3.7030,40.4175],[-3.7040,40.4175],[-3.7040,40.4165]]', null, null, null, 'avisar')) ->> 'version', '1', 'la sede A1 tiene geocerca en modo avisar');
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'entrada', tests.h('07:00', '2026-12-14'), null, tests.id('g1'), '{"posicion": {"lat": 40.4200, "lon": -3.7035, "precision_m": 9}}')) ->> 'estado', 'creado',
  'una entrada fuera de la zona entra con aviso');
select is((tests.f('tr-a1', 'pausa_inicio', tests.h('09:00', '2026-12-14'), 'comida', tests.id('g2'), '{"posicion": {"lat": 40.4200, "lon": -3.7035, "precision_m": 9}}')) ->> 'estado', 'creado',
  'y una pausa también');
reset role;
select is((select geocerca || ':' || coalesce(avisos[1], '') from fich.verificacion where event_id = tests.id('g2')), 'fuera:fuera_de_geocerca',
  'la pausa pasó por la misma geocerca del servidor que la entrada');
select is((select g_verificado::int from fich.verificacion where event_id = tests.id('g2')), 1, 'y por el mismo cálculo del grado');
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('09:50', '2026-12-14')) ->> 'nuevas')::int, 3, 'el día 14: dos fuera de zona y una pausa abierta que supera los 45 minutos');
select is((select count(*) from pausas.incidencia where tipo = 'fuera_de_zona' and worker_ref = tests.wr('tr-a1')), 2::bigint, 'dos fichajes fuera de la zona');
select is((select detalle ->> 'abierta' from pausas.incidencia where tipo = 'pausa_excedida' and worker_ref = tests.wr('tr-a1')), 'true', 'la pausa excedida estaba todavía abierta');
select is((select canales from pausas.aviso a join pausas.incidencia i on i.id = a.incidencia_id where i.tipo = 'pausa_excedida' and i.worker_ref = tests.wr('tr-a1') and a.nivel = 'trabajador'),
  array['app', 'correo_en_cola'], 'el operario recibe el aviso en la app y por correo en cola');
-- Una incidencia justificada antes de los 30 minutos no se escala al responsable.
select tests.actuar('supervisor', 'a');
insert into tests.k select 'inc-fz', id::text from api.pausas_incidencias where tipo = 'fuera_de_zona' and detalle ->> 'evento' = 'entrada';
select throws_ok(format($$select api.pausas_resolver(%L, 'justificada', 'ok')$$, tests.u('inc-fz')), '22023', null, 'una justificación sin comentario de verdad se rechaza');
select throws_ok(format($$select api.pausas_resolver(%L, 'inventado', 'Un comentario')$$, tests.u('inc-fz')), '22023', null, 'un estado inventado también');
select is(api.pausas_resolver(tests.u('inc-fz'), 'justificada', 'Estaba en la puerta del edificio, la ubicación falló'), true, 'el supervisor justifica el fichaje fuera de zona');
select is((select estado from api.pausas_incidencias where id = tests.u('inc-fz')), 'justificada', 'y la vista lo muestra justificado');
select is((select ultimo_comentario from api.pausas_incidencias where id = tests.u('inc-fz')), 'Estaba en la puerta del edificio, la ubicación falló', 'con su comentario');
select throws_ok(format($$select api.pausas_resolver(%L, 'resuelta', 'Otra vez cerrada')$$, tests.u('inc-fz')), '22023', null, 'una ya cerrada no se vuelve a cerrar');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('10:30', '2026-12-14')) ->> 'avisos_responsable')::int, 2, 'a los 30 minutos se avisa al responsable de las que siguen abiertas: la otra fuera de zona y la pausa excedida');
select is((select count(*) from pausas.aviso where incidencia_id = tests.u('inc-fz') and nivel = 'responsable'), 0::bigint, 'pero no de la que se justificó a tiempo');
select is((select count(*) from pausas.aviso where incidencia_id = tests.u('inc-fz') and nivel = 'trabajador'), 1::bigint, 'esa sí había avisado al trabajador antes de justificarse');
select tests.actuar('operario', 'a');
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'pausa_fin', tests.h('10:00', '2026-12-14'))) ->> 'estado', 'creado', 'se reanuda tarde');
select is((tests.f('tr-a1', 'salida', tests.h('15:00', '2026-12-14'))) ->> 'estado', 'creado', 'y sale');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('15:10', '2026-12-14')) ->> 'nuevas')::int, 0, 'la pausa excedida ya detectada no se duplica al cerrarse');

-- Día 15: dos toques de entrada seguidos.
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'entrada', tests.h('07:00:00', '2026-12-15'))) ->> 'estado', 'creado', 'entrada del día 15');
select is((tests.f('tr-a1', 'entrada', tests.h('07:00:30', '2026-12-15'))) ->> 'estado', 'creado', 'y el doble toque medio minuto después');
select is((tests.f('tr-a1', 'salida', tests.h('15:00', '2026-12-15'))) ->> 'estado', 'creado', 'salida');
reset role;
select is((select count(*) from pausas.incidencia where tipo = 'duplicado'), 0::bigint, 'antes de evaluar no hay duplicados');
select is((pausas.evaluar(tests.id('tenant-a'), tests.h('15:10', '2026-12-15')) ->> 'nuevas')::int, 2, 'el día 15: un fichaje duplicado y una jornada de ocho horas sin descanso');
select is((select count(*) from pausas.incidencia where tipo = 'duplicado' and worker_ref = tests.wr('tr-a1')), 1::bigint, 'el duplicado queda registrado');

-- ===========================================================================================
-- 7. Resolver y justificar sin tocar lo detectado ni el libro
-- ===========================================================================================
reset role;
create temp table tests_foto as
  select id, md5(row(i.tenant_id, i.sede_id, i.worker_ref, i.dia, i.tipo, i.clave, i.ref, i.detalle, i.detectada_en)::text) as huella from pausas.incidencia i;
grant all on tests_foto to public;
select is((select count(*) from pausas.incidencia), 11::bigint, 'hay once incidencias detectadas en total');
insert into tests.k values ('eventos-antes', (select count(*)::text from ledger.evento where tenant_id = tests.id('tenant-a')));
select tests.actuar('supervisor', 'a');
select is((select count(*) from api.pausas_incidencias where tipo = 'fuera_de_zona' and dia = '2026-12-14'), 2::bigint, 'el supervisor de A1 ve las dos incidencias de fuera de zona');
select is((select count(*) from api.pausas_incidencias where sede_id = tests.id('sede-a2')), 0::bigint, 'y ninguna de la sede A2');
insert into tests.k select 'inc-fz2', id::text from api.pausas_incidencias where tipo = 'fuera_de_zona' and detalle ->> 'evento' = 'pausa_inicio';
insert into tests.k select 'inc-exc', id::text from api.pausas_incidencias where tipo = 'pausa_excedida' and dia = '2026-12-14';
insert into tests.k select 'inc-dup', id::text from api.pausas_incidencias where tipo = 'duplicado';
insert into tests.k select 'inc-a2', id::text from api.pausas_incidencias where tipo = 'pausa_excedida' and dia = '2026-12-11';
select tests.actuar('supervisor', 'a');
select is(api.pausas_resolver(tests.u('inc-fz'), 'reabierta', 'Hay que mirarla otra vez'), true, 'se puede reabrir');
select is((select estado from api.pausas_incidencias where id = tests.u('inc-fz')), 'abierta', 'y vuelve a estar abierta');
select throws_ok(format($$select api.pausas_resolver(%L, 'reabierta', 'Otra vez abierta')$$, tests.u('inc-fz')), '22023', null, 'una abierta no se reabre');
select is((select movimientos from api.pausas_incidencias where id = tests.u('inc-fz')), 2, 'el historial guarda cada paso como un registro nuevo');
select is((select count(*) from api.pausas_incidencia_movimientos where incidencia_id = tests.u('inc-fz')), 2::bigint, 'visibles en la vista de movimientos');
-- Resolver varias a la vez
select is(api.pausas_resolver_lote(array[tests.u('inc-fz'), tests.u('inc-fz2'), tests.u('inc-exc')], 'resuelta', 'Revisadas con la persona'), 3, 'el supervisor resuelve tres a la vez');
select is((select count(*) from api.pausas_incidencias where estado = 'resuelta' and ultimo_origen = 'manual'), 3::bigint, 'las tres quedan resueltas por una persona');
select is(api.pausas_resolver_lote(array[tests.u('inc-fz'), tests.u('inc-fz2')], 'resuelta', 'Otra vez'), 0, 'las que ya están cerradas se saltan sin fallar');
select throws_ok(format($$select api.pausas_resolver_lote(array[%L::uuid], 'resuelta', 'x')$$, tests.u('inc-dup')), '22023', null, 'un comentario de un carácter se rechaza');

-- Quién puede qué
select tests.actuar('operario', 'a');
select is((select count(*) from api.pausas_incidencias where worker_ref <> tests.wr('tr-a1')), 0::bigint, 'el operario solo ve incidencias propias');
select is((select count(*) from api.pausas_incidencias where worker_ref = tests.wr('tr-a1')) > 0, true, 'y tiene alguna');
select is(api.pausas_resolver(tests.u('inc-dup'), 'comentada', 'Fue un doble toque sin querer'), true, 'el operario comenta una incidencia suya');
select is((select estado || ':' || ultimo_origen from api.pausas_incidencias where id = tests.u('inc-dup')), 'abierta:trabajador', 'un comentario no la cierra');
select throws_ok(format($$select api.pausas_resolver(%L, 'resuelta', 'La cierro yo')$$, tests.u('inc-dup')), '42501', null, 'el operario no resuelve ni justifica');
select throws_ok(format($$select api.pausas_resolver(%L, 'comentada', 'Comento la de otro')$$, tests.u('inc-a2')), '42501', null, 'ni comenta las de otra persona');
select throws_ok(format($$select api.pausas_resolver_lote(array[%L::uuid], 'resuelta', 'Todas')$$, tests.u('inc-dup')), '42501', null, 'ni resuelve en lote');
select tests.actuar('dispatcher', 'a');
select is((select count(*) from api.pausas_incidencias) > 0, true, 'el dispatcher lee las incidencias de toda la empresa');
select throws_ok(format($$select api.pausas_resolver(%L, 'resuelta', 'No debería poder')$$, tests.u('inc-dup')), '42501', null, 'pero no resuelve');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok(format($$select api.pausas_resolver(%L, 'resuelta', 'Sin segundo factor')$$, tests.u('inc-dup')), '42501', null, 'el administrador sin segundo factor tampoco');
select tests.actuar_sup2();
select throws_ok(format($$select api.pausas_resolver(%L, 'resuelta', 'No es de mi sede')$$, tests.u('inc-dup')), '42501', null, 'el supervisor de A2 no resuelve las de A1');
select is((select count(*) from api.pausas_incidencias), 3::bigint, 'y solo ve las de A2: una de entrada, una de salida y una de descanso');
select is(api.pausas_resolver((select id from api.pausas_incidencias where tipo = 'sin_descanso'), 'justificada', 'Turno largo sin pausa acordada'), true, 'pero sí las suyas');
select tests.actuar('admin_tenant', 'a');
select is(api.pausas_resolver(tests.u('inc-dup'), 'resuelta', 'Doble toque, no es un problema'), true, 'el administrador con segundo factor resuelve');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format($$select api.pausas_resolver(%L, 'resuelta', 'Soy de otra empresa')$$, tests.u('inc-dup')), '42501', null, 'el administrador de B no resuelve las de A');
reset role;

select is((select count(*) from pausas.incidencia i join tests_foto f on f.id = i.id
            where md5(row(i.tenant_id, i.sede_id, i.worker_ref, i.dia, i.tipo, i.clave, i.ref, i.detalle, i.detectada_en)::text) <> f.huella), 0::bigint,
  'ninguna incidencia detectada cambió al resolverla o justificarla');
select is((select count(*)::text from ledger.evento where tenant_id = tests.id('tenant-a')), tests.v('eventos-antes'), 'el libro tiene los mismos eventos: resolver no escribe en él');
select throws_ok($$update pausas.incidencia set tipo = 'duplicado'$$, null, null, 'la incidencia detectada no se modifica ni siendo propietario');
select throws_ok($$delete from pausas.incidencia_estado$$, null, null, 'ni se borra su historial');
select throws_ok($$update pausas.aviso set nivel = 'trabajador'$$, null, null, 'ni los avisos');
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'la cadena del libro sigue verificando');
select is((ledger.verificar_auditoria(tests.id('tenant-a'))) ->> 'ok', 'true', 'y la de auditoría, que guarda las decisiones de quien gestiona');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion like 'pausas.incidencia\_%'), 7::bigint,
  'cada decisión manual de un gestor queda en la auditoría (los comentarios no)');

-- ===========================================================================================
-- 8. Informe de horas netas, pausas y balance
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
create temp table inf10 as select api.pausas_informe(date '2026-12-10', date '2026-12-10') as j;
create temp table inf11 as select api.pausas_informe(date '2026-12-11', date '2026-12-11', tests.id('sede-a1')) as j;
grant all on inf10, inf11 to public;
select is((select jsonb_array_length(j -> 'personas') from inf10), 2, 'el día 10 trabajaron dos personas');
select is((select (p ->> 'brutas_min') || ':' || (p ->> 'pausa_pagada_min') || ':' || (p ->> 'pausa_no_pagada_min') || ':' || (p ->> 'netas_min') || ':' || (p ->> 'n_pausas')
             from inf10, jsonb_array_elements(j -> 'personas') p where p ->> 'worker_ref' = tests.wr('tr-a1')::text),
  '480.0:20.0:53.0:427.0:4', 'brutas 480 min, pausas pagadas 20, no pagadas 53, netas 427 y cuatro pausas');
select is((select (p ->> 'planificadas_min') || ':' || (p ->> 'balance_min') from inf10, jsonb_array_elements(j -> 'personas') p where p ->> 'worker_ref' = tests.wr('tr-a1')::text),
  '0.0:427.0', 'sin turno planificado, el balance es todo lo trabajado');
select is((select (p ->> 'balance_min')::numeric from inf10, jsonb_array_elements(j -> 'personas') p where p ->> 'worker_ref' = tests.wr('tr-a3')::text),
  490 - (select (p ->> 'planificadas_min')::numeric from inf10, jsonb_array_elements(j -> 'personas') p where p ->> 'worker_ref' = tests.wr('tr-a3')::text),
  'con turno, el balance son las netas menos las planificadas');
select is((select (p -> 'por_motivo' -> 'comida' ->> 'minutos') || ':' || (p -> 'por_motivo' -> 'gestion' ->> 'n')
             from inf10, jsonb_array_elements(j -> 'personas') p where p ->> 'worker_ref' = tests.wr('tr-a1')::text), '40.0:1', 'el detalle por motivo');
select is((select (p -> 'dias' -> 0 ->> 'fecha') || ':' || (p -> 'dias' -> 0 ->> 'netas_min') from inf10, jsonb_array_elements(j -> 'personas') p where p ->> 'worker_ref' = tests.wr('tr-a1')::text),
  '2026-12-10:427.0', 'y por día');
select is((select jsonb_array_length(j -> 'pausas') from inf10), 4, 'la lista de pausas del día 10 trae las cuatro');
select is((select (j -> 'totales' ->> 'netas_min')::numeric from inf10), 427 + 490::numeric, 'el total de netas suma a las dos personas');
select is((select j ->> 'truncado' from inf10), 'false', 'sin truncar');
select is((select (p ->> 'nombre') is not null from inf10, jsonb_array_elements(j -> 'personas') p limit 1), true, 'cada persona lleva un nombre o una etiqueta neutra');
select is((select (p ->> 'brutas_min') || ':' || (p ->> 'pausa_no_pagada_min') || ':' || (p ->> 'netas_min') from inf11, jsonb_array_elements(j -> 'personas') p where p ->> 'worker_ref' = tests.wr('tr-a2')::text),
  '300.0:130.0:170.0', 'la pausa que cerró la salida descuenta lo que cae dentro de la jornada: 300 menos 130');
select is((select count(*) from inf11, jsonb_array_elements(j -> 'pausas') p where p ->> 'estado' = 'cerrada_por_salida'), 1::bigint, 'y la lista la marca');
-- Las horas fichadas del informe de planificación ya son netas.
select tests.actuar('supervisor', 'a');
select is((select (p -> 'totales' ->> 'fichado_min')::numeric from jsonb_array_elements((api.informe_periodo(tests.id('sede-a1'), date '2026-12-10', date '2026-12-10')) -> 'personas') p
            where p ->> 'worker_ref' = tests.wr('tr-a1')::text), 427::numeric, 'el informe de horas fichadas de planificación también cuenta 427 minutos netos');
select is((select count(*) from jsonb_array_elements((api.pausas_informe(date '2026-12-10', date '2026-12-10')) -> 'personas') p where p ->> 'sede_id' <> tests.id('sede-a1')::text), 0::bigint,
  'el supervisor solo ve las personas de su sede');
select throws_ok($$select api.pausas_informe(date '2026-12-10', date '2026-12-10', tests.id('sede-a2'))$$, '42501', null, 'y no pide la de otra');
select throws_ok($$select api.pausas_informe(date '2026-12-10', date '2027-03-01')$$, '22023', null, 'un periodo de más de 62 días se rechaza');
select throws_ok($$select api.pausas_informe(date '2026-12-10', date '2026-12-01')$$, '22023', null, 'ni uno al revés');
select tests.actuar_sup2();
select is((select jsonb_array_length(api.pausas_informe(date '2026-12-10', date '2026-12-10') -> 'personas')), 1, 'el supervisor de A2 ve a su única persona');
select tests.actuar('dispatcher', 'a');
select is((select jsonb_array_length(api.pausas_informe(date '2026-12-10', date '2026-12-10') -> 'personas')), 2, 'el dispatcher lee el informe de toda la empresa');
select tests.actuar('operario', 'a');
select throws_ok($$select api.pausas_informe(date '2026-12-10', date '2026-12-10')$$, '42501', null, 'el operario no ve el informe');

-- ===========================================================================================
-- 9. Aislamiento entre dos clientes
-- ===========================================================================================
-- B tiene su propia incidencia: turno de 8:00 a 16:00 locales, entrada a las 8:00 y ninguna salida.
reset role;
select isnt(tests.turno('tr-b1', tests.h('07:00'), tests.h('15:00')), null, 'B tiene un turno publicado');
select is((pausas.evaluar(tests.id('tenant-b'), tests.h('15:40')) ->> 'nuevas')::int, 1, 'B detecta su propia salida olvidada');
insert into tests.k values ('a-incidencias', (select count(*)::text from pausas.incidencia where tenant_id = tests.id('tenant-a')));
insert into tests.k values ('a-config', (select count(*)::text from pausas.config_version where tenant_id = tests.id('tenant-a')));
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from pausas.incidencia), 1::bigint, 'B ve su incidencia y ninguna de A');
select is((select count(*) from pausas.incidencia where tenant_id = tests.id('tenant-a')), 0::bigint, 'ni por la tabla');
select is((select count(*) from pausas.pausa), 0::bigint, 'B no ve ninguna pausa de A');
select is((select count(*) from pausas.incidencia_estado), 0::bigint, 'ni sus resoluciones');
select is((select count(*) from pausas.aviso where tenant_id = tests.id('tenant-a')), 0::bigint, 'ni sus avisos');
select is((select count(*) from pausas.latido where tenant_id = tests.id('tenant-a')), 0::bigint, 'ni su última evaluación');
select is((select count(*) from pausas.config_version where tenant_id = tests.id('tenant-a')), 0::bigint, 'ni sus versiones de configuración');
select is((select count(*) from pausas.config_version where tenant_id is null), 1::bigint, 'pero sí la plantilla de plataforma, que es de todos');
select is((select count(*) from api.pausas_incidencias), 1::bigint, 'las vistas de api tampoco enseñan nada de A');
select is((select count(*) from api.pausas_avisos), 1::bigint, 'los avisos de B son solo los de B');
select is((select count(*) from api.pausas_incidencia_movimientos), 0::bigint, 'sin movimientos ajenos');
select is((select count(*) from api.pausas_pausas), 0::bigint, 'ni pausas');
select is((select count(*) from api.pausas_config_versiones where nivel <> 'plataforma'), 0::bigint, 'ni configuración de A');
select is((api.pausas_nombres(array[tests.wr('tr-a1')])) ->> tests.wr('tr-a1')::text, null, 'B no resuelve el nombre de nadie de A');
select throws_ok(format($$select api.pausas_resolver(%L, 'resuelta', 'No es mía')$$, tests.u('inc-exc')), '42501', null, 'B no resuelve una incidencia de A');
select throws_ok($$select pausas.config_vigente(tests.id('tenant-a'), null, now())$$, '42501', null, 'las funciones internas no las ejecuta la API');
select throws_ok($$select pausas.evaluar(tests.id('tenant-a'), now())$$, '42501', null, 'ni evaluar a un cliente por su identificador');
select is(((api.pausas_evaluar())::jsonb) is not null, true, 'B pone al día sus incidencias');
select is(((api.pausas_evaluar())::jsonb) ->> 'omitido', 'true', 'y una segunda llamada seguida no repite la evaluación');
reset role;
select is((select count(*)::text from pausas.incidencia where tenant_id = tests.id('tenant-a')), tests.v('a-incidencias'), 'lo de A no cambió al evaluar B');
select is((select count(*)::text from pausas.config_version where tenant_id = tests.id('tenant-a')), tests.v('a-config'), 'ni su configuración');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from api.pausas_incidencias where worker_ref = tests.wr('tr-b1')), 0::bigint, 'y A no ve las de B');
select is((select count(*) from pausas.config_version where tenant_id = tests.id('tenant-b')), 0::bigint, 'ni su configuración');
select tests.anonimo();
select throws_ok($$select count(*) from pausas.incidencia$$, '42501', null, 'una sesión anónima no lee las tablas');
select throws_ok($$select api.pausas_mi_estado()$$, '42501', null, 'ni llama a las funciones');
reset role;

-- La plantilla de plataforma no cambia por lo que hagan los clientes.
select is((select count(*) from pausas.config_version where nivel = 'plataforma'), 1::bigint, 'la plataforma sigue con su única versión');
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'la cadena de A verifica al final');
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'ok', 'true', 'la de B también');
select * from finish();
