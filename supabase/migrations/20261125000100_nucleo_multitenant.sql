-- Subetapa 1.1: núcleo multi-tenant y aislamiento por RLS.
-- Fuentes: docs/PLAN_FASE_1.md (secciones 4.3 a 4.5 y 6) y
-- docs/paquetes_lineas/L1_presencia_jornada/03_datos_y_seguridad.md (secciones 1, 2 y 9).
--
-- Reglas que esta migración impone:
--  1. Una sola función, app.current_tenant_id(), lee el tenant del claim firmado. Ninguna
--     política lo lee de otro sitio y ninguna petición lo recibe como dato de confianza.
--  2. RLS activada y al menos una política en toda tabla de core. Una prueba lo comprueba.
--  3. El claim lo emite el servidor (hook) a partir de core.rol_usuario. Los metadatos de
--     usuario, que el cliente puede modificar, no entran nunca en el claim.
--  4. Las acciones de administración exigen un segundo factor (aal2).
--  5. El superadministrador de plataforma no lee datos de negocio sin una sesión de soporte
--     abierta, con motivo, caducidad y consentimiento del administrador del cliente.

create schema if not exists app;
create schema if not exists core;
create schema if not exists secure;

revoke all on schema app, core, secure from public;
grant usage on schema app to authenticated;
grant usage on schema core to authenticated;
-- secure no es accesible para ningún rol de la API. Solo funciones SECURITY DEFINER.
revoke all on schema secure from anon, authenticated;

create type core.rol as enum ('operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin');

-- ---------------------------------------------------------------------------
-- Funciones auxiliares (esquema app). Única vía al claim.
-- ---------------------------------------------------------------------------

-- Claims de la petición. PostgREST ya rechaza un token caducado, y esto es la segunda barrera
-- dentro de la base de datos.
create function app.claims() returns jsonb
language sql stable set search_path = pg_catalog, pg_temp
as $$
  -- Falla cerrado: sin exp, con exp mal formado o caducado, el claim se trata como ausente.
  select case
    when (auth.jwt() ->> 'exp') ~ '^[0-9]{1,11}$'
         and (auth.jwt() ->> 'exp')::bigint > extract(epoch from now())::bigint
      then auth.jwt()
    else '{}'::jsonb
  end
$$;

create function app.current_tenant_id() returns uuid
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select case
    when (app.claims() ->> 'kanten_tenant_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (app.claims() ->> 'kanten_tenant_id')::uuid
    else null
  end
$$;

create function app.current_rol() returns core.rol
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select case
    when (app.claims() ->> 'kanten_rol') in ('operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin')
      then (app.claims() ->> 'kanten_rol')::core.rol
    else null
  end
$$;

-- Ámbito: sedes a las que tiene acceso el supervisor o el operario.
create function app.current_sedes() returns uuid[]
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select coalesce(
    (select array_agg(e::uuid)
       from jsonb_array_elements_text(
              case when jsonb_typeof(app.claims() -> 'kanten_sedes') = 'array'
                   then app.claims() -> 'kanten_sedes' else '[]'::jsonb end) as e
      where e ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
    '{}'::uuid[])
$$;

create function app.tiene_mfa() returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$ select coalesce(app.claims() ->> 'aal', '') = 'aal2' $$;

create function app.en_mi_tenant(p_tenant uuid) returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$ select p_tenant is not null and p_tenant = app.current_tenant_id() $$;

create function app.soy_admin_con_mfa() returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$ select coalesce(app.current_rol() = 'admin_tenant', false) and app.tiene_mfa() $$;

-- ---------------------------------------------------------------------------
-- Tablas de core
-- ---------------------------------------------------------------------------

create table core.tenant (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(btrim(nombre)) > 0),
  pais text not null default 'ES' check (pais ~ '^[A-Z]{2}$'),
  creado_en timestamptz not null default now()
);

create table core.sede (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) > 0),
  zona_horaria text not null default 'Europe/Madrid',
  creado_en timestamptz not null default now(),
  unique (tenant_id, id)
);

create table core.zona (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  sede_id uuid not null,
  nombre text not null check (length(btrim(nombre)) > 0),
  creado_en timestamptz not null default now(),
  -- La clave compuesta impide referenciar una sede de otro tenant.
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);

-- Sin datos personales: solo un seudónimo (worker_ref). Los datos personales viven en trabajador_pii.
create table core.trabajador (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null unique default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  sede_id uuid,
  estado text not null default 'activo' check (estado in ('activo', 'baja', 'temporal')),
  caduca_en timestamptz,
  creado_en timestamptz not null default now(),
  check (estado <> 'temporal' or caduca_en is not null),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);

-- Datos personales cifrados. La clave de cada trabajador vive en secure.clave_trabajador.
create table core.trabajador_pii (
  trabajador_id uuid primary key,
  tenant_id uuid not null,
  nombre_cifrado bytea,
  documento_cifrado bytea,
  contacto_cifrado bytea,
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete cascade
);

-- Fuente del claim. Un superadministrador de plataforma no pertenece a ningún tenant.
create table core.rol_usuario (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tenant_id uuid references core.tenant (id) on delete restrict,
  rol core.rol not null,
  sedes uuid[] not null default '{}',
  creado_en timestamptz not null default now(),
  check ((rol = 'superadmin') = (tenant_id is null))
);

create table core.modulo_tenant (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  modulo text not null check (length(btrim(modulo)) > 0),
  activo boolean not null default false,
  primary key (tenant_id, modulo)
);

-- De solo inserción: cada aceptación de las condiciones de servicio queda registrada.
create table core.aceptacion_tos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  version text not null check (length(btrim(version)) > 0),
  aceptada_por uuid not null,
  aceptada_en timestamptz not null default now()
);

-- De solo inserción. El administrador del cliente abre la sesión, con motivo y caducidad,
-- y nombra al agente de soporte. Sin consentimiento del cliente no hay acceso.
create table core.sesion_soporte (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  agente uuid not null,
  ticket text not null check (length(btrim(ticket)) >= 3),
  motivo text not null check (length(btrim(motivo)) >= 10),
  consentimiento_por uuid not null,
  consentimiento_en timestamptz not null default now(),
  inicio timestamptz not null default now(),
  fin timestamptz not null,
  check (fin > inicio and fin <= inicio + interval '8 hours'),
  unique (tenant_id, id)
);

-- De solo inserción: cerrar una sesión antes de su caducidad se registra aparte.
create table core.sesion_soporte_cierre (
  sesion_id uuid primary key,
  tenant_id uuid not null,
  cerrada_por uuid not null,
  cerrada_en timestamptz not null default now(),
  -- La clave compuesta impide cerrar la sesión de soporte de otro cliente.
  foreign key (tenant_id, sesion_id) references core.sesion_soporte (tenant_id, id) on delete restrict
);

-- Rechazos de seguridad (retención corta, sin datos personales innecesarios).
-- Solo lo escriben funciones del servidor.
create table core.registro_seguridad (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  tipo text not null check (length(btrim(tipo)) > 0),
  detalle jsonb not null default '{}'::jsonb,
  creado_en timestamptz not null default now()
);

create table secure.clave_trabajador (
  trabajador_id uuid primary key,
  tenant_id uuid not null,
  clave bytea not null,
  creada_en timestamptz not null default now(),
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete cascade
);

create index on core.sede (tenant_id);
create index on core.zona (tenant_id, sede_id);
create index on core.trabajador (tenant_id, sede_id);
create index on core.trabajador (user_id);
create index on core.rol_usuario (tenant_id);
create index on core.sesion_soporte (agente, tenant_id);

-- ---------------------------------------------------------------------------
-- Funciones que consultan tablas protegidas. SECURITY DEFINER con ruta de búsqueda fija.
-- ---------------------------------------------------------------------------

create function app.es_superadmin(p_user uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select exists (select 1 from core.rol_usuario where user_id = p_user and rol = 'superadmin') $$;

-- Para la política de alta de sesiones: solo un administrador con segundo factor puede preguntar
-- si un usuario es superadministrador.
create function app.es_agente_valido(p_user uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select app.soy_admin_con_mfa() and app.es_superadmin(p_user) $$;

-- Verdadero solo si quien consulta es un superadministrador con una sesión de soporte
-- vigente sobre ese tenant: dentro de su ventana y sin cierre anticipado.
create function app.soporte_abierto(p_tenant uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(app.current_rol() = 'superadmin', false)
     and app.es_superadmin(auth.uid())
     and exists (
       select 1 from core.sesion_soporte s
        where s.tenant_id = p_tenant
          and s.agente = auth.uid()
          and now() >= s.inicio and now() < s.fin
          and not exists (select 1 from core.sesion_soporte_cierre c where c.sesion_id = s.id))
$$;

-- Hook de Supabase Auth (Custom Access Token). Emite tenant, rol y ámbito a partir de
-- core.rol_usuario. Borra antes cualquier claim con nuestro prefijo que pudiera venir del cliente.
create function app.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v record;
  claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
begin
  claims := claims - 'kanten_tenant_id' - 'kanten_rol' - 'kanten_sedes';
  select ru.tenant_id, ru.rol, ru.sedes into v
    from core.rol_usuario ru
   where ru.user_id = (event ->> 'user_id')::uuid;
  if found then
    claims := claims || jsonb_build_object(
      'kanten_tenant_id', v.tenant_id,
      'kanten_rol', v.rol,
      'kanten_sedes', to_jsonb(v.sedes));
  end if;
  return jsonb_set(event, '{claims}', claims);
end
$$;

-- Las sedes del ámbito de un usuario deben ser de su propio tenant.
create function core.validar_sedes_rol() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if cardinality(new.sedes) > 0 and (
       select count(*) from core.sede s
        where s.tenant_id = new.tenant_id and s.id = any (new.sedes)
     ) <> cardinality(new.sedes) then
    raise exception 'Alguna sede del ámbito no pertenece al tenant del usuario'
      using errcode = '23514';
  end if;
  return new;
end
$$;

create trigger validar_sedes_rol before insert or update on core.rol_usuario
  for each row execute function core.validar_sedes_rol();

-- Los instantes de las tablas de evidencia los fija el servidor, nunca el cliente.
create function core.fijar_instantes() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_table_name = 'aceptacion_tos' then
    new.aceptada_en := now();
  elsif tg_table_name = 'sesion_soporte' then
    new.inicio := now();
    new.consentimiento_en := now();
  elsif tg_table_name = 'sesion_soporte_cierre' then
    new.cerrada_en := now();
  end if;
  return new;
end
$$;
create trigger fijar_instantes before insert on core.aceptacion_tos
  for each row execute function core.fijar_instantes();
create trigger fijar_instantes before insert on core.sesion_soporte
  for each row execute function core.fijar_instantes();
create trigger fijar_instantes before insert on core.sesion_soporte_cierre
  for each row execute function core.fijar_instantes();

-- Un trabajador solo se enlaza con un usuario que tenga rol en su mismo cliente.
create function core.validar_usuario_trabajador() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if new.user_id is not null and not exists (
       select 1 from core.rol_usuario ru where ru.user_id = new.user_id and ru.tenant_id = new.tenant_id) then
    raise exception 'El usuario enlazado no tiene rol en el cliente del trabajador' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger validar_usuario_trabajador before insert or update of user_id, tenant_id on core.trabajador
  for each row execute function core.validar_usuario_trabajador();

-- Tablas de solo inserción: se rechaza modificar, borrar y vaciar, para cualquier rol.
create function core.rechazar_modificacion() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  raise exception 'La tabla % es de solo inserción', tg_table_name using errcode = '42501';
end
$$;

create trigger solo_insercion_fila before update or delete on core.aceptacion_tos
  for each row execute function core.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on core.aceptacion_tos
  for each statement execute function core.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on core.sesion_soporte
  for each row execute function core.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on core.sesion_soporte
  for each statement execute function core.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on core.sesion_soporte_cierre
  for each row execute function core.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on core.sesion_soporte_cierre
  for each statement execute function core.rechazar_modificacion();

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------

revoke all on all tables in schema core from public, anon;
revoke all on all tables in schema secure from public, anon, authenticated;
revoke all on all functions in schema app from public, anon;
grant execute on all functions in schema app to authenticated;
-- El hook solo lo ejecuta Supabase Auth.
revoke execute on function app.custom_access_token_hook(jsonb) from public, anon, authenticated;
-- es_superadmin solo la usan otras funciones del servidor, no la API.
revoke execute on function app.es_superadmin(uuid) from authenticated;
grant usage on schema app to supabase_auth_admin;
grant execute on function app.custom_access_token_hook(jsonb) to supabase_auth_admin;

grant select on core.tenant to authenticated;
grant select, insert, update, delete on
  core.sede, core.zona, core.trabajador, core.trabajador_pii, core.rol_usuario
  to authenticated;
-- Los módulos los activa la plataforma (rol de servicio), no el cliente.
grant select on core.modulo_tenant to authenticated;
grant select, insert on core.aceptacion_tos, core.sesion_soporte, core.sesion_soporte_cierre to authenticated;
grant select on core.registro_seguridad to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table core.tenant enable row level security;
alter table core.sede enable row level security;
alter table core.zona enable row level security;
alter table core.trabajador enable row level security;
alter table core.trabajador_pii enable row level security;
alter table core.rol_usuario enable row level security;
alter table core.modulo_tenant enable row level security;
alter table core.aceptacion_tos enable row level security;
alter table core.sesion_soporte enable row level security;
alter table core.sesion_soporte_cierre enable row level security;
alter table core.registro_seguridad enable row level security;
-- secure: RLS activada y sin ninguna política. Nadie de la API llega.
alter table secure.clave_trabajador enable row level security;

-- tenant: cada cual ve el suyo. Sin escritura desde la API.
create policy tenant_leer on core.tenant for select to authenticated
  using (app.en_mi_tenant(id) or app.soporte_abierto(id));

-- sede
create policy sede_leer on core.sede for select to authenticated
  using ((app.en_mi_tenant(tenant_id)
          and (app.current_rol() in ('admin_tenant', 'dispatcher') or id = any (app.current_sedes())))
         or app.soporte_abierto(tenant_id));
create policy sede_insertar on core.sede for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy sede_actualizar on core.sede for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy sede_borrar on core.sede for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- zona
create policy zona_leer on core.zona for select to authenticated
  using ((app.en_mi_tenant(tenant_id)
          and (app.current_rol() in ('admin_tenant', 'dispatcher') or sede_id = any (app.current_sedes())))
         or app.soporte_abierto(tenant_id));
create policy zona_insertar on core.zona for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy zona_actualizar on core.zona for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy zona_borrar on core.zona for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- trabajador: el operario solo ve su propia ficha. El supervisor, las de su ámbito.
create policy trabajador_leer on core.trabajador for select to authenticated
  using ((app.en_mi_tenant(tenant_id)
          and (app.current_rol() in ('admin_tenant', 'dispatcher')
               or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
               or (app.current_rol() = 'operario' and user_id = auth.uid())))
         or app.soporte_abierto(tenant_id));
create policy trabajador_insertar on core.trabajador for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy trabajador_actualizar on core.trabajador for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy trabajador_borrar on core.trabajador for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- trabajador_pii: solo el administrador con segundo factor y el propio trabajador.
-- El soporte de plataforma no ve datos personales ni con sesión abierta.
create policy pii_leer on core.trabajador_pii for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.soy_admin_con_mfa()
              or (app.current_rol() = 'operario'
                  and exists (select 1 from core.trabajador t
                               where t.id = trabajador_pii.trabajador_id and t.user_id = auth.uid()))));
create policy pii_insertar on core.trabajador_pii for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy pii_actualizar on core.trabajador_pii for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy pii_borrar on core.trabajador_pii for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- rol_usuario: cada cual ve el suyo. El administrador, los de su tenant. Nadie crea superadministradores.
create policy rol_leer on core.rol_usuario for select to authenticated
  using (user_id = auth.uid()
         or (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant')
         or app.soporte_abierto(tenant_id));
create policy rol_insertar on core.rol_usuario for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa() and rol <> 'superadmin');
create policy rol_actualizar on core.rol_usuario for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa() and rol <> 'superadmin');
create policy rol_borrar on core.rol_usuario for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- modulo_tenant
create policy modulo_leer on core.modulo_tenant for select to authenticated
  using (app.en_mi_tenant(tenant_id) or app.soporte_abierto(tenant_id));

-- aceptacion_tos
create policy tos_leer on core.aceptacion_tos for select to authenticated
  using ((app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant') or app.soporte_abierto(tenant_id));
create policy tos_insertar on core.aceptacion_tos for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa() and aceptada_por = auth.uid());

-- sesion_soporte: la abre el administrador del cliente, que da el consentimiento. La ve el
-- cliente y el propio agente.
create policy soporte_leer on core.sesion_soporte for select to authenticated
  using ((app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant') or agente = auth.uid());
create policy soporte_insertar on core.sesion_soporte for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa()
              and consentimiento_por = auth.uid() and app.es_agente_valido(agente));

create policy cierre_leer on core.sesion_soporte_cierre for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy cierre_insertar on core.sesion_soporte_cierre for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa() and cerrada_por = auth.uid());

-- registro_seguridad: el administrador lee el de su tenant. Solo lo escriben funciones del servidor.
create policy seguridad_leer on core.registro_seguridad for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
