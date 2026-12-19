-- Altas de trabajadores (importación masiva, invitaciones, recuperación), varios roles por cuenta y
-- escrituras idempotentes del trabajador sin red (20261222000100). Cubre RLS y aislamiento entre dos
-- clientes, el cifrado de los datos personales, que los códigos no se guardan en claro, que solo el
-- servicio de borde los canjea y la idempotencia. Todo es sintético.
begin;
select no_plan();
\ir fixtures/altas.sql
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-b') and modulo = 'cuadrantes';

-- ===========================================================================================
-- 1. Estructura
-- ===========================================================================================
select is((select string_agg(c.relname, ',' order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'altas' and c.relkind = 'r'),
  'alta_publica,ficha,huella,importacion,intento,invitacion,mutacion_cliente,politica_alta_publica,primer_dia,recuperacion,rol_posible',
  'altas tiene sus once tablas (las ocho de las altas por código y las tres del alta pública y el primer día, migración 20270114000100)');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where ((n.nspname = 'altas' and c.relname not in ('intento', 'politica_alta_publica'))) and c.relkind = 'r'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de altas (salvo el limitador de intentos y la política del alta pública, que es de plataforma) lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'altas' and c.relkind = 'r' and not c.relrowsecurity), 0::bigint, 'toda tabla de altas tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where ((n.nspname = 'altas') or (n.nspname = 'secure' and c.relname = 'clave_huella'))
              and c.relkind = 'r' and not c.relrowsecurity), 0::bigint, 'rol_posible y clave_huella también tienen RLS');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where (n.nspname = 'altas') and p.polcmd <> 'r'), 0::bigint, 'las políticas de altas son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r,
                  unnest(array['insert', 'update', 'delete', 'truncate']) p
            where (n.nspname = 'altas' or c.relname = 'clave_huella') and c.relkind = 'r' and has_table_privilege(r, c.oid, p)),
  0::bigint, 'nadie de la API escribe en las tablas de altas');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r
            where c.relname in ('huella', 'intento', 'mutacion_cliente', 'clave_huella') and c.relkind = 'r' and has_table_privilege(r, c.oid, 'select')),
  0::bigint, 'huellas, intentos, mutaciones y la clave de huellas no se leen desde la API');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('altas_intento', 'invitacion_consultar', 'invitacion_canjear',
                  'recuperacion_reservar', 'recuperacion_liberar', 'recuperacion_consultar')
              and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute')
                   or has_function_privilege('public', p.oid, 'execute') or not has_function_privilege('service_role', p.oid, 'execute'))),
  0::bigint, 'el canje de códigos solo lo ejecuta service_role');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('altas_comprobar', 'importar_trabajadores', 'contacto_trabajador', 'crear_invitaciones',
                  'revocar_invitacion', 'crear_recuperacion', 'mis_roles', 'dar_rol_adicional', 'quitar_rol_adicional', 'cambiar_rol',
                  'mis_saldos', 'solicitar_ausencia_idem')
              and (not has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute')
                   or has_function_privilege('service_role', p.oid, 'execute'))),
  0::bigint, 'las funciones de gestión las ejecuta authenticated y ni anon ni service_role');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'altas' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('service_role', p.oid, 'execute'))
              and p.proname <> 'estado_invitacion'), 0::bigint, 'las funciones internas de altas no las ejecuta la API');

-- ===========================================================================================
-- 2. Importación masiva
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a', 'aal2');
insert into tests.res values ('imp1', api.importar_trabajadores(tests.id('imp-1')::uuid, 'altas.csv', repeat('a', 64), jsonb_build_array(
  jsonb_build_object('fila', 2, 'nombre', 'Lucía', 'apellido', 'Prueba Uno', 'correo', 'Lucia.Uno@Prueba.INVALID', 'telefonos', jsonb_build_array('''+34 600 111 222'),
                     'puesto', 'Limpieza', 'equipos', jsonb_build_array('Turno mañana'), 'sede', 'sede a1'),
  jsonb_build_object('fila', 3, 'nombre', 'Mario', 'apellido', 'Prueba Dos', 'correo', 'mario.dos@prueba.invalid', 'telefonos', jsonb_build_array('600333444'), 'sede', 'Sede A2'),
  jsonb_build_object('fila', 4, 'nombre', 'Mario', 'apellido', 'Repetido', 'correo', 'MARIO.DOS@prueba.invalid', 'sede', 'Sede A2'),
  jsonb_build_object('fila', 5, 'nombre', '', 'apellido', '', 'correo', 'sin.nombre@prueba.invalid', 'sede', 'Sede A2'),
  jsonb_build_object('fila', 6, 'nombre', 'Rosa', 'apellido', 'Mala', 'correo', 'no-es-correo', 'sede', 'Sede A2'),
  jsonb_build_object('fila', 7, 'nombre', 'Sara', 'apellido', 'Sin sede', 'correo', 'sara@prueba.invalid', 'sede', 'No existe'),
  jsonb_build_object('fila', 8, 'nombre', 'Pepe', 'apellido', 'Defecto', 'telefonos', jsonb_build_array('611 222 333'))),
  jsonb_build_object('sede_defecto', tests.id('sede-a1'), 'crear_equipos', true)));
select is((select v ->> 'creadas' from tests.res where k = 'imp1'), '3', 'se crean las tres filas válidas');
select is((select v ->> 'rechazadas' from tests.res where k = 'imp1'), '3', 'se rechazan sin nombre, correo malo y sede inexistente');
select is((select v ->> 'duplicadas' from tests.res where k = 'imp1'), '1', 'la repetida del mismo archivo se marca duplicada');
select is((select r ->> 'motivo' from tests.res, jsonb_array_elements(v -> 'filas') r where k = 'imp1' and (r ->> 'fila')::int = 4),
  'duplicada_en_archivo', 'el motivo de la fila 4 es duplicada_en_archivo');
select is((select r ->> 'motivo' from tests.res, jsonb_array_elements(v -> 'filas') r where k = 'imp1' and (r ->> 'fila')::int = 7),
  'sede_no_existe', 'una sede desconocida se rechaza');
select is((select r -> 'avisos' from tests.res, jsonb_array_elements(v -> 'filas') r where k = 'imp1' and (r ->> 'fila')::int = 8),
  null::jsonb, 'con teléfono y sin correo no hay aviso de falta de contacto');
select is((select count(*) from core.trabajador t where t.tenant_id = tests.id('tenant-a') and t.sede_id = tests.id('sede-a2')), 2::bigint,
  'las filas con sede propia van a su sede (la de la fila 3 y tr-a3)');
select is(core.nombre_de((select (r ->> 'id')::uuid from tests.res, jsonb_array_elements(v -> 'filas') r where k = 'imp1' and (r ->> 'fila')::int = 2)),
  'Lucía Prueba Uno', 'el nombre completo se descifra para el administrador');
select is((api.contacto_trabajador((select (r ->> 'id')::uuid from tests.res, jsonb_array_elements(v -> 'filas') r where k = 'imp1' and (r ->> 'fila')::int = 2))) ->> 'correo',
  'lucia.uno@prueba.invalid', 'el correo se guarda normalizado y se lee con api.contacto_trabajador');
select is((api.contacto_trabajador((select (r ->> 'id')::uuid from tests.res, jsonb_array_elements(v -> 'filas') r where k = 'imp1' and (r ->> 'fila')::int = 2))) ->> 'puesto',
  'Limpieza', 'el puesto queda en la ficha');
select is((select count(*) from plan.equipo_miembro m join plan.equipo e on e.id = m.equipo_id where e.tenant_id = tests.id('tenant-a') and e.nombre = 'Turno mañana'),
  1::bigint, 'con el módulo cuadrantes se crea el equipo y se asigna');
reset role;
select is((select count(*) from core.trabajador_pii p where p.tenant_id = tests.id('tenant-a') and p.nombre_cifrado is not null
            and position('Lucía'::bytea in p.nombre_cifrado) > 0), 0::bigint, 'el nombre no está en claro en trabajador_pii');
select is((select count(*) from core.trabajador_pii p where position('prueba.invalid'::bytea in p.contacto_cifrado) > 0), 0::bigint,
  'el contacto no está en claro en trabajador_pii');
select is((select count(*) from altas.huella where tenant_id = tests.id('tenant-a')), 8::bigint, 'se guardan huellas de correos, teléfonos y nombres');
select is((select count(*) from ledger.auditoria_admin a where a.tenant_id = tests.id('tenant-a') and a.accion = 'altas.importar'), 1::bigint,
  'la importación deja rastro en la cadena de auditoría');
-- Idempotencia y duplicados contra lo existente.
select tests.actuar('admin_tenant', 'a', 'aal2');
select is((api.importar_trabajadores(tests.id('imp-1')::uuid, 'altas.csv', null, '[{"fila":1,"nombre":"x"}]', '{}')) ->> 'repetida', 'true',
  'repetir la misma clave devuelve el resultado guardado');
select is((api.importar_trabajadores(tests.id('imp-2')::uuid, 'otra.csv', null, jsonb_build_array(
    jsonb_build_object('fila', 1, 'nombre', 'Lucia', 'apellido', 'Otra', 'correo', 'lucia.uno@prueba.invalid', 'sede', 'Sede A1')), '{}')) -> 'filas' -> 0 ->> 'motivo',
  'duplicada_existente', 'el mismo correo de una importación anterior es duplicada_existente');
select is((api.altas_comprobar(jsonb_build_array(
    jsonb_build_object('fila', 1, 'correo', 'LUCIA.UNO@prueba.invalid', 'telefonos', '[]'::jsonb),
    jsonb_build_object('fila', 2, 'correo', 'nadie@prueba.invalid', 'telefonos', jsonb_build_array('+34 600 333 444')))) -> 0 ->> 'correo'),
  'true', 'altas_comprobar encuentra el correo existente');
select is((api.altas_comprobar(jsonb_build_array(
    jsonb_build_object('fila', 2, 'correo', 'nadie@prueba.invalid', 'telefonos', jsonb_build_array('+34 600 333 444')))) -> 0 ->> 'telefono'),
  'true', 'altas_comprobar encuentra el teléfono aunque cambie el formato');
select is((api.importar_trabajadores(tests.id('imp-3')::uuid, 'sin-modulo.csv', null, jsonb_build_array(
    jsonb_build_object('fila', 1, 'nombre', 'Tomás', 'apellido', 'Aislado', 'equipos', jsonb_build_array('Equipo X'))), jsonb_build_object('sede_defecto', tests.id('sede-a1')))) ->> 'creadas',
  '1', 'otra importación del mismo cliente');
-- Permisos
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.importar_trabajadores(gen_random_uuid(), 'x.csv', null, '[{"fila":1,"nombre":"x"}]', '{}')$$, '42501', null, 'el administrador sin segundo factor no importa');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.importar_trabajadores(gen_random_uuid(), 'x.csv', null, '[{"fila":1,"nombre":"x"}]', '{}')$$, '42501', null, 'el supervisor no importa');
select throws_ok($$select api.altas_comprobar('[]')$$, '42501', null, 'el supervisor no comprueba duplicados');
select tests.actuar('operario', 'a', 'aal1');
select throws_ok($$select api.importar_trabajadores(gen_random_uuid(), 'x.csv', null, '[{"fila":1,"nombre":"x"}]', '{}')$$, '42501', null, 'el operario no importa');
select is((select count(*) from altas.ficha), 0::bigint, 'el operario no lee fichas de otros');
select tests.actuar('dispatcher', 'a');
select throws_ok($$select api.contacto_trabajador(tests.id('tr-a1'))$$, '42501', null, 'el dispatcher no lee datos de contacto');
select is((select count(*) from altas.importacion), 0::bigint, 'el dispatcher no ve importaciones');
-- Aislamiento: el cliente B importa el mismo correo sin chocar y no ve lo de A.
select tests.actuar('admin_tenant', 'b', 'aal2');
select is((api.importar_trabajadores(tests.id('imp-b1')::uuid, 'b.csv', null, jsonb_build_array(
    jsonb_build_object('fila', 1, 'nombre', 'Lucía', 'apellido', 'En B', 'correo', 'lucia.uno@prueba.invalid', 'sede', 'Sede B1',
                       'equipos', jsonb_build_array('Equipo B'))), '{"crear_equipos": true}')) -> 'filas' -> 0 ->> 'resultado',
  'creada', 'el mismo correo en otro cliente no es duplicado');
select is((api.importar_trabajadores(tests.id('imp-b2')::uuid, 'b2.csv', null, jsonb_build_array(
    jsonb_build_object('fila', 1, 'nombre', 'Ana', 'apellido', 'B', 'sede', 'Sede B1', 'equipos', jsonb_build_array('Equipo B'))), '{}')) -> 'filas' -> 0 -> 'avisos',
  '["sin_contacto", "equipos_sin_modulo"]'::jsonb, 'sin módulo cuadrantes el equipo no se asigna y se avisa');
select is((select count(*) from altas.importacion), 2::bigint, 'B solo ve sus dos importaciones');
select is((select count(*) from altas.ficha where tenant_id = tests.id('tenant-a')), 0::bigint, 'B no ve fichas de A');
select throws_ok($$select api.contacto_trabajador(tests.id('tr-a1'))$$, '42501', null, 'B no lee el contacto de un trabajador de A');
select throws_ok($$select api.importar_trabajadores(gen_random_uuid(), 'x.csv', null, jsonb_build_array(jsonb_build_object('fila', 1, 'nombre', 'x')),
  jsonb_build_object('sede_defecto', tests.id('sede-a1')))$$, '42501', null, 'B no usa una sede de A como sede por defecto');

-- ===========================================================================================
-- 3. Invitaciones y recuperación
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a', 'aal2');
insert into tests.res values ('inv', api.crear_invitaciones(array[tests.id('tr-a3'), tests.id('tr-a1')], 14, 'operario'));
select is((select tests.inv('inv', 'tr-a3') ->> 'codigo' ~ '^[A-HJKMNP-TV-Z2-9]{4}-[A-HJKMNP-TV-Z2-9]{4}-[A-HJKMNP-TV-Z2-9]{4}$'),
  true, 'el código tiene el formato XXXX-XXXX-XXXX sin letras confundibles');
select is((tests.inv('inv', 'tr-a1') ->> 'error'), 'ya_tiene_cuenta', 'quien ya tiene cuenta no recibe invitación');
reset role;
select is((select count(*) from altas.invitacion i where i.codigo_hash = extensions.digest(convert_to(replace((tests.inv('inv', 'tr-a3') ->> 'codigo'), '-', ''), 'UTF8'), 'sha256')),
  1::bigint, 'la base guarda solo el SHA-256 del código');
select is((select count(*) from altas.invitacion i where i.codigo_hash::text like '%' || replace((tests.inv('inv', 'tr-a3') ->> 'codigo'), '-', '') || '%'),
  0::bigint, 'el código no está en claro');
select tests.actuar('admin_tenant', 'a', 'aal2');
select is((select estado from api.invitaciones where trabajador_id = tests.id('tr-a3')), 'pendiente', 'la invitación está pendiente');
select tests.actuar('admin_tenant', 'b', 'aal2');
select throws_ok($$select api.crear_invitaciones(array[tests.id('tr-a3')], 14, 'operario')$$, '42501', null, 'B no invita a un trabajador de A');
select is((select count(*) from api.invitaciones), 0::bigint, 'B no ve invitaciones de A');
select throws_ok($$select api.crear_invitaciones(array[tests.id('tr-b1')], 14, 'admin_tenant')$$, '22023', null, 'una invitación no da el rol de administrador');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.crear_invitaciones(array[tests.id('tr-a3')], 14, 'operario')$$, '42501', null, 'el supervisor no genera invitaciones');
select tests.actuar('operario', 'a', 'aal1');
select throws_ok($$select api.invitacion_consultar('AAAA-AAAA-AAAA')$$, '42501', null, 'un usuario de cliente no puede consultar códigos');
select tests.anonimo();
select throws_ok($$select api.invitacion_canjear('AAAA-AAAA-AAAA', gen_random_uuid())$$, '42501', null, 'anon no canjea');
-- Canje por el servicio de borde.
select tests.servicio();
select is((api.invitacion_consultar((tests.inv('inv', 'tr-a3') ->> 'codigo')) ->> 'valida'), 'true', 'el servicio consulta un código válido');
select is((api.invitacion_consultar(lower(tests.inv('inv', 'tr-a3') ->> 'codigo')) ->> 'valida'), 'true', 'el código no distingue mayúsculas');
select is((api.invitacion_consultar('ZZZZ-ZZZZ-ZZZZ') ->> 'motivo'), 'codigo_desconocido', 'un código desconocido no dice más');
reset role;
insert into auth.users (id, email) values (tests.id('user-nuevo'), 'nuevo@prueba.invalid');
select tests.servicio();
select is((api.invitacion_canjear((tests.inv('inv', 'tr-a3') ->> 'codigo'), tests.id('user-nuevo')) ->> 'ok'), 'true', 'el canje crea el acceso');
select is((api.invitacion_canjear((tests.inv('inv', 'tr-a3') ->> 'codigo'), tests.id('user-nuevo')) ->> 'motivo'), 'usada', 'un código usado no se canjea otra vez');
reset role;
select is((select user_id from core.trabajador where id = tests.id('tr-a3')), tests.id('user-nuevo'), 'la ficha queda ligada a la cuenta');
select is((select rol::text || ':' || tenant_id::text from core.rol_usuario where user_id = tests.id('user-nuevo')), 'operario:' || tests.id('tenant-a'), 'la cuenta recibe su rol en su empresa');
select is((select sedes from core.rol_usuario where user_id = tests.id('user-nuevo')), array[tests.id('sede-a2')], 'y su sede');
-- Caducada y revocada.
select tests.actuar('admin_tenant', 'a', 'aal2');
insert into tests.res values ('inv2', api.crear_invitaciones(array[tests.id('tr-a3')], 1, 'operario'));
reset role;
select is((select count(*) from core.trabajador where id = tests.id('tr-a3') and user_id is not null), 1::bigint, 'tr-a3 ya tiene cuenta');
insert into core.trabajador (id, tenant_id, sede_id) values (tests.id('tr-a4'), tests.id('tenant-a'), tests.id('sede-a1')), (tests.id('tr-a5'), tests.id('tenant-a'), tests.id('sede-a1'));
select tests.actuar('admin_tenant', 'a', 'aal2');
insert into tests.res values ('inv3', api.crear_invitaciones(array[tests.id('tr-a4'), tests.id('tr-a5')], 3, 'supervisor'));
select is(api.revocar_invitacion((select id from api.invitaciones where trabajador_id = tests.id('tr-a5'))), true, 'el administrador revoca una invitación');
reset role;
update altas.invitacion set caduca_en = now() + interval '1 second', creada_en = now() - interval '1 day' where trabajador_id = tests.id('tr-a4');
update altas.invitacion set caduca_en = now() - interval '1 second', creada_en = now() - interval '1 day' where trabajador_id = tests.id('tr-a4');
select tests.servicio();
select is((api.invitacion_consultar((tests.inv('inv3', 'tr-a4') ->> 'codigo')) ->> 'motivo'), 'caducada', 'una invitación caducada no vale');
select is((api.invitacion_consultar((tests.inv('inv3', 'tr-a5') ->> 'codigo')) ->> 'motivo'), 'revocada', 'una invitación revocada no vale');
reset role;
insert into auth.users (id, email) values (tests.id('user-otro'), 'otro@prueba.invalid');
select tests.servicio();
select is((api.invitacion_canjear((tests.inv('inv3', 'tr-a5') ->> 'codigo'), tests.id('user-otro')) ->> 'ok'), 'false', 'no se canjea una revocada');
-- Limitador de intentos.
select is((select bool_or(api.altas_intento('1.2.3.4', 'invitacion', false)) from generate_series(1, 10)), false, 'diez fallos aún no bloquean');
select is(api.altas_intento('1.2.3.4', 'invitacion', null), true, 'después de diez fallos la consulta dice que el origen espere');
select is(api.altas_intento('1.2.3.4', 'invitacion', false), true, 'y un fallo más también');
select is(api.altas_intento('5.6.7.8', 'invitacion', false), false, 'otro origen no se ve afectado');
-- Recuperación.
select tests.actuar('admin_tenant', 'a', 'aal2');
select throws_ok($$select api.crear_recuperacion(tests.id('tr-a4'), 24)$$, '22023', null, 'sin cuenta no hay recuperación: se usa invitación');
insert into tests.res values ('rec', api.crear_recuperacion(tests.id('tr-a1'), 24));
select tests.servicio();
select is((api.recuperacion_consultar((select v ->> 'codigo' from tests.res where k = 'rec')) ->> 'valida'), 'true', 'el código de recuperación vale');
select is((api.recuperacion_reservar((select v ->> 'codigo' from tests.res where k = 'rec')) ->> 'user_id'), tests.id('user-operario-a')::text, 'reservar entrega la cuenta');
select is((api.recuperacion_reservar((select v ->> 'codigo' from tests.res where k = 'rec')) ->> 'motivo'), 'usada', 'solo se usa una vez');
select is(api.recuperacion_liberar((select v ->> 'codigo' from tests.res where k = 'rec')), true, 'si el cambio falla se libera');
select is((api.recuperacion_reservar((select v ->> 'codigo' from tests.res where k = 'rec')) ->> 'ok'), 'true', 'y se puede reintentar');
select tests.actuar('admin_tenant', 'b', 'aal2');
select throws_ok($$select api.crear_recuperacion(tests.id('tr-a1'), 24)$$, '42501', null, 'B no genera recuperaciones de A');
select is((select count(*) from api.recuperaciones), 0::bigint, 'B no ve recuperaciones de A');

-- ===========================================================================================
-- 4. Varios roles por cuenta
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a', 'aal2');
select is(api.dar_rol_adicional(tests.id('user-operario-a'), 'supervisor', array[tests.id('sede-a1')]), true, 'el administrador da un rol adicional');
select throws_ok($$select api.dar_rol_adicional(tests.id('user-operario-b'), 'supervisor', '{}')$$, '42501', null, 'no da roles a cuentas de otro cliente');
select throws_ok($$select api.dar_rol_adicional(tests.id('user-operario-a'), 'superadmin', '{}')$$, '22023', null, 'nadie da superadmin');
select tests.actuar('operario', 'a', 'aal1');
select is((api.mis_roles() -> 'posibles') @> '[{"rol": "supervisor"}, {"rol": "operario"}]'::jsonb, true, 'la cuenta lista sus dos roles');
select throws_ok($$select api.cambiar_rol('admin_tenant')$$, '42501', null, 'no se puede asumir un rol que no se tiene');
select is((api.cambiar_rol('supervisor') ->> 'rol'), 'supervisor', 'la cuenta cambia a supervisor');
reset role;
select is((select rol::text from core.rol_usuario where user_id = tests.id('user-operario-a')), 'supervisor', 'el rol activo se mueve en core.rol_usuario');
select tests.actuar('admin_tenant', 'a', 'aal2');
select throws_ok($$select api.quitar_rol_adicional(tests.id('user-operario-a'), 'supervisor')$$, '22023', null, 'no se quita el rol activo');
select is(api.quitar_rol_adicional(tests.id('user-operario-a'), 'operario'), true, 'sí se quita el inactivo');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.dar_rol_adicional(tests.id('user-operario-a'), 'dispatcher', '{}')$$, '42501', null, 'el supervisor no da roles');
reset role;
select is((select count(*) from altas.rol_posible where tenant_id = tests.id('tenant-a')), 6::bigint, 'el disparador mantiene los roles de las cuentas sembradas y nuevas');
select tests.actuar('operario', 'b', 'aal1');
select is((select count(*) from altas.rol_posible), 1::bigint, 'un operario ve solo sus roles posibles');

-- ===========================================================================================
-- 5. Escrituras del trabajador sin red
-- ===========================================================================================
reset role;
update core.rol_usuario set rol = 'operario' where user_id = tests.id('user-operario-a');
select tests.actuar('operario', 'a', 'aal1');
select is(jsonb_typeof(api.mis_saldos()), 'array', 'mis_saldos devuelve una lista');
insert into tests.res values ('ide1', api.solicitar_ausencia_idem(tests.id('clave-1'), tests.wr('tr-a1'), 'solicitada', 'vacaciones', current_date + 30, current_date + 31, null));
select is((select v ->> 'estado' from tests.res where k = 'ide1'), 'solicitada', 'la primera llamada crea la solicitud');
insert into tests.res values ('ide2', api.solicitar_ausencia_idem(tests.id('clave-1'), tests.wr('tr-a1'), 'solicitada', 'vacaciones', current_date + 30, current_date + 31, null));
select is((select v ->> 'repetida' from tests.res where k = 'ide2'), 'true', 'el reintento se marca repetido');
select is((select v ->> 'id' from tests.res where k = 'ide2'), (select v ->> 'id' from tests.res where k = 'ide1'), 'y devuelve la misma solicitud');
select is((select count(*) from api.ausencias where worker_ref = tests.wr('tr-a1')), 1::bigint, 'solo existe una solicitud');
select throws_ok($$select api.solicitar_ausencia_idem(null, tests.wr('tr-a1'), 'solicitada', 'vacaciones', current_date + 30, current_date + 31, null)$$, '22023', null, 'sin clave no hay escritura');
select throws_ok($$select api.solicitar_ausencia_idem(tests.id('clave-2'), tests.wr('tr-a2'), 'solicitada', 'vacaciones', current_date + 30, current_date + 31, null)$$, '42501', null, 'no se pide por otra persona');
select is((api.solicitar_ausencia_idem(tests.id('clave-3'), tests.wr('tr-a1'), 'solicitada', 'vacaciones', current_date - 3, current_date - 2, null)) ->> 'estado', 'rechazado',
  'una solicitud con fecha pasada (por llegar tarde) la rechaza el servidor y queda explicada');
select tests.actuar('operario', 'b', 'aal1');
select throws_ok($$select count(*) from altas.mutacion_cliente$$, '42501', null, 'nadie lee la tabla de mutaciones desde la API');
select * from finish();
rollback;
