-- Base de conocimiento, asistente de IA dentro del producto y configuración de correo por empresa.
-- Fuentes: encargo del propietario del 17-12-2026, docs/NOTA_DISENO_CAPA_IA.md, D-064 y la
-- regla de producto «el asistente propone y una persona confirma».
--
-- Reglas que esta migración impone:
--  1. Dos niveles de conocimiento en una sola tabla, kb.procedimiento. La biblioteca de plataforma
--     tiene tenant_id nulo, la cargan solo funciones de servicio y las empresas la leen sin poder
--     tocarla. El contenido propio lleva tenant_id, RLS y lo edita solo su administrador con
--     segundo factor. Cada pieza guarda versión, idioma, fuente y licencia.
--  2. Búsqueda de texto completo en español, sin distinguir acentos (configuración kb.es).
--  3. El asistente no cambia datos. Registra cada pregunta y respuesta por empresa (solo
--     inserción, retención definida) y sus propuestas de acción solo las confirma o rechaza la
--     persona que preguntó. Ninguna salida del asistente toca el libro de presencia ni decide
--     nada sobre trabajadores.
--  4. Correo: la empresa guarda los datos de su propio servidor. La contraseña no se guarda: solo
--     una referencia a un secreto. El envío real queda detrás de una interfaz que hoy solo encola.
--  5. Toda tabla lleva RLS y política. La prueba 07_conocimiento_y_asistente lo comprueba.

create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;

create schema kb;
create schema asistente;
create schema avisos;
revoke all on schema kb, asistente, avisos from public;
grant usage on schema kb, asistente, avisos to authenticated;
grant usage on schema kb, asistente, avisos to service_role;

-- Configuración de búsqueda en español que ignora los acentos.
create text search configuration kb.es (copy = pg_catalog.spanish);
alter text search configuration kb.es
  alter mapping for hword, hword_part, word with extensions.unaccent, spanish_stem;

-- ===========================================================================================
-- Base de conocimiento
-- ===========================================================================================

create table kb.procedimiento (
  id uuid primary key default gen_random_uuid(),
  -- Nulo: biblioteca de plataforma, común a todas las empresas y de solo lectura para ellas.
  tenant_id uuid references core.tenant (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{2,80}$'),
  titulo text not null check (length(btrim(titulo)) between 3 and 200),
  resumen text not null check (length(btrim(resumen)) between 10 and 2000),
  sectores text[] not null check (cardinality(sectores) >= 1),
  oficios text[] not null default '{}',
  tareas text[] not null default '{}',
  idioma text not null default 'es' check (idioma ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  version int not null default 1 check (version >= 1),
  estado text not null default 'publicado' check (estado in ('borrador', 'publicado', 'archivado')),
  -- Textos pasados por la base: pasos es un arreglo de textos, avisos un arreglo de
  -- {nivel, texto} y materiales un arreglo de textos. Los valida kb.preparar_procedimiento.
  pasos jsonb not null default '[]'::jsonb check (jsonb_typeof(pasos) = 'array'),
  avisos jsonb not null default '[]'::jsonb check (jsonb_typeof(avisos) = 'array'),
  materiales jsonb not null default '[]'::jsonb check (jsonb_typeof(materiales) = 'array'),
  origen text not null check (origen in ('plataforma', 'propio', 'adaptado')),
  -- Procedencia. Obligatoria en la biblioteca de plataforma, opcional en lo propio.
  fuente_url text check (fuente_url is null or fuente_url ~ '^https://'),
  organismo text,
  licencia text,
  licencia_url text check (licencia_url is null or licencia_url ~ '^https://'),
  atribucion text,
  nota_licencia text,
  fecha_consulta date,
  -- Verdadero si el texto es un resumen redactado por Kanten y no el texto oficial.
  resumen_propio boolean not null default true,
  basado_en uuid references kb.procedimiento (id) on delete set null,
  busqueda tsvector,
  creado_por uuid,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  check ((tenant_id is null) = (origen = 'plataforma')),
  check (tenant_id is not null
         or (fuente_url is not null and organismo is not null and licencia is not null
             and licencia_url is not null and fecha_consulta is not null)),
  unique nulls not distinct (tenant_id, slug)
);
create index on kb.procedimiento using gin (busqueda);
create index on kb.procedimiento using gin (sectores);
create index on kb.procedimiento (tenant_id, estado);

-- Historial de versiones. Solo inserción: lo escribe el trigger de kb.procedimiento.
create table kb.procedimiento_version (
  procedimiento_id uuid not null references kb.procedimiento (id) on delete cascade,
  version int not null,
  tenant_id uuid,
  titulo text not null,
  resumen text not null,
  pasos jsonb not null,
  avisos jsonb not null,
  materiales jsonb not null,
  estado text not null,
  cambiado_por uuid,
  cambiado_en timestamptz not null default now(),
  primary key (procedimiento_id, version)
);

-- Imágenes y vídeos enlazados. Los vídeos oficiales solo se enlazan, nunca se copian.
create table kb.medio (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references core.tenant (id) on delete restrict,
  procedimiento_id uuid not null references kb.procedimiento (id) on delete cascade,
  tipo text not null check (tipo in ('imagen', 'video')),
  url text not null check (url ~ '^(https://|/)'),
  titulo text not null check (length(btrim(titulo)) > 0),
  autor text,
  licencia text,
  licencia_url text check (licencia_url is null or licencia_url ~ '^https://'),
  pagina_fuente text check (pagina_fuente is null or pagina_fuente ~ '^https://'),
  -- Ilustración creada con una herramienta de IA porque no existía imagen abierta.
  generada boolean not null default false,
  herramienta text,
  creditos_generacion numeric(10, 2) check (creditos_generacion is null or creditos_generacion >= 0),
  fecha_consulta date,
  orden int not null default 0,
  check (not generada or (herramienta is not null and creditos_generacion is not null)),
  check (tipo = 'imagen' or not generada)
);
create index on kb.medio (procedimiento_id, orden);
create index on kb.medio (tenant_id);

-- Asignación de contenido a una sede, a un puesto, a una tarea o a toda la empresa.
create table kb.asignacion (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  procedimiento_id uuid not null references kb.procedimiento (id) on delete cascade,
  destino text not null check (destino in ('todos', 'sede', 'puesto', 'tarea')),
  sede_id uuid,
  puesto text check (puesto is null or length(btrim(puesto)) between 2 and 80),
  tarea text check (tarea is null or length(btrim(tarea)) between 2 and 80),
  obligatorio boolean not null default false,
  creado_por uuid,
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete cascade,
  check (
    (destino = 'todos' and sede_id is null and puesto is null and tarea is null)
    or (destino = 'sede' and sede_id is not null and puesto is null and tarea is null)
    or (destino = 'puesto' and puesto is not null and tarea is null)
    or (destino = 'tarea' and tarea is not null and puesto is null))
);
create unique index on kb.asignacion (tenant_id, procedimiento_id, destino,
  coalesce(sede_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(puesto, ''), coalesce(tarea, ''));
create index on kb.asignacion (tenant_id, sede_id);

-- ---------------------------------------------------------------------------
-- Triggers de kb
-- ---------------------------------------------------------------------------

create function kb.preparar_procedimiento() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
declare
  e jsonb;
begin
  -- Contenido bien formado: pasos y materiales son textos, avisos son {nivel, texto}.
  for e in select value from jsonb_array_elements(new.pasos) loop
    if jsonb_typeof(e) <> 'string' or length(btrim(e #>> '{}')) = 0 then
      raise exception 'Cada paso debe ser un texto no vacío' using errcode = '23514';
    end if;
  end loop;
  for e in select value from jsonb_array_elements(new.materiales) loop
    if jsonb_typeof(e) <> 'string' or length(btrim(e #>> '{}')) = 0 then
      raise exception 'Cada material debe ser un texto no vacío' using errcode = '23514';
    end if;
  end loop;
  for e in select value from jsonb_array_elements(new.avisos) loop
    if jsonb_typeof(e) <> 'object' or coalesce(e ->> 'nivel', '') not in ('critico', 'atencion', 'info')
       or length(btrim(coalesce(e ->> 'texto', ''))) = 0 then
      raise exception 'Cada aviso debe ser {nivel: critico|atencion|info, texto}' using errcode = '23514';
    end if;
  end loop;
  if new.estado = 'publicado' and jsonb_array_length(new.pasos) = 0 then
    raise exception 'Un procedimiento publicado necesita al menos un paso' using errcode = '23514';
  end if;

  if tg_op = 'UPDATE' then
    if new.tenant_id is distinct from old.tenant_id or new.origen is distinct from old.origen then
      raise exception 'No se puede cambiar el propietario ni el origen de un procedimiento' using errcode = '42501';
    end if;
    new.version := old.version
      + case when (new.titulo, new.resumen, new.pasos, new.avisos, new.materiales)
                  is distinct from (old.titulo, old.resumen, old.pasos, old.avisos, old.materiales)
             then 1 else 0 end;
    new.creado_en := old.creado_en;
    new.creado_por := old.creado_por;
  else
    new.version := 1;
    new.creado_por := coalesce(new.creado_por, auth.uid());
  end if;
  new.actualizado_en := now();

  new.busqueda :=
    setweight(to_tsvector('kb.es', coalesce(new.titulo, '')), 'A')
    || setweight(to_tsvector('kb.es', coalesce(new.resumen, '')), 'B')
    || setweight(to_tsvector('kb.es', array_to_string(new.oficios || new.tareas || new.sectores, ' ')), 'C')
    || setweight(to_tsvector('kb.es', coalesce(
         (select string_agg(x, ' ') from jsonb_array_elements_text(new.pasos) x), '')), 'D');
  return new;
end
$$;
create trigger preparar before insert or update on kb.procedimiento
  for each row execute function kb.preparar_procedimiento();

create function kb.guardar_version() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  insert into kb.procedimiento_version
    (procedimiento_id, version, tenant_id, titulo, resumen, pasos, avisos, materiales, estado, cambiado_por)
  values (new.id, new.version, new.tenant_id, new.titulo, new.resumen, new.pasos, new.avisos,
          new.materiales, new.estado, auth.uid())
  on conflict (procedimiento_id, version) do update
    set estado = excluded.estado, cambiado_por = excluded.cambiado_por;
  return null;
end
$$;
create trigger guardar_version after insert or update on kb.procedimiento
  for each row execute function kb.guardar_version();

-- El historial no se reescribe, salvo el estado de la misma versión (publicar, archivar).
create function kb.proteger_historial() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  raise exception 'El historial de versiones es de solo inserción' using errcode = '42501';
end
$$;
create trigger solo_insercion_fila before update or delete on kb.procedimiento_version
  for each row when (pg_trigger_depth() = 0) execute function kb.proteger_historial();
create trigger solo_insercion_vaciado before truncate on kb.procedimiento_version
  for each statement execute function kb.proteger_historial();

-- Un medio y una asignación pertenecen al mismo cliente que su procedimiento. La asignación
-- puede apuntar a la biblioteca de plataforma.
create function kb.validar_medio() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid;
begin
  select tenant_id into v_tenant from kb.procedimiento where id = new.procedimiento_id;
  if not found or v_tenant is distinct from new.tenant_id then
    raise exception 'El medio debe pertenecer al mismo cliente que su procedimiento' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger validar before insert or update on kb.medio
  for each row execute function kb.validar_medio();

create function kb.validar_asignacion() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid;
begin
  select tenant_id into v_tenant from kb.procedimiento where id = new.procedimiento_id;
  if not found or (v_tenant is not null and v_tenant <> new.tenant_id) then
    raise exception 'Solo se asigna biblioteca de plataforma o contenido de la propia empresa' using errcode = '23514';
  end if;
  new.creado_por := coalesce(new.creado_por, auth.uid());
  return new;
end
$$;
create trigger validar before insert or update on kb.asignacion
  for each row execute function kb.validar_asignacion();

-- ---------------------------------------------------------------------------
-- Funciones de kb (SECURITY INVOKER: la RLS manda)
-- ---------------------------------------------------------------------------

-- Texto en minúsculas y sin acentos. Es SECURITY DEFINER para no exigir al rol de la API
-- permiso de uso sobre el esquema de extensiones.
create function kb.norm(p_t text) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select lower(extensions.unaccent(coalesce(p_t, ''))) $$;

create function kb.buscar(p_q text default null, p_sector text default null, p_limite int default 20)
returns table (id uuid, tenant_id uuid, slug text, titulo text, resumen text, sectores text[],
               origen text, organismo text, version int, rango real)
language sql stable set search_path = pg_catalog, pg_temp
as $$
  with q as (
    select case when btrim(coalesce(p_q, '')) = '' then null
                else websearch_to_tsquery('kb.es', p_q) end as tsq,
           kb.norm(btrim(coalesce(p_q, ''))) as txt
  )
  select p.id, p.tenant_id, p.slug, p.titulo, p.resumen, p.sectores, p.origen, p.organismo, p.version,
         case when q.tsq is null then 0::real else ts_rank_cd(p.busqueda, q.tsq) end as rango
    from kb.procedimiento p, q
   where (p_sector is null or p_sector = any (p.sectores))
     and (q.tsq is null
          or p.busqueda @@ q.tsq
          or kb.norm(p.titulo) like '%' || q.txt || '%')
   order by rango desc, (p.tenant_id is not null) desc, p.titulo
   limit least(greatest(coalesce(p_limite, 20), 1), 100)
$$;

-- Contenido asignado a quien consulta: toda la empresa, sus sedes y, si se indican, su puesto y su tarea.
create function kb.asignados(p_puesto text default null, p_tarea text default null)
returns table (id uuid, slug text, titulo text, resumen text, sectores text[], origen text,
               obligatorio boolean, destino text)
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select p.id, p.slug, p.titulo, p.resumen, p.sectores, p.origen, a.obligatorio, a.destino
    from kb.asignacion a
    join kb.procedimiento p on p.id = a.procedimiento_id
   where app.en_mi_tenant(a.tenant_id)
     and (a.destino = 'todos'
          or (a.destino = 'sede' and a.sede_id = any (app.current_sedes()))
          or (a.destino = 'puesto' and p_puesto is not null and lower(a.puesto) = lower(btrim(p_puesto))
              and (a.sede_id is null or a.sede_id = any (app.current_sedes())))
          or (a.destino = 'tarea' and p_tarea is not null and lower(a.tarea) = lower(btrim(p_tarea))
              and (a.sede_id is null or a.sede_id = any (app.current_sedes()))))
   order by a.obligatorio desc, p.titulo
$$;

-- Copia un procedimiento de la biblioteca (o de la empresa) como contenido propio editable.
create function kb.copiar_a_mi_empresa(p_id uuid) returns uuid
language plpgsql set search_path = pg_catalog, pg_temp
as $$
declare
  o kb.procedimiento;
  v_nuevo uuid;
  v_slug text;
  n int := 0;
begin
  select * into o from kb.procedimiento where id = p_id;
  if not found then
    raise exception 'Procedimiento no encontrado' using errcode = 'P0002';
  end if;
  v_slug := left(o.slug, 60) || '-propio';
  while exists (select 1 from kb.procedimiento where tenant_id is not distinct from app.current_tenant_id()
                   and slug = v_slug) loop
    n := n + 1;
    v_slug := left(o.slug, 60) || '-propio-' || n;
  end loop;
  insert into kb.procedimiento
    (tenant_id, slug, titulo, resumen, sectores, oficios, tareas, idioma, estado, pasos, avisos, materiales,
     origen, fuente_url, organismo, licencia, licencia_url, atribucion, nota_licencia, fecha_consulta,
     resumen_propio, basado_en)
  values
    (app.current_tenant_id(), v_slug, o.titulo, o.resumen, o.sectores, o.oficios, o.tareas, o.idioma,
     'borrador', o.pasos, o.avisos, o.materiales, 'adaptado', o.fuente_url, o.organismo, o.licencia,
     o.licencia_url, o.atribucion, o.nota_licencia, o.fecha_consulta, o.resumen_propio, o.id)
  returning id into v_nuevo;
  insert into kb.medio
    (tenant_id, procedimiento_id, tipo, url, titulo, autor, licencia, licencia_url, pagina_fuente,
     generada, herramienta, creditos_generacion, fecha_consulta, orden)
  select app.current_tenant_id(), v_nuevo, m.tipo, m.url, m.titulo, m.autor, m.licencia, m.licencia_url,
         m.pagina_fuente, m.generada, m.herramienta, m.creditos_generacion, m.fecha_consulta, m.orden
    from kb.medio m where m.procedimiento_id = o.id;
  return v_nuevo;
end
$$;

-- ===========================================================================================
-- Asistente de IA
-- ===========================================================================================

-- Pregunta y respuesta de cada interacción, por empresa, para auditoría. Solo inserción.
-- Lo escribe la función de borde con la clave de servicio, tomando el cliente y el usuario del
-- JWT ya verificado: el cliente de la API no puede insertar ni forjar registros.
create table asistente.registro (
  id uuid primary key default gen_random_uuid(),
  conversacion_id uuid not null,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  user_id uuid not null,
  rol core.rol not null,
  pregunta text not null check (length(pregunta) between 1 and 4000),
  respuesta text,
  -- [{tipo: 'procedimiento'|'turno'|'fichaje'|'saldo', ref, etiqueta}] con lo que sostiene la respuesta.
  fuentes jsonb not null default '[]'::jsonb check (jsonb_typeof(fuentes) = 'array'),
  modelo text,
  estado text not null check (estado in ('respondida', 'sin_configurar', 'error', 'rechazada')),
  error text,
  tokens_entrada int check (tokens_entrada is null or tokens_entrada >= 0),
  tokens_salida int check (tokens_salida is null or tokens_salida >= 0),
  duracion_ms int check (duracion_ms is null or duracion_ms >= 0),
  creado_en timestamptz not null default now(),
  conservar_hasta date not null default (current_date + 365)
);
create index on asistente.registro (tenant_id, creado_en desc);
create index on asistente.registro (tenant_id, user_id, conversacion_id, creado_en);

-- Propuestas de acción que cambiarían datos. El asistente solo propone. La decisión es de la
-- persona que preguntó y la ejecución, con su propia sesión, es de las funciones de negocio.
create table asistente.propuesta (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  user_id uuid not null,
  -- Registro de la pregunta que originó la propuesta. Sin clave foránea: se crea antes que el registro.
  registro_id uuid,
  tipo text not null check (tipo in ('solicitar_ausencia', 'ofrecer_turno', 'proponer_correccion',
                                      'crear_procedimiento_propio')),
  descripcion text not null check (length(btrim(descripcion)) between 5 and 1000),
  parametros jsonb not null default '{}'::jsonb
    check (jsonb_typeof(parametros) = 'object' and pg_column_size(parametros) < 8192),
  estado text not null default 'propuesta' check (estado in ('propuesta', 'confirmada', 'rechazada', 'caducada')),
  creada_en timestamptz not null default now(),
  expira_en timestamptz not null default (now() + interval '1 day'),
  decidida_en timestamptz,
  ejecutada_en timestamptz,
  check ((estado = 'propuesta') = (decidida_en is null)),
  check (ejecutada_en is null or estado = 'confirmada')
);
create index on asistente.propuesta (tenant_id, user_id, estado);

create function asistente.proteger_registro() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  -- La única excepción es la purga por vencimiento de la retención, que abre la puerta
  -- asistente.purgar_vencidos y solo para borrar filas ya vencidas.
  if tg_op = 'DELETE' and current_setting('kanten.purga_asistente', true) = 'on'
     and old.conservar_hasta < current_date then
    return old;
  end if;
  raise exception 'El registro del asistente es de solo inserción' using errcode = '42501';
end
$$;
create trigger solo_insercion_fila before update or delete on asistente.registro
  for each row execute function asistente.proteger_registro();
create trigger solo_insercion_vaciado before truncate on asistente.registro
  for each statement execute function asistente.proteger_registro();

-- Retención: borra solo lo vencido. Solo el servicio la ejecuta.
create function asistente.purgar_vencidos() returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  n int;
begin
  perform set_config('kanten.purga_asistente', 'on', true);
  delete from asistente.registro where conservar_hasta < current_date;
  get diagnostics n = row_count;
  perform set_config('kanten.purga_asistente', 'off', true);
  return n;
end
$$;

-- Decisión de la persona sobre una propuesta suya. No ejecuta nada: ejecutar es cosa del cliente
-- con su propia sesión, a través de la función de negocio que corresponda.
create function asistente.decidir_propuesta(p_id uuid, p_decision text) returns asistente.propuesta
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r asistente.propuesta;
begin
  if p_decision not in ('confirmada', 'rechazada') then
    raise exception 'Decisión no válida' using errcode = '22023';
  end if;
  select * into r from asistente.propuesta
   where id = p_id and user_id = auth.uid() and app.en_mi_tenant(tenant_id) for update;
  if not found then
    raise exception 'Propuesta no encontrada' using errcode = 'P0002';
  end if;
  if r.estado <> 'propuesta' then
    raise exception 'La propuesta ya está decidida' using errcode = '23514';
  end if;
  if r.expira_en <= now() then
    -- Caducada: se marca y se devuelve así, sin error, para que la marca quede guardada.
    update asistente.propuesta set estado = 'caducada', decidida_en = now()
     where id = p_id returning * into r;
    return r;
  end if;
  update asistente.propuesta set estado = p_decision, decidida_en = now()
   where id = p_id returning * into r;
  return r;
end
$$;

-- La persona avisa de que ejecutó la acción confirmada con su sesión.
create function asistente.marcar_ejecutada(p_id uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  update asistente.propuesta set ejecutada_en = now()
   where id = p_id and user_id = auth.uid() and app.en_mi_tenant(tenant_id)
     and estado = 'confirmada' and ejecutada_en is null;
  if not found then
    raise exception 'Propuesta no confirmada o ya ejecutada' using errcode = 'P0002';
  end if;
end
$$;

-- ===========================================================================================
-- Correo y avisos por empresa
-- ===========================================================================================

-- Datos del servidor o proveedor de correo de la propia empresa. Kanten no conecta ningún
-- servidor. La contraseña no se guarda aquí: solo el nombre de un secreto.
create table avisos.config_correo (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  proveedor text not null default 'smtp' check (proveedor in ('smtp', 'api_proveedor')),
  host text not null check (host ~ '^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$'),
  puerto int not null check (puerto between 1 and 65535),
  seguridad text not null default 'starttls' check (seguridad in ('tls', 'starttls', 'ninguna')),
  usuario text not null check (length(btrim(usuario)) between 1 and 200),
  remitente_nombre text check (remitente_nombre is null or length(remitente_nombre) <= 120),
  remitente_email text not null check (remitente_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  -- Nombre del secreto que guarda la contraseña o la clave (por ejemplo «correo_smtp_empresa»).
  -- No admite espacios ni arrobas, para que no se pegue aquí una contraseña ni una dirección.
  secreto_ref text not null check (secreto_ref ~ '^[A-Za-z0-9_./:-]{3,120}$'),
  activo boolean not null default false,
  actualizado_por uuid,
  actualizado_en timestamptz not null default now()
);

-- Cola de avisos. Hoy solo se encola: el envío real lo hará un proveedor detrás de la
-- interfaz EnvioCorreo, que se conecta cuando la empresa lo pida.
create table avisos.cola (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  creado_por uuid not null,
  destinatario text not null check (destinatario ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  asunto text not null check (length(btrim(asunto)) between 1 and 200),
  cuerpo text not null check (length(cuerpo) between 1 and 20000),
  plantilla text check (plantilla is null or plantilla ~ '^[a-z][a-z0-9_]{1,63}$'),
  estado text not null default 'en_cola' check (estado in ('en_cola', 'enviado', 'fallido', 'cancelado')),
  intentos int not null default 0 check (intentos >= 0),
  error text,
  creado_en timestamptz not null default now(),
  enviado_en timestamptz
);
create index on avisos.cola (tenant_id, estado, creado_en);

create function avisos.fijar_config() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  new.actualizado_por := auth.uid();
  new.actualizado_en := now();
  return new;
end
$$;
create trigger fijar before insert or update on avisos.config_correo
  for each row execute function avisos.fijar_config();

-- Encolar un aviso. Lo hacen el administrador, el supervisor y el dispatcher de la empresa. El
-- cliente y el autor salen del claim, nunca de los argumentos.
create function avisos.encolar(p_destinatario text, p_asunto text, p_cuerpo text, p_plantilla text default null)
returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
begin
  if app.current_tenant_id() is null or auth.uid() is null
     or app.current_rol() not in ('admin_tenant', 'supervisor', 'dispatcher') then
    raise exception 'Sin permiso para encolar avisos' using errcode = '42501';
  end if;
  insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
  values (app.current_tenant_id(), auth.uid(), p_destinatario, p_asunto, p_cuerpo, p_plantilla)
  returning id into v_id;
  return v_id;
end
$$;

-- ===========================================================================================
-- Permisos
-- ===========================================================================================

revoke all on all tables in schema kb, asistente, avisos from public, anon;
revoke all on all functions in schema kb, asistente, avisos from public, anon;

grant select on kb.procedimiento, kb.procedimiento_version, kb.medio, kb.asignacion to authenticated;
grant insert, update, delete on kb.procedimiento, kb.medio, kb.asignacion to authenticated;
grant execute on function kb.norm(text), kb.buscar(text, text, int), kb.asignados(text, text),
                          kb.copiar_a_mi_empresa(uuid) to authenticated;

grant select on asistente.registro, asistente.propuesta to authenticated;
grant insert on asistente.registro, asistente.propuesta to service_role;
grant select on asistente.registro, asistente.propuesta to service_role;
grant execute on function asistente.decidir_propuesta(uuid, text), asistente.marcar_ejecutada(uuid)
  to authenticated;
revoke execute on function asistente.purgar_vencidos() from authenticated;
grant execute on function asistente.purgar_vencidos() to service_role;

grant select, insert, update, delete on avisos.config_correo to authenticated;
grant select on avisos.cola to authenticated;
grant execute on function avisos.encolar(text, text, text, text) to authenticated;
-- El envío futuro lo hará el servicio.
grant select, update on avisos.cola to service_role;
grant select on avisos.config_correo to service_role;

-- La biblioteca de plataforma la carga el servicio, que no pasa por la RLS.
grant select, insert, update, delete on kb.procedimiento, kb.medio, kb.procedimiento_version to service_role;

-- ===========================================================================================
-- RLS
-- ===========================================================================================

alter table kb.procedimiento enable row level security;
alter table kb.procedimiento_version enable row level security;
alter table kb.medio enable row level security;
alter table kb.asignacion enable row level security;
alter table asistente.registro enable row level security;
alter table asistente.propuesta enable row level security;
alter table avisos.config_correo enable row level security;
alter table avisos.cola enable row level security;

-- Procedimientos. La biblioteca de plataforma la lee cualquier usuario con rol; lo propio, la
-- empresa (borradores y archivados, solo su administrador).
create policy procedimiento_leer on kb.procedimiento for select to authenticated
  using ((tenant_id is null and estado = 'publicado' and app.current_rol() is not null)
         or (app.en_mi_tenant(tenant_id) and (estado = 'publicado' or app.current_rol() = 'admin_tenant'))
         or app.soporte_abierto(tenant_id));
create policy procedimiento_insertar on kb.procedimiento for insert to authenticated
  with check (tenant_id is not null and app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa()
              and origen in ('propio', 'adaptado'));
create policy procedimiento_actualizar on kb.procedimiento for update to authenticated
  using (tenant_id is not null and app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (tenant_id is not null and app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa()
              and origen in ('propio', 'adaptado'));
create policy procedimiento_borrar on kb.procedimiento for delete to authenticated
  using (tenant_id is not null and app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

create policy version_leer on kb.procedimiento_version for select to authenticated
  using ((tenant_id is null and app.current_rol() is not null)
         or (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant'));

create policy medio_leer on kb.medio for select to authenticated
  using (exists (select 1 from kb.procedimiento p where p.id = medio.procedimiento_id));
create policy medio_insertar on kb.medio for insert to authenticated
  with check (tenant_id is not null and app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy medio_actualizar on kb.medio for update to authenticated
  using (tenant_id is not null and app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (tenant_id is not null and app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy medio_borrar on kb.medio for delete to authenticated
  using (tenant_id is not null and app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

create policy asignacion_leer on kb.asignacion for select to authenticated
  using (app.en_mi_tenant(tenant_id));
create policy asignacion_insertar on kb.asignacion for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy asignacion_actualizar on kb.asignacion for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy asignacion_borrar on kb.asignacion for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- Registro del asistente: cada cual ve el suyo y el administrador de la empresa, con segundo
-- factor, el de toda la empresa. Nadie lo escribe desde la API.
create policy registro_leer on asistente.registro for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (user_id = auth.uid() or app.soy_admin_con_mfa()));
create policy propuesta_leer on asistente.propuesta for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (user_id = auth.uid() or app.soy_admin_con_mfa()));

-- Correo: solo el administrador de la empresa con segundo factor. Ni supervisor, ni dispatcher
-- ni el soporte de plataforma ven la configuración.
create policy correo_leer on avisos.config_correo for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy correo_insertar on avisos.config_correo for insert to authenticated
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy correo_actualizar on avisos.config_correo for update to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa())
  with check (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy correo_borrar on avisos.config_correo for delete to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

create policy cola_leer on avisos.cola for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- ===========================================================================================
-- Capa api (D-091): lo único que alcanza la API pública. Las vistas son SECURITY INVOKER, de modo
-- que mandan las políticas de las tablas base, y las funciones de escritura toman el cliente y el
-- autor del claim, nunca de los argumentos. Los esquemas kb, asistente y avisos no se exponen.
-- ===========================================================================================

grant usage on schema api to service_role;

create view api.kb_procedimientos with (security_invoker = true) as
  select id, tenant_id, slug, titulo, resumen, sectores, oficios, tareas, idioma, version, estado, pasos, avisos,
         materiales, origen, fuente_url, organismo, licencia, licencia_url, atribucion, nota_licencia,
         fecha_consulta, resumen_propio, basado_en, actualizado_en
    from kb.procedimiento;
create view api.kb_medios with (security_invoker = true) as
  select id, tenant_id, procedimiento_id, tipo, url, titulo, autor, licencia, licencia_url, pagina_fuente,
         generada, herramienta, creditos_generacion, orden
    from kb.medio;
create view api.kb_asignaciones with (security_invoker = true) as
  select id, tenant_id, procedimiento_id, destino, sede_id, puesto, tarea, obligatorio, creado_en
    from kb.asignacion;
create view api.asistente_registro with (security_invoker = true) as
  select id, conversacion_id, tenant_id, user_id, rol, pregunta, respuesta, fuentes, modelo, estado, error,
         tokens_entrada, tokens_salida, duracion_ms, creado_en
    from asistente.registro;
create view api.asistente_propuestas with (security_invoker = true) as
  select id, tenant_id, user_id, registro_id, tipo, descripcion, parametros, estado, creada_en, expira_en,
         decidida_en, ejecutada_en
    from asistente.propuesta;
create view api.correo_config with (security_invoker = true) as
  select tenant_id, proveedor, host, puerto, seguridad, usuario, remitente_nombre, remitente_email,
         secreto_ref, activo, actualizado_en
    from avisos.config_correo;
create view api.avisos_cola with (security_invoker = true) as
  select id, tenant_id, destinatario, asunto, plantilla, estado, intentos, error, creado_en, enviado_en
    from avisos.cola;

-- Convierte un arreglo JSON de textos en text[] (nulo da arreglo vacío).
create function kb.a_texto_array(p jsonb) returns text[]
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end)), '{}'::text[])
$$;

create function api.kb_buscar(p_q text default null, p_sector text default null, p_limite int default 20)
returns table (id uuid, tenant_id uuid, slug text, titulo text, resumen text, sectores text[],
               origen text, organismo text, version int, rango real)
language sql stable security invoker set search_path = pg_catalog, pg_temp
as $$ select * from kb.buscar(p_q, p_sector, p_limite) $$;

create function api.kb_asignados(p_puesto text default null, p_tarea text default null)
returns table (id uuid, slug text, titulo text, resumen text, sectores text[], origen text,
               obligatorio boolean, destino text)
language sql stable security invoker set search_path = pg_catalog, pg_temp
as $$ select * from kb.asignados(p_puesto, p_tarea) $$;

create function api.kb_copiar(p_id uuid) returns uuid
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select kb.copiar_a_mi_empresa(p_id) $$;

-- Crea o edita contenido propio de la empresa del administrador. El cliente sale del claim.
create function api.kb_guardar(p jsonb) returns uuid
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
begin
  if app.current_tenant_id() is null then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  if v_id is null then
    insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, oficios, tareas, idioma, estado,
                                  pasos, avisos, materiales, origen)
    values (app.current_tenant_id(), p ->> 'slug', p ->> 'titulo', p ->> 'resumen', kb.a_texto_array(p -> 'sectores'),
            kb.a_texto_array(p -> 'oficios'), kb.a_texto_array(p -> 'tareas'), coalesce(p ->> 'idioma', 'es'),
            coalesce(p ->> 'estado', 'borrador'), coalesce(p -> 'pasos', '[]'::jsonb), coalesce(p -> 'avisos', '[]'::jsonb),
            coalesce(p -> 'materiales', '[]'::jsonb), 'propio')
    returning id into v_id;
  else
    update kb.procedimiento set
      slug = coalesce(p ->> 'slug', slug), titulo = coalesce(p ->> 'titulo', titulo),
      resumen = coalesce(p ->> 'resumen', resumen),
      sectores = case when p ? 'sectores' then kb.a_texto_array(p -> 'sectores') else sectores end,
      oficios = case when p ? 'oficios' then kb.a_texto_array(p -> 'oficios') else oficios end,
      tareas = case when p ? 'tareas' then kb.a_texto_array(p -> 'tareas') else tareas end,
      idioma = coalesce(p ->> 'idioma', idioma), estado = coalesce(p ->> 'estado', estado),
      pasos = coalesce(p -> 'pasos', pasos), avisos = coalesce(p -> 'avisos', avisos),
      materiales = coalesce(p -> 'materiales', materiales)
     where id = v_id and tenant_id = app.current_tenant_id();
    if not found then
      raise exception 'Procedimiento no encontrado' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
end
$$;

create function api.kb_borrar(p_id uuid) returns boolean
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  delete from kb.procedimiento where id = p_id and tenant_id = app.current_tenant_id();
  return found;
end
$$;

create function api.kb_asignar(p_procedimiento uuid, p_destino text, p_sede uuid default null,
                               p_puesto text default null, p_tarea text default null,
                               p_obligatorio boolean default false) returns uuid
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
begin
  insert into kb.asignacion (tenant_id, procedimiento_id, destino, sede_id, puesto, tarea, obligatorio)
  values (app.current_tenant_id(), p_procedimiento, p_destino, p_sede, nullif(btrim(p_puesto), ''),
          nullif(btrim(p_tarea), ''), coalesce(p_obligatorio, false))
  returning id into v_id;
  return v_id;
end
$$;

create function api.kb_quitar_asignacion(p_id uuid) returns boolean
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  delete from kb.asignacion where id = p_id and tenant_id = app.current_tenant_id();
  return found;
end
$$;

create function api.kb_guardar_medio(p jsonb) returns uuid
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
begin
  insert into kb.medio (tenant_id, procedimiento_id, tipo, url, titulo, autor, licencia, licencia_url, pagina_fuente, orden)
  values (app.current_tenant_id(), (p ->> 'procedimiento_id')::uuid, p ->> 'tipo', p ->> 'url', p ->> 'titulo',
          p ->> 'autor', p ->> 'licencia', nullif(p ->> 'licencia_url', ''), nullif(p ->> 'pagina_fuente', ''),
          coalesce((p ->> 'orden')::int, 0))
  returning id into v_id;
  return v_id;
end
$$;

create function api.kb_borrar_medio(p_id uuid) returns boolean
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  delete from kb.medio where id = p_id and tenant_id = app.current_tenant_id();
  return found;
end
$$;

create function api.asistente_decidir(p_id uuid, p_decision text) returns jsonb
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select to_jsonb(r) from asistente.decidir_propuesta(p_id, p_decision) r $$;

create function api.asistente_ejecutada(p_id uuid) returns boolean
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  perform asistente.marcar_ejecutada(p_id);
  return true;
end
$$;

-- Datos del servidor de correo de la propia empresa. Sin contraseña: solo el nombre del secreto.
create function api.guardar_correo(p jsonb) returns boolean
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  insert into avisos.config_correo (tenant_id, proveedor, host, puerto, seguridad, usuario, remitente_nombre,
                                    remitente_email, secreto_ref, activo)
  values (app.current_tenant_id(), coalesce(p ->> 'proveedor', 'smtp'), p ->> 'host', (p ->> 'puerto')::int,
          coalesce(p ->> 'seguridad', 'starttls'), p ->> 'usuario', nullif(p ->> 'remitente_nombre', ''),
          p ->> 'remitente_email', p ->> 'secreto_ref', coalesce((p ->> 'activo')::boolean, false))
  on conflict (tenant_id) do update set
    proveedor = excluded.proveedor, host = excluded.host, puerto = excluded.puerto, seguridad = excluded.seguridad,
    usuario = excluded.usuario, remitente_nombre = excluded.remitente_nombre,
    remitente_email = excluded.remitente_email, secreto_ref = excluded.secreto_ref, activo = excluded.activo;
  return true;
end
$$;

create function api.encolar_aviso(p_destinatario text, p_asunto text, p_cuerpo text, p_plantilla text default null)
returns uuid
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select avisos.encolar(p_destinatario, p_asunto, p_cuerpo, p_plantilla) $$;

-- Solo el servicio (la función de borde del asistente, con el cliente y el usuario ya verificados
-- en el JWT) escribe el registro y las propuestas.
create function api.asistente_registrar(p jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
begin
  insert into asistente.registro (id, conversacion_id, tenant_id, user_id, rol, pregunta, respuesta, fuentes, modelo,
                                  estado, error, tokens_entrada, tokens_salida, duracion_ms)
  values (coalesce((p ->> 'id')::uuid, gen_random_uuid()), (p ->> 'conversacion_id')::uuid, (p ->> 'tenant_id')::uuid,
          (p ->> 'user_id')::uuid, (p ->> 'rol')::core.rol, p ->> 'pregunta', p ->> 'respuesta',
          coalesce(p -> 'fuentes', '[]'::jsonb), p ->> 'modelo', p ->> 'estado', p ->> 'error',
          (p ->> 'tokens_entrada')::int, (p ->> 'tokens_salida')::int, (p ->> 'duracion_ms')::int)
  returning id into v_id;
  return v_id;
end
$$;

create function api.asistente_proponer(p jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
begin
  insert into asistente.propuesta (tenant_id, user_id, registro_id, tipo, descripcion, parametros)
  values ((p ->> 'tenant_id')::uuid, (p ->> 'user_id')::uuid, nullif(p ->> 'registro_id', '')::uuid, p ->> 'tipo',
          p ->> 'descripcion', coalesce(p -> 'parametros', '{}'::jsonb))
  returning id into v_id;
  return v_id;
end
$$;

create function api.asistente_purgar() returns int
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select asistente.purgar_vencidos() $$;

revoke all on all functions in schema api from public, anon;
grant select on api.kb_procedimientos, api.kb_medios, api.kb_asignaciones, api.asistente_registro,
                api.asistente_propuestas, api.correo_config, api.avisos_cola to authenticated;
grant execute on function
  api.kb_buscar(text, text, int), api.kb_asignados(text, text), api.kb_copiar(uuid), api.kb_guardar(jsonb),
  api.kb_borrar(uuid), api.kb_asignar(uuid, text, uuid, text, text, boolean), api.kb_quitar_asignacion(uuid),
  api.kb_guardar_medio(jsonb), api.kb_borrar_medio(uuid), api.asistente_decidir(uuid, text),
  api.asistente_ejecutada(uuid), api.guardar_correo(jsonb), api.encolar_aviso(text, text, text, text),
  kb.a_texto_array(jsonb)
  to authenticated;
revoke execute on function api.asistente_registrar(jsonb), api.asistente_proponer(jsonb),
  api.asistente_purgar() from authenticated;
grant execute on function api.asistente_registrar(jsonb), api.asistente_proponer(jsonb),
  api.asistente_purgar() to service_role;
