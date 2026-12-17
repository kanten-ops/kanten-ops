-- Cierre del bloque ALTAS (D-ALTA-13 a D-ALTA-18): roles adicionales desde la consola, ofertas e
-- intercambios de turno con clave idempotente para la cola sin red, cierre de sesiones al recuperar el
-- acceso, y reparto de las filas de una importación entre sedes y entre empresas (plataforma).
--
-- Reglas que esta migración impone:
--  1. La importación pasa a una función interna altas.importar(p_tenant, ...) que no mira el claim: la
--     llaman api.importar_trabajadores (administrador del cliente con segundo factor, su cliente) y
--     api.plataforma_importar_trabajadores (superadministrador de plataforma con segundo factor, el
--     cliente que elija). La plataforma da de alta personal de un cliente por encargo de ese cliente:
--     la anotación de auditoría del cliente lleva origen «plataforma» y el seudónimo de quien actuó.
--     La plataforma no lee datos personales con esto: solo los escribe, cifrados con la clave del cliente.
--  2. Cada fila puede traer sede_id (el destino exacto elegido en el reparto); debe ser de la empresa.
--  3. Las ofertas e intercambios de turno y su aceptación se reintentan con clave de idempotencia, igual
--     que las solicitudes de ausencia: el resultado de la primera vez se devuelve en cada reintento.
--  4. Cerrar las sesiones de una cuenta lo hace una función solo de service_role que borra sus sesiones y
--     sus tokens de renovación de auth (si esas tablas existen). Los tokens de acceso ya emitidos siguen
--     valiendo hasta su caducidad (máximo una hora): no hay forma de revocar un JWT firmado.

-- ---------------------------------------------------------------------------------------------
-- 1. Importación e comprobación internas
-- ---------------------------------------------------------------------------------------------

create function altas.comprobar(p_tenant uuid, p_filas jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_k bytea;
begin
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) > 5000 then
    raise exception 'Hasta 5000 filas por comprobación' using errcode = '22023';
  end if;
  v_k := altas.clave_huella(p_tenant);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'fila', (f ->> 'fila')::int,
      'correo', coalesce(altas.norm_correo(f ->> 'correo') is not null and exists (
         select 1 from altas.huella h where h.tenant_id = p_tenant and h.tipo = 'correo'
            and h.huella = altas.huella_de(v_k, 'correo', altas.norm_correo(f ->> 'correo'))), false),
      'telefono', exists (
         select 1 from jsonb_array_elements_text(coalesce(f -> 'telefonos', '[]'::jsonb)) t
          where altas.cola_telefono(t) is not null and exists (
            select 1 from altas.huella h where h.tenant_id = p_tenant and h.tipo = 'telefono'
               and h.huella = altas.huella_de(v_k, 'telefono', altas.cola_telefono(t)))),
      'nombre', coalesce(altas.norm_texto(f ->> 'nombre_completo') <> '' and exists (
         select 1 from altas.huella h where h.tenant_id = p_tenant and h.tipo = 'nombre'
            and h.huella = altas.huella_de(v_k, 'nombre', altas.norm_texto(f ->> 'nombre_completo'))), false)))
    from jsonb_array_elements(p_filas) f), '[]'::jsonb);
end
$$;


create function altas.importar(p_tenant uuid, p_actor uuid, p_origen text, p_clave uuid, p_archivo text, p_sha256 text, p_filas jsonb,
                               p_opciones jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_prev altas.importacion;
  v_id uuid := gen_random_uuid();
  v_k bytea;
  v_def uuid := nullif(p_opciones ->> 'sede_defecto', '')::uuid;
  v_crear_sedes boolean := coalesce((p_opciones ->> 'crear_sedes')::boolean, false);
  v_crear_equipos boolean := coalesce((p_opciones ->> 'crear_equipos')::boolean, false);
  v_equipos_ok boolean := app.modulo_activo_en(p_tenant, 'cuadrantes');
  f jsonb;
  v_res jsonb := '[]'::jsonb;
  v_fila int;
  v_motivo text;
  v_avisos text[];
  v_nombre text;
  v_apellido text;
  v_completo text;
  v_correo text;
  v_correo2 text;
  v_tels text[];
  v_tel text;
  v_sede uuid;
  v_sede_txt text;
  v_trab uuid;
  v_ref uuid;
  v_eq uuid;
  v_eq_txt text;
  v_n_ok int := 0;
  v_n_rech int := 0;
  v_n_dup int := 0;
  v_n_av int := 0;
  v_hay_equipos boolean := false;
  v_dup_archivo boolean;
begin
  if p_clave is null then
    raise exception 'Falta la clave de la importación' using errcode = '22023';
  end if;
  select * into v_prev from altas.importacion i where i.tenant_id = p_tenant and i.clave = p_clave;
  if found then
    return v_prev.resultado || jsonb_build_object('repetida', true);
  end if;
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) = 0 then
    raise exception 'No hay filas que importar' using errcode = '22023';
  end if;
  if jsonb_array_length(p_filas) > 5000 then
    raise exception 'Hasta 5000 filas por importación' using errcode = '22023';
  end if;
  if p_archivo is null or length(btrim(p_archivo)) not between 1 and 200 then
    raise exception 'Nombre de archivo no válido' using errcode = '22023';
  end if;
  if v_def is not null and not exists (select 1 from core.sede x where x.tenant_id = p_tenant and x.id = v_def) then
    raise exception 'La sede por defecto no pertenece al cliente' using errcode = '42501';
  end if;
  v_k := altas.clave_huella(p_tenant);

  for f in select x from jsonb_array_elements(p_filas) x loop
    v_motivo := null;
    v_avisos := '{}';
    v_dup_archivo := false;
    v_fila := coalesce((f ->> 'fila')::int, 0);
    v_nombre := left(btrim(coalesce(f ->> 'nombre', '')), 100);
    v_apellido := left(btrim(coalesce(f ->> 'apellido', '')), 100);
    v_completo := btrim(v_nombre || ' ' || v_apellido);
    v_correo := altas.norm_correo(f ->> 'correo');
    v_correo2 := altas.norm_correo(f ->> 'correo2');
    select coalesce(array_agg(distinct btrim(t)) filter (where altas.cola_telefono(t) is not null), '{}')
      into v_tels from jsonb_array_elements_text(coalesce(f -> 'telefonos', '[]'::jsonb)) t;
    v_sede := null;
    v_trab := null;

    if v_completo = '' then
      v_motivo := 'falta_nombre';
    elsif v_correo is not null and not altas.correo_valido(v_correo) then
      v_motivo := 'correo_no_valido';
    elsif v_correo2 is not null and not altas.correo_valido(v_correo2) then
      v_motivo := 'correo2_no_valido';
    end if;

    if v_motivo is null and v_correo is not null then
      select (h.importacion_id = v_id) into v_dup_archivo from altas.huella h
       where h.tenant_id = p_tenant and h.tipo = 'correo' and h.huella = altas.huella_de(v_k, 'correo', v_correo) limit 1;
      if found then
        v_motivo := case when v_dup_archivo then 'duplicada_en_archivo' else 'duplicada_existente' end;
      end if;
    end if;

    if v_motivo is null then
      v_sede_txt := nullif(btrim(coalesce(f ->> 'sede', '')), '');
      if nullif(f ->> 'sede_id', '') is not null then
        -- Destino exacto elegido en el reparto de filas: debe ser una sede de la empresa.
        select x.id into v_sede from core.sede x where x.tenant_id = p_tenant and x.id = (f ->> 'sede_id')::uuid;
        if v_sede is null then
          v_motivo := 'sede_no_existe';
        end if;
      elsif v_sede_txt is not null then
        select x.id into v_sede from core.sede x where x.tenant_id = p_tenant and altas.norm_texto(x.nombre) = altas.norm_texto(v_sede_txt) limit 1;
        if v_sede is null and v_crear_sedes then
          insert into core.sede (tenant_id, nombre) values (p_tenant, left(v_sede_txt, 120)) returning id into v_sede;
          v_avisos := array_append(v_avisos, 'sede_creada'::text);
        elsif v_sede is null then
          v_motivo := 'sede_no_existe';
        end if;
      else
        v_sede := v_def;
        if v_sede is null then
          v_motivo := 'sin_sede';
        end if;
      end if;
    end if;

    if v_motivo is not null then
      if v_motivo like 'duplicada%' then
        v_n_dup := v_n_dup + 1;
        v_res := v_res || jsonb_build_object('fila', v_fila, 'resultado', 'duplicada', 'motivo', v_motivo);
      else
        v_n_rech := v_n_rech + 1;
        v_res := v_res || jsonb_build_object('fila', v_fila, 'resultado', 'rechazada', 'motivo', v_motivo);
      end if;
      continue;
    end if;

    -- Avisos que no impiden el alta.
    if v_correo is null and array_length(v_tels, 1) is null then
      v_avisos := array_append(v_avisos, 'sin_contacto'::text);
    end if;
    if exists (select 1 from unnest(v_tels) t where exists (
         select 1 from altas.huella h where h.tenant_id = p_tenant and h.tipo = 'telefono'
            and h.huella = altas.huella_de(v_k, 'telefono', altas.cola_telefono(t)))) then
      v_avisos := array_append(v_avisos, 'telefono_ya_registrado'::text);
    end if;
    if exists (select 1 from altas.huella h where h.tenant_id = p_tenant and h.tipo = 'nombre'
                  and h.huella = altas.huella_de(v_k, 'nombre', altas.norm_texto(v_completo))) then
      v_avisos := array_append(v_avisos, 'mismo_nombre'::text);
    end if;

    insert into core.trabajador (tenant_id, sede_id) values (p_tenant, v_sede) returning id, worker_ref into v_trab, v_ref;
    perform altas.guardar_pii(p_tenant, v_trab, v_completo, jsonb_strip_nulls(jsonb_build_object(
      'nombre', v_nombre, 'apellido', v_apellido, 'correo', v_correo, 'correo2', v_correo2, 'telefonos', to_jsonb(v_tels))));
    if v_correo is not null then
      insert into altas.huella (tenant_id, trabajador_id, tipo, huella, importacion_id)
      values (p_tenant, v_trab, 'correo', altas.huella_de(v_k, 'correo', v_correo), v_id) on conflict do nothing;
    end if;
    if v_correo2 is not null then
      insert into altas.huella (tenant_id, trabajador_id, tipo, huella, importacion_id)
      values (p_tenant, v_trab, 'correo', altas.huella_de(v_k, 'correo', v_correo2), v_id) on conflict do nothing;
    end if;
    foreach v_tel in array v_tels loop
      insert into altas.huella (tenant_id, trabajador_id, tipo, huella, importacion_id)
      values (p_tenant, v_trab, 'telefono', altas.huella_de(v_k, 'telefono', altas.cola_telefono(v_tel)), v_id) on conflict do nothing;
    end loop;
    insert into altas.huella (tenant_id, trabajador_id, tipo, huella, importacion_id)
    values (p_tenant, v_trab, 'nombre', altas.huella_de(v_k, 'nombre', altas.norm_texto(v_completo)), v_id) on conflict do nothing;
    insert into altas.ficha (trabajador_id, tenant_id, puesto, importacion_id)
    values (v_trab, p_tenant, nullif(left(btrim(coalesce(f ->> 'puesto', '')), 120), ''), v_id);

    -- Equipos: solo con el módulo cuadrantes (las funciones de planificación llevan esa puerta).
    for v_eq_txt in select distinct btrim(e) from jsonb_array_elements_text(coalesce(f -> 'equipos', '[]'::jsonb)) e where btrim(e) <> '' loop
      v_hay_equipos := true;
      if not v_equipos_ok then
        if not ('equipos_sin_modulo' = any (v_avisos)) then v_avisos := array_append(v_avisos, 'equipos_sin_modulo'::text); end if;
        continue;
      end if;
      select e.id into v_eq from plan.equipo e
       where e.tenant_id = p_tenant and e.sede_id = v_sede and altas.norm_texto(e.nombre) = altas.norm_texto(v_eq_txt) limit 1;
      if v_eq is null and v_crear_equipos then
        insert into plan.equipo (tenant_id, sede_id, nombre) values (p_tenant, v_sede, left(v_eq_txt, 80)) returning id into v_eq;
      end if;
      if v_eq is null then
        v_avisos := array_append(v_avisos, 'equipo_no_existe'::text);
      else
        insert into plan.equipo_miembro (tenant_id, equipo_id, trabajador_id, sede_id) values (p_tenant, v_eq, v_trab, v_sede) on conflict do nothing;
      end if;
    end loop;

    v_n_ok := v_n_ok + 1;
    if array_length(v_avisos, 1) > 0 then v_n_av := v_n_av + 1; end if;
    v_res := v_res || jsonb_strip_nulls(jsonb_build_object('fila', v_fila, 'resultado', 'creada', 'id', v_trab,
                                                           'avisos', case when array_length(v_avisos, 1) > 0 then to_jsonb(v_avisos) end));
  end loop;

  v_res := jsonb_build_object('importacion', v_id, 'total', jsonb_array_length(p_filas), 'creadas', v_n_ok, 'rechazadas', v_n_rech,
                              'duplicadas', v_n_dup, 'con_avisos', v_n_av, 'filas', v_res);
  insert into altas.importacion (id, tenant_id, clave, archivo, archivo_sha256, total, creadas, rechazadas, duplicadas, avisos,
                                 opciones, resultado, creada_por)
  values (v_id, p_tenant, p_clave, btrim(p_archivo), p_sha256, jsonb_array_length(p_filas), v_n_ok, v_n_rech, v_n_dup, v_n_av,
          coalesce(p_opciones, '{}'::jsonb), v_res, p_actor);
  perform ledger.registrar_auditoria(p_tenant, p_actor, 'altas.importar', 'altas.importacion:' || v_id, null,
    jsonb_build_object('origen', p_origen, 'archivo_sha256', p_sha256, 'total', jsonb_array_length(p_filas), 'creadas', v_n_ok,
                       'rechazadas', v_n_rech, 'duplicadas', v_n_dup)::text);
  return v_res;
end
$$;


create or replace function api.altas_comprobar(p_filas jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.exigir_admin_mfa(s);
  return altas.comprobar(s.tenant, p_filas);
end
$$;

create or replace function api.importar_trabajadores(p_clave uuid, p_archivo text, p_sha256 text, p_filas jsonb,
                                                     p_opciones jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.exigir_admin_mfa(s);
  return altas.importar(s.tenant, s.actor, 'cliente', p_clave, p_archivo, p_sha256, p_filas, p_opciones);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Plataforma: perfil, empresas e importación en la empresa elegida
-- ---------------------------------------------------------------------------------------------

create function api.plataforma_perfil() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := plataforma.exigir_superadmin();
begin
  return jsonb_build_object('usuario', v_user, 'rol', 'superadmin', 'mfa', true,
    'tenant', jsonb_build_object('id', null, 'nombre', 'Plataforma'), 'sedes', '[]'::jsonb, 'trabajadores', '[]'::jsonb, 'modulos', '[]'::jsonb);
end
$$;

create function api.plataforma_empresas() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform plataforma.exigir_superadmin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'nombre', t.nombre,
           'sedes', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre) order by x.nombre), '[]'::jsonb)
                       from core.sede x where x.tenant_id = t.id)) order by t.nombre) from core.tenant t), '[]'::jsonb);
end
$$;

create function api.plataforma_altas_comprobar(p_tenant uuid, p_filas jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform plataforma.exigir_superadmin();
  if not exists (select 1 from core.tenant t where t.id = p_tenant) then
    raise exception 'La empresa no existe' using errcode = '22023';
  end if;
  return altas.comprobar(p_tenant, p_filas);
end
$$;

create function api.plataforma_importar_trabajadores(p_tenant uuid, p_clave uuid, p_archivo text, p_sha256 text, p_filas jsonb,
                                                     p_opciones jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := plataforma.exigir_superadmin();
begin
  if not exists (select 1 from core.tenant t where t.id = p_tenant) then
    raise exception 'La empresa no existe' using errcode = '22023';
  end if;
  return altas.importar(p_tenant, ledger.seudonimo_autor(p_tenant, v_user), 'plataforma', p_clave, p_archivo, p_sha256, p_filas, p_opciones);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 3. Roles adicionales desde la ficha del trabajador
-- ---------------------------------------------------------------------------------------------

create function api.roles_trabajador(p_trabajador uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  r core.rol_usuario;
begin
  perform l1.exigir_admin_mfa(s);
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.id = p_trabajador;
  if not found then
    raise exception 'El trabajador no existe en el cliente' using errcode = '42501';
  end if;
  if w.user_id is null then
    return jsonb_build_object('con_cuenta', false, 'activo', null, 'posibles', '[]'::jsonb);
  end if;
  select * into r from core.rol_usuario x where x.user_id = w.user_id and x.tenant_id = s.tenant;
  return jsonb_build_object('con_cuenta', true, 'activo', r.rol,
    'posibles', (select coalesce(jsonb_agg(jsonb_build_object('rol', p.rol, 'sedes', to_jsonb(p.sedes)) order by p.rol), '[]'::jsonb)
                   from altas.rol_posible p where p.user_id = w.user_id and p.tenant_id = s.tenant));
end
$$;

create function api.dar_rol_a_trabajador(p_trabajador uuid, p_rol text, p_sedes uuid[] default '{}') returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_user uuid;
begin
  perform l1.exigir_admin_mfa(s);
  select t.user_id into v_user from core.trabajador t where t.tenant_id = s.tenant and t.id = p_trabajador;
  if v_user is null then
    raise exception 'El trabajador no existe en el cliente o todavía no tiene cuenta' using errcode = '22023';
  end if;
  return api.dar_rol_adicional(v_user, p_rol, p_sedes);
end
$$;

create function api.quitar_rol_a_trabajador(p_trabajador uuid, p_rol text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_user uuid;
begin
  perform l1.exigir_admin_mfa(s);
  select t.user_id into v_user from core.trabajador t where t.tenant_id = s.tenant and t.id = p_trabajador;
  if v_user is null then
    raise exception 'El trabajador no existe en el cliente o todavía no tiene cuenta' using errcode = '22023';
  end if;
  return api.quitar_rol_adicional(v_user, p_rol);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Ofertas e intercambios con clave de idempotencia
-- ---------------------------------------------------------------------------------------------

alter table altas.mutacion_cliente drop constraint mutacion_cliente_tipo_check;
alter table altas.mutacion_cliente add constraint mutacion_cliente_tipo_check
  check (tipo in ('solicitar_ausencia', 'ofrecer_turno', 'aceptar_oferta'));

create function api.ofrecer_turno_idem(p_clave uuid, p_turno_ref uuid, p_tipo text, p_contraparte uuid default null,
                                       p_turno_contraparte uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_prev jsonb;
  v_res jsonb;
begin
  if p_clave is null then
    raise exception 'Falta la clave de idempotencia' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(s.usuario::text || ':' || p_clave::text, 0));
  select m.resultado into v_prev from altas.mutacion_cliente m where m.tenant_id = s.tenant and m.usuario = s.usuario and m.clave = p_clave;
  if found then
    return v_prev || jsonb_build_object('repetida', true);
  end if;
  v_res := api.ofrecer_turno(p_turno_ref, p_tipo, p_contraparte, p_turno_contraparte);
  insert into altas.mutacion_cliente (tenant_id, usuario, clave, tipo, resultado) values (s.tenant, s.usuario, p_clave, 'ofrecer_turno', v_res);
  return v_res;
end
$$;

create function api.aceptar_oferta_idem(p_clave uuid, p_oferta uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_prev jsonb;
  v_res jsonb;
begin
  if p_clave is null then
    raise exception 'Falta la clave de idempotencia' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(s.usuario::text || ':' || p_clave::text, 0));
  select m.resultado into v_prev from altas.mutacion_cliente m where m.tenant_id = s.tenant and m.usuario = s.usuario and m.clave = p_clave;
  if found then
    return v_prev || jsonb_build_object('repetida', true);
  end if;
  v_res := api.aceptar_oferta(p_oferta);
  insert into altas.mutacion_cliente (tenant_id, usuario, clave, tipo, resultado) values (s.tenant, s.usuario, p_clave, 'aceptar_oferta', v_res);
  return v_res;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Cerrar las sesiones de una cuenta (solo la función de borde)
-- ---------------------------------------------------------------------------------------------

create function api.cerrar_sesiones_cuenta(p_user uuid) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_n int := 0;
  v_k int;
begin
  perform altas.exigir_servicio();
  if to_regclass('auth.refresh_tokens') is not null then
    execute 'delete from auth.refresh_tokens where user_id = $1::text' using p_user;
    get diagnostics v_k = row_count;
    v_n := v_n + v_k;
  end if;
  if to_regclass('auth.sessions') is not null then
    execute 'delete from auth.sessions where user_id = $1' using p_user;
    get diagnostics v_k = row_count;
    v_n := v_n + v_k;
  end if;
  return v_n;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Permisos
-- ---------------------------------------------------------------------------------------------

revoke all on function altas.comprobar(uuid, jsonb), altas.importar(uuid, uuid, text, uuid, text, text, jsonb, jsonb)
  from public, anon, authenticated, service_role;
revoke all on function
  api.plataforma_perfil(), api.plataforma_empresas(), api.plataforma_altas_comprobar(uuid, jsonb),
  api.plataforma_importar_trabajadores(uuid, uuid, text, text, jsonb, jsonb),
  api.roles_trabajador(uuid), api.dar_rol_a_trabajador(uuid, text, uuid[]), api.quitar_rol_a_trabajador(uuid, text),
  api.ofrecer_turno_idem(uuid, uuid, text, uuid, uuid), api.aceptar_oferta_idem(uuid, uuid), api.cerrar_sesiones_cuenta(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  api.plataforma_perfil(), api.plataforma_empresas(), api.plataforma_altas_comprobar(uuid, jsonb),
  api.plataforma_importar_trabajadores(uuid, uuid, text, text, jsonb, jsonb),
  api.roles_trabajador(uuid), api.dar_rol_a_trabajador(uuid, text, uuid[]), api.quitar_rol_a_trabajador(uuid, text),
  api.ofrecer_turno_idem(uuid, uuid, text, uuid, uuid), api.aceptar_oferta_idem(uuid, uuid)
  to authenticated;
grant execute on function api.cerrar_sesiones_cuenta(uuid) to service_role;
