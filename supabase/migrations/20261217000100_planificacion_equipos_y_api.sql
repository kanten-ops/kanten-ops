-- Bloques 1 y 2 de docs/descubrimiento/R_alcance_funcional_para_superar_a_skello.md: capa de datos
-- de la planificación semanal por sede y de la app del trabajador, y la superficie de API que usan
-- las pantallas (esquema api). Decisiones D-090 a D-094 de docs/REGISTRO_DE_DECISIONES.md.
--
-- Reglas que esta migración impone:
--  1. Todo lo nuevo lleva tenant_id, RLS activada y política de lectura. Las tablas nuevas no
--     reciben INSERT, UPDATE ni DELETE de la API: toda escritura pasa por funciones SECURITY
--     DEFINER que confirman cliente, rol y ámbito con l1.sesion().
--  2. Las funciones de planificación (turnos, equipos, puestos) llevan la puerta del módulo
--     cuadrantes (app.exigir_modulo), como las de 20261216000100. Las lecturas no la llevan: apagar
--     un módulo congela lo nuevo y no oculta lo ya guardado (D-082).
--  3. El esquema api es el único que la API pública expone (supabase/config.toml). Contiene vistas
--     con security_invoker (las lecturas pasan por las políticas de las tablas base), funciones de
--     escritura y envoltorios SECURITY INVOKER de las funciones existentes de ledger, l1 y l4. Ningún
--     otro esquema se expone: así la API no crece cada vez que una línea añade una función.
--  4. El turno puede no tener trabajador (turno sin asignar). Puesto, descanso y nota viajan en el
--     borrador y en la versión publicada, y entran en el hash de la versión solo cuando alguno no es
--     el valor por defecto, de modo que las versiones ya publicadas conservan el mismo hash.
--  5. El fichaje de la app se liga al turno en una tabla lateral (plan.fichaje_turno), sin tocar la
--     fórmula del libro. Un vínculo inválido nunca hace fallar el evento: la evidencia manda.

create schema api;
revoke all on schema api from public, anon;
grant usage on schema api to authenticated;

-- Esquema propio de lo que añade esta capa (equipos, puestos y vínculo de fichaje con turno). No
-- entra en l1, l4 ni core para no alterar las invariantes que sus pruebas fijan sobre esos esquemas.
create schema plan;
revoke all on schema plan from public, anon;
grant usage on schema plan to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 1. Datos
-- ---------------------------------------------------------------------------------------------

-- Sede: dirección y geocerca configurable por cliente. La posición no llega al servidor en claro:
-- el teléfono compara y declara dentro, fuera o desconocida en el evento (R, H7).
alter table core.sede
  add column direccion text check (direccion is null or length(direccion) <= 200),
  add column latitud numeric(9, 6) check (latitud is null or latitud between -90 and 90),
  add column longitud numeric(9, 6) check (longitud is null or longitud between -180 and 180),
  add column radio_geocerca_m int not null default 150 check (radio_geocerca_m between 20 and 5000),
  add column geocerca_modo text not null default 'off' check (geocerca_modo in ('off', 'avisar', 'exigir')),
  add constraint sede_geocerca_completa check (geocerca_modo = 'off' or (latitud is not null and longitud is not null));

create table plan.equipo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  sede_id uuid not null,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  rotacion boolean not null default false,
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, sede_id, nombre)
);

create table plan.equipo_miembro (
  tenant_id uuid not null,
  equipo_id uuid not null,
  trabajador_id uuid not null,
  sede_id uuid not null,
  creado_en timestamptz not null default now(),
  primary key (equipo_id, trabajador_id),
  foreign key (tenant_id, equipo_id) references plan.equipo (tenant_id, id) on delete cascade,
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete cascade
);
create index on plan.equipo (tenant_id, sede_id);
create index on plan.equipo_miembro (tenant_id, trabajador_id);

create table plan.puesto (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 60),
  color text not null default '#0B7A6F' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  descanso_min int not null default 0 check (descanso_min between 0 and 480),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, nombre)
);

-- Turno sin trabajador, puesto, descanso y nota.
alter table l4.celda_borrador
  alter column worker_ref drop not null,
  add column puesto_id uuid,
  add column descanso_min int not null default 0 check (descanso_min between 0 and 480),
  add column nota text check (nota is null or length(nota) <= 500),
  add foreign key (tenant_id, puesto_id) references plan.puesto (tenant_id, id) on delete restrict;
alter table l4.turno_asignado
  alter column worker_ref drop not null,
  add column puesto_id uuid,
  add column descanso_min int not null default 0 check (descanso_min between 0 and 480),
  add column nota text check (nota is null or length(nota) <= 500),
  add foreign key (tenant_id, puesto_id) references plan.puesto (tenant_id, id) on delete restrict;
create index on l4.celda_borrador (tenant_id, cuadrante_id);

-- Fichaje ligado al turno. De solo inserción, enlazado por event_id como l1.respuesta_salida.
create table plan.fichaje_turno (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  turno_ref uuid not null,
  worker_ref uuid not null,
  sede_id uuid not null,
  vinculado_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, event_id)
);
create index on plan.fichaje_turno (tenant_id, turno_ref);

create trigger solo_insercion_fila before update or delete on plan.fichaje_turno
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on plan.fichaje_turno
  for each statement execute function ledger.rechazar_modificacion();

-- Auditoría de los cambios de gestión en la cadena del cliente, como el resto de core.
create trigger auditar after insert or update or delete on plan.equipo
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'sede_id', 'rotacion');
create trigger auditar after insert or update or delete on plan.equipo_miembro
  for each row execute function ledger.auditar_core('tenant_id', 'equipo_id', 'trabajador_id');
create trigger auditar after insert or update or delete on plan.puesto
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'descanso_min', 'activo');

-- ---------------------------------------------------------------------------------------------
-- 2. RLS y permisos de las tablas nuevas (solo lectura para la API)
-- ---------------------------------------------------------------------------------------------

revoke all on plan.equipo, plan.equipo_miembro, plan.puesto, plan.fichaje_turno from public, anon, authenticated, service_role;
grant select on plan.equipo, plan.equipo_miembro, plan.puesto, plan.fichaje_turno to authenticated;
alter table plan.equipo enable row level security;
alter table plan.equipo_miembro enable row level security;
alter table plan.puesto enable row level security;
alter table plan.fichaje_turno enable row level security;

create policy equipo_leer on plan.equipo for select to authenticated
  using ((app.en_mi_tenant(tenant_id)
          and (app.current_rol() in ('admin_tenant', 'dispatcher') or sede_id = any (app.current_sedes())))
         or app.soporte_abierto(tenant_id));
create policy equipo_miembro_leer on plan.equipo_miembro for select to authenticated
  using ((app.en_mi_tenant(tenant_id)
          and (app.current_rol() in ('admin_tenant', 'dispatcher') or sede_id = any (app.current_sedes())))
         or app.soporte_abierto(tenant_id));
-- Los puestos son del cliente entero: cualquier rol del cliente los lee para pintar su turno.
create policy puesto_leer on plan.puesto for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() is not null and app.current_rol() <> 'superadmin');
create policy fichaje_turno_leer on plan.fichaje_turno for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or (app.current_rol() = 'operario' and exists (
                    select 1 from core.trabajador t where t.tenant_id = fichaje_turno.tenant_id
                       and t.worker_ref = fichaje_turno.worker_ref and t.user_id = auth.uid()))));

-- ---------------------------------------------------------------------------------------------
-- 3. Auxiliares internos (sin permiso de ejecución para la API)
-- ---------------------------------------------------------------------------------------------

-- Quien administra el cliente: administrador con segundo factor.
create function core.exigir_admin_mfa(s l1.sesion) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if s.rol is distinct from 'admin_tenant' or not s.mfa then
    raise exception 'Solo el administrador con segundo factor' using errcode = '42501';
  end if;
end
$$;

-- Quien gestiona equipos y puestos: administrador con segundo factor o supervisor (de sus sedes).
create function core.exigir_gestion(s l1.sesion) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if not ((s.rol = 'admin_tenant' and s.mfa) or s.rol = 'supervisor') then
    raise exception 'Solo el administrador con segundo factor o un supervisor' using errcode = '42501';
  end if;
end
$$;

-- Nombre en claro de un trabajador, solo para quien tiene derecho: el administrador con segundo
-- factor, el supervisor de la sede y la propia persona. El dispatcher no lo ve (minimización).
create function core.nombre_de(p_trabajador uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_rol core.rol := app.current_rol();
  w core.trabajador;
  v_ok boolean;
  v_clave bytea;
  v_nombre bytea;
begin
  if v_tenant is null or v_rol is null or auth.uid() is null then
    return null;
  end if;
  select * into w from core.trabajador t where t.tenant_id = v_tenant and t.id = p_trabajador;
  if not found then
    return null;
  end if;
  v_ok := (v_rol = 'admin_tenant' and app.tiene_mfa())
       or (v_rol = 'supervisor' and coalesce(w.sede_id = any (app.current_sedes()), false))
       or (w.user_id is not null and w.user_id = auth.uid());
  if not v_ok then
    return null;
  end if;
  select c.clave into v_clave from secure.clave_trabajador c where c.tenant_id = v_tenant and c.trabajador_id = w.id;
  select p.nombre_cifrado into v_nombre from core.trabajador_pii p where p.tenant_id = v_tenant and p.trabajador_id = w.id;
  if v_clave is null or v_nombre is null then
    return null;
  end if;
  begin
    return extensions.pgp_sym_decrypt(v_nombre, encode(v_clave, 'hex'));
  exception when others then
    return null;
  end;
end
$$;

-- Un turno bien formado: periodo del cuadrante, duración y trabajador de la sede (si lo hay).
create function l4.validar_turno(p_tenant uuid, c l4.cuadrante, p_worker uuid, p_inicio timestamptz, p_fin timestamptz,
                                p_puesto uuid, p_descanso int, p_nota text) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
begin
  if p_inicio is null or p_fin is null or p_fin <= p_inicio or p_fin > p_inicio + interval '24 hours'
     or p_inicio::date < c.desde - 1 or p_inicio::date > c.hasta + 1 then
    raise exception 'Turno fuera del periodo o mal formado' using errcode = '22023';
  end if;
  if p_worker is not null then
    select * into w from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker;
    if not found or w.sede_id is distinct from c.sede_id then
      raise exception 'El trabajador no es de la sede del cuadrante' using errcode = '42501';
    end if;
    if w.estado = 'baja' then
      raise exception 'El trabajador está de baja' using errcode = '22023';
    end if;
  end if;
  if p_puesto is not null and not exists (
       select 1 from plan.puesto x where x.tenant_id = p_tenant and x.id = p_puesto and x.activo) then
    raise exception 'El puesto no existe en el cliente o está archivado' using errcode = '42501';
  end if;
  if p_descanso is null or p_descanso < 0 or p_descanso > 480 or p_descanso >= extract(epoch from p_fin - p_inicio) / 60 then
    raise exception 'Descanso no válido' using errcode = '22023';
  end if;
  if p_nota is not null and length(p_nota) > 500 then
    raise exception 'Nota demasiado larga' using errcode = '22023';
  end if;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Publicación con puesto, descanso y nota (sustituye a l4.publicar_version de 20261202000100)
-- ---------------------------------------------------------------------------------------------

-- Igual que la anterior, más: cada turno lleva puesto, descanso y nota. Si el origen es una
-- publicación, salen de la celda de borrador del mismo identificador; si es una oferta o un
-- intercambio, de la versión anterior del mismo turno (esas funciones solo conocen persona y hora).
-- Los campos nuevos entran en el hash solo si alguno no es el valor por defecto, y la nota por su
-- huella, para que el separador no sea ambiguo y las versiones anteriores sigan verificándose igual.
create or replace function l4.publicar_version(p_tenant uuid, p_cuadrante uuid, p_origen text, p_actor uuid, p_turnos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c l4.cuadrante;
  v_num int;
  v_ant int;
  v_prev bytea;
  v_t timestamptz := clock_timestamp();
  v_norm jsonb;
  v_cont text;
  v_hash bytea;
  v_n int := jsonb_array_length(p_turnos);
begin
  select * into c from l4.cuadrante x where x.tenant_id = p_tenant and x.id = p_cuadrante for update;
  select v.numero, v.hash into v_num, v_prev from l4.cuadrante_version v
   where v.tenant_id = p_tenant and v.cuadrante_id = p_cuadrante order by v.numero desc limit 1;
  if v_num is null then
    v_num := 0;
    v_prev := sha256(convert_to('KANTEN-CUADRANTE-V1-GENESIS', 'UTF8') || '\x00'::bytea
                     || ledger.uuid_bytes(p_tenant) || ledger.uuid_bytes(p_cuadrante));
  end if;
  v_ant := v_num;
  v_num := v_num + 1;
  select coalesce(jsonb_agg(jsonb_build_object(
           'turno_ref', x ->> 'turno_ref', 'worker_ref', x ->> 'worker_ref',
           'inicio', x ->> 'inicio', 'fin', x ->> 'fin',
           'puesto_id', ex.puesto_id, 'descanso_min', coalesce(ex.descanso_min, 0), 'nota', ex.nota)
           order by x ->> 'turno_ref'), '[]'::jsonb)
    into v_norm
    from jsonb_array_elements(p_turnos) x
    left join lateral (
      select b.puesto_id, b.descanso_min, b.nota from l4.celda_borrador b
       where p_origen = 'publicacion' and b.tenant_id = p_tenant and b.cuadrante_id = p_cuadrante
         and b.id = (x ->> 'turno_ref')::uuid
      union all
      select t.puesto_id, t.descanso_min, t.nota from l4.turno_asignado t
       where p_origen <> 'publicacion' and t.tenant_id = p_tenant and t.cuadrante_id = p_cuadrante
         and t.numero = v_ant and t.turno_ref = (x ->> 'turno_ref')::uuid
    ) ex on true;
  select coalesce(string_agg(
           format('%s|%s|%s|%s', x ->> 'turno_ref', x ->> 'worker_ref',
                  encode(ledger.micros((x ->> 'inicio')::timestamptz), 'hex'), encode(ledger.micros((x ->> 'fin')::timestamptz), 'hex'))
           || case when x ->> 'puesto_id' is not null or (x ->> 'descanso_min')::int <> 0 or x ->> 'nota' is not null
                   then format('|%s|%s|%s', coalesce(x ->> 'puesto_id', ''), x ->> 'descanso_min',
                               encode(sha256(convert_to(coalesce(x ->> 'nota', ''), 'UTF8')), 'hex'))
                   else '' end,
           ';' order by x ->> 'turno_ref'), '')
    into v_cont from jsonb_array_elements(v_norm) x;
  v_hash := sha256(convert_to('KANTEN-CUADRANTE-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant)
    || ledger.uuid_bytes(p_cuadrante) || int4send(v_num) || v_prev || ledger.micros(v_t) || ledger.opt_uuid(p_actor)
    || ledger.campo(p_origen) || ledger.campo(v_cont));
  insert into l4.cuadrante_version (tenant_id, cuadrante_id, numero, origen, publicada_por, publicada_en, n_turnos, prev_hash, hash)
  values (p_tenant, p_cuadrante, v_num, p_origen, p_actor, v_t, v_n, v_prev, v_hash);
  insert into l4.turno_asignado (tenant_id, cuadrante_id, numero, sede_id, turno_ref, worker_ref, inicio, fin,
                                puesto_id, descanso_min, nota)
  select p_tenant, p_cuadrante, v_num, c.sede_id, (x ->> 'turno_ref')::uuid, (x ->> 'worker_ref')::uuid,
         (x ->> 'inicio')::timestamptz, (x ->> 'fin')::timestamptz,
         (x ->> 'puesto_id')::uuid, (x ->> 'descanso_min')::int, x ->> 'nota'
    from jsonb_array_elements(v_norm) x;
  perform ledger.registrar_auditoria(p_tenant, p_actor, 'cuadrante.' || p_origen, 'l4.cuadrante:' || p_cuadrante, null,
    jsonb_build_object('numero', v_num, 'n_turnos', v_n, 'hash', encode(v_hash, 'hex'))::text);
  return jsonb_build_object('numero', v_num, 'hash', encode(v_hash, 'hex'), 'n_turnos', v_n);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Funciones de escritura del esquema api
-- ---------------------------------------------------------------------------------------------

-- Sedes ------------------------------------------------------------------------------------------

create function api.crear_sede(p_nombre text, p_zona_horaria text default 'Europe/Madrid', p_direccion text default null,
                               p_latitud numeric default null, p_longitud numeric default null,
                               p_radio_m int default 150, p_geocerca_modo text default 'off') returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := gen_random_uuid();
begin
  perform core.exigir_admin_mfa(s);
  if p_zona_horaria is null or not exists (select 1 from pg_timezone_names n where n.name = p_zona_horaria) then
    raise exception 'Zona horaria no válida' using errcode = '22023';
  end if;
  insert into core.sede (id, tenant_id, nombre, zona_horaria, direccion, latitud, longitud, radio_geocerca_m, geocerca_modo)
  values (v_id, s.tenant, btrim(p_nombre), p_zona_horaria, nullif(btrim(p_direccion), ''), p_latitud, p_longitud,
          coalesce(p_radio_m, 150), coalesce(p_geocerca_modo, 'off'));
  return v_id;
end
$$;

create function api.editar_sede(p_id uuid, p_nombre text, p_zona_horaria text, p_direccion text, p_latitud numeric,
                                p_longitud numeric, p_radio_m int, p_geocerca_modo text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform core.exigir_admin_mfa(s);
  if p_zona_horaria is null or not exists (select 1 from pg_timezone_names n where n.name = p_zona_horaria) then
    raise exception 'Zona horaria no válida' using errcode = '22023';
  end if;
  update core.sede set nombre = btrim(p_nombre), zona_horaria = p_zona_horaria, direccion = nullif(btrim(p_direccion), ''),
         latitud = p_latitud, longitud = p_longitud, radio_geocerca_m = coalesce(p_radio_m, 150),
         geocerca_modo = coalesce(p_geocerca_modo, 'off')
   where tenant_id = s.tenant and id = p_id;
  if not found then
    raise exception 'La sede no existe en el cliente' using errcode = '42501';
  end if;
  return true;
end
$$;

create function api.crear_zona(p_sede uuid, p_nombre text) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := gen_random_uuid();
begin
  perform core.exigir_admin_mfa(s);
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  insert into core.zona (id, tenant_id, sede_id, nombre) values (v_id, s.tenant, p_sede, btrim(p_nombre));
  return v_id;
end
$$;

create function api.renombrar_zona(p_id uuid, p_nombre text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform core.exigir_admin_mfa(s);
  update core.zona set nombre = btrim(p_nombre) where tenant_id = s.tenant and id = p_id;
  if not found then
    raise exception 'La zona no existe en el cliente' using errcode = '42501';
  end if;
  return true;
end
$$;

create function api.borrar_zona(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform core.exigir_admin_mfa(s);
  delete from core.zona where tenant_id = s.tenant and id = p_id;
  if not found then
    raise exception 'La zona no existe en el cliente' using errcode = '42501';
  end if;
  return true;
end
$$;

-- Trabajadores -----------------------------------------------------------------------------------

-- El nombre se guarda cifrado con la clave propia del trabajador (secure.clave_trabajador). La
-- cuenta de acceso no se crea aquí: la enlaza el alta por código o la invitación del cliente.
create function api.crear_trabajador(p_nombre text, p_sede uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := gen_random_uuid();
  v_ref uuid;
  v_clave bytea := extensions.gen_random_bytes(32);
begin
  perform core.exigir_admin_mfa(s);
  if p_nombre is null or length(btrim(p_nombre)) not between 1 and 120 then
    raise exception 'Nombre no válido' using errcode = '22023';
  end if;
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  insert into core.trabajador (id, tenant_id, sede_id) values (v_id, s.tenant, p_sede) returning worker_ref into v_ref;
  insert into secure.clave_trabajador (trabajador_id, tenant_id, clave) values (v_id, s.tenant, v_clave);
  insert into core.trabajador_pii (trabajador_id, tenant_id, nombre_cifrado)
  values (v_id, s.tenant, extensions.pgp_sym_encrypt(btrim(p_nombre), encode(v_clave, 'hex')));
  return jsonb_build_object('id', v_id, 'worker_ref', v_ref);
end
$$;

create function api.editar_trabajador(p_id uuid, p_nombre text, p_sede uuid, p_estado text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_clave bytea;
begin
  perform core.exigir_admin_mfa(s);
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.id = p_id;
  if not found then
    raise exception 'El trabajador no existe en el cliente' using errcode = '42501';
  end if;
  if p_estado is null or p_estado not in ('activo', 'baja') or (w.estado = 'temporal' and p_estado = 'activo') then
    raise exception 'Estado no válido' using errcode = '22023';
  end if;
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  update core.trabajador set sede_id = p_sede, estado = p_estado, caduca_en = case when p_estado = 'baja' then null else caduca_en end
   where id = w.id;
  if p_sede is distinct from w.sede_id then
    delete from plan.equipo_miembro where tenant_id = s.tenant and trabajador_id = w.id and sede_id <> p_sede;
  end if;
  if p_nombre is not null and length(btrim(p_nombre)) between 1 and 120 then
    select c.clave into v_clave from secure.clave_trabajador c where c.tenant_id = s.tenant and c.trabajador_id = w.id;
    if v_clave is null then
      v_clave := extensions.gen_random_bytes(32);
      insert into secure.clave_trabajador (trabajador_id, tenant_id, clave) values (w.id, s.tenant, v_clave);
    end if;
    insert into core.trabajador_pii (trabajador_id, tenant_id, nombre_cifrado)
    values (w.id, s.tenant, extensions.pgp_sym_encrypt(btrim(p_nombre), encode(v_clave, 'hex')))
    on conflict (trabajador_id) do update set nombre_cifrado = excluded.nombre_cifrado;
  end if;
  return true;
end
$$;

-- Equipos ----------------------------------------------------------------------------------------

create function core.fijar_miembros(p_tenant uuid, p_equipo uuid, p_sede uuid, p_miembros uuid[]) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if exists (select 1 from unnest(coalesce(p_miembros, '{}')) m
              where not exists (select 1 from core.trabajador t where t.tenant_id = p_tenant and t.id = m
                                   and t.sede_id = p_sede and t.estado <> 'baja')) then
    raise exception 'Algún miembro no es un trabajador activo de la sede del equipo' using errcode = '42501';
  end if;
  delete from plan.equipo_miembro where tenant_id = p_tenant and equipo_id = p_equipo
     and trabajador_id <> all (coalesce(p_miembros, '{}'));
  insert into plan.equipo_miembro (tenant_id, equipo_id, trabajador_id, sede_id)
  select p_tenant, p_equipo, m, p_sede from unnest(coalesce(p_miembros, '{}')) m
  on conflict do nothing;
end
$$;

create function api.crear_equipo(p_sede uuid, p_nombre text, p_rotacion boolean default false,
                                 p_miembros uuid[] default '{}') returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('cuadrantes');
  perform l4.exigir_sede(s, p_sede);
  insert into plan.equipo (id, tenant_id, sede_id, nombre, rotacion)
  values (v_id, s.tenant, p_sede, btrim(p_nombre), coalesce(p_rotacion, false));
  perform core.fijar_miembros(s.tenant, v_id, p_sede, p_miembros);
  return v_id;
end
$$;

create function api.editar_equipo(p_id uuid, p_nombre text, p_rotacion boolean, p_miembros uuid[]) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  e plan.equipo;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into e from plan.equipo x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then
    raise exception 'El equipo no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, e.sede_id);
  update plan.equipo set nombre = btrim(p_nombre), rotacion = coalesce(p_rotacion, false) where id = e.id;
  perform core.fijar_miembros(s.tenant, e.id, e.sede_id, p_miembros);
  return true;
end
$$;

create function api.borrar_equipo(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  e plan.equipo;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into e from plan.equipo x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then
    raise exception 'El equipo no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, e.sede_id);
  delete from plan.equipo where id = e.id;
  return true;
end
$$;

-- Puestos ----------------------------------------------------------------------------------------

create function api.crear_puesto(p_nombre text, p_color text default '#0B7A6F', p_descanso_min int default 0) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('cuadrantes');
  perform core.exigir_gestion(s);
  insert into plan.puesto (id, tenant_id, nombre, color, descanso_min)
  values (v_id, s.tenant, btrim(p_nombre), upper(coalesce(p_color, '#0B7A6F')), coalesce(p_descanso_min, 0));
  return v_id;
end
$$;

create function api.editar_puesto(p_id uuid, p_nombre text, p_color text, p_descanso_min int, p_activo boolean) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cuadrantes');
  perform core.exigir_gestion(s);
  update plan.puesto set nombre = btrim(p_nombre), color = upper(p_color), descanso_min = coalesce(p_descanso_min, 0),
         activo = coalesce(p_activo, true)
   where tenant_id = s.tenant and id = p_id;
  if not found then
    raise exception 'El puesto no existe en el cliente' using errcode = '42501';
  end if;
  return true;
end
$$;

-- Planificación ----------------------------------------------------------------------------------

-- El cuadrante de una sede y un periodo: el que ya existe o uno nuevo. Dos personas que abren la
-- misma semana a la vez no la duplican.
create function api.asegurar_cuadrante(p_sede uuid, p_desde date, p_hasta date) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid;
begin
  perform app.exigir_modulo('cuadrantes');
  perform l4.exigir_sede(s, p_sede);
  perform pg_advisory_xact_lock(hashtextextended('cuadrante:' || s.tenant || ':' || p_sede || ':' || p_desde || ':' || p_hasta, 0));
  select c.id into v_id from l4.cuadrante c
   where c.tenant_id = s.tenant and c.sede_id = p_sede and c.desde = p_desde and c.hasta = p_hasta
   order by c.creado_en limit 1;
  if v_id is not null then
    return v_id;
  end if;
  return l4.crear_cuadrante(p_sede, p_desde, p_hasta);
end
$$;

create function api.poner_turno(p_cuadrante uuid, p_worker_ref uuid, p_inicio timestamptz, p_fin timestamptz,
                                p_puesto uuid default null, p_descanso_min int default null, p_nota text default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  v_id uuid := gen_random_uuid();
  v_desc int;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, c.sede_id);
  v_desc := coalesce(p_descanso_min, (select x.descanso_min from plan.puesto x where x.tenant_id = s.tenant and x.id = p_puesto), 0);
  perform l4.validar_turno(s.tenant, c, p_worker_ref, p_inicio, p_fin, p_puesto, v_desc, p_nota);
  insert into l4.celda_borrador (id, tenant_id, cuadrante_id, sede_id, worker_ref, inicio, fin, creada_por, puesto_id, descanso_min, nota)
  values (v_id, s.tenant, c.id, c.sede_id, p_worker_ref, p_inicio, p_fin, s.actor, p_puesto, v_desc, nullif(btrim(p_nota), ''));
  return v_id;
end
$$;

-- Mover o editar un turno del borrador: todos los campos de golpe, tal como los manda la pantalla.
create function api.editar_turno(p_celda uuid, p_worker_ref uuid, p_inicio timestamptz, p_fin timestamptz,
                                 p_puesto uuid default null, p_descanso_min int default 0, p_nota text default null) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  b l4.celda_borrador;
  c l4.cuadrante;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into b from l4.celda_borrador x where x.tenant_id = s.tenant and x.id = p_celda;
  if not found then
    raise exception 'La celda no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, b.sede_id);
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = b.cuadrante_id;
  perform l4.validar_turno(s.tenant, c, p_worker_ref, p_inicio, p_fin, p_puesto, coalesce(p_descanso_min, 0), p_nota);
  update l4.celda_borrador set worker_ref = p_worker_ref, inicio = p_inicio, fin = p_fin, puesto_id = p_puesto,
         descanso_min = coalesce(p_descanso_min, 0), nota = nullif(btrim(p_nota), '')
   where id = b.id;
  return true;
end
$$;

-- Lectura de la rejilla de un cuadrante en una sola llamada: borrador, estado frente a la versión
-- vigente, ausencias del periodo y avisos de descanso del borrador. El dispatcher lee sin ausencias.
create function api.rejilla(p_cuadrante uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  sd core.sede;
  v_ver l4.cuadrante_version;
  v_celdas jsonb;
  v_aus jsonb := '[]';
  v_avisos jsonb := '[]';
  v_quitar uuid[];
  v_retirados int;
  v_sin_publicar boolean;
  w uuid;
  v_chk jsonb;
begin
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  if not (s.rol in ('admin_tenant', 'dispatcher') or (s.rol = 'supervisor' and c.sede_id = any (s.sedes))) then
    raise exception 'Sin permiso sobre este cuadrante' using errcode = '42501';
  end if;
  select * into sd from core.sede x where x.tenant_id = s.tenant and x.id = c.sede_id;
  select * into v_ver from l4.cuadrante_version v where v.tenant_id = s.tenant and v.cuadrante_id = c.id order by v.numero desc limit 1;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', b.id, 'worker_ref', b.worker_ref, 'inicio', b.inicio, 'fin', b.fin, 'puesto_id', b.puesto_id,
           'descanso_min', b.descanso_min, 'nota', b.nota,
           'estado', case when p.id is null then 'nuevo'
                          when p.worker_ref is not distinct from b.worker_ref and p.inicio = b.inicio and p.fin = b.fin
                               and p.puesto_id is not distinct from b.puesto_id and p.descanso_min = b.descanso_min
                               and p.nota is not distinct from b.nota then 'publicado'
                          else 'modificado' end)
           order by b.inicio, b.id), '[]'::jsonb)
    into v_celdas
    from l4.celda_borrador b
    left join l4.turno_asignado p on p.tenant_id = b.tenant_id and p.cuadrante_id = b.cuadrante_id
                                 and p.numero = v_ver.numero and p.turno_ref = b.id
   where b.tenant_id = s.tenant and b.cuadrante_id = c.id;

  select count(*) into v_retirados from l4.turno_asignado p
   where p.tenant_id = s.tenant and p.cuadrante_id = c.id and p.numero = v_ver.numero
     and not exists (select 1 from l4.celda_borrador b where b.tenant_id = p.tenant_id and b.id = p.turno_ref);
  v_sin_publicar := v_ver.numero is null and jsonb_array_length(v_celdas) > 0
                    or v_retirados > 0
                    or exists (select 1 from jsonb_array_elements(v_celdas) e where e ->> 'estado' <> 'publicado');

  if s.rol <> 'dispatcher' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', a.id, 'worker_ref', a.worker_ref, 'clase', a.clase, 'categoria', a.categoria,
             'desde', a.desde, 'hasta', a.hasta,
             'estado', (select e.estado from l4.ausencia_estado e where e.ausencia_id = a.id order by e.id desc limit 1))), '[]'::jsonb)
      into v_aus from l4.ausencia a
     where a.tenant_id = s.tenant and a.sede_id = c.sede_id and a.desde <= c.hasta and a.hasta >= c.desde
       and exists (select 1 from l4.ausencia_estado e where e.ausencia_id = a.id and e.estado in ('aprobada', 'declarada'))
       and not exists (select 1 from l4.ausencia_estado e where e.ausencia_id = a.id and e.estado = 'cancelada');
  end if;

  -- Avisos de descanso del borrador: se comparan los turnos del borrador entre sí y con los de otros
  -- cuadrantes vigentes de la misma persona, quitando los de este cuadrante ya publicados.
  select coalesce(array_agg(t.turno_ref), '{}') into v_quitar from l4.turnos_vigentes(s.tenant) t where t.cuadrante_id = c.id;
  for w in select distinct b.worker_ref from l4.celda_borrador b
            where b.tenant_id = s.tenant and b.cuadrante_id = c.id and b.worker_ref is not null loop
    v_chk := l4.comprobar_descanso(s.tenant, c.sede_id, w,
      (select coalesce(jsonb_agg(jsonb_build_object('inicio', b.inicio, 'fin', b.fin)), '[]'::jsonb)
         from l4.celda_borrador b where b.tenant_id = s.tenant and b.cuadrante_id = c.id and b.worker_ref = w),
      v_quitar);
    if not (v_chk ->> 'ok')::boolean then
      v_avisos := v_avisos || jsonb_build_object('worker_ref', w, 'infracciones', v_chk -> 'infracciones');
    end if;
  end loop;

  return jsonb_build_object(
    'cuadrante', jsonb_build_object('id', c.id, 'sede_id', c.sede_id, 'desde', c.desde, 'hasta', c.hasta),
    'sede', jsonb_build_object('nombre', sd.nombre, 'zona_horaria', sd.zona_horaria),
    'version', case when v_ver.numero is null then null
                    else jsonb_build_object('numero', v_ver.numero, 'hash', encode(v_ver.hash, 'hex'),
                                            'publicada_en', v_ver.publicada_en, 'n_turnos', v_ver.n_turnos, 'origen', v_ver.origen) end,
    'sin_publicar', coalesce(v_sin_publicar, false),
    'retirados', v_retirados,
    'celdas', v_celdas, 'ausencias', v_aus, 'avisos', v_avisos);
end
$$;

-- Fichaje --------------------------------------------------------------------------------------------

-- Registra un evento de la cola de la app y, si trae turno, lo liga. Si el turno no es válido, el
-- evento se guarda igual y la respuesta lo dice: perder una entrada por un vínculo no es aceptable.
create function api.registrar_fichaje(p_contenido text, p_turno_ref uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_res jsonb;
  j jsonb;
  w core.trabajador;
  t l4.turno_asignado;
  v_motivo text;
begin
  v_res := ledger.ingerir_evento(p_contenido);
  if p_turno_ref is null or v_res ->> 'estado' not in ('creado', 'duplicado') then
    return v_res;
  end if;
  j := p_contenido::jsonb;
  select * into w from core.trabajador x where x.tenant_id = s.tenant and x.worker_ref = (j ->> 'worker_ref')::uuid;
  select * into t from l4.turnos_vigentes(s.tenant) x where x.turno_ref = p_turno_ref;
  if not app.modulo_activo_en(s.tenant, 'cuadrantes') then
    v_motivo := 'modulo_no_contratado';
  elsif j ->> 'event_type' not in ('entrada', 'salida') then
    v_motivo := 'tipo_no_ligable';
  elsif not found or t.worker_ref is distinct from w.worker_ref then
    v_motivo := 'turno_no_es_de_la_persona';
  end if;
  if v_motivo is not null then
    return v_res || jsonb_build_object('vinculo', 'rechazado', 'vinculo_motivo', v_motivo);
  end if;
  insert into plan.fichaje_turno (tenant_id, event_id, turno_ref, worker_ref, sede_id)
  values (s.tenant, (j ->> 'event_id')::uuid, t.turno_ref, t.worker_ref, t.sede_id)
  on conflict (tenant_id, event_id) do nothing;
  return v_res || jsonb_build_object('vinculo', 'ligado');
end
$$;

-- Perfil y lecturas del trabajador -----------------------------------------------------------------

create function api.mi_perfil() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  return jsonb_build_object(
    'usuario', s.usuario, 'rol', s.rol, 'mfa', s.mfa,
    'tenant', (select jsonb_build_object('id', t.id, 'nombre', t.nombre) from core.tenant t where t.id = s.tenant),
    'sedes', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', x.id, 'nombre', x.nombre, 'zona_horaria', x.zona_horaria, 'direccion', x.direccion,
                'latitud', x.latitud, 'longitud', x.longitud, 'radio_geocerca_m', x.radio_geocerca_m,
                'geocerca_modo', x.geocerca_modo) order by x.nombre), '[]'::jsonb)
                from core.sede x where x.tenant_id = s.tenant
                 and (s.rol in ('admin_tenant', 'dispatcher') or x.id = any (s.sedes)
                      or exists (select 1 from core.trabajador w where w.tenant_id = s.tenant and w.user_id = s.usuario and w.sede_id = x.id))),
    'trabajadores', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', w.id, 'worker_ref', w.worker_ref, 'sede_id', w.sede_id, 'estado', w.estado, 'nombre', core.nombre_de(w.id))
                order by w.creado_en), '[]'::jsonb)
                from core.trabajador w where w.tenant_id = s.tenant and w.user_id = s.usuario),
    'modulos', (select coalesce(jsonb_agg(m.modulo order by m.modulo), '[]'::jsonb)
                  from core.modulo_tenant m where m.tenant_id = s.tenant and m.activo));
end
$$;

-- Turnos publicados de la persona que llama, con los fichajes ligados y el cruce de cada uno
-- (coincide, tarde, en curso, sin salida, sin fichaje o pendiente). La tolerancia de entrada tardía
-- es de 10 minutos hasta que la política del cliente la defina.
create function api.mis_turnos(p_desde timestamptz, p_hasta timestamptz) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_tol constant interval := interval '10 minutes';
begin
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > interval '95 days' then
    raise exception 'Periodo no válido (máximo 95 días)' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(r.fila order by r.inicio)
      from (
        select t.inicio,
               jsonb_build_object(
                 'turno_ref', t.turno_ref, 'worker_ref', t.worker_ref, 'sede_id', t.sede_id,
                 'sede', sd.nombre, 'zona_horaria', sd.zona_horaria, 'inicio', t.inicio, 'fin', t.fin,
                 'puesto', pu.nombre, 'color', pu.color, 'descanso_min', t.descanso_min, 'nota', t.nota,
                 'version', t.numero,
                 'entrada', f.entrada, 'salida', f.salida,
                 'cruce', case
                    when f.entrada is null and now() > t.fin then 'sin_fichaje'
                    when f.entrada is null then 'pendiente'
                    when f.salida is null and now() > t.fin + interval '2 hours' then 'sin_salida'
                    when f.salida is null then 'en_curso'
                    when f.entrada > t.inicio + v_tol then 'tarde'
                    else 'coincide' end) as fila
          from l4.turnos_vigentes(s.tenant) t
          join core.trabajador w on w.tenant_id = t.tenant_id and w.worker_ref = t.worker_ref and w.user_id = s.usuario
          join core.sede sd on sd.tenant_id = t.tenant_id and sd.id = t.sede_id
          left join plan.puesto pu on pu.tenant_id = t.tenant_id and pu.id = t.puesto_id
          left join lateral (
            select min(e.t_wall) filter (where e.event_type = 'entrada') as entrada,
                   max(e.t_wall) filter (where e.event_type = 'salida') as salida
              from plan.fichaje_turno ft
              join ledger.evento_clave k on k.tenant_id = ft.tenant_id and k.event_id = ft.event_id
              join ledger.evento e on e.tenant_id = k.tenant_id and e.seq = k.seq and e.t_received = k.t_received
             where ft.tenant_id = t.tenant_id and ft.turno_ref = t.turno_ref
          ) f on true
         where t.inicio < p_hasta and t.fin > p_desde
      ) r), '[]'::jsonb);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Vistas de lectura (security_invoker: mandan las políticas de las tablas base)
-- ---------------------------------------------------------------------------------------------

create view api.sedes with (security_invoker = true) as
  select id, nombre, zona_horaria, direccion, latitud, longitud, radio_geocerca_m, geocerca_modo from core.sede;
create view api.zonas with (security_invoker = true) as
  select id, sede_id, nombre from core.zona;
create view api.trabajadores with (security_invoker = true) as
  select id, worker_ref, sede_id, estado, caduca_en, user_id is not null as con_cuenta, core.nombre_de(id) as nombre from core.trabajador;
create view api.equipos with (security_invoker = true) as
  select id, sede_id, nombre, rotacion from plan.equipo;
create view api.equipo_miembros with (security_invoker = true) as
  select equipo_id, trabajador_id, sede_id from plan.equipo_miembro;
create view api.puestos with (security_invoker = true) as
  select id, nombre, color, descanso_min, activo from plan.puesto;
create view api.cuadrantes with (security_invoker = true) as
  select c.id, c.sede_id, c.desde, c.hasta from l4.cuadrante c;
create view api.ausencias with (security_invoker = true) as
  select a.id, a.worker_ref, a.sede_id, a.clase, a.categoria, a.desde, a.hasta, a.dias, a.creada_en,
         (select e.estado from l4.ausencia_estado e where e.ausencia_id = a.id order by e.id desc limit 1) as estado
    from l4.ausencia a;

-- ---------------------------------------------------------------------------------------------
-- 7. Envoltorios de las funciones existentes (SECURITY INVOKER: no elevan privilegios)
-- ---------------------------------------------------------------------------------------------

create function api.quitar_turno(p_celda uuid) returns boolean
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select l4.quitar_celda(p_celda) $$;

create function api.publicar(p_cuadrante uuid) returns jsonb
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select l4.publicar_cuadrante(p_cuadrante) $$;

create function api.solicitar_ausencia(p_worker_ref uuid, p_clase text, p_categoria text, p_desde date, p_hasta date,
                                       p_dias numeric default null) returns jsonb
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select l4.solicitar_ausencia(p_worker_ref, p_clase, p_categoria, p_desde, p_hasta, p_dias) $$;

create function api.decidir_ausencia(p_id uuid, p_decision text) returns jsonb
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select l4.decidir_ausencia(p_id, p_decision) $$;

create function api.saldo_ausencia(p_worker_ref uuid, p_categoria text) returns numeric
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select l4.saldo_ausencia(p_worker_ref, p_categoria) $$;

create function api.mi_jornada(p_worker_ref uuid, p_desde timestamptz, p_hasta timestamptz) returns jsonb
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select coalesce(jsonb_agg(to_jsonb(t) order by t.inicio), '[]'::jsonb) from l1.mi_jornada(p_worker_ref, p_desde, p_hasta) t $$;

create function api.mi_politica(p_sede uuid default null) returns jsonb
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select l1.mi_politica(p_sede, null) $$;

create function api.verificar_mi_cadena() returns jsonb
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select ledger.verificar_mi_cadena() $$;

-- ---------------------------------------------------------------------------------------------
-- 8. Permisos
-- ---------------------------------------------------------------------------------------------

revoke all on all functions in schema api from public, anon, authenticated, service_role;
revoke all on function core.exigir_admin_mfa(l1.sesion), core.exigir_gestion(l1.sesion), core.nombre_de(uuid),
  core.fijar_miembros(uuid, uuid, uuid, uuid[]),
  l4.validar_turno(uuid, l4.cuadrante, uuid, timestamptz, timestamptz, uuid, int, text)
  from public, anon, authenticated, service_role;
-- Las vistas llaman a core.nombre_de con los permisos de quien consulta.
grant execute on function core.nombre_de(uuid) to authenticated;

grant execute on function
  api.crear_sede(text, text, text, numeric, numeric, int, text),
  api.editar_sede(uuid, text, text, text, numeric, numeric, int, text),
  api.crear_zona(uuid, text), api.renombrar_zona(uuid, text), api.borrar_zona(uuid),
  api.crear_trabajador(text, uuid), api.editar_trabajador(uuid, text, uuid, text),
  api.crear_equipo(uuid, text, boolean, uuid[]), api.editar_equipo(uuid, text, boolean, uuid[]), api.borrar_equipo(uuid),
  api.crear_puesto(text, text, int), api.editar_puesto(uuid, text, text, int, boolean),
  api.asegurar_cuadrante(uuid, date, date),
  api.poner_turno(uuid, uuid, timestamptz, timestamptz, uuid, int, text),
  api.editar_turno(uuid, uuid, timestamptz, timestamptz, uuid, int, text),
  api.quitar_turno(uuid), api.publicar(uuid), api.rejilla(uuid),
  api.registrar_fichaje(text, uuid), api.mi_perfil(), api.mis_turnos(timestamptz, timestamptz),
  api.solicitar_ausencia(uuid, text, text, date, date, numeric), api.decidir_ausencia(uuid, text),
  api.saldo_ausencia(uuid, text), api.mi_jornada(uuid, timestamptz, timestamptz), api.mi_politica(uuid),
  api.verificar_mi_cadena()
  to authenticated;

grant select on api.sedes, api.zonas, api.trabajadores, api.equipos, api.equipo_miembros, api.puestos,
                api.cuadrantes, api.ausencias to authenticated;
