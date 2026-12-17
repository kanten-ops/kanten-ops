-- Módulos de la base de conocimiento propia y del asistente de IA, y una sola ruta interna para
-- encender o apagar un módulo (D-092, D-093).
--
--  1. core.modulo_catalogo recibe dos módulos funcionales: base_conocimiento (el contenido propio
--     de la empresa: crear, copiar, editar, asignar y adjuntar medios) y asistente_ia (preguntar al
--     asistente, decidir sus propuestas, y el correo y los avisos que cuelgan de él). La biblioteca
--     de plataforma se lee sin módulo: es la base del producto y no es contenido de ninguna empresa.
--  2. Los clientes que ya tenían contenido propio, registros del asistente o correo configurado
--     conservan lo que usaban: se les enciende el módulo correspondiente, como hizo D-085.
--  3. Las funciones de escritura de api (security invoker) llaman a kb.puerta_modulo, que solo
--     existe para llegar a app.exigir_modulo, que es interna y no se concede a la API. Las dos
--     funciones del servicio (api.asistente_registrar y api.asistente_proponer) comprueban el
--     módulo del cliente que consta en la petición con app.exigir_modulo_en. Las lecturas no
--     llevan puerta: apagar un módulo no oculta lo ya registrado.
--  4. plataforma.fijar_modulo y cobro.fijar_modulo_por_cobro repetían el mismo contrato. Ahora
--     ambas llaman a plataforma.fijar_modulo_interno, sin actor, y cada una mantiene su
--     auditoría (acción, autor y referencia). Un cambio concurrente da 40001 en las dos.

-- ---------------------------------------------------------------------------
-- 1. Catálogo
-- ---------------------------------------------------------------------------

insert into core.modulo_catalogo (modulo, nombre, descripcion, clase) values
  ('base_conocimiento', 'Base de conocimiento propia',
   'Procedimientos propios de la empresa: crear, copiar de la biblioteca, editar, asignar a puestos y tareas, y adjuntar medios.', 'funcional'),
  ('asistente_ia', 'Asistente de IA',
   'Asistente que responde con citas sobre procedimientos, turnos, fichajes y saldos, propone acciones que decide una persona, y envía avisos por el correo de la empresa.', 'funcional');

-- ---------------------------------------------------------------------------
-- 2. Clientes que ya usaban esas funciones
-- ---------------------------------------------------------------------------

insert into core.modulo_tenant (tenant_id, modulo, activo)
select distinct x.tenant_id, 'base_conocimiento', true
  from (select p.tenant_id from kb.procedimiento p where p.tenant_id is not null
        union select a.tenant_id from kb.asignacion a) x
on conflict (tenant_id, modulo) do nothing;

insert into core.modulo_tenant (tenant_id, modulo, activo)
select distinct x.tenant_id, 'asistente_ia', true
  from (select r.tenant_id from asistente.registro r
        union select c.tenant_id from avisos.config_correo c
        union select q.tenant_id from avisos.cola q) x
on conflict (tenant_id, modulo) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Puertas
-- ---------------------------------------------------------------------------

create function kb.puerta_modulo(p_modulo text) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform app.exigir_modulo(p_modulo);
end
$$;
revoke all on function kb.puerta_modulo(text) from public, anon, authenticated, service_role;
grant execute on function kb.puerta_modulo(text) to authenticated;

create or replace function api.kb_copiar(p_id uuid) returns uuid
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  perform kb.puerta_modulo('base_conocimiento');
  return kb.copiar_a_mi_empresa(p_id);
end
$$;

create or replace function api.kb_guardar(p jsonb) returns uuid
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
begin
  perform kb.puerta_modulo('base_conocimiento');
  if app.current_tenant_id() is null then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  if v_id is null then
    insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, oficios, tareas, idioma, estado,
                                  pasos, avisos, materiales, origen)
    values (app.current_tenant_id(), p ->> 'slug', p ->> 'titulo', p ->> 'resumen', kb.a_texto_array(p -> 'sectores'),
            kb.a_texto_array(p -> 'oficios'), kb.a_texto_array(p -> 'tareas'), coalesce(p ->> 'idioma', 'es'),
            coalesce(p ->> 'estado', 'borrador'), coalesce(p -> 'pasos', '[]'::jsonb), coalesce(p -> 'avisos', '[]'::jsonb),
            coalesce(p -> 'materiales', '[]'::jsonb), 'propio')
    returning id into v_id;
  else
    update kb.procedimiento set
      slug = coalesce(p ->> 'slug', slug), titulo = coalesce(p ->> 'titulo', titulo),
      resumen = coalesce(p ->> 'resumen', resumen),
      sectores = case when p ? 'sectores' then kb.a_texto_array(p -> 'sectores') else sectores end,
      oficios = case when p ? 'oficios' then kb.a_texto_array(p -> 'oficios') else oficios end,
      tareas = case when p ? 'tareas' then kb.a_texto_array(p -> 'tareas') else tareas end,
      idioma = coalesce(p ->> 'idioma', idioma), estado = coalesce(p ->> 'estado', estado),
      pasos = coalesce(p -> 'pasos', pasos), avisos = coalesce(p -> 'avisos', avisos),
      materiales = coalesce(p -> 'materiales', materiales)
     where id = v_id and tenant_id = app.current_tenant_id();
    if not found then
      raise exception 'Procedimiento no encontrado' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
end
$$;

create or replace function api.kb_borrar(p_id uuid) returns boolean
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  perform kb.puerta_modulo('base_conocimiento');
  delete from kb.procedimiento where id = p_id and tenant_id = app.current_tenant_id();
  return found;
end
$$;

create or replace function api.kb_asignar(p_procedimiento uuid, p_destino text, p_sede uuid default null,
                                          p_puesto text default null, p_tarea text default null,
                                          p_obligatorio boolean default false) returns uuid
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
begin
  perform kb.puerta_modulo('base_conocimiento');
  insert into kb.asignacion (tenant_id, procedimiento_id, destino, sede_id, puesto, tarea, obligatorio)
  values (app.current_tenant_id(), p_procedimiento, p_destino, p_sede, nullif(btrim(p_puesto), ''),
          nullif(btrim(p_tarea), ''), coalesce(p_obligatorio, false))
  returning id into v_id;
  return v_id;
end
$$;

create or replace function api.kb_quitar_asignacion(p_id uuid) returns boolean
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  perform kb.puerta_modulo('base_conocimiento');
  delete from kb.asignacion where id = p_id and tenant_id = app.current_tenant_id();
  return found;
end
$$;

create or replace function api.kb_guardar_medio(p jsonb) returns uuid
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
begin
  perform kb.puerta_modulo('base_conocimiento');
  insert into kb.medio (tenant_id, procedimiento_id, tipo, url, titulo, autor, licencia, licencia_url, pagina_fuente, orden)
  values (app.current_tenant_id(), (p ->> 'procedimiento_id')::uuid, p ->> 'tipo', p ->> 'url', p ->> 'titulo',
          p ->> 'autor', p ->> 'licencia', nullif(p ->> 'licencia_url', ''), nullif(p ->> 'pagina_fuente', ''),
          coalesce((p ->> 'orden')::int, 0))
  returning id into v_id;
  return v_id;
end
$$;

create or replace function api.kb_borrar_medio(p_id uuid) returns boolean
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  perform kb.puerta_modulo('base_conocimiento');
  delete from kb.medio where id = p_id and tenant_id = app.current_tenant_id();
  return found;
end
$$;

create or replace function api.asistente_decidir(p_id uuid, p_decision text) returns jsonb
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  perform kb.puerta_modulo('asistente_ia');
  return (select to_jsonb(r) from asistente.decidir_propuesta(p_id, p_decision) r);
end
$$;

create or replace function api.asistente_ejecutada(p_id uuid) returns boolean
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  perform kb.puerta_modulo('asistente_ia');
  perform asistente.marcar_ejecutada(p_id);
  return true;
end
$$;

create or replace function api.guardar_correo(p jsonb) returns boolean
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  perform kb.puerta_modulo('asistente_ia');
  insert into avisos.config_correo (tenant_id, proveedor, host, puerto, seguridad, usuario, remitente_nombre,
                                    remitente_email, secreto_ref, activo)
  values (app.current_tenant_id(), coalesce(p ->> 'proveedor', 'smtp'), p ->> 'host', (p ->> 'puerto')::int,
          coalesce(p ->> 'seguridad', 'starttls'), p ->> 'usuario', nullif(p ->> 'remitente_nombre', ''),
          p ->> 'remitente_email', p ->> 'secreto_ref', coalesce((p ->> 'activo')::boolean, false))
  on conflict (tenant_id) do update set
    proveedor = excluded.proveedor, host = excluded.host, puerto = excluded.puerto, seguridad = excluded.seguridad,
    usuario = excluded.usuario, remitente_nombre = excluded.remitente_nombre,
    remitente_email = excluded.remitente_email, secreto_ref = excluded.secreto_ref, activo = excluded.activo;
  return true;
end
$$;

create or replace function api.encolar_aviso(p_destinatario text, p_asunto text, p_cuerpo text, p_plantilla text default null)
returns uuid
language plpgsql security invoker set search_path = pg_catalog, pg_temp
as $$
begin
  perform kb.puerta_modulo('asistente_ia');
  return avisos.encolar(p_destinatario, p_asunto, p_cuerpo, p_plantilla);
end
$$;

-- Las dos del servicio: el cliente consta en la petición (la función de borde lo sacó del JWT
-- verificado), así que la puerta mira ese cliente y no el claim de quien llama, que es el servicio.
create or replace function api.asistente_registrar(p jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
begin
  perform app.exigir_modulo_en((p ->> 'tenant_id')::uuid, 'asistente_ia');
  insert into asistente.registro (id, conversacion_id, tenant_id, user_id, rol, pregunta, respuesta, fuentes, modelo,
                                  estado, error, tokens_entrada, tokens_salida, duracion_ms)
  values (coalesce((p ->> 'id')::uuid, gen_random_uuid()), (p ->> 'conversacion_id')::uuid, (p ->> 'tenant_id')::uuid,
          (p ->> 'user_id')::uuid, (p ->> 'rol')::core.rol, p ->> 'pregunta', p ->> 'respuesta',
          coalesce(p -> 'fuentes', '[]'::jsonb), p ->> 'modelo', p ->> 'estado', p ->> 'error',
          (p ->> 'tokens_entrada')::int, (p ->> 'tokens_salida')::int, (p ->> 'duracion_ms')::int)
  returning id into v_id;
  return v_id;
end
$$;

create or replace function api.asistente_proponer(p jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
begin
  perform app.exigir_modulo_en((p ->> 'tenant_id')::uuid, 'asistente_ia');
  insert into asistente.propuesta (tenant_id, user_id, registro_id, tipo, descripcion, parametros)
  values ((p ->> 'tenant_id')::uuid, (p ->> 'user_id')::uuid, nullif(p ->> 'registro_id', '')::uuid, p ->> 'tipo',
          p ->> 'descripcion', coalesce(p -> 'parametros', '{}'::jsonb))
  returning id into v_id;
  return v_id;
end
$$;

-- ---------------------------------------------------------------------------
-- 4. Una sola ruta interna para encender o apagar un módulo
-- ---------------------------------------------------------------------------

-- Interna y sin actor: quien la llama ya comprobó quién es y qué referencia lleva. p_origen es el
-- prefijo de la acción de auditoría: «plataforma» o «cobro».
-- p_autor es la cuenta de quien ordena el cambio, de la que se anota su seudónimo (nulo cuando lo ordena el cobro). Si otra
-- sesión cambió el mismo módulo a la vez, contesta 40001, que un cliente ya sabe reintentar.
create function plataforma.fijar_modulo_interno(p_tenant uuid, p_modulo text, p_activo boolean, p_origen text,
                                                p_autor uuid, p_referencia text) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_antes boolean;
begin
  if p_tenant is null then
    raise exception 'Falta el cliente' using errcode = '22023';
  end if;
  if p_modulo is null or not exists (select 1 from core.modulo_catalogo c where c.modulo = p_modulo) then
    raise exception 'Módulo fuera del catálogo: %', coalesce(p_modulo, 'nulo') using errcode = '22023';
  end if;
  -- Serializa con el resto de escrituras del cliente y rechaza un cliente que no existe (23503).
  perform ledger.bloquear_tenant(p_tenant);
  select m.activo into v_antes from core.modulo_tenant m where m.tenant_id = p_tenant and m.modulo = p_modulo;
  if v_antes is null then
    begin
      insert into core.modulo_tenant (tenant_id, modulo, activo) values (p_tenant, p_modulo, p_activo);
    exception when unique_violation then
      raise exception 'Otra sesión cambió ese módulo a la vez; repita la operación'
        using errcode = '40001', detail = 'cambio_concurrente_de_modulo';
    end;
  elsif v_antes <> p_activo then
    update core.modulo_tenant set activo = p_activo where tenant_id = p_tenant and modulo = p_modulo;
  end if;
  perform ledger.registrar_auditoria(p_tenant,
    case when p_autor is null then null else ledger.seudonimo_autor(p_tenant, p_autor) end,
    case when p_activo then p_origen || '.activar_modulo' else p_origen || '.desactivar_modulo' end,
    'core.modulo_tenant:' || p_modulo,
    jsonb_build_object('activo', coalesce(v_antes, false))::text,
    jsonb_build_object('activo', p_activo, 'referencia', p_referencia)::text);
  return case when coalesce(v_antes, false) = p_activo then 'sin_cambio' when p_activo then 'activado' else 'desactivado' end;
end
$$;
revoke all on function plataforma.fijar_modulo_interno(uuid, text, boolean, text, uuid, text) from public, anon, authenticated, service_role;

create or replace function plataforma.fijar_modulo(p_tenant uuid, p_modulo text, p_activo boolean, p_referencia text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_ref text := plataforma.texto_limpio(p_referencia, 3, 200, 'Referencia del cambio');
  v_estado text;
begin
  v_estado := plataforma.fijar_modulo_interno(p_tenant, p_modulo, p_activo, 'plataforma', v_actor, v_ref);
  return jsonb_build_object('estado', v_estado, 'tenant_id', p_tenant, 'modulo', p_modulo, 'activo', p_activo);
end
$$;

create or replace function cobro.fijar_modulo_por_cobro(p_tenant uuid, p_modulo text, p_activo boolean, p_referencia text) returns text
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select plataforma.fijar_modulo_interno(p_tenant, p_modulo, p_activo, 'cobro', null::uuid, p_referencia) $$;
