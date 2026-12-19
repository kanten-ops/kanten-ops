-- Correcciones del nivel de grupo tras la revisión de seguridad independiente (sobre 20270113000100, que no se edita).
--
--  1. Privacidad de los agregados: periodo de 7 a 62 días y no anterior a 62 días desde hoy; las horas salen solo si fichan al menos 3
--     personas distintas en el periodo (cuentan todas las que tienen tramos, también las que luego pasaron a baja o a temporal, de modo que una
--     baja no cambia el histórico ya consultado) y solo si la empresa tiene al menos 3 trabajadores activos; los tipos de incidencia y de
--     alerta con menos de 3 casos no se devuelven. Un solo criterio de población para el umbral: personas con fichajes en el periodo.
--  2. Puerta del módulo grupo (empresa fundadora) también en las tres lecturas de agregados y facturación. empresas() y las salidas
--     (salir, rechazar) siguen sin puerta.
--  3. Consentimiento informado: la invitación enseña la empresa fundadora y los datos que se compartirán; aceptar exige la versión vigente del
--     texto, que queda en la pertenencia y en la cadena de auditoría de la empresa.
--  4. Carreras: las funciones que cambian administradores o invitaciones bloquean la fila de la organización; una organización no queda con 0
--     administradores.
--  5. Auditoría del grupo encadenada por organización (seq, prev_hash, hash calculados en el servidor, con verificador), consultas deduplicadas
--     por función, empresa, administrador y rango de fechas, y contador por ventana de diez minutos con recuento y rango acumulados.
--  6. Un administrador de grupo nuevo entra solo cuando la cuenta invitada acepta; los motivos de rechazo de una invitación a una cuenta son uno
--     solo; la cuenta del administrador se revalida (existe y no es de plataforma) en cada llamada.
--  7. Las políticas de lectura de la empresa confirman el rol contra core.rol_usuario y exigen segundo factor.
--  8. La organización no se modifica; tampoco se reinvita en 30 días a una empresa cuya invitación caducó; como mucho 120 consultas de resumen
--     por hora y administrador.
-- Todo UPDATE y DELETE de las funciones lleva WHERE.

-- ---------------------------------------------------------------------------------------------
-- 1. Constantes, consentimiento y bloqueo
-- ---------------------------------------------------------------------------------------------
create function grupo.consentimiento_vigente() returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select 'grupo-v1' $$;

create function grupo.datos_compartidos() returns text[]
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select array[
  'Nombre de la empresa y fecha de alta en el grupo',
  'Número de trabajadores activos',
  'Horas fichadas del periodo, solo si fichan al menos 3 personas',
  'Incidencias y alertas abiertas por tipo, solo los tipos con al menos 3 casos',
  'Módulos activos',
  'Plan, modalidad, estado y total de la facturación de la empresa'] $$;

alter table grupo.pertenencia add column consentimiento text;
alter table grupo.pertenencia add constraint pertenencia_consentimiento check (estado <> 'activa' or consentimiento is not null) not valid;

create or replace function grupo.validar_pertenencia() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if new.id is distinct from old.id or new.organizacion_id is distinct from old.organizacion_id
     or new.tenant_id is distinct from old.tenant_id or new.invitada_en is distinct from old.invitada_en
     or new.invitada_por is distinct from old.invitada_por or new.caduca_en is distinct from old.caduca_en
     or (old.consentimiento is not null and new.consentimiento is distinct from old.consentimiento) then
    raise exception 'La pertenencia solo cambia de estado' using errcode = '42501';
  end if;
  if not ((old.estado = 'pendiente' and new.estado in ('activa', 'baja')) or (old.estado = 'activa' and new.estado = 'baja')) then
    raise exception 'Cambio de estado de pertenencia no permitido: % a %', old.estado, new.estado using errcode = '42501';
  end if;
  return new;
end
$$;

create function grupo.bloquear_org(p_org uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform 1 from grupo.organizacion o where o.id = p_org for no key update;
  if not found then
    raise exception 'La organización no existe' using errcode = '22023';
  end if;
end
$$;

-- Puerta del módulo sobre la empresa fundadora (D-082), con el error de siempre.
create function grupo.exigir_puerta(p_org uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform app.exigir_modulo_en((select o.tenant_fundador from grupo.organizacion o where o.id = p_org), 'grupo');
end
$$;

-- Seudónimo del administrador de la sesión, derivado de la empresa fundadora.
create function grupo.actor_grupo(p_org uuid) returns uuid
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select ledger.seudonimo_autor((select o.tenant_fundador from grupo.organizacion o where o.id = p_org), auth.uid()) $$;

-- La cuenta existe, no es de plataforma y sigue siendo administradora de su organización en este momento.
create or replace function grupo.exigir_admin_grupo() returns uuid
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid;
begin
  if auth.uid() is not null and app.tiene_mfa() and not app.es_superadmin(auth.uid()) then
    select a.organizacion_id into v_org
      from grupo.administrador a join auth.users u on u.id = a.user_id
     where a.user_id = auth.uid();
  end if;
  if v_org is null then
    raise exception 'Solo un administrador de grupo con segundo factor' using errcode = '42501';
  end if;
  return v_org;
end
$$;

-- Administrador de empresa de la sesión: segundo factor y rol confirmado contra la tabla de roles (para las políticas).
create function grupo.soy_admin_empresa() returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select app.soy_admin_con_mfa() and app.current_tenant_id() is not null and auth.uid() is not null
     and exists (select 1 from core.rol_usuario r where r.user_id = auth.uid() and r.tenant_id = app.current_tenant_id() and r.rol = 'admin_tenant')
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. La organización no se modifica; una organización no se queda sin administradores
-- ---------------------------------------------------------------------------------------------
create trigger no_modificar before update on grupo.organizacion for each row execute function ledger.rechazar_modificacion();

create function grupo.exigir_un_administrador() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if exists (select 1 from grupo.organizacion o where o.id = old.organizacion_id)
     and not exists (select 1 from grupo.administrador a where a.organizacion_id = old.organizacion_id) then
    raise exception 'Una organización no puede quedarse sin administrador de grupo' using errcode = '23514', detail = 'ultimo_administrador';
  end if;
  return null;
end
$$;
create trigger al_menos_un_administrador after delete on grupo.administrador for each row execute function grupo.exigir_un_administrador();

-- ---------------------------------------------------------------------------------------------
-- 3. Auditoría encadenada por organización
-- ---------------------------------------------------------------------------------------------
alter table grupo.auditoria add column seq bigint, add column prev_hash bytea, add column hash bytea;
alter table grupo.auditoria add constraint auditoria_cadena
  check ((seq is null) = (hash is null) and (hash is null) = (prev_hash is null)
         and (hash is null or (seq >= 1 and octet_length(hash) = 32 and octet_length(prev_hash) = 32)));
create unique index auditoria_seq_unica on grupo.auditoria (organizacion_id, seq) where seq is not null;
alter table grupo.auditoria drop constraint auditoria_accion_check;
alter table grupo.auditoria add constraint auditoria_accion_check
  check (accion in ('crear_organizacion', 'invitar_empresa', 'cancelar_invitacion', 'aceptar_invitacion', 'rechazar_invitacion',
                    'salir_del_grupo', 'baja_por_grupo', 'invitar_administrador', 'rechazar_administrador', 'anadir_administrador',
                    'retirar_administrador', 'consulta_agregada'));

create function grupo.genesis(p_org uuid) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select sha256(convert_to('OPS-GRUPO-GENESIS', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_org)) $$;

create function grupo.hash_auditoria(p_org uuid, p_seq bigint, p_prev bytea, p_en timestamptz, p_tenant uuid, p_origen text,
                                     p_accion text, p_actor uuid, p_detalle text) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('OPS-GRUPO-AUDIT-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_org) || int8send(p_seq) || p_prev
                || ledger.micros(p_en) || ledger.opt_uuid(p_tenant) || ledger.campo(p_origen) || ledger.campo(p_accion)
                || ledger.opt_uuid(p_actor) || ledger.campo(p_detalle))
$$;

-- Interna. Un bloqueo de aviso por organización, tomado siempre el último, serializa la cadena sin cruzarse con los bloqueos de fila.
create function grupo.escribir_auditoria(p_org uuid, p_tenant uuid, p_origen text, p_accion text, p_actor uuid, p_detalle jsonb) returns bigint
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_seq bigint;
  v_prev bytea;
  v_t timestamptz := clock_timestamp();
  v_det jsonb := coalesce(p_detalle, '{}'::jsonb);
begin
  perform pg_advisory_xact_lock(hashtextextended('grupo.auditoria:' || p_org::text, 0));
  select a.seq, a.hash into v_seq, v_prev from grupo.auditoria a
   where a.organizacion_id = p_org and a.seq is not null order by a.seq desc limit 1;
  if v_seq is null then
    v_seq := 0;
    v_prev := grupo.genesis(p_org);
  end if;
  v_seq := v_seq + 1;
  insert into grupo.auditoria (organizacion_id, tenant_id, origen, accion, actor, detalle, registrado_en, seq, prev_hash, hash)
  values (p_org, p_tenant, p_origen, p_accion, p_actor, v_det, v_t, v_seq, v_prev,
          grupo.hash_auditoria(p_org, v_seq, v_prev, v_t, p_tenant, p_origen, p_accion, p_actor, v_det::text));
  return v_seq;
end
$$;

create or replace function grupo.anotar(p_org uuid, p_tenant uuid, p_origen text, p_accion text, p_actor uuid, p_detalle jsonb) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform grupo.escribir_auditoria(p_org, p_tenant, p_origen, p_accion, p_actor, p_detalle);
end
$$;

-- Contador por ventana de diez minutos: recuento y rango acumulados de las consultas de cada administrador y función.
create table grupo.consulta_ventana (
  organizacion_id uuid not null references grupo.organizacion (id) on delete restrict,
  actor uuid not null,
  funcion text not null check (funcion ~ '^[a-z_]{3,60}$'),
  ventana timestamptz not null,
  n int not null check (n >= 1),
  desde_min date,
  hasta_max date,
  primary key (organizacion_id, actor, funcion, ventana)
);

-- Como máximo 120 consultas de resumen por hora y administrador.
create function grupo.limitar_consultas(p_org uuid, p_funcion text) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if (select coalesce(sum(c.n), 0) from grupo.consulta_ventana c
       where c.organizacion_id = p_org and c.actor = grupo.actor_grupo(p_org) and c.funcion = p_funcion
         and c.ventana > clock_timestamp() - interval '1 hour') >= 120 then
    raise exception 'Demasiadas consultas en la última hora' using errcode = 'P0001', detail = 'limite_consultas';
  end if;
end
$$;

create or replace function grupo.anotar_consulta(p_org uuid, p_funcion text, p_tenants uuid[], p_detalle jsonb) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := grupo.actor_grupo(p_org);
  v_ventana timestamptz := to_timestamp(floor(extract(epoch from clock_timestamp()) / 600) * 600);
  v_det jsonb := coalesce(p_detalle, '{}'::jsonb) || jsonb_build_object('funcion', p_funcion);
  v_desde date := nullif(p_detalle ->> 'desde', '')::date;
  v_hasta date := nullif(p_detalle ->> 'hasta', '')::date;
  t uuid;
begin
  insert into grupo.consulta_ventana (organizacion_id, actor, funcion, ventana, n, desde_min, hasta_max)
  values (p_org, v_actor, p_funcion, v_ventana, 1, v_desde, v_hasta)
  on conflict (organizacion_id, actor, funcion, ventana) do update
    set n = grupo.consulta_ventana.n + 1,
        desde_min = least(grupo.consulta_ventana.desde_min, excluded.desde_min),
        hasta_max = greatest(grupo.consulta_ventana.hasta_max, excluded.hasta_max);
  foreach t in array coalesce(p_tenants, '{}'::uuid[]) loop
    if not exists (select 1 from grupo.auditoria a
                    where a.organizacion_id = p_org and a.tenant_id = t and a.accion = 'consulta_agregada' and a.actor is not distinct from v_actor
                      and a.detalle = v_det and a.registrado_en > clock_timestamp() - interval '10 minutes') then
      perform grupo.escribir_auditoria(p_org, t, 'grupo', 'consulta_agregada', v_actor, v_det);
    end if;
  end loop;
end
$$;

create function grupo.verificar_auditoria() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  r record;
  v_prev bytea := grupo.genesis(v_org);
  v_esperada bigint := 1;
  v_n int := 0;
begin
  for r in select a.* from grupo.auditoria a where a.organizacion_id = v_org and a.seq is not null order by a.seq loop
    if r.seq <> v_esperada or r.prev_hash is distinct from v_prev
       or r.hash is distinct from grupo.hash_auditoria(r.organizacion_id, r.seq, r.prev_hash, r.registrado_en, r.tenant_id, r.origen, r.accion, r.actor, r.detalle::text) then
      return jsonb_build_object('ok', false, 'filas_verificadas', v_n, 'primera_rota', r.seq);
    end if;
    v_prev := r.hash;
    v_esperada := v_esperada + 1;
    v_n := v_n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'filas_verificadas', v_n, 'primera_rota', null);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Administradores de grupo: invitación y aceptación de la cuenta
-- ---------------------------------------------------------------------------------------------
create table grupo.invitacion_admin (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references grupo.organizacion (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'rechazada', 'caducada')),
  invitada_en timestamptz not null default clock_timestamp(),
  invitada_por uuid,
  caduca_en timestamptz not null,
  resuelta_en timestamptz,
  check (caduca_en > invitada_en),
  check ((estado = 'pendiente') = (resuelta_en is null))
);
create unique index invitacion_admin_pendiente_unica on grupo.invitacion_admin (organizacion_id, user_id) where estado = 'pendiente';
create index invitacion_admin_user_idx on grupo.invitacion_admin (user_id, estado);

create type grupo.invitacion_admin_recibida as (invitacion_id uuid, organizacion text, invitada_en timestamptz, caduca_en timestamptz);

-- Invita a una cuenta. Todos los motivos de rechazo dan el mismo error, para no revelar qué cuentas existen ni dónde administran.
create or replace function grupo.anadir_administrador(p_user uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_actor uuid := grupo.actor_grupo(v_org);
  v_fund uuid := (select o.tenant_fundador from grupo.organizacion o where o.id = v_org);
  v_id uuid;
begin
  perform grupo.bloquear_org(v_org);
  update grupo.invitacion_admin set estado = 'caducada', resuelta_en = now()
   where organizacion_id = v_org and estado = 'pendiente' and caduca_en <= now();
  if p_user is null or not exists (select 1 from auth.users u where u.id = p_user) or app.es_superadmin(p_user)
     or exists (select 1 from grupo.administrador a where a.user_id = p_user)
     or exists (select 1 from grupo.invitacion_admin i where i.organizacion_id = v_org and i.user_id = p_user and i.estado = 'pendiente') then
    raise exception 'No se puede invitar a esa cuenta' using errcode = '22023';
  end if;
  if (select count(*) from grupo.administrador a where a.organizacion_id = v_org)
     + (select count(*) from grupo.invitacion_admin i where i.organizacion_id = v_org and i.estado = 'pendiente') >= 10 then
    raise exception 'Una organización admite hasta 10 administradores de grupo, con las invitaciones pendientes' using errcode = 'P0001', detail = 'limite_administradores';
  end if;
  insert into grupo.invitacion_admin (organizacion_id, user_id, invitada_por, caduca_en)
  values (v_org, p_user, v_actor, clock_timestamp() + interval '14 days') returning id into v_id;
  perform grupo.anotar(v_org, null, 'grupo', 'invitar_administrador', v_actor, jsonb_build_object('cuenta', ledger.seudonimo_autor(v_fund, p_user)));
  return jsonb_build_object('estado', 'invitada', 'invitacion_id', v_id);
end
$$;

create function grupo.invitaciones_administrador() returns setof grupo.invitacion_admin_recibida
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if auth.uid() is null or not app.tiene_mfa() or app.es_superadmin(auth.uid()) then
    raise exception 'Se necesita una cuenta con segundo factor' using errcode = '42501';
  end if;
  return query
    select i.id, o.nombre, i.invitada_en, i.caduca_en
      from grupo.invitacion_admin i join grupo.organizacion o on o.id = i.organizacion_id
     where i.user_id = auth.uid() and i.estado = 'pendiente' and i.caduca_en > now()
     order by i.invitada_en, i.id;
end
$$;

create function grupo.aceptar_administrador(p_invitacion uuid) returns jsonb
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
  if (select count(*) from grupo.administrador a where a.organizacion_id = v_org) >= 10 then
    raise exception 'Una organización admite hasta 10 administradores de grupo' using errcode = 'P0001', detail = 'limite_administradores';
  end if;
  v_actor := ledger.seudonimo_autor((select o.tenant_fundador from grupo.organizacion o where o.id = v_org), v_user);
  insert into grupo.administrador (user_id, organizacion_id, creado_por) values (v_user, v_org, v_i.invitada_por);
  update grupo.invitacion_admin set estado = 'aceptada', resuelta_en = now() where id = v_i.id;
  perform grupo.anotar(v_org, null, 'grupo', 'anadir_administrador', v_actor, jsonb_build_object('cuenta', v_actor, 'invitacion', v_i.id));
  return jsonb_build_object('estado', 'administrador');
end
$$;

create function grupo.rechazar_administrador(p_invitacion uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_org uuid;
begin
  if v_user is null or not app.tiene_mfa() or app.es_superadmin(v_user) then
    raise exception 'Se necesita una cuenta con segundo factor' using errcode = '42501';
  end if;
  update grupo.invitacion_admin set estado = 'rechazada', resuelta_en = now()
   where id = p_invitacion and user_id = v_user and estado = 'pendiente'
  returning organizacion_id into v_org;
  if v_org is null then
    raise exception 'Invitación no encontrada' using errcode = '22023';
  end if;
  perform grupo.anotar(v_org, null, 'empresa', 'rechazar_administrador',
    ledger.seudonimo_autor((select o.tenant_fundador from grupo.organizacion o where o.id = v_org), v_user), jsonb_build_object('invitacion', p_invitacion));
  return jsonb_build_object('estado', 'rechazada');
end
$$;

create or replace function grupo.retirar_administrador(p_user uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_fund uuid := (select o.tenant_fundador from grupo.organizacion o where o.id = v_org);
  v_actor uuid := grupo.actor_grupo(v_org);
  v_n int;
begin
  perform grupo.bloquear_org(v_org);
  if p_user is null or not exists (select 1 from grupo.administrador a where a.user_id = p_user and a.organizacion_id = v_org) then
    raise exception 'Administrador no encontrado' using errcode = '22023';
  end if;
  if (select count(*) from grupo.administrador a where a.organizacion_id = v_org) <= 1 then
    raise exception 'No se puede retirar al último administrador de grupo' using errcode = 'P0001', detail = 'ultimo_administrador';
  end if;
  delete from grupo.administrador where user_id = p_user and organizacion_id = v_org;
  get diagnostics v_n = row_count;
  perform grupo.anotar(v_org, null, 'grupo', 'retirar_administrador', v_actor, jsonb_build_object('cuenta', ledger.seudonimo_autor(v_fund, p_user)));
  return jsonb_build_object('estado', 'retirado', 'filas', v_n);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Organización, invitaciones y bajas: bloqueo de la fila, consentimiento y reinvitación
-- ---------------------------------------------------------------------------------------------
create or replace function grupo.crear_organizacion(p_nombre text) returns jsonb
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
  insert into grupo.pertenencia (organizacion_id, tenant_id, estado, invitada_por, caduca_en, activa_desde, aceptada_por, consentimiento)
  values (v_org, v_tenant, 'activa', v_actor, clock_timestamp() + interval '14 days', now(), v_actor, grupo.consentimiento_vigente());
  insert into grupo.administrador (user_id, organizacion_id, creado_por) values (v_user, v_org, v_actor);
  perform grupo.anotar(v_org, v_tenant, 'empresa', 'crear_organizacion', v_actor,
    jsonb_build_object('nombre', v_nombre, 'consentimiento', grupo.consentimiento_vigente()));
  perform ledger.registrar_auditoria(v_tenant, v_actor, 'grupo.crear_organizacion', 'grupo.organizacion:' || v_org, null,
    jsonb_build_object('nombre', v_nombre, 'consentimiento', grupo.consentimiento_vigente())::text);
  return jsonb_build_object('estado', 'creada', 'organizacion_id', v_org, 'nombre', v_nombre);
end
$$;

create or replace function grupo.invitar_empresa(p_tenant uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_actor uuid := grupo.actor_grupo(v_org);
  v_id uuid;
begin
  perform grupo.bloquear_org(v_org);
  perform grupo.exigir_puerta(v_org);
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
                and ((p.baja_motivo = 'rechazada' and p.baja_en > now() - interval '30 days')
                     or (p.baja_motivo = 'caducada' and p.caduca_en > now() - interval '30 days'))) then
    raise exception 'La empresa rechazó o dejó caducar una invitación de este grupo hace menos de 30 días' using errcode = 'P0001', detail = 'invitacion_rechazada_reciente';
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

create or replace function grupo.cancelar_invitacion(p_pertenencia uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_actor uuid := grupo.actor_grupo(v_org);
  v_tenant uuid;
begin
  perform grupo.bloquear_org(v_org);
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

create or replace function grupo.dar_de_baja_empresa(p_pertenencia uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_actor uuid := grupo.actor_grupo(v_org);
  v_tenant uuid;
begin
  perform grupo.bloquear_org(v_org);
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

-- Consentimiento informado: qué grupo pide, quién lo fundó y qué datos se compartirán.
drop function api.grupo_invitaciones_recibidas();
drop function grupo.invitaciones_recibidas();
drop type grupo.invitacion_recibida;
create type grupo.invitacion_recibida as (
  pertenencia_id uuid, organizacion text, empresa_fundadora text, invitada_en timestamptz, caduca_en timestamptz,
  datos_compartidos text[], consentimiento_version text);

create function grupo.invitaciones_recibidas() returns setof grupo.invitacion_recibida
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := grupo.exigir_admin_empresa();
begin
  return query
    select p.id, o.nombre, f.nombre, p.invitada_en, p.caduca_en, grupo.datos_compartidos(), grupo.consentimiento_vigente()
      from grupo.pertenencia p
      join grupo.organizacion o on o.id = p.organizacion_id
      join core.tenant f on f.id = o.tenant_fundador
     where p.tenant_id = v_tenant and p.estado = 'pendiente' and p.caduca_en > now()
     order by p.invitada_en, p.id;
end
$$;

-- Aceptar exige la versión vigente del texto de consentimiento (se comprueba después de localizar la invitación, para no revelar nada antes).
drop function api.grupo_aceptar_invitacion(uuid);
drop function grupo.aceptar_invitacion(uuid);
create function grupo.aceptar_invitacion(p_pertenencia uuid, p_consentimiento text default null) returns jsonb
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
  if p_consentimiento is distinct from grupo.consentimiento_vigente() then
    raise exception 'Hay que aceptar la versión vigente del texto de consentimiento' using errcode = '22023', detail = 'consentimiento_requerido';
  end if;
  v_actor := ledger.seudonimo_autor(v_tenant, auth.uid());
  update grupo.pertenencia set estado = 'activa', activa_desde = now(), aceptada_por = v_actor, consentimiento = p_consentimiento where id = v_p.id;
  select o.nombre into v_nombre from grupo.organizacion o where o.id = v_p.organizacion_id;
  perform grupo.anotar(v_p.organizacion_id, v_tenant, 'empresa', 'aceptar_invitacion', v_actor,
    jsonb_build_object('pertenencia', v_p.id, 'consentimiento', p_consentimiento));
  perform ledger.registrar_auditoria(v_tenant, v_actor, 'grupo.aceptar_invitacion', 'grupo.pertenencia:' || v_p.id, null,
    jsonb_build_object('organizacion', v_nombre, 'consentimiento', p_consentimiento, 'datos', to_jsonb(grupo.datos_compartidos()))::text);
  return jsonb_build_object('estado', 'activa', 'pertenencia_id', v_p.id, 'organizacion', v_nombre, 'consentimiento', p_consentimiento);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Agregados con privacidad reforzada y facturación con puerta
-- ---------------------------------------------------------------------------------------------
create or replace function grupo.resumen_empresas(p_desde date, p_hasta date) returns setof grupo.resumen_empresa
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  r record;
  v grupo.resumen_empresa;
  v_seg numeric;
  v_n int;
  v_umbral int := grupo.umbral_privacidad();
  v_tenants uuid[] := '{}';
begin
  perform grupo.exigir_puerta(v_org);
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 62 or p_hasta - p_desde < 6
     or p_desde < current_date - 62 or p_hasta > current_date + 1 then
    raise exception 'El periodo debe durar de 7 a 63 días, no empezar antes de 62 días atrás y no acabar después de mañana' using errcode = '22023';
  end if;
  perform grupo.limitar_consultas(v_org, 'resumen_empresas');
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
    v.modulos_activos := (select coalesce(array_agg(m.modulo order by m.modulo), '{}'::text[])
                            from core.modulo_tenant m where m.tenant_id = r.t and m.activo);
    v_n := 0;
    v_seg := 0;
    if v.trabajadores_activos >= v_umbral then
      -- Personas con tramos que computan en el periodo, sea cual sea su estado actual: una baja posterior no cambia el histórico.
      select count(distinct w.id), coalesce(sum(q.duracion_s), 0) into v_n, v_seg
        from core.trabajador w
        cross join lateral (select horario.tz_sede(w.tenant_id, w.sede_id) as tz) z
        cross join lateral l1.tramos(w.tenant_id, w.worker_ref, p_desde::timestamp at time zone z.tz, (p_hasta + 1)::timestamp at time zone z.tz) q
       where w.tenant_id = r.t and q.computa and q.duracion_s is not null
         and exists (select 1 from ledger.evento e where e.tenant_id = w.tenant_id and e.worker_ref = w.worker_ref
                        and e.t_wall >= p_desde::timestamptz - interval '3 days' and e.t_wall < (p_hasta + 2)::timestamptz)
         and q.inicio >= p_desde::timestamp at time zone z.tz and q.inicio < (p_hasta + 1)::timestamp at time zone z.tz;
    end if;
    v.datos_suprimidos := v.trabajadores_activos < v_umbral or v_n < v_umbral;
    if v.datos_suprimidos then
      v.horas_fichadas := null;
      v.incidencias_abiertas := null;
      v.alertas_abiertas := null;
    else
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
                 group by i.tipo having count(*) >= v_umbral) y);
      v.alertas_abiertas := (
        select coalesce(jsonb_object_agg(y.tipo, y.n), '{}'::jsonb)
          from (select a.tipo, count(*)::int as n from ron.alerta a where a.tenant_id = r.t and a.estado = 'abierta'
                 group by a.tipo having count(*) >= v_umbral) y);
    end if;
    return next v;
  end loop;
  perform grupo.anotar_consulta(v_org, 'resumen_empresas', v_tenants, jsonb_build_object('desde', p_desde, 'hasta', p_hasta));
  return;
end
$$;

create or replace function grupo.facturacion_consolidada() returns setof grupo.fila_facturacion
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_tenants uuid[];
begin
  perform grupo.exigir_puerta(v_org);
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

create or replace function grupo.facturacion_totales() returns setof grupo.fila_total
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_tenants uuid[];
begin
  perform grupo.exigir_puerta(v_org);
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
-- 7. RLS: tablas nuevas y políticas de la empresa con segundo factor y rol confirmado
-- ---------------------------------------------------------------------------------------------
alter table grupo.consulta_ventana enable row level security;
alter table grupo.invitacion_admin enable row level security;
revoke all on all tables in schema grupo from public, anon, authenticated, service_role;
grant select on grupo.organizacion, grupo.pertenencia, grupo.administrador, grupo.auditoria, grupo.consulta_ventana, grupo.invitacion_admin to authenticated;

drop policy organizacion_leer on grupo.organizacion;
drop policy pertenencia_leer on grupo.pertenencia;
drop policy auditoria_leer on grupo.auditoria;
create policy organizacion_leer on grupo.organizacion for select to authenticated
  using (grupo.es_admin_de(id)
         or (grupo.soy_admin_empresa()
             and exists (select 1 from grupo.pertenencia p
                          where p.organizacion_id = organizacion.id and app.en_mi_tenant(p.tenant_id) and p.estado in ('pendiente', 'activa'))));
create policy pertenencia_leer on grupo.pertenencia for select to authenticated
  using (grupo.es_admin_de(organizacion_id) or (app.en_mi_tenant(tenant_id) and grupo.soy_admin_empresa()));
create policy auditoria_leer on grupo.auditoria for select to authenticated
  using (grupo.es_admin_de(organizacion_id) or (app.en_mi_tenant(tenant_id) and grupo.soy_admin_empresa()));
create policy consulta_ventana_leer on grupo.consulta_ventana for select to authenticated
  using (grupo.es_admin_de(organizacion_id));
create policy invitacion_admin_leer on grupo.invitacion_admin for select to authenticated
  using (grupo.es_admin_de(organizacion_id) or (user_id = auth.uid() and app.tiene_mfa()));

-- ---------------------------------------------------------------------------------------------
-- 8. Permisos de ejecución y envoltorios
-- ---------------------------------------------------------------------------------------------
create function api.grupo_invitaciones_recibidas() returns setof grupo.invitacion_recibida
language sql set search_path = pg_catalog, pg_temp as $$ select * from grupo.invitaciones_recibidas() $$;
create function api.grupo_aceptar_invitacion(p_pertenencia uuid, p_consentimiento text default null) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.aceptar_invitacion(p_pertenencia, p_consentimiento) $$;
create function api.grupo_invitaciones_administrador() returns setof grupo.invitacion_admin_recibida
language sql set search_path = pg_catalog, pg_temp as $$ select * from grupo.invitaciones_administrador() $$;
create function api.grupo_aceptar_administrador(p_invitacion uuid) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.aceptar_administrador(p_invitacion) $$;
create function api.grupo_rechazar_administrador(p_invitacion uuid) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.rechazar_administrador(p_invitacion) $$;
create function api.grupo_verificar_auditoria() returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.verificar_auditoria() $$;

revoke all on all functions in schema grupo from public, anon, authenticated, service_role;
grant execute on function
  grupo.es_admin_de(uuid), grupo.soy_admin_empresa(),
  grupo.crear_organizacion(text), grupo.anadir_administrador(uuid), grupo.retirar_administrador(uuid),
  grupo.invitar_empresa(uuid), grupo.cancelar_invitacion(uuid), grupo.invitaciones_recibidas(), grupo.aceptar_invitacion(uuid, text),
  grupo.rechazar_invitacion(uuid), grupo.salir_del_grupo(), grupo.dar_de_baja_empresa(uuid), grupo.empresas(),
  grupo.resumen_empresas(date, date), grupo.facturacion_consolidada(), grupo.facturacion_totales(),
  grupo.invitaciones_administrador(), grupo.aceptar_administrador(uuid), grupo.rechazar_administrador(uuid), grupo.verificar_auditoria()
  to authenticated;

revoke all on function
  api.grupo_invitaciones_recibidas(), api.grupo_aceptar_invitacion(uuid, text), api.grupo_invitaciones_administrador(),
  api.grupo_aceptar_administrador(uuid), api.grupo_rechazar_administrador(uuid), api.grupo_verificar_auditoria()
  from public, anon, authenticated, service_role;
grant execute on function
  api.grupo_invitaciones_recibidas(), api.grupo_aceptar_invitacion(uuid, text), api.grupo_invitaciones_administrador(),
  api.grupo_aceptar_administrador(uuid), api.grupo_rechazar_administrador(uuid), api.grupo_verificar_auditoria()
  to authenticated;
