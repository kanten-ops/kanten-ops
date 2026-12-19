-- Rondas de vigilancia e inspección (20261231000100). Cubre estructura (tenant_id, RLS, solo lectura, permisos), puerta de módulo,
-- puntos con los cuatro métodos de lectura (placa NFC por la vía firmada, QR fijo, QR dinámico, manual con foto y geocerca), rutas,
-- programaciones y su generación, ejecución con orden, tiempos, geocerca, dispositivo y garantía, alertas, cierre y vencimiento,
-- reapertura de lo hecho sin red, incidencias, informes con huella anclada y su manipulación, enlace público con limitación de
-- frecuencia y aislamiento entre dos clientes. Todo sintético.
begin;
select no_plan();
\ir fixtures/rondas.sql
\ir fixtures/vectores_sdm.sql

select set_config('ops.kek_sdm', repeat('00', 32), true);
select dispositivos.importar_maestra(tests.id('tenant-a'), 1, (select clave from vec_maestra where tenant = 'a'));
select dispositivos.importar_maestra(tests.id('tenant-b'), 1, (select clave from vec_maestra where tenant = 'b'));
insert into dispositivos.placa (id, tenant_id, uid, sede_id, version_maestra, estado, estado_tras_provision) values
  (tests.id('placa-a1'), tests.id('tenant-a'), '\x04a10000000001', tests.id('sede-a1'), 1, 'activa', 'activa'),
  (tests.id('placa-a2'), tests.id('tenant-a'), '\x04a10000000002', tests.id('sede-a1'), 1, 'activa', 'activa'),
  (tests.id('placa-a3'), tests.id('tenant-a'), '\x04a10000000003', tests.id('sede-a1'), 1, 'reserva', 'reserva'),
  (tests.id('placa-b1'), tests.id('tenant-b'), '\x04b10000000001', tests.id('sede-b1'), 1, 'activa', 'activa');

-- ===========================================================================================
-- 1. Estructura
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'ron' and c.relkind = 'r' and c.relname <> 'intento_publico'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de ron lleva tenant_id (salvo el contador anónimo)');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'ron' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'toda tabla de ron tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'ron' and c.relkind = 'r' and c.relname <> 'intento_publico' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  0::bigint, 'toda tabla de ron tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'ron' and p.polcmd <> 'r'), 0::bigint, 'las políticas de ron son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'ron' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint, 'nadie de la API escribe en las tablas de ron');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname in ('ron', 'api') and c.relkind in ('r', 'v') and c.relname like '%ron%' and has_table_privilege('anon', c.oid, 'select')
               or n.nspname = 'ron' and c.relkind = 'r' and has_table_privilege('anon', c.oid, 'select')), 0::bigint, 'anon no lee ninguna tabla ni vista de ron');
select is((select array_agg(p.proname order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'pub_rondas', 'ron') and has_function_privilege('anon', p.oid, 'execute') and (p.proname like 'ron\_%' or n.nspname in ('pub_rondas', 'ron'))),
  array['archivo', 'informe']::name[], 'anon solo ejecuta las dos funciones de pub_rondas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where (n.nspname in ('pub_rondas', 'ron') or n.nspname = 'api' and p.proname like 'ron\_%') and has_function_privilege('public', p.oid, 'execute')), 0::bigint,
  'public no ejecuta nada de ron, pub_rondas ni de las funciones ron_ de api');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('ron', 'pub_rondas') and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint,
  'toda función SECURITY DEFINER de ron y pub_rondas fija su search_path');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'api' and c.relname like 'ron\_%' and c.relkind = 'v' and coalesce(c.reloptions @> array['security_invoker=true'], false) is not true), 0::bigint,
  'toda vista ron_ es security_invoker');
select is((select array_agg(p.proname order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'ron' and has_function_privilege('ops_borde', p.oid, 'execute') and p.proname = 'borde_leer_punto'), array['borde_leer_punto']::name[],
  'el servicio de confianza ejecuta la lectura de placa');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'ron' and p.proname = 'borde_leer_punto' and has_function_privilege('authenticated', p.oid, 'execute')), 0::bigint,
  'y la API no la ejecuta: la placa solo se verifica por la vía firmada');
select ok((select modulo is not null from core.modulo_catalogo where modulo = 'rondas' and clase = 'funcional'), 'el catálogo trae el módulo rondas');

-- ===========================================================================================
-- 2. Puerta de módulo
-- ===========================================================================================
reset role;
delete from core.modulo_tenant where tenant_id = tests.id('tenant-a') and modulo = 'rondas';
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.ron_guardar_punto(gen_random_uuid(), tests.id('sede-a1'), 'X', null, 'qr_fijo', 1, null, null, null, null, null, false, false, false, null, false, true)$$,
  '42501', 'Módulo no contratado: rondas', 'sin el módulo no se crea nada');
reset role;
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'rondas', true);

-- ===========================================================================================
-- 3. Puntos, ruta y programación
-- ===========================================================================================
select tests.actuar('supervisor', 'a');
select is((api.ron_guardar_punto(tests.id('p-qr'), tests.id('sede-a1'), 'Entrada principal', tests.id('zona-a1'), 'qr_fijo', 1, 40.416775, -3.703790, 50,
            'Foto del cartel', '[{"id":"t1","texto":"Puerta cerrada","obligatoria":true}]', false, false, false, null, false, true)) ->> 'codigo', 'PC-0001', 'el primer punto es PC-0001');
select is((api.ron_guardar_punto(tests.id('p-nfc'), tests.id('sede-a1'), 'Cuadro eléctrico', null, 'nfc_sdm', 2, null, null, null, null, '[]', false, false, true, null, true, true)) ->> 'codigo',
  'PC-0002', 'el segundo, PC-0002');
select api.ron_guardar_punto(tests.id('p-dyn'), tests.id('sede-a1'), 'Almacén', null, 'qr_dinamico', 3, null, null, null, null, '[]', false, false, false, null, false, true);
select api.ron_guardar_punto(tests.id('p-man'), tests.id('sede-a1'), 'Terraza', null, 'manual_foto', 4, 40.416775, -3.703790, 60, null, '[]', false, false, false, null, false, true);
select api.ron_guardar_punto(tests.id('p-nfc2'), tests.id('sede-a1'), 'Sala de máquinas', null, 'nfc_sdm', 5, null, null, null, null, '[]', false, false, false, null, false, true);
select is((api.ron_guardar_punto(tests.id('p-qr'), tests.id('sede-a1'), 'Entrada principal (editada)', tests.id('zona-a1'), 'qr_fijo', 1, 40.416775, -3.703790, 50, null, '[{"id":"t1","texto":"Puerta cerrada","obligatoria":true}]', false, false, false, null, false, true)) ->> 'creado',
  'false', 'repetir el identificador edita sin duplicar');
select throws_ok($$select api.ron_guardar_punto(gen_random_uuid(), tests.id('sede-a1'), 'Mal', null, 'inventado', 1, null, null, null, null, '[]', false, false, false, null, false, true)$$,
  '22023', 'Datos del punto no válidos', 'un método inventado se rechaza');
select throws_ok($$select api.ron_guardar_punto(gen_random_uuid(), tests.id('sede-a2'), 'Otra sede', null, 'qr_fijo', 1, null, null, null, null, '[]', false, false, false, null, false, true)$$,
  '42501', null, 'el supervisor de A1 no crea puntos en A2');
select throws_ok($$select api.ron_guardar_punto(gen_random_uuid(), tests.id('sede-a1'), 'Zona ajena', tests.id('zona-b1'), 'qr_fijo', 1, null, null, null, null, '[]', false, false, false, null, false, true)$$,
  '22023', null, 'una zona de otro cliente no vale');
select is(api.ron_asignar_placa(tests.id('p-nfc'), tests.id('placa-a1')), true, 'se asigna la placa a un punto');
select throws_ok(format($$select api.ron_asignar_placa(%L, %L)$$, tests.id('p-nfc2'), tests.id('placa-a1')), '22023', 'Esa placa ya sirve a otro punto', 'una placa no sirve a dos puntos');
select throws_ok(format($$select api.ron_asignar_placa(%L, %L)$$, tests.id('p-nfc2'), tests.id('placa-a3')), '22023', null, 'una placa en reserva no se asigna');
select throws_ok(format($$select api.ron_asignar_placa(%L, %L)$$, tests.id('p-nfc2'), tests.id('placa-b1')), '42501', null, 'la placa de otro cliente no se ve');
select is(api.ron_asignar_placa(tests.id('p-nfc2'), tests.id('placa-a2')), true, 'la segunda placa, al segundo punto');
select is((api.ron_codigo_punto(tests.id('p-qr'))) ->> 'qr_fijo' ~ '^KRP1\.PC-0001\.1\.[0-9a-f]{16}$', true, 'el código del QR fijo tiene el formato esperado');
select is((select count(*) from api.ron_puntos), 5::bigint, 'el supervisor ve sus cinco puntos');
select is((select count(*) from information_schema.columns where table_schema = 'api' and table_name = 'ron_puntos' and column_name like 'qr_secreto%'), 0::bigint, 'el secreto del QR no sale por la vista');

select tests.actuar('operario', 'a');
select is((select count(*) from api.ron_puntos), 0::bigint, 'el operario no lee la lista de puntos (la recibe dentro de su ronda)');
select throws_ok($$select api.ron_guardar_punto(gen_random_uuid(), tests.id('sede-a1'), 'Op', null, 'qr_fijo', 1, null, null, null, null, '[]', false, false, false, null, false, true)$$,
  '42501', null, 'un operario no crea puntos');

select tests.actuar('supervisor', 'a');
select api.ron_guardar_ruta(tests.id('r-1'), tests.id('sede-a1'), 'Ronda nocturna', 'Cuatro puntos', true, 60, true, jsonb_build_array(
  jsonb_build_object('punto', tests.id('p-qr'), 'obligatorio', true),
  jsonb_build_object('punto', tests.id('p-nfc'), 'obligatorio', true, 'min_s', 30, 'max_s', 900),
  jsonb_build_object('punto', tests.id('p-dyn'), 'obligatorio', true),
  jsonb_build_object('punto', tests.id('p-man'), 'obligatorio', false)));
select is((select count(*) from api.ron_ruta_puntos where ruta_id = tests.id('r-1')), 4::bigint, 'la ruta tiene sus cuatro puntos');
select is((api.ron_guardar_ruta(tests.id('r-1'), tests.id('sede-a1'), 'Ronda nocturna', 'Cuatro puntos', true, 60, true, jsonb_build_array(
  jsonb_build_object('punto', tests.id('p-qr')), jsonb_build_object('punto', tests.id('p-nfc'), 'min_s', 30, 'max_s', 900),
  jsonb_build_object('punto', tests.id('p-dyn')), jsonb_build_object('punto', tests.id('p-man'), 'obligatorio', false)))) ->> 'version', '2', 'guardar de nuevo sube la versión de la ruta');
select throws_ok($$select api.ron_guardar_ruta(gen_random_uuid(), tests.id('sede-a1'), 'Vacía', null, true, 60, true, '[]')$$, '22023', null, 'una ruta sin puntos no vale');
select api.ron_guardar_ruta(tests.id('r-2'), tests.id('sede-a1'), 'Ronda libre', null, false, 30, true, jsonb_build_array(
  jsonb_build_object('punto', tests.id('p-qr')), jsonb_build_object('punto', tests.id('p-nfc2'))));

-- Programación: horas fijas todos los días, asignada a una persona. Genera las rondas de los próximos días que no hayan vencido.
select is(((api.ron_guardar_programacion(tests.id('pr-1'), tests.id('r-2'), 'Cada 6 horas', 'cada_n_min', 360, '00:00', '23:59', '{}', '{1,2,3,4,5,6,7}', 60, null, null,
            'persona', tests.wr('tr-a1'), null, current_date, null, true)) ->> 'generadas')::int > 0, true, 'la programación genera rondas');
select is((select count(*) > 0 from api.ron_rondas where programacion_id = tests.id('pr-1')), true, 'y se ven como instancias');
select is((select count(*) from api.ron_rondas where programacion_id = tests.id('pr-1')),
  (select count(*) from ron.ronda where programacion_id = tests.id('pr-1')), 'sin duplicados');
reset role;
select is((select count(*) from (select inicio_previsto from ron.ronda where programacion_id = tests.id('pr-1') group by 1 having count(*) > 1) d), 0::bigint, 'cada hora prevista una sola vez');
select is(ron.generar_programacion((select p from ron.programacion p where p.id = tests.id('pr-1')), current_date + 3), 0, 'generar de nuevo no duplica nada');
select is((select count(*) from ron.ronda where programacion_id = tests.id('pr-1') and fin_previsto < now()), 0::bigint, 'no se generan rondas ya vencidas');
select is((select count(*) from ron.ronda where programacion_id = tests.id('pr-1') and worker_ref = tests.wr('tr-a1')), (select count(*) from ron.ronda where programacion_id = tests.id('pr-1')),
  'todas quedan asignadas a la persona');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.ron_guardar_programacion(gen_random_uuid(), tests.id('r-2'), 'Mala', 'horas_fijas', null, null, null, '{}', '{1}', 60, null, null, 'abierta', null, null, current_date, null, true)$$,
  '23514', null, 'horas fijas sin horas se rechaza');

-- ===========================================================================================
-- 4. Ronda completa, en orden, con los cuatro métodos
-- ===========================================================================================
select api.ron_ronda_puntual(tests.id('ro-1'), tests.id('r-1'), now() - interval '5 minutes', 60, tests.wr('tr-a1'));
select is((select estado from api.ron_rondas where id = tests.id('ro-1')), 'programada', 'la ronda puntual queda programada');
select tests.actuar('operario', 'a');
select is((select count(*) from jsonb_array_elements(api.ron_mis_rondas(now() - interval '1 day', now() + interval '1 day')) e where e ->> 'id' = tests.id('ro-1')::text), 1::bigint,
  'aparece en la agenda del trabajador');
select is((select jsonb_array_length(e -> 'puntos') from jsonb_array_elements(api.ron_mis_rondas(now() - interval '1 day', now() + interval '1 day')) e where e ->> 'id' = tests.id('ro-1')::text),
  4, 'con los puntos de la copia de la ruta');
select tests.actuar_operario2();
select is((select count(*) from jsonb_array_elements(api.ron_mis_rondas(now() - interval '1 day', now() + interval '1 day')) e where e ->> 'id' = tests.id('ro-1')::text), 0::bigint,
  'otro operario no ve la ronda de su compañero');
select throws_ok(format($$select api.ron_iniciar(%L)$$, tests.id('ro-1')), '42501', 'Esta ronda no es tuya', 'ni la inicia');
select tests.actuar('operario', 'a');
-- 4.1 QR fijo
select is((api.ron_leer_punto(tests.id('l-1'), tests.id('ro-1'), null, 'qr_fijo', 'KRP1.PC-0001.1.0000000000000000', now() - interval '4 minutes', 40.416775, -3.703790, 10, null, '[]', null, null, null)) ->> 'motivo',
  'qr_no_valido', 'un QR con la firma mal puesta se rechaza');
reset role;
select tests.guardar('qr1', ron.codigo_fijo((select p from ron.punto p where p.id = tests.id('p-qr'))));
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('l-2'), tests.id('ro-1'), null, 'qr_fijo', tests.v('qr1'), now() - interval '4 minutes', 40.416775, -3.703790, 10, 'Todo bien', '[{"id":"t1","hecha":false}]', null, null, null)) ->> 'motivo',
  'tareas_obligatorias', 'falta marcar la tarea obligatoria del punto');
select is((api.ron_leer_punto(tests.id('l-3'), tests.id('ro-1'), null, 'qr_fijo', tests.v('qr1'), now() - interval '4 minutes', 40.416775, -3.703790, 10, 'Todo bien', '[{"id":"t1","hecha":true}]', null, null, null)) ->> 'estado',
  'aceptada', 'el QR fijo bien firmado y con la tarea hecha se acepta');
select is((select estado from api.ron_rondas where id = tests.id('ro-1')), 'en_curso', 'la primera lectura puso la ronda en curso');
select is((api.ron_leer_punto(tests.id('l-3'), tests.id('ro-1'), null, 'qr_fijo', tests.v('qr1'), now() - interval '4 minutes', 40.416775, -3.703790, 10, 'Todo bien', '[{"id":"t1","hecha":true}]', null, null, null)) ->> 'repetido',
  'true', 'reenviar la misma lectura no duplica');
select is((api.ron_leer_punto(tests.id('l-4'), tests.id('ro-1'), null, 'qr_fijo', tests.v('qr1'), now() - interval '4 minutes', 40.416775, -3.703790, 10, null, '[{"id":"t1","hecha":true}]', null, null, null)) ->> 'motivo',
  'punto_ya_leido', 'el mismo punto otra vez no cuenta dos veces');
reset role;
select is((select grado from ron.lectura where id = tests.id('l-3')), 3::smallint, 'QR fijo dentro de la geocerca: garantía 3 (2 del método y 1 de la geocerca)');
select is((select geocerca from ron.lectura where id = tests.id('l-3')), 'dentro', 'la geocerca se decide en el servidor');
select is((select count(*) from information_schema.columns where table_schema = 'ron' and table_name = 'lectura' and column_name in ('latitud', 'longitud', 'lat', 'lon')), 0::bigint,
  'no se guarda ninguna coordenada de quien hace la ronda');
select is((select metodo_declarado || '/' || g_level_declarado || '/' || event_type from ledger.evento where tenant_id = tests.id('tenant-a') and event_id = tests.id('l-3')),
  'qr_fijo/3/ronda.punto', 'la lectura está en el libro con su método y su garantía');
-- 4.2 Placa NFC por la vía firmada
select is((tests.nfc('operario-a', tests.id('l-5'), tests.id('ro-1'), null, 'a1_e1_c1', now() - interval '3 minutes')) ->> 'estado', 'aceptada', 'la placa NFC verificada se acepta');
select is((select grado || '/' || geocerca from ron.lectura where id = tests.id('l-5')), '4/desconocida', 'NFC sin posición: garantía 4 y ubicación no confirmada');
select is((tests.nfc('operario-a', tests.id('l-6'), tests.id('ro-1'), null, 'a1_e1_c1', now() - interval '3 minutes')) ->> 'motivo', 'contador_repetido',
  'el mismo mensaje de placa con otro identificador es un contador ya visto');
select is((tests.nfc('operario-a', tests.id('l-8'), tests.id('ro-1'), null, 'b1_con_maestra_a', now() - interval '2 minutes')) ->> 'motivo', 'placa_no_valida', 'un mensaje que no verifica se rechaza');
select is((tests.nfc('operario-a', tests.id('l-5'), tests.id('ro-1'), null, 'a1_e1_c1', now())) ->> 'repetido', 'true', 'reintentar la lectura NFC ya resuelta devuelve lo mismo');
select is((select count(*) from ron.alerta where tenant_id = tests.id('tenant-a') and tipo = 'lectura_rechazada'), 4::bigint, 'las lecturas rechazadas dejan su alerta (QR mal firmado, tarea, contador y mensaje)');
-- 4.3 QR dinámico
select tests.guardar('dyn1', ron.codigo_dinamico((select p from ron.punto p where p.id = tests.id('p-dyn')), (floor(extract(epoch from now() - interval '1 minute') / 120) * 120)::bigint));
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('l-9'), tests.id('ro-1'), null, 'qr_dinamico', tests.v('dyn1'), now() - interval '1 minute', null, null, null, null, '[]', null, null, null)) ->> 'estado',
  'aceptada', 'el QR dinámico de la ventana se acepta');
select is((api.ron_leer_punto(tests.id('l-10'), tests.id('ro-1'), null, 'qr_dinamico', tests.v('dyn1'), now() - interval '1 minute', null, null, null, null, '[]', null, null, null)) ->> 'motivo',
  'qr_ya_usado', 'el mismo QR dinámico no se usa dos veces');
reset role;
select is((select grado from ron.lectura where id = tests.id('l-9')), 3::smallint, 'QR dinámico sin geocerca evaluable: garantía 3');
-- 4.4 Manual con foto y geocerca
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('l-11'), tests.id('ro-1'), tests.id('p-man'), 'manual_foto', null, now(), 40.416775, -3.703790, 10, null, '[]', null, null, null)) ->> 'motivo',
  'foto_obligatoria', 'la lectura manual exige foto');
select is((api.ron_leer_punto(tests.id('l-12'), tests.id('ro-1'), tests.id('p-man'), 'manual_foto', null, now(), 40.5, -3.9, 10, null, '[]', jsonb_build_object('b64', tests.jpg('m1')), null, null)) ->> 'motivo',
  'fuera_de_geocerca', 'y estar dentro de la geocerca');
select is((api.ron_leer_punto(tests.id('l-13'), tests.id('ro-1'), tests.id('p-man'), 'manual_foto', null, now(), 40.416775, -3.703790, 10, 'Hecho', '[]', jsonb_build_object('b64', tests.jpg('m2')), null, null)) ->> 'estado',
  'aceptada', 'manual con foto y dentro de la geocerca se acepta');
select is((select estado from api.ron_rondas where id = tests.id('ro-1')), 'completada', 'con todos los puntos resueltos la ronda se cierra sola como completada');
reset role;
select is((select grado from ron.lectura where id = tests.id('l-13')), 2::smallint, 'manual con foto dentro: garantía 2');
select is((select cierre_causa from ron.ronda where id = tests.id('ro-1')), 'automatico', 'cierre automático');
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-1') and tipo in ('ronda_incompleta', 'punto_fuera_de_orden', 'ronda_no_iniciada')), 0::bigint, 'una ronda en orden no genera alertas de orden ni de cierre');
select throws_ok($$update ron.ronda set estado = 'en_curso' where id = tests.id('ro-1')$$, '42501', null, 'una ronda cerrada no se reabre a mano');
select throws_ok($$update ron.lectura set nota = 'x' where id = tests.id('l-3')$$, '42501', null, 'una lectura no se modifica');
select throws_ok($$delete from ron.lectura where id = tests.id('l-3')$$, '42501', null, 'ni se borra');

-- ===========================================================================================
-- 5. Ronda con un punto omitido, lectura fuera de orden e intervalos
-- ===========================================================================================
select tests.actuar('supervisor', 'a');
select api.ron_ronda_puntual(tests.id('ro-2'), tests.id('r-1'), now() - interval '3 minutes', 60, tests.wr('tr-a1'));
select tests.actuar('operario', 'a');
select is((api.ron_iniciar(tests.id('ro-2'), now() - interval '170 seconds')) ->> 'estado', 'en_curso', 'la persona inicia la ronda');
select is((tests.nfc('operario-a', tests.id('m-1'), tests.id('ro-2'), null, 'a1_e1_c2', now() - interval '165 seconds')) ->> 'estado', 'aceptada', 'se lee primero el punto 2 (placa)');
reset role;
select is((select marcas from ron.lectura where id = tests.id('m-1')), array['ubicacion_no_confirmada', 'fuera_de_orden', 'intervalo_corto']::text[], 'queda marcada fuera de orden y por debajo del tiempo mínimo desde el inicio');
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-2') and tipo = 'punto_fuera_de_orden'), 1::bigint, 'alerta de orden incorrecto');
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-2') and tipo = 'intervalo_corto'), 1::bigint, 'alerta de tiempo por debajo del mínimo');
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('m-2'), tests.id('ro-2'), null, 'qr_fijo', tests.v('qr1'), now() - interval '1 minute', 40.416775, -3.703790, 10, null, '[{"id":"t1","hecha":true}]', null, null, null)) ->> 'estado',
  'aceptada', 'luego el punto 1');
select is((api.ron_saltar(tests.id('s-1'), tests.id('ro-2'), tests.id('p-dyn'), 'Almacén cerrado con llave', null)) ->> 'ronda_estado', 'en_curso', 'se salta un punto con su motivo');
select throws_ok(format($$select api.ron_saltar(%L, %L, %L, 'otra vez', null)$$, tests.id('s-2'), tests.id('ro-2'), tests.id('p-dyn')), '22023', null, 'un punto saltado no se salta dos veces');
select is((api.ron_cerrar(tests.id('ro-2'))) ->> 'estado', 'incompleta', 'cerrar con un obligatorio sin leer deja la ronda incompleta');
select is((api.ron_cerrar(tests.id('ro-2'))) ->> 'repetido', 'true', 'cerrar dos veces no cambia nada');
reset role;
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-2') and tipo = 'ronda_incompleta'), 1::bigint, 'alerta de ronda incompleta');
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-2') and tipo = 'punto_no_leido'), 0::bigint, 'el punto saltado con motivo no es un punto no leído');
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-2') and tipo = 'salto_justificado'), 1::bigint, 'y el salto justificado queda a revisión');

-- Punto obligatorio sin lectura: alerta por punto no leído al cerrar.
select tests.actuar('supervisor', 'a');
select api.ron_ronda_puntual(tests.id('ro-3'), tests.id('r-1'), now() - interval '2 minutes', 60, tests.wr('tr-a1'));
select tests.actuar('operario', 'a');
select api.ron_leer_punto(tests.id('n-1'), tests.id('ro-3'), null, 'qr_fijo', tests.v('qr1'), now() - interval '1 minute', 40.416775, -3.703790, 10, null, '[{"id":"t1","hecha":true}]', null, null, null);
select is((api.ron_cerrar(tests.id('ro-3'))) ->> 'estado', 'incompleta', 'una ronda con tres obligatorios sin leer termina incompleta');
reset role;
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-3') and tipo = 'punto_no_leido'), 2::bigint, 'una alerta por cada obligatorio sin leer');

-- ===========================================================================================
-- 6. Geocerca, dispositivo y garantía como política del cliente
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.ron_guardar_ajuste('exigir', 100, 'avisar', 0, false, true, 10, 15, 12, 120, 'avisos@prueba.invalid, jefe@prueba.invalid', 'Seguridad Ejemplo', '#112233', false, true), true, 'el administrador guarda los ajustes');
select throws_ok($$select api.ron_guardar_ajuste('exigir', 100, 'avisar', 0, false, true, 10, 15, 12, 120, 'no-es-un-correo', null, '#112233', false, true)$$, '22023', null, 'un correo mal escrito se rechaza');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.ron_guardar_ajuste('off', 100, 'off', 0, false, true, 10, 15, 12, 120, null, null, '#112233', false, true)$$, '42501', null, 'el supervisor no cambia los ajustes');
select api.ron_ronda_puntual(tests.id('ro-4'), tests.id('r-1'), now() - interval '2 minutes', 60, tests.wr('tr-a1'));
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('g-1'), tests.id('ro-4'), null, 'qr_fijo', tests.v('qr1'), now() - interval '1 minute', 41.0, -3.7, 10, null, '[{"id":"t1","hecha":true}]', null, null, null)) ->> 'motivo',
  'fuera_de_geocerca', 'con la geocerca en «exigir» una lectura fuera se rechaza');
select is((api.ron_leer_punto(tests.id('g-2'), tests.id('ro-4'), null, 'qr_fijo', tests.v('qr1'), now() - interval '1 minute', null, null, null, null, '[{"id":"t1","hecha":true}]', null, null, null)) ->> 'motivo',
  'ubicacion_no_confirmada', 'y también la que no trae posición');
select tests.actuar('admin_tenant', 'a');
select api.ron_guardar_ajuste('avisar', 100, 'avisar', 0, false, true, 10, 15, 12, 120, 'avisos@prueba.invalid', 'Seguridad Ejemplo', '#112233', false, true);
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('g-3'), tests.id('ro-4'), null, 'qr_fijo', tests.v('qr1'), now() - interval '1 minute', 41.0, -3.7, 10, null, '[{"id":"t1","hecha":true}]', null, null, null)) ->> 'estado',
  'aceptada', 'con «avisar» se acepta y se marca');
reset role;
select is((select marcas from ron.lectura where id = tests.id('g-3')), array['fuera_de_geocerca', 'dispositivo_no_vinculado']::text[], 'fuera de la geocerca y desde un dispositivo no vinculado');
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-4') and tipo in ('fuera_de_geocerca', 'dispositivo_no_vinculado')), 2::bigint, 'dos alertas');
select ok((select count(*) from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'ronda_alerta' and estado = 'en_cola') > 0, 'los avisos quedan en la cola de avisos, en espera');
select is((select count(*) from avisos.cola where tenant_id = tests.id('tenant-b')), 0::bigint, 'nada se encola para el otro cliente');
-- Dispositivo vinculado: el registrado y activo cuenta.
insert into dispositivos.dispositivo (id, tenant_id, tipo, sede_id, usuario_id, clave_publica, huella)
  values (tests.id('disp-a1'), tests.id('tenant-a'), 'movil_personal', tests.id('sede-a1'), tests.id('user-operario-a'), tests.spki(1), sha256('\x01'::bytea));
select tests.actuar('supervisor', 'a');
select api.ron_ronda_puntual(tests.id('ro-5'), tests.id('r-2'), now() - interval '2 minutes', 60, tests.wr('tr-a1'));
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('d-1'), tests.id('ro-5'), null, 'qr_fijo', tests.v('qr1'), now() - interval '1 minute', 40.416775, -3.703790, 10, null, '[{"id":"t1","hecha":true}]', null, null, tests.id('disp-a1'))) ->> 'estado',
  'aceptada', 'lectura desde el dispositivo registrado');
reset role;
select is((select dispositivo_vinculado from ron.lectura where id = tests.id('d-1')), true, 'queda marcada como vinculada');
select is((select count(*) from ron.alerta where clave = 'lectura:' || tests.id('d-1') || ':dispositivo'), 0::bigint, 'sin alerta de dispositivo');
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-5') and tipo = 'dispositivo_no_vinculado'), 0::bigint, 'ni por ronda');

-- La alerta de dispositivo no vinculado se agrupa por ronda (D-RON-22): otra lectura de la misma ronda no suma alerta ni aviso.
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-4') and tipo = 'dispositivo_no_vinculado'), 1::bigint, 'una alerta de dispositivo en la ronda');
select tests.guardar('avisos0', (select count(*)::text from avisos.cola where tenant_id = tests.id('tenant-a')));
select is(ron.alertar(tests.id('tenant-a'), (select sede_id from ron.ronda where id = tests.id('ro-4')), tests.id('ro-4'), null, null, 'dispositivo_no_vinculado', 'alerta',
  'lectura:' || tests.id('g-otra') || ':dispositivo', '{}', 'Otra lectura desde un dispositivo no vinculado'), null::bigint, 'otra lectura sin dispositivo vinculado en la misma ronda no crea otra alerta');
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-4') and tipo = 'dispositivo_no_vinculado'), 1::bigint, 'sigue habiendo una');
select is((select count(*)::text from avisos.cola where tenant_id = tests.id('tenant-a')), tests.v('avisos0'), 'y no se encola otro aviso');
select isnt(ron.alertar(tests.id('tenant-a'), (select sede_id from ron.ronda where id = tests.id('ro-5')), tests.id('ro-5'), null, null, 'dispositivo_no_vinculado', 'alerta',
  'lectura:' || tests.id('g-otra2') || ':dispositivo', '{}', 'Dispositivo no vinculado en otra ronda'), null::bigint, 'otra ronda sí tiene su propia alerta');

-- Tarea pg_cron: cada 5 minutos, quitando antes la de cada minuto. Se imita el esquema cron para ver qué se pide.
select is(ron.programar_mantenimiento(), 'sin_pg_cron', 'sin pg_cron no se programa nada');
create schema cron;
create table cron.llamadas (n serial, f text, a text[]);
create function cron.unschedule(p text) returns boolean language sql as $$ insert into cron.llamadas (f, a) values ('unschedule', array[p]); select true $$;
create function cron.schedule(p_nombre text, p_horario text, p_orden text) returns bigint language sql as $$ insert into cron.llamadas (f, a) values ('schedule', array[p_nombre, p_horario, p_orden]); select 1::bigint $$;
select is(ron.programar_mantenimiento(), 'programada', 'con pg_cron se programa');
select is((select string_agg(f, ',' order by n) from cron.llamadas), 'unschedule,schedule', 'primero quita la tarea anterior y después la programa');
select is((select a from cron.llamadas where f = 'schedule'), array['ron-mantenimiento', '*/5 * * * *', 'select ron.mantenimiento()'], 'cada 5 minutos');

-- QR revocado y QR dinámico ya usado.
select tests.actuar('supervisor', 'a');
select is((api.ron_rotar_qr(tests.id('p-qr'))) ->> 'version', '2', 'rotar el QR sube la versión');
select tests.actuar('supervisor', 'a');
select api.ron_ronda_puntual(tests.id('ro-6'), tests.id('r-2'), now() - interval '2 minutes', 60, tests.wr('tr-a1'));
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('q-1'), tests.id('ro-6'), null, 'qr_fijo', tests.v('qr1'), now() - interval '1 minute', 40.416775, -3.703790, 10, null, '[{"id":"t1","hecha":true}]', null, null, null)) ->> 'motivo',
  'qr_revocado', 'la etiqueta impresa con la versión anterior deja de valer');
reset role;
select tests.guardar('qr2', ron.codigo_fijo((select p from ron.punto p where p.id = tests.id('p-qr'))));
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('q-2'), tests.id('ro-6'), null, 'qr_fijo', tests.v('qr2'), now() - interval '1 minute', 40.416775, -3.703790, 10, null, '[{"id":"t1","hecha":true}]', null, null, null)) ->> 'estado',
  'aceptada', 'y la nueva sí');
select throws_ok(format($$select api.ron_leer_punto(%L, %L, null, 'nfc_sdm', 'x', now(), null, null, null, null, '[]', null, null, null)$$, tests.id('q-3'), tests.id('ro-6')), '22023', null,
  'la placa NFC no se acepta por la API de PostgREST');

-- ===========================================================================================
-- 7. Evaluación: ronda no iniciada, omitida, punto a tiempo y reapertura de lo hecho sin red
-- ===========================================================================================
reset role;
insert into ron.ronda (id, tenant_id, sede_id, ruta_id, nombre, definicion, inicio_previsto, fin_previsto, tolerancia_inicio_min, tolerancia_fin_min, worker_ref)
select tests.id('ro-v'), tenant_id, sede_id, id, nombre, ron.copia_ruta(tenant_id, id), now() - interval '40 minutes', now() - interval '10 minutes', 10, 15, tests.wr('tr-a1')
  from ron.ruta where id = tests.id('r-2');
select is(((ron.evaluar(tests.id('tenant-a'))) ->> 'rondas')::int >= 1, true, 'la evaluación recorre las rondas vivas');
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-v') and tipo = 'ronda_no_iniciada'), 1::bigint, 'ronda sin evidencia de inicio: alerta');
select is((select estado from ron.ronda where id = tests.id('ro-v')), 'programada', 'dentro del plazo sigue programada');
select ron.evaluar(tests.id('tenant-a'));
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-v') and tipo = 'ronda_no_iniciada'), 1::bigint, 'evaluar otra vez no duplica la alerta');
insert into ron.ronda (id, tenant_id, sede_id, ruta_id, nombre, definicion, inicio_previsto, fin_previsto, tolerancia_inicio_min, tolerancia_fin_min, worker_ref)
select tests.id('ro-o'), tenant_id, sede_id, id, nombre, ron.copia_ruta(tenant_id, id), now() - interval '90 minutes', now() - interval '30 minutes', 10, 15, tests.wr('tr-a1')
  from ron.ruta where id = tests.id('r-2');
select ron.evaluar(tests.id('tenant-a'));
select is((select estado || '/' || cierre_causa from ron.ronda where id = tests.id('ro-o')), 'omitida/vencimiento', 'sin evidencia al terminar el plazo: omitida');
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-o') and tipo = 'ronda_omitida'), 1::bigint, 'con su alerta');
-- Hecha sin red: la lectura llega tarde pero declarada dentro del plazo.
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('v-1'), tests.id('ro-o'), null, 'qr_fijo', tests.v('qr2'), now() - interval '45 minutes', 40.416775, -3.703790, 10, null, '[{"id":"t1","hecha":true}]', null, null, null)) ->> 'estado',
  'aceptada', 'una lectura hecha sin red dentro de plazo se acepta aunque la ronda ya constase como omitida');
reset role;
select is((select estado from ron.ronda where id = tests.id('ro-o')), 'en_curso', 'y reabre la ronda cerrada por vencimiento');
select ok((select 'sincronizada_tarde' = any (marcas) from ron.ronda where id = tests.id('ro-o')), 'marcada como sincronizada tarde');
insert into ron.ronda (id, tenant_id, sede_id, ruta_id, nombre, definicion, inicio_previsto, fin_previsto, tolerancia_inicio_min, tolerancia_fin_min, worker_ref)
select tests.id('ro-x'), tenant_id, sede_id, id, nombre, ron.copia_ruta(tenant_id, id), now() - interval '90 minutes', now() - interval '30 minutes', 10, 15, tests.wr('tr-a1')
  from ron.ruta where id = tests.id('r-2');
select ron.evaluar(tests.id('tenant-a'));
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('v-2'), tests.id('ro-x'), null, 'qr_fijo', tests.v('qr2'), now() - interval '5 minutes', 40.416775, -3.703790, 10, null, '[{"id":"t1","hecha":true}]', null, null, null)) ->> 'motivo',
  'ronda_cerrada', 'una lectura declarada después del plazo no reabre la ronda');
-- Punto no leído a tiempo (máximo entre puntos).
reset role;
insert into ron.ronda (id, tenant_id, sede_id, ruta_id, nombre, definicion, inicio_previsto, fin_previsto, tolerancia_inicio_min, tolerancia_fin_min, worker_ref, estado, iniciada_en, iniciada_declarada)
select tests.id('ro-m'), tenant_id, sede_id, id, nombre, ron.copia_ruta(tenant_id, id), now() - interval '30 minutes', now() + interval '30 minutes', 10, 15, tests.wr('tr-a1'), 'en_curso', now() - interval '29 minutes', now() - interval '29 minutes'
  from ron.ruta where id = tests.id('r-1');
insert into ron.lectura (id, tenant_id, ronda_id, punto_id, worker_ref, valida, metodo, grado, leida_en, geocerca)
  values (tests.id('mx-1'), tests.id('tenant-a'), tests.id('ro-m'), tests.id('p-qr'), tests.wr('tr-a1'), true, 'qr_fijo', 2, now() - interval '28 minutes', 'no_evaluada');
select ron.evaluar(tests.id('tenant-a'));
select is((select count(*) from ron.alerta where ronda_id = tests.id('ro-m') and tipo = 'punto_no_leido' and clave like '%:tarde'), 1::bigint,
  'el siguiente punto pasó su máximo desde el anterior: alerta de punto no leído a tiempo');

-- Rondas abiertas, reasignación, prórroga y cancelación; QR caducado; placas y nombres.
select tests.actuar('supervisor', 'a');
select api.ron_ronda_puntual(tests.id('ro-8'), tests.id('r-2'), now() - interval '1 minute', 60, null);
select is((select sin_asignar from api.ron_rondas where id = tests.id('ro-8')), true, 'una ronda sin persona queda abierta');
select tests.actuar_operario2();
select is((select count(*) from jsonb_array_elements(api.ron_mis_rondas(now() - interval '1 day', now() + interval '1 day')) e where e ->> 'id' = tests.id('ro-8')::text), 1::bigint,
  'la abierta aparece a quien tiene ficha en la sede');
select is((api.ron_iniciar(tests.id('ro-8'))) ->> 'estado', 'en_curso', 'y la toma al iniciarla');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.ron_iniciar(%L)$$, tests.id('ro-8')), '42501', 'Esta ronda no es tuya', 'ya no es de nadie más');
select tests.actuar('supervisor', 'a');
select api.ron_ronda_puntual(tests.id('ro-9'), tests.id('r-2'), now() + interval '2 hours', 60, tests.wr('tr-a1'));
select is(api.ron_asignar(tests.id('ro-9'), tests.wr('tr-a2')), true, 'el supervisor reasigna una ronda sin empezar');
select is(api.ron_prorroga(tests.id('ro-9'), 30, 'Obras en la entrada'), 30, 'concede una prórroga');
select throws_ok(format($$select api.ron_prorroga(%L, 700, 'demasiado')$$, tests.id('ro-9')), '22023', null, 'con tope de 720 minutos en total');
select tests.actuar('dispatcher', 'a');
select is(api.ron_cancelar(tests.id('ro-9'), 'Cierre de la instalación'), true, 'el dispatcher la cancela con motivo');
select is(api.ron_cancelar(tests.id('ro-9'), 'otra vez'), true, 'cancelar de nuevo no cambia nada');
select throws_ok(format($$select api.ron_prorroga(%L, 5, null)$$, tests.id('ro-9')), '22023', null, 'una cancelada no admite prórroga');
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('c-1'), tests.id('ro-6'), null, 'qr_dinamico', 'KRD1.PC-0003.1000000000.0000000000000000', now(), null, null, null, null, '[]', null, null, null)) ->> 'motivo',
  'qr_no_valido', 'un QR dinámico con la firma mal puesta no vale');
reset role;
select tests.guardar('dynviejo', ron.codigo_dinamico((select p from ron.punto p where p.id = tests.id('p-dyn')), (floor(extract(epoch from now() - interval '2 days') / 120) * 120)::bigint));
select tests.actuar('supervisor', 'a');
select api.ron_ronda_puntual(tests.id('ro-10'), tests.id('r-1'), now() - interval '1 minute', 60, tests.wr('tr-a1'));
select tests.actuar('operario', 'a');
select is((api.ron_leer_punto(tests.id('c-2'), tests.id('ro-10'), null, 'qr_dinamico', tests.v('dynviejo'), now(), null, null, null, null, '[]', null, null, null)) ->> 'motivo',
  'qr_caducado', 'un QR dinámico de hace dos días ha caducado (la foto de la pantalla no sirve)');
select tests.actuar('supervisor', 'a');
select is((select jsonb_array_length(api.ron_placas())), 3, 'el supervisor ve las placas del cliente');
select is((select count(*) from jsonb_array_elements(api.ron_placas()) p where p ->> 'punto' is not null), 2::bigint, 'y a qué punto sirve cada una');
select tests.actuar('admin_tenant', 'a');
select is((api.ron_nombres(array[tests.wr('tr-a1')])) ->> tests.wr('tr-a1')::text, 'Lucía Ejemplo Prueba', 'el administrador resuelve el nombre de un trabajador');
select tests.actuar('dispatcher', 'a');
select is(api.ron_nombres(array[tests.wr('tr-a1')]), '{}'::jsonb, 'el dispatcher no ve nombres (minimización)');

-- ===========================================================================================
-- 8. Incidencias
-- ===========================================================================================
select tests.actuar('operario', 'a');
select is((api.ron_incidencia(tests.id('i-1'), tests.id('sede-a1'), tests.id('ro-6'), tests.id('p-nfc'), 'intruso', 'critica', 'Puerta forzada', jsonb_build_object('b64', tests.jpg('inc1')), now())) ->> 'repetido',
  'false', 'el operario declara una incidencia con foto');
select is((api.ron_incidencia(tests.id('i-1'), tests.id('sede-a1'), tests.id('ro-6'), tests.id('p-nfc'), 'intruso', 'critica', 'Puerta forzada', null, now())) ->> 'repetido', 'true', 'reintentarla no la duplica');
select throws_ok($$select api.ron_incidencia(gen_random_uuid(), tests.id('sede-a2'), null, null, 'otro', 'baja', 'Fuera de sede', null)$$, '42501', null, 'una incidencia en otra sede no se admite');
select is((select count(*) from api.ron_incidencias), 1::bigint, 'el operario ve la suya');
select is((select count(*) from api.ron_alertas), 0::bigint, 'pero no las alertas');
select tests.actuar('dispatcher', 'a');
select is((select count(*) from api.ron_alertas where tipo = 'incidencia' and severidad = 'critica' and estado = 'abierta'), 1::bigint, 'el dispatcher ve la alerta crítica de la incidencia');
select is((select count(*) from api.ron_incidencias), 1::bigint, 'y la incidencia');
select is(api.ron_incidencia_estado(tests.id('i-1'), 'reconocida', 'Voy para allá'), true, 'el dispatcher la reconoce');
select is((select estado from api.ron_incidencias where id = tests.id('i-1')), 'reconocida', 'su estado cambia');
select ok(api.ron_archivo((select foto_id from api.ron_incidencias where id = tests.id('i-1'))) like 'data:image/jpeg;base64,%', 'y ve la foto');
select tests.actuar('supervisor', 'a');
select is(api.ron_alerta_gestionar((select id from api.ron_alertas where tipo = 'incidencia'), 'reconocer', 'Atendida'), true, 'el supervisor reconoce la alerta');
select is((select estado from api.ron_alertas where tipo = 'incidencia'), 'reconocida', 'queda reconocida');
select is(api.ron_alerta_gestionar((select id from api.ron_alertas where tipo = 'incidencia'), 'cerrar', null), true, 'y la cierra');
reset role;
select throws_ok($$update ron.alerta set tipo = 'ronda_omitida' where tipo = 'incidencia'$$, '42501', null, 'de una alerta solo cambia el estado');
select ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'ronda.incidencia') = 1, 'la incidencia deja rastro en la cadena de auditoría');

-- ===========================================================================================
-- 9. Seguimiento en vivo
-- ===========================================================================================
select tests.actuar('dispatcher', 'a');
select is(((api.ron_seguimiento(now() - interval '3 hours', now() + interval '3 hours')) -> 'resumen' ->> 'completada')::int >= 1, true, 'el dispatcher ve el resumen del seguimiento');
select ok(((api.ron_seguimiento(now() - interval '3 hours', now() + interval '1 hour')) ->> 'alertas_abiertas')::int > 0, 'y las alertas abiertas');
select tests.actuar('operario', 'a');
select throws_ok($$select api.ron_seguimiento()$$, '42501', null, 'el operario no entra en el seguimiento');

-- ===========================================================================================
-- 10. Informes con huella anclada
-- ===========================================================================================
select tests.actuar('supervisor', 'a');
select is((api.ron_generar_informe(tests.id('inf-1'), 'ronda', null, null, tests.id('ro-1'), null, null, null)) ->> 'repetido', 'false', 'el supervisor genera el informe de una ronda');
select is((api.ron_generar_informe(tests.id('inf-1'), 'ronda', null, null, tests.id('ro-1'), null, null, null)) ->> 'repetido', 'true', 'repetirlo no lo duplica');
select is((api.ron_generar_informe(tests.id('inf-2'), 'puesto', tests.id('sede-a1'), tests.id('r-1'), null, (now() at time zone 'Europe/Madrid')::date - 1, (now() at time zone 'Europe/Madrid')::date, 'Informe del puesto')) ->> 'repetido', 'false', 'informe por puesto');
select is((api.ron_generar_informe(tests.id('inf-3'), 'periodo', tests.id('sede-a1'), null, null, (now() at time zone 'Europe/Madrid')::date - 1, (now() at time zone 'Europe/Madrid')::date, null)) ->> 'repetido', 'false', 'informe de periodo');
select throws_ok($$select api.ron_generar_informe(gen_random_uuid(), 'periodo', null, null, null, current_date - 1, current_date, null)$$, '42501', null, 'un informe de toda la empresa no lo genera un supervisor');
select throws_ok($$select api.ron_generar_informe(gen_random_uuid(), 'periodo', tests.id('sede-a1'), null, null, current_date - 200, current_date, null)$$, '22023', null, 'periodo de más de 93 días no');
select is(((api.ron_informe(tests.id('inf-1'))) -> 'verificacion' ->> 'integro')::boolean, true, 'el informe verifica contra el libro y las lecturas');
select is(((api.ron_informe(tests.id('inf-1'))) -> 'verificacion' ->> 'lecturas_verificadas')::int, 4, 'con las cuatro lecturas verificadas');
select is(((api.ron_informe(tests.id('inf-1'))) -> 'contenido' -> 'resumen' ->> 'cumplimiento_pct')::numeric, 100.0, 'cumplimiento del 100 por cien en la ronda hecha en orden');
select is(((api.ron_informe(tests.id('inf-2'))) -> 'contenido' -> 'resumen' ->> 'rondas')::int >= 3, true, 'el informe del puesto cuenta las rondas del periodo');
select is(((api.ron_informe(tests.id('inf-2'))) -> 'contenido' -> 'resumen' ->> 'lecturas_fuera_de_orden')::int >= 1, true, 'recoge lecturas fuera de orden');
select is(((api.ron_informe(tests.id('inf-3'))) -> 'contenido' -> 'resumen' ->> 'incidencias')::int >= 1, true, 'e incidencias');
select is((select count(*) from information_schema.columns where table_schema = 'api' and table_name = 'ron_informes' and column_name = 'contenido'), 0::bigint, 'el listado no arrastra el contenido');
select is((select hash from api.ron_informes where id = tests.id('inf-1')), (api.ron_informe(tests.id('inf-1'))) ->> 'hash', 'la huella del listado es la del informe');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.ron_informe(%L)$$, tests.id('inf-1')), '42501', null, 'el operario no lee informes');

-- Enlace público
select tests.actuar('supervisor', 'a');
select tests.guardar('tok1', api.ron_enlace_informe(tests.id('inf-1')));
select is(length(tests.v('tok1')), 24, 'el token tiene 144 bits (24 caracteres)');
select is(api.ron_enlace_informe(tests.id('inf-1')), tests.v('tok1'), 'pedir el enlace otra vez da el mismo');
reset role;
select tests.guardar('foto-inf', (select p ->> 'foto' from ron.informe i, jsonb_array_elements(i.contenido -> 'rondas' -> 0 -> 'puntos') p where i.id = tests.id('inf-1') and p ->> 'foto' is not null limit 1));
select tests.anonimo();
select is((pub_rondas.informe(tests.v('tok1'))) -> 'verificacion' ->> 'integro', 'true', 'el cliente final abre el informe y ve que verifica');
select is((pub_rondas.informe(tests.v('tok1')) -> 'contenido' -> 'rondas' -> 0) ? 'worker_ref', false, 'sin la referencia del trabajador');
select is(pub_rondas.informe(tests.v('tok1')) -> 'contenido' -> 'rondas' -> 0 ? 'trabajador', false, 'ni su nombre');
select is(pub_rondas.informe('x'), null, 'un enlace inventado no abre nada');
select is(pub_rondas.informe(repeat('A', 24)), null, 'ni uno con la forma buena');
select throws_ok($$select * from ron.informe$$, '42501', null, 'anon no lee las tablas');
select ok(pub_rondas.archivo(tests.v('tok1'), tests.u('foto-inf')) like 'data:image%',
  'la foto citada en el informe se sirve por el enlace');
select is(pub_rondas.archivo(tests.v('tok1'), tests.id('i-1')), null, 'un archivo que el informe no cita no sale');
select tests.actuar('supervisor', 'a');
select is(api.ron_enlace_informe(tests.id('inf-1'), 'revocar'), null, 'el enlace se revoca');
select tests.anonimo();
select is(pub_rondas.informe(tests.v('tok1')), null, 'y deja de abrir');
-- Limitación de frecuencia: 20 fallos por dirección.
select tests.anonimo();
select set_config('request.headers', '{"x-real-ip": "203.0.113.9"}', true);
do $$ begin for i in 1..20 loop perform pub_rondas.informe('token-inventado-' || i || '-aaaaaaaaaaaaaaaa'); end loop; end $$;
select throws_ok($$select pub_rondas.informe('otro-token-inventado-aaaaaaaaaaaaaaaa')$$, 'PT429', 'Demasiados intentos. Espera unos minutos.', 'tras 20 fallos la dirección recibe 429');
select set_config('request.headers', '{"x-real-ip": "203.0.113.10"}', true);
select is(pub_rondas.informe('otro-token-inventado-aaaaaaaaaaaaaaaa'), null, 'otra dirección sigue pudiendo');

-- Manipulación: alterar una lectura o el contenido se detecta.
reset role;
select tests.guardar('h0', encode((select huella from ron.lectura where id = tests.id('l-3')), 'hex'));
set local session_replication_role = replica;
update ron.lectura set grado = 5 where id = tests.id('l-3');
set local session_replication_role = origin;
select is((ron.verificar_informe_interno(tests.id('inf-1'))) -> 'motivos' ? 'lectura_alterada', true, 'cambiar el grado de una lectura se detecta en el informe');
set local session_replication_role = replica;
update ron.lectura set grado = 3 where id = tests.id('l-3');
update ron.informe set contenido = jsonb_set(contenido, '{resumen,cumplimiento_pct}', '50') where id = tests.id('inf-1');
set local session_replication_role = origin;
select is((ron.verificar_informe_interno(tests.id('inf-1'))) -> 'motivos' ? 'contenido_distinto_de_la_huella', true, 'cambiar el contenido del informe se detecta');
select is((ron.verificar_informe_interno(tests.id('inf-1'))) -> 'motivos' ? 'contenido_alterado', true, 'y contra el ancla del libro');
set local session_replication_role = replica;
update ron.informe set contenido = jsonb_set(contenido, '{resumen,cumplimiento_pct}', '100.0') where id = tests.id('inf-1');
set local session_replication_role = origin;
select is((ron.verificar_informe_interno(tests.id('inf-1'))) ->> 'integro', 'true', 'restaurado, vuelve a verificar');

-- ===========================================================================================
-- 11. Aislamiento entre dos clientes
-- ===========================================================================================
reset role;
update core.modulo_tenant set activo = true where tenant_id = tests.id('tenant-b');
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-b'), 'rondas', true) on conflict (tenant_id, modulo) do update set activo = true;
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.ron_puntos), 0::bigint, 'B no ve ningún punto de A');
select is((select count(*) from api.ron_rondas), 0::bigint, 'ni rondas');
select is((select count(*) from api.ron_alertas), 0::bigint, 'ni alertas');
select is((select count(*) from api.ron_incidencias), 0::bigint, 'ni incidencias');
select is((select count(*) from api.ron_informes), 0::bigint, 'ni informes');
select is((select count(*) from api.ron_programaciones), 0::bigint, 'ni programaciones');
select is((select count(*) from api.ron_rutas), 0::bigint, 'ni rutas');
select is((select count(*) from ron.lectura), 0::bigint, 'ni lecturas de las tablas');
select throws_ok(format($$select api.ron_detalle_ronda(%L)$$, tests.id('ro-1')), '42501', null, 'el detalle de una ronda de A no se abre');
select throws_ok(format($$select api.ron_informe(%L)$$, tests.id('inf-1')), '42501', null, 'ni un informe');
select throws_ok(format($$select api.ron_enlace_informe(%L)$$, tests.id('inf-1')), '42501', null, 'ni se pide su enlace');
select throws_ok(format($$select api.ron_cancelar(%L, 'x')$$, tests.id('ro-1')), '42501', null, 'ni se cancela');
select throws_ok(format($$select api.ron_asignar_placa(%L, %L)$$, tests.id('p-qr'), tests.id('placa-b1')), '42501', null, 'ni se toca un punto de A');
select is(api.ron_archivo((select foto_id from ron.incidencia limit 1)), null, 'las fotos de A no se leen');
select api.ron_guardar_punto(tests.id('pb-1'), tests.id('sede-b1'), 'Punto B', null, 'qr_fijo', 1, null, null, null, null, '[]', false, false, false, null, false, true);
select is((select codigo from api.ron_puntos where id = tests.id('pb-1')), 'PC-0001', 'B numera sus puntos desde PC-0001, aparte de A');
select throws_ok(format($$select api.ron_guardar_punto(%L, %L, 'Robado', null, 'qr_fijo', 1, null, null, null, null, '[]', false, false, false, null, false, true)$$, tests.id('p-qr'), tests.id('sede-b1')),
  '42501', null, 'usar el identificador de un punto de A no lo toca');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from api.ron_puntos where id = tests.id('pb-1')), 0::bigint, 'y A no ve el punto de B');
select is((select nombre from api.ron_puntos where id = tests.id('p-qr')), 'Entrada principal (editada)', 'el de A sigue intacto');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.ron_ajuste), 0::bigint, 'B no ve los ajustes de A');
select tests.actuar('superadmin', 'a');
select throws_ok($$select api.ron_seguimiento()$$, '42501', null, 'el superadministrador de la plataforma no entra por la API de un cliente');

-- ===========================================================================================
-- 12. Libro
-- ===========================================================================================
reset role;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'la cadena del libro de A verifica con las lecturas de rondas dentro');
select is((ledger.verificar_auditoria(tests.id('tenant-a'))) ->> 'ok', 'true', 'y su auditoría');
select ok((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a') and event_type = 'ronda.punto') >= 10, 'las lecturas quedaron como eventos ronda.punto');

select * from finish();
rollback;
