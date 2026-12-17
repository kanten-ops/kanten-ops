-- Cobro con Stripe: cliente y suscripción por empresa, sesiones de Checkout, registro de eventos de
-- webhook para la idempotencia y la aplicación de la suscripción a los módulos del cliente.
-- Fuentes: docs/descubrimiento/cobro_stripe.md, docs/descubrimiento/modulos_y_alta_de_clientes.md
-- (el cobro «llamará a las mismas funciones de módulo o escribirá la misma tabla») y CLAUDE.md
-- (secciones 4 y 5).
--
-- Reglas que esta migración impone:
--  1. Todo lo de cobro vive en el esquema `cobro`. Cada tabla lleva tenant_id y RLS. El
--     administrador del cliente (rol admin_tenant) lee SU suscripción, su cliente de Stripe, sus
--     sesiones de Checkout y sus eventos. Nadie escribe desde la API: authenticated solo tiene
--     SELECT y no hay políticas de escritura. Escribe únicamente el rol de las funciones de borde.
--  2. El webhook es el único camino que cambia el estado de la suscripción y los módulos. El
--     cliente se resuelve por el identificador de cliente de Stripe guardado aquí al abrir el
--     Checkout, nunca por un tenant_id que venga en los metadatos del evento.
--  3. Idempotencia: cobro.evento_webhook tiene el identificador del evento como clave primaria y se
--     escribe en la misma transacción que la aplicación del evento. Repetir un evento no cambia
--     nada; si la aplicación falla, la fila se deshace y Stripe lo reintenta.
--  4. Orden: un evento más viejo que el último aplicado a la misma suscripción se registra y se
--     descarta (resultado «obsoleto»).
--  5. Módulos: están encendidos mientras la suscripción esté active, trialing o past_due (este
--     último es un periodo de gracia mientras Stripe reintenta el cobro). Con canceled, unpaid,
--     incomplete_expired o paused se apagan, y solo los que encendió el cobro: no se tocan los
--     que la plataforma diera por contrato.
--  6. plataforma.fijar_modulo exige un superadministrador con segundo factor y el webhook no tiene
--     usuario. cobro.fijar_modulo_por_cobro tiene el mismo contrato (catálogo, bloqueo del cliente,
--     auditoría con antes y después, resultado) pero actúa en nombre del sistema de cobro, y su
--     anotación dice «cobro.activar_modulo» o «cobro.desactivar_modulo» con el evento de Stripe como
--     referencia. Está pendiente de unificar con la función de plataforma (D-cobro-3).
--  7. Solo modo de prueba por ahora: un evento con livemode distinto de false se rechaza.

create schema cobro;
revoke all on schema cobro from public;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'kanten_cobro') then
    -- La credencial de LOGIN se da en el entorno, nunca en una migración (como kanten_borde).
    create role kanten_cobro nologin noinherit;
  end if;
end $$;

grant usage on schema cobro to authenticated, kanten_cobro;
-- Las funciones de plataforma y del libro que usa cobro son internas: el rol de borde no las llama.

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table cobro.cliente_stripe (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  stripe_customer_id text not null unique check (stripe_customer_id ~ '^cus_[A-Za-z0-9]+$'),
  creado_en timestamptz not null default now()
);

create table cobro.suscripcion (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  stripe_subscription_id text not null unique check (stripe_subscription_id ~ '^sub_[A-Za-z0-9]+$'),
  estado text not null check (estado in ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due',
                                          'canceled', 'unpaid', 'paused')),
  plan text not null default 'base' check (plan in ('base')),
  centros integer not null check (centros between 1 and 500),
  -- Módulos que dice la suscripción (por las claves de búsqueda de sus precios).
  modulos text[] not null default '{}',
  -- Módulos que el cobro tiene encendidos ahora mismo: lo único que el cobro puede apagar.
  modulos_aplicados text[] not null default '{}',
  total_mensual_centimos integer not null check (total_mensual_centimos >= 0),
  moneda text not null default 'eur' check (moneda ~ '^[a-z]{3}$'),
  periodo_inicio timestamptz,
  periodo_fin timestamptz,
  cancelar_al_final boolean not null default false,
  ultimo_evento_id text not null,
  ultimo_evento_creado timestamptz not null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table cobro.sesion_checkout (
  stripe_session_id text primary key check (stripe_session_id ~ '^cs_[A-Za-z0-9_]+$'),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  -- Seudónimo del administrador que la abrió (ledger.seudonimo_autor), no su cuenta.
  creada_por uuid,
  plan text not null default 'base' check (plan in ('base')),
  centros integer not null check (centros between 1 and 500),
  modulos text[] not null default '{}',
  total_mensual_centimos integer not null check (total_mensual_centimos >= 0),
  estado text not null default 'abierta' check (estado in ('abierta', 'completada', 'expirada')),
  creada_en timestamptz not null default now(),
  actualizada_en timestamptz not null default now()
);
create index sesion_checkout_tenant_idx on cobro.sesion_checkout (tenant_id, creada_en desc);

create table cobro.evento_webhook (
  stripe_event_id text primary key check (stripe_event_id ~ '^evt_[A-Za-z0-9_]+$'),
  -- Nulo cuando el evento es de un cliente de Stripe que no conocemos.
  tenant_id uuid references core.tenant (id) on delete restrict,
  tipo text not null check (length(btrim(tipo)) > 0),
  stripe_creado timestamptz not null,
  recibido_en timestamptz not null default now(),
  resultado text not null default 'procesando'
);
create index evento_webhook_tenant_idx on cobro.evento_webhook (tenant_id, recibido_en desc);

-- Los módulos de una suscripción tienen que existir en el catálogo.
create function cobro.validar_suscripcion() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
declare
  v_fuera text[];
begin
  select array_agg(m order by m) into v_fuera
    from unnest(new.modulos || new.modulos_aplicados) m
   where not exists (select 1 from core.modulo_catalogo c where c.modulo = m);
  if v_fuera is not null then
    raise exception 'Módulos fuera del catálogo: %', array_to_string(v_fuera, ', ') using errcode = '22023';
  end if;
  new.actualizado_en := now();
  return new;
end
$$;
create trigger validar before insert or update on cobro.suscripcion
  for each row execute function cobro.validar_suscripcion();

-- ---------------------------------------------------------------------------
-- RLS: el administrador del cliente lee lo suyo; nadie escribe desde la API
-- ---------------------------------------------------------------------------

revoke all on all tables in schema cobro from public, anon, authenticated, service_role;
grant select on cobro.cliente_stripe, cobro.suscripcion, cobro.sesion_checkout to authenticated;
grant select (stripe_event_id, tenant_id, tipo, stripe_creado, recibido_en, resultado) on cobro.evento_webhook to authenticated;

alter table cobro.cliente_stripe enable row level security;
alter table cobro.suscripcion enable row level security;
alter table cobro.sesion_checkout enable row level security;
alter table cobro.evento_webhook enable row level security;

create policy cliente_stripe_leer on cobro.cliente_stripe for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy suscripcion_leer on cobro.suscripcion for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy sesion_checkout_leer on cobro.sesion_checkout for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy evento_webhook_leer on cobro.evento_webhook for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');

-- ---------------------------------------------------------------------------
-- Interna: enciende o apaga un módulo por orden del cobro
-- ---------------------------------------------------------------------------

create function cobro.fijar_modulo_por_cobro(p_tenant uuid, p_modulo text, p_activo boolean, p_referencia text) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_antes boolean;
begin
  if p_modulo is null or not exists (select 1 from core.modulo_catalogo c where c.modulo = p_modulo) then
    raise exception 'Módulo fuera del catálogo: %', coalesce(p_modulo, 'nulo') using errcode = '22023';
  end if;
  perform ledger.bloquear_tenant(p_tenant);
  select m.activo into v_antes from core.modulo_tenant m where m.tenant_id = p_tenant and m.modulo = p_modulo;
  if v_antes is null then
    insert into core.modulo_tenant (tenant_id, modulo, activo) values (p_tenant, p_modulo, p_activo);
  elsif v_antes <> p_activo then
    update core.modulo_tenant set activo = p_activo where tenant_id = p_tenant and modulo = p_modulo;
  end if;
  perform ledger.registrar_auditoria(p_tenant, null,
    case when p_activo then 'cobro.activar_modulo' else 'cobro.desactivar_modulo' end,
    'core.modulo_tenant:' || p_modulo,
    jsonb_build_object('activo', coalesce(v_antes, false))::text,
    jsonb_build_object('activo', p_activo, 'referencia', p_referencia)::text);
  return case when coalesce(v_antes, false) = p_activo then 'sin_cambio' when p_activo then 'activado' else 'desactivado' end;
end
$$;

-- ---------------------------------------------------------------------------
-- Funciones de la función de borde (rol kanten_cobro)
-- ---------------------------------------------------------------------------

-- El administrador de cliente que pide cobrar, confirmado contra core.rol_usuario (no contra un
-- claim que pudo quedar viejo). Devuelve nulo si la cuenta no es administradora de ningún cliente.
create function cobro.borde_contexto(p_usuario uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select jsonb_build_object(
           'tenant_id', r.tenant_id, 'nombre', t.nombre,
           'cliente', c.stripe_customer_id, 'suscripcion_estado', s.estado)
    from core.rol_usuario r
    join core.tenant t on t.id = r.tenant_id
    left join cobro.cliente_stripe c on c.tenant_id = r.tenant_id
    left join cobro.suscripcion s on s.tenant_id = r.tenant_id
   where r.user_id = p_usuario and r.rol = 'admin_tenant'
$$;

-- Guarda el cliente de Stripe de un cliente de Kanten y devuelve el que quedó: si dos peticiones
-- lo crean a la vez gana la primera. Un identificador de Stripe no pasa de un cliente a otro.
create function cobro.borde_asegurar_cliente(p_tenant uuid, p_customer text) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actual text;
begin
  perform ledger.bloquear_tenant(p_tenant);
  insert into cobro.cliente_stripe (tenant_id, stripe_customer_id) values (p_tenant, p_customer)
  on conflict (tenant_id) do nothing;
  select c.stripe_customer_id into v_actual from cobro.cliente_stripe c where c.tenant_id = p_tenant;
  return v_actual;
end
$$;

-- Idempotente: con la misma clave de idempotencia Stripe devuelve la misma sesión si el
-- administrador pulsa «Contratar» dos veces seguidas, y registrarla otra vez no es un error ni
-- repite la anotación de auditoría. Una sesión que ya es de otro cliente sí es un error.
create function cobro.borde_registrar_sesion(p_tenant uuid, p_usuario uuid, p_sesion text, p_plan text, p_centros integer,
                                             p_modulos text[], p_total integer) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_autor uuid;
  v_ya uuid;
begin
  perform ledger.bloquear_tenant(p_tenant);
  select q.tenant_id into v_ya from cobro.sesion_checkout q where q.stripe_session_id = p_sesion;
  if v_ya is not null then
    if v_ya <> p_tenant then
      raise exception 'La sesión de Checkout pertenece a otro cliente' using errcode = '42501';
    end if;
    return;
  end if;
  v_autor := ledger.seudonimo_autor(p_tenant, p_usuario);
  insert into cobro.sesion_checkout (stripe_session_id, tenant_id, creada_por, plan, centros, modulos, total_mensual_centimos)
  values (p_sesion, p_tenant, v_autor, p_plan, p_centros, coalesce(p_modulos, '{}'), p_total);
  perform ledger.registrar_auditoria(p_tenant, v_autor, 'cobro.iniciar_checkout', 'cobro.sesion_checkout:' || p_sesion, null,
    jsonb_build_object('plan', p_plan, 'centros', p_centros, 'modulos', to_jsonb(coalesce(p_modulos, '{}')),
                       'total_mensual_centimos', p_total)::text);
end
$$;

-- Estado de cobro de un administrador, para la pantalla de facturación.
create function cobro.borde_estado(p_usuario uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select jsonb_build_object(
    'tenant_id', r.tenant_id,
    'suscripcion', (select to_jsonb(x) from (
        select s.estado, s.plan, s.centros, s.modulos, s.total_mensual_centimos, s.moneda,
               s.periodo_inicio, s.periodo_fin, s.cancelar_al_final
          from cobro.suscripcion s where s.tenant_id = r.tenant_id) x),
    'tiene_cliente', exists (select 1 from cobro.cliente_stripe c where c.tenant_id = r.tenant_id),
    'ultima_sesion', (select to_jsonb(x) from (
        select q.estado, q.centros, q.modulos, q.total_mensual_centimos, q.creada_en
          from cobro.sesion_checkout q where q.tenant_id = r.tenant_id order by q.creada_en desc limit 1) x),
    'modulos_activos', coalesce((select jsonb_agg(m.modulo order by m.modulo)
                                   from core.modulo_tenant m where m.tenant_id = r.tenant_id and m.activo), '[]'::jsonb))
    from core.rol_usuario r
   where r.user_id = p_usuario and r.rol = 'admin_tenant'
$$;

-- Aplica un evento de Stripe ya verificado (firma comprobada en la función de borde) y traducido
-- a este formato:
--   {id, tipo, creado (segundos Unix), livemode, customer,
--    suscripcion: {id, estado, centros, modulos[], total_centimos, moneda, periodo_inicio,
--                  periodo_fin (segundos Unix), cancelar_al_final},
--    sesion: {id}}
-- Todo ocurre en una transacción: el registro del evento y sus efectos entran o no entran juntos.
create function cobro.aplicar_evento(p_evento jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id text := p_evento ->> 'id';
  v_tipo text := p_evento ->> 'tipo';
  v_creado timestamptz;
  v_cliente text := p_evento ->> 'customer';
  v_tenant uuid;
  v_nuevo text;
  v_sub jsonb := p_evento -> 'suscripcion';
  v_actual cobro.suscripcion%rowtype;
  v_estado text;
  v_derecho boolean;
  v_modulos text[];
  v_fuera text[];
  v_deben text[];
  v_aplicados text[];
  v_encender text[];
  v_apagar text[];
  v_m text;
  v_ref text;
  v_res text;
  v_n integer;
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

  if v_tipo in ('checkout.session.completed', 'checkout.session.expired') then
    update cobro.sesion_checkout
       set estado = case v_tipo when 'checkout.session.completed' then 'completada' else 'expirada' end,
           actualizada_en = now()
     where stripe_session_id = p_evento #>> '{sesion,id}' and tenant_id = v_tenant
       and not (estado = 'completada' and v_tipo = 'checkout.session.expired');
    get diagnostics v_n = row_count;
    v_res := case when v_n > 0 then 'sesion_actualizada' else 'sesion_desconocida' end;
    update cobro.evento_webhook set resultado = v_res where stripe_event_id = v_id;
    return jsonb_build_object('resultado', v_res, 'evento', v_id, 'tenant_id', v_tenant);
  end if;

  if v_tipo not in ('customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted')
     or v_sub is null then
    update cobro.evento_webhook set resultado = 'ignorado' where stripe_event_id = v_id;
    return jsonb_build_object('resultado', 'ignorado', 'evento', v_id, 'tenant_id', v_tenant);
  end if;

  -- Suscripción.
  v_estado := case when v_tipo = 'customer.subscription.deleted' then 'canceled' else v_sub ->> 'estado' end;
  if v_estado not in ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused') then
    raise exception 'Estado de suscripción no válido: %', coalesce(v_estado, 'nulo') using errcode = '22023';
  end if;
  if (v_sub ->> 'id') !~ '^sub_[A-Za-z0-9]+$' then
    raise exception 'Identificador de suscripción no válido' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct m order by m), '{}') into v_modulos
    from jsonb_array_elements_text(coalesce(v_sub -> 'modulos', '[]'::jsonb)) m;
  select array_agg(m order by m) into v_fuera from unnest(v_modulos) m
   where not exists (select 1 from core.modulo_catalogo c where c.modulo = m);
  if v_fuera is not null then
    raise exception 'Módulos fuera del catálogo: %', array_to_string(v_fuera, ', ') using errcode = '22023';
  end if;

  select s.* into v_actual from cobro.suscripcion s where s.tenant_id = v_tenant for update;
  if found then
    if v_actual.stripe_subscription_id = v_sub ->> 'id' then
      if v_actual.ultimo_evento_creado > v_creado then
        update cobro.evento_webhook set resultado = 'obsoleto' where stripe_event_id = v_id;
        return jsonb_build_object('resultado', 'obsoleto', 'evento', v_id, 'tenant_id', v_tenant);
      end if;
    elsif v_actual.estado in ('active', 'trialing', 'past_due') then
      -- Otra suscripción distinta mientras hay una vigente: no se pisa; queda a la vista del soporte.
      update cobro.evento_webhook set resultado = 'segunda_suscripcion_ignorada' where stripe_event_id = v_id;
      return jsonb_build_object('resultado', 'segunda_suscripcion_ignorada', 'evento', v_id, 'tenant_id', v_tenant);
    end if;
  end if;

  v_derecho := v_estado in ('active', 'trialing', 'past_due');
  v_deben := case when v_derecho then v_modulos else '{}' end;
  v_aplicados := case when v_actual.tenant_id is not null then v_actual.modulos_aplicados else '{}'::text[] end;
  select coalesce(array_agg(m order by m), '{}') into v_encender from unnest(v_deben) m;
  select coalesce(array_agg(m order by m), '{}') into v_apagar from unnest(v_aplicados) m where m <> all (v_deben);

  foreach v_m in array v_encender loop
    perform cobro.fijar_modulo_por_cobro(v_tenant, v_m, true, v_ref);
  end loop;
  foreach v_m in array v_apagar loop
    perform cobro.fijar_modulo_por_cobro(v_tenant, v_m, false, v_ref);
  end loop;

  insert into cobro.suscripcion as s (tenant_id, stripe_subscription_id, estado, centros, modulos, modulos_aplicados,
                                      total_mensual_centimos, moneda, periodo_inicio, periodo_fin, cancelar_al_final,
                                      ultimo_evento_id, ultimo_evento_creado)
  values (v_tenant, v_sub ->> 'id', v_estado, greatest(1, coalesce((v_sub ->> 'centros')::integer, 1)), v_modulos, v_deben,
          coalesce((v_sub ->> 'total_centimos')::integer, 0), coalesce(v_sub ->> 'moneda', 'eur'),
          case when (v_sub ->> 'periodo_inicio') ~ '^[0-9]{1,12}$' then to_timestamp((v_sub ->> 'periodo_inicio')::bigint) end,
          case when (v_sub ->> 'periodo_fin') ~ '^[0-9]{1,12}$' then to_timestamp((v_sub ->> 'periodo_fin')::bigint) end,
          coalesce((v_sub ->> 'cancelar_al_final')::boolean, false), v_id, v_creado)
  on conflict (tenant_id) do update set
    stripe_subscription_id = excluded.stripe_subscription_id, estado = excluded.estado, centros = excluded.centros,
    modulos = excluded.modulos, modulos_aplicados = excluded.modulos_aplicados,
    total_mensual_centimos = excluded.total_mensual_centimos, moneda = excluded.moneda,
    periodo_inicio = excluded.periodo_inicio, periodo_fin = excluded.periodo_fin,
    cancelar_al_final = excluded.cancelar_al_final, ultimo_evento_id = excluded.ultimo_evento_id,
    ultimo_evento_creado = excluded.ultimo_evento_creado;

  perform ledger.registrar_auditoria(v_tenant, null, 'cobro.suscripcion', 'cobro.suscripcion:' || (v_sub ->> 'id'),
    case when v_actual.tenant_id is null then null
         else jsonb_build_object('estado', v_actual.estado, 'centros', v_actual.centros,
                                 'modulos', to_jsonb(v_actual.modulos))::text end,
    jsonb_build_object('estado', v_estado, 'centros', (v_sub ->> 'centros')::integer, 'modulos', to_jsonb(v_modulos),
                       'total_mensual_centimos', (v_sub ->> 'total_centimos')::integer,
                       'evento', v_id, 'tipo', v_tipo)::text);

  update cobro.evento_webhook set resultado = 'aplicado' where stripe_event_id = v_id;
  return jsonb_build_object('resultado', 'aplicado', 'evento', v_id, 'tenant_id', v_tenant, 'estado', v_estado,
                            'modulos_encendidos', to_jsonb(v_encender), 'modulos_apagados', to_jsonb(v_apagar));
end
$$;

-- Permisos: ninguna función de cobro la llama la API; solo el rol de las funciones de borde.
revoke all on all functions in schema cobro from public, anon, authenticated, service_role, kanten_cobro;
grant execute on function cobro.borde_contexto(uuid) to kanten_cobro;
grant execute on function cobro.borde_asegurar_cliente(uuid, text) to kanten_cobro;
grant execute on function cobro.borde_registrar_sesion(uuid, uuid, text, text, integer, text[], integer) to kanten_cobro;
grant execute on function cobro.borde_estado(uuid) to kanten_cobro;
grant execute on function cobro.aplicar_evento(jsonb) to kanten_cobro;
