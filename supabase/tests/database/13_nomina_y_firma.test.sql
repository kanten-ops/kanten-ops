-- Bloque NOMINA-FIRMA (20261225000100): cierre mensual, recargos y tolerancias, compensación de horas
-- extra, perfiles de exportación, hojas de horas firmables con sello del libro y recordatorios. Cubre
-- RLS y aislamiento entre dos clientes con los cuatro roles, la puerta de los dos módulos, las
-- variables calculadas a mano sobre un mes de fichajes sintéticos, el congelado al cerrar y la
-- inmutabilidad de lo cerrado y lo firmado. Todo es sintético.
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
-- PNG sintético de 48x24 píxeles (la «firma» de las pruebas).
create function tests.png() returns text language sql immutable as $$
  select 'iVBORw0KGgoAAAANSUhEUgAAADAAAAAYCAAAAACZliEAAAABlUlEQVR4nGNgYOcTlVHWMrSwd/MNiU7KLCiva+2ZPGvhivXb9h45fenmg+fvvv5h5hKUkFfTNbF28mTgFZFW0jQwt3P1CY5KzMgvq23pnjRzwfJ1W/ccPnXxxv1nb7/8ZuIUEJdT1TG2cvTwD2OQUtTQN7N18Q6KTEjPK61p7po4Y/6ytVt2Hzp54fq9p28+/2Lk4BeTVdE2snRw9wuNSWZQ1zO1cfYKjIhPyy2pbuqcMH3e0jWbdx08cf7a3SevP/3EcDEDyF0B4XGpOcVVjR390+YuWb1p54Hj567eefzq44//bBguZgC5KzYlu6iyob1v6pzFqzbu2H/s7JXbj15++P6PlUcYw8UMIHdlFVbUt/VOmb1o5Ybt+46euXzr4Yv33/6ycAtJKmC4mIGIkERxMQMRIYniYgYiQhLFxQxEhCSKixmICEkUFzMQEZIoLmYgIiRRXMxAREiiuJiBiJBEcTEDESGJ4mIGIkISxcUMRIQkiosZiAhJFBczEBGSKC5mICIkUVzMQERIoriYgYiQRHExANYnMR8EGYVaAAAAAElFTkSuQmCC'::text $$;

-- ===========================================================================================
-- 1. Estructura: tenant_id, RLS, solo lectura y superficie de la API
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'nomina' and c.relkind = 'r'),
  26::bigint, 'nomina tiene sus veintiséis tablas (diecinueve del primer bloque y siete de las ampliaciones)');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'nomina' and c.relkind = 'r'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de nomina lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'nomina' and c.relkind = 'r' and not c.relrowsecurity), 0::bigint, 'toda tabla de nomina tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'nomina' and c.relkind = 'r'
              and not exists (select 1 from pg_policy p where p.polrelid = c.oid)), 0::bigint, 'toda tabla de nomina tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'nomina' and p.polcmd <> 'r'), 0::bigint, 'las políticas de nomina son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r,
                  unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'nomina' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint,
  'nadie de la API escribe en las tablas de nomina');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'service_role']) r
            where n.nspname in ('nomina', 'api') and c.relkind in ('r', 'v') and has_table_privilege(r, c.oid, 'select')), 0::bigint,
  'anon y service_role no leen nada de nomina ni de api');
select is(has_table_privilege('authenticated', 'nomina.hoja_firma', 'select'), false,
  'la imagen de la firma no se lee por tabla: solo por api.hoja_obtener');
select is(has_column_privilege('authenticated', 'nomina.hoja_firma', 'firma_png', 'select'), false, 'la columna firma_png no se concede');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'nomina' and (has_function_privilege('anon', p.oid, 'execute')
              or has_function_privilege('service_role', p.oid, 'execute')) and p.proname not in ('procesar_recordatorios', 'ejecutar_tareas')),
  0::bigint, 'anon y service_role solo ejecutan el procesador de recordatorios y el planificador');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))),
  0::bigint, 'anon y public no ejecutan ninguna función de api');
select is((select array_agg(p.proname order by p.proname) @> array['nomina_config', 'nomina_guardar_config', 'nomina_crear_periodo',
              'nomina_validar', 'nomina_informe', 'nomina_cerrar', 'nomina_reabrir', 'nomina_decidir_compensacion',
              'nomina_registrar_envio', 'nomina_bolsa', 'nomina_usar_bolsa', 'hoja_crear', 'hoja_enviar', 'hoja_anular',
              'hoja_obtener', 'hoja_firmar', 'hoja_rechazar', 'hoja_registrar_pdf', 'hoja_verificar',
              'hoja_procesar_recordatorios', 'nomina_guardar_perfil', 'nomina_guardar_regla', 'nomina_guardar_festivo']::name[]
            from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and has_function_privilege('authenticated', p.oid, 'execute')),
  true, 'la API ejecuta las funciones de nómina y de hojas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'nomina') and p.prosecdef and not exists (
              select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint,
  'toda función SECURITY DEFINER de api y nomina fija su search_path');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'api' and c.relkind = 'v' and coalesce(c.reloptions @> array['security_invoker=true'], false) is not true),
  0::bigint, 'toda vista de api es security_invoker');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'nomina') and p.prosrc ~* 'jwt\(\)|request\.jwt'), 0::bigint, 'ninguna función de nómina lee el JWT directamente');
select is((select count(*) from core.modulo_catalogo where modulo in ('cierre_nomina', 'firma_hojas') and clase = 'funcional'
              and precio_provisional and precio_mensual_eur > 0), 2::bigint,
  'los dos módulos nuevos están en el catálogo con precio marcado como provisional');

-- ===========================================================================================
-- 2. Puerta de los módulos: sin contratar, se lee y no se escribe
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.nomina_config() ->> 'extra_modo', 'diaria', 'sin módulo, el administrador lee la configuración');
select is(tests.intento($$select api.nomina_guardar_config('{"tolerancia_retraso_min": 3}')$$) like '42501:%', true,
  'sin el módulo cierre_nomina no se guarda la configuración');
select is(tests.intento($$select api.nomina_crear_periodo('2026-11-01', '2026-11-30', 'N')$$) like '42501:%', true,
  'sin el módulo cierre_nomina no se crea un periodo');
select is(tests.intento(format($$select api.hoja_crear(array[%L::uuid], '2026-11-02', '2026-11-08', 'semana', 'horas')$$, tests.wr('tr-a1'))) like '42501:%',
  true, 'sin el módulo firma_hojas no se crea una hoja');
select is((select count(*) from api.nomina_perfiles), 0::bigint, 'sin perfiles hasta pedirlos');

reset role;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), m, true from unnest(array['a', 'b']) t, unnest(array['cierre_nomina', 'firma_hojas']) m;

-- ===========================================================================================
-- 3. Turnos y fichajes de un mes (noviembre de 2026), calculados a mano
-- ===========================================================================================
-- Semana del 2 al 8 de noviembre. Trabajador tr-a1:
--   lun 2  turno 08-16, ficha 08:00-16:00            480 min, puntual
--   mar 3  turno 08-16, ficha 08:20-18:20            600 min (120 extra), 20 min de retraso
--   mié 4  turno 08-16, entrada 08:00 sin salida     jornada por resolver
--   jue 5  turno 08-16, ficha 08:00-16:00            480 min
--   sáb 7  ficha 22:00-06:00 (del sáb al dom)        480 min nocturnos; el domingo 8 es festivo (360 min)
-- Total: 2040 min trabajados, 120 extra, 480 nocturnos, 360 festivos, 5 días, 20 de retraso.
select tests.actuar('admin_tenant', 'a');
select is(api.asegurar_cuadrante(tests.id('sede-a1'), '2026-11-02', '2026-11-08') is not null, true, 'A abre el cuadrante de la semana');
insert into tests.k values ('cuad', (select id::text from api.cuadrantes where desde = '2026-11-02' and sede_id = tests.id('sede-a1')));
select is(api.poner_turno(tests.u('cuad'), tests.wr('tr-a1'), tests.h('2026-11-02 08:00'), tests.h('2026-11-02 16:00')) is not null, true, 'turno del lunes');
select is(api.poner_turno(tests.u('cuad'), tests.wr('tr-a1'), tests.h('2026-11-03 08:00'), tests.h('2026-11-03 16:00')) is not null, true, 'turno del martes');
select is(api.poner_turno(tests.u('cuad'), tests.wr('tr-a1'), tests.h('2026-11-04 08:00'), tests.h('2026-11-04 16:00')) is not null, true, 'turno del miércoles');
select is(api.poner_turno(tests.u('cuad'), tests.wr('tr-a1'), tests.h('2026-11-05 08:00'), tests.h('2026-11-05 16:00')) is not null, true, 'turno del jueves');
select is(api.poner_turno(tests.u('cuad'), tests.wr('tr-a1'), tests.h('2026-11-06 08:00'), tests.h('2026-11-06 16:00')) is not null, true,
  'turno del viernes, que no se ficha');
select is((api.publicar(tests.u('cuad')) ->> 'estado') is not null, true, 'A publica el cuadrante');
select tests.fichar('a', 'tr-a1', 'entrada', tests.h('2026-11-02 08:00'), 'e1');
select tests.fichar('a', 'tr-a1', 'salida', tests.h('2026-11-02 16:00'), 's1');
select tests.fichar('a', 'tr-a1', 'entrada', tests.h('2026-11-03 08:20'), 'e2');
select tests.fichar('a', 'tr-a1', 'salida', tests.h('2026-11-03 18:20'), 's2');
select tests.fichar('a', 'tr-a1', 'entrada', tests.h('2026-11-04 08:00'), 'e3');
select tests.fichar('a', 'tr-a1', 'entrada', tests.h('2026-11-05 08:00'), 'e4');
select tests.fichar('a', 'tr-a1', 'salida', tests.h('2026-11-05 16:00'), 's4');
select tests.fichar('a', 'tr-a1', 'entrada', tests.h('2026-11-07 22:00'), 'e5');
select tests.fichar('a', 'tr-a1', 'salida', tests.h('2026-11-08 06:00'), 's5');
-- Una persona de B con su propia jornada, para el aislamiento.
select tests.fichar('b', 'tr-b1', 'entrada', tests.h('2026-11-02 08:00'), 'b1');
select tests.fichar('b', 'tr-b1', 'salida', tests.h('2026-11-02 12:00'), 'b2');

-- ===========================================================================================
-- 4. Configuración, festivos, recargos, ficha y plus
-- ===========================================================================================
select is(api.nomina_guardar_config('{"tolerancia_retraso_min": 5, "descuento_retraso": "proporcional", "descuento_redondeo_min": 5,
  "recargo_nocturno_pct": 25, "recargo_festivo_pct": 75}') ->> 'descuento_retraso', 'proporcional', 'A configura tolerancia y descuento');
select is(api.nomina_config() ->> 'recargo_nocturno_pct', '25.00', 'el recargo nocturno es configurable');
select throws_ok($$select api.nomina_guardar_config('{"extra_modo": "otro"}')$$, '23514', null, 'la configuración se valida');
select is(api.nomina_guardar_festivo(null, null, '2026-11-08', 'Festivo de prueba') is not null, true, 'A da de alta un festivo');
select throws_ok($$select api.nomina_guardar_festivo(null, null, '2026-11-08', 'Repetido')$$, '23505', null, 'un festivo no se repite el mismo día');
select is(api.nomina_importar_festivos('[{"fecha": "2026-11-09", "nombre": "Local", "ambito": "local"}, {"fecha": "2026-11-08", "nombre": "Dup"}]') ->> 'repetidos',
  '1', 'la importación de festivos ignora los repetidos');
select is(api.nomina_guardar_regla(format('{"nombre": "Plus de domingo", "codigo": "domingo", "dias_semana": [7], "porcentaje": 30, "hora_desde": null, "hora_hasta": null}')::jsonb) is not null,
  true, 'A crea un recargo a medida');
select throws_ok($$select api.nomina_guardar_regla('{"nombre": "Mal", "codigo": "Mal Código", "porcentaje": 1}')$$, '23514', null, 'el código del recargo se valida');
select is(api.nomina_guardar_ficha(tests.wr('tr-a1'), 'E-001', 'CC-10', 'horas', null), true, 'A completa la ficha de nómina');
select is(api.nomina_guardar_plus(tests.wr('tr-a1'), 'plus_transporte', 'Transporte', 45.50, 'importe', '2026-11-15') is not null, true, 'A anota un plus');
select throws_ok(format($$select api.nomina_guardar_plus(%L, 'plus_x', null, 0, 'importe', '2026-11-15')$$, tests.wr('tr-a1')), '23514', null,
  'un plus de cero no se admite');
-- Ausencias: una baja registrada de dos días y vacaciones solicitadas de dos días aprobadas por otra persona.
select is(api.solicitar_ausencia(tests.wr('tr-a1'), 'registrada', 'baja', '2026-11-10', '2026-11-11') ->> 'estado', 'declarada', 'A registra una baja de dos días');
select is(l4.asignar_saldo(tests.wr('tr-a1'), 'vacaciones', 22) is not null, true, 'A asigna saldo de vacaciones');
select is(api.solicitar_ausencia(tests.wr('tr-a1'), 'solicitada', 'vacaciones', '2026-11-23', '2026-11-24', 2) ->> 'estado', 'solicitada', 'vacaciones solicitadas');
insert into tests.k values ('aus', (select id::text from api.ausencias where categoria = 'vacaciones'));
select tests.actuar('supervisor', 'a');
select is(api.decidir_ausencia(tests.u('aus'), 'aprobada') ->> 'estado', 'aprobada', 'el supervisor aprueba las vacaciones');

-- ===========================================================================================
-- 5. Periodo, validación guiada e informe en vivo
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.nomina_crear_periodo('2026-11-01', '2026-11-30', 'Noviembre 2026') is not null, true, 'A crea el periodo de noviembre');
insert into tests.k values ('per', (select id::text from api.nomina_periodos where etiqueta = 'Noviembre 2026'));
select throws_ok($$select api.nomina_crear_periodo('2026-11-01', '2026-11-30', 'Repetido')$$, '23505', null, 'no se repite un periodo con las mismas fechas');
select throws_ok($$select api.nomina_crear_periodo('2026-11-30', '2026-11-01', 'Al revés')$$, '23514', null, 'las fechas del periodo se ordenan');

select is((api.nomina_validar(tests.u('per')) ->> 'bloquean')::int >= 3, true, 'la validación encuentra pendientes que bloquean');
select is((select count(*) from jsonb_array_elements(api.nomina_validar(tests.u('per')) -> 'issues') i
            where i ->> 'tipo' = 'ficha_incompleta'), 2::bigint, 'dos fichas incompletas (la de tr-a1 ya está completa)');
select is((select count(*) from jsonb_array_elements(api.nomina_validar(tests.u('per')) -> 'issues') i
            where i ->> 'tipo' = 'jornada_por_resolver' and i ->> 'fecha' = '2026-11-04'), 1::bigint, 'el miércoles sin salida queda señalado con su día');
select is((select count(*) from jsonb_array_elements(api.nomina_validar(tests.u('per')) -> 'issues') i
            where i ->> 'tipo' = 'turno_sin_fichaje' and i ->> 'fecha' = '2026-11-06'), 1::bigint, 'el viernes sin fichaje se avisa');
select is((select count(*) from jsonb_array_elements(api.nomina_validar(tests.u('per')) -> 'issues') i
            where i ->> 'tipo' = 'compensacion_sin_decidir'), 1::bigint, 'las horas extra sin decidir se avisan');
select is((select count(*) from jsonb_array_elements(api.nomina_validar(tests.u('per')) -> 'issues') i
            where i ->> 'tipo' = 'turno_sin_fichaje' and i ->> 'fecha' = '2026-11-04'), 0::bigint,
  'el miércoles, con entrada sin salida, no se cuenta además como turno sin fichaje');

select is(api.nomina_informe(tests.u('per'), null, tests.wr('tr-a1')) ->> 'provisional', 'true', 'un periodo abierto da un informe provisional');
create temp table inf as select l -> 'variables' as v from jsonb_array_elements(api.nomina_informe(tests.u('per'), null, tests.wr('tr-a1')) -> 'lineas') l;
grant select on inf to public;
select is((select (v -> 'minutos' ->> 'trabajados')::int from inf), 2040, 'minutos trabajados: 2040');
select is((select (v -> 'minutos' ->> 'extra')::int from inf), 120, 'minutos extra: 120 (el martes, 600 menos la jornada de 480)');
select is((select (v -> 'minutos' ->> 'ordinarios')::int from inf), 1920, 'minutos ordinarios: 1920');
select is((select (v -> 'minutos' ->> 'nocturnos')::int from inf), 480, 'minutos nocturnos: 480 (120 del sábado y 360 del domingo)');
select is((select (v -> 'minutos' ->> 'festivos')::int from inf), 360, 'minutos festivos: 360 (las seis primeras horas del domingo 8)');
select is((select (v ->> 'dias_trabajados')::int from inf), 5, 'días trabajados: 5');
select is((select (v ->> 'retraso_min')::int from inf), 20, 'retraso: 20 minutos (el martes, por encima de la tolerancia de 5)');
select is((select (v ->> 'descuento_retraso_min')::int from inf), 20, 'descuento proporcional por retraso: 20 minutos');
select is((select (v ->> 'salida_anticipada_min')::int from inf), 0, 'sin salidas anticipadas');
select is((select (v -> 'recargos' -> 'domingo' ->> 'minutos')::int from inf), 360, 'el recargo a medida de domingo cuenta los 360 minutos del domingo');
select is((select (v ->> 'minutos_equivalentes_recargo')::int from inf), 498,
  'minutos equivalentes de recargo: 480*25% + 360*75% + 360*30% = 120 + 270 + 108 = 498');
select is((select v -> 'ausencias' from inf), '{"baja": 2.00, "vacaciones": 2.00}'::jsonb, 'ausencias por tipo: baja 2 días y vacaciones 2 días');
select is((select v -> 'plus' -> 'plus_transporte' ->> 'cantidad' from inf), '45.50', 'el plus del periodo entra en el informe');
select is((select v -> 'ficha' ->> 'codigo_empleado' from inf), 'E-001', 'el código de empleado viaja en el informe');

-- ===========================================================================================
-- 6. Compensación de horas extra y cierre congelado
-- ===========================================================================================
select is(api.nomina_decidir_compensacion(tests.u('per'), tests.wr('tr-a1'), 'recuperar', null), true, 'A decide recuperar las horas extra');
select throws_ok(format($$select api.nomina_decidir_compensacion(%L, %L, 'regalar', null)$$, tests.u('per'), tests.wr('tr-a1')), '23514', null, 'la decisión se valida');
select is((select (l -> 'variables' -> 'minutos' ->> 'extra_recuperar')::int from jsonb_array_elements(api.nomina_informe(tests.u('per'), null, tests.wr('tr-a1')) -> 'lineas') l),
  120, 'el informe aplica la decisión: 120 minutos a recuperar');
select is(api.nomina_guardar_config('{"cierre_exige_resolver": true}') ->> 'cierre_exige_resolver', 'true', 'A exige resolver pendientes antes de cerrar');
select is(tests.intento(format($$select api.nomina_cerrar(%L)$$, tests.u('per'))) like '55000:%', true, 'con pendientes y sin forzar, no se cierra');
select is(tests.intento(format($$select api.nomina_cerrar(%L, true, 'corto')$$, tests.u('per'))) like '22023:%', true, 'cerrar forzando exige un motivo');
select is(api.nomina_cerrar(tests.u('per'), true, 'Cierre de prueba con pendientes conocidos') ->> 'version', '1', 'A cierra forzando con motivo');
select is((select estado from api.nomina_periodos where id = tests.u('per')), 'cerrado', 'el periodo queda cerrado');
select is((select forzado from api.nomina_cierres where periodo_id = tests.u('per')), true, 'el cierre queda marcado como forzado');
select is((select jsonb_array_length(advertencias) > 0 from api.nomina_cierres where periodo_id = tests.u('per')), true, 'el cierre guarda las advertencias');
select is((select count(*) from nomina.bolsa_horas where cierre_id is not null), 1::bigint, 'las horas a recuperar pasan a la bolsa al cerrar');
select is((api.nomina_bolsa(tests.wr('tr-a1')) -> 0 ->> 'minutos')::int, 120, 'la bolsa de horas de tr-a1 tiene 120 minutos');
select is(api.nomina_informe(tests.u('per')) ->> 'congelado', 'true', 'el informe de un periodo cerrado sale del cierre congelado');
-- Congelado de verdad: cambiar un dato de origen después de cerrar no mueve el informe.
select is(tests.intento(format($$select api.nomina_guardar_plus(%L, 'plus_otro', null, 10, 'importe', '2026-11-20')$$, tests.wr('tr-a1'))) like '42501:%', true,
  'no se anota un plus en un periodo cerrado');
select is(tests.intento(format($$select api.nomina_decidir_compensacion(%L, %L, 'pagar', null)$$, tests.u('per'), tests.wr('tr-a1'))) like '42501:%', true,
  'no cambia la compensación de un periodo cerrado');
select is(tests.intento(format($$select api.nomina_cerrar(%L)$$, tests.u('per'))) like '55000:%', true, 'un periodo cerrado no se cierra otra vez');
select is((select (l -> 'variables' -> 'minutos' ->> 'trabajados')::int from jsonb_array_elements(api.nomina_informe(tests.u('per'), null, tests.wr('tr-a1')) -> 'lineas') l),
  2040, 'el informe congelado conserva los 2040 minutos');
select is((select (l -> 'variables' -> 'plus' -> 'plus_transporte' ->> 'cantidad') from jsonb_array_elements(api.nomina_informe(tests.u('per'), null, tests.wr('tr-a1')) -> 'lineas') l),
  '45.50', 'y conserva el plus');

-- Inmutabilidad de lo cerrado: ni siquiera el propietario de la base lo modifica.
reset role;
select throws_ok($$update nomina.cierre set n_lineas = 9$$, '42501', null, 'el cierre es de solo inserción');
select throws_ok($$delete from nomina.cierre_linea$$, '42501', null, 'las líneas del cierre no se borran');
select throws_ok($$update nomina.cierre_linea set variables = '{}'$$, '42501', null, 'las líneas del cierre no se cambian');
select throws_ok($$truncate nomina.cierre_linea$$, '42501', null, 'las líneas del cierre no se vacían');
select throws_ok($$update nomina.bolsa_horas set minutos = 1$$, '42501', null, 'la bolsa de horas es de solo inserción');
select throws_ok($$delete from nomina.periodo$$, '42501', null, 'un periodo cerrado no se borra');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'nomina.cierre'), 1::bigint,
  'el cierre queda anotado en la cadena de auditoría');
select is((ledger.verificar_auditoria(tests.id('tenant-a')) ->> 'ok')::boolean, true, 'la cadena de auditoría sigue íntegra');

-- Reapertura: motivo, reversión de la bolsa y nuevo cierre con la versión siguiente.
select tests.actuar('admin_tenant', 'a');
select throws_ok(format($$select api.nomina_reabrir(%L, 'corto')$$, tests.u('per')), '22023', null, 'reabrir exige un motivo');
select is(api.nomina_reabrir(tests.u('per'), 'Se corrige el fichaje del miércoles') ->> 'version_reabierta', '1', 'A reabre el periodo con motivo');
select is((select estado from api.nomina_periodos where id = tests.u('per')), 'abierto', 'el periodo vuelve a estar abierto');
select is((api.nomina_bolsa(tests.wr('tr-a1')) -> 0 ->> 'minutos')::int, 0, 'la reapertura revierte las horas que había pasado a la bolsa');
select is((select count(*) from api.nomina_cierres where periodo_id = tests.u('per')), 1::bigint, 'el cierre anterior se conserva como historial');
select is(api.nomina_guardar_plus(tests.wr('tr-a1'), 'plus_otro', 'Nuevo', 10, 'importe', '2026-11-20') is not null, true, 'con el periodo abierto, vuelve a admitirse un plus');
select is(api.nomina_cerrar(tests.u('per'), true, 'Segundo cierre tras corregir el fichaje') ->> 'version', '2', 'el segundo cierre es la versión 2');
select is((select (l -> 'variables' -> 'plus' -> 'plus_otro' ->> 'cantidad') from jsonb_array_elements(api.nomina_informe(tests.u('per'), null, tests.wr('tr-a1')) -> 'lineas') l),
  '10.00', 'el segundo cierre ya recoge el plus nuevo');
select is((select count(*) from nomina.bolsa_horas where tipo = 'extra_recuperable'), 2::bigint, 'el segundo cierre vuelve a pasar las horas a la bolsa');
select is(api.nomina_usar_bolsa(tests.wr('tr-a1'), 60, '2026-12-01', 'Descanso compensatorio') ->> 'saldo_min', '60', 'A usa 60 minutos de la bolsa');
select throws_ok(format($$select api.nomina_usar_bolsa(%L, 600, '2026-12-02')$$, tests.wr('tr-a1')), '23514', null, 'no se usan más minutos de los que hay');

-- ===========================================================================================
-- 7. Perfiles de exportación y envío a la gestoría
-- ===========================================================================================
select is(api.nomina_asegurar_perfiles(), true, 'A pide los perfiles de partida');
select is((select count(*) from api.nomina_perfiles), 6::bigint, 'hay seis perfiles de partida');
select is((select count(*) from api.nomina_perfiles where plantilla_origen in ('a3innuva', 'a3nom', 'sage', 'contasol') and not verificado), 4::bigint,
  'los perfiles de a3innuva, A3Nom, Sage y ContaSol quedan sin verificar y editables');
select is((select count(*) from api.nomina_perfiles where plantilla_origen = 'generico' and verificado), 2::bigint, 'los dos genéricos no dependen de ningún programa');
select is(api.nomina_asegurar_perfiles(), true, 'pedirlos otra vez no los duplica');
select is((select count(*) from api.nomina_perfiles), 6::bigint, 'siguen siendo seis');
select is(api.nomina_guardar_perfil(jsonb_build_object('id', (select id from api.nomina_perfiles where plantilla_origen = 'sage'),
    'nombre', 'Sage Nóminas', 'plantilla_origen', 'sage', 'formato', 'csv', 'separador', '|', 'decimal_sep', '.', 'filas', 'por_concepto',
    'columnas_fijas', '[{"campo": "codigo_empleado", "titulo": "Emp"}]'::jsonb,
    'conceptos', '[{"campo": "extra", "titulo": "HE", "codigo": "105", "formato": "horas_decimal"}]'::jsonb)) is not null, true,
  'A edita columnas, códigos y separador de un perfil');
select is((select separador from api.nomina_perfiles where plantilla_origen = 'sage'), '|', 'el separador editado se guarda');
select throws_ok($$select api.nomina_guardar_perfil('{"nombre": "Mal", "conceptos": [{"campo": "inventado", "titulo": "X"}]}')$$, '22023', null,
  'un concepto con campo desconocido se rechaza');
select throws_ok($$select api.nomina_guardar_perfil('{"nombre": "Mal2", "separador": "xx"}')$$, '23514', null, 'el separador se valida');
select is(api.nomina_registrar_envio(tests.u('per'), (select id from api.nomina_perfiles where plantilla_origen = 'generico' limit 1), 'xlsx', null,
    'variables.xlsx', repeat('ab', 32), 3) ->> 'encolado', 'false', 'sin destinatario se registra la preparación y no se encola nada');
select is(api.nomina_registrar_envio(tests.u('per'), (select id from api.nomina_perfiles where plantilla_origen = 'generico' limit 1), 'csv',
    'gestoria@ejemplo.invalid', 'variables.csv', repeat('cd', 32), 3) ->> 'encolado', 'true', 'con destinatario abierto, el aviso queda en la cola');
select is((select count(*) from api.nomina_envios), 2::bigint, 'los dos envíos quedan registrados');
select is((select provisional from api.nomina_envios where formato = 'csv'), false, 'el envío de un periodo cerrado no es provisional');
select throws_ok(format($$select api.nomina_registrar_envio(%L, %L, 'csv', 'sin arroba', 'x.csv', repeat('cd', 32), 1)$$, tests.u('per'),
    (select id from api.nomina_perfiles limit 1)), '23514', null, 'un destinatario mal formado se rechaza');
select throws_ok(format($$select api.nomina_registrar_envio(%L, %L, 'csv', null, 'x.csv', 'zz', 1)$$, tests.u('per'),
    (select id from api.nomina_perfiles limit 1)), '22023', null, 'una huella mal formada se rechaza');
reset role;
select is((select count(*) from avisos.cola where plantilla = 'nomina_gestoria' and tenant_id = tests.id('tenant-a')), 1::bigint, 'avisos.cola recibió el aviso a la gestoría');
select is((select estado from avisos.cola where plantilla = 'nomina_gestoria'), 'en_cola', 'y sigue en cola: OpskrOn no envía correo');

-- ===========================================================================================
-- 8. Hojas de horas: creación, envío, vista, firma, sello y bloqueo
-- ===========================================================================================
select throws_ok(format($$select api.hoja_crear(array[%L::uuid], '2026-11-02', '2026-11-09', 'semana', 'horas')$$, tests.wr('tr-a1')), '22023', null,
  'una hoja semanal abarca siete días');
select throws_ok(format($$select api.hoja_crear(array[%L::uuid], '2026-11-02', '2026-11-30', 'mes', 'horas')$$, tests.wr('tr-a1')), '22023', null,
  'una hoja mensual abarca un mes natural entero');
select is(api.hoja_crear(array[tests.wr('tr-a1'), tests.wr('tr-a2')], '2026-11-02', '2026-11-08', 'semana', 'horas', false,
          jsonb_build_object(tests.wr('tr-a1')::text, 'ana@ejemplo.invalid'), 'Revisa tus horas')
          -> 'creadas' -> 0 is not null, true, 'A crea dos hojas semanales en borrador');
insert into tests.k select 'h1', id::text from api.hojas where worker_ref = tests.wr('tr-a1');
insert into tests.k select 'h2', id::text from api.hojas where worker_ref = tests.wr('tr-a2');
select is((select estado from api.hojas where id = tests.u('h1')), 'borrador', 'nacen en borrador');
select is(api.hoja_crear(array[tests.wr('tr-a1')], '2026-11-02', '2026-11-08', 'semana', 'horas', false) -> 'omitidas' -> 0 ->> 'motivo', 'ya_existe',
  'no se duplica una hoja vigente del mismo periodo');
select is(api.hoja_obtener(tests.u('h1')) -> 'contenido' -> 'totales' ->> 'minutos', '2040', 'el contenido recoge los 2040 minutos de la semana');
select is((api.hoja_obtener(tests.u('h1')) -> 'contenido' -> 'dias' -> 1 ->> 'entrada'), '08:20', 'el martes muestra la entrada 08:20');
select is((api.hoja_obtener(tests.u('h1')) -> 'contenido' -> 'dias' -> 6 ->> 'festivo'), 'true', 'el domingo consta como festivo');

-- Un operario no ve un borrador.
select tests.actuar('operario', 'a');
select is((select count(*) from api.hojas), 0::bigint, 'el trabajador no ve las hojas en borrador');
select throws_ok(format($$select api.hoja_obtener(%L)$$, tests.u('h1')), '42501', null, 'ni puede abrirlas');
select tests.actuar('admin_tenant', 'a');
select is(api.hoja_enviar(tests.u('h1')), true, 'A envía la hoja de tr-a1');
select is(api.hoja_enviar(tests.u('h2')), true, 'y la de tr-a2');
select throws_ok(format($$select api.hoja_enviar(%L)$$, tests.u('h1')), '55000', null, 'una hoja enviada no se envía otra vez');
select is((select count(*) from api.hoja_firmas), 0::bigint, 'ninguna firmada todavía');
select is((select count(*) from nomina.recordatorio where hoja_id = tests.u('h1')), 3::bigint, 'se programan tres recordatorios');
select is((select estado from api.hojas where id = tests.u('h1')), 'enviada', 'la hoja queda enviada');

select tests.actuar('operario', 'a');
select is((select count(*) from api.hojas), 1::bigint, 'el trabajador ve solo su hoja');
select is(api.hoja_obtener(tests.u('h1')) ->> 'estado', 'vista', 'al abrirla pasa a vista');
select throws_ok(format($$select api.hoja_obtener(%L)$$, tests.u('h2')), '42501', null, 'no abre la de otro trabajador');
select throws_ok(format($$select api.hoja_firmar(array[%L::uuid], %L)$$, tests.u('h2'), 'iVBORw0KGgo='), '22023', null, 'una firma que no es un PNG válido se rechaza');
select throws_ok(format($$select api.hoja_firmar(array[%L::uuid], %L)$$, tests.u('h2'), (select 'x' )), '22023', null, 'ni una firma vacía');
select is(tests.intento(format($$select api.hoja_firmar(array[%L::uuid], %L)$$, tests.u('h2'), tests.png())) like '42501:%', true,
  'el trabajador no firma la hoja de otra persona');
select tests.actuar('supervisor', 'a');
select is(tests.intento(format($$select api.hoja_firmar(array[%L::uuid], %L)$$, tests.u('h1'), tests.png())) like '42501:%', true,
  'el supervisor no firma por el trabajador');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.hoja_rechazar(%L, 'no')$$, tests.u('h1')), '22023', null, 'rechazar exige explicar el motivo');

reset role;
select tests.actuar('operario', 'a');


-- Firma: una hoja con firma manuscrita (PNG), con sello en la cadena de auditoría del cliente.
select is(api.hoja_firmar(array[tests.u('h1')], 'data:image/png;base64,' || tests.png()) -> 0 ->> 'estado', 'firmada',
  'el trabajador firma su hoja con su firma manuscrita (admite el prefijo data URL)');
select is((select estado from api.hojas where id = tests.u('h1')), 'firmada', 'la hoja queda firmada');
select is((select firmada_en is not null from api.hojas where id = tests.u('h1')), true, 'con la hora de la firma');
select is((select count(*) from api.hoja_firmas where hoja_id = tests.u('h1')), 1::bigint, 'queda el registro de la firma con sus huellas');
select is(api.hoja_obtener(tests.u('h1')) -> 'firma' ->> 'png_base64', tests.png(), 'la imagen de la firma se devuelve para dibujarla en el PDF');
select is((api.hoja_obtener(tests.u('h1')) -> 'firma' -> 'sello' ->> 'auditoria_seq')::bigint >= 1, true, 'la firma lleva el número de sello del libro');
select is(api.hoja_firmar(array[tests.u('h1')], tests.png()) -> 0 ->> 'estado', 'omitida', 'firmar otra vez una hoja firmada no hace nada');
select is((select count(*) from api.hoja_firmas), 1::bigint, 'y no crea otra firma');
select is(api.hoja_verificar(tests.u('h1')) ->> 'ok', 'true', 'la hoja firmada se verifica entera: contenido, firma, sello y cadena');
select is(api.hoja_verificar(tests.u('h1')) ->> 'sello_ok', 'true', 'el sello coincide con la cadena de auditoría');
select is(api.hoja_registrar_pdf(tests.u('h1'), 'firmado', repeat('ab', 32)), true, 'se registra la huella del PDF firmado');
select is(api.hoja_registrar_pdf(tests.u('h1'), 'firmado', repeat('cd', 32)), false, 'solo cuenta la primera huella de cada fase');
select is((select sha256 from api.hoja_pdfs where hoja_id = tests.u('h1') and fase = 'firmado'), repeat('ab', 32), 'la primera huella es la que queda');
select throws_ok(format($$select api.hoja_registrar_pdf(%L, 'firmado', 'xyz')$$, tests.u('h1')), '22023', null, 'una huella mal formada se rechaza');
select is((select count(*) from nomina.recordatorio where hoja_id = tests.u('h1') and estado = 'pendiente'), 0::bigint, 'al firmar se cancelan los recordatorios pendientes');
select throws_ok(format($$select api.hoja_rechazar(%L, 'No son mis horas')$$, tests.u('h1')), '55000', null, 'una hoja firmada ya no se rechaza');

-- Bloqueo tras firmar: ni el propietario de la base la modifica.
reset role;
select throws_ok(format($$update nomina.hoja set contenido = '{}' where id = %L$$, tests.u('h1')), '42501', null, 'una hoja firmada no se modifica');
select throws_ok(format($$update nomina.hoja set estado = 'borrador' where id = %L$$, tests.u('h1')), '42501', null, 'ni vuelve a borrador');
select throws_ok(format($$delete from nomina.hoja where id = %L$$, tests.u('h1')), '42501', null, 'ni se borra');
select throws_ok($$update nomina.hoja_firma set declaracion = 'otra'$$, '42501', null, 'la firma es de solo inserción');
select throws_ok($$delete from nomina.hoja_evento$$, '42501', null, 'el historial de la hoja es de solo inserción');
select throws_ok($$delete from nomina.hoja_pdf$$, '42501', null, 'las huellas del PDF no se borran');
select tests.actuar('admin_tenant', 'a');
select throws_ok(format($$select api.hoja_anular(%L, 'Ya no hace falta')$$, tests.u('h1')), '42501', null, 'una hoja firmada no se anula: queda como evidencia');

-- Manipulación: si alguien con acceso a la base tocara la firma o el contenido, la verificación lo detecta.
reset role;
alter table nomina.hoja_firma disable trigger solo_insercion_fila;
update nomina.hoja_firma set declaracion = 'Declaración alterada' where hoja_id = tests.u('h1');
alter table nomina.hoja_firma enable trigger solo_insercion_fila;
select tests.actuar('admin_tenant', 'a');
select is(api.hoja_verificar(tests.u('h1')) ->> 'firma_ok', 'false', 'alterar la declaración de la firma se detecta');
select is(api.hoja_verificar(tests.u('h1')) ->> 'ok', 'false', 'y la hoja deja de verificarse');
reset role;
alter table nomina.hoja_firma disable trigger solo_insercion_fila;
update nomina.hoja_firma set declaracion = 'Confirmo que las horas reflejadas en esta hoja son correctas.' where hoja_id = tests.u('h1');
alter table nomina.hoja_firma enable trigger solo_insercion_fila;
alter table nomina.hoja disable trigger proteger;
update nomina.hoja set contenido = jsonb_set(contenido, '{totales,minutos}', '9999') where id = tests.u('h1');
alter table nomina.hoja enable trigger proteger;
select tests.actuar('admin_tenant', 'a');
select is(api.hoja_verificar(tests.u('h1')) ->> 'contenido_ok', 'false', 'alterar el contenido firmado se detecta contra su huella');
reset role;
alter table nomina.hoja disable trigger proteger;
update nomina.hoja set contenido = jsonb_set(contenido, '{totales,minutos}', '2040') where id = tests.u('h1');
alter table nomina.hoja enable trigger proteger;
select tests.actuar('admin_tenant', 'a');
select is(api.hoja_verificar(tests.u('h1')) ->> 'ok', 'true', 'restaurado lo alterado, la hoja vuelve a verificarse');

-- Recordatorios: cada dos días, hasta tres veces, sin enviar nada.
select is(api.hoja_procesar_recordatorios() ->> 'encolados', '0', 'todavía no ha vencido ningún recordatorio');
reset role;
select is(nomina.procesar_recordatorios(clock_timestamp() + interval '3 days', tests.id('tenant-a')) ->> 'encolados', '1',
  'a los tres días vence el primer recordatorio de la hoja pendiente');
select is((select estado from nomina.recordatorio where hoja_id = tests.u('h2') and n = 1), 'encolado', 'el primero queda encolado');
select is((select count(*) from nomina.hoja_evento where hoja_id = tests.u('h2') and tipo = 'recordatorio'), 1::bigint, 'y deja su evento');
select is((select detalle ->> 'canal' from nomina.hoja_evento where hoja_id = tests.u('h2') and tipo = 'recordatorio'), 'app',
  'sin correo del trabajador, el recordatorio queda para la app');
select is(nomina.procesar_recordatorios(clock_timestamp() + interval '3 days', tests.id('tenant-a')) ->> 'encolados', '0', 'procesar otra vez no repite');
select is(nomina.procesar_recordatorios(clock_timestamp() + interval '30 days', null) ->> 'encolados', '2', 'a los treinta días vencen el segundo y el tercero');
select is(nomina.procesar_recordatorios(clock_timestamp() + interval '60 days', null) ->> 'encolados', '0', 'no hay un cuarto recordatorio');
select is((select estado from nomina.recordatorio where hoja_id = tests.u('h1') and n = 1), 'cancelado', 'la hoja firmada no recibe recordatorios');
select is((select count(*) from avisos.cola where plantilla = 'firma_recordatorio'), 0::bigint, 'sin correo, no hay nada en la cola de avisos');
select is((select count(*) from avisos.cola where plantilla = 'firma_solicitud' and tenant_id = tests.id('tenant-a')), 1::bigint,
  'enviar un borrador con correo deja el aviso inicial en la cola');

-- Hoja con correo: el aviso inicial y los recordatorios van a la cola, y no se envía nada.
select tests.actuar('admin_tenant', 'a');
select is(api.hoja_crear(array[tests.wr('tr-a1')], '2026-11-09', '2026-11-15', 'semana', 'dias', true,
    jsonb_build_object(tests.wr('tr-a1')::text, 'ana@ejemplo.invalid'), 'Firma, por favor') ->> 'creadas' is not null, true,
  'A crea y envía de golpe una hoja por días con correo');
insert into tests.k select 'h3', id::text from api.hojas where desde = '2026-11-09';
select is((select modo_jornada from api.hojas where id = tests.u('h3')), 'dias', 'jornada por días');
select is(api.hoja_obtener(tests.u('h3')) -> 'contenido' -> 'dias' -> 0 ->> 'entrada', null, 'en jornada por días no se guardan horas de entrada');
select is(api.hoja_obtener(tests.u('h3')) -> 'contenido' -> 'dias' -> 1 ->> 'ausencia', 'baja', 'ni se pierden las ausencias: el 10 consta la baja');
reset role;
select is((select count(*) from avisos.cola where plantilla = 'firma_solicitud' and destinatario = 'ana@ejemplo.invalid'), 2::bigint,
  'los avisos iniciales a la dirección que puso la empresa quedan en la cola');
select is(nomina.procesar_recordatorios(clock_timestamp() + interval '3 days', tests.id('tenant-a')) ->> 'encolados', '1', 'vence un recordatorio');
select is((select count(*) from avisos.cola where plantilla = 'firma_recordatorio' and destinatario = 'ana@ejemplo.invalid' and estado = 'en_cola'), 1::bigint,
  'y va a la cola con estado en_cola: no se envía');
select is((select count(*) from avisos.cola where estado <> 'en_cola'), 0::bigint, 'nada de lo encolado sale de la cola');

-- Firma masiva: dos hojas con la misma firma y un sello cada una.
select tests.actuar('admin_tenant', 'a');
select is(api.hoja_crear(array[tests.wr('tr-a1')], '2026-11-16', '2026-11-22', 'semana', 'horas') -> 'creadas' ->> 0 is not null, true, 'A envía otra semana');
insert into tests.k select 'h4', id::text from api.hojas where desde = '2026-11-16';
select tests.actuar('operario', 'a');
select is(jsonb_array_length(api.hoja_firmar(array[tests.u('h3'), tests.u('h4')], tests.png())), 2, 'firma masiva: dos hojas con una firma');
select is((select count(*) from api.hojas where estado = 'firmada' and worker_ref = tests.wr('tr-a1')), 3::bigint, 'las tres hojas del trabajador están firmadas');
select is((select count(distinct auditoria_seq) from api.hoja_firmas), 3::bigint, 'cada firma tiene su propio sello en la cadena');
select is((select count(*) from api.hoja_firmas where hash_firma is not null), 3::bigint, 'y su huella de firma');
select tests.actuar('admin_tenant', 'a');
select is(api.hoja_verificar(tests.u('h3')) ->> 'ok', 'true', 'la hoja por días firmada en masa se verifica');
select is(api.hoja_verificar(tests.u('h4')) ->> 'ok', 'true', 'y la otra');

-- Rechazo y anulación: la hoja de tr-a2 no la firma nadie y la anula la empresa; otra la rechaza el trabajador.
select tests.actuar_operario2();
select is(api.hoja_rechazar(tests.u('h2'), 'Falta el viernes que trabajé') , true, 'el trabajador rechaza su hoja con motivo');
select is((select estado from api.hojas where id = tests.u('h2')), 'rechazada', 'queda rechazada');
select is((select motivo from api.hojas where id = tests.u('h2')), 'Falta el viernes que trabajé', 'con el motivo que dio');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from nomina.recordatorio where hoja_id = tests.u('h2') and estado = 'pendiente'), 0::bigint, 'rechazar cancela los recordatorios');
select is(api.hoja_crear(array[tests.wr('tr-a2')], '2026-11-02', '2026-11-08', 'semana', 'horas', true) -> 'creadas' ->> 0 is not null, true,
  'tras un rechazo, la empresa puede crear una hoja nueva del mismo periodo');
insert into tests.k select 'h5', id::text from api.hojas where worker_ref = tests.wr('tr-a2') and estado = 'enviada';
select throws_ok(format($$select api.hoja_anular(%L, 'x')$$, tests.u('h5')), '22023', null, 'anular exige un motivo');
select is(api.hoja_anular(tests.u('h5'), 'Se creó por error'), true, 'A anula una hoja pendiente');
select is((select estado from api.hojas where id = tests.u('h5')), 'anulada', 'queda anulada');
select is((select string_agg(tipo, ',' order by id) from api.hoja_eventos where hoja_id = tests.u('h5')), 'creada,enviada,anulada', 'el historial cuenta lo que pasó');

-- ===========================================================================================
-- 8b. Políticas configurables: otro modo de horas extra, tolerancias por sede, descuento y franjas
-- ===========================================================================================
reset role;
create function tests.min(p text) returns int language sql stable as $$
  select (l -> 'variables' -> 'minutos' ->> p)::int from jsonb_array_elements(api.nomina_informe(tests.u('sem'), null, tests.wr('tr-a1')) -> 'lineas') l $$;
create function tests.vr(p text) returns int language sql stable as $$
  select (l -> 'variables' ->> p)::int from jsonb_array_elements(api.nomina_informe(tests.u('sem'), null, tests.wr('tr-a1')) -> 'lineas') l $$;
select tests.actuar('admin_tenant', 'a');
select is(api.nomina_crear_periodo('2026-11-02', '2026-11-08', 'Semana 1') is not null, true, 'A crea un periodo de una semana para ensayar políticas');
insert into tests.k select 'sem', id::text from api.nomina_periodos where etiqueta = 'Semana 1';
select is(tests.min('extra'), 120, 'modo diario: 120 minutos extra en la semana');
select is(api.nomina_guardar_config('{"extra_modo": "semanal", "jornada_semanal_min": 2000}') ->> 'extra_modo', 'semanal', 'A pasa al cómputo semanal');
select is(tests.min('extra'), 40, 'modo semanal: 2040 de la semana menos 2000 = 40 minutos extra, y caen en el domingo');
select is(api.nomina_guardar_config('{"extra_modo": "diaria", "retraso_computa": "exceso"}') ->> 'retraso_computa', 'exceso', 'A computa solo el exceso sobre la tolerancia');
select is(tests.vr('retraso_min'), 15, 'retraso por exceso: 20 menos 5 de tolerancia = 15');
select is(tests.vr('descuento_retraso_min'), 15, 'y el descuento proporcional se redondea a tramos de 5: 15');
select is(api.nomina_guardar_config('{"descuento_redondeo_min": 10}') ->> 'descuento_redondeo_min', '10', 'A redondea el descuento a tramos de 10');
select is(tests.vr('descuento_retraso_min'), 20, 'el descuento de 15 minutos pasa a 20');
select is(api.nomina_guardar_config('{"descuento_retraso": "ninguno"}') ->> 'descuento_retraso', 'ninguno', 'A desactiva el descuento');
select is(tests.vr('descuento_retraso_min'), 0, 'sin descuento, el retraso se informa pero no se descuenta');
select is(tests.vr('retraso_min'), 15, 'y sigue constando');
select is(api.nomina_guardar_tolerancia_sede(tests.id('sede-a1'), 30, null), true, 'A fija 30 minutos de tolerancia para la sede');
select is(tests.vr('retraso_min'), 0, 'con la tolerancia de la sede, 20 minutos de retraso no cuentan');
select is((select tolerancia_retraso_min from api.nomina_tolerancias where sede_id = tests.id('sede-a1')), 30, 'la tolerancia de la sede se lee');
select is(api.nomina_guardar_tolerancia_sede(tests.id('sede-a1'), null, null), true, 'A quita la tolerancia propia de la sede');
select is(tests.vr('retraso_min'), 15, 'vuelve a regir la del cliente');
select throws_ok(format($$select api.nomina_guardar_tolerancia_sede(%L, 5, 5)$$, tests.id('sede-b1')), '42501', null, 'no se fija tolerancia a una sede de otro cliente');
select is(api.nomina_guardar_regla('{"nombre": "Noche tardía", "codigo": "noche_tarde", "hora_desde": "23:00", "hora_hasta": "02:00"}') is not null, true,
  'A crea una franja que cruza la medianoche');
select is((api.nomina_informe(tests.u('sem'), null, tests.wr('tr-a1')) -> 'lineas' -> 0 -> 'variables' -> 'recargos' -> 'noche_tarde' ->> 'minutos')::int, 180,
  'la franja 23:00-02:00 suma 60 minutos del sábado y 120 del domingo');
select is(api.nomina_guardar_festivo(null, null, '2026-11-02', 'Media jornada', 'manana', 'local') is not null, true, 'A da de alta un festivo de media jornada');
select is(tests.min('festivos'), 720, 'el festivo de mañana suma de 08:00 a 14:00 (360) a los 360 del domingo');
select is(api.nomina_guardar_config('{"domingos_festivos": true}') ->> 'domingos_festivos', 'true', 'A cuenta los domingos como festivos');
select is(tests.min('festivos'), 720, 'el domingo ya era festivo: no se cuenta dos veces');
select is(api.nomina_guardar_config('{"jornada_ordinaria_min_dia": 420}') ->> 'jornada_ordinaria_min_dia', '420', 'A baja la jornada ordinaria a 7 horas');
select is(tests.min('extra'), 300, 'con 7 horas diarias: 60 el lunes, 180 el martes y 60 el jueves = 300 minutos extra');
select is(api.nomina_guardar_ficha(tests.wr('tr-a1'), 'E-001', 'CC-10', 'horas', 600), true, 'A fija una jornada propia de 10 horas para el trabajador');
select is(tests.min('extra'), 0, 'con 10 horas propias, el martes de 600 minutos ya no genera extra');
select is(api.nomina_guardar_ficha(tests.wr('tr-a1'), 'E-001', 'CC-10', 'horas', null), true, 'A quita la jornada propia');
select is(api.nomina_borrar_periodo(tests.u('sem')), true, 'A borra el periodo de ensayo, que nunca se cerró');
select is(api.nomina_guardar_config('{"jornada_ordinaria_min_dia": 480, "domingos_festivos": false}') ->> 'domingos_festivos', 'false', 'A deja la configuración como estaba');

-- ===========================================================================================
-- 9. Roles y aislamiento entre las dos empresas
-- ===========================================================================================
-- Operario, supervisor y dispatcher de A.
select tests.actuar('operario', 'a');
select is(tests.intento($$select api.nomina_cerrar('00000000-0000-0000-0000-000000000000')$$) like '42501:%', true, 'el operario no cierra periodos');
select is(tests.intento($$select api.nomina_config()$$) like '42501:%', true, 'el operario no lee la configuración de nómina');
select is(tests.intento($$select api.nomina_informe('00000000-0000-0000-0000-000000000000')$$) like '42501:%', true, 'ni el informe');
select is((select count(*) from api.nomina_periodos), 0::bigint, 'ni los periodos');
select is((select count(*) from api.nomina_fichas where codigo_empleado is not null or centro_coste is not null), 0::bigint, 'ni los datos de ficha de nómina');
select is((select count(*) from api.nomina_perfiles), 0::bigint, 'ni los perfiles de exportación');
select is((select count(*) from api.nomina_bolsa_movimientos), 4::bigint, 'pero sí los movimientos de su propia bolsa de horas');
select is((api.nomina_bolsa() -> 0 ->> 'minutos')::int, 60, 'y su saldo: 60 minutos');
select is(tests.intento($$select api.hoja_crear(array[gen_random_uuid()], '2026-11-02', '2026-11-08', 'semana', 'horas')$$) like '42501:%', true,
  'el operario no crea hojas');
select tests.actuar('dispatcher', 'a');
select is(tests.intento($$select api.nomina_informe('00000000-0000-0000-0000-000000000000')$$) like '42501:%', true, 'el dispatcher no lee informes de nómina');
select is((select count(*) from api.hojas), 0::bigint, 'ni ve hojas de horas');
select is((select count(*) from api.nomina_festivos), 3::bigint, 'pero sí ve los festivos (dato no personal)');
select tests.actuar('supervisor', 'a');
select is(tests.intento(format($$select api.nomina_cerrar(%L)$$, tests.u('per'))) like '42501:%', true, 'el supervisor no cierra periodos');
select is(tests.intento($$select api.nomina_guardar_config('{}')$$) like '42501:%', true, 'ni cambia la configuración');
select is(jsonb_array_length(api.nomina_informe(tests.u('per')) -> 'lineas') >= 1, true, 'pero lee el informe de su sede');
select is((select count(*) from api.hojas where sede_id = tests.id('sede-a1')) >= 3, true, 'y las hojas de su sede');
select is((select count(*) from api.hojas where sede_id <> tests.id('sede-a1')), 0::bigint, 'ninguna de otra sede');
select is((select count(*) from api.nomina_fichas where codigo_empleado is not null or centro_coste is not null), 0::bigint, 'el supervisor no lee los datos de ficha de nómina');

-- Cliente B: tiene módulos y su propia persona, y no ve nada de A.
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.nomina_periodos), 0::bigint, 'B no ve los periodos de A');
select is((select count(*) from api.nomina_cierres), 0::bigint, 'ni sus cierres');
select is((select count(*) from api.hojas), 0::bigint, 'ni sus hojas');
select is((select count(*) from api.hoja_firmas), 0::bigint, 'ni sus firmas');
select is((select count(*) from api.nomina_festivos), 0::bigint, 'ni sus festivos');
select is((select count(*) from api.nomina_reglas), 0::bigint, 'ni sus recargos');
select is((select count(*) from api.nomina_pluses), 0::bigint, 'ni sus pluses');
select is((select count(*) from api.nomina_envios), 0::bigint, 'ni sus envíos a la gestoría');
select is((select count(*) from api.nomina_bolsa_movimientos), 0::bigint, 'ni su bolsa de horas');
select is((select count(*) from api.nomina_compensaciones), 0::bigint, 'ni sus compensaciones');
select is((select count(*) from api.nomina_perfiles), 0::bigint, 'ni sus perfiles de exportación');
select is(api.nomina_config() ->> 'recargo_nocturno_pct', '0.00', 'la configuración de B es la suya, con los valores por defecto (A puso 25)');
select is(tests.intento(format($$select api.nomina_informe(%L)$$, tests.u('per'))) like '42501:%', true, 'B no pide el informe de un periodo de A');
select is(tests.intento(format($$select api.nomina_cerrar(%L)$$, tests.u('per'))) like '42501:%', true, 'ni cierra un periodo de A');
select is(tests.intento(format($$select api.nomina_reabrir(%L, 'Intento desde otra empresa')$$, tests.u('per'))) like '42501:%', true, 'ni lo reabre');
select is(tests.intento(format($$select api.hoja_obtener(%L)$$, tests.u('h1'))) like '42501:%', true, 'ni abre una hoja de A');
select is(tests.intento(format($$select api.hoja_verificar(%L)$$, tests.u('h1'))) like '42501:%', true, 'ni la verifica');
select is(tests.intento(format($$select api.hoja_anular(%L, 'Intento ajeno')$$, tests.u('h3'))) like '42501:%', true, 'ni anula una de A');
select is(tests.intento(format($$select api.hoja_crear(array[%L::uuid], '2026-11-02', '2026-11-08', 'semana', 'horas')$$, tests.wr('tr-a1'))) like '42501:%', true,
  'ni crea una hoja de un trabajador de A');
select is(tests.intento(format($$select api.nomina_guardar_ficha(%L, 'X', null)$$, tests.wr('tr-a1'))) like '42501:%', true, 'ni toca la ficha de un trabajador de A');
select is(tests.intento(format($$select api.nomina_guardar_plus(%L, 'plus_x', null, 5, 'importe', '2026-11-15')$$, tests.wr('tr-a1'))) like '42501:%', true,
  'ni le anota un plus');
select is(tests.intento(format($$select api.nomina_usar_bolsa(%L, 10, '2026-12-03')$$, tests.wr('tr-a1'))) like '42501:%', true, 'ni gasta su bolsa de horas');
select is(tests.intento(format($$select api.nomina_decidir_compensacion(%L, %L, 'pagar', null)$$, tests.u('per'), tests.wr('tr-a1'))) like '42501:%', true,
  'ni decide su compensación');
select is(tests.intento(format($$select api.nomina_registrar_envio(%L, (select id from api.nomina_perfiles limit 1), 'csv', null, 'x.csv', repeat('ab', 32), 1)$$, tests.u('per'))) like '42501:%',
  true, 'ni registra un envío sobre un periodo de A');
select is(api.nomina_crear_periodo('2026-11-01', '2026-11-30', 'Noviembre B') is not null, true, 'B crea su propio periodo con las mismas fechas que A');
select is((select count(*) from api.nomina_periodos), 1::bigint, 'y ve solo el suyo');
select is(api.nomina_asegurar_perfiles(), true, 'B recibe sus propios perfiles de partida');
select is((select count(*) from api.nomina_perfiles), 6::bigint, 'seis, los suyos');
select is(api.nomina_guardar_ficha(tests.wr('tr-b1'), 'B-001', 'CB', 'horas', null), true, 'B completa la ficha de su trabajador');
select is((select (l -> 'variables' -> 'minutos' ->> 'trabajados')::int from jsonb_array_elements(api.nomina_informe(
    (select id from api.nomina_periodos), null, tests.wr('tr-b1')) -> 'lineas') l), 240, 'el informe de B calcula las cuatro horas de su trabajador');
select is(jsonb_array_length(api.nomina_informe((select id from api.nomina_periodos), null, tests.wr('tr-a1')) -> 'lineas'), 0,
  'y no incluye al trabajador de A aunque se pida por su referencia');
select is(api.hoja_crear(array[tests.wr('tr-b1')], '2026-11-02', '2026-11-08', 'semana', 'horas', true) -> 'creadas' ->> 0 is not null, true, 'B crea una hoja de su trabajador');
select is((select count(*) from api.hojas), 1::bigint, 'B ve solo la suya');
select is(api.hoja_obtener((select id from api.hojas)) -> 'contenido' ->> 'empresa', 'Empresa simulada B', 'con su propia empresa en el contenido');
-- Un operario de B no firma ni ve las hojas de A.
select tests.actuar('operario', 'b');
select is(tests.intento(format($$select api.hoja_firmar(array[%L::uuid], %L)$$, tests.u('h4'), tests.png())) like '42501:%', true, 'el operario de B no firma una hoja de A');
select is(jsonb_array_length(api.hoja_firmar(array[(select id from api.hojas)], tests.png())), 1, 'pero sí la suya');
select is((select count(*) from api.hoja_firmas), 1::bigint, 'y ve una sola firma, la suya');
-- Sellos: cada cliente tiene su propia cadena de auditoría.
reset role;
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'nomina.hoja.firma'), 1::bigint, 'la firma de B está en la cadena de B');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'nomina.hoja.firma'), 3::bigint, 'las de A en la cadena de A');
select is((ledger.verificar_auditoria(tests.id('tenant-a')) ->> 'ok')::boolean and (ledger.verificar_auditoria(tests.id('tenant-b')) ->> 'ok')::boolean, true,
  'las dos cadenas de auditoría siguen íntegras');

-- Un tenant_id ajeno no se cuela por una clave foránea compuesta.
select throws_ok(format($$insert into nomina.cierre (tenant_id, periodo_id, version, cerrado_por, config, n_lineas, hash)
  values (%L, %L, 99, gen_random_uuid(), '{}', 0, '\x%s')$$, tests.id('tenant-b'), tests.u('per'), repeat('00', 32)), '23503', null,
  'un cierre de B no puede colgar de un periodo de A');
select throws_ok(format($$insert into nomina.hoja_evento (tenant_id, hoja_id, tipo) values (%L, %L, 'vista')$$, tests.id('tenant-b'), tests.u('h1')), '23503', null,
  'un evento de B no puede colgar de una hoja de A');

select * from finish();
rollback;
