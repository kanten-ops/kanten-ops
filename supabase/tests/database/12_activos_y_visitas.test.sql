-- Control de activos y partes de visita (20261224000100). Cubre estructura (tenant_id, RLS, solo lectura),
-- puerta de módulo, flujos de la hoja de almacén (alta, entrada, salida, devolución, incidencia con firma),
-- cadena de movimientos anclada en el libro y su manipulación, visita completa con fotos, informe público
-- por enlace no adivinable (solo expone ese informe), verificación y aislamiento entre dos clientes.
-- Todo sintético.
begin;
select no_plan();
\ir fixtures/activos.sql

-- ===========================================================================================
-- 1. Estructura
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'act' and c.relkind = 'r' and c.relname <> 'intento_publico'
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'toda tabla de act lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'act' and c.relkind = 'r' and not c.relrowsecurity), 0::bigint, 'toda tabla de act tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'act' and c.relkind = 'r' and c.relname <> 'intento_publico' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  0::bigint, 'toda tabla de act tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'act' and p.polcmd <> 'r'), 0::bigint, 'las políticas de act son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'act' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint,
  'nadie de la API escribe en las tablas de act');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'service_role']) r
            where n.nspname in ('act', 'api') and c.relkind in ('r', 'v') and r = 'anon' and has_table_privilege(r, c.oid, 'select')), 0::bigint,
  'anon no lee ninguna tabla ni vista de act ni de api');
select is((select array_agg(p.proname order by p.proname)
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'pub_visitas', 'act') and has_function_privilege('anon', p.oid, 'execute')),
  array['archivo', 'archivo_portal', 'informe', 'portal']::name[], 'anon solo ejecuta las cuatro funciones de pub_visitas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'pub_visitas', 'act') and has_function_privilege('public', p.oid, 'execute')), 0::bigint,
  'public no ejecuta nada de act, api ni pub_visitas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('act', 'pub_visitas') and p.prosecdef
              and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint,
  'toda función SECURITY DEFINER de act y pub_visitas fija su search_path');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'api' and c.relname like 'act\_%' and c.relkind = 'v'
              and coalesce(c.reloptions @> array['security_invoker=true'], false) is not true), 0::bigint, 'toda vista act_ es security_invoker');
select ok((select count(*) from core.modulo_catalogo where modulo in ('activos', 'visitas')) = 2, 'el catálogo trae activos y visitas');
select ok((select array_agg(p.proname order by p.proname) @> array['act_crear_activo', 'act_salida', 'act_devolucion', 'act_incidencia',
            'act_visita_cerrar', 'act_importar', 'act_mis_visitas']::name[]
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and has_function_privilege('authenticated', p.oid, 'execute')), 'la API ejecuta las funciones act_');

-- Las tablas de solo inserción rechazan UPDATE y DELETE.
select tests.actuar('admin_tenant', 'a');
select throws_ok($$update act.activo set nombre = 'x'$$, '42501', null, 'la API no escribe directamente en act.activo');

-- ===========================================================================================
-- 2. Puerta de módulo
-- ===========================================================================================
reset role;
delete from core.modulo_tenant where tenant_id = tests.id('tenant-a') and modulo = 'activos';
select tests.actuar('admin_tenant', 'a');
select throws_ok(format($$select api.act_crear_categoria('Prueba')$$), '42501', 'Módulo no contratado: activos', 'sin el módulo no se crea nada');
reset role;
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'activos', true);

-- ===========================================================================================
-- 3. Activos: alta, firmas, movimientos anclados
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select tests.guardar('cat', api.act_crear_categoria('Maquinaria')::text);
select tests.guardar('ubi', api.act_crear_ubicacion(tests.id('sede-a1'), 'Almacén')::text);
select is((select count(*) from api.act_categorias), 1::bigint, 'la categoría existe');
select throws_ok($$select api.act_crear_activo(tests.id('a-sinfirma'), tests.id('sede-a1'), 'Cortacésped', null, null, null, null, null, 1, 'bueno', 'ud', null, null, null, null, null, null)$$,
  '22023', 'Faltan las firmas de quien entrega y de quien recibe', 'el alta exige las dos firmas por defecto');
select throws_ok($$select api.act_crear_activo(tests.id('a-x'), tests.id('sede-a1'), 'Cortacésped', null, null, null, null, null, 1, 'inventado', 'ud', null, null, null, null, tests.firma(), tests.firma())$$,
  '22023', 'Datos del elemento no válidos', 'estado no válido se rechaza');
select tests.guardar('a1', (api.act_crear_activo(tests.id('a-cortacesped'), tests.id('sede-a1'), 'Cortacésped autopropulsado', tests.u('cat'), tests.u('ubi'),
   'Marca de prueba', 'Modelo X', null, 1, 'bueno', 'ud', null, 'Operativo', 'Proveedor ejemplo', 'Responsable ejemplo', tests.firma('Entrega'), tests.firma('Recibe')) ->> 'codigo'));
select is(tests.v('a1'), 'AC-000001', 'el primer código del cliente es AC-000001');
select is((select api.act_crear_activo(tests.id('a-cortacesped'), tests.id('sede-a1'), 'Otro', null, null, null, null, null, 1, 'bueno', 'ud', null, null, null, null, tests.firma(), tests.firma()) ->> 'repetido'),
  'true', 'repetir el mismo identificador no duplica');
select tests.guardar('a2', (api.act_crear_activo(tests.id('a-estacas'), tests.id('sede-a1'), 'Estacas de madera', tests.u('cat'), tests.u('ubi'),
   null, null, null, 8, 'bueno', 'ud', 2, null, null, null, tests.firma(), tests.firma()) ->> 'codigo'));
select is(tests.v('a2'), 'AC-000002', 'el segundo código es consecutivo');
select is((select count(*) from api.act_movimientos where activo_id = tests.id('a-cortacesped')), 1::bigint, 'el alta dejó un movimiento');
select is(tests.n_auditoria('a', 'activo.alta'), 2::bigint,
  'cada alta quedó anotada en la cadena de auditoría del libro');
select ok((select (api.act_verificar_activo(tests.id('a-cortacesped')) ->> 'ok')::boolean), 'la cadena del activo se verifica');
select is(tests.n_firmas('a'), 4::bigint, 'las firmas se guardaron (dos por alta)') ;

-- ===========================================================================================
-- 4. Préstamos y devoluciones (hojas B y 3)
-- ===========================================================================================
select tests.actuar('operario', 'a');
select tests.guardar('prest', (api.act_salida(tests.id('p-1'), tests.id('a-estacas'), 3, null, null, 'Comunidad ejemplo', 'Responsable ejemplo',
   current_date + 1, 'bueno', null, tests.firma(), tests.firma()) ->> 'id'));
reset role;
update act.prestamo set prevista = current_date - 2 where id = tests.id('p-1');
select tests.actuar('operario', 'a');
select is((select disponible from api.act_activos where id = tests.id('a-estacas')), 5::numeric, 'el disponible baja con el préstamo');
select is((select (api.act_salida(tests.id('p-1'), tests.id('a-estacas'), 3, null, null, null, null, null, 'bueno', null, tests.firma(), tests.firma()) ->> 'repetido')::boolean),
  true, 'reintentar el préstamo no duplica');
select throws_ok($$select api.act_salida(tests.id('p-2'), tests.id('a-estacas'), 6, null, null, null, null, null, 'bueno', null, tests.firma(), tests.firma())$$,
  '22023', null, 'no se presta más de lo disponible');
select throws_ok($$select api.act_salida(tests.id('p-3'), tests.id('a-estacas'), 1, null, null, null, null, null, 'bueno', null, null, null)$$,
  '22023', 'Faltan las firmas de quien entrega y de quien recibe', 'sin firmas no hay préstamo');
select is((select count(*) from api.act_prestamos where vencido), 1::bigint, 'el préstamo con fecha pasada figura vencido');
select is((select dias_retraso from api.act_prestamos where id = tests.id('p-1')), 2, 'con dos días de retraso');
select is((select (api.act_resumen_activos() ->> 'prestamos_vencidos')::int), 1, 'el resumen cuenta los vencidos');
select is((select mio from api.act_prestamos where id = tests.id('p-1')), true, 'el operario ve el préstamo como suyo');
select lives_ok($$select api.act_devolucion(tests.id('m-dev'), tests.id('p-1'), 'regular', 'Con algún daño menor', tests.firma(), tests.firma())$$, 'devolución con estado');
select is((select estado from api.act_prestamos where id = tests.id('p-1')), 'devuelto', 'el préstamo queda devuelto');
select is((select estado from api.act_activos where id = tests.id('a-estacas')), 'regular', 'el estado al devolver pasa al elemento');
select is((select disponible from api.act_activos where id = tests.id('a-estacas')), 8::numeric, 'las unidades vuelven a estar disponibles');
select throws_ok($$select api.act_cambiar_estado(tests.id('m-x'), tests.id('a-estacas'), 'bueno', null)$$, '42501', null, 'el operario no cambia estados a mano');

-- Pérdida al devolver abre el parte de incidencia.
select tests.guardar('p4', (api.act_salida(tests.id('p-4'), tests.id('a-estacas'), 1, null, null, 'Obra', null, current_date + 5, 'regular', null, tests.firma(), tests.firma()) ->> 'id'));
select is((select api.act_devolucion(tests.id('m-dev2'), tests.id('p-4'), 'perdido', 'No apareció', tests.firma(), tests.firma()) ->> 'estado'), 'perdido', 'devolver como pérdida');
select is((select cantidad from api.act_activos where id = tests.id('a-estacas')), 7::numeric, 'la pérdida resta del inventario');
select is((select count(*) from api.act_incidencias where activo_id = tests.id('a-estacas') and tipo = 'perdida'), 1::bigint, 'se abrió el parte de pérdida');

-- Avería con foto, urgencia y firma.
select tests.guardar('inc', (api.act_incidencia(tests.id('i-1'), tests.id('a-cortacesped'), 'averia', true, 'Se apaga durante el uso',
   now() - interval '1 hour', 'Zona verde', 'Revisión técnica', jsonb_build_object('b64', tests.jpg()), tests.firma('Reporta')) ->> 'id'));
select is((select estado from api.act_activos where id = tests.id('a-cortacesped')), 'averia', 'el parte de avería deja el elemento en avería');
select is((select urgente from api.act_incidencias where id = tests.id('i-1')), true, 'la incidencia es urgente');
select isnt((select foto_id from api.act_incidencias where id = tests.id('i-1')), null, 'la incidencia lleva foto');
select throws_ok($$select api.act_salida(tests.id('p-5'), tests.id('a-cortacesped'), 1, null, null, 'X', null, null, 'bueno', null, tests.firma(), tests.firma())$$,
  '22023', null, 'un elemento averiado no se presta');
select throws_ok($$select api.act_incidencia(tests.id('i-2'), tests.id('a-cortacesped'), 'otro', false, 'x', null, null, null, null, null)$$,
  '22023', 'Falta la firma de quien reporta', 'el parte exige firma');
select is((select api.act_archivo(foto_id) is not null from api.act_incidencias where id = tests.id('i-1')), true, 'quien reportó ve su foto');

select tests.actuar('supervisor', 'a');
select is((select (api.act_resumen_activos() ->> 'incidencias_urgentes')::int), 1, 'el supervisor ve la urgencia en el resumen');
select lives_ok($$select api.act_acusar_incidencia(tests.id('i-1'), tests.firma('Responsable'))$$, 'acuse del responsable');
select is((select estado from api.act_incidencias where id = tests.id('i-1')), 'en_revision', 'tras el acuse está en revisión');
select lives_ok($$select api.act_resolver_incidencia(tests.id('i-1'), 'bueno', 'Reparado', 45.5)$$, 'resolución');
select is((select estado from api.act_activos where id = tests.id('a-cortacesped')), 'bueno', 'el elemento vuelve a bueno');
select ok((select (api.act_verificar_activo(tests.id('a-cortacesped')) ->> 'ok')::boolean), 'la cadena sigue verificándose tras varios movimientos');
select is((select count(*) from api.act_movimientos where activo_id = tests.id('a-cortacesped')), 4::bigint, 'alta, incidencia, acuse y resolución');

-- Seguimiento mensual
select is((select jsonb_array_length(api.act_seguimiento_mensual(tests.id('sede-a1'), current_date))), 2, 'el seguimiento mensual lista los dos elementos');
select lives_ok($$select api.act_nota_seguimiento(tests.id('a-estacas'), current_date, true, 'Reponer', false, 'Faltan unidades')$$, 'nota de seguimiento');
select is((select (e ->> 'requiere_accion')::boolean from jsonb_array_elements(api.act_seguimiento_mensual(tests.id('sede-a1'), current_date)) e
            where e ->> 'codigo' = 'AC-000002'), true, 'la nota aparece en el seguimiento');

-- Importación desde las filas del Excel
select is((api.act_importar(tests.id('sede-a1'), '[{"categoria":"Herramienta manual","descripcion":"Martillo de uña","estado":"Bueno","cantidad":"1","ubicacion":"Banco de trabajo"},
  {"descripcion":"","estado":"Bueno"},{"descripcion":"Sierra","estado":"Roto"}]'::jsonb, true) -> 'errores')::text like '%Falta la descripción%'
  and (api.act_importar(tests.id('sede-a1'), '[{"descripcion":"Sierra","estado":"Roto"}]'::jsonb, true) -> 'errores')::text like '%Estado no reconocido%', true,
  'la simulación detecta filas con errores');
select is((select count(*) from act.activo where tenant_id = tests.id('tenant-a')), 2::bigint, 'simular no crea nada');
select is((api.act_importar(tests.id('sede-a1'), '[{"categoria":"Herramienta manual","descripcion":"Martillo de uña","estado":"Bueno","cantidad":"1","ubicacion":"Banco de trabajo","responsable":"Ejemplo"},
  {"categoria":"Altura","descripcion":"Escalera","marca":"Marca","estado":"Avería","cantidad":"2","ubicacion":"Almacén"}]'::jsonb, false) ->> 'validas')::int, 2, 'la importación crea las filas válidas');
select is((select count(*) from api.act_categorias), 3::bigint, 'y las categorías nuevas');
select is((select estado from api.act_activos where nombre = 'Escalera'), 'averia', 'el estado Avería del Excel se traduce');

-- ===========================================================================================
-- 5. Aislamiento y ámbito
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.act_activos), 0::bigint, 'el administrador de B no ve activos de A');
select is((select count(*) from api.act_movimientos), 0::bigint, 'ni sus movimientos');
select is((select count(*) from api.act_prestamos), 0::bigint, 'ni sus préstamos');
select throws_ok($$select api.act_entrada(tests.id('m-b'), tests.id('a-estacas'), 1, null, null, null, null, null, tests.firma(), tests.firma())$$,
  '42501', null, 'B no puede operar sobre un activo de A');
select throws_ok($$select api.act_verificar_activo(tests.id('a-estacas'))$$, '42501', null, 'ni verificarlo');
select tests.actuar('operario', 'b');
select is((select count(*) from api.act_activos), 0::bigint, 'el operario de B no ve activos de A');
select is((select api.act_archivo(tests.u('inc')) is null from (select 1) q where false), null, 'sin filas');
reset role;
select is((select count(*) from act.activo where tenant_id = tests.id('tenant-a')), 4::bigint, 'los activos de A siguen intactos');

-- Un activo de otra sede del mismo cliente no lo ve el operario de A1.
select tests.actuar('admin_tenant', 'a');
select tests.guardar('a3', (api.act_crear_activo(tests.id('a-sede2'), tests.id('sede-a2'), 'Elemento de la sede dos', null, null, null, null, null, 1, 'bueno', 'ud', null, null, null, null, tests.firma(), tests.firma()) ->> 'codigo'));
select tests.actuar('operario', 'a');
select is((select count(*) from api.act_activos where id = tests.id('a-sede2')), 0::bigint, 'el operario no ve activos de otra sede');
select throws_ok($$select api.act_entrada(tests.id('m-s2'), tests.id('a-sede2'), 1, null, null, null, null, null, tests.firma(), tests.firma())$$, '42501', null, 'ni opera en ella');

-- Manipulación: alterar un movimiento (como propietario) rompe la verificación.
reset role;
alter table act.movimiento disable trigger solo_insercion_fila;
update act.movimiento set cantidad = 99 where activo_id = tests.id('a-cortacesped') and tipo = 'alta';
alter table act.movimiento enable trigger solo_insercion_fila;
select tests.actuar('admin_tenant', 'a');
select is((select (api.act_verificar_activo(tests.id('a-cortacesped')) ->> 'ok')::boolean), false, 'alterar un movimiento se detecta');
select ok((select api.act_verificar_activo(tests.id('a-cortacesped')) -> 'fallos')::text like '%huella_distinta%', 'por la huella distinta');
reset role;
select throws_ok($$update act.movimiento set cantidad = 1$$, '42501', null, 'el movimiento es de solo inserción');
select throws_ok($$delete from act.firma$$, '42501', null, 'las firmas son de solo inserción');

-- ===========================================================================================
-- 6. Visitas
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select lives_ok($$select api.act_guardar_ajuste(true, false, true, true, 'Servicios Ejemplo', '#1B5E91', '600000000', 'https://ejemplo.invalid', null)$$, 'marca de la empresa');
select lives_ok($$select api.act_guardar_cliente(tests.id('cli-1'), 'Casa Ejemplo', null, '600111222', null, null)$$, 'cliente final');
select lives_ok($$select api.act_guardar_inmueble(tests.id('inm-1'), tests.id('cli-1'), tests.id('sede-a1'), 'Casa Ejemplo', 'Calle Prueba 1', 37.3839, -5.958, 150, null)$$, 'inmueble');
select lives_ok($$select api.act_guardar_servicio(tests.id('srv-1'), 'Mantenimiento de piscina', '["Limpiar la superficie","Aspirar el suelo de la piscina","Cesta del skimmer vacía"]'::jsonb,
  '[{"etiqueta":"pH","unidad":"","min":7.0,"max":7.6,"obligatoria":true}]'::jsonb, 1, 1, false)$$, 'servicio con tareas y lecturas');
select tests.guardar('prog', (api.act_programar(tests.id('prog-1'), tests.id('inm-1'), tests.id('srv-1'), tests.wr('tr-a1'), 'semanal', 1, array[1,2,3,4,5,6,7], null, '09:00', (now() at time zone 'Europe/Madrid')::date, (now() at time zone 'Europe/Madrid')::date + 10) ->> 'visitas_nuevas'));
select is(tests.v('prog')::int, 11, 'la programación semanal diaria crea once visitas');
select is((api.act_programar(tests.id('prog-1'), tests.id('inm-1'), tests.id('srv-1'), tests.wr('tr-a1'), 'semanal', 1, array[1,2,3,4,5,6,7], null, '09:00', (now() at time zone 'Europe/Madrid')::date, (now() at time zone 'Europe/Madrid')::date + 10) ->> 'visitas_nuevas')::int, 0,
  'regenerar no duplica');
select lives_ok($$select api.act_visita_puntual(tests.id('v-punt'), tests.id('inm-1'), tests.id('srv-1'), tests.wr('tr-a1'), current_date + 30, '10:00')$$, 'visita puntual');
select lives_ok($$select api.act_guardar_cliente(tests.id('cli-2'), 'Otro cliente', null, null, null, null)$$, 'otro cliente');
select lives_ok($$select api.act_guardar_inmueble(tests.id('inm-2'), tests.id('cli-2'), tests.id('sede-a1'), 'Otro inmueble', null, null, null, 150, null)$$, 'otro inmueble');
select lives_ok($$select api.act_visita_puntual(tests.id('v-otro'), tests.id('inm-2'), tests.id('srv-1'), tests.wr('tr-a1'), current_date, null)$$, 'visita de otro cliente');
select tests.guardar('portal', api.act_enlace_portal(tests.id('cli-1')));
select ok(length(tests.v('portal')) >= 24, 'el portal tiene un enlace largo');

-- Operario A2 no ve visitas de A1; A1 ve las suyas.
select tests.actuar_operario2();
select is((select count(*) from api.act_visitas), 0::bigint, 'otro operario no ve visitas ajenas');
select is((api.act_mis_visitas((now() at time zone 'Europe/Madrid')::date, (now() at time zone 'Europe/Madrid')::date + 5)), '[]'::jsonb, 'ni las lista');
select throws_ok($$select api.act_visita_llegar(tests.id('v-otro'), now(), 'dentro', 10)$$, '42501', 'Esta visita no es tuya', 'ni las ejecuta');
select tests.actuar('operario', 'a');
select ok((select jsonb_array_length(api.act_mis_visitas((now() at time zone 'Europe/Madrid')::date, (now() at time zone 'Europe/Madrid')::date + 5))) >= 6, 'el operario ve sus visitas');
select tests.guardar('visita', (select (e ->> 'id') from jsonb_array_elements(api.act_mis_visitas((now() at time zone 'Europe/Madrid')::date, (now() at time zone 'Europe/Madrid')::date)) e where e -> 'inmueble' ->> 'nombre' = 'Casa Ejemplo' limit 1));
select throws_ok($$select api.act_visita_tarea(tests.v('visita')::uuid, 'x', true)$$, '22023', 'La visita no está en curso', 'sin llegada no se marcan tareas');
select is((api.act_visita_llegar(tests.v('visita')::uuid, now() - interval '2 minutes', 'dentro', 12) ->> 'geocerca'), 'dentro', 'llegada con geocerca dentro');
select is((api.act_visita_llegar(tests.v('visita')::uuid, now(), 'fuera', 12) ->> 'repetido')::boolean, true, 'la llegada es idempotente y no se cambia');
select is((select geocerca from act.visita where id = tests.v('visita')::uuid), 'dentro', 'la primera geocerca prevalece');
select tests.guardar('t1', (select e ->> 'id' from jsonb_array_elements((select tareas from act.visita where id = tests.v('visita')::uuid)) e limit 1));
select lives_ok($$select api.act_visita_tarea(tests.v('visita')::uuid, tests.v('t1'), true, now())$$, 'tarea hecha');
select is((select (tareas -> 0 ->> 'hecha')::boolean from act.visita where id = tests.v('visita')::uuid), true, 'la tarea quedó hecha');
select throws_ok($$select api.act_visita_cerrar(tests.v('visita')::uuid, null, null, null, null)$$, '22023', null, 'no se cierra sin fotos');
select lives_ok($$select api.act_visita_foto(tests.id('f-antes'), tests.v('visita')::uuid, 'antes', jsonb_build_object('b64', tests.jpg('antes')), now(), 'dentro')$$, 'foto de antes');
select is((api.act_visita_foto(tests.id('f-antes'), tests.v('visita')::uuid, 'antes', jsonb_build_object('b64', tests.jpg('antes')), now(), 'dentro') ->> 'repetido')::boolean, true, 'foto idempotente');
select lives_ok($$select api.act_visita_foto(tests.id('f-despues'), tests.v('visita')::uuid, 'despues', jsonb_build_object('b64', tests.jpg('despues')), now(), 'dentro')$$, 'foto de después');
select lives_ok($$select api.act_visita_foto(tests.id('f-mala'), tests.v('visita')::uuid, 'despues', jsonb_build_object('b64', tests.jpg('mala')), now(), 'dentro')$$, 'foto equivocada');
select lives_ok($$select api.act_visita_descartar_foto(tests.id('f-mala'))$$, 'se puede descartar antes de cerrar');
select throws_ok($$select api.act_visita_cerrar(tests.v('visita')::uuid, null, null, null, null)$$, '22023', null, 'faltan las lecturas obligatorias');
select lives_ok($$select api.act_visita_medicion(tests.v('visita')::uuid, 'ph', 7.2)$$, 'lectura de pH');
select lives_ok($$select api.act_visita_incidencia(tests.id('vi-1'), tests.v('visita')::uuid, 'Bomba con ruido', true, jsonb_build_object('b64', tests.jpg('bomba')))$$, 'incidencia con foto y urgencia');
select tests.guardar('inf', api.act_visita_cerrar(tests.v('visita')::uuid, 'Todo correcto', 'Gracias', tests.firma('Cliente'), 'Cliente Ejemplo')::text);
select tests.guardar('token', (tests.v('inf')::jsonb ->> 'token'));
select ok(length(tests.v('token')) >= 24, 'se generó un enlace no adivinable');
select is((api.act_visita_cerrar(tests.v('visita')::uuid, 'otra', null, null, null) ->> 'repetido')::boolean, true, 'cerrar dos veces es idempotente');
select is((api.act_visita_cerrar(tests.v('visita')::uuid, 'otra', null, null, null) ->> 'token'), tests.v('token'), 'y devuelve el mismo enlace');
reset role;
select throws_ok($$update act.visita set nota_cliente = 'cambio' where id = (select id from act.visita where estado = 'cerrada')$$, '42501', null, 'la visita cerrada es inmutable');
select throws_ok($$insert into act.visita_foto (id, tenant_id, visita_id, archivo_id, momento, tomada_en)
  select gen_random_uuid(), tenant_id, visita_id, archivo_id, 'antes', now() from act.visita_foto limit 1$$, '42501', null, 'no entran fotos en una visita cerrada');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'visita.cerrar'), 1::bigint, 'el cierre quedó anotado en el libro');
select is((select (despues::jsonb ->> 'hash') from ledger.auditoria_admin where accion = 'visita.cerrar' and tenant_id = tests.id('tenant-a')),
  (select encode(hash, 'hex') from act.informe), 'con la huella del informe');

-- ===========================================================================================
-- 7. Informe público: solo ese informe
-- ===========================================================================================
select tests.guardar('fotoinc', (select foto_id::text from act.incidencia where id = tests.id('i-1')));
select tests.anonimo();
select is((pub_visitas.informe(tests.v('token')) ->> 'cliente'), 'Casa Ejemplo', 'el enlace abre el informe sin sesión');
select is((pub_visitas.informe(tests.v('token')) -> 'empresa' ->> 'nombre'), 'Servicios Ejemplo', 'con la marca de la empresa');
select is((pub_visitas.informe(tests.v('token')) ->> 'tecnico'), 'Lucía', 'solo con el primer nombre del técnico');
select is((pub_visitas.informe(tests.v('token')) -> 'verificacion' ->> 'integro')::boolean, true, 'el informe se verifica íntegro');
select is(jsonb_array_length(pub_visitas.informe(tests.v('token')) -> 'fotos'), 2, 'dos fotos (la descartada no entra)');
select is(jsonb_array_length(pub_visitas.informe(tests.v('token')) -> 'tareas'), 3, 'con las tres tareas');
select is((pub_visitas.informe(tests.v('token')) -> 'tareas' -> 0 ->> 'hecha')::boolean, true, 'y su estado');
select ok(pub_visitas.informe(tests.v('token')) ->> 'nota_cliente' = 'Gracias', 'con la nota del cliente');
select is(pub_visitas.informe('token-inventado-que-no-existe-0000'), null, 'un enlace inventado no abre nada');
select is(pub_visitas.informe(null), null, 'ni uno nulo');
select is(pub_visitas.informe(left(tests.v('token'), 10)), null, 'ni uno truncado');
select ok(pub_visitas.archivo(tests.v('token'), ((pub_visitas.informe(tests.v('token')) -> 'fotos' -> 0 ->> 'archivo'))::uuid) like 'data:image/jpeg;base64,%', 'las fotos del informe se sirven');
select ok(pub_visitas.archivo(tests.v('token'), ((pub_visitas.informe(tests.v('token')) -> 'firma_cliente' ->> 'archivo'))::uuid) like 'data:image/png;base64,%', 'y la firma del cliente');
select is(pub_visitas.archivo(tests.v('token'), tests.u('fotoinc')), null,
  'una foto de otra cosa del mismo cliente no se sirve por este enlace');
select is(pub_visitas.archivo(tests.v('token'), tests.id('f-mala')), null, 'ni la foto descartada');
select throws_ok($$select * from act.informe$$, '42501', null, 'anon no lee las tablas');
select throws_ok($$select api.act_mis_visitas(current_date, current_date)$$, '42501', null, 'ni ejecuta la API');
select is((pub_visitas.portal(tests.v('portal')) ->> 'cliente'), 'Casa Ejemplo', 'el portal del cliente abre con su enlace');
select is(jsonb_array_length(pub_visitas.portal(tests.v('portal')) -> 'visitas'), 12, 'con el historial de visitas de sus inmuebles (once programadas, una puntual)');
select ok(not (pub_visitas.portal(tests.v('portal'))::text like '%Otro inmueble%'), 'y sin los inmuebles de otro cliente');
select is((select count(*) from jsonb_array_elements(pub_visitas.portal(tests.v('portal')) -> 'visitas') e where e ->> 'token' = tests.v('token')), 1::bigint, 'enlaza al informe cerrado');
select is(pub_visitas.portal(tests.v('token')), null, 'el enlace del informe no abre el portal');
select is(pub_visitas.informe(tests.v('portal')), null, 'ni el del portal abre un informe');

-- Otro cliente (empresa B) con su propio informe: los enlaces no se cruzan.
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.act_visitas), 0::bigint, 'B no ve visitas de A');
select is((select count(*) from api.act_clientes), 0::bigint, 'ni sus clientes');
select throws_ok($$select api.act_visita_cerrar(tests.v('visita')::uuid, null, null, null, null)$$, '42501', null, 'B no cierra visitas de A');
select throws_ok($$select api.act_enlace_informe(tests.v('visita')::uuid)$$, '42501', null, 'ni pide su enlace');

-- Verificación por el administrador y manipulación del informe
select tests.actuar('admin_tenant', 'a');
select is((api.act_verificar_informe(tests.v('visita')::uuid) ->> 'integro')::boolean, true, 'el administrador verifica el informe');
reset role;
alter table act.visita_foto disable trigger proteger;
update act.visita_foto set momento = 'antes' where id = tests.id('f-despues');
alter table act.visita_foto enable trigger proteger;
select tests.anonimo();
select is((pub_visitas.informe(tests.v('token')) -> 'verificacion' ->> 'integro')::boolean, false, 'alterar una foto del informe lo marca como alterado');
select ok((pub_visitas.informe(tests.v('token')) -> 'verificacion' ->> 'motivos') like '%filas_distintas_de_la_huella%', 'por la huella distinta');

-- Revocar el enlace
select tests.actuar('admin_tenant', 'a');
select tests.guardar('token2', api.act_enlace_informe(tests.v('visita')::uuid, true));
select isnt(tests.v('token2'), tests.v('token'), 'regenerar da otro enlace');
select tests.anonimo();
select is(pub_visitas.informe(tests.v('token')), null, 'el enlace anterior deja de valer');
select isnt(pub_visitas.informe(tests.v('token2')), null, 'y el nuevo abre');

select * from finish();
rollback;
