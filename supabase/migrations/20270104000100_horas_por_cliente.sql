-- Bloque HORAS: parte de horas por cliente y servicio, con coste por hora, precio, margen y comparación de horas
-- contratadas frente a trabajadas. Decisiones D-HOR-* de docs/REGISTRO_DE_DECISIONES.md.
--
-- Qué añade (todo en el esquema horas, vocabulario neutro: cliente, servicio, sede, persona):
--  1. Clientes y servicios de la empresa. Un servicio (contrato) pertenece a un cliente y a una sede, tiene vigencia, horas
--     contratadas al mes y, si se quiere, un proyecto de planificación (horario.proyecto) con el que los turnos se imputan solos.
--  2. Imputación de las horas a cada servicio desde dos fuentes: los fichajes reales del libro inalterable (l1.tramos) y los turnos
--     planificados (l4.turnos_vigentes). Un turno se liga a un servicio por el proyecto del turno o por una asignación directa
--     (horas.turno_servicio). Un fichaje toma el servicio del turno al que se ligó (plan.fichaje_turno) o, sin ligadura, del turno que
--     más se le solapa. Lo que no se puede imputar sale como «sin imputar».
--  3. Corrección documentada: el libro no se toca. Una corrección es OTRO registro (horas.correccion), de solo inserción, con motivo
--     obligatorio, que reasigna, añade o quita minutos de un servicio; se deshace con otra corrección, nunca borrándola.
--  4. Tarifas: coste por hora de cada persona (horas.coste_hora, dato sensible de nómina) y precio por hora o importe fijo mensual
--     de cada servicio (horas.tarifa), ambos por versiones con fecha de vigencia y de solo inserción. Importe facturado por mes que la
--     empresa carga a mano (horas.facturado), para comparar el coste de personal con las ventas.
--  5. Informe de rentabilidad (api.horas_informe): horas contratadas, planificadas y trabajadas, desviación con umbral configurable,
--     coste, ingreso y margen por cliente, servicio, sede y mes.
--
-- Reglas que respeta (CLAUDE.md, secciones 4 y 5):
--  a. Todo lleva tenant_id, RLS y política de lectura. La API no escribe en las tablas: toda escritura pasa por funciones SECURITY
--     DEFINER de api que confirman cliente, rol y ámbito con l1.sesion() y llevan la puerta del módulo «rentabilidad».
--  b. Los costes, las tarifas, el facturado y el margen solo los ven el administrador con segundo factor y los roles que el cliente
--     defina en horas.ajuste (por defecto, ninguno más). El operario nunca. El supervisor, solo si el administrador se lo concede, y
--     solo de sus sedes. Se impone con RLS en las tablas y otra vez en la función del informe, que ni siquiera calcula el dinero para
--     quien no tiene permiso. Soporte de plataforma no lee estas tablas (igual que la nómina).
--  c. La cadena de auditoría del cliente anota los cambios de gestión sin guardar los importes: queda quién cambió qué y cuándo, no
--     cuánto cobra o cuesta nadie.

create schema horas;
revoke all on schema horas from public, anon;
grant usage on schema horas to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 1. Módulo
-- ---------------------------------------------------------------------------------------------

insert into core.modulo_catalogo (modulo, nombre, descripcion, clase) values
  ('rentabilidad', 'Parte de horas y rentabilidad por cliente',
   'Clientes y servicios con horas contratadas, imputación de las horas fichadas y planificadas a cada servicio con corrección documentada, coste por hora de las personas, precio por hora o fijo mensual, margen, desviación frente a lo contratado y comparación del coste de personal con las ventas. Precio provisional pendiente de decisión.',
   'funcional');

-- ---------------------------------------------------------------------------------------------
-- 2. Tablas
-- ---------------------------------------------------------------------------------------------

-- Ajustes por empresa: moneda, umbral de desviación, base de las horas y quién ve el dinero.
create table horas.ajuste (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  moneda text not null default 'EUR' check (moneda ~ '^[A-Z]{3}$'),
  umbral_desviacion_pct numeric(5, 2) not null default 10 check (umbral_desviacion_pct between 0 and 100),
  -- fichajes: solo las horas fichadas. turnos: solo las planificadas ya terminadas (para quien no ficha). fichajes_o_turnos: lo
  -- fichado y, donde no hay fichaje, el turno terminado.
  base_horas text not null default 'fichajes' check (base_horas in ('fichajes', 'turnos', 'fichajes_o_turnos')),
  -- Quién ve ingresos, costes agregados y margen. El administrador va siempre; el operario nunca puede estar.
  roles_ver_margen text[] not null default '{admin_tenant}'
    check (roles_ver_margen <@ array['admin_tenant', 'supervisor', 'dispatcher']::text[] and 'admin_tenant' = any (roles_ver_margen)),
  -- Quién ve el coste por hora de cada persona y el detalle por trabajador. Nunca más gente que la que ve el margen.
  roles_ver_coste_trabajador text[] not null default '{admin_tenant}'
    check (roles_ver_coste_trabajador <@ roles_ver_margen and 'admin_tenant' = any (roles_ver_coste_trabajador)),
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid
);

-- Cliente de la empresa. Puede ligarse a un cliente final del módulo de visitas (act.cliente_final) para no teclearlo dos veces.
create table horas.cliente (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 120),
  codigo text check (codigo is null or length(codigo) <= 40),
  cliente_final_id uuid,
  notas text check (notas is null or length(notas) <= 500),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, cliente_final_id) references act.cliente_final (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, nombre),
  unique (tenant_id, cliente_final_id)
);

-- Servicio o contrato de un cliente en una sede.
create table horas.servicio (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  cliente_id uuid not null,
  sede_id uuid not null,
  proyecto_id uuid,
  nombre text not null check (length(btrim(nombre)) between 1 and 120),
  codigo text check (codigo is null or length(codigo) <= 40),
  horas_mes numeric(8, 2) check (horas_mes is null or horas_mes between 0 and 20000),
  vigente_desde date not null,
  vigente_hasta date,
  umbral_desviacion_pct numeric(5, 2) check (umbral_desviacion_pct is null or umbral_desviacion_pct between 0 and 100),
  notas text check (notas is null or length(notas) <= 500),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  check (vigente_hasta is null or vigente_hasta >= vigente_desde),
  foreign key (tenant_id, cliente_id) references horas.cliente (tenant_id, id) on delete restrict,
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, proyecto_id) references horario.proyecto (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, cliente_id, nombre)
);
-- Un proyecto de planificación apunta a un solo servicio: así la imputación de un turno no es ambigua.
create unique index servicio_un_proyecto on horas.servicio (tenant_id, proyecto_id) where proyecto_id is not null;
create index on horas.servicio (tenant_id, sede_id);

-- Asignación directa de un turno publicado a un servicio. Manda sobre el proyecto del turno.
create table horas.turno_servicio (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  turno_ref uuid not null,
  servicio_id uuid not null,
  sede_id uuid not null,
  asignado_por uuid,
  asignado_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, turno_ref),
  foreign key (tenant_id, servicio_id) references horas.servicio (tenant_id, id) on delete restrict
);
create index on horas.turno_servicio (tenant_id, servicio_id);

-- Coste por hora interno de una persona. DATO SENSIBLE de nómina. Versiones de solo inserción: la vigente en una fecha es la de
-- mayor vigente_desde no posterior, y a igualdad la última grabada.
create table horas.coste_hora (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null,
  sede_id uuid,
  vigente_desde date not null,
  coste_hora numeric(10, 4) not null check (coste_hora >= 0 and coste_hora <= 10000),
  motivo text check (motivo is null or length(motivo) <= 200),
  creado_por uuid,
  creado_en timestamptz not null default clock_timestamp()
);
create index on horas.coste_hora (tenant_id, worker_ref, vigente_desde);

-- Precio que la empresa cobra por un servicio: por hora trabajada o importe fijo al mes. Versiones de solo inserción.
create table horas.tarifa (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  servicio_id uuid not null,
  tipo text not null check (tipo in ('hora', 'fijo_mensual')),
  importe numeric(12, 4) not null check (importe >= 0 and importe <= 10000000),
  vigente_desde date not null,
  motivo text check (motivo is null or length(motivo) <= 200),
  creado_por uuid,
  creado_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, servicio_id) references horas.servicio (tenant_id, id) on delete restrict
);
create index on horas.tarifa (tenant_id, servicio_id, vigente_desde);

-- Importe facturado de un servicio en un mes, cargado por la empresa. De solo inserción: el último registro de cada servicio y mes
-- es el vigente; retirarlo es otro registro.
create table horas.facturado (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  servicio_id uuid not null,
  mes date not null check (extract(day from mes) = 1),
  importe numeric(14, 2) check (importe is null or importe >= 0),
  retirada boolean not null default false,
  referencia text check (referencia is null or length(referencia) <= 60),
  nota text check (nota is null or length(nota) <= 200),
  creado_por uuid,
  creado_en timestamptz not null default clock_timestamp(),
  check (retirada or importe is not null),
  foreign key (tenant_id, servicio_id) references horas.servicio (tenant_id, id) on delete restrict
);
create index on horas.facturado (tenant_id, servicio_id, mes);

-- Corrección de la imputación. NO altera el libro ni los turnos: suma o resta minutos a un servicio en un día de una persona. Un
-- grupo reúne las filas de una misma corrección (reasignar son dos filas, una que resta y otra que suma). Se deshace con otro grupo
-- de tipo «reversion» que apunta al corregido.
create table horas.correccion (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  grupo uuid not null,
  tipo text not null check (tipo in ('reasignar', 'anadir', 'quitar', 'reversion')),
  worker_ref uuid not null,
  sede_id uuid,
  fecha date not null,
  servicio_id uuid,
  minutos numeric(8, 2) not null check (minutos <> 0 and minutos between -1440 and 1440),
  motivo text not null check (length(btrim(motivo)) between 5 and 300),
  revierte_grupo uuid,
  creado_por uuid,
  creado_en timestamptz not null default clock_timestamp(),
  check ((tipo = 'reversion') = (revierte_grupo is not null)),
  foreign key (tenant_id, servicio_id) references horas.servicio (tenant_id, id) on delete restrict
);
create index on horas.correccion (tenant_id, fecha);
create index on horas.correccion (tenant_id, grupo);
create index on horas.correccion (tenant_id, worker_ref, fecha);

-- De solo inserción: tarifas, costes, facturado y correcciones no se modifican ni se borran.
create function horas.rechazar_modificacion() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  raise exception 'La tabla % es de solo inserción: se corrige con otro registro', tg_table_name using errcode = '42501';
end
$$;
do $$
declare t text;
begin
  foreach t in array array['coste_hora', 'tarifa', 'facturado', 'correccion'] loop
    execute format('create trigger solo_insercion_fila before update or delete on horas.%I for each row execute function horas.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on horas.%I for each statement execute function horas.rechazar_modificacion()', t);
  end loop;
end $$;

-- Auditoría de gestión en la cadena del cliente. Los importes no entran: solo quién, qué y desde cuándo.
create trigger auditar after insert or update or delete on horas.ajuste
  for each row execute function ledger.auditar_core('tenant_id', 'moneda', 'umbral_desviacion_pct', 'base_horas', 'roles_ver_margen', 'roles_ver_coste_trabajador');
create trigger auditar after insert or update or delete on horas.cliente
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'activo', 'cliente_final_id');
create trigger auditar after insert or update or delete on horas.servicio
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'cliente_id', 'sede_id', 'proyecto_id', 'horas_mes', 'vigente_desde', 'vigente_hasta', 'activo');
create trigger auditar after insert or update or delete on horas.coste_hora
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'worker_ref', 'vigente_desde');
create trigger auditar after insert or update or delete on horas.tarifa
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'servicio_id', 'tipo', 'vigente_desde');
create trigger auditar after insert or update or delete on horas.facturado
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'servicio_id', 'mes', 'retirada');
create trigger auditar after insert or update or delete on horas.correccion
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'grupo', 'tipo', 'worker_ref', 'fecha', 'servicio_id', 'minutos');
create trigger auditar after insert or update or delete on horas.turno_servicio
  for each row execute function ledger.auditar_core('tenant_id', 'turno_ref', 'servicio_id');

-- ---------------------------------------------------------------------------------------------
-- 3. Permisos de lectura (los usan las políticas) y de sesión (los usa la API)
-- ---------------------------------------------------------------------------------------------

-- Quien lee dinero: el administrador con segundo factor y los roles que el cliente haya concedido. p_clase: margen o coste.
create function horas.rol_autorizado(p_clase text) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_rol core.rol := app.current_rol();
begin
  if v_rol = 'admin_tenant' then
    return app.tiene_mfa();
  end if;
  if v_rol in ('supervisor', 'dispatcher') then
    return coalesce((select (case p_clase when 'margen' then a.roles_ver_margen else a.roles_ver_coste_trabajador end) @> array[v_rol::text]
                       from horas.ajuste a where a.tenant_id = app.current_tenant_id()), false);
  end if;
  return false;
end
$$;

-- Una sede cae en el ámbito de quien consulta: el administrador y el dispatcher ven todas; el supervisor, las suyas.
create function horas.sede_visible(p_sede uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select case app.current_rol()
           when 'admin_tenant' then true
           when 'dispatcher' then true
           when 'supervisor' then coalesce(p_sede = any (app.current_sedes()), false)
           else false end
$$;

create function horas.sede_de_servicio(p_tenant uuid, p_servicio uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select s.sede_id from horas.servicio s where s.tenant_id = p_tenant and s.id = p_servicio and p_tenant = app.current_tenant_id() $$;

-- Lo mismo con la sesión ya confirmada contra la tabla de roles (la API).
create function horas.permiso(s l1.sesion, p_clase text) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if s.rol = 'admin_tenant' then
    return coalesce(s.mfa, false);
  end if;
  if s.rol in ('supervisor', 'dispatcher') then
    return coalesce((select (case p_clase when 'margen' then a.roles_ver_margen else a.roles_ver_coste_trabajador end) @> array[s.rol::text]
                       from horas.ajuste a where a.tenant_id = s.tenant), false);
  end if;
  return false;
end
$$;

create function horas.exigir_permiso(s l1.sesion, p_clase text) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if not horas.permiso(s, p_clase) then
    raise exception 'No tienes permiso para ver ni editar importes de este tipo' using errcode = '42501';
  end if;
end
$$;

-- Quien gestiona clientes, servicios y correcciones: administrador con segundo factor o supervisor, este solo en sus sedes.
create function horas.exigir_gestion_sede(s l1.sesion, p_sede uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform l1.exigir_gestion(s);
  if s.rol = 'supervisor' and not coalesce(p_sede = any (s.sedes), false) then
    raise exception 'La sede está fuera de tu ámbito' using errcode = '42501';
  end if;
end
$$;

-- Ajustes del cliente. Se crean con sus valores por defecto la primera vez que alguien los necesita.
create function horas.ajuste_de(p_tenant uuid) returns horas.ajuste
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a horas.ajuste;
begin
  insert into horas.ajuste (tenant_id) values (p_tenant) on conflict (tenant_id) do nothing;
  select * into a from horas.ajuste x where x.tenant_id = p_tenant;
  return a;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. RLS y permisos: solo lectura para la API
-- ---------------------------------------------------------------------------------------------

revoke all on all tables in schema horas from public, anon, authenticated, service_role;
grant select on all tables in schema horas to authenticated;

alter table horas.ajuste enable row level security;
alter table horas.cliente enable row level security;
alter table horas.servicio enable row level security;
alter table horas.turno_servicio enable row level security;
alter table horas.coste_hora enable row level security;
alter table horas.tarifa enable row level security;
alter table horas.facturado enable row level security;
alter table horas.correccion enable row level security;

-- Datos de gestión sin dinero ni nombres: administrador, supervisor y dispatcher del cliente. El operario no lee nada.
create policy ajuste_leer on horas.ajuste for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() in ('admin_tenant', 'supervisor', 'dispatcher'));
create policy cliente_leer on horas.cliente for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() in ('admin_tenant', 'supervisor', 'dispatcher'));
create policy servicio_leer on horas.servicio for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() in ('admin_tenant', 'supervisor', 'dispatcher') and horas.sede_visible(sede_id));
create policy turno_servicio_leer on horas.turno_servicio for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() in ('admin_tenant', 'supervisor', 'dispatcher') and horas.sede_visible(sede_id));
create policy correccion_leer on horas.correccion for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() in ('admin_tenant', 'supervisor', 'dispatcher') and horas.sede_visible(sede_id));

-- Dinero: solo los roles autorizados, y de las sedes de su ámbito.
create policy coste_leer on horas.coste_hora for select to authenticated
  using (app.en_mi_tenant(tenant_id) and horas.rol_autorizado('coste') and horas.sede_visible(sede_id));
create policy tarifa_leer on horas.tarifa for select to authenticated
  using (app.en_mi_tenant(tenant_id) and horas.rol_autorizado('margen') and horas.sede_visible(horas.sede_de_servicio(tenant_id, servicio_id)));
create policy facturado_leer on horas.facturado for select to authenticated
  using (app.en_mi_tenant(tenant_id) and horas.rol_autorizado('margen') and horas.sede_visible(horas.sede_de_servicio(tenant_id, servicio_id)));

-- ---------------------------------------------------------------------------------------------
-- 5. Cálculo (internas: la API no las ejecuta)
-- ---------------------------------------------------------------------------------------------

create type horas.fila as (
  clase text,           -- trabajada | planificada
  worker_ref uuid,
  sede_trab uuid,       -- sede de la persona
  fecha date,           -- día local de la sede de la persona
  servicio_id uuid,     -- nulo: sin imputar
  origen text,          -- fichaje | turno | correccion
  minutos numeric,
  turno_ref uuid,
  evento_id uuid,
  correccion_id uuid
);

-- Servicio al que va un turno: la asignación directa y, sin ella, el servicio del proyecto del turno.
create function horas.servicio_de_turno(p_tenant uuid, p_turno uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(
    (select ts.servicio_id from horas.turno_servicio ts where ts.tenant_id = p_tenant and ts.turno_ref = p_turno),
    (select sv.id from horario.turno_extra te join horas.servicio sv on sv.tenant_id = te.tenant_id and sv.proyecto_id = te.proyecto_id
      where te.tenant_id = p_tenant and te.turno_ref = p_turno))
$$;

-- Las horas de un periodo, ya imputadas, una fila por tramo, turno o corrección. El día es el de la fecha local de inicio en la sede de la
-- persona: un turno de noche cuenta entero en el día en que empieza (D-HOR-6).
create function horas.filas(p_tenant uuid, p_desde date, p_hasta date, p_base text) returns setof horas.fila
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_i timestamptz := (p_desde - 2)::timestamp at time zone 'UTC';
  v_f timestamptz := (p_hasta + 3)::timestamp at time zone 'UTC';
begin
  return query
  with trab as (
    select t.worker_ref, t.sede_id, coalesce(s.zona_horaria, 'UTC') as tz
      from core.trabajador t left join core.sede s on s.tenant_id = t.tenant_id and s.id = t.sede_id
     where t.tenant_id = p_tenant
  ), tur as (
    select v.turno_ref, v.worker_ref, v.inicio, v.fin, v.descanso_min, tr.sede_id, tr.tz,
           (v.inicio at time zone tr.tz)::date as fecha,
           horas.servicio_de_turno(p_tenant, v.turno_ref) as servicio_id
      from l4.turnos_vigentes(p_tenant) v join trab tr on tr.worker_ref = v.worker_ref
     where v.inicio >= v_i and v.inicio < v_f
  ), quien as (
    select distinct e.worker_ref from ledger.evento e
     where e.tenant_id = p_tenant and e.t_wall >= v_i and e.t_wall < v_f and e.worker_ref is not null
  ), tra as (
    select w.worker_ref, tr.sede_id, tr.tz, x.entrada_event_id, x.inicio, x.fin, x.duracion_s, x.computa
      from quien w join trab tr on tr.worker_ref = w.worker_ref
     cross join lateral l1.tramos(p_tenant, w.worker_ref, v_i, v_f) x
     where x.fin is not null and x.entrada_event_id is not null
  ), tra2 as (
    select a.*,
           coalesce(
             (select ft.turno_ref from plan.fichaje_turno ft where ft.tenant_id = p_tenant and ft.event_id = a.entrada_event_id limit 1),
             (select u.turno_ref from tur u
               where u.worker_ref = a.worker_ref and u.inicio < a.fin and u.fin > a.inicio
               order by extract(epoch from least(u.fin, a.fin) - greatest(u.inicio, a.inicio)) desc, u.inicio
               limit 1)) as turno_ref
      from tra a
  ), todas as (
    -- Fichajes reales que computan.
    select 'trabajada'::text as clase, a.worker_ref, a.sede_id as sede_trab, (a.inicio at time zone a.tz)::date as fecha,
           horas.servicio_de_turno(p_tenant, a.turno_ref) as servicio_id, 'fichaje'::text as origen,
           (a.duracion_s / 60.0)::numeric as minutos, a.turno_ref, a.entrada_event_id as evento_id, null::uuid as correccion_id
      from tra2 a where a.computa and p_base in ('fichajes', 'fichajes_o_turnos')
    union all
    -- Turnos ya terminados, cuando la base lo pide y, en la mixta, solo donde no hubo fichaje ligado al turno.
    select 'trabajada', u.worker_ref, u.sede_id, u.fecha, u.servicio_id, 'turno',
           greatest(0, extract(epoch from u.fin - u.inicio) / 60.0 - u.descanso_min)::numeric, u.turno_ref, null::uuid, null::uuid
      from tur u
     where u.fin <= clock_timestamp()
       and (p_base = 'turnos' or (p_base = 'fichajes_o_turnos' and not exists (select 1 from tra2 a where a.turno_ref = u.turno_ref)))
    union all
    -- Lo planificado, termine o no.
    select 'planificada', u.worker_ref, u.sede_id, u.fecha, u.servicio_id, 'turno',
           greatest(0, extract(epoch from u.fin - u.inicio) / 60.0 - u.descanso_min)::numeric, u.turno_ref, null::uuid, null::uuid
      from tur u
    union all
    -- Correcciones documentadas.
    select 'trabajada', c.worker_ref, c.sede_id, c.fecha, c.servicio_id, 'correccion', c.minutos, null::uuid, null::uuid, c.id
      from horas.correccion c where c.tenant_id = p_tenant and c.fecha between p_desde - 1 and p_hasta + 1
  )
  select t.clase, t.worker_ref, t.sede_trab, t.fecha, t.servicio_id, t.origen, t.minutos, t.turno_ref, t.evento_id, t.correccion_id
    from todas t where t.fecha between p_desde and p_hasta and t.minutos <> 0;
end
$$;

-- Informe de rentabilidad. p_dinero activa ingresos, costes y margen; p_trabajador, el detalle por persona. La API decide los dos
-- según el permiso de quien llama: sin p_dinero no se calcula ni un importe.
create function horas.informe(p_tenant uuid, p_desde date, p_hasta date, p_sedes uuid[], p_sede uuid, p_cliente uuid, p_servicio uuid,
                              p_dinero boolean, p_trabajador boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  aj horas.ajuste := horas.ajuste_de(p_tenant);
  v_filas jsonb;
  v_srv jsonb;
  v_tra jsonb;
begin
  with f0 as (
    select * from horas.filas(p_tenant, p_desde, p_hasta, aj.base_horas)
  ), f1 as (
    select f.*, coalesce(sv.sede_id, f.sede_trab) as sede, sv.cliente_id, date_trunc('month', f.fecha)::date as mes
      from f0 f left join horas.servicio sv on sv.tenant_id = p_tenant and sv.id = f.servicio_id
  ), f2 as (
    select * from f1
     where (p_sedes is null or sede = any (p_sedes)) and (p_sede is null or sede = p_sede)
       and (p_servicio is null or servicio_id = p_servicio) and (p_cliente is null or cliente_id = p_cliente)
  ), v as (
    select f.servicio_id, f.sede, f.mes, f.worker_ref, f.minutos,
           c.coste_hora, case when t.tipo = 'hora' then f.minutos / 60.0 * t.importe end as ingreso_hora
      from f2 f
      left join lateral (select x.coste_hora from horas.coste_hora x
                          where p_dinero and x.tenant_id = p_tenant and x.worker_ref = f.worker_ref and x.vigente_desde <= f.fecha
                          order by x.vigente_desde desc, x.creado_en desc limit 1) c on true
      left join lateral (select y.tipo, y.importe from horas.tarifa y
                          where p_dinero and f.servicio_id is not null and y.tenant_id = p_tenant and y.servicio_id = f.servicio_id
                            and y.vigente_desde <= f.fecha
                          order by y.vigente_desde desc, y.creado_en desc limit 1) t on true
     where f.clase = 'trabajada'
  ), g_trab as (
    select servicio_id, sede, mes, sum(minutos) as min_trab,
           sum(minutos / 60.0 * coste_hora) filter (where coste_hora is not null) as coste,
           sum(minutos) filter (where coste_hora is null and p_dinero) as min_sin_coste,
           sum(ingreso_hora) as ingreso_hora
      from v group by 1, 2, 3
  ), g_plan as (
    select servicio_id, sede, mes, sum(minutos) as min_plan from f2 where clase = 'planificada' group by 1, 2, 3
  ), dias as (
    select sv.id as servicio_id, sv.sede_id as sede, d::date as dia, date_trunc('month', d)::date as mes,
           extract(day from (date_trunc('month', d) + interval '1 month' - interval '1 day'))::int as dim,
           sv.horas_mes, (clock_timestamp() at time zone coalesce(sd.zona_horaria, 'UTC'))::date as hoy
      from horas.servicio sv
      join core.sede sd on sd.tenant_id = sv.tenant_id and sd.id = sv.sede_id
     cross join lateral generate_series(greatest(p_desde, sv.vigente_desde)::timestamp,
                                        least(p_hasta, coalesce(sv.vigente_hasta, p_hasta))::timestamp, interval '1 day') d
     where sv.tenant_id = p_tenant and (p_sedes is null or sv.sede_id = any (p_sedes)) and (p_sede is null or sv.sede_id = p_sede)
       and (p_servicio is null or sv.id = p_servicio) and (p_cliente is null or sv.cliente_id = p_cliente)
  ), g_dias as (
    select d.servicio_id, d.sede, d.mes,
           sum(d.horas_mes / d.dim) as contratadas,
           sum(d.horas_mes / d.dim) filter (where d.dia <= d.hoy) as contratadas_fecha,
           sum(t.importe / d.dim) filter (where t.tipo = 'fijo_mensual') as ingreso_fijo
      from dias d
      left join lateral (select y.tipo, y.importe from horas.tarifa y
                          where p_dinero and y.tenant_id = p_tenant and y.servicio_id = d.servicio_id and y.vigente_desde <= d.dia
                          order by y.vigente_desde desc, y.creado_en desc limit 1) t on true
     group by 1, 2, 3
  ), g_fact as (
    select x.servicio_id, sv.sede_id as sede, x.mes, x.importe as facturado
      from (select distinct on (fa.servicio_id, fa.mes) fa.servicio_id, fa.mes, fa.importe, fa.retirada
              from horas.facturado fa
             where p_dinero and fa.tenant_id = p_tenant and fa.mes between date_trunc('month', p_desde)::date and p_hasta
             order by fa.servicio_id, fa.mes, fa.creado_en desc, fa.id desc) x
      join horas.servicio sv on sv.tenant_id = p_tenant and sv.id = x.servicio_id
     where not x.retirada and (p_sedes is null or sv.sede_id = any (p_sedes)) and (p_sede is null or sv.sede_id = p_sede)
       and (p_servicio is null or sv.id = p_servicio) and (p_cliente is null or sv.cliente_id = p_cliente)
  ), claves as (
    select servicio_id, sede, mes from g_trab union select servicio_id, sede, mes from g_plan
    union select servicio_id, sede, mes from g_dias union select servicio_id, sede, mes from g_fact
  ), filas as (
    select k.servicio_id, k.sede, k.mes,
           coalesce(gt.min_trab, 0) / 60.0 as horas_trab, coalesce(gp.min_plan, 0) / 60.0 as horas_plan,
           coalesce(gd.contratadas, 0) as horas_contr, coalesce(gd.contratadas_fecha, 0) as horas_contr_fecha,
           coalesce(gt.coste, 0) as coste, coalesce(gt.min_sin_coste, 0) / 60.0 as horas_sin_coste,
           coalesce(gt.ingreso_hora, 0) + coalesce(gd.ingreso_fijo, 0) as ingreso, gf.facturado
      from claves k
      left join g_trab gt on gt.servicio_id is not distinct from k.servicio_id and gt.sede = k.sede and gt.mes = k.mes
      left join g_plan gp on gp.servicio_id is not distinct from k.servicio_id and gp.sede = k.sede and gp.mes = k.mes
      left join g_dias gd on gd.servicio_id is not distinct from k.servicio_id and gd.sede = k.sede and gd.mes = k.mes
      left join g_fact gf on gf.servicio_id is not distinct from k.servicio_id and gf.sede = k.sede and gf.mes = k.mes
  ), srv as (
    select r.servicio_id, r.sede,
           sum(r.horas_trab) as horas_trab, sum(r.horas_plan) as horas_plan, sum(r.horas_contr) as horas_contr,
           sum(r.horas_contr_fecha) as horas_contr_fecha, sum(r.coste) as coste, sum(r.horas_sin_coste) as horas_sin_coste,
           sum(r.ingreso) as ingreso, sum(r.facturado) as facturado, count(r.facturado) as meses_facturados
      from filas r group by 1, 2
  ), srv2 as (
    select s.*, sv.nombre as servicio, sv.cliente_id, cl.nombre as cliente, sd.nombre as sede_nombre,
           coalesce(sv.umbral_desviacion_pct, aj.umbral_desviacion_pct) as umbral,
           case when s.horas_contr_fecha > 0 then round((s.horas_trab - s.horas_contr_fecha) / s.horas_contr_fecha * 100, 1) end as desviacion_pct,
           case when p_dinero then (select jsonb_build_object('tipo', y.tipo, 'importe', y.importe)
                                      from horas.tarifa y where y.tenant_id = p_tenant and y.servicio_id = s.servicio_id and y.vigente_desde <= p_hasta
                                     order by y.vigente_desde desc, y.creado_en desc limit 1) end as tarifa
      from srv s
      left join horas.servicio sv on sv.tenant_id = p_tenant and sv.id = s.servicio_id
      left join horas.cliente cl on cl.tenant_id = p_tenant and cl.id = sv.cliente_id
      left join core.sede sd on sd.tenant_id = p_tenant and sd.id = s.sede
  )
  select
    (select coalesce(jsonb_agg(
        jsonb_build_object('servicio_id', r.servicio_id, 'sede_id', r.sede, 'mes', r.mes,
                           'horas_trabajadas', round(r.horas_trab, 2), 'horas_planificadas', round(r.horas_plan, 2),
                           'horas_contratadas', round(r.horas_contr, 2))
        || case when p_dinero then jsonb_build_object('coste', round(r.coste, 2), 'ingreso', round(r.ingreso, 2),
                                                     'margen', round(r.ingreso - r.coste, 2), 'facturado', r.facturado,
                                                     'horas_sin_coste', round(r.horas_sin_coste, 2)) else '{}'::jsonb end
        order by r.mes, r.servicio_id), '[]'::jsonb) from filas r),
    (select coalesce(jsonb_agg(
        jsonb_build_object('servicio_id', s.servicio_id, 'servicio', s.servicio, 'cliente_id', s.cliente_id, 'cliente', s.cliente,
                           'sede_id', s.sede, 'sede', s.sede_nombre,
                           'horas_contratadas', round(s.horas_contr, 2), 'horas_contratadas_a_fecha', round(s.horas_contr_fecha, 2),
                           'horas_planificadas', round(s.horas_plan, 2), 'horas_trabajadas', round(s.horas_trab, 2),
                           'desviacion_pct', s.desviacion_pct, 'umbral_pct', s.umbral,
                           'alerta', case when s.servicio_id is null then 'sin_servicio'
                                          when s.horas_contr = 0 then 'sin_contrato'
                                          when s.horas_contr_fecha = 0 then 'sin_datos'
                                          when s.desviacion_pct > s.umbral then 'sobre'
                                          when s.desviacion_pct < -s.umbral then 'bajo'
                                          else 'ok' end)
        || case when p_dinero then jsonb_build_object(
             'coste', round(s.coste, 2), 'ingreso', round(s.ingreso, 2), 'margen', round(s.ingreso - s.coste, 2),
             'margen_pct', case when s.ingreso > 0 then round((s.ingreso - s.coste) / s.ingreso * 100, 1) end,
             'facturado', s.facturado, 'meses_facturados', s.meses_facturados,
             'coste_sobre_ventas_pct', case when coalesce(s.facturado, 0) > 0 then round(s.coste / s.facturado * 100, 1) end,
             'horas_sin_coste', round(s.horas_sin_coste, 2), 'coste_incompleto', s.horas_sin_coste > 0,
             'sin_tarifa', s.servicio_id is not null and s.tarifa is null, 'tarifa', s.tarifa) else '{}'::jsonb end
        order by s.cliente nulls last, s.servicio nulls last), '[]'::jsonb) from srv2 s),
    (select case when p_trabajador then coalesce(jsonb_agg(
        jsonb_build_object('servicio_id', d.servicio_id, 'worker_ref', d.worker_ref,
                           'nombre', core.nombre_de((select t.id from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = d.worker_ref)),
                           'horas', round(d.minutos / 60.0, 2), 'coste', round(d.coste, 2), 'horas_sin_coste', round(d.min_sin_coste / 60.0, 2))
        order by d.servicio_id nulls last, d.worker_ref), '[]'::jsonb) end
       from (select servicio_id, worker_ref, sum(minutos) as minutos, sum(minutos / 60.0 * coste_hora) filter (where coste_hora is not null) as coste,
                    sum(minutos) filter (where coste_hora is null) as min_sin_coste
               from v group by 1, 2) d)
  into v_filas, v_srv, v_tra;

  return jsonb_build_object(
    'periodo', jsonb_build_object('desde', p_desde, 'hasta', p_hasta), 'moneda', aj.moneda, 'base_horas', aj.base_horas,
    'umbral_pct', aj.umbral_desviacion_pct, 'servicios', v_srv, 'meses', v_filas)
    || case when p_trabajador then jsonb_build_object('trabajadores', v_tra) else '{}'::jsonb end;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. API: configuración y maestros
-- ---------------------------------------------------------------------------------------------

create function api.horas_mis_permisos() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform horas.ajuste_de(s.tenant);
  return jsonb_build_object(
    'informe', (s.rol = 'admin_tenant' and s.mfa) or s.rol in ('supervisor', 'dispatcher'),
    'gestion', (s.rol = 'admin_tenant' and s.mfa) or s.rol = 'supervisor',
    'margen', horas.permiso(s, 'margen'),
    'coste_trabajador', horas.permiso(s, 'coste'),
    'ajustes', s.rol = 'admin_tenant' and s.mfa);
end
$$;

create function api.horas_ajuste() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if s.rol not in ('admin_tenant', 'supervisor', 'dispatcher') then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  return to_jsonb(horas.ajuste_de(s.tenant)) - 'tenant_id' - 'actualizado_por';
end
$$;

create function api.horas_guardar_ajuste(p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a horas.ajuste;
  v_margen text[];
  v_coste text[];
begin
  perform app.exigir_modulo('rentabilidad');
  perform l1.exigir_admin_mfa(s);
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Ajustes mal formados' using errcode = '22023';
  end if;
  a := horas.ajuste_de(s.tenant);
  if p ? 'roles_ver_margen' then
    if jsonb_typeof(p -> 'roles_ver_margen') <> 'array' then raise exception 'Los roles deben ser una lista' using errcode = '22023'; end if;
    select coalesce(array_agg(distinct x), '{}') into v_margen from jsonb_array_elements_text(p -> 'roles_ver_margen') x;
    if exists (select 1 from unnest(v_margen) r where r not in ('admin_tenant', 'supervisor', 'dispatcher')) then
      raise exception 'Solo el administrador, el supervisor y el dispatcher pueden ver importes: el operario nunca' using errcode = '22023';
    end if;
    v_margen := array(select distinct r from unnest(v_margen || array['admin_tenant']) r order by r);
  else
    v_margen := a.roles_ver_margen;
  end if;
  if p ? 'roles_ver_coste_trabajador' then
    if jsonb_typeof(p -> 'roles_ver_coste_trabajador') <> 'array' then raise exception 'Los roles deben ser una lista' using errcode = '22023'; end if;
    select coalesce(array_agg(distinct x), '{}') into v_coste from jsonb_array_elements_text(p -> 'roles_ver_coste_trabajador') x;
    v_coste := array(select distinct r from unnest(v_coste || array['admin_tenant']) r order by r);
  else
    v_coste := a.roles_ver_coste_trabajador;
  end if;
  if not (v_coste <@ v_margen) then
    raise exception 'Quien ve el coste por persona debe poder ver también los márgenes' using errcode = '22023';
  end if;
  update horas.ajuste set
    moneda = coalesce(upper(p ->> 'moneda'), moneda),
    umbral_desviacion_pct = coalesce((p ->> 'umbral_desviacion_pct')::numeric, umbral_desviacion_pct),
    base_horas = coalesce(p ->> 'base_horas', base_horas),
    roles_ver_margen = v_margen, roles_ver_coste_trabajador = v_coste,
    actualizado_en = now(), actualizado_por = s.usuario
   where tenant_id = s.tenant;
  return to_jsonb(horas.ajuste_de(s.tenant)) - 'tenant_id' - 'actualizado_por';
end
$$;

create function api.horas_guardar_cliente(p_id uuid, p_nombre text, p_codigo text default null, p_cliente_final uuid default null,
                                          p_notas text default null, p_activo boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  perform app.exigir_modulo('rentabilidad');
  perform l1.exigir_gestion(s);
  if p_cliente_final is not null and not exists (select 1 from act.cliente_final c where c.tenant_id = s.tenant and c.id = p_cliente_final) then
    raise exception 'El cliente final no pertenece a la empresa' using errcode = '42501';
  end if;
  if p_id is not null and not exists (select 1 from horas.cliente c where c.tenant_id = s.tenant and c.id = p_id) then
    raise exception 'El cliente no existe' using errcode = '42501';
  end if;
  insert into horas.cliente (id, tenant_id, nombre, codigo, cliente_final_id, notas, activo)
  values (v_id, s.tenant, btrim(p_nombre), nullif(btrim(p_codigo), ''), p_cliente_final, nullif(btrim(p_notas), ''), coalesce(p_activo, true))
  on conflict (id) do update set nombre = excluded.nombre, codigo = excluded.codigo, cliente_final_id = excluded.cliente_final_id,
                                notas = excluded.notas, activo = excluded.activo;
  return v_id;
end
$$;

-- Crea un cliente por cada cliente final del módulo de visitas que aún no lo tenga. Devuelve cuántos creó.
create function api.horas_importar_clientes() returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_n int;
begin
  perform app.exigir_modulo('rentabilidad');
  perform l1.exigir_gestion(s);
  with nuevos as (
    insert into horas.cliente (tenant_id, nombre, cliente_final_id, notas, activo)
    select c.tenant_id, c.nombre, c.id, c.notas, c.activo from act.cliente_final c
     where c.tenant_id = s.tenant
       and not exists (select 1 from horas.cliente h where h.tenant_id = c.tenant_id and (h.cliente_final_id = c.id or h.nombre = c.nombre))
    returning 1)
  select count(*) into v_n from nuevos;
  return v_n;
end
$$;

create function api.horas_guardar_servicio(p jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  v_sede uuid := (p ->> 'sede_id')::uuid;
  v_previa horas.servicio;
begin
  perform app.exigir_modulo('rentabilidad');
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Servicio mal formado' using errcode = '22023';
  end if;
  perform horas.exigir_gestion_sede(s, v_sede);
  if p ->> 'id' is not null then
    select * into v_previa from horas.servicio x where x.tenant_id = s.tenant and x.id = v_id;
    if not found then raise exception 'El servicio no existe' using errcode = '42501'; end if;
    perform horas.exigir_gestion_sede(s, v_previa.sede_id);
  end if;
  if not exists (select 1 from horas.cliente c where c.tenant_id = s.tenant and c.id = (p ->> 'cliente_id')::uuid) then
    raise exception 'El cliente no pertenece a la empresa' using errcode = '42501';
  end if;
  insert into horas.servicio (id, tenant_id, cliente_id, sede_id, proyecto_id, nombre, codigo, horas_mes, vigente_desde, vigente_hasta,
                              umbral_desviacion_pct, notas, activo)
  values (v_id, s.tenant, (p ->> 'cliente_id')::uuid, v_sede, (p ->> 'proyecto_id')::uuid, btrim(p ->> 'nombre'),
          nullif(btrim(p ->> 'codigo'), ''), (p ->> 'horas_mes')::numeric, (p ->> 'vigente_desde')::date, (p ->> 'vigente_hasta')::date,
          (p ->> 'umbral_desviacion_pct')::numeric, nullif(btrim(p ->> 'notas'), ''), coalesce((p ->> 'activo')::boolean, true))
  on conflict (id) do update set cliente_id = excluded.cliente_id, sede_id = excluded.sede_id, proyecto_id = excluded.proyecto_id,
    nombre = excluded.nombre, codigo = excluded.codigo, horas_mes = excluded.horas_mes, vigente_desde = excluded.vigente_desde,
    vigente_hasta = excluded.vigente_hasta, umbral_desviacion_pct = excluded.umbral_desviacion_pct, notas = excluded.notas,
    activo = excluded.activo;
  return v_id;
end
$$;

-- Asignación directa de un turno publicado a un servicio. Con p_servicio nulo se quita y el turno vuelve a seguir a su proyecto.
create function api.horas_asignar_turno(p_turno_ref uuid, p_servicio uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_turno l4.turno_asignado;
  v_sede uuid;
begin
  perform app.exigir_modulo('rentabilidad');
  select * into v_turno from l4.turnos_vigentes(s.tenant) t where t.turno_ref = p_turno_ref;
  if not found then
    raise exception 'El turno no existe en el cuadrante vigente' using errcode = '42501';
  end if;
  perform horas.exigir_gestion_sede(s, v_turno.sede_id);
  if p_servicio is null then
    delete from horas.turno_servicio where tenant_id = s.tenant and turno_ref = p_turno_ref;
    return true;
  end if;
  select sv.sede_id into v_sede from horas.servicio sv where sv.tenant_id = s.tenant and sv.id = p_servicio;
  if not found then
    raise exception 'El servicio no pertenece a la empresa' using errcode = '42501';
  end if;
  insert into horas.turno_servicio (tenant_id, turno_ref, servicio_id, sede_id, asignado_por)
  values (s.tenant, p_turno_ref, p_servicio, v_turno.sede_id, s.usuario)
  on conflict (tenant_id, turno_ref) do update set servicio_id = excluded.servicio_id, sede_id = excluded.sede_id,
                                                   asignado_por = excluded.asignado_por, asignado_en = clock_timestamp();
  return true;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. API: tarifas, costes y facturado (dinero: solo quien tenga permiso)
-- ---------------------------------------------------------------------------------------------

create function api.horas_guardar_tarifa(p_servicio uuid, p_tipo text, p_importe numeric, p_desde date, p_motivo text default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_sede uuid;
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('rentabilidad');
  perform horas.exigir_permiso(s, 'margen');
  select sv.sede_id into v_sede from horas.servicio sv where sv.tenant_id = s.tenant and sv.id = p_servicio;
  if not found then
    raise exception 'El servicio no pertenece a la empresa' using errcode = '42501';
  end if;
  if s.rol = 'supervisor' and not coalesce(v_sede = any (s.sedes), false) then
    raise exception 'La sede está fuera de tu ámbito' using errcode = '42501';
  end if;
  if p_desde is null then
    raise exception 'Indica desde qué fecha vale la tarifa' using errcode = '22023';
  end if;
  insert into horas.tarifa (id, tenant_id, servicio_id, tipo, importe, vigente_desde, motivo, creado_por)
  values (v_id, s.tenant, p_servicio, p_tipo, p_importe, p_desde, nullif(btrim(p_motivo), ''), s.usuario);
  return v_id;
end
$$;

create function api.horas_guardar_coste(p_worker_ref uuid, p_coste_hora numeric, p_desde date, p_motivo text default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_sede uuid;
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('rentabilidad');
  perform horas.exigir_permiso(s, 'coste');
  select t.sede_id into v_sede from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
  if not found then
    raise exception 'La persona no pertenece a la empresa' using errcode = '42501';
  end if;
  if s.rol = 'supervisor' and not coalesce(v_sede = any (s.sedes), false) then
    raise exception 'La persona está fuera de tu ámbito' using errcode = '42501';
  end if;
  if p_desde is null then
    raise exception 'Indica desde qué fecha vale el coste' using errcode = '22023';
  end if;
  insert into horas.coste_hora (id, tenant_id, worker_ref, sede_id, vigente_desde, coste_hora, motivo, creado_por)
  values (v_id, s.tenant, p_worker_ref, v_sede, p_desde, p_coste_hora, nullif(btrim(p_motivo), ''), s.usuario);
  return v_id;
end
$$;

-- Carga masiva de costes por hora: [{worker_ref, coste_hora, desde, motivo}]. Todo o nada.
create function api.horas_importar_costes(p jsonb) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r jsonb;
  v_n int := 0;
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 2000 then
    raise exception 'La carga debe ser una lista de hasta 2000 costes' using errcode = '22023';
  end if;
  for r in select * from jsonb_array_elements(p) loop
    perform api.horas_guardar_coste((r ->> 'worker_ref')::uuid, (r ->> 'coste_hora')::numeric, (r ->> 'desde')::date, r ->> 'motivo');
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;

create function api.horas_guardar_facturado(p_servicio uuid, p_mes date, p_importe numeric, p_referencia text default null,
                                            p_nota text default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_sede uuid;
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('rentabilidad');
  perform horas.exigir_permiso(s, 'margen');
  select sv.sede_id into v_sede from horas.servicio sv where sv.tenant_id = s.tenant and sv.id = p_servicio;
  if not found then
    raise exception 'El servicio no pertenece a la empresa' using errcode = '42501';
  end if;
  if s.rol = 'supervisor' and not coalesce(v_sede = any (s.sedes), false) then
    raise exception 'La sede está fuera de tu ámbito' using errcode = '42501';
  end if;
  if p_mes is null then
    raise exception 'Indica el mes' using errcode = '22023';
  end if;
  -- Con importe nulo se retira lo cargado antes.
  insert into horas.facturado (id, tenant_id, servicio_id, mes, importe, retirada, referencia, nota, creado_por)
  values (v_id, s.tenant, p_servicio, date_trunc('month', p_mes)::date, p_importe, p_importe is null, nullif(btrim(p_referencia), ''),
          nullif(btrim(p_nota), ''), s.usuario);
  return v_id;
end
$$;

-- Carga masiva de facturado: [{servicio_id, mes, importe, referencia}]. Todo o nada.
create function api.horas_importar_facturado(p jsonb) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r jsonb;
  v_n int := 0;
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 2000 then
    raise exception 'La carga debe ser una lista de hasta 2000 importes' using errcode = '22023';
  end if;
  for r in select * from jsonb_array_elements(p) loop
    perform api.horas_guardar_facturado((r ->> 'servicio_id')::uuid, (r ->> 'mes')::date, (r ->> 'importe')::numeric, r ->> 'referencia', r ->> 'nota');
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 8. API: corrección documentada de la imputación
-- ---------------------------------------------------------------------------------------------

-- p_tipo: reasignar (de un servicio o de «sin imputar» a otro), anadir (suma minutos a un servicio) o quitar (los resta). p_id es el
-- identificador de la corrección, que elige quien llama: repetirlo no duplica nada.
create function api.horas_corregir(p_id uuid, p_tipo text, p_worker_ref uuid, p_fecha date, p_origen uuid, p_destino uuid,
                                   p_minutos numeric, p_motivo text) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_sede uuid;
  v_grupo uuid := coalesce(p_id, gen_random_uuid());
begin
  perform app.exigir_modulo('rentabilidad');
  select t.sede_id into v_sede from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
  if not found then
    raise exception 'La persona no pertenece a la empresa' using errcode = '42501';
  end if;
  perform horas.exigir_gestion_sede(s, v_sede);
  if exists (select 1 from horas.correccion c where c.grupo = v_grupo) then
    if exists (select 1 from horas.correccion c where c.grupo = v_grupo and c.tenant_id <> s.tenant) then
      raise exception 'Identificador ya usado' using errcode = '42501';
    end if;
    return v_grupo;
  end if;
  if p_tipo not in ('reasignar', 'anadir', 'quitar') then
    raise exception 'Tipo de corrección no válido' using errcode = '22023';
  end if;
  if p_minutos is null or p_minutos <= 0 or p_minutos > 1440 then
    raise exception 'Los minutos deben estar entre 1 y 1440' using errcode = '22023';
  end if;
  if p_fecha is null or p_fecha > current_date + 1 then
    raise exception 'La fecha no es válida' using errcode = '22023';
  end if;
  if p_motivo is null or length(btrim(p_motivo)) < 5 then
    raise exception 'Toda corrección lleva su motivo (al menos 5 caracteres)' using errcode = '22023';
  end if;
  if p_tipo = 'reasignar' and (p_destino is null or p_destino is not distinct from p_origen) then
    raise exception 'Reasignar pide un servicio de destino distinto del de origen' using errcode = '22023';
  end if;
  if p_tipo = 'anadir' and p_destino is null then
    raise exception 'Añadir horas pide el servicio al que se añaden' using errcode = '22023';
  end if;
  if p_tipo = 'quitar' and p_origen is null then
    raise exception 'Quitar horas pide el servicio del que se quitan' using errcode = '22023';
  end if;
  if (p_origen is not null and not exists (select 1 from horas.servicio x where x.tenant_id = s.tenant and x.id = p_origen))
     or (p_destino is not null and not exists (select 1 from horas.servicio x where x.tenant_id = s.tenant and x.id = p_destino)) then
    raise exception 'El servicio no pertenece a la empresa' using errcode = '42501';
  end if;
  if p_tipo in ('reasignar', 'quitar') then
    insert into horas.correccion (tenant_id, grupo, tipo, worker_ref, sede_id, fecha, servicio_id, minutos, motivo, creado_por)
    values (s.tenant, v_grupo, p_tipo, p_worker_ref, v_sede, p_fecha, p_origen, -p_minutos, btrim(p_motivo), s.usuario);
  end if;
  if p_tipo in ('reasignar', 'anadir') then
    insert into horas.correccion (tenant_id, grupo, tipo, worker_ref, sede_id, fecha, servicio_id, minutos, motivo, creado_por)
    values (s.tenant, v_grupo, p_tipo, p_worker_ref, v_sede, p_fecha, p_destino, p_minutos, btrim(p_motivo), s.usuario);
  end if;
  return v_grupo;
end
$$;

-- Deshace una corrección con otra que suma lo contrario. La original no se toca y no se puede deshacer dos veces.
create function api.horas_revertir_correccion(p_grupo uuid, p_motivo text, p_id uuid default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_nuevo uuid := coalesce(p_id, gen_random_uuid());
  c horas.correccion;
  v_tipo text;
begin
  perform app.exigir_modulo('rentabilidad');
  perform l1.exigir_gestion(s);
  if exists (select 1 from horas.correccion x where x.grupo = v_nuevo) then
    if exists (select 1 from horas.correccion x where x.grupo = v_nuevo and x.tenant_id <> s.tenant) then
      raise exception 'Identificador ya usado' using errcode = '42501';
    end if;
    return v_nuevo;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('horas.revertir:' || p_grupo::text, 0));
  select x.tipo into v_tipo from horas.correccion x where x.tenant_id = s.tenant and x.grupo = p_grupo limit 1;
  if not found then
    raise exception 'La corrección no existe' using errcode = '42501';
  end if;
  if v_tipo = 'reversion' then
    raise exception 'Una reversión no se deshace: haz una corrección nueva' using errcode = '22023';
  end if;
  if exists (select 1 from horas.correccion x where x.tenant_id = s.tenant and x.revierte_grupo = p_grupo) then
    raise exception 'La corrección ya estaba deshecha' using errcode = '22023';
  end if;
  if p_motivo is null or length(btrim(p_motivo)) < 5 then
    raise exception 'Toda reversión lleva su motivo (al menos 5 caracteres)' using errcode = '22023';
  end if;
  for c in select * from horas.correccion x where x.tenant_id = s.tenant and x.grupo = p_grupo loop
    perform horas.exigir_gestion_sede(s, c.sede_id);
    insert into horas.correccion (tenant_id, grupo, tipo, worker_ref, sede_id, fecha, servicio_id, minutos, motivo, revierte_grupo, creado_por)
    values (s.tenant, v_nuevo, 'reversion', c.worker_ref, c.sede_id, c.fecha, c.servicio_id, -c.minutos, btrim(p_motivo), p_grupo, s.usuario);
  end loop;
  return v_nuevo;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 9. API: lectura (informe, imputaciones y turnos)
-- ---------------------------------------------------------------------------------------------

create function api.horas_informe(p_desde date, p_hasta date, p_sede uuid default null, p_cliente uuid default null,
                                  p_servicio uuid default null, p_detalle_trabajador boolean default false) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_marg boolean;
  v_coste boolean;
begin
  if not ((s.rol = 'admin_tenant' and s.mfa) or s.rol in ('supervisor', 'dispatcher')) then
    raise exception 'Solo el administrador con segundo factor, el supervisor y el dispatcher ven este informe' using errcode = '42501';
  end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 370 then
    raise exception 'Periodo no válido (máximo 370 días)' using errcode = '22023';
  end if;
  perform horas.ajuste_de(s.tenant);
  v_marg := horas.permiso(s, 'margen');
  v_coste := horas.permiso(s, 'coste');
  if coalesce(p_detalle_trabajador, false) and not v_coste then
    raise exception 'No tienes permiso para ver el detalle por persona' using errcode = '42501';
  end if;
  return horas.informe(s.tenant, p_desde, p_hasta, case when s.rol = 'supervisor' then s.sedes end, p_sede, p_cliente, p_servicio,
                       v_marg, coalesce(p_detalle_trabajador, false) and v_coste)
    || jsonb_build_object('permisos', jsonb_build_object('margen', v_marg, 'coste_trabajador', v_coste));
end
$$;

-- Horas imputadas por persona, día y servicio, sin importes: es la base de la pantalla de imputación y de sus correcciones.
create function api.horas_imputaciones(p_desde date, p_hasta date, p_sede uuid default null, p_worker_ref uuid default null,
                                       p_servicio uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  aj horas.ajuste;
  v_amb uuid[];
begin
  if not ((s.rol = 'admin_tenant' and s.mfa) or s.rol in ('supervisor', 'dispatcher')) then
    raise exception 'Solo el administrador con segundo factor, el supervisor y el dispatcher ven las imputaciones' using errcode = '42501';
  end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 95 then
    raise exception 'Periodo no válido (máximo 95 días)' using errcode = '22023';
  end if;
  aj := horas.ajuste_de(s.tenant);
  v_amb := case when s.rol = 'supervisor' then s.sedes end;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'worker_ref', x.worker_ref,
             'nombre', core.nombre_de((select t.id from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = x.worker_ref)),
             'sede_id', x.sede, 'fecha', x.fecha, 'servicio_id', x.servicio_id, 'servicio', x.servicio, 'cliente', x.cliente,
             'origen', x.origen, 'horas', round(x.minutos / 60.0, 2), 'turno_ref', x.turno_ref) order by x.fecha, x.worker_ref, x.origen)
      from (
        select f.worker_ref, coalesce(sv.sede_id, f.sede_trab) as sede, f.fecha, f.servicio_id, sv.nombre as servicio, cl.nombre as cliente,
               f.origen, sum(f.minutos) as minutos, min(f.turno_ref::text)::uuid as turno_ref
          from horas.filas(s.tenant, p_desde, p_hasta, aj.base_horas) f
          left join horas.servicio sv on sv.tenant_id = s.tenant and sv.id = f.servicio_id
          left join horas.cliente cl on cl.tenant_id = s.tenant and cl.id = sv.cliente_id
         where f.clase = 'trabajada' and (v_amb is null or coalesce(sv.sede_id, f.sede_trab) = any (v_amb))
           and (p_sede is null or coalesce(sv.sede_id, f.sede_trab) = p_sede) and (p_worker_ref is null or f.worker_ref = p_worker_ref)
           and (p_servicio is null or f.servicio_id = p_servicio)
         group by 1, 2, 3, 4, 5, 6, 7
        having sum(f.minutos) <> 0
         limit 5000) x), '[]'::jsonb);
end
$$;

-- Turnos publicados de un periodo con el servicio al que van y por qué (asignación directa, proyecto o ninguno).
create function api.horas_turnos(p_desde date, p_hasta date, p_sede uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.exigir_gestion(s);
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 62 then
    raise exception 'Periodo no válido (máximo 62 días)' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'turno_ref', t.turno_ref, 'worker_ref', t.worker_ref, 'sede_id', t.sede_id, 'inicio', t.inicio, 'fin', t.fin,
             'nombre', core.nombre_de((select w.id from core.trabajador w where w.tenant_id = s.tenant and w.worker_ref = t.worker_ref)),
             'proyecto', (select y.nombre from horario.turno_extra e join horario.proyecto y on y.tenant_id = e.tenant_id and y.id = e.proyecto_id
                           where e.tenant_id = t.tenant_id and e.turno_ref = t.turno_ref),
             'servicio_id', horas.servicio_de_turno(t.tenant_id, t.turno_ref),
             'origen_servicio', case when exists (select 1 from horas.turno_servicio a where a.tenant_id = t.tenant_id and a.turno_ref = t.turno_ref) then 'asignado'
                                     when horas.servicio_de_turno(t.tenant_id, t.turno_ref) is not null then 'proyecto' end)
             order by t.inicio, t.worker_ref)
      from l4.turnos_vigentes(s.tenant) t
     where t.inicio >= p_desde::timestamp at time zone 'UTC' - interval '1 day' and t.inicio < (p_hasta + 2)::timestamp at time zone 'UTC'
       and (p_sede is null or t.sede_id = p_sede)
       and (s.rol <> 'supervisor' or t.sede_id = any (s.sedes))), '[]'::jsonb);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 10. Vistas de lectura de api (security_invoker: mandan las políticas de las tablas)
-- ---------------------------------------------------------------------------------------------

create view api.horas_clientes with (security_invoker = true) as
  select id, nombre, codigo, cliente_final_id, notas, activo from horas.cliente;
create view api.horas_servicios with (security_invoker = true) as
  select id, cliente_id, sede_id, proyecto_id, nombre, codigo, horas_mes, vigente_desde, vigente_hasta, umbral_desviacion_pct, notas, activo
    from horas.servicio;
create view api.horas_turno_servicio with (security_invoker = true) as
  select turno_ref, servicio_id, sede_id, asignado_en from horas.turno_servicio;
create view api.horas_tarifas with (security_invoker = true) as
  select id, servicio_id, tipo, importe, vigente_desde, motivo, creado_en from horas.tarifa;
create view api.horas_costes with (security_invoker = true) as
  select id, worker_ref, sede_id, vigente_desde, coste_hora, motivo, creado_en from horas.coste_hora;
create view api.horas_facturado with (security_invoker = true) as
  select id, servicio_id, mes, importe, retirada, referencia, nota, creado_en from horas.facturado;
create view api.horas_correcciones with (security_invoker = true) as
  select c.id, c.grupo, c.tipo, c.worker_ref, c.sede_id, c.fecha, c.servicio_id, c.minutos, c.motivo, c.revierte_grupo, c.creado_en,
         core.nombre_de((select t.id from core.trabajador t where t.tenant_id = c.tenant_id and t.worker_ref = c.worker_ref)) as nombre,
         exists (select 1 from horas.correccion r where r.tenant_id = c.tenant_id and r.revierte_grupo = c.grupo) as revertida
    from horas.correccion c;

-- ---------------------------------------------------------------------------------------------
-- 11. Permisos
-- ---------------------------------------------------------------------------------------------

revoke all on all functions in schema horas from public, anon, authenticated, service_role;
grant execute on function horas.rol_autorizado(text), horas.sede_visible(uuid), horas.sede_de_servicio(uuid, uuid) to authenticated;

revoke all on function api.horas_mis_permisos(), api.horas_ajuste(), api.horas_guardar_ajuste(jsonb),
  api.horas_guardar_cliente(uuid, text, text, uuid, text, boolean), api.horas_importar_clientes(), api.horas_guardar_servicio(jsonb),
  api.horas_asignar_turno(uuid, uuid), api.horas_guardar_tarifa(uuid, text, numeric, date, text),
  api.horas_guardar_coste(uuid, numeric, date, text), api.horas_importar_costes(jsonb),
  api.horas_guardar_facturado(uuid, date, numeric, text, text), api.horas_importar_facturado(jsonb),
  api.horas_corregir(uuid, text, uuid, date, uuid, uuid, numeric, text), api.horas_revertir_correccion(uuid, text, uuid),
  api.horas_informe(date, date, uuid, uuid, uuid, boolean), api.horas_imputaciones(date, date, uuid, uuid, uuid),
  api.horas_turnos(date, date, uuid)
  from public, anon, authenticated, service_role;
grant execute on function api.horas_mis_permisos(), api.horas_ajuste(), api.horas_guardar_ajuste(jsonb),
  api.horas_guardar_cliente(uuid, text, text, uuid, text, boolean), api.horas_importar_clientes(), api.horas_guardar_servicio(jsonb),
  api.horas_asignar_turno(uuid, uuid), api.horas_guardar_tarifa(uuid, text, numeric, date, text),
  api.horas_guardar_coste(uuid, numeric, date, text), api.horas_importar_costes(jsonb),
  api.horas_guardar_facturado(uuid, date, numeric, text, text), api.horas_importar_facturado(jsonb),
  api.horas_corregir(uuid, text, uuid, date, uuid, uuid, numeric, text), api.horas_revertir_correccion(uuid, text, uuid),
  api.horas_informe(date, date, uuid, uuid, uuid, boolean), api.horas_imputaciones(date, date, uuid, uuid, uuid),
  api.horas_turnos(date, date, uuid)
  to authenticated;

grant select on api.horas_clientes, api.horas_servicios, api.horas_turno_servicio, api.horas_tarifas, api.horas_costes,
  api.horas_facturado, api.horas_correcciones to authenticated;
