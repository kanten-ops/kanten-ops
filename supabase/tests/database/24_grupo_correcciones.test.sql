-- Correcciones del nivel de grupo tras la revisión de seguridad (20270116000100): privacidad reforzada de los agregados (umbral de personas con
-- fichajes, periodo mínimo y máximo de histórico, sin diferencias por bajas), puerta del módulo en las lecturas, consentimiento informado,
-- bloqueo de la organización y mínimo de un administrador, auditoría encadenada con contador por ventana, administradores que aceptan,
-- políticas con segundo factor y rol confirmado, y reinvitación. Sintético.
begin;
select no_plan();
\ir fixtures/grupo.sql

create function tests.org(p text) returns uuid language sql stable security definer as $$ select id from grupo.organizacion where nombre = p $$;
create function tests.per(p_org text, p_t text) returns uuid language sql stable security definer as $$
  select p.id from grupo.pertenencia p where p.organizacion_id = tests.org(p_org) and p.tenant_id = tests.id('tenant-' || p_t)
   order by p.invitada_en desc, p.id desc limit 1 $$;
create function tests.detalle(p_sql text) returns text language plpgsql as $$
declare d text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics d = pg_exception_detail;
  return coalesce(d, '');
end $$;
create function tests.msg(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ': ' || sqlerrm;
end $$;
-- Instante de la hora indicada (UTC) de hace tres días.
create function tests.hace3(p_h int) returns timestamptz language sql stable as $$ select (current_date - 3)::timestamp at time zone 'UTC' + make_interval(hours => p_h) $$;
-- Fichaje por el libro, sin sesión (como en la prueba de horas): un dispositivo por clave.
create function tests.fichar(p_tr text, p_tipo text, p_hora timestamptz, p_key text) returns uuid
language plpgsql security definer as $$
declare r jsonb; v_ev uuid := md5('evn:' || p_key)::uuid;
begin
  r := ledger.ingerir(tests.id('tenant-a'), jsonb_build_object('event_id', v_ev, 'origen', 'aparato',
         'device_id', md5('devn:' || p_key)::uuid, 'device_seq', 1, 'device_prev_hash', repeat('0', 64),
         'worker_ref', tests.wr(p_tr), 'event_type', p_tipo, 'schema_version', 1,
         't_wall', to_char(p_hora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 't_mono', 1000,
         'boot_id', md5('bootn')::uuid, 'declared_time_quality', 'anclada', 'declared_metodo', 'qr_dinamico',
         'declared_g_level', 3)::text, null, null, false, null);
  if r ->> 'estado' <> 'creado' then raise exception 'fichaje fallido: %', r; end if;
  return v_ev;
end $$;

-- ===========================================================================================
-- 1. Estructura
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'grupo' and c.relkind = 'r'), 6::bigint, 'grupo tiene seis tablas');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'grupo' and c.relkind = 'r' and not c.relrowsecurity), 0::bigint, 'todas con RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'grupo' and c.relkind = 'r' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)), 0::bigint, 'todas con política');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'grupo' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint, 'nadie de la API escribe en ninguna');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'grupo' and p.polcmd <> 'r'), 0::bigint, 'todas las políticas son de lectura');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'grupo' and (coalesce(pg_get_expr(p.polqual, p.polrelid), '') ~ 'current_rol\(\)')), 0::bigint,
  'ninguna política de grupo se fía solo del rol del claim (usan el segundo factor y la tabla de roles)');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'grupo' and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint,
  'toda función SECURITY DEFINER sigue fijando su ruta de búsqueda');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'grupo' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))), 0::bigint,
  'anon y public no ejecutan nada de grupo');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'grupo' and p.proname in ('anotar', 'anotar_consulta', 'escribir_auditoria', 'bloquear_org', 'limitar_consultas', 'hash_auditoria', 'exigir_puerta', 'actor_grupo')
              and has_function_privilege('authenticated', p.oid, 'execute')), 0::bigint, 'las funciones internas de la auditoría y del bloqueo no son ejecutables');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'grupo' and p.proname in ('anadir_administrador', 'retirar_administrador', 'invitar_empresa', 'cancelar_invitacion', 'dar_de_baja_empresa', 'aceptar_administrador')
              and p.prosrc like '%bloquear_org%'), 6::bigint, 'las seis funciones que cambian administradores o invitaciones bloquean la organización (comprobación de texto)');

-- ===========================================================================================
-- 2. Montaje: Grupo Uno con A (fundadora) y ga1; B invitada
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.grupo_crear_organizacion('Grupo Uno') ->> 'estado', 'creada', 'A crea el Grupo Uno');
select is(api.grupo_anadir_administrador(tests.id('user-ga1')) ->> 'estado', 'invitada', 'invita a ga1');
select tests.actuar_grupo('ga1');
select is(api.grupo_aceptar_administrador((select invitacion_id from api.grupo_invitaciones_administrador()), 'grupo-v1') ->> 'estado', 'administrador', 'ga1 acepta');
select is(api.grupo_invitar_empresa(tests.id('tenant-b')) ->> 'estado', 'invitada', 'ga1 invita a B');
reset role;
select is((select consentimiento from grupo.pertenencia where organizacion_id = tests.org('Grupo Uno') and tenant_id = tests.id('tenant-a')), 'grupo-v1',
  'la fundadora queda con la versión vigente del consentimiento');

-- ===========================================================================================
-- 3. Consentimiento informado
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select is((select empresa_fundadora from api.grupo_invitaciones_recibidas()), 'Empresa simulada A', 'la invitación dice quién fundó la organización');
select is((select organizacion from api.grupo_invitaciones_recibidas()), 'Grupo Uno', 'y su nombre');
select is((select cardinality(datos_compartidos) from api.grupo_invitaciones_recibidas()), 6, 'y la lista de lo que se comparte');
select ok((select datos_compartidos from api.grupo_invitaciones_recibidas()) @> array['Número de trabajadores activos'], 'con cada dato en lenguaje llano');
select is((select consentimiento_version from api.grupo_invitaciones_recibidas()), 'grupo-v1', 'y la versión del texto');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b')), '22023', null, 'aceptar sin versión de consentimiento se rechaza');
select is(tests.detalle(format('select api.grupo_aceptar_invitacion(%L)', tests.per('Grupo Uno', 'b'))), 'consentimiento_requerido', 'con su detalle');
select throws_ok(format('select api.grupo_aceptar_invitacion(%L, %L)', tests.per('Grupo Uno', 'b'), 'grupo-v0'), '22023', null, 'una versión antigua tampoco vale');
select is(api.grupo_aceptar_invitacion(tests.per('Grupo Uno', 'b'), 'grupo-v1') ->> 'consentimiento', 'grupo-v1', 'con la versión vigente acepta');
reset role;
select is((select consentimiento from grupo.pertenencia where id = tests.per('Grupo Uno', 'b')), 'grupo-v1', 'la versión queda en la pertenencia');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'grupo.aceptar_invitacion' and despues like '%grupo-v1%'), 1::bigint,
  'y en la cadena de auditoría de la empresa, con la lista de datos');
select is((select count(*) from grupo.auditoria where accion = 'aceptar_invitacion' and detalle ->> 'consentimiento' = 'grupo-v1'), 1::bigint, 'y en la auditoría del grupo');
select throws_ok(format('update grupo.pertenencia set consentimiento = %L where id = %L', 'otra', tests.per('Grupo Uno', 'b')), '42501', null, 'el consentimiento registrado no se cambia');

-- ===========================================================================================
-- 4. Privacidad de los agregados
-- ===========================================================================================
-- A tiene tres trabajadores activos. Primero ficha una persona; después dos; después tres. Cada una trabaja ocho horas hace tres días.
select tests.fichar('tr-a1', 'entrada', tests.hace3(7), 'g1e');
select tests.fichar('tr-a1', 'salida', tests.hace3(15), 'g1s');
select tests.actuar_grupo('ga1');
select is((select datos_suprimidos from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), true,
  'tres activos con una sola persona que ficha: se suprime');
select is((select horas_fichadas from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), null, 'sin horas');
reset role;
select tests.fichar('tr-a2', 'entrada', tests.hace3(7), 'g2e');
select tests.fichar('tr-a2', 'salida', tests.hace3(15), 'g2s');
select tests.actuar_grupo('ga1');
select is((select datos_suprimidos from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), true, 'con dos contribuyentes también');
reset role;
select tests.fichar('tr-a3', 'entrada', tests.hace3(7), 'g3e');
select tests.fichar('tr-a3', 'salida', tests.hace3(15), 'g3s');
select tests.actuar_grupo('ga1');
select is((select datos_suprimidos from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), false, 'con tres contribuyentes se devuelve');
select is((select horas_fichadas from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), 24.00::numeric, 'y son veinticuatro horas');
select is((select datos_suprimidos from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-b')), true, 'B, con un trabajador, sigue suprimida');

-- Periodo: mínimo de siete días y máximo de 62 hacia atrás desde hoy.
select throws_ok($$select * from api.grupo_resumen_empresas(current_date - 3, current_date - 3)$$, '22023', null, 'un solo día se rechaza');
select throws_ok($$select * from api.grupo_resumen_empresas(current_date - 8, current_date - 3)$$, '22023', null, 'seis días se rechazan');
select lives_ok($$select * from api.grupo_resumen_empresas(current_date - 9, current_date - 3)$$, 'siete días valen');
select throws_ok($$select * from api.grupo_resumen_empresas(current_date - 63, current_date - 56)$$, '22023', null, 'el histórico no pasa de 62 días atrás');
select lives_ok($$select * from api.grupo_resumen_empresas(current_date - 62, current_date - 56)$$, 'justo 62 días atrás vale');
select throws_ok($$select * from api.grupo_resumen_empresas(current_date - 2, current_date + 5)$$, '22023', null, 'ni se pide el futuro');
select is((select horas_fichadas from api.grupo_resumen_empresas(current_date - 62, current_date - 56) where tenant_id = tests.id('tenant-a')), null, 'un periodo sin fichajes no da horas (ni cero)');

-- Tipos de incidencia y de alerta: solo con 3 casos o más.
select tests.actuar_grupo('ga1');
select is((select incidencias_abiertas from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), '{}'::jsonb,
  'con dos «sin_entrada» y una «sin_salida» abiertas no sale ningún tipo');
select is((select alertas_abiertas from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), '{}'::jsonb, 'ni de alertas (dos «ronda_omitida»)');
reset role;
insert into pausas.incidencia (id, tenant_id, sede_id, worker_ref, dia, tipo, clave) values
  (tests.id('inc-5'), tests.id('tenant-a'), tests.id('sede-a1'), tests.wr('tr-a3'), current_date - 3, 'sin_entrada', 'g:inc-5');
insert into ron.alerta (tenant_id, sede_id, tipo, severidad, clave, estado) values
  (tests.id('tenant-a'), tests.id('sede-a1'), 'ronda_omitida', 'alerta', 'g:al-4', 'abierta');
select tests.actuar_grupo('ga1');
select is((select incidencias_abiertas from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), '{"sin_entrada": 3}'::jsonb,
  'con tres «sin_entrada» abiertas sale ese tipo y no la «sin_salida» suelta');
select is((select alertas_abiertas from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), '{"ronda_omitida": 3}'::jsonb, 'y la alerta con tres casos');

-- Una baja no cambia el histórico ya consultado: no hay diferencia entre dos consultas que delate a la persona.
reset role;
insert into core.trabajador (id, tenant_id, user_id, sede_id) values (tests.id('tr-a4'), tests.id('tenant-a'), null, tests.id('sede-a1'));
select tests.actuar_grupo('ga1');
select is((select trabajadores_activos from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), 4, 'con un cuarto trabajador A tiene cuatro activos');
select is((select horas_fichadas from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), 24.00::numeric, 'y 24 horas');
reset role;
update core.trabajador set estado = 'baja' where id = tests.id('tr-a3');
select tests.actuar_grupo('ga1');
select is((select trabajadores_activos from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), 3, 'tras la baja de Carla hay tres activos');
select is((select horas_fichadas from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), 24.00::numeric,
  'y las horas siguen siendo 24: la diferencia entre las dos consultas no revela las de la persona dada de baja');
reset role;
update core.trabajador set estado = 'baja' where id = tests.id('tr-a4');
select tests.actuar_grupo('ga1');
select is((select datos_suprimidos from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), true,
  'con dos activos se suprime todo, sin dejar ver ninguna diferencia');
select is((select horas_fichadas from api.grupo_resumen_empresas(current_date - 9, current_date - 3) where tenant_id = tests.id('tenant-a')), null, 'sin horas');
reset role;
update core.trabajador set estado = 'activo' where id in (tests.id('tr-a3'), tests.id('tr-a4'));

-- ===========================================================================================
-- 5. Puerta del módulo en las lecturas; salir y rechazar siguen abiertos
-- ===========================================================================================
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-a') and modulo = 'grupo';
select tests.actuar_grupo('ga1');
select throws_ok($$select * from api.grupo_resumen_empresas(current_date - 9, current_date - 3)$$, '42501', 'Módulo no contratado: grupo', 'el resumen exige el módulo');
select throws_ok($$select * from api.grupo_facturacion()$$, '42501', 'Módulo no contratado: grupo', 'la facturación también');
select throws_ok($$select * from api.grupo_facturacion_totales()$$, '42501', 'Módulo no contratado: grupo', 'y los totales');
select is(tests.detalle($$select * from api.grupo_facturacion()$$), 'modulo_no_contratado', 'con el mismo detalle');
select lives_ok($$select * from api.grupo_empresas()$$, 'la lista de empresas sigue abierta');
select tests.actuar('admin_tenant', 'b');
select is(api.grupo_salir() ->> 'estado', 'baja', 'y B puede salir aunque el módulo esté apagado');
reset role;
update core.modulo_tenant set activo = true where tenant_id = tests.id('tenant-a') and modulo = 'grupo';
select tests.actuar_grupo('ga1');
select lives_ok($$select * from api.grupo_facturacion()$$, 'con el módulo encendido la facturación vuelve');

-- ===========================================================================================
-- 6. Reinvitación: tras un rechazo o una invitación caducada
-- ===========================================================================================
select is(api.grupo_invitar_empresa(tests.id('tenant-e')) ->> 'estado', 'invitada', 'ga1 invita a E');
reset role;
insert into tests.k values ('per-e', tests.per('Grupo Uno', 'e')::text);
alter table grupo.pertenencia disable trigger validar;
update grupo.pertenencia set invitada_en = now() - interval '19 days', caduca_en = now() - interval '5 days' where id = tests.u('per-e');
select tests.actuar_grupo('ga1');
select throws_ok(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-e')), 'P0001', null, 'tras caducar una invitación no se reinvita en 30 días');
select is(tests.detalle(format('select api.grupo_invitar_empresa(%L)', tests.id('tenant-e'))), 'invitacion_rechazada_reciente', 'con su detalle');
reset role;
update grupo.pertenencia set invitada_en = now() - interval '54 days', caduca_en = now() - interval '40 days' where id = tests.u('per-e');
alter table grupo.pertenencia enable trigger validar;
select tests.actuar_grupo('ga1');
select is(api.grupo_invitar_empresa(tests.id('tenant-e')) ->> 'estado', 'invitada', 'pasados los 30 días de la caducidad se vuelve a invitar');
select is(api.grupo_cancelar_invitacion(tests.per('Grupo Uno', 'e')) ->> 'estado', 'cancelada', 'y se cancela');

-- ===========================================================================================
-- 7. Administradores: aceptan, errores uniformes, revalidación y mínimo de uno
-- ===========================================================================================
select tests.actuar_grupo('ga1');
select is(api.grupo_anadir_administrador(tests.id('user-ga1b')) ->> 'estado', 'invitada', 'ga1 invita a ga1b');
select is(tests.msg(format('select api.grupo_anadir_administrador(%L)', tests.id('user-ga1b'))), '22023: No se puede invitar a esa cuenta', 'invitar dos veces da el error uniforme');
select is(tests.msg(format('select api.grupo_anadir_administrador(%L)', gen_random_uuid())), '22023: No se puede invitar a esa cuenta', 'una cuenta que no existe, el mismo');
select is(tests.msg(format('select api.grupo_anadir_administrador(%L)', tests.id('user-superadmin'))), '22023: No se puede invitar a esa cuenta', 'un superadministrador, el mismo');
select is(tests.msg(format('select api.grupo_anadir_administrador(%L)', tests.id('user-ga1'))), '22023: No se puede invitar a esa cuenta', 'una cuenta que ya administra, el mismo');
select is((select count(*) from grupo.administrador where organizacion_id = tests.org('Grupo Uno')), 2::bigint, 'mientras no acepte, ga1b no es administrador');
select is(left(tests.intento(format('insert into grupo.administrador (user_id, organizacion_id) values (%L, %L)', tests.id('user-libre'), tests.org('Grupo Uno'))), 6), '42501:', 'ni se inserta a mano');
select tests.actuar_grupo('libre');
select is((select count(*) from grupo.invitacion_admin), 0::bigint, 'otra cuenta no ve la invitación de ga1b');
select is((select count(*) from api.grupo_invitaciones_administrador()), 0::bigint, 'ni la lista como suya');
select throws_ok(format('select api.grupo_aceptar_administrador(%L)', (select id from grupo.invitacion_admin limit 1)), '22023', null, 'ni la acepta');
reset role;
insert into tests.k values ('inv-ga1b', (select id::text from grupo.invitacion_admin where user_id = tests.id('user-ga1b')));
select tests.actuar_grupo('ga1b', 'aal1');
select throws_ok(format('select api.grupo_aceptar_administrador(%L)', tests.u('inv-ga1b')), '42501', null, 'la cuenta invitada sin segundo factor no acepta');
select tests.actuar_grupo('ga1b');
select is((select count(*) from api.grupo_invitaciones_administrador()), 1::bigint, 'la cuenta invitada ve su invitación');
select is(api.grupo_aceptar_administrador(tests.u('inv-ga1b'), 'grupo-v1') ->> 'estado', 'administrador', 'y la acepta');
select throws_ok(format('select api.grupo_aceptar_administrador(%L)', tests.u('inv-ga1b')), '22023', null, 'una invitación aceptada no se acepta otra vez');
select is((select count(*) from api.grupo_empresas()), 4::bigint, 'ga1b ya opera sobre el grupo y ve su historial de pertenencias');
-- Revalidación: una cuenta que pasa a ser de plataforma pierde el acceso en la siguiente llamada.
reset role;
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('user-ga1b'), null, 'superadmin');
select tests.actuar_grupo('ga1b');
select throws_ok($$select * from api.grupo_empresas()$$, '42501', null, 'una cuenta que ya es de plataforma no administra el grupo');
reset role;
delete from core.rol_usuario where user_id = tests.id('user-ga1b');
-- Rechazo y caducidad.
select tests.actuar_grupo('ga1');
select is(api.grupo_retirar_administrador(tests.id('user-ga1b')) ->> 'estado', 'retirado', 'ga1 retira a ga1b');
select is(api.grupo_anadir_administrador(tests.id('user-ga1b')) ->> 'estado', 'invitada', 'y la invita de nuevo');
select tests.actuar_grupo('ga1b');
select is(api.grupo_rechazar_administrador((select invitacion_id from api.grupo_invitaciones_administrador())) ->> 'estado', 'rechazada', 'ga1b rechaza');
reset role;
select is((select estado from grupo.invitacion_admin where user_id = tests.id('user-ga1b') order by invitada_en desc limit 1), 'rechazada', 'queda rechazada');
-- Mínimo de un administrador, también a nivel de tabla.
select throws_ok(format('delete from grupo.administrador where organizacion_id = %L', tests.org('Grupo Uno')), '23514', null, 'ni el propietario deja una organización sin administradores');
select tests.actuar_grupo('ga1');
select is(api.grupo_retirar_administrador(tests.id('user-admin_tenant-a')) ->> 'estado', 'retirado', 'ga1 retira al administrador de A y queda como único');
select throws_ok(format('select api.grupo_retirar_administrador(%L)', tests.id('user-ga1')), 'P0001', null, 'y no se retira al último');
reset role;
select throws_ok(format('delete from auth.users where id = %L', tests.id('user-ga1')), '23514', null, 'ni se borra la cuenta del último administrador');

-- ===========================================================================================
-- 8. Políticas de lectura de la empresa
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from grupo.pertenencia), 1::bigint, 'el administrador de A con segundo factor ve su pertenencia');
select tests.actuar('admin_tenant', 'a', 'aal1');
select is((select count(*) from grupo.pertenencia) + (select count(*) from grupo.organizacion) + (select count(*) from grupo.auditoria), 0::bigint, 'sin segundo factor no ve nada del grupo');
-- Un claim de administrador de A con una cuenta que no figura en la tabla de roles no vale.
select tests.actuar_grupo('libre', 'aal2', jsonb_build_object('ops_tenant_id', tests.id('tenant-a'), 'ops_rol', 'admin_tenant'));
select is((select count(*) from grupo.pertenencia) + (select count(*) from grupo.organizacion) + (select count(*) from grupo.auditoria), 0::bigint,
  'ni un claim de administrador de una cuenta que no tiene ese rol en la base');
reset role;
select throws_ok(format('update grupo.organizacion set nombre = %L where id = %L', 'Otro', tests.org('Grupo Uno')), '42501', null, 'el nombre de la organización no se modifica');

-- ===========================================================================================
-- 9. Auditoría encadenada y contador por ventana
-- ===========================================================================================
select tests.actuar_grupo('ga1');
select is((api.grupo_verificar_auditoria() ->> 'ok')::boolean, true, 'la cadena de auditoría del Grupo Uno verifica');
select ok((api.grupo_verificar_auditoria() ->> 'filas_verificadas')::int > 10, 'con todas las filas');
reset role;
select is((select count(*) from grupo.auditoria where organizacion_id = tests.org('Grupo Uno') and seq is null), 0::bigint, 'ninguna fila sin cadena');
select is((select max(seq) from grupo.auditoria where organizacion_id = tests.org('Grupo Uno')), (select count(*) from grupo.auditoria where organizacion_id = tests.org('Grupo Uno')), 'los números de secuencia son consecutivos');
select is(left(tests.intento($$update grupo.auditoria set hash = hash where true$$), 6), '42501:', 'la fila encadenada no se cambia');
-- Consultas: una fila por empresa y rango, y el contador acumula.
create temp table tmp_n (n bigint);
insert into tmp_n select count(*) from grupo.auditoria where accion = 'consulta_agregada' and tenant_id = tests.id('tenant-a');
select tests.actuar_grupo('ga1');
select lives_ok($$select * from api.grupo_resumen_empresas(current_date - 9, current_date - 3)$$, 'misma consulta que antes');
select lives_ok($$select * from api.grupo_resumen_empresas(current_date - 20, current_date - 14)$$, 'otro rango');
select lives_ok($$select * from api.grupo_resumen_empresas(current_date - 20, current_date - 14)$$, 'y el mismo otra vez');
reset role;
select is((select count(*) from grupo.auditoria where accion = 'consulta_agregada' and tenant_id = tests.id('tenant-a')), (select n + 1 from tmp_n), 'el rango nuevo añade una fila y las repetidas no');
select ok((select n from grupo.consulta_ventana where organizacion_id = tests.org('Grupo Uno') and funcion = 'resumen_empresas' order by ventana desc limit 1) >= 3, 'el contador por ventana cuenta todas las llamadas');
select is((select desde_min from grupo.consulta_ventana where organizacion_id = tests.org('Grupo Uno') and funcion = 'resumen_empresas' order by ventana desc limit 1), current_date - 62, 'y acumula el rango desde (el más antiguo consultado en la ventana)');
select is((select hasta_max from grupo.consulta_ventana where organizacion_id = tests.org('Grupo Uno') and funcion = 'resumen_empresas' order by ventana desc limit 1) >= current_date - 3, true, 'y hasta');
select tests.actuar_grupo('ga1');
select is((select count(*) from grupo.consulta_ventana), (select count(*) from grupo.consulta_ventana where organizacion_id = tests.org('Grupo Uno')), 'el administrador solo ve los contadores de su organización');
-- Manipulación: el verificador la detecta.
reset role;
alter table grupo.auditoria disable trigger solo_insercion_fila;
update grupo.auditoria set detalle = detalle || '{"x": 1}'::jsonb where organizacion_id = tests.org('Grupo Uno') and seq = 3;
alter table grupo.auditoria enable trigger solo_insercion_fila;
select tests.actuar_grupo('ga1');
select is((api.grupo_verificar_auditoria() ->> 'ok')::boolean, false, 'si alguien altera una fila, la verificación falla');
select is((api.grupo_verificar_auditoria() ->> 'primera_rota')::int, 3, 'y señala la fila alterada');

-- ===========================================================================================
-- 10. Límite de consultas por hora
-- ===========================================================================================
reset role;
insert into grupo.consulta_ventana (organizacion_id, actor, funcion, ventana, n)
values (tests.org('Grupo Uno'), ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-ga1')), 'resumen_empresas', now() - interval '25 minutes', 120);
select tests.actuar_grupo('ga1');
select throws_ok($$select * from api.grupo_resumen_empresas(current_date - 9, current_date - 3)$$, 'P0001', null, 'con 120 consultas en la última hora el resumen se rechaza');
select is(tests.detalle($$select * from api.grupo_resumen_empresas(current_date - 9, current_date - 3)$$), 'limite_consultas', 'con su detalle');
select lives_ok($$select * from api.grupo_facturacion()$$, 'la facturación tiene su propio recuento');
reset role;
delete from grupo.consulta_ventana where organizacion_id = tests.org('Grupo Uno') and n = 120;
select tests.actuar_grupo('ga1');
select lives_ok($$select * from api.grupo_resumen_empresas(current_date - 9, current_date - 3)$$, 'pasada la ventana vuelve a funcionar');

select * from finish();
rollback;
