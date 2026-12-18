-- Activos y visitas, tercera entrega (fallos del ensayo contra Supabase real; decisiones D-ACT-18 y D-ACT-19):
--   1. La importación del inventario es idempotente: detecta lo que ya existe por código o por nombre sin tildes
--      dentro de la sede, lo omite con su motivo y, si se pide, lo actualiza dejando rastro en la cadena.
--   2. La superficie pública devuelve solo lo necesario: la ruta interna de Storage ya no sale a anon (solo la
--      función de borde, con la clave de servicio) y las coordenadas de las fotos no salen en el informe público.
-- No se edita ninguna migración anterior.

-- ---------------------------------------------------------------------------------------------
-- 1. Importación idempotente
-- ---------------------------------------------------------------------------------------------

drop function api.act_importar(uuid, jsonb, boolean);

-- Filas: categoría, descripción, marca, estado, cantidad, ubicación, responsable, observaciones y, si el Excel las trae
-- (la exportación de OpskrOn las incluye), código. Lo que ya existe en la sede (mismo código, o mismo nombre sin tildes
-- ni mayúsculas) no se vuelve a crear: se omite con su motivo o, con p_actualizar, se actualiza. Un nombre que sirve a
-- varios elementos existentes es ambiguo y se omite. Dos filas del archivo con el mismo nombre son dos elementos (las
-- escribió así quien lo hizo): solo se compara con lo que había antes de importar.
create function api.act_importar(p_sede uuid, p_filas jsonb, p_simular boolean default true, p_actualizar boolean default false) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f jsonb;
  i int := 0;
  v_nuevos int := 0;
  v_existentes int := 0;
  v_actualizadas int := 0;
  v_cat uuid; v_ubi uuid;
  v_estado text;
  v_cant numeric;
  v_errores jsonb := '[]';
  v_omitidas jsonb := '[]';
  v_cats int := 0;
  v_ubis int := 0;
  v_id uuid;
  v_cod text;
  m act.movimiento;
  v_nombre text;
  v_norm text;
  v_previos uuid[];
  v_n int;
  a act.activo;
  v_cambios text;
  v_codigo_dado text;
begin
  perform app.exigir_modulo('activos');
  perform act.exigir_gestion_sede(s, p_sede);
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) = 0 or jsonb_array_length(p_filas) > 2000 then
    raise exception 'El archivo debe traer entre 1 y 2000 filas' using errcode = '22023';
  end if;
  select coalesce(array_agg(x.id), '{}') into v_previos from act.activo x where x.tenant_id = s.tenant and x.sede_id = p_sede;
  for f in select * from jsonb_array_elements(p_filas) loop
    i := i + 1;
    v_nombre := nullif(left(btrim(coalesce(f ->> 'descripcion', '')), 160), '');
    v_norm := act.norm(v_nombre);
    v_estado := case lower(btrim(coalesce(f ->> 'estado', 'bueno')))
      when 'bueno' then 'bueno' when 'regular' then 'regular' when 'avería' then 'averia' when 'averia' then 'averia'
      when 'malo' then 'averia' when 'dañado' then 'danado' when 'danado' then 'danado' when 'mantenimiento' then 'mantenimiento'
      when 'pérdida' then 'perdido' when 'perdida' then 'perdido' when 'perdido' then 'perdido' when 'baja' then 'baja' else null end;
    begin
      v_cant := coalesce(nullif(replace(btrim(coalesce(f ->> 'cantidad', '1')), ',', '.'), ''), '1')::numeric;
    exception when others then v_cant := null; end;
    if v_nombre is null then
      v_errores := v_errores || jsonb_build_object('fila', i, 'error', 'Falta la descripción');
      continue;
    elsif v_estado is null then
      v_errores := v_errores || jsonb_build_object('fila', i, 'error', 'Estado no reconocido: ' || left(coalesce(f ->> 'estado', ''), 30));
      continue;
    elsif v_cant is null or v_cant < 0 or v_cant > 100000 then
      v_errores := v_errores || jsonb_build_object('fila', i, 'error', 'Cantidad no válida');
      continue;
    end if;
    -- ¿Existe ya? Primero por el código que traiga el archivo, después por el nombre.
    a := null;
    v_codigo_dado := substring(btrim(coalesce(f ->> 'codigo', '')) from '^[A-Z]{2,4}-[0-9]{4,9}$');
    if v_codigo_dado is not null then
      select * into a from act.activo x where x.tenant_id = s.tenant and x.sede_id = p_sede and x.codigo = v_codigo_dado and x.id = any (v_previos);
    end if;
    if a.id is null then
      select count(*) into v_n from act.activo x where x.tenant_id = s.tenant and x.id = any (v_previos) and act.norm(x.nombre) = v_norm;
      if v_n > 1 then
        v_existentes := v_existentes + 1;
        v_omitidas := v_omitidas || jsonb_build_object('fila', i, 'descripcion', v_nombre, 'motivo', 'Ya hay varios elementos con ese nombre: no se sabe cuál es (usa el código)');
        continue;
      elsif v_n = 1 then
        select * into a from act.activo x where x.tenant_id = s.tenant and x.id = any (v_previos) and act.norm(x.nombre) = v_norm;
      end if;
    end if;
    if a.id is not null then
      v_existentes := v_existentes + 1;
      if not p_actualizar then
        v_omitidas := v_omitidas || jsonb_build_object('fila', i, 'descripcion', v_nombre, 'codigo', a.codigo, 'motivo', 'Ya existe en el inventario de la sede (' || a.codigo || ')');
      elsif not p_simular then
        select * into a from act.activo x where x.id = a.id for update;
        v_cat := null; v_ubi := null;
        if nullif(btrim(coalesce(f ->> 'categoria', '')), '') is not null then
          select id into v_cat from act.categoria where tenant_id = s.tenant and nombre = left(btrim(f ->> 'categoria'), 60);
          if v_cat is null then
            insert into act.categoria (tenant_id, nombre) values (s.tenant, left(btrim(f ->> 'categoria'), 60)) returning id into v_cat;
            v_cats := v_cats + 1;
          end if;
        end if;
        if nullif(btrim(coalesce(f ->> 'ubicacion', '')), '') is not null then
          select id into v_ubi from act.ubicacion where tenant_id = s.tenant and sede_id = p_sede and nombre = left(btrim(f ->> 'ubicacion'), 80);
          if v_ubi is null then
            insert into act.ubicacion (tenant_id, sede_id, nombre) values (s.tenant, p_sede, left(btrim(f ->> 'ubicacion'), 80)) returning id into v_ubi;
            v_ubis := v_ubis + 1;
          end if;
        end if;
        v_cambios := concat_ws('; ',
          case when v_cant <> a.cantidad then 'cantidad ' || trim_scale(a.cantidad) || ' a ' || trim_scale(v_cant) end,
          case when v_estado <> a.estado then 'estado ' || a.estado || ' a ' || v_estado end,
          case when v_ubi is not null and v_ubi is distinct from a.ubicacion_id then 'ubicación' end);
        update act.activo set categoria_id = coalesce(v_cat, categoria_id), ubicacion_id = coalesce(v_ubi, ubicacion_id),
               marca = coalesce(nullif(left(btrim(coalesce(f ->> 'marca', '')), 80), ''), marca),
               modelo = coalesce(nullif(left(btrim(coalesce(f ->> 'modelo', '')), 80), ''), modelo),
               observaciones = coalesce(nullif(left(btrim(coalesce(f ->> 'observaciones', '')), 1000), ''), observaciones),
               cantidad = v_cant, estado = v_estado
         where id = a.id;
        -- Cambiar existencias o estado deja rastro en la cadena del elemento.
        if v_cambios <> '' then
          m := null;
          m.id := gen_random_uuid(); m.tenant_id := s.tenant; m.activo_id := a.id; m.tipo := 'ajuste'; m.cantidad := v_cant;
          m.estado_antes := a.estado; m.estado_despues := v_estado; m.ubicacion_antes := a.ubicacion_id; m.ubicacion_despues := coalesce(v_ubi, a.ubicacion_id);
          m.nota := left('Actualizado desde Excel: ' || v_cambios, 1000);
          perform act.insertar_movimiento(m, s.actor);
        end if;
        v_actualizadas := v_actualizadas + 1;
      else
        v_actualizadas := v_actualizadas + 1;
      end if;
      continue;
    end if;
    -- Nuevo.
    if not p_simular then
      v_cat := null; v_ubi := null;
      if nullif(btrim(coalesce(f ->> 'categoria', '')), '') is not null then
        select id into v_cat from act.categoria where tenant_id = s.tenant and nombre = left(btrim(f ->> 'categoria'), 60);
        if v_cat is null then
          insert into act.categoria (tenant_id, nombre) values (s.tenant, left(btrim(f ->> 'categoria'), 60)) returning id into v_cat;
          v_cats := v_cats + 1;
        end if;
      end if;
      if nullif(btrim(coalesce(f ->> 'ubicacion', '')), '') is not null then
        select id into v_ubi from act.ubicacion where tenant_id = s.tenant and sede_id = p_sede and nombre = left(btrim(f ->> 'ubicacion'), 80);
        if v_ubi is null then
          insert into act.ubicacion (tenant_id, sede_id, nombre) values (s.tenant, p_sede, left(btrim(f ->> 'ubicacion'), 80)) returning id into v_ubi;
          v_ubis := v_ubis + 1;
        end if;
      end if;
      v_id := gen_random_uuid();
      v_cod := act.nuevo_codigo(s.tenant);
      insert into act.activo (id, tenant_id, sede_id, categoria_id, ubicacion_id, codigo, nombre, marca, modelo, cantidad, estado, observaciones, creado_por)
      values (v_id, s.tenant, p_sede, v_cat, v_ubi, v_cod, v_nombre, nullif(left(btrim(coalesce(f ->> 'marca', '')), 80), ''),
              nullif(left(btrim(coalesce(f ->> 'modelo', '')), 80), ''), v_cant, v_estado, nullif(left(btrim(coalesce(f ->> 'observaciones', '')), 1000), ''), s.actor);
      m := null;
      m.id := gen_random_uuid(); m.tenant_id := s.tenant; m.activo_id := v_id; m.tipo := 'importacion'; m.cantidad := v_cant;
      m.estado_despues := v_estado; m.ubicacion_despues := v_ubi; m.nombre_externo := nullif(left(btrim(coalesce(f ->> 'responsable', '')), 120), '');
      m.nota := 'Importado del inventario en Excel';
      perform act.insertar_movimiento(m, s.actor);
    end if;
    v_nuevos := v_nuevos + 1;
  end loop;
  return jsonb_build_object('simulado', p_simular, 'filas', i, 'validas', v_nuevos, 'errores', v_errores, 'existentes', v_existentes,
                            'omitidas', v_omitidas, 'actualizadas', v_actualizadas, 'actualizar', p_actualizar,
                            'categorias_nuevas', v_cats, 'ubicaciones_nuevas', v_ubis);
end $$;

-- ---------------------------------------------------------------------------------------------
-- 2. Superficie pública: solo lo necesario
-- ---------------------------------------------------------------------------------------------

-- Informe público: sin las coordenadas de las fotos (solo existen si la empresa guarda posiciones, y no son para quien tenga el enlace).
create or replace function pub_visitas.informe(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ip text := act.limitar_publico();
  e act.enlace_informe;
  i act.informe;
  v_c jsonb;
begin
  if p_token is null or length(p_token) < 24 or length(p_token) > 64 then
    perform act.anotar_intento(v_ip, 'informe', true);
    return null;
  end if;
  select * into e from act.enlace_informe x where x.token = p_token and x.revocado_en is null;
  if not found then
    perform act.anotar_intento(v_ip, 'informe', true);
    return null;
  end if;
  perform act.anotar_intento(v_ip, 'informe', false);
  select * into i from act.informe x where x.id = e.informe_id;
  v_c := jsonb_set(i.contenido, '{fotos}', coalesce((select jsonb_agg(f - 'latitud' - 'longitud') from jsonb_array_elements(i.contenido -> 'fotos') f), '[]'::jsonb));
  return v_c || jsonb_build_object('verificacion', act.verificar_informe_interno(i.id), 'generado_en', i.generado_en);
end $$;

-- Las dos funciones que dan la ruta interna de Storage son solo de la función de borde (clave de servicio).
revoke all on function pub_visitas.archivo_info(text, uuid), pub_visitas.archivo_portal_info(text, uuid) from public, anon, authenticated;
grant usage on schema pub_visitas to service_role;
grant execute on function pub_visitas.archivo_info(text, uuid), pub_visitas.archivo_portal_info(text, uuid) to service_role;
grant execute on function api.act_importar(uuid, jsonb, boolean, boolean) to authenticated;
revoke all on function api.act_importar(uuid, jsonb, boolean, boolean) from public, anon, service_role;
