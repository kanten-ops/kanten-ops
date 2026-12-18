-- Bloque NOMINA-FIRMA (docs/descubrimiento/R_alcance_funcional_para_superar_a_skello.md, bloques 4, 5, 6 y 9):
-- cierre mensual de nómina, perfiles de exportación a la gestoría, hoja de horas firmable con sello del
-- libro inalterable, recargos y tolerancias configurables y compensación de horas extra. Decisiones
-- D-NOM-* de docs/REGISTRO_DE_DECISIONES.md.
--
-- Reglas de esta migración:
--  1. Todo lleva tenant_id, RLS y política de lectura. Las tablas no reciben INSERT, UPDATE ni DELETE de
--     la API: toda escritura pasa por funciones SECURITY DEFINER de api que confirman cliente, rol y
--     ámbito con l1.sesion() y llevan la puerta del módulo (app.exigir_modulo). Las lecturas no la llevan.
--  2. Lo cerrado y lo firmado es de solo inserción (cierre, líneas de cierre, firma, eventos de la hoja) o
--     queda bloqueado por disparador (hoja firmada). El sello de la firma es una entrada de la cadena
--     SHA-256 de auditoría del cliente (ledger.auditoria_admin).
--  3. Nada se envía: los recordatorios y los avisos a la gestoría se dejan en avisos.cola (la empresa
--     cliente pone su propio servidor de correo) y los destinatarios son campos abiertos.
--  4. Las políticas de la empresa (recargos, tolerancias, descuento, compensación, si el cierre exige
--     resolver pendientes) son datos configurables por cliente, no código. Los valores por defecto no
--     inventan ningún porcentaje: parten de cero.

create schema nomina;
revoke all on schema nomina from public, anon;
grant usage on schema nomina to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 1. Módulos nuevos y precio provisional
-- ---------------------------------------------------------------------------------------------

alter table core.modulo_catalogo
  add column if not exists precio_mensual_eur numeric(8, 2) check (precio_mensual_eur is null or precio_mensual_eur >= 0),
  add column if not exists precio_provisional boolean not null default true;
comment on column core.modulo_catalogo.precio_provisional is
  'true: el precio es una cifra de trabajo del equipo, no una tarifa aprobada por el propietario.';

insert into core.modulo_catalogo (modulo, nombre, descripcion, clase, precio_mensual_eur, precio_provisional) values
  ('cierre_nomina', 'Cierre de nómina y exportación a la gestoría',
   'Periodos de nómina con validación guiada, variables por empleado, recargos y tolerancias, compensación de horas extra, perfiles de exportación en Excel y CSV y preparación del envío a la gestoría.',
   'funcional', 19.00, true),
  ('firma_hojas', 'Firma electrónica de hojas de horas',
   'Hojas de horas por semana o mes con huella SHA-256, firma manuscrita del trabajador, sello del libro inalterable, recordatorios y firma masiva.',
   'funcional', 12.00, true)
on conflict (modulo) do nothing;

-- ---------------------------------------------------------------------------------------------
-- 2. Configuración por cliente (tres niveles: cliente, sede y trabajador)
-- ---------------------------------------------------------------------------------------------

create table nomina.config (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  jornada_ordinaria_min_dia int not null default 480 check (jornada_ordinaria_min_dia between 0 and 1440),
  extra_modo text not null default 'diaria' check (extra_modo in ('diaria', 'semanal')),
  jornada_semanal_min int not null default 2400 check (jornada_semanal_min between 0 and 10080),
  noche_desde time not null default '22:00',
  noche_hasta time not null default '06:00',
  domingos_festivos boolean not null default false,
  recargo_nocturno_pct numeric(6, 2) not null default 0 check (recargo_nocturno_pct between 0 and 1000),
  recargo_festivo_pct numeric(6, 2) not null default 0 check (recargo_festivo_pct between 0 and 1000),
  recargo_extra_pct numeric(6, 2) not null default 0 check (recargo_extra_pct between 0 and 1000),
  tolerancia_retraso_min int not null default 0 check (tolerancia_retraso_min between 0 and 240),
  tolerancia_salida_min int not null default 0 check (tolerancia_salida_min between 0 and 240),
  retraso_computa text not null default 'total' check (retraso_computa in ('total', 'exceso')),
  descuento_retraso text not null default 'ninguno' check (descuento_retraso in ('ninguno', 'proporcional')),
  descuento_redondeo_min int not null default 1 check (descuento_redondeo_min between 1 and 60),
  descuento_salida_anticipada boolean not null default false,
  compensacion_extra_defecto text not null default 'decidir' check (compensacion_extra_defecto in ('pagar', 'recuperar', 'decidir')),
  cierre_exige_resolver boolean not null default false,
  ficha_obligatorios text[] not null default array['codigo_empleado']
    check (ficha_obligatorios <@ array['codigo_empleado', 'centro_coste']::text[]),
  gestoria_destinatario text check (gestoria_destinatario is null or gestoria_destinatario ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  gestoria_asunto text not null default 'Variables de nómina {periodo}' check (length(gestoria_asunto) between 1 and 200),
  gestoria_cuerpo text not null default 'Se adjuntan las variables de nómina del periodo {periodo}. Huella del archivo: {huella}.'
    check (length(gestoria_cuerpo) between 1 and 5000),
  firma_recordatorio_cada_dias int not null default 2 check (firma_recordatorio_cada_dias between 1 and 30),
  firma_recordatorio_max int not null default 3 check (firma_recordatorio_max between 0 and 10),
  firma_jornada_defecto text not null default 'horas' check (firma_jornada_defecto in ('horas', 'dias')),
  actualizado_por uuid,
  actualizado_en timestamptz not null default now()
);

-- Tolerancias propias de una sede (sustituyen a las del cliente).
create table nomina.config_sede (
  tenant_id uuid not null,
  sede_id uuid not null,
  tolerancia_retraso_min int check (tolerancia_retraso_min is null or tolerancia_retraso_min between 0 and 240),
  tolerancia_salida_min int check (tolerancia_salida_min is null or tolerancia_salida_min between 0 and 240),
  primary key (tenant_id, sede_id),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete cascade
);

-- Festivos (adaptado de dayoffs de bbalet/jorani, MIT): día completo, mañana o tarde. Sin sede, valen
-- para todo el cliente; con sede, solo para ella (festivos por comunidad autónoma o localidad).
create table nomina.festivo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  sede_id uuid,
  fecha date not null,
  nombre text not null check (length(btrim(nombre)) between 1 and 120),
  tipo text not null default 'dia' check (tipo in ('dia', 'manana', 'tarde')),
  ambito text not null default 'empresa' check (ambito in ('nacional', 'autonomico', 'local', 'empresa')),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete cascade,
  unique (tenant_id, id)
);
create unique index festivo_unico on nomina.festivo (tenant_id, coalesce(sede_id, '00000000-0000-0000-0000-000000000000'::uuid), fecha);

-- Recargos a medida: ventana horaria, días de la semana (ISO, 1 = lunes) y, si se quiere, solo festivos.
create table nomina.regla_recargo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  codigo text not null check (codigo ~ '^[a-z][a-z0-9_]{1,30}$'),
  hora_desde time,
  hora_hasta time,
  dias_semana smallint[] not null default array[1, 2, 3, 4, 5, 6, 7]::smallint[]
    check (dias_semana <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[] and cardinality(dias_semana) >= 1),
  solo_festivo boolean not null default false,
  porcentaje numeric(6, 2) not null default 0 check (porcentaje between 0 and 1000),
  activa boolean not null default true,
  creado_en timestamptz not null default now(),
  check ((hora_desde is null) = (hora_hasta is null)),
  unique (tenant_id, id),
  unique (tenant_id, codigo)
);

-- Ficha de nómina: lo que la gestoría necesita y el libro no tiene.
create table nomina.ficha (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null,
  codigo_empleado text check (codigo_empleado is null or length(btrim(codigo_empleado)) between 1 and 40),
  centro_coste text check (centro_coste is null or length(btrim(centro_coste)) between 1 and 40),
  tipo_jornada text not null default 'horas' check (tipo_jornada in ('horas', 'dias')),
  jornada_min_dia int check (jornada_min_dia is null or jornada_min_dia between 0 and 1440),
  actualizado_en timestamptz not null default now(),
  primary key (tenant_id, worker_ref)
);

-- Pluses y otros conceptos manuales del periodo (importe, horas, unidades o días).
create table nomina.plus (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null,
  concepto text not null check (concepto ~ '^[a-z][a-z0-9_]{1,30}$'),
  descripcion text check (descripcion is null or length(descripcion) <= 200),
  cantidad numeric(10, 2) not null check (cantidad <> 0),
  unidad text not null default 'importe' check (unidad in ('importe', 'horas', 'unidades', 'dias')),
  fecha date not null,
  anulado boolean not null default false,
  creado_por uuid not null,
  creado_en timestamptz not null default now(),
  unique (tenant_id, id)
);
create index on nomina.plus (tenant_id, worker_ref, fecha);

-- ---------------------------------------------------------------------------------------------
-- 3. Periodos, cierre congelado y compensación de horas extra
-- ---------------------------------------------------------------------------------------------

create table nomina.periodo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  desde date not null,
  hasta date not null,
  etiqueta text not null check (length(btrim(etiqueta)) between 1 and 80),
  estado text not null default 'abierto' check (estado in ('abierto', 'cerrado')),
  cierres int not null default 0 check (cierres >= 0),
  creado_por uuid not null,
  creado_en timestamptz not null default now(),
  check (hasta >= desde and hasta <= desde + 366),
  unique (tenant_id, id),
  unique (tenant_id, desde, hasta)
);

-- Cada cierre es una fila nueva y no se toca nunca. Reabrir y volver a cerrar crea la versión siguiente.
create table nomina.cierre (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  periodo_id uuid not null,
  version int not null check (version >= 1),
  cerrado_por uuid not null,
  cerrado_en timestamptz not null default clock_timestamp(),
  forzado boolean not null default false,
  motivo_forzado text,
  advertencias jsonb not null default '[]'::jsonb,
  config jsonb not null,
  n_lineas int not null check (n_lineas >= 0),
  hash bytea not null check (octet_length(hash) = 32),
  auditoria_seq bigint,
  foreign key (tenant_id, periodo_id) references nomina.periodo (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (periodo_id, version)
);

-- Una línea por trabajador. No guarda el nombre: el nombre se resuelve al leer, de modo que un
-- derecho de supresión no choca con una tabla que no se puede modificar.
create table nomina.cierre_linea (
  tenant_id uuid not null,
  cierre_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid,
  variables jsonb not null,
  hash bytea not null check (octet_length(hash) = 32),
  primary key (cierre_id, worker_ref),
  foreign key (tenant_id, cierre_id) references nomina.cierre (tenant_id, id) on delete restrict
);
create index on nomina.cierre_linea (tenant_id, worker_ref);

create table nomina.reapertura (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  periodo_id uuid not null,
  cierre_id uuid not null,
  motivo text not null check (length(btrim(motivo)) between 10 and 500),
  por uuid not null,
  en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, periodo_id) references nomina.periodo (tenant_id, id) on delete restrict,
  foreign key (tenant_id, cierre_id) references nomina.cierre (tenant_id, id) on delete restrict
);

-- Pagar o recuperar las horas extra de un trabajador en un periodo (idea de la aceptación y el rechazo
-- de horas extra de bbalet/jorani, MIT, sin su código). Modificable solo mientras el periodo está abierto.
create table nomina.compensacion (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  periodo_id uuid not null,
  worker_ref uuid not null,
  modo text not null check (modo in ('pagar', 'recuperar')),
  minutos int check (minutos is null or minutos >= 0),
  automatica boolean not null default false,
  decidido_por uuid not null,
  decidido_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, periodo_id) references nomina.periodo (tenant_id, id) on delete cascade,
  unique (periodo_id, worker_ref)
);

-- Bolsa de horas: apuntes firmados (+ horas a recuperar, - horas disfrutadas), solo inserción.
create table nomina.bolsa_horas (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null,
  minutos int not null check (minutos <> 0),
  tipo text not null check (tipo in ('extra_recuperable', 'descanso_compensatorio', 'ajuste', 'reversion')),
  periodo_id uuid,
  cierre_id uuid,
  fecha date not null,
  motivo text check (motivo is null or length(motivo) <= 300),
  actor uuid not null,
  en timestamptz not null default clock_timestamp()
);
create index on nomina.bolsa_horas (tenant_id, worker_ref);

-- ---------------------------------------------------------------------------------------------
-- 4. Perfiles de exportación y envíos a la gestoría
-- ---------------------------------------------------------------------------------------------

create table nomina.perfil_export (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  plantilla_origen text not null default 'generico' check (plantilla_origen in ('generico', 'a3innuva', 'a3nom', 'sage', 'contasol', 'otro')),
  formato text not null default 'ambos' check (formato in ('xlsx', 'csv', 'ambos')),
  separador text not null default ';' check (separador in (',', ';', E'\t', '|')),
  decimal_sep text not null default ',' check (decimal_sep in (',', '.')),
  codificacion text not null default 'utf-8-bom' check (codificacion in ('utf-8', 'utf-8-bom')),
  con_cabecera boolean not null default true,
  filas text not null default 'por_empleado' check (filas in ('por_empleado', 'por_concepto')),
  columnas_fijas jsonb not null default '[]'::jsonb check (jsonb_typeof(columnas_fijas) = 'array' and jsonb_array_length(columnas_fijas) <= 20),
  conceptos jsonb not null default '[]'::jsonb check (jsonb_typeof(conceptos) = 'array' and jsonb_array_length(conceptos) <= 80),
  titulos_largo jsonb not null default '{"concepto": "Código concepto", "descripcion": "Concepto", "cantidad": "Cantidad"}'::jsonb
    check (jsonb_typeof(titulos_largo) = 'object'),
  verificado boolean not null default false,
  notas text check (notas is null or length(notas) <= 1000),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, nombre)
);

-- Cada vez que alguien prepara el envío: huella del archivo y destinatario (campo abierto). No guarda
-- el archivo ni envía nada.
create table nomina.envio_gestoria (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  periodo_id uuid not null,
  cierre_id uuid,
  perfil_id uuid,
  perfil_nombre text not null,
  formato text not null check (formato in ('xlsx', 'csv')),
  destinatario text check (destinatario is null or destinatario ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  archivo_nombre text not null check (length(archivo_nombre) between 1 and 200),
  archivo_sha256 bytea not null check (octet_length(archivo_sha256) = 32),
  n_filas int not null check (n_filas >= 0),
  provisional boolean not null default false,
  aviso_id uuid,
  por uuid not null,
  en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, periodo_id) references nomina.periodo (tenant_id, id) on delete restrict
);

-- ---------------------------------------------------------------------------------------------
-- 5. Hojas de horas firmables
-- ---------------------------------------------------------------------------------------------

create table nomina.hoja (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null,
  sede_id uuid,
  desde date not null,
  hasta date not null,
  periodicidad text not null check (periodicidad in ('semana', 'mes', 'libre')),
  modo_jornada text not null check (modo_jornada in ('horas', 'dias')),
  contenido jsonb not null,
  hash_contenido bytea not null check (octet_length(hash_contenido) = 32),
  estado text not null default 'borrador' check (estado in ('borrador', 'enviada', 'vista', 'firmada', 'rechazada', 'anulada')),
  motivo text check (motivo is null or length(motivo) <= 500),
  destinatario_correo text check (destinatario_correo is null or destinatario_correo ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  mensaje text check (mensaje is null or length(mensaje) <= 1000),
  usuario_solicitante uuid not null,
  creada_por uuid not null,
  creada_en timestamptz not null default clock_timestamp(),
  enviada_en timestamptz,
  vista_en timestamptz,
  firmada_en timestamptz,
  check (hasta >= desde and hasta <= desde + 92),
  unique (tenant_id, id)
);
create unique index hoja_vigente on nomina.hoja (tenant_id, worker_ref, desde, hasta) where estado not in ('anulada', 'rechazada');
create index on nomina.hoja (tenant_id, estado);
create index on nomina.hoja (tenant_id, worker_ref);

create table nomina.hoja_evento (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  hoja_id uuid not null,
  tipo text not null check (tipo in ('creada', 'enviada', 'vista', 'recordatorio', 'firmada', 'rechazada', 'anulada')),
  por uuid,
  en timestamptz not null default clock_timestamp(),
  detalle jsonb not null default '{}'::jsonb,
  foreign key (tenant_id, hoja_id) references nomina.hoja (tenant_id, id) on delete restrict
);
create index on nomina.hoja_evento (tenant_id, hoja_id);

create table nomina.hoja_firma (
  hoja_id uuid primary key,
  tenant_id uuid not null,
  worker_ref uuid not null,
  firma_png bytea not null check (octet_length(firma_png) between 100 and 200000),
  firma_sha256 bytea not null check (octet_length(firma_sha256) = 32),
  declaracion text not null check (length(btrim(declaracion)) between 1 and 500),
  firmada_en timestamptz not null,
  hash_firma bytea not null check (octet_length(hash_firma) = 32),
  auditoria_seq bigint not null,
  auditoria_hash bytea not null check (octet_length(auditoria_hash) = 32),
  foreign key (tenant_id, hoja_id) references nomina.hoja (tenant_id, id) on delete restrict
);

-- Huella del PDF que generó el navegador (sin firma o ya firmado). Solo la primera de cada fase cuenta.
create table nomina.hoja_pdf (
  hoja_id uuid not null,
  tenant_id uuid not null,
  fase text not null check (fase in ('sin_firma', 'firmado')),
  sha256 bytea not null check (octet_length(sha256) = 32),
  registrado_por uuid not null,
  registrado_en timestamptz not null default clock_timestamp(),
  primary key (hoja_id, fase),
  foreign key (tenant_id, hoja_id) references nomina.hoja (tenant_id, id) on delete restrict
);

-- Recordatorios programados al enviar la hoja (cada N días, hasta M veces). No envían nada: al vencer
-- pasan a avisos.cola si hay correo, y siempre quedan visibles en la app del trabajador.
create table nomina.recordatorio (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  hoja_id uuid not null,
  n int not null check (n >= 1),
  programado_para timestamptz not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'encolado', 'cancelado')),
  aviso_id uuid,
  procesado_en timestamptz,
  foreign key (tenant_id, hoja_id) references nomina.hoja (tenant_id, id) on delete restrict,
  unique (hoja_id, n)
);
create index on nomina.recordatorio (estado, programado_para);

-- ---------------------------------------------------------------------------------------------
-- 6. Inmutabilidad y auditoría
-- ---------------------------------------------------------------------------------------------

create trigger solo_insercion_fila before update or delete on nomina.cierre
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on nomina.cierre_linea
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on nomina.reapertura
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on nomina.bolsa_horas
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on nomina.envio_gestoria
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on nomina.hoja_evento
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on nomina.hoja_firma
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on nomina.hoja_pdf
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on nomina.cierre
  for each statement execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on nomina.cierre_linea
  for each statement execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on nomina.hoja_firma
  for each statement execute function ledger.rechazar_modificacion();

-- La hoja: el contenido y la huella no cambian después de salir de borrador, una hoja firmada o anulada
-- no cambia nunca, y solo se borra un borrador.
create function nomina.proteger_hoja() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    if old.estado <> 'borrador' then
      raise exception 'Solo se borra una hoja en borrador' using errcode = '42501';
    end if;
    return old;
  end if;
  if old.estado in ('firmada', 'anulada', 'rechazada') then
    raise exception 'La hoja % está %, y no se modifica', old.id, old.estado using errcode = '42501';
  end if;
  if new.tenant_id is distinct from old.tenant_id or new.worker_ref is distinct from old.worker_ref
     or new.desde is distinct from old.desde or new.hasta is distinct from old.hasta
     or new.periodicidad is distinct from old.periodicidad or new.modo_jornada is distinct from old.modo_jornada
     or new.creada_por is distinct from old.creada_por or new.creada_en is distinct from old.creada_en then
    raise exception 'La identidad de la hoja no cambia' using errcode = '42501';
  end if;
  if old.estado <> 'borrador' and (new.contenido is distinct from old.contenido or new.hash_contenido is distinct from old.hash_contenido) then
    raise exception 'El contenido de una hoja enviada no cambia' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger before update or delete on nomina.hoja
  for each row execute function nomina.proteger_hoja();

-- El periodo cerrado no admite decisiones de compensación nuevas ni cambiadas.
create function nomina.proteger_compensacion() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
declare
  v_estado text;
begin
  select p.estado into v_estado from nomina.periodo p
   where p.tenant_id = coalesce(new.tenant_id, old.tenant_id) and p.id = coalesce(new.periodo_id, old.periodo_id);
  if v_estado = 'cerrado' then
    raise exception 'El periodo está cerrado: la compensación no cambia' using errcode = '42501';
  end if;
  return coalesce(new, old);
end
$$;
create trigger proteger before insert or update or delete on nomina.compensacion
  for each row execute function nomina.proteger_compensacion();

-- El periodo no se borra con cierres y su identidad no cambia.
create function nomina.proteger_periodo() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    if old.cierres > 0 or old.estado = 'cerrado' then
      raise exception 'Un periodo cerrado alguna vez no se borra' using errcode = '42501';
    end if;
    return old;
  end if;
  if new.desde is distinct from old.desde or new.hasta is distinct from old.hasta or new.tenant_id is distinct from old.tenant_id then
    raise exception 'Las fechas del periodo no cambian' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger before update or delete on nomina.periodo
  for each row execute function nomina.proteger_periodo();

create trigger auditar after insert or update or delete on nomina.config
  for each row execute function ledger.auditar_core('tenant_id', 'extra_modo', 'jornada_ordinaria_min_dia', 'descuento_retraso',
    'compensacion_extra_defecto', 'cierre_exige_resolver', 'tolerancia_retraso_min', 'recargo_nocturno_pct', 'recargo_festivo_pct',
    'recargo_extra_pct', 'gestoria_destinatario');
create trigger auditar after insert or update or delete on nomina.regla_recargo
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'codigo', 'porcentaje', 'activa');
create trigger auditar after insert or update or delete on nomina.periodo
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'desde', 'hasta', 'estado');
create trigger auditar after insert or update or delete on nomina.perfil_export
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'nombre', 'plantilla_origen', 'verificado');

-- ---------------------------------------------------------------------------------------------
-- 7. RLS y permisos: solo lectura para la API
-- ---------------------------------------------------------------------------------------------

revoke all on all tables in schema nomina from public, anon, authenticated, service_role;
grant select on all tables in schema nomina to authenticated;
-- La lista de hojas y la firma no se leen por columna: la firma solo sale por api.hoja_obtener.
revoke select on nomina.hoja_firma from authenticated;

alter table nomina.config enable row level security;
alter table nomina.config_sede enable row level security;
alter table nomina.festivo enable row level security;
alter table nomina.regla_recargo enable row level security;
alter table nomina.ficha enable row level security;
alter table nomina.plus enable row level security;
alter table nomina.periodo enable row level security;
alter table nomina.cierre enable row level security;
alter table nomina.cierre_linea enable row level security;
alter table nomina.reapertura enable row level security;
alter table nomina.compensacion enable row level security;
alter table nomina.bolsa_horas enable row level security;
alter table nomina.perfil_export enable row level security;
alter table nomina.envio_gestoria enable row level security;
alter table nomina.hoja enable row level security;
alter table nomina.hoja_evento enable row level security;
alter table nomina.hoja_firma enable row level security;
alter table nomina.hoja_pdf enable row level security;
alter table nomina.recordatorio enable row level security;

-- Datos de configuración sin nombres de personas: administrador, supervisor y dispatcher del cliente.
create policy config_leer on nomina.config for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() in ('admin_tenant', 'supervisor', 'dispatcher'));
create policy config_sede_leer on nomina.config_sede for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() in ('admin_tenant', 'supervisor', 'dispatcher'));
create policy festivo_leer on nomina.festivo for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() is not null and app.current_rol() <> 'superadmin');
create policy regla_leer on nomina.regla_recargo for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() in ('admin_tenant', 'supervisor', 'dispatcher'));
create policy perfil_leer on nomina.perfil_export for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- Datos de nómina de personas: administrador con segundo factor.
create policy ficha_leer on nomina.ficha for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy plus_leer on nomina.plus for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy periodo_leer on nomina.periodo for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() in ('admin_tenant', 'supervisor'));
create policy cierre_leer on nomina.cierre for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() in ('admin_tenant', 'supervisor'));
create policy cierre_linea_leer on nomina.cierre_linea for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.soy_admin_con_mfa() or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))));
create policy reapertura_leer on nomina.reapertura for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy compensacion_leer on nomina.compensacion for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy bolsa_leer on nomina.bolsa_horas for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.soy_admin_con_mfa()
              or exists (select 1 from core.trabajador t where t.tenant_id = bolsa_horas.tenant_id
                           and t.worker_ref = bolsa_horas.worker_ref and t.user_id = auth.uid())));
create policy envio_leer on nomina.envio_gestoria for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- Hojas: el administrador con segundo factor, el supervisor de la sede y el propio trabajador (sin ver
-- los borradores).
create function nomina.hoja_visible(p_tenant uuid, p_worker uuid, p_sede uuid, p_estado text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select app.en_mi_tenant(p_tenant) and (
    app.soy_admin_con_mfa()
    or (app.current_rol() = 'supervisor' and p_sede = any (app.current_sedes()))
    or (p_estado <> 'borrador' and exists (
          select 1 from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker and t.user_id = auth.uid())))
$$;
revoke all on function nomina.hoja_visible(uuid, uuid, uuid, text) from public, anon, service_role;
grant execute on function nomina.hoja_visible(uuid, uuid, uuid, text) to authenticated;

create policy hoja_leer on nomina.hoja for select to authenticated
  using (nomina.hoja_visible(tenant_id, worker_ref, sede_id, estado));
create policy hoja_evento_leer on nomina.hoja_evento for select to authenticated
  using (exists (select 1 from nomina.hoja h where h.tenant_id = hoja_evento.tenant_id and h.id = hoja_evento.hoja_id));
create policy hoja_firma_leer on nomina.hoja_firma for select to authenticated
  using (exists (select 1 from nomina.hoja h where h.tenant_id = hoja_firma.tenant_id and h.id = hoja_firma.hoja_id));
create policy hoja_pdf_leer on nomina.hoja_pdf for select to authenticated
  using (exists (select 1 from nomina.hoja h where h.tenant_id = hoja_pdf.tenant_id and h.id = hoja_pdf.hoja_id));
create policy recordatorio_leer on nomina.recordatorio for select to authenticated
  using (exists (select 1 from nomina.hoja h where h.tenant_id = recordatorio.tenant_id and h.id = recordatorio.hoja_id));

-- ---------------------------------------------------------------------------------------------
-- 8. Cálculo (internas: la API no las ejecuta)
-- ---------------------------------------------------------------------------------------------

create function nomina.cfg(p_tenant uuid) returns nomina.config
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c nomina.config;
begin
  insert into nomina.config (tenant_id) values (p_tenant) on conflict (tenant_id) do nothing;
  select * into c from nomina.config x where x.tenant_id = p_tenant;
  return c;
end
$$;

-- Minutos de un tramo [p_i, p_f) que caen en una franja horaria local de un día. Sin franja o con
-- franja de 24 horas cuenta el día entero. Una franja que cruza la medianoche (22:00-06:00) se parte
-- en dos dentro del mismo día natural.
create function nomina.ventana_min(p_i timestamptz, p_f timestamptz, p_dia date, p_tz text, p_h1 time, p_h2 time)
returns numeric
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select coalesce(sum(greatest(0, extract(epoch from least(p_f, w.f) - greatest(p_i, w.i)) / 60)), 0)
    from (
      select (p_dia::timestamp + a.d) at time zone p_tz as i, (p_dia::timestamp + a.h) at time zone p_tz as f
        from (
          select case when p_h1 is null or p_h2 is null or p_h1 = p_h2 then array[interval '0', interval '24 hours']
                      when p_h1 < p_h2 then array[p_h1::interval, p_h2::interval]
                      else array[interval '0', p_h2::interval] end as x
          union all
          select array[p_h1::interval, interval '24 hours'] where p_h1 is not null and p_h2 is not null and p_h1 > p_h2
        ) q, lateral (select q.x[1] as d, q.x[2] as h) a
    ) w
$$;

-- Variables de nómina de un trabajador entre dos fechas (ambas incluidas). Se calcula siempre desde
-- el libro (l1.tramos) y los datos de planificación, de modo que es recalculable. Los tiempos van en
-- minutos y las ausencias en días.
create function nomina.variables_trabajador(p_tenant uuid, p_worker uuid, p_desde date, p_hasta date)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c nomina.config := nomina.cfg(p_tenant);
  w core.trabajador;
  f nomina.ficha;
  v_tz text;
  v_jd int;
  v_tol_r int;
  v_tol_s int;
  v_ini_sem date;
  v_ini_p timestamptz;
  v_ini timestamptz;
  v_fin timestamptz;
  v_ti timestamptz[];
  v_tf timestamptz[];
  v_ai timestamptz[];
  s_dia date[]; s_i timestamptz[]; s_f timestamptz[]; s_min numeric[]; s_noc numeric[]; s_fes numeric[]; s_esf boolean[];
  v_trab numeric := 0;
  v_extra numeric := 0;
  v_noct numeric := 0;
  v_fest numeric := 0;
  v_dias int := 0;
  v_ret int := 0;
  v_dret int := 0;
  v_sal int := 0;
  v_dsal int := 0;
  v_sinf int := 0;
  v_aus jsonb;
  v_plus jsonb;
  v_rec jsonb := '{}'::jsonb;
  v_eq numeric := 0;
  v_m numeric;
  t record;
  r nomina.regla_recargo;
  ent timestamptz;
  sal timestamptz;
  v_comp int;
begin
  select * into w from core.trabajador x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  select * into f from nomina.ficha x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  v_tz := coalesce((select s.zona_horaria from core.sede s where s.tenant_id = p_tenant and s.id = w.sede_id), 'Europe/Madrid');
  v_jd := coalesce(f.jornada_min_dia, c.jornada_ordinaria_min_dia);
  select coalesce(cs.tolerancia_retraso_min, c.tolerancia_retraso_min), coalesce(cs.tolerancia_salida_min, c.tolerancia_salida_min)
    into v_tol_r, v_tol_s
    from (select 1) u left join nomina.config_sede cs on cs.tenant_id = p_tenant and cs.sede_id = w.sede_id;
  -- Con el modo semanal, la semana en curso se acumula desde su lunes aunque caiga antes del periodo.
  v_ini_sem := case when c.extra_modo = 'semanal' then date_trunc('week', p_desde::timestamp)::date else p_desde end;
  v_ini_p := p_desde::timestamp at time zone v_tz;
  v_ini := v_ini_sem::timestamp at time zone v_tz;
  v_fin := (p_hasta + 1)::timestamp at time zone v_tz;

  select coalesce(array_agg(x.i order by x.i), '{}'), coalesce(array_agg(x.f order by x.i), '{}') into v_ti, v_tf
    from (select greatest(t2.inicio, v_ini) as i, least(t2.fin, v_fin) as f
            from l1.tramos(p_tenant, p_worker, v_ini, v_fin) t2
           where t2.computa and t2.fin is not null and t2.fin > v_ini and t2.inicio < v_fin) x;

  -- Inicio de todo tramo del libro, también el que no computa: un turno con un fichaje por resolver no
  -- cuenta como turno sin fichaje (la validación ya lo señala aparte).
  select coalesce(array_agg(t3.inicio), '{}') into v_ai
    from l1.tramos(p_tenant, p_worker, v_ini - interval '3 hours', v_fin) t3 where t3.inicio is not null;

  -- Segmentos por día natural local, con sus minutos nocturnos y festivos.
  select coalesce(array_agg(q.dia order by q.dia, q.i), '{}'), coalesce(array_agg(q.i order by q.dia, q.i), '{}'),
         coalesce(array_agg(q.f order by q.dia, q.i), '{}'), coalesce(array_agg(q.mins order by q.dia, q.i), '{}'),
         coalesce(array_agg(q.noc order by q.dia, q.i), '{}'), coalesce(array_agg(q.fes order by q.dia, q.i), '{}'),
         coalesce(array_agg(q.esf order by q.dia, q.i), '{}')
    into s_dia, s_i, s_f, s_min, s_noc, s_fes, s_esf
    from (
      select sg.dia, sg.i, sg.f, extract(epoch from sg.f - sg.i) / 60 as mins,
             nomina.ventana_min(sg.i, sg.f, sg.dia, v_tz, c.noche_desde, c.noche_hasta) as noc,
             case when coalesce(fd.d, false) or (c.domingos_festivos and extract(isodow from sg.dia) = 7) or (coalesce(fd.m, false) and coalesce(fd.t, false))
                    then extract(epoch from sg.f - sg.i) / 60
                  else (case when coalesce(fd.m, false) then nomina.ventana_min(sg.i, sg.f, sg.dia, v_tz, '00:00'::time, '14:00'::time) else 0 end)
                     + (case when coalesce(fd.t, false) then nomina.ventana_min(sg.i, sg.f, sg.dia, v_tz, '14:00'::time, '00:00'::time) else 0 end) end as fes,
             (coalesce(fd.d, false) or coalesce(fd.m, false) or coalesce(fd.t, false) or (c.domingos_festivos and extract(isodow from sg.dia) = 7)) as esf
        from (
          select d.dia, greatest(x.i, d.dia::timestamp at time zone v_tz) as i, least(x.f, (d.dia + 1)::timestamp at time zone v_tz) as f
            from unnest(v_ti, v_tf) as x(i, f)
            join (select g::date as dia from generate_series(v_ini_sem::timestamp, p_hasta::timestamp, interval '1 day') g) d
              on x.i < (d.dia + 1)::timestamp at time zone v_tz and x.f > d.dia::timestamp at time zone v_tz
        ) sg
        left join (select fe.fecha, bool_or(fe.tipo = 'dia') as d, bool_or(fe.tipo = 'manana') as m, bool_or(fe.tipo = 'tarde') as t
                     from nomina.festivo fe
                    where fe.tenant_id = p_tenant and (fe.sede_id is null or fe.sede_id = w.sede_id)
                    group by fe.fecha) fd on fd.fecha = sg.dia
    ) q;

  select coalesce(sum(a.tot) filter (where a.dia >= p_desde), 0), coalesce(sum(a.ex) filter (where a.dia >= p_desde), 0),
         coalesce(sum(a.noc) filter (where a.dia >= p_desde), 0), coalesce(sum(a.fes) filter (where a.dia >= p_desde), 0),
         count(*) filter (where a.dia >= p_desde and a.tot > 0)
    into v_trab, v_extra, v_noct, v_fest, v_dias
    from (
      select b.dia, b.tot, b.noc, b.fes,
             case when c.extra_modo = 'diaria' then greatest(0, b.tot - v_jd)
                  else greatest(0, sum(b.tot) over (partition by date_trunc('week', b.dia::timestamp) order by b.dia) - c.jornada_semanal_min)
                     - greatest(0, sum(b.tot) over (partition by date_trunc('week', b.dia::timestamp) order by b.dia) - b.tot - c.jornada_semanal_min)
             end as ex
        from (select u.dia, sum(u.mins) as tot, sum(u.noc) as noc, sum(u.fes) as fes
                from unnest(s_dia, s_min, s_noc, s_fes) as u(dia, mins, noc, fes) group by u.dia) b
    ) a;

  -- Recargos a medida.
  for r in select * from nomina.regla_recargo x where x.tenant_id = p_tenant and x.activa order by x.codigo loop
    select coalesce(sum(nomina.ventana_min(u.i, u.f, u.dia, v_tz, r.hora_desde, r.hora_hasta)), 0) into v_m
      from unnest(s_dia, s_i, s_f, s_esf) as u(dia, i, f, esf)
     where u.dia >= p_desde and extract(isodow from u.dia)::smallint = any (r.dias_semana) and (not r.solo_festivo or u.esf);
    v_rec := v_rec || jsonb_build_object(r.codigo, jsonb_build_object('nombre', r.nombre, 'minutos', round(v_m), 'porcentaje', r.porcentaje));
    v_eq := v_eq + v_m * r.porcentaje / 100;
  end loop;
  v_eq := v_eq + v_noct * c.recargo_nocturno_pct / 100 + v_fest * c.recargo_festivo_pct / 100 + v_extra * c.recargo_extra_pct / 100;

  -- Retrasos y salidas anticipadas frente al turno publicado, con la tolerancia de la sede o del cliente.
  for t in select tv.inicio, tv.fin from l4.turnos_vigentes(p_tenant) tv
            where tv.worker_ref = p_worker and tv.inicio >= v_ini_p and tv.inicio < v_fin order by tv.inicio loop
    select min(x.i), max(x.f) into ent, sal
      from unnest(v_ti, v_tf) as x(i, f) where x.i >= t.inicio - interval '3 hours' and x.i < t.fin;
    if ent is null then
      if t.fin < clock_timestamp()
         and not exists (select 1 from unnest(v_ai) ai where ai >= t.inicio - interval '3 hours' and ai < t.fin)
         and not exists (
           select 1 from l4.ausencia a
             cross join lateral (select e.estado from l4.ausencia_estado e where e.ausencia_id = a.id order by e.id desc limit 1) e
            where a.tenant_id = p_tenant and a.worker_ref = p_worker and a.categoria <> 'no_disponible'
              and e.estado in ('aprobada', 'declarada')
              and a.desde <= (t.inicio at time zone v_tz)::date and a.hasta >= (t.inicio at time zone v_tz)::date) then
        v_sinf := v_sinf + 1;
      end if;
      continue;
    end if;
    v_comp := greatest(0, floor(extract(epoch from ent - t.inicio) / 60))::int;
    if v_comp > v_tol_r then
      v_comp := case c.retraso_computa when 'total' then v_comp else v_comp - v_tol_r end;
      v_ret := v_ret + v_comp;
      if c.descuento_retraso = 'proporcional' then
        v_dret := v_dret + (ceil(v_comp::numeric / c.descuento_redondeo_min) * c.descuento_redondeo_min)::int;
      end if;
    end if;
    v_comp := greatest(0, floor(extract(epoch from t.fin - sal) / 60))::int;
    if v_comp > v_tol_s then
      v_sal := v_sal + v_comp;
      if c.descuento_salida_anticipada and c.descuento_retraso = 'proporcional' then
        v_dsal := v_dsal + (ceil(v_comp::numeric / c.descuento_redondeo_min) * c.descuento_redondeo_min)::int;
      end if;
    end if;
  end loop;

  -- Ausencias vigentes por categoría. Las solicitadas aprobadas reparten sus días entre las fechas;
  -- las registradas (baja, justificada) cuentan los días naturales del periodo.
  select coalesce(jsonb_object_agg(k.categoria, k.dias), '{}'::jsonb) into v_aus
    from (
      select a.categoria,
             round(sum(case when a.clase = 'solicitada'
                            then a.dias * ov.n / (a.hasta - a.desde + 1) else ov.n end), 2) as dias
        from l4.ausencia a
        cross join lateral (select e.estado from l4.ausencia_estado e where e.ausencia_id = a.id order by e.id desc limit 1) e
        cross join lateral (select (least(a.hasta, p_hasta) - greatest(a.desde, p_desde) + 1)::numeric as n) ov
       where a.tenant_id = p_tenant and a.worker_ref = p_worker and a.categoria <> 'no_disponible'
         and a.desde <= p_hasta and a.hasta >= p_desde and e.estado in ('aprobada', 'declarada')
       group by a.categoria
    ) k;

  select coalesce(jsonb_object_agg(k.concepto, jsonb_build_object('cantidad', k.cantidad, 'unidad', k.unidad)), '{}'::jsonb) into v_plus
    from (select p.concepto, sum(p.cantidad) as cantidad, min(p.unidad) as unidad
            from nomina.plus p
           where p.tenant_id = p_tenant and p.worker_ref = p_worker and not p.anulado and p.fecha between p_desde and p_hasta
           group by p.concepto) k;

  return jsonb_build_object(
    'version', 1, 'desde', p_desde, 'hasta', p_hasta,
    'ficha', jsonb_build_object('codigo_empleado', f.codigo_empleado, 'centro_coste', f.centro_coste,
                                'tipo_jornada', coalesce(f.tipo_jornada, 'horas')),
    'minutos', jsonb_build_object('trabajados', round(v_trab), 'ordinarios', round(v_trab) - round(v_extra), 'extra', round(v_extra),
                                  'nocturnos', round(v_noct), 'festivos', round(v_fest)),
    'dias_trabajados', v_dias,
    'retraso_min', v_ret, 'descuento_retraso_min', v_dret,
    'salida_anticipada_min', v_sal, 'descuento_salida_min', v_dsal, 'turnos_sin_fichaje', v_sinf,
    'ausencias', v_aus, 'plus', v_plus, 'recargos', v_rec,
    'recargo_pct', jsonb_build_object('nocturno', c.recargo_nocturno_pct, 'festivo', c.recargo_festivo_pct, 'extra', c.recargo_extra_pct),
    'minutos_equivalentes_recargo', round(v_eq));
end
$$;

-- Líneas de un periodo para los trabajadores del ámbito (p_sedes nulo = todo el cliente), con la
-- compensación de horas extra aplicada: la decisión tomada o, sin ella, la por defecto del cliente.
create function nomina.lineas_periodo(p_tenant uuid, p_periodo uuid, p_sedes uuid[], p_sede uuid default null,
                                      p_worker uuid default null)
returns table (worker_ref uuid, sede_id uuid, variables jsonb)
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c nomina.config := nomina.cfg(p_tenant);
  p nomina.periodo;
  w record;
  v jsonb;
  d nomina.compensacion;
  v_extra int;
  v_rec int;
begin
  select * into p from nomina.periodo x where x.tenant_id = p_tenant and x.id = p_periodo;
  if not found then
    raise exception 'El periodo no existe en el cliente' using errcode = '42501';
  end if;
  for w in select t.worker_ref, t.sede_id, t.estado from core.trabajador t
            where t.tenant_id = p_tenant and (p_sedes is null or t.sede_id = any (p_sedes))
              and (p_sede is null or t.sede_id = p_sede) and (p_worker is null or t.worker_ref = p_worker)
            order by t.creado_en, t.id loop
    v := nomina.variables_trabajador(p_tenant, w.worker_ref, p.desde, p.hasta);
    v_extra := (v -> 'minutos' ->> 'extra')::int;
    select * into d from nomina.compensacion x where x.periodo_id = p_periodo and x.worker_ref = w.worker_ref;
    if found then
      v_rec := case d.modo when 'recuperar' then least(coalesce(d.minutos, v_extra), v_extra) else 0 end;
      v := v || jsonb_build_object('compensacion', jsonb_build_object('modo', d.modo, 'automatica', d.automatica, 'pendiente', false));
    else
      v_rec := case c.compensacion_extra_defecto when 'recuperar' then v_extra else 0 end;
      v := v || jsonb_build_object('compensacion', jsonb_build_object(
              'modo', case c.compensacion_extra_defecto when 'recuperar' then 'recuperar' else 'pagar' end,
              'automatica', true, 'pendiente', v_extra > 0 and c.compensacion_extra_defecto = 'decidir'));
    end if;
    v := jsonb_set(v, '{minutos}', (v -> 'minutos') || jsonb_build_object('extra_recuperar', v_rec, 'extra_pagar', v_extra - v_rec));
    -- Un trabajador dado de baja sin ninguna actividad en el periodo no aparece.
    if w.estado = 'baja' and (v -> 'minutos' ->> 'trabajados')::int = 0 and v -> 'ausencias' = '{}'::jsonb
       and v -> 'plus' = '{}'::jsonb then
      continue;
    end if;
    worker_ref := w.worker_ref;
    sede_id := w.sede_id;
    variables := v;
    return next;
  end loop;
end
$$;

-- Validación guiada del periodo: cada pendiente dice dónde se arregla. «bloquea» son los que el cliente
-- puede exigir resolver antes de cerrar; «aviso» no impiden cerrar nunca.
create function nomina.validar_periodo(p_tenant uuid, p_periodo uuid, p_sedes uuid[] default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c nomina.config := nomina.cfg(p_tenant);
  p nomina.periodo;
  w record;
  tr record;
  tu record;
  v_tz text;
  v_ini timestamptz;
  v_fin timestamptz;
  v_faltan text[];
  v_issues jsonb := '[]'::jsonb;
  v jsonb;
  v_cubierto boolean;
  v_haytramo boolean;
begin
  select * into p from nomina.periodo x where x.tenant_id = p_tenant and x.id = p_periodo;
  if not found then
    raise exception 'El periodo no existe en el cliente' using errcode = '42501';
  end if;
  for w in select t.worker_ref, t.sede_id, t.estado from core.trabajador t
            where t.tenant_id = p_tenant and (p_sedes is null or t.sede_id = any (p_sedes)) order by t.creado_en, t.id loop
    v_tz := coalesce((select s.zona_horaria from core.sede s where s.tenant_id = p_tenant and s.id = w.sede_id), 'Europe/Madrid');
    v_ini := p.desde::timestamp at time zone v_tz;
    v_fin := (p.hasta + 1)::timestamp at time zone v_tz;

    -- 1. Fichas incompletas.
    v_faltan := array(
      select k from unnest(c.ficha_obligatorios) k
       where not exists (select 1 from nomina.ficha f where f.tenant_id = p_tenant and f.worker_ref = w.worker_ref
                           and ((k = 'codigo_empleado' and f.codigo_empleado is not null)
                                or (k = 'centro_coste' and f.centro_coste is not null))));
    if w.estado <> 'baja' and cardinality(v_faltan) > 0 then
      v_issues := v_issues || jsonb_build_object('tipo', 'ficha_incompleta', 'severidad', 'bloquea', 'worker_ref', w.worker_ref,
        'detalle', jsonb_build_object('faltan', to_jsonb(v_faltan)),
        'ayuda', 'Completa la ficha de nómina de la persona en Nómina, Fichas.');
    end if;

    -- 2. Jornadas del libro sin resolver.
    v_haytramo := false;
    for tr in select * from l1.tramos(p_tenant, w.worker_ref, v_ini, v_fin) x loop
      if tr.estado in ('sin_salida', 'sin_entrada', 'abierta', 'cierre_automatico', 'sospechosa_corta') then
        v_issues := v_issues || jsonb_build_object('tipo', 'jornada_por_resolver', 'severidad', 'bloquea', 'worker_ref', w.worker_ref,
          'fecha', (coalesce(tr.inicio, tr.fin) at time zone v_tz)::date,
          'detalle', jsonb_build_object('estado', tr.estado),
          'ayuda', 'Pide o aprueba una corrección del fichaje de ese día en Solicitudes.');
      end if;
      if tr.computa then v_haytramo := true; end if;
    end loop;

    -- 3. Turnos que terminaron sin ningún fichaje ni ausencia que los cubra.
    for tu in select tv.turno_ref, tv.inicio, tv.fin from l4.turnos_vigentes(p_tenant) tv
               where tv.worker_ref = w.worker_ref and tv.inicio >= v_ini and tv.inicio < v_fin and tv.fin < clock_timestamp() loop
      if not exists (select 1 from l1.tramos(p_tenant, w.worker_ref, tu.inicio - interval '3 hours', tu.fin) x
                      where x.inicio < tu.fin and coalesce(x.fin, tu.fin) > tu.inicio - interval '3 hours') then
        select exists (
          select 1 from l4.ausencia a
            cross join lateral (select e.estado from l4.ausencia_estado e where e.ausencia_id = a.id order by e.id desc limit 1) e
           where a.tenant_id = p_tenant and a.worker_ref = w.worker_ref and a.categoria <> 'no_disponible'
             and e.estado in ('aprobada', 'declarada')
             and a.desde <= (tu.inicio at time zone v_tz)::date and a.hasta >= (tu.inicio at time zone v_tz)::date) into v_cubierto;
        if not v_cubierto then
          v_issues := v_issues || jsonb_build_object('tipo', 'turno_sin_fichaje', 'severidad', 'aviso', 'worker_ref', w.worker_ref,
            'fecha', (tu.inicio at time zone v_tz)::date,
            'ayuda', 'Registra la ausencia o añade el fichaje que falta antes de cerrar.');
        end if;
      end if;
    end loop;

    -- 4. Horas extra sin decidir (pagar o recuperar).
    if c.compensacion_extra_defecto = 'decidir' and w.estado <> 'baja'
       and not exists (select 1 from nomina.compensacion k where k.periodo_id = p_periodo and k.worker_ref = w.worker_ref) then
      v := nomina.variables_trabajador(p_tenant, w.worker_ref, p.desde, p.hasta);
      if (v -> 'minutos' ->> 'extra')::int > 0 then
        v_issues := v_issues || jsonb_build_object('tipo', 'compensacion_sin_decidir', 'severidad', 'aviso', 'worker_ref', w.worker_ref,
          'detalle', jsonb_build_object('extra_min', (v -> 'minutos' ->> 'extra')::int),
          'ayuda', 'Decide si las horas extra se pagan o se recuperan. Sin decidir se pagan.');
      end if;
    end if;
  end loop;

  -- 5. Correcciones de fichaje y ausencias sin decidir.
  for tr in select cr.worker_ref, cr.id, coalesce(cr.nueva_hora, cr.propuesta_en) as cuando from l1.correccion cr
             where cr.tenant_id = p_tenant and (p_sedes is null or cr.sede_id = any (p_sedes))
               and not exists (select 1 from l1.correccion_decision d where d.tenant_id = cr.tenant_id and d.correccion_id = cr.id)
               and coalesce(cr.nueva_hora, cr.propuesta_en) >= p.desde::timestamp - interval '1 day'
               and coalesce(cr.nueva_hora, cr.propuesta_en) < (p.hasta + 2)::timestamp loop
    v_issues := v_issues || jsonb_build_object('tipo', 'correccion_pendiente', 'severidad', 'bloquea', 'worker_ref', tr.worker_ref,
      'fecha', tr.cuando::date, 'ayuda', 'Aprueba o rechaza la corrección en Solicitudes.');
  end loop;
  for tr in select a.worker_ref, a.desde from l4.ausencia a
             where a.tenant_id = p_tenant and a.clase = 'solicitada' and (p_sedes is null or a.sede_id = any (p_sedes))
               and a.desde <= p.hasta and a.hasta >= p.desde
               and not exists (select 1 from l4.ausencia_estado e where e.ausencia_id = a.id) loop
    v_issues := v_issues || jsonb_build_object('tipo', 'ausencia_pendiente', 'severidad', 'bloquea', 'worker_ref', tr.worker_ref,
      'fecha', tr.desde, 'ayuda', 'Aprueba o rechaza la ausencia en Solicitudes.');
  end loop;

  -- 6. Hojas de horas del periodo todavía sin firmar.
  for tr in select h.worker_ref, h.desde from nomina.hoja h
             where h.tenant_id = p_tenant and h.estado in ('enviada', 'vista') and (p_sedes is null or h.sede_id = any (p_sedes))
               and h.desde <= p.hasta and h.hasta >= p.desde loop
    v_issues := v_issues || jsonb_build_object('tipo', 'hoja_sin_firmar', 'severidad', 'aviso', 'worker_ref', tr.worker_ref,
      'fecha', tr.desde, 'ayuda', 'La hoja de horas sigue pendiente de firma. Puedes cerrar igualmente.');
  end loop;

  return jsonb_build_object(
    'n', jsonb_array_length(v_issues),
    'bloquean', (select count(*) from jsonb_array_elements(v_issues) i where i ->> 'severidad' = 'bloquea'),
    'avisos', (select count(*) from jsonb_array_elements(v_issues) i where i ->> 'severidad' = 'aviso'),
    'issues', v_issues);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 9. Huellas
-- ---------------------------------------------------------------------------------------------

create function nomina.hash_linea(p_tenant uuid, p_cierre uuid, p_worker uuid, p_variables jsonb) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-NOMINA-LINEA-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant)
                || ledger.uuid_bytes(p_cierre) || ledger.uuid_bytes(p_worker) || convert_to(p_variables::text, 'UTF8'))
$$;

create function nomina.hash_hoja(p_tenant uuid, p_hoja uuid, p_contenido jsonb) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-HOJA-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant)
                || ledger.uuid_bytes(p_hoja) || convert_to(p_contenido::text, 'UTF8'))
$$;

create function nomina.hash_firma(p_tenant uuid, p_hoja uuid, p_worker uuid, p_hash_contenido bytea, p_firma_sha bytea,
                                  p_declaracion text, p_en timestamptz) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-FIRMA-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant)
                || ledger.uuid_bytes(p_hoja) || ledger.uuid_bytes(p_worker) || p_hash_contenido || p_firma_sha
                || ledger.campo(p_declaracion) || ledger.micros(p_en))
$$;

-- Contenido de la hoja: lo que el trabajador firma. Días con entrada, salida y minutos (o solo presencia
-- si la jornada es por días) y los totales del periodo. El nombre se resuelve con core.nombre_de, de modo
-- que lo ve quien tiene derecho a verlo.
create function nomina.contenido_hoja(p_tenant uuid, p_worker uuid, p_desde date, p_hasta date, p_modo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  f nomina.ficha;
  v_tz text;
  v_ini timestamptz;
  v_fin timestamptz;
  v_ti timestamptz[];
  v_tf timestamptz[];
  v_dias jsonb;
  v jsonb;
begin
  select * into w from core.trabajador x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  select * into f from nomina.ficha x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  v_tz := coalesce((select s.zona_horaria from core.sede s where s.tenant_id = p_tenant and s.id = w.sede_id), 'Europe/Madrid');
  v_ini := p_desde::timestamp at time zone v_tz;
  v_fin := (p_hasta + 1)::timestamp at time zone v_tz;
  select coalesce(array_agg(x.i order by x.i), '{}'), coalesce(array_agg(x.f order by x.i), '{}') into v_ti, v_tf
    from (select greatest(t.inicio, v_ini) as i, least(t.fin, v_fin) as f
            from l1.tramos(p_tenant, p_worker, v_ini, v_fin) t
           where t.computa and t.fin is not null and t.fin > v_ini and t.inicio < v_fin) x;
  select coalesce(jsonb_agg(d.fila order by d.dia), '[]'::jsonb) into v_dias
    from (
      select g.dia,
             jsonb_build_object(
               'fecha', g.dia, 'dia_semana', extract(isodow from g.dia)::int,
               'festivo', exists (select 1 from nomina.festivo fe where fe.tenant_id = p_tenant and fe.fecha = g.dia
                                    and (fe.sede_id is null or fe.sede_id = w.sede_id)),
               'ausencia', (select a.categoria from l4.ausencia a
                              cross join lateral (select e.estado from l4.ausencia_estado e where e.ausencia_id = a.id order by e.id desc limit 1) e
                             where a.tenant_id = p_tenant and a.worker_ref = p_worker and a.categoria <> 'no_disponible'
                               and e.estado in ('aprobada', 'declarada') and a.desde <= g.dia and a.hasta >= g.dia limit 1),
               'minutos', round(coalesce(m.mins, 0)),
               'presente', coalesce(m.mins, 0) > 0)
             || case when p_modo = 'horas' and m.mins > 0
                     then jsonb_build_object('entrada', to_char(m.ent at time zone v_tz, 'HH24:MI'), 'salida', to_char(m.sal at time zone v_tz, 'HH24:MI'))
                     else '{}'::jsonb end as fila
        from (select gs::date as dia from generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 day') gs) g
        left join lateral (
          select sum(extract(epoch from least(x.f, (g.dia + 1)::timestamp at time zone v_tz) - greatest(x.i, g.dia::timestamp at time zone v_tz)) / 60) as mins,
                 min(greatest(x.i, g.dia::timestamp at time zone v_tz)) as ent,
                 max(least(x.f, (g.dia + 1)::timestamp at time zone v_tz)) as sal
            from unnest(v_ti, v_tf) as x(i, f)
           where x.i < (g.dia + 1)::timestamp at time zone v_tz and x.f > g.dia::timestamp at time zone v_tz) m on true
    ) d;
  v := nomina.variables_trabajador(p_tenant, p_worker, p_desde, p_hasta);
  return jsonb_build_object(
    'version', 1,
    'empresa', (select t.nombre from core.tenant t where t.id = p_tenant),
    'trabajador', jsonb_build_object('worker_ref', p_worker, 'nombre', core.nombre_de(w.id), 'codigo_empleado', f.codigo_empleado),
    'sede', (select s.nombre from core.sede s where s.tenant_id = p_tenant and s.id = w.sede_id),
    'zona_horaria', v_tz,
    'periodo', jsonb_build_object('desde', p_desde, 'hasta', p_hasta),
    'modo_jornada', p_modo,
    'dias', v_dias,
    'totales', jsonb_build_object(
      'minutos', v -> 'minutos' -> 'trabajados', 'extra_min', v -> 'minutos' -> 'extra',
      'dias_trabajados', v -> 'dias_trabajados', 'ausencias', v -> 'ausencias'));
end
$$;

revoke all on function nomina.cfg(uuid), nomina.ventana_min(timestamptz, timestamptz, date, text, time, time),
  nomina.variables_trabajador(uuid, uuid, date, date), nomina.lineas_periodo(uuid, uuid, uuid[], uuid, uuid),
  nomina.validar_periodo(uuid, uuid, uuid[]), nomina.hash_linea(uuid, uuid, uuid, jsonb), nomina.hash_hoja(uuid, uuid, jsonb),
  nomina.hash_firma(uuid, uuid, uuid, bytea, bytea, text, timestamptz), nomina.contenido_hoja(uuid, uuid, date, date, text)
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- 10. Perfiles de exportación de partida
-- ---------------------------------------------------------------------------------------------

-- Crea, solo la primera vez, los perfiles de partida del cliente: dos genéricos que funcionan sin saber
-- nada del programa de la gestoría y cuatro perfiles de programas de nómina que se dejan como
-- plantillas editables y sin verificar: OpskrOn no conoce todavía el formato de importación real de
-- a3innuva, A3Nom, Sage ni ContaSol (las fuentes encontradas son artículos de terceros, no la
-- documentación del fabricante) y no lo inventa.
create function nomina.asegurar_perfiles(p_tenant uuid) returns void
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
  v_nota text := 'Plantilla sin verificar: el formato real de importación se debe contrastar con la documentación del fabricante o con la gestoría. Edita las columnas, los códigos de concepto y el separador antes de usarla.';
begin
  if exists (select 1 from nomina.perfil_export x where x.tenant_id = p_tenant) then
    return;
  end if;
  insert into nomina.perfil_export (tenant_id, nombre, plantilla_origen, filas, columnas_fijas, conceptos, verificado, notas) values
    (p_tenant, 'Genérico por empleado', 'generico', 'por_empleado', v_fijas, v_conc, true,
     'Una fila por empleado y una columna por variable. Formato propio de OpskrOn: no depende de ningún programa de nómina.'),
    (p_tenant, 'Genérico por concepto', 'generico', 'por_concepto', v_fijas, v_conc, true,
     'Una fila por empleado y concepto, con el código de concepto y la cantidad. Rellena los códigos si la gestoría los pide.'),
    (p_tenant, 'a3innuva Nómina', 'a3innuva', 'por_concepto', v_fijas, v_conc, false, v_nota),
    (p_tenant, 'A3Nom', 'a3nom', 'por_concepto', v_fijas, v_conc, false, v_nota),
    (p_tenant, 'Sage Nóminas', 'sage', 'por_concepto', v_fijas, v_conc, false, v_nota),
    (p_tenant, 'ContaSol Nómina', 'contasol', 'por_concepto', v_fijas, v_conc, false, v_nota);
end
$$;
revoke all on function nomina.asegurar_perfiles(uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- 11. API: configuración y maestros
-- ---------------------------------------------------------------------------------------------

create function api.nomina_config() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if s.rol not in ('admin_tenant', 'supervisor', 'dispatcher') then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  return to_jsonb(nomina.cfg(s.tenant)) - 'tenant_id' - 'actualizado_por';
end
$$;

create function api.nomina_guardar_config(p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c nomina.config;
  n nomina.config;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Configuración mal formada' using errcode = '22023';
  end if;
  c := nomina.cfg(s.tenant);
  n := jsonb_populate_record(c, p - 'tenant_id' - 'actualizado_por' - 'actualizado_en');
  update nomina.config set
    jornada_ordinaria_min_dia = n.jornada_ordinaria_min_dia, extra_modo = n.extra_modo, jornada_semanal_min = n.jornada_semanal_min,
    noche_desde = n.noche_desde, noche_hasta = n.noche_hasta, domingos_festivos = n.domingos_festivos,
    recargo_nocturno_pct = n.recargo_nocturno_pct, recargo_festivo_pct = n.recargo_festivo_pct, recargo_extra_pct = n.recargo_extra_pct,
    tolerancia_retraso_min = n.tolerancia_retraso_min, tolerancia_salida_min = n.tolerancia_salida_min,
    retraso_computa = n.retraso_computa, descuento_retraso = n.descuento_retraso, descuento_redondeo_min = n.descuento_redondeo_min,
    descuento_salida_anticipada = n.descuento_salida_anticipada, compensacion_extra_defecto = n.compensacion_extra_defecto,
    cierre_exige_resolver = n.cierre_exige_resolver, ficha_obligatorios = n.ficha_obligatorios,
    gestoria_destinatario = n.gestoria_destinatario, gestoria_asunto = n.gestoria_asunto, gestoria_cuerpo = n.gestoria_cuerpo,
    firma_recordatorio_cada_dias = n.firma_recordatorio_cada_dias, firma_recordatorio_max = n.firma_recordatorio_max,
    firma_jornada_defecto = n.firma_jornada_defecto, actualizado_por = s.usuario, actualizado_en = now()
   where tenant_id = s.tenant;
  return to_jsonb(nomina.cfg(s.tenant)) - 'tenant_id' - 'actualizado_por';
end
$$;

create function api.nomina_guardar_tolerancia_sede(p_sede uuid, p_retraso int, p_salida int) returns boolean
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
    delete from nomina.config_sede where tenant_id = s.tenant and sede_id = p_sede;
  else
    insert into nomina.config_sede (tenant_id, sede_id, tolerancia_retraso_min, tolerancia_salida_min)
    values (s.tenant, p_sede, p_retraso, p_salida)
    on conflict (tenant_id, sede_id) do update set tolerancia_retraso_min = excluded.tolerancia_retraso_min,
                                                    tolerancia_salida_min = excluded.tolerancia_salida_min;
  end if;
  return true;
end
$$;

create function api.nomina_guardar_festivo(p_id uuid, p_sede uuid, p_fecha date, p_nombre text, p_tipo text default 'dia',
                                           p_ambito text default 'empresa') returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  if p_sede is not null and not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if p_id is null then
    insert into nomina.festivo (id, tenant_id, sede_id, fecha, nombre, tipo, ambito)
    values (v_id, s.tenant, p_sede, p_fecha, btrim(p_nombre), coalesce(p_tipo, 'dia'), coalesce(p_ambito, 'empresa'));
  else
    update nomina.festivo set sede_id = p_sede, fecha = p_fecha, nombre = btrim(p_nombre), tipo = coalesce(p_tipo, 'dia'),
           ambito = coalesce(p_ambito, 'empresa')
     where tenant_id = s.tenant and id = p_id;
    if not found then
      raise exception 'El festivo no existe en el cliente' using errcode = '42501';
    end if;
  end if;
  return v_id;
end
$$;

create function api.nomina_borrar_festivo(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  delete from nomina.festivo where tenant_id = s.tenant and id = p_id;
  return found;
end
$$;

-- Carga una lista de festivos de golpe: [{fecha, nombre, tipo?, ambito?, sede_id?}]. Los repetidos se ignoran.
create function api.nomina_importar_festivos(p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  e jsonb;
  v_n int := 0;
  v_dup int := 0;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 400 then
    raise exception 'Lista de festivos mal formada (máximo 400)' using errcode = '22023';
  end if;
  for e in select * from jsonb_array_elements(p) loop
    if nullif(e ->> 'sede_id', '') is not null and not exists (
         select 1 from core.sede x where x.tenant_id = s.tenant and x.id = (e ->> 'sede_id')::uuid) then
      raise exception 'La sede no pertenece al cliente' using errcode = '42501';
    end if;
    begin
      insert into nomina.festivo (tenant_id, sede_id, fecha, nombre, tipo, ambito)
      values (s.tenant, nullif(e ->> 'sede_id', '')::uuid, (e ->> 'fecha')::date, btrim(e ->> 'nombre'),
              coalesce(e ->> 'tipo', 'dia'), coalesce(e ->> 'ambito', 'empresa'));
      v_n := v_n + 1;
    exception when unique_violation then
      v_dup := v_dup + 1;
    end;
  end loop;
  return jsonb_build_object('importados', v_n, 'repetidos', v_dup);
end
$$;

create function api.nomina_guardar_regla(p jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  n nomina.regla_recargo;
  v_id uuid := nullif(p ->> 'id', '')::uuid;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  n := jsonb_populate_record(null::nomina.regla_recargo, p - 'id' - 'tenant_id' - 'creado_en');
  if v_id is null then
    insert into nomina.regla_recargo (tenant_id, nombre, codigo, hora_desde, hora_hasta, dias_semana, solo_festivo, porcentaje, activa)
    values (s.tenant, btrim(n.nombre), n.codigo, n.hora_desde, n.hora_hasta,
            coalesce(n.dias_semana, array[1, 2, 3, 4, 5, 6, 7]::smallint[]), coalesce(n.solo_festivo, false),
            coalesce(n.porcentaje, 0), coalesce(n.activa, true))
    returning id into v_id;
  else
    update nomina.regla_recargo set nombre = btrim(n.nombre), codigo = n.codigo, hora_desde = n.hora_desde, hora_hasta = n.hora_hasta,
           dias_semana = coalesce(n.dias_semana, array[1, 2, 3, 4, 5, 6, 7]::smallint[]), solo_festivo = coalesce(n.solo_festivo, false),
           porcentaje = coalesce(n.porcentaje, 0), activa = coalesce(n.activa, true)
     where tenant_id = s.tenant and id = v_id;
    if not found then
      raise exception 'La regla no existe en el cliente' using errcode = '42501';
    end if;
  end if;
  return v_id;
end
$$;

create function api.nomina_borrar_regla(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  delete from nomina.regla_recargo where tenant_id = s.tenant and id = p_id;
  return found;
end
$$;

create function api.nomina_guardar_ficha(p_worker_ref uuid, p_codigo text, p_centro text, p_tipo_jornada text default 'horas',
                                         p_jornada_min_dia int default null) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  perform l1.trabajador(s, p_worker_ref, true);
  insert into nomina.ficha (tenant_id, worker_ref, codigo_empleado, centro_coste, tipo_jornada, jornada_min_dia)
  values (s.tenant, p_worker_ref, nullif(btrim(p_codigo), ''), nullif(btrim(p_centro), ''), coalesce(p_tipo_jornada, 'horas'), p_jornada_min_dia)
  on conflict (tenant_id, worker_ref) do update set codigo_empleado = excluded.codigo_empleado, centro_coste = excluded.centro_coste,
    tipo_jornada = excluded.tipo_jornada, jornada_min_dia = excluded.jornada_min_dia, actualizado_en = now();
  return true;
end
$$;

create function api.nomina_guardar_plus(p_worker_ref uuid, p_concepto text, p_descripcion text, p_cantidad numeric,
                                        p_unidad text, p_fecha date) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := gen_random_uuid();
  v_estado text;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  perform l1.trabajador(s, p_worker_ref, true);
  select p.estado into v_estado from nomina.periodo p where p.tenant_id = s.tenant and p_fecha between p.desde and p.hasta
   order by (p.estado = 'cerrado') desc limit 1;
  if v_estado = 'cerrado' then
    raise exception 'Ese día cae en un periodo cerrado: reabre el periodo antes' using errcode = '42501';
  end if;
  insert into nomina.plus (id, tenant_id, worker_ref, concepto, descripcion, cantidad, unidad, fecha, creado_por)
  values (v_id, s.tenant, p_worker_ref, p_concepto, nullif(btrim(p_descripcion), ''), p_cantidad, coalesce(p_unidad, 'importe'), p_fecha, s.actor);
  return v_id;
end
$$;

create function api.nomina_anular_plus(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  x nomina.plus;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  select * into x from nomina.plus p where p.tenant_id = s.tenant and p.id = p_id;
  if not found then
    raise exception 'El plus no existe en el cliente' using errcode = '42501';
  end if;
  if exists (select 1 from nomina.periodo p where p.tenant_id = s.tenant and x.fecha between p.desde and p.hasta and p.estado = 'cerrado') then
    raise exception 'Ese día cae en un periodo cerrado: reabre el periodo antes' using errcode = '42501';
  end if;
  update nomina.plus set anulado = true where tenant_id = s.tenant and id = p_id;
  return true;
end
$$;

create function api.nomina_asegurar_perfiles() returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.exigir_admin_mfa(s);
  perform nomina.asegurar_perfiles(s.tenant);
  return true;
end
$$;

create function api.nomina_guardar_perfil(p jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  n nomina.perfil_export;
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  e jsonb;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  n := jsonb_populate_record(null::nomina.perfil_export, p - 'id' - 'tenant_id' - 'creado_en');
  for e in select * from jsonb_array_elements(coalesce(n.conceptos, '[]'::jsonb)) loop
    if jsonb_typeof(e) <> 'object'
       or coalesce(e ->> 'campo', '') !~ '^(trabajadas|ordinarias|extra|extra_pagar|extra_recuperar|nocturnas|festivas|dias_trabajados|retraso_min|descuento_retraso_min|salida_anticipada_min|descuento_salida_min|turnos_sin_fichaje|equivalentes_recargo|(ausencia|plus|recargo):[a-z][a-z0-9_]{1,30})$'
       or length(coalesce(e ->> 'titulo', '')) not between 1 and 60
       or length(coalesce(e ->> 'codigo', '')) > 20
       or coalesce(e ->> 'formato', 'numero') not in ('horas_decimal', 'horas_hhmm', 'minutos', 'numero') then
      raise exception 'Concepto de exportación no válido: %', e using errcode = '22023';
    end if;
  end loop;
  for e in select * from jsonb_array_elements(coalesce(n.columnas_fijas, '[]'::jsonb)) loop
    if jsonb_typeof(e) <> 'object'
       or coalesce(e ->> 'campo', '') not in ('codigo_empleado', 'nombre', 'centro_coste', 'sede', 'worker_ref', 'periodo', 'periodo_desde', 'periodo_hasta')
       or length(coalesce(e ->> 'titulo', '')) not between 1 and 60 then
      raise exception 'Columna fija no válida: %', e using errcode = '22023';
    end if;
  end loop;
  if v_id is null then
    insert into nomina.perfil_export (tenant_id, nombre, plantilla_origen, formato, separador, decimal_sep, codificacion, con_cabecera,
                                      filas, columnas_fijas, conceptos, titulos_largo, verificado, notas, activo)
    values (s.tenant, btrim(n.nombre), coalesce(n.plantilla_origen, 'generico'), coalesce(n.formato, 'ambos'), coalesce(n.separador, ';'),
            coalesce(n.decimal_sep, ','), coalesce(n.codificacion, 'utf-8-bom'), coalesce(n.con_cabecera, true),
            coalesce(n.filas, 'por_empleado'), coalesce(n.columnas_fijas, '[]'::jsonb), coalesce(n.conceptos, '[]'::jsonb),
            coalesce(n.titulos_largo, '{"concepto": "Código concepto", "descripcion": "Concepto", "cantidad": "Cantidad"}'::jsonb),
            coalesce(n.verificado, false), n.notas, coalesce(n.activo, true))
    returning id into v_id;
  else
    update nomina.perfil_export set nombre = btrim(n.nombre), plantilla_origen = coalesce(n.plantilla_origen, 'generico'),
           formato = coalesce(n.formato, 'ambos'), separador = coalesce(n.separador, ';'), decimal_sep = coalesce(n.decimal_sep, ','),
           codificacion = coalesce(n.codificacion, 'utf-8-bom'), con_cabecera = coalesce(n.con_cabecera, true),
           filas = coalesce(n.filas, 'por_empleado'), columnas_fijas = coalesce(n.columnas_fijas, '[]'::jsonb),
           conceptos = coalesce(n.conceptos, '[]'::jsonb),
           titulos_largo = coalesce(n.titulos_largo, '{"concepto": "Código concepto", "descripcion": "Concepto", "cantidad": "Cantidad"}'::jsonb),
           verificado = coalesce(n.verificado, false), notas = n.notas, activo = coalesce(n.activo, true)
     where tenant_id = s.tenant and id = v_id;
    if not found then
      raise exception 'El perfil no existe en el cliente' using errcode = '42501';
    end if;
  end if;
  return v_id;
end
$$;

create function api.nomina_borrar_perfil(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  delete from nomina.perfil_export where tenant_id = s.tenant and id = p_id;
  return found;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 12. API: periodos, informe, cierre, compensación y bolsa de horas
-- ---------------------------------------------------------------------------------------------

create function api.nomina_crear_periodo(p_desde date, p_hasta date, p_etiqueta text default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  if p_desde is null or p_hasta is null then
    raise exception 'Fechas obligatorias' using errcode = '22023';
  end if;
  insert into nomina.periodo (id, tenant_id, desde, hasta, etiqueta, creado_por)
  values (v_id, s.tenant, p_desde, p_hasta,
          coalesce(nullif(btrim(p_etiqueta), ''), to_char(p_desde, 'DD/MM/YYYY') || ' a ' || to_char(p_hasta, 'DD/MM/YYYY')), s.actor);
  return v_id;
end
$$;

create function api.nomina_borrar_periodo(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  delete from nomina.periodo where tenant_id = s.tenant and id = p_id;
  return found;
end
$$;

create function nomina.ambito(s l1.sesion) returns uuid[]
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select case when s.rol = 'admin_tenant' and s.mfa then null else coalesce(s.sedes, '{}'::uuid[]) end $$;

create function nomina.exigir_lectura(s l1.sesion) returns void
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
begin
  if not ((s.rol = 'admin_tenant' and s.mfa) or s.rol = 'supervisor') then
    raise exception 'Solo el administrador con segundo factor o un supervisor' using errcode = '42501';
  end if;
end
$$;
revoke all on function nomina.ambito(l1.sesion), nomina.exigir_lectura(l1.sesion) from public, anon, authenticated, service_role;

create function api.nomina_validar(p_periodo uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform nomina.exigir_lectura(s);
  return nomina.validar_periodo(s.tenant, p_periodo, nomina.ambito(s));
end
$$;

-- Informe de variables por cliente, sede o trabajador. Con el periodo cerrado sale del cierre vigente
-- (congelado); abierto, se calcula en el momento y se marca como provisional.
create function api.nomina_informe(p_periodo uuid, p_sede uuid default null, p_worker_ref uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p nomina.periodo;
  k nomina.cierre;
  v_amb uuid[] := nomina.ambito(s);
  v_lineas jsonb;
  v_cfg jsonb;
begin
  perform nomina.exigir_lectura(s);
  select * into p from nomina.periodo x where x.tenant_id = s.tenant and x.id = p_periodo;
  if not found then
    raise exception 'El periodo no existe en el cliente' using errcode = '42501';
  end if;
  if p.estado = 'cerrado' then
    select * into k from nomina.cierre x where x.periodo_id = p.id order by x.version desc limit 1;
    select coalesce(jsonb_agg(jsonb_build_object('worker_ref', l.worker_ref, 'sede_id', l.sede_id,
             'sede', (select sd.nombre from core.sede sd where sd.tenant_id = l.tenant_id and sd.id = l.sede_id),
             'nombre', (select core.nombre_de(t.id) from core.trabajador t where t.tenant_id = l.tenant_id and t.worker_ref = l.worker_ref),
             'variables', l.variables) order by l.worker_ref), '[]'::jsonb) into v_lineas
      from nomina.cierre_linea l
     where l.cierre_id = k.id and (v_amb is null or l.sede_id = any (v_amb))
       and (p_sede is null or l.sede_id = p_sede) and (p_worker_ref is null or l.worker_ref = p_worker_ref);
    v_cfg := k.config;
  else
    select coalesce(jsonb_agg(jsonb_build_object('worker_ref', l.worker_ref, 'sede_id', l.sede_id,
             'sede', (select sd.nombre from core.sede sd where sd.tenant_id = s.tenant and sd.id = l.sede_id),
             'nombre', (select core.nombre_de(t.id) from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = l.worker_ref),
             'variables', l.variables) order by l.worker_ref), '[]'::jsonb) into v_lineas
      from nomina.lineas_periodo(s.tenant, p.id, v_amb, p_sede, p_worker_ref) l;
    v_cfg := to_jsonb(nomina.cfg(s.tenant)) - 'tenant_id' - 'actualizado_por';
  end if;
  return jsonb_build_object(
    'periodo', jsonb_build_object('id', p.id, 'desde', p.desde, 'hasta', p.hasta, 'etiqueta', p.etiqueta, 'estado', p.estado),
    'congelado', p.estado = 'cerrado',
    'provisional', p.estado <> 'cerrado',
    'cierre', case when k.id is null then null else jsonb_build_object('id', k.id, 'version', k.version, 'cerrado_en', k.cerrado_en,
              'hash', encode(k.hash, 'hex'), 'forzado', k.forzado, 'advertencias', k.advertencias) end,
    'config', v_cfg,
    'lineas', v_lineas);
end
$$;

create function api.nomina_decidir_compensacion(p_periodo uuid, p_worker_ref uuid, p_modo text, p_minutos int default null) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  perform l1.trabajador(s, p_worker_ref, true);
  if not exists (select 1 from nomina.periodo x where x.tenant_id = s.tenant and x.id = p_periodo) then
    raise exception 'El periodo no existe en el cliente' using errcode = '42501';
  end if;
  insert into nomina.compensacion (tenant_id, periodo_id, worker_ref, modo, minutos, decidido_por)
  values (s.tenant, p_periodo, p_worker_ref, p_modo, p_minutos, s.actor)
  on conflict (periodo_id, worker_ref) do update set modo = excluded.modo, minutos = excluded.minutos, automatica = false,
    decidido_por = excluded.decidido_por, decidido_en = clock_timestamp();
  return true;
end
$$;

create function api.nomina_cerrar(p_periodo uuid, p_forzar boolean default false, p_motivo text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c nomina.config;
  p nomina.periodo;
  v_val jsonb;
  v_lineas jsonb;
  l jsonb;
  v_cierre uuid := gen_random_uuid();
  v_version int;
  v_hashes bytea;
  v_hash bytea;
  v_seq bigint;
  v_rec int;
  v_n int;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  select * into p from nomina.periodo x where x.tenant_id = s.tenant and x.id = p_periodo for update;
  if not found then
    raise exception 'El periodo no existe en el cliente' using errcode = '42501';
  end if;
  if p.estado = 'cerrado' then
    raise exception 'El periodo ya está cerrado' using errcode = '55000', detail = 'periodo_cerrado';
  end if;
  c := nomina.cfg(s.tenant);
  v_val := nomina.validar_periodo(s.tenant, p.id, null);
  if (v_val ->> 'bloquean')::int > 0 and c.cierre_exige_resolver and not coalesce(p_forzar, false) then
    raise exception 'Hay % pendientes por resolver antes de cerrar', v_val ->> 'bloquean'
      using errcode = '55000', detail = 'pendientes_bloquean', hint = 'Resuélvelos o cierra forzando con un motivo.';
  end if;
  if coalesce(p_forzar, false) and length(btrim(coalesce(p_motivo, ''))) < 10 then
    raise exception 'Un cierre forzado necesita un motivo de al menos 10 caracteres' using errcode = '22023';
  end if;
  v_version := p.cierres + 1;
  select coalesce(jsonb_agg(jsonb_build_object('w', l2.worker_ref, 's', l2.sede_id, 'v', l2.variables) order by l2.worker_ref), '[]'::jsonb)
    into v_lineas from nomina.lineas_periodo(s.tenant, p.id, null) l2;
  -- Las horas extra sin decisión se fijan con la decisión por defecto del cliente antes de congelar.
  for l in select * from jsonb_array_elements(v_lineas) loop
    if (l -> 'v' -> 'minutos' ->> 'extra')::int > 0 and (l -> 'v' -> 'compensacion' ->> 'automatica')::boolean then
      insert into nomina.compensacion (tenant_id, periodo_id, worker_ref, modo, minutos, automatica, decidido_por)
      values (s.tenant, p.id, (l ->> 'w')::uuid, l -> 'v' -> 'compensacion' ->> 'modo', null, true, s.actor)
      on conflict (periodo_id, worker_ref) do nothing;
    end if;
  end loop;
  select string_agg(nomina.hash_linea(s.tenant, v_cierre, (x ->> 'w')::uuid, x -> 'v'), ''::bytea order by (x ->> 'w')::uuid)
    into v_hashes from jsonb_array_elements(v_lineas) x;
  v_n := jsonb_array_length(v_lineas);
  v_hash := sha256(convert_to('KANTEN-NOMINA-CIERRE-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(s.tenant)
                   || ledger.uuid_bytes(v_cierre) || ledger.uuid_bytes(p.id) || int4send(v_version)
                   || convert_to(to_jsonb(c)::text, 'UTF8') || coalesce(v_hashes, ''::bytea));
  v_seq := ledger.registrar_auditoria(s.tenant, s.actor, 'nomina.cierre', 'nomina.periodo/' || p.id::text, null,
             jsonb_build_object('version', v_version, 'hash', encode(v_hash, 'hex'), 'lineas', v_n)::text);
  insert into nomina.cierre (id, tenant_id, periodo_id, version, cerrado_por, forzado, motivo_forzado, advertencias, config, n_lineas, hash, auditoria_seq)
  values (v_cierre, s.tenant, p.id, v_version, s.actor, coalesce(p_forzar, false) and (v_val ->> 'bloquean')::int > 0,
          case when coalesce(p_forzar, false) then btrim(p_motivo) end, v_val -> 'issues',
          to_jsonb(c) - 'tenant_id' - 'actualizado_por', v_n, v_hash, v_seq);
  for l in select * from jsonb_array_elements(v_lineas) loop
    insert into nomina.cierre_linea (tenant_id, cierre_id, worker_ref, sede_id, variables, hash)
    values (s.tenant, v_cierre, (l ->> 'w')::uuid, nullif(l ->> 's', '')::uuid, l -> 'v',
            nomina.hash_linea(s.tenant, v_cierre, (l ->> 'w')::uuid, l -> 'v'));
    v_rec := (l -> 'v' -> 'minutos' ->> 'extra_recuperar')::int;
    if v_rec > 0 then
      insert into nomina.bolsa_horas (tenant_id, worker_ref, minutos, tipo, periodo_id, cierre_id, fecha, motivo, actor)
      values (s.tenant, (l ->> 'w')::uuid, v_rec, 'extra_recuperable', p.id, v_cierre, p.hasta, 'Horas extra a recuperar del periodo ' || p.etiqueta, s.actor);
    end if;
  end loop;
  update nomina.periodo set estado = 'cerrado', cierres = v_version where id = p.id;
  return jsonb_build_object('cierre_id', v_cierre, 'version', v_version, 'hash', encode(v_hash, 'hex'), 'n_lineas', v_n,
                            'pendientes', v_val ->> 'bloquean', 'avisos', v_val ->> 'avisos', 'auditoria_seq', v_seq);
end
$$;

create function api.nomina_reabrir(p_periodo uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p nomina.periodo;
  k nomina.cierre;
  b record;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  if length(btrim(coalesce(p_motivo, ''))) < 10 then
    raise exception 'Reabrir un periodo necesita un motivo de al menos 10 caracteres' using errcode = '22023';
  end if;
  select * into p from nomina.periodo x where x.tenant_id = s.tenant and x.id = p_periodo for update;
  if not found then
    raise exception 'El periodo no existe en el cliente' using errcode = '42501';
  end if;
  if p.estado <> 'cerrado' then
    raise exception 'El periodo no está cerrado' using errcode = '55000';
  end if;
  select * into k from nomina.cierre x where x.periodo_id = p.id order by x.version desc limit 1;
  -- Se revierten, con apuntes nuevos, las horas que el cierre pasó a la bolsa.
  for b in select bh.worker_ref, bh.minutos from nomina.bolsa_horas bh where bh.cierre_id = k.id and bh.tipo = 'extra_recuperable' loop
    insert into nomina.bolsa_horas (tenant_id, worker_ref, minutos, tipo, periodo_id, cierre_id, fecha, motivo, actor)
    values (s.tenant, b.worker_ref, -b.minutos, 'reversion', p.id, k.id, current_date, 'Reapertura del periodo ' || p.etiqueta, s.actor);
  end loop;
  insert into nomina.reapertura (tenant_id, periodo_id, cierre_id, motivo, por) values (s.tenant, p.id, k.id, btrim(p_motivo), s.actor);
  update nomina.periodo set estado = 'abierto' where id = p.id;
  -- Las decisiones automáticas se vuelven a calcular al cerrar de nuevo.
  delete from nomina.compensacion where periodo_id = p.id and automatica;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'nomina.reapertura', 'nomina.periodo/' || p.id::text, null,
            jsonb_build_object('version', k.version, 'motivo', btrim(p_motivo))::text);
  return jsonb_build_object('periodo', p.id, 'version_reabierta', k.version);
end
$$;

create function api.nomina_bolsa(p_worker_ref uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if not ((s.rol = 'admin_tenant' and s.mfa) or s.rol = 'operario') then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('worker_ref', t.worker_ref, 'nombre', core.nombre_de(t.id),
             'minutos', coalesce((select sum(b.minutos) from nomina.bolsa_horas b where b.tenant_id = t.tenant_id and b.worker_ref = t.worker_ref), 0))
           order by t.creado_en)
      from core.trabajador t
     where t.tenant_id = s.tenant and (p_worker_ref is null or t.worker_ref = p_worker_ref)
       and (s.rol = 'admin_tenant' or t.user_id = s.usuario)), '[]'::jsonb);
end
$$;

create function api.nomina_usar_bolsa(p_worker_ref uuid, p_minutos int, p_fecha date, p_motivo text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_saldo bigint;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  perform l1.trabajador(s, p_worker_ref, true);
  if p_minutos is null or p_minutos <= 0 or p_fecha is null then
    raise exception 'Minutos y fecha obligatorios' using errcode = '22023';
  end if;
  perform ledger.bloquear_tenant(s.tenant);
  select coalesce(sum(b.minutos), 0) into v_saldo from nomina.bolsa_horas b where b.tenant_id = s.tenant and b.worker_ref = p_worker_ref;
  if v_saldo < p_minutos then
    raise exception 'Saldo insuficiente en la bolsa de horas (%, pedido %)', v_saldo, p_minutos using errcode = '23514';
  end if;
  insert into nomina.bolsa_horas (tenant_id, worker_ref, minutos, tipo, fecha, motivo, actor)
  values (s.tenant, p_worker_ref, -p_minutos, 'descanso_compensatorio', p_fecha, nullif(btrim(p_motivo), ''), s.actor);
  return jsonb_build_object('saldo_min', v_saldo - p_minutos);
end
$$;

-- Prepara el envío a la gestoría: el navegador generó el archivo y aquí se registra su huella y el
-- destinatario (campo abierto). Si hay destinatario, el aviso queda en avisos.cola; no se envía nada.
create function api.nomina_registrar_envio(p_periodo uuid, p_perfil uuid, p_formato text, p_destinatario text,
                                           p_archivo_nombre text, p_sha256 text, p_n_filas int) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c nomina.config;
  p nomina.periodo;
  pf nomina.perfil_export;
  k nomina.cierre;
  v_id uuid := gen_random_uuid();
  v_aviso uuid;
  v_dest text := nullif(btrim(coalesce(p_destinatario, '')), '');
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'Huella no válida' using errcode = '22023';
  end if;
  select * into p from nomina.periodo x where x.tenant_id = s.tenant and x.id = p_periodo;
  if not found then
    raise exception 'El periodo no existe en el cliente' using errcode = '42501';
  end if;
  select * into pf from nomina.perfil_export x where x.tenant_id = s.tenant and x.id = p_perfil;
  if not found then
    raise exception 'El perfil no existe en el cliente' using errcode = '42501';
  end if;
  if p.estado = 'cerrado' then
    select * into k from nomina.cierre x where x.periodo_id = p.id order by x.version desc limit 1;
  end if;
  c := nomina.cfg(s.tenant);
  if v_dest is not null then
    insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
    values (s.tenant, s.usuario, v_dest,
            left(replace(replace(c.gestoria_asunto, '{periodo}', p.etiqueta), '{huella}', p_sha256), 200),
            left(replace(replace(c.gestoria_cuerpo, '{periodo}', p.etiqueta), '{huella}', p_sha256), 20000), 'nomina_gestoria')
    returning id into v_aviso;
  end if;
  insert into nomina.envio_gestoria (id, tenant_id, periodo_id, cierre_id, perfil_id, perfil_nombre, formato, destinatario,
                                     archivo_nombre, archivo_sha256, n_filas, provisional, aviso_id, por)
  values (v_id, s.tenant, p.id, k.id, pf.id, pf.nombre, p_formato, v_dest, p_archivo_nombre, decode(p_sha256, 'hex'),
          coalesce(p_n_filas, 0), p.estado <> 'cerrado', v_aviso, s.actor);
  return jsonb_build_object('id', v_id, 'aviso_id', v_aviso, 'provisional', p.estado <> 'cerrado', 'encolado', v_aviso is not null);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 13. API: hojas de horas firmables
-- ---------------------------------------------------------------------------------------------

-- Quien gestiona las hojas: administrador con segundo factor o supervisor de la sede.
create function nomina.exigir_gestion_hojas(s l1.sesion) returns void
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
begin
  if not ((s.rol = 'admin_tenant' and s.mfa) or s.rol = 'supervisor') then
    raise exception 'Solo el administrador con segundo factor o un supervisor' using errcode = '42501';
  end if;
end
$$;

-- Pasa una hoja de borrador a enviada, programa sus recordatorios y deja el aviso inicial en la cola
-- si la hoja trae correo. No envía nada.
create function nomina.enviar_hoja(s l1.sesion, p_id uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  h nomina.hoja;
  c nomina.config := nomina.cfg(s.tenant);
  v_ahora timestamptz := clock_timestamp();
  n int;
begin
  select * into h from nomina.hoja x where x.tenant_id = s.tenant and x.id = p_id for update;
  if not found then
    raise exception 'La hoja no existe en el cliente' using errcode = '42501';
  end if;
  if h.estado <> 'borrador' then
    raise exception 'La hoja ya se envió' using errcode = '55000';
  end if;
  update nomina.hoja set estado = 'enviada', enviada_en = v_ahora where id = h.id;
  insert into nomina.hoja_evento (tenant_id, hoja_id, tipo, por, detalle)
  values (s.tenant, h.id, 'enviada', s.actor, jsonb_build_object('correo', h.destinatario_correo is not null));
  for n in 1 .. c.firma_recordatorio_max loop
    insert into nomina.recordatorio (tenant_id, hoja_id, n, programado_para)
    values (s.tenant, h.id, n, v_ahora + make_interval(days => n * c.firma_recordatorio_cada_dias));
  end loop;
  if h.destinatario_correo is not null then
    insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
    values (s.tenant, h.usuario_solicitante, h.destinatario_correo,
            'Hoja de horas pendiente de firma: ' || to_char(h.desde, 'DD/MM/YYYY') || ' a ' || to_char(h.hasta, 'DD/MM/YYYY'),
            coalesce(h.mensaje, 'Tienes una hoja de horas pendiente de firma. Ábrela en la aplicación de tu empresa y fírmala.'),
            'firma_solicitud');
  end if;
end
$$;

create function api.hoja_crear(p_trabajadores uuid[], p_desde date, p_hasta date, p_periodicidad text, p_modo text,
                               p_enviar boolean default true, p_correos jsonb default '{}'::jsonb, p_mensaje text default null)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_ref uuid;
  v_id uuid;
  v_cont jsonb;
  v_creadas uuid[] := '{}';
  v_omitidas jsonb := '[]'::jsonb;
  v_correo text;
begin
  perform app.exigir_modulo('firma_hojas');
  perform nomina.exigir_gestion_hojas(s);
  if p_trabajadores is null or cardinality(p_trabajadores) not between 1 and 300 or p_desde is null or p_hasta is null
     or p_hasta < p_desde or p_modo not in ('horas', 'dias') or p_periodicidad not in ('semana', 'mes', 'libre') then
    raise exception 'Hoja mal formada' using errcode = '22023';
  end if;
  if p_periodicidad = 'semana' and p_hasta - p_desde <> 6 then
    raise exception 'Una hoja semanal abarca siete días' using errcode = '22023';
  end if;
  if p_periodicidad = 'mes' and not (p_desde = date_trunc('month', p_desde::timestamp)::date
                                     and p_hasta = (date_trunc('month', p_desde::timestamp) + interval '1 month - 1 day')::date) then
    raise exception 'Una hoja mensual abarca un mes natural entero' using errcode = '22023';
  end if;
  foreach v_ref in array p_trabajadores loop
    w := l1.trabajador(s, v_ref, true);
    if exists (select 1 from nomina.hoja h where h.tenant_id = s.tenant and h.worker_ref = v_ref and h.desde = p_desde
                  and h.hasta = p_hasta and h.estado not in ('anulada', 'rechazada')) then
      v_omitidas := v_omitidas || jsonb_build_object('worker_ref', v_ref, 'motivo', 'ya_existe');
      continue;
    end if;
    v_id := gen_random_uuid();
    v_cont := nomina.contenido_hoja(s.tenant, v_ref, p_desde, p_hasta, p_modo);
    v_correo := nullif(btrim(coalesce(p_correos ->> v_ref::text, '')), '');
    insert into nomina.hoja (id, tenant_id, worker_ref, sede_id, desde, hasta, periodicidad, modo_jornada, contenido, hash_contenido,
                             destinatario_correo, mensaje, usuario_solicitante, creada_por)
    values (v_id, s.tenant, v_ref, w.sede_id, p_desde, p_hasta, p_periodicidad, p_modo, v_cont,
            nomina.hash_hoja(s.tenant, v_id, v_cont), v_correo, nullif(btrim(coalesce(p_mensaje, '')), ''), s.usuario, s.actor);
    insert into nomina.hoja_evento (tenant_id, hoja_id, tipo, por) values (s.tenant, v_id, 'creada', s.actor);
    if coalesce(p_enviar, true) then
      perform nomina.enviar_hoja(s, v_id);
    end if;
    v_creadas := v_creadas || v_id;
  end loop;
  return jsonb_build_object('creadas', to_jsonb(v_creadas), 'omitidas', v_omitidas);
end
$$;

create function api.hoja_enviar(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('firma_hojas');
  perform nomina.exigir_gestion_hojas(s);
  if not exists (select 1 from nomina.hoja h where h.tenant_id = s.tenant and h.id = p_id
                    and nomina.hoja_visible(h.tenant_id, h.worker_ref, h.sede_id, h.estado)) then
    raise exception 'La hoja no existe en el cliente' using errcode = '42501';
  end if;
  perform nomina.enviar_hoja(s, p_id);
  return true;
end
$$;

create function api.hoja_anular(p_id uuid, p_motivo text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  h nomina.hoja;
begin
  perform app.exigir_modulo('firma_hojas');
  perform nomina.exigir_gestion_hojas(s);
  if length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Indica el motivo (al menos 5 caracteres)' using errcode = '22023';
  end if;
  select * into h from nomina.hoja x where x.tenant_id = s.tenant and x.id = p_id for update;
  if not found or not nomina.hoja_visible(h.tenant_id, h.worker_ref, h.sede_id, h.estado) then
    raise exception 'La hoja no existe en el cliente' using errcode = '42501';
  end if;
  if h.estado = 'firmada' then
    raise exception 'Una hoja firmada no se anula: queda como evidencia' using errcode = '42501';
  end if;
  update nomina.hoja set estado = 'anulada', motivo = btrim(p_motivo) where id = h.id;
  update nomina.recordatorio set estado = 'cancelado', procesado_en = clock_timestamp() where hoja_id = h.id and estado = 'pendiente';
  insert into nomina.hoja_evento (tenant_id, hoja_id, tipo, por, detalle)
  values (s.tenant, h.id, 'anulada', s.actor, jsonb_build_object('motivo', btrim(p_motivo)));
  return true;
end
$$;

-- Datos de una hoja para verla, imprimirla o generar su PDF: contenido, estado, sello y, si está
-- firmada, la imagen de la firma. Si quien la abre es el propio trabajador y estaba «enviada», pasa a
-- «vista».
create function api.hoja_obtener(p_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  h nomina.hoja;
  f nomina.hoja_firma;
  v_es_trabajador boolean;
begin
  select * into h from nomina.hoja x where x.tenant_id = s.tenant and x.id = p_id;
  if not found or not nomina.hoja_visible(h.tenant_id, h.worker_ref, h.sede_id, h.estado) then
    raise exception 'La hoja no existe o no es tuya' using errcode = '42501';
  end if;
  v_es_trabajador := exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = h.worker_ref and t.user_id = s.usuario);
  if v_es_trabajador and h.estado = 'enviada' then
    update nomina.hoja set estado = 'vista', vista_en = clock_timestamp() where id = h.id returning * into h;
    insert into nomina.hoja_evento (tenant_id, hoja_id, tipo, por) values (s.tenant, h.id, 'vista', s.actor);
  end if;
  select * into f from nomina.hoja_firma x where x.hoja_id = h.id;
  return jsonb_build_object(
    'id', h.id, 'worker_ref', h.worker_ref, 'sede_id', h.sede_id, 'desde', h.desde, 'hasta', h.hasta,
    'periodicidad', h.periodicidad, 'modo_jornada', h.modo_jornada, 'estado', h.estado, 'motivo', h.motivo,
    'creada_en', h.creada_en, 'enviada_en', h.enviada_en, 'vista_en', h.vista_en, 'firmada_en', h.firmada_en,
    'hash_contenido', encode(h.hash_contenido, 'hex'), 'contenido', h.contenido, 'es_trabajador', v_es_trabajador,
    'firma', case when f.hoja_id is null then null else jsonb_build_object(
        'png_base64', replace(encode(f.firma_png, 'base64'), E'\n', ''), 'firma_sha256', encode(f.firma_sha256, 'hex'),
        'declaracion', f.declaracion, 'firmada_en', f.firmada_en, 'hash_firma', encode(f.hash_firma, 'hex'),
        'sello', jsonb_build_object('auditoria_seq', f.auditoria_seq, 'hash', encode(f.auditoria_hash, 'hex'), 'en', f.firmada_en)) end,
    'eventos', coalesce((select jsonb_agg(jsonb_build_object('tipo', e.tipo, 'en', e.en, 'detalle', e.detalle) order by e.id)
                           from nomina.hoja_evento e where e.hoja_id = h.id), '[]'::jsonb),
    'recordatorios', coalesce((select jsonb_agg(jsonb_build_object('n', r.n, 'programado_para', r.programado_para, 'estado', r.estado) order by r.n)
                                 from nomina.recordatorio r where r.hoja_id = h.id), '[]'::jsonb));
end
$$;

-- Firma una o varias hojas propias con la misma firma manuscrita (firma masiva). Cada hoja recibe su
-- propio sello en la cadena de auditoría del cliente.
create function api.hoja_firmar(p_ids uuid[], p_firma_png text, p_declaracion text default 'Confirmo que las horas reflejadas en esta hoja son correctas.')
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_png bytea;
  v_sha bytea;
  v_decl text := btrim(coalesce(p_declaracion, ''));
  v_id uuid;
  h nomina.hoja;
  v_en timestamptz;
  v_hf bytea;
  v_seq bigint;
  v_hseq bytea;
  v_res jsonb := '[]'::jsonb;
begin
  perform app.exigir_modulo('firma_hojas');
  if p_ids is null or cardinality(p_ids) not between 1 and 100 then
    raise exception 'Indica entre 1 y 100 hojas' using errcode = '22023';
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
    select * into h from nomina.hoja x where x.tenant_id = s.tenant and x.id = v_id for update;
    if not found or not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = h.worker_ref and t.user_id = s.usuario) then
      raise exception 'Solo firma la hoja la propia persona' using errcode = '42501';
    end if;
    if h.estado not in ('enviada', 'vista') then
      v_res := v_res || jsonb_build_object('id', v_id, 'estado', 'omitida', 'motivo', 'estado_' || h.estado);
      continue;
    end if;
    -- El contenido que se firma es el que está guardado: se comprueba que sigue intacto.
    if h.hash_contenido <> nomina.hash_hoja(h.tenant_id, h.id, h.contenido) then
      raise exception 'El contenido de la hoja no coincide con su huella' using errcode = 'XX001';
    end if;
    v_en := clock_timestamp();
    v_hf := nomina.hash_firma(s.tenant, h.id, h.worker_ref, h.hash_contenido, v_sha, v_decl, v_en);
    v_seq := ledger.registrar_auditoria(s.tenant, s.actor, 'nomina.hoja.firma', 'nomina.hoja/' || h.id::text, null,
               jsonb_build_object('hoja', h.id, 'hash_contenido', encode(h.hash_contenido, 'hex'),
                                  'firma_sha256', encode(v_sha, 'hex'), 'hash_firma', encode(v_hf, 'hex'))::text);
    select a.hash into v_hseq from ledger.auditoria_admin a where a.tenant_id = s.tenant and a.seq = v_seq;
    insert into nomina.hoja_firma (hoja_id, tenant_id, worker_ref, firma_png, firma_sha256, declaracion, firmada_en, hash_firma,
                                   auditoria_seq, auditoria_hash)
    values (h.id, s.tenant, h.worker_ref, v_png, v_sha, v_decl, v_en, v_hf, v_seq, v_hseq);
    update nomina.hoja set estado = 'firmada', firmada_en = v_en where id = h.id;
    update nomina.recordatorio set estado = 'cancelado', procesado_en = v_en where hoja_id = h.id and estado = 'pendiente';
    insert into nomina.hoja_evento (tenant_id, hoja_id, tipo, por, detalle)
    values (s.tenant, h.id, 'firmada', s.actor, jsonb_build_object('masiva', cardinality(p_ids) > 1, 'auditoria_seq', v_seq));
    v_res := v_res || jsonb_build_object('id', v_id, 'estado', 'firmada', 'auditoria_seq', v_seq, 'hash_firma', encode(v_hf, 'hex'));
  end loop;
  return v_res;
end
$$;

create function api.hoja_rechazar(p_id uuid, p_motivo text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  h nomina.hoja;
begin
  perform app.exigir_modulo('firma_hojas');
  if length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Indica qué no es correcto (al menos 5 caracteres)' using errcode = '22023';
  end if;
  select * into h from nomina.hoja x where x.tenant_id = s.tenant and x.id = p_id for update;
  if not found or not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = h.worker_ref and t.user_id = s.usuario) then
    raise exception 'Solo la propia persona rechaza su hoja' using errcode = '42501';
  end if;
  if h.estado not in ('enviada', 'vista') then
    raise exception 'La hoja no está pendiente de firma' using errcode = '55000';
  end if;
  update nomina.hoja set estado = 'rechazada', motivo = btrim(p_motivo) where id = h.id;
  update nomina.recordatorio set estado = 'cancelado', procesado_en = clock_timestamp() where hoja_id = h.id and estado = 'pendiente';
  insert into nomina.hoja_evento (tenant_id, hoja_id, tipo, por, detalle)
  values (s.tenant, h.id, 'rechazada', s.actor, jsonb_build_object('motivo', btrim(p_motivo)));
  return true;
end
$$;

-- Guarda la huella del PDF que generó el navegador. Solo cuenta la primera de cada fase.
create function api.hoja_registrar_pdf(p_id uuid, p_fase text, p_sha256 text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  h nomina.hoja;
begin
  if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' or p_fase not in ('sin_firma', 'firmado') then
    raise exception 'Huella o fase no válidas' using errcode = '22023';
  end if;
  select * into h from nomina.hoja x where x.tenant_id = s.tenant and x.id = p_id;
  if not found or not nomina.hoja_visible(h.tenant_id, h.worker_ref, h.sede_id, h.estado) then
    raise exception 'La hoja no existe o no es tuya' using errcode = '42501';
  end if;
  if p_fase = 'firmado' and h.estado <> 'firmada' then
    raise exception 'La hoja no está firmada' using errcode = '55000';
  end if;
  insert into nomina.hoja_pdf (hoja_id, tenant_id, fase, sha256, registrado_por) values (h.id, s.tenant, p_fase, decode(p_sha256, 'hex'), s.actor)
  on conflict (hoja_id, fase) do nothing;
  return found;
end
$$;

-- Comprueba una hoja firmada: contenido contra su huella, firma contra la suya, y el sello contra la
-- cadena de auditoría del cliente.
create function api.hoja_verificar(p_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  h nomina.hoja;
  f nomina.hoja_firma;
  a ledger.auditoria_admin;
  v_cont boolean;
  v_firma boolean;
  v_sello boolean := false;
  v_cadena jsonb;
begin
  select * into h from nomina.hoja x where x.tenant_id = s.tenant and x.id = p_id;
  if not found or not nomina.hoja_visible(h.tenant_id, h.worker_ref, h.sede_id, h.estado) then
    raise exception 'La hoja no existe o no es tuya' using errcode = '42501';
  end if;
  v_cont := h.hash_contenido = nomina.hash_hoja(h.tenant_id, h.id, h.contenido);
  select * into f from nomina.hoja_firma x where x.hoja_id = h.id;
  if not found then
    return jsonb_build_object('firmada', false, 'contenido_ok', v_cont, 'ok', false);
  end if;
  v_firma := f.firma_sha256 = sha256(f.firma_png)
         and f.hash_firma = nomina.hash_firma(f.tenant_id, f.hoja_id, f.worker_ref, h.hash_contenido, f.firma_sha256, f.declaracion, f.firmada_en);
  select * into a from ledger.auditoria_admin x where x.tenant_id = s.tenant and x.seq = f.auditoria_seq;
  if found then
    v_sello := a.hash = f.auditoria_hash and a.accion = 'nomina.hoja.firma' and a.objeto = 'nomina.hoja/' || h.id::text
               and (a.despues::jsonb ->> 'hash_firma') = encode(f.hash_firma, 'hex')
               and (a.despues::jsonb ->> 'hash_contenido') = encode(h.hash_contenido, 'hex');
  end if;
  v_cadena := ledger.verificar_auditoria(s.tenant);
  return jsonb_build_object('firmada', true, 'contenido_ok', v_cont, 'firma_ok', v_firma, 'sello_ok', v_sello,
    'cadena_ok', (v_cadena ->> 'ok')::boolean, 'ok', v_cont and v_firma and v_sello and (v_cadena ->> 'ok')::boolean,
    'sello', jsonb_build_object('auditoria_seq', f.auditoria_seq, 'registrado_en', a.registrado_en, 'hash', encode(f.auditoria_hash, 'hex')),
    'hash_contenido', encode(h.hash_contenido, 'hex'));
end
$$;

-- Pasa a la cola de avisos los recordatorios cuya hora ha llegado. No envía nada. Sin cliente, procesa
-- todos (lo llama el planificador del servidor); con cliente, solo ese.
create function nomina.procesar_recordatorios(p_ahora timestamptz default null, p_tenant uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r record;
  v_ahora timestamptz := coalesce(p_ahora, clock_timestamp());
  v_aviso uuid;
  v_enc int := 0;
  v_canc int := 0;
begin
  for r in select rc.id, rc.n, rc.tenant_id, h.id as hoja_id, h.estado, h.destinatario_correo, h.usuario_solicitante, h.desde, h.hasta
             from nomina.recordatorio rc join nomina.hoja h on h.tenant_id = rc.tenant_id and h.id = rc.hoja_id
            where rc.estado = 'pendiente' and rc.programado_para <= v_ahora and (p_tenant is null or rc.tenant_id = p_tenant)
            order by rc.programado_para for update of rc skip locked loop
    if r.estado not in ('enviada', 'vista') then
      update nomina.recordatorio set estado = 'cancelado', procesado_en = v_ahora where id = r.id;
      v_canc := v_canc + 1;
      continue;
    end if;
    v_aviso := null;
    if r.destinatario_correo is not null then
      insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
      values (r.tenant_id, r.usuario_solicitante, r.destinatario_correo,
              'Recordatorio ' || r.n || ': hoja de horas pendiente de firma',
              'Tu hoja de horas del ' || to_char(r.desde, 'DD/MM/YYYY') || ' al ' || to_char(r.hasta, 'DD/MM/YYYY')
              || ' sigue pendiente de firma. Ábrela en la aplicación de tu empresa y fírmala.', 'firma_recordatorio')
      returning id into v_aviso;
    end if;
    update nomina.recordatorio set estado = 'encolado', aviso_id = v_aviso, procesado_en = v_ahora where id = r.id;
    insert into nomina.hoja_evento (tenant_id, hoja_id, tipo, detalle)
    values (r.tenant_id, r.hoja_id, 'recordatorio', jsonb_build_object('n', r.n, 'canal', case when v_aviso is null then 'app' else 'correo' end));
    v_enc := v_enc + 1;
  end loop;
  return jsonb_build_object('encolados', v_enc, 'cancelados', v_canc);
end
$$;

create function api.hoja_procesar_recordatorios() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('firma_hojas');
  perform nomina.exigir_gestion_hojas(s);
  return nomina.procesar_recordatorios(null, s.tenant);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 14. Vistas de lectura de api (security_invoker: mandan las políticas de las tablas)
-- ---------------------------------------------------------------------------------------------

grant select (hoja_id, tenant_id, worker_ref, firma_sha256, declaracion, firmada_en, hash_firma, auditoria_seq, auditoria_hash)
  on nomina.hoja_firma to authenticated;

create view api.nomina_periodos with (security_invoker = true) as
  select id, desde, hasta, etiqueta, estado, cierres, creado_en from nomina.periodo;
create view api.nomina_cierres with (security_invoker = true) as
  select id, periodo_id, version, cerrado_en, forzado, motivo_forzado, advertencias, n_lineas, encode(hash, 'hex') as hash, auditoria_seq
    from nomina.cierre;
create view api.nomina_reaperturas with (security_invoker = true) as
  select id, periodo_id, cierre_id, motivo, en from nomina.reapertura;
create view api.nomina_festivos with (security_invoker = true) as
  select id, sede_id, fecha, nombre, tipo, ambito from nomina.festivo;
create view api.nomina_reglas with (security_invoker = true) as
  select id, nombre, codigo, hora_desde, hora_hasta, dias_semana, solo_festivo, porcentaje, activa from nomina.regla_recargo;
create view api.nomina_tolerancias with (security_invoker = true) as
  select sede_id, tolerancia_retraso_min, tolerancia_salida_min from nomina.config_sede;
create view api.nomina_fichas with (security_invoker = true) as
  select t.worker_ref, t.sede_id, t.estado, core.nombre_de(t.id) as nombre, f.codigo_empleado, f.centro_coste,
         coalesce(f.tipo_jornada, 'horas') as tipo_jornada, f.jornada_min_dia
    from core.trabajador t left join nomina.ficha f on f.tenant_id = t.tenant_id and f.worker_ref = t.worker_ref;
create view api.nomina_pluses with (security_invoker = true) as
  select p.id, p.worker_ref, core.nombre_de((select t.id from core.trabajador t where t.tenant_id = p.tenant_id and t.worker_ref = p.worker_ref)) as nombre,
         p.concepto, p.descripcion, p.cantidad, p.unidad, p.fecha, p.anulado
    from nomina.plus p;
create view api.nomina_compensaciones with (security_invoker = true) as
  select periodo_id, worker_ref, modo, minutos, automatica, decidido_en from nomina.compensacion;
create view api.nomina_bolsa_movimientos with (security_invoker = true) as
  select id, worker_ref, minutos, tipo, periodo_id, fecha, motivo, en from nomina.bolsa_horas;
create view api.nomina_perfiles with (security_invoker = true) as
  select id, nombre, plantilla_origen, formato, separador, decimal_sep, codificacion, con_cabecera, filas, columnas_fijas, conceptos,
         titulos_largo, verificado, notas, activo from nomina.perfil_export;
create view api.nomina_envios with (security_invoker = true) as
  select id, periodo_id, cierre_id, perfil_nombre, formato, destinatario, archivo_nombre, encode(archivo_sha256, 'hex') as archivo_sha256,
         n_filas, provisional, aviso_id, en from nomina.envio_gestoria;
create view api.hojas with (security_invoker = true) as
  select h.id, h.worker_ref, h.sede_id, h.desde, h.hasta, h.periodicidad, h.modo_jornada, h.estado, h.motivo, h.destinatario_correo,
         h.creada_en, h.enviada_en, h.vista_en, h.firmada_en, encode(h.hash_contenido, 'hex') as hash_contenido,
         h.contenido -> 'trabajador' ->> 'nombre' as nombre,
         (h.contenido -> 'totales' ->> 'minutos')::int as minutos, (h.contenido -> 'totales' ->> 'dias_trabajados')::int as dias_trabajados,
         (select count(*) from nomina.recordatorio r where r.hoja_id = h.id and r.estado = 'encolado') as recordatorios_enviados,
         (select count(*) from nomina.recordatorio r where r.hoja_id = h.id and r.estado = 'pendiente') as recordatorios_pendientes
    from nomina.hoja h;
create view api.hoja_firmas with (security_invoker = true) as
  select hoja_id, worker_ref, encode(firma_sha256, 'hex') as firma_sha256, declaracion, firmada_en, encode(hash_firma, 'hex') as hash_firma,
         auditoria_seq, encode(auditoria_hash, 'hex') as auditoria_hash
    from nomina.hoja_firma;
create view api.hoja_eventos with (security_invoker = true) as
  select id, hoja_id, tipo, en, detalle from nomina.hoja_evento;
create view api.hoja_recordatorios with (security_invoker = true) as
  select id, hoja_id, n, programado_para, estado, procesado_en from nomina.recordatorio;
create view api.hoja_pdfs with (security_invoker = true) as
  select hoja_id, fase, encode(sha256, 'hex') as sha256, registrado_en from nomina.hoja_pdf;

-- ---------------------------------------------------------------------------------------------
-- 15. Permisos
-- ---------------------------------------------------------------------------------------------

revoke all on all functions in schema nomina from public, anon, authenticated, service_role;
grant execute on function nomina.hoja_visible(uuid, uuid, uuid, text) to authenticated;
revoke all on function api.nomina_config(), api.nomina_guardar_config(jsonb), api.nomina_guardar_tolerancia_sede(uuid, int, int),
  api.nomina_guardar_festivo(uuid, uuid, date, text, text, text), api.nomina_borrar_festivo(uuid), api.nomina_importar_festivos(jsonb),
  api.nomina_guardar_regla(jsonb), api.nomina_borrar_regla(uuid), api.nomina_guardar_ficha(uuid, text, text, text, int),
  api.nomina_guardar_plus(uuid, text, text, numeric, text, date), api.nomina_anular_plus(uuid), api.nomina_asegurar_perfiles(),
  api.nomina_guardar_perfil(jsonb), api.nomina_borrar_perfil(uuid), api.nomina_crear_periodo(date, date, text),
  api.nomina_borrar_periodo(uuid), api.nomina_validar(uuid), api.nomina_informe(uuid, uuid, uuid),
  api.nomina_decidir_compensacion(uuid, uuid, text, int), api.nomina_cerrar(uuid, boolean, text), api.nomina_reabrir(uuid, text),
  api.nomina_bolsa(uuid), api.nomina_usar_bolsa(uuid, int, date, text),
  api.nomina_registrar_envio(uuid, uuid, text, text, text, text, int),
  api.hoja_crear(uuid[], date, date, text, text, boolean, jsonb, text), api.hoja_enviar(uuid), api.hoja_anular(uuid, text),
  api.hoja_obtener(uuid), api.hoja_firmar(uuid[], text, text), api.hoja_rechazar(uuid, text), api.hoja_registrar_pdf(uuid, text, text),
  api.hoja_verificar(uuid), api.hoja_procesar_recordatorios()
  from public, anon, authenticated, service_role;
grant execute on function
  api.nomina_config(), api.nomina_guardar_config(jsonb), api.nomina_guardar_tolerancia_sede(uuid, int, int),
  api.nomina_guardar_festivo(uuid, uuid, date, text, text, text), api.nomina_borrar_festivo(uuid), api.nomina_importar_festivos(jsonb),
  api.nomina_guardar_regla(jsonb), api.nomina_borrar_regla(uuid), api.nomina_guardar_ficha(uuid, text, text, text, int),
  api.nomina_guardar_plus(uuid, text, text, numeric, text, date), api.nomina_anular_plus(uuid), api.nomina_asegurar_perfiles(),
  api.nomina_guardar_perfil(jsonb), api.nomina_borrar_perfil(uuid), api.nomina_crear_periodo(date, date, text),
  api.nomina_borrar_periodo(uuid), api.nomina_validar(uuid), api.nomina_informe(uuid, uuid, uuid),
  api.nomina_decidir_compensacion(uuid, uuid, text, int), api.nomina_cerrar(uuid, boolean, text), api.nomina_reabrir(uuid, text),
  api.nomina_bolsa(uuid), api.nomina_usar_bolsa(uuid, int, date, text),
  api.nomina_registrar_envio(uuid, uuid, text, text, text, text, int),
  api.hoja_crear(uuid[], date, date, text, text, boolean, jsonb, text), api.hoja_enviar(uuid), api.hoja_anular(uuid, text),
  api.hoja_obtener(uuid), api.hoja_firmar(uuid[], text, text), api.hoja_rechazar(uuid, text), api.hoja_registrar_pdf(uuid, text, text),
  api.hoja_verificar(uuid), api.hoja_procesar_recordatorios()
  to authenticated;

grant select on api.nomina_periodos, api.nomina_cierres, api.nomina_reaperturas, api.nomina_festivos, api.nomina_reglas,
  api.nomina_tolerancias, api.nomina_fichas, api.nomina_pluses, api.nomina_compensaciones, api.nomina_bolsa_movimientos,
  api.nomina_perfiles, api.nomina_envios, api.hojas, api.hoja_firmas, api.hoja_pdfs, api.hoja_eventos, api.hoja_recordatorios
  to authenticated;

-- El planificador del servidor (rol de servicio) encola los recordatorios vencidos de todos los clientes.
grant usage on schema nomina to service_role;
grant execute on function nomina.procesar_recordatorios(timestamptz, uuid) to service_role;
