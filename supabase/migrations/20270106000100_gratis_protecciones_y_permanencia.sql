-- Segunda tanda del bloque PRECIOS (D-PRE-19 en adelante). La migración 20270105000100 ya está aplicada en el servicio
-- alojado y no se edita: todo cambio va aquí.
--
--  1. Permanencia por plan y modalidad como dato (cobro.modalidad_plan.permanencia_meses): mensual en Esencial y Profesional,
--     6 meses; mensual en Completo, 12 meses (nuevo: antes Completo no tenía modalidad mensual); anual y trienal, ninguna.
--  2. Protecciones del plan Gratis, para que las empresas gratuitas que no convierten no llenen la base de datos:
--     a) estado «durmiente» tras N días sin fichajes ni inicio de sesión del administrador, con aviso antes; los trabajos
--        periódicos que recorren empresas la saltan; el libro de fichajes NUNCA se toca; el acceso sigue y se reactiva al entrar;
--     b) una empresa Gratis activa por identificador fiscal (normalizado, sin validar contra ningún registro);
--     c) límite global de empresas Gratis activas, con lista de espera o prueba de N días;
--     d) cupo de preguntas al asistente en Gratis por trabajador y mes;
--     e) datos para el panel de la plataforma (estado, conversión, tamaño aproximado, coste estimado, alertas).
--  Todos los umbrales son datos de cobro.politica_gratis, editables solo por la plataforma.

-- ---------------------------------------------------------------------------------------------
-- 1. Permanencia por plan
-- ---------------------------------------------------------------------------------------------
alter table cobro.modalidad_plan add column permanencia_meses int not null default 0 check (permanencia_meses >= 0);
comment on column cobro.modalidad.permanencia_meses is 'Obsoleto desde 20270106000100: la permanencia es por plan y modalidad (cobro.modalidad_plan.permanencia_meses).';
update cobro.modalidad_plan set permanencia_meses = 6 where modalidad = 'mensual' and plan in ('esencial', 'profesional');
insert into cobro.modalidad_plan (modalidad, plan, permanencia_meses) values ('mensual', 'completo', 12);
update cobro.modalidad
   set descripcion = 'Autogestionada y sin instalación. Contrato mínimo de 6 meses en Esencial y Profesional y de 12 meses en Completo.'
 where id = 'mensual';

-- ---------------------------------------------------------------------------------------------
-- 2. Política del plan Gratis (una sola fila, editable por la plataforma)
-- ---------------------------------------------------------------------------------------------
create table cobro.politica_gratis (
  id boolean primary key default true check (id),
  dias_inactividad int not null default 60 check (dias_inactividad between 7 and 3650),
  dias_aviso int not null default 14 check (dias_aviso between 0 and 365),
  limite_empresas int not null default 200 check (limite_empresas >= 0),
  -- Qué pasa con un alta nueva cuando se llega al límite global.
  modo_limite text not null default 'lista_espera' check (modo_limite in ('lista_espera', 'prueba')),
  prueba_dias int not null default 30 check (prueba_dias between 1 and 365),
  preguntas_ia_trabajador_mes int not null default 5 check (preguntas_ia_trabajador_mes >= 0),
  exigir_identificador_fiscal boolean not null default true,
  alerta_db_pct int not null default 70 check (alerta_db_pct between 1 and 100),
  alerta_gratis_pct int not null default 80 check (alerta_gratis_pct between 1 and 100),
  -- Tamaño de base de datos incluido en el plan de Supabase y costes unitarios: PROVISIONALES, solo para estimar.
  db_incluida_mb int not null default 8192 check (db_incluida_mb >= 1),
  coste_db_gb_mes_eur numeric not null default 0.115 check (coste_db_gb_mes_eur >= 0),
  coste_almacen_gb_mes_eur numeric not null default 0.021 check (coste_almacen_gb_mes_eur >= 0),
  actualizado_por uuid,
  actualizado_en timestamptz not null default now(),
  check (dias_aviso < dias_inactividad)
);
insert into cobro.politica_gratis default values;

-- ---------------------------------------------------------------------------------------------
-- 3. Estado del plan Gratis por empresa e identificador fiscal
-- ---------------------------------------------------------------------------------------------
alter table cobro.plan_tenant
  add column estado_gratis text not null default 'activa' check (estado_gratis in ('activa', 'durmiente', 'lista_espera', 'prueba')),
  add column estado_desde timestamptz not null default now(),
  add column durmiente_desde timestamptz,
  add column aviso_inactividad_en timestamptz,
  add column prueba_hasta timestamptz,
  add column reactivada_en timestamptz,
  add column motivo text;
comment on column cobro.plan_tenant.estado_gratis is 'Solo tiene sentido con plan gratis; en un plan de pago es siempre activa.';

create table cobro.identificador_fiscal (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  pais text not null check (pais ~ '^[A-Z]{2}$'),
  normalizado text not null check (normalizado ~ '^[A-Z0-9]{5,20}$'),
  original text not null check (length(btrim(original)) between 5 and 40),
  -- Verdadero mientras la empresa es Gratis y no está archivada (durmiente) ni en lista de espera.
  gratis_activa boolean not null default false,
  creado_en timestamptz not null default now()
);
create unique index identificador_fiscal_gratis_unico on cobro.identificador_fiscal (pais, normalizado) where gratis_activa;

create table cobro.plan_historial (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  desde text,
  hasta text not null,
  cuando timestamptz not null default now(),
  fuente text not null
);
create index plan_historial_cuando_idx on cobro.plan_historial (cuando);
create index plan_historial_tenant_idx on cobro.plan_historial (tenant_id, cuando);

create table cobro.uso_tenant (
  tenant_id uuid not null references core.tenant (id) on delete cascade,
  dia date not null,
  bytes_aprox bigint not null check (bytes_aprox >= 0),
  fotos_bytes bigint not null default 0 check (fotos_bytes >= 0),
  filas bigint not null default 0 check (filas >= 0),
  trabajadores int not null default 0,
  primary key (tenant_id, dia)
);

-- Cola de alertas para la plataforma (no son de ninguna empresa: solo las lee el superadministrador).
create table cobro.alerta_plataforma (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('db_tamano', 'gratis_limite')),
  creada_en timestamptz not null default now(),
  detalle jsonb not null default '{}'::jsonb,
  atendida_en timestamptz,
  atendida_por uuid
);
create unique index alerta_plataforma_abierta on cobro.alerta_plataforma (tipo) where atendida_en is null;

-- Los avisos de inactividad se encolan en avisos.cola; este registro evita repetirlos.
-- ---------------------------------------------------------------------------------------------
-- 4. Funciones de apoyo
-- ---------------------------------------------------------------------------------------------
create function cobro.politica() returns cobro.politica_gratis
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select p.* from cobro.politica_gratis p $$;

-- Una empresa «activa» para los trabajos periódicos: no está durmiente ni en lista de espera.
create function cobro.empresa_activa(p_tenant uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select not exists (select 1 from cobro.plan_tenant t
                      where t.tenant_id = p_tenant and t.plan = 'gratis' and t.estado_gratis in ('durmiente', 'lista_espera'))
$$;

-- Texto normalizado de un identificador fiscal: mayúsculas, sin espacios ni signos y sin el prefijo del país. No se valida
-- contra ningún registro.
create function cobro.normalizar_identificador(p_pais text, p_id text) returns text
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  v text := upper(regexp_replace(coalesce(p_id, ''), '[^[:alnum:]]', '', 'g'));
begin
  if p_pais is not null and left(v, 2) = upper(p_pais) and length(v) >= 7 then
    v := substr(v, 3);
  end if;
  if v !~ '^[A-Z0-9]{5,20}$' then
    raise exception 'Identificador fiscal no válido: debe tener entre 5 y 20 letras o cifras' using errcode = '22023';
  end if;
  return v;
end
$$;

-- Última actividad de una empresa: último fichaje, último inicio de sesión de su administrador, alta o reactivación.
create function cobro.ultima_actividad(p_tenant uuid) returns timestamptz
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_fichaje timestamptz;
  v_sesion timestamptz;
  v_alta timestamptz;
  v_react timestamptz;
begin
  select e.t_received into v_fichaje from ledger.evento e where e.tenant_id = p_tenant order by e.seq desc limit 1;
  select max(u.last_sign_in_at) into v_sesion
    from core.rol_usuario r join auth.users u on u.id = r.user_id where r.tenant_id = p_tenant and r.rol = 'admin_tenant';
  select t.creado_en into v_alta from core.tenant t where t.id = p_tenant;
  select t.reactivada_en into v_react from cobro.plan_tenant t where t.tenant_id = p_tenant;
  return greatest(coalesce(v_fichaje, '-infinity'), coalesce(v_sesion, '-infinity'), coalesce(v_alta, '-infinity'), coalesce(v_react, '-infinity'));
end
$$;

-- Empresas Gratis que cuentan para el límite global (activas o en prueba).
create function cobro.gratis_activas() returns int
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select count(*)::int from cobro.plan_tenant t where t.plan = 'gratis' and t.estado_gratis in ('activa', 'prueba') $$;

-- Mantiene la marca de unicidad del identificador fiscal. Si otra empresa Gratis activa ya lo tiene, la empresa pasa a durmiente
-- con ese motivo en lugar de romper la operación que la trajo (por ejemplo, una baja de suscripción de pago).
create function cobro.marcar_unicidad(p_tenant uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t cobro.plan_tenant%rowtype;
  v_cuenta boolean;
begin
  select * into t from cobro.plan_tenant where tenant_id = p_tenant;
  if not found then return; end if;
  v_cuenta := t.plan = 'gratis' and t.estado_gratis in ('activa', 'prueba');
  begin
    update cobro.identificador_fiscal set gratis_activa = v_cuenta where tenant_id = p_tenant and gratis_activa is distinct from v_cuenta;
  exception when unique_violation then
    update cobro.identificador_fiscal set gratis_activa = false where tenant_id = p_tenant;
    update cobro.plan_tenant set estado_gratis = 'durmiente', durmiente_desde = now(), estado_desde = now(), motivo = 'identificador_duplicado'
     where tenant_id = p_tenant;
  end;
end
$$;

-- Registra el identificador fiscal de una empresa (lo pide el alta). Rechaza uno que ya tenga otra empresa Gratis activa.
create function plataforma.fijar_identificador_fiscal(p_tenant uuid, p_identificador text, p_pais text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_pais text;
  v_norm text;
begin
  perform plataforma.exigir_superadmin();
  if not exists (select 1 from core.tenant t where t.id = p_tenant) then
    raise exception 'La empresa no existe' using errcode = '22023';
  end if;
  v_pais := upper(coalesce(p_pais, (select t.pais from core.tenant t where t.id = p_tenant), 'ES'));
  v_norm := cobro.normalizar_identificador(v_pais, p_identificador);
  if exists (select 1 from cobro.identificador_fiscal f where f.pais = v_pais and f.normalizado = v_norm and f.gratis_activa and f.tenant_id <> p_tenant) then
    raise exception 'Ya hay una empresa en el plan Gratis con ese identificador fiscal. Cada identificador admite una sola empresa Gratis activa.'
      using errcode = '23505', detail = 'identificador_fiscal_repetido';
  end if;
  insert into cobro.identificador_fiscal (tenant_id, pais, normalizado, original)
  values (p_tenant, v_pais, v_norm, left(btrim(p_identificador), 40))
  on conflict (tenant_id) do update set pais = excluded.pais, normalizado = excluded.normalizado, original = excluded.original;
  perform cobro.marcar_unicidad(p_tenant);
  return jsonb_build_object('tenant_id', p_tenant, 'pais', v_pais, 'identificador', v_norm);
end
$$;

-- Alta de una empresa con identificador fiscal: la vía de la plataforma. Llama a plataforma.alta_cliente y fija el
-- identificador en la misma transacción.
create function api.plataforma_alta_empresa(p_nombre text, p_admin uuid, p_version_tos text, p_referencia text, p_identificador_fiscal text,
                                            p_modulos text[] default '{}', p_pais text default 'ES') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r jsonb;
begin
  perform plataforma.exigir_superadmin();
  r := plataforma.alta_cliente(p_nombre, p_admin, p_version_tos, p_referencia, p_modulos, p_pais);
  perform plataforma.fijar_identificador_fiscal((r ->> 'tenant_id')::uuid, p_identificador_fiscal, p_pais);
  return r || jsonb_build_object('identificador_fiscal', cobro.normalizar_identificador(p_pais, p_identificador_fiscal));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Aplicar un plan: ahora también deja el historial, el estado del plan Gratis y la marca de unicidad
-- ---------------------------------------------------------------------------------------------
create or replace function cobro.aplicar_plan(p_tenant uuid, p_plan text, p_complementos text[], p_ref text, p_fuente text,
                                              p_modalidad text, p_max_trabajadores int) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_prev cobro.plan_tenant%rowtype;
  v_deben text[];
  v_aplicados text[];
  v_nuevos text[] := '{}';
  v_encendidos text[] := '{}';
  v_apagados text[] := '{}';
  v_m text;
  v_r text;
  v_mercado text;
begin
  if not exists (select 1 from cobro.plan p where p.id = p_plan) then
    raise exception 'Plan no válido: %', coalesce(p_plan, 'nulo') using errcode = '22023';
  end if;
  perform ledger.bloquear_tenant(p_tenant);
  select * into v_prev from cobro.plan_tenant where tenant_id = p_tenant;
  v_deben := (select coalesce(array_agg(distinct m order by m), '{}')
                from unnest(cobro.modulos_plan(p_plan, 'encendido') || cobro.modulos_complementos(p_complementos)) m);
  v_aplicados := coalesce(v_prev.modulos_aplicados, '{}');
  foreach v_m in array v_deben loop
    v_r := cobro.fijar_modulo_por_cobro(p_tenant, v_m, true, p_ref);
    if v_r = 'activado' then
      v_encendidos := v_encendidos || v_m;
      v_nuevos := v_nuevos || v_m;
    elsif v_m = any (v_aplicados) then
      v_nuevos := v_nuevos || v_m;
    end if;
  end loop;
  foreach v_m in array v_aplicados loop
    if v_m <> all (v_deben) then
      perform cobro.fijar_modulo_por_cobro(p_tenant, v_m, false, p_ref);
      v_apagados := v_apagados || v_m;
    end if;
  end loop;
  v_mercado := coalesce(v_prev.mercado, (select cobro.mercado_de_pais(t.pais) from core.tenant t where t.id = p_tenant));
  insert into cobro.plan_tenant (tenant_id, plan, modalidad, mercado, trabajadores_max, fuente, modulos_aplicados)
  values (p_tenant, p_plan, p_modalidad, v_mercado, p_max_trabajadores, p_fuente, (select coalesce(array_agg(distinct m order by m), '{}') from unnest(v_nuevos) m))
  on conflict (tenant_id) do update set plan = excluded.plan, modalidad = excluded.modalidad,
    trabajadores_max = excluded.trabajadores_max, fuente = excluded.fuente, modulos_aplicados = excluded.modulos_aplicados,
    actualizado_en = now();
  if v_prev.tenant_id is null or v_prev.plan is distinct from p_plan then
    -- Cambiar de plan reinicia el estado del plan Gratis: quien baja a Gratis (o sube) está activo.
    update cobro.plan_tenant set estado_gratis = 'activa', estado_desde = now(), durmiente_desde = null, aviso_inactividad_en = null,
                                 prueba_hasta = null, motivo = null
     where tenant_id = p_tenant;
    insert into cobro.plan_historial (tenant_id, desde, hasta, fuente) values (p_tenant, v_prev.plan, p_plan, p_fuente);
    perform ledger.registrar_auditoria(p_tenant, null, 'cobro.plan', 'cobro.plan_tenant:' || p_tenant,
      case when v_prev.tenant_id is null then null else jsonb_build_object('plan', v_prev.plan, 'modalidad', v_prev.modalidad)::text end,
      jsonb_build_object('plan', p_plan, 'modalidad', p_modalidad, 'fuente', p_fuente, 'referencia', p_ref)::text);
  end if;
  perform cobro.marcar_unicidad(p_tenant);
  return jsonb_build_object('encendidos', to_jsonb(v_encendidos), 'apagados', to_jsonb(v_apagados));
end
$$;

-- Plan inicial de las altas nuevas: Gratis, con identificador fiscal obligatorio (si la política lo exige) y con el límite
-- global de empresas Gratis activas (lista de espera o prueba, según la política).
create or replace function cobro.asignar_plan_inicial(p_tenant uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  pol cobro.politica_gratis := cobro.politica();
  v_estado text := 'activa';
begin
  if exists (select 1 from cobro.plan_tenant where tenant_id = p_tenant) then return; end if;
  if pol.exigir_identificador_fiscal and not exists (select 1 from cobro.identificador_fiscal f where f.tenant_id = p_tenant) then
    raise exception 'El alta de una empresa exige su identificador fiscal (NIF, CIF u otro del país). Use api.plataforma_alta_empresa.'
      using errcode = '23514', detail = 'identificador_fiscal_obligatorio';
  end if;
  if cobro.gratis_activas() >= pol.limite_empresas then
    v_estado := case pol.modo_limite when 'prueba' then 'prueba' else 'lista_espera' end;
  end if;
  perform cobro.aplicar_plan(p_tenant, 'gratis', '{}', 'alta', 'gratis', null, null);
  if v_estado <> 'activa' then
    update cobro.plan_tenant
       set estado_gratis = v_estado, estado_desde = now(),
           prueba_hasta = case when v_estado = 'prueba' then now() + make_interval(days => pol.prueba_dias) end,
           motivo = 'limite_global'
     where tenant_id = p_tenant;
  end if;
  perform cobro.marcar_unicidad(p_tenant);
  perform ledger.registrar_auditoria(p_tenant, null, 'cobro.gratis_alta', 'cobro.plan_tenant:' || p_tenant, null,
    jsonb_build_object('estado', v_estado, 'limite', pol.limite_empresas)::text);
end
$$;

-- Los límites del plan Gratis tienen en cuenta la lista de espera: no admite altas hasta que haya sitio.
create or replace function cobro.limitar_trabajadores() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tope int;
  v_actuales int;
  v_plan cobro.plan%rowtype;
begin
  if new.estado <> 'activo' or (tg_op = 'UPDATE' and old.estado = 'activo' and old.tenant_id = new.tenant_id) then
    return new;
  end if;
  if exists (select 1 from cobro.plan_tenant t where t.tenant_id = new.tenant_id and t.plan = 'gratis' and t.estado_gratis = 'lista_espera') then
    raise exception 'Tu empresa está en la lista de espera del plan Gratis: no hay plazas libres ahora. Pasa a un plan de pago desde Facturación o espera a que se libere una plaza.'
      using errcode = 'P0001', detail = 'gratis_lista_espera', hint = 'Facturación: elija un plan de pago.';
  end if;
  v_tope := cobro.tope_trabajadores(new.tenant_id);
  if v_tope is null then return new; end if;
  perform 1 from cobro.plan_tenant where tenant_id = new.tenant_id for update;
  select count(*)::int into v_actuales from core.trabajador t
   where t.tenant_id = new.tenant_id and t.estado = 'activo' and t.id <> new.id;
  if v_actuales >= v_tope then
    select p.* into v_plan from cobro.plan p join cobro.plan_tenant t on t.plan = p.id where t.tenant_id = new.tenant_id;
    if v_plan.max_trabajadores is not null and v_tope = v_plan.max_trabajadores then
      raise exception 'El plan % admite hasta % trabajadores activos. Pase a un plan de pago desde Facturación para dar de alta a más.', v_plan.nombre, v_tope
        using errcode = 'P0001', detail = 'limite_plan_trabajadores', hint = 'Facturación: elija un plan de pago.';
    end if;
    raise exception 'El contrato prepagado cubre % trabajadores activos. Amplíe el contrato desde Facturación para dar de alta a más.', v_tope
      using errcode = 'P0001', detail = 'limite_contrato_trabajadores', hint = 'Facturación: amplíe el contrato.';
  end if;
  return new;
end
$$;

create or replace function cobro.limitar_centros() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_max int;
  v_nombre text;
begin
  if exists (select 1 from cobro.plan_tenant t where t.tenant_id = new.tenant_id and t.plan = 'gratis' and t.estado_gratis = 'lista_espera') then
    raise exception 'Tu empresa está en la lista de espera del plan Gratis: no hay plazas libres ahora. Pasa a un plan de pago desde Facturación o espera a que se libere una plaza.'
      using errcode = 'P0001', detail = 'gratis_lista_espera', hint = 'Facturación: elija un plan de pago.';
  end if;
  select p.max_centros, p.nombre into v_max, v_nombre
    from cobro.plan_tenant t join cobro.plan p on p.id = t.plan where t.tenant_id = new.tenant_id;
  if v_max is null then return new; end if;
  perform 1 from cobro.plan_tenant where tenant_id = new.tenant_id for update;
  if (select count(*) from core.sede s where s.tenant_id = new.tenant_id) >= v_max then
    raise exception 'El plan % admite % centro. Pase a un plan de pago desde Facturación para añadir más.', v_nombre, v_max
      using errcode = 'P0001', detail = 'limite_plan_centros', hint = 'Facturación: elija un plan de pago.';
  end if;
  return new;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Durmientes: evaluación diaria, avisos y reactivación
-- ---------------------------------------------------------------------------------------------
-- Pone la empresa en activa. Si otra empresa Gratis activa tiene su identificador fiscal, se queda durmiente.
create function cobro.reactivar(p_tenant uuid, p_motivo text default 'actividad') returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_estado text;
begin
  update cobro.plan_tenant
     set estado_gratis = 'activa', estado_desde = now(), durmiente_desde = null, aviso_inactividad_en = null, reactivada_en = now(), motivo = null
   where tenant_id = p_tenant and plan = 'gratis' and estado_gratis = 'durmiente';
  if not found then return false; end if;
  perform cobro.marcar_unicidad(p_tenant);
  select t.estado_gratis into v_estado from cobro.plan_tenant t where t.tenant_id = p_tenant;
  if v_estado = 'activa' then
    perform ledger.registrar_auditoria(p_tenant, null, 'cobro.gratis_reactivada', 'cobro.plan_tenant:' || p_tenant, null,
      jsonb_build_object('motivo', p_motivo)::text);
  end if;
  return v_estado = 'activa';
end
$$;

-- El administrador entra: la empresa durmiente se reactiva (Supabase actualiza last_sign_in_at al iniciar sesión).
create function cobro.tg_inicio_sesion() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid;
begin
  select r.tenant_id into v_tenant from core.rol_usuario r where r.user_id = new.id and r.rol = 'admin_tenant';
  if v_tenant is not null then perform cobro.reactivar(v_tenant, 'inicio_de_sesion'); end if;
  return null;
end
$$;
create trigger reactivar_gratis after update of last_sign_in_at on auth.users
  for each row when (new.last_sign_in_at is distinct from old.last_sign_in_at) execute function cobro.tg_inicio_sesion();

create function cobro.encolar_aviso_inactividad(p_tenant uuid, p_dias_restantes int) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a record;
  v_n int := 0;
begin
  for a in select r.user_id, u.email from core.rol_usuario r join auth.users u on u.id = r.user_id
            where r.tenant_id = p_tenant and r.rol = 'admin_tenant' and u.email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' loop
    insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
    values (p_tenant, a.user_id, a.email, 'Tu empresa pasará a estado durmiente',
            'Tu empresa lleva tiempo sin fichajes ni inicios de sesión del administrador. En ' || p_dias_restantes ||
            ' días pasará al estado durmiente del plan Gratis: tus datos y el registro de jornada se conservan, el acceso sigue disponible y se reactiva al entrar. Entra con tu cuenta de administrador para evitarlo.',
            'gratis_inactividad');
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;

-- Evaluación diaria del plan Gratis: duerme a las empresas inactivas (con aviso antes), reactiva a las que volvieron, resuelve
-- las pruebas caducadas y promociona la lista de espera cuando hay sitio. NUNCA toca el libro de fichajes ni borra datos.
create function cobro.evaluar_gratis(p_ahora timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  pol cobro.politica_gratis := cobro.politica();
  v_ahora timestamptz := coalesce(p_ahora, now());
  t cobro.plan_tenant%rowtype;
  v_act timestamptz;
  v_dias int;
  v_dormidas int := 0;
  v_avisadas int := 0;
  v_reactivadas int := 0;
  v_promovidas int := 0;
  v_pruebas int := 0;
  w record;
begin
  for t in select * from cobro.plan_tenant x where x.plan = 'gratis' order by x.tenant_id loop
    v_act := cobro.ultima_actividad(t.tenant_id);
    v_dias := floor(extract(epoch from (v_ahora - v_act)) / 86400)::int;
    if t.estado_gratis in ('activa', 'prueba') then
      if v_dias >= pol.dias_inactividad then
        update cobro.plan_tenant set estado_gratis = 'durmiente', durmiente_desde = v_ahora, estado_desde = v_ahora, motivo = 'inactividad'
         where tenant_id = t.tenant_id;
        perform cobro.marcar_unicidad(t.tenant_id);
        perform ledger.registrar_auditoria(t.tenant_id, null, 'cobro.gratis_durmiente', 'cobro.plan_tenant:' || t.tenant_id, null,
          jsonb_build_object('dias_sin_actividad', v_dias)::text);
        v_dormidas := v_dormidas + 1;
      elsif v_dias >= pol.dias_inactividad - pol.dias_aviso then
        if t.aviso_inactividad_en is null then
          perform cobro.encolar_aviso_inactividad(t.tenant_id, pol.dias_inactividad - v_dias);
          update cobro.plan_tenant set aviso_inactividad_en = v_ahora where tenant_id = t.tenant_id;
          v_avisadas := v_avisadas + 1;
        end if;
      elsif t.aviso_inactividad_en is not null then
        update cobro.plan_tenant set aviso_inactividad_en = null where tenant_id = t.tenant_id;
      end if;
      if t.estado_gratis = 'prueba' and t.prueba_hasta is not null and t.prueba_hasta < v_ahora then
        update cobro.plan_tenant
           set estado_gratis = case when cobro.gratis_activas() - 1 >= pol.limite_empresas then 'lista_espera' else 'activa' end,
               estado_desde = v_ahora, prueba_hasta = null
         where tenant_id = t.tenant_id and estado_gratis = 'prueba';
        perform cobro.marcar_unicidad(t.tenant_id);
        v_pruebas := v_pruebas + 1;
      end if;
    elsif t.estado_gratis = 'durmiente' and t.motivo is distinct from 'identificador_duplicado' and v_dias < pol.dias_inactividad then
      if cobro.reactivar(t.tenant_id, 'actividad') then v_reactivadas := v_reactivadas + 1; end if;
    end if;
  end loop;
  -- Lista de espera: entra la más antigua mientras haya sitio.
  for w in select x.tenant_id from cobro.plan_tenant x where x.plan = 'gratis' and x.estado_gratis = 'lista_espera' order by x.estado_desde, x.tenant_id loop
    exit when cobro.gratis_activas() >= pol.limite_empresas;
    update cobro.plan_tenant set estado_gratis = 'activa', estado_desde = v_ahora, motivo = null where tenant_id = w.tenant_id;
    perform cobro.marcar_unicidad(w.tenant_id);
    perform ledger.registrar_auditoria(w.tenant_id, null, 'cobro.gratis_promovida', 'cobro.plan_tenant:' || w.tenant_id, null, '{}');
    v_promovidas := v_promovidas + 1;
  end loop;
  return jsonb_build_object('durmientes_nuevas', v_dormidas, 'avisadas', v_avisadas, 'reactivadas', v_reactivadas,
                            'promovidas', v_promovidas, 'pruebas_resueltas', v_pruebas);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Los trabajos periódicos por empresa se saltan las durmientes
-- ---------------------------------------------------------------------------------------------
-- Cuerpos copiados de sus migraciones con una sola condición añadida: cobro.empresa_activa. Los trabajos de retención y
-- purga (fotos, chat, asistente) NO se saltan: reducen datos y no deben depender del estado del plan.
create or replace function ron.mantenimiento(p_dias int default 3) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t record;
  p ron.programacion;
  v_gen int := 0;
  v_eval int := 0;
begin
  for t in select m.tenant_id from core.modulo_tenant m where m.modulo = 'rondas' and m.activo and cobro.empresa_activa(m.tenant_id) loop
    for p in select * from ron.programacion x where x.tenant_id = t.tenant_id and x.activa loop
      v_gen := v_gen + ron.generar_programacion(p, current_date + p_dias);
    end loop;
    perform ron.evaluar(t.tenant_id, null);
    v_eval := v_eval + 1;
  end loop;
  return jsonb_build_object('generadas', v_gen, 'clientes', v_eval);
end $$;

create or replace function pausas.mantenimiento() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t record;
  n int := 0;
begin
  for t in select m.tenant_id from core.modulo_tenant m where m.modulo = 'pausas' and m.activo and cobro.empresa_activa(m.tenant_id) loop
    perform pausas.evaluar(t.tenant_id, null);
    n := n + 1;
  end loop;
  return jsonb_build_object('clientes', n);
end
$$;

create or replace function equipo.generar_series_todas() returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r equipo.serie;
  v_n int := 0;
begin
  for r in select * from equipo.serie x where x.activa and cobro.empresa_activa(x.tenant_id) loop
    v_n := v_n + equipo.generar_serie(r, current_date + 14);
  end loop;
  return v_n;
end $$;

-- Recordatorios de firma: solo de las empresas activas.
create or replace function nomina.ejecutar_tareas(p_ahora timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t record;
  v_enc int := 0;
  v_canc int := 0;
  v_docs int := 0;
  h jsonb;
begin
  for t in select distinct m.tenant_id from core.modulo_tenant m
            where m.modulo in ('firma_hojas', 'documentos_empleado') and m.activo and cobro.empresa_activa(m.tenant_id) loop
    h := nomina.procesar_recordatorios(p_ahora, t.tenant_id);
    v_enc := v_enc + coalesce((h ->> 'encolados')::int, 0);
    v_canc := v_canc + coalesce((h ->> 'cancelados')::int, 0);
    v_docs := v_docs + coalesce((nomina.procesar_recordatorios_documentos(p_ahora, t.tenant_id) ->> 'recordados')::int, 0);
  end loop;
  return jsonb_build_object('hojas', jsonb_build_object('encolados', v_enc, 'cancelados', v_canc), 'documentos', jsonb_build_object('recordados', v_docs));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- Webhook: permanencia por plan y modalidad
-- ---------------------------------------------------------------------------------------------
create or replace function cobro.aplicar_evento(p_evento jsonb) returns jsonb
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
                                      periodo_inicio, periodo_fin, cancelar_al_final, mercado, ultimo_evento_id, ultimo_evento_creado)
  values (v_tenant, v_sub ->> 'id', v_estado, v_plan, v_modalidad, 'suscripcion', v_trab, v_compl, v_item, v_perm, v_modulos,
          (select pt.modulos_aplicados from cobro.plan_tenant pt where pt.tenant_id = v_tenant),
          coalesce((v_sub ->> 'total_centimos')::integer, 0), coalesce(v_sub ->> 'moneda', 'eur'), v_ini, v_fin,
          coalesce((v_sub ->> 'cancelar_al_final')::boolean, false),
          coalesce((select pt.mercado from cobro.plan_tenant pt where pt.tenant_id = v_tenant), 'es_europa'), v_id, v_creado)
  on conflict (tenant_id) do update set
    stripe_subscription_id = excluded.stripe_subscription_id, estado = excluded.estado, plan = excluded.plan,
    modalidad = excluded.modalidad, origen = excluded.origen, trabajadores = excluded.trabajadores,
    complementos = excluded.complementos, asientos_item_id = excluded.asientos_item_id, permanencia_hasta = excluded.permanencia_hasta,
    modulos = excluded.modulos, modulos_aplicados = excluded.modulos_aplicados,
    total_mensual_centimos = excluded.total_mensual_centimos, moneda = excluded.moneda,
    periodo_inicio = excluded.periodo_inicio, periodo_fin = excluded.periodo_fin,
    cancelar_al_final = excluded.cancelar_al_final, mercado = excluded.mercado, ultimo_evento_id = excluded.ultimo_evento_id,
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
-- ---------------------------------------------------------------------------------------------
-- 8. Tamaño aproximado por empresa, coste estimado y alertas de plataforma
-- ---------------------------------------------------------------------------------------------
-- Estimación, no medida exacta: para cada tabla con tenant_id reparte su tamaño total entre las empresas según su número de
-- filas. Las fotos de fichaje (que viven en Storage) se suman aparte con sus bytes registrados.
create function cobro.medir_tamano(p_dia date default null) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_dia date := coalesce(p_dia, current_date);
  r record;
  c record;
  v_total_bytes bigint;
  v_total_filas bigint;
  v_n int;
begin
  create temporary table if not exists pg_temp.medida_tamano (tenant_id uuid, bytes numeric, filas bigint) on commit drop;
  truncate pg_temp.medida_tamano;
  for r in
    select n.nspname as esquema, k.relname as tabla, k.oid as oid, k.relkind as tipo
      from pg_class k join pg_namespace n on n.oid = k.relnamespace
     where k.relkind in ('r', 'p') and not k.relispartition
       and n.nspname not in ('cobro', 'pg_catalog', 'information_schema', 'auth', 'storage', 'cron', 'extensions', 'tests', 'pg_toast')
       and exists (select 1 from pg_attribute a where a.attrelid = k.oid and a.attname = 'tenant_id' and a.attnum > 0 and not a.attisdropped
                      and a.atttypid = 'uuid'::regtype)
  loop
    if r.tipo = 'p' then
      select coalesce(sum(pg_total_relation_size(x.relid)), 0) into v_total_bytes from pg_partition_tree(r.oid) x where x.isleaf;
    else
      v_total_bytes := pg_total_relation_size(r.oid);
    end if;
    execute format('select coalesce(sum(n), 0) from (select count(*) n from %I.%I group by tenant_id) q', r.esquema, r.tabla) into v_total_filas;
    continue when v_total_filas = 0;
    execute format('insert into pg_temp.medida_tamano select tenant_id, count(*) * %L::numeric / %L::numeric, count(*) from %I.%I group by tenant_id',
                   v_total_bytes, v_total_filas, r.esquema, r.tabla);
  end loop;
  insert into cobro.uso_tenant (tenant_id, dia, bytes_aprox, fotos_bytes, filas, trabajadores)
  select t.id, v_dia, round(coalesce(m.bytes, 0))::bigint,
         coalesce((select sum(f.bytes) from fich.foto f
                    where f.tenant_id = t.id and not exists (select 1 from fich.foto_borrada b where b.tenant_id = f.tenant_id and b.event_id = f.event_id)), 0)::bigint,
         coalesce(m.filas, 0), cobro.trabajadores_activos(t.id)
    from core.tenant t
    left join (select tenant_id, sum(bytes) bytes, sum(filas) filas from pg_temp.medida_tamano group by tenant_id) m on m.tenant_id = t.id
  on conflict (tenant_id, dia) do update set bytes_aprox = excluded.bytes_aprox, fotos_bytes = excluded.fotos_bytes,
    filas = excluded.filas, trabajadores = excluded.trabajadores;
  get diagnostics v_n = row_count;
  delete from cobro.uso_tenant where dia < v_dia - 400;
  return v_n;
end
$$;

-- Alertas para la plataforma: base de datos por encima del porcentaje de lo incluido y empresas Gratis por encima del porcentaje
-- del límite. Una sola abierta de cada tipo hasta que la plataforma la atienda.
create function cobro.evaluar_alertas() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  pol cobro.politica_gratis := cobro.politica();
  v_bytes bigint := pg_database_size(current_database());
  v_incl bigint := pol.db_incluida_mb::bigint * 1048576;
  v_pct numeric := round(100.0 * v_bytes / v_incl, 1);
  v_gratis int := cobro.gratis_activas();
  v_pct_g numeric := case when pol.limite_empresas = 0 then 100 else round(100.0 * v_gratis / pol.limite_empresas, 1) end;
  v_nuevas int := 0;
begin
  if v_pct >= pol.alerta_db_pct then
    insert into cobro.alerta_plataforma (tipo, detalle) values ('db_tamano', jsonb_build_object('bytes', v_bytes, 'incluidos', v_incl, 'pct', v_pct, 'umbral_pct', pol.alerta_db_pct))
    on conflict (tipo) where atendida_en is null do nothing;
    get diagnostics v_nuevas = row_count;
  end if;
  if v_pct_g >= pol.alerta_gratis_pct then
    insert into cobro.alerta_plataforma (tipo, detalle) values ('gratis_limite', jsonb_build_object('activas', v_gratis, 'limite', pol.limite_empresas, 'pct', v_pct_g, 'umbral_pct', pol.alerta_gratis_pct))
    on conflict (tipo) where atendida_en is null do nothing;
    get diagnostics v_nuevas = row_count;
  end if;
  return jsonb_build_object('db_pct', v_pct, 'gratis_pct', v_pct_g);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 9. Cupo de preguntas al asistente en Gratis
-- ---------------------------------------------------------------------------------------------
-- Preguntas respondidas este mes (calendario de Madrid) frente al cupo: preguntas por trabajador y mes del plan Gratis.
create function cobro.cupo_asistente(p_tenant uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  pol cobro.politica_gratis := cobro.politica();
  v_gratis boolean;
  v_limite int;
  v_usadas int;
  v_desde timestamptz := (date_trunc('month', now() at time zone 'Europe/Madrid')) at time zone 'Europe/Madrid';
begin
  select (t.plan = 'gratis') into v_gratis from cobro.plan_tenant t where t.tenant_id = p_tenant;
  if not coalesce(v_gratis, false) then
    return jsonb_build_object('ok', true, 'aplica', false);
  end if;
  v_limite := pol.preguntas_ia_trabajador_mes * greatest(1, cobro.trabajadores_activos(p_tenant));
  select count(*)::int into v_usadas from asistente.registro r
   where r.tenant_id = p_tenant and r.estado = 'respondida' and r.creado_en >= v_desde;
  return jsonb_build_object('ok', v_usadas < v_limite, 'aplica', true, 'usadas', v_usadas, 'limite', v_limite,
    'por_trabajador', pol.preguntas_ia_trabajador_mes,
    'mensaje', case when v_usadas < v_limite then null else
      'Tu empresa ha usado las ' || v_limite || ' preguntas al asistente que incluye el plan Gratis este mes (' || pol.preguntas_ia_trabajador_mes ||
      ' por trabajador). Pasa a un plan de pago desde Facturación para preguntar sin este límite.' end);
end
$$;

create function api.asistente_cupo(p_tenant uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select cobro.cupo_asistente(p_tenant) $$;

-- ---------------------------------------------------------------------------------------------
-- 10. Panel y política para el superadministrador de plataforma
-- ---------------------------------------------------------------------------------------------
create function api.plataforma_gratis_panel() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  pol cobro.politica_gratis := cobro.politica();
  v_bytes bigint := pg_database_size(current_database());
  v_incl bigint := pol.db_incluida_mb::bigint * 1048576;
  v_dia date := (select max(u.dia) from cobro.uso_tenant u);
begin
  perform plataforma.exigir_superadmin();
  return jsonb_build_object(
    'politica', to_jsonb(pol) - 'id',
    'resumen', jsonb_build_object(
      'activas', (select count(*) from cobro.plan_tenant t where t.plan = 'gratis' and t.estado_gratis = 'activa'),
      'prueba', (select count(*) from cobro.plan_tenant t where t.plan = 'gratis' and t.estado_gratis = 'prueba'),
      'durmientes', (select count(*) from cobro.plan_tenant t where t.plan = 'gratis' and t.estado_gratis = 'durmiente'),
      'lista_espera', (select count(*) from cobro.plan_tenant t where t.plan = 'gratis' and t.estado_gratis = 'lista_espera'),
      'de_pago', (select count(*) from cobro.plan_tenant t where t.plan <> 'gratis'),
      'limite', pol.limite_empresas),
    'conversion', coalesce((select jsonb_agg(x order by x.mes) from (
        select to_char(date_trunc('month', h.cuando), 'YYYY-MM') as mes,
               count(*) filter (where h.desde is null and h.hasta = 'gratis') as altas_gratis,
               count(*) filter (where h.desde = 'gratis' and h.hasta <> 'gratis') as convertidas
          from cobro.plan_historial h group by 1) x), '[]'::jsonb),
    'base', jsonb_build_object('bytes', v_bytes, 'incluidos', v_incl, 'pct', round(100.0 * v_bytes / v_incl, 1), 'medido_el', v_dia),
    'empresas', coalesce((select jsonb_agg(e order by e.bytes_aprox desc) from (
        select t.id as tenant_id, t.nombre, p.plan, p.estado_gratis, p.motivo, p.estado_desde,
               cobro.ultima_actividad(t.id) as ultima_actividad,
               coalesce(u.trabajadores, cobro.trabajadores_activos(t.id)) as trabajadores,
               coalesce(u.bytes_aprox, 0) as bytes_aprox, coalesce(u.fotos_bytes, 0) as fotos_bytes,
               round((coalesce(u.bytes_aprox, 0) / 1073741824.0) * pol.coste_db_gb_mes_eur
                     + (coalesce(u.fotos_bytes, 0) / 1073741824.0) * pol.coste_almacen_gb_mes_eur, 4) as coste_estimado_eur_mes
          from cobro.plan_tenant p join core.tenant t on t.id = p.tenant_id
          left join cobro.uso_tenant u on u.tenant_id = t.id and u.dia = v_dia
         where p.plan = 'gratis' order by coalesce(u.bytes_aprox, 0) desc limit 300) e), '[]'::jsonb),
    'alertas', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'creada_en', a.creada_en, 'detalle', a.detalle) order by a.creada_en desc)
                           from cobro.alerta_plataforma a where a.atendida_en is null), '[]'::jsonb));
end
$$;

create function api.plataforma_gratis_politica_guardar(p jsonb) returns jsonb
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
    actualizado_por = v_user, actualizado_en = now();
  return to_jsonb(cobro.politica()) - 'id';
end
$$;

create function api.plataforma_alerta_atender(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := plataforma.exigir_superadmin();
begin
  update cobro.alerta_plataforma set atendida_en = now(), atendida_por = v_user where id = p_id and atendida_en is null;
  return found;
end
$$;

-- Tareas diarias del plan Gratis.
create function cobro.tareas_gratis() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r jsonb;
begin
  r := cobro.evaluar_gratis();
  perform cobro.medir_tamano();
  return r || jsonb_build_object('alertas', cobro.evaluar_alertas());
end
$$;

create or replace function cobro.programar_tareas() returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if to_regnamespace('cron') is null then
    return 'sin_pg_cron';
  end if;
  execute $c$select cron.schedule('cobro-purga-fotos-plan', '47 3 * * *', 'select cobro.purgar_fotos_por_plan()')$c$;
  execute $c$select cron.schedule('cobro-caducar-prepagos', '12 4 * * *', 'select cobro.caducar_prepagos()')$c$;
  execute $c$select cron.schedule('cobro-tareas-gratis', '27 2 * * *', 'select cobro.tareas_gratis()')$c$;
  return 'programadas';
end
$$;
select cobro.programar_tareas();

-- ---------------------------------------------------------------------------------------------
-- 11. Lo que ve la función de borde y la pantalla de facturación
-- ---------------------------------------------------------------------------------------------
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
               s.periodo_inicio, s.periodo_fin, s.cancelar_al_final, s.permanencia_hasta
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

-- ---------------------------------------------------------------------------------------------
-- 12. RLS y permisos de lo nuevo
-- ---------------------------------------------------------------------------------------------
revoke all on cobro.politica_gratis, cobro.identificador_fiscal, cobro.plan_historial, cobro.uso_tenant, cobro.alerta_plataforma
  from public, anon, authenticated, service_role;
grant select on cobro.identificador_fiscal, cobro.plan_historial, cobro.uso_tenant to authenticated;
alter table cobro.politica_gratis enable row level security;     -- solo la leen las funciones de plataforma
alter table cobro.alerta_plataforma enable row level security;   -- ídem: nunca visible a una empresa
alter table cobro.identificador_fiscal enable row level security;
alter table cobro.plan_historial enable row level security;
alter table cobro.uso_tenant enable row level security;
create policy identificador_fiscal_leer on cobro.identificador_fiscal for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy plan_historial_leer on cobro.plan_historial for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy uso_tenant_leer on cobro.uso_tenant for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');

revoke all on all functions in schema cobro from public, anon, authenticated, service_role, kanten_cobro;
grant execute on function cobro.borde_contexto(uuid), cobro.borde_contexto_tenant(uuid), cobro.borde_asegurar_cliente(uuid, text),
  cobro.borde_registrar_sesion(uuid, uuid, text, text, text, integer, text, text[], text, integer, integer, text),
  cobro.borde_estado(uuid), cobro.borde_pendientes(integer), cobro.borde_asientos_hechos(uuid, boolean, text), cobro.aplicar_evento(jsonb)
  to kanten_cobro;
revoke all on function plataforma.fijar_identificador_fiscal(uuid, text, text) from public, anon, authenticated, service_role;
-- Sin permiso para authenticated: solo la llama la función de api, que ya comprobó al superadministrador.
revoke all on function api.plataforma_alta_empresa(text, uuid, text, text, text, text[], text), api.plataforma_gratis_panel(),
  api.plataforma_gratis_politica_guardar(jsonb), api.plataforma_alerta_atender(uuid), api.asistente_cupo(uuid)
  from public, anon, authenticated, service_role;
grant execute on function api.plataforma_alta_empresa(text, uuid, text, text, text, text[], text), api.plataforma_gratis_panel(),
  api.plataforma_gratis_politica_guardar(jsonb), api.plataforma_alerta_atender(uuid) to authenticated;
grant execute on function api.asistente_cupo(uuid) to service_role;
