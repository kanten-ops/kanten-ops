-- Cuatro huecos del servidor que la interfaz del grupo y del soporte ya necesitaba (D-104).
-- Diseño en docs/diseno/NIVEL_DE_GRUPO.md. No cambia ninguna política de tablas de negocio ni el hook de acceso.
--
--  1. Una cuenta sin rol de empresa cuya única relación con el grupo es una invitación de administrador pendiente recibía 42501 en
--     api.grupo_perfil y no podía entrar a aceptarla. Ahora el perfil le contesta (con la invitación vigente y sin ninguna organización
--     ni dato de empresa), la invitación muestra qué datos verá el grupo y la versión del texto de consentimiento, y aceptarla exige esa
--     versión (grupo-v1). El consentimiento queda en la invitación y en la auditoría encadenada del grupo.
--  2. api.soporte_sesiones_empresa: las sesiones de soporte de la propia empresa (abiertas y cerradas, con el agente, el motivo, el ticket
--     y la caducidad), solo para el administrador de la empresa con segundo factor, con paginación. La interfaz deja de recordarlas en el
--     navegador.
--  3. api.grupo_cancelar_invitacion_administrador: el administrador del grupo cancela una invitación de administrador pendiente. La
--     invitación pasa a «cancelada» y queda anotada en la auditoría encadenada del grupo. grupo.administradores devuelve ahora el
--     identificador de la invitación para poder cancelarla.
--  4. api.soporte_agentes: los agentes de soporte de plataforma elegibles (nombre visible e identificador, nada más) para que el
--     administrador de la empresa elija en lugar de escribir un identificador. El agente se registra con api.plataforma_agente_registrar:
--     las altas y los cambios se guardan en una tabla de solo inserción (el rastro) y el agente vigente es la última fila de cada cuenta.
--     Seguir siendo superadministrador se confirma contra la tabla de roles en cada lectura.
--
-- Toda tabla nueva lleva RLS y política. Todo UPDATE y DELETE de las funciones lleva WHERE (pg-safeupdate).

-- ---------------------------------------------------------------------------------------------
-- 1. Invitación de administrador: perfil de la cuenta invitada, consentimiento y estado «cancelada»
-- ---------------------------------------------------------------------------------------------
alter table grupo.invitacion_admin drop constraint invitacion_admin_estado_check;
alter table grupo.invitacion_admin add constraint invitacion_admin_estado_check
  check (estado in ('pendiente', 'aceptada', 'rechazada', 'caducada', 'cancelada'));
alter table grupo.invitacion_admin add column consentimiento text, add column cancelada_por uuid;
alter table grupo.invitacion_admin add constraint invitacion_admin_consentimiento check (estado <> 'aceptada' or consentimiento is not null) not valid;
alter table grupo.invitacion_admin add constraint invitacion_admin_cancelada check ((estado = 'cancelada') = (cancelada_por is not null));

alter table grupo.auditoria drop constraint auditoria_accion_check;
alter table grupo.auditoria add constraint auditoria_accion_check
  check (accion in ('crear_organizacion', 'invitar_empresa', 'cancelar_invitacion', 'aceptar_invitacion', 'rechazar_invitacion',
                    'salir_del_grupo', 'baja_por_grupo', 'invitar_administrador', 'rechazar_administrador', 'anadir_administrador',
                    'retirar_administrador', 'consulta_agregada', 'cancelar_invitacion_administrador'));

-- Perfil de una cuenta de grupo, también la que solo tiene una invitación de administrador pendiente. No da ningún acceso: solo dice quién
-- es y, con segundo factor, la organización que administra o cuántas invitaciones vigentes tiene. Una cuenta que ni administra ni tiene
-- una invitación vigente recibe 42501, igual que antes.
create or replace function grupo.perfil() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_org uuid;
  v_nombre text;
  v_mfa boolean;
  v_pendientes int := 0;
begin
  if v_user is null or app.claims() = '{}'::jsonb or app.es_superadmin(v_user) then
    raise exception 'Solo un administrador de grupo' using errcode = '42501';
  end if;
  select a.organizacion_id into v_org from grupo.administrador a where a.user_id = v_user;
  select count(*)::int into v_pendientes from grupo.invitacion_admin i where i.user_id = v_user and i.estado = 'pendiente' and i.caduca_en > now();
  if v_org is null and v_pendientes = 0 then
    raise exception 'Solo un administrador de grupo' using errcode = '42501';
  end if;
  v_mfa := app.tiene_mfa();
  if v_mfa and v_org is not null then
    select o.nombre into v_nombre from grupo.organizacion o where o.id = v_org;
  end if;
  return jsonb_build_object(
    'usuario', v_user, 'rol', 'admin_grupo', 'mfa', v_mfa,
    'tenant', jsonb_build_object('id', null, 'nombre', coalesce(v_nombre, 'Grupo')),
    'organizacion', case when v_mfa and v_org is not null then jsonb_build_object('id', v_org, 'nombre', v_nombre) end,
    'es_administrador', v_org is not null,
    'invitaciones_pendientes', case when v_mfa then v_pendientes else 0 end,
    'tiene_empresa', exists (select 1 from core.rol_usuario r where r.user_id = v_user),
    'sedes', '[]'::jsonb, 'trabajadores', '[]'::jsonb, 'modulos', '[]'::jsonb);
end
$$;

-- La invitación enseña lo que el grupo verá y la versión del texto que hay que aceptar. Ningún dato de ninguna empresa: ni siquiera el
-- nombre de la empresa fundadora, solo el de la organización que invita.
drop function api.grupo_invitaciones_administrador();
drop function api.grupo_aceptar_administrador(uuid);
drop function grupo.invitaciones_administrador();
drop function grupo.aceptar_administrador(uuid);
drop type grupo.invitacion_admin_recibida;
create type grupo.invitacion_admin_recibida as (
  invitacion_id uuid, organizacion text, invitada_en timestamptz, caduca_en timestamptz, datos_compartidos text[], consentimiento_version text);

create function grupo.invitaciones_administrador() returns setof grupo.invitacion_admin_recibida
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if auth.uid() is null or not app.tiene_mfa() or app.es_superadmin(auth.uid()) then
    raise exception 'Se necesita una cuenta con segundo factor' using errcode = '42501';
  end if;
  return query
    select i.id, o.nombre, i.invitada_en, i.caduca_en, grupo.datos_compartidos(), grupo.consentimiento_vigente()
      from grupo.invitacion_admin i join grupo.organizacion o on o.id = i.organizacion_id
     where i.user_id = auth.uid() and i.estado = 'pendiente' and i.caduca_en > now()
     order by i.invitada_en, i.id;
end
$$;

-- Aceptar exige la versión vigente del texto (se comprueba después de localizar la invitación, para no revelar nada antes).
create function grupo.aceptar_administrador(p_invitacion uuid, p_consentimiento text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_org uuid;
  v_i grupo.invitacion_admin%rowtype;
  v_actor uuid;
begin
  if v_user is null or not app.tiene_mfa() or app.es_superadmin(v_user) then
    raise exception 'Se necesita una cuenta con segundo factor' using errcode = '42501';
  end if;
  select i.organizacion_id into v_org from grupo.invitacion_admin i where i.id = p_invitacion and i.user_id = v_user;
  if v_org is null then
    raise exception 'Invitación no encontrada' using errcode = '22023';
  end if;
  perform grupo.bloquear_org(v_org);
  select i.* into v_i from grupo.invitacion_admin i where i.id = p_invitacion and i.user_id = v_user for update;
  if v_i.estado <> 'pendiente' or v_i.caduca_en <= now() or exists (select 1 from grupo.administrador a where a.user_id = v_user) then
    raise exception 'Invitación no encontrada' using errcode = '22023';
  end if;
  if p_consentimiento is distinct from grupo.consentimiento_vigente() then
    raise exception 'Hay que aceptar la versión vigente del texto de consentimiento' using errcode = '22023', detail = 'consentimiento_requerido';
  end if;
  if (select count(*) from grupo.administrador a where a.organizacion_id = v_org) >= 10 then
    raise exception 'Una organización admite hasta 10 administradores de grupo' using errcode = 'P0001', detail = 'limite_administradores';
  end if;
  v_actor := ledger.seudonimo_autor((select o.tenant_fundador from grupo.organizacion o where o.id = v_org), v_user);
  insert into grupo.administrador (user_id, organizacion_id, creado_por) values (v_user, v_org, v_i.invitada_por);
  update grupo.invitacion_admin set estado = 'aceptada', resuelta_en = now(), consentimiento = p_consentimiento where id = v_i.id;
  perform grupo.anotar(v_org, null, 'grupo', 'anadir_administrador', v_actor,
    jsonb_build_object('cuenta', v_actor, 'invitacion', v_i.id, 'consentimiento', p_consentimiento));
  return jsonb_build_object('estado', 'administrador', 'consentimiento', p_consentimiento);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Cancelar una invitación de administrador pendiente, y verla en la lista de administradores
-- ---------------------------------------------------------------------------------------------
create function grupo.cancelar_invitacion_administrador(p_invitacion uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_fund uuid := (select o.tenant_fundador from grupo.organizacion o where o.id = v_org);
  v_actor uuid := grupo.actor_grupo(v_org);
  v_cuenta uuid;
begin
  perform grupo.bloquear_org(v_org);
  update grupo.invitacion_admin set estado = 'cancelada', resuelta_en = now(), cancelada_por = v_actor
   where id = p_invitacion and organizacion_id = v_org and estado = 'pendiente' and caduca_en > now()
  returning user_id into v_cuenta;
  if v_cuenta is null then
    raise exception 'Invitación no encontrada' using errcode = '22023';
  end if;
  perform grupo.anotar(v_org, null, 'grupo', 'cancelar_invitacion_administrador', v_actor,
    jsonb_build_object('invitacion', p_invitacion, 'cuenta', ledger.seudonimo_autor(v_fund, v_cuenta)));
  return jsonb_build_object('estado', 'cancelada', 'invitacion_id', p_invitacion);
end
$$;

-- Igual que antes, con el identificador de la invitación en las filas «invitado» (lo necesita quien la cancela).
create or replace function grupo.administradores() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('cuenta', x.cuenta, 'estado', x.estado, 'desde', x.desde, 'caduca_en', x.caduca_en, 'soy_yo', x.soy_yo,
                                        'invitacion_id', x.invitacion_id)
                     order by x.estado, x.desde, x.cuenta)
      from (
        select a.user_id as cuenta, 'activo'::text as estado, a.creado_en as desde, null::timestamptz as caduca_en,
               (a.user_id = auth.uid()) as soy_yo, null::uuid as invitacion_id
          from grupo.administrador a where a.organizacion_id = v_org
        union all
        select i.user_id, 'invitado'::text, i.invitada_en, i.caduca_en, false, i.id
          from grupo.invitacion_admin i
         where i.organizacion_id = v_org and i.estado = 'pendiente' and i.caduca_en > now()) x), '[]'::jsonb);
end
$$;

revoke all on function
  grupo.perfil(), grupo.invitaciones_administrador(), grupo.aceptar_administrador(uuid, text), grupo.cancelar_invitacion_administrador(uuid),
  grupo.administradores()
  from public, anon, authenticated, service_role;
grant execute on function
  grupo.perfil(), grupo.invitaciones_administrador(), grupo.aceptar_administrador(uuid, text), grupo.cancelar_invitacion_administrador(uuid),
  grupo.administradores()
  to authenticated;

create function api.grupo_invitaciones_administrador() returns setof grupo.invitacion_admin_recibida
language sql set search_path = pg_catalog, pg_temp as $$ select * from grupo.invitaciones_administrador() $$;
create function api.grupo_aceptar_administrador(p_invitacion uuid, p_consentimiento text default null) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.aceptar_administrador(p_invitacion, p_consentimiento) $$;
create function api.grupo_cancelar_invitacion_administrador(p_invitacion uuid) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.cancelar_invitacion_administrador(p_invitacion) $$;

revoke all on function
  api.grupo_invitaciones_administrador(), api.grupo_aceptar_administrador(uuid, text), api.grupo_cancelar_invitacion_administrador(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  api.grupo_invitaciones_administrador(), api.grupo_aceptar_administrador(uuid, text), api.grupo_cancelar_invitacion_administrador(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 3. Agentes de soporte elegibles
-- ---------------------------------------------------------------------------------------------
-- Rastro de solo inserción: cada alta o cambio del nombre visible o de la disponibilidad de un agente es una fila nueva; el vigente de cada
-- cuenta es su última fila. No guarda ningún dato más. Sin clave foránea: una cuenta borrada no puede romper la inmutabilidad.
create table plataforma.agente_soporte (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  nombre_visible text not null check (length(nombre_visible) between 2 and 60),
  disponible boolean not null,
  registrado_en timestamptz not null default clock_timestamp()
);
create index agente_soporte_user_idx on plataforma.agente_soporte (user_id, id desc);
create trigger solo_insercion_fila before update or delete on plataforma.agente_soporte
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on plataforma.agente_soporte
  for each statement execute function ledger.rechazar_modificacion();
alter table plataforma.agente_soporte enable row level security;
revoke all on plataforma.agente_soporte from public, anon, authenticated, service_role;
create policy agente_soporte_leer on plataforma.agente_soporte for select to authenticated using (false);

-- El superadministrador (con segundo factor) fija su propio nombre visible y si está disponible para que las empresas le abran sesiones.
-- Hasta 10 cambios por hora. Solo cambia su propia fila: la cuenta sale de la sesión firmada.
create function api.plataforma_agente_registrar(p_nombre text, p_disponible boolean default true) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := plataforma.exigir_superadmin();
  v_nombre text := plataforma.texto_limpio(p_nombre, 2, 60, 'Nombre visible');
  v_en timestamptz;
begin
  if p_disponible is null then
    raise exception 'Indica si estás disponible' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('plataforma.agente_soporte:' || v_user::text, 0));
  if (select count(*) from plataforma.agente_soporte a where a.user_id = v_user and a.registrado_en > clock_timestamp() - interval '1 hour') >= 10 then
    raise exception 'Demasiados cambios del agente de soporte en la última hora' using errcode = 'P0001', detail = 'limite_cambios_agente';
  end if;
  insert into plataforma.agente_soporte (user_id, nombre_visible, disponible) values (v_user, v_nombre, p_disponible) returning registrado_en into v_en;
  return jsonb_build_object('usuario', v_user, 'nombre_visible', v_nombre, 'disponible', p_disponible, 'registrado_en', v_en);
end
$$;

-- El registro vigente del superadministrador de la sesión (nulo si todavía no se ha registrado).
create function api.plataforma_agente_actual() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := plataforma.exigir_superadmin();
begin
  return (select jsonb_build_object('usuario', v_user, 'nombre_visible', a.nombre_visible, 'disponible', a.disponible, 'registrado_en', a.registrado_en)
            from plataforma.agente_soporte a where a.user_id = v_user order by a.id desc limit 1);
end
$$;

-- Lo que ve el administrador de la empresa para elegir agente: nombre visible e identificador, nada más. Solo los agentes registrados,
-- disponibles y que siguen siendo superadministradores. Hasta 100.
create function api.soporte_agentes() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
begin
  perform plataforma.exigir_admin_cliente();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', y.user_id, 'nombre_visible', y.nombre_visible) order by y.nombre_visible, y.user_id)
      from (
        select distinct on (a.user_id) a.user_id, a.nombre_visible, a.disponible
          from plataforma.agente_soporte a
         order by a.user_id, a.id desc) y
     where y.disponible and app.es_superadmin(y.user_id)), '[]'::jsonb);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Sesiones de soporte de la propia empresa
-- ---------------------------------------------------------------------------------------------
-- Abiertas, caducadas y cerradas, de la más reciente a la más antigua. Sin fechas, los últimos 30 días; un periodo de hasta 366 días; de 1 a
-- 200 filas y hasta 10000 de desplazamiento. Solo el administrador de la empresa con segundo factor; la empresa sale de su token y se
-- confirma contra la tabla de roles. No devuelve cuentas de personas de la empresa: solo si la abrió quien pregunta.
create function api.soporte_sesiones_empresa(p_desde timestamptz default null, p_hasta timestamptz default null, p_limite int default 50,
                                             p_desplazamiento int default 0, p_solo_abiertas boolean default false) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := plataforma.exigir_admin_cliente();
  v_hasta timestamptz := coalesce(p_hasta, now() + interval '1 day');
  v_desde timestamptz := coalesce(p_desde, coalesce(p_hasta, now()) - interval '30 days');
  v_total bigint;
  v_filas jsonb;
begin
  if p_limite is null or p_limite < 1 or p_limite > 200 or p_desplazamiento is null or p_desplazamiento < 0 or p_desplazamiento > 10000
     or p_solo_abiertas is null then
    raise exception 'Paginación no válida: de 1 a 200 filas y un desplazamiento de hasta 10000' using errcode = '22023';
  end if;
  if v_hasta <= v_desde or v_hasta - v_desde > interval '366 days' then
    raise exception 'El periodo debe ser positivo y de hasta 366 días' using errcode = '22023';
  end if;
  select count(*) into v_total
    from core.sesion_soporte s
   where s.tenant_id = v_tenant and s.inicio >= v_desde and s.inicio < v_hasta
     and (not p_solo_abiertas or (now() >= s.inicio and now() < s.fin
                                  and not exists (select 1 from core.sesion_soporte_cierre c where c.sesion_id = s.id)));
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', y.id, 'agente_id', y.agente, 'agente_nombre', y.agente_nombre, 'ticket', y.ticket, 'motivo', y.motivo, 'inicio', y.inicio, 'fin', y.fin,
           'estado', y.estado, 'cerrada_en', y.cerrada_en, 'cerrada_por', y.cerrada_por, 'abierta_por_mi', y.abierta_por_mi) order by y.inicio desc, y.id), '[]'::jsonb)
    into v_filas
    from (
      select z.*,
             case when z.cerrada_en is not null then 'cerrada' when now() >= z.fin then 'caducada' when now() < z.inicio then 'futura' else 'abierta' end as estado
        from (
          select s.id, s.agente, s.ticket, s.motivo, s.inicio, s.fin, c.cerrada_en,
                 case when c.sesion_id is null then null when c.cerrada_por = s.agente then 'agente' else 'empresa' end as cerrada_por,
                 (s.consentimiento_por = auth.uid()) as abierta_por_mi,
                 (select a.nombre_visible from plataforma.agente_soporte a where a.user_id = s.agente order by a.id desc limit 1) as agente_nombre
            from core.sesion_soporte s
            left join core.sesion_soporte_cierre c on c.sesion_id = s.id
           where s.tenant_id = v_tenant and s.inicio >= v_desde and s.inicio < v_hasta
             and (not p_solo_abiertas or (now() >= s.inicio and now() < s.fin and c.sesion_id is null))
           order by s.inicio desc, s.id
           offset p_desplazamiento limit p_limite) z) y;
  return jsonb_build_object('total', v_total, 'filas', v_filas);
end
$$;

revoke all on function
  api.plataforma_agente_registrar(text, boolean), api.plataforma_agente_actual(), api.soporte_agentes(),
  api.soporte_sesiones_empresa(timestamptz, timestamptz, int, int, boolean)
  from public, anon, authenticated, service_role;
grant execute on function
  api.plataforma_agente_registrar(text, boolean), api.plataforma_agente_actual(), api.soporte_agentes(),
  api.soporte_sesiones_empresa(timestamptz, timestamptz, int, int, boolean)
  to authenticated;
