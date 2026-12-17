-- Bloque NOMINA-FIRMA, segunda entrega (decisiones D-NOM-10 en adelante de docs/REGISTRO_DE_DECISIONES.md):
--  1. Planificador del servidor: pg_cron llama a nomina.ejecutar_tareas() y los recordatorios de firma
--     pasan a avisos.cola sin intervención humana.
--  2. Finiquito parcial: tramo no cerrado del último periodo, saldos de vacaciones y de bolsa de horas,
--     conceptos manuales a favor y a cargo (modelo de «Full and Final Statement» de frappe/hrms, MIT),
--     congelado con huella y sello del libro.
--  3. Portal del empleado: documentos por persona (nóminas, contratos, certificados) en PDF, con acuse de
--     lectura y sin correo.
--  4. Plantillas de documentos creadas desde contratos subidos, con marcadores {{nombre}}, {{codigo_empleado}}…
--  5. Orden de firmas entre varias personas: firmantes con número de orden (mismo número = paralelo; solo
--     firma quien tiene todos los anteriores firmados, como en DocuSeal y LibreSign), cada firma sellada en
--     la cadena SHA-256 del cliente y encadenada con la anterior.
--  6. Festivos oficiales por comunidad autónoma (BOE) cargados por sede, con su fuente.
--  7. Estado de la verificación con la documentación del fabricante de cada perfil de exportación.
--
-- Reglas: las mismas que 20261225000100. Todo lleva tenant_id, RLS y solo lectura para la API; toda
-- escritura pasa por funciones SECURITY DEFINER con la puerta del módulo; nada se envía (los avisos se
-- dejan en avisos.cola y los correos son campos abiertos).

-- ---------------------------------------------------------------------------------------------
-- 1. Módulo nuevo y precio provisional
-- ---------------------------------------------------------------------------------------------

insert into core.modulo_catalogo (modulo, nombre, descripcion, clase, precio_mensual_eur, precio_provisional) values
  ('documentos_empleado', 'Portal del empleado y firma ordenada de documentos',
   'Nóminas y documentos por persona con acuse de lectura, plantillas creadas desde contratos subidos y firma de varias personas en orden, con sello del libro inalterable.',
   'funcional', 9.00, true)
on conflict (modulo) do nothing;

-- ---------------------------------------------------------------------------------------------
-- 2. Comunidad autónoma por sede y festivos oficiales
-- ---------------------------------------------------------------------------------------------

alter table nomina.config_sede
  add column comunidad text check (comunidad is null or comunidad in (
    'ES-AN', 'ES-AR', 'ES-AS', 'ES-IB', 'ES-CN', 'ES-CB', 'ES-CM', 'ES-CL', 'ES-CT', 'ES-EX', 'ES-GA', 'ES-MD', 'ES-MC',
    'ES-NC', 'ES-PV', 'ES-RI', 'ES-VC', 'ES-CE', 'ES-ML'));
comment on column nomina.config_sede.comunidad is 'Código ISO 3166-2:ES de la comunidad autónoma de la sede; origen del calendario oficial que se le aplica.';

alter table nomina.festivo
  add column fuente text check (fuente is null or length(fuente) <= 200);
comment on column nomina.festivo.fuente is 'Identificador de la publicación oficial de la que sale el festivo (p. ej. BOE-A-2026-21254); nulo si lo puso la empresa a mano.';

-- La sede puede quedarse con la comunidad aunque no tenga tolerancias propias.
create or replace function api.nomina_guardar_tolerancia_sede(p_sede uuid, p_retraso int, p_salida int) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if p_retraso is null and p_salida is null then
    update nomina.config_sede set tolerancia_retraso_min = null, tolerancia_salida_min = null
     where tenant_id = s.tenant and sede_id = p_sede;
    delete from nomina.config_sede where tenant_id = s.tenant and sede_id = p_sede and comunidad is null;
  else
    insert into nomina.config_sede (tenant_id, sede_id, tolerancia_retraso_min, tolerancia_salida_min)
    values (s.tenant, p_sede, p_retraso, p_salida)
    on conflict (tenant_id, sede_id) do update set tolerancia_retraso_min = excluded.tolerancia_retraso_min,
                                                    tolerancia_salida_min = excluded.tolerancia_salida_min;
  end if;
  return true;
end
$$;

create function api.nomina_guardar_comunidad_sede(p_sede uuid, p_comunidad text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  insert into nomina.config_sede (tenant_id, sede_id, comunidad) values (s.tenant, p_sede, nullif(btrim(p_comunidad), ''))
  on conflict (tenant_id, sede_id) do update set comunidad = excluded.comunidad;
  delete from nomina.config_sede where tenant_id = s.tenant and sede_id = p_sede and comunidad is null
     and tolerancia_retraso_min is null and tolerancia_salida_min is null;
  return true;
end
$$;

-- Carga un calendario oficial (lista de festivos de una comunidad y un año) en las sedes indicadas. Los
-- festivos que puso la empresa a mano (sin fuente) no se tocan; los que vienen de una carga anterior se
-- actualizan. Deja constancia en la cadena de auditoría del cliente.
create function api.nomina_importar_calendario(p_comunidad text, p_anio int, p_festivos jsonb, p_fuente text, p_sedes uuid[])
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_sede uuid;
  e jsonb;
  v_fecha date;
  v_ambito text;
  v_nuevo boolean;
  v_ins int := 0;
  v_act int := 0;
  v_manual int := 0;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  if p_comunidad is null or p_comunidad !~ '^ES-[A-Z]{2}$' or p_anio is null or p_anio not between 2000 and 2100
     or p_festivos is null or jsonb_typeof(p_festivos) <> 'array' or jsonb_array_length(p_festivos) not between 1 and 60
     or p_sedes is null or cardinality(p_sedes) not between 1 and 200
     or length(btrim(coalesce(p_fuente, ''))) not between 3 and 200 then
    raise exception 'Calendario mal formado' using errcode = '22023';
  end if;
  foreach v_sede in array p_sedes loop
    if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = v_sede) then
      raise exception 'La sede no pertenece al cliente' using errcode = '42501';
    end if;
  end loop;
  foreach v_sede in array p_sedes loop
    insert into nomina.config_sede (tenant_id, sede_id, comunidad) values (s.tenant, v_sede, p_comunidad)
    on conflict (tenant_id, sede_id) do update set comunidad = excluded.comunidad;
    for e in select * from jsonb_array_elements(p_festivos) loop
      v_fecha := (e ->> 'fecha')::date;
      if extract(year from v_fecha) <> p_anio then
        raise exception 'El festivo % no es de %', v_fecha, p_anio using errcode = '22023';
      end if;
      v_ambito := coalesce(e ->> 'ambito', 'autonomico');
      if v_ambito not in ('nacional', 'autonomico') then
        raise exception 'Ámbito no válido para un calendario oficial' using errcode = '22023';
      end if;
      v_nuevo := null;
      insert into nomina.festivo (tenant_id, sede_id, fecha, nombre, tipo, ambito, fuente)
      values (s.tenant, v_sede, v_fecha, btrim(e ->> 'nombre'), 'dia', v_ambito, btrim(p_fuente))
      on conflict (tenant_id, coalesce(sede_id, '00000000-0000-0000-0000-000000000000'::uuid), fecha)
        do update set nombre = excluded.nombre, ambito = excluded.ambito, fuente = excluded.fuente
        where nomina.festivo.fuente is not null
      returning (xmax = 0) into v_nuevo;
      if v_nuevo is null then
        v_manual := v_manual + 1;
      elsif v_nuevo then
        v_ins := v_ins + 1;
      else
        v_act := v_act + 1;
      end if;
    end loop;
  end loop;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'nomina.calendario.importar', 'nomina.festivo', null,
            jsonb_build_object('comunidad', p_comunidad, 'anio', p_anio, 'fuente', btrim(p_fuente), 'sedes', cardinality(p_sedes),
                               'insertados', v_ins, 'actualizados', v_act, 'respetados', v_manual)::text);
  return jsonb_build_object('sedes', cardinality(p_sedes), 'insertados', v_ins, 'actualizados', v_act, 'respetados_manuales', v_manual);
end
$$;

-- Quita de las sedes los festivos que vinieron de un calendario oficial en un año (deshacer la carga).
create function api.nomina_quitar_calendario(p_anio int, p_sedes uuid[]) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_n int;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  if p_anio is null or p_sedes is null or cardinality(p_sedes) not between 1 and 200 then
    raise exception 'Petición mal formada' using errcode = '22023';
  end if;
  delete from nomina.festivo f where f.tenant_id = s.tenant and f.sede_id = any (p_sedes) and f.fuente is not null
     and extract(year from f.fecha) = p_anio;
  get diagnostics v_n = row_count;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'nomina.calendario.quitar', 'nomina.festivo', null,
            jsonb_build_object('anio', p_anio, 'sedes', cardinality(p_sedes), 'quitados', v_n)::text);
  return v_n;
end
$$;

create or replace view api.nomina_festivos with (security_invoker = true) as
  select id, sede_id, fecha, nombre, tipo, ambito, fuente from nomina.festivo;
create or replace view api.nomina_tolerancias with (security_invoker = true) as
  select sede_id, tolerancia_retraso_min, tolerancia_salida_min, comunidad from nomina.config_sede;

-- ---------------------------------------------------------------------------------------------
-- 3. Tablas nuevas
-- ---------------------------------------------------------------------------------------------

-- Plantillas de documentos: texto editable con marcadores. Una edición crea una versión nueva; la anterior
-- queda como no vigente, nunca se borra.
create table nomina.plantilla (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 120),
  version int not null default 1 check (version >= 1),
  tipo text not null default 'contrato' check (tipo in ('contrato', 'anexo', 'certificado', 'comunicado', 'otro')),
  texto text not null check (length(texto) between 1 and 200000),
  marcadores text[] not null default '{}',
  origen_archivo text check (origen_archivo is null or length(origen_archivo) <= 200),
  origen_sha256 bytea check (origen_sha256 is null or octet_length(origen_sha256) = 32),
  vigente boolean not null default true,
  creada_por uuid not null,
  creada_en timestamptz not null default clock_timestamp(),
  unique (tenant_id, id),
  unique (tenant_id, nombre, version)
);
create unique index plantilla_vigente on nomina.plantilla (tenant_id, nombre) where vigente;

-- Documento de una persona (nómina, contrato, certificado…). El PDF lo genera el navegador; aquí se guarda
-- tal cual, con su huella, y no cambia nunca.
create table nomina.documento (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null,
  sede_id uuid,
  tipo text not null check (tipo in ('nomina', 'contrato', 'anexo', 'certificado', 'comunicado', 'otro')),
  titulo text not null check (length(btrim(titulo)) between 1 and 160),
  periodo_desde date,
  periodo_hasta date,
  archivo_nombre text not null check (length(btrim(archivo_nombre)) between 1 and 200),
  contenido bytea not null check (octet_length(contenido) between 100 and 4194304),
  tamano int not null check (tamano between 100 and 4194304),
  huella bytea not null check (octet_length(huella) = 32 and huella = sha256(contenido)),
  plantilla_id uuid,
  plantilla_version int,
  requiere_firma boolean not null default false,
  estado text not null check (estado in ('publicado', 'pendiente_firma', 'firmado', 'rechazado', 'anulado')),
  motivo text check (motivo is null or length(motivo) <= 500),
  usuario_solicitante uuid not null,
  publicado_por uuid not null,
  publicado_en timestamptz not null default clock_timestamp(),
  visto_en timestamptz,
  firmado_en timestamptz,
  check (periodo_hasta is null or periodo_desde is null or periodo_hasta >= periodo_desde),
  foreign key (tenant_id, plantilla_id) references nomina.plantilla (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on nomina.documento (tenant_id, worker_ref);
create index on nomina.documento (tenant_id, estado);

-- Quien firma un documento y en qué orden. Mismo orden = en paralelo; solo firma quien tiene firmados todos
-- los de orden menor. Cada firma lleva el hash de la anterior (o el del documento, la primera).
create table nomina.documento_firmante (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  documento_id uuid not null,
  orden int not null check (orden between 1 and 20),
  rol text not null check (rol in ('trabajador', 'empresa')),
  worker_ref uuid,
  usuario_id uuid,
  nombre text check (nombre is null or length(btrim(nombre)) between 1 and 120),
  correo text check (correo is null or correo ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'firmado', 'rechazado')),
  motivo text check (motivo is null or length(motivo) <= 500),
  firma_png bytea check (firma_png is null or octet_length(firma_png) between 100 and 200000),
  firma_sha256 bytea check (firma_sha256 is null or octet_length(firma_sha256) = 32),
  declaracion text check (declaracion is null or length(btrim(declaracion)) between 1 and 500),
  firmado_en timestamptz,
  hash_prev bytea check (hash_prev is null or octet_length(hash_prev) = 32),
  hash_firma bytea check (hash_firma is null or octet_length(hash_firma) = 32),
  auditoria_seq bigint,
  auditoria_hash bytea check (auditoria_hash is null or octet_length(auditoria_hash) = 32),
  turno_avisado_en timestamptz,
  recordatorios int not null default 0 check (recordatorios >= 0),
  ultimo_recordatorio_en timestamptz,
  foreign key (tenant_id, documento_id) references nomina.documento (tenant_id, id) on delete restrict,
  check ((rol = 'trabajador' and worker_ref is not null and usuario_id is null)
         or (rol = 'empresa' and usuario_id is not null and worker_ref is null and nombre is not null)),
  check (estado = 'pendiente' or firmado_en is not null),
  check (estado <> 'firmado' or (firma_png is not null and firma_sha256 is not null and hash_firma is not null
                                 and hash_prev is not null and auditoria_seq is not null and auditoria_hash is not null))
);
create unique index documento_firmante_unico on nomina.documento_firmante
  (documento_id, rol, coalesce(usuario_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index on nomina.documento_firmante (tenant_id, documento_id);
create index on nomina.documento_firmante (tenant_id, usuario_id) where usuario_id is not null;

create table nomina.documento_evento (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  documento_id uuid not null,
  tipo text not null check (tipo in ('publicado', 'visto', 'turno', 'recordatorio', 'firmado', 'rechazado', 'anulado')),
  por uuid,
  en timestamptz not null default clock_timestamp(),
  detalle jsonb not null default '{}'::jsonb,
  foreign key (tenant_id, documento_id) references nomina.documento (tenant_id, id) on delete restrict
);
create index on nomina.documento_evento (tenant_id, documento_id);

-- Huella del PDF «justificante de firmas» que genera el navegador. Solo la primera cuenta.
create table nomina.documento_justificante (
  documento_id uuid primary key,
  tenant_id uuid not null,
  sha256 bytea not null check (octet_length(sha256) = 32),
  registrado_por uuid not null,
  registrado_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, documento_id) references nomina.documento (tenant_id, id) on delete restrict
);

-- Finiquito parcial: lo calculado se congela (solo inserción) y anularlo deja otra fila.
create table nomina.finiquito (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null,
  sede_id uuid,
  fecha_baja date not null,
  desde date not null,
  hasta date not null,
  motivo text not null check (length(btrim(motivo)) between 3 and 300),
  snapshot jsonb not null,
  total_a_favor_eur numeric(12, 2) not null default 0 check (total_a_favor_eur >= 0),
  total_a_cargo_eur numeric(12, 2) not null default 0 check (total_a_cargo_eur >= 0),
  bolsa_liquidada_min int not null default 0,
  hash bytea not null check (octet_length(hash) = 32),
  auditoria_seq bigint not null,
  cerrado_por uuid not null,
  cerrado_en timestamptz not null default clock_timestamp(),
  check (hasta = fecha_baja and desde <= hasta),
  unique (tenant_id, id)
);
create index on nomina.finiquito (tenant_id, worker_ref);

create table nomina.finiquito_anulacion (
  finiquito_id uuid primary key,
  tenant_id uuid not null,
  motivo text not null check (length(btrim(motivo)) between 5 and 300),
  por uuid not null,
  en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, finiquito_id) references nomina.finiquito (tenant_id, id) on delete restrict
);

-- ---------------------------------------------------------------------------------------------
-- 4. Inmutabilidad
-- ---------------------------------------------------------------------------------------------

create trigger solo_insercion_fila before update or delete on nomina.documento_evento
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on nomina.documento_justificante
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on nomina.finiquito
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on nomina.finiquito_anulacion
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on nomina.finiquito
  for each statement execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on nomina.documento_firmante
  for each statement execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on nomina.documento
  for each statement execute function ledger.rechazar_modificacion();

-- La plantilla solo cambia de vigente a retirada; nunca se borra ni se reescribe.
create function nomina.proteger_plantilla() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Una plantilla no se borra: se retira' using errcode = '42501';
  end if;
  if new.vigente is true and old.vigente is false then
    raise exception 'Una plantilla retirada no vuelve a ser vigente: crea una versión nueva' using errcode = '42501';
  end if;
  if (to_jsonb(new) - 'vigente') is distinct from (to_jsonb(old) - 'vigente') then
    raise exception 'El texto de una plantilla no cambia: crea una versión nueva' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger before update or delete on nomina.plantilla
  for each row execute function nomina.proteger_plantilla();

-- El documento: el archivo y su huella no cambian jamás. Solo se anota que se vio, que alguien firmó (o
-- rechazó) o que se anuló.
create function nomina.proteger_documento() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Un documento no se borra: se anula' using errcode = '42501';
  end if;
  if old.estado in ('firmado', 'rechazado', 'anulado') then
    -- Lo ya cerrado solo admite anotar que se vio (la persona abre un documento firmado).
    if (to_jsonb(new) - 'visto_en') is distinct from (to_jsonb(old) - 'visto_en') then
      raise exception 'El documento % está %, y no se modifica', old.id, old.estado using errcode = '42501';
    end if;
    return new;
  end if;
  if (to_jsonb(new) - 'visto_en' - 'estado' - 'motivo' - 'firmado_en')
     is distinct from (to_jsonb(old) - 'visto_en' - 'estado' - 'motivo' - 'firmado_en') then
    raise exception 'La identidad y el archivo del documento no cambian' using errcode = '42501';
  end if;
  if new.estado is distinct from old.estado and not (
       (old.estado = 'publicado' and new.estado = 'anulado')
    or (old.estado = 'pendiente_firma' and new.estado in ('firmado', 'rechazado', 'anulado'))) then
    raise exception 'Cambio de estado no permitido (% a %)', old.estado, new.estado using errcode = '42501';
  end if;
  if old.visto_en is not null and new.visto_en is distinct from old.visto_en then
    raise exception 'La primera lectura no se reescribe' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger before update or delete on nomina.documento
  for each row execute function nomina.proteger_documento();

-- El firmante: pasa de pendiente a firmado o rechazado una sola vez; lo demás de su fila no cambia.
create function nomina.proteger_firmante() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
declare
  v_libres text[] := array['estado', 'motivo', 'firma_png', 'firma_sha256', 'declaracion', 'firmado_en', 'hash_prev', 'hash_firma',
                            'auditoria_seq', 'auditoria_hash', 'turno_avisado_en', 'recordatorios', 'ultimo_recordatorio_en'];
  v_o jsonb := to_jsonb(old);
  v_n jsonb := to_jsonb(new);
  k text;
begin
  if tg_op = 'DELETE' then
    raise exception 'Un firmante no se borra' using errcode = '42501';
  end if;
  foreach k in array v_libres loop
    v_o := v_o - k;
    v_n := v_n - k;
  end loop;
  if v_o is distinct from v_n then
    raise exception 'La identidad del firmante no cambia' using errcode = '42501';
  end if;
  if old.estado <> 'pendiente' then
    raise exception 'La firma ya está dada y no cambia' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger before update or delete on nomina.documento_firmante
  for each row execute function nomina.proteger_firmante();

create trigger auditar after insert or update on nomina.plantilla
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'nombre', 'version', 'tipo', 'vigente');

-- ---------------------------------------------------------------------------------------------
-- 5. RLS y permisos
-- ---------------------------------------------------------------------------------------------

grant select on nomina.plantilla, nomina.documento, nomina.documento_firmante, nomina.documento_evento,
  nomina.documento_justificante, nomina.finiquito, nomina.finiquito_anulacion to authenticated;
-- Ni el PDF ni la imagen de la firma salen por tabla: solo por api.documento_obtener.
revoke select on nomina.documento, nomina.documento_firmante from authenticated;
grant select (id, tenant_id, worker_ref, sede_id, tipo, titulo, periodo_desde, periodo_hasta, archivo_nombre, tamano, huella,
              plantilla_id, plantilla_version, requiere_firma, estado, motivo, usuario_solicitante, publicado_por, publicado_en,
              visto_en, firmado_en)
  on nomina.documento to authenticated;
grant select (id, tenant_id, documento_id, orden, rol, worker_ref, usuario_id, nombre, estado, motivo, firma_sha256, declaracion,
              firmado_en, hash_prev, hash_firma, auditoria_seq, auditoria_hash, turno_avisado_en, recordatorios, ultimo_recordatorio_en)
  on nomina.documento_firmante to authenticated;

alter table nomina.plantilla enable row level security;
alter table nomina.documento enable row level security;
alter table nomina.documento_firmante enable row level security;
alter table nomina.documento_evento enable row level security;
alter table nomina.documento_justificante enable row level security;
alter table nomina.finiquito enable row level security;
alter table nomina.finiquito_anulacion enable row level security;

create policy plantilla_leer on nomina.plantilla for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() in ('admin_tenant', 'supervisor'));
create policy finiquito_leer on nomina.finiquito for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy finiquito_anulacion_leer on nomina.finiquito_anulacion for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- Quién ve un documento: el administrador con segundo factor, el supervisor de la sede (menos las nóminas),
-- la propia persona y quien figura como firmante de empresa. Los anulados solo los ve la administración.
create function nomina.documento_visible(p_tenant uuid, p_id uuid, p_worker uuid, p_sede uuid, p_estado text, p_tipo text)
returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select app.en_mi_tenant(p_tenant) and (
    app.soy_admin_con_mfa()
    or (app.current_rol() = 'supervisor' and p_tipo <> 'nomina' and p_sede = any (app.current_sedes()))
    or (p_estado <> 'anulado' and exists (
          select 1 from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker and t.user_id = auth.uid()))
    or (p_estado <> 'anulado' and exists (
          select 1 from nomina.documento_firmante f where f.tenant_id = p_tenant and f.documento_id = p_id and f.usuario_id = auth.uid())))
$$;
revoke all on function nomina.documento_visible(uuid, uuid, uuid, uuid, text, text) from public, anon, service_role;
grant execute on function nomina.documento_visible(uuid, uuid, uuid, uuid, text, text) to authenticated;

create policy documento_leer on nomina.documento for select to authenticated
  using (nomina.documento_visible(tenant_id, id, worker_ref, sede_id, estado, tipo));
create policy documento_firmante_leer on nomina.documento_firmante for select to authenticated
  using (exists (select 1 from nomina.documento d where d.tenant_id = documento_firmante.tenant_id and d.id = documento_firmante.documento_id));
create policy documento_evento_leer on nomina.documento_evento for select to authenticated
  using (exists (select 1 from nomina.documento d where d.tenant_id = documento_evento.tenant_id and d.id = documento_evento.documento_id));
create policy documento_justificante_leer on nomina.documento_justificante for select to authenticated
  using (exists (select 1 from nomina.documento d where d.tenant_id = documento_justificante.tenant_id and d.id = documento_justificante.documento_id));

-- ---------------------------------------------------------------------------------------------
-- 6. Planificador del servidor (pg_cron) y recordatorios de firma de documentos
-- ---------------------------------------------------------------------------------------------

-- Pasa a la cola de avisos los recordatorios vencidos de los firmantes de documentos. No envía nada.
create function nomina.procesar_recordatorios_documentos(p_ahora timestamptz default null, p_tenant uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r record;
  c nomina.config;
  v_ahora timestamptz := coalesce(p_ahora, clock_timestamp());
  v_aviso uuid;
  v_enc int := 0;
begin
  for r in select f.id, f.tenant_id, f.documento_id, f.correo, f.recordatorios, f.turno_avisado_en, f.ultimo_recordatorio_en,
                  d.titulo, d.usuario_solicitante
             from nomina.documento_firmante f
             join nomina.documento d on d.tenant_id = f.tenant_id and d.id = f.documento_id
            where f.estado = 'pendiente' and d.estado = 'pendiente_firma' and f.turno_avisado_en is not null
              and (p_tenant is null or f.tenant_id = p_tenant)
            order by f.turno_avisado_en for update of f skip locked loop
    c := nomina.cfg(r.tenant_id);
    if r.recordatorios >= c.firma_recordatorio_max
       or v_ahora < coalesce(r.ultimo_recordatorio_en, r.turno_avisado_en) + make_interval(days => c.firma_recordatorio_cada_dias) then
      continue;
    end if;
    v_aviso := null;
    if r.correo is not null then
      insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
      values (r.tenant_id, r.usuario_solicitante, r.correo, 'Recordatorio ' || (r.recordatorios + 1) || ': documento pendiente de tu firma',
              'El documento «' || r.titulo || '» sigue pendiente de tu firma. Ábrelo en la aplicación de tu empresa y fírmalo.',
              'documento_recordatorio')
      returning id into v_aviso;
    end if;
    update nomina.documento_firmante set recordatorios = recordatorios + 1, ultimo_recordatorio_en = v_ahora where id = r.id;
    insert into nomina.documento_evento (tenant_id, documento_id, tipo, detalle)
    values (r.tenant_id, r.documento_id, 'recordatorio',
            jsonb_build_object('n', r.recordatorios + 1, 'canal', case when v_aviso is null then 'app' else 'correo' end));
    v_enc := v_enc + 1;
  end loop;
  return jsonb_build_object('recordados', v_enc);
end
$$;

-- Lo que ejecuta el planificador: todas las tareas periódicas del módulo de nómina y firma.
create function nomina.ejecutar_tareas(p_ahora timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  return jsonb_build_object(
    'hojas', nomina.procesar_recordatorios(p_ahora, null),
    'documentos', nomina.procesar_recordatorios_documentos(p_ahora, null));
end
$$;

-- Programa la tarea en pg_cron si la extensión está instalada. Es idempotente: el mismo nombre de trabajo
-- sustituye al anterior. Sin pg_cron no hace nada y lo dice (otro planificador puede llamar a
-- nomina.ejecutar_tareas con la clave de servicio).
create function nomina.programar_tareas(p_cada text default '*/15 * * * *') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id bigint;
begin
  if to_regnamespace('cron') is null or to_regprocedure('cron.schedule(text,text,text)') is null then
    return jsonb_build_object('estado', 'sin_pg_cron');
  end if;
  execute format('select cron.schedule(%L, %L, %L)', 'kanten-nomina-tareas', p_cada, 'select nomina.ejecutar_tareas()') into v_id;
  return jsonb_build_object('estado', 'programado', 'trabajo', 'kanten-nomina-tareas', 'cada', p_cada, 'id', v_id);
end
$$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    begin
      create extension if not exists pg_cron;
    exception when others then
      raise notice 'No se pudo crear pg_cron (%): nomina.programar_tareas() se ejecutará cuando exista', sqlerrm;
    end;
  end if;
  perform nomina.programar_tareas();
end
$$;

-- Estado del planificador para la pantalla de ajustes.
create function api.nomina_planificador() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_cron boolean := to_regnamespace('cron') is not null and to_regclass('cron.job') is not null;
  v_trabajo jsonb;
begin
  perform l1.exigir_admin_mfa(s);
  if v_cron then
    execute 'select jsonb_build_object(''nombre'', jobname, ''cada'', schedule, ''activo'', active) from cron.job where jobname = $1'
      into v_trabajo using 'kanten-nomina-tareas';
  end if;
  return jsonb_build_object(
    'pg_cron', v_cron,
    'programado', v_trabajo is not null,
    'trabajo', v_trabajo,
    'recordatorios_vencidos', (select count(*) from nomina.recordatorio r
                                where r.tenant_id = s.tenant and r.estado = 'pendiente' and r.programado_para <= clock_timestamp()),
    'ultimo_recordatorio', (select max(r.procesado_en) from nomina.recordatorio r where r.tenant_id = s.tenant and r.estado = 'encolado'));
end
$$;

-- El administrador puede lanzar a mano el mismo proceso para su cliente.
create or replace function api.hoja_procesar_recordatorios() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('firma_hojas');
  perform nomina.exigir_gestion_hojas(s);
  return nomina.procesar_recordatorios(null, s.tenant)
         || jsonb_build_object('documentos', nomina.procesar_recordatorios_documentos(null, s.tenant));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Plantillas desde contratos subidos
-- ---------------------------------------------------------------------------------------------

-- Sustituye los marcadores {{nombre}} del texto por los datos de la persona. Los que no se pueden
-- resolver se dejan tal cual y se devuelven en sin_resolver. Lo que pase en p_extra (letras, cifras y
-- guion bajo) se suma a los marcadores propios.
create function nomina.rellenar_plantilla(p_tenant uuid, p_texto text, p_worker uuid, p_extra jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  f nomina.ficha;
  v_val jsonb;
  v_txt text := p_texto;
  v_sin text[] := '{}';
  m text[];
  k text;
begin
  select * into w from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  select * into f from nomina.ficha x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  v_val := jsonb_strip_nulls(jsonb_build_object(
    'nombre', core.nombre_de(w.id),
    'codigo_empleado', f.codigo_empleado,
    'centro_coste', f.centro_coste,
    'sede', (select sd.nombre from core.sede sd where sd.tenant_id = p_tenant and sd.id = w.sede_id),
    'empresa', (select te.nombre from core.tenant te where te.id = p_tenant),
    'fecha', to_char((clock_timestamp() at time zone 'Europe/Madrid')::date, 'DD/MM/YYYY')));
  if p_extra is not null and jsonb_typeof(p_extra) = 'object' then
    for k in select jsonb_object_keys(p_extra) loop
      if k ~ '^[a-z0-9_]{1,40}$' and jsonb_typeof(p_extra -> k) = 'string' then
        v_val := v_val || jsonb_build_object(k, p_extra ->> k);
      end if;
    end loop;
  end if;
  for m in select regexp_matches(p_texto, '\{\{([a-z0-9_]{1,40})\}\}', 'g') loop
    k := m[1];
    if v_val ? k then
      v_txt := replace(v_txt, '{{' || k || '}}', v_val ->> k);
    elsif not (k = any (v_sin)) then
      v_sin := v_sin || k;
    end if;
  end loop;
  return jsonb_build_object('texto', v_txt, 'sin_resolver', to_jsonb(v_sin));
end
$$;

create function api.nomina_plantilla_guardar(p_nombre text, p_tipo text, p_texto text, p_origen_archivo text default null,
                                             p_origen_sha256 text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_ver int;
  v_id uuid := gen_random_uuid();
  v_marc text[];
  v_sha bytea;
begin
  perform app.exigir_modulo('documentos_empleado');
  perform l1.exigir_admin_mfa(s);
  if length(btrim(coalesce(p_texto, ''))) = 0 or length(p_texto) > 200000 or length(btrim(coalesce(p_nombre, ''))) not between 1 and 120 then
    raise exception 'Plantilla mal formada' using errcode = '22023';
  end if;
  if p_origen_sha256 is not null then
    if p_origen_sha256 !~ '^[0-9a-f]{64}$' then
      raise exception 'Huella del archivo de origen no válida' using errcode = '22023';
    end if;
    v_sha := decode(p_origen_sha256, 'hex');
  end if;
  select coalesce(array_agg(distinct m[1] order by m[1]), '{}') into v_marc
    from regexp_matches(p_texto, '\{\{([a-z0-9_]{1,40})\}\}', 'g') m;
  perform pg_advisory_xact_lock(hashtextextended('plantilla:' || s.tenant::text || ':' || lower(btrim(p_nombre)), 0));
  select coalesce(max(x.version), 0) + 1 into v_ver from nomina.plantilla x
   where x.tenant_id = s.tenant and x.nombre = btrim(p_nombre);
  update nomina.plantilla set vigente = false where tenant_id = s.tenant and nombre = btrim(p_nombre) and vigente;
  insert into nomina.plantilla (id, tenant_id, nombre, version, tipo, texto, marcadores, origen_archivo, origen_sha256, creada_por)
  values (v_id, s.tenant, btrim(p_nombre), v_ver, coalesce(p_tipo, 'contrato'), p_texto, v_marc, nullif(btrim(p_origen_archivo), ''), v_sha, s.actor);
  return jsonb_build_object('id', v_id, 'version', v_ver, 'marcadores', to_jsonb(v_marc));
end
$$;

create function api.nomina_plantilla_retirar(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('documentos_empleado');
  perform l1.exigir_admin_mfa(s);
  update nomina.plantilla set vigente = false where tenant_id = s.tenant and id = p_id and vigente;
  return found;
end
$$;

-- Rellena una plantilla para varias personas. No guarda nada: el navegador genera el PDF de cada una y lo
-- publica con api.documento_publicar.
create function api.nomina_plantilla_aplicar(p_id uuid, p_trabajadores uuid[], p_extra jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  pl nomina.plantilla;
  v_ref uuid;
  v_res jsonb := '[]'::jsonb;
  r jsonb;
begin
  perform app.exigir_modulo('documentos_empleado');
  perform nomina.exigir_gestion_hojas(s);
  if p_trabajadores is null or cardinality(p_trabajadores) not between 1 and 300 then
    raise exception 'Indica entre 1 y 300 personas' using errcode = '22023';
  end if;
  select * into pl from nomina.plantilla x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then
    raise exception 'La plantilla no existe en el cliente' using errcode = '42501';
  end if;
  foreach v_ref in array p_trabajadores loop
    perform l1.trabajador(s, v_ref, true);
    r := nomina.rellenar_plantilla(s.tenant, pl.texto, v_ref, p_extra);
    v_res := v_res || jsonb_build_object('worker_ref', v_ref, 'texto', r -> 'texto', 'sin_resolver', r -> 'sin_resolver',
                                         'plantilla_id', pl.id, 'plantilla_version', pl.version);
  end loop;
  return v_res;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 8. Documentos por persona y firma ordenada
-- ---------------------------------------------------------------------------------------------

create function nomina.hash_firma_doc(p_tenant uuid, p_doc uuid, p_firmante uuid, p_orden int, p_huella bytea, p_prev bytea,
                                      p_firma_sha bytea, p_declaracion text, p_en timestamptz) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-DOCFIRMA-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant) || ledger.uuid_bytes(p_doc)
                || ledger.uuid_bytes(p_firmante) || int4send(p_orden) || p_huella || p_prev || p_firma_sha
                || ledger.campo(p_declaracion) || ledger.micros(p_en))
$$;

-- Avisa (en la cola, sin enviar) al grupo de firmantes que tiene ahora el turno y que aún no lo sabe.
create function nomina.avisar_turno(p_tenant uuid, p_doc uuid, p_actor uuid) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  d nomina.documento;
  f record;
  v_min int;
  v_n int := 0;
begin
  select * into d from nomina.documento x where x.tenant_id = p_tenant and x.id = p_doc;
  select min(x.orden) into v_min from nomina.documento_firmante x where x.documento_id = p_doc and x.estado = 'pendiente';
  if v_min is null then
    return 0;
  end if;
  for f in select * from nomina.documento_firmante x where x.documento_id = p_doc and x.estado = 'pendiente'
              and x.orden = v_min and x.turno_avisado_en is null order by x.id loop
    update nomina.documento_firmante set turno_avisado_en = clock_timestamp() where id = f.id;
    insert into nomina.documento_evento (tenant_id, documento_id, tipo, por, detalle)
    values (p_tenant, p_doc, 'turno', p_actor, jsonb_build_object('orden', f.orden, 'rol', f.rol));
    if f.correo is not null then
      insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
      values (p_tenant, d.usuario_solicitante, f.correo, 'Documento pendiente de tu firma: ' || d.titulo,
              'Es tu turno de firmar el documento «' || d.titulo || '». Ábrelo en la aplicación de tu empresa y fírmalo.', 'firma_turno');
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;

-- Publica documentos por persona: [{worker_ref, tipo, titulo, archivo_nombre, pdf_base64, sha256?, periodo_desde?,
-- periodo_hasta?, correo?, requiere_firma?, firmantes?: [{orden, rol, usuario_id?, nombre?, correo?}], plantilla_id?}].
-- Con requiere_firma y sin firmantes, firma la propia persona. No envía nada.
create function api.documento_publicar(p_items jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  it jsonb;
  fi jsonb;
  w core.trabajador;
  v_ref uuid;
  v_pdf bytea;
  v_id uuid;
  v_req boolean;
  v_firm jsonb;
  v_estado text;
  v_rol text;
  v_uid uuid;
  v_ord int;
  v_nombre text;
  v_correo text;
  v_creados uuid[] := '{}';
  v_omit jsonb := '[]'::jsonb;
  v_tipo text;
  v_titulo text;
  v_pl nomina.plantilla;
  v_plid uuid;
  v_n_trab int;
begin
  perform app.exigir_modulo('documentos_empleado');
  perform nomina.exigir_gestion_hojas(s);
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 40 then
    raise exception 'Indica entre 1 y 40 documentos por llamada' using errcode = '22023';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    v_ref := (it ->> 'worker_ref')::uuid;
    w := l1.trabajador(s, v_ref, true);
    v_tipo := coalesce(it ->> 'tipo', 'otro');
    v_titulo := btrim(coalesce(it ->> 'titulo', ''));
    begin
      v_pdf := decode(regexp_replace(coalesce(it ->> 'pdf_base64', ''), '^data:application/pdf;base64,', ''), 'base64');
    exception when others then
      raise exception 'El archivo no es un PDF válido' using errcode = '22023';
    end;
    if octet_length(v_pdf) not between 100 and 4194304 or substring(v_pdf from 1 for 5) <> '\x255044462d'::bytea then
      raise exception 'El archivo no es un PDF válido o supera 4 MB' using errcode = '22023';
    end if;
    if nullif(it ->> 'sha256', '') is not null and lower(it ->> 'sha256') <> encode(sha256(v_pdf), 'hex') then
      raise exception 'La huella indicada no coincide con el archivo' using errcode = '22023';
    end if;
    if exists (select 1 from nomina.documento d where d.tenant_id = s.tenant and d.worker_ref = v_ref and d.huella = sha256(v_pdf)
                  and d.estado not in ('anulado', 'rechazado')) then
      v_omit := v_omit || jsonb_build_object('worker_ref', v_ref, 'titulo', v_titulo, 'motivo', 'duplicado');
      continue;
    end if;
    v_plid := nullif(it ->> 'plantilla_id', '')::uuid;
    if v_plid is not null then
      select * into v_pl from nomina.plantilla x where x.tenant_id = s.tenant and x.id = v_plid;
      if not found then
        raise exception 'La plantilla no existe en el cliente' using errcode = '42501';
      end if;
    end if;
    v_req := coalesce((it ->> 'requiere_firma')::boolean, false);
    v_firm := coalesce(it -> 'firmantes', '[]'::jsonb);
    if jsonb_typeof(v_firm) <> 'array' or jsonb_array_length(v_firm) > 10 then
      raise exception 'Firmantes mal formados (máximo 10)' using errcode = '22023';
    end if;
    if v_req and jsonb_array_length(v_firm) = 0 then
      v_firm := '[{"orden": 1, "rol": "trabajador"}]'::jsonb;
    end if;
    if not v_req and jsonb_array_length(v_firm) > 0 then
      raise exception 'Un documento sin firma no lleva firmantes' using errcode = '22023';
    end if;
    v_id := gen_random_uuid();
    v_estado := case when v_req then 'pendiente_firma' else 'publicado' end;
    insert into nomina.documento (id, tenant_id, worker_ref, sede_id, tipo, titulo, periodo_desde, periodo_hasta, archivo_nombre,
                                  contenido, tamano, huella, plantilla_id, plantilla_version, requiere_firma, estado,
                                  usuario_solicitante, publicado_por)
    values (v_id, s.tenant, v_ref, w.sede_id, v_tipo, v_titulo, nullif(it ->> 'periodo_desde', '')::date, nullif(it ->> 'periodo_hasta', '')::date,
            btrim(coalesce(it ->> 'archivo_nombre', v_titulo || '.pdf')), v_pdf, octet_length(v_pdf), sha256(v_pdf), v_plid, v_pl.version,
            v_req, v_estado, s.usuario, s.actor);
    v_n_trab := 0;
    for fi in select * from jsonb_array_elements(v_firm) loop
      v_rol := fi ->> 'rol';
      v_ord := (fi ->> 'orden')::int;
      v_correo := nullif(btrim(coalesce(fi ->> 'correo', '')), '');
      if v_rol = 'trabajador' then
        v_n_trab := v_n_trab + 1;
        if w.user_id is null then
          raise exception 'La persona no tiene cuenta en la app y no puede firmar' using errcode = '55000';
        end if;
        insert into nomina.documento_firmante (tenant_id, documento_id, orden, rol, worker_ref, correo)
        values (s.tenant, v_id, v_ord, 'trabajador', v_ref, v_correo);
      elsif v_rol = 'empresa' then
        v_uid := (fi ->> 'usuario_id')::uuid;
        v_nombre := nullif(btrim(coalesce(fi ->> 'nombre', '')), '');
        if v_uid is null or v_nombre is null
           or not exists (select 1 from core.rol_usuario r where r.tenant_id = s.tenant and r.user_id = v_uid
                             and r.rol in ('admin_tenant', 'supervisor')) then
          raise exception 'El firmante de empresa debe ser un administrador o supervisor del cliente, con su nombre' using errcode = '22023';
        end if;
        insert into nomina.documento_firmante (tenant_id, documento_id, orden, rol, usuario_id, nombre, correo)
        values (s.tenant, v_id, v_ord, 'empresa', v_uid, v_nombre, v_correo);
      else
        raise exception 'Rol de firmante no válido' using errcode = '22023';
      end if;
    end loop;
    insert into nomina.documento_evento (tenant_id, documento_id, tipo, por, detalle)
    values (s.tenant, v_id, 'publicado', s.actor, jsonb_build_object('tipo', v_tipo, 'requiere_firma', v_req, 'firmantes', jsonb_array_length(v_firm)));
    if v_req then
      perform nomina.avisar_turno(s.tenant, v_id, s.actor);
    elsif nullif(btrim(coalesce(it ->> 'correo', '')), '') is not null then
      insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
      values (s.tenant, s.usuario, btrim(it ->> 'correo'), 'Nuevo documento disponible: ' || v_titulo,
              'Tienes un documento nuevo en la aplicación de tu empresa: «' || v_titulo || '».', 'documento_publicado');
    end if;
    v_creados := v_creados || v_id;
  end loop;
  return jsonb_build_object('creados', to_jsonb(v_creados), 'omitidos', v_omit);
end
$$;

-- Lee un documento: el PDF en base64 y los firmantes con su firma y sello. La propia persona lo marca como
-- visto la primera vez. El supervisor solo ve la ficha del documento, no su contenido.
create function api.documento_obtener(p_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  d nomina.documento;
  v_es_trabajador boolean;
  v_es_firmante boolean;
  v_puede boolean;
begin
  select * into d from nomina.documento x where x.tenant_id = s.tenant and x.id = p_id;
  if not found or not nomina.documento_visible(d.tenant_id, d.id, d.worker_ref, d.sede_id, d.estado, d.tipo) then
    raise exception 'El documento no existe o no es tuyo' using errcode = '42501';
  end if;
  v_es_trabajador := exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = d.worker_ref and t.user_id = s.usuario);
  v_es_firmante := exists (select 1 from nomina.documento_firmante f where f.documento_id = d.id and f.usuario_id = s.usuario);
  v_puede := (s.rol = 'admin_tenant' and s.mfa) or v_es_trabajador or v_es_firmante;
  if not v_puede then
    raise exception 'Solo la propia persona, un firmante o la administración abre el contenido' using errcode = '42501';
  end if;
  if v_es_trabajador and d.visto_en is null and d.estado <> 'anulado' then
    update nomina.documento set visto_en = clock_timestamp() where id = d.id returning * into d;
    insert into nomina.documento_evento (tenant_id, documento_id, tipo, por) values (s.tenant, d.id, 'visto', s.actor);
  end if;
  return jsonb_build_object(
    'id', d.id, 'worker_ref', d.worker_ref, 'sede_id', d.sede_id, 'tipo', d.tipo, 'titulo', d.titulo,
    'periodo_desde', d.periodo_desde, 'periodo_hasta', d.periodo_hasta, 'archivo_nombre', d.archivo_nombre,
    'estado', d.estado, 'motivo', d.motivo, 'requiere_firma', d.requiere_firma, 'publicado_en', d.publicado_en,
    'visto_en', d.visto_en, 'firmado_en', d.firmado_en, 'huella', encode(d.huella, 'hex'),
    'es_trabajador', v_es_trabajador, 'es_firmante', v_es_firmante,
    'nombre_persona', (select core.nombre_de(t.id) from core.trabajador t where t.tenant_id = d.tenant_id and t.worker_ref = d.worker_ref),
    'empresa', (select te.nombre from core.tenant te where te.id = d.tenant_id),
    'pdf_base64', replace(encode(d.contenido, 'base64'), E'\n', ''),
    'firmantes', coalesce((select jsonb_agg(jsonb_build_object(
        'id', f.id, 'orden', f.orden, 'rol', f.rol, 'estado', f.estado, 'motivo', f.motivo,
        'nombre', case when f.rol = 'trabajador'
                       then (select core.nombre_de(t.id) from core.trabajador t where t.tenant_id = f.tenant_id and t.worker_ref = f.worker_ref)
                       else f.nombre end,
        'soy_yo', (f.usuario_id = s.usuario) or (f.rol = 'trabajador' and v_es_trabajador),
        'firmado_en', f.firmado_en, 'declaracion', f.declaracion, 'hash_prev', encode(f.hash_prev, 'hex'),
        'hash_firma', encode(f.hash_firma, 'hex'), 'firma_sha256', encode(f.firma_sha256, 'hex'),
        'firma_png_base64', case when f.firma_png is null then null else replace(encode(f.firma_png, 'base64'), E'\n', '') end,
        'sello', case when f.auditoria_seq is null then null
                      else jsonb_build_object('auditoria_seq', f.auditoria_seq, 'hash', encode(f.auditoria_hash, 'hex'), 'en', f.firmado_en) end,
        'turno', f.estado = 'pendiente' and not exists (
            select 1 from nomina.documento_firmante o where o.documento_id = f.documento_id and o.orden < f.orden and o.estado <> 'firmado')
      ) order by f.orden, f.id) from nomina.documento_firmante f where f.documento_id = d.id), '[]'::jsonb),
    'eventos', coalesce((select jsonb_agg(jsonb_build_object('tipo', e.tipo, 'en', e.en, 'detalle', e.detalle) order by e.id)
                           from nomina.documento_evento e where e.documento_id = d.id), '[]'::jsonb));
end
$$;

-- Firma uno o varios documentos con la misma firma manuscrita (firma masiva). Cada firma entra en la cadena
-- de auditoría del cliente y queda encadenada con la anterior del mismo documento. Solo firma quien tiene
-- el turno: todos los firmantes de orden menor deben haber firmado ya.
create function api.documento_firmar(p_ids uuid[], p_firma_png text, p_declaracion text default 'Confirmo que he leído este documento y estoy de acuerdo con su contenido.')
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_png bytea;
  v_sha bytea;
  v_decl text := btrim(coalesce(p_declaracion, ''));
  v_id uuid;
  d nomina.documento;
  f nomina.documento_firmante;
  v_en timestamptz;
  v_prev bytea;
  v_hf bytea;
  v_seq bigint;
  v_hseq bytea;
  v_quedan int;
  v_res jsonb := '[]'::jsonb;
begin
  perform app.exigir_modulo('documentos_empleado');
  if p_ids is null or cardinality(p_ids) not between 1 and 100 then
    raise exception 'Indica entre 1 y 100 documentos' using errcode = '22023';
  end if;
  if length(v_decl) not between 1 and 500 then
    raise exception 'Declaración no válida' using errcode = '22023';
  end if;
  begin
    v_png := decode(regexp_replace(coalesce(p_firma_png, ''), '^data:image/png;base64,', ''), 'base64');
  exception when others then
    raise exception 'La firma no es una imagen PNG válida' using errcode = '22023';
  end;
  if octet_length(v_png) not between 100 and 200000 or substring(v_png from 1 for 8) <> '\x89504e470d0a1a0a'::bytea then
    raise exception 'La firma no es una imagen PNG válida' using errcode = '22023';
  end if;
  v_sha := sha256(v_png);
  foreach v_id in array p_ids loop
    select * into d from nomina.documento x where x.tenant_id = s.tenant and x.id = v_id for update;
    if not found then
      raise exception 'No eres firmante de este documento' using errcode = '42501';
    end if;
    select * into f from nomina.documento_firmante x
     where x.documento_id = d.id and (
           (x.rol = 'empresa' and x.usuario_id = s.usuario)
        or (x.rol = 'trabajador' and exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = x.worker_ref and t.user_id = s.usuario)))
     order by x.orden limit 1;
    if not found then
      raise exception 'No eres firmante de este documento' using errcode = '42501';
    end if;
    if f.rol = 'empresa' and s.rol = 'admin_tenant' and not s.mfa then
      raise exception 'El administrador necesita segundo factor para firmar' using errcode = '42501';
    end if;
    if f.estado = 'firmado' then
      v_res := v_res || jsonb_build_object('id', v_id, 'estado', 'omitida', 'motivo', 'ya_firmado');
      continue;
    end if;
    if d.estado <> 'pendiente_firma' or f.estado <> 'pendiente' then
      v_res := v_res || jsonb_build_object('id', v_id, 'estado', 'omitida', 'motivo', 'estado_' || d.estado);
      continue;
    end if;
    if exists (select 1 from nomina.documento_firmante o where o.documento_id = d.id and o.orden < f.orden and o.estado <> 'firmado') then
      v_res := v_res || jsonb_build_object('id', v_id, 'estado', 'omitida', 'motivo', 'turno');
      continue;
    end if;
    if d.huella <> sha256(d.contenido) then
      raise exception 'El archivo del documento no coincide con su huella' using errcode = 'XX001';
    end if;
    v_en := clock_timestamp();
    select o.hash_firma into v_prev from nomina.documento_firmante o
     where o.documento_id = d.id and o.estado = 'firmado' order by o.firmado_en desc, o.id desc limit 1;
    v_prev := coalesce(v_prev, d.huella);
    v_hf := nomina.hash_firma_doc(s.tenant, d.id, f.id, f.orden, d.huella, v_prev, v_sha, v_decl, v_en);
    v_seq := ledger.registrar_auditoria(s.tenant, s.actor, 'nomina.documento.firma', 'nomina.documento/' || d.id::text, null,
               jsonb_build_object('documento', d.id, 'firmante', f.id, 'orden', f.orden, 'rol', f.rol, 'huella', encode(d.huella, 'hex'),
                                  'hash_prev', encode(v_prev, 'hex'), 'hash_firma', encode(v_hf, 'hex'))::text);
    select a.hash into v_hseq from ledger.auditoria_admin a where a.tenant_id = s.tenant and a.seq = v_seq;
    update nomina.documento_firmante
       set estado = 'firmado', firma_png = v_png, firma_sha256 = v_sha, declaracion = v_decl, firmado_en = v_en,
           hash_prev = v_prev, hash_firma = v_hf, auditoria_seq = v_seq, auditoria_hash = v_hseq
     where id = f.id;
    insert into nomina.documento_evento (tenant_id, documento_id, tipo, por, detalle)
    values (s.tenant, d.id, 'firmado', s.actor, jsonb_build_object('orden', f.orden, 'rol', f.rol, 'masiva', cardinality(p_ids) > 1, 'auditoria_seq', v_seq));
    select count(*) into v_quedan from nomina.documento_firmante o where o.documento_id = d.id and o.estado = 'pendiente';
    if v_quedan = 0 then
      update nomina.documento set estado = 'firmado', firmado_en = v_en where id = d.id;
    else
      perform nomina.avisar_turno(s.tenant, d.id, s.actor);
    end if;
    v_res := v_res || jsonb_build_object('id', v_id, 'estado', case when v_quedan = 0 then 'firmado' else 'parcial' end,
                                          'orden', f.orden, 'auditoria_seq', v_seq, 'hash_firma', encode(v_hf, 'hex'), 'faltan', v_quedan);
  end loop;
  return v_res;
end
$$;

create function api.documento_rechazar(p_id uuid, p_motivo text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  d nomina.documento;
  f nomina.documento_firmante;
begin
  perform app.exigir_modulo('documentos_empleado');
  if length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Indica el motivo (al menos 5 caracteres)' using errcode = '22023';
  end if;
  select * into d from nomina.documento x where x.tenant_id = s.tenant and x.id = p_id for update;
  if not found then
    raise exception 'No eres firmante de este documento' using errcode = '42501';
  end if;
  select * into f from nomina.documento_firmante x
   where x.documento_id = d.id and x.estado = 'pendiente' and (
         (x.rol = 'empresa' and x.usuario_id = s.usuario)
      or (x.rol = 'trabajador' and exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = x.worker_ref and t.user_id = s.usuario)))
   order by x.orden limit 1;
  if not found then
    raise exception 'No eres firmante pendiente de este documento' using errcode = '42501';
  end if;
  if d.estado <> 'pendiente_firma' then
    raise exception 'El documento no está pendiente de firma' using errcode = '55000';
  end if;
  if exists (select 1 from nomina.documento_firmante o where o.documento_id = d.id and o.orden < f.orden and o.estado <> 'firmado') then
    raise exception 'Aún no es tu turno' using errcode = '55000';
  end if;
  update nomina.documento_firmante set estado = 'rechazado', motivo = btrim(p_motivo), firmado_en = clock_timestamp() where id = f.id;
  update nomina.documento set estado = 'rechazado', motivo = btrim(p_motivo) where id = d.id;
  insert into nomina.documento_evento (tenant_id, documento_id, tipo, por, detalle)
  values (s.tenant, d.id, 'rechazado', s.actor, jsonb_build_object('orden', f.orden, 'rol', f.rol, 'motivo', btrim(p_motivo)));
  return true;
end
$$;

create function api.documento_anular(p_id uuid, p_motivo text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  d nomina.documento;
begin
  perform app.exigir_modulo('documentos_empleado');
  perform l1.exigir_admin_mfa(s);
  if length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Indica el motivo (al menos 5 caracteres)' using errcode = '22023';
  end if;
  select * into d from nomina.documento x where x.tenant_id = s.tenant and x.id = p_id for update;
  if not found then
    raise exception 'El documento no existe en el cliente' using errcode = '42501';
  end if;
  if d.estado in ('firmado', 'rechazado', 'anulado') then
    raise exception 'Un documento % no se anula', d.estado using errcode = '42501';
  end if;
  update nomina.documento set estado = 'anulado', motivo = btrim(p_motivo) where id = d.id;
  insert into nomina.documento_evento (tenant_id, documento_id, tipo, por, detalle)
  values (s.tenant, d.id, 'anulado', s.actor, jsonb_build_object('motivo', btrim(p_motivo)));
  return true;
end
$$;

-- Guarda la huella del PDF «justificante de firmas» que generó el navegador. Solo cuenta la primera.
create function api.documento_registrar_justificante(p_id uuid, p_sha256 text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  d nomina.documento;
begin
  perform app.exigir_modulo('documentos_empleado');
  select * into d from nomina.documento x where x.tenant_id = s.tenant and x.id = p_id;
  if not found or not nomina.documento_visible(d.tenant_id, d.id, d.worker_ref, d.sede_id, d.estado, d.tipo) then
    raise exception 'El documento no existe o no es tuyo' using errcode = '42501';
  end if;
  if d.estado <> 'firmado' then
    raise exception 'El justificante se genera cuando firman todos' using errcode = '55000';
  end if;
  if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'Huella no válida' using errcode = '22023';
  end if;
  insert into nomina.documento_justificante (documento_id, tenant_id, sha256, registrado_por)
  values (d.id, s.tenant, decode(p_sha256, 'hex'), s.actor) on conflict (documento_id) do nothing;
  return true;
end
$$;

-- Recalcula la huella del archivo, la cadena de firmas, los sellos y la cadena de auditoría del cliente.
create function api.documento_verificar(p_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  d nomina.documento;
  f nomina.documento_firmante;
  a ledger.auditoria_admin;
  v_prev bytea;
  v_arch boolean;
  v_firmas boolean := true;
  v_sellos boolean := true;
  v_orden boolean := true;
  v_n int := 0;
  v_cadena jsonb;
begin
  select * into d from nomina.documento x where x.tenant_id = s.tenant and x.id = p_id;
  if not found or not nomina.documento_visible(d.tenant_id, d.id, d.worker_ref, d.sede_id, d.estado, d.tipo) then
    raise exception 'El documento no existe o no es tuyo' using errcode = '42501';
  end if;
  v_arch := d.huella = sha256(d.contenido);
  v_prev := d.huella;
  for f in select * from nomina.documento_firmante x where x.documento_id = d.id and x.estado = 'firmado' order by x.firmado_en, x.id loop
    v_n := v_n + 1;
    if f.hash_prev <> v_prev
       or f.firma_sha256 <> sha256(f.firma_png)
       or f.hash_firma <> nomina.hash_firma_doc(f.tenant_id, d.id, f.id, f.orden, d.huella, f.hash_prev, f.firma_sha256, f.declaracion, f.firmado_en) then
      v_firmas := false;
    end if;
    select * into a from ledger.auditoria_admin x where x.tenant_id = s.tenant and x.seq = f.auditoria_seq;
    if not found or a.hash <> f.auditoria_hash or a.accion <> 'nomina.documento.firma' or a.objeto <> 'nomina.documento/' || d.id::text
       or (a.despues::jsonb ->> 'hash_firma') <> encode(f.hash_firma, 'hex') then
      v_sellos := false;
    end if;
    -- Nadie firmó antes de que firmaran todos los de orden menor.
    if exists (select 1 from nomina.documento_firmante o where o.documento_id = d.id and o.orden < f.orden
                  and (o.estado <> 'firmado' or o.firmado_en > f.firmado_en)) then
      v_orden := false;
    end if;
    v_prev := f.hash_firma;
  end loop;
  v_cadena := ledger.verificar_auditoria(s.tenant);
  return jsonb_build_object('firmas', v_n, 'archivo_ok', v_arch, 'firmas_ok', v_firmas, 'sellos_ok', v_sellos, 'orden_ok', v_orden,
    'cadena_ok', (v_cadena ->> 'ok')::boolean,
    'ok', v_arch and v_firmas and v_sellos and v_orden and (v_cadena ->> 'ok')::boolean,
    'huella', encode(d.huella, 'hex'));
end
$$;

create view api.plantillas with (security_invoker = true) as
  select id, nombre, version, tipo, texto, marcadores, origen_archivo, encode(origen_sha256, 'hex') as origen_sha256, vigente, creada_en
    from nomina.plantilla;
create view api.documentos with (security_invoker = true) as
  select d.id, d.worker_ref, d.sede_id, d.tipo, d.titulo, d.periodo_desde, d.periodo_hasta, d.archivo_nombre, d.tamano,
         encode(d.huella, 'hex') as huella, d.plantilla_id, d.plantilla_version, d.requiere_firma, d.estado, d.motivo,
         d.publicado_en, d.visto_en, d.firmado_en,
         case when app.current_rol() = 'operario' or app.soy_admin_con_mfa() or app.current_rol() = 'supervisor'
              then core.nombre_de((select t.id from core.trabajador t where t.tenant_id = d.tenant_id and t.worker_ref = d.worker_ref)) end as nombre,
         (select count(*) from nomina.documento_firmante f where f.documento_id = d.id) as n_firmantes,
         (select count(*) from nomina.documento_firmante f where f.documento_id = d.id and f.estado = 'firmado') as n_firmados
    from nomina.documento d;
create view api.documento_firmantes with (security_invoker = true) as
  select f.id, f.documento_id, f.orden, f.rol, f.estado, f.motivo, f.firmado_en, encode(f.hash_firma, 'hex') as hash_firma,
         f.auditoria_seq, f.turno_avisado_en, f.recordatorios, f.ultimo_recordatorio_en, (f.usuario_id = auth.uid()) as soy_yo,
         case when f.rol = 'trabajador'
              then core.nombre_de((select t.id from core.trabajador t where t.tenant_id = f.tenant_id and t.worker_ref = f.worker_ref))
              else f.nombre end as nombre,
         (f.estado = 'pendiente' and not exists (
            select 1 from nomina.documento_firmante o where o.documento_id = f.documento_id and o.orden < f.orden and o.estado <> 'firmado')) as turno
    from nomina.documento_firmante f;
create view api.documento_eventos with (security_invoker = true) as
  select id, documento_id, tipo, en, detalle from nomina.documento_evento;

-- ---------------------------------------------------------------------------------------------
-- 9. Finiquito parcial
-- ---------------------------------------------------------------------------------------------

create function nomina.hash_finiquito(p_tenant uuid, p_id uuid, p_worker uuid, p_baja date, p_snapshot jsonb) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-FINIQUITO-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant) || ledger.uuid_bytes(p_id)
                || ledger.uuid_bytes(p_worker) || convert_to(p_baja::text, 'UTF8') || convert_to(p_snapshot::text, 'UTF8'))
$$;

-- Calcula el finiquito parcial de una persona: las variables del tramo que ningún periodo cerrado ha
-- recogido (desde el día siguiente al último cierre, o desde el día 1 del mes de la baja) hasta la baja,
-- los saldos de vacaciones y de bolsa de horas y los conceptos que de ahí se derivan. No guarda nada.
create function nomina.calcular_finiquito(p_tenant uuid, p_worker uuid, p_baja date, p_desde date default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  f nomina.ficha;
  v_desde date;
  v_cerrado date;
  v jsonb;
  v_vac numeric;
  v_ap numeric;
  v_pr numeric;
  v_bolsa bigint;
  v_extra int;
  v_desc int;
  v_con jsonb := '[]'::jsonb;
  v_avisos jsonb := '[]'::jsonb;
  v_solapa jsonb;
begin
  select * into w from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  if p_baja is null then
    raise exception 'La fecha de baja es obligatoria' using errcode = '22023';
  end if;
  select * into f from nomina.ficha x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  select max(p.hasta) into v_cerrado from nomina.periodo p where p.tenant_id = p_tenant and p.estado = 'cerrado' and p.hasta <= p_baja;
  v_desde := coalesce(p_desde, case when v_cerrado is not null and v_cerrado >= date_trunc('month', p_baja)::date - 31
                                    then v_cerrado + 1 end, date_trunc('month', p_baja)::date);
  if v_desde > p_baja then
    raise exception 'Todo el tramo hasta la baja ya está en un periodo cerrado' using errcode = '55000', detail = 'tramo_cerrado';
  end if;
  if p_baja - v_desde > 92 then
    raise exception 'El tramo del finiquito no puede pasar de 93 días' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('periodo', p.etiqueta, 'desde', p.desde, 'hasta', p.hasta) order by p.desde), '[]'::jsonb)
    into v_solapa from nomina.periodo p
   where p.tenant_id = p_tenant and p.estado = 'cerrado' and p.desde <= p_baja and p.hasta >= v_desde;
  if v_solapa <> '[]'::jsonb then
    v_avisos := v_avisos || jsonb_build_object('tipo', 'solapa_periodo_cerrado',
                  'texto', 'Parte del tramo ya está en un periodo cerrado: esos días ya se enviaron a la gestoría.', 'periodos', v_solapa);
  end if;
  v := nomina.variables_trabajador(p_tenant, p_worker, v_desde, p_baja);
  v_vac := l4.saldo(p_tenant, p_worker, 'vacaciones');
  v_ap := l4.saldo(p_tenant, p_worker, 'asuntos_propios');
  v_pr := l4.saldo(p_tenant, p_worker, 'permiso_retribuido');
  select coalesce(sum(b.minutos), 0) into v_bolsa from nomina.bolsa_horas b where b.tenant_id = p_tenant and b.worker_ref = p_worker;
  v_extra := (v -> 'minutos' ->> 'extra')::int;
  v_desc := (v ->> 'descuento_retraso_min')::int + (v ->> 'descuento_salida_min')::int;
  if v_extra > 0 then
    v_con := v_con || jsonb_build_object('sentido', 'a_favor', 'codigo', 'horas_extra_tramo', 'descripcion', 'Horas extra del tramo (a pagar: no hay tiempo de recuperarlas)',
                                         'cantidad', round(v_extra / 60.0, 2), 'unidad', 'horas', 'importe_eur', null, 'automatico', true);
  end if;
  if v_bolsa <> 0 then
    v_con := v_con || jsonb_build_object('sentido', case when v_bolsa > 0 then 'a_favor' else 'a_cargo' end, 'codigo', 'bolsa_horas',
                                         'descripcion', 'Saldo de la bolsa de horas', 'cantidad', round(abs(v_bolsa) / 60.0, 2), 'unidad', 'horas',
                                         'importe_eur', null, 'automatico', true);
  end if;
  if v_vac <> 0 then
    v_con := v_con || jsonb_build_object('sentido', case when v_vac > 0 then 'a_favor' else 'a_cargo' end, 'codigo', 'vacaciones_pendientes',
                                         'descripcion', case when v_vac > 0 then 'Vacaciones no disfrutadas' else 'Vacaciones disfrutadas de más' end,
                                         'cantidad', abs(v_vac), 'unidad', 'dias', 'importe_eur', null, 'automatico', true);
  end if;
  if v_desc > 0 then
    v_con := v_con || jsonb_build_object('sentido', 'a_cargo', 'codigo', 'descuento_retraso', 'descripcion', 'Descuento por retrasos y salidas anticipadas del tramo',
                                         'cantidad', round(v_desc / 60.0, 2), 'unidad', 'horas', 'importe_eur', null, 'automatico', true);
  end if;
  if (v -> 'minutos' ->> 'trabajados')::int = 0 and v -> 'ausencias' = '{}'::jsonb then
    v_avisos := v_avisos || jsonb_build_object('tipo', 'tramo_sin_actividad', 'texto', 'No hay fichajes ni ausencias en el tramo.');
  end if;
  if (v ->> 'turnos_sin_fichaje')::int > 0 then
    v_avisos := v_avisos || jsonb_build_object('tipo', 'turnos_sin_fichaje', 'texto', 'Hay turnos sin fichaje en el tramo: revísalos antes de cerrar.',
                                               'cantidad', (v ->> 'turnos_sin_fichaje')::int);
  end if;
  if f.codigo_empleado is null then
    v_avisos := v_avisos || jsonb_build_object('tipo', 'ficha_incompleta', 'texto', 'Falta el código de empleado en la ficha de nómina.');
  end if;
  return jsonb_build_object(
    'version', 1,
    'trabajador', jsonb_build_object('worker_ref', p_worker, 'sede_id', w.sede_id, 'estado', w.estado,
                                     'nombre', core.nombre_de(w.id), 'codigo_empleado', f.codigo_empleado, 'centro_coste', f.centro_coste,
                                     'sede', (select sd.nombre from core.sede sd where sd.tenant_id = p_tenant and sd.id = w.sede_id)),
    'fecha_baja', p_baja, 'desde', v_desde, 'hasta', p_baja, 'variables', v,
    'saldos', jsonb_build_object('vacaciones', v_vac, 'asuntos_propios', v_ap, 'permiso_retribuido', v_pr, 'bolsa_min', v_bolsa),
    'conceptos', v_con, 'avisos', v_avisos);
end
$$;

create function api.nomina_finiquito_calcular(p_worker_ref uuid, p_fecha_baja date, p_desde date default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.exigir_admin_mfa(s);
  perform l1.trabajador(s, p_worker_ref, false);
  return nomina.calcular_finiquito(s.tenant, p_worker_ref, p_fecha_baja, p_desde);
end
$$;

-- Cierra el finiquito: vuelve a calcularlo en el servidor (no se fía del navegador), le suma los conceptos
-- manuales [{sentido, codigo, descripcion, cantidad, unidad, importe_eur?}], lo congela con su huella y su
-- sello, y, si se pide, deja a cero la bolsa de horas con un apunte de ajuste.
create function api.nomina_finiquito_cerrar(p_worker_ref uuid, p_fecha_baja date, p_motivo text, p_desde date default null,
                                            p_manuales jsonb default '[]'::jsonb, p_liquidar_bolsa boolean default true) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_calc jsonb;
  v_con jsonb;
  m jsonb;
  v_id uuid := gen_random_uuid();
  v_favor numeric(12, 2) := 0;
  v_cargo numeric(12, 2) := 0;
  v_bolsa int;
  v_hash bytea;
  v_seq bigint;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  w := l1.trabajador(s, p_worker_ref, true);
  if length(btrim(coalesce(p_motivo, ''))) < 3 then
    raise exception 'Indica el motivo de la baja' using errcode = '22023';
  end if;
  if p_manuales is null or jsonb_typeof(p_manuales) <> 'array' or jsonb_array_length(p_manuales) > 40 then
    raise exception 'Conceptos mal formados (máximo 40)' using errcode = '22023';
  end if;
  perform ledger.bloquear_tenant(s.tenant);
  if exists (select 1 from nomina.finiquito f where f.tenant_id = s.tenant and f.worker_ref = p_worker_ref
                and not exists (select 1 from nomina.finiquito_anulacion a where a.finiquito_id = f.id)) then
    raise exception 'La persona ya tiene un finiquito vigente: anúlalo antes de cerrar otro' using errcode = '55000', detail = 'finiquito_vigente';
  end if;
  v_calc := nomina.calcular_finiquito(s.tenant, p_worker_ref, p_fecha_baja, p_desde);
  v_con := v_calc -> 'conceptos';
  for m in select * from jsonb_array_elements(p_manuales) loop
    if m ->> 'sentido' not in ('a_favor', 'a_cargo') or (m ->> 'codigo') !~ '^[a-z0-9_]{1,40}$'
       or length(btrim(coalesce(m ->> 'descripcion', ''))) not between 1 and 160
       or coalesce(m ->> 'unidad', 'eur') not in ('horas', 'dias', 'eur', 'unidades')
       or (m ->> 'cantidad')::numeric <= 0 or (m ->> 'importe_eur') is not null and (m ->> 'importe_eur')::numeric < 0 then
      raise exception 'Concepto manual no válido' using errcode = '22023';
    end if;
    v_con := v_con || jsonb_build_object('sentido', m ->> 'sentido', 'codigo', m ->> 'codigo', 'descripcion', btrim(m ->> 'descripcion'),
                                         'cantidad', (m ->> 'cantidad')::numeric, 'unidad', coalesce(m ->> 'unidad', 'eur'),
                                         'importe_eur', nullif(m ->> 'importe_eur', '')::numeric, 'automatico', false);
  end loop;
  select coalesce(sum((c ->> 'importe_eur')::numeric) filter (where c ->> 'sentido' = 'a_favor'), 0),
         coalesce(sum((c ->> 'importe_eur')::numeric) filter (where c ->> 'sentido' = 'a_cargo'), 0)
    into v_favor, v_cargo from jsonb_array_elements(v_con) c where c ->> 'importe_eur' is not null;
  v_bolsa := case when coalesce(p_liquidar_bolsa, true) then (v_calc -> 'saldos' ->> 'bolsa_min')::int else 0 end;
  v_calc := v_calc || jsonb_build_object('conceptos', v_con, 'motivo', btrim(p_motivo),
              'totales', jsonb_build_object('a_favor_eur', v_favor, 'a_cargo_eur', v_cargo, 'neto_eur', v_favor - v_cargo),
              'bolsa_liquidada_min', v_bolsa);
  v_hash := nomina.hash_finiquito(s.tenant, v_id, p_worker_ref, p_fecha_baja, v_calc);
  v_seq := ledger.registrar_auditoria(s.tenant, s.actor, 'nomina.finiquito', 'nomina.finiquito/' || v_id::text, null,
             jsonb_build_object('worker', p_worker_ref, 'baja', p_fecha_baja, 'hash', encode(v_hash, 'hex'))::text);
  insert into nomina.finiquito (id, tenant_id, worker_ref, sede_id, fecha_baja, desde, hasta, motivo, snapshot, total_a_favor_eur,
                                total_a_cargo_eur, bolsa_liquidada_min, hash, auditoria_seq, cerrado_por)
  values (v_id, s.tenant, p_worker_ref, w.sede_id, p_fecha_baja, (v_calc ->> 'desde')::date, p_fecha_baja, btrim(p_motivo), v_calc, v_favor, v_cargo,
          v_bolsa, v_hash, v_seq, s.actor);
  if v_bolsa <> 0 then
    insert into nomina.bolsa_horas (tenant_id, worker_ref, minutos, tipo, fecha, motivo, actor)
    values (s.tenant, p_worker_ref, -v_bolsa, 'ajuste', p_fecha_baja, 'Liquidación de la bolsa en el finiquito', s.actor);
  end if;
  return jsonb_build_object('id', v_id, 'hash', encode(v_hash, 'hex'), 'auditoria_seq', v_seq,
                            'totales', v_calc -> 'totales', 'bolsa_liquidada_min', v_bolsa);
end
$$;

create function api.nomina_finiquito_anular(p_id uuid, p_motivo text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f nomina.finiquito;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  if length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Indica el motivo (al menos 5 caracteres)' using errcode = '22023';
  end if;
  select * into f from nomina.finiquito x where x.tenant_id = s.tenant and x.id = p_id for update;
  if not found then
    raise exception 'El finiquito no existe en el cliente' using errcode = '42501';
  end if;
  if exists (select 1 from nomina.finiquito_anulacion a where a.finiquito_id = f.id) then
    raise exception 'El finiquito ya está anulado' using errcode = '55000';
  end if;
  insert into nomina.finiquito_anulacion (finiquito_id, tenant_id, motivo, por) values (f.id, s.tenant, btrim(p_motivo), s.actor);
  if f.bolsa_liquidada_min <> 0 then
    insert into nomina.bolsa_horas (tenant_id, worker_ref, minutos, tipo, fecha, motivo, actor)
    values (s.tenant, f.worker_ref, f.bolsa_liquidada_min, 'reversion', f.fecha_baja, 'Anulación del finiquito', s.actor);
  end if;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'nomina.finiquito.anular', 'nomina.finiquito/' || f.id::text, null,
            jsonb_build_object('motivo', btrim(p_motivo))::text);
  return true;
end
$$;

create function api.nomina_finiquito_verificar(p_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f nomina.finiquito;
  a ledger.auditoria_admin;
  v_hash boolean;
  v_sello boolean := false;
  v_cadena jsonb;
begin
  perform l1.exigir_admin_mfa(s);
  select * into f from nomina.finiquito x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then
    raise exception 'El finiquito no existe en el cliente' using errcode = '42501';
  end if;
  v_hash := f.hash = nomina.hash_finiquito(f.tenant_id, f.id, f.worker_ref, f.fecha_baja, f.snapshot);
  select * into a from ledger.auditoria_admin x where x.tenant_id = s.tenant and x.seq = f.auditoria_seq;
  if found then
    v_sello := a.accion = 'nomina.finiquito' and a.objeto = 'nomina.finiquito/' || f.id::text
               and (a.despues::jsonb ->> 'hash') = encode(f.hash, 'hex');
  end if;
  v_cadena := ledger.verificar_auditoria(s.tenant);
  return jsonb_build_object('hash_ok', v_hash, 'sello_ok', v_sello, 'cadena_ok', (v_cadena ->> 'ok')::boolean,
                            'ok', v_hash and v_sello and (v_cadena ->> 'ok')::boolean, 'hash', encode(f.hash, 'hex'));
end
$$;

create function api.nomina_finiquito_obtener(p_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f nomina.finiquito;
begin
  perform l1.exigir_admin_mfa(s);
  select * into f from nomina.finiquito x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then
    raise exception 'El finiquito no existe en el cliente' using errcode = '42501';
  end if;
  return jsonb_build_object('id', f.id, 'worker_ref', f.worker_ref, 'fecha_baja', f.fecha_baja, 'desde', f.desde, 'hasta', f.hasta,
    'motivo', f.motivo, 'cerrado_en', f.cerrado_en, 'hash', encode(f.hash, 'hex'), 'auditoria_seq', f.auditoria_seq,
    'anulado', exists (select 1 from nomina.finiquito_anulacion a where a.finiquito_id = f.id), 'snapshot', f.snapshot,
    'empresa', (select te.nombre from core.tenant te where te.id = f.tenant_id));
end
$$;

create view api.nomina_finiquitos with (security_invoker = true) as
  select f.id, f.worker_ref, f.sede_id, core.nombre_de((select t.id from core.trabajador t where t.tenant_id = f.tenant_id and t.worker_ref = f.worker_ref)) as nombre,
         f.fecha_baja, f.desde, f.hasta, f.motivo, f.total_a_favor_eur, f.total_a_cargo_eur, f.bolsa_liquidada_min,
         encode(f.hash, 'hex') as hash, f.auditoria_seq, f.cerrado_en,
         exists (select 1 from nomina.finiquito_anulacion a where a.finiquito_id = f.id) as anulado
    from nomina.finiquito f;

-- ---------------------------------------------------------------------------------------------
-- 10. Verificación de los perfiles de exportación con la documentación del fabricante
-- ---------------------------------------------------------------------------------------------

alter table nomina.perfil_export add column verificacion jsonb not null default '{}'::jsonb
  check (jsonb_typeof(verificacion) = 'object');
comment on column nomina.perfil_export.verificacion is
  'Qué se leyó de la documentación pública del fabricante, cuándo y qué se concluyó. estado: verificado | no_verificado.';

-- Lo leído el 17-12-2026 en las páginas públicas de soporte de cada fabricante. Ninguna publica el diseño de
-- columnas de un archivo de importación de variables, así que ningún perfil de fabricante queda como verificado.
create function nomina.verificacion_fabricante(p_origen text) returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select case p_origen
    when 'a3nom' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-17',
      'fuentes', jsonb_build_array(
        jsonb_build_object('titulo', 'Incidencias Excel: ¿Cómo exportar/importar incidencias a Excel? (a3asesor Nom)',
                           'url', 'https://a3responde.wolterskluwer.com/es/s/article/exportar-importar-incidencias-excel'),
        jsonb_build_object('titulo', 'Incidencias Excel: cómo crear formatos Excel para informar las incidencias del mes',
                           'url', 'https://a3responde.wolterskluwer.com/es/s/article/crear-formatos-excel-para-informar-incidencias-de-forma-masiva')),
      'hallazgo', 'El fabricante documenta que el Excel de incidencias lo exporta la propia aplicación (solo versión PLUS), que su estructura no se puede modificar y que los formatos propios (códigos 41 a 500) se definen dentro de la aplicación eligiendo concepto y si se informan unidades o importes. No publica un diseño de columnas para generarlo desde fuera.',
      'accion', 'Pide a la gestoría el Excel exportado desde su aplicación o su formato propio y copia aquí sus columnas y códigos de concepto.')
    when 'a3innuva' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-17',
      'fuentes', jsonb_build_array(
        jsonb_build_object('titulo', 'Cómo generar un listado con los conceptos variables (a3innuva Nómina)',
                           'url', 'https://taasupportportal.wolterskluwer.com/es/es-es/articulo/como-generar-un-3556710')),
      'hallazgo', 'La página leída explica cómo exportar a Excel los conceptos variables ya informados (Nómina / Incidencias / Conceptos variables) y no describe un archivo de importación con columnas definidas. El tema «Entrada datos Excel» del mismo portal no se pudo leer.',
      'accion', 'Pide a la gestoría el formato de entrada de datos por Excel de a3innuva Nómina y edita este perfil con sus columnas.')
    when 'sage' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-17',
      'fuentes', jsonb_build_array(
        jsonb_build_object('titulo', 'ERP ONLINE nómina - plantillas de conceptos (Sage Despachos Connected)',
                           'url', 'https://es-kb.sage.com/portal/app/portlets/results/view2.jsp?k2dockey=230808101623143')),
      'hallazgo', 'Sage Despachos Connected genera, con un asistente (Procesos / Incidencias / Conceptos salariales masivos), la plantilla Excel de cada empresa, año y mes; se rellena y se vuelve a importar. El diseño de esa plantilla no está publicado: lo fija la aplicación.',
      'accion', 'Descarga la plantilla desde la aplicación de la gestoría y copia sus columnas aquí, o rellénala a mano con el Excel de este perfil.')
    when 'contasol' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-17',
      'fuentes', '[]'::jsonb,
      'hallazgo', 'No se encontró documentación del fabricante sobre importar variables de nómina con este nombre. ContaSOL es un programa de contabilidad; la nómina del mismo fabricante es NominaSOL, de la que solo aparecieron guías de terceros, que no se usan.',
      'accion', 'Confirma con la gestoría qué programa usa y qué archivo admite antes de usar este perfil.')
    else '{}'::jsonb
  end
$$;

update nomina.perfil_export
   set verificacion = nomina.verificacion_fabricante(plantilla_origen),
       notas = 'Sin verificar: el fabricante no publica el diseño del archivo de importación (ver «verificación»). Edita las columnas, los códigos de concepto y el separador con el formato que te dé la gestoría.'
 where plantilla_origen in ('a3innuva', 'a3nom', 'sage', 'contasol');

create or replace function nomina.asegurar_perfiles(p_tenant uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_fijas jsonb := '[{"campo": "codigo_empleado", "titulo": "Código empleado"}, {"campo": "nombre", "titulo": "Nombre"},
                     {"campo": "centro_coste", "titulo": "Centro de coste"}, {"campo": "sede", "titulo": "Sede"}]';
  v_conc jsonb := '[
    {"campo": "trabajadas", "titulo": "Horas trabajadas", "codigo": "", "formato": "horas_decimal"},
    {"campo": "ordinarias", "titulo": "Horas ordinarias", "codigo": "", "formato": "horas_decimal"},
    {"campo": "extra", "titulo": "Horas extra", "codigo": "", "formato": "horas_decimal"},
    {"campo": "extra_pagar", "titulo": "Horas extra a pagar", "codigo": "", "formato": "horas_decimal"},
    {"campo": "extra_recuperar", "titulo": "Horas extra a recuperar", "codigo": "", "formato": "horas_decimal"},
    {"campo": "nocturnas", "titulo": "Horas nocturnas", "codigo": "", "formato": "horas_decimal"},
    {"campo": "festivas", "titulo": "Horas festivas", "codigo": "", "formato": "horas_decimal"},
    {"campo": "dias_trabajados", "titulo": "Días trabajados", "codigo": "", "formato": "numero"},
    {"campo": "retraso_min", "titulo": "Retraso (min)", "codigo": "", "formato": "minutos"},
    {"campo": "descuento_retraso_min", "titulo": "Descuento por retraso (min)", "codigo": "", "formato": "minutos"},
    {"campo": "ausencia:vacaciones", "titulo": "Vacaciones (días)", "codigo": "", "formato": "numero"},
    {"campo": "ausencia:permiso_retribuido", "titulo": "Permiso retribuido (días)", "codigo": "", "formato": "numero"},
    {"campo": "ausencia:asuntos_propios", "titulo": "Asuntos propios (días)", "codigo": "", "formato": "numero"},
    {"campo": "ausencia:ausencia_justificada", "titulo": "Ausencia justificada (días)", "codigo": "", "formato": "numero"},
    {"campo": "ausencia:baja", "titulo": "Baja (días)", "codigo": "", "formato": "numero"}]';
  v_nota text := 'Sin verificar: el fabricante no publica el diseño del archivo de importación (ver «verificación»). Edita las columnas, los códigos de concepto y el separador con el formato que te dé la gestoría.';
begin
  if exists (select 1 from nomina.perfil_export x where x.tenant_id = p_tenant) then
    return;
  end if;
  insert into nomina.perfil_export (tenant_id, nombre, plantilla_origen, filas, columnas_fijas, conceptos, verificado, notas, verificacion) values
    (p_tenant, 'Genérico por empleado', 'generico', 'por_empleado', v_fijas, v_conc, true,
     'Una fila por empleado y una columna por variable. Formato propio de Kanten: no depende de ningún programa de nómina.', '{}'),
    (p_tenant, 'Genérico por concepto', 'generico', 'por_concepto', v_fijas, v_conc, true,
     'Una fila por empleado y concepto, con el código de concepto y la cantidad. Rellena los códigos si la gestoría los pide.', '{}'),
    (p_tenant, 'a3innuva Nómina', 'a3innuva', 'por_concepto', v_fijas, v_conc, false, v_nota, nomina.verificacion_fabricante('a3innuva')),
    (p_tenant, 'A3Nom', 'a3nom', 'por_concepto', v_fijas, v_conc, false, v_nota, nomina.verificacion_fabricante('a3nom')),
    (p_tenant, 'Sage Nóminas', 'sage', 'por_concepto', v_fijas, v_conc, false, v_nota, nomina.verificacion_fabricante('sage')),
    (p_tenant, 'ContaSol Nómina', 'contasol', 'por_concepto', v_fijas, v_conc, false, v_nota, nomina.verificacion_fabricante('contasol'));
end
$$;

create or replace view api.nomina_perfiles with (security_invoker = true) as
  select id, nombre, plantilla_origen, formato, separador, decimal_sep, codificacion, con_cabecera, filas, columnas_fijas, conceptos,
         titulos_largo, verificado, notas, activo, verificacion from nomina.perfil_export;

-- ---------------------------------------------------------------------------------------------
-- 11. Vistas y permisos
-- ---------------------------------------------------------------------------------------------

revoke all on all functions in schema nomina from public, anon, authenticated, service_role;
grant execute on function nomina.hoja_visible(uuid, uuid, uuid, text) to authenticated;
grant execute on function nomina.documento_visible(uuid, uuid, uuid, uuid, text, text) to authenticated;
grant execute on function nomina.procesar_recordatorios(timestamptz, uuid) to service_role;
grant execute on function nomina.ejecutar_tareas(timestamptz) to service_role;

revoke all on function api.nomina_guardar_comunidad_sede(uuid, text), api.nomina_importar_calendario(text, int, jsonb, text, uuid[]),
  api.nomina_quitar_calendario(int, uuid[]), api.nomina_planificador(),
  api.nomina_plantilla_guardar(text, text, text, text, text), api.nomina_plantilla_retirar(uuid), api.nomina_plantilla_aplicar(uuid, uuid[], jsonb),
  api.documento_publicar(jsonb), api.documento_obtener(uuid), api.documento_firmar(uuid[], text, text), api.documento_rechazar(uuid, text),
  api.documento_anular(uuid, text), api.documento_registrar_justificante(uuid, text), api.documento_verificar(uuid),
  api.nomina_finiquito_calcular(uuid, date, date), api.nomina_finiquito_cerrar(uuid, date, text, date, jsonb, boolean),
  api.nomina_finiquito_anular(uuid, text), api.nomina_finiquito_verificar(uuid), api.nomina_finiquito_obtener(uuid)
  from public, anon, authenticated, service_role;
grant execute on function api.nomina_guardar_comunidad_sede(uuid, text), api.nomina_importar_calendario(text, int, jsonb, text, uuid[]),
  api.nomina_quitar_calendario(int, uuid[]), api.nomina_planificador(),
  api.nomina_plantilla_guardar(text, text, text, text, text), api.nomina_plantilla_retirar(uuid), api.nomina_plantilla_aplicar(uuid, uuid[], jsonb),
  api.documento_publicar(jsonb), api.documento_obtener(uuid), api.documento_firmar(uuid[], text, text), api.documento_rechazar(uuid, text),
  api.documento_anular(uuid, text), api.documento_registrar_justificante(uuid, text), api.documento_verificar(uuid),
  api.nomina_finiquito_calcular(uuid, date, date), api.nomina_finiquito_cerrar(uuid, date, text, date, jsonb, boolean),
  api.nomina_finiquito_anular(uuid, text), api.nomina_finiquito_verificar(uuid), api.nomina_finiquito_obtener(uuid)
  to authenticated;
grant select on api.plantillas, api.documentos, api.documento_firmantes, api.documento_eventos, api.nomina_finiquitos to authenticated;
