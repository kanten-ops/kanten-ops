-- Funciones de servidor que la interfaz del grupo y de la consola de plataforma ya llaman y que no existían.
-- Diseño en docs/diseno/NIVEL_DE_GRUPO.md. No cambia ninguna tabla de negocio, ninguna política existente ni el hook de acceso.
--
-- Reglas que esta migración impone:
--  1. Nivel de grupo (esquema grupo, envoltorios api.grupo_*): estado de la empresa en su grupo, organización del administrador de grupo,
--     lista de administradores (cuentas activas e invitadas, sin correos), lectura de la auditoría del grupo con la verificación de su
--     cadena de hashes, y las consultas agregadas que el grupo ha hecho sobre la empresa de quien pregunta. La organización sale siempre de
--     la cuenta firmada (grupo.exigir_admin_grupo) y la empresa del claim (grupo.exigir_admin_empresa): ninguna función recibe una
--     organización ni un tenant propio. Ninguna escribe en grupo.
--  2. Cuenta que solo administra un grupo (sin fila en core.rol_usuario): api.grupo_perfil es su equivalente de plataforma_perfil. El hook
--     de acceso NO cambia: sin rol no emite tenant ni rol, de modo que esa cuenta no lee nada de ninguna empresa (la RLS y las funciones
--     de negocio no le dan nada) y api.mi_perfil sigue contestando 42501 para ella. La zona de grupo sale de las funciones api.grupo_*.
--  3. Sesiones de soporte (api.soporte_*): la regla de core.sesion_soporte no cambia. La sesión la abre el administrador del cliente con
--     segundo factor (el consentimiento es suyo) y nombra al agente, que debe ser superadministrador; el superadministrador NO se abre una
--     sesión a sí mismo (prueba 01 ya lo exige para la tabla y aquí también para la función). Lleva motivo, ticket, de 1 a 8 horas, y cada
--     apertura, cierre y lectura queda en core.sesion_soporte (solo inserción) y en la cadena de auditoría de la empresa
--     (ledger.registrar_auditoria). El resumen devuelve solo nombre, número de sedes, trabajadores activos, módulos activos y la última
--     actividad: lo mismo que las políticas de soporte ya abren y lo que el panel de plataforma ya ve, sin datos de personas.
--  4. api.plataforma_auditoria lee de la cadena de auditoría de cada empresa solo las filas de plataforma y de soporte, sin los textos
--     de antes y después, paginadas.
--  5. api.plataforma_empresas_plan da el plan y el estado de todas las empresas, no solo las del plan Gratis. api.plataforma_buscar_cuenta
--     busca una cuenta por correo para el alta: solo el superadministrador con segundo factor, con tope por hora, y quien no lo es recibe el
--     mismo 42501 sin que se haya mirado nada (no se revela si un correo existe).
--  6. Toda tabla nueva lleva RLS y política. Todo UPDATE y DELETE de las funciones lleva WHERE (pg-safeupdate).
--  7. La política de lectura de grupo.invitacion_admin (20270116000100) llamaba a auth.uid() sin envolverla en (select ...): se vuelve a
--     crear igual, con la llamada envuelta, para que la vigilancia del aviso auth_rls_initplan (prueba 24_politicas_initplan) pase.

-- ---------------------------------------------------------------------------------------------
-- 1. Nivel de grupo: lecturas de la empresa y del administrador de grupo
-- ---------------------------------------------------------------------------------------------

-- A qué grupo pertenece la empresa del administrador de empresa de la sesión (segundo factor y rol confirmado contra la tabla de roles).
-- No devuelve nada de las demás empresas del grupo.
create function grupo.mi_estado() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := grupo.exigir_admin_empresa();
  v_pendientes int;
  v_p record;
begin
  select count(*)::int into v_pendientes
    from grupo.pertenencia p where p.tenant_id = v_tenant and p.estado = 'pendiente' and p.caduca_en > now();
  select p.id as pertenencia_id, p.activa_desde, p.consentimiento, o.id as org_id, o.nombre as organizacion,
         f.nombre as fundadora, (o.tenant_fundador = v_tenant) as es_fundadora
    into v_p
    from grupo.pertenencia p
    join grupo.organizacion o on o.id = p.organizacion_id
    join core.tenant f on f.id = o.tenant_fundador
   where p.tenant_id = v_tenant and p.estado = 'activa';
  if not found then
    return jsonb_build_object('estado', 'sin_grupo', 'organizacion', null, 'activa_desde', null,
                              'invitaciones_pendientes', v_pendientes);
  end if;
  return jsonb_build_object(
    'estado', 'activa',
    'organizacion', jsonb_build_object('id', v_p.org_id, 'nombre', v_p.organizacion, 'empresa_fundadora', v_p.fundadora),
    'activa_desde', v_p.activa_desde,
    'es_fundadora', v_p.es_fundadora,
    'consentimiento', v_p.consentimiento,
    'invitaciones_pendientes', v_pendientes);
end
$$;

-- La organización del administrador de grupo. El nombre de la empresa fundadora solo sale mientras esa empresa sigue activa en el grupo.
create function grupo.mi_organizacion() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
begin
  return (
    select jsonb_build_object(
      'id', o.id, 'nombre', o.nombre, 'creada_en', o.creada_en,
      'empresa_fundadora', (select f.nombre from core.tenant f
                             where f.id = o.tenant_fundador
                               and exists (select 1 from grupo.pertenencia p
                                            where p.organizacion_id = o.id and p.tenant_id = o.tenant_fundador and p.estado = 'activa')),
      'empresas_activas', (select count(*) from grupo.pertenencia p where p.organizacion_id = o.id and p.estado = 'activa'),
      'invitaciones_pendientes', (select count(*) from grupo.pertenencia p
                                   where p.organizacion_id = o.id and p.estado = 'pendiente' and p.caduca_en > now()),
      'administradores', (select count(*) from grupo.administrador a where a.organizacion_id = o.id),
      'invitaciones_administrador_pendientes', (select count(*) from grupo.invitacion_admin i
                                                  where i.organizacion_id = o.id and i.estado = 'pendiente' and i.caduca_en > now()),
      'consentimiento_vigente', grupo.consentimiento_vigente(),
      'datos_compartidos', to_jsonb(grupo.datos_compartidos()),
      'umbral_privacidad', grupo.umbral_privacidad())
      from grupo.organizacion o
     where o.id = v_org);
end
$$;

-- Administradores de la organización: cuentas activas y cuentas con invitación vigente. Sin correos ni nombres: solo el identificador de la
-- cuenta, que es lo que necesita retirar_administrador, y si es la propia sesión.
create function grupo.administradores() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('cuenta', x.cuenta, 'estado', x.estado, 'desde', x.desde, 'caduca_en', x.caduca_en, 'soy_yo', x.soy_yo)
                     order by x.estado, x.desde, x.cuenta)
      from (
        select a.user_id as cuenta, 'activo'::text as estado, a.creado_en as desde, null::timestamptz as caduca_en,
               (a.user_id = auth.uid()) as soy_yo
          from grupo.administrador a where a.organizacion_id = v_org
        union all
        select i.user_id, 'invitado'::text, i.invitada_en, i.caduca_en, false
          from grupo.invitacion_admin i
         where i.organizacion_id = v_org and i.estado = 'pendiente' and i.caduca_en > now()) x), '[]'::jsonb);
end
$$;

-- Auditoría del grupo, de la más reciente a la más antigua, con la verificación de toda la cadena de hashes de la organización. El nombre de la
-- empresa solo sale mientras está activa. No se anota la lectura: leer la auditoría no es una consulta sobre ninguna empresa.
create function grupo.leer_auditoria(p_desde timestamptz default null, p_hasta timestamptz default null,
                                     p_limite int default 100, p_desplazamiento int default 0) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_org uuid := grupo.exigir_admin_grupo();
  v_verif jsonb;
  v_total bigint;
  v_filas jsonb;
begin
  if p_limite is null or p_limite < 1 or p_limite > 200 or p_desplazamiento is null or p_desplazamiento < 0 or p_desplazamiento > 100000 then
    raise exception 'Paginación no válida: de 1 a 200 filas y un desplazamiento de hasta 100000' using errcode = '22023';
  end if;
  if p_desde is not null and p_hasta is not null and (p_hasta <= p_desde or p_hasta - p_desde > interval '366 days') then
    raise exception 'El periodo debe ser positivo y de hasta 366 días' using errcode = '22023';
  end if;
  v_verif := grupo.verificar_auditoria();
  select count(*) into v_total from grupo.auditoria a
   where a.organizacion_id = v_org and (p_desde is null or a.registrado_en >= p_desde) and (p_hasta is null or a.registrado_en < p_hasta);
  select coalesce(jsonb_agg(jsonb_build_object(
           'seq', y.seq, 'registrado_en', y.registrado_en, 'tenant_id', y.tenant_id, 'empresa', y.empresa, 'origen', y.origen,
           'accion', y.accion, 'actor', y.actor, 'detalle', y.detalle, 'hash', y.hash, 'prev_hash', y.prev_hash) order by y.ord desc), '[]'::jsonb)
    into v_filas
    from (
      select a.seq, a.registrado_en, a.tenant_id, a.origen, a.accion, a.actor, a.detalle, encode(a.hash, 'hex') as hash,
             encode(a.prev_hash, 'hex') as prev_hash, a.id as ord,
             (select t.nombre from core.tenant t
               where t.id = a.tenant_id
                 and exists (select 1 from grupo.pertenencia p where p.organizacion_id = a.organizacion_id and p.tenant_id = a.tenant_id and p.estado = 'activa')) as empresa
        from grupo.auditoria a
       where a.organizacion_id = v_org and (p_desde is null or a.registrado_en >= p_desde) and (p_hasta is null or a.registrado_en < p_hasta)
       order by a.id desc
       offset p_desplazamiento limit p_limite) y;
  return jsonb_build_object('verificacion', v_verif, 'total', v_total, 'filas', v_filas);
end
$$;

-- Lo que el grupo ha consultado sobre la empresa de quien pregunta, también después de salir del grupo. Solo las filas que nombran a esta
-- empresa: nunca las consultas sobre otras empresas ni el autor.
create function grupo.consultas_sobre_mi_empresa(p_limite int default 100, p_desplazamiento int default 0) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := grupo.exigir_admin_empresa();
begin
  if p_limite is null or p_limite < 1 or p_limite > 200 or p_desplazamiento is null or p_desplazamiento < 0 or p_desplazamiento > 100000 then
    raise exception 'Paginación no válida: de 1 a 200 filas y un desplazamiento de hasta 100000' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'registrado_en', y.registrado_en, 'organizacion', y.organizacion, 'funcion', y.detalle ->> 'funcion',
             'desde', y.detalle ->> 'desde', 'hasta', y.detalle ->> 'hasta') order by y.id desc)
      from (
        select a.id, a.registrado_en, a.detalle, o.nombre as organizacion
          from grupo.auditoria a join grupo.organizacion o on o.id = a.organizacion_id
         where a.tenant_id = v_tenant and a.accion = 'consulta_agregada'
         order by a.id desc
         offset p_desplazamiento limit p_limite) y), '[]'::jsonb);
end
$$;

-- Perfil de una cuenta de administrador de grupo, también la que no tiene empresa. Equivale a api.plataforma_perfil: con una cuenta sin fila en
-- core.rol_usuario el token no lleva tenant ni rol, api.mi_perfil contesta 42501 y la interfaz pide este perfil. No da ningún acceso: solo
-- dice quién es y, con segundo factor, a qué organización pertenece.
create function grupo.perfil() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_org uuid;
  v_nombre text;
  v_mfa boolean;
begin
  if v_user is null or app.claims() = '{}'::jsonb or app.es_superadmin(v_user) then
    raise exception 'Solo un administrador de grupo' using errcode = '42501';
  end if;
  select a.organizacion_id into v_org from grupo.administrador a where a.user_id = v_user;
  if v_org is null then
    raise exception 'Solo un administrador de grupo' using errcode = '42501';
  end if;
  v_mfa := app.tiene_mfa();
  if v_mfa then
    select o.nombre into v_nombre from grupo.organizacion o where o.id = v_org;
  end if;
  return jsonb_build_object(
    'usuario', v_user, 'rol', 'admin_grupo', 'mfa', v_mfa,
    'tenant', jsonb_build_object('id', null, 'nombre', coalesce(v_nombre, 'Grupo')),
    'organizacion', case when v_mfa then jsonb_build_object('id', v_org, 'nombre', v_nombre) end,
    'tiene_empresa', exists (select 1 from core.rol_usuario r where r.user_id = v_user),
    'sedes', '[]'::jsonb, 'trabajadores', '[]'::jsonb, 'modulos', '[]'::jsonb);
end
$$;

revoke all on function
  grupo.mi_estado(), grupo.mi_organizacion(), grupo.administradores(), grupo.leer_auditoria(timestamptz, timestamptz, int, int),
  grupo.consultas_sobre_mi_empresa(int, int), grupo.perfil()
  from public, anon, authenticated, service_role;
grant execute on function
  grupo.mi_estado(), grupo.mi_organizacion(), grupo.administradores(), grupo.leer_auditoria(timestamptz, timestamptz, int, int),
  grupo.consultas_sobre_mi_empresa(int, int), grupo.perfil()
  to authenticated;

create function api.grupo_mi_estado() returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.mi_estado() $$;
create function api.grupo_mi_organizacion() returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.mi_organizacion() $$;
create function api.grupo_administradores() returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.administradores() $$;
create function api.grupo_auditoria(p_desde timestamptz default null, p_hasta timestamptz default null,
                                    p_limite int default 100, p_desplazamiento int default 0) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.leer_auditoria(p_desde, p_hasta, p_limite, p_desplazamiento) $$;
create function api.grupo_consultas_sobre_mi_empresa(p_limite int default 100, p_desplazamiento int default 0) returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.consultas_sobre_mi_empresa(p_limite, p_desplazamiento) $$;
create function api.grupo_perfil() returns jsonb
language sql set search_path = pg_catalog, pg_temp as $$ select grupo.perfil() $$;

revoke all on function
  api.grupo_mi_estado(), api.grupo_mi_organizacion(), api.grupo_administradores(), api.grupo_auditoria(timestamptz, timestamptz, int, int),
  api.grupo_consultas_sobre_mi_empresa(int, int), api.grupo_perfil()
  from public, anon, authenticated, service_role;
grant execute on function
  api.grupo_mi_estado(), api.grupo_mi_organizacion(), api.grupo_administradores(), api.grupo_auditoria(timestamptz, timestamptz, int, int),
  api.grupo_consultas_sobre_mi_empresa(int, int), api.grupo_perfil()
  to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2. Sesiones de soporte
-- ---------------------------------------------------------------------------------------------

-- Interna (no la ejecuta ningún rol de la API): administrador de la empresa de la sesión, con segundo factor y rol confirmado contra la tabla de
-- roles. Es quien da el consentimiento de una sesión de soporte.
create function plataforma.exigir_admin_cliente() returns uuid
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_tenant uuid := app.current_tenant_id();
begin
  if v_user is null or v_tenant is null or not app.soy_admin_con_mfa()
     or not exists (select 1 from core.rol_usuario r where r.user_id = v_user and r.tenant_id = v_tenant and r.rol = 'admin_tenant') then
    raise exception 'Solo el administrador de la empresa, con segundo factor, da el consentimiento de una sesión de soporte'
      using errcode = '42501', detail = 'consentimiento_del_cliente';
  end if;
  return v_tenant;
end
$$;
revoke all on function plataforma.exigir_admin_cliente() from public, anon, authenticated, service_role;

-- El administrador de la empresa abre una sesión de soporte para un agente (un superadministrador de plataforma). p_tenant debe ser su propia
-- empresa: se confirma contra el claim firmado y nunca elige a otra. La sesión empieza ahora, dura de 1 a 8 horas, lleva motivo y ticket, y se
-- anota en core.sesion_soporte (solo inserción) y en la cadena de auditoría de la empresa. Una empresa no abre más de 20 sesiones al día.
create function api.soporte_abrir(p_tenant uuid, p_motivo text, p_ticket text, p_agente uuid, p_horas int default 2) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_tenant uuid := plataforma.exigir_admin_cliente();
  v_motivo text := plataforma.texto_limpio(p_motivo, 10, 500, 'Motivo');
  v_ticket text := plataforma.texto_limpio(p_ticket, 3, 60, 'Ticket');
  v_id uuid;
  v_inicio timestamptz;
  v_fin timestamptz;
begin
  if p_tenant is distinct from v_tenant then
    raise exception 'Solo el administrador de la empresa, con segundo factor, da el consentimiento de una sesión de soporte'
      using errcode = '42501', detail = 'consentimiento_del_cliente';
  end if;
  if p_horas is null or p_horas < 1 or p_horas > 8 then
    raise exception 'Una sesión de soporte dura de 1 a 8 horas' using errcode = '22023', detail = 'duracion_no_valida';
  end if;
  if p_agente is null or not app.es_superadmin(p_agente) then
    raise exception 'El agente de soporte no es válido' using errcode = '22023', detail = 'agente_no_valido';
  end if;
  perform ledger.bloquear_tenant(v_tenant);
  if (select count(*) from core.sesion_soporte s where s.tenant_id = v_tenant and s.inicio > now() - interval '24 hours') >= 20 then
    raise exception 'Demasiadas sesiones de soporte abiertas en 24 horas' using errcode = 'P0001', detail = 'limite_sesiones';
  end if;
  insert into core.sesion_soporte (tenant_id, agente, ticket, motivo, consentimiento_por, fin)
  values (v_tenant, p_agente, v_ticket, v_motivo, v_user, now() + make_interval(hours => p_horas))
  returning id, inicio, fin into v_id, v_inicio, v_fin;
  perform ledger.registrar_auditoria(v_tenant, ledger.seudonimo_autor(v_tenant, v_user), 'soporte.abrir', 'core.sesion_soporte:' || v_id, null,
    jsonb_build_object('agente', ledger.seudonimo_autor(v_tenant, p_agente), 'ticket', v_ticket, 'motivo', v_motivo,
                       'inicio', v_inicio, 'fin', v_fin)::text);
  return jsonb_build_object('estado', 'abierta', 'sesion_id', v_id, 'inicio', v_inicio, 'fin', v_fin, 'ticket', v_ticket);
end
$$;

-- Cierra una sesión antes de que caduque: la cierra el agente (reduce su propio acceso) o el administrador de la empresa. Una sesión que no es
-- de quien pregunta contesta lo mismo que una que no existe. Cerrar una ya cerrada o caducada no escribe nada.
create function api.soporte_cerrar(p_sesion uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  s core.sesion_soporte%rowtype;
  v_hallada boolean;
  v_agente boolean := false;
  v_cliente boolean := false;
begin
  select x.* into s from core.sesion_soporte x where x.id = p_sesion;
  v_hallada := found;
  if v_hallada then
    v_agente := s.agente = v_user and coalesce(app.current_rol() = 'superadmin', false) and app.tiene_mfa()
                and app.current_tenant_id() is null and app.es_superadmin(v_user);
    v_cliente := app.en_mi_tenant(s.tenant_id) and app.soy_admin_con_mfa()
                 and exists (select 1 from core.rol_usuario r where r.user_id = v_user and r.tenant_id = s.tenant_id and r.rol = 'admin_tenant');
  end if;
  if not v_hallada or not (v_agente or v_cliente) then
    raise exception 'Sesión de soporte no encontrada' using errcode = '22023';
  end if;
  perform ledger.bloquear_tenant(s.tenant_id);
  if exists (select 1 from core.sesion_soporte_cierre c where c.sesion_id = s.id) then
    return jsonb_build_object('estado', 'ya_cerrada', 'sesion_id', s.id);
  end if;
  if now() >= s.fin then
    return jsonb_build_object('estado', 'caducada', 'sesion_id', s.id);
  end if;
  insert into core.sesion_soporte_cierre (sesion_id, tenant_id, cerrada_por) values (s.id, s.tenant_id, v_user);
  perform ledger.registrar_auditoria(s.tenant_id, ledger.seudonimo_autor(s.tenant_id, v_user), 'soporte.cerrar', 'core.sesion_soporte:' || s.id, null,
    jsonb_build_object('por', case when v_cliente then 'empresa' else 'agente' end)::text);
  return jsonb_build_object('estado', 'cerrada', 'sesion_id', s.id);
end
$$;

-- Las sesiones de soporte de las que el superadministrador es agente, las más recientes primero (hasta 200). Ninguna lleva datos de la empresa.
create function api.soporte_sesiones() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := plataforma.exigir_superadmin();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', y.id, 'tenant_id', y.tenant_id, 'empresa', y.empresa, 'ticket', y.ticket, 'motivo', y.motivo, 'inicio', y.inicio,
             'fin', y.fin, 'consentimiento_en', y.consentimiento_en, 'cerrada_en', y.cerrada_en, 'agente_soy_yo', true)
             order by y.inicio desc, y.id)
      from (
        select s.id, s.tenant_id, t.nombre as empresa, s.ticket, s.motivo, s.inicio, s.fin, s.consentimiento_en, c.cerrada_en
          from core.sesion_soporte s
          join core.tenant t on t.id = s.tenant_id
          left join core.sesion_soporte_cierre c on c.sesion_id = s.id
         where s.agente = v_user
         order by s.inicio desc, s.id
         limit 200) y), '[]'::jsonb);
end
$$;

-- Resumen de una empresa con una sesión de soporte abierta del propio agente. Sin sesión abierta (inexistente, de otro agente, caducada o
-- cerrada) no devuelve nada, con un único error. Solo nombre, número de sedes, trabajadores activos, módulos activos y última actividad:
-- ninguna persona. Cada lectura queda en la cadena de auditoría de la empresa.
create function api.soporte_resumen(p_sesion uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := plataforma.exigir_superadmin();
  s core.sesion_soporte%rowtype;
begin
  select x.* into s from core.sesion_soporte x where x.id = p_sesion and x.agente = v_user;
  if not found or not (now() >= s.inicio and now() < s.fin)
     or exists (select 1 from core.sesion_soporte_cierre c where c.sesion_id = s.id)
     or not app.soporte_abierto(s.tenant_id) then
    raise exception 'La sesión de soporte no está abierta' using errcode = '42501', detail = 'soporte_no_abierto';
  end if;
  perform ledger.registrar_auditoria(s.tenant_id, ledger.seudonimo_autor(s.tenant_id, v_user), 'soporte.leer', 'core.sesion_soporte:' || s.id, null,
    jsonb_build_object('ticket', s.ticket, 'consulta', 'resumen')::text);
  return jsonb_build_object(
    'empresa', (select t.nombre from core.tenant t where t.id = s.tenant_id),
    'sedes', (select count(*)::int from core.sede x where x.tenant_id = s.tenant_id),
    'trabajadores_activos', cobro.trabajadores_activos(s.tenant_id),
    'modulos_activos', (select coalesce(jsonb_agg(m.modulo order by m.modulo), '[]'::jsonb)
                          from core.modulo_tenant m where m.tenant_id = s.tenant_id and m.activo),
    'ultima_actividad', cobro.ultima_actividad(s.tenant_id));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 3. Auditoría de plataforma
-- ---------------------------------------------------------------------------------------------

-- Para leer solo las filas de plataforma y de soporte sin recorrer la cadena entera de cada empresa. La consulta repite estas expresiones.
create index auditoria_admin_plataforma_idx on ledger.auditoria_admin (registrado_en desc)
  where left(accion, 11) = 'plataforma.' or left(accion, 8) = 'soporte.';

-- Acciones de plataforma y de soporte registradas en las cadenas de auditoría de las empresas, paginadas (de 1 a 500 filas, de 0 a 10000 de
-- desplazamiento, un periodo de hasta 366 días: sin fechas, los últimos 30 días). No devuelve los textos de antes y después ni nada de negocio:
-- cuándo, empresa, acción, objeto y autor seudonimizado. El identificador de fila es la posición en el orden de la consulta.
create function api.plataforma_auditoria(p_tenant uuid default null, p_desde timestamptz default null, p_hasta timestamptz default null,
                                         p_limite int default 200, p_desplazamiento int default 0) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_hasta timestamptz := coalesce(p_hasta, now() + interval '1 day');
  v_desde timestamptz := coalesce(p_desde, coalesce(p_hasta, now()) - interval '30 days');
begin
  perform plataforma.exigir_superadmin();
  if p_limite is null or p_limite < 1 or p_limite > 500 or p_desplazamiento is null or p_desplazamiento < 0 or p_desplazamiento > 10000 then
    raise exception 'Paginación no válida: de 1 a 500 filas y un desplazamiento de hasta 10000' using errcode = '22023';
  end if;
  if v_hasta <= v_desde or v_hasta - v_desde > interval '366 days' then
    raise exception 'El periodo debe ser positivo y de hasta 366 días' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', p_desplazamiento + y.n, 'cuando', y.registrado_en, 'tenant_id', y.tenant_id, 'empresa', y.empresa, 'accion', y.accion,
             'objeto', y.objeto, 'actor', y.actor, 'origen', y.origen) order by y.n)
      from (
        select row_number() over (order by z.registrado_en desc, z.tenant_id, z.seq desc) as n, z.*,
               case when left(z.accion, 11) = 'plataforma.' then 'plataforma'
                    when z.accion = 'soporte.abrir' then 'empresa'
                    when z.accion = 'soporte.cerrar' and (z.despues::jsonb ->> 'por') = 'empresa' then 'empresa'
                    else 'soporte' end as origen,
               (select t.nombre from core.tenant t where t.id = z.tenant_id) as empresa
          from (
            select a.tenant_id, a.seq, a.registrado_en, a.actor, a.accion, a.objeto, a.despues
              from ledger.auditoria_admin a
             where (left(a.accion, 11) = 'plataforma.' or left(a.accion, 8) = 'soporte.')
               and a.registrado_en >= v_desde and a.registrado_en < v_hasta
               and (p_tenant is null or a.tenant_id = p_tenant)
             order by a.registrado_en desc, a.tenant_id, a.seq desc
             offset p_desplazamiento limit p_limite) z) y), '[]'::jsonb);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Lista de empresas con su plan y búsqueda de cuenta para el alta
-- ---------------------------------------------------------------------------------------------

-- Todas las empresas, no solo las del plan Gratis. estado: activa, prueba, durmiente o lista_espera (plan Gratis), de_pago (cualquier otro plan)
-- o sin_datos (sin fila de plan). Solo recuentos y fechas: ningún dato de negocio.
create function api.plataforma_empresas_plan() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform plataforma.exigir_superadmin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'tenant_id', t.id, 'nombre', t.nombre, 'pais', t.pais, 'creada_en', t.creado_en,
             'sedes', (select count(*)::int from core.sede x where x.tenant_id = t.id),
             'plan', p.plan, 'modalidad', p.modalidad,
             'estado', case when p.tenant_id is null then 'sin_datos'
                            when p.plan <> 'gratis' then 'de_pago'
                            else coalesce(p.estado_gratis, 'sin_datos') end,
             'estado_gratis', case when p.plan = 'gratis' then p.estado_gratis end,
             'motivo', case when p.plan = 'gratis' then p.motivo end,
             'estado_suscripcion', s.estado,
             'trabajadores', cobro.trabajadores_activos(t.id),
             'ultima_actividad', cobro.ultima_actividad(t.id)) order by t.nombre, t.id)
      from core.tenant t
      left join cobro.plan_tenant p on p.tenant_id = t.id
      left join cobro.suscripcion s on s.tenant_id = t.id), '[]'::jsonb);
end
$$;

-- Registro de las búsquedas de cuenta por correo: quién y cuándo, con la huella del correo y no el correo. Es el límite de frecuencia y el rastro.
-- Solo inserción. Ningún rol de la API lo lee ni lo escribe: lo usa la función (la política no deja pasar a nadie).
create table plataforma.busqueda_cuenta (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  huella bytea not null check (octet_length(huella) = 32),
  buscada_en timestamptz not null default clock_timestamp()
);
create index busqueda_cuenta_user_idx on plataforma.busqueda_cuenta (user_id, buscada_en);
create trigger solo_insercion_fila before update or delete on plataforma.busqueda_cuenta
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on plataforma.busqueda_cuenta
  for each statement execute function ledger.rechazar_modificacion();
alter table plataforma.busqueda_cuenta enable row level security;
revoke all on plataforma.busqueda_cuenta from public, anon, authenticated, service_role;
create policy busqueda_cuenta_leer on plataforma.busqueda_cuenta for select to authenticated using (false);

-- Busca una cuenta por su correo exacto para dar de alta una empresa con ella como administradora. Solo el superadministrador con segundo
-- factor: cualquier otra sesión recibe 42501 antes de mirar nada, de modo que no sabe si el correo existe. Hasta 30 búsquedas por hora y
-- superadministrador. No devuelve el correo ni ningún dato de la cuenta, solo si existe, su identificador y si está libre para el alta.
create function api.plataforma_buscar_cuenta(p_correo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := plataforma.exigir_superadmin();
  v_correo text := altas.norm_correo(p_correo);
  v_id uuid;
  v_confirmada boolean;
  v_rol boolean;
begin
  if (select count(*) from plataforma.busqueda_cuenta b where b.user_id = v_user and b.buscada_en > clock_timestamp() - interval '1 hour') >= 30 then
    raise exception 'Demasiadas búsquedas de cuenta en la última hora' using errcode = 'P0001', detail = 'limite_busquedas';
  end if;
  if not altas.correo_valido(v_correo) then
    raise exception 'Correo no válido' using errcode = '22023';
  end if;
  -- Un correo mal formado no cuenta (el error deshace la transacción) y no se mira nada; cada búsqueda válida deja su fila.
  insert into plataforma.busqueda_cuenta (user_id, huella) values (v_user, sha256(convert_to(v_correo, 'UTF8')));
  select u.id, u.email_confirmed_at is not null into v_id, v_confirmada
    from auth.users u where lower(u.email) = v_correo order by u.id limit 1;
  if v_id is null then
    return jsonb_build_object('existe', false, 'usuario', null, 'confirmada', null, 'tiene_rol', null, 'libre_para_alta', false);
  end if;
  v_rol := exists (select 1 from core.rol_usuario r where r.user_id = v_id);
  return jsonb_build_object('existe', true, 'usuario', v_id, 'confirmada', v_confirmada, 'tiene_rol', v_rol,
                            'libre_para_alta', not v_rol);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Permisos de ejecución de la API
-- ---------------------------------------------------------------------------------------------
revoke all on function
  api.soporte_abrir(uuid, text, text, uuid, int), api.soporte_cerrar(uuid), api.soporte_sesiones(), api.soporte_resumen(uuid),
  api.plataforma_auditoria(uuid, timestamptz, timestamptz, int, int), api.plataforma_empresas_plan(), api.plataforma_buscar_cuenta(text)
  from public, anon, authenticated, service_role;
grant execute on function
  api.soporte_abrir(uuid, text, text, uuid, int), api.soporte_cerrar(uuid), api.soporte_sesiones(), api.soporte_resumen(uuid),
  api.plataforma_auditoria(uuid, timestamptz, timestamptz, int, int), api.plataforma_empresas_plan(), api.plataforma_buscar_cuenta(text)
  to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 6. Política de invitaciones de administrador sin la llamada a auth.uid() desenvuelta
-- ---------------------------------------------------------------------------------------------
drop policy invitacion_admin_leer on grupo.invitacion_admin;
create policy invitacion_admin_leer on grupo.invitacion_admin for select to authenticated
  using (grupo.es_admin_de(organizacion_id) or (user_id = (select auth.uid()) and app.tiene_mfa()));
