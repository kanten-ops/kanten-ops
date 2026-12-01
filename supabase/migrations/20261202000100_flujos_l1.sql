-- Subetapa 1.5a: flujos de L1 en la base de datos (sin cliente ni pantallas).
-- Fuentes: docs/PLAN_FASE_1.md (sección 6, subetapa 1.5), docs/descubrimiento/1_5_flujos_l1.md,
-- D-030, D-036, D-043, D-057, D-059, D-070, D-071 y D-072, y el plan de pruebas de L1
-- (L1-F-01 a F-06, F-09 a F-13, F-15, F-18, F-20, F-21, F-33, S-31, S-33).
--
-- Reglas que esta migración impone:
--  1. Dos esquemas nuevos: l1 (política de presencia, jornada, correcciones, pases y alertas) y
--     l4 (cuadrantes, ofertas e intercambios, y libro de ausencias). Toda tabla lleva tenant_id,
--     RLS y políticas solo de lectura. Toda escritura pasa por funciones SECURITY DEFINER con
--     search_path = pg_catalog, pg_temp, sin EXECUTE para PUBLIC.
--  2. El libro de presencia (ledger) no cambia: ni su fórmula ni sus funciones. Las salidas
--     automáticas y las correcciones aprobadas entran por ledger.ingerir como eventos de origen
--     servidor, y la corrección referencia el original con corrige_event_id sin modificarlo.
--  3. La política vive en tres niveles como versiones de solo inserción. La vigente en una fecha
--     es la última con valid_from anterior o igual. Los suelos de plataforma se comprueban al
--     publicar (rechazo) y al resolver (se impone el suelo vigente).
--  4. Los rechazos se registran en core.registro_seguridad con ledger.registrar_rechazo.
--  5. El libro de ausencias es una cadena SHA-256 propia por cliente (D-057), con génesis distinta
--     de la del libro de presencia, y el saldo es la suma de sus apuntes.
--  6. Correcciones de la revisión de seguridad de la 1.5a (D-073), hechas en su sitio porque la
--     migración no se ha aplicado en ningún proyecto alojado: los tipos reservados del libro solo
--     cuentan si los generó el servidor (A1), un temporal solo nace de un pase (M1), las partes de
--     una oferta se comparan por cuenta (M2), y los demás puntos que D-073 enumera.

create schema l1;
create schema l4;
revoke all on schema l1, l4 from public;
grant usage on schema l1, l4 to authenticated;

-- Contexto de una petición de la API: cliente y rol del claim, confirmados contra la tabla de roles.
create type l1.sesion as (tenant uuid, rol core.rol, usuario uuid, sedes uuid[], mfa boolean, actor uuid);

-- Un tramo de jornada derivado del libro.
create type l1.tramo as (
  entrada_event_id uuid, salida_event_id uuid, inicio timestamptz, fin timestamptz, duracion_s bigint,
  estado text, computa boolean, salida_tipo text, marcas text[], politica jsonb);

-- Un evento del libro tal como cuenta para la jornada, tras aplicar las correcciones aprobadas.
create type l1.ev_efectivo as (event_id uuid, seq bigint, t timestamptz, clase text, automatica boolean,
                               corregido boolean, marcas text[]);

-- ===========================================================================================
-- Tablas de l1
-- ===========================================================================================

-- Versiones de política en tres niveles. La plataforma no tiene cliente. Solo inserción: una
-- versión nueva sustituye a la anterior desde su valid_from, y ninguna fila cambia.
create table l1.politica_version (
  id uuid primary key default gen_random_uuid(),
  nivel text not null check (nivel in ('plataforma', 'tenant', 'sede')),
  tenant_id uuid references core.tenant (id) on delete restrict,
  sede_id uuid,
  plantilla text not null check (plantilla ~ '^[a-z][a-z0-9_]{1,63}$'),
  version int not null check (version >= 1),
  basada_en uuid references l1.politica_version (id) on delete restrict,
  valid_from timestamptz not null,
  documento jsonb not null,
  esquema text not null check (esquema ~ '^[a-z_]+-v[0-9]+$'),
  hash bytea not null check (octet_length(hash) = 32),
  autor uuid,
  creada_en timestamptz not null default clock_timestamp(),
  check ((nivel = 'plataforma') = (tenant_id is null)),
  check ((nivel = 'sede') = (sede_id is not null)),
  check ((nivel = 'plataforma') = (basada_en is null)),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict
);
create unique index politica_version_unica on l1.politica_version
  (nivel, coalesce(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid),
   coalesce(sede_id, '00000000-0000-0000-0000-000000000000'::uuid),
   (case when nivel = 'plataforma' then plantilla else '' end), version);
create index on l1.politica_version (tenant_id, nivel, sede_id, valid_from);

-- Respuesta de un toque a una salida que se desvía de lo previsto (D-043). Se guarda aparte del
-- libro, enlazada por event_id, y se puede dar después de la salida. Una sola por salida.
create table l1.respuesta_salida (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid,
  respuesta text not null check (respuesta in ('vuelvo', 'no_vuelvo')),
  categoria text check (categoria ~ '^[a-z][a-z0-9_.]{1,63}$'),
  respondida_por uuid,
  respondida_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, event_id)
);

-- Alertas para el supervisor. Una sola por tipo y referencia: repetir la revisión no duplica.
create table l1.alerta (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  sede_id uuid,
  worker_ref uuid,
  tipo text not null check (tipo in ('jornada_abierta', 'eventualidad_sin_regreso', 'evento_fuera_de_pase',
                                     'registro_corto', 'ausencia_choca_turno', 'evento_reservado_ignorado')),
  ref uuid not null,
  detalle jsonb not null default '{}'::jsonb,
  creada_en timestamptz not null default clock_timestamp(),
  unique (tenant_id, tipo, ref)
);
create index on l1.alerta (tenant_id, sede_id, creada_en);

-- Corrección por adición: la propuesta y la decisión son filas distintas y ninguna se modifica.
-- Estados: propuesta (sin decisión), aprobada o rechazada.
create table l1.correccion (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null,
  sede_id uuid,
  tipo text not null check (tipo in ('anadir_entrada', 'anadir_salida', 'cambiar_hora', 'anular')),
  event_ref uuid,
  nueva_hora timestamptz,
  motivo text not null check (motivo in ('olvido', 'error_hora', 'fallo_dispositivo', 'sin_red', 'salida_automatica', 'otro')),
  propuesta_por uuid not null,
  propuesta_en timestamptz not null default clock_timestamp(),
  check (tipo not in ('cambiar_hora', 'anular') or event_ref is not null),
  check ((tipo = 'anular') = (nueva_hora is null)),
  unique (tenant_id, id)
);
create index on l1.correccion (tenant_id, worker_ref);

create table l1.correccion_decision (
  correccion_id uuid primary key,
  tenant_id uuid not null,
  decision text not null check (decision in ('aprobada', 'rechazada')),
  motivo text not null check (motivo ~ '^[a-z][a-z0-9_]{1,39}$'),
  decidida_por uuid not null,
  decidida_en timestamptz not null default clock_timestamp(),
  evento_corrector uuid,
  check ((decision = 'aprobada') = (evento_corrector is not null)),
  foreign key (tenant_id, correccion_id) references l1.correccion (tenant_id, id) on delete restrict
);
create index on l1.correccion_decision (tenant_id, evento_corrector);

-- Pase temporal de 1 a 24 horas. El autorizante queda aquí, seudonimizado, y en la auditoría.
create table l1.pase_temporal (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  trabajador_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid not null,
  inicio timestamptz not null,
  fin timestamptz not null,
  motivo text not null check (motivo in ('suplencia_urgente', 'refuerzo', 'otro')),
  autorizado_por uuid not null,
  autorizado_en timestamptz not null default clock_timestamp(),
  hash bytea not null check (octet_length(hash) = 32),
  check (fin >= inicio + interval '1 hour' and fin <= inicio + interval '24 hours'),
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete restrict,
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on l1.pase_temporal (tenant_id, worker_ref);

-- ===========================================================================================
-- Tablas de l4
-- ===========================================================================================

create table l4.cuadrante (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  sede_id uuid not null,
  desde date not null,
  hasta date not null,
  creado_por uuid not null,
  creado_en timestamptz not null default clock_timestamp(),
  check (hasta >= desde and hasta <= desde + 62),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);

-- Borrador: lo único que se edita, y solo por funciones. No llega a la persona.
create table l4.celda_borrador (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  cuadrante_id uuid not null,
  sede_id uuid not null,
  worker_ref uuid not null,
  inicio timestamptz not null,
  fin timestamptz not null,
  creada_por uuid not null,
  creada_en timestamptz not null default clock_timestamp(),
  check (fin > inicio and fin <= inicio + interval '24 hours'),
  foreign key (tenant_id, cuadrante_id) references l4.cuadrante (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);

-- Publicación: versión numerada con hash encadenado por cuadrante, calculado en el servidor.
create table l4.cuadrante_version (
  tenant_id uuid not null,
  cuadrante_id uuid not null,
  numero int not null check (numero >= 1),
  origen text not null check (origen in ('publicacion', 'oferta', 'intercambio')),
  publicada_por uuid,
  publicada_en timestamptz not null,
  n_turnos int not null check (n_turnos >= 0),
  prev_hash bytea not null check (octet_length(prev_hash) = 32),
  hash bytea not null check (octet_length(hash) = 32),
  primary key (tenant_id, cuadrante_id, numero),
  foreign key (tenant_id, cuadrante_id) references l4.cuadrante (tenant_id, id) on delete restrict
);

-- Turnos publicados. Solo existen después de publicar. turno_ref conserva la identidad del
-- turno entre versiones.
create table l4.turno_asignado (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  cuadrante_id uuid not null,
  numero int not null,
  sede_id uuid not null,
  turno_ref uuid not null,
  worker_ref uuid not null,
  inicio timestamptz not null,
  fin timestamptz not null,
  check (fin > inicio),
  foreign key (tenant_id, cuadrante_id, numero) references l4.cuadrante_version (tenant_id, cuadrante_id, numero) on delete restrict,
  unique (tenant_id, cuadrante_id, numero, turno_ref)
);
create index on l4.turno_asignado (tenant_id, worker_ref, inicio);

-- Ofertas (cesión de un turno propio) e intercambios (permuta de dos turnos).
create table l4.oferta (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  sede_id uuid not null,
  cuadrante_id uuid not null,
  turno_ref uuid not null,
  ofrece uuid not null,
  tipo text not null check (tipo in ('cesion', 'intercambio')),
  contraparte uuid,
  turno_contraparte uuid,
  creada_por uuid not null,
  creada_en timestamptz not null default clock_timestamp(),
  check ((tipo = 'intercambio') = (turno_contraparte is not null)),
  check (tipo <> 'intercambio' or contraparte is not null),
  unique (tenant_id, id)
);

create table l4.oferta_estado (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  oferta_id uuid not null,
  sede_id uuid not null,
  estado text not null check (estado in ('aceptada', 'no_valida', 'aprobada', 'rechazada')),
  acepta uuid,
  por uuid not null,
  en timestamptz not null default clock_timestamp(),
  comprobacion jsonb,
  foreign key (tenant_id, oferta_id) references l4.oferta (tenant_id, id) on delete restrict
);
create unique index oferta_una_aceptacion on l4.oferta_estado (oferta_id) where estado = 'aceptada';
create unique index oferta_un_final on l4.oferta_estado (oferta_id) where estado in ('aprobada', 'rechazada');

-- Ausencias. Clases: solicitada (consume saldo y necesita aprobación de otra persona),
-- indisponibilidad (declarada, no consume saldo) y registrada (baja o ausencia justificada que
-- registra el administrador, sin saldo). Categorías neutras, sin diagnóstico (D-057).
create table l4.ausencia (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null,
  sede_id uuid,
  clase text not null check (clase in ('solicitada', 'indisponibilidad', 'registrada')),
  categoria text not null check (categoria in ('vacaciones', 'permiso_retribuido', 'asuntos_propios',
                                               'ausencia_justificada', 'baja', 'no_disponible')),
  desde date not null,
  hasta date not null,
  dias numeric(6, 2) not null check (dias >= 0),
  creada_por uuid not null,
  creada_en timestamptz not null default clock_timestamp(),
  check (hasta >= desde and hasta <= desde + 366),
  check ((clase = 'indisponibilidad') = (categoria = 'no_disponible')),
  check (clase <> 'registrada' or categoria in ('baja', 'ausencia_justificada')),
  unique (tenant_id, id)
);
create index on l4.ausencia (tenant_id, worker_ref, desde);

create table l4.ausencia_estado (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  ausencia_id uuid not null,
  sede_id uuid,
  worker_ref uuid not null,
  estado text not null check (estado in ('declarada', 'aprobada', 'rechazada', 'cancelada')),
  por uuid not null,
  en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, ausencia_id) references l4.ausencia (tenant_id, id) on delete restrict
);
create unique index ausencia_una_resolucion on l4.ausencia_estado (ausencia_id) where estado in ('declarada', 'aprobada', 'rechazada');
create unique index ausencia_una_cancelacion on l4.ausencia_estado (ausencia_id) where estado = 'cancelada';

-- Libro de ausencias: cadena SHA-256 propia por cliente, de solo inserción.
create table l4.ausencia_apunte (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq bigint not null check (seq >= 1),
  registrado_en timestamptz not null,
  worker_ref uuid not null,
  sede_id uuid,
  tipo text not null check (tipo in ('devengo', 'ajuste', 'reserva', 'reversion', 'indisponibilidad', 'registro')),
  categoria text not null,
  cantidad numeric(7, 2) not null,
  ausencia_id uuid,
  actor uuid,
  prev_hash bytea not null check (octet_length(prev_hash) = 32),
  hash bytea not null check (octet_length(hash) = 32),
  primary key (tenant_id, seq)
);
create index on l4.ausencia_apunte (tenant_id, worker_ref, categoria);

-- Adjunto de una ausencia: dato de salud reforzado. Fuera de la cadena, borrable, sin contenido:
-- solo la huella y la referencia del objeto cifrado, con fecha de retención.
create table l4.ausencia_adjunto (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  ausencia_id uuid not null,
  worker_ref uuid not null,
  huella bytea not null check (octet_length(huella) = 32),
  -- M10: la referencia va bajo el prefijo del cliente, sin subir de carpeta ni ruta absoluta.
  objeto text not null check (objeto ~ '^[A-Za-z0-9_./-]{1,200}$' and left(objeto, 37) = tenant_id::text || '/'
                              and position('..' in objeto) = 0 and position('//' in objeto) = 0),
  clase_dato text not null default 'salud' check (clase_dato = 'salud'),
  retener_hasta date not null,
  subido_por uuid not null,
  subido_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, ausencia_id) references l4.ausencia (tenant_id, id) on delete restrict
);

-- Sal por cliente para el identificador de la salida automática (D-073). Sin ella el identificador
-- sería predecible y quien conociera la entrada podría adelantarse con un evento de aparato del
-- mismo identificador: no contaría para la jornada (A1), pero el libro rechazaría después el del
-- servidor por repetido y la jornada no se cerraría. Vive en secure, sin políticas: ningún rol de
-- la API llega a ella.
create table secure.sal_eventos_servidor (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  sal bytea not null check (octet_length(sal) = 32),
  creada_en timestamptz not null default now()
);
alter table secure.sal_eventos_servidor enable row level security;
revoke all on secure.sal_eventos_servidor from public, anon, authenticated, service_role;

-- ===========================================================================================
-- Inmutabilidad: solo inserción en todo salvo el borrador del cuadrante y los adjuntos
-- ===========================================================================================

do $$
declare t text;
begin
  foreach t in array array['l1.politica_version', 'l1.respuesta_salida', 'l1.alerta', 'l1.correccion',
                           'l1.correccion_decision', 'l1.pase_temporal', 'l4.cuadrante', 'l4.cuadrante_version',
                           'l4.turno_asignado', 'l4.oferta', 'l4.oferta_estado', 'l4.ausencia', 'l4.ausencia_estado',
                           'l4.ausencia_apunte'] loop
    execute format('create trigger solo_insercion_fila before update or delete on %s
                    for each row execute function ledger.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on %s
                    for each statement execute function ledger.rechazar_modificacion()', t);
  end loop;
end $$;

-- ===========================================================================================
-- Auxiliares comunes
-- ===========================================================================================

create function l1.sesion() returns l1.sesion
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion;
  v_sedes uuid[];
begin
  s.tenant := app.current_tenant_id();
  s.rol := app.current_rol();
  s.usuario := auth.uid();
  if s.tenant is null or s.rol is null or s.rol = 'superadmin' or s.usuario is null then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  -- El claim dura lo que el token: el rol se confirma contra la tabla, como en el libro.
  select r.sedes into v_sedes from core.rol_usuario r
   where r.user_id = s.usuario and r.tenant_id = s.tenant and r.rol = s.rol;
  if not found then
    raise exception 'El rol del usuario ya no está vigente' using errcode = '42501';
  end if;
  s.sedes := coalesce(v_sedes, '{}');
  s.mfa := app.tiene_mfa();
  s.actor := ledger.seudonimo_autor(s.tenant, s.usuario);
  return s;
end
$$;

-- Trabajador del cliente dentro del ámbito de quien actúa. El operario solo actúa sobre sí
-- mismo, el supervisor sobre sus sedes, el dispatcher solo lee y el administrador escribe con
-- segundo factor.
create function l1.trabajador(s l1.sesion, p_worker_ref uuid, p_escribe boolean) returns core.trabajador
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
begin
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  if s.rol = 'operario' and w.user_id is distinct from s.usuario then
    raise exception 'Un operario solo actúa sobre sí mismo' using errcode = '42501';
  elsif s.rol = 'supervisor' and not coalesce(w.sede_id = any (s.sedes), false) then
    raise exception 'El trabajador está fuera del ámbito del supervisor' using errcode = '42501';
  elsif s.rol = 'dispatcher' and p_escribe then
    raise exception 'El dispatcher solo lee' using errcode = '42501';
  elsif s.rol = 'admin_tenant' and p_escribe and not s.mfa then
    raise exception 'El administrador necesita segundo factor' using errcode = '42501';
  end if;
  return w;
end
$$;

-- Sede del cliente sobre la que planifica quien actúa: supervisor de esa sede o administrador
-- con segundo factor.
create function l4.exigir_sede(s l1.sesion, p_sede uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if not ((s.rol = 'supervisor' and p_sede = any (s.sedes)) or (s.rol = 'admin_tenant' and s.mfa)) then
    raise exception 'Solo el supervisor de la sede o el administrador con segundo factor' using errcode = '42501';
  end if;
end
$$;

-- Rechazo con motivo, registrado en el registro existente (punto 7 del encargo).
create function l1.rechazo(p_tenant uuid, p_tipo text, p_detalle jsonb, p_actor uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform ledger.registrar_rechazo(p_tenant, p_tipo, p_detalle, p_actor);
  return jsonb_build_object('estado', 'rechazado', 'motivo', p_motivo);
end
$$;

create function l1.asegurar_sal(p_tenant uuid) returns void
language sql security definer set search_path = pg_catalog, pg_temp
as $$
  insert into secure.sal_eventos_servidor (tenant_id, sal)
  values (p_tenant, sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')))
  on conflict (tenant_id) do nothing
$$;

-- Identificador de la salida automática que cierra una entrada: estable (repetir la revisión no
-- duplica) e imposible de calcular sin la sal del cliente. Nulo si el cliente aún no tiene sal.
create function l1.id_cierre(p_tenant uuid, p_entrada uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select substr(encode(sha256(x.sal || convert_to('kanten-cierre:' || p_entrada::text, 'UTF8')), 'hex'), 1, 32)::uuid
    from secure.sal_eventos_servidor x where x.tenant_id = p_tenant
$$;

create function l1.alertar(p_tenant uuid, p_sede uuid, p_worker uuid, p_tipo text, p_ref uuid, p_detalle jsonb)
returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  insert into l1.alerta (tenant_id, sede_id, worker_ref, tipo, ref, detalle)
  values (p_tenant, p_sede, p_worker, p_tipo, p_ref, coalesce(p_detalle, '{}'::jsonb))
  on conflict (tenant_id, tipo, ref) do nothing;
  return found;
end
$$;

-- Evento de origen servidor en el libro (salida automática o corrección aprobada). Sin campos de
-- aparato, con método y nivel declarados por el servidor y la referencia al evento que completa.
create function l1.ingerir_servidor(p_tenant uuid, p_event_id uuid, p_worker uuid, p_tipo text, p_t timestamptz,
                                    p_metodo text, p_corrige uuid, p_actor uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v jsonb;
begin
  v := jsonb_build_object('event_id', p_event_id::text, 'origen', 'servidor', 'worker_ref', p_worker::text,
         'event_type', p_tipo, 'schema_version', 1,
         't_wall', to_char(p_t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
         'declared_time_quality', 'no_anclada', 'declared_metodo', p_metodo, 'declared_g_level', 0);
  if p_corrige is not null then
    v := v || jsonb_build_object('corrige_event_id', p_corrige::text);
  end if;
  return ledger.ingerir(p_tenant, v::text, null, null, false, p_actor);
end
$$;

-- ===========================================================================================
-- 1. Política en tres niveles
-- ===========================================================================================

-- Profundidad de anidamiento sin recursión, por niveles, con tope (L1-S-33).
create function l1.profundidad(p jsonb, p_tope int) returns int
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  v_nivel jsonb[] := array[p];
  v_sig jsonb[];
  x jsonb;
  d int := 0;
  hay boolean;
begin
  loop
    v_sig := '{}';
    hay := false;
    foreach x in array v_nivel loop
      if jsonb_typeof(x) = 'object' then
        hay := true;
        v_sig := v_sig || array(select value from jsonb_each(x));
      elsif jsonb_typeof(x) = 'array' then
        hay := true;
        v_sig := v_sig || array(select value from jsonb_array_elements(x));
      end if;
    end loop;
    if not hay then
      return d;
    end if;
    d := d + 1;
    if d > p_tope then
      return d;
    end if;
    v_nivel := v_sig;
  end loop;
end
$$;

-- Subconjunto de JSON Schema (type, enum, minimum, maximum, minLength, maxLength, pattern,
-- properties, required, additionalProperties, propertyNames, maxProperties, items, minItems,
-- maxItems, uniqueItems). Es la comprobación equivalente a pg_jsonschema que permite el encargo:
-- el mismo esquema guardado se podrá pasar a jsonb_matches_schema si la extensión existe.
-- Devuelve la lista de errores, vacía si el documento es válido.
create function l1.validar_json(p_esq jsonb, p_doc jsonb, p_ruta text default '$') returns text[]
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  e text[] := '{}';
  t text := jsonb_typeof(p_doc);
  v_tipo text;
  k text;
  v jsonb;
begin
  if p_esq is null or p_esq = 'true'::jsonb or p_esq = '{}'::jsonb then
    return e;
  end if;
  if p_esq = 'false'::jsonb then
    return array[p_ruta || ': no_permitido'];
  end if;
  if p_esq ? 'type' then
    v_tipo := p_esq ->> 'type';
    if not coalesce(case v_tipo
                      when 'object' then t = 'object'
                      when 'array' then t = 'array'
                      when 'string' then t = 'string'
                      when 'boolean' then t = 'boolean'
                      when 'number' then t = 'number'
                      when 'integer' then t = 'number' and (p_doc #>> '{}') ~ '^-?[0-9]+$'
                      when 'null' then t = 'null'
                      else false end, false) then
      return array[p_ruta || ': tipo_' || v_tipo];
    end if;
  end if;
  if p_esq ? 'enum' and not exists (select 1 from jsonb_array_elements(p_esq -> 'enum') x where x = p_doc) then
    e := e || (p_ruta || ': enum');
  end if;
  if t = 'number' then
    if p_esq ? 'minimum' and (p_doc #>> '{}')::numeric < (p_esq ->> 'minimum')::numeric then
      e := e || (p_ruta || ': minimum');
    end if;
    if p_esq ? 'maximum' and (p_doc #>> '{}')::numeric > (p_esq ->> 'maximum')::numeric then
      e := e || (p_ruta || ': maximum');
    end if;
  elsif t = 'string' then
    if p_esq ? 'minLength' and char_length(p_doc #>> '{}') < (p_esq ->> 'minLength')::int then
      e := e || (p_ruta || ': minLength');
    end if;
    if p_esq ? 'maxLength' and char_length(p_doc #>> '{}') > (p_esq ->> 'maxLength')::int then
      e := e || (p_ruta || ': maxLength');
    end if;
    if p_esq ? 'pattern' and (p_doc #>> '{}') !~ (p_esq ->> 'pattern') then
      e := e || (p_ruta || ': pattern');
    end if;
  elsif t = 'object' then
    for k in select jsonb_array_elements_text(coalesce(p_esq -> 'required', '[]'::jsonb)) loop
      if not p_doc ? k then
        e := e || (p_ruta || '.' || k || ': requerido');
      end if;
    end loop;
    if p_esq ? 'maxProperties' and (select count(*) from jsonb_object_keys(p_doc)) > (p_esq ->> 'maxProperties')::int then
      e := e || (p_ruta || ': maxProperties');
    end if;
    for k, v in select key, value from jsonb_each(p_doc) loop
      if p_esq ? 'propertyNames' then
        e := e || l1.validar_json(p_esq -> 'propertyNames', to_jsonb(k), p_ruta || '.' || left(k, 40) || '(nombre)');
      end if;
      if coalesce(p_esq -> 'properties' ? k, false) then
        e := e || l1.validar_json(p_esq -> 'properties' -> k, v, p_ruta || '.' || k);
      elsif p_esq ? 'additionalProperties' then
        e := e || l1.validar_json(p_esq -> 'additionalProperties', v, p_ruta || '.' || left(k, 40));
      end if;
      exit when cardinality(e) >= 20;
    end loop;
  elsif t = 'array' then
    if p_esq ? 'minItems' and jsonb_array_length(p_doc) < (p_esq ->> 'minItems')::int then
      e := e || (p_ruta || ': minItems');
    end if;
    if p_esq ? 'maxItems' and jsonb_array_length(p_doc) > (p_esq ->> 'maxItems')::int then
      e := e || (p_ruta || ': maxItems');
    end if;
    if coalesce((p_esq ->> 'uniqueItems')::boolean, false)
       and (select count(distinct x) from jsonb_array_elements(p_doc) x) <> jsonb_array_length(p_doc) then
      e := e || (p_ruta || ': uniqueItems');
    end if;
    if p_esq ? 'items' then
      for v in select x from jsonb_array_elements(p_doc) x loop
        e := e || l1.validar_json(p_esq -> 'items', v, p_ruta || '[]');
        exit when cardinality(e) >= 20;
      end loop;
    end if;
  end if;
  return e[1:20];
end
$$;

-- Esquemas de los documentos, versionados con la migración. Viven en la base.
create function l1.esquema(p_clase text) returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select case p_clase
    when 'politica_plataforma' then $j${
      "type": "object", "required": ["parametros"], "additionalProperties": false,
      "properties": {"parametros": {
        "type": "object", "maxProperties": 128,
        "propertyNames": {"type": "string", "pattern": "^[a-z][a-z0-9_]{1,63}$"},
        "additionalProperties": {
          "type": "object", "required": ["tipo", "valor", "nivel_minimo"], "additionalProperties": false,
          "properties": {
            "tipo": {"enum": ["entero", "booleano", "lista"]},
            "valor": {},
            "min": {"type": "integer"}, "max": {"type": "integer"},
            "permitidos": {"type": "array", "maxItems": 64, "uniqueItems": true,
                           "items": {"type": "string", "pattern": "^[a-z][a-z0-9_.]{1,63}$"}},
            "prohibidos": {"type": "array", "maxItems": 64, "uniqueItems": true,
                           "items": {"type": "string", "pattern": "^[a-z][a-z0-9_.]{1,63}$"}},
            "nivel_minimo": {"enum": ["plataforma", "tenant", "sede"]},
            "marca": {"enum": ["V", "R", "NV"]},
            "fuente": {"type": "string", "maxLength": 200}}}}}}$j$::jsonb
    when 'politica_tenant' then $j${
      "type": "object", "required": ["valores"], "additionalProperties": false,
      "properties": {
        "valores": {"type": "object", "maxProperties": 128,
                    "propertyNames": {"type": "string", "pattern": "^[a-z][a-z0-9_]{1,63}$"}},
        "delegables_sede": {"type": "array", "maxItems": 128, "uniqueItems": true,
                            "items": {"type": "string", "pattern": "^[a-z][a-z0-9_]{1,63}$"}}}}$j$::jsonb
    when 'politica_sede' then $j${
      "type": "object", "required": ["valores"], "additionalProperties": false,
      "properties": {
        "valores": {"type": "object", "maxProperties": 128,
                    "propertyNames": {"type": "string", "pattern": "^[a-z][a-z0-9_]{1,63}$"}}}}$j$::jsonb
  end
$$;

-- ¿Cumple un valor la especificación de su parámetro? Devuelve el motivo o null.
create function l1.valor_cumple(p_spec jsonb, p_val jsonb) returns text
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  n numeric;
begin
  case p_spec ->> 'tipo'
    when 'entero' then
      if jsonb_typeof(p_val) is distinct from 'number' or (p_val #>> '{}') !~ '^-?[0-9]{1,12}$' then
        return 'tipo';
      end if;
      n := (p_val #>> '{}')::numeric;
      if p_spec ? 'min' and n < (p_spec ->> 'min')::numeric then
        return 'por_debajo_del_suelo';
      end if;
      if p_spec ? 'max' and n > (p_spec ->> 'max')::numeric then
        return 'por_encima_del_maximo';
      end if;
    when 'booleano' then
      if jsonb_typeof(p_val) is distinct from 'boolean' then
        return 'tipo';
      end if;
    when 'lista' then
      if jsonb_typeof(p_val) is distinct from 'array' or jsonb_array_length(p_val) > 64
         or exists (select 1 from jsonb_array_elements(p_val) x
                     where jsonb_typeof(x) <> 'string' or (x #>> '{}') !~ '^[a-z][a-z0-9_.]{1,63}$') then
        return 'tipo';
      end if;
      if exists (select 1 from jsonb_array_elements_text(p_val) x
                  where x in (select jsonb_array_elements_text(coalesce(p_spec -> 'prohibidos', '[]'::jsonb)))) then
        return 'valor_prohibido';
      end if;
      if p_spec ? 'permitidos' and exists (select 1 from jsonb_array_elements_text(p_val) x
                  where x not in (select jsonb_array_elements_text(p_spec -> 'permitidos'))) then
        return 'valor_no_permitido';
      end if;
    else
      return 'tipo_desconocido';
  end case;
  return null;
end
$$;

-- Valor que respeta el suelo de plataforma: el fijo de plataforma, el entero dentro de su
-- mínimo y máximo, la lista sin valores prohibidos ni ajenos a los permitidos.
create function l1.aplicar_suelo(p_spec jsonb, p_val jsonb) returns jsonb
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  n numeric;
begin
  if p_spec ->> 'nivel_minimo' = 'plataforma' then
    return p_spec -> 'valor';
  end if;
  case p_spec ->> 'tipo'
    when 'entero' then
      if jsonb_typeof(p_val) is distinct from 'number' or (p_val #>> '{}') !~ '^-?[0-9]{1,12}$' then
        return p_spec -> 'valor';
      end if;
      n := (p_val #>> '{}')::numeric;
      if p_spec ? 'min' then n := greatest(n, (p_spec ->> 'min')::numeric); end if;
      if p_spec ? 'max' then n := least(n, (p_spec ->> 'max')::numeric); end if;
      return to_jsonb(n);
    when 'booleano' then
      if jsonb_typeof(p_val) is distinct from 'boolean' then
        return p_spec -> 'valor';
      end if;
      return p_val;
    when 'lista' then
      if jsonb_typeof(p_val) is distinct from 'array' then
        return p_spec -> 'valor';
      end if;
      return coalesce((select jsonb_agg(x order by o) from jsonb_array_elements(p_val) with ordinality a (x, o)
                        where jsonb_typeof(x) = 'string'
                          and (x #>> '{}') not in (select jsonb_array_elements_text(coalesce(p_spec -> 'prohibidos', '[]'::jsonb)))
                          and (not p_spec ? 'permitidos'
                               or (x #>> '{}') in (select jsonb_array_elements_text(p_spec -> 'permitidos')))), '[]'::jsonb);
    else
      return p_spec -> 'valor';
  end case;
end
$$;

-- Comprobación semántica de los valores de un documento de cliente o de sede.
create function l1.validar_valores(p_param jsonb, p_doc jsonb, p_nivel text, p_delegables text[]) returns text[]
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  e text[] := '{}';
  k text;
  v jsonb;
  spec jsonb;
  r text;
begin
  for k, v in select key, value from jsonb_each(coalesce(p_doc -> 'valores', '{}'::jsonb)) loop
    spec := p_param -> k;
    if spec is null then
      e := e || (k || ': parametro_desconocido');
    elsif spec ->> 'nivel_minimo' = 'plataforma' then
      e := e || (k || ': fijo_en_plataforma');
    elsif p_nivel = 'sede' and (spec ->> 'nivel_minimo' <> 'sede' or not k = any (coalesce(p_delegables, '{}'))) then
      e := e || (k || ': no_delegado_a_sede');
    else
      r := l1.valor_cumple(spec, v);
      if r is not null then
        e := e || (k || ': ' || r);
      end if;
    end if;
  end loop;
  if p_nivel = 'tenant' then
    for k in select jsonb_array_elements_text(coalesce(p_doc -> 'delegables_sede', '[]'::jsonb)) loop
      if p_param -> k is null then
        e := e || (k || ': parametro_desconocido');
      elsif p_param -> k ->> 'nivel_minimo' <> 'sede' then
        e := e || (k || ': no_delegable');
      end if;
    end loop;
  end if;
  return e[1:20];
end
$$;

create function l1.hash_politica(p_nivel text, p_tenant uuid, p_sede uuid, p_plantilla text, p_version int,
                                 p_basada uuid, p_valid_from timestamptz, p_doc jsonb) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-POLITICA-V1', 'UTF8') || '\x00'::bytea
    || ledger.campo(p_nivel) || ledger.opt_uuid(p_tenant) || ledger.opt_uuid(p_sede) || ledger.campo(p_plantilla)
    || int4send(p_version) || ledger.opt_uuid(p_basada) || ledger.micros(p_valid_from) || ledger.campo(p_doc::text))
$$;

-- Versión vigente de un nivel en una fecha: la última con valid_from anterior o igual.
create function l1.version_en(p_nivel text, p_tenant uuid, p_sede uuid, p_plantilla text, p_en timestamptz)
returns l1.politica_version
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select v.* from l1.politica_version v
   where v.nivel = p_nivel and v.tenant_id is not distinct from p_tenant and v.sede_id is not distinct from p_sede
     and (p_plantilla is null or v.plantilla = p_plantilla) and v.valid_from <= p_en
   order by v.valid_from desc, v.version desc
   limit 1
$$;

-- Política efectiva de un cliente y una sede en una fecha, con el origen de cada valor. Herencia:
-- sede, si el cliente delegó el parámetro y la plataforma lo admite en sede; si no, cliente, si
-- la plataforma lo admite; si no, plataforma. El suelo de plataforma vigente se impone al final.
create function l1.politica_vigente(p_tenant uuid, p_sede uuid, p_en timestamptz) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t l1.politica_version;
  s l1.politica_version;
  p l1.politica_version;
  k text;
  spec jsonb;
  v jsonb;
  v_suelo jsonb;
  o text;
  v_deleg text[];
  r_val jsonb := '{}';
  r_orig jsonb := '{}';
begin
  t := l1.version_en('tenant', p_tenant, null, null, p_en);
  p := l1.version_en('plataforma', null, null, coalesce(t.plantilla, 'presencia_reforzada'), p_en);
  if p.id is null then
    raise exception 'No hay plantilla de plataforma vigente' using errcode = '22023';
  end if;
  if p_sede is not null then
    s := l1.version_en('sede', p_tenant, p_sede, null, p_en);
  end if;
  v_deleg := coalesce(array(select jsonb_array_elements_text(t.documento -> 'delegables_sede')), '{}');
  for k, spec in select key, value from jsonb_each(p.documento -> 'parametros') loop
    v := spec -> 'valor';
    o := 'plataforma';
    if spec ->> 'nivel_minimo' <> 'plataforma' and coalesce(t.documento -> 'valores' ? k, false) then
      v := t.documento -> 'valores' -> k;
      o := 'tenant';
    end if;
    if spec ->> 'nivel_minimo' = 'sede' and k = any (v_deleg) and coalesce(s.documento -> 'valores' ? k, false) then
      v := s.documento -> 'valores' -> k;
      o := 'sede';
    end if;
    v_suelo := l1.aplicar_suelo(spec, v);
    if v_suelo is distinct from v then
      v := v_suelo;
      o := 'suelo_plataforma';
    end if;
    r_val := r_val || jsonb_build_object(k, v);
    r_orig := r_orig || jsonb_build_object(k, o);
  end loop;
  return jsonb_build_object('valores', r_val, 'origen', r_orig,
    'versiones', jsonb_build_object('plataforma', p.id, 'tenant', t.id, 'sede', s.id),
    'hash', encode(sha256(p.hash || coalesce(t.hash, ''::bytea) || coalesce(s.hash, ''::bytea)), 'hex'),
    'plantilla', p.plantilla, 'en', p_en);
end
$$;

create function l1.num(p_pol jsonb, p_k text) returns numeric
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select (p_pol -> 'valores' ->> p_k)::numeric $$;

-- Plantilla de plataforma: interna, la publica Kanten con un guion auditado (recorte 6 del plan).
-- Revisar un suelo con evidencia (D-059) es publicar otra versión, que se impone desde su fecha.
-- M7 (D-073): las versiones entran en orden. Una versión nueva no tiene vigencia pasada ni anterior
-- a la de otra versión de la misma plantilla; la única excepción es la semilla de esta migración,
-- la primera versión de plataforma. l1.tramos recalcula siempre con la versión vigente en el
-- instante de cada evento, y como ninguna versión nueva puede empezar antes de ahora ni antes que
-- otra, una versión publicada no cambia lo ya evaluado; recalcular con otra versión sería una
-- operación explícita que hoy no existe.
create function l1.publicar_plantilla(p_plantilla text, p_documento jsonb, p_valid_from timestamptz) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  e text[];
  k text;
  spec jsonb;
  r text;
  v_version int;
  v_id uuid := gen_random_uuid();
  v_hash bytea;
begin
  e := l1.validar_json(l1.esquema('politica_plataforma'), p_documento);
  if cardinality(e) = 0 then
    for k, spec in select key, value from jsonb_each(p_documento -> 'parametros') loop
      r := l1.valor_cumple(spec, spec -> 'valor');
      if r is not null then
        e := e || (k || ': valor_por_defecto_' || r);
      end if;
      if spec ? 'min' and spec ? 'max' and (spec ->> 'min')::numeric > (spec ->> 'max')::numeric then
        e := e || (k || ': min_mayor_que_max');
      end if;
    end loop;
  end if;
  if cardinality(e) > 0 then
    raise exception 'Plantilla no válida: %', array_to_string(e[1:5], '; ') using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('kanten-plantilla:' || p_plantilla, 0));
  if exists (select 1 from l1.politica_version v where v.nivel = 'plataforma') then
    if p_valid_from is null or p_valid_from < now() then
      raise exception 'Una plantilla nueva no tiene vigencia pasada' using errcode = '22023';
    end if;
    if p_valid_from < (select max(v.valid_from) from l1.politica_version v
                        where v.nivel = 'plataforma' and v.plantilla = p_plantilla) then
      raise exception 'Una plantilla no entra antes que su versión anterior' using errcode = '22023';
    end if;
  end if;
  select coalesce(max(v.version), 0) + 1 into v_version from l1.politica_version v
   where v.nivel = 'plataforma' and v.plantilla = p_plantilla;
  v_hash := l1.hash_politica('plataforma', null, null, p_plantilla, v_version, null, p_valid_from, p_documento);
  insert into l1.politica_version (id, nivel, plantilla, version, valid_from, documento, esquema, hash)
  values (v_id, 'plataforma', p_plantilla, v_version, p_valid_from, p_documento, 'politica_plataforma-v1', v_hash);
  return jsonb_build_object('estado', 'publicada', 'id', v_id, 'version', v_version, 'hash', encode(v_hash, 'hex'));
end
$$;

-- Plantilla estándar «Presencia reforzada v1». Valores del paquete L1, sección 6.3 (NV), y los
-- umbrales que la 1.3 dejó fijos en código (riesgo 7 de su informe). Las cifras legales son R.
select l1.publicar_plantilla('presencia_reforzada', $j${"parametros": {
  "g_minimo":                       {"tipo": "entero", "valor": 3, "min": 1, "max": 5, "nivel_minimo": "sede", "marca": "NV"},
  "metodos_permitidos":             {"tipo": "lista", "valor": ["qr_dinamico", "nfc_sdm", "tarjeta_terminal"],
                                     "permitidos": ["qr_fijo", "qr_dinamico", "nfc_sdm", "tarjeta_terminal", "passkey", "puente_cuadrilla"],
                                     "prohibidos": ["biometria", "biometria_facial", "huella_dactilar"],
                                     "nivel_minimo": "sede", "marca": "NV"},
  "biometria":                      {"tipo": "booleano", "valor": false, "nivel_minimo": "plataforma", "marca": "NV",
                                     "fuente": "Suelo de plataforma del paquete L1, sección 6.1"},
  "posicion_continua":              {"tipo": "booleano", "valor": false, "nivel_minimo": "plataforma", "marca": "NV",
                                     "fuente": "CLAUDE.md, sección 2: posición solo en el instante del fichaje"},
  "ranking_personas":               {"tipo": "booleano", "valor": false, "nivel_minimo": "plataforma", "marca": "NV",
                                     "fuente": "D-001 y L1-S-31"},
  "texto_informativo_obligatorio":  {"tipo": "booleano", "valor": true, "nivel_minimo": "plataforma", "marca": "NV"},
  "retencion_evento_anios":         {"tipo": "entero", "valor": 4, "min": 4, "max": 10, "nivel_minimo": "tenant", "marca": "R",
                                     "fuente": "Art. 34.9 ET citado en el paquete L1; no releído"},
  "retencion_ausencias_anios":      {"tipo": "entero", "valor": 4, "min": 4, "max": 10, "nivel_minimo": "tenant", "marca": "R",
                                     "fuente": "D-057, punto 3"},
  "antiguedad_max_offline_h":       {"tipo": "entero", "valor": 72, "min": 1, "max": 168, "nivel_minimo": "tenant", "marca": "NV"},
  "radio_geocerca_m":               {"tipo": "entero", "valor": 100, "min": 20, "max": 1000, "nivel_minimo": "sede", "marca": "NV"},
  "cierre_automatico":              {"tipo": "booleano", "valor": true, "nivel_minimo": "tenant", "marca": "NV"},
  "tolerancia_salida_min":          {"tipo": "entero", "valor": 60, "min": 0, "max": 720, "nivel_minimo": "tenant", "marca": "NV"},
  "jornada_max_abierta_h":          {"tipo": "entero", "valor": 14, "min": 1, "max": 24, "nivel_minimo": "tenant", "marca": "NV"},
  "duracion_minima_valida_s":       {"tipo": "entero", "valor": 120, "min": 30, "max": 3600, "nivel_minimo": "tenant", "marca": "NV"},
  "doble_toque_s":                  {"tipo": "entero", "valor": 60, "min": 5, "max": 600, "nivel_minimo": "tenant", "marca": "NV"},
  "salida_eventualidad_desvio_min": {"tipo": "entero", "valor": 15, "min": 0, "max": 240, "nivel_minimo": "tenant", "marca": "NV"},
  "salida_eventualidad_plazo_min":  {"tipo": "entero", "valor": 120, "min": 5, "max": 720, "nivel_minimo": "tenant", "marca": "NV"},
  "categorias_salida":              {"tipo": "lista", "valor": ["personal", "gestion_externa", "formacion", "otra"],
                                     "prohibidos": ["medica", "salud", "enfermedad", "cita_medica", "baja_medica", "embarazo"],
                                     "nivel_minimo": "tenant", "marca": "NV", "fuente": "D-043: sin motivos de salud"},
  "correccion_ventana_dias":        {"tipo": "entero", "valor": 14, "min": 1, "max": 60, "nivel_minimo": "tenant", "marca": "NV"},
  "correccion_segunda_aprobacion_dias": {"tipo": "entero", "valor": 7, "min": 0, "max": 60, "nivel_minimo": "tenant", "marca": "NV"},
  "correccion_desplazamiento_max_h": {"tipo": "entero", "valor": 12, "min": 1, "max": 24, "nivel_minimo": "tenant", "marca": "NV",
                                     "fuente": "D-073, M3: distancia máxima entre la hora original y la corregida; cifra propuesta"},
  "descanso_min_entre_jornadas_h":  {"tipo": "entero", "valor": 12, "min": 12, "max": 48, "nivel_minimo": "tenant", "marca": "R",
                                     "fuente": "Art. 34.3 ET citado en el paquete L4; regímenes del RD 1561/1995 fuera (NV)"},
  "pausa_min_misma_jornada_min":    {"tipo": "entero", "valor": 60, "min": 15, "max": 480, "nivel_minimo": "tenant", "marca": "NV",
                                     "fuente": "D-073, M6: pausa entre turnos de una misma jornada; cifra propuesta, sin contrastar con convenio"},
  "jornada_max_h":                  {"tipo": "entero", "valor": 12, "min": 1, "max": 14, "nivel_minimo": "tenant", "marca": "NV",
                                     "fuente": "D-073, M6: tope de horas de turno por jornada; cifra propuesta, sin contrastar con el art. 34 ET ni con convenio"},
  "ausencia_categorias_con_saldo":  {"tipo": "lista", "valor": ["vacaciones", "asuntos_propios", "permiso_retribuido"],
                                     "permitidos": ["vacaciones", "asuntos_propios", "permiso_retribuido"],
                                     "nivel_minimo": "tenant", "marca": "NV"},
  "ritmo_eventos_min":              {"tipo": "entero", "valor": 60, "min": 1, "max": 600, "nivel_minimo": "tenant", "marca": "NV",
                                     "fuente": "D-070, undécimo; aún fijo en dispositivos.borde_ingerir"},
  "retenidos_tope_dispositivo":     {"tipo": "entero", "valor": 50, "min": 1, "max": 500, "nivel_minimo": "tenant", "marca": "NV",
                                     "fuente": "D-071, cuarto; aún fijo en dispositivos.borde_ingerir"},
  "salto_contador_max":             {"tipo": "entero", "valor": 50, "min": 1, "max": 100000, "nivel_minimo": "tenant", "marca": "NV",
                                     "fuente": "D-070, sexto; aún fijo en dispositivos.borde_ingerir"},
  "antiguedad_marca_h":             {"tipo": "entero", "valor": 12, "min": 1, "max": 168, "nivel_minimo": "tenant", "marca": "NV",
                                     "fuente": "D-070, sexto; aún fijo en dispositivos.borde_ingerir"}
}}$j$::jsonb, timestamptz '2026-01-01 00:00:00+00');

-- ===========================================================================================
-- 6. Cuadrantes: auxiliares que también usa la jornada
-- ===========================================================================================

-- Turnos de la última versión publicada de cada cuadrante del cliente.
create function l4.turnos_vigentes(p_tenant uuid) returns setof l4.turno_asignado
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select t.* from l4.turno_asignado t
   where t.tenant_id = p_tenant
     and t.numero = (select max(v.numero) from l4.cuadrante_version v
                      where v.tenant_id = t.tenant_id and v.cuadrante_id = t.cuadrante_id)
$$;

-- Para la política de lectura: un turno asignado es de la versión vigente de su cuadrante. B1
-- (D-073): solo responde sobre el cliente del claim, porque la API la puede llamar.
create function l4.es_vigente(p_tenant uuid, p_cuadrante uuid, p_numero int) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(p_tenant = app.current_tenant_id(), false)
     and p_numero = (select max(v.numero) from l4.cuadrante_version v
                      where v.tenant_id = p_tenant and v.cuadrante_id = p_cuadrante)
$$;

-- Descanso y solapamiento de un trabajador si se añaden unos turnos y se quitan otros. Los turnos
-- que empiezan el mismo día en la zona horaria de la sede forman una jornada (turno partido): entre
-- ellos se exige la pausa mínima de la misma jornada y, en total, no superan el tope de horas por
-- jornada (M6, D-073); entre jornadas se exige el descanso de la política vigente.
create function l4.comprobar_descanso(p_tenant uuid, p_sede uuid, p_worker uuid, p_anadir jsonb, p_quitar uuid[])
returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_pol jsonb := l1.politica_vigente(p_tenant, p_sede, clock_timestamp());
  v_h numeric := l1.num(v_pol, 'descanso_min_entre_jornadas_h');
  v_pausa numeric := l1.num(v_pol, 'pausa_min_misma_jornada_min');
  v_max_h numeric := l1.num(v_pol, 'jornada_max_h');
  v_tz text := coalesce((select s.zona_horaria from core.sede s where s.tenant_id = p_tenant and s.id = p_sede), 'UTC');
  r record;
  v_dia date;
  v_jor_dia date;
  v_jor_s numeric := 0;
  v_jor_marcada boolean := false;
  v_ant_fin timestamptz;
  v_inf jsonb := '[]';
begin
  for r in
    select x.inicio, x.fin from (
      select t.inicio, t.fin from l4.turnos_vigentes(p_tenant) t
       where t.worker_ref = p_worker and t.turno_ref <> all (coalesce(p_quitar, '{}'))
         and t.fin > now() - interval '3 days'
      union all
      select (a ->> 'inicio')::timestamptz, (a ->> 'fin')::timestamptz
        from jsonb_array_elements(coalesce(p_anadir, '[]'::jsonb)) a) x
    order by x.inicio, x.fin
  loop
    v_dia := (r.inicio at time zone v_tz)::date;
    if v_ant_fin is not null then
      if r.inicio < v_ant_fin then
        v_inf := v_inf || jsonb_build_object('regla', 'solapamiento', 'inicio', r.inicio, 'fin_anterior', v_ant_fin);
      elsif v_dia = v_jor_dia then
        if r.inicio - v_ant_fin < make_interval(mins => v_pausa::int) then
          v_inf := v_inf || jsonb_build_object('regla', 'pausa_insuficiente', 'inicio', r.inicio, 'fin_anterior', v_ant_fin,
            'minutos', round(extract(epoch from r.inicio - v_ant_fin) / 60, 1), 'minimo_min', v_pausa);
        end if;
      elsif r.inicio - v_ant_fin < make_interval(hours => v_h::int) then
        v_inf := v_inf || jsonb_build_object('regla', 'descanso_insuficiente', 'inicio', r.inicio, 'fin_anterior', v_ant_fin,
          'horas', round(extract(epoch from r.inicio - v_ant_fin) / 3600, 2), 'minimo_h', v_h);
      end if;
    end if;
    if v_jor_dia is distinct from v_dia then
      v_jor_dia := v_dia;
      v_jor_s := 0;
      v_jor_marcada := false;
    end if;
    v_jor_s := v_jor_s + extract(epoch from r.fin - r.inicio);
    if v_jor_s > v_max_h * 3600 and not v_jor_marcada then
      v_inf := v_inf || jsonb_build_object('regla', 'jornada_excesiva', 'dia', v_jor_dia,
        'horas', round(v_jor_s / 3600, 2), 'maximo_h', v_max_h);
      v_jor_marcada := true;
    end if;
    if v_ant_fin is null or r.fin > v_ant_fin then
      v_ant_fin := r.fin;
    end if;
  end loop;
  return jsonb_build_object('ok', jsonb_array_length(v_inf) = 0, 'infracciones', v_inf,
    'politica', v_pol -> 'versiones', 'descanso_min_h', v_h, 'pausa_min_min', v_pausa, 'jornada_max_h', v_max_h);
end
$$;

-- ===========================================================================================
-- 2. Emparejado de jornada
-- ===========================================================================================

-- A1 (D-073): ledger.ingerir_evento admite cualquier event_type de aparato, y el libro no cambia.
-- Para la jornada solo cuentan la entrada y la salida, y los tipos reservados (salida_automatica y
-- correccion.*) cuando los generó el servidor: la salida automática de l1.revisar_jornadas, con su
-- identificador derivado con sal de la entrada que cierra, y el corrector de una corrección aprobada por
-- l1.decidir_correccion, enlazado desde su decisión. Cualquier otro tipo reservado se ignora y la
-- revisión periódica deja alerta y rechazo.
create function l1.evento_cuenta(p_tenant uuid, p_event_id uuid, p_tipo text, p_origen text, p_corrige uuid, p_worker uuid)
returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(case
    when p_tipo in ('entrada', 'salida') then true
    when p_origen is distinct from 'servidor' then false
    when p_tipo = 'salida_automatica' then
      p_corrige is not null and p_event_id = l1.id_cierre(p_tenant, p_corrige)
    when p_tipo in ('correccion.anadir_entrada', 'correccion.anadir_salida', 'correccion.cambiar_hora', 'correccion.anular') then
      exists (select 1 from l1.correccion_decision d
                join l1.correccion c on c.tenant_id = d.tenant_id and c.id = d.correccion_id
               where d.tenant_id = p_tenant and d.evento_corrector = p_event_id and d.decision = 'aprobada'
                 and p_tipo = 'correccion.' || c.tipo and c.worker_ref = p_worker
                 and c.event_ref is not distinct from p_corrige)
    else false end, false)
$$;

-- Eventos de un trabajador que cuentan para la jornada, tras aplicar las correcciones aprobadas:
-- «anular» quita el original, «cambiar_hora» lo sustituye por el corrector con su clase, y
-- «anadir_entrada» y «anadir_salida» añaden. El original sigue intacto en el libro.
create function l1.eventos_efectivos(p_tenant uuid, p_worker uuid, p_desde timestamptz, p_hasta timestamptz)
returns setof l1.ev_efectivo
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  -- B2 (D-073): la marca «fuera de pase» solo se aplica mientras el trabajador siga siendo temporal.
  v_pases boolean := exists (select 1 from l1.pase_temporal p where p.tenant_id = p_tenant and p.worker_ref = p_worker)
                     and exists (select 1 from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker
                                   and t.estado = 'temporal');
begin
  return query
    with recursive ev as (
      select e.event_id, e.seq, e.t_wall, e.event_type, e.corrige_event_id, e.origen,
             e.time_quality_declarado, e.trabajador_estado
        from ledger.evento e
       where e.tenant_id = p_tenant and e.worker_ref = p_worker
         and e.event_type in ('entrada', 'salida', 'salida_automatica', 'correccion.anadir_entrada',
                              'correccion.anadir_salida', 'correccion.cambiar_hora', 'correccion.anular')
         and l1.evento_cuenta(p_tenant, e.event_id, e.event_type, e.origen, e.corrige_event_id, e.worker_ref)
    ), sustituidos as (
      select x.corrige_event_id as id from ev x
       where x.event_type in ('correccion.cambiar_hora', 'correccion.anular') and x.corrige_event_id is not null
    ), raiz (event_id, raiz_tipo, prof) as (
      select x.event_id, x.event_type, 0 from ev x where x.event_type <> 'correccion.cambiar_hora'
      union all
      select c.event_id, r.raiz_tipo, r.prof + 1 from ev c join raiz r on c.corrige_event_id = r.event_id
       where c.event_type = 'correccion.cambiar_hora' and r.prof < 32
    )
    select ev.event_id, ev.seq, ev.t_wall,
           case when r.raiz_tipo in ('entrada', 'correccion.anadir_entrada') then 'entrada' else 'salida' end,
           ev.event_type = 'salida_automatica',
           ev.event_type like 'correccion.%',
           array_remove(array[
             case when ev.time_quality_declarado = 'sospechosa' then 'hora_sospechosa' end,
             case when ev.origen = 'aparato' and ev.trabajador_estado = 'baja' then 'trabajador_baja' end,
             case when v_pases and not exists (select 1 from l1.pase_temporal p
                                                where p.tenant_id = p_tenant and p.worker_ref = p_worker
                                                  and ev.t_wall >= p.inicio and ev.t_wall <= p.fin)
                  then 'fuera_de_pase' end,
             case when ev.event_type like 'correccion.%' then 'corregido' end], null)
      from ev join raiz r on r.event_id = ev.event_id
     where ev.event_type <> 'correccion.anular'
       and ev.event_id not in (select s.id from sustituidos s)
       and r.raiz_tipo in ('entrada', 'salida', 'salida_automatica', 'correccion.anadir_entrada', 'correccion.anadir_salida')
       and ev.t_wall >= p_desde and ev.t_wall <= p_hasta
     order by ev.t_wall, ev.seq;
end
$$;

-- Tramos de jornada de un trabajador entre dos instantes. Se calcula siempre desde el libro, de
-- modo que es recalculable, y cada tramo lleva la versión de política con la que se evaluó.
-- Estados: valida (computa), sospechosa_corta (duración por debajo del mínimo: no es jornada
-- válida), cierre_automatico (salida generada por el servidor: no computa hasta corregirla),
-- abierta, sin_salida, sin_entrada y repetido (doble toque).
create function l1.tramos(p_tenant uuid, p_worker uuid, p_desde timestamptz, p_hasta timestamptz)
returns setof l1.tramo
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_sede uuid := (select t.sede_id from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker);
  e l1.ev_efectivo;
  ab l1.ev_efectivo;
  tr l1.tramo;
  v_pol jsonb;
  v_ult_fin timestamptz;
  v_dur bigint;
  v_resp text;
  v_fin_prev timestamptz;
begin
  for e in select * from l1.eventos_efectivos(p_tenant, p_worker, p_desde - interval '2 days', p_hasta) loop
    v_pol := l1.politica_vigente(p_tenant, v_sede, e.t);
    tr := null;
    if e.clase = 'entrada' then
      if ab.event_id is not null then
        if extract(epoch from e.t - ab.t) <= l1.num(v_pol, 'doble_toque_s') then
          tr := row(e.event_id, null, e.t, null, null, 'repetido', false, null, e.marcas, v_pol -> 'versiones')::l1.tramo;
          if e.t >= p_desde then return next tr; end if;
          continue;
        end if;
        tr := row(ab.event_id, null, ab.t, null, null, 'sin_salida', false, null, ab.marcas, v_pol -> 'versiones')::l1.tramo;
        if ab.t >= p_desde then return next tr; end if;
      end if;
      ab := e;
    else
      if ab.event_id is null then
        if v_ult_fin is not null and extract(epoch from e.t - v_ult_fin) <= l1.num(v_pol, 'doble_toque_s') then
          tr := row(null, e.event_id, null, e.t, null, 'repetido', false, null, e.marcas, v_pol -> 'versiones')::l1.tramo;
        else
          tr := row(null, e.event_id, null, e.t, null, 'sin_entrada', false, null, e.marcas, v_pol -> 'versiones')::l1.tramo;
        end if;
        if e.t >= p_desde then return next tr; end if;
        continue;
      end if;
      v_pol := l1.politica_vigente(p_tenant, v_sede, ab.t);
      v_dur := floor(extract(epoch from e.t - ab.t))::bigint;
      tr.entrada_event_id := ab.event_id;
      tr.salida_event_id := e.event_id;
      tr.inicio := ab.t;
      tr.fin := e.t;
      tr.duracion_s := v_dur;
      tr.politica := v_pol -> 'versiones';
      tr.marcas := array(select distinct m from unnest(ab.marcas || e.marcas) m order by m);
      tr.estado := case when e.automatica then 'cierre_automatico'
                        when v_dur < l1.num(v_pol, 'duracion_minima_valida_s') then 'sospechosa_corta'
                        else 'valida' end;
      tr.computa := tr.estado = 'valida' and not ('fuera_de_pase' = any (tr.marcas));
      select r.respuesta into v_resp from l1.respuesta_salida r where r.tenant_id = p_tenant and r.event_id = e.event_id;
      tr.salida_tipo := case v_resp when 'vuelvo' then 'temporal' when 'no_vuelvo' then 'definitiva' end;
      -- D-043: la salida que se desvía del fin previsto se marca; sin respuesta, «sin_motivo».
      if not e.automatica then
        select max(t.fin) into v_fin_prev from l4.turnos_vigentes(p_tenant) t
         where t.worker_ref = p_worker and t.inicio <= e.t and e.t <= t.fin + interval '12 hours';
        if v_fin_prev is not null
           and abs(extract(epoch from e.t - v_fin_prev)) > l1.num(v_pol, 'salida_eventualidad_desvio_min') * 60 then
          tr.marcas := tr.marcas || 'salida_desviada'::text;
          if v_resp is null then
            tr.marcas := tr.marcas || 'sin_motivo'::text;
          end if;
        end if;
      end if;
      if coalesce(tr.fin, tr.inicio) >= p_desde then return next tr; end if;
      v_ult_fin := e.t;
      ab := null;
    end if;
  end loop;
  if ab.event_id is not null then
    v_pol := l1.politica_vigente(p_tenant, v_sede, ab.t);
    tr := row(ab.event_id, null, ab.t, null, null, 'abierta', false, null, ab.marcas, v_pol -> 'versiones')::l1.tramo;
    return next tr;
  end if;
end
$$;

-- Revisión periódica (la programará pg_cron en la 1.8; las pruebas la llaman con una hora fija):
-- jornadas abiertas pasado su límite (alerta y, si la política lo permite, salida automática de
-- origen servidor, sin autor), salidas temporales sin regreso en plazo (una sola alerta),
-- eventos fuera de pase y registros cortos.
create function l1.revisar_jornadas(p_tenant uuid, p_ahora timestamptz) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w record;
  tr l1.tramo;
  r record;
  v_pol jsonb;
  v_fin_prev timestamptz;
  v_limite timestamptz;
  v_cierres int := 0;
  v_alertas int := 0;
  v_res jsonb;
begin
  perform l1.asegurar_sal(p_tenant);
  for w in select distinct e.worker_ref, t.sede_id
             from ledger.evento e join core.trabajador t on t.tenant_id = e.tenant_id and t.worker_ref = e.worker_ref
            where e.tenant_id = p_tenant and e.t_wall > p_ahora - interval '3 days' and e.t_wall <= p_ahora loop
    for tr in select * from l1.tramos(p_tenant, w.worker_ref, p_ahora - interval '3 days', p_ahora) loop
      if tr.estado = 'abierta' then
        v_pol := l1.politica_vigente(p_tenant, w.sede_id, tr.inicio);
        select max(t.fin) into v_fin_prev from l4.turnos_vigentes(p_tenant) t
         where t.worker_ref = w.worker_ref and tr.inicio >= t.inicio - interval '2 hours' and tr.inicio < t.fin;
        v_limite := coalesce(v_fin_prev + make_interval(mins => l1.num(v_pol, 'tolerancia_salida_min')::int),
                             tr.inicio + make_interval(hours => l1.num(v_pol, 'jornada_max_abierta_h')::int));
        if p_ahora > v_limite then
          if l1.alertar(p_tenant, w.sede_id, w.worker_ref, 'jornada_abierta', tr.entrada_event_id,
                        jsonb_build_object('limite', v_limite)) then
            v_alertas := v_alertas + 1;
          end if;
          if (v_pol -> 'valores' ->> 'cierre_automatico')::boolean then
            v_res := l1.ingerir_servidor(p_tenant, l1.id_cierre(p_tenant, tr.entrada_event_id), w.worker_ref,
                       'salida_automatica', coalesce(v_fin_prev, v_limite), 'cierre_automatico', tr.entrada_event_id, null);
            if v_res ->> 'estado' = 'creado' then
              v_cierres := v_cierres + 1;
            end if;
          end if;
        end if;
      end if;
      if 'fuera_de_pase' = any (tr.marcas) and l1.alertar(p_tenant, w.sede_id, w.worker_ref, 'evento_fuera_de_pase',
           coalesce(tr.entrada_event_id, tr.salida_event_id), '{}') then
        v_alertas := v_alertas + 1;
      end if;
      if tr.estado = 'sospechosa_corta' and l1.alertar(p_tenant, w.sede_id, w.worker_ref, 'registro_corto',
           tr.entrada_event_id, jsonb_build_object('duracion_s', tr.duracion_s)) then
        v_alertas := v_alertas + 1;
      end if;
    end loop;
  end loop;

  -- A1: tipos reservados que no generó el servidor (por ejemplo una anulación enviada como evento
  -- de aparato). Quedan en el libro, no cuentan para la jornada y dejan una alerta y un rechazo,
  -- una sola vez por evento.
  for r in select e.event_id, e.worker_ref, e.event_type, e.origen, t.sede_id
             from ledger.evento e
             left join core.trabajador t on t.tenant_id = e.tenant_id and t.worker_ref = e.worker_ref
            where e.tenant_id = p_tenant and e.t_received > p_ahora - interval '3 days'
              and (e.event_type = 'salida_automatica' or e.event_type like 'correccion.%')
              and not l1.evento_cuenta(p_tenant, e.event_id, e.event_type, e.origen, e.corrige_event_id, e.worker_ref) loop
    if l1.alertar(p_tenant, r.sede_id, r.worker_ref, 'evento_reservado_ignorado', r.event_id,
                  jsonb_build_object('event_type', r.event_type, 'origen', r.origen)) then
      v_alertas := v_alertas + 1;
      perform ledger.registrar_rechazo(p_tenant, 'evento_reservado_ignorado',
        jsonb_build_object('event_id', r.event_id, 'event_type', r.event_type, 'origen', r.origen), null);
    end if;
  end loop;

  -- D-043: «vuelvo» sin regreso en el plazo que fija el administrador. Una sola alerta.
  for r in select rs.event_id, rs.worker_ref, rs.sede_id, e.t_wall
             from l1.respuesta_salida rs
             join ledger.evento_clave k on k.tenant_id = rs.tenant_id and k.event_id = rs.event_id
             join ledger.evento e on e.tenant_id = k.tenant_id and e.seq = k.seq and e.t_received = k.t_received
            where rs.tenant_id = p_tenant and rs.respuesta = 'vuelvo' and e.t_wall > p_ahora - interval '3 days' loop
    v_pol := l1.politica_vigente(p_tenant, r.sede_id, r.t_wall);
    if p_ahora > r.t_wall + make_interval(mins => l1.num(v_pol, 'salida_eventualidad_plazo_min')::int)
       and not exists (select 1 from l1.eventos_efectivos(p_tenant, r.worker_ref, r.t_wall, p_ahora) x
                        where x.clase = 'entrada' and x.t > r.t_wall)
       and l1.alertar(p_tenant, r.sede_id, r.worker_ref, 'eventualidad_sin_regreso', r.event_id, '{}') then
      v_alertas := v_alertas + 1;
    end if;
  end loop;
  return jsonb_build_object('cierres', v_cierres, 'alertas', v_alertas);
end
$$;

-- ===========================================================================================
-- 5. Libro de ausencias (cadena propia)
-- ===========================================================================================

create function l4.genesis_ausencias(p_tenant uuid) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select sha256(convert_to('KANTEN-AUSENCIAS-V1-GENESIS', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant)) $$;

create function l4.hash_apunte(p_tenant uuid, p_seq bigint, p_prev bytea, p_en timestamptz, p_worker uuid, p_tipo text,
                               p_categoria text, p_cantidad numeric, p_ausencia uuid, p_actor uuid) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-AUSENCIAS-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(p_tenant) || int8send(p_seq) || p_prev || ledger.micros(p_en) || ledger.uuid_bytes(p_worker)
    || ledger.campo(p_tipo) || ledger.campo(p_categoria) || ledger.campo(p_cantidad::numeric(7, 2)::text)
    || ledger.opt_uuid(p_ausencia) || ledger.opt_uuid(p_actor))
$$;

create function l4.apuntar(p_tenant uuid, p_worker uuid, p_sede uuid, p_tipo text, p_categoria text, p_cantidad numeric,
                           p_ausencia uuid, p_actor uuid) returns bigint
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_seq bigint;
  v_prev bytea;
  v_t timestamptz := clock_timestamp();
begin
  perform ledger.bloquear_tenant(p_tenant);
  select a.seq, a.hash into v_seq, v_prev from l4.ausencia_apunte a where a.tenant_id = p_tenant order by a.seq desc limit 1;
  if v_seq is null then
    v_seq := 0;
    v_prev := l4.genesis_ausencias(p_tenant);
  end if;
  v_seq := v_seq + 1;
  insert into l4.ausencia_apunte (tenant_id, seq, registrado_en, worker_ref, sede_id, tipo, categoria, cantidad, ausencia_id,
                                  actor, prev_hash, hash)
  values (p_tenant, v_seq, v_t, p_worker, p_sede, p_tipo, p_categoria, p_cantidad, p_ausencia, p_actor, v_prev,
          l4.hash_apunte(p_tenant, v_seq, v_prev, v_t, p_worker, p_tipo, p_categoria, p_cantidad, p_ausencia, p_actor));
  return v_seq;
end
$$;

-- Saldo: la suma de los apuntes, sin contador guardado que pueda desfasarse.
create function l4.saldo(p_tenant uuid, p_worker uuid, p_categoria text) returns numeric
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(sum(a.cantidad), 0)::numeric(7, 2) from l4.ausencia_apunte a
   where a.tenant_id = p_tenant and a.worker_ref = p_worker and a.categoria = p_categoria
$$;

-- Recalcula la cadena de ausencias de un cliente desde la génesis.
create function l4.verificar_ausencias(p_tenant uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a l4.ausencia_apunte;
  v_prev bytea := l4.genesis_ausencias(p_tenant);
  v_esperado bigint := 1;
  v_fallos jsonb := '[]';
  n bigint := 0;
begin
  for a in select * from l4.ausencia_apunte x where x.tenant_id = p_tenant order by x.seq loop
    n := n + 1;
    if a.seq <> v_esperado then
      v_fallos := v_fallos || jsonb_build_object('seq', a.seq, 'motivo', 'hueco');
    end if;
    if a.prev_hash <> v_prev then
      v_fallos := v_fallos || jsonb_build_object('seq', a.seq, 'motivo', 'enlace_roto');
    end if;
    if a.hash <> l4.hash_apunte(a.tenant_id, a.seq, a.prev_hash, a.registrado_en, a.worker_ref, a.tipo, a.categoria,
                                a.cantidad, a.ausencia_id, a.actor) then
      v_fallos := v_fallos || jsonb_build_object('seq', a.seq, 'motivo', 'hash_no_coincide');
    end if;
    v_prev := a.hash;
    v_esperado := a.seq + 1;
  end loop;
  return jsonb_build_object('ok', jsonb_array_length(v_fallos) = 0, 'apuntes', n, 'fallos', v_fallos);
end
$$;

-- Choques de una ausencia con turnos ya publicados: aviso orientativo y una alerta por turno.
create function l4.choques(p_tenant uuid, p_ausencia uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a l4.ausencia;
  v_tz text;
  t record;
  v_avisos jsonb := '[]';
begin
  select * into a from l4.ausencia x where x.tenant_id = p_tenant and x.id = p_ausencia;
  for t in select v.*, coalesce(s.zona_horaria, 'UTC') tz from l4.turnos_vigentes(p_tenant) v
             left join core.sede s on s.tenant_id = v.tenant_id and s.id = v.sede_id
            where v.worker_ref = a.worker_ref loop
    if (t.inicio at time zone t.tz)::date <= a.hasta and (t.fin at time zone t.tz)::date >= a.desde then
      v_avisos := v_avisos || jsonb_build_object('aviso', 'ausencia_choca_turno', 'turno_ref', t.turno_ref,
                                                 'inicio', t.inicio, 'fin', t.fin);
      perform l1.alertar(p_tenant, t.sede_id, a.worker_ref, 'ausencia_choca_turno',
                         md5('kanten-choque:' || a.id::text || ':' || t.turno_ref::text)::uuid,
                         jsonb_build_object('ausencia_id', a.id, 'turno_ref', t.turno_ref));
    end if;
  end loop;
  return v_avisos;
end
$$;

-- ===========================================================================================
-- Funciones de la API: política
-- ===========================================================================================

create function l1.publicar_politica(p_documento jsonb, p_sede uuid default null, p_valid_from timestamptz default null,
                                     p_plantilla text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_desde timestamptz := coalesce(p_valid_from, clock_timestamp());
  v_nivel text := case when p_sede is null then 'tenant' else 'sede' end;
  t l1.politica_version;
  p l1.politica_version;
  v_plantilla text;
  v_basada uuid;
  v_deleg text[];
  e text[];
  v_version int;
  v_id uuid := gen_random_uuid();
  v_hash bytea;
begin
  perform dispositivos.exigir_admin(s.tenant);
  if p_sede is not null and not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  -- Sin efecto retroactivo: una versión nunca cambia lo ya evaluado (L1-F-18).
  if v_desde < now() then
    return l1.rechazo(s.tenant, 'politica_rechazada', jsonb_build_object('nivel', v_nivel, 'errores', array['vigencia_retroactiva']),
                      s.actor, 'vigencia_retroactiva');
  end if;
  -- L1-S-33: un documento hostil se rechaza antes de recorrerlo.
  if octet_length(p_documento::text) > 16384 or l1.profundidad(p_documento, 6) > 6 then
    return l1.rechazo(s.tenant, 'politica_rechazada', jsonb_build_object('nivel', v_nivel, 'errores', array['documento_excesivo']),
                      s.actor, 'documento_excesivo');
  end if;
  if v_nivel = 'tenant' then
    t := l1.version_en('tenant', s.tenant, null, null, v_desde);
    v_plantilla := coalesce(p_plantilla, t.plantilla, 'presencia_reforzada');
    p := l1.version_en('plataforma', null, null, v_plantilla, v_desde);
    if p.id is null then
      return l1.rechazo(s.tenant, 'politica_rechazada', jsonb_build_object('nivel', v_nivel, 'errores', array['plantilla_desconocida']),
                        s.actor, 'plantilla_desconocida');
    end if;
    v_basada := p.id;
    e := l1.validar_json(l1.esquema('politica_tenant'), p_documento);
    if cardinality(e) = 0 then
      e := l1.validar_valores(p.documento -> 'parametros', p_documento, 'tenant', null);
    end if;
  else
    t := l1.version_en('tenant', s.tenant, null, null, v_desde);
    if t.id is null then
      return l1.rechazo(s.tenant, 'politica_rechazada', jsonb_build_object('nivel', v_nivel, 'errores', array['sin_politica_de_cliente']),
                        s.actor, 'sin_politica_de_cliente');
    end if;
    v_plantilla := t.plantilla;
    p := l1.version_en('plataforma', null, null, v_plantilla, v_desde);
    v_basada := t.id;
    v_deleg := coalesce(array(select jsonb_array_elements_text(t.documento -> 'delegables_sede')), '{}');
    e := l1.validar_json(l1.esquema('politica_sede'), p_documento);
    if cardinality(e) = 0 then
      e := l1.validar_valores(p.documento -> 'parametros', p_documento, 'sede', v_deleg);
    end if;
  end if;
  if cardinality(e) > 0 then
    perform ledger.registrar_rechazo(s.tenant, 'politica_rechazada',
      jsonb_build_object('nivel', v_nivel, 'errores', to_jsonb(e[1:10])), s.actor);
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'documento_no_valido', 'errores', to_jsonb(e));
  end if;
  perform ledger.bloquear_tenant(s.tenant);
  -- M7 (D-073): una versión no entra antes que otra ya publicada del mismo nivel (y de la misma
  -- sede), para que el orden de publicación sea el orden de vigencia.
  if v_desde < (select max(v.valid_from) from l1.politica_version v
                 where v.nivel = v_nivel and v.tenant_id = s.tenant and v.sede_id is not distinct from p_sede) then
    return l1.rechazo(s.tenant, 'politica_rechazada', jsonb_build_object('nivel', v_nivel, 'errores', array['vigencia_anterior_a_otra_version']),
                      s.actor, 'vigencia_anterior_a_otra_version');
  end if;
  select coalesce(max(v.version), 0) + 1 into v_version from l1.politica_version v
   where v.nivel = v_nivel and v.tenant_id = s.tenant and v.sede_id is not distinct from p_sede;
  v_hash := l1.hash_politica(v_nivel, s.tenant, p_sede, v_plantilla, v_version, v_basada, v_desde, p_documento);
  insert into l1.politica_version (id, nivel, tenant_id, sede_id, plantilla, version, basada_en, valid_from, documento,
                                   esquema, hash, autor)
  values (v_id, v_nivel, s.tenant, p_sede, v_plantilla, v_version, v_basada, v_desde, p_documento,
          'politica_' || v_nivel || '-v1', v_hash, s.actor);
  perform dispositivos.auditar(s.tenant, s.usuario, 'politica.publicar', 'l1.politica_version:' || v_id, null,
    jsonb_build_object('nivel', v_nivel, 'sede_id', p_sede, 'version', v_version, 'valid_from', v_desde,
                       'basada_en', v_basada, 'hash', encode(v_hash, 'hex')));
  return jsonb_build_object('estado', 'publicada', 'id', v_id, 'version', v_version, 'basada_en', v_basada,
                            'hash', encode(v_hash, 'hex'));
end
$$;

create function l1.mi_politica(p_sede uuid default null, p_en timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if p_sede is not null and (not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede)
       or (s.rol in ('operario', 'supervisor') and not p_sede = any (s.sedes))) then
    raise exception 'Sede fuera del cliente o del ámbito' using errcode = '42501';
  end if;
  return l1.politica_vigente(s.tenant, p_sede, coalesce(p_en, clock_timestamp()));
end
$$;

-- ===========================================================================================
-- Funciones de la API: jornada y salida por eventualidad
-- ===========================================================================================

create function l1.mi_jornada(p_worker_ref uuid, p_desde timestamptz, p_hasta timestamptz) returns setof l1.tramo
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.trabajador(s, p_worker_ref, false);
  if p_hasta < p_desde or p_hasta - p_desde > interval '62 days' then
    raise exception 'Periodo no válido (máximo 62 días)' using errcode = '22023';
  end if;
  return query select * from l1.tramos(s.tenant, p_worker_ref, p_desde, p_hasta);
end
$$;

-- D-043: un toque, «vuelvo» o «no vuelvo», y un segundo toque opcional con una categoría neutra
-- de la lista del cliente. Solo responde la persona de la salida, y puede hacerlo después.
create function l1.responder_salida(p_event_id uuid, p_respuesta text, p_categoria text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  e record;
  w core.trabajador;
  v_pol jsonb;
begin
  select ev.worker_ref, ev.t_wall, ev.event_type into e
    from ledger.evento_clave k
    join ledger.evento ev on ev.tenant_id = k.tenant_id and ev.seq = k.seq and ev.t_received = k.t_received
   where k.tenant_id = s.tenant and k.event_id = p_event_id;
  if not found or e.event_type <> 'salida' then
    raise exception 'La salida no existe en el cliente' using errcode = '42501';
  end if;
  w := l1.trabajador(s, e.worker_ref, true);
  if w.user_id is distinct from s.usuario then
    raise exception 'Solo responde la persona que salió' using errcode = '42501';
  end if;
  if p_respuesta is null or p_respuesta not in ('vuelvo', 'no_vuelvo') then
    raise exception 'Respuesta no válida' using errcode = '22023';
  end if;
  if p_categoria is not null then
    v_pol := l1.politica_vigente(s.tenant, w.sede_id, e.t_wall);
    if not coalesce(v_pol -> 'valores' -> 'categorias_salida' ? p_categoria, false) then
      return l1.rechazo(s.tenant, 'categoria_salida_no_permitida', jsonb_build_object('event_id', p_event_id), s.actor,
                        'categoria_no_permitida');
    end if;
  end if;
  insert into l1.respuesta_salida (tenant_id, event_id, worker_ref, sede_id, respuesta, categoria, respondida_por)
  values (s.tenant, p_event_id, e.worker_ref, w.sede_id, p_respuesta, p_categoria, s.actor)
  on conflict (tenant_id, event_id) do nothing;
  if not found then
    return jsonb_build_object('estado', 'ya_respondida');
  end if;
  return jsonb_build_object('estado', 'registrada');
end
$$;

-- ===========================================================================================
-- Funciones de la API: correcciones por adición
-- ===========================================================================================

create function l1.proponer_correccion(p_worker_ref uuid, p_tipo text, p_event_ref uuid, p_nueva_hora timestamptz,
                                       p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_orig record;
  v_orig_t timestamptz;
  v_ref timestamptz;
  v_pol jsonb;
  v_id uuid := gen_random_uuid();
begin
  w := l1.trabajador(s, p_worker_ref, true);
  if p_tipo is null or p_tipo not in ('anadir_entrada', 'anadir_salida', 'cambiar_hora', 'anular')
     or p_motivo is null or p_motivo not in ('olvido', 'error_hora', 'fallo_dispositivo', 'sin_red', 'salida_automatica', 'otro')
     or (p_tipo in ('cambiar_hora', 'anular') and p_event_ref is null)
     or ((p_tipo = 'anular') <> (p_nueva_hora is null)) then
    raise exception 'Corrección mal formada' using errcode = '22023';
  end if;
  if p_event_ref is not null then
    select ev.worker_ref, ev.t_wall, ev.event_type, ev.origen, ev.corrige_event_id into v_orig
      from ledger.evento_clave k
      join ledger.evento ev on ev.tenant_id = k.tenant_id and ev.seq = k.seq and ev.t_received = k.t_received
     where k.tenant_id = s.tenant and k.event_id = p_event_ref;
    if not found or v_orig.worker_ref <> p_worker_ref
       or v_orig.event_type not in ('entrada', 'salida', 'salida_automatica', 'correccion.anadir_entrada',
                                    'correccion.anadir_salida', 'correccion.cambiar_hora')
       or not l1.evento_cuenta(s.tenant, p_event_ref, v_orig.event_type, v_orig.origen, v_orig.corrige_event_id, p_worker_ref) then
      return l1.rechazo(s.tenant, 'correccion_rechazada', jsonb_build_object('event_ref', p_event_ref), s.actor,
                        'evento_no_corregible');
    end if;
    v_orig_t := v_orig.t_wall;
  end if;
  if p_nueva_hora is not null and p_nueva_hora > now() + interval '5 minutes' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'hora_futura');
  end if;
  -- M3 (D-073): la antigüedad se mide por la más antigua de las dos horas, y un cambio de hora no
  -- desplaza el evento más que lo que fija la plantilla.
  v_ref := least(v_orig_t, p_nueva_hora);
  v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
  if p_tipo = 'cambiar_hora'
     and abs(extract(epoch from p_nueva_hora - v_orig_t)) > l1.num(v_pol, 'correccion_desplazamiento_max_h') * 3600 then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'desplazamiento_excesivo');
  end if;
  if s.rol = 'operario' and v_ref < now() - make_interval(days => l1.num(v_pol, 'correccion_ventana_dias')::int) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'fuera_de_ventana');
  end if;
  insert into l1.correccion (id, tenant_id, worker_ref, sede_id, tipo, event_ref, nueva_hora, motivo, propuesta_por)
  values (v_id, s.tenant, p_worker_ref, w.sede_id, p_tipo, p_event_ref, p_nueva_hora, p_motivo, s.actor);
  return jsonb_build_object('estado', 'propuesta', 'id', v_id);
end
$$;

-- Segunda aprobación: otra persona, con rol de supervisor de la sede o administrador. Nadie
-- decide lo que propuso ni lo que afecta a su propia jornada (L1-F-13), y lo que supera el umbral
-- de antigüedad solo lo aprueba el administrador con segundo factor (L1-F-12). Aprobar añade un
-- evento al libro que referencia el original, que no cambia (L1-F-11).
create function l1.decidir_correccion(p_id uuid, p_decision text, p_motivo text default 'revisada') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l1.correccion;
  w core.trabajador;
  d l1.correccion_decision;
  v_orig_t timestamptz;
  v_ref timestamptz;
  v_pol jsonb;
  v_t timestamptz;
  v_ev uuid;
  v_res jsonb;
begin
  select * into c from l1.correccion x where x.tenant_id = s.tenant and x.id = p_id;
  if not found or s.rol not in ('supervisor', 'admin_tenant') then
    raise exception 'Sin permiso para decidir esta corrección' using errcode = '42501';
  end if;
  w := l1.trabajador(s, c.worker_ref, true);
  if p_decision is null or p_decision not in ('aprobada', 'rechazada') or coalesce(p_motivo, '') !~ '^[a-z][a-z0-9_]{1,39}$' then
    raise exception 'Decisión mal formada' using errcode = '22023';
  end if;
  select * into d from l1.correccion_decision x where x.correccion_id = c.id;
  if found then
    return jsonb_build_object('estado', 'ya_decidida', 'decision', d.decision);
  end if;
  if c.propuesta_por = s.actor then
    return l1.rechazo(s.tenant, 'correccion_autoaprobacion', jsonb_build_object('correccion_id', c.id), s.actor, 'autoaprobacion');
  end if;
  if w.user_id = s.usuario then
    return l1.rechazo(s.tenant, 'correccion_revision_propia', jsonb_build_object('correccion_id', c.id), s.actor, 'revision_propia');
  end if;
  if c.event_ref is not null then
    select ev.t_wall into v_orig_t
      from ledger.evento_clave k
      join ledger.evento ev on ev.tenant_id = k.tenant_id and ev.seq = k.seq and ev.t_received = k.t_received
     where k.tenant_id = s.tenant and k.event_id = c.event_ref;
  end if;
  v_ref := least(v_orig_t, c.nueva_hora);
  v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
  if p_decision = 'aprobada' and c.tipo = 'cambiar_hora'
     and abs(extract(epoch from c.nueva_hora - v_orig_t)) > l1.num(v_pol, 'correccion_desplazamiento_max_h') * 3600 then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'desplazamiento_excesivo');
  end if;
  if p_decision = 'aprobada' and v_ref < now() - make_interval(days => l1.num(v_pol, 'correccion_segunda_aprobacion_dias')::int)
     and not (s.rol = 'admin_tenant' and s.mfa) then
    return l1.rechazo(s.tenant, 'correccion_requiere_administrador', jsonb_build_object('correccion_id', c.id), s.actor,
                      'requiere_administrador');
  end if;
  if p_decision = 'aprobada' then
    v_t := case when c.tipo = 'anular' then v_orig_t else c.nueva_hora end;
    -- Identificador aleatorio (D-073): la propuesta es visible para el trabajador y un identificador
    -- derivado de ella le permitiría adelantarse con un evento de aparato y bloquear la aprobación.
    -- La decisión, única por propuesta, enlaza el corrector.
    v_ev := gen_random_uuid();
    v_res := l1.ingerir_servidor(s.tenant, v_ev, c.worker_ref, 'correccion.' || c.tipo, v_t, 'correccion', c.event_ref, s.actor);
    if v_res ->> 'estado' not in ('creado', 'duplicado') then
      raise exception 'El libro no admitió la corrección: %', v_res using errcode = '22023';
    end if;
  end if;
  insert into l1.correccion_decision (correccion_id, tenant_id, decision, motivo, decidida_por, evento_corrector)
  values (c.id, s.tenant, p_decision, p_motivo, s.actor, v_ev);
  perform dispositivos.auditar(s.tenant, s.usuario, 'correccion.' || p_decision, 'l1.correccion:' || c.id, null,
    jsonb_build_object('tipo', c.tipo, 'event_ref', c.event_ref, 'evento_corrector', v_ev));
  return jsonb_build_object('estado', p_decision, 'evento_corrector', v_ev);
end
$$;

-- ===========================================================================================
-- Funciones de la API: pases temporales
-- ===========================================================================================

-- Un pase de 1 a 24 horas lo emite el administrador del cliente con segundo factor. Crea el
-- trabajador temporal o renueva uno existente. El autorizante queda en el pase y en la auditoría.
create function l1.emitir_pase(p_sede uuid, p_horas int, p_motivo text, p_inicio timestamptz default null,
                               p_worker_ref uuid default null, p_usuario uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_inicio timestamptz := coalesce(p_inicio, clock_timestamp());
  v_fin timestamptz;
  w core.trabajador;
  v_id uuid := gen_random_uuid();
  v_hash bytea;
begin
  perform dispositivos.exigir_admin(s.tenant);
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if p_horas is null or p_horas < 1 or p_horas > 24 then
    return l1.rechazo(s.tenant, 'pase_rechazado', jsonb_build_object('horas', p_horas), s.actor, 'duracion_no_valida');
  end if;
  if p_motivo is null or p_motivo not in ('suplencia_urgente', 'refuerzo', 'otro') then
    raise exception 'Motivo no válido' using errcode = '22023';
  end if;
  if v_inicio < now() - interval '5 minutes' or v_inicio > now() + interval '7 days' then
    return l1.rechazo(s.tenant, 'pase_rechazado', jsonb_build_object('inicio', v_inicio), s.actor, 'inicio_no_valido');
  end if;
  v_fin := v_inicio + make_interval(hours => p_horas);
  if p_worker_ref is null then
    insert into core.trabajador (tenant_id, user_id, sede_id, estado, caduca_en)
    values (s.tenant, p_usuario, p_sede, 'temporal', v_fin) returning * into w;
  else
    select * into w from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
    if not found then
      raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
    end if;
    if w.estado <> 'temporal' then
      return l1.rechazo(s.tenant, 'pase_rechazado', jsonb_build_object('worker_ref', p_worker_ref), s.actor, 'no_es_temporal');
    end if;
  end if;
  v_hash := sha256(convert_to('KANTEN-PASE-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(s.tenant)
    || ledger.uuid_bytes(v_id) || ledger.uuid_bytes(w.worker_ref) || ledger.uuid_bytes(p_sede)
    || ledger.micros(v_inicio) || ledger.micros(v_fin) || ledger.campo(p_motivo) || ledger.opt_uuid(s.actor));
  insert into l1.pase_temporal (id, tenant_id, trabajador_id, worker_ref, sede_id, inicio, fin, motivo, autorizado_por, hash)
  values (v_id, s.tenant, w.id, w.worker_ref, p_sede, v_inicio, v_fin, p_motivo, s.actor, v_hash);
  if p_worker_ref is not null and (w.caduca_en is null or w.caduca_en < v_fin) then
    update core.trabajador set caduca_en = v_fin where id = w.id;
  end if;
  perform dispositivos.auditar(s.tenant, s.usuario, 'pase.emitir', 'l1.pase_temporal:' || v_id, null,
    jsonb_build_object('worker_ref', w.worker_ref, 'sede_id', p_sede, 'inicio', v_inicio, 'fin', v_fin,
                       'motivo', p_motivo, 'hash', encode(v_hash, 'hex')));
  return jsonb_build_object('estado', 'emitido', 'pase_id', v_id, 'worker_ref', w.worker_ref, 'fin', v_fin,
                            'hash', encode(v_hash, 'hex'));
end
$$;

-- La caducidad de un trabajador con pase no se amplía por encima de lo autorizado: solo otro
-- pase la amplía. Acortarla sí se puede. Vive en core, junto a la tabla que protege, para que una
-- copia de core se restaure sin depender de l1 (scripts/db-test-restauracion.sh).
-- M1 (D-073): también en la inserción y en los cambios de estado. Por la vía directa de la API
-- (quien escribe no es el dueño de la tabla, es decir, no es una función del servidor) nadie crea
-- un temporal ni devuelve a alguien a temporal: un temporal solo nace de l1.emitir_pase, que deja
-- el pase y su autorizante. Salir de temporal (baja o contrato) sí se puede. Las funciones del
-- servidor tampoco pasan a temporal a nadie con una caducidad que ningún pase cubra, ni crean un
-- temporal con una caducidad mayor que la que un pase admite (inicio hasta siete días después más
-- 24 horas). La función es SECURITY INVOKER para ver el rol real que escribe; solo consulta l1
-- en la vía de las funciones del servidor, que sí pueden leerlo.
create function core.proteger_caducidad_pase() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
declare
  v_max timestamptz;
  v_interno boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_class c where c.oid = tg_relid)
                       or (select r.rolsuper from pg_roles r where r.rolname = current_user);
  v_a_temporal boolean := new.estado = 'temporal' and (tg_op = 'INSERT' or old.estado is distinct from 'temporal');
begin
  if not v_interno then
    if v_a_temporal then
      raise exception 'Un trabajador temporal solo nace de un pase (l1.emitir_pase)' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and new.estado = 'temporal'
       and (new.caduca_en is null or new.caduca_en > old.caduca_en) then
      raise exception 'La caducidad de un pase solo se amplía con otro pase' using errcode = '42501';
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.estado = 'temporal' and new.caduca_en > clock_timestamp() + interval '7 days 24 hours' then
      raise exception 'Un temporal no se crea con una caducidad que ningún pase admite' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.estado = 'temporal' and (v_a_temporal or new.caduca_en is distinct from old.caduca_en) then
    select max(p.fin) into v_max from l1.pase_temporal p where p.tenant_id = old.tenant_id and p.trabajador_id = old.id;
    if (v_a_temporal and v_max is null) or (v_max is not null and (new.caduca_en is null or new.caduca_en > v_max)) then
      raise exception 'La caducidad de un pase solo se amplía con otro pase' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;
create trigger proteger_caducidad_pase before insert or update on core.trabajador
  for each row execute function core.proteger_caducidad_pase();
revoke all on function core.proteger_caducidad_pase() from public, anon, authenticated, service_role;

-- ===========================================================================================
-- Funciones de la API: cuadrantes
-- ===========================================================================================

create function l4.crear_cuadrante(p_sede uuid, p_desde date, p_hasta date) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := gen_random_uuid();
begin
  perform l4.exigir_sede(s, p_sede);
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta > p_desde + 62 then
    raise exception 'Periodo no válido' using errcode = '22023';
  end if;
  insert into l4.cuadrante (id, tenant_id, sede_id, desde, hasta, creado_por) values (v_id, s.tenant, p_sede, p_desde, p_hasta, s.actor);
  return v_id;
end
$$;

create function l4.poner_celda(p_cuadrante uuid, p_worker_ref uuid, p_inicio timestamptz, p_fin timestamptz) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  w core.trabajador;
  v_id uuid := gen_random_uuid();
begin
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, c.sede_id);
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
  if not found or w.sede_id is distinct from c.sede_id then
    raise exception 'El trabajador no es de la sede del cuadrante' using errcode = '42501';
  end if;
  if p_inicio is null or p_fin is null or p_fin <= p_inicio or p_fin > p_inicio + interval '24 hours'
     or p_inicio::date < c.desde - 1 or p_inicio::date > c.hasta + 1 then
    raise exception 'Turno fuera del periodo o mal formado' using errcode = '22023';
  end if;
  insert into l4.celda_borrador (id, tenant_id, cuadrante_id, sede_id, worker_ref, inicio, fin, creada_por)
  values (v_id, s.tenant, c.id, c.sede_id, p_worker_ref, p_inicio, p_fin, s.actor);
  return v_id;
end
$$;

create function l4.quitar_celda(p_celda uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  b l4.celda_borrador;
begin
  select * into b from l4.celda_borrador x where x.tenant_id = s.tenant and x.id = p_celda;
  if not found then
    raise exception 'La celda no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, b.sede_id);
  delete from l4.celda_borrador where id = b.id;
  return true;
end
$$;

-- Nueva versión publicada a partir de una lista de turnos. Interna.
create function l4.publicar_version(p_tenant uuid, p_cuadrante uuid, p_origen text, p_actor uuid, p_turnos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c l4.cuadrante;
  v_num int;
  v_prev bytea;
  v_t timestamptz := clock_timestamp();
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
  v_num := v_num + 1;
  select coalesce(string_agg(format('%s|%s|%s|%s', x ->> 'turno_ref', x ->> 'worker_ref',
                    encode(ledger.micros((x ->> 'inicio')::timestamptz), 'hex'), encode(ledger.micros((x ->> 'fin')::timestamptz), 'hex')),
                    ';' order by x ->> 'turno_ref'), '')
    into v_cont from jsonb_array_elements(p_turnos) x;
  v_hash := sha256(convert_to('KANTEN-CUADRANTE-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant)
    || ledger.uuid_bytes(p_cuadrante) || int4send(v_num) || v_prev || ledger.micros(v_t) || ledger.opt_uuid(p_actor)
    || ledger.campo(p_origen) || ledger.campo(v_cont));
  insert into l4.cuadrante_version (tenant_id, cuadrante_id, numero, origen, publicada_por, publicada_en, n_turnos, prev_hash, hash)
  values (p_tenant, p_cuadrante, v_num, p_origen, p_actor, v_t, v_n, v_prev, v_hash);
  insert into l4.turno_asignado (tenant_id, cuadrante_id, numero, sede_id, turno_ref, worker_ref, inicio, fin)
  select p_tenant, p_cuadrante, v_num, c.sede_id, (x ->> 'turno_ref')::uuid, (x ->> 'worker_ref')::uuid,
         (x ->> 'inicio')::timestamptz, (x ->> 'fin')::timestamptz
    from jsonb_array_elements(p_turnos) x;
  -- La publicación queda registrada como evento en la cadena inmutable de auditoría del cliente.
  perform ledger.registrar_auditoria(p_tenant, p_actor, 'cuadrante.' || p_origen, 'l4.cuadrante:' || p_cuadrante, null,
    jsonb_build_object('numero', v_num, 'n_turnos', v_n, 'hash', encode(v_hash, 'hex'))::text);
  return jsonb_build_object('numero', v_num, 'hash', encode(v_hash, 'hex'), 'n_turnos', v_n);
end
$$;

-- Publicar: nada llega a la persona hasta aquí. Los avisos de descanso y de ausencias son
-- orientativos y no impiden publicar (RQ-L4-05).
create function l4.publicar_cuadrante(p_cuadrante uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  v_turnos jsonb;
  v_res jsonb;
  v_avisos jsonb := '[]';
  w uuid;
  v_chk jsonb;
  a record;
begin
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, c.sede_id);
  select coalesce(jsonb_agg(jsonb_build_object('turno_ref', b.id, 'worker_ref', b.worker_ref, 'inicio', b.inicio, 'fin', b.fin)), '[]')
    into v_turnos from l4.celda_borrador b where b.tenant_id = s.tenant and b.cuadrante_id = c.id;
  v_res := l4.publicar_version(s.tenant, c.id, 'publicacion', s.actor, v_turnos);
  for w in select distinct b.worker_ref from l4.celda_borrador b where b.tenant_id = s.tenant and b.cuadrante_id = c.id loop
    v_chk := l4.comprobar_descanso(s.tenant, c.sede_id, w, '[]', '{}');
    if not (v_chk ->> 'ok')::boolean then
      v_avisos := v_avisos || jsonb_build_object('worker_ref', w, 'aviso', 'descanso', 'infracciones', v_chk -> 'infracciones');
    end if;
    for a in select x.id from l4.ausencia x
              where x.tenant_id = s.tenant and x.worker_ref = w
                and exists (select 1 from l4.ausencia_estado e where e.ausencia_id = x.id and e.estado in ('aprobada', 'declarada'))
                and not exists (select 1 from l4.ausencia_estado e where e.ausencia_id = x.id and e.estado = 'cancelada') loop
      v_chk := l4.choques(s.tenant, a.id);
      if jsonb_array_length(v_chk) > 0 then
        v_avisos := v_avisos || jsonb_build_object('worker_ref', w, 'aviso', 'ausencia', 'choques', v_chk);
      end if;
    end loop;
  end loop;
  return jsonb_build_object('estado', 'publicado') || v_res || jsonb_build_object('avisos', v_avisos);
end
$$;

-- ===========================================================================================
-- Funciones de la API: ofertas e intercambios
-- ===========================================================================================

-- M2 (D-073): una cuenta puede tener varias fichas de trabajador (por ejemplo una fija y otra de
-- otra sede). Ser parte de una oferta se decide por la cuenta, no por la ficha más antigua.
create function l4.es_parte(s l1.sesion, p_workers uuid[]) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select exists (select 1 from core.trabajador t
                  where t.tenant_id = s.tenant and t.worker_ref = any (p_workers) and t.user_id = s.usuario)
$$;

create function l4.ofrecer_turno(p_turno_ref uuid, p_tipo text, p_contraparte uuid default null,
                                 p_turno_contraparte uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t l4.turno_asignado;
  tc l4.turno_asignado;
  v_id uuid := gen_random_uuid();
begin
  select * into t from l4.turnos_vigentes(s.tenant) x where x.turno_ref = p_turno_ref;
  if not found then
    raise exception 'El turno no está publicado en el cliente' using errcode = '42501';
  end if;
  perform l1.trabajador(s, t.worker_ref, true);
  if p_tipo is null or p_tipo not in ('cesion', 'intercambio') or (p_tipo = 'intercambio') <> (p_turno_contraparte is not null) then
    raise exception 'Oferta mal formada' using errcode = '22023';
  end if;
  if t.inicio <= now() then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'turno_pasado');
  end if;
  if p_tipo = 'intercambio' then
    select * into tc from l4.turnos_vigentes(s.tenant) x where x.turno_ref = p_turno_contraparte;
    if not found or tc.worker_ref is distinct from p_contraparte or tc.sede_id <> t.sede_id or tc.inicio <= now() then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'turno_contraparte_no_valido');
    end if;
  elsif p_contraparte is not null and not exists (select 1 from core.trabajador x where x.tenant_id = s.tenant
                                                    and x.worker_ref = p_contraparte and x.sede_id = t.sede_id) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'contraparte_no_valida');
  end if;
  if p_contraparte = t.worker_ref then
    raise exception 'La contraparte no puede ser quien ofrece' using errcode = '22023';
  end if;
  insert into l4.oferta (id, tenant_id, sede_id, cuadrante_id, turno_ref, ofrece, tipo, contraparte, turno_contraparte, creada_por)
  values (v_id, s.tenant, t.sede_id, t.cuadrante_id, t.turno_ref, t.worker_ref, p_tipo, p_contraparte, p_turno_contraparte, s.actor);
  return jsonb_build_object('estado', 'ofrecida', 'id', v_id);
end
$$;

-- Comprueba descanso y solapamiento de las dos partes como quedarían tras la oferta.
create function l4.comprobar_oferta(p_tenant uuid, o l4.oferta, p_acepta uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t l4.turno_asignado;
  tc l4.turno_asignado;
  v_a jsonb;
  v_b jsonb := jsonb_build_object('ok', true);
begin
  select * into t from l4.turnos_vigentes(p_tenant) x where x.turno_ref = o.turno_ref;
  if not found or t.worker_ref <> o.ofrece then
    return jsonb_build_object('ok', false, 'motivo', 'turno_cambiado');
  end if;
  if o.tipo = 'intercambio' then
    select * into tc from l4.turnos_vigentes(p_tenant) x where x.turno_ref = o.turno_contraparte;
    if not found or tc.worker_ref <> p_acepta then
      return jsonb_build_object('ok', false, 'motivo', 'turno_cambiado');
    end if;
    v_a := l4.comprobar_descanso(p_tenant, o.sede_id, p_acepta,
             jsonb_build_array(jsonb_build_object('inicio', t.inicio, 'fin', t.fin)), array[tc.turno_ref]);
    v_b := l4.comprobar_descanso(p_tenant, o.sede_id, o.ofrece,
             jsonb_build_array(jsonb_build_object('inicio', tc.inicio, 'fin', tc.fin)), array[t.turno_ref]);
  else
    v_a := l4.comprobar_descanso(p_tenant, o.sede_id, p_acepta,
             jsonb_build_array(jsonb_build_object('inicio', t.inicio, 'fin', t.fin)), '{}');
  end if;
  return jsonb_build_object('ok', (v_a ->> 'ok')::boolean and (v_b ->> 'ok')::boolean, 'acepta', v_a, 'ofrece', v_b);
end
$$;

-- Aceptar: la persona que recibe el turno. Antes de aceptar se comprueba la regla de descanso;
-- si no se cumple, la aceptación no vale y queda registrada como no válida.
create function l4.aceptar_oferta(p_oferta uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  o l4.oferta;
  v_yo uuid;
  w core.trabajador;
  v_chk jsonb;
begin
  select * into o from l4.oferta x where x.tenant_id = s.tenant and x.id = p_oferta;
  if not found then
    raise exception 'La oferta no existe en el cliente' using errcode = '42501';
  end if;
  -- La ficha con la que acepta es la de la cuenta en la sede de la oferta (la contraparte, si la
  -- oferta la nombra), y nadie acepta una oferta propia aunque la haga con otra ficha.
  select t.worker_ref into v_yo from core.trabajador t
   where t.tenant_id = s.tenant and t.user_id = s.usuario and t.estado <> 'baja'
     and t.sede_id = o.sede_id
     and (o.contraparte is null or t.worker_ref = o.contraparte)
   order by t.creado_en, t.worker_ref
   limit 1;
  if v_yo is null then
    raise exception 'Solo acepta un trabajador de la sede al que va la oferta' using errcode = '42501';
  end if;
  w := l1.trabajador(s, v_yo, true);
  if l4.es_parte(s, array[o.ofrece]) or (o.contraparte is not null and v_yo <> o.contraparte)
     or w.sede_id is distinct from o.sede_id then
    raise exception 'Esta oferta no es para quien la acepta' using errcode = '42501';
  end if;
  if exists (select 1 from l4.oferta_estado e where e.oferta_id = o.id and e.estado in ('aceptada', 'aprobada', 'rechazada')) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'oferta_cerrada');
  end if;
  v_chk := l4.comprobar_oferta(s.tenant, o, v_yo);
  if not (v_chk ->> 'ok')::boolean then
    insert into l4.oferta_estado (tenant_id, oferta_id, sede_id, estado, acepta, por, comprobacion)
    values (s.tenant, o.id, o.sede_id, 'no_valida', v_yo, s.actor, v_chk);
    perform ledger.registrar_rechazo(s.tenant, 'oferta_incumple_descanso', jsonb_build_object('oferta_id', o.id), s.actor);
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'descanso_insuficiente', 'comprobacion', v_chk);
  end if;
  insert into l4.oferta_estado (tenant_id, oferta_id, sede_id, estado, acepta, por, comprobacion)
  values (s.tenant, o.id, o.sede_id, 'aceptada', v_yo, s.actor, v_chk);
  return jsonb_build_object('estado', 'aceptada', 'comprobacion', v_chk);
end
$$;

-- Aprobar o rechazar una oferta aceptada: supervisor de la sede o administrador, que no sea parte.
-- Al aprobar se vuelve a comprobar el descanso y se publica una versión nueva del cuadrante.
create function l4.decidir_oferta(p_oferta uuid, p_decision text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  o l4.oferta;
  ac l4.oferta_estado;
  v_chk jsonb;
  v_turnos jsonb;
  v_res jsonb;
  v_cuad_otro uuid;
begin
  select * into o from l4.oferta x where x.tenant_id = s.tenant and x.id = p_oferta;
  if not found then
    raise exception 'La oferta no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, o.sede_id);
  -- M8 (D-073): se bloquean primero las cabeceras de los cuadrantes afectados, en orden, para que
  -- dos decisiones simultáneas no lean la misma versión y una deshaga la otra al publicar.
  if o.tipo = 'intercambio' then
    select x.cuadrante_id into v_cuad_otro from l4.turno_asignado x
     where x.tenant_id = s.tenant and x.turno_ref = o.turno_contraparte limit 1;
  end if;
  perform 1 from l4.cuadrante c
   where c.tenant_id = s.tenant and c.id in (o.cuadrante_id, v_cuad_otro)
   order by c.id
     for update;
  if p_decision is null or p_decision not in ('aprobada', 'rechazada') then
    raise exception 'Decisión mal formada' using errcode = '22023';
  end if;
  select * into ac from l4.oferta_estado e where e.oferta_id = o.id and e.estado = 'aceptada';
  if not found or exists (select 1 from l4.oferta_estado e where e.oferta_id = o.id and e.estado in ('aprobada', 'rechazada')) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'oferta_no_aceptada_o_cerrada');
  end if;
  if l4.es_parte(s, array[o.ofrece, ac.acepta]) then
    return l1.rechazo(s.tenant, 'oferta_autoaprobacion', jsonb_build_object('oferta_id', o.id), s.actor, 'autoaprobacion');
  end if;
  if p_decision = 'aprobada' then
    v_chk := l4.comprobar_oferta(s.tenant, o, ac.acepta);
    if not (v_chk ->> 'ok')::boolean then
      return jsonb_build_object('estado', 'rechazado', 'motivo', coalesce(v_chk ->> 'motivo', 'descanso_insuficiente'),
                                'comprobacion', v_chk);
    end if;
    select jsonb_agg(jsonb_build_object('turno_ref', t.turno_ref,
             'worker_ref', case when t.turno_ref = o.turno_ref then ac.acepta
                                when t.turno_ref = o.turno_contraparte then o.ofrece
                                else t.worker_ref end,
             'inicio', t.inicio, 'fin', t.fin))
      into v_turnos from l4.turnos_vigentes(s.tenant) t where t.cuadrante_id = o.cuadrante_id;
    v_res := l4.publicar_version(s.tenant, o.cuadrante_id, case o.tipo when 'cesion' then 'oferta' else 'intercambio' end,
                                 s.actor, v_turnos);
    -- Si otro cuadrante contiene el turno de la contraparte, también cambia.
    if o.tipo = 'intercambio' and not exists (select 1 from l4.turnos_vigentes(s.tenant) t
                                               where t.cuadrante_id = o.cuadrante_id and t.turno_ref = o.turno_contraparte) then
      select jsonb_agg(jsonb_build_object('turno_ref', t.turno_ref,
               'worker_ref', case when t.turno_ref = o.turno_contraparte then o.ofrece else t.worker_ref end,
               'inicio', t.inicio, 'fin', t.fin))
        into v_turnos from l4.turnos_vigentes(s.tenant) t
       where t.cuadrante_id = (select x.cuadrante_id from l4.turnos_vigentes(s.tenant) x where x.turno_ref = o.turno_contraparte);
      perform l4.publicar_version(s.tenant, (select x.cuadrante_id from l4.turnos_vigentes(s.tenant) x where x.turno_ref = o.turno_contraparte),
                                  'intercambio', s.actor, v_turnos);
    end if;
    -- El borrador sigue al publicado, para que la próxima publicación no deshaga el cambio.
    update l4.celda_borrador b set worker_ref = case when b.id = o.turno_ref then ac.acepta else o.ofrece end
     where b.tenant_id = s.tenant and b.id in (o.turno_ref, o.turno_contraparte);
  end if;
  insert into l4.oferta_estado (tenant_id, oferta_id, sede_id, estado, acepta, por, comprobacion)
  values (s.tenant, o.id, o.sede_id, p_decision, ac.acepta, s.actor, v_chk);
  return jsonb_build_object('estado', p_decision) || coalesce(v_res, '{}'::jsonb);
end
$$;

-- ===========================================================================================
-- Funciones de la API: ausencias
-- ===========================================================================================

create function l4.asignar_saldo(p_worker_ref uuid, p_categoria text, p_dias numeric) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_pol jsonb;
begin
  perform dispositivos.exigir_admin(s.tenant);
  w := l1.trabajador(s, p_worker_ref, true);
  v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
  if not coalesce(v_pol -> 'valores' -> 'ausencia_categorias_con_saldo' ? p_categoria, false) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'categoria_sin_saldo');
  end if;
  if p_dias is null or p_dias = 0 or abs(p_dias) > 366 then
    raise exception 'Cantidad no válida' using errcode = '22023';
  end if;
  perform l4.apuntar(s.tenant, p_worker_ref, w.sede_id, case when p_dias > 0 then 'devengo' else 'ajuste' end,
                     p_categoria, p_dias, null, s.actor);
  perform dispositivos.auditar(s.tenant, s.usuario, 'ausencia.asignar_saldo', 'l4.saldo:' || p_worker_ref, null,
    jsonb_build_object('categoria', p_categoria, 'dias', p_dias));
  return jsonb_build_object('estado', 'asignado', 'saldo', l4.saldo(s.tenant, p_worker_ref, p_categoria));
end
$$;

create function l4.saldo_ausencia(p_worker_ref uuid, p_categoria text) returns numeric
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  -- M9 (D-073): el dispatcher no ve ausencias, y tampoco sus saldos.
  if s.rol = 'dispatcher' then
    raise exception 'El dispatcher no consulta ausencias' using errcode = '42501';
  end if;
  perform l1.trabajador(s, p_worker_ref, false);
  return l4.saldo(s.tenant, p_worker_ref, p_categoria);
end
$$;

-- Clases: «solicitada» la pide la persona (o el administrador por ella) y consume saldo al
-- aprobarse; «indisponibilidad» la declara la persona, no consume saldo ni necesita aprobación;
-- «registrada» la anota el administrador (baja o ausencia justificada), sin saldo.
create function l4.solicitar_ausencia(p_worker_ref uuid, p_clase text, p_categoria text, p_desde date, p_hasta date,
                                      p_dias numeric default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_pol jsonb;
  v_dias numeric;
  v_id uuid := gen_random_uuid();
  v_avisos jsonb := '[]';
begin
  w := l1.trabajador(s, p_worker_ref, true);
  if p_clase is null or p_clase not in ('solicitada', 'indisponibilidad', 'registrada') or p_desde is null or p_hasta is null
     or p_hasta < p_desde or p_hasta > p_desde + 366 then
    raise exception 'Ausencia mal formada' using errcode = '22023';
  end if;
  if p_clase = 'registrada' and s.rol <> 'admin_tenant' then
    raise exception 'Solo el administrador registra bajas y ausencias justificadas' using errcode = '42501';
  end if;
  if p_clase in ('solicitada', 'indisponibilidad') and s.rol not in ('operario', 'admin_tenant') and w.user_id is distinct from s.usuario then
    raise exception 'La pide la propia persona o el administrador' using errcode = '42501';
  end if;
  -- M4 (D-073): con fechas pasadas solo registra el administrador, de modo que nadie se reserva a
  -- posteriori un día ya disfrutado sin que lo vea quien administra.
  if p_desde < current_date and s.rol <> 'admin_tenant' then
    return l1.rechazo(s.tenant, 'ausencia_fecha_pasada', jsonb_build_object('worker_ref', p_worker_ref, 'desde', p_desde),
                      s.actor, 'fecha_pasada_requiere_administrador');
  end if;
  -- M5 (D-073): los días de una ausencia solicitada van de medio día al número de días del rango.
  v_dias := coalesce(p_dias, (p_hasta - p_desde + 1)::numeric);
  if p_clase = 'solicitada' and (v_dias < 0.5 or v_dias > (p_hasta - p_desde + 1)) then
    raise exception 'Días no válidos: entre 0,5 y los días del rango' using errcode = '22023';
  end if;
  if p_clase = 'solicitada' then
    v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
    if not coalesce(v_pol -> 'valores' -> 'ausencia_categorias_con_saldo' ? p_categoria, false) then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'categoria_sin_saldo');
    end if;
  end if;
  insert into l4.ausencia (id, tenant_id, worker_ref, sede_id, clase, categoria, desde, hasta, dias, creada_por)
  values (v_id, s.tenant, p_worker_ref, w.sede_id, p_clase,
          case when p_clase = 'indisponibilidad' then 'no_disponible' else p_categoria end,
          p_desde, p_hasta, case when p_clase = 'solicitada' then v_dias else 0 end, s.actor);
  if p_clase <> 'solicitada' then
    insert into l4.ausencia_estado (tenant_id, ausencia_id, sede_id, worker_ref, estado, por)
    values (s.tenant, v_id, w.sede_id, p_worker_ref, 'declarada', s.actor);
    perform l4.apuntar(s.tenant, p_worker_ref, w.sede_id, case p_clase when 'indisponibilidad' then 'indisponibilidad' else 'registro' end,
                       case when p_clase = 'indisponibilidad' then 'no_disponible' else p_categoria end, 0, v_id, s.actor);
  end if;
  v_avisos := l4.choques(s.tenant, v_id);
  return jsonb_build_object('estado', case when p_clase = 'solicitada' then 'solicitada' else 'declarada' end, 'id', v_id,
    'avisos', v_avisos,
    'saldo', case when p_clase = 'solicitada' then l4.saldo(s.tenant, p_worker_ref, p_categoria) end);
end
$$;

-- Aprobar o rechazar (solo «solicitada», otra persona con rol suficiente) y cancelar (la propia
-- persona o el administrador). Aprobar reserva el saldo; cancelar lo devuelve.
create function l4.decidir_ausencia(p_id uuid, p_decision text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a l4.ausencia;
  w core.trabajador;
  v_estado text;
  v_saldo numeric;
  v_avisos jsonb := '[]';
begin
  select * into a from l4.ausencia x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then
    raise exception 'La ausencia no existe en el cliente' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('aprobada', 'rechazada', 'cancelada') then
    raise exception 'Decisión mal formada' using errcode = '22023';
  end if;
  select e.estado into v_estado from l4.ausencia_estado e where e.ausencia_id = a.id order by e.id desc limit 1;
  if p_decision in ('aprobada', 'rechazada') then
    if s.rol not in ('supervisor', 'admin_tenant') then
      raise exception 'Solo el supervisor o el administrador deciden' using errcode = '42501';
    end if;
    w := l1.trabajador(s, a.worker_ref, true);
    if a.clase <> 'solicitada' or v_estado is not null then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'no_pendiente');
    end if;
    if a.creada_por = s.actor or w.user_id = s.usuario then
      return l1.rechazo(s.tenant, 'ausencia_autoaprobacion', jsonb_build_object('ausencia_id', a.id), s.actor, 'autoaprobacion');
    end if;
    if p_decision = 'aprobada' then
      perform ledger.bloquear_tenant(s.tenant);
      v_saldo := l4.saldo(s.tenant, a.worker_ref, a.categoria);
      if v_saldo < a.dias then
        return jsonb_build_object('estado', 'rechazado', 'motivo', 'saldo_insuficiente', 'saldo', v_saldo);
      end if;
      perform l4.apuntar(s.tenant, a.worker_ref, a.sede_id, 'reserva', a.categoria, -a.dias, a.id, s.actor);
    end if;
  else
    w := l1.trabajador(s, a.worker_ref, true);
    if v_estado in ('rechazada', 'cancelada') then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'ya_cerrada');
    end if;
    -- M4 (D-073): una ausencia ya empezada o disfrutada solo la cancela otra persona, supervisor de
    -- la sede o administrador con segundo factor, porque cancelarla devuelve saldo. Antes de
    -- empezar la cancela la propia persona o el administrador.
    if a.desde <= current_date then
      if w.user_id is not distinct from s.usuario then
        return l1.rechazo(s.tenant, 'ausencia_cancelacion_propia', jsonb_build_object('ausencia_id', a.id), s.actor,
                          'cancelacion_requiere_segunda_persona');
      end if;
      if s.rol not in ('supervisor', 'admin_tenant') then
        raise exception 'Una ausencia ya empezada la cancela el supervisor o el administrador' using errcode = '42501';
      end if;
    elsif not (w.user_id = s.usuario or (s.rol = 'admin_tenant' and s.mfa)) then
      raise exception 'Cancela la propia persona o el administrador' using errcode = '42501';
    end if;
    perform l4.apuntar(s.tenant, a.worker_ref, a.sede_id, 'reversion', a.categoria,
                       case when v_estado = 'aprobada' and a.clase = 'solicitada' then a.dias else 0 end, a.id, s.actor);
  end if;
  insert into l4.ausencia_estado (tenant_id, ausencia_id, sede_id, worker_ref, estado, por)
  values (s.tenant, a.id, a.sede_id, a.worker_ref, p_decision, s.actor);
  if p_decision = 'aprobada' then
    v_avisos := l4.choques(s.tenant, a.id);
  end if;
  perform dispositivos.auditar(s.tenant, s.usuario, 'ausencia.' || p_decision, 'l4.ausencia:' || a.id, null,
    jsonb_build_object('clase', a.clase, 'categoria', a.categoria, 'dias', a.dias));
  return jsonb_build_object('estado', p_decision, 'saldo', l4.saldo(s.tenant, a.worker_ref, a.categoria), 'avisos', v_avisos);
end
$$;

-- Adjunto: solo huella y referencia del objeto cifrado. Lo sube la persona o el administrador con
-- segundo factor; lo leen solo ellos; se borra cuando lo pide la supresión o vence la retención.
create function l4.registrar_adjunto(p_ausencia uuid, p_huella bytea, p_objeto text) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a l4.ausencia;
  w core.trabajador;
  v_pol jsonb;
  v_id uuid := gen_random_uuid();
begin
  select * into a from l4.ausencia x where x.tenant_id = s.tenant and x.id = p_ausencia;
  if not found then
    raise exception 'La ausencia no existe en el cliente' using errcode = '42501';
  end if;
  w := l1.trabajador(s, a.worker_ref, true);
  if not (w.user_id = s.usuario or (s.rol = 'admin_tenant' and s.mfa)) then
    raise exception 'Solo la propia persona o el administrador con segundo factor' using errcode = '42501';
  end if;
  -- M10 (D-073): la referencia va bajo el prefijo del cliente, sin «..», sin «//» ni ruta absoluta.
  if p_huella is null or octet_length(p_huella) <> 32 or coalesce(p_objeto, '') !~ '^[A-Za-z0-9_./-]{1,200}$'
     or left(p_objeto, 37) <> s.tenant::text || '/' or position('..' in p_objeto) > 0 or position('//' in p_objeto) > 0 then
    raise exception 'Adjunto mal formado' using errcode = '22023';
  end if;
  v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
  insert into l4.ausencia_adjunto (id, tenant_id, ausencia_id, worker_ref, huella, objeto, retener_hasta, subido_por)
  values (v_id, s.tenant, a.id, a.worker_ref, p_huella, p_objeto,
          (a.hasta + make_interval(years => l1.num(v_pol, 'retencion_ausencias_anios')::int))::date, s.actor);
  return v_id;
end
$$;

create function l4.borrar_adjunto(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  x l4.ausencia_adjunto;
begin
  select * into x from l4.ausencia_adjunto j where j.tenant_id = s.tenant and j.id = p_id;
  if not found or not (s.rol = 'admin_tenant' and s.mfa) then
    raise exception 'Solo el administrador con segundo factor borra adjuntos' using errcode = '42501';
  end if;
  delete from l4.ausencia_adjunto where id = x.id;
  perform dispositivos.auditar(s.tenant, s.usuario, 'ausencia.borrar_adjunto', 'l4.ausencia_adjunto:' || x.id, null,
    jsonb_build_object('ausencia_id', x.ausencia_id));
  return true;
end
$$;

-- ===========================================================================================
-- Permisos y RLS
-- ===========================================================================================

revoke all on all tables in schema l1, l4 from public, anon, authenticated, service_role;
revoke all on all functions in schema l1, l4 from public, anon, authenticated, service_role;

grant execute on function l1.publicar_politica(jsonb, uuid, timestamptz, text) to authenticated;
grant execute on function l1.mi_politica(uuid, timestamptz) to authenticated;
grant execute on function l1.mi_jornada(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function l1.responder_salida(uuid, text, text) to authenticated;
grant execute on function l1.proponer_correccion(uuid, text, uuid, timestamptz, text) to authenticated;
grant execute on function l1.decidir_correccion(uuid, text, text) to authenticated;
grant execute on function l1.emitir_pase(uuid, int, text, timestamptz, uuid, uuid) to authenticated;

grant execute on function l4.es_vigente(uuid, uuid, int) to authenticated;
grant execute on function l4.crear_cuadrante(uuid, date, date) to authenticated;
grant execute on function l4.poner_celda(uuid, uuid, timestamptz, timestamptz) to authenticated;
grant execute on function l4.quitar_celda(uuid) to authenticated;
grant execute on function l4.publicar_cuadrante(uuid) to authenticated;
grant execute on function l4.ofrecer_turno(uuid, text, uuid, uuid) to authenticated;
grant execute on function l4.aceptar_oferta(uuid) to authenticated;
grant execute on function l4.decidir_oferta(uuid, text) to authenticated;
grant execute on function l4.asignar_saldo(uuid, text, numeric) to authenticated;
grant execute on function l4.saldo_ausencia(uuid, text) to authenticated;
grant execute on function l4.solicitar_ausencia(uuid, text, text, date, date, numeric) to authenticated;
grant execute on function l4.decidir_ausencia(uuid, text) to authenticated;
grant execute on function l4.registrar_adjunto(uuid, bytea, text) to authenticated;
grant execute on function l4.borrar_adjunto(uuid) to authenticated;

grant select on l1.politica_version, l1.respuesta_salida, l1.alerta, l1.correccion, l1.correccion_decision,
                l1.pase_temporal to authenticated;
grant select on l4.cuadrante, l4.celda_borrador, l4.cuadrante_version, l4.turno_asignado, l4.oferta, l4.oferta_estado,
                l4.ausencia, l4.ausencia_estado, l4.ausencia_apunte, l4.ausencia_adjunto to authenticated;

do $$
declare t text;
begin
  foreach t in array array['l1.politica_version', 'l1.respuesta_salida', 'l1.alerta', 'l1.correccion',
                           'l1.correccion_decision', 'l1.pase_temporal', 'l4.cuadrante', 'l4.celda_borrador',
                           'l4.cuadrante_version', 'l4.turno_asignado', 'l4.oferta', 'l4.oferta_estado', 'l4.ausencia',
                           'l4.ausencia_estado', 'l4.ausencia_apunte', 'l4.ausencia_adjunto'] loop
    execute format('alter table %s enable row level security', t);
  end loop;
end $$;

-- Política: las plantillas de plataforma las lee cualquier usuario con cliente; las del cliente,
-- su cliente (el teléfono las descarga para trabajar sin red).
create policy politica_leer on l1.politica_version for select to authenticated
  using ((tenant_id is null and app.current_tenant_id() is not null) or app.en_mi_tenant(tenant_id)
         or app.soporte_abierto(tenant_id));

-- Lo de un trabajador: el administrador y el dispatcher, todo el cliente; el supervisor, sus
-- sedes; el operario, lo suyo.
create policy respuesta_salida_leer on l1.respuesta_salida for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or (app.current_rol() = 'operario' and exists (select 1 from core.trabajador t where t.tenant_id = respuesta_salida.tenant_id
                     and t.worker_ref = respuesta_salida.worker_ref and t.user_id = auth.uid()))));

-- M9 (D-073): el dispatcher no ve las alertas de choque con una ausencia, que revelan quién está
-- ausente y la ausencia concreta.
create policy alerta_leer on l1.alerta for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() = 'admin_tenant'
              or (app.current_rol() = 'dispatcher' and tipo <> 'ausencia_choca_turno')
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))));

create policy correccion_leer on l1.correccion for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or (app.current_rol() = 'operario' and exists (select 1 from core.trabajador t where t.tenant_id = correccion.tenant_id
                     and t.worker_ref = correccion.worker_ref and t.user_id = auth.uid()))));

create policy correccion_decision_leer on l1.correccion_decision for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and exists (select 1 from l1.correccion c where c.tenant_id = correccion_decision.tenant_id
                       and c.id = correccion_decision.correccion_id));

create policy pase_leer on l1.pase_temporal for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))));

-- Cuadrantes: el borrador no llega a la persona. El operario solo ve sus turnos publicados de la
-- versión vigente.
create policy cuadrante_leer on l4.cuadrante for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))));

create policy celda_borrador_leer on l4.celda_borrador for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))));

create policy cuadrante_version_leer on l4.cuadrante_version for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and exists (select 1 from l4.cuadrante c where c.tenant_id = cuadrante_version.tenant_id
                       and c.id = cuadrante_version.cuadrante_id));

create policy turno_asignado_leer on l4.turno_asignado for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or (app.current_rol() = 'operario' and l4.es_vigente(tenant_id, cuadrante_id, numero)
                  and exists (select 1 from core.trabajador t where t.tenant_id = turno_asignado.tenant_id
                                and t.worker_ref = turno_asignado.worker_ref and t.user_id = auth.uid()))));

create policy oferta_leer on l4.oferta for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() in ('supervisor', 'operario') and sede_id = any (app.current_sedes()))));

create policy oferta_estado_leer on l4.oferta_estado for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() in ('supervisor', 'operario') and sede_id = any (app.current_sedes()))));

-- Ausencias: minimización. El dispatcher no las ve; el supervisor, las de sus sedes; el operario,
-- las suyas.
create policy ausencia_leer on l4.ausencia for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() = 'admin_tenant'
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or (app.current_rol() = 'operario' and exists (select 1 from core.trabajador t where t.tenant_id = ausencia.tenant_id
                     and t.worker_ref = ausencia.worker_ref and t.user_id = auth.uid()))));

create policy ausencia_estado_leer on l4.ausencia_estado for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() = 'admin_tenant'
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or (app.current_rol() = 'operario' and exists (select 1 from core.trabajador t where t.tenant_id = ausencia_estado.tenant_id
                     and t.worker_ref = ausencia_estado.worker_ref and t.user_id = auth.uid()))));

create policy ausencia_apunte_leer on l4.ausencia_apunte for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() = 'admin_tenant'
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or (app.current_rol() = 'operario' and exists (select 1 from core.trabajador t where t.tenant_id = ausencia_apunte.tenant_id
                     and t.worker_ref = ausencia_apunte.worker_ref and t.user_id = auth.uid()))));

-- Adjuntos: dato de salud reforzado. Solo el administrador con segundo factor y la propia persona.
-- Ni supervisor, ni dispatcher, ni una sesión de soporte.
create policy ausencia_adjunto_leer on l4.ausencia_adjunto for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.soy_admin_con_mfa()
              or (app.current_rol() = 'operario' and exists (select 1 from core.trabajador t where t.tenant_id = ausencia_adjunto.tenant_id
                     and t.worker_ref = ausencia_adjunto.worker_ref and t.user_id = auth.uid()))));
