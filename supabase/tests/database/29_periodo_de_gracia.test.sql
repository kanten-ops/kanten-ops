-- Periodo de gracia de arranque con cuenta atrás (20270126000100). Cubre estructura (tenant_id, RLS, solo lectura, solo inserción, permisos),
-- marcar la instalación (administrador y plataforma, 72 horas por defecto, de 24 horas a 30 días), el estado efectivo con el reloj del
-- servidor, los avisos a 24 horas, 6 horas y 1 hora (sin duplicados y sin tramos ya pasados), la hora de cada sede (D-101), el
-- vencimiento automático, la puerta que cierra altas de personas y de dispositivos y cambios de configuración sin tocar el fichaje, el acta
-- de aceptación con su rastro, la prórroga y la reapertura de la plataforma con motivo, la configuración por modalidad y el texto del acta,
-- y el aislamiento entre dos clientes. Todo sintético.
begin;
select no_plan();
\ir fixtures/pausas.sql

create function tests.guardar_v(p_n text, p_v text) returns void language sql as $$ insert into tests.k (n, v) values (p_n, p_v) on conflict (n) do update set v = excluded.v $$;

insert into auth.users (id, email) values (tests.id('user-superadmin'), 'superadmin@prueba.invalid'), (tests.id('user-nuevo'), 'nuevo@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('user-superadmin'), null, 'superadmin');
-- Dos clientes más, sin personas, para las pruebas de plazos de la plataforma.
insert into core.tenant (id, nombre) values (tests.id('tenant-c'), 'Empresa simulada C'), (tests.id('tenant-d'), 'Empresa simulada D');

create function tests.sa(p_aal text default 'aal2') returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', tests.id('user-superadmin'), 'role', 'authenticated', 'aal', p_aal,
    'exp', extract(epoch from now())::bigint + 3600, 'ops_rol', 'superadmin')::text, true);
  set local role authenticated;
end $$;

grant usage on schema tests to service_role;
create function tests.servicio() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role": "service_role"}', true);
  set local role service_role;
end $$;
create function tests.msg() returns text language sql immutable as $$
  select 'El periodo de gracia ha vencido: el administrador debe confirmar el acta de aceptación de la instalación para dar de alta personas o dispositivos o cambiar la configuración' $$;

-- Mueve el vencimiento de un cliente a «ahora más el intervalo» (como el propietario de la base: la API no lo permite). Deja el inicio del
-- ciclo antes del vencimiento para respetar la restricción de la tabla.
create function tests.vence(p_t text, p_intervalo interval) returns void language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  v timestamptz := clock_timestamp() + p_intervalo;
begin
  update gracia.periodo set vence_en = v, inicio_ciclo = least(inicio_ciclo, v - interval '1 second') where tenant_id = tests.id(p_t);
end $$;

-- ===========================================================================================
-- 1. Estructura
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'gracia' and c.relkind = 'r'), 7::bigint, 'el esquema gracia tiene siete tablas');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'gracia' and c.relkind = 'r' and c.relname in ('periodo', 'evento', 'aviso', 'acta_aceptacion')
              and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  0::bigint, 'las cuatro tablas de cada empresa llevan tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'gracia' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'toda tabla de gracia tiene RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'gracia' and c.relkind = 'r' and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  0::bigint, 'toda tabla de gracia tiene política');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'gracia' and p.polcmd <> 'r'), 0::bigint, 'las políticas de gracia son solo de lectura');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where n.nspname = 'gracia' and c.relkind = 'r' and has_table_privilege(r, c.oid, p)), 0::bigint, 'nadie de la API escribe en las tablas de gracia');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'service_role']) r
            where n.nspname = 'gracia' and c.relkind = 'r' and has_table_privilege(r, c.oid, 'select')), 0::bigint, 'anon y service_role no leen nada de gracia');
select is((select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'gracia' and t.tgname = 'solo_insercion_fila'), 4::bigint, 'histórico, aceptaciones, textos del acta y cambios de duración son de solo inserción');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'authenticated', 'service_role']) r
            where n.nspname = 'gracia' and has_function_privilege(r, p.oid, 'execute')), 0::bigint, 'ninguna función interna de gracia la ejecuta la API');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and (p.proname like 'gracia\_%' or p.proname like 'plataforma\_gracia\_%') and has_function_privilege('authenticated', p.oid, 'execute')),
  12::bigint, 'authenticated ejecuta las doce funciones de api de la gracia');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'public']) r
            where n.nspname = 'api' and (p.proname like 'gracia\_%' or p.proname like 'plataforma\_gracia\_%') and has_function_privilege(r, p.oid, 'execute')),
  0::bigint, 'anon y public no ejecutan ninguna');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and (p.proname like 'gracia\_%' or p.proname like 'plataforma\_gracia\_%')
              and (not p.prosecdef or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'))), 0::bigint, 'todas son SECURITY DEFINER con search_path fijado');
select is((select count(*) from pg_trigger where tgname = 'a0_gracia' and not tgisinternal), 13::bigint, 'la puerta está en las trece tablas de altas y de configuración');
select is((select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
            where t.tgname = 'a0_gracia' and n.nspname in ('ledger', 'fich') and c.relname <> 'geocerca_sede'), 0::bigint, 'ninguna tabla del libro ni de fichaje lleva puerta');
select is((select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname = 'a0_gracia' and c.relname in ('evento', 'lectura', 'foto', 'firma')), 0::bigint,
  'ni la evidencia');
select is(gracia.programar_mantenimiento(), 'sin_pg_cron', 'sin pg_cron la programación lo dice y no falla (en el servicio alojado queda programada)');
select is((select count(*) from gracia.modalidad where horas = 72), 4::bigint, 'las cuatro modalidades de instalación empiezan en 72 horas');
select is((select count(*) from gracia.acta_texto), 1::bigint, 'hay una versión del acta');
select is((select encode(huella, 'hex') = encode(sha256(convert_to(texto, 'UTF8')), 'hex') from gracia.acta_texto), true, 'con la huella SHA-256 de su texto');
select is((select texto !~ E'[\u2014\u2013]' from gracia.acta_texto), true, 'y sin guiones parentéticos');

-- ===========================================================================================
-- 2. Sin iniciar
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is((api.gracia_estado()) ->> 'estado', 'sin_iniciar', 'una empresa sin instalación marcada no tiene gracia');
select is((select count(*) from jsonb_array_elements(api.gracia_estado() -> 'modalidades') m where (m ->> 'horas')::int = 72), 4::bigint, 'y ve las cuatro modalidades con sus 72 horas');
select is((api.gracia_estado()) ->> 'segundos_restantes', '0', 'sin segundos que contar');
select is((api.gracia_estado()) -> 'acta' ->> 'version', 'acta-instalacion-borrador-1', 'con el acta vigente a la vista');
select lives_ok($$select api.crear_zona(tests.id('sede-a1'), 'Zona sin gracia')$$, 'sin gracia iniciada no se cierra nada');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.gracia_estado()$$, '42501', null, 'el supervisor no ve el estado de la gracia');
select tests.actuar('operario', 'a');
select throws_ok($$select api.gracia_estado()$$, '42501', null, 'ni el operario');
select tests.actuar('dispatcher', 'a');
select throws_ok($$select api.gracia_estado()$$, '42501', null, 'ni el dispatcher');
select tests.anonimo();
select is(tests.intento($$select api.gracia_estado()$$) ~ '^42501', true, 'sin sesión tampoco');
select is(tests.intento($$select api.gracia_marcar_instalado('guiada')$$) ~ '^42501', true, 'ni se marca la instalación');

-- ===========================================================================================
-- 3. Marcar la instalación
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.gracia_marcar_instalado('guiada')$$, '42501', null, 'sin segundo factor no se marca la instalación');
select is((api.gracia_estado()) ->> 'estado', 'sin_iniciar', 'pero sí se lee el estado, que no cambia nada');
select is((api.gracia_estado()) ->> 'puede_actuar', 'false', 'y la respuesta dice que no puede actuar');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.gracia_marcar_instalado('inventada')$$, '22023', null, 'una modalidad que no existe no vale');
select throws_ok($$select api.gracia_marcar_instalado(null)$$, '22023', null, 'ni una vacía');
select throws_ok($$select api.gracia_marcar_instalado('guiada', repeat('x', 501))$$, '22023', null, 'una nota de más de 500 caracteres no vale');
select throws_ok($$select api.gracia_marcar_instalado('guiada', E'nota\nfalsa')$$, '22023', null, 'ni con caracteres de control');
select is((api.gracia_marcar_instalado('guiada', 'Instalación de la sede A1')) ->> 'estado', 'en_gracia', 'el administrador con segundo factor marca la instalación');
select is((api.gracia_estado()) ->> 'horas', '72', 'la gracia dura 72 horas por defecto');
select is((api.gracia_estado()) ->> 'origen', 'administrador', 'con el origen de quien la marcó');
select ok(((api.gracia_estado()) ->> 'segundos_restantes')::int between 259190 and 259200, 'y quedan 72 horas menos lo que tardó la llamada');
select is((select vence_en - instalado_en from gracia.periodo), interval '72 hours', 'el vencimiento es exactamente 72 horas absolutas después de la instalación');
select is((api.gracia_estado() ->> 'umbral_actual'), null, 'con tres días por delante no hay tramo de aviso');
select throws_ok($$select api.gracia_marcar_instalado('guiada')$$, '23505', null, 'marcarla otra vez no la reinicia');
select is((select count(*) from gracia.evento), 1::bigint, 'queda un evento «instalada»');
reset role;
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'gracia.instalada'), 1::bigint, 'y su rastro en la cadena de auditoría');
select tests.actuar('admin_tenant', 'a');
select lives_ok($$select api.crear_zona(tests.id('sede-a1'), 'Zona en gracia')$$, 'durante la gracia se puede crear una zona');
select lives_ok($$select api.crear_sede('Sede en gracia')$$, 'una sede');
select lives_ok($$select api.crear_trabajador('Persona en gracia', tests.id('sede-a1'))$$, 'una persona');
select is((l1.publicar_politica('{"valores": {"tolerancia_salida_min": 30}}')) ->> 'estado', 'publicada', 'y publicar la política');
select tests.guardar_v('cod', (api.crear_invitaciones(array[tests.id('tr-a3')], 14, 'operario') -> 'invitaciones' -> 0 ->> 'codigo'));
select is(tests.v('cod') is not null, true, 'y emitir una invitación');
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'entrada', tests.h('07:00'))) ->> 'estado', 'creado', 'el fichaje funciona como siempre');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$update gracia.periodo set vence_en = now() + interval '1 year'$$, '42501', null, 'el administrador no alarga su propia gracia');
select throws_ok($$insert into gracia.acta_aceptacion (tenant_id, version, huella, ciclo, estado_previo, aceptada_por, resumen)
                    values (tests.id('tenant-a'), 'acta-instalacion-borrador-1', sha256('x'::bytea), 1, 'vencida', tests.id('user-admin_tenant-a'), '{}')$$, '42501', null, 'ni escribe una aceptación a mano');

-- La plataforma marca otras empresas.
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.plataforma_gracia_marcar_instalado(tests.id('tenant-b'), 'completa')$$, '42501', null, 'un administrador de empresa no marca la de otra');
select tests.sa('aal1');
select throws_ok($$select api.plataforma_gracia_marcar_instalado(tests.id('tenant-b'), 'completa')$$, '42501', null, 'la plataforma sin segundo factor tampoco');
select tests.sa();
select throws_ok($$select api.plataforma_gracia_marcar_instalado(tests.id('tenant-c'), 'completa', 23)$$, '22023', null, '23 horas no valen');
select throws_ok($$select api.plataforma_gracia_marcar_instalado(tests.id('tenant-c'), 'completa', 721)$$, '22023', null, '721 horas tampoco');
select throws_ok($$select api.plataforma_gracia_marcar_instalado(gen_random_uuid(), 'completa')$$, '22023', null, 'una empresa que no existe no vale');
select is((api.plataforma_gracia_marcar_instalado(tests.id('tenant-b'), 'completa')) ->> 'horas', '72', 'la plataforma marca B con las horas de su modalidad');
select is((api.plataforma_gracia_marcar_instalado(tests.id('tenant-c'), 'presencial', 24, 'Arranque de un día')) ->> 'horas', '24', 'con el mínimo de 24 horas');
select ok(((api.plataforma_gracia_estado(tests.id('tenant-c'))) ->> 'segundos_restantes')::int between 86390 and 86400, 'que son 86.400 segundos');
select is((api.plataforma_gracia_marcar_instalado(tests.id('tenant-d'), 'completa', 720)) ->> 'horas', '720', 'y con el máximo de 30 días');
select is((api.plataforma_gracia_estado(tests.id('tenant-d')) ->> 'origen'), 'plataforma', 'el origen consta como plataforma');
select throws_ok($$select api.plataforma_gracia_marcar_instalado(tests.id('tenant-b'), 'completa')$$, '23505', null, 'tampoco se reinicia desde la plataforma');
select is((select count(*) from jsonb_array_elements(api.plataforma_gracia_empresas()) e where e ->> 'estado' = 'en_gracia'), 4::bigint, 'la lista de la plataforma tiene cuatro empresas en gracia');
select is((select count(*) from jsonb_array_elements(api.plataforma_gracia_empresas())), 4::bigint, 'y las cuatro empresas');

-- ===========================================================================================
-- 4. Tramo de aviso según lo que queda
-- ===========================================================================================
reset role;
select tests.vence('tenant-a', interval '30 minutes');
select tests.actuar('admin_tenant', 'a');
select is((api.gracia_estado()) ->> 'umbral_actual', '1h', 'con menos de 1 hora, tramo de 1 hora');
reset role; select tests.vence('tenant-a', interval '5 hours'); select tests.actuar('admin_tenant', 'a');
select is((api.gracia_estado()) ->> 'umbral_actual', '6h', 'con menos de 6 horas, tramo de 6 horas');
reset role; select tests.vence('tenant-a', interval '20 hours'); select tests.actuar('admin_tenant', 'a');
select is((api.gracia_estado()) ->> 'umbral_actual', '24h', 'con menos de 24 horas, tramo de 24 horas');
reset role; select tests.vence('tenant-a', interval '30 hours'); select tests.actuar('admin_tenant', 'a');
select is((api.gracia_estado()) ->> 'umbral_actual', null, 'con 30 horas, ninguno');

-- ===========================================================================================
-- 5. Avisos automáticos
-- ===========================================================================================
reset role;
select tests.vence('tenant-a', interval '23 hours');
select is((gracia.mantenimiento()) ->> 'fallos', '0', 'la tarea programada no falla');
select is((select count(*) from gracia.aviso where tenant_id = tests.id('tenant-a')), 1::bigint, 'a 23 horas queda un aviso en la aplicación');
select is((select umbral from gracia.aviso where tenant_id = tests.id('tenant-a')), '24h', 'el de 24 horas');
select is((select count(*) from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'gracia_aviso_24h'), 1::bigint, 'y un correo en cola para el administrador');
select is((select destinatario from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'gracia_aviso_24h'), 'admin_tenant-a@prueba.invalid', 'con su dirección');
select is((select estado from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'gracia_aviso_24h'), 'en_cola', 'listo para enviar cuando haya servidor de correo');
select is((select asunto from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'gracia_aviso_24h'), 'Quedan 24 horas del periodo de gracia de tu empresa', 'con su asunto');
select ok((select cuerpo ~ 'vence el \d\d-\d\d-\d{4} \d\d:\d\d \(Europe/Madrid\)' from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'gracia_aviso_24h'),
  'y el vencimiento en la hora de la sede');
select ok((select cuerpo !~ E'[\u2014\u2013]' from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'gracia_aviso_24h'), 'sin guiones parentéticos');
select is((gracia.mantenimiento()) ->> 'avisos', '0', 'repetir la tarea en el mismo tramo no envía nada más');
select is((select count(*) from gracia.aviso where tenant_id = tests.id('tenant-a')), 1::bigint, 'sin duplicar el aviso');
select is((select count(*) from avisos.cola where tenant_id = tests.id('tenant-a')), 1::bigint, 'ni el correo');
select tests.vence('tenant-a', interval '5 hours');
select gracia.mantenimiento();
select is((select string_agg(umbral, ',' order by umbral) from gracia.aviso where tenant_id = tests.id('tenant-a')), '24h,6h', 'a 5 horas se añade el de 6 horas');
select tests.vence('tenant-a', interval '30 minutes');
select gracia.mantenimiento();
select is((select string_agg(umbral, ',' order by umbral) from gracia.aviso where tenant_id = tests.id('tenant-a')), '1h,24h,6h', 'y a media hora el de 1 hora');
select is((select count(*) from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla like 'gracia\_aviso\_%'), 3::bigint, 'tres correos en cola en total');
select is((select count(*) from gracia.evento where tenant_id = tests.id('tenant-a') and tipo like 'aviso\_%'), 3::bigint, 'y tres avisos en el histórico');
-- Una tarea que llega tarde solo avisa del tramo en que está.
select tests.vence('tenant-d', interval '30 minutes');
select gracia.mantenimiento();
select is((select string_agg(umbral, ',') from gracia.aviso where tenant_id = tests.id('tenant-d')), '1h', 'una empresa con la tarea atrasada recibe solo el aviso de 1 hora');
select is((select count(*) from avisos.cola where tenant_id = tests.id('tenant-d')), 0::bigint, 'sin administradores no hay correo, pero el aviso queda');
select is((select count(*) from gracia.aviso where tenant_id = tests.id('tenant-b')), 0::bigint, 'B, con 72 horas por delante, no recibe nada');
-- Leer un aviso.
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from jsonb_array_elements(api.gracia_estado() -> 'avisos') a where a ->> 'leido_en' is null), 3::bigint, 'el administrador ve tres avisos sin leer');
select is(api.gracia_aviso_leer((select id from gracia.aviso where umbral = '24h')), true, 'marca uno como leído');
select is((select count(*) from jsonb_array_elements(api.gracia_estado() -> 'avisos') a where a ->> 'leido_en' is null), 2::bigint, 'quedan dos');
select tests.actuar('admin_tenant', 'b');
select is(api.gracia_aviso_leer((select id from gracia.aviso where tenant_id = tests.id('tenant-a') limit 1)), false, 'el administrador de B no marca avisos de A');

-- ===========================================================================================
-- 6. La hora de cada sede (D-101)
-- ===========================================================================================
reset role;
select is(gracia.fecha_local(timestamptz '2026-12-10 12:00:00+00', 'Europe/Madrid'), '10-12-2026 13:00 (Europe/Madrid)', 'en invierno Madrid va una hora por delante de UTC');
select is(gracia.fecha_local(timestamptz '2027-07-01 12:00:00+00', 'Europe/Madrid'), '01-07-2027 14:00 (Europe/Madrid)', 'en verano, dos');
select is(gracia.fecha_local(timestamptz '2027-07-01 12:00:00+00', 'Atlantic/Canary'), '01-07-2027 13:00 (Atlantic/Canary)', 'Canarias, una hora menos que Madrid');
select is(gracia.fecha_local(timestamptz '2026-03-29 00:30:00+00', 'Europe/Madrid'), '29-03-2026 01:30 (Europe/Madrid)', 'justo antes del cambio de hora de marzo');
select is(gracia.fecha_local(timestamptz '2026-03-29 01:30:00+00', 'Europe/Madrid'), '29-03-2026 03:30 (Europe/Madrid)', 'y la hora que no existe se salta');
reset role;
update core.sede set zona_horaria = 'Atlantic/Canary', creado_en = now() - interval '1 day' where id = tests.id('sede-a1');
select is(gracia.zona_principal(tests.id('tenant-a')), 'Atlantic/Canary', 'la zona de los textos es la de la sede más antigua');
select tests.actuar('admin_tenant', 'a');
select is((select count(distinct x ->> 'zona_horaria') from jsonb_array_elements(api.gracia_estado() -> 'sedes') x), 2::bigint, 'la pantalla recibe la zona de cada sede');
select is((select (x ->> 'vence_local')::timestamp from jsonb_array_elements(api.gracia_estado() -> 'sedes') x where x ->> 'zona_horaria' = 'Europe/Madrid' limit 1)
        - (select (x ->> 'vence_local')::timestamp from jsonb_array_elements(api.gracia_estado() -> 'sedes') x where x ->> 'zona_horaria' = 'Atlantic/Canary'),
  interval '1 hour', 'con el vencimiento una hora más tarde en la sede de Madrid que en la de Canarias');
select is((api.gracia_estado()) ->> 'zona_principal', 'Atlantic/Canary', 'y la zona principal');
reset role;
update core.sede set zona_horaria = 'Europe/Madrid', creado_en = now() where id = tests.id('sede-a1');

-- ===========================================================================================
-- 7. Vencimiento: la puerta se cierra, el fichaje no
-- ===========================================================================================
select tests.vence('tenant-a', interval '-1 second');
select is((select estado from gracia.periodo where tenant_id = tests.id('tenant-a')), 'en_gracia', 'la tarea todavía no ha pasado: el estado guardado sigue en gracia');
select is(gracia.estado_efectivo(tests.id('tenant-a')), 'vencida', 'pero el estado efectivo ya es vencida, con el reloj del servidor');
select tests.actuar('admin_tenant', 'a');
select is((api.gracia_estado()) ->> 'estado', 'vencida', 'la pantalla del administrador también');
select is((api.gracia_estado()) ->> 'segundos_restantes', '0', 'sin segundos por delante');
-- Altas de personas
select throws_ok($$select api.crear_trabajador('Persona tras vencer', tests.id('sede-a1'))$$, '42501', 'El periodo de gracia ha vencido: el administrador debe confirmar el acta de aceptación de la instalación para dar de alta personas o dispositivos o cambiar la configuración', 'no se da de alta a una persona');
select throws_ok($$select api.crear_invitaciones(array[tests.id('tr-a3')], 14, 'operario')$$, '42501', null, 'ni se emite una invitación');
select throws_ok($$insert into core.rol_usuario (user_id, tenant_id, rol, sedes) values (tests.id('user-nuevo'), tests.id('tenant-a'), 'operario', '{}')$$, '42501', null, 'ni una cuenta con rol');
select tests.servicio();
select is(api.invitacion_canjear(tests.v('cod'), tests.id('user-nuevo')) ->> 'motivo', 'gracia_vencida', 'una invitación ya emitida tampoco se canjea y la respuesta dice por qué');
reset role;
select is((select count(*) from core.rol_usuario where user_id = tests.id('user-nuevo')), 0::bigint, 'sin dejar la cuenta ligada');
select tests.actuar('admin_tenant', 'a');
-- Altas de dispositivos (con el propietario de la base: el disparador cierra también a quien se salta los permisos)
reset role;
select throws_ok($$insert into dispositivos.codigo_alta (tenant_id, selector, verificador_hash, tipo, caduca_en)
                    values (tests.id('tenant-a'), 'ABCD', sha256('v'::bytea), 'kiosco', now() + interval '10 minutes')$$, '42501', tests.msg(), 'no se emite un código de alta de terminal');
select throws_ok($$insert into dispositivos.dispositivo (tenant_id, tipo, clave_publica, huella)
                    values (tests.id('tenant-a'), 'kiosco', decode(repeat('00', 91), 'hex'), sha256('d'::bytea))$$, '42501', tests.msg(), 'ni se registra un terminal');
select throws_ok($$insert into acceso.solicitud_dispositivo (tenant_id, usuario_id, clave_publica, huella, nombre, caduca_en)
                    values (tests.id('tenant-a'), tests.id('user-operario-a'), decode(repeat('00', 91), 'hex'), sha256('d'::bytea), 'Móvil', now() + interval '1 hour')$$, '42501', tests.msg(), 'ni se solicita un dispositivo nuevo');
select tests.actuar('admin_tenant', 'a');
-- Cambios de configuración
select throws_ok($$select api.crear_sede('Sede tras vencer')$$, '42501', null, 'no se crea una sede');
select throws_ok($$select api.crear_zona(tests.id('sede-a1'), 'Zona tras vencer')$$, '42501', null, 'ni una zona');
select throws_ok($$select api.renombrar_zona(tests.id('zona-a1'), 'Otro nombre')$$, '42501', null, 'ni se renombra');
select throws_ok($$select api.editar_sede(tests.id('sede-a1'), 'Sede A1 renombrada', 'Europe/Madrid', null, null, null, 150, 'off')$$, '42501', null, 'ni se edita una sede');
select throws_ok($$select l1.publicar_politica('{"valores": {"tolerancia_salida_min": 20}}')$$, '42501', null, 'ni se publica la política de presencia');
select throws_ok($$select api.fijar_geocerca(tests.id('sede-a1'), 'circulo', null, 40, -3, 100, 'avisar')$$, '42501', null, 'ni la geocerca');
reset role;
select throws_ok($$insert into acceso.ajustes (tenant_id) values (tests.id('tenant-a'))$$, '42501', tests.msg(), 'ni los ajustes de acceso');
select tests.actuar('admin_tenant', 'a');
-- Lo que no se cierra
select tests.actuar('operario', 'a');
select is((tests.f('tr-a1', 'salida', tests.h('16:00'))) ->> 'estado', 'creado', 'el fichaje sigue registrándose con la gracia vencida: la salida de la jornada abierta en gracia');
select is((tests.f('tr-a1', 'entrada', tests.h('07:00', '2026-12-11'))) ->> 'estado', 'creado', 'y la entrada de otro día');
reset role;
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a') and event_type in ('entrada', 'salida')), 3::bigint, 'los tres eventos están en el libro');
select tests.actuar('admin_tenant', 'a');
select lives_ok($$select api.editar_trabajador(tests.id('tr-a3'), null, tests.id('sede-a2'), 'baja')$$, 'dar de baja a una persona sigue permitido');
select lives_ok($$select api.pines_de_sede(tests.id('sede-a1'))$$, 'las lecturas siguen funcionando');
select is((select count(*) from core.trabajador where tenant_id = tests.id('tenant-a')), 4::bigint, 'ningún trabajador se borró');
-- Otra empresa no se entera
select tests.actuar('admin_tenant', 'b');
select lives_ok($$select api.crear_sede('Sede de B con A vencida')$$, 'el administrador de B sigue creando sedes');
select is((api.gracia_estado()) ->> 'estado', 'en_gracia', 'B sigue en su gracia');
-- La tarea materializa el paso a vencida
reset role;
select is((gracia.mantenimiento()) ->> 'vencidas', '1', 'la tarea pasa A a vencida');
select is((select estado from gracia.periodo where tenant_id = tests.id('tenant-a')), 'vencida', 'y queda guardado');
select is((select count(*) from gracia.evento where tenant_id = tests.id('tenant-a') and tipo = 'vencida'), 1::bigint, 'con un evento');
select is((select count(*) from gracia.aviso where tenant_id = tests.id('tenant-a') and umbral = 'vencida'), 1::bigint, 'un aviso en la aplicación');
select is((select count(*) from avisos.cola where tenant_id = tests.id('tenant-a') and plantilla = 'gracia_aviso_vencida'), 1::bigint, 'y un correo en cola');
select ok((select cuerpo like '%se bloquearán las altas nuevas de personas y de dispositivos y los cambios de configuración%' from avisos.cola where plantilla = 'gracia_aviso_vencida' and tenant_id = tests.id('tenant-a')),
  'que explica qué se bloquea');
select is((gracia.mantenimiento()) ->> 'vencidas', '0', 'repetirla no lo duplica');
select is((select count(*) from gracia.evento where tenant_id = tests.id('tenant-a') and tipo = 'vencida'), 1::bigint, 'ni el evento');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'gracia.vencida'), 1::bigint, 'ni la auditoría');
select is((select vencida_en is not null from gracia.periodo where tenant_id = tests.id('tenant-a')), true, 'la fecha del paso consta');

-- ===========================================================================================
-- 8. El acta de aceptación
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.gracia_confirmar_acta('acta-instalacion-borrador-1')$$, '42501', null, 'sin segundo factor no se confirma el acta');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.gracia_confirmar_acta('acta-instalacion-borrador-1')$$, '42501', null, 'el supervisor tampoco');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.gracia_confirmar_acta('otra-version')$$, '22023', null, 'una versión que no es la vigente no vale');
select throws_ok($$select api.gracia_confirmar_acta(null)$$, '22023', null, 'ni una vacía');
select is((api.gracia_confirmar_acta('acta-instalacion-borrador-1')) ->> 'estado', 'aceptada', 'el administrador con segundo factor la confirma');
select is((select count(*) from gracia.acta_aceptacion), 1::bigint, 'queda una aceptación');
select is((select version from gracia.acta_aceptacion), 'acta-instalacion-borrador-1', 'con la versión del texto');
select is((select aceptada_por from gracia.acta_aceptacion), tests.id('user-admin_tenant-a'), 'con quién la confirmó');
select is((select estado_previo from gracia.acta_aceptacion), 'vencida', 'y en qué estado estaba la gracia');
select is((select encode(huella, 'hex') from gracia.acta_aceptacion), (api.gracia_estado() -> 'acta' ->> 'huella'), 'con la huella del texto que vio');
select ok((select aceptada_en between now() - interval '1 minute' and clock_timestamp() + interval '1 minute' from gracia.acta_aceptacion), 'y cuándo');
select is((select resumen ->> 'sedes' from gracia.acta_aceptacion), (select count(*)::text from core.sede where tenant_id = tests.id('tenant-a')), 'el resumen cuenta las sedes que había');
select is((select (resumen ->> 'personas_activas')::int from gracia.acta_aceptacion) >= 3, true, 'las personas activas');
select is((select resumen -> 'modulos' ? 'cuadrantes' from gracia.acta_aceptacion), true, 'y los módulos activos');
reset role;
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'gracia.acta_confirmada'), 1::bigint, 'queda en la cadena de auditoría');
select is((select despues like '%acta-instalacion-borrador-1%' from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'gracia.acta_confirmada'), true, 'con la versión');
select is((select estado from gracia.periodo where tenant_id = tests.id('tenant-a')), 'aceptada', 'la gracia queda aceptada');
select tests.actuar('admin_tenant', 'a');
select is((api.gracia_estado()) ->> 'estado', 'aceptada', 'la pantalla lo dice');
select is((api.gracia_estado()) -> 'aceptacion' ->> 'version', 'acta-instalacion-borrador-1', 'con la aceptación a la vista');
select is((api.gracia_confirmar_acta('acta-instalacion-borrador-1')) ->> 'ya_aceptada', 'true', 'confirmarla otra vez no hace nada');
select is((select count(*) from gracia.acta_aceptacion), 1::bigint, 'ni duplica la fila');
select lives_ok($$select api.crear_sede('Sede tras aceptar')$$, 'con el acta aceptada se vuelve a crear sedes');
select lives_ok($$select api.crear_trabajador('Persona tras aceptar', tests.id('sede-a1'))$$, 'y personas');
select is((select count(*) from gracia.evento where tenant_id = tests.id('tenant-a') and tipo = 'acta_confirmada'), 1::bigint, 'el histórico tiene un solo evento de acta');
reset role;
select throws_ok($$update gracia.acta_aceptacion set ciclo = 9$$, '42501', null, 'la aceptación no se modifica ni siquiera como propietario de la base');
select throws_ok($$delete from gracia.acta_aceptacion$$, '42501', null, 'ni se borra');
select throws_ok($$update gracia.evento set motivo = 'x'$$, '42501', null, 'el histórico tampoco');
select throws_ok($$delete from gracia.evento$$, '42501', null, 'ni se borra');
select throws_ok($$truncate gracia.evento$$, '42501', null, 'ni se vacía');
select is((gracia.mantenimiento()) ->> 'vencidas', '0', 'la tarea ya no toca una gracia aceptada');
select tests.sa();
select throws_ok($$select api.plataforma_gracia_reabrir(tests.id('tenant-a'), 72, 'Reabrir una gracia aceptada')$$, '22023', null, 'una gracia aceptada no se reabre');
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-a'), 24, 'Prorrogar una gracia aceptada')$$, '22023', null, 'ni se prorroga');

-- ===========================================================================================
-- 9. Prórroga y reapertura por la plataforma (con motivo)
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-b'), 24, 'El administrador no prorroga')$$, '42501', null, 'un administrador de empresa no prorroga');
select tests.sa('aal1');
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-b'), 24, 'Sin segundo factor no se prorroga')$$, '42501', null, 'la plataforma sin segundo factor tampoco');
select tests.sa();
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-b'), 24, 'corto')$$, '22023', null, 'un motivo de menos de 10 caracteres no vale');
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-b'), 24, null)$$, '22023', null, 'ni uno vacío');
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-b'), 0, 'Horas de más no hay ninguna')$$, '22023', null, '0 horas no vale');
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-b'), 721, 'Más de 30 días de golpe')$$, '22023', null, 'ni 721');
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-b'), 700, 'Dejaría más de 30 días por delante')$$, '22023', null, 'ni una prórroga que deje más de 30 días por delante');
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-b'), 24, E'motivo\nfalso con salto')$$, '22023', null, 'ni un motivo con caracteres de control');
select throws_ok($$select api.plataforma_gracia_reabrir(tests.id('tenant-b'), 72, 'Todavía está en curso')$$, '22023', null, 'no se reabre una gracia en curso');
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-e'), 24, 'La empresa no existe')$$, '22023', null, 'ni se prorroga una empresa que no existe');
reset role;
select tests.guardar_v('vence_b', (select vence_en::text from gracia.periodo where tenant_id = tests.id('tenant-b')));
select tests.sa();
select is((api.plataforma_gracia_prorrogar(tests.id('tenant-b'), 48, 'Obra retrasada por el cliente')) ->> 'estado', 'en_gracia', 'la plataforma prorroga con motivo');
reset role;
select is((select vence_en - tests.v('vence_b')::timestamptz from gracia.periodo where tenant_id = tests.id('tenant-b')), interval '48 hours', 'el vencimiento se retrasa justo 48 horas');
select is((select ciclo from gracia.periodo where tenant_id = tests.id('tenant-b')), 2, 'y abre un ciclo nuevo');
select is((select motivo from gracia.evento where tenant_id = tests.id('tenant-b') and tipo = 'prorrogada'), 'Obra retrasada por el cliente', 'el motivo queda en el histórico');
select is((select despues like '%Obra retrasada por el cliente%' from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'gracia.prorrogada'), true, 'y en la cadena de auditoría');
select isnt((select actor from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and accion = 'gracia.prorrogada'), tests.id('user-superadmin'), 'con el autor seudonimizado');
-- Vence B: no se prorroga, se reabre.
select tests.vence('tenant-b', interval '-1 second');
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.crear_zona((select id from core.sede where tenant_id = tests.id('tenant-b') limit 1), 'Zona de B tras vencer')$$, '42501', null, 'B vencida no crea zonas');
select tests.sa();
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-b'), 24, 'Ya venció: se reabre')$$, '22023', null, 'una gracia vencida no se prorroga');
select throws_ok($$select api.plataforma_gracia_reabrir(tests.id('tenant-b'), 23, 'Menos de 24 horas no vale')$$, '22023', null, 'ni se reabre con menos de 24 horas');
select throws_ok($$select api.plataforma_gracia_reabrir(tests.id('tenant-b'), 721, 'Más de 30 días no vale')$$, '22023', null, 'ni con más de 30 días');
select throws_ok($$select api.plataforma_gracia_reabrir(tests.id('tenant-b'), 48, 'corto')$$, '22023', null, 'ni sin motivo suficiente');
select is((api.plataforma_gracia_reabrir(tests.id('tenant-b'), 48, 'El cliente confirmó el nuevo plazo')) ->> 'estado', 'en_gracia', 'reabrirla con motivo la devuelve a gracia');
select is((api.plataforma_gracia_estado(tests.id('tenant-b'))) ->> 'ciclo', '3', 'en un ciclo nuevo');
select is((api.plataforma_gracia_estado(tests.id('tenant-b'))) ->> 'horas', '48', 'con las horas pedidas');
select ok(((api.plataforma_gracia_estado(tests.id('tenant-b'))) ->> 'segundos_restantes')::int between 172790 and 172800, 'que cuentan desde ahora');
select tests.actuar('admin_tenant', 'b');
select lives_ok($$select api.crear_zona((select id from core.sede where tenant_id = tests.id('tenant-b') limit 1), 'Zona de B tras reabrir')$$, 'y B vuelve a poder configurar');
select is((select count(*) from gracia.evento where tenant_id = tests.id('tenant-b') and tipo in ('prorrogada', 'reabierta')), 2::bigint, 'el histórico de B tiene la prórroga y la reapertura');
reset role;
select is((select string_agg(tipo, ',' order by id) from gracia.evento where tenant_id = tests.id('tenant-b')), 'instalada,prorrogada,reabierta', 'en su orden');
-- Los avisos se arman de nuevo en cada ciclo.
select tests.vence('tenant-b', interval '23 hours');
select gracia.mantenimiento();
select is((select string_agg(ciclo::text || umbral, ',') from gracia.aviso where tenant_id = tests.id('tenant-b')), '324h', 'el ciclo nuevo vuelve a avisar a 24 horas');
select is((select count(*) from gracia.aviso where tenant_id = tests.id('tenant-b') and ciclo < 3), 0::bigint, 'sin avisos de ciclos anteriores');
-- B confirma el acta con la gracia en curso.
select tests.actuar('admin_tenant', 'b');
select is((api.gracia_confirmar_acta('acta-instalacion-borrador-1')) ->> 'estado', 'aceptada', 'también se puede confirmar el acta antes de que venza');
select is((select estado_previo from gracia.acta_aceptacion where tenant_id = tests.id('tenant-b')), 'en_gracia', 'y consta que la gracia seguía en curso');
reset role;
select is((gracia.mantenimiento()) ->> 'avisos', '0', 'la tarea ya no avisa a B: la cuenta atrás terminó');
select tests.sa();
select throws_ok($$select api.plataforma_gracia_prorrogar(tests.id('tenant-b'), 24, 'Ya está aceptada del todo')$$, '22023', null, 'B aceptada no se prorroga');

-- ===========================================================================================
-- 10. Duración por modalidad y texto del acta
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.plataforma_gracia_modalidad_guardar('guiada', 120, 'Un administrador no cambia plazos')$$, '42501', null, 'un administrador de empresa no cambia la duración de una modalidad');
select throws_ok($$select api.plataforma_gracia_modalidades()$$, '42501', null, 'ni la lee');
select tests.sa();
select is((select count(*) from jsonb_array_elements(api.plataforma_gracia_modalidades() -> 'modalidades')), 4::bigint, 'la plataforma lee las cuatro modalidades');
select throws_ok($$select api.plataforma_gracia_modalidad_guardar('guiada', 23, 'Menos de 24 horas no vale')$$, '22023', null, '23 horas no valen');
select throws_ok($$select api.plataforma_gracia_modalidad_guardar('guiada', 721, 'Más de 30 días no vale')$$, '22023', null, 'ni 721');
select throws_ok($$select api.plataforma_gracia_modalidad_guardar('guiada', 120, 'corto')$$, '22023', null, 'ni sin motivo suficiente');
select throws_ok($$select api.plataforma_gracia_modalidad_guardar('inventada', 120, 'La modalidad no existe')$$, '22023', null, 'ni una modalidad que no existe');
select is((api.plataforma_gracia_modalidad_guardar('guiada', 120, 'Las instalaciones guiadas tardan más')) ->> 'horas_antes', '72', 'cambiar la duración de «guiada» devuelve la anterior');
select is(jsonb_array_length(api.plataforma_gracia_modalidades() -> 'historial'), 1, 'y deja una fila en su histórico');
select is((api.plataforma_gracia_modalidad_guardar('guiada', 96, 'Se ajusta a cuatro días')) ->> 'horas_antes', '120', 'otro cambio, con su anterior');
select is((api.plataforma_gracia_modalidad_guardar('guiada', 120, 'Se vuelve a cinco días')) ->> 'horas_despues', '120', 'y otro');
select is((select string_agg(h ->> 'horas_despues', ',' order by ord desc) from jsonb_array_elements(api.plataforma_gracia_modalidades() -> 'historial') with ordinality x(h, ord)), '120,96,120', 'el histórico guarda todos');
reset role;
select throws_ok($$update gracia.modalidad_historial set motivo = 'x motivo largo'$$, '42501', null, 'el histórico de duraciones es de solo inserción');
-- La empresa nueva toma la duración vigente de su modalidad.
reset role;
insert into core.tenant (id, nombre) values (tests.id('tenant-f'), 'Empresa simulada F');
select tests.sa();
select is((api.plataforma_gracia_marcar_instalado(tests.id('tenant-f'), 'guiada')) ->> 'horas', '120', 'una empresa marcada con «guiada» recibe las 120 horas nuevas');
select is((api.plataforma_gracia_estado(tests.id('tenant-b')) ->> 'horas'), '48', 'y las que ya tenían su plazo no cambian');
select tests.actuar('admin_tenant', 'a');
select is((select (m ->> 'horas')::int from jsonb_array_elements(api.gracia_estado() -> 'modalidades') m where m ->> 'id' = 'guiada'), 120, 'el administrador ve la duración nueva de «guiada»');
select tests.sa();
-- Texto del acta
select throws_ok($$select api.plataforma_gracia_acta_publicar('Mala Version', 'Título del acta', repeat('texto ', 20))$$, '22023', null, 'una versión con mayúsculas y espacios no vale');
select throws_ok($$select api.plataforma_gracia_acta_publicar('acta-instalacion-borrador-2', 'Título', 'corto')$$, '22023', null, 'ni un texto de menos de 50 caracteres');
select throws_ok($$select api.plataforma_gracia_acta_publicar('acta-instalacion-borrador-1', 'Repetida', repeat('texto ', 20))$$, '23505', null, 'ni repetir una versión');
select is((api.plataforma_gracia_acta_publicar('acta-instalacion-borrador-2', 'Acta de aceptación de la instalación, segunda versión', repeat('Texto de la segunda versión del acta. ', 5))) ->> 'version', 'acta-instalacion-borrador-2', 'la plataforma publica una versión nueva');
select is((api.plataforma_gracia_modalidades() -> 'acta' ->> 'version'), 'acta-instalacion-borrador-2', 'que pasa a ser la vigente');
select tests.actuar('admin_tenant', 'a');
select is((api.gracia_estado()) -> 'acta' ->> 'version', 'acta-instalacion-borrador-2', 'el administrador ve la vigente');
select is((api.gracia_estado()) -> 'aceptacion' ->> 'version', 'acta-instalacion-borrador-1', 'pero su aceptación sigue apuntando a la versión que firmó');
reset role;
select is((select count(*) from gracia.acta_texto), 2::bigint, 'las dos versiones se conservan');
select throws_ok($$update gracia.acta_texto set texto = repeat('cambiado ', 10)$$, '42501', null, 'una versión publicada no se edita');

-- ===========================================================================================
-- 11. Aislamiento entre dos clientes
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from gracia.periodo), 1::bigint, 'el administrador de A ve solo su periodo');
select is((select count(distinct tenant_id) from gracia.evento), 1::bigint, 'solo sus eventos');
select is((select count(*) from gracia.aviso where tenant_id <> tests.id('tenant-a')), 0::bigint, 'y ningún aviso de otra empresa');
select is((select count(*) from gracia.acta_aceptacion where tenant_id <> tests.id('tenant-a')), 0::bigint, 'ni aceptación');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from gracia.periodo), 1::bigint, 'el administrador de B ve solo el suyo');
select is((select count(*) from gracia.acta_aceptacion where tenant_id = tests.id('tenant-a')), 0::bigint, 'sin ver la aceptación de A');
select is((api.gracia_estado()) ->> 'ciclo', '3', 'su estado es el suyo');
select tests.actuar('supervisor', 'a');
select is((select count(*) from gracia.periodo), 0::bigint, 'el supervisor no lee la gracia por la tabla');
select tests.actuar('operario', 'a');
select is((select count(*) from gracia.acta_aceptacion), 0::bigint, 'ni el operario la aceptación');
select tests.sa();
select is((select count(*) from gracia.periodo), 0::bigint, 'el superadministrador no lee las tablas de las empresas: usa las funciones de la plataforma');
select is((select count(*) from jsonb_array_elements(api.plataforma_gracia_empresas()) e where e ->> 'estado' = 'aceptada'), 2::bigint, 'y por ellas ve que A y B aceptaron');
select is((api.plataforma_gracia_estado(tests.id('tenant-a')) -> 'aceptacion' ->> 'version'), 'acta-instalacion-borrador-1', 'con el detalle de cada una');
select is(jsonb_array_length(api.plataforma_gracia_modalidades() -> 'historial'), 3, 'el superadministrador lee el histórico de duraciones por la función');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'gracia' and c.relname in ('modalidad', 'modalidad_historial', 'acta_texto') and has_table_privilege('authenticated', c.oid, 'select')), 0::bigint,
  'la configuración de plataforma no se lee por la tabla con ninguna sesión');
select is(tests.intento($$select count(*) from gracia.acta_texto$$) ~ '^42501', true, 'el administrador de una empresa no lee el texto del acta por la tabla: lo recibe con su estado');

select * from finish();
rollback;
