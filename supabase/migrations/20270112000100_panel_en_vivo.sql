-- Panel en vivo de la consola (bloque UI). Decisiones D-UI-5 a D-UI-7 de docs/REGISTRO_DE_DECISIONES.md.
--
-- El panel lee casi todo de funciones y vistas que ya existían (ausencias, incidencias de pausas, rondas, dispositivos, fichajes con
-- evidencia). Faltaban dos cosas, y esta migración añade solo esas dos:
--  1. api.panel_resumen: lo que ninguna función daba junto y con coste razonable, a saber quién está presente ahora, cuántos fichajes
--     hubo hoy y las horas planificadas y trabajadas por día del periodo, con el ámbito de cada rol (el operario ve solo lo suyo, el
--     supervisor solo sus sedes, el administrador y el dispatcher todo el cliente). No escribe nada.
--  2. panel.config: la plantilla de panel que el administrador elige para toda su empresa y los widgets que decide ocultar. Una fila
--     por cliente, con tenant_id y RLS de solo lectura; la escritura pasa por api.panel_guardar_config, solo para el administrador
--     con segundo factor.
-- El panel no es un módulo contratable: las tarjetas de cada módulo se activan o se muestran como vista previa según los módulos del
-- cliente, que ya expone el perfil de la sesión.

create schema panel;
revoke all on schema panel from public, anon;
grant usage on schema panel to authenticated;

create table panel.config (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  plantilla text not null default 'general'
    check (plantilla in ('general', 'limpieza', 'mantenimiento', 'vigilancia', 'servicios_profesionales')),
  ocultos text[] not null default '{}' check (cardinality(ocultos) <= 64),
  actualizado_por uuid,
  actualizado_en timestamptz not null default now()
);

revoke all on panel.config from public, anon, authenticated, service_role;
alter table panel.config enable row level security;
grant select on panel.config to authenticated;

-- Cualquier rol del cliente lee la plantilla de su empresa, para que todos vean el mismo panel de base.
create policy leer on panel.config for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() is not null and app.current_rol() <> 'superadmin');

create view api.panel_config with (security_invoker = true) as
  select c.plantilla, c.ocultos, c.actualizado_en from panel.config c;
grant select on api.panel_config to authenticated;

-- Guarda la plantilla y los widgets ocultos de la empresa. Los identificadores de widget los define el código de la consola
-- (src/paneles/definiciones.ts); aquí solo se valida su forma para que no entre texto arbitrario.
create function api.panel_guardar_config(p_plantilla text, p_ocultos text[] default '{}') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_ocultos text[] := coalesce((select array_agg(distinct o order by o) from unnest(coalesce(p_ocultos, '{}')) o), '{}');
begin
  perform l1.exigir_admin_mfa(s);
  if p_plantilla is null or p_plantilla not in ('general', 'limpieza', 'mantenimiento', 'vigilancia', 'servicios_profesionales') then
    raise exception 'Plantilla de panel desconocida' using errcode = '22023';
  end if;
  if cardinality(v_ocultos) > 64 or exists (select 1 from unnest(v_ocultos) o where o is null or o !~ '^[a-z0-9_]{1,40}$') then
    raise exception 'Lista de widgets ocultos no válida' using errcode = '22023';
  end if;
  insert into panel.config (tenant_id, plantilla, ocultos, actualizado_por, actualizado_en)
  values (s.tenant, p_plantilla, v_ocultos, s.usuario, clock_timestamp())
  on conflict (tenant_id) do update
    set plantilla = excluded.plantilla, ocultos = excluded.ocultos, actualizado_por = excluded.actualizado_por, actualizado_en = excluded.actualizado_en
    where panel.config.tenant_id = excluded.tenant_id;
  return jsonb_build_object('plantilla', p_plantilla, 'ocultos', to_jsonb(v_ocultos));
end
$$;

-- Resumen del panel: presentes ahora, fichajes de hoy y horas planificadas frente a trabajadas por día.
-- Ámbito: operario, solo sus fichas; supervisor, solo sus sedes (una sede fuera de ellas se rechaza); administrador y dispatcher, todo
-- el cliente. Las horas trabajadas salen de los tramos del libro (l1.tramos, que ya aplica las correcciones aprobadas) y las planificadas,
-- de los turnos de la versión vigente de cada cuadrante, ambas por día de la zona horaria de la sede. Con más de 400 personas en
-- el ámbito el resultado sale truncado y lo dice.
create function api.panel_resumen(p_desde date, p_hasta date, p_sede uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_ahora timestamptz := clock_timestamp();
  v_ids uuid[];
  v_n int;
  v_truncado boolean := false;
  v_presentes jsonb;
  v_n_presentes int;
  v_entradas int;
  v_salidas int;
  v_horas jsonb;
begin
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

  -- Personas del ámbito: ids de trabajador en una tabla temporal de la consulta, para no repetir el criterio de rol.
  create temporary table if not exists pg_temp.panel_ambito (worker_ref uuid, sede_id uuid, tz text) on commit drop;
  delete from pg_temp.panel_ambito where true;
  insert into pg_temp.panel_ambito (worker_ref, sede_id, tz)
  select t.worker_ref, t.sede_id, horario.tz_sede(s.tenant, t.sede_id)
    from core.trabajador t
   where t.tenant_id = s.tenant and t.estado <> 'baja'
     and (p_sede is null or t.sede_id = p_sede)
     and (case s.rol
            when 'operario' then t.user_id = s.usuario
            when 'supervisor' then t.sede_id = any (s.sedes)
            else true end)
   order by t.creado_en, t.id
   limit 401;
  select count(*) into v_n from pg_temp.panel_ambito;
  if v_n > 400 then
    v_truncado := true;
    delete from pg_temp.panel_ambito a where a.ctid in (select b.ctid from pg_temp.panel_ambito b offset 400);
    v_n := 400;
  end if;

  -- Presentes ahora: tramos abiertos de las últimas 24 horas.
  select coalesce(jsonb_agg(jsonb_build_object('sede_id', x.sede_id, 'n', x.n) order by x.sede_id), '[]'::jsonb), coalesce(sum(x.n), 0)::int
    into v_presentes, v_n_presentes
    from (select a.sede_id, count(distinct a.worker_ref) as n
            from pg_temp.panel_ambito a
            cross join lateral l1.tramos(s.tenant, a.worker_ref, v_ahora - interval '24 hours', v_ahora + interval '1 hour') t
           where t.estado = 'abierta'
           group by a.sede_id) x;

  -- Fichajes de hoy: entradas y salidas del día de la sede.
  select count(*) filter (where e.event_type = 'entrada'), count(*) filter (where e.event_type = 'salida')
    into v_entradas, v_salidas
    from pg_temp.panel_ambito a
    join ledger.evento e on e.tenant_id = s.tenant and e.worker_ref = a.worker_ref
   where e.event_type in ('entrada', 'salida')
     and e.t_wall >= (v_ahora - interval '2 days') and e.t_wall <= v_ahora + interval '1 day'
     and (e.t_wall at time zone a.tz)::date = (v_ahora at time zone a.tz)::date;

  -- Horas por día: planificadas (turnos vigentes) y trabajadas (tramos que computan), en minutos.
  select coalesce(jsonb_agg(jsonb_build_object('fecha', d.dia, 'planificadas_min', round(coalesce(pl.min, 0)), 'trabajadas_min', round(coalesce(tr.min, 0)))
                            order by d.dia), '[]'::jsonb)
    into v_horas
    from generate_series(p_desde, p_hasta, interval '1 day') g
    cross join lateral (select g::date as dia) d
    left join lateral (
      select sum(greatest(0, extract(epoch from t.fin - t.inicio) / 60 - t.descanso_min)) as min
        from pg_temp.panel_ambito a
        join l4.turnos_vigentes(s.tenant) t on t.worker_ref = a.worker_ref
       where (t.inicio at time zone a.tz)::date = d.dia) pl on true
    left join lateral (
      select sum(q.duracion_s) / 60.0 as min
        from pg_temp.panel_ambito a
        cross join lateral l1.tramos(s.tenant, a.worker_ref, d.dia::timestamp at time zone a.tz, (d.dia + 1)::timestamp at time zone a.tz) q
       where q.computa and q.duracion_s is not null and (q.inicio at time zone a.tz)::date = d.dia) tr on true;

  return jsonb_build_object(
    'desde', p_desde, 'hasta', p_hasta, 'sede_id', p_sede, 'rol', s.rol, 'truncado', v_truncado,
    'trabajadores', v_n,
    'presentes', v_n_presentes, 'presentes_por_sede', v_presentes,
    'fichajes_hoy', jsonb_build_object('entradas', v_entradas, 'salidas', v_salidas),
    'horas_diarias', v_horas);
end
$$;

revoke all on function api.panel_guardar_config(text, text[]), api.panel_resumen(date, date, uuid) from public, anon, authenticated, service_role;
grant execute on function api.panel_guardar_config(text, text[]), api.panel_resumen(date, date, uuid) to authenticated;
