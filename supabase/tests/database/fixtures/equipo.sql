-- Empresa simulada del bloque EQUIPO (16_equipo.test.sql). Fixture propio, ampliación de rejilla.sql: dos clientes (A y B), los cuatro roles de
-- cliente en cada uno, tres cuentas de operario en la sede A1 (tr-a1, tr-a2 y tr-a4), un trabajador sin cuenta (tr-a5), una cuenta de operario
-- en la sede A2 (tr-a3), nombres cifrados, un equipo y un puesto. Datos sintéticos.

create schema tests;
grant usage on schema tests to anon, authenticated;
alter default privileges for role postgres in schema tests grant execute on functions to public;

create function tests.id(p text) returns uuid
language sql immutable as $$ select md5('kanten-eq:' || p)::uuid $$;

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
  from unnest(array['a', 'b']) t, unnest(array['equipo', 'cuadrantes', 'visitas']) m;

-- Una cuenta en la sede A2 (supervisor y operario de A1 no la ven) y la del segundo supervisor de A.
insert into auth.users (id, email) values (tests.id('user-operario4-a'), 'operario4-a@prueba.invalid'), (tests.id('user-supervisor2-a'), 'supervisor2-a@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
  values (tests.id('user-operario4-a'), tests.id('tenant-a'), 'operario', array[tests.id('sede-a2')]),
         (tests.id('user-supervisor2-a'), tests.id('tenant-a'), 'supervisor', array[tests.id('sede-a2')]);
update core.trabajador set user_id = tests.id('user-operario4-a') where id = tests.id('tr-a3');

create function tests.actuar_como(p_user text, p_t text, p_rol text, p_sede text default null) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', tests.id(p_user), 'role', 'authenticated', 'aal', case when p_rol = 'admin_tenant' then 'aal2' else 'aal1' end,
    'exp', extract(epoch from now())::bigint + 3600, 'kanten_tenant_id', tests.id('tenant-' || p_t), 'kanten_rol', p_rol,
    'kanten_sedes', case when p_sede is null then '[]'::jsonb else jsonb_build_array(tests.id(p_sede)) end)::text, true);
  set local role authenticated;
end $$;

-- Nombres cifrados de los operarios con cuenta de A (la clave de cada trabajador vive en secure.clave_trabajador).
insert into secure.clave_trabajador (trabajador_id, tenant_id, clave)
select tests.id(x), tests.id('tenant-a'), extensions.gen_random_bytes(32) from unnest(array['tr-a1', 'tr-a2', 'tr-a4', 'tr-a3']) x;
insert into core.trabajador_pii (trabajador_id, tenant_id, nombre_cifrado)
select tests.id(x.t), tests.id('tenant-a'), extensions.pgp_sym_encrypt(x.n, encode(c.clave, 'hex'))
  from (values ('tr-a1', 'Lucía Ejemplo Prueba'), ('tr-a2', 'Mario Muestra Falso'), ('tr-a4', 'Carla Dato Ficticio'), ('tr-a3', 'Pablo Segundo Prueba')) x(t, n)
  join secure.clave_trabajador c on c.trabajador_id = tests.id(x.t);

-- Un puesto, un equipo con dos operarios de A1 y una competencia.
insert into plan.puesto (id, tenant_id, nombre) values (tests.id('puesto-a'), tests.id('tenant-a'), 'Limpiador'), (tests.id('puesto-b'), tests.id('tenant-b'), 'Limpiador');
insert into plan.equipo (id, tenant_id, sede_id, nombre) values (tests.id('equipo-a'), tests.id('tenant-a'), tests.id('sede-a1'), 'Cuadrilla de mañana'),
  (tests.id('equipo-b'), tests.id('tenant-b'), tests.id('sede-b1'), 'Cuadrilla B');
insert into plan.equipo_miembro (tenant_id, equipo_id, trabajador_id, sede_id) values
  (tests.id('tenant-a'), tests.id('equipo-a'), tests.id('tr-a1'), tests.id('sede-a1')), (tests.id('tenant-a'), tests.id('equipo-a'), tests.id('tr-a2'), tests.id('sede-a1'));
insert into horario.competencia (tenant_id, worker_ref, sede_id, puesto_id)
select tests.id('tenant-a'), worker_ref, tests.id('sede-a1'), tests.id('puesto-a') from core.trabajador where id = tests.id('tr-a4');
insert into horario.proyecto (id, tenant_id, nombre, cliente) values (tests.id('proy-a'), tests.id('tenant-a'), 'Comunidad Los Olivos', 'Comunidad Los Olivos');

create function tests.png() returns text language sql as $$
  select 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' $$;
create function tests.jpg(p text default 'a') returns text language sql as $$
  select encode('\xffd8ffe000104a46494600010100000100010000'::bytea || convert_to(p, 'UTF8'), 'base64') $$;
create function tests.pdf() returns text language sql as $$ select encode('\x255044462d312e340a'::bytea || convert_to(' contenido ficticio', 'UTF8'), 'base64') $$;
