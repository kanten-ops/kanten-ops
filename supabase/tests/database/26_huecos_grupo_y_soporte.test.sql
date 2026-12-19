-- Cuatro huecos del servidor cerrados en 20270118000100 (D-104): (1) una cuenta sin empresa con una invitación de administrador de grupo
-- pendiente entra, la ve (con lo que se compartirá y la versión del consentimiento) y la acepta o rechaza sin recibir ningún dato de ninguna
-- empresa; (2) la empresa lista sus propias sesiones de soporte (abiertas y cerradas) con paginación; (3) el administrador del grupo cancela
-- una invitación de administrador pendiente con rastro en la auditoría encadenada; (4) la empresa elige agente de soporte entre los
-- registrados (nombre visible e identificador). Cada hueco con aislamiento entre dos empresas o dos grupos y casos de rechazo (rol equivocado,
-- sin segundo factor, otra empresa). Sintético: dos grupos (Uno con A y B; Dos con C y D) y una empresa (E) fuera de todo grupo.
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
            where n.nspname = 'api' and p.proname in ('grupo_cancelar_invitacion_administrador', 'plataforma_agente_registrar', 'plataforma_agente_actual',
                                                      'soporte_agentes', 'soporte_sesiones_empresa')
              and has_function_privilege('authenticated', p.oid, 'execute')), 5::bigint, 'authenticated ejecuta las cinco funciones nuevas de la API');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where ((n.nspname = 'api' and p.proname in ('grupo_cancelar_invitacion_administrador', 'plataforma_agente_registrar', 'plataforma_agente_actual',
                                                        'soporte_agentes', 'soporte_sesiones_empresa', 'grupo_invitaciones_administrador', 'grupo_aceptar_administrador'))
                or (n.nspname = 'grupo' and p.proname in ('cancelar_invitacion_administrador', 'invitaciones_administrador', 'aceptar_administrador', 'perfil', 'administradores')))
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute')
                   or has_function_privilege('service_role', p.oid, 'execute'))), 0::bigint, 'anon, PUBLIC y el rol de servicio no ejecutan ninguna');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where ((n.nspname = 'api' and p.proname in ('grupo_cancelar_invitacion_administrador', 'plataforma_agente_registrar', 'plataforma_agente_actual',
                                                        'soporte_agentes', 'soporte_sesiones_empresa'))
                or (n.nspname = 'grupo' and p.proname = 'cancelar_invitacion_administrador'))
              and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c = 'search_path=pg_catalog, pg_temp')),
  0::bigint, 'toda función SECURITY DEFINER nueva fija su ruta de búsqueda');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'grupo') and p.proname in ('soporte_agentes', 'soporte_sesiones_empresa', 'cancelar_invitacion_administrador',
                                                                  'grupo_cancelar_invitacion_administrador', 'plataforma_agente_registrar', 'plataforma_agente_actual')
              and coalesce(p.proargnames::text, '') ~* 'tenant|organizacion|p_org|p_user|agente'),
  0::bigint, 'ninguna función nueva recibe una empresa, una organización ni una cuenta: salen del token firmado');
select is((select c.relrowsecurity from pg_class c where c.oid = 'plataforma.agente_soporte'::regclass), true, 'plataforma.agente_soporte tiene RLS');
select is((select count(*) from pg_policy p where p.polrelid = 'plataforma.agente_soporte'::regclass), 1::bigint, 'y su política');
select is((select count(*) from unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p
            where has_table_privilege(r, 'plataforma.agente_soporte', p)), 0::bigint, 'ningún rol de la API la lee ni la escribe');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'plataforma' and c.relkind = 'r' and (not c.relrowsecurity or not exists (select 1 from pg_policy p where p.polrelid = c.oid))),
  0::bigint, 'toda tabla de plataforma tiene RLS y política');
select is((select count(*) from pg_attribute a where a.attrelid = 'plataforma.agente_soporte'::regclass and a.attnum > 0 and not a.attisdropped
              and a.attname in ('email', 'correo', 'nombre', 'telefono')), 0::bigint, 'el registro de agentes no guarda correo ni teléfono: solo el nombre visible');

-- ===========================================================================================
-- 2. Preparación de los dos grupos
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.grupo_crear_organizacion('Grupo Uno') ->> 'estado', 'creada', 'A crea el Grupo Uno');
select is(api.grupo_anadir_administrador(tests.id('user-ga1')) ->> 'estado', 'invitada', 'invita a ga1');
select tests.actuar_grupo('ga1');
select is(api.grupo_aceptar_administrador((select invitacion_id from api.grupo_invitaciones_administrador()), 'grupo-v1') ->> 'estado', 'administrador', 'ga1 acepta con la versión vigente');
select is(api.grupo_invitar_empresa(tests.id('tenant-b')) ->> 'estado', 'invitada', 'ga1 invita a B');
select tests.actuar('admin_tenant', 'b');
select is(api.grupo_aceptar_invitacion((select pertenencia_id from api.grupo_invitaciones_recibidas()), 'grupo-v1') ->> 'estado', 'activa', 'B acepta');
select tests.actuar('admin_tenant', 'c');
select is(api.grupo_crear_organizacion('Grupo Dos') ->> 'estado', 'creada', 'C crea el Grupo Dos');
select is(api.grupo_anadir_administrador(tests.id('user-ga2')) ->> 'estado', 'invitada', 'invita a ga2');
select tests.actuar_grupo('ga2');
select is(api.grupo_aceptar_administrador((select invitacion_id from api.grupo_invitaciones_administrador()), 'grupo-v1') ->> 'estado', 'administrador', 'ga2 acepta');
select is(api.grupo_invitar_empresa(tests.id('tenant-d')) ->> 'estado', 'invitada', 'ga2 invita a D');
select tests.actuar('admin_tenant', 'd');
select is(api.grupo_aceptar_invitacion((select pertenencia_id from api.grupo_invitaciones_recibidas()), 'grupo-v1') ->> 'estado', 'activa', 'D acepta');

-- ===========================================================================================
-- 3. Hueco 1: la cuenta con solo una invitación de administrador pendiente
-- ===========================================================================================
select tests.actuar_grupo('ga1');
select is(api.grupo_anadir_administrador(tests.id('user-ga1b')) ->> 'estado', 'invitada', 'ga1 invita a ga1b, una cuenta sin ningún rol de empresa');
select tests.actuar_grupo('ga1b');
select is(api.grupo_perfil() ->> 'rol', 'admin_grupo', 'ga1b, con una invitación pendiente, ya tiene perfil (antes recibía 42501)');
select is((api.grupo_perfil() ->> 'mfa')::boolean, true, 'con segundo factor');
select is((api.grupo_perfil() ->> 'es_administrador')::boolean, false, 'pero todavía no es administradora');
select is((api.grupo_perfil() ->> 'invitaciones_pendientes')::int, 1, 'y tiene una invitación pendiente');
select is(api.grupo_perfil() -> 'organizacion', 'null'::jsonb, 'no se le da la organización');
select is(api.grupo_perfil() #>> '{tenant,nombre}', 'Grupo', 'ni un nombre de empresa');
select is((api.grupo_perfil() ->> 'tiene_empresa')::boolean, false, 'sin empresa');
select is(jsonb_array_length(api.grupo_perfil() -> 'sedes') + jsonb_array_length(api.grupo_perfil() -> 'trabajadores') + jsonb_array_length(api.grupo_perfil() -> 'modulos'), 0, 'sin sedes, trabajadores ni módulos');
select is((select count(*) from api.grupo_invitaciones_administrador()), 1::bigint, 've su invitación');
select is((select organizacion from api.grupo_invitaciones_administrador()), 'Grupo Uno', 'con el nombre de la organización que invita');
select is((select consentimiento_version from api.grupo_invitaciones_administrador()), 'grupo-v1', 'y la versión del texto que tendrá que aceptar');
select is((select cardinality(datos_compartidos) from api.grupo_invitaciones_administrador()), 6, 'y la lista de datos que el grupo ve de cada empresa');
select is((select count(*) from unnest(array['Empresa simulada A', 'Empresa simulada B', 'Empresa simulada C', 'Empresa simulada D', 'Empresa simulada E', 'Grupo Dos',
                                              tests.id('tenant-a')::text, tests.id('tenant-b')::text, tests.id('tenant-c')::text, tests.id('tenant-d')::text, tests.id('tenant-e')::text]) w
            where (api.grupo_perfil()::text || (select coalesce(string_agg(i::text, ','), '') from api.grupo_invitaciones_administrador() i)) like '%' || w || '%'),
  0::bigint, 'ni el perfil ni la invitación nombran a ninguna empresa, ni al otro grupo, ni dan ningún identificador de empresa');
select is((select count(*) from unnest(array[
  'select api.grupo_mi_organizacion()', 'select api.grupo_administradores()', $q$select api.grupo_auditoria()$q$, $q$select * from api.grupo_empresas()$q$,
  $q$select * from api.grupo_resumen_empresas(current_date - 10, current_date)$q$, $q$select * from api.grupo_facturacion()$q$, $q$select * from api.grupo_facturacion_totales()$q$,
  'select api.grupo_mi_estado()', 'select * from api.grupo_invitaciones_recibidas()', 'select api.grupo_consultas_sobre_mi_empresa()', 'select api.grupo_verificar_auditoria()',
  'select api.grupo_invitar_empresa(gen_random_uuid())', 'select api.grupo_anadir_administrador(gen_random_uuid())']) q where left(tests.msg(q), 6) <> '42501:'),
  0::bigint, 'antes de aceptar, ninguna función de grupo ni de empresa le contesta');
select is(tests.tablas_con_filas(), tests.catalogos() || ',grupo.invitacion_admin', 'y solo lee catálogos de plataforma y su propia invitación: ninguna tabla de ninguna empresa');
-- Sin segundo factor: se sabe quién es, no se le cuenta nada.
select tests.actuar_grupo('ga1b', 'aal1');
select is((api.grupo_perfil() ->> 'mfa')::boolean, false, 'sin segundo factor el perfil lo dice, para que la interfaz lo pida');
select is((api.grupo_perfil() ->> 'invitaciones_pendientes')::int, 0, 'sin contar invitaciones');
select is(api.grupo_perfil() -> 'organizacion', 'null'::jsonb, 'ni dar organización');
select is(left(tests.msg($$select * from api.grupo_invitaciones_administrador()$$), 6), '42501:', 'sin segundo factor no se listan las invitaciones');
select is(left(tests.msg(format($$select api.grupo_aceptar_administrador(%L, 'grupo-v1')$$, gen_random_uuid())), 6), '42501:', 'ni se acepta nada');
select is(left(tests.msg($$select api.grupo_rechazar_administrador(gen_random_uuid())$$), 6), '42501:', 'ni se rechaza');
-- Consentimiento.
select tests.actuar_grupo('ga1b');
insert into tests.k select 'inv-ga1b', (select invitacion_id::text from api.grupo_invitaciones_administrador());
select throws_ok(format($$select api.grupo_aceptar_administrador(%L)$$, tests.u('inv-ga1b')), '22023', null, 'sin consentimiento no se acepta');
select is(tests.detalle(format($$select api.grupo_aceptar_administrador(%L)$$, tests.u('inv-ga1b'))), 'consentimiento_requerido', 'con su detalle');
select throws_ok(format($$select api.grupo_aceptar_administrador(%L, 'grupo-v0')$$, tests.u('inv-ga1b')), '22023', null, 'una versión antigua tampoco');
select throws_ok(format($$select api.grupo_aceptar_administrador(%L, '')$$, tests.u('inv-ga1b')), '22023', null, 'ni un texto vacío');
select is(tests.msg(format($$select api.grupo_aceptar_administrador(%L, 'grupo-v1')$$, gen_random_uuid())), tests.msg(format($$select api.grupo_aceptar_administrador(%L)$$, gen_random_uuid())),
  'una invitación que no existe contesta lo mismo con consentimiento o sin él: el consentimiento no revela nada antes');
reset role;
select is((select estado from grupo.invitacion_admin where id = tests.u('inv-ga1b')), 'pendiente', 'sigue pendiente');
select is((select count(*) from grupo.administrador where user_id = tests.id('user-ga1b')), 0::bigint, 'y ga1b no es administradora');
-- Otras cuentas no la ven ni la aceptan.
select tests.actuar_grupo('ga2');
select is((select count(*) from api.grupo_invitaciones_administrador()), 0::bigint, 'ga2 no ve la invitación de ga1b');
select is(left(tests.msg(format($$select api.grupo_aceptar_administrador(%L, 'grupo-v1')$$, tests.u('inv-ga1b'))), 6), '22023:', 'ni la acepta');
select is(left(tests.msg(format($$select api.grupo_rechazar_administrador(%L)$$, tests.u('inv-ga1b'))), 6), '22023:', 'ni la rechaza');
select tests.actuar('admin_tenant', 'e');
select is(left(tests.msg(format($$select api.grupo_aceptar_administrador(%L, 'grupo-v1')$$, tests.u('inv-ga1b'))), 6), '22023:', 'el administrador de otra empresa (E) tampoco la acepta');
select tests.actuar_super();
select is(left(tests.msg($$select api.grupo_perfil()$$), 6), '42501:', 'el superadministrador no tiene perfil de grupo');
select is(left(tests.msg(format($$select api.grupo_aceptar_administrador(%L, 'grupo-v1')$$, tests.u('inv-ga1b'))), 6), '42501:', 'ni acepta');
select tests.anonimo();
select is(left(tests.msg($$select api.grupo_perfil()$$), 6), '42501:', 'un anónimo tampoco');
-- Acepta.
select tests.actuar_grupo('ga1b');
select is(api.grupo_aceptar_administrador(tests.u('inv-ga1b'), 'grupo-v1') ->> 'estado', 'administrador', 'con la versión vigente, ga1b acepta y pasa a ser administradora');
select throws_ok(format($$select api.grupo_aceptar_administrador(%L, 'grupo-v1')$$, tests.u('inv-ga1b')), '22023', null, 'una invitación aceptada no se acepta otra vez');
select is((api.grupo_perfil() ->> 'es_administrador')::boolean, true, 'ahora su perfil dice que administra');
select is(api.grupo_perfil() #>> '{organizacion,nombre}', 'Grupo Uno', 'con su organización');
select is((api.grupo_perfil() ->> 'invitaciones_pendientes')::int, 0, 'y ninguna invitación pendiente');
select is(api.grupo_mi_organizacion() ->> 'nombre', 'Grupo Uno', 'y ya contesta la zona de grupo');
reset role;
select is((select consentimiento from grupo.invitacion_admin where id = tests.u('inv-ga1b')), 'grupo-v1', 'el consentimiento queda en la invitación');
select is((select detalle ->> 'consentimiento' from grupo.auditoria
            where accion = 'anadir_administrador' and detalle ->> 'invitacion' = tests.u('inv-ga1b')::text), 'grupo-v1', 'y en la auditoría encadenada del grupo');
-- Rechazar: otra cuenta.
select tests.actuar_grupo('ga1');
select is(api.grupo_anadir_administrador(tests.id('user-libre')) ->> 'estado', 'invitada', 'ga1 invita a una cuenta libre');
select tests.actuar_grupo('libre');
insert into tests.k select 'inv-libre', (select invitacion_id::text from api.grupo_invitaciones_administrador());
select is((api.grupo_perfil() ->> 'invitaciones_pendientes')::int, 1, 'libre entra y ve su invitación');
select is(api.grupo_rechazar_administrador(tests.u('inv-libre')) ->> 'estado', 'rechazada', 'la rechaza');
select throws_ok($$select api.grupo_perfil()$$, '42501', null, 'sin invitación vigente vuelve a no tener perfil de grupo');
select is((select count(*) from api.grupo_invitaciones_administrador()), 0::bigint, 'ni invitaciones');
select throws_ok(format($$select api.grupo_aceptar_administrador(%L, 'grupo-v1')$$, tests.u('inv-libre')), '22023', null, 'una invitación rechazada no se acepta');
-- Caducada: sin perfil.
select tests.actuar_grupo('ga1');
select is(api.grupo_anadir_administrador(tests.id('user-libre')) ->> 'estado', 'invitada', 'se le invita otra vez');
reset role;
update grupo.invitacion_admin set invitada_en = now() - interval '3 days', caduca_en = now() - interval '1 day' where user_id = tests.id('user-libre') and estado = 'pendiente';
select tests.actuar_grupo('libre');
select throws_ok($$select api.grupo_perfil()$$, '42501', null, 'una invitación caducada no da perfil');
select is((select count(*) from api.grupo_invitaciones_administrador()), 0::bigint, 'ni se lista');

-- ===========================================================================================
-- 4. Hueco 3: cancelar una invitación de administrador pendiente
-- ===========================================================================================
select tests.actuar_grupo('ga1');
reset role;
insert into auth.users (id, email) values (tests.id('user-inv-a'), 'inv-a@prueba.invalid'), (tests.id('user-inv-b'), 'inv-b@prueba.invalid');
select tests.actuar_grupo('ga1');
select is(api.grupo_anadir_administrador(tests.id('user-inv-a')) ->> 'estado', 'invitada', 'ga1 invita a inv-a');
select is(api.grupo_anadir_administrador(tests.id('user-inv-b')) ->> 'estado', 'invitada', 'y a inv-b');
select is((select count(*) from jsonb_array_elements(api.grupo_administradores()) x where x ->> 'estado' = 'invitado' and x ->> 'invitacion_id' is not null), 2::bigint,
  'la lista de administradores da el identificador de cada invitación pendiente');
select is((select count(*) from jsonb_array_elements(api.grupo_administradores()) x where x ->> 'estado' = 'activo' and x -> 'invitacion_id' <> 'null'::jsonb), 0::bigint, 'y ninguno en los activos');
select tests.actuar_grupo('inv-a');
insert into tests.k select 'inv-inv-a', (select invitacion_id::text from api.grupo_invitaciones_administrador());
select tests.actuar_grupo('inv-b');
insert into tests.k select 'inv-inv-b', (select invitacion_id::text from api.grupo_invitaciones_administrador());
select tests.actuar_grupo('ga1');
-- Rechazos antes de cancelar.
select tests.actuar_grupo('ga1', 'aal1');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a')), '42501', null, 'sin segundo factor no se cancela');
select tests.actuar_grupo('inv-b');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-b')), '42501', null, 'la propia invitada no la cancela (la rechaza)');
select tests.actuar('supervisor', 'a');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a')), '42501', null, 'el supervisor no');
select tests.actuar('dispatcher', 'a');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a')), '42501', null, 'el dispatcher tampoco');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a')), '42501', null, 'ni el operario');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a')), '42501', null, 'el administrador de B, que es del grupo pero no lo administra, no cancela');
select tests.actuar('admin_tenant', 'e');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a')), '42501', null, 'ni el de una empresa fuera de todo grupo');
select tests.actuar_super();
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a')), '42501', null, 'ni el superadministrador');
select tests.anonimo();
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a')), '42501', null, 'ni un anónimo');
-- Otro grupo: contesta lo mismo que si no existiera.
select tests.actuar_grupo('ga2');
select is(tests.msg(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a'))), tests.msg(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, gen_random_uuid())),
  'el administrador del Grupo Dos recibe, sobre una invitación del Grupo Uno, lo mismo que sobre una que no existe');
select is(left(tests.msg(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a'))), 6), '22023:', 'que es 22023');
select tests.actuar('admin_tenant', 'c');
select is(left(tests.msg(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a'))), 6), '22023:', 'y el administrador de C, que administra el Grupo Dos, igual');
reset role;
select is((select estado from grupo.invitacion_admin where id = tests.u('inv-inv-a')), 'pendiente', 'la invitación sigue pendiente');
-- Cancela el administrador del grupo.
select tests.actuar_grupo('ga1');
select is(api.grupo_cancelar_invitacion_administrador(tests.u('inv-inv-a')) ->> 'estado', 'cancelada', 'ga1 cancela la invitación de inv-a');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-a')), '22023', null, 'cancelarla otra vez no existe');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-ga1b')), '22023', null, 'una invitación ya aceptada no se cancela');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, gen_random_uuid()), '22023', null, 'ni una inexistente');
select is((select count(*) from jsonb_array_elements(api.grupo_administradores()) x where x ->> 'estado' = 'invitado'), 1::bigint, 'la lista ya solo tiene la de inv-b');
select is((api.grupo_mi_organizacion() ->> 'invitaciones_administrador_pendientes')::int, 1, 'y el contador de la organización también');
select tests.actuar_grupo('inv-a');
select throws_ok($$select api.grupo_perfil()$$, '42501', null, 'inv-a ya no tiene perfil de grupo');
select is((select count(*) from api.grupo_invitaciones_administrador()), 0::bigint, 'ni invitación');
select is(left(tests.msg(format($$select api.grupo_aceptar_administrador(%L, 'grupo-v1')$$, tests.u('inv-inv-a'))), 6), '22023:', 'y no puede aceptarla');
select is(left(tests.msg(format($$select api.grupo_rechazar_administrador(%L)$$, tests.u('inv-inv-a'))), 6), '22023:', 'ni rechazarla');
reset role;
select is((select estado from grupo.invitacion_admin where id = tests.u('inv-inv-a')), 'cancelada', 'la fila queda en estado cancelada');
select isnt((select resuelta_en from grupo.invitacion_admin where id = tests.u('inv-inv-a')), null, 'con su fecha');
select isnt((select cancelada_por from grupo.invitacion_admin where id = tests.u('inv-inv-a')), null, 'y el autor seudonimizado');
select isnt((select cancelada_por from grupo.invitacion_admin where id = tests.u('inv-inv-a')), tests.id('user-ga1'), 'que no es la cuenta');
select is((select count(*) from grupo.auditoria where accion = 'cancelar_invitacion_administrador' and organizacion_id = tests.org('Grupo Uno')
              and detalle ->> 'invitacion' = tests.u('inv-inv-a')::text and seq is not null and hash is not null), 1::bigint, 'queda en la auditoría encadenada del grupo');
select is((select actor from grupo.auditoria where accion = 'cancelar_invitacion_administrador' and organizacion_id = tests.org('Grupo Uno')),
  (select cancelada_por from grupo.invitacion_admin where id = tests.u('inv-inv-a')), 'con el mismo autor seudonimizado');
select isnt((select detalle ->> 'cuenta' from grupo.auditoria where accion = 'cancelar_invitacion_administrador' and organizacion_id = tests.org('Grupo Uno')),
  tests.id('user-inv-a')::text, 'y la cuenta invitada también seudonimizada');
select is((select count(*) from grupo.auditoria where accion = 'cancelar_invitacion_administrador' and organizacion_id = tests.org('Grupo Dos')), 0::bigint, 'nada en la auditoría del otro grupo');
select tests.actuar_grupo('ga1');
select is((api.grupo_verificar_auditoria() ->> 'ok')::boolean, true, 'la cadena del Grupo Uno se verifica');
select is((select count(*) from jsonb_array_elements(api.grupo_auditoria() -> 'filas') f where f ->> 'accion' = 'cancelar_invitacion_administrador'), 1::bigint, 'y el administrador la lee');
select tests.actuar_grupo('ga2');
select is((select count(*) from jsonb_array_elements(api.grupo_auditoria() -> 'filas') f where f ->> 'accion' = 'cancelar_invitacion_administrador'), 0::bigint, 'el otro grupo no la ve');
-- La invitación cancelada no se puede alterar ni borrar por la API y se puede volver a invitar.
select throws_ok($$update grupo.invitacion_admin set estado = 'pendiente' where true$$, '42501', null, 'la API no escribe en las invitaciones');
select tests.actuar_grupo('ga1');
select is(api.grupo_anadir_administrador(tests.id('user-inv-a')) ->> 'estado', 'invitada', 'tras cancelar, se puede invitar de nuevo a la cuenta');
select is(api.grupo_cancelar_invitacion_administrador((select invitacion_id from jsonb_to_recordset(api.grupo_administradores()) as t(invitacion_id uuid, cuenta uuid, estado text) where cuenta = tests.id('user-inv-a') and estado = 'invitado')) ->> 'estado',
  'cancelada', 'y cancelarla otra vez');
-- Una invitación caducada no se cancela (no se lista).
reset role;
update grupo.invitacion_admin set invitada_en = now() - interval '20 days', caduca_en = now() - interval '6 days' where id = tests.u('inv-inv-b');
select tests.actuar_grupo('ga1');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, tests.u('inv-inv-b')), '22023', null, 'una invitación caducada ya no se cancela');
-- Un administrador retirado con el token viejo no cancela.
reset role;
insert into grupo.invitacion_admin (organizacion_id, user_id, invitada_por, caduca_en) values (tests.org('Grupo Uno'), tests.id('user-superadmin2'), null, now() + interval '5 days');
delete from grupo.administrador where user_id = tests.id('user-ga1b');
select tests.actuar_grupo('ga1b');
select throws_ok(format($$select api.grupo_cancelar_invitacion_administrador(%L)$$, (select id from grupo.invitacion_admin where user_id = tests.id('user-superadmin2'))), '42501', null,
  'una administradora retirada, con su token, ya no cancela');

-- ===========================================================================================
-- 5. Hueco 4: agentes de soporte elegibles
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.soporte_agentes(), '[]'::jsonb, 'sin ningún agente registrado, la lista está vacía');
select tests.actuar_super();
select is(api.plataforma_agente_actual(), null, 'el superadministrador aún no se ha registrado');
select is(api.plataforma_agente_registrar('Marta Soporte') ->> 'nombre_visible', 'Marta Soporte', 'el superadministrador se registra con su nombre visible');
select is((api.plataforma_agente_actual() ->> 'disponible')::boolean, true, 'disponible por defecto');
select is((api.plataforma_agente_actual() ->> 'usuario')::uuid, tests.id('user-superadmin'), 'la cuenta es la de la sesión');
select tests.actuar_super('superadmin2');
select is(api.plataforma_agente_registrar('  Luis Soporte ') ->> 'nombre_visible', 'Luis Soporte', 'el otro, con los espacios de los bordes recortados');
select throws_ok($$select api.plataforma_agente_registrar('x')$$, '22023', null, 'un nombre de un carácter no vale');
select throws_ok($$select api.plataforma_agente_registrar(repeat('x', 61))$$, '22023', null, 'ni uno de 61');
select throws_ok(format($$select api.plataforma_agente_registrar(%L)$$, E'Luis\nSoporte'), '22023', null, 'ni con un salto de línea');
select throws_ok(format($$select api.plataforma_agente_registrar(%L)$$, E'Luis\u202eSoporte'), '22023', null, 'ni con un carácter de dirección');
select throws_ok($$select api.plataforma_agente_registrar(null)$$, '22023', null, 'ni nulo');
select throws_ok($$select api.plataforma_agente_registrar('Luis Soporte', null)$$, '22023', null, 'ni sin decir si está disponible');
select tests.actuar('admin_tenant', 'a');
select is(jsonb_array_length(api.soporte_agentes()), 2, 'la empresa A ve a los dos agentes');
select is(api.soporte_agentes() -> 0 ->> 'nombre_visible', 'Luis Soporte', 'ordenados por nombre');
select is((api.soporte_agentes() -> 0 ->> 'id')::uuid, tests.id('user-superadmin2'), 'con su identificador');
select is((select string_agg(k, ',' order by k) from jsonb_object_keys(api.soporte_agentes() -> 0) k), 'id,nombre_visible', 'y solo nombre visible e identificador');
select is((select count(*) from unnest(array['@', 'prueba.invalid', 'disponible']) w where api.soporte_agentes()::text like '%' || w || '%'), 0::bigint, 'sin correos ni estado');
select tests.actuar('admin_tenant', 'b');
select is(api.soporte_agentes(), (select jsonb_agg(x) from (select api.soporte_agentes() -> 0 x union all select api.soporte_agentes() -> 1) q), 'B ve la misma lista: no depende de la empresa');
-- Disponibilidad y rastro.
select tests.actuar_super('superadmin2');
select is((api.plataforma_agente_registrar('Luis Soporte', false) ->> 'disponible')::boolean, false, 'Luis se marca como no disponible');
select tests.actuar('admin_tenant', 'a');
select is(jsonb_array_length(api.soporte_agentes()), 1, 'ya no se ofrece');
select is(api.soporte_agentes() -> 0 ->> 'nombre_visible', 'Marta Soporte', 'queda Marta');
select tests.actuar_super('superadmin2');
select is(api.plataforma_agente_registrar('Luis Soporte', true) ->> 'nombre_visible', 'Luis Soporte', 'vuelve a estar disponible');
select tests.actuar('admin_tenant', 'a');
select is(jsonb_array_length(api.soporte_agentes()), 2, 'y se ofrece de nuevo');
reset role;
select is((select count(*) from plataforma.agente_soporte where user_id = tests.id('user-superadmin2')), 3::bigint, 'cada cambio dejó su fila: el rastro conserva el historial');
select throws_ok($$update plataforma.agente_soporte set nombre_visible = 'Otro nombre' where true$$, '42501', null, 'el registro de agentes es de solo inserción');
select throws_ok($$delete from plataforma.agente_soporte where true$$, '42501', null, 'no se borra');
select throws_ok($$truncate plataforma.agente_soporte$$, '42501', null, 'ni se vacía');
-- Una cuenta que deja de ser superadministrador desaparece de la lista aunque siga registrada.
delete from core.rol_usuario where user_id = tests.id('user-superadmin2') and rol = 'superadmin';
select tests.actuar('admin_tenant', 'a');
select is(jsonb_array_length(api.soporte_agentes()), 1, 'quien deja de ser superadministrador ya no se ofrece');
reset role;
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('user-superadmin2'), null, 'superadmin');
-- Rechazos de la lista.
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.soporte_agentes()$$, '42501', null, 'sin segundo factor no se listan los agentes');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.soporte_agentes()$$, '42501', null, 'el supervisor no');
select tests.actuar('dispatcher', 'a');
select throws_ok($$select api.soporte_agentes()$$, '42501', null, 'el dispatcher tampoco');
select tests.actuar('operario', 'a');
select throws_ok($$select api.soporte_agentes()$$, '42501', null, 'ni el operario');
select tests.actuar_grupo('ga1');
select throws_ok($$select api.soporte_agentes()$$, '42501', null, 'ni una cuenta de grupo sin empresa');
select tests.actuar_super();
select throws_ok($$select api.soporte_agentes()$$, '42501', null, 'ni el superadministrador, que no es cliente');
select tests.anonimo();
select throws_ok($$select api.soporte_agentes()$$, '42501', null, 'ni un anónimo');
reset role;
delete from core.rol_usuario where user_id = tests.id('user-admin_tenant-e') and tenant_id = tests.id('tenant-e');
select tests.actuar('admin_tenant', 'e');
select throws_ok($$select api.soporte_agentes()$$, '42501', null, 'un administrador retirado con el token viejo no recibe nada');
-- Rechazos del registro.
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.plataforma_agente_registrar('Intruso Soporte')$$, '42501', null, 'un administrador de empresa no se registra como agente');
select throws_ok($$select api.plataforma_agente_actual()$$, '42501', null, 'ni lee el registro');
select tests.actuar_grupo('ga1');
select throws_ok($$select api.plataforma_agente_registrar('Intruso Soporte')$$, '42501', null, 'ni una cuenta de grupo');
select tests.actuar_super('superadmin', 'aal1');
select throws_ok($$select api.plataforma_agente_registrar('Marta Soporte')$$, '42501', null, 'ni un superadministrador sin segundo factor');
select tests.anonimo();
select throws_ok($$select api.plataforma_agente_registrar('Intruso Soporte')$$, '42501', null, 'ni un anónimo');
reset role;
select is((select count(*) from plataforma.agente_soporte where nombre_visible = 'Intruso Soporte'), 0::bigint, 'ninguno dejó fila');
-- Tope de cambios por hora y por agente.
select tests.actuar_super();
select is((select count(*) from generate_series(1, 9) g where api.plataforma_agente_registrar('Marta Soporte', g % 2 = 0) is not null), 9::bigint, 'diez cambios en una hora (con el primero) se aceptan');
select throws_ok($$select api.plataforma_agente_registrar('Marta Soporte')$$, 'P0001', 'Demasiados cambios del agente de soporte en la última hora', 'el undécimo se rechaza');
select is(tests.detalle($$select api.plataforma_agente_registrar('Marta Soporte')$$), 'limite_cambios_agente', 'con su detalle');
select tests.actuar_super('superadmin2');
select is(api.plataforma_agente_registrar('Luis Soporte', true) ->> 'nombre_visible', 'Luis Soporte', 'el tope es por agente: el otro sigue pudiendo');
select tests.actuar_super();

-- ===========================================================================================
-- 6. Hueco 2: sesiones de soporte de la propia empresa
-- ===========================================================================================
reset role;
-- Marta vuelve a estar disponible para ofrecerla (el último cambio del tope fue con g = 9, disponible = false).
set local session_replication_role = replica;
insert into plataforma.agente_soporte (user_id, nombre_visible, disponible) values (tests.id('user-superadmin'), 'Marta Soporte', true);
set local session_replication_role = origin;
insert into core.rol_usuario (user_id, tenant_id, rol) select tests.id('user-admin_tenant-e'), tests.id('tenant-e'), 'admin_tenant'
 where not exists (select 1 from core.rol_usuario where user_id = tests.id('user-admin_tenant-e'));
select tests.actuar('admin_tenant', 'a');
select is(api.soporte_sesiones_empresa(), jsonb_build_object('total', 0, 'filas', '[]'::jsonb), 'sin ninguna sesión, la lista de A está vacía');
select is(api.soporte_abrir(tests.id('tenant-a'), 'Revisar una importación que falló ayer', 'T-A-abierta', tests.id('user-superadmin'), 2) ->> 'estado', 'abierta', 'A abre una sesión con Marta');
select is(api.soporte_abrir(tests.id('tenant-a'), 'Revisar la configuración de las rondas', 'T-A-cierra-empresa', tests.id('user-superadmin2'), 3) ->> 'estado', 'abierta', 'A abre otra con Luis');
select is(api.soporte_abrir(tests.id('tenant-a'), 'Revisar un aviso de la hoja de horas', 'T-A-cierra-agente', tests.id('user-superadmin2'), 3) ->> 'estado', 'abierta', 'y una tercera con Luis');
insert into tests.k select 'ses-emp', (select id::text from core.sesion_soporte where ticket = 'T-A-cierra-empresa');
insert into tests.k select 'ses-ag', (select id::text from core.sesion_soporte where ticket = 'T-A-cierra-agente');
select is(api.soporte_cerrar(tests.u('ses-emp')) ->> 'estado', 'cerrada', 'A cierra la segunda');
select tests.actuar_super('superadmin2');
select is(api.soporte_cerrar(tests.u('ses-ag')) ->> 'estado', 'cerrada', 'Luis cierra la tercera');
select tests.actuar('admin_tenant', 'b');
select is(api.soporte_abrir(tests.id('tenant-b'), 'Revisar un dispositivo que no sincroniza', 'T-B-1', tests.id('user-superadmin'), 1) ->> 'estado', 'abierta', 'B abre la suya');
reset role;
select tests.sesion_en('ses-caducada', 'a', 'superadmin', interval '-3 hours', interval '-1 hour');
select tests.sesion_en('ses-futura', 'a', 'superadmin', interval '1 hour', interval '2 hours');
select tests.sesion_en('ses-antigua', 'a', 'superadmin', interval '-40 days', interval '-40 days' + interval '1 hour');
select tests.actuar('admin_tenant', 'a');
select is((api.soporte_sesiones_empresa() ->> 'total')::int, 5, 'A ve cinco sesiones de los últimos 30 días (la de hace 40 días no)');
select is(jsonb_array_length(api.soporte_sesiones_empresa() -> 'filas'), 5, 'y las cinco filas');
select is((select count(*) from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-B-1'), 0::bigint, 'ninguna es de B');
select is(api.soporte_sesiones_empresa() -> 'filas' -> 0 ->> 'ticket', 'T-ses-futura', 'de la más reciente a la más antigua: primero la futura');
select is(api.soporte_sesiones_empresa() -> 'filas' -> 4 ->> 'ticket', 'T-ses-caducada', 'y al final la caducada');
select is((select f ->> 'estado' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-abierta'), 'abierta', 'la abierta lo dice');
select is((select f ->> 'estado' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-cierra-empresa'), 'cerrada', 'la cerrada por la empresa, también');
select is((select f ->> 'cerrada_por' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-cierra-empresa'), 'empresa', 'con quién la cerró');
select is((select f ->> 'cerrada_por' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-cierra-agente'), 'agente', 'la cerrada por el agente, también');
select isnt((select f ->> 'cerrada_en' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-cierra-agente'), null, 'con su hora de cierre');
select is((select f ->> 'cerrada_por' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-abierta'), null, 'la abierta no tiene cierre');
select is((select f ->> 'estado' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-ses-caducada'), 'caducada', 'la caducada lo dice');
select is((select f ->> 'estado' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-ses-futura'), 'futura', 'la que aún no ha empezado también');
select is((select f ->> 'agente_nombre' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-abierta'), 'Marta Soporte', 'el agente se nombra con su nombre visible');
select is((select (f ->> 'agente_id')::uuid from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-abierta'), tests.id('user-superadmin'), 'y su identificador');
select is((select f ->> 'agente_nombre' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-cierra-agente'), 'Luis Soporte', 'también el otro');
select is((select f ->> 'motivo' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-abierta'), 'Revisar una importación que falló ayer', 'el motivo');
select isnt((select f ->> 'fin' from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-abierta'), null, 'y la caducidad');
select is((select (f ->> 'abierta_por_mi')::boolean from jsonb_array_elements(api.soporte_sesiones_empresa() -> 'filas') f where f ->> 'ticket' = 'T-A-abierta'), true, 'dice que la abrió quien pregunta');
select is((select string_agg(k, ',' order by k) from jsonb_object_keys(api.soporte_sesiones_empresa() -> 'filas' -> 0) k),
  'abierta_por_mi,agente_id,agente_nombre,cerrada_en,cerrada_por,estado,fin,id,inicio,motivo,ticket', 'las filas llevan solo esos campos: ninguna cuenta de la empresa');
select is((select count(*) from unnest(array[tests.id('user-admin_tenant-a')::text, 'consentimiento_por', 'tenant_id']) w where api.soporte_sesiones_empresa()::text like '%' || w || '%'), 0::bigint,
  'ni el identificador de quien la abrió, ni el de la empresa');
-- Solo abiertas, periodo y paginación.
select is((api.soporte_sesiones_empresa(null, null, 50, 0, true) ->> 'total')::int, 1, 'solo las abiertas: una');
select is(api.soporte_sesiones_empresa(null, null, 50, 0, true) -> 'filas' -> 0 ->> 'ticket', 'T-A-abierta', 'la que está abierta');
select is((api.soporte_sesiones_empresa(now() - interval '60 days') ->> 'total')::int, 6, 'ampliando el periodo aparece la de hace 40 días');
select is((api.soporte_sesiones_empresa(now() - interval '60 days', now() - interval '30 days') ->> 'total')::int, 1, 'y solo ella en un periodo pasado');
select is((api.soporte_sesiones_empresa(null, null, 2, 0) ->> 'total')::int, 5, 'con paginación el total no cambia');
select is(jsonb_array_length(api.soporte_sesiones_empresa(null, null, 2, 0) -> 'filas'), 2, 'la primera página trae dos');
select is(jsonb_array_length(api.soporte_sesiones_empresa(null, null, 2, 4) -> 'filas'), 1, 'la tercera, una');
select is(jsonb_array_length(api.soporte_sesiones_empresa(null, null, 2, 5) -> 'filas'), 0, 'más allá, ninguna');
select is(api.soporte_sesiones_empresa(null, null, 2, 4) -> 'filas' -> 0 ->> 'ticket', 'T-ses-caducada', 'la última página trae la más antigua');
select throws_ok($$select api.soporte_sesiones_empresa(null, null, 0, 0)$$, '22023', null, 'un límite de 0 se rechaza');
select throws_ok($$select api.soporte_sesiones_empresa(null, null, 201, 0)$$, '22023', null, 'uno de 201');
select throws_ok($$select api.soporte_sesiones_empresa(null, null, null, 0)$$, '22023', null, 'un límite nulo');
select throws_ok($$select api.soporte_sesiones_empresa(null, null, 10, -1)$$, '22023', null, 'un desplazamiento negativo');
select throws_ok($$select api.soporte_sesiones_empresa(null, null, 10, 10001)$$, '22023', null, 'uno de más de 10000');
select throws_ok($$select api.soporte_sesiones_empresa(now(), now() - interval '1 day')$$, '22023', null, 'un periodo invertido');
select throws_ok($$select api.soporte_sesiones_empresa(now() - interval '400 days', now())$$, '22023', null, 'uno de más de 366 días');
select throws_ok($$select api.soporte_sesiones_empresa(null, null, 10, 0, null)$$, '22023', null, 'ni un filtro de abiertas nulo');
-- B ve solo la suya.
select tests.actuar('admin_tenant', 'b');
select is((api.soporte_sesiones_empresa() ->> 'total')::int, 1, 'B ve una sesión');
select is(api.soporte_sesiones_empresa() -> 'filas' -> 0 ->> 'ticket', 'T-B-1', 'la suya');
select is((select count(*) from unnest(array['T-A-abierta', 'T-A-cierra-empresa', 'T-A-cierra-agente', 'T-ses-futura', 'T-ses-caducada', 'Revisar una importación']) w
            where api.soporte_sesiones_empresa(now() - interval '60 days')::text like '%' || w || '%'), 0::bigint, 'y nada de A, ni en un periodo largo');
select tests.actuar('admin_tenant', 'c');
select is(api.soporte_sesiones_empresa(), jsonb_build_object('total', 0, 'filas', '[]'::jsonb), 'C, con otra empresa, no ve ninguna');
-- Rechazos.
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.soporte_sesiones_empresa()$$, '42501', null, 'sin segundo factor no se listan');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.soporte_sesiones_empresa()$$, '42501', null, 'el supervisor no');
select tests.actuar('dispatcher', 'a');
select throws_ok($$select api.soporte_sesiones_empresa()$$, '42501', null, 'el dispatcher tampoco');
select tests.actuar('operario', 'a');
select throws_ok($$select api.soporte_sesiones_empresa()$$, '42501', null, 'ni el operario');
select tests.actuar_grupo('ga1');
select throws_ok($$select api.soporte_sesiones_empresa()$$, '42501', null, 'ni una cuenta de grupo sin empresa');
select tests.actuar_super();
select throws_ok($$select api.soporte_sesiones_empresa()$$, '42501', null, 'ni el superadministrador (usa la lista del agente)');
select tests.anonimo();
select throws_ok($$select api.soporte_sesiones_empresa()$$, '42501', null, 'ni un anónimo');
reset role;
delete from core.rol_usuario where user_id = tests.id('user-admin_tenant-a') and tenant_id = tests.id('tenant-a');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.soporte_sesiones_empresa()$$, '42501', null, 'un administrador retirado con el token viejo no recibe nada');
reset role;
select is((select count(*) from core.sesion_soporte where tenant_id = tests.id('tenant-a')), 6::bigint, 'la lista no cambió nada: las seis sesiones de A siguen ahí');

select * from finish();
rollback;
