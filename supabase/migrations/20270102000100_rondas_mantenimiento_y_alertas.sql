-- Rondas, correcciones de operación (D-RON-21 y D-RON-22).
--  1. La tarea pg_cron ron-mantenimiento pasa de cada minuto a cada 5 minutos. El seguimiento ya evalúa lo vencido cada 15 s mientras alguien
--     lo tiene abierto (api.ron_seguimiento), de modo que la tarea solo cubre el caso de que nadie mire.
--  2. La alerta «dispositivo no vinculado» se agrupa por ronda: antes había una por lectura (clave lectura:<id>:dispositivo) y una ronda de
--     diez puntos generaba diez alertas y diez avisos. Ahora hay una por ronda (clave ronda:<id>:dispositivo); la marca de cada lectura
--     sigue en la lectura y en el informe. Las alertas ya creadas no se tocan.

create or replace function ron.programar_mantenimiento() returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if to_regnamespace('cron') is null then return 'sin_pg_cron'; end if;
  -- unschedule falla si la tarea no existe (instalación nueva): se ignora y se programa igualmente.
  begin
    execute $c$select cron.unschedule('ron-mantenimiento')$c$;
  exception when others then
    null;
  end;
  execute $c$select cron.schedule('ron-mantenimiento', '*/5 * * * *', 'select ron.mantenimiento()')$c$;
  return 'programada';
end $$;
select ron.programar_mantenimiento();

create or replace function ron.alertar(p_tenant uuid, p_sede uuid, p_ronda uuid, p_punto uuid, p_worker uuid, p_tipo text, p_severidad text,
                                       p_clave text, p_detalle jsonb, p_texto text) returns bigint
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id bigint;
  v_n int;
  v_clave text := case when p_tipo = 'dispositivo_no_vinculado' and p_ronda is not null then 'ronda:' || p_ronda || ':dispositivo' else p_clave end;
begin
  insert into ron.alerta (tenant_id, sede_id, ronda_id, punto_id, worker_ref, tipo, severidad, clave, detalle)
  values (p_tenant, p_sede, p_ronda, p_punto, p_worker, p_tipo, p_severidad, v_clave, coalesce(p_detalle, '{}'))
  on conflict (tenant_id, clave) do nothing
  returning id into v_id;
  if v_id is not null then
    v_n := ron.encolar_avisos(p_tenant, 'Kanten Ops, rondas: ' || p_texto, p_texto || E'\n\nAbre el seguimiento de rondas de la consola para verla y gestionarla.');
    update ron.alerta set avisos = v_n where id = v_id;
  end if;
  return v_id;
end $$;
