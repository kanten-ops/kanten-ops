-- L1-S-18 y S-29: ninguna tabla sin RLS ni política, funciones sensibles con ruta de búsqueda fija,
-- y el hook de claims que emite el servidor.
begin;
select no_plan();
\ir fixtures/nucleo.sql

-- Catálogo: toda tabla de core tiene RLS activada y al menos una política.
select is(
  (select coalesce(string_agg(c.relname, ', '), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'core' and c.relkind in ('r', 'p')
      and (not c.relrowsecurity
           or not exists (select 1 from pg_policy p where p.polrelid = c.oid))),
  '', 'toda tabla de core tiene RLS activada y al menos una política');

select is(
  (select coalesce(string_agg(c.relname, ', '), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'secure' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  '', 'toda tabla de secure tiene RLS activada');

select is(
  (select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'secure'),
  0::bigint, 'secure no tiene políticas: ningún rol de la API llega a sus tablas');

-- Toda tabla de core lleva tenant_id, salvo tenant y las tablas de plataforma declaradas.
select is(
  (select coalesce(string_agg(c.relname, ', '), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('core', 'secure') and c.relkind in ('r', 'p') and c.relname <> 'tenant'
      and not (n.nspname = 'core' and c.relname = any (tests.tablas_plataforma()))
      and not exists (select 1 from pg_attribute a where a.attrelid = c.oid
                       and a.attname = 'tenant_id' and not a.attisdropped)),
  '', 'toda tabla de negocio lleva tenant_id');

-- La matriz de pruebas cubre todas las tablas de core: una tabla nueva sin cobertura falla aquí.
select is(
  (select coalesce(string_agg(c.relname, ', '), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'core' and c.relkind in ('r', 'p')
      and c.relname <> all (tests.tablas() || tests.tablas_plataforma())),
  '', 'toda tabla de core está en la matriz de aislamiento (tests.tablas)');

-- Funciones SECURITY DEFINER: ruta de búsqueda fija.
select is(
  (select coalesce(string_agg(n.nspname || '.' || p.proname, ', '), '')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('app', 'core', 'secure') and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')),
  '', 'toda función SECURITY DEFINER fija su search_path');

-- La política de lectura jamás se apoya en datos que el cliente pueda modificar.
select is(
  (select count(*) from pg_policy p
    where pg_get_expr(p.polqual, p.polrelid) ilike '%raw_user_meta_data%'
       or pg_get_expr(p.polwithcheck, p.polrelid) ilike '%raw_user_meta_data%'),
  0::bigint, 'ninguna política usa los metadatos de usuario');

-- Solo una función lee el claim del tenant: ninguna otra función ni política toca jwt() directamente
-- para el tenant. (app.claims es la única que llama a auth.jwt.)
select is(
  (select coalesce(string_agg(n.nspname || '.' || p.proname, ', '), '')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('app', 'core') and p.proname <> 'claims' and p.prosrc ilike '%auth.jwt%'),
  '', 'solo app.claims lee el JWT');

-- Hook de claims.
select is(
  (app.custom_access_token_hook(jsonb_build_object(
     'user_id', tests.id('user-operario-a'),
     'claims', jsonb_build_object('sub', tests.id('user-operario-a'))))
   -> 'claims' ->> 'kanten_tenant_id')::uuid,
  tests.id('tenant-a'), 'el hook emite el tenant del usuario');
select is(
  app.custom_access_token_hook(jsonb_build_object(
     'user_id', tests.id('user-supervisor-a'), 'claims', '{}'::jsonb)) -> 'claims' ->> 'kanten_rol',
  'supervisor', 'el hook emite el rol del usuario');
select is(
  app.custom_access_token_hook(jsonb_build_object(
     'user_id', tests.id('user-supervisor-a'), 'claims', '{}'::jsonb)) -> 'claims' -> 'kanten_sedes',
  jsonb_build_array(tests.id('sede-a1')), 'el hook emite el ámbito del usuario');
select is(
  app.custom_access_token_hook(jsonb_build_object(
     'user_id', tests.id('user-operario-a'),
     'claims', jsonb_build_object('kanten_tenant_id', tests.id('tenant-b'), 'kanten_rol', 'superadmin'))
  ) -> 'claims' ->> 'kanten_tenant_id',
  tests.id('tenant-a')::text, 'el hook pisa un tenant forjado que llegue en la petición');
select is(
  app.custom_access_token_hook(jsonb_build_object(
     'user_id', tests.id('user-operario-a'),
     'claims', jsonb_build_object('kanten_rol', 'superadmin'))) -> 'claims' ->> 'kanten_rol',
  'operario', 'el hook pisa un rol forjado que llegue en la petición');
select ok(
  not (app.custom_access_token_hook(jsonb_build_object(
     'user_id', tests.id('user-huerfano'),
     'claims', jsonb_build_object('kanten_tenant_id', tests.id('tenant-b'), 'kanten_rol', 'admin_tenant'))
  ) -> 'claims' ? 'kanten_tenant_id'),
  'un usuario sin rol asignado no recibe tenant aunque venga forjado');
select is(
  app.custom_access_token_hook(jsonb_build_object(
     'user_id', tests.id('user-superadmin'), 'claims', '{}'::jsonb)) -> 'claims' ->> 'kanten_rol',
  'superadmin', 'el hook emite el rol de superadministrador');
select ok(
  not (app.custom_access_token_hook(jsonb_build_object(
     'user_id', tests.id('user-superadmin'), 'claims', '{}'::jsonb)) -> 'claims' ->> 'kanten_tenant_id') is not null,
  'el superadministrador no recibe tenant');

-- Solo Supabase Auth ejecuta el hook.
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select app.custom_access_token_hook('{}'::jsonb)$$, '42501', null,
  'un usuario autenticado no ejecuta el hook');
reset role;
select ok(has_function_privilege('supabase_auth_admin', 'app.custom_access_token_hook(jsonb)', 'execute'),
  'supabase_auth_admin ejecuta el hook');

select * from finish();
rollback;
