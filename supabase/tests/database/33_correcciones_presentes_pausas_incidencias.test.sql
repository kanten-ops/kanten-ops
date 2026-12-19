-- Correcciones 105 a 108 de los defectos que encontró la siembra de actividad del ensayo (20270136000100):
--   105  «Presentes ahora» no cuenta una jornada abierta que supera el límite de jornada abierta de la empresa.
--   106  Tras una jornada sin salida, una pausa del día siguiente se asocia a la jornada nueva y se puede cerrar.
--   107  La incidencia «sin salida» no se cierra sola al volver a fichar la entrada: solo con una salida o una corrección aprobada,
--        y el texto del cierre dice qué la resolvió.
--   108  Reevaluar una hora pasada no cierra incidencias que corresponden a instantes posteriores a esa hora.
-- Las fechas son relativas a hoy (UTC) para que las correcciones caigan dentro de la ventana de catorce días. Todo sintético.
begin;
select no_plan();
\ir fixtures/pausas.sql

-- Instante de un día relativo a hoy: p_atras días antes de hoy, a la hora UTC indicada.
create function tests.d(p_atras int, p_hora text) returns timestamptz language sql stable as $$
  select ((((now() at time zone 'UTC')::date - p_atras)::text || ' ' || p_hora || '+00'))::timestamptz $$;

create function tests.politica(p_valores jsonb) returns jsonb language plpgsql as $$
begin
  perform tests.actuar('admin_tenant', 'a');
  return l1.publicar_politica(jsonb_build_object('valores', p_valores, 'delegables_sede', '[]'::jsonb), null, clock_timestamp() + interval '1 millisecond');
end $$;

-- Texto con el que una incidencia se cerró sola (el último movimiento «resuelta»).
create function tests.cierre(p_clave text) returns text language sql stable security definer as $$
  select e.comentario from pausas.incidencia_estado e join pausas.incidencia i on i.id = e.incidencia_id
   where i.clave = p_clave and e.estado = 'resuelta' order by e.id desc limit 1 $$;
create function tests.estado_inc(p_clave text) returns text language sql stable security definer as $$
  select pausas.estado_de(i.tenant_id, i.id) from pausas.incidencia i where i.clave = p_clave $$;

-- ===========================================================================================
-- 106. Pausas de la jornada en la que ocurrieron
-- ===========================================================================================
-- tr-a2: entrada de hace 11 días sin salida; entrada de hace 10 días, pausa de comida y salida.
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'entrada', tests.d(11, '07:00'), null, tests.id('a2-e11'))) ->> 'estado', 'creado', '106: entrada que se queda sin salida');
select is((tests.f('tr-a2', 'entrada', tests.d(10, '07:00'), null, tests.id('a2-e10'))) ->> 'estado', 'creado', '106: la entrada del día siguiente');
select is((tests.f('tr-a2', 'pausa_inicio', tests.d(10, '09:00'), 'comida', tests.id('a2-p10'))) ->> 'estado', 'creado', '106: empieza una pausa de comida en la jornada nueva');
reset role;
select is((pausas.estado_en(tests.id('tenant-a'), tests.wr('tr-a2'), tests.d(10, '09:10'))) ->> 'en_pausa', 'true',
  '106: el estado ve la pausa abierta de la jornada nueva (no la busca en la entrada vieja)');
select is((pausas.estado_en(tests.id('tenant-a'), tests.wr('tr-a2'), tests.d(10, '09:10'))) ->> 'entrada_event_id', tests.id('a2-e10')::text,
  '106: y la jornada abierta es la de la entrada nueva');
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'pausa_fin', tests.d(10, '09:30'), null, tests.id('a2-f10'))) ->> 'estado', 'creado',
  '106: el fin de pausa se acepta (antes: sin_pausa_abierta)');
select is((tests.f('tr-a2', 'salida', tests.d(10, '15:00'), null, tests.id('a2-s10'))) ->> 'estado', 'creado', '106: sale');
reset role;
select is((select estado || ':' || duracion_s || ':' || (entrada_event_id = tests.id('a2-e10'))::text
             from pausas.tramos_pausa(tests.id('tenant-a'), tests.wr('tr-a2'), tests.d(10, '00:00'), tests.d(10, '23:00'))
            where inicio_event_id = tests.id('a2-p10')), 'cerrada:1800:true',
  '106: la pausa de 30 minutos pertenece a la jornada de la entrada nueva');
select is((select count(*) from pausas.tramos_pausa(tests.id('tenant-a'), tests.wr('tr-a2'), tests.d(11, '00:00'), tests.d(10, '23:00'))
            where entrada_event_id = tests.id('a2-e11')), 0::bigint, '106: ninguna pausa cuelga de la entrada vieja');
select is((select round(n.pagada_s + n.no_pagada_s)::int from pausas.neto(tests.id('tenant-a'), tests.wr('tr-a2'), tests.d(10, '00:00'), tests.d(10, '23:00')) n), 1800,
  '106: las horas netas descuentan la pausa');

-- tr-a3 (sede A2): la pausa se queda abierta en la jornada que no cerró; la entrada nueva empieza otra.
select tests.actuar_sup2();
select is((tests.f('tr-a3', 'entrada', tests.d(11, '07:00'), null, tests.id('a3-e11'))) ->> 'estado', 'creado', '106: otra persona entra y no sale');
select is((tests.f('tr-a3', 'pausa_inicio', tests.d(11, '12:00'), 'comida', tests.id('a3-p11'))) ->> 'estado', 'creado', '106: y deja una pausa de comida abierta');
select is((tests.f('tr-a3', 'entrada', tests.d(10, '07:00'), null, tests.id('a3-e10'))) ->> 'estado', 'creado', '106: al día siguiente entra otra vez');
reset role;
select is((select estado || ':' || coalesce(duracion_s::text, 'null') || ':' || (entrada_event_id = tests.id('a3-e11'))::text
             from pausas.tramos_pausa(tests.id('tenant-a'), tests.wr('tr-a3'), tests.d(11, '00:00'), tests.d(10, '23:00')) where inicio_event_id = tests.id('a3-p11')),
  'sin_cierre:null:true', '106: la pausa sin fin queda como «sin_cierre» y atada a la jornada que no se cerró');
select is((pausas.estado_en(tests.id('tenant-a'), tests.wr('tr-a3'), tests.d(10, '08:00'))) ->> 'en_pausa', 'false', '106: la jornada nueva no hereda la pausa abierta');
select is((pausas.estado_en(tests.id('tenant-a'), tests.wr('tr-a3'), tests.d(10, '08:00'))) ->> 'n_pausas', '0', '106: ni la cuenta');
select tests.actuar_sup2();
select is((tests.f('tr-a3', 'pausa_inicio', tests.d(10, '09:00'), 'comida', tests.id('a3-p10'))) ->> 'estado', 'creado', '106: puede empezar su pausa de hoy');
select is((tests.f('tr-a3', 'pausa_fin', tests.d(10, '09:20'), null, tests.id('a3-f10'))) ->> 'estado', 'creado', '106: y cerrarla');
select is((tests.f('tr-a3', 'salida', tests.d(10, '15:00'), null, tests.id('a3-s10'))) ->> 'estado', 'creado', '106: sale');
reset role;
-- Un doble toque de entrada (veinte segundos) no empieza otra jornada ni parte las pausas: la regla es la de l1.tramos.
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'entrada', tests.d(9, '07:00:00'), null, tests.id('a2-e9'))) ->> 'estado', 'creado', '106: entrada');
select is((tests.f('tr-a2', 'entrada', tests.d(9, '07:00:20'), null, tests.id('a2-e9b'))) ->> 'estado', 'creado', '106: doble toque veinte segundos después');
select is((tests.f('tr-a2', 'pausa_inicio', tests.d(9, '10:00'), 'descanso', tests.id('a2-p9'))) ->> 'estado', 'creado', '106: pausa de descanso');
select is((tests.f('tr-a2', 'pausa_fin', tests.d(9, '10:10'), null, tests.id('a2-f9'))) ->> 'estado', 'creado', '106: el fin de pausa vale');
select is((tests.f('tr-a2', 'salida', tests.d(9, '15:00'), null, tests.id('a2-s9'))) ->> 'estado', 'creado', '106: salida');
reset role;
select is((select estado || ':' || (entrada_event_id = tests.id('a2-e9'))::text from pausas.tramos_pausa(tests.id('tenant-a'), tests.wr('tr-a2'), tests.d(9, '00:00'), tests.d(9, '23:00'))
            where inicio_event_id = tests.id('a2-p9')), 'cerrada:true', '106: la pausa sigue en la jornada original, no en el doble toque');

-- ===========================================================================================
-- 107. La incidencia «sin salida» no se cierra sola con una entrada nueva
-- ===========================================================================================
-- tr-a1: entrada de hace 6 días sin salida; entrada de hace 5 días y salida.
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'entrada', tests.d(6, '07:00'), null, tests.id('a1-e6'))) ->> 'estado', 'creado', '107: entrada sin salida');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(6, '23:00')) ->> 'nuevas')::int >= 1, true, '107: pasado el límite se detecta la salida olvidada');
select is(tests.estado_inc('sin_salida:' || tests.id('a1-e6')), 'abierta', '107: la incidencia está abierta');
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'entrada', tests.d(5, '07:00'), null, tests.id('a1-e5'))) ->> 'estado', 'creado', '107: al día siguiente vuelve a fichar la entrada');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(5, '08:00')) ->> 'cerradas_solas')::int, 0, '107: volver a entrar no cierra nada solo');
select is(tests.estado_inc('sin_salida:' || tests.id('a1-e6')), 'abierta', '107: la incidencia de la jornada vieja sigue abierta');
select is(tests.cierre('sin_salida:' || tests.id('a1-e6')), null, '107: y no tiene ningún texto de cierre falso');
select is((select count(*) from pausas.incidencia where clave = 'sin_salida:' || tests.id('a1-e5')), 0::bigint, '107: la jornada nueva no tiene incidencia (está dentro del límite)');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from api.pausas_incidencias where tipo = 'sin_salida' and ref = tests.id('a1-e6') and estado = 'abierta'), 1::bigint,
  '107: la administración sigue viendo la incidencia abierta');
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'salida', tests.d(5, '15:00'), null, tests.id('a1-s5'))) ->> 'estado', 'creado', '107: sale en la jornada nueva');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(5, '16:00')) ->> 'cerradas_solas')::int, 0, '107: la salida de la jornada nueva no resuelve la vieja');
select is(tests.estado_inc('sin_salida:' || tests.id('a1-e6')), 'abierta', '107: sigue abierta');
select is((select estado || ':' || computa::text from l1.tramos(tests.id('tenant-a'), tests.wr('tr-a1'), tests.d(6, '00:00'), tests.d(5, '23:00')) where entrada_event_id = tests.id('a1-e6')),
  'sin_salida:false', '107: la jornada vieja no computa horas');
select is((select estado || ':' || computa::text from l1.tramos(tests.id('tenant-a'), tests.wr('tr-a1'), tests.d(6, '00:00'), tests.d(5, '23:00')) where entrada_event_id = tests.id('a1-e5')),
  'valida:true', '107: y la nueva es una jornada válida aparte');
-- Corrección aprobada por una segunda persona: ahora sí hay una salida.
select tests.actuar('operario', 'a');
insert into tests.k select 'corr-a1', (l1.proponer_correccion(tests.wr('tr-a1'), 'anadir_salida', null, tests.d(6, '15:00'), 'olvido')) ->> 'id';
select is((select count(*) from tests.k where n = 'corr-a1' and v is not null), 1::bigint, '107: el operario propone la salida olvidada');
select tests.actuar('supervisor', 'a');
select is((l1.decidir_correccion(tests.u('corr-a1'), 'aprobada')) ->> 'estado', 'aprobada', '107: otra persona aprueba la corrección');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(5, '16:30')) ->> 'cerradas_solas')::int, 1, '107: con la corrección aprobada la incidencia se cierra sola');
select is(tests.estado_inc('sin_salida:' || tests.id('a1-e6')), 'resuelta', '107: queda resuelta');
select matches(tests.cierre('sin_salida:' || tests.id('a1-e6')), 'corrección', '107: el texto dice que la resolvió una corrección aprobada');
select doesnt_match(tests.cierre('sin_salida:' || tests.id('a1-e6')), 'ya tiene salida', '107: y no el texto falso de antes');

-- Si la entrada nueva llega antes de que ninguna pasada detectara la salida olvidada, la jornada vieja deja igualmente su incidencia.
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'entrada', tests.d(4, '07:00'), null, tests.id('a1-e4'))) ->> 'estado', 'creado', '107: entrada de hace 4 días y no sale');
select is((tests.f('tr-a1', 'entrada', tests.d(3, '07:00'), null, tests.id('a1-e3'))) ->> 'estado', 'creado', '107: entrada al día siguiente sin que nadie haya evaluado');
select is((tests.f('tr-a1', 'salida', tests.d(3, '15:00'), null, tests.id('a1-s3'))) ->> 'estado', 'creado', '107: y salida');
reset role;
select is((select count(*) from pausas.incidencia where clave = 'sin_salida:' || tests.id('a1-e4')), 0::bigint, '107: todavía no hay incidencia');
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(3, '16:00')) ->> 'nuevas')::int >= 1, true, '107: la pasada detecta la jornada que terminó sin salida');
select is(tests.estado_inc('sin_salida:' || tests.id('a1-e4')), 'abierta', '107: queda abierta, también con salida en la jornada nueva');
select is((select detalle ->> 'seguida_de_entrada' from pausas.incidencia where clave = 'sin_salida:' || tests.id('a1-e4')), 'true', '107: y dice que la siguió una entrada');

-- La entrada anulada por una corrección aprobada también deja sin sentido la incidencia, y el texto lo dice.
select is((select count(*) from pausas.incidencia where clave = 'sin_salida:' || tests.id('a3-e11')), 0::bigint, '107: la jornada de tr-a3 todavía no tiene incidencia');
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(11, '23:00')) ->> 'nuevas')::int >= 1, true, '107: pasado el límite, la salida olvidada de tr-a3 se detecta');
select is(tests.estado_inc('sin_salida:' || tests.id('a3-e11')), 'abierta', '107: abierta');
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(10, '08:00')) ->> 'cerradas_solas')::int, 0, '107: tr-a3 vuelve a fichar y tampoco se cierra sola');
select is(tests.estado_inc('sin_salida:' || tests.id('a3-e11')), 'abierta', '107: sigue abierta');
select tests.actuar_sup2();
insert into tests.k select 'corr-a3', (l1.proponer_correccion(tests.wr('tr-a3'), 'anular', tests.id('a3-e11'), null, 'error_hora')) ->> 'id';
select tests.actuar('admin_tenant', 'a');
select is((l1.decidir_correccion(tests.u('corr-a3'), 'aprobada')) ->> 'estado', 'aprobada', '107: el administrador aprueba la anulación');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(10, '08:30')) ->> 'cerradas_solas')::int, 1, '107: la incidencia de una entrada anulada se cierra sola');
select matches(tests.cierre('sin_salida:' || tests.id('a3-e11')), 'anul|ya no consta', '107: el texto dice que la entrada ya no consta');

-- ===========================================================================================
-- 108. Reevaluar una hora pasada no cierra incidencias de instantes posteriores
-- ===========================================================================================
-- tr-a2: jornada completa de hace 9 días (ya fichada arriba) y entrada de hace 8 días sin salida.
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'entrada', tests.d(8, '07:00'), null, tests.id('a2-e8'))) ->> 'estado', 'creado', '108: entrada sin salida');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(8, '23:00')) ->> 'nuevas')::int >= 1, true, '108: la salida olvidada se detecta a las 23:00');
select is(tests.estado_inc('sin_salida:' || tests.id('a2-e8')), 'abierta', '108: abierta');
select pausas.evaluar(tests.id('tenant-a'), tests.d(8, '05:00'));
select is(tests.estado_inc('sin_salida:' || tests.id('a2-e8')), 'abierta', '108: reevaluar antes de la entrada no la cierra');
select pausas.evaluar(tests.id('tenant-a'), tests.d(8, '10:00'));
select is(tests.estado_inc('sin_salida:' || tests.id('a2-e8')), 'abierta', '108: reevaluar con la jornada aún dentro del límite tampoco');
select is(tests.cierre('sin_salida:' || tests.id('a2-e8')), null, '108: sin ningún texto de cierre');
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'salida', tests.d(8, '15:00'), null, tests.id('a2-s8'))) ->> 'estado', 'creado', '108: la salida llega por fin');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(8, '16:00')) ->> 'cerradas_solas')::int, 1, '108: con una salida de verdad se cierra sola');
select matches(tests.cierre('sin_salida:' || tests.id('a2-e8')), 'salida', '108: y el texto habla de la salida');
select doesnt_match(tests.cierre('sin_salida:' || tests.id('a2-e8')), 'corrección', '108: sin atribuirla a una corrección que no hubo');

-- Incidencia «sin entrada» de un turno posterior a la hora reevaluada.
select tests.actuar_sup2();
select is((tests.f('tr-a3', 'entrada', tests.d(9, '07:00'), null, tests.id('a3-e9'))) ->> 'estado', 'creado', '108: jornada completa previa de tr-a3');
select is((tests.f('tr-a3', 'salida', tests.d(9, '15:00'), null, tests.id('a3-s9'))) ->> 'estado', 'creado', '108: salida previa');
reset role;
select isnt(tests.turno('tr-a3', tests.d(8, '07:00'), tests.d(8, '15:00')), null, '108: turno de tr-a3 de hace 8 días');
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(8, '07:20')) ->> 'nuevas')::int >= 1, true, '108: no ficha la entrada y salta la incidencia');
select is((select count(*) from pausas.incidencia where tipo = 'sin_entrada' and worker_ref = tests.wr('tr-a3')), 1::bigint, '108: una incidencia de entrada');
select pausas.evaluar(tests.id('tenant-a'), tests.d(8, '06:00'));
select pausas.evaluar(tests.id('tenant-a'), tests.d(8, '07:05'));
select is((select pausas.estado_de(tenant_id, id) from pausas.incidencia where tipo = 'sin_entrada' and worker_ref = tests.wr('tr-a3')), 'abierta',
  '108: reevaluar con el turno ya empezado pero dentro de la tolerancia tampoco la cierra');
select is((select pausas.estado_de(tenant_id, id) from pausas.incidencia where tipo = 'sin_entrada' and worker_ref = tests.wr('tr-a3')), 'abierta',
  '108: reevaluar antes de que empiece el turno no cierra la incidencia de entrada');
select tests.actuar_sup2();
select is((tests.f('tr-a3', 'entrada', tests.d(8, '07:50'), null, tests.id('a3-e8'))) ->> 'estado', 'creado', '108: llega tarde');
select is((tests.f('tr-a3', 'salida', tests.d(8, '15:00'), null, tests.id('a3-s8'))) ->> 'estado', 'creado', '108: y sale');
reset role;
select is((pausas.evaluar(tests.id('tenant-a'), tests.d(8, '08:00')) ->> 'cerradas_solas')::int, 1, '108: con la entrada de verdad, la de entrada sí se cierra sola');
select matches((select comentario from pausas.incidencia_estado where estado = 'resuelta'
                 and incidencia_id = (select id from pausas.incidencia where tipo = 'sin_entrada' and worker_ref = tests.wr('tr-a3'))), 'entrada', '108: con su texto');

-- ===========================================================================================
-- 105. «Presentes ahora» no cuenta una jornada abandonada
-- ===========================================================================================
-- tr-a1: entrada de hace 47 horas sin salida. tr-a2: entrada de hace una hora. tr-a3: entrada de hace 13 horas.
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'entrada', now() - interval '47 hours', null, tests.id('a1-e47'))) ->> 'estado', 'creado', '105: entrada de hace dos días sin salida');
select tests.actuar_operario2();
select is((tests.f('tr-a2', 'entrada', now() - interval '1 hour', null, tests.id('a2-e1'))) ->> 'estado', 'creado', '105: entrada de hace una hora');
select tests.actuar_sup2();
select is((tests.f('tr-a3', 'entrada', now() - interval '13 hours', null, tests.id('a3-e13'))) ->> 'estado', 'creado', '105: entrada de hace trece horas (dentro del límite de catorce)');
reset role;
select is((select count(*) from l1.tramos(tests.id('tenant-a'), tests.wr('tr-a1'), now() - interval '24 hours', now() + interval '1 hour') where estado = 'abierta'), 1::bigint,
  '105: l1.tramos sigue devolviendo la jornada vieja como abierta (el cierre de periodo la ve)');
reset role;
select pausas.evaluar(tests.id('tenant-a'), now() - interval '30 hours');
select is((select count(*) from pausas.incidencia where clave = 'sin_salida:' || tests.id('a1-e47')), 1::bigint,
  '105: pasado el límite, la jornada abandonada es una incidencia «sin salida»');
select tests.actuar('admin_tenant', 'a');
select is((api.panel_resumen(current_date - 6, current_date) ->> 'presentes')::int, 2, '105: presentes: quien entró hace una hora y quien entró hace trece, no el de hace 47');
select is((select (e ->> 'n')::int from jsonb_array_elements(api.panel_resumen(current_date - 6, current_date) -> 'presentes_por_sede') e where e ->> 'sede_id' = tests.id('sede-a1')::text), 1,
  '105: en la sede A1 solo está presente quien entró hace una hora');
select is((api.panel_resumen(current_date - 6, current_date, tests.id('sede-a1')) ->> 'presentes')::int, 1, '105: filtrado por la sede A1, uno');
select is((select count(*) from api.pausas_incidencias where worker_ref = tests.wr('tr-a1') and tipo = 'sin_salida' and ref = tests.id('a1-e47') and estado = 'abierta'), 1::bigint,
  '105: la jornada abandonada sigue visible para la administración como incidencia «sin salida» abierta');
reset role;
-- El límite lo fija la política de la empresa.
select is((tests.politica('{"jornada_max_abierta_h": 6}')) ->> 'estado', 'publicada', '105: la empresa baja el límite de jornada abierta a seis horas');
select pg_sleep(0.01);
select tests.actuar('admin_tenant', 'a');
select is((api.panel_resumen(current_date - 6, current_date) ->> 'presentes')::int, 1, '105: con seis horas de límite, solo queda presente quien entró hace una');

select * from finish();
rollback;
