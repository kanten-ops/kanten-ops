-- Módulo «pausas»: pausas dentro del fichaje, horas netas e incidencias del día con avisos escalonados.
-- Decisiones D-PAU-1 a D-PAU-23 de docs/REGISTRO_DE_DECISIONES.md. Brecha 1 del estudio de capturas de la competencia.
--
-- Reglas que esta migración impone:
--  1. El libro de presencia no cambia: ni su fórmula, ni su contrato cerrado, ni sus funciones. Una pausa son dos eventos más del
--     mismo libro (event_type «pausa_inicio» y «pausa_fin»), con la cadena SHA-256 calculada en el servidor, el mismo método de
--     presencia, el mismo grado de garantía y la misma firma de dispositivo que una entrada o una salida. ledger.extraer ya admite
--     cualquier event_type con el alfabeto restringido, y l1.eventos_efectivos solo mira entrada, salida y correcciones, de modo que
--     la jornada que ya calcula l1.tramos no se altera.
--  2. El motivo de la pausa y si es pagada no caben en el contenido cerrado del evento (no hay texto libre en un libro que no se borra).
--     Viven en pausas.pausa, de solo inserción, con una huella propia fijada por el servidor y la huella de la configuración que se aplicó.
--  3. La configuración (pausas permitidas, duración máxima, pausa pagada, descanso mínimo, tolerancias, escalado y avisos de convenio
--     orientativos) son datos versionados de solo inserción en tres niveles, plataforma, empresa y centro, con la misma herencia por
--     capas que la política de presencia (l1.politica_version), sin tocar esa política ni sus suelos.
--  4. Las incidencias del día las calcula el servidor (pausas.evaluar) a partir del libro. Resolver o justificar una incidencia es otro
--     registro (pausas.incidencia_estado) y nunca altera el libro ni la incidencia detectada.
--  5. Los avisos escalonados usan avisos.cola, que solo encola: no se envía ningún correo. El aviso al trabajador sale primero; si la
--     incidencia sigue abierta pasados X minutos (configurable), se avisa al responsable.
--  6. Todo lleva tenant_id, RLS y política de lectura. Nadie de la API escribe en las tablas: toda escritura pasa por funciones
--     SECURITY DEFINER de api (prefijo pausas_) condicionadas con app.exigir_modulo, y api.fichar sigue siendo la única puerta de fichaje.

insert into core.modulo_catalogo (modulo, nombre, descripcion, clase) values
  ('pausas', 'Pausas e incidencias del día',
   'Pausa y reanudación dentro del fichaje (descanso, comida, gestión u otro, pagada o no), horas netas, panel de incidencias del día con avisos escalonados al trabajador y al responsable, y balance de pausas por periodo con exportación a Excel. Precio provisional pendiente de decisión.',
   'funcional');

create schema pausas;
revoke all on schema pausas from public, anon;
grant usage on schema pausas to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 1. Tipos y tablas
-- ---------------------------------------------------------------------------------------------

-- Un punto de la línea de tiempo de un trabajador: entrada, salida o pausa, ya con las correcciones aprobadas aplicadas.
create type pausas.punto_linea as (t timestamptz, seq bigint, clase text, event_id uuid);

-- Una pausa derivada del libro. estado: cerrada, abierta, cerrada_por_salida (la salida la cerró) o sin_jornada (pausa
-- registrada fuera de una jornada abierta: no cuenta).
create type pausas.tramo_pausa as (
  inicio_event_id uuid, fin_event_id uuid, inicio timestamptz, fin timestamptz, duracion_s bigint, estado text,
  motivo text, pagada boolean, cuenta_descanso boolean, max_min int, entrada_event_id uuid);

-- Resumen de horas de un trabajador entre dos instantes.
create type pausas.resumen_horas as (brutos_s numeric, pagada_s numeric, no_pagada_s numeric, n_pausas int);

-- Versiones de configuración en tres niveles. La plataforma no tiene cliente. Solo inserción: una versión nueva sustituye a la
-- anterior desde su valid_from, y ninguna fila cambia. «valores» de un nivel solo lleva las claves que ese nivel fija.
create table pausas.config_version (
  id uuid primary key default gen_random_uuid(),
  nivel text not null check (nivel in ('plataforma', 'tenant', 'sede')),
  tenant_id uuid references core.tenant (id) on delete restrict,
  sede_id uuid,
  version int not null check (version >= 1),
  valid_from timestamptz not null,
  valores jsonb not null check (jsonb_typeof(valores) = 'object'),
  hash bytea not null check (octet_length(hash) = 32),
  autor uuid,
  creada_en timestamptz not null default clock_timestamp(),
  check ((nivel = 'plataforma') = (tenant_id is null)),
  check ((nivel = 'sede') = (sede_id is not null)),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict
);
create unique index config_version_unica on pausas.config_version
  (nivel, coalesce(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid),
   coalesce(sede_id, '00000000-0000-0000-0000-000000000000'::uuid), version);
create index on pausas.config_version (tenant_id, nivel, sede_id, valid_from);

-- Detalle de cada pausa que el servidor aceptó: lo que no cabe en el evento del libro. Una fila por evento «pausa_inicio».
create table pausas.pausa (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid,
  motivo text not null check (motivo in ('descanso', 'comida', 'gestion', 'otro')),
  pagada boolean not null,
  cuenta_descanso boolean not null,
  max_min int not null check (max_min between 1 and 720),
  config_hash text not null check (config_hash ~ '^[0-9a-f]{64}$'),
  registrada_en timestamptz not null default clock_timestamp(),
  huella bytea not null check (octet_length(huella) = 32),
  primary key (tenant_id, event_id)
);
create index on pausas.pausa (tenant_id, worker_ref);

-- Incidencia detectada. Una por clave: repetir la evaluación no la duplica. La detección nunca cambia: lo que cambia es su
-- estado, que es otro registro.
create table pausas.incidencia (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  sede_id uuid,
  worker_ref uuid not null,
  dia date not null,
  tipo text not null check (tipo in ('sin_entrada', 'sin_salida', 'pausa_excedida', 'fuera_de_zona', 'sin_descanso', 'duplicado')),
  clave text not null check (length(clave) between 3 and 200),
  ref uuid,
  detalle jsonb not null default '{}'::jsonb check (jsonb_typeof(detalle) = 'object'),
  detectada_en timestamptz not null default clock_timestamp(),
  unique (tenant_id, id),
  unique (tenant_id, clave)
);
create index on pausas.incidencia (tenant_id, sede_id, dia);
create index on pausas.incidencia (tenant_id, worker_ref, dia);

-- Resolución, justificación o comentario de una incidencia. El comentario es obligatorio salvo en las resoluciones automáticas.
create table pausas.incidencia_estado (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  incidencia_id uuid not null,
  estado text not null check (estado in ('comentada', 'justificada', 'resuelta', 'reabierta')),
  origen text not null check (origen in ('manual', 'automatico', 'trabajador')),
  comentario text check (comentario is null or length(comentario) <= 1000),
  por uuid,
  en timestamptz not null default clock_timestamp(),
  check (origen = 'automatico' or length(btrim(coalesce(comentario, ''))) >= 3),
  check ((origen = 'automatico') = (por is null)),
  foreign key (tenant_id, incidencia_id) references pausas.incidencia (tenant_id, id) on delete restrict
);
create index on pausas.incidencia_estado (tenant_id, incidencia_id, id);

-- Avisos escalonados: uno por incidencia y nivel. «canales» dice por dónde salió (app, panel, correo en cola).
create table pausas.aviso (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  incidencia_id uuid not null,
  nivel text not null check (nivel in ('trabajador', 'responsable')),
  canales text[] not null check (canales <@ array['app', 'panel', 'correo_en_cola']),
  correos int not null default 0 check (correos >= 0),
  creado_en timestamptz not null default clock_timestamp(),
  unique (incidencia_id, nivel),
  foreign key (tenant_id, incidencia_id) references pausas.incidencia (tenant_id, id) on delete restrict
);
create index on pausas.aviso (tenant_id, incidencia_id);

-- Última evaluación por cliente, para no repetirla si ya la hizo otra sesión hace unos segundos.
create table pausas.latido (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  evaluado_en timestamptz not null
);

-- ---------------------------------------------------------------------------------------------
-- 2. Solo inserción y huella de la pausa
-- ---------------------------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['config_version', 'pausa', 'incidencia', 'incidencia_estado', 'aviso'] loop
    execute format('create trigger solo_insercion_fila before update or delete on pausas.%I
                    for each row execute function ledger.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on pausas.%I
                    for each statement execute function ledger.rechazar_modificacion()', t);
  end loop;
end $$;

create function pausas.huella_pausa(p pausas.pausa) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-PAUSA-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(p.tenant_id) || ledger.uuid_bytes(p.event_id) || ledger.uuid_bytes(p.worker_ref)
    || ledger.campo(p.motivo) || ledger.campo(p.pagada::text) || ledger.campo(p.cuenta_descanso::text)
    || ledger.campo(p.max_min::text) || ledger.campo(p.config_hash))
$$;

create function pausas.fijar_huella() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  new.huella := pausas.huella_pausa(new);
  return new;
end $$;
create trigger huella before insert on pausas.pausa for each row execute function pausas.fijar_huella();

-- ---------------------------------------------------------------------------------------------
-- 3. RLS: solo lectura para la API
-- ---------------------------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['config_version', 'pausa', 'incidencia', 'incidencia_estado', 'aviso', 'latido'] loop
    execute format('revoke all on pausas.%I from public, anon, authenticated, service_role', t);
    execute format('alter table pausas.%I enable row level security', t);
  end loop;
end $$;

-- Quien ve la sede: administrador y dispatcher del cliente, supervisor y operario de esa sede.
create function pausas.ve_sede(p_tenant uuid, p_sede uuid) returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select app.en_mi_tenant(p_tenant) and app.current_rol() is not null and app.current_rol() <> 'superadmin'
         and (app.current_rol() in ('admin_tenant', 'dispatcher') or p_sede = any (app.current_sedes()))
$$;

create function pausas.es_gestor() returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$ select coalesce(app.current_rol() in ('admin_tenant', 'dispatcher', 'supervisor'), false) $$;

create function pausas.mis_worker_refs() returns uuid[]
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(array_agg(t.worker_ref), '{}') from core.trabajador t
   where t.tenant_id = app.current_tenant_id() and t.user_id = auth.uid()
$$;

revoke all on function pausas.ve_sede(uuid, uuid), pausas.es_gestor(), pausas.mis_worker_refs() from public, anon, service_role;
grant execute on function pausas.ve_sede(uuid, uuid), pausas.es_gestor(), pausas.mis_worker_refs() to authenticated;

grant select on pausas.config_version, pausas.pausa, pausas.incidencia, pausas.incidencia_estado, pausas.aviso, pausas.latido to authenticated;

-- La configuración es de lectura para cualquier rol del cliente; las versiones de plataforma, para cualquier rol de cualquier cliente.
create policy leer on pausas.config_version for select to authenticated
  using (app.current_rol() is not null and app.current_rol() <> 'superadmin'
         and (tenant_id is null or app.en_mi_tenant(tenant_id)));
-- Una pausa la ve su dueño y quien gestiona la sede.
create policy leer on pausas.pausa for select to authenticated
  using (pausas.ve_sede(tenant_id, sede_id) and (pausas.es_gestor() or worker_ref = any (pausas.mis_worker_refs())));
create policy leer on pausas.incidencia for select to authenticated
  using (pausas.ve_sede(tenant_id, sede_id) and (pausas.es_gestor() or worker_ref = any (pausas.mis_worker_refs())));
create policy leer on pausas.incidencia_estado for select to authenticated
  using (exists (select 1 from pausas.incidencia i where i.tenant_id = incidencia_estado.tenant_id and i.id = incidencia_estado.incidencia_id));
create policy leer on pausas.aviso for select to authenticated
  using (exists (select 1 from pausas.incidencia i where i.tenant_id = aviso.tenant_id and i.id = aviso.incidencia_id));
create policy leer on pausas.latido for select to authenticated using (app.en_mi_tenant(tenant_id) and pausas.es_gestor());
-- ---------------------------------------------------------------------------------------------
-- 4. Configuración en tres niveles
-- ---------------------------------------------------------------------------------------------

create function pausas.motivos() returns text[]
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select array['descanso', 'comida', 'gestion', 'otro'] $$;

create function pausas.entero_en(p jsonb, p_min int, p_max int) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select coalesce(jsonb_typeof(p) = 'number' and (p #>> '{}') ~ '^[0-9]{1,6}$' and (p #>> '{}')::int between p_min and p_max, false)
$$;

-- Comprobación de un documento de valores. «completo» exige todas las claves (la plantilla de plataforma); un nivel de cliente o
-- de centro solo lleva las que cambia. Devuelve la lista de errores, vacía si es válido.
create function pausas.validar_valores(p_v jsonb, p_completo boolean) returns text[]
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  e text[] := '{}';
  k text;
  m text;
  sk text;
  d text;
  spec jsonb;
  r record;
  n int;
  v_claves constant text[] := array['motivos', 'motivo_obligatorio', 'max_pausas_jornada', 'descanso_minimo_min', 'descanso_desde_jornada_h',
    'tolerancia_entrada_min', 'tolerancia_salida_min', 'aviso_trabajador', 'escalado_responsable_min', 'destinatarios_responsable',
    'avisos_convenio', 'convenio_nota'];
begin
  if jsonb_typeof(p_v) is distinct from 'object' then
    return array['valores: no_es_un_objeto'];
  end if;
  if octet_length(p_v::text) > 8000 then
    return array['valores: demasiado_grande'];
  end if;
  for k in select jsonb_object_keys(p_v) loop
    if k <> all (v_claves) then
      e := e || (left(k, 40) || ': clave_desconocida');
    end if;
  end loop;
  if p_completo then
    foreach k in array v_claves loop
      if not p_v ? k then e := e || (k || ': requerido'); end if;
    end loop;
  end if;

  if p_v ? 'motivos' then
    if jsonb_typeof(p_v -> 'motivos') is distinct from 'object' then
      e := e || 'motivos: tipo'::text;
    else
      for m in select jsonb_object_keys(p_v -> 'motivos') loop
        if m <> all (pausas.motivos()) then
          e := e || ('motivos.' || left(m, 30) || ': motivo_desconocido');
          continue;
        end if;
        spec := p_v -> 'motivos' -> m;
        if jsonb_typeof(spec) is distinct from 'object' then
          e := e || ('motivos.' || m || ': tipo');
          continue;
        end if;
        for sk in select jsonb_object_keys(spec) loop
          if sk <> all (array['permitida', 'max_min', 'pagada', 'cuenta_descanso']) then
            e := e || ('motivos.' || m || '.' || left(sk, 30) || ': clave_desconocida');
          end if;
        end loop;
        if spec ? 'max_min' and not pausas.entero_en(spec -> 'max_min', 1, 720) then
          e := e || ('motivos.' || m || '.max_min: rango_1_720');
        end if;
        foreach sk in array array['permitida', 'pagada', 'cuenta_descanso'] loop
          if spec ? sk and jsonb_typeof(spec -> sk) is distinct from 'boolean' then
            e := e || ('motivos.' || m || '.' || sk || ': booleano');
          end if;
        end loop;
        if p_completo then
          foreach sk in array array['permitida', 'max_min', 'pagada', 'cuenta_descanso'] loop
            if not spec ? sk then e := e || ('motivos.' || m || '.' || sk || ': requerido'); end if;
          end loop;
        end if;
      end loop;
      if p_completo then
        foreach m in array pausas.motivos() loop
          if not (p_v -> 'motivos') ? m then e := e || ('motivos.' || m || ': requerido'); end if;
        end loop;
      end if;
    end if;
  end if;

  for r in select * from (values ('max_pausas_jornada', 1, 20), ('descanso_minimo_min', 0, 240), ('descanso_desde_jornada_h', 1, 24),
                                 ('tolerancia_entrada_min', 0, 240), ('tolerancia_salida_min', 0, 720),
                                 ('escalado_responsable_min', 5, 1440)) x (k, mn, mx) loop
    if p_v ? r.k and not pausas.entero_en(p_v -> r.k, r.mn, r.mx) then
      e := e || (r.k || ': rango_' || r.mn || '_' || r.mx);
    end if;
  end loop;
  foreach k in array array['motivo_obligatorio', 'aviso_trabajador'] loop
    if p_v ? k and jsonb_typeof(p_v -> k) is distinct from 'boolean' then
      e := e || (k || ': booleano');
    end if;
  end loop;

  if p_v ? 'destinatarios_responsable' then
    if jsonb_typeof(p_v -> 'destinatarios_responsable') is distinct from 'string' or length(p_v ->> 'destinatarios_responsable') > 500 then
      e := e || 'destinatarios_responsable: texto_de_hasta_500'::text;
    else
      n := 0;
      for d in select btrim(x) from unnest(string_to_array(p_v ->> 'destinatarios_responsable', ',')) x where btrim(x) <> '' loop
        n := n + 1;
        if d !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
          e := e || 'destinatarios_responsable: correo_no_valido'::text;
          exit;
        end if;
      end loop;
      if n > 10 then e := e || 'destinatarios_responsable: hasta_10_correos'::text; end if;
    end if;
  end if;
  if p_v ? 'convenio_nota' and (jsonb_typeof(p_v -> 'convenio_nota') is distinct from 'string' or length(p_v ->> 'convenio_nota') > 500) then
    e := e || 'convenio_nota: texto_de_hasta_500'::text;
  end if;
  if p_v ? 'avisos_convenio' then
    if jsonb_typeof(p_v -> 'avisos_convenio') is distinct from 'array' or jsonb_array_length(p_v -> 'avisos_convenio') > 10 then
      e := e || 'avisos_convenio: lista_de_hasta_10'::text;
    else
      for spec in select x from jsonb_array_elements(p_v -> 'avisos_convenio') x loop
        if jsonb_typeof(spec) is distinct from 'object'
           or exists (select 1 from jsonb_object_keys(spec) kk where kk not in ('codigo', 'texto', 'marca'))
           or jsonb_typeof(spec -> 'codigo') is distinct from 'string' or (spec ->> 'codigo') !~ '^[a-z][a-z0-9_]{1,39}$'
           or jsonb_typeof(spec -> 'texto') is distinct from 'string' or length(btrim(spec ->> 'texto')) not between 1 and 300
           or (spec ? 'marca' and (spec ->> 'marca') not in ('V', 'R', 'NV')) then
          e := e || 'avisos_convenio: elemento_no_valido'::text;
          exit;
        end if;
      end loop;
    end if;
  end if;
  return e[1:20];
end
$$;

create function pausas.hash_config(p_nivel text, p_tenant uuid, p_sede uuid, p_version int, p_valid_from timestamptz, p_valores jsonb)
returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-PAUSAS-CONFIG-V1', 'UTF8') || '\x00'::bytea
    || ledger.campo(p_nivel) || ledger.opt_uuid(p_tenant) || ledger.opt_uuid(p_sede)
    || int4send(p_version) || ledger.micros(p_valid_from) || ledger.campo(p_valores::text))
$$;

-- Versión vigente de un nivel en un instante: la última con valid_from anterior o igual.
create function pausas.version_en(p_nivel text, p_tenant uuid, p_sede uuid, p_en timestamptz) returns pausas.config_version
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select v.* from pausas.config_version v
   where v.nivel = p_nivel and v.tenant_id is not distinct from p_tenant and v.sede_id is not distinct from p_sede and v.valid_from <= p_en
   order by v.valid_from desc, v.version desc
   limit 1
$$;

-- Superpone un nivel sobre otro: las claves del nivel de arriba sustituyen a las de abajo, y los motivos se mezclan uno a uno.
create function pausas.fusionar(p_base jsonb, p_sobre jsonb) returns jsonb
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  r jsonb := p_base;
  k text;
  m text;
begin
  if p_sobre is null then
    return p_base;
  end if;
  for k in select jsonb_object_keys(p_sobre) loop
    if k = 'motivos' then
      if not r ? 'motivos' then
        r := r || jsonb_build_object('motivos', '{}'::jsonb);
      end if;
      for m in select jsonb_object_keys(p_sobre -> 'motivos') loop
        r := jsonb_set(r, array['motivos', m], coalesce(r -> 'motivos' -> m, '{}'::jsonb) || (p_sobre -> 'motivos' -> m));
      end loop;
    else
      r := jsonb_set(r, array[k], p_sobre -> k);
    end if;
  end loop;
  return r;
end $$;

-- Configuración efectiva de un cliente y un centro en un instante, con el origen de cada valor. Si el instante es anterior a la
-- primera versión de plataforma se usa la primera (un evento antiguo no se queda sin reglas).
create function pausas.config_vigente(p_tenant uuid, p_sede uuid, p_en timestamptz) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  p pausas.config_version;
  t pausas.config_version;
  s pausas.config_version;
  v jsonb;
  o jsonb;
begin
  p := pausas.version_en('plataforma', null, null, p_en);
  if p.id is null then
    select x.* into p from pausas.config_version x where x.nivel = 'plataforma' order by x.valid_from, x.version limit 1;
  end if;
  if p.id is null then
    raise exception 'No hay configuración de pausas de plataforma' using errcode = '22023';
  end if;
  t := pausas.version_en('tenant', p_tenant, null, p_en);
  if p_sede is not null then
    s := pausas.version_en('sede', p_tenant, p_sede, p_en);
  end if;
  v := p.valores;
  select coalesce(jsonb_object_agg(k, 'plataforma'::text), '{}'::jsonb) into o from jsonb_object_keys(v) k;
  if t.id is not null then
    v := pausas.fusionar(v, t.valores);
    o := o || (select coalesce(jsonb_object_agg(k, 'tenant'::text), '{}'::jsonb) from jsonb_object_keys(t.valores) k);
  end if;
  if s.id is not null then
    v := pausas.fusionar(v, s.valores);
    o := o || (select coalesce(jsonb_object_agg(k, 'sede'::text), '{}'::jsonb) from jsonb_object_keys(s.valores) k);
  end if;
  return jsonb_build_object('valores', v, 'origen', o,
    'versiones', jsonb_build_object('plataforma', p.id, 'tenant', t.id, 'sede', s.id),
    'hash', encode(sha256(p.hash || coalesce(t.hash, ''::bytea) || coalesce(s.hash, ''::bytea)), 'hex'), 'en', p_en);
end
$$;

-- Plantilla de plataforma: interna, la publica Kanten con un guion auditado. Una versión nueva no tiene vigencia pasada ni anterior
-- a la de la versión anterior; la única excepción es la semilla de esta migración.
create function pausas.publicar_plataforma(p_valores jsonb, p_valid_from timestamptz) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  e text[] := pausas.validar_valores(p_valores, true);
  v_version int;
  v_id uuid := gen_random_uuid();
  v_hash bytea;
begin
  if cardinality(e) > 0 then
    raise exception 'Configuración no válida: %', array_to_string(e[1:5], '; ') using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('kanten-pausas-plataforma', 0));
  if exists (select 1 from pausas.config_version v where v.nivel = 'plataforma') then
    if p_valid_from is null or p_valid_from < now() then
      raise exception 'Una configuración nueva no tiene vigencia pasada' using errcode = '22023';
    end if;
    if p_valid_from < (select max(v.valid_from) from pausas.config_version v where v.nivel = 'plataforma') then
      raise exception 'Una configuración no entra antes que su versión anterior' using errcode = '22023';
    end if;
  end if;
  select coalesce(max(v.version), 0) + 1 into v_version from pausas.config_version v where v.nivel = 'plataforma';
  v_hash := pausas.hash_config('plataforma', null, null, v_version, p_valid_from, p_valores);
  insert into pausas.config_version (id, nivel, version, valid_from, valores, hash)
  values (v_id, 'plataforma', v_version, p_valid_from, p_valores, v_hash);
  return jsonb_build_object('estado', 'publicada', 'id', v_id, 'version', v_version, 'hash', encode(v_hash, 'hex'));
end
$$;

-- Plantilla estándar «Pausas v1». Las cifras son propuestas del producto y no están contrastadas con ningún convenio (NV); el
-- descanso mínimo de quince minutos cada seis horas es el que cita el artículo 34.4 del Estatuto de los Trabajadores (R: fuente
-- secundaria, no releída en el BOE). Todo es orientativo y cada empresa lo cambia desde su nivel.
select pausas.publicar_plataforma($j${
  "motivos": {
    "descanso": {"permitida": true,  "max_min": 20, "pagada": false, "cuenta_descanso": true},
    "comida":   {"permitida": true,  "max_min": 60, "pagada": false, "cuenta_descanso": true},
    "gestion":  {"permitida": true,  "max_min": 30, "pagada": true,  "cuenta_descanso": false},
    "otro":     {"permitida": false, "max_min": 15, "pagada": false, "cuenta_descanso": false}
  },
  "motivo_obligatorio": false,
  "max_pausas_jornada": 6,
  "descanso_minimo_min": 15,
  "descanso_desde_jornada_h": 6,
  "tolerancia_entrada_min": 10,
  "tolerancia_salida_min": 30,
  "aviso_trabajador": true,
  "escalado_responsable_min": 30,
  "destinatarios_responsable": "",
  "avisos_convenio": [
    {"codigo": "et_34_4", "marca": "R",
     "texto": "Orientativo: el Estatuto de los Trabajadores (art. 34.4) pide un descanso de al menos 15 minutos cuando la jornada continuada pasa de 6 horas. Tu convenio puede mejorarlo. Kanten Ops no certifica el cumplimiento legal."},
    {"codigo": "convenio_propio", "marca": "NV",
     "texto": "Orientativo: revisa en tu convenio colectivo si el tiempo de bocadillo o de descanso cuenta como trabajo efectivo y si las pausas deben ser pagadas."}
  ],
  "convenio_nota": ""
}$j$::jsonb, timestamptz '2026-01-01 00:00:00+00');

revoke all on function pausas.motivos(), pausas.entero_en(jsonb, int, int), pausas.validar_valores(jsonb, boolean),
  pausas.hash_config(text, uuid, uuid, int, timestamptz, jsonb), pausas.version_en(text, uuid, uuid, timestamptz),
  pausas.fusionar(jsonb, jsonb), pausas.config_vigente(uuid, uuid, timestamptz), pausas.publicar_plataforma(jsonb, timestamptz)
  from public, anon, authenticated, service_role;
-- ---------------------------------------------------------------------------------------------
-- 5. Línea de tiempo, pausas y estado de la jornada
-- ---------------------------------------------------------------------------------------------

-- Entradas y salidas efectivas del trabajador (con las correcciones aprobadas) y sus eventos de pausa, por hora declarada y,
-- a igual hora, por orden de llegada al libro.
create function pausas.linea(p_tenant uuid, p_worker uuid, p_desde timestamptz, p_hasta timestamptz)
returns setof pausas.punto_linea
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select x.t, x.seq, x.clase, x.event_id from (
    select e.t, e.seq, e.clase, e.event_id from l1.eventos_efectivos(p_tenant, p_worker, p_desde, p_hasta) e
    union all
    select ev.t_wall, ev.seq, ev.event_type, ev.event_id from ledger.evento ev
     where ev.tenant_id = p_tenant and ev.worker_ref = p_worker and ev.event_type in ('pausa_inicio', 'pausa_fin')
       and ev.t_wall >= p_desde and ev.t_wall <= p_hasta) x
  order by x.t, x.seq
$$;

-- Rellena el motivo y las reglas de una pausa: las que se guardaron al aceptarla o, si el evento llegó por otra puerta sin detalle,
-- las del motivo «otro» con la configuración vigente al empezar.
create function pausas.armar_tramo(p_tenant uuid, p_sede uuid, p_ini_ev uuid, p_fin_ev uuid, p_ini timestamptz, p_fin timestamptz,
                                   p_estado text, p_entrada uuid) returns pausas.tramo_pausa
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  tr pausas.tramo_pausa;
  x pausas.pausa;
  m jsonb;
begin
  tr.inicio_event_id := p_ini_ev;
  tr.fin_event_id := p_fin_ev;
  tr.inicio := p_ini;
  tr.fin := p_fin;
  tr.estado := p_estado;
  tr.entrada_event_id := p_entrada;
  tr.duracion_s := case when p_fin is null then null else floor(extract(epoch from p_fin - p_ini))::bigint end;
  select a.* into x from pausas.pausa a where a.tenant_id = p_tenant and a.event_id = p_ini_ev;
  if found then
    tr.motivo := x.motivo;
    tr.pagada := x.pagada;
    tr.cuenta_descanso := x.cuenta_descanso;
    tr.max_min := x.max_min;
  else
    m := pausas.config_vigente(p_tenant, p_sede, p_ini) -> 'valores' -> 'motivos' -> 'otro';
    tr.motivo := 'otro';
    tr.pagada := (m ->> 'pagada')::boolean;
    tr.cuenta_descanso := (m ->> 'cuenta_descanso')::boolean;
    tr.max_min := (m ->> 'max_min')::int;
  end if;
  return tr;
end
$$;

-- Pausas de un trabajador cuyo inicio cae entre dos instantes. Una pausa empieza dentro de una jornada abierta y la cierra su
-- «pausa_fin» o, si no llega, la salida (estado «cerrada_por_salida»). Una pausa que empieza fuera de jornada se devuelve como
-- «sin_jornada», con duración cero: no cuenta. Un segundo inicio con la pausa abierta y un fin sin pausa abierta se ignoran.
create function pausas.tramos_pausa(p_tenant uuid, p_worker uuid, p_desde timestamptz, p_hasta timestamptz)
returns setof pausas.tramo_pausa
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_sede uuid := (select t.sede_id from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker);
  r pausas.punto_linea;
  tr pausas.tramo_pausa;
  v_dentro boolean := false;
  v_entrada uuid;
  v_ab boolean := false;
  v_ini_ev uuid;
  v_ini_t timestamptz;
begin
  for r in select * from pausas.linea(p_tenant, p_worker, p_desde - interval '2 days', p_hasta) loop
    if r.clase = 'entrada' then
      if not v_dentro then
        v_dentro := true;
        v_entrada := r.event_id;
      end if;
    elsif r.clase = 'salida' then
      if v_dentro then
        if v_ab then
          tr := pausas.armar_tramo(p_tenant, v_sede, v_ini_ev, null, v_ini_t, r.t, 'cerrada_por_salida', v_entrada);
          if tr.inicio >= p_desde then return next tr; end if;
          v_ab := false;
        end if;
        v_dentro := false;
        v_entrada := null;
      end if;
    elsif r.clase = 'pausa_inicio' then
      if not v_dentro then
        tr := pausas.armar_tramo(p_tenant, v_sede, r.event_id, null, r.t, r.t, 'sin_jornada', null);
        if tr.inicio >= p_desde then return next tr; end if;
      elsif not v_ab then
        v_ab := true;
        v_ini_ev := r.event_id;
        v_ini_t := r.t;
      end if;
    elsif r.clase = 'pausa_fin' then
      if v_ab then
        tr := pausas.armar_tramo(p_tenant, v_sede, v_ini_ev, r.event_id, v_ini_t, r.t, 'cerrada', v_entrada);
        if tr.inicio >= p_desde then return next tr; end if;
        v_ab := false;
      end if;
    end if;
  end loop;
  if v_ab then
    tr := pausas.armar_tramo(p_tenant, v_sede, v_ini_ev, null, v_ini_t, null, 'abierta', v_entrada);
    if tr.inicio >= p_desde then return next tr; end if;
  end if;
end
$$;

-- Estado del trabajador en un instante: si hay jornada abierta, si está en pausa y cuántas pausas lleva en la jornada. Solo cuenta
-- lo que el libro tiene hasta ese instante.
create function pausas.estado_en(p_tenant uuid, p_worker uuid, p_t timestamptz) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  tr l1.tramo;
  p pausas.tramo_pausa;
  v_dentro boolean := false;
  v_n int := 0;
  v_hay boolean := false;
  v_pausa pausas.tramo_pausa;
begin
  select x.* into tr from l1.tramos(p_tenant, p_worker, p_t - interval '2 days', p_t) x
   where x.estado = 'abierta' order by x.inicio desc limit 1;
  v_dentro := found and tr.inicio > p_t - interval '36 hours';
  if v_dentro then
    for p in select * from pausas.tramos_pausa(p_tenant, p_worker, tr.inicio - interval '1 minute', p_t) x
              where x.entrada_event_id = tr.entrada_event_id and x.estado <> 'sin_jornada' loop
      v_n := v_n + 1;
      if p.estado = 'abierta' then
        v_pausa := p;
        v_hay := true;
      end if;
    end loop;
  end if;
  return jsonb_build_object('dentro', v_dentro, 'entrada_event_id', case when v_dentro then tr.entrada_event_id end,
    'entrada_t', case when v_dentro then tr.inicio end, 'en_pausa', v_hay, 'pausa_event_id', v_pausa.inicio_event_id,
    'pausa_t', v_pausa.inicio, 'pausa_motivo', v_pausa.motivo, 'pausa_pagada', v_pausa.pagada, 'pausa_max_min', v_pausa.max_min,
    'n_pausas', v_n);
end
$$;

-- Comprobación de un evento de pausa antes de entrar al libro. Devuelve {ok: true, motivo, pagada, ...} o {ok: false, motivo}.
-- El estado se mide en la hora declarada del evento, de modo que un evento hecho sin red y recibido tarde se valida contra la
-- jornada de entonces. Toma el bloqueo del cliente para que dos pausas a la vez de un mismo trabajador no pasen las dos.
create function pausas.validar_evento(p_tenant uuid, w core.trabajador, c ledger.campos_evento, p_ev jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_cfg jsonb;
  v jsonb;
  est jsonb;
  v_motivo text;
  m jsonb;
begin
  perform ledger.bloquear_tenant(p_tenant);
  v_cfg := pausas.config_vigente(p_tenant, w.sede_id, c.t_wall);
  v := v_cfg -> 'valores';
  est := pausas.estado_en(p_tenant, c.worker_ref, c.t_wall);
  if c.event_type = 'pausa_inicio' then
    if not (est ->> 'dentro')::boolean then
      return jsonb_build_object('ok', false, 'motivo', 'pausa_sin_jornada');
    elsif (est ->> 'en_pausa')::boolean then
      return jsonb_build_object('ok', false, 'motivo', 'ya_en_pausa');
    end if;
    v_motivo := nullif(btrim(coalesce(p_ev #>> '{pausa,motivo}', '')), '');
    if v_motivo is null then
      if (v ->> 'motivo_obligatorio')::boolean then
        return jsonb_build_object('ok', false, 'motivo', 'motivo_obligatorio');
      end if;
      v_motivo := 'descanso';
    end if;
    if v_motivo <> all (pausas.motivos()) then
      return jsonb_build_object('ok', false, 'motivo', 'motivo_no_valido');
    end if;
    m := v -> 'motivos' -> v_motivo;
    if not (m ->> 'permitida')::boolean then
      return jsonb_build_object('ok', false, 'motivo', 'motivo_no_permitido');
    end if;
    if (est ->> 'n_pausas')::int >= (v ->> 'max_pausas_jornada')::int then
      return jsonb_build_object('ok', false, 'motivo', 'demasiadas_pausas');
    end if;
    return jsonb_build_object('ok', true, 'motivo_pausa', v_motivo, 'pagada', (m ->> 'pagada')::boolean,
      'cuenta_descanso', (m ->> 'cuenta_descanso')::boolean, 'max_min', (m ->> 'max_min')::int, 'config_hash', v_cfg ->> 'hash');
  end if;
  -- pausa_fin
  if not (est ->> 'en_pausa')::boolean then
    return jsonb_build_object('ok', false, 'motivo', 'sin_pausa_abierta');
  end if;
  return jsonb_build_object('ok', true);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Horas netas
-- ---------------------------------------------------------------------------------------------

-- Horas brutas de los tramos de jornada que cuentan (los mismos que usa horario.minutos_fichados) y pausas que caen dentro de
-- ellos, partidas en pagadas y no pagadas. Solo una pausa cerrada, o cerrada por la salida, descuenta: una pausa abierta pertenece
-- a una jornada que aún no cuenta.
create function pausas.neto(p_tenant uuid, p_worker uuid, p_desde timestamptz, p_hasta timestamptz) returns pausas.resumen_horas
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r pausas.resumen_horas;
begin
  with tr as (
    select t.* from l1.tramos(p_tenant, p_worker, p_desde, p_hasta) t where t.computa and t.duracion_s is not null
  ), pa as (
    select p.* from pausas.tramos_pausa(p_tenant, p_worker, p_desde - interval '2 days', p_hasta) p
     where p.estado in ('cerrada', 'cerrada_por_salida') and p.duracion_s > 0
  )
  select coalesce((select sum(tr.duracion_s) from tr), 0),
         coalesce((select sum(extract(epoch from least(pa.fin, tr.fin) - greatest(pa.inicio, tr.inicio)))
                     from tr join pa on pa.fin > tr.inicio and pa.inicio < tr.fin where pa.pagada), 0),
         coalesce((select sum(extract(epoch from least(pa.fin, tr.fin) - greatest(pa.inicio, tr.inicio)))
                     from tr join pa on pa.fin > tr.inicio and pa.inicio < tr.fin where not pa.pagada), 0),
         coalesce((select count(*) from tr join pa on pa.fin > tr.inicio and pa.inicio < tr.fin), 0)::int
    into r.brutos_s, r.pagada_s, r.no_pagada_s, r.n_pausas;
  return r;
end
$$;

-- Los minutos fichados pasan a ser netos: se descuentan las pausas no pagadas. Sin ninguna pausa en el rango, el resultado es el de
-- siempre. Se redefine aquí con la misma firma (la original está en 20261223000100_planificacion_completa.sql) para que el informe de
-- periodo, la bolsa de horas y los contadores usen horas netas sin tocar nada más.
create or replace function horario.minutos_fichados(p_tenant uuid, p_worker uuid, p_desde timestamptz, p_hasta timestamptz) returns numeric
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  n pausas.resumen_horas;
begin
  if not exists (select 1 from ledger.evento e where e.tenant_id = p_tenant and e.worker_ref = p_worker
                  and e.event_type = 'pausa_inicio' and e.t_wall >= p_desde - interval '2 days' and e.t_wall <= p_hasta) then
    return coalesce((select sum(t.duracion_s) from l1.tramos(p_tenant, p_worker, p_desde, p_hasta) t where t.computa and t.duracion_s is not null), 0) / 60.0;
  end if;
  n := pausas.neto(p_tenant, p_worker, p_desde, p_hasta);
  return greatest(0, n.brutos_s - n.no_pagada_s) / 60.0;
end
$$;

revoke all on function pausas.linea(uuid, uuid, timestamptz, timestamptz),
  pausas.armar_tramo(uuid, uuid, uuid, uuid, timestamptz, timestamptz, text, uuid),
  pausas.tramos_pausa(uuid, uuid, timestamptz, timestamptz), pausas.estado_en(uuid, uuid, timestamptz),
  pausas.validar_evento(uuid, core.trabajador, ledger.campos_evento, jsonb), pausas.neto(uuid, uuid, timestamptz, timestamptz)
  from public, anon, authenticated, service_role;
-- ---------------------------------------------------------------------------------------------
-- 8. Fichaje: api.fichar admite la pausa y la reanudación
-- ---------------------------------------------------------------------------------------------

-- Copia literal de api.fichar (20261228000100, que a su vez copia la de 20261221000200) con tres cambios para las pausas (D-PAU-3):
-- la rama de eventos de pausa, que pasa por la misma verificación de método, geocerca y grado que la entrada y la salida; la foto y la
-- firma no se piden en una pausa (ya van en la entrada y la salida); y el detalle de la pausa aceptada, que se guarda en pausas.pausa.
create or replace function api.fichar(p_contenido text, p_turno_ref uuid default null, p_evidencia jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c ledger.campos_evento;
  w core.trabajador;
  v_ev jsonb := coalesce(p_evidencia, '{}'::jsonb);
  v_pol jsonb;
  v_val jsonb;
  v_metodo text;
  v_avisos text[] := '{}';
  v_refuerzo text;
  v_uv boolean := false;
  v_canje fich.qr_canje;
  v_prueba fich.passkey_prueba;
  v_geo jsonb;
  v_geo_res jsonb;
  v_modo text;
  v_lat double precision; v_lon double precision; v_prec int;
  v_res text;
  v_foto jsonb;
  v_pct int;
  v_req boolean;
  v_g smallint;
  v_pin fich.pin_trabajador;
  v_resp jsonb;
  v_motivo text;
  v_ruta text;
  v_firma jsonb;
  v_firma_req boolean;
  v_ruta_f text;
  j jsonb;
  t l4.turno_asignado;
  v_vmot text;
  v_dup boolean;
  v_baja smallint := 0;
  v_senal boolean := false;
  v_pausa jsonb;
  v_esp boolean;
begin
  c := ledger.extraer(p_contenido);
  if c.origen <> 'aparato' then
    raise exception 'Por esta vía solo se registran eventos de aparato' using errcode = '42501';
  end if;
  v_metodo := c.metodo_declarado;
  select * into w from core.trabajador x where x.tenant_id = s.tenant and x.worker_ref = c.worker_ref;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  -- Un reintento de un evento ya guardado no vuelve a verificar nada (los códigos de un solo uso ya se gastaron).
  select exists (select 1 from ledger.evento_clave k where k.tenant_id = s.tenant and k.event_id = c.event_id) into v_dup;
  if v_dup then
    return ledger.ingerir_evento(p_contenido);
  end if;
  -- Ámbito de quien registra: el operario solo lo propio; el supervisor, sus sedes (ledger.ingerir_evento lo repite).
  if s.rol = 'operario' and w.user_id is distinct from s.usuario then
    raise exception 'Un operario solo registra eventos propios' using errcode = '42501';
  elsif s.rol = 'supervisor' and not coalesce(w.sede_id = any (s.sedes), false) then
    raise exception 'El trabajador está fuera del ámbito del supervisor' using errcode = '42501';
  end if;

  -- La pausa y la reanudación llevan la misma verificación que la entrada y la salida (método, geocerca, grado), más el estado de
  -- la jornada: no se pausa fuera de jornada ni dos veces, y no se reanuda sin pausa (D-PAU-3). El resto de eventos que no son
  -- entrada o salida (correcciones, etc.) no llevan verificación de método.
  v_esp := c.event_type in ('pausa_inicio', 'pausa_fin');
  if v_esp then
    if not app.modulo_activo_en(s.tenant, 'pausas') then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'modulo_no_contratado');
    end if;
    v_pausa := pausas.validar_evento(s.tenant, w, c, v_ev);
    if not (v_pausa ->> 'ok')::boolean then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, v_pausa ->> 'motivo');
    end if;
  elsif c.event_type not in ('entrada', 'salida') then
    return api.registrar_fichaje_simple(p_contenido, p_turno_ref);
  end if;

  v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
  v_val := v_pol -> 'valores';

  -- 1. Método admitido por la política y por el módulo.
  if v_metodo <> 'sesion_app' and not app.modulo_activo_en(s.tenant, 'metodos_fichaje') then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'modulo_no_contratado');
  end if;
  if v_metodo in ('nfc_sdm', 'tarjeta_terminal', 'qr_fijo', 'puente_cuadrilla') then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_no_admitido_por_esta_via');
  end if;
  if v_metodo not in ('sesion_app', 'qr_dinamico', 'pin_kiosco', 'passkey') then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_desconocido');
  end if;
  if not coalesce(v_val -> 'metodos_permitidos' ? v_metodo, false) then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_no_admitido_en_la_sede');
  end if;

  -- 1b. Dispositivo vinculado (D-ACC-6). Un fichaje por QR o PIN desde un dispositivo que no está
  -- vinculado no se bloquea por defecto: baja un grado y queda marcado. La empresa elige permitir,
  -- marcar o rechazar. Sin sesión de Auth o con la vinculación apagada no hay nada que comprobar.
  if v_metodo in ('qr_dinamico', 'pin_kiosco') and acceso.estado_dispositivo_fichaje() = 'no_vinculado' then
    case acceso.politica_qr(s.tenant)
      when 'rechazar' then
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'dispositivo_no_vinculado');
      when 'marcar' then
        v_baja := 1;
        v_senal := true;
        v_avisos := array_append(v_avisos, 'dispositivo_no_vinculado');
      else
        null;
    end case;
  end if;

  -- 2. Prueba propia de cada método.
  if v_metodo = 'qr_dinamico' then
    select * into v_canje from fich.qr_canje q
     where q.tenant_id = s.tenant and q.id = nullif(v_ev ->> 'qr_canje', '')::uuid for update;
    if not found or v_canje.worker_ref <> c.worker_ref or v_canje.sede_id <> w.sede_id then
      v_motivo := 'qr_canje_no_valido';
    elsif v_canje.evento_id is not null then
      v_motivo := 'qr_canje_ya_usado';
    elsif abs(extract(epoch from c.t_wall - v_canje.canjeado_en)) > 600 then
      v_motivo := 'qr_canje_fuera_de_tiempo';
    end if;
  elsif v_metodo = 'pin_kiosco' then
    if s.rol not in ('supervisor', 'admin_tenant') then
      v_motivo := 'pin_solo_en_tableta_de_la_sede';
    else
      select * into v_pin from fich.pin_trabajador p where p.tenant_id = s.tenant and p.trabajador_id = w.id for update;
      if not found then
        v_motivo := 'sin_pin';
      elsif v_pin.bloqueado_hasta is not null and v_pin.bloqueado_hasta > clock_timestamp() then
        v_motivo := 'pin_bloqueado';
      elsif v_ev ->> 'pin' is null or v_pin.resumen <> extensions.crypt(v_ev ->> 'pin', v_pin.resumen) then
        update fich.pin_trabajador set intentos = intentos + 1,
               bloqueado_hasta = case when intentos + 1 >= (v_val ->> 'pin_intentos_max')::int
                                      then clock_timestamp() + make_interval(mins => (v_val ->> 'pin_bloqueo_min')::int) end
         where tenant_id = s.tenant and trabajador_id = w.id;
        v_motivo := 'pin_incorrecto';
      else
        update fich.pin_trabajador set intentos = 0, bloqueado_hasta = null where tenant_id = s.tenant and trabajador_id = w.id;
      end if;
    end if;
  end if;
  -- Llave del teléfono: método principal o refuerzo.
  if v_motivo is null and (v_metodo = 'passkey' or v_ev ? 'passkey_prueba') then
    select * into v_prueba from fich.passkey_prueba p
     where p.tenant_id = s.tenant and p.id = nullif(v_ev ->> 'passkey_prueba', '')::uuid for update;
    if not found or v_prueba.worker_ref <> c.worker_ref then
      v_motivo := 'passkey_prueba_no_valida';
    elsif v_prueba.evento_id is not null then
      v_motivo := 'passkey_prueba_ya_usada';
    elsif abs(extract(epoch from c.t_wall - v_prueba.verificada_en)) > 300 then
      v_motivo := 'passkey_prueba_fuera_de_tiempo';
    elsif coalesce((v_val ->> 'biometria')::boolean, false) and not v_prueba.verificacion_usuario then
      v_motivo := 'passkey_sin_verificacion_de_usuario';
    else
      v_uv := v_prueba.verificacion_usuario;
      if v_metodo <> 'passkey' then v_refuerzo := 'passkey'; end if;
    end if;
  end if;
  if v_motivo is not null then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, v_motivo);
  end if;

  -- 3. Geocerca en el servidor. La posición se usa y se descarta.
  v_geo := fich.geocerca_vigente(s.tenant, w.sede_id);
  v_modo := coalesce(v_geo ->> 'modo', 'off');
  -- La tableta de la sede está en la sede: la geocerca es para los métodos del teléfono personal (D-FICH-07).
  if v_modo <> 'off' and (v_geo ->> 'tipo') is not null and v_metodo <> 'pin_kiosco' then
    if v_ev ? 'posicion' and jsonb_typeof(v_ev -> 'posicion') = 'object' then
      begin
        v_lat := (v_ev -> 'posicion' ->> 'lat')::double precision;
        v_lon := (v_ev -> 'posicion' ->> 'lon')::double precision;
        v_prec := round((v_ev -> 'posicion' ->> 'precision_m')::numeric)::int;
      exception when others then
        v_lat := null; v_lon := null; v_prec := null;
      end;
    end if;
    -- El compromiso del evento ata la posición declarada al evento firmado por el teléfono.
    j := p_contenido::jsonb;
    if v_lat is not null and j ? 'pos_commit' and (j ->> 'pos_commit') is distinct from encode(sha256(convert_to(
         format('%s:%s:%s:%s', c.event_id, round(v_lat::numeric, 6), round(v_lon::numeric, 6), v_prec), 'UTF8')), 'hex') then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'compromiso_de_posicion_no_coincide');
    end if;
    v_geo_res := fich.evaluar_geocerca(v_geo, v_lat, v_lon, v_prec, (v_val ->> 'geocerca_precision_max_m')::int);
    v_res := v_geo_res ->> 'resultado';
    if v_res <> 'dentro' then
      if v_modo = 'exigir' then
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo,
          case v_res when 'fuera' then 'fuera_de_geocerca' else 'ubicacion_no_confirmada' end);
      end if;
      v_avisos := array_append(v_avisos, case v_res when 'fuera' then 'fuera_de_geocerca' else 'ubicacion_no_confirmada' end);
    end if;
  end if;

  -- 4. Foto de evidencia.
  v_pct := case when v_esp then 0 else coalesce((v_val ->> 'foto_fichaje_pct')::int, 0) end;
  v_req := fich.foto_requerida(c.event_id, v_pct) or (v_metodo = 'pin_kiosco' and v_pct > 0);
  if v_ev ? 'foto' and jsonb_typeof(v_ev -> 'foto') = 'object' then
    v_ruta := format('%s/%s/%s.jpg', s.tenant, w.sede_id, c.event_id);
    if (v_ev -> 'foto' ->> 'ruta') is distinct from v_ruta or (v_ev -> 'foto' ->> 'sha256') !~ '^[0-9a-f]{64}$'
       or coalesce((v_ev -> 'foto' ->> 'bytes')::int, 0) not between 1 and 2000000 then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'foto_no_valida');
    end if;
    v_foto := v_ev -> 'foto';
    -- El servidor ya calculó el SHA-256 de los bytes al recibirlos (función fichaje-foto): la huella declarada
    -- tiene que coincidir con la verificada (D-FICH-13).
    if not exists (select 1 from fich.foto_subida u where u.tenant_id = s.tenant and u.ruta = v_ruta
                    and u.sha256 = v_foto ->> 'sha256' and u.bytes = (v_foto ->> 'bytes')::int) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'foto_no_verificada');
    end if;
  elsif v_req then
    if coalesce((v_val ->> 'foto_exigir')::boolean, false) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'foto_obligatoria');
    end if;
    v_avisos := array_append(v_avisos, 'falta_foto');
  end if;

  -- 4b. Firma manuscrita (tableta o móvil), con la misma verificación de huella que la foto.
  v_firma_req := coalesce((v_val ->> 'firma_fichaje')::boolean, false) and not v_esp;
  if v_ev ? 'firma' and jsonb_typeof(v_ev -> 'firma') = 'object' then
    v_ruta_f := format('%s/%s/%s.firma.png', s.tenant, w.sede_id, c.event_id);
    if (v_ev -> 'firma' ->> 'ruta') is distinct from v_ruta_f or (v_ev -> 'firma' ->> 'sha256') !~ '^[0-9a-f]{64}$'
       or coalesce((v_ev -> 'firma' ->> 'bytes')::int, 0) not between 1 and 200000 then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'firma_no_valida');
    end if;
    v_firma := v_ev -> 'firma';
    if not exists (select 1 from fich.foto_subida u where u.tenant_id = s.tenant and u.ruta = v_ruta_f
                    and u.sha256 = v_firma ->> 'sha256' and u.bytes = (v_firma ->> 'bytes')::int) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'firma_no_verificada');
    end if;
  elsif v_firma_req then
    if coalesce((v_val ->> 'firma_exigir')::boolean, false) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'firma_obligatoria');
    end if;
    v_avisos := array_append(v_avisos, 'falta_firma');
  end if;

  -- 5. Grado verificado frente al mínimo de la sede.
  v_g := fich.grado(v_metodo, v_uv, v_refuerzo is not null, coalesce(v_res = 'dentro', false));
  -- El grado baja uno (nunca por debajo de 1) cuando el dispositivo no está vinculado y la empresa lo marca.
  if v_baja > 0 then
    v_g := greatest(1, v_g - v_baja)::smallint;
  end if;
  if v_g < (v_val ->> 'g_minimo')::int then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'garantia_insuficiente');
  end if;
  if c.g_level_declarado > v_g then
    v_avisos := array_append(v_avisos, 'garantia_declarada_superior');
  end if;

  -- 6. Al libro, y después las tablas laterales (misma transacción: o todo o nada).
  v_resp := ledger.ingerir_evento(p_contenido);
  if v_resp ->> 'estado' not in ('creado', 'duplicado') then
    return v_resp;
  end if;
  if v_resp ->> 'estado' = 'creado' then
    insert into fich.verificacion (tenant_id, event_id, worker_ref, sede_id, metodo, g_declarado, g_verificado, refuerzo, geocerca,
                                   geocerca_modo, distancia_m, precision_m, foto_requerida, foto, firma_requerida, firma, avisos, politica_hash)
    values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_metodo, c.g_level_declarado, v_g, v_refuerzo, v_res, v_modo,
            (v_geo_res ->> 'distancia_m')::int, v_prec, v_req, v_foto is not null, v_firma_req, v_firma is not null, v_avisos, v_pol ->> 'hash')
    on conflict (tenant_id, event_id) do nothing;
    if c.event_type = 'pausa_inicio' then
      insert into pausas.pausa (tenant_id, event_id, worker_ref, sede_id, motivo, pagada, cuenta_descanso, max_min, config_hash)
      values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_pausa ->> 'motivo_pausa', (v_pausa ->> 'pagada')::boolean,
              (v_pausa ->> 'cuenta_descanso')::boolean, (v_pausa ->> 'max_min')::int, v_pausa ->> 'config_hash')
      on conflict (tenant_id, event_id) do nothing;
    end if;
    if v_senal then
      perform acceso.registrar_senal(s.tenant, s.usuario, s.usuario, 'fichaje_sin_vincular', null,
        jsonb_build_object('metodo', v_metodo, 'evento', c.event_id, 'g_verificado', v_g));
    end if;
    if v_canje.id is not null then update fich.qr_canje set evento_id = c.event_id where id = v_canje.id; end if;
    if v_prueba.id is not null then update fich.passkey_prueba set evento_id = c.event_id where id = v_prueba.id; end if;
    if v_foto is not null then
      insert into fich.foto (tenant_id, event_id, worker_ref, sede_id, ruta, sha256, bytes, motivo)
      values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_ruta, v_foto ->> 'sha256', (v_foto ->> 'bytes')::int,
              case when v_metodo = 'pin_kiosco' then 'tableta' when v_pct >= 100 then 'sistematica' else 'aleatoria' end)
      on conflict (tenant_id, event_id) do nothing;
    end if;
    if v_firma is not null then
      insert into fich.firma (tenant_id, event_id, worker_ref, sede_id, ruta, sha256, bytes)
      values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_ruta_f, v_firma ->> 'sha256', (v_firma ->> 'bytes')::int)
      on conflict (tenant_id, event_id) do nothing;
    end if;
  end if;

  -- 7. Vínculo con el turno (como api.registrar_fichaje: un vínculo inválido nunca pierde el evento).
  if p_turno_ref is not null then
    select * into t from l4.turnos_vigentes(s.tenant) x where x.turno_ref = p_turno_ref;
    if not app.modulo_activo_en(s.tenant, 'cuadrantes') then
      v_vmot := 'modulo_no_contratado';
    elsif c.event_type not in ('entrada', 'salida') then
      v_vmot := 'tipo_no_ligable';
    elsif not found or t.worker_ref is distinct from w.worker_ref then
      v_vmot := 'turno_no_es_de_la_persona';
    end if;
    if v_vmot is not null then
      return v_resp || jsonb_build_object('vinculo', 'rechazado', 'vinculo_motivo', v_vmot, 'g_verificado', v_g, 'avisos', to_jsonb(v_avisos));
    end if;
    insert into plan.fichaje_turno (tenant_id, event_id, turno_ref, worker_ref, sede_id)
    values (s.tenant, c.event_id, t.turno_ref, t.worker_ref, t.sede_id) on conflict (tenant_id, event_id) do nothing;
    return v_resp || jsonb_build_object('vinculo', 'ligado', 'g_verificado', v_g, 'avisos', to_jsonb(v_avisos));
  end if;
  return v_resp || jsonb_build_object('g_verificado', v_g, 'avisos', to_jsonb(v_avisos));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Incidencias del día: detección, resolución automática y avisos escalonados
-- ---------------------------------------------------------------------------------------------

-- Estado efectivo: abierta mientras no haya una resolución o justificación posterior a la última reapertura. Un comentario no cierra.
create function pausas.estado_de(p_tenant uuid, p_incidencia uuid) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce((select case x.estado when 'reabierta' then 'abierta' else x.estado end
                     from pausas.incidencia_estado x
                    where x.tenant_id = p_tenant and x.incidencia_id = p_incidencia and x.estado in ('resuelta', 'justificada', 'reabierta')
                    order by x.id desc limit 1), 'abierta')
$$;

create function pausas.texto_tipo(p_tipo text, p_para text) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select case when p_para = 'trabajador' then
    case p_tipo
      when 'sin_entrada' then 'No consta tu fichaje de entrada del turno previsto.'
      when 'sin_salida' then 'Tu jornada sigue abierta: no consta tu fichaje de salida.'
      when 'pausa_excedida' then 'Una pausa tuya duró más de lo permitido.'
      when 'fuera_de_zona' then 'Un fichaje tuyo se hizo fuera de la zona de la sede.'
      when 'sin_descanso' then 'Tu jornada no alcanzó el descanso mínimo.'
      else 'Hay un fichaje repetido en tu jornada.' end
  else
    case p_tipo
      when 'sin_entrada' then 'Una persona no fichó la entrada a tiempo.'
      when 'sin_salida' then 'Una persona olvidó fichar la salida.'
      when 'pausa_excedida' then 'Una persona excedió la duración máxima de una pausa.'
      when 'fuera_de_zona' then 'Una persona fichó fuera de la zona de la sede.'
      when 'sin_descanso' then 'Una jornada terminó sin el descanso mínimo.'
      else 'Hay un fichaje duplicado.' end
  end
$$;

-- Una incidencia por clave: repetir la evaluación no la duplica. Devuelve verdadero si es nueva.
create function pausas.registrar_incidencia(p_tenant uuid, p_sede uuid, p_worker uuid, p_dia date, p_tipo text, p_clave text, p_ref uuid,
                                            p_detalle jsonb, p_ahora timestamptz) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  insert into pausas.incidencia (tenant_id, sede_id, worker_ref, dia, tipo, clave, ref, detalle, detectada_en)
  values (p_tenant, p_sede, p_worker, p_dia, p_tipo, p_clave, p_ref, coalesce(p_detalle, '{}'::jsonb), p_ahora)
  on conflict (tenant_id, clave) do nothing;
  return found;
end
$$;

-- Correos del aviso a quien tiene la incidencia. Sin correo conocido solo queda el aviso en la app.
create function pausas.encolar_trabajador(p_tenant uuid, p_worker uuid, p_tipo text) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_email text;
begin
  select u.email into v_email from core.trabajador t join auth.users u on u.id = t.user_id
   where t.tenant_id = p_tenant and t.worker_ref = p_worker;
  if v_email is null or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    return 0;
  end if;
  -- creado_por es el propio cliente: el aviso lo genera el sistema, no una persona. Solo se encola; no se envía nada.
  insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
  values (p_tenant, p_tenant, v_email, 'Kanten Ops: incidencia de fichaje',
          pausas.texto_tipo(p_tipo, 'trabajador') || E'\n\nAbre la app, en Fichaje, para comentarla. Si no se resuelve, se avisará a tu responsable.',
          'pausas_aviso_trabajador');
  return 1;
end
$$;

create function pausas.encolar_responsables(p_tenant uuid, p_sede uuid, p_dia date, p_tipo text, p_destinatarios text) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_d text;
  v_sede text := coalesce((select s.nombre from core.sede s where s.tenant_id = p_tenant and s.id = p_sede), 'sin sede');
  n int := 0;
begin
  if coalesce(btrim(p_destinatarios), '') = '' then
    return 0;
  end if;
  foreach v_d in array string_to_array(p_destinatarios, ',') loop
    v_d := btrim(v_d);
    if v_d ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
      values (p_tenant, p_tenant, v_d, left('Kanten Ops: incidencia sin resolver en ' || v_sede, 200),
              pausas.texto_tipo(p_tipo, 'responsable') || E'\nSede: ' || v_sede || E'\nDía: ' || p_dia::text
              || E'\n\nResuélvela o justifícala en Incidencias del día, en la consola.', 'pausas_escalado');
      n := n + 1;
    end if;
  end loop;
  return n;
end
$$;

-- Evalúa las incidencias de un cliente a una hora. Idempotente: detecta lo que falta, cierra sola lo que ya no es cierto (entrada que
-- llega tarde, salida corregida) y emite los avisos que tocan. Con p_ahora nulo usa la hora del servidor.
create function pausas.evaluar(p_tenant uuid, p_ahora timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ahora timestamptz := coalesce(p_ahora, clock_timestamp());
  w record;
  tr l1.tramo;
  pa pausas.tramo_pausa;
  tu l4.turno_asignado;
  r record;
  v_cfg jsonb;
  v jsonb;
  v_pol jsonb;
  v_pausas pausas.tramo_pausa[];
  v_claves text[];
  v_tol_e int;
  v_tol_s int;
  v_dia date;
  v_fin_turno timestamptz;
  v_limite timestamptz;
  v_rest bigint;
  v_min_desc int;
  v_desde_h int;
  v_dur bigint;
  v_aw timestamptz;
  n_corr int;
  v_nuevas int := 0;
  v_auto int := 0;
  v_avisos_t int := 0;
  v_avisos_r int := 0;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('pausas.evaluar:' || p_tenant::text, 0)) then
    return jsonb_build_object('omitido', true);
  end if;

  for w in
    select t.worker_ref, t.sede_id from core.trabajador t
     where t.tenant_id = p_tenant and t.estado <> 'baja'
       and (exists (select 1 from ledger.evento e where e.tenant_id = p_tenant and e.worker_ref = t.worker_ref
                     and e.t_wall > v_ahora - interval '40 hours' and e.t_wall <= v_ahora)
            or exists (select 1 from l4.turnos_vigentes(p_tenant) x where x.worker_ref = t.worker_ref
                        and x.inicio > v_ahora - interval '40 hours' and x.inicio <= v_ahora))
  loop
    v_cfg := pausas.config_vigente(p_tenant, w.sede_id, v_ahora);
    v := v_cfg -> 'valores';
    v_tol_e := (v ->> 'tolerancia_entrada_min')::int;
    v_tol_s := (v ->> 'tolerancia_salida_min')::int;
    v_min_desc := (v ->> 'descanso_minimo_min')::int;
    v_desde_h := (v ->> 'descanso_desde_jornada_h')::int;
    v_pol := l1.politica_vigente(p_tenant, w.sede_id, v_ahora);
    v_claves := '{}';

    -- a) No fichó la entrada a tiempo: un turno publicado ya empezado más la tolerancia, sin entrada ni jornada abierta, y sin
    --    ausencia que cubra el día.
    for tu in select x.* from l4.turnos_vigentes(p_tenant) x
               where x.worker_ref = w.worker_ref and x.inicio > v_ahora - interval '36 hours'
                 and x.inicio + make_interval(mins => v_tol_e) <= v_ahora loop
      v_dia := horario.fecha_local(p_tenant, tu.sede_id, tu.inicio);
      if horario.ausente(p_tenant, w.worker_ref, v_dia) then
        continue;
      end if;
      if exists (select 1 from l1.eventos_efectivos(p_tenant, w.worker_ref, tu.inicio - interval '3 hours', least(tu.fin, v_ahora)) e
                  where e.clase = 'entrada')
         or coalesce((pausas.estado_en(p_tenant, w.worker_ref, tu.inicio + make_interval(mins => v_tol_e)) ->> 'dentro')::boolean, false) then
        continue;
      end if;
      v_claves := v_claves || ('sin_entrada:' || tu.turno_ref);
      if pausas.registrar_incidencia(p_tenant, tu.sede_id, w.worker_ref, v_dia, 'sin_entrada', 'sin_entrada:' || tu.turno_ref, tu.turno_ref,
           jsonb_build_object('turno_inicio', tu.inicio, 'turno_fin', tu.fin, 'tolerancia_min', v_tol_e, 'ref_t', tu.inicio), v_ahora) then
        v_nuevas := v_nuevas + 1;
      end if;
    end loop;

    -- b) Jornadas: salida olvidada, fichajes repetidos y jornada sin el descanso mínimo.
    v_pausas := array(select p from pausas.tramos_pausa(p_tenant, w.worker_ref, v_ahora - interval '40 hours', v_ahora) p);
    for tr in select * from l1.tramos(p_tenant, w.worker_ref, v_ahora - interval '36 hours', v_ahora) loop
      if tr.estado = 'abierta' then
        select max(x.fin) into v_fin_turno from l4.turnos_vigentes(p_tenant) x
         where x.worker_ref = w.worker_ref and tr.inicio >= x.inicio - interval '2 hours' and tr.inicio < x.fin;
        v_limite := coalesce(v_fin_turno + make_interval(mins => v_tol_s),
                             tr.inicio + make_interval(hours => l1.num(v_pol, 'jornada_max_abierta_h')::int));
        if v_ahora > v_limite then
          v_claves := v_claves || ('sin_salida:' || tr.entrada_event_id);
          if pausas.registrar_incidencia(p_tenant, w.sede_id, w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, tr.inicio), 'sin_salida',
               'sin_salida:' || tr.entrada_event_id, tr.entrada_event_id,
               jsonb_build_object('entrada', tr.inicio, 'limite', v_limite, 'ref_t', tr.inicio), v_ahora) then
            v_nuevas := v_nuevas + 1;
          end if;
        end if;
      elsif tr.estado = 'cierre_automatico' then
        v_claves := v_claves || ('sin_salida:' || tr.entrada_event_id);
        if pausas.registrar_incidencia(p_tenant, w.sede_id, w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, tr.inicio), 'sin_salida',
             'sin_salida:' || tr.entrada_event_id, tr.entrada_event_id,
             jsonb_build_object('entrada', tr.inicio, 'salida_automatica', tr.fin, 'ref_t', tr.inicio), v_ahora) then
          v_nuevas := v_nuevas + 1;
        end if;
      elsif tr.estado = 'repetido' then
        if pausas.registrar_incidencia(p_tenant, w.sede_id, w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, coalesce(tr.inicio, tr.fin)),
             'duplicado', 'duplicado:' || coalesce(tr.entrada_event_id, tr.salida_event_id), coalesce(tr.entrada_event_id, tr.salida_event_id),
             jsonb_build_object('hora', coalesce(tr.inicio, tr.fin), 'ref_t', coalesce(tr.inicio, tr.fin)), v_ahora) then
          v_nuevas := v_nuevas + 1;
        end if;
      elsif tr.estado = 'valida' and v_min_desc > 0 and tr.duracion_s >= v_desde_h * 3600 then
        v_rest := 0;
        foreach pa in array v_pausas loop
          if pa.entrada_event_id is not distinct from tr.entrada_event_id and pa.cuenta_descanso and pa.estado in ('cerrada', 'cerrada_por_salida') then
            v_rest := v_rest + coalesce(pa.duracion_s, 0);
          end if;
        end loop;
        if v_rest < v_min_desc * 60 then
          if pausas.registrar_incidencia(p_tenant, w.sede_id, w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, tr.inicio), 'sin_descanso',
               'sin_descanso:' || tr.entrada_event_id, tr.entrada_event_id,
               jsonb_build_object('jornada_min', round(tr.duracion_s / 60.0), 'descanso_min', round(v_rest / 60.0), 'requerido_min', v_min_desc,
                                  'desde_h', v_desde_h, 'ref_t', tr.inicio), v_ahora) then
            v_nuevas := v_nuevas + 1;
          end if;
        end if;
      end if;
    end loop;

    -- c) Pausa excedida: cerrada o todavía abierta, por encima del máximo de su motivo.
    foreach pa in array v_pausas loop
      if pa.estado in ('cerrada', 'cerrada_por_salida', 'abierta') and pa.inicio > v_ahora - interval '36 hours' then
        v_dur := coalesce(pa.duracion_s, floor(extract(epoch from v_ahora - pa.inicio))::bigint);
        if v_dur > pa.max_min * 60 then
          if pausas.registrar_incidencia(p_tenant, w.sede_id, w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, pa.inicio), 'pausa_excedida',
               'pausa_excedida:' || pa.inicio_event_id, pa.inicio_event_id,
               jsonb_build_object('motivo', pa.motivo, 'max_min', pa.max_min, 'minutos', round(v_dur / 60.0), 'abierta', pa.estado = 'abierta',
                                  'ref_t', pa.inicio), v_ahora) then
            v_nuevas := v_nuevas + 1;
          end if;
        end if;
      end if;
    end loop;

    -- d) Fichaje fuera de zona, según lo que el servidor midió al aceptarlo (la posición no se guarda).
    for r in select vf.event_id, vf.sede_id, e.event_type, e.t_wall
               from fich.verificacion vf
               join ledger.evento_clave k on k.tenant_id = vf.tenant_id and k.event_id = vf.event_id
               join ledger.evento e on e.tenant_id = k.tenant_id and e.seq = k.seq and e.t_received = k.t_received
              where vf.tenant_id = p_tenant and vf.worker_ref = w.worker_ref and vf.geocerca = 'fuera'
                and e.t_wall > v_ahora - interval '36 hours' and e.t_wall <= v_ahora loop
      if pausas.registrar_incidencia(p_tenant, coalesce(r.sede_id, w.sede_id), w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, r.t_wall),
           'fuera_de_zona', 'fuera_de_zona:' || r.event_id, r.event_id,
           jsonb_build_object('evento', r.event_type, 'hora', r.t_wall, 'ref_t', r.t_wall), v_ahora) then
        v_nuevas := v_nuevas + 1;
      end if;
    end loop;

    -- e) Lo que ya no es cierto se cierra solo: la entrada que llegó, el turno que cambió, la salida corregida. Solo las incidencias
    --    cuya hora de referencia cae dentro de lo que esta pasada ha recalculado.
    for r in select i.id, i.tipo from pausas.incidencia i
              where i.tenant_id = p_tenant and i.worker_ref = w.worker_ref and i.tipo in ('sin_entrada', 'sin_salida')
                and (i.detalle ->> 'ref_t')::timestamptz > v_ahora - interval '34 hours'
                and not (i.clave = any (v_claves))
                and pausas.estado_de(p_tenant, i.id) = 'abierta' loop
      insert into pausas.incidencia_estado (tenant_id, incidencia_id, estado, origen, comentario, por, en)
      values (p_tenant, r.id, 'resuelta', 'automatico',
              case r.tipo when 'sin_entrada' then 'Resuelta sola: consta una entrada o el turno ya no existe.' else 'Resuelta sola: la jornada ya tiene salida.' end,
              null, v_ahora);
      v_auto := v_auto + 1;
    end loop;
  end loop;

  -- Avisos escalonados. Primero al trabajador (en la app, y correo a la cola si se conoce) y, si pasados X minutos sigue abierta, al
  -- responsable (en el panel, y correo a la cola si la empresa fijó destinatarios).
  for r in select i.id, i.sede_id, i.worker_ref, i.dia, i.tipo, i.detectada_en from pausas.incidencia i
            where i.tenant_id = p_tenant and i.detectada_en > v_ahora - interval '3 days' and i.detectada_en <= v_ahora
              and pausas.estado_de(p_tenant, i.id) = 'abierta'
            order by i.detectada_en loop
    v := pausas.config_vigente(p_tenant, r.sede_id, v_ahora) -> 'valores';
    select a.creado_en into v_aw from pausas.aviso a where a.tenant_id = p_tenant and a.incidencia_id = r.id and a.nivel = 'trabajador';
    if v_aw is null and (v ->> 'aviso_trabajador')::boolean then
      n_corr := pausas.encolar_trabajador(p_tenant, r.worker_ref, r.tipo);
      insert into pausas.aviso (tenant_id, incidencia_id, nivel, canales, correos, creado_en)
      values (p_tenant, r.id, 'trabajador', case when n_corr > 0 then array['app', 'correo_en_cola'] else array['app'] end, n_corr, v_ahora);
      v_aw := v_ahora;
      v_avisos_t := v_avisos_t + 1;
    end if;
    if not exists (select 1 from pausas.aviso a where a.tenant_id = p_tenant and a.incidencia_id = r.id and a.nivel = 'responsable')
       and v_ahora >= coalesce(v_aw, r.detectada_en) + make_interval(mins => (v ->> 'escalado_responsable_min')::int) then
      n_corr := pausas.encolar_responsables(p_tenant, r.sede_id, r.dia, r.tipo, v ->> 'destinatarios_responsable');
      insert into pausas.aviso (tenant_id, incidencia_id, nivel, canales, correos, creado_en)
      values (p_tenant, r.id, 'responsable', case when n_corr > 0 then array['panel', 'correo_en_cola'] else array['panel'] end, n_corr, v_ahora);
      v_avisos_r := v_avisos_r + 1;
    end if;
  end loop;

  insert into pausas.latido (tenant_id, evaluado_en) values (p_tenant, clock_timestamp())
  on conflict (tenant_id) do update set evaluado_en = excluded.evaluado_en;
  return jsonb_build_object('nuevas', v_nuevas, 'cerradas_solas', v_auto, 'avisos_trabajador', v_avisos_t, 'avisos_responsable', v_avisos_r);
end
$$;

-- Evalúa solo si hace más de p_seg segundos de la última pasada.
create function pausas.evaluar_si_toca(p_tenant uuid, p_seg int default 30) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if exists (select 1 from pausas.latido l where l.tenant_id = p_tenant and l.evaluado_en > clock_timestamp() - make_interval(secs => p_seg)) then
    return jsonb_build_object('omitido', true);
  end if;
  return pausas.evaluar(p_tenant, null);
end
$$;

-- Para el planificador (pg_cron): evalúa a todos los clientes con el módulo.
create function pausas.mantenimiento() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t record;
  n int := 0;
begin
  for t in select m.tenant_id from core.modulo_tenant m where m.modulo = 'pausas' and m.activo loop
    perform pausas.evaluar(t.tenant_id, null);
    n := n + 1;
  end loop;
  return jsonb_build_object('clientes', n);
end
$$;

create function pausas.programar_mantenimiento() returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if to_regnamespace('cron') is null then
    return 'sin_pg_cron';
  end if;
  execute $c$select cron.schedule('pausas-evaluar', '*/5 * * * *', 'select pausas.mantenimiento()')$c$;
  return 'programada';
end
$$;
select pausas.programar_mantenimiento();

revoke all on function pausas.estado_de(uuid, uuid), pausas.texto_tipo(text, text),
  pausas.registrar_incidencia(uuid, uuid, uuid, date, text, text, uuid, jsonb, timestamptz), pausas.encolar_trabajador(uuid, uuid, text),
  pausas.encolar_responsables(uuid, uuid, date, text, text), pausas.evaluar(uuid, timestamptz), pausas.evaluar_si_toca(uuid, int),
  pausas.mantenimiento(), pausas.programar_mantenimiento() from public, anon, authenticated, service_role;
-- ---------------------------------------------------------------------------------------------
-- 9. API del trabajador: estado, configuración y comentarios
-- ---------------------------------------------------------------------------------------------

-- Lo que la app necesita para el botón Pausar: si el módulo está activo, las reglas del centro del trabajador y su estado actual. La
-- app guarda esta respuesta en el teléfono y calcula el estado sin red a partir de sus propios recibos.
create function api.pausas_mi_estado() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_cfg jsonb;
  v jsonb;
begin
  if not app.modulo_activo_en(s.tenant, 'pausas') then
    return jsonb_build_object('activo', false);
  end if;
  w := horario.mi_ficha(s, null);
  if w.id is null then
    return jsonb_build_object('activo', true, 'sin_ficha', true);
  end if;
  v_cfg := pausas.config_vigente(s.tenant, w.sede_id, clock_timestamp());
  v := v_cfg -> 'valores';
  return jsonb_build_object('activo', true, 'worker_ref', w.worker_ref, 'sede_id', w.sede_id,
    'estado', pausas.estado_en(s.tenant, w.worker_ref, clock_timestamp()),
    'config', jsonb_build_object('motivos', v -> 'motivos', 'motivo_obligatorio', v -> 'motivo_obligatorio',
      'max_pausas_jornada', v -> 'max_pausas_jornada', 'descanso_minimo_min', v -> 'descanso_minimo_min',
      'descanso_desde_jornada_h', v -> 'descanso_desde_jornada_h', 'avisos_convenio', v -> 'avisos_convenio',
      'convenio_nota', v -> 'convenio_nota'),
    'hash', v_cfg ->> 'hash');
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 10. API de configuración
-- ---------------------------------------------------------------------------------------------

-- Configuración efectiva de un centro (o de la empresa si no se da centro), con el origen de cada valor.
create function api.pausas_config(p_sede uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_cfg jsonb;
begin
  perform app.exigir_modulo('pausas');
  if s.rol = 'operario' then
    raise exception 'Solo quien gestiona consulta los ajustes' using errcode = '42501';
  end if;
  if p_sede is not null and not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if p_sede is not null and s.rol = 'supervisor' and not (p_sede = any (s.sedes)) then
    raise exception 'La sede está fuera del ámbito del supervisor' using errcode = '42501';
  end if;
  v_cfg := pausas.config_vigente(s.tenant, p_sede, clock_timestamp());
  return jsonb_build_object('sede_id', p_sede, 'valores', v_cfg -> 'valores', 'origen', v_cfg -> 'origen', 'versiones', v_cfg -> 'versiones',
    'hash', v_cfg ->> 'hash');
end
$$;

-- Publica una versión nueva de la empresa (p_sede nulo) o de un centro. Lleva solo lo que cambia: se mezcla con la versión vigente de ese
-- nivel y queda guardada la versión completa. Un valor nulo quita la clave de ese nivel (vuelve a heredar), y un motivo nulo quita sus
-- cambios. Empieza a valer ahora o en la fecha dada, nunca en el pasado ni antes que la versión anterior del mismo nivel.
create function api.pausas_publicar_config(p_valores jsonb, p_sede uuid default null, p_desde timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  e text[];
  v_nivel text := case when p_sede is null then 'tenant' else 'sede' end;
  v_desde timestamptz := coalesce(p_desde, clock_timestamp());
  v_version int;
  v_ultima timestamptz;
  v_id uuid := gen_random_uuid();
  v_hash bytea;
  v_base jsonb;
  v_set jsonb;
  v_nuevo jsonb;
  k text;
begin
  perform app.exigir_modulo('pausas');
  if p_sede is null then
    perform l1.exigir_admin_mfa(s);
  else
    perform fich.exigir_sede_gestion(s, p_sede);
  end if;
  if jsonb_typeof(p_valores) is distinct from 'object' then
    raise exception 'Configuración no válida: no es un objeto' using errcode = '22023';
  end if;
  -- Lo que se pone (sin los nulos) se valida solo; los nulos son las claves que se quitan.
  v_set := (select coalesce(jsonb_object_agg(x.key, x.value), '{}'::jsonb) from jsonb_each(p_valores) x where jsonb_typeof(x.value) <> 'null');
  if v_set ? 'motivos' and jsonb_typeof(v_set -> 'motivos') = 'object' then
    v_set := jsonb_set(v_set, '{motivos}',
      (select coalesce(jsonb_object_agg(x.key, x.value), '{}'::jsonb) from jsonb_each(v_set -> 'motivos') x where jsonb_typeof(x.value) <> 'null'));
  end if;
  e := pausas.validar_valores(v_set, false);
  if cardinality(e) > 0 then
    raise exception 'Configuración no válida: %', array_to_string(e[1:5], '; ') using errcode = '22023';
  end if;
  if v_desde < clock_timestamp() - interval '1 minute' then
    raise exception 'Una configuración nueva no tiene vigencia pasada' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('kanten-pausas:' || s.tenant::text || ':' || coalesce(p_sede::text, ''), 0));
  select coalesce(max(v.version), 0) + 1, max(v.valid_from) into v_version, v_ultima from pausas.config_version v
   where v.nivel = v_nivel and v.tenant_id = s.tenant and v.sede_id is not distinct from p_sede;
  if v_ultima is not null and v_desde < v_ultima then
    v_desde := v_ultima;
  end if;
  v_base := coalesce((pausas.version_en(v_nivel, s.tenant, p_sede, clock_timestamp())).valores, '{}'::jsonb);
  v_nuevo := pausas.fusionar(v_base, v_set);
  for k in select x.key from jsonb_each(p_valores) x where jsonb_typeof(x.value) = 'null' loop
    if k = 'motivos' then
      v_nuevo := v_nuevo - 'motivos';
    else
      v_nuevo := v_nuevo - k;
    end if;
  end loop;
  if jsonb_typeof(p_valores -> 'motivos') = 'object' and v_nuevo ? 'motivos' then
    for k in select x.key from jsonb_each(p_valores -> 'motivos') x where jsonb_typeof(x.value) = 'null' loop
      v_nuevo := jsonb_set(v_nuevo, '{motivos}', (v_nuevo -> 'motivos') - k);
    end loop;
    if v_nuevo -> 'motivos' = '{}'::jsonb then
      v_nuevo := v_nuevo - 'motivos';
    end if;
  end if;
  v_hash := pausas.hash_config(v_nivel, s.tenant, p_sede, v_version, v_desde, v_nuevo);
  insert into pausas.config_version (id, nivel, tenant_id, sede_id, version, valid_from, valores, hash, autor)
  values (v_id, v_nivel, s.tenant, p_sede, v_version, v_desde, v_nuevo, v_hash, s.actor);
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'pausas.config', 'pausas.config_version:' || v_id, null,
    jsonb_build_object('nivel', v_nivel, 'sede', p_sede, 'version', v_version, 'hash', encode(v_hash, 'hex'))::text);
  return jsonb_build_object('estado', 'publicada', 'id', v_id, 'nivel', v_nivel, 'version', v_version, 'valid_from', v_desde,
    'hash', encode(v_hash, 'hex'), 'valores', v_nuevo);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 11. Incidencias del día: evaluar, resolver, justificar
-- ---------------------------------------------------------------------------------------------

-- Pone al día las incidencias del cliente. Como mucho cada 30 segundos aunque lo pidan varias pantallas; el planificador la repite
-- cada pocos minutos aunque nadie mire.
create function api.pausas_evaluar() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('pausas');
  if s.rol = 'operario' then
    raise exception 'Solo quien gestiona evalúa las incidencias' using errcode = '42501';
  end if;
  return pausas.evaluar_si_toca(s.tenant, 30);
end
$$;

-- Registro de estado de una incidencia con las reglas de quién puede qué. El operario solo comenta las suyas; el administrador con
-- segundo factor y el supervisor de la sede resuelven, justifican y reabren; el dispatcher solo lee.
create function pausas.decidir(s l1.sesion, p_incidencia uuid, p_estado text, p_comentario text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  i pausas.incidencia;
  v_com text := btrim(coalesce(p_comentario, ''));
  v_origen text;
  v_actual text;
begin
  if p_estado is null or p_estado not in ('comentada', 'justificada', 'resuelta', 'reabierta') then
    raise exception 'Estado no válido' using errcode = '22023';
  end if;
  if length(v_com) < 3 or length(v_com) > 1000 then
    raise exception 'El comentario es obligatorio: entre 3 y 1000 caracteres' using errcode = '22023';
  end if;
  select x.* into i from pausas.incidencia x where x.tenant_id = s.tenant and x.id = p_incidencia;
  if not found then
    raise exception 'La incidencia no existe' using errcode = '42501';
  end if;
  if s.rol = 'operario' then
    if p_estado <> 'comentada' then
      raise exception 'Un operario solo comenta sus incidencias' using errcode = '42501';
    end if;
    perform l1.trabajador(s, i.worker_ref, false);
    v_origen := 'trabajador';
  else
    perform l1.trabajador(s, i.worker_ref, true);
    v_origen := 'manual';
  end if;
  v_actual := pausas.estado_de(s.tenant, i.id);
  if p_estado = 'reabierta' and v_actual = 'abierta' then
    raise exception 'La incidencia ya está abierta' using errcode = '22023';
  end if;
  if p_estado in ('justificada', 'resuelta') and v_actual <> 'abierta' then
    raise exception 'La incidencia ya está cerrada' using errcode = '22023';
  end if;
  insert into pausas.incidencia_estado (tenant_id, incidencia_id, estado, origen, comentario, por)
  values (s.tenant, i.id, p_estado, v_origen, v_com, s.actor);
  if v_origen = 'manual' and p_estado <> 'comentada' then
    perform ledger.registrar_auditoria(s.tenant, s.actor, 'pausas.incidencia_' || p_estado, 'pausas.incidencia:' || i.id, v_actual,
      jsonb_build_object('tipo', i.tipo, 'dia', i.dia)::text);
  end if;
  return true;
end
$$;

create function api.pausas_resolver(p_incidencia uuid, p_estado text, p_comentario text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('pausas');
  return pausas.decidir(s, p_incidencia, p_estado, p_comentario);
end
$$;

create function api.pausas_resolver_lote(p_ids uuid[], p_estado text, p_comentario text) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid;
  n int := 0;
begin
  perform app.exigir_modulo('pausas');
  if s.rol = 'operario' then
    raise exception 'Solo quien gestiona resuelve varias a la vez' using errcode = '42501';
  end if;
  if p_ids is null or cardinality(p_ids) = 0 or cardinality(p_ids) > 200 then
    raise exception 'Entre 1 y 200 incidencias' using errcode = '22023';
  end if;
  for v_id in select distinct x from unnest(p_ids) x loop
    -- Las que ya no están abiertas se saltan: el lote no falla por una que otra persona acaba de cerrar.
    if pausas.estado_de(s.tenant, v_id) = 'abierta' or p_estado not in ('justificada', 'resuelta') then
      perform pausas.decidir(s, v_id, p_estado, p_comentario);
      n := n + 1;
    end if;
  end loop;
  return n;
end
$$;

-- Nombres de las personas citadas, solo para quien tiene derecho a verlos (administrador con segundo factor, supervisor de la sede
-- y la propia persona); el resto recibe una etiqueta neutra.
create function api.pausas_nombres(p_refs uuid[]) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_ref uuid;
  v_out jsonb := '{}';
begin
  perform app.exigir_modulo('pausas');
  if p_refs is null or cardinality(p_refs) > 500 then
    raise exception 'Hasta 500 personas' using errcode = '22023';
  end if;
  for v_ref in select distinct x from unnest(p_refs) x loop
    v_out := v_out || jsonb_build_object(v_ref::text, horario.nombre_para(s, v_ref));
  end loop;
  return v_out;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 12. Informe: horas netas, pausas y balance
-- ---------------------------------------------------------------------------------------------

-- Informe por trabajador y periodo (hasta 62 días). Horas brutas de las jornadas que cuentan, pausas pagadas y no pagadas, horas
-- netas (brutas menos las pausas no pagadas), horas planificadas y balance (netas menos planificadas), con el detalle por día y la
-- lista de pausas. Cada persona se mide en la zona horaria de su centro y cada jornada cuenta en el día en que empieza.
create function api.pausas_informe(p_desde date, p_hasta date, p_sede uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w record;
  v_tz text;
  v_ini timestamptz;
  v_fin timestamptz;
  v_tr l1.tramo[];
  v_pa pausas.tramo_pausa[];
  v_personas jsonb := '[]';
  v_pausas jsonb := '[]';
  v_dias jsonb;
  v_motivos jsonb;
  v_lista jsonb;
  v_bruto numeric;
  v_pag numeric;
  v_nopag numeric;
  v_plan numeric;
  v_n_pausas int;
  v_inc_ab int;
  v_inc_t int;
  v_total_n int := 0;
  v_t_bruto numeric := 0;
  v_t_pag numeric := 0;
  v_t_nopag numeric := 0;
  v_t_plan numeric := 0;
  v_truncado boolean := false;
begin
  perform app.exigir_modulo('pausas');
  if s.rol = 'operario' then
    raise exception 'Solo quien gestiona consulta el informe' using errcode = '42501';
  end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 62 then
    raise exception 'El periodo debe ir de una fecha a otra de hasta 62 días' using errcode = '22023';
  end if;
  if p_sede is not null then
    if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
      raise exception 'La sede no pertenece al cliente' using errcode = '42501';
    end if;
    if s.rol = 'supervisor' and not (p_sede = any (s.sedes)) then
      raise exception 'La sede está fuera del ámbito del supervisor' using errcode = '42501';
    end if;
  end if;
  for w in
    select t.worker_ref, t.sede_id from core.trabajador t
     where t.tenant_id = s.tenant and (p_sede is null or t.sede_id = p_sede)
       and (s.rol <> 'supervisor' or t.sede_id = any (s.sedes))
       and exists (select 1 from ledger.evento e where e.tenant_id = s.tenant and e.worker_ref = t.worker_ref
                    and e.t_wall >= p_desde::timestamptz - interval '2 days' and e.t_wall <= p_hasta::timestamptz + interval '3 days')
     order by t.creado_en, t.id
  loop
    v_tz := horario.tz_sede(s.tenant, w.sede_id);
    v_ini := p_desde::timestamp at time zone v_tz;
    v_fin := (p_hasta + 1)::timestamp at time zone v_tz;
    v_tr := array(select t from l1.tramos(s.tenant, w.worker_ref, v_ini, v_fin) t
                   where t.computa and t.duracion_s is not null and t.inicio >= v_ini and t.inicio < v_fin);
    v_pa := array(select p from pausas.tramos_pausa(s.tenant, w.worker_ref, v_ini, v_fin) p
                   where p.inicio < v_fin and p.estado <> 'sin_jornada');
    -- Solo entra quien fichó dentro del periodo.
    if cardinality(v_tr) = 0 and cardinality(v_pa) = 0
       and not exists (select 1 from ledger.evento e where e.tenant_id = s.tenant and e.worker_ref = w.worker_ref
                        and e.t_wall >= v_ini and e.t_wall < v_fin and e.event_type in ('entrada', 'salida')) then
      continue;
    end if;
    v_total_n := v_total_n + 1;
    if v_total_n > 400 then
      v_truncado := true;
      exit;
    end if;
    v_plan := horario.minutos_planificados(s.tenant, w.worker_ref, v_ini, v_fin);
    select count(*) filter (where pausas.estado_de(s.tenant, i.id) = 'abierta'), count(*) into v_inc_ab, v_inc_t
      from pausas.incidencia i where i.tenant_id = s.tenant and i.worker_ref = w.worker_ref and i.dia between p_desde and p_hasta;

    -- Detalle por día y totales de la persona, en una sola pasada. Una pausa descuenta solo la parte que cae dentro de la jornada.
    select coalesce(jsonb_agg(jsonb_build_object('fecha', g.dia, 'brutas_min', round(g.brutas / 60.0, 1), 'pausa_pagada_min', round(g.pag / 60.0, 1),
             'pausa_no_pagada_min', round(g.nopag / 60.0, 1), 'netas_min', round(greatest(0, g.brutas - g.nopag) / 60.0, 1), 'pausas', g.n) order by g.dia), '[]'::jsonb),
           coalesce(sum(g.brutas), 0), coalesce(sum(g.pag), 0), coalesce(sum(g.nopag), 0)
      into v_dias, v_bruto, v_pag, v_nopag
      from (
        select f.dia, sum(f.dur) as brutas, sum(f.pag) as pag, sum(f.nopag) as nopag, sum(f.n)::int as n
          from (
            select (t.inicio at time zone v_tz)::date as dia, t.duracion_s as dur,
                   coalesce((select sum(extract(epoch from least(p.fin, t.fin) - greatest(p.inicio, t.inicio))) from unnest(v_pa) p
                              where p.estado in ('cerrada', 'cerrada_por_salida') and p.duracion_s > 0 and p.fin > t.inicio and p.inicio < t.fin and p.pagada), 0) as pag,
                   coalesce((select sum(extract(epoch from least(p.fin, t.fin) - greatest(p.inicio, t.inicio))) from unnest(v_pa) p
                              where p.estado in ('cerrada', 'cerrada_por_salida') and p.duracion_s > 0 and p.fin > t.inicio and p.inicio < t.fin and not p.pagada), 0) as nopag,
                   (select count(*) from unnest(v_pa) p
                     where p.estado in ('cerrada', 'cerrada_por_salida') and p.duracion_s > 0 and p.fin > t.inicio and p.inicio < t.fin) as n
              from unnest(v_tr) t) f
         group by f.dia) g;

    -- Pausas del periodo (todas las que el libro tiene, también las abiertas) y totales por motivo.
    select coalesce(jsonb_agg(jsonb_build_object('worker_ref', w.worker_ref, 'inicio', p.inicio, 'fin', p.fin,
             'minutos', case when p.duracion_s is null then null else round(p.duracion_s / 60.0, 1) end,
             'motivo', p.motivo, 'pagada', p.pagada, 'estado', p.estado, 'max_min', p.max_min) order by p.inicio), '[]'::jsonb),
           count(*)::int
      into v_lista, v_n_pausas from unnest(v_pa) p;
    v_pausas := v_pausas || v_lista;
    select coalesce(jsonb_object_agg(z.m, jsonb_build_object('n', z.c, 'minutos', z.mins)), '{}'::jsonb) into v_motivos from (
      select p.motivo as m, count(*) as c, round(coalesce(sum(p.duracion_s), 0) / 60.0, 1) as mins from unnest(v_pa) p group by p.motivo) z;

    v_personas := v_personas || jsonb_build_array(jsonb_build_object(
      'worker_ref', w.worker_ref, 'nombre', horario.nombre_para(s, w.worker_ref), 'sede_id', w.sede_id,
      'brutas_min', round(v_bruto / 60.0, 1), 'pausa_pagada_min', round(v_pag / 60.0, 1),
      'pausa_no_pagada_min', round(v_nopag / 60.0, 1), 'pausa_total_min', round((v_pag + v_nopag) / 60.0, 1),
      'netas_min', round(greatest(0, v_bruto - v_nopag) / 60.0, 1), 'planificadas_min', round(v_plan, 1),
      'balance_min', round(greatest(0, v_bruto - v_nopag) / 60.0 - v_plan, 1), 'n_pausas', v_n_pausas,
      'incidencias_abiertas', v_inc_ab, 'incidencias_total', v_inc_t, 'por_motivo', v_motivos, 'dias', v_dias));
    v_t_bruto := v_t_bruto + v_bruto / 60.0;
    v_t_pag := v_t_pag + v_pag / 60.0;
    v_t_nopag := v_t_nopag + v_nopag / 60.0;
    v_t_plan := v_t_plan + v_plan;
  end loop;
  return jsonb_build_object('desde', p_desde, 'hasta', p_hasta, 'sede_id', p_sede, 'truncado', v_truncado, 'personas', v_personas,
    'pausas', v_pausas,
    'totales', jsonb_build_object('personas', jsonb_array_length(v_personas), 'brutas_min', round(v_t_bruto, 1), 'pausa_pagada_min', round(v_t_pag, 1),
      'pausa_no_pagada_min', round(v_t_nopag, 1), 'netas_min', round(greatest(0, v_t_bruto - v_t_nopag), 1), 'planificadas_min', round(v_t_plan, 1),
      'balance_min', round(greatest(0, v_t_bruto - v_t_nopag) - v_t_plan, 1)));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 13. Vistas de lectura (security_invoker: la política de cada tabla decide)
-- ---------------------------------------------------------------------------------------------

create view api.pausas_incidencias with (security_invoker = true) as
  select i.id, i.sede_id, i.worker_ref, i.dia, i.tipo, i.ref, i.detalle, i.detectada_en,
         coalesce(c.estado, 'abierta') as estado,
         u.origen as ultimo_origen, u.comentario as ultimo_comentario, u.en as ultimo_en,
         (select count(*)::int from pausas.incidencia_estado x where x.tenant_id = i.tenant_id and x.incidencia_id = i.id) as movimientos,
         (select a.creado_en from pausas.aviso a where a.tenant_id = i.tenant_id and a.incidencia_id = i.id and a.nivel = 'trabajador') as aviso_trabajador_en,
         (select a.creado_en from pausas.aviso a where a.tenant_id = i.tenant_id and a.incidencia_id = i.id and a.nivel = 'responsable') as aviso_responsable_en
    from pausas.incidencia i
    left join lateral (
      select case x.estado when 'reabierta' then 'abierta' else x.estado end as estado
        from pausas.incidencia_estado x
       where x.tenant_id = i.tenant_id and x.incidencia_id = i.id and x.estado in ('resuelta', 'justificada', 'reabierta')
       order by x.id desc limit 1) c on true
    left join lateral (
      select x.origen, x.comentario, x.en from pausas.incidencia_estado x
       where x.tenant_id = i.tenant_id and x.incidencia_id = i.id order by x.id desc limit 1) u on true;

create view api.pausas_incidencia_movimientos with (security_invoker = true) as
  select e.id, e.incidencia_id, e.estado, e.origen, e.comentario, e.en from pausas.incidencia_estado e;

create view api.pausas_avisos with (security_invoker = true) as
  select a.id, a.incidencia_id, a.nivel, a.canales, a.correos, a.creado_en from pausas.aviso a;

create view api.pausas_config_versiones with (security_invoker = true) as
  select v.id, v.nivel, v.sede_id, v.version, v.valid_from, v.valores, encode(v.hash, 'hex') as hash, v.creada_en
    from pausas.config_version v;

create view api.pausas_pausas with (security_invoker = true) as
  select p.event_id, p.worker_ref, p.sede_id, p.motivo, p.pagada, p.cuenta_descanso, p.max_min, p.registrada_en from pausas.pausa p;

-- ---------------------------------------------------------------------------------------------
-- 14. Permisos
-- ---------------------------------------------------------------------------------------------

grant select on api.pausas_incidencias, api.pausas_incidencia_movimientos, api.pausas_avisos, api.pausas_config_versiones, api.pausas_pausas
  to authenticated;

-- Solo las funciones de esta migración: las de otras conservan sus permisos.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where (n.nspname = 'api' and p.proname like 'pausas\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', r.f);
  end loop;
end $$;
revoke all on function pausas.decidir(l1.sesion, uuid, text, text) from public, anon, authenticated, service_role;

grant execute on function
  api.pausas_mi_estado(), api.pausas_config(uuid), api.pausas_publicar_config(jsonb, uuid, timestamptz), api.pausas_evaluar(),
  api.pausas_resolver(uuid, text, text), api.pausas_resolver_lote(uuid[], text, text), api.pausas_nombres(uuid[]),
  api.pausas_informe(date, date, uuid)
  to authenticated;
