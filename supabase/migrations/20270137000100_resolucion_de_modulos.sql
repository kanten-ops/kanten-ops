-- Capa de resolución de módulos: capacidad construida frente a capacidad expuesta (D-116, D-120).
-- Fuentes: docs/descubrimiento/resolucion_de_modulos.md, docs/arquitectura/EMPAQUETADO_MODULAR_Y_ENTITLEMENTS.md
-- y la directiva de ingeniería y empaquetado del propietario (sin mutilación funcional).
--
-- Idea: el mismo motor con distinta llave. Ningún módulo se borra ni se rompe. Lo que cambia es quién decide si un
-- cliente puede usarlo, y esa decisión se toma en un único sitio del servidor, con una razón.
--
-- Reglas que esta migración impone:
--  1. Entorno técnico (dev, demo, prod) en una tabla de una sola fila que solo cambia la plataforma. Por defecto, demo.
--  2. Banderas técnicas por función (core.bandera_funcion), desacopladas del precio. Una bandera con la misma clave
--     que un módulo gobierna ese módulo. Cada módulo existente recibe la suya encendida en los tres entornos y sin
--     apagado de emergencia, de modo que hoy no cambia nada. Los módulos que se añadan al catálogo después reciben
--     su bandera con el valor por defecto de la tabla (apagada en producción) hasta que la plataforma la encienda.
--     La tabla no la lee ningún rol de cliente: solo se llega a ella por funciones.
--  3. Dependencias declaradas entre módulos (requiere) y estado (activo, beta u obsoleto) en el catálogo. Una
--     dependencia debe existir en el catálogo y no puede formar un ciclo. La única que se declara es la evidente
--     en el código: conector_gestoria guarda perfiles de exportación con api.nomina_guardar_perfil, que exige
--     cierre_nomina. D-087 rechazó declarar ofertas_turno dependiente de cuadrantes y la prueba 06 lo fija.
--  4. Excepciones por cliente con trazabilidad y caducidad en core.modulo_tenant: origen (plan, complemento,
--     piloto, manual o demo), motivo, caducidad, límites y estado base. Piloto, manual y demo exigen motivo. La
--     sincronización de planes y de Stripe, que escribe siempre por plataforma.fijar_modulo_interno, solo gobierna
--     las filas de origen plan y complemento: no pisa ni apaga una excepción vigente. Una excepción vencida no
--     cuenta como activa y tampoco se borra: la fila queda como histórico y el módulo vuelve a su estado base, el que
--     tenía antes de la excepción (lo que el cobro tenga aplicado, o lo que la plataforma había fijado).
--  5. Modo de oferta por cliente (demo, piloto o real) en core.tenant. Solo lo cambia la plataforma.
--  6. Resolución única en servidor: app.resolver_modulo devuelve {habilitado, razon, limites} evaluando, por orden,
--     apagado de emergencia, entorno, excepción vigente, plan o complemento, dependencias y cuota.
--     app.modulo_activo_en conserva su firma y su resultado booleano y delega en ella, de modo que todas las puertas
--     actuales heredan banderas, excepciones, caducidad y dependencias sin tocar ninguna otra función.
--  7. Operaciones de plataforma (superadministrador con segundo factor), cada una con su registro: la cadena de
--     auditoría de los clientes a los que afecta y, para lo global, un histórico de solo inserción. La API solo expone
--     el esquema api (D-PLAN-2): las funciones de plataforma no se conceden a authenticated, que quedaría fuera del
--     inventario que fija la prueba 06; se llega a ellas por envoltorios api.plataforma_*.
--     La lectura para el cliente es api.mis_modulos_resueltos().
--  8. Apagar un módulo no borra datos: congela las escrituras nuevas, que ya llevan puerta, y deja el histórico
--     legible, como antes.

-- ---------------------------------------------------------------------------------------------
-- 1. Entorno técnico
-- ---------------------------------------------------------------------------------------------
create table app.configuracion_entorno (
  id boolean primary key default true check (id),
  entorno text not null default 'demo' check (entorno in ('dev', 'demo', 'prod')),
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid
);
insert into app.configuracion_entorno (id, entorno) values (true, 'demo');
alter table app.configuracion_entorno enable row level security;
-- Sin acceso de ningún rol de cliente: la política existe para dejar escrita la intención.
create policy configuracion_entorno_sin_acceso on app.configuracion_entorno for select to authenticated using (false);
revoke all on app.configuracion_entorno from public, anon, authenticated, service_role;

-- La fila única no se borra ni se vacía: solo se actualiza.
create function app.rechazar_borrado_entorno() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  raise exception 'La configuración de entorno no se borra' using errcode = '23000', detail = 'configuracion_entorno_unica';
end
$$;
create trigger fila_unica_borrado before delete on app.configuracion_entorno
  for each row execute function app.rechazar_borrado_entorno();
create trigger fila_unica_vaciado before truncate on app.configuracion_entorno
  for each statement execute function app.rechazar_borrado_entorno();

create function app.entorno() returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select coalesce((select c.entorno from app.configuracion_entorno c where c.id), 'demo') $$;

-- ---------------------------------------------------------------------------------------------
-- 2. Banderas técnicas
-- ---------------------------------------------------------------------------------------------
create table core.bandera_funcion (
  clave text primary key check (clave ~ '^[a-z][a-z0-9_]{2,62}$'),
  descripcion text not null check (length(btrim(descripcion)) > 0),
  habilitada_dev boolean not null default true,
  habilitada_demo boolean not null default true,
  habilitada_prod boolean not null default false,
  apagado_emergencia boolean not null default false,
  actualizada_en timestamptz not null default now()
);
alter table core.bandera_funcion enable row level security;
create policy bandera_funcion_sin_acceso on core.bandera_funcion for select to authenticated using (false);
revoke all on core.bandera_funcion from public, anon, authenticated, service_role;

-- Una bandera por cada módulo que existe hoy, encendida en los tres entornos y sin apagado: no cambia nada.
insert into core.bandera_funcion (clave, descripcion, habilitada_dev, habilitada_demo, habilitada_prod, apagado_emergencia)
select c.modulo, c.descripcion, true, true, true, false from core.modulo_catalogo c order by c.modulo;

-- Un módulo nuevo del catálogo recibe su bandera con los valores por defecto de la tabla.
create function core.crear_bandera_modulo() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  insert into core.bandera_funcion (clave, descripcion) values (new.modulo, new.descripcion)
  on conflict (clave) do nothing;
  return null;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 3. Catálogo: dependencias y estado
-- ---------------------------------------------------------------------------------------------
alter table core.modulo_catalogo
  add column requiere text[] not null default '{}',
  add column estado text not null default 'activo' check (estado in ('activo', 'beta', 'obsoleto'));
alter table core.modulo_catalogo
  add constraint modulo_catalogo_requiere_forma check (array_position(requiere, null) is null and cardinality(requiere) <= 20
                                                       and modulo <> all (requiere));

-- Cada dependencia existe en el catálogo y no hay ciclos. Se evalúa al terminar la sentencia, de modo que una
-- inserción de varios módulos que se requieren entre sí es válida si el conjunto lo es. Borrar un módulo que otro
-- requiere se rechaza.
create function core.validar_dependencias_modulo() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_fuera text[];
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from core.modulo_catalogo c where old.modulo = any (c.requiere)) then
      raise exception 'El módulo % lo requieren otros módulos del catálogo', old.modulo
        using errcode = '23503', detail = 'modulo_requerido_por_otros';
    end if;
    return null;
  end if;
  select array_agg(r order by r) into v_fuera from unnest(new.requiere) r
   where not exists (select 1 from core.modulo_catalogo c where c.modulo = r);
  if v_fuera is not null then
    raise exception 'Dependencias fuera del catálogo: %', array_to_string(v_fuera, ', ')
      using errcode = '23503', detail = 'dependencia_fuera_del_catalogo';
  end if;
  if exists (
    with recursive ruta (modulo, camino) as (
      select r, array[new.modulo, r] from unnest(new.requiere) r
      union all
      select d, ruta.camino || d
        from ruta
        join core.modulo_catalogo c on c.modulo = ruta.modulo
        cross join lateral unnest(c.requiere) d
       where ruta.modulo <> new.modulo and (d = new.modulo or d <> all (ruta.camino)))
    select 1 from ruta where ruta.modulo = new.modulo) then
    raise exception 'Las dependencias del módulo % forman un ciclo', new.modulo
      using errcode = '23514', detail = 'dependencia_ciclica';
  end if;
  return null;
end
$$;
create trigger validar_dependencias after insert or update of requiere or delete on core.modulo_catalogo
  for each row execute function core.validar_dependencias_modulo();
create trigger crear_bandera after insert on core.modulo_catalogo
  for each row execute function core.crear_bandera_modulo();

-- La única dependencia evidente en el código (api.nomina_guardar_perfil exige cierre_nomina).
update core.modulo_catalogo set requiere = array['cierre_nomina'] where modulo = 'conector_gestoria';

-- ---------------------------------------------------------------------------------------------
-- 4. Excepciones por cliente con trazabilidad y caducidad
-- ---------------------------------------------------------------------------------------------
-- estado_base: qué tendría el módulo sin la excepción, para que al caducar vuelva a donde estaba y no se quede apagado
-- (un bloqueo temporal de un módulo contratado) ni encendido (un piloto de un módulo que no se contrató). cobro: lo que
-- el cobro tenga aplicado en ese momento; activo y apagado: el estado que la plataforma había fijado.
alter table core.modulo_tenant
  add column origen text not null default 'plan' check (origen in ('plan', 'complemento', 'piloto', 'manual', 'demo')),
  add column motivo text,
  add column expira_en timestamptz,
  add column limites jsonb not null default '{}'::jsonb,
  add column estado_base text check (estado_base in ('cobro', 'activo', 'apagado'));
alter table core.modulo_tenant
  add constraint modulo_tenant_excepcion_con_motivo
    check (origen in ('plan', 'complemento') or length(btrim(coalesce(motivo, ''))) > 0),
  add constraint modulo_tenant_limites_objeto check (jsonb_typeof(limites) = 'object'),
  add constraint modulo_tenant_base_solo_excepcion check (estado_base is null or origen in ('piloto', 'manual', 'demo'));
create index modulo_tenant_caducidad_idx on core.modulo_tenant (expira_en) where expira_en is not null;

-- La auditoría guarda también el origen, el motivo, la caducidad, los límites y el estado base: lo que cambia una excepción.
drop trigger auditar on core.modulo_tenant;
create trigger auditar after insert or update or delete on core.modulo_tenant
  for each row execute function ledger.auditar_core('tenant_id', 'modulo', 'activo', 'origen', 'motivo', 'expira_en', 'limites', 'estado_base');

-- ---------------------------------------------------------------------------------------------
-- 5. Modo de oferta por cliente
-- ---------------------------------------------------------------------------------------------
alter table core.tenant
  add column modo_oferta text not null default 'demo' check (modo_oferta in ('demo', 'piloto', 'real'));

-- Solo plataforma.fijar_modo_oferta lo cambia: marca la transacción con un valor local que el disparador exige.
create function core.proteger_modo_oferta() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if coalesce(current_setting('ops.cambio_modo_oferta', true), '') <> 'si' then
    raise exception 'El modo de oferta solo lo cambia la plataforma' using errcode = '42501', detail = 'modo_oferta_solo_plataforma';
  end if;
  return new;
end
$$;
create trigger proteger_modo_oferta before update of modo_oferta on core.tenant
  for each row when (old.modo_oferta is distinct from new.modo_oferta) execute function core.proteger_modo_oferta();

-- ---------------------------------------------------------------------------------------------
-- 6. Histórico de los cambios globales (entorno y banderas), de solo inserción
-- ---------------------------------------------------------------------------------------------
create table plataforma.cambio_configuracion (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('entorno', 'bandera')),
  objeto text not null check (length(btrim(objeto)) > 0),
  antes jsonb,
  despues jsonb not null,
  motivo text,
  cambiado_por uuid not null,
  cambiado_en timestamptz not null default clock_timestamp()
);
create trigger solo_insercion_fila before update or delete on plataforma.cambio_configuracion
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on plataforma.cambio_configuracion
  for each statement execute function ledger.rechazar_modificacion();
alter table plataforma.cambio_configuracion enable row level security;
create policy cambio_configuracion_sin_acceso on plataforma.cambio_configuracion for select to authenticated using (false);
revoke all on plataforma.cambio_configuracion from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- 7. Resolución única del módulo
-- ---------------------------------------------------------------------------------------------
-- Estado al que vuelve un módulo cuando su excepción vence o se revoca: el estado base guardado, o, sin él o si era del
-- cobro, lo que el cobro tiene aplicado ahora (por la empresa, y si no hay, por su suscripción).
create function core.modulo_vuelve_a(p_tenant uuid, p_modulo text, p_base text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select case p_base
           when 'activo' then true
           when 'apagado' then false
           else p_modulo = any (coalesce((select t.modulos_aplicados from cobro.plan_tenant t where t.tenant_id = p_tenant),
                                         (select s.modulos_aplicados from cobro.suscripcion s where s.tenant_id = p_tenant),
                                         '{}'::text[]))
         end
$$;

-- Interna: resuelve con la ruta de dependencias ya recorridas para cortar cualquier ciclo.
create function app.resolver_modulo_rec(p_tenant uuid, p_modulo text, p_uso jsonb, p_ruta text[]) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_bandera core.bandera_funcion%rowtype;
  v_fila core.modulo_tenant%rowtype;
  v_hay boolean;
  v_vigente boolean := false;
  v_excepcion boolean := false;
  v_activo boolean := false;
  v_entorno_ok boolean;
  v_plan cobro.plan%rowtype;
  v_tope int;
  v_plan_lim jsonb;
  v_lim jsonb := '{}'::jsonb;
  v_req text[];
  v_dep text;
  v_clave text;
  v_limite jsonb;
  v_uso jsonb;
begin
  if p_tenant is null or p_modulo is null then
    return jsonb_build_object('habilitado', false, 'razon', 'plan_bloqueado', 'limites', '{}'::jsonb);
  end if;
  if p_modulo = any (p_ruta) then
    return jsonb_build_object('habilitado', false, 'razon', 'dependencia_faltante', 'limites', '{}'::jsonb);
  end if;

  -- 1 y 2. Bandera técnica: apagado de emergencia y entorno actual.
  select * into v_bandera from core.bandera_funcion b where b.clave = p_modulo;
  if found then
    if v_bandera.apagado_emergencia then
      return jsonb_build_object('habilitado', false, 'razon', 'apagado_emergencia', 'limites', '{}'::jsonb);
    end if;
    v_entorno_ok := case app.entorno() when 'dev' then v_bandera.habilitada_dev when 'prod' then v_bandera.habilitada_prod
                                       else v_bandera.habilitada_demo end;
    if not v_entorno_ok then
      return jsonb_build_object('habilitado', false, 'razon', 'entorno_deshabilitado', 'limites', '{}'::jsonb);
    end if;
  end if;

  -- Límites del plan activo: el de la empresa, y si no hay, el de su suscripción vigente.
  select p.* into v_plan from cobro.plan_tenant t join cobro.plan p on p.id = t.plan where t.tenant_id = p_tenant;
  if v_plan.id is not null then
    select t.trabajadores_max into v_tope from cobro.plan_tenant t where t.tenant_id = p_tenant;
  else
    select p.* into v_plan from cobro.suscripcion s join cobro.plan p on p.id = s.plan
     where s.tenant_id = p_tenant and s.estado in ('active', 'trialing', 'past_due');
  end if;
  if v_plan.id is not null then
    v_plan_lim := jsonb_strip_nulls(jsonb_build_object('max_trabajadores', coalesce(v_tope, v_plan.max_trabajadores),
                                                       'max_centros', v_plan.max_centros, 'fotos_dias', v_plan.fotos_dias));
  end if;

  -- 3 y 4. Excepción vigente, o fila de plan o complemento.
  select * into v_fila from core.modulo_tenant m where m.tenant_id = p_tenant and m.modulo = p_modulo;
  v_hay := found;
  if v_hay then
    v_vigente := v_fila.expira_en is null or v_fila.expira_en > clock_timestamp();
    v_excepcion := v_vigente and v_fila.origen in ('piloto', 'manual', 'demo');
  end if;
  if v_excepcion then
    v_activo := v_fila.activo;
    v_lim := coalesce(v_plan_lim, '{}'::jsonb) || v_fila.limites;
  elsif v_hay and v_vigente then
    v_activo := v_fila.activo;
    v_lim := coalesce(v_plan_lim, v_fila.limites);
  elsif v_hay then
    -- Fila vencida: no cuenta. El módulo vuelve al estado que tendría sin la excepción.
    v_activo := core.modulo_vuelve_a(p_tenant, p_modulo, v_fila.estado_base);
    v_lim := coalesce(v_plan_lim, '{}'::jsonb);
  else
    v_lim := coalesce(v_plan_lim, '{}'::jsonb);
  end if;
  if not v_activo then
    return jsonb_build_object('habilitado', false, 'razon', 'plan_bloqueado', 'limites', '{}'::jsonb);
  end if;

  -- 5. Dependencias: todas deben resolver a habilitado.
  select c.requiere into v_req from core.modulo_catalogo c where c.modulo = p_modulo;
  if v_req is not null then
    foreach v_dep in array v_req loop
      if not coalesce((app.resolver_modulo_rec(p_tenant, v_dep, '{}'::jsonb, p_ruta || p_modulo) ->> 'habilitado')::boolean, false) then
        return jsonb_build_object('habilitado', false, 'razon', 'dependencia_faltante', 'limites', '{}'::jsonb);
      end if;
    end loop;
  end if;

  -- 6. Cuota: con uso, ningún valor puede superar su límite. El uso se pasa con el nombre del límite
  -- (max_trabajadores) o sin el prefijo (trabajadores) y expresa el total que quedaría tras la operación.
  if p_uso is not null and jsonb_typeof(p_uso) = 'object' and p_uso <> '{}'::jsonb then
    for v_clave, v_limite in select e.key, e.value from jsonb_each(v_lim) e loop
      if jsonb_typeof(v_limite) = 'number' then
        v_uso := coalesce(p_uso -> v_clave, p_uso -> regexp_replace(v_clave, '^max_', ''));
        if v_uso is not null and jsonb_typeof(v_uso) = 'number' and (v_uso #>> '{}')::numeric > (v_limite #>> '{}')::numeric then
          return jsonb_build_object('habilitado', false, 'razon', 'cuota_excedida', 'limites', v_lim);
        end if;
      end if;
    end loop;
  end if;
  return jsonb_build_object('habilitado', true, 'razon', 'ok', 'limites', v_lim);
end
$$;

-- La resolución. Devuelve exactamente {habilitado, razon, limites}.
create function app.resolver_modulo(p_tenant uuid, p_modulo text, p_uso jsonb default '{}'::jsonb) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select app.resolver_modulo_rec(p_tenant, p_modulo, coalesce(p_uso, '{}'::jsonb), '{}'::text[]) $$;

-- La fórmula única conserva firma y resultado booleano y delega en la resolución. CREATE OR REPLACE conserva los
-- permisos: sigue siendo interna.
create or replace function app.modulo_activo_en(p_tenant uuid, p_modulo text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select coalesce((app.resolver_modulo(p_tenant, p_modulo) ->> 'habilitado')::boolean, false) $$;

-- ---------------------------------------------------------------------------------------------
-- 8. La sincronización de planes y de Stripe no pisa las excepciones
-- ---------------------------------------------------------------------------------------------
-- Es el único camino por el que escriben la plataforma (activar_modulo y desactivar_modulo) y el cobro (planes y
-- webhook). Para el cobro: una excepción vigente de origen piloto, manual o demo no se toca, y las filas que escribe
-- llevan su origen (plan o complemento). Una excepción vencida ya no protege nada: tanto el cobro como la plataforma la
-- recuperan como fila de plan. Para la plataforma sobre filas de plan y excepciones vigentes, nada cambia.
create or replace function plataforma.fijar_modulo_interno(p_tenant uuid, p_modulo text, p_activo boolean, p_origen text,
                                                           p_autor uuid, p_referencia text) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_fila core.modulo_tenant%rowtype;
  v_hay boolean;
  v_antes boolean;
  v_efectivo boolean;
  v_excepcion boolean := false;
  v_vencida boolean := false;
  v_etiqueta text := 'plan';
begin
  if p_tenant is null then
    raise exception 'Falta el cliente' using errcode = '22023';
  end if;
  if p_modulo is null or not exists (select 1 from core.modulo_catalogo c where c.modulo = p_modulo) then
    raise exception 'Módulo fuera del catálogo: %', coalesce(p_modulo, 'nulo') using errcode = '22023';
  end if;
  -- Serializa con el resto de escrituras del cliente y rechaza un cliente que no existe (23503).
  perform ledger.bloquear_tenant(p_tenant);
  select * into v_fila from core.modulo_tenant m where m.tenant_id = p_tenant and m.modulo = p_modulo;
  v_hay := found;
  v_antes := case when v_hay then v_fila.activo end;
  if v_hay then
    if v_fila.expira_en is not null and v_fila.expira_en <= clock_timestamp() then
      v_vencida := true;
    elsif v_fila.origen in ('piloto', 'manual', 'demo') then
      v_excepcion := true;
    end if;
  end if;

  if p_origen = 'cobro' then
    if v_excepcion then
      -- El cobro no gobierna esta fila. Si habría cambiado algo, queda anotado.
      if p_activo is distinct from v_antes then
        perform ledger.registrar_auditoria(p_tenant, null, 'cobro.excepcion_respetada', 'core.modulo_tenant:' || p_modulo,
          jsonb_build_object('activo', v_antes, 'origen', v_fila.origen, 'expira_en', v_fila.expira_en)::text,
          jsonb_build_object('pedido_por_el_cobro', p_activo, 'referencia', p_referencia)::text);
      end if;
      return 'excepcion_vigente';
    end if;
    if exists (select 1 from cobro.complemento_modulo x where x.modulo = p_modulo)
       and not exists (select 1 from cobro.plan_modulo y where y.modulo = p_modulo) then
      v_etiqueta := 'complemento';
    end if;
  end if;
  -- Una excepción vencida ya no cuenta con lo que diga su fila: el módulo está en el estado al que vuelve.
  v_efectivo := case when v_vencida then core.modulo_vuelve_a(p_tenant, p_modulo, v_fila.estado_base) else coalesce(v_antes, false) end;

  if not v_hay then
    begin
      insert into core.modulo_tenant (tenant_id, modulo, activo, origen) values (p_tenant, p_modulo, p_activo, v_etiqueta);
    exception when unique_violation then
      raise exception 'Otra sesión cambió ese módulo a la vez; repita la operación'
        using errcode = '40001', detail = 'cambio_concurrente_de_modulo';
    end;
  elsif v_vencida then
    -- Una excepción vencida ya no protege la fila: quien ordena ahora (el cobro o la plataforma) la recupera como fila de plan.
    update core.modulo_tenant
       set activo = p_activo, origen = v_etiqueta, motivo = null, expira_en = null, limites = '{}'::jsonb, estado_base = null
     where tenant_id = p_tenant and modulo = p_modulo;
  elsif p_origen = 'cobro' and v_antes <> p_activo then
    update core.modulo_tenant set activo = p_activo, origen = v_etiqueta where tenant_id = p_tenant and modulo = p_modulo;
  elsif p_origen <> 'cobro' and v_antes <> p_activo then
    update core.modulo_tenant set activo = p_activo where tenant_id = p_tenant and modulo = p_modulo;
  end if;
  perform ledger.registrar_auditoria(p_tenant,
    case when p_autor is null then null else ledger.seudonimo_autor(p_tenant, p_autor) end,
    case when p_activo then p_origen || '.activar_modulo' else p_origen || '.desactivar_modulo' end,
    'core.modulo_tenant:' || p_modulo,
    jsonb_build_object('activo', v_efectivo)::text,
    jsonb_build_object('activo', p_activo, 'referencia', p_referencia)::text);
  return case when v_efectivo = p_activo then 'sin_cambio' when p_activo then 'activado' else 'desactivado' end;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 9. Reconciliación de las excepciones vencidas
-- ---------------------------------------------------------------------------------------------
-- La resolución ya ignora una excepción vencida en el instante en que vence. Esta tarea deja además el campo activo
-- de la fila en el estado al que vuelve el módulo (su estado base), para que las funciones que lo leen
-- directamente, como los bucles de las tareas periódicas, no sigan contando una excepción caducada. No borra nada:
-- la fila conserva su origen, su motivo y su caducidad como histórico. Es repetible: una segunda pasada no cambia nada.
create function core.reconciliar_excepciones_vencidas() returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r record;
  v_n int := 0;
begin
  for r in
    select m.tenant_id, m.modulo, m.activo, m.origen, m.expira_en,
           core.modulo_vuelve_a(m.tenant_id, m.modulo, m.estado_base) as debe
      from core.modulo_tenant m
     where m.origen in ('piloto', 'manual', 'demo') and m.expira_en is not null and m.expira_en <= clock_timestamp()
     order by m.tenant_id, m.modulo
  loop
    if r.activo is distinct from r.debe then
      perform ledger.bloquear_tenant(r.tenant_id);
      update core.modulo_tenant set activo = r.debe where tenant_id = r.tenant_id and modulo = r.modulo;
      perform ledger.registrar_auditoria(r.tenant_id, null, 'core.excepcion_modulo_vencida', 'core.modulo_tenant:' || r.modulo,
        jsonb_build_object('activo', r.activo, 'origen', r.origen, 'expira_en', r.expira_en)::text,
        jsonb_build_object('activo', r.debe, 'motivo', 'caducidad')::text);
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end
$$;

create function core.programar_reconciliacion_modulos() returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if to_regnamespace('cron') is null then
    return 'sin_pg_cron';
  end if;
  execute $c$select cron.schedule('modulos-excepciones-vencidas', '*/15 * * * *', 'select core.reconciliar_excepciones_vencidas()')$c$;
  return 'programada';
end
$$;
select core.programar_reconciliacion_modulos();

-- ---------------------------------------------------------------------------------------------
-- 10. Escritura interna de excepciones y anotación de cambios globales
-- ---------------------------------------------------------------------------------------------
-- Interna: la llama plataforma.fijar_excepcion_modulo, que ya comprobó quién es y validó los datos. p_habilitado nulo
-- revoca la excepción vigente: la caduca ahora y deja la fila como histórico.
create function core.fijar_excepcion_modulo_interno(p_tenant uuid, p_modulo text, p_habilitado boolean, p_origen text,
                                                    p_motivo text, p_expira_en timestamptz, p_limites jsonb, p_actor uuid)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_fila core.modulo_tenant%rowtype;
  v_hay boolean;
  v_vigente boolean;
  v_estado text;
  v_base text;
  v_antes text;
  v_despues core.modulo_tenant%rowtype;
begin
  perform ledger.bloquear_tenant(p_tenant);
  select * into v_fila from core.modulo_tenant m where m.tenant_id = p_tenant and m.modulo = p_modulo for update;
  v_hay := found;
  v_vigente := v_hay and (v_fila.expira_en is null or v_fila.expira_en > clock_timestamp());
  v_antes := case when v_hay then jsonb_build_object('activo', v_fila.activo, 'origen', v_fila.origen, 'motivo', v_fila.motivo,
                                                      'expira_en', v_fila.expira_en, 'limites', v_fila.limites, 'estado_base', v_fila.estado_base)::text end;
  if p_habilitado is null then
    if not (v_vigente and v_fila.origen in ('piloto', 'manual', 'demo')) then
      v_estado := 'sin_cambio';
      v_despues := v_fila;
    else
      update core.modulo_tenant set expira_en = clock_timestamp(), activo = core.modulo_vuelve_a(p_tenant, p_modulo, v_fila.estado_base)
       where tenant_id = p_tenant and modulo = p_modulo
       returning * into v_despues;
      v_estado := 'revocada';
    end if;
  elsif not v_hay then
    insert into core.modulo_tenant (tenant_id, modulo, activo, origen, motivo, expira_en, limites, estado_base)
    values (p_tenant, p_modulo, p_habilitado, p_origen, p_motivo, p_expira_en, p_limites, 'apagado')
    returning * into v_despues;
    v_estado := 'creada';
  elsif v_fila.origen = p_origen and v_fila.activo = p_habilitado and v_fila.motivo is not distinct from p_motivo
        and v_fila.expira_en is not distinct from p_expira_en and v_fila.limites = p_limites then
    v_estado := 'sin_cambio';
    v_despues := v_fila;
  else
    -- Lo que la fila decía antes queda como estado base, salvo que ya fuera una excepción: entonces conserva el suyo.
    v_base := case when v_fila.origen in ('piloto', 'manual', 'demo') then coalesce(v_fila.estado_base, 'cobro')
                   when core.modulo_vuelve_a(p_tenant, p_modulo, 'cobro') then 'cobro'
                   when v_fila.activo then 'activo'
                   else 'apagado' end;
    update core.modulo_tenant
       set activo = p_habilitado, origen = p_origen, motivo = p_motivo, expira_en = p_expira_en, limites = p_limites, estado_base = v_base
     where tenant_id = p_tenant and modulo = p_modulo
     returning * into v_despues;
    v_estado := 'actualizada';
  end if;
  perform ledger.registrar_auditoria(p_tenant, ledger.seudonimo_autor(p_tenant, p_actor), 'plataforma.fijar_excepcion_modulo',
    'core.modulo_tenant:' || p_modulo, v_antes,
    jsonb_build_object('estado', v_estado, 'activo', v_despues.activo, 'origen', v_despues.origen, 'motivo', v_despues.motivo,
                       'expira_en', v_despues.expira_en, 'limites', v_despues.limites, 'estado_base', v_despues.estado_base)::text);
  return jsonb_build_object('estado', v_estado, 'tenant_id', p_tenant, 'modulo', p_modulo, 'habilitado', v_despues.activo,
                            'origen', v_despues.origen, 'motivo', v_despues.motivo, 'expira_en', v_despues.expira_en,
                            'limites', v_despues.limites);
end
$$;

-- Interna: anota un cambio global en la cadena de auditoría de cada cliente al que puede afectar. Para una bandera de
-- módulo son los clientes que tienen alguna fila de ese módulo; para el entorno, todos.
create function core.anotar_cambio_plataforma(p_actor uuid, p_accion text, p_objeto text, p_antes jsonb, p_despues jsonb,
                                              p_todos boolean, p_modulo text default null) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t record;
  v_n int := 0;
begin
  for t in
    select x.id from core.tenant x
     where p_todos or (p_modulo is not null and exists (select 1 from core.modulo_tenant m where m.tenant_id = x.id and m.modulo = p_modulo))
     order by x.id
  loop
    perform ledger.registrar_auditoria(t.id, ledger.seudonimo_autor(t.id, p_actor), p_accion, p_objeto, p_antes::text, p_despues::text);
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 11. Funciones de plataforma (superadministrador con segundo factor)
-- ---------------------------------------------------------------------------------------------
-- Valores nulos en una bandera existente significan «sin cambio»; en una nueva, los de la tabla por defecto.
create function plataforma.fijar_bandera(p_clave text, p_dev boolean, p_demo boolean, p_prod boolean, p_apagado boolean,
                                         p_motivo text default null, p_descripcion text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_motivo text := case when p_motivo is null then null else plataforma.texto_limpio(p_motivo, 3, 500, 'Motivo del cambio') end;
  v_desc text;
  v_antes core.bandera_funcion%rowtype;
  v_despues core.bandera_funcion%rowtype;
  v_estado text;
  v_es_modulo boolean;
  v_a jsonb;
  v_d jsonb;
begin
  if p_clave is null or p_clave !~ '^[a-z][a-z0-9_]{2,62}$' then
    raise exception 'Clave de bandera no válida' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('core.bandera_funcion:' || p_clave, 0));
  select * into v_antes from core.bandera_funcion b where b.clave = p_clave for update;
  if not found then
    v_desc := coalesce(case when p_descripcion is null then null else plataforma.texto_limpio(p_descripcion, 3, 300, 'Descripción de la bandera') end,
                       (select c.descripcion from core.modulo_catalogo c where c.modulo = p_clave));
    if v_desc is null then
      raise exception 'Falta la descripción de la bandera nueva' using errcode = '22023';
    end if;
    insert into core.bandera_funcion (clave, descripcion, habilitada_dev, habilitada_demo, habilitada_prod, apagado_emergencia)
    values (p_clave, v_desc, coalesce(p_dev, true), coalesce(p_demo, true), coalesce(p_prod, false), coalesce(p_apagado, false))
    returning * into v_despues;
    v_estado := 'creada';
  elsif (coalesce(p_dev, v_antes.habilitada_dev), coalesce(p_demo, v_antes.habilitada_demo), coalesce(p_prod, v_antes.habilitada_prod),
         coalesce(p_apagado, v_antes.apagado_emergencia))
        is not distinct from (v_antes.habilitada_dev, v_antes.habilitada_demo, v_antes.habilitada_prod, v_antes.apagado_emergencia) then
    v_estado := 'sin_cambio';
    v_despues := v_antes;
  else
    update core.bandera_funcion
       set habilitada_dev = coalesce(p_dev, habilitada_dev), habilitada_demo = coalesce(p_demo, habilitada_demo),
           habilitada_prod = coalesce(p_prod, habilitada_prod), apagado_emergencia = coalesce(p_apagado, apagado_emergencia),
           actualizada_en = clock_timestamp()
     where clave = p_clave
     returning * into v_despues;
    v_estado := 'actualizada';
  end if;
  v_a := case when v_antes.clave is null then null
              else jsonb_build_object('dev', v_antes.habilitada_dev, 'demo', v_antes.habilitada_demo, 'prod', v_antes.habilitada_prod,
                                      'apagado_emergencia', v_antes.apagado_emergencia) end;
  v_d := jsonb_build_object('dev', v_despues.habilitada_dev, 'demo', v_despues.habilitada_demo, 'prod', v_despues.habilitada_prod,
                            'apagado_emergencia', v_despues.apagado_emergencia, 'estado', v_estado);
  insert into plataforma.cambio_configuracion (tipo, objeto, antes, despues, motivo, cambiado_por)
  values ('bandera', p_clave, v_a, v_d, v_motivo, v_actor);
  v_es_modulo := exists (select 1 from core.modulo_catalogo c where c.modulo = p_clave);
  perform core.anotar_cambio_plataforma(v_actor, 'plataforma.fijar_bandera', 'core.bandera_funcion:' || p_clave, v_a,
    v_d || jsonb_build_object('motivo', v_motivo), false, case when v_es_modulo then p_clave end);
  return jsonb_build_object('estado', v_estado, 'clave', p_clave, 'dev', v_despues.habilitada_dev, 'demo', v_despues.habilitada_demo,
                            'prod', v_despues.habilitada_prod, 'apagado_emergencia', v_despues.apagado_emergencia);
end
$$;

create function plataforma.fijar_entorno(p_entorno text, p_motivo text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_motivo text := case when p_motivo is null then null else plataforma.texto_limpio(p_motivo, 3, 500, 'Motivo del cambio') end;
  v_antes text;
  v_estado text;
begin
  if p_entorno is null or p_entorno not in ('dev', 'demo', 'prod') then
    raise exception 'Entorno no válido: debe ser dev, demo o prod' using errcode = '22023';
  end if;
  select c.entorno into v_antes from app.configuracion_entorno c where c.id for update;
  if v_antes is distinct from p_entorno then
    update app.configuracion_entorno set entorno = p_entorno, actualizado_en = clock_timestamp(), actualizado_por = v_actor where id;
    v_estado := 'cambiado';
  else
    v_estado := 'sin_cambio';
  end if;
  insert into plataforma.cambio_configuracion (tipo, objeto, antes, despues, motivo, cambiado_por)
  values ('entorno', 'entorno', jsonb_build_object('entorno', v_antes), jsonb_build_object('entorno', p_entorno, 'estado', v_estado), v_motivo, v_actor);
  perform core.anotar_cambio_plataforma(v_actor, 'plataforma.fijar_entorno', 'app.configuracion_entorno',
    jsonb_build_object('entorno', v_antes), jsonb_build_object('entorno', p_entorno, 'estado', v_estado, 'motivo', v_motivo), true);
  return jsonb_build_object('estado', v_estado, 'antes', v_antes, 'entorno', p_entorno);
end
$$;

-- Excepción de un módulo para un cliente: la fija o, con p_habilitado nulo, revoca la vigente. El origen sale del modo
-- de oferta del cliente (demo, piloto o manual cuando es real) salvo que se pida otro. Una caducidad ha de ser futura.
create function plataforma.fijar_excepcion_modulo(p_tenant uuid, p_modulo text, p_habilitado boolean, p_motivo text,
                                                  p_expira_en timestamptz default null, p_limites jsonb default '{}'::jsonb,
                                                  p_origen text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_motivo text;
  v_lim jsonb := coalesce(p_limites, '{}'::jsonb);
  v_origen text;
  v_modo text;
  v_lim_mal boolean;
begin
  if p_tenant is null then
    raise exception 'Falta el cliente' using errcode = '22023';
  end if;
  if p_modulo is null or not exists (select 1 from core.modulo_catalogo c where c.modulo = p_modulo) then
    raise exception 'Módulo fuera del catálogo: %', coalesce(p_modulo, 'nulo') using errcode = '22023';
  end if;
  select t.modo_oferta into v_modo from core.tenant t where t.id = p_tenant;
  if v_modo is null then
    raise exception 'El cliente no existe' using errcode = '23503';
  end if;
  if p_habilitado is not null then
    v_motivo := plataforma.texto_limpio(p_motivo, 3, 500, 'Motivo de la excepción');
    if p_expira_en is not null and p_expira_en <= clock_timestamp() then
      raise exception 'La caducidad de una excepción debe ser futura' using errcode = '22023', detail = 'caducidad_pasada';
    end if;
    v_lim_mal := case when jsonb_typeof(v_lim) <> 'object' then true
                      else (select count(*) from jsonb_object_keys(v_lim)) > 20
                           or exists (select 1 from jsonb_each(v_lim) e
                                       where e.key !~ '^[a-z][a-z0-9_]{1,40}$' or jsonb_typeof(e.value) <> 'number'
                                          or case when jsonb_typeof(e.value) = 'number' then (e.value #>> '{}')::numeric < 0 else true end) end;
    if v_lim_mal then
      raise exception 'Los límites son un objeto de hasta 20 claves con números no negativos' using errcode = '22023', detail = 'limites_no_validos';
    end if;
    v_origen := coalesce(p_origen, case v_modo when 'piloto' then 'piloto' when 'real' then 'manual' else 'demo' end);
    if v_origen not in ('piloto', 'manual', 'demo') then
      raise exception 'Origen de excepción no válido: debe ser piloto, manual o demo' using errcode = '22023';
    end if;
  end if;
  return core.fijar_excepcion_modulo_interno(p_tenant, p_modulo, p_habilitado, v_origen, v_motivo, p_expira_en, v_lim, v_actor);
end
$$;

create function plataforma.fijar_modo_oferta(p_tenant uuid, p_modo text, p_motivo text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_motivo text := case when p_motivo is null then null else plataforma.texto_limpio(p_motivo, 3, 500, 'Motivo del cambio') end;
  v_antes text;
  v_estado text;
begin
  if p_tenant is null then
    raise exception 'Falta el cliente' using errcode = '22023';
  end if;
  if p_modo is null or p_modo not in ('demo', 'piloto', 'real') then
    raise exception 'Modo de oferta no válido: debe ser demo, piloto o real' using errcode = '22023';
  end if;
  perform ledger.bloquear_tenant(p_tenant);
  select t.modo_oferta into v_antes from core.tenant t where t.id = p_tenant;
  if v_antes is distinct from p_modo then
    perform set_config('ops.cambio_modo_oferta', 'si', true);
    update core.tenant set modo_oferta = p_modo where id = p_tenant;
    perform set_config('ops.cambio_modo_oferta', '', true);
    v_estado := 'cambiado';
  else
    v_estado := 'sin_cambio';
  end if;
  perform ledger.registrar_auditoria(p_tenant, ledger.seudonimo_autor(p_tenant, v_actor), 'plataforma.fijar_modo_oferta',
    'core.tenant:' || p_tenant, jsonb_build_object('modo_oferta', v_antes)::text,
    jsonb_build_object('modo_oferta', p_modo, 'estado', v_estado, 'motivo', v_motivo)::text);
  return jsonb_build_object('estado', v_estado, 'tenant_id', p_tenant, 'antes', v_antes, 'modo_oferta', p_modo);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 12. API: envoltorios de plataforma y lectura para el cliente
-- ---------------------------------------------------------------------------------------------
create function api.plataforma_fijar_bandera(p_clave text, p_dev boolean, p_demo boolean, p_prod boolean, p_apagado boolean,
                                             p_motivo text default null, p_descripcion text default null) returns jsonb
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select plataforma.fijar_bandera(p_clave, p_dev, p_demo, p_prod, p_apagado, p_motivo, p_descripcion) $$;

create function api.plataforma_fijar_entorno(p_entorno text, p_motivo text default null) returns jsonb
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select plataforma.fijar_entorno(p_entorno, p_motivo) $$;

create function api.plataforma_fijar_excepcion_modulo(p_tenant uuid, p_modulo text, p_habilitado boolean, p_motivo text,
                                                      p_expira_en timestamptz default null, p_limites jsonb default '{}'::jsonb,
                                                      p_origen text default null) returns jsonb
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select plataforma.fijar_excepcion_modulo(p_tenant, p_modulo, p_habilitado, p_motivo, p_expira_en, p_limites, p_origen) $$;

create function api.plataforma_fijar_modo_oferta(p_tenant uuid, p_modo text, p_motivo text default null) returns jsonb
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select plataforma.fijar_modo_oferta(p_tenant, p_modo, p_motivo) $$;

-- El entorno y todas las banderas, para la consola de la plataforma.
create function api.plataforma_banderas() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform plataforma.exigir_superadmin();
  return jsonb_build_object('entorno', app.entorno(),
    'banderas', coalesce((select jsonb_agg(jsonb_build_object('clave', b.clave, 'descripcion', b.descripcion, 'dev', b.habilitada_dev,
                           'demo', b.habilitada_demo, 'prod', b.habilitada_prod, 'apagado_emergencia', b.apagado_emergencia,
                           'actualizada_en', b.actualizada_en) order by b.clave)
                            from core.bandera_funcion b), '[]'::jsonb));
end
$$;

-- Cada módulo del catálogo con su resolución para la empresa de quien llama, para que la interfaz muestre el módulo
-- bloqueado con su motivo y no lo oculte. Solo lectura: el cliente sale del claim, nunca de un parámetro.
create function api.mis_modulos_resueltos()
returns table (modulo text, nombre text, descripcion text, clase text, estado text, requiere text[],
               habilitado boolean, razon text, limites jsonb)
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
begin
  if v_tenant is null then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  return query
    select c.modulo, c.nombre, c.descripcion, c.clase, c.estado, c.requiere,
           coalesce((x.r ->> 'habilitado')::boolean, false), x.r ->> 'razon', x.r -> 'limites'
      from core.modulo_catalogo c
     cross join lateral (select app.resolver_modulo(v_tenant, c.modulo) as r) x
     order by c.modulo;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 13. Permisos
-- ---------------------------------------------------------------------------------------------
-- Todo lo interno queda sin ejecución para los roles de la API. Los envoltorios de api se conceden a authenticated: cada
-- uno exige superadministrador con segundo factor (los de plataforma) o un cliente en el claim (la lectura).
revoke all on function
  app.entorno(), app.rechazar_borrado_entorno(),
  app.resolver_modulo_rec(uuid, text, jsonb, text[]), app.resolver_modulo(uuid, text, jsonb),
  core.crear_bandera_modulo(), core.validar_dependencias_modulo(), core.proteger_modo_oferta(), core.modulo_vuelve_a(uuid, text, text),
  core.reconciliar_excepciones_vencidas(), core.programar_reconciliacion_modulos(),
  core.fijar_excepcion_modulo_interno(uuid, text, boolean, text, text, timestamptz, jsonb, uuid),
  core.anotar_cambio_plataforma(uuid, text, text, jsonb, jsonb, boolean, text),
  plataforma.fijar_bandera(text, boolean, boolean, boolean, boolean, text, text),
  plataforma.fijar_entorno(text, text),
  plataforma.fijar_excepcion_modulo(uuid, text, boolean, text, timestamptz, jsonb, text),
  plataforma.fijar_modo_oferta(uuid, text, text),
  api.plataforma_fijar_bandera(text, boolean, boolean, boolean, boolean, text, text),
  api.plataforma_fijar_entorno(text, text),
  api.plataforma_fijar_excepcion_modulo(uuid, text, boolean, text, timestamptz, jsonb, text),
  api.plataforma_fijar_modo_oferta(uuid, text, text),
  api.plataforma_banderas(), api.mis_modulos_resueltos()
  from public, anon, authenticated, service_role;
grant execute on function
  api.plataforma_fijar_bandera(text, boolean, boolean, boolean, boolean, text, text),
  api.plataforma_fijar_entorno(text, text),
  api.plataforma_fijar_excepcion_modulo(uuid, text, boolean, text, timestamptz, jsonb, text),
  api.plataforma_fijar_modo_oferta(uuid, text, text),
  api.plataforma_banderas(), api.mis_modulos_resueltos()
  to authenticated;
