-- Fecha de la sede frente a fecha UTC (20270115000100), rondas. La fecha de inicio por defecto de una programación y el horizonte de generación
-- («hoy más 3 días») se cuentan desde el día de la sede. Sin depender de la hora: compara con el día de Madrid calculado con now().
-- Ver scripts/db-test-fecha.sh para ejecutarla con el reloj fijado entre las 23:00 y las 24:00 UTC. Todo sintético.
begin;
select no_plan();
\ir fixtures/rondas.sql

create temp table hoy as select (now() at time zone 'Europe/Madrid')::date as d;
grant select on hoy to public;

select tests.actuar('supervisor', 'a');
select api.ron_guardar_punto(tests.id('fm-p'), tests.id('sede-a1'), 'Entrada', tests.id('zona-a1'), 'qr_fijo', 1, 40.416775, -3.703790, 50,
  'Foto del cartel', '[{"id":"t1","texto":"Puerta cerrada","obligatoria":true}]', false, false, false, null, false, true);
select api.ron_guardar_ruta(tests.id('fm-r'), tests.id('sede-a1'), 'Ronda de prueba', null, false, 30, true, jsonb_build_array(jsonb_build_object('punto', tests.id('fm-p'))));

-- Sin fecha de inicio: empieza en el día de la sede.
select is(((api.ron_guardar_programacion(tests.id('fm-pr'), tests.id('fm-r'), 'Cada 6 horas', 'cada_n_min', 360, '00:00', '23:59', '{}', '{1,2,3,4,5,6,7}', 60, null, null,
            'persona', tests.wr('tr-a1'), null, null, null, true)) ->> 'generadas')::int > 0, true, 'la programación sin fecha de inicio genera rondas');
reset role;
select is((select desde from ron.programacion where id = tests.id('fm-pr')), (select d from hoy), 'la fecha de inicio por defecto es el día de la sede');
select is((select max((inicio_previsto at time zone 'Europe/Madrid')::date) from ron.ronda where programacion_id = tests.id('fm-pr')), (select d from hoy) + 3,
  'al guardar se genera hasta el día de la sede más tres');

-- Generación manual y trabajo periódico, con el horizonte por defecto: se añade otra programación acotada y se abre después.
select tests.actuar('supervisor', 'a');
select api.ron_guardar_programacion(tests.id('fm-pr2'), tests.id('fm-r'), 'Otra', 'cada_n_min', 360, '00:00', '23:59', '{}', '{1,2,3,4,5,6,7}', 60, null, null,
  'persona', tests.wr('tr-a1'), null, (select d from hoy), (select d from hoy), true);
reset role;
update ron.programacion set hasta = null where id = tests.id('fm-pr2');
select tests.actuar('supervisor', 'a');
select ok(api.ron_generar() > 0, 'la generación manual crea las rondas que faltan');
reset role;
select is((select max((inicio_previsto at time zone 'Europe/Madrid')::date) from ron.ronda where programacion_id = tests.id('fm-pr2')), (select d from hoy) + 3,
  'api.ron_generar llega hasta el día de la sede más tres');

insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'rondas', true) on conflict do nothing;
select is((ron.mantenimiento(5) ->> 'clientes')::int >= 1, true, 'el trabajo periódico recorre al cliente con el módulo');
select is((select max((inicio_previsto at time zone 'Europe/Madrid')::date) from ron.ronda where programacion_id = tests.id('fm-pr2')), (select d from hoy) + 5,
  'ron.mantenimiento llega hasta el día de la sede más los días pedidos');

select * from finish();
rollback;
