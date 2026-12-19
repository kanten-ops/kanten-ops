-- Planificación ampliada (20261226000100): el cierre de nómina bloquea el cuadrante, alertas de Estatuto y convenio por empresa,
-- anualización repartida por semanas, avisos al publicar en la cola, adjuntos idempotentes y previsión de actividad.
-- Todo es sintético. Fixture propio (fixtures/rejilla.sql).
begin;
select no_plan();
\ir fixtures/rejilla.sql
create temp table fechas as select date_trunc('week', now())::date + 7 as lunes;
grant select on fechas to public;
-- Lunes de la semana actual menos k semanas, más día y hora locales de Madrid.
create function tests.hp(p_k int, p_dia int, p_h text) returns timestamptz language sql stable as $$
  select ((date_trunc('week', now())::date - 7 * p_k + p_dia) + p_h::time) at time zone 'Europe/Madrid' $$;
create function tests.hf(p_dia int, p_h text) returns timestamptz language sql stable as $$
  select (((select lunes from fechas) + p_dia) + p_h::time) at time zone 'Europe/Madrid' $$;
create function tests.alertas(p_cuad_lunes date, p_worker uuid) returns jsonb language sql as $$
  select coalesce(jsonb_agg(a), '[]'::jsonb) from jsonb_array_elements(api.alertas_cuadrante(tests.id('sede-a1'), p_cuad_lunes)) a where (a ->> 'worker_ref')::uuid = p_worker $$;
create function tests.n_regla(p_cuad_lunes date, p_worker uuid, p_regla text) returns bigint language sql as $$
  select count(*) from jsonb_array_elements(tests.alertas(p_cuad_lunes, p_worker)) a where a ->> 'regla' = p_regla $$;

-- ===========================================================================================
-- 1. Estructura y permisos
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'horario' and c.relname = 'regla_laboral' and c.relrowsecurity), 1::bigint,
  'la tabla de reglas laborales tiene RLS');
select is((select array_agg(p.proname::text order by p.proname) @> array['alertas_cuadrante', 'alertas_turno', 'reglas_laborales', 'guardar_reglas_laborales', 'prevision_actividad',
              'aplicar_prevision', 'reparto_anual', 'estado_cierre', 'fijar_aviso_publicacion']
            from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'api'), true, 'están las funciones nuevas de la API');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('alertas_cuadrante', 'alertas_turno', 'reglas_laborales', 'guardar_reglas_laborales', 'prevision_actividad',
              'aplicar_prevision', 'reparto_anual', 'estado_cierre', 'fijar_aviso_publicacion', 'adjuntar_a_turno', 'publicar', 'publicar_dias')
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))), 0::bigint, 'anon y public no ejecutan ninguna');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'api' and p.proname = 'adjuntar_a_turno'), 1::bigint,
  'adjuntar_a_turno tiene una sola firma (la antigua se retiró)');

-- ===========================================================================================
-- 2. Datos base
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.editar_trabajador(tests.id('tr-a1'), 'Ana Prueba', tests.id('sede-a1'), 'activo'), true, 'nombre de Ana');
select is(api.editar_trabajador(tests.id('tr-a2'), 'Raúl Prueba', tests.id('sede-a1'), 'activo'), true, 'nombre de Raúl');
select is(api.editar_trabajador(tests.id('tr-a4'), 'Eva Prueba', tests.id('sede-a1'), 'activo'), true, 'nombre de Eva');
select is(api.editar_trabajador(tests.id('tr-a5'), 'Pablo Prueba', tests.id('sede-a1'), 'activo'), true, 'nombre de Pablo');
insert into tests.k select 'cuad', api.asegurar_cuadrante(tests.id('sede-a1'), (select lunes from fechas), (select lunes + 6 from fechas))::text;

-- ===========================================================================================
-- 3. El cierre de nómina de la empresa bloquea el cuadrante (D-REJ-13)
-- ===========================================================================================
reset role;
insert into nomina.periodo (tenant_id, desde, hasta, etiqueta, estado, cierres, creado_por)
values (tests.id('tenant-a'), (select lunes + 14 from fechas), (select lunes + 20 from fechas), 'Semana cerrada (ejemplo)', 'cerrado', 1, tests.id('user-admin_tenant-a'));
select tests.actuar('admin_tenant', 'a');
insert into tests.k select 'cuad-cerr', api.asegurar_cuadrante(tests.id('sede-a1'), (select lunes + 14 from fechas), (select lunes + 20 from fechas))::text;
select throws_ok(format($$select api.poner_turno(%L, %L, %L, %L)$$, tests.u('cuad-cerr'), tests.wr('tr-a1'), tests.hf(15, '08:00'), tests.hf(15, '12:00')), '42501', null,
  'con el periodo de nómina cerrado no se añaden turnos');
select is(api.estado_cierre(tests.id('sede-a1'), (select lunes + 14 from fechas), (select lunes + 20 from fechas)) ->> 'bloqueado', 'true', 'el estado de cierre lo dice');
select is(api.estado_cierre(tests.id('sede-a1'), (select lunes + 14 from fechas), (select lunes + 20 from fechas)) -> 'nomina' -> 0 ->> 'etiqueta', 'Semana cerrada (ejemplo)',
  'y nombra el periodo de nómina que lo cierra');
select is(api.estado_cierre(tests.id('sede-a1'), (select lunes from fechas), (select lunes + 6 from fechas)) ->> 'bloqueado', 'false', 'una semana sin cierre no está bloqueada');
select is(api.poner_turno(tests.u('cuad'), tests.wr('tr-a1'), tests.hf(0, '08:00'), tests.hf(0, '12:00')) is not null, true, 'fuera del periodo cerrado se sigue pudiendo planificar');
reset role;
update nomina.periodo set estado = 'abierto' where tenant_id = tests.id('tenant-a') and etiqueta = 'Semana cerrada (ejemplo)';
select tests.actuar('admin_tenant', 'a');
select is(api.poner_turno(tests.u('cuad-cerr'), tests.wr('tr-a1'), tests.hf(15, '08:00'), tests.hf(15, '12:00')) is not null, true, 'al reabrir la nómina se vuelve a poder');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format($$select api.estado_cierre(%L, %L, %L)$$, tests.id('sede-a1'), (select lunes from fechas), (select lunes + 6 from fechas)), '42501', null,
  'otro cliente no ve el estado de cierre de una sede ajena');

-- ===========================================================================================
-- 4. Reglas laborales: valores del Estatuto, edición por la empresa
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.reglas_laborales() ->> 'descanso_entre_min', '720', 'por defecto: 12 horas entre jornadas');
select is(api.reglas_laborales() ->> 'jornada_max_min', '540', 'por defecto: 9 horas de jornada diaria');
select is(api.reglas_laborales() ->> 'semana_max_min', '2400', 'por defecto: 40 horas semanales');
select is(api.reglas_laborales() ->> 'descanso_semanal_min', '2160', 'por defecto: 36 horas de descanso semanal');
select is(api.reglas_laborales() ->> 'personalizadas', 'false', 'no son personalizadas');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.guardar_reglas_laborales(600, 540, 2400, 2160)$$, '42501', null, 'el supervisor no cambia las reglas');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.guardar_reglas_laborales(600, 540, 2400, 2160)$$, '42501', null, 'el administrador sin segundo factor tampoco');
select tests.actuar('operario', 'a');
select throws_ok($$select api.reglas_laborales()$$, '42501', null, 'el operario no las consulta');
select throws_ok(format($$select api.alertas_cuadrante(%L, %L)$$, tests.id('sede-a1'), (select lunes from fechas)), '42501', null, 'ni las alertas del cuadrante');

-- ===========================================================================================
-- 5. Alertas en la rejilla
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
insert into tests.k select 'cuad-al', api.asegurar_cuadrante(tests.id('sede-a1'), (select lunes + 28 from fechas), (select lunes + 34 from fechas))::text;
-- Ana: lunes 14-22 y martes 06-14 (descansa 8 h).
select is(api.poner_turno(tests.u('cuad-al'), tests.wr('tr-a1'), tests.hf(28, '14:00'), tests.hf(28, '22:00'), null, 0) is not null, true, 'Ana, lunes de 14 a 22');
select is(api.poner_turno(tests.u('cuad-al'), tests.wr('tr-a1'), tests.hf(29, '06:00'), tests.hf(29, '14:00'), null, 0) is not null, true, 'y martes de 6 a 14');
-- Raúl: miércoles de 8 a 18, sin descanso (10 h).
select is(api.poner_turno(tests.u('cuad-al'), tests.wr('tr-a2'), tests.hf(30, '08:00'), tests.hf(30, '18:00'), null, 0) is not null, true, 'Raúl, miércoles de 8 a 18');
-- Eva: de lunes a sábado de 7 a 14:30 (45 h).
select is((select count(api.poner_turno(tests.u('cuad-al'), tests.wr('tr-a4'), tests.hf(28 + d, '07:00'), tests.hf(28 + d, '14:30'), null, 0)) from generate_series(0, 5) d), 6::bigint, 'Eva, seis días de 7 a 14:30');
-- Pablo: jueves de 20:00 a 06:00 del viernes.
select is(api.poner_turno(tests.u('cuad-al'), tests.wr('tr-a5'), tests.hf(31, '20:00'), tests.hf(32, '06:00'), null, 0) is not null, true, 'Pablo, noche del jueves');

select is(tests.n_regla((select lunes + 28 from fechas), tests.wr('tr-a1'), 'descanso_entre_jornadas'), 1::bigint, 'Ana: aviso de descanso entre jornadas (8 h de 12)');
select is((select a ->> 'valor_min' from jsonb_array_elements(tests.alertas((select lunes + 28 from fechas), tests.wr('tr-a1'))) a where a ->> 'regla' = 'descanso_entre_jornadas'), '480', 'con el valor de 480 minutos');
select is(tests.n_regla((select lunes + 28 from fechas), tests.wr('tr-a1'), 'jornada_maxima'), 0::bigint, 'Ana no pasa de la jornada diaria');
select is(tests.n_regla((select lunes + 28 from fechas), tests.wr('tr-a2'), 'jornada_maxima'), 1::bigint, 'Raúl: 10 h de trabajo en un día, máximo de 9');
select is(tests.n_regla((select lunes + 28 from fechas), tests.wr('tr-a4'), 'semana_maxima'), 6::bigint, 'Eva: 45 h en la semana, alerta en cada uno de sus seis turnos');
select is(tests.n_regla((select lunes + 28 from fechas), tests.wr('tr-a4'), 'descanso_semanal'), 1::bigint, 'Eva: solo 33 h 30 min seguidas de descanso en la semana');
select is(tests.n_regla((select lunes + 28 from fechas), tests.wr('tr-a5'), 'trabajo_nocturno'), 1::bigint, 'Pablo: turno de noche de 10 h con máximo de 8');
select is((select count(*) from jsonb_array_elements(api.alertas_cuadrante(tests.id('sede-a1'), (select lunes + 14 from fechas))) a), 0::bigint, 'una semana sin turnos conflictivos no da alertas');
select ok((select bool_and(a ->> 'nombre' is not null) from jsonb_array_elements(api.alertas_cuadrante(tests.id('sede-a1'), (select lunes + 28 from fechas))) a), 'las alertas llevan el nombre de la persona');

-- Aviso antes de guardar (diálogo): jueves de 5 a 13 tras el miércoles de 8 a 18 de Raúl.
select is((select a ->> 'valor_min' from jsonb_array_elements(api.alertas_turno(tests.id('sede-a1'), tests.wr('tr-a2'), tests.hf(31, '05:00'), tests.hf(31, '13:00'), 0)) a
            where a ->> 'regla' = 'descanso_entre_jornadas'), '660', 'la comprobación previa avisa: jueves a las 5 tras acabar a las 18 son 11 horas de descanso');
select is((api.alertas_turno(tests.id('sede-a1'), tests.wr('tr-a1'), tests.hf(30, '08:00'), tests.hf(30, '12:00'), 0)), '[]'::jsonb, 'un turno sin problemas no avisa de nada');
select throws_ok(format($$select api.alertas_turno(%L, %L, %L, %L)$$, tests.id('sede-a1'), tests.wr('tr-a1'), tests.hf(30, '12:00'), tests.hf(30, '08:00')), '22023', null, 'horario no válido');

-- La empresa configura sus reglas: sin máximo semanal y con descanso de 8 horas.
select is(api.guardar_reglas_laborales(480, 540, null, 2160, '22:00', '06:00', 480) ->> 'personalizadas', 'true', 'A guarda las reglas de su convenio');
select is(tests.n_regla((select lunes + 28 from fechas), tests.wr('tr-a4'), 'semana_maxima'), 0::bigint, 'sin máximo semanal no hay aviso');
select is(tests.n_regla((select lunes + 28 from fechas), tests.wr('tr-a1'), 'descanso_entre_jornadas'), 0::bigint, 'con 8 horas de mínimo, 8 horas bastan');
select is(api.guardar_reglas_laborales(900, 540, null, 2160, '22:00', '06:00', 480) ->> 'descanso_entre_min', '900', 'subir el mínimo a 15 horas');
select is(tests.n_regla((select lunes + 28 from fechas), tests.wr('tr-a1'), 'descanso_entre_jornadas'), 1::bigint, 'y el aviso vuelve');
select is(api.guardar_reglas_laborales(null, null, null, null, '22:00', '06:00', null) ->> 'jornada_max_min', null, 'se pueden apagar todas las reglas');
select is(tests.n_regla((select lunes + 28 from fechas), tests.wr('tr-a2'), 'jornada_maxima'), 0::bigint, 'sin regla no hay aviso de jornada');
select is(tests.n_regla((select lunes + 28 from fechas), tests.wr('tr-a1'), 'solape'), 0::bigint, 'y el solape de turnos de una persona no se confunde con las reglas');
select is(api.restaurar_reglas_laborales() ->> 'personalizadas', 'false', 'restaurar vuelve a los valores del Estatuto');
select is(api.reglas_laborales() ->> 'descanso_entre_min', '720', 'con sus 12 horas');
reset role;
select tests.actuar('admin_tenant', 'b');
select is(api.reglas_laborales() ->> 'personalizadas', 'false', 'las reglas de A no cambian las de B');
select throws_ok(format($$select api.alertas_cuadrante(%L, %L)$$, tests.id('sede-a1'), (select lunes + 28 from fechas)), '42501', null, 'B no ve las alertas de una sede de A');

-- ===========================================================================================
-- 6. Anualización repartida por semanas
-- ===========================================================================================
reset role;
insert into core.trabajador (id, tenant_id, user_id, sede_id) values (tests.id('tr-a6'), tests.id('tenant-a'), null, tests.id('sede-a1'));
select tests.actuar('admin_tenant', 'a');
select is(api.fijar_contrato(tests.wr('tr-a6'), 25, 1300, true, '{0,1,2,3,4}', date_trunc('year', now())::date, date_trunc('year', now())::date) is not null, true,
  'contrato anualizado de 1300 horas desde el 1 de enero');
reset role;
select is(horario.objetivo_anual_min(tests.id('tenant-a'), tests.wr('tr-a6'), extract(year from now())::int), 78000::numeric, 'el objetivo anual son 1300 horas');
select is(horario.objetivo_semana(tests.id('tenant-a'), tests.wr('tr-a6'), date_trunc('week', now())::date - 14),
  round(78000 * horario.dias_computables(tests.id('tenant-a'), tests.wr('tr-a6'), date_trunc('week', now())::date - 14, date_trunc('week', now())::date - 8)
        / horario.dias_computables(tests.id('tenant-a'), tests.wr('tr-a6'), date_trunc('year', now())::date, make_date(extract(year from now())::int, 12, 31))),
  'una semana pasada lleva su parte proporcional a los días que cuentan');
select ok((select horario.objetivo_semana(tests.id('tenant-a'), tests.wr('tr-a6'), date_trunc('week', now())::date - 14)) between 1000 and 2300, 'que ronda las 25 horas');
select is(horario.objetivo_semana(tests.id('tenant-a'), tests.wr('tr-a6'), (select lunes from fechas)),
  round(78000 * horario.dias_computables(tests.id('tenant-a'), tests.wr('tr-a6'), (select lunes from fechas), (select lunes + 6 from fechas))
        / nullif(horario.dias_computables(tests.id('tenant-a'), tests.wr('tr-a6'), (select lunes from fechas), make_date(extract(year from now())::int, 12, 31)), 0)),
  'una semana futura se reajusta: lo que falta entre los días que quedan (sin nada hecho, todo el objetivo)') where (select lunes + 6 from fechas) <= make_date(extract(year from now())::int, 12, 31);
select tests.actuar('admin_tenant', 'a');
select is((api.contadores(tests.wr('tr-a6')) -> 'anual' ->> 'objetivo_min')::int, 78000, 'el contador anual muestra el objetivo');
select ok((api.contadores(tests.wr('tr-a6')) -> 'anual' ->> 'objetivo_a_fecha_min')::int between 0 and 78000, 'y lo que tocaba a esta fecha');
select is((api.contadores(tests.wr('tr-a6')) -> 'anual' ->> 'desfase_min')::int, -(api.contadores(tests.wr('tr-a6')) -> 'anual' ->> 'objetivo_a_fecha_min')::int,
  'sin horas hechas el desfase es lo que tocaba hasta hoy, no el año entero');
select is((api.contadores(tests.wr('tr-a6')) -> 'anual' ->> 'por_planificar_min')::int, 78000, 'por planificar queda todo el objetivo');
select ok((api.contadores(tests.wr('tr-a6')) -> 'anual' ->> 'por_planificar_semana_min') is null or (api.contadores(tests.wr('tr-a6')) -> 'anual' ->> 'por_planificar_semana_min')::int > 0,
  'y el ritmo semanal que falta, si quedan semanas');
select ok(jsonb_array_length(api.reparto_anual(tests.wr('tr-a6')) -> 'semanas') between 52 and 54, 'el reparto anual trae una fila por semana del año');
select is(api.reparto_anual(tests.wr('tr-a6')) ->> 'objetivo_anual_min', '78000', 'con el objetivo anual');
select ok((select bool_or(s ->> 'tipo' = 'actual') from jsonb_array_elements(api.reparto_anual(tests.wr('tr-a6')) -> 'semanas') s), 'una de las semanas es la actual');
select throws_ok(format($$select api.reparto_anual(%L)$$, tests.wr('tr-b1')), '42501', null, 'el reparto de otro cliente se rechaza');
select tests.actuar('dispatcher', 'a');
select throws_ok(format($$select api.reparto_anual(%L)$$, tests.wr('tr-a6')), '42501', null, 'el dispatcher no consulta el reparto');

-- ===========================================================================================
-- 7. Avisos al publicar (a la cola, sin enviar nada)
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
insert into tests.k select 'cuad-pub', api.asegurar_cuadrante(tests.id('sede-a1'), (select lunes + 42 from fechas), (select lunes + 48 from fechas))::text;
insert into tests.k select 'tur-ana', api.poner_turno(tests.u('cuad-pub'), tests.wr('tr-a1'), tests.hf(42, '08:00'), tests.hf(42, '12:00'), null, 0)::text;
select is(api.poner_turno(tests.u('cuad-pub'), tests.wr('tr-a5'), tests.hf(43, '08:00'), tests.hf(43, '12:00'), null, 0) is not null, true, 'un turno de alguien sin cuenta');
reset role;
select is((select count(*) from avisos.cola where tenant_id = tests.id('tenant-a')), 0::bigint, 'antes de publicar no hay avisos');
select tests.actuar('admin_tenant', 'a');
select is(api.publicar(tests.u('cuad-pub')) -> 'avisos_cola' ->> 'encolados', '1', 'publicar encola un aviso para quien tiene cuenta');
reset role;
select is((select destinatario from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'cuadrante_publicado'), 'operario-a@prueba.invalid', 'el aviso va al correo de la cuenta de Ana');
select ok((select cuerpo from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'cuadrante_publicado') like '%- Nuevo: %', 'y cuenta los turnos nuevos');
select is((select estado from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'cuadrante_publicado'), 'en_cola', 'queda en cola: no se envía nada');
select tests.actuar('admin_tenant', 'a');
select is(api.editar_turno(tests.u('tur-ana'), tests.wr('tr-a1'), tests.hf(42, '09:00'), tests.hf(42, '13:00')) is not null, true, 'se cambia el turno de Ana');
select is(api.publicar(tests.u('cuad-pub')) -> 'avisos_cola' ->> 'encolados', '1', 'volver a publicar avisa del cambio');
reset role;
select ok(exists (select 1 from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'cuadrante_publicado' and cuerpo like '%- Cambiado: %'), 'con la línea de turno cambiado');
select tests.actuar('admin_tenant', 'a');
select is(api.publicar(tests.u('cuad-pub')) -> 'avisos_cola' ->> 'encolados', '0', 'publicar sin cambios no avisa a nadie');
select is(api.fijar_aviso_publicacion(false), true, 'A apaga los avisos');
select is(api.quitar_turno(tests.u('tur-ana')), true, 'se quita el turno de Ana');
select is(api.publicar(tests.u('cuad-pub')) -> 'avisos_cola' ->> 'desactivado', 'true', 'con los avisos apagados no se encola nada');
select is((select avisar_publicacion from api.ajuste_horas), false, 'y el ajuste lo refleja');
select tests.actuar('operario', 'a');
select throws_ok($$select api.fijar_aviso_publicacion(true)$$, '42501', null, 'el operario no cambia el ajuste');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from avisos.cola), 0::bigint, 'B no ve los avisos de A');

-- ===========================================================================================
-- 8. Adjuntos con identificador del teléfono
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.fijar_aviso_publicacion(true), true, 'se vuelven a encender los avisos');
insert into tests.k select 'tur-adj', api.poner_turno(tests.u('cuad-pub'), tests.wr('tr-a1'), tests.hf(44, '08:00'), tests.hf(44, '12:00'), null, 0)::text;
select is(api.publicar(tests.u('cuad-pub')) ->> 'estado', 'publicado', 'se publica el turno que llevará adjuntos');
select tests.actuar('operario', 'a');
select is(api.adjuntar_a_turno(tests.u('tur-adj'), 'parte.txt', 'text/plain', 4, decode(repeat('ab', 32), 'hex'),
            tests.id('tenant-a')::text || '/' || tests.u('tur-adj')::text || '/uno-parte.txt', tests.id('adj-1')), tests.id('adj-1'), 'adjuntar con el identificador del teléfono');
select is(api.adjuntar_a_turno(tests.u('tur-adj'), 'parte.txt', 'text/plain', 4, decode(repeat('ab', 32), 'hex'),
            tests.id('tenant-a')::text || '/' || tests.u('tur-adj')::text || '/uno-parte.txt', tests.id('adj-1')), tests.id('adj-1'), 'repetirlo devuelve el mismo y no duplica');
select is(jsonb_array_length(api.detalle_turno(tests.u('tur-adj')) -> 'adjuntos'), 1, 'el turno tiene un solo archivo');
select is(api.adjuntar_a_turno(tests.u('tur-adj'), 'otro.txt', 'text/plain', 4, decode(repeat('cd', 32), 'hex'),
            tests.id('tenant-a')::text || '/' || tests.u('tur-adj')::text || '/dos-otro.txt') is not null, true, 'sin identificador se genera uno');
select is(jsonb_array_length(api.detalle_turno(tests.u('tur-adj')) -> 'adjuntos'), 2, 'y son dos');
select tests.actuar_operario2();
select throws_ok(format($$select api.adjuntar_a_turno(%L, 'x.txt', 'text/plain', 4, decode(repeat('ab', 32), 'hex'), %L)$$, tests.u('tur-adj'),
            tests.id('tenant-a')::text || '/' || tests.u('tur-adj')::text || '/tres-x.txt'), '42501', null, 'otra persona no adjunta a un turno ajeno');

-- ===========================================================================================
-- 9. Previsión de actividad sobre el histórico de fichajes
-- ===========================================================================================
select tests.actuar('operario', 'a');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'entrada', tests.hp(2, 0, '07:00'), tests.id('p1'), 1, tests.id('movil-p'))) ->> 'estado', 'creado', 'Ana ficha un lunes hace dos semanas');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'salida', tests.hp(2, 0, '14:00'), tests.id('p2'), 2, tests.id('movil-p'))) ->> 'estado', 'creado', 'y sale');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'entrada', tests.hp(3, 0, '07:00'), tests.id('p3'), 3, tests.id('movil-p'))) ->> 'estado', 'creado', 'hace tres');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'salida', tests.hp(3, 0, '14:00'), tests.id('p4'), 4, tests.id('movil-p'))) ->> 'estado', 'creado', 'sale');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'entrada', tests.hp(4, 0, '07:00'), tests.id('p5'), 5, tests.id('movil-p'))) ->> 'estado', 'creado', 'hace cuatro');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'salida', tests.hp(4, 0, '14:00'), tests.id('p6'), 6, tests.id('movil-p'))) ->> 'estado', 'creado', 'sale');
select tests.actuar_operario2();
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a2'), 'entrada', tests.hp(2, 0, '07:00'), tests.id('q1'), 1, tests.id('movil-q'))) ->> 'estado', 'creado', 'Raúl ficha el mismo lunes');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a2'), 'salida', tests.hp(2, 0, '13:00'), tests.id('q2'), 2, tests.id('movil-q'))) ->> 'estado', 'creado', 'y sale una hora antes');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a2'), 'entrada', tests.hp(3, 0, '07:00'), tests.id('q3'), 3, tests.id('movil-q'))) ->> 'estado', 'creado', 'hace tres semanas');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a2'), 'salida', tests.hp(3, 0, '13:00'), tests.id('q4'), 4, tests.id('movil-q'))) ->> 'estado', 'creado', 'sale');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a2'), 'entrada', tests.hp(4, 0, '07:00'), tests.id('q5'), 5, tests.id('movil-q'))) ->> 'estado', 'creado', 'hace cuatro');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a2'), 'salida', tests.hp(4, 0, '13:00'), tests.id('q6'), 6, tests.id('movil-q'))) ->> 'estado', 'creado', 'sale');

select tests.actuar('admin_tenant', 'a');
create temp table prev as select api.prevision_actividad(tests.id('sede-a1'), (select lunes from fechas), 6, 60) p;
grant select on prev to public;
select is((select p ->> 'fuente' from prev), 'fichajes', 'la previsión sale de los fichajes');
select is((select p ->> 'semanas_usadas' from prev), '3', 'con tres semanas con actividad');
select is((select p ->> 'confianza' from prev), 'media', 'confianza media con tres semanas');
select ok((select p ->> 'metodo' from prev) like '%más peso en las semanas recientes%', 'y explica el método');
select is((select f ->> 'personas' from prev, jsonb_array_elements(p -> 'dias' -> 0 -> 'franjas') f where f ->> 'inicio' = '07:00'), '2.00', 'lunes a las 7: dos personas');
select is((select f ->> 'personas' from prev, jsonb_array_elements(p -> 'dias' -> 0 -> 'franjas') f where f ->> 'inicio' = '12:00'), '2.00', 'a las 12 siguen las dos');
select is((select f ->> 'personas' from prev, jsonb_array_elements(p -> 'dias' -> 0 -> 'franjas') f where f ->> 'inicio' = '13:00'), '1.00', 'a las 13 solo queda Ana');
select is((select count(*) from prev, jsonb_array_elements(p -> 'dias' -> 0 -> 'franjas') f where f ->> 'inicio' = '14:00'), 0::bigint, 'y a las 14 nadie');
select is((select jsonb_array_length(p -> 'dias' -> 1 -> 'franjas') from prev), 0, 'martes: sin actividad en el histórico, sin previsión');
select is((select p -> 'dias' -> 0 ->> 'fecha' from prev), (select lunes::text from fechas), 'el primer día es el lunes pedido');
select is(api.prevision_actividad(tests.id('sede-a2'), (select lunes from fechas), 6, 60) ->> 'fuente', 'ninguna', 'una sede sin datos no inventa previsión');
select throws_ok(format($$select api.prevision_actividad(%L, %L, 6, 60)$$, tests.id('sede-a1'), (select lunes + 1 from fechas)), '22023', null, 'la semana empieza en lunes');
select throws_ok(format($$select api.prevision_actividad(%L, %L, 1, 60)$$, tests.id('sede-a1'), (select lunes from fechas)), '22023', null, 'con al menos dos semanas de histórico');
select throws_ok(format($$select api.prevision_actividad(%L, %L, 6, 45)$$, tests.id('sede-a1'), (select lunes from fechas)), '22023', null, 'y franjas de 15, 30 o 60 minutos');

-- De la previsión a las necesidades de personal.
select is(api.guardar_necesidad(null, tests.id('sede-a1'), null, (select lunes + 1 from fechas), '09:00', '12:00', null, 1) is not null, true, 'una necesidad manual en martes');
select is(api.aplicar_prevision(tests.id('sede-a1'), (select lunes from fechas), 6, 60) ->> 'creadas', '2', 'aplicar la previsión crea dos necesidades (7-13 con 2 y 13-14 con 1)');
select is((select string_agg(hora_inicio::text || '-' || hora_fin::text || ':' || personas, ' ' order by hora_inicio) from api.necesidades where origen = 'prevision'),
  '07:00:00-13:00:00:2 13:00:00-14:00:00:1', 'con sus horas y personas');
select is(api.aplicar_prevision(tests.id('sede-a1'), (select lunes from fechas), 6, 60) ->> 'borradas', '2', 'aplicarla otra vez sustituye las suyas');
select is((select count(*) from api.necesidades where origen = 'prevision'), 2::bigint, 'sin duplicar');
select is((select count(*) from api.necesidades where origen = 'manual'), 1::bigint, 'y sin tocar las manuales');
select is(api.aplicar_prevision(tests.id('sede-a2'), (select lunes from fechas), 6, 60) ->> 'motivo', 'sin_base', 'sin base no crea nada');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.prevision_actividad(%L, %L, 6, 60)$$, tests.id('sede-a1'), (select lunes from fechas)), '42501', null, 'el operario no pide previsiones');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format($$select api.prevision_actividad(%L, %L, 6, 60)$$, tests.id('sede-a1'), (select lunes from fechas)), '42501', null, 'otro cliente tampoco');
select is((select count(*) from api.necesidades), 0::bigint, 'ni ve las necesidades de A');

-- ===========================================================================================
-- 10. Puerta de módulo
-- ===========================================================================================
reset role;
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-a') and modulo = 'cuadrantes';
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.reglas_laborales()$$, '42501', null, 'sin el módulo de cuadrantes no hay reglas');
select throws_ok(format($$select api.prevision_actividad(%L, %L, 6, 60)$$, tests.id('sede-a1'), (select lunes from fechas)), '42501', null, 'ni previsión');
select throws_ok(format($$select api.alertas_cuadrante(%L, %L)$$, tests.id('sede-a1'), (select lunes from fechas)), '42501', null, 'ni alertas');
reset role;
update core.modulo_tenant set activo = true where tenant_id = tests.id('tenant-a') and modulo = 'cuadrantes';

select * from finish();
rollback;
