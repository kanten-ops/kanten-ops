-- Subetapa 1.2: libro de eventos inmutable.
-- Fuentes: docs/PLAN_FASE_1.md (secciones 4.3 a 4.5, 6 y 7) y
-- docs/paquetes_lineas/L1_presencia_jornada/03_datos_y_seguridad.md (secciones 3 y 4).
--
-- Reglas que esta migración impone:
--  1. El esquema ledger no es accesible por tabla desde la API. Solo tres funciones.
--  2. El hash de la cadena del tenant se calcula siempre en el servidor, con una sola
--     fórmula (ledger.hash_evento) que usan la ingestión y el verificador.
--  3. Todas las tablas del libro son de solo inserción: REVOKE más disparador. Un propietario
--     o superusuario puede saltarse ambos; eso se detecta con el verificador y con cabeceras
--     publicadas fuera de la base (ledger.cabecera_externa y el parámetro del verificador).
--  4. La firma del dispositivo se guarda y entra en el hash, pero su verificación llega en 1.3
--     con las claves. Hasta entonces firma_verificada es siempre false.
--  5. El contrato del evento es cerrado: lista de claves fija, origen tipado (el aparato es una
--     modalidad y no una dependencia), método y nivel de garantía obligatorios, sin texto libre.
--  6. La retención de cuatro años se hace por tenant con un punto de control verificable
--     (ledger.punto_control), no soltando particiones compartidas entre clientes.

create schema if not exists ledger;
revoke all on schema ledger from public, anon, authenticated;
grant usage on schema ledger to authenticated;
-- Retirar el permiso por defecto solo funciona sin la cláusula IN SCHEMA: PostgreSQL concede
-- EXECUTE a PUBLIC de forma global, y una función nueva nacería ejecutable por la API.
alter default privileges for role postgres revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Fórmulas (única fuente). Vectores de contraste en supabase/tests/vectors/.
-- ---------------------------------------------------------------------------

create function ledger.uuid_bytes(p uuid) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select decode(replace(p::text, '-', ''), 'hex') $$;

create function ledger.micros(p timestamptz) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select int8send((extract(epoch from p) * 1000000)::bigint) $$;

-- Cabecera de una cadena vacía: distinta para cada tenant.
create function ledger.genesis(p_tenant uuid) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select sha256(convert_to('KANTEN-LEDGER-V1-GENESIS', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant)) $$;

-- Codificaciones de ancho fijo o con longitud, sin ambigüedad entre campos. Un valor nulo se
-- distingue siempre de cualquier otro, incluido el identificador nulo.
create function ledger.opt_uuid(p uuid) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select case when p is null then '\x0000000000000000000000000000000000'::bytea
                  else '\x01'::bytea || ledger.uuid_bytes(p) end $$;

create function ledger.campo(p text) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select int8send(case when p is null then -1 else octet_length(convert_to(p, 'UTF8')) end)
             || coalesce(convert_to(p, 'UTF8'), ''::bytea) $$;

create function ledger.campo_bytes(p bytea) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select int8send(case when p is null then -1 else octet_length(p) end) || coalesce(p, ''::bytea) $$;

-- hash = SHA-256( 'KANTEN-LEDGER-V1' 00 tenant seq prev t_recibido_en_microsegundos
--                 registrado_por estado_trabajador estado_cadena_dispositivo firma firma_alg
--                 firma_verificada longitud(contenido) contenido ).
-- El identificador del evento, el dispositivo y todo lo que declara el cliente viajan dentro de
-- contenido, y el verificador comprueba que las columnas coinciden con él.
create function ledger.hash_evento(
  p_tenant uuid, p_seq bigint, p_prev bytea, p_recibido timestamptz, p_registrado_por uuid,
  p_trabajador_estado text, p_estado_cadena text, p_firma bytea, p_firma_alg text,
  p_firma_verificada boolean, p_contenido text
) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(
    convert_to('KANTEN-LEDGER-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(p_tenant) || int8send(p_seq) || p_prev || ledger.micros(p_recibido)
    || ledger.opt_uuid(p_registrado_por) || ledger.campo(p_trabajador_estado) || ledger.campo(p_estado_cadena)
    || ledger.campo_bytes(p_firma) || ledger.campo(p_firma_alg)
    || case when p_firma_verificada then '\x01'::bytea else '\x00'::bytea end
    || int8send(octet_length(convert_to(p_contenido, 'UTF8'))) || convert_to(p_contenido, 'UTF8'))
$$;

-- Hash de la cadena del dispositivo: lo que el dispositivo firma y encadena.
create function ledger.hash_dispositivo(p_contenido text) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select sha256(convert_to(p_contenido, 'UTF8')) $$;

-- Árbol de Merkle con hojas SHA-256(00 hash) y nodos SHA-256(01 izq der). Un nodo impar sube
-- sin cambios, lo que coincide con el árbol de la RFC 6962.
create function ledger.raiz_merkle(p_hojas bytea[]) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp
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
  event_id uuid, origen text, device_id uuid, device_seq bigint, device_prev_hash text,
  worker_ref uuid, zona_id uuid, event_type text, schema_version int,
  t_wall timestamptz, t_mono bigint, boot_id uuid, time_quality_declarado text,
  metodo_declarado text, g_level_declarado smallint, attestation_declarado text, corrige_event_id uuid
);

create function ledger.es_uuid(p text) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select p ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' $$;

-- El contrato es cerrado. Solo se aceptan estas claves, con estos tipos. Los textos libres no
-- existen: los identificadores y códigos usan un alfabeto restringido, de modo que nombres,
-- notas o coordenadas no entran en un libro que no se puede borrar. La posición viaja como
-- compromiso (pos_commit) y los datos personales viven en core.trabajador_pii.
create function ledger.extraer(p_contenido text) returns ledger.campos_evento
language plpgsql stable set search_path = pg_catalog, pg_temp
as $$
declare
  j jsonb;
  r ledger.campos_evento;
  k text;
  v_origen text;
  v_permitidas constant text[] := array[
    'event_id', 'origen', 'device_id', 'device_seq', 'device_prev_hash', 'boot_id', 't_mono',
    'worker_ref', 'zona_id', 'event_type', 'schema_version', 't_wall', 'declared_time_quality',
    'declared_metodo', 'declared_g_level', 'declared_attestation_level', 'corrige_event_id', 'anchor_type', 'anchor_proof',
    'time_anchor_id', 'pos_commit', 'geocerca', 'precision_m', 'edad_s', 'trust_score',
    'trust_reasons', 'rules_version'];
  v_codigo constant text := '^[A-Za-z0-9_.:+/=-]{1,255}$';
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
  -- Una clave repetida haría que las columnas y el texto guardado dijeran cosas distintas.
  if (select count(*) from json_object_keys(p_contenido::json)) <> (select count(*) from jsonb_object_keys(j)) then
    raise exception 'El contenido repite una clave' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(j) loop
    if k <> all (v_permitidas) then
      raise exception 'Clave no permitida en el contenido: %', left(k, 40) using errcode = '22023';
    end if;
  end loop;

  foreach k in array array['event_id', 'worker_ref'] loop
    if jsonb_typeof(j -> k) is distinct from 'string' or not ledger.es_uuid(j ->> k) then
      raise exception 'Campo % ausente o no es un identificador en minúsculas', k using errcode = '22023';
    end if;
  end loop;
  foreach k in array array['zona_id', 'corrige_event_id'] loop
    if j ? k and (jsonb_typeof(j -> k) is distinct from 'string' or not ledger.es_uuid(j ->> k)) then
      raise exception 'Campo % no es un identificador en minúsculas', k using errcode = '22023';
    end if;
  end loop;
  if jsonb_typeof(j -> 'event_type') is distinct from 'string' or (j ->> 'event_type') !~ '^[a-z][a-z0-9_.]{1,63}$' then
    raise exception 'event_type no es válido' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'declared_metodo') is distinct from 'string' or (j ->> 'declared_metodo') !~ '^[a-z][a-z0-9_.]{1,63}$' then
    raise exception 'metodo ausente o no válido' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'declared_g_level') is distinct from 'number' or (j ->> 'declared_g_level') !~ '^[0-5]$' then
    raise exception 'g_level debe ser un entero de 0 a 5' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'schema_version') is distinct from 'number' or (j ->> 'schema_version') !~ '^[1-9][0-9]{0,3}$' then
    raise exception 'schema_version debe ser un entero positivo' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 't_wall') is distinct from 'string'
     or (j ->> 't_wall') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' then
    raise exception 't_wall debe ser una fecha ISO 8601 con zona' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'declared_time_quality') is distinct from 'string'
     or (j ->> 'declared_time_quality') not in ('anclada', 'no_anclada', 'sospechosa') then
    raise exception 'time_quality no es válido' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'origen') is distinct from 'string' or (j ->> 'origen') not in ('aparato', 'servidor', 'tercero') then
    raise exception 'origen debe ser aparato, servidor o tercero' using errcode = '22023';
  end if;
  v_origen := j ->> 'origen';

  -- Los campos de aparato solo existen en eventos de aparato.
  if v_origen = 'aparato' then
    foreach k in array array['device_id', 'boot_id'] loop
      if jsonb_typeof(j -> k) is distinct from 'string' or not ledger.es_uuid(j ->> k) then
        raise exception 'Campo % ausente o no es un identificador en minúsculas', k using errcode = '22023';
      end if;
    end loop;
    if jsonb_typeof(j -> 'device_seq') is distinct from 'number' or (j ->> 'device_seq') !~ '^[1-9][0-9]{0,17}$' then
      raise exception 'device_seq debe ser un entero positivo' using errcode = '22023';
    end if;
    if jsonb_typeof(j -> 't_mono') is distinct from 'number' or (j ->> 't_mono') !~ '^[0-9]{1,18}$' then
      raise exception 't_mono debe ser un entero no negativo' using errcode = '22023';
    end if;
    if jsonb_typeof(j -> 'device_prev_hash') is distinct from 'string' or (j ->> 'device_prev_hash') !~ '^[0-9a-f]{64}$' then
      raise exception 'device_prev_hash debe ser un hash hexadecimal de 64 caracteres' using errcode = '22023';
    end if;
  elsif j ?| array['device_id', 'device_seq', 'device_prev_hash', 'boot_id', 't_mono'] then
    raise exception 'Un evento que no es de aparato no lleva campos de aparato' using errcode = '22023';
  end if;

  if j ? 'declared_attestation_level' and (jsonb_typeof(j -> 'declared_attestation_level') is distinct from 'string'
       or (j ->> 'declared_attestation_level') not in ('ninguna', 'plataforma', 'hardware')) then
    raise exception 'attestation_level no es válido' using errcode = '22023';
  end if;
  foreach k in array array['anchor_type', 'anchor_proof', 'time_anchor_id'] loop
    if j ? k and (jsonb_typeof(j -> k) is distinct from 'string' or (j ->> k) !~ v_codigo) then
      raise exception 'Campo % no es un código válido', k using errcode = '22023';
    end if;
  end loop;
  if j ? 'pos_commit' and (jsonb_typeof(j -> 'pos_commit') is distinct from 'string' or (j ->> 'pos_commit') !~ '^[0-9a-f]{64}$') then
    raise exception 'pos_commit debe ser un hash hexadecimal de 64 caracteres' using errcode = '22023';
  end if;
  if j ? 'geocerca' and (jsonb_typeof(j -> 'geocerca') is distinct from 'string'
       or (j ->> 'geocerca') not in ('dentro', 'fuera', 'desconocida')) then
    raise exception 'geocerca no es válida' using errcode = '22023';
  end if;
  foreach k in array array['precision_m', 'edad_s', 'trust_score', 'rules_version'] loop
    if j ? k and (jsonb_typeof(j -> k) is distinct from 'number' or (j ->> k) !~ '^[0-9]{1,9}$') then
      raise exception 'Campo % debe ser un entero no negativo', k using errcode = '22023';
    end if;
  end loop;
  if j ? 'trust_reasons' and (jsonb_typeof(j -> 'trust_reasons') is distinct from 'array'
       or jsonb_array_length(j -> 'trust_reasons') > 20
       or exists (select 1 from jsonb_array_elements(j -> 'trust_reasons') x
                   where jsonb_typeof(x) is distinct from 'string' or (x #>> '{}') !~ '^[a-z0-9_.]{1,64}$')) then
    raise exception 'trust_reasons debe ser una lista de hasta 20 códigos' using errcode = '22023';
  end if;

  r.event_id := (j ->> 'event_id')::uuid;
  r.origen := v_origen;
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
  -- Cota de cordura: el servidor no corrige la hora declarada, pero rechaza lo absurdo.
  if r.t_wall < timestamptz '2020-01-01 00:00:00+00' or r.t_wall >= timestamptz '2100-01-01 00:00:00+00' then
    raise exception 't_wall fuera del rango admitido (2020 a 2099)' using errcode = '22023';
  end if;
  r.t_mono := (j ->> 't_mono')::bigint;
  r.boot_id := (j ->> 'boot_id')::uuid;
  r.time_quality_declarado := j ->> 'declared_time_quality';
  r.metodo_declarado := j ->> 'declared_metodo';
  r.g_level_declarado := (j ->> 'declared_g_level')::smallint;
  r.attestation_declarado := j ->> 'declared_attestation_level';
  r.corrige_event_id := (j ->> 'corrige_event_id')::uuid;
  return r;
end
$$;

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

-- Libro de eventos, particionado por mes de recepción. La clave primaria incluye la columna de
-- partición, de modo que la unicidad de event_id, de seq y de device_seq vive en evento_clave.
create table ledger.evento (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq bigint not null check (seq >= 1),
  t_received timestamptz not null,
  event_id uuid not null,
  origen text not null check (origen in ('aparato', 'servidor', 'tercero')),
  device_id uuid,
  device_seq bigint,
  device_prev_hash text,
  hash_dispositivo bytea not null check (octet_length(hash_dispositivo) = 32),
  estado_cadena_dispositivo text not null
    check (estado_cadena_dispositivo in ('continua', 'predecesor_ausente', 'rota', 'bifurcada', 'no_aplica')),
  worker_ref uuid not null,
  zona_id uuid,
  event_type text not null,
  schema_version int not null,
  t_wall timestamptz not null,
  t_mono bigint,
  boot_id uuid,
  time_quality_declarado text not null,
  metodo_declarado text not null,
  g_level_declarado smallint not null check (g_level_declarado between 0 and 5),
  attestation_declarado text check (attestation_declarado in ('ninguna', 'plataforma', 'hardware')),
  corrige_event_id uuid,
  registrado_por uuid,
  trabajador_estado text not null check (trabajador_estado in ('activo', 'baja', 'temporal_vigente', 'temporal_caducado')),
  contenido text not null,
  firma bytea check (octet_length(firma) <= 128),
  firma_alg text check (firma_alg in ('ecdsa-p256-sha256', 'ed25519')),
  firma_verificada boolean not null default false,
  prev_hash bytea not null check (octet_length(prev_hash) = 32),
  hash bytea not null check (octet_length(hash) = 32),
  hash_alg text not null default 'sha256-v1' check (hash_alg = 'sha256-v1'),
  primary key (tenant_id, seq, t_received),
  check ((origen = 'aparato') = (device_id is not null)),
  check ((origen = 'aparato') = (device_seq is not null)),
  check ((origen = 'aparato') = (device_prev_hash is not null)),
  check ((origen = 'aparato') = (estado_cadena_dispositivo <> 'no_aplica')),
  check ((firma is null) = (firma_alg is null)),
  check (not firma_verificada or firma is not null)
) partition by range (t_received);

create index evento_dispositivo_idx on ledger.evento (tenant_id, device_id, device_seq);
create index evento_trabajador_idx on ledger.evento (tenant_id, worker_ref, t_wall);

-- Índice de unicidad: un event_id, un seq y un device_seq por tenant y dispositivo, para siempre.
create table ledger.evento_clave (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  seq bigint not null,
  t_received timestamptz not null,
  device_id uuid,
  device_seq bigint,
  hash_dispositivo bytea not null,
  primary key (tenant_id, event_id),
  unique (tenant_id, seq),
  unique (tenant_id, seq)
);
create index evento_clave_dispositivo_idx on ledger.evento_clave (tenant_id, device_id, device_seq);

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
-- pendiente y se reintenta, sin bloquear el fichaje. El cliente de sellado llega en 1.2b y
-- entonces esta tabla guardará también la raíz que cubre el token.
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

-- Punto de control para la retención: al retirar eventos antiguos de un tenant (archivo y
-- borrado por un procedimiento privilegiado de la subetapa 1.8) el verificador arranca desde
-- el hash y la raíz de lote guardados aquí. Solo se crea sobre el final de un lote.
create table ledger.punto_control (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq bigint not null check (seq >= 1),
  hash bytea not null check (octet_length(hash) = 32),
  raiz_lote bytea not null check (octet_length(raiz_lote) = 32),
  creado_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, seq)
);

-- Resultado de la última verificación pedida por un administrador, para no repetir un cálculo
-- caro cada vez.
create table ledger.verificacion (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  calculada_en timestamptz not null,
  solicitada_por uuid,
  resultado jsonb not null,
  primary key (tenant_id, calculada_en)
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

-- Para el límite de rechazos por usuario (core.registro_seguridad es de la subetapa 1.1).
create index registro_seguridad_ritmo_idx on core.registro_seguridad (tenant_id, tipo, creado_en);

-- ---------------------------------------------------------------------------
-- Inmutabilidad: disparadores y permisos
-- ---------------------------------------------------------------------------

create function ledger.rechazar_modificacion() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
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
  foreach t in array array['evento_clave', 'lote', 'sello', 'cabecera_externa', 'punto_control',
                           'verificacion', 'auditoria_admin'] loop
    execute format('create trigger solo_insercion_fila before update or delete on ledger.%I
                    for each row execute function ledger.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on ledger.%I
                    for each statement execute function ledger.rechazar_modificacion()', t);
  end loop;
end $$;

-- Las particiones heredan el disparador de fila. El de vaciado se crea en cada una, porque
-- TRUNCATE sobre una partición no dispara el de la tabla padre. Dos sesiones que crean la misma
-- partición a la vez se resuelven por el error de tabla duplicada, sin bloqueos que un usuario
-- pudiera retener.
create function ledger.asegurar_particion(p_ts timestamptz) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ini timestamptz := date_trunc('month', p_ts at time zone 'UTC') at time zone 'UTC';
  v_fin timestamptz := v_ini + interval '1 month';
  v_nombre text := 'evento_' || to_char(v_ini at time zone 'UTC', 'YYYYMM');
begin
  if to_regclass('ledger.' || v_nombre) is not null then
    return v_nombre;
  end if;
  begin
    execute format('create table ledger.%I partition of ledger.evento for values from (%L) to (%L)',
                   v_nombre, v_ini, v_fin);
    execute format('create trigger solo_insercion_vaciado before truncate on ledger.%I
                    for each statement execute function ledger.rechazar_modificacion()', v_nombre);
    execute format('alter table ledger.%I enable row level security', v_nombre);
    execute format('revoke all on ledger.%I from public, anon, authenticated, service_role', v_nombre);
  exception when duplicate_table then
    null;
  end;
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
alter table ledger.punto_control enable row level security;
alter table ledger.verificacion enable row level security;
alter table ledger.auditoria_admin enable row level security;

-- Sin ninguna política y sin ningún permiso para la API: solo las funciones del propietario.
revoke all on all tables in schema ledger from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Bloqueo por tenant, rechazos y cadena de auditoría de administración
-- ---------------------------------------------------------------------------

-- Serializa la escritura de las cadenas de un tenant con un bloqueo de fila que ningún rol de la
-- API puede alcanzar. FOR NO KEY UPDATE no estorba a las claves foráneas que apuntan al tenant.
create function ledger.bloquear_tenant(p_tenant uuid) returns void
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  perform 1 from core.tenant t where t.id = p_tenant for no key update;
  if not found then
    raise exception 'El cliente no existe' using errcode = '23503';
  end if;
end
$$;

-- Rechazo registrado con autor y con tope por hora, para que repetir un envío malo no llene el
-- registro de seguridad.
create function ledger.registrar_rechazo(p_tenant uuid, p_tipo text, p_detalle jsonb, p_actor uuid) returns void
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if (select count(*) from core.registro_seguridad r
       where r.tenant_id = p_tenant and r.tipo = p_tipo and r.creado_en > now() - interval '1 hour'
         and (r.detalle ->> 'actor') is not distinct from p_actor::text) < 100 then
    insert into core.registro_seguridad (tenant_id, tipo, detalle)
    values (p_tenant, p_tipo, p_detalle || jsonb_build_object('actor', p_actor));
  end if;
end
$$;

create function ledger.hash_auditoria(
  p_tenant uuid, p_seq bigint, p_prev bytea, p_registrado timestamptz, p_actor uuid,
  p_accion text, p_objeto text, p_antes text, p_despues text
) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(
    convert_to('KANTEN-AUDIT-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(p_tenant) || int8send(p_seq) || p_prev || ledger.micros(p_registrado)
    || ledger.opt_uuid(p_actor)
    || ledger.campo(p_accion) || ledger.campo(p_objeto) || ledger.campo(p_antes) || ledger.campo(p_despues))
$$;

-- Interna: no la ejecuta ningún rol de la API.
create function ledger.registrar_auditoria(
  p_tenant uuid, p_actor uuid, p_accion text, p_objeto text, p_antes text, p_despues text
) returns bigint
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_seq bigint;
  v_prev bytea;
  v_t timestamptz := clock_timestamp();
begin
  perform ledger.bloquear_tenant(p_tenant);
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

-- Seudónimo del autor. El libro y la auditoría no guardan la cuenta (auth.users) en claro junto
-- al seudónimo del trabajador: guardan un seudónimo derivado con una clave por cliente y cuenta.
-- Destruir esa clave (secure.clave_autor) deja los eventos sin enlace posible con la persona
-- y sin tocar el hash. El valor es SHA-256(clave de 32 bytes || cuenta): con entradas de
-- longitud fija no hay extensión de mensaje, y quien no tiene la clave no puede revertirlo.
create table secure.clave_autor (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  user_id uuid not null,
  clave bytea not null check (octet_length(clave) = 32),
  creada_en timestamptz not null default now(),
  primary key (tenant_id, user_id)
);
alter table secure.clave_autor enable row level security;

create function ledger.seudonimo_autor(p_tenant uuid, p_user uuid, p_crear boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_clave bytea;
begin
  if p_tenant is null or p_user is null then
    return null;
  end if;
  select k.clave into v_clave from secure.clave_autor k where k.tenant_id = p_tenant and k.user_id = p_user;
  if v_clave is null then
    if not p_crear then
      return null;
    end if;
    insert into secure.clave_autor (tenant_id, user_id, clave)
    values (p_tenant, p_user, sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')))
    on conflict (tenant_id, user_id) do nothing;
    select k.clave into v_clave from secure.clave_autor k where k.tenant_id = p_tenant and k.user_id = p_user;
  end if;
  return substr(encode(sha256(v_clave || ledger.uuid_bytes(p_user)), 'hex'), 1, 32)::uuid;
end
$$;

-- Disparador de auditoría para las tablas privilegiadas de core. No se engancha a
-- trabajador_pii: guardaría datos personales en una tabla que no se puede borrar. Un cambio
-- dentro del mismo tenant se anota una vez, con antes y después. Si cambia el tenant, cada
-- cadena recibe su propio registro.
create function ledger.auditar_core() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_antes text;
  v_despues text;
begin
  -- Solo se guardan las columnas que cada disparador declara: una columna nueva con datos
  -- personales no entra sola en una tabla que no se puede borrar.
  if tg_op <> 'INSERT' then
    select jsonb_object_agg(e.key, e.value)::text into v_antes from jsonb_each(to_jsonb(old)) e where e.key = any (tg_argv);
  end if;
  if tg_op <> 'DELETE' then
    select jsonb_object_agg(e.key, e.value)::text into v_despues from jsonb_each(to_jsonb(new)) e where e.key = any (tg_argv);
  end if;
  -- La cuenta que autoriza a un operario a escribir por un trabajador, y la cuenta de cada rol,
  -- es lo que más importa auditar. Se guarda su seudónimo (ledger.seudonimo_autor), nunca el
  -- identificador de la cuenta ni un hash sin clave, que se revierte con la lista de usuarios.
  if tg_table_name in ('trabajador', 'rol_usuario') then
    if tg_op <> 'INSERT' then
      v_antes := (coalesce(v_antes, '{}')::jsonb || jsonb_build_object('cuenta', ledger.seudonimo_autor(old.tenant_id, old.user_id)))::text;
    end if;
    if tg_op <> 'DELETE' then
      v_despues := (coalesce(v_despues, '{}')::jsonb || jsonb_build_object('cuenta', ledger.seudonimo_autor(new.tenant_id, new.user_id)))::text;
    end if;
  end if;
  -- Un superadministrador de plataforma no tiene tenant: sus altas no entran en una cadena de
  -- cliente. Queda como hueco conocido del informe de la subetapa.
  if tg_op <> 'INSERT' and old.tenant_id is not null then
    perform ledger.registrar_auditoria(old.tenant_id, ledger.seudonimo_autor(old.tenant_id, auth.uid()), lower(tg_op),
      tg_table_schema || '.' || tg_table_name, v_antes, v_despues);
  end if;
  if tg_op <> 'DELETE' and new.tenant_id is not null
     and (tg_op = 'INSERT' or new.tenant_id is distinct from old.tenant_id) then
    perform ledger.registrar_auditoria(new.tenant_id, ledger.seudonimo_autor(new.tenant_id, auth.uid()), lower(tg_op),
      tg_table_schema || '.' || tg_table_name, v_antes, v_despues);
  end if;
  return null;
end
$$;

create trigger auditar after insert or update or delete on core.rol_usuario
  for each row execute function ledger.auditar_core('tenant_id', 'rol', 'sedes');
create trigger auditar after insert or update or delete on core.modulo_tenant
  for each row execute function ledger.auditar_core('tenant_id', 'modulo', 'activo');
create trigger auditar after insert or update or delete on core.trabajador
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'sede_id', 'estado', 'caduca_en');
create trigger auditar after insert or update or delete on core.sede
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'zona_horaria');
create trigger auditar after insert or update or delete on core.zona
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'sede_id');

-- El seudónimo de un trabajador y su cliente no cambian nunca: cambiarlos dejaría huérfanos sus
-- eventos o los entregaría a otro trabajador.
create function ledger.proteger_trabajador() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if new.worker_ref is distinct from old.worker_ref or new.tenant_id is distinct from old.tenant_id then
    raise exception 'worker_ref y tenant_id de un trabajador no se modifican' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger_trabajador before update on core.trabajador
  for each row execute function ledger.proteger_trabajador();

-- Un trabajador con eventos en el libro no se borra: se da de baja. El borrado de sus datos
-- personales se hace destruyendo su clave, no la fila de seudónimo.
create function ledger.impedir_borrado_con_eventos() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if exists (select 1 from ledger.evento e where e.tenant_id = old.tenant_id and e.worker_ref = old.worker_ref) then
    raise exception 'El trabajador tiene eventos en el libro: use la baja lógica' using errcode = '23503';
  end if;
  return old;
end
$$;
create trigger impedir_borrado_con_eventos before delete on core.trabajador
  for each row execute function ledger.impedir_borrado_con_eventos();

-- ---------------------------------------------------------------------------
-- Ingestión
-- ---------------------------------------------------------------------------

-- Interna. La llaman la función de la API de abajo y, desde 1.3, la de dispositivos y las
-- funciones del servidor que generan eventos propios. Recibe el tenant ya resuelto por quien la
-- llama y no lo lee de ningún dato del cliente.
create function ledger.ingerir(
  p_tenant uuid, p_contenido text, p_firma bytea, p_firma_alg text, p_firma_verificada boolean,
  p_actor uuid default null
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c ledger.campos_evento;
  w core.trabajador%rowtype;
  v_hd bytea;
  v_t timestamptz;
  v_clave ledger.evento_clave%rowtype;
  v_anterior text;
  v_estado text;
  v_test text;
  v_cw uuid;
  v_seq bigint;
  v_prev bytea;
  v_hash bytea;
begin
  c := ledger.extraer(p_contenido);
  if p_firma is not null and (octet_length(p_firma) > 128 or p_firma_alg is null
       or p_firma_alg not in ('ecdsa-p256-sha256', 'ed25519')) then
    raise exception 'Firma o algoritmo no válidos' using errcode = '22023';
  end if;
  if p_firma is null and (p_firma_alg is not null or coalesce(p_firma_verificada, false)) then
    raise exception 'Hay metadatos de firma sin firma' using errcode = '22023';
  end if;
  v_hd := ledger.hash_dispositivo(p_contenido);

  -- Serializa la inserción del tenant: la secuencia no tiene huecos ni repetidos.
  perform ledger.bloquear_tenant(p_tenant);

  -- Idempotencia, antes de las comprobaciones que dependen de estado que puede cambiar (sede,
  -- zona, cuenta): un reintento de un evento ya guardado no puede dar un error definitivo.
  -- Antes: el mismo event_id con el mismo contenido (aunque se reserialice) devuelve el
  -- mismo resultado y no escribe nada. Con otro contenido es un intento sospechoso.
  select * into v_clave from ledger.evento_clave k where k.tenant_id = p_tenant and k.event_id = c.event_id;
  if found then
    select e.contenido into v_anterior from ledger.evento e
     where e.tenant_id = p_tenant and e.seq = v_clave.seq and e.t_received = v_clave.t_received;
    if v_clave.hash_dispositivo = v_hd or v_anterior::jsonb = p_contenido::jsonb then
      return jsonb_build_object('estado', 'duplicado', 'seq', v_clave.seq);
    end if;
    perform ledger.registrar_rechazo(p_tenant, 'evento_repetido_distinto',
      jsonb_build_object('event_id', c.event_id, 'seq', v_clave.seq), p_actor);
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'evento_repetido_distinto');
  end if;

  select * into w from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = c.worker_ref;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  -- Un evento sin red puede llegar después de la baja del trabajador, y rechazarlo perdería
  -- evidencia. Se acepta y se marca el estado del trabajador al llegar. Las reglas de
  -- jornada de la subetapa 1.5 deciden qué hacer con él.
  v_test := case when w.estado = 'baja' then 'baja'
                 when w.estado = 'temporal' and w.caduca_en <= clock_timestamp() then 'temporal_caducado'
                 when w.estado = 'temporal' then 'temporal_vigente'
                 else 'activo' end;
  if c.zona_id is not null and not exists (
       select 1 from core.zona z where z.tenant_id = p_tenant and z.id = c.zona_id
          and (w.sede_id is null or z.sede_id = w.sede_id)) then
    raise exception 'La zona no pertenece al cliente o a la sede del trabajador' using errcode = '42501';
  end if;
  if c.corrige_event_id is not null then
    select e.worker_ref into v_cw
      from ledger.evento_clave k
      join ledger.evento e on e.tenant_id = k.tenant_id and e.seq = k.seq and e.t_received = k.t_received
     where k.tenant_id = p_tenant and k.event_id = c.corrige_event_id;
    if not found then
      raise exception 'El evento corregido no existe en el cliente' using errcode = '22023';
    elsif v_cw <> c.worker_ref then
      raise exception 'Una corrección debe ser del mismo trabajador que el evento corregido' using errcode = '22023';
    end if;
  end if;

  if c.origen = 'aparato' then
    -- Bifurcación: otro evento ya ocupa esa posición en la cadena del dispositivo. No se descarta
    -- ninguno, porque un dispositivo no verificado puede ocupar la posición de otro y borrar así
    -- la evidencia legítima. Ambos quedan guardados, marcados, y la firma de la 1.3 decide.
    if exists (select 1 from ledger.evento_clave k
                where k.tenant_id = p_tenant and k.device_id = c.device_id and k.device_seq = c.device_seq) then
      v_estado := 'bifurcada';
      perform ledger.registrar_rechazo(p_tenant, 'bifurcacion_cadena_dispositivo',
        jsonb_build_object('device_id', c.device_id, 'device_seq', c.device_seq, 'event_id', c.event_id), p_actor);
    else
      -- Continuidad de la cadena del dispositivo. Un evento sin red puede llegar antes que su
      -- predecesor: se marca y el verificador lo resuelve con los datos completos.
      if c.device_seq = 1 then
        v_estado := case when c.device_prev_hash = repeat('0', 64) then 'continua' else 'rota' end;
      elsif exists (select 1 from ledger.evento_clave k
                     where k.tenant_id = p_tenant and k.device_id = c.device_id and k.device_seq = c.device_seq - 1
                       and encode(k.hash_dispositivo, 'hex') = c.device_prev_hash) then
        v_estado := 'continua';
      elsif exists (select 1 from ledger.evento_clave k
                     where k.tenant_id = p_tenant and k.device_id = c.device_id and k.device_seq = c.device_seq - 1) then
        v_estado := 'rota';
      else
        v_estado := 'predecesor_ausente';
      end if;
      -- Si el sucesor ya llegó y ninguno encadena con este evento, la cadena está rota.
      if exists (select 1 from ledger.evento e where e.tenant_id = p_tenant and e.device_id = c.device_id
                  and e.device_seq = c.device_seq + 1)
         and not exists (select 1 from ledger.evento e where e.tenant_id = p_tenant and e.device_id = c.device_id
                          and e.device_seq = c.device_seq + 1 and e.device_prev_hash = encode(v_hd, 'hex')) then
        v_estado := 'rota';
      end if;
    end if;
  else
    v_estado := 'no_aplica';
  end if;

  select e.seq, e.hash into v_seq, v_prev
    from ledger.evento e where e.tenant_id = p_tenant order by e.seq desc limit 1;
  if v_seq is null then
    -- Tras retirar eventos antiguos el último punto de control es la cabeza.
    select pc.seq, pc.hash into v_seq, v_prev
      from ledger.punto_control pc where pc.tenant_id = p_tenant order by pc.seq desc limit 1;
  end if;
  if v_seq is null then
    v_seq := 0;
    v_prev := ledger.genesis(p_tenant);
  end if;
  v_seq := v_seq + 1;
  v_t := clock_timestamp();
  perform ledger.asegurar_particion(v_t);
  v_hash := ledger.hash_evento(p_tenant, v_seq, v_prev, v_t, p_actor, v_test, v_estado,
                               p_firma, p_firma_alg, coalesce(p_firma_verificada, false), p_contenido);

  insert into ledger.evento (tenant_id, seq, t_received, event_id, origen, device_id, device_seq, device_prev_hash,
    hash_dispositivo, estado_cadena_dispositivo, worker_ref, zona_id, event_type, schema_version, t_wall, t_mono,
    boot_id, time_quality_declarado, metodo_declarado, g_level_declarado, attestation_declarado, corrige_event_id, registrado_por, trabajador_estado,
    contenido, firma, firma_alg, firma_verificada, prev_hash, hash)
  values (p_tenant, v_seq, v_t, c.event_id, c.origen, c.device_id, c.device_seq, c.device_prev_hash,
    v_hd, v_estado, c.worker_ref, c.zona_id, c.event_type, c.schema_version, c.t_wall, c.t_mono,
    c.boot_id, c.time_quality_declarado, c.metodo_declarado, c.g_level_declarado, c.attestation_declarado, c.corrige_event_id, p_actor, v_test,
    p_contenido, p_firma, p_firma_alg, coalesce(p_firma_verificada, false), v_prev, v_hash);
  insert into ledger.evento_clave (tenant_id, event_id, seq, t_received, device_id, device_seq, hash_dispositivo)
  values (p_tenant, c.event_id, v_seq, v_t, c.device_id, c.device_seq, v_hd);

  return jsonb_build_object('estado', 'creado', 'seq', v_seq, 'hash', encode(v_hash, 'hex'),
                            'cadena_dispositivo', v_estado, 'trabajador', v_test);
end
$$;

-- API: el tenant sale del claim firmado y nunca de un dato de la petición. Por esta vía solo se
-- registran eventos de aparato: los de servidor y de terceros los generan funciones internas.
create function ledger.ingerir_evento(p_contenido text, p_firma bytea default null, p_firma_alg text default null)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_rol core.rol := app.current_rol();
  c ledger.campos_evento;
  w core.trabajador%rowtype;
  v_sedes uuid[];
  v_dup bigint;
begin
  if v_tenant is null or v_rol is null or v_rol = 'superadmin' then
    raise exception 'Sin permiso para registrar eventos' using errcode = '42501';
  end if;
  -- El claim puede estar vigente después de perder el rol (dura lo que el token). Para escribir en
  -- el libro se confirma contra la tabla de roles, y las sedes del supervisor salen de ella.
  select r.sedes into v_sedes from core.rol_usuario r
   where r.user_id = auth.uid() and r.tenant_id = v_tenant and r.rol = v_rol;
  if not found then
    raise exception 'El rol del usuario ya no está vigente' using errcode = '42501';
  end if;
  c := ledger.extraer(p_contenido);
  if c.origen <> 'aparato' then
    raise exception 'Por esta vía solo se registran eventos de aparato' using errcode = '42501';
  end if;
  -- Reintento de un evento propio ya guardado: se contesta duplicado aunque el ámbito haya
  -- cambiado desde entonces. Solo a quien lo registró y con el mismo contenido.
  select k.seq into v_dup from ledger.evento_clave k
    join ledger.evento e on e.tenant_id = k.tenant_id and e.seq = k.seq and e.t_received = k.t_received
   where k.tenant_id = v_tenant and k.event_id = c.event_id and e.registrado_por = ledger.seudonimo_autor(v_tenant, auth.uid(), false)
     and (k.hash_dispositivo = ledger.hash_dispositivo(p_contenido) or e.contenido::jsonb = p_contenido::jsonb);
  if found then
    return jsonb_build_object('estado', 'duplicado', 'seq', v_dup);
  end if;
  select * into w from core.trabajador t where t.tenant_id = v_tenant and t.worker_ref = c.worker_ref;
  if found then
    if v_rol = 'operario' and w.user_id is distinct from auth.uid() then
      raise exception 'Un operario solo registra eventos propios' using errcode = '42501';
    elsif v_rol = 'supervisor' and not coalesce(w.sede_id = any (v_sedes), false) then
      raise exception 'El trabajador está fuera del ámbito del supervisor' using errcode = '42501';
    end if;
  end if;
  return ledger.ingerir(v_tenant, p_contenido, p_firma, p_firma_alg, false, ledger.seudonimo_autor(v_tenant, auth.uid()));
end
$$;

-- Lectura: supervisores, dispatchers y administradores ven los eventos de su cliente (el
-- supervisor, solo los de sus sedes) y el operario solo los suyos. Un evento cuyo trabajador ya
-- no existe sigue siendo visible para dispatcher y administrador.
create function ledger.leer_eventos(p_desde bigint default 1, p_limite int default 100)
returns table (seq bigint, event_id uuid, origen text, worker_ref uuid, event_type text, metodo_declarado text,
               g_level_declarado smallint, t_wall timestamptz, t_received timestamptz, time_quality_declarado text,
               cadena_dispositivo text, trabajador_estado text, firma_verificada boolean, hash text,
               contenido text)
language plpgsql security definer stable set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_rol core.rol := app.current_rol();
  v_sedes uuid[];
begin
  if v_tenant is null or v_rol is null or v_rol = 'superadmin' then
    raise exception 'Sin permiso para leer eventos' using errcode = '42501';
  end if;
  select r.sedes into v_sedes from core.rol_usuario r
   where r.user_id = auth.uid() and r.tenant_id = v_tenant and r.rol = v_rol;
  if not found then
    raise exception 'El rol del usuario ya no está vigente' using errcode = '42501';
  end if;
  return query
    select e.seq, e.event_id, e.origen, e.worker_ref, e.event_type, e.metodo_declarado, e.g_level_declarado, e.t_wall,
           e.t_received, e.time_quality_declarado, e.estado_cadena_dispositivo, e.trabajador_estado,
           e.firma_verificada, encode(e.hash, 'hex'), e.contenido
      from ledger.evento e
      left join core.trabajador w on w.tenant_id = e.tenant_id and w.worker_ref = e.worker_ref
     where e.tenant_id = v_tenant and e.seq >= p_desde
       and (v_rol in ('dispatcher', 'admin_tenant')
            or (v_rol = 'supervisor' and w.sede_id = any (v_sedes))
            or (v_rol = 'operario' and w.user_id = auth.uid()))
     order by e.seq
     limit least(greatest(p_limite, 1), 1000);
end
$$;

-- ---------------------------------------------------------------------------
-- Lotes, puntos de control, cabeceras y verificador (internas)
-- ---------------------------------------------------------------------------

create function ledger.sellar_lote(p_tenant uuid, p_max int default 100000) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_desde bigint;
  v_hasta bigint;
  v_prev bytea;
  v_hojas bytea[];
  v_raiz bytea;
begin
  perform ledger.bloquear_tenant(p_tenant);
  select l.seq_hasta + 1, l.raiz into v_desde, v_prev
    from ledger.lote l where l.tenant_id = p_tenant order by l.seq_hasta desc limit 1;
  if v_desde is null then
    select pc.seq + 1, pc.raiz_lote into v_desde, v_prev
      from ledger.punto_control pc where pc.tenant_id = p_tenant order by pc.seq desc limit 1;
  end if;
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

-- Registra el hash del evento y la raíz del lote en p_seq, que debe ser el final de un lote.
create function ledger.crear_punto_control(p_tenant uuid, p_seq bigint) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_hash bytea;
  v_raiz bytea;
begin
  perform ledger.bloquear_tenant(p_tenant);
  select l.raiz into v_raiz from ledger.lote l where l.tenant_id = p_tenant and l.seq_hasta = p_seq;
  if not found then
    raise exception 'El punto de control debe coincidir con el final de un lote' using errcode = '22023';
  end if;
  select e.hash into v_hash from ledger.evento e where e.tenant_id = p_tenant and e.seq = p_seq;
  if v_hash is null then
    raise exception 'El evento del punto de control no existe' using errcode = '22023';
  end if;
  insert into ledger.punto_control (tenant_id, seq, hash, raiz_lote) values (p_tenant, p_seq, v_hash, v_raiz)
    on conflict do nothing;
  return jsonb_build_object('seq', p_seq, 'hash', encode(v_hash, 'hex'), 'raiz_lote', encode(v_raiz, 'hex'));
end
$$;

-- Publicar dos veces la misma cabecera en el mismo destino no es un error: un trabajo
-- programado sin eventos nuevos debe poder repetirse.
create function ledger.publicar_cabecera(p_tenant uuid, p_destino text, p_seq bigint default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_seq bigint;
  v_hash bytea;
begin
  perform ledger.bloquear_tenant(p_tenant);
  -- Con p_seq se publica la cabecera de un evento concreto, que es lo que se hace con el punto
  -- de control antes de retirar eventos antiguos.
  select e.seq, e.hash into v_seq, v_hash
    from ledger.evento e where e.tenant_id = p_tenant and (p_seq is null or e.seq = p_seq)
   order by e.seq desc limit 1;
  if v_seq is null and p_seq is not null then
    raise exception 'No existe un evento con esa secuencia' using errcode = '22023';
  end if;
  if v_seq is null then
    select pc.seq, pc.hash into v_seq, v_hash
      from ledger.punto_control pc where pc.tenant_id = p_tenant order by pc.seq desc limit 1;
  end if;
  if v_seq is null then
    v_seq := 0;
    v_hash := ledger.genesis(p_tenant);
  end if;
  insert into ledger.cabecera_externa (tenant_id, seq, hash, destino) values (p_tenant, v_seq, v_hash, p_destino)
    on conflict do nothing;
  return jsonb_build_object('tenant_id', p_tenant, 'seq', v_seq, 'hash', encode(v_hash, 'hex'));
end
$$;

-- Respaldo de un punto de control: una cabecera aportada desde fuera (fuerte), o una cabecera de
-- la propia base registrada ANTES de crear el punto (débil, porque ambas viven en la misma base).
create function ledger.respaldo_punto_control(p_tenant uuid, p_seq bigint, p_hash bytea, p_creado timestamptz, p_externas jsonb)
returns text
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select case
    when exists (select 1 from jsonb_array_elements(coalesce(p_externas, '[]'::jsonb)) j
                  where (j.value ->> 'seq')::bigint = p_seq and decode(j.value ->> 'hash', 'hex') = p_hash)
      then 'cabecera_externa_aportada'
    when exists (select 1 from ledger.cabecera_externa ce
                  where ce.tenant_id = p_tenant and ce.seq = p_seq and ce.hash = p_hash and ce.registrada_en <= p_creado)
      then 'cabecera_en_la_base'
    else 'ninguna' end
$$;

-- Anota una discrepancia en la lista, con tope de 50 entradas.
create function ledger.anotar(p_lista jsonb, p_seq bigint, p_motivo text, p_extra jsonb default '{}'::jsonb) returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select case when jsonb_array_length(p_lista) >= 50 then p_lista
              else p_lista || (jsonb_build_object('seq', p_seq, 'motivo', p_motivo) || p_extra) end
$$;

-- Recalcula la cadena desde cero y la contrasta con lotes, puntos de control y cabeceras.
-- p_externas es una lista [{"seq": n, "hash": "hex"}] guardada fuera de la base, que es la
-- comparación que importa cuando quien manipula tiene acceso de propietario. Todo se acota al
-- mayor seq visible al empezar, de modo que una carga concurrente no produce falsas discrepancias.
create function ledger.verificar_cadena(p_tenant uuid, p_externas jsonb default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ini timestamptz := clock_timestamp();
  v_tope bigint;
  v_min bigint;
  e record;
  l record;
  cp ledger.punto_control%rowtype;
  x record;
  c ledger.campos_evento;
  v_esp bigint := 1;
  v_prev bytea := ledger.genesis(p_tenant);
  v_raiz_ant bytea := ledger.genesis(p_tenant);
  v_ult_lote bigint := 0;
  v_n bigint := 0;
  v_ult_seq bigint := 0;
  v_ult_hash bytea := ledger.genesis(p_tenant);
  v_disc jsonb := '[]'::jsonb;
  v_ndisc int := 0;
  v_primera jsonb := null;
  v_hojas bytea[];
  v_lotes int := 0;
  v_cab int := 0;
  v_cab_nv int := 0;
  v_hash_ext bytea;
  v_alertas jsonb;
  v_motivo text;
  v_respaldo text := null;
  v_floor bigint;
  v_maxext bigint;
begin
  -- Entradas externas mal formadas se rechazan: un fichero truncado no puede contar como bueno.
  if p_externas is not null then
    if jsonb_typeof(p_externas) <> 'array' then
      raise exception 'Las cabeceras externas deben ser una lista' using errcode = '22023';
    end if;
    for x in select j.value from jsonb_array_elements(p_externas) j loop
      if jsonb_typeof(x.value) <> 'object' or jsonb_typeof(x.value -> 'seq') is distinct from 'number'
         or (x.value ->> 'seq') !~ '^[0-9]{1,18}$' or jsonb_typeof(x.value -> 'hash') is distinct from 'string'
         or (x.value ->> 'hash') !~ '^[0-9a-f]{64}$' then
        raise exception 'Cabecera externa mal formada: se necesitan seq y hash de 64 hexadecimales' using errcode = '22023';
      end if;
    end loop;
  end if;

  select coalesce(max(ev.seq), 0), min(ev.seq) into v_tope, v_min from ledger.evento ev where ev.tenant_id = p_tenant;

  -- Con eventos retirados, la verificación arranca en el punto de control anterior al primero.
  if v_min is not null and v_min > 1 then
    select * into cp from ledger.punto_control pc where pc.tenant_id = p_tenant and pc.seq = v_min - 1;
    if not found then
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, v_min, 'inicio_sin_punto_de_control');
      v_primera := jsonb_build_object('seq', v_min, 'motivo', 'inicio_sin_punto_de_control');
    else
      v_prev := cp.hash;
      v_raiz_ant := cp.raiz_lote;
      v_ult_lote := cp.seq;
      -- Retirar el principio con un punto de control propio es indistinguible de borrar el
      -- principio, salvo que una cabecera publicada antes respalde ese punto.
      v_respaldo := ledger.respaldo_punto_control(p_tenant, cp.seq, cp.hash, cp.creado_en, p_externas);
      if v_respaldo = 'ninguna' then
        v_ndisc := v_ndisc + 1;
        v_disc := ledger.anotar(v_disc, cp.seq, 'punto_de_control_sin_cabecera_publicada');
        v_primera := coalesce(v_primera, jsonb_build_object('seq', cp.seq, 'motivo', 'punto_de_control_sin_cabecera_publicada'));
      end if;
    end if;
    v_floor := v_min - 1;
    v_esp := v_min;
  elsif v_min is null then
    select * into cp from ledger.punto_control pc where pc.tenant_id = p_tenant order by pc.seq desc limit 1;
    if found then
      v_ult_hash := cp.hash;
      v_ult_seq := cp.seq;
      v_floor := cp.seq;
      -- Si se retiró todo el libro, el punto de control necesita el mismo respaldo.
      v_respaldo := ledger.respaldo_punto_control(p_tenant, cp.seq, cp.hash, cp.creado_en, p_externas);
      if v_respaldo = 'ninguna' then
        v_ndisc := v_ndisc + 1;
        v_disc := ledger.anotar(v_disc, cp.seq, 'punto_de_control_sin_cabecera_publicada');
        v_primera := coalesce(v_primera, jsonb_build_object('seq', cp.seq, 'motivo', 'punto_de_control_sin_cabecera_publicada'));
      end if;
    end if;
  end if;

  for e in select * from ledger.evento ev where ev.tenant_id = p_tenant and ev.seq <= v_tope order by ev.seq loop
    v_n := v_n + 1;
    if e.seq <> v_esp then
      v_motivo := 'hueco_o_repeticion_de_secuencia';
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, e.seq, v_motivo, jsonb_build_object('esperada', v_esp));
      v_primera := coalesce(v_primera, jsonb_build_object('seq', e.seq, 'motivo', v_motivo));
      v_esp := e.seq;
    end if;
    if e.prev_hash <> v_prev then
      v_motivo := 'enlace_con_el_anterior_roto';
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, e.seq, v_motivo);
      v_primera := coalesce(v_primera, jsonb_build_object('seq', e.seq, 'motivo', v_motivo));
    end if;
    if e.hash <> ledger.hash_evento(e.tenant_id, e.seq, e.prev_hash, e.t_received, e.registrado_por,
                                    e.trabajador_estado, e.estado_cadena_dispositivo, e.firma, e.firma_alg,
                                    e.firma_verificada, e.contenido) then
      v_motivo := 'hash_no_coincide';
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, e.seq, v_motivo);
      v_primera := coalesce(v_primera, jsonb_build_object('seq', e.seq, 'motivo', v_motivo));
    end if;
    if e.hash_dispositivo <> ledger.hash_dispositivo(e.contenido) then
      v_motivo := 'hash_dispositivo_no_coincide';
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, e.seq, v_motivo);
      v_primera := coalesce(v_primera, jsonb_build_object('seq', e.seq, 'motivo', v_motivo));
    end if;
    -- Las columnas de consulta deben coincidir con el contenido que el hash cubre.
    begin
      c := ledger.extraer(e.contenido);
      if (c.event_id, c.origen, c.device_id, c.device_seq, c.device_prev_hash, c.worker_ref, c.zona_id,
          c.event_type, c.schema_version, c.t_wall, c.t_mono, c.boot_id, c.time_quality_declarado, c.metodo_declarado,
          c.g_level_declarado, c.attestation_declarado, c.corrige_event_id)
         is distinct from
         (e.event_id, e.origen, e.device_id, e.device_seq, e.device_prev_hash, e.worker_ref, e.zona_id,
          e.event_type, e.schema_version, e.t_wall, e.t_mono, e.boot_id, e.time_quality_declarado, e.metodo_declarado,
          e.g_level_declarado, e.attestation_declarado, e.corrige_event_id) then
        raise exception 'columnas distintas del contenido';
      end if;
    exception when others then
      v_motivo := 'columnas_distintas_del_contenido';
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, e.seq, v_motivo);
      v_primera := coalesce(v_primera, jsonb_build_object('seq', e.seq, 'motivo', v_motivo));
    end;
    v_prev := e.hash;
    v_ult_seq := e.seq;
    v_ult_hash := e.hash;
    v_esp := e.seq + 1;
  end loop;

  -- Cada evento debe tener su clave de unicidad, y viceversa, con los mismos datos.
  if (select count(*) from ledger.evento_clave k where k.tenant_id = p_tenant and k.seq <= v_tope
                                                   and k.seq >= coalesce(v_min, 1)) <> v_n
     or exists (select 1 from ledger.evento_clave k join ledger.evento ev
                  on ev.tenant_id = k.tenant_id and ev.event_id = k.event_id
                 where k.tenant_id = p_tenant and ev.seq <= v_tope
                   and (k.seq, k.t_received, k.device_id, k.device_seq, k.hash_dispositivo)
                       is distinct from (ev.seq, ev.t_received, ev.device_id, ev.device_seq, ev.hash_dispositivo)) then
    v_ndisc := v_ndisc + 1;
    v_disc := ledger.anotar(v_disc, null, 'claves_y_eventos_no_coinciden');
    v_primera := coalesce(v_primera, jsonb_build_object('seq', null, 'motivo', 'claves_y_eventos_no_coinciden'));
  end if;

  -- Los puntos de control que aún tienen su evento deben coincidir con él.
  for x in select pc.seq, pc.hash from ledger.punto_control pc
            join ledger.evento ev on ev.tenant_id = pc.tenant_id and ev.seq = pc.seq
           where pc.tenant_id = p_tenant and ev.hash <> pc.hash loop
    v_ndisc := v_ndisc + 1;
    v_disc := ledger.anotar(v_disc, x.seq, 'punto_de_control_no_coincide');
    v_primera := coalesce(v_primera, jsonb_build_object('seq', x.seq, 'motivo', 'punto_de_control_no_coincide'));
  end loop;

  -- Lotes: rangos contiguos, enlace con el anterior y raíz recalculada.
  for l in select * from ledger.lote lo
            where lo.tenant_id = p_tenant and lo.seq_hasta <= v_tope and lo.seq_hasta > v_ult_lote
            order by lo.seq_hasta loop
    v_lotes := v_lotes + 1;
    select array_agg(ev.hash order by ev.seq) into v_hojas
      from ledger.evento ev where ev.tenant_id = p_tenant and ev.seq between l.seq_desde and l.seq_hasta;
    if l.seq_desde <> v_ult_lote + 1 or l.raiz_anterior <> v_raiz_ant
       or coalesce(array_length(v_hojas, 1), 0) <> l.n_eventos
       or l.raiz is distinct from (case when v_hojas is null then null else ledger.raiz_merkle(v_hojas) end) then
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, l.seq_hasta, 'lote_no_coincide');
      v_primera := coalesce(v_primera, jsonb_build_object('seq', l.seq_hasta, 'motivo', 'lote_no_coincide'));
    end if;
    v_raiz_ant := l.raiz;
    v_ult_lote := l.seq_hasta;
  end loop;

  -- Cabeceras publicadas, las de la tabla y las que se aportan desde fuera. Una cabecera
  -- anterior al primer evento conservado solo se puede contrastar con un punto de control.
  for x in
    select ce.seq, ce.hash from ledger.cabecera_externa ce where ce.tenant_id = p_tenant
    union all
    select (j.value ->> 'seq')::bigint, decode(j.value ->> 'hash', 'hex')
      from jsonb_array_elements(coalesce(p_externas, '[]'::jsonb)) j
  loop
    if x.seq = 0 then
      v_hash_ext := ledger.genesis(p_tenant);
    elsif v_min is not null and x.seq < v_min then
      select pc.hash into v_hash_ext from ledger.punto_control pc where pc.tenant_id = p_tenant and pc.seq = x.seq;
      if v_hash_ext is null then
        v_cab_nv := v_cab_nv + 1;
        continue;
      end if;
    else
      select ev.hash into v_hash_ext from ledger.evento ev where ev.tenant_id = p_tenant and ev.seq = x.seq;
    end if;
    v_cab := v_cab + 1;
    if v_hash_ext is null then
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, x.seq, 'cola_truncada_o_evento_ausente_frente_a_cabecera');
      v_primera := coalesce(v_primera, jsonb_build_object('seq', x.seq, 'motivo', 'cola_truncada_o_evento_ausente_frente_a_cabecera'));
    elsif v_hash_ext <> x.hash then
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, x.seq, 'hash_distinto_de_la_cabecera_externa');
      v_primera := coalesce(v_primera, jsonb_build_object('seq', x.seq, 'motivo', 'hash_distinto_de_la_cabecera_externa'));
    end if;
  end loop;

  -- Si se aportan cabeceras desde fuera y ninguna se puede contrastar con lo que hay en la base
  -- (todas son anteriores al primer punto conservado), el libro pudo ser sustituido entero con un
  -- punto de control inventado, y la verificación no puede darse por buena. La cabecera más
  -- reciente que se publica fuera siempre llega, como mínimo, hasta el punto de control.
  if p_externas is not null and jsonb_array_length(p_externas) > 0 and v_floor is not null then
    select max((j.value ->> 'seq')::bigint) into v_maxext from jsonb_array_elements(p_externas) j;
    if v_maxext < v_floor then
      v_ndisc := v_ndisc + 1;
      v_disc := ledger.anotar(v_disc, v_maxext, 'cabeceras_externas_no_contrastables');
      v_primera := coalesce(v_primera, jsonb_build_object('seq', v_maxext, 'motivo', 'cabeceras_externas_no_contrastables'));
    end if;
  end if;

  -- Cadenas de dispositivo: huecos y enlaces rotos. No invalidan el libro (un evento sin red
  -- puede perderse o tardar), pero se informan.
  select coalesce(jsonb_agg(a), '[]'::jsonb) into v_alertas from (
    select jsonb_build_object('device_id', d.device_id, 'tipo', d.tipo, 'device_seq', d.device_seq) as a
      from (
        select ev.device_id, ev.device_seq,
               case when lag(ev.device_seq) over w = ev.device_seq then 'bifurcacion'
                    when lag(ev.device_seq) over w is null and ev.device_seq > 1 then 'hueco_al_inicio'
                    when lag(ev.device_seq) over w is not null and ev.device_seq <> lag(ev.device_seq) over w + 1 then 'hueco'
                    when lag(ev.device_seq) over w is not null
                         and not exists (select 1 from ledger.evento p
                                          where p.tenant_id = ev.tenant_id and p.device_id = ev.device_id
                                            and p.device_seq = ev.device_seq - 1
                                            and encode(p.hash_dispositivo, 'hex') = ev.device_prev_hash) then 'enlace_roto'
                    when ev.device_seq = 1 and ev.device_prev_hash <> repeat('0', 64) then 'enlace_roto'
               end as tipo
          from ledger.evento ev where ev.tenant_id = p_tenant and ev.origen = 'aparato' and ev.seq <= v_tope
        window w as (partition by ev.device_id order by ev.device_seq, ev.seq)
      ) d where d.tipo is not null limit 200) q;

  return jsonb_build_object(
    'ok', v_ndisc = 0, 'n_eventos', v_n, 'ultima_seq', v_ult_seq, 'ultimo_hash', encode(v_ult_hash, 'hex'),
    'discrepancias', v_ndisc, 'primera_discrepancia', v_primera, 'detalle', v_disc,
    'alertas_dispositivo', v_alertas, 'lotes_verificados', v_lotes, 'cabeceras_verificadas', v_cab,
    'cabeceras_no_verificables', v_cab_nv, 'inicio_respaldado_por', v_respaldo,
    'duracion_ms', round(extract(epoch from clock_timestamp() - v_ini) * 1000));
end
$$;

-- Recalcula la cadena de auditoría de administración de un tenant.
create function ledger.verificar_auditoria(p_tenant uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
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

-- Verificación para el administrador del cliente, con segundo factor. Es un cálculo caro, de
-- modo que se reutiliza el resultado de la última hora. La verificación periódica es un trabajo
-- programado de la subetapa 1.8.
create function ledger.verificar_mi_cadena() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_prev record;
  v_res jsonb;
  v_t timestamptz := clock_timestamp();
begin
  if not app.soy_admin_con_mfa() or v_tenant is null then
    raise exception 'Solo un administrador con segundo factor verifica la cadena' using errcode = '42501';
  end if;
  select vv.resultado, vv.calculada_en into v_prev from ledger.verificacion vv
   where vv.tenant_id = v_tenant order by vv.calculada_en desc limit 1;
  if found and v_prev.calculada_en > v_t - interval '1 hour' then
    return v_prev.resultado || jsonb_build_object('de_cache', true, 'calculada_en', v_prev.calculada_en);
  end if;
  v_res := ledger.verificar_cadena(v_tenant);
  insert into ledger.verificacion (tenant_id, calculada_en, solicitada_por, resultado)
  values (v_tenant, v_t, auth.uid(), v_res);
  return v_res || jsonb_build_object('de_cache', false, 'calculada_en', v_t);
end
$$;

-- ---------------------------------------------------------------------------
-- Permisos de ejecución: tres funciones para la API y nada más.
-- ---------------------------------------------------------------------------

revoke all on all functions in schema ledger from public, anon, authenticated, service_role;
grant execute on function ledger.ingerir_evento(text, bytea, text) to authenticated;
grant execute on function ledger.leer_eventos(bigint, int) to authenticated;
grant execute on function ledger.verificar_mi_cadena() to authenticated;
