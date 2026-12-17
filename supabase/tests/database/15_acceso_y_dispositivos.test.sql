-- Acceso escalonado y vinculación de dispositivo (20261228000100). Dos clientes (A y B), todo sintético.
-- Cubre: estructura y aislamiento, vinculación (primer acceso, pendiente, aprobación, límite, código de gestor,
-- rechazo, revocación), niveles de acceso aplicados por el hook y por l1.sesion(), suelo del administrador,
-- la llave del teléfono como segundo factor, autenticación escalonada de las operaciones sensibles y el
-- fichaje por QR y PIN desde un dispositivo no vinculado. Fixture propio (fixtures/acceso.sql).
begin;
select no_plan();
\ir fixtures/acceso.sql

create function tests.ev(p_worker uuid, p_tipo text, p_metodo text, p_g int, p_event uuid default gen_random_uuid(),
                         p_t timestamptz default now()) returns text language sql as $$
  select (tests.evento(p_worker, p_tipo, p_t, p_event)::jsonb || jsonb_build_object('declared_metodo', p_metodo, 'declared_g_level', p_g))::text $$;
-- Resultado de una llamada de servicio como jsonb, o el estado de error.
create function tests.vincular(p_user text, p_t text, p_sid text, p_clave text, p_regenerar boolean default false) returns jsonb language plpgsql as $$
begin
  perform tests.servicio();
  return api.acceso_vincular(tests.id('user-' || p_user || '-' || p_t), tests.id('sesion-' || p_sid), tests.spki(p_clave), 'Móvil ' || p_clave, 'Android · Chrome', p_regenerar);
end $$;

-- ===========================================================================================
-- 1. Estructura y permisos
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'acceso' and c.relkind = 'r'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de acceso lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'acceso' and c.relkind = 'r' and (not c.relrowsecurity or not exists (select 1 from pg_policy p where p.polrelid = c.oid))),
  0::bigint, 'toda tabla de acceso tiene RLS y al menos una política');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'authenticated', 'service_role']) r,
                  unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'acceso' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint, 'nadie de la API escribe en las tablas de acceso');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'authenticated', 'service_role']) r
            where n.nspname = 'acceso' and c.relname in ('vinculo_sesion', 'verificacion_sesion', 'llave_reto') and has_table_privilege(r, c.oid, 'select')), 0::bigint,
  'ni los vínculos de sesión ni los retos se leen desde la API');
select is((select count(*) from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'acceso' and c.relname = 'solicitud_dispositivo' and a.attname in ('clave_publica', 'huella', 'codigo_hash')
              and has_column_privilege('authenticated', c.oid, a.attnum, 'select')), 0::bigint, 'ni la clave, ni la huella, ni el resumen del código de una solicitud se leen');
select is((select count(*) from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'acceso' and c.relname = 'llave' and a.attname in ('credential_id', 'clave_publica', 'contador') and has_column_privilege('authenticated', c.oid, a.attnum, 'select')),
  0::bigint, 'ni la clave ni el identificador de la llave se leen');
select is((select count(*) from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'acceso' and c.relname = 'senal' and not a.attisdropped and a.attnum > 0
              and a.attname ~* '(ip|posicion|lat|lon|geo|punt|score|riesgo)'), 0::bigint,
  'D-ACC-7: la señal no guarda posición, dirección IP ni puntuación de la persona');
select is((select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'acceso' and c.relname = 'senal' and t.tgname in ('solo_insercion_fila', 'solo_insercion_vaciado')), 2::bigint, 'las señales son de solo inserción');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'acceso\_%' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute')
              or has_function_privilege('authenticated', p.oid, 'execute'))), 0::bigint, 'las funciones de servicio del acceso no las ejecuta ningún usuario');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'acceso\_%' and has_function_privilege('service_role', p.oid, 'execute')), 11::bigint, 'las ejecuta la función de borde (rol de servicio)');
select is((select array_agg(p.proname::text order by p.proname) @> array['mi_acceso', 'mis_dispositivos', 'aprobar_dispositivo', 'rechazar_dispositivo', 'revocar_dispositivo_persona',
              'acceso_config', 'guardar_acceso_ajustes', 'guardar_politica_acceso', 'borrar_politica_acceso', 'dispositivos_empresa', 'senales_dispositivo',
              'emitir_codigo_dispositivo', 'mis_llaves', 'revocar_llave_acceso', 'renombrar_dispositivo']
            from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'api' and has_function_privilege('authenticated', p.oid, 'execute')),
  true, 'la API de acceso la ejecutan los usuarios');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('nomina_cerrar', 'nomina_reabrir', 'nomina_finiquito_cerrar', 'nomina_registrar_envio', 'cerrar_periodo',
              'dar_rol_adicional', 'quitar_rol_adicional', 'act_visita_llegar', 'fichar') and not p.prosecdef and p.proname <> 'fichar'
              and p.prosrc like '%acceso.exigir_%'), 8::bigint, 'las funciones sensibles pasan por la puerta de reautenticación');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'acceso_base' and has_function_privilege('anon', p.oid, 'execute')), 0::bigint,
  'las funciones movidas no son de anon');
select is((select count(*) from core.modulo_catalogo where modulo ilike '%acceso%'), 0::bigint, 'la política de acceso es capacidad base: no hay módulo de pago');

-- ===========================================================================================
-- 2. Sin ajustes, la vinculación está apagada y nada cambia
-- ===========================================================================================
select tests.servicio();
select is((tests.vincular('operario', 'a', 's-op1', 'op1-movil1')) ->> 'estado', 'apagada', 'sin ajustes del cliente no se registra ningún dispositivo');
reset role;
select is((select count(*) from dispositivos.dispositivo), 0::bigint, 'y no hay dispositivos');
select tests.entrar('operario', 'a', 's-op1');
select is((api.mi_perfil()) ->> 'rol', 'operario', 'el operario trabaja sin vincular nada');
select is((api.mi_acceso()) ->> 'estado', 'listo', 'su acceso está listo');
select is((api.mi_acceso()) ->> 'modo', 'apagada', 'con la vinculación apagada');
select is((api.mi_acceso()) ->> 'nivel_exigido', '1', 'y el nivel de un operario por defecto es 1');
select tests.entrar('admin_tenant', 'a', 's-ad1');
select is((api.mi_acceso()) ->> 'nivel_exigido', '2', 'el administrador lleva el suelo de nivel 2');
select is((api.mi_acceso()) -> 'nivel_actual', '1'::jsonb, 'sin segundo factor alcanza el 1');

-- ===========================================================================================
-- 3. El administrador configura: segundo factor reciente, límites y precondiciones
-- ===========================================================================================
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 3600);
select is((tests.intento($$select api.guardar_acceso_ajustes('{"vinculacion": "avisar"}')$$)) like 'KA001:%', true, 'cambiar la política pide un segundo factor reciente (hace una hora no vale)');
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 30);
select is((api.guardar_acceso_ajustes('{"vinculacion": "avisar", "limite_supervisor": 3}') -> 'ajustes' ->> 'vinculacion'), 'avisar', 'con el segundo factor de hace 30 s, sí');
select throws_ok($$select api.guardar_acceso_ajustes('{"inventado": 1}')$$, '22023', null, 'un ajuste desconocido se rechaza');
select throws_ok($$select api.guardar_acceso_ajustes('{"limite_operario": 0}')$$, '23514', null, 'el límite de dispositivos tiene mínimo 1');
select throws_ok($$select api.guardar_acceso_ajustes('{"reauth_minutos": 60}')$$, '23514', null, 'la ventana de reautenticación tiene tope: el suelo de Kanten');
select throws_ok($$select api.guardar_acceso_ajustes('{"vinculacion": "exigir"}')$$, '22023', null, 'no se puede exigir la vinculación desde una sesión sin dispositivo: el administrador no se deja fuera');
select tests.entrar('supervisor', 'a', 's-su1', 'aal2', 30);
select throws_ok($$select api.acceso_config()$$, '42501', null, 'el supervisor no ve ni cambia la política');
select tests.entrar('operario', 'a', 's-op1');
select throws_ok($$select api.guardar_politica_acceso('operario', 3)$$, '42501', null, 'el operario no cambia la política');
select tests.entrar('admin_tenant', 'b', 's-adb', 'aal2', 30);
select is((api.acceso_config() -> 'ajustes' ->> 'vinculacion'), 'apagada', 'el cliente B sigue sin ajustes: los de A no le llegan');
select is((select count(*) from acceso.ajustes), 0::bigint, 'y por RLS no ve la fila de A');

-- ===========================================================================================
-- 4. Vinculación en modo «avisar»: primer acceso, pendiente, aprobación y límite
-- ===========================================================================================
select is((tests.vincular('operario', 'a', 's-op1', 'op1-movil1')) ->> 'estado', 'vinculada', 'el primer dispositivo de una cuenta se vincula solo');
select is((tests.vincular('operario', 'a', 's-op1', 'op1-movil1')) ->> 'estado', 'vinculada', 'presentarlo otra vez vuelve a vincular la sesión');
reset role;
select is((select count(*) from dispositivos.dispositivo where usuario_id = tests.id('user-operario-a') and estado = 'activo'), 1::bigint, 'hay un dispositivo activo');
select is((select tipo from dispositivos.dispositivo where usuario_id = tests.id('user-operario-a')), 'movil_personal', 'de tipo móvil personal');
select is((select nombre from dispositivos.dispositivo where usuario_id = tests.id('user-operario-a')), 'Móvil op1-movil1', 'con su nombre legible');
select is((select tipo || ':' || (detalle ->> 'via') from acceso.senal where usuario_id = tests.id('user-operario-a') order by id limit 1), 'alta:primer_acceso', 'queda la señal de alta');
select is((select count(*) from acceso.senal where libro_seq is null), 0::bigint, 'toda señal está anclada en el libro');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'acceso.alta' and objeto = 'acceso.senal'), 1::bigint, 'y el libro inalterable la tiene');
select is((tests.vincular('operario', 'a', 's-op2', 'op1-movil2')) ->> 'estado', 'pendiente', 'una clave nueva en una cuenta con dispositivo queda pendiente');
reset role;
create temp table sol1 as select (tests.vincular('operario', 'a', 's-op2', 'op1-movil2', true)) as r;
grant select on sol1 to public;
select matches((select r ->> 'codigo' from sol1), '^[0-9A-HJKMNP-TV-Z]{6}$', 'la solicitud trae un código corto de seis caracteres (se regenera si se pide)');
reset role;
select is((select count(*) from acceso.solicitud_dispositivo where estado = 'pendiente'), 1::bigint, 'y solo hay una solicitud pendiente');
select is((select tipo from acceso.senal where usuario_id = tests.id('user-operario-a') order by id desc limit 1), 'solicitud', 'con su señal');
-- En modo avisar no se bloquea nada
select tests.entrar('operario', 'a', 's-op2');
select is((api.mi_perfil()) ->> 'rol', 'operario', 'en modo avisar el dispositivo pendiente sigue trabajando');
select is((api.mi_acceso() -> 'solicitud' ->> 'nombre'), 'Móvil op1-movil2', 'y ve su solicitud pendiente');
-- Aprobar desde el dispositivo anterior
select tests.entrar('operario', 'a', 's-op1');
select throws_ok(format('select api.aprobar_dispositivo(%L)', (select r ->> 'solicitud_id' from sol1)), '42501', null, 'una sesión sin dispositivo vinculado no aprueba: la sesión s-op1 se vinculó a otro cliente de prueba');
