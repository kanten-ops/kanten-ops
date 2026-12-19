-- Nivel de grupo (20270113000100, D-095): estructura, puerta por módulo, adhesión solo con la aceptación del administrador de la empresa
-- con segundo factor, salida inmediata, agregados sin datos personales, aislamiento entre dos grupos y entre una empresa dentro y otra
-- fuera de un grupo, administrador de grupo sin acceso a las tablas de negocio, facturación de solo lectura y auditoría de solo
-- inserción. Sintético: dos grupos (Uno con A y B; Dos con C y D) y una empresa (E) que nunca entra en un grupo.
begin;
select no_plan();
\ir fixtures/grupo.sql

create function tests.org(p text) returns uuid language sql stable security definer as $$ select id from grupo.organizacion where nombre = p $$;
-- Última pertenencia de una empresa en una organización.
create function tests.per(p_org text, p_t text) returns uuid language sql stable security definer as $$
  select p.id from grupo.pertenencia p where p.organizacion_id = tests.org(p_org) and p.tenant_id = tests.id('tenant-' || p_t)
   order by p.invitada_en desc, p.id desc limit 1 $$;
-- Detalle (DETAIL) del error que produce una sentencia, o «ok».
create function tests.detalle(p_sql text) returns text language plpgsql as $$
declare d text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics d = pg_exception_detail;
  return coalesce(d, '');
end $$;

-- ===========================================================================================
-- 1. Estructura
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'grupo' and c.relkind = 'r'),
  6::bigint, 'grupo tiene sus seis tablas (con las de invitación de administrador y contador de consultas)');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'grupo' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'toda tabla de grupo tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'grupo' and c.relkind = 'r' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  0::bigint, 'toda tabla de grupo tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'grupo' and p.polcmd <> 'r'), 0::bigint, 'las políticas de grupo son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'grupo' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint, 'nadie de la API escribe en grupo');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'grupo' and c.relkind = 'r' and has_table_privilege('anon', c.oid, 'select')), 0::bigint, 'anon no lee grupo');
select is((select count(*) from core.modulo_catalogo where modulo = 'grupo' and clase = 'funcional'), 1::bigint, 'el módulo grupo está en el catálogo');
-- Regla central: el grupo no añade ninguna política sobre tablas de negocio ni de otros esquemas.
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname <> 'grupo'
              and (coalesce(pg_get_expr(p.polqual, p.polrelid), '') || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '')) ~* '(^|[^a-z_])grupo\.'),
  0::bigint, 'ninguna política fuera del esquema grupo nombra al grupo');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'grupo' and p.prosecdef
              and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  0::bigint, 'toda función SECURITY DEFINER de grupo fija su ruta de búsqueda');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'grupo' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))),
  0::bigint, 'anon y public no ejecutan ninguna función de grupo');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'grupo\_%' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))),
  0::bigint, 'anon y public no ejecutan ningún envoltorio de la API de grupo');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'grupo' and has_function_privilege('authenticated', p.oid, 'execute')), 27::bigint,
  'authenticated ejecuta veintisiete funciones de grupo: las de cliente, las dos que usan las políticas, las seis de 20270117 (estado, organización, administradores, auditoría, consultas y perfil) y cancelar_invitacion_administrador de 20270118');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'grupo\_%' and has_function_privilege('authenticated', p.oid, 'execute')), 25::bigint,
  'y veinticinco envoltorios en la API');
-- Ninguna función de cliente recibe una organización, salvo la comprobación que usan las políticas (es_admin_de), que solo contesta si la
-- cuenta de la sesión administra esa organización. Solo invitar_empresa recibe un tenant, y es la empresa a la que se invita.
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('grupo', 'api') and has_function_privilege('authenticated', p.oid, 'execute')
              and (n.nspname = 'grupo' or p.proname like 'grupo\_%') and p.proname <> 'es_admin_de'
              and coalesce(p.proargnames::text, '') ~* 'organizacion|p_org'),
  0::bigint, 'ninguna función de cliente recibe una organización');
select is((select string_agg(n.nspname || '.' || p.proname, ',' order by n.nspname, p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('grupo', 'api') and has_function_privilege('authenticated', p.oid, 'execute')
              and (n.nspname = 'grupo' or p.proname like 'grupo\_%') and coalesce(p.proargnames::text, '') ~* 'tenant'),
  'api.grupo_invitar_empresa,grupo.invitar_empresa', 'solo invitar_empresa recibe un tenant');
-- Los tipos de resultado no tienen ninguna columna de persona, de foto ni de coordenadas.
select is((select count(*) from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'grupo' and c.relkind = 'c' and a.attnum > 0 and not a.attisdropped
              and a.attname ~* 'worker|user|usuario|email|foto|(^|_)lat|(^|_)lon|coord|posicion|documento|contacto|pii|stripe|cus_|sub_'),
  0::bigint, 'ningún tipo de resultado de grupo tiene columnas de persona, de posición ni de Stripe');

-- ===========================================================================================
-- 2. Crear la organización: sesión, módulo y un único error
-- ===========================================================================================
select tests.actuar('admin_tenant', 'e');
select throws_ok($$select api.grupo_crear_organizacion('Sin módulo')$$, '42501', 'Módulo no contratado: grupo', 'sin el módulo grupo no se crea (E)');
select is(tests.detalle($$select api.grupo_crear_organizacion('Sin módulo')$$), 'modulo_no_contratado', 'con el detalle de siempre');
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.grupo_crear_organizacion('Sin módulo')$$, '42501', 'Módulo no contratado: grupo', 'tampoco B, que no tiene el módulo');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.grupo_crear_organizacion('Sin segundo factor')$$, '42501', 'Solo el administrador de la empresa con segundo factor', 'sin segundo factor no se crea');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.grupo_crear_organizacion('Supervisor')$$, '42501', null, 'el supervisor no crea una organización');
select tests.actuar('dispatcher', 'a');
select throws_ok($$select api.grupo_crear_organizacion('Dispatcher')$$, '42501', null, 'el dispatcher tampoco');
select tests.actuar('operario', 'a');
select throws_ok($$select api.grupo_crear_organizacion('Operario')$$, '42501', null, 'ni el operario');
select tests.actuar_grupo('libre');
select throws_ok($$select api.grupo_crear_organizacion('Sin empresa')$$, '42501', null, 'una cuenta sin empresa no crea una organización');
reset role;
select is((select count(*) from grupo.organizacion), 0::bigint, 'ninguno de los intentos creó una organización');

select tests.actuar('admin_tenant', 'a');
select is(api.grupo_crear_organizacion('Grupo Uno') ->> 'estado', 'creada', 'el administrador de A con segundo factor y con el módulo crea el Grupo Uno');
select throws_ok($$select api.grupo_crear_organizacion('Otro')$$, '23505', null, 'la misma cuenta no crea una segunda organización');
select throws_ok($$select api.grupo_crear_organizacion(E'Con\u202Etrampa')$$, '22023', null, 'un nombre con caracteres de dirección se rechaza');
select tests.actuar('admin_tenant', 'c');
select is(api.grupo_crear_organizacion('Grupo Dos') ->> 'estado', 'creada', 'el administrador de C crea el Grupo Dos');
reset role;
select is((select count(*) from grupo.organizacion), 2::bigint, 'hay dos organizaciones');
select is((select estado from grupo.pertenencia where organizacion_id = tests.org('Grupo Uno') and tenant_id = tests.id('tenant-a')), 'activa', 'la empresa fundadora queda activa al crear (la creación es su aceptación)');
select is((select count(*) from grupo.administrador where organizacion_id = tests.org('Grupo Uno')), 1::bigint, 'y su administrador es el primer administrador de grupo');

-- ===========================================================================================
-- 3. Administradores de grupo
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select throws_ok(format('select api.grupo_anadir_administrador(%L)', tests.id('user-ga1')), '42501', null, 'quien no administra un grupo no añade administradores');
select tests.actuar('admin_tenant', 'a');
select is(api.grupo_anadir_administrador(tests.id('user-ga1')) ->> 'estado', 'invitada', 'el administrador de grupo invita a una cuenta de grupo (ga1)');
select throws_ok(format('select api.grupo_anadir_administrador(%L)', tests.id('user-ga1')), '22023', null, 'una cuenta no se invita dos veces');
select throws_ok(format('select api.grupo_anadir_administrador(%L)', tests.id('user-superadmin')), '22023', null, 'un superadministrador de plataforma no puede ser administrador de grupo');
select throws_ok(format('select api.grupo_anadir_administrador(%L)', gen_random_uuid()), '22023', null, 'una cuenta que no existe se rechaza');
select tests.actuar_grupo('ga1');
select is(api.grupo_aceptar_administrador((select invitacion_id from api.grupo_invitaciones_administrador()), 'grupo-v1') ->> 'estado', 'administrador', 'ga1 acepta y pasa a ser administrador');
select tests.actuar('admin_tenant', 'c');
select is(api.grupo_anadir_administrador(tests.id('user-ga2')) ->> 'estado', 'invitada', 'C invita a ga2 al Grupo Dos');
select tests.actuar_grupo('ga2');
select is(api.grupo_aceptar_administrador((select invitacion_id from api.grupo_invitaciones_administrador()), 'grupo-v1') ->> 'estado', 'administrador', 'ga2 acepta');
select tests.actuar('admin_tenant', 'c');
select throws_ok(format('select api.grupo_anadir_administrador(%L)', tests.id('user-ga1')), '22023', null, 'ga1 ya administra el Grupo Uno y no se le invita al Dos, con el mismo error que si no existiera');

-- ===========================================================================================
-- 4. Invitar: solo el administrador de grupo con segundo factor
-- ===========================================================================================
select tests.actuar_grupo('ga1', 'aal1');
select throws_ok(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-b')), '42501', 'Solo un administrador de grupo con segundo factor', 'sin segundo factor no se invita');
select is((select count(*) from grupo.organizacion), 0::bigint, 'sin segundo factor el administrador de grupo no ve ni su organización');
select tests.actuar_grupo('libre');
select throws_ok(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-b')), '42501', null, 'una cuenta sin rol de grupo no invita');
select throws_ok($$select * from api.grupo_empresas()$$, '42501', null, 'ni lista empresas');
select throws_ok($$select * from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10')$$, '42501', null, 'ni pide agregados');
select tests.actuar('operario', 'a');
select throws_ok(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-b')), '42501', null, 'un operario de la empresa fundadora no invita');
select tests.actuar_grupo('ga1');
select is(api.grupo_invitar_empresa(tests.id('tenant-b')) ->> 'estado', 'invitada', 'ga1 invita a B');
select throws_ok(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-b')), '23505', null, 'no se invita dos veces a la misma empresa');
select throws_ok(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-a')), '23505', null, 'ni a una empresa que ya es del grupo');
select throws_ok(format('select api.grupo_invitar_empresa(%L)', gen_random_uuid()), '22023', 'Empresa no encontrada', 'ni a una empresa que no existe');
select throws_ok($$select api.grupo_invitar_empresa(null)$$, '22023', null, 'ni a nadie');
select is((select count(*) from api.grupo_empresas()), 2::bigint, 'ga1 ve dos pertenencias: A activa y B pendiente');
select is((select empresa from api.grupo_empresas() where tenant_id = tests.id('tenant-a')), 'Empresa simulada A', 'de la activa ve el nombre');
select is((select empresa from api.grupo_empresas() where tenant_id = tests.id('tenant-b')), null, 'de la pendiente no ve ni el nombre');
select is((select count(*) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10')), 1::bigint, 'mientras B está pendiente los agregados solo incluyen a A');
select is((select count(*) from api.grupo_facturacion()), 1::bigint, 'y la facturación también');

-- ===========================================================================================
-- 5. Nadie fuerza la unión: ni el grupo, ni otra empresa, ni sin segundo factor, ni sin ser administrador
-- ===========================================================================================
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '42501', null, 'el administrador de grupo no acepta en nombre de una empresa');
select is(left(tests.intento(format('update grupo.pertenencia set estado = %L where id = %L', 'activa', tests.per('Grupo Uno', 'b'))), 6), '42501:', 'ni la activa escribiendo en la tabla');
select is(left(tests.intento(format('insert into grupo.pertenencia (organizacion_id, tenant_id, estado, caduca_en, activa_desde, aceptada_por) values (%L, %L, %L, now() + interval %L, now(), gen_random_uuid())',
  tests.org('Grupo Uno'), tests.id('tenant-e'), 'activa', '1 day')), 6), '42501:', 'ni inserta una pertenencia ya activa');
select is(left(tests.intento('delete from grupo.pertenencia'), 6), '42501:', 'ni borra pertenencias');
-- Un token con claims de empresa falsos no sirve: la comprobación se hace contra core.rol_usuario.
select tests.actuar_grupo('ga1', 'aal2', jsonb_build_object('ops_tenant_id', tests.id('tenant-b'), 'ops_rol', 'admin_tenant'));
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '42501', null, 'con un claim de administrador de B inventado tampoco acepta');
select tests.actuar('admin_tenant', 'a');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '22023', 'Invitación no encontrada', 'el administrador de la empresa fundadora no acepta por B');
select tests.actuar('admin_tenant', 'c');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '22023', 'Invitación no encontrada', 'ni el de otra empresa (C)');
select tests.actuar('admin_tenant', 'b', 'aal1');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '42501', null, 'el administrador de B sin segundo factor no acepta');
select tests.actuar('supervisor', 'b');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '42501', null, 'el supervisor de B no acepta');
select tests.actuar('dispatcher', 'b');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '42501', null, 'el dispatcher de B no acepta');
select tests.actuar('operario', 'b');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '42501', null, 'el operario de B no acepta');
select throws_ok(format('select api.grupo_rechazar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '42501', null, 'ni rechaza');
select tests.anonimo();
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '42501', null, 'anon no acepta');
reset role;
select is((select estado from grupo.pertenencia where id = tests.per('Grupo Uno', 'b')), 'pendiente', 'B sigue pendiente tras todos los intentos');
select throws_ok(format('update grupo.pertenencia set estado = %L where id = %L', 'activa', tests.per('Grupo Uno', 'b')), '23514', null,
  'ni siquiera el propietario activa una pertenencia sin la huella de la aceptación (restricción de tabla)');
select throws_ok(format('delete from grupo.pertenencia where id = %L', tests.per('Grupo Uno', 'b')), '42501', null, 'ninguna pertenencia se borra');

-- ===========================================================================================
-- 6. Aceptar y aislamiento de la empresa invitada
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.grupo_invitaciones_recibidas()), 1::bigint, 'B ve una invitación');
select is((select organizacion from api.grupo_invitaciones_recibidas()), 'Grupo Uno', 'del Grupo Uno');
select is((select count(*) from grupo.organizacion), 1::bigint, 'B ve la organización que la invita y no el Grupo Dos');
select is((select count(*) from grupo.administrador), 0::bigint, 'B no ve a los administradores de grupo');
select is(api.grupo_aceptar_invitacion(tests.per('Grupo Uno', 'b'), 'grupo-v1') ->> 'estado', 'activa', 'el administrador de B con segundo factor acepta');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '22023', 'Invitación no encontrada', 'aceptar dos veces no hace nada');
select is((select count(*) from grupo.pertenencia), 1::bigint, 'B solo ve su pertenencia, no la de A');
select is((select count(*) from api.grupo_invitaciones_recibidas()), 0::bigint, 'y ya no tiene invitaciones pendientes');
reset role;
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'grupo.aceptar_invitacion'), 1::bigint,
  'la aceptación queda en la cadena de auditoría de B');

-- Segundo grupo: ga2 invita a D y D acepta.
select tests.actuar_grupo('ga2');
select is(api.grupo_invitar_empresa(tests.id('tenant-d')) ->> 'estado', 'invitada', 'ga2 invita a D');
select throws_ok(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-d')), '23505', null, 'y no dos veces');
select tests.actuar('admin_tenant', 'd');
select is(api.grupo_aceptar_invitacion(tests.per('Grupo Dos', 'd'), 'grupo-v1') ->> 'estado', 'activa', 'D acepta');
select tests.actuar('admin_tenant', 'e');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Dos', 'd')), '22023', null, 'E no acepta una invitación que no es suya');

-- ===========================================================================================
-- 7. Agregados por empresa activa
-- ===========================================================================================
-- Ana ficha ocho horas el 10 de diciembre en A.
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'entrada', tests.h('07:00'))) ->> 'estado', 'creado', 'Ana ficha la entrada');
select is((tests.f('tr-a1', 'salida', tests.h('15:00'))) ->> 'estado', 'creado', 'y la salida');
select tests.actuar_grupo('ga1');
select is((select count(*) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10')), 2::bigint, 'ga1 ve dos empresas activas: A y B');
select is((select string_agg(empresa, ',' order by empresa) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10')),
  'Empresa simulada A,Empresa simulada B', 'y son las de su grupo');
select is((select trabajadores_activos from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-a')), 3, 'A tiene tres trabajadores activos');
select is((select datos_suprimidos from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-a')), true, 'A tiene tres activos pero ficha una sola persona: se suprime el detalle');
select is((select horas_fichadas from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-a')), null, 'las horas de A no salen con un solo contribuyente (el detalle con tres está en la prueba 24)');
select is((select horas_fichadas from api.grupo_resumen_empresas(date '2026-12-11', date '2026-12-17') where tenant_id = tests.id('tenant-a')), null, 'ni en otro periodo');
select is((select incidencias_abiertas from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-a')),
  null, 'ni las incidencias de A: con los datos suprimidos no sale ninguna (la prueba 24 cubre el detalle por tipo)');
select is((select alertas_abiertas from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-a')),
  null, 'ni las alertas');
select ok((select modulos_activos from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-a')) @> array['grupo', 'pausas'],
  'el estado de módulos de A');
select is((select trabajadores_activos from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-b')), 1, 'B tiene un trabajador activo');
select is((select datos_suprimidos from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-b')), true, 'con menos de tres se suprime el detalle');
select is((select count(*) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10')
            where tenant_id = tests.id('tenant-b') and horas_fichadas is null and incidencias_abiertas is null and alertas_abiertas is null), 1::bigint,
  'y no salen horas, incidencias ni alertas de B');
select throws_ok($$select * from api.grupo_resumen_empresas(date '2026-12-12', date '2026-12-10')$$, '22023', null, 'un periodo al revés se rechaza');
select throws_ok($$select * from api.grupo_resumen_empresas(date '2026-01-01', date '2026-12-10')$$, '22023', null, 'y uno de más de 62 días');
select throws_ok($$select * from api.grupo_resumen_empresas(null, date '2026-12-10')$$, '22023', null, 'y uno sin fecha');
select tests.actuar_grupo('ga2');
select is((select string_agg(empresa, ',' order by empresa) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10')),
  'Empresa simulada C,Empresa simulada D', 'ga2 ve C y D, y ninguna del Grupo Uno');
select is((select datos_suprimidos from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-d')), true, 'D tiene dos trabajadores: suprimido');
select is((select incidencias_abiertas from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-c')), null, 'C no tiene contribuyentes: sin incidencias');
select is((select horas_fichadas from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-c')), null, 'ni horas');

-- ===========================================================================================
-- 8. Aislamiento entre dos grupos y entre una empresa dentro y otra fuera
-- ===========================================================================================
select tests.actuar_grupo('ga1');
select is((select count(*) from grupo.organizacion), 1::bigint, 'ga1 ve una sola organización');
select is((select nombre from grupo.organizacion), 'Grupo Uno', 'la suya');
select is((select count(*) from grupo.pertenencia where organizacion_id <> tests.org('Grupo Uno')), 0::bigint, 'ga1 no ve pertenencias del Grupo Dos');
select is((select count(*) from grupo.pertenencia), 2::bigint, 've las de A y B');
select is((select count(*) from grupo.administrador where organizacion_id <> tests.org('Grupo Uno')), 0::bigint, 'ni administradores ajenos');
select is((select count(*) from grupo.auditoria where organizacion_id <> tests.org('Grupo Uno')), 0::bigint, 'ni auditoría ajena');
select throws_ok(format('select api.grupo_dar_de_baja_empresa(%L)', tests.per('Grupo Dos', 'd')), '22023', null, 'ga1 no da de baja a una empresa del Grupo Dos');
select throws_ok(format('select api.grupo_cancelar_invitacion(%L)', tests.per('Grupo Dos', 'd')), '22023', null, 'ni cancela invitaciones del Grupo Dos');
select throws_ok(format('select api.grupo_retirar_administrador(%L)', tests.id('user-ga2')), '22023', null, 'ni retira a un administrador del Grupo Dos');
select is((select count(*) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id in (tests.id('tenant-c'), tests.id('tenant-d'), tests.id('tenant-e'))), 0::bigint,
  'los agregados de ga1 no incluyen empresas del otro grupo ni la que está fuera');
-- Un claim de organización inventado no cambia nada: la organización sale de la cuenta.
select tests.actuar_grupo('ga1', 'aal2', jsonb_build_object('ops_organizacion_id', tests.org('Grupo Dos'), 'organizacion_id', tests.org('Grupo Dos')));
select is((select string_agg(empresa, ',' order by empresa) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10')),
  'Empresa simulada A,Empresa simulada B', 'con un claim de organización inventado ga1 sigue viendo solo su grupo');
select tests.actuar_grupo('ga2');
select is((select count(*) from grupo.organizacion), 1::bigint, 'ga2 ve una sola organización');
select is((select count(*) from grupo.pertenencia where organizacion_id <> tests.org('Grupo Dos')), 0::bigint, 'y ninguna pertenencia del Grupo Uno');
-- Empresa dentro del grupo: ve lo suyo y nada de las demás.
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from grupo.auditoria where tenant_id is distinct from tests.id('tenant-b')), 0::bigint, 'B solo ve las filas de auditoría que la nombran');
select is((select count(*) from grupo.auditoria where accion = 'consulta_agregada' and tenant_id = tests.id('tenant-b')), 2::bigint, 'y ve que el grupo consultó sus agregados (una fila por rango de fechas)');
select is((select count(*) from grupo.pertenencia where tenant_id = tests.id('tenant-a')), 0::bigint, 'B no ve la pertenencia de A, su hermana de grupo');
-- Empresa fuera de todo grupo.
select tests.actuar('admin_tenant', 'e');
select is((select count(*) from grupo.organizacion), 0::bigint, 'E no ve ninguna organización');
select is((select count(*) from grupo.pertenencia), 0::bigint, 'ni pertenencias');
select is((select count(*) from grupo.administrador), 0::bigint, 'ni administradores');
select is((select count(*) from grupo.auditoria), 0::bigint, 'ni auditoría');
select tests.actuar('supervisor', 'b');
select is((select count(*) from grupo.pertenencia) + (select count(*) from grupo.organizacion) + (select count(*) from grupo.auditoria), 0::bigint,
  'un supervisor de una empresa del grupo no ve nada del grupo');
select tests.actuar('operario', 'a');
select is((select count(*) from grupo.pertenencia) + (select count(*) from grupo.organizacion) + (select count(*) from grupo.auditoria), 0::bigint,
  'ni un operario, aunque su empresa funde el grupo');

-- ===========================================================================================
-- 9. El administrador de grupo no lee ninguna tabla de negocio
-- ===========================================================================================
-- Control: el administrador de A sí ve lo suyo, de modo que los ceros de más abajo significan algo.
select tests.actuar('admin_tenant', 'a');
select is(tests.vis('core.trabajador'), 3::bigint, 'control: el administrador de A ve sus tres trabajadores y ninguno de B');
select ok(tests.vis('pausas.incidencia') >= 4, 'control: ve las incidencias de A');
select ok(tests.vis('ron.alerta') >= 3, 'control: ve las alertas de A');
select is(tests.vis('cobro.suscripcion'), 1::bigint, 'control: ve su suscripción y no la de B');
select tests.actuar_grupo('ga1');
select is(tests.vis(t), 0::bigint, 'ga1 no ve ninguna fila de ' || t)
  from unnest(array['core.tenant', 'core.sede', 'core.zona', 'core.trabajador', 'core.trabajador_pii', 'core.rol_usuario', 'core.modulo_tenant',
                    'core.registro_seguridad', 'core.sesion_soporte', 'core.aceptacion_tos', 'ledger.evento', 'ledger.auditoria_admin', 'l1.alerta',
                    'l1.correccion', 'l1.pase_temporal', 'l4.turno_asignado', 'pausas.incidencia', 'pausas.pausa', 'ron.alerta', 'ron.incidencia',
                    'cobro.suscripcion', 'cobro.plan_tenant', 'cobro.cliente_stripe', 'cobro.sesion_checkout', 'horas.cliente', 'panel.config',
                    'fich.foto', 'plataforma.alta']) t;
select throws_ok($$select api.panel_resumen(current_date - 1, current_date)$$, '42501', null, 'ga1 no usa las funciones de negocio de una empresa (panel)');
select is(tests.filas($$update core.trabajador set estado = 'baja' where true$$), 0::bigint, 'ga1 no modifica ni una fila de trabajadores');
select is(tests.filas($$delete from core.sede where true$$), 0::bigint, 'ni borra sedes');
select is(left(tests.intento($$insert into core.sede (tenant_id, nombre) values (gen_random_uuid(), 'x')$$), 6), '42501:', 'ni en sedes');
select is(left(tests.intento($$insert into core.modulo_tenant (tenant_id, modulo, activo) values (gen_random_uuid(), 'grupo', true)$$), 6), '42501:', 'ni enciende módulos');
select is(left(tests.intento($$insert into core.rol_usuario (user_id, tenant_id, rol) values (gen_random_uuid(), gen_random_uuid(), 'admin_tenant')$$), 6), '42501:', 'ni se da roles');
select is(left(tests.intento($$select grupo.anotar(null, null, 'grupo', 'consulta_agregada', null, '{}')$$), 6), '42501:', 'ni llama a las funciones internas del grupo');
select is(left(tests.intento($$select ledger.registrar_auditoria(gen_random_uuid(), null, 'a', 'b', null, null)$$), 6), '42501:', 'ni a las del libro');

-- ===========================================================================================
-- 10. Los agregados no devuelven datos personales
-- ===========================================================================================
select tests.actuar_grupo('ga1');
create temp table tmp_blob (txt text);
grant all on tmp_blob to public;
insert into tmp_blob
select coalesce((select string_agg(to_jsonb(r)::text, '|') from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') r), '') || '|'
    || coalesce((select string_agg(to_jsonb(f)::text, '|') from api.grupo_facturacion() f), '') || '|'
    || coalesce((select string_agg(to_jsonb(t)::text, '|') from api.grupo_facturacion_totales() t), '') || '|'
    || coalesce((select string_agg(to_jsonb(e)::text, '|') from api.grupo_empresas() e), '');
select ok((select length(txt) from tmp_blob) > 300, 'control: la salida de los agregados no está vacía');
select is((select count(*) from unnest(array[tests.wr('tr-a1')::text, tests.wr('tr-a2')::text, tests.wr('tr-a3')::text, tests.wr('tr-b1')::text]) w
            where (select txt from tmp_blob) like '%' || w || '%'), 0::bigint, 'ninguna referencia de trabajador sale en los agregados');
select is((select count(*) from unnest(array[tests.id('user-operario-a')::text, tests.id('user-operario2-a')::text, tests.id('user-admin_tenant-a')::text,
                                              tests.id('user-ga1')::text, tests.id('user-admin_tenant-b')::text]) u
            where (select txt from tmp_blob) like '%' || u || '%'), 0::bigint, 'ningún identificador de cuenta sale en los agregados');
select is((select count(*) from unnest(array['SENTINELA', 'prueba.invalid', 'Ana', 'sub_GRUPO', 'cus_GRUPO', 'evt_grupo', 'latitud', 'longitud', 'foto']) w
            where (select txt from tmp_blob) like '%' || w || '%'), 0::bigint, 'ni nombres, ni correos, ni identificadores de Stripe, ni posiciones, ni fotos');
select ok((select txt from tmp_blob) like '%Empresa simulada A%', 'y sí el nombre de la empresa, que es dato del cliente y no de una persona');

-- ===========================================================================================
-- 11. Facturación consolidada: solo lectura de lo que ya calcula el cobro
-- ===========================================================================================
reset role;
create temp table tmp_cobro (n bigint);
grant all on tmp_cobro to public;
insert into tmp_cobro select (select count(*) from cobro.suscripcion) + (select count(*) from cobro.sesion_checkout) + (select count(*) from cobro.evento_webhook)
  + (select count(*) from cobro.plan_tenant) + (select count(*) from cobro.cola_asientos);
select tests.actuar_grupo('ga1');
select is((select count(*) from api.grupo_facturacion()), 2::bigint, 'la facturación consolidada tiene una fila por empresa activa');
select is((select plan || ':' || modalidad || ':' || estado_suscripcion || ':' || total_periodo_centimos || ':' || moneda from api.grupo_facturacion() where tenant_id = tests.id('tenant-a')),
  'profesional:mensual:active:2900:eur', 'A: Profesional mensual, 29 euros por periodo');
select is((select plan || ':' || modalidad || ':' || estado_suscripcion || ':' || total_periodo_centimos || ':' || trabajadores_contratados from api.grupo_facturacion() where tenant_id = tests.id('tenant-b')),
  'completo:anual:active:29000:1', 'B: Completo anual');
select is((select string_agg(moneda || ':' || modalidad || ':' || empresas || ':' || total_centimos, ',' order by modalidad) from api.grupo_facturacion_totales()),
  'eur:anual:1:29000,eur:mensual:1:2900', 'los totales no mezclan modalidades');
select tests.actuar_grupo('ga2');
select is((select plan from api.grupo_facturacion() where tenant_id = tests.id('tenant-c')), 'gratis', 'C, sin suscripción, figura en Gratis');
select is((select count(*) from api.grupo_facturacion() where tenant_id = tests.id('tenant-c') and total_periodo_centimos is null and estado_suscripcion is null), 1::bigint, 'sin total');
select is((select count(*) from api.grupo_facturacion_totales()), 0::bigint, 'y el Grupo Dos no tiene totales');
reset role;
select is((select (select count(*) from cobro.suscripcion) + (select count(*) from cobro.sesion_checkout) + (select count(*) from cobro.evento_webhook)
              + (select count(*) from cobro.plan_tenant) + (select count(*) from cobro.cola_asientos)), (select n from tmp_cobro),
  'consultar la facturación no crea ni cambia nada del cobro');

-- ===========================================================================================
-- 12. Cancelar, caducar, rechazar y volver a invitar
-- ===========================================================================================
select tests.actuar_grupo('ga1');
select is(api.grupo_invitar_empresa(tests.id('tenant-e')) ->> 'estado', 'invitada', 'ga1 invita a E (que no tiene el módulo: invitar a una empresa no lo exige)');
select is(api.grupo_cancelar_invitacion(tests.per('Grupo Uno', 'e')) ->> 'estado', 'cancelada', 'ga1 cancela la invitación');
select throws_ok(format('select api.grupo_cancelar_invitacion(%L)', tests.per('Grupo Uno', 'e')), '22023', null, 'cancelar otra vez no hace nada');
select tests.actuar('admin_tenant', 'e');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'e')), '22023', 'Invitación no encontrada', 'una invitación cancelada no se acepta');
select tests.actuar_grupo('ga1');
select is(api.grupo_invitar_empresa(tests.id('tenant-e')) ->> 'estado', 'invitada', 'tras cancelar se puede volver a invitar');
-- La invitación caduca a los 14 días: se simula con el propietario, saltando el disparador de estado.
reset role;
insert into tests.k values ('per-e-caducada', tests.per('Grupo Uno', 'e')::text);
alter table grupo.pertenencia disable trigger validar;
update grupo.pertenencia set invitada_en = now() - interval '54 days', caduca_en = now() - interval '40 days' where id = tests.u('per-e-caducada');
alter table grupo.pertenencia enable trigger validar;
select tests.actuar('admin_tenant', 'e');
select is((select count(*) from api.grupo_invitaciones_recibidas()), 0::bigint, 'E no ve una invitación caducada');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.u('per-e-caducada')), '22023', 'La invitación ha caducado', 'y no la acepta');
select is(tests.detalle(format('select api.grupo_aceptar_invitacion(%L)', tests.u('per-e-caducada'))), 'invitacion_caducada', 'con su detalle');
select tests.actuar_grupo('ga1');
select is(api.grupo_invitar_empresa(tests.id('tenant-e')) ->> 'estado', 'invitada', 'ga1 vuelve a invitar a E: la caducada se da de baja y se libera el hueco');
reset role;
select is((select baja_motivo from grupo.pertenencia where organizacion_id = tests.org('Grupo Uno') and tenant_id = tests.id('tenant-e') and invitada_en < now() - interval '1 day'),
  'caducada', 'la invitación vieja quedó como caducada');
select tests.actuar('admin_tenant', 'e');
select is(api.grupo_rechazar_invitacion(tests.per('Grupo Uno', 'e')) ->> 'estado', 'rechazada', 'E rechaza la invitación nueva');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'e')), '22023', null, 'una invitación rechazada no se acepta');
select tests.actuar_grupo('ga1');
select throws_ok(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-e')), 'P0001', null, 'ga1 no vuelve a invitar a E durante 30 días');
select is(tests.detalle(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-e'))), 'invitacion_rechazada_reciente', 'con su detalle');
reset role;
select throws_ok(format('update grupo.pertenencia set estado = %L, baja_en = null, baja_motivo = null where id = %L', 'pendiente', tests.per('Grupo Uno', 'e')), '42501', null,
  'una pertenencia dada de baja no vuelve a pendiente');
select throws_ok(format('update grupo.pertenencia set estado = %L, activa_desde = now(), aceptada_por = gen_random_uuid(), baja_en = null, baja_motivo = null where id = %L', 'activa', tests.per('Grupo Uno', 'e')),
  '42501', null, 'ni a activa: la baja es terminal');
select throws_ok(format('update grupo.pertenencia set tenant_id = %L where id = %L', tests.id('tenant-c'), tests.per('Grupo Uno', 'e')), '42501', null, 'una pertenencia no cambia de empresa');
select is((select count(*) from grupo.pertenencia where tenant_id = tests.id('tenant-e') and estado = 'activa'), 0::bigint, 'E no está en ningún grupo');

-- ===========================================================================================
-- 13. Salir y dar de baja: el acceso cae al instante
-- ===========================================================================================
select tests.actuar_grupo('ga1');
select is((select count(*) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-b')), 1::bigint, 'antes de salir, B está en los agregados de ga1');
select tests.actuar('admin_tenant', 'b', 'aal1');
select throws_ok($$select api.grupo_salir()$$, '42501', null, 'salir también exige segundo factor');
select tests.actuar('operario', 'b');
select throws_ok($$select api.grupo_salir()$$, '42501', null, 'y ser administrador');
select tests.actuar('admin_tenant', 'e');
select throws_ok($$select api.grupo_salir()$$, '22023', 'La empresa no pertenece a ningún grupo', 'E, que no está en un grupo, no puede salir');
select tests.actuar('admin_tenant', 'b');
select is(api.grupo_salir() ->> 'estado', 'baja', 'B sale cuando quiere');
select throws_ok($$select api.grupo_salir()$$, '22023', null, 'y no sale dos veces');
-- La misma sesión de ga1, sin esperar nada: B ya no está.
select tests.actuar_grupo('ga1');
select is((select count(*) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-b')), 0::bigint, 'al instante B no aparece en los agregados');
select is((select count(*) from api.grupo_facturacion() where tenant_id = tests.id('tenant-b')), 0::bigint, 'ni en la facturación');
select is((select count(*) from api.grupo_facturacion_totales()), 1::bigint, 'ni en los totales (solo queda A)');
select is((select estado from api.grupo_empresas() where tenant_id = tests.id('tenant-b') order by invitada_en desc limit 1), 'baja', 'la lista de empresas la muestra de baja');
select is((select empresa from api.grupo_empresas() where tenant_id = tests.id('tenant-b') order by invitada_en desc limit 1), null, 'y sin nombre');
select is((select baja_motivo from api.grupo_empresas() where tenant_id = tests.id('tenant-b') order by invitada_en desc limit 1), 'salida_de_la_empresa', 'con su motivo');
reset role;
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'grupo.salir_del_grupo'), 1::bigint, 'la salida queda en la cadena de auditoría de B');
-- Volver a entrar exige una invitación nueva y una aceptación nueva.
select tests.actuar_grupo('ga1');
select is(api.grupo_invitar_empresa(tests.id('tenant-b')) ->> 'estado', 'invitada', 'ga1 invita de nuevo a B');
select is((select count(*) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-b')), 0::bigint, 'B no vuelve a los agregados hasta aceptar');
select tests.actuar('admin_tenant', 'b');
select is(api.grupo_aceptar_invitacion(tests.per('Grupo Uno', 'b'), 'grupo-v1') ->> 'estado', 'activa', 'B acepta la nueva');
-- El grupo da de baja a una empresa.
select tests.actuar_grupo('ga1');
select is((select count(*) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-b')), 1::bigint, 'B vuelve a estar');
select is(api.grupo_dar_de_baja_empresa(tests.per('Grupo Uno', 'b')) ->> 'estado', 'baja', 'ga1 da de baja a B');
select is((select count(*) from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10') where tenant_id = tests.id('tenant-b')), 0::bigint, 'y desaparece al instante');
select throws_ok(format('select api.grupo_dar_de_baja_empresa(%L)', tests.per('Grupo Uno', 'b')), '22023', null, 'no se da de baja dos veces');
reset role;
select is((select baja_motivo from grupo.pertenencia where id = tests.per('Grupo Uno', 'b')), 'baja_por_grupo', 'con su motivo');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'grupo.baja_por_grupo'), 1::bigint, 'y B lo ve en su cadena de auditoría');
select is((select count(*) from grupo.pertenencia where tenant_id = tests.id('tenant-b') and estado = 'activa'), 0::bigint, 'B queda fuera sin que nada la una a otro grupo');

-- ===========================================================================================
-- 14. Puerta por módulo: invitar la exige, leer no
-- ===========================================================================================
reset role;
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-a') and modulo = 'grupo';
select tests.actuar_grupo('ga1');
select throws_ok(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-b')), '42501', 'Módulo no contratado: grupo', 'apagado el módulo de la empresa fundadora no se invita');
select is(tests.detalle(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-b'))), 'modulo_no_contratado', 'con el mismo detalle');
select throws_ok($$select * from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10')$$, '42501', 'Módulo no contratado: grupo', 'y los agregados también (corrección 2 de la revisión)');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.grupo_crear_organizacion('Otra')$$, '42501', 'Módulo no contratado: grupo', 'y el administrador de A tampoco crea otra organización');
reset role;
update core.modulo_tenant set activo = true where tenant_id = tests.id('tenant-a') and modulo = 'grupo';
select tests.actuar_grupo('ga1');
select is(api.grupo_invitar_empresa(tests.id('tenant-b')) ->> 'estado', 'invitada', 'con el módulo otra vez encendido se invita');
select is(api.grupo_cancelar_invitacion(tests.per('Grupo Uno', 'b')) ->> 'estado', 'cancelada', 'y se cancela');

-- ===========================================================================================
-- 15. Auditoría de solo inserción
-- ===========================================================================================
reset role;
select ok((select count(*) from grupo.auditoria) > 12, 'control: la auditoría tiene filas');
select is((select string_agg(distinct accion, ',' order by accion) from grupo.auditoria),
  'aceptar_invitacion,anadir_administrador,baja_por_grupo,cancelar_invitacion,consulta_agregada,crear_organizacion,invitar_administrador,invitar_empresa,rechazar_invitacion,salir_del_grupo',
  'quedan altas, bajas, invitaciones, administradores y consultas');
select is(left(tests.intento($$update grupo.auditoria set accion = 'invitar_empresa' where true$$), 6), '42501:', 'la auditoría no admite UPDATE ni para el propietario');
select is(left(tests.intento($$delete from grupo.auditoria where true$$), 6), '42501:', 'ni DELETE');
select is(left(tests.intento($$truncate grupo.auditoria$$), 6), '42501:', 'ni TRUNCATE');
select is(left(tests.intento($$truncate grupo.pertenencia cascade$$), 6), '42501:', 'ni se vacían las pertenencias');
select is(left(tests.intento($$delete from grupo.organizacion where true$$), 6), '42501:', 'ni se borran organizaciones');
select tests.actuar_grupo('ga1');
select is(left(tests.intento($$update grupo.auditoria set accion = 'invitar_empresa' where true$$), 6), '42501:', 'ga1 no modifica la auditoría');
select is(left(tests.intento($$delete from grupo.auditoria where true$$), 6), '42501:', 'ni la borra');
select is(left(tests.intento($$insert into grupo.auditoria (organizacion_id, origen, accion) values (gen_random_uuid(), 'grupo', 'invitar_empresa')$$), 6), '42501:', 'ni escribe en ella');
select tests.actuar('admin_tenant', 'a');
select is(left(tests.intento($$delete from grupo.auditoria where true$$), 6), '42501:', 'tampoco el administrador de la empresa fundadora');
reset role;
-- El autor queda seudonimizado: ninguna fila lleva la cuenta.
select is((select count(*) from grupo.auditoria a
            where a.actor in (select tests.id('user-' || c) from unnest(array['ga1', 'ga1b', 'ga2', 'libre']) c)
               or a.actor in (select user_id from core.rol_usuario)), 0::bigint, 'el autor de cada fila es un seudónimo, no una cuenta');
select is((select count(*) from grupo.pertenencia p
            where p.invitada_por in (select user_id from core.rol_usuario) or p.aceptada_por in (select user_id from core.rol_usuario)
               or p.baja_por in (select user_id from core.rol_usuario)), 0::bigint, 'ni las pertenencias guardan la cuenta');
-- Las consultas se anotan una vez cada diez minutos por función y empresa.
select tests.actuar_grupo('ga1');
select lives_ok($$select * from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10')$$, 'ga1 consulta el resumen');
reset role;
create temp table tmp_consultas (n bigint);
grant all on tmp_consultas to public;
insert into tmp_consultas select count(*) from grupo.auditoria where accion = 'consulta_agregada';
select tests.actuar_grupo('ga1');
select lives_ok($$select * from api.grupo_resumen_empresas(date '2026-12-04', date '2026-12-10')$$, 'y otra vez');
select lives_ok($$select * from api.grupo_resumen_empresas(date '2026-12-11', date '2026-12-17')$$, 'y con otro periodo');
reset role;
select is((select count(*) from grupo.auditoria where accion = 'consulta_agregada'), (select n from tmp_consultas), 'repetir la misma consulta no llena la auditoría');
select is((select count(*) from grupo.auditoria where accion = 'consulta_agregada' and detalle ->> 'funcion' = 'resumen_empresas' and tenant_id = tests.id('tenant-a')), 2::bigint,
  'hay una fila de consulta del resumen por empresa incluida y por rango de fechas');
select is((select count(*) from grupo.auditoria where accion = 'consulta_agregada' and tenant_id = tests.id('tenant-e')), 0::bigint, 'y ninguna de una empresa que nunca estuvo en el grupo');

-- ===========================================================================================
-- 16. Administradores de grupo: retirar, y nunca el último
-- ===========================================================================================
select tests.actuar_grupo('ga1');
select throws_ok(format('select api.grupo_retirar_administrador(%L)', tests.id('user-libre')), '22023', null, 'no se retira a quien no es administrador');
select is(api.grupo_anadir_administrador(tests.id('user-ga1b')) ->> 'estado', 'invitada', 'ga1 invita a ga1b');
select tests.actuar_grupo('ga1b');
select is(api.grupo_aceptar_administrador((select invitacion_id from api.grupo_invitaciones_administrador()), 'grupo-v1') ->> 'estado', 'administrador', 'ga1b acepta');
select tests.actuar_grupo('ga1');
select is((select count(*) from grupo.administrador), 3::bigint, 'el Grupo Uno tiene tres administradores');
select is(api.grupo_retirar_administrador(tests.id('user-ga1b')) ->> 'estado', 'retirado', 'ga1 retira a ga1b');
select tests.actuar_grupo('ga1b');
select throws_ok($$select * from api.grupo_empresas()$$, '42501', null, 'ga1b retirado ya no puede nada');
select tests.actuar_grupo('ga2');
select is(api.grupo_retirar_administrador(tests.id('user-admin_tenant-c')) ->> 'estado', 'retirado', 'ga2 retira al administrador de C del Grupo Dos');
select throws_ok(format('select api.grupo_retirar_administrador(%L)', tests.id('user-ga2')), 'P0001', null, 'pero no se retira al último administrador');
select is(tests.detalle(format('select api.grupo_retirar_administrador(%L)', tests.id('user-ga2'))), 'ultimo_administrador', 'con su detalle');
select tests.actuar('admin_tenant', 'c');
select throws_ok(format('select api.grupo_anadir_administrador(%L)', tests.id('user-libre')), '42501', null, 'el administrador de C, ya retirado, no administra el grupo aunque lo fundó');

select * from finish();
rollback;
