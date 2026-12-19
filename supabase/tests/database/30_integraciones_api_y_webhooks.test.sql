-- Bloque INTEGRACIONES (20270135000200): claves de API revocables y auditadas, API de lectura por empresa, límite de ritmo y webhooks
-- salientes con bandeja de salida. Dos clientes (A y B), los cuatro roles, RLS y datos sintéticos. Las fechas son relativas a hoy:
-- la prueba no caduca (a diferencia de las de nómina con fechas fijas, que son la deuda n.º 10 de los pendientes).
begin;
select no_plan();
\ir fixtures/planificacion.sql

grant usage on schema tests to ops_integracion, ops_entrega;
-- La clave de envoltura de los secretos de webhook: en producción la pone la función de borde desde OPS_WEBHOOK_KEK; aquí, una de prueba.
create function tests.kek() returns text language sql immutable as $$ select repeat('ab', 32) $$;
-- Alta y rotación pasan por la clave de envoltura: estos envoltorios la ponen, como lo hace la función de borde «webhooks-gestion».
create function tests.whg(p jsonb) returns jsonb language sql as $$ select api.integ_webhook_guardar(p, tests.kek()) $$;
create function tests.whr(p_id uuid, p_solape int default 24) returns jsonb language sql as $$ select api.integ_webhook_rotar_secreto(p_id, p_solape, tests.kek()) $$;
create function tests.h(p text) returns timestamptz language sql immutable as $$ select (p::timestamp) at time zone 'Europe/Madrid' $$;
create function tests.dia(n int) returns text language sql stable security definer as $$ select ((select v from tests.k where n = 'base')::date + n)::text $$;
create function tests.fichar(p_t text, p_tr text, p_tipo text, p_hora timestamptz, p_key text)
returns uuid language plpgsql security definer as $$
declare r jsonb; v_ev uuid := md5('evn:' || p_key)::uuid;
begin
  r := ledger.ingerir(tests.id('tenant-' || p_t), jsonb_build_object('event_id', v_ev, 'origen', 'aparato',
         'device_id', md5('devn:' || p_key)::uuid, 'device_seq', 1, 'device_prev_hash', repeat('0', 64),
         'worker_ref', tests.wr(p_tr), 'event_type', p_tipo, 'schema_version', 1,
         't_wall', to_char(p_hora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 't_mono', 1000,
         'boot_id', md5('bootn')::uuid, 'declared_time_quality', 'anclada', 'declared_metodo', 'qr_dinamico',
         'declared_g_level', 3)::text, null, null, false, null);
  if r ->> 'estado' <> 'creado' then raise exception 'fichaje fallido: %', r; end if;
  return v_ev;
end $$;
create function tests.aud(p_t text, p_accion text) returns bigint language sql stable security definer as $$
  select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-' || p_t) and accion like p_accion $$;
-- Hash de una clave para insertar claves de prueba con una fecha de caducidad ya pasada.
create function tests.token(p text) returns text language sql immutable as $$ select 'opk_' || substr(md5(p), 1, 8) || '_' || md5(p || 'a') || md5(p || 'b') $$;

-- Lunes de hace unas tres semanas: toda la prueba cuelga de esta fecha.
insert into tests.k values ('base', (date_trunc('week', current_date - 20))::date::text);

-- ===========================================================================================
-- 1. Estructura y permisos
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'integ' and c.relkind = 'r'), 8::bigint,
  'integ tiene sus ocho tablas');
select is((select array_agg(c.relname order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'integ' and c.relkind = 'r'
            and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)), array['intento_clave_invalida']::name[],
  'toda tabla de integ lleva tenant_id, salvo el contador de intentos con una clave inexistente (ocurre antes de saber de qué empresa es)');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'integ' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'toda tabla de integ tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'integ' and c.relkind = 'r'
            and not exists (select 1 from pg_policy p where p.polrelid = c.oid)), 0::bigint, 'toda tabla de integ tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'integ' and p.polcmd <> 'r'), 0::bigint, 'las políticas de integ son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'authenticated', 'service_role', 'ops_integracion', 'ops_entrega']) r,
                  unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'integ' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint, 'nadie escribe en las tablas de integ fuera de las funciones');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'service_role', 'ops_integracion', 'ops_entrega']) r
            where n.nspname = 'integ' and c.relkind = 'r' and has_table_privilege(r, c.oid, 'select')), 0::bigint, 'anon, service_role y los dos roles de borde no leen tablas de integ');
select is(has_column_privilege('authenticated', 'integ.clave_api', 'hash', 'select'), false, 'la huella de la clave no se lee ni por tabla');
select is(has_column_privilege('authenticated', 'integ.clave_api', 'prefijo', 'select'), true, 'el prefijo sí');
select is(has_table_privilege('authenticated', 'integ.webhook_secreto', 'select'), false, 'el secreto de firma no se lee por tabla');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'authenticated', 'service_role', 'public']) r
            where n.nspname = 'integ' and has_function_privilege(r, p.oid, 'execute')), 0::bigint, 'nadie de la API ejecuta funciones de integ');
select is((select array_agg(p.proname order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'integ' and has_function_privilege('ops_integracion', p.oid, 'execute')),
  array['api_ausencias', 'api_estado', 'api_fichajes', 'api_horas', 'api_periodos']::name[],
  'el rol de la API pública ejecuta las cinco lecturas y nada más: ni la bandeja de webhooks, ni autenticar, ni emitir (M-3)');
select is((select array_agg(p.proname order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'integ' and has_function_privilege('ops_entrega', p.oid, 'execute')),
  array['registrar_entrega', 'tomar_entregas']::name[],
  'el rol de entrega ejecuta la toma y el registro de entregas y nada más: no lee la API');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'integ' and has_function_privilege('ops_integracion', p.oid, 'execute') and has_function_privilege('ops_entrega', p.oid, 'execute')), 0::bigint,
  'los permisos de los dos roles no se solapan');
select is((select count(*) from pg_roles r where r.rolname in ('ops_integracion', 'ops_entrega') and coalesce(r.rolconfig, '{}') @> array['statement_timeout=10s']), 2::bigint,
  'los dos roles cortan una consulta a los 10 s (A-2)');
select is((select count(*) from pg_roles r where r.rolname in ('ops_integracion', 'ops_entrega') and r.rolcanlogin), 0::bigint, 'ninguno inicia sesión desde una migración: su credencial la da el entorno');
select is(has_function_privilege('ops_integracion', 'integ.tomar_entregas(int, text)', 'execute'), false, 'la función pública no puede tomar entregas (sus secretos y direcciones)');
select is(has_function_privilege('ops_entrega', 'integ.api_estado(text, text)', 'execute'), false, 'ni la de entrega leer la API');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'integ') and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint,
  'toda función SECURITY DEFINER de api e integ fija su search_path');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'api' and c.relkind = 'v' and coalesce(c.reloptions @> array['security_invoker=true'], false) is not true), 0::bigint,
  'toda vista de api es security_invoker');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('api', 'integ') and p.prosrc ~* 'jwt\(\)|request\.jwt'), 0::bigint,
  'ninguna función de api ni de integ lee el JWT directamente');
select is((select count(*) from core.modulo_catalogo where modulo = 'api_webhooks'), 1::bigint, 'el módulo api_webhooks está en el catálogo');

-- ===========================================================================================
-- 2. Puertas: módulo, rol y segundo factor
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(tests.intento($$select api.integ_clave_crear('Sin módulo', array['fichajes'])$$) like '42501:%', true, 'sin el módulo api_webhooks no se crea una clave');
select is(tests.intento($$select tests.whg('{"nombre": "x", "url": "https://hooks.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$) like '42501:%', true,
  'ni un webhook');
select is((select count(*) from api.integ_claves), 0::bigint, 'sin claves hasta crearlas');
reset role;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), m, true from unnest(array['a', 'b']) t, unnest(array['api_webhooks', 'cierre_nomina']) m;

select tests.actuar('admin_tenant', 'a', 'aal1');
select is(tests.intento($$select api.integ_clave_crear('Sin segundo factor', array['fichajes'])$$) like '42501:%', true, 'el administrador sin segundo factor no crea claves');
select tests.actuar('supervisor', 'a');
select is(tests.intento($$select api.integ_clave_crear('Supervisor', array['fichajes'])$$) like '42501:%', true, 'el supervisor no crea claves');
select is(tests.intento($$select tests.whg('{"nombre": "x", "url": "https://hooks.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$) like '42501:%', true, 'ni webhooks');
select is((select count(*) from api.integ_claves), 0::bigint, 'ni las lee');
select tests.actuar('operario', 'a');
select is(tests.intento($$select api.integ_clave_crear('Operario', array['fichajes'])$$) like '42501:%', true, 'el operario no crea claves');
select tests.actuar('dispatcher', 'a');
select is(tests.intento($$select api.integ_clave_crear('Dispatcher', array['fichajes'])$$) like '42501:%', true, 'el dispatcher tampoco');
select tests.anonimo();
select is(tests.intento($$select api.integ_clave_crear('Anon', array['fichajes'])$$) like '42501:%' or tests.intento($$select api.integ_clave_crear('Anon', array['fichajes'])$$) like '42883:%',
  true, 'anónimo, nada');

-- ===========================================================================================
-- 3. Datos: fichajes, fichas, ausencias y webhooks de las dos empresas
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.nomina_guardar_ficha(tests.wr('tr-a1'), 'E-001', 'CC-10', 'horas', null), true, 'A completa la ficha de tr-a1');
select is(api.nomina_guardar_ficha(tests.wr('tr-a2'), 'E-002', 'CC-10', 'horas', null), true, 'y la de tr-a2');
select is(tests.whg(format('{"nombre": "Suite RRHH", "url": "https://hooks.ejemplo.test/a", "eventos": ["periodo.cerrado", "periodo.reabierto", "ausencia.aprobada", "ausencia.cancelada", "fichaje.corregido"]}')::jsonb) ->> 'secreto'
  ~ '^whsec_[0-9a-f]{64}$', true, 'A crea un webhook y recibe su secreto una vez');
insert into tests.k values ('wha', (select id::text from api.integ_webhooks where nombre = 'Suite RRHH'));
select is(tests.whg('{"nombre": "Solo ausencias", "url": "https://gestoria.ejemplo.test/hook", "eventos": ["ausencia.aprobada"]}') ->> 'secreto' is not null, true,
  'A crea otro, solo de ausencias');
insert into tests.k values ('wha2', (select id::text from api.integ_webhooks where nombre = 'Solo ausencias'));
select tests.actuar('admin_tenant', 'b');
select is(api.nomina_guardar_ficha(tests.wr('tr-b1'), 'B-001', 'CC-20', 'horas', null), true, 'B completa la ficha de tr-b1');
select is(tests.whg('{"nombre": "Webhook de B", "url": "https://b.ejemplo.test/hook", "eventos": ["periodo.cerrado", "ausencia.aprobada"]}') ->> 'secreto' is not null, true,
  'B crea su webhook');
insert into tests.k values ('whb', (select id::text from api.integ_webhooks where nombre = 'Webhook de B'));

reset role;
select tests.fichar('a', 'tr-a1', 'entrada', tests.h(tests.dia(0) || ' 08:00'), 'a1e1');
select tests.fichar('a', 'tr-a1', 'salida', tests.h(tests.dia(0) || ' 16:00'), 'a1s1');
select tests.fichar('a', 'tr-a1', 'entrada', tests.h(tests.dia(1) || ' 08:00'), 'a1e2');
select tests.fichar('a', 'tr-a1', 'salida', tests.h(tests.dia(1) || ' 17:00'), 'a1s2');
select tests.fichar('a', 'tr-a2', 'entrada', tests.h(tests.dia(2) || ' 10:00'), 'a2e1');
select tests.fichar('a', 'tr-a2', 'salida', tests.h(tests.dia(2) || ' 14:30'), 'a2s1');
select tests.fichar('b', 'tr-b1', 'entrada', tests.h(tests.dia(0) || ' 09:00'), 'b1e1');
select tests.fichar('b', 'tr-b1', 'salida', tests.h(tests.dia(0) || ' 13:00'), 'b1s1');

-- Ausencias: A registra una baja de un día y aprueba unas vacaciones; B registra una baja.
select tests.actuar('admin_tenant', 'a');
select is(api.solicitar_ausencia(tests.wr('tr-a1'), 'registrada', 'baja', tests.dia(3)::date, tests.dia(3)::date) ->> 'estado', 'declarada', 'A registra una baja');
select is(l4.asignar_saldo(tests.wr('tr-a1'), 'vacaciones', 22) is not null, true, 'A asigna saldo de vacaciones');
select is(api.solicitar_ausencia(tests.wr('tr-a1'), 'solicitada', 'vacaciones', tests.dia(4)::date, tests.dia(5)::date, 2) ->> 'estado', 'solicitada', 'A solicita vacaciones');
insert into tests.k values ('vac', (select id::text from api.ausencias where categoria = 'vacaciones'));
select tests.actuar('admin_tenant', 'b');
select is(api.solicitar_ausencia(tests.wr('tr-b1'), 'registrada', 'baja', tests.dia(1)::date, tests.dia(1)::date) ->> 'estado', 'declarada', 'B registra una baja');
select tests.actuar('supervisor', 'a');
select is(api.decidir_ausencia(tests.u('vac'), 'aprobada') ->> 'estado', 'aprobada', 'el supervisor de A aprueba las vacaciones');

-- ===========================================================================================
-- 4. Claves: alta, huella, vista y aislamiento
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(tests.intento($$select api.integ_clave_crear('', array['fichajes'])$$) like '23514:%', true, 'el nombre no puede estar vacío');
select is(tests.intento($$select api.integ_clave_crear('x', array['nadie'])$$) like '23514:%', true, 'solo hay tres alcances');
select is(tests.intento($$select api.integ_clave_crear('x', array[]::text[])$$) like '23514:%', true, 'una clave sin alcance no vale');
select is(tests.intento($$select api.integ_clave_crear('x', array['fichajes'], 0)$$) like '22023:%', true, 'caduca entre 1 y 730 días');
select is(tests.intento($$select api.integ_clave_crear('x', array['fichajes'], 731)$$) like '22023:%', true, 'no más de dos años');
select is(tests.intento($$select api.integ_clave_crear('x', array['fichajes'], 30, 0)$$) like '23514:%', true, 'ritmo de al menos 1 por minuto');
select is(tests.intento($$select api.integ_clave_crear('x', array['fichajes'], 30, 121)$$) like '22023:%', true, 'y de como mucho 120: el techo lo fija la plataforma, no el administrador (A-2)');
select is(tests.intento($$select api.integ_clave_crear('x', array['fichajes'], 30, 601)$$) like '22023:%', true, 'ni 601');
insert into tests.k values ('tokA', (api.integ_clave_crear('Suite de RR. HH.', array['fichajes', 'ausencias', 'horas'], 90, 100)) ->> 'clave');
select is(tests.v('tokA') ~ '^opk_[0-9a-f]{8}_[0-9a-f]{64}$', true, 'la clave tiene la forma opk_prefijo_secreto');
insert into tests.k values ('tokAf', (api.integ_clave_crear('Solo fichajes', array['fichajes'], 30, 100)) ->> 'clave');
insert into tests.k values ('tokAr', (api.integ_clave_crear('De ritmo bajo', array['fichajes', 'horas', 'ausencias'], 30, 2)) ->> 'clave');
select is((select count(*) from api.integ_claves), 3::bigint, 'A ve sus tres claves');
select is((select count(*) from api.integ_claves where prefijo = substr(tests.v('tokA'), 1, 12)), 1::bigint, 'se reconoce por su prefijo');
select tests.actuar('admin_tenant', 'b');
insert into tests.k values ('tokB', (api.integ_clave_crear('ERP de B', array['fichajes', 'ausencias', 'horas'])) ->> 'clave');
select is((select count(*) from api.integ_claves), 1::bigint, 'B ve solo la suya');
reset role;
select is((select hash from integ.clave_api where prefijo = substr(tests.v('tokA'), 1, 12)), sha256(convert_to(tests.v('tokA'), 'UTF8')), 'la base guarda la huella SHA-256 de la clave');
select is((select count(*) from integ.clave_api where hash = convert_to(tests.v('tokA'), 'UTF8')), 0::bigint, 'y no la clave');
select is(tests.aud('a', 'integ.clave_crear'), 3::bigint, 'las tres altas de A constan en su cadena de auditoría');
select is((select count(*) from ledger.auditoria_admin where despues like '%' || substr(tests.v('tokA'), 14, 20) || '%' or antes like '%' || substr(tests.v('tokA'), 14, 20) || '%'), 0::bigint,
  'ni la auditoría guarda el secreto de la clave');
select is(tests.aud('b', 'integ.clave_crear'), 1::bigint, 'la de B, en la de B');
select is((select count(*) from ledger.verificar_auditoria(tests.id('tenant-a')) v where (v ->> 'ok')::boolean is not true), 0::bigint, 'la cadena de A sigue íntegra') ;

-- ===========================================================================================
-- 5. API de lectura: autenticación y alcance
-- ===========================================================================================
set local role ops_integracion;
select is(integ.api_estado(tests.v('tokA')) ->> 'estado', '200', 'la clave de A responde');
select is(integ.api_estado(tests.v('tokA')) #>> '{cuerpo,clave,nombre}', 'Suite de RR. HH.', 'dice de qué clave se trata');
select is(integ.api_estado(tests.v('tokA')) #>> '{cuerpo,clave,alcances}', '["fichajes", "ausencias", "horas"]', 'y sus alcances');
select is(integ.api_estado(null) ->> 'estado', '401', 'sin clave, 401');
select is(integ.api_estado('opk_00000000_' || repeat('0', 64)) #>> '{cuerpo,error,codigo}', 'clave_invalida', 'una clave inventada, clave_invalida');
select is(integ.api_estado('Bearer ' || tests.v('tokA')) ->> 'estado', '401', 'con prefijo Bearer pegado no vale');
select is(integ.api_estado(upper(tests.v('tokA'))) ->> 'estado', '401', 'en mayúsculas tampoco');
select is(integ.api_fichajes(tests.v('tokAf'), tests.dia(0)::date, tests.dia(6)::date) ->> 'estado', '200', 'la clave de fichajes lee fichajes');
select is(integ.api_horas(tests.v('tokAf'), null, tests.dia(0)::date, tests.dia(6)::date) #>> '{cuerpo,error,codigo}', 'sin_alcance', 'pero no horas');
select is(integ.api_ausencias(tests.v('tokAf'), tests.dia(0)::date, tests.dia(6)::date) ->> 'estado', '403', 'ni ausencias');
select is(integ.api_periodos(tests.v('tokAf')) ->> 'estado', '403', 'ni periodos');

-- ===========================================================================================
-- 6. Fichajes: solo los de la empresa de la clave
-- ===========================================================================================
select is(jsonb_array_length(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date) #> '{cuerpo,datos}'), 3, 'A ve sus tres jornadas válidas (dos de tr-a1 y una de tr-a2)');
select is((select array_agg(distinct x ->> 'codigo_empleado' order by x ->> 'codigo_empleado') from jsonb_array_elements(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date) #> '{cuerpo,datos}') x),
  array['E-001', 'E-002'], 'con el código de empleado de la ficha');
select is((select array_agg((x ->> 'duracion_s')::int order by x ->> 'inicio') from jsonb_array_elements(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date) #> '{cuerpo,datos}') x),
  array[28800, 32400, 16200], 'y la duración calculada por el libro: 8 h, 9 h y 4,5 h');
select is((integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date) #> '{cuerpo,datos,0}') ? 'nombre', false, 'la API no da nombres de personas');
select is((integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date) #>> '{cuerpo,datos,0,zona_horaria}'), 'Europe/Madrid', 'dice en qué zona se calcularon los días');
reset role;
select is((select count(*) from jsonb_array_elements(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date) #> '{cuerpo,datos}') x
            where x ->> 'worker_ref' = tests.wr('tr-b1')::text), 0::bigint, 'ningún fichaje de B en la respuesta de A') ;
set local role ops_integracion;
select is(jsonb_array_length(integ.api_fichajes(tests.v('tokB'), tests.dia(0)::date, tests.dia(6)::date) #> '{cuerpo,datos}'), 1, 'B ve su única jornada');
select is(integ.api_fichajes(tests.v('tokB'), tests.dia(0)::date, tests.dia(6)::date) #>> '{cuerpo,datos,0,codigo_empleado}', 'B-001', 'con su código');
select is(jsonb_array_length(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date, tests.wr('tr-b1')) #> '{cuerpo,datos}'), 0,
  'pedir con la clave de A la persona de B no devuelve nada, ni error que delate que existe');
select is(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date, tests.wr('tr-b1')) ->> 'estado', '200', 'y responde 200 igual que con una persona sin fichajes');
select is(jsonb_array_length(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(0)::date) #> '{cuerpo,datos}'), 1, 'filtrar por un solo día deja la jornada de ese día');
select is(jsonb_array_length(integ.api_fichajes(tests.v('tokA'), tests.dia(7)::date, tests.dia(9)::date) #> '{cuerpo,datos}'), 0, 'un rango sin fichajes devuelve la lista vacía');

-- Paginación: una página de una persona, y la unión de las páginas es el total.
select is(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date, null, false, 1) #>> '{cuerpo,siguiente}' is not null, true, 'con límite 1 hay página siguiente');
create temp table pag (n int, f jsonb);
do $$
declare r jsonb; cur text := null; i int := 0;
begin
  loop
    r := integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date, null, false, 1, cur);
    i := i + 1;
    insert into pag select i, x from jsonb_array_elements(r #> '{cuerpo,datos}') x;
    cur := r #>> '{cuerpo,siguiente}';
    exit when cur is null or i > 30;
  end loop;
end $$;
reset role;
select is((select count(*) from pag), 3::bigint, 'las páginas suman las tres jornadas');
select is((select count(distinct f) from pag), 3::bigint, 'sin repetir ninguna');
set local role ops_integracion;

-- La capa HTTP pasa NULL cuando falta el límite: la base aplica el valor por defecto (50) en todas las lecturas.
select is(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date, null, false, null) ->> 'estado', '200', 'un límite nulo vale el de por defecto en fichajes');
select is(integ.api_ausencias(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date, false, null, null) ->> 'estado', '200', 'en ausencias');
select is(integ.api_periodos(tests.v('tokA'), null, null) ->> 'estado', '200', 'en periodos');
select is(integ.api_horas(tests.v('tokA'), null, tests.dia(0)::date, tests.dia(6)::date, null, null) ->> 'estado', '200', 'y en horas');

-- Parámetros
select is(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(70)::date) #>> '{cuerpo,error,codigo}', 'parametro_invalido', 'más de 62 días no se admite');
select is(integ.api_fichajes(tests.v('tokA'), tests.dia(6)::date, tests.dia(0)::date) ->> 'estado', '400', 'ni un rango al revés');
select is(integ.api_fichajes(tests.v('tokA'), null, null) ->> 'estado', '400', 'ni sin fechas');
select is(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date, null, false, 0) ->> 'estado', '400', 'ni límite cero');
select is(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date, null, false, 201) ->> 'estado', '400', 'ni más de 200');
select is(integ.api_fichajes(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date, null, false, 10, 'no-es-un-cursor') ->> 'estado', '400', 'ni un cursor inventado');

-- ===========================================================================================
-- 7. Ausencias
-- ===========================================================================================
select is(jsonb_array_length(integ.api_ausencias(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date) #> '{cuerpo,datos}'), 2, 'A ve su baja registrada y sus vacaciones aprobadas');
select is((select array_agg(x ->> 'categoria' order by x ->> 'categoria') from jsonb_array_elements(integ.api_ausencias(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date) #> '{cuerpo,datos}') x),
  array['baja', 'vacaciones'], 'con su categoría neutra, sin diagnóstico');
select is((select array_agg(x ->> 'estado' order by x ->> 'categoria') from jsonb_array_elements(integ.api_ausencias(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date) #> '{cuerpo,datos}') x),
  array['declarada', 'aprobada'], 'y su estado');
select is(jsonb_array_length(integ.api_ausencias(tests.v('tokA'), tests.dia(4)::date, tests.dia(4)::date) #> '{cuerpo,datos}'), 1, 'filtrar por fecha deja solo lo que se solapa');
select is(jsonb_array_length(integ.api_ausencias(tests.v('tokB'), tests.dia(0)::date, tests.dia(6)::date) #> '{cuerpo,datos}'), 1, 'B ve solo su baja');
select is(integ.api_ausencias(tests.v('tokB'), tests.dia(0)::date, tests.dia(6)::date) #>> '{cuerpo,datos,0,codigo_empleado}', 'B-001', 'con su código');
select is(jsonb_array_length(integ.api_ausencias(tests.v('tokA'), tests.dia(0)::date, tests.dia(6)::date, true, tests.wr('tr-b1')) #> '{cuerpo,datos}'), 0, 'la clave de A no saca ausencias de B ni pidiéndolas');
select is(integ.api_ausencias(tests.v('tokA'), tests.dia(0)::date, tests.dia(400)::date) ->> 'estado', '400', 'más de 366 días no se admite');

-- ===========================================================================================
-- 8. Horas de periodos cerrados y periodos
-- ===========================================================================================
select is(jsonb_array_length(integ.api_horas(tests.v('tokA'), null, tests.dia(0)::date, tests.dia(6)::date) #> '{cuerpo,datos}'), 0, 'sin periodo cerrado no hay horas');
select is(integ.api_horas(tests.v('tokA')) ->> 'estado', '400', 'las horas piden periodo o fechas');
select is(jsonb_array_length(integ.api_periodos(tests.v('tokA')) #> '{cuerpo,datos}'), 0, 'ni periodos');
reset role;

select tests.actuar('admin_tenant', 'a');
select is(api.nomina_crear_periodo(tests.dia(0)::date, tests.dia(6)::date, 'Semana de prueba A') is not null, true, 'A crea el periodo');
insert into tests.k values ('perA', (select id::text from api.nomina_periodos where etiqueta = 'Semana de prueba A'));
select tests.actuar('admin_tenant', 'b');
select is(api.nomina_crear_periodo(tests.dia(0)::date, tests.dia(6)::date, 'Semana de prueba B') is not null, true, 'B crea el suyo');
insert into tests.k values ('perB', (select id::text from api.nomina_periodos where etiqueta = 'Semana de prueba B'));
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('cierreA', api.nomina_cerrar(tests.u('perA'), true, 'Cierre de prueba para la API de lectura') ->> 'hash');
select tests.actuar('admin_tenant', 'b');
insert into tests.k values ('cierreB', api.nomina_cerrar(tests.u('perB'), true, 'Cierre de prueba para la API de lectura') ->> 'hash');

set local role ops_integracion;
select is(jsonb_array_length(integ.api_periodos(tests.v('tokA')) #> '{cuerpo,datos}'), 1, 'A ve su periodo cerrado');
select is(integ.api_periodos(tests.v('tokA')) #>> '{cuerpo,datos,0,huella}', tests.v('cierreA'), 'con la huella del cierre');
select is(integ.api_periodos(tests.v('tokB')) #>> '{cuerpo,datos,0,huella}', tests.v('cierreB'), 'B ve el suyo y con su huella');
select is(jsonb_array_length(integ.api_horas(tests.v('tokA'), tests.u('perA')) #> '{cuerpo,datos}') >= 2, true, 'A lee las líneas del cierre');
select is((select sum((x #>> '{minutos,trabajados}')::int) from jsonb_array_elements(integ.api_horas(tests.v('tokA'), tests.u('perA')) #> '{cuerpo,datos}') x), 1290::bigint,
  'las horas trabajadas suman 21,5 h: 8 + 9 + 4,5, como las jornadas');
select is((select count(*) from jsonb_array_elements(integ.api_horas(tests.v('tokA'), tests.u('perA')) #> '{cuerpo,datos}') x where x ->> 'codigo_empleado' = 'B-001'), 0::bigint,
  'ninguna línea de B en las horas de A');
select is(integ.api_horas(tests.v('tokA'), tests.u('perB')) #> '{cuerpo,datos}', '[]'::jsonb, 'pedir con la clave de A el periodo de B devuelve lista vacía');
select is(integ.api_horas(tests.v('tokB'), tests.u('perA')) #> '{cuerpo,datos}', '[]'::jsonb, 'y al revés');
select is(integ.api_horas(tests.v('tokA'), tests.u('perA')) #>> '{cuerpo,datos,0,unidades}', 'minutos', 'las unidades se declaran');
select is(integ.api_horas(tests.v('tokA'), tests.u('perA')) #>> '{cuerpo,datos,0,huella_cierre}', tests.v('cierreA'), 'cada línea lleva la huella del cierre');
select is(jsonb_array_length(integ.api_horas(tests.v('tokB'), tests.u('perB')) #> '{cuerpo,datos}'), 1, 'B lee su única línea');
select is(integ.api_horas(tests.v('tokB'), tests.u('perB')) #>> '{cuerpo,datos,0,minutos,trabajados}', '240', 'con sus 240 minutos');
select is(integ.api_horas(tests.v('tokA'), tests.u('perA'), null, null, null, 1) #>> '{cuerpo,siguiente}' is not null, true, 'las horas también paginan');

-- ===========================================================================================
-- 9. Caducidad, revocación y ritmo
-- ===========================================================================================
reset role;
insert into integ.clave_api (tenant_id, nombre, prefijo, hash, alcances, caduca_en, creada_por, creada_en)
values (tests.id('tenant-a'), 'Caducada', substr(tests.token('cad'), 1, 12), sha256(convert_to(tests.token('cad'), 'UTF8')), array['fichajes'],
        clock_timestamp() - interval '1 second', tests.id('actor'), clock_timestamp() - interval '2 days');
set local role ops_integracion;
select is(integ.api_estado(tests.token('cad')) #>> '{cuerpo,error,codigo}', 'clave_caducada', 'una clave caducada se rechaza');
select is(integ.api_estado(tests.token('cad')) ->> 'estado', '401', 'con 401');

select tests.actuar('admin_tenant', 'a');
select is(tests.intento(format($$update integ.clave_api set caduca_en = now() + interval '10 years' where id = %L$$, (select id from api.integ_claves where nombre = 'Solo fichajes'))) like '42501:%', true,
  'ni siquiera el administrador alarga una clave por tabla (no tiene permiso de escritura)');
select is(tests.intento(format($$select api.integ_clave_revocar(%L, 'abc')$$, (select id from api.integ_claves where nombre = 'Solo fichajes'))) like '23514:%', true, 'revocar exige un motivo de al menos cinco caracteres');
reset role;
insert into tests.k values ('idKF', (select id::text from integ.clave_api where nombre = 'Solo fichajes'));
select tests.actuar('admin_tenant', 'b');
select is(tests.intento(format($$select api.integ_clave_revocar(%L, 'Intento de B sobre una clave de A')$$, tests.v('idKF'))) like '42501:%', true,
  'B no revoca una clave de A');
reset role;
select is((select revocada_en is null from integ.clave_api where nombre = 'Solo fichajes'), true, 'y la clave de A sigue viva');
select tests.actuar('supervisor', 'a');
select is(tests.intento(format($$select api.integ_clave_revocar(%L, 'Intento del supervisor')$$, tests.v('idKF'))) like '42501:%', true, 'el supervisor no revoca');
select tests.actuar('admin_tenant', 'a');
select is(api.integ_clave_revocar((select id from api.integ_claves where nombre = 'Solo fichajes'), 'Rotación de claves del trimestre'), true, 'A revoca su clave de solo fichajes');
select is(api.integ_clave_revocar((select id from api.integ_claves where nombre = 'Solo fichajes'), 'Rotación de claves del trimestre'), false, 'revocar dos veces no hace nada');
select is((select motivo_revocacion from api.integ_claves where nombre = 'Solo fichajes'), 'Rotación de claves del trimestre', 'consta el motivo');
reset role;
select is(tests.aud('a', 'integ.clave_revocar'), 1::bigint, 'la revocación consta una sola vez en la auditoría');
select is(tests.intento($$update integ.clave_api set revocada_en = null, revocada_por = null, motivo_revocacion = null where nombre = 'Solo fichajes'$$) like '42501:%', true,
  'una clave revocada no se reactiva ni con permisos de propietario');
select is(tests.intento($$delete from integ.clave_api where nombre = 'Solo fichajes'$$) like '42501:%', true, 'ni se borra');
select is(tests.intento($$update integ.clave_api set hash = sha256('otra'::bytea) where nombre = 'Solo fichajes'$$) like '42501:%', true, 'ni se le cambia la huella');
set local role ops_integracion;
select is(integ.api_estado(tests.v('tokAf')) #>> '{cuerpo,error,codigo}', 'clave_revocada', 'la clave revocada se rechaza al instante');
select is(integ.api_fichajes(tests.v('tokAf'), tests.dia(0)::date, tests.dia(6)::date) ->> 'estado', '401', 'en todas las rutas');
select is(integ.api_estado(tests.v('tokA')) ->> 'estado', '200', 'las demás claves de A siguen funcionando');

-- Ritmo: la clave de ritmo bajo (2 por minuto) deja pasar dos y corta la tercera.
reset role;
do $$ begin if extract(second from clock_timestamp()) > 50 then perform pg_sleep(11); end if; end $$;
set local role ops_integracion;
select is(integ.api_estado(tests.v('tokAr')) #>> '{ritmo,restante}', '1', 'primera llamada: queda una');
select is(integ.api_estado(tests.v('tokAr')) #>> '{ritmo,restante}', '0', 'segunda: ninguna');
select is(integ.api_estado(tests.v('tokAr')) ->> 'estado', '429', 'tercera: 429');
select is(integ.api_estado(tests.v('tokAr')) #>> '{cuerpo,error,codigo}', 'ritmo_excedido', 'ritmo_excedido');
select is((integ.api_estado(tests.v('tokAr')) #>> '{ritmo,reinicio_s}')::int between 1 and 60, true, 'dice en cuántos segundos se reinicia');
select is(integ.api_estado(tests.v('tokAr')) #>> '{ritmo,limite}', '2', 'y el límite');
select is(integ.api_estado(tests.v('tokA')) ->> 'estado', '200', 'el límite de una clave no afecta a otra clave de la misma empresa');
select is(integ.api_estado(tests.v('tokB')) ->> 'estado', '200', 'ni a la clave de otra empresa');

-- ===========================================================================================
-- 10. Registro de accesos
-- ===========================================================================================
reset role;
select is((select count(*) from integ.acceso where clave_id = (select id from integ.clave_api where nombre = 'Solo fichajes') and resultado = 'ok'), 1::bigint, 'la clave de solo fichajes tiene su lectura correcta anotada');
select is((select count(*) from integ.acceso where resultado = 'sin_alcance'), 3::bigint, 'y los tres intentos fuera de alcance');
select is((select count(*) from integ.acceso where resultado = 'clave_revocada'), 2::bigint, 'y los dos con la clave revocada');
select is((select count(*) from integ.acceso where resultado = 'ritmo_excedido'), 1::bigint, 'el exceso de ritmo se anota una sola vez por ventana, no en cada rechazo');
select is((select count(*) from integ.acceso where resultado = 'clave_caducada' and clave_id = (select id from integ.clave_api where nombre = 'Caducada')), 2::bigint, 'y la caducada');
select is((select count(*) from integ.acceso where resultado = 'parametro_invalido'), 8::bigint, 'y los ocho parámetros inválidos');
select is((select count(*) from integ.acceso a join integ.clave_api c on c.id = a.clave_id where a.tenant_id <> c.tenant_id), 0::bigint, 'ningún acceso apunta a una clave de otra empresa');
select is((select usos from integ.clave_api where nombre = 'De ritmo bajo'), 2::bigint, 'el contador de usos cuenta solo las llamadas servidas');
select is(tests.intento($$update integ.acceso set resultado = 'ok'$$) like '42501:%', true, 'el registro de accesos no se modifica');
select is(tests.intento($$delete from integ.acceso$$) like '42501:%', true, 'ni se borra');
select is(tests.intento($$truncate integ.acceso$$) like '42501:%', true, 'ni se vacía');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from api.integ_accesos) > 0, true, 'A lee su registro');
select is((select count(*) from api.integ_accesos where clave_id in (select id from integ.clave_api where tenant_id = tests.id('tenant-b'))), 0::bigint, 'sin accesos de claves de B');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.integ_accesos where clave_id in (select id from api.integ_claves where nombre = 'Suite de RR. HH.')), 0::bigint, 'B no ve los accesos de las claves de A');
select is((select count(distinct clave_id) from api.integ_accesos), 1::bigint, 'B ve los de su única clave');
select tests.actuar('supervisor', 'a');
select is((select count(*) from api.integ_accesos), 0::bigint, 'el supervisor no ve el registro');

-- ===========================================================================================
-- 11. Webhooks: validación, secreto, vista y aislamiento
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(tests.intento($$select tests.whg('{"nombre": "x", "url": "http://hooks.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$) like '22023:%', true, 'solo https');
select is(tests.intento($$select tests.whg('{"nombre": "x", "url": "https://localhost/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni localhost');
select is(tests.intento($$select tests.whg('{"nombre": "x", "url": "https://127.0.0.1/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni una dirección IP');
select is(tests.intento($$select tests.whg('{"nombre": "x", "url": "https://metadata.google.internal/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni el servidor de metadatos de la nube');
select is(tests.intento($$select tests.whg('{"nombre": "x", "url": "https://servidor.local/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni un nombre .local');
select is(tests.intento($$select tests.whg('{"nombre": "x", "url": "https://intranet/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni un nombre sin punto');
select is(tests.intento($$select tests.whg('{"nombre": "x", "url": "https://hooks.ejemplo.test/x", "eventos": ["fichaje.registrado"]}')$$) like '23514:%', true, 'solo eventos conocidos');
select is(tests.intento($$select tests.whg('{"nombre": "x", "url": "https://hooks.ejemplo.test/x", "eventos": []}')$$) like '23514:%', true, 'al menos un evento');
select is(tests.intento($$select tests.whg('{"nombre": "Suite RRHH", "url": "https://hooks.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$) like '23505:%', true, 'el nombre no se repite en la empresa');
select is((select count(*) from api.integ_webhooks), 2::bigint, 'A ve sus dos webhooks');
select is(tests.intento(format($$select secreto_cifrado from integ.webhook_secreto where webhook_id = %L$$, tests.u('wha'))) like '42501:%', true, 'el administrador no lee el secreto de su webhook');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.integ_webhooks), 1::bigint, 'B ve el suyo');
select is(tests.intento(format($$select tests.whg(jsonb_build_object('id', %L, 'nombre', 'Robado', 'url', 'https://b.ejemplo.test/robo', 'eventos', jsonb_build_array('periodo.cerrado')))$$, tests.u('wha'))) like '42501:%', true,
  'B no edita el webhook de A');
select is(tests.intento(format($$select tests.whr(%L)$$, tests.u('wha'))) like '42501:%', true, 'ni le rota el secreto');
select is(tests.intento(format($$select api.integ_webhook_probar(%L)$$, tests.u('wha'))) like '42501:%', true, 'ni le manda pruebas');

-- ===========================================================================================
-- 12. Eventos: solo a los webhooks de la empresa y del evento
-- ===========================================================================================
reset role;
select is((select count(*) from integ.entrega where evento = 'periodo.cerrado' and tenant_id = tests.id('tenant-a')), 1::bigint, 'el cierre de A encoló un aviso al webhook que lo pide');
select is((select count(*) from integ.entrega where evento = 'periodo.cerrado' and webhook_id = tests.u('wha2')), 0::bigint, 'y ninguno al que solo pide ausencias');
select is((select count(*) from integ.entrega where evento = 'periodo.cerrado' and tenant_id = tests.id('tenant-b')), 1::bigint, 'el cierre de B encoló el suyo');
select is((select count(*) from integ.entrega e join integ.webhook w on w.id = e.webhook_id where w.tenant_id <> e.tenant_id), 0::bigint, 'ninguna entrega apunta al webhook de otra empresa');
select is((select count(*) from integ.entrega where evento = 'ausencia.aprobada' and tenant_id = tests.id('tenant-a')), 2::bigint, 'las vacaciones aprobadas de A avisaron a los dos webhooks que las piden');
select is((select count(*) from integ.entrega where evento = 'ausencia.aprobada' and tenant_id = tests.id('tenant-b')), 0::bigint, 'y B, que no aprobó ninguna, no recibió nada');
select is((select payload ->> 'huella' from integ.entrega where evento = 'periodo.cerrado' and tenant_id = tests.id('tenant-a')), tests.v('cierreA'), 'el aviso de cierre lleva la huella del cierre');
select is((select payload ->> 'desde' from integ.entrega where evento = 'periodo.cerrado' and tenant_id = tests.id('tenant-a')), tests.dia(0), 'y las fechas del periodo');
select is((select payload ? 'nombre' or payload ? 'dni' from integ.entrega where evento = 'ausencia.aprobada' and tenant_id = tests.id('tenant-a') limit 1), false, 'los avisos no llevan nombres de personas');
select is((select payload ->> 'categoria' from integ.entrega where evento = 'ausencia.aprobada' and tenant_id = tests.id('tenant-a') limit 1), 'vacaciones', 'solo la categoría neutra');

-- Reapertura, cancelación y corrección
select tests.actuar('admin_tenant', 'a');
select is(api.nomina_reabrir(tests.u('perA'), 'Reapertura de prueba para el aviso') is not null, true, 'A reabre su periodo');
reset role;
select is((select count(*) from integ.entrega where evento = 'periodo.reabierto' and tenant_id = tests.id('tenant-a')), 1::bigint, 'la reapertura avisa');
select is((select count(*) from integ.entrega where evento = 'periodo.reabierto' and tenant_id = tests.id('tenant-b')), 0::bigint, 'solo a A');
insert into l1.correccion (id, tenant_id, worker_ref, sede_id, tipo, nueva_hora, motivo, propuesta_por)
values (tests.id('corr-a'), tests.id('tenant-a'), tests.wr('tr-a1'), tests.id('sede-a1'), 'anadir_salida', tests.h(tests.dia(0) || ' 16:00'), 'olvido', tests.id('actor'));
insert into l1.correccion_decision (correccion_id, tenant_id, decision, motivo, decidida_por, evento_corrector)
values (tests.id('corr-a'), tests.id('tenant-a'), 'aprobada', 'comprobado', tests.id('actor'), tests.id('ev-corrector'));
select is((select count(*) from integ.entrega where evento = 'fichaje.corregido' and tenant_id = tests.id('tenant-a')), 1::bigint, 'la corrección aprobada avisa');
insert into l1.correccion (id, tenant_id, worker_ref, sede_id, tipo, nueva_hora, motivo, propuesta_por)
values (tests.id('corr-a2'), tests.id('tenant-a'), tests.wr('tr-a1'), tests.id('sede-a1'), 'anadir_salida', tests.h(tests.dia(1) || ' 17:00'), 'olvido', tests.id('actor'));
insert into l1.correccion_decision (correccion_id, tenant_id, decision, motivo, decidida_por, evento_corrector) values (tests.id('corr-a2'), tests.id('tenant-a'), 'rechazada', 'no_procede', tests.id('actor'), null);
select is((select count(*) from integ.entrega where evento = 'fichaje.corregido' and tenant_id = tests.id('tenant-a')), 1::bigint, 'una corrección rechazada no avisa');
select is((select count(*) from integ.entrega where payload::text ~ 'tr-b|tenant-b'), 0::bigint, 'ningún aviso menciona a B');

-- Encolar nunca bloquea la operación de origen.
select is(integ.emitir(tests.id('tenant-a'), 'periodo.cerrado', gen_random_uuid(), jsonb_build_object('x', repeat('a', 20000))), 0, 'un aviso que no cabe se descarta con aviso y no lanza error');
select is(integ.emitir(tests.id('tenant-a'), 'periodo.cerrado', tests.id('dup'), '{"a": 1}'), 1, 'un aviso nuevo se encola para el webhook que lo pide');
select is(integ.emitir(tests.id('tenant-a'), 'periodo.cerrado', tests.id('dup'), '{"a": 1}'), 0, 'y repetirlo no lo duplica');
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-a') and modulo = 'api_webhooks';
select is(integ.emitir(tests.id('tenant-a'), 'periodo.cerrado', gen_random_uuid(), '{"a": 1}'), 0, 'sin el módulo no se encola nada');
set local role ops_integracion;
select is(integ.api_estado(tests.v('tokA')) #>> '{cuerpo,error,codigo}', 'modulo_no_contratado', 'ni se sirve la API');
reset role;
update core.modulo_tenant set activo = true where tenant_id = tests.id('tenant-a') and modulo = 'api_webhooks';

-- ===========================================================================================
-- 13. Bandeja de salida: toma, reintentos, agotamiento y secretos
-- ===========================================================================================
set local role ops_entrega;
create temp table tomadas as select * from integ.tomar_entregas(100, tests.kek());
select is((select count(*) from tomadas) >= 6, true, 'el rol de borde toma las entregas vencidas');
select is((select count(*) from tomadas where array_length(secretos, 1) <> 1), 0::bigint, 'cada una con un solo secreto vigente');
select is((select count(*) from tomadas t where t.url like 'https://b.ejemplo.test/%'), 1::bigint, 'B tiene una entrega pendiente, la de su cierre');
select is((select count(*) from tomadas t where t.url like 'https://hooks.ejemplo.test/%' or t.url like 'https://gestoria.ejemplo.test/%'), (select count(*) - 1 from tomadas), 'y el resto, a las de A');
select is((select count(*) from tomadas where url not like 'https://b.ejemplo.test/%'), 5::bigint, 'A tiene seis avisos pendientes y en la tanda salen cinco: el sexto espera su turno (reparto entre empresas, M-4)');
select is((select count(*) from integ.tomar_entregas(100, tests.kek()) t where t.id in (select id from tomadas)), 0::bigint, 'lo tomado queda arrendado: una segunda toma no repite nada de lo ya tomado');
select is(integ.registrar_entrega((select id from tomadas where evento = 'periodo.cerrado' and url like 'https://b.%'), 200, null), 'entregada', 'una respuesta 200 la da por entregada');
select is(integ.registrar_entrega((select id from tomadas where evento = 'periodo.cerrado' and url like 'https://b.%'), 200, null), 'ignorada', 'repetirlo no hace nada');
select is(integ.registrar_entrega((select id from tomadas where evento = 'periodo.reabierto' limit 1), 500, 'Servidor caído'), 'pendiente', 'un 500 la deja pendiente');
reset role;
select is((select intentos from integ.entrega where evento = 'periodo.reabierto'), 1, 'con un intento');
select is((select proximo_intento > clock_timestamp() + interval '50 seconds' and proximo_intento < clock_timestamp() + interval '70 seconds' from integ.entrega where evento = 'periodo.reabierto'), true, 'y el siguiente al minuto');
select is((select ultimo_error from integ.entrega where evento = 'periodo.reabierto'), 'Servidor caído', 'con el motivo');
do $$
declare i int; v_id uuid := (select id from integ.entrega where evento = 'periodo.reabierto'); r text;
begin
  for i in 2..8 loop
    update integ.entrega set proximo_intento = clock_timestamp() where id = v_id;
    perform set_config('role', 'ops_entrega', true);
    r := integ.registrar_entrega(v_id, 502, 'Sigue caído');
    perform set_config('role', 'postgres', true);
  end loop;
end $$;
select is((select estado from integ.entrega where evento = 'periodo.reabierto'), 'agotada', 'al octavo fallo se agota');
select is((select intentos from integ.entrega where evento = 'periodo.reabierto'), 8, 'tras ocho intentos');
select tests.actuar('admin_tenant', 'a');
select is(api.integ_entrega_reintentar((select id from api.integ_entregas where evento = 'periodo.reabierto')), true, 'A reintenta una entrega agotada');
select is((select estado from api.integ_entregas where evento = 'periodo.reabierto'), 'pendiente', 'vuelve a pendiente');
reset role;
insert into tests.k values ('entA', (select id::text from integ.entrega where evento = 'periodo.cerrado' and tenant_id = tests.id('tenant-a') order by creada_en limit 1));
update integ.entrega set estado = 'agotada', intentos = 8 where id = tests.u('entA');
select tests.actuar('admin_tenant', 'b');
select is(api.integ_entrega_reintentar(tests.u('entA')), false, 'B no reintenta entregas de A');
select is((select count(*) from api.integ_entregas), 1::bigint, 'B solo ve las suyas');
select tests.actuar('admin_tenant', 'a');
select is(tests.intento(format($$update integ.entrega set payload = '{}' where id = %L$$, (select id from api.integ_entregas limit 1))) like '42501:%', true, 'el administrador no modifica entregas por tabla');
reset role;
select is(tests.intento($$update integ.entrega set payload = '{"x": 1}'$$) like '42501:%', true, 'el contenido de una entrega no cambia ni con permisos de propietario');
select is(tests.intento($$delete from integ.entrega$$) like '42501:%', true, 'ni se borra');
select is(tests.intento($$update integ.entrega set estado = 'pendiente', entregada_en = null where estado = 'entregada'$$) like '42501:%', true, 'una entregada no vuelve a enviarse');
select is(tests.intento($$delete from integ.webhook$$) like '42501:%', true, 'un webhook no se borra');
select is(tests.intento(format($$update integ.webhook set tenant_id = %L where id = %L$$, tests.id('tenant-b'), tests.u('wha'))) like '42501:%', true, 'ni cambia de empresa');

-- Rotación del secreto con solape
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('sec2', tests.whr(tests.u('wha'), 24) ->> 'secreto');
select is(tests.v('sec2') ~ '^whsec_[0-9a-f]{64}$', true, 'la rotación devuelve el secreto nuevo una vez');
select is(tests.intento(format($$select tests.whr(%L, 200)$$, tests.u('wha'))) like '22023:%', true, 'el solape no pasa de siete días');
reset role;
select is((select integ.descifrar_secreto(secreto_cifrado, tests.kek()) from integ.webhook_secreto where webhook_id = tests.u('wha')), tests.v('sec2'), 'el secreto vigente es el nuevo (descifrado con la clave de envoltura)');
select is((select secreto_anterior_cifrado is not null and anterior_hasta > clock_timestamp() + interval '23 hours' from integ.webhook_secreto where webhook_id = tests.u('wha')), true, 'el anterior sigue válido 24 horas');
select tests.actuar('admin_tenant', 'a');
select is(api.integ_webhook_probar(tests.u('wha')) is not null, true, 'A envía un evento de prueba');
reset role;
set local role ops_entrega;
create temp table prueba as select * from integ.tomar_entregas(100, tests.kek()) where evento = 'prueba';
select is((select count(*) from prueba), 1::bigint, 'la prueba sale al webhook de A');
select is((select array_length(secretos, 1) from prueba), 2, 'firmada con los dos secretos durante el solape');
select is((select secretos[1] from prueba), tests.v('sec2'), 'el nuevo primero');
reset role;
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('sec3', tests.whr(tests.u('wha'), 0) ->> 'secreto');
reset role;
select is((select anterior_hasta <= clock_timestamp() from integ.webhook_secreto where webhook_id = tests.u('wha')), true, 'con solape cero el anterior caduca ya');
select is(tests.aud('a', 'integ.webhook_rotar'), 2::bigint, 'las dos rotaciones constan en la auditoría');
select is((select count(*) from ledger.auditoria_admin where despues like '%whsec_%' or antes like '%whsec_%'), 0::bigint, 'y la auditoría no guarda ningún secreto');
select is(tests.aud('a', 'integ.webhook_crear'), 2::bigint, 'las dos altas de webhooks de A constan');

-- Un webhook desactivado deja de recibir
select tests.actuar('admin_tenant', 'a');
select is(tests.whg(jsonb_build_object('id', tests.u('wha2'), 'nombre', 'Solo ausencias', 'url', 'https://gestoria.ejemplo.test/hook', 'eventos', jsonb_build_array('ausencia.aprobada'), 'activo', false)) ->> 'id', tests.u('wha2')::text,
  'A desactiva un webhook');
reset role;
select is(integ.emitir(tests.id('tenant-a'), 'ausencia.aprobada', gen_random_uuid(), '{"a": 1}'), 1, 'solo el otro webhook activo recibe el aviso nuevo');
-- Una entrega que ya estaba pendiente cuando se desactivó el webhook tampoco sale.
insert into integ.entrega (tenant_id, webhook_id, evento, objeto_id, payload)
values (tests.id('tenant-a'), tests.u('wha2'), 'ausencia.aprobada', tests.id('pendiente-antigua'), '{"a": 1}');
set local role ops_entrega;
select is((select count(*) from integ.tomar_entregas(100, tests.kek()) t where t.url like 'https://gestoria.ejemplo.test/%'), 0::bigint, 'ni se envía lo pendiente de un webhook desactivado');
reset role;

-- ===========================================================================================
-- 14. Correcciones de la revisión de seguridad del 19-12-2026 (M-1 a M-4, A-2, B-3, B-10)
-- ===========================================================================================
create function tests.actuar_plataforma(p_aal text default 'aal2') returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', tests.id('user-superadmin'), 'role', 'authenticated', 'aal', p_aal,
    'exp', extract(epoch from now())::bigint + 3600, 'ops_rol', 'superadmin')::text, true);
  set local role authenticated;
end $$;
reset role;
insert into auth.users (id, email) values (tests.id('user-superadmin'), 'plataforma@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('user-superadmin'), null, 'superadmin');
-- Claves nuevas para esta sección: la de A ya ha gastado muchas llamadas del minuto en la sección anterior.
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('tokN', (api.integ_clave_crear('Pruebas de la revisión', array['fichajes', 'ausencias', 'horas'], 30, 100)) ->> 'clave');
insert into tests.k values ('tokT', (api.integ_clave_crear('Para bajar el techo', array['fichajes'], 30, 100)) ->> 'clave');
reset role;

-- M-1. Los secretos de webhook están cifrados con una clave que la base no tiene.
select is((select count(*) from information_schema.columns where table_schema = 'integ' and table_name = 'webhook_secreto' and column_name in ('secreto', 'secreto_anterior')), 0::bigint,
  'M-1: la tabla ya no tiene columnas de secreto en claro');
select is((select count(*) from integ.webhook_secreto s where to_jsonb(s)::text like '%whsec_%'), 0::bigint, 'ni ninguna fila contiene un secreto reconocible');
insert into tests.k values ('cif', (select encode(secreto_cifrado, 'hex') from integ.webhook_secreto where webhook_id = tests.u('wha')));
select is(integ.descifrar_secreto((select secreto_cifrado from integ.webhook_secreto where webhook_id = tests.u('wha')), tests.kek()), tests.v('sec3'),
  'con la clave de envoltura se recupera el secreto vigente');
select is(integ.descifrar_secreto((select secreto_cifrado from integ.webhook_secreto where webhook_id = tests.u('wha')), repeat('cd', 32)), null::text, 'con otra clave, no');
select is(integ.descifrar_secreto((select secreto_cifrado from integ.webhook_secreto where webhook_id = tests.u('wha')), null), null::text, 'sin clave, tampoco');
select is(integ.descifrar_secreto((select secreto_cifrado from integ.webhook_secreto where webhook_id = tests.u('wha')), 'corta'), null::text, 'ni con una que no son 64 cifras');
select is((select count(*) from integ.webhook_secreto where octet_length(secreto_cifrado) < 40), 0::bigint, 'todo secreto guardado tiene el tamaño de un mensaje cifrado');
select is((select count(*) from integ.webhook_secreto a join integ.webhook_secreto b on a.webhook_id <> b.webhook_id where a.secreto_cifrado = b.secreto_cifrado), 0::bigint, 'dos secretos distintos nunca dan el mismo cifrado');
select tests.actuar('admin_tenant', 'a');
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "Sin clave", "url": "https://sinclave.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$) like '55000:%', true,
  'M-1: sin la clave de envoltura no se crea un webhook (falla cerrado)');
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "Clave corta", "url": "https://sinclave.ejemplo.test/x", "eventos": ["periodo.cerrado"]}', 'abcd')$$) like '55000:%', true, 'ni con una clave que no es de 64 cifras');
select is(tests.intento(format($$select api.integ_webhook_rotar_secreto(%L, 24)$$, tests.u('wha'))) like '55000:%', true, 'ni se rota un secreto');
select is((select count(*) from api.integ_webhooks where nombre in ('Sin clave', 'Clave corta')), 0::bigint, 'y no quedó nada a medias');
select is(tests.intento(format($$select api.integ_webhook_guardar(jsonb_build_object('id', %L, 'nombre', 'Solo ausencias', 'url', 'https://gestoria.ejemplo.test/hook', 'eventos', jsonb_build_array('ausencia.aprobada'), 'activo', false))$$, tests.u('wha2'))),
  'ok', 'editar un webhook existente no pide la clave: no toca el secreto');
reset role;
set local role ops_entrega;
select is(tests.intento($$select * from integ.tomar_entregas(10, null)$$) like '55000:%', true, 'M-1: tomar entregas sin clave de envoltura falla');
select is(tests.intento($$select * from integ.tomar_entregas(10, 'abcd')$$) like '55000:%', true, 'y con una clave que no es válida');
reset role;
insert into integ.entrega (tenant_id, webhook_id, evento, objeto_id, payload) values (tests.id('tenant-a'), tests.u('wha'), 'prueba', gen_random_uuid(), '{}');
set local role ops_entrega;
create temp table mala_kek as select * from integ.tomar_entregas(100, repeat('cd', 32));
select is((select count(*) from mala_kek) >= 1, true, 'con una clave equivocada la toma no se rompe: devuelve las entregas');
select is((select count(*) from mala_kek where cardinality(secretos) <> 0), 0::bigint, 'pero sin ningún secreto: una fila ilegible no tumba la tanda de las demás empresas');
reset role;

-- M-2. Puerto 443 y direcciones numéricas en la base.
select tests.actuar('admin_tenant', 'a');
select is(tests.intento($$select tests.whg('{"nombre": "p22", "url": "https://hooks.ejemplo.test:22/x", "eventos": ["periodo.cerrado"]}')$$) like '23514:%', true, 'M-2: el puerto 22 no vale');
select is(tests.intento($$select tests.whg('{"nombre": "p6379", "url": "https://hooks.ejemplo.test:6379/", "eventos": ["periodo.cerrado"]}')$$) like '23514:%', true, 'ni el 6379');
select is(tests.intento($$select tests.whg('{"nombre": "p8443", "url": "https://hooks.ejemplo.test:8443/x", "eventos": ["periodo.cerrado"]}')$$) like '23514:%', true, 'ni el 8443');
select is(tests.intento($$select tests.whg('{"nombre": "p80", "url": "https://hooks.ejemplo.test:80/x", "eventos": ["periodo.cerrado"]}')$$) like '23514:%', true, 'ni el 80');
select is(tests.intento($$select tests.whg('{"nombre": "ip1", "url": "https://127.1/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni 127.1');
select is(tests.intento($$select tests.whg('{"nombre": "ip2", "url": "https://0x7f.1/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni 0x7f.1');
select is(tests.intento($$select tests.whg('{"nombre": "ip3", "url": "https://2130706433/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni un entero');
select is(tests.intento($$select tests.whg('{"nombre": "ip4", "url": "https://127.0.0.1:22/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni una IP con puerto');
select is(tests.intento($$select tests.whg('{"nombre": "dot", "url": "https://hooks.ejemplo.test./x", "eventos": ["periodo.cerrado"]}')$$) like '23514:%', true, 'ni el nombre con punto final');
select is(tests.intento($$select tests.whg('{"nombre": "dot2", "url": "https://localhost./x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni localhost con punto final');
select is(tests.intento($$select tests.whg('{"nombre": "usr", "url": "https://u:p@hooks.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$) like '23514:%', true, 'ni con usuario y clave');
select is(tests.intento($$select tests.whg('{"nombre": "v6", "url": "https://[::1]/x", "eventos": ["periodo.cerrado"]}')$$) like '23514:%', true, 'ni una IPv6 entre corchetes');
select is(tests.intento($$select tests.whg('{"nombre": "v6b", "url": "https://[::ffff:7f00:1]/x", "eventos": ["periodo.cerrado"]}')$$) like '23514:%', true, 'ni una IPv4 mapeada en IPv6');
select is(tests.intento($$select tests.whg('{"nombre": "ok443", "url": "https://hooks.ejemplo.test:443/ok443", "eventos": ["periodo.cerrado"]}')$$), 'ok', 'el 443 explícito sí');
select is(tests.intento($$select tests.whg('{"nombre": "hex", "url": "https://bad.cafe/x", "eventos": ["periodo.cerrado"]}')$$), 'ok', 'y un dominio hecho solo de letras hexadecimales, también');
select is(tests.intento($$select tests.whg('{"nombre": "nip", "url": "https://169.254.169.254.nip.io/x", "eventos": ["periodo.cerrado"]}')$$), 'ok',
  'un nombre que resuelve a una IP interna lo para el envío, que comprueba la IP resuelta (esta prueba documenta que la base no puede saberlo)');

-- M-4. Tope de webhooks por empresa.
select is((select count(*) from api.integ_webhooks), 5::bigint, 'A tiene cinco webhooks');
select is((select count(*) from generate_series(1, 5) i
            where tests.intento(format($$select tests.whg(jsonb_build_object('nombre', 'Relleno %s', 'url', 'https://relleno%s.ejemplo.test/x', 'eventos', jsonb_build_array('periodo.cerrado')))$$, i, i)) = 'ok'),
  5::bigint, 'M-4: hasta diez webhooks');
select is(tests.intento($$select tests.whg('{"nombre": "Undécimo", "url": "https://undecimo.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$) like '22023:%', true, 'el undécimo se rechaza');
select is((select count(*) from api.integ_webhooks), 10::bigint, 'y no se creó');
select is(tests.intento(format($$select tests.whg(jsonb_build_object('id', %L, 'nombre', 'Suite RRHH', 'url', 'https://hooks.ejemplo.test/a', 'eventos', jsonb_build_array('periodo.cerrado'), 'activo', true))$$, tests.u('wha'))), 'ok',
  'con diez, se puede editar uno existente');
select tests.actuar('admin_tenant', 'b');
select is(tests.intento($$select tests.whg('{"nombre": "Segundo de B", "url": "https://b2.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$), 'ok', 'el tope de A no afecta a B');

-- M-4. Pruebas: como mucho cinco por hora y webhook.
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from generate_series(1, 3) i where tests.intento(format($$select api.integ_webhook_probar(%L)$$, tests.u('wha'))) = 'ok'), 3::bigint,
  'M-4: con las dos que ya había, cinco pruebas en la hora');
select is(tests.intento(format($$select api.integ_webhook_probar(%L)$$, tests.u('wha'))) like 'PT429:%', true, 'la sexta se rechaza');
select is(tests.intento(format($$select api.integ_webhook_probar(%L)$$, tests.u('wha2'))), 'ok', 'otro webhook de la misma empresa sigue pudiendo');
select tests.actuar('admin_tenant', 'b');
select is(tests.intento(format($$select api.integ_webhook_probar(%L)$$, tests.u('whb'))), 'ok', 'y el de otra empresa también');
reset role;
select is((select count(*) from integ.entrega where webhook_id = tests.u('wha') and evento = 'prueba' and creada_en > clock_timestamp() - interval '1 hour'), 5::bigint, 'ni una prueba más de las cinco en la bandeja');

-- M-4. Reparto de la tanda entre empresas.
insert into integ.entrega (tenant_id, webhook_id, evento, objeto_id, payload)
select tests.id('tenant-a'), tests.u('wha'), 'ausencia.aprobada', gen_random_uuid(), '{}' from generate_series(1, 30);
insert into integ.entrega (tenant_id, webhook_id, evento, objeto_id, payload)
select tests.id('tenant-b'), tests.u('whb'), 'ausencia.aprobada', gen_random_uuid(), '{}' from generate_series(1, 8);
set local role ops_entrega;
create temp table reparto as select * from integ.tomar_entregas(100, tests.kek());
select is((select count(*) from reparto where url like 'https://b.ejemplo.test/%'), 5::bigint, 'M-4: de B salen cinco aunque A tenga treinta pendientes');
select is((select count(*) from reparto where url not like 'https://b.ejemplo.test/%'), 5::bigint, 'y de A no pasan de cinco por tanda');
create temp table reparto2 as select * from integ.tomar_entregas(6, tests.kek());
select is((select count(*) from reparto2 where url like 'https://b.ejemplo.test/%'), 3::bigint, 'con una tanda de seis, tres de cada empresa: se reparten por turno');
select is((select count(*) from reparto2 where url not like 'https://b.ejemplo.test/%'), 3::bigint, 'y no todas de la que tiene más');
reset role;

-- B-3. Un cursor de 36 caracteres que no es un uuid da 400, no una excepción.
insert into tests.k values ('cur36', integ.cursor_a(repeat('a', 36)));
insert into tests.k values ('cur73', integ.cursor_a(repeat('a', 36) || ':' || repeat('a', 36)));
insert into tests.k values ('curmay', integ.cursor_a(upper('0836b79e-b9fc-4294-0fc5-11c7edbbc5c9')));
select is((select count(*) from integ.acceso where resultado = 'parametro_invalido'), 8::bigint, 'antes: ocho parámetros inválidos anotados');
set local role ops_integracion;
select is(integ.api_fichajes(tests.v('tokN'), tests.dia(0)::date, tests.dia(6)::date, null, false, 10, tests.v('cur36')) ->> 'estado', '400', 'B-3: fichajes con un cursor «aaaa…» da 400');
select is(integ.api_ausencias(tests.v('tokN'), tests.dia(0)::date, tests.dia(6)::date, false, null, 10, tests.v('cur36')) ->> 'estado', '400', 'ausencias, también');
select is(integ.api_periodos(tests.v('tokN'), 10, tests.v('cur36')) ->> 'estado', '400', 'periodos, también');
select is(integ.api_horas(tests.v('tokN'), null, tests.dia(0)::date, tests.dia(6)::date, null, 10, tests.v('cur73')) ->> 'estado', '400', 'horas, también');
select is(integ.api_fichajes(tests.v('tokN'), tests.dia(0)::date, tests.dia(6)::date, null, false, 10, tests.v('curmay')) ->> 'estado', '400', 'un uuid en mayúsculas no es el cursor que se dio');
reset role;
select is((select count(*) from integ.acceso where resultado = 'parametro_invalido'), 13::bigint, 'y cada uno quedó anotado: el contador y la anotación no se deshacen');

-- B-3. Intentos con una clave que no existe: se cuentan por origen.
do $$ begin if extract(second from clock_timestamp()) > 45 then perform pg_sleep(16); end if; end $$;
set local role ops_integracion;
select is((select count(*) from generate_series(1, 30) i where integ.api_estado('opk_00000000_' || repeat('0', 64), repeat('ab', 32)) ->> 'estado' = '401'), 30::bigint,
  'B-3: treinta intentos por minuto con una clave inexistente desde un origen dan 401');
select is(integ.api_estado('opk_00000000_' || repeat('0', 64), repeat('ab', 32)) ->> 'estado', '429', 'el siguiente, 429');
select is(integ.api_estado('opk_00000000_' || repeat('0', 64), repeat('ab', 32)) #>> '{cuerpo,error,codigo}', 'ritmo_excedido', 'con su código');
select is((integ.api_estado('opk_00000000_' || repeat('0', 64), repeat('ab', 32)) #>> '{ritmo,reinicio_s}')::int between 1 and 60, true, 'y los segundos que faltan');
select is(integ.api_estado('opk_00000000_' || repeat('0', 64), repeat('cd', 32)) ->> 'estado', '401', 'otro origen no se ve afectado');
select is(integ.api_estado('opk_00000000_' || repeat('0', 64), null) ->> 'estado', '401', 'sin origen, un 401 corriente');
select is(integ.api_estado('opk_00000000_' || repeat('0', 64), '203.0.113.9') ->> 'estado', '401', 'una dirección en claro no cuenta como origen (solo la huella de 64 cifras)');
select is(integ.api_estado(tests.v('tokA'), repeat('ab', 32)) ->> 'estado', '200', 'una clave válida desde el origen bloqueado sigue sirviendo: el tope es de claves inexistentes');
reset role;
select is((select count(distinct origen) from integ.intento_clave_invalida), 2::bigint, 'queda un contador por origen (el bloqueado y el otro) y minuto, sin ninguna dirección IP');
select is((select n from integ.intento_clave_invalida where origen = decode(repeat('ab', 32), 'hex')) >= 31, true, 'con los intentos contados');
select is((select origen from integ.acceso where resultado = 'ok' and ruta = '/v1/estado' order by id desc limit 1), decode(repeat('ab', 32), 'hex'), 'las llamadas válidas anotan la huella del origen');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select * from integ.intento_clave_invalida$$, '42501', null, 'nadie lee los intentos por tabla');
reset role;

-- A-2. Techo de ritmo de las claves: lo fija la plataforma.
select is(integ.techo_ritmo_de(tests.id('tenant-a')), 120, 'A-2: el techo por defecto es 120 por minuto');
select tests.actuar('admin_tenant', 'a');
select is(tests.intento($$select api.integ_clave_crear('Justo en el techo', array['fichajes'], 30, 120)$$), 'ok', 'una clave de 120 por minuto vale');
select is(tests.intento($$select api.integ_clave_crear('Pasa del techo', array['fichajes'], 30, 121)$$) like '22023:%', true, 'una de 121 no');
select is(tests.intento($$select api.plataforma_integ_techo_ritmo(tests.id('tenant-a'), 300, 'El administrador se sube el techo')$$) like '42501:%', true, 'el administrador no se sube el techo a sí mismo');
select tests.actuar('supervisor', 'a');
select is(tests.intento($$select api.plataforma_integ_techo_ritmo(tests.id('tenant-a'), 300, 'Un supervisor no puede')$$) like '42501:%', true, 'ni un supervisor');
select tests.anonimo();
select is(tests.intento($$select api.plataforma_integ_techo_ritmo(tests.id('tenant-a'), 300, 'Anónimo no puede')$$) like '4%:%', true, 'ni anon');
select tests.actuar_plataforma('aal1');
select is(tests.intento($$select api.plataforma_integ_techo_ritmo(tests.id('tenant-a'), 300, 'Sin segundo factor no')$$) like '42501:%', true, 'la plataforma sin segundo factor tampoco');
select tests.actuar_plataforma();
select is(tests.intento($$select api.plataforma_integ_techo_ritmo(tests.id('tenant-a'), 0, 'Techo cero no vale')$$) like '22023:%', true, 'un techo de cero no vale');
select is(tests.intento($$select api.plataforma_integ_techo_ritmo(tests.id('tenant-a'), 601, 'Techo de 601 no vale')$$) like '22023:%', true, 'ni de 601');
select is(tests.intento($$select api.plataforma_integ_techo_ritmo(tests.id('tenant-a'), 300, 'no')$$) like '22023:%', true, 'ni sin un motivo');
select is(tests.intento($$select api.plataforma_integ_techo_ritmo(tests.id('tenant-a'), 300, 'Contrato con la gestoría: 300 llamadas por minuto')$$) like 'ok', true, 'la plataforma lo sube a 300 con su motivo');
reset role;
select is(integ.techo_ritmo_de(tests.id('tenant-a')), 300, 'el techo de A es 300');
select is(integ.techo_ritmo_de(tests.id('tenant-b')), 120, 'el de B sigue siendo 120');
select is((select count(*) from integ.techo_ritmo where tenant_id = tests.id('tenant-a')), 1::bigint, 'queda el rastro en la tabla de solo inserción');
select is(tests.aud('a', 'plataforma.integ_techo_ritmo'), 1::bigint, 'y en la cadena de auditoría de A');
select is((select antes::jsonb ->> 'techo' from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'plataforma.integ_techo_ritmo'), '120', 'con el valor anterior');
select is(tests.intento($$update integ.techo_ritmo set techo = 600$$) like '42501:%', true, 'el techo no se edita');
select is(tests.intento($$delete from integ.techo_ritmo$$) like '42501:%', true, 'ni se borra');
select tests.actuar('admin_tenant', 'a');
select is(tests.intento($$select api.integ_clave_crear('Con el techo subido', array['fichajes'], 30, 250)$$), 'ok', 'con el techo subido, A crea una clave de 250');
select is(tests.intento($$select api.integ_clave_crear('Pasa del techo nuevo', array['fichajes'], 30, 301)$$) like '22023:%', true, 'pero no de 301');
select is((select count(*) from integ.techo_ritmo), 1::bigint, 'A ve su techo');
select tests.actuar('admin_tenant', 'b');
select is(tests.intento($$select api.integ_clave_crear('B sin techo subido', array['fichajes'], 30, 250)$$) like '22023:%', true, 'B, con el suyo, no');
select is((select count(*) from integ.techo_ritmo), 0::bigint, 'y B no ve el de A');
reset role;
-- A-2. Página máxima de 50 personas y tope de jornadas por página.
set local role ops_integracion;
select is(integ.api_fichajes(tests.v('tokN'), tests.dia(0)::date, tests.dia(6)::date, null, false, 51) ->> 'estado', '400', 'A-2: más de 50 personas por página se rechaza');
select is(integ.api_fichajes(tests.v('tokN'), tests.dia(0)::date, tests.dia(6)::date, null, false, 50) ->> 'estado', '200', 'y 50 vale');
reset role;
create or replace function integ.tope_tramos() returns int language sql stable as $$ select 1 $$;
set local role ops_integracion;
create temp table pag_tope (n int, f jsonb, pers int);
do $$
declare r jsonb; cur text := null; i int := 0;
begin
  loop
    r := integ.api_fichajes((select v from tests.k where n = 'tokN'), (select v::date from tests.k where n = 'base'), (select v::date + 6 from tests.k where n = 'base'), null, false, 50, cur);
    i := i + 1;
    insert into pag_tope select i, x, jsonb_array_length(r #> '{cuerpo,datos}') from jsonb_array_elements(r #> '{cuerpo,datos}') x;
    cur := r #>> '{cuerpo,siguiente}';
    exit when cur is null or i > 30;
  end loop;
  insert into pag_tope values (-1, to_jsonb(i), 0);
end $$;
reset role;
select is((select count(*) from pag_tope where n > 0), 3::bigint, 'con un tope de una jornada por página, las páginas suman las tres jornadas');
select is((select count(distinct f) from pag_tope where n > 0), 3::bigint, 'sin repetir ninguna');
select is((select (f #>> '{}')::int from pag_tope where n = -1) >= 2, true, 'y hicieron falta varias páginas (el tope corta por personas completas)');
select is((select max(c) from (select n, count(*) c from pag_tope where n > 0 group by n) q) <= 2, true, 'ninguna página trae más de dos jornadas, las de la persona que las cierra');
create or replace function integ.tope_tramos() returns int language sql stable as $$ select 5000 $$;

-- B-10. Las tablas de integ no se vacían ni siendo propietario.
select is(tests.intento($$truncate integ.entrega$$) like '42501:%', true, 'B-10: integ.entrega no se vacía');
select is(tests.intento($$truncate integ.webhook_secreto$$) like '42501:%', true, 'ni los secretos');
select is(tests.intento($$truncate integ.techo_ritmo$$) like '42501:%', true, 'ni los techos');
select is(tests.intento($$truncate integ.webhook cascade$$) like '%:%' and tests.intento($$truncate integ.webhook cascade$$) <> 'ok', true, 'ni los webhooks');
select is(tests.intento($$truncate integ.clave_api cascade$$) <> 'ok', true, 'ni las claves');
select is((select count(*) from integ.clave_api) > 0 and (select count(*) from integ.webhook) > 0 and (select count(*) from integ.entrega) > 0, true, 'y todo sigue ahí');
select is((select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'integ' and not t.tgisinternal and (t.tgtype & 32) = 32 and c.relname in ('clave_api', 'webhook', 'webhook_secreto', 'entrega', 'acceso', 'techo_ritmo')), 6::bigint,
  'las seis tablas con rastro llevan su disparador de TRUNCATE');

-- Bajar el techo recorta también las claves ya creadas: rige el menor.
select tests.actuar_plataforma();
select is(tests.intento($$select api.plataforma_integ_techo_ritmo(tests.id('tenant-a'), 50, 'Se acuerda bajar el límite a 50')$$), 'ok', 'la plataforma baja el techo de A a 50');
reset role;
do $$ begin if extract(second from clock_timestamp()) > 55 then perform pg_sleep(6); end if; end $$;
set local role ops_integracion;
select is(integ.api_estado(tests.v('tokT')) #>> '{ritmo,limite}', '50', 'una clave de A con límite propio de 100 pasa a 50: rige el menor');
reset role;


select * from finish();
rollback;
