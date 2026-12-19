-- Información sobre el uso de los datos y ejercicio de derechos (20270125000100). Cubre estructura (tenant_id, RLS, solo lectura, solo
-- inserción, permisos), la confirmación de lectura por versión (idempotente, sin consentimiento, por canal), la solicitud de un derecho
-- que llega a la empresa responsable con su plazo, el rastro en el registro de auditoría, la resolución con nota, la prórroga dentro del
-- primer mes, los topes contra el abuso, quién ve qué (la persona lo suyo, el administrador con segundo factor lo de su empresa) y el
-- aislamiento entre dos clientes. Todo sintético.
begin;
select no_plan();
\ir fixtures/pausas.sql

create function tests.guardar_v(p_n text, p_v text) returns void language sql as $$ insert into tests.k (n, v) values (p_n, p_v) on conflict (n) do update set v = excluded.v $$;

-- ===========================================================================================
-- 1. Estructura
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'privacidad' and c.relkind = 'r'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de privacidad lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'privacidad' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'toda tabla de privacidad tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'privacidad' and c.relkind = 'r' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  0::bigint, 'toda tabla de privacidad tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'privacidad' and p.polcmd <> 'r'), 0::bigint, 'las políticas de privacidad son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'privacidad' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint,
  'nadie de la API escribe en las tablas de privacidad');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'service_role']) r
            where n.nspname = 'privacidad' and c.relkind = 'r' and has_table_privilege(r, c.oid, 'select')), 0::bigint,
  'anon y service_role no leen nada de privacidad');
select is((select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'privacidad' and t.tgname = 'solo_insercion_fila'), 3::bigint, 'las tres tablas de privacidad son de solo inserción');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'authenticated']) r
            where n.nspname = 'privacidad' and has_function_privilege(r, p.oid, 'execute')), 0::bigint,
  'ninguna función interna de privacidad la ejecuta la API');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'public']) r
            where n.nspname = 'api' and p.proname like 'privacidad\_%' and has_function_privilege(r, p.oid, 'execute')), 0::bigint,
  'anon y public no ejecutan ninguna función de api de privacidad');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'privacidad\_%' and has_function_privilege('authenticated', p.oid, 'execute')), 7::bigint,
  'authenticated ejecuta las siete funciones de api de privacidad');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'privacidad\_%' and not p.prosecdef), 0::bigint, 'todas son SECURITY DEFINER');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'privacidad\_%' and not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')),
  0::bigint, 'todas fijan el search_path');
-- Ninguna función de privacidad pide ni guarda un consentimiento: la información es una lectura, no una base jurídica.
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'privacidad') and (p.proname like 'privacidad\_%' or n.nspname = 'privacidad') and p.proname ~* 'consent'), 0::bigint,
  'ninguna función de privacidad habla de consentimiento');
select is((select count(*) from information_schema.columns where table_schema = 'privacidad' and column_name ~* 'consent'), 0::bigint,
  'ninguna tabla de privacidad guarda un consentimiento');

-- ===========================================================================================
-- 2. Confirmación de lectura
-- ===========================================================================================
select tests.actuar('operario', 'a', 'aal1');
select is((api.privacidad_lectura('v1')) ->> 'leida', 'false', 'antes de confirmar, la persona no ha leído la versión');
select is((api.privacidad_confirmar_lectura('v1', 'pwa')) ->> 'leida', 'true', 'confirmar la lectura la registra');
select is((api.privacidad_lectura('v1')) ->> 'leida', 'true', 'y luego consta como leída');
select is((api.privacidad_lectura('v2')) ->> 'leida', 'false', 'otra versión del texto vuelve a pedirla');
select lives_ok($$select api.privacidad_confirmar_lectura('v1', 'app')$$, 'confirmar dos veces no falla');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from privacidad.lectura_informacion), 1::bigint, 'y no duplica la fila');
select is((select canal from privacidad.lectura_informacion), 'pwa', 'la fila conserva el canal de la primera lectura');
select tests.actuar('operario', 'a', 'aal1');
select throws_ok($$select api.privacidad_confirmar_lectura('', 'app')$$, '22023', null, 'una versión vacía no vale');
select throws_ok($$select api.privacidad_confirmar_lectura('v3', 'telegrama')$$, '22023', null, 'un canal que no existe no vale');
select is(tests.intento($$update privacidad.lectura_informacion set canal = 'app'$$), '42501: permission denied for table lectura_informacion',
  'la persona no edita lo registrado (no tiene permiso de escritura)');
select tests.anonimo();
select is(tests.intento($$select api.privacidad_lectura('v1')$$) ~ '^42501', true, 'sin sesión no se consulta la lectura');
select is(tests.intento($$select api.privacidad_confirmar_lectura('v1', 'app')$$) ~ '^42501', true, 'ni se confirma');

-- La lectura de una persona de otra empresa no se ve ni se mezcla.
select tests.actuar('operario', 'b', 'aal1');
select is((api.privacidad_lectura('v1')) ->> 'leida', 'false', 'el operario de otra empresa no hereda la lectura');
select lives_ok($$select api.privacidad_confirmar_lectura('v1', 'app')$$, 'el operario de B confirma la suya');
select is((select count(*) from privacidad.lectura_informacion), 1::bigint, 've solo su propia fila');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from privacidad.lectura_informacion), 1::bigint, 'el administrador de A solo ve las de A');
select tests.actuar('operario', 'a', 'aal1');
select is((select count(*) from privacidad.lectura_informacion), 1::bigint, 'el operario de A ve solo las suyas');
select tests.actuar('supervisor', 'a');
select is((select count(*) from privacidad.lectura_informacion), 0::bigint, 'el supervisor no ve la lectura de otras personas');

-- ===========================================================================================
-- 3. Solicitud de un derecho
-- ===========================================================================================
select tests.actuar('operario', 'a', 'aal1');
select tests.guardar_v('sol1', (api.privacidad_solicitar('acceso', 'Quiero una copia de mis fichajes de este año.')) ->> 'id');
select is((select count(*) from privacidad.solicitud), 1::bigint, 'la solicitud queda registrada');
select is((select estado from privacidad.solicitud_estado), 'recibida', 'y empieza en recibida');
select is((select worker_ref from privacidad.solicitud), (select worker_ref from core.trabajador where id = tests.id('tr-a1')),
  'con el seudónimo de la persona, no su nombre');
select is((select x.vence_en = x.recibida_en + interval '1 month' from jsonb_to_record((api.privacidad_mis_solicitudes()) -> 0) as x(vence_en timestamptz, recibida_en timestamptz)), true,
  'el plazo es de un mes y lo calcula el servidor');
select throws_ok($$select api.privacidad_solicitar('venganza', null)$$, '22023', null, 'un derecho que no existe no vale');
select is(tests.intento($$select api.privacidad_solicitar('acceso', repeat('x', 2001))$$) ~ '^22023', true, 'un detalle de más de 2000 caracteres no vale');
select is((api.privacidad_solicitar('portabilidad', '   ')) ->> 'estado', 'recibida', 'el detalle vacío se admite');
select is((select detalle from privacidad.solicitud where derecho = 'portabilidad'), null, 'y se guarda como nulo');
select is((select count(*) from jsonb_array_elements(api.privacidad_mis_solicitudes())), 2::bigint, 'la persona ve sus dos solicitudes');
select is((api.privacidad_mis_solicitudes()) -> 0 ->> 'estado', 'recibida', 'con su estado');
-- Rastro en el registro de auditoría de la empresa.
reset role;
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'privacidad.solicitud_recibida'), 2::bigint,
  'cada recepción queda en el registro de auditoría de la empresa');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion like 'privacidad.%'), 0::bigint,
  'y no en el de otra empresa');

-- ===========================================================================================
-- 4. Quién ve las solicitudes
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from jsonb_array_elements(api.privacidad_solicitudes())), 2::bigint, 'el administrador con segundo factor ve las de su empresa');
select is((api.privacidad_solicitudes()) -> 0 ->> 'con_ficha', 'true', 'y sabe si la persona tiene ficha');
select is((select count(*) from privacidad.solicitud), 2::bigint, 'también por consulta directa, con RLS');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.privacidad_solicitudes()$$, '42501', null, 'sin segundo factor el administrador no las ve');
select is((select count(*) from privacidad.solicitud), 0::bigint, 'ni por consulta directa');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.privacidad_solicitudes()$$, '42501', null, 'el supervisor no las ve');
select is((select count(*) from privacidad.solicitud), 0::bigint, 'ni por consulta directa');
select tests.actuar('dispatcher', 'a');
select throws_ok($$select api.privacidad_solicitudes()$$, '42501', null, 'el dispatcher tampoco');
select tests.actuar('operario', 'a', 'aal1');
select throws_ok($$select api.privacidad_solicitudes()$$, '42501', null, 'ni el operario');
select throws_ok($$select api.privacidad_resolver(tests.v('sol1')::uuid, 'resuelta', 'Hecho, te lo enviamos.')$$, '42501', null, 'el operario no resuelve nada');
select tests.actuar('operario', 'b', 'aal1');
select is((select count(*) from privacidad.solicitud), 0::bigint, 'el operario de otra empresa no ve las solicitudes de A');
select is((api.privacidad_mis_solicitudes()), '[]'::jsonb, 'y sus propias solicitudes están vacías');
select tests.actuar('admin_tenant', 'b');
select is((api.privacidad_solicitudes()), '[]'::jsonb, 'el administrador de B no ve las de A');
select throws_ok($$select api.privacidad_resolver(tests.v('sol1')::uuid, 'resuelta', 'Intento cruzado entre empresas.')$$, '22023', null,
  'el administrador de B no puede resolver una solicitud de A (no la encuentra)');

-- ===========================================================================================
-- 5. Resolver, prorrogar y denegar
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.privacidad_resolver(tests.v('sol1')::uuid, 'resuelta', null)$$, '22023', null, 'resolver exige explicar la decisión');
select throws_ok($$select api.privacidad_resolver(tests.v('sol1')::uuid, 'resuelta', 'ok')$$, '22023', null, 'una nota de dos letras no vale');
select throws_ok($$select api.privacidad_resolver(tests.v('sol1')::uuid, 'inventado', 'Una nota suficiente.')$$, '22023', null, 'un estado que no existe no vale');
select is((api.privacidad_resolver(tests.v('sol1')::uuid, 'en_tramite', null)) ->> 'estado', 'en_tramite', 'pasar a en trámite no exige nota');
select is((api.privacidad_resolver(tests.v('sol1')::uuid, 'prorrogada', 'La solicitud es compleja: reunimos los registros de tres sedes.')) ->> 'estado', 'prorrogada',
  'la prórroga se avisa con su motivo');
select is((select x.vence_en = x.recibida_en + interval '3 months' from jsonb_to_record(
    (select e from jsonb_array_elements(api.privacidad_solicitudes()) e where e ->> 'id' = tests.v('sol1'))) as x(vence_en timestamptz, recibida_en timestamptz)), true,
  'y el plazo pasa a tres meses');
select throws_ok($$select api.privacidad_resolver(tests.v('sol1')::uuid, 'prorrogada', 'Otra prórroga distinta.')$$, '22023', null, 'solo se prorroga una vez');
select is((api.privacidad_resolver(tests.v('sol1')::uuid, 'resuelta', 'Te hemos enviado la copia por el canal de la empresa.')) ->> 'estado', 'resuelta', 'se resuelve con nota');
select throws_ok($$select api.privacidad_resolver(tests.v('sol1')::uuid, 'denegada', 'Cambio de idea posterior.')$$, '22023', null, 'una solicitud cerrada no se reabre');
reset role;
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion in ('privacidad.solicitud_en_tramite', 'privacidad.solicitud_prorrogada', 'privacidad.solicitud_resuelta')),
  3::bigint, 'cada decisión queda en el registro de auditoría');
select tests.actuar('operario', 'a', 'aal1');
select tests.actuar('operario', 'a', 'aal1');
select is((select e ->> 'nota' from jsonb_array_elements(api.privacidad_mis_solicitudes()) e where e ->> 'id' = tests.v('sol1')),
  'Te hemos enviado la copia por el canal de la empresa.', 'la persona lee la respuesta de la empresa');
select is((select e ->> 'estado' from jsonb_array_elements(api.privacidad_mis_solicitudes()) e where e ->> 'id' = tests.v('sol1')), 'resuelta', 'y el estado final');
select is(tests.intento($$delete from privacidad.solicitud_estado$$), '42501: permission denied for table solicitud_estado', 'nadie borra estados');
reset role;
select throws_ok($$update privacidad.solicitud_estado set nota = 'cambiada'$$, '42501', null, 'ni el propietario edita un estado (disparador de solo inserción)');
select throws_ok($$delete from privacidad.solicitud$$, '42501', null, 'ni borra una solicitud');

-- Denegar exige motivo.
select tests.actuar('admin_tenant', 'a');
select tests.guardar_v('sol2', (select e ->> 'id' from jsonb_array_elements(api.privacidad_solicitudes()) e where e ->> 'derecho' = 'portabilidad'));
select throws_ok($$select api.privacidad_resolver(tests.v('sol2')::uuid, 'denegada', null)$$, '22023', null, 'denegar sin motivo no vale');
select is((api.privacidad_resolver(tests.v('sol2')::uuid, 'denegada', 'No podemos atenderla: faltan datos para identificarte. Puedes reclamar ante la autoridad de control.')) ->> 'estado',
  'denegada', 'denegar con motivo funciona');

-- Resumen para la empresa.
select is((api.privacidad_resumen('v1')) ->> 'solicitudes_abiertas', '0', 'sin solicitudes abiertas');
select is((api.privacidad_resumen('v1')) ->> 'han_leido', '1', 'una persona de A ha leído la versión v1');
select is((api.privacidad_resumen('v1')) ->> 'personas_con_cuenta', '2', 'de las dos con cuenta');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.privacidad_resumen('v1')$$, '42501', null, 'el resumen es del administrador');

-- ===========================================================================================
-- 6. Topes contra el abuso
-- ===========================================================================================
select tests.actuar_operario2();
select lives_ok($$select api.privacidad_solicitar('acceso', 'uno')$$, 'primera');
select lives_ok($$select api.privacidad_solicitar('acceso', 'dos')$$, 'segunda');
select lives_ok($$select api.privacidad_solicitar('acceso', 'tres')$$, 'tercera');
select lives_ok($$select api.privacidad_solicitar('acceso', 'cuatro')$$, 'cuarta');
select lives_ok($$select api.privacidad_solicitar('acceso', 'cinco')$$, 'quinta');
select throws_ok($$select api.privacidad_solicitar('acceso', 'seis')$$, '54000', null, 'la sexta en 24 horas se rechaza');

select * from finish();
rollback;
