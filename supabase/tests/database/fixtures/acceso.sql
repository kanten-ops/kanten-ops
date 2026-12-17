-- Empresa simulada del bloque de acceso y dispositivos (15_acceso_y_dispositivos.test.sql).
-- Fixture propio del bloque de acceso, copia del de métodos de fichaje con ayudas de sesión. Datos sintéticos: dos
-- clientes (A y B), los cuatro roles de cliente en cada uno y un operario con cuenta en cada sede.

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
alter default privileges for role postgres in schema tests grant execute on functions to public;

create function tests.id(p text) returns uuid
language sql immutable as $$ select md5('kanten-acc:' || p)::uuid $$;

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

create function tests.anonimo() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  set local role anon;
end $$;


-- Sesión de Auth: como la emite Supabase, con el hook de la base añadiendo (o reteniendo) tenant, rol y sedes.
-- p_sid identifica la sesión; p_aal y p_totp_hace_s dicen si hay segundo factor TOTP y de cuándo es.
create function tests.entrar(p_rol text, p_t text, p_sid text, p_aal text default 'aal1', p_totp_hace_s int default null)
returns void language plpgsql as $$
declare
  v_user uuid := tests.id('user-' || p_rol || '-' || p_t);
  v_sid uuid := tests.id('sesion-' || p_sid);
  v_base jsonb;
  v_ev jsonb;
begin
  reset role;
  v_base := jsonb_build_object('sub', v_user, 'role', 'authenticated', 'aal', p_aal, 'session_id', v_sid,
    'exp', extract(epoch from now())::bigint + 3600,
    'amr', case when p_totp_hace_s is null then jsonb_build_array(jsonb_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint - 60))
                else jsonb_build_array(jsonb_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint - 600),
                                       jsonb_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - p_totp_hace_s)) end);
  v_ev := app.custom_access_token_hook(jsonb_build_object('user_id', v_user, 'claims', v_base));
  perform set_config('request.jwt.claims', (v_ev -> 'claims')::text, true);
  set local role authenticated;
end $$;

-- Rol de servicio (la función de borde).
create function tests.servicio() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role": "service_role"}', true);
  set local role service_role;
end $$;

-- Clave pública SPKI de P-256 ficticia (91 bytes: cabecera fija y punto de 64 bytes), en base64.
create function tests.spki(p text) returns text language sql immutable as $$
  select replace(encode('\x3059301306072a8648ce3d020106082a8648ce3d03010703420004'::bytea || sha256(convert_to(p, 'UTF8')) || sha256(convert_to(p || 'y', 'UTF8')), 'base64'), E'\n', '') $$;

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
insert into auth.users (id, email) values (tests.id('user-operario2-a'), 'operario2-a@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
select tests.id('user-' || r || '-' || t), tests.id('tenant-' || t), r::core.rol,
       case when r in ('operario', 'supervisor') then array[tests.id('sede-' || t || '1')] else '{}'::uuid[] end
  from unnest(array['operario', 'supervisor', 'dispatcher', 'admin_tenant']) r, unnest(array['a', 'b']) t;
insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
  values (tests.id('user-operario2-a'), tests.id('tenant-a'), 'operario', array[tests.id('sede-a1')]);

-- Un trabajador sin cuenta en la sede A1 y uno con cuenta en cada sede de cada cliente.
insert into core.trabajador (id, tenant_id, user_id, sede_id) values
  (tests.id('tr-a1'), tests.id('tenant-a'), tests.id('user-operario-a'), tests.id('sede-a1')),
  (tests.id('tr-a2'), tests.id('tenant-a'), tests.id('user-operario2-a'), tests.id('sede-a1')),
  (tests.id('tr-a3'), tests.id('tenant-a'), null, tests.id('sede-a2')),
  (tests.id('tr-b1'), tests.id('tenant-b'), tests.id('user-operario-b'), tests.id('sede-b1'));

insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), m, true
  from unnest(array['a', 'b']) t, unnest(array['cuadrantes', 'ofertas_turno', 'ausencias', 'metodos_fichaje']) m;

-- Un servicio de visitas por cliente (nivel de acceso por servicio).
insert into act.servicio (id, tenant_id, nombre) values
  (tests.id('serv-a'), tests.id('tenant-a'), 'Servicio de limpieza A'),
  (tests.id('serv-b'), tests.id('tenant-b'), 'Servicio de limpieza B');
