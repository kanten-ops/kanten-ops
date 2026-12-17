-- Planificación completa (bloque rejilla): plantillas de turno y de semana, rotaciones, copia de semana,
-- turno completo (proyecto, tareas, archivos, comentarios), contrato de horas, contadores y bolsa de
-- horas, ausencias completas (tipos, medio día, horas, repetición, devengo, saldos y festivos), turnos
-- abiertos con reclamo, necesidades de personal, publicación parcial por días, informe y cierre del
-- periodo y propuesta de cuadrante. Decisiones D-REJ-01 a D-REJ-14 de docs/REGISTRO_DE_DECISIONES.md.
--
-- Partes de código abierto (ver docs/descubrimiento/CATALOGO_REUTILIZACION.md y AVISOS_DE_TERCEROS.md):
--  * jorani (MIT): modelo de tipos de permiso, derechos acreditados con vigencia (entitleddays), medio día
--    por mañana o tarde, días no laborables por contrato, estados y detección de solapes. Adaptado.
--  * Timefold quickstarts (Apache-2.0): restricciones duras y blandas del cuadrante de empleados, reimplementadas
--    en TypeScript (src/planificacion/solver). No hay código Java aquí.
--
-- Reglas que esta migración respeta (CLAUDE.md, secciones 4 y 5):
--  1. Todo lo nuevo vive en el esquema horario y lleva tenant_id, RLS y política de lectura. Ninguna tabla
--     recibe INSERT, UPDATE ni DELETE de la API: toda escritura pasa por funciones SECURITY DEFINER de api.
--  2. Las funciones de escritura de planificación llevan app.exigir_modulo('cuadrantes'), las de ausencias
--     'ausencias' y las de reclamo de turno abierto 'ofertas_turno'. Las lecturas no llevan puerta (D-082).
--  3. Los apuntes (bolsa de horas, estados de tarea, comentarios, cierres) son de solo inserción.
--  4. Un periodo cerrado para nómina bloquea cambios de turnos y de ausencias dentro de su rango.

create schema horario;
revoke all on schema horario from public, anon;
grant usage on schema horario to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 0. Auxiliares
-- ---------------------------------------------------------------------------------------------

create function horario.tz_sede(p_tenant uuid, p_sede uuid) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select coalesce((select s.zona_horaria from core.sede s where s.tenant_id = p_tenant and s.id = p_sede), 'UTC') $$;

create function horario.fecha_local(p_tenant uuid, p_sede uuid, p_t timestamptz) returns date
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select (p_t at time zone horario.tz_sede(p_tenant, p_sede))::date $$;

-- Instante de una fecha y una hora locales de la sede. Si la hora de fin no es posterior a la de inicio
-- (turno de noche) el fin cae el día siguiente.
create function horario.instante(p_tenant uuid, p_sede uuid, p_fecha date, p_hora time) returns timestamptz
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select (p_fecha + p_hora) at time zone horario.tz_sede(p_tenant, p_sede) $$;

-- ---------------------------------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------------------------------

-- Proyecto o cliente al que se imputa un turno.
create table horario.proyecto (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  cliente text check (cliente is null or length(cliente) <= 120),
  lugar text check (lugar is null or length(lugar) <= 200),
  color text not null default '#2455B8' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, nombre)
);

-- Plantilla de un turno suelto: horario, descanso, puesto, nota y lista de tareas.
create table horario.plantilla_turno (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  hora_inicio time not null,
  hora_fin time not null,
  descanso_min int not null default 0 check (descanso_min between 0 and 480),
  puesto_id uuid,
  proyecto_id uuid,
  nota text check (nota is null or length(nota) <= 500),
  tareas text[] not null default '{}' check (cardinality(tareas) <= 40),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  check (hora_fin <> hora_inicio),
  foreign key (tenant_id, puesto_id) references plan.puesto (tenant_id, id) on delete restrict,
  foreign key (tenant_id, proyecto_id) references horario.proyecto (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, nombre)
);

-- Plantilla de semana: los turnos de cada día de la semana (0 = lunes). plazas = personas que la cubren
-- cuando se aplica sin nombrar a nadie (genera turnos sin asignar).
create table horario.plantilla_semana (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  descripcion text check (descripcion is null or length(descripcion) <= 400),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, nombre)
);

create table horario.plantilla_semana_turno (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  plantilla_id uuid not null,
  dia_semana smallint not null check (dia_semana between 0 and 6),
  hora_inicio time not null,
  hora_fin time not null,
  descanso_min int not null default 0 check (descanso_min between 0 and 480),
  puesto_id uuid,
  proyecto_id uuid,
  nota text check (nota is null or length(nota) <= 500),
  tareas text[] not null default '{}' check (cardinality(tareas) <= 40),
  plazas int not null default 1 check (plazas between 1 and 20),
  check (hora_fin <> hora_inicio),
  foreign key (tenant_id, plantilla_id) references horario.plantilla_semana (tenant_id, id) on delete cascade,
  foreign key (tenant_id, puesto_id) references plan.puesto (tenant_id, id) on delete restrict,
  foreign key (tenant_id, proyecto_id) references horario.proyecto (tenant_id, id) on delete restrict
);
create index on horario.plantilla_semana_turno (tenant_id, plantilla_id);

-- Rotación: ciclo de N semanas. Cada paso apunta a una plantilla de semana. A cada persona asignada se le
-- aplica el paso que le toca según la semana desde el ancla (lunes) y su desfase, de modo que varias
-- personas del equipo rotan por zonas o turnos sin coincidir.
create table horario.rotacion (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  sede_id uuid not null,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  ancla date not null check (extract(isodow from ancla) = 1),
  equipo_id uuid,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, sede_id, nombre)
);

create table horario.rotacion_paso (
  tenant_id uuid not null,
  rotacion_id uuid not null,
  orden smallint not null check (orden >= 0),
  plantilla_id uuid not null,
  primary key (rotacion_id, orden),
  foreign key (tenant_id, rotacion_id) references horario.rotacion (tenant_id, id) on delete cascade,
  foreign key (tenant_id, plantilla_id) references horario.plantilla_semana (tenant_id, id) on delete restrict
);

create table horario.rotacion_asignado (
  tenant_id uuid not null,
  rotacion_id uuid not null,
  worker_ref uuid not null,
  desfase smallint not null default 0 check (desfase >= 0),
  primary key (rotacion_id, worker_ref),
  foreign key (tenant_id, rotacion_id) references horario.rotacion (tenant_id, id) on delete cascade
);

-- Extras del turno en el borrador (proyecto y tareas). Cuelgan de la celda y se borran con ella.
create table horario.celda_extra (
  tenant_id uuid not null,
  celda_id uuid not null,
  proyecto_id uuid,
  primary key (tenant_id, celda_id),
  foreign key (tenant_id, celda_id) references l4.celda_borrador (tenant_id, id) on delete cascade,
  foreign key (tenant_id, proyecto_id) references horario.proyecto (tenant_id, id) on delete restrict
);

create table horario.celda_tarea (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  celda_id uuid not null,
  orden smallint not null,
  texto text not null check (length(btrim(texto)) between 1 and 300),
  foreign key (tenant_id, celda_id) references l4.celda_borrador (tenant_id, id) on delete cascade,
  unique (tenant_id, id)
);
create index on horario.celda_tarea (tenant_id, celda_id);

-- Extras del turno publicado, por turno_ref (que se conserva entre versiones). Solo los toca la publicación.
create table horario.turno_extra (
  tenant_id uuid not null,
  turno_ref uuid not null,
  proyecto_id uuid,
  actualizado_en timestamptz not null default now(),
  primary key (tenant_id, turno_ref),
  foreign key (tenant_id, proyecto_id) references horario.proyecto (tenant_id, id) on delete restrict
);

create table horario.turno_tarea (
  id uuid primary key,
  tenant_id uuid not null,
  turno_ref uuid not null,
  orden smallint not null,
  texto text not null,
  retirada boolean not null default false,
  unique (tenant_id, id)
);
create index on horario.turno_tarea (tenant_id, turno_ref);

-- Marcado de una tarea por la persona: solo inserción, con identificador del cliente para reenviar sin duplicar.
create table horario.turno_tarea_estado (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  tarea_id uuid not null,
  turno_ref uuid not null,
  worker_ref uuid not null,
  hecha boolean not null,
  por uuid not null,
  en timestamptz not null default clock_timestamp(),
  id_cliente uuid not null,
  foreign key (tenant_id, tarea_id) references horario.turno_tarea (tenant_id, id) on delete restrict,
  unique (tenant_id, id_cliente)
);
create index on horario.turno_tarea_estado (tenant_id, tarea_id, id);

create table horario.turno_comentario (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  turno_ref uuid not null,
  autor uuid not null,
  rol text not null,
  texto text not null check (length(btrim(texto)) between 1 and 1000),
  en timestamptz not null default clock_timestamp(),
  id_cliente uuid not null,
  unique (tenant_id, id_cliente)
);
create index on horario.turno_comentario (tenant_id, turno_ref, en);

-- Archivo del turno: solo huella y referencia del objeto cifrado en Storage, bajo el prefijo del cliente.
create table horario.turno_adjunto (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  turno_ref uuid not null,
  nombre text not null check (length(btrim(nombre)) between 1 and 120),
  mime text not null check (mime ~ '^[a-z0-9.+-]+/[a-z0-9.+-]+$'),
  bytes int not null check (bytes between 1 and 26214400),
  huella bytea not null check (octet_length(huella) = 32),
  objeto text not null check (objeto ~ '^[A-Za-z0-9_./-]{1,200}$' and left(objeto, 37) = tenant_id::text || '/'
                              and position('..' in objeto) = 0 and position('//' in objeto) = 0),
  subido_por uuid not null,
  subido_en timestamptz not null default clock_timestamp()
);
create index on horario.turno_adjunto (tenant_id, turno_ref);

-- Necesidad de personal por franja: recurrente por día de la semana o de una fecha concreta.
create table horario.necesidad (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  sede_id uuid not null,
  dia_semana smallint check (dia_semana between 0 and 6),
  fecha date,
  hora_inicio time not null,
  hora_fin time not null,
  puesto_id uuid,
  personas int not null check (personas between 1 and 100),
  vigente_desde date,
  vigente_hasta date,
  creado_en timestamptz not null default now(),
  check ((dia_semana is null) <> (fecha is null)),
  check (hora_fin > hora_inicio),
  check (vigente_hasta is null or vigente_desde is null or vigente_hasta >= vigente_desde),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, puesto_id) references plan.puesto (tenant_id, id) on delete restrict
);
create index on horario.necesidad (tenant_id, sede_id);

-- Reclamo de un turno abierto por un trabajador. El estado es otra fila, de solo inserción.
create table horario.reclamo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  sede_id uuid not null,
  cuadrante_id uuid not null,
  turno_ref uuid not null,
  worker_ref uuid not null,
  creado_por uuid not null,
  creado_en timestamptz not null default clock_timestamp(),
  comprobacion jsonb,
  unique (tenant_id, id)
);
create unique index reclamo_unico on horario.reclamo (tenant_id, turno_ref, worker_ref);

create table horario.reclamo_estado (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  reclamo_id uuid not null,
  sede_id uuid not null,
  worker_ref uuid not null,
  estado text not null check (estado in ('aprobado', 'rechazado', 'retirado', 'cubierto')),
  por uuid not null,
  en timestamptz not null default clock_timestamp(),
  motivo text,
  foreign key (tenant_id, reclamo_id) references horario.reclamo (tenant_id, id) on delete restrict
);
create unique index reclamo_un_final on horario.reclamo_estado (reclamo_id);

-- Contrato de horas: versiones de solo inserción. La vigente es la de mayor vigente_desde no posterior a la fecha.
create table horario.contrato_horas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null,
  sede_id uuid not null,
  horas_semana numeric(5, 2) not null check (horas_semana between 0 and 80),
  horas_anuales numeric(7, 2) check (horas_anuales is null or horas_anuales between 0 and 4000),
  anualizado boolean not null default false,
  dias_laborables smallint[] not null default '{0,1,2,3,4}' check (cardinality(dias_laborables) between 1 and 7
                                                                and dias_laborables <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  fecha_alta date not null,
  vigente_desde date not null,
  motivo text check (motivo is null or length(motivo) <= 200),
  creado_por uuid not null,
  creado_en timestamptz not null default clock_timestamp(),
  check (not anualizado or horas_anuales is not null)
);
create index on horario.contrato_horas (tenant_id, worker_ref, vigente_desde);

-- Bolsa de horas: libro de solo inserción con cadena SHA-256 por cliente (patrón de l4.ausencia_apunte).
-- minutos positivos suman horas a favor de la persona y negativos las restan.
create table horario.bolsa_apunte (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  seq bigint not null check (seq >= 1),
  registrado_en timestamptz not null,
  worker_ref uuid not null,
  sede_id uuid,
  tipo text not null check (tipo in ('exceso', 'defecto', 'compensacion_tiempo', 'compensacion_nomina', 'ajuste')),
  minutos int not null check (minutos <> 0),
  referencia text check (referencia is null or length(referencia) <= 60),
  motivo text check (motivo is null or length(motivo) <= 200),
  actor uuid,
  prev_hash bytea not null check (octet_length(prev_hash) = 32),
  hash bytea not null check (octet_length(hash) = 32),
  primary key (tenant_id, seq)
);
create index on horario.bolsa_apunte (tenant_id, worker_ref);
create unique index bolsa_un_cierre_por_semana on horario.bolsa_apunte (tenant_id, worker_ref, referencia)
  where tipo in ('exceso', 'defecto') and referencia is not null;

-- Ajustes del cliente para horas y visibilidad.
create table horario.ajuste_tenant (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  horas_dia numeric(4, 2) not null default 8 check (horas_dia between 1 and 24),
  bolsa_defecto boolean not null default true,
  companeros_visibles boolean not null default false,
  actualizado_en timestamptz not null default now()
);

-- Competencias: puestos que una persona puede cubrir (sin filas, puede cubrir cualquiera).
create table horario.competencia (
  tenant_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid not null,
  puesto_id uuid not null,
  primary key (tenant_id, worker_ref, puesto_id),
  foreign key (tenant_id, puesto_id) references plan.puesto (tenant_id, id) on delete cascade
);

-- Preferencias de día de la persona: preferir o evitar un día de la semana (blandas en la propuesta).
create table horario.preferencia_dia (
  tenant_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid not null,
  dia_semana smallint not null check (dia_semana between 0 and 6),
  tipo text not null check (tipo in ('preferir', 'evitar')),
  primary key (tenant_id, worker_ref, dia_semana)
);

-- Tipos de ausencia del cliente (adaptado de jorani.types, con medio día y horas).
create table horario.tipo_ausencia (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  codigo text not null check (codigo ~ '^[a-z][a-z0-9_]{1,39}$'),
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  categoria_base text not null check (categoria_base in ('vacaciones', 'permiso_retribuido', 'asuntos_propios',
                                                         'ausencia_justificada', 'baja', 'no_disponible')),
  clase text not null check (clase in ('solicitada', 'indisponibilidad', 'registrada')),
  saldo_bucket text check (saldo_bucket is null or saldo_bucket ~ '^[a-z][a-z0-9_]{1,39}$'),
  retribuida boolean not null default true,
  permite_medio_dia boolean not null default false,
  permite_horas boolean not null default false,
  requiere_adjunto boolean not null default false,
  categoria_exportacion text not null default 'ausencia' check (categoria_exportacion ~ '^[a-z][a-z0-9_]{1,39}$'),
  color text not null default '#7A5AA6' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  orden smallint not null default 100,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  check ((clase = 'indisponibilidad') = (categoria_base = 'no_disponible')),
  check (clase <> 'registrada' or categoria_base in ('baja', 'ausencia_justificada')),
  check (categoria_base <> 'baja' or clase = 'registrada'),
  unique (tenant_id, id),
  unique (tenant_id, codigo)
);

-- Datos añadidos de cada ausencia: tipo, franja y serie de repetición.
create table horario.ausencia_extra (
  tenant_id uuid not null,
  ausencia_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid,
  tipo_id uuid,
  tipo_codigo text not null,
  saldo_bucket text,
  franja text not null default 'dia_completo' check (franja in ('dia_completo', 'manana', 'tarde', 'horas')),
  hora_desde time,
  hora_hasta time,
  horas numeric(5, 2),
  repeticion_id uuid,
  nota text check (nota is null or length(nota) <= 300),
  primary key (tenant_id, ausencia_id),
  foreign key (tenant_id, ausencia_id) references l4.ausencia (tenant_id, id) on delete restrict,
  check ((franja = 'horas') = (hora_desde is not null and hora_hasta is not null and horas is not null))
);
create index on horario.ausencia_extra (tenant_id, worker_ref);
create index on horario.ausencia_extra (tenant_id, repeticion_id);

-- Plan de devengo (adaptado de jorani.entitleddays): días al año de un cubo de saldo, con tope, arrastre y caducidad.
create table horario.plan_devengo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  saldo_bucket text not null check (saldo_bucket ~ '^[a-z][a-z0-9_]{1,39}$'),
  sede_id uuid,
  dias_anuales numeric(6, 2) not null check (dias_anuales between 0 and 366),
  frecuencia text not null default 'mensual' check (frecuencia in ('mensual', 'anual')),
  tope numeric(6, 2) check (tope is null or tope >= 0),
  arrastre_max numeric(6, 2) check (arrastre_max is null or arrastre_max >= 0),
  caducidad_arrastre_mes smallint check (caducidad_arrastre_mes is null or caducidad_arrastre_mes between 1 and 12),
  tramos_antiguedad jsonb not null default '[]'::jsonb,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (tenant_id, id)
);

create table horario.devengo_registro (
  tenant_id uuid not null,
  plan_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid,
  periodo text not null check (periodo ~ '^[0-9]{4}(-[0-9]{2})?$'),
  dias numeric(6, 2) not null,
  registrado_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, plan_id, worker_ref, periodo),
  foreign key (tenant_id, plan_id) references horario.plan_devengo (tenant_id, id) on delete restrict
);

create table horario.arrastre (
  tenant_id uuid not null,
  plan_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid,
  anio int not null,
  dias numeric(6, 2) not null check (dias >= 0),
  caducado_en timestamptz,
  primary key (tenant_id, plan_id, worker_ref, anio),
  foreign key (tenant_id, plan_id) references horario.plan_devengo (tenant_id, id) on delete restrict
);

-- Festivos del cliente, de toda la empresa (sede_id nulo) o de una sede.
create table horario.festivo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  sede_id uuid,
  fecha date not null,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  medio_dia boolean not null default false,
  fuente text not null default 'cliente' check (fuente in ('cliente', 'estandar_plataforma')),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete cascade
);
create unique index festivo_unico on horario.festivo (tenant_id, coalesce(sede_id, '00000000-0000-0000-0000-000000000000'::uuid), fecha);

-- Periodo de nómina de una sede y sus cierres (solo inserción). El último estado manda.
create table horario.periodo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  sede_id uuid not null,
  desde date not null,
  hasta date not null,
  creado_por uuid not null,
  creado_en timestamptz not null default clock_timestamp(),
  check (hasta >= desde and hasta <= desde + 93),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, sede_id, desde, hasta)
);

create table horario.periodo_cierre (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  periodo_id uuid not null,
  sede_id uuid not null,
  estado text not null check (estado in ('cerrado', 'reabierto')),
  motivo text check (motivo is null or length(motivo) <= 300),
  por uuid not null,
  en timestamptz not null default clock_timestamp(),
  hash bytea check (hash is null or octet_length(hash) = 32),
  contenido jsonb,
  forzado boolean not null default false,
  check ((estado = 'cerrado') = (hash is not null and contenido is not null)),
  foreign key (tenant_id, periodo_id) references horario.periodo (tenant_id, id) on delete restrict
);
create index on horario.periodo_cierre (tenant_id, periodo_id, id);

-- Propuesta automática de cuadrante: solo se guarda y se acepta sobre el borrador. Nunca publica.
create table horario.propuesta (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  cuadrante_id uuid not null,
  sede_id uuid not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'descartada')),
  contenido jsonb not null,
  puntuacion jsonb not null default '{}'::jsonb,
  creada_por uuid not null,
  creada_en timestamptz not null default clock_timestamp(),
  decidida_por uuid,
  decidida_en timestamptz,
  foreign key (tenant_id, cuadrante_id) references l4.cuadrante (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on horario.propuesta (tenant_id, cuadrante_id);

-- ---------------------------------------------------------------------------------------------
-- 2. Solo inserción
-- ---------------------------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['horario.turno_tarea_estado', 'horario.turno_comentario', 'horario.reclamo', 'horario.reclamo_estado',
                           'horario.contrato_horas', 'horario.bolsa_apunte', 'horario.devengo_registro',
                           'horario.periodo', 'horario.periodo_cierre'] loop
    execute format('create trigger solo_insercion_fila before update or delete on %s
                    for each row execute function ledger.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on %s
                    for each statement execute function ledger.rechazar_modificacion()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 3. RLS: solo lectura para la API
-- ---------------------------------------------------------------------------------------------

do $$
declare
  t text;
  v_cualquiera constant text := 'app.en_mi_tenant(tenant_id) and app.current_rol() is not null and app.current_rol() <> ''superadmin''';
  v_gestor constant text := 'app.en_mi_tenant(tenant_id) and app.current_rol() in (''admin_tenant'', ''dispatcher'', ''supervisor'')';
  v_persona constant text := 'app.en_mi_tenant(tenant_id) and (app.current_rol() = ''admin_tenant''
      or (app.current_rol() = ''supervisor'' and sede_id = any (app.current_sedes()))
      or (app.current_rol() = ''operario'' and exists (select 1 from core.trabajador w where w.tenant_id = %1$s.tenant_id
            and w.worker_ref = %1$s.worker_ref and w.user_id = auth.uid())))';
  v_turno constant text := 'app.en_mi_tenant(tenant_id) and exists (select 1 from l4.turno_asignado a
      where a.tenant_id = %1$s.tenant_id and a.turno_ref = %1$s.turno_ref)';
  v_celda constant text := 'app.en_mi_tenant(tenant_id) and exists (select 1 from l4.celda_borrador b
      where b.tenant_id = %1$s.tenant_id and b.id = %1$s.celda_id)';
begin
  foreach t in array array['proyecto', 'tipo_ausencia', 'festivo', 'necesidad', 'ajuste_tenant'] loop
    execute format('alter table horario.%I enable row level security', t);
    execute format('create policy leer on horario.%I for select to authenticated using (%s)', t, v_cualquiera);
  end loop;
  foreach t in array array['plantilla_turno', 'plantilla_semana', 'plantilla_semana_turno', 'rotacion', 'rotacion_paso',
                           'rotacion_asignado', 'periodo', 'periodo_cierre', 'propuesta', 'plan_devengo'] loop
    execute format('alter table horario.%I enable row level security', t);
    execute format('create policy leer on horario.%I for select to authenticated using (%s)', t, v_gestor);
  end loop;
  foreach t in array array['contrato_horas', 'bolsa_apunte', 'ausencia_extra', 'devengo_registro', 'arrastre', 'reclamo',
                           'reclamo_estado', 'competencia', 'preferencia_dia'] loop
    execute format('alter table horario.%I enable row level security', t);
    execute format('create policy leer on horario.%I for select to authenticated using (%s)', t, format(v_persona, t));
  end loop;
  foreach t in array array['turno_extra', 'turno_tarea', 'turno_tarea_estado', 'turno_comentario', 'turno_adjunto'] loop
    execute format('alter table horario.%I enable row level security', t);
    execute format('create policy leer on horario.%I for select to authenticated using (%s)', t, format(v_turno, t));
  end loop;
  foreach t in array array['celda_extra', 'celda_tarea'] loop
    execute format('alter table horario.%I enable row level security', t);
    execute format('create policy leer on horario.%I for select to authenticated using (%s)', t, format(v_celda, t));
  end loop;
end $$;

-- celda_extra y celda_tarea cuelgan de la celda del borrador: solo gestores la ven (política de l4.celda_borrador).
-- devengo_registro y arrastre llevan worker_ref y sede_id como el resto de lo personal.

revoke all on all tables in schema horario from public, anon, authenticated, service_role;
grant select on all tables in schema horario to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 4. Periodo cerrado y auxiliares de turnos
-- ---------------------------------------------------------------------------------------------

create function horario.periodo_cerrado(p_tenant uuid, p_sede uuid, p_fecha date) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select exists (
    select 1 from horario.periodo p
     where p.tenant_id = p_tenant and p.sede_id = p_sede and p_fecha between p.desde and p.hasta
       and (select c.estado from horario.periodo_cierre c where c.periodo_id = p.id order by c.id desc limit 1) = 'cerrado')
$$;

create function horario.exigir_abierto(p_tenant uuid, p_sede uuid, p_fecha date) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if p_sede is not null and p_fecha is not null and horario.periodo_cerrado(p_tenant, p_sede, p_fecha) then
    raise exception 'El periodo que contiene el % está cerrado para nómina', to_char(p_fecha, 'DD/MM/YYYY')
      using errcode = '42501', detail = 'periodo_cerrado';
  end if;
end
$$;

-- Lista de tareas limpia: sin vacías, con tope de longitud y de cantidad.
create function horario.limpiar_tareas(p_tareas text[]) returns text[]
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  v_out text[] := '{}';
  t text;
begin
  foreach t in array coalesce(p_tareas, '{}') loop
    t := btrim(t);
    if t <> '' then
      if length(t) > 300 then
        raise exception 'Una tarea supera los 300 caracteres' using errcode = '22023';
      end if;
      v_out := v_out || t;
    end if;
  end loop;
  if cardinality(v_out) > 40 then
    raise exception 'Un turno admite como máximo 40 tareas' using errcode = '22023';
  end if;
  return v_out;
end
$$;

-- La persona tiene una ausencia que cubre el día entero (aprobada o declarada, no cancelada).
create function horario.ausente(p_tenant uuid, p_worker uuid, p_fecha date) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select exists (
    select 1 from l4.ausencia a
      left join horario.ausencia_extra x on x.tenant_id = a.tenant_id and x.ausencia_id = a.id
     where a.tenant_id = p_tenant and a.worker_ref = p_worker and p_fecha between a.desde and a.hasta
       and coalesce(x.franja, 'dia_completo') = 'dia_completo'
       and exists (select 1 from l4.ausencia_estado e where e.ausencia_id = a.id and e.estado in ('aprobada', 'declarada'))
       and not exists (select 1 from l4.ausencia_estado e where e.ausencia_id = a.id and e.estado in ('cancelada', 'rechazada')))
$$;

-- Inserta una celda del borrador con sus extras. Valida igual que api.poner_turno y respeta el periodo cerrado.
create function horario.insertar_celda(s l1.sesion, c l4.cuadrante, p_worker uuid, p_inicio timestamptz, p_fin timestamptz,
                                       p_puesto uuid, p_descanso int, p_nota text, p_proyecto uuid, p_tareas text[]) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid := gen_random_uuid();
  v_tareas text[] := horario.limpiar_tareas(p_tareas);
  i int;
begin
  perform l4.validar_turno(s.tenant, c, p_worker, p_inicio, p_fin, p_puesto, coalesce(p_descanso, 0), p_nota);
  if p_proyecto is not null and not exists (select 1 from horario.proyecto x where x.tenant_id = s.tenant and x.id = p_proyecto and x.activo) then
    raise exception 'El proyecto no existe en el cliente o está archivado' using errcode = '42501';
  end if;
  perform horario.exigir_abierto(s.tenant, c.sede_id, horario.fecha_local(s.tenant, c.sede_id, p_inicio));
  insert into l4.celda_borrador (id, tenant_id, cuadrante_id, sede_id, worker_ref, inicio, fin, creada_por, puesto_id, descanso_min, nota)
  values (v_id, s.tenant, c.id, c.sede_id, p_worker, p_inicio, p_fin, s.actor, p_puesto, coalesce(p_descanso, 0), nullif(btrim(p_nota), ''));
  if p_proyecto is not null then
    insert into horario.celda_extra (tenant_id, celda_id, proyecto_id) values (s.tenant, v_id, p_proyecto);
  end if;
  for i in 1 .. cardinality(v_tareas) loop
    insert into horario.celda_tarea (tenant_id, celda_id, orden, texto) values (s.tenant, v_id, i, v_tareas[i]);
  end loop;
  return v_id;
end
$$;

-- El cuadrante de una semana (lunes a domingo) de una sede: el existente o uno nuevo.
create function horario.cuadrante_semana(s l1.sesion, p_sede uuid, p_lunes date) returns l4.cuadrante
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c l4.cuadrante;
  v_id uuid;
begin
  if p_lunes is null or extract(isodow from p_lunes) <> 1 then
    raise exception 'La semana debe empezar en lunes' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('cuadrante:' || s.tenant || ':' || p_sede || ':' || p_lunes || ':' || (p_lunes + 6), 0));
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.sede_id = p_sede and x.desde = p_lunes and x.hasta = p_lunes + 6
   order by x.creado_en limit 1;
  if found then
    return c;
  end if;
  v_id := l4.crear_cuadrante(p_sede, p_lunes, p_lunes + 6);
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = v_id;
  return c;
end
$$;

-- Crea turnos en el borrador de una semana a partir de entradas de plantilla (jsonb). Cada entrada se aplica a
-- cada persona de p_workers, o p_plazas veces sin persona si no hay ninguna. Devuelve lo creado y lo omitido
-- con su motivo: nada falla por un caso aislado.
create function horario.sembrar_semana(s l1.sesion, c l4.cuadrante, p_entradas jsonb, p_workers uuid[], p_modo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  e jsonb;
  w uuid;
  v_lista uuid[];
  v_dia date;
  v_ini timestamptz;
  v_fin timestamptz;
  v_creados int := 0;
  v_omitidos jsonb := '[]';
  v_pl int;
  k int;
  v_tareas text[];
begin
  if p_modo not in ('anadir', 'reemplazar') then
    raise exception 'Modo no válido' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_workers), 0) = 0 then
    v_lista := array[null::uuid];
  else
    v_lista := p_workers;
  end if;
  if p_modo = 'reemplazar' then
    delete from l4.celda_borrador b
     where b.tenant_id = s.tenant and b.cuadrante_id = c.id
       and (b.worker_ref = any (p_workers) or (coalesce(cardinality(p_workers), 0) = 0 and b.worker_ref is null));
  end if;
  foreach w in array v_lista loop
    for e in select x from jsonb_array_elements(p_entradas) x order by (x ->> 'dia_semana')::int, x ->> 'hora_inicio' loop
      v_dia := c.desde + (e ->> 'dia_semana')::int;
      v_ini := horario.instante(s.tenant, c.sede_id, v_dia, (e ->> 'hora_inicio')::time);
      v_fin := horario.instante(s.tenant, c.sede_id, v_dia, (e ->> 'hora_fin')::time);
      if v_fin <= v_ini then
        v_fin := horario.instante(s.tenant, c.sede_id, v_dia + 1, (e ->> 'hora_fin')::time);
      end if;
      v_pl := case when w is null then coalesce((e ->> 'plazas')::int, 1) else 1 end;
      v_tareas := coalesce(array(select jsonb_array_elements_text(coalesce(e -> 'tareas', '[]'::jsonb))), '{}');
      for k in 1 .. v_pl loop
        begin
          if w is not null and horario.ausente(s.tenant, w, v_dia) then
            v_omitidos := v_omitidos || jsonb_build_object('worker_ref', w, 'dia', v_dia, 'motivo', 'ausente');
            continue;
          end if;
          if p_modo = 'anadir' and w is not null and exists (
               select 1 from l4.celda_borrador b where b.tenant_id = s.tenant and b.cuadrante_id = c.id and b.worker_ref = w
                  and b.inicio < v_fin and b.fin > v_ini) then
            v_omitidos := v_omitidos || jsonb_build_object('worker_ref', w, 'dia', v_dia, 'motivo', 'ya_tiene_turno');
            continue;
          end if;
          if p_modo = 'anadir' and w is null and (select count(*) from l4.celda_borrador b where b.tenant_id = s.tenant and b.cuadrante_id = c.id
                and b.worker_ref is null and b.inicio = v_ini and b.fin = v_fin and b.puesto_id is not distinct from nullif(e ->> 'puesto_id', '')::uuid) >= k then
            v_omitidos := v_omitidos || jsonb_build_object('worker_ref', null, 'dia', v_dia, 'motivo', 'ya_existe_turno_abierto');
            continue;
          end if;
          perform horario.insertar_celda(s, c, w, v_ini, v_fin, nullif(e ->> 'puesto_id', '')::uuid,
                                         coalesce((e ->> 'descanso_min')::int, 0), e ->> 'nota',
                                         nullif(e ->> 'proyecto_id', '')::uuid, v_tareas);
          v_creados := v_creados + 1;
        exception when others then
          v_omitidos := v_omitidos || jsonb_build_object('worker_ref', w, 'dia', v_dia, 'motivo', sqlerrm);
        end;
      end loop;
    end loop;
  end loop;
  return jsonb_build_object('creados', v_creados, 'omitidos', v_omitidos, 'cuadrante', c.id);
end
$$;

-- Copia de una semana del borrador a otra. Quien está ausente el día de destino deja su turno abierto.
create function horario.copiar_semana(s l1.sesion, p_sede uuid, p_origen date, p_destino date, p_modo text,
                                      p_omitir_ausentes boolean, p_con_abiertos boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  co l4.cuadrante;
  cd l4.cuadrante;
  b l4.celda_borrador;
  v_delta int := p_destino - p_origen;
  v_ini timestamptz;
  v_fin timestamptz;
  v_w uuid;
  v_creados int := 0;
  v_abiertos int := 0;
  v_omitidos jsonb := '[]';
  v_tz text := horario.tz_sede(s.tenant, p_sede);
  v_proy uuid;
begin
  if p_modo not in ('anadir', 'reemplazar') then
    raise exception 'Modo no válido' using errcode = '22023';
  end if;
  if p_origen = p_destino then
    raise exception 'La semana de origen y la de destino son la misma' using errcode = '22023';
  end if;
  select * into co from l4.cuadrante x where x.tenant_id = s.tenant and x.sede_id = p_sede and x.desde = p_origen and x.hasta = p_origen + 6
   order by x.creado_en limit 1;
  if not found then
    raise exception 'No hay planificación en la semana de origen' using errcode = '22023';
  end if;
  cd := horario.cuadrante_semana(s, p_sede, p_destino);
  if p_modo = 'reemplazar' then
    delete from l4.celda_borrador x where x.tenant_id = s.tenant and x.cuadrante_id = cd.id;
  end if;
  for b in select * from l4.celda_borrador x where x.tenant_id = s.tenant and x.cuadrante_id = co.id order by x.inicio loop
    if b.worker_ref is null and not p_con_abiertos then
      continue;
    end if;
    v_ini := horario.instante(s.tenant, p_sede, (b.inicio at time zone v_tz)::date + v_delta, (b.inicio at time zone v_tz)::time);
    v_fin := horario.instante(s.tenant, p_sede, (b.fin at time zone v_tz)::date + v_delta, (b.fin at time zone v_tz)::time);
    v_w := b.worker_ref;
    begin
      if v_w is not null and p_omitir_ausentes and horario.ausente(s.tenant, v_w, (v_ini at time zone v_tz)::date) then
        v_omitidos := v_omitidos || jsonb_build_object('worker_ref', v_w, 'dia', (v_ini at time zone v_tz)::date, 'motivo', 'ausente_turno_abierto');
        v_w := null;
        v_abiertos := v_abiertos + 1;
      end if;
      if p_modo = 'anadir' and v_w is not null and exists (
           select 1 from l4.celda_borrador x where x.tenant_id = s.tenant and x.cuadrante_id = cd.id and x.worker_ref = v_w
              and x.inicio < v_fin and x.fin > v_ini) then
        v_omitidos := v_omitidos || jsonb_build_object('worker_ref', v_w, 'dia', (v_ini at time zone v_tz)::date, 'motivo', 'ya_tiene_turno');
        continue;
      end if;
      if p_modo = 'anadir' and v_w is null and (select count(*) from l4.celda_borrador x where x.tenant_id = s.tenant and x.cuadrante_id = cd.id
            and x.worker_ref is null and x.inicio = v_ini and x.fin = v_fin and x.puesto_id is not distinct from b.puesto_id)
         >= (select count(*) from l4.celda_borrador x where x.tenant_id = s.tenant and x.cuadrante_id = co.id and x.worker_ref is null
               and x.inicio = b.inicio and x.fin = b.fin and x.puesto_id is not distinct from b.puesto_id and x.id <= b.id) then
        v_omitidos := v_omitidos || jsonb_build_object('worker_ref', null, 'dia', (v_ini at time zone v_tz)::date, 'motivo', 'ya_existe_turno_abierto');
        continue;
      end if;
      select x.proyecto_id into v_proy from horario.celda_extra x where x.tenant_id = s.tenant and x.celda_id = b.id;
      perform horario.insertar_celda(s, cd, v_w, v_ini, v_fin, b.puesto_id, b.descanso_min, b.nota, v_proy,
        coalesce((select array_agg(t.texto order by t.orden) from horario.celda_tarea t where t.tenant_id = s.tenant and t.celda_id = b.id), '{}'));
      v_creados := v_creados + 1;
    exception when others then
      v_omitidos := v_omitidos || jsonb_build_object('worker_ref', v_w, 'dia', (v_ini at time zone v_tz)::date, 'motivo', sqlerrm);
    end;
  end loop;
  return jsonb_build_object('creados', v_creados, 'convertidos_en_abiertos', v_abiertos, 'omitidos', v_omitidos, 'cuadrante', cd.id);
end
$$;

-- Qué turnos genera una rotación en un tramo de semanas: el paso de cada persona sale de las semanas desde el
-- ancla más su desfase, módulo el número de pasos.
create function horario.expandir_rotacion(p_tenant uuid, p_rotacion uuid, p_desde date, p_semanas int)
returns table (lunes date, worker_ref uuid, plantilla_id uuid, paso int)
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r horario.rotacion;
  n int;
begin
  select * into r from horario.rotacion x where x.tenant_id = p_tenant and x.id = p_rotacion;
  if not found then
    raise exception 'La rotación no existe en el cliente' using errcode = '42501';
  end if;
  select count(*) into n from horario.rotacion_paso p where p.rotacion_id = r.id;
  if n = 0 then
    return;
  end if;
  return query
    select (p_desde + 7 * i)::date, a.worker_ref, p.plantilla_id, p.orden::int
      from generate_series(0, p_semanas - 1) i
      join horario.rotacion_asignado a on a.rotacion_id = r.id
      join horario.rotacion_paso p on p.rotacion_id = r.id
       and p.orden = ((((((p_desde + 7 * i) - r.ancla) / 7) + a.desfase) % n) + n) % n
     order by 1, 2;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Publicación con extras y por días
-- ---------------------------------------------------------------------------------------------

-- Nueva versión a partir de una lista de turnos con todos sus campos. Misma fórmula de hash que
-- l4.publicar_version de 20261217000100: los campos de puesto, descanso y nota entran solo si alguno no es el
-- valor por defecto, y la nota por su huella.
create function horario.publicar_version(p_tenant uuid, p_cuadrante uuid, p_origen text, p_actor uuid, p_turnos jsonb) returns jsonb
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
  select coalesce(string_agg(
           format('%s|%s|%s|%s', x ->> 'turno_ref', x ->> 'worker_ref',
                  encode(ledger.micros((x ->> 'inicio')::timestamptz), 'hex'), encode(ledger.micros((x ->> 'fin')::timestamptz), 'hex'))
           || case when x ->> 'puesto_id' is not null or coalesce((x ->> 'descanso_min')::int, 0) <> 0 or x ->> 'nota' is not null
                   then format('|%s|%s|%s', coalesce(x ->> 'puesto_id', ''), coalesce(x ->> 'descanso_min', '0'),
                               encode(sha256(convert_to(coalesce(x ->> 'nota', ''), 'UTF8')), 'hex'))
                   else '' end,
           ';' order by x ->> 'turno_ref'), '')
    into v_cont from jsonb_array_elements(p_turnos) x;
  v_hash := sha256(convert_to('KANTEN-CUADRANTE-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant)
    || ledger.uuid_bytes(p_cuadrante) || int4send(v_num) || v_prev || ledger.micros(v_t) || ledger.opt_uuid(p_actor)
    || ledger.campo(p_origen) || ledger.campo(v_cont));
  insert into l4.cuadrante_version (tenant_id, cuadrante_id, numero, origen, publicada_por, publicada_en, n_turnos, prev_hash, hash)
  values (p_tenant, p_cuadrante, v_num, p_origen, p_actor, v_t, v_n, v_prev, v_hash);
  insert into l4.turno_asignado (tenant_id, cuadrante_id, numero, sede_id, turno_ref, worker_ref, inicio, fin, puesto_id, descanso_min, nota)
  select p_tenant, p_cuadrante, v_num, c.sede_id, (x ->> 'turno_ref')::uuid, (x ->> 'worker_ref')::uuid,
         (x ->> 'inicio')::timestamptz, (x ->> 'fin')::timestamptz, (x ->> 'puesto_id')::uuid,
         coalesce((x ->> 'descanso_min')::int, 0), x ->> 'nota'
    from jsonb_array_elements(p_turnos) x;
  perform ledger.registrar_auditoria(p_tenant, p_actor, 'cuadrante.' || p_origen, 'l4.cuadrante:' || p_cuadrante, null,
    jsonb_build_object('numero', v_num, 'n_turnos', v_n, 'hash', encode(v_hash, 'hex'))::text);
  return jsonb_build_object('numero', v_num, 'hash', encode(v_hash, 'hex'), 'n_turnos', v_n);
end
$$;

-- Publica el borrador de un cuadrante, entero o solo de unos días. Lo que queda fuera de los días elegidos
-- conserva exactamente lo que ya estaba publicado (o sigue sin publicarse). Un turno que cambia de día se
-- publica con los dos días. Nada llega a la persona hasta aquí.
create function horario.publicar(p_cuadrante uuid, p_dias date[]) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  v_tz text;
  v_ver int;
  v_filas jsonb;
  v_lista jsonb := '[]';
  v_res jsonb;
  f jsonb;
  v_ref uuid;
  v_refs uuid[] := '{}';
  v_retirados uuid[] := '{}';
  v_avisos jsonb := '[]';
  v_chk jsonb;
  w uuid;
  a record;
  v_dia date;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, c.sede_id);
  v_tz := horario.tz_sede(s.tenant, c.sede_id);
  if p_dias is not null and (cardinality(p_dias) = 0 or exists (select 1 from unnest(p_dias) d where d < c.desde - 1 or d > c.hasta + 1)) then
    raise exception 'Días fuera del cuadrante' using errcode = '22023';
  end if;
  select max(v.numero) into v_ver from l4.cuadrante_version v where v.tenant_id = s.tenant and v.cuadrante_id = c.id;
  select coalesce(jsonb_agg(jsonb_build_object(
           'turno_ref', coalesce(b.id, p.turno_ref),
           'dia_b', (b.inicio at time zone v_tz)::date, 'dia_p', (p.inicio at time zone v_tz)::date,
           'alcance', coalesce(p_dias is null or (b.inicio at time zone v_tz)::date = any (p_dias) or (p.inicio at time zone v_tz)::date = any (p_dias), false),
           'b', case when b.id is not null then jsonb_build_object('worker_ref', b.worker_ref, 'inicio', b.inicio, 'fin', b.fin,
                      'puesto_id', b.puesto_id, 'descanso_min', b.descanso_min, 'nota', b.nota) end,
           'p', case when p.turno_ref is not null then jsonb_build_object('worker_ref', p.worker_ref, 'inicio', p.inicio, 'fin', p.fin,
                      'puesto_id', p.puesto_id, 'descanso_min', p.descanso_min, 'nota', p.nota) end)), '[]'::jsonb)
    into v_filas
    from (select * from l4.celda_borrador x where x.tenant_id = s.tenant and x.cuadrante_id = c.id) b
    full join (select * from l4.turno_asignado x where x.tenant_id = s.tenant and x.cuadrante_id = c.id and x.numero = v_ver) p
      on p.turno_ref = b.id;
  for f in select x from jsonb_array_elements(v_filas) x loop
    v_ref := (f ->> 'turno_ref')::uuid;
    if (f ->> 'alcance')::boolean then
      foreach v_dia in array array[(f ->> 'dia_b')::date, (f ->> 'dia_p')::date] loop
        if v_dia is not null then
          perform horario.exigir_abierto(s.tenant, c.sede_id, v_dia);
        end if;
      end loop;
      if f -> 'b' <> 'null'::jsonb and f -> 'b' is not null then
        v_lista := v_lista || ((f -> 'b') || jsonb_build_object('turno_ref', v_ref));
        v_refs := v_refs || v_ref;
      else
        v_retirados := v_retirados || v_ref;
      end if;
    elsif f -> 'p' is not null and f -> 'p' <> 'null'::jsonb then
      v_lista := v_lista || ((f -> 'p') || jsonb_build_object('turno_ref', v_ref));
    end if;
  end loop;
  v_res := horario.publicar_version(s.tenant, c.id, 'publicacion', s.actor, v_lista);

  -- Extras (proyecto y tareas) de lo publicado ahora.
  insert into horario.turno_extra (tenant_id, turno_ref, proyecto_id)
  select s.tenant, r, (select e.proyecto_id from horario.celda_extra e where e.tenant_id = s.tenant and e.celda_id = r)
    from unnest(v_refs) r
  on conflict (tenant_id, turno_ref) do update set proyecto_id = excluded.proyecto_id, actualizado_en = now();
  insert into horario.turno_tarea (id, tenant_id, turno_ref, orden, texto, retirada)
  select t.id, s.tenant, t.celda_id, t.orden, t.texto, false from horario.celda_tarea t
   where t.tenant_id = s.tenant and t.celda_id = any (v_refs)
  on conflict (id) do update set orden = excluded.orden, texto = excluded.texto, retirada = false;
  update horario.turno_tarea t set retirada = true
   where t.tenant_id = s.tenant and t.turno_ref = any (v_refs)
     and not exists (select 1 from horario.celda_tarea x where x.tenant_id = s.tenant and x.id = t.id);
  update horario.turno_tarea t set retirada = true where t.tenant_id = s.tenant and t.turno_ref = any (v_retirados);

  for w in select distinct (x ->> 'worker_ref')::uuid from jsonb_array_elements(v_lista) x where x ->> 'worker_ref' is not null loop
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
  return jsonb_build_object('estado', 'publicado') || v_res
    || jsonb_build_object('avisos', v_avisos, 'dias', coalesce(to_jsonb(p_dias), 'null'::jsonb),
                          'sin_publicar_fuera', (select count(*) from jsonb_array_elements(v_filas) x where not (x ->> 'alcance')::boolean));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. API: proyectos, plantillas, rotaciones, copia de semana, extras y publicación
-- ---------------------------------------------------------------------------------------------

create function api.guardar_proyecto(p_id uuid, p_nombre text, p_cliente text default null, p_lugar text default null,
                                     p_color text default '#2455B8', p_activo boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  perform app.exigir_modulo('cuadrantes');
  perform core.exigir_gestion(s);
  if p_id is null then
    insert into horario.proyecto (id, tenant_id, nombre, cliente, lugar, color, activo)
    values (v_id, s.tenant, btrim(p_nombre), nullif(btrim(p_cliente), ''), nullif(btrim(p_lugar), ''), upper(coalesce(p_color, '#2455B8')), coalesce(p_activo, true));
  else
    update horario.proyecto set nombre = btrim(p_nombre), cliente = nullif(btrim(p_cliente), ''), lugar = nullif(btrim(p_lugar), ''),
           color = upper(coalesce(p_color, color)), activo = coalesce(p_activo, activo)
     where tenant_id = s.tenant and id = p_id;
    if not found then
      raise exception 'El proyecto no existe en el cliente' using errcode = '42501';
    end if;
  end if;
  return v_id;
end
$$;

create function api.guardar_plantilla_turno(p_id uuid, p_nombre text, p_inicio time, p_fin time, p_descanso_min int default 0,
                                            p_puesto uuid default null, p_proyecto uuid default null, p_nota text default null,
                                            p_tareas text[] default '{}', p_activo boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  perform app.exigir_modulo('cuadrantes');
  perform core.exigir_gestion(s);
  if p_id is null then
    insert into horario.plantilla_turno (id, tenant_id, nombre, hora_inicio, hora_fin, descanso_min, puesto_id, proyecto_id, nota, tareas, activo)
    values (v_id, s.tenant, btrim(p_nombre), p_inicio, p_fin, coalesce(p_descanso_min, 0), p_puesto, p_proyecto, nullif(btrim(p_nota), ''),
            horario.limpiar_tareas(p_tareas), coalesce(p_activo, true));
  else
    update horario.plantilla_turno set nombre = btrim(p_nombre), hora_inicio = p_inicio, hora_fin = p_fin, descanso_min = coalesce(p_descanso_min, 0),
           puesto_id = p_puesto, proyecto_id = p_proyecto, nota = nullif(btrim(p_nota), ''), tareas = horario.limpiar_tareas(p_tareas),
           activo = coalesce(p_activo, true)
     where tenant_id = s.tenant and id = p_id;
    if not found then
      raise exception 'La plantilla no existe en el cliente' using errcode = '42501';
    end if;
  end if;
  return v_id;
end
$$;

-- Entradas: [{dia_semana, hora_inicio, hora_fin, descanso_min, puesto_id, proyecto_id, nota, tareas, plazas}].
create function horario.normalizar_entradas(p_entradas jsonb) returns jsonb
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  e jsonb;
  v_out jsonb := '[]';
begin
  if p_entradas is null or jsonb_typeof(p_entradas) <> 'array' or jsonb_array_length(p_entradas) > 200 then
    raise exception 'Las entradas de la plantilla no son válidas' using errcode = '22023';
  end if;
  for e in select x from jsonb_array_elements(p_entradas) x loop
    if (e ->> 'dia_semana')::int not between 0 and 6 or (e ->> 'hora_inicio')::time is null or (e ->> 'hora_fin')::time is null
       or (e ->> 'hora_inicio')::time = (e ->> 'hora_fin')::time then
      raise exception 'Una entrada de la plantilla tiene día u hora no válidos' using errcode = '22023';
    end if;
    v_out := v_out || jsonb_build_object(
      'dia_semana', (e ->> 'dia_semana')::int, 'hora_inicio', (e ->> 'hora_inicio')::time, 'hora_fin', (e ->> 'hora_fin')::time,
      'descanso_min', coalesce((e ->> 'descanso_min')::int, 0), 'puesto_id', nullif(e ->> 'puesto_id', ''),
      'proyecto_id', nullif(e ->> 'proyecto_id', ''), 'nota', nullif(btrim(e ->> 'nota'), ''),
      'tareas', to_jsonb(horario.limpiar_tareas(coalesce(array(select jsonb_array_elements_text(coalesce(e -> 'tareas', '[]'::jsonb))), '{}'))),
      'plazas', coalesce((e ->> 'plazas')::int, 1));
  end loop;
  return v_out;
end
$$;

create function api.guardar_plantilla_semana(p_id uuid, p_nombre text, p_descripcion text, p_entradas jsonb, p_activo boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_ent jsonb := horario.normalizar_entradas(p_entradas);
begin
  perform app.exigir_modulo('cuadrantes');
  perform core.exigir_gestion(s);
  if p_id is null then
    insert into horario.plantilla_semana (id, tenant_id, nombre, descripcion, activo)
    values (v_id, s.tenant, btrim(p_nombre), nullif(btrim(p_descripcion), ''), coalesce(p_activo, true));
  else
    update horario.plantilla_semana set nombre = btrim(p_nombre), descripcion = nullif(btrim(p_descripcion), ''), activo = coalesce(p_activo, true)
     where tenant_id = s.tenant and id = p_id;
    if not found then
      raise exception 'La plantilla no existe en el cliente' using errcode = '42501';
    end if;
    delete from horario.plantilla_semana_turno where tenant_id = s.tenant and plantilla_id = p_id;
  end if;
  insert into horario.plantilla_semana_turno (tenant_id, plantilla_id, dia_semana, hora_inicio, hora_fin, descanso_min, puesto_id,
                                             proyecto_id, nota, tareas, plazas)
  select s.tenant, v_id, (e ->> 'dia_semana')::int, (e ->> 'hora_inicio')::time, (e ->> 'hora_fin')::time, (e ->> 'descanso_min')::int,
         nullif(e ->> 'puesto_id', '')::uuid, nullif(e ->> 'proyecto_id', '')::uuid, e ->> 'nota',
         coalesce(array(select jsonb_array_elements_text(e -> 'tareas')), '{}'), (e ->> 'plazas')::int
    from jsonb_array_elements(v_ent) e;
  return v_id;
end
$$;

-- Guarda la semana del borrador como plantilla: turnos iguales de varias personas se funden en un turno con plazas.
create function api.guardar_semana_como_plantilla(p_cuadrante uuid, p_nombre text, p_descripcion text default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  v_tz text;
  v_ent jsonb;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, c.sede_id);
  v_tz := horario.tz_sede(s.tenant, c.sede_id);
  select coalesce(jsonb_agg(jsonb_build_object('dia_semana', g.dia, 'hora_inicio', g.hi, 'hora_fin', g.hf, 'descanso_min', g.descanso_min,
           'puesto_id', g.puesto_id, 'proyecto_id', g.proyecto_id, 'nota', g.nota, 'tareas', to_jsonb(g.tareas), 'plazas', least(g.n, 20))
           order by g.dia, g.hi), '[]'::jsonb)
    into v_ent
    from (
      select (extract(isodow from (b.inicio at time zone v_tz)::date)::int - 1) dia, (b.inicio at time zone v_tz)::time hi,
             (b.fin at time zone v_tz)::time hf, b.descanso_min, b.puesto_id, x.proyecto_id, b.nota,
             coalesce((select array_agg(t.texto order by t.orden) from horario.celda_tarea t where t.tenant_id = b.tenant_id and t.celda_id = b.id), '{}') tareas,
             count(*) n
        from l4.celda_borrador b
        left join horario.celda_extra x on x.tenant_id = b.tenant_id and x.celda_id = b.id
       where b.tenant_id = s.tenant and b.cuadrante_id = c.id
       group by 1, 2, 3, 4, 5, 6, 7, 8) g;
  if jsonb_array_length(v_ent) = 0 then
    raise exception 'La semana no tiene turnos que guardar' using errcode = '22023';
  end if;
  return api.guardar_plantilla_semana(null, p_nombre, p_descripcion, v_ent, true);
end
$$;

create function api.aplicar_plantilla_semana(p_sede uuid, p_lunes date, p_plantilla uuid, p_personas uuid[] default '{}',
                                             p_modo text default 'anadir') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  v_ent jsonb;
begin
  perform app.exigir_modulo('cuadrantes');
  perform l4.exigir_sede(s, p_sede);
  if not exists (select 1 from horario.plantilla_semana x where x.tenant_id = s.tenant and x.id = p_plantilla and x.activo) then
    raise exception 'La plantilla no existe en el cliente o está archivada' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('dia_semana', t.dia_semana, 'hora_inicio', t.hora_inicio, 'hora_fin', t.hora_fin,
           'descanso_min', t.descanso_min, 'puesto_id', t.puesto_id, 'proyecto_id', t.proyecto_id, 'nota', t.nota,
           'tareas', to_jsonb(t.tareas), 'plazas', t.plazas)), '[]'::jsonb)
    into v_ent from horario.plantilla_semana_turno t where t.tenant_id = s.tenant and t.plantilla_id = p_plantilla;
  c := horario.cuadrante_semana(s, p_sede, p_lunes);
  return horario.sembrar_semana(s, c, v_ent, p_personas, p_modo);
end
$$;

create function api.aplicar_plantilla_turno(p_cuadrante uuid, p_plantilla uuid, p_worker_ref uuid, p_fecha date) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  p horario.plantilla_turno;
  v_ini timestamptz;
  v_fin timestamptz;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, c.sede_id);
  select * into p from horario.plantilla_turno x where x.tenant_id = s.tenant and x.id = p_plantilla and x.activo;
  if not found then
    raise exception 'La plantilla no existe en el cliente o está archivada' using errcode = '42501';
  end if;
  v_ini := horario.instante(s.tenant, c.sede_id, p_fecha, p.hora_inicio);
  v_fin := horario.instante(s.tenant, c.sede_id, p_fecha, p.hora_fin);
  if v_fin <= v_ini then
    v_fin := horario.instante(s.tenant, c.sede_id, p_fecha + 1, p.hora_fin);
  end if;
  return horario.insertar_celda(s, c, p_worker_ref, v_ini, v_fin, p.puesto_id, p.descanso_min, p.nota, p.proyecto_id, p.tareas);
end
$$;

create function api.copiar_semana(p_sede uuid, p_origen date, p_destino date, p_modo text default 'anadir',
                                  p_omitir_ausentes boolean default true, p_con_abiertos boolean default true) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cuadrantes');
  perform l4.exigir_sede(s, p_sede);
  if extract(isodow from p_origen) <> 1 or extract(isodow from p_destino) <> 1 then
    raise exception 'Las semanas empiezan en lunes' using errcode = '22023';
  end if;
  return horario.copiar_semana(s, p_sede, p_origen, p_destino, p_modo, coalesce(p_omitir_ausentes, true), coalesce(p_con_abiertos, true));
end
$$;

-- Rotación: pasos (plantillas de semana en orden) y asignados [{worker_ref, desfase}]. Con equipo y sin asignados,
-- los miembros entran escalonados (desfase 0, 1, 2…), de modo que cada semana cada uno hace un paso distinto.
create function api.guardar_rotacion(p_id uuid, p_sede uuid, p_nombre text, p_ancla date, p_pasos uuid[], p_asignados jsonb default '[]',
                                     p_equipo uuid default null, p_activo boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_asig jsonb := coalesce(p_asignados, '[]');
  i int;
begin
  perform app.exigir_modulo('cuadrantes');
  perform l4.exigir_sede(s, p_sede);
  if coalesce(cardinality(p_pasos), 0) = 0 or cardinality(p_pasos) > 26 then
    raise exception 'Una rotación tiene entre 1 y 26 pasos' using errcode = '22023';
  end if;
  if p_equipo is not null then
    if not exists (select 1 from plan.equipo e where e.tenant_id = s.tenant and e.id = p_equipo and e.sede_id = p_sede) then
      raise exception 'El equipo no existe en la sede' using errcode = '42501';
    end if;
    if jsonb_array_length(v_asig) = 0 then
      select coalesce(jsonb_agg(jsonb_build_object('worker_ref', q.worker_ref, 'desfase', q.n - 1) order by q.n), '[]'::jsonb)
        into v_asig
        from (select w.worker_ref, row_number() over (order by w.creado_en, w.id) n
                from plan.equipo_miembro m join core.trabajador w on w.tenant_id = m.tenant_id and w.id = m.trabajador_id and w.estado <> 'baja'
               where m.tenant_id = s.tenant and m.equipo_id = p_equipo) q;
    end if;
  end if;
  if p_id is null then
    insert into horario.rotacion (id, tenant_id, sede_id, nombre, ancla, equipo_id, activo)
    values (v_id, s.tenant, p_sede, btrim(p_nombre), p_ancla, p_equipo, coalesce(p_activo, true));
  else
    update horario.rotacion set nombre = btrim(p_nombre), ancla = p_ancla, equipo_id = p_equipo, activo = coalesce(p_activo, true)
     where tenant_id = s.tenant and id = p_id and sede_id = p_sede;
    if not found then
      raise exception 'La rotación no existe en la sede' using errcode = '42501';
    end if;
    delete from horario.rotacion_paso where tenant_id = s.tenant and rotacion_id = p_id;
    delete from horario.rotacion_asignado where tenant_id = s.tenant and rotacion_id = p_id;
  end if;
  for i in 1 .. cardinality(p_pasos) loop
    insert into horario.rotacion_paso (tenant_id, rotacion_id, orden, plantilla_id) values (s.tenant, v_id, i - 1, p_pasos[i]);
  end loop;
  if exists (select 1 from jsonb_array_elements(v_asig) a
              where not exists (select 1 from core.trabajador w where w.tenant_id = s.tenant and w.worker_ref = (a ->> 'worker_ref')::uuid
                                   and w.sede_id = p_sede and w.estado <> 'baja')) then
    raise exception 'Algún asignado no es un trabajador activo de la sede' using errcode = '42501';
  end if;
  insert into horario.rotacion_asignado (tenant_id, rotacion_id, worker_ref, desfase)
  select s.tenant, v_id, (a ->> 'worker_ref')::uuid, coalesce((a ->> 'desfase')::int, 0) from jsonb_array_elements(v_asig) a;
  return v_id;
end
$$;

create function api.borrar_rotacion(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r horario.rotacion;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into r from horario.rotacion x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then
    raise exception 'La rotación no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, r.sede_id);
  delete from horario.rotacion where id = r.id;
  return true;
end
$$;

create function api.vista_previa_rotacion(p_rotacion uuid, p_desde date, p_semanas int default 4) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r horario.rotacion;
begin
  select * into r from horario.rotacion x where x.tenant_id = s.tenant and x.id = p_rotacion;
  if not found then
    raise exception 'La rotación no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, r.sede_id);
  if extract(isodow from p_desde) <> 1 or p_semanas not between 1 and 26 then
    raise exception 'Semana de partida o número de semanas no válidos' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('lunes', e.lunes, 'worker_ref', e.worker_ref, 'nombre', core.nombre_de(w.id), 'paso', e.paso,
             'plantilla_id', e.plantilla_id, 'plantilla', p.nombre,
             'turnos', (select count(*) from horario.plantilla_semana_turno t where t.plantilla_id = e.plantilla_id)) order by e.lunes, e.worker_ref)
      from horario.expandir_rotacion(s.tenant, p_rotacion, p_desde, p_semanas) e
      join horario.plantilla_semana p on p.tenant_id = s.tenant and p.id = e.plantilla_id
      left join core.trabajador w on w.tenant_id = s.tenant and w.worker_ref = e.worker_ref), '[]'::jsonb);
end
$$;

create function api.generar_rotacion(p_rotacion uuid, p_desde date, p_semanas int default 4, p_modo text default 'anadir') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r horario.rotacion;
  e record;
  c l4.cuadrante;
  v_ent jsonb;
  v_res jsonb;
  v_creados int := 0;
  v_omitidos jsonb := '[]';
  v_semanas jsonb := '[]';
begin
  perform app.exigir_modulo('cuadrantes');
  select * into r from horario.rotacion x where x.tenant_id = s.tenant and x.id = p_rotacion and x.activo;
  if not found then
    raise exception 'La rotación no existe en el cliente o está archivada' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, r.sede_id);
  if extract(isodow from p_desde) <> 1 or p_semanas not between 1 and 26 then
    raise exception 'Semana de partida o número de semanas no válidos' using errcode = '22023';
  end if;
  for e in select * from horario.expandir_rotacion(s.tenant, p_rotacion, p_desde, p_semanas) loop
    select coalesce(jsonb_agg(jsonb_build_object('dia_semana', t.dia_semana, 'hora_inicio', t.hora_inicio, 'hora_fin', t.hora_fin,
             'descanso_min', t.descanso_min, 'puesto_id', t.puesto_id, 'proyecto_id', t.proyecto_id, 'nota', t.nota,
             'tareas', to_jsonb(t.tareas), 'plazas', 1)), '[]'::jsonb)
      into v_ent from horario.plantilla_semana_turno t where t.tenant_id = s.tenant and t.plantilla_id = e.plantilla_id;
    c := horario.cuadrante_semana(s, r.sede_id, e.lunes);
    v_res := horario.sembrar_semana(s, c, v_ent, array[e.worker_ref], p_modo);
    v_creados := v_creados + (v_res ->> 'creados')::int;
    v_omitidos := v_omitidos || (v_res -> 'omitidos');
    v_semanas := v_semanas || jsonb_build_object('lunes', e.lunes, 'worker_ref', e.worker_ref, 'paso', e.paso, 'creados', (v_res ->> 'creados')::int);
  end loop;
  perform dispositivos.auditar(s.tenant, s.usuario, 'rotacion.generar', 'horario.rotacion:' || r.id, null,
    jsonb_build_object('desde', p_desde, 'semanas', p_semanas, 'creados', v_creados));
  return jsonb_build_object('creados', v_creados, 'omitidos', v_omitidos, 'semanas', v_semanas);
end
$$;

-- Proyecto y tareas de una celda del borrador. Las tareas que no cambian de texto conservan su identificador,
-- de modo que lo que la persona ya marcó en el turno publicado no se pierde al republicar.
create function api.guardar_extras_turno(p_celda uuid, p_proyecto uuid default null, p_tareas text[] default '{}') returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  b l4.celda_borrador;
  v_nuevas text[] := horario.limpiar_tareas(p_tareas);
  v_usadas uuid[] := '{}';
  v_id uuid;
  i int;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into b from l4.celda_borrador x where x.tenant_id = s.tenant and x.id = p_celda;
  if not found then
    raise exception 'La celda no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, b.sede_id);
  if p_proyecto is not null and not exists (select 1 from horario.proyecto x where x.tenant_id = s.tenant and x.id = p_proyecto and x.activo) then
    raise exception 'El proyecto no existe en el cliente o está archivado' using errcode = '42501';
  end if;
  if p_proyecto is null then
    delete from horario.celda_extra where tenant_id = s.tenant and celda_id = b.id;
  else
    insert into horario.celda_extra (tenant_id, celda_id, proyecto_id) values (s.tenant, b.id, p_proyecto)
    on conflict (tenant_id, celda_id) do update set proyecto_id = excluded.proyecto_id;
  end if;
  for i in 1 .. cardinality(v_nuevas) loop
    select t.id into v_id from horario.celda_tarea t
     where t.tenant_id = s.tenant and t.celda_id = b.id and t.texto = v_nuevas[i] and t.id <> all (v_usadas) order by t.orden limit 1;
    if v_id is null then
      v_id := gen_random_uuid();
      insert into horario.celda_tarea (id, tenant_id, celda_id, orden, texto) values (v_id, s.tenant, b.id, i, v_nuevas[i]);
    else
      update horario.celda_tarea set orden = i where id = v_id;
    end if;
    v_usadas := v_usadas || v_id;
  end loop;
  delete from horario.celda_tarea where tenant_id = s.tenant and celda_id = b.id and id <> all (v_usadas);
  return true;
end
$$;

-- Los tres cambios del borrador de 20261217000100, ahora con la comprobación del periodo cerrado.
create or replace function api.poner_turno(p_cuadrante uuid, p_worker_ref uuid, p_inicio timestamptz, p_fin timestamptz,
                                           p_puesto uuid default null, p_descanso_min int default null, p_nota text default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  v_id uuid := gen_random_uuid();
  v_desc int;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, c.sede_id);
  v_desc := coalesce(p_descanso_min, (select x.descanso_min from plan.puesto x where x.tenant_id = s.tenant and x.id = p_puesto), 0);
  perform l4.validar_turno(s.tenant, c, p_worker_ref, p_inicio, p_fin, p_puesto, v_desc, p_nota);
  perform horario.exigir_abierto(s.tenant, c.sede_id, horario.fecha_local(s.tenant, c.sede_id, p_inicio));
  insert into l4.celda_borrador (id, tenant_id, cuadrante_id, sede_id, worker_ref, inicio, fin, creada_por, puesto_id, descanso_min, nota)
  values (v_id, s.tenant, c.id, c.sede_id, p_worker_ref, p_inicio, p_fin, s.actor, p_puesto, v_desc, nullif(btrim(p_nota), ''));
  return v_id;
end
$$;

create or replace function api.editar_turno(p_celda uuid, p_worker_ref uuid, p_inicio timestamptz, p_fin timestamptz,
                                            p_puesto uuid default null, p_descanso_min int default 0, p_nota text default null) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  b l4.celda_borrador;
  c l4.cuadrante;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into b from l4.celda_borrador x where x.tenant_id = s.tenant and x.id = p_celda;
  if not found then
    raise exception 'La celda no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, b.sede_id);
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = b.cuadrante_id;
  perform l4.validar_turno(s.tenant, c, p_worker_ref, p_inicio, p_fin, p_puesto, coalesce(p_descanso_min, 0), p_nota);
  perform horario.exigir_abierto(s.tenant, c.sede_id, horario.fecha_local(s.tenant, c.sede_id, b.inicio));
  perform horario.exigir_abierto(s.tenant, c.sede_id, horario.fecha_local(s.tenant, c.sede_id, p_inicio));
  update l4.celda_borrador set worker_ref = p_worker_ref, inicio = p_inicio, fin = p_fin, puesto_id = p_puesto,
         descanso_min = coalesce(p_descanso_min, 0), nota = nullif(btrim(p_nota), '')
   where id = b.id;
  return true;
end
$$;

create or replace function api.quitar_turno(p_celda uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  b l4.celda_borrador;
begin
  select * into b from l4.celda_borrador x where x.tenant_id = s.tenant and x.id = p_celda;
  if found then
    perform horario.exigir_abierto(s.tenant, b.sede_id, horario.fecha_local(s.tenant, b.sede_id, b.inicio));
  end if;
  return l4.quitar_celda(p_celda);
end
$$;

create or replace function api.publicar(p_cuadrante uuid) returns jsonb
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select horario.publicar(p_cuadrante, null) $$;

create function api.publicar_dias(p_cuadrante uuid, p_dias date[]) returns jsonb
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select horario.publicar(p_cuadrante, p_dias) $$;

-- ---------------------------------------------------------------------------------------------
-- 7. API: turno completo (detalle, tareas, comentarios y archivos), visible para la persona
-- ---------------------------------------------------------------------------------------------

-- Quien puede ver el turno publicado: su trabajador, o un gestor del cliente (el supervisor de la sede).
create function horario.rol_en_turno(s l1.sesion, t l4.turno_asignado) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select case
    when exists (select 1 from core.trabajador w where w.tenant_id = s.tenant and w.worker_ref = t.worker_ref and w.user_id = s.usuario) then 'trabajador'
    when s.rol = 'admin_tenant' and s.mfa then 'gestor'
    when s.rol = 'supervisor' and t.sede_id = any (s.sedes) then 'gestor'
    when s.rol in ('admin_tenant', 'dispatcher') then 'lectura'
    else null end
$$;

create function horario.turno_vigente(s l1.sesion, p_turno_ref uuid) returns l4.turno_asignado
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t l4.turno_asignado;
begin
  select * into t from l4.turnos_vigentes(s.tenant) x where x.turno_ref = p_turno_ref;
  if not found or horario.rol_en_turno(s, t) is null then
    raise exception 'El turno no existe o no es tuyo' using errcode = '42501';
  end if;
  return t;
end
$$;

create function api.detalle_turno(p_turno_ref uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t l4.turno_asignado;
  v_rol text;
begin
  t := horario.turno_vigente(s, p_turno_ref);
  v_rol := horario.rol_en_turno(s, t);
  return jsonb_build_object(
    'turno_ref', t.turno_ref, 'inicio', t.inicio, 'fin', t.fin, 'descanso_min', t.descanso_min, 'nota', t.nota, 'rol', v_rol,
    'sede', (select x.nombre from core.sede x where x.tenant_id = t.tenant_id and x.id = t.sede_id),
    'puesto', (select jsonb_build_object('nombre', p.nombre, 'color', p.color) from plan.puesto p where p.tenant_id = t.tenant_id and p.id = t.puesto_id),
    'proyecto', (select jsonb_build_object('id', y.id, 'nombre', y.nombre, 'cliente', y.cliente, 'lugar', y.lugar, 'color', y.color)
                   from horario.turno_extra e join horario.proyecto y on y.tenant_id = e.tenant_id and y.id = e.proyecto_id
                  where e.tenant_id = t.tenant_id and e.turno_ref = t.turno_ref),
    'tareas', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'orden', k.orden, 'texto', k.texto,
                   'hecha', coalesce((select e.hecha from horario.turno_tarea_estado e where e.tarea_id = k.id order by e.id desc limit 1), false),
                   'hecha_en', (select e.en from horario.turno_tarea_estado e where e.tarea_id = k.id order by e.id desc limit 1)) order by k.orden)
                   from horario.turno_tarea k where k.tenant_id = t.tenant_id and k.turno_ref = t.turno_ref and not k.retirada), '[]'::jsonb),
    'comentarios', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'rol', m.rol, 'texto', m.texto, 'en', m.en,
                   'mio', m.autor = s.actor) order by m.en)
                   from horario.turno_comentario m where m.tenant_id = t.tenant_id and m.turno_ref = t.turno_ref), '[]'::jsonb),
    'adjuntos', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'nombre', j.nombre, 'mime', j.mime, 'bytes', j.bytes,
                   'objeto', j.objeto, 'huella', encode(j.huella, 'hex'), 'subido_en', j.subido_en) order by j.subido_en)
                   from horario.turno_adjunto j where j.tenant_id = t.tenant_id and j.turno_ref = t.turno_ref), '[]'::jsonb));
end
$$;

create function api.marcar_tarea(p_tarea uuid, p_hecha boolean, p_id_cliente uuid default gen_random_uuid()) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  k horario.turno_tarea;
  t l4.turno_asignado;
begin
  select * into k from horario.turno_tarea x where x.tenant_id = s.tenant and x.id = p_tarea and not x.retirada;
  if not found then
    raise exception 'La tarea no existe en el cliente' using errcode = '42501';
  end if;
  t := horario.turno_vigente(s, k.turno_ref);
  if horario.rol_en_turno(s, t) <> 'trabajador' then
    raise exception 'Solo la persona del turno marca sus tareas' using errcode = '42501';
  end if;
  insert into horario.turno_tarea_estado (tenant_id, tarea_id, turno_ref, worker_ref, hecha, por, id_cliente)
  values (s.tenant, k.id, k.turno_ref, t.worker_ref, p_hecha, s.actor, p_id_cliente)
  on conflict (tenant_id, id_cliente) do nothing;
  return jsonb_build_object('tarea', k.id, 'hecha', coalesce((select e.hecha from horario.turno_tarea_estado e where e.tarea_id = k.id order by e.id desc limit 1), false));
end
$$;

create function api.comentar_turno(p_turno_ref uuid, p_texto text, p_id_cliente uuid default gen_random_uuid()) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t l4.turno_asignado;
  v_rol text;
  v_id uuid;
begin
  t := horario.turno_vigente(s, p_turno_ref);
  v_rol := horario.rol_en_turno(s, t);
  if v_rol not in ('trabajador', 'gestor') then
    raise exception 'No puedes comentar este turno' using errcode = '42501';
  end if;
  insert into horario.turno_comentario (tenant_id, turno_ref, autor, rol, texto, id_cliente)
  values (s.tenant, t.turno_ref, s.actor, case when v_rol = 'trabajador' then 'trabajador' else 'gestion' end, btrim(p_texto), p_id_cliente)
  on conflict (tenant_id, id_cliente) do nothing
  returning id into v_id;
  return coalesce(v_id, (select m.id from horario.turno_comentario m where m.tenant_id = s.tenant and m.id_cliente = p_id_cliente));
end
$$;

create function api.adjuntar_a_turno(p_turno_ref uuid, p_nombre text, p_mime text, p_bytes int, p_huella bytea, p_objeto text) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t l4.turno_asignado;
  v_id uuid := gen_random_uuid();
begin
  t := horario.turno_vigente(s, p_turno_ref);
  if horario.rol_en_turno(s, t) not in ('trabajador', 'gestor') then
    raise exception 'No puedes adjuntar archivos a este turno' using errcode = '42501';
  end if;
  if p_huella is null or octet_length(p_huella) <> 32 or coalesce(p_objeto, '') !~ '^[A-Za-z0-9_./-]{1,200}$'
     or left(p_objeto, 37) <> s.tenant::text || '/' or position('..' in p_objeto) > 0 or position('//' in p_objeto) > 0 then
    raise exception 'Archivo mal formado' using errcode = '22023';
  end if;
  insert into horario.turno_adjunto (id, tenant_id, turno_ref, nombre, mime, bytes, huella, objeto, subido_por)
  values (v_id, s.tenant, t.turno_ref, btrim(p_nombre), lower(p_mime), p_bytes, p_huella, p_objeto, s.actor);
  return v_id;
end
$$;

create function api.borrar_adjunto_turno(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  j horario.turno_adjunto;
begin
  select * into j from horario.turno_adjunto x where x.tenant_id = s.tenant and x.id = p_id;
  if not found or not (j.subido_por = s.actor or (s.rol = 'admin_tenant' and s.mfa)) then
    raise exception 'Solo quien lo subió o el administrador borra el archivo' using errcode = '42501';
  end if;
  delete from horario.turno_adjunto where id = j.id;
  perform dispositivos.auditar(s.tenant, s.usuario, 'turno.borrar_adjunto', 'horario.turno_adjunto:' || j.id, null,
    jsonb_build_object('turno_ref', j.turno_ref));
  return true;
end
$$;

-- api.mis_turnos de 20261217000100, con proyecto, progreso de tareas, archivos y comentarios.
create or replace function api.mis_turnos(p_desde timestamptz, p_hasta timestamptz) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_tol constant interval := interval '10 minutes';
begin
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > interval '95 days' then
    raise exception 'Periodo no válido (máximo 95 días)' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(r.fila order by r.inicio)
      from (
        select t.inicio,
               jsonb_build_object(
                 'turno_ref', t.turno_ref, 'worker_ref', t.worker_ref, 'sede_id', t.sede_id,
                 'sede', sd.nombre, 'zona_horaria', sd.zona_horaria, 'inicio', t.inicio, 'fin', t.fin,
                 'puesto', pu.nombre, 'color', pu.color, 'descanso_min', t.descanso_min, 'nota', t.nota,
                 'version', t.numero,
                 'proyecto', py.nombre, 'proyecto_color', py.color,
                 'tareas_total', (select count(*) from horario.turno_tarea k where k.tenant_id = t.tenant_id and k.turno_ref = t.turno_ref and not k.retirada),
                 'tareas_hechas', (select count(*) from horario.turno_tarea k where k.tenant_id = t.tenant_id and k.turno_ref = t.turno_ref and not k.retirada
                                      and coalesce((select e.hecha from horario.turno_tarea_estado e where e.tarea_id = k.id order by e.id desc limit 1), false)),
                 'comentarios', (select count(*) from horario.turno_comentario m where m.tenant_id = t.tenant_id and m.turno_ref = t.turno_ref),
                 'adjuntos', (select count(*) from horario.turno_adjunto j where j.tenant_id = t.tenant_id and j.turno_ref = t.turno_ref),
                 'entrada', f.entrada, 'salida', f.salida,
                 'cruce', case
                    when f.entrada is null and now() > t.fin then 'sin_fichaje'
                    when f.entrada is null then 'pendiente'
                    when f.salida is null and now() > t.fin + interval '2 hours' then 'sin_salida'
                    when f.salida is null then 'en_curso'
                    when f.entrada > t.inicio + v_tol then 'tarde'
                    else 'coincide' end) as fila
          from l4.turnos_vigentes(s.tenant) t
          join core.trabajador w on w.tenant_id = t.tenant_id and w.worker_ref = t.worker_ref and w.user_id = s.usuario
          join core.sede sd on sd.tenant_id = t.tenant_id and sd.id = t.sede_id
          left join plan.puesto pu on pu.tenant_id = t.tenant_id and pu.id = t.puesto_id
          left join horario.turno_extra te on te.tenant_id = t.tenant_id and te.turno_ref = t.turno_ref
          left join horario.proyecto py on py.tenant_id = te.tenant_id and py.id = te.proyecto_id
          left join lateral (
            select min(e.t_wall) filter (where e.event_type = 'entrada') as entrada,
                   max(e.t_wall) filter (where e.event_type = 'salida') as salida
              from plan.fichaje_turno ft
              join ledger.evento_clave k on k.tenant_id = ft.tenant_id and k.event_id = ft.event_id
              join ledger.evento e on e.tenant_id = k.tenant_id and e.seq = k.seq and e.t_received = k.t_received
             where ft.tenant_id = t.tenant_id and ft.turno_ref = t.turno_ref
          ) f on true
         where t.inicio < p_hasta and t.fin > p_desde
      ) r), '[]'::jsonb);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 8. Vistas de lectura (security_invoker)
-- ---------------------------------------------------------------------------------------------

create view api.proyectos with (security_invoker = true) as
  select id, nombre, cliente, lugar, color, activo from horario.proyecto;
create view api.plantillas_turno with (security_invoker = true) as
  select id, nombre, hora_inicio, hora_fin, descanso_min, puesto_id, proyecto_id, nota, tareas, activo from horario.plantilla_turno;
create view api.plantillas_semana with (security_invoker = true) as
  select id, nombre, descripcion, activo,
         (select count(*) from horario.plantilla_semana_turno t where t.plantilla_id = p.id) as n_turnos
    from horario.plantilla_semana p;
create view api.plantilla_semana_turnos with (security_invoker = true) as
  select id, plantilla_id, dia_semana, hora_inicio, hora_fin, descanso_min, puesto_id, proyecto_id, nota, tareas, plazas
    from horario.plantilla_semana_turno;
create view api.rotaciones with (security_invoker = true) as
  select id, sede_id, nombre, ancla, equipo_id, activo from horario.rotacion;
create view api.rotacion_pasos with (security_invoker = true) as
  select rotacion_id, orden, plantilla_id from horario.rotacion_paso;
create view api.rotacion_asignados with (security_invoker = true) as
  select rotacion_id, worker_ref, desfase from horario.rotacion_asignado;
create view api.celda_extras with (security_invoker = true) as
  select celda_id, proyecto_id from horario.celda_extra;
create view api.celda_tareas with (security_invoker = true) as
  select id, celda_id, orden, texto from horario.celda_tarea;

-- ---------------------------------------------------------------------------------------------
-- 9. Contrato de horas, contadores semanales y anuales, bolsa de horas
-- ---------------------------------------------------------------------------------------------

create function horario.contrato_vigente(p_tenant uuid, p_worker uuid, p_fecha date) returns horario.contrato_horas
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select c.* from horario.contrato_horas c
   where c.tenant_id = p_tenant and c.worker_ref = p_worker and c.vigente_desde <= p_fecha
   order by c.vigente_desde desc, c.creado_en desc limit 1
$$;

create function horario.horas_dia(p_tenant uuid, p_worker uuid, p_fecha date) returns numeric
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c horario.contrato_horas := horario.contrato_vigente(p_tenant, p_worker, p_fecha);
begin
  if c.id is not null and c.horas_semana > 0 then
    return round(c.horas_semana / cardinality(c.dias_laborables), 2);
  end if;
  return coalesce((select a.horas_dia from horario.ajuste_tenant a where a.tenant_id = p_tenant), 8);
end
$$;

-- Cuánto cuenta un día para una persona: 1 si trabaja, 0,5 si el festivo es de medio día y 0 si es libre o festivo.
-- Sin contrato todos los días cuentan (comportamiento anterior a este módulo).
create function horario.factor_dia(p_tenant uuid, p_worker uuid, p_fecha date) returns numeric
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c horario.contrato_horas := horario.contrato_vigente(p_tenant, p_worker, p_fecha);
  v_sede uuid := (select w.sede_id from core.trabajador w where w.tenant_id = p_tenant and w.worker_ref = p_worker);
  f horario.festivo;
begin
  if c.id is null then
    return 1;
  end if;
  if not ((extract(isodow from p_fecha)::int - 1)::smallint = any (c.dias_laborables)) then
    return 0;
  end if;
  select * into f from horario.festivo x
   where x.tenant_id = p_tenant and x.fecha = p_fecha and (x.sede_id is null or x.sede_id = v_sede)
   order by x.medio_dia limit 1;
  if found then
    return case when f.medio_dia then 0.5 else 0 end;
  end if;
  return 1;
end
$$;

create function horario.dias_computables(p_tenant uuid, p_worker uuid, p_desde date, p_hasta date) returns numeric
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(sum(horario.factor_dia(p_tenant, p_worker, d::date)), 0)
    from generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 day') d
$$;

-- Minutos de ausencia retribuida-computable en un rango de días: solicitadas aprobadas y registradas. La
-- indisponibilidad declarada no cuenta como horas. Una ausencia por horas cuenta sus horas, y medio día, la mitad.
create function horario.minutos_ausencia(p_tenant uuid, p_worker uuid, p_desde date, p_hasta date) returns numeric
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a record;
  d date;
  v_tot numeric := 0;
  v_f numeric;
begin
  for a in
    select x.id, x.desde, x.hasta, coalesce(e.franja, 'dia_completo') franja, e.horas
      from l4.ausencia x left join horario.ausencia_extra e on e.tenant_id = x.tenant_id and e.ausencia_id = x.id
     where x.tenant_id = p_tenant and x.worker_ref = p_worker and x.clase <> 'indisponibilidad'
       and x.desde <= p_hasta and x.hasta >= p_desde
       and ((x.clase = 'solicitada' and exists (select 1 from l4.ausencia_estado s where s.ausencia_id = x.id and s.estado = 'aprobada'))
         or (x.clase = 'registrada' and exists (select 1 from l4.ausencia_estado s where s.ausencia_id = x.id and s.estado = 'declarada')))
       and not exists (select 1 from l4.ausencia_estado s where s.ausencia_id = x.id and s.estado = 'cancelada')
  loop
    for d in select g::date from generate_series(greatest(a.desde, p_desde)::timestamp, least(a.hasta, p_hasta)::timestamp, interval '1 day') g loop
      v_f := horario.factor_dia(p_tenant, p_worker, d);
      if v_f > 0 then
        v_tot := v_tot + case a.franja
          when 'horas' then a.horas * 60
          when 'manana' then horario.horas_dia(p_tenant, p_worker, d) * 30
          when 'tarde' then horario.horas_dia(p_tenant, p_worker, d) * 30
          else horario.horas_dia(p_tenant, p_worker, d) * 60 * v_f end;
      end if;
    end loop;
  end loop;
  return round(v_tot);
end
$$;

create function horario.minutos_planificados(p_tenant uuid, p_worker uuid, p_desde timestamptz, p_hasta timestamptz) returns numeric
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(sum(greatest(0, extract(epoch from t.fin - t.inicio) / 60 - t.descanso_min)), 0)
    from l4.turnos_vigentes(p_tenant) t where t.worker_ref = p_worker and t.inicio >= p_desde and t.inicio < p_hasta
$$;

create function horario.minutos_fichados(p_tenant uuid, p_worker uuid, p_desde timestamptz, p_hasta timestamptz) returns numeric
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(sum(t.duracion_s), 0) / 60.0 from l1.tramos(p_tenant, p_worker, p_desde, p_hasta) t
   where t.computa and t.duracion_s is not null
$$;

create function horario.semana(p_tenant uuid, p_worker uuid, p_lunes date) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  c horario.contrato_horas;
  v_ini timestamptz;
  v_fin timestamptz;
  v_obj numeric;
  v_plan numeric;
  v_fich numeric;
  v_aus numeric;
begin
  select * into w from core.trabajador x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  c := horario.contrato_vigente(p_tenant, p_worker, p_lunes);
  v_ini := horario.instante(p_tenant, w.sede_id, p_lunes, '00:00');
  v_fin := horario.instante(p_tenant, w.sede_id, p_lunes + 7, '00:00');
  v_obj := case when c.id is null then null else round(c.horas_semana * 60) end;
  v_plan := round(horario.minutos_planificados(p_tenant, p_worker, v_ini, v_fin));
  v_fich := round(horario.minutos_fichados(p_tenant, p_worker, v_ini, least(v_fin, clock_timestamp())));
  v_aus := horario.minutos_ausencia(p_tenant, p_worker, p_lunes, p_lunes + 6);
  return jsonb_build_object('lunes', p_lunes, 'objetivo_min', v_obj, 'planificado_min', v_plan, 'fichado_min', v_fich,
    'ausencia_min', v_aus, 'terminada', v_fin <= clock_timestamp(),
    'desfase_plan_min', case when v_obj is null then null else v_plan + v_aus - v_obj end,
    'desfase_fichado_min', case when v_obj is null then null else v_fich + v_aus - v_obj end);
end
$$;

create function horario.anual(p_tenant uuid, p_worker uuid, p_fecha date) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  c horario.contrato_horas;
  v_ini date := make_date(extract(year from p_fecha)::int, 1, 1);
  v_fin date := make_date(extract(year from p_fecha)::int, 12, 31);
  v_hoy date := least(p_fecha, current_date);
  v_obj numeric;
  v_trab numeric;
  v_aus_p numeric;
  v_plan numeric;
  v_aus_f numeric;
begin
  select * into w from core.trabajador x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  c := horario.contrato_vigente(p_tenant, p_worker, p_fecha);
  if c.id is null then
    return jsonb_build_object('anio', extract(year from p_fecha)::int, 'objetivo_min', null);
  end if;
  v_obj := round(coalesce(c.horas_anuales, c.horas_semana * 52) * 60);
  v_trab := round(horario.minutos_fichados(p_tenant, p_worker, horario.instante(p_tenant, w.sede_id, v_ini, '00:00'),
                                           least(horario.instante(p_tenant, w.sede_id, v_hoy + 1, '00:00'), clock_timestamp())));
  v_aus_p := horario.minutos_ausencia(p_tenant, p_worker, v_ini, v_hoy);
  v_plan := round(horario.minutos_planificados(p_tenant, p_worker, greatest(horario.instante(p_tenant, w.sede_id, v_hoy + 1, '00:00'), clock_timestamp()),
                                               horario.instante(p_tenant, w.sede_id, v_fin + 1, '00:00')));
  v_aus_f := case when v_hoy < v_fin then horario.minutos_ausencia(p_tenant, p_worker, v_hoy + 1, v_fin) else 0 end;
  return jsonb_build_object('anio', extract(year from p_fecha)::int, 'anualizado', c.anualizado, 'objetivo_min', v_obj,
    'trabajado_min', v_trab, 'ausencia_hasta_hoy_min', v_aus_p, 'planificado_resto_min', v_plan, 'ausencia_futura_min', v_aus_f,
    'proyeccion_min', v_trab + v_aus_p + v_plan + v_aus_f, 'desfase_min', v_trab + v_aus_p + v_plan + v_aus_f - v_obj,
    'hasta', v_hoy);
end
$$;

-- Libro de la bolsa de horas: cadena SHA-256 por cliente, de solo inserción.
create function horario.genesis_bolsa(p_tenant uuid) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select sha256(convert_to('KANTEN-BOLSA-V1-GENESIS', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant)) $$;

create function horario.hash_bolsa(p_tenant uuid, p_seq bigint, p_prev bytea, p_en timestamptz, p_worker uuid, p_tipo text,
                                   p_minutos int, p_ref text, p_actor uuid) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-BOLSA-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(p_tenant) || int8send(p_seq) || p_prev || ledger.micros(p_en) || ledger.uuid_bytes(p_worker)
    || ledger.campo(p_tipo) || ledger.campo(p_minutos::text) || ledger.campo(coalesce(p_ref, '')) || ledger.opt_uuid(p_actor))
$$;

create function horario.apuntar_bolsa(p_tenant uuid, p_worker uuid, p_sede uuid, p_tipo text, p_minutos int, p_ref text,
                                      p_motivo text, p_actor uuid) returns bigint
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_seq bigint;
  v_prev bytea;
  v_t timestamptz := clock_timestamp();
begin
  perform ledger.bloquear_tenant(p_tenant);
  select a.seq, a.hash into v_seq, v_prev from horario.bolsa_apunte a where a.tenant_id = p_tenant order by a.seq desc limit 1;
  if v_seq is null then
    v_seq := 0;
    v_prev := horario.genesis_bolsa(p_tenant);
  end if;
  v_seq := v_seq + 1;
  insert into horario.bolsa_apunte (tenant_id, seq, registrado_en, worker_ref, sede_id, tipo, minutos, referencia, motivo, actor, prev_hash, hash)
  values (p_tenant, v_seq, v_t, p_worker, p_sede, p_tipo, p_minutos, p_ref, nullif(btrim(p_motivo), ''), p_actor, v_prev,
          horario.hash_bolsa(p_tenant, v_seq, v_prev, v_t, p_worker, p_tipo, p_minutos, p_ref, p_actor));
  return v_seq;
end
$$;

create function horario.saldo_bolsa(p_tenant uuid, p_worker uuid) returns int
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select coalesce(sum(a.minutos), 0)::int from horario.bolsa_apunte a where a.tenant_id = p_tenant and a.worker_ref = p_worker $$;

create function horario.verificar_bolsa(p_tenant uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a horario.bolsa_apunte;
  v_prev bytea := horario.genesis_bolsa(p_tenant);
  v_esperado bigint := 1;
  v_fallos jsonb := '[]';
  n bigint := 0;
begin
  for a in select * from horario.bolsa_apunte x where x.tenant_id = p_tenant order by x.seq loop
    n := n + 1;
    if a.seq <> v_esperado then
      v_fallos := v_fallos || jsonb_build_object('seq', a.seq, 'motivo', 'hueco');
    end if;
    if a.prev_hash <> v_prev then
      v_fallos := v_fallos || jsonb_build_object('seq', a.seq, 'motivo', 'enlace_roto');
    end if;
    if a.hash <> horario.hash_bolsa(a.tenant_id, a.seq, a.prev_hash, a.registrado_en, a.worker_ref, a.tipo, a.minutos, a.referencia, a.actor) then
      v_fallos := v_fallos || jsonb_build_object('seq', a.seq, 'motivo', 'hash_no_coincide');
    end if;
    v_prev := a.hash;
    v_esperado := a.seq + 1;
  end loop;
  return jsonb_build_object('ok', jsonb_array_length(v_fallos) = 0, 'apuntes', n, 'fallos', v_fallos);
end
$$;

-- ---- API ------------------------------------------------------------------------------------

create function api.fijar_contrato(p_worker_ref uuid, p_horas_semana numeric, p_horas_anuales numeric default null,
                                   p_anualizado boolean default false, p_dias_laborables smallint[] default '{0,1,2,3,4}',
                                   p_desde date default current_date, p_fecha_alta date default null, p_motivo text default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_id uuid := gen_random_uuid();
  v_alta date;
begin
  perform app.exigir_modulo('cuadrantes');
  perform core.exigir_admin_mfa(s);
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  select c.fecha_alta into v_alta from horario.contrato_horas c where c.tenant_id = s.tenant and c.worker_ref = p_worker_ref
   order by c.vigente_desde, c.creado_en limit 1;
  insert into horario.contrato_horas (id, tenant_id, worker_ref, sede_id, horas_semana, horas_anuales, anualizado, dias_laborables,
                                      fecha_alta, vigente_desde, motivo, creado_por)
  values (v_id, s.tenant, p_worker_ref, w.sede_id, p_horas_semana, p_horas_anuales, coalesce(p_anualizado, false),
          coalesce(p_dias_laborables, '{0,1,2,3,4}'), coalesce(p_fecha_alta, v_alta, p_desde), p_desde, nullif(btrim(p_motivo), ''), s.actor);
  perform dispositivos.auditar(s.tenant, s.usuario, 'contrato_horas.fijar', 'horario.contrato:' || p_worker_ref, null,
    jsonb_build_object('horas_semana', p_horas_semana, 'horas_anuales', p_horas_anuales, 'anualizado', p_anualizado, 'desde', p_desde));
  return v_id;
end
$$;

create function api.fijar_ajuste(p_horas_dia numeric default 8, p_bolsa_defecto boolean default true,
                                 p_companeros_visibles boolean default false) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform core.exigir_admin_mfa(s);
  insert into horario.ajuste_tenant (tenant_id, horas_dia, bolsa_defecto, companeros_visibles)
  values (s.tenant, p_horas_dia, coalesce(p_bolsa_defecto, true), coalesce(p_companeros_visibles, false))
  on conflict (tenant_id) do update set horas_dia = excluded.horas_dia, bolsa_defecto = excluded.bolsa_defecto,
    companeros_visibles = excluded.companeros_visibles, actualizado_en = now();
  return true;
end
$$;

create function api.fijar_competencias(p_worker_ref uuid, p_puestos uuid[]) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
begin
  perform app.exigir_modulo('cuadrantes');
  perform core.exigir_gestion(s);
  w := l1.trabajador(s, p_worker_ref, true);
  delete from horario.competencia where tenant_id = s.tenant and worker_ref = p_worker_ref;
  insert into horario.competencia (tenant_id, worker_ref, sede_id, puesto_id)
  select s.tenant, p_worker_ref, w.sede_id, p from unnest(coalesce(p_puestos, '{}')) p;
  return true;
end
$$;

create function api.fijar_preferencias(p_worker_ref uuid, p_preferencias jsonb) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
begin
  perform app.exigir_modulo('cuadrantes');
  w := l1.trabajador(s, p_worker_ref, true);
  delete from horario.preferencia_dia where tenant_id = s.tenant and worker_ref = p_worker_ref;
  insert into horario.preferencia_dia (tenant_id, worker_ref, sede_id, dia_semana, tipo)
  select s.tenant, p_worker_ref, w.sede_id, (x ->> 'dia_semana')::int, x ->> 'tipo' from jsonb_array_elements(coalesce(p_preferencias, '[]'::jsonb)) x;
  return true;
end
$$;

create function api.contadores(p_worker_ref uuid, p_fecha date default current_date) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_lunes date := p_fecha - (extract(isodow from p_fecha)::int - 1);
  c horario.contrato_horas;
begin
  if s.rol = 'dispatcher' then
    raise exception 'El dispatcher no consulta contadores' using errcode = '42501';
  end if;
  w := l1.trabajador(s, p_worker_ref, false);
  c := horario.contrato_vigente(s.tenant, p_worker_ref, p_fecha);
  return jsonb_build_object(
    'worker_ref', p_worker_ref,
    'contrato', case when c.id is null then null else jsonb_build_object('horas_semana', c.horas_semana, 'horas_anuales', c.horas_anuales,
                  'anualizado', c.anualizado, 'dias_laborables', c.dias_laborables, 'vigente_desde', c.vigente_desde, 'fecha_alta', c.fecha_alta) end,
    'semana', horario.semana(s.tenant, p_worker_ref, v_lunes),
    'semanas', (select jsonb_agg(horario.semana(s.tenant, p_worker_ref, v_lunes - 7 * i) order by v_lunes - 7 * i) from generate_series(0, 3) i),
    'anual', horario.anual(s.tenant, p_worker_ref, p_fecha),
    'bolsa_min', horario.saldo_bolsa(s.tenant, p_worker_ref));
end
$$;

create function api.contadores_sede(p_sede uuid, p_lunes date) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l4.exigir_sede(s, p_sede);
  if extract(isodow from p_lunes) <> 1 then
    raise exception 'La semana empieza en lunes' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('worker_ref', w.worker_ref, 'nombre', core.nombre_de(w.id),
      'contrato', (select jsonb_build_object('horas_semana', c.horas_semana, 'horas_anuales', c.horas_anuales, 'anualizado', c.anualizado,
                           'dias_laborables', c.dias_laborables, 'vigente_desde', c.vigente_desde)
                     from horario.contrato_vigente(s.tenant, w.worker_ref, p_lunes) c where c.id is not null),
      'semana', horario.semana(s.tenant, w.worker_ref, p_lunes),
      'anual', horario.anual(s.tenant, w.worker_ref, p_lunes),
      'bolsa_min', horario.saldo_bolsa(s.tenant, w.worker_ref)) order by w.creado_en, w.id)
      from core.trabajador w where w.tenant_id = s.tenant and w.sede_id = p_sede and w.estado <> 'baja'), '[]'::jsonb);
end
$$;

-- Cierra una semana ya terminada para las personas con contrato no anualizado: el exceso o el defecto sobre
-- su jornada pactada pasa a la bolsa. Se puede repetir sin duplicar apuntes.
create function api.cerrar_semana_horas(p_sede uuid, p_lunes date) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  c horario.contrato_horas;
  v_sem jsonb;
  v_dif int;
  v_ref text := 'semana:' || p_lunes;
  v_apuntados int := 0;
  v_omitidos int := 0;
  v_defecto boolean;
begin
  perform app.exigir_modulo('cuadrantes');
  perform l4.exigir_sede(s, p_sede);
  if extract(isodow from p_lunes) <> 1 then
    raise exception 'La semana empieza en lunes' using errcode = '22023';
  end if;
  v_defecto := coalesce((select a.bolsa_defecto from horario.ajuste_tenant a where a.tenant_id = s.tenant), true);
  for w in select * from core.trabajador x where x.tenant_id = s.tenant and x.sede_id = p_sede and x.estado <> 'baja' loop
    c := horario.contrato_vigente(s.tenant, w.worker_ref, p_lunes);
    v_sem := horario.semana(s.tenant, w.worker_ref, p_lunes);
    if c.id is null or c.anualizado or not (v_sem ->> 'terminada')::boolean
       or exists (select 1 from horario.bolsa_apunte b where b.tenant_id = s.tenant and b.worker_ref = w.worker_ref and b.referencia = v_ref) then
      v_omitidos := v_omitidos + 1;
      continue;
    end if;
    v_dif := (v_sem ->> 'desfase_fichado_min')::int;
    if v_dif = 0 or (v_dif < 0 and not v_defecto) then
      v_omitidos := v_omitidos + 1;
      continue;
    end if;
    perform horario.apuntar_bolsa(s.tenant, w.worker_ref, w.sede_id, case when v_dif > 0 then 'exceso' else 'defecto' end, v_dif, v_ref, null, s.actor);
    v_apuntados := v_apuntados + 1;
  end loop;
  return jsonb_build_object('apuntados', v_apuntados, 'omitidos', v_omitidos, 'semana', p_lunes);
end
$$;

create function api.compensar_bolsa(p_worker_ref uuid, p_tipo text, p_minutos int, p_motivo text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_saldo int;
begin
  perform app.exigir_modulo('cuadrantes');
  perform core.exigir_admin_mfa(s);
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  if p_tipo not in ('tiempo', 'nomina') or p_minutos is null or p_minutos <= 0 then
    raise exception 'Compensación mal formada' using errcode = '22023';
  end if;
  v_saldo := horario.saldo_bolsa(s.tenant, p_worker_ref);
  if v_saldo < p_minutos then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'saldo_insuficiente', 'saldo_min', v_saldo);
  end if;
  perform horario.apuntar_bolsa(s.tenant, p_worker_ref, w.sede_id, 'compensacion_' || case p_tipo when 'tiempo' then 'tiempo' else 'nomina' end,
                                -p_minutos, null, p_motivo, s.actor);
  return jsonb_build_object('estado', 'compensado', 'saldo_min', v_saldo - p_minutos);
end
$$;

create function api.ajustar_bolsa(p_worker_ref uuid, p_minutos int, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
begin
  perform app.exigir_modulo('cuadrantes');
  perform core.exigir_admin_mfa(s);
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  if p_minutos is null or p_minutos = 0 or abs(p_minutos) > 24 * 60 * 30 or coalesce(btrim(p_motivo), '') = '' then
    raise exception 'El ajuste necesita minutos y motivo' using errcode = '22023';
  end if;
  perform horario.apuntar_bolsa(s.tenant, p_worker_ref, w.sede_id, 'ajuste', p_minutos, null, p_motivo, s.actor);
  return jsonb_build_object('estado', 'ajustado', 'saldo_min', horario.saldo_bolsa(s.tenant, p_worker_ref));
end
$$;

create function api.verificar_bolsa() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform core.exigir_admin_mfa(s);
  return horario.verificar_bolsa(s.tenant);
end
$$;

create view api.contratos with (security_invoker = true) as
  select id, worker_ref, sede_id, horas_semana, horas_anuales, anualizado, dias_laborables, fecha_alta, vigente_desde, motivo, creado_en
    from horario.contrato_horas;
create view api.bolsa_apuntes with (security_invoker = true) as
  select seq, registrado_en, worker_ref, sede_id, tipo, minutos, referencia, motivo from horario.bolsa_apunte;
create view api.ajuste_horas with (security_invoker = true) as
  select horas_dia, bolsa_defecto, companeros_visibles from horario.ajuste_tenant;
create view api.competencias with (security_invoker = true) as
  select worker_ref, sede_id, puesto_id from horario.competencia;
create view api.preferencias_dia with (security_invoker = true) as
  select worker_ref, sede_id, dia_semana, tipo from horario.preferencia_dia;

-- ---------------------------------------------------------------------------------------------
-- 10. Ausencias completas: tipos, medio día, horas, repetición, devengo, saldos y festivos
-- ---------------------------------------------------------------------------------------------

-- Catálogo estándar de tipos (categorías neutras, sin diagnóstico). Cada cliente parte de él y lo edita.
create function horario.sembrar_tipos(p_tenant uuid) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  n int;
begin
  insert into horario.tipo_ausencia (tenant_id, codigo, nombre, categoria_base, clase, saldo_bucket, retribuida, permite_medio_dia,
                                     permite_horas, requiere_adjunto, categoria_exportacion, color, orden)
  select p_tenant, v.* from (values
    ('vacaciones', 'Vacaciones', 'vacaciones', 'solicitada', 'vacaciones', true, true, false, false, 'vacaciones', '#2F8F5B', 10),
    ('asuntos_propios', 'Asuntos propios', 'asuntos_propios', 'solicitada', 'asuntos_propios', true, true, true, false, 'permiso_retribuido', '#C27C14', 20),
    ('permiso_retribuido', 'Permiso retribuido', 'permiso_retribuido', 'solicitada', 'permiso_retribuido', true, true, true, false, 'permiso_retribuido', '#2455B8', 30),
    ('matrimonio', 'Matrimonio o pareja de hecho', 'permiso_retribuido', 'solicitada', null, true, false, false, true, 'permiso_retribuido', '#2455B8', 40),
    ('fallecimiento_familiar', 'Fallecimiento de un familiar', 'permiso_retribuido', 'solicitada', null, true, false, false, true, 'permiso_retribuido', '#2455B8', 50),
    ('familiar_grave', 'Hospitalización o cuidado de un familiar', 'permiso_retribuido', 'solicitada', null, true, true, true, true, 'permiso_retribuido', '#2455B8', 60),
    ('traslado_domicilio', 'Traslado de domicilio', 'permiso_retribuido', 'solicitada', null, true, false, false, false, 'permiso_retribuido', '#2455B8', 70),
    ('consulta_medica', 'Consulta médica', 'permiso_retribuido', 'solicitada', null, true, false, true, true, 'permiso_retribuido', '#7A5AA6', 80),
    ('deber_inexcusable', 'Deber inexcusable de carácter público', 'permiso_retribuido', 'solicitada', null, true, true, true, true, 'permiso_retribuido', '#2455B8', 90),
    ('lactancia', 'Lactancia', 'permiso_retribuido', 'solicitada', null, true, false, true, false, 'permiso_retribuido', '#7A5AA6', 100),
    ('formacion', 'Formación', 'permiso_retribuido', 'solicitada', null, true, true, true, false, 'formacion', '#0B7A6F', 110),
    ('permiso_no_retribuido', 'Permiso no retribuido', 'ausencia_justificada', 'solicitada', null, false, true, true, false, 'ausencia_no_retribuida', '#6B7280', 120),
    ('ausencia_justificada', 'Ausencia justificada', 'ausencia_justificada', 'registrada', null, true, false, false, true, 'ausencia', '#6B7280', 130),
    ('baja', 'Baja', 'baja', 'registrada', null, true, false, false, true, 'baja', '#B42318', 140),
    ('no_disponible', 'No disponible', 'no_disponible', 'indisponibilidad', null, true, true, true, false, 'no_disponible', '#9A6B00', 150)
  ) as v (codigo, nombre, categoria_base, clase, saldo_bucket, retribuida, permite_medio_dia, permite_horas, requiere_adjunto,
          categoria_exportacion, color, orden)
  on conflict (tenant_id, codigo) do nothing;
  get diagnostics n = row_count;
  return n;
end
$$;

-- Dos franjas del mismo día chocan si alguna es el día entero, si son la misma mañana o tarde, o si las horas se cruzan.
-- Una franja por horas frente a mañana o tarde se trata como choque: no se sabe a qué hora cae la mitad del día.
create function horario.franjas_chocan(f1 text, d1 time, h1 time, f2 text, d2 time, h2 time) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select case
    when f1 = 'dia_completo' or f2 = 'dia_completo' then true
    when f1 = 'horas' and f2 = 'horas' then d1 < h2 and d2 < h1
    when f1 = f2 then true
    when f1 = 'horas' or f2 = 'horas' then true
    else false end
$$;

create function api.sembrar_tipos_ausencia() returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('ausencias');
  perform core.exigir_admin_mfa(s);
  return horario.sembrar_tipos(s.tenant);
end
$$;

-- Tipos activos del cliente. Si el cliente aún no tiene ninguno, parte del catálogo estándar.
create function api.tipos_ausencia_activos() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if s.rol = 'dispatcher' then
    raise exception 'El dispatcher no consulta ausencias' using errcode = '42501';
  end if;
  if not exists (select 1 from horario.tipo_ausencia t where t.tenant_id = s.tenant) then
    perform horario.sembrar_tipos(s.tenant);
  end if;
  return coalesce((select jsonb_agg(to_jsonb(t) - 'tenant_id' - 'creado_en' order by t.orden, t.nombre)
                     from horario.tipo_ausencia t where t.tenant_id = s.tenant and t.activo), '[]'::jsonb);
end
$$;

create function api.guardar_tipo_ausencia(p_id uuid, p_codigo text, p_nombre text, p_categoria_base text, p_clase text,
                                          p_saldo_bucket text default null, p_retribuida boolean default true,
                                          p_medio_dia boolean default false, p_horas boolean default false,
                                          p_requiere_adjunto boolean default false, p_exportacion text default 'ausencia',
                                          p_color text default '#7A5AA6', p_orden smallint default 100,
                                          p_activo boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  perform app.exigir_modulo('ausencias');
  perform core.exigir_admin_mfa(s);
  if p_id is null then
    insert into horario.tipo_ausencia (id, tenant_id, codigo, nombre, categoria_base, clase, saldo_bucket, retribuida, permite_medio_dia,
                                       permite_horas, requiere_adjunto, categoria_exportacion, color, orden, activo)
    values (v_id, s.tenant, lower(btrim(p_codigo)), btrim(p_nombre), p_categoria_base, p_clase, nullif(btrim(p_saldo_bucket), ''),
            coalesce(p_retribuida, true), coalesce(p_medio_dia, false), coalesce(p_horas, false), coalesce(p_requiere_adjunto, false),
            coalesce(p_exportacion, 'ausencia'), upper(coalesce(p_color, '#7A5AA6')), coalesce(p_orden, 100), coalesce(p_activo, true));
  else
    -- El código identifica al tipo en lo ya solicitado: no cambia.
    update horario.tipo_ausencia set nombre = btrim(p_nombre), categoria_base = p_categoria_base, clase = p_clase,
           saldo_bucket = nullif(btrim(p_saldo_bucket), ''), retribuida = coalesce(p_retribuida, true),
           permite_medio_dia = coalesce(p_medio_dia, false), permite_horas = coalesce(p_horas, false),
           requiere_adjunto = coalesce(p_requiere_adjunto, false), categoria_exportacion = coalesce(p_exportacion, 'ausencia'),
           color = upper(coalesce(p_color, color)), orden = coalesce(p_orden, 100), activo = coalesce(p_activo, true)
     where tenant_id = s.tenant and id = p_id;
    if not found then
      raise exception 'El tipo de ausencia no existe en el cliente' using errcode = '42501';
    end if;
  end if;
  perform dispositivos.auditar(s.tenant, s.usuario, 'tipo_ausencia.guardar', 'horario.tipo_ausencia:' || v_id, null,
    jsonb_build_object('codigo', p_codigo, 'clase', p_clase, 'saldo_bucket', p_saldo_bucket));
  return v_id;
end
$$;

-- Solicitud de ausencia por tipo, con medio día, horas y repetición semanal. Cada ocurrencia es una ausencia
-- propia que se decide por separado (o toda la serie con api.decidir_serie_ausencia).
create function api.solicitar_ausencia_tipo(p_worker_ref uuid, p_tipo uuid, p_desde date, p_hasta date, p_franja text default 'dia_completo',
                                            p_hora_desde time default null, p_hora_hasta time default null,
                                            p_repeticion jsonb default null, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  t horario.tipo_ausencia;
  v_horas numeric;
  v_hdia numeric;
  v_rep uuid := null;
  v_ocurrencias date[][] := '{}';
  v_ini date;
  v_fin date;
  v_dias numeric;
  v_id uuid;
  v_ids uuid[] := '{}';
  v_omitidos jsonb := '[]';
  v_avisos jsonb := '[]';
  v_cada int;
  v_veces int;
  v_limite date;
  v_dow int[];
  d date;
  v_lunes date;
  v_n int := 0;
  i int;
  v_bucket text;
begin
  perform app.exigir_modulo('ausencias');
  w := l1.trabajador(s, p_worker_ref, true);
  select * into t from horario.tipo_ausencia x where x.tenant_id = s.tenant and x.id = p_tipo and x.activo;
  if not found then
    raise exception 'El tipo de ausencia no existe en el cliente o está archivado' using errcode = '42501';
  end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta > p_desde + 366 then
    raise exception 'Ausencia mal formada' using errcode = '22023';
  end if;
  if t.clase = 'registrada' and s.rol <> 'admin_tenant' then
    raise exception 'Solo el administrador registra bajas y ausencias justificadas' using errcode = '42501';
  end if;
  if t.clase in ('solicitada', 'indisponibilidad') and s.rol not in ('operario', 'admin_tenant') and w.user_id is distinct from s.usuario then
    raise exception 'La pide la propia persona o el administrador' using errcode = '42501';
  end if;
  if p_franja not in ('dia_completo', 'manana', 'tarde', 'horas') then
    raise exception 'Franja no válida' using errcode = '22023';
  end if;
  if p_franja in ('manana', 'tarde') and not t.permite_medio_dia then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'tipo_sin_medio_dia');
  end if;
  if p_franja = 'horas' and not t.permite_horas then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'tipo_sin_horas');
  end if;
  if p_franja <> 'dia_completo' and p_desde <> p_hasta then
    raise exception 'Una ausencia de medio día o por horas es de un solo día' using errcode = '22023';
  end if;
  v_hdia := horario.horas_dia(s.tenant, p_worker_ref, p_desde);
  if p_franja = 'horas' then
    if p_hora_desde is null or p_hora_hasta is null or p_hora_hasta <= p_hora_desde then
      raise exception 'Las horas de la ausencia no son válidas' using errcode = '22023';
    end if;
    v_horas := round(extract(epoch from p_hora_hasta - p_hora_desde) / 3600, 2);
    if v_horas > v_hdia then
      raise exception 'Una ausencia por horas no supera la jornada del día (% h)', v_hdia using errcode = '22023';
    end if;
  end if;
  if p_desde < current_date and s.rol <> 'admin_tenant' then
    return l1.rechazo(s.tenant, 'ausencia_fecha_pasada', jsonb_build_object('worker_ref', p_worker_ref, 'desde', p_desde),
                      s.actor, 'fecha_pasada_requiere_administrador');
  end if;

  -- Ocurrencias: una sola, o la serie semanal.
  if p_repeticion is null then
    v_ocurrencias := array[array[p_desde, p_hasta]];
  else
    if p_desde <> p_hasta then
      raise exception 'La repetición parte de un solo día' using errcode = '22023';
    end if;
    v_cada := coalesce((p_repeticion ->> 'cada')::int, 1);
    v_veces := (p_repeticion ->> 'veces')::int;
    v_limite := coalesce((p_repeticion ->> 'hasta')::date, p_desde + 366);
    v_dow := coalesce(array(select jsonb_array_elements_text(p_repeticion -> 'dias')::int), '{}');
    if cardinality(v_dow) = 0 then
      v_dow := array[extract(isodow from p_desde)::int - 1];
    end if;
    if v_cada not between 1 and 8 or v_limite > p_desde + 366 or (v_veces is not null and v_veces not between 1 and 60) then
      raise exception 'Repetición no válida' using errcode = '22023';
    end if;
    v_lunes := p_desde - (extract(isodow from p_desde)::int - 1);
    for d in select g::date from generate_series(p_desde::timestamp, v_limite::timestamp, interval '1 day') g loop
      exit when v_veces is not null and v_n >= v_veces;
      exit when v_n >= 60;
      if (extract(isodow from d)::int - 1) = any (v_dow) and (((d - (extract(isodow from d)::int - 1)) - v_lunes) / 7) % v_cada = 0 then
        v_ocurrencias := v_ocurrencias || array[array[d, d]];
        v_n := v_n + 1;
      end if;
    end loop;
    v_rep := gen_random_uuid();
  end if;

  v_bucket := t.saldo_bucket;
  for i in 1 .. coalesce(array_length(v_ocurrencias, 1), 0) loop
    v_ini := v_ocurrencias[i][1];
    v_fin := v_ocurrencias[i][2];
    begin
      perform horario.exigir_abierto(s.tenant, w.sede_id, v_ini);
      perform horario.exigir_abierto(s.tenant, w.sede_id, v_fin);
    exception when others then
      v_omitidos := v_omitidos || jsonb_build_object('desde', v_ini, 'motivo', 'periodo_cerrado');
      continue;
    end;
    if exists (
         select 1 from l4.ausencia a left join horario.ausencia_extra x on x.tenant_id = a.tenant_id and x.ausencia_id = a.id
          where a.tenant_id = s.tenant and a.worker_ref = p_worker_ref and a.desde <= v_fin and a.hasta >= v_ini
            and a.clase <> 'indisponibilidad' and t.clase <> 'indisponibilidad'
            and not exists (select 1 from l4.ausencia_estado e where e.ausencia_id = a.id and e.estado in ('cancelada', 'rechazada'))
            and (a.desde <> a.hasta or v_ini <> v_fin or a.desde <> v_ini
                 or horario.franjas_chocan(coalesce(x.franja, 'dia_completo'), x.hora_desde, x.hora_hasta, p_franja, p_hora_desde, p_hora_hasta))) then
      v_omitidos := v_omitidos || jsonb_build_object('desde', v_ini, 'motivo', 'solapa_ausencia');
      continue;
    end if;
    v_dias := case t.clase when 'solicitada' then
                case p_franja when 'dia_completo' then horario.dias_computables(s.tenant, p_worker_ref, v_ini, v_fin)
                              when 'horas' then greatest(0.01, round(v_horas / v_hdia, 2))
                              else 0.5 end
              else 0 end;
    if t.clase = 'solicitada' and v_dias <= 0 then
      v_omitidos := v_omitidos || jsonb_build_object('desde', v_ini, 'motivo', 'sin_dias_laborables');
      continue;
    end if;
    v_id := gen_random_uuid();
    insert into l4.ausencia (id, tenant_id, worker_ref, sede_id, clase, categoria, desde, hasta, dias, creada_por)
    values (v_id, s.tenant, p_worker_ref, w.sede_id, t.clase, t.categoria_base, v_ini, v_fin, v_dias, s.actor);
    insert into horario.ausencia_extra (tenant_id, ausencia_id, worker_ref, sede_id, tipo_id, tipo_codigo, saldo_bucket, franja,
                                        hora_desde, hora_hasta, horas, repeticion_id, nota)
    values (s.tenant, v_id, p_worker_ref, w.sede_id, t.id, t.codigo, v_bucket, p_franja,
            case when p_franja = 'horas' then p_hora_desde end, case when p_franja = 'horas' then p_hora_hasta end,
            case when p_franja = 'horas' then v_horas end, v_rep, nullif(btrim(p_nota), ''));
    if t.clase <> 'solicitada' then
      insert into l4.ausencia_estado (tenant_id, ausencia_id, sede_id, worker_ref, estado, por)
      values (s.tenant, v_id, w.sede_id, p_worker_ref, 'declarada', s.actor);
      perform l4.apuntar(s.tenant, p_worker_ref, w.sede_id, case t.clase when 'indisponibilidad' then 'indisponibilidad' else 'registro' end,
                         t.categoria_base, 0, v_id, s.actor);
    end if;
    v_avisos := v_avisos || l4.choques(s.tenant, v_id);
    v_ids := v_ids || v_id;
  end loop;
  if cardinality(v_ids) = 0 then
    return jsonb_build_object('estado', 'rechazado', 'motivo', coalesce(v_omitidos -> 0 ->> 'motivo', 'sin_ocurrencias'), 'omitidos', v_omitidos);
  end if;
  return jsonb_build_object('estado', case when t.clase = 'solicitada' then 'solicitada' else 'declarada' end,
    'ids', to_jsonb(v_ids), 'id', v_ids[1], 'repeticion_id', v_rep, 'omitidos', v_omitidos, 'avisos', v_avisos,
    'requiere_adjunto', t.requiere_adjunto,
    'saldo', case when t.clase = 'solicitada' and v_bucket is not null then l4.saldo(s.tenant, p_worker_ref, v_bucket) end);
end
$$;

-- Decisión de una ausencia. Las que nacieron por tipo descuentan del saldo de su tipo (o de ninguno); las anteriores
-- siguen el camino de l4.decidir_ausencia.
create or replace function api.decidir_ausencia(p_id uuid, p_decision text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a l4.ausencia;
  x horario.ausencia_extra;
  w core.trabajador;
  v_estado text;
  v_saldo numeric;
  v_avisos jsonb := '[]';
begin
  select * into a from l4.ausencia y where y.tenant_id = s.tenant and y.id = p_id;
  if not found then
    raise exception 'La ausencia no existe en el cliente' using errcode = '42501';
  end if;
  select * into x from horario.ausencia_extra y where y.tenant_id = s.tenant and y.ausencia_id = p_id;
  if not found then
    return l4.decidir_ausencia(p_id, p_decision);
  end if;
  perform app.exigir_modulo('ausencias');
  if p_decision is null or p_decision not in ('aprobada', 'rechazada', 'cancelada') then
    raise exception 'Decisión mal formada' using errcode = '22023';
  end if;
  perform horario.exigir_abierto(s.tenant, a.sede_id, a.desde);
  perform horario.exigir_abierto(s.tenant, a.sede_id, a.hasta);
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
    if p_decision = 'aprobada' and x.saldo_bucket is not null then
      perform ledger.bloquear_tenant(s.tenant);
      v_saldo := l4.saldo(s.tenant, a.worker_ref, x.saldo_bucket);
      if v_saldo < a.dias then
        return jsonb_build_object('estado', 'rechazado', 'motivo', 'saldo_insuficiente', 'saldo', v_saldo);
      end if;
      perform l4.apuntar(s.tenant, a.worker_ref, a.sede_id, 'reserva', x.saldo_bucket, -a.dias, a.id, s.actor);
    end if;
  else
    w := l1.trabajador(s, a.worker_ref, true);
    if v_estado in ('rechazada', 'cancelada') then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'ya_cerrada');
    end if;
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
    if x.saldo_bucket is not null then
      perform l4.apuntar(s.tenant, a.worker_ref, a.sede_id, 'reversion', x.saldo_bucket,
                         case when v_estado = 'aprobada' and a.clase = 'solicitada' then a.dias else 0 end, a.id, s.actor);
    else
      perform l4.apuntar(s.tenant, a.worker_ref, a.sede_id, 'reversion', a.categoria, 0, a.id, s.actor);
    end if;
  end if;
  insert into l4.ausencia_estado (tenant_id, ausencia_id, sede_id, worker_ref, estado, por)
  values (s.tenant, a.id, a.sede_id, a.worker_ref, p_decision, s.actor);
  if p_decision = 'aprobada' then
    v_avisos := l4.choques(s.tenant, a.id);
  end if;
  perform dispositivos.auditar(s.tenant, s.usuario, 'ausencia.' || p_decision, 'l4.ausencia:' || a.id, null,
    jsonb_build_object('clase', a.clase, 'tipo', x.tipo_codigo, 'dias', a.dias));
  return jsonb_build_object('estado', p_decision, 'saldo', case when x.saldo_bucket is not null then l4.saldo(s.tenant, a.worker_ref, x.saldo_bucket) end,
                            'avisos', v_avisos);
end
$$;

create function api.decidir_serie_ausencia(p_repeticion uuid, p_decision text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r record;
  v_res jsonb := '[]';
begin
  perform app.exigir_modulo('ausencias');
  for r in select x.ausencia_id from horario.ausencia_extra x join l4.ausencia a on a.tenant_id = x.tenant_id and a.id = x.ausencia_id
            where x.tenant_id = s.tenant and x.repeticion_id = p_repeticion
              and not exists (select 1 from l4.ausencia_estado e where e.ausencia_id = a.id and e.estado in ('cancelada', 'rechazada', 'aprobada'))
            order by a.desde loop
    v_res := v_res || jsonb_build_object('id', r.ausencia_id, 'resultado', api.decidir_ausencia(r.ausencia_id, p_decision));
  end loop;
  return v_res;
end
$$;

-- ---- Devengo, saldos y festivos --------------------------------------------------------------

create function api.guardar_plan_devengo(p_id uuid, p_nombre text, p_bucket text, p_sede uuid, p_dias_anuales numeric,
                                         p_frecuencia text default 'mensual', p_tope numeric default null,
                                         p_arrastre_max numeric default null, p_caducidad_mes smallint default null,
                                         p_tramos jsonb default '[]', p_activo boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  perform app.exigir_modulo('ausencias');
  perform core.exigir_admin_mfa(s);
  if p_sede is not null and not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_tramos, '[]')) <> 'array' then
    raise exception 'Los tramos de antigüedad deben ser una lista' using errcode = '22023';
  end if;
  if p_id is null then
    insert into horario.plan_devengo (id, tenant_id, nombre, saldo_bucket, sede_id, dias_anuales, frecuencia, tope, arrastre_max,
                                      caducidad_arrastre_mes, tramos_antiguedad, activo)
    values (v_id, s.tenant, btrim(p_nombre), p_bucket, p_sede, p_dias_anuales, coalesce(p_frecuencia, 'mensual'), p_tope, p_arrastre_max,
            p_caducidad_mes, coalesce(p_tramos, '[]'), coalesce(p_activo, true));
  else
    update horario.plan_devengo set nombre = btrim(p_nombre), saldo_bucket = p_bucket, sede_id = p_sede, dias_anuales = p_dias_anuales,
           frecuencia = coalesce(p_frecuencia, 'mensual'), tope = p_tope, arrastre_max = p_arrastre_max, caducidad_arrastre_mes = p_caducidad_mes,
           tramos_antiguedad = coalesce(p_tramos, '[]'), activo = coalesce(p_activo, true)
     where tenant_id = s.tenant and id = p_id;
    if not found then
      raise exception 'El plan no existe en el cliente' using errcode = '42501';
    end if;
  end if;
  return v_id;
end
$$;

-- Devengo del periodo de una fecha (el mes, o el año si el plan es anual). Idempotente: un periodo ya devengado
-- no se repite. El tope recorta lo que haga falta para no pasar del máximo.
create function api.devengar_periodo(p_fecha date default current_date) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  pl horario.plan_devengo;
  w core.trabajador;
  c horario.contrato_horas;
  v_mes_fin date := (date_trunc('month', p_fecha) + interval '1 month - 1 day')::date;
  v_periodo text;
  v_alta date;
  v_anios int;
  v_anual numeric;
  v_dias numeric;
  v_saldo numeric;
  v_apuntados int := 0;
  v_omitidos int := 0;
  tr jsonb;
begin
  perform app.exigir_modulo('ausencias');
  perform core.exigir_admin_mfa(s);
  for pl in select * from horario.plan_devengo x where x.tenant_id = s.tenant and x.activo order by x.nombre loop
    v_periodo := case pl.frecuencia when 'mensual' then to_char(p_fecha, 'YYYY-MM') else to_char(p_fecha, 'YYYY') end;
    for w in select * from core.trabajador x where x.tenant_id = s.tenant and x.estado <> 'baja' and (pl.sede_id is null or x.sede_id = pl.sede_id) loop
      c := horario.contrato_vigente(s.tenant, w.worker_ref, v_mes_fin);
      v_alta := coalesce(c.fecha_alta, w.creado_en::date);
      if v_alta > v_mes_fin or exists (select 1 from horario.devengo_registro r where r.tenant_id = s.tenant and r.plan_id = pl.id
                                         and r.worker_ref = w.worker_ref and r.periodo = v_periodo) then
        v_omitidos := v_omitidos + 1;
        continue;
      end if;
      v_anios := extract(year from age(v_mes_fin, v_alta))::int;
      v_anual := pl.dias_anuales;
      for tr in select x from jsonb_array_elements(pl.tramos_antiguedad) x order by (x ->> 'desde_anios')::int loop
        if v_anios >= (tr ->> 'desde_anios')::int then
          v_anual := (tr ->> 'dias_anuales')::numeric;
        end if;
      end loop;
      v_dias := case pl.frecuencia when 'mensual' then round(v_anual / 12, 2) else v_anual end;
      if pl.tope is not null then
        v_saldo := l4.saldo(s.tenant, w.worker_ref, pl.saldo_bucket);
        v_dias := greatest(0, least(v_dias, pl.tope - v_saldo));
      end if;
      insert into horario.devengo_registro (tenant_id, plan_id, worker_ref, sede_id, periodo, dias)
      values (s.tenant, pl.id, w.worker_ref, w.sede_id, v_periodo, v_dias);
      if v_dias > 0 then
        perform l4.apuntar(s.tenant, w.worker_ref, w.sede_id, 'devengo', pl.saldo_bucket, v_dias, null, s.actor);
        v_apuntados := v_apuntados + 1;
      end if;
    end loop;
  end loop;
  return jsonb_build_object('periodo', to_char(p_fecha, 'YYYY-MM'), 'apuntados', v_apuntados, 'omitidos', v_omitidos);
end
$$;

-- Fin de año: lo que pasa de arrastre_max caduca y el resto queda registrado como arrastre del año siguiente.
create function api.cerrar_anio_saldos(p_anio int) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  pl horario.plan_devengo;
  w core.trabajador;
  v_saldo numeric;
  v_arr numeric;
  v_cad numeric;
  v_n int := 0;
begin
  perform app.exigir_modulo('ausencias');
  perform core.exigir_admin_mfa(s);
  for pl in select * from horario.plan_devengo x where x.tenant_id = s.tenant and x.activo loop
    for w in select * from core.trabajador x where x.tenant_id = s.tenant and x.estado <> 'baja' and (pl.sede_id is null or x.sede_id = pl.sede_id) loop
      if exists (select 1 from horario.arrastre r where r.tenant_id = s.tenant and r.plan_id = pl.id and r.worker_ref = w.worker_ref and r.anio = p_anio + 1) then
        continue;
      end if;
      v_saldo := l4.saldo(s.tenant, w.worker_ref, pl.saldo_bucket);
      v_arr := greatest(0, least(v_saldo, coalesce(pl.arrastre_max, v_saldo)));
      v_cad := greatest(0, v_saldo) - v_arr;
      if v_cad > 0 then
        perform l4.apuntar(s.tenant, w.worker_ref, w.sede_id, 'ajuste', pl.saldo_bucket, -v_cad, null, s.actor);
      end if;
      insert into horario.arrastre (tenant_id, plan_id, worker_ref, sede_id, anio, dias) values (s.tenant, pl.id, w.worker_ref, w.sede_id, p_anio + 1, v_arr);
      v_n := v_n + 1;
    end loop;
  end loop;
  return jsonb_build_object('anio', p_anio, 'personas', v_n);
end
$$;

-- Caduca el arrastre cuyo plazo ya pasó (mes de caducidad del plan en el año del arrastre).
create function api.caducar_arrastres(p_fecha date default current_date) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r record;
  v_saldo numeric;
  v_quitar numeric;
  v_n int := 0;
begin
  perform app.exigir_modulo('ausencias');
  perform core.exigir_admin_mfa(s);
  for r in select ar.*, pl.saldo_bucket from horario.arrastre ar join horario.plan_devengo pl on pl.tenant_id = ar.tenant_id and pl.id = ar.plan_id
            where ar.tenant_id = s.tenant and ar.caducado_en is null and ar.dias > 0 and pl.caducidad_arrastre_mes is not null
              and p_fecha > (make_date(ar.anio, pl.caducidad_arrastre_mes, 1) + interval '1 month - 1 day')::date loop
    v_saldo := l4.saldo(s.tenant, r.worker_ref, r.saldo_bucket);
    v_quitar := greatest(0, least(v_saldo, r.dias));
    if v_quitar > 0 then
      perform l4.apuntar(s.tenant, r.worker_ref, r.sede_id, 'ajuste', r.saldo_bucket, -v_quitar, null, s.actor);
    end if;
    update horario.arrastre set caducado_en = now() where tenant_id = r.tenant_id and plan_id = r.plan_id and worker_ref = r.worker_ref and anio = r.anio;
    v_n := v_n + 1;
  end loop;
  return jsonb_build_object('caducados', v_n);
end
$$;

-- Saldos de una persona por cubo, estilo jorani: acreditado, tomado, planificado (aprobado y futuro), pendiente y saldo.
create function horario.saldos_trabajador(p_tenant uuid, p_worker uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  with cubos as (
    select a.categoria as bucket from l4.ausencia_apunte a where a.tenant_id = p_tenant and a.worker_ref = p_worker
       and a.tipo in ('devengo', 'ajuste', 'reserva', 'reversion') group by 1
    union
    select t.saldo_bucket from horario.tipo_ausencia t where t.tenant_id = p_tenant and t.saldo_bucket is not null and t.activo
  ), aus as (
    select coalesce(x.saldo_bucket, a.categoria) bucket, a.dias, a.desde,
           (select e.estado from l4.ausencia_estado e where e.ausencia_id = a.id order by e.id desc limit 1) estado
      from l4.ausencia a left join horario.ausencia_extra x on x.tenant_id = a.tenant_id and x.ausencia_id = a.id
     where a.tenant_id = p_tenant and a.worker_ref = p_worker and a.clase = 'solicitada' and (x.ausencia_id is null or x.saldo_bucket is not null)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'bucket', c.bucket,
    'nombre', coalesce((select t.nombre from horario.tipo_ausencia t where t.tenant_id = p_tenant and t.codigo = c.bucket), c.bucket),
    'acreditado', coalesce((select sum(a.cantidad) from l4.ausencia_apunte a where a.tenant_id = p_tenant and a.worker_ref = p_worker
                              and a.categoria = c.bucket and a.tipo in ('devengo', 'ajuste') and a.cantidad > 0), 0),
    'ajustes_negativos', coalesce((select -sum(a.cantidad) from l4.ausencia_apunte a where a.tenant_id = p_tenant and a.worker_ref = p_worker
                              and a.categoria = c.bucket and a.tipo in ('devengo', 'ajuste') and a.cantidad < 0), 0),
    'tomado', coalesce((select sum(u.dias) from aus u where u.bucket = c.bucket and u.estado = 'aprobada' and u.desde <= current_date), 0),
    'planificado', coalesce((select sum(u.dias) from aus u where u.bucket = c.bucket and u.estado = 'aprobada' and u.desde > current_date), 0),
    'pendiente', coalesce((select sum(u.dias) from aus u where u.bucket = c.bucket and u.estado is null), 0),
    'saldo', l4.saldo(p_tenant, p_worker, c.bucket)) order by c.bucket), '[]'::jsonb)
    from cubos c
$$;

create function api.saldos(p_worker_ref uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if s.rol = 'dispatcher' then
    raise exception 'El dispatcher no consulta ausencias' using errcode = '42501';
  end if;
  perform l1.trabajador(s, p_worker_ref, false);
  return horario.saldos_trabajador(s.tenant, p_worker_ref);
end
$$;

create function api.saldos_sede(p_sede uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l4.exigir_sede(s, p_sede);
  return coalesce((select jsonb_agg(jsonb_build_object('worker_ref', w.worker_ref, 'nombre', core.nombre_de(w.id),
            'saldos', horario.saldos_trabajador(s.tenant, w.worker_ref)) order by w.creado_en, w.id)
            from core.trabajador w where w.tenant_id = s.tenant and w.sede_id = p_sede and w.estado <> 'baja'), '[]'::jsonb);
end
$$;

create function api.ajustar_saldo(p_worker_ref uuid, p_bucket text, p_dias numeric, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
begin
  perform app.exigir_modulo('ausencias');
  perform core.exigir_admin_mfa(s);
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  if p_dias is null or p_dias = 0 or abs(p_dias) > 366 or coalesce(btrim(p_motivo), '') = '' or p_bucket !~ '^[a-z][a-z0-9_]{1,39}$' then
    raise exception 'El ajuste necesita cubo, días y motivo' using errcode = '22023';
  end if;
  perform l4.apuntar(s.tenant, p_worker_ref, w.sede_id, case when p_dias > 0 then 'devengo' else 'ajuste' end, p_bucket, p_dias, null, s.actor);
  perform dispositivos.auditar(s.tenant, s.usuario, 'ausencia.ajustar_saldo', 'l4.saldo:' || p_worker_ref, null,
    jsonb_build_object('bucket', p_bucket, 'dias', p_dias, 'motivo', p_motivo));
  return jsonb_build_object('estado', 'ajustado', 'saldo', l4.saldo(s.tenant, p_worker_ref, p_bucket));
end
$$;

create function api.guardar_festivo(p_id uuid, p_sede uuid, p_fecha date, p_nombre text, p_medio_dia boolean default false) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  perform app.exigir_modulo('ausencias');
  perform core.exigir_admin_mfa(s);
  if p_id is null then
    insert into horario.festivo (id, tenant_id, sede_id, fecha, nombre, medio_dia) values (v_id, s.tenant, p_sede, p_fecha, btrim(p_nombre), coalesce(p_medio_dia, false));
  else
    update horario.festivo set sede_id = p_sede, fecha = p_fecha, nombre = btrim(p_nombre), medio_dia = coalesce(p_medio_dia, false), fuente = 'cliente'
     where tenant_id = s.tenant and id = p_id;
    if not found then
      raise exception 'El festivo no existe en el cliente' using errcode = '42501';
    end if;
  end if;
  return v_id;
end
$$;

create function api.borrar_festivo(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform core.exigir_admin_mfa(s);
  delete from horario.festivo where tenant_id = s.tenant and id = p_id;
  if not found then
    raise exception 'El festivo no existe en el cliente' using errcode = '42501';
  end if;
  return true;
end
$$;

-- Pascua por el cómputo gregoriano (Meeus, Jones y Butcher).
create function horario.pascua(p_anio int) returns date
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  a int := p_anio % 19; b int := p_anio / 100; c int := p_anio % 100; d int := b / 4; e int := b % 4; f int := (b + 8) / 25;
  g int := (b - f + 1) / 3; h int := (19 * a + b - d - g + 15) % 30; i int := c / 4; k int := c % 4;
  l int := (32 + 2 * e + 2 * i - h - k) % 7; m int := (a + 11 * h + 22 * l) / 451;
  v_mes int := (h + l - 7 * m + 114) / 31; v_dia int := ((h + l - 7 * m + 114) % 31) + 1;
begin
  return make_date(p_anio, v_mes, v_dia);
end
$$;

-- Carga los festivos nacionales de España (y los de Andalucía con 'ES-AN') como punto de partida editable. Es una lista
-- orientativa de la plataforma: el cliente comprueba cada año el calendario oficial de su comunidad y localidad.
create function api.cargar_festivos(p_anio int, p_region text default 'ES') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_pascua date := horario.pascua(p_anio);
  v_n int := 0;
  f record;
begin
  perform app.exigir_modulo('ausencias');
  perform core.exigir_admin_mfa(s);
  if p_region not in ('ES', 'ES-AN') or p_anio not between 2020 and 2100 then
    raise exception 'Región o año no admitidos' using errcode = '22023';
  end if;
  for f in
    select * from (values
      (make_date(p_anio, 1, 1), 'Año Nuevo'), (make_date(p_anio, 1, 6), 'Epifanía del Señor'),
      (v_pascua - 2, 'Viernes Santo'), (make_date(p_anio, 5, 1), 'Fiesta del Trabajo'),
      (make_date(p_anio, 8, 15), 'Asunción de la Virgen'), (make_date(p_anio, 10, 12), 'Fiesta Nacional de España'),
      (make_date(p_anio, 11, 1), 'Todos los Santos'), (make_date(p_anio, 12, 6), 'Día de la Constitución'),
      (make_date(p_anio, 12, 8), 'Inmaculada Concepción'), (make_date(p_anio, 12, 25), 'Natividad del Señor')) v (fecha, nombre)
    union all
    select * from (values (make_date(p_anio, 2, 28), 'Día de Andalucía'), (v_pascua - 3, 'Jueves Santo')) v (fecha, nombre) where p_region = 'ES-AN'
  loop
    if not exists (select 1 from horario.festivo x where x.tenant_id = s.tenant and x.sede_id is null and x.fecha = f.fecha) then
      insert into horario.festivo (tenant_id, sede_id, fecha, nombre, medio_dia, fuente) values (s.tenant, null, f.fecha, f.nombre, false, 'estandar_plataforma');
      v_n := v_n + 1;
    end if;
  end loop;
  return jsonb_build_object('anio', p_anio, 'region', p_region, 'cargados', v_n);
end
$$;

create view api.tipos_ausencia with (security_invoker = true) as
  select id, codigo, nombre, categoria_base, clase, saldo_bucket, retribuida, permite_medio_dia, permite_horas, requiere_adjunto,
         categoria_exportacion, color, orden, activo from horario.tipo_ausencia;
create view api.ausencias_extra with (security_invoker = true) as
  select ausencia_id, worker_ref, tipo_id, tipo_codigo, saldo_bucket, franja, hora_desde, hora_hasta, horas, repeticion_id, nota from horario.ausencia_extra;
create view api.planes_devengo with (security_invoker = true) as
  select id, nombre, saldo_bucket, sede_id, dias_anuales, frecuencia, tope, arrastre_max, caducidad_arrastre_mes, tramos_antiguedad, activo from horario.plan_devengo;
create view api.festivos with (security_invoker = true) as
  select id, sede_id, fecha, nombre, medio_dia, fuente from horario.festivo;

-- ---------------------------------------------------------------------------------------------
-- 11. Turnos abiertos con reclamo, intercambios entre trabajadores y necesidades de personal
-- ---------------------------------------------------------------------------------------------

-- Nombre en claro de una persona según quien mira: gestores del cliente y la propia persona, siempre; los compañeros,
-- solo si el cliente lo permite (horario.ajuste_tenant.companeros_visibles). En otro caso, una etiqueta neutra.
create function horario.nombre_para(s l1.sesion, p_worker uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  v_clave bytea;
  v_nombre bytea;
  v_ok boolean;
begin
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker;
  if not found then
    return null;
  end if;
  v_ok := (s.rol = 'admin_tenant' and s.mfa) or (s.rol = 'supervisor' and w.sede_id = any (s.sedes))
       or (w.user_id is not null and w.user_id = s.usuario)
       or coalesce((select a.companeros_visibles from horario.ajuste_tenant a where a.tenant_id = s.tenant), false);
  if v_ok then
    select c.clave into v_clave from secure.clave_trabajador c where c.tenant_id = s.tenant and c.trabajador_id = w.id;
    select p.nombre_cifrado into v_nombre from core.trabajador_pii p where p.tenant_id = s.tenant and p.trabajador_id = w.id;
    if v_clave is not null and v_nombre is not null then
      begin
        return extensions.pgp_sym_decrypt(v_nombre, encode(v_clave, 'hex'));
      exception when others then
        null;
      end;
    end if;
  end if;
  return 'Compañero/a ' || upper(substr(replace(p_worker::text, '-', ''), 1, 4));
end
$$;

-- Ficha de la cuenta que llama en una sede (la más antigua si tiene varias).
create function horario.mi_ficha(s l1.sesion, p_sede uuid) returns core.trabajador
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select t.* from core.trabajador t
   where t.tenant_id = s.tenant and t.user_id = s.usuario and t.estado <> 'baja' and (p_sede is null or t.sede_id = p_sede)
   order by t.creado_en, t.id limit 1
$$;

create function horario.turno_json(s l1.sesion, t l4.turno_asignado) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select jsonb_build_object('turno_ref', t.turno_ref, 'sede_id', t.sede_id, 'inicio', t.inicio, 'fin', t.fin, 'descanso_min', t.descanso_min,
    'zona_horaria', horario.tz_sede(t.tenant_id, t.sede_id), 'worker_ref', t.worker_ref,
    'persona', case when t.worker_ref is null then null else horario.nombre_para(s, t.worker_ref) end,
    'puesto', (select p.nombre from plan.puesto p where p.tenant_id = t.tenant_id and p.id = t.puesto_id),
    'color', (select p.color from plan.puesto p where p.tenant_id = t.tenant_id and p.id = t.puesto_id),
    'proyecto', (select y.nombre from horario.turno_extra e join horario.proyecto y on y.tenant_id = e.tenant_id and y.id = e.proyecto_id
                  where e.tenant_id = t.tenant_id and e.turno_ref = t.turno_ref))
$$;

-- ---- Turnos abiertos ------------------------------------------------------------------------

create function api.turnos_abiertos(p_desde timestamptz default now(), p_hasta timestamptz default now() + interval '45 days') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t l4.turno_asignado;
  v_out jsonb := '[]';
  v_ficha core.trabajador;
  v_chk jsonb;
  v_rec horario.reclamo;
  v_est text;
begin
  if p_hasta - p_desde > interval '95 days' then
    raise exception 'Periodo no válido (máximo 95 días)' using errcode = '22023';
  end if;
  for t in select x.* from l4.turnos_vigentes(s.tenant) x
            where x.worker_ref is null and x.inicio < p_hasta and x.fin > p_desde and x.fin > now()
              and (s.rol in ('admin_tenant', 'dispatcher') or x.sede_id = any (s.sedes)
                   or exists (select 1 from core.trabajador w where w.tenant_id = s.tenant and w.user_id = s.usuario and w.sede_id = x.sede_id))
            order by x.inicio loop
    v_ficha := horario.mi_ficha(s, t.sede_id);
    v_chk := null;
    v_est := null;
    if v_ficha.id is not null then
      v_chk := l4.comprobar_descanso(s.tenant, t.sede_id, v_ficha.worker_ref, jsonb_build_array(jsonb_build_object('inicio', t.inicio, 'fin', t.fin)), '{}');
      select * into v_rec from horario.reclamo r where r.tenant_id = s.tenant and r.turno_ref = t.turno_ref and r.worker_ref = v_ficha.worker_ref;
      if found then
        v_est := coalesce((select e.estado from horario.reclamo_estado e where e.reclamo_id = v_rec.id), 'pendiente');
      end if;
    end if;
    v_out := v_out || (horario.turno_json(s, t) || jsonb_build_object(
      'descanso_ok', case when v_chk is null then null else (v_chk ->> 'ok')::boolean end,
      'infracciones', case when v_chk is null then null else v_chk -> 'infracciones' end,
      'mi_reclamo', v_est, 'mi_reclamo_id', v_rec.id,
      'reclamos', case when s.rol in ('admin_tenant', 'supervisor') then
         (select count(*) from horario.reclamo r where r.tenant_id = s.tenant and r.turno_ref = t.turno_ref
             and not exists (select 1 from horario.reclamo_estado e where e.reclamo_id = r.id)) end));
  end loop;
  return v_out;
end
$$;

create function api.reclamar_turno(p_turno_ref uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t l4.turno_asignado;
  w core.trabajador;
  v_chk jsonb;
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('ofertas_turno');
  select * into t from l4.turnos_vigentes(s.tenant) x where x.turno_ref = p_turno_ref and x.worker_ref is null;
  if not found then
    raise exception 'El turno no está abierto en el cliente' using errcode = '42501';
  end if;
  w := horario.mi_ficha(s, t.sede_id);
  if w.id is null then
    raise exception 'Solo reclama un trabajador de la sede del turno' using errcode = '42501';
  end if;
  w := l1.trabajador(s, w.worker_ref, true);
  if t.inicio <= now() then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'turno_pasado');
  end if;
  perform horario.exigir_abierto(s.tenant, t.sede_id, horario.fecha_local(s.tenant, t.sede_id, t.inicio));
  if t.puesto_id is not null and exists (select 1 from horario.competencia c where c.tenant_id = s.tenant and c.worker_ref = w.worker_ref)
     and not exists (select 1 from horario.competencia c where c.tenant_id = s.tenant and c.worker_ref = w.worker_ref and c.puesto_id = t.puesto_id) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_competencia');
  end if;
  if horario.ausente(s.tenant, w.worker_ref, horario.fecha_local(s.tenant, t.sede_id, t.inicio)) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'ausente');
  end if;
  if exists (select 1 from horario.reclamo r where r.tenant_id = s.tenant and r.turno_ref = t.turno_ref and r.worker_ref = w.worker_ref) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'ya_reclamado');
  end if;
  v_chk := l4.comprobar_descanso(s.tenant, t.sede_id, w.worker_ref, jsonb_build_array(jsonb_build_object('inicio', t.inicio, 'fin', t.fin)), '{}');
  if not (v_chk ->> 'ok')::boolean then
    perform ledger.registrar_rechazo(s.tenant, 'reclamo_incumple_descanso', jsonb_build_object('turno_ref', t.turno_ref), s.actor);
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'descanso_insuficiente', 'comprobacion', v_chk);
  end if;
  insert into horario.reclamo (id, tenant_id, sede_id, cuadrante_id, turno_ref, worker_ref, creado_por, comprobacion)
  values (v_id, s.tenant, t.sede_id, t.cuadrante_id, t.turno_ref, w.worker_ref, s.actor, v_chk);
  return jsonb_build_object('estado', 'reclamado', 'id', v_id);
end
$$;

create function api.retirar_reclamo(p_reclamo uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r horario.reclamo;
begin
  select * into r from horario.reclamo x where x.tenant_id = s.tenant and x.id = p_reclamo;
  if not found or not l4.es_parte(s, array[r.worker_ref]) then
    raise exception 'El reclamo no existe o no es tuyo' using errcode = '42501';
  end if;
  if exists (select 1 from horario.reclamo_estado e where e.reclamo_id = r.id) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'reclamo_cerrado');
  end if;
  insert into horario.reclamo_estado (tenant_id, reclamo_id, sede_id, worker_ref, estado, por) values (s.tenant, r.id, r.sede_id, r.worker_ref, 'retirado', s.actor);
  return jsonb_build_object('estado', 'retirado');
end
$$;

create function api.reclamos_pendientes(p_sede uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if s.rol not in ('admin_tenant', 'supervisor') then
    raise exception 'Solo el administrador o el supervisor ven los reclamos' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'turno', horario.turno_json(s, t), 'worker_ref', r.worker_ref,
             'persona', horario.nombre_para(s, r.worker_ref), 'creado_en', r.creado_en, 'comprobacion', r.comprobacion) order by t.inicio, r.creado_en)
      from horario.reclamo r
      join l4.turnos_vigentes(s.tenant) t on t.turno_ref = r.turno_ref and t.worker_ref is null
     where r.tenant_id = s.tenant and (p_sede is null or r.sede_id = p_sede)
       and (s.rol = 'admin_tenant' or r.sede_id = any (s.sedes))
       and not exists (select 1 from horario.reclamo_estado e where e.reclamo_id = r.id)), '[]'::jsonb);
end
$$;

-- Aprobar asigna el turno abierto a quien lo reclamó y publica una versión nueva (origen «oferta»). El borrador sigue
-- al publicado. Los demás reclamos del mismo turno quedan como cubiertos. Quien reclama no puede aprobarse a sí mismo.
create function api.decidir_reclamo(p_reclamo uuid, p_decision text, p_motivo text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r horario.reclamo;
  t l4.turno_asignado;
  v_chk jsonb;
  v_lista jsonb;
  v_res jsonb;
begin
  perform app.exigir_modulo('ofertas_turno');
  select * into r from horario.reclamo x where x.tenant_id = s.tenant and x.id = p_reclamo;
  if not found then
    raise exception 'El reclamo no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, r.sede_id);
  if p_decision is null or p_decision not in ('aprobado', 'rechazado') then
    raise exception 'Decisión mal formada' using errcode = '22023';
  end if;
  perform 1 from l4.cuadrante c where c.tenant_id = s.tenant and c.id = r.cuadrante_id for update;
  if exists (select 1 from horario.reclamo_estado e where e.reclamo_id = r.id) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'reclamo_cerrado');
  end if;
  if l4.es_parte(s, array[r.worker_ref]) then
    return l1.rechazo(s.tenant, 'reclamo_autoaprobacion', jsonb_build_object('reclamo_id', r.id), s.actor, 'autoaprobacion');
  end if;
  if p_decision = 'aprobado' then
    perform app.exigir_modulo('cuadrantes');
    select * into t from l4.turnos_vigentes(s.tenant) x where x.turno_ref = r.turno_ref;
    if not found or t.worker_ref is not null then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'turno_ya_cubierto');
    end if;
    perform horario.exigir_abierto(s.tenant, t.sede_id, horario.fecha_local(s.tenant, t.sede_id, t.inicio));
    v_chk := l4.comprobar_descanso(s.tenant, t.sede_id, r.worker_ref, jsonb_build_array(jsonb_build_object('inicio', t.inicio, 'fin', t.fin)), '{}');
    if not (v_chk ->> 'ok')::boolean then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'descanso_insuficiente', 'comprobacion', v_chk);
    end if;
    select jsonb_agg(jsonb_build_object('turno_ref', x.turno_ref, 'worker_ref', case when x.turno_ref = r.turno_ref then r.worker_ref else x.worker_ref end,
             'inicio', x.inicio, 'fin', x.fin, 'puesto_id', x.puesto_id, 'descanso_min', x.descanso_min, 'nota', x.nota))
      into v_lista from l4.turnos_vigentes(s.tenant) x where x.cuadrante_id = r.cuadrante_id;
    v_res := horario.publicar_version(s.tenant, r.cuadrante_id, 'oferta', s.actor, v_lista);
    update l4.celda_borrador b set worker_ref = r.worker_ref where b.tenant_id = s.tenant and b.id = r.turno_ref;
    insert into horario.reclamo_estado (tenant_id, reclamo_id, sede_id, worker_ref, estado, por, motivo)
    select s.tenant, x.id, x.sede_id, x.worker_ref, case when x.id = r.id then 'aprobado' else 'cubierto' end, s.actor, nullif(btrim(p_motivo), '')
      from horario.reclamo x where x.tenant_id = s.tenant and x.turno_ref = r.turno_ref
       and not exists (select 1 from horario.reclamo_estado e where e.reclamo_id = x.id);
    return jsonb_build_object('estado', 'aprobado') || v_res;
  end if;
  insert into horario.reclamo_estado (tenant_id, reclamo_id, sede_id, worker_ref, estado, por, motivo)
  values (s.tenant, r.id, r.sede_id, r.worker_ref, 'rechazado', s.actor, nullif(btrim(p_motivo), ''));
  return jsonb_build_object('estado', 'rechazado_por_gestion');
end
$$;

-- ---- Intercambios (cesión y permuta) ---------------------------------------------------------

create function api.ofrecer_turno(p_turno_ref uuid, p_tipo text, p_contraparte uuid default null, p_turno_contraparte uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t l4.turno_asignado;
begin
  select * into t from l4.turnos_vigentes(s.tenant) x where x.turno_ref = p_turno_ref;
  if found then
    perform horario.exigir_abierto(s.tenant, t.sede_id, horario.fecha_local(s.tenant, t.sede_id, t.inicio));
  end if;
  return l4.ofrecer_turno(p_turno_ref, p_tipo, p_contraparte, p_turno_contraparte);
end
$$;

create function api.aceptar_oferta(p_oferta uuid) returns jsonb
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select l4.aceptar_oferta(p_oferta) $$;

create function api.decidir_oferta(p_oferta uuid, p_decision text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  o l4.oferta;
  t l4.turno_asignado;
begin
  select * into o from l4.oferta x where x.tenant_id = s.tenant and x.id = p_oferta;
  if found then
    for t in select x.* from l4.turnos_vigentes(s.tenant) x where x.turno_ref in (o.turno_ref, coalesce(o.turno_contraparte, o.turno_ref)) loop
      perform horario.exigir_abierto(s.tenant, t.sede_id, horario.fecha_local(s.tenant, t.sede_id, t.inicio));
    end loop;
  end if;
  return l4.decidir_oferta(p_oferta, p_decision);
end
$$;

-- Ofertas e intercambios que ve quien llama: las que hizo, las que le tocan y, para gestión, las aceptadas por aprobar.
create function api.mis_intercambios() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_mis uuid[] := coalesce(array(select w.worker_ref from core.trabajador w where w.tenant_id = s.tenant and w.user_id = s.usuario), '{}');
  o record;
  t l4.turno_asignado;
  tc l4.turno_asignado;
  v_est text;
  v_acepta uuid;
  v_comp jsonb;
  v_out jsonb := '[]';
  v_rol text;
begin
  if s.rol = 'dispatcher' then
    raise exception 'El dispatcher no gestiona intercambios' using errcode = '42501';
  end if;
  for o in select x.* from l4.oferta x
            where x.tenant_id = s.tenant
              and (s.rol = 'admin_tenant' or x.sede_id = any (s.sedes)
                   or exists (select 1 from core.trabajador w where w.tenant_id = s.tenant and w.user_id = s.usuario and w.sede_id = x.sede_id))
            order by x.creada_en desc limit 100 loop
    select e.estado, e.acepta, e.comprobacion into v_est, v_acepta, v_comp from l4.oferta_estado e where e.oferta_id = o.id order by e.id desc limit 1;
    v_est := coalesce(v_est, 'abierta');
    select * into t from l4.turno_asignado y where y.tenant_id = s.tenant and y.turno_ref = o.turno_ref order by y.numero desc limit 1;
    tc := null;
    if o.turno_contraparte is not null then
      select * into tc from l4.turno_asignado y where y.tenant_id = s.tenant and y.turno_ref = o.turno_contraparte order by y.numero desc limit 1;
    end if;
    v_rol := case
      when o.ofrece = any (v_mis) then 'mia'
      when o.contraparte = any (v_mis) then 'para_mi'
      when v_est = 'abierta' and o.contraparte is null and s.rol = 'operario' then 'para_mi'
      when s.rol in ('admin_tenant', 'supervisor') then 'gestion'
      else null end;
    continue when v_rol is null;
    continue when v_rol = 'gestion' and v_est <> 'aceptada';
    continue when v_rol = 'para_mi' and v_est <> 'abierta';
    v_out := v_out || jsonb_build_object('id', o.id, 'tipo', o.tipo, 'estado', v_est, 'rol', v_rol, 'creada_en', o.creada_en,
      'ofrece', horario.nombre_para(s, o.ofrece), 'acepta', case when v_acepta is null then null else horario.nombre_para(s, v_acepta) end,
      'turno', horario.turno_json(s, t) - 'persona', 'turno_contraparte', case when tc.turno_ref is null then null else horario.turno_json(s, tc) end,
      'contraparte', case when o.contraparte is null then null else horario.nombre_para(s, o.contraparte) end,
      'comprobacion', case when s.rol in ('admin_tenant', 'supervisor') then v_comp end);
  end loop;
  return v_out;
end
$$;

-- Turnos futuros de los compañeros de sede con los que se puede intercambiar el turno propio indicado.
create function api.turnos_para_intercambio(p_turno_ref uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t l4.turno_asignado;
begin
  t := horario.turno_vigente(s, p_turno_ref);
  if horario.rol_en_turno(s, t) <> 'trabajador' then
    raise exception 'Solo la persona del turno busca intercambios' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(horario.turno_json(s, x) order by x.inicio)
      from l4.turnos_vigentes(s.tenant) x
     where x.sede_id = t.sede_id and x.worker_ref is not null and x.worker_ref <> t.worker_ref and x.inicio > now() + interval '1 hour'
       and x.inicio < now() + interval '60 days'), '[]'::jsonb);
end
$$;

-- ---- Necesidades de personal -----------------------------------------------------------------

create function api.guardar_necesidad(p_id uuid, p_sede uuid, p_dia_semana smallint, p_fecha date, p_inicio time, p_fin time,
                                      p_puesto uuid, p_personas int, p_desde date default null, p_hasta date default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  perform app.exigir_modulo('cuadrantes');
  perform l4.exigir_sede(s, p_sede);
  if p_id is null then
    insert into horario.necesidad (id, tenant_id, sede_id, dia_semana, fecha, hora_inicio, hora_fin, puesto_id, personas, vigente_desde, vigente_hasta)
    values (v_id, s.tenant, p_sede, p_dia_semana, p_fecha, p_inicio, p_fin, p_puesto, p_personas, p_desde, p_hasta);
  else
    update horario.necesidad set dia_semana = p_dia_semana, fecha = p_fecha, hora_inicio = p_inicio, hora_fin = p_fin, puesto_id = p_puesto,
           personas = p_personas, vigente_desde = p_desde, vigente_hasta = p_hasta
     where tenant_id = s.tenant and id = p_id and sede_id = p_sede;
    if not found then
      raise exception 'La necesidad no existe en la sede' using errcode = '42501';
    end if;
  end if;
  return v_id;
end
$$;

create function api.borrar_necesidad(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  n horario.necesidad;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into n from horario.necesidad x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then
    raise exception 'La necesidad no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, n.sede_id);
  delete from horario.necesidad where id = n.id;
  return true;
end
$$;

create view api.necesidades with (security_invoker = true) as
  select id, sede_id, dia_semana, fecha, hora_inicio, hora_fin, puesto_id, personas, vigente_desde, vigente_hasta from horario.necesidad;

-- ---------------------------------------------------------------------------------------------
-- 12. Informe del periodo, comprobaciones, cierre para nómina y reapertura
-- ---------------------------------------------------------------------------------------------

-- Minutos de ausencia por tipo en un rango de días (mismo criterio que horario.minutos_ausencia).
create function horario.ausencias_detalle(p_tenant uuid, p_worker uuid, p_desde date, p_hasta date)
returns table (tipo text, exportacion text, minutos numeric, dias numeric)
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a record;
  d date;
  v_min numeric;
  v_dias numeric;
  v_f numeric;
begin
  for a in
    select x.id, x.desde, x.hasta, x.categoria, coalesce(e.franja, 'dia_completo') franja, e.horas, coalesce(e.tipo_codigo, x.categoria) codigo,
           coalesce((select t.categoria_exportacion from horario.tipo_ausencia t where t.tenant_id = x.tenant_id and t.id = e.tipo_id), x.categoria) exportacion
      from l4.ausencia x left join horario.ausencia_extra e on e.tenant_id = x.tenant_id and e.ausencia_id = x.id
     where x.tenant_id = p_tenant and x.worker_ref = p_worker and x.clase <> 'indisponibilidad'
       and x.desde <= p_hasta and x.hasta >= p_desde
       and ((x.clase = 'solicitada' and exists (select 1 from l4.ausencia_estado s where s.ausencia_id = x.id and s.estado = 'aprobada'))
         or (x.clase = 'registrada' and exists (select 1 from l4.ausencia_estado s where s.ausencia_id = x.id and s.estado = 'declarada')))
       and not exists (select 1 from l4.ausencia_estado s where s.ausencia_id = x.id and s.estado = 'cancelada')
  loop
    v_min := 0;
    v_dias := 0;
    for d in select g::date from generate_series(greatest(a.desde, p_desde)::timestamp, least(a.hasta, p_hasta)::timestamp, interval '1 day') g loop
      v_f := horario.factor_dia(p_tenant, p_worker, d);
      if v_f > 0 then
        v_min := v_min + case a.franja when 'horas' then a.horas * 60
                   when 'manana' then horario.horas_dia(p_tenant, p_worker, d) * 30
                   when 'tarde' then horario.horas_dia(p_tenant, p_worker, d) * 30
                   else horario.horas_dia(p_tenant, p_worker, d) * 60 * v_f end;
        v_dias := v_dias + case a.franja when 'horas' then round(a.horas / horario.horas_dia(p_tenant, p_worker, d), 2)
                    when 'dia_completo' then v_f else 0.5 end;
      end if;
    end loop;
    tipo := a.codigo;
    exportacion := a.exportacion;
    minutos := round(v_min);
    dias := v_dias;
    return next;
  end loop;
end
$$;

-- Planificado, fichado, ausencia y objetivo de una persona entre dos fechas (ambas incluidas).
create function horario.segmento(p_tenant uuid, p_worker uuid, p_d1 date, p_d2 date) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  v_ini timestamptz;
  v_fin timestamptz;
  v_obj numeric := 0;
  d date;
  v_tiene boolean;
begin
  select * into w from core.trabajador x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  v_ini := horario.instante(p_tenant, w.sede_id, p_d1, '00:00');
  v_fin := horario.instante(p_tenant, w.sede_id, p_d2 + 1, '00:00');
  v_tiene := (horario.contrato_vigente(p_tenant, p_worker, p_d2)).id is not null;
  if v_tiene then
    for d in select g::date from generate_series(p_d1::timestamp, p_d2::timestamp, interval '1 day') g loop
      v_obj := v_obj + horario.factor_dia(p_tenant, p_worker, d) * horario.horas_dia(p_tenant, p_worker, d) * 60;
    end loop;
  end if;
  return jsonb_build_object('desde', p_d1, 'hasta', p_d2,
    'planificado_min', round(horario.minutos_planificados(p_tenant, p_worker, v_ini, v_fin)),
    'fichado_min', round(horario.minutos_fichados(p_tenant, p_worker, v_ini, least(v_fin, clock_timestamp()))),
    'ausencia_min', horario.minutos_ausencia(p_tenant, p_worker, p_d1, p_d2),
    'objetivo_min', case when v_tiene then round(v_obj) end);
end
$$;

-- Contenido del informe (lo que se congela al cerrar): personas con semanas, totales, ausencias por tipo y bolsa.
create function horario.contenido_informe(s l1.sesion, p_sede uuid, p_desde date, p_hasta date) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  v_personas jsonb := '[]';
  v_lunes date;
  v_sem jsonb;
  v_tot jsonb;
  v_ause jsonb;
  v_t_plan numeric := 0; v_t_fich numeric := 0; v_t_aus numeric := 0; v_t_obj numeric := 0; v_n_obj int;
  v_ini_ts timestamptz := horario.instante(s.tenant, p_sede, p_desde, '00:00');
  v_fin_ts timestamptz := horario.instante(s.tenant, p_sede, p_hasta + 1, '00:00');
  c horario.contrato_horas;
  r_plan numeric := 0; r_fich numeric := 0; r_aus numeric := 0;
begin
  for w in select * from core.trabajador x where x.tenant_id = s.tenant and x.sede_id = p_sede and x.estado <> 'baja' order by x.creado_en, x.id loop
    v_sem := '[]';
    v_lunes := p_desde - (extract(isodow from p_desde)::int - 1);
    while v_lunes <= p_hasta loop
      v_sem := v_sem || horario.segmento(s.tenant, w.worker_ref, greatest(v_lunes, p_desde), least(v_lunes + 6, p_hasta));
      v_lunes := v_lunes + 7;
    end loop;
    v_tot := horario.segmento(s.tenant, w.worker_ref, p_desde, p_hasta);
    c := horario.contrato_vigente(s.tenant, w.worker_ref, p_hasta);
    select coalesce(jsonb_agg(jsonb_build_object('tipo', g.tipo, 'exportacion', g.exportacion, 'minutos', g.minutos, 'dias', g.dias) order by g.tipo), '[]'::jsonb)
      into v_ause from (select d.tipo, d.exportacion, sum(d.minutos) minutos, sum(d.dias) dias
                          from horario.ausencias_detalle(s.tenant, w.worker_ref, p_desde, p_hasta) d group by 1, 2) g;
    v_personas := v_personas || jsonb_build_object(
      'worker_ref', w.worker_ref, 'nombre', core.nombre_de(w.id),
      'contrato', case when c.id is null then null else jsonb_build_object('horas_semana', c.horas_semana, 'anualizado', c.anualizado) end,
      'semanas', v_sem, 'totales', v_tot || jsonb_build_object(
        'desfase_min', case when v_tot ->> 'objetivo_min' is null then null
                            else (v_tot ->> 'fichado_min')::numeric + (v_tot ->> 'ausencia_min')::numeric - (v_tot ->> 'objetivo_min')::numeric end),
      'ausencias', v_ause,
      'bolsa', jsonb_build_object(
        'movimientos_periodo_min', (select coalesce(sum(b.minutos), 0) from horario.bolsa_apunte b
                                      where b.tenant_id = s.tenant and b.worker_ref = w.worker_ref and b.referencia ~ '^semana:'
                                        and substr(b.referencia, 8)::date between p_desde and p_hasta)));
    r_plan := r_plan + (v_tot ->> 'planificado_min')::numeric;
    r_fich := r_fich + (v_tot ->> 'fichado_min')::numeric;
    r_aus := r_aus + (v_tot ->> 'ausencia_min')::numeric;
  end loop;
  return jsonb_build_object('sede_id', p_sede, 'desde', p_desde, 'hasta', p_hasta, 'personas', v_personas,
    'resumen', jsonb_build_object('personas', jsonb_array_length(v_personas), 'planificado_min', r_plan, 'fichado_min', r_fich, 'ausencia_min', r_aus));
end
$$;

create function horario.hash_periodo(p_tenant uuid, p_periodo uuid, p_contenido jsonb) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-PERIODO-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant) || ledger.uuid_bytes(p_periodo)
                || convert_to(p_contenido::text, 'UTF8'))
$$;

create function api.informe_periodo(p_sede uuid, p_desde date, p_hasta date) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p horario.periodo;
  c horario.periodo_cierre;
  v_cont jsonb;
  v_estado text := 'abierto';
  v_cambios boolean := false;
begin
  perform l4.exigir_sede(s, p_sede);
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta > p_desde + 93 then
    raise exception 'Periodo no válido (máximo 94 días)' using errcode = '22023';
  end if;
  select * into p from horario.periodo x where x.tenant_id = s.tenant and x.sede_id = p_sede and x.desde = p_desde and x.hasta = p_hasta;
  if found then
    select * into c from horario.periodo_cierre y where y.periodo_id = p.id order by y.id desc limit 1;
    v_estado := coalesce(c.estado, 'abierto');
  end if;
  if v_estado = 'cerrado' then
    v_cont := horario.contenido_informe(s, p_sede, p_desde, p_hasta);
    v_cambios := horario.hash_periodo(s.tenant, p.id, v_cont) <> c.hash;
    -- Se devuelve lo congelado al cerrar. Si lo recalculado difiere, se avisa: el registro cambió después del cierre.
    v_cont := c.contenido;
  else
    v_cont := horario.contenido_informe(s, p_sede, p_desde, p_hasta);
  end if;
  v_cont := jsonb_set(v_cont, '{personas}', coalesce((
    select jsonb_agg(jsonb_set(x, '{bolsa,saldo_actual_min}', to_jsonb(horario.saldo_bolsa(s.tenant, (x ->> 'worker_ref')::uuid)), true)) from jsonb_array_elements(v_cont -> 'personas') x), '[]'::jsonb));
  return v_cont || jsonb_build_object('estado', v_estado, 'periodo_id', p.id,
    'cierre', case when c.id is null then null else jsonb_build_object('en', c.en, 'hash', encode(c.hash, 'hex'), 'forzado', c.forzado, 'estado', c.estado) end,
    'cambios_tras_cierre', v_cambios,
    'sede', (select x.nombre from core.sede x where x.tenant_id = s.tenant and x.id = p_sede));
end
$$;

create function api.comprobar_periodo(p_sede uuid, p_desde date, p_hasta date) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_ini timestamptz;
  v_fin timestamptz;
  v_bloq jsonb := '[]';
  v_avis jsonb := '[]';
  n int;
begin
  perform l4.exigir_sede(s, p_sede);
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta > p_desde + 93 then
    raise exception 'Periodo no válido (máximo 94 días)' using errcode = '22023';
  end if;
  v_ini := horario.instante(s.tenant, p_sede, p_desde, '00:00');
  v_fin := horario.instante(s.tenant, p_sede, p_hasta + 1, '00:00');

  select count(*) into n from core.trabajador w, lateral l1.tramos(s.tenant, w.worker_ref, v_ini, least(v_fin, clock_timestamp())) t
   where w.tenant_id = s.tenant and w.sede_id = p_sede and t.estado = 'abierta';
  if n > 0 then
    v_bloq := v_bloq || jsonb_build_object('codigo', 'jornadas_abiertas', 'n', n, 'texto', 'Hay jornadas con entrada y sin salida.');
  end if;
  select count(*) into n from l1.correccion c
   where c.tenant_id = s.tenant and c.sede_id = p_sede and c.propuesta_en >= v_ini - interval '31 days' and c.propuesta_en < v_fin + interval '31 days'
     and not exists (select 1 from l1.correccion_decision d where d.tenant_id = c.tenant_id and d.correccion_id = c.id);
  if n > 0 then
    v_bloq := v_bloq || jsonb_build_object('codigo', 'correcciones_pendientes', 'n', n, 'texto', 'Hay correcciones de fichaje sin decidir.');
  end if;
  select count(*) into n from l4.ausencia a
   where a.tenant_id = s.tenant and a.sede_id = p_sede and a.clase = 'solicitada' and a.desde <= p_hasta and a.hasta >= p_desde
     and not exists (select 1 from l4.ausencia_estado e where e.ausencia_id = a.id);
  if n > 0 then
    v_bloq := v_bloq || jsonb_build_object('codigo', 'ausencias_pendientes', 'n', n, 'texto', 'Hay solicitudes de ausencia sin decidir.');
  end if;
  select count(*) into n from l4.celda_borrador b join l4.cuadrante c on c.tenant_id = b.tenant_id and c.id = b.cuadrante_id
   where b.tenant_id = s.tenant and b.sede_id = p_sede and b.inicio >= v_ini and b.inicio < v_fin
     and not exists (select 1 from l4.turnos_vigentes(s.tenant) t where t.turno_ref = b.id and t.worker_ref is not distinct from b.worker_ref
                        and t.inicio = b.inicio and t.fin = b.fin and t.puesto_id is not distinct from b.puesto_id
                        and t.descanso_min = b.descanso_min and t.nota is not distinct from b.nota);
  if n > 0 then
    v_avis := v_avis || jsonb_build_object('codigo', 'borrador_sin_publicar', 'n', n, 'texto', 'Hay turnos del borrador distintos de lo publicado.');
  end if;
  select count(*) into n from l4.turnos_vigentes(s.tenant) t
   where t.sede_id = p_sede and t.worker_ref is null and t.inicio >= v_ini and t.inicio < v_fin;
  if n > 0 then
    v_avis := v_avis || jsonb_build_object('codigo', 'turnos_sin_asignar', 'n', n, 'texto', 'Hay turnos publicados sin persona.');
  end if;
  select count(*) into n from l1.alerta a
   where a.tenant_id = s.tenant and a.sede_id = p_sede and a.tipo = 'ausencia_choca_turno' and a.creada_en >= v_ini - interval '31 days' and a.creada_en < v_fin + interval '31 days';
  if n > 0 then
    v_avis := v_avis || jsonb_build_object('codigo', 'choques_ausencia', 'n', n, 'texto', 'Hay ausencias que chocan con turnos.');
  end if;
  select count(*) into n from l1.alerta a
   where a.tenant_id = s.tenant and a.sede_id = p_sede and a.tipo = 'registro_corto' and a.creada_en >= v_ini and a.creada_en < v_fin;
  if n > 0 then
    v_avis := v_avis || jsonb_build_object('codigo', 'registros_cortos', 'n', n, 'texto', 'Hay fichajes de duración dudosa.');
  end if;
  select count(*) into n from core.trabajador w
   where w.tenant_id = s.tenant and w.sede_id = p_sede and w.estado <> 'baja'
     and not exists (select 1 from horario.contrato_horas c where c.tenant_id = s.tenant and c.worker_ref = w.worker_ref);
  if n > 0 then
    v_avis := v_avis || jsonb_build_object('codigo', 'sin_contrato_de_horas', 'n', n, 'texto', 'Hay personas sin contrato de horas: no tienen objetivo.');
  end if;
  return jsonb_build_object('ok', jsonb_array_length(v_bloq) = 0, 'bloqueantes', v_bloq, 'avisos', v_avis);
end
$$;

create function api.cerrar_periodo(p_sede uuid, p_desde date, p_hasta date, p_forzar boolean default false) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p horario.periodo;
  c horario.periodo_cierre;
  v_chk jsonb;
  v_cont jsonb;
  v_hash bytea;
  v_lunes date;
begin
  perform app.exigir_modulo('cuadrantes');
  perform core.exigir_admin_mfa(s);
  perform l4.exigir_sede(s, p_sede);
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta > p_desde + 93 then
    raise exception 'Periodo no válido (máximo 94 días)' using errcode = '22023';
  end if;
  perform ledger.bloquear_tenant(s.tenant);
  if exists (select 1 from horario.periodo x where x.tenant_id = s.tenant and x.sede_id = p_sede and x.desde <= p_hasta and x.hasta >= p_desde
                and not (x.desde = p_desde and x.hasta = p_hasta)
                and (select y.estado from horario.periodo_cierre y where y.periodo_id = x.id order by y.id desc limit 1) = 'cerrado') then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'solapa_periodo_cerrado');
  end if;
  select * into p from horario.periodo x where x.tenant_id = s.tenant and x.sede_id = p_sede and x.desde = p_desde and x.hasta = p_hasta;
  if found then
    select * into c from horario.periodo_cierre y where y.periodo_id = p.id order by y.id desc limit 1;
    if c.estado = 'cerrado' then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'ya_cerrado');
    end if;
  end if;
  v_chk := api.comprobar_periodo(p_sede, p_desde, p_hasta);
  if not (v_chk ->> 'ok')::boolean and not coalesce(p_forzar, false) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'comprobaciones', 'comprobacion', v_chk);
  end if;
  if p.id is null then
    insert into horario.periodo (tenant_id, sede_id, desde, hasta, creado_por) values (s.tenant, p_sede, p_desde, p_hasta, s.actor) returning * into p;
  end if;
  -- La bolsa de horas recoge las semanas completas del periodo antes de congelar el informe.
  v_lunes := p_desde - (extract(isodow from p_desde)::int - 1);
  if v_lunes < p_desde then
    v_lunes := v_lunes + 7;
  end if;
  while v_lunes + 6 <= p_hasta loop
    perform api.cerrar_semana_horas(p_sede, v_lunes);
    v_lunes := v_lunes + 7;
  end loop;
  v_cont := horario.contenido_informe(s, p_sede, p_desde, p_hasta);
  v_hash := horario.hash_periodo(s.tenant, p.id, v_cont);
  insert into horario.periodo_cierre (tenant_id, periodo_id, sede_id, estado, por, hash, contenido, forzado)
  values (s.tenant, p.id, p_sede, 'cerrado', s.actor, v_hash, v_cont, coalesce(p_forzar, false) and not (v_chk ->> 'ok')::boolean);
  perform dispositivos.auditar(s.tenant, s.usuario, 'periodo.cerrar', 'horario.periodo:' || p.id, null,
    jsonb_build_object('desde', p_desde, 'hasta', p_hasta, 'hash', encode(v_hash, 'hex'), 'forzado', coalesce(p_forzar, false)));
  return jsonb_build_object('estado', 'cerrado', 'periodo_id', p.id, 'hash', encode(v_hash, 'hex'), 'comprobacion', v_chk);
end
$$;

create function api.reabrir_periodo(p_periodo uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p horario.periodo;
  c horario.periodo_cierre;
begin
  perform app.exigir_modulo('cuadrantes');
  perform core.exigir_admin_mfa(s);
  select * into p from horario.periodo x where x.tenant_id = s.tenant and x.id = p_periodo;
  if not found then
    raise exception 'El periodo no existe en el cliente' using errcode = '42501';
  end if;
  if coalesce(btrim(p_motivo), '') = '' then
    raise exception 'La reapertura necesita motivo' using errcode = '22023';
  end if;
  select * into c from horario.periodo_cierre y where y.periodo_id = p.id order by y.id desc limit 1;
  if c.estado is distinct from 'cerrado' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'no_cerrado');
  end if;
  insert into horario.periodo_cierre (tenant_id, periodo_id, sede_id, estado, motivo, por) values (s.tenant, p.id, p.sede_id, 'reabierto', btrim(p_motivo), s.actor);
  perform dispositivos.auditar(s.tenant, s.usuario, 'periodo.reabrir', 'horario.periodo:' || p.id, null, jsonb_build_object('motivo', p_motivo));
  return jsonb_build_object('estado', 'reabierto', 'periodo_id', p.id);
end
$$;

create view api.periodos with (security_invoker = true) as
  select p.id, p.sede_id, p.desde, p.hasta, p.creado_en,
         (select c.estado from horario.periodo_cierre c where c.periodo_id = p.id order by c.id desc limit 1) as estado,
         (select c.en from horario.periodo_cierre c where c.periodo_id = p.id order by c.id desc limit 1) as estado_en,
         (select encode(c.hash, 'hex') from horario.periodo_cierre c where c.periodo_id = p.id and c.estado = 'cerrado' order by c.id desc limit 1) as hash
    from horario.periodo p;

-- ---------------------------------------------------------------------------------------------
-- 13. Propuesta automática de cuadrante. El cálculo vive en src/planificacion/solver (TypeScript);
--     aquí solo se entregan los datos, se guarda la propuesta y se acepta sobre el borrador.
--     Nada de esto publica: publicar sigue siendo una acción de una persona.
-- ---------------------------------------------------------------------------------------------

create function api.datos_solver(p_cuadrante uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  v_tz text;
  v_pol jsonb;
  v_ini timestamptz;
  v_fin timestamptz;
begin
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, c.sede_id);
  v_tz := horario.tz_sede(s.tenant, c.sede_id);
  v_pol := l1.politica_vigente(s.tenant, c.sede_id, clock_timestamp());
  v_ini := horario.instante(s.tenant, c.sede_id, c.desde - 3, '00:00');
  v_fin := horario.instante(s.tenant, c.sede_id, c.hasta + 4, '00:00');
  return jsonb_build_object(
    'cuadrante', jsonb_build_object('id', c.id, 'sede_id', c.sede_id, 'desde', c.desde, 'hasta', c.hasta, 'zona_horaria', v_tz),
    'politica', jsonb_build_object('descanso_min_entre_jornadas_h', l1.num(v_pol, 'descanso_min_entre_jornadas_h'),
                                   'pausa_min_misma_jornada_min', l1.num(v_pol, 'pausa_min_misma_jornada_min'),
                                   'jornada_max_h', l1.num(v_pol, 'jornada_max_h')),
    'puestos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'descanso_min', p.descanso_min)) from plan.puesto p
                          where p.tenant_id = s.tenant and p.activo), '[]'::jsonb),
    'trabajadores', coalesce((
      select jsonb_agg(jsonb_build_object('worker_ref', w.worker_ref, 'nombre', core.nombre_de(w.id),
        'contrato', (select jsonb_build_object('horas_semana', k.horas_semana, 'anualizado', k.anualizado, 'dias_laborables', k.dias_laborables)
                       from horario.contrato_vigente(s.tenant, w.worker_ref, c.hasta) k where k.id is not null),
        'competencias', coalesce((select jsonb_agg(x.puesto_id) from horario.competencia x where x.tenant_id = s.tenant and x.worker_ref = w.worker_ref), '[]'::jsonb),
        'preferencias', coalesce((select jsonb_agg(jsonb_build_object('dia_semana', x.dia_semana, 'tipo', x.tipo)) from horario.preferencia_dia x
                                    where x.tenant_id = s.tenant and x.worker_ref = w.worker_ref), '[]'::jsonb),
        'bolsa_min', horario.saldo_bolsa(s.tenant, w.worker_ref)) order by w.creado_en, w.id)
        from core.trabajador w where w.tenant_id = s.tenant and w.sede_id = c.sede_id and w.estado <> 'baja'), '[]'::jsonb),
    'celdas', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'worker_ref', b.worker_ref, 'inicio', b.inicio, 'fin', b.fin,
                          'puesto_id', b.puesto_id, 'descanso_min', b.descanso_min, 'nota', b.nota) order by b.inicio, b.id)
                          from l4.celda_borrador b where b.tenant_id = s.tenant and b.cuadrante_id = c.id), '[]'::jsonb),
    'contexto', coalesce((select jsonb_agg(jsonb_build_object('worker_ref', t.worker_ref, 'inicio', t.inicio, 'fin', t.fin, 'descanso_min', t.descanso_min))
                           from l4.turnos_vigentes(s.tenant) t
                          where t.sede_id = c.sede_id and t.worker_ref is not null and t.inicio < v_fin and t.fin > v_ini
                            and not exists (select 1 from l4.celda_borrador b where b.tenant_id = s.tenant and b.id = t.turno_ref)), '[]'::jsonb),
    'ausencias', coalesce((select jsonb_agg(jsonb_build_object('worker_ref', a.worker_ref, 'desde', a.desde, 'hasta', a.hasta, 'clase', a.clase,
                              'franja', coalesce(x.franja, 'dia_completo'), 'hora_desde', x.hora_desde, 'hora_hasta', x.hora_hasta))
                            from l4.ausencia a left join horario.ausencia_extra x on x.tenant_id = a.tenant_id and x.ausencia_id = a.id
                           where a.tenant_id = s.tenant and a.sede_id = c.sede_id and a.desde <= c.hasta + 1 and a.hasta >= c.desde - 1
                             and exists (select 1 from l4.ausencia_estado e where e.ausencia_id = a.id and e.estado in ('aprobada', 'declarada'))
                             and not exists (select 1 from l4.ausencia_estado e where e.ausencia_id = a.id and e.estado in ('cancelada', 'rechazada'))), '[]'::jsonb),
    'necesidades', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'dia_semana', n.dia_semana, 'fecha', n.fecha, 'hora_inicio', n.hora_inicio,
                               'hora_fin', n.hora_fin, 'puesto_id', n.puesto_id, 'personas', n.personas, 'vigente_desde', n.vigente_desde, 'vigente_hasta', n.vigente_hasta))
                               from horario.necesidad n where n.tenant_id = s.tenant and n.sede_id = c.sede_id), '[]'::jsonb));
end
$$;

create function api.guardar_propuesta(p_cuadrante uuid, p_contenido jsonb, p_puntuacion jsonb default '{}') returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('cuadrantes');
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, c.sede_id);
  if jsonb_typeof(p_contenido) <> 'object' or length(p_contenido::text) > 2000000 then
    raise exception 'Propuesta mal formada' using errcode = '22023';
  end if;
  insert into horario.propuesta (id, tenant_id, cuadrante_id, sede_id, contenido, puntuacion, creada_por)
  values (v_id, s.tenant, c.id, c.sede_id, p_contenido, coalesce(p_puntuacion, '{}'), s.actor);
  perform dispositivos.auditar(s.tenant, s.usuario, 'propuesta.crear', 'horario.propuesta:' || v_id, null, coalesce(p_puntuacion, '{}'));
  return v_id;
end
$$;

-- Acepta una propuesta (o su versión ajustada) sobre el BORRADOR. Solo asigna turnos que sigan sin persona y crea los
-- turnos nuevos que la propuesta trae. No publica: la persona que planifica revisa la rejilla y publica cuando quiere.
-- Contenido: {asignaciones: [{celda_id, worker_ref}], nuevas: [{worker_ref, inicio, fin, puesto_id, descanso_min, nota}]}.
create function api.aceptar_propuesta(p_id uuid, p_ajustada jsonb default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  pr horario.propuesta;
  c l4.cuadrante;
  v_cont jsonb;
  e jsonb;
  b l4.celda_borrador;
  v_aplicadas int := 0;
  v_nuevas int := 0;
  v_omitidas jsonb := '[]';
begin
  perform app.exigir_modulo('cuadrantes');
  select * into pr from horario.propuesta x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then
    raise exception 'La propuesta no existe en el cliente' using errcode = '42501';
  end if;
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = pr.cuadrante_id;
  perform l4.exigir_sede(s, c.sede_id);
  if pr.estado <> 'pendiente' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'propuesta_decidida');
  end if;
  v_cont := coalesce(p_ajustada, pr.contenido);
  for e in select x from jsonb_array_elements(coalesce(v_cont -> 'asignaciones', '[]'::jsonb)) x loop
    select * into b from l4.celda_borrador x where x.tenant_id = s.tenant and x.id = (e ->> 'celda_id')::uuid and x.cuadrante_id = c.id;
    if not found then
      v_omitidas := v_omitidas || jsonb_build_object('celda_id', e ->> 'celda_id', 'motivo', 'celda_inexistente');
    elsif b.worker_ref is not null then
      v_omitidas := v_omitidas || jsonb_build_object('celda_id', b.id, 'motivo', 'ya_tiene_persona');
    elsif e ->> 'worker_ref' is null then
      continue;
    else
      begin
        perform l4.validar_turno(s.tenant, c, (e ->> 'worker_ref')::uuid, b.inicio, b.fin, b.puesto_id, b.descanso_min, b.nota);
        perform horario.exigir_abierto(s.tenant, c.sede_id, horario.fecha_local(s.tenant, c.sede_id, b.inicio));
        update l4.celda_borrador set worker_ref = (e ->> 'worker_ref')::uuid where id = b.id;
        v_aplicadas := v_aplicadas + 1;
      exception when others then
        v_omitidas := v_omitidas || jsonb_build_object('celda_id', b.id, 'motivo', sqlerrm);
      end;
    end if;
  end loop;
  for e in select x from jsonb_array_elements(coalesce(v_cont -> 'nuevas', '[]'::jsonb)) x loop
    begin
      perform horario.insertar_celda(s, c, nullif(e ->> 'worker_ref', '')::uuid, (e ->> 'inicio')::timestamptz, (e ->> 'fin')::timestamptz,
                                     nullif(e ->> 'puesto_id', '')::uuid, coalesce((e ->> 'descanso_min')::int, 0), e ->> 'nota', null, '{}');
      v_nuevas := v_nuevas + 1;
    exception when others then
      v_omitidas := v_omitidas || jsonb_build_object('inicio', e ->> 'inicio', 'motivo', sqlerrm);
    end;
  end loop;
  update horario.propuesta set estado = 'aceptada', decidida_por = s.actor, decidida_en = clock_timestamp(), contenido = v_cont where id = pr.id;
  perform dispositivos.auditar(s.tenant, s.usuario, 'propuesta.aceptar', 'horario.propuesta:' || pr.id, null,
    jsonb_build_object('asignadas', v_aplicadas, 'nuevas', v_nuevas, 'ajustada', p_ajustada is not null));
  return jsonb_build_object('estado', 'aceptada', 'asignadas', v_aplicadas, 'nuevas', v_nuevas, 'omitidas', v_omitidas, 'publicada', false);
end
$$;

create function api.descartar_propuesta(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  pr horario.propuesta;
begin
  select * into pr from horario.propuesta x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then
    raise exception 'La propuesta no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, pr.sede_id);
  update horario.propuesta set estado = 'descartada', decidida_por = s.actor, decidida_en = clock_timestamp()
   where id = pr.id and estado = 'pendiente';
  perform dispositivos.auditar(s.tenant, s.usuario, 'propuesta.descartar', 'horario.propuesta:' || pr.id, null, '{}'::jsonb);
  return true;
end
$$;

create view api.propuestas with (security_invoker = true) as
  select id, cuadrante_id, sede_id, estado, puntuacion, creada_en, decidida_en, (contenido -> 'resumen') as resumen from horario.propuesta;

-- ---------------------------------------------------------------------------------------------
-- 99. Permisos
-- ---------------------------------------------------------------------------------------------

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname = any (array[
              'guardar_proyecto', 'guardar_plantilla_turno', 'guardar_plantilla_semana', 'guardar_semana_como_plantilla',
              'aplicar_plantilla_semana', 'aplicar_plantilla_turno', 'copiar_semana', 'guardar_rotacion', 'borrar_rotacion',
              'vista_previa_rotacion', 'generar_rotacion', 'guardar_extras_turno', 'publicar_dias', 'detalle_turno',
              'marcar_tarea', 'comentar_turno', 'adjuntar_a_turno', 'borrar_adjunto_turno',
              'fijar_contrato', 'fijar_ajuste', 'fijar_competencias', 'fijar_preferencias', 'contadores', 'contadores_sede',
              'cerrar_semana_horas', 'compensar_bolsa', 'ajustar_bolsa', 'verificar_bolsa', 'sembrar_tipos_ausencia',
              'tipos_ausencia_activos', 'guardar_tipo_ausencia', 'solicitar_ausencia_tipo', 'decidir_serie_ausencia',
              'guardar_plan_devengo', 'devengar_periodo', 'cerrar_anio_saldos', 'caducar_arrastres', 'saldos', 'saldos_sede',
              'ajustar_saldo', 'guardar_festivo', 'borrar_festivo', 'cargar_festivos', 'turnos_abiertos', 'reclamar_turno',
              'retirar_reclamo', 'reclamos_pendientes', 'decidir_reclamo', 'ofrecer_turno', 'aceptar_oferta', 'decidir_oferta',
              'mis_intercambios', 'turnos_para_intercambio', 'guardar_necesidad', 'borrar_necesidad', 'informe_periodo',
              'comprobar_periodo', 'cerrar_periodo', 'reabrir_periodo', 'datos_solver', 'guardar_propuesta', 'aceptar_propuesta',
              'descartar_propuesta'
            ]) loop
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
grant select on all tables in schema api to authenticated;


-- ---------------------------------------------------------------------------------------------
-- 100. Archivos adjuntos de los turnos: cubo privado de Storage. Solo existe donde existe el esquema
--      storage (Supabase); en la base de pruebas sin Storage este bloque no hace nada.
--      Ruta del objeto: <tenant>/<turno_ref>/<uuid>-<nombre>. Se lee lo que esté registrado en
--      horario.turno_adjunto de un turno visible (su RLS decide); se sube solo dentro de la carpeta de la empresa.
-- ---------------------------------------------------------------------------------------------

do $$
begin
  if to_regclass('storage.objects') is null or to_regclass('storage.buckets') is null then
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('adjuntos-turno', 'adjuntos-turno', false, 10485760,
          array['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'text/plain'])
  on conflict (id) do nothing;
  execute 'drop policy if exists adjuntos_turno_leer on storage.objects';
  execute 'drop policy if exists adjuntos_turno_subir on storage.objects';
  execute $p$create policy adjuntos_turno_leer on storage.objects for select to authenticated
    using (bucket_id = 'adjuntos-turno' and exists (select 1 from horario.turno_adjunto a where a.objeto = storage.objects.name))$p$;
  execute $p$create policy adjuntos_turno_subir on storage.objects for insert to authenticated
    with check (bucket_id = 'adjuntos-turno' and case when split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                  then app.en_mi_tenant(split_part(name, '/', 1)::uuid) and app.current_rol() is not null else false end)$p$;
end $$;
