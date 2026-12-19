-- Panel en vivo (20270112000100): estructura (tenant_id, RLS, solo lectura), plantilla del panel por empresa (solo el administrador con
-- segundo factor la guarda; la otra empresa no la ve), ámbito de api.panel_resumen por rol y aislamiento entre dos clientes. Sintético.
begin;
select no_plan();
\ir fixtures/pausas.sql

select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'panel' and c.relkind = 'r' and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de panel lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'panel' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'toda tabla de panel tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'panel' and c.relkind = 'r' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  0::bigint, 'toda tabla de panel tiene política');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'panel' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint, 'nadie de la API escribe en panel');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'panel\_%' and has_function_privilege('authenticated', p.oid, 'execute')), 2::bigint, 'authenticated ejecuta las dos funciones del panel');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'panel\_%' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))),
  0::bigint, 'anon y public no ejecutan funciones del panel');

-- Plantilla: valor por defecto, quién guarda y aislamiento.
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from api.panel_config), 0::bigint, 'sin fila hasta que el administrador elige');
select is(api.panel_guardar_config('limpieza', array['rondas_curso', 'rondas_curso', 'mapa_sedes']) ->> 'plantilla', 'limpieza', 'el administrador guarda la plantilla');
select is((select ocultos from api.panel_config), array['mapa_sedes', 'rondas_curso'], 'los ocultos se guardan sin repetir y ordenados');
select throws_ok($$select api.panel_guardar_config('inventada')$$, '22023', null, 'plantilla desconocida rechazada');
select throws_ok($$select api.panel_guardar_config('general', array['No Valido!'])$$, '22023', null, 'identificador de widget con forma no válida rechazado');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.panel_guardar_config('general')$$, '42501', null, 'sin segundo factor no se guarda');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.panel_guardar_config('general')$$, '42501', null, 'el supervisor no guarda');
select is((select plantilla from api.panel_config), 'limpieza', 'el supervisor sí lee la plantilla de su empresa');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.panel_config), 0::bigint, 'la otra empresa no ve la plantilla de A');
select is(api.panel_guardar_config('vigilancia') ->> 'plantilla', 'vigilancia', 'B guarda la suya');
select tests.actuar('admin_tenant', 'a');
select is((select plantilla from api.panel_config), 'limpieza', 'y la de A no cambia');

-- Resumen: a Ana (tr-a1, sede A1) se le registra una entrada abierta ahora; tr-a3 (sede A2) no ficha.
select tests.actuar('operario', 'a');
select is(tests.f('tr-a1', 'entrada', greatest(now() - interval '1 hour', ((now() at time zone 'Europe/Madrid')::date::timestamp at time zone 'Europe/Madrid') + interval '1 second')) ->> 'estado', 'creado', 'Ana ficha su entrada');
reset role;
select tests.turno('tr-a1', now() - interval '10 minutes', now() + interval '2 hours');
select tests.actuar('admin_tenant', 'a');
select cmp_ok((select sum((d ->> 'planificadas_min')::numeric) from jsonb_array_elements(api.panel_resumen(current_date - 1, current_date + 1) -> 'horas_diarias') d), '>', 0::numeric, 'las horas planificadas salen del cuadrante vigente');
select is((api.panel_resumen(current_date - 6, current_date) ->> 'presentes')::int, 1, 'el administrador ve 1 presente');
select is((api.panel_resumen(current_date - 6, current_date) -> 'fichajes_hoy' ->> 'entradas')::int, 1, 'y una entrada hoy');
select is(jsonb_array_length(api.panel_resumen(current_date - 6, current_date) -> 'horas_diarias'), 7, 'siete días de horas');
select is((api.panel_resumen(current_date - 6, current_date, tests.id('sede-a2')) ->> 'presentes')::int, 0, 'filtrado por la otra sede no hay presentes');
select tests.actuar('operario', 'a');
select is((api.panel_resumen(current_date, current_date) ->> 'trabajadores')::int, 1, 'el operario ve solo su ficha');
select tests.actuar_operario2();
select is((api.panel_resumen(current_date, current_date) ->> 'presentes')::int, 0, 'el otro operario no ve a Ana presente');
select tests.actuar('supervisor', 'a');
select is((api.panel_resumen(current_date, current_date) ->> 'presentes')::int, 1, 'el supervisor de A1 ve a Ana');
select throws_ok(format('select api.panel_resumen(current_date, current_date, %L)', tests.id('sede-a2')), '42501', null, 'el supervisor de A1 no consulta A2');
select tests.actuar_sup2();
select is((api.panel_resumen(current_date, current_date) ->> 'presentes')::int, 0, 'el supervisor de A2 no ve a Ana');
select tests.actuar('admin_tenant', 'b');
select is((api.panel_resumen(current_date, current_date) ->> 'presentes')::int, 0, 'la empresa B no ve presentes de A');
select is((api.panel_resumen(current_date, current_date) ->> 'trabajadores')::int, 1, 'y solo cuenta a su gente');
select throws_ok(format('select api.panel_resumen(current_date, current_date, %L)', tests.id('sede-a1')), '42501', null, 'B no consulta una sede de A');
select throws_ok($$select api.panel_resumen(current_date, current_date - 1)$$, '22023', null, 'periodo invertido rechazado');
select throws_ok($$select api.panel_resumen(current_date - 100, current_date)$$, '22023', null, 'periodo de más de 62 días rechazado');
select tests.anonimo();
select throws_ok($$select api.panel_resumen(current_date, current_date)$$, '42501', null, 'anon no ejecuta el resumen');

select * from finish();
rollback;
