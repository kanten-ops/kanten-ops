-- Bloque INTEGRACIONES (20270135000200): claves de API revocables y auditadas, API de lectura por empresa, límite de ritmo y webhooks
-- salientes con bandeja de salida. Dos clientes (A y B), los cuatro roles, RLS y datos sintéticos. Las fechas son relativas a hoy:
-- la prueba no caduca (a diferencia de las de nómina con fechas fijas, que son la deuda n.º 10 de los pendientes).
begin;
select no_plan();
\ir fixtures/planificacion.sql

grant usage on schema tests to ops_integracion;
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
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'integ' and c.relkind = 'r'), 6::bigint,
  'integ tiene sus seis tablas');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'integ' and c.relkind = 'r'
            and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)), 0::bigint,
  'toda tabla de integ lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'integ' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'toda tabla de integ tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'integ' and c.relkind = 'r'
            and not exists (select 1 from pg_policy p where p.polrelid = c.oid)), 0::bigint, 'toda tabla de integ tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'integ' and p.polcmd <> 'r'), 0::bigint, 'las políticas de integ son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'authenticated', 'service_role', 'ops_integracion']) r,
                  unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'integ' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint, 'nadie escribe en las tablas de integ fuera de las funciones');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'service_role', 'ops_integracion']) r
            where n.nspname = 'integ' and c.relkind = 'r' and has_table_privilege(r, c.oid, 'select')), 0::bigint, 'anon, service_role y el rol de borde no leen tablas de integ');
select is(has_column_privilege('authenticated', 'integ.clave_api', 'hash', 'select'), false, 'la huella de la clave no se lee ni por tabla');
select is(has_column_privilege('authenticated', 'integ.clave_api', 'prefijo', 'select'), true, 'el prefijo sí');
select is(has_table_privilege('authenticated', 'integ.webhook_secreto', 'select'), false, 'el secreto de firma no se lee por tabla');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'authenticated', 'service_role', 'public']) r
            where n.nspname = 'integ' and has_function_privilege(r, p.oid, 'execute')), 0::bigint, 'nadie de la API ejecuta funciones de integ');
select is((select array_agg(p.proname order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'integ' and has_function_privilege('ops_integracion', p.oid, 'execute')),
  array['api_ausencias', 'api_estado', 'api_fichajes', 'api_horas', 'api_periodos', 'registrar_entrega', 'tomar_entregas']::name[],
  'el rol de borde ejecuta las cinco lecturas y las dos funciones de la bandeja, y nada más (ni autenticar ni emitir)');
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
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "x", "url": "https://hooks.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$) like '42501:%', true,
  'ni un webhook');
select is((select count(*) from api.integ_claves), 0::bigint, 'sin claves hasta crearlas');
reset role;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), m, true from unnest(array['a', 'b']) t, unnest(array['api_webhooks', 'cierre_nomina']) m;

select tests.actuar('admin_tenant', 'a', 'aal1');
select is(tests.intento($$select api.integ_clave_crear('Sin segundo factor', array['fichajes'])$$) like '42501:%', true, 'el administrador sin segundo factor no crea claves');
select tests.actuar('supervisor', 'a');
select is(tests.intento($$select api.integ_clave_crear('Supervisor', array['fichajes'])$$) like '42501:%', true, 'el supervisor no crea claves');
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "x", "url": "https://hooks.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$) like '42501:%', true, 'ni webhooks');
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
select is(api.integ_webhook_guardar(format('{"nombre": "Suite RRHH", "url": "https://hooks.ejemplo.test/a", "eventos": ["periodo.cerrado", "periodo.reabierto", "ausencia.aprobada", "ausencia.cancelada", "fichaje.corregido"]}')::jsonb) ->> 'secreto'
  ~ '^whsec_[0-9a-f]{64}$', true, 'A crea un webhook y recibe su secreto una vez');
insert into tests.k values ('wha', (select id::text from api.integ_webhooks where nombre = 'Suite RRHH'));
select is(api.integ_webhook_guardar('{"nombre": "Solo ausencias", "url": "https://gestoria.ejemplo.test:8443/hook", "eventos": ["ausencia.aprobada"]}') ->> 'secreto' is not null, true,
  'A crea otro, solo de ausencias');
insert into tests.k values ('wha2', (select id::text from api.integ_webhooks where nombre = 'Solo ausencias'));
select tests.actuar('admin_tenant', 'b');
select is(api.nomina_guardar_ficha(tests.wr('tr-b1'), 'B-001', 'CC-20', 'horas', null), true, 'B completa la ficha de tr-b1');
select is(api.integ_webhook_guardar('{"nombre": "Webhook de B", "url": "https://b.ejemplo.test/hook", "eventos": ["periodo.cerrado", "ausencia.aprobada"]}') ->> 'secreto' is not null, true,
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
select is(tests.intento($$select api.integ_clave_crear('x', array['fichajes'], 30, 601)$$) like '23514:%', true, 'ritmo entre 1 y 600 por minuto');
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
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "x", "url": "http://hooks.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$) like '22023:%', true, 'solo https');
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "x", "url": "https://localhost/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni localhost');
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "x", "url": "https://127.0.0.1/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni una dirección IP');
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "x", "url": "https://metadata.google.internal/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni el servidor de metadatos de la nube');
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "x", "url": "https://servidor.local/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni un nombre .local');
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "x", "url": "https://intranet/x", "eventos": ["periodo.cerrado"]}')$$) like '2%:%', true, 'ni un nombre sin punto');
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "x", "url": "https://hooks.ejemplo.test/x", "eventos": ["fichaje.registrado"]}')$$) like '23514:%', true, 'solo eventos conocidos');
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "x", "url": "https://hooks.ejemplo.test/x", "eventos": []}')$$) like '23514:%', true, 'al menos un evento');
select is(tests.intento($$select api.integ_webhook_guardar('{"nombre": "Suite RRHH", "url": "https://hooks.ejemplo.test/x", "eventos": ["periodo.cerrado"]}')$$) like '23505:%', true, 'el nombre no se repite en la empresa');
select is((select count(*) from api.integ_webhooks), 2::bigint, 'A ve sus dos webhooks');
select is(tests.intento(format($$select secreto from integ.webhook_secreto where webhook_id = %L$$, tests.u('wha'))) like '42501:%', true, 'el administrador no lee el secreto de su webhook');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.integ_webhooks), 1::bigint, 'B ve el suyo');
select is(tests.intento(format($$select api.integ_webhook_guardar(jsonb_build_object('id', %L, 'nombre', 'Robado', 'url', 'https://b.ejemplo.test/robo', 'eventos', jsonb_build_array('periodo.cerrado')))$$, tests.u('wha'))) like '42501:%', true,
  'B no edita el webhook de A');
select is(tests.intento(format($$select api.integ_webhook_rotar_secreto(%L)$$, tests.u('wha'))) like '42501:%', true, 'ni le rota el secreto');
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
set local role ops_integracion;
create temp table tomadas as select * from integ.tomar_entregas(100);
select is((select count(*) from tomadas) >= 6, true, 'el rol de borde toma las entregas vencidas');
select is((select count(*) from tomadas where array_length(secretos, 1) <> 1), 0::bigint, 'cada una con un solo secreto vigente');
select is((select count(*) from tomadas t where t.url like 'https://b.ejemplo.test/%'), 1::bigint, 'B tiene una entrega pendiente, la de su cierre');
select is((select count(*) from tomadas t where t.url like 'https://hooks.ejemplo.test/%' or t.url like 'https://gestoria.ejemplo.test:8443/%'), (select count(*) - 1 from tomadas), 'y el resto, a las de A');
select is((select count(*) from integ.tomar_entregas(100)), 0::bigint, 'lo tomado queda arrendado: una segunda toma no devuelve nada');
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
    perform set_config('role', 'ops_integracion', true);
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
insert into tests.k values ('sec2', api.integ_webhook_rotar_secreto(tests.u('wha'), 24) ->> 'secreto');
select is(tests.v('sec2') ~ '^whsec_[0-9a-f]{64}$', true, 'la rotación devuelve el secreto nuevo una vez');
select is(tests.intento(format($$select api.integ_webhook_rotar_secreto(%L, 200)$$, tests.u('wha'))) like '22023:%', true, 'el solape no pasa de siete días');
reset role;
select is((select secreto from integ.webhook_secreto where webhook_id = tests.u('wha')), tests.v('sec2'), 'el secreto vigente es el nuevo');
select is((select secreto_anterior is not null and anterior_hasta > clock_timestamp() + interval '23 hours' from integ.webhook_secreto where webhook_id = tests.u('wha')), true, 'el anterior sigue válido 24 horas');
select tests.actuar('admin_tenant', 'a');
select is(api.integ_webhook_probar(tests.u('wha')) is not null, true, 'A envía un evento de prueba');
reset role;
set local role ops_integracion;
create temp table prueba as select * from integ.tomar_entregas(100) where evento = 'prueba';
select is((select count(*) from prueba), 1::bigint, 'la prueba sale al webhook de A');
select is((select array_length(secretos, 1) from prueba), 2, 'firmada con los dos secretos durante el solape');
select is((select secretos[1] from prueba), tests.v('sec2'), 'el nuevo primero');
reset role;
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('sec3', api.integ_webhook_rotar_secreto(tests.u('wha'), 0) ->> 'secreto');
reset role;
select is((select anterior_hasta <= clock_timestamp() from integ.webhook_secreto where webhook_id = tests.u('wha')), true, 'con solape cero el anterior caduca ya');
select is(tests.aud('a', 'integ.webhook_rotar'), 2::bigint, 'las dos rotaciones constan en la auditoría');
select is((select count(*) from ledger.auditoria_admin where despues like '%whsec_%' or antes like '%whsec_%'), 0::bigint, 'y la auditoría no guarda ningún secreto');
select is(tests.aud('a', 'integ.webhook_crear'), 2::bigint, 'las dos altas de webhooks de A constan');

-- Un webhook desactivado deja de recibir
select tests.actuar('admin_tenant', 'a');
select is(api.integ_webhook_guardar(jsonb_build_object('id', tests.u('wha2'), 'nombre', 'Solo ausencias', 'url', 'https://gestoria.ejemplo.test:8443/hook', 'eventos', jsonb_build_array('ausencia.aprobada'), 'activo', false)) ->> 'id', tests.u('wha2')::text,
  'A desactiva un webhook');
reset role;
select is(integ.emitir(tests.id('tenant-a'), 'ausencia.aprobada', gen_random_uuid(), '{"a": 1}'), 1, 'solo el otro webhook activo recibe el aviso nuevo');
-- Una entrega que ya estaba pendiente cuando se desactivó el webhook tampoco sale.
insert into integ.entrega (tenant_id, webhook_id, evento, objeto_id, payload)
values (tests.id('tenant-a'), tests.u('wha2'), 'ausencia.aprobada', tests.id('pendiente-antigua'), '{"a": 1}');
set local role ops_integracion;
select is((select count(*) from integ.tomar_entregas(100) t where t.url like 'https://gestoria.ejemplo.test:8443/%'), 0::bigint, 'ni se envía lo pendiente de un webhook desactivado');
reset role;

select * from finish();
rollback;
