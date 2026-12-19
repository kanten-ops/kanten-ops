-- Bloque EQUIPO (20270101000100): tareas y misiones, tablón de avisos, chat de equipo y formularios. Cubre estructura (tenant_id, RLS, solo lectura),
-- puerta de módulo, tareas con foto, nota y firma obligatorias, listas de comprobación, repetición y series, misiones con avance, vínculo a turno y visita,
-- avisos con acuse de lectura y cola de correo sin envío, chat con mensajes directos, menciones, lecturas, silencio, moderación, retención y exportación,
-- envío idempotente (un mensaje enviado dos veces llega una vez), difusión de Realtime sin contenido, formularios con versiones y aislamiento entre dos
-- clientes. Todo sintético.
begin;
select no_plan();
\ir fixtures/equipo.sql

create temp table fechas as select date_trunc('week', now())::date + 7 as lunes;
grant select on fechas to public;
create function tests.hf(p_dia int, p_h text) returns timestamptz language sql stable as $$
  select (((select lunes from fechas) + p_dia) + p_h::time) at time zone 'Europe/Madrid' $$;
create function tests.guardar(p_n text, p_v text) returns void language sql security definer as $$
  insert into tests.k values (p_n, p_v) on conflict (n) do update set v = excluded.v $$;
-- Intento con rol vigente que no cambia el rol de la sesión (devuelve «ok» o el error).
create function tests.n_cola(p_t text, p_plantilla text) returns bigint language sql stable security definer as $$
  select count(*) from avisos.cola where tenant_id = tests.id('tenant-' || p_t) and plantilla = p_plantilla $$;

-- ===========================================================================================
-- 1. Estructura y permisos
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'equipo' and c.relkind = 'r'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de equipo lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'equipo' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'toda tabla de equipo tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'equipo' and c.relkind = 'r' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  0::bigint, 'toda tabla de equipo tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'equipo' and p.polcmd <> 'r'), 0::bigint, 'las políticas de equipo son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'equipo' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint, 'nadie de la API escribe en las tablas de equipo');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where ((n.nspname = 'equipo' and c.relkind in ('r', 'v')) or (n.nspname = 'api' and c.relname like 'equipo\_%' and c.relkind = 'v'))
              and has_table_privilege('anon', c.oid, 'select')), 0::bigint, 'anon no lee nada de equipo');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where ((n.nspname = 'api' and p.proname like 'equipo\_%') or n.nspname = 'equipo')
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))), 0::bigint,
  'ni anon ni public ejecutan nada de equipo');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where ((n.nspname = 'api' and p.proname like 'equipo\_%') or n.nspname = 'equipo') and p.prosecdef
              and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint,
  'toda función de equipo con SECURITY DEFINER fija su search_path');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'equipo\_%' and has_function_privilege('authenticated', p.oid, 'execute')),
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'api' and p.proname like 'equipo\_%'),
  'toda función de api.equipo_ la ejecuta la sesión autenticada');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'equipo' and p.proname in ('insertar_tarea', 'publicar_aviso', 'borrar_contenido', 'purgar_canal', 'archivo_guardar', 'difundir', 'generar_serie')
              and has_function_privilege('authenticated', p.oid, 'execute')), 0::bigint, 'las funciones internas que escriben no las ejecuta la API');
select ok((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'api' and p.proname like 'equipo\_%') >= 55, 'la API de equipo tiene sus funciones');
select is((select count(*) from core.modulo_catalogo where modulo = 'equipo' and clase = 'funcional' and precio_provisional and precio_mensual_eur > 0), 1::bigint,
  'el módulo equipo existe, es funcional y su precio está marcado como provisional');
select is((select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'equipo' and c.relname in ('tarea_evento', 'mision_nota', 'moderacion', 'exportacion', 'retencion_registro', 'formulario_version', 'archivo', 'firma')
              and t.tgname in ('solo_insercion', 'proteger') and not t.tgisinternal), 8::bigint, 'los apuntes de solo inserción tienen su disparador');

-- ===========================================================================================
-- 2. Puerta de módulo: sin el módulo se lee lo ya registrado, pero no se escribe
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
insert into tests.k select 'plt-estd', api.equipo_importar_plantilla_estandar('limpieza_aseos')::text;
insert into tests.k select 'mision1', (api.equipo_guardar_mision(jsonb_build_object('id', tests.id('mision1'), 'nombre', 'Apertura de la comunidad', 'sede_id', tests.id('sede-a1'),
    'proyecto_id', tests.id('proy-a'), 'responsable_worker', tests.wr('tr-a4'), 'fin_prevista', current_date + 30)) ->> 'id');
reset role;
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-a') and modulo = 'equipo';
select tests.actuar('admin_tenant', 'a');
select is(tests.intento($$select api.equipo_crear_tarea('{"id":"00000000-0000-0000-0000-000000000001","titulo":"x","destinos":[]}')$$) like '42501: Módulo no contratado: equipo%', true,
  'sin el módulo no se crea una tarea');
select is(tests.intento($$select api.equipo_guardar_aviso('{"id":"00000000-0000-0000-0000-000000000002","titulo":"x","cuerpo":"y"}')$$) like '42501: Módulo no contratado: equipo%', true, 'ni un aviso');
select is(tests.intento($$select api.equipo_crear_canal('{"id":"00000000-0000-0000-0000-000000000003","tipo":"general","nombre":"x"}')$$) like '42501: Módulo no contratado: equipo%', true, 'ni un canal');
select is(tests.intento($$select api.equipo_guardar_formulario('{"id":"00000000-0000-0000-0000-000000000004","nombre":"x","campos":[{"tipo":"texto","etiqueta":"a"}]}')$$) like '42501: Módulo no contratado: equipo%', true, 'ni un formulario');
select is((select count(*) from api.equipo_misiones), 1::bigint, 'pero lo ya registrado se sigue pudiendo leer');
reset role;
update core.modulo_tenant set activo = true where tenant_id = tests.id('tenant-a') and modulo = 'equipo';

-- ===========================================================================================
-- 3. Tareas
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.equipo_plantillas_estandar() -> 0 ->> 'codigo', 'limpieza_aseos', 'la biblioteca estándar tiene plantillas por sector');
select is((select count(distinct x ->> 'sector') >= 5 from jsonb_array_elements(api.equipo_plantillas_estandar()) x), true, 'de al menos cinco sectores');
select is(api.equipo_importar_plantilla_estandar('limpieza_aseos')::text, tests.v('plt-estd'), 'importar dos veces la misma plantilla estándar devuelve la ya copiada');
select is((select jsonb_array_length(items) from api.equipo_plantillas where id = tests.u('plt-estd')), 6, 'la plantilla copiada trae sus puntos');
select throws_ok($$select api.equipo_importar_plantilla_estandar('no_existe')$$, '22023', null, 'una plantilla estándar inexistente se rechaza');
select is(api.equipo_guardar_plantilla(jsonb_build_object('id', tests.id('plt-propia'), 'nombre', 'Revisión de jardín', 'sector', 'jardineria', 'tipo', 'lista',
    'foto_obligatoria', true, 'items', jsonb_build_array('Riego', jsonb_build_object('texto', 'Poda', 'foto_obligatoria', true))))::text, tests.id('plt-propia')::text, 'una plantilla propia se guarda');
select throws_ok($$select api.equipo_guardar_plantilla('{"id":"00000000-0000-0000-0000-0000000000aa","nombre":"vacía","tipo":"lista","items":[]}')$$, '22023', null, 'una lista sin puntos se rechaza');

-- Tarea simple con foto y nota obligatorias, para Lucía (tr-a1).
select is(api.equipo_crear_tarea(jsonb_build_object('id', tests.id('t-foto'), 'titulo', 'Limpiar el portal', 'sede_id', tests.id('sede-a1'), 'prioridad', 'alta',
    'vence_en', now() + interval '3 hours', 'foto_obligatoria', true, 'nota_obligatoria', true, 'mision_id', tests.id('mision1'),
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', tests.wr('tr-a1')))))::text, jsonb_build_object('id', tests.id('t-foto'), 'asignados', 1)::text,
  'se crea una tarea asignada a una persona');
select is(api.equipo_crear_tarea(jsonb_build_object('id', tests.id('t-foto'), 'titulo', 'otra', 'destinos', '[]'))::text, jsonb_build_object('id', tests.id('t-foto'), 'repetido', true)::text,
  'crear dos veces la misma tarea (reenvío) no la duplica');
select is((select count(*) from api.equipo_tareas where id = tests.id('t-foto')), 1::bigint, 'y hay una sola');
select throws_ok(format($$select api.equipo_crear_tarea('{"id":"%s","titulo":""}')$$, tests.id('t-vacia')), '22023', null, 'una tarea sin título se rechaza');
select throws_ok(format($$select api.equipo_crear_tarea(jsonb_build_object('id', %L, 'titulo', 'x', 'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', %L))))$$, tests.id('t-ajena'), tests.wr('tr-b1')),
  '22023', null, 'no se asigna a una persona de otro cliente');

-- Lista de comprobación asignada a un equipo y a un puesto (sin repetir a nadie).
select is((api.equipo_crear_tarea(jsonb_build_object('id', tests.id('t-lista'), 'titulo', 'Cierre de turno', 'tipo', 'lista', 'sede_id', tests.id('sede-a1'), 'modo', 'cada_uno',
    'items', jsonb_build_array(jsonb_build_object('texto', 'Cerrar ventanas'), jsonb_build_object('texto', 'Foto del cuadro', 'foto_obligatoria', true), jsonb_build_object('texto', 'Opcional', 'obligatorio', false)),
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'equipo', 'ref', tests.id('equipo-a')), jsonb_build_object('tipo', 'puesto', 'ref', tests.id('puesto-a'))))) ->> 'asignados')::int, 3,
  'un equipo (2 personas) y un puesto (1 persona con la competencia) suman tres asignados distintos');
select is((select n_items from api.equipo_tareas where id = tests.id('t-lista')), 3::bigint, 'la lista tiene sus tres puntos');
select is(api.equipo_crear_tarea(jsonb_build_object('id', tests.id('t-sede'), 'titulo', 'Para toda la sede', 'sede_id', tests.id('sede-a1'),
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'sede', 'ref', tests.id('sede-a1')))) ) ->> 'asignados', '4', 'asignar a una sede cubre a sus cuatro personas activas');

-- Lucía (operario A1) ve y trabaja lo suyo.
select tests.actuar('operario', 'a');
select is((select jsonb_array_length(api.equipo_mis_tareas())), 3, 'Lucía tiene tres tareas (la de foto, la lista y la de la sede)');
select is((select x ->> 'titulo' from jsonb_array_elements(api.equipo_mis_tareas()) x where x ->> 'id' = tests.id('t-foto')::text limit 1), 'Limpiar el portal', 've el título de la suya');
select is((select count(*) from api.equipo_tareas), 3::bigint, 'la vista de tareas le enseña solo las suyas');
select is((select (api.equipo_tarea_iniciar(tests.id('ev-ini'), tests.id('t-foto'))) ->> 'estado'), 'en_curso', 'iniciar pone la tarea en curso');
select is((select api.equipo_tarea_iniciar(tests.id('ev-ini'), tests.id('t-foto')) ->> 'repetido'), 'true', 'iniciar con el mismo identificador es un reenvío');
select throws_ok(format($$select api.equipo_tarea_completar(%L, %L)$$, tests.id('ev-c0'), tests.id('t-foto')), '22023', null, 'completar sin foto ni nota se rechaza');
select throws_like(format($$select api.equipo_tarea_completar(%L, %L, 'hecho')$$, tests.id('ev-c1'), tests.id('t-foto')), '%al menos una foto%', 'la foto obligatoria se exige');
select throws_like(format($$select api.equipo_tarea_completar(%L, %L, null, jsonb_build_array(jsonb_build_object('id', %L, 'b64', tests.jpg())))$$, tests.id('ev-c2'), tests.id('t-foto'), tests.id('f1')),
  '%exige una nota%', 'la nota obligatoria se exige');
select throws_like(format($$select api.equipo_tarea_completar(%L, %L, 'x', jsonb_build_array(jsonb_build_object('b64', 'AAAA')))$$, tests.id('ev-c3'), tests.id('t-foto')), '%JPEG, PNG o WebP, o un PDF%',
  'un archivo que no es una foto ni un PDF se rechaza por sus primeros bytes');
select is(api.equipo_tarea_completar(tests.id('ev-c4'), tests.id('t-foto'), 'Portal limpio', jsonb_build_array(jsonb_build_object('id', tests.id('f1'), 'b64', tests.jpg('portal'), 'nombre', 'portal.jpg')))
  ->> 'estado', 'hecha', 'con foto y nota se completa');
select is(api.equipo_tarea_completar(tests.id('ev-c4'), tests.id('t-foto'), 'Portal limpio', jsonb_build_array(jsonb_build_object('id', tests.id('f1'), 'b64', tests.jpg('portal'))))
  ->> 'repetido', 'true', 'reenviar el mismo envío (respuesta perdida) no repite nada');
select is(api.equipo_tarea_completar(tests.id('ev-c5'), tests.id('t-foto'), 'otra vez', '[]') ->> 'repetido', 'true', 'completar otra vez con otro identificador no cambia nada');
reset role;
select is((select count(*) from equipo.tarea_evento where tarea_id = tests.id('t-foto') and tipo = 'completar'), 1::bigint, 'hay un solo evento de completar');
select is((select count(*) from equipo.archivo where entidad_id = tests.id('t-foto')), 1::bigint, 'y una sola foto guardada');
select is((select estado from equipo.tarea where id = tests.id('t-foto')), 'hecha', 'la tarea queda hecha');
select is((select cerrada_en is not null from equipo.tarea where id = tests.id('t-foto')), true, 'con su hora de cierre');
select tests.actuar('operario', 'a');
select is((api.equipo_archivo(tests.id('f1')) ->> 'datos') like 'data:image/jpeg;base64,%', true, 'quien tiene la tarea lee la foto');
select is(api.equipo_archivo(tests.id('f1')) ->> 'huella', encode(sha256(decode(tests.jpg('portal'), 'base64')), 'hex'), 'con su huella SHA-256');
select tests.actuar_operario2();
select is(api.equipo_archivo(tests.id('f1')), null::jsonb, 'otra persona de la misma sede no la lee');
select is((select count(*) from api.equipo_tareas where id = tests.id('t-foto')), 0::bigint, 'ni ve la tarea');
select throws_ok(format($$select api.equipo_tarea_completar(%L, %L, 'x', '[]')$$, tests.id('ev-x'), tests.id('t-foto')), '42501', null, 'ni puede completar la tarea de otra persona');
select tests.actuar('operario', 'b');
select is(api.equipo_archivo(tests.id('f1')), null::jsonb, 'una persona de otro cliente no la lee');
select is((select count(*) from api.equipo_tareas), 0::bigint, 'y no ve ninguna tarea de A');
select throws_ok(format($$select api.equipo_tarea_detalle(%L)$$, tests.id('t-foto')), '42501', null, 'ni su detalle');

-- La lista de comprobación: puntos obligatorios, foto de punto y reparto por persona.
select tests.actuar('operario', 'a');
select throws_like(format($$select api.equipo_tarea_completar(%L, %L, null, '[]')$$, tests.id('ev-l0'), tests.id('t-lista')), '%Faltan 2 puntos obligatorios%', 'faltan los puntos obligatorios');
insert into tests.k select 'item1', (x ->> 'id') from jsonb_array_elements((select x2 -> 'items' from jsonb_array_elements(api.equipo_mis_tareas()) x2 where x2 ->> 'id' = tests.id('t-lista')::text limit 1)) x where x ->> 'texto' = 'Cerrar ventanas';
insert into tests.k select 'item2', (x ->> 'id') from jsonb_array_elements((select x2 -> 'items' from jsonb_array_elements(api.equipo_mis_tareas()) x2 where x2 ->> 'id' = tests.id('t-lista')::text limit 1)) x where x ->> 'texto' = 'Foto del cuadro';
select is(api.equipo_tarea_item(tests.id('ev-i1'), tests.id('t-lista'), tests.u('item1'), true) ->> 'estado', 'en_curso', 'marcar un punto pone en curso la tarea');
select throws_like(format($$select api.equipo_tarea_item(%L, %L, %L, true)$$, tests.id('ev-i2'), tests.id('t-lista'), tests.u('item2')), '%exige una foto%', 'un punto con foto obligatoria la exige');
select is(api.equipo_tarea_item(tests.id('ev-i2b'), tests.id('t-lista'), tests.u('item2'), true, null, jsonb_build_array(jsonb_build_object('id', tests.id('f2'), 'b64', tests.jpg('cuadro')))) ->> 'estado', 'en_curso', 'con la foto se marca');
select is(api.equipo_tarea_item(tests.id('ev-i2b'), tests.id('t-lista'), tests.u('item2'), true, null, jsonb_build_array(jsonb_build_object('id', tests.id('f2'), 'b64', tests.jpg('cuadro')))) ->> 'repetido', 'true', 'y reenviar la marca no duplica la foto');
select throws_ok(format($$select api.equipo_tarea_item(%L, %L, %L, true)$$, tests.id('ev-i3'), tests.id('t-foto'), tests.u('item1')), '22023', null, 'un punto de otra tarea se rechaza (la tarea ya está hecha)');
select is(api.equipo_tarea_completar(tests.id('ev-l1'), tests.id('t-lista'), null, '[]') ->> 'estado', 'hecha', 'con los obligatorios hechos se completa la lista');
select is((select (x ->> 'hecho')::boolean from jsonb_array_elements((select x2 -> 'items' from jsonb_array_elements(api.equipo_mis_tareas()) x2 where x2 ->> 'id' = tests.id('t-lista')::text limit 1)) x where x ->> 'texto' = 'Opcional'), false, 'el punto opcional puede quedar sin hacer');
select tests.actuar_operario2();
select is((select x ->> 'mi_estado' from jsonb_array_elements(api.equipo_mis_tareas()) x where x ->> 'id' = tests.id('t-lista')::text), 'pendiente', 'Mario sigue con su parte pendiente: en «cada uno» cada cual cumple la suya');
reset role;
select is((select estado from equipo.tarea where id = tests.id('t-lista')), 'en_curso', 'la tarea general queda en curso mientras falte alguien');

-- Rechazar, reabrir, verificar y comentar.
select tests.actuar_operario2();
select throws_ok(format($$select api.equipo_tarea_rechazar(%L, %L, 'no')$$, tests.id('ev-r0'), tests.id('t-lista')), '22023', null, 'rechazar exige un motivo');
select is(api.equipo_tarea_rechazar(tests.id('ev-r1'), tests.id('t-lista'), 'No tengo llaves del local') ->> 'estado', 'rechazada', 'se rechaza con su motivo');
select throws_ok(format($$select api.equipo_tarea_item(%L, %L, %L, true)$$, tests.id('ev-r2'), tests.id('t-lista'), tests.u('item1')), '22023', null, 'quien rechazó ya no puede marcar nada');
select is(api.equipo_tarea_comentar(tests.id('ev-cm1'), tests.id('t-lista'), 'Aviso al supervisor') ->> 'repetido', 'false', 'se puede comentar');
select is(api.equipo_tarea_comentar(tests.id('ev-cm1'), tests.id('t-lista'), 'Aviso al supervisor') ->> 'repetido', 'true', 'y el reenvío del comentario no lo duplica');
select tests.actuar('supervisor', 'a');
select is((select count(*) from jsonb_array_elements(api.equipo_tarea_detalle(tests.id('t-lista')) -> 'asignados') x where x ->> 'estado' = 'rechazada'), 1::bigint, 'el supervisor ve quién rechazó');
select is(api.equipo_tarea_reabrir(tests.id('t-lista'), tests.wr('tr-a2'), 'Se le dan las llaves') ->> 'estado_tarea', 'en_curso', 'el supervisor reabre la tarea rechazada');
select is(api.equipo_tarea_verificar(tests.id('t-lista'), tests.wr('tr-a1'), 'Bien hecho') ->> 'verificada', 'true', 'y da por buena la de Lucía');
select throws_ok(format($$select api.equipo_tarea_verificar(%L, %L)$$, tests.id('t-lista'), tests.wr('tr-a2')), '22023', null, 'no se verifica lo que no está hecho');
select throws_ok(format($$select api.equipo_crear_tarea(jsonb_build_object('id', %L, 'titulo', 'x', 'sede_id', %L, 'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', %L))))$$,
    tests.id('t-fuera'), tests.id('sede-a1'), tests.wr('tr-a3')), '42501', null, 'el supervisor no asigna a una persona de otra sede');
select throws_ok(format($$select api.equipo_crear_tarea(jsonb_build_object('id', %L, 'titulo', 'x', 'destinos', '[]'))$$, tests.id('t-sinsede')), '42501', null, 'ni crea una tarea sin sede');
select is(api.equipo_crear_tarea(jsonb_build_object('id', tests.id('t-sup'), 'titulo', 'Tarea del supervisor', 'sede_id', tests.id('sede-a1'),
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', tests.wr('tr-a4')))))  ->> 'asignados', '1', 'pero sí a las de su sede');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.equipo_crear_tarea(jsonb_build_object('id', %L, 'titulo', 'x', 'destinos', '[]'))$$, tests.id('t-op')), '42501', null, 'un operario no crea tareas');
select throws_ok(format($$select api.equipo_tarea_verificar(%L, %L)$$, tests.id('t-lista'), tests.wr('tr-a1')), '42501', null, 'ni verifica');

-- Tarea con firma obligatoria.
select tests.actuar('admin_tenant', 'a');
select api.equipo_crear_tarea(jsonb_build_object('id', tests.id('t-firma'), 'titulo', 'Entrega de llaves', 'sede_id', tests.id('sede-a1'), 'firma', 'obligatoria',
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', tests.wr('tr-a1')))));
select tests.actuar('operario', 'a');
select throws_like(format($$select api.equipo_tarea_completar(%L, %L)$$, tests.id('ev-s0'), tests.id('t-firma')), '%exige tu firma%', 'la firma obligatoria se exige');
select is(api.equipo_tarea_completar(tests.id('ev-s1'), tests.id('t-firma'), null, '[]', jsonb_build_object('id', tests.id('firma1'), 'png', tests.png(), 'nombre', 'Lucía')) ->> 'estado', 'hecha', 'con la firma se completa');
select tests.actuar('supervisor', 'a');
select is((api.equipo_archivo(tests.id('firma1')) ->> 'datos') like 'data:image/png;base64,%', true, 'el supervisor ve la firma');
select tests.actuar_operario2();
select is(api.equipo_archivo(tests.id('firma1')), null::jsonb, 'otra persona no la ve');
reset role;
select throws_ok($$update equipo.firma set nombre_firmante = 'x'$$, '42501', null, 'una firma no se modifica ni por el dueño de la tabla');
select throws_ok($$delete from equipo.archivo$$, '42501', null, 'un archivo no se borra fuera de la retención');

-- Repetición al completar (adaptada de Kanboard) y desplazamiento de meses.
select is(equipo.siguiente_vencimiento('2027-01-31 10:00+00', 1, 'meses', 'UTC'), '2027-02-28 10:00+00'::timestamptz, 'un mes después del 31 de enero es el 28 de febrero');
select is(equipo.siguiente_vencimiento('2027-03-10 10:00+00', 2, 'semanas', 'UTC'), '2027-03-24 10:00+00'::timestamptz, 'dos semanas después');
select is(equipo.siguiente_vencimiento('2028-02-29 10:00+00', 1, 'anios', 'UTC'), '2029-02-28 10:00+00'::timestamptz, 'un año después de un 29 de febrero');
select tests.actuar('admin_tenant', 'a');
select api.equipo_crear_tarea(jsonb_build_object('id', tests.id('t-rep'), 'titulo', 'Revisar extintores', 'sede_id', tests.id('sede-a1'), 'vence_en', now() - interval '2 days',
    'repite', jsonb_build_object('modo', 'al_completar', 'cada', 1, 'unidad', 'dias', 'base', 'vencimiento'),
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', tests.wr('tr-a1')))));
select tests.actuar('operario', 'a');
select is(api.equipo_tarea_completar(tests.id('ev-rep1'), tests.id('t-rep'), null, '[]') ->> 'estado', 'hecha', 'se completa la tarea que se repite');
reset role;
select is((select rep_estado from equipo.tarea where id = tests.id('t-rep')), 'procesada', 'la original queda procesada');
select is((select count(*) from equipo.tarea where rep_origen = tests.id('t-rep')), 1::bigint, 'y nace una sola siguiente');
select ok((select vence_en > now() from equipo.tarea where rep_origen = tests.id('t-rep')), 'que no nace ya vencida aunque se completara con retraso');
select is((select count(*) from equipo.tarea_asignado a join equipo.tarea t on t.id = a.tarea_id where t.rep_origen = tests.id('t-rep')), 1::bigint, 'con la misma asignación');
select is((select estado from equipo.tarea where rep_origen = tests.id('t-rep')), 'pendiente', 'pendiente');
select is(equipo.repetir_tarea(tests.id('tenant-a'), tests.id('t-rep')), null::uuid, 'repetir otra vez no crea una segunda');

-- Series por calendario: se generan una vez por fecha.
select tests.actuar('admin_tenant', 'a');
select is(api.equipo_guardar_serie(jsonb_build_object('id', tests.id('serie1'), 'titulo', 'Ronda diaria de aseos', 'sede_id', tests.id('sede-a1'), 'tipo', 'lista', 'recurrencia', 'diaria',
    'desde', (now() at time zone 'Europe/Madrid')::date, 'hasta', (now() at time zone 'Europe/Madrid')::date + 5, 'hora_limite', '20:00', 'items', jsonb_build_array('Revisar', 'Reponer'),
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', tests.wr('tr-a1'))))) ->> 'tareas_nuevas', '6', 'una serie diaria de seis días genera seis tareas');
select is(api.equipo_generar_series((now() at time zone 'Europe/Madrid')::date + 5), 0, 'generar otra vez no repite fechas');
select is((select count(*) from equipo.tarea where serie_id = tests.id('serie1')), 6::bigint, 'hay seis');
select is((select count(distinct fecha_serie) from equipo.tarea where serie_id = tests.id('serie1')), 6::bigint, 'de seis fechas distintas');
select is(api.equipo_guardar_serie(jsonb_build_object('id', tests.id('serie2'), 'titulo', 'Lunes y jueves', 'sede_id', tests.id('sede-a1'), 'recurrencia', 'semanal', 'dias_semana', jsonb_build_array(1, 4),
    'desde', (now() at time zone 'Europe/Madrid')::date + 1, 'hasta', (now() at time zone 'Europe/Madrid')::date + 14, 'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', tests.wr('tr-a1'))))) ->> 'tareas_nuevas', '4',
  'una serie semanal de lunes y jueves en dos semanas genera cuatro (catorce días seguidos tienen siempre dos lunes y dos jueves)');

-- Misión con avance.
select is((select (avance ->> 'total')::int from api.equipo_misiones where id = tests.id('mision1')), 1, 'la misión tiene su tarea');
select is((select (avance ->> 'porcentaje')::int from api.equipo_misiones where id = tests.id('mision1')), 100, 'y la tarea hecha da el 100 % de avance');
select is(api.equipo_crear_tarea(jsonb_build_object('id', tests.id('t-m2'), 'titulo', 'Segunda tarea de la misión', 'sede_id', tests.id('sede-a1'), 'mision_id', tests.id('mision1'),
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', tests.wr('tr-a1'))))) ->> 'asignados', '1', 'se añade otra a la misión');
select is((select (avance ->> 'porcentaje')::int from api.equipo_misiones where id = tests.id('mision1')), 50, 'el avance baja al 50 %');
select is(api.equipo_mision_nota(tests.id('nota1'), tests.id('mision1'), 'Visita de seguimiento: todo en orden') ->> 'repetido', 'false', 'el supervisor deja una nota de seguimiento');
select is(api.equipo_mision_nota(tests.id('nota1'), tests.id('mision1'), 'Visita de seguimiento: todo en orden') ->> 'repetido', 'true', 'reenviarla no la duplica');
select is(jsonb_array_length(api.equipo_mision_detalle(tests.id('mision1')) -> 'tareas'), 2, 'el detalle de la misión lista sus tareas');
select is(api.equipo_mision_detalle(tests.id('mision1')) -> 'mision' ->> 'proyecto', 'Comunidad Los Olivos', 'con su proyecto de planificación');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.equipo_mision_detalle(%L)$$, tests.id('mision1')), '42501', null, 'el operario no abre el seguimiento de la misión');
select tests.actuar('operario', 'b');
select is((select count(*) from api.equipo_misiones), 0::bigint, 'otro cliente no ve la misión');

-- Vínculo a un turno publicado y a una visita.
select tests.actuar('admin_tenant', 'a');
insert into tests.k select 'cuad', api.asegurar_cuadrante(tests.id('sede-a1'), (select lunes from fechas), (select lunes + 6 from fechas))::text;
insert into tests.k select 'turno', api.poner_turno(tests.u('cuad'), tests.wr('tr-a1'), tests.hf(1, '08:00'), tests.hf(1, '12:00'), null, 0)::text;
select api.publicar(tests.u('cuad'));
reset role;
insert into tests.k select 'turno-ref', turno_ref::text from l4.turno_asignado where tenant_id = tests.id('tenant-a') limit 1;
insert into act.cliente_final (id, tenant_id, nombre) values (tests.id('cli1'), tests.id('tenant-a'), 'Cliente ficticio');
insert into act.inmueble (id, tenant_id, cliente_id, sede_id, nombre) values (tests.id('inm1'), tests.id('tenant-a'), tests.id('cli1'), tests.id('sede-a1'), 'Portal 1');
insert into act.servicio (id, tenant_id, nombre) values (tests.id('serv1'), tests.id('tenant-a'), 'Limpieza semanal');
insert into act.visita (id, tenant_id, inmueble_id, servicio_id, sede_id, fecha) values (tests.id('vis1'), tests.id('tenant-a'), tests.id('inm1'), tests.id('serv1'), tests.id('sede-a1'), current_date);
select tests.actuar('admin_tenant', 'a');
select is(api.equipo_crear_tarea(jsonb_build_object('id', tests.id('t-vinc'), 'titulo', 'Tarea del turno y la visita', 'sede_id', tests.id('sede-a1'), 'turno_ref', tests.u('turno-ref'), 'visita_id', tests.id('vis1'),
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', tests.wr('tr-a1')))))::text, jsonb_build_object('id', tests.id('t-vinc'), 'asignados', 1)::text, 'una tarea se vincula a un turno y a una visita');
select is((select turno_ref::text || visita_id::text from api.equipo_tareas where id = tests.id('t-vinc')), tests.v('turno-ref') || tests.id('vis1')::text, 'y quedan vinculados');
select throws_ok(format($$select api.equipo_crear_tarea(jsonb_build_object('id', %L, 'titulo', 'x', 'turno_ref', %L, 'destinos', '[]'))$$, tests.id('t-v2'), tests.id('turno-falso')), '42501', null, 'un turno inexistente se rechaza');
select throws_ok(format($$select api.equipo_crear_tarea(jsonb_build_object('id', %L, 'titulo', 'x', 'visita_id', %L, 'destinos', '[]'))$$, tests.id('t-v3'), tests.id('vis-falsa')), '42501', null, 'y una visita inexistente');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format($$select api.equipo_crear_tarea(jsonb_build_object('id', %L, 'titulo', 'x', 'visita_id', %L, 'destinos', '[]'))$$, tests.id('t-v4'), tests.id('vis1')), '42501', null, 'la visita de otro cliente no se puede vincular');

-- Reasignar y archivar.
select tests.actuar('admin_tenant', 'a');
select is(api.equipo_reasignar_tarea(tests.id('t-m2'), jsonb_build_array(jsonb_build_object('tipo', 'persona', 'ref', tests.wr('tr-a2')))) ->> 'quitados', '1', 'reasignar quita a quien no ha empezado');
select is((select count(*) from equipo.tarea_asignado where tarea_id = tests.id('t-m2') and worker_ref = tests.wr('tr-a2')), 1::bigint, 'y pone a la nueva persona');
select is(api.equipo_archivar_tarea(tests.id('t-m2')), true, 'se archiva la tarea');
select is((select (avance ->> 'total')::int from api.equipo_misiones where id = tests.id('mision1')), 1, 'una tarea archivada no cuenta en el avance');

-- ===========================================================================================
-- 4. Tablón de avisos con acuse de lectura
-- ===========================================================================================
select tests.actuar('supervisor', 'a');
select throws_ok(format($$select api.equipo_guardar_aviso(jsonb_build_object('id', %L, 'titulo', 't', 'cuerpo', 'c', 'sede_id', %L, 'publicar', true, 'destinos', jsonb_build_array(jsonb_build_object('tipo', 'todos'))))$$,
  tests.id('av-x'), tests.id('sede-a1')), '42501', null, 'el supervisor no escribe a toda la empresa');
select throws_ok(format($$select api.equipo_guardar_aviso(jsonb_build_object('id', %L, 'titulo', 't', 'cuerpo', 'c', 'sede_id', %L, 'publicar', true))$$, tests.id('av-y'), tests.id('sede-a2')), '42501', null, 'ni a una sede que no supervisa');
select tests.actuar('admin_tenant', 'a');
select is(api.equipo_guardar_aviso(jsonb_build_object('id', tests.id('av1'), 'titulo', 'Cambio de horario', 'cuerpo', 'Desde el lunes se entra a las 7.', 'nivel', 'importante', 'sede_id', tests.id('sede-a1'),
    'acuse_obligatorio', true, 'enviar_correo', true, 'publicar', true, 'adjuntos', jsonb_build_array(jsonb_build_object('id', tests.id('adj1'), 'b64', tests.pdf(), 'nombre', 'horario.pdf')),
    'destinos', jsonb_build_array(jsonb_build_object('tipo', 'sede', 'ref', tests.id('sede-a1'))))) ->> 'estado', 'publicado', 'se publica un aviso para una sede');
select is((select n_destinatarios from api.equipo_avisos where id = tests.id('av1')), 5::bigint, 'llega a 3 operarios, al supervisor y al dispatcher, sin el autor (admin)');
select is(tests.n_cola('a', 'aviso_tablon'), 5::bigint, 'y quedan cinco correos en la cola, sin enviarse');
select is((select count(*) from avisos.cola where tenant_id = tests.id('tenant-a') and estado <> 'en_cola'), 0::bigint, 'todos en cola');
select is(api.equipo_guardar_aviso(jsonb_build_object('id', tests.id('av1'), 'titulo', 'cambiado', 'cuerpo', 'x', 'sede_id', tests.id('sede-a1'), 'fijado', true)) ->> 'estado', 'publicado', 'uno publicado solo cambia fijado y caducidad');
select is((select titulo from api.equipo_avisos where id = tests.id('av1')), 'Cambio de horario', 'el texto no cambió');
select tests.actuar('operario', 'a');
select is((select count(*) from api.equipo_mi_tablon), 1::bigint, 'Lucía lo ve en su tablón');
select is((select acuse_en is null and leido_en is null from api.equipo_mi_tablon), true, 'sin leer ni acusar');
select is(api.equipo_resumen() ->> 'avisos_sin_acuse', '1', 'la insignia cuenta un aviso por acusar');
select is((api.equipo_aviso_detalle(tests.id('av1')) -> 'adjuntos' -> 0 ->> 'nombre'), 'horario.pdf', 've el adjunto');
select is((api.equipo_archivo(tests.id('adj1')) ->> 'mime'), 'application/pdf', 'y lo descarga');
select is(api.equipo_aviso_leer(tests.id('av1')) ->> 'leido', 'true', 'lo marca leído');
select is((api.equipo_aviso_acusar(tests.id('av1')) ->> 'acuse_en') is not null, true, 'acusa recibo');
select is((api.equipo_aviso_acusar(tests.id('av1')) ->> 'acuse_en')::timestamptz, (select acuse_en from api.equipo_mi_tablon), 'acusar dos veces conserva la primera hora');
select is(api.equipo_resumen() ->> 'avisos_sin_acuse', '0', 'la insignia baja');
select tests.actuar('operario', 'b');
select is((select count(*) from api.equipo_mi_tablon), 0::bigint, 'otro cliente no lo ve');
select throws_ok(format($$select api.equipo_aviso_acusar(%L)$$, tests.id('av1')), '42501', null, 'ni puede acusarlo');
select throws_ok(format($$select api.equipo_aviso_detalle(%L)$$, tests.id('av1')), '42501', null, 'ni abrirlo');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.equipo_aviso_seguimiento(%L)$$, tests.id('av1')), '42501', null, 'un operario no ve el seguimiento');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from jsonb_array_elements(api.equipo_aviso_seguimiento(tests.id('av1')) -> 'destinatarios') x where x ->> 'acuse_en' is not null), 1::bigint, 'el administrador ve quién acusó');
select is(api.equipo_aviso_recordar(tests.id('av1')) ->> 'recordados', '4', 'recordar llega a quien no ha acusado');
select is(tests.n_cola('a', 'aviso_recordatorio'), 4::bigint, 'y encola cuatro recordatorios');
select is(api.equipo_guardar_aviso(jsonb_build_object('id', tests.id('av2'), 'titulo', 'Borrador', 'cuerpo', 'c', 'publicar', false)) ->> 'estado', 'borrador', 'un borrador no se envía');
select is((select count(*) from avisos.cola where tenant_id = tests.id('tenant-a') and asunto = 'Borrador'), 0::bigint, 'sin correos');
select is(api.equipo_guardar_aviso(jsonb_build_object('id', tests.id('av3'), 'titulo', 'Caducado', 'cuerpo', 'c', 'publicar', true, 'caduca_en', now() + interval '1 hour')) ->> 'estado', 'publicado', 'a toda la empresa');
reset role;
update equipo.aviso set caduca_en = now() - interval '1 minute' where id = tests.id('av3');
select tests.actuar('operario', 'a');
select is((select count(*) from api.equipo_mi_tablon where id = tests.id('av3')), 0::bigint, 'un aviso caducado desaparece del tablón');
select tests.actuar('admin_tenant', 'a');
select is(api.equipo_retirar_aviso(tests.id('av1')), true, 'se retira un aviso');
select tests.actuar('operario', 'a');
select is((select count(*) from api.equipo_mi_tablon where id = tests.id('av1')), 0::bigint, 'y deja de verse');

-- ===========================================================================================
-- 5. Chat
-- ===========================================================================================
reset role;
create schema realtime;
create table realtime.envios (topic text, evento text, payload jsonb);
grant usage on schema realtime to authenticated;
grant select on realtime.envios to authenticated;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as $$ insert into realtime.envios values (topic, event, payload) $$;
select tests.actuar('admin_tenant', 'a');
select is(api.equipo_crear_canal(jsonb_build_object('id', tests.id('c-gen'), 'tipo', 'general', 'nombre', 'Toda la empresa')) ->> 'altas', '7', 'el canal general reúne a todas las cuentas de la empresa');
select is(api.equipo_crear_canal(jsonb_build_object('id', tests.id('c-sede'), 'tipo', 'sede', 'sede_id', tests.id('sede-a1'), 'nombre', 'Sede A1')) ->> 'altas', '5', 'el de sede, a quienes la tienen más el administrador y el dispatcher');
select is(api.equipo_crear_canal(jsonb_build_object('id', tests.id('c-eq'), 'tipo', 'equipo', 'equipo_id', tests.id('equipo-a'), 'nombre', 'Cuadrilla')) ->> 'altas', '3', 'el de equipo, a sus miembros y al supervisor de la sede');
select is(api.equipo_crear_canal(jsonb_build_object('id', tests.id('c-gen'), 'tipo', 'general', 'nombre', 'x')) ->> 'repetido', 'true', 'crear el canal dos veces no lo duplica');
select is(api.equipo_crear_canal(jsonb_build_object('id', tests.id('c-ann'), 'tipo', 'personalizado', 'nombre', 'Anuncios', 'solo_lectura', true, 'retencion_dias', 30,
   'miembros', jsonb_build_array(tests.id('user-operario-a'), tests.id('user-operario2-a')))) ->> 'id', tests.id('c-ann')::text, 'un canal manual de solo lectura');
select tests.actuar('operario', 'a');
select is(jsonb_array_length(api.equipo_mis_canales()), 4, 'Lucía tiene cuatro canales (general, sede, equipo y anuncios)');
select is(api.equipo_enviar_mensaje(tests.id('m1'), tests.id('c-sede'), 'Hola a todos @Mario', '[]', array[tests.id('user-operario2-a')]) ->> 'n', '1', 'envía un mensaje al canal de la sede');
select is(api.equipo_enviar_mensaje(tests.id('m1'), tests.id('c-sede'), 'Hola a todos @Mario', '[]', array[tests.id('user-operario2-a')]) ->> 'repetido', 'true', 'el mismo mensaje enviado otra vez (cola sin red) llega una sola vez');
select is(api.equipo_enviar_mensaje(tests.id('m1'), tests.id('c-sede'), 'Hola a todos @Mario', '[]', array[tests.id('user-operario2-a')]) ->> 'n', '1', 'con el mismo número');
select throws_ok(format($$select api.equipo_enviar_mensaje(%L, %L, 'hola')$$, tests.id('m1'), tests.id('c-gen')), '42501', null, 'reutilizar el identificador en otro canal se rechaza');
select throws_ok(format($$select api.equipo_enviar_mensaje(%L, %L, 'hola')$$, tests.id('m-ann'), tests.id('c-ann')), '42501', null, 'en un canal de solo lectura solo escriben los moderadores');
select throws_like(format($$select api.equipo_enviar_mensaje(%L, %L, %L)$$, tests.id('m-big'), tests.id('c-sede'), repeat('x', 4001)), '%demasiado largo%', 'un mensaje de más de 4000 caracteres se rechaza');
select is(api.equipo_enviar_mensaje(tests.id('m2'), tests.id('c-sede'), 'Foto del portal', jsonb_build_array(jsonb_build_object('id', tests.id('fc1'), 'b64', tests.jpg('chat'), 'nombre', 'portal.jpg'))) ->> 'n', '2', 'un mensaje con foto');
reset role;
select is((select count(*) from equipo.mensaje where canal_id = tests.id('c-sede')), 2::bigint, 'hay dos mensajes, no tres');
select is((select count(*) from realtime.envios where topic = 'equipo:canal:' || tests.id('c-sede')::text), 2::bigint, 'y dos difusiones por Realtime (el reenvío no difunde)');
select is((select count(*) from realtime.envios where payload::text like '%Hola%' or payload::text like '%Foto%'), 0::bigint, 'la difusión no lleva el texto de ningún mensaje');
select is((select payload ? 'id' and payload ? 'n' from realtime.envios where topic = 'equipo:canal:' || tests.id('c-sede')::text limit 1), true, 'solo identificadores');
select tests.actuar_operario2();
select is((select (c ->> 'no_leidos')::int from jsonb_array_elements(api.equipo_mis_canales()) c where c ->> 'id' = tests.id('c-sede')::text), 2, 'Mario tiene dos sin leer');
select is((select (c ->> 'menciones')::int from jsonb_array_elements(api.equipo_mis_canales()) c where c ->> 'id' = tests.id('c-sede')::text), 1, 'una de ellas lo menciona');
select is(api.equipo_resumen() ->> 'chat', '2', 'la insignia del chat cuenta dos');
select is(jsonb_array_length(api.equipo_mensajes(tests.id('c-sede')) -> 'mensajes'), 2, 'lee los dos mensajes');
select is(api.equipo_mensajes(tests.id('c-sede')) -> 'mensajes' -> 0 ->> 'autor_nombre', 'Lucía E.', 'con el nombre corto de quien escribe');
select is((api.equipo_mensajes(tests.id('c-sede')) -> 'mensajes' -> 0 ->> 'me_mencionan'), 'true', 'y marcado que lo mencionan');
select is(api.equipo_marcar_leido(tests.id('c-sede'), 2), 2::bigint, 'marca como leído');
select is(api.equipo_marcar_leido(tests.id('c-sede'), 1), 2::bigint, 'la marca nunca retrocede');
select is(api.equipo_resumen() ->> 'chat', '0', 'la insignia baja a cero');
select api.equipo_silenciar_canal(tests.id('c-gen'), true, null, false);
select is(api.equipo_enviar_mensaje(tests.id('m3'), tests.id('c-gen'), 'Aviso general')->>'n', '1', 'Mario escribe en el general');
select tests.actuar('operario', 'a');
select is((select (c ->> 'silenciado')::boolean from jsonb_array_elements(api.equipo_mis_canales()) c where c ->> 'id' = tests.id('c-gen')::text), false, 'el silencio de Mario no afecta a Lucía');
select is(api.equipo_resumen() ->> 'chat', '1', 'a Lucía le cuenta');
select api.equipo_silenciar_canal(tests.id('c-gen'), true, null, false);
select is(api.equipo_resumen() ->> 'chat', '0', 'silenciado, no suma a la insignia');
-- Mensaje directo.
select is(api.equipo_directo(tests.id('user-operario2-a')) = api.equipo_directo(tests.id('user-operario2-a')), true, 'el canal directo de una pareja es único');
select tests.actuar_operario2();
select is(api.equipo_directo(tests.id('user-operario-a')) = (select (c ->> 'id')::uuid from jsonb_array_elements(api.equipo_mis_canales()) c where c ->> 'tipo' = 'directo'), true, 'y es el mismo visto desde la otra persona');
insert into tests.k select 'dm', api.equipo_directo(tests.id('user-operario-a'))::text;
select is(api.equipo_enviar_mensaje(tests.id('dm1'), tests.u('dm'), 'secreto-del-directo-123') ->> 'n', '1', 'envía un mensaje directo');
select is((select count(*) from realtime.envios where topic = 'equipo:usuario:' || tests.id('user-operario-a')::text and payload ->> 'tipo' = 'canal' and payload ->> 'id' = tests.u('dm')::text), 1::bigint, 'un directo avisa a la otra persona por su tema personal, aunque aún no lo tenga en su lista');
select throws_ok(format($$select api.equipo_directo(%L)$$, tests.id('user-operario-b')), '42501', null, 'no se habla con una persona de otra empresa');
select throws_ok(format($$select api.equipo_directo(%L)$$, tests.id('user-operario2-a')), '22023', null, 'ni consigo misma');
select tests.actuar('operario', 'a');
select is(api.equipo_mensajes(tests.u('dm')) -> 'mensajes' -> 0 ->> 'texto', 'secreto-del-directo-123', 'el destinatario lo lee');
select is((select c ->> 'nombre' from jsonb_array_elements(api.equipo_mis_canales()) c where c ->> 'tipo' = 'directo'), 'Mario M.', 'y el canal directo lleva el nombre del otro');
select tests.actuar('operario', 'b');
select throws_ok(format($$select api.equipo_mensajes(%L)$$, tests.u('dm')), '42501', null, 'otra empresa no lee el directo');
select throws_ok(format($$select api.equipo_enviar_mensaje(%L, %L, 'intruso')$$, tests.id('m-b'), tests.id('c-sede')), '42501', null, 'ni escribe en un canal ajeno');
select is((select count(*) from equipo.canal), 0::bigint, 'ni ve canales de A por la tabla');
select is((select count(*) from equipo.mensaje), 0::bigint, 'ni mensajes');
select tests.actuar('operario', 'a');
select is((select count(*) from equipo.mensaje where canal_id = tests.u('dm')), 1::bigint, 'por la tabla, el miembro ve su directo');
select tests.actuar('supervisor', 'a');
select is((select count(*) from equipo.mensaje where canal_id = tests.u('dm')), 0::bigint, 'un tercero no lo ve por la tabla');
select throws_ok(format($$select api.equipo_mensajes(%L)$$, tests.u('dm')), '42501', null, 'ni por la API');
select tests.actuar('admin_tenant', 'a');
select throws_ok(format($$select api.equipo_mensajes(%L)$$, tests.u('dm')), '42501', null, 'ni el administrador mientras la empresa no lo permita');
select throws_ok(format($$select api.equipo_exportar_canal(%L, null, null, 'revisión')$$, tests.u('dm')), '42501', null, 'ni exportarlo');
-- Moderación.
select is(api.equipo_moderar(tests.id('m1'), 'ocultar', 'Lenguaje inadecuado') ->> 'estado', 'oculto', 'el administrador oculta un mensaje con motivo');
select throws_ok(format($$select api.equipo_moderar(%L, 'ocultar')$$, tests.id('m2')), '22023', null, 'moderar exige motivo');
select is(api.equipo_mensajes(tests.id('c-sede')) -> 'mensajes' -> 0 ->> 'texto', 'Hola a todos @Mario', 'el moderador sigue viendo el texto oculto');
select tests.actuar('operario', 'a');
select is(api.equipo_mensajes(tests.id('c-sede')) -> 'mensajes' -> 0 ->> 'estado', 'oculto', 'el resto ve que está oculto');
select is(api.equipo_mensajes(tests.id('c-sede')) -> 'mensajes' -> 0 ->> 'texto', null, 'sin el texto');
select throws_ok(format($$select api.equipo_moderar(%L, 'borrar', 'x y z')$$, tests.id('m2')), '42501', null, 'un operario no modera');
select tests.actuar('admin_tenant', 'a');
select is(api.equipo_moderar(tests.id('m1'), 'restaurar') ->> 'estado', 'visible', 'se restaura');
select is(api.equipo_moderar(tests.id('m2'), 'borrar', 'Foto indebida') ->> 'estado', 'borrado', 'se borra un mensaje con su foto');
reset role;
select is((select count(*) from equipo.archivo where entidad_id = tests.id('m2')), 0::bigint, 'la foto desaparece');
select is((select texto is null from equipo.mensaje where id = tests.id('m2')), true, 'y el texto');
select is((select count(*) from equipo.moderacion where tenant_id = tests.id('tenant-a')), 3::bigint, 'quedan tres apuntes de moderación');
select tests.actuar('admin_tenant', 'a');
select is(api.equipo_moderar_usuario(tests.id('c-sede'), tests.id('user-operario2-a'), false, 'Reiteración') , true, 'se quita el permiso de escribir a una persona');
select tests.actuar_operario2();
select throws_like(format($$select api.equipo_enviar_mensaje(%L, %L, 'hola')$$, tests.id('m4'), tests.id('c-sede')), '%quitado el permiso%', 'y ya no escribe');
-- Edición y borrado propios.
select tests.actuar('operario', 'a');
select is(api.equipo_editar_mensaje(tests.id('m1'), 'Hola a todos') ->> 'id', tests.id('m1')::text, 'se edita el propio mensaje');
select throws_ok(format($$select api.equipo_editar_mensaje(%L, 'x')$$, tests.id('m3')), '42501', null, 'no el de otra persona');
select is(api.equipo_borrar_mensaje(tests.id('m1')), true, 'se borra el propio');
reset role;
update equipo.mensaje set creado_en = now() - interval '1 hour' where id = tests.id('m3');
select tests.actuar_operario2();
select throws_like(format($$select api.equipo_editar_mensaje(%L, 'tarde')$$, tests.id('m3')), '%primeros 15 minutos%', 'pasado el plazo ya no se edita');
-- Ajustes: directos apagados, chat apagado.
select tests.actuar('admin_tenant', 'a');
select api.equipo_guardar_ajuste('{"directos_activos": false}');
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.equipo_directo(%L)$$, tests.id('user-operario3-a')), '22023', null, 'con los directos apagados no se crean');
select is(api.equipo_directorio(), '[]'::jsonb, 'y el directorio queda vacío');
select tests.actuar('admin_tenant', 'a');
select api.equipo_guardar_ajuste('{"directos_activos": true, "admin_modera_directos": true}');
select is(api.equipo_mensajes(tests.u('dm')) -> 'mensajes' -> 0 ->> 'texto', 'secreto-del-directo-123', 'con el permiso de la empresa el administrador modera directos');
-- Exportación auditable.
select is(api.equipo_exportar_canal(tests.u('dm'), null, null, 'Reclamación laboral')  ->> 'mensajes', '1', 'el administrador exporta un canal con motivo');
select throws_ok(format($$select api.equipo_exportar_canal(%L, null, null, '')$$, tests.id('c-sede')), '22023', null, 'exportar exige motivo');
insert into tests.k select 'export', (api.equipo_exportar_canal(tests.id('c-sede'), null, null, 'Revisión interna')::text);
select is(encode(sha256(convert_to((tests.v('export')::jsonb ->> 'contenido'), 'UTF8')), 'hex'), tests.v('export')::jsonb ->> 'huella', 'la huella entregada es la del contenido');
select is((select count(*) from api.equipo_exportaciones), 2::bigint, 'quedan dos exportaciones registradas');
select tests.actuar('supervisor', 'a');
select throws_ok(format($$select api.equipo_exportar_canal(%L, null, null, 'x y z')$$, tests.id('c-sede')), '42501', null, 'un supervisor no exporta');
-- Contenido de mensajes fuera de los registros.
reset role;
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and (despues like '%secreto-del-directo%' or despues like '%Hola a todos%' or despues like '%Foto del portal%')), 0::bigint,
  'la cadena de auditoría no guarda contenido de mensajes');
select is((select count(*) from equipo.moderacion where motivo like '%secreto%' or motivo like '%Hola%'), 0::bigint, 'ni el registro de moderación');
select ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion like 'equipo.%') >= 5, 'pero sí las acciones (moderar, exportar, publicar)');
-- Retención.
update equipo.mensaje set creado_en = now() - interval '40 days' where id = tests.id('m3');
select tests.actuar('admin_tenant', 'a');
select api.equipo_enviar_mensaje(tests.id('m-ann1'), tests.id('c-ann'), 'Anuncio antiguo')->>'n';
reset role;
update equipo.mensaje set creado_en = now() - interval '40 days' where id = tests.id('m-ann1');
select tests.actuar('admin_tenant', 'a');
select is(api.equipo_aplicar_retencion() ->> 'mensajes', '1', 'la retención del canal (30 días) borra el mensaje antiguo, no los del general sin política');
select api.equipo_guardar_ajuste('{"retencion_canal_dias": 30}');
select is(api.equipo_aplicar_retencion() ->> 'mensajes', '1', 'con una política por empresa se aplica a los demás canales');
select is((select count(*) from api.equipo_retenciones), 2::bigint, 'y queda registro de cuántos, sin contenido');
-- Topics de Realtime.
select tests.actuar('operario', 'a');
select is(equipo.topico_permitido('equipo:canal:' || tests.id('c-sede')::text, false), true, 'un miembro se une al tema de su canal');
select is(equipo.topico_permitido('equipo:canal:' || tests.id('c-sede')::text, true), true, 'y escribe en él');
select is(equipo.topico_permitido('equipo:canal:' || tests.u('dm')::text, false), true, 'su directo también');
select is(equipo.topico_permitido('equipo:usuario:' || tests.id('user-operario-a')::text, false), true, 'su tema personal');
select is(equipo.topico_permitido('equipo:usuario:' || tests.id('user-operario2-a')::text, false), false, 'pero no el de otra persona');
select is(equipo.topico_permitido('equipo:usuario:' || tests.id('user-operario-a')::text, true), false, 'ni escribe en el suyo');
select is(equipo.topico_permitido('equipo:canal:' || tests.id('c-ann')::text, true), false, 'ni escribe en un canal de solo lectura');
select tests.actuar('operario', 'b');
select is(equipo.topico_permitido('equipo:canal:' || tests.id('c-sede')::text, false), false, 'otra empresa no se une al canal');
select is(equipo.topico_permitido('otro:tema', false), false, 'ni a temas ajenos');
reset role;
create table realtime.messages (id bigserial primary key, topic text, extension text);
create function realtime.topic() returns text language sql as $$ select current_setting('realtime.topic', true) $$;
select equipo.instalar_politicas_realtime();
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid where c.relname = 'messages' and p.polname like 'equipo\_%'), 2::bigint, 'las dos políticas de realtime.messages quedan instaladas');

-- ===========================================================================================
-- 6. Formularios
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.equipo_guardar_formulario(jsonb_build_object('id', tests.id('f1'), 'nombre', 'Inspección de portal', 'tipo', 'inspeccion', 'campos', jsonb_build_array(
    jsonb_build_object('id', 'estado', 'tipo', 'aprobado', 'etiqueta', 'Estado general', 'obligatorio', true),
    jsonb_build_object('id', 'valor', 'tipo', 'numero', 'etiqueta', 'Temperatura', 'min', 0, 'max', 50),
    jsonb_build_object('id', 'tipo', 'tipo', 'opcion', 'etiqueta', 'Tipo', 'opciones', jsonb_build_array('Rutinaria', 'Extra')),
    jsonb_build_object('id', 'foto', 'tipo', 'foto', 'etiqueta', 'Foto', 'obligatorio', true)))) ->> 'version', '1', 'se crea un formulario de inspección');
select throws_ok(format($$select api.equipo_guardar_formulario(jsonb_build_object('id', %L, 'nombre', 'Malo', 'campos', jsonb_build_array(jsonb_build_object('tipo', 'inventado', 'etiqueta', 'x'))))$$, tests.id('f-malo')), '22023', null, 'un tipo de pregunta desconocido se rechaza');
select throws_ok(format($$select api.equipo_guardar_formulario(jsonb_build_object('id', %L, 'nombre', 'Malo', 'campos', jsonb_build_array(jsonb_build_object('tipo', 'opcion', 'etiqueta', 'x', 'opciones', jsonb_build_array('solo')))))$$, tests.id('f-malo')), '22023', null, 'una pregunta de elegir necesita dos opciones');
select tests.actuar('operario', 'a');
select is((select count(*) from api.equipo_formularios), 1::bigint, 'el operario ve los formularios de su rol');
select throws_like(format($$select api.equipo_responder_formulario(%L, %L, '{"valor": 20}')$$, tests.id('r0'), tests.id('f1')), '%Falta responder%', 'las obligatorias se exigen');
select throws_like(format($$select api.equipo_responder_formulario(%L, %L, '{"estado": "ok", "valor": 99}', jsonb_build_array(jsonb_build_object('campo', 'foto', 'b64', tests.jpg('f'))))$$, tests.id('r0'), tests.id('f1')), '%no puede ser mayor%', 'los límites numéricos se comprueban');
select throws_like(format($$select api.equipo_responder_formulario(%L, %L, '{"estado": "ok", "valor": 20}')$$, tests.id('r0'), tests.id('f1')), '%Falta la foto%', 'la foto obligatoria se exige');
select throws_like(format($$select api.equipo_responder_formulario(%L, %L, '{"estado": "quizá"}', jsonb_build_array(jsonb_build_object('campo', 'foto', 'b64', tests.jpg('f'))))$$, tests.id('r0'), tests.id('f1')), '%correcto, fallo o no aplica%', 'los valores de elegir se validan');
select is(api.equipo_responder_formulario(tests.id('r1'), tests.id('f1'), '{"estado": "ok", "valor": 21.5, "tipo": "Extra", "ruido": "ignorado"}',
    jsonb_build_array(jsonb_build_object('id', tests.id('fr1'), 'campo', 'foto', 'b64', tests.jpg('insp'))), tests.id('sede-a1')) ->> 'repetido', 'false', 'se responde con foto');
select is(api.equipo_responder_formulario(tests.id('r1'), tests.id('f1'), '{"estado": "ok", "valor": 21.5}', jsonb_build_array(jsonb_build_object('id', tests.id('fr1'), 'campo', 'foto', 'b64', tests.jpg('insp')))) ->> 'repetido', 'true', 'reenviar la respuesta no la duplica');
select is((api.equipo_respuestas(tests.id('f1')) -> 'filas' -> 0 -> 'valores' ? 'ruido'), false, 'las claves que no son preguntas se descartan');
select is(jsonb_array_length(api.equipo_respuestas(tests.id('f1')) -> 'filas'), 1, 'la persona ve su respuesta');
select tests.actuar_operario2();
select is(jsonb_array_length(api.equipo_respuestas(tests.id('f1')) -> 'filas'), 0, 'otra persona no ve la de Lucía');
select tests.actuar('supervisor', 'a');
select is(jsonb_array_length(api.equipo_respuestas(tests.id('f1')) -> 'filas'), 1, 'el supervisor de la sede sí');
select is(api.equipo_revisar_respuesta(tests.id('r1')), true, 'y la revisa');
select tests.actuar('operario', 'b');
select is((select count(*) from api.equipo_formularios), 0::bigint, 'otro cliente no ve el formulario');
select throws_ok(format($$select api.equipo_responder_formulario(%L, %L, '{}')$$, tests.id('rb'), tests.id('f1')), '42501', null, 'ni responde');
select throws_ok(format($$select api.equipo_respuestas(%L)$$, tests.id('f1')), '42501', null, 'ni lee sus respuestas');
select is((select count(*) from equipo.respuesta), 0::bigint, 'ni por la tabla');
select is((select count(*) from equipo.archivo), 0::bigint, 'ni archivos');

select * from finish();
rollback;
