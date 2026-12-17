-- Planificación ampliada (bloque rejilla, segunda entrega). Se apoya en 20261223000100 (esquema horario) y en
-- 20261225000100 (nomina). Contiene:
--   1. Cierre de periodo: nomina.periodo manda en el bloqueo; horario.periodo es el cierre de horas previo de la sede.
--   2. Alertas de Estatuto de los Trabajadores y de convenio configurables por empresa, con comprobación al poner el turno.
--   3. Anualización: la jornada anual se reparte por semanas según el contrato y los contadores ya no dan desfases absurdos.
--   4. Avisos al publicar, a la cola de avisos (sin enviar correo).
--   5. Adjuntos de turno con identificador del teléfono (idempotente, para la cola sin red).
--   6. Previsión de actividad sobre el histórico de fichajes y su paso a necesidades de personal.
-- Todo es lectura por vistas y escritura por funciones SECURITY DEFINER con puerta de módulo, como el resto del esquema.

-- ---------------------------------------------------------------------------------------------
-- 1. Cierre de periodo: quién envuelve a quién (D-REJ-13)
-- ---------------------------------------------------------------------------------------------
-- nomina.periodo es el periodo de nómina de la empresa (todas las sedes, cierre versionado, firma de hojas, reapertura con
-- motivo) y es la fuente del bloqueo de nómina. horario.periodo queda como cierre de horas de una sede y un rango, una revisión
-- previa de planificado frente a fichado. El bloqueo de edición del cuadrante vale para cualquiera de los dos: se cierra cuando
-- el periodo de nómina que contiene la fecha está cerrado o cuando la sede cerró sus horas.

create or replace function horario.periodo_cerrado(p_tenant uuid, p_sede uuid, p_fecha date) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select exists (
    select 1 from horario.periodo p
     where p.tenant_id = p_tenant and p.sede_id = p_sede and p_fecha between p.desde and p.hasta
       and (select c.estado from horario.periodo_cierre c where c.periodo_id = p.id order by c.id desc limit 1) = 'cerrado')
  or exists (
    select 1 from nomina.periodo n where n.tenant_id = p_tenant and n.estado = 'cerrado' and p_fecha between n.desde and n.hasta)
$$;

-- Estado de cierre de un rango: el de horas de la sede y los periodos de nómina que lo tocan.
create function api.estado_cierre(p_sede uuid, p_desde date, p_hasta date) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_h jsonb;
begin
  perform app.exigir_modulo('cuadrantes');
  perform l4.exigir_sede(s, p_sede);
  select jsonb_build_object('periodo_id', p.id, 'estado', coalesce((select c.estado from horario.periodo_cierre c where c.periodo_id = p.id order by c.id desc limit 1), 'abierto'))
    into v_h from horario.periodo p
   where p.tenant_id = s.tenant and p.sede_id = p_sede and p.desde = p_desde and p.hasta = p_hasta;
  return jsonb_build_object(
    'horas', coalesce(v_h, jsonb_build_object('periodo_id', null, 'estado', 'abierto')),
    'nomina', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'etiqueta', n.etiqueta, 'desde', n.desde, 'hasta', n.hasta, 'estado', n.estado,
                                   'cubre_todo', n.desde <= p_desde and n.hasta >= p_hasta) order by n.desde)
                          from nomina.periodo n where n.tenant_id = s.tenant and n.desde <= p_hasta and n.hasta >= p_desde), '[]'::jsonb),
    'bloqueado', exists (select 1 from generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 day') d
                          where horario.periodo_cerrado(s.tenant, p_sede, d::date)));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Alertas de Estatuto de los Trabajadores y de convenio
-- ---------------------------------------------------------------------------------------------
-- Valores por defecto: los del Estatuto de los Trabajadores (art. 34.3: 12 h entre jornadas y 9 h de jornada diaria; art. 34.1:
-- 40 h semanales de media; art. 37.1: 36 h seguidas de descanso semanal; art. 36.1: 8 h de media para el trabajo nocturno, que se
-- considera de las 22:00 a las 06:00). Cada empresa los cambia a los de su convenio y puede apagar una regla dejándola vacía.
-- No certifican cumplimiento legal: avisan en la rejilla.

create table horario.regla_laboral (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  descanso_entre_min int check (descanso_entre_min is null or descanso_entre_min between 0 and 2880),
  jornada_max_min int check (jornada_max_min is null or jornada_max_min between 60 and 1440),
  semana_max_min int check (semana_max_min is null or semana_max_min between 600 and 10080),
  descanso_semanal_min int check (descanso_semanal_min is null or descanso_semanal_min between 0 and 10080),
  noche_inicio time not null default '22:00',
  noche_fin time not null default '06:00',
  noche_max_min int check (noche_max_min is null or noche_max_min between 60 and 1440),
  actualizado_por uuid,
  actualizado_en timestamptz not null default now()
);
alter table horario.regla_laboral enable row level security;
create policy leer on horario.regla_laboral for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() is not null and app.current_rol() <> 'superadmin');
revoke all on horario.regla_laboral from public, anon, authenticated, service_role;
grant select on horario.regla_laboral to authenticated;
create trigger auditar after insert or update or delete on horario.regla_laboral
  for each row execute function ledger.auditar_core('tenant_id', 'descanso_entre_min', 'jornada_max_min', 'semana_max_min',
    'descanso_semanal_min', 'noche_inicio', 'noche_fin', 'noche_max_min');

create function horario.reglas(p_tenant uuid) returns horario.regla_laboral
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r horario.regla_laboral;
begin
  select * into r from horario.regla_laboral x where x.tenant_id = p_tenant;
  if found then
    return r;
  end if;
  r.tenant_id := p_tenant;
  r.descanso_entre_min := 720;
  r.jornada_max_min := 540;
  r.semana_max_min := 2400;
  r.descanso_semanal_min := 2160;
  r.noche_inicio := '22:00';
  r.noche_fin := '06:00';
  r.noche_max_min := 480;
  return r;
end
$$;

create function horario.texto_min(p_min numeric) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select case when round(p_min) % 60 = 0 then (round(p_min) / 60)::int || ' h'
              when round(p_min) < 60 then round(p_min)::int || ' min'
              else (round(p_min)::int / 60) || ' h ' || (round(p_min)::int % 60) || ' min' end
$$;

-- Alertas de una persona en [p_desde, p_hasta), mirando los turnos del borrador con tres días de margen por cada lado
-- y, si se pasa, los turnos hipotéticos de p_extra (para avisar antes de guardar). p_excluir deja fuera un turno (el que se edita).
create function horario.alertas_persona(p_tenant uuid, p_sede uuid, p_worker uuid, p_desde timestamptz, p_hasta timestamptz,
                                        p_extra jsonb default '[]', p_excluir uuid default null) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r horario.regla_laboral := horario.reglas(p_tenant);
  v_tz text := horario.tz_sede(p_tenant, p_sede);
  v_t jsonb;
  v_n int;
  v_out jsonb := '[]';
  i int;
  v_ini timestamptz;
  v_fin timestamptz;
  v_prev_fin timestamptz;
  v_ref text;
  v_ef numeric;
  v_en boolean;
  v_gap numeric;
  v_dia date;
  v_dias jsonb := '{}';
  v_sems jsonb := '{}';
  v_lunes date;
  v_tot numeric;
  v_noche numeric;
  d date;
  v_ni timestamptz;
  v_nf timestamptz;
  v_cur timestamptz;
  v_max numeric;
  v_ws timestamptz;
  v_we timestamptz;
  v_hay boolean;
begin
  select coalesce(jsonb_agg(x order by (x ->> 'inicio')::timestamptz), '[]'::jsonb) into v_t from (
    select jsonb_build_object('ref', b.id, 'inicio', b.inicio, 'fin', b.fin, 'desc', b.descanso_min) x
      from l4.celda_borrador b
     where b.tenant_id = p_tenant and b.worker_ref = p_worker and b.id is distinct from p_excluir
       and b.inicio < p_hasta + interval '3 days' and b.fin > p_desde - interval '3 days'
    union all
    select jsonb_build_object('ref', coalesce(e ->> 'ref', 'nuevo'), 'inicio', e ->> 'inicio', 'fin', e ->> 'fin',
                              'desc', coalesce((e ->> 'descanso_min')::int, 0))
      from jsonb_array_elements(coalesce(p_extra, '[]'::jsonb)) e) q;
  v_n := jsonb_array_length(v_t);

  -- Pasada 1: totales por día y por semana local.
  for i in 0 .. v_n - 1 loop
    v_ini := (v_t -> i ->> 'inicio')::timestamptz;
    v_fin := (v_t -> i ->> 'fin')::timestamptz;
    v_ef := greatest(0, extract(epoch from v_fin - v_ini) / 60 - (v_t -> i ->> 'desc')::int);
    v_dia := (v_ini at time zone v_tz)::date;
    v_lunes := v_dia - (extract(isodow from v_dia)::int - 1);
    v_dias := jsonb_set(v_dias, array[v_dia::text], to_jsonb(coalesce((v_dias ->> v_dia::text)::numeric, 0) + v_ef));
    v_sems := jsonb_set(v_sems, array[v_lunes::text], to_jsonb(coalesce((v_sems ->> v_lunes::text)::numeric, 0) + v_ef));
  end loop;

  -- Pasada 2: reglas por turno.
  v_prev_fin := null;
  for i in 0 .. v_n - 1 loop
    v_ini := (v_t -> i ->> 'inicio')::timestamptz;
    v_fin := (v_t -> i ->> 'fin')::timestamptz;
    v_ref := v_t -> i ->> 'ref';
    v_ef := greatest(0, extract(epoch from v_fin - v_ini) / 60 - (v_t -> i ->> 'desc')::int);
    v_en := v_fin > p_desde and v_ini < p_hasta;
    v_dia := (v_ini at time zone v_tz)::date;
    v_lunes := v_dia - (extract(isodow from v_dia)::int - 1);
    if v_prev_fin is not null and v_en then
      v_gap := extract(epoch from v_ini - v_prev_fin) / 60;
      if v_gap < 0 then
        v_out := v_out || jsonb_build_object('worker_ref', p_worker, 'turno_ref', case when v_ref = 'nuevo' then null else v_ref end, 'regla', 'solape',
          'texto', 'Se solapa con otro turno de la misma persona', 'valor_min', 0, 'limite_min', 0, 'dia', v_dia);
      elsif r.descanso_entre_min is not null and v_gap < r.descanso_entre_min then
        v_out := v_out || jsonb_build_object('worker_ref', p_worker, 'turno_ref', case when v_ref = 'nuevo' then null else v_ref end, 'regla', 'descanso_entre_jornadas',
          'texto', 'Descansa ' || horario.texto_min(v_gap) || ' desde el turno anterior; el mínimo es ' || horario.texto_min(r.descanso_entre_min),
          'valor_min', round(v_gap), 'limite_min', r.descanso_entre_min, 'dia', v_dia);
      end if;
    end if;
    v_prev_fin := greatest(coalesce(v_prev_fin, v_fin), v_fin);
    if v_en then
      v_tot := (v_dias ->> v_dia::text)::numeric;
      if r.jornada_max_min is not null and v_tot > r.jornada_max_min then
        v_out := v_out || jsonb_build_object('worker_ref', p_worker, 'turno_ref', case when v_ref = 'nuevo' then null else v_ref end, 'regla', 'jornada_maxima',
          'texto', 'Ese día suma ' || horario.texto_min(v_tot) || ' de trabajo; el máximo es ' || horario.texto_min(r.jornada_max_min),
          'valor_min', round(v_tot), 'limite_min', r.jornada_max_min, 'dia', v_dia);
      end if;
      v_tot := (v_sems ->> v_lunes::text)::numeric;
      if r.semana_max_min is not null and v_tot > r.semana_max_min then
        v_out := v_out || jsonb_build_object('worker_ref', p_worker, 'turno_ref', case when v_ref = 'nuevo' then null else v_ref end, 'regla', 'semana_maxima',
          'texto', 'La semana suma ' || horario.texto_min(v_tot) || '; el máximo es ' || horario.texto_min(r.semana_max_min),
          'valor_min', round(v_tot), 'limite_min', r.semana_max_min, 'dia', v_dia);
      end if;
      if r.noche_max_min is not null then
        v_noche := 0;
        for d in select g::date from generate_series((v_ini at time zone v_tz)::date - 1, (v_fin at time zone v_tz)::date, interval '1 day') g loop
          v_ni := (d + r.noche_inicio) at time zone v_tz;
          v_nf := ((d + case when r.noche_fin <= r.noche_inicio then 1 else 0 end) + r.noche_fin) at time zone v_tz;
          v_noche := v_noche + greatest(0, extract(epoch from least(v_fin, v_nf) - greatest(v_ini, v_ni)) / 60);
        end loop;
        if v_noche >= 180 and v_ef > r.noche_max_min then
          v_out := v_out || jsonb_build_object('worker_ref', p_worker, 'turno_ref', case when v_ref = 'nuevo' then null else v_ref end, 'regla', 'trabajo_nocturno',
            'texto', 'Turno con ' || horario.texto_min(v_noche) || ' de noche y ' || horario.texto_min(v_ef) || ' de trabajo; con trabajo nocturno el máximo es ' || horario.texto_min(r.noche_max_min),
            'valor_min', round(v_ef), 'limite_min', r.noche_max_min, 'dia', v_dia);
        end if;
      end if;
    end if;
  end loop;

  -- Descanso semanal: el mayor hueco sin trabajar dentro de cada semana local que toca el rango.
  if r.descanso_semanal_min is not null then
    v_dia := (p_desde at time zone v_tz)::date;
    v_lunes := v_dia - (extract(isodow from v_dia)::int - 1);
    while horario.instante(p_tenant, p_sede, v_lunes, '00:00') < p_hasta loop
      v_ws := horario.instante(p_tenant, p_sede, v_lunes, '00:00');
      v_we := horario.instante(p_tenant, p_sede, v_lunes + 7, '00:00');
      v_cur := v_ws;
      v_max := 0;
      v_hay := false;
      for i in 0 .. v_n - 1 loop
        v_ini := (v_t -> i ->> 'inicio')::timestamptz;
        v_fin := (v_t -> i ->> 'fin')::timestamptz;
        continue when v_fin <= v_ws or v_ini >= v_we;
        v_hay := true;
        v_max := greatest(v_max, extract(epoch from greatest(v_ini, v_ws) - v_cur) / 60);
        v_cur := greatest(v_cur, least(v_fin, v_we));
      end loop;
      v_max := greatest(v_max, extract(epoch from v_we - v_cur) / 60);
      if v_hay and v_max < r.descanso_semanal_min then
        v_out := v_out || jsonb_build_object('worker_ref', p_worker, 'turno_ref', null, 'regla', 'descanso_semanal',
          'texto', 'La semana del ' || to_char(v_lunes, 'DD/MM') || ' deja ' || horario.texto_min(v_max) || ' seguidos de descanso; el mínimo es ' || horario.texto_min(r.descanso_semanal_min),
          'valor_min', round(v_max), 'limite_min', r.descanso_semanal_min, 'dia', v_lunes);
      end if;
      v_lunes := v_lunes + 7;
    end loop;
  end if;
  return v_out;
end
$$;

create function api.reglas_laborales() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r horario.regla_laboral;
begin
  perform app.exigir_modulo('cuadrantes');
  perform l1.exigir_gestion(s);
  r := horario.reglas(s.tenant);
  return jsonb_build_object('personalizadas', exists (select 1 from horario.regla_laboral x where x.tenant_id = s.tenant),
    'descanso_entre_min', r.descanso_entre_min, 'jornada_max_min', r.jornada_max_min, 'semana_max_min', r.semana_max_min,
    'descanso_semanal_min', r.descanso_semanal_min, 'noche_inicio', r.noche_inicio, 'noche_fin', r.noche_fin, 'noche_max_min', r.noche_max_min);
end
$$;

create function api.guardar_reglas_laborales(p_descanso_entre int, p_jornada_max int, p_semana_max int, p_descanso_semanal int,
                                             p_noche_inicio time default '22:00', p_noche_fin time default '06:00',
                                             p_noche_max int default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cuadrantes');
  perform l1.exigir_admin_mfa(s);
  insert into horario.regla_laboral (tenant_id, descanso_entre_min, jornada_max_min, semana_max_min, descanso_semanal_min,
                                     noche_inicio, noche_fin, noche_max_min, actualizado_por)
  values (s.tenant, p_descanso_entre, p_jornada_max, p_semana_max, p_descanso_semanal,
          coalesce(p_noche_inicio, '22:00'), coalesce(p_noche_fin, '06:00'), p_noche_max, s.actor)
  on conflict (tenant_id) do update set descanso_entre_min = excluded.descanso_entre_min, jornada_max_min = excluded.jornada_max_min,
    semana_max_min = excluded.semana_max_min, descanso_semanal_min = excluded.descanso_semanal_min, noche_inicio = excluded.noche_inicio,
    noche_fin = excluded.noche_fin, noche_max_min = excluded.noche_max_min, actualizado_por = excluded.actualizado_por, actualizado_en = now();
  return api.reglas_laborales();
end
$$;

-- Restaura los valores del Estatuto: borra las reglas propias de la empresa.
create function api.restaurar_reglas_laborales() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cuadrantes');
  perform l1.exigir_admin_mfa(s);
  delete from horario.regla_laboral where tenant_id = s.tenant;
  return api.reglas_laborales();
end
$$;

-- Alertas del borrador de una semana en una sede, por persona y por turno.
create function api.alertas_cuadrante(p_sede uuid, p_lunes date) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_out jsonb := '[]';
  w uuid;
  v_ini timestamptz;
  v_fin timestamptz;
begin
  perform app.exigir_modulo('cuadrantes');
  perform l1.exigir_gestion(s);
  perform l4.exigir_sede(s, p_sede);
  if p_lunes is null or extract(isodow from p_lunes) <> 1 then
    raise exception 'La semana debe empezar en lunes' using errcode = '22023';
  end if;
  v_ini := horario.instante(s.tenant, p_sede, p_lunes, '00:00');
  v_fin := horario.instante(s.tenant, p_sede, p_lunes + 7, '00:00');
  for w in select distinct b.worker_ref from l4.celda_borrador b
            where b.tenant_id = s.tenant and b.sede_id = p_sede and b.worker_ref is not null and b.inicio < v_fin and b.fin > v_ini loop
    v_out := v_out || horario.alertas_persona(s.tenant, p_sede, w, v_ini, v_fin);
  end loop;
  return coalesce((select jsonb_agg(a || jsonb_build_object('nombre', horario.nombre_para(s, (a ->> 'worker_ref')::uuid)) order by a ->> 'dia', a ->> 'regla')
                     from jsonb_array_elements(v_out) a), '[]'::jsonb);
end
$$;

-- Comprobación previa al guardar un turno (diálogo de la rejilla): qué alertas traería este turno para esta persona.
create function api.alertas_turno(p_sede uuid, p_worker_ref uuid, p_inicio timestamptz, p_fin timestamptz,
                                  p_descanso_min int default 0, p_excluir uuid default null) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_dia date;
  v_lunes date;
  v_ini timestamptz;
  v_fin timestamptz;
begin
  perform app.exigir_modulo('cuadrantes');
  perform l1.exigir_gestion(s);
  perform l4.exigir_sede(s, p_sede);
  perform l1.trabajador(s, p_worker_ref, false);
  if p_fin <= p_inicio or p_fin > p_inicio + interval '24 hours' then
    raise exception 'Horario no válido' using errcode = '22023';
  end if;
  v_dia := horario.fecha_local(s.tenant, p_sede, p_inicio);
  v_lunes := v_dia - (extract(isodow from v_dia)::int - 1);
  v_ini := horario.instante(s.tenant, p_sede, v_lunes, '00:00');
  v_fin := horario.instante(s.tenant, p_sede, v_lunes + 7, '00:00');
  return coalesce((select jsonb_agg(a) from jsonb_array_elements(
      horario.alertas_persona(s.tenant, p_sede, p_worker_ref, v_ini, v_fin,
        jsonb_build_array(jsonb_build_object('ref', 'nuevo', 'inicio', p_inicio, 'fin', p_fin, 'descanso_min', coalesce(p_descanso_min, 0))), p_excluir)) a
      where a ->> 'turno_ref' is null), '[]'::jsonb);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 3. Anualización: la jornada anual se reparte por semanas según el contrato
-- ---------------------------------------------------------------------------------------------
-- Objetivo anual = horas anuales del contrato (o horas semanales por 52), prorrateadas si el alta es de mitad de año. El
-- reparto por semana es proporcional a los días que cuentan (laborables y no festivos). Para las semanas pasadas queda
-- fijo; para la actual y las futuras se reajusta con lo ya hecho: lo que falta para el objetivo dividido entre los días que
-- quedan. Así planificar pocas semanas no da un desfase absurdo: el contador anual compara lo hecho con lo que tocaba a esta
-- fecha, y dice cuántas horas quedan por planificar y a qué ritmo semanal.

create function horario.objetivo_anual_min(p_tenant uuid, p_worker uuid, p_anio int) returns numeric
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c horario.contrato_horas := horario.contrato_vigente(p_tenant, p_worker, make_date(p_anio, 12, 31));
  v_ini date := make_date(p_anio, 1, 1);
  v_fin date := make_date(p_anio, 12, 31);
  v_alta date;
begin
  if c.id is null then
    return null;
  end if;
  v_alta := greatest(v_ini, c.fecha_alta);
  if v_alta > v_fin then
    return 0;
  end if;
  return round(coalesce(c.horas_anuales, c.horas_semana * 52) * 60
               * coalesce(horario.dias_computables(p_tenant, p_worker, v_alta, v_fin) / nullif(horario.dias_computables(p_tenant, p_worker, v_ini, v_fin), 0), 1));
end
$$;

create function horario.objetivo_semana(p_tenant uuid, p_worker uuid, p_lunes date) returns numeric
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  c horario.contrato_horas := horario.contrato_vigente(p_tenant, p_worker, p_lunes);
  v_anio int := extract(year from p_lunes + 3)::int;
  v_ini date := make_date(v_anio, 1, 1);
  v_fin date := make_date(v_anio, 12, 31);
  v_obj numeric;
  v_comp_sem numeric;
  v_comp_tot numeric;
  v_comp_rest numeric;
  v_hecho numeric;
  v_hoy date := current_date;
  v_lunes_hoy date := current_date - (extract(isodow from current_date)::int - 1);
begin
  if c.id is null then
    return null;
  end if;
  if not (c.anualizado and c.horas_anuales is not null) then
    return round(c.horas_semana * 60);
  end if;
  select * into w from core.trabajador x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  v_obj := horario.objetivo_anual_min(p_tenant, p_worker, v_anio);
  v_comp_sem := horario.dias_computables(p_tenant, p_worker, greatest(p_lunes, v_ini), least(p_lunes + 6, v_fin));
  v_comp_tot := horario.dias_computables(p_tenant, p_worker, greatest(v_ini, c.fecha_alta), v_fin);
  if p_lunes < v_lunes_hoy then
    return round(v_obj * v_comp_sem / nullif(v_comp_tot, 0));
  end if;
  v_comp_rest := horario.dias_computables(p_tenant, p_worker, greatest(p_lunes, v_ini), v_fin);
  v_hecho := horario.minutos_fichados(p_tenant, p_worker, horario.instante(p_tenant, w.sede_id, v_ini, '00:00'),
                                      least(horario.instante(p_tenant, w.sede_id, p_lunes, '00:00'), clock_timestamp()))
           + horario.minutos_ausencia(p_tenant, p_worker, v_ini, p_lunes - 1)
           + case when p_lunes > v_hoy
                  then horario.minutos_planificados(p_tenant, p_worker, clock_timestamp(), horario.instante(p_tenant, w.sede_id, p_lunes, '00:00')) else 0 end;
  return round(greatest(0, v_obj - v_hecho) * v_comp_sem / nullif(v_comp_rest, 0));
end
$$;

create or replace function horario.semana(p_tenant uuid, p_worker uuid, p_lunes date) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  v_ini timestamptz;
  v_fin timestamptz;
  v_obj numeric;
  v_plan numeric;
  v_fich numeric;
  v_aus numeric;
begin
  select * into w from core.trabajador x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  v_ini := horario.instante(p_tenant, w.sede_id, p_lunes, '00:00');
  v_fin := horario.instante(p_tenant, w.sede_id, p_lunes + 7, '00:00');
  v_obj := horario.objetivo_semana(p_tenant, p_worker, p_lunes);
  v_plan := round(horario.minutos_planificados(p_tenant, p_worker, v_ini, v_fin));
  v_fich := round(horario.minutos_fichados(p_tenant, p_worker, v_ini, least(v_fin, clock_timestamp())));
  v_aus := horario.minutos_ausencia(p_tenant, p_worker, p_lunes, p_lunes + 6);
  return jsonb_build_object('lunes', p_lunes, 'objetivo_min', v_obj, 'planificado_min', v_plan, 'fichado_min', v_fich,
    'ausencia_min', v_aus, 'terminada', v_fin <= clock_timestamp(),
    'desfase_plan_min', case when v_obj is null then null else v_plan + v_aus - v_obj end,
    'desfase_fichado_min', case when v_obj is null then null else v_fich + v_aus - v_obj end);
end
$$;

create or replace function horario.anual(p_tenant uuid, p_worker uuid, p_fecha date) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  c horario.contrato_horas;
  v_anio int := extract(year from p_fecha)::int;
  v_ini date := make_date(v_anio, 1, 1);
  v_fin date := make_date(v_anio, 12, 31);
  v_hoy date := least(p_fecha, current_date);
  v_alta date;
  v_obj numeric;
  v_obj_fecha numeric;
  v_trab numeric;
  v_aus_p numeric;
  v_plan numeric;
  v_aus_f numeric;
  v_comp_tot numeric;
  v_comp_hoy numeric;
  v_sin_plan int := 0;
  v_lunes date;
begin
  select * into w from core.trabajador x where x.tenant_id = p_tenant and x.worker_ref = p_worker;
  c := horario.contrato_vigente(p_tenant, p_worker, p_fecha);
  if c.id is null then
    return jsonb_build_object('anio', v_anio, 'objetivo_min', null);
  end if;
  v_alta := greatest(v_ini, c.fecha_alta);
  v_obj := horario.objetivo_anual_min(p_tenant, p_worker, v_anio);
  v_comp_tot := horario.dias_computables(p_tenant, p_worker, v_alta, v_fin);
  v_comp_hoy := case when v_hoy < v_alta then 0 else horario.dias_computables(p_tenant, p_worker, v_alta, v_hoy) end;
  v_obj_fecha := round(v_obj * coalesce(v_comp_hoy / nullif(v_comp_tot, 0), 0));
  v_trab := round(horario.minutos_fichados(p_tenant, p_worker, horario.instante(p_tenant, w.sede_id, v_ini, '00:00'),
                                           least(horario.instante(p_tenant, w.sede_id, v_hoy + 1, '00:00'), clock_timestamp())));
  v_aus_p := horario.minutos_ausencia(p_tenant, p_worker, v_ini, v_hoy);
  v_plan := round(horario.minutos_planificados(p_tenant, p_worker, greatest(horario.instante(p_tenant, w.sede_id, v_hoy + 1, '00:00'), clock_timestamp()),
                                               horario.instante(p_tenant, w.sede_id, v_fin + 1, '00:00')));
  v_aus_f := case when v_hoy < v_fin then horario.minutos_ausencia(p_tenant, p_worker, v_hoy + 1, v_fin) else 0 end;
  -- Semanas futuras con días que cuentan y nada planificado.
  v_lunes := v_hoy + 1 + ((8 - extract(isodow from v_hoy + 1)::int) % 7);
  while v_lunes <= v_fin loop
    if horario.dias_computables(p_tenant, p_worker, v_lunes, least(v_lunes + 6, v_fin)) > 0
       and horario.minutos_planificados(p_tenant, p_worker, horario.instante(p_tenant, w.sede_id, v_lunes, '00:00'), horario.instante(p_tenant, w.sede_id, v_lunes + 7, '00:00')) = 0 then
      v_sin_plan := v_sin_plan + 1;
    end if;
    v_lunes := v_lunes + 7;
  end loop;
  return jsonb_build_object('anio', v_anio, 'anualizado', c.anualizado, 'objetivo_min', v_obj, 'objetivo_a_fecha_min', v_obj_fecha,
    'trabajado_min', v_trab, 'ausencia_hasta_hoy_min', v_aus_p, 'planificado_resto_min', v_plan, 'ausencia_futura_min', v_aus_f,
    'proyeccion_min', v_trab + v_aus_p + v_plan + v_aus_f,
    'desfase_min', v_trab + v_aus_p - v_obj_fecha,
    'desfase_proyectado_min', v_trab + v_aus_p + v_plan + v_aus_f - v_obj,
    'por_planificar_min', greatest(0, v_obj - (v_trab + v_aus_p + v_plan + v_aus_f)),
    'semanas_sin_planificar', v_sin_plan,
    'por_planificar_semana_min', case when v_sin_plan > 0 then round(greatest(0, v_obj - (v_trab + v_aus_p + v_plan + v_aus_f)) / v_sin_plan) else null end,
    'hasta', v_hoy);
end
$$;

-- Reparto semana a semana del objetivo anual (también para contratos no anualizados, con su objetivo fijo).
create function api.reparto_anual(p_worker_ref uuid, p_anio int default null) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_anio int := coalesce(p_anio, extract(year from current_date)::int);
  v_lunes date := make_date(v_anio, 1, 1) - (extract(isodow from make_date(v_anio, 1, 1))::int - 1);
  v_hoy_lunes date := current_date - (extract(isodow from current_date)::int - 1);
  v_out jsonb := '[]';
  v_sem jsonb;
begin
  if s.rol = 'dispatcher' then
    raise exception 'El dispatcher no consulta contadores' using errcode = '42501';
  end if;
  w := l1.trabajador(s, p_worker_ref, false);
  while v_lunes <= make_date(v_anio, 12, 31) loop
    v_sem := horario.semana(s.tenant, p_worker_ref, v_lunes);
    v_out := v_out || (v_sem || jsonb_build_object('tipo', case when v_lunes < v_hoy_lunes then 'pasada' when v_lunes = v_hoy_lunes then 'actual' else 'futura' end));
    v_lunes := v_lunes + 7;
  end loop;
  return jsonb_build_object('anio', v_anio, 'objetivo_anual_min', horario.objetivo_anual_min(s.tenant, p_worker_ref, v_anio), 'semanas', v_out);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Avisos al publicar (a la cola de avisos; no se envía correo)
-- ---------------------------------------------------------------------------------------------

alter table horario.ajuste_tenant add column avisar_publicacion boolean not null default true;
create or replace view api.ajuste_horas with (security_invoker = true) as
  select horas_dia, bolsa_defecto, companeros_visibles, avisar_publicacion from horario.ajuste_tenant;

create function api.fijar_aviso_publicacion(p_activo boolean) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.exigir_admin_mfa(s);
  insert into horario.ajuste_tenant (tenant_id, avisar_publicacion) values (s.tenant, coalesce(p_activo, true))
  on conflict (tenant_id) do update set avisar_publicacion = excluded.avisar_publicacion, actualizado_en = now();
  return true;
end
$$;

create function horario.dia_texto(p_t timestamptz, p_tz text) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select (array['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'])[extract(isodow from p_t at time zone p_tz)::int] || ' '
      || extract(day from p_t at time zone p_tz)::int || ' '
      || (array['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'])[extract(month from p_t at time zone p_tz)::int]
      || ' ' || to_char(p_t at time zone p_tz, 'HH24:MI')
$$;

-- Compara la versión publicada con la anterior y encola un aviso por persona afectada que tenga cuenta con correo.
create function horario.avisar_publicacion(p_tenant uuid, p_usuario uuid, p_cuadrante uuid, p_numero int) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c l4.cuadrante;
  v_tz text;
  w record;
  l record;
  v_lineas text;
  v_email text;
  v_enc int := 0;
  v_sin int := 0;
begin
  if not coalesce((select a.avisar_publicacion from horario.ajuste_tenant a where a.tenant_id = p_tenant), true) then
    return jsonb_build_object('encolados', 0, 'sin_correo', 0, 'desactivado', true);
  end if;
  select * into c from l4.cuadrante x where x.tenant_id = p_tenant and x.id = p_cuadrante;
  v_tz := horario.tz_sede(p_tenant, c.sede_id);
  for w in
    select distinct q.worker_ref from (
      select n.worker_ref from l4.turno_asignado n
        left join l4.turno_asignado o on o.cuadrante_id = n.cuadrante_id and o.turno_ref = n.turno_ref and o.numero = p_numero - 1
       where n.tenant_id = p_tenant and n.cuadrante_id = p_cuadrante and n.numero = p_numero and n.worker_ref is not null
         and (o.turno_ref is null or (o.worker_ref, o.inicio, o.fin, o.puesto_id, o.descanso_min, o.nota) is distinct from (n.worker_ref, n.inicio, n.fin, n.puesto_id, n.descanso_min, n.nota))
      union
      select o.worker_ref from l4.turno_asignado o
       where o.tenant_id = p_tenant and o.cuadrante_id = p_cuadrante and o.numero = p_numero - 1 and o.worker_ref is not null
         and not exists (select 1 from l4.turno_asignado n where n.cuadrante_id = o.cuadrante_id and n.turno_ref = o.turno_ref and n.numero = p_numero
                            and (n.worker_ref, n.inicio, n.fin, n.puesto_id, n.descanso_min, n.nota) is not distinct from (o.worker_ref, o.inicio, o.fin, o.puesto_id, o.descanso_min, o.nota))
    ) q
  loop
    select string_agg(x.linea, E'\n' order by x.ini) into v_lineas from (
      select n.inicio ini, '- Nuevo: ' || horario.dia_texto(n.inicio, v_tz) || ' a ' || to_char(n.fin at time zone v_tz, 'HH24:MI')
             || coalesce(' (' || (select p.nombre from plan.puesto p where p.id = n.puesto_id) || ')', '') linea
        from l4.turno_asignado n
        left join l4.turno_asignado o on o.cuadrante_id = n.cuadrante_id and o.turno_ref = n.turno_ref and o.numero = p_numero - 1 and o.worker_ref is not distinct from n.worker_ref
       where n.tenant_id = p_tenant and n.cuadrante_id = p_cuadrante and n.numero = p_numero and n.worker_ref = w.worker_ref and o.turno_ref is null
      union all
      select n.inicio, '- Cambiado: ' || horario.dia_texto(n.inicio, v_tz) || ' a ' || to_char(n.fin at time zone v_tz, 'HH24:MI')
        from l4.turno_asignado n join l4.turno_asignado o on o.cuadrante_id = n.cuadrante_id and o.turno_ref = n.turno_ref and o.numero = p_numero - 1 and o.worker_ref = n.worker_ref
       where n.tenant_id = p_tenant and n.cuadrante_id = p_cuadrante and n.numero = p_numero and n.worker_ref = w.worker_ref
         and (o.inicio, o.fin, o.puesto_id, o.descanso_min, o.nota) is distinct from (n.inicio, n.fin, n.puesto_id, n.descanso_min, n.nota)
      union all
      select o.inicio, '- Retirado: ' || horario.dia_texto(o.inicio, v_tz) || ' a ' || to_char(o.fin at time zone v_tz, 'HH24:MI')
        from l4.turno_asignado o
       where o.tenant_id = p_tenant and o.cuadrante_id = p_cuadrante and o.numero = p_numero - 1 and o.worker_ref = w.worker_ref
         and not exists (select 1 from l4.turno_asignado n where n.cuadrante_id = o.cuadrante_id and n.turno_ref = o.turno_ref and n.numero = p_numero and n.worker_ref = o.worker_ref)
    ) x;
    select u.email into v_email from core.trabajador t join auth.users u on u.id = t.user_id
     where t.tenant_id = p_tenant and t.worker_ref = w.worker_ref;
    if v_email is null or v_lineas is null then
      v_sin := v_sin + 1;
      continue;
    end if;
    insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
    values (p_tenant, p_usuario, v_email, 'Tu cuadrante ha cambiado',
            'Se ha publicado una nueva versión del cuadrante de la semana del ' || to_char(c.desde, 'DD/MM/YYYY') || E'.\n\n' || v_lineas
              || E'\n\nEntra en la app para ver el detalle de cada turno.', 'cuadrante_publicado');
    v_enc := v_enc + 1;
  end loop;
  return jsonb_build_object('encolados', v_enc, 'sin_correo', v_sin, 'desactivado', false);
end
$$;

create or replace function api.publicar(p_cuadrante uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r jsonb;
begin
  r := horario.publicar(p_cuadrante, null);
  return r || jsonb_build_object('avisos_cola', horario.avisar_publicacion(s.tenant, s.usuario, p_cuadrante, (r ->> 'numero')::int));
end
$$;

create or replace function api.publicar_dias(p_cuadrante uuid, p_dias date[]) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r jsonb;
begin
  r := horario.publicar(p_cuadrante, p_dias);
  return r || jsonb_build_object('avisos_cola', horario.avisar_publicacion(s.tenant, s.usuario, p_cuadrante, (r ->> 'numero')::int));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Adjuntos del turno con identificador del teléfono
-- ---------------------------------------------------------------------------------------------

drop function api.adjuntar_a_turno(uuid, text, text, int, bytea, text);
create function api.adjuntar_a_turno(p_turno_ref uuid, p_nombre text, p_mime text, p_bytes int, p_huella bytea, p_objeto text,
                                     p_id_cliente uuid default gen_random_uuid()) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t l4.turno_asignado;
  v_id uuid := coalesce(p_id_cliente, gen_random_uuid());
begin
  t := horario.turno_vigente(s, p_turno_ref);
  if horario.rol_en_turno(s, t) not in ('trabajador', 'gestor') then
    raise exception 'No puedes adjuntar archivos a este turno' using errcode = '42501';
  end if;
  if p_huella is null or octet_length(p_huella) <> 32 or coalesce(p_objeto, '') !~ '^[A-Za-z0-9_./-]{1,200}$'
     or left(p_objeto, 37) <> s.tenant::text || '/' or position('..' in p_objeto) > 0 or position('//' in p_objeto) > 0 then
    raise exception 'Archivo mal formado' using errcode = '22023';
  end if;
  if exists (select 1 from horario.turno_adjunto a where a.id = v_id) then
    if exists (select 1 from horario.turno_adjunto a where a.id = v_id and a.tenant_id = s.tenant and a.turno_ref = t.turno_ref) then
      return v_id;
    end if;
    raise exception 'Identificador ya usado' using errcode = '23505';
  end if;
  insert into horario.turno_adjunto (id, tenant_id, turno_ref, nombre, mime, bytes, huella, objeto, subido_por)
  values (v_id, s.tenant, t.turno_ref, btrim(p_nombre), lower(p_mime), p_bytes, p_huella, p_objeto, s.actor);
  return v_id;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Previsión de actividad sobre el histórico
-- ---------------------------------------------------------------------------------------------
-- Modelo simple y explicable: para cada día de la semana y franja (60 min por defecto) se promedia cuántas personas había
-- trabajando en los mismos días de las últimas N semanas, dando más peso a las más recientes (la semana de hace k pesa N-k+1).
-- Se descartan los festivos y los días en que la sede no tuvo ninguna actividad. La fuente son los fichajes cerrados; si la sede
-- no tiene fichajes en ese periodo se usan los turnos que se publicaron (fuente «planificado»). La confianza sale del número de
-- semanas usadas y de lo que varía cada franja.

alter table horario.necesidad add column origen text not null default 'manual' check (origen in ('manual', 'prevision'));
create or replace view api.necesidades with (security_invoker = true) as
  select id, sede_id, dia_semana, fecha, hora_inicio, hora_fin, puesto_id, personas, vigente_desde, vigente_hasta, origen from horario.necesidad;

create function horario.prevision(p_tenant uuid, p_sede uuid, p_lunes date, p_semanas int, p_paso int) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tz text := horario.tz_sede(p_tenant, p_sede);
  v_ini timestamptz := horario.instante(p_tenant, p_sede, p_lunes - 7 * p_semanas, '00:00');
  v_fin timestamptz := horario.instante(p_tenant, p_sede, p_lunes, '00:00');
  v_fuente text := 'fichajes';
  v_n_slots int := 1440 / p_paso;
  v_dias jsonb := '[]';
  v_hay int;
  v_semanas_usadas int;
  v_cv numeric;
  dow int;
  v_fr jsonb;
  v_fecha date;
  v_fest boolean;
begin
  create temporary table if not exists pg_temp.prev_uso (fecha date, idx int, personas numeric) on commit drop;
  delete from pg_temp.prev_uso;
  insert into pg_temp.prev_uso
  with tr as (
    select t.inicio, t.fin from core.trabajador w, lateral l1.tramos(p_tenant, w.worker_ref, v_ini, v_fin) t
     where w.tenant_id = p_tenant and w.sede_id = p_sede and t.computa and t.fin is not null),
  sl as (
    select (g.s)::date fecha, ((extract(epoch from g.s - date_trunc('day', g.s)) / 60)::int / p_paso) idx,
           greatest(0, extract(epoch from least(tr.fin at time zone v_tz, g.s + make_interval(mins => p_paso)) - greatest(tr.inicio at time zone v_tz, g.s)) / 60) min
      from tr, lateral generate_series(date_bin(make_interval(mins => p_paso), tr.inicio at time zone v_tz, timestamp '2000-01-01'), tr.fin at time zone v_tz - interval '1 second',
                                       make_interval(mins => p_paso)) g(s))
  select fecha, idx, sum(min) / p_paso from sl group by 1, 2;
  select count(*) into v_hay from pg_temp.prev_uso;
  if v_hay = 0 then
    v_fuente := 'planificado';
    insert into pg_temp.prev_uso
    with tr as (
      select t.inicio, t.fin from l4.turnos_vigentes(p_tenant) t where t.sede_id = p_sede and t.worker_ref is not null and t.inicio >= v_ini and t.inicio < v_fin),
    sl as (
      select (g.s)::date fecha, ((extract(epoch from g.s - date_trunc('day', g.s)) / 60)::int / p_paso) idx,
             greatest(0, extract(epoch from least(tr.fin at time zone v_tz, g.s + make_interval(mins => p_paso)) - greatest(tr.inicio at time zone v_tz, g.s)) / 60) min
        from tr, lateral generate_series(date_bin(make_interval(mins => p_paso), tr.inicio at time zone v_tz, timestamp '2000-01-01'), tr.fin at time zone v_tz - interval '1 second',
                                         make_interval(mins => p_paso)) g(s))
    select fecha, idx, sum(min) / p_paso from sl group by 1, 2;
    select count(*) into v_hay from pg_temp.prev_uso;
  end if;
  if v_hay = 0 then
    return jsonb_build_object('fuente', 'ninguna', 'semanas_usadas', 0, 'paso_min', p_paso, 'confianza', 'ninguna', 'dias', '[]'::jsonb,
      'metodo', 'Sin fichajes ni turnos publicados en las últimas ' || p_semanas || ' semanas: no hay base para prever.');
  end if;
  select count(distinct (p_lunes - d.fecha - 1) / 7) into v_semanas_usadas from (select distinct fecha from pg_temp.prev_uso) d;
  for dow in 0 .. 6 loop
    v_fecha := p_lunes + dow;
    v_fest := exists (select 1 from horario.festivo f where f.tenant_id = p_tenant and f.fecha = v_fecha and (f.sede_id is null or f.sede_id = p_sede) and not f.medio_dia);
    with fechas as (
      select g::date fecha, (p_lunes - g::date - 1) / 7 hace
        from generate_series(p_lunes - 7 * p_semanas + dow, p_lunes - 1, interval '7 days') g
       where extract(isodow from g)::int - 1 = dow
         and not exists (select 1 from horario.festivo f where f.tenant_id = p_tenant and f.fecha = g::date and (f.sede_id is null or f.sede_id = p_sede) and not f.medio_dia)),
    activas as (select f.* from fechas f where exists (select 1 from pg_temp.prev_uso u where u.fecha = f.fecha)),
    rej as (
      select a.hace, s.idx, coalesce(u.personas, 0) p, (p_semanas - a.hace) peso
        from activas a cross join generate_series(0, v_n_slots - 1) s(idx) left join pg_temp.prev_uso u on u.fecha = a.fecha and u.idx = s.idx),
    agg as (
      select idx, sum(p * peso) / sum(peso) media, min(p) minimo, max(p) maximo, count(*) n, stddev_pop(p) dev from rej group by idx)
    select coalesce(jsonb_agg(jsonb_build_object(
             'inicio', to_char(time '00:00' + make_interval(mins => idx * p_paso), 'HH24:MI'),
             'fin', case when (idx + 1) * p_paso >= 1440 then '24:00' else to_char(time '00:00' + make_interval(mins => (idx + 1) * p_paso), 'HH24:MI') end,
             'personas', round(media, 2), 'minimo', round(minimo, 2), 'maximo', round(maximo, 2), 'semanas', n) order by idx) filter (where media >= 0.05), '[]'::jsonb)
      into v_fr from agg;
    v_dias := v_dias || jsonb_build_object('fecha', v_fecha, 'dia_semana', dow, 'festivo', v_fest, 'franjas', case when v_fest then '[]'::jsonb else v_fr end);
  end loop;
  return jsonb_build_object('fuente', v_fuente, 'semanas_usadas', v_semanas_usadas, 'paso_min', p_paso,
    'confianza', case when v_semanas_usadas >= 6 then 'alta' when v_semanas_usadas >= 3 then 'media' else 'baja' end,
    'metodo', 'Promedio de las personas que había trabajando en los mismos días de la semana durante las últimas ' || p_semanas
              || ' semanas (' || case when v_fuente = 'fichajes' then 'fichajes cerrados' else 'turnos publicados, porque no hay fichajes' end
              || '), con más peso en las semanas recientes; sin festivos ni días sin actividad.',
    'dias', v_dias);
end
$$;

create function api.prevision_actividad(p_sede uuid, p_lunes date, p_semanas int default 8, p_paso_min int default 60) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('cuadrantes');
  perform l1.exigir_gestion(s);
  perform l4.exigir_sede(s, p_sede);
  if p_lunes is null or extract(isodow from p_lunes) <> 1 then
    raise exception 'La semana debe empezar en lunes' using errcode = '22023';
  end if;
  if p_semanas not between 2 and 26 or p_paso_min not in (15, 30, 60) then
    raise exception 'Parámetros de previsión no válidos' using errcode = '22023';
  end if;
  return horario.prevision(s.tenant, p_sede, p_lunes, p_semanas, p_paso_min);
end
$$;

-- Convierte la previsión de una semana en necesidades de personal de ese rango (origen «prevision»), sustituyendo las que
-- una previsión anterior dejó en esas fechas. Las necesidades manuales no se tocan.
create function api.aplicar_prevision(p_sede uuid, p_lunes date, p_semanas int default 8, p_paso_min int default 60, p_minimo numeric default 0.5) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_p jsonb;
  d jsonb;
  f jsonb;
  v_n int := 0;
  v_borradas int;
  v_ini text;
  v_fin text;
  v_pers int;
  v_act int;
begin
  perform app.exigir_modulo('cuadrantes');
  perform l1.exigir_gestion(s);
  perform l4.exigir_sede(s, p_sede);
  v_p := api.prevision_actividad(p_sede, p_lunes, p_semanas, p_paso_min);
  if v_p ->> 'fuente' = 'ninguna' then
    return jsonb_build_object('creadas', 0, 'borradas', 0, 'motivo', 'sin_base');
  end if;
  delete from horario.necesidad where tenant_id = s.tenant and sede_id = p_sede and origen = 'prevision' and fecha between p_lunes and p_lunes + 6;
  get diagnostics v_borradas = row_count;
  for d in select x from jsonb_array_elements(v_p -> 'dias') x loop
    v_ini := null; v_fin := null; v_act := 0;
    for f in select x from jsonb_array_elements(d -> 'franjas') x order by x ->> 'inicio' loop
      v_pers := case when (f ->> 'personas')::numeric >= p_minimo then greatest(1, round((f ->> 'personas')::numeric)::int) else 0 end;
      if v_act > 0 and (v_pers <> v_act or f ->> 'inicio' <> v_fin) then
        insert into horario.necesidad (tenant_id, sede_id, fecha, hora_inicio, hora_fin, personas, origen)
        values (s.tenant, p_sede, (d ->> 'fecha')::date, v_ini::time, case when v_fin = '24:00' then time '23:59:59' else v_fin::time end, v_act, 'prevision');
        v_n := v_n + 1;
        v_act := 0;
      end if;
      if v_pers > 0 then
        if v_act = 0 then
          v_ini := f ->> 'inicio';
          v_act := v_pers;
        end if;
        v_fin := f ->> 'fin';
      end if;
    end loop;
    if v_act > 0 then
      insert into horario.necesidad (tenant_id, sede_id, fecha, hora_inicio, hora_fin, personas, origen)
      values (s.tenant, p_sede, (d ->> 'fecha')::date, v_ini::time, case when v_fin = '24:00' then time '23:59:59' else v_fin::time end, v_act, 'prevision');
      v_n := v_n + 1;
    end if;
  end loop;
  return jsonb_build_object('creadas', v_n, 'borradas', v_borradas, 'fuente', v_p ->> 'fuente', 'confianza', v_p ->> 'confianza');
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 99. Permisos
-- ---------------------------------------------------------------------------------------------

grant execute on function
  api.estado_cierre(uuid, date, date), api.reglas_laborales(), api.guardar_reglas_laborales(int, int, int, int, time, time, int),
  api.restaurar_reglas_laborales(), api.alertas_cuadrante(uuid, date), api.alertas_turno(uuid, uuid, timestamptz, timestamptz, int, uuid),
  api.reparto_anual(uuid, int), api.fijar_aviso_publicacion(boolean), api.publicar(uuid), api.publicar_dias(uuid, date[]),
  api.adjuntar_a_turno(uuid, text, text, int, bytea, text, uuid), api.prevision_actividad(uuid, date, int, int),
  api.aplicar_prevision(uuid, date, int, int, numeric)
  to authenticated;
