-- Métodos de fichaje (20261221000100): QR dinámico, PIN de tableta, foto de evidencia, llave del
-- teléfono, geocerca en el servidor, política por cliente y sede, y aislamiento entre dos clientes.
-- Fixture propio (fixtures/metodos_fichaje.sql). Todo es sintético.
begin;
select no_plan();
\ir fixtures/metodos_fichaje.sql

-- Evento con método, grado, posición comprometida y hora explícitos.
create function tests.ev(p_worker uuid, p_tipo text, p_metodo text, p_g int, p_event uuid default gen_random_uuid(),
                         p_t timestamptz default now(), p_pos jsonb default null) returns text language sql as $$
  select (tests.evento(p_worker, p_tipo, p_t, p_event)::jsonb || jsonb_build_object('declared_metodo', p_metodo, 'declared_g_level', p_g)
          || coalesce(p_pos, '{}'::jsonb))::text $$;
-- Compromiso de posición como lo calcula el teléfono.
create function tests.commit(p_event uuid, p_lat numeric, p_lon numeric, p_prec int) returns text language sql as $$
  select encode(sha256(convert_to(format('%s:%s:%s:%s', p_event, round(p_lat, 6), round(p_lon, 6), p_prec), 'UTF8')), 'hex') $$;
-- Publica la política del cliente A con los valores dados (como administrador con segundo factor).
create function tests.politica(p_valores jsonb, p_sede uuid default null, p_deleg jsonb default '[]') returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform tests.actuar('admin_tenant', 'a');
  r := l1.publicar_politica(case when p_sede is null then jsonb_build_object('valores', p_valores, 'delegables_sede', p_deleg)
                                 else jsonb_build_object('valores', p_valores) end, p_sede, clock_timestamp() + interval '1 millisecond');
  return r;
end $$;
select pg_sleep(0.01);

-- ===========================================================================================
-- 1. Estructura
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'fich' and c.relkind = 'r'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de fich lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'fich' and c.relkind = 'r' and (not c.relrowsecurity
              or not exists (select 1 from pg_policy p where p.polrelid = c.oid)) and c.relname not in ('secreto', 'qr_emitido', 'qr_canje', 'pin_trabajador', 'passkey', 'passkey_reto', 'passkey_prueba', 'foto_borrada', 'foto_subida', 'foto_purga')),
  0::bigint, 'las tablas legibles de fich tienen RLS y política');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'fich' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'toda tabla de fich tiene RLS (las de solo servidor, sin ninguna política)');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'fich' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint,
  'nadie de la API escribe en las tablas de fich');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'authenticated', 'service_role']) r
            where n.nspname = 'fich' and c.relname in ('secreto', 'pin_trabajador', 'passkey', 'passkey_reto', 'passkey_prueba', 'qr_emitido', 'qr_canje')
              and has_table_privilege(r, c.oid, 'select')), 0::bigint, 'ni el secreto, ni los PIN, ni las llaves se leen desde la API');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'authenticated']) r
            where n.nspname = 'api' and p.proname like 'passkey\_%' and has_function_privilege(r, p.oid, 'execute')), 0::bigint,
  'las funciones de servicio de las llaves no las ejecuta ningún usuario');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'passkey\_%' and has_function_privilege('service_role', p.oid, 'execute')), 5::bigint,
  'sí las ejecuta la función de borde (rol de servicio)');
select is((select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'fich' and c.relname in ('foto', 'verificacion', 'geocerca_sede', 'foto_borrada') and t.tgname = 'solo_insercion_fila'), 4::bigint,
  'las tablas de evidencia son de solo inserción');

-- Política de plataforma versión 2 (D-FICH-01)
select ok((select documento -> 'parametros' -> 'biometria' ->> 'nivel_minimo' = 'tenant' from l1.politica_version where nivel = 'plataforma' and version = 2),
  'D-FICH-01: la biometría del teléfono es una opción del cliente, ya no un suelo prohibido');
select is((select documento -> 'parametros' -> 'metodos_permitidos' -> 'prohibidos' from l1.politica_version where nivel = 'plataforma' and version = 2),
  '[]'::jsonb, 'la plantilla ya no prohíbe ningún método');
select ok((select documento -> 'parametros' -> 'posicion_continua' ->> 'nivel_minimo' = 'plataforma' from l1.politica_version where nivel = 'plataforma' and version = 2),
  'pero la posición continua sigue prohibida como suelo');

-- ===========================================================================================
-- 2. Geometría (ver también scripts/fichaje-geometria.test.mjs, que la contrasta con Turf)
-- ===========================================================================================
select is(fich.en_anillo(40.0005, -3.0005, '[[-3.001,40.0],[-2.999,40.0],[-2.999,40.001],[-3.001,40.001],[-3.001,40.0]]'), true, 'punto dentro del polígono');
select is(fich.en_anillo(40.002, -3.0005, '[[-3.001,40.0],[-2.999,40.0],[-2.999,40.001],[-3.001,40.001],[-3.001,40.0]]'), false, 'punto fuera del polígono');
select is(fich.en_anillo(40.0, -3.0, '[[-3.001,40.0],[-2.999,40.0],[-2.999,40.001],[-3.001,40.001],[-3.001,40.0]]'), true, 'el borde cuenta como dentro');
select ok(abs(fich.dist_m(40, -3, 40.001, -3) - 111.195) < 0.01, 'una milésima de latitud son 111,195 m con el radio de Turf');
select ok(abs(fich.dist_borde_m(40.0005, -3.0, '[[-3.001,40.0],[-2.999,40.0],[-2.999,40.001],[-3.001,40.001],[-3.001,40.0]]') - 55.6) < 0.5,
  'distancia al borde más cercano');
select is(fich.anillo_valido('[[0,0],[1,0],[1,1]]'), false, 'un anillo sin cerrar o corto no vale');
select is(fich.anillo_valido('[[0,0],[10,0],[10,10],[0,10],[0,0]]'), false, 'ni uno de más de 5 km');

-- ===========================================================================================
-- 3. Configuración por rol y módulo
-- ===========================================================================================
select tests.actuar('operario', 'a');
select is((api.config_fichaje()) ->> 'sede_id', tests.id('sede-a1')::text, 'el operario recibe la configuración de su sede');
select is((api.config_fichaje()) -> 'metodos', '["sesion_app", "qr_dinamico", "nfc_sdm", "tarjeta_terminal", "pin_kiosco", "passkey"]'::jsonb,
  'con el módulo, la plantilla ofrece los métodos de la v2');
select throws_ok($$select api.config_fichaje(tests.id('sede-a2'))$$, '42501', null, 'y no la de otra sede');
select throws_ok($$select api.fijar_geocerca(tests.id('sede-a1'), 'circulo', null, 40, -3, 100, 'avisar')$$, '42501', null, 'el operario no dibuja geocercas');
select throws_ok($$select api.emitir_qr(tests.id('sede-a1'))$$, '42501', null, 'el operario no emite QR');
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.fijar_geocerca(tests.id('sede-a1'), 'circulo', null, 40, -3, 100, 'avisar')$$, '42501', null, 'el administrador de B no toca la sede de A');
select throws_ok($$select api.config_fichaje(tests.id('sede-a1'))$$, '42501', null, 'ni lee su configuración');

-- ===========================================================================================
-- 4. Fichaje básico y política de métodos
-- ===========================================================================================
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'sesion_app', 1, tests.id('e-base')))) ->> 'estado', 'creado', 'sesion_app entra por defecto');
select is((select g_verificado from fich.verificacion where event_id = tests.id('e-base')), 1::smallint, 'con grado 1 verificado por el servidor');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'sesion_app', 1, tests.id('e-base')))) ->> 'estado', 'duplicado', 'un reintento es duplicado');
select is((api.registrar_fichaje(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1, tests.id('e-base2')))) ->> 'estado', 'creado',
  'la puerta antigua pasa por la nueva');
select is((select count(*) from fich.verificacion), 2::bigint, 'y también deja su verificación');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', 4))) ->> 'motivo', 'metodo_no_admitido_por_esta_via', 'una placa NFC no entra por esta puerta');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'biometria_facial', 5))) ->> 'motivo', 'metodo_desconocido', 'un método inventado se rechaza');
select throws_ok(format('select api.fichar(%L)', tests.ev(tests.wr('tr-a2'), 'entrada', 'sesion_app', 1)), '42501', null, 'un operario no ficha por otro');
reset role;
select is((select count(*) from ledger.evento where event_id = tests.id('e-base')), 1::bigint, 'el libro tiene el evento una sola vez');

-- Política del cliente: sin sesion_app, solo QR y llave; mínimo de grado 2
select tests.politica('{"metodos_permitidos": ["qr_dinamico", "passkey", "pin_kiosco"], "g_minimo": 2}');
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'sesion_app', 1))) ->> 'motivo', 'metodo_no_admitido_en_la_sede', 'la política del cliente quita sesion_app');
select is((api.config_fichaje()) -> 'metodos', '["qr_dinamico", "passkey", "pin_kiosco"]'::jsonb, 'y la configuración lo refleja');
reset role;
select is((select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-a') and tipo = 'fichaje_rechazado'), 3::bigint, 'los rechazos quedan en la cadena del cliente');
select tests.actuar('operario', 'a');

-- ===========================================================================================
-- 5. QR dinámico
-- ===========================================================================================
select tests.actuar('supervisor', 'a');
create temp table qr as select (api.emitir_qr(tests.id('sede-a1'))) ->> 'token' as t;
grant select on qr to public;
select matches((select t from qr), '^K1\.[0-9a-f-]{36}\.[0-9]+\.[0-9a-f]{64}$', 'el QR lleva id, caducidad y firma');
select is((api.emitir_qr(tests.id('sede-a1'))) ->> 'token', (select t from qr), 'mientras no se use ni caduque, se devuelve el mismo');
select throws_ok($$select api.emitir_qr(tests.id('sede-a2'))$$, '42501', null, 'el supervisor emite solo para su sede');
select tests.actuar('operario', 'a');
select is((api.canjear_qr((select t from qr))) ->> 'estado', 'canjeado', 'el trabajador canjea el QR de su sede');
create temp table canje as select (api.canjear_qr((select t from qr))) as r;
grant select on canje to public;
select is((select r ->> 'motivo' from canje), 'qr_agotado', 'el código se agota al primer uso (usos_max 1): no es reutilizable');
select tests.actuar('supervisor', 'a');
select isnt((api.emitir_qr(tests.id('sede-a1'))) ->> 'token', (select t from qr), 'tras agotarse, se emite otro');
select tests.actuar('operario', 'a');
select is((api.canjear_qr('K1.' || gen_random_uuid() || '.1.' || repeat('a', 64))) ->> 'motivo', 'qr_desconocido', 'un código inventado se rechaza');
select is((api.canjear_qr('hola')) ->> 'motivo', 'qr_ilegible', 'un texto cualquiera, también');
reset role;
-- Un QR con la firma alterada y otro caducado
create temp table q2 as select id, extract(epoch from caduca_en)::bigint as exp from fich.qr_emitido order by emitido_en desc limit 1;
grant select on q2 to public;
select tests.actuar('operario', 'a');
select is((api.canjear_qr(format('K1.%s.%s.%s', (select id from q2), (select exp from q2), repeat('0', 64)))) ->> 'motivo', 'qr_firma_no_valida', 'firma alterada');
reset role;
update fich.qr_emitido set caduca_en = now() - interval '1 second' where id = (select id from q2);
select tests.actuar('supervisor', 'a');
create temp table q3 as select (api.emitir_qr(tests.id('sede-a1'))) ->> 'token' as t;
grant select on q3 to public;
select tests.actuar('operario', 'a');
select isnt((select t from q3), '', 'tras caducar el anterior se emite uno nuevo');
-- Fichar con el canje
create temp table c3 as select (api.canjear_qr((select t from q3))) as r;
grant select on c3 to public;
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'qr_dinamico', 2, tests.id('e-qr')),
  null, jsonb_build_object('qr_canje', (select r ->> 'canje_id' from c3)))) ->> 'estado', 'creado',
  'con el canje, el fichaje por QR entra');
select is((select g_verificado from fich.verificacion where event_id = tests.id('e-qr')), 2::smallint, 'con grado 2');
select is((select metodo from fich.verificacion where event_id = tests.id('e-qr')), 'qr_dinamico', 'y su método');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'qr_dinamico', 2),
  null, jsonb_build_object('qr_canje', (select r ->> 'canje_id' from c3)))) ->> 'motivo', 'qr_canje_ya_usado', 'un canje no sirve dos veces');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'qr_dinamico', 2))) ->> 'motivo', 'qr_canje_no_valido', 'sin canje no hay fichaje por QR');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'qr_dinamico', 2, tests.id('e-qr')))) ->> 'estado', 'duplicado', 'el reintento tras perder la respuesta es duplicado y no vuelve a gastar nada');

-- ===========================================================================================
-- 6. PIN de tableta
-- ===========================================================================================
select tests.politica('{"g_minimo": 1}');
select tests.actuar('supervisor', 'a');
select is((api.fijar_pin(tests.wr('tr-a1'), '4821')) ->> 'estado', 'guardado', 'el supervisor pone un PIN');
select is((api.fijar_pin(tests.wr('tr-a1'), '4821')) -> 'pin', 'null'::jsonb, 'y no lo devuelve cuando lo da él');
select matches((api.fijar_pin(tests.wr('tr-a2'))) ->> 'pin', '^[0-9]{4}$', 'si lo genera el servidor, lo da una sola vez');
select throws_ok($$select api.fijar_pin(tests.wr('tr-a1'), '1111')$$, '22023', null, 'PIN trivial rechazado');
select throws_ok($$select api.fijar_pin(tests.wr('tr-a1'), '12')$$, '22023', null, 'y el de longitud equivocada');
reset role;
select is((select resumen like '$2%' from fich.pin_trabajador limit 1), true, 'el PIN se guarda con bcrypt, no en claro');
select tests.actuar('supervisor', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'pin_kiosco', 1, tests.id('e-pin')), null, '{"pin": "4821"}')) ->> 'estado', 'creado',
  'la tableta ficha con el PIN correcto');
select is((select g_verificado from fich.verificacion where event_id = tests.id('e-pin')), 1::smallint, 'grado 1 (el PIN identifica poco)');
select tests.politica('{"g_minimo": 1, "pin_intentos_max": 3, "pin_bloqueo_min": 10}');
select tests.actuar('supervisor', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'pin_kiosco', 1), null, '{"pin": "0000"}')) ->> 'motivo', 'pin_incorrecto', 'PIN incorrecto');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'pin_kiosco', 1), null, '{"pin": "0001"}')) ->> 'motivo', 'pin_incorrecto', 'otra vez');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'pin_kiosco', 1), null, '{"pin": "0002"}')) ->> 'motivo', 'pin_incorrecto', 'y la tercera');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'pin_kiosco', 1), null, '{"pin": "4821"}')) ->> 'motivo', 'pin_bloqueado', 'tras tres fallos, ni el PIN correcto entra');
select is((api.fichar(tests.ev(tests.wr('tr-a2'), 'entrada', 'pin_kiosco', 1), null, '{"pin": "0000"}')) ->> 'motivo', 'pin_incorrecto', 'cada persona lleva su cuenta');
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'pin_kiosco', 1), null, '{"pin": "4821"}')) ->> 'motivo', 'pin_solo_en_tableta_de_la_sede', 'el PIN solo se acepta desde la tableta (supervisor)');
select tests.actuar('supervisor', 'a');
select is((api.fijar_pin(tests.wr('tr-a1'), '7390')) ->> 'estado', 'guardado', 'reiniciar el PIN desbloquea');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'pin_kiosco', 1), null, '{"pin": "7390"}')) ->> 'estado', 'creado', 'y se puede fichar');
select throws_ok($$select api.fijar_pin(tests.wr('tr-a3'), '5921')$$, '42501', null, 'el supervisor no pone PIN a otra sede');
select is((api.kiosco_plantilla(tests.id('sede-a1'))) -> 'personas' -> 0 ? 'con_pin', true, 'la tableta recibe la plantilla de personas, sin PIN ni resumen');
select is((select count(*) from jsonb_array_elements((api.kiosco_plantilla(tests.id('sede-a1'))) -> 'personas') e where e::text ~ 'resumen|\$2'), 0::bigint, 'sin ningún resumen de PIN');

-- ===========================================================================================
-- 7. Llave del teléfono
-- ===========================================================================================
reset role; grant usage on schema tests to service_role; grant select on tests.k to service_role; set local role service_role;
create temp table ctx as select api.passkey_contexto(tests.id('user-operario-a'), 'registro') as c;
grant select on ctx to public;
select is((select c ->> 'worker_ref' from ctx), tests.wr('tr-a1')::text, 'el contexto identifica al trabajador de la sesión');
select is(api.passkey_reto_consumir(((select c ->> 'reto_id' from ctx))::uuid, tests.id('user-operario-a'), 'registro'), (select c ->> 'challenge' from ctx), 'el reto se consume una vez');
select throws_ok($$select api.passkey_reto_consumir((select c ->> 'reto_id' from ctx)::uuid, tests.id('user-operario-a'), 'registro')$$, '22023', null, 'y no dos');
create temp table pk as select api.passkey_guardar(tests.id('user-operario-a'), 'cred-prueba-1', 'cHVibGljYQ', 0, array['internal'], 'Móvil de prueba') as id;
grant select on pk to public;
create temp table pr as select api.passkey_prueba_crear(tests.id('user-operario-a'), (select id from pk), 5, true) as p;
grant select on pr to public;
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'passkey', 4, tests.id('e-pk')), null,
  jsonb_build_object('passkey_prueba', (select p ->> 'prueba_id' from pr)))) ->> 'estado', 'creado', 'fichar con la llave y su prueba');
select is((select g_verificado from fich.verificacion where event_id = tests.id('e-pk')), 4::smallint, 'grado 4 con verificación de usuario del teléfono');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'passkey', 4), null, jsonb_build_object('passkey_prueba', (select p ->> 'prueba_id' from pr)))) ->> 'motivo',
  'passkey_prueba_ya_usada', 'la prueba de una llave se gasta una vez');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'passkey', 4))) ->> 'motivo', 'passkey_prueba_no_valida', 'sin prueba no hay fichaje con llave');
select is((jsonb_array_length(api.mis_passkeys())), 1, 'la persona ve sus llaves');
select is((api.revocar_passkey((select id from pk))), true, 'y puede revocarlas');
select tests.actuar('operario', 'b');
select is((api.revocar_passkey((select id from pk))), false, 'otra empresa no');
reset role; set local role service_role;
select throws_ok($$select api.passkey_credencial(tests.id('user-operario-a'), 'cred-prueba-1')$$, '42501', null, 'una llave revocada no se reconoce');
-- Refuerzo: QR más llave
reset role;
update fich.passkey set revocada_en = null where id = (select id from pk);
set local role service_role;
create temp table pr3 as select api.passkey_prueba_crear(tests.id('user-operario-a'), (select id from pk), 7, true) as p;
grant select on pr3 to public;
-- Con biometría exigida, una prueba sin verificación de usuario no vale
select tests.politica('{"biometria": true}');
reset role; set local role service_role;
create temp table pr4 as select api.passkey_prueba_crear(tests.id('user-operario-a'), (select id from pk), 8, false) as p;
grant select on pr4 to public;
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'passkey', 3), null, jsonb_build_object('passkey_prueba', (select p ->> 'prueba_id' from pr4)))) ->> 'motivo',
  'passkey_sin_verificacion_de_usuario', 'con la biometría del teléfono exigida, una llave sin verificación de usuario se rechaza');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'passkey', 4), null, jsonb_build_object('passkey_prueba', (select p ->> 'prueba_id' from pr3)))) ->> 'estado', 'creado',
  'y la que la lleva entra');

-- ===========================================================================================
-- 8. Geocerca en el servidor
-- ===========================================================================================
select tests.politica('{"metodos_permitidos": ["sesion_app", "qr_dinamico", "pin_kiosco", "passkey"], "g_minimo": 1}');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.fijar_geocerca(tests.id('sede-a1'), 'poligono', '[[0,0],[1,0],[1,1]]', null, null, null, 'exigir')$$, '22023', null, 'un polígono mal formado se rechaza');
select is((api.fijar_geocerca(tests.id('sede-a1'), 'poligono',
  '[[-3.7040,40.4165],[-3.7030,40.4165],[-3.7030,40.4175],[-3.7040,40.4175],[-3.7040,40.4165]]', null, null, null, 'exigir')) ->> 'version', '1', 'el administrador dibuja el polígono');
select is((api.fijar_geocerca(tests.id('sede-a1'), 'poligono',
  '[[-3.7040,40.4165],[-3.7030,40.4165],[-3.7030,40.4175],[-3.7040,40.4175],[-3.7040,40.4165]]', null, null, null, 'exigir')) ->> 'version', '2', 'y cada cambio es una versión nueva');
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'sesion_app', 1, tests.id('e-g1'), now(), jsonb_build_object('precision_m', 9, 'pos_commit', tests.commit(tests.id('e-g1'), 40.4170, -3.7035, 9))),
  null, '{"posicion": {"lat": 40.4170, "lon": -3.7035, "precision_m": 9}}')) ->> 'estado', 'creado', 'dentro del polígono: entra');
select is((select geocerca || ':' || geocerca_modo from fich.verificacion where event_id = tests.id('e-g1')), 'dentro:exigir', 'y el servidor deja «dentro»');
select is((select g_verificado from fich.verificacion where event_id = tests.id('e-g1')), 2::smallint, 'dentro de una geocerca activa suma un grado');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1, tests.id('e-g2'), now(), jsonb_build_object('precision_m', 9, 'pos_commit', tests.commit(tests.id('e-g2'), 40.4200, -3.7035, 9))),
  null, '{"posicion": {"lat": 40.4200, "lon": -3.7035, "precision_m": 9}}')) ->> 'motivo', 'fuera_de_geocerca', 'fuera con «exigir»: se rechaza');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1))) ->> 'motivo', 'ubicacion_no_confirmada', 'sin posición con «exigir»: se rechaza');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1, tests.id('e-g3'), now(), jsonb_build_object('precision_m', 400, 'pos_commit', tests.commit(tests.id('e-g3'), 40.4170, -3.7035, 400))),
  null, '{"posicion": {"lat": 40.4170, "lon": -3.7035, "precision_m": 400}}')) ->> 'motivo', 'ubicacion_no_confirmada', 'con precisión pobre la posición es desconocida');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1, tests.id('e-g4'), now(), jsonb_build_object('precision_m', 9, 'pos_commit', repeat('a', 64))),
  null, '{"posicion": {"lat": 40.4170, "lon": -3.7035, "precision_m": 9}}')) ->> 'motivo', 'compromiso_de_posicion_no_coincide', 'una posición que no es la comprometida en el evento se rechaza');
select tests.actuar('supervisor', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'pin_kiosco', 1, tests.id('e-gp')), null, '{"pin": "7390"}')) ->> 'estado', 'creado', 'la tableta de la sede ficha con PIN aunque la geocerca exija (la geocerca es del teléfono personal)');
select is((select geocerca from fich.verificacion where event_id = tests.id('e-gp')), null, 'y no deja resultado de geocerca');
select tests.actuar('operario', 'a');
select is((select count(*) from information_schema.columns where table_schema = 'fich' and column_name in ('lat', 'lon', 'latitud', 'longitud', 'posicion')), 0::bigint,
  'ninguna tabla guarda la posición: solo el resultado y la distancia');
select tests.actuar('admin_tenant', 'a');
select is((api.fijar_geocerca(tests.id('sede-a1'), 'poligono',
  '[[-3.7040,40.4165],[-3.7030,40.4165],[-3.7030,40.4175],[-3.7040,40.4175],[-3.7040,40.4165]]', null, null, null, 'avisar')) ->> 'version', '3', 'se pasa a «avisar»');
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1, tests.id('e-g5'), now(), jsonb_build_object('precision_m', 9, 'pos_commit', tests.commit(tests.id('e-g5'), 40.4200, -3.7035, 9))),
  null, '{"posicion": {"lat": 40.4200, "lon": -3.7035, "precision_m": 9}}')) ->> 'estado', 'creado', 'fuera con «avisar»: entra');
select is((select avisos from fich.verificacion where event_id = tests.id('e-g5')), array['fuera_de_geocerca'], 'con el aviso guardado');

-- ===========================================================================================
-- 9. Foto de evidencia
-- ===========================================================================================
select tests.politica('{"foto_fichaje_pct": 100}', null);
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'sesion_app', 1, tests.id('e-f0')),
  null, '{"posicion": {"lat": 40.4170, "lon": -3.7035, "precision_m": 9}}')) ->> 'estado', 'creado', 'sin foto, con foto sistemática y sin «exigir»: entra con aviso');
select is((select avisos from fich.verificacion where event_id = tests.id('e-f0')), array['falta_foto'], 'el aviso es falta_foto');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1, tests.id('e-f1')), null,
  jsonb_build_object('foto', jsonb_build_object('ruta', 'otra/ruta.jpg', 'sha256', repeat('a', 64), 'bytes', 100)))) ->> 'motivo', 'foto_no_valida', 'una ruta que no es del cliente y la sede se rechaza');
reset role;
insert into fich.foto_subida (tenant_id, ruta, sha256, bytes, subida_por)
  values (tests.id('tenant-a'), tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-f2') || '.jpg', repeat('b', 64), 4096, tests.id('user-operario-a'));
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1, tests.id('e-f9')), null,
  jsonb_build_object('foto', jsonb_build_object('ruta', tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-f9') || '.jpg',
                                                 'sha256', repeat('c', 64), 'bytes', 100)))) ->> 'motivo', 'foto_no_verificada',
  'una foto que el servidor no ha recibido y verificado se rechaza');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1, tests.id('e-f8')), null,
  jsonb_build_object('foto', jsonb_build_object('ruta', tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-f2') || '.jpg',
                                                 'sha256', repeat('b', 64), 'bytes', 4097)))) ->> 'motivo', 'foto_no_valida',
  'y una ruta de otro evento no sirve');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1, tests.id('e-f2')), null,
  jsonb_build_object('foto', jsonb_build_object('ruta', tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-f2') || '.jpg',
                                                 'sha256', repeat('b', 64), 'bytes', 4096)))) ->> 'estado', 'creado', 'con la foto ligada al evento: entra');
select is((select sha256 from fich.foto where event_id = tests.id('e-f2')), repeat('b', 64), 'con su huella SHA-256');
select is((select motivo from fich.foto where event_id = tests.id('e-f2')), 'sistematica', 'y su motivo');
select tests.politica('{"foto_fichaje_pct": 100, "foto_exigir": true}');
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'sesion_app', 1, tests.id('e-f3')), null, '{"posicion": {"lat": 40.4170, "lon": -3.7035, "precision_m": 9}}')) ->> 'motivo', 'foto_obligatoria', 'con «exigir» y sin foto, se rechaza');
reset role;
select is(fich.foto_requerida(tests.id('x'), 0), false, 'con 0 % nunca se pide foto');
select is(fich.foto_requerida(tests.id('x'), 100), true, 'con 100 % siempre');
select is((select count(*) from generate_series(1, 400) i where fich.foto_requerida(md5(i::text)::uuid, 25)) between 60 and 140, true, 'y con 25 % se pide a una de cuatro, aproximadamente');
select tests.actuar('supervisor', 'a');
select is((select count(*) from fich.foto), 1::bigint, 'el supervisor ve las fotos de su sede');
select is((select count(*) from jsonb_array_elements(api.fichajes_con_evidencia(now() - interval '1 day', now() + interval '1 day', tests.id('sede-a1'))) e where e -> 'foto' ->> 'sha256' = repeat('b', 64)), 1::bigint, 'junto al fichaje, con su huella');
select is((select count(*) from jsonb_array_elements(api.fichajes_con_evidencia(now() - interval '1 day', now() + interval '1 day')) e where e ->> 'metodo' = 'sesion_app'), 6::bigint, 'la lista de fichajes trae el método verificado');
select tests.actuar('operario', 'a');
select is((select count(*) from fich.foto), 1::bigint, 'la persona ve su propia foto');
select tests.actuar('dispatcher', 'a');
select is((select count(*) from fich.foto), 0::bigint, 'el dispatcher no ve fotos');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from fich.foto), 1::bigint, 'el administrador sí');
select is(api.marcar_foto_borrada(tests.id('e-f2')), true, 'el administrador marca la foto como borrada');
select is((select count(*) from jsonb_array_elements(api.fichajes_con_evidencia(now() - interval '1 day', now() + interval '1 day', tests.id('sede-a1'))) e where e -> 'foto' ->> 'sha256' = repeat('b', 64)), 0::bigint, 'y deja de aparecer');

-- ===========================================================================================
-- 9b. Firma manuscrita, verificación de la huella en el servidor y purga de fotos (20261221000200)
-- ===========================================================================================
reset role;
select ok((select documento -> 'parametros' ? 'firma_fichaje' and documento -> 'parametros' ? 'firma_exigir' from l1.politica_version where nivel = 'plataforma' and version = 3),
  'la plantilla v3 añade la firma manuscrita configurable por cliente y sede');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'fich' and c.relkind = 'r' and not c.relrowsecurity), 0::bigint, 'las tablas nuevas también tienen RLS');
select tests.politica('{"foto_fichaje_pct": 0, "firma_fichaje": true}', null, '["firma_fichaje", "firma_exigir"]');
select tests.actuar('operario', 'a');
select is((api.config_fichaje()) -> 'firma', 'true'::jsonb, 'la configuración dice que se pide firma');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'sesion_app', 1, tests.id('e-s0')), null, '{"posicion": {"lat": 40.4170, "lon": -3.7035, "precision_m": 9}}')) ->> 'estado', 'creado',
  'sin firma y sin «exigir»: entra');
select is((select avisos from fich.verificacion where event_id = tests.id('e-s0')), array['falta_firma'], 'con el aviso falta_firma');
reset role;
insert into fich.foto_subida (tenant_id, ruta, sha256, bytes, subida_por)
  values (tests.id('tenant-a'), tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-s1') || '.firma.png', repeat('d', 64), 3000, tests.id('user-operario-a'));
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1, tests.id('e-s1')), null,
  jsonb_build_object('posicion', jsonb_build_object('lat', 40.4170, 'lon', -3.7035, 'precision_m', 9),
    'firma', jsonb_build_object('ruta', tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-s1') || '.firma.png', 'sha256', repeat('e', 64), 'bytes', 3000)))) ->> 'motivo',
  'firma_no_verificada', 'una firma cuya huella no es la que el servidor calculó se rechaza');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'salida', 'sesion_app', 1, tests.id('e-s1')), null,
  jsonb_build_object('posicion', jsonb_build_object('lat', 40.4170, 'lon', -3.7035, 'precision_m', 9),
    'firma', jsonb_build_object('ruta', tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-s1') || '.firma.png', 'sha256', repeat('d', 64), 'bytes', 3000)))) ->> 'estado',
  'creado', 'con la huella verificada, entra');
select is((select sha256 || ':' || ruta from fich.firma where event_id = tests.id('e-s1')), repeat('d', 64) || ':' || tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-s1') || '.firma.png', 'y la firma queda ligada al evento con su huella');
select is((select firma from fich.verificacion where event_id = tests.id('e-s1')), true, 'la verificación anota que hubo firma');
select tests.politica('{"firma_fichaje": true, "firma_exigir": true}', null, '["firma_fichaje", "firma_exigir"]');
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'sesion_app', 1, tests.id('e-s2')), null, '{"posicion": {"lat": 40.4170, "lon": -3.7035, "precision_m": 9}}')) ->> 'motivo', 'firma_obligatoria', 'con «exigir», sin firma se rechaza');
select tests.actuar('supervisor', 'a');
select is((select count(*) from fich.firma), 1::bigint, 'el supervisor ve las firmas de su sede');
select is((api.fichajes_con_evidencia(now() - interval '1 day', now() + interval '1 day', tests.id('sede-a1'))) @> ('[{"event_id": "' || tests.id('e-s1') || '"}]')::jsonb, true, 'la lista de fichajes la incluye');
select is((select count(*) from jsonb_array_elements(api.fichajes_con_evidencia(now() - interval '1 day', now() + interval '1 day', tests.id('sede-a1'))) e where e -> 'firma' ->> 'sha256' = repeat('d', 64)), 1::bigint, 'con su huella');
select tests.actuar('dispatcher', 'a');
select is((select count(*) from fich.firma), 0::bigint, 'el dispatcher no ve firmas');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from fich.firma), 0::bigint, 'otro cliente tampoco');

-- Registro de subidas (solo el rol de servicio)
reset role;
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'authenticated']) r
            where n.nspname = 'api' and p.proname in ('foto_registrar_subida', 'foto_purga_pendientes', 'foto_purga_confirmar') and has_function_privilege(r, p.oid, 'execute')), 0::bigint,
  'los usuarios no registran subidas ni gestionan la purga');
set local role service_role;
select is((api.foto_registrar_subida(tests.id('user-operario-a'), tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-r1') || '.jpg', repeat('a', 64), 1000)) ->> 'estado', 'registrada', 'se registra la subida de un trabajador de la sede');
select is((api.foto_registrar_subida(tests.id('user-operario-a'), tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-r1') || '.jpg', repeat('a', 64), 1000)) ->> 'estado', 'ya_registrada', 'repetirla es idempotente');
select throws_ok(format('select api.foto_registrar_subida(%L, %L, %L, 1000)', tests.id('user-operario-a'), tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-r1') || '.jpg', repeat('f', 64)), '23505', null, 'pero no con otra huella en la misma ruta');
select throws_ok(format('select api.foto_registrar_subida(%L, %L, %L, 1000)', tests.id('user-operario-a'), tests.id('tenant-a') || '/' || tests.id('sede-a2') || '/' || tests.id('e-r2') || '.jpg', repeat('a', 64)), '42501', null, 'un trabajador no sube a otra sede');
select throws_ok(format('select api.foto_registrar_subida(%L, %L, %L, 1000)', tests.id('user-operario-b'), tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-r3') || '.jpg', repeat('a', 64)), '42501', null, 'ni a otro cliente');
select is((api.foto_registrar_subida(tests.id('user-supervisor-a'), tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-r4') || '.jpg', repeat('a', 64), 1000)) ->> 'estado', 'registrada', 'la tableta (supervisor de la sede) sube por sus trabajadores');
select throws_ok(format('select api.foto_registrar_subida(%L, %L, %L, 300000)', tests.id('user-operario-a'), tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || tests.id('e-r5') || '.firma.png', repeat('a', 64)), '22023', null, 'una firma de más de 200 KB se rechaza');
reset role;

-- Purga por retención de cada cliente
select is(fich.programar_purga(), 'sin_pg_cron', 'sin pg_cron la programación no hace nada y lo dice');
select tests.politica('{"foto_retencion_dias": 7}', null);
reset role;
insert into fich.foto (tenant_id, event_id, worker_ref, sede_id, ruta, sha256, bytes, motivo, creada_en) values
  (tests.id('tenant-a'), tests.id('p-vieja'), tests.wr('tr-a1'), tests.id('sede-a1'), 'a/ruta-vieja', repeat('1', 64), 10, 'sistematica', now() - interval '10 days'),
  (tests.id('tenant-a'), tests.id('p-reciente'), tests.wr('tr-a1'), tests.id('sede-a1'), 'a/ruta-reciente', repeat('2', 64), 10, 'sistematica', now() - interval '3 days'),
  (tests.id('tenant-b'), tests.id('p-b-10d'), tests.wr('tr-b1'), tests.id('sede-b1'), 'b/ruta-10d', repeat('3', 64), 10, 'sistematica', now() - interval '10 days');
select is(fich.purgar_fotos_vencidas(), 1::int, 'la purga marca solo la de A (retención de 7 días) que ya tiene 10');
select is((select count(*) from fich.foto_purga where ruta in ('a/ruta-vieja')), 1::bigint, 'la vieja de A pasa a la cola de borrado');
select is((select count(*) from fich.foto_purga where ruta in ('a/ruta-reciente', 'b/ruta-10d')), 0::bigint, 'la reciente de A y la de B (retención de 30 días) se conservan');
select is((select count(*) from fich.foto_borrada where event_id = tests.id('p-vieja') and borrada_por = '00000000-0000-0000-0000-000000000000'), 1::bigint, 'y queda anotado que la borró el sistema');
select is(fich.purgar_fotos_vencidas(), 0::int, 'repetir la purga no repite nada');
set local role service_role;
select is(jsonb_array_length(api.foto_purga_pendientes()) >= 1, true, 'la función de borde ve lo pendiente');
select is(api.foto_purga_confirmar(tests.id('tenant-a'), tests.id('p-vieja')), true, 'y confirma al borrar el objeto');
select is(api.foto_purga_confirmar(tests.id('tenant-a'), tests.id('p-vieja')), false, 'una sola vez');
reset role;

-- ===========================================================================================
-- 10. Garantía mínima y política por sede
-- ===========================================================================================
select tests.politica('{"g_minimo": 1, "foto_fichaje_pct": 0, "foto_exigir": false}', null, '["g_minimo"]');
select tests.actuar('admin_tenant', 'a');
select is((l1.publicar_politica('{"valores": {"g_minimo": 3}}', tests.id('sede-a1'), clock_timestamp() + interval '1 millisecond')) ->> 'estado', 'publicada', 'la sede sube el grado mínimo (delegado)');
select tests.actuar('operario', 'a');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'qr_dinamico', 2, gen_random_uuid(), now()), null, '{}')) ->> 'motivo', 'qr_canje_no_valido', 'primero la prueba del método');
select is((api.fichar(tests.ev(tests.wr('tr-a1'), 'entrada', 'sesion_app', 1, gen_random_uuid(), now()), null, '{"posicion": {"lat": 40.4170, "lon": -3.7035, "precision_m": 9}}')) ->> 'motivo', 'garantia_insuficiente',
  'un fichaje de grado 2 en una sede que pide 3 se rechaza');
select tests.actuar('admin_tenant', 'a');
select is((api.politica_fichaje(tests.id('sede-a1'))) -> 'valores' ->> 'g_minimo', '3', 'la consola lee el valor efectivo de la sede');
select is((api.politica_fichaje(tests.id('sede-a1'))) -> 'origen' ->> 'g_minimo', 'sede', 'con su origen');
select is((api.politica_fichaje(tests.id('sede-a2'))) -> 'valores' ->> 'g_minimo', '1', 'otra sede no cambia');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.publicar_politica('{"valores": {}}')$$, '42501', null, 'el supervisor no publica política');

-- ===========================================================================================
-- 11. Aislamiento entre clientes
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from fich.verificacion), 0::bigint, 'B no ve las verificaciones de A');
select is((select count(*) from fich.foto where ruta not like 'b/%'), 0::bigint, 'ni sus fotos');
select is((select count(*) from fich.geocerca_sede), 0::bigint, 'ni sus geocercas');
select is(jsonb_array_length(api.fichajes_con_evidencia(now() - interval '1 day', now() + interval '1 day')), 0, 'ni su lista de fichajes');
select is((api.politica_fichaje()) -> 'valores' ->> 'g_minimo', '1', 'y B tiene su propia política, sin la de A');
select tests.actuar('operario', 'b');
select throws_ok(format('select api.fichar(%L)', tests.ev(tests.wr('tr-a1'), 'entrada', 'sesion_app', 1)), '42501', null, 'B no ficha con un trabajador de A');

-- ===========================================================================================
-- 12. Storage: cubo y política por cliente (con un Storage imitado)
-- ===========================================================================================
reset role;
create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean not null default false);
create table storage.objects (bucket_id text not null, name text not null, owner uuid);
alter table storage.objects enable row level security;
select fich.instalar_politicas_storage();
select is((select count(*) from storage.buckets where id = 'fichaje-fotos' and not public), 1::bigint, 'el cubo fichaje-fotos es privado');
select is((select count(*) from pg_policies where schemaname = 'storage' and policyname like 'fichaje_fotos_%'), 1::bigint, 'y solo tiene política de lectura: los clientes no suben directamente (D-FICH-14)');
select tests.actuar('operario', 'a');
select is(fich.ruta_foto_ok(tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || gen_random_uuid() || '.jpg', true), true, 'el operario sube a la carpeta de su cliente y su sede');
select is(fich.ruta_foto_ok(tests.id('tenant-b') || '/' || tests.id('sede-b1') || '/' || gen_random_uuid() || '.jpg', true), false, 'pero no a la de otro cliente');
select is(fich.ruta_foto_ok(tests.id('tenant-a') || '/' || tests.id('sede-a2') || '/' || gen_random_uuid() || '.jpg', true), false, 'ni a la de otra sede');
select is(fich.ruta_foto_ok(tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || gen_random_uuid() || '.jpg', false), false, 'el operario no lee una foto que no es suya');
select tests.actuar('supervisor', 'a');
select is(fich.ruta_foto_ok(tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || gen_random_uuid() || '.jpg', false), true, 'el supervisor de la sede lee las fotos de su sede');
select tests.actuar('supervisor', 'b');
select is(fich.ruta_foto_ok(tests.id('tenant-a') || '/' || tests.id('sede-a1') || '/' || gen_random_uuid() || '.jpg', false), false, 'el de otro cliente no');
select * from finish();
