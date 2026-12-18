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
              and a.attname ~* '^(ip|ip_.*|.*_ip|posicion.*|lat.*|lon.*|geo.*|punt.*|score|riesgo.*)$'), 0::bigint,
  'D-ACC-7: la señal no guarda posición, dirección IP ni puntuación de la persona');
select is((select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'acceso' and c.relname = 'senal' and t.tgname in ('solo_insercion_fila', 'solo_insercion_vaciado')), 2::bigint, 'las señales son de solo inserción');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('acceso_vincular', 'acceso_canjear_codigo', 'acceso_llave_contexto', 'acceso_llave_reto_consumir',
              'acceso_llave_guardar', 'acceso_llave_credencial', 'acceso_llave_verificada')
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute')
                   or has_function_privilege('authenticated', p.oid, 'execute'))), 0::bigint, 'las funciones de servicio del acceso no las ejecuta ningún usuario');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('acceso_vincular', 'acceso_canjear_codigo', 'acceso_llave_contexto', 'acceso_llave_reto_consumir',
              'acceso_llave_guardar', 'acceso_llave_credencial', 'acceso_llave_verificada') and has_function_privilege('service_role', p.oid, 'execute')), 7::bigint,
  'las ejecuta la función de borde (rol de servicio)');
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
select throws_ok($$select api.guardar_acceso_ajustes('{"reauth_minutos": 60}')$$, '23514', null, 'la ventana de reautenticación tiene tope: el suelo de OpskrOn');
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
reset role;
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
select tests.entrar('operario', 'a', 's-op9');
select throws_ok(format('select api.aprobar_dispositivo(%L)', (select r ->> 'solicitud_id' from sol1)), '42501', null, 'una sesión sin dispositivo vinculado no aprueba');
select tests.entrar('operario', 'a', 's-op1');
select is((api.aprobar_dispositivo((select r ->> 'solicitud_id' from sol1)::uuid, 'ZZZZZZ')) ->> 'estado', 'codigo_incorrecto', 'un código equivocado no aprueba');
select is((api.aprobar_dispositivo((select r ->> 'solicitud_id' from sol1)::uuid, (select r ->> 'codigo' from sol1))) ->> 'estado', 'aprobada', 'el código correcto, sí');
reset role;
select is((select estado from dispositivos.dispositivo where nombre = 'Móvil op1-movil1'), 'revocado', 'el límite de un dispositivo revoca el más antiguo');
select is((select motivo_revocacion || ':' || modo_revocacion from dispositivos.dispositivo where nombre = 'Móvil op1-movil1'), 'sustitucion:revocar', 'por sustitución, sin borrar los datos del teléfono');
select is((select estado from dispositivos.dispositivo where nombre = 'Móvil op1-movil2'), 'activo', 'y el nuevo queda activo');
select is((select count(*) from dispositivos.dispositivo where usuario_id = tests.id('user-operario-a') and estado = 'activo'), 1::bigint, 'solo uno activo');
select is((select via || ':' || con_codigo::text from acceso.solicitud_dispositivo where id = (select (r ->> 'solicitud_id')::uuid from sol1)), 'dispositivo_anterior:true', 'aprobada por el dispositivo anterior, con código');
select is((select (detalle ->> 'cambio')::boolean from acceso.senal where tipo = 'aprobacion' and usuario_id = tests.id('user-operario-a')), true, 'la señal es de cambio de dispositivo');
select is((select count(*) from acceso.senal where tipo = 'sustitucion' and usuario_id = tests.id('user-operario-a')), 1::bigint, 'y la sustitución del antiguo también');
select is((select count(*) from acceso.senal where libro_seq is null), 0::bigint, 'todas ancladas en el libro');
select is((ledger.verificar_auditoria(tests.id('tenant-a')) ->> 'ok'), 'true', 'la cadena de auditoría del cliente verifica');

-- ===========================================================================================
-- 5. Fichaje por QR y por PIN desde un dispositivo no vinculado (modo avisar: las sesiones trabajan)
-- ===========================================================================================
create function tests.evx(p_worker uuid, p_tipo text, p_metodo text, p_g int, p_event uuid) returns text language sql as $$
  select (tests.evento(p_worker, p_tipo, now(), p_event, 1, gen_random_uuid())::jsonb || jsonb_build_object('declared_metodo', p_metodo, 'declared_g_level', p_g))::text $$;
create function tests.canje_qr(p_sesion_sup text) returns text language plpgsql as $$
declare v_tok text; v_c jsonb;
begin
  perform tests.entrar('supervisor', 'a', p_sesion_sup);
  v_tok := (api.emitir_qr(tests.id('sede-a1'))) ->> 'token';
  perform tests.entrar('operario2', 'a', 's-o2-nv');
  v_c := api.canjear_qr(v_tok);
  return v_c ->> 'canje_id';
end $$;
reset role;
select tests.entrar('operario2', 'a', 's-o2-nv');
select is((api.mi_acceso()) -> 'factores' ->> 'dispositivo', 'false', 'el operario 2 trabaja desde una sesión sin dispositivo vinculado');
create temp table c1 as select tests.canje_qr('s-su1') as id;
reset role;
grant select on c1 to public;
select tests.entrar('operario2', 'a', 's-o2-nv');
select is((api.fichar(tests.evx(tests.wr('tr-a2'), 'entrada', 'qr_dinamico', 2, tests.id('e-qr1')), null, jsonb_build_object('qr_canje', (select id from c1)))) ->> 'estado', 'creado',
  'el fichaje por QR desde un dispositivo no vinculado no se bloquea');
reset role;
select is((select g_verificado from fich.verificacion where event_id = tests.id('e-qr1')), 1::smallint, 'pero el grado verificado baja de 2 a 1');
select is((select 'dispositivo_no_vinculado' = any (avisos) from fich.verificacion where event_id = tests.id('e-qr1')), true, 'y queda marcado');
select is((select count(*) from acceso.senal where tipo = 'fichaje_sin_vincular'), 1::bigint, 'con su señal anclada en el libro');
select is((select (detalle ->> 'g_verificado') || ':' || (detalle ->> 'metodo') from acceso.senal where tipo = 'fichaje_sin_vincular'), '1:qr_dinamico', 'que no guarda posición ni dirección');
select is((tests.vincular('operario2', 'a', 's-o2-v', 'o2-movil1')) ->> 'estado', 'vinculada', 'el operario 2 vincula su móvil');
reset role;
create temp table c2 as select tests.canje_qr('s-su1') as id;
reset role;
grant select on c2 to public;
select tests.entrar('operario2', 'a', 's-o2-v');
select is((api.fichar(tests.evx(tests.wr('tr-a2'), 'entrada', 'qr_dinamico', 2, tests.id('e-qr2')), null, jsonb_build_object('qr_canje', (select id from c2)))) ->> 'estado', 'creado', 'desde su móvil vinculado ficha');
reset role;
select is((select g_verificado from fich.verificacion where event_id = tests.id('e-qr2')), 2::smallint, 'con el grado completo');
select is((select cardinality(avisos) from fich.verificacion where event_id = tests.id('e-qr2')), 0, 'y sin marca');
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 30);
select is((api.guardar_acceso_ajustes('{"qr_no_vinculado": "permitir"}') -> 'ajustes' ->> 'qr_no_vinculado'), 'permitir', 'el cliente elige permitir');
reset role;
create temp table c3 as select tests.canje_qr('s-su1') as id;
reset role;
grant select on c3 to public;
select tests.entrar('operario2', 'a', 's-o2-nv');
select is((api.fichar(tests.evx(tests.wr('tr-a2'), 'entrada', 'qr_dinamico', 2, tests.id('e-qr3')), null, jsonb_build_object('qr_canje', (select id from c3)))) ->> 'estado', 'creado', 'con permitir entra');
reset role;
select is((select g_verificado from fich.verificacion where event_id = tests.id('e-qr3')), 2::smallint, 'con el grado completo');
select is((select count(*) from acceso.senal where tipo = 'fichaje_sin_vincular'), 1::bigint, 'sin señal nueva');
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 30);
select is((api.guardar_acceso_ajustes('{"qr_no_vinculado": "rechazar"}') -> 'ajustes' ->> 'qr_no_vinculado'), 'rechazar', 'el cliente elige rechazar');
reset role;
create temp table c4 as select tests.canje_qr('s-su1') as id;
reset role;
grant select on c4 to public;
select tests.entrar('operario2', 'a', 's-o2-nv');
select is((api.fichar(tests.evx(tests.wr('tr-a2'), 'entrada', 'qr_dinamico', 2, tests.id('e-qr4')), null, jsonb_build_object('qr_canje', (select id from c4)))) ->> 'motivo', 'dispositivo_no_vinculado', 'con rechazar no entra');
reset role;
select is((select count(*) from ledger.evento_clave where event_id = tests.id('e-qr4')), 0::bigint, 'y no llega al libro de eventos');
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 30);
select lives_ok($$select api.guardar_acceso_ajustes('{"qr_no_vinculado": "marcar"}')$$, 'el cliente vuelve a marcar');
select tests.entrar('supervisor', 'a', 's-su-nv');
select is((api.fijar_pin(tests.wr('tr-a1'), '4821')) ->> 'estado', 'guardado', 'el supervisor pone el PIN');
select is((api.fichar(tests.evx(tests.wr('tr-a1'), 'entrada', 'pin_kiosco', 1, tests.id('e-pin1')), null, '{"pin": "4821"}')) ->> 'estado', 'creado', 'el PIN desde un quiosco no vinculado ficha');
reset role;
select is((select g_verificado from fich.verificacion where event_id = tests.id('e-pin1')), 1::smallint, 'el grado del PIN no baja de 1');
select is((select 'dispositivo_no_vinculado' = any (avisos) from fich.verificacion where event_id = tests.id('e-pin1')), true, 'pero queda marcado');

-- ===========================================================================================
-- 6. Se exige la vinculación: nada sin dispositivo aprobado, y revocar corta la sesión
-- ===========================================================================================
select is((tests.vincular('admin_tenant', 'a', 's-ad1', 'ad1-movil1')) ->> 'estado', 'vinculada', 'el administrador vincula primero su dispositivo');
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 30);
select is((api.guardar_acceso_ajustes('{"vinculacion": "exigir"}') -> 'ajustes' ->> 'vinculacion'), 'exigir', 'y ya puede exigir la vinculación');
select tests.entrar('operario', 'a', 's-op1');
select throws_ok($$select api.mi_perfil()$$, '42501', null, 'una sesión de un dispositivo revocado no obtiene rol: ninguna función le responde');
select is((select count(*) from api.sedes), 0::bigint, 'ni ve datos por la RLS');
select is((api.mi_acceso()) ->> 'estado', 'dispositivo', 'su pantalla de acceso sabe qué falta');
select is((api.mi_acceso()) -> 'factores' ->> 'dispositivo', 'false', 'sin dispositivo vinculado');
select is((tests.vincular('operario', 'a', 's-op1', 'op1-movil1')) ->> 'estado', 'revocado', 'el dispositivo revocado no se puede volver a presentar');
reset role;
select is((select count(*) from acceso.senal where tipo = 'intento_revocado' and usuario_id = tests.id('user-operario-a')), 1::bigint, 'y deja señal');
select is((tests.vincular('operario', 'a', 's-op2', 'op1-movil2')) ->> 'estado', 'vinculada', 'el dispositivo aprobado vincula su sesión');
select tests.entrar('operario', 'a', 's-op2');
select is((api.mi_perfil()) ->> 'rol', 'operario', 'y entra sin segundo factor: el operario está en nivel 1');
select is((api.mi_acceso()) ->> 'nivel_actual', '1', 'con nivel 1');
select is((select count(*) from jsonb_array_elements(api.mis_dispositivos() -> 'dispositivos') d where (d ->> 'actual')::boolean and d ->> 'nombre' = 'Móvil op1-movil2'), 1::bigint, 'su lista marca el dispositivo actual');
select is((tests.vincular('operario', 'a', 's-op3', 'op1-movil3')) ->> 'estado', 'pendiente', 'un tercer dispositivo queda pendiente');
select tests.entrar('operario', 'a', 's-op3');
select throws_ok($$select api.mis_dispositivos()$$, '42501', null, 'y mientras tanto no obtiene nada');
select is((api.mi_acceso() -> 'solicitud' ->> 'nombre'), 'Móvil op1-movil3', 'solo ve su propia solicitud');
reset role;
create temp table dv as select id from dispositivos.dispositivo where nombre = 'Móvil op1-movil2';
grant select on dv to public;
select tests.entrar('operario', 'a', 's-op2');
create temp table tok as select current_setting('request.jwt.claims') as c;
grant select on tok to public;
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 30);
select is((api.revocar_dispositivo_persona((select id from dv), 'perdida', true)), true, 'el administrador revoca el dispositivo del operario');
reset role;
do $$ begin perform set_config('request.jwt.claims', (select c from tok), true); end $$;
set local role authenticated;
select is((tests.intento($$select api.mi_perfil()$$)) like 'KA002:%', true, 'con el mismo token, la siguiente llamada ya falla: la revocación corta la sesión al instante');
reset role;
select is((select modo_revocacion from dispositivos.dispositivo where nombre = 'Móvil op1-movil2'), 'revocar_y_borrar', 'con orden de borrar los datos de la app');
select is((select (detalle ->> 'por_gestor')::boolean from acceso.senal where tipo = 'revocacion' order by id desc limit 1), true, 'la señal dice que lo hizo un gestor');

-- ===========================================================================================
-- 7. Límite de tres para el supervisor, aprobación sin código y rechazo
-- ===========================================================================================
select is((tests.vincular('supervisor', 'a', 's-su1', 'su-k1')) ->> 'estado', 'vinculada', 'el primer móvil del supervisor se vincula solo');
select is((tests.vincular('supervisor', 'a', 's-su2', 'su-k2')) ->> 'estado', 'pendiente', 'el segundo queda pendiente');
reset role;
create temp table su_s as select id from acceso.solicitud_dispositivo where usuario_id = tests.id('user-supervisor-a') and estado = 'pendiente';
grant select on su_s to public;
select tests.entrar('supervisor', 'a', 's-su1');
select is((api.aprobar_dispositivo((select id from su_s))) ->> 'estado', 'aprobada', 'el dispositivo anterior aprueba confirmando en pantalla, sin código');
reset role;
select is((select con_codigo from acceso.solicitud_dispositivo where id = (select id from su_s)), false, 'y queda anotado que fue sin código');
select is((select count(*) from dispositivos.dispositivo where usuario_id = tests.id('user-supervisor-a') and estado = 'activo'), 2::bigint, 'dos activos: el límite del supervisor es tres');
select is((tests.vincular('supervisor', 'a', 's-su3', 'su-k3')) ->> 'estado', 'pendiente', 'tercer móvil pendiente');
reset role;
create temp table su_s3 as select id from acceso.solicitud_dispositivo where usuario_id = tests.id('user-supervisor-a') and estado = 'pendiente';
grant select on su_s3 to public;
select tests.entrar('supervisor', 'a', 's-su1');
select is((api.aprobar_dispositivo((select id from su_s3))) ->> 'estado', 'aprobada', 'aprobado');
select is((tests.vincular('supervisor', 'a', 's-su4', 'su-k4')) ->> 'estado', 'pendiente', 'cuarto móvil pendiente');
reset role;
create temp table su_s4 as select id from acceso.solicitud_dispositivo where usuario_id = tests.id('user-supervisor-a') and estado = 'pendiente';
grant select on su_s4 to public;
select tests.entrar('supervisor', 'a', 's-su1');
select is((api.aprobar_dispositivo((select id from su_s4))) ->> 'estado', 'aprobada', 'aprobado el cuarto');
reset role;
select is((select count(*) from dispositivos.dispositivo where usuario_id = tests.id('user-supervisor-a') and estado = 'activo'), 3::bigint, 'con el cuarto sigue habiendo tres activos');
select is((select estado from dispositivos.dispositivo where nombre = 'Móvil su-k1'), 'revocado', 'se fue el más antiguo');
select is((select estado from dispositivos.dispositivo where nombre = 'Móvil su-k2'), 'activo', 'y el segundo sigue');
-- Rechazo y caducidad
select is((tests.vincular('supervisor', 'a', 's-su2', 'su-k2')) ->> 'estado', 'vinculada', 'el segundo móvil, ya aprobado, vincula su sesión');
select is((tests.vincular('supervisor', 'a', 's-su5', 'su-k5')) ->> 'estado', 'pendiente', 'otro móvil pide acceso');
reset role;
create temp table su_s5 as select id from acceso.solicitud_dispositivo where usuario_id = tests.id('user-supervisor-a') and estado = 'pendiente';
grant select on su_s5 to public;
select tests.entrar('supervisor', 'a', 's-su2');
select is((api.rechazar_dispositivo((select id from su_s5))) ->> 'estado', 'rechazada', 'la persona lo rechaza desde un dispositivo vinculado');
select is((api.aprobar_dispositivo((select id from su_s5))) ->> 'estado', 'rechazada', 'y una solicitud rechazada ya no se aprueba');
reset role;
select is((select count(*) from acceso.senal where tipo = 'rechazo'), 1::bigint, 'con su señal');
select is((tests.vincular('supervisor', 'a', 's-su6', 'su-k6')) ->> 'estado', 'pendiente', 'otro más');
reset role;
update acceso.solicitud_dispositivo set caduca_en = now() - interval '1 minute' where estado = 'pendiente' and usuario_id = tests.id('user-supervisor-a');
select tests.entrar('supervisor', 'a', 's-su2');
select is((jsonb_array_length(api.mis_dispositivos() -> 'solicitudes')), 0, 'una solicitud caducada desaparece de la lista');
select is((tests.vincular('supervisor', 'a', 's-su6', 'su-k6')) ->> 'estado', 'pendiente', 'y el dispositivo puede pedir de nuevo');

-- ===========================================================================================
-- 8. Aprobación y código de un gestor
-- ===========================================================================================
select is((tests.vincular('operario2', 'a', 's-o2-v', 'o2-movil1')) ->> 'estado', 'vinculada', 'el operario 2 ya tenía su móvil');
select is((tests.vincular('operario2', 'a', 's-o2-b', 'o2-movil2')) ->> 'estado', 'pendiente', 'y su móvil nuevo queda pendiente');
reset role;
create temp table o2_s as select id from acceso.solicitud_dispositivo where usuario_id = tests.id('user-operario2-a') and estado = 'pendiente';
grant select on o2_s to public;
select tests.entrar('supervisor', 'a', 's-su2', 'aal1');
select is((tests.intento(format('select api.aprobar_dispositivo(%L)', (select id from o2_s)))) like 'KA001:%', true, 'el gestor no aprueba lo de otro sin un segundo factor reciente');
select tests.entrar('supervisor', 'a', 's-su2', 'aal2', 20);
select is((api.aprobar_dispositivo((select id from o2_s))) ->> 'estado', 'aprobada', 'con el segundo factor reciente, sí');
reset role;
select is((select via from acceso.solicitud_dispositivo where id = (select id from o2_s)), 'gestor', 'aprobada por el gestor');
select is((select estado from dispositivos.dispositivo where nombre = 'Móvil o2-movil1'), 'revocado', 'y el límite de un operario retira el móvil anterior');
-- Código de un solo uso
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 20);
create temp table cod as select (api.emitir_codigo_dispositivo(tests.id('user-operario2-a'))) ->> 'codigo' as c;
reset role;
grant select on cod to public;
select matches((select c from cod), '^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$', 'el administrador emite un código de un solo uso');
select tests.servicio();
select is((api.acceso_canjear_codigo(tests.id('user-operario-a'), tests.id('sesion-s-x'), (select c from cod), tests.spki('o2-movil3'), 'Móvil o2-movil3', 'Android')) ->> 'estado', 'rechazado',
  'otra cuenta no canjea el código de esta');
select is((api.acceso_canjear_codigo(tests.id('user-operario2-a'), tests.id('sesion-s-o2-c'), (select c from cod), tests.spki('o2-movil3'), 'Móvil o2-movil3', 'Android')) ->> 'estado', 'vinculada', 'su titular sí');
select is((api.acceso_canjear_codigo(tests.id('user-operario2-a'), tests.id('sesion-s-o2-d'), (select c from cod), tests.spki('o2-movil4'), 'Móvil o2-movil4', 'Android')) ->> 'estado', 'rechazado', 'y el código no sirve dos veces');
reset role;
select is((select estado from dispositivos.dispositivo where nombre = 'Móvil o2-movil2'), 'revocado', 'el nuevo desplaza al anterior por el límite');
select is((select count(*) from acceso.senal where tipo = 'aprobacion' and detalle ->> 'via' = 'codigo_gestor'), 1::bigint, 'con su señal de código de gestor');
select tests.entrar('supervisor', 'a', 's-su2', 'aal2', 20);
select throws_ok(format('select api.emitir_codigo_dispositivo(%L)', tests.id('user-operario-b')), '42501', null, 'ni un código para una cuenta de otro cliente');
select tests.entrar('operario', 'a', 's-op2');
select throws_ok(format('select api.emitir_codigo_dispositivo(%L)', tests.id('user-operario2-a')), '42501', null, 'un operario no emite códigos');

-- ===========================================================================================
-- 9. Revocar dispositivos de otros y aislamiento
-- ===========================================================================================
reset role;
create temp table dv2 as select id from dispositivos.dispositivo where nombre = 'Móvil o2-movil3';
grant select on dv2 to public;
select tests.entrar('operario', 'a', 's-op2');
select throws_ok(format('select api.revocar_dispositivo_persona(%L)', (select id from dv2)), '42501', null, 'un operario no revoca el dispositivo de otro');
select tests.entrar('supervisor', 'a', 's-su2', 'aal1');
select is((tests.intento(format('select api.revocar_dispositivo_persona(%L)', (select id from dv2)))) like 'KA001:%', true, 'revocar el de otro pide segundo factor reciente aunque el supervisor no lo tenga de rol');
select tests.entrar('admin_tenant', 'b', 's-adb', 'aal2', 20);
select throws_ok(format('select api.revocar_dispositivo_persona(%L)', (select id from dv2)), '42501', null, 'otro cliente no ve ni revoca el dispositivo');
select is((select count(*) from jsonb_array_elements(api.dispositivos_empresa()) p where jsonb_array_length(p -> 'dispositivos') > 0), 0::bigint, 'el administrador de B no ve dispositivos de A');
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 20);
select is((select count(*) from jsonb_array_elements(api.dispositivos_empresa()) p where jsonb_array_length(p -> 'dispositivos') > 0), 4::bigint, 'el administrador de A ve las cuentas con dispositivos');
select is((select count(*) from acceso.senal where tenant_id = tests.id('tenant-b')), 0::bigint, 'y por RLS solo señales de su cliente');
select tests.entrar('supervisor', 'a', 's-su2', 'aal2', 20);
select is((select count(*) from jsonb_array_elements(api.senales_dispositivo(500)) s where s ->> 'persona' is null), 0::bigint, 'el supervisor ve las señales con nombre o etiqueta de cuenta');
select tests.entrar('dispatcher', 'a', 's-di1');
select throws_ok($$select api.senales_dispositivo()$$, '42501', null, 'el dispatcher no ve las señales');
select tests.entrar('admin_tenant', 'b', 's-adb', 'aal2', 20);
select is((select count(*) from api.sedes), 1::bigint, 'B sigue viendo solo su sede');
select is((select count(*) from acceso.solicitud_dispositivo), 0::bigint, 'y ninguna solicitud de A');
select is((select count(*) from acceso.politica), 0::bigint, 'ni política de A');

-- ===========================================================================================
-- 10. Niveles de acceso por rol, sede y servicio
-- ===========================================================================================
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 20);
select throws_ok($$select api.guardar_politica_acceso('admin_tenant', 1)$$, '22023', null, 'el suelo: el administrador no baja del nivel 2');
select throws_ok($$select api.guardar_politica_acceso('admin_tenant', 4)$$, '22023', null, 'ni se exige a sí mismo más de lo que alcanza');
select throws_ok($$select api.guardar_politica_acceso('operario', 5)$$, '22023', null, 'el nivel va de 1 a 4');
select throws_ok(format('select api.guardar_politica_acceso(%L, 3, %L)', 'operario', tests.id('sede-b1')), '42501', null, 'la sede debe ser del cliente');
select is(api.guardar_politica_acceso('supervisor', 3) is not null, true, 'el supervisor pasa a nivel 3 (sesión más TOTP)');
select tests.entrar('supervisor', 'a', 's-su2');
select throws_ok($$select api.mi_perfil()$$, '42501', null, 'un supervisor sin TOTP queda sin acceso aunque su dispositivo esté vinculado');
select is((api.mi_acceso()) ->> 'estado', 'segundo_factor', 'la pantalla sabe que falta el segundo factor');
select is((api.mi_acceso()) ->> 'nivel_exigido', '3', 'del nivel 3');
select tests.entrar('supervisor', 'a', 's-su2', 'aal2', 20);
select is((api.mi_perfil()) ->> 'rol', 'supervisor', 'con el TOTP entra');
select is((api.mi_acceso()) ->> 'nivel_actual', '3', 'a nivel 3');
-- Nivel 2 para operarios: llave del teléfono
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 20);
select is(api.guardar_politica_acceso('operario', 2) is not null, true, 'el operario pasa a nivel 2 (llave del teléfono)');
select tests.entrar('operario', 'a', 's-op2');
select tests.servicio();
select throws_ok(format('select api.acceso_llave_contexto(%L, %L, %L, false)', tests.id('user-operario-a'), 'registro', tests.id('sesion-s-nueva')), '42501', null,
  'con la contraseña sola, desde un dispositivo sin vincular, no se da de alta una llave');
select is((api.acceso_llave_contexto(tests.id('user-operario-a'), 'registro', tests.id('sesion-s-nueva'), true)) ->> 'reto_id' is not null, true, 'con un segundo factor ya comprobado, sí');
select is((api.acceso_llave_guardar(tests.id('user-operario-a'), 'cred-op-1', 'AQID', 0, array['internal'], 'Mi teléfono')) is not null, true, 'guarda la llave pública');
select throws_ok(format('select api.acceso_llave_guardar(%L, %L, %L, 0, %L, %L)', tests.id('user-operario-a'), 'cred-op-1', 'AQID', '{}', 'otra'), '23505', null, 'una credencial no se repite');
select is((api.acceso_llave_credencial(tests.id('user-operario-a'), 'cred-op-1')) ->> 'credential_id', 'cred-op-1', 'y la devuelve para verificar');
select throws_ok(format('select api.acceso_llave_credencial(%L, %L)', tests.id('user-operario2-a'), 'cred-op-1'), '42501', null, 'otra cuenta no usa la credencial');
reset role;
create temp table llv as select id from acceso.llave where credential_id = 'cred-op-1';
grant select on llv to public;
select is((tests.vincular('operario', 'a', 's-op4', 'op1-movil5')) ->> 'estado', 'vinculada', 'sin dispositivos activos, el operario vincula uno nuevo como primer acceso');
reset role;
select tests.entrar('operario', 'a', 's-op4');
select throws_ok($$select api.mi_perfil()$$, '42501', null, 'con nivel 2 exigido, el dispositivo vinculado solo no basta');
select tests.servicio();
select is((api.acceso_llave_verificada(tests.id('user-operario-a'), tests.id('sesion-s-op4'),
   (select id from llv), 1, false)) ->> 'verificada', 'true', 'una llave comprobada sin verificación de usuario se anota');
select tests.entrar('operario', 'a', 's-op4');
select throws_ok($$select api.mi_perfil()$$, '42501', null, 'pero sin huella ni rostro no cuenta');
select tests.servicio();
select is((api.acceso_llave_verificada(tests.id('user-operario-a'), tests.id('sesion-s-op4'),
   (select id from llv), 2, true)) ->> 'uv', 'true', 'con verificación de usuario');
select tests.entrar('operario', 'a', 's-op4');
select is((api.mi_perfil()) ->> 'rol', 'operario', 'la llave del teléfono da el nivel 2 y entra');
select is((api.mi_acceso()) ->> 'nivel_actual', '2', 'nivel 2');
select is((api.mi_acceso() -> 'factores' ->> 'llave'), 'true', 'con la llave');
select tests.entrar('operario', 'a', 's-op4', 'aal2', 10);
select is((api.mi_acceso()) ->> 'nivel_actual', '4', 'llave más TOTP es el nivel 4');
-- La llave revocada deja de valer al instante
select is((api.revocar_llave_acceso((select (l ->> 'id')::uuid from jsonb_array_elements(api.mis_llaves()) l limit 1))), true, 'la persona revoca su llave');
select tests.entrar('operario', 'a', 's-op4');
select throws_ok($$select api.mi_perfil()$$, '42501', null, 'y su sesión pierde el nivel 2');
-- Nivel 3: TOTP, no vale la llave
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 20);
select is(api.guardar_politica_acceso('operario', 3) is not null, true, 'el operario pasa a nivel 3');
select tests.entrar('operario', 'a', 's-op4', 'aal2', 10);
select is((api.mi_perfil()) ->> 'rol', 'operario', 'el TOTP da el nivel 3');
-- Una fila de sede solo sube, y la de servicio exige el nivel al empezar la visita
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 20);
select is(api.guardar_politica_acceso('operario', 1) is not null, true, 'el operario vuelve a nivel 1');
select is(api.guardar_politica_acceso('operario', 3, tests.id('sede-a1')) is not null, true, 'la sede A1 exige nivel 3 a sus operarios');
select tests.entrar('operario', 'a', 's-op4');
select is((api.mi_acceso()) ->> 'nivel_exigido', '3', 'el operario de A1 lo nota');
select tests.entrar('operario2', 'a', 's-o2-c');
select is((api.mi_acceso()) ->> 'nivel_exigido', '3', 'también el otro operario de A1');
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 20);
select is((select count(*) from acceso.politica where tenant_id = tests.id('tenant-a')), 3::bigint, 'tres filas de política: supervisor, operario general y operario de la sede');
select is(api.borrar_politica_acceso((select id from acceso.politica where tenant_id = tests.id('tenant-a') and sede_id is not null)), true, 'se borra la fila de sede');
select is(api.guardar_politica_acceso('operario', 3, null, tests.id('serv-a')) is not null, true, 'el servicio A exige nivel 3');
reset role;
set local session_replication_role = replica;
insert into act.visita (id, tenant_id, inmueble_id, servicio_id, sede_id, fecha) values (tests.id('vis-a'), tests.id('tenant-a'), gen_random_uuid(), tests.id('serv-a'), tests.id('sede-a1'), current_date);
set local session_replication_role = origin;
select tests.entrar('operario', 'a', 's-op4');
select is((tests.intento(format('select acceso.exigir_nivel_servicio(%L)', tests.id('vis-a')))) like 'KA002:%', true, 'iniciar una visita de ese servicio pide el nivel 3 (nivel 1 no basta)');
select tests.entrar('operario', 'a', 's-op4', 'aal2', 10);
select is((tests.intento(format('select acceso.exigir_nivel_servicio(%L)', tests.id('vis-a')))), 'ok', 'con TOTP sí');
select is((tests.intento(format('select api.act_visita_llegar(%L, now(), %L, 5)', tests.id('vis-a'), 'dentro'))) not like 'KA002:%', true, 'y el envoltorio de api la deja pasar a la función de visitas');

-- ===========================================================================================
-- 11. La llave del teléfono como segundo factor del administrador
-- ===========================================================================================
select tests.servicio();
select is((api.acceso_llave_guardar(tests.id('user-admin_tenant-a'), 'cred-ad-1', 'AQID', 0, array['internal'], 'Mi teléfono')) is not null, true, 'el administrador da de alta una llave');
reset role;
create temp table llv2 as select id from acceso.llave where credential_id = 'cred-ad-1';
grant select on llv2 to public;
select is((tests.vincular('admin_tenant', 'a', 's-ad9', 'ad1-movil1')) ->> 'estado', 'vinculada', 'el administrador vincula esta sesión con su dispositivo');
select tests.entrar('admin_tenant', 'a', 's-ad9');
select throws_ok($$select api.acceso_config()$$, '42501', null, 'sin segundo factor, el administrador no administra');
select tests.servicio();
select is((api.acceso_llave_verificada(tests.id('user-admin_tenant-a'), tests.id('sesion-s-ad9'), (select id from llv2), 1, true)) ->> 'verificada', 'true', 'comprueba su llave en esa sesión');
select tests.entrar('admin_tenant', 'a', 's-ad9');
select is((api.acceso_config() -> 'ajustes' ->> 'vinculacion'), 'exigir', 'la llave del teléfono vale como segundo factor (app.tiene_mfa)');
select is((api.mi_perfil()) ->> 'mfa', 'true', 'y el perfil lo dice');
select is((tests.intento($$select api.guardar_acceso_ajustes('{"limite_admin": 2}')$$)) like 'ok', true, 'la llave comprobada ahora también vale como confirmación reciente');
select is((api.mi_acceso()) ->> 'nivel_actual', '2', 'y el administrador alcanza el nivel 2 sin TOTP');

-- ===========================================================================================
-- 12. Operaciones sensibles: segundo factor reciente
-- ===========================================================================================
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 3600);
select is((tests.intento(format('select api.dar_rol_adicional(%L, %L)', tests.id('user-operario2-a'), 'supervisor'))) like 'KA001:%', true, 'dar un rol adicional pide confirmar de nuevo');
select is((tests.intento($$select api.nomina_cerrar(gen_random_uuid())$$)) like 'KA001:%', true, 'cerrar la nómina también');
select is((tests.intento($$select api.nomina_registrar_envio(gen_random_uuid(), gen_random_uuid(), 'xlsx', null, 'a.xlsx', repeat('a', 64), 1)$$)) like 'KA001:%', true, 'y exportar datos personales');
select is((tests.intento($$select api.cerrar_periodo(gen_random_uuid(), current_date, current_date)$$)) like 'KA001:%', true, 'y cerrar el periodo de horas');
select tests.entrar('admin_tenant', 'a', 's-ad1', 'aal2', 20);
select is((tests.intento(format('select api.dar_rol_adicional(%L, %L)', tests.id('user-operario2-a'), 'supervisor'))), 'ok', 'confirmado, el rol adicional se da');
select is((tests.intento($$select api.nomina_cerrar(gen_random_uuid())$$)) not like 'KA001:%', true, 'confirmado, la nómina llega a su propia validación');
select tests.actuar('admin_tenant', 'a');
select is((tests.intento(format('select api.quitar_rol_adicional(%L, %L)', tests.id('user-operario2-a'), 'supervisor'))), 'ok', 'sin sesión de Auth (pruebas internas) no hay nada que reconfirmar');

-- ===========================================================================================
-- 13. Auditoría y retirada
-- ===========================================================================================
reset role;
select is((ledger.verificar_auditoria(tests.id('tenant-a')) ->> 'ok'), 'true', 'la cadena de auditoría del cliente sigue verificando');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion like 'acceso.%'), (select count(*) from acceso.senal where tenant_id = tests.id('tenant-a')) + 3,
  'cada señal está en el libro inalterable (más las altas de llave y los códigos emitidos)');
select throws_ok($$update acceso.senal set tipo = 'alta'$$, '42501', null, 'las señales no se modifican');
select throws_ok($$delete from acceso.senal$$, '42501', null, 'ni se borran');
select is((select count(*) from acceso.politica where tenant_id = tests.id('tenant-b')), 0::bigint, 'B no tiene política');

select * from finish();
rollback;
