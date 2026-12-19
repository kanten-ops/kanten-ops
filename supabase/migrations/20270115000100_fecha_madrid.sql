-- Fecha de la sede en lugar de la fecha UTC al generar trabajo periódico (series de equipo, rondas y visitas programadas).
--
-- Problema. Supabase corre en UTC y los tres generadores medían el horizonte («hoy más 14 días», «hoy más 3») con current_date, que es la fecha UTC,
-- mientras que el resto de la lógica de cada uno (generar_serie, generar_programacion) ya trabajaba con la fecha de la sede. Entre las 23:00 y las
-- 24:00 UTC en invierno (22:00 a 24:00 en verano) Madrid ya está en el día siguiente: el horizonte quedaba un día corto, y las visitas programadas
-- empezaban a generarse desde un día UTC que para la sede ya era ayer. Cada función de abajo usa ahora (now() at time zone <zona de la sede>)::date.
--
-- Las funciones se redefinen con CREATE OR REPLACE y se han copiado de la definición vigente en la base (pg_get_functiondef) con la única
-- sustitución de current_date, de modo que firma, permisos, search_path y propietario no cambian. Las migraciones anteriores ya están aplicadas en
-- el servicio alojado y no se editan.
--
-- Lo que NO se cambia aquí, a propósito: las funciones de lectura y de saldos que usan current_date como valor por defecto de un parámetro o como
-- criterio de «vencido» (contadores, devengos, caducidad de arrastres, préstamos vencidos, cobro.medir_tamano) y las de retención o purga, que
-- comparan fechas de conservación y no dependen de la zona. Quedan anotadas en docs/ESTADO_Y_PENDIENTES.md.

-- Series de equipo: el horizonte de generación se cuenta desde el día de la sede, no desde el día UTC.
CREATE OR REPLACE FUNCTION api.equipo_generar_series(p_hasta date DEFAULT NULL::date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  s l1.sesion := l1.sesion();
  r equipo.serie;
  v_n int := 0;
begin
  perform app.exigir_modulo('equipo');
  perform equipo.exigir_gestor(s);
  for r in select * from equipo.serie x where x.tenant_id = s.tenant and x.activa loop
    if s.rol = 'supervisor' and not coalesce(r.sede_id = any (s.sedes), false) then continue; end if;
    v_n := v_n + equipo.generar_serie(r, least(coalesce(p_hasta, (now() at time zone equipo.tz(r.tenant_id, r.sede_id))::date + 14), (now() at time zone equipo.tz(r.tenant_id, r.sede_id))::date + 90));
  end loop;
  return v_n;
end $function$;

-- Series de equipo: el trabajo periódico usa el mismo día de la sede.
CREATE OR REPLACE FUNCTION equipo.generar_series_todas()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  r equipo.serie;
  v_n int := 0;
begin
  for r in select * from equipo.serie x where x.activa and cobro.empresa_activa(x.tenant_id) loop
    v_n := v_n + equipo.generar_serie(r, (now() at time zone equipo.tz(r.tenant_id, r.sede_id))::date + 14);
  end loop;
  return v_n;
end $function$;

-- Rondas: el horizonte de generación de la tarea periódica se cuenta desde el día de la sede.
CREATE OR REPLACE FUNCTION ron.mantenimiento(p_dias integer DEFAULT 3)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  t record;
  p ron.programacion;
  v_gen int := 0;
  v_eval int := 0;
begin
  for t in select m.tenant_id from core.modulo_tenant m where m.modulo = 'rondas' and m.activo and cobro.empresa_activa(m.tenant_id) loop
    for p in select * from ron.programacion x where x.tenant_id = t.tenant_id and x.activa loop
      v_gen := v_gen + ron.generar_programacion(p, (now() at time zone horario.tz_sede(p.tenant_id, p.sede_id))::date + p_dias);
    end loop;
    perform ron.evaluar(t.tenant_id, null);
    v_eval := v_eval + 1;
  end loop;
  return jsonb_build_object('generadas', v_gen, 'clientes', v_eval);
end $function$;

-- Rondas: el horizonte de generación manual se cuenta desde el día de la sede de cada programación.
CREATE OR REPLACE FUNCTION api.ron_generar(p_hasta date DEFAULT NULL::date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  s l1.sesion := l1.sesion();
  p ron.programacion;
  v_n int := 0;
begin
  perform app.exigir_modulo('rondas');
  perform l1.exigir_gestion(s);
  for p in select * from ron.programacion x where x.tenant_id = s.tenant and x.activa and (s.rol = 'admin_tenant' or x.sede_id = any (s.sedes)) loop
    v_n := v_n + ron.generar_programacion(p, least(coalesce(p_hasta, (now() at time zone horario.tz_sede(p.tenant_id, p.sede_id))::date + 3), (now() at time zone horario.tz_sede(p.tenant_id, p.sede_id))::date + 45));
  end loop;
  return v_n;
end $function$;

-- Rondas: la fecha de inicio por defecto y el horizonte inicial son los del día de la sede de la ruta.
CREATE OR REPLACE FUNCTION api.ron_guardar_programacion(p_id uuid, p_ruta uuid, p_nombre text, p_modo text, p_cada_min integer, p_hora_inicio time without time zone, p_hora_fin time without time zone, p_horas time without time zone[], p_dias integer[], p_duracion_min integer, p_tol_inicio integer, p_tol_fin integer, p_asignacion text, p_worker uuid, p_puesto uuid, p_desde date, p_hasta date, p_activa boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  s l1.sesion := l1.sesion();
  r ron.ruta;
  p ron.programacion;
  v_n int;
begin
  perform app.exigir_modulo('rondas');
  select * into r from ron.ruta x where x.tenant_id = s.tenant and x.id = p_ruta;
  if not found then raise exception 'La ruta no existe' using errcode = '42501'; end if;
  perform l4.exigir_sede(s, r.sede_id);
  if p_asignacion = 'persona' and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker) then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '22023';
  end if;
  select * into p from ron.programacion x where x.id = p_id;
  if found and p.tenant_id <> s.tenant then raise exception 'Identificador en uso' using errcode = '42501'; end if;
  if found then
    update ron.programacion set ruta_id = p_ruta, sede_id = r.sede_id, nombre = btrim(p_nombre), modo = p_modo, cada_min = p_cada_min,
           hora_inicio = p_hora_inicio, hora_fin = p_hora_fin, horas = coalesce(p_horas, '{}'), dias = coalesce(p_dias, '{1,2,3,4,5,6,7}'),
           duracion_min = coalesce(p_duracion_min, 60), tolerancia_inicio_min = p_tol_inicio, tolerancia_fin_min = p_tol_fin,
           asignacion = p_asignacion, worker_ref = p_worker, puesto_id = p_puesto, desde = coalesce(p_desde, desde), hasta = p_hasta,
           activa = coalesce(p_activa, true)
     where id = p_id returning * into p;
  else
    insert into ron.programacion (id, tenant_id, ruta_id, sede_id, nombre, modo, cada_min, hora_inicio, hora_fin, horas, dias, duracion_min,
      tolerancia_inicio_min, tolerancia_fin_min, asignacion, worker_ref, puesto_id, desde, hasta, activa, creado_por)
    values (p_id, s.tenant, p_ruta, r.sede_id, btrim(p_nombre), p_modo, p_cada_min, p_hora_inicio, p_hora_fin, coalesce(p_horas, '{}'),
      coalesce(p_dias, '{1,2,3,4,5,6,7}'), coalesce(p_duracion_min, 60), p_tol_inicio, p_tol_fin, p_asignacion, p_worker, p_puesto,
      coalesce(p_desde, (now() at time zone horario.tz_sede(s.tenant, r.sede_id))::date), p_hasta, coalesce(p_activa, true), s.actor)
    returning * into p;
  end if;
  v_n := ron.generar_programacion(p, (now() at time zone horario.tz_sede(s.tenant, r.sede_id))::date + 3);
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.programacion', 'ron.programacion:' || p_id, null, jsonb_build_object('generadas', v_n)::text);
  return jsonb_build_object('id', p_id, 'generadas', v_n);
end $function$;

-- Visitas programadas: la generación empieza en el día de la sede, no en el día UTC.
CREATE OR REPLACE FUNCTION act.generar_programacion(p_prog act.programacion, p_hasta date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  d date;
  v_n int := 0;
  v_fin date := least(coalesce(p_prog.hasta, p_hasta), p_hasta);
  v_ok boolean;
  v_id uuid;
begin
  if not p_prog.activa then return 0; end if;
  d := greatest(p_prog.desde, (now() at time zone horario.tz_sede(p_prog.tenant_id, p_prog.sede_id))::date);
  while d <= v_fin loop
    v_ok := case p_prog.recurrencia
      when 'semanal' then extract(isodow from d)::int = any (p_prog.dias_semana)
                          and (((d - date_trunc('week', p_prog.desde)::date) / 7) % p_prog.cada_semanas) = 0
      else extract(day from d)::int = p_prog.dia_mes end;
    if v_ok and not exists (select 1 from act.visita v where v.programacion_id = p_prog.id and v.fecha = d) then
      v_id := gen_random_uuid();
      perform act.crear_visita(p_prog.tenant_id, v_id, p_prog.id, p_prog.inmueble_id, p_prog.servicio_id, p_prog.worker_ref, d, p_prog.hora);
      v_n := v_n + 1;
    end if;
    d := d + 1;
  end loop;
  return v_n;
end $function$;

-- Visitas programadas: el horizonte de la generación manual se cuenta desde el día de la sede de cada programación.
CREATE OR REPLACE FUNCTION api.act_generar_visitas(p_hasta date DEFAULT NULL::date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  s l1.sesion := l1.sesion();
  p act.programacion;
  v_n int := 0;
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  for p in select * from act.programacion x where x.tenant_id = s.tenant and x.activa loop
    v_n := v_n + act.generar_programacion(p, least(coalesce(p_hasta, (now() at time zone horario.tz_sede(p.tenant_id, p.sede_id))::date + 45), (now() at time zone horario.tz_sede(p.tenant_id, p.sede_id))::date + 120));
  end loop;
  return v_n;
end $function$;

-- Visitas programadas: «hoy» y el horizonte inicial son los del día de la sede del inmueble.
CREATE OR REPLACE FUNCTION api.act_programar(p_id uuid, p_inmueble uuid, p_servicio uuid, p_worker uuid, p_recurrencia text, p_cada_semanas integer, p_dias integer[], p_dia_mes integer, p_hora time without time zone, p_desde date, p_hasta date, p_activa boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  s l1.sesion := l1.sesion();
  i act.inmueble;
  p act.programacion;
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  select * into i from act.inmueble x where x.tenant_id = s.tenant and x.id = p_inmueble;
  if not found then raise exception 'El inmueble no existe' using errcode = '42501'; end if;
  perform act.exigir_programar(s, i.sede_id);
  if not exists (select 1 from act.servicio x where x.tenant_id = s.tenant and x.id = p_servicio and x.activo) then raise exception 'El servicio no existe o está archivado' using errcode = '42501'; end if;
  if p_worker is not null and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker and t.sede_id = i.sede_id and t.estado <> 'baja') then
    raise exception 'El trabajador no es de la sede del inmueble' using errcode = '42501';
  end if;
  insert into act.programacion (id, tenant_id, inmueble_id, servicio_id, sede_id, worker_ref, recurrencia, cada_semanas, dias_semana, dia_mes, hora, desde, hasta, activa)
  values (p_id, s.tenant, p_inmueble, p_servicio, i.sede_id, p_worker, p_recurrencia, coalesce(p_cada_semanas, 1), coalesce(p_dias, '{}'), p_dia_mes, p_hora, p_desde, p_hasta, coalesce(p_activa, true))
  on conflict (id) do update set servicio_id = excluded.servicio_id, worker_ref = excluded.worker_ref, hora = excluded.hora,
     hasta = excluded.hasta, activa = excluded.activa
   where act.programacion.tenant_id = s.tenant;
  select * into p from act.programacion x where x.id = p_id and x.tenant_id = s.tenant;
  if not found then raise exception 'Identificador en uso' using errcode = '42501'; end if;
  -- Un cambio de trabajador alcanza a las visitas futuras todavía sin empezar.
  update act.visita set worker_ref = p.worker_ref, hora = p.hora
   where tenant_id = s.tenant and programacion_id = p.id and estado = 'programada' and fecha >= (now() at time zone horario.tz_sede(s.tenant, i.sede_id))::date;
  if not p.activa then
    update act.visita set estado = 'cancelada' where tenant_id = s.tenant and programacion_id = p.id and estado = 'programada' and fecha >= (now() at time zone horario.tz_sede(s.tenant, i.sede_id))::date;
  end if;
  return jsonb_build_object('id', p.id, 'visitas_nuevas', act.generar_programacion(p, (now() at time zone horario.tz_sede(s.tenant, i.sede_id))::date + 60));
end $function$;

-- ---------------------------------------------------------------------------------------------------------------------------------------------
-- Aviso «auth_rls_initplan» del asesor de rendimiento de Supabase (lint 0003). Una política que llama a auth.uid(), auth.jwt() o auth.role()
-- sin envolverla en (select ...) se evalúa fila a fila; envuelta, Postgres la calcula una vez por consulta. El significado es idéntico (las tres
-- funciones son estables dentro de una sentencia). Se reescribe con ALTER POLICY, que conserva el nombre, la orden, los roles y si es permisiva,
-- y solo toca las expresiones. Es idempotente: una expresión ya envuelta no se vuelve a envolver. Recorre el catálogo en lugar de nombrar
-- las políticas para no depender de qué otras migraciones estén aplicadas.
-- ---------------------------------------------------------------------------------------------------------------------------------------------
do $$
declare
  r record;
  v_q text;
  v_w text;
  v_n int := 0;
  v_re constant text := '(?<!select )auth\.(uid|jwt|role)\(\)';
begin
  for r in
    select n.nspname as esquema, c.relname as tabla, pol.polname as politica,
           pg_get_expr(pol.polqual, pol.polrelid) as q, pg_get_expr(pol.polwithcheck, pol.polrelid) as w
      from pg_policy pol
      join pg_class c on c.oid = pol.polrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname not in ('pg_catalog', 'information_schema', 'auth', 'storage', 'extensions')
       and (coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') ~* v_re or coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') ~* v_re)
     order by 1, 2, 3
  loop
    v_q := case when r.q is null then null else regexp_replace(r.q, v_re, '(select auth.\1())', 'gi') end;
    v_w := case when r.w is null then null else regexp_replace(r.w, v_re, '(select auth.\1())', 'gi') end;
    execute format('alter policy %I on %I.%I%s%s', r.politica, r.esquema, r.tabla,
                   case when v_q is null then '' else ' using (' || v_q || ')' end,
                   case when v_w is null then '' else ' with check (' || v_w || ')' end);
    v_n := v_n + 1;
  end loop;
  raise notice 'Políticas con auth.<función>() envuelto en select: %', v_n;
end $$;
