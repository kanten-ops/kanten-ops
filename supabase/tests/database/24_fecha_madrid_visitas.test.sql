-- Fecha de la sede frente a fecha UTC (20270115000100), visitas programadas. La generación empieza en el día de la sede y el horizonte
-- («hoy más 60 días») se cuenta desde ese mismo día. Sin depender de la hora: compara con el día de Madrid calculado con now().
-- Ver scripts/db-test-fecha.sh para ejecutarla con el reloj fijado entre las 23:00 y las 24:00 UTC. Todo sintético.
begin;
select no_plan();
\ir fixtures/activos.sql

create temp table hoy as select (now() at time zone 'Europe/Madrid')::date as d;
grant select on hoy to public;

select tests.actuar('admin_tenant', 'a');
select lives_ok($$select api.act_guardar_ajuste(true, false, true, true, 'Servicios Ejemplo', '#1B5E91', '600000000', 'https://ejemplo.invalid', null)$$, 'marca de la empresa');
select lives_ok($$select api.act_guardar_cliente(tests.id('cli-1'), 'Casa Ejemplo', null, '600111222', null, null)$$, 'cliente final');
select lives_ok($$select api.act_guardar_inmueble(tests.id('inm-1'), tests.id('cli-1'), tests.id('sede-a1'), 'Casa Ejemplo', 'Calle Prueba 1', 37.3839, -5.958, 150, null)$$, 'inmueble');
select lives_ok($$select api.act_guardar_servicio(tests.id('srv-1'), 'Mantenimiento de piscina', '["Limpiar la superficie"]'::jsonb,
  '[{"etiqueta":"pH","unidad":"","min":7.0,"max":7.6,"obligatoria":true}]'::jsonb, 1, 1, false)$$, 'servicio');

-- Una programación diaria que empieza AYER en la sede: no genera nada para un día que ya pasó, y llega a hoy más 60.
select is((api.act_programar(tests.id('fm-pg'), tests.id('inm-1'), tests.id('srv-1'), tests.wr('tr-a1'), 'semanal', 1, array[1,2,3,4,5,6,7], null, '09:00',
                             (select d from hoy) - 1, null) ->> 'visitas_nuevas')::int, 61, 'una programación diaria sin fin genera de hoy a hoy más 60: 61 visitas');
reset role;
select is((select min(fecha) from act.visita where programacion_id = tests.id('fm-pg')), (select d from hoy), 'la primera visita es la de hoy en la sede');
select is((select max(fecha) from act.visita where programacion_id = tests.id('fm-pg')), (select d from hoy) + 60, 'y la última, la de hoy más sesenta');

-- La generación manual con el horizonte por defecto llega a hoy más 45.
select tests.actuar('admin_tenant', 'a');
select api.act_programar(tests.id('fm-pg2'), tests.id('inm-1'), tests.id('srv-1'), tests.wr('tr-a1'), 'semanal', 1, array[1,2,3,4,5,6,7], null, '09:00',
  (select d from hoy), (select d from hoy), true);
reset role;
update act.programacion set hasta = null where id = tests.id('fm-pg2');
select tests.actuar('admin_tenant', 'a');
select ok(api.act_generar_visitas() > 0, 'la generación manual crea las visitas que faltan');
reset role;
select is((select max(fecha) from act.visita where programacion_id = tests.id('fm-pg2')), (select d from hoy) + 45, 'api.act_generar_visitas llega hasta hoy más 45');

select * from finish();
rollback;
