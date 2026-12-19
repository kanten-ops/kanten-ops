-- Planificación completa (20261223000100): plantillas y rotaciones, copia de semana, turno completo, contadores y bolsa,
-- ausencias por tipo, turnos abiertos, intercambios, necesidades, publicación parcial, informe y cierre, y propuesta.
-- Todo es sintético. Incluye aislamiento entre dos clientes con los cuatro roles y la puerta de cada módulo.
begin;
select no_plan();
\ir fixtures/rejilla.sql
create temp table fechas as select date_trunc('week', now())::date + 7 as lunes;
create temp table pasada as select date_trunc('week', now())::date - 14 as lunes;
grant select on fechas, pasada to public;
create function tests.hora(p_dia int, p_h text) returns timestamptz language sql stable as $$
  select ((select lunes from fechas) + p_dia + p_h::time) at time zone 'Europe/Madrid' $$;
create function tests.horap(p_dia int, p_h text) returns timestamptz language sql stable as $$
  select ((select lunes from pasada) + p_dia + p_h::time) at time zone 'Europe/Madrid' $$;

create function tests.hash_ok(p_cuad uuid, p_num int) returns boolean language sql stable security definer as $$
  select v.hash = (select sha256(convert_to('OPS-CUADRANTE-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(v.tenant_id)
      || ledger.uuid_bytes(v.cuadrante_id) || int4send(v.numero) || v.prev_hash || ledger.micros(v.publicada_en)
      || ledger.opt_uuid(v.publicada_por) || ledger.campo(v.origen)
      || ledger.campo(coalesce((select string_agg(
            format('%s|%s|%s|%s', t.turno_ref, coalesce(t.worker_ref::text, ''), encode(ledger.micros(t.inicio), 'hex'), encode(ledger.micros(t.fin), 'hex'))
            || case when t.puesto_id is not null or t.descanso_min <> 0 or t.nota is not null
                    then format('|%s|%s|%s', coalesce(t.puesto_id::text, ''), t.descanso_min,
                                encode(sha256(convert_to(coalesce(t.nota, ''), 'UTF8')), 'hex')) else '' end,
            ';' order by t.turno_ref::text) from l4.turno_asignado t where t.cuadrante_id = v.cuadrante_id and t.numero = v.numero), ''))))
   from l4.cuadrante_version v where v.cuadrante_id = p_cuad and v.numero = p_num $$;


-- ===========================================================================================
-- 1. Estructura
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'horario' and c.relkind = 'r'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de horario lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'horario' and c.relkind = 'r' and not c.relrowsecurity), 0::bigint, 'toda tabla de horario tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'horario' and c.relkind = 'r' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)), 0::bigint,
  'toda tabla de horario tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'horario' and p.polcmd <> 'r'), 0::bigint, 'las políticas de horario son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'horario' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint,
  'nadie de la API escribe en las tablas de horario');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'service_role']) r
            where n.nspname = 'horario' and c.relkind = 'r' and has_table_privilege(r, c.oid, 'select')), 0::bigint,
  'anon y service_role no leen nada de horario');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'horario' and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))),
  0::bigint, 'ninguna función interna de horario se ejecuta desde la API');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'horario') and p.prosecdef and not exists (
              select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint,
  'toda función SECURITY DEFINER de api y horario fija su search_path');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))),
  0::bigint, 'anon y public no ejecutan ninguna función de api');
select is((select array_agg(p.proname order by p.proname) @> array['copiar_semana', 'aplicar_plantilla_semana', 'generar_rotacion', 'publicar_dias',
              'detalle_turno', 'marcar_tarea', 'fijar_contrato', 'contadores', 'solicitar_ausencia_tipo', 'reclamar_turno', 'informe_periodo',
              'cerrar_periodo', 'aceptar_propuesta', 'ofrecer_turno', 'decidir_reclamo']::name[]
            from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and has_function_privilege('authenticated', p.oid, 'execute')),
  true, 'la API ejecuta las funciones nuevas de planificación completa');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'api' and c.relkind = 'v' and coalesce(c.reloptions @> array['security_invoker=true'], false) is not true),
  0::bigint, 'toda vista de api sigue siendo security_invoker');

-- ===========================================================================================
-- 2. Datos base, plantillas y copia de semana
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.editar_trabajador(tests.id('tr-a1'), 'Ana Prueba', tests.id('sede-a1'), 'activo'), true, 'nombre de Ana');
select is(api.editar_trabajador(tests.id('tr-a2'), 'Raúl Prueba', tests.id('sede-a1'), 'activo'), true, 'nombre de Raúl');
select is(api.editar_trabajador(tests.id('tr-a4'), 'Eva Prueba', tests.id('sede-a1'), 'activo'), true, 'nombre de Eva');
select is(api.editar_trabajador(tests.id('tr-a5'), 'Pablo Prueba', tests.id('sede-a1'), 'activo'), true, 'nombre de Pablo');
select is(api.crear_puesto('Jardín', '#2F8F5B', 30) is not null, true, 'puesto Jardín');
insert into tests.k values ('p-jar', (select id::text from api.puestos where nombre = 'Jardín'));
select is(api.crear_puesto('Piscina', '#2455B8', 0) is not null, true, 'puesto Piscina');
insert into tests.k values ('p-pis', (select id::text from api.puestos where nombre = 'Piscina'));

select is(api.guardar_proyecto(null, 'Urbanización Las Dunas', 'Comunidad Las Dunas', 'Manzana 4', '#2455B8', true) is not null, true, 'A crea un proyecto');
insert into tests.k values ('proy', (select id::text from api.proyectos where nombre = 'Urbanización Las Dunas'));
select throws_ok($$select api.guardar_proyecto(null, 'Urbanización Las Dunas')$$, '23505', null, 'el nombre de proyecto no se repite');

-- Plantilla de turno con tareas y proyecto.
select is(api.guardar_plantilla_turno(null, 'Jardinería mañana', '07:00', '14:00', 30, tests.u('p-jar'), tests.u('proy'), 'Llevar el cortacésped',
  array['Riego interno 90 min', '  ', 'Corte de césped zonas 1 y 2', 'Cierre y registro'], true) is not null, true, 'A crea una plantilla de turno');
insert into tests.k values ('pt', (select id::text from api.plantillas_turno where nombre = 'Jardinería mañana'));
select is((select cardinality(tareas) from api.plantillas_turno where id = tests.u('pt')), 3, 'las tareas vacías se descartan');
select throws_ok($$select api.guardar_plantilla_turno(null, 'Mala', '08:00', '08:00')$$, '23514', null, 'una plantilla no empieza y acaba a la vez');

-- Plantilla de semana de lunes a viernes, con tareas distintas por día (como el programa semanal de un jardinero).
select is(api.guardar_plantilla_semana(null, 'Semana A jardín', 'Zonas 1 a 4',
  (select jsonb_agg(jsonb_build_object('dia_semana', d, 'hora_inicio', '07:00', 'hora_fin', '14:00', 'descanso_min', 30,
          'puesto_id', tests.u('p-jar'), 'proyecto_id', tests.u('proy'), 'nota', null,
          'tareas', jsonb_build_array('Inicio de jornada 15 min', 'Riego interno 90 min', 'Corte zonas ' || (2 * d + 1) || ' y ' || (2 * d + 2),
                                      'Recogida de herramientas'), 'plazas', 1)) from generate_series(0, 4) d), true) is not null, true,
  'A crea una plantilla de semana con tareas por día');
insert into tests.k values ('ps-a', (select id::text from api.plantillas_semana where nombre = 'Semana A jardín'));
select is((select n_turnos from api.plantillas_semana where id = tests.u('ps-a')), 5::bigint, 'la plantilla de semana tiene cinco turnos');
select is(api.guardar_plantilla_semana(null, 'Semana B jardín', 'Zonas 5 a 8',
  (select jsonb_agg(jsonb_build_object('dia_semana', d, 'hora_inicio', '07:00', 'hora_fin', '14:00', 'descanso_min', 30,
          'puesto_id', tests.u('p-jar'), 'tareas', jsonb_build_array('Riego exterior', 'Corte zonas ' || (2 * d + 9) || ' y ' || (2 * d + 10)), 'plazas', 1))
     from generate_series(0, 4) d), true) is not null, true, 'y otra semana B');
insert into tests.k values ('ps-b', (select id::text from api.plantillas_semana where nombre = 'Semana B jardín'));
select throws_ok($$select api.guardar_plantilla_semana(null, 'Rota', null, '[{"dia_semana": 9, "hora_inicio": "07:00", "hora_fin": "08:00"}]'::jsonb)$$,
  '22023', null, 'una entrada con día no válido se rechaza');

-- Aplicar la plantilla de semana a dos personas.
select is(api.aplicar_plantilla_semana(tests.id('sede-a1'), (select lunes from fechas), tests.u('ps-a'), array[tests.wr('tr-a1')], 'anadir') ->> 'creados', '5',
  'aplicar la semana A a Ana crea cinco turnos');
insert into tests.k select 'cuad1', c.id::text from api.cuadrantes c where c.sede_id = tests.id('sede-a1') and c.desde = (select lunes from fechas);
select is((select count(*) from l4.celda_borrador where cuadrante_id = tests.u('cuad1') and worker_ref = tests.wr('tr-a1')), 5::bigint, 'los cinco turnos están en el borrador');
select is((select count(*) from api.celda_tareas where celda_id in (select id from l4.celda_borrador where cuadrante_id = tests.u('cuad1'))), 20::bigint,
  'cada turno trae sus cuatro tareas');
select is((select count(*) from api.celda_extras where proyecto_id = tests.u('proy')), 5::bigint, 'y el proyecto');
select is(api.aplicar_plantilla_semana(tests.id('sede-a1'), (select lunes from fechas), tests.u('ps-a'), array[tests.wr('tr-a1')], 'anadir') ->> 'creados', '0',
  'repetir no duplica: los turnos que ya existen se omiten');
select is(jsonb_array_length(api.aplicar_plantilla_semana(tests.id('sede-a1'), (select lunes from fechas), tests.u('ps-a'), array[tests.wr('tr-a1')], 'anadir') -> 'omitidos'), 5,
  'y se informa de cada omitido');
select is(api.aplicar_plantilla_semana(tests.id('sede-a1'), (select lunes from fechas), tests.u('ps-b'), '{}', 'anadir') ->> 'creados', '5',
  'sin personas, la plantilla crea turnos sin asignar según sus plazas');
select is((select count(*) from l4.celda_borrador where cuadrante_id = tests.u('cuad1') and worker_ref is null), 5::bigint, 'cinco turnos abiertos');
select throws_ok(format($$select api.aplicar_plantilla_semana(%L, current_date, %L)$$, tests.id('sede-a1'), tests.u('ps-a')), '22023', null, 'la semana debe empezar en lunes');
select throws_ok(format($$select api.aplicar_plantilla_semana(%L, %L, %L)$$, tests.id('sede-b1'), (select lunes from fechas), tests.u('ps-a')), '42501', null,
  'una sede de otro cliente no recibe plantillas');

-- Un turno suelto desde la plantilla de turno.
select is(api.aplicar_plantilla_turno(tests.u('cuad1'), tests.u('pt'), tests.wr('tr-a2'), (select lunes + 6 from fechas)) is not null, true, 'turno suelto desde plantilla de turno');
select is((select nota from l4.celda_borrador where cuadrante_id = tests.u('cuad1') and worker_ref = tests.wr('tr-a2')), 'Llevar el cortacésped', 'trae la nota de la plantilla');
select is((select descanso_min from l4.celda_borrador where cuadrante_id = tests.u('cuad1') and worker_ref = tests.wr('tr-a2')), 30, 'y el descanso');

-- Guardar la semana como plantilla: los turnos iguales se funden en plazas.
select is(api.guardar_semana_como_plantilla(tests.u('cuad1'), 'Semana guardada') is not null, true, 'guardar la semana como plantilla');
select is((select count(*) from api.plantilla_semana_turnos t join api.plantillas_semana p on p.id = t.plantilla_id where p.nombre = 'Semana guardada'), 11::bigint,
  'la plantilla guardada recoge los turnos distintos (los tareas distintos no se funden)');

-- Copiar semana.
select is(api.copiar_semana(tests.id('sede-a1'), (select lunes from fechas), (select lunes + 7 from fechas)) ->> 'creados', '11', 'copiar la semana crea los 11 turnos');
select is((select count(*) from l4.celda_borrador b join l4.cuadrante c on c.id = b.cuadrante_id where c.desde = (select lunes + 7 from fechas)), 11::bigint, 'están en la semana siguiente');
select is((select count(*) from api.celda_tareas t join l4.celda_borrador b on b.id = t.celda_id join l4.cuadrante c on c.id = b.cuadrante_id
            where c.desde = (select lunes + 7 from fechas)), 33::bigint, 'con sus tareas');
select is((select min(extract(hour from b.inicio at time zone 'Europe/Madrid')) from l4.celda_borrador b join l4.cuadrante c on c.id = b.cuadrante_id
            where c.desde = (select lunes + 7 from fechas)), 7::numeric, 'conserva la hora local');
select is(api.copiar_semana(tests.id('sede-a1'), (select lunes from fechas), (select lunes + 7 from fechas)) ->> 'creados', '0', 'copiar otra vez no duplica');
select throws_ok(format($$select api.copiar_semana(%L, %L, %L)$$, tests.id('sede-a1'), (select lunes + 28 from fechas), (select lunes + 35 from fechas)), '22023', null,
  'no se copia una semana sin planificación');
select is(api.copiar_semana(tests.id('sede-a1'), (select lunes from fechas), (select lunes + 7 from fechas), 'reemplazar') ->> 'creados', '11',
  'reemplazar vacía el destino y copia de nuevo');
select is((select count(*) from l4.celda_borrador b join l4.cuadrante c on c.id = b.cuadrante_id where c.desde = (select lunes + 7 from fechas)), 11::bigint, 'sigue habiendo 11');


-- ===========================================================================================
-- 3. Rotaciones
-- ===========================================================================================
select is(api.crear_equipo(tests.id('sede-a1'), 'Equipo jardín', true, array[tests.id('tr-a1'), tests.id('tr-a2')]) is not null, true, 'A crea un equipo de dos');
insert into tests.k select 'eq', id::text from api.equipos where nombre = 'Equipo jardín';
select is(api.guardar_rotacion(null, tests.id('sede-a1'), 'Zonas jardín', (select lunes from fechas), array[tests.u('ps-a'), tests.u('ps-b')], '[]', tests.u('eq')) is not null,
  true, 'A crea una rotación de dos pasos para el equipo');
insert into tests.k select 'rot', id::text from api.rotaciones where nombre = 'Zonas jardín';
select is((select string_agg(desfase::text, ',' order by desfase) from api.rotacion_asignados where rotacion_id = tests.u('rot')), '0,1',
  'los miembros del equipo entran escalonados');
select is((select count(*) from api.rotacion_pasos where rotacion_id = tests.u('rot')), 2::bigint, 'dos pasos');
select throws_ok(format($$select api.guardar_rotacion(null, %L, 'Mala', %L::date, array[%L::uuid])$$, tests.id('sede-a1'), (select lunes from fechas) + 2, tests.u('ps-a')), '23514', null,
  'el ancla de una rotación es un lunes');
select throws_ok(format($$select api.guardar_rotacion(null, %L, 'Vacía', %L, '{}')$$, tests.id('sede-a1'), (select lunes from fechas)), '22023', null, 'una rotación necesita pasos');

-- Vista previa: la primera semana (la del ancla) Ana hace el paso 0 y Raúl el 1; la segunda, al revés.
select is((select jsonb_path_query_array(api.vista_previa_rotacion(tests.u('rot'), (select lunes + 14 from fechas), 4), '$[*] ? (@.worker_ref == $r).paso',
              jsonb_build_object('r', tests.wr('tr-a1')))::text), '[0, 1, 0, 1]', 'vista previa: Ana alterna pasos (el ancla cae dos semanas antes)');
select is((select jsonb_path_query_array(api.vista_previa_rotacion(tests.u('rot'), (select lunes + 14 from fechas), 4), '$[*] ? (@.worker_ref == $r).paso',
              jsonb_build_object('r', tests.wr('tr-a2')))::text), '[1, 0, 1, 0]', 'y Raúl hace el contrario');
select is((select count(*) from l4.celda_borrador b join l4.cuadrante c on c.id = b.cuadrante_id where c.desde >= (select lunes + 14 from fechas)), 0::bigint,
  'la vista previa no escribe nada');
select is(api.generar_rotacion(tests.u('rot'), (select lunes + 14 from fechas), 2) ->> 'creados', '20', 'generar dos semanas crea 20 turnos');
select is((select count(*) from api.cuadrantes where desde in ((select lunes + 14 from fechas), (select lunes + 21 from fechas))), 2::bigint, 'y abre sus dos cuadrantes');
select is((select string_agg(t.texto, '|') from api.celda_tareas t join l4.celda_borrador b on b.id = t.celda_id join l4.cuadrante c on c.id = b.cuadrante_id
            where c.desde = (select lunes + 14 from fechas) and b.worker_ref = tests.wr('tr-a1') and b.inicio < tests.hora(15, '00:00') and t.texto like 'Corte%'),
  'Corte zonas 1 y 2', 'la semana del paso 0 trae las zonas 1 y 2 el lunes para Ana');
select is((select string_agg(t.texto, '|') from api.celda_tareas t join l4.celda_borrador b on b.id = t.celda_id join l4.cuadrante c on c.id = b.cuadrante_id
            where c.desde = (select lunes + 14 from fechas) and b.worker_ref = tests.wr('tr-a2') and b.inicio < tests.hora(15, '00:00') and t.texto like 'Corte%'),
  'Corte zonas 9 y 10', 'y a Raúl, que está un paso desfasado, las zonas 9 y 10');
select is(api.generar_rotacion(tests.u('rot'), (select lunes + 14 from fechas), 2) ->> 'creados', '0', 'generar otra vez no duplica');
select throws_ok(format($$select api.generar_rotacion(%L, %L, 2)$$, tests.u('rot'), (select lunes + 15 from fechas)), '22023', null, 'la rotación se genera desde un lunes');
select throws_ok(format($$select api.generar_rotacion(%L, %L, 99)$$, tests.u('rot'), (select lunes + 14 from fechas)), '22023', null, 'con tope de semanas');

-- ===========================================================================================
-- 4. Turno completo: extras, publicación, vista del trabajador
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
insert into tests.k select 'ana-lun', b.id::text from l4.celda_borrador b where b.cuadrante_id = tests.u('cuad1') and b.worker_ref = tests.wr('tr-a1') and b.inicio < tests.hora(1, '00:00');
select is(api.guardar_extras_turno(tests.u('ana-lun'), tests.u('proy'), array['Inicio de jornada 15 min', 'Riego interno 90 min', 'Corte zonas 1 y 2', 'Revisar bisagras', 'Cierre']), true,
  'A cambia las tareas de un turno');
select is((select array_agg(texto order by orden) from api.celda_tareas where celda_id = tests.u('ana-lun')),
  array['Inicio de jornada 15 min', 'Riego interno 90 min', 'Corte zonas 1 y 2', 'Revisar bisagras', 'Cierre'], 'las tareas quedan en el orden dado');
select throws_ok(format($$select api.guardar_extras_turno(%L, null, array[repeat('x', 400)])$$, tests.u('ana-lun')), '22023', null, 'una tarea de más de 300 caracteres se rechaza');
select throws_ok(format($$select api.guardar_extras_turno(%L, %L)$$, tests.u('ana-lun'), tests.id('proyecto-ajeno')), '42501', null, 'un proyecto inexistente se rechaza');
insert into tests.k select 'tarea-riego', id::text from api.celda_tareas where celda_id = tests.u('ana-lun') and texto = 'Riego interno 90 min';

-- Los turnos sin publicar no llegan al trabajador.
select tests.actuar('operario', 'a');
select is(jsonb_array_length(api.mis_turnos(tests.hora(0, '00:00'), tests.hora(7, '00:00'))), 0, 'el borrador no llega a la persona');
select throws_ok(format($$select api.detalle_turno(%L)$$, tests.u('ana-lun')), '42501', null, 'ni se puede abrir su detalle');
select is((select count(*) from api.celda_tareas), 0::bigint, 'ni leer las tareas del borrador');

select tests.actuar('admin_tenant', 'a');
select is(api.publicar(tests.u('cuad1')) ->> 'numero', '1', 'A publica la semana');
select is(tests.hash_ok(tests.u('cuad1'), 1), true, 'el hash de la versión recalculado fuera coincide (con turnos abiertos y puesto)');
reset role;
select is((select count(*) from horario.turno_tarea where turno_ref in (select id from l4.celda_borrador where cuadrante_id = tests.u('cuad1'))), 34::bigint, 'las tareas pasan al turno publicado');
select is((select proyecto_id from horario.turno_extra where turno_ref = tests.u('ana-lun')), tests.u('proy'), 'y el proyecto');
select is((select id from horario.turno_tarea where turno_ref = tests.u('ana-lun') and texto = 'Riego interno 90 min'), tests.u('tarea-riego'), 'el identificador de la tarea se conserva');

select tests.actuar('operario', 'a');
select is(jsonb_array_length(api.mis_turnos(tests.hora(0, '00:00'), tests.hora(7, '00:00'))), 5, 'Ana ve sus cinco turnos');
select is((select (e ->> 'tareas_total')::int from jsonb_array_elements(api.mis_turnos(tests.hora(0, '00:00'), tests.hora(1, '00:00'))) e), 5, 'con el total de tareas del turno');
select is((select e ->> 'proyecto' from jsonb_array_elements(api.mis_turnos(tests.hora(0, '00:00'), tests.hora(1, '00:00'))) e), 'Urbanización Las Dunas', 'y el proyecto');
select is(jsonb_array_length(api.detalle_turno(tests.u('ana-lun')) -> 'tareas'), 5, 'el detalle trae las cinco tareas');
select is(api.detalle_turno(tests.u('ana-lun')) ->> 'rol', 'trabajador', 'Ana actúa como trabajadora');
select is(api.detalle_turno(tests.u('ana-lun')) -> 'proyecto' ->> 'lugar', 'Manzana 4', 'el detalle trae el lugar del proyecto');
insert into tests.k values ('cid1', gen_random_uuid()::text);
select is((api.marcar_tarea(tests.u('tarea-riego'), true, tests.u('cid1')) ->> 'hecha')::boolean, true, 'Ana marca una tarea');
select is((api.marcar_tarea(tests.u('tarea-riego'), true, tests.u('cid1')) ->> 'hecha')::boolean, true, 'reenviar el mismo identificador no falla');
reset role;
select is((select count(*) from horario.turno_tarea_estado where tarea_id = tests.u('tarea-riego')), 1::bigint, 'y no duplica el apunte');
select tests.actuar('operario', 'a');
select is((select e ->> 'tareas_hechas' from jsonb_array_elements(api.mis_turnos(tests.hora(0, '00:00'), tests.hora(1, '00:00'))) e), '1', 'el progreso aparece en la lista de turnos');
select is((api.marcar_tarea(tests.u('tarea-riego'), false) ->> 'hecha')::boolean, false, 'Ana la desmarca (otro apunte, el último manda)');
select is((api.marcar_tarea(tests.u('tarea-riego'), true) ->> 'hecha')::boolean, true, 'y la vuelve a marcar');
select is(api.comentar_turno(tests.u('ana-lun'), 'La puerta del cuarto de riego está atascada') is not null, true, 'Ana comenta el turno');
select is(api.adjuntar_a_turno(tests.u('ana-lun'), 'puerta.jpg', 'image/jpeg', 1200, sha256('foto'::bytea),
  tests.id('tenant-a') || '/turnos/' || tests.u('ana-lun') || '/puerta.jpg') is not null, true, 'Ana adjunta una foto');
select throws_ok(format($$select api.adjuntar_a_turno(%L, 'x.jpg', 'image/jpeg', 10, sha256('x'::bytea), 'otra/ruta.jpg')$$, tests.u('ana-lun')), '22023', null,
  'el objeto debe ir bajo el prefijo del cliente');
select is(jsonb_array_length(api.detalle_turno(tests.u('ana-lun')) -> 'comentarios'), 1, 'el comentario se ve en el detalle');
select is(jsonb_array_length(api.detalle_turno(tests.u('ana-lun')) -> 'adjuntos'), 1, 'y el archivo');
select tests.actuar_operario2();
select throws_ok(format($$select api.detalle_turno(%L)$$, tests.u('ana-lun')), '42501', null, 'otro trabajador no abre el turno de Ana');
select throws_ok(format($$select api.marcar_tarea(%L, true)$$, tests.u('tarea-riego')), '42501', null, 'ni marca sus tareas');
select throws_ok(format($$select api.comentar_turno(%L, 'intruso')$$, tests.u('ana-lun')), '42501', null, 'ni comenta');
select is((select count(*) from horario.turno_comentario), 0::bigint, 'ni lee sus comentarios (RLS)');
select tests.actuar('supervisor', 'a');
select is(api.detalle_turno(tests.u('ana-lun')) ->> 'rol', 'gestor', 'el supervisor de la sede lo abre como gestor');
select is(api.comentar_turno(tests.u('ana-lun'), 'Avisa a mantenimiento') is not null, true, 'y comenta');
select is(jsonb_array_length(api.detalle_turno(tests.u('ana-lun')) -> 'comentarios'), 2, 'hay dos comentarios');
select throws_ok(format($$select api.marcar_tarea(%L, true)$$, tests.u('tarea-riego')), '42501', null, 'el supervisor no marca las tareas de otra persona');
select tests.actuar('dispatcher', 'a');
select is(api.detalle_turno(tests.u('ana-lun')) ->> 'rol', 'lectura', 'el dispatcher lo lee');
select throws_ok(format($$select api.comentar_turno(%L, 'no')$$, tests.u('ana-lun')), '42501', null, 'pero no comenta');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format($$select api.detalle_turno(%L)$$, tests.u('ana-lun')), '42501', null, 'el cliente B no abre turnos de A');
select is((select count(*) from api.proyectos), 0::bigint, 'B no ve los proyectos de A');
select is((select count(*) from api.plantillas_semana), 0::bigint, 'ni sus plantillas');
select is((select count(*) from api.rotaciones), 0::bigint, 'ni sus rotaciones');
select throws_ok(format($$select api.copiar_semana(%L, %L, %L)$$, tests.id('sede-a1'), (select lunes from fechas), (select lunes + 28 from fechas)), '42501', null, 'ni copia semanas de A');

-- ===========================================================================================
-- 5. Publicación parcial por días
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
insert into tests.k select 'cuad2', c.id::text from api.cuadrantes c where c.sede_id = tests.id('sede-a1') and c.desde = (select lunes + 7 from fechas);
select is(api.publicar_dias(tests.u('cuad2'), array[(select lunes + 7 from fechas)]) ->> 'numero', '1', 'A publica solo el lunes de la semana siguiente');
select is((select n_turnos from api.rejilla(tests.u('cuad2')) r, lateral (select (r -> 'version' ->> 'n_turnos')::int n_turnos) x), 2, 'la versión 1 solo lleva los dos turnos del lunes');
select is((api.rejilla(tests.u('cuad2')) ->> 'sin_publicar')::boolean, true, 'el resto sigue sin publicar');
select is(tests.hash_ok(tests.u('cuad2'), 1), true, 'el hash de la versión parcial se recalcula igual');
-- Cambiar el lunes en el borrador y publicar solo el martes: el lunes publicado no cambia.
insert into tests.k select 'ana-lun2', b.id::text from l4.celda_borrador b where b.cuadrante_id = tests.u('cuad2') and b.worker_ref = tests.wr('tr-a1') and b.inicio < tests.hora(8, '00:00');
select is(api.editar_turno(tests.u('ana-lun2'), tests.wr('tr-a1'), tests.hora(7, '09:00'), tests.hora(7, '15:00'), tests.u('p-jar'), 30, 'Cambiado'), true, 'A cambia el lunes en el borrador');
select is(api.publicar_dias(tests.u('cuad2'), array[(select lunes + 8 from fechas)]) ->> 'numero', '2', 'publica solo el martes');
reset role;
select is((select nota from l4.turno_asignado where turno_ref = tests.u('ana-lun2') and numero = 2), null, 'el lunes publicado conserva su nota anterior');
select is((select count(*) from l4.turno_asignado where cuadrante_id = tests.u('cuad2') and numero = 2), 4::bigint, 'la versión 2 lleva lunes (2) y martes (2)');
select is(tests.hash_ok(tests.u('cuad2'), 2), true, 'el hash de la versión 2 también');
select tests.actuar('admin_tenant', 'a');
select is((select e ->> 'estado' from jsonb_array_elements(api.rejilla(tests.u('cuad2')) -> 'celdas') e where e ->> 'id' = tests.v('ana-lun2')), 'modificado', 'el lunes figura como modificado');
select throws_ok(format($$select api.publicar_dias(%L, array[%L::date])$$, tests.u('cuad2'), (select lunes + 40 from fechas)), '22023', null, 'no se publican días ajenos al cuadrante');
select is(api.publicar_dias(tests.u('cuad2'), array[(select lunes + 7 from fechas)]) ->> 'numero', '3', 'publicar el lunes después publica el cambio');
reset role;
select is((select nota from l4.turno_asignado where turno_ref = tests.u('ana-lun2') and numero = 3), 'Cambiado', 'ahora sí lleva la nota');
select is((select count(*) from l4.cuadrante_version where cuadrante_id = tests.u('cuad2') and prev_hash = (select hash from l4.cuadrante_version v2 where v2.cuadrante_id = l4.cuadrante_version.cuadrante_id and v2.numero = l4.cuadrante_version.numero - 1)), 2::bigint,
  'las versiones 2 y 3 encadenan con la anterior');


-- ===========================================================================================
-- 6. Contrato de horas, contadores semanales y anuales, bolsa de horas
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
-- Semana pasada completa de Ana: cinco turnos de 7 h con 30 min de descanso, publicada.
select is(api.aplicar_plantilla_semana(tests.id('sede-a1'), (select lunes from pasada), tests.u('ps-a'), array[tests.wr('tr-a1')]) ->> 'creados', '5', 'se planifica la semana pasada de Ana');
insert into tests.k select 'cuadp', c.id::text from api.cuadrantes c where c.sede_id = tests.id('sede-a1') and c.desde = (select lunes from pasada);
select is(api.publicar(tests.u('cuadp')) ->> 'numero', '1', 'y se publica');
select is(api.fijar_contrato(tests.wr('tr-a1'), 35, null, false, '{0,1,2,3,4}', (select lunes - 60 from pasada), (select date_trunc('year', lunes)::date from pasada)) is not null, true, 'A fija el contrato de Ana: 35 h semanales');
select is(api.fijar_contrato(tests.wr('tr-a2'), 30, 1500, true, '{0,1,2,3,4}', (select lunes - 60 from pasada), (select date_trunc('year', lunes)::date from pasada)) is not null, true, 'y el de Raúl, anualizado con 1500 h');
select throws_ok(format($$select api.fijar_contrato(%L, 30, null, true)$$, tests.wr('tr-a4')), '23514', null, 'un contrato anualizado necesita horas anuales');
select throws_ok(format($$select api.fijar_contrato(%L, 99)$$, tests.wr('tr-a4')), '23514', null, 'con tope de horas semanales');
select throws_ok(format($$select api.fijar_contrato(%L, 30)$$, tests.wr('tr-b1')), '42501', null, 'el trabajador de otro cliente se rechaza');
select throws_ok($$select api.fijar_contrato(null, 30)$$, '42501', null, 'sin trabajador no hay contrato');
select is(api.fijar_contrato(tests.wr('tr-a1'), 35, null, false, '{0,1,2,3,4}', (select lunes - 30 from pasada), (select date_trunc('year', lunes)::date from pasada), 'confirmación') is not null, true, 'un contrato nuevo se añade como versión (no se edita el anterior)');
select is((select count(*) from api.contratos where worker_ref = tests.wr('tr-a1')), 2::bigint, 'hay dos versiones');
select is((api.contadores(tests.wr('tr-a1'), (select lunes from pasada)) -> 'semana' ->> 'objetivo_min')::int, 2100, 'el objetivo semanal es de 35 h');
select is((api.contadores(tests.wr('tr-a1'), (select lunes from pasada)) -> 'semana' ->> 'planificado_min')::int, 1950, 'lo planificado son 5 turnos de 6,5 h');
select is((api.contadores(tests.wr('tr-a1'), (select lunes from pasada)) -> 'semana' ->> 'desfase_plan_min')::int, -150, 'el desfase planificado es de -150 min');
select is((api.contadores(tests.wr('tr-a1'), (select lunes from pasada)) -> 'semana' ->> 'fichado_min')::int, 0, 'sin fichajes no hay horas fichadas');
select is((api.contadores(tests.wr('tr-a1'), (select lunes from pasada)) -> 'anual' ->> 'objetivo_min')::int, 35 * 52 * 60, 'el objetivo anual sin anualizar son 52 semanas');
select is((api.contadores(tests.wr('tr-a2'), (select lunes from pasada)) -> 'anual' ->> 'objetivo_min')::int, 1500 * 60, 'el anualizado usa sus horas anuales');
select is(jsonb_array_length(api.contadores(tests.wr('tr-a1'), (select lunes from pasada)) -> 'semanas'), 4, 'y trae las cuatro últimas semanas');

-- Fichajes de la semana pasada: lunes 07:00 a 14:00 y martes 07:00 a 14:30.
select tests.actuar('operario', 'a');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'entrada', tests.horap(0, '07:00'), tests.id('e1'), 1)) ->> 'estado', 'creado', 'Ana ficha la entrada del lunes');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'salida', tests.horap(0, '14:00'), tests.id('e2'), 2)) ->> 'estado', 'creado', 'y la salida');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'entrada', tests.horap(1, '07:00'), tests.id('e3'), 3)) ->> 'estado', 'creado', 'entrada del martes');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'salida', tests.horap(1, '14:30'), tests.id('e4'), 4)) ->> 'estado', 'creado', 'salida del martes');
select is((api.contadores(tests.wr('tr-a1'), (select lunes from pasada)) -> 'semana' ->> 'fichado_min')::int, 870, 'Ana ve 14 h 30 fichadas');
select is((api.contadores(tests.wr('tr-a1'), (select lunes from pasada)) -> 'semana' ->> 'desfase_fichado_min')::int, 870 - 2100, 'y el desfase');
select throws_ok(format($$select api.contadores(%L, current_date)$$, tests.wr('tr-a2')), '42501', null, 'Ana no consulta los contadores de otra persona');
select is((select count(*) from api.contratos), 2::bigint, 've sus dos versiones de contrato');
select is((select count(*) from api.contratos where worker_ref <> tests.wr('tr-a1')), 0::bigint, 'y ningún contrato ajeno');
select tests.actuar('dispatcher', 'a');
select throws_ok(format($$select api.contadores(%L, current_date)$$, tests.wr('tr-a1')), '42501', null, 'el dispatcher no consulta contadores');
select is((select count(*) from api.contratos), 0::bigint, 'ni lee contratos');
select tests.actuar('supervisor', 'a');
select is(jsonb_array_length(api.contadores_sede(tests.id('sede-a1'), (select lunes from pasada))), 4, 'el supervisor ve los contadores de la sede (4 personas activas)');
select throws_ok(format($$select api.fijar_contrato(%L, 30)$$, tests.wr('tr-a4')), '42501', null, 'pero no fija contratos');

select tests.actuar('admin_tenant', 'a');
select is(api.cerrar_semana_horas(tests.id('sede-a1'), (select lunes from pasada)) ->> 'apuntados', '1', 'cerrar la semana apunta el defecto de Ana (Raúl está anualizado)');
select is((select coalesce(sum(minutos), 0)::int from api.bolsa_apuntes where worker_ref = tests.wr('tr-a1')), -1230, 'la bolsa de Ana queda en -1230 min');
select is(api.cerrar_semana_horas(tests.id('sede-a1'), (select lunes from pasada)) ->> 'apuntados', '0', 'repetir el cierre no duplica');
select is(api.compensar_bolsa(tests.wr('tr-a1'), 'tiempo', 60) ->> 'motivo', 'saldo_insuficiente', 'no se compensa con saldo negativo');
select is(api.ajustar_bolsa(tests.wr('tr-a1'), 1500, 'Horas extra acordadas') ->> 'saldo_min', '270', 'un ajuste de +1500 deja 270');
select throws_ok(format($$select api.ajustar_bolsa(%L, 10, '')$$, tests.wr('tr-a1')), '22023', null, 'un ajuste necesita motivo');
select is(api.compensar_bolsa(tests.wr('tr-a1'), 'nomina', 100, 'Pago de horas') ->> 'saldo_min', '170', 'se compensa en nómina');
select is((select count(*) from api.bolsa_apuntes where worker_ref = tests.wr('tr-a1')), 3::bigint, 'tres apuntes en el libro de la bolsa');
select is(api.verificar_bolsa() ->> 'ok', 'true', 'la cadena de la bolsa se verifica');
reset role;
select throws_ok($$update horario.bolsa_apunte set minutos = 5$$, '42501', null, 'la bolsa es de solo inserción');
select throws_ok($$delete from horario.contrato_horas$$, '42501', null, 'los contratos son de solo inserción');
select is(horario.verificar_bolsa(tests.id('tenant-a')) ->> 'ok', 'true', 'y verificada desde dentro también');
select tests.actuar('operario', 'a');
select is((api.contadores(tests.wr('tr-a1'), (select lunes from pasada)) ->> 'bolsa_min')::int, 170, 'Ana ve su bolsa en Mis contadores');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.bolsa_apuntes), 0::bigint, 'B no ve la bolsa de A');
select throws_ok(format($$select api.contadores(%L, current_date)$$, tests.wr('tr-a1')), '42501', null, 'ni sus contadores');


-- ===========================================================================================
-- 7. Ausencias completas: tipos, medio día, horas, repetición, saldos, devengo y festivos
-- ===========================================================================================
select tests.actuar('operario', 'a');
select is(jsonb_array_length(api.tipos_ausencia_activos()), 15, 'el primer acceso parte del catálogo estándar de 15 tipos');
select is((select count(*) from api.tipos_ausencia where clase = 'indisponibilidad'), 1::bigint, 'uno es de indisponibilidad');
select is((select count(*) from api.tipos_ausencia where codigo ~* 'enferm|diagn|psic'), 0::bigint, 'ningún tipo nombra un diagnóstico');
insert into tests.k select 't-vac', id::text from api.tipos_ausencia where codigo = 'vacaciones';
insert into tests.k select 't-asu', id::text from api.tipos_ausencia where codigo = 'asuntos_propios';
insert into tests.k select 't-med', id::text from api.tipos_ausencia where codigo = 'consulta_medica';
insert into tests.k select 't-mat', id::text from api.tipos_ausencia where codigo = 'matrimonio';
insert into tests.k select 't-nod', id::text from api.tipos_ausencia where codigo = 'no_disponible';
insert into tests.k select 't-baja', id::text from api.tipos_ausencia where codigo = 'baja';
select throws_ok($$select api.guardar_tipo_ausencia(null, 'otro', 'Otro', 'vacaciones', 'solicitada')$$, '42501', null, 'un operario no edita el catálogo');

select tests.actuar('admin_tenant', 'a');
select is(api.guardar_tipo_ausencia(null, 'donacion_sangre', 'Donación de sangre', 'permiso_retribuido', 'solicitada', null, true, true, true, false, 'permiso_retribuido', '#B42318', 160::smallint) is not null,
  true, 'A crea un tipo propio');
select is((select count(*) from api.tipos_ausencia where codigo = 'donacion_sangre' and permite_horas), 1::bigint, 'el tipo propio permite horas');
select throws_ok($$select api.guardar_tipo_ausencia(null, 'donacion_sangre', 'Repetido', 'permiso_retribuido', 'solicitada')$$, '23505', null, 'el código no se repite');
select throws_ok($$select api.guardar_tipo_ausencia(null, 'mal', 'Mal', 'baja', 'solicitada')$$, '23514', null, 'una baja solo se registra');
select is(api.ajustar_saldo(tests.wr('tr-a1'), 'vacaciones', 22, 'Saldo inicial') ->> 'saldo', '22.00', 'A asigna 22 días de vacaciones a Ana');
select is(api.ajustar_saldo(tests.wr('tr-a1'), 'asuntos_propios', 2, 'Saldo inicial') ->> 'saldo', '2.00', 'y 2 de asuntos propios');
select throws_ok(format($$select api.ajustar_saldo(%L, 'vacaciones', 1, '')$$, tests.wr('tr-a1')), '22023', null, 'un ajuste necesita motivo');

-- Ana pide vacaciones tres días laborables.
select tests.actuar('operario', 'a');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-vac'), (select lunes + 28 from fechas), (select lunes + 30 from fechas)) ->> 'estado', 'solicitada', 'Ana pide tres días de vacaciones');
insert into tests.k select 'aus-vac', (api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-vac'), (select lunes + 31 from fechas), (select lunes + 32 from fechas)) ->> 'id');
select is((select dias from api.ausencias where id = tests.u('aus-vac')), 2.00::numeric, 'jueves y viernes son dos días');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-vac'), (select lunes + 29 from fechas), (select lunes + 29 from fechas)) ->> 'motivo', 'solapa_ausencia', 'otra ausencia que solapa se rechaza');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-vac'), (select lunes + 35 from fechas), (select lunes + 37 from fechas)) ->> 'estado', 'solicitada',
  'tres días con fin de semana pegado: lunes a miércoles');
select is((select dias from api.ausencias where desde = (select lunes + 35 from fechas) and worker_ref = tests.wr('tr-a1')), 3.00::numeric, 'son tres días');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-vac'), (select lunes + 40 from fechas), (select lunes + 41 from fechas)) ->> 'motivo', 'sin_dias_laborables',
  'sábado y domingo no son días laborables del contrato');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-vac'), current_date - 3, current_date - 3) ->> 'motivo', 'fecha_pasada_requiere_administrador', 'con fecha pasada solo registra el administrador');
select throws_ok(format($$select api.solicitar_ausencia_tipo(%L, %L, %L, %L)$$, tests.wr('tr-a1'), tests.u('t-baja'), (select lunes + 50 from fechas), (select lunes + 51 from fechas)),
  '42501', null, 'Ana no registra una baja: la registra el administrador');
select throws_ok(format($$select api.solicitar_ausencia_tipo(%L, %L, %L, %L)$$, tests.wr('tr-a2'), tests.u('t-vac'), (select lunes + 50 from fechas), (select lunes + 51 from fechas)),
  '42501', null, 'ni pide ausencias por otra persona');

-- Medio día y horas.
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-asu'), (select lunes + 42 from fechas), (select lunes + 42 from fechas), 'manana') ->> 'estado', 'solicitada', 'medio día por la mañana');
select is((select dias from api.ausencias where desde = (select lunes + 42 from fechas) and worker_ref = tests.wr('tr-a1')), 0.50::numeric, 'cuenta 0,5 días');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-asu'), (select lunes + 42 from fechas), (select lunes + 42 from fechas), 'tarde') ->> 'estado', 'solicitada', 'y el otro medio día por la tarde convive');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-asu'), (select lunes + 42 from fechas), (select lunes + 42 from fechas), 'manana') ->> 'motivo', 'solapa_ausencia', 'pero la mañana no se pide dos veces');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-mat'), (select lunes + 43 from fechas), (select lunes + 43 from fechas), 'manana') ->> 'motivo', 'tipo_sin_medio_dia', 'un tipo sin medio día lo rechaza');
select throws_ok(format($$select api.solicitar_ausencia_tipo(%L, %L, %L, %L, 'manana')$$, tests.wr('tr-a1'), tests.u('t-asu'), (select lunes + 44 from fechas), (select lunes + 45 from fechas)),
  '22023', null, 'el medio día es de un solo día');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-med'), (select lunes + 44 from fechas), (select lunes + 44 from fechas), 'horas', '09:00', '11:00') ->> 'estado', 'solicitada', 'ausencia por horas');
select is((select horas from api.ausencias_extra where tipo_codigo = 'consulta_medica' and worker_ref = tests.wr('tr-a1')), 2.00::numeric, 'dos horas');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-med'), (select lunes + 44 from fechas), (select lunes + 44 from fechas), 'horas', '10:00', '12:00') ->> 'motivo', 'solapa_ausencia', 'las horas que se cruzan se rechazan');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-med'), (select lunes + 44 from fechas), (select lunes + 44 from fechas), 'horas', '12:00', '13:00') ->> 'estado', 'solicitada', 'las horas contiguas, no');
select throws_ok(format($$select api.solicitar_ausencia_tipo(%L, %L, %L, %L, 'horas', '07:00', '20:00')$$, tests.wr('tr-a1'), tests.u('t-med'), (select lunes + 45 from fechas), (select lunes + 45 from fechas)),
  '22023', null, 'unas horas que superan la jornada se rechazan');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-vac'), (select lunes + 46 from fechas), (select lunes + 46 from fechas), 'horas', '09:00', '10:00') ->> 'motivo', 'tipo_sin_horas', 'el tipo sin horas lo dice');

-- Repetición: indisponibilidad todos los martes y jueves, seis veces.
select is(jsonb_array_length(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-nod'), (select lunes + 49 from fechas), (select lunes + 49 from fechas), 'dia_completo', null, null,
  '{"dias": [1, 3], "veces": 6}'::jsonb) -> 'ids'), 6, 'seis indisponibilidades en la serie semanal');
select is((select count(distinct repeticion_id) from api.ausencias_extra where tipo_codigo = 'no_disponible'), 1::bigint, 'comparten una serie');
select is((select string_agg(distinct to_char(a.desde, 'ID'), ',') from api.ausencias a where a.categoria = 'no_disponible' and a.worker_ref = tests.wr('tr-a1')), '2,4', 'caen en martes y jueves');
select throws_ok(format($$select api.solicitar_ausencia_tipo(%L, %L, %L, %L, 'dia_completo', null, null, '{"veces": 99}')$$, tests.wr('tr-a1'), tests.u('t-mat'), (select lunes + 70 from fechas), (select lunes + 70 from fechas)),
  '22023', null, 'una serie tiene tope de ocurrencias');
select is(jsonb_array_length(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-mat'), (select lunes + 70 from fechas), (select lunes + 70 from fechas), 'dia_completo', null, null,
  '{"dias": [0], "veces": 3}'::jsonb) -> 'ids'), 3, 'tres permisos en serie');
insert into tests.k select 'serie', repeticion_id::text from api.ausencias_extra where tipo_codigo = 'matrimonio' limit 1;

-- Decisiones.
select tests.actuar('supervisor', 'a');
select is(api.decidir_ausencia(tests.u('aus-vac'), 'aprobada') ->> 'saldo', '20.00', 'el supervisor aprueba y el saldo baja a 20');
select is((select saldo from jsonb_to_recordset(api.saldos(tests.wr('tr-a1'))) as x(bucket text, saldo numeric) where bucket = 'vacaciones'), 20.00::numeric, 'api.saldos lo refleja');
select is(jsonb_array_length(api.decidir_serie_ausencia(tests.u('serie'), 'aprobada')), 3, 'el supervisor aprueba la serie entera');
select is((select count(*) from api.ausencias a join api.ausencias_extra x on x.ausencia_id = a.id where x.repeticion_id = tests.u('serie') and a.estado = 'aprobada'), 3::bigint, 'las tres figuran como aprobadas');
select is((select count(*) from l4.ausencia_apunte where categoria = 'matrimonio'), 0::bigint, 'un permiso sin saldo no reserva nada en el libro');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.decidir_ausencia(%L, 'aprobada')$$, (select id from api.ausencias where desde = (select lunes + 35 from fechas) and worker_ref = tests.wr('tr-a1'))),
  '42501', null, 'Ana no aprueba su propia solicitud (solo supervisor o administrador)');

-- Festivos y días computables.
select tests.actuar('admin_tenant', 'a');
select is(api.cargar_festivos(2027, 'ES-AN') ->> 'cargados', '12', 'se cargan 12 festivos de 2027 para Andalucía');
select is(api.cargar_festivos(2027, 'ES-AN') ->> 'cargados', '0', 'repetir no duplica');
select is((select to_char(fecha, 'YYYY-MM-DD') from api.festivos where nombre = 'Viernes Santo' and fecha between '2027-01-01' and '2027-12-31'), '2027-03-26', 'el Viernes Santo de 2027 es el 26 de marzo');
select is((select to_char(fecha, 'YYYY-MM-DD') from api.festivos where nombre = 'Jueves Santo' and fecha between '2027-01-01' and '2027-12-31'), '2027-03-25', 'y el Jueves Santo el 25');
select is(api.guardar_festivo(null, null, (select lunes + 92 from fechas), 'Fiesta local de prueba', false) is not null, true, 'A añade un festivo local un miércoles');
select tests.actuar('operario', 'a');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a1'), tests.u('t-vac'), (select lunes + 91 from fechas), (select lunes + 95 from fechas)) ->> 'estado', 'solicitada', 'Ana pide la semana de ese festivo');
select is((select dias from api.ausencias where desde = (select lunes + 91 from fechas) and worker_ref = tests.wr('tr-a1')),
  5.00 - (select count(*) from api.festivos where fecha between (select lunes + 91 from fechas) and (select lunes + 95 from fechas)),
  'los festivos de la semana no consumen vacaciones');
select is((select count(*) from api.festivos where fecha between (select lunes + 91 from fechas) and (select lunes + 95 from fechas)) >= 1, true, 'y esa semana tiene al menos el festivo local');

-- Devengo, tope, arrastre y caducidad.
select tests.actuar('admin_tenant', 'a');
select is(api.guardar_plan_devengo(null, 'Vacaciones 22 días', 'vacaciones', null, 22, 'mensual', 40, 5, 3::smallint, '[{"desde_anios": 5, "dias_anuales": 24}]') is not null, true, 'A crea el plan de vacaciones');
select is(api.guardar_plan_devengo(null, 'Asuntos propios', 'asuntos_propios', null, 12, 'mensual', 2.5) is not null, true, 'y otro con tope bajo');
select is(api.devengar_periodo(date '2027-01-15') ->> 'apuntados', '10', 'el devengo de enero apunta a 5 personas por dos planes');
select is((select acreditado from jsonb_to_recordset(api.saldos(tests.wr('tr-a4'))) as x(bucket text, acreditado numeric) where bucket = 'vacaciones'), 1.83::numeric, 'una persona nueva acumula 22/12 días');
select is(api.devengar_periodo(date '2027-01-20') ->> 'apuntados', '0', 'repetir el mes no duplica');
select is(api.devengar_periodo(date '2027-02-10') ->> 'apuntados', '9', 'febrero devenga de nuevo (Ana ya llegó al tope de asuntos propios)');
select is((select saldo from jsonb_to_recordset(api.saldos(tests.wr('tr-a4'))) as x(bucket text, saldo numeric) where bucket = 'asuntos_propios'), 2.00::numeric, 'asuntos propios llega a 2 en dos meses');
select is(api.cerrar_anio_saldos(2027) ->> 'personas', '10', 'el cierre de año recorre 10 combinaciones persona y plan');
select is(api.cerrar_anio_saldos(2027) ->> 'personas', '0', 'cerrar dos veces no repite');
select is((select saldo from jsonb_to_recordset(api.saldos(tests.wr('tr-a1'))) as x(bucket text, saldo numeric) where bucket = 'vacaciones'), 5.00::numeric, 'Ana arrastra como máximo 5 días: el resto caduca');
select is((api.caducar_arrastres(date '2028-06-01') ->> 'caducados')::int > 0, true, 'pasado marzo caduca el arrastre');
select is((select saldo from jsonb_to_recordset(api.saldos(tests.wr('tr-a1'))) as x(bucket text, saldo numeric) where bucket = 'vacaciones'), 0.00::numeric, 'y el saldo de arrastre vuelve a 0');

-- Aislamiento y roles.
select tests.actuar('dispatcher', 'a');
select throws_ok(format($$select api.saldos(%L)$$, tests.wr('tr-a1')), '42501', null, 'el dispatcher no consulta saldos');
select throws_ok($$select api.tipos_ausencia_activos()$$, '42501', null, 'ni tipos de ausencia');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.tipos_ausencia), 0::bigint, 'B no ve los tipos de A');
select is((select count(*) from api.festivos), 0::bigint, 'ni sus festivos');
select is((select count(*) from api.planes_devengo), 0::bigint, 'ni sus planes');
select throws_ok(format($$select api.saldos(%L)$$, tests.wr('tr-a1')), '42501', null, 'ni sus saldos');
select is(api.sembrar_tipos_ausencia(), 15, 'B parte de su propio catálogo');
select is((select count(*) from api.tipos_ausencia), 15::bigint, 'y solo ve el suyo');


-- ===========================================================================================
-- 8. Turnos abiertos con reclamo, intercambios y necesidades de personal
-- ===========================================================================================
select tests.actuar_operario3();
select is(jsonb_array_length(api.turnos_abiertos()), 7, 'Eva ve los siete turnos abiertos publicados de su sede (cinco de una semana y dos de la parcial)');
select is((api.turnos_abiertos() -> 0 ->> 'descanso_ok')::boolean, true, 'y que reclamar el primero no incumple el descanso');
select is(api.turnos_abiertos() -> 0 ->> 'mi_reclamo', null, 'sin reclamos todavía');
insert into tests.k select 'ab-lun', (e ->> 'turno_ref') from jsonb_array_elements(api.turnos_abiertos()) e order by e ->> 'inicio' limit 1;
insert into tests.k select 'ab-mar', (e ->> 'turno_ref') from jsonb_array_elements(api.turnos_abiertos()) e order by e ->> 'inicio' offset 1 limit 1;
select is(api.reclamar_turno(tests.u('ab-lun')) ->> 'estado', 'reclamado', 'Eva reclama el turno abierto del lunes');
insert into tests.k select 'rec-eva', (api.turnos_abiertos() -> 0 ->> 'mi_reclamo_id');
select is(api.reclamar_turno(tests.u('ab-lun')) ->> 'motivo', 'ya_reclamado', 'no lo reclama dos veces');
select is(api.turnos_abiertos() -> 0 ->> 'mi_reclamo', 'pendiente', 'figura como pendiente');
select tests.actuar_operario2();
select is(api.reclamar_turno(tests.u('ab-lun')) ->> 'estado', 'reclamado', 'Raúl reclama el mismo turno');
select tests.actuar('operario', 'a');
select is(api.reclamar_turno(tests.u('ab-lun')) ->> 'motivo', 'descanso_insuficiente', 'Ana no puede reclamar uno que se solapa con su turno del lunes');
select is((api.reclamar_turno(tests.u('ab-lun')) -> 'comprobacion' -> 'infracciones' -> 0 ->> 'regla'), 'solapamiento', 'y se explica la regla');
select throws_ok(format($$select api.reclamar_turno(%L)$$, tests.u('ana-lun')), '42501', null, 'un turno con persona no es reclamable');
select throws_ok(format($$select api.reclamar_turno(%L)$$, tests.id('turno-inexistente')), '42501', null, 'ni uno que no existe');
select tests.actuar('admin_tenant', 'a');
select is(api.fijar_competencias(tests.wr('tr-a4'), array[tests.u('p-pis')]), true, 'A limita a Eva al puesto Piscina');
select tests.actuar_operario3();
select is(api.reclamar_turno(tests.u('ab-mar')) ->> 'motivo', 'sin_competencia', 'Eva no reclama un turno de Jardín');
select tests.actuar('admin_tenant', 'a');
select is(api.fijar_competencias(tests.wr('tr-a4'), '{}'), true, 'A quita la limitación');
select tests.actuar('supervisor', 'a');
select is(jsonb_array_length(api.reclamos_pendientes(tests.id('sede-a1'))), 2, 'el supervisor ve dos reclamos pendientes');
select tests.actuar('operario', 'a');
select throws_ok($$select api.reclamos_pendientes()$$, '42501', null, 'un operario no ve los reclamos');
select throws_ok(format($$select api.decidir_reclamo(%L, 'aprobado')$$, tests.u('rec-eva')), '42501', null, 'ni los decide');
select tests.actuar('supervisor', 'a');
insert into tests.k select 'rec-raul', (r ->> 'id') from jsonb_array_elements(api.reclamos_pendientes(tests.id('sede-a1'))) r where r ->> 'id' <> tests.v('rec-eva');
select is(api.decidir_reclamo(tests.u('rec-eva'), 'aprobado') ->> 'estado', 'aprobado', 'el supervisor aprueba el reclamo de Eva');
select is(api.decidir_reclamo(tests.u('rec-eva'), 'aprobado') ->> 'motivo', 'reclamo_cerrado', 'no se decide dos veces');
select is(api.decidir_reclamo(tests.u('rec-raul'), 'aprobado') ->> 'motivo', 'reclamo_cerrado', 'el de Raúl quedó cubierto');
reset role;
select is((select estado from horario.reclamo_estado where reclamo_id = tests.u('rec-raul')), 'cubierto', 'con estado cubierto');
select is((select worker_ref from l4.turnos_vigentes(tests.id('tenant-a')) where turno_ref = tests.u('ab-lun')), tests.wr('tr-a4'), 'el turno publicado ya es de Eva');
select is((select worker_ref from l4.celda_borrador where id = tests.u('ab-lun')), tests.wr('tr-a4'), 'y el borrador la sigue');
select is((select origen from l4.cuadrante_version where cuadrante_id = tests.u('cuad1') order by numero desc limit 1), 'oferta', 'la versión nueva es de origen oferta');
select is(tests.hash_ok(tests.u('cuad1'), 2), true, 'cuyo hash se recalcula igual');
select is((select count(*) from horario.turno_tarea where turno_ref = tests.u('ab-lun') and not retirada), 2::bigint, 'las tareas del turno abierto siguen con el turno');
select tests.actuar_operario3();
select is((select e ->> 'proyecto' from jsonb_array_elements(api.mis_turnos(tests.hora(0, '00:00'), tests.hora(1, '00:00'))) e), null, 'el turno de Eva no tiene proyecto (la plantilla B no lo traía)');
select is(jsonb_array_length(api.detalle_turno(tests.u('ab-lun')) -> 'tareas'), 2, 'pero Eva ya ve sus tareas');
select is(api.reclamar_turno(tests.u('ab-mar')) ->> 'estado', 'reclamado', 'Eva reclama el del martes');
select is(api.retirar_reclamo((select (api.turnos_abiertos() -> 0 ->> 'mi_reclamo_id')::uuid)) ->> 'estado', 'retirado', 'y lo retira');

-- Intercambios.
reset role;
insert into tests.k select 'ana-mar', t.turno_ref::text from l4.turnos_vigentes(tests.id('tenant-a')) t where t.worker_ref = tests.wr('tr-a1') and t.inicio > tests.hora(1, '00:00') and t.inicio < tests.hora(2, '00:00')
  and t.cuadrante_id = tests.u('cuad1');
select tests.actuar('operario', 'a');
select is(api.ofrecer_turno(tests.u('ana-mar'), 'cesion') ->> 'estado', 'ofrecida', 'Ana ofrece su turno del martes a quien lo quiera');
insert into tests.k select 'of1', (api.mis_intercambios() -> 0 ->> 'id');
select is(api.mis_intercambios() -> 0 ->> 'rol', 'mia', 'la ve como suya');
select tests.actuar_operario3();
select is(api.mis_intercambios() -> 0 ->> 'rol', 'para_mi', 'Eva la ve como una oferta para ella');
select matches(api.mis_intercambios() -> 0 ->> 'ofrece', '^Compañero/a ', 'sin permiso del cliente, no ve el nombre de la compañera');
select is(api.aceptar_oferta(tests.u('of1')) ->> 'estado', 'aceptada', 'Eva acepta');
select tests.actuar('admin_tenant', 'a');
select is(api.fijar_ajuste(8, true, true), true, 'A deja que los compañeros vean los nombres');
select tests.actuar('supervisor', 'a');
select is(api.mis_intercambios() -> 0 ->> 'rol', 'gestion', 'el supervisor ve la oferta aceptada por aprobar');
select is(api.mis_intercambios() -> 0 ->> 'acepta', 'Eva Prueba', 'con los nombres');
select is(api.decidir_oferta(tests.u('of1'), 'aprobada') ->> 'estado', 'aprobada', 'el supervisor la aprueba');
reset role;
select is((select worker_ref from l4.turnos_vigentes(tests.id('tenant-a')) where turno_ref = tests.u('ana-mar')), tests.wr('tr-a4'), 'el martes de Ana es ahora de Eva');
select is(tests.hash_ok(tests.u('cuad1'), 3), true, 'la versión 3 verifica');
-- Permuta entre Eva y Raúl.
reset role;
insert into tests.k select 'raul-dom', t.turno_ref::text from l4.turnos_vigentes(tests.id('tenant-a')) t where t.worker_ref = tests.wr('tr-a2') and t.cuadrante_id = tests.u('cuad1');
select tests.actuar_operario3();
select is(jsonb_array_length(api.turnos_para_intercambio(tests.u('ab-lun'))) >= 1, true, 'Eva puede buscar turnos de compañeros para permutar');
select is(api.ofrecer_turno(tests.u('ab-lun'), 'intercambio', tests.wr('tr-a2'), tests.u('raul-dom')) ->> 'estado', 'ofrecida', 'Eva propone una permuta con Raúl');
select tests.actuar_operario2();
insert into tests.k select 'of2', e ->> 'id' from jsonb_array_elements(api.mis_intercambios()) e where e ->> 'tipo' = 'intercambio';
select is(api.aceptar_oferta(tests.u('of2')) ->> 'estado', 'aceptada', 'Raúl acepta la permuta');
select throws_ok(format($$select api.decidir_oferta(%L, 'aprobada')$$, tests.u('of2')), '42501', null, 'Raúl no la aprueba (no es gestor)');
select tests.actuar('admin_tenant', 'a');
select is(api.decidir_oferta(tests.u('of2'), 'aprobada') ->> 'estado', 'aprobada', 'el administrador aprueba la permuta');
reset role;
select is((select worker_ref from l4.turnos_vigentes(tests.id('tenant-a')) where turno_ref = tests.u('ab-lun')), tests.wr('tr-a2'), 'ahora el lunes es de Raúl');
select is((select worker_ref from l4.turnos_vigentes(tests.id('tenant-a')) where turno_ref = tests.u('raul-dom')), tests.wr('tr-a4'), 'y el domingo de Eva');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format($$select api.decidir_oferta(%L, 'aprobada')$$, tests.u('of2')), '42501', null, 'B no decide ofertas de A');
select is(jsonb_array_length(api.mis_intercambios()), 0, 'ni las ve');

-- Necesidades por franja.
select tests.actuar('supervisor', 'a');
select is(api.guardar_necesidad(null, tests.id('sede-a1'), 0::smallint, null, '07:00', '14:00', tests.u('p-jar'), 2) is not null, true, 'el supervisor define: 2 personas de Jardín los lunes de 7 a 14');
select is((select count(*) from api.necesidades where sede_id = tests.id('sede-a1')), 1::bigint, 'queda una necesidad');
select throws_ok(format($$select api.guardar_necesidad(null, %L, 0::smallint, current_date, '07:00', '14:00', null, 1)$$, tests.id('sede-a1')), '23514', null, 'una necesidad es recurrente o de fecha, no las dos');
select throws_ok(format($$select api.guardar_necesidad(null, %L, 0::smallint, null, '14:00', '07:00', null, 1)$$, tests.id('sede-a1')), '23514', null, 'la franja acaba después de empezar');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.guardar_necesidad(null, %L, 0::smallint, null, '07:00', '14:00', null, 1)$$, tests.id('sede-a1')), '42501', null, 'un operario no define necesidades');
select is((select count(*) from api.necesidades), 1::bigint, 'pero las lee');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.necesidades), 0::bigint, 'B no ve las de A');


-- ===========================================================================================
-- 9. Informe del periodo, comprobaciones, cierre para nómina y bloqueo
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(jsonb_array_length(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'personas'), 4, 'el informe de la semana pasada trae cuatro personas');
select is((select (p -> 'totales' ->> 'fichado_min')::int from jsonb_array_elements(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'personas') p
            where p ->> 'worker_ref' = tests.wr('tr-a1')::text), 870, 'Ana: 870 minutos fichados');
select is((select (p -> 'totales' ->> 'planificado_min')::int from jsonb_array_elements(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'personas') p
            where p ->> 'worker_ref' = tests.wr('tr-a1')::text), 1950, 'y 1950 planificados');
select is((select (p -> 'totales' ->> 'objetivo_min')::int from jsonb_array_elements(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'personas') p
            where p ->> 'worker_ref' = tests.wr('tr-a1')::text), 2100, 'frente a 2100 de objetivo');
select is((select (p -> 'totales' ->> 'desfase_min')::int from jsonb_array_elements(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'personas') p
            where p ->> 'worker_ref' = tests.wr('tr-a1')::text), -1230, 'desfase de -1230 min');
select is((select (p -> 'bolsa' ->> 'movimientos_periodo_min')::int from jsonb_array_elements(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'personas') p
            where p ->> 'worker_ref' = tests.wr('tr-a1')::text), -1230, 'los movimientos de la bolsa del periodo suman el defecto de la semana');
select is((select (p -> 'bolsa' ->> 'saldo_actual_min')::int from jsonb_array_elements(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'personas') p
            where p ->> 'worker_ref' = tests.wr('tr-a1')::text), 170, 'y el saldo actual de la bolsa se muestra aparte');
select is(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) ->> 'estado', 'abierto', 'el periodo está abierto');
select is((api.comprobar_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) ->> 'ok')::boolean, true, 'sin bloqueos para cerrarlo');
select is((select count(*) from jsonb_array_elements(api.comprobar_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'avisos') a
            where a ->> 'codigo' = 'sin_contrato_de_horas'), 1::bigint, 'pero avisa de quien no tiene contrato de horas');
select is((api.comprobar_periodo(tests.id('sede-a1'), (select lunes + 28 from fechas), (select lunes + 34 from fechas)) ->> 'ok')::boolean, false, 'una semana con solicitudes sin decidir sí tiene bloqueos');
select is(api.comprobar_periodo(tests.id('sede-a1'), (select lunes + 28 from fechas), (select lunes + 34 from fechas)) -> 'bloqueantes' -> 0 ->> 'codigo', 'ausencias_pendientes', 'son las ausencias pendientes');
select is(api.cerrar_periodo(tests.id('sede-a1'), (select lunes + 28 from fechas), (select lunes + 34 from fechas)) ->> 'motivo', 'comprobaciones', 'no se cierra con bloqueos');
select tests.actuar('supervisor', 'a');
select throws_ok(format($$select api.cerrar_periodo(%L, %L, %L)$$, tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)), '42501', null, 'el supervisor no cierra periodos');
select tests.actuar('admin_tenant', 'a');
select is(api.cerrar_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) ->> 'estado', 'cerrado', 'el administrador cierra la semana pasada');
insert into tests.k select 'hash-cierre', (api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'cierre' ->> 'hash');
select is(length(tests.v('hash-cierre')), 64, 'el cierre guarda una huella SHA-256');
select is(api.cerrar_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) ->> 'motivo', 'ya_cerrado', 'no se cierra dos veces');
select is(api.cerrar_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 13 from pasada)) ->> 'motivo', 'solapa_periodo_cerrado', 'ni uno que se solapa con otro cerrado');
select is((api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) ->> 'cambios_tras_cierre')::boolean, false, 'el registro no ha cambiado desde el cierre');
select is((select estado from api.periodos where desde = (select lunes from pasada)), 'cerrado', 'api.periodos lo lista como cerrado');
-- Bloqueo: dentro del periodo cerrado no se tocan turnos ni ausencias.
select throws_ok(format($$select api.poner_turno(%L, %L, %L, %L)$$, tests.u('cuadp'), tests.wr('tr-a1'), tests.horap(5, '08:00'), tests.horap(5, '12:00')), '42501', null, 'no se añaden turnos');
select is((select count(*) from l4.celda_borrador where cuadrante_id = tests.u('cuadp')), 5::bigint, 'el borrador del periodo no cambió');
select throws_ok(format($$select api.quitar_turno(%L)$$, (select id from l4.celda_borrador where cuadrante_id = tests.u('cuadp') limit 1)), '42501', null, 'ni se quitan');
select throws_ok(format($$select api.editar_turno(%L, %L, %L, %L)$$, (select id from l4.celda_borrador where cuadrante_id = tests.u('cuadp') limit 1), tests.wr('tr-a1'),
  tests.horap(3, '08:00'), tests.horap(3, '12:00')), '42501', null, 'ni se editan');
select throws_ok(format($$select api.publicar(%L)$$, tests.u('cuadp')), '42501', null, 'ni se publica');
select is(api.solicitar_ausencia_tipo(tests.wr('tr-a2'), tests.u('t-vac'), (select lunes + 2 from pasada), (select lunes + 2 from pasada)) ->> 'motivo', 'periodo_cerrado', 'ni se registran ausencias en esas fechas');
select is(api.copiar_semana(tests.id('sede-a1'), (select lunes + 7 from fechas), (select lunes from pasada)) ->> 'creados', '0', 'ni se copia semana sobre el periodo cerrado (todo se omite)');
-- Los cambios posteriores del registro se detectan sin tocar lo congelado.
select tests.actuar('operario', 'a');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'entrada', tests.horap(2, '07:00'), tests.id('e5'), 5)) ->> 'estado', 'creado', 'Ana registra una entrada tardía del miércoles de esa semana');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'salida', tests.horap(2, '13:00'), tests.id('e6'), 6)) ->> 'estado', 'creado', 'y su salida');
select tests.actuar('admin_tenant', 'a');
select is((api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) ->> 'cambios_tras_cierre')::boolean, true, 'el informe avisa de que el registro cambió tras el cierre');
select is(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'cierre' ->> 'hash', tests.v('hash-cierre'), 'pero la huella cerrada no cambia');
select is((select (p -> 'totales' ->> 'fichado_min')::int from jsonb_array_elements(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'personas') p
            where p ->> 'worker_ref' = tests.wr('tr-a1')::text), 870, 'y el contenido congelado sigue diciendo 870 min');
select throws_ok(format($$select api.reabrir_periodo(%L, '')$$, (select id from api.periodos where desde = (select lunes from pasada))), '22023', null, 'reabrir exige motivo');
select is(api.reabrir_periodo((select id from api.periodos where desde = (select lunes from pasada)), 'Corrección acordada con la gestoría') ->> 'estado', 'reabierto', 'el administrador lo reabre con motivo');
select is((select estado from api.periodos where desde = (select lunes from pasada)), 'reabierto', 'queda reabierto');
select is(api.poner_turno(tests.u('cuadp'), tests.wr('tr-a1'), tests.horap(5, '08:00'), tests.horap(5, '12:00')) is not null, true, 'ya se puede planificar otra vez');
select is((api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'personas' -> 0 -> 'totales' ->> 'fichado_min')::int >= 0, true, 'y el informe vuelve a calcularse en vivo');
select is(api.cerrar_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada), true) ->> 'estado', 'cerrado', 'se vuelve a cerrar (con forzado ya innecesario)');
select isnt(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'cierre' ->> 'hash', tests.v('hash-cierre'), 'con una huella distinta');
select is((select count(*) from api.periodos where desde = (select lunes from pasada)), 1::bigint, 'sigue siendo un solo periodo con su historia');
select is((select count(*) from api.periodos), 1::bigint, 'y el intento con bloqueos no creó otro periodo');
select tests.actuar('admin_tenant', 'a');
select is(api.cerrar_periodo(tests.id('sede-a1'), (select lunes + 28 from fechas), (select lunes + 34 from fechas), true) ->> 'estado', 'cerrado', 'con forzado se cierra una semana con pendientes');
select is((api.informe_periodo(tests.id('sede-a1'), (select lunes + 28 from fechas), (select lunes + 34 from fechas)) -> 'cierre' ->> 'forzado')::boolean, true, 'y queda marcado como forzado');
reset role;
select throws_ok($$update horario.periodo_cierre set motivo = 'x'$$, '42501', null, 'los cierres son de solo inserción');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.periodos), 0::bigint, 'B no ve los periodos de A');
select throws_ok(format($$select api.informe_periodo(%L, %L, %L)$$, tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)), '42501', null, 'ni su informe');
select throws_ok(format($$select api.cerrar_periodo(%L, %L, %L)$$, tests.id('sede-a1'), (select lunes + 100 from fechas), (select lunes + 106 from fechas)), '42501', null, 'ni cierra periodos de A');

-- ===========================================================================================
-- 10. Propuesta de cuadrante: se guarda, se acepta sobre el borrador y nunca se publica
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.aplicar_plantilla_semana(tests.id('sede-a1'), (select lunes + 56 from fechas), tests.u('ps-b'), '{}') ->> 'creados', '5', 'A prepara una semana con cinco turnos abiertos');
insert into tests.k select 'cuad3', c.id::text from api.cuadrantes c where c.sede_id = tests.id('sede-a1') and c.desde = (select lunes + 56 from fechas);
select is(jsonb_array_length(api.datos_solver(tests.u('cuad3')) -> 'celdas'), 5, 'los datos del cálculo traen las cinco celdas');
select is(jsonb_array_length(api.datos_solver(tests.u('cuad3')) -> 'trabajadores'), 4, 'los cuatro trabajadores de la sede');
select is(api.datos_solver(tests.u('cuad3')) -> 'politica' ->> 'descanso_min_entre_jornadas_h' is not null, true, 'y la política de descanso vigente');
select is(jsonb_array_length(api.datos_solver(tests.u('cuad3')) -> 'necesidades'), 1, 'y las necesidades de la sede');
select is(jsonb_array_length(api.datos_solver(tests.u('cuad3')) -> 'ausencias'), 2, 'y las dos indisponibilidades de Ana de esa semana');
insert into tests.k select 'celda1', id::text from l4.celda_borrador where cuadrante_id = tests.u('cuad3') order by inicio limit 1;
insert into tests.k select 'celda2', id::text from l4.celda_borrador where cuadrante_id = tests.u('cuad3') order by inicio offset 1 limit 1;
select is(api.guardar_propuesta(tests.u('cuad3'), jsonb_build_object('asignaciones', jsonb_build_array(
    jsonb_build_object('celda_id', tests.u('celda1'), 'worker_ref', tests.wr('tr-a4')), jsonb_build_object('celda_id', tests.u('celda2'), 'worker_ref', tests.wr('tr-a5'))),
  'nuevas', jsonb_build_array(jsonb_build_object('worker_ref', tests.wr('tr-a2'), 'inicio', tests.hora(58, '07:00'), 'fin', tests.hora(58, '14:00'), 'puesto_id', tests.u('p-jar'), 'descanso_min', 30))),
  '{"duras": 0, "blandas": -12}') is not null, true, 'A guarda una propuesta con dos asignaciones y un turno nuevo');
insert into tests.k select 'prop', id::text from api.propuestas where estado = 'pendiente' limit 1;
select is((select count(*) from api.propuestas where estado = 'pendiente'), 1::bigint, 'queda pendiente');
select is((select count(*) from l4.celda_borrador where cuadrante_id = tests.u('cuad3') and worker_ref is null), 5::bigint, 'guardar la propuesta no toca el borrador');
-- Mientras tanto otra persona asigna uno de los turnos a mano: la propuesta no lo pisa.
select is(api.editar_turno(tests.u('celda2'), tests.wr('tr-a2'), (select inicio from l4.celda_borrador where id = tests.u('celda2')), (select fin from l4.celda_borrador where id = tests.u('celda2')), tests.u('p-jar'), 30, null),
  true, 'mientras tanto se asigna a mano el segundo turno');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.aceptar_propuesta(%L)$$, tests.u('prop')), '42501', null, 'un operario no acepta propuestas');
select is((select count(*) from api.propuestas), 0::bigint, 'ni las lee');
select tests.actuar('admin_tenant', 'a');
select is(api.aceptar_propuesta(tests.u('prop')) ->> 'asignadas', '1', 'al aceptar se asigna el turno que seguía libre');
select is(api.aceptar_propuesta(tests.u('prop')) ->> 'motivo', 'propuesta_decidida', 'una propuesta decidida no se acepta otra vez');
reset role;
select is((select worker_ref from l4.celda_borrador where id = tests.u('celda1')), tests.wr('tr-a4'), 'el primer turno quedó asignado en el borrador');
select is((select worker_ref from l4.celda_borrador where id = tests.u('celda2')), tests.wr('tr-a2'), 'y el que se asignó a mano no se pisó');
select is((select count(*) from l4.celda_borrador where cuadrante_id = tests.u('cuad3')), 6::bigint, 'se creó el turno nuevo de la propuesta');
select is((select count(*) from l4.cuadrante_version where cuadrante_id = tests.u('cuad3')), 0::bigint, 'aceptar NO publica: no hay versión publicada');
select is((select count(*) from l4.turno_asignado where cuadrante_id = tests.u('cuad3')), 0::bigint, 'ni turnos publicados');
select is((select (puntuacion ->> 'blandas')::int from horario.propuesta where id = tests.u('prop')), -12, 'la puntuación queda guardada');
select tests.actuar('admin_tenant', 'a');
select is(api.guardar_propuesta(tests.u('cuad3'), '{"asignaciones": [], "nuevas": []}') is not null, true, 'otra propuesta');
insert into tests.k select 'prop2', id::text from api.propuestas where estado = 'pendiente' limit 1;
select is(api.descartar_propuesta(tests.u('prop2')), true, 'A la descarta');
select is((select estado from api.propuestas where id = tests.u('prop2')), 'descartada', 'queda descartada');
select is(api.aceptar_propuesta(tests.u('prop2')) ->> 'motivo', 'propuesta_decidida', 'una descartada no se acepta');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format($$select api.aceptar_propuesta(%L)$$, tests.u('prop')), '42501', null, 'B no acepta propuestas de A');
select throws_ok(format($$select api.datos_solver(%L)$$, tests.u('cuad3')), '42501', null, 'ni lee sus datos');
select is((select count(*) from api.propuestas), 0::bigint, 'ni las ve');

-- ===========================================================================================
-- 11. Puertas de módulo y roles
-- ===========================================================================================
reset role;
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-a') and modulo in ('cuadrantes', 'ausencias', 'ofertas_turno');
select tests.actuar('admin_tenant', 'a');
select throws_ok(format($$select api.copiar_semana(%L, %L, %L)$$, tests.id('sede-a1'), (select lunes from fechas), (select lunes + 70 from fechas)), '42501', 'Módulo no contratado: cuadrantes', 'sin cuadrantes no se copia semana');
select throws_ok(format($$select api.aplicar_plantilla_semana(%L, %L, %L)$$, tests.id('sede-a1'), (select lunes + 63 from fechas), tests.u('ps-a')), '42501', 'Módulo no contratado: cuadrantes', 'ni se aplican plantillas');
select throws_ok(format($$select api.generar_rotacion(%L, %L, 1)$$, tests.u('rot'), (select lunes + 63 from fechas)), '42501', 'Módulo no contratado: cuadrantes', 'ni rotaciones');
select throws_ok(format($$select api.publicar_dias(%L, array[%L::date])$$, tests.u('cuad2'), (select lunes + 9 from fechas)), '42501', 'Módulo no contratado: cuadrantes', 'ni publicación parcial');
select throws_ok(format($$select api.fijar_contrato(%L, 30)$$, tests.wr('tr-a4')), '42501', 'Módulo no contratado: cuadrantes', 'ni contratos de horas');
select throws_ok(format($$select api.cerrar_periodo(%L, %L, %L)$$, tests.id('sede-a1'), (select lunes + 100 from fechas), (select lunes + 106 from fechas)), '42501', 'Módulo no contratado: cuadrantes', 'ni cierres');
select throws_ok(format($$select api.guardar_proyecto(null, 'Otro')$$), '42501', 'Módulo no contratado: cuadrantes', 'ni proyectos');
select throws_ok(format($$select api.solicitar_ausencia_tipo(%L, %L, %L, %L)$$, tests.wr('tr-a1'), tests.u('t-vac'), (select lunes + 120 from fechas), (select lunes + 121 from fechas)), '42501', 'Módulo no contratado: ausencias', 'sin ausencias no se piden por tipo');
select throws_ok($$select api.devengar_periodo(date '2027-05-01')$$, '42501', 'Módulo no contratado: ausencias', 'ni se devenga');
select throws_ok(format($$select api.reclamar_turno(%L)$$, tests.u('ab-mar')), '42501', 'Módulo no contratado: ofertas_turno', 'sin ofertas de turno no se reclaman turnos');
select is(jsonb_array_length(api.informe_periodo(tests.id('sede-a1'), (select lunes from pasada), (select lunes + 6 from pasada)) -> 'personas'), 4, 'pero lo guardado se sigue leyendo (informe)');
select is(api.detalle_turno(tests.u('ana-lun')) ->> 'rol', 'gestor', 'y el detalle del turno');
select is((select count(*) from api.celda_tareas) > 0, true, 'y las tareas del borrador');
select tests.actuar('operario', 'a');
select is(api.marcar_tarea(tests.u('tarea-riego'), false) ->> 'hecha', 'false', 'el trabajador sigue marcando sus tareas sin el módulo (el turno ya está publicado)');
select is((api.contadores(tests.wr('tr-a1'), current_date) ->> 'bolsa_min')::int, 170, 'y viendo sus contadores');
reset role;
update core.modulo_tenant set activo = true where tenant_id = tests.id('tenant-a') and modulo in ('cuadrantes', 'ausencias', 'ofertas_turno');
select tests.anonimo();
select throws_ok($$select api.contadores(null)$$, '42501', null, 'una petición anónima no ejecuta funciones de api');
select throws_ok($$select * from api.contratos$$, '42501', null, 'ni lee sus vistas');

select * from finish();
rollback;
