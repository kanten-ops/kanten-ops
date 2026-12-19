-- Fecha de la sede frente a fecha UTC (20270115000100), series de equipo. El horizonte de generación («hoy más 14 días») se cuenta desde el día
-- de la sede. La prueba se escribe sin depender de la hora a la que se ejecute: calcula el día de Madrid con now() y compara con él. Para que sea
-- una prueba que falle sin la corrección hay que ejecutarla cuando Madrid y UTC están en días distintos: scripts/db-test-fecha.sh lo hace con el
-- reloj del servidor fijado a las 23:30 UTC de invierno (00:30 en Madrid) y a otras horas. Todo sintético.
begin;
select no_plan();
\ir fixtures/equipo.sql

create temp table hoy as select (now() at time zone 'Europe/Madrid')::date as d;
grant select on hoy to public;

select tests.actuar('admin_tenant', 'a');
-- Dos series diarias abiertas (sin fecha final) que de momento solo generan dos días: hoy y mañana.
select is(api.equipo_guardar_serie(jsonb_build_object('id', tests.id('fm1'), 'titulo', 'Serie uno', 'sede_id', tests.id('sede-a1'), 'tipo', 'tarea',
    'recurrencia', 'diaria', 'desde', (select d from hoy), 'hasta', (select d from hoy) + 1, 'hora_limite', '20:00',
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', tests.wr('tr-a1'))))) ->> 'tareas_nuevas', '2', 'la serie uno nace con dos días');
select is(api.equipo_guardar_serie(jsonb_build_object('id', tests.id('fm2'), 'titulo', 'Serie dos', 'sede_id', tests.id('sede-a1'), 'tipo', 'tarea',
    'recurrencia', 'diaria', 'desde', (select d from hoy), 'hasta', (select d from hoy) + 1, 'hora_limite', '20:00',
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', tests.wr('tr-a1'))))) ->> 'tareas_nuevas', '2', 'la serie dos nace con dos días');
reset role;
update equipo.serie set hasta = null where id = tests.id('fm1');

-- Trabajo periódico: el horizonte es el día de la sede más catorce.
select equipo.generar_series_todas();
select is((select max(fecha_serie) from equipo.tarea where serie_id = tests.id('fm1')), (select d from hoy) + 14,
  'generar_series_todas llega hasta el día de la sede más catorce');
select is((select count(*) from equipo.tarea where serie_id = tests.id('fm1')), 15::bigint, 'son quince días seguidos, de hoy a hoy más catorce');
select is((select min(fecha_serie) from equipo.tarea where serie_id = tests.id('fm1')), (select d from hoy), 'y empieza hoy en la sede, no el día UTC');

-- Generación manual por la API, con el horizonte por defecto (la serie dos seguía acotada y no se ha tocado hasta ahora).
update equipo.serie set hasta = null where id = tests.id('fm2');
select tests.actuar('admin_tenant', 'a');
select ok(api.equipo_generar_series() >= 13, 'la generación manual crea los días que faltan');
select is((select max(fecha_serie) from equipo.tarea where serie_id = tests.id('fm2')), (select d from hoy) + 14,
  'api.equipo_generar_series sin fecha llega hasta el día de la sede más catorce');
select is(api.equipo_generar_series(), 0, 'repetirla no crea nada');

select * from finish();
rollback;
