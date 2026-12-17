-- Planificación semanal, equipos, puestos, turno sin asignar, fichaje ligado al turno y la
-- superficie del esquema api (20261217000100). Cubre RLS y aislamiento entre dos clientes con
-- los cuatro roles, la puerta del módulo cuadrantes, el hash de la versión con puesto, descanso y
-- nota, el nombre cifrado y la lista exacta de lo que la API ejecuta. Todo es sintético.
begin;
select no_plan();
\ir fixtures/planificacion.sql
create temp table fechas as select date_trunc('week', now())::date + 7 as lunes;
create temp table hoy as select date_trunc('week', now())::date as lunes;
grant select on fechas, hoy to public;
create function tests.hora(p_dia int, p_h text) returns timestamptz language sql stable as $$
  select ((select lunes from fechas) + p_dia + p_h::time) at time zone 'Europe/Madrid' $$;

-- ===========================================================================================
-- 1. Estructura: tenant_id, RLS, solo lectura y superficie de la API
-- ===========================================================================================
select is((select string_agg(c.relname, ',' order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'plan' and c.relkind = 'r'),
  'equipo,equipo_miembro,fichaje_turno,puesto', 'plan tiene sus cuatro tablas');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'plan' and c.relkind = 'r'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de plan lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'plan' and c.relkind = 'r' and not c.relrowsecurity), 0::bigint, 'toda tabla de plan tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'plan' and c.relkind = 'r'
              and not exists (select 1 from pg_policy p where p.polrelid = c.oid)), 0::bigint, 'toda tabla de plan tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'plan' and p.polcmd <> 'r'), 0::bigint, 'las políticas de plan son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r,
                  unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'plan' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint,
  'nadie de la API escribe en las tablas de plan');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'service_role']) r
            where n.nspname in ('plan', 'api') and c.relkind in ('r', 'v') and has_table_privilege(r, c.oid, 'select')), 0::bigint,
  'anon y service_role no leen nada de plan ni de api');
-- Otras líneas añaden funciones a api (conocimiento, cobro): aquí se exige que las de planificación estén
-- todas, y el resto de pruebas (anon, search_path, JWT) valen para cualquier función de api.
select is((select array_agg(p.proname order by p.proname) @> array['asegurar_cuadrante', 'borrar_equipo', 'borrar_zona',
              'crear_equipo', 'crear_puesto', 'crear_sede', 'crear_trabajador', 'crear_zona', 'decidir_ausencia', 'editar_equipo',
              'editar_puesto', 'editar_sede', 'editar_trabajador', 'editar_turno', 'mi_jornada', 'mi_perfil', 'mi_politica',
              'mis_turnos', 'poner_turno', 'publicar', 'quitar_turno', 'registrar_fichaje', 'rejilla', 'renombrar_zona',
              'saldo_ausencia', 'solicitar_ausencia', 'verificar_mi_cadena']::name[]
            from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and has_function_privilege('authenticated', p.oid, 'execute')),
  true, 'la API ejecuta todas las funciones de api de planificación');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))),
  0::bigint, 'anon y public no ejecutan ninguna función de api');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'api' and c.relkind = 'v' and coalesce(c.reloptions @> array['security_invoker=true'], false) is not true),
  0::bigint, 'toda vista de api es security_invoker');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'plan') and p.prosecdef and not exists (
              select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint,
  'toda función SECURITY DEFINER de api y plan fija su search_path');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.prosrc ~* 'jwt\(\)|request\.jwt'), 0::bigint, 'ninguna función de api lee el JWT directamente');

-- ===========================================================================================
-- 2. Alta de datos por el administrador del cliente A
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.crear_puesto('Recepción', '#2455b8', 30) is not null, true, 'A crea el puesto Recepción');
insert into tests.k values ('p-rec', (select id::text from api.puestos where nombre = 'Recepción'));
select is(api.crear_puesto('Limpieza', '#0B7A6F', 20) is not null, true, 'A crea el puesto Limpieza');
insert into tests.k values ('p-lim', (select id::text from api.puestos where nombre = 'Limpieza'));
select throws_ok($$select api.crear_puesto('Recepción', '#2455b8', 30)$$, '23505', null, 'un nombre de puesto no se repite en el cliente');
select throws_ok($$select api.crear_puesto('Mal color', 'rojo', 0)$$, '23514', null, 'el color del puesto es hexadecimal');
select throws_ok($$select api.crear_puesto('Descanso largo', '#000000', 999)$$, '23514', null, 'el descanso del puesto tiene tope');

select is((api.crear_trabajador('Marta Prueba', tests.id('sede-a1'))) ->> 'id' is not null, true, 'A crea un trabajador con nombre');
insert into tests.k values ('tr-nuevo', (select id::text from api.trabajadores where nombre = 'Marta Prueba'));
select is((select nombre from api.trabajadores where id = tests.u('tr-nuevo')), 'Marta Prueba', 'el administrador lee el nombre descifrado');
select is(api.editar_trabajador(tests.id('tr-a1'), 'Ana Prueba', tests.id('sede-a1'), 'activo'), true, 'A pone nombre a un trabajador existente');
select is(api.editar_trabajador(tests.id('tr-a2'), 'Raúl Prueba', tests.id('sede-a1'), 'activo'), true, 'A pone nombre al segundo operario');
select throws_ok($$select api.editar_trabajador(tests.id('tr-a1'), 'X', tests.id('sede-a1'), 'temporal')$$, '22023', null,
  'un trabajador no pasa a temporal por esta vía');
select throws_ok($$select api.crear_trabajador('Intrusa', tests.id('sede-b1'))$$, '42501', null, 'A no crea trabajadores en una sede de B');

select is(api.crear_zona(tests.id('sede-a1'), 'Planta 1') is not null, true, 'A crea una zona');
select is(api.crear_sede('Sede A3', 'Europe/Madrid', 'Calle Falsa 1', 40.4168, -3.7038, 200, 'avisar') is not null, true,
  'A crea una sede con geocerca');
select throws_ok($$select api.crear_sede('Mala zona', 'No/Existe')$$, '22023', null, 'la zona horaria debe existir');
select throws_ok($$select api.crear_sede('Sin coordenadas', 'Europe/Madrid', null, null, null, 100, 'exigir')$$, '23514', null,
  'la geocerca exigida necesita coordenadas');

select is(api.crear_equipo(tests.id('sede-a1'), 'Mañanas', false, array[tests.id('tr-a1'), tests.id('tr-a2')]) is not null, true,
  'A crea un equipo con dos miembros');
insert into tests.k values ('eq-man', (select id::text from api.equipos where nombre = 'Mañanas'));
select is((select count(*) from api.equipo_miembros where equipo_id = tests.u('eq-man')), 2::bigint, 'el equipo tiene dos miembros');
select throws_ok(format($$select api.crear_equipo(%L, 'Mixto', false, array[%L::uuid])$$, tests.id('sede-a1'), tests.id('tr-a3')),
  '42501', null, 'un equipo no admite a alguien de otra sede');
select is(api.editar_equipo(tests.u('eq-man'), 'Mañanas', true, array[tests.id('tr-a1')]), true, 'A edita el equipo: rotación y un miembro');
select is((select count(*) from api.equipo_miembros where equipo_id = tests.u('eq-man')), 1::bigint, 'el equipo quedó con un miembro');

-- ===========================================================================================
-- 3. Rejilla: borrador, turno sin asignar, estado y avisos
-- ===========================================================================================
insert into tests.k select 'cuad', api.asegurar_cuadrante(tests.id('sede-a1'), (select lunes from fechas), (select lunes + 6 from fechas))::text;
select is(api.asegurar_cuadrante(tests.id('sede-a1'), (select lunes from fechas), (select lunes + 6 from fechas)), tests.u('cuad'),
  'abrir la misma semana otra vez devuelve el mismo cuadrante');
select throws_ok(format($$select api.asegurar_cuadrante(%L, current_date, current_date + 6)$$, tests.id('sede-b1')), '42501', null,
  'A no abre un cuadrante en una sede de B');

select tests.actuar('admin_tenant', 'a');
insert into tests.k select 't1', api.poner_turno(tests.u('cuad'), tests.wr('tr-a1'), tests.hora(0, '08:00'), tests.hora(0, '16:00'),
  tests.u('p-rec'), null, 'Abrir la puerta')::text;
insert into tests.k select 't2', api.poner_turno(tests.u('cuad'), null, tests.hora(1, '08:00'), tests.hora(1, '16:00'), tests.u('p-lim'))::text;
insert into tests.k select 't3', api.poner_turno(tests.u('cuad'), tests.wr('tr-a2'), tests.hora(0, '14:00'), tests.hora(0, '22:00'))::text;
select is((select descanso_min from l4.celda_borrador where id = tests.u('t1')), 30, 'el descanso sale del puesto cuando no se indica');
select is((select descanso_min from l4.celda_borrador where id = tests.u('t2')), 20, 'el otro puesto fija su descanso');
select is((select worker_ref from l4.celda_borrador where id = tests.u('t2')) is null, true, 'existe el turno sin trabajador asignado');
select throws_ok(format($$select api.poner_turno(%L, %L, %L, %L)$$, tests.u('cuad'), tests.wr('tr-a3'), tests.hora(2, '08:00'), tests.hora(2, '16:00')),
  '42501', null, 'un trabajador de otra sede no entra en el cuadrante');
select throws_ok(format($$select api.poner_turno(%L, %L, %L, %L)$$, tests.u('cuad'), tests.wr('tr-a1'), tests.hora(2, '16:00'), tests.hora(2, '08:00')),
  '22023', null, 'un turno que acaba antes de empezar se rechaza');
select throws_ok(format($$select api.poner_turno(%L, %L, %L, %L, null, 500, null)$$, tests.u('cuad'), tests.wr('tr-a1'), tests.hora(2, '08:00'), tests.hora(2, '16:00')),
  '22023', null, 'un descanso mayor que el turno se rechaza');
select throws_ok(format($$select api.poner_turno(%L, %L, %L, %L, %L)$$, tests.u('cuad'), tests.wr('tr-a1'), tests.hora(2, '08:00'), tests.hora(2, '16:00'), tests.id('puesto-ajeno')),
  '42501', null, 'un puesto inexistente se rechaza');

select is((api.rejilla(tests.u('cuad')) -> 'version') = 'null'::jsonb, true, 'sin publicar no hay versión');
select is((api.rejilla(tests.u('cuad')) ->> 'sin_publicar')::boolean, true, 'hay cambios sin publicar');
select is(jsonb_array_length(api.rejilla(tests.u('cuad')) -> 'celdas'), 3, 'la rejilla trae las tres celdas');
select is((select count(*) from jsonb_array_elements(api.rejilla(tests.u('cuad')) -> 'celdas') e where e ->> 'estado' = 'nuevo'), 3::bigint,
  'las tres son nuevas');
select is(jsonb_array_length(api.rejilla(tests.u('cuad')) -> 'avisos'), 0, 'sin infracciones de descanso');

-- El mismo día, dos turnos solapados de la misma persona producen un aviso antes de publicar.
insert into tests.k select 't4', api.poner_turno(tests.u('cuad'), tests.wr('tr-a1'), tests.hora(0, '15:00'), tests.hora(0, '20:00'))::text;
select is(api.rejilla(tests.u('cuad')) -> 'avisos' -> 0 -> 'infracciones' -> 0 ->> 'regla', 'solapamiento', 'el borrador avisa del solapamiento');
select is(api.quitar_turno(tests.u('t4')), true, 'A quita el turno solapado');
select is(jsonb_array_length(api.rejilla(tests.u('cuad')) -> 'avisos'), 0, 'el aviso desaparece');

-- Mover un turno: de día y de persona.
select is(api.editar_turno(tests.u('t3'), tests.wr('tr-a1'), tests.hora(2, '14:00'), tests.hora(2, '22:00'), tests.u('p-rec'), 45, 'Cierre'), true,
  'A mueve el turno a otro día y otra persona');
select is((select nota from l4.celda_borrador where id = tests.u('t3')), 'Cierre', 'la nota se guarda');

-- ===========================================================================================
-- 4. Publicación: versión, hash con los campos nuevos y cambios posteriores
-- ===========================================================================================
select is(api.publicar(tests.u('cuad')) ->> 'estado', 'publicado', 'A publica la semana');
select is((api.rejilla(tests.u('cuad')) -> 'version' ->> 'numero')::int, 1, 'la versión es la 1');
select is((api.rejilla(tests.u('cuad')) ->> 'sin_publicar')::boolean, false, 'tras publicar no hay cambios pendientes');
select is((select count(*) from jsonb_array_elements(api.rejilla(tests.u('cuad')) -> 'celdas') e where e ->> 'estado' = 'publicado'), 3::bigint,
  'las tres celdas figuran como publicadas');
reset role;
select is((select count(*) from l4.turno_asignado where cuadrante_id = tests.u('cuad') and numero = 1), 3::bigint, 'la versión 1 guarda tres turnos');
select is((select puesto_id from l4.turno_asignado where turno_ref = tests.u('t1') and numero = 1), tests.u('p-rec'), 'el puesto viaja a la versión publicada');
select is((select descanso_min from l4.turno_asignado where turno_ref = tests.u('t3') and numero = 1), 45, 'el descanso viaja a la versión publicada');
select is((select worker_ref from l4.turno_asignado where turno_ref = tests.u('t2') and numero = 1) is null, true, 'el turno sin asignar se publica sin persona');
-- El hash se recalcula fuera de la función con la misma fórmula y coincide con el guardado.
select is((select v.hash from l4.cuadrante_version v where v.cuadrante_id = tests.u('cuad') and v.numero = 1),
  (select sha256(convert_to('KANTEN-CUADRANTE-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(v.tenant_id)
      || ledger.uuid_bytes(v.cuadrante_id) || int4send(v.numero) || v.prev_hash || ledger.micros(v.publicada_en)
      || ledger.opt_uuid(v.publicada_por) || ledger.campo(v.origen)
      || ledger.campo((select string_agg(
            format('%s|%s|%s|%s', t.turno_ref, coalesce(t.worker_ref::text, ''), encode(ledger.micros(t.inicio), 'hex'), encode(ledger.micros(t.fin), 'hex'))
            || case when t.puesto_id is not null or t.descanso_min <> 0 or t.nota is not null
                    then format('|%s|%s|%s', coalesce(t.puesto_id::text, ''), t.descanso_min,
                                encode(sha256(convert_to(coalesce(t.nota, ''), 'UTF8')), 'hex')) else '' end,
            ';' order by t.turno_ref::text) from l4.turno_asignado t where t.cuadrante_id = v.cuadrante_id and t.numero = v.numero)))
     from l4.cuadrante_version v where v.cuadrante_id = tests.u('cuad') and v.numero = 1),
  'el hash de la versión con puesto, descanso y nota se recalcula igual');
insert into tests.k select 'hash1', encode(hash, 'hex') from l4.cuadrante_version where cuadrante_id = tests.u('cuad') and numero = 1;

select tests.actuar('admin_tenant', 'a');
select is(api.editar_turno(tests.u('t1'), tests.wr('tr-a1'), tests.hora(0, '09:00'), tests.hora(0, '17:00'), tests.u('p-rec'), 30, 'Abrir la puerta'), true,
  'A cambia un turno ya publicado en el borrador');
select is((api.rejilla(tests.u('cuad')) ->> 'sin_publicar')::boolean, true, 'el cambio queda sin publicar');
select is((select e ->> 'estado' from jsonb_array_elements(api.rejilla(tests.u('cuad')) -> 'celdas') e where e ->> 'id' = tests.v('t1')), 'modificado',
  'la celda cambiada figura como modificada');
select is(api.quitar_turno(tests.u('t2')), true, 'A quita el turno sin asignar');
select is((api.rejilla(tests.u('cuad')) ->> 'retirados')::int, 1, 'la rejilla cuenta un turno retirado');
select is(api.publicar(tests.u('cuad')) ->> 'numero', '2', 'la segunda publicación es la versión 2');
reset role;
select is((select encode(hash, 'hex') from l4.cuadrante_version where cuadrante_id = tests.u('cuad') and numero = 1), tests.v('hash1'),
  'la versión 1 conserva su hash');
select is((select encode(prev_hash, 'hex') from l4.cuadrante_version where cuadrante_id = tests.u('cuad') and numero = 2), tests.v('hash1'),
  'la versión 2 encadena con el hash de la 1');

-- ===========================================================================================
-- 5. Roles y aislamiento
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.puestos), 0::bigint, 'B no ve los puestos de A');
select is((select count(*) from api.equipos), 0::bigint, 'B no ve los equipos de A');
select is((select count(*) from api.cuadrantes), 0::bigint, 'B no ve los cuadrantes de A');
select is((select count(*) from api.trabajadores where nombre is not null and sede_id <> tests.id('sede-b1')), 0::bigint, 'B no ve trabajadores de A');
select is((select count(*) from plan.fichaje_turno), 0::bigint, 'B no ve vínculos de fichaje de A');
select throws_ok(format($$select api.rejilla(%L)$$, tests.u('cuad')), '42501', null, 'B no lee la rejilla de A');
select throws_ok(format($$select api.poner_turno(%L, null, %L, %L)$$, tests.u('cuad'), tests.hora(3, '08:00'), tests.hora(3, '16:00')),
  '42501', null, 'B no escribe turnos en el cuadrante de A');
select throws_ok(format($$select api.editar_turno(%L, null, %L, %L)$$, tests.u('t1'), tests.hora(3, '08:00'), tests.hora(3, '16:00')),
  '42501', null, 'B no edita una celda de A');
select throws_ok(format($$select api.quitar_turno(%L)$$, tests.u('t1')), '42501', null, 'B no quita una celda de A');
select throws_ok(format($$select api.publicar(%L)$$, tests.u('cuad')), '42501', null, 'B no publica el cuadrante de A');
select throws_ok(format($$select api.editar_equipo(%L, 'X', false, '{}')$$, tests.u('eq-man')), '42501', null, 'B no edita un equipo de A');
select throws_ok(format($$select api.borrar_equipo(%L)$$, tests.u('eq-man')), '42501', null, 'B no borra un equipo de A');
select throws_ok(format($$select api.editar_puesto(%L, 'X', '#000000', 0, true)$$, tests.u('p-rec')), '42501', null, 'B no edita un puesto de A');
select throws_ok(format($$select api.editar_trabajador(%L, 'X', %L, 'activo')$$, tests.id('tr-a1'), tests.id('sede-b1')), '42501', null,
  'B no edita un trabajador de A');
select throws_ok(format($$select api.editar_sede(%L, 'X', 'Europe/Madrid', null, null, null, 150, 'off')$$, tests.id('sede-a1')), '42501', null,
  'B no edita una sede de A');
select is((select jsonb_array_length(api.mi_perfil() -> 'sedes')), 1, 'el perfil de B solo trae su sede');
select is(api.crear_puesto('Recepción', '#123456', 0) is not null, true, 'B puede tener un puesto con el mismo nombre que A');

-- El supervisor de A1 planifica su sede y no la A2; no administra sedes ni trabajadores.
select tests.actuar('supervisor', 'a');
select is(jsonb_array_length(api.rejilla(tests.u('cuad')) -> 'celdas'), 2, 'el supervisor lee la rejilla de su sede');
select is((select count(*) from api.sedes), 1::bigint, 'el supervisor ve una sede');
select is((select nombre from api.trabajadores where id = tests.id('tr-a1')), 'Ana Prueba', 'el supervisor lee el nombre de su sede');
select throws_ok($$select api.crear_sede('Otra', 'Europe/Madrid')$$, '42501', null, 'el supervisor no crea sedes');
select throws_ok(format($$select api.crear_trabajador('Otro', %L)$$, tests.id('sede-a1')), '42501', null, 'el supervisor no crea trabajadores');
select is(api.crear_equipo(tests.id('sede-a1'), 'Tardes', false, array[tests.id('tr-a2')]) is not null, true, 'el supervisor crea un equipo en su sede');
select throws_ok(format($$select api.crear_equipo(%L, 'Fuera', false, '{}')$$, tests.id('sede-a2')), '42501', null, 'el supervisor no crea equipos fuera de su sede');
select is(api.crear_puesto('Vigilancia', '#B23F0C', 15) is not null, true, 'el supervisor crea un puesto');
select is(api.poner_turno(tests.u('cuad'), tests.wr('tr-a2'), tests.hora(3, '08:00'), tests.hora(3, '16:00')) is not null, true,
  'el supervisor pone un turno en su sede');
select is(api.quitar_turno((select id from l4.celda_borrador where cuadrante_id = tests.u('cuad') and inicio = tests.hora(3, '08:00') limit 1)), true,
  'el supervisor quita un turno de su sede');

-- El dispatcher lee la rejilla sin ausencias ni nombres, y no escribe.
select tests.actuar('dispatcher', 'a');
select is(jsonb_array_length(api.rejilla(tests.u('cuad')) -> 'celdas'), 2, 'el dispatcher lee la rejilla');
select is(api.rejilla(tests.u('cuad')) -> 'ausencias', '[]'::jsonb, 'el dispatcher no recibe ausencias');
select is((select count(*) from api.trabajadores where nombre is not null), 0::bigint, 'el dispatcher no ve nombres');
select throws_ok(format($$select api.poner_turno(%L, null, %L, %L)$$, tests.u('cuad'), tests.hora(3, '08:00'), tests.hora(3, '16:00')),
  '42501', null, 'el dispatcher no escribe turnos');
select throws_ok($$select api.crear_puesto('Nuevo', '#000000', 0)$$, '42501', null, 'el dispatcher no crea puestos');

-- El operario no lee el borrador ni la rejilla, y sí los puestos y sus turnos publicados.
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.rejilla(%L)$$, tests.u('cuad')), '42501', null, 'el operario no lee la rejilla');
select throws_ok(format($$select api.poner_turno(%L, null, %L, %L)$$, tests.u('cuad'), tests.hora(3, '08:00'), tests.hora(3, '16:00')),
  '42501', null, 'el operario no escribe turnos');
select is((select count(*) from api.puestos), 3::bigint, 'el operario ve los tres puestos de su cliente');
select is((select count(*) from api.equipos), 2::bigint, 'el operario ve los equipos de su sede');
select is((select count(*) from l4.celda_borrador), 0::bigint, 'el borrador no llega al operario');
select is((select nombre from api.trabajadores where id = tests.id('tr-a1')), 'Ana Prueba', 'el operario lee su propio nombre');
select is((select count(*) from api.trabajadores where nombre is not null), 1::bigint, 'y solo el suyo');
select is(api.mi_perfil() ->> 'rol', 'operario', 'mi_perfil trae el rol');
select is(api.mi_perfil() -> 'trabajadores' -> 0 ->> 'nombre', 'Ana Prueba', 'mi_perfil trae su ficha con nombre');
select is(api.mi_perfil() -> 'modulos' ? 'cuadrantes', true, 'mi_perfil trae los módulos activos');

-- ===========================================================================================
-- 6. App del trabajador: mis turnos y fichaje ligado
-- ===========================================================================================
select is(jsonb_array_length(api.mis_turnos(tests.hora(0, '00:00'), tests.hora(7, '00:00'))), 2, 'la operaria ve sus dos turnos publicados');
select is((api.mis_turnos(tests.hora(0, '00:00'), tests.hora(7, '00:00')) -> 0 ->> 'puesto'), 'Recepción', 'el turno trae el nombre del puesto');
select is((api.mis_turnos(tests.hora(0, '00:00'), tests.hora(7, '00:00')) -> 0 ->> 'version')::int, 2, 'y la versión vigente');
select is(api.mis_turnos(tests.hora(0, '00:00'), tests.hora(7, '00:00')) -> 0 ->> 'cruce', 'pendiente', 'un turno futuro sin fichaje está pendiente');
select is(jsonb_array_length(api.mis_turnos(tests.hora(1, '00:00'), tests.hora(2, '00:00'))), 0, 'el turno sin asignar y los ajenos no llegan');
select throws_ok($$select api.mis_turnos(now(), now() + interval '200 days')$$, '22023', null, 'el periodo máximo es de 95 días');

-- Un turno en curso: cuadrante de la semana actual con un turno que empezó hace una hora.
select tests.actuar('admin_tenant', 'a');
insert into tests.k select 'cuad-hoy', api.asegurar_cuadrante(tests.id('sede-a1'), (select lunes from hoy), (select lunes + 6 from hoy))::text;
insert into tests.k select 'th', api.poner_turno(tests.u('cuad-hoy'), tests.wr('tr-a1'), now() - interval '1 hour', now() + interval '7 hours', tests.u('p-rec'))::text;
select is(api.publicar(tests.u('cuad-hoy')) ->> 'estado', 'publicado', 'A publica la semana actual');

select tests.actuar('operario', 'a');
select is((api.mis_turnos(now() - interval '1 day', now() + interval '1 day') -> 0 ->> 'cruce'), 'pendiente', 'sin fichaje y sin terminar: pendiente');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'entrada', now() - interval '55 minutes', tests.id('ev-entrada'), 1), tests.u('th')) ->> 'vinculo',
  'ligado', 'la entrada se registra y se liga al turno');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'entrada', now() - interval '55 minutes', tests.id('ev-entrada'), 1), tests.u('th')) ->> 'estado',
  'duplicado', 'reenviar la entrada es un duplicado y no falla');
select is((api.mis_turnos(now() - interval '1 day', now() + interval '1 day') -> 0 ->> 'cruce'), 'en_curso', 'con entrada y sin salida: en curso');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'salida', now() - interval '1 minute', tests.id('ev-salida'), 2), tests.u('th')) ->> 'vinculo',
  'ligado', 'la salida se liga al mismo turno');
select is((api.mis_turnos(now() - interval '1 day', now() + interval '1 day') -> 0 ->> 'cruce'), 'coincide', 'entrada a tiempo y salida: coincide');
select isnt((api.mis_turnos(now() - interval '1 day', now() + interval '1 day') -> 0 ->> 'entrada'), null, 'la entrada fichada llega con su hora');

-- Un vínculo inválido no pierde el evento.
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'entrada', now(), tests.id('ev-otro'), 3), tests.id('turno-inexistente')) ->> 'estado',
  'creado', 'con un turno inexistente el evento se guarda igual');
select tests.actuar_operario2();
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a2'), 'entrada', now(), tests.id('ev-otro2'), 1, tests.id('movil-a2')), tests.u('th')) ->> 'vinculo_motivo',
  'turno_no_es_de_la_persona', 'el turno de otra persona no se liga, pero el evento se guarda');
select tests.actuar('operario', 'a');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'entrada', now(), tests.id('ev-otro3'), 5)) ->> 'vinculo', null,
  'fichar sin turno no lleva vínculo');
select throws_ok(format($$select api.registrar_fichaje(%L)$$, tests.evento(tests.wr('tr-a2'), 'entrada', now(), tests.id('ev-ajeno'), 6)),
  '42501', null, 'el operario no ficha por otro trabajador');
reset role;
select is((select count(*) from plan.fichaje_turno where tenant_id = tests.id('tenant-a')), 2::bigint, 'hay dos vínculos de fichaje en A');
select throws_ok($$update plan.fichaje_turno set sede_id = sede_id$$, '42501', null, 'los vínculos de fichaje son de solo inserción');
select throws_ok($$delete from plan.fichaje_turno$$, '42501', null, 'y no se borran');

-- El otro operario de A no ve los vínculos del primero y el cliente B tampoco.
select tests.actuar('operario', 'b');
select is((select count(*) from plan.fichaje_turno), 0::bigint, 'el operario de B no ve vínculos de A');
select is(jsonb_array_length(api.mis_turnos(now() - interval '30 days', now() + interval '30 days')), 0, 'ni turnos de A');
select tests.actuar('supervisor', 'a');
select is((select count(*) from plan.fichaje_turno), 2::bigint, 'el supervisor ve los vínculos de su sede');

-- ===========================================================================================
-- 7. Puerta del módulo y segundo factor
-- ===========================================================================================
reset role;
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-a') and modulo = 'cuadrantes';
select tests.actuar('admin_tenant', 'a');
select throws_ok(format($$select api.poner_turno(%L, null, %L, %L)$$, tests.u('cuad'), tests.hora(4, '08:00'), tests.hora(4, '16:00')),
  '42501', 'Módulo no contratado: cuadrantes', 'con el módulo apagado no se ponen turnos');
select throws_ok(format($$select api.editar_turno(%L, null, %L, %L)$$, tests.u('t1'), tests.hora(4, '08:00'), tests.hora(4, '16:00')),
  '42501', 'Módulo no contratado: cuadrantes', 'ni se editan');
select throws_ok(format($$select api.asegurar_cuadrante(%L, %L, %L)$$, tests.id('sede-a1'), (select lunes + 14 from fechas), (select lunes + 20 from fechas)),
  '42501', 'Módulo no contratado: cuadrantes', 'ni se abren cuadrantes');
select throws_ok($$select api.crear_puesto('Sin módulo', '#000000', 0)$$, '42501', 'Módulo no contratado: cuadrantes', 'ni se crean puestos');
select throws_ok(format($$select api.crear_equipo(%L, 'Sin módulo', false, '{}')$$, tests.id('sede-a1')), '42501', 'Módulo no contratado: cuadrantes', 'ni equipos');
select throws_ok(format($$select api.publicar(%L)$$, tests.u('cuad')), '42501', 'Módulo no contratado: cuadrantes', 'ni se publica');
select is(jsonb_array_length(api.rejilla(tests.u('cuad')) -> 'celdas'), 2, 'pero lo guardado se sigue leyendo');
select is((select count(*) from api.puestos), 3::bigint, 'y los puestos también');
select tests.actuar('operario', 'a');
select is(jsonb_array_length(api.mis_turnos(tests.hora(0, '00:00'), tests.hora(7, '00:00'))), 2, 'el trabajador sigue viendo sus turnos publicados');
select is(api.registrar_fichaje(tests.evento(tests.wr('tr-a1'), 'entrada', now(), tests.id('ev-sinmod'), 7), tests.u('th')) ->> 'vinculo_motivo',
  'modulo_no_contratado', 'sin el módulo el fichaje se guarda y no se liga');
reset role;
update core.modulo_tenant set activo = true where tenant_id = tests.id('tenant-a') and modulo = 'cuadrantes';

-- Sin segundo factor, el administrador lee pero no administra.
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.crear_sede('Sin MFA', 'Europe/Madrid')$$, '42501', null, 'el administrador sin segundo factor no crea sedes');
select throws_ok($$select api.crear_puesto('Sin MFA', '#000000', 0)$$, '42501', null, 'ni puestos');
select throws_ok(format($$select api.crear_trabajador('Sin MFA', %L)$$, tests.id('sede-a1')), '42501', null, 'ni trabajadores');
select throws_ok(format($$select api.poner_turno(%L, null, %L, %L)$$, tests.u('cuad'), tests.hora(4, '08:00'), tests.hora(4, '16:00')),
  '42501', null, 'ni turnos');
select is((select count(*) from api.sedes), 3::bigint, 'pero lee las tres sedes de su cliente');
select is((select count(*) from api.trabajadores where nombre is not null), 0::bigint, 'sin segundo factor no se descifran los nombres');
select is(api.mi_perfil() ->> 'mfa', 'false', 'mi_perfil dice que no hay segundo factor');
select tests.anonimo();
select throws_ok($$select api.mi_perfil()$$, '42501', null, 'una petición anónima no ejecuta api');
select throws_ok($$select * from api.sedes$$, '42501', null, 'ni lee sus vistas');

select * from finish();
rollback;
