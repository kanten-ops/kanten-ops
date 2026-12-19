-- Correcciones 105 a 108 de los defectos que encontró la siembra de actividad del ensayo (D-114, 19-12-2026).
--
-- No se edita ninguna migración ya aplicada: esta migración redefine con «create or replace» cuatro funciones derivadas y añade una
-- auxiliar. El libro de eventos, su cadena de hash y l1.tramos no se tocan.
--
--   105  «Presentes ahora»: api.panel_resumen contaba como presente cualquier jornada abierta de la ventana de dos días, también la de
--        quien olvidó fichar la salida hace dos días. Ahora exige que la jornada haya empezado dentro del límite de jornada abierta de la
--        empresa (jornada_max_abierta_h de la política de presencia, 14 horas por defecto). l1.tramos sigue devolviendo esa jornada como
--        «abierta», porque el cierre de periodo la necesita para bloquearse, y sigue visible como incidencia «sin salida».
--   106  Pausas: pausas.tramos_pausa asociaba toda pausa a la primera entrada abierta, aunque una entrada nueva hubiera empezado otra
--        jornada, y por eso el fin de una pausa del día siguiente se rechazaba con «sin_pausa_abierta». Ahora una entrada nueva fuera de
--        la tolerancia de doble toque (la misma regla que l1.tramos) empieza una jornada nueva y las pausas se asocian a la jornada en la
--        que ocurrieron por instante. Una pausa que la jornada vieja nunca cerró se devuelve con el estado nuevo «sin_cierre» (sin fin
--        ni duración): no descuenta horas, no cuenta como abierta y no genera «pausa excedida».
--   107  Incidencia «sin salida»: pausas.evaluar la cerraba sola con «la jornada ya tiene salida» cuando la persona volvía a fichar la
--        entrada, aunque no hubiera salida. Ahora una jornada que termina porque llega otra entrada es un tramo «sin_salida» que mantiene
--        (y, si hace falta, registra) la incidencia, y la incidencia solo se cierra sola cuando esa jornada tiene una salida de verdad
--        (fichada o añadida por una corrección aprobada) o cuando su entrada ya no consta. El texto del cierre dice qué la resolvió.
--   108  pausas.evaluar con una hora pasada cerraba incidencias de instantes posteriores a esa hora. Ahora solo se consideran las
--        incidencias cuya hora de referencia no es posterior a la hora evaluada (y, en «sin_entrada», ya vencida la tolerancia del turno).

-- ---------------------------------------------------------------------------------------------
-- 1. Límite de jornada abierta de la empresa
-- ---------------------------------------------------------------------------------------------

-- Horas que puede durar una jornada abierta antes de considerarse una salida olvidada: jornada_max_abierta_h de la política de presencia
-- vigente de la sede en ese instante (entero de 1 a 24; 14 en la plantilla de plataforma). Misma cifra que usa pausas.evaluar.
create function l1.limite_jornada_abierta_h(p_tenant uuid, p_sede uuid, p_en timestamptz) returns int
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select coalesce(l1.num(l1.politica_vigente(p_tenant, p_sede, p_en), 'jornada_max_abierta_h')::int, 14) $$;

revoke all on function l1.limite_jornada_abierta_h(uuid, uuid, timestamptz) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- 2. Pausas de la jornada en la que ocurrieron (106)
-- ---------------------------------------------------------------------------------------------

-- Pausas de un trabajador cuyo inicio cae entre dos instantes. Una pausa empieza dentro de una jornada abierta y la cierra su
-- «pausa_fin» o, si no llega, la salida (estado «cerrada_por_salida»). Una pausa que empieza fuera de jornada se devuelve como
-- «sin_jornada», con duración cero: no cuenta. Un segundo inicio con la pausa abierta y un fin sin pausa abierta se ignoran.
-- D-114: una entrada nueva con la jornada abierta empieza otra jornada, salvo que sea un doble toque (como en l1.tramos: hasta
-- doble_toque_s segundos después de la entrada que abrió la jornada). La pausa que la jornada vieja dejó abierta se devuelve con el
-- estado «sin_cierre»; la jornada vieja termina sin salida, de modo que ninguna de sus pausas queda abierta en la nueva.
create or replace function pausas.tramos_pausa(p_tenant uuid, p_worker uuid, p_desde timestamptz, p_hasta timestamptz)
returns setof pausas.tramo_pausa
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_sede uuid := (select t.sede_id from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker);
  r pausas.punto_linea;
  tr pausas.tramo_pausa;
  v_dentro boolean := false;
  v_entrada uuid;
  v_entrada_t timestamptz;
  v_ab boolean := false;
  v_ini_ev uuid;
  v_ini_t timestamptz;
begin
  for r in select * from pausas.linea(p_tenant, p_worker, p_desde - interval '2 days', p_hasta) loop
    if r.clase = 'entrada' then
      if not v_dentro then
        v_dentro := true;
        v_entrada := r.event_id;
        v_entrada_t := r.t;
      elsif extract(epoch from r.t - v_entrada_t) > l1.num(l1.politica_vigente(p_tenant, v_sede, r.t), 'doble_toque_s') then
        -- Otra jornada: la anterior termina sin salida y su pausa abierta, si la hay, sin cierre.
        if v_ab then
          tr := pausas.armar_tramo(p_tenant, v_sede, v_ini_ev, null, v_ini_t, null, 'sin_cierre', v_entrada);
          if tr.inicio >= p_desde then return next tr; end if;
          v_ab := false;
        end if;
        v_entrada := r.event_id;
        v_entrada_t := r.t;
      end if;
    elsif r.clase = 'salida' then
      if v_dentro then
        if v_ab then
          tr := pausas.armar_tramo(p_tenant, v_sede, v_ini_ev, null, v_ini_t, r.t, 'cerrada_por_salida', v_entrada);
          if tr.inicio >= p_desde then return next tr; end if;
          v_ab := false;
        end if;
        v_dentro := false;
        v_entrada := null;
      end if;
    elsif r.clase = 'pausa_inicio' then
      if not v_dentro then
        tr := pausas.armar_tramo(p_tenant, v_sede, r.event_id, null, r.t, r.t, 'sin_jornada', null);
        if tr.inicio >= p_desde then return next tr; end if;
      elsif not v_ab then
        v_ab := true;
        v_ini_ev := r.event_id;
        v_ini_t := r.t;
      end if;
    elsif r.clase = 'pausa_fin' then
      if v_ab then
        tr := pausas.armar_tramo(p_tenant, v_sede, v_ini_ev, r.event_id, v_ini_t, r.t, 'cerrada', v_entrada);
        if tr.inicio >= p_desde then return next tr; end if;
        v_ab := false;
      end if;
    end if;
  end loop;
  if v_ab then
    tr := pausas.armar_tramo(p_tenant, v_sede, v_ini_ev, null, v_ini_t, null, 'abierta', v_entrada);
    if tr.inicio >= p_desde then return next tr; end if;
  end if;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 3. Incidencias: «sin salida» solo se cierra con una salida o una corrección (107) y no por instantes posteriores (108)
-- ---------------------------------------------------------------------------------------------

-- Evalúa las incidencias de un cliente a una hora. Idempotente: detecta lo que falta, cierra sola lo que ya no es cierto y emite los
-- avisos que tocan. Con p_ahora nulo usa la hora del servidor. Lo que cierra sola, y con qué texto, está en el bloque e).
create or replace function pausas.evaluar(p_tenant uuid, p_ahora timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ahora timestamptz := coalesce(p_ahora, clock_timestamp());
  w record;
  tr l1.tramo;
  pa pausas.tramo_pausa;
  tu l4.turno_asignado;
  r record;
  v_cfg jsonb;
  v jsonb;
  v_pol jsonb;
  v_pausas pausas.tramo_pausa[];
  v_tramos l1.tramo[];
  tr2 l1.tramo;
  v_texto text;
  v_sal_corr boolean;
  v_claves text[];
  v_tol_e int;
  v_tol_s int;
  v_dia date;
  v_fin_turno timestamptz;
  v_limite timestamptz;
  v_rest bigint;
  v_min_desc int;
  v_desde_h int;
  v_dur bigint;
  v_aw timestamptz;
  n_corr int;
  v_nuevas int := 0;
  v_auto int := 0;
  v_avisos_t int := 0;
  v_avisos_r int := 0;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('pausas.evaluar:' || p_tenant::text, 0)) then
    return jsonb_build_object('omitido', true);
  end if;

  for w in
    select t.worker_ref, t.sede_id from core.trabajador t
     where t.tenant_id = p_tenant and t.estado <> 'baja'
       and (exists (select 1 from ledger.evento e where e.tenant_id = p_tenant and e.worker_ref = t.worker_ref
                     and e.t_wall > v_ahora - interval '40 hours' and e.t_wall <= v_ahora)
            or exists (select 1 from l4.turnos_vigentes(p_tenant) x where x.worker_ref = t.worker_ref
                        and x.inicio > v_ahora - interval '40 hours' and x.inicio <= v_ahora))
  loop
    v_cfg := pausas.config_vigente(p_tenant, w.sede_id, v_ahora);
    v := v_cfg -> 'valores';
    v_tol_e := (v ->> 'tolerancia_entrada_min')::int;
    v_tol_s := (v ->> 'tolerancia_salida_min')::int;
    v_min_desc := (v ->> 'descanso_minimo_min')::int;
    v_desde_h := (v ->> 'descanso_desde_jornada_h')::int;
    v_pol := l1.politica_vigente(p_tenant, w.sede_id, v_ahora);
    v_claves := '{}';

    -- a) No fichó la entrada a tiempo: un turno publicado ya empezado más la tolerancia, sin entrada ni jornada abierta, y sin
    --    ausencia que cubra el día.
    for tu in select x.* from l4.turnos_vigentes(p_tenant) x
               where x.worker_ref = w.worker_ref and x.inicio > v_ahora - interval '36 hours'
                 and x.inicio + make_interval(mins => v_tol_e) <= v_ahora loop
      v_dia := horario.fecha_local(p_tenant, tu.sede_id, tu.inicio);
      if horario.ausente(p_tenant, w.worker_ref, v_dia) then
        continue;
      end if;
      if exists (select 1 from l1.eventos_efectivos(p_tenant, w.worker_ref, tu.inicio - interval '3 hours', least(tu.fin, v_ahora)) e
                  where e.clase = 'entrada')
         or coalesce((pausas.estado_en(p_tenant, w.worker_ref, tu.inicio + make_interval(mins => v_tol_e)) ->> 'dentro')::boolean, false) then
        continue;
      end if;
      v_claves := v_claves || ('sin_entrada:' || tu.turno_ref);
      if pausas.registrar_incidencia(p_tenant, tu.sede_id, w.worker_ref, v_dia, 'sin_entrada', 'sin_entrada:' || tu.turno_ref, tu.turno_ref,
           jsonb_build_object('turno_inicio', tu.inicio, 'turno_fin', tu.fin, 'tolerancia_min', v_tol_e, 'ref_t', tu.inicio), v_ahora) then
        v_nuevas := v_nuevas + 1;
      end if;
    end loop;

    -- b) Jornadas: salida olvidada, fichajes repetidos y jornada sin el descanso mínimo.
    v_pausas := array(select p from pausas.tramos_pausa(p_tenant, w.worker_ref, v_ahora - interval '40 hours', v_ahora) p);
    v_tramos := array(select x from l1.tramos(p_tenant, w.worker_ref, v_ahora - interval '36 hours', v_ahora) x);
    foreach tr in array v_tramos loop
      if tr.estado = 'abierta' then
        select max(x.fin) into v_fin_turno from l4.turnos_vigentes(p_tenant) x
         where x.worker_ref = w.worker_ref and tr.inicio >= x.inicio - interval '2 hours' and tr.inicio < x.fin;
        v_limite := coalesce(v_fin_turno + make_interval(mins => v_tol_s),
                             tr.inicio + make_interval(hours => l1.num(v_pol, 'jornada_max_abierta_h')::int));
        if v_ahora > v_limite then
          v_claves := v_claves || ('sin_salida:' || tr.entrada_event_id);
          if pausas.registrar_incidencia(p_tenant, w.sede_id, w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, tr.inicio), 'sin_salida',
               'sin_salida:' || tr.entrada_event_id, tr.entrada_event_id,
               jsonb_build_object('entrada', tr.inicio, 'limite', v_limite, 'ref_t', tr.inicio), v_ahora) then
            v_nuevas := v_nuevas + 1;
          end if;
        end if;
      elsif tr.estado = 'cierre_automatico' then
        v_claves := v_claves || ('sin_salida:' || tr.entrada_event_id);
        if pausas.registrar_incidencia(p_tenant, w.sede_id, w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, tr.inicio), 'sin_salida',
             'sin_salida:' || tr.entrada_event_id, tr.entrada_event_id,
             jsonb_build_object('entrada', tr.inicio, 'salida_automatica', tr.fin, 'ref_t', tr.inicio), v_ahora) then
          v_nuevas := v_nuevas + 1;
        end if;
      elsif tr.estado = 'sin_salida' then
        -- Una entrada nueva llegó con esta jornada sin cerrar: la jornada vieja queda sin salida y con su incidencia, que solo se cierra
        -- con una salida o una corrección aprobada (D-114). Si no se llegó a detectar antes de la entrada nueva, se registra ahora.
        v_claves := v_claves || ('sin_salida:' || tr.entrada_event_id);
        if pausas.registrar_incidencia(p_tenant, w.sede_id, w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, tr.inicio), 'sin_salida',
             'sin_salida:' || tr.entrada_event_id, tr.entrada_event_id,
             jsonb_build_object('entrada', tr.inicio, 'seguida_de_entrada', true, 'ref_t', tr.inicio), v_ahora) then
          v_nuevas := v_nuevas + 1;
        end if;
      elsif tr.estado = 'repetido' then
        if pausas.registrar_incidencia(p_tenant, w.sede_id, w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, coalesce(tr.inicio, tr.fin)),
             'duplicado', 'duplicado:' || coalesce(tr.entrada_event_id, tr.salida_event_id), coalesce(tr.entrada_event_id, tr.salida_event_id),
             jsonb_build_object('hora', coalesce(tr.inicio, tr.fin), 'ref_t', coalesce(tr.inicio, tr.fin)), v_ahora) then
          v_nuevas := v_nuevas + 1;
        end if;
      elsif tr.estado = 'valida' and v_min_desc > 0 and tr.duracion_s >= v_desde_h * 3600 then
        v_rest := 0;
        foreach pa in array v_pausas loop
          if pa.entrada_event_id is not distinct from tr.entrada_event_id and pa.cuenta_descanso and pa.estado in ('cerrada', 'cerrada_por_salida') then
            v_rest := v_rest + coalesce(pa.duracion_s, 0);
          end if;
        end loop;
        if v_rest < v_min_desc * 60 then
          if pausas.registrar_incidencia(p_tenant, w.sede_id, w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, tr.inicio), 'sin_descanso',
               'sin_descanso:' || tr.entrada_event_id, tr.entrada_event_id,
               jsonb_build_object('jornada_min', round(tr.duracion_s / 60.0), 'descanso_min', round(v_rest / 60.0), 'requerido_min', v_min_desc,
                                  'desde_h', v_desde_h, 'ref_t', tr.inicio), v_ahora) then
            v_nuevas := v_nuevas + 1;
          end if;
        end if;
      end if;
    end loop;

    -- c) Pausa excedida: cerrada o todavía abierta, por encima del máximo de su motivo.
    foreach pa in array v_pausas loop
      if pa.estado in ('cerrada', 'cerrada_por_salida', 'abierta') and pa.inicio > v_ahora - interval '36 hours' then
        v_dur := coalesce(pa.duracion_s, floor(extract(epoch from v_ahora - pa.inicio))::bigint);
        if v_dur > pa.max_min * 60 then
          if pausas.registrar_incidencia(p_tenant, w.sede_id, w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, pa.inicio), 'pausa_excedida',
               'pausa_excedida:' || pa.inicio_event_id, pa.inicio_event_id,
               jsonb_build_object('motivo', pa.motivo, 'max_min', pa.max_min, 'minutos', round(v_dur / 60.0), 'abierta', pa.estado = 'abierta',
                                  'ref_t', pa.inicio), v_ahora) then
            v_nuevas := v_nuevas + 1;
          end if;
        end if;
      end if;
    end loop;

    -- d) Fichaje fuera de zona, según lo que el servidor midió al aceptarlo (la posición no se guarda).
    for r in select vf.event_id, vf.sede_id, e.event_type, e.t_wall
               from fich.verificacion vf
               join ledger.evento_clave k on k.tenant_id = vf.tenant_id and k.event_id = vf.event_id
               join ledger.evento e on e.tenant_id = k.tenant_id and e.seq = k.seq and e.t_received = k.t_received
              where vf.tenant_id = p_tenant and vf.worker_ref = w.worker_ref and vf.geocerca = 'fuera'
                and e.t_wall > v_ahora - interval '36 hours' and e.t_wall <= v_ahora loop
      if pausas.registrar_incidencia(p_tenant, coalesce(r.sede_id, w.sede_id), w.worker_ref, horario.fecha_local(p_tenant, w.sede_id, r.t_wall),
           'fuera_de_zona', 'fuera_de_zona:' || r.event_id, r.event_id,
           jsonb_build_object('evento', r.event_type, 'hora', r.t_wall, 'ref_t', r.t_wall), v_ahora) then
        v_nuevas := v_nuevas + 1;
      end if;
    end loop;

    -- e) Lo que ya no es cierto se cierra solo, y solo con motivo comprobado (D-114). Solo las incidencias cuya hora de referencia cae dentro
    --    de lo que esta pasada ha recalculado y no es posterior a la hora evaluada.
    --    sin_entrada: consta una entrada o el turno ya no existe.
    --    sin_salida: la jornada de esa entrada tiene ahora una salida (fichada o corregida y aprobada), o esa entrada ya no consta (anulada
    --    o sustituida por una corrección aprobada). Una entrada nueva no resuelve la jornada anterior, ni una salida de otra jornada.
    for r in select i.id, i.tipo, i.ref, (i.detalle ->> 'ref_t')::timestamptz as ref_t from pausas.incidencia i
              where i.tenant_id = p_tenant and i.worker_ref = w.worker_ref and i.tipo in ('sin_entrada', 'sin_salida')
                and (i.detalle ->> 'ref_t')::timestamptz > v_ahora - interval '34 hours'
                and (i.detalle ->> 'ref_t')::timestamptz <= v_ahora
                and not (i.clave = any (v_claves))
                and pausas.estado_de(p_tenant, i.id) = 'abierta' loop
      if r.tipo = 'sin_entrada' then
        -- Una pasada a una hora anterior a la tolerancia del turno no podía haber detectado la falta: no se toca.
        if r.ref_t + make_interval(mins => v_tol_e) > v_ahora then
          continue;
        end if;
        v_texto := 'Resuelta sola: consta una entrada o el turno ya no existe.';
      else
        tr2 := null;
        select x.* into tr2 from unnest(v_tramos) x where x.entrada_event_id = r.ref
         order by (x.salida_event_id is not null) desc limit 1;
        if tr2.estado is null then
          v_texto := 'Resuelta sola: la entrada de esa jornada ya no consta como tal (anulada o sustituida por una corrección aprobada). '
                     || 'Si la jornada sigue sin salida, queda otra incidencia sobre la entrada corregida.';
        elsif tr2.salida_event_id is not null and tr2.estado in ('valida', 'sospechosa_corta') then
          select exists (select 1 from ledger.evento ev where ev.tenant_id = p_tenant and ev.event_id = tr2.salida_event_id
                            and ev.event_type like 'correccion.%') into v_sal_corr;
          v_texto := 'Resuelta sola: la jornada tiene ahora su salida, '
                     || case when v_sal_corr then 'añadida o corregida con una corrección aprobada' else 'fichada' end
                     || ', a las ' || to_char(tr2.fin at time zone horario.tz_sede(p_tenant, w.sede_id), 'DD/MM/YYYY HH24:MI') || '.';
        else
          continue;
        end if;
      end if;
      insert into pausas.incidencia_estado (tenant_id, incidencia_id, estado, origen, comentario, por, en)
      values (p_tenant, r.id, 'resuelta', 'automatico', v_texto, null, v_ahora);
      v_auto := v_auto + 1;
    end loop;
  end loop;

  -- Avisos escalonados. Primero al trabajador (en la app, y correo a la cola si se conoce) y, si pasados X minutos sigue abierta, al
  -- responsable (en el panel, y correo a la cola si la empresa fijó destinatarios).
  for r in select i.id, i.sede_id, i.worker_ref, i.dia, i.tipo, i.detectada_en from pausas.incidencia i
            where i.tenant_id = p_tenant and i.detectada_en > v_ahora - interval '3 days' and i.detectada_en <= v_ahora
              and pausas.estado_de(p_tenant, i.id) = 'abierta'
            order by i.detectada_en loop
    v := pausas.config_vigente(p_tenant, r.sede_id, v_ahora) -> 'valores';
    select a.creado_en into v_aw from pausas.aviso a where a.tenant_id = p_tenant and a.incidencia_id = r.id and a.nivel = 'trabajador';
    if v_aw is null and (v ->> 'aviso_trabajador')::boolean then
      n_corr := pausas.encolar_trabajador(p_tenant, r.worker_ref, r.tipo);
      insert into pausas.aviso (tenant_id, incidencia_id, nivel, canales, correos, creado_en)
      values (p_tenant, r.id, 'trabajador', case when n_corr > 0 then array['app', 'correo_en_cola'] else array['app'] end, n_corr, v_ahora);
      v_aw := v_ahora;
      v_avisos_t := v_avisos_t + 1;
    end if;
    if not exists (select 1 from pausas.aviso a where a.tenant_id = p_tenant and a.incidencia_id = r.id and a.nivel = 'responsable')
       and v_ahora >= coalesce(v_aw, r.detectada_en) + make_interval(mins => (v ->> 'escalado_responsable_min')::int) then
      n_corr := pausas.encolar_responsables(p_tenant, r.sede_id, r.dia, r.tipo, v ->> 'destinatarios_responsable');
      insert into pausas.aviso (tenant_id, incidencia_id, nivel, canales, correos, creado_en)
      values (p_tenant, r.id, 'responsable', case when n_corr > 0 then array['panel', 'correo_en_cola'] else array['panel'] end, n_corr, v_ahora);
      v_avisos_r := v_avisos_r + 1;
    end if;
  end loop;

  insert into pausas.latido (tenant_id, evaluado_en) values (p_tenant, clock_timestamp())
  on conflict (tenant_id) do update set evaluado_en = excluded.evaluado_en;
  return jsonb_build_object('nuevas', v_nuevas, 'cerradas_solas', v_auto, 'avisos_trabajador', v_avisos_t, 'avisos_responsable', v_avisos_r);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Panel en vivo: presentes ahora (105)
-- ---------------------------------------------------------------------------------------------

-- Misma función que 20270112000100 con un solo cambio: una jornada abierta cuenta como presente solo si empezó dentro del límite de
-- jornada abierta de la empresa. Los permisos y las demás líneas son los de la versión anterior.
create or replace function api.panel_resumen(p_desde date, p_hasta date, p_sede uuid default null) returns jsonb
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

  -- Presentes ahora: jornadas abiertas que empezaron dentro del límite de jornada abierta de la empresa (D-114). Una jornada abierta
  -- más antigua es una salida olvidada: no está presente y la ve la administración como incidencia «sin salida».
  select coalesce(jsonb_agg(jsonb_build_object('sede_id', x.sede_id, 'n', x.n) order by x.sede_id), '[]'::jsonb), coalesce(sum(x.n), 0)::int
    into v_presentes, v_n_presentes
    from (select a.sede_id, count(distinct a.worker_ref) as n
            from pg_temp.panel_ambito a
            cross join lateral l1.tramos(s.tenant, a.worker_ref, v_ahora - interval '24 hours', v_ahora + interval '1 hour') t
           where t.estado = 'abierta'
             and t.inicio >= v_ahora - make_interval(hours => l1.limite_jornada_abierta_h(s.tenant, a.sede_id, v_ahora))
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

revoke all on function pausas.evaluar(uuid, timestamptz) from public, anon, authenticated, service_role;
