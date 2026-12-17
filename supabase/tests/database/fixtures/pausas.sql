-- Empresa simulada de pausas e incidencias (17_pausas_e_incidencias.test.sql). Parte del fixture de métodos de fichaje. Datos sintéticos: dos
-- clientes (A y B), los cuatro roles de cliente en cada uno y un operario con cuenta en cada sede.

create schema tests;
grant usage on schema tests to anon, authenticated;
alter default privileges for role postgres in schema tests grant execute on functions to public;

create function tests.id(p text) returns uuid
language sql immutable as $$ select md5('kanten-pausas:' || p)::uuid $$;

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
  from unnest(array['a', 'b']) t, unnest(array['cuadrantes', 'ofertas_turno', 'ausencias', 'metodos_fichaje', 'pausas']) m;

-- Un supervisor de la sede A2 (sin trabajadores con cuenta), para comprobar el ámbito por sede.
insert into auth.users (id, email) values (tests.id('user-supervisor2-a'), 'supervisor2-a@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
  values (tests.id('user-supervisor2-a'), tests.id('tenant-a'), 'supervisor', array[tests.id('sede-a2')]);
create function tests.actuar_sup2() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', tests.id('user-supervisor2-a'), 'role', 'authenticated', 'aal', 'aal2',
    'exp', extract(epoch from now())::bigint + 3600, 'kanten_tenant_id', tests.id('tenant-a'), 'kanten_rol', 'supervisor',
    'kanten_sedes', jsonb_build_array(tests.id('sede-a2')))::text, true);
  set local role authenticated;
end $$;

-- Cuadrante publicado de diciembre y enero para cada sede, y un asistente para añadir turnos publicados sin pasar por la rejilla.
insert into l4.cuadrante (id, tenant_id, sede_id, desde, hasta, creado_por) values
  (tests.id('cuad-a1'), tests.id('tenant-a'), tests.id('sede-a1'), date '2026-12-01', date '2027-01-31', tests.id('user-admin_tenant-a')),
  (tests.id('cuad-a2'), tests.id('tenant-a'), tests.id('sede-a2'), date '2026-12-01', date '2027-01-31', tests.id('user-admin_tenant-a')),
  (tests.id('cuad-b1'), tests.id('tenant-b'), tests.id('sede-b1'), date '2026-12-01', date '2027-01-31', tests.id('user-admin_tenant-b'));
insert into l4.cuadrante_version (tenant_id, cuadrante_id, numero, origen, publicada_por, publicada_en, n_turnos, prev_hash, hash)
select c.tenant_id, c.id, 1, 'publicacion', c.creado_por, timestamptz '2026-12-01 00:00:00+00', 0, sha256('p'::bytea), sha256(c.id::text::bytea)
  from l4.cuadrante c;
create function tests.turno(p_trabajador text, p_inicio timestamptz, p_fin timestamptz) returns uuid language plpgsql as $$
declare
  w core.trabajador;
  v_ref uuid := gen_random_uuid();
begin
  select * into w from core.trabajador where id = tests.id(p_trabajador);
  insert into l4.turno_asignado (tenant_id, cuadrante_id, numero, sede_id, turno_ref, worker_ref, inicio, fin)
  values (w.tenant_id, (select id from l4.cuadrante where tenant_id = w.tenant_id and sede_id = w.sede_id), 1, w.sede_id, v_ref, w.worker_ref, p_inicio, p_fin);
  return v_ref;
end $$;

-- Instante del día 10 de diciembre de 2026 en UTC (en Madrid son una hora más), y de cualquier otro día.
create function tests.h(p_hora text, p_dia text default '2026-12-10') returns timestamptz language sql immutable as $$
  select (p_dia || ' ' || p_hora || '+00')::timestamptz $$;

-- Evento del libro con cadena de dispositivo correcta: un dispositivo por trabajador y orden consecutivo. La cadena solo avanza
-- cuando el servidor acepta el evento, de modo que un rechazo no deja un hueco.
create table tests.cadena (dev uuid primary key, seq int not null, hash text not null);
grant all on tests.cadena to public;
create function tests.contenido(p_worker uuid, p_tipo text, p_t timestamptz, p_event uuid default gen_random_uuid()) returns text
language plpgsql security definer as $$
declare
  v_dev uuid := tests.id('movil-' || p_worker::text);
  c tests.cadena;
  v_txt text;
begin
  select * into c from tests.cadena where dev = v_dev;
  if not found then c.seq := 0; c.hash := repeat('0', 64); end if;
  v_txt := tests.evento(p_worker, p_tipo, p_t, p_event, c.seq + 1, v_dev);
  return (v_txt::jsonb || jsonb_build_object('device_prev_hash', c.hash))::text;
end $$;
create function tests.avanzar(p_worker uuid, p_txt text) returns void language plpgsql security definer as $$
begin
  insert into tests.cadena values (tests.id('movil-' || p_worker::text), (p_txt::jsonb ->> 'device_seq')::int, encode(ledger.hash_dispositivo(p_txt), 'hex'))
  on conflict (dev) do update set seq = excluded.seq, hash = excluded.hash;
end $$;
-- Ficha como la app: evento de aparato por api.fichar, con el motivo de la pausa en la evidencia y una posición opcional.
create function tests.f(p_trabajador text, p_tipo text, p_t timestamptz, p_motivo text default null, p_event uuid default gen_random_uuid(),
                        p_evid jsonb default '{}') returns jsonb language plpgsql as $$
declare
  w uuid := tests.wr(p_trabajador);
  v_c text := tests.contenido(w, p_tipo, p_t, p_event);
  v_r jsonb;
begin
  -- Con posición, el evento lleva su compromiso, como lo calcula el teléfono.
  if p_evid ? 'posicion' then
    v_c := (v_c::jsonb || jsonb_build_object('precision_m', (p_evid -> 'posicion' ->> 'precision_m')::int,
      'pos_commit', encode(sha256(convert_to(format('%s:%s:%s:%s', p_event, round((p_evid -> 'posicion' ->> 'lat')::numeric, 6),
        round((p_evid -> 'posicion' ->> 'lon')::numeric, 6), (p_evid -> 'posicion' ->> 'precision_m')::int), 'UTF8')), 'hex')))::text;
  end if;
  v_r := api.fichar(v_c, null, p_evid || case when p_motivo is null then '{}'::jsonb else jsonb_build_object('pausa', jsonb_build_object('motivo', p_motivo)) end);
  if v_r ->> 'estado' in ('creado', 'duplicado') then perform tests.avanzar(w, v_c); end if;
  return v_r;
end $$;

-- Versión de configuración con vigencia pasada, para las pruebas con fechas fijas (la API no publica con fecha pasada). Sustituye
-- el nivel entero, como lo guarda la API.
create function tests.cfg(p_valores jsonb, p_sede uuid default null, p_desde timestamptz default timestamptz '2026-12-01 00:00:00+00',
                          p_tenant text default 'tenant-a') returns void language plpgsql security definer as $$
declare
  v_nivel text := case when p_sede is null then 'tenant' else 'sede' end;
  v_t uuid := tests.id(p_tenant);
  v int;
begin
  select coalesce(max(version), 0) + 1 into v from pausas.config_version where nivel = v_nivel and tenant_id = v_t and sede_id is not distinct from p_sede;
  insert into pausas.config_version (nivel, tenant_id, sede_id, version, valid_from, valores, hash)
  values (v_nivel, v_t, p_sede, v, p_desde, p_valores, pausas.hash_config(v_nivel, v_t, p_sede, v, p_desde, p_valores));
end $$;
