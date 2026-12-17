-- Correcciones de defectos hallados en el servicio alojado (20270107000100).
-- 1. El servicio alojado usa pg-safeupdate y rechaza UPDATE y DELETE sin WHERE (21000); el Postgres local no. Se redefinen con WHERE
--    explícito las dos funciones que lo incumplían. scripts/comprobar-sin-where.mjs vigila que no vuelva a ocurrir.
--    No se editan las migraciones ya aplicadas.
-- 4. La cancelación programada con cancel_at (permanencia) se refleja en cobro.suscripcion (ver más abajo).

create or replace function horario.prevision(p_tenant uuid, p_sede uuid, p_lunes date, p_semanas int, p_paso int) returns jsonb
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
  delete from pg_temp.prev_uso where true;  -- pg-safeupdate exige WHERE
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

create or replace function api.plataforma_gratis_politica_guardar(p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := plataforma.exigir_superadmin();
  cur cobro.politica_gratis := cobro.politica();
begin
  update cobro.politica_gratis set
    dias_inactividad = coalesce((p ->> 'dias_inactividad')::int, cur.dias_inactividad),
    dias_aviso = coalesce((p ->> 'dias_aviso')::int, cur.dias_aviso),
    limite_empresas = coalesce((p ->> 'limite_empresas')::int, cur.limite_empresas),
    modo_limite = coalesce(p ->> 'modo_limite', cur.modo_limite),
    prueba_dias = coalesce((p ->> 'prueba_dias')::int, cur.prueba_dias),
    preguntas_ia_trabajador_mes = coalesce((p ->> 'preguntas_ia_trabajador_mes')::int, cur.preguntas_ia_trabajador_mes),
    exigir_identificador_fiscal = coalesce((p ->> 'exigir_identificador_fiscal')::boolean, cur.exigir_identificador_fiscal),
    alerta_db_pct = coalesce((p ->> 'alerta_db_pct')::int, cur.alerta_db_pct),
    alerta_gratis_pct = coalesce((p ->> 'alerta_gratis_pct')::int, cur.alerta_gratis_pct),
    db_incluida_mb = coalesce((p ->> 'db_incluida_mb')::int, cur.db_incluida_mb),
    coste_db_gb_mes_eur = coalesce((p ->> 'coste_db_gb_mes_eur')::numeric, cur.coste_db_gb_mes_eur),
    coste_almacen_gb_mes_eur = coalesce((p ->> 'coste_almacen_gb_mes_eur')::numeric, cur.coste_almacen_gb_mes_eur),
    actualizado_por = v_user, actualizado_en = now()
   where id;
  return to_jsonb(cobro.politica()) - 'id';
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Cancelación programada con cancel_at (permanencia): la suscripción la refleja
-- ---------------------------------------------------------------------------------------------
-- Antes cancelar_al_final solo recogía cancel_at_period_end: una baja programada con cancel_at (fecha de fin de la permanencia)
-- dejaba la pantalla de facturación sin aviso. Ahora el evento trae también la fecha (cancel_at) y cancelar_al_final es verdadero
-- con cualquiera de las dos formas de programar la baja.
alter table cobro.suscripcion add column cancela_en timestamptz;
comment on column cobro.suscripcion.cancela_en is 'Fecha de baja programada por Stripe con cancel_at (por ejemplo, el fin de la permanencia); nula si no hay.';
-- Las suscripciones ya guardadas con cancelación al final conservan cancelar_al_final; su fecha llega con el siguiente evento.

create or replace function cobro.aplicar_evento(p_evento jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_cancela timestamptz;
  v_id text := p_evento ->> 'id';
  v_tipo text := p_evento ->> 'tipo';
  v_creado timestamptz;
  v_cliente text := p_evento ->> 'customer';
  v_tenant uuid;
  v_nuevo text;
  v_sub jsonb := p_evento -> 'suscripcion';
  v_actual cobro.suscripcion%rowtype;
  v_ses cobro.sesion_checkout%rowtype;
  v_estado text;
  v_derecho boolean;
  v_plan text;
  v_modalidad text;
  v_mod cobro.modalidad%rowtype;
  v_compl text[];
  v_modulos text[];
  v_trab int;
  v_ref text;
  v_res text;
  v_n integer;
  v_ap jsonb;
  v_ini timestamptz;
  v_fin timestamptz;
  v_perm timestamptz;
  v_item text;
  v_sid text;
  v_pm int;
  v_pm_antes int;
begin
  if coalesce(p_evento ->> 'livemode', 'true') <> 'false' then
    raise exception 'Evento fuera del modo de prueba rechazado' using errcode = '22023', detail = 'livemode_no_permitido';
  end if;
  if v_id is null or v_id !~ '^evt_[A-Za-z0-9_]+$' or v_tipo is null or length(btrim(v_tipo)) = 0
     or (p_evento ->> 'creado') !~ '^[0-9]{1,12}$' then
    raise exception 'Evento mal formado' using errcode = '22023';
  end if;
  v_creado := to_timestamp((p_evento ->> 'creado')::bigint);
  v_ref := 'stripe:' || v_id;

  select c.tenant_id into v_tenant from cobro.cliente_stripe c where c.stripe_customer_id = v_cliente;

  insert into cobro.evento_webhook (stripe_event_id, tenant_id, tipo, stripe_creado)
  values (v_id, v_tenant, v_tipo, v_creado)
  on conflict (stripe_event_id) do nothing
  returning stripe_event_id into v_nuevo;
  if v_nuevo is null then
    return jsonb_build_object('resultado', 'duplicado', 'evento', v_id);
  end if;

  if v_tenant is null then
    update cobro.evento_webhook set resultado = 'cliente_desconocido' where stripe_event_id = v_id;
    return jsonb_build_object('resultado', 'cliente_desconocido', 'evento', v_id);
  end if;
  perform ledger.bloquear_tenant(v_tenant);

  -- Sesiones de Checkout.
  if v_tipo in ('checkout.session.completed', 'checkout.session.expired', 'checkout.session.async_payment_succeeded') then
    v_sid := p_evento #>> '{sesion,id}';
    update cobro.sesion_checkout
       set estado = case when v_tipo = 'checkout.session.expired' then 'expirada' else 'completada' end,
           actualizada_en = now()
     where stripe_session_id = v_sid and tenant_id = v_tenant
       and not (estado = 'completada' and v_tipo = 'checkout.session.expired');
    get diagnostics v_n = row_count;
    v_res := case when v_n > 0 then 'sesion_actualizada' else 'sesion_desconocida' end;

    -- Un pago único pagado es un contrato prepagado.
    if v_n > 0 and v_tipo <> 'checkout.session.expired' and (p_evento #>> '{sesion,modo}') = 'payment'
       and coalesce((p_evento #>> '{sesion,pagada}')::boolean, false) then
      select q.* into v_ses from cobro.sesion_checkout q where q.stripe_session_id = v_sid and q.tenant_id = v_tenant and q.modo = 'payment';
      if found then
        select s.* into v_actual from cobro.suscripcion s where s.tenant_id = v_tenant for update;
        if found and v_actual.stripe_subscription_id <> v_sid and v_actual.estado in ('active', 'trialing', 'past_due') then
          v_res := 'segunda_suscripcion_ignorada';
        else
          select m.* into v_mod from cobro.modalidad m where m.id = v_ses.modalidad;
          v_compl := v_ses.complementos;
          v_modulos := (select coalesce(array_agg(distinct m order by m), '{}')
                          from unnest(cobro.modulos_plan(v_ses.plan, 'encendido') || cobro.modulos_complementos(v_compl)) m);
          v_ap := cobro.aplicar_plan(v_tenant, v_ses.plan, v_compl, v_ref, 'suscripcion', v_ses.modalidad, v_ses.trabajadores);
          insert into cobro.suscripcion as s (tenant_id, stripe_subscription_id, estado, plan, modalidad, origen, trabajadores, complementos,
                                              modulos, modulos_aplicados, total_mensual_centimos, moneda, periodo_inicio, periodo_fin,
                                              cancelar_al_final, mercado, ultimo_evento_id, ultimo_evento_creado)
          values (v_tenant, v_sid, 'active', v_ses.plan, v_ses.modalidad, 'prepago', v_ses.trabajadores, v_compl, v_modulos,
                  (select pt.modulos_aplicados from cobro.plan_tenant pt where pt.tenant_id = v_tenant),
                  v_ses.total_mensual_centimos, (select m.moneda from cobro.mercado m where m.id = v_ses.mercado),
                  v_creado, v_creado + make_interval(months => v_mod.meses_cubiertos), true, v_ses.mercado, v_id, v_creado)
          on conflict (tenant_id) do update set
            stripe_subscription_id = excluded.stripe_subscription_id, estado = excluded.estado, plan = excluded.plan,
            modalidad = excluded.modalidad, origen = excluded.origen, trabajadores = excluded.trabajadores,
            complementos = excluded.complementos, modulos = excluded.modulos, modulos_aplicados = excluded.modulos_aplicados,
            total_mensual_centimos = excluded.total_mensual_centimos, moneda = excluded.moneda,
            periodo_inicio = case when s.stripe_subscription_id = excluded.stripe_subscription_id then s.periodo_inicio else excluded.periodo_inicio end,
            periodo_fin = case when s.stripe_subscription_id = excluded.stripe_subscription_id then s.periodo_fin else excluded.periodo_fin end,
            cancelar_al_final = excluded.cancelar_al_final, mercado = excluded.mercado, asientos_item_id = null,
            permanencia_hasta = null, ultimo_evento_id = excluded.ultimo_evento_id, ultimo_evento_creado = excluded.ultimo_evento_creado;
          perform ledger.registrar_auditoria(v_tenant, null, 'cobro.suscripcion', 'cobro.suscripcion:' || v_sid, null,
            jsonb_build_object('origen', 'prepago', 'plan', v_ses.plan, 'modalidad', v_ses.modalidad, 'trabajadores', v_ses.trabajadores,
                               'complementos', to_jsonb(v_compl), 'evento', v_id, 'tipo', v_tipo)::text);
          v_res := 'aplicado';
        end if;
      end if;
    end if;
    update cobro.evento_webhook set resultado = v_res where stripe_event_id = v_id;
    return jsonb_build_object('resultado', v_res, 'evento', v_id, 'tenant_id', v_tenant,
                              'modulos_encendidos', coalesce(v_ap -> 'encendidos', '[]'::jsonb), 'modulos_apagados', coalesce(v_ap -> 'apagados', '[]'::jsonb));
  end if;

  if v_tipo not in ('customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted')
     or v_sub is null then
    update cobro.evento_webhook set resultado = 'ignorado' where stripe_event_id = v_id;
    return jsonb_build_object('resultado', 'ignorado', 'evento', v_id, 'tenant_id', v_tenant);
  end if;

  -- Suscripción del modelo anterior (precios por centro): ya no se aplica.
  if coalesce((v_sub ->> 'antigua')::boolean, false) then
    update cobro.evento_webhook set resultado = 'suscripcion_antigua_ignorada' where stripe_event_id = v_id;
    return jsonb_build_object('resultado', 'suscripcion_antigua_ignorada', 'evento', v_id, 'tenant_id', v_tenant);
  end if;

  v_estado := case when v_tipo = 'customer.subscription.deleted' then 'canceled' else v_sub ->> 'estado' end;
  if v_estado not in ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused') then
    raise exception 'Estado de suscripción no válido: %', coalesce(v_estado, 'nulo') using errcode = '22023';
  end if;
  if (v_sub ->> 'id') !~ '^sub_[A-Za-z0-9]+$' then
    raise exception 'Identificador de suscripción no válido' using errcode = '22023';
  end if;
  v_plan := v_sub ->> 'plan';
  v_modalidad := v_sub ->> 'modalidad';
  if not exists (select 1 from cobro.plan p where p.id = v_plan and p.de_pago) then
    raise exception 'Plan de la suscripción no válido: %', coalesce(v_plan, 'nulo') using errcode = '22023';
  end if;
  select m.* into v_mod from cobro.modalidad m where m.id = v_modalidad;
  if not found then
    raise exception 'Modalidad de la suscripción no válida: %', coalesce(v_modalidad, 'nulo') using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct c order by c), '{}') into v_compl
    from jsonb_array_elements_text(coalesce(v_sub -> 'complementos', '[]'::jsonb)) c;
  if exists (select 1 from unnest(v_compl) c where not exists (select 1 from cobro.complemento x where x.id = c)) then
    raise exception 'Complementos fuera del catálogo' using errcode = '22023';
  end if;
  select coalesce(mp.permanencia_meses, 0) into v_pm from cobro.modalidad_plan mp where mp.modalidad = v_modalidad and mp.plan = v_plan;
  v_pm := coalesce(v_pm, 0);
  v_trab := nullif(v_sub ->> 'trabajadores', '')::int;
  v_item := nullif(v_sub ->> 'asientos_item_id', '');

  select s.* into v_actual from cobro.suscripcion s where s.tenant_id = v_tenant for update;
  if found then
    if v_actual.stripe_subscription_id = v_sub ->> 'id' then
      if v_actual.ultimo_evento_creado > v_creado then
        update cobro.evento_webhook set resultado = 'obsoleto' where stripe_event_id = v_id;
        return jsonb_build_object('resultado', 'obsoleto', 'evento', v_id, 'tenant_id', v_tenant);
      end if;
    elsif v_actual.estado in ('active', 'trialing', 'past_due') then
      update cobro.evento_webhook set resultado = 'segunda_suscripcion_ignorada' where stripe_event_id = v_id;
      return jsonb_build_object('resultado', 'segunda_suscripcion_ignorada', 'evento', v_id, 'tenant_id', v_tenant);
    end if;
  end if;

  v_derecho := v_estado in ('active', 'trialing', 'past_due');
  if v_derecho then
    v_modulos := (select coalesce(array_agg(distinct m order by m), '{}')
                    from unnest(cobro.modulos_plan(v_plan, 'encendido') || cobro.modulos_complementos(v_compl)) m);
    v_ap := cobro.aplicar_plan(v_tenant, v_plan, v_compl, v_ref, 'suscripcion', v_modalidad, null);
  else
    v_modulos := '{}';
    v_ap := cobro.aplicar_plan(v_tenant, 'gratis', '{}', v_ref, 'gratis', null, null);
  end if;

  v_ini := case when (v_sub ->> 'periodo_inicio') ~ '^[0-9]{1,12}$' then to_timestamp((v_sub ->> 'periodo_inicio')::bigint) end;
  v_fin := case when (v_sub ->> 'periodo_fin') ~ '^[0-9]{1,12}$' then to_timestamp((v_sub ->> 'periodo_fin')::bigint) end;
  v_cancela := case when (v_sub ->> 'cancela_en') ~ '^[0-9]{1,12}$' then to_timestamp((v_sub ->> 'cancela_en')::bigint) end;
  -- Permanencia: se fija al empezar la suscripción mensual y no se mueve al renovar.
  -- Permanencia por plan y modalidad (cobro.modalidad_plan): se fija al empezar la suscripción y no se mueve al renovar;
  -- si el cambio de plan pide una permanencia mayor (Esencial 6 meses a Completo 12), se alarga desde el inicio original.
  if v_actual.tenant_id is not null and v_actual.stripe_subscription_id = v_sub ->> 'id' and v_actual.modalidad = v_modalidad
     and v_actual.permanencia_hasta is not null then
    select coalesce(mp.permanencia_meses, 0) into v_pm_antes from cobro.modalidad_plan mp where mp.modalidad = v_actual.modalidad and mp.plan = v_actual.plan;
    v_perm := greatest(v_actual.permanencia_hasta,
                       v_actual.permanencia_hasta - make_interval(months => coalesce(v_pm_antes, 0)) + make_interval(months => v_pm));
  elsif v_pm = 0 then
    v_perm := null;
  else
    v_perm := coalesce(v_ini, v_creado) + make_interval(months => v_pm);
  end if;

  insert into cobro.suscripcion as s (tenant_id, stripe_subscription_id, estado, plan, modalidad, origen, trabajadores, complementos,
                                      asientos_item_id, permanencia_hasta, modulos, modulos_aplicados, total_mensual_centimos, moneda,
                                      periodo_inicio, periodo_fin, cancelar_al_final, cancela_en, mercado, ultimo_evento_id, ultimo_evento_creado)
  values (v_tenant, v_sub ->> 'id', v_estado, v_plan, v_modalidad, 'suscripcion', v_trab, v_compl, v_item, v_perm, v_modulos,
          (select pt.modulos_aplicados from cobro.plan_tenant pt where pt.tenant_id = v_tenant),
          coalesce((v_sub ->> 'total_centimos')::integer, 0), coalesce(v_sub ->> 'moneda', 'eur'), v_ini, v_fin,
          coalesce((v_sub ->> 'cancelar_al_final')::boolean, false) or v_cancela is not null, v_cancela,
          coalesce((select pt.mercado from cobro.plan_tenant pt where pt.tenant_id = v_tenant), 'es_europa'), v_id, v_creado)
  on conflict (tenant_id) do update set
    stripe_subscription_id = excluded.stripe_subscription_id, estado = excluded.estado, plan = excluded.plan,
    modalidad = excluded.modalidad, origen = excluded.origen, trabajadores = excluded.trabajadores,
    complementos = excluded.complementos, asientos_item_id = excluded.asientos_item_id, permanencia_hasta = excluded.permanencia_hasta,
    modulos = excluded.modulos, modulos_aplicados = excluded.modulos_aplicados,
    total_mensual_centimos = excluded.total_mensual_centimos, moneda = excluded.moneda,
    periodo_inicio = excluded.periodo_inicio, periodo_fin = excluded.periodo_fin,
    cancelar_al_final = excluded.cancelar_al_final, cancela_en = excluded.cancela_en, mercado = excluded.mercado, ultimo_evento_id = excluded.ultimo_evento_id,
    ultimo_evento_creado = excluded.ultimo_evento_creado;

  perform ledger.registrar_auditoria(v_tenant, null, 'cobro.suscripcion', 'cobro.suscripcion:' || (v_sub ->> 'id'),
    case when v_actual.tenant_id is null then null
         else jsonb_build_object('estado', v_actual.estado, 'plan', v_actual.plan, 'modalidad', v_actual.modalidad,
                                 'trabajadores', v_actual.trabajadores)::text end,
    jsonb_build_object('estado', v_estado, 'plan', v_plan, 'modalidad', v_modalidad, 'trabajadores', v_trab,
                       'complementos', to_jsonb(v_compl), 'total_recurrente_centimos', (v_sub ->> 'total_centimos')::integer,
                       'evento', v_id, 'tipo', v_tipo)::text);

  update cobro.evento_webhook set resultado = 'aplicado' where stripe_event_id = v_id;
  return jsonb_build_object('resultado', 'aplicado', 'evento', v_id, 'tenant_id', v_tenant, 'estado', v_estado, 'plan', v_plan,
                            'modulos_encendidos', v_ap -> 'encendidos', 'modulos_apagados', v_ap -> 'apagados');
end
$$;

create or replace function cobro.borde_estado(p_usuario uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select jsonb_build_object(
    'tenant_id', r.tenant_id,
    'mercado', coalesce(pt.mercado, cobro.mercado_de_pais(t.pais)),
    'plan', coalesce(pt.plan, 'gratis'), 'plan_fuente', pt.fuente, 'modalidad', pt.modalidad,
    'trabajadores_activos', cobro.trabajadores_activos(r.tenant_id), 'centros', cobro.centros(r.tenant_id),
    'tope_trabajadores', cobro.tope_trabajadores(r.tenant_id),
    'max_centros', (select p.max_centros from cobro.plan p where p.id = pt.plan),
    'estado_gratis', case when pt.plan = 'gratis' then pt.estado_gratis end,
    'prueba_hasta', case when pt.plan = 'gratis' then pt.prueba_hasta end,
    'dias_inactividad', case when pt.plan = 'gratis' then (select pol.dias_inactividad from cobro.politica_gratis pol) end,
    'dias_sin_actividad', case when pt.plan = 'gratis' then floor(extract(epoch from (now() - cobro.ultima_actividad(r.tenant_id))) / 86400)::int end,
    'cupo_asistente', cobro.cupo_asistente(r.tenant_id),
    'suscripcion', (select to_jsonb(x) from (
        select s.estado, s.plan, s.modalidad, s.origen, s.trabajadores, s.complementos, s.modulos, s.total_mensual_centimos, s.moneda,
               s.periodo_inicio, s.periodo_fin, s.cancelar_al_final, s.cancela_en, s.permanencia_hasta
          from cobro.suscripcion s where s.tenant_id = r.tenant_id) x),
    'tiene_cliente', exists (select 1 from cobro.cliente_stripe c where c.tenant_id = r.tenant_id),
    'ultima_sesion', (select to_jsonb(x) from (
        select q.estado, q.plan, q.modalidad, q.trabajadores, q.instalacion, q.complementos, q.total_mensual_centimos,
               q.total_unico_centimos, q.creada_en
          from cobro.sesion_checkout q where q.tenant_id = r.tenant_id order by q.creada_en desc limit 1) x),
    'asientos_pendientes', coalesce((select a.pendiente from cobro.cola_asientos a where a.tenant_id = r.tenant_id), false),
    'modulos_activos', coalesce((select jsonb_agg(m.modulo order by m.modulo)
                                   from core.modulo_tenant m where m.tenant_id = r.tenant_id and m.activo), '[]'::jsonb))
    from core.rol_usuario r
    join core.tenant t on t.id = r.tenant_id
    left join cobro.plan_tenant pt on pt.tenant_id = r.tenant_id
   where r.user_id = p_usuario and r.rol = 'admin_tenant'
$$;
