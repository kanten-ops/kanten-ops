-- Asistente externo (migración 20261229000100): RLS en todas las tablas, aislamiento entre dos empresas, clave
-- que nadie lee desde la API, límites atómicos por usuario, empresa y mes, caché por empresa, valoración,
-- sugerencias sin datos personales, consumo agregado y puerta del módulo asistente_ia. Datos sintéticos.
begin;
select no_plan();
\ir fixtures/nucleo.sql

grant usage on schema tests to service_role;
grant execute on function tests.id(text) to service_role;
create function tests.como_servicio() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role service_role;
end $$;
grant execute on function tests.como_servicio() to public;
create table tests.k (n text primary key, v text);
grant select on tests.k to public;
create function tests.kv(p text) returns uuid language sql stable as $$ select v::uuid from tests.k where n = p $$;
grant execute on function tests.kv(text) to public;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), 'asistente_ia', true from unnest(array['a', 'b']) t;

-- 1. RLS, políticas y permisos
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'ia_externa' and c.relkind = 'r' and not c.relrowsecurity), 0, 'toda tabla de ia_externa tiene RLS');
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'ia_externa' and c.relkind = 'r' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)), 0,
  'toda tabla de ia_externa tiene política');
select is((select count(*)::int from information_schema.role_table_grants where table_schema = 'ia_externa' and grantee in ('anon', 'public')), 0,
  'anon y public no tocan las tablas');
select is((select count(*)::int from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'ia_externa' and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped and a.attname = 'tenant_id'), 5,
  'las cinco tablas llevan tenant_id');
select is(has_table_privilege('authenticated', 'ia_externa.clave', 'select'), false, 'la API no lee la tabla de claves');
select is(has_table_privilege('authenticated', 'ia_externa.cache', 'select'), false, 'la API no lee la caché');
select is(has_column_privilege('authenticated', 'ia_externa.uso', 'user_id', 'select'), false, 'el administrador no ve quién preguntó');
select is(has_column_privilege('authenticated', 'ia_externa.uso', 'clave_cache', 'select'), false, 'ni la clave de caché');
select is(has_column_privilege('authenticated', 'ia_externa.sugerencia', 'user_id', 'select'), false, 'ni quién sugirió');
select is(has_table_privilege('authenticated', 'ia_externa.uso', 'insert'), false, 'la API no escribe el uso');
select is((select count(*)::int from information_schema.columns where table_schema = 'api' and table_name = 'ia_externa_config'
            and column_name ~* 'cifrada|clave$|secret'), 0, 'la vista de configuración no tiene la clave');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'ia_externa_%' and p.prosecdef and not exists (
              select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0, 'las funciones definer fijan search_path');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'ia_externa_%'
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))), 0, 'anon y public no ejecutan nada');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('ia_externa_cfg_servicio', 'ia_externa_clave_leer', 'ia_externa_clave_guardar', 'ia_externa_clave_borrar',
              'ia_externa_reservar', 'ia_externa_cerrar', 'ia_externa_anotar', 'ia_externa_cache_leer', 'ia_externa_cache_escribir', 'ia_externa_valorar',
              'ia_externa_sugerir', 'ia_externa_purgar', 'ia_externa_restantes') and has_function_privilege('authenticated', p.oid, 'execute')), 0,
  'las personas no ejecutan las funciones del servicio');

-- 2. Configuración por el administrador con segundo factor
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.ia_externa_guardar_config('{"externa_activa": true}'::jsonb)$$, '23514', null, 'no se activa la búsqueda sin proveedor');
select throws_ok($$select api.ia_externa_guardar_config('{"proveedor": "deepseek"}'::jsonb)$$, '23514', null, 'proveedor fuera de la lista');
select throws_ok($$select api.ia_externa_guardar_config('{"riesgo_personalizadas": [{"id": "gas", "nombre": "Gas", "palabras": ["propano"]}]}'::jsonb)$$, '22023', null,
  'una categoría propia no usa un id de OpskrOn');
select throws_ok($$select api.ia_externa_guardar_config('{"riesgo_personalizadas": [{"id": "ok", "nombre": "Ok", "palabras": []}]}'::jsonb)$$, '22023', null, 'sin palabras no vale');
select throws_ok($$select api.ia_externa_guardar_config('{"limite_dia_usuario": -1}'::jsonb)$$, '23514', null, 'límite negativo');
select throws_ok($$select api.ia_externa_guardar_config('{"sector": "minería"}'::jsonb)$$, '23514', null, 'sector desconocido');
select is((api.ia_externa_guardar_config('{"externa_activa": true, "proveedor": "gemini", "modelo_grande": "gm", "modelo_pequeno": "gp", "sector": "piscinas",
  "limite_dia_usuario": 2, "limite_dia_empresa": 3, "tope_mes": 4, "cache_dias": 7, "terminos_privados": ["Hotel Cálamo"],
  "riesgo_personalizadas": [{"id": "soldadura", "nombre": "Soldadura", "palabras": ["soldar"]}], "advertencia": "Texto de la empresa A con aviso suficiente."}'::jsonb)) ->> 'proveedor',
  'gemini', 'A guarda su configuración');
select is((select clave_configurada from api.ia_externa_config), false, 'sin clave todavía');
select is((select count(*)::int from api.ia_externa_config), 1, 'A lee solo su fila');
select is((select riesgo_personalizadas -> 0 ->> 'id' from api.ia_externa_config), 'soldadura', 'la categoría propia se guarda');

select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.ia_externa_guardar_config('{"tope_mes": 9}'::jsonb)$$, '42501', null, 'sin segundo factor no se configura');
select is((select count(*)::int from api.ia_externa_config), 0, 'sin segundo factor no se lee la configuración');
select throws_ok($$select api.ia_externa_exigir_admin()$$, '42501', null, 'sin segundo factor no se toca la clave');

select tests.actuar('operario', 'a');
select throws_ok($$select api.ia_externa_guardar_config('{"tope_mes": 9}'::jsonb)$$, '42501', null, 'un operario no configura');
select is((select count(*)::int from api.ia_externa_config), 0, 'un operario no lee la configuración');
select throws_ok($$select api.ia_externa_consumo()$$, '42501', null, 'un operario no ve el consumo');
select is((select count(*)::int from ia_externa.uso), 0, 'un operario no lee el uso');
select is((api.ia_externa_estado() ->> 'externa_activa')::boolean, true, 'el operario sabe que puede buscar fuera');
select is((api.ia_externa_estado() ->> 'configurada')::boolean, false, 'y que falta la clave');
select is(api.ia_externa_estado() ->> 'advertencia', 'Texto de la empresa A con aviso suficiente.', 've la advertencia de su empresa');
select is((api.ia_externa_estado() ->> 'restantes_hoy')::int, 2, 'le quedan dos consultas hoy');
select ok(not (api.ia_externa_estado() ? 'proveedor') and not (api.ia_externa_estado() ? 'limite_dia_empresa'), 'el estado no revela proveedor ni límites de la empresa');

select tests.actuar('admin_tenant', 'a');
-- Direcciones del servicio propio: la forma se acota en la base (la función de borde exige además https y rechaza redes internas).
select is((api.ia_externa_guardar_config('{"proveedor": "openai_compatible", "base_url": "https://llm.ejemplo.eu/v1", "busqueda_url": "https://buscar.ejemplo.eu"}'::jsonb)) ->> 'base_url',
  'https://llm.ejemplo.eu/v1', 'se guarda la dirección de un servicio propio');
select throws_ok($$select api.ia_externa_guardar_config('{"base_url": "ftp://x.example"}'::jsonb)$$, '23514', null, 'la dirección debe ser http(s)');
select throws_ok($$select api.ia_externa_guardar_config('{"base_url": "https://a.example/con espacio"}'::jsonb)$$, '23514', null, 'sin espacios en la dirección');
select throws_ok($$select api.ia_externa_guardar_config(jsonb_build_object('base_url', 'https://a.example/' || repeat('x', 300)))$$, '23514', null, 'dirección demasiado larga');
select is((api.ia_externa_guardar_config('{"proveedor": "gemini", "base_url": ""}'::jsonb)) ->> 'proveedor', 'gemini', 'se puede volver a Gemini y vaciar la dirección');

-- 3. Aislamiento con la empresa B
select tests.actuar('admin_tenant', 'b');
select is((select count(*)::int from api.ia_externa_config), 0, 'B no ve la configuración de A');
select is((api.ia_externa_estado() ->> 'externa_activa')::boolean, false, 'B no tiene búsqueda externa');
select is((api.ia_externa_guardar_config('{"externa_activa": true, "proveedor": "anthropic", "tope_mes": 7}'::jsonb)) ->> 'proveedor', 'anthropic', 'B guarda la suya');
select is((select count(*)::int from api.ia_externa_config), 1, 'B lee una sola fila');
select is((select tope_mes from api.ia_externa_config), 7, 'con sus valores');

-- 4. Clave: solo el servicio, cifrada y ligada a la empresa
select tests.como_servicio();
select is(api.ia_externa_clave_guardar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'cifrada', 'v1cifrado-ficticio-aaaaaaaaaaaaaaaaaaaaaaaa', 'kek_version', 1)), true, 'se guarda la clave cifrada de A');
select is(api.ia_externa_clave_leer(tests.id('tenant-a')) ->> 'cifrada', 'v1cifrado-ficticio-aaaaaaaaaaaaaaaaaaaaaaaa', 'el servicio la lee');
select is(api.ia_externa_clave_leer(tests.id('tenant-b')) is null, true, 'la de A no sale por B');
select is((api.ia_externa_cfg_servicio(tests.id('tenant-a')) ->> 'clave_configurada')::boolean, true, 'la configuración marca la clave puesta');
select is(api.ia_externa_cfg_servicio(tests.id('tenant-a')) ? 'cifrada', false, 'la configuración no lleva la clave');
select tests.actuar('admin_tenant', 'a');
select is((select clave_configurada from api.ia_externa_config), true, 'el administrador solo ve que está configurada');
select throws_ok($$select api.ia_externa_clave_leer(tests.id('tenant-a'))$$, '42501', null, 'ni el administrador ejecuta la lectura de la clave');
select throws_ok($$select api.ia_externa_reservar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a')))$$, '42501', null, 'ni reserva cuota');

-- 5. Límites atómicos: usuario 2, empresa 3, mes 4
select tests.como_servicio();
select is((api.ia_externa_reservar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'), 'proveedor', 'gemini', 'modelo', 'gm',
  'clave_cache', repeat('a', 64))) ->> 'ok')::boolean, true, 'primera reserva');
reset role;
insert into tests.k select 'u1', (select id::text from ia_externa.uso order by creado_en limit 1);
set local role service_role;
select is((api.ia_externa_reservar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'))) ->> 'restantes_hoy')::int, 0, 'segunda: no quedan');
select is(api.ia_externa_reservar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'))) ->> 'motivo', 'dia_usuario', 'tercera: límite del usuario');
select is((api.ia_externa_reservar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-supervisor-a'))) ->> 'ok')::boolean, true, 'otra persona entra (3 de la empresa)');
select is(api.ia_externa_reservar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-dispatcher-a'))) ->> 'motivo', 'dia_empresa', 'límite diario de la empresa');
select is(api.ia_externa_restantes(tests.id('tenant-a'), tests.id('user-dispatcher-a')), 0, 'restantes de la empresa agotados');
select is(api.ia_externa_reservar(jsonb_build_object('tenant_id', tests.id('tenant-b'), 'user_id', tests.id('user-operario-b'))) ->> 'ok', 'true', 'la cuota de A no gasta la de B');
select is(api.ia_externa_cerrar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'id', tests.kv('u1'), 'estado', 'hecha', 'tokens_entrada', 100, 'tokens_salida', 40)), true, 'se cierra la consulta');
select is(api.ia_externa_cerrar(jsonb_build_object('tenant_id', tests.id('tenant-b'), 'id', tests.kv('u1'), 'estado', 'hecha')), false, 'B no cierra una consulta de A');
select throws_ok($$select api.ia_externa_cerrar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'id', gen_random_uuid(), 'estado', 'cualquiera'))$$, '22023', null, 'estado de cierre no válido');
-- Una reserva que quedó colgada deja de contar a los diez minutos.
reset role;
update ia_externa.uso set creado_en = now() - interval '11 minutes' where tenant_id = tests.id('tenant-a') and estado = 'reservada';
set local role service_role;
select is((api.ia_externa_reservar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-dispatcher-a'))) ->> 'ok')::boolean, true, 'la reserva caducada libera cuota');
-- Tope mensual (4): quedan 1 hecha + 1 nueva reservada y se rellena hasta el tope.
reset role;
update ia_externa.config set limite_dia_empresa = 100, limite_dia_usuario = 100 where tenant_id = tests.id('tenant-a');
insert into ia_externa.uso (tenant_id, user_id, accion, estado, dia) values
  (tests.id('tenant-a'), tests.id('user-operario-a'), 'externa', 'hecha', ia_externa.hoy()),
  (tests.id('tenant-a'), tests.id('user-operario-a'), 'externa', 'hecha', ia_externa.hoy());
set local role service_role;
select is(api.ia_externa_reservar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'))) ->> 'motivo', 'mes', 'tope mensual');
select is(api.ia_externa_reservar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'))) ->> 'ok', 'false', 'el tope no deja pasar');

-- 6. Caché por empresa
select is(api.ia_externa_cache_escribir(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'clave', repeat('a', 64), 'respuesta', '{"resumen":"x"}'::jsonb, 'proveedor', 'gemini', 'modelo', 'gm', 'dias', 7)), true, 'A guarda en caché');
select is(api.ia_externa_cache_leer(tests.id('tenant-a'), repeat('a', 64)) ->> 'resumen', 'x', 'A la lee');
select is(api.ia_externa_cache_leer(tests.id('tenant-b'), repeat('a', 64)) is null, true, 'B no lee la caché de A con la misma clave');
reset role;
update ia_externa.cache set caduca_en = now() - interval '1 minute';
set local role service_role;
select is(api.ia_externa_cache_leer(tests.id('tenant-a'), repeat('a', 64)) is null, true, 'una entrada caducada no se sirve');
select is(api.ia_externa_cache_escribir(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'clave', repeat('a', 64), 'respuesta', '{"resumen":"y"}'::jsonb, 'dias', 7)), true, 'se reescribe');

-- 7. Valoración: «no me sirvió» retira la caché y solo la da quien preguntó
select is(api.ia_externa_valorar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-supervisor-a'), 'uso_id', tests.kv('u1'), 'util', false)), false, 'otra persona no valora');
select is(api.ia_externa_valorar(jsonb_build_object('tenant_id', tests.id('tenant-b'), 'user_id', tests.id('user-operario-a'), 'uso_id', tests.kv('u1'), 'util', false)), false, 'otra empresa no valora');
select is(api.ia_externa_valorar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'), 'uso_id', tests.kv('u1'), 'util', false)), true, 'quien preguntó valora');
select is(api.ia_externa_cache_leer(tests.id('tenant-a'), repeat('a', 64)) is null, true, 'la valoración negativa saca la respuesta de la caché');

-- 8. Anotaciones y consumo
select isnt(api.ia_externa_anotar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'), 'accion', 'riesgo', 'categoria', 'gas')), null, 'se anota un bloqueo');
reset role;
insert into tests.k select 'cache1', api.ia_externa_anotar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'), 'accion', 'cache', 'clave_cache', repeat('c', 64)))::text;
set local role service_role;
select isnt(tests.kv('cache1'), null, 'y un acierto de caché, que devuelve su identificador');
select is(api.ia_externa_cache_escribir(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'clave', repeat('c', 64), 'respuesta', '{"resumen":"z"}'::jsonb, 'dias', 3)), true, 'se guarda otra respuesta');
select is(api.ia_externa_valorar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'), 'uso_id', tests.kv('cache1'), 'util', false)), true, 'también se valora un acierto de caché');
select is(api.ia_externa_cache_leer(tests.id('tenant-a'), repeat('c', 64)) is null, true, 'y esa valoración la saca de la caché');
select throws_ok($$select api.ia_externa_anotar(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'), 'accion', 'otra'))$$, '22023', null, 'acción desconocida');
select tests.actuar('admin_tenant', 'a');
select is((api.ia_externa_consumo() ->> 'bloqueadas_riesgo')::int, 1, 'el consumo cuenta el bloqueo');
select is((api.ia_externa_consumo() ->> 'cache')::int, 1, 'y la caché');
select cmp_ok((api.ia_externa_consumo() ->> 'consultas')::int, '>=', 3, 'y las consultas hechas del mes');
select is((api.ia_externa_consumo() ->> 'tokens_entrada')::int, 100, 'y los tokens estimados');
select is((api.ia_externa_consumo() ->> 'no_utiles')::int, 2, 'y las valoraciones');
select is((api.ia_externa_consumo() ->> 'tope_mes')::int, 4, 'con el tope del administrador');
select is(api.ia_externa_consumo() ->> 'pregunta', null, 'no hay texto de preguntas en el consumo');
select is((select count(*)::int from ia_externa.uso where tenant_id = tests.id('tenant-b')), 0, 'A no ve uso de B');
select is((select count(*)::int from ia_externa.uso), (select count(*)::int from ia_externa.uso where tenant_id = tests.id('tenant-a')), 'A ve solo el suyo');
select tests.actuar('admin_tenant', 'b');
select is((api.ia_externa_consumo() ->> 'consultas')::int, 0, 'B no ve consultas de A');
select is((api.ia_externa_consumo() ->> 'tope_mes')::int, 7, 'y su propio tope');

-- 9. Sugerencias sin datos personales
select tests.como_servicio();
select is((api.ia_externa_sugerir(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'), 'tema', 'Cambiar la cabeza de un aspersor pequeño')) ->> 'ok')::boolean, true, 'se sugiere un tema');
select is((api.ia_externa_sugerir(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-supervisor-a'), 'tema', 'cambiar la cabeza de un ASPERSOR pequeno')) ->> 'ok')::boolean, true, 'el mismo tema suma un aviso');
reset role;
select is((select veces from ia_externa.sugerencia where tenant_id = tests.id('tenant-a')), 2, 'sin filas duplicadas');
select is((select count(*)::int from ia_externa.sugerencia where tenant_id = tests.id('tenant-a')), 1, 'una sola fila pendiente');
set local role service_role;
select is((api.ia_externa_sugerir(jsonb_build_object('tenant_id', tests.id('tenant-b'), 'user_id', tests.id('user-operario-b'), 'tema', 'Cambiar la cabeza de un aspersor pequeño')) ->> 'ok')::boolean, true, 'B puede sugerir el mismo tema');
select throws_ok($$select api.ia_externa_sugerir(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-operario-a'), 'tema', '   '))$$, '22023', null, 'tema vacío');
do $$ begin for i in 1..5 loop perform api.ia_externa_sugerir(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-dispatcher-a'), 'tema', 'Tema distinto número ' || i)); end loop; end $$;
select is(api.ia_externa_sugerir(jsonb_build_object('tenant_id', tests.id('tenant-a'), 'user_id', tests.id('user-dispatcher-a'), 'tema', 'Otro tema más')) ->> 'motivo', 'limite_sugerencias', 'tope de cinco avisos al día por persona');
select tests.actuar('operario', 'a');
select is((select count(*)::int from api.ia_externa_sugerencias), 0, 'un operario no ve sugerencias');
select throws_ok($$select api.ia_externa_decidir_sugerencia(gen_random_uuid(), 'anadida')$$, '42501', null, 'un operario no decide');
select tests.actuar('admin_tenant', 'a');
select is((select count(*)::int from api.ia_externa_sugerencias where estado = 'pendiente'), 6, 'el administrador ve las pendientes de A');
select is((select count(*)::int from information_schema.columns where table_schema = 'api' and table_name = 'ia_externa_sugerencias' and column_name = 'user_id'), 0, 'sin identificar a quien avisó');
select is(api.ia_externa_decidir_sugerencia((select id from api.ia_externa_sugerencias where veces = 2), 'anadida', 'Añadido a la base'), true, 'el administrador la marca añadida');
select throws_ok($$select api.ia_externa_decidir_sugerencia(gen_random_uuid(), 'pendiente')$$, '22023', null, 'estado no válido');
select tests.actuar('admin_tenant', 'b');
select is(api.ia_externa_decidir_sugerencia((select id from ia_externa.sugerencia where tenant_id = tests.id('tenant-a') limit 1), 'descartada'), false, 'B no decide sobre una de A');
select is((select count(*)::int from api.ia_externa_sugerencias), 1, 'B ve solo la suya');

-- 10. Puerta del módulo y borrado de clave
select tests.como_servicio();
select is(api.ia_externa_clave_borrar(tests.id('tenant-a')), true, 'se borra la clave de A');
select is(api.ia_externa_clave_leer(tests.id('tenant-a')) is null, true, 'ya no existe');
select is((api.ia_externa_cfg_servicio(tests.id('tenant-a')) ->> 'externa_activa')::boolean, false, 'y la búsqueda externa se apaga');
reset role;
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-b') and modulo = 'asistente_ia';
set local role service_role;
select throws_ok($$select api.ia_externa_reservar(jsonb_build_object('tenant_id', tests.id('tenant-b'), 'user_id', tests.id('user-operario-b')))$$, '42501', null, 'sin módulo no se reserva');
select throws_ok($$select api.ia_externa_cache_leer(tests.id('tenant-b'), repeat('b', 64))$$, '42501', null, 'ni se lee la caché');
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.ia_externa_guardar_config('{"tope_mes": 8}'::jsonb)$$, '42501', null, 'ni se configura');
select tests.actuar('operario', 'b');
select throws_ok($$select api.ia_externa_estado()$$, '42501', null, 'ni se consulta el estado');

-- 11. Purga
select tests.como_servicio();
reset role;
update ia_externa.uso set conservar_hasta = current_date - 1 where tenant_id = tests.id('tenant-a') and accion = 'riesgo';
set local role service_role;
select cmp_ok((api.ia_externa_purgar() ->> 'uso')::int, '>=', 1, 'la purga borra el uso vencido');

select * from finish();
rollback;
