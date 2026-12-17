-- Equipo (bloque EQUIPO): tareas y misiones, tablón de avisos, chat de equipo y formularios simples.
-- Decisiones D-EQ-01 a D-EQ-24 de docs/REGISTRO_DE_DECISIONES.md. Especificación: bloque 9 y filas «Tareas del turno» y «Chat» de
-- docs/descubrimiento/R_alcance_funcional_para_superar_a_skello.md (Skello anuncia tareas y misiones y comunicación con los equipos;
-- Connecteam hace chat de equipo, tablón, formularios y listas con foto).
--
-- Partes de código abierto (docs/descubrimiento/CATALOGO_REUTILIZACION.md y AVISOS_DE_TERCEROS.md):
--  * Kanboard (MIT, Frédéric Guillot): repetición de una tarea al completarla (factor, unidad, fecha base de vencimiento o de acción,
--    estado pendiente/procesada con padre e hijo) y desplazamiento de meses sin pasarse de fin de mes. Adaptado a SQL.
--  * Zulip (Apache-2.0): canal por clave de destinatarios para los mensajes directos (huddle_hash), marcas de lectura y mención,
--    silenciar por suscripción, retención con archivado y la petición idempotente por clave de cliente. Estudiado y reimplementado.
--  * Rocket.Chat (MIT salvo ee/): política de retención por tipo de sala con anulación por sala, y menciones @todos limitadas por
--    tamaño de la sala. Estudiado y reimplementado.
--  * Vikunja y Focalboard (AGPL), Planka (licencia propia) y Mattermost (AGPL salvo server/public): solo estudiados.
--
-- Reglas que esta migración respeta (CLAUDE.md, secciones 4 y 5):
--  1. Todo vive en el esquema equipo y lleva tenant_id, RLS y política de lectura. Nadie de la API escribe en las tablas: toda
--     escritura pasa por funciones SECURITY DEFINER del esquema api (prefijo equipo_) que confirman cliente, rol, ámbito y módulo.
--  2. Las funciones de escritura llevan app.exigir_modulo('equipo'); las lecturas no llevan puerta (D-082).
--  3. Escritura idempotente: toda entidad la crea el cliente con su UUID, de modo que la cola sin red del móvil reenvía sin duplicar
--     (un mensaje, una marca de tarea, un acuse o una respuesta enviados dos veces llegan una sola vez).
--  4. El contenido de los mensajes del chat no entra en la cadena de auditoría, ni en registros, ni en el aviso a Realtime: la
--     difusión lleva solo identificadores y el cliente lee el mensaje por la API, donde manda la RLS.
--  5. Los avisos por correo solo se encolan en avisos.cola; no se envía nada.

insert into core.modulo_catalogo (modulo, nombre, descripcion, clase, precio_mensual_eur, precio_provisional) values
  ('equipo', 'Equipo: tareas y misiones, tablón, chat y formularios',
   'Tareas sueltas y listas de comprobación con plantillas por sector, misiones con avance, tablón de avisos con acuse de lectura, chat de equipo con mensajes directos, moderación y retención, y formularios con respuestas exportables.',
   'funcional', 14.00, true)
on conflict (modulo) do nothing;

create schema equipo;
revoke all on schema equipo from public, anon;
grant usage on schema equipo to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 0. Auxiliares internos
-- ---------------------------------------------------------------------------------------------

-- Fichas (worker_ref) de la sesión en su cliente.
create function equipo.mis_workers() returns uuid[]
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(array_agg(t.worker_ref), '{}') from core.trabajador t
   where t.tenant_id = app.current_tenant_id() and t.user_id = auth.uid()
$$;

create function equipo.es_gestor() returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$ select coalesce(app.current_rol() in ('admin_tenant', 'supervisor', 'dispatcher'), false) $$;

-- Nombre visible en el chat y en los avisos: nombre de pila e inicial del primer apellido; sin ficha, el nombre del rol.
-- Es el mínimo para que los compañeros se reconozcan (D-EQ-14); el nombre completo solo lo ve quien ya tenía derecho.
create function equipo.nombre_corto(p_tenant uuid, p_user uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  v_clave bytea;
  v_nombre bytea;
  v_txt text;
  v_rol core.rol;
begin
  -- Con sesión de usuario, solo se resuelven nombres de su propio cliente.
  if app.current_tenant_id() is not null and p_tenant is distinct from app.current_tenant_id() then return null; end if;
  select * into w from core.trabajador t where t.tenant_id = p_tenant and t.user_id = p_user order by t.creado_en limit 1;
  if found then
    select c.clave into v_clave from secure.clave_trabajador c where c.tenant_id = p_tenant and c.trabajador_id = w.id;
    select p.nombre_cifrado into v_nombre from core.trabajador_pii p where p.tenant_id = p_tenant and p.trabajador_id = w.id;
    if v_clave is not null and v_nombre is not null then
      begin
        v_txt := extensions.pgp_sym_decrypt(v_nombre, encode(v_clave, 'hex'));
      exception when others then
        v_txt := null;
      end;
      if v_txt is not null then
        return left(split_part(v_txt, ' ', 1), 40) || coalesce(' ' || upper(left(nullif(split_part(v_txt, ' ', 2), ''), 1)) || '.', '');
      end if;
    end if;
  end if;
  select r.rol into v_rol from core.rol_usuario r where r.user_id = p_user and r.tenant_id = p_tenant limit 1;
  return case v_rol when 'admin_tenant' then 'Administración' when 'supervisor' then 'Supervisión'
                    when 'dispatcher' then 'Coordinación' else 'Compañero' end;
end $$;

-- Ajustes del cliente con los valores por defecto si todavía no los ha guardado.
create table equipo.ajuste (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  chat_activo boolean not null default true,
  directos_activos boolean not null default true,
  retencion_canal_dias int check (retencion_canal_dias is null or retencion_canal_dias between 1 and 3650),
  retencion_directo_dias int check (retencion_directo_dias is null or retencion_directo_dias between 1 and 3650),
  no_purgar_fijados boolean not null default true,
  admin_modera_directos boolean not null default false,
  supervisor_modera boolean not null default true,
  max_menciones_todos int not null default 50 check (max_menciones_todos between 0 and 5000),
  editar_mensaje_min int not null default 15 check (editar_mensaje_min between 0 and 1440),
  avisos_por_correo boolean not null default false,
  actualizado_por uuid,
  actualizado_en timestamptz not null default now()
);

create function equipo.ajuste_de(p_tenant uuid) returns equipo.ajuste
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare a equipo.ajuste;
begin
  select * into a from equipo.ajuste x where x.tenant_id = p_tenant;
  if not found then
    a.tenant_id := p_tenant; a.chat_activo := true; a.directos_activos := true; a.no_purgar_fijados := true;
    a.admin_modera_directos := false; a.supervisor_modera := true; a.max_menciones_todos := 50; a.editar_mensaje_min := 15;
    a.avisos_por_correo := false;
  end if;
  return a;
end $$;

-- Difusión por Supabase Realtime (broadcast privado desde la base). Lleva solo identificadores, nunca texto. Si el proyecto
-- no tiene Realtime (pruebas) no hace nada; un fallo de la difusión jamás hace fallar la escritura.
create function equipo.difundir(p_topic text, p_evento text, p_payload jsonb) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then return; end if;
  execute 'select realtime.send($1, $2, $3, true)' using p_payload, p_evento, p_topic;
exception when others then
  null;
end $$;

create function equipo.avisar_usuario(p_user uuid, p_tipo text, p_id uuid default null) returns void
language sql security definer set search_path = pg_catalog, pg_temp
as $$
  select case when p_user is null then null else equipo.difundir('equipo:usuario:' || p_user::text, 'aviso', jsonb_build_object('tipo', p_tipo, 'id', p_id)) end
$$;

-- Usuario de cada ficha.
create function equipo.user_de(p_tenant uuid, p_worker uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select t.user_id from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker $$;

-- ---------------------------------------------------------------------------------------------
-- 1. Archivos (fotos y documentos) y firmas: solo inserción, con su huella
-- ---------------------------------------------------------------------------------------------

create table equipo.archivo (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  ambito text not null check (ambito in ('tarea', 'aviso', 'chat', 'formulario', 'plantilla')),
  entidad_id uuid not null,
  nombre text check (nombre is null or length(nombre) <= 120),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  bytes int not null check (bytes between 1 and 1500000),
  huella bytea not null check (octet_length(huella) = 32),
  datos bytea not null,
  creado_por uuid,
  creado_en timestamptz not null default clock_timestamp(),
  unique (tenant_id, id)
);
create index on equipo.archivo (tenant_id, ambito, entidad_id);

create table equipo.firma (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre_firmante text check (nombre_firmante is null or length(nombre_firmante) <= 120),
  huella bytea not null check (octet_length(huella) = 32),
  png bytea not null check (octet_length(png) between 67 and 120000),
  creado_por uuid,
  creado_en timestamptz not null default clock_timestamp(),
  unique (tenant_id, id)
);

-- Un archivo no se modifica; solo la retención lo borra, con la marca de sesión que pone esa función.
create function equipo.proteger_archivo() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'Los archivos del equipo no se modifican' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' and coalesce(current_setting('equipo.purga', true), '') <> 'on' then
    raise exception 'Los archivos del equipo solo los borra la retención' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger proteger before update or delete on equipo.archivo for each row execute function equipo.proteger_archivo();
create trigger proteger before update or delete on equipo.firma for each row execute function equipo.proteger_archivo();

create function equipo.b64_a_bytes(p text) returns bytea
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
begin
  return decode(regexp_replace(coalesce(p, ''), '\s', '', 'g'), 'base64');
exception when others then
  raise exception 'Archivo no válido (base64)' using errcode = '22023';
end $$;

-- Guarda un archivo que llega como {id, b64, nombre}. El tipo se decide por sus primeros bytes, no por lo que diga el cliente.
create function equipo.archivo_guardar(p_tenant uuid, p_user uuid, p_ambito text, p_entidad uuid, p_j jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_b bytea;
  v_mime text;
  v_id uuid;
  v_max int;
begin
  if p_j is null or jsonb_typeof(p_j) <> 'object' then return null; end if;
  v_b := equipo.b64_a_bytes(p_j ->> 'b64');
  v_mime := case
    when substr(v_b, 1, 3) = '\xffd8ff'::bytea then 'image/jpeg'
    when substr(v_b, 1, 8) = '\x89504e470d0a1a0a'::bytea then 'image/png'
    when substr(v_b, 1, 4) = '\x52494646'::bytea and substr(v_b, 9, 4) = '\x57454250'::bytea then 'image/webp'
    when substr(v_b, 1, 5) = '\x255044462d'::bytea then 'application/pdf'
    else null end;
  if v_mime is null then
    raise exception 'El archivo debe ser una foto JPEG, PNG o WebP, o un PDF' using errcode = '22023';
  end if;
  v_max := case when v_mime = 'application/pdf' then 1500000 else 900000 end;
  if octet_length(v_b) > v_max then
    raise exception 'El archivo es demasiado grande (fotos hasta 900 kB, PDF hasta 1,5 MB)' using errcode = '22023';
  end if;
  v_id := coalesce(nullif(p_j ->> 'id', '')::uuid, gen_random_uuid());
  insert into equipo.archivo (id, tenant_id, ambito, entidad_id, nombre, mime, bytes, huella, datos, creado_por)
  values (v_id, p_tenant, p_ambito, p_entidad, nullif(left(btrim(coalesce(p_j ->> 'nombre', '')), 120), ''), v_mime,
          octet_length(v_b), sha256(v_b), v_b, p_user)
  on conflict (id) do nothing;
  if not exists (select 1 from equipo.archivo f where f.id = v_id and f.tenant_id = p_tenant) then
    raise exception 'Identificador de archivo en uso' using errcode = '42501';
  end if;
  return v_id;
end $$;

create function equipo.firma_guardar(p_tenant uuid, p_user uuid, p_j jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_png bytea;
  v_id uuid;
begin
  if p_j is null or jsonb_typeof(p_j) <> 'object' then return null; end if;
  v_png := equipo.b64_a_bytes(p_j ->> 'png');
  if octet_length(v_png) < 67 or octet_length(v_png) > 120000 or substr(v_png, 1, 8) <> '\x89504e470d0a1a0a'::bytea then
    raise exception 'La firma debe ser una imagen PNG de hasta 120 kB' using errcode = '22023';
  end if;
  v_id := coalesce(nullif(p_j ->> 'id', '')::uuid, gen_random_uuid());
  insert into equipo.firma (id, tenant_id, nombre_firmante, huella, png, creado_por)
  values (v_id, p_tenant, nullif(left(btrim(coalesce(p_j ->> 'nombre', '')), 120), ''), sha256(v_png), v_png, p_user)
  on conflict (id) do nothing;
  if not exists (select 1 from equipo.firma f where f.id = v_id and f.tenant_id = p_tenant) then
    raise exception 'Identificador de firma en uso' using errcode = '42501';
  end if;
  return v_id;
end $$;

-- Lista de archivos de una llamada: [{id, b64, nombre}], hasta 8.
create function equipo.archivos_guardar(p_tenant uuid, p_user uuid, p_ambito text, p_entidad uuid, p_lista jsonb) returns uuid[]
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  e jsonb;
  v_ids uuid[] := '{}';
  v_id uuid;
begin
  if p_lista is null or jsonb_typeof(p_lista) <> 'array' then return v_ids; end if;
  if jsonb_array_length(p_lista) > 8 then
    raise exception 'Se admiten hasta 8 archivos por envío' using errcode = '22023';
  end if;
  for e in select * from jsonb_array_elements(p_lista) loop
    v_id := equipo.archivo_guardar(p_tenant, p_user, p_ambito, p_entidad, e);
    if v_id is not null then v_ids := v_ids || v_id; end if;
  end loop;
  return v_ids;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 2. Permisos de quien actúa
-- ---------------------------------------------------------------------------------------------

-- Quien asigna tareas y misiones: administrador con segundo factor, dispatcher o supervisor. El supervisor solo en sus sedes.
create function equipo.exigir_gestor_tareas(s l1.sesion, p_sede uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if p_sede is not null and not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if s.rol = 'admin_tenant' then
    if not s.mfa then raise exception 'El administrador necesita segundo factor' using errcode = '42501'; end if;
  elsif s.rol = 'dispatcher' then
    return;
  elsif s.rol = 'supervisor' then
    if p_sede is null or not coalesce(p_sede = any (s.sedes), false) then
      raise exception 'El supervisor solo gestiona las sedes que supervisa' using errcode = '42501';
    end if;
  else
    raise exception 'Solo quien gestiona puede hacer esto' using errcode = '42501';
  end if;
end $$;

-- Quien publica avisos y crea canales o formularios: administrador con segundo factor o supervisor de la sede.
create function equipo.exigir_publicar(s l1.sesion, p_sede uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if p_sede is not null and not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if s.rol = 'admin_tenant' then
    if not s.mfa then raise exception 'El administrador necesita segundo factor' using errcode = '42501'; end if;
  elsif s.rol = 'supervisor' then
    if p_sede is null or not coalesce(p_sede = any (s.sedes), false) then
      raise exception 'El supervisor solo publica para las sedes que supervisa' using errcode = '42501';
    end if;
  else
    raise exception 'Solo el administrador con segundo factor o un supervisor' using errcode = '42501';
  end if;
end $$;

-- Cualquier persona con rol de cliente puede participar (leer, acusar, chatear); el administrador, con segundo factor.
create function equipo.exigir_participante(s l1.sesion) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if s.rol = 'admin_tenant' and not s.mfa then
    raise exception 'El administrador necesita segundo factor' using errcode = '42501';
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 3. Destinatarios: personas, puestos, equipos, sedes, roles
-- ---------------------------------------------------------------------------------------------

-- Fichas que cubre un destino. Puesto = quien lo tiene entre sus competencias o tiene un turno de ese puesto de ayer a dentro de 14 días.
create function equipo.workers_de(p_tenant uuid, p_tipo text, p_ref uuid) returns setof uuid
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if p_tipo = 'persona' then
    return query select t.worker_ref from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_ref and t.estado <> 'baja';
  elsif p_tipo = 'sede' then
    return query select t.worker_ref from core.trabajador t where t.tenant_id = p_tenant and t.sede_id = p_ref and t.estado <> 'baja';
  elsif p_tipo = 'equipo' then
    return query select t.worker_ref from plan.equipo_miembro m
      join core.trabajador t on t.tenant_id = m.tenant_id and t.id = m.trabajador_id
     where m.tenant_id = p_tenant and m.equipo_id = p_ref and t.estado <> 'baja';
  elsif p_tipo = 'puesto' then
    return query select t.worker_ref from core.trabajador t where t.tenant_id = p_tenant and t.estado <> 'baja' and (
      exists (select 1 from horario.competencia c where c.tenant_id = p_tenant and c.worker_ref = t.worker_ref and c.puesto_id = p_ref)
      or exists (select 1 from l4.turnos_vigentes(p_tenant) v where v.worker_ref = t.worker_ref and v.puesto_id = p_ref
                    and v.inicio between now() - interval '1 day' and now() + interval '14 days'));
  elsif p_tipo = 'todos' then
    return query select t.worker_ref from core.trabajador t where t.tenant_id = p_tenant and t.estado <> 'baja';
  end if;
end $$;

-- Fichas de una lista de destinos [{tipo, ref}], comprobando que cada destino existe en el cliente.
create function equipo.resolver_destinos(p_tenant uuid, p_destinos jsonb) returns uuid[]
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  d jsonb;
  v_tipo text;
  v_ref uuid;
  v_res uuid[] := '{}';
  v_ok boolean;
begin
  if p_destinos is null or jsonb_typeof(p_destinos) <> 'array' then return v_res; end if;
  if jsonb_array_length(p_destinos) > 40 then raise exception 'Demasiados destinos' using errcode = '22023'; end if;
  for d in select * from jsonb_array_elements(p_destinos) loop
    v_tipo := d ->> 'tipo';
    v_ref := nullif(d ->> 'ref', '')::uuid;
    v_ok := case v_tipo
      when 'persona' then exists (select 1 from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = v_ref)
      when 'sede' then exists (select 1 from core.sede x where x.tenant_id = p_tenant and x.id = v_ref)
      when 'equipo' then exists (select 1 from plan.equipo x where x.tenant_id = p_tenant and x.id = v_ref)
      when 'puesto' then exists (select 1 from plan.puesto x where x.tenant_id = p_tenant and x.id = v_ref)
      when 'todos' then v_ref is null
      else false end;
    if not v_ok then
      raise exception 'Destino no válido o de otro cliente: %', coalesce(v_tipo, 'sin tipo') using errcode = '22023';
    end if;
    v_res := v_res || coalesce((select array_agg(w) from equipo.workers_de(p_tenant, v_tipo, v_ref) w), '{}');
  end loop;
  return coalesce((select array_agg(distinct x) from unnest(v_res) x), '{}');
end $$;

-- Usuarios (cuentas) que cubre un destino de aviso: como workers_de más los roles.
create function equipo.usuarios_de(p_tenant uuid, p_tipo text, p_ref uuid, p_rol text) returns setof uuid
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if p_tipo = 'rol' then
    return query select r.user_id from core.rol_usuario r where r.tenant_id = p_tenant and r.rol::text = p_rol and r.rol <> 'superadmin';
  elsif p_tipo = 'todos' then
    return query select r.user_id from core.rol_usuario r where r.tenant_id = p_tenant and r.rol <> 'superadmin';
  elsif p_tipo = 'sede' then
    return query select r.user_id from core.rol_usuario r where r.tenant_id = p_tenant and r.rol <> 'superadmin'
                  and (p_ref = any (r.sedes) or r.rol in ('admin_tenant', 'dispatcher'))
      union select t.user_id from core.trabajador t where t.tenant_id = p_tenant and t.sede_id = p_ref and t.user_id is not null and t.estado <> 'baja';
  else
    return query select t.user_id from equipo.workers_de(p_tenant, p_tipo, p_ref) w
      join core.trabajador t on t.tenant_id = p_tenant and t.worker_ref = w where t.user_id is not null;
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 4. Tareas y misiones
-- ---------------------------------------------------------------------------------------------

create function equipo.tz(p_tenant uuid, p_sede uuid) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select coalesce((select s.zona_horaria from core.sede s where s.tenant_id = p_tenant and s.id = p_sede), 'Europe/Madrid') $$;

-- Misión: agrupa tareas bajo un proyecto o cliente, con su avance y el seguimiento de un supervisor.
create table equipo.mision (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 120),
  descripcion text check (descripcion is null or length(descripcion) <= 2000),
  sede_id uuid,
  proyecto_id uuid,
  responsable_worker uuid,
  estado text not null default 'activa' check (estado in ('activa', 'pausada', 'cerrada', 'cancelada')),
  prioridad text not null default 'normal' check (prioridad in ('baja', 'normal', 'alta', 'urgente')),
  inicio date,
  fin_prevista date,
  color text not null default '#2455B8' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  creada_por uuid,
  creada_por_user uuid,
  creada_en timestamptz not null default now(),
  cerrada_en timestamptz,
  check (fin_prevista is null or inicio is null or fin_prevista >= inicio),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, proyecto_id) references horario.proyecto (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on equipo.mision (tenant_id, estado);

-- Notas de seguimiento de la misión: solo inserción.
create table equipo.mision_nota (
  id uuid primary key,
  tenant_id uuid not null,
  mision_id uuid not null,
  texto text not null check (length(btrim(texto)) between 1 and 1000),
  autor_user uuid not null,
  creada_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, mision_id) references equipo.mision (tenant_id, id) on delete cascade,
  unique (tenant_id, id)
);
create index on equipo.mision_nota (tenant_id, mision_id, creada_en);

-- Plantilla de tarea o lista de comprobación, propia o copiada de la biblioteca estándar por sector.
create table equipo.plantilla (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 100),
  sector text not null default 'general' check (sector in ('general', 'limpieza', 'mantenimiento', 'jardineria', 'piscinas', 'seguridad', 'oficinas', 'otro')),
  descripcion text check (descripcion is null or length(descripcion) <= 1000),
  tipo text not null default 'lista' check (tipo in ('tarea', 'lista')),
  prioridad text not null default 'normal' check (prioridad in ('baja', 'normal', 'alta', 'urgente')),
  foto_obligatoria boolean not null default false,
  nota_obligatoria boolean not null default false,
  firma text not null default 'no' check (firma in ('no', 'opcional', 'obligatoria')),
  duracion_min int check (duracion_min is null or duracion_min between 1 and 1440),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 60),
  activa boolean not null default true,
  origen text not null default 'propia' check (origen in ('propia', 'estandar')),
  codigo_estandar text check (codigo_estandar is null or codigo_estandar ~ '^[a-z0-9_]{3,60}$'),
  creada_en timestamptz not null default now(),
  actualizada_en timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, nombre)
);

-- Serie: tarea que se repite por calendario (cada día, semana o mes). Genera las tareas con equipo.generar_serie.
create table equipo.serie (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  titulo text not null check (length(btrim(titulo)) between 1 and 160),
  descripcion text check (descripcion is null or length(descripcion) <= 4000),
  tipo text not null default 'tarea' check (tipo in ('tarea', 'lista')),
  prioridad text not null default 'normal' check (prioridad in ('baja', 'normal', 'alta', 'urgente')),
  sede_id uuid,
  mision_id uuid,
  plantilla_id uuid,
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 60),
  destinos jsonb not null default '[]' check (jsonb_typeof(destinos) = 'array' and jsonb_array_length(destinos) <= 40),
  foto_obligatoria boolean not null default false,
  nota_obligatoria boolean not null default false,
  firma text not null default 'no' check (firma in ('no', 'opcional', 'obligatoria')),
  modo text not null default 'cada_uno' check (modo in ('cada_uno', 'cualquiera')),
  recurrencia text not null check (recurrencia in ('diaria', 'semanal', 'mensual')),
  cada int not null default 1 check (cada between 1 and 52),
  dias_semana int[] not null default '{}',
  dia_mes int check (dia_mes is null or dia_mes between 1 and 28),
  hora_limite time not null default '18:00',
  desde date not null,
  hasta date,
  activa boolean not null default true,
  creada_por uuid,
  creada_por_user uuid,
  creada_en timestamptz not null default now(),
  check (hasta is null or hasta >= desde),
  check ((recurrencia = 'semanal' and cardinality(dias_semana) between 1 and 7 and dias_semana <@ array[1, 2, 3, 4, 5, 6, 7])
      or (recurrencia = 'mensual' and dia_mes is not null) or recurrencia = 'diaria'),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, mision_id) references equipo.mision (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);

create table equipo.tarea (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  mision_id uuid,
  plantilla_id uuid,
  serie_id uuid,
  fecha_serie date,
  titulo text not null check (length(btrim(titulo)) between 1 and 160),
  descripcion text check (descripcion is null or length(descripcion) <= 4000),
  tipo text not null default 'tarea' check (tipo in ('tarea', 'lista')),
  prioridad text not null default 'normal' check (prioridad in ('baja', 'normal', 'alta', 'urgente')),
  sede_id uuid,
  comienza_en timestamptz,
  vence_en timestamptz,
  foto_obligatoria boolean not null default false,
  nota_obligatoria boolean not null default false,
  firma text not null default 'no' check (firma in ('no', 'opcional', 'obligatoria')),
  modo text not null default 'cada_uno' check (modo in ('cada_uno', 'cualquiera')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'hecha', 'rechazada')),
  turno_ref uuid,
  visita_id uuid,
  -- Repetición al completar (adaptada de Kanboard: factor, unidad, fecha base, estado y enlace padre e hijo).
  rep_modo text not null default 'ninguna' check (rep_modo in ('ninguna', 'al_completar')),
  rep_cada int check (rep_cada is null or rep_cada between 1 and 365),
  rep_unidad text check (rep_unidad is null or rep_unidad in ('dias', 'semanas', 'meses', 'anios')),
  rep_base text check (rep_base is null or rep_base in ('vencimiento', 'accion')),
  rep_hasta date,
  rep_estado text not null default 'ninguna' check (rep_estado in ('ninguna', 'pendiente', 'procesada')),
  rep_origen uuid,
  rep_siguiente uuid,
  verificada_en timestamptz,
  verificada_por uuid,
  creada_por uuid,
  creada_por_user uuid,
  creada_en timestamptz not null default now(),
  cerrada_en timestamptz,
  archivada_en timestamptz,
  check (comienza_en is null or vence_en is null or vence_en >= comienza_en),
  check ((serie_id is null) = (fecha_serie is null)),
  check (rep_modo = 'ninguna' or (rep_cada is not null and rep_unidad is not null and rep_base is not null)),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, mision_id) references equipo.mision (tenant_id, id) on delete restrict,
  foreign key (tenant_id, plantilla_id) references equipo.plantilla (tenant_id, id) on delete set null (plantilla_id),
  foreign key (tenant_id, serie_id) references equipo.serie (tenant_id, id) on delete restrict,
  foreign key (tenant_id, visita_id) references act.visita (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (serie_id, fecha_serie)
);
create index on equipo.tarea (tenant_id, estado, vence_en);
create index on equipo.tarea (tenant_id, mision_id);
create index on equipo.tarea (tenant_id, sede_id);

create table equipo.tarea_item (
  id uuid primary key,
  tenant_id uuid not null,
  tarea_id uuid not null,
  orden smallint not null,
  texto text not null check (length(btrim(texto)) between 1 and 200),
  obligatorio boolean not null default true,
  foto_obligatoria boolean not null default false,
  nota_obligatoria boolean not null default false,
  foreign key (tenant_id, tarea_id) references equipo.tarea (tenant_id, id) on delete cascade,
  unique (tenant_id, id)
);
create index on equipo.tarea_item (tenant_id, tarea_id, orden);

-- Lo que eligió quien asignó (para repetir la asignación con el equipo de ese momento).
create table equipo.tarea_destino (
  tenant_id uuid not null,
  tarea_id uuid not null,
  tipo text not null check (tipo in ('persona', 'puesto', 'equipo', 'sede', 'todos')),
  ref uuid,
  check ((tipo = 'todos') = (ref is null)),
  foreign key (tenant_id, tarea_id) references equipo.tarea (tenant_id, id) on delete cascade
);
create index on equipo.tarea_destino (tenant_id, tarea_id);

create table equipo.tarea_asignado (
  tenant_id uuid not null,
  tarea_id uuid not null,
  worker_ref uuid not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'hecha', 'rechazada')),
  iniciada_en timestamptz,
  terminada_en timestamptz,
  nota text check (nota is null or length(nota) <= 1000),
  rechazo_motivo text check (rechazo_motivo is null or length(rechazo_motivo) <= 500),
  firma_id uuid,
  verificada_en timestamptz,
  asignada_en timestamptz not null default now(),
  primary key (tarea_id, worker_ref),
  foreign key (tenant_id, tarea_id) references equipo.tarea (tenant_id, id) on delete cascade,
  foreign key (tenant_id, firma_id) references equipo.firma (tenant_id, id)
);
create index on equipo.tarea_asignado (tenant_id, worker_ref, estado);

create table equipo.tarea_item_estado (
  tenant_id uuid not null,
  tarea_id uuid not null,
  item_id uuid not null,
  worker_ref uuid not null,
  hecho boolean not null,
  nota text check (nota is null or length(nota) <= 500),
  hecho_en timestamptz not null default clock_timestamp(),
  primary key (tarea_id, item_id, worker_ref),
  foreign key (tenant_id, tarea_id) references equipo.tarea (tenant_id, id) on delete cascade,
  foreign key (tenant_id, item_id) references equipo.tarea_item (tenant_id, id) on delete cascade
);

-- Cada acción de la persona: solo inserción, con el identificador que generó el teléfono (clave de idempotencia).
create table equipo.tarea_evento (
  id uuid primary key,
  tenant_id uuid not null,
  tarea_id uuid not null,
  worker_ref uuid,
  tipo text not null check (tipo in ('iniciar', 'item', 'completar', 'rechazar', 'comentar', 'reabrir', 'verificar', 'reasignar')),
  item_id uuid,
  hecho boolean,
  nota text check (nota is null or length(nota) <= 1000),
  firma_id uuid,
  por_user uuid,
  hora_cliente timestamptz,
  creado_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, tarea_id) references equipo.tarea (tenant_id, id) on delete cascade,
  unique (tenant_id, id)
);
create index on equipo.tarea_evento (tenant_id, tarea_id, creado_en);

create table equipo.tarea_evento_archivo (
  tenant_id uuid not null,
  evento_id uuid not null,
  archivo_id uuid not null,
  item_id uuid,
  primary key (evento_id, archivo_id),
  foreign key (tenant_id, evento_id) references equipo.tarea_evento (tenant_id, id) on delete cascade,
  foreign key (tenant_id, archivo_id) references equipo.archivo (tenant_id, id)
);

create function equipo.solo_insercion() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  raise exception 'Este registro es de solo inserción' using errcode = '42501';
end $$;
create trigger solo_insercion before update on equipo.tarea_evento for each row execute function equipo.solo_insercion();
create trigger solo_insercion before update on equipo.mision_nota for each row execute function equipo.solo_insercion();

-- Quien gestiona una tarea o ve a quién se asignó.
create function equipo.gestiona_tarea(p_tarea uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select exists (select 1 from equipo.tarea t
                  where t.id = p_tarea and t.tenant_id = app.current_tenant_id()
                    and (app.current_rol() in ('admin_tenant', 'dispatcher')
                         or (app.current_rol() = 'supervisor' and (t.sede_id = any (app.current_sedes()) or t.creada_por_user = auth.uid()))))
$$;
create function equipo.soy_asignado(p_tarea uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select exists (select 1 from equipo.tarea_asignado a
                  where a.tarea_id = p_tarea and a.tenant_id = app.current_tenant_id() and a.worker_ref = any (equipo.mis_workers()))
$$;

-- Normaliza una lista de comprobación: textos de hasta 200 caracteres, hasta 60 puntos, con sus exigencias.
create function equipo.items_normalizar(p_items jsonb) returns jsonb
language plpgsql volatile set search_path = pg_catalog, pg_temp
as $$
declare
  e jsonb;
  v jsonb := '[]';
  t text;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then return v; end if;
  if jsonb_array_length(p_items) > 60 then raise exception 'Una lista admite hasta 60 puntos' using errcode = '22023'; end if;
  for e in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(e) = 'string' then e := jsonb_build_object('texto', e #>> '{}'); end if;
    t := left(btrim(coalesce(e ->> 'texto', '')), 200);
    continue when t = '';
    v := v || jsonb_build_array(jsonb_build_object(
      'texto', t,
      'obligatorio', coalesce((e ->> 'obligatorio')::boolean, true),
      'foto_obligatoria', coalesce((e ->> 'foto_obligatoria')::boolean, false),
      'nota_obligatoria', coalesce((e ->> 'nota_obligatoria')::boolean, false)));
  end loop;
  return v;
end $$;

-- Recalcula el estado general de una tarea a partir del de las personas asignadas.
create function equipo.recalcular_tarea(p_tenant uuid, p_tarea uuid) returns equipo.tarea
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t equipo.tarea;
  n int; n_hechas int; n_rech int; n_curso int;
  v_nuevo text;
begin
  select * into t from equipo.tarea x where x.tenant_id = p_tenant and x.id = p_tarea for update;
  select count(*), count(*) filter (where a.estado = 'hecha'), count(*) filter (where a.estado = 'rechazada'),
         count(*) filter (where a.estado = 'en_curso')
    into n, n_hechas, n_rech, n_curso
    from equipo.tarea_asignado a where a.tenant_id = p_tenant and a.tarea_id = p_tarea;
  v_nuevo := case
    when n = 0 then 'pendiente'
    when t.modo = 'cualquiera' and n_hechas > 0 then 'hecha'
    when n_rech = n then 'rechazada'
    when t.modo = 'cada_uno' and n_hechas > 0 and n_hechas + n_rech = n then 'hecha'
    when n_curso > 0 or n_hechas > 0 then 'en_curso'
    else 'pendiente' end;
  if v_nuevo is distinct from t.estado then
    update equipo.tarea set estado = v_nuevo, cerrada_en = case when v_nuevo = 'hecha' then clock_timestamp() else null end
     where tenant_id = p_tenant and id = p_tarea returning * into t;
  end if;
  return t;
end $$;

-- Siguiente vencimiento de una repetición (Kanboard: calculateRecurringTaskDueDate; los meses no se pasan de fin de mes).
create function equipo.siguiente_vencimiento(p_base timestamptz, p_cada int, p_unidad text, p_tz text) returns timestamptz
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select ((p_base at time zone p_tz) + case p_unidad
            when 'dias' then make_interval(days => p_cada)
            when 'semanas' then make_interval(days => 7 * p_cada)
            when 'meses' then make_interval(months => p_cada)
            else make_interval(years => p_cada) end) at time zone p_tz
$$;

-- Crea la tarea, sus puntos, sus destinos y sus asignaciones. La usan la API, las series y la repetición al completar.
create function equipo.insertar_tarea(p_tenant uuid, p_actor uuid, p_user uuid, d jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid := (d ->> 'id')::uuid;
  v_titulo text := left(btrim(coalesce(d ->> 'titulo', '')), 160);
  v_tipo text := coalesce(nullif(d ->> 'tipo', ''), 'tarea');
  v_items jsonb := equipo.items_normalizar(d -> 'items');
  v_sede uuid := nullif(d ->> 'sede_id', '')::uuid;
  v_mision uuid := nullif(d ->> 'mision_id', '')::uuid;
  v_plantilla uuid := nullif(d ->> 'plantilla_id', '')::uuid;
  v_turno uuid := nullif(d ->> 'turno_ref', '')::uuid;
  v_visita uuid := nullif(d ->> 'visita_id', '')::uuid;
  v_rep jsonb := coalesce(d -> 'repite', '{}'::jsonb);
  v_rep_modo text := coalesce(nullif(v_rep ->> 'modo', ''), 'ninguna');
  v_workers uuid[];
  e jsonb;
  w uuid;
  i int := 0;
begin
  if v_id is null then raise exception 'Falta el identificador de la tarea' using errcode = '22023'; end if;
  if length(v_titulo) = 0 then raise exception 'La tarea necesita un título' using errcode = '22023'; end if;
  if v_tipo = 'lista' and jsonb_array_length(v_items) = 0 then
    raise exception 'Una lista de comprobación necesita al menos un punto' using errcode = '22023';
  end if;
  if v_tipo = 'tarea' then v_items := '[]'; end if;
  if v_mision is not null and not exists (select 1 from equipo.mision m where m.tenant_id = p_tenant and m.id = v_mision and m.estado in ('activa', 'pausada')) then
    raise exception 'La misión no existe o está cerrada' using errcode = '42501';
  end if;
  if v_plantilla is not null and not exists (select 1 from equipo.plantilla x where x.tenant_id = p_tenant and x.id = v_plantilla) then
    raise exception 'La plantilla no existe en el cliente' using errcode = '42501';
  end if;
  if v_turno is not null and not exists (select 1 from l4.turnos_vigentes(p_tenant) v where v.turno_ref = v_turno) then
    raise exception 'El turno no existe o ya no está publicado' using errcode = '42501';
  end if;
  if v_visita is not null and not exists (select 1 from act.visita v where v.tenant_id = p_tenant and v.id = v_visita) then
    raise exception 'La visita no existe en el cliente' using errcode = '42501';
  end if;
  v_workers := equipo.resolver_destinos(p_tenant, d -> 'destinos');
  insert into equipo.tarea (id, tenant_id, mision_id, plantilla_id, serie_id, fecha_serie, titulo, descripcion, tipo, prioridad, sede_id,
      comienza_en, vence_en, foto_obligatoria, nota_obligatoria, firma, modo, turno_ref, visita_id,
      rep_modo, rep_cada, rep_unidad, rep_base, rep_hasta, rep_estado, rep_origen, creada_por, creada_por_user)
  values (v_id, p_tenant, v_mision, v_plantilla, nullif(d ->> 'serie_id', '')::uuid, nullif(d ->> 'fecha_serie', '')::date, v_titulo,
      nullif(left(btrim(coalesce(d ->> 'descripcion', '')), 4000), ''), v_tipo, coalesce(nullif(d ->> 'prioridad', ''), 'normal'), v_sede,
      nullif(d ->> 'comienza_en', '')::timestamptz, nullif(d ->> 'vence_en', '')::timestamptz,
      coalesce((d ->> 'foto_obligatoria')::boolean, false), coalesce((d ->> 'nota_obligatoria')::boolean, false),
      coalesce(nullif(d ->> 'firma', ''), 'no'), coalesce(nullif(d ->> 'modo', ''), 'cada_uno'), v_turno, v_visita,
      v_rep_modo, case when v_rep_modo = 'ninguna' then null else (v_rep ->> 'cada')::int end,
      case when v_rep_modo = 'ninguna' then null else v_rep ->> 'unidad' end,
      case when v_rep_modo = 'ninguna' then null else coalesce(nullif(v_rep ->> 'base', ''), 'vencimiento') end,
      nullif(v_rep ->> 'hasta', '')::date, case when v_rep_modo = 'ninguna' then 'ninguna' else 'pendiente' end,
      nullif(d ->> 'rep_origen', '')::uuid, p_actor, p_user);
  for e in select * from jsonb_array_elements(v_items) loop
    i := i + 1;
    insert into equipo.tarea_item (id, tenant_id, tarea_id, orden, texto, obligatorio, foto_obligatoria, nota_obligatoria)
    values (gen_random_uuid(), p_tenant, v_id, i, e ->> 'texto', (e ->> 'obligatorio')::boolean, (e ->> 'foto_obligatoria')::boolean, (e ->> 'nota_obligatoria')::boolean);
  end loop;
  if d ? 'destinos' and jsonb_typeof(d -> 'destinos') = 'array' then
    for e in select * from jsonb_array_elements(d -> 'destinos') loop
      insert into equipo.tarea_destino (tenant_id, tarea_id, tipo, ref) values (p_tenant, v_id, e ->> 'tipo', nullif(e ->> 'ref', '')::uuid);
    end loop;
  end if;
  foreach w in array v_workers loop
    insert into equipo.tarea_asignado (tenant_id, tarea_id, worker_ref) values (p_tenant, v_id, w) on conflict do nothing;
    perform equipo.avisar_usuario(equipo.user_de(p_tenant, w), 'tarea', v_id);
  end loop;
  return v_id;
end $$;

-- Repetición al completar: crea la siguiente tarea (una sola vez por tarea) con el equipo vigente en ese momento.
create function equipo.repetir_tarea(p_tenant uuid, p_tarea uuid) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t equipo.tarea;
  v_tz text;
  v_base timestamptz;
  v_sig timestamptz;
  v_dur interval;
  v_id uuid := gen_random_uuid();
  v_n int := 0;
begin
  select * into t from equipo.tarea x where x.tenant_id = p_tenant and x.id = p_tarea for update;
  if not found or t.rep_modo <> 'al_completar' or t.rep_estado <> 'pendiente' then return null; end if;
  v_tz := equipo.tz(p_tenant, t.sede_id);
  v_base := case when t.rep_base = 'vencimiento' and t.vence_en is not null then t.vence_en else clock_timestamp() end;
  v_sig := equipo.siguiente_vencimiento(v_base, t.rep_cada, t.rep_unidad, v_tz);
  -- Si se completó con retraso, la siguiente no nace ya vencida: se avanza hasta una fecha futura.
  while v_sig < clock_timestamp() and v_n < 400 loop
    v_sig := equipo.siguiente_vencimiento(v_sig, t.rep_cada, t.rep_unidad, v_tz);
    v_n := v_n + 1;
  end loop;
  if t.rep_hasta is not null and (v_sig at time zone v_tz)::date > t.rep_hasta then
    update equipo.tarea set rep_estado = 'procesada' where tenant_id = p_tenant and id = p_tarea;
    return null;
  end if;
  v_dur := case when t.comienza_en is not null and t.vence_en is not null then t.vence_en - t.comienza_en else null end;
  perform equipo.insertar_tarea(p_tenant, t.creada_por, t.creada_por_user, jsonb_build_object(
    'id', v_id, 'titulo', t.titulo, 'descripcion', t.descripcion, 'tipo', t.tipo, 'prioridad', t.prioridad, 'sede_id', t.sede_id,
    'mision_id', t.mision_id, 'plantilla_id', t.plantilla_id, 'vence_en', v_sig,
    'comienza_en', case when v_dur is null then null else v_sig - v_dur end,
    'foto_obligatoria', t.foto_obligatoria, 'nota_obligatoria', t.nota_obligatoria, 'firma', t.firma, 'modo', t.modo,
    'turno_ref', null, 'visita_id', null, 'rep_origen', t.id,
    'repite', jsonb_build_object('modo', 'al_completar', 'cada', t.rep_cada, 'unidad', t.rep_unidad, 'base', t.rep_base, 'hasta', t.rep_hasta),
    'items', coalesce((select jsonb_agg(jsonb_build_object('texto', i.texto, 'obligatorio', i.obligatorio, 'foto_obligatoria', i.foto_obligatoria,
                       'nota_obligatoria', i.nota_obligatoria) order by i.orden) from equipo.tarea_item i where i.tenant_id = p_tenant and i.tarea_id = p_tarea), '[]'),
    'destinos', coalesce((select jsonb_agg(jsonb_build_object('tipo', x.tipo, 'ref', x.ref)) from equipo.tarea_destino x where x.tenant_id = p_tenant and x.tarea_id = p_tarea), '[]')));
  update equipo.tarea set rep_estado = 'procesada', rep_siguiente = v_id where tenant_id = p_tenant and id = p_tarea;
  return v_id;
end $$;

-- Genera las tareas de una serie hasta una fecha (como act.generar_programacion: no repite una fecha ya generada).
create function equipo.generar_serie(p_serie equipo.serie, p_hasta date) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  d date;
  v_n int := 0;
  v_fin date := least(coalesce(p_serie.hasta, p_hasta), p_hasta);
  v_ok boolean;
  v_tz text := equipo.tz(p_serie.tenant_id, p_serie.sede_id);
begin
  if not p_serie.activa then return 0; end if;
  d := greatest(p_serie.desde, (now() at time zone v_tz)::date);
  while d <= v_fin loop
    v_ok := case p_serie.recurrencia
      when 'diaria' then ((d - p_serie.desde) % p_serie.cada) = 0
      when 'semanal' then extract(isodow from d)::int = any (p_serie.dias_semana)
                          and (((d - date_trunc('week', p_serie.desde::timestamp)::date) / 7) % p_serie.cada) = 0
      else extract(day from d)::int = p_serie.dia_mes and (((extract(year from d)::int * 12 + extract(month from d)::int)
                          - (extract(year from p_serie.desde)::int * 12 + extract(month from p_serie.desde)::int)) % p_serie.cada) = 0 end;
    if v_ok and not exists (select 1 from equipo.tarea t where t.serie_id = p_serie.id and t.fecha_serie = d) then
      perform equipo.insertar_tarea(p_serie.tenant_id, p_serie.creada_por, p_serie.creada_por_user, jsonb_build_object(
        'id', gen_random_uuid(), 'serie_id', p_serie.id, 'fecha_serie', d, 'titulo', p_serie.titulo, 'descripcion', p_serie.descripcion,
        'tipo', p_serie.tipo, 'prioridad', p_serie.prioridad, 'sede_id', p_serie.sede_id, 'mision_id', p_serie.mision_id,
        'plantilla_id', p_serie.plantilla_id, 'items', p_serie.items, 'destinos', p_serie.destinos,
        'foto_obligatoria', p_serie.foto_obligatoria, 'nota_obligatoria', p_serie.nota_obligatoria, 'firma', p_serie.firma, 'modo', p_serie.modo,
        'comienza_en', (d + time '00:00') at time zone v_tz, 'vence_en', (d + p_serie.hora_limite) at time zone v_tz));
      v_n := v_n + 1;
    end if;
    d := d + 1;
  end loop;
  return v_n;
end $$;

-- Biblioteca estándar por sector: puntos de partida editables, no una evaluación de riesgos (D-EQ-05).
create function equipo.plantillas_estandar() returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select $j$[
 {"codigo":"limpieza_aseos","nombre":"Limpieza y reposición de aseos","sector":"limpieza","tipo":"lista","prioridad":"normal","foto_obligatoria":true,"nota_obligatoria":false,"firma":"no","duracion_min":30,
  "descripcion":"Ronda de aseos con reposición de consumibles y foto del resultado.",
  "items":["Vaciar papeleras y cambiar bolsas","Limpiar y desinfectar inodoros y lavabos","Limpiar espejos y grifería","Fregar el suelo","Reponer papel, jabón y toallas","Comprobar que no hay fugas ni averías"]},
 {"codigo":"limpieza_cierre_oficina","nombre":"Cierre de oficina","sector":"oficinas","tipo":"lista","prioridad":"normal","foto_obligatoria":false,"nota_obligatoria":false,"firma":"no","duracion_min":15,
  "descripcion":"Comprobaciones al terminar la jornada en una oficina.",
  "items":["Apagar luces y equipos comunes","Cerrar ventanas","Vaciar papeleras de las zonas comunes","Activar la alarma","Cerrar con llave"]},
 {"codigo":"limpieza_cocina_comedor","nombre":"Limpieza de cocina y comedor","sector":"limpieza","tipo":"lista","prioridad":"normal","foto_obligatoria":true,"nota_obligatoria":false,"firma":"no","duracion_min":40,
  "descripcion":"Limpieza diaria de cocina y comedor con foto final.",
  "items":["Limpiar superficies y encimeras","Limpiar el interior del microondas y la nevera","Fregar el suelo","Vaciar y limpiar los cubos de basura","Reponer jabón y papel"]},
 {"codigo":"mant_extintores","nombre":"Revisión visual de extintores","sector":"mantenimiento","tipo":"lista","prioridad":"alta","foto_obligatoria":true,"nota_obligatoria":true,"firma":"opcional","duracion_min":20,
  "descripcion":"Revisión visual, sin manipular. Anotar en la nota cualquier anomalía.",
  "items":["El extintor está en su sitio y señalizado","El precinto y el pasador están intactos","El manómetro está en la zona verde","No hay golpes, corrosión ni fugas","La etiqueta de revisión está en vigor"]},
 {"codigo":"mant_emergencia","nombre":"Revisión de iluminación de emergencia","sector":"mantenimiento","tipo":"lista","prioridad":"alta","foto_obligatoria":false,"nota_obligatoria":true,"firma":"opcional","duracion_min":25,
  "descripcion":"Comprobación visual del estado de las luminarias de emergencia.",
  "items":["Todas las luminarias de emergencia tienen el piloto encendido","No hay luminarias rotas o tapadas","Las salidas están libres y señalizadas"]},
 {"codigo":"mant_preventivo_climatizacion","nombre":"Preventivo de climatización","sector":"mantenimiento","tipo":"lista","prioridad":"normal","foto_obligatoria":true,"nota_obligatoria":false,"firma":"opcional","duracion_min":45,
  "descripcion":"Revisión periódica de un equipo de climatización con foto del filtro.",
  "items":["Comprobar el estado del filtro y limpiarlo o avisar de su cambio","Comprobar que el desagüe no está obstruido","Comprobar ruidos o vibraciones anormales","Anotar la temperatura de impulsión"]},
 {"codigo":"jard_riego_setos","nombre":"Riego y recorte de setos","sector":"jardineria","tipo":"lista","prioridad":"normal","foto_obligatoria":true,"nota_obligatoria":false,"firma":"no","duracion_min":60,
  "descripcion":"Trabajo de jardín con foto del resultado.",
  "items":["Revisar el programador de riego","Regar las zonas indicadas","Recortar los setos","Recoger y retirar los restos de poda","Barrer los accesos"]},
 {"codigo":"jard_cesped","nombre":"Mantenimiento de césped","sector":"jardineria","tipo":"lista","prioridad":"normal","foto_obligatoria":true,"nota_obligatoria":false,"firma":"no","duracion_min":90,
  "descripcion":"Corte y repaso de bordes del césped.",
  "items":["Retirar objetos del césped antes de cortar","Cortar el césped","Repasar bordes y esquinas","Recoger los restos"]},
 {"codigo":"pisc_control_agua","nombre":"Control del agua de la piscina","sector":"piscinas","tipo":"lista","prioridad":"alta","foto_obligatoria":true,"nota_obligatoria":true,"firma":"opcional","duracion_min":30,
  "descripcion":"Registrar en la nota los valores medidos (pH, cloro, temperatura) y subir foto del kit de medición.",
  "items":["Medir el pH y anotarlo","Medir el cloro libre y anotarlo","Anotar la temperatura del agua","Comprobar el nivel del agua y los skimmers","Limpiar el cesto del skimmer"]},
 {"codigo":"pisc_limpieza_vaso","nombre":"Limpieza del vaso y entorno","sector":"piscinas","tipo":"lista","prioridad":"normal","foto_obligatoria":true,"nota_obligatoria":false,"firma":"no","duracion_min":45,
  "descripcion":"Limpieza del vaso, la playa y los accesos.",
  "items":["Pasar el limpiafondos","Cepillar paredes y línea de flotación","Limpiar la playa y las duchas","Comprobar la señalización y las escaleras"]},
 {"codigo":"seg_ronda_perimetro","nombre":"Ronda de perímetro","sector":"seguridad","tipo":"lista","prioridad":"alta","foto_obligatoria":false,"nota_obligatoria":true,"firma":"opcional","duracion_min":40,
  "descripcion":"Recorrido de comprobación del perímetro. Anotar cualquier incidencia.",
  "items":["Puertas y accesos cerrados","Vallado sin daños","Iluminación exterior funcionando","Sin vehículos ni personas no autorizadas","Cámaras operativas"]},
 {"codigo":"seg_apertura","nombre":"Apertura de instalaciones","sector":"seguridad","tipo":"lista","prioridad":"normal","foto_obligatoria":false,"nota_obligatoria":false,"firma":"no","duracion_min":15,
  "descripcion":"Comprobaciones antes de abrir al público.",
  "items":["Desactivar la alarma","Revisar que no hay signos de intrusión","Abrir los accesos","Encender la iluminación necesaria"]},
 {"codigo":"gen_relevo_turno","nombre":"Relevo de turno","sector":"general","tipo":"tarea","prioridad":"normal","foto_obligatoria":false,"nota_obligatoria":true,"firma":"opcional","duracion_min":10,
  "descripcion":"Dejar anotado lo pendiente y las novedades para quien entra.","items":[]},
 {"codigo":"gen_incidencia_foto","nombre":"Registrar una incidencia con foto","sector":"general","tipo":"tarea","prioridad":"alta","foto_obligatoria":true,"nota_obligatoria":true,"firma":"no","duracion_min":10,
  "descripcion":"Describir la incidencia en la nota y subir una foto.","items":[]}
]$j$::jsonb $$;

-- ---------------------------------------------------------------------------------------------
-- 5. API de tareas, plantillas, series y misiones
-- ---------------------------------------------------------------------------------------------

create function equipo.exigir_gestor(s l1.sesion) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if not ((s.rol = 'admin_tenant' and s.mfa) or s.rol in ('supervisor', 'dispatcher')) then
    raise exception 'Solo el administrador con segundo factor, un supervisor o el dispatcher' using errcode = '42501';
  end if;
end $$;

create function api.equipo_guardar_plantilla(p_datos jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := nullif(p_datos ->> 'id', '')::uuid;
  v_items jsonb := equipo.items_normalizar(p_datos -> 'items');
  v_tipo text := coalesce(nullif(p_datos ->> 'tipo', ''), 'lista');
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_gestor(s);
  if v_id is null then raise exception 'Falta el identificador de la plantilla' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_datos ->> 'nombre', ''))) = 0 then raise exception 'La plantilla necesita un nombre' using errcode = '22023'; end if;
  if v_tipo = 'lista' and jsonb_array_length(v_items) = 0 then raise exception 'Una lista necesita al menos un punto' using errcode = '22023'; end if;
  if v_tipo = 'tarea' then v_items := '[]'; end if;
  insert into equipo.plantilla (id, tenant_id, nombre, sector, descripcion, tipo, prioridad, foto_obligatoria, nota_obligatoria, firma, duracion_min, items, activa)
  values (v_id, s.tenant, btrim(p_datos ->> 'nombre'), coalesce(nullif(p_datos ->> 'sector', ''), 'general'), nullif(btrim(coalesce(p_datos ->> 'descripcion', '')), ''),
          v_tipo, coalesce(nullif(p_datos ->> 'prioridad', ''), 'normal'), coalesce((p_datos ->> 'foto_obligatoria')::boolean, false),
          coalesce((p_datos ->> 'nota_obligatoria')::boolean, false), coalesce(nullif(p_datos ->> 'firma', ''), 'no'),
          nullif(p_datos ->> 'duracion_min', '')::int, v_items, coalesce((p_datos ->> 'activa')::boolean, true))
  on conflict (id) do update set nombre = excluded.nombre, sector = excluded.sector, descripcion = excluded.descripcion, tipo = excluded.tipo,
     prioridad = excluded.prioridad, foto_obligatoria = excluded.foto_obligatoria, nota_obligatoria = excluded.nota_obligatoria,
     firma = excluded.firma, duracion_min = excluded.duracion_min, items = excluded.items, activa = excluded.activa, actualizada_en = now()
   where equipo.plantilla.tenant_id = s.tenant;
  if not exists (select 1 from equipo.plantilla x where x.id = v_id and x.tenant_id = s.tenant) then
    raise exception 'Identificador en uso' using errcode = '42501';
  end if;
  return v_id;
end $$;

create function api.equipo_plantillas_estandar() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform l1.sesion();
  return equipo.plantillas_estandar();
end $$;

-- Copia una plantilla estándar a la empresa (una vez por código: repetir devuelve la ya copiada).
create function api.equipo_importar_plantilla_estandar(p_codigo text) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  e jsonb;
  v_id uuid;
  v_nombre text;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_gestor(s);
  select x into e from jsonb_array_elements(equipo.plantillas_estandar()) x where x ->> 'codigo' = p_codigo;
  if e is null then raise exception 'No existe esa plantilla estándar' using errcode = '22023'; end if;
  select p.id into v_id from equipo.plantilla p where p.tenant_id = s.tenant and p.codigo_estandar = p_codigo;
  if v_id is not null then return v_id; end if;
  v_nombre := e ->> 'nombre';
  if exists (select 1 from equipo.plantilla p where p.tenant_id = s.tenant and p.nombre = v_nombre) then v_nombre := v_nombre || ' (estándar)'; end if;
  v_id := gen_random_uuid();
  insert into equipo.plantilla (id, tenant_id, nombre, sector, descripcion, tipo, prioridad, foto_obligatoria, nota_obligatoria, firma, duracion_min, items, origen, codigo_estandar)
  values (v_id, s.tenant, v_nombre, e ->> 'sector', e ->> 'descripcion', e ->> 'tipo', e ->> 'prioridad', (e ->> 'foto_obligatoria')::boolean,
          (e ->> 'nota_obligatoria')::boolean, e ->> 'firma', (e ->> 'duracion_min')::int, equipo.items_normalizar(e -> 'items'), 'estandar', p_codigo);
  return v_id;
end $$;

-- Valida a quién se asigna: el supervisor solo a personas de sus sedes.
create function equipo.exigir_destinos_en_ambito(s l1.sesion, p_workers uuid[]) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if s.rol = 'supervisor' and exists (
       select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = any (p_workers)
          and not coalesce(t.sede_id = any (s.sedes), false)) then
    raise exception 'El supervisor solo asigna a personas de las sedes que supervisa' using errcode = '42501';
  end if;
end $$;

create function api.equipo_crear_tarea(p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := nullif(p_datos ->> 'id', '')::uuid;
  v_sede uuid := nullif(p_datos ->> 'sede_id', '')::uuid;
  v_workers uuid[];
begin
  perform app.exigir_modulo('equipo');
  if v_id is null then raise exception 'Falta el identificador de la tarea' using errcode = '22023'; end if;
  perform equipo.exigir_gestor_tareas(s, v_sede);
  if exists (select 1 from equipo.tarea t where t.id = v_id) then
    if not exists (select 1 from equipo.tarea t where t.id = v_id and t.tenant_id = s.tenant) then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    return jsonb_build_object('id', v_id, 'repetido', true);
  end if;
  v_workers := equipo.resolver_destinos(s.tenant, p_datos -> 'destinos');
  perform equipo.exigir_destinos_en_ambito(s, v_workers);
  perform equipo.insertar_tarea(s.tenant, s.actor, s.usuario, p_datos - 'serie_id' - 'fecha_serie' - 'rep_origen');
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'equipo.tarea_creada', 'equipo.tarea', null,
    jsonb_build_object('tarea', v_id, 'asignados', cardinality(v_workers))::text);
  return jsonb_build_object('id', v_id, 'asignados', cardinality(v_workers));
end $$;

create function api.equipo_editar_tarea(p_tarea uuid, p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t equipo.tarea;
begin
  perform app.exigir_modulo('equipo');
  select * into t from equipo.tarea x where x.tenant_id = s.tenant and x.id = p_tarea for update;
  if not found then raise exception 'La tarea no existe' using errcode = '42501'; end if;
  perform equipo.exigir_gestor_tareas(s, t.sede_id);
  if t.archivada_en is not null then raise exception 'La tarea está archivada' using errcode = '22023'; end if;
  if p_datos ? 'titulo' and length(btrim(coalesce(p_datos ->> 'titulo', ''))) = 0 then raise exception 'La tarea necesita un título' using errcode = '22023'; end if;
  update equipo.tarea set
    titulo = coalesce(left(btrim(nullif(p_datos ->> 'titulo', '')), 160), titulo),
    descripcion = case when p_datos ? 'descripcion' then nullif(left(btrim(coalesce(p_datos ->> 'descripcion', '')), 4000), '') else descripcion end,
    prioridad = coalesce(nullif(p_datos ->> 'prioridad', ''), prioridad),
    comienza_en = case when p_datos ? 'comienza_en' then nullif(p_datos ->> 'comienza_en', '')::timestamptz else comienza_en end,
    vence_en = case when p_datos ? 'vence_en' then nullif(p_datos ->> 'vence_en', '')::timestamptz else vence_en end,
    foto_obligatoria = coalesce((p_datos ->> 'foto_obligatoria')::boolean, foto_obligatoria),
    nota_obligatoria = coalesce((p_datos ->> 'nota_obligatoria')::boolean, nota_obligatoria),
    firma = coalesce(nullif(p_datos ->> 'firma', ''), firma),
    mision_id = case when p_datos ? 'mision_id' then nullif(p_datos ->> 'mision_id', '')::uuid else mision_id end
   where tenant_id = s.tenant and id = p_tarea;
  perform equipo.avisar_usuario(equipo.user_de(s.tenant, a.worker_ref), 'tarea', p_tarea) from equipo.tarea_asignado a where a.tenant_id = s.tenant and a.tarea_id = p_tarea;
  return jsonb_build_object('id', p_tarea);
end $$;

-- Cambia a quién se asigna: quien ya empezó o terminó se queda; quien no ha empezado y ya no está en los destinos sale.
create function api.equipo_reasignar_tarea(p_tarea uuid, p_destinos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t equipo.tarea;
  v_workers uuid[];
  e jsonb;
  w uuid;
  v_nuevos int := 0;
  v_quitados int;
begin
  perform app.exigir_modulo('equipo');
  select * into t from equipo.tarea x where x.tenant_id = s.tenant and x.id = p_tarea for update;
  if not found then raise exception 'La tarea no existe' using errcode = '42501'; end if;
  perform equipo.exigir_gestor_tareas(s, t.sede_id);
  v_workers := equipo.resolver_destinos(s.tenant, p_destinos);
  perform equipo.exigir_destinos_en_ambito(s, v_workers);
  delete from equipo.tarea_destino where tenant_id = s.tenant and tarea_id = p_tarea;
  for e in select * from jsonb_array_elements(coalesce(p_destinos, '[]')) loop
    insert into equipo.tarea_destino (tenant_id, tarea_id, tipo, ref) values (s.tenant, p_tarea, e ->> 'tipo', nullif(e ->> 'ref', '')::uuid);
  end loop;
  with quitados as (
    delete from equipo.tarea_asignado a where a.tenant_id = s.tenant and a.tarea_id = p_tarea and a.estado = 'pendiente'
       and not (a.worker_ref = any (v_workers)) returning 1)
  select count(*) into v_quitados from quitados;
  foreach w in array v_workers loop
    insert into equipo.tarea_asignado (tenant_id, tarea_id, worker_ref) values (s.tenant, p_tarea, w) on conflict do nothing;
    if found then
      v_nuevos := v_nuevos + 1;
      perform equipo.avisar_usuario(equipo.user_de(s.tenant, w), 'tarea', p_tarea);
    end if;
  end loop;
  insert into equipo.tarea_evento (id, tenant_id, tarea_id, tipo, nota, por_user) values (gen_random_uuid(), s.tenant, p_tarea, 'reasignar',
    format('+%s -%s', v_nuevos, v_quitados), s.usuario);
  perform equipo.recalcular_tarea(s.tenant, p_tarea);
  return jsonb_build_object('nuevos', v_nuevos, 'quitados', v_quitados);
end $$;

create function api.equipo_archivar_tarea(p_tarea uuid, p_archivar boolean default true) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t equipo.tarea;
begin
  perform app.exigir_modulo('equipo');
  select * into t from equipo.tarea x where x.tenant_id = s.tenant and x.id = p_tarea;
  if not found then raise exception 'La tarea no existe' using errcode = '42501'; end if;
  perform equipo.exigir_gestor_tareas(s, t.sede_id);
  update equipo.tarea set archivada_en = case when coalesce(p_archivar, true) then clock_timestamp() else null end where tenant_id = s.tenant and id = p_tarea;
  return true;
end $$;

-- Evento idempotente: devuelve verdadero si es nuevo y falso si ya estaba (misma tarea y mismo cliente).
create function equipo.registrar_evento(p_tenant uuid, p_evento uuid, p_tarea uuid, p_worker uuid, p_tipo text, p_item uuid, p_hecho boolean,
                                        p_nota text, p_firma uuid, p_user uuid, p_hora timestamptz) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare v_n int;
begin
  if p_evento is null then raise exception 'Falta el identificador del envío' using errcode = '22023'; end if;
  insert into equipo.tarea_evento (id, tenant_id, tarea_id, worker_ref, tipo, item_id, hecho, nota, firma_id, por_user, hora_cliente)
  values (p_evento, p_tenant, p_tarea, p_worker, p_tipo, p_item, p_hecho, nullif(left(btrim(coalesce(p_nota, '')), 1000), ''), p_firma, p_user, p_hora)
  on conflict (id) do nothing;
  get diagnostics v_n = row_count;
  if v_n = 1 then return true; end if;
  if not exists (select 1 from equipo.tarea_evento e where e.id = p_evento and e.tenant_id = p_tenant and e.tarea_id = p_tarea) then
    raise exception 'Identificador en uso' using errcode = '42501';
  end if;
  return false;
end $$;

-- Ficha de quien llama que tiene asignada la tarea.
create function equipo.mi_ficha_en(s l1.sesion, p_tarea uuid) returns uuid
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare w uuid;
begin
  select a.worker_ref into w from equipo.tarea_asignado a
    join core.trabajador t on t.tenant_id = a.tenant_id and t.worker_ref = a.worker_ref
   where a.tenant_id = s.tenant and a.tarea_id = p_tarea and t.user_id = s.usuario limit 1;
  if w is null then raise exception 'Esta tarea no está asignada a ti' using errcode = '42501'; end if;
  return w;
end $$;

create function equipo.estado_tarea_json(p_tenant uuid, p_tarea uuid, p_worker uuid, p_repetido boolean) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select jsonb_build_object('estado', a.estado, 'estado_tarea', t.estado, 'repetido', p_repetido)
    from equipo.tarea t join equipo.tarea_asignado a on a.tarea_id = t.id and a.worker_ref = p_worker
   where t.tenant_id = p_tenant and t.id = p_tarea
$$;

-- Carga y bloqueo de la asignación de quien llama, comprobando que se puede tocar.
create function equipo.asignacion_abierta(s l1.sesion, p_tarea uuid, p_permitir_hecha boolean) returns equipo.tarea_asignado
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w uuid := equipo.mi_ficha_en(s, p_tarea);
  a equipo.tarea_asignado;
  t equipo.tarea;
begin
  select * into t from equipo.tarea x where x.tenant_id = s.tenant and x.id = p_tarea;
  if t.archivada_en is not null then raise exception 'La tarea está archivada' using errcode = '22023'; end if;
  select * into a from equipo.tarea_asignado x where x.tenant_id = s.tenant and x.tarea_id = p_tarea and x.worker_ref = w for update;
  if a.estado = 'rechazada' then raise exception 'Rechazaste esta tarea: pide a tu responsable que la reabra' using errcode = '22023'; end if;
  if a.estado = 'hecha' and not p_permitir_hecha then raise exception 'La tarea ya está hecha' using errcode = '22023'; end if;
  return a;
end $$;

create function api.equipo_tarea_iniciar(p_evento uuid, p_tarea uuid, p_hora_cliente timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a equipo.tarea_asignado;
  v_nuevo boolean;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  a := equipo.asignacion_abierta(s, p_tarea, true);
  v_nuevo := equipo.registrar_evento(s.tenant, p_evento, p_tarea, a.worker_ref, 'iniciar', null, null, null, null, s.usuario, p_hora_cliente);
  if v_nuevo and a.estado = 'pendiente' then
    update equipo.tarea_asignado set estado = 'en_curso', iniciada_en = clock_timestamp() where tarea_id = p_tarea and worker_ref = a.worker_ref;
    perform equipo.recalcular_tarea(s.tenant, p_tarea);
  end if;
  return equipo.estado_tarea_json(s.tenant, p_tarea, a.worker_ref, not v_nuevo);
end $$;

create function api.equipo_tarea_item(p_evento uuid, p_tarea uuid, p_item uuid, p_hecho boolean, p_nota text default null,
                                      p_fotos jsonb default '[]', p_hora_cliente timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a equipo.tarea_asignado;
  i equipo.tarea_item;
  v_nuevo boolean;
  v_ids uuid[];
  v_fotos int;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  a := equipo.asignacion_abierta(s, p_tarea, false);
  select * into i from equipo.tarea_item x where x.tenant_id = s.tenant and x.tarea_id = p_tarea and x.id = p_item;
  if not found then raise exception 'El punto no es de esta tarea' using errcode = '22023'; end if;
  if coalesce(p_hecho, false) then
    v_fotos := coalesce(jsonb_array_length(p_fotos), 0) + (select count(*) from equipo.tarea_evento_archivo ea
        join equipo.tarea_evento e on e.id = ea.evento_id where e.tarea_id = p_tarea and e.worker_ref = a.worker_ref and ea.item_id = p_item);
    if i.foto_obligatoria and v_fotos = 0 then raise exception 'Este punto exige una foto' using errcode = '22023'; end if;
    if i.nota_obligatoria and length(btrim(coalesce(p_nota, ''))) = 0
       and not exists (select 1 from equipo.tarea_item_estado z where z.tarea_id = p_tarea and z.item_id = p_item and z.worker_ref = a.worker_ref and z.nota is not null) then
      raise exception 'Este punto exige una nota' using errcode = '22023';
    end if;
  end if;
  v_nuevo := equipo.registrar_evento(s.tenant, p_evento, p_tarea, a.worker_ref, 'item', p_item, p_hecho, p_nota, null, s.usuario, p_hora_cliente);
  if v_nuevo then
    v_ids := equipo.archivos_guardar(s.tenant, s.usuario, 'tarea', p_tarea, p_fotos);
    insert into equipo.tarea_evento_archivo (tenant_id, evento_id, archivo_id, item_id) select s.tenant, p_evento, x, p_item from unnest(v_ids) x;
    insert into equipo.tarea_item_estado (tenant_id, tarea_id, item_id, worker_ref, hecho, nota)
    values (s.tenant, p_tarea, p_item, a.worker_ref, coalesce(p_hecho, false), nullif(left(btrim(coalesce(p_nota, '')), 500), ''))
    on conflict (tarea_id, item_id, worker_ref) do update set hecho = excluded.hecho, hecho_en = clock_timestamp(),
        nota = coalesce(excluded.nota, equipo.tarea_item_estado.nota);
    if a.estado = 'pendiente' then
      update equipo.tarea_asignado set estado = 'en_curso', iniciada_en = clock_timestamp() where tarea_id = p_tarea and worker_ref = a.worker_ref;
      perform equipo.recalcular_tarea(s.tenant, p_tarea);
    end if;
  end if;
  return equipo.estado_tarea_json(s.tenant, p_tarea, a.worker_ref, not v_nuevo);
end $$;

create function api.equipo_tarea_completar(p_evento uuid, p_tarea uuid, p_nota text default null, p_fotos jsonb default '[]',
                                           p_firma jsonb default null, p_hora_cliente timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a equipo.tarea_asignado;
  t equipo.tarea;
  v_nuevo boolean;
  v_ids uuid[];
  v_firma uuid;
  v_fotos int;
  v_falta int;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  a := equipo.asignacion_abierta(s, p_tarea, true);
  select * into t from equipo.tarea x where x.tenant_id = s.tenant and x.id = p_tarea;
  if a.estado = 'hecha' then
    return equipo.estado_tarea_json(s.tenant, p_tarea, a.worker_ref, true);
  end if;
  select count(*) into v_falta from equipo.tarea_item i
   where i.tenant_id = s.tenant and i.tarea_id = p_tarea and i.obligatorio
     and not exists (select 1 from equipo.tarea_item_estado z where z.tarea_id = p_tarea and z.item_id = i.id and z.worker_ref = a.worker_ref and z.hecho);
  if v_falta > 0 then raise exception 'Faltan % puntos obligatorios de la lista', v_falta using errcode = '22023'; end if;
  if t.nota_obligatoria and length(btrim(coalesce(p_nota, ''))) = 0 and a.nota is null then
    raise exception 'La tarea exige una nota' using errcode = '22023';
  end if;
  v_fotos := coalesce(jsonb_array_length(p_fotos), 0) + (select count(*) from equipo.tarea_evento_archivo ea
      join equipo.tarea_evento e on e.id = ea.evento_id where e.tarea_id = p_tarea and e.worker_ref = a.worker_ref);
  if t.foto_obligatoria and v_fotos = 0 then raise exception 'La tarea exige al menos una foto' using errcode = '22023'; end if;
  if t.firma = 'obligatoria' and p_firma is null and a.firma_id is null then raise exception 'La tarea exige tu firma' using errcode = '22023'; end if;
  v_firma := equipo.firma_guardar(s.tenant, s.usuario, p_firma);
  v_nuevo := equipo.registrar_evento(s.tenant, p_evento, p_tarea, a.worker_ref, 'completar', null, true, p_nota, v_firma, s.usuario, p_hora_cliente);
  if v_nuevo then
    v_ids := equipo.archivos_guardar(s.tenant, s.usuario, 'tarea', p_tarea, p_fotos);
    insert into equipo.tarea_evento_archivo (tenant_id, evento_id, archivo_id) select s.tenant, p_evento, x from unnest(v_ids) x;
    update equipo.tarea_asignado set estado = 'hecha', terminada_en = clock_timestamp(), iniciada_en = coalesce(iniciada_en, clock_timestamp()),
           nota = coalesce(nullif(left(btrim(coalesce(p_nota, '')), 1000), ''), nota), firma_id = coalesce(v_firma, firma_id)
     where tarea_id = p_tarea and worker_ref = a.worker_ref;
    t := equipo.recalcular_tarea(s.tenant, p_tarea);
    if t.estado = 'hecha' then
      perform equipo.repetir_tarea(s.tenant, p_tarea);
      perform equipo.avisar_usuario(t.creada_por_user, 'tarea', p_tarea);
    end if;
  end if;
  return equipo.estado_tarea_json(s.tenant, p_tarea, a.worker_ref, not v_nuevo);
end $$;

create function api.equipo_tarea_rechazar(p_evento uuid, p_tarea uuid, p_motivo text, p_hora_cliente timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a equipo.tarea_asignado;
  t equipo.tarea;
  v_nuevo boolean;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  a := equipo.asignacion_abierta(s, p_tarea, false);
  if length(btrim(coalesce(p_motivo, ''))) < 3 then raise exception 'Explica brevemente por qué la rechazas' using errcode = '22023'; end if;
  v_nuevo := equipo.registrar_evento(s.tenant, p_evento, p_tarea, a.worker_ref, 'rechazar', null, null, p_motivo, null, s.usuario, p_hora_cliente);
  if v_nuevo then
    update equipo.tarea_asignado set estado = 'rechazada', terminada_en = clock_timestamp(), rechazo_motivo = left(btrim(p_motivo), 500)
     where tarea_id = p_tarea and worker_ref = a.worker_ref;
    t := equipo.recalcular_tarea(s.tenant, p_tarea);
    perform equipo.avisar_usuario(t.creada_por_user, 'tarea', p_tarea);
  end if;
  return equipo.estado_tarea_json(s.tenant, p_tarea, a.worker_ref, not v_nuevo);
end $$;

create function api.equipo_tarea_comentar(p_evento uuid, p_tarea uuid, p_texto text, p_hora_cliente timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t equipo.tarea;
  v_nuevo boolean;
  v_worker uuid;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  select * into t from equipo.tarea x where x.tenant_id = s.tenant and x.id = p_tarea;
  if not found then raise exception 'La tarea no existe' using errcode = '42501'; end if;
  if equipo.gestiona_tarea(p_tarea) then v_worker := null;
  else v_worker := equipo.mi_ficha_en(s, p_tarea); end if;
  if length(btrim(coalesce(p_texto, ''))) = 0 then raise exception 'El comentario está vacío' using errcode = '22023'; end if;
  v_nuevo := equipo.registrar_evento(s.tenant, p_evento, p_tarea, v_worker, 'comentar', null, null, p_texto, null, s.usuario, p_hora_cliente);
  return jsonb_build_object('repetido', not v_nuevo);
end $$;

create function api.equipo_tarea_verificar(p_tarea uuid, p_worker uuid, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t equipo.tarea;
begin
  perform app.exigir_modulo('equipo');
  select * into t from equipo.tarea x where x.tenant_id = s.tenant and x.id = p_tarea;
  if not found then raise exception 'La tarea no existe' using errcode = '42501'; end if;
  perform equipo.exigir_gestor_tareas(s, t.sede_id);
  update equipo.tarea_asignado set verificada_en = clock_timestamp() where tenant_id = s.tenant and tarea_id = p_tarea and worker_ref = p_worker and estado = 'hecha';
  if not found then raise exception 'Esa persona no tiene la tarea hecha' using errcode = '22023'; end if;
  insert into equipo.tarea_evento (id, tenant_id, tarea_id, worker_ref, tipo, nota, por_user) values (gen_random_uuid(), s.tenant, p_tarea, p_worker, 'verificar', nullif(left(btrim(coalesce(p_nota, '')), 1000), ''), s.usuario);
  if not exists (select 1 from equipo.tarea_asignado a where a.tenant_id = s.tenant and a.tarea_id = p_tarea and a.estado = 'hecha' and a.verificada_en is null) then
    update equipo.tarea set verificada_en = clock_timestamp(), verificada_por = s.actor where tenant_id = s.tenant and id = p_tarea;
  end if;
  perform equipo.avisar_usuario(equipo.user_de(s.tenant, p_worker), 'tarea', p_tarea);
  return jsonb_build_object('verificada', true);
end $$;

create function api.equipo_tarea_reabrir(p_tarea uuid, p_worker uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t equipo.tarea;
begin
  perform app.exigir_modulo('equipo');
  select * into t from equipo.tarea x where x.tenant_id = s.tenant and x.id = p_tarea for update;
  if not found then raise exception 'La tarea no existe' using errcode = '42501'; end if;
  perform equipo.exigir_gestor_tareas(s, t.sede_id);
  if length(btrim(coalesce(p_motivo, ''))) < 3 then raise exception 'Indica el motivo de la reapertura' using errcode = '22023'; end if;
  update equipo.tarea_asignado set estado = 'pendiente', terminada_en = null, verificada_en = null, rechazo_motivo = null
   where tenant_id = s.tenant and tarea_id = p_tarea and worker_ref = p_worker and estado in ('hecha', 'rechazada');
  if not found then raise exception 'Esa persona no tiene la tarea hecha ni rechazada' using errcode = '22023'; end if;
  insert into equipo.tarea_evento (id, tenant_id, tarea_id, worker_ref, tipo, nota, por_user) values (gen_random_uuid(), s.tenant, p_tarea, p_worker, 'reabrir', left(btrim(p_motivo), 500), s.usuario);
  update equipo.tarea set verificada_en = null where tenant_id = s.tenant and id = p_tarea;
  t := equipo.recalcular_tarea(s.tenant, p_tarea);
  perform equipo.avisar_usuario(equipo.user_de(s.tenant, p_worker), 'tarea', p_tarea);
  return jsonb_build_object('estado_tarea', t.estado);
end $$;

-- Series por calendario.
create function api.equipo_guardar_serie(p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := nullif(p_datos ->> 'id', '')::uuid;
  v_sede uuid := nullif(p_datos ->> 'sede_id', '')::uuid;
  v_items jsonb := equipo.items_normalizar(p_datos -> 'items');
  v_workers uuid[];
  r equipo.serie;
begin
  perform app.exigir_modulo('equipo');
  if v_id is null then raise exception 'Falta el identificador de la serie' using errcode = '22023'; end if;
  perform equipo.exigir_gestor_tareas(s, v_sede);
  if length(btrim(coalesce(p_datos ->> 'titulo', ''))) = 0 then raise exception 'La serie necesita un título' using errcode = '22023'; end if;
  v_workers := equipo.resolver_destinos(s.tenant, p_datos -> 'destinos');
  perform equipo.exigir_destinos_en_ambito(s, v_workers);
  if coalesce(nullif(p_datos ->> 'tipo', ''), 'tarea') = 'tarea' then v_items := '[]'; end if;
  insert into equipo.serie (id, tenant_id, titulo, descripcion, tipo, prioridad, sede_id, mision_id, plantilla_id, items, destinos, foto_obligatoria,
      nota_obligatoria, firma, modo, recurrencia, cada, dias_semana, dia_mes, hora_limite, desde, hasta, activa, creada_por, creada_por_user)
  values (v_id, s.tenant, left(btrim(p_datos ->> 'titulo'), 160), nullif(btrim(coalesce(p_datos ->> 'descripcion', '')), ''), coalesce(nullif(p_datos ->> 'tipo', ''), 'tarea'),
      coalesce(nullif(p_datos ->> 'prioridad', ''), 'normal'), v_sede, nullif(p_datos ->> 'mision_id', '')::uuid, nullif(p_datos ->> 'plantilla_id', '')::uuid,
      v_items, coalesce(p_datos -> 'destinos', '[]'), coalesce((p_datos ->> 'foto_obligatoria')::boolean, false), coalesce((p_datos ->> 'nota_obligatoria')::boolean, false),
      coalesce(nullif(p_datos ->> 'firma', ''), 'no'), coalesce(nullif(p_datos ->> 'modo', ''), 'cada_uno'), p_datos ->> 'recurrencia',
      coalesce(nullif(p_datos ->> 'cada', '')::int, 1), coalesce((select array_agg(x::int) from jsonb_array_elements_text(coalesce(p_datos -> 'dias_semana', '[]')) x), '{}'),
      nullif(p_datos ->> 'dia_mes', '')::int, coalesce(nullif(p_datos ->> 'hora_limite', '')::time, '18:00'), (p_datos ->> 'desde')::date,
      nullif(p_datos ->> 'hasta', '')::date, coalesce((p_datos ->> 'activa')::boolean, true), s.actor, s.usuario)
  on conflict (id) do update set titulo = excluded.titulo, descripcion = excluded.descripcion, prioridad = excluded.prioridad, items = excluded.items,
      destinos = excluded.destinos, foto_obligatoria = excluded.foto_obligatoria, nota_obligatoria = excluded.nota_obligatoria, firma = excluded.firma,
      hora_limite = excluded.hora_limite, hasta = excluded.hasta, activa = excluded.activa
   where equipo.serie.tenant_id = s.tenant;
  select * into r from equipo.serie x where x.id = v_id and x.tenant_id = s.tenant;
  if not found then raise exception 'Identificador en uso' using errcode = '42501'; end if;
  return jsonb_build_object('id', v_id, 'tareas_nuevas', equipo.generar_serie(r, (now() at time zone equipo.tz(s.tenant, r.sede_id))::date + 14));
end $$;

create function api.equipo_generar_series(p_hasta date default null) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r equipo.serie;
  v_n int := 0;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_gestor(s);
  for r in select * from equipo.serie x where x.tenant_id = s.tenant and x.activa loop
    if s.rol = 'supervisor' and not coalesce(r.sede_id = any (s.sedes), false) then continue; end if;
    v_n := v_n + equipo.generar_serie(r, least(coalesce(p_hasta, current_date + 14), current_date + 90));
  end loop;
  return v_n;
end $$;

-- Misiones.
create function api.equipo_guardar_mision(p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := nullif(p_datos ->> 'id', '')::uuid;
  v_sede uuid := nullif(p_datos ->> 'sede_id', '')::uuid;
begin
  perform app.exigir_modulo('equipo');
  if v_id is null then raise exception 'Falta el identificador de la misión' using errcode = '22023'; end if;
  perform equipo.exigir_gestor_tareas(s, v_sede);
  if length(btrim(coalesce(p_datos ->> 'nombre', ''))) = 0 then raise exception 'La misión necesita un nombre' using errcode = '22023'; end if;
  if nullif(p_datos ->> 'proyecto_id', '') is not null and not exists (
       select 1 from horario.proyecto x where x.tenant_id = s.tenant and x.id = (p_datos ->> 'proyecto_id')::uuid) then
    raise exception 'El proyecto no existe en el cliente' using errcode = '42501';
  end if;
  if nullif(p_datos ->> 'responsable_worker', '') is not null and not exists (
       select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = (p_datos ->> 'responsable_worker')::uuid) then
    raise exception 'El responsable no es de este cliente' using errcode = '42501';
  end if;
  insert into equipo.mision (id, tenant_id, nombre, descripcion, sede_id, proyecto_id, responsable_worker, prioridad, inicio, fin_prevista, color, creada_por, creada_por_user)
  values (v_id, s.tenant, left(btrim(p_datos ->> 'nombre'), 120), nullif(btrim(coalesce(p_datos ->> 'descripcion', '')), ''), v_sede,
          nullif(p_datos ->> 'proyecto_id', '')::uuid, nullif(p_datos ->> 'responsable_worker', '')::uuid, coalesce(nullif(p_datos ->> 'prioridad', ''), 'normal'),
          nullif(p_datos ->> 'inicio', '')::date, nullif(p_datos ->> 'fin_prevista', '')::date, coalesce(nullif(p_datos ->> 'color', ''), '#2455B8'), s.actor, s.usuario)
  on conflict (id) do update set nombre = excluded.nombre, descripcion = excluded.descripcion, proyecto_id = excluded.proyecto_id,
      responsable_worker = excluded.responsable_worker, prioridad = excluded.prioridad, inicio = excluded.inicio, fin_prevista = excluded.fin_prevista, color = excluded.color
   where equipo.mision.tenant_id = s.tenant;
  if not exists (select 1 from equipo.mision m where m.id = v_id and m.tenant_id = s.tenant) then raise exception 'Identificador en uso' using errcode = '42501'; end if;
  return jsonb_build_object('id', v_id);
end $$;

create function api.equipo_mision_estado(p_mision uuid, p_estado text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  m equipo.mision;
begin
  perform app.exigir_modulo('equipo');
  select * into m from equipo.mision x where x.tenant_id = s.tenant and x.id = p_mision;
  if not found then raise exception 'La misión no existe' using errcode = '42501'; end if;
  perform equipo.exigir_gestor_tareas(s, m.sede_id);
  if p_estado not in ('activa', 'pausada', 'cerrada', 'cancelada') then raise exception 'Estado no válido' using errcode = '22023'; end if;
  update equipo.mision set estado = p_estado, cerrada_en = case when p_estado in ('cerrada', 'cancelada') then clock_timestamp() else null end where tenant_id = s.tenant and id = p_mision;
  return true;
end $$;

create function api.equipo_mision_nota(p_id uuid, p_mision uuid, p_texto text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  m equipo.mision;
  v_n int;
begin
  perform app.exigir_modulo('equipo');
  select * into m from equipo.mision x where x.tenant_id = s.tenant and x.id = p_mision;
  if not found then raise exception 'La misión no existe' using errcode = '42501'; end if;
  perform equipo.exigir_gestor_tareas(s, m.sede_id);
  insert into equipo.mision_nota (id, tenant_id, mision_id, texto, autor_user) values (p_id, s.tenant, p_mision, left(btrim(coalesce(p_texto, '')), 1000), s.usuario)
  on conflict (id) do nothing;
  get diagnostics v_n = row_count;
  if v_n = 0 and not exists (select 1 from equipo.mision_nota z where z.id = p_id and z.tenant_id = s.tenant and z.mision_id = p_mision) then
    raise exception 'Identificador en uso' using errcode = '42501';
  end if;
  return jsonb_build_object('repetido', v_n = 0);
end $$;

-- Avance de una misión: tareas hechas sobre las que cuentan (no archivadas), con lo que va mal.
create function equipo.avance_mision(p_tenant uuid, p_mision uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select case when app.current_tenant_id() is not null and p_tenant is distinct from app.current_tenant_id() then null else jsonb_build_object(
    'total', count(*), 'hechas', count(*) filter (where t.estado = 'hecha'), 'en_curso', count(*) filter (where t.estado = 'en_curso'),
    'pendientes', count(*) filter (where t.estado = 'pendiente'), 'rechazadas', count(*) filter (where t.estado = 'rechazada'),
    'vencidas', count(*) filter (where t.estado in ('pendiente', 'en_curso') and t.vence_en < now()),
    'porcentaje', case when count(*) = 0 then 0 else round(100.0 * count(*) filter (where t.estado = 'hecha') / count(*))::int end) end
    from equipo.tarea t where t.tenant_id = p_tenant and t.mision_id = p_mision and t.archivada_en is null
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Tablón de avisos
-- ---------------------------------------------------------------------------------------------

create table equipo.aviso (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  titulo text not null check (length(btrim(titulo)) between 1 and 160),
  cuerpo text not null check (length(btrim(cuerpo)) between 1 and 8000),
  nivel text not null default 'info' check (nivel in ('info', 'importante', 'urgente')),
  sede_id uuid,
  fijado boolean not null default false,
  acuse_obligatorio boolean not null default false,
  enviar_correo boolean not null default false,
  estado text not null default 'borrador' check (estado in ('borrador', 'publicado', 'retirado')),
  publicado_en timestamptz,
  retirado_en timestamptz,
  caduca_en timestamptz,
  creado_por uuid,
  creado_por_user uuid not null,
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on equipo.aviso (tenant_id, estado, publicado_en desc);

create table equipo.aviso_destino (
  tenant_id uuid not null,
  aviso_id uuid not null,
  tipo text not null check (tipo in ('todos', 'persona', 'equipo', 'puesto', 'sede', 'rol')),
  ref uuid,
  rol text check (rol is null or rol in ('operario', 'supervisor', 'dispatcher', 'admin_tenant')),
  check ((tipo = 'todos' and ref is null and rol is null) or (tipo = 'rol' and rol is not null and ref is null) or (tipo not in ('todos', 'rol') and ref is not null and rol is null)),
  foreign key (tenant_id, aviso_id) references equipo.aviso (tenant_id, id) on delete cascade
);
create index on equipo.aviso_destino (tenant_id, aviso_id);

-- Una fila por persona que debe recibirlo, fijada al publicar: permite saber quién lo leyó y quién lo acusó.
create table equipo.aviso_destinatario (
  tenant_id uuid not null,
  aviso_id uuid not null,
  user_id uuid not null,
  leido_en timestamptz,
  acuse_en timestamptz,
  recordado_en timestamptz,
  primary key (aviso_id, user_id),
  foreign key (tenant_id, aviso_id) references equipo.aviso (tenant_id, id) on delete cascade
);
create index on equipo.aviso_destinatario (tenant_id, user_id, leido_en);

create table equipo.aviso_adjunto (
  tenant_id uuid not null,
  aviso_id uuid not null,
  archivo_id uuid not null,
  orden smallint not null default 0,
  primary key (aviso_id, archivo_id),
  foreign key (tenant_id, aviso_id) references equipo.aviso (tenant_id, id) on delete cascade,
  foreign key (tenant_id, archivo_id) references equipo.archivo (tenant_id, id)
);

create function equipo.gestiona_aviso(p_aviso uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select exists (select 1 from equipo.aviso a
                  where a.id = p_aviso and a.tenant_id = app.current_tenant_id()
                    and (app.current_rol() in ('admin_tenant', 'dispatcher')
                         or (app.current_rol() = 'supervisor' and (a.sede_id = any (app.current_sedes()) or a.creado_por_user = auth.uid()))))
$$;
create function equipo.soy_destinatario(p_aviso uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select exists (select 1 from equipo.aviso_destinatario d join equipo.aviso a on a.id = d.aviso_id
                  where d.aviso_id = p_aviso and d.tenant_id = app.current_tenant_id() and d.user_id = auth.uid() and a.estado = 'publicado')
$$;

-- Fija a los destinatarios y encola el correo (sin enviar nada: avisos.cola es solo una cola).
create function equipo.publicar_aviso(p_tenant uuid, p_aviso uuid, p_actor uuid, p_user uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a equipo.aviso;
  d record;
  v_n int;
  v_correos int := 0;
  v_sin_correo int := 0;
  r record;
begin
  select * into a from equipo.aviso x where x.tenant_id = p_tenant and x.id = p_aviso for update;
  if not exists (select 1 from equipo.aviso_destino x where x.tenant_id = p_tenant and x.aviso_id = p_aviso) then
    insert into equipo.aviso_destino (tenant_id, aviso_id, tipo, ref)
    values (p_tenant, p_aviso, case when a.sede_id is null then 'todos' else 'sede' end, a.sede_id);
  end if;
  for d in select * from equipo.aviso_destino x where x.tenant_id = p_tenant and x.aviso_id = p_aviso loop
    insert into equipo.aviso_destinatario (tenant_id, aviso_id, user_id)
    select p_tenant, p_aviso, u from equipo.usuarios_de(p_tenant, d.tipo, d.ref, d.rol) u where u is distinct from p_user
    on conflict do nothing;
  end loop;
  update equipo.aviso set estado = 'publicado', publicado_en = coalesce(publicado_en, clock_timestamp()) where tenant_id = p_tenant and id = p_aviso;
  select count(*) into v_n from equipo.aviso_destinatario x where x.tenant_id = p_tenant and x.aviso_id = p_aviso;
  for r in select x.user_id, u.email from equipo.aviso_destinatario x left join auth.users u on u.id = x.user_id
            where x.tenant_id = p_tenant and x.aviso_id = p_aviso loop
    perform equipo.avisar_usuario(r.user_id, 'aviso', p_aviso);
    if a.enviar_correo then
      if r.email is null then
        v_sin_correo := v_sin_correo + 1;
      else
        insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
        values (p_tenant, p_user, r.email, left(a.titulo, 200), left(a.cuerpo, 20000), 'aviso_tablon');
        v_correos := v_correos + 1;
      end if;
    end if;
  end loop;
  perform ledger.registrar_auditoria(p_tenant, p_actor, 'equipo.aviso_publicado', 'equipo.aviso', null,
    jsonb_build_object('aviso', p_aviso, 'destinatarios', v_n, 'acuse', a.acuse_obligatorio, 'correos_en_cola', v_correos)::text);
  return jsonb_build_object('destinatarios', v_n, 'correos_en_cola', v_correos, 'sin_correo', v_sin_correo);
end $$;

create function api.equipo_guardar_aviso(p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := nullif(p_datos ->> 'id', '')::uuid;
  v_sede uuid := nullif(p_datos ->> 'sede_id', '')::uuid;
  v_publicar boolean := coalesce((p_datos ->> 'publicar')::boolean, false);
  a equipo.aviso;
  e jsonb;
  v_res jsonb := '{}';
  v_ids uuid[];
  v_workers uuid[];
  v_tipos text[];
begin
  perform app.exigir_modulo('equipo');
  if v_id is null then raise exception 'Falta el identificador del aviso' using errcode = '22023'; end if;
  perform equipo.exigir_publicar(s, v_sede);
  select * into a from equipo.aviso x where x.id = v_id;
  if found and a.tenant_id <> s.tenant then raise exception 'Identificador en uso' using errcode = '42501'; end if;
  if found and a.estado <> 'borrador' then
    -- Publicado: solo se cambian el fijado y la caducidad (para cambiar el texto se publica un aviso nuevo).
    update equipo.aviso set fijado = coalesce((p_datos ->> 'fijado')::boolean, fijado),
           caduca_en = case when p_datos ? 'caduca_en' then nullif(p_datos ->> 'caduca_en', '')::timestamptz else caduca_en end
     where tenant_id = s.tenant and id = v_id;
    return jsonb_build_object('id', v_id, 'estado', a.estado);
  end if;
  if length(btrim(coalesce(p_datos ->> 'titulo', ''))) = 0 then raise exception 'El aviso necesita un título' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_datos ->> 'cuerpo', ''))) = 0 then raise exception 'El aviso necesita un texto' using errcode = '22023'; end if;
  -- El supervisor solo escribe a sus sedes: nada de «todos» ni de roles, y las personas, de sus sedes.
  select array_agg(distinct x ->> 'tipo') into v_tipos from jsonb_array_elements(coalesce(p_datos -> 'destinos', '[]')) x;
  if s.rol = 'supervisor' then
    if coalesce(v_tipos && array['todos', 'rol'], false) then raise exception 'El supervisor solo puede escribir a las personas de sus sedes' using errcode = '42501'; end if;
    if exists (select 1 from jsonb_array_elements(coalesce(p_datos -> 'destinos', '[]')) x where x ->> 'tipo' = 'sede' and not ((x ->> 'ref')::uuid = any (s.sedes))) then
      raise exception 'El supervisor solo puede escribir a las sedes que supervisa' using errcode = '42501';
    end if;
    v_workers := equipo.resolver_destinos(s.tenant, coalesce(p_datos -> 'destinos', '[]'));
    perform equipo.exigir_destinos_en_ambito(s, v_workers);
  end if;
  insert into equipo.aviso (id, tenant_id, titulo, cuerpo, nivel, sede_id, fijado, acuse_obligatorio, enviar_correo, caduca_en, creado_por, creado_por_user)
  values (v_id, s.tenant, left(btrim(p_datos ->> 'titulo'), 160), left(btrim(p_datos ->> 'cuerpo'), 8000), coalesce(nullif(p_datos ->> 'nivel', ''), 'info'), v_sede,
          coalesce((p_datos ->> 'fijado')::boolean, false), coalesce((p_datos ->> 'acuse_obligatorio')::boolean, false),
          coalesce((p_datos ->> 'enviar_correo')::boolean, false), nullif(p_datos ->> 'caduca_en', '')::timestamptz, s.actor, s.usuario)
  on conflict (id) do update set titulo = excluded.titulo, cuerpo = excluded.cuerpo, nivel = excluded.nivel, sede_id = excluded.sede_id, fijado = excluded.fijado,
     acuse_obligatorio = excluded.acuse_obligatorio, enviar_correo = excluded.enviar_correo, caduca_en = excluded.caduca_en
   where equipo.aviso.tenant_id = s.tenant and equipo.aviso.estado = 'borrador';
  delete from equipo.aviso_destino where tenant_id = s.tenant and aviso_id = v_id;
  for e in select * from jsonb_array_elements(coalesce(p_datos -> 'destinos', '[]')) loop
    if (e ->> 'tipo') = 'rol' then
      insert into equipo.aviso_destino (tenant_id, aviso_id, tipo, rol) values (s.tenant, v_id, 'rol', e ->> 'rol');
    else
      perform equipo.resolver_destinos(s.tenant, jsonb_build_array(e));
      insert into equipo.aviso_destino (tenant_id, aviso_id, tipo, ref) values (s.tenant, v_id, e ->> 'tipo', nullif(e ->> 'ref', '')::uuid);
    end if;
  end loop;
  if p_datos ? 'adjuntos' then
    v_ids := equipo.archivos_guardar(s.tenant, s.usuario, 'aviso', v_id, p_datos -> 'adjuntos');
    insert into equipo.aviso_adjunto (tenant_id, aviso_id, archivo_id, orden) select s.tenant, v_id, x, ord from unnest(v_ids) with ordinality t(x, ord) on conflict do nothing;
  end if;
  if v_publicar then v_res := equipo.publicar_aviso(s.tenant, v_id, s.actor, s.usuario); end if;
  return jsonb_build_object('id', v_id, 'estado', case when v_publicar then 'publicado' else 'borrador' end) || v_res;
end $$;

create function api.equipo_retirar_aviso(p_aviso uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a equipo.aviso;
begin
  perform app.exigir_modulo('equipo');
  select * into a from equipo.aviso x where x.tenant_id = s.tenant and x.id = p_aviso;
  if not found then raise exception 'El aviso no existe' using errcode = '42501'; end if;
  perform equipo.exigir_publicar(s, a.sede_id);
  if a.estado = 'publicado' then
    update equipo.aviso set estado = 'retirado', retirado_en = clock_timestamp(), fijado = false where tenant_id = s.tenant and id = p_aviso;
    perform ledger.registrar_auditoria(s.tenant, s.actor, 'equipo.aviso_retirado', 'equipo.aviso', null, jsonb_build_object('aviso', p_aviso)::text);
  end if;
  return true;
end $$;

create function api.equipo_aviso_leer(p_aviso uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  update equipo.aviso_destinatario set leido_en = coalesce(leido_en, clock_timestamp()) where tenant_id = s.tenant and aviso_id = p_aviso and user_id = s.usuario;
  if not found then raise exception 'Este aviso no es para ti' using errcode = '42501'; end if;
  return jsonb_build_object('leido', true);
end $$;

-- El acuse es idempotente por naturaleza: la primera vez fija la hora, las siguientes devuelven la misma.
create function api.equipo_aviso_acusar(p_aviso uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_acuse timestamptz;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  update equipo.aviso_destinatario set leido_en = coalesce(leido_en, clock_timestamp()), acuse_en = coalesce(acuse_en, clock_timestamp())
   where tenant_id = s.tenant and aviso_id = p_aviso and user_id = s.usuario returning acuse_en into v_acuse;
  if not found then raise exception 'Este aviso no es para ti' using errcode = '42501'; end if;
  return jsonb_build_object('acuse_en', v_acuse);
end $$;

create function api.equipo_aviso_seguimiento(p_aviso uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a equipo.aviso;
begin
  select * into a from equipo.aviso x where x.tenant_id = s.tenant and x.id = p_aviso;
  if not found or not equipo.gestiona_aviso(p_aviso) then raise exception 'El aviso no existe' using errcode = '42501'; end if;
  return jsonb_build_object(
    'acuse_obligatorio', a.acuse_obligatorio,
    'destinatarios', coalesce((select jsonb_agg(jsonb_build_object('user_id', d.user_id, 'nombre', equipo.nombre_corto(s.tenant, d.user_id),
              'leido_en', d.leido_en, 'acuse_en', d.acuse_en, 'recordado_en', d.recordado_en) order by d.acuse_en nulls first, d.leido_en nulls first)
        from equipo.aviso_destinatario d where d.tenant_id = s.tenant and d.aviso_id = p_aviso), '[]'));
end $$;

-- Recordatorio a quien no ha acusado (o no ha leído, si no pide acuse): a la bandeja y a la cola de correo.
create function api.equipo_aviso_recordar(p_aviso uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a equipo.aviso;
  r record;
  v_n int := 0;
  v_correos int := 0;
begin
  perform app.exigir_modulo('equipo');
  select * into a from equipo.aviso x where x.tenant_id = s.tenant and x.id = p_aviso;
  if not found then raise exception 'El aviso no existe' using errcode = '42501'; end if;
  perform equipo.exigir_publicar(s, a.sede_id);
  if a.estado <> 'publicado' then raise exception 'El aviso no está publicado' using errcode = '22023'; end if;
  for r in select d.user_id, u.email from equipo.aviso_destinatario d left join auth.users u on u.id = d.user_id
            where d.tenant_id = s.tenant and d.aviso_id = p_aviso
              and case when a.acuse_obligatorio then d.acuse_en is null else d.leido_en is null end
  loop
    update equipo.aviso_destinatario set recordado_en = clock_timestamp() where aviso_id = p_aviso and user_id = r.user_id;
    perform equipo.avisar_usuario(r.user_id, 'aviso', p_aviso);
    v_n := v_n + 1;
    if r.email is not null then
      insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
      values (s.tenant, s.usuario, r.email, left('Recordatorio: ' || a.titulo, 200),
              left('Tienes pendiente ' || case when a.acuse_obligatorio then 'confirmar la lectura de' else 'leer' end || E' este aviso:\n\n' || a.cuerpo, 20000), 'aviso_recordatorio');
      v_correos := v_correos + 1;
    end if;
  end loop;
  return jsonb_build_object('recordados', v_n, 'correos_en_cola', v_correos);
end $$;

-- ---------------------------------------------------------------------------------------------
-- 7. Chat de equipo
-- ---------------------------------------------------------------------------------------------

create table equipo.canal (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  tipo text not null check (tipo in ('general', 'sede', 'equipo', 'proyecto', 'personalizado', 'directo')),
  nombre text check (nombre is null or length(btrim(nombre)) between 1 and 80),
  descripcion text check (descripcion is null or length(descripcion) <= 500),
  sede_id uuid,
  equipo_id uuid,
  proyecto_id uuid,
  clave_directo text check (clave_directo is null or length(clave_directo) = 73),
  automatico boolean not null default false,
  solo_lectura boolean not null default false,
  bloqueado boolean not null default false,
  retencion_dias int check (retencion_dias is null or retencion_dias between 1 and 3650),
  ultimo_n bigint not null default 0,
  ultimo_en timestamptz,
  archivado_en timestamptz,
  creado_por_user uuid,
  creado_en timestamptz not null default now(),
  check ((tipo = 'directo') = (clave_directo is not null)),
  check (tipo = 'directo' or nombre is not null),
  check (tipo <> 'sede' or sede_id is not null),
  check (tipo <> 'equipo' or equipo_id is not null),
  check (tipo <> 'proyecto' or proyecto_id is not null),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, equipo_id) references plan.equipo (tenant_id, id) on delete restrict,
  foreign key (tenant_id, proyecto_id) references horario.proyecto (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, clave_directo)
);

create table equipo.canal_miembro (
  tenant_id uuid not null,
  canal_id uuid not null,
  user_id uuid not null,
  rol text not null default 'miembro' check (rol in ('miembro', 'moderador')),
  puede_escribir boolean not null default true,
  silenciado boolean not null default false,
  silenciado_hasta timestamptz,
  solo_menciones boolean not null default false,
  leido_hasta_n bigint not null default 0,
  desde timestamptz not null default now(),
  salio_en timestamptz,
  primary key (canal_id, user_id),
  foreign key (tenant_id, canal_id) references equipo.canal (tenant_id, id) on delete cascade
);
create index on equipo.canal_miembro (tenant_id, user_id) where salio_en is null;

create table equipo.mensaje (
  id uuid primary key,
  tenant_id uuid not null,
  canal_id uuid not null,
  n bigint not null,
  autor_user uuid not null,
  texto text check (texto is null or length(texto) between 1 and 4000),
  respuesta_a uuid,
  menciones uuid[] not null default '{}',
  mencion_todos boolean not null default false,
  estado text not null default 'visible' check (estado in ('visible', 'oculto', 'borrado')),
  fijado boolean not null default false,
  creado_en timestamptz not null default clock_timestamp(),
  hora_cliente timestamptz,
  editado_en timestamptz,
  moderado_por uuid,
  moderado_en timestamptz,
  foreign key (tenant_id, canal_id) references equipo.canal (tenant_id, id) on delete cascade,
  foreign key (tenant_id, respuesta_a) references equipo.mensaje (tenant_id, id) on delete set null (respuesta_a),
  unique (tenant_id, id),
  unique (canal_id, n)
);
create index on equipo.mensaje (tenant_id, canal_id, creado_en);

create table equipo.mensaje_adjunto (
  tenant_id uuid not null,
  mensaje_id uuid not null,
  archivo_id uuid not null,
  orden smallint not null default 0,
  primary key (mensaje_id, archivo_id),
  foreign key (tenant_id, mensaje_id) references equipo.mensaje (tenant_id, id) on delete cascade,
  foreign key (tenant_id, archivo_id) references equipo.archivo (tenant_id, id)
);

create table equipo.mensaje_mencion (
  tenant_id uuid not null,
  canal_id uuid not null,
  mensaje_id uuid not null,
  n bigint not null,
  user_id uuid not null,
  primary key (mensaje_id, user_id),
  foreign key (tenant_id, mensaje_id) references equipo.mensaje (tenant_id, id) on delete cascade
);
create index on equipo.mensaje_mencion (tenant_id, user_id, canal_id, n);

-- Moderación y exportaciones: solo inserción, sin el contenido de ningún mensaje.
create table equipo.moderacion (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  canal_id uuid not null,
  mensaje_id uuid,
  accion text not null check (accion in ('ocultar', 'restaurar', 'borrar', 'fijar', 'desfijar', 'silenciar_usuario', 'permitir_usuario')),
  usuario_afectado uuid,
  motivo text check (motivo is null or length(motivo) <= 500),
  por_user uuid not null,
  creada_en timestamptz not null default clock_timestamp()
);
create index on equipo.moderacion (tenant_id, canal_id, creada_en);

create table equipo.exportacion (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  canal_id uuid not null,
  desde timestamptz,
  hasta timestamptz,
  motivo text not null check (length(btrim(motivo)) between 3 and 500),
  por_user uuid not null,
  n_mensajes int not null,
  huella bytea not null check (octet_length(huella) = 32),
  creada_en timestamptz not null default clock_timestamp()
);

create table equipo.retencion_registro (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  canal_id uuid not null,
  antes_de timestamptz not null,
  n_mensajes int not null,
  n_archivos int not null,
  creada_en timestamptz not null default clock_timestamp()
);

create trigger solo_insercion before update on equipo.moderacion for each row execute function equipo.solo_insercion();
create trigger solo_insercion before update or delete on equipo.exportacion for each row execute function equipo.solo_insercion();
create trigger solo_insercion before update on equipo.retencion_registro for each row execute function equipo.solo_insercion();

create function equipo.soy_miembro(p_canal uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select exists (select 1 from equipo.canal_miembro m where m.canal_id = p_canal and m.tenant_id = app.current_tenant_id()
                    and m.user_id = auth.uid() and m.salio_en is null)
$$;

-- Quien puede moderar un canal: el administrador (en los directos, solo si la empresa lo permite), el supervisor de su sede si la
-- empresa lo permite, y los moderadores del propio canal.
create function equipo.puedo_moderar(p_canal uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c equipo.canal;
  a equipo.ajuste;
  v_rol core.rol := app.current_rol();
begin
  select * into c from equipo.canal x where x.id = p_canal and x.tenant_id = app.current_tenant_id();
  if not found or v_rol is null then return false; end if;
  a := equipo.ajuste_de(c.tenant_id);
  if exists (select 1 from equipo.canal_miembro m where m.canal_id = p_canal and m.user_id = auth.uid() and m.salio_en is null and m.rol = 'moderador') then
    return true;
  end if;
  if c.tipo = 'directo' then
    return v_rol = 'admin_tenant' and app.tiene_mfa() and a.admin_modera_directos;
  end if;
  return (v_rol = 'admin_tenant' and app.tiene_mfa())
      or (v_rol = 'supervisor' and a.supervisor_modera and c.sede_id is not null and c.sede_id = any (app.current_sedes()));
end $$;

-- Usuarios que deben ser miembros de un canal automático.
create function equipo.miembros_esperados(p_tenant uuid, p_canal uuid) returns setof uuid
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare c equipo.canal;
begin
  select * into c from equipo.canal x where x.tenant_id = p_tenant and x.id = p_canal;
  if not found then return; end if;
  if c.tipo = 'general' then
    return query select distinct r.user_id from core.rol_usuario r where r.tenant_id = p_tenant and r.rol <> 'superadmin';
  elsif c.tipo = 'sede' then
    return query select u from equipo.usuarios_de(p_tenant, 'sede', c.sede_id, null) u;
  elsif c.tipo = 'equipo' then
    return query select u from equipo.usuarios_de(p_tenant, 'equipo', c.equipo_id, null) u
      union select r.user_id from core.rol_usuario r join plan.equipo e on e.tenant_id = r.tenant_id and e.id = c.equipo_id
             where r.tenant_id = p_tenant and r.rol = 'supervisor' and e.sede_id = any (r.sedes);
  end if;
end $$;

-- Deja los miembros de un canal automático como corresponde; los moderadores y quien lo creó no salen nunca.
create function equipo.sincronizar_canal(p_tenant uuid, p_canal uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c equipo.canal;
  v_altas int := 0;
  v_bajas int := 0;
begin
  select * into c from equipo.canal x where x.tenant_id = p_tenant and x.id = p_canal;
  if not found or not c.automatico then return jsonb_build_object('altas', 0, 'bajas', 0); end if;
  with ins as (
    insert into equipo.canal_miembro (tenant_id, canal_id, user_id, leido_hasta_n)
    select p_tenant, p_canal, u, c.ultimo_n from equipo.miembros_esperados(p_tenant, p_canal) u
    on conflict (canal_id, user_id) do update set salio_en = null, desde = now() where equipo.canal_miembro.salio_en is not null
    returning 1)
  select count(*) into v_altas from ins;
  with del as (
    update equipo.canal_miembro m set salio_en = clock_timestamp()
     where m.tenant_id = p_tenant and m.canal_id = p_canal and m.salio_en is null and m.rol <> 'moderador'
       and not exists (select 1 from equipo.miembros_esperados(p_tenant, p_canal) u where u = m.user_id)
    returning 1)
  select count(*) into v_bajas from del;
  return jsonb_build_object('altas', v_altas, 'bajas', v_bajas);
end $$;

-- Quien aún no es miembro de los canales automáticos que le corresponden entra solo al abrir el chat.
create function equipo.autounir(p_tenant uuid, p_user uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare c record;
begin
  for c in select x.id, x.ultimo_n from equipo.canal x
            where x.tenant_id = p_tenant and x.automatico and x.archivado_en is null
              and not exists (select 1 from equipo.canal_miembro m where m.canal_id = x.id and m.user_id = p_user and m.salio_en is null) loop
    if exists (select 1 from equipo.miembros_esperados(p_tenant, c.id) u where u = p_user) then
      insert into equipo.canal_miembro (tenant_id, canal_id, user_id, leido_hasta_n) values (p_tenant, c.id, p_user, c.ultimo_n)
      on conflict (canal_id, user_id) do update set salio_en = null, desde = now();
    end if;
  end loop;
end $$;

create function equipo.exigir_chat(p_tenant uuid, p_directo boolean default false) returns equipo.ajuste
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare a equipo.ajuste := equipo.ajuste_de(p_tenant);
begin
  if not a.chat_activo then raise exception 'El chat está desactivado en tu empresa' using errcode = '22023'; end if;
  if p_directo and not a.directos_activos then raise exception 'Los mensajes directos están desactivados en tu empresa' using errcode = '22023'; end if;
  return a;
end $$;

create function api.equipo_crear_canal(p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := nullif(p_datos ->> 'id', '')::uuid;
  v_tipo text := coalesce(nullif(p_datos ->> 'tipo', ''), 'personalizado');
  v_sede uuid := nullif(p_datos ->> 'sede_id', '')::uuid;
  v_equipo uuid := nullif(p_datos ->> 'equipo_id', '')::uuid;
  v_proy uuid := nullif(p_datos ->> 'proyecto_id', '')::uuid;
  v_u uuid;
  v_sinc jsonb := '{}';
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_chat(s.tenant);
  if v_id is null then raise exception 'Falta el identificador del canal' using errcode = '22023'; end if;
  if v_tipo not in ('general', 'sede', 'equipo', 'proyecto', 'personalizado') then raise exception 'Tipo de canal no válido' using errcode = '22023'; end if;
  if exists (select 1 from equipo.canal c where c.id = v_id) then
    if not exists (select 1 from equipo.canal c where c.id = v_id and c.tenant_id = s.tenant) then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    return jsonb_build_object('id', v_id, 'repetido', true);
  end if;
  if v_tipo = 'equipo' then
    select e.sede_id into v_sede from plan.equipo e where e.tenant_id = s.tenant and e.id = v_equipo;
    if not found then raise exception 'El equipo no existe en el cliente' using errcode = '22023'; end if;
  end if;
  if v_tipo = 'general' then
    perform equipo.exigir_publicar(s, null);
    if s.rol <> 'admin_tenant' then raise exception 'Solo el administrador crea el canal general' using errcode = '42501'; end if;
  else
    perform equipo.exigir_publicar(s, v_sede);
  end if;
  if length(btrim(coalesce(p_datos ->> 'nombre', ''))) = 0 then raise exception 'El canal necesita un nombre' using errcode = '22023'; end if;
  insert into equipo.canal (id, tenant_id, tipo, nombre, descripcion, sede_id, equipo_id, proyecto_id, automatico, solo_lectura, bloqueado, retencion_dias, creado_por_user)
  values (v_id, s.tenant, v_tipo, left(btrim(p_datos ->> 'nombre'), 80), nullif(left(btrim(coalesce(p_datos ->> 'descripcion', '')), 500), ''), v_sede, v_equipo, v_proy,
          v_tipo in ('general', 'sede', 'equipo'), coalesce((p_datos ->> 'solo_lectura')::boolean, false), coalesce((p_datos ->> 'bloqueado')::boolean, false),
          nullif(p_datos ->> 'retencion_dias', '')::int, s.usuario);
  insert into equipo.canal_miembro (tenant_id, canal_id, user_id, rol) values (s.tenant, v_id, s.usuario, 'moderador');
  if v_tipo in ('general', 'sede', 'equipo') then
    v_sinc := equipo.sincronizar_canal(s.tenant, v_id);
  elsif p_datos ? 'miembros' then
    for v_u in select x::uuid from jsonb_array_elements_text(p_datos -> 'miembros') x loop
      if exists (select 1 from core.rol_usuario r where r.tenant_id = s.tenant and r.user_id = v_u and r.rol <> 'superadmin') then
        insert into equipo.canal_miembro (tenant_id, canal_id, user_id) values (s.tenant, v_id, v_u) on conflict do nothing;
      end if;
    end loop;
  end if;
  return jsonb_build_object('id', v_id) || v_sinc;
end $$;

create function api.equipo_sincronizar_canal(p_canal uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c equipo.canal;
begin
  perform app.exigir_modulo('equipo');
  select * into c from equipo.canal x where x.tenant_id = s.tenant and x.id = p_canal;
  if not found then raise exception 'El canal no existe' using errcode = '42501'; end if;
  perform equipo.exigir_publicar(s, c.sede_id);
  return equipo.sincronizar_canal(s.tenant, p_canal);
end $$;

-- Gestión de miembros de un canal manual y de sus ajustes (solo moderadores).
create function api.equipo_canal_miembros(p_canal uuid, p_anadir uuid[] default '{}', p_quitar uuid[] default '{}') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c equipo.canal;
  v_u uuid;
  v_altas int := 0;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  select * into c from equipo.canal x where x.tenant_id = s.tenant and x.id = p_canal;
  if not found then raise exception 'El canal no existe' using errcode = '42501'; end if;
  if c.automatico or c.tipo = 'directo' then raise exception 'Los miembros de este canal salen de la sede o del equipo' using errcode = '22023'; end if;
  if not equipo.puedo_moderar(p_canal) then raise exception 'Solo quien modera el canal gestiona sus miembros' using errcode = '42501'; end if;
  foreach v_u in array coalesce(p_anadir, '{}') loop
    if exists (select 1 from core.rol_usuario r where r.tenant_id = s.tenant and r.user_id = v_u and r.rol <> 'superadmin') then
      insert into equipo.canal_miembro (tenant_id, canal_id, user_id, leido_hasta_n) values (s.tenant, p_canal, v_u, c.ultimo_n)
      on conflict (canal_id, user_id) do update set salio_en = null, desde = now() where equipo.canal_miembro.salio_en is not null;
      if found then v_altas := v_altas + 1; end if;
    end if;
  end loop;
  update equipo.canal_miembro set salio_en = clock_timestamp() where tenant_id = s.tenant and canal_id = p_canal and user_id = any (coalesce(p_quitar, '{}')) and salio_en is null and rol <> 'moderador';
  return jsonb_build_object('altas', v_altas);
end $$;

create function api.equipo_salir_canal(p_canal uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c equipo.canal;
begin
  perform app.exigir_modulo('equipo');
  select * into c from equipo.canal x where x.tenant_id = s.tenant and x.id = p_canal;
  if not found then raise exception 'El canal no existe' using errcode = '42501'; end if;
  if c.automatico or c.tipo = 'directo' or c.bloqueado then raise exception 'No puedes salir de este canal: puedes silenciarlo' using errcode = '22023'; end if;
  update equipo.canal_miembro set salio_en = clock_timestamp() where tenant_id = s.tenant and canal_id = p_canal and user_id = s.usuario and salio_en is null;
  return found;
end $$;

-- Mensaje directo entre dos personas del mismo cliente: un solo canal por pareja, por su clave (como el huddle_hash de Zulip).
create function api.equipo_directo(p_otro uuid) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_clave text;
  v_id uuid;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  perform equipo.exigir_chat(s.tenant, true);
  if p_otro is null or p_otro = s.usuario then raise exception 'Elige a otra persona' using errcode = '22023'; end if;
  if not exists (select 1 from core.rol_usuario r where r.tenant_id = s.tenant and r.user_id = p_otro and r.rol <> 'superadmin') then
    raise exception 'Esa persona no es de tu empresa' using errcode = '42501';
  end if;
  v_clave := least(s.usuario::text, p_otro::text) || ':' || greatest(s.usuario::text, p_otro::text);
  select c.id into v_id from equipo.canal c where c.tenant_id = s.tenant and c.clave_directo = v_clave;
  if v_id is null then
    v_id := gen_random_uuid();
    insert into equipo.canal (id, tenant_id, tipo, clave_directo, creado_por_user) values (v_id, s.tenant, 'directo', v_clave, s.usuario) on conflict do nothing;
    select c.id into v_id from equipo.canal c where c.tenant_id = s.tenant and c.clave_directo = v_clave;
    insert into equipo.canal_miembro (tenant_id, canal_id, user_id) values (s.tenant, v_id, s.usuario), (s.tenant, v_id, p_otro) on conflict do nothing;
  end if;
  update equipo.canal_miembro set salio_en = null where canal_id = v_id and user_id in (s.usuario, p_otro) and salio_en is not null;
  return v_id;
end $$;

-- Personas con las que se puede hablar (nombre corto y rol), sin quien llama.
create function api.equipo_directorio() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  if not (equipo.ajuste_de(s.tenant)).directos_activos then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', x.user_id, 'nombre', equipo.nombre_corto(s.tenant, x.user_id), 'rol', x.rol) order by equipo.nombre_corto(s.tenant, x.user_id))
    from (select distinct on (r.user_id) r.user_id, r.rol from core.rol_usuario r where r.tenant_id = s.tenant and r.rol <> 'superadmin' and r.user_id <> s.usuario order by r.user_id, r.rol) x), '[]');
end $$;

create function api.equipo_miembros_canal(p_canal uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  if not (equipo.soy_miembro(p_canal) or equipo.puedo_moderar(p_canal)) then raise exception 'No eres miembro de este canal' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'nombre', equipo.nombre_corto(s.tenant, m.user_id), 'rol', m.rol,
            'puede_escribir', m.puede_escribir) order by equipo.nombre_corto(s.tenant, m.user_id))
    from equipo.canal_miembro m where m.tenant_id = s.tenant and m.canal_id = p_canal and m.salio_en is null), '[]');
end $$;

create function api.equipo_mis_canales() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform equipo.exigir_participante(s);
  if not (equipo.ajuste_de(s.tenant)).chat_activo then return '[]'::jsonb; end if;
  perform equipo.autounir(s.tenant, s.usuario);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'tipo', c.tipo, 'sede_id', c.sede_id, 'solo_lectura', c.solo_lectura, 'bloqueado', c.bloqueado, 'retencion_dias', c.retencion_dias,
      'nombre', case when c.tipo = 'directo' then equipo.nombre_corto(s.tenant, o.user_id) else c.nombre end,
      'otro_user', o.user_id, 'silenciado', m.silenciado and (m.silenciado_hasta is null or m.silenciado_hasta > now()),
      'silenciado_hasta', m.silenciado_hasta, 'solo_menciones', m.solo_menciones, 'puede_escribir', m.puede_escribir and (not c.solo_lectura or m.rol = 'moderador'),
      'soy_moderador', m.rol = 'moderador', 'ultimo_n', c.ultimo_n, 'ultimo_en', c.ultimo_en, 'leido_hasta_n', m.leido_hasta_n,
      'no_leidos', (select count(*) from equipo.mensaje x where x.canal_id = c.id and x.n > m.leido_hasta_n and x.autor_user <> s.usuario and x.estado = 'visible'),
      'menciones', (select count(*) from equipo.mensaje_mencion mm join equipo.mensaje x on x.id = mm.mensaje_id
                     where mm.canal_id = c.id and mm.user_id = s.usuario and mm.n > m.leido_hasta_n and x.estado = 'visible' and x.autor_user <> s.usuario),
      'extracto', (select left(x.texto, 80) from equipo.mensaje x where x.canal_id = c.id and x.estado = 'visible' order by x.n desc limit 1)
    ) order by c.ultimo_en desc nulls last, c.creado_en desc)
      from equipo.canal_miembro m
      join equipo.canal c on c.tenant_id = m.tenant_id and c.id = m.canal_id
      left join lateral (select x.user_id from equipo.canal_miembro x where x.canal_id = c.id and x.user_id <> s.usuario and c.tipo = 'directo' limit 1) o on true
     where m.tenant_id = s.tenant and m.user_id = s.usuario and m.salio_en is null and c.archivado_en is null), '[]');
end $$;

create function api.equipo_silenciar_canal(p_canal uuid, p_silenciar boolean, p_hasta timestamptz default null, p_solo_menciones boolean default false) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('equipo');
  update equipo.canal_miembro set silenciado = coalesce(p_silenciar, false), silenciado_hasta = case when coalesce(p_silenciar, false) then p_hasta else null end,
         solo_menciones = coalesce(p_solo_menciones, false)
   where tenant_id = s.tenant and canal_id = p_canal and user_id = s.usuario and salio_en is null;
  if not found then raise exception 'No eres miembro de este canal' using errcode = '42501'; end if;
  return true;
end $$;

create function api.equipo_marcar_leido(p_canal uuid, p_hasta_n bigint) returns bigint
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_n bigint;
begin
  perform app.exigir_modulo('equipo');
  update equipo.canal_miembro m set leido_hasta_n = greatest(m.leido_hasta_n, least(coalesce(p_hasta_n, 0), (select c.ultimo_n from equipo.canal c where c.id = m.canal_id)))
   where m.tenant_id = s.tenant and m.canal_id = p_canal and m.user_id = s.usuario and m.salio_en is null returning m.leido_hasta_n into v_n;
  if not found then raise exception 'No eres miembro de este canal' using errcode = '42501'; end if;
  return v_n;
end $$;

create function api.equipo_enviar_mensaje(p_id uuid, p_canal uuid, p_texto text, p_adjuntos jsonb default '[]', p_menciones uuid[] default '{}',
                                          p_todos boolean default false, p_respuesta_a uuid default null, p_hora_cliente timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c equipo.canal;
  m equipo.canal_miembro;
  a equipo.ajuste;
  e equipo.mensaje;
  v_texto text := nullif(btrim(coalesce(p_texto, '')), '');
  v_n bigint;
  v_todos boolean := coalesce(p_todos, false);
  v_ments uuid[];
  v_ids uuid[];
  v_miembros int;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  if p_id is null then raise exception 'Falta el identificador del mensaje' using errcode = '22023'; end if;
  select * into e from equipo.mensaje x where x.id = p_id;
  if found then
    if e.tenant_id <> s.tenant or e.autor_user <> s.usuario or e.canal_id <> p_canal then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    return jsonb_build_object('id', e.id, 'n', e.n, 'creado_en', e.creado_en, 'repetido', true);
  end if;
  select * into c from equipo.canal x where x.tenant_id = s.tenant and x.id = p_canal;
  if not found then raise exception 'El canal no existe' using errcode = '42501'; end if;
  a := equipo.exigir_chat(s.tenant, c.tipo = 'directo');
  select * into m from equipo.canal_miembro x where x.canal_id = p_canal and x.user_id = s.usuario and x.salio_en is null;
  if not found then raise exception 'No eres miembro de este canal' using errcode = '42501'; end if;
  if c.archivado_en is not null then raise exception 'El canal está archivado' using errcode = '22023'; end if;
  if not m.puede_escribir then raise exception 'Un moderador te ha quitado el permiso de escribir en este canal' using errcode = '42501'; end if;
  if c.solo_lectura and m.rol <> 'moderador' then raise exception 'Este canal es solo de lectura' using errcode = '42501'; end if;
  if v_texto is null and coalesce(jsonb_array_length(p_adjuntos), 0) = 0 then raise exception 'El mensaje está vacío' using errcode = '22023'; end if;
  if length(coalesce(v_texto, '')) > 4000 then raise exception 'El mensaje es demasiado largo (máximo 4000 caracteres)' using errcode = '22023'; end if;
  if p_respuesta_a is not null and not exists (select 1 from equipo.mensaje x where x.tenant_id = s.tenant and x.id = p_respuesta_a and x.canal_id = p_canal) then
    raise exception 'El mensaje al que respondes no es de este canal' using errcode = '22023';
  end if;
  select count(*) into v_miembros from equipo.canal_miembro x where x.canal_id = p_canal and x.salio_en is null;
  -- @todos se ignora (no se rechaza: el mensaje ya está hecho) si el canal supera el tamaño que la empresa admite.
  if v_todos and (c.tipo = 'directo' or v_miembros > a.max_menciones_todos) then v_todos := false; end if;
  select coalesce(array_agg(distinct x.user_id), '{}') into v_ments from equipo.canal_miembro x
   where x.canal_id = p_canal and x.salio_en is null and x.user_id = any (coalesce(p_menciones, '{}')) and x.user_id <> s.usuario;
  update equipo.canal set ultimo_n = ultimo_n + 1, ultimo_en = clock_timestamp() where tenant_id = s.tenant and id = p_canal returning ultimo_n into v_n;
  insert into equipo.mensaje (id, tenant_id, canal_id, n, autor_user, texto, respuesta_a, menciones, mencion_todos, hora_cliente)
  values (p_id, s.tenant, p_canal, v_n, s.usuario, v_texto, p_respuesta_a, v_ments, v_todos, p_hora_cliente) returning * into e;
  insert into equipo.mensaje_mencion (tenant_id, canal_id, mensaje_id, n, user_id)
  select s.tenant, p_canal, p_id, v_n, x.user_id from equipo.canal_miembro x
   where x.canal_id = p_canal and x.salio_en is null and x.user_id <> s.usuario and (x.user_id = any (v_ments) or v_todos);
  v_ids := equipo.archivos_guardar(s.tenant, s.usuario, 'chat', p_id, p_adjuntos);
  insert into equipo.mensaje_adjunto (tenant_id, mensaje_id, archivo_id, orden) select s.tenant, p_id, x, ord from unnest(v_ids) with ordinality t(x, ord);
  -- Quien escribe ya ha leído todo lo anterior: su marca de lectura avanza con su propio mensaje.
  update equipo.canal_miembro set leido_hasta_n = v_n where canal_id = p_canal and user_id = s.usuario and leido_hasta_n = v_n - 1;
  perform equipo.difundir('equipo:canal:' || p_canal::text, 'msg', jsonb_build_object('t', 'nuevo', 'canal', p_canal, 'n', v_n, 'id', p_id));
  -- Un directo puede no estar aún en la lista de la otra persona (aún no está suscrita a su tema): se le avisa por su tema personal.
  if c.tipo = 'directo' then
    perform equipo.avisar_usuario(x.user_id, 'canal', p_canal) from equipo.canal_miembro x where x.canal_id = p_canal and x.salio_en is null and x.user_id <> s.usuario;
  end if;
  return jsonb_build_object('id', p_id, 'n', v_n, 'creado_en', e.creado_en, 'repetido', false, 'todos_ignorado', coalesce(p_todos, false) and not v_todos);
end $$;

create function api.equipo_editar_mensaje(p_mensaje uuid, p_texto text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  e equipo.mensaje;
  a equipo.ajuste;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  select * into e from equipo.mensaje x where x.tenant_id = s.tenant and x.id = p_mensaje for update;
  if not found or e.autor_user <> s.usuario then raise exception 'Solo puedes editar tus mensajes' using errcode = '42501'; end if;
  a := equipo.ajuste_de(s.tenant);
  if e.estado <> 'visible' then raise exception 'Este mensaje ya no se puede editar' using errcode = '22023'; end if;
  if a.editar_mensaje_min = 0 or e.creado_en < clock_timestamp() - make_interval(mins => a.editar_mensaje_min) then
    raise exception 'Solo se puede editar durante los primeros % minutos', a.editar_mensaje_min using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_texto, ''))) = 0 or length(p_texto) > 4000 then raise exception 'Texto no válido' using errcode = '22023'; end if;
  update equipo.mensaje set texto = btrim(p_texto), editado_en = clock_timestamp() where tenant_id = s.tenant and id = p_mensaje;
  perform equipo.difundir('equipo:canal:' || e.canal_id::text, 'msg', jsonb_build_object('t', 'editado', 'canal', e.canal_id, 'n', e.n, 'id', e.id));
  return jsonb_build_object('id', p_mensaje);
end $$;

-- Borra el texto y los archivos de un mensaje y deja la marca de que existió (el hueco en la numeración se explica solo).
create function equipo.borrar_contenido(p_tenant uuid, p_mensaje uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  delete from equipo.mensaje_adjunto where tenant_id = p_tenant and mensaje_id = p_mensaje;
  perform set_config('equipo.purga', 'on', true);
  delete from equipo.archivo f where f.tenant_id = p_tenant and f.ambito = 'chat' and f.entidad_id = p_mensaje;
  perform set_config('equipo.purga', 'off', true);
  update equipo.mensaje set texto = null, estado = 'borrado', fijado = false where tenant_id = p_tenant and id = p_mensaje;
end $$;

create function api.equipo_borrar_mensaje(p_mensaje uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  e equipo.mensaje;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  select * into e from equipo.mensaje x where x.tenant_id = s.tenant and x.id = p_mensaje for update;
  if not found or e.autor_user <> s.usuario then raise exception 'Solo puedes borrar tus mensajes' using errcode = '42501'; end if;
  if e.estado <> 'borrado' then
    perform equipo.borrar_contenido(s.tenant, p_mensaje);
    perform equipo.difundir('equipo:canal:' || e.canal_id::text, 'msg', jsonb_build_object('t', 'moderado', 'canal', e.canal_id, 'n', e.n, 'id', e.id));
  end if;
  return true;
end $$;

create function api.equipo_moderar(p_mensaje uuid, p_accion text, p_motivo text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  e equipo.mensaje;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  select * into e from equipo.mensaje x where x.tenant_id = s.tenant and x.id = p_mensaje for update;
  if not found then raise exception 'El mensaje no existe' using errcode = '42501'; end if;
  if not equipo.puedo_moderar(e.canal_id) then raise exception 'No puedes moderar este canal' using errcode = '42501'; end if;
  if p_accion not in ('ocultar', 'restaurar', 'borrar', 'fijar', 'desfijar') then raise exception 'Acción de moderación no válida' using errcode = '22023'; end if;
  if p_accion in ('ocultar', 'borrar') and length(btrim(coalesce(p_motivo, ''))) < 3 then raise exception 'Indica el motivo de la moderación' using errcode = '22023'; end if;
  if e.estado = 'borrado' and p_accion <> 'desfijar' then raise exception 'El mensaje ya está borrado' using errcode = '22023'; end if;
  if p_accion = 'ocultar' then
    update equipo.mensaje set estado = 'oculto', moderado_por = s.usuario, moderado_en = clock_timestamp() where tenant_id = s.tenant and id = p_mensaje;
  elsif p_accion = 'restaurar' then
    if e.estado <> 'oculto' then raise exception 'El mensaje no está oculto' using errcode = '22023'; end if;
    update equipo.mensaje set estado = 'visible', moderado_por = s.usuario, moderado_en = clock_timestamp() where tenant_id = s.tenant and id = p_mensaje;
  elsif p_accion = 'borrar' then
    perform equipo.borrar_contenido(s.tenant, p_mensaje);
    update equipo.mensaje set moderado_por = s.usuario, moderado_en = clock_timestamp() where tenant_id = s.tenant and id = p_mensaje;
  else
    update equipo.mensaje set fijado = (p_accion = 'fijar') where tenant_id = s.tenant and id = p_mensaje;
  end if;
  insert into equipo.moderacion (tenant_id, canal_id, mensaje_id, accion, motivo, por_user) values (s.tenant, e.canal_id, p_mensaje, p_accion, nullif(left(btrim(coalesce(p_motivo, '')), 500), ''), s.usuario);
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'equipo.mensaje_moderado', 'equipo.mensaje', null,
    jsonb_build_object('accion', p_accion, 'canal', e.canal_id, 'mensaje', p_mensaje)::text);
  perform equipo.difundir('equipo:canal:' || e.canal_id::text, 'msg', jsonb_build_object('t', 'moderado', 'canal', e.canal_id, 'n', e.n, 'id', e.id));
  return jsonb_build_object('estado', (select x.estado from equipo.mensaje x where x.id = p_mensaje));
end $$;

create function api.equipo_moderar_usuario(p_canal uuid, p_usuario uuid, p_puede_escribir boolean, p_motivo text default null) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  if not equipo.puedo_moderar(p_canal) then raise exception 'No puedes moderar este canal' using errcode = '42501'; end if;
  if not coalesce(p_puede_escribir, true) and length(btrim(coalesce(p_motivo, ''))) < 3 then raise exception 'Indica el motivo de la moderación' using errcode = '22023'; end if;
  update equipo.canal_miembro set puede_escribir = coalesce(p_puede_escribir, true) where tenant_id = s.tenant and canal_id = p_canal and user_id = p_usuario and salio_en is null and rol <> 'moderador';
  if not found then raise exception 'Esa persona no es miembro del canal o modera el canal' using errcode = '22023'; end if;
  insert into equipo.moderacion (tenant_id, canal_id, accion, usuario_afectado, motivo, por_user)
  values (s.tenant, p_canal, case when coalesce(p_puede_escribir, true) then 'permitir_usuario' else 'silenciar_usuario' end, p_usuario, nullif(left(btrim(coalesce(p_motivo, '')), 500), ''), s.usuario);
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'equipo.usuario_moderado', 'equipo.canal_miembro', null,
    jsonb_build_object('canal', p_canal, 'puede_escribir', coalesce(p_puede_escribir, true))::text);
  return true;
end $$;

-- Lectura de mensajes: por detrás (anteriores a p_antes_n) o por delante (posteriores a p_despues_n, para ponerse al día).
create function api.equipo_mensajes(p_canal uuid, p_antes_n bigint default null, p_despues_n bigint default null, p_limite int default 50) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c equipo.canal;
  v_mod boolean;
  v_lim int := least(greatest(coalesce(p_limite, 50), 1), 200);
  v_res jsonb;
  v_hay boolean := false;
begin
  select * into c from equipo.canal x where x.tenant_id = s.tenant and x.id = p_canal;
  v_mod := equipo.puedo_moderar(p_canal);
  if not found or not (equipo.soy_miembro(p_canal) or v_mod) then raise exception 'No eres miembro de este canal' using errcode = '42501'; end if;
  select count(*) > v_lim into v_hay from (
    select 1 from equipo.mensaje x where x.tenant_id = s.tenant and x.canal_id = p_canal
       and (p_antes_n is null or x.n < p_antes_n) and (p_despues_n is null or x.n > p_despues_n) limit v_lim + 1) t;
  select jsonb_agg(f.o order by f.n) into v_res from (
    select sel.n,
      jsonb_build_object(
        'id', sel.id, 'n', sel.n, 'autor', sel.autor_user, 'autor_nombre', equipo.nombre_corto(s.tenant, sel.autor_user), 'mio', sel.autor_user = s.usuario,
        'estado', sel.estado, 'fijado', sel.fijado,
        'texto', case when sel.estado = 'visible' or (v_mod and sel.estado = 'oculto') then sel.texto else null end,
        'respuesta_a', sel.respuesta_a,
        'respuesta_extracto', (select left(r.texto, 80) from equipo.mensaje r where r.id = sel.respuesta_a and r.estado = 'visible'),
        'respuesta_autor', (select equipo.nombre_corto(s.tenant, r.autor_user) from equipo.mensaje r where r.id = sel.respuesta_a),
        'menciones', sel.menciones, 'mencion_todos', sel.mencion_todos, 'me_mencionan', (s.usuario = any (sel.menciones)) or sel.mencion_todos,
        'creado_en', sel.creado_en, 'editado_en', sel.editado_en,
        'adjuntos', case when sel.estado = 'visible' or v_mod then coalesce((select jsonb_agg(jsonb_build_object('id', f2.id, 'nombre', f2.nombre, 'mime', f2.mime, 'bytes', f2.bytes) order by j.orden)
                         from equipo.mensaje_adjunto j join equipo.archivo f2 on f2.id = j.archivo_id where j.mensaje_id = sel.id), '[]') else '[]'::jsonb end) as o
    from (select x.* from equipo.mensaje x
           where x.tenant_id = s.tenant and x.canal_id = p_canal
             and (p_antes_n is null or x.n < p_antes_n) and (p_despues_n is null or x.n > p_despues_n)
           order by case when p_despues_n is null then x.n end desc, case when p_despues_n is not null then x.n end asc
           limit v_lim) sel) f;
  return jsonb_build_object('mensajes', coalesce(v_res, '[]'), 'hay_mas', coalesce(v_hay, false), 'ultimo_n', c.ultimo_n,
                            'moderador', v_mod);
end $$;

-- Exportación auditable de un canal: la llevan el administrador con segundo factor y un motivo; queda registrada (quién, cuándo, qué
-- rango, cuántos mensajes y la huella del contenido entregado) sin copiar ningún mensaje al registro.
create function api.equipo_exportar_canal(p_canal uuid, p_desde timestamptz, p_hasta timestamptz, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c equipo.canal;
  a equipo.ajuste;
  v_txt text;
  v_n int;
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('equipo');
  perform l1.exigir_admin_mfa(s);
  select * into c from equipo.canal x where x.tenant_id = s.tenant and x.id = p_canal;
  if not found then raise exception 'El canal no existe' using errcode = '42501'; end if;
  a := equipo.ajuste_de(s.tenant);
  if c.tipo = 'directo' and not a.admin_modera_directos then
    raise exception 'La empresa no permite al administrador exportar mensajes directos' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_motivo, ''))) < 3 then raise exception 'Indica el motivo de la exportación' using errcode = '22023'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('n', m.n, 'fecha', m.creado_en, 'autor', equipo.nombre_corto(s.tenant, m.autor_user), 'estado', m.estado,
           'texto', case when m.estado = 'borrado' then null else m.texto end, 'adjuntos', (select count(*) from equipo.mensaje_adjunto j where j.mensaje_id = m.id)) order by m.n), '[]')::text,
         count(*)
    into v_txt, v_n from equipo.mensaje m
   where m.tenant_id = s.tenant and m.canal_id = p_canal and (p_desde is null or m.creado_en >= p_desde) and (p_hasta is null or m.creado_en < p_hasta);
  insert into equipo.exportacion (id, tenant_id, canal_id, desde, hasta, motivo, por_user, n_mensajes, huella)
  values (v_id, s.tenant, p_canal, p_desde, p_hasta, left(btrim(p_motivo), 500), s.usuario, v_n, sha256(convert_to(v_txt, 'UTF8')));
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'equipo.canal_exportado', 'equipo.canal', null,
    jsonb_build_object('canal', p_canal, 'exportacion', v_id, 'mensajes', v_n, 'huella', encode(sha256(convert_to(v_txt, 'UTF8')), 'hex'))::text);
  return jsonb_build_object('registro', v_id, 'mensajes', v_n, 'huella', encode(sha256(convert_to(v_txt, 'UTF8')), 'hex'), 'contenido', v_txt,
                            'canal', coalesce(c.nombre, 'Mensajes directos'));
end $$;

-- Retención (adaptada de la política de Rocket.Chat por tipo de sala con anulación por sala, y del archivado de Zulip): borra los
-- mensajes anteriores a la fecha, con sus archivos, y deja un registro de cuántos, sin ningún contenido.
create function equipo.purgar_canal(p_tenant uuid, p_canal uuid, p_antes timestamptz, p_respetar_fijados boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ids uuid[];
  v_arch int;
  v_msg int;
begin
  select coalesce(array_agg(m.id), '{}') into v_ids from equipo.mensaje m
   where m.tenant_id = p_tenant and m.canal_id = p_canal and m.creado_en < p_antes and not (p_respetar_fijados and m.fijado);
  if cardinality(v_ids) = 0 then return jsonb_build_object('mensajes', 0, 'archivos', 0); end if;
  delete from equipo.mensaje_adjunto where tenant_id = p_tenant and mensaje_id = any (v_ids);
  perform set_config('equipo.purga', 'on', true);
  with b as (delete from equipo.archivo f where f.tenant_id = p_tenant and f.ambito = 'chat' and f.entidad_id = any (v_ids) returning 1)
  select count(*) into v_arch from b;
  perform set_config('equipo.purga', 'off', true);
  with b as (delete from equipo.mensaje m where m.tenant_id = p_tenant and m.id = any (v_ids) returning 1) select count(*) into v_msg from b;
  insert into equipo.retencion_registro (tenant_id, canal_id, antes_de, n_mensajes, n_archivos) values (p_tenant, p_canal, p_antes, v_msg, v_arch);
  return jsonb_build_object('mensajes', v_msg, 'archivos', v_arch);
end $$;

create function equipo.aplicar_retencion(p_tenant uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a equipo.ajuste := equipo.ajuste_de(p_tenant);
  c record;
  v_dias int;
  v_r jsonb;
  v_msg int := 0;
  v_arch int := 0;
begin
  for c in select x.id, x.tipo, x.retencion_dias from equipo.canal x where x.tenant_id = p_tenant loop
    v_dias := coalesce(c.retencion_dias, case when c.tipo = 'directo' then a.retencion_directo_dias else a.retencion_canal_dias end);
    if v_dias is null then continue; end if;
    v_r := equipo.purgar_canal(p_tenant, c.id, now() - make_interval(days => v_dias), a.no_purgar_fijados);
    v_msg := v_msg + (v_r ->> 'mensajes')::int;
    v_arch := v_arch + (v_r ->> 'archivos')::int;
  end loop;
  return jsonb_build_object('mensajes', v_msg, 'archivos', v_arch);
end $$;

create function api.equipo_aplicar_retencion() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r jsonb;
begin
  perform app.exigir_modulo('equipo');
  perform l1.exigir_admin_mfa(s);
  r := equipo.aplicar_retencion(s.tenant);
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'equipo.retencion_aplicada', 'equipo.canal', null, r::text);
  return r;
end $$;

-- Para el planificador (pg_cron) o la función de borde: todos los clientes.
create function equipo.aplicar_retencion_todas() returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t record;
  v_n int := 0;
begin
  for t in select distinct c.tenant_id from equipo.canal c loop
    v_n := v_n + (equipo.aplicar_retencion(t.tenant_id) ->> 'mensajes')::int;
  end loop;
  return v_n;
end $$;

create function equipo.programar_retencion() returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if to_regnamespace('cron') is null then return 'sin_pg_cron'; end if;
  execute $c$select cron.schedule('equipo-retencion-chat', '41 3 * * *', 'select equipo.aplicar_retencion_todas()')$c$;
  execute $c$select cron.schedule('equipo-series', '7 4 * * *', 'select equipo.generar_series_todas()')$c$;
  return 'programada';
end $$;

create function equipo.generar_series_todas() returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r equipo.serie;
  v_n int := 0;
begin
  for r in select * from equipo.serie x where x.activa loop
    v_n := v_n + equipo.generar_serie(r, current_date + 14);
  end loop;
  return v_n;
end $$;
select equipo.programar_retencion();

-- Ajustes del cliente.
create function api.equipo_mi_ajuste() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a equipo.ajuste := equipo.ajuste_de(s.tenant);
begin
  return jsonb_build_object('chat_activo', a.chat_activo, 'directos_activos', a.directos_activos, 'retencion_canal_dias', a.retencion_canal_dias,
    'retencion_directo_dias', a.retencion_directo_dias, 'no_purgar_fijados', a.no_purgar_fijados, 'admin_modera_directos', a.admin_modera_directos,
    'supervisor_modera', a.supervisor_modera, 'max_menciones_todos', a.max_menciones_todos, 'editar_mensaje_min', a.editar_mensaje_min,
    'avisos_por_correo', a.avisos_por_correo);
end $$;

create function api.equipo_guardar_ajuste(p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a equipo.ajuste;
begin
  perform app.exigir_modulo('equipo');
  perform l1.exigir_admin_mfa(s);
  a := equipo.ajuste_de(s.tenant);
  insert into equipo.ajuste (tenant_id, chat_activo, directos_activos, retencion_canal_dias, retencion_directo_dias, no_purgar_fijados, admin_modera_directos,
                             supervisor_modera, max_menciones_todos, editar_mensaje_min, avisos_por_correo, actualizado_por)
  values (s.tenant,
    coalesce((p_datos ->> 'chat_activo')::boolean, a.chat_activo), coalesce((p_datos ->> 'directos_activos')::boolean, a.directos_activos),
    case when p_datos ? 'retencion_canal_dias' then nullif(p_datos ->> 'retencion_canal_dias', '')::int else a.retencion_canal_dias end,
    case when p_datos ? 'retencion_directo_dias' then nullif(p_datos ->> 'retencion_directo_dias', '')::int else a.retencion_directo_dias end,
    coalesce((p_datos ->> 'no_purgar_fijados')::boolean, a.no_purgar_fijados), coalesce((p_datos ->> 'admin_modera_directos')::boolean, a.admin_modera_directos),
    coalesce((p_datos ->> 'supervisor_modera')::boolean, a.supervisor_modera), coalesce((p_datos ->> 'max_menciones_todos')::int, a.max_menciones_todos),
    coalesce((p_datos ->> 'editar_mensaje_min')::int, a.editar_mensaje_min), coalesce((p_datos ->> 'avisos_por_correo')::boolean, a.avisos_por_correo), s.usuario)
  on conflict (tenant_id) do update set chat_activo = excluded.chat_activo, directos_activos = excluded.directos_activos, retencion_canal_dias = excluded.retencion_canal_dias,
     retencion_directo_dias = excluded.retencion_directo_dias, no_purgar_fijados = excluded.no_purgar_fijados, admin_modera_directos = excluded.admin_modera_directos,
     supervisor_modera = excluded.supervisor_modera, max_menciones_todos = excluded.max_menciones_todos, editar_mensaje_min = excluded.editar_mensaje_min,
     avisos_por_correo = excluded.avisos_por_correo, actualizado_por = excluded.actualizado_por, actualizado_en = now();
  return api.equipo_mi_ajuste();
end $$;

-- Canal de la lista de administración (moderación): todos los que puede moderar quien llama, con tamaño y actividad.
create function api.equipo_canales_gestion() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  perform equipo.exigir_publicar(s, null) where s.rol = 'admin_tenant';
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'tipo', c.tipo, 'nombre', coalesce(c.nombre, 'Mensajes directos'), 'sede_id', c.sede_id,
      'equipo_id', c.equipo_id, 'proyecto_id', c.proyecto_id, 'automatico', c.automatico, 'solo_lectura', c.solo_lectura, 'bloqueado', c.bloqueado, 'retencion_dias', c.retencion_dias,
      'miembros', (select count(*) from equipo.canal_miembro m where m.canal_id = c.id and m.salio_en is null),
      'mensajes', c.ultimo_n, 'ultimo_en', c.ultimo_en, 'archivado_en', c.archivado_en, 'soy_miembro', equipo.soy_miembro(c.id)) order by c.tipo, c.nombre)
    from equipo.canal c where c.tenant_id = s.tenant and equipo.puedo_moderar(c.id)), '[]');
end $$;

create function api.equipo_archivar_canal(p_canal uuid, p_archivar boolean default true) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c equipo.canal;
begin
  perform app.exigir_modulo('equipo');
  select * into c from equipo.canal x where x.tenant_id = s.tenant and x.id = p_canal;
  if not found then raise exception 'El canal no existe' using errcode = '42501'; end if;
  if c.tipo = 'directo' then raise exception 'Un mensaje directo no se archiva' using errcode = '22023'; end if;
  perform equipo.exigir_publicar(s, c.sede_id);
  update equipo.canal set archivado_en = case when coalesce(p_archivar, true) then clock_timestamp() else null end where tenant_id = s.tenant and id = p_canal;
  return true;
end $$;

create function api.equipo_ajustar_canal(p_canal uuid, p_datos jsonb) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c equipo.canal;
begin
  perform app.exigir_modulo('equipo');
  select * into c from equipo.canal x where x.tenant_id = s.tenant and x.id = p_canal;
  if not found or c.tipo = 'directo' then raise exception 'El canal no existe' using errcode = '42501'; end if;
  perform equipo.exigir_publicar(s, c.sede_id);
  update equipo.canal set
    nombre = coalesce(left(nullif(btrim(coalesce(p_datos ->> 'nombre', '')), ''), 80), nombre),
    descripcion = case when p_datos ? 'descripcion' then nullif(left(btrim(coalesce(p_datos ->> 'descripcion', '')), 500), '') else descripcion end,
    solo_lectura = coalesce((p_datos ->> 'solo_lectura')::boolean, solo_lectura),
    bloqueado = coalesce((p_datos ->> 'bloqueado')::boolean, bloqueado),
    retencion_dias = case when p_datos ? 'retencion_dias' then nullif(p_datos ->> 'retencion_dias', '')::int else retencion_dias end
   where tenant_id = s.tenant and id = p_canal;
  return true;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 8. Formularios simples (inspección, incidencia, checklist)
-- ---------------------------------------------------------------------------------------------

create table equipo.formulario (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 100),
  tipo text not null default 'checklist' check (tipo in ('inspeccion', 'incidencia', 'checklist', 'otro')),
  descripcion text check (descripcion is null or length(descripcion) <= 1000),
  sede_id uuid,
  version int not null default 1,
  campos jsonb not null default '[]' check (jsonb_typeof(campos) = 'array' and jsonb_array_length(campos) between 1 and 60),
  roles text[] not null default array['operario', 'supervisor', 'admin_tenant', 'dispatcher'],
  activo boolean not null default true,
  creado_por_user uuid,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, nombre)
);

create table equipo.formulario_version (
  tenant_id uuid not null,
  formulario_id uuid not null,
  version int not null,
  campos jsonb not null,
  creada_en timestamptz not null default now(),
  primary key (formulario_id, version),
  foreign key (tenant_id, formulario_id) references equipo.formulario (tenant_id, id) on delete cascade
);
create trigger solo_insercion before update on equipo.formulario_version for each row execute function equipo.solo_insercion();

create table equipo.respuesta (
  id uuid primary key,
  tenant_id uuid not null,
  formulario_id uuid not null,
  version int not null,
  sede_id uuid,
  autor_user uuid not null,
  valores jsonb not null,
  tarea_id uuid,
  visita_id uuid,
  turno_ref uuid,
  hora_cliente timestamptz,
  creada_en timestamptz not null default clock_timestamp(),
  estado text not null default 'enviada' check (estado in ('enviada', 'revisada')),
  revisada_por uuid,
  revisada_en timestamptz,
  foreign key (tenant_id, formulario_id) references equipo.formulario (tenant_id, id) on delete restrict,
  foreign key (formulario_id, version) references equipo.formulario_version (formulario_id, version),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on equipo.respuesta (tenant_id, formulario_id, creada_en);

create table equipo.respuesta_archivo (
  tenant_id uuid not null,
  respuesta_id uuid not null,
  campo_id text not null,
  archivo_id uuid not null,
  primary key (respuesta_id, archivo_id),
  foreign key (tenant_id, respuesta_id) references equipo.respuesta (tenant_id, id) on delete cascade,
  foreign key (tenant_id, archivo_id) references equipo.archivo (tenant_id, id)
);

-- Normaliza los campos: tipos conocidos, identificadores únicos, opciones para las preguntas de elegir.
create function equipo.campos_normalizar(p_campos jsonb) returns jsonb
language plpgsql volatile set search_path = pg_catalog, pg_temp
as $$
declare
  e jsonb;
  v jsonb := '[]';
  i int := 0;
  v_id text;
  v_tipo text;
  v_opc jsonb;
  v_vistos text[] := '{}';
begin
  if p_campos is null or jsonb_typeof(p_campos) <> 'array' or jsonb_array_length(p_campos) = 0 then
    raise exception 'El formulario necesita al menos una pregunta' using errcode = '22023';
  end if;
  if jsonb_array_length(p_campos) > 60 then raise exception 'Un formulario admite hasta 60 preguntas' using errcode = '22023'; end if;
  for e in select * from jsonb_array_elements(p_campos) loop
    i := i + 1;
    v_tipo := e ->> 'tipo';
    if v_tipo not in ('texto', 'nota', 'numero', 'si_no', 'opcion', 'multiple', 'fecha', 'foto', 'firma', 'aprobado') then
      raise exception 'Tipo de pregunta no válido: %', coalesce(v_tipo, 'sin tipo') using errcode = '22023';
    end if;
    if length(btrim(coalesce(e ->> 'etiqueta', ''))) = 0 then raise exception 'La pregunta % necesita un texto', i using errcode = '22023'; end if;
    v_id := lower(regexp_replace(coalesce(nullif(e ->> 'id', ''), 'c' || i), '[^a-zA-Z0-9_]', '', 'g'));
    if v_id = '' or length(v_id) > 40 or v_id = any (v_vistos) then v_id := 'c' || i || '_' || substr(md5(random()::text), 1, 4); end if;
    v_vistos := v_vistos || v_id;
    v_opc := '[]';
    if v_tipo in ('opcion', 'multiple') then
      select coalesce(jsonb_agg(left(btrim(o), 80)), '[]') into v_opc from jsonb_array_elements_text(coalesce(e -> 'opciones', '[]')) o where length(btrim(o)) > 0;
      if jsonb_array_length(v_opc) < 2 or jsonb_array_length(v_opc) > 30 then raise exception 'La pregunta «%» necesita entre 2 y 30 opciones', e ->> 'etiqueta' using errcode = '22023'; end if;
    end if;
    v := v || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id', v_id, 'tipo', v_tipo, 'etiqueta', left(btrim(e ->> 'etiqueta'), 120),
        'obligatorio', coalesce((e ->> 'obligatorio')::boolean, false), 'ayuda', nullif(left(btrim(coalesce(e ->> 'ayuda', '')), 200), ''),
        'opciones', case when v_tipo in ('opcion', 'multiple') then v_opc else null end,
        'min', case when v_tipo = 'numero' then (e -> 'min') else null end, 'max', case when v_tipo = 'numero' then (e -> 'max') else null end)));
  end loop;
  return v;
end $$;

create function api.equipo_guardar_formulario(p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := nullif(p_datos ->> 'id', '')::uuid;
  v_sede uuid := nullif(p_datos ->> 'sede_id', '')::uuid;
  v_campos jsonb;
  f equipo.formulario;
  v_ver int;
  v_roles text[];
begin
  perform app.exigir_modulo('equipo');
  if v_id is null then raise exception 'Falta el identificador del formulario' using errcode = '22023'; end if;
  perform equipo.exigir_publicar(s, v_sede);
  if length(btrim(coalesce(p_datos ->> 'nombre', ''))) = 0 then raise exception 'El formulario necesita un nombre' using errcode = '22023'; end if;
  v_campos := equipo.campos_normalizar(p_datos -> 'campos');
  v_roles := coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(p_datos -> 'roles', '[]')) x where x in ('operario', 'supervisor', 'admin_tenant', 'dispatcher')),
                      array['operario', 'supervisor', 'admin_tenant', 'dispatcher']);
  if cardinality(v_roles) = 0 then v_roles := array['operario', 'supervisor', 'admin_tenant', 'dispatcher']; end if;
  select * into f from equipo.formulario x where x.id = v_id;
  if found and f.tenant_id <> s.tenant then raise exception 'Identificador en uso' using errcode = '42501'; end if;
  if not found then
    insert into equipo.formulario (id, tenant_id, nombre, tipo, descripcion, sede_id, campos, roles, activo, creado_por_user)
    values (v_id, s.tenant, left(btrim(p_datos ->> 'nombre'), 100), coalesce(nullif(p_datos ->> 'tipo', ''), 'checklist'), nullif(left(btrim(coalesce(p_datos ->> 'descripcion', '')), 1000), ''),
            v_sede, v_campos, v_roles, coalesce((p_datos ->> 'activo')::boolean, true), s.usuario);
    insert into equipo.formulario_version (tenant_id, formulario_id, version, campos) values (s.tenant, v_id, 1, v_campos);
    v_ver := 1;
  else
    v_ver := f.version + case when f.campos is distinct from v_campos then 1 else 0 end;
    update equipo.formulario set nombre = left(btrim(p_datos ->> 'nombre'), 100), tipo = coalesce(nullif(p_datos ->> 'tipo', ''), tipo),
           descripcion = nullif(left(btrim(coalesce(p_datos ->> 'descripcion', '')), 1000), ''), sede_id = v_sede, campos = v_campos, roles = v_roles,
           activo = coalesce((p_datos ->> 'activo')::boolean, activo), version = v_ver, actualizado_en = now()
     where tenant_id = s.tenant and id = v_id;
    if v_ver > f.version then insert into equipo.formulario_version (tenant_id, formulario_id, version, campos) values (s.tenant, v_id, v_ver, v_campos); end if;
  end if;
  return jsonb_build_object('id', v_id, 'version', v_ver);
end $$;

create function equipo.ve_respuesta(p_tenant uuid, p_sede uuid, p_autor uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select p_tenant = app.current_tenant_id() and (
    app.current_rol() in ('admin_tenant', 'dispatcher') or p_autor = auth.uid()
    or (app.current_rol() = 'supervisor' and p_sede is not null and p_sede = any (app.current_sedes())))
$$;
create function equipo.ve_respuesta_id(p_respuesta uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select exists (select 1 from equipo.respuesta r where r.id = p_respuesta and equipo.ve_respuesta(r.tenant_id, r.sede_id, r.autor_user)) $$;

-- Nombre completo si quien pregunta tiene derecho a verlo; si no, el nombre corto.
create function equipo.nombre_para_gestor(p_tenant uuid, p_user uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare v_id uuid; v text;
begin
  select t.id into v_id from core.trabajador t where t.tenant_id = p_tenant and t.user_id = p_user order by t.creado_en limit 1;
  if v_id is not null then v := core.nombre_de(v_id); end if;
  return coalesce(v, equipo.nombre_corto(p_tenant, p_user));
end $$;

-- Una respuesta se valida contra la definición vigente: obligatorias, tipos, opciones y límites.
create function equipo.validar_respuesta(p_campos jsonb, p_valores jsonb, p_archivos_por_campo jsonb) returns jsonb
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  c jsonb;
  v jsonb;
  v_id text;
  v_out jsonb := '{}';
  v_txt text;
  v_num numeric;
  o text;
begin
  for c in select * from jsonb_array_elements(p_campos) loop
    v_id := c ->> 'id';
    v := p_valores -> v_id;
    if c ->> 'tipo' in ('foto', 'firma') then
      if coalesce((c ->> 'obligatorio')::boolean, false) and coalesce((p_archivos_por_campo ->> v_id)::int, 0) = 0 then
        raise exception 'Falta la %: «%»', case c ->> 'tipo' when 'foto' then 'foto' else 'firma' end, c ->> 'etiqueta' using errcode = '22023';
      end if;
      continue;
    end if;
    if v is null or v = 'null'::jsonb or (jsonb_typeof(v) = 'string' and length(btrim(v #>> '{}')) = 0) or (jsonb_typeof(v) = 'array' and jsonb_array_length(v) = 0) then
      if coalesce((c ->> 'obligatorio')::boolean, false) then raise exception 'Falta responder: «%»', c ->> 'etiqueta' using errcode = '22023'; end if;
      continue;
    end if;
    case c ->> 'tipo'
      when 'texto' then
        if jsonb_typeof(v) <> 'string' or length(v #>> '{}') > 300 then raise exception 'Respuesta demasiado larga: «%»', c ->> 'etiqueta' using errcode = '22023'; end if;
      when 'nota' then
        if jsonb_typeof(v) <> 'string' or length(v #>> '{}') > 3000 then raise exception 'Respuesta demasiado larga: «%»', c ->> 'etiqueta' using errcode = '22023'; end if;
      when 'numero' then
        begin v_num := (v #>> '{}')::numeric; exception when others then raise exception 'Debe ser un número: «%»', c ->> 'etiqueta' using errcode = '22023'; end;
        if c ? 'min' and v_num < (c ->> 'min')::numeric then raise exception '«%» no puede ser menor que %', c ->> 'etiqueta', c ->> 'min' using errcode = '22023'; end if;
        if c ? 'max' and v_num > (c ->> 'max')::numeric then raise exception '«%» no puede ser mayor que %', c ->> 'etiqueta', c ->> 'max' using errcode = '22023'; end if;
        v := to_jsonb(v_num);
      when 'si_no' then
        if jsonb_typeof(v) <> 'boolean' then raise exception 'Debe ser sí o no: «%»', c ->> 'etiqueta' using errcode = '22023'; end if;
      when 'opcion' then
        if jsonb_typeof(v) <> 'string' or not (c -> 'opciones') ? (v #>> '{}') then raise exception 'Opción no válida en «%»', c ->> 'etiqueta' using errcode = '22023'; end if;
      when 'multiple' then
        if jsonb_typeof(v) <> 'array' then raise exception 'Debe ser una lista en «%»', c ->> 'etiqueta' using errcode = '22023'; end if;
        for o in select * from jsonb_array_elements_text(v) loop
          if not (c -> 'opciones') ? o then raise exception 'Opción no válida en «%»', c ->> 'etiqueta' using errcode = '22023'; end if;
        end loop;
      when 'fecha' then
        begin perform (v #>> '{}')::date; exception when others then raise exception 'Fecha no válida en «%»', c ->> 'etiqueta' using errcode = '22023'; end;
      when 'aprobado' then
        if jsonb_typeof(v) <> 'string' or (v #>> '{}') not in ('ok', 'fallo', 'na') then raise exception 'Debe ser correcto, fallo o no aplica: «%»', c ->> 'etiqueta' using errcode = '22023'; end if;
      else null;
    end case;
    v_out := v_out || jsonb_build_object(v_id, v);
  end loop;
  return v_out;
end $$;

create function api.equipo_responder_formulario(p_id uuid, p_formulario uuid, p_valores jsonb, p_archivos jsonb default '[]', p_sede uuid default null,
                                                p_vinculo jsonb default '{}', p_hora_cliente timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f equipo.formulario;
  r equipo.respuesta;
  v_sede uuid;
  v_vals jsonb;
  v_por_campo jsonb := '{}';
  e jsonb;
  v_tarea uuid := nullif(p_vinculo ->> 'tarea_id', '')::uuid;
  v_visita uuid := nullif(p_vinculo ->> 'visita_id', '')::uuid;
  v_turno uuid := nullif(p_vinculo ->> 'turno_ref', '')::uuid;
  v_id uuid;
  v_ids uuid[];
  v_campo text;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_participante(s);
  if p_id is null then raise exception 'Falta el identificador de la respuesta' using errcode = '22023'; end if;
  select * into r from equipo.respuesta x where x.id = p_id;
  if found then
    if r.tenant_id <> s.tenant or r.autor_user <> s.usuario or r.formulario_id <> p_formulario then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    return jsonb_build_object('id', r.id, 'repetido', true);
  end if;
  select * into f from equipo.formulario x where x.tenant_id = s.tenant and x.id = p_formulario;
  if not found or not f.activo then raise exception 'El formulario no existe o está desactivado' using errcode = '42501'; end if;
  if not (s.rol::text = any (f.roles)) then raise exception 'Tu rol no rellena este formulario' using errcode = '42501'; end if;
  v_sede := coalesce(f.sede_id, p_sede, (select t.sede_id from core.trabajador t where t.tenant_id = s.tenant and t.user_id = s.usuario order by t.creado_en limit 1));
  if s.rol in ('operario', 'supervisor') and f.sede_id is not null and not coalesce(f.sede_id = any (s.sedes), false) then
    raise exception 'Este formulario es de otra sede' using errcode = '42501';
  end if;
  if v_sede is not null and not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = v_sede) then raise exception 'La sede no pertenece al cliente' using errcode = '42501'; end if;
  if v_tarea is not null and not (equipo.gestiona_tarea(v_tarea) or equipo.soy_asignado(v_tarea)) then raise exception 'La tarea no existe o no es tuya' using errcode = '42501'; end if;
  if v_visita is not null and not exists (select 1 from act.visita v where v.tenant_id = s.tenant and v.id = v_visita) then raise exception 'La visita no existe en el cliente' using errcode = '42501'; end if;
  if v_turno is not null and not exists (select 1 from l4.turnos_vigentes(s.tenant) v where v.turno_ref = v_turno) then raise exception 'El turno no existe o ya no está publicado' using errcode = '42501'; end if;
  -- Archivos por campo: [{id, b64, nombre, campo}].
  for e in select * from jsonb_array_elements(coalesce(p_archivos, '[]')) loop
    v_campo := e ->> 'campo';
    if not exists (select 1 from jsonb_array_elements(f.campos) c where c ->> 'id' = v_campo and c ->> 'tipo' in ('foto', 'firma')) then
      raise exception 'El archivo no corresponde a ninguna pregunta de foto o firma' using errcode = '22023';
    end if;
    v_por_campo := v_por_campo || jsonb_build_object(v_campo, coalesce((v_por_campo ->> v_campo)::int, 0) + 1);
  end loop;
  v_vals := equipo.validar_respuesta(f.campos, coalesce(p_valores, '{}'), v_por_campo);
  insert into equipo.respuesta (id, tenant_id, formulario_id, version, sede_id, autor_user, valores, tarea_id, visita_id, turno_ref, hora_cliente)
  values (p_id, s.tenant, p_formulario, f.version, v_sede, s.usuario, v_vals, v_tarea, v_visita, v_turno, p_hora_cliente);
  for e in select * from jsonb_array_elements(coalesce(p_archivos, '[]')) loop
    v_id := equipo.archivo_guardar(s.tenant, s.usuario, 'formulario', p_id, e);
    insert into equipo.respuesta_archivo (tenant_id, respuesta_id, campo_id, archivo_id) values (s.tenant, p_id, e ->> 'campo', v_id);
  end loop;
  return jsonb_build_object('id', p_id, 'version', f.version, 'repetido', false);
end $$;

create function api.equipo_revisar_respuesta(p_respuesta uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r equipo.respuesta;
begin
  perform app.exigir_modulo('equipo');
  select * into r from equipo.respuesta x where x.tenant_id = s.tenant and x.id = p_respuesta;
  if not found then raise exception 'La respuesta no existe' using errcode = '42501'; end if;
  if s.rol = 'dispatcher' or s.rol = 'operario' or not equipo.ve_respuesta(s.tenant, r.sede_id, r.autor_user) then raise exception 'No puedes revisar esta respuesta' using errcode = '42501'; end if;
  perform equipo.exigir_publicar(s, case when s.rol = 'supervisor' then r.sede_id else null end);
  update equipo.respuesta set estado = 'revisada', revisada_por = s.usuario, revisada_en = clock_timestamp() where tenant_id = s.tenant and id = p_respuesta;
  return true;
end $$;

-- Respuestas de un formulario para consulta y exportación: cada fila con su versión; las definiciones de cada versión van aparte.
create function api.equipo_respuestas(p_formulario uuid, p_desde timestamptz default null, p_hasta timestamptz default null, p_limite int default 2000) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f equipo.formulario;
begin
  select * into f from equipo.formulario x where x.tenant_id = s.tenant and x.id = p_formulario;
  if not found then raise exception 'El formulario no existe' using errcode = '42501'; end if;
  return jsonb_build_object(
    'formulario', jsonb_build_object('id', f.id, 'nombre', f.nombre, 'tipo', f.tipo, 'version', f.version),
    'versiones', coalesce((select jsonb_object_agg(v.version::text, v.campos) from equipo.formulario_version v where v.formulario_id = p_formulario), '{}'),
    'filas', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'version', r.version, 'sede_id', r.sede_id, 'autor', equipo.nombre_para_gestor(s.tenant, r.autor_user),
              'mia', r.autor_user = s.usuario, 'creada_en', r.creada_en, 'valores', r.valores, 'estado', r.estado, 'tarea_id', r.tarea_id, 'visita_id', r.visita_id, 'turno_ref', r.turno_ref,
              'archivos', coalesce((select jsonb_agg(jsonb_build_object('id', a.archivo_id, 'campo', a.campo_id)) from equipo.respuesta_archivo a where a.respuesta_id = r.id), '[]'))
              order by r.creada_en desc)
        from (select * from equipo.respuesta x where x.tenant_id = s.tenant and x.formulario_id = p_formulario
                 and equipo.ve_respuesta(x.tenant_id, x.sede_id, x.autor_user)
                 and (p_desde is null or x.creada_en >= p_desde) and (p_hasta is null or x.creada_en < p_hasta)
               order by x.creada_en desc limit least(greatest(coalesce(p_limite, 2000), 1), 5000)) r), '[]'));
end $$;

-- ---------------------------------------------------------------------------------------------
-- 9. Lecturas compuestas
-- ---------------------------------------------------------------------------------------------

-- Tareas de quien llama, con sus puntos y su avance, para el Inicio y la pantalla de tareas (y la copia local).
create function api.equipo_mis_tareas(p_hasta timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  return coalesce((
    select jsonb_agg(x.o order by x.orden_estado, x.vence, x.titulo) from (
      select distinct on (t.id) t.titulo, t.vence_en as vence, case a.estado when 'en_curso' then 0 when 'pendiente' then 1 else 2 end as orden_estado,
        jsonb_build_object(
          'id', t.id, 'titulo', t.titulo, 'descripcion', t.descripcion, 'tipo', t.tipo, 'prioridad', t.prioridad, 'sede_id', t.sede_id,
          'comienza_en', t.comienza_en, 'vence_en', t.vence_en, 'foto_obligatoria', t.foto_obligatoria, 'nota_obligatoria', t.nota_obligatoria, 'firma', t.firma,
          'modo', t.modo, 'estado', t.estado, 'mi_estado', a.estado, 'mi_nota', a.nota, 'rechazo_motivo', a.rechazo_motivo, 'terminada_en', a.terminada_en,
          'verificada', a.verificada_en is not null, 'mision_id', t.mision_id, 'mision', (select m.nombre from equipo.mision m where m.id = t.mision_id),
          'turno_ref', t.turno_ref, 'visita_id', t.visita_id, 'vencida', a.estado in ('pendiente', 'en_curso') and t.vence_en < now(),
          'n_fotos', (select count(*) from equipo.tarea_evento_archivo ea join equipo.tarea_evento e on e.id = ea.evento_id where e.tarea_id = t.id and e.worker_ref = a.worker_ref),
          'firmada', a.firma_id is not null,
          'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'texto', i.texto, 'obligatorio', i.obligatorio, 'foto_obligatoria', i.foto_obligatoria,
                       'nota_obligatoria', i.nota_obligatoria, 'hecho', coalesce(z.hecho, false), 'nota', z.nota,
                       'n_fotos', (select count(*) from equipo.tarea_evento_archivo ea join equipo.tarea_evento e on e.id = ea.evento_id where e.tarea_id = t.id and e.worker_ref = a.worker_ref and ea.item_id = i.id)) order by i.orden)
                       from equipo.tarea_item i left join equipo.tarea_item_estado z on z.item_id = i.id and z.worker_ref = a.worker_ref and z.tarea_id = t.id
                      where i.tarea_id = t.id), '[]'),
          'comentarios', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'texto', e.nota, 'creado_en', e.creado_en, 'mio', e.por_user = s.usuario,
                       'autor', equipo.nombre_corto(s.tenant, e.por_user)) order by e.creado_en)
                       from equipo.tarea_evento e where e.tarea_id = t.id and e.tipo = 'comentar'), '[]')) as o
        from equipo.tarea_asignado a
        join equipo.tarea t on t.tenant_id = a.tenant_id and t.id = a.tarea_id
       where a.tenant_id = s.tenant and a.worker_ref = any (equipo.mis_workers()) and t.archivada_en is null
         and (a.estado in ('pendiente', 'en_curso') or a.terminada_en >= now() - interval '3 days')
         and (p_hasta is null or t.comienza_en is null or t.comienza_en <= p_hasta)
       order by t.id, a.estado) x), '[]');
end $$;

create function api.equipo_tarea_detalle(p_tarea uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t equipo.tarea;
  v_gestor boolean := equipo.gestiona_tarea(p_tarea);
begin
  select * into t from equipo.tarea x where x.tenant_id = s.tenant and x.id = p_tarea;
  if not found or not (v_gestor or equipo.soy_asignado(p_tarea)) then raise exception 'La tarea no existe' using errcode = '42501'; end if;
  return jsonb_build_object(
    'tarea', jsonb_build_object('id', t.id, 'titulo', t.titulo, 'descripcion', t.descripcion, 'tipo', t.tipo, 'prioridad', t.prioridad, 'sede_id', t.sede_id,
        'comienza_en', t.comienza_en, 'vence_en', t.vence_en, 'foto_obligatoria', t.foto_obligatoria, 'nota_obligatoria', t.nota_obligatoria, 'firma', t.firma, 'modo', t.modo,
        'estado', t.estado, 'mision_id', t.mision_id, 'mision', (select m.nombre from equipo.mision m where m.id = t.mision_id), 'turno_ref', t.turno_ref, 'visita_id', t.visita_id,
        'serie_id', t.serie_id, 'rep_modo', t.rep_modo, 'rep_cada', t.rep_cada, 'rep_unidad', t.rep_unidad, 'rep_base', t.rep_base, 'rep_hasta', t.rep_hasta, 'rep_estado', t.rep_estado,
        'rep_siguiente', t.rep_siguiente, 'rep_origen', t.rep_origen, 'creada_en', t.creada_en, 'cerrada_en', t.cerrada_en, 'verificada_en', t.verificada_en, 'archivada_en', t.archivada_en),
    'destinos', case when v_gestor then coalesce((select jsonb_agg(jsonb_build_object('tipo', d.tipo, 'ref', d.ref)) from equipo.tarea_destino d where d.tarea_id = p_tarea), '[]') else '[]'::jsonb end,
    'asignados', coalesce((select jsonb_agg(jsonb_build_object('worker_ref', a.worker_ref, 'estado', a.estado, 'iniciada_en', a.iniciada_en, 'terminada_en', a.terminada_en,
          'nota', a.nota, 'rechazo_motivo', a.rechazo_motivo, 'verificada_en', a.verificada_en, 'firma_id', a.firma_id) order by a.asignada_en)
        from equipo.tarea_asignado a where a.tarea_id = p_tarea and (v_gestor or a.worker_ref = any (equipo.mis_workers()))), '[]'),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'texto', i.texto, 'obligatorio', i.obligatorio, 'foto_obligatoria', i.foto_obligatoria, 'nota_obligatoria', i.nota_obligatoria,
          'estados', coalesce((select jsonb_agg(jsonb_build_object('worker_ref', z.worker_ref, 'hecho', z.hecho, 'nota', z.nota, 'hecho_en', z.hecho_en))
                     from equipo.tarea_item_estado z where z.item_id = i.id and (v_gestor or z.worker_ref = any (equipo.mis_workers()))), '[]')) order by i.orden)
        from equipo.tarea_item i where i.tarea_id = p_tarea), '[]'),
    'eventos', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'tipo', e.tipo, 'worker_ref', e.worker_ref, 'item_id', e.item_id, 'hecho', e.hecho, 'nota', e.nota,
          'creado_en', e.creado_en, 'hora_cliente', e.hora_cliente, 'autor', equipo.nombre_corto(s.tenant, e.por_user), 'firma_id', e.firma_id,
          'archivos', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nombre', f.nombre, 'mime', f.mime, 'bytes', f.bytes, 'item_id', ea.item_id))
                   from equipo.tarea_evento_archivo ea join equipo.archivo f on f.id = ea.archivo_id where ea.evento_id = e.id), '[]')) order by e.creado_en)
        from equipo.tarea_evento e where e.tarea_id = p_tarea and (v_gestor or e.worker_ref is null or e.worker_ref = any (equipo.mis_workers()))), '[]'));
end $$;

create function api.equipo_mision_detalle(p_mision uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  m equipo.mision;
begin
  select * into m from equipo.mision x where x.tenant_id = s.tenant and x.id = p_mision;
  if not found or s.rol = 'operario' then raise exception 'La misión no existe' using errcode = '42501'; end if;
  if s.rol = 'supervisor' and not (m.sede_id = any (s.sedes) or m.creada_por_user = s.usuario or m.responsable_worker = any (equipo.mis_workers())) then
    raise exception 'La misión no existe' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'mision', jsonb_build_object('id', m.id, 'nombre', m.nombre, 'descripcion', m.descripcion, 'sede_id', m.sede_id, 'proyecto_id', m.proyecto_id,
        'proyecto', (select p.nombre from horario.proyecto p where p.id = m.proyecto_id), 'cliente', (select p.cliente from horario.proyecto p where p.id = m.proyecto_id),
        'responsable_worker', m.responsable_worker, 'estado', m.estado, 'prioridad', m.prioridad, 'inicio', m.inicio, 'fin_prevista', m.fin_prevista, 'color', m.color, 'creada_en', m.creada_en, 'cerrada_en', m.cerrada_en),
    'avance', equipo.avance_mision(s.tenant, p_mision),
    'tareas', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo, 'estado', t.estado, 'prioridad', t.prioridad, 'vence_en', t.vence_en,
          'vencida', t.estado in ('pendiente', 'en_curso') and t.vence_en < now(), 'asignados', (select count(*) from equipo.tarea_asignado a where a.tarea_id = t.id),
          'hechas', (select count(*) from equipo.tarea_asignado a where a.tarea_id = t.id and a.estado = 'hecha')) order by t.vence_en nulls last, t.titulo)
        from equipo.tarea t where t.tenant_id = s.tenant and t.mision_id = p_mision and t.archivada_en is null), '[]'),
    'notas', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'texto', n.texto, 'creada_en', n.creada_en, 'autor', equipo.nombre_corto(s.tenant, n.autor_user)) order by n.creada_en desc)
        from equipo.mision_nota n where n.mision_id = p_mision), '[]'));
end $$;

create function api.equipo_aviso_detalle(p_aviso uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a equipo.aviso;
begin
  select * into a from equipo.aviso x where x.tenant_id = s.tenant and x.id = p_aviso;
  if not found or not (equipo.gestiona_aviso(p_aviso) or equipo.soy_destinatario(p_aviso)) then raise exception 'El aviso no existe' using errcode = '42501'; end if;
  return jsonb_build_object('id', a.id, 'titulo', a.titulo, 'cuerpo', a.cuerpo, 'nivel', a.nivel, 'estado', a.estado, 'sede_id', a.sede_id, 'fijado', a.fijado,
    'acuse_obligatorio', a.acuse_obligatorio, 'publicado_en', a.publicado_en, 'caduca_en', a.caduca_en, 'autor', equipo.nombre_corto(s.tenant, a.creado_por_user),
    'destinos', case when equipo.gestiona_aviso(p_aviso) then coalesce((select jsonb_agg(jsonb_build_object('tipo', d.tipo, 'ref', d.ref, 'rol', d.rol)) from equipo.aviso_destino d where d.aviso_id = p_aviso), '[]') else '[]'::jsonb end,
    'adjuntos', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nombre', f.nombre, 'mime', f.mime, 'bytes', f.bytes) order by j.orden)
        from equipo.aviso_adjunto j join equipo.archivo f on f.id = j.archivo_id where j.aviso_id = p_aviso), '[]'));
end $$;

-- Foto, documento o firma como texto data:, solo para quien ve lo que lo contiene.
create function equipo.puede_ver_entidad(p_tenant uuid, p_ambito text, p_entidad uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare v_canal uuid;
begin
  if p_tenant is distinct from app.current_tenant_id() or app.current_rol() is null or app.current_rol() = 'superadmin' then return false; end if;
  if p_ambito = 'tarea' then return equipo.gestiona_tarea(p_entidad) or equipo.soy_asignado(p_entidad);
  elsif p_ambito = 'aviso' then return equipo.gestiona_aviso(p_entidad) or equipo.soy_destinatario(p_entidad);
  elsif p_ambito = 'chat' then
    select m.canal_id into v_canal from equipo.mensaje m where m.id = p_entidad;
    return v_canal is not null and (equipo.soy_miembro(v_canal) or equipo.puedo_moderar(v_canal));
  elsif p_ambito = 'formulario' then return equipo.ve_respuesta_id(p_entidad);
  elsif p_ambito = 'plantilla' then return app.current_rol() in ('admin_tenant', 'supervisor', 'dispatcher');
  end if;
  return false;
end $$;

create function api.equipo_archivo(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f equipo.archivo;
  g equipo.firma;
begin
  select * into f from equipo.archivo x where x.tenant_id = s.tenant and x.id = p_id;
  if found then
    if not equipo.puede_ver_entidad(s.tenant, f.ambito, f.entidad_id) then return null; end if;
    return jsonb_build_object('id', f.id, 'mime', f.mime, 'nombre', f.nombre, 'bytes', f.bytes, 'huella', encode(f.huella, 'hex'),
                              'datos', 'data:' || f.mime || ';base64,' || encode(f.datos, 'base64'));
  end if;
  select * into g from equipo.firma x where x.tenant_id = s.tenant and x.id = p_id;
  if found and (exists (select 1 from equipo.tarea_asignado a where a.firma_id = g.id and (equipo.gestiona_tarea(a.tarea_id) or a.worker_ref = any (equipo.mis_workers())))) then
    return jsonb_build_object('id', g.id, 'mime', 'image/png', 'nombre', g.nombre_firmante, 'bytes', octet_length(g.png), 'huella', encode(g.huella, 'hex'),
                              'datos', 'data:image/png;base64,' || encode(g.png, 'base64'));
  end if;
  return null;
end $$;

-- Cifras para las insignias de la app y de la consola: tareas por hacer, avisos por leer o acusar y mensajes sin leer.
create function api.equipo_resumen() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_t int; v_v int; v_ns int; v_na int; v_chat int := 0; v_ment int := 0;
  c record;
begin
  select count(*), count(*) filter (where t.vence_en < now()) into v_t, v_v
    from equipo.tarea_asignado a join equipo.tarea t on t.id = a.tarea_id
   where a.tenant_id = s.tenant and a.worker_ref = any (equipo.mis_workers()) and a.estado in ('pendiente', 'en_curso') and t.archivada_en is null;
  select count(*) filter (where d.leido_en is null), count(*) filter (where a.acuse_obligatorio and d.acuse_en is null) into v_ns, v_na
    from equipo.aviso_destinatario d join equipo.aviso a on a.id = d.aviso_id
   where d.tenant_id = s.tenant and d.user_id = s.usuario and a.estado = 'publicado' and (a.caduca_en is null or a.caduca_en > now());
  if (equipo.ajuste_de(s.tenant)).chat_activo then
    for c in select m.canal_id, m.leido_hasta_n, m.silenciado and (m.silenciado_hasta is null or m.silenciado_hasta > now()) as callado, m.solo_menciones
               from equipo.canal_miembro m join equipo.canal k on k.id = m.canal_id
              where m.tenant_id = s.tenant and m.user_id = s.usuario and m.salio_en is null and k.archivado_en is null loop
      declare v_m int; v_u int;
      begin
        select count(*) into v_m from equipo.mensaje_mencion mm join equipo.mensaje x on x.id = mm.mensaje_id
         where mm.canal_id = c.canal_id and mm.user_id = s.usuario and mm.n > c.leido_hasta_n and x.estado = 'visible' and x.autor_user <> s.usuario;
        v_ment := v_ment + v_m;
        if c.callado or c.solo_menciones then v_chat := v_chat + v_m;
        else
          select count(*) into v_u from equipo.mensaje x where x.canal_id = c.canal_id and x.n > c.leido_hasta_n and x.autor_user <> s.usuario and x.estado = 'visible';
          v_chat := v_chat + v_u;
        end if;
      end;
    end loop;
  end if;
  return jsonb_build_object('tareas', coalesce(v_t, 0), 'tareas_vencidas', coalesce(v_v, 0), 'avisos_sin_leer', coalesce(v_ns, 0), 'avisos_sin_acuse', coalesce(v_na, 0),
                            'chat', v_chat, 'menciones', v_ment);
end $$;

-- ---------------------------------------------------------------------------------------------
-- 10. Realtime: quién puede unirse a qué canal de difusión (RLS de realtime.messages)
-- ---------------------------------------------------------------------------------------------
-- Los temas son equipo:canal:<id> (un canal de chat) y equipo:usuario:<id> (avisos de tareas, tablón y mensajes de una persona).
-- Leer el tema de un canal exige ser miembro; escribir en él (por ejemplo «está escribiendo») exige poder escribir; el tema de una
-- persona solo lo lee esa persona y nadie escribe en él (lo hace la base).

create function equipo.topico_permitido(p_topic text, p_escribe boolean) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
begin
  if app.current_tenant_id() is null or auth.uid() is null or p_topic is null then return false; end if;
  if p_topic ~ '^equipo:canal:[0-9a-f-]{36}$' then
    v_id := substr(p_topic, 14)::uuid;
    if not equipo.soy_miembro(v_id) then return false; end if;
    if p_escribe then
      return exists (select 1 from equipo.canal_miembro m join equipo.canal c on c.id = m.canal_id
                      where m.canal_id = v_id and m.user_id = auth.uid() and m.salio_en is null and m.puede_escribir and c.archivado_en is null
                        and (not c.solo_lectura or m.rol = 'moderador'));
    end if;
    return true;
  elsif p_topic ~ '^equipo:usuario:[0-9a-f-]{36}$' then
    return not p_escribe and substr(p_topic, 16)::uuid = auth.uid();
  end if;
  return false;
end $$;

-- En Supabase existe realtime.messages y se instalan las políticas; en un PostgreSQL sin Realtime (pruebas) no hay nada que instalar.
create function equipo.instalar_politicas_realtime() returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  execute 'drop policy if exists equipo_leer on realtime.messages';
  execute 'drop policy if exists equipo_escribir on realtime.messages';
  execute $p$create policy equipo_leer on realtime.messages for select to authenticated
    using (realtime.topic() like 'equipo:%' and equipo.topico_permitido(realtime.topic(), false))$p$;
  execute $p$create policy equipo_escribir on realtime.messages for insert to authenticated
    with check (realtime.topic() like 'equipo:%' and equipo.topico_permitido(realtime.topic(), true) and extension in ('broadcast', 'presence'))$p$;
end $$;
do $$
begin
  if to_regclass('realtime.messages') is not null then perform equipo.instalar_politicas_realtime(); end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 11. Visibilidad de las tablas (RLS de lectura)
-- ---------------------------------------------------------------------------------------------

create function equipo.ve_mensaje(p_mensaje uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select exists (select 1 from equipo.mensaje m where m.id = p_mensaje and m.tenant_id = app.current_tenant_id()
                    and (m.estado = 'visible' and equipo.soy_miembro(m.canal_id) or equipo.puedo_moderar(m.canal_id)))
$$;
create function equipo.mision_visible(p_mision uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select exists (select 1 from equipo.mision m where m.id = p_mision and m.tenant_id = app.current_tenant_id() and (
    app.current_rol() in ('admin_tenant', 'dispatcher')
    or (app.current_rol() = 'supervisor' and (m.sede_id = any (app.current_sedes()) or m.creada_por_user = auth.uid() or m.responsable_worker = any (equipo.mis_workers())))
    or exists (select 1 from equipo.tarea t join equipo.tarea_asignado a on a.tarea_id = t.id
                where t.mision_id = m.id and a.worker_ref = any (equipo.mis_workers()))))
$$;
create function equipo.rol_ok() returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$ select app.current_rol() is not null and app.current_rol() <> 'superadmin' $$;

do $$
declare
  t text;
begin
  foreach t in array array['ajuste', 'archivo', 'firma', 'mision', 'mision_nota', 'plantilla', 'serie', 'tarea', 'tarea_item', 'tarea_destino', 'tarea_asignado',
    'tarea_item_estado', 'tarea_evento', 'tarea_evento_archivo', 'aviso', 'aviso_destino', 'aviso_destinatario', 'aviso_adjunto', 'canal', 'canal_miembro',
    'mensaje', 'mensaje_adjunto', 'mensaje_mencion', 'moderacion', 'exportacion', 'retencion_registro', 'formulario', 'formulario_version', 'respuesta',
    'respuesta_archivo'] loop
    execute format('alter table equipo.%I enable row level security', t);
    execute format('revoke all on equipo.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

create policy leer on equipo.ajuste for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.rol_ok());
create policy leer on equipo.archivo for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.puede_ver_entidad(tenant_id, ambito, entidad_id));
create policy leer on equipo.firma for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.es_gestor());

create policy leer on equipo.mision for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.mision_visible(id));
create policy leer on equipo.mision_nota for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.es_gestor() and equipo.mision_visible(mision_id));
create policy leer on equipo.plantilla for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.es_gestor());
create policy leer on equipo.serie for select to authenticated
  using (app.en_mi_tenant(tenant_id) and (app.current_rol() in ('admin_tenant', 'dispatcher')
         or (app.current_rol() = 'supervisor' and (sede_id = any (app.current_sedes()) or creada_por_user = auth.uid()))));
create policy leer on equipo.tarea for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.rol_ok() and (equipo.gestiona_tarea(id) or equipo.soy_asignado(id)));
create policy leer on equipo.tarea_item for select to authenticated using (app.en_mi_tenant(tenant_id) and (equipo.gestiona_tarea(tarea_id) or equipo.soy_asignado(tarea_id)));
create policy leer on equipo.tarea_destino for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.gestiona_tarea(tarea_id));
create policy leer on equipo.tarea_asignado for select to authenticated
  using (app.en_mi_tenant(tenant_id) and (worker_ref = any (equipo.mis_workers()) or equipo.gestiona_tarea(tarea_id)));
create policy leer on equipo.tarea_item_estado for select to authenticated
  using (app.en_mi_tenant(tenant_id) and (worker_ref = any (equipo.mis_workers()) or equipo.gestiona_tarea(tarea_id)));
create policy leer on equipo.tarea_evento for select to authenticated
  using (app.en_mi_tenant(tenant_id) and (equipo.gestiona_tarea(tarea_id) or worker_ref = any (equipo.mis_workers()) or (worker_ref is null and equipo.soy_asignado(tarea_id))));
create policy leer on equipo.tarea_evento_archivo for select to authenticated
  using (app.en_mi_tenant(tenant_id) and exists (select 1 from equipo.tarea_evento e where e.id = tarea_evento_archivo.evento_id
         and (equipo.gestiona_tarea(e.tarea_id) or e.worker_ref = any (equipo.mis_workers()))));

create policy leer on equipo.aviso for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.rol_ok() and (equipo.gestiona_aviso(id) or equipo.soy_destinatario(id)));
create policy leer on equipo.aviso_destino for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.gestiona_aviso(aviso_id));
create policy leer on equipo.aviso_destinatario for select to authenticated using (app.en_mi_tenant(tenant_id) and (user_id = auth.uid() or equipo.gestiona_aviso(aviso_id)));
create policy leer on equipo.aviso_adjunto for select to authenticated using (app.en_mi_tenant(tenant_id) and (equipo.gestiona_aviso(aviso_id) or equipo.soy_destinatario(aviso_id)));

create policy leer on equipo.canal for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.rol_ok() and (equipo.soy_miembro(id) or equipo.puedo_moderar(id)));
create policy leer on equipo.canal_miembro for select to authenticated using (app.en_mi_tenant(tenant_id) and (equipo.soy_miembro(canal_id) or equipo.puedo_moderar(canal_id)));
create policy leer on equipo.mensaje for select to authenticated
  using (app.en_mi_tenant(tenant_id) and ((estado = 'visible' and equipo.soy_miembro(canal_id)) or equipo.puedo_moderar(canal_id)));
create policy leer on equipo.mensaje_adjunto for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.ve_mensaje(mensaje_id));
create policy leer on equipo.mensaje_mencion for select to authenticated using (app.en_mi_tenant(tenant_id) and user_id = auth.uid());
create policy leer on equipo.moderacion for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.puedo_moderar(canal_id));
create policy leer on equipo.exportacion for select to authenticated using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy leer on equipo.retencion_registro for select to authenticated using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

create policy leer on equipo.formulario for select to authenticated
  using (app.en_mi_tenant(tenant_id) and equipo.rol_ok() and (app.current_rol()::text = any (roles) or app.current_rol() = 'admin_tenant')
         and (activo or equipo.es_gestor()) and (sede_id is null or app.current_rol() in ('admin_tenant', 'dispatcher') or sede_id = any (app.current_sedes())));
create policy leer on equipo.formulario_version for select to authenticated
  using (app.en_mi_tenant(tenant_id) and exists (select 1 from equipo.formulario f where f.id = formulario_version.formulario_id));
create policy leer on equipo.respuesta for select to authenticated using (equipo.ve_respuesta(tenant_id, sede_id, autor_user));
create policy leer on equipo.respuesta_archivo for select to authenticated using (app.en_mi_tenant(tenant_id) and equipo.ve_respuesta_id(respuesta_id));

-- ---------------------------------------------------------------------------------------------
-- 12. Vistas de la API (con los permisos de quien lee, así que mandan las políticas de arriba)
-- ---------------------------------------------------------------------------------------------

create view api.equipo_tareas with (security_invoker = true) as
  select t.id, t.mision_id, t.serie_id, t.titulo, t.tipo, t.prioridad, t.sede_id, t.comienza_en, t.vence_en, t.estado, t.foto_obligatoria, t.nota_obligatoria,
         t.firma, t.modo, t.turno_ref, t.visita_id, t.rep_modo, t.verificada_en, t.creada_en, t.cerrada_en, t.archivada_en,
         (select count(*) from equipo.tarea_asignado a where a.tarea_id = t.id) as n_asignados,
         (select count(*) from equipo.tarea_asignado a where a.tarea_id = t.id and a.estado = 'hecha') as n_hechas,
         (select count(*) from equipo.tarea_asignado a where a.tarea_id = t.id and a.estado = 'rechazada') as n_rechazadas,
         (select count(*) from equipo.tarea_item i where i.tarea_id = t.id) as n_items,
         (t.estado in ('pendiente', 'en_curso') and t.vence_en < now()) as vencida
    from equipo.tarea t;

create view api.equipo_misiones with (security_invoker = true) as
  select m.id, m.nombre, m.descripcion, m.sede_id, m.proyecto_id, m.responsable_worker, m.estado, m.prioridad, m.inicio, m.fin_prevista, m.color, m.creada_en, m.cerrada_en,
         (select p.nombre from horario.proyecto p where p.tenant_id = m.tenant_id and p.id = m.proyecto_id) as proyecto,
         equipo.avance_mision(m.tenant_id, m.id) as avance
    from equipo.mision m;

create view api.equipo_plantillas with (security_invoker = true) as
  select id, nombre, sector, descripcion, tipo, prioridad, foto_obligatoria, nota_obligatoria, firma, duracion_min, items, activa, origen, codigo_estandar, actualizada_en from equipo.plantilla;

create view api.equipo_series with (security_invoker = true) as
  select id, titulo, descripcion, tipo, prioridad, sede_id, mision_id, plantilla_id, items, destinos, foto_obligatoria, nota_obligatoria, firma, modo, recurrencia, cada,
         dias_semana, dia_mes, hora_limite, desde, hasta, activa, creada_en from equipo.serie;

create view api.equipo_avisos with (security_invoker = true) as
  select a.id, a.titulo, a.cuerpo, a.nivel, a.sede_id, a.fijado, a.acuse_obligatorio, a.enviar_correo, a.estado, a.publicado_en, a.retirado_en, a.caduca_en, a.creado_en,
         (select count(*) from equipo.aviso_destinatario d where d.aviso_id = a.id) as n_destinatarios,
         (select count(*) from equipo.aviso_destinatario d where d.aviso_id = a.id and d.leido_en is not null) as n_leidos,
         (select count(*) from equipo.aviso_destinatario d where d.aviso_id = a.id and d.acuse_en is not null) as n_acuses
    from equipo.aviso a where equipo.gestiona_aviso(a.id);

create view api.equipo_mi_tablon with (security_invoker = true) as
  select a.id, a.titulo, a.cuerpo, a.nivel, a.sede_id, a.fijado, a.acuse_obligatorio, a.publicado_en, a.caduca_en, d.leido_en, d.acuse_en,
         (select count(*) from equipo.aviso_adjunto j where j.aviso_id = a.id) as n_adjuntos,
         equipo.nombre_corto(a.tenant_id, a.creado_por_user) as autor
    from equipo.aviso a join equipo.aviso_destinatario d on d.aviso_id = a.id and d.user_id = auth.uid()
   where a.estado = 'publicado' and (a.caduca_en is null or a.caduca_en > now());

create view api.equipo_formularios with (security_invoker = true) as
  select f.id, f.nombre, f.tipo, f.descripcion, f.sede_id, f.version, f.campos, f.roles, f.activo, f.actualizado_en,
         (select count(*) from equipo.respuesta r where r.formulario_id = f.id) as n_respuestas
    from equipo.formulario f;

create view api.equipo_moderacion with (security_invoker = true) as
  select m.id, m.canal_id, m.mensaje_id, m.accion, m.usuario_afectado, m.motivo, m.creada_en,
         equipo.nombre_corto(m.tenant_id, m.por_user) as por, (select c.nombre from equipo.canal c where c.id = m.canal_id) as canal
    from equipo.moderacion m;

create view api.equipo_exportaciones with (security_invoker = true) as
  select e.id, e.canal_id, e.desde, e.hasta, e.motivo, e.n_mensajes, encode(e.huella, 'hex') as huella, e.creada_en, equipo.nombre_corto(e.tenant_id, e.por_user) as por
    from equipo.exportacion e;

create view api.equipo_retenciones with (security_invoker = true) as
  select r.id, r.canal_id, r.antes_de, r.n_mensajes, r.n_archivos, r.creada_en from equipo.retencion_registro r;

-- ---------------------------------------------------------------------------------------------
-- 13. Permisos
-- ---------------------------------------------------------------------------------------------

-- Tablas: solo lectura para la API; el contenido binario de archivos y firmas se lee solo por api.equipo_archivo.
grant select on equipo.ajuste, equipo.mision, equipo.mision_nota, equipo.plantilla, equipo.serie, equipo.tarea, equipo.tarea_item, equipo.tarea_destino,
  equipo.tarea_asignado, equipo.tarea_item_estado, equipo.tarea_evento, equipo.tarea_evento_archivo, equipo.aviso, equipo.aviso_destino,
  equipo.aviso_destinatario, equipo.aviso_adjunto, equipo.canal, equipo.canal_miembro, equipo.mensaje, equipo.mensaje_adjunto, equipo.mensaje_mencion,
  equipo.moderacion, equipo.exportacion, equipo.retencion_registro, equipo.formulario, equipo.formulario_version, equipo.respuesta, equipo.respuesta_archivo to authenticated;
grant select (id, tenant_id, ambito, entidad_id, nombre, mime, bytes, huella, creado_en) on equipo.archivo to authenticated;
grant select (id, tenant_id, nombre_firmante, huella, creado_en) on equipo.firma to authenticated;
grant select on api.equipo_tareas, api.equipo_misiones, api.equipo_plantillas, api.equipo_series, api.equipo_avisos, api.equipo_mi_tablon, api.equipo_formularios,
  api.equipo_moderacion, api.equipo_exportaciones, api.equipo_retenciones to authenticated;

-- Funciones: nada por defecto; solo las de la API y las que usan las políticas y las vistas.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where (n.nspname = 'api' and p.proname like 'equipo\_%') or n.nspname = 'equipo' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', r.f);
  end loop;
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'api' and p.proname like 'equipo\_%' loop
    execute format('grant execute on function %s to authenticated', r.f);
  end loop;
end $$;
grant execute on function equipo.mis_workers(), equipo.es_gestor(), equipo.rol_ok(), equipo.gestiona_tarea(uuid), equipo.soy_asignado(uuid), equipo.gestiona_aviso(uuid),
  equipo.soy_destinatario(uuid), equipo.soy_miembro(uuid), equipo.puedo_moderar(uuid), equipo.ve_mensaje(uuid), equipo.mision_visible(uuid), equipo.ve_respuesta(uuid, uuid, uuid),
  equipo.ve_respuesta_id(uuid), equipo.puede_ver_entidad(uuid, text, uuid), equipo.avance_mision(uuid, uuid), equipo.nombre_corto(uuid, uuid),
  equipo.topico_permitido(text, boolean) to authenticated;
-- La retención y las series las puede lanzar el planificador de la base (sin rol de API).
grant execute on function equipo.aplicar_retencion_todas(), equipo.generar_series_todas() to service_role;

-- Auditoría de los ajustes del cliente en la cadena de su libro (sin ningún contenido de mensajes).
create trigger auditar after insert or update or delete on equipo.ajuste
  for each row execute function ledger.auditar_core('tenant_id', 'chat_activo', 'directos_activos', 'retencion_canal_dias', 'retencion_directo_dias', 'no_purgar_fijados',
    'admin_modera_directos', 'supervisor_modera', 'max_menciones_todos', 'editar_mensaje_min', 'avisos_por_correo');
