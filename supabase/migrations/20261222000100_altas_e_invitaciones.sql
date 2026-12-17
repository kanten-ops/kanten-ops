-- Bloque ALTAS: alta de trabajadores (importación masiva, código de invitación, recuperación de
-- acceso), varios roles por cuenta y escrituras idempotentes del trabajador sin red.
-- Decisiones D-ALTA-01 a D-ALTA-12 de docs/REGISTRO_DE_DECISIONES.md.
--
-- Reglas que esta migración impone:
--  1. Todo lo nuevo lleva tenant_id (salvo el limitador de intentos, que no guarda datos de
--     cliente), RLS activada y política de lectura. Las tablas nuevas no reciben INSERT, UPDATE ni
--     DELETE de la API: toda escritura pasa por funciones SECURITY DEFINER.
--  2. Los datos personales de la importación (nombre, apellido, correos, teléfonos) se guardan
--     cifrados en core.trabajador_pii con la clave propia del trabajador (secure.clave_trabajador),
--     como api.crear_trabajador. Para detectar duplicados sin descifrar nada se guarda además una
--     huella HMAC con una clave por cliente (secure.clave_huella): quien lea la tabla de huellas no
--     recupera ningún dato, y dos clientes no pueden comparar sus trabajadores.
--  3. Los códigos de invitación y de recuperación se muestran una sola vez al generarlos. La base
--     guarda solo su SHA-256. Canjearlos lo hace la función de borde alta-invitacion con la clave
--     de servicio, que nunca llega al cliente; las funciones de canje solo las ejecuta service_role.
--  4. El alta de trabajadores es capacidad base, como la presencia (D-085): no lleva puerta de
--     módulo. Asignar equipos sí exige el módulo cuadrantes y pedir una ausencia, el módulo ausencias
--     (este último ya lo comprueba l4.solicitar_ausencia).
--  5. Varios roles por cuenta sin tocar el claim ni l1.sesion: core.rol_usuario sigue teniendo una
--     fila por cuenta y es el rol ACTIVO. altas.rol_posible lista los roles que la cuenta puede
--     asumir y api.cambiar_rol mueve el activo entre ellos.

create schema altas;
revoke all on schema altas from public, anon, authenticated, service_role;
grant usage on schema api to service_role;

-- ---------------------------------------------------------------------------------------------
-- 1. Varios roles por cuenta (altas.rol_posible: fuera de core para no alterar la matriz de aislamiento de core)
-- ---------------------------------------------------------------------------------------------

create table altas.rol_posible (
  user_id uuid not null references auth.users (id) on delete cascade,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  rol core.rol not null check (rol <> 'superadmin'),
  sedes uuid[] not null default '{}',
  creado_en timestamptz not null default now(),
  primary key (user_id, rol)
);
create index on altas.rol_posible (tenant_id);

create function altas.sincronizar_rol_posible() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    delete from altas.rol_posible where user_id = old.user_id;
    return old;
  end if;
  if new.rol <> 'superadmin' and new.tenant_id is not null then
    if tg_op = 'UPDATE' and new.tenant_id is distinct from old.tenant_id then
      delete from altas.rol_posible where user_id = new.user_id;
    end if;
    insert into altas.rol_posible (user_id, tenant_id, rol, sedes) values (new.user_id, new.tenant_id, new.rol, new.sedes)
    on conflict (user_id, rol) do update set sedes = excluded.sedes, tenant_id = excluded.tenant_id;
  end if;
  return new;
end
$$;
create trigger sincronizar_rol_posible after insert or update or delete on core.rol_usuario
  for each row execute function altas.sincronizar_rol_posible();

insert into altas.rol_posible (user_id, tenant_id, rol, sedes)
select user_id, tenant_id, rol, sedes from core.rol_usuario where rol <> 'superadmin' and tenant_id is not null
on conflict do nothing;

-- ---------------------------------------------------------------------------------------------
-- 2. Datos de las altas
-- ---------------------------------------------------------------------------------------------

create table secure.clave_huella (
  tenant_id uuid primary key references core.tenant (id) on delete cascade,
  clave bytea not null,
  creada_en timestamptz not null default now()
);

-- Ficha no personal del trabajador importado (el puesto es un dato de trabajo, no de identidad).
create table altas.ficha (
  trabajador_id uuid primary key,
  tenant_id uuid not null,
  puesto text check (puesto is null or length(puesto) <= 120),
  importacion_id uuid,
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete cascade
);
create index on altas.ficha (tenant_id);

create table altas.importacion (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  clave uuid not null,
  archivo text not null check (length(archivo) <= 200),
  archivo_sha256 text check (archivo_sha256 is null or archivo_sha256 ~ '^[0-9a-f]{64}$'),
  total int not null,
  creadas int not null,
  rechazadas int not null,
  duplicadas int not null,
  avisos int not null,
  opciones jsonb not null default '{}'::jsonb,
  resultado jsonb not null,
  creada_por uuid not null,
  creada_en timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, clave)
);

-- Huella ciega de correos, teléfonos y nombres para detectar duplicados. Sin datos legibles.
create table altas.huella (
  tenant_id uuid not null,
  trabajador_id uuid not null,
  tipo text not null check (tipo in ('correo', 'telefono', 'nombre')),
  huella bytea not null,
  importacion_id uuid,
  primary key (tenant_id, trabajador_id, tipo, huella),
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete cascade
);
create index on altas.huella (tenant_id, tipo, huella);

create table altas.invitacion (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  trabajador_id uuid not null,
  sede_id uuid not null,
  rol core.rol not null default 'operario' check (rol in ('operario', 'supervisor', 'dispatcher')),
  codigo_hash bytea not null unique,
  pista text not null check (length(pista) = 4),
  lote uuid not null,
  creada_por uuid not null,
  creada_en timestamptz not null default now(),
  caduca_en timestamptz not null,
  usada_en timestamptz,
  usada_por uuid,
  revocada_en timestamptz,
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete cascade,
  check (caduca_en > creada_en and caduca_en <= creada_en + interval '90 days')
);
create index on altas.invitacion (tenant_id, trabajador_id);

create table altas.recuperacion (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  trabajador_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  codigo_hash bytea not null unique,
  pista text not null check (length(pista) = 4),
  creada_por uuid not null,
  creada_en timestamptz not null default now(),
  caduca_en timestamptz not null,
  usada_en timestamptz,
  revocada_en timestamptz,
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete cascade,
  check (caduca_en > creada_en and caduca_en <= creada_en + interval '72 hours')
);
create index on altas.recuperacion (tenant_id, trabajador_id);

-- Limitador de intentos del punto de entrada público. Solo guarda la huella del origen.
create table altas.intento (
  id bigint generated always as identity primary key,
  origen bytea not null,
  tipo text not null check (tipo in ('invitacion', 'recuperacion')),
  ok boolean not null,
  creado_en timestamptz not null default now()
);
create index on altas.intento (origen, tipo, creado_en);

-- Resultado de cada escritura del trabajador que llegó desde la cola sin red, por clave de
-- idempotencia generada en el teléfono. Un reintento devuelve lo mismo y no repite la escritura.
create table altas.mutacion_cliente (
  tenant_id uuid not null references core.tenant (id) on delete cascade,
  usuario uuid not null,
  clave uuid not null,
  tipo text not null check (tipo in ('solicitar_ausencia')),
  resultado jsonb not null,
  creada_en timestamptz not null default now(),
  primary key (tenant_id, usuario, clave)
);

-- ---------------------------------------------------------------------------------------------
-- 3. RLS y permisos de lectura
-- ---------------------------------------------------------------------------------------------

revoke all on altas.rol_posible, altas.ficha, altas.importacion, altas.huella, altas.invitacion, altas.recuperacion,
  altas.intento, altas.mutacion_cliente, secure.clave_huella from public, anon, authenticated, service_role;
grant select on altas.rol_posible, altas.ficha, altas.importacion, altas.invitacion, altas.recuperacion to authenticated;
grant usage on schema altas to authenticated;
alter table altas.rol_posible enable row level security;
alter table altas.ficha enable row level security;
alter table altas.importacion enable row level security;
alter table altas.huella enable row level security;
alter table altas.invitacion enable row level security;
alter table altas.recuperacion enable row level security;
alter table altas.intento enable row level security;
alter table altas.mutacion_cliente enable row level security;
alter table secure.clave_huella enable row level security;

create policy rol_posible_leer on altas.rol_posible for select to authenticated
  using (user_id = auth.uid() or (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa()));

create policy ficha_leer on altas.ficha for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or exists (select 1 from core.trabajador t where t.tenant_id = ficha.tenant_id and t.id = ficha.trabajador_id
                          and (t.sede_id = any (app.current_sedes()) or t.user_id = auth.uid()))));

create policy importacion_leer on altas.importacion for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy invitacion_leer on altas.invitacion for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy recuperacion_leer on altas.recuperacion for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
-- huella, intento, mutacion_cliente y secure.clave_huella: RLS sin política. Solo las funciones del servidor.

-- ---------------------------------------------------------------------------------------------
-- 4. Auxiliares internos
-- ---------------------------------------------------------------------------------------------

create function altas.norm_texto(p text) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select btrim(regexp_replace(translate(lower(coalesce(p, '')), 'áàäâéèëêíìïîóòöôúùüûñç', 'aaaaeeeeiiiiooooUuuunc'), '\s+', ' ', 'g'))
$$;

create function altas.norm_correo(p text) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select nullif(lower(btrim(coalesce(p, ''))), '') $$;

create function altas.correo_valido(p text) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select p is not null and length(p) <= 254 and p ~ '^[a-z0-9._%+''-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$' $$;

-- Teléfono: solo dígitos (se quitan el apóstrofo inicial de las exportaciones, espacios y signos).
create function altas.norm_tel(p text) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select nullif(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '') $$;

create function altas.clave_huella(p_tenant uuid) returns bytea
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v bytea;
begin
  select c.clave into v from secure.clave_huella c where c.tenant_id = p_tenant;
  if v is null then
    insert into secure.clave_huella (tenant_id, clave) values (p_tenant, extensions.gen_random_bytes(32))
    on conflict (tenant_id) do nothing;
    select c.clave into v from secure.clave_huella c where c.tenant_id = p_tenant;
  end if;
  return v;
end
$$;

-- tipo: correo (correo normalizado), telefono (últimos 9 dígitos), nombre (texto normalizado).
create function altas.huella_de(p_clave bytea, p_tipo text, p_valor text) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select extensions.hmac(convert_to(p_tipo || ':' || p_valor, 'UTF8'), p_clave, 'sha256')
$$;

create function altas.cola_telefono(p text) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select case when length(altas.norm_tel(p)) >= 7 then right(altas.norm_tel(p), 9) end $$;

-- Guarda nombre completo y contacto cifrados con la clave del trabajador. Crea la clave si falta.
create function altas.guardar_pii(p_tenant uuid, p_trabajador uuid, p_nombre text, p_contacto jsonb) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_clave bytea;
begin
  select c.clave into v_clave from secure.clave_trabajador c where c.tenant_id = p_tenant and c.trabajador_id = p_trabajador;
  if v_clave is null then
    v_clave := extensions.gen_random_bytes(32);
    insert into secure.clave_trabajador (trabajador_id, tenant_id, clave) values (p_trabajador, p_tenant, v_clave);
  end if;
  insert into core.trabajador_pii (trabajador_id, tenant_id, nombre_cifrado, contacto_cifrado)
  values (p_trabajador, p_tenant, extensions.pgp_sym_encrypt(p_nombre, encode(v_clave, 'hex')),
          case when p_contacto is null then null else extensions.pgp_sym_encrypt(p_contacto::text, encode(v_clave, 'hex')) end)
  on conflict (trabajador_id) do update set nombre_cifrado = excluded.nombre_cifrado, contacto_cifrado = excluded.contacto_cifrado;
end
$$;

create function altas.generar_codigo() returns text
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
  v_b bytea := extensions.gen_random_bytes(12);
  v_c text := '';
begin
  for i in 0..11 loop
    v_c := v_c || substr(v_alfabeto, (get_byte(v_b, i) % 30) + 1, 1);
  end loop;
  return substr(v_c, 1, 4) || '-' || substr(v_c, 5, 4) || '-' || substr(v_c, 9, 4);
end
$$;

create function altas.hash_codigo(p text) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select extensions.digest(convert_to(regexp_replace(upper(coalesce(p, '')), '[^A-Z0-9]', '', 'g'), 'UTF8'), 'sha256') $$;

create function altas.exigir_servicio() returns void
language plpgsql stable set search_path = pg_catalog, pg_temp
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Solo la función de borde con la clave de servicio' using errcode = '42501';
  end if;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Importación masiva
-- ---------------------------------------------------------------------------------------------

-- Lo que ya existe, fila a fila, por correo, teléfono y nombre. Recibe los datos en claro porque el
-- administrador acaba de leerlos de su propio archivo; la respuesta solo dice si existen.
create function api.altas_comprobar(p_filas jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_k bytea;
begin
  perform core.exigir_admin_mfa(s);
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) > 5000 then
    raise exception 'Hasta 5000 filas por comprobación' using errcode = '22023';
  end if;
  v_k := altas.clave_huella(s.tenant);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'fila', (f ->> 'fila')::int,
      'correo', coalesce(altas.norm_correo(f ->> 'correo') is not null and exists (
         select 1 from altas.huella h where h.tenant_id = s.tenant and h.tipo = 'correo'
            and h.huella = altas.huella_de(v_k, 'correo', altas.norm_correo(f ->> 'correo'))), false),
      'telefono', exists (
         select 1 from jsonb_array_elements_text(coalesce(f -> 'telefonos', '[]'::jsonb)) t
          where altas.cola_telefono(t) is not null and exists (
            select 1 from altas.huella h where h.tenant_id = s.tenant and h.tipo = 'telefono'
               and h.huella = altas.huella_de(v_k, 'telefono', altas.cola_telefono(t)))),
      'nombre', coalesce(altas.norm_texto(f ->> 'nombre_completo') <> '' and exists (
         select 1 from altas.huella h where h.tenant_id = s.tenant and h.tipo = 'nombre'
            and h.huella = altas.huella_de(v_k, 'nombre', altas.norm_texto(f ->> 'nombre_completo'))), false)))
    from jsonb_array_elements(p_filas) f), '[]'::jsonb);
end
$$;

-- Importa las filas ya validadas en una sola transacción. Cada fila acaba creada, rechazada
-- (datos no válidos) o duplicada (correo ya existente en el cliente o antes en el mismo archivo).
-- Un fallo inesperado deshace toda la importación. Entrada de cada fila:
--   {fila, nombre, apellido, correo, correo2, telefonos[], puesto, equipos[], sede}
-- Opciones: sede_defecto (uuid), crear_sedes, crear_equipos (booleanos).
create function api.importar_trabajadores(p_clave uuid, p_archivo text, p_sha256 text, p_filas jsonb,
                                          p_opciones jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_prev altas.importacion;
  v_id uuid := gen_random_uuid();
  v_k bytea;
  v_def uuid := nullif(p_opciones ->> 'sede_defecto', '')::uuid;
  v_crear_sedes boolean := coalesce((p_opciones ->> 'crear_sedes')::boolean, false);
  v_crear_equipos boolean := coalesce((p_opciones ->> 'crear_equipos')::boolean, false);
  v_equipos_ok boolean := app.modulo_activo_en(s.tenant, 'cuadrantes');
  f jsonb;
  v_res jsonb := '[]'::jsonb;
  v_fila int;
  v_motivo text;
  v_avisos text[];
  v_nombre text;
  v_apellido text;
  v_completo text;
  v_correo text;
  v_correo2 text;
  v_tels text[];
  v_tel text;
  v_sede uuid;
  v_sede_txt text;
  v_trab uuid;
  v_ref uuid;
  v_eq uuid;
  v_eq_txt text;
  v_n_ok int := 0;
  v_n_rech int := 0;
  v_n_dup int := 0;
  v_n_av int := 0;
  v_hay_equipos boolean := false;
  v_dup_archivo boolean;
begin
  perform core.exigir_admin_mfa(s);
  if p_clave is null then
    raise exception 'Falta la clave de la importación' using errcode = '22023';
  end if;
  select * into v_prev from altas.importacion i where i.tenant_id = s.tenant and i.clave = p_clave;
  if found then
    return v_prev.resultado || jsonb_build_object('repetida', true);
  end if;
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) = 0 then
    raise exception 'No hay filas que importar' using errcode = '22023';
  end if;
  if jsonb_array_length(p_filas) > 5000 then
    raise exception 'Hasta 5000 filas por importación' using errcode = '22023';
  end if;
  if p_archivo is null or length(btrim(p_archivo)) not between 1 and 200 then
    raise exception 'Nombre de archivo no válido' using errcode = '22023';
  end if;
  if v_def is not null and not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = v_def) then
    raise exception 'La sede por defecto no pertenece al cliente' using errcode = '42501';
  end if;
  v_k := altas.clave_huella(s.tenant);

  for f in select x from jsonb_array_elements(p_filas) x loop
    v_motivo := null;
    v_avisos := '{}';
    v_dup_archivo := false;
    v_fila := coalesce((f ->> 'fila')::int, 0);
    v_nombre := left(btrim(coalesce(f ->> 'nombre', '')), 100);
    v_apellido := left(btrim(coalesce(f ->> 'apellido', '')), 100);
    v_completo := btrim(v_nombre || ' ' || v_apellido);
    v_correo := altas.norm_correo(f ->> 'correo');
    v_correo2 := altas.norm_correo(f ->> 'correo2');
    select coalesce(array_agg(distinct btrim(t)) filter (where altas.cola_telefono(t) is not null), '{}')
      into v_tels from jsonb_array_elements_text(coalesce(f -> 'telefonos', '[]'::jsonb)) t;
    v_sede := null;
    v_trab := null;

    if v_completo = '' then
      v_motivo := 'falta_nombre';
    elsif v_correo is not null and not altas.correo_valido(v_correo) then
      v_motivo := 'correo_no_valido';
    elsif v_correo2 is not null and not altas.correo_valido(v_correo2) then
      v_motivo := 'correo2_no_valido';
    end if;

    if v_motivo is null and v_correo is not null then
      select (h.importacion_id = v_id) into v_dup_archivo from altas.huella h
       where h.tenant_id = s.tenant and h.tipo = 'correo' and h.huella = altas.huella_de(v_k, 'correo', v_correo) limit 1;
      if found then
        v_motivo := case when v_dup_archivo then 'duplicada_en_archivo' else 'duplicada_existente' end;
      end if;
    end if;

    if v_motivo is null then
      v_sede_txt := nullif(btrim(coalesce(f ->> 'sede', '')), '');
      if v_sede_txt is not null then
        select x.id into v_sede from core.sede x where x.tenant_id = s.tenant and altas.norm_texto(x.nombre) = altas.norm_texto(v_sede_txt) limit 1;
        if v_sede is null and v_crear_sedes then
          insert into core.sede (tenant_id, nombre) values (s.tenant, left(v_sede_txt, 120)) returning id into v_sede;
          v_avisos := array_append(v_avisos, 'sede_creada'::text);
        elsif v_sede is null then
          v_motivo := 'sede_no_existe';
        end if;
      else
        v_sede := v_def;
        if v_sede is null then
          v_motivo := 'sin_sede';
        end if;
      end if;
    end if;

    if v_motivo is not null then
      if v_motivo like 'duplicada%' then
        v_n_dup := v_n_dup + 1;
        v_res := v_res || jsonb_build_object('fila', v_fila, 'resultado', 'duplicada', 'motivo', v_motivo);
      else
        v_n_rech := v_n_rech + 1;
        v_res := v_res || jsonb_build_object('fila', v_fila, 'resultado', 'rechazada', 'motivo', v_motivo);
      end if;
      continue;
    end if;

    -- Avisos que no impiden el alta.
    if v_correo is null and array_length(v_tels, 1) is null then
      v_avisos := array_append(v_avisos, 'sin_contacto'::text);
    end if;
    if exists (select 1 from unnest(v_tels) t where exists (
         select 1 from altas.huella h where h.tenant_id = s.tenant and h.tipo = 'telefono'
            and h.huella = altas.huella_de(v_k, 'telefono', altas.cola_telefono(t)))) then
      v_avisos := array_append(v_avisos, 'telefono_ya_registrado'::text);
    end if;
    if exists (select 1 from altas.huella h where h.tenant_id = s.tenant and h.tipo = 'nombre'
                  and h.huella = altas.huella_de(v_k, 'nombre', altas.norm_texto(v_completo))) then
      v_avisos := array_append(v_avisos, 'mismo_nombre'::text);
    end if;

    insert into core.trabajador (tenant_id, sede_id) values (s.tenant, v_sede) returning id, worker_ref into v_trab, v_ref;
    perform altas.guardar_pii(s.tenant, v_trab, v_completo, jsonb_strip_nulls(jsonb_build_object(
      'nombre', v_nombre, 'apellido', v_apellido, 'correo', v_correo, 'correo2', v_correo2, 'telefonos', to_jsonb(v_tels))));
    if v_correo is not null then
      insert into altas.huella (tenant_id, trabajador_id, tipo, huella, importacion_id)
      values (s.tenant, v_trab, 'correo', altas.huella_de(v_k, 'correo', v_correo), v_id) on conflict do nothing;
    end if;
    if v_correo2 is not null then
      insert into altas.huella (tenant_id, trabajador_id, tipo, huella, importacion_id)
      values (s.tenant, v_trab, 'correo', altas.huella_de(v_k, 'correo', v_correo2), v_id) on conflict do nothing;
    end if;
    foreach v_tel in array v_tels loop
      insert into altas.huella (tenant_id, trabajador_id, tipo, huella, importacion_id)
      values (s.tenant, v_trab, 'telefono', altas.huella_de(v_k, 'telefono', altas.cola_telefono(v_tel)), v_id) on conflict do nothing;
    end loop;
    insert into altas.huella (tenant_id, trabajador_id, tipo, huella, importacion_id)
    values (s.tenant, v_trab, 'nombre', altas.huella_de(v_k, 'nombre', altas.norm_texto(v_completo)), v_id) on conflict do nothing;
    insert into altas.ficha (trabajador_id, tenant_id, puesto, importacion_id)
    values (v_trab, s.tenant, nullif(left(btrim(coalesce(f ->> 'puesto', '')), 120), ''), v_id);

    -- Equipos: solo con el módulo cuadrantes (las funciones de planificación llevan esa puerta).
    for v_eq_txt in select distinct btrim(e) from jsonb_array_elements_text(coalesce(f -> 'equipos', '[]'::jsonb)) e where btrim(e) <> '' loop
      v_hay_equipos := true;
      if not v_equipos_ok then
        if not ('equipos_sin_modulo' = any (v_avisos)) then v_avisos := array_append(v_avisos, 'equipos_sin_modulo'::text); end if;
        continue;
      end if;
      select e.id into v_eq from plan.equipo e
       where e.tenant_id = s.tenant and e.sede_id = v_sede and altas.norm_texto(e.nombre) = altas.norm_texto(v_eq_txt) limit 1;
      if v_eq is null and v_crear_equipos then
        insert into plan.equipo (tenant_id, sede_id, nombre) values (s.tenant, v_sede, left(v_eq_txt, 80)) returning id into v_eq;
      end if;
      if v_eq is null then
        v_avisos := array_append(v_avisos, 'equipo_no_existe'::text);
      else
        insert into plan.equipo_miembro (tenant_id, equipo_id, trabajador_id, sede_id) values (s.tenant, v_eq, v_trab, v_sede) on conflict do nothing;
      end if;
    end loop;

    v_n_ok := v_n_ok + 1;
    if array_length(v_avisos, 1) > 0 then v_n_av := v_n_av + 1; end if;
    v_res := v_res || jsonb_strip_nulls(jsonb_build_object('fila', v_fila, 'resultado', 'creada', 'id', v_trab,
                                                           'avisos', case when array_length(v_avisos, 1) > 0 then to_jsonb(v_avisos) end));
  end loop;

  v_res := jsonb_build_object('importacion', v_id, 'total', jsonb_array_length(p_filas), 'creadas', v_n_ok, 'rechazadas', v_n_rech,
                              'duplicadas', v_n_dup, 'con_avisos', v_n_av, 'filas', v_res);
  insert into altas.importacion (id, tenant_id, clave, archivo, archivo_sha256, total, creadas, rechazadas, duplicadas, avisos,
                                 opciones, resultado, creada_por)
  values (v_id, s.tenant, p_clave, btrim(p_archivo), p_sha256, jsonb_array_length(p_filas), v_n_ok, v_n_rech, v_n_dup, v_n_av,
          coalesce(p_opciones, '{}'::jsonb), v_res, s.actor);
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'altas.importar', 'altas.importacion:' || v_id, null,
    jsonb_build_object('archivo_sha256', p_sha256, 'total', jsonb_array_length(p_filas), 'creadas', v_n_ok,
                       'rechazadas', v_n_rech, 'duplicadas', v_n_dup)::text);
  return v_res;
end
$$;

-- Datos de contacto descifrados: solo el administrador con segundo factor y la propia persona.
create function api.contacto_trabajador(p_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_clave bytea;
  v_c bytea;
  v_puesto text;
begin
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.id = p_id;
  if not found or not ((s.rol = 'admin_tenant' and s.mfa) or w.user_id = s.usuario) then
    raise exception 'Sin permiso para ver los datos de contacto' using errcode = '42501';
  end if;
  select c.clave into v_clave from secure.clave_trabajador c where c.tenant_id = s.tenant and c.trabajador_id = w.id;
  select p.contacto_cifrado into v_c from core.trabajador_pii p where p.tenant_id = s.tenant and p.trabajador_id = w.id;
  select f.puesto into v_puesto from altas.ficha f where f.tenant_id = s.tenant and f.trabajador_id = w.id;
  if v_clave is null or v_c is null then
    return jsonb_build_object('puesto', v_puesto);
  end if;
  return extensions.pgp_sym_decrypt(v_c, encode(v_clave, 'hex'))::jsonb || jsonb_build_object('puesto', v_puesto);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Códigos de invitación y recuperación de acceso
-- ---------------------------------------------------------------------------------------------

create function api.crear_invitaciones(p_trabajadores uuid[], p_dias int default 14, p_rol text default 'operario') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_lote uuid := gen_random_uuid();
  v_t uuid;
  w core.trabajador;
  v_codigo text;
  v_out jsonb := '[]'::jsonb;
  v_caduca timestamptz;
begin
  perform core.exigir_admin_mfa(s);
  if p_trabajadores is null or cardinality(p_trabajadores) = 0 or cardinality(p_trabajadores) > 500 then
    raise exception 'Entre 1 y 500 trabajadores por lote' using errcode = '22023';
  end if;
  if p_dias is null or p_dias not between 1 and 90 then
    raise exception 'La validez va de 1 a 90 días' using errcode = '22023';
  end if;
  if p_rol is null or p_rol not in ('operario', 'supervisor', 'dispatcher') then
    raise exception 'Rol no permitido en una invitación' using errcode = '22023';
  end if;
  v_caduca := now() + make_interval(days => p_dias);
  foreach v_t in array (select array_agg(distinct x) from unnest(p_trabajadores) x) loop
    select * into w from core.trabajador t where t.tenant_id = s.tenant and t.id = v_t;
    if not found then
      raise exception 'Algún trabajador no existe en el cliente' using errcode = '42501';
    end if;
    if w.user_id is not null then
      v_out := v_out || jsonb_build_object('trabajador_id', v_t, 'error', 'ya_tiene_cuenta');
      continue;
    end if;
    if w.estado = 'baja' or w.sede_id is null then
      v_out := v_out || jsonb_build_object('trabajador_id', v_t, 'error', 'trabajador_de_baja_o_sin_sede');
      continue;
    end if;
    update altas.invitacion set revocada_en = now()
     where tenant_id = s.tenant and trabajador_id = v_t and usada_en is null and revocada_en is null;
    v_codigo := altas.generar_codigo();
    insert into altas.invitacion (tenant_id, trabajador_id, sede_id, rol, codigo_hash, pista, lote, creada_por, caduca_en)
    values (s.tenant, v_t, w.sede_id, p_rol::core.rol, altas.hash_codigo(v_codigo), right(v_codigo, 4), v_lote, s.actor, v_caduca);
    v_out := v_out || jsonb_build_object('trabajador_id', v_t, 'codigo', v_codigo, 'caduca_en', v_caduca);
  end loop;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'altas.invitaciones', 'altas.invitacion:' || v_lote, null,
    jsonb_build_object('lote', v_lote, 'n', jsonb_array_length(v_out), 'rol', p_rol, 'dias', p_dias)::text);
  return jsonb_build_object('lote', v_lote, 'invitaciones', v_out);
end
$$;

create function api.revocar_invitacion(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform core.exigir_admin_mfa(s);
  update altas.invitacion set revocada_en = now()
   where tenant_id = s.tenant and id = p_id and usada_en is null and revocada_en is null;
  if not found then
    raise exception 'La invitación no existe o ya no está pendiente' using errcode = '42501';
  end if;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'altas.revocar_invitacion', 'altas.invitacion:' || p_id, null, null);
  return true;
end
$$;

create function api.crear_recuperacion(p_trabajador uuid, p_horas int default 24) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_codigo text;
  v_caduca timestamptz;
begin
  perform core.exigir_admin_mfa(s);
  if p_horas is null or p_horas not between 1 and 72 then
    raise exception 'La validez va de 1 a 72 horas' using errcode = '22023';
  end if;
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.id = p_trabajador;
  if not found then
    raise exception 'El trabajador no existe en el cliente' using errcode = '42501';
  end if;
  if w.user_id is null then
    raise exception 'El trabajador todavía no tiene cuenta: usa una invitación' using errcode = '22023';
  end if;
  update altas.recuperacion set revocada_en = now()
   where tenant_id = s.tenant and trabajador_id = w.id and usada_en is null and revocada_en is null;
  v_codigo := altas.generar_codigo();
  v_caduca := now() + make_interval(hours => p_horas);
  insert into altas.recuperacion (tenant_id, trabajador_id, user_id, codigo_hash, pista, creada_por, caduca_en)
  values (s.tenant, w.id, w.user_id, altas.hash_codigo(v_codigo), right(v_codigo, 4), s.actor, v_caduca);
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'altas.recuperacion', 'core.trabajador:' || w.id, null,
    jsonb_build_object('horas', p_horas)::text);
  return jsonb_build_object('trabajador_id', w.id, 'codigo', v_codigo, 'caduca_en', v_caduca);
end
$$;

-- Funciones de la función de borde (solo service_role) -------------------------------------------

-- Devuelve true si el origen debe esperar: 10 fallos en 15 minutos. Con p_ok nulo solo consulta;
-- con verdadero o falso registra el intento (un fallo de un origen ya bloqueado no se anota).
create function api.altas_intento(p_origen text, p_tipo text, p_ok boolean) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_o bytea := extensions.digest(convert_to(coalesce(p_origen, 'desconocido'), 'UTF8'), 'sha256');
  v_fallos int;
  v_bloqueado boolean;
begin
  perform altas.exigir_servicio();
  delete from altas.intento where creado_en < now() - interval '1 day';
  select count(*) into v_fallos from altas.intento
   where origen = v_o and tipo = p_tipo and not ok and creado_en > now() - interval '15 minutes';
  v_bloqueado := v_fallos >= 10;
  if p_ok is not null and not (v_bloqueado and not p_ok) then
    insert into altas.intento (origen, tipo, ok) values (v_o, p_tipo, p_ok);
  end if;
  return v_bloqueado;
end
$$;

create function altas.estado_invitacion(i altas.invitacion) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select case when i.usada_en is not null then 'usada' when i.revocada_en is not null then 'revocada'
              when i.caduca_en <= now() then 'caducada' else 'pendiente' end
$$;

create function api.invitacion_consultar(p_codigo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  i altas.invitacion;
  v_clave bytea;
  v_nom bytea;
  v_nombre text;
begin
  perform altas.exigir_servicio();
  select * into i from altas.invitacion x where x.codigo_hash = altas.hash_codigo(p_codigo);
  if not found then
    return jsonb_build_object('valida', false, 'motivo', 'codigo_desconocido');
  end if;
  if altas.estado_invitacion(i) <> 'pendiente' then
    return jsonb_build_object('valida', false, 'motivo', altas.estado_invitacion(i));
  end if;
  select c.clave into v_clave from secure.clave_trabajador c where c.tenant_id = i.tenant_id and c.trabajador_id = i.trabajador_id;
  select p.nombre_cifrado into v_nom from core.trabajador_pii p where p.tenant_id = i.tenant_id and p.trabajador_id = i.trabajador_id;
  if v_clave is not null and v_nom is not null then
    v_nombre := split_part(extensions.pgp_sym_decrypt(v_nom, encode(v_clave, 'hex')), ' ', 1);
  end if;
  return jsonb_build_object('valida', true, 'empresa', (select t.nombre from core.tenant t where t.id = i.tenant_id),
    'sede', (select x.nombre from core.sede x where x.tenant_id = i.tenant_id and x.id = i.sede_id),
    'nombre_pila', v_nombre, 'caduca_en', i.caduca_en);
end
$$;

-- Liga la cuenta recién creada con la ficha y le da su rol en el cliente. Atómica.
create function api.invitacion_canjear(p_codigo text, p_user uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  i altas.invitacion;
  w core.trabajador;
begin
  perform altas.exigir_servicio();
  select * into i from altas.invitacion x where x.codigo_hash = altas.hash_codigo(p_codigo) for update;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'codigo_desconocido');
  end if;
  if altas.estado_invitacion(i) <> 'pendiente' then
    return jsonb_build_object('ok', false, 'motivo', altas.estado_invitacion(i));
  end if;
  if p_user is null or not exists (select 1 from auth.users u where u.id = p_user) then
    return jsonb_build_object('ok', false, 'motivo', 'cuenta_inexistente');
  end if;
  if exists (select 1 from core.rol_usuario r where r.user_id = p_user) then
    return jsonb_build_object('ok', false, 'motivo', 'cuenta_con_rol');
  end if;
  select * into w from core.trabajador t where t.tenant_id = i.tenant_id and t.id = i.trabajador_id for update;
  if w.user_id is not null or w.estado = 'baja' then
    return jsonb_build_object('ok', false, 'motivo', 'trabajador_no_disponible');
  end if;
  insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
  values (p_user, i.tenant_id, i.rol, case when i.rol = 'dispatcher' then '{}'::uuid[] else array[i.sede_id] end);
  update core.trabajador set user_id = p_user where id = w.id;
  update altas.invitacion set usada_en = now(), usada_por = p_user where id = i.id;
  perform ledger.registrar_auditoria(i.tenant_id, ledger.seudonimo_autor(i.tenant_id, p_user), 'altas.canjear_invitacion',
    'altas.invitacion:' || i.id, null, jsonb_build_object('trabajador', w.id, 'rol', i.rol)::text);
  return jsonb_build_object('ok', true, 'empresa', (select t.nombre from core.tenant t where t.id = i.tenant_id));
end
$$;

-- Recuperación: reservar marca el código como usado y entrega la cuenta; liberar lo deshace si el
-- cambio de contraseña falla.
create function api.recuperacion_reservar(p_codigo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r altas.recuperacion;
begin
  perform altas.exigir_servicio();
  select * into r from altas.recuperacion x where x.codigo_hash = altas.hash_codigo(p_codigo) for update;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'codigo_desconocido');
  end if;
  if r.usada_en is not null then return jsonb_build_object('ok', false, 'motivo', 'usada'); end if;
  if r.revocada_en is not null then return jsonb_build_object('ok', false, 'motivo', 'revocada'); end if;
  if r.caduca_en <= now() then return jsonb_build_object('ok', false, 'motivo', 'caducada'); end if;
  update altas.recuperacion set usada_en = now() where id = r.id;
  perform ledger.registrar_auditoria(r.tenant_id, ledger.seudonimo_autor(r.tenant_id, r.user_id), 'altas.canjear_recuperacion',
    'altas.recuperacion:' || r.id, null, null);
  return jsonb_build_object('ok', true, 'user_id', r.user_id);
end
$$;

create function api.recuperacion_liberar(p_codigo text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform altas.exigir_servicio();
  update altas.recuperacion set usada_en = null where codigo_hash = altas.hash_codigo(p_codigo);
  return found;
end
$$;

create function api.recuperacion_consultar(p_codigo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r altas.recuperacion;
begin
  perform altas.exigir_servicio();
  select * into r from altas.recuperacion x where x.codigo_hash = altas.hash_codigo(p_codigo);
  if not found then return jsonb_build_object('valida', false, 'motivo', 'codigo_desconocido'); end if;
  if r.usada_en is not null then return jsonb_build_object('valida', false, 'motivo', 'usada'); end if;
  if r.revocada_en is not null then return jsonb_build_object('valida', false, 'motivo', 'revocada'); end if;
  if r.caduca_en <= now() then return jsonb_build_object('valida', false, 'motivo', 'caducada'); end if;
  return jsonb_build_object('valida', true, 'empresa', (select t.nombre from core.tenant t where t.id = r.tenant_id));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Varios roles por cuenta (API)
-- ---------------------------------------------------------------------------------------------

create function api.mis_roles() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  return jsonb_build_object('activo', s.rol, 'posibles',
    (select coalesce(jsonb_agg(jsonb_build_object('rol', p.rol, 'sedes', to_jsonb(p.sedes)) order by p.rol), '[]'::jsonb)
       from altas.rol_posible p where p.user_id = s.usuario));
end
$$;

create function api.dar_rol_adicional(p_user uuid, p_rol text, p_sedes uuid[] default '{}') returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_t uuid;
begin
  perform core.exigir_admin_mfa(s);
  if p_rol is null or p_rol not in ('operario', 'supervisor', 'dispatcher', 'admin_tenant') then
    raise exception 'Rol no válido' using errcode = '22023';
  end if;
  select r.tenant_id into v_t from core.rol_usuario r where r.user_id = p_user;
  if v_t is distinct from s.tenant then
    raise exception 'La cuenta no pertenece al cliente' using errcode = '42501';
  end if;
  if cardinality(coalesce(p_sedes, '{}')) > 0 and (
       select count(*) from core.sede x where x.tenant_id = s.tenant and x.id = any (p_sedes)) <> cardinality(p_sedes) then
    raise exception 'Alguna sede no pertenece al cliente' using errcode = '42501';
  end if;
  insert into altas.rol_posible (user_id, tenant_id, rol, sedes) values (p_user, s.tenant, p_rol::core.rol, coalesce(p_sedes, '{}'))
  on conflict (user_id, rol) do update set sedes = excluded.sedes;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'altas.dar_rol_adicional', 'core.rol_usuario:' || p_user, null,
    jsonb_build_object('rol', p_rol, 'sedes', to_jsonb(coalesce(p_sedes, '{}')))::text);
  return true;
end
$$;

create function api.quitar_rol_adicional(p_user uuid, p_rol text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r core.rol_usuario;
begin
  perform core.exigir_admin_mfa(s);
  select * into r from core.rol_usuario x where x.user_id = p_user and x.tenant_id = s.tenant;
  if not found then
    raise exception 'La cuenta no pertenece al cliente' using errcode = '42501';
  end if;
  if r.rol::text = p_rol then
    raise exception 'Es el rol activo: cámbialo antes de quitarlo' using errcode = '22023';
  end if;
  delete from altas.rol_posible where user_id = p_user and rol = p_rol::core.rol;
  if not found then
    raise exception 'La cuenta no tiene ese rol' using errcode = '22023';
  end if;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'altas.quitar_rol_adicional', 'core.rol_usuario:' || p_user, null,
    jsonb_build_object('rol', p_rol)::text);
  return true;
end
$$;

-- La propia cuenta pasa a otro de sus roles. El token nuevo (renovación de sesión) trae el claim.
create function api.cambiar_rol(p_rol text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p altas.rol_posible;
begin
  select * into p from altas.rol_posible x where x.user_id = s.usuario and x.rol::text = p_rol;
  if not found then
    raise exception 'Tu cuenta no tiene ese rol' using errcode = '42501';
  end if;
  update core.rol_usuario set rol = p.rol, sedes = p.sedes where user_id = s.usuario;
  -- El disparador de auditoría de core.rol_usuario ya deja el cambio en la cadena del cliente.
  return jsonb_build_object('rol', p.rol, 'sedes', to_jsonb(p.sedes));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 8. Lecturas y escrituras del trabajador sin red
-- ---------------------------------------------------------------------------------------------

-- Saldos de las categorías con saldo de la política, para guardarlos en el teléfono.
create function api.mis_saldos() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_cat text;
  v_out jsonb := '[]'::jsonb;
  v_pol jsonb;
begin
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.user_id = s.usuario order by t.creado_en limit 1;
  if not found or s.rol = 'dispatcher' then
    return v_out;
  end if;
  v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
  for v_cat in select jsonb_array_elements_text(coalesce(v_pol -> 'valores' -> 'ausencia_categorias_con_saldo', '[]'::jsonb)) loop
    v_out := v_out || jsonb_build_object('categoria', v_cat, 'saldo', l4.saldo(s.tenant, w.worker_ref, v_cat));
  end loop;
  return v_out;
end
$$;

-- Igual que api.solicitar_ausencia, pero con clave de idempotencia: un reintento de la cola sin red
-- devuelve el resultado ya guardado y no crea una segunda solicitud.
create function api.solicitar_ausencia_idem(p_clave uuid, p_worker_ref uuid, p_clase text, p_categoria text, p_desde date,
                                            p_hasta date, p_dias numeric default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_prev jsonb;
  v_res jsonb;
begin
  if p_clave is null then
    raise exception 'Falta la clave de idempotencia' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(s.usuario::text || ':' || p_clave::text, 0));
  select m.resultado into v_prev from altas.mutacion_cliente m
   where m.tenant_id = s.tenant and m.usuario = s.usuario and m.clave = p_clave;
  if found then
    return v_prev || jsonb_build_object('repetida', true);
  end if;
  v_res := l4.solicitar_ausencia(p_worker_ref, p_clase, p_categoria, p_desde, p_hasta, p_dias);
  insert into altas.mutacion_cliente (tenant_id, usuario, clave, tipo, resultado)
  values (s.tenant, s.usuario, p_clave, 'solicitar_ausencia', v_res);
  return v_res;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 9. Vistas y permisos
-- ---------------------------------------------------------------------------------------------

create view api.invitaciones with (security_invoker = true) as
  select i.id, i.trabajador_id, i.sede_id, i.rol, i.pista, i.lote, i.creada_en, i.caduca_en, i.usada_en, i.revocada_en,
         altas.estado_invitacion(i) as estado
    from altas.invitacion i;
create view api.recuperaciones with (security_invoker = true) as
  select r.id, r.trabajador_id, r.pista, r.creada_en, r.caduca_en, r.usada_en, r.revocada_en,
         case when r.usada_en is not null then 'usada' when r.revocada_en is not null then 'revocada'
              when r.caduca_en <= now() then 'caducada' else 'pendiente' end as estado
    from altas.recuperacion r;
create view api.importaciones with (security_invoker = true) as
  select i.id, i.archivo, i.archivo_sha256, i.total, i.creadas, i.rechazadas, i.duplicadas, i.avisos, i.creada_en
    from altas.importacion i;
create view api.fichas with (security_invoker = true) as
  select f.trabajador_id, f.puesto, f.importacion_id from altas.ficha f;

revoke all on function
  altas.sincronizar_rol_posible(), altas.norm_texto(text), altas.norm_correo(text), altas.correo_valido(text), altas.norm_tel(text),
  altas.clave_huella(uuid), altas.huella_de(bytea, text, text), altas.cola_telefono(text),
  altas.guardar_pii(uuid, uuid, text, jsonb), altas.generar_codigo(), altas.hash_codigo(text), altas.exigir_servicio()
  from public, anon, authenticated, service_role;
revoke all on function altas.estado_invitacion(altas.invitacion) from public, anon, authenticated, service_role;
-- Las vistas llaman a altas.estado_invitacion con los permisos de quien consulta.
grant execute on function altas.estado_invitacion(altas.invitacion) to authenticated;

revoke all on function
  api.altas_comprobar(jsonb), api.importar_trabajadores(uuid, text, text, jsonb, jsonb), api.contacto_trabajador(uuid),
  api.crear_invitaciones(uuid[], int, text), api.revocar_invitacion(uuid), api.crear_recuperacion(uuid, int),
  api.altas_intento(text, text, boolean), api.invitacion_consultar(text), api.invitacion_canjear(text, uuid),
  api.recuperacion_reservar(text), api.recuperacion_liberar(text), api.recuperacion_consultar(text),
  api.mis_roles(), api.dar_rol_adicional(uuid, text, uuid[]), api.quitar_rol_adicional(uuid, text), api.cambiar_rol(text),
  api.mis_saldos(), api.solicitar_ausencia_idem(uuid, uuid, text, text, date, date, numeric)
  from public, anon, authenticated, service_role;

grant execute on function
  api.altas_comprobar(jsonb), api.importar_trabajadores(uuid, text, text, jsonb, jsonb), api.contacto_trabajador(uuid),
  api.crear_invitaciones(uuid[], int, text), api.revocar_invitacion(uuid), api.crear_recuperacion(uuid, int),
  api.mis_roles(), api.dar_rol_adicional(uuid, text, uuid[]), api.quitar_rol_adicional(uuid, text), api.cambiar_rol(text),
  api.mis_saldos(), api.solicitar_ausencia_idem(uuid, uuid, text, text, date, date, numeric)
  to authenticated;
grant execute on function
  api.altas_intento(text, text, boolean), api.invitacion_consultar(text), api.invitacion_canjear(text, uuid),
  api.recuperacion_reservar(text), api.recuperacion_liberar(text), api.recuperacion_consultar(text)
  to service_role;
grant select on api.invitaciones, api.recuperaciones, api.importaciones, api.fichas to authenticated;
