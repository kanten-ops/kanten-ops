-- Nivel de grupo (D-095): una organización con varias empresas. Cada empresa sigue siendo un tenant aislado y el grupo es una
-- capa superior de vista agregada y administración. Diseño en docs/diseno/NIVEL_DE_GRUPO.md.
--
-- Reglas que esta migración impone:
--  1. El esquema `grupo` no añade NINGUNA política sobre tablas de negocio (core.trabajador, fichajes, incidencias, cobro...). El
--     administrador de grupo no lee esas tablas: solo ejecuta funciones SECURITY DEFINER con ruta de búsqueda fija que devuelven
--     agregados por empresa (trabajadores activos, horas, incidencias y alertas abiertas por tipo, módulos y el detalle de lo que ya
--     calcula el cobro). Nunca devuelven nombres de personas, datos personales, fotos ni coordenadas, y con menos de tres
--     trabajadores activos suprimen horas, incidencias y alertas para que un agregado no identifique a una persona.
--  2. Una empresa entra en un grupo solo si su propio administrador, con segundo factor y confirmado contra core.rol_usuario,
--     acepta una invitación; puede salir cuando quiera y el acceso del grupo cae en la misma transacción, porque cada función del grupo
--     lee la pertenencia vigente al ejecutarse (el token no lleva nada del grupo). El administrador de grupo invita, cancela y da
--     de baja, pero nunca une una empresa. La empresa que funda la organización la acepta al crearla.
--  3. La organización del administrador de grupo sale de grupo.administrador por su cuenta firmada (sub del JWT) y el tenant de la
--     empresa, del claim firmado (app.current_tenant_id). Ninguna función recibe una organización ni un tenant propio como dato de
--     confianza; el tenant de una invitación solo señala a quién invitar y nada se abre hasta que ese administrador acepta.
--  4. Puerta por módulo (D-082): crear la organización exige el módulo «grupo» en la empresa que la crea y cada invitación nueva
--     lo exige en la empresa fundadora, con el mismo error de siempre (42501, «Módulo no contratado: grupo»). Las lecturas no llevan
--     puerta. El módulo está en el catálogo y en el plan Completo (cobro.plan_modulo y
--     datos_cobro.json, con la prueba 19); no cambia ningún precio ni ninguna suscripción.
--  5. grupo.auditoria es de solo inserción (disparadores que rechazan UPDATE, DELETE y TRUNCATE). Guarda altas, bajas, invitaciones,
--     administradores y las consultas agregadas (una fila por empresa incluida y como máximo una cada diez minutos por consulta
--     y administrador), con el autor seudonimizado. La empresa lee las filas que la nombran: ve cuándo el grupo consultó sus
--     agregados y no ve a las demás empresas del grupo. Las altas y bajas quedan además en la cadena de auditoría de cada empresa.
--  6. Toda tabla lleva RLS y su política; la API solo tiene SELECT y no escribe nunca: escriben las funciones. Facturación
--     consolidada es solo lectura de cobro.plan_tenant y cobro.suscripcion: no calcula ni cobra nada y no toca Stripe.
--  7. Todo UPDATE y DELETE de las funciones lleva WHERE (el servicio alojado usa pg-safeupdate).

create schema grupo;
revoke all on schema grupo from public, anon;
grant usage on schema grupo to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 1. Módulo de catálogo
-- ---------------------------------------------------------------------------------------------
insert into core.modulo_catalogo (modulo, nombre, descripcion, clase) values
  ('grupo', 'Nivel de grupo',
   'Organización con varias empresas: vista agregada, facturación consolidada y administración de grupo. Cada empresa sigue aislada.',
   'funcional');

-- El módulo forma parte del plan Completo (datos_cobro.json es la fuente; la prueba 19 comprueba que la base coincide). Las empresas que ya
-- están en Completo lo reciben como el resto de módulos de su plan, anotado como encendido por el cobro, y las nuevas lo reciben al aplicar
-- el plan. Es solo la puerta del módulo: no cambia ningún precio, ninguna suscripción ni ninguna factura, y no toca Stripe.
insert into cobro.plan_modulo (plan, modulo, modo) values ('completo', 'grupo', 'encendido');
do $$
declare
  t record;
begin
  for t in select pt.tenant_id from cobro.plan_tenant pt where 'completo' = any (cobro.cadena_plan(pt.plan)) order by pt.tenant_id loop
    if cobro.fijar_modulo_por_cobro(t.tenant_id, 'grupo', true, 'plan:completo:grupo') = 'activado' then
      update cobro.plan_tenant set modulos_aplicados = (select array_agg(distinct m order by m) from unnest(modulos_aplicados || 'grupo'::text) m)
       where tenant_id = t.tenant_id;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 2. Tablas
-- ---------------------------------------------------------------------------------------------
create table grupo.organizacion (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(btrim(nombre)) between 1 and 200),
  -- Empresa que la creó y que paga el módulo. Referencia del contrato del módulo, no un permiso.
  tenant_fundador uuid not null references core.tenant (id) on delete restrict,
  creada_en timestamptz not null default now()
);

-- Historial de pertenencias: una fila por invitación. Solo cambia de estado (pendiente a activa o baja, activa a baja).
create table grupo.pertenencia (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references grupo.organizacion (id) on delete restrict,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'activa', 'baja')),
  invitada_en timestamptz not null default clock_timestamp(),
  -- Seudónimos de autor (ledger.seudonimo_autor), nunca la cuenta.
  invitada_por uuid,
  caduca_en timestamptz not null,
  activa_desde timestamptz,
  aceptada_por uuid,
  baja_en timestamptz,
  baja_motivo text check (baja_motivo in ('rechazada', 'cancelada_por_grupo', 'caducada', 'salida_de_la_empresa', 'baja_por_grupo')),
  baja_por uuid,
  check (caduca_en > invitada_en),
  check (case estado
           when 'pendiente' then activa_desde is null and aceptada_por is null and baja_en is null and baja_motivo is null
           when 'activa' then activa_desde is not null and aceptada_por is not null and baja_en is null and baja_motivo is null
           else baja_en is not null and baja_motivo is not null
                and (activa_desde is null) = (aceptada_por is null)
                and (activa_desde is null) = (baja_motivo in ('rechazada', 'cancelada_por_grupo', 'caducada'))
         end)
);
-- Una empresa no repite pertenencia vigente en la misma organización y solo está activa en un grupo a la vez.
create unique index pertenencia_vigente_unica on grupo.pertenencia (organizacion_id, tenant_id) where estado in ('pendiente', 'activa');
create unique index pertenencia_activa_unica on grupo.pertenencia (tenant_id) where estado = 'activa';
create index pertenencia_organizacion_idx on grupo.pertenencia (organizacion_id, estado);
create index pertenencia_tenant_idx on grupo.pertenencia (tenant_id, estado);

-- Cuentas con rol de administrador de grupo. Una cuenta administra una sola organización, de modo que la organización de una sesión
-- se deduce de su cuenta firmada sin ambigüedad.
create table grupo.administrador (
  user_id uuid primary key references auth.users (id) on delete cascade,
  organizacion_id uuid not null references grupo.organizacion (id) on delete restrict,
  creado_en timestamptz not null default now(),
  creado_por uuid
);
create index administrador_organizacion_idx on grupo.administrador (organizacion_id);

-- De solo inserción. tenant_id es la empresa a la que se refiere la fila (nulo si no se refiere a ninguna).
create table grupo.auditoria (
  id bigint generated always as identity primary key,
  organizacion_id uuid not null references grupo.organizacion (id) on delete restrict,
  tenant_id uuid references core.tenant (id) on delete restrict,
  origen text not null check (origen in ('grupo', 'empresa')),
  accion text not null check (accion in ('crear_organizacion', 'invitar_empresa', 'cancelar_invitacion', 'aceptar_invitacion',
                                         'rechazar_invitacion', 'salir_del_grupo', 'baja_por_grupo', 'anadir_administrador',
                                         'retirar_administrador', 'consulta_agregada')),
  actor uuid,
  detalle jsonb not null default '{}'::jsonb check (jsonb_typeof(detalle) = 'object'),
  registrado_en timestamptz not null default clock_timestamp()
);
create index auditoria_organizacion_idx on grupo.auditoria (organizacion_id, id);
create index auditoria_tenant_idx on grupo.auditoria (tenant_id, id);

-- ---------------------------------------------------------------------------------------------
-- 3. Inmutabilidad y transiciones
-- ---------------------------------------------------------------------------------------------
create trigger solo_insercion_fila before update or delete on grupo.auditoria
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on grupo.auditoria
  for each statement execute function ledger.rechazar_modificacion();
-- Las organizaciones y las pertenencias no se borran: la baja es un estado.
create trigger no_borrar before delete on grupo.organizacion for each row execute function ledger.rechazar_modificacion();
create trigger no_vaciar before truncate on grupo.organizacion for each statement execute function ledger.rechazar_modificacion();
create trigger no_borrar before delete on grupo.pertenencia for each row execute function ledger.rechazar_modificacion();
create trigger no_vaciar before truncate on grupo.pertenencia for each statement execute function ledger.rechazar_modificacion();

create function grupo.validar_pertenencia() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if new.id is distinct from old.id or new.organizacion_id is distinct from old.organizacion_id
     or new.tenant_id is distinct from old.tenant_id or new.invitada_en is distinct from old.invitada_en
     or new.invitada_por is distinct from old.invitada_por or new.caduca_en is distinct from old.caduca_en then
    raise exception 'La pertenencia solo cambia de estado' using errcode = '42501';
  end if;
  if not ((old.estado = 'pendiente' and new.estado in ('activa', 'baja')) or (old.estado = 'activa' and new.estado = 'baja')) then
    raise exception 'Cambio de estado de pertenencia no permitido: % a %', old.estado, new.estado using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger validar before update on grupo.pertenencia for each row execute function grupo.validar_pertenencia();

-- ---------------------------------------------------------------------------------------------
-- 4. Auxiliares de sesión y auditoría (internas, salvo es_admin_de, que usan las políticas)
-- ---------------------------------------------------------------------------------------------
-- Verdadero solo si la sesión es de un administrador de esa organización con segundo factor.
create function grupo.es_admin_de(p_org uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select p_org is not null and auth.uid() is not null and app.tiene_mfa()
     and exists (select 1 from grupo.administrador a where a.user_id = auth.uid() and a.organizacion_id = p_org)
$$;

-- Organización del administrador de grupo de la sesión. Sale de su cuenta firmada y de grupo.administrador, no de un parámetro.
create function grupo.exigir_admin_grupo() returns uuid
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid;
begin
  if auth.uid() is not null and app.tiene_mfa() then
    select a.organizacion_id into v_org from grupo.administrador a where a.user_id = auth.uid();
  end if;
  if v_org is null then
    raise exception 'Solo un administrador de grupo con segundo factor' using errcode = '42501';
  end if;
  return v_org;
end
$$;

-- Empresa del administrador de empresa de la sesión, con segundo factor y confirmado contra la tabla de roles (el claim dura
-- lo que el token: un administrador retirado no acepta ni deja un grupo con un token viejo).
create function grupo.exigir_admin_empresa() returns uuid
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_tenant uuid := app.current_tenant_id();
begin
  if v_user is null or v_tenant is null or not app.soy_admin_con_mfa()
     or not exists (select 1 from core.rol_usuario r where r.user_id = v_user and r.tenant_id = v_tenant and r.rol = 'admin_tenant') then
    raise exception 'Solo el administrador de la empresa con segundo factor' using errcode = '42501';
  end if;
  return v_tenant;
end
$$;

-- Con menos trabajadores activos que este umbral, las horas, las incidencias y las alertas de una empresa no se devuelven al grupo.
create function grupo.umbral_privacidad() returns int
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select 3 $$;

create function grupo.anotar(p_org uuid, p_tenant uuid, p_origen text, p_accion text, p_actor uuid, p_detalle jsonb) returns void
language sql security definer set search_path = pg_catalog, pg_temp
as $$
  insert into grupo.auditoria (organizacion_id, tenant_id, origen, accion, actor, detalle)
  values (p_org, p_tenant, p_origen, p_accion, p_actor, coalesce(p_detalle, '{}'::jsonb))
$$;

-- Consulta agregada: una fila por empresa incluida, como máximo una cada diez minutos por función y administrador.
create function grupo.anotar_consulta(p_org uuid, p_funcion text, p_tenants uuid[], p_detalle jsonb) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := ledger.seudonimo_autor((select o.tenant_fundador from grupo.organizacion o where o.id = p_org), auth.uid());
begin
  insert into grupo.auditoria (organizacion_id, tenant_id, origen, accion, actor, detalle)
  select p_org, t, 'grupo', 'consulta_agregada', v_actor, coalesce(p_detalle, '{}'::jsonb) || jsonb_build_object('funcion', p_funcion)
    from unnest(coalesce(p_tenants, '{}'::uuid[])) t
   where not exists (select 1 from grupo.auditoria a
                      where a.organizacion_id = p_org and a.tenant_id = t and a.accion = 'consulta_agregada'
                        and a.actor is not distinct from v_actor and a.detalle ->> 'funcion' = p_funcion
                        and a.registrado_en > clock_timestamp() - interval '10 minutes');
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Tipos de resultado (sin ninguna columna de persona)
-- ---------------------------------------------------------------------------------------------
create type grupo.fila_empresa as (
  pertenencia_id uuid, tenant_id uuid, estado text, empresa text, invitada_en timestamptz, caduca_en timestamptz,
  activa_desde timestamptz, baja_en timestamptz, baja_motivo text);
create type grupo.invitacion_recibida as (pertenencia_id uuid, organizacion text, invitada_en timestamptz, caduca_en timestamptz);
create type grupo.resumen_empresa as (
  tenant_id uuid, empresa text, activa_desde timestamptz, trabajadores_activos int, datos_suprimidos boolean,
  horas_fichadas numeric, incidencias_abiertas jsonb, alertas_abiertas jsonb, modulos_activos text[]);
create type grupo.fila_facturacion as (
  tenant_id uuid, empresa text, plan text, modalidad text, estado_suscripcion text, trabajadores_contratados int,
  total_periodo_centimos int, moneda text, periodo_fin timestamptz, cancelar_al_final boolean);
create type grupo.fila_total as (moneda text, modalidad text, empresas int, total_centimos bigint);

-- ---------------------------------------------------------------------------------------------
-- 6. Alta de la organización y administradores
-- ---------------------------------------------------------------------------------------------
-- La empresa que la crea (su administrador con segundo factor, con el módulo «grupo») pasa a ser la primera empresa activa y su
-- administrador, el primer administrador de grupo.
create function grupo.crear_organizacion(p_nombre text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := grupo.exigir_admin_empresa();
  v_user uuid := auth.uid();
  v_nombre text := plataforma.texto_limpio(p_nombre, 1, 200, 'Nombre de la organización');
  v_org uuid;
  v_actor uuid;
begin
  perform app.exigir_modulo_en(v_tenant, 'grupo');
  perform ledger.bloquear_tenant(v_tenant);
  if exists (select 1 from grupo.administrador a where a.user_id = v_user) then
    raise exception 'Esta cuenta ya administra un grupo' using errcode = '23505', detail = 'cuenta_con_grupo';
  end if;
  if exists (select 1 from grupo.pertenencia p where p.tenant_id = v_tenant and p.estado = 'activa') then
    raise exception 'La empresa ya pertenece a un grupo' using errcode = '23505', detail = 'empresa_en_grupo';
  end if;
  v_actor := ledger.seudonimo_autor(v_tenant, v_user);
  insert into grupo.organizacion (nombre, tenant_fundador) values (v_nombre, v_tenant) returning id into v_org;
  insert into grupo.pertenencia (organizacion_id, tenant_id, estado, invitada_por, caduca_en, activa_desde, aceptada_por)
  values (v_org, v_tenant, 'activa', v_actor, clock_timestamp() + interval '14 days', now(), v_actor);
  insert into grupo.administrador (user_id, organizacion_id, creado_por) values (v_user, v_org, v_actor);
  perform grupo.anotar(v_org, v_tenant, 'empresa', 'crear_organizacion', v_actor, jsonb_build_object('nombre', v_nombre));
  perform ledger.registrar_auditoria(v_tenant, v_actor, 'grupo.crear_organizacion', 'grupo.organizacion:' || v_org, null,
    jsonb_build_object('nombre', v_nombre)::text);
  return jsonb_build_object('estado', 'creada', 'organizacion_id', v_org, 'nombre', v_nombre);
end
$$;

create function grupo.anadir_administrador(p_user uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_fund uuid := (select o.tenant_fundador from grupo.organizacion o where o.id = v_org);
  v_actor uuid := ledger.seudonimo_autor(v_fund, auth.uid());
begin
  if p_user is null or not exists (select 1 from auth.users u where u.id = p_user) or app.es_superadmin(p_user) then
    raise exception 'La cuenta no existe o no puede ser administradora de grupo' using errcode = '22023';
  end if;
  if exists (select 1 from grupo.administrador a where a.user_id = p_user) then
    raise exception 'Esa cuenta ya administra un grupo' using errcode = '23505', detail = 'cuenta_con_grupo';
  end if;
  if (select count(*) from grupo.administrador a where a.organizacion_id = v_org) >= 10 then
    raise exception 'Una organización admite hasta 10 administradores de grupo' using errcode = 'P0001', detail = 'limite_administradores';
  end if;
  insert into grupo.administrador (user_id, organizacion_id, creado_por) values (p_user, v_org, v_actor);
  perform grupo.anotar(v_org, null, 'grupo', 'anadir_administrador', v_actor,
    jsonb_build_object('cuenta', ledger.seudonimo_autor(v_fund, p_user)));
  return jsonb_build_object('estado', 'anadido');
end
$$;

-- Nunca el último: una organización sin administrador no se podría gobernar.
create function grupo.retirar_administrador(p_user uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_fund uuid := (select o.tenant_fundador from grupo.organizacion o where o.id = v_org);
  v_actor uuid := ledger.seudonimo_autor(v_fund, auth.uid());
  v_n int;
begin
  if p_user is null or not exists (select 1 from grupo.administrador a where a.user_id = p_user and a.organizacion_id = v_org) then
    raise exception 'Administrador no encontrado' using errcode = '22023';
  end if;
  if (select count(*) from grupo.administrador a where a.organizacion_id = v_org) <= 1 then
    raise exception 'No se puede retirar al último administrador de grupo' using errcode = 'P0001', detail = 'ultimo_administrador';
  end if;
  delete from grupo.administrador where user_id = p_user and organizacion_id = v_org;
  get diagnostics v_n = row_count;
  perform grupo.anotar(v_org, null, 'grupo', 'retirar_administrador', v_actor,
    jsonb_build_object('cuenta', ledger.seudonimo_autor(v_fund, p_user)));
  return jsonb_build_object('estado', 'retirado', 'filas', v_n);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Pertenencias: invitar, aceptar, rechazar, salir y dar de baja
-- ---------------------------------------------------------------------------------------------
-- El administrador de grupo señala a una empresa por su identificador (no adivinable: UUID aleatorio). Nada se abre hasta que el
-- administrador de esa empresa acepta. Cada invitación caduca a los 14 días y una empresa que rechazó no recibe otra en 30.
create function grupo.invitar_empresa(p_tenant uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_fund uuid := (select o.tenant_fundador from grupo.organizacion o where o.id = v_org);
  v_actor uuid := ledger.seudonimo_autor(v_fund, auth.uid());
  v_id uuid;
begin
  perform app.exigir_modulo_en(v_fund, 'grupo');
  if p_tenant is null or not exists (select 1 from core.tenant t where t.id = p_tenant) then
    raise exception 'Empresa no encontrada' using errcode = '22023';
  end if;
  update grupo.pertenencia set estado = 'baja', baja_en = now(), baja_motivo = 'caducada'
   where organizacion_id = v_org and estado = 'pendiente' and caduca_en <= now();
  if exists (select 1 from grupo.pertenencia p where p.organizacion_id = v_org and p.tenant_id = p_tenant and p.estado = 'activa') then
    raise exception 'La empresa ya pertenece a este grupo' using errcode = '23505', detail = 'empresa_en_grupo';
  end if;
  if exists (select 1 from grupo.pertenencia p where p.organizacion_id = v_org and p.tenant_id = p_tenant and p.estado = 'pendiente') then
    raise exception 'Ya hay una invitación pendiente para esa empresa' using errcode = '23505', detail = 'invitacion_pendiente';
  end if;
  if exists (select 1 from grupo.pertenencia p where p.organizacion_id = v_org and p.tenant_id = p_tenant
                and p.baja_motivo = 'rechazada' and p.baja_en > now() - interval '30 days') then
    raise exception 'La empresa rechazó una invitación de este grupo hace menos de 30 días' using errcode = 'P0001', detail = 'invitacion_rechazada_reciente';
  end if;
  if (select count(*) from grupo.pertenencia p where p.organizacion_id = v_org and p.estado = 'pendiente') >= 50 then
    raise exception 'Demasiadas invitaciones pendientes' using errcode = 'P0001', detail = 'limite_invitaciones';
  end if;
  insert into grupo.pertenencia (organizacion_id, tenant_id, invitada_por, caduca_en)
  values (v_org, p_tenant, v_actor, clock_timestamp() + interval '14 days') returning id into v_id;
  perform grupo.anotar(v_org, p_tenant, 'grupo', 'invitar_empresa', v_actor, jsonb_build_object('pertenencia', v_id));
  return jsonb_build_object('estado', 'invitada', 'pertenencia_id', v_id);
end
$$;

create function grupo.cancelar_invitacion(p_pertenencia uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_actor uuid := ledger.seudonimo_autor((select o.tenant_fundador from grupo.organizacion o where o.id = v_org), auth.uid());
  v_tenant uuid;
begin
  update grupo.pertenencia set estado = 'baja', baja_en = now(), baja_motivo = 'cancelada_por_grupo', baja_por = v_actor
   where id = p_pertenencia and organizacion_id = v_org and estado = 'pendiente'
  returning tenant_id into v_tenant;
  if v_tenant is null then
    raise exception 'Invitación no encontrada' using errcode = '22023';
  end if;
  perform grupo.anotar(v_org, v_tenant, 'grupo', 'cancelar_invitacion', v_actor, jsonb_build_object('pertenencia', p_pertenencia));
  return jsonb_build_object('estado', 'cancelada');
end
$$;

-- Las invitaciones vigentes dirigidas a la empresa del administrador que pregunta.
create function grupo.invitaciones_recibidas() returns setof grupo.invitacion_recibida
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := grupo.exigir_admin_empresa();
begin
  return query
    select p.id, o.nombre, p.invitada_en, p.caduca_en
      from grupo.pertenencia p join grupo.organizacion o on o.id = p.organizacion_id
     where p.tenant_id = v_tenant and p.estado = 'pendiente' and p.caduca_en > now()
     order by p.invitada_en, p.id;
end
$$;

create function grupo.aceptar_invitacion(p_pertenencia uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := grupo.exigir_admin_empresa();
  v_p grupo.pertenencia%rowtype;
  v_actor uuid;
  v_nombre text;
begin
  select p.* into v_p from grupo.pertenencia p where p.id = p_pertenencia and p.tenant_id = v_tenant for update;
  if not found or v_p.estado <> 'pendiente' then
    raise exception 'Invitación no encontrada' using errcode = '22023';
  end if;
  if v_p.caduca_en <= now() then
    raise exception 'La invitación ha caducado' using errcode = '22023', detail = 'invitacion_caducada';
  end if;
  if exists (select 1 from grupo.pertenencia p where p.tenant_id = v_tenant and p.estado = 'activa') then
    raise exception 'La empresa ya pertenece a un grupo: salga de él antes de aceptar otro' using errcode = '23505', detail = 'empresa_en_grupo';
  end if;
  v_actor := ledger.seudonimo_autor(v_tenant, auth.uid());
  update grupo.pertenencia set estado = 'activa', activa_desde = now(), aceptada_por = v_actor where id = v_p.id;
  select o.nombre into v_nombre from grupo.organizacion o where o.id = v_p.organizacion_id;
  perform grupo.anotar(v_p.organizacion_id, v_tenant, 'empresa', 'aceptar_invitacion', v_actor, jsonb_build_object('pertenencia', v_p.id));
  perform ledger.registrar_auditoria(v_tenant, v_actor, 'grupo.aceptar_invitacion', 'grupo.pertenencia:' || v_p.id, null,
    jsonb_build_object('organizacion', v_nombre)::text);
  return jsonb_build_object('estado', 'activa', 'pertenencia_id', v_p.id, 'organizacion', v_nombre);
end
$$;

create function grupo.rechazar_invitacion(p_pertenencia uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := grupo.exigir_admin_empresa();
  v_actor uuid := ledger.seudonimo_autor(v_tenant, auth.uid());
  v_org uuid;
begin
  update grupo.pertenencia set estado = 'baja', baja_en = now(), baja_motivo = 'rechazada', baja_por = v_actor
   where id = p_pertenencia and tenant_id = v_tenant and estado = 'pendiente'
  returning organizacion_id into v_org;
  if v_org is null then
    raise exception 'Invitación no encontrada' using errcode = '22023';
  end if;
  perform grupo.anotar(v_org, v_tenant, 'empresa', 'rechazar_invitacion', v_actor, jsonb_build_object('pertenencia', p_pertenencia));
  return jsonb_build_object('estado', 'rechazada');
end
$$;

-- La empresa sale cuando quiere. Desde esta misma transacción el grupo deja de ver sus agregados.
create function grupo.salir_del_grupo() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := grupo.exigir_admin_empresa();
  v_actor uuid := ledger.seudonimo_autor(v_tenant, auth.uid());
  v_org uuid;
  v_id uuid;
begin
  update grupo.pertenencia set estado = 'baja', baja_en = now(), baja_motivo = 'salida_de_la_empresa', baja_por = v_actor
   where tenant_id = v_tenant and estado = 'activa'
  returning id, organizacion_id into v_id, v_org;
  if v_id is null then
    raise exception 'La empresa no pertenece a ningún grupo' using errcode = '22023';
  end if;
  perform grupo.anotar(v_org, v_tenant, 'empresa', 'salir_del_grupo', v_actor, jsonb_build_object('pertenencia', v_id));
  perform ledger.registrar_auditoria(v_tenant, v_actor, 'grupo.salir_del_grupo', 'grupo.pertenencia:' || v_id, null, null);
  return jsonb_build_object('estado', 'baja', 'pertenencia_id', v_id);
end
$$;

-- El grupo puede dar de baja a una empresa (reduce su propio acceso). Nunca puede unirla.
create function grupo.dar_de_baja_empresa(p_pertenencia uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_actor uuid := ledger.seudonimo_autor((select o.tenant_fundador from grupo.organizacion o where o.id = v_org), auth.uid());
  v_tenant uuid;
begin
  update grupo.pertenencia set estado = 'baja', baja_en = now(), baja_motivo = 'baja_por_grupo', baja_por = v_actor
   where id = p_pertenencia and organizacion_id = v_org and estado = 'activa'
  returning tenant_id into v_tenant;
  if v_tenant is null then
    raise exception 'Pertenencia no encontrada' using errcode = '22023';
  end if;
  perform grupo.anotar(v_org, v_tenant, 'grupo', 'baja_por_grupo', v_actor, jsonb_build_object('pertenencia', p_pertenencia));
  perform ledger.registrar_auditoria(v_tenant, v_actor, 'grupo.baja_por_grupo', 'grupo.pertenencia:' || p_pertenencia, null, null);
  return jsonb_build_object('estado', 'baja');
end
$$;

-- Lista de pertenencias de la organización. El nombre de la empresa solo se da mientras está activa.
create function grupo.empresas() returns setof grupo.fila_empresa
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
begin
  return query
    select p.id, p.tenant_id, p.estado, case when p.estado = 'activa' then t.nombre end,
           p.invitada_en, p.caduca_en, p.activa_desde, p.baja_en, p.baja_motivo
      from grupo.pertenencia p join core.tenant t on t.id = p.tenant_id
     where p.organizacion_id = v_org
     order by p.invitada_en, p.id;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 8. Agregados por empresa activa
-- ---------------------------------------------------------------------------------------------
-- Una fila por empresa ACTIVA del grupo. Horas: tramos que computan (l1.tramos, con las correcciones aprobadas) de los trabajadores
-- que no están de baja, por día de la zona horaria de su sede, entre dos fechas (hasta 62 días). Incidencias y alertas: las abiertas
-- ahora, por tipo (pausas.incidencia sin resolver o justificar, y ron.alerta abiertas). Con menos de tres trabajadores activos
-- horas, incidencias y alertas salen nulas y datos_suprimidos es verdadero.
create function grupo.resumen_empresas(p_desde date, p_hasta date) returns setof grupo.resumen_empresa
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  r record;
  v grupo.resumen_empresa;
  v_seg numeric;
  v_tenants uuid[] := '{}';
begin
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 62 then
    raise exception 'El periodo debe ir de una fecha a otra de hasta 62 días' using errcode = '22023';
  end if;
  for r in
    select p.tenant_id as t, p.activa_desde as desde, x.nombre as nombre
      from grupo.pertenencia p join core.tenant x on x.id = p.tenant_id
     where p.organizacion_id = v_org and p.estado = 'activa'
     order by x.nombre, p.tenant_id
  loop
    v_tenants := v_tenants || r.t;
    v.tenant_id := r.t;
    v.empresa := r.nombre;
    v.activa_desde := r.desde;
    v.trabajadores_activos := cobro.trabajadores_activos(r.t);
    v.datos_suprimidos := v.trabajadores_activos < grupo.umbral_privacidad();
    v.modulos_activos := (select coalesce(array_agg(m.modulo order by m.modulo), '{}'::text[])
                            from core.modulo_tenant m where m.tenant_id = r.t and m.activo);
    if v.datos_suprimidos then
      v.horas_fichadas := null;
      v.incidencias_abiertas := null;
      v.alertas_abiertas := null;
    else
      select coalesce(sum(q.duracion_s), 0) into v_seg
        from core.trabajador w
        cross join lateral (select horario.tz_sede(w.tenant_id, w.sede_id) as tz) z
        cross join lateral l1.tramos(w.tenant_id, w.worker_ref, p_desde::timestamp at time zone z.tz, (p_hasta + 1)::timestamp at time zone z.tz) q
       where w.tenant_id = r.t and w.estado <> 'baja' and q.computa and q.duracion_s is not null
         and q.inicio >= p_desde::timestamp at time zone z.tz and q.inicio < (p_hasta + 1)::timestamp at time zone z.tz;
      v.horas_fichadas := round(v_seg / 3600.0, 2);
      v.incidencias_abiertas := (
        select coalesce(jsonb_object_agg(y.tipo, y.n), '{}'::jsonb)
          from (select i.tipo, count(*)::int as n
                  from pausas.incidencia i
                 where i.tenant_id = r.t
                   and coalesce((select case e.estado when 'reabierta' then 'abierta' else e.estado end
                                   from pausas.incidencia_estado e
                                  where e.tenant_id = i.tenant_id and e.incidencia_id = i.id and e.estado in ('resuelta', 'justificada', 'reabierta')
                                  order by e.id desc limit 1), 'abierta') = 'abierta'
                 group by i.tipo) y);
      v.alertas_abiertas := (
        select coalesce(jsonb_object_agg(y.tipo, y.n), '{}'::jsonb)
          from (select a.tipo, count(*)::int as n from ron.alerta a where a.tenant_id = r.t and a.estado = 'abierta' group by a.tipo) y);
    end if;
    return next v;
  end loop;
  perform grupo.anotar_consulta(v_org, 'resumen_empresas', v_tenants, jsonb_build_object('desde', p_desde, 'hasta', p_hasta));
  return;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 9. Facturación consolidada (solo lectura de lo que ya calcula el cobro)
-- ---------------------------------------------------------------------------------------------
-- Una fila por empresa activa. total_periodo_centimos es el total recurrente de un periodo de facturación de esa empresa (mensual,
-- anual o trienal, según su modalidad) tal como lo guardó el cobro. No se calcula nada, no se crea ningún cargo y no se leen datos
-- de Stripe: ni identificadores de cliente ni de suscripción.
create function grupo.facturacion_consolidada() returns setof grupo.fila_facturacion
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_tenants uuid[];
begin
  select coalesce(array_agg(p.tenant_id order by p.tenant_id), '{}'::uuid[]) into v_tenants
    from grupo.pertenencia p where p.organizacion_id = v_org and p.estado = 'activa';
  perform grupo.anotar_consulta(v_org, 'facturacion_consolidada', v_tenants, '{}'::jsonb);
  return query
    select p.tenant_id, t.nombre, coalesce(s.plan, pt.plan), coalesce(s.modalidad, pt.modalidad), s.estado, s.trabajadores,
           s.total_mensual_centimos, s.moneda, s.periodo_fin, s.cancelar_al_final
      from grupo.pertenencia p
      join core.tenant t on t.id = p.tenant_id
      left join cobro.plan_tenant pt on pt.tenant_id = p.tenant_id
      left join cobro.suscripcion s on s.tenant_id = p.tenant_id
     where p.organizacion_id = v_org and p.estado = 'activa'
     order by t.nombre, p.tenant_id;
end
$$;

-- Totales de las suscripciones vigentes, por moneda y modalidad: no se mezclan monedas ni periodos de distinta duración.
create function grupo.facturacion_totales() returns setof grupo.fila_total
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_tenants uuid[];
begin
  select coalesce(array_agg(p.tenant_id order by p.tenant_id), '{}'::uuid[]) into v_tenants
    from grupo.pertenencia p where p.organizacion_id = v_org and p.estado = 'activa';
  perform grupo.anotar_consulta(v_org, 'facturacion_totales', v_tenants, '{}'::jsonb);
  return query
    select s.moneda, s.modalidad, count(*)::int, sum(s.total_mensual_centimos)::bigint
      from grupo.pertenencia p join cobro.suscripcion s on s.tenant_id = p.tenant_id
     where p.organizacion_id = v_org and p.estado = 'activa' and s.estado in ('active', 'trialing', 'past_due')
     group by s.moneda, s.modalidad
     order by s.moneda, s.modalidad;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 10. RLS: la API solo lee; escriben las funciones
-- ---------------------------------------------------------------------------------------------
alter table grupo.organizacion enable row level security;
alter table grupo.pertenencia enable row level security;
alter table grupo.administrador enable row level security;
alter table grupo.auditoria enable row level security;

revoke all on all tables in schema grupo from public, anon, authenticated, service_role;
grant select on grupo.organizacion, grupo.pertenencia, grupo.administrador, grupo.auditoria to authenticated;

-- La organización la ve su administrador y el administrador de una empresa invitada o miembro.
create policy organizacion_leer on grupo.organizacion for select to authenticated
  using (grupo.es_admin_de(id)
         or (app.current_rol() = 'admin_tenant'
             and exists (select 1 from grupo.pertenencia p
                          where p.organizacion_id = organizacion.id and app.en_mi_tenant(p.tenant_id) and p.estado in ('pendiente', 'activa'))));
-- La pertenencia la ve el administrador de grupo (solo identificadores y estados, sin datos de la empresa) y el administrador de la empresa.
create policy pertenencia_leer on grupo.pertenencia for select to authenticated
  using (grupo.es_admin_de(organizacion_id) or (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant'));
create policy administrador_leer on grupo.administrador for select to authenticated
  using (grupo.es_admin_de(organizacion_id));
create policy auditoria_leer on grupo.auditoria for select to authenticated
  using (grupo.es_admin_de(organizacion_id) or (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant'));

-- ---------------------------------------------------------------------------------------------
-- 11. Permisos de ejecución y envoltorios de la API
-- ---------------------------------------------------------------------------------------------
revoke all on all functions in schema grupo from public, anon, authenticated, service_role;
grant execute on function grupo.es_admin_de(uuid) to authenticated;
grant execute on function
  grupo.crear_organizacion(text), grupo.anadir_administrador(uuid), grupo.retirar_administrador(uuid),
  grupo.invitar_empresa(uuid), grupo.cancelar_invitacion(uuid), grupo.invitaciones_recibidas(), grupo.aceptar_invitacion(uuid),
  grupo.rechazar_invitacion(uuid), grupo.salir_del_grupo(), grupo.dar_de_baja_empresa(uuid), grupo.empresas(),
  grupo.resumen_empresas(date, date), grupo.facturacion_consolidada(), grupo.facturacion_totales()
  to authenticated;

-- PostgREST solo expone el esquema api: cada función de cliente tiene su envoltorio, sin lógica.
create function api.grupo_crear_organizacion(p_nombre text) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.crear_organizacion(p_nombre) $$;
create function api.grupo_anadir_administrador(p_user uuid) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.anadir_administrador(p_user) $$;
create function api.grupo_retirar_administrador(p_user uuid) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.retirar_administrador(p_user) $$;
create function api.grupo_invitar_empresa(p_tenant uuid) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.invitar_empresa(p_tenant) $$;
create function api.grupo_cancelar_invitacion(p_pertenencia uuid) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.cancelar_invitacion(p_pertenencia) $$;
create function api.grupo_invitaciones_recibidas() returns setof grupo.invitacion_recibida
language sql set search_path = pg_catalog, pg_temp as $$ select * from grupo.invitaciones_recibidas() $$;
create function api.grupo_aceptar_invitacion(p_pertenencia uuid) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.aceptar_invitacion(p_pertenencia) $$;
create function api.grupo_rechazar_invitacion(p_pertenencia uuid) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.rechazar_invitacion(p_pertenencia) $$;
create function api.grupo_salir() returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.salir_del_grupo() $$;
create function api.grupo_dar_de_baja_empresa(p_pertenencia uuid) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.dar_de_baja_empresa(p_pertenencia) $$;
create function api.grupo_empresas() returns setof grupo.fila_empresa
language sql set search_path = pg_catalog, pg_temp as $$ select * from grupo.empresas() $$;
create function api.grupo_resumen_empresas(p_desde date, p_hasta date) returns setof grupo.resumen_empresa
language sql set search_path = pg_catalog, pg_temp as $$ select * from grupo.resumen_empresas(p_desde, p_hasta) $$;
create function api.grupo_facturacion() returns setof grupo.fila_facturacion
language sql set search_path = pg_catalog, pg_temp as $$ select * from grupo.facturacion_consolidada() $$;
create function api.grupo_facturacion_totales() returns setof grupo.fila_total
language sql set search_path = pg_catalog, pg_temp as $$ select * from grupo.facturacion_totales() $$;

revoke all on function
  api.grupo_crear_organizacion(text), api.grupo_anadir_administrador(uuid), api.grupo_retirar_administrador(uuid),
  api.grupo_invitar_empresa(uuid), api.grupo_cancelar_invitacion(uuid), api.grupo_invitaciones_recibidas(),
  api.grupo_aceptar_invitacion(uuid), api.grupo_rechazar_invitacion(uuid), api.grupo_salir(), api.grupo_dar_de_baja_empresa(uuid),
  api.grupo_empresas(), api.grupo_resumen_empresas(date, date), api.grupo_facturacion(), api.grupo_facturacion_totales()
  from public, anon, authenticated, service_role;
grant execute on function
  api.grupo_crear_organizacion(text), api.grupo_anadir_administrador(uuid), api.grupo_retirar_administrador(uuid),
  api.grupo_invitar_empresa(uuid), api.grupo_cancelar_invitacion(uuid), api.grupo_invitaciones_recibidas(),
  api.grupo_aceptar_invitacion(uuid), api.grupo_rechazar_invitacion(uuid), api.grupo_salir(), api.grupo_dar_de_baja_empresa(uuid),
  api.grupo_empresas(), api.grupo_resumen_empresas(date, date), api.grupo_facturacion(), api.grupo_facturacion_totales()
  to authenticated;
