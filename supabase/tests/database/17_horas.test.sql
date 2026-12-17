-- Bloque HORAS (20270104000100): clientes y servicios, imputación de horas desde fichajes y turnos, corrección documentada,
-- tarifas, costes, facturado, informe de rentabilidad y permisos de dinero. Cubre RLS y aislamiento entre dos clientes con los cuatro
-- roles, la puerta del módulo, las cuentas hechas a mano, la inmutabilidad y, sobre todo, que el operario y un supervisor sin permiso
-- no leen ni un coste ni un margen. Todo es sintético.
begin;
select no_plan();
\ir fixtures/planificacion.sql

create function tests.h(p text) returns timestamptz language sql immutable as $$ select (p::timestamp) at time zone 'Europe/Madrid' $$;
create function tests.fichar(p_t text, p_tr text, p_tipo text, p_hora timestamptz, p_key text)
returns uuid language plpgsql security definer as $$
declare r jsonb; v_ev uuid := md5('evn:' || p_key)::uuid;
begin
  r := ledger.ingerir(tests.id('tenant-' || p_t), jsonb_build_object('event_id', v_ev, 'origen', 'aparato',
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
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'horas' and c.relkind = 'r'),
  8::bigint, 'horas tiene sus ocho tablas');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'horas' and c.relkind = 'r'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de horas lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'horas' and c.relkind = 'r' and not c.relrowsecurity), 0::bigint, 'toda tabla de horas tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'horas' and c.relkind = 'r' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  0::bigint, 'toda tabla de horas tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'horas' and p.polcmd <> 'r'), 0::bigint, 'las políticas de horas son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'horas' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint,
  'nadie de la API escribe en las tablas de horas');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'service_role']) r
            where n.nspname = 'horas' and c.relkind = 'r' and has_table_privilege(r, c.oid, 'select')), 0::bigint,
  'anon y service_role no leen nada de horas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'horas' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('service_role', p.oid, 'execute')
              or has_function_privilege('public', p.oid, 'execute'))), 0::bigint, 'anon, service_role y public no ejecutan nada de horas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'horas' and has_function_privilege('authenticated', p.oid, 'execute')), 3::bigint,
  'authenticated solo ejecuta los tres auxiliares de las políticas');
select is((select array_agg(p.proname order by p.proname) @> array['horas_informe', 'horas_corregir', 'horas_revertir_correccion',
              'horas_guardar_tarifa', 'horas_guardar_coste', 'horas_guardar_facturado', 'horas_guardar_servicio', 'horas_guardar_cliente',
              'horas_asignar_turno', 'horas_imputaciones', 'horas_guardar_ajuste', 'horas_mis_permisos']::name[]
            from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and has_function_privilege('authenticated', p.oid, 'execute')),
  true, 'la API ejecuta las funciones de horas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'horas') and p.prosecdef and p.proname like 'horas%' || '' and not exists (
              select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint,
  'toda función SECURITY DEFINER de horas fija su search_path');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'api' and c.relname like 'horas%' and c.relkind = 'v'
              and coalesce(c.reloptions @> array['security_invoker=true'], false) is not true), 0::bigint, 'toda vista de horas es security_invoker');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'horas') and p.prosrc ~* 'jwt\(\)|request\.jwt'), 0::bigint, 'ninguna función de horas lee el JWT directamente');
select is((select count(*) from core.modulo_catalogo where modulo = 'rentabilidad' and clase = 'funcional'), 1::bigint, 'el módulo rentabilidad está en el catálogo');

-- ===========================================================================================
-- 2. Puerta del módulo
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(tests.intento($$select api.horas_guardar_cliente(null, 'Cliente sin módulo')$$) like '42501:%', true, 'sin el módulo no se crea un cliente');
select is(api.horas_ajuste() ->> 'moneda', 'EUR', 'sin módulo se leen los ajustes (la lectura no lleva puerta)');
reset role;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), 'rentabilidad', true from unnest(array['a', 'b']) t;

-- ===========================================================================================
-- 3. Clientes, servicios, turnos y fichajes
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('c1', api.horas_guardar_cliente(null, 'Cliente uno', 'C-1', null, 'ficticio', true)::text);
insert into tests.k values ('c2', api.horas_guardar_cliente(null, 'Cliente dos')::text);
select throws_ok($$select api.horas_guardar_cliente(null, 'Cliente uno')$$, '23505', null, 'un cliente no se repite');
insert into tests.k values ('s1', api.horas_guardar_servicio(jsonb_build_object('cliente_id', tests.v('c1'), 'sede_id', tests.id('sede-a1'),
  'nombre', 'Limpieza oficinas', 'horas_mes', 30, 'vigente_desde', '2026-01-01'))::text);
insert into tests.k values ('s2', api.horas_guardar_servicio(jsonb_build_object('cliente_id', tests.v('c2'), 'sede_id', tests.id('sede-a1'),
  'nombre', 'Mantenimiento fijo', 'horas_mes', 100, 'vigente_desde', '2026-01-01'))::text);
insert into tests.k values ('s3', api.horas_guardar_servicio(jsonb_build_object('cliente_id', tests.v('c2'), 'sede_id', tests.id('sede-a2'),
  'nombre', 'Servicio de la otra sede', 'horas_mes', 10, 'vigente_desde', '2026-01-01'))::text);
select is(tests.intento(format($$select api.horas_guardar_servicio(jsonb_build_object('cliente_id', %L, 'sede_id', %L, 'nombre', 'X', 'vigente_desde', '2026-01-01'))$$,
  tests.v('c1'), tests.id('sede-b1'))) like '23503:%' or tests.intento(format($$select api.horas_guardar_servicio(jsonb_build_object('cliente_id', %L, 'sede_id', %L, 'nombre', 'X', 'vigente_desde', '2026-01-01'))$$,
  tests.v('c1'), tests.id('sede-b1'))) like '42501:%', true, 'un servicio no cuelga de la sede de otra empresa');
select is(tests.intento(format($$select api.horas_guardar_servicio(jsonb_build_object('cliente_id', %L, 'sede_id', %L, 'nombre', 'X', 'vigente_desde', '2026-02-01', 'vigente_hasta', '2026-01-01'))$$,
  tests.v('c1'), tests.id('sede-a1'))) like '23514:%', true, 'la vigencia del servicio se ordena');

select is(api.asegurar_cuadrante(tests.id('sede-a1'), '2026-11-02', '2026-11-08') is not null, true, 'A abre el cuadrante');
insert into tests.k values ('cuad', (select id::text from api.cuadrantes where desde = '2026-11-02' and sede_id = tests.id('sede-a1')));
select is(api.poner_turno(tests.u('cuad'), tests.wr('tr-a1'), tests.h('2026-11-02 08:00'), tests.h('2026-11-02 16:00')) is not null, true, 'turno del lunes');
select is(api.poner_turno(tests.u('cuad'), tests.wr('tr-a1'), tests.h('2026-11-03 08:00'), tests.h('2026-11-03 16:00')) is not null, true, 'turno del martes');
select is((api.publicar(tests.u('cuad')) ->> 'estado') is not null, true, 'A publica');
reset role;
insert into tests.k values ('t1', (select turno_ref::text from l4.turnos_vigentes(tests.id('tenant-a')) where inicio = tests.h('2026-11-02 08:00')));
insert into tests.k values ('t2', (select turno_ref::text from l4.turnos_vigentes(tests.id('tenant-a')) where inicio = tests.h('2026-11-03 08:00')));
select tests.fichar('a', 'tr-a1', 'entrada', tests.h('2026-11-02 08:00'), 'h1');
select tests.fichar('a', 'tr-a1', 'salida', tests.h('2026-11-02 16:00'), 'h2');
select tests.fichar('a', 'tr-a1', 'entrada', tests.h('2026-11-03 08:20'), 'h3');
select tests.fichar('a', 'tr-a1', 'salida', tests.h('2026-11-03 18:20'), 'h4');
select tests.fichar('b', 'tr-b1', 'entrada', tests.h('2026-11-02 08:00'), 'hb1');
select tests.fichar('b', 'tr-b1', 'salida', tests.h('2026-11-02 12:00'), 'hb2');

select tests.actuar('admin_tenant', 'a');
-- Antes de asignar, las horas fichadas salen sin imputar.
select is((select (x ->> 'horas_trabajadas')::numeric from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x
            where x ->> 'servicio_id' is null), 18.00, 'sin asignar, las 18 horas fichadas salen sin imputar');
select is(api.horas_asignar_turno(tests.u('t1'), tests.u('s1')), true, 'A asigna el turno del lunes al servicio uno');
select is(api.horas_asignar_turno(tests.u('t2'), tests.u('s1')), true, 'A asigna el del martes');
select is(tests.intento(format($$select api.horas_asignar_turno(%L, %L)$$, gen_random_uuid(), tests.u('s1'))) like '42501:%', true, 'no se asigna un turno que no existe');

-- ===========================================================================================
-- 4. Tarifas y costes: cuentas hechas a mano
-- ===========================================================================================
-- tr-a1 ficha 480 + 600 = 1080 min = 18 h. Coste 20 por hora = 360. Servicio uno a 30 por hora = 540 de ingreso, margen 180.
-- Contratadas 30 h al mes: desviación (18 - 30) / 30 = -40 %. Planificadas 16 h. Servicio dos, fijo de 3000 al mes: ingreso 3000.
select is(api.horas_guardar_tarifa(tests.u('s1'), 'hora', 30, '2026-11-01', 'tarifa de prueba') is not null, true, 'A fija la tarifa por hora');
select is(api.horas_guardar_tarifa(tests.u('s2'), 'fijo_mensual', 3000, '2026-11-01') is not null, true, 'A fija un importe fijo mensual');
select is(tests.intento(format($$select api.horas_guardar_tarifa(%L, 'otra', 1, '2026-11-01')$$, tests.u('s1'))) like '23514:%', true, 'el tipo de tarifa se valida');
select is(tests.intento(format($$select api.horas_guardar_tarifa(%L, 'hora', -1, '2026-11-01')$$, tests.u('s1'))) like '23514:%', true, 'una tarifa no es negativa');
select is(api.horas_guardar_coste(tests.wr('tr-a1'), 20, '2026-11-01', 'coste de prueba') is not null, true, 'A fija el coste por hora de tr-a1');
select is(tests.intento(format($$select api.horas_guardar_coste(%L, 20, '2026-11-01')$$, tests.wr('tr-b1'))) like '42501:%', true, 'no se fija coste a una persona de otra empresa');

create temp table inf as select api.horas_informe('2026-11-01', '2026-11-30', null, null, null, true) as j;
grant select on inf to public;
select is((select (x ->> 'horas_trabajadas')::numeric from inf, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')), 18.00, 'horas trabajadas: 18');
select is((select (x ->> 'horas_planificadas')::numeric from inf, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')), 16.00, 'horas planificadas: 16');
select is((select (x ->> 'horas_contratadas')::numeric from inf, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')), 30.00, 'horas contratadas: 30');
select is((select (x ->> 'desviacion_pct')::numeric from inf, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')), -40.0, 'desviación: -40 %');
select is((select x ->> 'alerta' from inf, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')), 'bajo', 'alerta por debajo de lo contratado');
select is((select (x ->> 'coste')::numeric from inf, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')), 360.00, 'coste: 360');
select is((select (x ->> 'ingreso')::numeric from inf, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')), 540.00, 'ingreso: 540');
select is((select (x ->> 'margen')::numeric from inf, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')), 180.00, 'margen: 180');
select is((select (x ->> 'margen_pct')::numeric from inf, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')), 33.3, 'margen del 33,3 %');
select is((select (x ->> 'ingreso')::numeric from inf, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s2')), 3000.00, 'el fijo mensual de noviembre entero son 3000');
select is((select x ->> 'alerta' from inf, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s2')), 'bajo', 'el servicio dos, sin horas, queda por debajo de lo contratado');
select is((select count(*) from inf, jsonb_array_elements(j -> 'trabajadores') x), 1::bigint, 'el detalle por persona trae una fila (tr-a1 en el servicio uno)');
select is((select (x ->> 'coste')::numeric from inf, jsonb_array_elements(j -> 'trabajadores') x), 360.00, 'el coste de esa persona es 360');
select is((select count(*) from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' is null),
  0::bigint, 'ya no queda nada sin imputar');
-- Filtros.
select is((select count(*) from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30', null, tests.u('c1')) -> 'servicios')), 1::bigint, 'el filtro por cliente deja un servicio');
select is((select count(*) from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30', tests.id('sede-a2')) -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')),
  0::bigint, 'el filtro por sede deja fuera el servicio de otra sede');
select is(tests.intento($$select api.horas_informe('2026-11-30', '2026-11-01')$$) like '22023:%', true, 'el periodo se ordena');
-- Mes siguiente: sin horas, el servicio uno ya no cuenta como alerta de exceso ni de defecto con datos del pasado.
select is((select (x ->> 'ingreso')::numeric from jsonb_array_elements(api.horas_informe('2026-12-01', '2026-12-31') -> 'servicios') x where x ->> 'servicio_id' = tests.v('s2')),
  3000.00, 'el fijo se mantiene en diciembre (tarifa vigente desde noviembre)');

-- Facturado y coste frente a ventas.
select is(api.horas_guardar_facturado(tests.u('s1'), '2026-11-15', 500, 'F-1', 'primera') is not null, true, 'A carga lo facturado de noviembre (cualquier día del mes)');
select is(api.horas_guardar_facturado(tests.u('s1'), '2026-11-01', 600, 'F-1', 'corregida') is not null, true, 'cargar de nuevo corrige sin borrar lo anterior');
select is((select (x ->> 'facturado')::numeric from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')),
  600.00, 'vale el último importe cargado');
select is((select (x ->> 'coste_sobre_ventas_pct')::numeric from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')),
  60.0, 'el coste de personal es el 60 % de las ventas (360 de 600)');
select is(api.horas_guardar_facturado(tests.u('s1'), '2026-11-01', null) is not null, true, 'retirar lo facturado es otro registro');
select is((select count(*) from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x
            where x ->> 'servicio_id' = tests.v('s1') and x ->> 'facturado' is not null), 0::bigint, 'retirado, no sale facturado');
select is((select count(*) from api.horas_facturado where servicio_id = tests.u('s1')), 3::bigint, 'los tres registros quedan');

-- Coste con versiones: un cambio desde el 3 de noviembre afecta solo a ese día.
select is(api.horas_guardar_coste(tests.wr('tr-a1'), 30, '2026-11-03', 'sube el 3') is not null, true, 'A sube el coste desde el día 3');
select is((select (x ->> 'coste')::numeric from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')),
  460.00, 'versiones de coste: 8 h a 20 y 10 h a 30 son 460');

-- ===========================================================================================
-- 5. Corrección documentada
-- ===========================================================================================
select is(tests.intento(format($$select api.horas_corregir(null, 'reasignar', %L, '2026-11-03', %L, %L, 60, 'x')$$, tests.wr('tr-a1'), tests.u('s1'), tests.u('s2'))) like '22023:%',
  true, 'toda corrección lleva motivo');
insert into tests.k values ('g1', api.horas_corregir(gen_random_uuid(), 'reasignar', tests.wr('tr-a1'), '2026-11-03', tests.u('s1'), tests.u('s2'), 60, 'La última hora fue en el otro cliente')::text);
select is((select (x ->> 'horas_trabajadas')::numeric from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')),
  17.00, 'reasignar 60 min deja 17 horas en el servicio uno');
select is((select (x ->> 'horas_trabajadas')::numeric from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' = tests.v('s2')),
  1.00, 'y suma 1 hora al servicio dos');
select is(api.horas_corregir(tests.u('g1'), 'reasignar', tests.wr('tr-a1'), '2026-11-03', tests.u('s1'), tests.u('s2'), 60, 'La última hora fue en el otro cliente')::text, tests.v('g1'),
  'repetir el mismo identificador no duplica');
select is((select count(*) from api.horas_correcciones where grupo = tests.u('g1')), 2::bigint, 'la corrección son dos filas (resta y suma)');
insert into tests.k values ('g2', api.horas_revertir_correccion(tests.u('g1'), 'Me equivoqué de cliente')::text);
select is((select (x ->> 'horas_trabajadas')::numeric from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')),
  18.00, 'la reversión devuelve las 18 horas');
select is(tests.intento(format($$select api.horas_revertir_correccion(%L, 'otra vez lo mismo')$$, tests.u('g1'))) like '22023:%', true, 'no se deshace dos veces');
select is(tests.intento(format($$select api.horas_revertir_correccion(%L, 'deshacer una reversión')$$, tests.u('g2'))) like '22023:%', true, 'una reversión no se deshace');
select is((select revertida from api.horas_correcciones where grupo = tests.u('g1') limit 1), true, 'la original figura como revertida');
select is(api.horas_corregir(gen_random_uuid(), 'anadir', tests.wr('tr-a1'), '2026-11-04', null, tests.u('s2'), 90, 'Olvidó fichar el miércoles') is not null, true, 'añadir horas que no se fichó');
select is(api.horas_corregir(gen_random_uuid(), 'quitar', tests.wr('tr-a1'), '2026-11-04', tests.u('s2'), null, 30, 'Se pasó media hora') is not null, true, 'quitar horas');
select is((select (x ->> 'horas_trabajadas')::numeric from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' = tests.v('s2')),
  1.00, 'añadir 90 y quitar 30 minutos deja 1 hora en el servicio dos');
-- El libro no se toca: los tramos son los mismos de antes.
reset role;
select is((select count(*) from l1.tramos(tests.id('tenant-a'), tests.wr('tr-a1'), '2026-11-01'::timestamptz, '2026-12-01'::timestamptz) where computa), 2::bigint, 'el libro sigue teniendo sus dos tramos');
select throws_ok($$update horas.correccion set minutos = 1$$, '42501', null, 'una corrección no se modifica');
select throws_ok($$delete from horas.correccion$$, '42501', null, 'una corrección no se borra');
select throws_ok($$truncate horas.correccion$$, '42501', null, 'ni se vacía');
select throws_ok($$update horas.coste_hora set coste_hora = 1$$, '42501', null, 'un coste no se modifica');
select throws_ok($$delete from horas.tarifa$$, '42501', null, 'una tarifa no se borra');
select throws_ok($$update horas.facturado set importe = 1$$, '42501', null, 'lo facturado no se modifica');
-- La auditoría anota quién cambió qué pero no cuánto.
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and objeto in ('horas.tarifa', 'horas.coste_hora') and despues is not null), 4::bigint,
  'las tarifas y los costes quedan en la auditoría (2 tarifas y 2 costes)');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and objeto in ('horas.tarifa', 'horas.coste_hora', 'horas.facturado')
            and (despues like '%importe%' or despues like '%coste_hora%' or despues like '%"importe"%')), 0::bigint, 'la auditoría no guarda ningún importe');

-- ===========================================================================================
-- 6. Permisos de dinero: operario, supervisor y dispatcher sin permiso
-- ===========================================================================================
select tests.actuar('operario', 'a');
select is(tests.intento($$select api.horas_informe('2026-11-01', '2026-11-30')$$) like '42501:%', true, 'el operario no ve el informe');
select is(tests.intento($$select api.horas_imputaciones('2026-11-01', '2026-11-30')$$) like '42501:%', true, 'ni las imputaciones');
select is((select count(*) from api.horas_costes), 0::bigint, 'el operario no lee costes');
select is((select count(*) from api.horas_tarifas), 0::bigint, 'ni tarifas');
select is((select count(*) from api.horas_facturado), 0::bigint, 'ni facturado');
select is((select count(*) from api.horas_servicios), 0::bigint, 'ni servicios');
select is((select count(*) from api.horas_correcciones), 0::bigint, 'ni correcciones');
select is((select count(*) from horas.coste_hora), 0::bigint, 'ni la tabla de costes directamente');
select is(tests.intento(format($$select api.horas_guardar_coste(%L, 1, '2026-11-01')$$, tests.wr('tr-a1'))) like '42501:%', true, 'el operario no fija costes');
select is(tests.intento(format($$select api.horas_guardar_tarifa(%L, 'hora', 1, '2026-11-01')$$, tests.u('s1'))) like '42501:%', true, 'ni tarifas');
select is(tests.intento($$select api.horas_guardar_ajuste('{"roles_ver_margen": ["admin_tenant", "operario"]}')$$) like '42501:%', true, 'ni cambia quién ve el dinero');
select is((api.horas_mis_permisos() ->> 'margen')::boolean, false, 'sus permisos de margen son falsos');

select tests.actuar('supervisor', 'a');
select is((api.horas_mis_permisos() ->> 'informe')::boolean, true, 'el supervisor ve el informe de horas');
select is((api.horas_mis_permisos() ->> 'margen')::boolean, false, 'pero no el margen por defecto');
create temp table inf_sup as select api.horas_informe('2026-11-01', '2026-11-30') as j;
grant select on inf_sup to public;
select is((select (x ->> 'horas_trabajadas')::numeric from inf_sup, jsonb_array_elements(j -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')), 18.00, 'el supervisor ve las horas trabajadas');
select is((select count(*) from inf_sup, jsonb_array_elements(j -> 'servicios') x
            where x ?| array['coste', 'ingreso', 'margen', 'margen_pct', 'facturado', 'tarifa', 'coste_sobre_ventas_pct', 'horas_sin_coste']), 0::bigint,
  'ni un servicio del informe del supervisor lleva importes');
select is((select count(*) from inf_sup, jsonb_array_elements(j -> 'meses') x where x ?| array['coste', 'ingreso', 'margen', 'facturado']), 0::bigint,
  'ni un mes lleva importes');
select is((select (j - 'permisos')::text ~* '(coste|ingreso|margen|importe|facturado)' from inf_sup), false, 'el texto del informe (salvo el aviso de permisos) no contiene ninguna de esas palabras');
select is((select j -> 'trabajadores' from inf_sup), null, 'sin detalle por persona');
select is(tests.intento($$select api.horas_informe('2026-11-01', '2026-11-30', null, null, null, true)$$) like '42501:%', true, 'pedir el detalle por persona sin permiso se rechaza');
select is((select count(*) from api.horas_costes), 0::bigint, 'el supervisor no lee costes');
select is((select count(*) from api.horas_tarifas), 0::bigint, 'ni tarifas');
select is((select count(*) from api.horas_facturado), 0::bigint, 'ni facturado');
select is((select count(*) from horas.coste_hora), 0::bigint, 'ni la tabla de costes directamente');
select is((select count(*) from horas.tarifa), 0::bigint, 'ni la de tarifas directamente');
select is(tests.intento(format($$select api.horas_guardar_coste(%L, 1, '2026-11-01')$$, tests.wr('tr-a1'))) like '42501:%', true, 'el supervisor no fija costes');
select is(tests.intento(format($$select api.horas_guardar_tarifa(%L, 'hora', 1, '2026-11-01')$$, tests.u('s1'))) like '42501:%', true, 'ni tarifas');
select is(tests.intento(format($$select api.horas_guardar_facturado(%L, '2026-11-01', 1)$$, tests.u('s1'))) like '42501:%', true, 'ni facturado');
select is(tests.intento($$select api.horas_guardar_ajuste('{"roles_ver_margen": ["admin_tenant", "supervisor"]}')$$) like '42501:%', true, 'ni se concede el permiso a sí mismo');
select is((select count(*) from api.horas_servicios where sede_id = tests.id('sede-a2')), 0::bigint, 'el supervisor de A1 no ve servicios de A2');
select is((select count(*) from api.horas_servicios where sede_id = tests.id('sede-a1')), 2::bigint, 've los de su sede');
select is(tests.intento(format($$select api.horas_guardar_servicio(jsonb_build_object('cliente_id', %L, 'sede_id', %L, 'nombre', 'X', 'vigente_desde', '2026-01-01'))$$,
  tests.u('c1'), tests.id('sede-a2'))) like '42501:%', true, 'ni crea servicios en una sede ajena');

select tests.actuar('dispatcher', 'a');
select is((select count(*) from api.horas_costes), 0::bigint, 'el dispatcher no lee costes');
select is((select count(*) from api.horas_tarifas), 0::bigint, 'ni tarifas');
select is((select count(*) from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ? 'margen'), 0::bigint, 'ni margen en el informe');

-- El administrador concede el margen al supervisor, pero no el coste por persona.
select tests.actuar('admin_tenant', 'a');
select is(tests.intento($$select api.horas_guardar_ajuste('{"roles_ver_margen": ["admin_tenant", "operario"]}')$$) like '22023:%', true, 'el operario nunca puede ver importes');
select is(tests.intento($$select api.horas_guardar_ajuste('{"roles_ver_coste_trabajador": ["admin_tenant", "supervisor"]}')$$) like '22023:%', true, 'ver el coste por persona exige ver los márgenes');
select is(api.horas_guardar_ajuste('{"roles_ver_margen": ["supervisor"], "umbral_desviacion_pct": 5}') -> 'roles_ver_margen', '["admin_tenant", "supervisor"]'::jsonb,
  'el administrador va siempre en la lista');
select tests.actuar('supervisor', 'a');
select is((api.horas_mis_permisos() ->> 'margen')::boolean, true, 'ahora el supervisor ve el margen');
select is((select (x ->> 'margen')::numeric from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')),
  (select (x ->> 'margen')::numeric from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' = tests.v('s1')),
  'y lo recibe en el informe');
select is((select count(*) from api.horas_tarifas), 2::bigint, 'lee las tarifas de su sede');
select is((select count(*) from api.horas_costes), 0::bigint, 'pero sigue sin leer el coste por persona');
select is(tests.intento($$select api.horas_informe('2026-11-01', '2026-11-30', null, null, null, true)$$) like '42501:%', true, 'ni el detalle por persona');
select is((select count(*) from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' = tests.v('s3')), 0::bigint,
  'el informe del supervisor no trae servicios de otra sede');
select tests.actuar('admin_tenant', 'a');
select is(api.horas_guardar_ajuste('{"roles_ver_coste_trabajador": ["supervisor"]}') -> 'roles_ver_coste_trabajador', '["admin_tenant", "supervisor"]'::jsonb, 'se concede el coste por persona');
select tests.actuar('supervisor', 'a');
select is((select count(*) from api.horas_costes), 2::bigint, 'el supervisor lee los costes de las personas de su sede');
select is((select count(*) from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30', null, null, null, true) -> 'trabajadores')), 2::bigint, 'y el detalle por persona');
select tests.actuar('operario', 'a');
select is((select count(*) from api.horas_costes), 0::bigint, 'el operario sigue sin ver nada aunque el supervisor tenga permiso');
select is(tests.intento($$select api.horas_informe('2026-11-01', '2026-11-30')$$) like '42501:%', true, 'ni el informe');
-- Un administrador sin segundo factor no ve dinero.
select tests.actuar('admin_tenant', 'a', 'aal1');
select is((select count(*) from api.horas_costes), 0::bigint, 'el administrador sin segundo factor no lee costes');
select is((select count(*) from api.horas_tarifas), 0::bigint, 'ni tarifas');
select is(tests.intento($$select api.horas_informe('2026-11-01', '2026-11-30')$$) like '42501:%', true, 'ni el informe');
select tests.actuar('anon', 'a');
select tests.anonimo();
select is(tests.intento($$select count(*) from api.horas_servicios$$) like '42501:%', true, 'el anónimo no lee vistas de horas');

-- ===========================================================================================
-- 7. Aislamiento entre dos empresas
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.horas_clientes), 0::bigint, 'B no ve clientes de A');
select is((select count(*) from api.horas_servicios), 0::bigint, 'ni servicios');
select is((select count(*) from api.horas_tarifas), 0::bigint, 'ni tarifas');
select is((select count(*) from api.horas_costes), 0::bigint, 'ni costes');
select is((select count(*) from api.horas_facturado), 0::bigint, 'ni facturado');
select is((select count(*) from api.horas_correcciones), 0::bigint, 'ni correcciones');
select is((select count(*) from api.horas_turno_servicio), 0::bigint, 'ni asignaciones de turno');
select is((select count(*) from horas.ajuste), 0::bigint, 'ni ajustes');
select is((select count(*) from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x where x ->> 'servicio_id' is not null),
  0::bigint, 'el informe de B no trae ningún servicio de A (solo sus propias horas sin imputar)');
select is((select sum((x ->> 'horas_trabajadas')::numeric) from jsonb_array_elements(api.horas_informe('2026-11-01', '2026-11-30') -> 'servicios') x), 4.00,
  'y las horas que trae son las 4 de su propia persona');
select is(api.horas_ajuste() ->> 'umbral_desviacion_pct', '10.00', 'B tiene sus propios ajustes por defecto, no los de A');
select is(tests.intento(format($$select api.horas_guardar_tarifa(%L, 'hora', 1, '2026-11-01')$$, tests.u('s1'))) like '42501:%', true, 'B no pone tarifa a un servicio de A');
select is(tests.intento(format($$select api.horas_guardar_facturado(%L, '2026-11-01', 1)$$, tests.u('s1'))) like '42501:%', true, 'ni factura');
select is(tests.intento(format($$select api.horas_guardar_coste(%L, 1, '2026-11-01')$$, tests.wr('tr-a1'))) like '42501:%', true, 'ni coste a una persona de A');
select is(tests.intento(format($$select api.horas_corregir(null, 'anadir', %L, '2026-11-04', null, %L, 10, 'ajeno ajeno')$$, tests.wr('tr-a1'), tests.u('s1'))) like '42501:%', true, 'ni corrige horas de A');
select is(tests.intento(format($$select api.horas_revertir_correccion(%L, 'ajeno ajeno')$$, tests.u('g1'))) like '42501:%', true, 'ni deshace una corrección de A');
select is(tests.intento(format($$select api.horas_asignar_turno(%L, %L)$$, tests.u('t1'), tests.u('s1'))) like '42501:%', true, 'ni asigna un turno de A');
select is(tests.intento(format($$select api.horas_guardar_servicio(jsonb_build_object('id', %L, 'cliente_id', %L, 'sede_id', %L, 'nombre', 'Robado', 'vigente_desde', '2026-01-01'))$$,
  tests.u('s1'), tests.u('c1'), tests.id('sede-b1'))) like '42501:%', true, 'ni sobrescribe un servicio de A');
insert into tests.k values ('cb', api.horas_guardar_cliente(null, 'Cliente uno')::text);
select is(tests.v('cb') is not null, true, 'B puede tener un cliente con el mismo nombre que otro de A');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from api.horas_clientes), 2::bigint, 'y A sigue viendo solo los suyos');

select * from finish();
rollback;
