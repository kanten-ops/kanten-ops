-- Alta pública autoservicio y primer día guiado (D-093: cualquiera puede contratar).
--
-- Hasta ahora una cuenta nueva exigía a un superadministrador (plataforma.alta_cliente). Esta migración
-- añade el camino sin intervención: la persona crea su cuenta en Supabase Auth, confirma su correo y la
-- función de borde «alta-publica» (con la clave de servicio) llama a api.alta_publica_crear, que crea la
-- empresa, a su primer administrador, la aceptación de las condiciones y el plan Gratis en una sola
-- transacción.
--
-- Reglas que impone:
--  1. Nada de negocio se crea antes de verificar el correo: la función exige auth.users.email_confirmed_at
--     (el borde lo comprueba además contra el token) y que la cuenta no tenga ya un rol.
--  2. Ningún cliente fija su tenant_id: lo genera la base. La función solo la ejecuta service_role.
--  3. Abuso: tope de fallos por origen (15 minutos), de altas por origen (24 horas) y de altas globales
--     por hora, más un interruptor general. El plan Gratis ya trae sus propias protecciones (un
--     identificador fiscal por empresa Gratis activa y un límite global de empresas con lista de espera).
--  4. El administrador nace con rol admin_tenant, que exige segundo factor: el primer acceso lo pide
--     (la sesión sin aal2 no recibe el rol operativo y la pantalla de acceso le hace configurarlo).
--  5. Una cuenta da de alta una sola empresa por esta vía; repetir la llamada devuelve la ya creada.
--  6. Todo queda en la auditoría de la empresa (que aquí no es de «plataforma»: la anota la propia cuenta).
--
-- El primer día guiado (api.primeros_pasos) calcula en la base qué pasos se hicieron; nunca se lo cree al
-- navegador.

-- ---------------------------------------------------------------------------------------------
-- 1. El limitador de intentos admite el alta pública
-- ---------------------------------------------------------------------------------------------
do $$
declare
  v_nombre text;
begin
  select c.conname into v_nombre from pg_constraint c
   where c.conrelid = 'altas.intento'::regclass and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%invitacion%';
  execute format('alter table altas.intento drop constraint %I', v_nombre);
  alter table altas.intento add constraint intento_tipo_check check (tipo in ('invitacion', 'recuperacion', 'alta_publica'));
end $$;

-- ---------------------------------------------------------------------------------------------
-- 2. Política del alta pública (una sola fila editable por la plataforma)
-- ---------------------------------------------------------------------------------------------
create table altas.politica_alta_publica (
  id boolean primary key default true check (id),
  activa boolean not null default true,
  -- Fallos por origen en 15 minutos antes de esperar.
  max_fallos_15min int not null default 10 check (max_fallos_15min between 1 and 1000),
  -- Empresas creadas por origen en 24 horas.
  max_altas_origen_dia int not null default 5 check (max_altas_origen_dia between 1 and 1000),
  -- Empresas creadas en toda la plataforma en una hora (freno contra una campaña de altas automáticas).
  max_altas_hora int not null default 60 check (max_altas_hora between 1 and 100000),
  actualizado_por uuid,
  actualizado_en timestamptz not null default now()
);
insert into altas.politica_alta_publica default values;

-- ---------------------------------------------------------------------------------------------
-- 3. Registro de altas públicas y estado del primer día (de solo inserción el primero)
-- ---------------------------------------------------------------------------------------------
create table altas.alta_publica (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  user_id uuid not null unique,
  tipo_cuenta text not null check (tipo_cuenta in ('autonomo', 'equipo', 'empresa')),
  tos_version text not null check (length(btrim(tos_version)) > 0),
  -- SHA-256 del origen (IP) para poder contar; nunca el origen en claro.
  origen bytea not null,
  creada_en timestamptz not null default now()
);
create index on altas.alta_publica (origen, creada_en);
create trigger solo_insercion_fila before update or delete on altas.alta_publica
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on altas.alta_publica
  for each statement execute function ledger.rechazar_modificacion();

create table altas.primer_dia (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  cerrado_en timestamptz not null default now(),
  cerrado_por uuid not null
);

revoke all on altas.politica_alta_publica, altas.alta_publica, altas.primer_dia from public, anon, authenticated, service_role;
grant select on altas.alta_publica to authenticated;
alter table altas.politica_alta_publica enable row level security;
alter table altas.alta_publica enable row level security;
alter table altas.primer_dia enable row level security;
-- El administrador con segundo factor lee el registro de su propia alta; la política y el estado del primer día
-- solo las tocan las funciones de abajo (RLS sin política).
create policy alta_publica_leer on altas.alta_publica for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- ---------------------------------------------------------------------------------------------
-- 4. Identificador fiscal: la parte interna se separa de la comprobación de plataforma
-- ---------------------------------------------------------------------------------------------
create function cobro.registrar_identificador(p_tenant uuid, p_identificador text, p_pais text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_pais text;
  v_norm text;
begin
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
revoke all on function cobro.registrar_identificador(uuid, text, text) from public, anon, authenticated, service_role;

create or replace function plataforma.fijar_identificador_fiscal(p_tenant uuid, p_identificador text, p_pais text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform plataforma.exigir_superadmin();
  return cobro.registrar_identificador(p_tenant, p_identificador, p_pais);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Creación de la empresa (interna) y su puerta de entrada para la función de borde
-- ---------------------------------------------------------------------------------------------

-- Crea la empresa, a su administrador, las condiciones de servicio, el identificador fiscal y el plan Gratis. No comprueba
-- límites ni correo: eso lo hace api.alta_publica_crear. Falla con el error de la base si algo no cuadra.
create function altas.crear_empresa_autoservicio(p_user uuid, p_nombre text, p_tipo text, p_identificador text, p_pais text,
                                                 p_version_tos text, p_origen bytea) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_nombre text := plataforma.texto_limpio(p_nombre, 2, 200, 'Nombre de la empresa');
  v_tos text := plataforma.texto_limpio(p_version_tos, 1, 50, 'Versión de las condiciones de servicio');
  v_tenant uuid;
begin
  if p_pais is null or p_pais !~ '^[A-Z]{2}$' then
    raise exception 'País no válido' using errcode = '22023';
  end if;
  if p_tipo is null or p_tipo not in ('autonomo', 'equipo', 'empresa') then
    raise exception 'Tipo de cuenta no válido' using errcode = '22023';
  end if;
  insert into core.tenant (nombre, pais) values (v_nombre, p_pais) returning id into v_tenant;
  -- El identificador fiscal va antes que el alta: el plan inicial lo exige y se asigna al insertar el alta o al cerrar la transacción.
  perform cobro.registrar_identificador(v_tenant, p_identificador, p_pais);
  -- La referencia de alta es la propia cuenta: una cuenta da de alta una sola empresa y dos llamadas a la vez no crean dos.
  insert into plataforma.alta (tenant_id, referencia) values (v_tenant, 'autoservicio:' || p_user);
  insert into altas.alta_publica (tenant_id, user_id, tipo_cuenta, tos_version, origen) values (v_tenant, p_user, p_tipo, v_tos, p_origen);
  perform ledger.registrar_auditoria(v_tenant, ledger.seudonimo_autor(v_tenant, p_user), 'altas.alta_publica', 'core.tenant:' || v_tenant, null,
    jsonb_build_object('nombre', v_nombre, 'pais', p_pais, 'tipo_cuenta', p_tipo, 'admin', ledger.seudonimo_autor(v_tenant, p_user),
                       'tos_version', v_tos, 'tos_anotada_por', 'el propio administrador', 'via', 'autoservicio')::text);
  insert into core.rol_usuario (user_id, tenant_id, rol) values (p_user, v_tenant, 'admin_tenant');
  insert into core.aceptacion_tos (tenant_id, version, aceptada_por) values (v_tenant, v_tos, p_user);
  -- El plan Gratis se asigna ya (es idempotente: el disparador diferido del alta, al cerrar la transacción, no encuentra nada que hacer).
  perform cobro.asignar_plan_inicial(v_tenant);
  return v_tenant;
end
$$;

create function api.alta_publica_crear(p_user uuid, p_nombre text, p_tipo text, p_identificador text, p_pais text,
                                       p_version_tos text, p_origen text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  pol altas.politica_alta_publica;
  v_o bytea := extensions.digest(convert_to(coalesce(nullif(btrim(p_origen), ''), 'desconocido'), 'UTF8'), 'sha256');
  v_tenant uuid;
  v_estado text;
  v_empresa text;
  v_previo uuid;
  v_codigo text;
  v_motivo text;
begin
  perform altas.exigir_servicio();
  select * into pol from altas.politica_alta_publica;
  if not pol.activa then
    return jsonb_build_object('ok', false, 'motivo', 'alta_cerrada');
  end if;
  delete from altas.intento where tipo = 'alta_publica' and creado_en < now() - interval '2 days';

  -- Una cuenta que ya dio de alta su empresa por esta vía recibe lo mismo, sin crear nada (el reintento de un cliente que perdió la respuesta).
  select a.tenant_id into v_previo from altas.alta_publica a where a.user_id = p_user;
  if v_previo is not null then
    select t.nombre into v_empresa from core.tenant t where t.id = v_previo;
    return jsonb_build_object('ok', true, 'ya_creada', true, 'empresa', v_empresa,
                              'plan', 'gratis', 'estado_gratis', (select x.estado_gratis from cobro.plan_tenant x where x.tenant_id = v_previo));
  end if;

  -- Límites de abuso.
  if (select count(*) from altas.intento i where i.origen = v_o and i.tipo = 'alta_publica' and not i.ok and i.creado_en > now() - interval '15 minutes') >= pol.max_fallos_15min then
    return jsonb_build_object('ok', false, 'motivo', 'demasiados_intentos');
  end if;
  if (select count(*) from altas.intento i where i.origen = v_o and i.tipo = 'alta_publica' and i.ok and i.creado_en > now() - interval '24 hours') >= pol.max_altas_origen_dia then
    return jsonb_build_object('ok', false, 'motivo', 'demasiadas_altas');
  end if;
  if (select count(*) from altas.alta_publica a where a.creada_en > now() - interval '1 hour') >= pol.max_altas_hora then
    return jsonb_build_object('ok', false, 'motivo', 'servicio_saturado');
  end if;

  -- La cuenta tiene que existir, con el correo confirmado y sin rol: nada se crea antes de verificar el correo.
  if p_user is null or not exists (select 1 from auth.users u where u.id = p_user) then
    insert into altas.intento (origen, tipo, ok) values (v_o, 'alta_publica', false);
    return jsonb_build_object('ok', false, 'motivo', 'cuenta_inexistente');
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user and u.email_confirmed_at is not null) then
    insert into altas.intento (origen, tipo, ok) values (v_o, 'alta_publica', false);
    return jsonb_build_object('ok', false, 'motivo', 'correo_sin_verificar');
  end if;
  if exists (select 1 from core.rol_usuario r where r.user_id = p_user) then
    insert into altas.intento (origen, tipo, ok) values (v_o, 'alta_publica', false);
    return jsonb_build_object('ok', false, 'motivo', 'cuenta_con_rol');
  end if;

  begin
    -- Dentro de este bloque, un fallo de cualquier paso (incluido el plan inicial) deshace la empresa entera.
    v_tenant := altas.crear_empresa_autoservicio(p_user, p_nombre, p_tipo, p_identificador, upper(coalesce(p_pais, '')), p_version_tos, v_o);
  exception
    when unique_violation then
      get stacked diagnostics v_codigo = pg_exception_detail;
      v_motivo := case
        when v_codigo = 'identificador_fiscal_repetido' or sqlerrm like '%identificador fiscal%' then 'identificador_repetido'
        else 'cuenta_con_rol' end;
      -- Dos peticiones a la vez de la misma cuenta: la perdedora recibe la empresa de la ganadora.
      select a.tenant_id into v_previo from altas.alta_publica a where a.user_id = p_user;
      if v_previo is not null then
        select t.nombre into v_empresa from core.tenant t where t.id = v_previo;
        return jsonb_build_object('ok', true, 'ya_creada', true, 'empresa', v_empresa, 'plan', 'gratis');
      end if;
      insert into altas.intento (origen, tipo, ok) values (v_o, 'alta_publica', false);
      return jsonb_build_object('ok', false, 'motivo', v_motivo);
    when check_violation then
      get stacked diagnostics v_codigo = pg_exception_detail;
      insert into altas.intento (origen, tipo, ok) values (v_o, 'alta_publica', false);
      return jsonb_build_object('ok', false, 'motivo', case when v_codigo = 'identificador_fiscal_obligatorio' then 'identificador_obligatorio' else 'datos_no_validos' end);
    when invalid_parameter_value then
      insert into altas.intento (origen, tipo, ok) values (v_o, 'alta_publica', false);
      return jsonb_build_object('ok', false, 'motivo',
        case when sqlerrm like 'Identificador fiscal%' then 'identificador_no_valido'
             when sqlerrm like 'Nombre%' then 'nombre_no_valido'
             when sqlerrm like 'País%' then 'pais_no_valido'
             else 'datos_no_validos' end);
  end;

  insert into altas.intento (origen, tipo, ok) values (v_o, 'alta_publica', true);
  select t.nombre into v_empresa from core.tenant t where t.id = v_tenant;
  select x.estado_gratis into v_estado from cobro.plan_tenant x where x.tenant_id = v_tenant;
  return jsonb_build_object('ok', true, 'ya_creada', false, 'empresa', v_empresa, 'plan', 'gratis', 'estado_gratis', v_estado);
end
$$;

-- La plataforma puede cerrar o abrir el alta pública y ajustar sus topes (superadministrador con segundo factor).
create function api.plataforma_alta_publica_politica(p jsonb default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  r altas.politica_alta_publica;
begin
  if p is not null then
    update altas.politica_alta_publica
       set activa = coalesce((p ->> 'activa')::boolean, activa),
           max_fallos_15min = coalesce((p ->> 'max_fallos_15min')::int, max_fallos_15min),
           max_altas_origen_dia = coalesce((p ->> 'max_altas_origen_dia')::int, max_altas_origen_dia),
           max_altas_hora = coalesce((p ->> 'max_altas_hora')::int, max_altas_hora),
           actualizado_por = v_actor, actualizado_en = now()
     where id;
  end if;
  select * into r from altas.politica_alta_publica;
  return jsonb_build_object('activa', r.activa, 'max_fallos_15min', r.max_fallos_15min,
                            'max_altas_origen_dia', r.max_altas_origen_dia, 'max_altas_hora', r.max_altas_hora);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Primer día guiado
-- ---------------------------------------------------------------------------------------------
-- Qué pasos del primer día están hechos, calculado en la base. Solo el administrador de la empresa (con o sin segundo factor: el
-- primer paso es precisamente configurarlo, y esta lectura no cambia nada).
create function api.primeros_pasos() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_sedes int;
  v_personas int;
  v_invitadas int;
  v_con_cuenta int;
  v_fichajes boolean;
  v_plan text;
begin
  if s.rol is distinct from 'admin_tenant' then
    raise exception 'Solo el administrador de la empresa' using errcode = '42501';
  end if;
  select count(*) into v_sedes from core.sede x where x.tenant_id = s.tenant;
  select count(*) into v_personas from core.trabajador t where t.tenant_id = s.tenant and t.estado <> 'baja';
  select count(*) into v_invitadas from altas.invitacion i where i.tenant_id = s.tenant and i.revocada_en is null;
  select count(*) into v_con_cuenta from core.trabajador t where t.tenant_id = s.tenant and t.estado <> 'baja' and t.user_id is not null and t.user_id <> s.usuario;
  select exists (select 1 from ledger.evento e where e.tenant_id = s.tenant) into v_fichajes;
  select p.plan into v_plan from cobro.plan_tenant p where p.tenant_id = s.tenant;
  return jsonb_build_object(
    'empresa', (select t.nombre from core.tenant t where t.id = s.tenant),
    'plan', coalesce(v_plan, 'gratis'),
    'cerrado', exists (select 1 from altas.primer_dia d where d.tenant_id = s.tenant),
    'pasos', jsonb_build_array(
      jsonb_build_object('id', 'segundo_factor', 'hecho', s.mfa),
      jsonb_build_object('id', 'sede', 'hecho', v_sedes > 0, 'cantidad', v_sedes),
      jsonb_build_object('id', 'personas', 'hecho', v_personas > 0, 'cantidad', v_personas),
      jsonb_build_object('id', 'invitar', 'hecho', v_invitadas > 0 or v_con_cuenta > 0, 'cantidad', v_invitadas, 'con_cuenta', v_con_cuenta),
      jsonb_build_object('id', 'fichar', 'hecho', v_fichajes)));
end
$$;

create function api.primeros_pasos_cerrar() returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_n int;
begin
  perform l1.exigir_admin_mfa(s);
  insert into altas.primer_dia (tenant_id, cerrado_por) values (s.tenant, s.usuario) on conflict (tenant_id) do nothing;
  get diagnostics v_n = row_count;
  if v_n > 0 then
    perform ledger.registrar_auditoria(s.tenant, s.actor, 'altas.primer_dia_cerrado', 'core.tenant:' || s.tenant, null, '{}');
  end if;
  return v_n > 0;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Permisos
-- ---------------------------------------------------------------------------------------------
revoke all on function altas.crear_empresa_autoservicio(uuid, text, text, text, text, text, bytea) from public, anon, authenticated, service_role;
revoke all on function api.alta_publica_crear(uuid, text, text, text, text, text, text),
  api.plataforma_alta_publica_politica(jsonb), api.primeros_pasos(), api.primeros_pasos_cerrar()
  from public, anon, authenticated, service_role;
grant execute on function api.alta_publica_crear(uuid, text, text, text, text, text, text) to service_role;
grant execute on function api.plataforma_alta_publica_politica(jsonb), api.primeros_pasos(), api.primeros_pasos_cerrar() to authenticated;
