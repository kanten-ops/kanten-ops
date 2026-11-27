-- Subetapa 1.2: libro de eventos inmutable.
-- Fuentes: docs/PLAN_FASE_1.md (secciones 4.3 a 4.5, 6 y 7) y
-- docs/paquetes_lineas/L1_presencia_jornada/03_datos_y_seguridad.md (sección 3).
--
-- Reglas que esta migración impone:
--  1. El esquema ledger no es accesible por tabla desde la API. Solo tres funciones.
--  2. El hash de la cadena del tenant se calcula siempre en el servidor, con una sola
--     fórmula (ledger.hash_evento) que usan tanto la ingestión como el verificador.
--  3. Todas las tablas del libro son de solo inserción: REVOKE más disparador. Un propietario
--     o superusuario puede saltarse ambos; eso se detecta con el verificador y con cabeceras
--     publicadas fuera de la base (ledger.cabecera_externa y el parámetro del verificador).
--  4. La firma del dispositivo se guarda, pero su verificación llega en 1.3 con las claves.
--     Hasta entonces firma_verificada es siempre false.

create schema if not exists ledger;
revoke all on schema ledger from public, anon, authenticated;
grant usage on schema ledger to authenticated;
alter default privileges in schema ledger revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Fórmulas (única fuente). Vectores de contraste en supabase/tests/vectors/.
-- ---------------------------------------------------------------------------

create function ledger.uuid_bytes(p uuid) returns bytea
language sql immutable strict set search_path = ''
as $$ select decode(replace(p::text, '-', ''), 'hex') $$;

create function ledger.micros(p timestamptz) returns bigint
language sql immutable strict set search_path = ''
as $$ select (extract(epoch from p) * 1000000)::bigint $$;

-- Cabecera de una cadena vacía: distinta para cada tenant.
create function ledger.genesis(p_tenant uuid) returns bytea
language sql immutable strict set search_path = ''
as $$ select sha256(convert_to('KANTEN-LEDGER-V1-GENESIS', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant)) $$;

-- hash = SHA-256( 'KANTEN-LEDGER-V1' 00 tenant seq prev event_id device_id device_seq
--                 t_recibido_en_microsegundos longitud(contenido) contenido ).
-- Los enteros son de 8 bytes en orden de red y los identificadores de 16 bytes.
create function ledger.hash_evento(
  p_tenant uuid, p_seq bigint, p_prev bytea, p_event_id uuid, p_device_id uuid,
  p_device_seq bigint, p_recibido timestamptz, p_contenido text
) returns bytea
language sql immutable strict set search_path = ''
as $$
  select sha256(
    convert_to('KANTEN-LEDGER-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(p_tenant) || int8send(p_seq) || p_prev
    || ledger.uuid_bytes(p_event_id) || ledger.uuid_bytes(p_device_id)
    || int8send(p_device_seq) || int8send(ledger.micros(p_recibido))
    || int8send(octet_length(convert_to(p_contenido, 'UTF8'))) || convert_to(p_contenido, 'UTF8'))
$$;

-- Hash de la cadena del dispositivo: lo que el dispositivo firma y encadena.
create function ledger.hash_dispositivo(p_contenido text) returns bytea
language sql immutable strict set search_path = ''
as $$ select sha256(convert_to(p_contenido, 'UTF8')) $$;

-- Árbol de Merkle con hojas SHA-256(00 hash) y nodos SHA-256(01 izq der). Un nodo impar sube
-- sin cambios, lo que coincide con el árbol de la RFC 6962.
create function ledger.raiz_merkle(p_hojas bytea[]) returns bytea
language plpgsql immutable strict set search_path = ''
as $$
declare
  v_nivel bytea[] := '{}';
  v_sig bytea[];
  i int;
begin
  if coalesce(array_length(p_hojas, 1), 0) = 0 then
    raise exception 'Un lote sin eventos no tiene raíz' using errcode = '22023';
  end if;
  for i in 1 .. array_length(p_hojas, 1) loop
    v_nivel := v_nivel || sha256('\x00'::bytea || p_hojas[i]);
  end loop;
  while array_length(v_nivel, 1) > 1 loop
    v_sig := '{}';
    i := 1;
    while i <= array_length(v_nivel, 1) loop
      if i < array_length(v_nivel, 1) then
        v_sig := v_sig || sha256('\x01'::bytea || v_nivel[i] || v_nivel[i + 1]);
      else
        v_sig := v_sig || v_nivel[i];
      end if;
      i := i + 2;
    end loop;
    v_nivel := v_sig;
  end loop;
  return v_nivel[1];
end
$$;

-- ---------------------------------------------------------------------------
-- Contenido del evento: validación y extracción en un solo sitio.
-- ---------------------------------------------------------------------------

create type ledger.campos_evento as (
  event_id uuid, device_id uuid, device_seq bigint, device_prev_hash text,
  worker_ref uuid, zona_id uuid, event_type text, schema_version int,
  t_wall timestamptz, t_mono bigint, boot_id uuid, time_quality text,
  corrige_event_id uuid
);

create function ledger.es_uuid(p text) returns boolean
language sql immutable set search_path = ''
as $$ select p ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' $$;

-- Los enteros del contenido son números JSON enteros y los demás datos son cadenas. Si algo no
-- encaja se rechaza, sin intentar corregirlo. Un identificador repetido en el JSON conserva el
-- último valor (semántica de jsonb), y la firma del dispositivo cubre el texto exacto.
create function ledger.extraer(p_contenido text) returns ledger.campos_evento
language plpgsql stable set search_path = ''
as $$
declare
  j jsonb;
  r ledger.campos_evento;
  c text;
begin
  if octet_length(convert_to(p_contenido, 'UTF8')) > 8192 then
    raise exception 'El contenido supera los 8192 bytes' using errcode = '22023';
  end if;
  begin
    j := p_contenido::jsonb;
  exception when others then
    raise exception 'El contenido no es JSON válido' using errcode = '22023';
  end;
  if jsonb_typeof(j) <> 'object' then
    raise exception 'El contenido debe ser un objeto JSON' using errcode = '22023';
  end if;

  foreach c in array array['event_id', 'device_id', 'worker_ref', 'boot_id'] loop
    if jsonb_typeof(j -> c) is distinct from 'string' or not ledger.es_uuid(j ->> c) then
      raise exception 'Campo % ausente o no es un identificador', c using errcode = '22023';
    end if;
  end loop;
  foreach c in array array['zona_id', 'corrige_event_id'] loop
    if j ? c and (jsonb_typeof(j -> c) is distinct from 'string' or not ledger.es_uuid(j ->> c)) then
      raise exception 'Campo % no es un identificador', c using errcode = '22023';
    end if;
  end loop;

  if jsonb_typeof(j -> 'device_seq') is distinct from 'number' or (j ->> 'device_seq') !~ '^[1-9][0-9]{0,17}$' then
    raise exception 'device_seq debe ser un entero positivo' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 't_mono') is distinct from 'number' or (j ->> 't_mono') !~ '^[0-9]{1,18}$' then
    raise exception 't_mono debe ser un entero no negativo' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'schema_version') is distinct from 'number' or (j ->> 'schema_version') !~ '^[1-9][0-9]{0,3}$' then
    raise exception 'schema_version debe ser un entero positivo' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'device_prev_hash') is distinct from 'string' or (j ->> 'device_prev_hash') !~ '^[0-9a-f]{64}$' then
    raise exception 'device_prev_hash debe ser un hash hexadecimal de 64 caracteres' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'event_type') is distinct from 'string' or (j ->> 'event_type') !~ '^[a-z][a-z0-9_.]{1,63}$' then
    raise exception 'event_type no es válido' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 't_wall') is distinct from 'string'
     or (j ->> 't_wall') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' then
    raise exception 't_wall debe ser una fecha ISO 8601 con zona' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'time_quality') is distinct from 'string'
     or (j ->> 'time_quality') not in ('anclada', 'no_anclada', 'sospechosa') then
    raise exception 'time_quality no es válido' using errcode = '22023';
  end if;

  r.event_id := (j ->> 'event_id')::uuid;
  r.device_id := (j ->> 'device_id')::uuid;
  r.device_seq := (j ->> 'device_seq')::bigint;
  r.device_prev_hash := j ->> 'device_prev_hash';
  r.worker_ref := (j ->> 'worker_ref')::uuid;
  r.zona_id := (j ->> 'zona_id')::uuid;
  r.event_type := j ->> 'event_type';
  r.schema_version := (j ->> 'schema_version')::int;
  begin
    r.t_wall := (j ->> 't_wall')::timestamptz;
  exception when others then
    raise exception 't_wall no es una fecha válida' using errcode = '22023';
  end;
  r.t_mono := (j ->> 't_mono')::bigint;
  r.boot_id := (j ->> 'boot_id')::uuid;
  r.time_quality := j ->> 'time_quality';
  r.corrige_event_id := (j ->> 'corrige_event_id')::uuid;
  return r;
end
$$;

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

-- Libro de eventos, particionado por mes de recepción. La clave primaria incluye la columna de
-- partición, de modo que la unicidad de event_id y de device_seq vive en ledger.evento_clave.
create table ledger.evento (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq bigint not null check (seq >= 1),
  t_received timestamptz not null,
  event_id uuid not null,
  device_id uuid not null,
  device_seq bigint not null,
  hash_dispositivo bytea not null check (octet_length(hash_dispositivo) = 32),
  estado_cadena_dispositivo text not null
    check (estado_cadena_dispositivo in ('continua', 'predecesor_ausente', 'rota')),
  worker_ref uuid not null,
  zona_id uuid,
  event_type text not null,
  schema_version int not null,
  t_wall timestamptz not null,
  t_mono bigint not null,
  boot_id uuid not null,
  time_quality text not null,
  corrige_event_id uuid,
  contenido text not null,
  firma bytea,
  firma_alg text,
  firma_verificada boolean not null default false,
  prev_hash bytea not null check (octet_length(prev_hash) = 32),
  hash bytea not null check (octet_length(hash) = 32),
  hash_alg text not null default 'sha256-v1' check (hash_alg = 'sha256-v1'),
  primary key (tenant_id, seq, t_received)
) partition by range (t_received);

create index evento_dispositivo_idx on ledger.evento (tenant_id, device_id, device_seq);
create index evento_trabajador_idx on ledger.evento (tenant_id, worker_ref, t_wall);

-- Índice de unicidad: un event_id y un device_seq por tenant y dispositivo, para siempre.
create table ledger.evento_clave (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  seq bigint not null,
  t_received timestamptz not null,
  device_id uuid not null,
  device_seq bigint not null,
  hash_dispositivo bytea not null,
  primary key (tenant_id, event_id),
  unique (tenant_id, device_id, device_seq)
);

-- Lote sellado: raíz Merkle de un rango contiguo de eventos y enlace con el lote anterior.
create table ledger.lote (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq_desde bigint not null check (seq_desde >= 1),
  seq_hasta bigint not null check (seq_hasta >= seq_desde),
  n_eventos bigint not null check (n_eventos = seq_hasta - seq_desde + 1),
  raiz bytea not null check (octet_length(raiz) = 32),
  raiz_anterior bytea not null check (octet_length(raiz_anterior) = 32),
  hash_alg text not null default 'sha256-merkle-v1' check (hash_alg = 'sha256-merkle-v1'),
  creado_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, seq_hasta),
  unique (tenant_id, seq_desde)
);

-- Sello de una autoridad externa (RFC 3161) sobre la raíz de un lote. Un lote sin sello está
-- pendiente y se reintenta, sin bloquear el fichaje. El cliente de sellado llega en 1.2b.
create table ledger.sello (
  tenant_id uuid not null,
  seq_hasta bigint not null,
  autoridad text not null check (length(btrim(autoridad)) > 0),
  token bytea not null,
  registrado_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, seq_hasta, autoridad),
  foreign key (tenant_id, seq_hasta) references ledger.lote (tenant_id, seq_hasta) on delete restrict
);

-- Cabecera de la cadena publicada fuera del libro. La copia que importa es la que se guarda
-- en otro proveedor: esta tabla es el registro de lo publicado.
create table ledger.cabecera_externa (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq bigint not null check (seq >= 0),
  hash bytea not null check (octet_length(hash) = 32),
  destino text not null check (length(btrim(destino)) > 0),
  registrada_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, seq, destino)
);

-- Registro inmutable de las acciones de administración, con cadena propia por tenant.
create table ledger.auditoria_admin (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq bigint not null check (seq >= 1),
  registrado_en timestamptz not null,
  actor uuid,
  accion text not null check (length(btrim(accion)) > 0),
  objeto text not null,
  antes text,
  despues text,
  prev_hash bytea not null check (octet_length(prev_hash) = 32),
  hash bytea not null check (octet_length(hash) = 32),
  primary key (tenant_id, seq)
);

-- ---------------------------------------------------------------------------
-- Inmutabilidad: disparadores y permisos
-- ---------------------------------------------------------------------------

create function ledger.rechazar_modificacion() returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception 'La tabla % es de solo inserción', tg_table_name using errcode = '42501';
end
$$;

create trigger solo_insercion_fila before update or delete on ledger.evento
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on ledger.evento
  for each statement execute function ledger.rechazar_modificacion();

do $$
declare t text;
begin
  foreach t in array array['evento_clave', 'lote', 'sello', 'cabecera_externa', 'auditoria_admin'] loop
    execute format('create trigger solo_insercion_fila before update or delete on ledger.%I
                    for each row execute function ledger.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on ledger.%I
                    for each statement execute function ledger.rechazar_modificacion()', t);
  end loop;
end $$;

-- Las particiones heredan el disparador de fila. El de vaciado se crea en cada una, porque
-- TRUNCATE sobre una partición no dispara el de la tabla padre.
create function ledger.asegurar_particion(p_ts timestamptz) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_ini timestamptz := date_trunc('month', p_ts at time zone 'UTC') at time zone 'UTC';
  v_fin timestamptz := v_ini + interval '1 month';
  v_nombre text := 'evento_' || to_char(v_ini at time zone 'UTC', 'YYYYMM');
begin
  if to_regclass('ledger.' || v_nombre) is not null then
    return v_nombre;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('kanten-ledger-particion', 0));
  if to_regclass('ledger.' || v_nombre) is null then
    execute format('create table ledger.%I partition of ledger.evento for values from (%L) to (%L)',
                   v_nombre, v_ini, v_fin);
    execute format('create trigger solo_insercion_vaciado before truncate on ledger.%I
                    for each statement execute function ledger.rechazar_modificacion()', v_nombre);
    execute format('alter table ledger.%I enable row level security', v_nombre);
    execute format('revoke all on ledger.%I from public, anon, authenticated, service_role', v_nombre);
  end if;
  return v_nombre;
end
$$;

-- Particiones de los próximos tres años. La ingestión crea la que falte.
select ledger.asegurar_particion(make_timestamptz(2026, 11, 1, 0, 0, 0, 'UTC') + (n || ' months')::interval)
  from generate_series(0, 36) n;

alter table ledger.evento enable row level security;
alter table ledger.evento_clave enable row level security;
alter table ledger.lote enable row level security;
alter table ledger.sello enable row level security;
alter table ledger.cabecera_externa enable row level security;
alter table ledger.auditoria_admin enable row level security;

-- Sin ninguna política y sin ningún permiso para la API: solo las funciones del propietario.
revoke all on all tables in schema ledger from public, anon, authenticated, service_role;
revoke all on all functions in schema ledger from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Cadena de auditoría de administración
-- ---------------------------------------------------------------------------

create function ledger.campo(p text) returns bytea
language sql immutable set search_path = ''
as $$ select int8send(case when p is null then -1 else octet_length(convert_to(p, 'UTF8')) end)
             || coalesce(convert_to(p, 'UTF8'), ''::bytea) $$;

create function ledger.hash_auditoria(
  p_tenant uuid, p_seq bigint, p_prev bytea, p_registrado timestamptz, p_actor uuid,
  p_accion text, p_objeto text, p_antes text, p_despues text
) returns bytea
language sql immutable set search_path = ''
as $$
  select sha256(
    convert_to('KANTEN-AUDIT-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(p_tenant) || int8send(p_seq) || p_prev || int8send(ledger.micros(p_registrado))
    || coalesce(ledger.uuid_bytes(p_actor), '\x00000000000000000000000000000000'::bytea)
    || ledger.campo(p_accion) || ledger.campo(p_objeto) || ledger.campo(p_antes) || ledger.campo(p_despues))
$$;

-- Interna: no la ejecuta ningún rol de la API.
create function ledger.registrar_auditoria(
  p_tenant uuid, p_actor uuid, p_accion text, p_objeto text, p_antes text, p_despues text
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_seq bigint;
  v_prev bytea;
  v_t timestamptz := clock_timestamp();
begin
  perform pg_advisory_xact_lock(hashtextextended('kanten-audit:' || p_tenant::text, 0));
  select a.seq, a.hash into v_seq, v_prev
    from ledger.auditoria_admin a where a.tenant_id = p_tenant order by a.seq desc limit 1;
  if v_seq is null then
    v_seq := 0;
    v_prev := ledger.genesis(p_tenant);
  end if;
  v_seq := v_seq + 1;
  insert into ledger.auditoria_admin (tenant_id, seq, registrado_en, actor, accion, objeto, antes, despues, prev_hash, hash)
  values (p_tenant, v_seq, v_t, p_actor, p_accion, p_objeto, p_antes, p_despues, v_prev,
          ledger.hash_auditoria(p_tenant, v_seq, v_prev, v_t, p_actor, p_accion, p_objeto, p_antes, p_despues));
  return v_seq;
end
$$;

-- Disparador de auditoría para tablas privilegiadas de core.
create function ledger.auditar_core() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_tenant uuid := coalesce((case when tg_op = 'DELETE' then null else new.tenant_id end), old.tenant_id);
begin
  -- Un superadministrador de plataforma no tiene tenant: sus altas no entran en una cadena de
  -- cliente. Queda como hueco conocido del informe de la subetapa.
  if v_tenant is not null then
    perform ledger.registrar_auditoria(
      v_tenant, auth.uid(), lower(tg_op), tg_table_schema || '.' || tg_table_name,
      case when tg_op = 'INSERT' then null else to_jsonb(old)::text end,
      case when tg_op = 'DELETE' then null else to_jsonb(new)::text end);
  end if;
  return null;
end
$$;

create trigger auditar after insert or update or delete on core.rol_usuario
  for each row execute function ledger.auditar_core();
create trigger auditar after insert or update or delete on core.modulo_tenant
  for each row execute function ledger.auditar_core();

-- ---------------------------------------------------------------------------
-- Ingestión
-- ---------------------------------------------------------------------------

-- Interna. La llaman la función de la API de abajo y, desde 1.3, la de dispositivos. Recibe el
-- tenant ya resuelto por quien la llama y no lo lee de ningún dato del cliente.
create function ledger.ingerir(
  p_tenant uuid, p_contenido text, p_firma bytea, p_firma_alg text, p_firma_verificada boolean
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  c ledger.campos_evento;
  v_hd bytea;
  v_t timestamptz;
  v_clave ledger.evento_clave%rowtype;
  v_pred bytea;
  v_suc text;
  v_estado text;
  v_seq bigint;
  v_prev bytea;
  v_hash bytea;
begin
  c := ledger.extraer(p_contenido);
  v_hd := ledger.hash_dispositivo(p_contenido);

  -- Serializa la inserción del tenant: la secuencia no tiene huecos ni repetidos.
  perform pg_advisory_xact_lock(hashtextextended('kanten-ledger:' || p_tenant::text, 0));

  if not exists (select 1 from core.trabajador w where w.tenant_id = p_tenant and w.worker_ref = c.worker_ref) then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  if c.zona_id is not null
     and not exists (select 1 from core.zona z where z.tenant_id = p_tenant and z.id = c.zona_id) then
    raise exception 'La zona no pertenece al cliente' using errcode = '42501';
  end if;
  if c.corrige_event_id is not null
     and not exists (select 1 from ledger.evento_clave k where k.tenant_id = p_tenant and k.event_id = c.corrige_event_id) then
    raise exception 'El evento corregido no existe en el cliente' using errcode = '22023';
  end if;

  -- Idempotencia: el mismo event_id devuelve el mismo resultado y no escribe nada.
  select * into v_clave from ledger.evento_clave k where k.tenant_id = p_tenant and k.event_id = c.event_id;
  if found then
    if v_clave.hash_dispositivo = v_hd then
      return jsonb_build_object('estado', 'duplicado', 'seq', v_clave.seq);
    end if;
    insert into core.registro_seguridad (tenant_id, tipo, detalle)
    values (p_tenant, 'evento_repetido_distinto', jsonb_build_object('event_id', c.event_id, 'seq', v_clave.seq));
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'evento_repetido_distinto');
  end if;

  -- Bifurcación: otro evento ya ocupa esa posición en la cadena del dispositivo.
  if exists (select 1 from ledger.evento_clave k
              where k.tenant_id = p_tenant and k.device_id = c.device_id and k.device_seq = c.device_seq) then
    insert into core.registro_seguridad (tenant_id, tipo, detalle)
    values (p_tenant, 'bifurcacion_cadena_dispositivo',
            jsonb_build_object('device_id', c.device_id, 'device_seq', c.device_seq, 'event_id', c.event_id));
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'bifurcacion_cadena_dispositivo');
  end if;

  -- Continuidad de la cadena del dispositivo. Un evento sin red puede llegar antes que su
  -- predecesor: se marca y el verificador lo resuelve con los datos completos.
  if c.device_seq = 1 then
    v_estado := case when c.device_prev_hash = repeat('0', 64) then 'continua' else 'rota' end;
  else
    select k.hash_dispositivo into v_pred from ledger.evento_clave k
     where k.tenant_id = p_tenant and k.device_id = c.device_id and k.device_seq = c.device_seq - 1;
    v_estado := case when v_pred is null then 'predecesor_ausente'
                     when encode(v_pred, 'hex') = c.device_prev_hash then 'continua'
                     else 'rota' end;
  end if;
  -- Si el sucesor ya llegó y no encadena con este evento, la cadena está rota.
  select (e.contenido::jsonb ->> 'device_prev_hash') into v_suc
    from ledger.evento e where e.tenant_id = p_tenant and e.device_id = c.device_id and e.device_seq = c.device_seq + 1
    limit 1;
  if v_suc is not null and v_suc <> encode(v_hd, 'hex') then
    v_estado := 'rota';
  end if;

  select e.seq, e.hash into v_seq, v_prev
    from ledger.evento e where e.tenant_id = p_tenant order by e.seq desc limit 1;
  if v_seq is null then
    v_seq := 0;
    v_prev := ledger.genesis(p_tenant);
  end if;
  v_seq := v_seq + 1;
  v_t := clock_timestamp();
  perform ledger.asegurar_particion(v_t);
  v_hash := ledger.hash_evento(p_tenant, v_seq, v_prev, c.event_id, c.device_id, c.device_seq, v_t, p_contenido);

  insert into ledger.evento (tenant_id, seq, t_received, event_id, device_id, device_seq, hash_dispositivo,
    estado_cadena_dispositivo, worker_ref, zona_id, event_type, schema_version, t_wall, t_mono, boot_id,
    time_quality, corrige_event_id, contenido, firma, firma_alg, firma_verificada, prev_hash, hash)
  values (p_tenant, v_seq, v_t, c.event_id, c.device_id, c.device_seq, v_hd, v_estado, c.worker_ref, c.zona_id,
    c.event_type, c.schema_version, c.t_wall, c.t_mono, c.boot_id, c.time_quality, c.corrige_event_id,
    p_contenido, p_firma, p_firma_alg, p_firma_verificada, v_prev, v_hash);
  insert into ledger.evento_clave (tenant_id, event_id, seq, t_received, device_id, device_seq, hash_dispositivo)
  values (p_tenant, c.event_id, v_seq, v_t, c.device_id, c.device_seq, v_hd);

  return jsonb_build_object('estado', 'creado', 'seq', v_seq, 'hash', encode(v_hash, 'hex'),
                            'cadena_dispositivo', v_estado);
end
$$;

-- API: el tenant sale del claim firmado y nunca de un dato de la petición.
create function ledger.ingerir_evento(p_contenido text, p_firma bytea default null, p_firma_alg text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_rol core.rol := app.current_rol();
  c ledger.campos_evento;
  w core.trabajador%rowtype;
begin
  if v_tenant is null or v_rol is null or v_rol = 'superadmin' then
    raise exception 'Sin permiso para registrar eventos' using errcode = '42501';
  end if;
  c := ledger.extraer(p_contenido);
  select * into w from core.trabajador t where t.tenant_id = v_tenant and t.worker_ref = c.worker_ref;
  if found then
    if v_rol = 'operario' and w.user_id is distinct from auth.uid() then
      raise exception 'Un operario solo registra eventos propios' using errcode = '42501';
    elsif v_rol = 'supervisor' and not (w.sede_id = any (app.current_sedes())) then
      raise exception 'El trabajador está fuera del ámbito del supervisor' using errcode = '42501';
    end if;
  end if;
  return ledger.ingerir(v_tenant, p_contenido, p_firma, p_firma_alg, false);
end
$$;

-- Lectura: supervisores, dispatchers y administradores ven los eventos de su cliente (el
-- supervisor, solo los de sus sedes) y el operario solo los suyos.
create function ledger.leer_eventos(p_desde bigint default 1, p_limite int default 100)
returns table (seq bigint, event_id uuid, worker_ref uuid, event_type text, t_wall timestamptz,
               t_received timestamptz, time_quality text, cadena_dispositivo text,
               firma_verificada boolean, hash text, contenido text)
language plpgsql security definer stable set search_path = ''
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_rol core.rol := app.current_rol();
begin
  if v_tenant is null or v_rol is null or v_rol = 'superadmin' then
    raise exception 'Sin permiso para leer eventos' using errcode = '42501';
  end if;
  return query
    select e.seq, e.event_id, e.worker_ref, e.event_type, e.t_wall, e.t_received, e.time_quality,
           e.estado_cadena_dispositivo, e.firma_verificada, encode(e.hash, 'hex'), e.contenido
      from ledger.evento e
      join core.trabajador w on w.tenant_id = e.tenant_id and w.worker_ref = e.worker_ref
     where e.tenant_id = v_tenant and e.seq >= p_desde
       and (v_rol in ('dispatcher', 'admin_tenant')
            or (v_rol = 'supervisor' and w.sede_id = any (app.current_sedes()))
            or (v_rol = 'operario' and w.user_id = auth.uid()))
     order by e.seq
     limit least(greatest(p_limite, 1), 1000);
end
$$;

-- ---------------------------------------------------------------------------
-- Lotes, cabeceras y verificador (internas, las ejecuta el trabajo programado)
-- ---------------------------------------------------------------------------

create function ledger.sellar_lote(p_tenant uuid, p_max int default 100000) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_desde bigint;
  v_hasta bigint;
  v_prev bytea;
  v_hojas bytea[];
  v_raiz bytea;
begin
  perform pg_advisory_xact_lock(hashtextextended('kanten-ledger:' || p_tenant::text, 0));
  select l.seq_hasta + 1, l.raiz into v_desde, v_prev
    from ledger.lote l where l.tenant_id = p_tenant order by l.seq_hasta desc limit 1;
  if v_desde is null then
    v_desde := 1;
    v_prev := ledger.genesis(p_tenant);
  end if;
  select array_agg(e.hash order by e.seq), max(e.seq) into v_hojas, v_hasta
    from (select e2.seq, e2.hash from ledger.evento e2
           where e2.tenant_id = p_tenant and e2.seq >= v_desde order by e2.seq limit p_max) e;
  if v_hojas is null then
    return null;
  end if;
  v_raiz := ledger.raiz_merkle(v_hojas);
  insert into ledger.lote (tenant_id, seq_desde, seq_hasta, n_eventos, raiz, raiz_anterior)
  values (p_tenant, v_desde, v_hasta, v_hasta - v_desde + 1, v_raiz, v_prev);
  return jsonb_build_object('seq_desde', v_desde, 'seq_hasta', v_hasta, 'raiz', encode(v_raiz, 'hex'));
end
$$;

create function ledger.publicar_cabecera(p_tenant uuid, p_destino text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_seq bigint;
  v_hash bytea;
begin
  perform pg_advisory_xact_lock(hashtextextended('kanten-ledger:' || p_tenant::text, 0));
  select e.seq, e.hash into v_seq, v_hash
    from ledger.evento e where e.tenant_id = p_tenant order by e.seq desc limit 1;
  if v_seq is null then
    v_seq := 0;
    v_hash := ledger.genesis(p_tenant);
  end if;
  insert into ledger.cabecera_externa (tenant_id, seq, hash, destino) values (p_tenant, v_seq, v_hash, p_destino);
  return jsonb_build_object('tenant_id', p_tenant, 'seq', v_seq, 'hash', encode(v_hash, 'hex'));
end
$$;

-- Recalcula la cadena desde cero y la contrasta con lotes y cabeceras. p_externas es una lista
-- [{"seq": n, "hash": "hex"}] guardada fuera de la base, que es la comparación que importa
-- cuando quien manipula tiene acceso de propietario.
create function ledger.verificar_cadena(p_tenant uuid, p_externas jsonb default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_ini timestamptz := clock_timestamp();
  e record;
  v_esp bigint := 1;
  v_prev bytea := ledger.genesis(p_tenant);
  v_n bigint := 0;
  v_ult_seq bigint := 0;
  v_ult_hash bytea := ledger.genesis(p_tenant);
  v_disc jsonb := '[]'::jsonb;
  v_ndisc int := 0;
  c ledger.campos_evento;
  l record;
  v_hojas bytea[];
  v_raiz bytea;
  v_raiz_ant bytea := ledger.genesis(p_tenant);
  v_lotes int := 0;
  v_ext record;
  v_cab int := 0;
  v_hash_ext bytea;
  v_alertas jsonb;
  v_primera jsonb := null;
  v_ult_lote bigint := 0;
begin
  -- Se guardan las primeras 50 discrepancias y se cuentan todas.
  for e in select * from ledger.evento ev where ev.tenant_id = p_tenant order by ev.seq loop
    v_n := v_n + 1;
    if e.seq <> v_esp then
      v_ndisc := v_ndisc + 1;
      if v_ndisc <= 50 then v_disc := v_disc || jsonb_build_object('seq', e.seq, 'motivo', 'hueco_o_repeticion_de_secuencia', 'esperada', v_esp); end if;
      if v_primera is null then v_primera := jsonb_build_object('seq', e.seq, 'motivo', 'hueco_o_repeticion_de_secuencia'); end if;
      v_esp := e.seq;
    end if;
    if e.prev_hash <> v_prev then
      v_ndisc := v_ndisc + 1;
      if v_ndisc <= 50 then v_disc := v_disc || jsonb_build_object('seq', e.seq, 'motivo', 'enlace_con_el_anterior_roto'); end if;
      if v_primera is null then v_primera := jsonb_build_object('seq', e.seq, 'motivo', 'enlace_con_el_anterior_roto'); end if;
    end if;
    if e.hash <> ledger.hash_evento(e.tenant_id, e.seq, e.prev_hash, e.event_id, e.device_id,
                                    e.device_seq, e.t_received, e.contenido) then
      v_ndisc := v_ndisc + 1;
      if v_ndisc <= 50 then v_disc := v_disc || jsonb_build_object('seq', e.seq, 'motivo', 'hash_no_coincide'); end if;
      if v_primera is null then v_primera := jsonb_build_object('seq', e.seq, 'motivo', 'hash_no_coincide'); end if;
    end if;
    if e.hash_dispositivo <> ledger.hash_dispositivo(e.contenido) then
      v_ndisc := v_ndisc + 1;
      if v_ndisc <= 50 then v_disc := v_disc || jsonb_build_object('seq', e.seq, 'motivo', 'hash_dispositivo_no_coincide'); end if;
      if v_primera is null then v_primera := jsonb_build_object('seq', e.seq, 'motivo', 'hash_dispositivo_no_coincide'); end if;
    end if;
    -- Las columnas de consulta deben coincidir con el contenido que el hash cubre.
    begin
      c := ledger.extraer(e.contenido);
      if (c.event_id, c.device_id, c.device_seq, c.worker_ref, c.zona_id, c.event_type, c.schema_version,
          c.t_wall, c.t_mono, c.boot_id, c.time_quality, c.corrige_event_id)
         is distinct from
         (e.event_id, e.device_id, e.device_seq, e.worker_ref, e.zona_id, e.event_type, e.schema_version,
          e.t_wall, e.t_mono, e.boot_id, e.time_quality, e.corrige_event_id) then
        raise exception 'columnas distintas del contenido';
      end if;
    exception when others then
      v_ndisc := v_ndisc + 1;
      if v_ndisc <= 50 then v_disc := v_disc || jsonb_build_object('seq', e.seq, 'motivo', 'columnas_distintas_del_contenido'); end if;
      if v_primera is null then v_primera := jsonb_build_object('seq', e.seq, 'motivo', 'columnas_distintas_del_contenido'); end if;
    end;
    v_prev := e.hash;
    v_ult_seq := e.seq;
    v_ult_hash := e.hash;
    v_esp := e.seq + 1;
  end loop;

  -- Cada evento debe tener su clave de unicidad, y viceversa.
  if (select count(*) from ledger.evento_clave k where k.tenant_id = p_tenant) <> v_n then
    v_ndisc := v_ndisc + 1;
    v_disc := v_disc || jsonb_build_object('seq', null, 'motivo', 'claves_y_eventos_no_coinciden');
    if v_primera is null then v_primera := jsonb_build_object('seq', null, 'motivo', 'claves_y_eventos_no_coinciden'); end if;
  end if;

  if exists (select 1 from ledger.evento_clave k join ledger.evento ev
               on ev.tenant_id = k.tenant_id and ev.event_id = k.event_id
              where k.tenant_id = p_tenant
                and (k.seq, k.t_received, k.device_id, k.device_seq, k.hash_dispositivo)
                    is distinct from (ev.seq, ev.t_received, ev.device_id, ev.device_seq, ev.hash_dispositivo)) then
    v_ndisc := v_ndisc + 1;
    v_disc := v_disc || jsonb_build_object('seq', null, 'motivo', 'clave_no_coincide_con_el_evento');
    if v_primera is null then v_primera := jsonb_build_object('seq', null, 'motivo', 'clave_no_coincide_con_el_evento'); end if;
  end if;

  -- Lotes: rangos contiguos, enlace con el anterior y raíz recalculada.
  for l in select * from ledger.lote lo where lo.tenant_id = p_tenant order by lo.seq_hasta loop
    v_lotes := v_lotes + 1;
    select array_agg(ev.hash order by ev.seq) into v_hojas
      from ledger.evento ev where ev.tenant_id = p_tenant and ev.seq between l.seq_desde and l.seq_hasta;
    if l.seq_desde <> v_ult_lote + 1 or l.raiz_anterior <> v_raiz_ant
       or coalesce(array_length(v_hojas, 1), 0) <> l.n_eventos
       or l.raiz is distinct from (case when v_hojas is null then null else ledger.raiz_merkle(v_hojas) end) then
      v_ndisc := v_ndisc + 1;
      if v_ndisc <= 50 then v_disc := v_disc || jsonb_build_object('seq', l.seq_hasta, 'motivo', 'lote_no_coincide'); end if;
      if v_primera is null then v_primera := jsonb_build_object('seq', l.seq_hasta, 'motivo', 'lote_no_coincide'); end if;
    end if;
    v_raiz_ant := l.raiz;
    v_ult_lote := l.seq_hasta;
  end loop;

  -- Cabeceras publicadas, las de la tabla y las que se aportan desde fuera.
  for v_ext in
    select ce.seq, ce.hash from ledger.cabecera_externa ce where ce.tenant_id = p_tenant
    union all
    select (x ->> 'seq')::bigint, decode(x ->> 'hash', 'hex')
      from jsonb_array_elements(coalesce(p_externas, '[]'::jsonb)) x
  loop
    v_cab := v_cab + 1;
    if v_ext.seq = 0 then
      v_hash_ext := ledger.genesis(p_tenant);
    else
      select ev.hash into v_hash_ext from ledger.evento ev where ev.tenant_id = p_tenant and ev.seq = v_ext.seq;
    end if;
    if v_hash_ext is null then
      v_ndisc := v_ndisc + 1;
      if v_ndisc <= 50 then v_disc := v_disc || jsonb_build_object('seq', v_ext.seq, 'motivo', 'cola_truncada_o_evento_ausente_frente_a_cabecera'); end if;
      if v_primera is null then v_primera := jsonb_build_object('seq', v_ext.seq, 'motivo', 'cola_truncada_o_evento_ausente_frente_a_cabecera'); end if;
    elsif v_hash_ext <> v_ext.hash then
      v_ndisc := v_ndisc + 1;
      if v_ndisc <= 50 then v_disc := v_disc || jsonb_build_object('seq', v_ext.seq, 'motivo', 'hash_distinto_de_la_cabecera_externa'); end if;
      if v_primera is null then v_primera := jsonb_build_object('seq', v_ext.seq, 'motivo', 'hash_distinto_de_la_cabecera_externa'); end if;
    end if;
  end loop;

  -- Cadenas de dispositivo: huecos y enlaces rotos. No invalidan el libro (un evento sin red
  -- puede perderse o tardar), pero se informan.
  select coalesce(jsonb_agg(a), '[]'::jsonb) into v_alertas from (
    select jsonb_build_object('device_id', d.device_id, 'tipo', d.tipo, 'device_seq', d.device_seq) as a
      from (
        select ev.device_id, ev.device_seq,
               case when lag(ev.device_seq) over w is null and ev.device_seq > 1 then 'hueco_al_inicio'
                    when lag(ev.device_seq) over w is not null and ev.device_seq <> lag(ev.device_seq) over w + 1 then 'hueco'
                    when lag(ev.device_seq) over w is not null
                         and (ev.contenido::jsonb ->> 'device_prev_hash') <> encode(lag(ev.hash_dispositivo) over w, 'hex') then 'enlace_roto'
                    when ev.device_seq = 1 and (ev.contenido::jsonb ->> 'device_prev_hash') <> repeat('0', 64) then 'enlace_roto'
               end as tipo
          from ledger.evento ev where ev.tenant_id = p_tenant
        window w as (partition by ev.device_id order by ev.device_seq)
      ) d where d.tipo is not null limit 200) q;

  return jsonb_build_object(
    'ok', v_ndisc = 0, 'n_eventos', v_n, 'ultima_seq', v_ult_seq, 'ultimo_hash', encode(v_ult_hash, 'hex'),
    'discrepancias', v_ndisc, 'primera_discrepancia', v_primera, 'detalle', v_disc,
    'alertas_dispositivo', v_alertas, 'lotes_verificados', v_lotes, 'cabeceras_verificadas', v_cab,
    'duracion_ms', round(extract(epoch from clock_timestamp() - v_ini) * 1000));
end
$$;

-- Recalcula la cadena de auditoría de administración de un tenant.
create function ledger.verificar_auditoria(p_tenant uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  a record;
  v_esp bigint := 1;
  v_prev bytea := ledger.genesis(p_tenant);
  v_n bigint := 0;
  v_primera jsonb := null;
begin
  for a in select * from ledger.auditoria_admin x where x.tenant_id = p_tenant order by x.seq loop
    v_n := v_n + 1;
    if v_primera is null and (
         a.seq <> v_esp or a.prev_hash <> v_prev
         or a.hash <> ledger.hash_auditoria(a.tenant_id, a.seq, a.prev_hash, a.registrado_en, a.actor,
                                           a.accion, a.objeto, a.antes, a.despues)) then
      v_primera := jsonb_build_object('seq', a.seq);
    end if;
    v_prev := a.hash;
    v_esp := a.seq + 1;
  end loop;
  return jsonb_build_object('ok', v_primera is null, 'n_registros', v_n, 'primera_discrepancia', v_primera);
end
$$;

-- Verificación para el administrador del cliente, con segundo factor.
create function ledger.verificar_mi_cadena() returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not app.soy_admin_con_mfa() or app.current_tenant_id() is null then
    raise exception 'Solo un administrador con segundo factor verifica la cadena' using errcode = '42501';
  end if;
  return ledger.verificar_cadena(app.current_tenant_id());
end
$$;

-- ---------------------------------------------------------------------------
-- Permisos de ejecución: tres funciones para la API y nada más.
-- ---------------------------------------------------------------------------

revoke all on all functions in schema ledger from public, anon, authenticated;
grant execute on function ledger.ingerir_evento(text, bytea, text) to authenticated;
grant execute on function ledger.leer_eventos(bigint, int) to authenticated;
grant execute on function ledger.verificar_mi_cadena() to authenticated;
