-- Funciones de servidor del grupo y de la consola de plataforma (20270117000100): estado de la empresa en su grupo, organización, administradores y
-- auditoría del grupo (con su cadena de hashes), consultas del grupo vistas por la empresa, perfil de una cuenta de grupo sin empresa, sesiones
-- de soporte (consentimiento del cliente, motivo, caducidad, cierre, resumen mínimo), auditoría de plataforma, plan de todas las empresas y
-- búsqueda de cuenta por correo con tope. Sintético: dos grupos (Uno con A y B; Dos con C y D) y una empresa (E) fuera de todo grupo.
begin;
select no_plan();
\ir fixtures/grupo.sql

-- ===========================================================================================
-- Ayudas
-- ===========================================================================================
insert into auth.users (id, email) values (tests.id('user-superadmin2'), 'superadmin2@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('user-superadmin2'), null, 'superadmin');

-- Sesión de un superadministrador de plataforma: sin tenant en el claim.
create function tests.actuar_super(p_cuenta text default 'superadmin', p_aal text default 'aal2', p_extra jsonb default '{}') returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', (jsonb_build_object(
    'sub', tests.id('user-' || p_cuenta), 'role', 'authenticated', 'aal', p_aal, 'ops_rol', 'superadmin',
    'exp', extract(epoch from now())::bigint + 3600) || p_extra)::text, true);
  set local role authenticated;
end $$;
create function tests.org(p text) returns uuid language sql stable security definer as $$ select id from grupo.organizacion where nombre = p $$;
create function tests.msg(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ': ' || sqlerrm;
end $$;
create function tests.detalle(p_sql text) returns text language plpgsql as $$
declare d text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics d = pg_exception_detail;
  return coalesce(d, '');
end $$;
-- Tablas (de cualquier esquema propio) en las que la sesión vigente ve alguna fila, o vacío. Se ejecuta con los derechos de quien llama.
create function tests.tablas_con_filas(p_excluir text default '^$') returns text language plpgsql as $$
declare
  r record;
  n bigint;
  v text[] := '{}';
begin
  for r in select ns.nspname as esquema, c.relname as tabla
             from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
            where c.relkind in ('r', 'p') and ns.nspname !~ '^(pg_|information_schema$|tests$|auth$|extensions$|storage$)'
              and (ns.nspname || '.' || c.relname) !~ p_excluir
            order by 1, 2 loop
    begin
      execute format('select count(*) from %I.%I', r.esquema, r.tabla) into n;
      if n > 0 then v := v || (r.esquema || '.' || r.tabla); end if;
    exception when insufficient_privilege then null;
    end;
  end loop;
  return coalesce(array_to_string(v, ','), '');
end $$;
-- Catálogos de plataforma que lee cualquier sesión con cuenta: precios, planes y módulos. No llevan datos de ninguna empresa.
create function tests.catalogos() returns text language sql immutable as $$
  select 'cobro.complemento,cobro.complemento_modulo,cobro.lista_precios,cobro.mercado,cobro.modalidad,cobro.modalidad_instalacion_incluida,cobro.modalidad_plan,cobro.paquete_instalacion,cobro.plan,cobro.plan_modulo,cobro.precio,core.modulo_catalogo' $$;
create function tests.n_tenants() returns int language sql stable security definer as $$ select count(*)::int from core.tenant $$;
-- Filas de la cadena de auditoría de una empresa con esa acción.
create function tests.n_aud(p_t text, p_accion text) returns bigint language sql stable security definer as $$
  select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-' || p_t) and accion = p_accion $$;
-- Sesión de soporte creada por el propietario con las fechas que se quieran (los disparadores de instantes no actúan en modo réplica).
create function tests.sesion_en(p_clave text, p_t text, p_agente text, p_inicio interval, p_fin interval) returns void language plpgsql as $$
begin
  set local session_replication_role = replica;
  insert into core.sesion_soporte (id, tenant_id, agente, ticket, motivo, consentimiento_por, inicio, consentimiento_en, fin)
  values (tests.id(p_clave), tests.id('tenant-' || p_t), tests.id('user-' || p_agente), 'T-' || p_clave, 'Sesión de prueba con fechas fijadas a mano',
          tests.id('user-admin_tenant-' || p_t), now() + p_inicio, now() + p_inicio, now() + p_fin);
  set local session_replication_role = origin;
end $$;

-- ===========================================================================================
-- 1. Estructura y permisos
-- ===========================================================================================
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('grupo_mi_estado', 'grupo_mi_organizacion', 'grupo_administradores', 'grupo_auditoria',
                                                      'grupo_consultas_sobre_mi_empresa', 'grupo_perfil', 'soporte_abrir', 'soporte_cerrar',
                                                      'soporte_sesiones', 'soporte_resumen', 'plataforma_auditoria', 'plataforma_empresas_plan',
                                                      'plataforma_buscar_cuenta')), 13::bigint, 'existen las trece funciones de la API');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('grupo_mi_estado', 'grupo_mi_organizacion', 'grupo_administradores', 'grupo_auditoria',
                                                      'grupo_consultas_sobre_mi_empresa', 'grupo_perfil', 'soporte_abrir', 'soporte_cerrar',
                                                      'soporte_sesiones', 'soporte_resumen', 'plataforma_auditoria', 'plataforma_empresas_plan',
                                                      'plataforma_buscar_cuenta')
              and has_function_privilege('authenticated', p.oid, 'execute')), 13::bigint, 'authenticated las ejecuta');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('grupo_mi_estado', 'grupo_mi_organizacion', 'grupo_administradores', 'grupo_auditoria',
                                                      'grupo_consultas_sobre_mi_empresa', 'grupo_perfil', 'soporte_abrir', 'soporte_cerrar',
                                                      'soporte_sesiones', 'soporte_resumen', 'plataforma_auditoria', 'plataforma_empresas_plan',
                                                      'plataforma_buscar_cuenta')
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute')
                   or has_function_privilege('service_role', p.oid, 'execute'))), 0::bigint, 'anon, PUBLIC y el rol de servicio no ejecutan ninguna');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'grupo' and p.proname in ('mi_estado', 'mi_organizacion', 'administradores', 'leer_auditoria', 'consultas_sobre_mi_empresa', 'perfil')
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute')
                   or has_function_privilege('service_role', p.oid, 'execute') or not has_function_privilege('authenticated', p.oid, 'execute'))),
  0::bigint, 'las seis funciones nuevas de grupo las ejecuta authenticated y nadie más');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where ((n.nspname = 'grupo' and p.proname in ('mi_estado', 'mi_organizacion', 'administradores', 'leer_auditoria', 'consultas_sobre_mi_empresa', 'perfil'))
                or (n.nspname = 'plataforma' and p.proname = 'exigir_admin_cliente')
                or (n.nspname = 'api' and p.proname in ('soporte_abrir', 'soporte_cerrar', 'soporte_sesiones', 'soporte_resumen', 'plataforma_auditoria',
                                                        'plataforma_empresas_plan', 'plataforma_buscar_cuenta')))
              and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c = 'search_path=pg_catalog, pg_temp')),
  0::bigint, 'toda función SECURITY DEFINER nueva fija su ruta de búsqueda');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'plataforma' and p.proname = 'exigir_admin_cliente' and has_function_privilege('authenticated', p.oid, 'execute')),
  0::bigint, 'el auxiliar de plataforma no lo ejecuta ninguna sesión de la API');
-- Ninguna función nueva recibe una organización: la organización sale de la cuenta firmada. Las de soporte reciben un tenant solo para confirmarlo
-- contra el claim (soporte_abrir) o ninguno.
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('grupo', 'api') and p.proname in ('mi_estado', 'mi_organizacion', 'administradores', 'leer_auditoria', 'consultas_sobre_mi_empresa', 'perfil',
                  'grupo_mi_estado', 'grupo_mi_organizacion', 'grupo_administradores', 'grupo_auditoria', 'grupo_consultas_sobre_mi_empresa', 'grupo_perfil')
              and coalesce(p.proargnames::text, '') ~* 'organizacion|p_org|tenant'),
  0::bigint, 'ninguna función de grupo nueva recibe una organización ni un tenant');
select is((select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('soporte_abrir', 'soporte_cerrar', 'soporte_sesiones', 'soporte_resumen', 'plataforma_auditoria',
                                                      'plataforma_empresas_plan', 'plataforma_buscar_cuenta') and coalesce(p.proargnames::text, '') ~* 'tenant'),
  'plataforma_auditoria,soporte_abrir', 'solo la auditoría (filtro del superadministrador) y soporte_abrir (confirmación contra el claim) reciben un tenant');
-- Tabla nueva: RLS, política, solo inserción y ningún permiso de la API.
select is((select c.relrowsecurity from pg_class c where c.oid = 'plataforma.busqueda_cuenta'::regclass), true, 'plataforma.busqueda_cuenta tiene RLS');
select is((select count(*) from pg_policy p where p.polrelid = 'plataforma.busqueda_cuenta'::regclass), 1::bigint, 'y su política');
select is((select count(*) from unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p
            where has_table_privilege(r, 'plataforma.busqueda_cuenta', p)), 0::bigint, 'ningún rol de la API la lee ni la escribe');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'plataforma' and c.relkind = 'r' and (not c.relrowsecurity or not exists (select 1 from pg_policy p where p.polrelid = c.oid))),
  0::bigint, 'toda tabla de plataforma tiene RLS y política');
select is((select count(*) from pg_attribute a where a.attrelid = 'plataforma.busqueda_cuenta'::regclass and a.attnum > 0 and not a.attisdropped
              and a.atttypid in ('text'::regtype, 'varchar'::regtype)), 0::bigint, 'busqueda_cuenta no guarda ningún texto: ni el correo buscado');

-- ===========================================================================================
-- 2. Preparación de los dos grupos
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.grupo_mi_estado() ->> 'estado', 'sin_grupo', 'antes de crear nada, A no pertenece a ningún grupo');
select is(api.grupo_mi_estado() -> 'organizacion', 'null'::jsonb, 'y no hay organización');
select is(api.grupo_crear_organizacion('Grupo Uno') ->> 'estado', 'creada', 'A crea el Grupo Uno');
select is(api.grupo_anadir_administrador(tests.id('user-ga1')) ->> 'estado', 'invitada', 'invita a la cuenta ga1');
select tests.actuar_grupo('ga1');
select is(api.grupo_aceptar_administrador((select invitacion_id from api.grupo_invitaciones_administrador()), 'grupo-v1') ->> 'estado', 'administrador', 'ga1 acepta');
select is(api.grupo_invitar_empresa(tests.id('tenant-b')) ->> 'estado', 'invitada', 'ga1 invita a B');
select tests.actuar('admin_tenant', 'b');
select is(api.grupo_mi_estado() ->> 'estado', 'sin_grupo', 'con la invitación pendiente B sigue sin grupo');
select is((api.grupo_mi_estado() ->> 'invitaciones_pendientes')::int, 1, 'y ve que tiene una invitación pendiente');
select is(api.grupo_aceptar_invitacion((select pertenencia_id from api.grupo_invitaciones_recibidas()), 'grupo-v1') ->> 'estado', 'activa', 'B acepta');
select tests.actuar('admin_tenant', 'c');
select is(api.grupo_crear_organizacion('Grupo Dos') ->> 'estado', 'creada', 'C crea el Grupo Dos');
select is(api.grupo_anadir_administrador(tests.id('user-ga2')) ->> 'estado', 'invitada', 'e invita a ga2');
select tests.actuar_grupo('ga2');
select is(api.grupo_aceptar_administrador((select invitacion_id from api.grupo_invitaciones_administrador()), 'grupo-v1') ->> 'estado', 'administrador', 'ga2 acepta');
select is(api.grupo_invitar_empresa(tests.id('tenant-d')) ->> 'estado', 'invitada', 'ga2 invita a D');
select tests.actuar('admin_tenant', 'd');
select is(api.grupo_aceptar_invitacion((select pertenencia_id from api.grupo_invitaciones_recibidas()), 'grupo-v1') ->> 'estado', 'activa', 'D acepta');

-- ===========================================================================================
-- 3. api.grupo_mi_estado
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.grupo_mi_estado() ->> 'estado', 'activa', 'A está activa en su grupo');
select is(api.grupo_mi_estado() #>> '{organizacion,nombre}', 'Grupo Uno', 'con el nombre de la organización');
select is(api.grupo_mi_estado() #>> '{organizacion,empresa_fundadora}', 'Empresa simulada A', 'y el de la empresa fundadora');
select ok((api.grupo_mi_estado() ->> 'activa_desde')::timestamptz <= now(), 'y desde cuándo');
select is((api.grupo_mi_estado() ->> 'es_fundadora')::boolean, true, 'A es la fundadora');
select is(api.grupo_mi_estado() ->> 'consentimiento', 'grupo-v1', 'con la versión del consentimiento aceptada');
select tests.actuar('admin_tenant', 'b');
select is(api.grupo_mi_estado() #>> '{organizacion,nombre}', 'Grupo Uno', 'B está en el Grupo Uno');
select is((api.grupo_mi_estado() ->> 'es_fundadora')::boolean, false, 'y no es la fundadora');
select is((select count(*) from unnest(array['Empresa simulada C', 'Empresa simulada D', 'Empresa simulada E', 'Grupo Dos', tests.id('tenant-c')::text,
                                              tests.id('tenant-d')::text, tests.id('tenant-e')::text, tests.id('tenant-b')::text]) w
            where api.grupo_mi_estado()::text like '%' || w || '%'), 0::bigint, 'B no sabe nada del otro grupo ni de empresas ajenas, ni su propio identificador');
select tests.actuar('admin_tenant', 'c');
select is(api.grupo_mi_estado() #>> '{organizacion,nombre}', 'Grupo Dos', 'C está en el Grupo Dos');
select is((select count(*) from unnest(array['Grupo Uno', 'Empresa simulada A', 'Empresa simulada B']) w where api.grupo_mi_estado()::text like '%' || w || '%'), 0::bigint,
  'y no ve nada del Grupo Uno');
select tests.actuar('admin_tenant', 'e');
select is(api.grupo_mi_estado() ->> 'estado', 'sin_grupo', 'E, fuera de todo grupo, está sin grupo');
select is(api.grupo_mi_estado() -> 'activa_desde', 'null'::jsonb, 'y sin fecha');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.grupo_mi_estado()$$, '42501', 'Solo el administrador de la empresa con segundo factor', 'sin segundo factor no se contesta');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.grupo_mi_estado()$$, '42501', null, 'el supervisor no');
select tests.actuar('dispatcher', 'a');
select throws_ok($$select api.grupo_mi_estado()$$, '42501', null, 'el dispatcher tampoco');
select tests.actuar('operario', 'a');
select throws_ok($$select api.grupo_mi_estado()$$, '42501', null, 'ni el operario');
select tests.actuar_grupo('ga1');
select throws_ok($$select api.grupo_mi_estado()$$, '42501', null, 'una cuenta de grupo sin empresa no tiene estado de empresa');
select tests.actuar_super();
select throws_ok($$select api.grupo_mi_estado()$$, '42501', null, 'el superadministrador de plataforma tampoco');
select tests.anonimo();
select throws_ok($$select api.grupo_mi_estado()$$, '42501', null, 'ni un anónimo');
-- Un administrador retirado con el token viejo: el claim dura lo que el token, el rol se confirma contra la tabla.
reset role;
delete from core.rol_usuario where user_id = tests.id('user-admin_tenant-e') and tenant_id = tests.id('tenant-e');
select tests.actuar('admin_tenant', 'e');
select throws_ok($$select api.grupo_mi_estado()$$, '42501', null, 'un administrador retirado con un token viejo no recibe nada');

-- ===========================================================================================
-- 4. api.grupo_mi_organizacion y api.grupo_administradores
-- ===========================================================================================
select tests.actuar_grupo('ga1');
select is(api.grupo_mi_organizacion() ->> 'nombre', 'Grupo Uno', 'ga1 ve su organización');
select is(api.grupo_mi_organizacion() ->> 'empresa_fundadora', 'Empresa simulada A', 'con la empresa fundadora');
select is((api.grupo_mi_organizacion() ->> 'empresas_activas')::int, 2, 'dos empresas activas');
select is((api.grupo_mi_organizacion() ->> 'administradores')::int, 2, 'dos administradores');
select is(api.grupo_mi_organizacion() ->> 'consentimiento_vigente', 'grupo-v1', 'y la versión vigente del consentimiento');
select is((api.grupo_mi_organizacion() ->> 'umbral_privacidad')::int, 3, 'y el umbral de privacidad');
select is(jsonb_array_length(api.grupo_mi_organizacion() -> 'datos_compartidos'), 6, 'con la lista de datos que se comparten');
select is(jsonb_array_length(api.grupo_administradores()), 2, 'la lista tiene dos administradores');
select is((select count(*) from jsonb_array_elements(api.grupo_administradores()) x where (x ->> 'soy_yo')::boolean), 1::bigint, 'y uno es la propia sesión');
select is((select (x ->> 'cuenta')::uuid from jsonb_array_elements(api.grupo_administradores()) x where (x ->> 'soy_yo')::boolean), tests.id('user-ga1'), 'la propia');
select is(api.grupo_anadir_administrador(tests.id('user-libre')) ->> 'estado', 'invitada', 'ga1 invita a una cuenta libre');
select is((select count(*) from jsonb_array_elements(api.grupo_administradores()) x where x ->> 'estado' = 'invitado' and x ->> 'cuenta' = tests.id('user-libre')::text),
  1::bigint, 'que aparece como invitada');
select is((select count(*) from unnest(array['@prueba.invalid', 'email']) w where api.grupo_administradores()::text like '%' || w || '%'), 0::bigint, 'sin correos');
select is(tests.msg($$select api.grupo_mi_organizacion()$$), 'ok', 'control: ga1 sigue pudiendo leer');
select tests.actuar_grupo('ga1', 'aal1');
select throws_ok($$select api.grupo_mi_organizacion()$$, '42501', 'Solo un administrador de grupo con segundo factor', 'sin segundo factor no se ve la organización');
select throws_ok($$select api.grupo_administradores()$$, '42501', null, 'ni la lista de administradores');
select tests.actuar_grupo('ga1', 'aal2', jsonb_build_object('exp', 1));
select throws_ok($$select api.grupo_mi_organizacion()$$, '42501', null, 'con el token caducado tampoco');
select tests.actuar_grupo('libre');
select throws_ok($$select api.grupo_mi_organizacion()$$, '42501', null, 'una cuenta que no administra ningún grupo no ve organización');
select throws_ok($$select api.grupo_administradores()$$, '42501', null, 'ni administradores');
select tests.actuar_grupo('ga2');
select is(api.grupo_mi_organizacion() ->> 'nombre', 'Grupo Dos', 'ga2 ve solo la suya');
select is((select count(*) from jsonb_array_elements(api.grupo_administradores()) x where x ->> 'cuenta' in (tests.id('user-ga1')::text, tests.id('user-libre')::text)),
  0::bigint, 'y no ve a los administradores del Grupo Uno');
select is((api.grupo_mi_organizacion() ->> 'empresas_activas')::int, 2, 'sus dos empresas');
-- Un administrador de grupo con claims de organización falsos ve igualmente la suya.
select tests.actuar_grupo('ga2', 'aal2', jsonb_build_object('ops_org', tests.org('Grupo Uno'), 'organizacion_id', tests.org('Grupo Uno')));
select is(api.grupo_mi_organizacion() ->> 'nombre', 'Grupo Dos', 'un claim de organización inventado no cambia la organización');
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.grupo_mi_organizacion()$$, '42501', null, 'el administrador de una empresa miembro, que no administra el grupo, no ve la organización');
select throws_ok($$select api.grupo_administradores()$$, '42501', null, 'ni la lista de administradores');
select tests.actuar_super();
select throws_ok($$select api.grupo_mi_organizacion()$$, '42501', null, 'el superadministrador de plataforma no administra grupos');
select tests.anonimo();
select throws_ok($$select api.grupo_mi_organizacion()$$, '42501', null, 'un anónimo tampoco');

-- ===========================================================================================
-- 5. Consultas del grupo y su vista por la empresa
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select is(api.grupo_consultas_sobre_mi_empresa(), '[]'::jsonb, 'B no tiene consultas antes de que el grupo consulte');
select tests.actuar_grupo('ga1');
select is((select count(*) from api.grupo_resumen_empresas(current_date - 8, current_date - 2)), 2::bigint, 'ga1 consulta el resumen de sus dos empresas');
select is((select count(*) from api.grupo_facturacion()), 2::bigint, 'y la facturación');
select tests.actuar_grupo('ga2');
select is((select count(*) from api.grupo_resumen_empresas(current_date - 8, current_date - 2)), 2::bigint, 'ga2 consulta el resumen de las suyas');
select tests.actuar('admin_tenant', 'b');
select is(jsonb_array_length(api.grupo_consultas_sobre_mi_empresa()), 2, 'B ve dos consultas sobre su empresa');
select is((select string_agg(x ->> 'funcion', ',' order by x ->> 'funcion') from jsonb_array_elements(api.grupo_consultas_sobre_mi_empresa()) x),
  'facturacion_consolidada,resumen_empresas', 'el resumen y la facturación');
select is((select count(*) from jsonb_array_elements(api.grupo_consultas_sobre_mi_empresa()) x where x ->> 'organizacion' <> 'Grupo Uno'), 0::bigint, 'todas del Grupo Uno');
select is((select x ->> 'desde' from jsonb_array_elements(api.grupo_consultas_sobre_mi_empresa()) x where x ->> 'funcion' = 'resumen_empresas'),
  (current_date - 8)::text, 'con el periodo consultado');
select is((select count(*) from unnest(array[tests.id('tenant-a')::text, tests.id('tenant-c')::text, tests.id('tenant-d')::text, tests.id('user-ga1')::text,
                                              tests.id('user-ga2')::text, 'actor', 'detalle', 'hash']) w where api.grupo_consultas_sobre_mi_empresa()::text like '%' || w || '%'),
  0::bigint, 'ni el identificador de otra empresa, ni el autor, ni el detalle de la cadena');
select tests.actuar('admin_tenant', 'a');
select is(jsonb_array_length(api.grupo_consultas_sobre_mi_empresa()), 2, 'A ve las suyas');
select tests.actuar('admin_tenant', 'c');
select is(jsonb_array_length(api.grupo_consultas_sobre_mi_empresa()), 1, 'C ve la del Grupo Dos y ninguna del Grupo Uno');
select is(api.grupo_consultas_sobre_mi_empresa() -> 0 ->> 'organizacion', 'Grupo Dos', 'del Grupo Dos');
reset role;
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('user-admin_tenant-e'), tests.id('tenant-e'), 'admin_tenant');
select tests.actuar('admin_tenant', 'e');
select is(api.grupo_consultas_sobre_mi_empresa(), '[]'::jsonb, 'E, fuera de todo grupo, no tiene consultas');
select tests.actuar('admin_tenant', 'b');
select is(jsonb_array_length(api.grupo_consultas_sobre_mi_empresa(1, 0)), 1, 'el límite de página se respeta');
select is(jsonb_array_length(api.grupo_consultas_sobre_mi_empresa(1, 1)), 1, 'y el desplazamiento da la otra');
select is(jsonb_array_length(api.grupo_consultas_sobre_mi_empresa(1, 2)), 0, 'y después no hay más');
select throws_ok($$select api.grupo_consultas_sobre_mi_empresa(0, 0)$$, '22023', null, 'un límite de 0 se rechaza');
select throws_ok($$select api.grupo_consultas_sobre_mi_empresa(201, 0)$$, '22023', null, 'uno de 201 también');
select throws_ok($$select api.grupo_consultas_sobre_mi_empresa(10, -1)$$, '22023', null, 'y un desplazamiento negativo');
select tests.actuar('admin_tenant', 'b', 'aal1');
select throws_ok($$select api.grupo_consultas_sobre_mi_empresa()$$, '42501', null, 'sin segundo factor no se ve');
select tests.actuar('supervisor', 'b');
select throws_ok($$select api.grupo_consultas_sobre_mi_empresa()$$, '42501', null, 'el supervisor no ve las consultas');
select tests.actuar_grupo('ga1');
select throws_ok($$select api.grupo_consultas_sobre_mi_empresa()$$, '42501', null, 'una cuenta de grupo sin empresa no usa la vista de empresa');
-- Tras salir del grupo la empresa sigue viendo lo que se consultó sobre ella.
select tests.actuar('admin_tenant', 'd');
select is(jsonb_array_length(api.grupo_consultas_sobre_mi_empresa()), 1, 'D ve la consulta del Grupo Dos');
select is(api.grupo_salir() ->> 'estado', 'baja', 'D sale del grupo');
select is(jsonb_array_length(api.grupo_consultas_sobre_mi_empresa()), 1, 'y sigue viendo lo que se consultó mientras estuvo');
select is(api.grupo_mi_estado() ->> 'estado', 'sin_grupo', 'y su estado cambia en la misma sesión');

-- ===========================================================================================
-- 6. api.grupo_auditoria
-- ===========================================================================================
select tests.actuar_grupo('ga1');
select is((api.grupo_auditoria() -> 'verificacion' ->> 'ok')::boolean, true, 'la cadena del Grupo Uno se verifica');
select ok((api.grupo_auditoria() ->> 'total')::int >= 8, 'y tiene las acciones del grupo');
select is((api.grupo_auditoria() -> 'verificacion' ->> 'filas_verificadas')::int, (api.grupo_auditoria() ->> 'total')::int, 'verifica todas las filas');
select is(jsonb_array_length(api.grupo_auditoria() -> 'filas'), (api.grupo_auditoria() ->> 'total')::int, 'y devuelve todas (caben en una página)');
select is((select (x ->> 'seq')::int from jsonb_array_elements(api.grupo_auditoria() -> 'filas') x limit 1), (api.grupo_auditoria() ->> 'total')::int, 'de la más reciente a la más antigua');
select is((select count(*) from jsonb_array_elements(api.grupo_auditoria() -> 'filas') x where x ->> 'accion' = 'consulta_agregada'), 4::bigint, 'con las consultas agregadas (dos empresas, dos funciones)');
select is((select count(*) from jsonb_array_elements(api.grupo_auditoria() -> 'filas') x where x ->> 'tenant_id' in (tests.id('tenant-c')::text, tests.id('tenant-d')::text)), 0::bigint,
  'ninguna fila del otro grupo');
select is((select count(*) from jsonb_array_elements(api.grupo_auditoria() -> 'filas') x where x ->> 'actor' in (tests.id('user-ga1')::text, tests.id('user-ga2')::text, tests.id('user-admin_tenant-a')::text)),
  0::bigint, 'el autor sale seudonimizado, no como cuenta');
select is((select count(*) from jsonb_array_elements(api.grupo_auditoria() -> 'filas') x where x ->> 'accion' = 'crear_organizacion' and x ->> 'empresa' = 'Empresa simulada A'),
  1::bigint, 'el nombre de la empresa sale mientras está activa');
select is((api.grupo_auditoria(null, null, 2, 0) -> 'filas' -> 0 ->> 'seq')::int, (api.grupo_auditoria() ->> 'total')::int, 'una página de dos empieza por la última');
select is(jsonb_array_length(api.grupo_auditoria(null, null, 2, 0) -> 'filas'), 2, 'con dos filas');
select isnt((api.grupo_auditoria(null, null, 2, 2) -> 'filas' -> 0 ->> 'seq'), (api.grupo_auditoria(null, null, 2, 0) -> 'filas' -> 0 ->> 'seq'), 'la segunda página es otra');
select is((api.grupo_auditoria(null, null, 2, 2) -> 'filas' -> 0 ->> 'seq')::int, (api.grupo_auditoria() ->> 'total')::int - 2, 'justo a continuación');
select is(jsonb_array_length(api.grupo_auditoria(now() + interval '1 day', now() + interval '2 days') -> 'filas'), 0, 'un periodo sin acciones devuelve cero filas');
select is((api.grupo_auditoria(now() + interval '1 day', now() + interval '2 days') -> 'verificacion' ->> 'ok')::boolean, true, 'pero la cadena entera se verifica igual');
select throws_ok($$select api.grupo_auditoria(null, null, 0, 0)$$, '22023', null, 'un límite de 0 se rechaza');
select throws_ok($$select api.grupo_auditoria(null, null, 201, 0)$$, '22023', null, 'uno de 201 también');
select throws_ok($$select api.grupo_auditoria(null, null, 10, -5)$$, '22023', null, 'un desplazamiento negativo también');
select throws_ok($$select api.grupo_auditoria(now(), now() - interval '1 day')$$, '22023', null, 'un periodo al revés también');
select throws_ok($$select api.grupo_auditoria(now() - interval '400 days', now())$$, '22023', null, 'y uno de más de 366 días');
select tests.actuar_grupo('ga2');
select is((select count(*) from jsonb_array_elements(api.grupo_auditoria() -> 'filas') x where x ->> 'tenant_id' in (tests.id('tenant-a')::text, tests.id('tenant-b')::text)), 0::bigint,
  'ga2 no ve ninguna fila del Grupo Uno');
select is((select count(*) from jsonb_array_elements(api.grupo_auditoria() -> 'filas') x where x ->> 'accion' = 'salir_del_grupo' and x ->> 'empresa' is null), 1::bigint,
  'D salió: su fila no lleva ya el nombre de la empresa');
-- Si la fundadora sale del grupo, su nombre deja de salir en la organización.
select tests.actuar('admin_tenant', 'c');
select is(api.grupo_salir() ->> 'estado', 'baja', 'C, la fundadora del Grupo Dos, sale');
select tests.actuar_grupo('ga2');
select is(api.grupo_mi_organizacion() -> 'empresa_fundadora', 'null'::jsonb, 'la organización ya no da el nombre de la fundadora');
select is((api.grupo_mi_organizacion() ->> 'empresas_activas')::int, 0, 'y no tiene empresas activas');
select is((select count(*) from jsonb_array_elements(api.grupo_auditoria() -> 'filas') x where x ->> 'empresa' is not null), 0::bigint, 'ninguna fila de su auditoría lleva ya el nombre de una empresa');
select is((api.grupo_auditoria() -> 'verificacion' ->> 'ok')::boolean, true, 'y su cadena sigue verificándose');
select tests.actuar_grupo('ga1', 'aal1');
select throws_ok($$select api.grupo_auditoria()$$, '42501', null, 'sin segundo factor no se lee la auditoría');
select tests.actuar_grupo('libre');
select throws_ok($$select api.grupo_auditoria()$$, '42501', null, 'una cuenta sin grupo tampoco');
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.grupo_auditoria()$$, '42501', null, 'ni el administrador de una empresa miembro');
select tests.actuar_super();
select throws_ok($$select api.grupo_auditoria()$$, '42501', null, 'ni el superadministrador');
select tests.anonimo();
select throws_ok($$select api.grupo_auditoria()$$, '42501', null, 'ni un anónimo');
-- Solo inserción y encadenada: una fila alterada (con los disparadores apartados a propósito) rompe la verificación en la fila alterada.
reset role;
select throws_ok($$update grupo.auditoria set detalle = '{"x": 1}'::jsonb where true$$, '42501', null, 'el propietario no modifica la auditoría del grupo');
select throws_ok($$delete from grupo.auditoria where true$$, '42501', null, 'ni la borra');
select throws_ok($$truncate grupo.auditoria$$, '42501', null, 'ni la vacía');
alter table grupo.auditoria disable trigger solo_insercion_fila;
update grupo.auditoria set detalle = detalle || '{"alterada": true}'::jsonb
 where organizacion_id = tests.org('Grupo Uno') and seq = 3;
alter table grupo.auditoria enable trigger solo_insercion_fila;
select tests.actuar_grupo('ga1');
select is((api.grupo_auditoria() -> 'verificacion' ->> 'ok')::boolean, false, 'la verificación detecta una fila alterada');
select is((api.grupo_auditoria() -> 'verificacion' ->> 'primera_rota')::int, 3, 'y dice cuál es la primera rota');
select is((api.grupo_auditoria() -> 'verificacion' ->> 'filas_verificadas')::int, 2, 'tras verificar las dos anteriores');
select tests.actuar_grupo('ga2');
select is((api.grupo_auditoria() -> 'verificacion' ->> 'ok')::boolean, true, 'y la cadena del otro grupo sigue intacta');

-- ===========================================================================================
-- 7. Cuenta de grupo sin empresa: perfil y ausencia de acceso
-- ===========================================================================================
select tests.actuar_grupo('ga1');
select is(api.grupo_perfil() ->> 'rol', 'admin_grupo', 'el perfil de ga1 es de administrador de grupo');
select is((api.grupo_perfil() ->> 'mfa')::boolean, true, 'con segundo factor');
select is(api.grupo_perfil() #>> '{organizacion,nombre}', 'Grupo Uno', 'y su organización');
select is((api.grupo_perfil() ->> 'tiene_empresa')::boolean, false, 'sin empresa');
select is(api.grupo_perfil() #>> '{tenant,id}', null, 'y sin tenant');
select is(jsonb_array_length(api.grupo_perfil() -> 'sedes') + jsonb_array_length(api.grupo_perfil() -> 'trabajadores') + jsonb_array_length(api.grupo_perfil() -> 'modulos'), 0,
  'sin sedes, trabajadores ni módulos');
select is((api.grupo_perfil() ->> 'usuario')::uuid, tests.id('user-ga1'), 'el perfil es de la propia cuenta');
select throws_ok($$select api.mi_perfil()$$, '42501', null, 'api.mi_perfil sigue contestando 42501 a una cuenta sin empresa: no cambia');
select tests.actuar_grupo('ga1', 'aal1');
select is((api.grupo_perfil() ->> 'mfa')::boolean, false, 'sin segundo factor el perfil lo dice, para que la interfaz lo pida');
select is(api.grupo_perfil() -> 'organizacion', 'null'::jsonb, 'y no da la organización');
select is(api.grupo_perfil() #>> '{tenant,nombre}', 'Grupo', 'ni su nombre');
select tests.actuar_grupo('ga1', 'aal2', jsonb_build_object('exp', 1));
select throws_ok($$select api.grupo_perfil()$$, '42501', null, 'con el token caducado no hay perfil');
select tests.actuar_grupo('ga1b');
select throws_ok($$select api.grupo_perfil()$$, '42501', null, 'una cuenta que ni administra un grupo ni tiene una invitación vigente no tiene perfil de grupo');
select tests.actuar_super();
select throws_ok($$select api.grupo_perfil()$$, '42501', null, 'ni el superadministrador');
select tests.anonimo();
select throws_ok($$select api.grupo_perfil()$$, '42501', null, 'ni un anónimo');
select tests.actuar('admin_tenant', 'a');
select is((api.grupo_perfil() ->> 'tiene_empresa')::boolean, true, 'el administrador de A, que también administra el grupo, tiene empresa');
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.grupo_perfil()$$, '42501', null, 'el de B, que no administra el grupo, no tiene perfil de grupo');
-- El hook de acceso no emite tenant ni rol a una cuenta de grupo sin empresa, y borra los que traiga el cliente.
reset role;
select is((app.custom_access_token_hook(jsonb_build_object('user_id', tests.id('user-ga1'),
             'claims', jsonb_build_object('sub', tests.id('user-ga1'), 'ops_tenant_id', tests.id('tenant-b'), 'ops_rol', 'admin_tenant'))) -> 'claims') ?| array['ops_tenant_id', 'ops_rol', 'ops_sedes'],
  false, 'el hook no da tenant ni rol a una cuenta de grupo sin empresa, y retira los forjados');
select is((app.custom_access_token_hook(jsonb_build_object('user_id', tests.id('user-admin_tenant-a'),
             'claims', jsonb_build_object('sub', tests.id('user-admin_tenant-a')))) -> 'claims' ->> 'ops_rol'), 'admin_tenant', 'control: a un administrador de empresa sí se lo da');
-- Con claims de tenant y de rol falsos, la cuenta de grupo sigue sin acceso a la empresa por ninguna función ni tabla.
select tests.actuar_grupo('ga1', 'aal2', jsonb_build_object('ops_tenant_id', tests.id('tenant-b'), 'ops_rol', 'admin_tenant'));
select is(left(tests.msg($$select api.mi_perfil()$$), 6), '42501:', 'ni con claims forjados una cuenta de grupo sin empresa abre el perfil de una empresa (el rol se confirma contra la tabla)');
select is(left(tests.msg($$select api.grupo_aceptar_invitacion(gen_random_uuid(), 'grupo-v1')$$), 6), '42501:', 'ni acepta nada como empresa');
select is(left(tests.msg($$select api.grupo_mi_estado()$$), 6), '42501:', 'ni lee el estado de la empresa forjada');
-- Ninguna tabla de negocio: la cuenta libre (sin ningún grupo) y ga1 (con grupo) solo ven catálogos de plataforma, nunca filas de una empresa.
select tests.actuar_grupo('libre');
select is(tests.tablas_con_filas(), tests.catalogos() || ',grupo.invitacion_admin', 'una cuenta sin grupo ni empresa solo lee catálogos de plataforma y su propia invitación de administrador');
select tests.actuar_grupo('ga1');
select is(tests.tablas_con_filas('^grupo\.'), tests.catalogos(), 'el administrador de grupo sin empresa solo lee, aparte del esquema grupo, esos mismos catálogos');
select is(tests.tablas_con_filas('^(grupo\.|cobro\.|core\.modulo_catalogo)'), '', 'y ninguna tabla de negocio de ninguna empresa');

-- ===========================================================================================
-- 8. Sesiones de soporte: abrir
-- ===========================================================================================
-- Sin sesión de soporte el superadministrador no lee nada de ninguna empresa.
select tests.actuar_super();
select is(tests.vis('core.sede') + tests.vis('core.trabajador') + tests.vis('core.tenant') + tests.vis('core.modulo_tenant'), 0::bigint,
  'sin sesión de soporte el superadministrador no lee sedes, trabajadores, empresas ni módulos de ninguna empresa');
select is(tests.vis('core.rol_usuario'), 1::bigint, 'de los roles solo lee el suyo');
select is(tests.tablas_con_filas('^(' || replace(replace(tests.catalogos(), '.', '\.'), ',', '|') || '|core\.rol_usuario)$'), '', 'ni ninguna otra tabla de negocio, salvo catálogos y su propio rol');
select throws_ok($$select api.soporte_resumen(gen_random_uuid())$$, '42501', 'La sesión de soporte no está abierta', 'ni pide un resumen sin sesión');
select is(tests.detalle($$select api.soporte_resumen(gen_random_uuid())$$), 'soporte_no_abierto', 'con el detalle de siempre');
select is(left(tests.msg(format($$select api.soporte_abrir(%L, 'Me abro una sesión a mí mismo', 'T-1', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin'))), 6), '42501:',
  'el superadministrador no se abre sesiones a sí mismo');
select is(tests.detalle(format($$select api.soporte_abrir(%L, 'Me abro una sesión a mí mismo', 'T-1', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin'))), 'consentimiento_del_cliente',
  'porque el consentimiento es del cliente');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from core.sesion_soporte), 0::bigint, 'todavía no hay ninguna sesión');
select is(left(tests.msg(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', %L, 2)$$, tests.id('tenant-a'), tests.id('user-superadmin'))), 6), '42501:',
  'el administrador de B no abre una sesión sobre A');
select throws_ok(format($$select api.soporte_abrir(%L, 'Corto', 'T-100', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '22023', null, 'sin motivo suficiente no se abre');
select throws_ok(format($$select api.soporte_abrir(%L, null, 'T-100', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '22023', null, 'ni sin motivo');
select throws_ok(format($$select api.soporte_abrir(%L, E'Motivo con direcci\u202Eón forzada', 'T-100', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '22023', null, 'ni con caracteres de dirección');
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '22023', null, 'ni sin ticket');
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', %L, 0)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '22023', null, 'ni de 0 horas');
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', %L, 9)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '22023', null, 'ni de 9 horas');
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', %L, null)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '22023', null, 'ni sin duración');
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', %L, 2)$$, tests.id('tenant-b'), tests.id('user-operario-b')), '22023', null, 'el agente tiene que ser superadministrador');
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', null, 2)$$, tests.id('tenant-b')), '22023', null, 'y existir');
select throws_ok(format($$select api.soporte_abrir(null, 'Revisar una incidencia de sincronización', 'T-100', %L, 2)$$, tests.id('user-superadmin')), '42501', null, 'sin empresa indicada no se abre');
select is((select count(*) from core.sesion_soporte), 0::bigint, 'ninguno de los intentos creó una sesión');
select tests.actuar('admin_tenant', 'b', 'aal1');
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '42501', null, 'sin segundo factor no se da el consentimiento');
select tests.actuar('supervisor', 'b');
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '42501', null, 'el supervisor no');
select tests.actuar('dispatcher', 'b');
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '42501', null, 'el dispatcher tampoco');
select tests.actuar('operario', 'b');
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '42501', null, 'ni el operario');
select tests.actuar_grupo('ga1');
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '42501', null, 'ni una cuenta de grupo sin empresa');
select tests.anonimo();
select throws_ok(format($$select api.soporte_abrir(%L, 'Revisar una incidencia de sincronización', 'T-100', %L, 2)$$, tests.id('tenant-b'), tests.id('user-superadmin')), '42501', null, 'ni un anónimo');
-- La apertura legítima.
select tests.actuar('admin_tenant', 'b');
select is(api.soporte_abrir(tests.id('tenant-b'), 'Revisar una incidencia de sincronización', 'T-100', tests.id('user-superadmin'), 2) ->> 'estado', 'abierta', 'el administrador de B abre una sesión de dos horas');
insert into tests.k select 'sesion-b', (select id::text from core.sesion_soporte where tenant_id = tests.id('tenant-b') and ticket = 'T-100');
reset role;
select is((select consentimiento_por from core.sesion_soporte where id = tests.u('sesion-b')), tests.id('user-admin_tenant-b'), 'el consentimiento queda a nombre del administrador de B');
select is((select agente from core.sesion_soporte where id = tests.u('sesion-b')), tests.id('user-superadmin'), 'el agente es el superadministrador');
select is((select fin - inicio from core.sesion_soporte where id = tests.u('sesion-b')), interval '2 hours', 'dura dos horas, contadas desde ahora');
select is((select inicio from core.sesion_soporte where id = tests.u('sesion-b')), now(), 'y empieza ahora, lo fija el servidor');
select is(tests.n_aud('b', 'soporte.abrir'), 1::bigint, 'queda anotada en la cadena de auditoría de B');
select is((select count(*) from ledger.auditoria_admin where tenant_id <> tests.id('tenant-b') and accion like 'soporte.%'), 0::bigint, 'y en la de ninguna otra empresa (antes del tope diario)');
select is((select despues::jsonb ->> 'ticket' from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'soporte.abrir'), 'T-100', 'con el ticket');
select is((select actor from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'soporte.abrir'), ledger.seudonimo_autor(tests.id('tenant-b'), tests.id('user-admin_tenant-b'), false),
  'y el autor seudonimizado');
select isnt((select actor from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'soporte.abrir'), tests.id('user-admin_tenant-b'), 'no la cuenta');
select is((ledger.verificar_auditoria(tests.id('tenant-b')) ->> 'ok')::boolean, true, 'la cadena de B se verifica');
select throws_ok($$update core.sesion_soporte set fin = fin + interval '1 hour' where true$$, '42501', null, 'la sesión no se alarga: es de solo inserción');
select throws_ok($$delete from core.sesion_soporte where true$$, '42501', null, 'ni se borra');
select throws_ok($$update ledger.auditoria_admin set accion = 'x' where accion = 'soporte.abrir'$$, '42501', null, 'ni se altera su anotación');
-- Tope de sesiones por día.
insert into core.sesion_soporte (tenant_id, agente, ticket, motivo, consentimiento_por, fin)
select tests.id('tenant-a'), tests.id('user-superadmin2'), 'T-' || g, 'Sesión de relleno para el tope diario', tests.id('user-admin_tenant-a'), now() + interval '1 hour' from generate_series(1, 19) g;
select tests.actuar('admin_tenant', 'a');
select is(api.soporte_abrir(tests.id('tenant-a'), 'La vigésima sesión de las últimas 24 horas', 'T-120', tests.id('user-superadmin2'), 1) ->> 'estado', 'abierta', 'la vigésima sesión del día se abre');
select throws_ok(format($$select api.soporte_abrir(%L, 'La vigesimoprimera sesión de las últimas 24 horas', 'T-121', %L, 1)$$, tests.id('tenant-a'), tests.id('user-superadmin2')), 'P0001', null, 'la siguiente se rechaza');
select is(tests.detalle(format($$select api.soporte_abrir(%L, 'La vigesimoprimera sesión de las últimas 24 horas', 'T-121', %L, 1)$$, tests.id('tenant-a'), tests.id('user-superadmin2'))), 'limite_sesiones', 'con su detalle');

-- ===========================================================================================
-- 9. Sesiones de soporte: lo que ve el agente
-- ===========================================================================================
select tests.actuar_super();
select is(jsonb_array_length(api.soporte_sesiones()), 1, 'el superadministrador ve su sesión (la de B)');
select is(api.soporte_sesiones() -> 0 ->> 'empresa', 'Empresa simulada B', 'con el nombre de la empresa');
select is(api.soporte_sesiones() -> 0 ->> 'ticket', 'T-100', 'el ticket');
select is(api.soporte_sesiones() -> 0 ->> 'motivo', 'Revisar una incidencia de sincronización', 'el motivo');
select is((api.soporte_sesiones() -> 0 ->> 'agente_soy_yo')::boolean, true, 'es suya');
select is(api.soporte_sesiones() -> 0 -> 'cerrada_en', 'null'::jsonb, 'y no está cerrada');
select is((select count(*) from jsonb_object_keys(api.soporte_sesiones() -> 0) k where k in ('consentimiento_por', 'agente', 'worker_ref')), 0::bigint, 'sin la cuenta del cliente ni datos de personas');
select tests.actuar_super('superadmin2');
select is(jsonb_array_length(api.soporte_sesiones()), 20, 'el otro superadministrador ve solo las suyas, no la de B');
select is((select count(*) from jsonb_array_elements(api.soporte_sesiones()) x where x ->> 'empresa' <> 'Empresa simulada A'), 0::bigint, 'todas de A');
select tests.actuar_super('superadmin', 'aal1');
select throws_ok($$select api.soporte_sesiones()$$, '42501', null, 'sin segundo factor no se listan');
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.soporte_sesiones()$$, '42501', null, 'el administrador del cliente no usa la lista del agente');
select tests.actuar_grupo('ga1');
select throws_ok($$select api.soporte_sesiones()$$, '42501', null, 'ni una cuenta de grupo');
select tests.anonimo();
select throws_ok($$select api.soporte_sesiones()$$, '42501', null, 'ni un anónimo');

-- El resumen: solo lo que el diseño de soporte abre.
select tests.actuar_super();
select is((select array_agg(k order by k) from jsonb_object_keys(api.soporte_resumen(tests.u('sesion-b'))) k),
  array['empresa', 'modulos_activos', 'sedes', 'trabajadores_activos', 'ultima_actividad'], 'el resumen tiene exactamente cinco campos');
select is(api.soporte_resumen(tests.u('sesion-b')) ->> 'empresa', 'Empresa simulada B', 'la empresa');
select is((api.soporte_resumen(tests.u('sesion-b')) ->> 'sedes')::int, 1, 'una sede');
select is((api.soporte_resumen(tests.u('sesion-b')) ->> 'trabajadores_activos')::int, 1, 'un trabajador activo');
select is((select count(*) from jsonb_array_elements_text(api.soporte_resumen(tests.u('sesion-b')) -> 'modulos_activos') m where m = 'pausas'), 1::bigint, 'y sus módulos activos');
select isnt(api.soporte_resumen(tests.u('sesion-b')) -> 'ultima_actividad', 'null'::jsonb, 'con la última actividad');
select is((select count(*) from unnest(array[tests.wr('tr-b1')::text, tests.id('user-operario-b')::text, tests.id('user-admin_tenant-b')::text, tests.id('sede-b1')::text,
                                              tests.id('user-superadmin')::text, '@prueba.invalid']) w where api.soporte_resumen(tests.u('sesion-b'))::text like '%' || w || '%'),
  0::bigint, 'ningún trabajador, cuenta, correo ni identificador de sede sale en el resumen');
reset role;
insert into tests.k select 'n-leer', tests.n_aud('b', 'soporte.leer')::text;
select tests.actuar_super();
select ok(api.soporte_resumen(tests.u('sesion-b')) is not null, 'una lectura más del resumen');
reset role;
select is(tests.n_aud('b', 'soporte.leer'), tests.v('n-leer')::bigint + 1, 'cada lectura deja una fila en la cadena de B');
select is((select actor from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'soporte.leer' order by seq desc limit 1),
  ledger.seudonimo_autor(tests.id('tenant-b'), tests.id('user-superadmin'), false), 'con el agente seudonimizado');
select is(tests.n_aud('a', 'soporte.leer'), 0::bigint, 'y ninguna en la de A');
select tests.actuar_super();
-- Con la sesión abierta, el superadministrador lee lo que las políticas de soporte ya abren, de B y de nadie más.
select is((select count(*) from core.sede), 1::bigint, 'con la sesión abierta el superadministrador lee las sedes de B');
select is((select count(*) from core.sede where tenant_id = tests.id('tenant-a')), 0::bigint, 'y ninguna de A');
select is((select count(*) from core.trabajador_pii), 0::bigint, 'ni con sesión abierta lee datos personales');
select throws_ok($$insert into core.sede (tenant_id, nombre) values (tests.id('tenant-b'), 'escritura de soporte')$$, '42501', null, 'la sesión es de solo lectura');
-- Otro agente, otra empresa, otra sesión, sesión inexistente.
select tests.actuar_super('superadmin2');
select throws_ok(format($$select api.soporte_resumen(%L)$$, tests.u('sesion-b')), '42501', 'La sesión de soporte no está abierta', 'otro superadministrador no usa la sesión del primero');
select is((select count(*) from core.sede where tenant_id = tests.id('tenant-b')), 0::bigint, 'ni lee las sedes de B');
select throws_ok($$select api.soporte_resumen(null)$$, '42501', null, 'una sesión nula tampoco');
select tests.actuar_super('superadmin', 'aal1');
select throws_ok(format($$select api.soporte_resumen(%L)$$, tests.u('sesion-b')), '42501', null, 'sin segundo factor no se pide el resumen');
select tests.actuar_super('superadmin', 'aal2', jsonb_build_object('ops_tenant_id', tests.id('tenant-b')));
select throws_ok(format($$select api.soporte_resumen(%L)$$, tests.u('sesion-b')), '42501', null, 'un claim de tenant en una cuenta de plataforma la invalida');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format($$select api.soporte_resumen(%L)$$, tests.u('sesion-b')), '42501', null, 'el administrador del cliente no lee el resumen de soporte');
select tests.anonimo();
select throws_ok(format($$select api.soporte_resumen(%L)$$, tests.u('sesion-b')), '42501', null, 'ni un anónimo');
-- Caducada, futura y de otra empresa.
reset role;
select tests.sesion_en('sesion-caducada', 'a', 'superadmin', interval '-3 hours', interval '-1 hour');
select tests.sesion_en('sesion-futura', 'a', 'superadmin', interval '1 hour', interval '2 hours');
select tests.actuar_super();
select is((select count(*) from jsonb_array_elements(api.soporte_sesiones()) x where x ->> 'ticket' in ('T-sesion-caducada', 'T-sesion-futura')), 2::bigint, 'se listan la caducada y la futura');
select throws_ok(format($$select api.soporte_resumen(%L)$$, tests.id('sesion-caducada')), '42501', 'La sesión de soporte no está abierta', 'una sesión caducada no da resumen');
select throws_ok(format($$select api.soporte_resumen(%L)$$, tests.id('sesion-futura')), '42501', null, 'una que aún no ha empezado tampoco');
select is((select count(*) from core.sede where tenant_id = tests.id('tenant-a')), 0::bigint, 'y ninguna de las dos abre las sedes de A');
select is(tests.n_aud('a', 'soporte.leer'), 0::bigint, 'ni deja anotación de lectura');
select tests.actuar_super('superadmin2');
select is(api.soporte_resumen((select id from core.sesion_soporte where ticket = 'T-1' and tenant_id = tests.id('tenant-a'))) ->> 'empresa', 'Empresa simulada A', 'control: una sesión vigente del segundo agente sobre A sí da el resumen de A');
select is((select count(*) from core.sede where tenant_id = tests.id('tenant-b')), 0::bigint, 'y su sesión sobre A no abre B');

-- ===========================================================================================
-- 10. Sesiones de soporte: cerrar y caducar
-- ===========================================================================================
select tests.actuar_super('superadmin2');
select throws_ok(format($$select api.soporte_cerrar(%L)$$, tests.u('sesion-b')), '22023', 'Sesión de soporte no encontrada', 'otro superadministrador no cierra la sesión de otro');
select throws_ok($$select api.soporte_cerrar(gen_random_uuid())$$, '22023', 'Sesión de soporte no encontrada', 'una inexistente contesta lo mismo');
select tests.actuar('admin_tenant', 'a');
select throws_ok(format($$select api.soporte_cerrar(%L)$$, tests.u('sesion-b')), '22023', 'Sesión de soporte no encontrada', 'el administrador de A no cierra la sesión de B');
select tests.actuar('supervisor', 'b');
select throws_ok(format($$select api.soporte_cerrar(%L)$$, tests.u('sesion-b')), '22023', null, 'el supervisor de B tampoco');
select tests.actuar('admin_tenant', 'b', 'aal1');
select throws_ok(format($$select api.soporte_cerrar(%L)$$, tests.u('sesion-b')), '22023', null, 'ni el administrador de B sin segundo factor');
select tests.anonimo();
select throws_ok(format($$select api.soporte_cerrar(%L)$$, tests.u('sesion-b')), '42501', null, 'ni un anónimo');
select tests.actuar_super();
select is(api.soporte_cerrar(tests.u('sesion-b')) ->> 'estado', 'cerrada', 'el agente cierra su sesión');
select throws_ok(format($$select api.soporte_resumen(%L)$$, tests.u('sesion-b')), '42501', 'La sesión de soporte no está abierta', 'cerrada, ya no hay resumen');
select is((select count(*) from core.sede), 0::bigint, 'y el superadministrador vuelve a no ver nada de B');
select is(api.soporte_cerrar(tests.u('sesion-b')) ->> 'estado', 'ya_cerrada', 'cerrar otra vez no hace nada');
select is((select x ->> 'cerrada_en' is not null from jsonb_array_elements(api.soporte_sesiones()) x where x ->> 'ticket' = 'T-100'), true, 'la lista dice cuándo se cerró');
select is(api.soporte_cerrar(tests.id('sesion-caducada')) ->> 'estado', 'caducada', 'cerrar una caducada tampoco escribe nada');
reset role;
select is((select count(*) from core.sesion_soporte_cierre where sesion_id = tests.u('sesion-b')), 1::bigint, 'hay un solo cierre de la sesión');
select is((select cerrada_por from core.sesion_soporte_cierre where sesion_id = tests.u('sesion-b')), tests.id('user-superadmin'), 'hecho por el agente');
select is((select count(*) from core.sesion_soporte_cierre where sesion_id = tests.id('sesion-caducada')), 0::bigint, 'la caducada no tiene cierre');
select is(tests.n_aud('b', 'soporte.cerrar'), 1::bigint, 'el cierre queda en la cadena de B');
select is((select despues::jsonb ->> 'por' from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'soporte.cerrar'), 'agente', 'dice que lo cerró el agente');
select throws_ok($$update core.sesion_soporte_cierre set cerrada_por = cerrada_por where true$$, '42501', null, 'el cierre es de solo inserción');
-- El cierre por el cliente.
select tests.actuar('admin_tenant', 'b');
select is(api.soporte_abrir(tests.id('tenant-b'), 'Segunda revisión de la sincronización', 'T-101', tests.id('user-superadmin'), 1) ->> 'estado', 'abierta', 'B abre otra sesión');
insert into tests.k select 'sesion-b2', (select id::text from core.sesion_soporte where tenant_id = tests.id('tenant-b') and ticket = 'T-101');
select tests.actuar_super();
select is((select count(*) from core.sede), 1::bigint, 'el agente vuelve a leer las sedes de B');
select tests.actuar('admin_tenant', 'b');
select is(api.soporte_cerrar(tests.u('sesion-b2')) ->> 'estado', 'cerrada', 'el administrador de B cierra la sesión del agente');
select tests.actuar_super();
select is((select count(*) from core.sede), 0::bigint, 'y el acceso termina al instante');
select throws_ok(format($$select api.soporte_resumen(%L)$$, tests.u('sesion-b2')), '42501', null, 'sin resumen');
reset role;
select is((select despues::jsonb ->> 'por' from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'soporte.cerrar' order by seq desc limit 1), 'empresa', 'la cadena dice que lo cerró la empresa');
select is((select cerrada_por from core.sesion_soporte_cierre where sesion_id = tests.u('sesion-b2')), tests.id('user-admin_tenant-b'), 'a nombre del administrador');
-- Caducidad: una sesión vigente deja de serlo cuando llega su fin, sin que nadie la cierre.
select tests.sesion_en('sesion-a-poco', 'a', 'superadmin', interval '-1 hour', interval '1 hour');
select tests.actuar_super();
select is(api.soporte_resumen(tests.id('sesion-a-poco')) ->> 'empresa', 'Empresa simulada A', 'una sesión de A vigente da el resumen');
select is((select count(*) from core.sede where tenant_id = tests.id('tenant-a')), 2::bigint, 'y abre las sedes de A');
reset role;
-- Se mueve el fin de esa sesión al pasado con el propietario (apartando el disparador a propósito) para simular el paso del tiempo.
alter table core.sesion_soporte disable trigger solo_insercion_fila;
update core.sesion_soporte set fin = now() - interval '1 minute' where id = tests.id('sesion-a-poco');
alter table core.sesion_soporte enable trigger solo_insercion_fila;
select tests.actuar_super();
select throws_ok(format($$select api.soporte_resumen(%L)$$, tests.id('sesion-a-poco')), '42501', 'La sesión de soporte no está abierta', 'al llegar su fin la sesión caduca y no da resumen');
select is((select count(*) from core.sede where tenant_id = tests.id('tenant-a')), 0::bigint, 'ni abre las sedes de A');
select is(api.soporte_cerrar(tests.id('sesion-a-poco')) ->> 'estado', 'caducada', 'y la lista y el cierre la tratan como caducada');

-- ===========================================================================================
-- 11. api.plataforma_auditoria
-- ===========================================================================================
select tests.actuar_super();
select is(api.plataforma_auditoria() ->> 0 is not null, true, 'control: la auditoría de plataforma tiene filas');
select is((select count(*) from jsonb_array_elements(api.plataforma_auditoria()) x where x ->> 'accion' !~ '^(plataforma|soporte)\.'), 0::bigint, 'solo acciones de plataforma y de soporte');
select is((select count(*) from jsonb_array_elements(api.plataforma_auditoria()) x where x ->> 'accion' = 'soporte.abrir'), 3::bigint, 'tres aperturas (B dos veces, A cuando abrió la del tope; la de relleno no pasa por la función)');
select is((select count(*) from jsonb_array_elements(api.plataforma_auditoria()) x where x ->> 'accion' = 'soporte.abrir' and x ->> 'origen' <> 'empresa'), 0::bigint, 'abrir es origen empresa (el consentimiento)');
select is((select count(*) from jsonb_array_elements(api.plataforma_auditoria()) x where x ->> 'accion' = 'soporte.leer' and x ->> 'origen' <> 'soporte'), 0::bigint, 'leer es origen soporte');
select is((select string_agg(x ->> 'origen', ',' order by x ->> 'empresa', x ->> 'cuando') from jsonb_array_elements(api.plataforma_auditoria(tests.id('tenant-b'))) x where x ->> 'accion' = 'soporte.cerrar'),
  'soporte,empresa', 'cerrar es de soporte si lo cierra el agente y de la empresa si lo cierra el cliente');
select is((select count(*) from jsonb_array_elements(api.plataforma_auditoria()) x where x ->> 'actor' in (tests.id('user-superadmin')::text, tests.id('user-admin_tenant-b')::text)), 0::bigint,
  'el autor sale seudonimizado, nunca como cuenta');
select is((select count(*) from jsonb_array_elements(api.plataforma_auditoria()) x where x ? 'antes' or x ? 'despues'), 0::bigint, 'sin los textos de antes y después');
select is((select count(*) from jsonb_array_elements(api.plataforma_auditoria()) x where x::text like '%Revisar una incidencia%'), 0::bigint, 'ni el motivo, que está en la sesión');
select is((select array_agg(k order by k) from jsonb_object_keys(api.plataforma_auditoria() -> 0) k), array['accion', 'actor', 'cuando', 'empresa', 'id', 'objeto', 'origen', 'tenant_id'], 'las ocho columnas que espera la consola');
-- Una acción de plataforma de verdad.
select is(plataforma.activar_modulo(tests.id('tenant-b'), 'metodos_fichaje', 'ref-prueba-1') ->> 'estado', 'sin_cambio', 'el superadministrador toca un módulo de B (ya activo)');
select is((select count(*) from jsonb_array_elements(api.plataforma_auditoria(tests.id('tenant-b'))) x where x ->> 'accion' = 'plataforma.activar_modulo' and x ->> 'origen' = 'plataforma'), 1::bigint,
  'sale como acción de plataforma');
select is((select count(*) from jsonb_array_elements(api.plataforma_auditoria(tests.id('tenant-b'))) x where x ->> 'tenant_id' <> tests.id('tenant-b')::text), 0::bigint, 'el filtro por empresa filtra');
select is((select count(*) from jsonb_array_elements(api.plataforma_auditoria(tests.id('tenant-e'))) x), 0::bigint, 'una empresa sin acciones no devuelve nada');
select is((select (x ->> 'id')::int from jsonb_array_elements(api.plataforma_auditoria(null, null, null, 1, 0)) x), 1, 'el identificador de fila es la posición');
select is((select (x ->> 'id')::int from jsonb_array_elements(api.plataforma_auditoria(null, null, null, 1, 3)) x), 4, 'más el desplazamiento');
select is(jsonb_array_length(api.plataforma_auditoria(null, null, null, 2, 0)), 2, 'el límite se respeta');
select isnt(api.plataforma_auditoria(null, null, null, 1, 0) -> 0 ->> 'objeto', api.plataforma_auditoria(null, null, null, 1, 1) -> 0 ->> 'objeto', 'la segunda página es otra fila');
select is((api.plataforma_auditoria() -> 0 ->> 'cuando')::timestamptz >= (api.plataforma_auditoria() -> 1 ->> 'cuando')::timestamptz, true, 'de la más reciente a la más antigua');
select is(jsonb_array_length(api.plataforma_auditoria(null, now() + interval '1 day', now() + interval '2 days')), 0, 'un periodo futuro no tiene filas');
select is(jsonb_array_length(api.plataforma_auditoria(null, now() - interval '1 hour', now() + interval '1 hour')) > 0, true, 'y uno que incluye ahora, sí');
select throws_ok($$select api.plataforma_auditoria(null, null, null, 0, 0)$$, '22023', null, 'un límite de 0 se rechaza');
select throws_ok($$select api.plataforma_auditoria(null, null, null, 501, 0)$$, '22023', null, 'uno de 501 también');
select throws_ok($$select api.plataforma_auditoria(null, null, null, 10, 10001)$$, '22023', null, 'y un desplazamiento enorme');
select throws_ok($$select api.plataforma_auditoria(null, now(), now() - interval '1 day')$$, '22023', null, 'un periodo al revés');
select throws_ok($$select api.plataforma_auditoria(null, now() - interval '400 days', now())$$, '22023', null, 'o de más de 366 días');
select tests.actuar_super('superadmin', 'aal1');
select throws_ok($$select api.plataforma_auditoria()$$, '42501', null, 'sin segundo factor no se lee');
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.plataforma_auditoria()$$, '42501', null, 'el administrador de una empresa no lee la auditoría de plataforma');
select tests.actuar_grupo('ga1');
select throws_ok($$select api.plataforma_auditoria()$$, '42501', null, 'ni una cuenta de grupo');
select tests.anonimo();
select throws_ok($$select api.plataforma_auditoria()$$, '42501', null, 'ni un anónimo');

-- ===========================================================================================
-- 12. api.plataforma_empresas_plan
-- ===========================================================================================
select tests.actuar_super();
select is(jsonb_array_length(api.plataforma_empresas_plan()), tests.n_tenants(), 'la lista trae todas las empresas');
select is((select x ->> 'estado' from jsonb_array_elements(api.plataforma_empresas_plan()) x where x ->> 'tenant_id' = tests.id('tenant-a')::text), 'de_pago', 'A, en Profesional, es de pago');
select is((select x ->> 'plan' from jsonb_array_elements(api.plataforma_empresas_plan()) x where x ->> 'tenant_id' = tests.id('tenant-a')::text), 'profesional', 'con su plan');
select is((select x ->> 'plan' from jsonb_array_elements(api.plataforma_empresas_plan()) x where x ->> 'tenant_id' = tests.id('tenant-b')::text), 'completo', 'B está en Completo');
select is((select x ->> 'estado_suscripcion' from jsonb_array_elements(api.plataforma_empresas_plan()) x where x ->> 'tenant_id' = tests.id('tenant-a')::text), 'active', 'con el estado de su suscripción');
select is((select x ->> 'estado' from jsonb_array_elements(api.plataforma_empresas_plan()) x where x ->> 'tenant_id' = tests.id('tenant-c')::text), 'activa', 'C está en el plan Gratis y activa');
select is((select x ->> 'estado_gratis' from jsonb_array_elements(api.plataforma_empresas_plan()) x where x ->> 'tenant_id' = tests.id('tenant-a')::text), null, 'una empresa de pago no lleva estado Gratis');
select is((select x ->> 'estado' from jsonb_array_elements(api.plataforma_empresas_plan()) x where x ->> 'tenant_id' = tests.id('tenant-e')::text), 'sin_datos', 'una empresa sin fila de plan sale sin datos');
select is((select (x ->> 'trabajadores')::int from jsonb_array_elements(api.plataforma_empresas_plan()) x where x ->> 'tenant_id' = tests.id('tenant-a')::text), 3, 'con sus trabajadores activos');
select is((select (x ->> 'sedes')::int from jsonb_array_elements(api.plataforma_empresas_plan()) x where x ->> 'tenant_id' = tests.id('tenant-a')::text), 2, 'y sus sedes');
select is((select count(*) from jsonb_array_elements(api.plataforma_empresas_plan()) x where x ->> 'estado' not in ('activa', 'prueba', 'durmiente', 'lista_espera', 'de_pago', 'sin_datos')), 0::bigint,
  'todos los estados son de los seis conocidos');
select is((select count(*) from unnest(array['worker', 'nombre_cifrado', 'documento', 'stripe', 'sub_', 'cus_', 'correo', 'email']) w where api.plataforma_empresas_plan()::text like '%' || w || '%'), 0::bigint,
  'ninguna persona ni dato de Stripe');
select tests.actuar_super('superadmin', 'aal1');
select throws_ok($$select api.plataforma_empresas_plan()$$, '42501', null, 'sin segundo factor no se lee');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.plataforma_empresas_plan()$$, '42501', null, 'una empresa no ve el plan de las demás');
select tests.anonimo();
select throws_ok($$select api.plataforma_empresas_plan()$$, '42501', null, 'ni un anónimo');

-- ===========================================================================================
-- 13. api.plataforma_buscar_cuenta
-- ===========================================================================================
select tests.actuar_super();
select is(api.plataforma_buscar_cuenta('libre@prueba.invalid') ->> 'existe', 'true', 'una cuenta que existe se encuentra');
select is((api.plataforma_buscar_cuenta('libre@prueba.invalid') ->> 'usuario')::uuid, tests.id('user-libre'), 'con su identificador');
select is((api.plataforma_buscar_cuenta('libre@prueba.invalid') ->> 'libre_para_alta')::boolean, true, 'libre para el alta');
select is((api.plataforma_buscar_cuenta('  LIBRE@Prueba.Invalid ') ->> 'usuario')::uuid, tests.id('user-libre'), 'sin importar mayúsculas ni espacios');
select is((api.plataforma_buscar_cuenta('admin_tenant-a@prueba.invalid') ->> 'tiene_rol')::boolean, true, 'una cuenta con rol se dice');
select is((api.plataforma_buscar_cuenta('admin_tenant-a@prueba.invalid') ->> 'libre_para_alta')::boolean, false, 'y no está libre');
select is(api.plataforma_buscar_cuenta('no-existe@prueba.invalid') ->> 'existe', 'false', 'una que no existe, se dice');
select is(api.plataforma_buscar_cuenta('no-existe@prueba.invalid') -> 'usuario', 'null'::jsonb, 'sin identificador');
select is((select array_agg(k order by k) from jsonb_object_keys(api.plataforma_buscar_cuenta('libre@prueba.invalid')) k), array['confirmada', 'existe', 'libre_para_alta', 'tiene_rol', 'usuario'],
  'solo cinco campos: ni correo ni nombre');
select throws_ok($$select api.plataforma_buscar_cuenta('no es un correo')$$, '22023', null, 'un correo mal formado se rechaza');
select throws_ok($$select api.plataforma_buscar_cuenta(null)$$, '22023', null, 'uno nulo también');
select is(api.plataforma_buscar_cuenta('%@prueba.invalid') ->> 'existe', 'false', 'un comodín no es un patrón: se busca el texto exacto');
-- Quien no es superadministrador recibe lo mismo exista o no el correo, sin que se mire nada.
select tests.actuar('admin_tenant', 'a');
select is(tests.msg($$select api.plataforma_buscar_cuenta('libre@prueba.invalid')$$), tests.msg($$select api.plataforma_buscar_cuenta('no-existe@prueba.invalid')$$),
  'un administrador de empresa recibe el mismo error si el correo existe o no');
select is(left(tests.msg($$select api.plataforma_buscar_cuenta('libre@prueba.invalid')$$), 6), '42501:', 'que es 42501');
select is(left(tests.msg($$select api.plataforma_buscar_cuenta('no es un correo')$$), 6), '42501:', 'también con un correo mal formado: no se llega a validar');
select tests.actuar_grupo('ga1');
select is(tests.msg($$select api.plataforma_buscar_cuenta('libre@prueba.invalid')$$), tests.msg($$select api.plataforma_buscar_cuenta('no-existe@prueba.invalid')$$), 'una cuenta de grupo, igual');
select tests.actuar_super('superadmin', 'aal1');
select is(left(tests.msg($$select api.plataforma_buscar_cuenta('libre@prueba.invalid')$$), 6), '42501:', 'un superadministrador sin segundo factor, igual');
select tests.anonimo();
select is(left(tests.msg($$select api.plataforma_buscar_cuenta('libre@prueba.invalid')$$), 6), '42501:', 'un anónimo, igual');
reset role;
select is((select count(*) from plataforma.busqueda_cuenta), 10::bigint, 'solo cuentan las diez búsquedas válidas del superadministrador; ni las rechazadas ni las mal formadas dejan rastro');
select is((select count(distinct user_id) from plataforma.busqueda_cuenta), 1::bigint, 'todas de él');
select is((select count(*) from plataforma.busqueda_cuenta where huella = sha256(convert_to('libre@prueba.invalid', 'UTF8'))), 5::bigint, 'con la huella del correo normalizado y no el correo');
select throws_ok($$update plataforma.busqueda_cuenta set user_id = user_id where true$$, '42501', null, 'el registro de búsquedas es de solo inserción');
select throws_ok($$delete from plataforma.busqueda_cuenta where true$$, '42501', null, 'no se borra');
-- Tope por hora y por superadministrador.
select tests.actuar_super('superadmin2');
select is((select count(*) from generate_series(1, 30) g where (api.plataforma_buscar_cuenta('libre@prueba.invalid') ->> 'existe')::boolean), 30::bigint, 'treinta búsquedas en una hora se contestan');
select throws_ok($$select api.plataforma_buscar_cuenta('libre@prueba.invalid')$$, 'P0001', 'Demasiadas búsquedas de cuenta en la última hora', 'la 31 se rechaza');
select is(tests.detalle($$select api.plataforma_buscar_cuenta('libre@prueba.invalid')$$), 'limite_busquedas', 'con su detalle');
select tests.actuar_super();
select is(api.plataforma_buscar_cuenta('libre@prueba.invalid') ->> 'existe', 'true', 'el tope es por superadministrador: el otro sigue pudiendo');
reset role;
select is((select count(*) from plataforma.busqueda_cuenta where user_id = tests.id('user-superadmin2')), 30::bigint, 'y la rechazada no dejó fila');

select * from finish();
rollback;
