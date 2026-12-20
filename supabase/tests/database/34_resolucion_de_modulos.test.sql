-- Capa de resolución de módulos (D-120): capacidad construida frente a capacidad expuesta.
-- Cubre: la estructura nueva y sus permisos, que hoy no cambia nada, el orden exacto de la resolución en cada razón,
-- el apagado de emergencia, el entorno (dev, demo y prod), las excepciones vigentes y vencidas, que la sincronización
-- del cobro (planes y webhook de Stripe) no pisa una excepción, las dependencias (faltantes y cíclicas), la cuota,
-- las funciones de plataforma con su autorización, su auditoría y su idempotencia, el aislamiento entre clientes, que
-- apagar un módulo no borra el histórico y las tres formas de entrega (producto único, suite compuesta y catálogo
-- desglosado por complementos) con el paso de una a otra. Todo es sintético.
begin;
select no_plan();
\ir fixtures/nucleo.sql

-- ---------------------------------------------------------------------------------------------
-- Ayudas
-- ---------------------------------------------------------------------------------------------
create table tests.k (n text primary key, v text);
grant select, insert, update on tests.k to public;
grant usage on schema tests to ops_cobro;

create function tests.k_ins(p_n text, p_v text) returns void language sql as $$
  insert into tests.k values (p_n, p_v) on conflict (n) do update set v = excluded.v $$;
create function tests.v(p text) returns text language sql stable security definer as $$ select v from tests.k where n = p $$;
create function tests.t0() returns timestamptz language sql stable as $$ select date_trunc('day', now()) $$;
create function tests.wr(p text) returns uuid language sql stable security definer as $$
  select worker_ref from core.trabajador where id = tests.id(p) $$;

create function tests.intento(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ': ' || sqlerrm;
end $$;

-- Como tests.intento, pero devuelve «SQLSTATE|detalle».
create function tests.detalle(p_sql text) returns text language plpgsql as $$
declare v_d text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics v_d = pg_exception_detail;
  return sqlstate || '|' || coalesce(v_d, '');
end $$;

-- La resolución, la fórmula única y su razón, para un cliente por nombre.
create function tests.res(p_t text, p_m text, p_uso jsonb default '{}') returns jsonb
language sql stable security definer as $$ select app.resolver_modulo(tests.id(p_t), p_m, p_uso) $$;
create function tests.razon(p_t text, p_m text, p_uso jsonb default '{}') returns text
language sql stable security definer as $$ select app.resolver_modulo(tests.id(p_t), p_m, p_uso) ->> 'razon' $$;
create function tests.act(p_t text, p_m text) returns boolean
language sql stable security definer as $$ select app.modulo_activo_en(tests.id(p_t), p_m) $$;

create function tests.anonimo() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  set local role anon;
end $$;

-- Ejecuta una sentencia que devuelve jsonb como superadministrador con segundo factor, o como otra persona.
create function tests.como(p_rol text, p_t text, p_sql text, p_aal text default 'aal2') returns jsonb
language plpgsql as $$
declare v jsonb;
begin
  perform tests.actuar(p_rol, p_t, p_aal);
  execute p_sql into v;
  reset role;
  return v;
end $$;
-- Igual, pero devuelve «ok» o «SQLSTATE: mensaje».
create function tests.como_i(p_rol text, p_t text, p_sql text, p_aal text default 'aal2') returns text
language plpgsql as $$
declare r text;
begin
  perform tests.actuar(p_rol, p_t, p_aal);
  r := tests.intento(p_sql);
  reset role;
  return r;
end $$;
create function tests.sa(p_sql text) returns jsonb language sql as $$ select tests.como('superadmin', 'a', p_sql) $$;
create function tests.sa_i(p_sql text, p_aal text default 'aal2') returns text language sql as $$ select tests.como_i('superadmin', 'a', p_sql, p_aal) $$;

create function tests.n_aud(p_tenant uuid, p_accion text, p_objeto text default null) returns bigint
language sql security definer as $$
  select count(*) from ledger.auditoria_admin a
   where a.tenant_id = p_tenant and a.accion = p_accion and (p_objeto is null or a.objeto = p_objeto) $$;

create function tests.filas_modulos(p_t text) returns bigint
language sql security definer as $$ select count(*) from core.modulo_tenant where tenant_id = tests.id(p_t) $$;
create function tests.xmin_fila(p_t text, p_m text) returns text
language sql security definer as $$ select xmin::text from core.modulo_tenant where tenant_id = tests.id(p_t) and modulo = p_m $$;

-- Clientes de la prueba además de A y B: D (sincronización y cuotas), E (vacío), F (catálogo desglosado).
insert into core.tenant (id, nombre) values
  (tests.id('tenant-d'), 'Empresa simulada D'), (tests.id('tenant-e'), 'Empresa simulada E'), (tests.id('tenant-f'), 'Empresa simulada F');
insert into core.sede (id, tenant_id, nombre) values (tests.id('sede-d1'), tests.id('tenant-d'), 'Sede D1');

-- ===========================================================================================
-- 1. Estructura y permisos
-- ===========================================================================================
select is((select c.relrowsecurity from pg_class c where c.oid = 'core.bandera_funcion'::regclass), true, 'las banderas tienen RLS');
select is((select count(*) >= 1 from pg_policy p where p.polrelid = 'core.bandera_funcion'::regclass), true, 'y una política');
select is((select count(*) from pg_policy p where p.polrelid = 'core.bandera_funcion'::regclass and p.polcmd <> 'r'), 0::bigint, 'ninguna de escritura');
select is(has_table_privilege('authenticated', 'core.bandera_funcion', 'select') or has_table_privilege('anon', 'core.bandera_funcion', 'select')
          or has_table_privilege('service_role', 'core.bandera_funcion', 'select'), false, 'ningún rol de la API lee las banderas');
select is((select count(*) from core.bandera_funcion), (select count(*) from core.modulo_catalogo), 'hay una bandera por módulo del catálogo');
select is((select count(*) from core.bandera_funcion where habilitada_dev and habilitada_demo and habilitada_prod and not apagado_emergencia),
  (select count(*) from core.modulo_catalogo), 'todas encendidas en los tres entornos y sin apagado: hoy no cambia nada');
select is((select count(*) from core.modulo_catalogo), 22::bigint, 'el catálogo tiene los 22 módulos que existen hoy');
select is((select relrowsecurity from pg_class where oid = 'app.configuracion_entorno'::regclass), true, 'el entorno tiene RLS');
select is(has_table_privilege('authenticated', 'app.configuracion_entorno', 'select') or has_table_privilege('authenticated', 'app.configuracion_entorno', 'update'),
  false, 'y ningún cliente lo lee ni lo cambia');
select is((select count(*) from app.configuracion_entorno), 1::bigint, 'el entorno es una sola fila');
select is(app.entorno(), 'demo', 'por defecto, demo');
select throws_ok($$delete from app.configuracion_entorno$$, '23000', null, 'la fila de entorno no se borra');
select throws_ok($$truncate app.configuracion_entorno$$, '23000', null, 'ni se vacía');
select throws_ok($$insert into app.configuracion_entorno (id, entorno) values (false, 'dev')$$, '23514', null, 'no admite una segunda fila');
select throws_ok($$update app.configuracion_entorno set entorno = 'produccion'$$, '23514', null, 'ni un entorno fuera de dev, demo y prod');

select is((select string_agg(column_name || ':' || data_type, ',' order by column_name) from information_schema.columns
            where table_schema = 'core' and table_name = 'modulo_tenant' and column_name in ('origen', 'motivo', 'expira_en', 'limites')),
  'expira_en:timestamp with time zone,limites:jsonb,motivo:text,origen:text', 'core.modulo_tenant tiene las cuatro columnas nuevas');
select is((select count(*) from information_schema.columns where table_schema = 'core' and table_name = 'modulo_tenant' and column_name = 'estado_base'), 1::bigint,
  'y el estado base al que vuelve el módulo cuando la excepción vence');
select is((select string_agg(column_name || ':' || column_default, ',' order by column_name) from information_schema.columns
            where table_schema = 'core' and table_name in ('modulo_tenant', 'tenant') and column_name in ('origen', 'limites', 'modo_oferta')),
  'limites:''{}''::jsonb,modo_oferta:''demo''::text,origen:''plan''::text', 'con sus valores por defecto: plan, sin límites, demo');
select is((select string_agg(column_name || ':' || column_default, ',' order by column_name) from information_schema.columns
            where table_schema = 'core' and table_name = 'modulo_catalogo' and column_name in ('requiere', 'estado')),
  'estado:''activo''::text,requiere:''{}''::text[]', 'el catálogo tiene requiere y estado');
select is((select count(*) from core.tenant where modo_oferta <> 'demo'), 0::bigint, 'todo cliente existente queda en modo demo');
select is((select count(*) from core.modulo_catalogo where estado <> 'activo'), 0::bigint, 'y todo módulo existente, activo');
select is((select string_agg(modulo || '=>' || requiere::text, ',' order by modulo) from core.modulo_catalogo where cardinality(requiere) > 0),
  'conector_gestoria=>{cierre_nomina}', 'la única dependencia declarada es la evidente en el código');
select is((select count(*) from core.modulo_tenant where origen <> 'plan' or motivo is not null or expira_en is not null or limites <> '{}'::jsonb or estado_base is not null),
  0::bigint, 'las filas que ya existían quedan como origen plan, sin motivo, sin caducidad y sin límites');

-- Las comprobaciones de la tabla de módulos.
select throws_ok(format($$insert into core.modulo_tenant (tenant_id, modulo, activo, origen) values (%L, 'rondas', true, 'piloto')$$, tests.id('tenant-e')),
  '23514', null, 'un piloto sin motivo se rechaza');
select throws_ok(format($$insert into core.modulo_tenant (tenant_id, modulo, activo, origen, motivo) values (%L, 'rondas', true, 'manual', '   ')$$, tests.id('tenant-e')),
  '23514', null, 'y un motivo en blanco');
select throws_ok(format($$insert into core.modulo_tenant (tenant_id, modulo, activo, origen) values (%L, 'rondas', true, 'demo')$$, tests.id('tenant-e')),
  '23514', null, 'una demo sin motivo también');
select throws_ok(format($$insert into core.modulo_tenant (tenant_id, modulo, activo, origen, motivo) values (%L, 'rondas', true, 'regalo', 'x')$$, tests.id('tenant-e')),
  '23514', null, 'un origen fuera de los cinco se rechaza');
select throws_ok(format($$insert into core.modulo_tenant (tenant_id, modulo, activo, limites) values (%L, 'rondas', true, '[1]')$$, tests.id('tenant-e')),
  '23514', null, 'los límites son un objeto');
select throws_ok(format($$insert into core.modulo_tenant (tenant_id, modulo, activo, estado_base) values (%L, 'rondas', true, 'activo')$$, tests.id('tenant-e')),
  '23514', null, 'un estado base solo lo lleva una excepción');
select throws_ok(format($$insert into core.modulo_tenant (tenant_id, modulo, activo, origen, motivo, estado_base) values (%L, 'rondas', true, 'manual', 'x', 'quizá')$$, tests.id('tenant-e')),
  '23514', null, 'y es cobro, activo o apagado');
select lives_ok(format($$insert into core.modulo_tenant (tenant_id, modulo, activo, origen) values (%L, 'rondas', true, 'complemento')$$, tests.id('tenant-e')),
  'plan y complemento no necesitan motivo');
select lives_ok(format($$delete from core.modulo_tenant where tenant_id = %L$$, tests.id('tenant-e')), 'se limpia la prueba');

-- Las funciones nuevas son SECURITY DEFINER con la ruta de búsqueda fija y no las ejecuta ningún rol de la API.
select is((select coalesce(string_agg(n.nspname || '.' || p.proname, ',' order by n.nspname, p.proname), '')
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where p.proname in ('entorno', 'resolver_modulo', 'resolver_modulo_rec', 'fijar_bandera', 'fijar_entorno', 'fijar_excepcion_modulo',
                                'fijar_modo_oferta', 'fijar_excepcion_modulo_interno', 'anotar_cambio_plataforma', 'reconciliar_excepciones_vencidas',
                                'programar_reconciliacion_modulos', 'crear_bandera_modulo', 'validar_dependencias_modulo',
                                'plataforma_fijar_bandera', 'plataforma_fijar_entorno', 'plataforma_fijar_excepcion_modulo',
                                'plataforma_fijar_modo_oferta', 'plataforma_banderas', 'mis_modulos_resueltos')
              and (not p.prosecdef or not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c = 'search_path=pg_catalog, pg_temp'))),
  '', 'todas son SECURITY DEFINER con la ruta de búsqueda fija');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('app', 'core', 'plataforma')
              and p.proname in ('entorno', 'resolver_modulo', 'resolver_modulo_rec', 'fijar_bandera', 'fijar_entorno', 'fijar_excepcion_modulo',
                                'fijar_modo_oferta', 'fijar_excepcion_modulo_interno', 'anotar_cambio_plataforma', 'reconciliar_excepciones_vencidas',
                                'programar_reconciliacion_modulos', 'crear_bandera_modulo', 'validar_dependencias_modulo')
              and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute')
                   or has_function_privilege('public', p.oid, 'execute') or has_function_privilege('service_role', p.oid, 'execute'))),
  0::bigint, 'ninguna función de resolución ni de plataforma la ejecuta la API directamente');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('plataforma_fijar_bandera', 'plataforma_fijar_entorno', 'plataforma_fijar_excepcion_modulo',
                                                       'plataforma_fijar_modo_oferta', 'plataforma_banderas', 'mis_modulos_resueltos')
              and has_function_privilege('authenticated', p.oid, 'execute')), 6::bigint, 'los seis envoltorios de la API los ejecutan los usuarios con sesión');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('plataforma_fijar_bandera', 'plataforma_fijar_entorno', 'plataforma_fijar_excepcion_modulo',
                                                       'plataforma_fijar_modo_oferta', 'plataforma_banderas', 'mis_modulos_resueltos')
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute')
                   or has_function_privilege('service_role', p.oid, 'execute'))), 0::bigint, 'y ni anon, ni PUBLIC, ni el rol de servicio');
select is((select prosrc ~ 'core\.modulo_tenant' from pg_proc where oid = 'plataforma.fijar_excepcion_modulo(uuid, text, boolean, text, timestamptz, jsonb, text)'::regprocedure),
  false, 'la función de plataforma de excepciones no lee la tabla de módulos por su cuenta (lo hace la interna de core)');
select is((select prosrc ~ 'app\.resolver_modulo\(' from pg_proc where oid = 'app.modulo_activo_en(uuid, text)'::regprocedure), true,
  'app.modulo_activo_en delega en app.resolver_modulo');
select is((select pg_get_function_result(oid) from pg_proc where oid = 'app.modulo_activo_en(uuid, text)'::regprocedure), 'boolean',
  'y conserva su firma y su resultado booleano');
select is((select count(*) from pg_trigger where tgrelid = 'core.modulo_tenant'::regclass and tgname = 'auditar'), 1::bigint, 'la tabla de módulos sigue auditada');
select is((select pg_get_triggerdef(oid) like '%''origen'', ''motivo'', ''expira_en'', ''limites''%' from pg_trigger
            where tgrelid = 'core.modulo_tenant'::regclass and tgname = 'auditar'), true, 'y la auditoría guarda ahora origen, motivo, caducidad y límites');

-- ===========================================================================================
-- 2. Hoy no cambia nada
-- ===========================================================================================
select is((select count(*) from core.tenant t cross join core.modulo_catalogo c
            where app.modulo_activo_en(t.id, c.modulo) is distinct from
                  exists (select 1 from core.modulo_tenant m where m.tenant_id = t.id and m.modulo = c.modulo and m.activo)),
  0::bigint, 'la fórmula única da lo mismo que antes para todo cliente y todo módulo (con las banderas de hoy y sin excepciones)');
select is(tests.act('tenant-a', 'cuadrantes'), true, 'A conserva cuadrantes');
select is(tests.act('tenant-a', 'rondas'), false, 'y no tiene rondas');
select is(app.modulo_activo_en(null, 'cuadrantes'), false, 'sin cliente, apagado');
select is(app.modulo_activo_en(tests.id('tenant-a'), null), false, 'sin módulo, apagado');
select is(app.modulo_activo_en(gen_random_uuid(), 'cuadrantes'), false, 'un cliente que no existe, apagado');
select is(tests.act('tenant-a', 'inventado'), false, 'un módulo fuera del catálogo, apagado');
select is(tests.res('tenant-a', 'cuadrantes'), '{"razon": "ok", "limites": {}, "habilitado": true}'::jsonb, 'la resolución es exactamente {habilitado, razon, limites}');
select is((select array_agg(k order by k) from jsonb_object_keys(tests.res('tenant-a', 'rondas')) k), array['habilitado', 'limites', 'razon'],
  'con las tres claves también cuando está apagado');
select is(tests.res('tenant-a', 'rondas'), '{"razon": "plan_bloqueado", "limites": {}, "habilitado": false}'::jsonb, 'sin fila, plan_bloqueado');
select is(tests.res(null, 'cuadrantes') ->> 'habilitado', 'false', 'la resolución sin cliente tampoco falla');
select is(tests.res('tenant-a', null) ->> 'razon', 'plan_bloqueado', 'ni sin módulo');
select is(app.resolver_modulo(tests.id('tenant-a'), 'cuadrantes', null) ->> 'razon', 'ok', 'ni con un uso nulo');

-- ===========================================================================================
-- 3. Autorización de las funciones de plataforma
-- ===========================================================================================
select is(tests.como_i('operario', 'a', $$select api.plataforma_fijar_entorno('dev')$$), '42501: Solo un superadministrador de plataforma con segundo factor',
  'el operario no cambia el entorno');
select is(tests.como_i('supervisor', 'a', $$select api.plataforma_fijar_entorno('dev')$$) like '42501:%', true, 'ni el supervisor');
select is(tests.como_i('dispatcher', 'a', $$select api.plataforma_fijar_entorno('dev')$$) like '42501:%', true, 'ni el dispatcher');
select is(tests.como_i('admin_tenant', 'a', $$select api.plataforma_fijar_entorno('dev')$$) like '42501:%', true, 'ni el administrador del cliente');
select is(tests.como_i('superadmin', 'a', $$select api.plataforma_fijar_entorno('dev')$$, 'aal1') like '42501:%', true, 'ni el superadministrador sin segundo factor');
select tests.anonimo();
select is(tests.intento($$select api.plataforma_fijar_entorno('dev')$$) like '42501:%', true, 'anon no ejecuta la API de plataforma');
reset role;
select is(app.entorno(), 'demo', 'y el entorno sigue en demo tras todos los intentos');
select is(tests.como_i('operario', 'a', format($$select api.plataforma_fijar_bandera('cuadrantes', false, false, false, true)$$)) like '42501:%', true, 'el operario no apaga una bandera');
select is(tests.como_i('admin_tenant', 'a', format($$select api.plataforma_fijar_excepcion_modulo(%L, 'rondas', true, 'prueba de piloto')$$, tests.id('tenant-a'))) like '42501:%',
  true, 'el administrador del cliente no se da una excepción a sí mismo');
select is(tests.como_i('admin_tenant', 'a', format($$select api.plataforma_fijar_modo_oferta(%L, 'real')$$, tests.id('tenant-a'))) like '42501:%',
  true, 'ni cambia su modo de oferta');
select is(tests.como_i('admin_tenant', 'a', $$select api.plataforma_banderas()$$) like '42501:%', true, 'ni lee las banderas');
select is((select count(*) from core.bandera_funcion where apagado_emergencia), 0::bigint, 'ninguna bandera cambió');
select is((select count(*) from core.modulo_tenant where origen <> 'plan'), 0::bigint, 'ninguna excepción nació');
select is((select count(*) from core.tenant where modo_oferta <> 'demo'), 0::bigint, 'ningún modo de oferta cambió');
select is((select count(*) from plataforma.cambio_configuracion), 0::bigint, 'y el histórico de cambios globales sigue vacío');

-- Las funciones de plataforma comprueban por su cuenta: aunque se llegara a ellas, exigen al superadministrador.
select tests.actuar('operario', 'a');
reset role;
select is(tests.intento($$select plataforma.fijar_entorno('dev')$$) like '42501:%', true, 'plataforma.fijar_entorno exige superadministrador aunque se llame con otro rol de base de datos');
select is(tests.intento(format($$select plataforma.fijar_excepcion_modulo(%L, 'rondas', true, 'prueba de piloto')$$, tests.id('tenant-a'))) like '42501:%', true, 'y fijar_excepcion_modulo');
select is(tests.intento($$select plataforma.fijar_bandera('cuadrantes', true, true, true, true)$$) like '42501:%', true, 'y fijar_bandera');
select is(tests.intento(format($$select plataforma.fijar_modo_oferta(%L, 'real')$$, tests.id('tenant-a'))) like '42501:%', true, 'y fijar_modo_oferta');
select tests.actuar('operario', 'a');
select is(tests.intento($$select plataforma.fijar_entorno('dev')$$) like '42501: permission denied%', true, 'y el cliente no puede ni ejecutarlas');
reset role;


-- ===========================================================================================
-- 4. Apagado de emergencia y entorno
-- ===========================================================================================
select is(tests.sa($$select api.plataforma_fijar_bandera('cuadrantes', null, null, null, true, 'Fallo grave simulado')$$) ->> 'estado', 'actualizada',
  'la plataforma apaga cuadrantes de emergencia');
select is(tests.res('tenant-a', 'cuadrantes'), '{"razon": "apagado_emergencia", "limites": {}, "habilitado": false}'::jsonb, 'la razón es apagado_emergencia');
select is(tests.act('tenant-a', 'cuadrantes') or tests.act('tenant-b', 'cuadrantes'), false, 'la fórmula única lo hereda en todos los clientes');
select is(tests.act('tenant-a', 'ausencias'), true, 'y no toca otros módulos');
select is(tests.como_i('supervisor', 'a', format($$select l4.crear_cuadrante(%L, current_date + 30, current_date + 40)$$, tests.id('sede-a1'))),
  '42501: Módulo no contratado: cuadrantes', 'una función con puerta lo rechaza con el error de siempre');
select is(tests.como_i('operario', 'a', 'select app.modulo_activo(' || quote_literal('cuadrantes') || ')'), 'ok', 'la consulta del cliente no falla');
select tests.actuar('operario', 'a');
select is(app.modulo_activo('cuadrantes'), false, 'y dice que está apagado');
reset role;
-- Gana a todo: al entorno, a la excepción vigente y al plan.
select is(tests.sa($$select api.plataforma_fijar_bandera('cuadrantes', null, false, null, null)$$) ->> 'demo', 'false', 'se apaga también el entorno demo');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'cuadrantes', true, 'Excepción que no debe ganar', now() + interval '1 day')$$, tests.id('tenant-a'))) ->> 'estado',
  'actualizada', 'y A tiene una excepción vigente que lo enciende');
select is(tests.razon('tenant-a', 'cuadrantes'), 'apagado_emergencia', 'con las tres cosas, la razón sigue siendo apagado_emergencia');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'cuadrantes', null, null)$$, tests.id('tenant-a'))) ->> 'estado', 'revocada', 'se revoca la excepción');
select is(tests.sa($$select api.plataforma_fijar_bandera('cuadrantes', true, true, true, false)$$) ->> 'estado', 'actualizada', 'se levanta el apagado');
select is(tests.razon('tenant-b', 'cuadrantes'), 'ok', 'B vuelve a tener cuadrantes');
select is(tests.razon('tenant-a', 'cuadrantes'), 'ok', 'y A también: revocada la excepción, cuadrantes vuelve a lo que la plataforma le tenía dado');
select is((select estado_base from core.modulo_tenant where tenant_id = tests.id('tenant-a') and modulo = 'cuadrantes'), 'activo', 'su estado base era activo');
select is((select activo from core.modulo_tenant where tenant_id = tests.id('tenant-a') and modulo = 'cuadrantes'), true, 'y el campo activo de la fila vuelve a lo que era, no se queda como lo dejó la excepción');
update core.modulo_tenant set activo = true, origen = 'plan', motivo = null, expira_en = null, estado_base = null where tenant_id = tests.id('tenant-a') and modulo = 'cuadrantes';
select is(tests.razon('tenant-a', 'cuadrantes'), 'ok', 'se limpia la fila de A para el resto de la prueba');

-- Entorno: nueve combinaciones de entorno actual y bandera encendida solo en uno.
create function tests.matriz_entorno() returns text language plpgsql as $$
declare e text; f text; r text := '';
begin
  foreach f in array array['dev', 'demo', 'prod'] loop
    perform tests.sa(format($q$select api.plataforma_fijar_entorno(%L)$q$, f));
    foreach e in array array['dev', 'demo', 'prod'] loop
      perform tests.sa(format($q$select api.plataforma_fijar_bandera('pases_temporales', %L, %L, %L, false)$q$, e = 'dev', e = 'demo', e = 'prod'));
      r := r || f || '/' || e || '=' || left(tests.razon('tenant-a', 'pases_temporales'), 2) || ',';
    end loop;
  end loop;
  perform tests.sa($q$select api.plataforma_fijar_entorno('demo')$q$);
  perform tests.sa($q$select api.plataforma_fijar_bandera('pases_temporales', true, true, true, false)$q$);
  return r;
end $$;
select is(tests.matriz_entorno(), 'dev/dev=ok,dev/demo=en,dev/prod=en,demo/dev=en,demo/demo=ok,demo/prod=en,prod/dev=en,prod/demo=en,prod/prod=ok,',
  'una bandera encendida solo en un entorno deja pasar solo en ese entorno (ok frente a entorno_deshabilitado)');
select is(app.entorno(), 'demo', 'el entorno vuelve a demo');
select is(tests.res('tenant-a', 'pases_temporales'), '{"razon": "ok", "limites": {}, "habilitado": true}'::jsonb, 'y la bandera, a como estaba');
select is(tests.sa($$select api.plataforma_fijar_bandera('pases_temporales', false, false, false, false)$$) ->> 'estado', 'actualizada', 'una bandera apagada en los tres entornos');
select is(tests.res('tenant-a', 'pases_temporales'), '{"razon": "entorno_deshabilitado", "limites": {}, "habilitado": false}'::jsonb, 'da entorno_deshabilitado');
select is(tests.como_i('admin_tenant', 'a', format($$select l1.emitir_pase(%L, 4, 'refuerzo')$$, tests.id('sede-a1'))), '42501: Módulo no contratado: pases_temporales',
  'y la función de pases temporales queda cerrada');
-- El entorno gana a una excepción vigente.
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'pases_temporales', true, 'Excepción que no debe ganar al entorno', now() + interval '1 day')$$,
  tests.id('tenant-a'))) ->> 'estado', 'actualizada', 'A tiene una excepción vigente sobre pases temporales');
select is(tests.razon('tenant-a', 'pases_temporales'), 'entorno_deshabilitado', 'el entorno deshabilitado gana a la excepción vigente');
select is(tests.sa($$select api.plataforma_fijar_bandera('pases_temporales', true, true, true, false)$$) ->> 'estado', 'actualizada', 'se repone la bandera');
select is(tests.razon('tenant-a', 'pases_temporales'), 'ok', 'y con la excepción, que dice que sí, está habilitado');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'pases_temporales', null, null)$$, tests.id('tenant-a'))) ->> 'estado', 'revocada', 'se revoca la excepción de A');
update core.modulo_tenant set activo = true, origen = 'plan', motivo = null, expira_en = null, estado_base = null where tenant_id = tests.id('tenant-a') and modulo = 'pases_temporales';

-- ===========================================================================================
-- 5. Excepciones por cliente: vigentes, vencidas y sin borrar
-- ===========================================================================================
select is(tests.sa(format($$select api.plataforma_fijar_modo_oferta(%L, 'piloto', 'Empieza el piloto simulado')$$, tests.id('tenant-b'))) ->> 'estado', 'cambiado',
  'B pasa a modo piloto');
select is((select modo_oferta from core.tenant where id = tests.id('tenant-b')), 'piloto', 'y queda guardado');
select is(tests.razon('tenant-b', 'rondas'), 'plan_bloqueado', 'B no tiene rondas');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'rondas', true, 'Piloto de rondas de 30 días', now() + interval '30 days', '{"max_puntos": 25}')$$,
  tests.id('tenant-b'))) ->> 'estado', 'creada', 'la plataforma da a B rondas en piloto');
select is((select origen || '/' || activo || '/' || motivo from core.modulo_tenant where tenant_id = tests.id('tenant-b') and modulo = 'rondas'),
  'piloto/true/Piloto de rondas de 30 días', 'el origen sale del modo de oferta del cliente');
select is((select estado_base from core.modulo_tenant where tenant_id = tests.id('tenant-b') and modulo = 'rondas'), 'apagado', 'su estado base es apagado: sin la excepción no lo tendría');
select is(tests.res('tenant-b', 'rondas'), '{"razon": "ok", "limites": {"max_puntos": 25}, "habilitado": true}'::jsonb, 'B tiene rondas, con los límites de la excepción');
select is(tests.razon('tenant-a', 'rondas'), 'plan_bloqueado', 'y A, que no tiene excepción, no');
-- Una excepción puede apagar lo que el plan da.
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'ausencias', false, 'Pausa por revisión simulada', now() + interval '7 days')$$, tests.id('tenant-a'))) ->> 'origen',
  'demo', 'A está en modo demo y su excepción es de origen demo');
select is(tests.res('tenant-a', 'ausencias'), '{"razon": "plan_bloqueado", "limites": {}, "habilitado": false}'::jsonb, 'la excepción vigente que dice no, gana a la fila de plan');
select is(tests.como_i('operario', 'a', format($$select l4.solicitar_ausencia(%L, 'indisponibilidad', 'no_disponible', current_date + 40, current_date + 40)$$, tests.wr('tr-a1'))),
  '42501: Módulo no contratado: ausencias', 'y la función de ausencias queda cerrada');
select is((select estado_base from core.modulo_tenant where tenant_id = tests.id('tenant-a') and modulo = 'ausencias'), 'activo', 'su estado base es activo: la plataforma se lo tenía dado');
-- Un bloqueo temporal de un módulo contratado: al caducar, el módulo vuelve, no se queda apagado.
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'placas_nfc', false, 'Bloqueo temporal de placas', now() + interval '1 day')$$, tests.id('tenant-a'))) ->> 'estado', 'actualizada',
  'A tiene un bloqueo de un día sobre placas_nfc, que la plataforma le había dado');
select is(tests.razon('tenant-a', 'placas_nfc'), 'plan_bloqueado', 'mientras dura, bloqueado');
update core.modulo_tenant set expira_en = now() - interval '1 minute' where tenant_id = tests.id('tenant-a') and modulo = 'placas_nfc';
select is(tests.razon('tenant-a', 'placas_nfc'), 'ok', 'al caducar el bloqueo, el módulo vuelve a lo que tenía (no se queda apagado)');
select is(core.reconciliar_excepciones_vencidas(), 1::int, 'la reconciliación deja el campo activo como corresponde');
select is((select activo from core.modulo_tenant where tenant_id = tests.id('tenant-a') and modulo = 'placas_nfc'), true, 'y la fila lo dice');
update core.modulo_tenant set origen = 'plan', motivo = null, expira_en = null, estado_base = null where tenant_id = tests.id('tenant-a') and modulo = 'placas_nfc';
-- Vencida: no cuenta, y no se borra.
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, 'Piloto de visitas que va a caducar', now() + interval '2 days')$$,
  tests.id('tenant-b'))) ->> 'estado', 'creada', 'B tiene otro piloto, de visitas');
select is(tests.act('tenant-b', 'visitas'), true, 'vigente, cuenta');
select tests.k_ins('filas_b', tests.filas_modulos('tenant-b')::text);
update core.modulo_tenant set expira_en = now() - interval '1 hour' where tenant_id = tests.id('tenant-b') and modulo = 'visitas';
select is(tests.res('tenant-b', 'visitas'), '{"razon": "plan_bloqueado", "limites": {}, "habilitado": false}'::jsonb, 'vencida, no cuenta como activa');
select is(tests.filas_modulos('tenant-b')::text, tests.v('filas_b'), 'y la fila no se borra');
select is((select activo || '/' || origen || '/' || motivo from core.modulo_tenant where tenant_id = tests.id('tenant-b') and modulo = 'visitas'),
  'true/piloto/Piloto de visitas que va a caducar', 'con su motivo y su origen como histórico (el campo activo sigue como estaba hasta reconciliar)');
select is(tests.como_i('admin_tenant', 'b', format($$select count(*) from core.modulo_tenant where modulo = 'visitas'$$)), 'ok', 'el cliente sigue leyendo su fila vencida');
select is(core.reconciliar_excepciones_vencidas(), 1::int, 'la tarea de reconciliación pone al día el campo activo de la vencida (1 fila)');
select is((select activo from core.modulo_tenant where tenant_id = tests.id('tenant-b') and modulo = 'visitas'), false, 'ahora la fila también dice que no');
select is(core.reconciliar_excepciones_vencidas(), 0::int, 'una segunda pasada no cambia nada (repetible)');
select is(tests.n_aud(tests.id('tenant-b'), 'core.excepcion_modulo_vencida', 'core.modulo_tenant:visitas'), 1::bigint, 'y la vencida queda en la cadena de auditoría del cliente');
select is(tests.filas_modulos('tenant-b')::text, tests.v('filas_b'), 'sin borrar ninguna fila');
select is(core.programar_reconciliacion_modulos(), 'sin_pg_cron', 'sin pg_cron la tarea no se programa y lo dice (con pg_cron se programa cada 15 minutos)');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, 'Se renueva el piloto de visitas', now() + interval '3 days')$$, tests.id('tenant-b'))) ->> 'estado',
  'actualizada', 'la plataforma puede renovar una excepción vencida');
select is(tests.act('tenant-b', 'visitas'), true, 'y vuelve a contar');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', null, null)$$, tests.id('tenant-b'))) ->> 'estado', 'revocada', 'se revoca');
select is(tests.act('tenant-b', 'visitas'), false, 'y deja de contar sin borrar la fila');
select is(tests.filas_modulos('tenant-b')::text, tests.v('filas_b'), 'el número de filas es el mismo');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', null, null)$$, tests.id('tenant-b'))) ->> 'estado', 'sin_cambio', 'revocar dos veces no cambia nada');

-- ===========================================================================================
-- 6. Dependencias
-- ===========================================================================================
insert into core.modulo_catalogo (modulo, nombre, descripcion, clase, requiere) values ('zz_base', 'ZZ base', 'Módulo de prueba base', 'funcional', '{}');
insert into core.modulo_catalogo (modulo, nombre, descripcion, clase, estado, requiere) values
  ('zz_alto', 'ZZ alto', 'Módulo de prueba que requiere al medio', 'funcional', 'activo', '{zz_medio}'),
  ('zz_medio', 'ZZ medio', 'Módulo de prueba que requiere a la base', 'funcional', 'beta', '{zz_base}');
select is((select count(*) from core.modulo_catalogo where modulo like 'zz\_%'), 3::bigint, 'se pueden insertar a la vez dos módulos que se requieren, en cualquier orden');
select is((select estado from core.modulo_catalogo where modulo = 'zz_medio'), 'beta', 'el estado beta es válido');
select throws_ok($$update core.modulo_catalogo set estado = 'retirado' where modulo = 'zz_base'$$, '23514', null, 'y uno fuera de activo, beta y obsoleto no');
select is((select count(*) from core.bandera_funcion where clave like 'zz\_%' and habilitada_dev and habilitada_demo and not habilitada_prod and not apagado_emergencia),
  3::bigint, 'cada módulo nuevo recibe su bandera con los valores por defecto: encendida en dev y demo, apagada en prod');
select throws_ok($$update core.modulo_catalogo set requiere = '{zz_alto}' where modulo = 'zz_base'$$, '23514', null, 'un ciclo de tres módulos se rechaza');
select is(tests.detalle($$update core.modulo_catalogo set requiere = '{zz_alto}' where modulo = 'zz_base'$$), '23514|dependencia_ciclica', 'con su detalle');
select throws_ok($$update core.modulo_catalogo set requiere = '{zz_base}' where modulo = 'zz_base'$$, '23514', null, 'un módulo no se requiere a sí mismo');
select throws_ok($$update core.modulo_catalogo set requiere = '{zz_inexistente}' where modulo = 'zz_base'$$, '23503', null, 'una dependencia fuera del catálogo se rechaza');
select throws_ok($$insert into core.modulo_catalogo (modulo, nombre, descripcion, clase, requiere) values
  ('zz_p', 'ZZ p', 'Prueba de ciclo', 'funcional', '{zz_q}'), ('zz_q', 'ZZ q', 'Prueba de ciclo', 'funcional', '{zz_p}')$$, '23514', null,
  'dos módulos nuevos que se requieren entre sí se rechazan');
select is((select count(*) from core.modulo_catalogo where modulo in ('zz_p', 'zz_q')), 0::bigint, 'sin dejar ninguno');
select throws_ok($$delete from core.modulo_catalogo where modulo = 'zz_base'$$, '23503', null, 'un módulo que otro requiere no se borra');
select throws_ok($$update core.modulo_catalogo set requiere = array[null]::text[] where modulo = 'zz_base'$$, '23514', null, 'una dependencia nula tampoco');
select is((select requiere from core.modulo_catalogo where modulo = 'zz_alto'), '{zz_medio}'::text[], 'las dependencias válidas quedan como estaban');
-- Resolución.
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'zz_alto', true), (tests.id('tenant-a'), 'zz_medio', true);
select is(tests.res('tenant-a', 'zz_alto'), '{"razon": "dependencia_faltante", "limites": {}, "habilitado": false}'::jsonb, 'con el alto y el medio encendidos y sin la base: dependencia_faltante');
select is(tests.razon('tenant-a', 'zz_medio'), 'dependencia_faltante', 'el medio también');
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'zz_base', true);
select is(tests.razon('tenant-a', 'zz_alto') || '/' || tests.razon('tenant-a', 'zz_medio') || '/' || tests.razon('tenant-a', 'zz_base'), 'ok/ok/ok',
  'con la base encendida, la cadena entera resuelve');
select is(tests.act('tenant-a', 'zz_alto'), true, 'y la fórmula única también');
select is(tests.sa($$select api.plataforma_fijar_bandera('zz_base', null, null, null, true, 'Se apaga la base de prueba')$$) ->> 'estado', 'actualizada', 'se apaga la base de emergencia');
select is(tests.razon('tenant-a', 'zz_base') || '/' || tests.razon('tenant-a', 'zz_medio') || '/' || tests.razon('tenant-a', 'zz_alto'),
  'apagado_emergencia/dependencia_faltante/dependencia_faltante', 'la base apagada deja a los que la requieren en dependencia_faltante');
select is(tests.sa($$select api.plataforma_fijar_bandera('zz_base', null, null, null, false)$$) ->> 'estado', 'actualizada', 'se levanta');
select is(tests.sa($$select api.plataforma_fijar_entorno('prod')$$) ->> 'estado', 'cambiado', 'en producción');
select is(tests.razon('tenant-a', 'zz_base'), 'entorno_deshabilitado', 'un módulo nuevo está apagado en producción hasta que la plataforma encienda su bandera');
select is(tests.razon('tenant-a', 'cuadrantes'), 'ok', 'y los que ya existían siguen igual');
select is(tests.sa($$select api.plataforma_fijar_entorno('demo')$$) ->> 'estado', 'cambiado', 'vuelve a demo');
-- Un ciclo que se colara por otra vía no cuelga la resolución.
alter table core.modulo_catalogo disable trigger validar_dependencias;
update core.modulo_catalogo set requiere = '{zz_alto}' where modulo = 'zz_base';
select is(tests.razon('tenant-a', 'zz_alto'), 'dependencia_faltante', 'un ciclo ya guardado no cuelga la resolución: da dependencia_faltante');
update core.modulo_catalogo set requiere = '{}' where modulo = 'zz_base';
alter table core.modulo_catalogo enable trigger validar_dependencias;
select is((select tgenabled::text from pg_trigger where tgrelid = 'core.modulo_catalogo'::regclass and tgname = 'validar_dependencias'), 'O', 'el disparador vuelve a estar activo');
-- La dependencia real: el conector de gestoría necesita el cierre de nómina.
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'conector_gestoria', true);
select is(tests.res('tenant-a', 'conector_gestoria'), '{"razon": "dependencia_faltante", "limites": {}, "habilitado": false}'::jsonb, 'conector_gestoria sin cierre_nomina: dependencia_faltante');
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'cierre_nomina', true);
select is(tests.razon('tenant-a', 'conector_gestoria'), 'ok', 'con cierre_nomina, ok');
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-a') and modulo = 'cierre_nomina';
select is(tests.razon('tenant-a', 'conector_gestoria'), 'dependencia_faltante', 'si se apaga cierre_nomina, vuelve a faltar');
select is(tests.razon('tenant-a', 'cierre_nomina'), 'plan_bloqueado', 'y cierre_nomina da su propia razón');
-- Limpieza de la prueba.
delete from core.modulo_tenant where tenant_id = tests.id('tenant-a') and modulo in ('zz_alto', 'zz_medio', 'zz_base', 'conector_gestoria', 'cierre_nomina');
delete from core.bandera_funcion where clave like 'zz\_%';
delete from core.modulo_catalogo where modulo like 'zz\_%';
select is((select count(*) from core.modulo_catalogo), 22::bigint, 'el catálogo vuelve a los 22 módulos');
select is((select count(*) from core.bandera_funcion), 22::bigint, 'y las banderas');

-- ===========================================================================================
-- 7. Cuota y límites
-- ===========================================================================================
select ok(cobro.aplicar_plan(tests.id('tenant-d'), 'gratis', '{}', 'prueba', 'plataforma', null, null) is not null, 'D parte del plan Gratis');
select is(tests.res('tenant-d', 'pausas'), '{"razon": "ok", "limites": {"fotos_dias": 90, "max_centros": 1, "max_trabajadores": 5}, "habilitado": true}'::jsonb,
  'los límites base salen del plan: 5 trabajadores, 1 centro y 90 días de fotos');
select is(tests.razon('tenant-d', 'pausas', '{"trabajadores": 5}'), 'ok', 'cinco trabajadores caben');
select is(tests.res('tenant-d', 'pausas', '{"trabajadores": 6}'), '{"razon": "cuota_excedida", "limites": {"fotos_dias": 90, "max_centros": 1, "max_trabajadores": 5}, "habilitado": false}'::jsonb,
  'seis no: cuota_excedida, con los límites a la vista');
select is(tests.razon('tenant-d', 'pausas', '{"max_trabajadores": 6}'), 'cuota_excedida', 'el uso admite el nombre del límite');
select is(tests.razon('tenant-d', 'pausas', '{"centros": 2}'), 'cuota_excedida', 'dos centros no');
select is(tests.razon('tenant-d', 'pausas', '{"fotos_dias": 91}'), 'cuota_excedida', 'ni 91 días de fotos');
select is(tests.razon('tenant-d', 'pausas', '{"fotos_dias": 90, "centros": 1, "trabajadores": 5}'), 'ok', 'justo en el límite cabe');
select is(tests.razon('tenant-d', 'pausas', '{"trabajadores": 1, "centros": 9}'), 'cuota_excedida', 'basta que un valor se pase');
select is(tests.razon('tenant-d', 'pausas', '{"otra_cosa": 999, "trabajadores": "mucho", "centros": null}'), 'ok', 'un uso sin límite, no numérico o nulo se ignora');
select is(tests.razon('tenant-d', 'pausas', '[1,2]'), 'ok', 'y un uso que no es un objeto');
select is(tests.razon('tenant-d', 'ausencias', '{"trabajadores": 6}'), 'plan_bloqueado', 'sin módulo, la cuota no importa: manda plan_bloqueado');
update cobro.plan_tenant set trabajadores_max = 12 where tenant_id = tests.id('tenant-d');
select is(tests.razon('tenant-d', 'pausas', '{"trabajadores": 12}') || '/' || tests.razon('tenant-d', 'pausas', '{"trabajadores": 13}'), 'ok/cuota_excedida',
  'el tope de un prepago manda sobre el del plan');
update cobro.plan_tenant set trabajadores_max = null where tenant_id = tests.id('tenant-d');
select is(tests.sa(format($$select api.plataforma_fijar_modo_oferta(%L, 'real', 'Pasa a producción')$$, tests.id('tenant-d'))) ->> 'modo_oferta', 'real', 'D pasa a modo real');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'pausas', true, 'Ampliación acordada con el cliente', null, '{"max_trabajadores": 10, "extra": 3}')$$,
  tests.id('tenant-d'))) ->> 'origen', 'manual', 'en modo real la excepción es manual y sin caducidad');
select is(tests.res('tenant-d', 'pausas'), '{"razon": "ok", "limites": {"extra": 3, "fotos_dias": 90, "max_centros": 1, "max_trabajadores": 10}, "habilitado": true}'::jsonb,
  'los límites de la excepción se fusionan sobre los del plan');
select is(tests.razon('tenant-d', 'pausas', '{"trabajadores": 10}') || '/' || tests.razon('tenant-d', 'pausas', '{"trabajadores": 11}'), 'ok/cuota_excedida', 'manda el límite de la excepción');
select is(tests.razon('tenant-d', 'pausas', '{"extra": 4}'), 'cuota_excedida', 'también en los límites que el plan no tiene');
-- Sin plan: los límites salen de la propia fila.
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'rondas', true, 'Demostración acotada', null, '{"max_puntos": 5}')$$, tests.id('tenant-e'))) ->> 'estado', 'creada',
  'E no tiene plan y recibe rondas con un límite propio');
select is(tests.res('tenant-e', 'rondas'), '{"razon": "ok", "limites": {"max_puntos": 5}, "habilitado": true}'::jsonb, 'los límites son los de la excepción');
select is(tests.razon('tenant-e', 'rondas', '{"puntos": 6}'), 'cuota_excedida', 'y se aplican');
update core.modulo_tenant set limites = '{"max_celdas": 3}' where tenant_id = tests.id('tenant-a') and modulo = 'cuadrantes';
select is(tests.res('tenant-a', 'cuadrantes'), '{"razon": "ok", "limites": {"max_celdas": 3}, "habilitado": true}'::jsonb, 'sin plan, una fila de plan aporta sus límites');
select is(tests.razon('tenant-a', 'cuadrantes', '{"celdas": 4}'), 'cuota_excedida', 'y también se aplican');
update core.modulo_tenant set limites = '{}' where tenant_id = tests.id('tenant-a') and modulo = 'cuadrantes';
select is(tests.res('tenant-a', 'cuadrantes') -> 'limites', '{}'::jsonb, 'se repone');
-- La suscripción vigente es la segunda fuente del plan.
insert into cobro.suscripcion (tenant_id, stripe_subscription_id, estado, plan, modalidad, trabajadores, complementos, modulos, modulos_aplicados, total_mensual_centimos,
                               ultimo_evento_id, ultimo_evento_creado)
values (tests.id('tenant-f'), 'sub_PRUEBAFFFF', 'active', 'completo', 'anual', 3, '{}', '{rondas}', '{rondas}', 1000, 'evt_fixtureF', now());
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-f'), 'rondas', true);
select is(tests.res('tenant-f', 'rondas'), '{"razon": "ok", "limites": {}, "habilitado": true}'::jsonb, 'sin fila de plan de empresa, una suscripción vigente da el plan (el Completo no tiene límites)');
delete from core.modulo_tenant where tenant_id = tests.id('tenant-f');
delete from cobro.suscripcion where tenant_id = tests.id('tenant-f');

-- ===========================================================================================
-- 8. La sincronización de planes y de Stripe no pisa las excepciones
-- ===========================================================================================
-- Estado de D: Gratis, y una excepción manual sobre pausas (módulo de Gratis, que el cobro había aplicado).
select is((select origen from core.modulo_tenant where tenant_id = tests.id('tenant-d') and modulo = 'pausas'), 'manual', 'la fila de pausas de D es una excepción manual');
select is((select modulos_aplicados from cobro.plan_tenant where tenant_id = tests.id('tenant-d')), '{asistente_ia,base_conocimiento,metodos_fichaje,pausas}'::text[],
  'y el cobro tiene aplicados los cuatro módulos de Gratis');
select is((select origen from core.modulo_tenant where tenant_id = tests.id('tenant-d') and modulo = 'metodos_fichaje'), 'plan', 'las filas que escribió el cobro son de origen plan');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'cuadrantes', true, 'Cuadrantes de cortesía', now() + interval '30 days')$$, tests.id('tenant-d'))) ->> 'estado',
  'creada', 'D recibe cuadrantes como cortesía de 30 días, que el plan Gratis no incluye');
select tests.k_ins('exc_d', (select string_agg(modulo || '=' || activo || '/' || origen || '/' || coalesce(motivo, '-') || '/' || coalesce(expira_en::text, '-') || '/' || limites::text, ';' order by modulo)
                               from core.modulo_tenant where tenant_id = tests.id('tenant-d') and origen <> 'plan')::text);
select ok(cobro.aplicar_plan(tests.id('tenant-d'), 'profesional', '{}', 'prueba-sync-1', 'plataforma', 'mensual', null) is not null, 'D sube a Profesional');
select is((select string_agg(modulo || '=' || activo || '/' || origen || '/' || coalesce(motivo, '-') || '/' || coalesce(expira_en::text, '-') || '/' || limites::text, ';' order by modulo)
             from core.modulo_tenant where tenant_id = tests.id('tenant-d') and origen <> 'plan'), tests.v('exc_d'),
  'las excepciones vigentes quedan exactamente como estaban (activo, origen, motivo, caducidad y límites)');
select is(tests.act('tenant-d', 'cuadrantes'), true, 'la cortesía sigue activa');
select is((select 'cuadrantes' = any (modulos_aplicados) from cobro.plan_tenant where tenant_id = tests.id('tenant-d')), false,
  'y el cobro no se la anota como suya, de modo que nunca la apagará');
select is((select 'ausencias' = any (modulos_aplicados) from cobro.plan_tenant where tenant_id = tests.id('tenant-d')), true, 'los módulos del plan sí los anota el cobro como aplicados por él');
select is((select origen from core.modulo_tenant where tenant_id = tests.id('tenant-d') and modulo = 'ausencias'), 'plan', 'con origen plan');
select is(cobro.fijar_modulo_por_cobro(tests.id('tenant-d'), 'cuadrantes', false, 'prueba'), 'excepcion_vigente', 'una orden directa del cobro sobre la excepción se rechaza con razón');
select is(cobro.fijar_modulo_por_cobro(tests.id('tenant-d'), 'pausas', false, 'prueba'), 'excepcion_vigente', 'tanto para apagar como para encender');
select is(tests.n_aud(tests.id('tenant-d'), 'cobro.excepcion_respetada', 'core.modulo_tenant:cuadrantes'), 1::bigint, 'lo que el cobro habría cambiado y no cambió queda anotado');
select is(tests.act('tenant-d', 'cuadrantes') and tests.act('tenant-d', 'pausas'), true, 'las dos excepciones siguen vigentes');
-- Un bloqueo vigente sobre un módulo que el cobro había aplicado.
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'ausencias', false, 'Bloqueo temporal por revisión', now() + interval '1 day')$$, tests.id('tenant-d'))) ->> 'estado',
  'actualizada', 'D tiene bloqueado ausencias, que el plan Profesional da');
select ok(cobro.aplicar_plan(tests.id('tenant-d'), 'profesional', '{}', 'prueba-sync-2', 'plataforma', 'mensual', null) is not null, 'el cobro vuelve a aplicar el plan');
select is(tests.razon('tenant-d', 'ausencias'), 'plan_bloqueado', 'el bloqueo vigente resiste a la sincronización');
-- Vencido el bloqueo, el módulo vuelve al estado que el cobro tenía aplicado.
select tests.k_ins('filas_d', tests.filas_modulos('tenant-d')::text);
update core.modulo_tenant set expira_en = now() - interval '1 minute' where tenant_id = tests.id('tenant-d') and modulo = 'ausencias';
select is(tests.razon('tenant-d', 'ausencias'), 'ok', 'vencido el bloqueo, ausencias vuelve a lo que el plan tenía aplicado');
select is(core.reconciliar_excepciones_vencidas(), 1::int, 'la reconciliación pone al día el campo activo');
select is((select activo from core.modulo_tenant where tenant_id = tests.id('tenant-d') and modulo = 'ausencias'), true, 'y la fila refleja que está activo');
select is(tests.filas_modulos('tenant-d')::text, tests.v('filas_d'), 'sin borrar nada');
-- Webhook de Stripe: un evento de suscripción tampoco las pisa.
insert into cobro.cliente_stripe (tenant_id, stripe_customer_id) values (tests.id('tenant-d'), 'cus_PRUEBADDDD');
create function tests.evento(p_id text, p_tipo text, p_plan text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  reset role;
  set local role ops_cobro;
  select cobro.aplicar_evento(jsonb_build_object('id', p_id, 'tipo', p_tipo, 'creado', extract(epoch from now())::bigint, 'livemode', false, 'customer', 'cus_PRUEBADDDD',
    'suscripcion', jsonb_build_object('id', 'sub_PRUEBADDDD', 'estado', case when p_tipo = 'customer.subscription.deleted' then 'canceled' else 'active' end,
      'plan', p_plan, 'modalidad', 'mensual', 'trabajadores', 3, 'complementos', '[]'::jsonb, 'asientos_item_id', 'si_PRUEBADDD', 'total_centimos', 960, 'moneda', 'eur',
      'periodo_inicio', extract(epoch from now())::bigint, 'periodo_fin', extract(epoch from now())::bigint + 2592000, 'cancelar_al_final', false, 'antigua', false))) into r;
  reset role;
  return r;
end $$;
select tests.k_ins('exc_d2', (select string_agg(modulo || '=' || activo || '/' || origen || '/' || coalesce(motivo, '-') || '/' || limites::text, ';' order by modulo)
                                from core.modulo_tenant where tenant_id = tests.id('tenant-d') and modulo in ('cuadrantes', 'pausas'))::text);
select is(tests.evento('evt_SYNC1', 'customer.subscription.created', 'profesional') ->> 'resultado', 'aplicado', 'llega el evento de alta de la suscripción');
select is((select string_agg(modulo || '=' || activo || '/' || origen || '/' || coalesce(motivo, '-') || '/' || limites::text, ';' order by modulo)
             from core.modulo_tenant where tenant_id = tests.id('tenant-d') and modulo in ('cuadrantes', 'pausas')), tests.v('exc_d2'),
  'las dos excepciones vigentes siguen intactas tras el webhook');
select is(tests.evento('evt_SYNC2', 'customer.subscription.deleted', 'profesional') ->> 'resultado', 'aplicado', 'llega la baja de la suscripción: el cobro baja a D a Gratis');
select is((select plan from cobro.plan_tenant where tenant_id = tests.id('tenant-d')), 'gratis', 'D vuelve a Gratis');
select is((select string_agg(modulo || '=' || activo || '/' || origen || '/' || coalesce(motivo, '-') || '/' || limites::text, ';' order by modulo)
             from core.modulo_tenant where tenant_id = tests.id('tenant-d') and modulo in ('cuadrantes', 'pausas')), tests.v('exc_d2'),
  'y la baja no apaga ninguna excepción vigente');
select is(tests.act('tenant-d', 'equipo') or tests.act('tenant-d', 'ofertas_turno'), false, 'mientras que los módulos del plan que el cobro había aplicado sí se apagan');
select is(tests.filas_modulos('tenant-d') >= tests.v('filas_d')::bigint, true, 'y ninguna fila se borra: el histórico se conserva');
select is((select origen || '/' || activo from core.modulo_tenant where tenant_id = tests.id('tenant-d') and modulo = 'ausencias'), 'plan/false',
  'ausencias, cuya excepción había vencido, la recuperó el cobro como fila de plan y la apagó con la baja');
-- Una excepción vencida la recupera el cobro.
update core.modulo_tenant set expira_en = now() - interval '1 minute' where tenant_id = tests.id('tenant-d') and modulo = 'cuadrantes';
select is(tests.act('tenant-d', 'cuadrantes'), false, 'la cortesía de cuadrantes vence y, como el cobro no la había aplicado, queda apagada');
select is(cobro.fijar_modulo_por_cobro(tests.id('tenant-d'), 'cuadrantes', true, 'prueba-recupera'), 'activado', 'si el plan la incluye, el cobro recupera la fila vencida');
select is((select origen || '/' || activo || '/' || coalesce(motivo, '-') || '/' || coalesce(expira_en::text, '-') from core.modulo_tenant where tenant_id = tests.id('tenant-d') and modulo = 'cuadrantes'),
  'plan/true/-/-', 'como fila de plan, sin motivo ni caducidad (el histórico queda en la cadena de auditoría)');
select is(tests.n_aud(tests.id('tenant-d'), 'update', 'core.modulo_tenant') >= 3, true, 'cada cambio de la fila quedó en la auditoría con sus columnas nuevas');
select is((select despues like '%"origen": "plan"%' from ledger.auditoria_admin where tenant_id = tests.id('tenant-d') and accion = 'update' and objeto = 'core.modulo_tenant'
            order by seq desc limit 1), true, 'la anotación incluye el origen');
-- Los complementos llevan su propio origen.
select ok(cobro.aplicar_plan(tests.id('tenant-d'), 'esencial', '{api_webhooks}', 'prueba-compl', 'plataforma', 'mensual', null) is not null, 'D contrata el complemento api_webhooks');
select is((select origen || '/' || activo from core.modulo_tenant where tenant_id = tests.id('tenant-d') and modulo = 'api_webhooks'), 'complemento/true', 'su fila es de origen complemento');
select is(tests.sa(format($$select api.plataforma_fijar_modo_oferta(%L, 'demo')$$, tests.id('tenant-d'))) ->> 'antes', 'real', 'se repone el modo de oferta de D');

-- ===========================================================================================
-- 9. Funciones de plataforma: validación, idempotencia y auditoría
-- ===========================================================================================
-- Banderas.
select is(tests.sa_i($$select api.plataforma_fijar_bandera('Mal Nombre', true, true, true, false)$$) like '22023:%', true, 'una clave de bandera con espacios o mayúsculas se rechaza');
select is(tests.sa_i($$select api.plataforma_fijar_bandera(null, true, true, true, false)$$) like '22023:%', true, 'y una clave nula');
select is(tests.sa_i($$select api.plataforma_fijar_bandera('zz_tecnica', true, true, true, false)$$), '22023: Falta la descripción de la bandera nueva',
  'una bandera nueva que no es de un módulo exige descripción');
select is(tests.sa_i(format($$select api.plataforma_fijar_bandera('zz_tecnica', null, null, null, null, %L, 'Función técnica de prueba')$$, E'Mo\tivo con tabulador')) like '22023:%', true,
  'y un motivo con caracteres de control se rechaza');
select is(tests.sa($$select api.plataforma_fijar_bandera('zz_tecnica', null, null, null, null, 'Alta de la bandera de prueba', 'Función técnica de prueba')$$) ->> 'estado', 'creada',
  'con descripción se crea');
select is((select habilitada_dev || '/' || habilitada_demo || '/' || habilitada_prod || '/' || apagado_emergencia from core.bandera_funcion where clave = 'zz_tecnica'),
  'true/true/false/false', 'con los valores por defecto: dev y demo sí, prod no');
select tests.k_ins('ts_bandera', (select actualizada_en::text from core.bandera_funcion where clave = 'zz_tecnica'));
select is(tests.sa($$select api.plataforma_fijar_bandera('zz_tecnica', null, null, null, null)$$) ->> 'estado', 'sin_cambio', 'repetir la orden sin cambios devuelve sin_cambio');
select is((select actualizada_en::text from core.bandera_funcion where clave = 'zz_tecnica'), tests.v('ts_bandera'), 'y no toca la fila');
select is(tests.sa($$select api.plataforma_fijar_bandera('zz_tecnica', true, true, false, false)$$) ->> 'estado', 'sin_cambio', 'pasar los mismos valores tampoco cambia nada');
select is(tests.sa($$select api.plataforma_fijar_bandera('zz_tecnica', null, null, true, null)$$) ->> 'estado', 'actualizada', 'un valor nulo significa «sin cambio» y los demás se aplican');
select is((select habilitada_dev || '/' || habilitada_demo || '/' || habilitada_prod || '/' || apagado_emergencia from core.bandera_funcion where clave = 'zz_tecnica'),
  'true/true/true/false', 'solo cambió producción');
-- Entorno.
select is(tests.sa_i($$select api.plataforma_fijar_entorno('produccion')$$) like '22023:%', true, 'un entorno fuera de dev, demo y prod se rechaza');
select is(tests.sa_i($$select api.plataforma_fijar_entorno(null)$$) like '22023:%', true, 'y uno nulo');
select is(tests.sa($$select api.plataforma_fijar_entorno('demo')$$) ->> 'estado', 'sin_cambio', 'repetir el entorno actual devuelve sin_cambio');
select is(app.entorno(), 'demo', 'y el entorno sigue en demo');
-- Excepciones.
select is(tests.sa_i(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'inventado', true, 'Motivo de prueba')$$, tests.id('tenant-e'))) like '22023:%', true, 'un módulo fuera del catálogo se rechaza');
select is(tests.sa_i(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'rondas', true, 'Motivo de prueba')$$, gen_random_uuid())) like '23503:%', true, 'un cliente que no existe se rechaza');
select is(tests.sa_i($$select api.plataforma_fijar_excepcion_modulo(null, 'rondas', true, 'Motivo de prueba')$$) like '22023:%', true, 'y uno nulo');
select is(tests.sa_i(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, null)$$, tests.id('tenant-e'))) like '22023:%', true, 'sin motivo se rechaza');
select is(tests.sa_i(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, 'x')$$, tests.id('tenant-e'))) like '22023:%', true, 'con un motivo demasiado corto también');
select is(tests.sa_i(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, 'Motivo de prueba', now() - interval '1 minute')$$, tests.id('tenant-e'))) like '22023:%', true,
  'una caducidad pasada se rechaza');
select is(tests.sa_i(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, 'Motivo de prueba', null, '[1]')$$, tests.id('tenant-e'))) like '22023:%', true, 'límites que no son un objeto');
select is(tests.sa_i(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, 'Motivo de prueba', null, '{"max_x": -1}')$$, tests.id('tenant-e'))) like '22023:%', true, 'límites negativos');
select is(tests.sa_i(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, 'Motivo de prueba', null, '{"max_x": "mucho"}')$$, tests.id('tenant-e'))) like '22023:%', true, 'límites que no son números');
select is(tests.sa_i(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, 'Motivo de prueba', null, '{"Max X": 1}')$$, tests.id('tenant-e'))) like '22023:%', true, 'claves de límite con espacios o mayúsculas');
select is(tests.sa_i(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, 'Motivo de prueba', null, (select jsonb_object_agg('k' || n, 1) from generate_series(1, 21) n))$$,
  tests.id('tenant-e'))) like '22023:%', true, 'y más de veinte');
select is(tests.sa_i(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, 'Motivo de prueba', null, '{}', 'plan')$$, tests.id('tenant-e'))) like '22023:%', true,
  'un origen de plan no es una excepción');
select is(tests.filas_modulos('tenant-e'), 1::bigint, 'ninguna de esas órdenes dejó filas: E solo tiene la de rondas');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'rondas', true, 'Demostración acotada', null, '{"max_puntos": 5}')$$, tests.id('tenant-e'))) ->> 'estado', 'sin_cambio',
  'repetir la misma excepción devuelve sin_cambio');
select is(tests.filas_modulos('tenant-e'), 1::bigint, 'sin duplicar filas');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'rondas', true, 'Demostración acotada, ampliada', null, '{"max_puntos": 5}')$$, tests.id('tenant-e'))) ->> 'estado', 'actualizada',
  'cambiar el motivo la actualiza');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', true, 'Visitas por acuerdo manual', null, '{}', 'manual')$$, tests.id('tenant-e'))) ->> 'origen', 'manual',
  'el origen se puede fijar a mano');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'visitas', null, null)$$, tests.id('tenant-e'))) ->> 'estado', 'revocada', 'y revocar caduca la excepción');
select is((select expira_en <= clock_timestamp() from core.modulo_tenant where tenant_id = tests.id('tenant-e') and modulo = 'visitas'), true, 'su caducidad queda en el pasado');
select is(tests.filas_modulos('tenant-e'), 2::bigint, 'y la fila se conserva');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'asistente_ia', null, null)$$, tests.id('tenant-e'))) ->> 'estado', 'sin_cambio', 'revocar lo que no existe no hace nada');
select is(tests.filas_modulos('tenant-e'), 2::bigint, 'ni crea una fila');
-- Modo de oferta.
select is(tests.sa_i(format($$select api.plataforma_fijar_modo_oferta(%L, 'gratis')$$, tests.id('tenant-e'))) like '22023:%', true, 'un modo fuera de demo, piloto y real se rechaza');
select is(tests.sa_i(format($$select api.plataforma_fijar_modo_oferta(%L, 'real')$$, gen_random_uuid())) like '23503:%', true, 'un cliente que no existe se rechaza');
select is(tests.sa(format($$select api.plataforma_fijar_modo_oferta(%L, 'demo')$$, tests.id('tenant-e'))) ->> 'estado', 'sin_cambio', 'repetir el modo actual devuelve sin_cambio');
select is(tests.sa(format($$select api.plataforma_fijar_modo_oferta(%L, 'piloto', 'Empieza el piloto de E')$$, tests.id('tenant-e'))) ->> 'estado', 'cambiado', 'E pasa a piloto');
select is(tests.detalle(format($$update core.tenant set modo_oferta = 'real' where id = %L$$, tests.id('tenant-e'))), '42501|modo_oferta_solo_plataforma',
  'ni el propietario de la base lo cambia por otra vía que la función de plataforma');
select is((select modo_oferta from core.tenant where id = tests.id('tenant-e')), 'piloto', 'y el modo no se movió');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'activos', true, 'Piloto de activos de E', now() + interval '10 days')$$, tests.id('tenant-e'))) ->> 'origen', 'piloto',
  'el origen de una excepción sigue el modo de oferta del cliente');
select is((select count(*) from core.tenant where modo_oferta = 'real'), 0::bigint, 'ningún cliente quedó en real');
-- Lectura de la consola de plataforma.
select is(tests.sa($$select api.plataforma_banderas()$$) ->> 'entorno', 'demo', 'la consola lee el entorno');
select is(jsonb_array_length(tests.sa($$select api.plataforma_banderas()$$) -> 'banderas'), 23, 'y las 22 banderas de módulos más la de prueba');
select is((tests.sa($$select api.plataforma_banderas()$$) -> 'banderas' -> 0 ->> 'clave'), 'activos', 'ordenadas por clave');
delete from core.bandera_funcion where clave = 'zz_tecnica';

-- Auditoría: lo global queda en el histórico y en la cadena de cada cliente al que puede afectar.
select tests.k_ins('a_ban_a', tests.n_aud(tests.id('tenant-a'), 'plataforma.fijar_bandera')::text);
select tests.k_ins('a_ban_e', tests.n_aud(tests.id('tenant-e'), 'plataforma.fijar_bandera')::text);
select tests.k_ins('a_ban_d', tests.n_aud(tests.id('tenant-d'), 'plataforma.fijar_bandera')::text);
select tests.k_ins('a_ent_f', tests.n_aud(tests.id('tenant-f'), 'plataforma.fijar_entorno')::text);
select tests.k_ins('h_n', (select count(*) from plataforma.cambio_configuracion)::text);
select is(tests.sa($$select api.plataforma_fijar_bandera('cuadrantes', null, null, null, null, 'Revisión de la bandera de cuadrantes')$$) ->> 'estado', 'sin_cambio', 'una orden sin cambios también se anota');
select is(tests.n_aud(tests.id('tenant-a'), 'plataforma.fijar_bandera')::text, (tests.v('a_ban_a')::int + 1)::text, 'A, que tiene cuadrantes, recibe la anotación');
select is((select objeto from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'plataforma.fijar_bandera' order by seq desc limit 1), 'core.bandera_funcion:cuadrantes', 'sobre la bandera de cuadrantes');
select is(tests.n_aud(tests.id('tenant-d'), 'plataforma.fijar_bandera')::text, (tests.v('a_ban_d')::int + 1)::text, 'D, que también, la recibe');
select is(tests.n_aud(tests.id('tenant-e'), 'plataforma.fijar_bandera')::text, tests.v('a_ban_e'), 'E, que no tiene filas de cuadrantes, no');
select is((select (despues::jsonb ->> 'motivo') from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'plataforma.fijar_bandera' order by seq desc limit 1),
  'Revisión de la bandera de cuadrantes', 'con el motivo');
select is((select actor is not null and actor <> tests.id('user-superadmin') from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'plataforma.fijar_bandera'
            order by seq desc limit 1), true, 'y el actor va seudonimizado, no con la cuenta del superadministrador');
select is(tests.sa($$select api.plataforma_fijar_entorno('demo', 'Confirmación del entorno')$$) ->> 'estado', 'sin_cambio', 'el entorno también se anota aunque no cambie');
select is(tests.n_aud(tests.id('tenant-f'), 'plataforma.fijar_entorno')::text, (tests.v('a_ent_f')::int + 1)::text, 'en la cadena de todos los clientes, también la de F, que no tiene ningún módulo');
select is((select count(*) from plataforma.cambio_configuracion)::text, (tests.v('h_n')::int + 2)::text, 'y cada orden global deja una fila en el histórico');
select is((select tipo || '/' || objeto || '/' || motivo || '/' || (cambiado_por = tests.id('user-superadmin')) from plataforma.cambio_configuracion order by id desc limit 1),
  'entorno/entorno/Confirmación del entorno/true', 'con quién, qué y por qué');
select throws_ok($$update plataforma.cambio_configuracion set motivo = 'otro'$$, '42501', null, 'el histórico es de solo inserción');
select throws_ok($$delete from plataforma.cambio_configuracion$$, '42501', null, 'no se borra');
select throws_ok($$truncate plataforma.cambio_configuracion$$, '42501', null, 'ni se vacía');
select is(tests.n_aud(tests.id('tenant-e'), 'plataforma.fijar_excepcion_modulo') >= 5, true, 'cada excepción deja su anotación en la cadena del cliente');
select is((select objeto || '/' || (despues::jsonb ->> 'estado') from ledger.auditoria_admin where tenant_id = tests.id('tenant-e') and accion = 'plataforma.fijar_excepcion_modulo'
            order by seq desc limit 1), 'core.modulo_tenant:activos/creada', 'con el módulo y el resultado');
select is(tests.n_aud(tests.id('tenant-e'), 'plataforma.fijar_modo_oferta'), 2::bigint, 'el modo de oferta también (una anotación por orden, aunque no cambie)');
select is(tests.n_aud(tests.id('tenant-b'), 'plataforma.fijar_modo_oferta', 'core.tenant:' || tests.id('tenant-b')), 1::bigint, 'en el cliente al que se aplicó');
select is((select count(*) from generate_series(1, 1) where (ledger.verificar_auditoria(tests.id('tenant-a')) ->> 'ok')::boolean
            and (ledger.verificar_auditoria(tests.id('tenant-b')) ->> 'ok')::boolean and (ledger.verificar_auditoria(tests.id('tenant-d')) ->> 'ok')::boolean
            and (ledger.verificar_auditoria(tests.id('tenant-e')) ->> 'ok')::boolean and (ledger.verificar_auditoria(tests.id('tenant-f')) ->> 'ok')::boolean),
  1::bigint, 'las cadenas de auditoría de A, B, D, E y F verifican tras todo esto');

-- ===========================================================================================
-- 10. Aislamiento entre clientes y lectura del cliente
-- ===========================================================================================
select is(tests.como('operario', 'a', format($$select jsonb_build_object('n', count(*), 'ajenas', count(*) filter (where tenant_id <> %L)) from core.modulo_tenant$$, tests.id('tenant-a'))),
  jsonb_build_object('n', tests.filas_modulos('tenant-a'), 'ajenas', 0), 'A lee sus filas de módulos, con las columnas nuevas, y ninguna de otro cliente');
select is(tests.como('operario', 'b', format($$select to_jsonb(count(*)) from core.modulo_tenant where tenant_id = %L$$, tests.id('tenant-a'))), '0'::jsonb, 'B no ve las de A');
select is((select pg_get_function_arguments(oid) from pg_proc where oid = 'api.mis_modulos_resueltos()'::regprocedure), '',
  'api.mis_modulos_resueltos no recibe parámetros: el cliente sale del claim');
select is(tests.como('operario', 'a', $$select to_jsonb(count(*)) from api.mis_modulos_resueltos()$$), '22'::jsonb, 'cada cliente recibe sus 22 módulos');
select is(tests.como('operario', 'a', $$select jsonb_object_agg(modulo, razon) from api.mis_modulos_resueltos() where modulo in ('cuadrantes', 'ausencias', 'rondas', 'visitas', 'conector_gestoria')$$),
  '{"cuadrantes": "ok", "ausencias": "plan_bloqueado", "rondas": "plan_bloqueado", "visitas": "plan_bloqueado", "conector_gestoria": "plan_bloqueado"}'::jsonb,
  'A ve su módulo bloqueado con el motivo, en lugar de no verlo');
select is(tests.como('admin_tenant', 'b', $$select jsonb_object_agg(modulo, razon) from api.mis_modulos_resueltos() where modulo in ('cuadrantes', 'ausencias', 'rondas', 'visitas')$$),
  '{"cuadrantes": "ok", "ausencias": "ok", "rondas": "ok", "visitas": "plan_bloqueado"}'::jsonb, 'B ve lo suyo: la excepción de A no le llega');
select is(tests.como('admin_tenant', 'b', $$select to_jsonb(limites) from api.mis_modulos_resueltos() where modulo = 'rondas'$$), '{"max_puntos": 25}'::jsonb, 'B ve los límites de su piloto');
select is(tests.como('operario', 'a', $$select to_jsonb(limites) from api.mis_modulos_resueltos() where modulo = 'rondas'$$), '{}'::jsonb, 'y A no ve los de B');
select is(tests.como('operario', 'a', $$select to_jsonb(requiere) from api.mis_modulos_resueltos() where modulo = 'conector_gestoria'$$), '["cierre_nomina"]'::jsonb, 'la lectura incluye las dependencias');
select is(tests.como('operario', 'a', $$select to_jsonb(habilitado) from api.mis_modulos_resueltos() where modulo = 'cuadrantes'$$), 'true'::jsonb, 'y si está habilitado');
select is(tests.como_i('superadmin', 'a', $$select * from api.mis_modulos_resueltos()$$), '42501: Sin permiso', 'el superadministrador, sin cliente en el claim, no lee módulos de ningún cliente');
select tests.anonimo();
select is(tests.intento($$select * from api.mis_modulos_resueltos()$$) like '42501:%', true, 'anon no ejecuta la lectura');
reset role;
select tests.actuar('operario', 'a', 'aal2', extract(epoch from now())::bigint - 10);
select is(tests.intento($$select * from api.mis_modulos_resueltos()$$), '42501: Sin permiso', 'ni con el token caducado');
reset role;
select tests.sin_sesion();
select is(tests.intento($$select * from api.mis_modulos_resueltos()$$), '42501: Sin permiso', 'ni sin sesión');
reset role;
-- Ningún rol de cliente escribe ni lee banderas, entorno, excepciones, modo de oferta ni el histórico.
create table tests.intentos (n int primary key, sql text);
insert into tests.intentos values
  (1, $$insert into core.bandera_funcion (clave, descripcion) values ('zz_forjada', 'Forjada')$$),
  (2, $$update core.bandera_funcion set apagado_emergencia = true$$),
  (3, $$delete from core.bandera_funcion$$),
  (4, $$select * from core.bandera_funcion$$),
  (5, $$update app.configuracion_entorno set entorno = 'prod'$$),
  (6, $$select entorno from app.configuracion_entorno$$),
  (7, $$update core.tenant set modo_oferta = 'real'$$),
  (8, $$select * from plataforma.cambio_configuracion$$),
  (9, $$update core.modulo_tenant set origen = 'manual', motivo = 'forjado', expira_en = null$$),
  (10, $$update core.modulo_tenant set limites = '{"max_trabajadores": 9999}'$$),
  (11, $$insert into core.modulo_tenant (tenant_id, modulo, activo, origen, motivo) values (tests.id('tenant-a'), 'rondas', true, 'manual', 'forjado')$$),
  (12, $$delete from core.modulo_tenant$$),
  (13, $$update core.modulo_catalogo set requiere = '{}'$$),
  (14, $$update core.modulo_catalogo set estado = 'obsoleto'$$),
  (15, $$select app.entorno()$$),
  (16, $$select app.resolver_modulo(null, 'cuadrantes')$$),
  (17, $$select core.reconciliar_excepciones_vencidas()$$);
create function tests.intento_n(p_n int, p_rol text, p_t text) returns text language plpgsql as $$
declare r text;
begin
  perform tests.actuar(p_rol, p_t);
  r := tests.intento((select sql from tests.intentos where n = p_n));
  reset role;
  return r;
end $$;
grant select on tests.intentos to public;
select is((select string_agg(n::text, ',' order by n) from generate_series(1, 17) n where tests.intento_n(n, 'admin_tenant', 'a') not like '42501:%'), null,
  'el administrador de A recibe 42501 en las 17 operaciones prohibidas');
select is((select string_agg(n::text, ',' order by n) from generate_series(1, 17) n where tests.intento_n(n, 'supervisor', 'b') not like '42501:%'), null, 'y el supervisor de B también');
select is((select string_agg(n::text, ',' order by n) from generate_series(1, 17) n where tests.intento_n(n, 'operario', 'a') not like '42501:%'), null, 'y el operario de A');
select is((select string_agg(n::text, ',' order by n) from generate_series(1, 17) n where tests.intento_n(n, 'dispatcher', 'a') not like '42501:%'), null, 'y el dispatcher de A');
select is(tests.como_i('admin_tenant', 'b', format($$update core.modulo_tenant set activo = false where tenant_id = %L$$, tests.id('tenant-a'))), '42501: permission denied for table modulo_tenant',
  'B tampoco toca las filas de A');
select is((select count(*) from core.bandera_funcion where apagado_emergencia), 0::bigint, 'ninguna bandera cambió con los intentos');
select is(app.entorno(), 'demo', 'ni el entorno');
select is(tests.como('operario', 'a', $$select to_jsonb(count(*)) from core.modulo_catalogo where requiere <> '{}'$$), '1'::jsonb, 'el catálogo con sus dependencias sí lo lee cualquier sesión (es una lista de producto)');

-- ===========================================================================================
-- 11. Apagar un módulo no borra datos: el histórico se sigue leyendo
-- ===========================================================================================
-- A recupera ausencias con la orden de siempre de la plataforma, sobre una excepción ya vencida.
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'ausencias', null, null)$$, tests.id('tenant-a'))) ->> 'estado', 'revocada', 'se revoca el bloqueo de ausencias de A');
select is(tests.act('tenant-a', 'ausencias'), true, 'A recupera ausencias, que la plataforma le tenía dado');
select is(tests.sa(format($$select plataforma.activar_modulo(%L, 'ausencias', 'Reactivación de prueba')$$, tests.id('tenant-a'))) ->> 'estado', 'sin_cambio',
  'la orden de siempre de la plataforma no cambia el estado, pero recupera la fila vencida');
select is((select origen || '/' || activo || '/' || coalesce(motivo, '-') || '/' || coalesce(expira_en::text, '-') || '/' || coalesce(estado_base, '-') from core.modulo_tenant
            where tenant_id = tests.id('tenant-a') and modulo = 'ausencias'), 'plan/true/-/-/-', 'como fila de plan, sin restos de la excepción');
select is(tests.act('tenant-a', 'ausencias'), true, 'y cuenta');
select is(tests.sa(format($$select plataforma.activar_modulo(%L, 'visitas', 'Contratación de visitas de prueba')$$, tests.id('tenant-e'))) ->> 'estado', 'activado',
  'sobre la excepción revocada de un piloto (estado base apagado), la orden de siempre sí enciende');
select is((select origen || '/' || activo from core.modulo_tenant where tenant_id = tests.id('tenant-e') and modulo = 'visitas'), 'plan/true', 'como fila de plan');
-- Se genera histórico con los módulos encendidos.
select tests.actuar('supervisor', 'a');
insert into tests.k values ('cuad', l4.crear_cuadrante(tests.id('sede-a1'), current_date, current_date + 20)::text);
select is(l4.poner_celda(tests.v('cuad')::uuid, tests.wr('tr-a1'), tests.t0() + interval '5 days 8 hours', tests.t0() + interval '5 days 16 hours') is not null, true, 'A crea un cuadrante con un turno');
reset role;
select tests.actuar('operario', 'a');
select is((l4.solicitar_ausencia(tests.wr('tr-a1'), 'indisponibilidad', 'no_disponible', current_date + 40, current_date + 40) ->> 'estado'), 'declarada', 'y una indisponibilidad');
reset role;
create function tests.hist_a() returns text language sql security definer as $$
  select (select count(*) from l4.cuadrante where tenant_id = tests.id('tenant-a')) || '/' || (select count(*) from l4.celda_borrador where tenant_id = tests.id('tenant-a'))
         || '/' || (select count(*) from l4.ausencia where tenant_id = tests.id('tenant-a')) $$;
select is(tests.hist_a(), '1/1/1', 'A tiene un cuadrante, una celda y una ausencia');
select tests.k_ins('hist', tests.hist_a());
create function tests.lecturas_a() returns text language plpgsql as $$
declare c bigint; d bigint; a bigint;
begin
  perform tests.actuar('supervisor', 'a');
  select count(*) into c from l4.cuadrante;
  select count(*) into d from l4.celda_borrador;
  reset role;
  perform tests.actuar('operario', 'a');
  select count(*) into a from l4.ausencia;
  reset role;
  return c || '/' || d || '/' || a;
end $$;
select is(tests.lecturas_a(), '1/1/1', 'con todo encendido, el cliente lee su histórico');
create function tests.escrituras_a() returns text language plpgsql as $$
begin
  return tests.como_i('supervisor', 'a', format($q$select l4.crear_cuadrante(%L, current_date + 60, current_date + 70)$q$, tests.id('sede-a1'))) || ' | '
      || tests.como_i('operario', 'a', format($q$select l4.solicitar_ausencia(%L, 'indisponibilidad', 'no_disponible', current_date + 50, current_date + 50)$q$, tests.wr('tr-a1')));
end $$;
-- Por apagado de emergencia.
select is(tests.sa($$select api.plataforma_fijar_bandera('cuadrantes', null, null, null, true, 'Emergencia de prueba')$$) ->> 'estado', 'actualizada', 'apagado de emergencia de cuadrantes');
select is(tests.sa($$select api.plataforma_fijar_bandera('ausencias', null, null, null, true, 'Emergencia de prueba')$$) ->> 'estado', 'actualizada', 'y de ausencias');
select is(tests.escrituras_a(), '42501: Módulo no contratado: cuadrantes | 42501: Módulo no contratado: ausencias', 'las escrituras nuevas se congelan');
select is(tests.lecturas_a(), '1/1/1', 'las lecturas del histórico siguen funcionando');
select is(tests.hist_a(), tests.v('hist'), 'y no se borró nada');
select is(tests.sa($$select api.plataforma_fijar_bandera('cuadrantes', null, null, null, false)$$) ->> 'estado', 'actualizada', 'se levanta cuadrantes');
select is(tests.sa($$select api.plataforma_fijar_bandera('ausencias', null, null, null, false)$$) ->> 'estado', 'actualizada', 'y ausencias');
-- Por entorno.
select is(tests.sa($$select api.plataforma_fijar_bandera('cuadrantes', null, false, null, null)$$) ->> 'estado', 'actualizada', 'cuadrantes se deshabilita en demo');
select is(tests.sa($$select api.plataforma_fijar_bandera('ausencias', null, false, null, null)$$) ->> 'estado', 'actualizada', 'y ausencias');
select is(tests.escrituras_a(), '42501: Módulo no contratado: cuadrantes | 42501: Módulo no contratado: ausencias', 'las escrituras se congelan');
select is(tests.lecturas_a() || '/' || tests.hist_a(), '1/1/1/' || tests.v('hist'), 'las lecturas siguen y los datos están todos');
select is(tests.sa($$select api.plataforma_fijar_bandera('cuadrantes', null, true, null, null)$$) ->> 'estado', 'actualizada', 'se reponen las dos banderas');
select is(tests.sa($$select api.plataforma_fijar_bandera('ausencias', null, true, null, null)$$) ->> 'estado', 'actualizada', 'sí');
-- Por excepción vigente y por plan.
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'cuadrantes', false, 'Bloqueo de prueba del histórico', now() + interval '1 day')$$, tests.id('tenant-a'))) ->> 'estado',
  'actualizada', 'una excepción vigente apaga cuadrantes');
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-a') and modulo = 'ausencias';
select is(tests.escrituras_a(), '42501: Módulo no contratado: cuadrantes | 42501: Módulo no contratado: ausencias', 'las escrituras se congelan');
select is(tests.lecturas_a() || '/' || tests.hist_a(), '1/1/1/' || tests.v('hist'), 'las lecturas siguen y los datos están todos');
select is(tests.sa(format($$select api.plataforma_fijar_excepcion_modulo(%L, 'cuadrantes', null, null)$$, tests.id('tenant-a'))) ->> 'estado', 'revocada', 'se revoca el bloqueo');
update core.modulo_tenant set activo = true, origen = 'plan', motivo = null, expira_en = null, estado_base = null where tenant_id = tests.id('tenant-a') and modulo in ('cuadrantes', 'ausencias');
select is(tests.escrituras_a() like '%Módulo no contratado%', false, 'repuesto todo, las escrituras vuelven a funcionar');
select is(tests.hist_a(), '2/1/2', 'y el histórico creció con lo nuevo: dos cuadrantes y dos ausencias');
update core.modulo_tenant set activo = true where tenant_id = tests.id('tenant-a');

-- ===========================================================================================
-- 12. Las tres formas de entrega
-- ===========================================================================================
create function tests.habilitados(p_t text) returns text[] language sql security definer as $$
  select coalesce(array_agg(c.modulo order by c.modulo), '{}') from core.modulo_catalogo c where app.modulo_activo_en(tests.id(p_t), c.modulo) $$;
select tests.k_ins('b_antes', array_to_string(tests.habilitados('tenant-b'), ','));
insert into core.tenant (id, nombre) values (tests.id('tenant-g'), 'Empresa simulada G');

-- 12.1 Producto único: A solo con cuadrantes. Después sube a una suite sin reescribir lo que ya tenía.
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-a') and modulo <> 'cuadrantes';
select is(tests.habilitados('tenant-a'), array['cuadrantes'], 'producto único: A solo tiene cuadrantes');
select is(tests.razon('tenant-a', 'ausencias'), 'plan_bloqueado', 'y lo demás está bloqueado por el plan, no ausente');
select is(tests.como_i('operario', 'a', format($$select l4.solicitar_ausencia(%L, 'indisponibilidad', 'no_disponible', current_date + 51, current_date + 51)$$, tests.wr('tr-a1'))),
  '42501: Módulo no contratado: ausencias', 'sin el módulo no se registran ausencias nuevas');
select is(tests.lecturas_a(), '2/1/2', 'pero el histórico de ausencias, que ya existía, se lee');
select tests.k_ins('xmin_cuad', tests.xmin_fila('tenant-a', 'cuadrantes'));
select tests.k_ins('hist1', tests.hist_a());
select tests.k_ins('aud_a', (select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a'))::text);
select ok(cobro.aplicar_plan(tests.id('tenant-a'), 'profesional', '{}', 'prueba-forma-1', 'plataforma', 'mensual', null) is not null, 'A sube a la suite Profesional');
select is(tests.habilitados('tenant-a'), cobro.modulos_plan('profesional', 'encendido'), 'suite: A tiene exactamente los módulos del plan Profesional');
select is(tests.xmin_fila('tenant-a', 'cuadrantes'), tests.v('xmin_cuad'), 'la fila de cuadrantes no se reescribió al subir');
select is(tests.hist_a(), tests.v('hist1'), 'y el histórico de A está intacto');
select is(tests.como('operario', 'a', format($$select to_jsonb(l4.solicitar_ausencia(%L, 'indisponibilidad', 'no_disponible', current_date + 52, current_date + 52) ->> 'estado')$$, tests.wr('tr-a1'))),
  '"declarada"'::jsonb, 'ausencias, activado por la suite, ya funciona');
select is(tests.hist_a(), '2/1/3', 'y el histórico de A creció con lo nuevo sin perder lo anterior');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a')) > tests.v('aud_a')::bigint, true, 'la auditoría de A solo creció');
select is((ledger.verificar_auditoria(tests.id('tenant-a')) ->> 'ok')::boolean, true, 'y su cadena sigue verificando');
select is((select origen from core.modulo_tenant where tenant_id = tests.id('tenant-a') and modulo = 'cuadrantes'), 'plan', 'cuadrantes sigue siendo una fila de plan');

-- 12.2 Suite compuesta: G con el plan Completo y bajada a Profesional.
select ok(cobro.aplicar_plan(tests.id('tenant-g'), 'completo', '{}', 'prueba-forma-2', 'plataforma', 'anual', null) is not null, 'G contrata la suite Completo');
select is(tests.habilitados('tenant-g'), cobro.modulos_plan('completo', 'encendido'), 'tiene exactamente los módulos del plan Completo');
select is(tests.razon('tenant-g', 'dispositivo_registrado_obligatorio'), 'plan_bloqueado', 'el módulo de política que el plan solo deja disponible no se enciende solo');
select tests.k_ins('filas_g', tests.filas_modulos('tenant-g')::text);
select ok(cobro.aplicar_plan(tests.id('tenant-g'), 'profesional', '{}', 'prueba-forma-2b', 'plataforma', 'mensual', null) is not null, 'G baja a Profesional');
select is(tests.habilitados('tenant-g'), cobro.modulos_plan('profesional', 'encendido'), 'y pasa a tener solo los de Profesional');
select is(tests.filas_modulos('tenant-g')::text, tests.v('filas_g'), 'las filas de los módulos que perdió se conservan, apagadas');
select is(tests.razon('tenant-g', 'rondas'), 'plan_bloqueado', 'con su razón');

-- 12.3 Catálogo desglosado: F con Esencial y complementos sueltos, y subida sin reescribir.
select ok(cobro.aplicar_plan(tests.id('tenant-f'), 'esencial', '{api_webhooks,conector_gestoria}', 'prueba-forma-3', 'plataforma', 'mensual', null) is not null,
  'F contrata Esencial más dos complementos');
select is(tests.habilitados('tenant-f'), (select array_agg(m order by m) from unnest(cobro.modulos_plan('esencial', 'encendido') || array['api_webhooks']) m),
  'desglosado: tiene Esencial y el complemento de la API');
select is(tests.razon('tenant-f', 'conector_gestoria'), 'dependencia_faltante', 'el conector de gestoría, sin cierre de nómina, queda en dependencia_faltante a la vista');
select is((select string_agg(modulo || '=' || origen, ',' order by modulo) from core.modulo_tenant where tenant_id = tests.id('tenant-f') and modulo in ('api_webhooks', 'conector_gestoria')),
  'api_webhooks=complemento,conector_gestoria=complemento', 'las dos filas de complemento llevan ese origen');
select tests.k_ins('xmin_api', tests.xmin_fila('tenant-f', 'api_webhooks'));
select tests.k_ins('filas_f', tests.filas_modulos('tenant-f')::text);
select ok(cobro.aplicar_plan(tests.id('tenant-f'), 'profesional', '{api_webhooks,conector_gestoria}', 'prueba-forma-3b', 'plataforma', 'mensual', null) is not null, 'F sube a Profesional');
select is(tests.razon('tenant-f', 'conector_gestoria'), 'ok', 'con el cierre de nómina, el conector se habilita');
select is(tests.habilitados('tenant-f'), (select array_agg(m order by m) from unnest(cobro.modulos_plan('profesional', 'encendido') || array['api_webhooks', 'conector_gestoria']) m),
  'y F tiene Profesional y sus dos complementos');
select is(tests.xmin_fila('tenant-f', 'api_webhooks'), tests.v('xmin_api'), 'la fila del complemento que ya tenía no se reescribió');
select is(tests.filas_modulos('tenant-f') >= tests.v('filas_f')::bigint, true, 'y no se perdió ninguna fila');
select ok(cobro.aplicar_plan(tests.id('tenant-f'), 'profesional', '{api_webhooks}', 'prueba-forma-3c', 'plataforma', 'mensual', null) is not null, 'F deja de contratar el conector');
select is(tests.razon('tenant-f', 'conector_gestoria') || '/' || tests.razon('tenant-f', 'api_webhooks'), 'plan_bloqueado/ok', 'se apaga el conector y se conserva la API');
select is((select count(*) from core.modulo_tenant where tenant_id = tests.id('tenant-f') and modulo = 'conector_gestoria'), 1::bigint, 'con su fila conservada');
-- Nada de esto cruzó entre clientes.
select is(array_to_string(tests.habilitados('tenant-b'), ','), tests.v('b_antes'), 'lo que pasó en A, D, F y G no cambió los módulos de B');
select is(tests.habilitados('tenant-e') = array['activos', 'rondas', 'visitas'], true, 'ni los de E');

-- ===========================================================================================
-- 13. Estado final
-- ===========================================================================================
select is((select count(*) from generate_series(1, 1) where (ledger.verificar_auditoria(tests.id('tenant-a')) ->> 'ok')::boolean
            and (ledger.verificar_auditoria(tests.id('tenant-b')) ->> 'ok')::boolean and (ledger.verificar_auditoria(tests.id('tenant-d')) ->> 'ok')::boolean
            and (ledger.verificar_auditoria(tests.id('tenant-e')) ->> 'ok')::boolean and (ledger.verificar_auditoria(tests.id('tenant-f')) ->> 'ok')::boolean
            and (ledger.verificar_auditoria(tests.id('tenant-g')) ->> 'ok')::boolean),
  1::bigint, 'al terminar, las cadenas de auditoría de los seis clientes verifican');
select is((select count(*) from core.modulo_tenant where origen in ('piloto', 'manual', 'demo') and motivo is null), 0::bigint, 'toda excepción tiene su motivo');
select is((select count(*) from core.bandera_funcion), 22::bigint, 'y siguen las 22 banderas');

select * from finish();
rollback;
