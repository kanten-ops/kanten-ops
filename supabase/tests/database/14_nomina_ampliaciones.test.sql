-- Bloque NOMINA-FIRMA, segunda entrega (20261226000100): planificador del servidor, festivos oficiales por
-- comunidad, plantillas desde contratos, portal del empleado, firma en orden entre varias personas,
-- finiquito parcial y verificación de los perfiles con la documentación del fabricante. Dos clientes, los
-- cuatro roles, RLS y datos sintéticos.
begin;
select no_plan();
\ir fixtures/planificacion.sql

create function tests.h(p text) returns timestamptz language sql immutable as $$ select (p::timestamp) at time zone 'Europe/Madrid' $$;
create function tests.fichar(p_t text, p_tr text, p_tipo text, p_hora timestamptz, p_key text)
returns uuid language plpgsql security definer as $$
declare r jsonb; v_ev uuid := md5('evn:' || p_key)::uuid;
begin
  r := ledger.ingerir(tests.id('tenant-' || p_t), jsonb_build_object('event_id', v_ev, 'origen', 'aparato',
         'device_id', md5('devn:' || p_key)::uuid, 'device_seq', 1, 'device_prev_hash', repeat('0', 64),
         'worker_ref', tests.wr(p_tr), 'event_type', p_tipo, 'schema_version', 1,
         't_wall', to_char(p_hora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 't_mono', 1000,
         'boot_id', md5('bootn')::uuid, 'declared_time_quality', 'anclada', 'declared_metodo', 'qr_dinamico',
         'declared_g_level', 3)::text, null, null, false, null);
  if r ->> 'estado' <> 'creado' then raise exception 'fichaje fallido: %', r; end if;
  return v_ev;
end $$;
create function tests.png() returns text language sql immutable as $$
  select 'iVBORw0KGgoAAAANSUhEUgAAADAAAAAYCAAAAACZliEAAAABlUlEQVR4nGNgYOcTlVHWMrSwd/MNiU7KLCiva+2ZPGvhivXb9h45fenmg+fvvv5h5hKUkFfTNbF28mTgFZFW0jQwt3P1CY5KzMgvq23pnjRzwfJ1W/ccPnXxxv1nb7/8ZuIUEJdT1TG2cvTwD2OQUtTQN7N18Q6KTEjPK61p7po4Y/6ytVt2Hzp54fq9p28+/2Lk4BeTVdE2snRw9wuNSWZQ1zO1cfYKjIhPyy2pbuqcMH3e0jWbdx08cf7a3SevP/3EcDEDyF0B4XGpOcVVjR390+YuWb1p54Hj567eefzq44//bBguZgC5KzYlu6iyob1v6pzFqzbu2H/s7JXbj15++P6PlUcYw8UMIHdlFVbUt/VOmb1o5Ybt+46euXzr4Yv33/6ycAtJKmC4mIGIkERxMQMRIYniYgYiQhLFxQxEhCSKixmICEkUFzMQEZIoLmYgIiRRXMxAREiiuJiBiJBEcTEDESGJ4mIGIkISxcUMRIQkiosZiAhJFBczEBGSKC5mICIkUVzMQERIoriYgYiQRHExANYnMR8EGYVaAAAAAElFTkSuQmCC'::text $$;
-- PDF sintético: lo mínimo que el servidor pide (cabecera %PDF- y al menos 100 bytes). Cada texto da un archivo distinto.
create function tests.pdf(p text) returns text language sql immutable as $$
  select encode(convert_to('%PDF-1.4' || E'\n' || repeat('Documento sintético de prueba. ', 8) || p || E'\n%%EOF', 'UTF8'), 'base64') $$;

create function tests.aud(p_t text, p_accion text) returns bigint language sql stable security definer as $$
  select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-' || p_t) and accion like p_accion $$;

-- ===========================================================================================
-- 1. Estructura de lo nuevo
-- ===========================================================================================
select is((select count(*) from information_schema.tables where table_schema = 'nomina'
            and table_name in ('plantilla', 'documento', 'documento_firmante', 'documento_evento', 'documento_justificante', 'finiquito', 'finiquito_anulacion')),
  7::bigint, 'existen las siete tablas nuevas de nomina');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'nomina' and c.relname in ('plantilla', 'documento', 'documento_firmante', 'documento_evento',
              'documento_justificante', 'finiquito', 'finiquito_anulacion') and c.relrowsecurity), 7::bigint, 'las siete tienen RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'nomina' and c.relname in ('plantilla', 'documento', 'documento_firmante', 'documento_evento',
              'documento_justificante', 'finiquito', 'finiquito_anulacion')
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)), 0::bigint,
  'las siete llevan tenant_id');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'nomina' and c.relname in ('plantilla', 'documento', 'documento_firmante', 'documento_evento',
              'documento_justificante', 'finiquito', 'finiquito_anulacion') and p.polcmd = 'r'), 7::bigint, 'cada una con su política de lectura');
select is(has_column_privilege('authenticated', 'nomina.documento', 'contenido', 'select'), false, 'el PDF no se lee por tabla');
select is(has_column_privilege('authenticated', 'nomina.documento_firmante', 'firma_png', 'select'), false, 'la imagen de la firma no se lee por tabla');
select is(has_column_privilege('authenticated', 'nomina.documento', 'huella', 'select'), true, 'la huella sí');
select is((select count(*) from core.modulo_catalogo where modulo = 'documentos_empleado' and clase = 'funcional' and precio_provisional and precio_mensual_eur = 9.00),
  1::bigint, 'el módulo documentos_empleado está en el catálogo con precio provisional');
select is(has_function_privilege('service_role', 'nomina.ejecutar_tareas(timestamptz)', 'execute'), true, 'el rol de servicio ejecuta el planificador');
select is(has_function_privilege('authenticated', 'nomina.ejecutar_tareas(timestamptz)', 'execute'), false, 'el usuario no ejecuta el planificador directamente');
select is(has_function_privilege('authenticated', 'nomina.programar_tareas(text)', 'execute'), false, 'ni programa tareas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'nomina') and p.prosecdef and not exists (
              select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint,
  'toda función SECURITY DEFINER sigue fijando su search_path');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'api' and c.relkind = 'v' and coalesce(c.reloptions @> array['security_invoker=true'], false) is not true), 0::bigint,
  'toda vista de api sigue siendo security_invoker');

-- ===========================================================================================
-- 2. Puerta de los módulos
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(tests.intento(format($$select api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', %L, 'tipo', 'nomina',
  'titulo', 'Nómina', 'pdf_base64', %L)))$$, tests.wr('tr-a1'), tests.pdf('puerta'))) like '42501:%', true, 'sin el módulo no se publica un documento');
select is(tests.intento($$select api.nomina_plantilla_guardar('Contrato', 'contrato', 'Hola {{nombre}}')$$) like '42501:%', true, 'sin el módulo no se guarda una plantilla');
select is(tests.intento(format($$select api.nomina_finiquito_cerrar(%L, '2026-11-10', 'Fin de contrato')$$, tests.wr('tr-a1'))) like '42501:%', true,
  'sin cierre_nomina no se cierra un finiquito');
select is(tests.intento($$select api.nomina_importar_calendario('ES-MD', 2026, '[{"fecha": "2026-11-02", "nombre": "X"}]', 'BOE-X', array[]::uuid[])$$) like '22023:%'
        or tests.intento($$select api.nomina_importar_calendario('ES-MD', 2026, '[{"fecha": "2026-11-02", "nombre": "X"}]', 'BOE-X', array[]::uuid[])$$) like '42501:%',
  true, 'sin el módulo no se carga un calendario');
select is((api.nomina_finiquito_calcular(tests.wr('tr-a1'), '2026-11-10') ->> 'desde'), '2026-11-01', 'la lectura (el cálculo en vista previa) no pide módulo');

reset role;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), m, true from unnest(array['a', 'b']) t, unnest(array['cierre_nomina', 'firma_hojas', 'documentos_empleado']) m;

-- ===========================================================================================
-- 3. Planificador del servidor
-- ===========================================================================================
select is(nomina.programar_tareas() ->> 'estado', 'sin_pg_cron', 'sin pg_cron instalado, la programación lo dice y no falla');
-- pg_cron simulado: mismo esquema y misma firma que la extensión real (cron.schedule(nombre, cuando, orden)).
create schema cron;
create table cron.job (jobid bigint generated always as identity primary key, jobname text unique, schedule text, command text, active boolean default true);
create function cron.schedule(p_nombre text, p_cuando text, p_orden text) returns bigint language plpgsql as $$
declare v bigint;
begin
  insert into cron.job (jobname, schedule, command) values (p_nombre, p_cuando, p_orden)
  on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning jobid into v;
  return v;
end $$;
select is(nomina.programar_tareas() ->> 'estado', 'programado', 'con pg_cron, programa la tarea');
select is((select command from cron.job where jobname = 'kanten-nomina-tareas'), 'select nomina.ejecutar_tareas()', 'la orden programada es el planificador de nómina');
select is((select schedule from cron.job where jobname = 'kanten-nomina-tareas'), '*/15 * * * *', 'cada quince minutos por defecto');
select is(nomina.programar_tareas('0 * * * *') ->> 'cada', '0 * * * *', 'se puede cambiar la frecuencia');
select is((select count(*) from cron.job where jobname = 'kanten-nomina-tareas'), 1::bigint, 'reprogramar no duplica el trabajo');
select tests.actuar('admin_tenant', 'a');
select is((api.nomina_planificador() ->> 'programado')::boolean, true, 'el administrador ve que está programado');
select is((api.nomina_planificador() ->> 'pg_cron')::boolean, true, 'y que pg_cron existe');
select tests.actuar('supervisor', 'a');
select is(tests.intento($$select api.nomina_planificador()$$) like '42501:%', true, 'el supervisor no ve el estado del planificador');

-- Una hoja enviada deja recordatorios; al pasar los días, el planificador los encola sin que nadie lo pida.
select tests.actuar('admin_tenant', 'a');
select is(jsonb_array_length(api.hoja_crear(array[tests.wr('tr-a1')], '2026-11-02', '2026-11-08', 'semana', 'horas', true,
   jsonb_build_object(tests.wr('tr-a1')::text, 'a1@prueba.invalid')) -> 'creadas'), 1, 'A envía una hoja con correo a tr-a1');
select is((select count(*) from api.hoja_recordatorios where estado = 'pendiente'), 3::bigint, 'quedan tres recordatorios pendientes');
reset role;
select is((nomina.ejecutar_tareas(clock_timestamp() + interval '1 day') -> 'hojas' ->> 'encolados')::int, 0, 'antes de la fecha no se encola nada');
select is((nomina.ejecutar_tareas(clock_timestamp() + interval '3 days') -> 'hojas' ->> 'encolados')::int, 1, 'a los tres días vence el primero');
select is((select count(*) from avisos.cola where plantilla = 'firma_recordatorio' and tenant_id = tests.id('tenant-a')), 1::bigint, 'y queda en la cola de avisos, sin enviarse');
select is((select estado from avisos.cola where plantilla = 'firma_recordatorio'), 'en_cola', 'la cola lo deja «en_cola»');
select is((nomina.ejecutar_tareas(clock_timestamp() + interval '3 days') -> 'hojas' ->> 'encolados')::int, 0, 'ejecutarlo otra vez no repite el aviso');
select is((nomina.ejecutar_tareas(clock_timestamp() + interval '7 days') -> 'hojas' ->> 'encolados')::int, 2, 'a los siete días vencen los otros dos');

-- ===========================================================================================
-- 4. Calendario oficial por comunidad autónoma
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(api.nomina_guardar_comunidad_sede(tests.id('sede-a1'), 'ES-MD'), true, 'A pone la comunidad de la sede A1');
select throws_ok(format($$select api.nomina_guardar_comunidad_sede(%L, 'Madrid')$$, tests.id('sede-a1')), '23514', null, 'la comunidad se valida');
select is((select comunidad from api.nomina_tolerancias where sede_id = tests.id('sede-a1')), 'ES-MD', 'queda registrada aunque no haya tolerancias');
select is(api.nomina_guardar_tolerancia_sede(tests.id('sede-a1'), null, null), true, 'quitar las tolerancias...');
select is((select comunidad from api.nomina_tolerancias where sede_id = tests.id('sede-a1')), 'ES-MD', '...no borra la comunidad');
select is(api.nomina_guardar_festivo(null, tests.id('sede-a1'), '2026-11-09', 'Festivo local a mano', 'dia', 'local') is not null, true, 'A anota un festivo local a mano');
select is(api.nomina_importar_calendario('ES-MD', 2026,
  '[{"fecha": "2026-11-02", "nombre": "Festivo oficial de prueba", "ambito": "autonomico"},
    {"fecha": "2026-11-09", "nombre": "Choca con el local", "ambito": "autonomico"},
    {"fecha": "2026-12-25", "nombre": "Natividad del Señor", "ambito": "nacional"}]',
  'BOE-A-2025-21667', array[tests.id('sede-a1')]) ->> 'insertados', '2', 'la carga inserta los dos festivos nuevos');
select is(api.nomina_importar_calendario('ES-MD', 2026, '[{"fecha": "2026-11-09", "nombre": "Choca con el local"}]', 'BOE-A-2025-21667',
  array[tests.id('sede-a1')]) ->> 'respetados_manuales', '1', 'el festivo puesto a mano se respeta');
select is((select nombre from api.nomina_festivos where fecha = '2026-11-09'), 'Festivo local a mano', 'y no se pisa');
select is((select fuente from api.nomina_festivos where fecha = '2026-11-02'), 'BOE-A-2025-21667', 'cada festivo oficial lleva su fuente');
select is(api.nomina_importar_calendario('ES-MD', 2026, '[{"fecha": "2026-11-02", "nombre": "Renombrado", "ambito": "autonomico"}]',
  'BOE-A-2025-21667', array[tests.id('sede-a1')]) ->> 'actualizados', '1', 'repetir la carga actualiza, no duplica');
select throws_ok(format($$select api.nomina_importar_calendario('ES-MD', 2026, '[{"fecha": "2027-01-01", "nombre": "De otro año"}]', 'BOE-X', array[%L::uuid])$$,
  tests.id('sede-a1')), '22023', null, 'un festivo de otro año se rechaza');
select throws_ok(format($$select api.nomina_importar_calendario('ES-MD', 2026, '[{"fecha": "2026-11-03", "nombre": "X", "ambito": "empresa"}]', 'BOE-X', array[%L::uuid])$$,
  tests.id('sede-a1')), '22023', null, 'un calendario oficial no admite el ámbito «empresa»');
select is(tests.intento(format($$select api.nomina_importar_calendario('ES-MD', 2026, '[{"fecha": "2026-11-03", "nombre": "X"}]', 'BOE-X', array[%L::uuid])$$,
  tests.id('sede-b1'))) like '42501:%', true, 'A no carga un calendario en una sede de B');
select is(tests.aud('a', 'nomina.calendario.importar'), 3::bigint,
  'cada carga queda en la cadena de auditoría');
-- El festivo oficial cuenta en el cálculo: el lunes 2 de noviembre es festivo en la sede A1.
select tests.fichar('a', 'tr-a1', 'entrada', tests.h('2026-11-02 08:00'), 'c1');
select tests.fichar('a', 'tr-a1', 'salida', tests.h('2026-11-02 16:00'), 'c2');
select is(api.nomina_crear_periodo('2026-11-01', '2026-11-30', 'Noviembre 2026') is not null, true, 'A crea el periodo de noviembre');
insert into tests.k values ('per', (select id::text from api.nomina_periodos where etiqueta = 'Noviembre 2026'));
select is((select (l -> 'variables' -> 'minutos' ->> 'festivos')::int from jsonb_array_elements(api.nomina_informe(tests.u('per'), null, tests.wr('tr-a1')) -> 'lineas') l),
  480, 'el lunes festivo del calendario oficial cuenta 480 minutos festivos');
select is(api.nomina_quitar_calendario(2026, array[tests.id('sede-a1')]), 2, 'se puede deshacer la carga: quita los dos festivos de 2026 con fuente (uno repetido se actualizó)');
select is((select count(*) from api.nomina_festivos where sede_id = tests.id('sede-a1')), 1::bigint, 'queda solo el festivo local puesto a mano');
select is((select (l -> 'variables' -> 'minutos' ->> 'festivos')::int from jsonb_array_elements(api.nomina_informe(tests.u('per'), null, tests.wr('tr-a1')) -> 'lineas') l),
  0, 'y sin calendario el lunes deja de ser festivo');

-- ===========================================================================================
-- 5. Plantillas desde contratos
-- ===========================================================================================
select is(api.nomina_guardar_ficha(tests.wr('tr-a1'), 'E-100', 'CC-1', 'horas', null), true, 'A completa la ficha de tr-a1');
select is(api.nomina_plantilla_guardar('Contrato indefinido', 'contrato',
  E'CONTRATO\nEntre {{empresa}} y {{nombre}} (empleado {{codigo_empleado}}, sede {{sede}}).\nSalario pactado: {{salario}}. Firmado el {{fecha}}.',
  'contrato-original.docx', repeat('ab', 32)) ->> 'version', '1', 'A guarda la plantilla creada desde un contrato subido');
select is((select marcadores from api.plantillas where nombre = 'Contrato indefinido' and vigente), array['codigo_empleado', 'empresa', 'fecha', 'nombre', 'salario', 'sede'],
  'los marcadores salen del texto, sin repetidos y ordenados');
select is((select origen_sha256 from api.plantillas where vigente), repeat('ab', 32), 'se guarda la huella del archivo de origen');
insert into tests.k values ('pl1', (select id::text from api.plantillas where vigente));
select is(api.nomina_plantilla_guardar('Contrato indefinido', 'contrato', E'Versión 2 para {{nombre}}') ->> 'version', '2', 'editar crea una versión nueva');
select is((select count(*) from api.plantillas where nombre = 'Contrato indefinido' and vigente), 1::bigint, 'solo la última es vigente');
select is((select version from api.plantillas where vigente), 2, 'la vigente es la dos');
select throws_ok($$select api.nomina_plantilla_guardar('Vacía', 'contrato', '   ')$$, '22023', null, 'una plantilla vacía no se guarda');
select is(jsonb_array_length(api.nomina_plantilla_aplicar(tests.u('pl1'), array[tests.wr('tr-a1')])), 1, 'se puede aplicar una versión anterior');
select is(api.nomina_plantilla_aplicar(tests.u('pl1'), array[tests.wr('tr-a1')]) -> 0 ->> 'texto' like '%empleado E-100, sede Sede A1%', true,
  'los marcadores se sustituyen con la ficha y la sede');
select is(api.nomina_plantilla_aplicar(tests.u('pl1'), array[tests.wr('tr-a1')]) -> 0 ->> 'texto' like '%Empresa simulada A%', true, 'y con el nombre de la empresa');
select is((api.nomina_plantilla_aplicar(tests.u('pl1'), array[tests.wr('tr-a1')]) -> 0 -> 'sin_resolver') @> '["salario"]'::jsonb, true,
  'lo que no se puede resolver se señala y se deja tal cual');
select is(api.nomina_plantilla_aplicar(tests.u('pl1'), array[tests.wr('tr-a1')], '{"salario": "1.500 EUR brutos al mes"}') -> 0 ->> 'texto' like '%Salario pactado: 1.500 EUR brutos al mes.%',
  true, 'los marcadores propios se pasan al aplicar');
reset role;
select throws_ok(format($$update nomina.plantilla set texto = 'cambiado' where id = %L$$, tests.u('pl1')), '42501', null, 'el texto de una plantilla no se reescribe');
select throws_ok(format($$delete from nomina.plantilla where id = %L$$, tests.u('pl1')), '42501', null, 'ni se borra');
select throws_ok(format($$update nomina.plantilla set vigente = true where id = %L$$, tests.u('pl1')), '42501', null, 'ni una retirada vuelve a ser vigente');
select tests.actuar('operario', 'a');
select is(tests.intento($$select api.nomina_plantilla_guardar('Intruso', 'otro', 'x')$$) like '42501:%', true, 'el operario no crea plantillas');
select is((select count(*) from api.plantillas), 0::bigint, 'ni las ve');
select tests.actuar('admin_tenant', 'a');
select is(api.nomina_plantilla_retirar(tests.u('pl1')), false, 'retirar una versión ya no vigente no hace nada');

-- ===========================================================================================
-- 6. Portal del empleado: documentos por persona
-- ===========================================================================================
select is(jsonb_array_length(api.documento_publicar(jsonb_build_array(
  jsonb_build_object('worker_ref', tests.wr('tr-a1'), 'tipo', 'nomina', 'titulo', 'Nómina de noviembre 2026', 'archivo_nombre', 'E-100_2026-11.pdf',
                     'pdf_base64', tests.pdf('nomina-a1'), 'periodo_desde', '2026-11-01', 'periodo_hasta', '2026-11-30'),
  jsonb_build_object('worker_ref', tests.wr('tr-a2'), 'tipo', 'nomina', 'titulo', 'Nómina de noviembre 2026', 'archivo_nombre', 'E-200_2026-11.pdf',
                     'pdf_base64', tests.pdf('nomina-a2')))) -> 'creados'), 2, 'A publica dos nóminas en una sola llamada');
insert into tests.k values ('nom1', (select id::text from api.documentos where worker_ref = tests.wr('tr-a1') and tipo = 'nomina'));
insert into tests.k values ('nom2', (select id::text from api.documentos where worker_ref = tests.wr('tr-a2')));
select is(jsonb_array_length(api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', tests.wr('tr-a1'), 'tipo', 'nomina',
  'titulo', 'Repetida', 'pdf_base64', tests.pdf('nomina-a1')))) -> 'omitidos'), 1, 'el mismo archivo para la misma persona se omite como duplicado');
select throws_ok(format($$select api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', %L, 'tipo', 'nomina', 'titulo', 'Roto',
  'pdf_base64', encode(convert_to(repeat('no soy un pdf ', 20), 'UTF8'), 'base64'))))$$, tests.wr('tr-a1')), '22023', null, 'un archivo que no es PDF se rechaza');
select throws_ok(format($$select api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', %L, 'tipo', 'nomina', 'titulo', 'Huella',
  'pdf_base64', %L, 'sha256', repeat('00', 32))))$$, tests.wr('tr-a1'), tests.pdf('huella')), '22023', null, 'la huella enviada debe coincidir con el archivo');
select throws_ok(format($$select api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', %L, 'tipo', 'nomina', 'titulo', 'Firma',
  'pdf_base64', %L, 'requiere_firma', false, 'firmantes', jsonb_build_array(jsonb_build_object('orden', 1, 'rol', 'trabajador')))))$$,
  tests.wr('tr-a1'), tests.pdf('sinfirma')), '22023', null, 'un documento sin firma no lleva firmantes');
select is((select estado from api.documentos where id = tests.u('nom1')), 'publicado', 'la nómina queda publicada, sin firma');
select is((select tamano > 100 from api.documentos where id = tests.u('nom1')), true, 'con su tamaño');
select is((select count(*) from api.documento_eventos where documento_id = tests.u('nom1') and tipo = 'publicado'), 1::bigint, 'y su evento de publicación');
-- Visibilidad.
select tests.actuar('operario', 'a');
select is((select count(*) from api.documentos), 1::bigint, 'el operario ve solo su nómina');
select is((select visto_en is null from api.documentos), true, 'todavía sin abrir');
select is(api.documento_obtener(tests.u('nom1')) ->> 'es_trabajador', 'true', 'la abre');
select is((select visto_en is not null from api.documentos), true, 'queda el acuse de lectura');
select is((select count(*) from api.documento_eventos where tipo = 'visto'), 1::bigint, 'con su evento');
select is(length(api.documento_obtener(tests.u('nom1')) ->> 'pdf_base64') > 100, true, 'recibe el PDF en base64');
select is(tests.intento(format($$select api.documento_obtener(%L)$$, tests.u('nom2'))) like '42501:%', true, 'no abre la nómina de otra persona');
select is(tests.intento(format($$select api.documento_anular(%L, 'Intento del operario')$$, tests.u('nom1'))) like '42501:%', true, 'ni anula nada');
select is(tests.intento(format($$select api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', %L, 'tipo', 'otro', 'titulo', 'Propio',
  'pdf_base64', %L)))$$, tests.wr('tr-a1'), tests.pdf('propio'))) like '42501:%', true, 'ni publica documentos');
select tests.actuar_operario2();
select is((select count(*) from api.documentos), 1::bigint, 'la otra persona ve solo la suya');
select is((select (api.documento_obtener(tests.u('nom2')) ->> 'es_trabajador')::boolean), true, 'y la abre');
select tests.actuar('supervisor', 'a');
select is((select count(*) from api.documentos where tipo = 'nomina'), 0::bigint, 'el supervisor no ve las nóminas');
select tests.actuar('dispatcher', 'a');
select is((select count(*) from api.documentos), 0::bigint, 'el dispatcher no ve ningún documento');
select tests.actuar('admin_tenant', 'a', 'aal1');
select is((select count(*) from api.documentos), 0::bigint, 'el administrador sin segundo factor tampoco');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from api.documentos), 2::bigint, 'con segundo factor, el administrador ve las dos');
select is((select count(*) from api.documento_eventos where tipo = 'visto'), 2::bigint, 'y los dos acuses de lectura');
reset role;
select throws_ok(format($$update nomina.documento set contenido = decode('255044462d' || repeat('00', 200), 'hex') where id = %L$$, tests.u('nom1')), '42501', null,
  'el archivo de un documento no se reescribe');
select throws_ok(format($$delete from nomina.documento where id = %L$$, tests.u('nom1')), '42501', null, 'un documento no se borra');
select throws_ok(format($$update nomina.documento set visto_en = now() where id = %L$$, tests.u('nom1')), '42501', null, 'la primera lectura no se reescribe');
select throws_ok($$truncate nomina.documento cascade$$, '42501', null, 'ni se vacía la tabla');
select tests.actuar('admin_tenant', 'a');
select is(api.documento_anular(tests.u('nom2'), 'Se publicó a la persona equivocada'), true, 'el administrador anula un documento');
select tests.actuar_operario2();
select is((select count(*) from api.documentos), 0::bigint, 'el documento anulado desaparece para la persona');
select tests.actuar('admin_tenant', 'a');
select is(tests.intento(format($$select api.documento_anular(%L, 'Otra vez anulado')$$, tests.u('nom2'))) like '42501:%', true, 'un documento anulado no se vuelve a anular');

-- ===========================================================================================
-- 7. Firma en orden entre varias personas
-- ===========================================================================================
select is(tests.intento(format($$select api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', %L, 'tipo', 'contrato', 'titulo', 'Sin cuenta',
  'pdf_base64', %L, 'requiere_firma', true)))$$, tests.wr('tr-a3'), tests.pdf('sincuenta'))) like '55000:%', true,
  'quien no tiene cuenta en la app no puede ser firmante');
select is(tests.intento(format($$select api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', %L, 'tipo', 'contrato', 'titulo', 'Firmante malo',
  'pdf_base64', %L, 'requiere_firma', true, 'firmantes', jsonb_build_array(jsonb_build_object('orden', 1, 'rol', 'empresa',
  'usuario_id', %L, 'nombre', 'Un operario')))))$$, tests.wr('tr-a1'), tests.pdf('malo'), tests.id('user-operario-a'))) like '22023:%', true,
  'el firmante de empresa debe ser administrador o supervisor');
select is(tests.intento(format($$select api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', %L, 'tipo', 'contrato', 'titulo', 'Firmante de B',
  'pdf_base64', %L, 'requiere_firma', true, 'firmantes', jsonb_build_array(jsonb_build_object('orden', 1, 'rol', 'empresa',
  'usuario_id', %L, 'nombre', 'Admin de B')))))$$, tests.wr('tr-a1'), tests.pdf('deb'), tests.id('user-admin_tenant-b'))) like '22023:%', true,
  'ni alguien de otro cliente');
-- Contrato con firma en orden: primero la persona, después la empresa.
select is(jsonb_array_length(api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', tests.wr('tr-a1'), 'tipo', 'contrato',
  'titulo', 'Contrato indefinido', 'archivo_nombre', 'contrato-E-100.pdf', 'pdf_base64', tests.pdf('contrato-a1'), 'requiere_firma', true,
  'plantilla_id', tests.u('pl1'),
  'firmantes', jsonb_build_array(
     jsonb_build_object('orden', 1, 'rol', 'trabajador', 'correo', 'a1@prueba.invalid'),
     jsonb_build_object('orden', 2, 'rol', 'empresa', 'usuario_id', tests.id('user-admin_tenant-a'), 'nombre', 'Representante de la empresa A',
                        'correo', 'rep@prueba.invalid'))))) -> 'creados'), 1, 'A publica un contrato con dos firmantes en orden');
insert into tests.k values ('con1', (select id::text from api.documentos where tipo = 'contrato'));
select is((select estado from api.documentos where id = tests.u('con1')), 'pendiente_firma', 'queda pendiente de firma');
select is((select plantilla_version from api.documentos where id = tests.u('con1')), 1, 'con la versión de la plantilla de la que salió');
select is((select count(*) from api.documento_firmantes where documento_id = tests.u('con1')), 2::bigint, 'dos firmantes');
select is((select string_agg(orden::text || rol || turno::text, ',' order by orden) from api.documento_firmantes where documento_id = tests.u('con1')),
  '1trabajadortrue,2empresafalse', 'solo tiene el turno la persona (orden 1)');
select is((select count(*) from api.documento_eventos where documento_id = tests.u('con1') and tipo = 'turno'), 1::bigint, 'se avisó solo al primer turno');
select is((select count(*) from avisos.cola where plantilla = 'firma_turno' and destinatario = 'a1@prueba.invalid'), 1::bigint, 'el aviso del turno está en la cola, sin enviar');
select is((select count(*) from avisos.cola where plantilla = 'firma_turno' and destinatario = 'rep@prueba.invalid'), 0::bigint, 'y al representante todavía no se le avisa');
-- La empresa no puede adelantarse.
select is(api.documento_firmar(array[tests.u('con1')], tests.png()) -> 0 ->> 'motivo', 'turno', 'la empresa no firma antes que la persona');
select is((select estado from api.documentos where id = tests.u('con1')), 'pendiente_firma', 'el documento sigue pendiente');
select is(tests.intento(format($$select api.documento_rechazar(%L, 'No me corresponde aún')$$, tests.u('con1'))) like '55000:%', true, 'ni rechaza antes de su turno');
select tests.actuar('admin_tenant', 'a', 'aal1');
select is(tests.intento(format($$select api.documento_firmar(array[%L::uuid], %L)$$, tests.u('con1'), tests.png())) like '42501:%', true,
  'el administrador sin segundo factor no firma por la empresa');
select tests.actuar_operario2();
select is(tests.intento(format($$select api.documento_firmar(array[%L::uuid], %L)$$, tests.u('con1'), tests.png())) like '42501:%', true, 'otra persona no firma');
select is(tests.intento(format($$select api.documento_obtener(%L)$$, tests.u('con1'))) like '42501:%', true, 'ni lo abre');
select tests.actuar('operario', 'a');
select is(api.documento_firmar(array[tests.u('con1')], 'data:image/png;base64,' || tests.png()) -> 0 ->> 'estado', 'parcial', 'la persona firma y queda una firma pendiente');
select is(api.documento_firmar(array[tests.u('con1')], tests.png()) -> 0 ->> 'motivo', 'ya_firmado', 'no firma dos veces');
select is((select estado from api.documentos where id = tests.u('con1')), 'pendiente_firma', 'el documento espera a la empresa');
select is((select n_firmados from api.documentos where id = tests.u('con1')), 1::bigint, 'una firma de dos');
select throws_ok($$select api.documento_firmar(array[gen_random_uuid()], 'x')$$, '22023', null, 'una firma que no es PNG se rechaza');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from api.documento_eventos where documento_id = tests.u('con1') and tipo = 'turno'), 2::bigint, 'al firmar la persona se avisa al siguiente turno');
select is((select count(*) from avisos.cola where plantilla = 'firma_turno' and destinatario = 'rep@prueba.invalid'), 1::bigint, 'el aviso al representante está en la cola');
select is(api.documento_firmar(array[tests.u('con1')], tests.png()) -> 0 ->> 'estado', 'firmado', 'la empresa firma la segunda y el documento queda firmado');
select is((select estado from api.documentos where id = tests.u('con1')), 'firmado', 'estado firmado');
select is((select firmado_en is not null from api.documentos where id = tests.u('con1')), true, 'con su fecha');
select is((select (hash_firma is not null)::int from api.documento_firmantes where documento_id = tests.u('con1') and orden = 2), 1, 'cada firma tiene su huella');
select is(tests.aud('a', 'nomina.documento.firma'), 2::bigint, 'las dos firmas están selladas en la cadena de auditoría');
select is(api.documento_verificar(tests.u('con1')) ->> 'ok', 'true', 'la verificación recalcula archivo, firmas, sellos y orden');
select is(api.documento_verificar(tests.u('con1')) ->> 'orden_ok', 'true', 'y confirma que nadie firmó antes de su turno');
select is((api.documento_obtener(tests.u('con1')) -> 'firmantes' -> 1 ->> 'hash_prev') = (api.documento_obtener(tests.u('con1')) -> 'firmantes' -> 0 ->> 'hash_firma'), true,
  'la segunda firma encadena con el hash de la primera');
select is((api.documento_obtener(tests.u('con1')) -> 'firmantes' -> 0 ->> 'hash_prev') = (api.documento_obtener(tests.u('con1')) ->> 'huella'), true,
  'y la primera, con la huella del documento');
select is(api.documento_registrar_justificante(tests.u('con1'), repeat('cd', 32)), true, 'el justificante de firmas registra su huella');
select is(api.documento_registrar_justificante(tests.u('con1'), repeat('ef', 32)), true, 'registrarlo otra vez no falla');
select is((select count(*) from nomina.documento_justificante where encode(sha256, 'hex') = repeat('cd', 32)), 1::bigint, 'y solo cuenta el primero');
select tests.actuar('operario', 'a');
select is(api.documento_registrar_justificante(tests.u('con1'), repeat('ab', 32)), true, 'la persona también puede registrarlo');
select is(api.documento_verificar(tests.u('con1')) ->> 'ok', 'true', 'y verificar el documento');
reset role;
select throws_ok(format($$update nomina.documento_firmante set estado = 'pendiente' where documento_id = %L$$, tests.u('con1')), '42501', null, 'una firma dada no se deshace');
select throws_ok(format($$update nomina.documento_firmante set orden = 1 where documento_id = %L and orden = 2$$, tests.u('con1')), '42501', null, 'ni se cambia el orden');
select throws_ok(format($$delete from nomina.documento_firmante where documento_id = %L$$, tests.u('con1')), '42501', null, 'ni se borra un firmante');
select throws_ok(format($$update nomina.documento set estado = 'anulado' where id = %L$$, tests.u('con1')), '42501', null, 'un documento firmado no se modifica');
-- Manipular la firma se detecta: se altera la fila saltándose el disparador y la verificación falla.
alter table nomina.documento_firmante disable trigger proteger;
update nomina.documento_firmante set declaracion = 'Declaración manipulada' where documento_id = tests.u('con1') and orden = 1;
alter table nomina.documento_firmante enable trigger proteger;
select tests.actuar('admin_tenant', 'a');
select is(api.documento_verificar(tests.u('con1')) ->> 'firmas_ok', 'false', 'si alguien manipula una firma, la verificación lo detecta');
select is(api.documento_verificar(tests.u('con1')) ->> 'ok', 'false', 'y el documento deja de verificar');

-- Firmas en paralelo (mismo orden) y rechazo.
select is(jsonb_array_length(api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', tests.wr('tr-a2'), 'tipo', 'anexo',
  'titulo', 'Anexo en paralelo', 'pdf_base64', tests.pdf('anexo-a2'), 'requiere_firma', true,
  'firmantes', jsonb_build_array(
     jsonb_build_object('orden', 1, 'rol', 'trabajador'),
     jsonb_build_object('orden', 1, 'rol', 'empresa', 'usuario_id', tests.id('user-admin_tenant-a'), 'nombre', 'Representante A'),
     jsonb_build_object('orden', 2, 'rol', 'empresa', 'usuario_id', tests.id('user-supervisor-a'), 'nombre', 'Supervisora A'))))) -> 'creados'), 1,
  'A publica un anexo con dos firmantes en paralelo y un tercero después');
insert into tests.k values ('par1', (select id::text from api.documentos where tipo = 'anexo'));
select is((select count(*) from api.documento_firmantes where documento_id = tests.u('par1') and turno), 2::bigint, 'los dos del orden 1 tienen el turno a la vez');
select tests.actuar('supervisor', 'a');
select is((select count(*) from api.documentos where id = tests.u('par1')), 1::bigint, 'el supervisor firmante ve el documento');
select is(api.documento_firmar(array[tests.u('par1')], tests.png()) -> 0 ->> 'motivo', 'turno', 'pero hasta que firmen los dos del orden 1 no le toca');
select tests.actuar('admin_tenant', 'a');
select is(api.documento_firmar(array[tests.u('par1')], tests.png()) -> 0 ->> 'estado', 'parcial', 'la empresa firma primero (el orden entre iguales es libre)');
select tests.actuar_operario2();
select is(api.documento_firmar(array[tests.u('par1')], tests.png()) -> 0 ->> 'faltan', '1', 'la persona firma después y falta una firma');
select tests.actuar('supervisor', 'a');
select is(api.documento_firmar(array[tests.u('par1')], tests.png()) -> 0 ->> 'estado', 'firmado', 'ahora sí firma la supervisora, que cierra el documento');
select tests.actuar('admin_tenant', 'a');
select is(api.documento_verificar(tests.u('par1')) ->> 'ok', 'true', 'la verificación del paralelo es correcta');
-- Rechazo.
select is(jsonb_array_length(api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', tests.wr('tr-a1'), 'tipo', 'certificado',
  'titulo', 'Certificado', 'pdf_base64', tests.pdf('cert'), 'requiere_firma', true))) -> 'creados'), 1, 'un certificado con firma de la persona');
insert into tests.k values ('cer1', (select id::text from api.documentos where tipo = 'certificado'));
select tests.actuar('operario', 'a');
select throws_ok(format($$select api.documento_rechazar(%L, 'no')$$, tests.u('cer1')), '22023', null, 'el motivo del rechazo debe tener al menos cinco caracteres');
select is(api.documento_rechazar(tests.u('cer1'), 'Los datos del certificado no son correctos'), true, 'la persona rechaza el certificado');
select is((select estado from api.documentos where id = tests.u('cer1')), 'rechazado', 'el documento queda rechazado');
select is(api.documento_firmar(array[tests.u('cer1')], tests.png()) -> 0 ->> 'motivo', 'estado_rechazado', 'y ya no se firma');
-- Recordatorios de firma de documentos.
select tests.actuar('admin_tenant', 'a');
select is(jsonb_array_length(api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', tests.wr('tr-a1'), 'tipo', 'comunicado',
  'titulo', 'Comunicado con acuse', 'pdf_base64', tests.pdf('com'), 'requiere_firma', true,
  'firmantes', jsonb_build_array(jsonb_build_object('orden', 1, 'rol', 'trabajador', 'correo', 'a1@prueba.invalid')))))-> 'creados'), 1, 'un comunicado pendiente con correo');
reset role;
select is((nomina.ejecutar_tareas(clock_timestamp() + interval '1 day') -> 'documentos' ->> 'recordados')::int, 0, 'antes de dos días no hay recordatorio');
select is((nomina.ejecutar_tareas(clock_timestamp() + interval '3 days') -> 'documentos' ->> 'recordados')::int, 1, 'a los tres días el planificador recuerda al firmante pendiente');
select is((select count(*) from avisos.cola where plantilla = 'documento_recordatorio'), 1::bigint, 'el recordatorio queda en la cola, sin enviarse');
select is((nomina.ejecutar_tareas(clock_timestamp() + interval '3 days') -> 'documentos' ->> 'recordados')::int, 0, 'no se repite el mismo día');
select is((select count(*) from nomina.documento_evento where tipo = 'recordatorio'), 1::bigint, 'queda su evento');

-- ===========================================================================================
-- 8. Finiquito parcial
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(l4.asignar_saldo(tests.wr('tr-a1'), 'vacaciones', 22) is not null, true, 'A asigna 22 días de vacaciones a tr-a1');
reset role;
insert into nomina.bolsa_horas (tenant_id, worker_ref, minutos, tipo, fecha, motivo, actor)
values (tests.id('tenant-a'), tests.wr('tr-a1'), 120, 'ajuste', '2026-10-31', 'Saldo de prueba', gen_random_uuid());
select tests.actuar('admin_tenant', 'a');
select is(api.nomina_finiquito_calcular(tests.wr('tr-a1'), '2026-11-10') ->> 'desde', '2026-11-01', 'sin periodos cerrados, el tramo empieza el día 1 del mes de la baja');
select is((api.nomina_finiquito_calcular(tests.wr('tr-a1'), '2026-11-10') -> 'variables' -> 'minutos' ->> 'trabajados')::int, 480, 'el tramo trae las variables: 480 minutos del lunes 2');
select is((api.nomina_finiquito_calcular(tests.wr('tr-a1'), '2026-11-10') -> 'saldos' ->> 'vacaciones')::numeric, 22.00, 'y el saldo de vacaciones');
select is((api.nomina_finiquito_calcular(tests.wr('tr-a1'), '2026-11-10') -> 'saldos' ->> 'bolsa_min')::int, 120, 'y el de la bolsa de horas');
select is((select c ->> 'cantidad' from jsonb_array_elements(api.nomina_finiquito_calcular(tests.wr('tr-a1'), '2026-11-10') -> 'conceptos') c
            where c ->> 'codigo' = 'vacaciones_pendientes'), '22.00', 'las vacaciones no disfrutadas son un concepto a favor');
select is((select c ->> 'sentido' from jsonb_array_elements(api.nomina_finiquito_calcular(tests.wr('tr-a1'), '2026-11-10') -> 'conceptos') c
            where c ->> 'codigo' = 'bolsa_horas'), 'a_favor', 'la bolsa positiva también');
select is((select c ->> 'cantidad' from jsonb_array_elements(api.nomina_finiquito_calcular(tests.wr('tr-a1'), '2026-11-10') -> 'conceptos') c
            where c ->> 'codigo' = 'bolsa_horas'), '2.00', 'son dos horas');
select is(api.nomina_finiquito_calcular(tests.wr('tr-a1'), '2026-11-10') -> 'trabajador' ->> 'codigo_empleado', 'E-100', 'lleva el código de empleado de la ficha');
select throws_ok(format($$select api.nomina_finiquito_calcular(%L, '2026-11-10', '2026-01-01')$$, tests.wr('tr-a1')), '22023', null, 'el tramo no pasa de 93 días');
select tests.actuar('supervisor', 'a');
select is(tests.intento(format($$select api.nomina_finiquito_calcular(%L, '2026-11-10')$$, tests.wr('tr-a1'))) like '42501:%', true, 'el supervisor no calcula finiquitos');
select tests.actuar('operario', 'a');
select is(tests.intento(format($$select api.nomina_finiquito_calcular(%L, '2026-11-10')$$, tests.wr('tr-a1'))) like '42501:%', true, 'ni el operario');
select tests.actuar('admin_tenant', 'a');
select throws_ok(format($$select api.nomina_finiquito_cerrar(%L, '2026-11-10', 'x')$$, tests.wr('tr-a1')), '22023', null, 'el motivo de la baja es obligatorio');
select throws_ok(format($$select api.nomina_finiquito_cerrar(%L, '2026-11-10', 'Fin de contrato', null, '[{"sentido": "a_favor", "codigo": "Mal Codigo", "descripcion": "x", "cantidad": 1}]')$$,
  tests.wr('tr-a1')), '22023', null, 'un concepto manual con código no válido se rechaza');
select is(api.nomina_finiquito_cerrar(tests.wr('tr-a1'), '2026-11-10', 'Fin de contrato', null,
  '[{"sentido": "a_favor", "codigo": "liquidacion", "descripcion": "Liquidación pendiente", "cantidad": 1, "unidad": "eur", "importe_eur": 350.25},
    {"sentido": "a_cargo", "codigo": "anticipo", "descripcion": "Anticipo a cuenta", "cantidad": 1, "unidad": "eur", "importe_eur": 100}]') -> 'totales' ->> 'neto_eur',
  '250.25', 'A cierra el finiquito con un concepto a favor y otro a cargo: neto 250,25');
insert into tests.k values ('fin1', (select id::text from api.nomina_finiquitos));
select is((select total_a_favor_eur from api.nomina_finiquitos), 350.25, 'el total a favor');
select is((select total_a_cargo_eur from api.nomina_finiquitos), 100.00, 'y el total a cargo');
select is((select bolsa_liquidada_min from api.nomina_finiquitos), 120, 'se liquidó la bolsa de horas');
select is((api.nomina_bolsa(tests.wr('tr-a1')) -> 0 ->> 'minutos')::int, 0, 'y la bolsa queda a cero');
select is(api.nomina_finiquito_verificar(tests.u('fin1')) ->> 'ok', 'true', 'el finiquito verifica: huella, sello y cadena');
select is((api.nomina_finiquito_obtener(tests.u('fin1')) -> 'snapshot' -> 'conceptos' -> 0 ->> 'codigo') is not null, true, 'se puede leer completo');
select is(tests.intento(format($$select api.nomina_finiquito_cerrar(%L, '2026-11-12', 'Otra vez')$$, tests.wr('tr-a1'))) like '55000:%', true, 'no se cierra un segundo finiquito vigente');
select is(tests.aud('a', 'nomina.finiquito'), 1::bigint, 'el finiquito está sellado en la cadena');
reset role;
select throws_ok(format($$update nomina.finiquito set motivo = 'cambiado' where id = %L$$, tests.u('fin1')), '42501', null, 'un finiquito cerrado no se modifica');
select throws_ok(format($$delete from nomina.finiquito where id = %L$$, tests.u('fin1')), '42501', null, 'ni se borra');
select tests.actuar('admin_tenant', 'a');
select throws_ok(format($$select api.nomina_finiquito_anular(%L, 'ya')$$, tests.u('fin1')), '22023', null, 'anular exige un motivo de cinco caracteres');
select is(api.nomina_finiquito_anular(tests.u('fin1'), 'La baja se retrasó una semana'), true, 'A anula el finiquito');
select is((select anulado from api.nomina_finiquitos), true, 'consta como anulado');
select is((api.nomina_bolsa(tests.wr('tr-a1')) -> 0 ->> 'minutos')::int, 120, 'y la bolsa de horas vuelve a su saldo');
select is(tests.intento(format($$select api.nomina_finiquito_anular(%L, 'Otra vez anulado')$$, tests.u('fin1'))) like '55000:%', true, 'no se anula dos veces');
select is(api.nomina_finiquito_verificar(tests.u('fin1')) ->> 'ok', 'true', 'el anulado sigue verificando su contenido original');
select is(api.nomina_finiquito_cerrar(tests.wr('tr-a1'), '2026-11-12', 'Baja voluntaria', null, '[]', false) ->> 'bolsa_liquidada_min', '0', 'tras anular, se cierra uno nuevo sin tocar la bolsa');
-- Con un periodo cerrado, el tramo empieza después.
select is(jsonb_typeof(api.nomina_cerrar(tests.u('per'), false, null) -> 'version'), 'number', 'A cierra el periodo de noviembre');
select is(api.nomina_finiquito_calcular(tests.wr('tr-a1'), '2026-12-10') ->> 'desde', '2026-12-01', 'con noviembre cerrado, la baja del 10 de diciembre cuenta desde el 1');
select is(tests.intento(format($$select api.nomina_finiquito_calcular(%L, '2026-11-30')$$, tests.wr('tr-a1'))) like '55000:%', true,
  'una baja que cae en lo ya cerrado no tiene tramo que calcular');
select is((api.nomina_finiquito_calcular(tests.wr('tr-a1'), '2026-11-20') -> 'avisos' -> 0 ->> 'tipo'), 'solapa_periodo_cerrado',
  'si el tramo toca un periodo cerrado, lo avisa');

-- ===========================================================================================
-- 9. Perfiles contrastados con el fabricante
-- ===========================================================================================
select is(api.nomina_asegurar_perfiles(), true, 'A pide sus perfiles');
select is((select count(*) from api.nomina_perfiles where plantilla_origen in ('a3innuva', 'a3nom', 'sage', 'contasol') and verificacion ->> 'estado' = 'no_verificado'),
  4::bigint, 'los cuatro perfiles de fabricante constan como no verificados');
select is((select count(*) from api.nomina_perfiles where plantilla_origen in ('a3innuva', 'a3nom', 'sage', 'contasol') and verificado), 0::bigint,
  'y ninguno está marcado como verificado');
select is((select jsonb_array_length(verificacion -> 'fuentes') from api.nomina_perfiles where plantilla_origen = 'a3nom'), 2, 'A3Nom cita las dos páginas del fabricante que se leyeron');
select is((select verificacion -> 'fuentes' -> 0 ->> 'url' like 'https://a3responde.wolterskluwer.com/%' from api.nomina_perfiles where plantilla_origen = 'a3nom'), true,
  'con su dirección');
select is((select jsonb_array_length(verificacion -> 'fuentes') from api.nomina_perfiles where plantilla_origen = 'contasol'), 0, 'ContaSol no tiene fuente del fabricante');
select is((select count(*) from api.nomina_perfiles where plantilla_origen = 'generico' and verificado), 2::bigint, 'los dos genéricos sí valen como verificados');
select is((select verificacion ->> 'leido_el' from api.nomina_perfiles where plantilla_origen = 'sage'), '2026-12-17', 'consta cuándo se leyó');

-- ===========================================================================================
-- 10. Aislamiento: B no ve ni toca nada de A
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.documentos), 0::bigint, 'B no ve los documentos de A');
select is((select count(*) from api.documento_firmantes), 0::bigint, 'ni sus firmantes');
select is((select count(*) from api.documento_eventos), 0::bigint, 'ni sus eventos');
select is((select count(*) from api.plantillas), 0::bigint, 'ni sus plantillas');
select is((select count(*) from api.nomina_finiquitos), 0::bigint, 'ni sus finiquitos');
select is((select count(*) from api.nomina_festivos), 0::bigint, 'ni sus festivos');
select is(tests.intento(format($$select api.documento_obtener(%L)$$, tests.u('con1'))) like '42501:%', true, 'B no abre un documento de A');
select is(tests.intento(format($$select api.documento_verificar(%L)$$, tests.u('con1'))) like '42501:%', true, 'ni lo verifica');
select is(tests.intento(format($$select api.documento_anular(%L, 'Intento ajeno')$$, tests.u('par1'))) like '42501:%', true, 'ni anula uno de A');
select is(tests.intento(format($$select api.documento_firmar(array[%L::uuid], %L)$$, tests.u('par1'), tests.png())) like '42501:%', true, 'ni lo firma');
select is(tests.intento(format($$select api.documento_registrar_justificante(%L, repeat('ab', 32))$$, tests.u('con1'))) like '42501:%', true, 'ni registra su justificante');
select is(tests.intento(format($$select api.nomina_plantilla_aplicar(%L, array[%L::uuid])$$, tests.u('pl1'), tests.wr('tr-b1'))) like '42501:%', true,
  'ni aplica una plantilla de A');
select is(tests.intento(format($$select api.nomina_plantilla_aplicar(%L, array[%L::uuid])$$, tests.u('pl1'), tests.wr('tr-a1'))) like '42501:%', true,
  'ni la aplica a un trabajador de A');
select is(tests.intento(format($$select api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', %L, 'tipo', 'nomina', 'titulo', 'Ajeno',
  'pdf_base64', %L)))$$, tests.wr('tr-a1'), tests.pdf('ajeno'))) like '42501:%', true, 'ni publica un documento a un trabajador de A');
select is(tests.intento(format($$select api.nomina_finiquito_calcular(%L, '2026-11-10')$$, tests.wr('tr-a1'))) like '42501:%', true, 'ni calcula el finiquito de uno de A');
select is(tests.intento(format($$select api.nomina_finiquito_verificar(%L)$$, tests.u('fin1'))) like '42501:%', true, 'ni verifica el finiquito de A');
select is(tests.intento(format($$select api.nomina_finiquito_anular(%L, 'Intento ajeno')$$, tests.u('fin1'))) like '42501:%', true, 'ni lo anula');
select is(api.nomina_plantilla_guardar('Contrato indefinido', 'contrato', 'Plantilla propia de B') ->> 'version', '1', 'B guarda una plantilla con el mismo nombre y empieza en la versión 1');
select is(api.documento_publicar(jsonb_build_array(jsonb_build_object('worker_ref', tests.wr('tr-b1'), 'tipo', 'nomina', 'titulo', 'Nómina B',
  'pdf_base64', tests.pdf('nomina-a1')))) -> 'omitidos', '[]'::jsonb, 'B publica el mismo archivo que A (la huella no cruza clientes)');
select is((select count(*) from api.documentos), 1::bigint, 'y ve solo su documento');
reset role;
select throws_ok(format($$insert into nomina.documento_firmante (tenant_id, documento_id, orden, rol, usuario_id, nombre)
  values (%L, %L, 1, 'empresa', gen_random_uuid(), 'Firmante de B')$$, tests.id('tenant-b'), tests.u('con1')), '23503', null, 'un firmante de B no puede colgar de un documento de A');
select throws_ok(format($$insert into nomina.documento_evento (tenant_id, documento_id, tipo) values (%L, %L, 'visto')$$, tests.id('tenant-b'), tests.u('con1')),
  '23503', null, 'un evento de B no puede colgar de un documento de A');
select throws_ok(format($$insert into nomina.finiquito_anulacion (finiquito_id, tenant_id, motivo, por) values ((select id from nomina.finiquito where tenant_id = %L and id <> %L limit 1), %L, 'Intento ajeno', gen_random_uuid())$$,
  tests.id('tenant-a'), tests.u('fin1'), tests.id('tenant-b')), '23503', null, 'una anulación de B no puede colgar de un finiquito de A');
select is(tests.aud('b', 'nomina.documento%'), 0::bigint,
  'B no tiene firmas de documentos en su cadena');
select is((ledger.verificar_auditoria(tests.id('tenant-a')) ->> 'ok')::boolean and (ledger.verificar_auditoria(tests.id('tenant-b')) ->> 'ok')::boolean, true,
  'las dos cadenas de auditoría siguen íntegras');

select * from finish();
rollback;
