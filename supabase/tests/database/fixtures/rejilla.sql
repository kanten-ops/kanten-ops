-- Empresa simulada de la planificación completa (11_planificacion_completa.test.sql). Fixture propio, copia ampliada de
-- planificacion.sql: dos clientes (A y B), los cuatro roles de cliente en cada uno, tres cuentas de operario en la sede
-- A1 (tr-a1, tr-a2 y tr-a4), un trabajador sin cuenta (tr-a5) y otro en la sede A2. Datos sintéticos.

create schema tests;
grant usage on schema tests to anon, authenticated;
alter default privileges for role postgres in schema tests grant execute on functions to public;

create function tests.id(p text) returns uuid
language sql immutable as $$ select md5('kanten-rej:' || p)::uuid $$;

-- Simula la petición de un usuario con el claim ya firmado por el servidor.
create function tests.actuar(p_rol text, p_t text, p_aal text default 'aal2')
returns void language plpgsql as $$
declare
  v_user uuid := tests.id('user-' || p_rol || '-' || p_t);
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_user, 'role', 'authenticated', 'aal', p_aal,
    'exp', extract(epoch from now())::bigint + 3600,
    'kanten_tenant_id', tests.id('tenant-' || p_t),
    'kanten_rol', p_rol,
    'kanten_sedes', case when p_rol in ('operario', 'supervisor')
                         then jsonb_build_array(tests.id('sede-' || p_t || '1')) else '[]'::jsonb end)::text, true);
  set local role authenticated;
end $$;

-- El segundo operario del cliente A (trabajador tr-a2).
create function tests.actuar_operario2() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', tests.id('user-operario2-a'), 'role', 'authenticated', 'aal', 'aal1',
    'exp', extract(epoch from now())::bigint + 3600, 'kanten_tenant_id', tests.id('tenant-a'), 'kanten_rol', 'operario',
    'kanten_sedes', jsonb_build_array(tests.id('sede-a1')))::text, true);
  set local role authenticated;
end $$;

create function tests.actuar_operario3() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', tests.id('user-operario3-a'), 'role', 'authenticated', 'aal', 'aal1',
    'exp', extract(epoch from now())::bigint + 3600, 'kanten_tenant_id', tests.id('tenant-a'), 'kanten_rol', 'operario',
    'kanten_sedes', jsonb_build_array(tests.id('sede-a1')))::text, true);
  set local role authenticated;
end $$;

create function tests.anonimo() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  set local role anon;
end $$;

-- Ejecuta una sentencia con el rol vigente y devuelve «ok» o «SQLSTATE: mensaje».
create function tests.intento(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ': ' || sqlerrm;
end $$;

create table tests.k (n text primary key, v text);
grant select, insert, update on tests.k to public;
create function tests.v(p text) returns text language sql stable security definer as $$ select v from tests.k where n = p $$;
create function tests.u(p text) returns uuid language sql stable security definer as $$ select v::uuid from tests.k where n = p $$;
create function tests.wr(p text) returns uuid language sql stable security definer as $$
  select worker_ref from core.trabajador where id = tests.id(p) $$;

-- Contenido de un evento de fichaje de la app (origen aparato, dispositivo no registrado).
create function tests.evento(p_worker uuid, p_tipo text, p_t timestamptz, p_event uuid default gen_random_uuid(),
                             p_seq int default 1, p_dev uuid default tests.id('movil-a')) returns text language sql as $$
  select jsonb_build_object(
    'event_id', p_event, 'origen', 'aparato', 'device_id', p_dev, 'device_seq', p_seq,
    'device_prev_hash', repeat('0', 64), 'boot_id', tests.id('boot'), 't_mono', 1000, 'worker_ref', p_worker,
    'event_type', p_tipo, 'schema_version', 1, 't_wall', to_char(p_t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'declared_time_quality', 'no_anclada', 'declared_metodo', 'sesion_app', 'declared_g_level', 1)::text $$;

insert into core.tenant (id, nombre) values
  (tests.id('tenant-a'), 'Empresa simulada A'), (tests.id('tenant-b'), 'Empresa simulada B');
insert into core.sede (id, tenant_id, nombre) values
  (tests.id('sede-a1'), tests.id('tenant-a'), 'Sede A1'),
  (tests.id('sede-a2'), tests.id('tenant-a'), 'Sede A2'),
  (tests.id('sede-b1'), tests.id('tenant-b'), 'Sede B1');

insert into auth.users (id, email)
select tests.id('user-' || r || '-' || t), r || '-' || t || '@prueba.invalid'
  from unnest(array['operario', 'supervisor', 'dispatcher', 'admin_tenant']) r, unnest(array['a', 'b']) t;
insert into auth.users (id, email) values (tests.id('user-operario2-a'), 'operario2-a@prueba.invalid'), (tests.id('user-operario3-a'), 'operario3-a@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
select tests.id('user-' || r || '-' || t), tests.id('tenant-' || t), r::core.rol,
       case when r in ('operario', 'supervisor') then array[tests.id('sede-' || t || '1')] else '{}'::uuid[] end
  from unnest(array['operario', 'supervisor', 'dispatcher', 'admin_tenant']) r, unnest(array['a', 'b']) t;
insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
  values (tests.id('user-operario2-a'), tests.id('tenant-a'), 'operario', array[tests.id('sede-a1')]),
         (tests.id('user-operario3-a'), tests.id('tenant-a'), 'operario', array[tests.id('sede-a1')]);

-- Un trabajador sin cuenta en la sede A1 y uno con cuenta en cada sede de cada cliente.
insert into core.trabajador (id, tenant_id, user_id, sede_id) values
  (tests.id('tr-a1'), tests.id('tenant-a'), tests.id('user-operario-a'), tests.id('sede-a1')),
  (tests.id('tr-a2'), tests.id('tenant-a'), tests.id('user-operario2-a'), tests.id('sede-a1')),
  (tests.id('tr-a3'), tests.id('tenant-a'), null, tests.id('sede-a2')),
  (tests.id('tr-a4'), tests.id('tenant-a'), tests.id('user-operario3-a'), tests.id('sede-a1')),
  (tests.id('tr-a5'), tests.id('tenant-a'), null, tests.id('sede-a1')),
  (tests.id('tr-b1'), tests.id('tenant-b'), tests.id('user-operario-b'), tests.id('sede-b1'));

insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), m, true
  from unnest(array['a', 'b']) t, unnest(array['cuadrantes', 'ofertas_turno', 'ausencias']) m;
