-- Empresa simulada del módulo de rondas (16_rondas.test.sql). Fixture propio: no depende de los de otros bloques.
-- Datos sintéticos: dos clientes (A y B), los cuatro roles en cada uno, dos operarios con cuenta en la sede A1 y la
-- sede A1 con coordenadas para probar la geocerca.

create schema tests;
grant usage on schema tests to anon, authenticated;
alter default privileges for role postgres in schema tests grant execute on functions to public;

create function tests.id(p text) returns uuid
language sql immutable as $$ select md5('kanten-ron:' || p)::uuid $$;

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
insert into core.sede (id, tenant_id, nombre, latitud, longitud, radio_geocerca_m, geocerca_modo) values
  (tests.id('sede-a1'), tests.id('tenant-a'), 'Sede A1', 40.416775, -3.703790, 200, 'avisar'),
  (tests.id('sede-a2'), tests.id('tenant-a'), 'Sede A2', null, null, 150, 'off'),
  (tests.id('sede-b1'), tests.id('tenant-b'), 'Sede B1', null, null, 150, 'off');
insert into core.zona (id, tenant_id, sede_id, nombre) values
  (tests.id('zona-a1'), tests.id('tenant-a'), tests.id('sede-a1'), 'Zona A1'),
  (tests.id('zona-b1'), tests.id('tenant-b'), tests.id('sede-b1'), 'Zona B1');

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

-- Nombre cifrado del trabajador tr-a1 (para el primer nombre del técnico en el informe).
insert into secure.clave_trabajador (trabajador_id, tenant_id, clave)
  values (tests.id('tr-a1'), tests.id('tenant-a'), extensions.gen_random_bytes(32));
insert into core.trabajador_pii (trabajador_id, tenant_id, nombre_cifrado)
select tests.id('tr-a1'), tests.id('tenant-a'),
       extensions.pgp_sym_encrypt('Lucía Ejemplo Prueba', encode(c.clave, 'hex'))
  from secure.clave_trabajador c where c.trabajador_id = tests.id('tr-a1');

insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), m, true
  from unnest(array['a', 'b']) t, unnest(array['rondas', 'placas_nfc', 'cuadrantes']) m;

-- Imágenes mínimas válidas por su cabecera.
create function tests.png() returns text language sql as $$
  select 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' $$;
create function tests.jpg(p text default 'a') returns text language sql as $$
  select encode('\xffd8ffe000104a46494600010100000100010000'::bytea || convert_to(p, 'UTF8'), 'base64') $$;
create function tests.firma(p_nombre text default 'Firmante Ejemplo') returns jsonb language sql as $$
  select jsonb_build_object('png', tests.png(), 'nombre', p_nombre) $$;
create function tests.guardar(p_n text, p_v text) returns void language sql security definer as $$
  insert into tests.k values (p_n, p_v) on conflict (n) do update set v = excluded.v $$;
create function tests.n_auditoria(p_t text, p_accion text) returns bigint language sql stable security definer as $$
  select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-' || p_t) and accion = p_accion $$;

-- Lectura de una placa NFC por la vía del servicio de confianza (rol kanten_borde, con la clave de envoltura en la sesión).
create function tests.nfc(p_user text, p_id uuid, p_ronda uuid, p_punto uuid, p_msg text, p_decl timestamptz default null,
                          p_lat double precision default null, p_lon double precision default null, p_foto jsonb default null) returns jsonb
language plpgsql as $$
declare
  r jsonb;
  v_user uuid := tests.id('user-' || p_user);
begin
  reset role;
  perform set_config('kanten.kek_sdm', repeat('00', 32), true);
  set local role kanten_borde;
  r := ron.borde_leer_punto(v_user, true, p_id, p_ronda, p_punto, (select picc || ':' || mac from vec_msg where nombre = p_msg), coalesce(p_decl, now()),
                            p_lat, p_lon, 10, 'Sin novedad', null, p_foto, null, null);
  reset role;
  return r;
end $$;
grant execute on function tests.nfc(text, uuid, uuid, uuid, text, timestamptz, double precision, double precision, jsonb) to public;
grant usage on schema tests to kanten_borde;

-- Clave pública con el formato SPKI de P-256.
create function tests.spki(p int) returns bytea language sql immutable as $$
  select '\x3059301306072a8648ce3d020106082a8648ce3d03010703420004'::bytea
         || sha256(convert_to('x' || p, 'UTF8')) || sha256(convert_to('y' || p, 'UTF8')) $$;
