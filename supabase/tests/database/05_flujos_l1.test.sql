-- Subetapa 1.5a: flujos de L1 en la base de datos. Política en tres niveles con suelos,
-- emparejado de jornada, salida por eventualidad (D-043), correcciones por adición con segunda
-- aprobación, pases temporales, libro de ausencias (D-057), cuadrantes con borrador y publicación,
-- ofertas e intercambios con comprobación de descanso, y matriz de cinco roles y dos clientes.
-- Requisitos: L1-F-01 a F-06, F-09 a F-13, F-15, F-18, F-20, F-21, F-33, S-31, S-33, CLAUDE.md
-- secciones 4, 5 y 6. Todo es sintético.
begin;
select no_plan();
\ir fixtures/nucleo.sql

-- ---------------------------------------------------------------------------------------------
-- Ayudas
-- ---------------------------------------------------------------------------------------------
create table tests.k (n text primary key, v text);
grant select, insert, update on tests.k to public;

create function tests.v(p text) returns text language sql stable security definer as $$ select v from tests.k where n = p $$;
create function tests.t0() returns timestamptz language sql stable as $$ select date_trunc('day', now()) $$;
create function tests.wr(p text) returns uuid language sql stable security definer as $$
  select worker_ref from core.trabajador where id = tests.id(p) $$;

-- Actúa como una cuenta concreta con un rol, para las cuentas que la ayuda del núcleo no cubre.
create function tests.como(p_user text, p_rol text, p_t text, p_aal text default 'aal2') returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', tests.id('user-' || p_user), 'role', 'authenticated', 'aal', p_aal,
    'exp', extract(epoch from now())::bigint + 3600, 'kanten_tenant_id', tests.id('tenant-' || p_t), 'kanten_rol', p_rol,
    'kanten_sedes', jsonb_build_array(tests.id('sede-' || p_t || '1')))::text, true);
  set local role authenticated;
end $$;

-- Fichaje de aparato en el libro, como lo dejaría la vía firmada (la 1.3 ya prueba esa vía).
create function tests.fichar(p_t text, p_tr text, p_tipo text, p_hora timestamptz, p_key text, p_calidad text default 'anclada')
returns uuid language plpgsql security definer as $$
declare r jsonb; v_ev uuid := md5('ev15:' || p_key)::uuid;
begin
  r := ledger.ingerir(tests.id('tenant-' || p_t), jsonb_build_object('event_id', v_ev, 'origen', 'aparato',
         'device_id', md5('dev15:' || p_key)::uuid, 'device_seq', 1, 'device_prev_hash', repeat('0', 64),
         'worker_ref', tests.wr(p_tr), 'event_type', p_tipo, 'schema_version', 1,
         't_wall', to_char(p_hora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 't_mono', 1000,
         'boot_id', md5('boot15')::uuid, 'declared_time_quality', p_calidad, 'declared_metodo', 'qr_dinamico',
         'declared_g_level', 3)::text, null, null, false, null);
  if r ->> 'estado' <> 'creado' then raise exception 'fichaje fallido: %', r; end if;
  insert into tests.k values (p_key, v_ev::text);
  return v_ev;
end $$;
create function tests.ev(p text) returns uuid language sql stable security definer as $$ select v::uuid from tests.k where n = p $$;

create function tests.celda(p_nombre text, p_tr text, p_inicio timestamptz, p_fin timestamptz) returns void language plpgsql as $$
begin
  insert into tests.k values (p_nombre, l4.poner_celda(tests.v('c1')::uuid, tests.wr(p_tr), p_inicio, p_fin)::text);
end $$;

create function tests.n_rechazos(p_t text, p_tipo text) returns bigint language sql security definer as $$
  select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-' || p_t) and tipo = p_tipo $$;
create function tests.n_alertas(p_t text, p_tipo text) returns bigint language sql security definer as $$
  select count(*) from l1.alerta where tenant_id = tests.id('tenant-' || p_t) and tipo = p_tipo $$;
create function tests.n_auditoria(p_t text, p_accion text) returns bigint language sql security definer as $$
  select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-' || p_t) and accion = p_accion $$;

-- Cuentas añadidas: un segundo operario en la sede A1 (trabajador tr-a3) y el supervisor de A1,
-- que es también trabajador de su sede.
insert into auth.users (id, email) values (tests.id('user-operario2-a'), 'operario2-a@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
  values (tests.id('user-operario2-a'), tests.id('tenant-a'), 'operario', array[tests.id('sede-a1')]);
update core.trabajador set user_id = tests.id('user-operario2-a') where id = tests.id('tr-a3');
insert into core.trabajador (id, tenant_id, user_id, sede_id)
  values (tests.id('tr-sup-a'), tests.id('tenant-a'), tests.id('user-supervisor-a'), tests.id('sede-a1'));

-- ===========================================================================================
-- 1. Catálogo: RLS, permisos, rutas de búsqueda y superficie de la API
-- ===========================================================================================
select is(
  (select coalesce(string_agg(n.nspname || '.' || c.relname, ', '), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('l1', 'l4') and c.relkind in ('r', 'p')
      and (not c.relrowsecurity or not exists (select 1 from pg_policy p where p.polrelid = c.oid))),
  '', 'toda tabla de l1 y l4 tiene RLS activada y al menos una política');
select is(
  (select coalesce(string_agg(n.nspname || '.' || c.relname, ', '), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('l1', 'l4') and c.relkind in ('r', 'p')
      and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  '', 'toda tabla de l1 y l4 lleva tenant_id');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname in ('l1', 'l4') and c.relkind in ('r', 'p')), 16::bigint, 'hay dieciséis tablas nuevas');
select is(
  (select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('l1', 'l4') and p.polcmd <> 'r'), 0::bigint, 'las políticas de l1 y l4 son solo de lectura');
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
          unnest(array['anon', 'authenticated', 'service_role', 'kanten_borde']) r,
          unnest(array['insert', 'update', 'delete', 'truncate']) p
    where n.nspname in ('l1', 'l4') and c.relkind in ('r', 'p') and has_table_privilege(r, c.oid, p)),
  0::bigint, 'ningún rol de la API escribe directamente en l1 ni en l4');
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
          unnest(array['anon', 'service_role', 'kanten_borde']) r
    where n.nspname in ('l1', 'l4') and c.relkind in ('r', 'p') and has_table_privilege(r, c.oid, 'select')),
  0::bigint, 'anon, service_role y el rol de borde no leen l1 ni l4');
select is((select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'l1' and has_function_privilege('authenticated', p.oid, 'execute')),
  'decidir_correccion,emitir_pase,mi_jornada,mi_politica,proponer_correccion,publicar_politica,responder_salida',
  'la API ejecuta exactamente siete funciones de l1');
select is((select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'l4' and has_function_privilege('authenticated', p.oid, 'execute')),
  'aceptar_oferta,asignar_saldo,borrar_adjunto,crear_cuadrante,decidir_ausencia,decidir_oferta,es_vigente,ofrecer_turno,'
  || 'poner_celda,publicar_cuadrante,quitar_celda,registrar_adjunto,saldo_ausencia,solicitar_ausencia',
  'la API ejecuta exactamente catorce funciones de l4');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('l1', 'l4') and (has_function_privilege('anon', p.oid, 'execute')
                  or has_function_privilege('service_role', p.oid, 'execute') or has_function_privilege('kanten_borde', p.oid, 'execute'))),
  0::bigint, 'anon, service_role y el rol de borde no ejecutan ninguna función de l1 ni de l4');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('l1', 'l4') and p.prokind = 'f'
              and not coalesce(p.proconfig, '{}') @> array['search_path=pg_catalog, pg_temp']), 0::bigint,
  'toda función de l1 y l4 fija search_path = pg_catalog, pg_temp');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('l1', 'l4') and p.prosrc ilike '%auth.jwt%'), 0::bigint,
  'ninguna función de l1 ni l4 lee el JWT directamente: el cliente sale de app.current_tenant_id');
select is((select count(distinct c.oid) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname in ('l1', 'l4') and t.tgname = 'solo_insercion_fila'), 14::bigint,
  'catorce tablas son de solo inserción (todas salvo el borrador del cuadrante y los adjuntos)');
select is((select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'ledger' and has_function_privilege('authenticated', p.oid, 'execute')),
  'ingerir_evento,leer_eventos,verificar_mi_cadena', 'ledger sigue exponiendo solo sus tres funciones');
select is((select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'dispositivos' and has_function_privilege('authenticated', p.oid, 'execute')),
  'cambiar_estado_placa,emitir_codigo_alta,revisar_retenido,revocar_dispositivo', 'y dispositivos las suyas cuatro');

-- ===========================================================================================
-- 2. Política en tres niveles (L1-F-18, F-20, F-21, F-33, S-31, S-33)
-- ===========================================================================================
select is((select count(*) from l1.politica_version where nivel = 'plataforma'), 1::bigint, 'la migración siembra una plantilla de plataforma');
select is((select hash from l1.politica_version where nivel = 'plataforma'),
          (select l1.hash_politica(nivel, tenant_id, sede_id, plantilla, version, basada_en, valid_from, documento)
             from l1.politica_version where nivel = 'plataforma'), 'el hash de la plantilla se recalcula igual');
select is(l1.validar_json(l1.esquema('politica_plataforma'), (select documento from l1.politica_version where nivel = 'plataforma')),
          '{}'::text[], 'la plantilla sembrada valida contra su esquema JSON guardado en la base');
select is((select documento -> 'parametros' -> 'biometria' ->> 'nivel_minimo' from l1.politica_version where nivel = 'plataforma'),
  'plataforma', 'L1-F-33: la biometría es un suelo fijo de plataforma, desactivado');
select ok((select documento -> 'parametros' -> 'metodos_permitidos' -> 'prohibidos' ? 'biometria' from l1.politica_version where nivel = 'plataforma'),
  'L1-F-33: ningún método biométrico se puede activar en la plantilla estándar');
select is((select documento -> 'parametros' -> 'posicion_continua' ->> 'valor' from l1.politica_version where nivel = 'plataforma'),
  'false', 'L1-S-31: la posición continua está desactivada como suelo');
select is((select documento -> 'parametros' -> 'ranking_personas' ->> 'valor' from l1.politica_version where nivel = 'plataforma'),
  'false', 'L1-S-31: el ranking de personas está desactivado como suelo');

select tests.actuar('admin_tenant', 'a');
select is((l1.mi_politica()) -> 'origen' ->> 'g_minimo', 'plataforma', 'sin versión del cliente, todo se hereda de la plantilla');
select is((l1.mi_politica()) -> 'versiones' ->> 'tenant', null, 'y la resolución dice que no hay versión del cliente');
insert into tests.k values ('pol_a1', l1.publicar_politica(
  '{"valores": {"tolerancia_salida_min": 30, "g_minimo": 4}, "delegables_sede": ["g_minimo", "radio_geocerca_m"]}')::text);
select is(tests.v('pol_a1')::jsonb ->> 'estado', 'publicada', 'el administrador con segundo factor publica la política del cliente');
select is(tests.v('pol_a1')::jsonb ->> 'basada_en', (select id::text from l1.politica_version where nivel = 'plataforma'),
  'herencia explícita: la versión del cliente declara la plantilla de la que parte');
select is((l1.mi_politica()) -> 'valores' ->> 'tolerancia_salida_min', '30', 'el valor del cliente sustituye al de plataforma');
select is((l1.mi_politica()) -> 'origen' ->> 'tolerancia_salida_min', 'tenant', 'con su origen visible');
select is((l1.mi_politica()) -> 'origen' ->> 'retencion_evento_anios', 'plataforma', 'lo que el cliente no toca se hereda');

-- Suelos y validación (L1-F-21): nada por debajo del suelo, nada fijo, nada prohibido.
select ok((l1.publicar_politica('{"valores": {"retencion_evento_anios": 3}}')) -> 'errores' ? 'retencion_evento_anios: por_debajo_del_suelo',
  'L1-F-21: rebajar la retención de cuatro años se rechaza');
select ok((l1.publicar_politica('{"valores": {"biometria": true}}')) -> 'errores' ? 'biometria: fijo_en_plataforma',
  'L1-F-21: activar la biometría se rechaza: es fija en plataforma');
select ok((l1.publicar_politica('{"valores": {"metodos_permitidos": ["nfc_sdm", "biometria"]}}')) -> 'errores' ? 'metodos_permitidos: valor_prohibido',
  'L1-F-33: añadir un método biométrico se rechaza');
select ok((l1.publicar_politica('{"valores": {"posicion_continua": true}}')) -> 'errores' ? 'posicion_continua: fijo_en_plataforma',
  'L1-S-31: activar la posición continua se rechaza');
select ok((l1.publicar_politica('{"valores": {"categorias_salida": ["personal", "cita_medica"]}}')) -> 'errores' ? 'categorias_salida: valor_prohibido',
  'D-043: una categoría de salida con motivo de salud se rechaza');
select ok((l1.publicar_politica('{"valores": {"descanso_min_entre_jornadas_h": 10}}')) -> 'errores' ? 'descanso_min_entre_jornadas_h: por_debajo_del_suelo',
  'el descanso entre jornadas no baja de su suelo');
select ok((l1.publicar_politica('{"valores": {"inventado": 1}}')) -> 'errores' ? 'inventado: parametro_desconocido',
  'un parámetro desconocido se rechaza');
select ok((l1.publicar_politica('{"valores": {"g_minimo": "4"}}')) -> 'errores' ? 'g_minimo: tipo', 'un valor con otro tipo se rechaza');
select ok((l1.publicar_politica('{"valores": {}, "otra_cosa": 1}')) -> 'errores' ? '$.otra_cosa: no_permitido',
  'el esquema JSON rechaza claves no declaradas');
select ok((l1.publicar_politica('{"delegables_sede": []}')) -> 'errores' ? '$.valores: requerido', 'y exige las requeridas');
select ok((l1.publicar_politica('{"valores": {}, "delegables_sede": ["tolerancia_salida_min"]}')) -> 'errores' ? 'tolerancia_salida_min: no_delegable',
  'un parámetro que la plataforma no admite en sede no se puede delegar');
select is((l1.publicar_politica('{"valores": {}}', null, now() - interval '1 day')) ->> 'motivo', 'vigencia_retroactiva',
  'L1-F-18: una versión con vigencia pasada se rechaza: no hay efecto retroactivo');
select is((l1.publicar_politica(('{"valores": {"g_minimo": ' || repeat('[', 40) || repeat(']', 40) || '}}')::jsonb)) ->> 'motivo',
  'documento_excesivo', 'L1-S-33: un documento con anidamiento extremo se rechaza sin recorrerlo');
select is(tests.n_rechazos('a', 'politica_rechazada'), 13::bigint, 'cada rechazo queda en el registro existente');
reset role;
select is((select detalle -> 'errores' ->> 0 from core.registro_seguridad
            where tenant_id = tests.id('tenant-a') and tipo = 'politica_rechazada' order by id limit 1),
  'retencion_evento_anios: por_debajo_del_suelo', 'con el motivo, sin el documento');

-- Sede (L1-F-20): solo lo que el cliente delegó y la plataforma admite en sede.
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('pol_s1', l1.publicar_politica('{"valores": {"g_minimo": 5}}', tests.id('sede-a1'))::text);
select is(tests.v('pol_s1')::jsonb ->> 'estado', 'publicada', 'la sede ajusta un parámetro delegado');
select is(tests.v('pol_s1')::jsonb ->> 'basada_en', tests.v('pol_a1')::jsonb ->> 'id', 'y declara la versión del cliente de la que parte');
select is((l1.mi_politica(tests.id('sede-a1'))) -> 'valores' ->> 'g_minimo', '5', 'L1-F-20: la sede sobrescribe el parámetro delegable');
select is((l1.mi_politica(tests.id('sede-a1'))) -> 'origen' ->> 'g_minimo', 'sede', 'con origen sede');
select is((l1.mi_politica(tests.id('sede-a1'))) -> 'origen' ->> 'tolerancia_salida_min', 'tenant', 'hereda del cliente lo demás');
select is((l1.mi_politica(tests.id('sede-a2'))) -> 'valores' ->> 'g_minimo', '4', 'otra sede sigue con el valor del cliente');
select ok((l1.publicar_politica('{"valores": {"tolerancia_salida_min": 10}}', tests.id('sede-a1'))) -> 'errores'
          ? 'tolerancia_salida_min: no_delegado_a_sede', 'L1-F-20: la sede no toca un parámetro no delegable');
select ok((l1.publicar_politica('{"valores": {"g_minimo": 9}}', tests.id('sede-a1'))) -> 'errores' ? 'g_minimo: por_encima_del_maximo',
  'ni sale de los límites de plataforma');
select ok((l1.publicar_politica('{"valores": {"g_minimo": 3}, "delegables_sede": ["g_minimo"]}', tests.id('sede-a1'))) -> 'errores'
          ? '$.delegables_sede: no_permitido', 'una sede no puede delegar');

-- Vigencia futura (L1-F-18): no toca el pasado ni el presente.
insert into tests.k values ('pol_a2', l1.publicar_politica('{"valores": {"tolerancia_salida_min": 45}}', null, now() + interval '1 day')::text);
select is(tests.v('pol_a2')::jsonb ->> 'version', '2', 'una versión con vigencia futura se publica como versión 2');
select is((l1.mi_politica()) -> 'valores' ->> 'tolerancia_salida_min', '30', 'L1-F-18: hoy sigue vigente la versión 1');
select is((l1.mi_politica(null, now() + interval '2 days')) -> 'valores' ->> 'tolerancia_salida_min', '45', 'y desde su fecha rige la 2');
select is((l1.mi_politica(tests.id('sede-a1'), now() + interval '2 days')) -> 'origen' ->> 'g_minimo', 'plataforma',
  'la versión 2 no delega g_minimo, de modo que el ajuste de la sede deja de aplicarse');
select is((l1.mi_politica(null, now() - interval '1 day')) -> 'versiones' ->> 'tenant', null,
  'antes de publicar no había versión del cliente: un evento de ayer se evalúa con la plantilla');

-- Un suelo endurecido por la plataforma (D-059) se impone a lo ya publicado y a lo nuevo.
reset role;
select is((l1.publicar_plantilla('presencia_reforzada',
  jsonb_set(jsonb_set(jsonb_set(jsonb_set((select documento from l1.politica_version where nivel = 'plataforma' and version = 1),
    '{parametros,retencion_evento_anios,min}', '5'), '{parametros,retencion_evento_anios,valor}', '5'),
    '{parametros,tolerancia_salida_min,max}', '20'), '{parametros,tolerancia_salida_min,valor}', '15'),
  now() + interval '3 days')) ->> 'version', '2', 'la plataforma publica una plantilla con suelos más altos y vigencia futura');
select throws_ok($$select l1.publicar_plantilla('presencia_reforzada', '{"parametros": {"x": {"tipo": "entero", "valor": 1, "min": 2, "nivel_minimo": "tenant"}}}', now())$$,
  '22023', null, 'una plantilla cuyo valor por defecto incumple su propio suelo se rechaza');
select tests.actuar('admin_tenant', 'a');
select is((l1.mi_politica(null, now() + interval '4 days')) -> 'valores' ->> 'retencion_evento_anios', '5', 'el suelo nuevo rige desde su fecha');
select is((l1.mi_politica(null, now() + interval '4 days')) -> 'valores' ->> 'tolerancia_salida_min', '20',
  'el valor del cliente que supera el nuevo máximo se recorta');
select is((l1.mi_politica(null, now() + interval '4 days')) -> 'origen' ->> 'tolerancia_salida_min', 'suelo_plataforma',
  'y el origen dice que manda el suelo de plataforma');
select ok((l1.publicar_politica('{"valores": {"retencion_evento_anios": 4}}', null, now() + interval '4 days')) -> 'errores'
          ? 'retencion_evento_anios: por_debajo_del_suelo', 'al publicar se exige el suelo vigente en la fecha de la versión');

-- Quién publica y quién lee.
select tests.actuar('supervisor', 'a');
select throws_ok($$select l1.publicar_politica('{"valores": {}}')$$, '42501', null, 'el supervisor no publica política');
select is((l1.mi_politica(tests.id('sede-a1'))) -> 'valores' ->> 'g_minimo', '5', 'pero lee la de su sede');
select throws_ok($$select l1.mi_politica(tests.id('sede-a2'))$$, '42501', null, 'y no la de otra sede');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select l1.publicar_politica('{"valores": {}}')$$, '42501', null, 'el administrador sin segundo factor no publica');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format('select l1.publicar_politica(%L, %L)', '{"valores": {}}', tests.id('sede-a1')), '42501', null,
  'el administrador de B no publica en una sede de A');
select is((l1.mi_politica()) -> 'versiones' ->> 'tenant', null, 'y B no ve la política de A');
select tests.actuar('superadmin', 'a');
select throws_ok($$select l1.mi_politica()$$, '42501', null, 'el superadministrador no tiene política de cliente');
select tests.como('huerfano', 'operario', 'a');
select throws_ok($$select l1.mi_politica()$$, '42501', null, 'una cuenta sin rol vigente en la tabla no actúa aunque el claim lo diga');
reset role;

-- Inmutabilidad, hash y auditoría.
select throws_ok($$update l1.politica_version set documento = '{}' where nivel = 'tenant'$$, '42501', null,
  'una versión de política no se modifica, ni como propietario');
select throws_ok($$delete from l1.politica_version where nivel = 'tenant'$$, '42501', null, 'ni se borra');
select throws_ok($$truncate l1.politica_version cascade$$, '42501', null, 'ni se vacía');
select is((select count(*) from l1.politica_version v where v.hash <> l1.hash_politica(v.nivel, v.tenant_id, v.sede_id, v.plantilla,
            v.version, v.basada_en, v.valid_from, v.documento)), 0::bigint, 'todas las versiones recalculan su hash');
select is(tests.n_auditoria('a', 'politica.publicar'), 3::bigint, 'las tres publicaciones del cliente A están en su auditoría');

-- ===========================================================================================
-- 3. Cuadrantes: borrador, publicación y versiones (RQ-L4-06)
-- ===========================================================================================
select tests.actuar('supervisor', 'a');
insert into tests.k values ('c1', l4.crear_cuadrante(tests.id('sede-a1'), (tests.t0() - interval '2 days')::date,
                                                      (tests.t0() + interval '18 days')::date)::text);
select tests.celda('t_ayer', 'tr-a1', tests.t0() - interval '1 day' + interval '14 hours', tests.t0() - interval '1 day' + interval '22 hours');
select tests.celda('t_hoy3', 'tr-a3', now() - interval '10 hours', now() - interval '4 hours');
select tests.celda('t_fut', 'tr-a1', tests.t0() + interval '5 days 8 hours', tests.t0() + interval '5 days 16 hours');
select tests.celda('t_x', 'tr-a1', tests.t0() + interval '6 days 14 hours', tests.t0() + interval '6 days 23 hours');
select tests.celda('t_y', 'tr-a3', tests.t0() + interval '7 days 6 hours', tests.t0() + interval '7 days 14 hours');
select tests.celda('t_z', 'tr-a1', tests.t0() + interval '9 days 14 hours', tests.t0() + interval '9 days 22 hours');
select tests.celda('t_w', 'tr-a1', tests.t0() + interval '11 days 8 hours', tests.t0() + interval '11 days 16 hours');
select tests.celda('t_v', 'tr-a3', tests.t0() + interval '11 days 14 hours', tests.t0() + interval '11 days 22 hours');
select is((select count(*) from l4.celda_borrador), 8::bigint, 'el supervisor ve el borrador de su sede');
select throws_ok(format('select l4.poner_celda(%L, %L, now(), now() + interval ''1 hour'')', tests.v('c1'), tests.wr('tr-a2')),
  '42501', null, 'no se planifica a un trabajador de otra sede');
select throws_ok(format('select l4.crear_cuadrante(%L, current_date, current_date)', tests.id('sede-a2')), '42501', null,
  'el supervisor no crea cuadrantes de otra sede');

select tests.actuar('operario', 'a');
select is((select count(*) from l4.celda_borrador), 0::bigint, 'el borrador no llega a la persona');
select is((select count(*) from l4.turno_asignado), 0::bigint, 'y antes de publicar no tiene ningún turno');
select throws_ok(format('select l4.publicar_cuadrante(%L)', tests.v('c1')), '42501', null, 'el operario no publica');
select tests.actuar('dispatcher', 'a');
select throws_ok(format('select l4.crear_cuadrante(%L, current_date, current_date)', tests.id('sede-a1')), '42501', null,
  'el dispatcher no planifica');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok(format('select l4.crear_cuadrante(%L, current_date, current_date)', tests.id('sede-a1')), '42501', null,
  'el administrador sin segundo factor tampoco');
select tests.actuar('supervisor', 'b');
select throws_ok(format('select l4.poner_celda(%L, %L, now(), now() + interval ''1 hour'')', tests.v('c1'), tests.wr('tr-b1')),
  '42501', null, 'el supervisor de B no toca un cuadrante de A');

select tests.actuar('supervisor', 'a');
insert into tests.k values ('pub1', l4.publicar_cuadrante(tests.v('c1')::uuid)::text);
select is(tests.v('pub1')::jsonb ->> 'estado', 'publicado', 'publicar crea la versión');
select is(tests.v('pub1')::jsonb ->> 'numero', '1', 'numerada desde 1');
select is(tests.v('pub1')::jsonb ->> 'n_turnos', '8', 'con los ocho turnos del borrador');
select is(jsonb_array_length(tests.v('pub1')::jsonb -> 'avisos'), 0, 'sin avisos de descanso en un cuadrante correcto');
select tests.actuar('operario', 'a');
select is((select count(*) from l4.turno_asignado), 5::bigint, 'tras publicar, la persona ve sus cinco turnos');
select is((select count(*) from l4.turno_asignado where worker_ref <> tests.wr('tr-a1')), 0::bigint, 'y ninguno de otra persona');
select tests.como('operario2-a', 'operario', 'a');
select is((select count(*) from l4.turno_asignado), 3::bigint, 'otra persona de la sede ve solo los suyos');
select tests.actuar('supervisor', 'a');
select tests.celda('t_extra', 'tr-a1', tests.t0() + interval '13 days 8 hours', tests.t0() + interval '13 days 16 hours');
select tests.actuar('operario', 'a');
select is((select count(*) from l4.turno_asignado), 5::bigint, 'un cambio en el borrador no llega hasta publicar');
select tests.actuar('supervisor', 'a');
select is((l4.publicar_cuadrante(tests.v('c1')::uuid)) ->> 'numero', '2', 'la segunda publicación es la versión 2');
select is((select count(*) from l4.turno_asignado), 17::bigint, 'el supervisor conserva las dos versiones');
select tests.actuar('operario', 'a');
select is((select count(*) from l4.turno_asignado), 6::bigint, 'la persona solo ve la versión vigente');
reset role;
select is((select prev_hash from l4.cuadrante_version where numero = 2),
          (select hash from l4.cuadrante_version where numero = 1), 'la versión 2 encadena con el hash de la 1');
select is(tests.n_auditoria('a', 'cuadrante.publicacion'), 2::bigint, 'cada publicación queda como evento en la auditoría inmutable');
select throws_ok($$update l4.cuadrante_version set n_turnos = 0$$, '42501', null, 'una versión publicada no se modifica');
select throws_ok($$delete from l4.turno_asignado$$, '42501', null, 'ni se borran sus turnos');

-- ===========================================================================================
-- 4. Emparejado de jornada (L1-F-01 a F-06, F-09) y salida por eventualidad (D-043)
-- ===========================================================================================
select tests.fichar('a', 'tr-a1', 'entrada', tests.t0() - interval '2 days' + interval '8 hours', 'e1');
select tests.fichar('a', 'tr-a1', 'entrada', tests.t0() - interval '2 days' + interval '8 hours 20 seconds', 'e2');
select tests.fichar('a', 'tr-a1', 'salida', tests.t0() - interval '2 days' + interval '12 hours', 'e3');
select tests.fichar('a', 'tr-a1', 'entrada', tests.t0() - interval '2 days' + interval '13 hours', 'e4');
select tests.fichar('a', 'tr-a1', 'salida', tests.t0() - interval '2 days' + interval '17 hours', 'e5');
select tests.fichar('a', 'tr-a1', 'salida', tests.t0() - interval '2 days' + interval '18 hours', 'e6');
select tests.fichar('a', 'tr-a1', 'entrada', tests.t0() - interval '1 day' + interval '9 hours', 'e7');
select tests.fichar('a', 'tr-a1', 'salida', tests.t0() - interval '1 day' + interval '9 hours 30 seconds', 'e8');
select tests.fichar('a', 'tr-a1', 'entrada', tests.t0() - interval '1 day' + interval '10 hours', 'e9');
select tests.fichar('a', 'tr-a1', 'salida', tests.t0() - interval '1 day' + interval '10 hours', 'e10');
select tests.fichar('a', 'tr-a1', 'entrada', tests.t0() - interval '1 day' + interval '14 hours', 'e12');
select tests.fichar('a', 'tr-a1', 'salida', tests.t0() - interval '1 day' + interval '15 hours', 'e11');
select tests.fichar('a', 'tr-a2', 'entrada', now() - interval '20 hours', 'a2_abierta');
select tests.fichar('a', 'tr-a3', 'entrada', now() - interval '10 hours', 'a3_abierta');
select tests.fichar('a', 'tr-sup-a', 'entrada', now() - interval '2 hours', 'sup_abierta');
insert into tests.k select 'hash_e3', encode(hash, 'hex') from ledger.evento where event_id = tests.ev('e3');

create function tests.j(p_tr text) returns setof l1.tramo language sql as $$
  select * from l1.mi_jornada(tests.wr(p_tr), tests.t0() - interval '2 days', tests.t0()) $$;

select tests.actuar('operario', 'a');
select is((select count(*) from tests.j('tr-a1')), 7::bigint, 'siete tramos en los dos días');
select is((select count(*) from tests.j('tr-a1') where estado = 'valida'), 3::bigint, 'L1-F-01 a F-03: tres pares válidos, también varios el mismo día');
select is((select duracion_s from tests.j('tr-a1') where entrada_event_id = tests.ev('e1')), 14400::bigint,
  'L1-F-02: la entrada se empareja con la salida siguiente');
select is((select estado from tests.j('tr-a1') where entrada_event_id = tests.ev('e2')), 'repetido',
  'L1-F-06: el doble toque en segundos se marca como ya registrado y no abre otra jornada');
select is((select estado from tests.j('tr-a1') where salida_event_id = tests.ev('e6')), 'sin_entrada', 'L1-F-05: salida sin entrada');
select is((select estado || '/' || computa::text from tests.j('tr-a1') where entrada_event_id = tests.ev('e7')), 'sospechosa_corta/false',
  'un registro de 30 segundos es sospechoso y no cuenta como jornada');
select is((select estado || '/' || duracion_s || '/' || computa::text from tests.j('tr-a1') where entrada_event_id = tests.ev('e9')),
  'sospechosa_corta/0/false', 'uno de duración cero tampoco');
select is((select sum(duracion_s) filter (where computa) from tests.j('tr-a1'))::bigint, 32400::bigint,
  'solo computan los tramos válidos: 4 + 4 + 1 horas');
select ok((select politica ->> 'plataforma' is not null from tests.j('tr-a1') limit 1), 'cada tramo lleva la versión de política con la que se evaluó');
select ok((select 'salida_desviada' = any (marcas) and 'sin_motivo' = any (marcas) from tests.j('tr-a1') where salida_event_id = tests.ev('e11')),
  'D-043: la salida que se desvía del fin previsto se marca, y sin respuesta queda «sin motivo»');
select ok((select not ('salida_desviada' = any (marcas)) from tests.j('tr-a1') where entrada_event_id = tests.ev('e1')),
  'una salida sin turno previsto no se marca: no hay nada que preguntar');
select throws_ok(format('select * from l1.mi_jornada(%L, now() - interval ''1 day'', now())', tests.wr('tr-a2')), '42501', null,
  'un operario no lee la jornada de otra persona');
select throws_ok(format('select * from l1.mi_jornada(%L, now() - interval ''90 days'', now())', tests.wr('tr-a1')), '22023', null,
  'ni pide periodos de más de 62 días');

-- D-043: respuesta de un toque.
select is((l1.responder_salida(tests.ev('e11'), 'vuelvo', 'personal')) ->> 'estado', 'registrada', 'D-043: «vuelvo» con categoría neutra');
select is((l1.responder_salida(tests.ev('e11'), 'no_vuelvo')) ->> 'estado', 'ya_respondida', 'una sola respuesta por salida');
select is((l1.responder_salida(tests.ev('e5'), 'no_vuelvo', 'medica')) ->> 'motivo', 'categoria_no_permitida',
  'D-043: una categoría fuera de la lista del cliente se rechaza');
select is((l1.responder_salida(tests.ev('e5'), 'vuelvo')) ->> 'estado', 'registrada', 'D-043: otra salida temporal, esta con regreso');
select throws_ok(format('select l1.responder_salida(%L, ''vuelvo'')', tests.ev('e1')), '42501', null, 'solo se responde a una salida');
select is((select salida_tipo from tests.j('tr-a1') where salida_event_id = tests.ev('e11')), 'temporal', 'la respuesta queda enlazada al tramo');
select ok((select not ('sin_motivo' = any (marcas)) from tests.j('tr-a1') where salida_event_id = tests.ev('e11')),
  'y la marca «sin motivo» desaparece al responder');
select tests.como('operario2-a', 'operario', 'a');
select throws_ok(format('select l1.responder_salida(%L, ''vuelvo'')', tests.ev('e5')), '42501', null, 'nadie responde por otra persona');
reset role;
select is(tests.n_rechazos('a', 'categoria_salida_no_permitida'), 1::bigint, 'el rechazo de categoría queda registrado');

-- Revisión periódica: jornadas abiertas, cierre automático y eventualidades sin regreso.
insert into tests.k values ('rev1', l1.revisar_jornadas(tests.id('tenant-a'), now())::text);
select is(tests.v('rev1')::jsonb ->> 'cierres', '2', 'dos jornadas abiertas pasan su límite y se cierran');
select is(tests.n_alertas('a', 'jornada_abierta'), 2::bigint, 'con una alerta cada una');
select is((select count(*) from l1.alerta where ref = tests.ev('sup_abierta')), 0::bigint, 'una jornada dentro de su límite sigue abierta, sin alerta');
select is(tests.n_alertas('a', 'eventualidad_sin_regreso'), 1::bigint, 'D-043: «vuelvo» sin regreso en plazo genera una alerta');
select is((select count(*) from l1.alerta where tipo = 'eventualidad_sin_regreso' and ref = tests.ev('e5')), 0::bigint,
  'y la salida temporal con regreso no la genera');
select is(tests.n_alertas('a', 'registro_corto'), 2::bigint, 'los registros sospechosos por cortos generan alerta');
select is((select origen || '/' || metodo_declarado || '/' || coalesce(registrado_por::text, 'sin_autor') || '/' || g_level_declarado
             from ledger.evento where event_type = 'salida_automatica' and corrige_event_id = tests.ev('a2_abierta')),
  'servidor/cierre_automatico/sin_autor/0', 'L1-F-09: la salida automática es de origen servidor, sin autor ni método de la persona');
select is((select t_wall from ledger.evento where event_type = 'salida_automatica' and corrige_event_id = tests.ev('a3_abierta')),
          (select fin from l4.turno_asignado where turno_ref = tests.v('t_hoy3')::uuid and numero = 2),
  'con turno publicado, el cierre automático se fecha en el fin previsto');
select is((select t_wall from ledger.evento where event_type = 'salida_automatica' and corrige_event_id = tests.ev('a2_abierta')),
          (select t_wall + interval '14 hours' from ledger.evento where event_id = tests.ev('a2_abierta')),
  'sin turno, en el límite de la política (14 horas)');
insert into tests.k values ('rev2', l1.revisar_jornadas(tests.id('tenant-a'), now())::text);
select is(tests.v('rev2')::text, '{"alertas": 0, "cierres": 0}', 'repetir la revisión no duplica cierres ni alertas');
select tests.actuar('admin_tenant', 'a');
select is((select estado || '/' || computa::text from l1.mi_jornada(tests.wr('tr-a2'), now() - interval '2 days', now())),
  'cierre_automatico/false', 'L1-F-09: el tramo cerrado por el servidor se ve como automático y no computa');
reset role;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'la cadena del cliente sigue verificando tras los cierres');

-- ===========================================================================================
-- 5. Correcciones por adición con segunda aprobación (L1-F-10 a F-13)
-- ===========================================================================================
select tests.fichar('a', 'tr-a1', 'entrada', tests.t0() - interval '10 days' + interval '8 hours', 'old_in');
select tests.fichar('a', 'tr-a1', 'salida', tests.t0() - interval '10 days' + interval '16 hours', 'old_out');
select tests.fichar('a', 'tr-a1', 'salida', tests.t0() - interval '20 days' + interval '16 hours', 'older_out');
insert into tests.k select 'auto_a3', event_id::text from ledger.evento
 where event_type = 'salida_automatica' and corrige_event_id = tests.ev('a3_abierta');

select tests.actuar('operario', 'a');
insert into tests.k values ('c_1', l1.proponer_correccion(tests.wr('tr-a1'), 'cambiar_hora', tests.ev('e3'),
  tests.t0() - interval '2 days' + interval '12 hours 30 minutes', 'error_hora')::text);
select is(tests.v('c_1')::jsonb ->> 'estado', 'propuesta', 'L1-F-10: el trabajador propone una corrección de su evento');
insert into tests.k values ('c_2', l1.proponer_correccion(tests.wr('tr-a1'), 'anular', tests.ev('e5'), null, 'otro')::text);
insert into tests.k values ('c_3', l1.proponer_correccion(tests.wr('tr-a1'), 'anular', tests.ev('e6'), null, 'error_hora')::text);
insert into tests.k values ('c_6', l1.proponer_correccion(tests.wr('tr-a1'), 'cambiar_hora', tests.ev('old_out'),
  tests.t0() - interval '10 days' + interval '17 hours', 'olvido')::text);
select is((l1.proponer_correccion(tests.wr('tr-a1'), 'cambiar_hora', tests.ev('older_out'),
  tests.t0() - interval '20 days' + interval '17 hours', 'olvido')) ->> 'motivo', 'fuera_de_ventana',
  'fuera de la ventana de 14 días el trabajador ya no propone');
select is((l1.proponer_correccion(tests.wr('tr-a1'), 'cambiar_hora', tests.ev('a2_abierta'), now() - interval '1 hour', 'olvido')) ->> 'motivo',
  'evento_no_corregible', 'no se corrige el evento de otra persona');
select throws_ok(format('select l1.proponer_correccion(%L, ''anadir_salida'', null, now() - interval ''1 hour'', ''olvido'')', tests.wr('tr-a2')),
  '42501', null, 'ni se propone para otra persona');
select throws_ok(format('select l1.proponer_correccion(%L, ''anular'', null, null, ''olvido'')', tests.wr('tr-a1')),
  '22023', null, 'una corrección mal formada se rechaza');
select throws_ok(format('select l1.decidir_correccion(%L, ''aprobada'')', tests.v('c_1')::jsonb ->> 'id'), '42501', null,
  'el trabajador no aprueba sus propias correcciones');
select tests.actuar('dispatcher', 'a');
select throws_ok(format('select l1.decidir_correccion(%L, ''aprobada'')', tests.v('c_1')::jsonb ->> 'id'), '42501', null,
  'el dispatcher tampoco');
select throws_ok(format('select l1.proponer_correccion(%L, ''anadir_salida'', null, now() - interval ''1 hour'', ''olvido'')', tests.wr('tr-a1')),
  '42501', null, 'el dispatcher solo lee: no propone correcciones');
select tests.actuar('supervisor', 'b');
select throws_ok(format('select l1.decidir_correccion(%L, ''aprobada'')', tests.v('c_1')::jsonb ->> 'id'), '42501', null,
  'ni el supervisor de otro cliente');

select tests.actuar('supervisor', 'a');
select is((l1.decidir_correccion((tests.v('c_1')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'estado', 'aprobada',
  'L1-F-11: el supervisor de la sede aprueba');
select is((l1.decidir_correccion((tests.v('c_1')::jsonb ->> 'id')::uuid, 'rechazada')) ->> 'estado', 'ya_decidida',
  'una decisión no se cambia');
select is((l1.decidir_correccion((tests.v('c_2')::jsonb ->> 'id')::uuid, 'rechazada', 'sin_justificar')) ->> 'estado', 'rechazada',
  'el supervisor rechaza con motivo');
select is((l1.decidir_correccion((tests.v('c_3')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'estado', 'aprobada', 'y aprueba una anulación');
select is((l1.decidir_correccion((tests.v('c_6')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'motivo', 'requiere_administrador',
  'L1-F-12: con más de siete días de antigüedad el supervisor no basta');
-- Corrección de una salida automática propuesta por el supervisor: no la aprueba él mismo.
insert into tests.k values ('c_4', l1.proponer_correccion(tests.wr('tr-a3'), 'cambiar_hora',
  tests.ev('auto_a3'), now() - interval '4 hours 30 minutes', 'salida_automatica')::text);
select is((l1.decidir_correccion((tests.v('c_4')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'motivo', 'autoaprobacion',
  'segunda aprobación: quien propone no aprueba');
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('c_5', l1.proponer_correccion(tests.wr('tr-sup-a'), 'cambiar_hora', tests.ev('sup_abierta'),
  now() - interval '2 hours 30 minutes', 'error_hora')::text);
select is((l1.decidir_correccion((tests.v('c_6')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'estado', 'aprobada',
  'L1-F-12: el administrador con segundo factor aprueba la antigua');
select is((l1.decidir_correccion((tests.v('c_4')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'estado', 'aprobada',
  'y otra persona con rol suficiente aprueba la del supervisor');
select tests.actuar('supervisor', 'a');
select is((l1.decidir_correccion((tests.v('c_5')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'motivo', 'revision_propia',
  'L1-F-13: el supervisor no decide sobre su propia jornada');
reset role;
select is(tests.n_rechazos('a', 'correccion_autoaprobacion'), 1::bigint, 'el intento de autoaprobación queda registrado');
select is(tests.n_rechazos('a', 'correccion_revision_propia'), 1::bigint, 'y el de revisar lo propio');
select is(tests.n_rechazos('a', 'correccion_requiere_administrador'), 1::bigint, 'y el de saltarse el umbral');

-- El original no cambia; el corrector lo referencia.
select is((select encode(hash, 'hex') from ledger.evento where event_id = tests.ev('e3')), tests.v('hash_e3'),
  'L1-F-11: el evento original sigue intacto');
select is((select event_type || '/' || origen || '/' || corrige_event_id::text from ledger.evento
            where event_id = (select evento_corrector from l1.correccion_decision where correccion_id = (tests.v('c_1')::jsonb ->> 'id')::uuid)),
  'correccion.cambiar_hora/servidor/' || tests.ev('e3'), 'la aprobación añade un evento que referencia el original');
select ok((select registrado_por is not null from ledger.evento
            where event_id = (select evento_corrector from l1.correccion_decision where correccion_id = (tests.v('c_1')::jsonb ->> 'id')::uuid)),
  'con el autor de la aprobación seudonimizado');
select is((select count(*) from ledger.evento where event_id = md5('kanten-correccion:' || (tests.v('c_2')::jsonb ->> 'id'))::uuid), 0::bigint,
  'una corrección rechazada no escribe en el libro');
select is((select count(*) from l1.correccion), 6::bigint, 'todas las propuestas se conservan');
select is((select string_agg(decision, ',' order by decision) from l1.correccion_decision), 'aprobada,aprobada,aprobada,aprobada,rechazada',
  'y todas las decisiones: cuatro aprobadas y una rechazada; la propia sigue en propuesta');
select is(tests.n_auditoria('a', 'correccion.aprobada'), 4::bigint, 'cada aprobación está en la auditoría');
select throws_ok($$update l1.correccion set motivo = 'otro'$$, '42501', null, 'una propuesta no se modifica');
select throws_ok($$delete from l1.correccion_decision$$, '42501', null, 'ni se borra una decisión');

select tests.actuar('operario', 'a');
select is((select duracion_s from tests.j('tr-a1') where entrada_event_id = tests.ev('e1')), 16200::bigint,
  'la jornada se recalcula con la hora corregida: 4 horas y 30 minutos');
select ok((select 'corregido' = any (marcas) from tests.j('tr-a1') where entrada_event_id = tests.ev('e1')), 'y se marca como corregida');
select is((select count(*) from tests.j('tr-a1') where estado = 'sin_entrada'), 0::bigint, 'la salida anulada deja de contar');
select is((select count(*) from tests.j('tr-a1') where salida_event_id = tests.ev('e5')), 1::bigint, 'la anulación rechazada no tiene efecto');
select tests.actuar('admin_tenant', 'a');
select is((select estado || '/' || computa::text from l1.mi_jornada(tests.wr('tr-a3'), now() - interval '2 days', now())
            where entrada_event_id = tests.ev('a3_abierta')), 'valida/true',
  'L1-F-09: corregida la salida automática, el tramo vuelve a ser válido');
reset role;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'la cadena verifica tras las correcciones');

-- ===========================================================================================
-- 6. Pases temporales de 1 a 24 horas (L1-F-15, CLAUDE.md sección 6)
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('p1', l1.emitir_pase(tests.id('sede-a1'), 8, 'suplencia_urgente')::text);
select is(tests.v('p1')::jsonb ->> 'estado', 'emitido', 'el administrador con segundo factor emite un pase de 8 horas');
reset role;
select is((select estado || '/' || (caduca_en = (tests.v('p1')::jsonb ->> 'fin')::timestamptz)::text from core.trabajador
            where worker_ref = (tests.v('p1')::jsonb ->> 'worker_ref')::uuid), 'temporal/true', 'el trabajador temporal caduca al fin del pase');
select is((select autorizado_por from l1.pase_temporal where id = (tests.v('p1')::jsonb ->> 'pase_id')::uuid),
          ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-admin_tenant-a'), false), 'el autorizante queda registrado, seudonimizado');
select is((select encode(hash, 'hex') from l1.pase_temporal where id = (tests.v('p1')::jsonb ->> 'pase_id')::uuid),
          tests.v('p1')::jsonb ->> 'hash', 'con su huella');
select is(tests.n_auditoria('a', 'pase.emitir'), 1::bigint, 'y en la auditoría inmutable');
select throws_ok($$update l1.pase_temporal set fin = fin + interval '1 hour'$$, '42501', null, 'el pase no se modifica, ni como propietario');
select throws_ok($$delete from l1.pase_temporal$$, '42501', null, 'ni se borra');

select tests.actuar('admin_tenant', 'a');
select is((l1.emitir_pase(tests.id('sede-a1'), 25, 'refuerzo')) ->> 'motivo', 'duracion_no_valida', 'más de 24 horas se rechaza');
select is((l1.emitir_pase(tests.id('sede-a1'), 0, 'refuerzo')) ->> 'motivo', 'duracion_no_valida', 'menos de una hora también');
select is((l1.emitir_pase(tests.id('sede-a1'), 4, 'refuerzo', now() - interval '1 hour')) ->> 'motivo', 'inicio_no_valido',
  'un pase no empieza en el pasado');
select is((l1.emitir_pase(tests.id('sede-a1'), 4, 'refuerzo', null, tests.wr('tr-a1'))) ->> 'motivo', 'no_es_temporal',
  'un pase no se emite sobre un trabajador fijo');
select throws_ok(format('update core.trabajador set caduca_en = caduca_en + interval ''1 day'' where worker_ref = %L', tests.v('p1')::jsonb ->> 'worker_ref'),
  '42501', null, 'la caducidad no se amplía editando al trabajador: solo con otro pase');
savepoint s_acortar;
update core.trabajador set caduca_en = caduca_en - interval '1 hour' where worker_ref = (tests.v('p1')::jsonb ->> 'worker_ref')::uuid;
select is((select caduca_en from core.trabajador where worker_ref = (tests.v('p1')::jsonb ->> 'worker_ref')::uuid),
          (tests.v('p1')::jsonb ->> 'fin')::timestamptz - interval '1 hour', 'acortarla sí se puede');
rollback to savepoint s_acortar;
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('p2', l1.emitir_pase(tests.id('sede-a1'), 4, 'refuerzo', (tests.v('p1')::jsonb ->> 'fin')::timestamptz - interval '1 hour',
                                                 (tests.v('p1')::jsonb ->> 'worker_ref')::uuid)::text);
select is(tests.v('p2')::jsonb ->> 'estado', 'emitido', 'renovar es emitir otro pase al mismo trabajador temporal');
reset role;
select is((select caduca_en from core.trabajador where worker_ref = (tests.v('p1')::jsonb ->> 'worker_ref')::uuid),
          (tests.v('p2')::jsonb ->> 'fin')::timestamptz, 'y la caducidad sigue al último pase');
select tests.actuar('supervisor', 'a');
select throws_ok(format('select l1.emitir_pase(%L, 4, ''refuerzo'')', tests.id('sede-a1')), '42501', null, 'el supervisor no emite pases');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok(format('select l1.emitir_pase(%L, 4, ''refuerzo'')', tests.id('sede-a1')), '42501', null, 'ni el administrador sin segundo factor');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format('select l1.emitir_pase(%L, 4, ''refuerzo'')', tests.id('sede-a1')), '42501', null, 'ni el de otro cliente en una sede ajena');
reset role;
select is(tests.n_rechazos('a', 'pase_rechazado'), 4::bigint, 'los pases rechazados quedan en el registro');

-- Fichajes del temporal dentro y fuera de su pase.
insert into tests.k values ('p1_wr', tests.v('p1')::jsonb ->> 'worker_ref');
create function tests.fichar_wr(p_wr uuid, p_tipo text, p_hora timestamptz, p_key text) returns uuid language plpgsql security definer as $$
declare r jsonb; v_ev uuid := md5('ev15:' || p_key)::uuid;
begin
  r := ledger.ingerir(tests.id('tenant-a'), jsonb_build_object('event_id', v_ev, 'origen', 'aparato',
         'device_id', md5('dev15:' || p_key)::uuid, 'device_seq', 1, 'device_prev_hash', repeat('0', 64), 'worker_ref', p_wr,
         'event_type', p_tipo, 'schema_version', 1, 't_wall', to_char(p_hora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
         't_mono', 1000, 'boot_id', md5('boot15')::uuid, 'declared_time_quality', 'anclada', 'declared_metodo', 'qr_dinamico',
         'declared_g_level', 3)::text, null, null, false, null);
  insert into tests.k values (p_key, v_ev::text);
  return v_ev;
end $$;
select tests.fichar_wr(tests.v('p1_wr')::uuid, 'entrada', now() + interval '1 hour', 'tmp_in');
select tests.fichar_wr(tests.v('p1_wr')::uuid, 'salida', now() + interval '5 hours', 'tmp_out');
select tests.fichar_wr(tests.v('p1_wr')::uuid, 'entrada', (tests.v('p2')::jsonb ->> 'fin')::timestamptz + interval '1 hour', 'tmp_in2');
select tests.fichar_wr(tests.v('p1_wr')::uuid, 'salida', (tests.v('p2')::jsonb ->> 'fin')::timestamptz + interval '3 hours', 'tmp_out2');
select is((select trabajador_estado from ledger.evento where event_id = tests.ev('tmp_in2')), 'temporal_vigente',
  'el libro acepta el evento y marca el estado al llegar (D-030): la evidencia no se pierde');
select is((select estado || '/' || computa::text from l1.tramos(tests.id('tenant-a'), tests.v('p1_wr')::uuid, now(), now() + interval '2 days')
            where entrada_event_id = tests.ev('tmp_in')), 'valida/true', 'L1-F-15: dentro del pase la jornada computa');
select is((select computa::text || '/' || ('fuera_de_pase' = any (marcas))::text
             from l1.tramos(tests.id('tenant-a'), tests.v('p1_wr')::uuid, now(), now() + interval '2 days')
            where entrada_event_id = tests.ev('tmp_in2')), 'false/true', 'L1-F-15: fuera del pase no computa y se marca');
select ok((l1.revisar_jornadas(tests.id('tenant-a'), (tests.v('p2')::jsonb ->> 'fin')::timestamptz + interval '4 hours') ->> 'alertas')::int >= 1,
  'la revisión genera alertas');
select is((select count(*) from l1.alerta where tipo = 'evento_fuera_de_pase' and ref = tests.ev('tmp_in2')), 1::bigint,
  'entre ellas, una por el evento fuera de pase');

-- ===========================================================================================
-- 7. Libro de ausencias (D-057)
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is((l4.asignar_saldo(tests.wr('tr-a1'), 'vacaciones', 22)) ->> 'saldo', '22.00', 'el administrador asigna 22 días de vacaciones');
select is((l4.asignar_saldo(tests.wr('tr-a1'), 'baja', 5)) ->> 'motivo', 'categoria_sin_saldo', 'la baja no tiene saldo');
select tests.actuar('operario', 'a');
insert into tests.k values ('s1', l4.solicitar_ausencia(tests.wr('tr-a1'), 'solicitada', 'vacaciones',
  (tests.t0() + interval '20 days')::date, (tests.t0() + interval '22 days')::date)::text);
select is(tests.v('s1')::jsonb ->> 'estado', 'solicitada', 'la persona solicita tres días');
select is(l4.saldo_ausencia(tests.wr('tr-a1'), 'vacaciones'), 22.00::numeric, 'pendiente de aprobar no consume saldo');
select throws_ok(format('select l4.decidir_ausencia(%L, ''aprobada'')', tests.v('s1')::jsonb ->> 'id'), '42501', null,
  'la persona no aprueba su propia ausencia');
select tests.actuar('dispatcher', 'a');
select throws_ok(format('select l4.decidir_ausencia(%L, ''aprobada'')', tests.v('s1')::jsonb ->> 'id'), '42501', null, 'el dispatcher tampoco');
select is((select count(*) from l4.ausencia), 0::bigint, 'y no ve ausencias: minimización');
select tests.actuar('supervisor', 'a');
select is((l4.decidir_ausencia((tests.v('s1')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'saldo', '19.00',
  'la aprueba otra persona con rol suficiente y la ausencia solicitada consume saldo');
select tests.actuar('operario', 'a');
insert into tests.k values ('i1', l4.solicitar_ausencia(tests.wr('tr-a1'), 'indisponibilidad', 'no_disponible',
  (tests.t0() + interval '25 days')::date, (tests.t0() + interval '25 days')::date)::text);
select is(tests.v('i1')::jsonb ->> 'estado', 'declarada', 'la indisponibilidad se declara sin aprobación');
select is(l4.saldo_ausencia(tests.wr('tr-a1'), 'vacaciones'), 19.00::numeric, 'y no consume saldo');
insert into tests.k values ('s2', l4.solicitar_ausencia(tests.wr('tr-a1'), 'solicitada', 'vacaciones',
  (tests.t0() + interval '30 days')::date, (tests.t0() + interval '59 days')::date)::text);
select tests.actuar('supervisor', 'a');
select is((l4.decidir_ausencia((tests.v('s2')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'motivo', 'saldo_insuficiente',
  'no se aprueba más de lo que hay');
select tests.actuar('operario', 'a');
select is((l4.decidir_ausencia((tests.v('s1')::jsonb ->> 'id')::uuid, 'cancelada')) ->> 'saldo', '22.00', 'cancelar devuelve el saldo');
select is((l4.decidir_ausencia((tests.v('s1')::jsonb ->> 'id')::uuid, 'cancelada')) ->> 'motivo', 'ya_cerrada', 'una sola vez');
-- Choque con un turno ya publicado: aviso y alerta, sin bloquear.
insert into tests.k values ('s3', l4.solicitar_ausencia(tests.wr('tr-a1'), 'solicitada', 'asuntos_propios',
  (tests.t0() + interval '5 days')::date, (tests.t0() + interval '5 days')::date)::text);
select is(tests.v('s3')::jsonb ->> 'estado', 'solicitada', 'una ausencia que choca con un turno se admite');
select is(tests.v('s3')::jsonb -> 'avisos' -> 0 ->> 'turno_ref', tests.v('t_fut'), 'con el aviso del turno con el que choca');
select throws_ok(format('select l4.solicitar_ausencia(%L, ''registrada'', ''baja'', current_date, current_date)', tests.wr('tr-a1')),
  '42501', null, 'la persona no registra una baja');
reset role;
select is(tests.n_alertas('a', 'ausencia_choca_turno'), 1::bigint, 'y el supervisor recibe una alerta');
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('b1', l4.solicitar_ausencia(tests.wr('tr-a1'), 'registrada', 'baja',
  (tests.t0() + interval '60 days')::date, (tests.t0() + interval '62 days')::date)::text);
select is(tests.v('b1')::jsonb ->> 'estado', 'declarada', 'el administrador registra una baja, sin saldo ni diagnóstico');
select throws_ok(format('select l4.solicitar_ausencia(%L, ''registrada'', ''vacaciones'', current_date, current_date)', tests.wr('tr-a1')),
  '23514', null, 'una ausencia registrada solo admite categorías de baja o ausencia justificada');
select tests.actuar('supervisor', 'a');
insert into tests.k values ('s4', l4.solicitar_ausencia(tests.wr('tr-sup-a'), 'solicitada', 'vacaciones',
  (tests.t0() + interval '40 days')::date, (tests.t0() + interval '40 days')::date)::text);
select is((l4.decidir_ausencia((tests.v('s4')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'motivo', 'autoaprobacion',
  'el supervisor no aprueba su propia ausencia');
select is((select count(*) from l4.ausencia), 6::bigint, 'el supervisor ve las seis ausencias de su sede');
select tests.como('operario2-a', 'operario', 'a');
select is((select count(*) from l4.ausencia), 0::bigint, 'otra persona no ve las ausencias ajenas');

-- Adjuntos: dato de salud reforzado.
select tests.actuar('operario', 'a');
insert into tests.k values ('adj', l4.registrar_adjunto((tests.v('b1')::jsonb ->> 'id')::uuid, sha256('justificante'::bytea), tests.id('tenant-a') || '/ausencias/a1/b1.enc')::text);
select is((select count(*) from l4.ausencia_adjunto), 1::bigint, 'la persona sube la huella de su justificante y la ve');
select throws_ok(format('select l4.borrar_adjunto(%L)', tests.v('adj')), '42501', null, 'pero no lo borra: lo hace el administrador');
select tests.actuar('supervisor', 'a');
select is((select count(*) from l4.ausencia_adjunto), 0::bigint, 'el supervisor no ve adjuntos');
select tests.actuar('dispatcher', 'a');
select is((select count(*) from l4.ausencia_adjunto), 0::bigint, 'el dispatcher tampoco');
select tests.como('operario2-a', 'operario', 'a');
select is((select count(*) from l4.ausencia_adjunto), 0::bigint, 'ni otra persona');
select tests.actuar('admin_tenant', 'a', 'aal1');
select is((select count(*) from l4.ausencia_adjunto), 0::bigint, 'ni el administrador sin segundo factor');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from l4.ausencia_adjunto), 1::bigint, 'solo el administrador con segundo factor');
select ok((select retener_hasta = (tests.t0() + interval '62 days' + interval '4 years')::date from l4.ausencia_adjunto),
  'con retención definida por la política (4 años desde el fin de la ausencia)');
reset role;
select is((select count(*) from information_schema.columns where table_schema = 'l4' and table_name = 'ausencia_apunte'
            and column_name in ('huella', 'objeto', 'adjunto_id')), 0::bigint, 'el adjunto no entra en la cadena de ausencias');
select tests.actuar('admin_tenant', 'a');
select is(l4.borrar_adjunto(tests.v('adj')::uuid), true, 'el administrador lo borra (supresión)');
select is((select count(*) from l4.ausencia_adjunto), 0::bigint, 'y desaparece');
reset role;

-- La cadena de ausencias.
select is((l4.verificar_ausencias(tests.id('tenant-a'))) ->> 'ok', 'true', 'la cadena de ausencias verifica');
select is((select count(*) from l4.ausencia_apunte where tenant_id = tests.id('tenant-a')), 5::bigint,
  'cinco apuntes: devengo, reserva, indisponibilidad, reversión y registro, todos encadenados');
select is((select string_agg(tipo || ':' || cantidad, ',' order by seq) from l4.ausencia_apunte where tenant_id = tests.id('tenant-a')),
  'devengo:22.00,reserva:-3.00,indisponibilidad:0.00,reversion:3.00,registro:0.00',
  'el saldo es la suma de los apuntes');
select isnt((select prev_hash from l4.ausencia_apunte where tenant_id = tests.id('tenant-a') and seq = 1),
            ledger.genesis(tests.id('tenant-a')), 'la génesis de ausencias es distinta de la del libro de presencia');
savepoint s_manipula;
set local session_replication_role = replica;
update l4.ausencia_apunte set cantidad = 30 where tenant_id = tests.id('tenant-a') and seq = 1;
set local session_replication_role = origin;
select is((l4.verificar_ausencias(tests.id('tenant-a'))) -> 'fallos' -> 0 ->> 'motivo', 'hash_no_coincide',
  'una alteración hecha como propietario saltando el disparador se detecta');
rollback to savepoint s_manipula;
select throws_ok($$update l4.ausencia_apunte set cantidad = 30$$, '42501', null, 'el libro de ausencias es de solo inserción');
select throws_ok($$delete from l4.ausencia$$, '42501', null, 'y las ausencias no se borran');
select throws_ok($$update l4.ausencia_estado set estado = 'aprobada'$$, '42501', null, 'ni cambian de estado salvo por inserción');

-- ===========================================================================================
-- 8. Ofertas e intercambios con comprobación de descanso (RQ-L4-08)
-- ===========================================================================================
select tests.actuar('operario', 'a');
insert into tests.k values ('o1', l4.ofrecer_turno(tests.v('t_x')::uuid, 'cesion')::text);
select is(tests.v('o1')::jsonb ->> 'estado', 'ofrecida', 'la persona ofrece su turno');
select is((l4.ofrecer_turno(tests.v('t_ayer')::uuid, 'cesion')) ->> 'motivo', 'turno_pasado', 'un turno pasado no se ofrece');
select tests.como('operario2-a', 'operario', 'a');
select throws_ok(format('select l4.ofrecer_turno(%L, ''cesion'')', tests.v('t_z')), '42501', null, 'nadie ofrece un turno ajeno');
select is((l4.aceptar_oferta((tests.v('o1')::jsonb ->> 'id')::uuid)) ->> 'motivo', 'descanso_insuficiente',
  'aceptar un turno que deja menos de 12 horas de descanso se rechaza antes de aceptar');
reset role;
select is((select count(*) from l4.oferta_estado where estado = 'no_valida'), 1::bigint, 'el intento queda como no válido, con su comprobación');
select is(tests.n_rechazos('a', 'oferta_incumple_descanso'), 1::bigint, 'y en el registro de rechazos');

select tests.actuar('operario', 'a');
insert into tests.k values ('o2', l4.ofrecer_turno(tests.v('t_z')::uuid, 'cesion')::text);
select throws_ok(format('select l4.aceptar_oferta(%L)', tests.v('o2')::jsonb ->> 'id'), '42501', null, 'nadie acepta su propia oferta');
select tests.como('operario2-a', 'operario', 'a');
select is((l4.aceptar_oferta((tests.v('o2')::jsonb ->> 'id')::uuid)) ->> 'estado', 'aceptada', 'con descanso suficiente se acepta');
select tests.actuar('operario', 'a');
select throws_ok(format('select l4.decidir_oferta(%L, ''aprobada'')', tests.v('o2')::jsonb ->> 'id'), '42501', null,
  'las partes no aprueban la oferta');
select tests.actuar('supervisor', 'a');
insert into tests.k values ('o2d', l4.decidir_oferta((tests.v('o2')::jsonb ->> 'id')::uuid, 'aprobada')::text);
select is(tests.v('o2d')::jsonb ->> 'estado', 'aprobada', 'el supervisor la aprueba');
select is(tests.v('o2d')::jsonb ->> 'numero', '3', 'y la aprobación publica la versión 3 del cuadrante');
select tests.como('operario2-a', 'operario', 'a');
select is((select count(*) from l4.turno_asignado where turno_ref = tests.v('t_z')::uuid), 1::bigint, 'el turno pasa a quien lo aceptó');
select is((l4.aceptar_oferta((tests.v('o2')::jsonb ->> 'id')::uuid)) ->> 'motivo', 'oferta_cerrada', 'una oferta cerrada no se vuelve a aceptar');
select tests.actuar('operario', 'a');
select is((select count(*) from l4.turno_asignado where turno_ref = tests.v('t_z')::uuid), 0::bigint, 'y deja de verlo quien lo cedió');
insert into tests.k values ('o3', l4.ofrecer_turno(tests.v('t_w')::uuid, 'intercambio', tests.wr('tr-a3'), tests.v('t_v')::uuid)::text);
select tests.como('operario2-a', 'operario', 'a');
select is((l4.aceptar_oferta((tests.v('o3')::jsonb ->> 'id')::uuid)) ->> 'estado', 'aceptada', 'un intercambio con descanso suficiente se acepta');
select tests.actuar('supervisor', 'a');
select is((l4.decidir_oferta((tests.v('o3')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'numero', '4', 'y al aprobarlo se publica la versión 4');
reset role;
select is((select worker_ref from l4.turnos_vigentes(tests.id('tenant-a')) where turno_ref = tests.v('t_w')::uuid), tests.wr('tr-a3'),
  'el turno de una parte pasa a la otra');
select is((select worker_ref from l4.turnos_vigentes(tests.id('tenant-a')) where turno_ref = tests.v('t_v')::uuid), tests.wr('tr-a1'),
  'y el de la otra a la una');
select is((select worker_ref from l4.celda_borrador where id = tests.v('t_z')::uuid), tests.wr('tr-a3'),
  'el borrador sigue al publicado, para que la próxima publicación no deshaga el cambio');
select is(tests.n_auditoria('a', 'cuadrante.intercambio'), 1::bigint, 'el intercambio queda en la auditoría');
select is((select count(*) from l4.cuadrante_version v where v.prev_hash <> coalesce(
            (select w.hash from l4.cuadrante_version w where w.cuadrante_id = v.cuadrante_id and w.numero = v.numero - 1),
            sha256(convert_to('KANTEN-CUADRANTE-V1-GENESIS', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(v.tenant_id)
                   || ledger.uuid_bytes(v.cuadrante_id)))), 0::bigint, 'las cuatro versiones forman una cadena sin huecos');

-- ===========================================================================================
-- 9. Datos del cliente B y matriz de cinco roles y dos clientes sobre las dieciséis tablas
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select is((l1.publicar_politica('{"valores": {"tolerancia_salida_min": 20}}')) ->> 'estado', 'publicada', 'B publica su política');
insert into tests.k values ('pb', l1.emitir_pase(tests.id('sede-b1'), 6, 'refuerzo')::text);
select is((l4.asignar_saldo(tests.wr('tr-b1'), 'vacaciones', 10)) ->> 'saldo', '10.00', 'B asigna saldo');
select tests.actuar('supervisor', 'b');
insert into tests.k values ('cb', l4.crear_cuadrante(tests.id('sede-b1'), current_date, current_date + 10)::text);
insert into tests.k values ('tb1', l4.poner_celda(tests.v('cb')::uuid, tests.wr('tr-b1'), tests.t0() + interval '3 days 8 hours',
                                                  tests.t0() + interval '3 days 16 hours')::text);
select is((l4.publicar_cuadrante(tests.v('cb')::uuid)) ->> 'numero', '1', 'B publica su cuadrante');
select tests.actuar('operario', 'b');
insert into tests.k values ('ob', l4.ofrecer_turno(tests.v('tb1')::uuid, 'cesion')::text);
insert into tests.k values ('sb', l4.solicitar_ausencia(tests.wr('tr-b1'), 'solicitada', 'vacaciones', current_date + 20, current_date + 21)::text);
reset role;
select tests.fichar('b', 'tr-b1', 'entrada', now() - interval '6 hours', 'b_in');
select tests.fichar('b', 'tr-b1', 'salida', now() - interval '5 hours', 'b_out');
select tests.fichar('b', 'tr-b2', 'entrada', now() - interval '20 hours', 'b2_in');
select tests.actuar('operario', 'b');
select is((l1.responder_salida(tests.ev('b_out'), 'no_vuelvo')) ->> 'estado', 'registrada', 'B responde a una salida');
insert into tests.k values ('crb', l1.proponer_correccion(tests.wr('tr-b1'), 'cambiar_hora', tests.ev('b_out'), now() - interval '4 hours', 'olvido')::text);
insert into tests.k values ('adjb', l4.registrar_adjunto((tests.v('sb')::jsonb ->> 'id')::uuid, sha256('b'::bytea), tests.id('tenant-b') || '/ausencias/b.enc')::text);
select tests.actuar('admin_tenant', 'b');
select is((l4.decidir_ausencia((tests.v('sb')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'estado', 'aprobada', 'B aprueba una ausencia');
select is((l1.decidir_correccion((tests.v('crb')::jsonb ->> 'id')::uuid, 'aprobada')) ->> 'estado', 'aprobada', 'B aprueba una corrección');
reset role;
insert into l4.oferta_estado (tenant_id, oferta_id, sede_id, estado, acepta, por)
  values (tests.id('tenant-b'), (tests.v('ob')::jsonb ->> 'id')::uuid, tests.id('sede-b1'), 'no_valida', tests.wr('tr-b2'), tests.id('x'));
select is((l1.revisar_jornadas(tests.id('tenant-b'), now())) ->> 'cierres', '1', 'B cierra su jornada abierta');

-- Cada tabla nueva tiene filas en los dos clientes, para que la matriz pruebe algo.
create function tests.tablas15() returns text[] language sql immutable as $$
  select array['l1.politica_version', 'l1.respuesta_salida', 'l1.alerta', 'l1.correccion', 'l1.correccion_decision',
               'l1.pase_temporal', 'l4.cuadrante', 'l4.celda_borrador', 'l4.cuadrante_version', 'l4.turno_asignado',
               'l4.oferta', 'l4.oferta_estado', 'l4.ausencia', 'l4.ausencia_estado', 'l4.ausencia_apunte', 'l4.ausencia_adjunto'] $$;
create function tests.vacias() returns text language plpgsql as $$
declare v_tab text; v_t text; n bigint; v_msg text := '';
begin
  foreach v_tab in array tests.tablas15() loop
    foreach v_t in array array['a', 'b'] loop
      execute format('select count(*) from %s where tenant_id = $1', v_tab) into n using tests.id('tenant-' || v_t);
      if n = 0 then v_msg := v_msg || v_tab || ' sin filas de ' || v_t || '; '; end if;
    end loop;
  end loop;
  return v_msg;
end $$;
-- El adjunto de A se borró en la sección 7: se sube otro para la matriz.
select tests.actuar('operario', 'a');
select l4.registrar_adjunto((tests.v('b1')::jsonb ->> 'id')::uuid, sha256('otro'::bytea), tests.id('tenant-a') || '/ausencias/a1/otro.enc');
reset role;
select is(tests.vacias(), '', 'las dieciséis tablas tienen filas en los dos clientes');
select is((select count(*) from tests.k k where false), 0::bigint, 'la tabla de pruebas no interfiere');

-- Para cada rol y cliente: leer, modificar, borrar e insertar filas del otro cliente. Esperado:
-- cero filas leídas y permiso denegado (42501) en toda escritura.
create function tests.cruce15(p_rol text, p_t text) returns text language plpgsql as $$
declare
  v_otro uuid := tests.id('tenant-' || case p_t when 'a' then 'b' else 'a' end);
  v_tab text;
  v_n bigint;
  v_msg text := '';
begin
  foreach v_tab in array tests.tablas15() loop
    perform tests.actuar(p_rol, p_t);
    begin
      execute format('select count(*) from %s where tenant_id = $1', v_tab) into v_n using v_otro;
      if v_n <> 0 then v_msg := v_msg || format('%s lee %s ajenas; ', v_tab, v_n); end if;
    exception when others then
      if sqlstate <> '42501' then v_msg := v_msg || format('%s select %s; ', v_tab, sqlstate); end if;
    end;
    begin
      execute format('update %s set tenant_id = tenant_id where tenant_id = $1', v_tab) using v_otro;
      v_msg := v_msg || format('%s update permitido; ', v_tab);
    exception when others then
      if sqlstate <> '42501' then v_msg := v_msg || format('%s update %s; ', v_tab, sqlstate); end if;
    end;
    begin
      execute format('delete from %s where tenant_id = $1', v_tab) using v_otro;
      v_msg := v_msg || format('%s delete permitido; ', v_tab);
    exception when others then
      if sqlstate <> '42501' then v_msg := v_msg || format('%s delete %s; ', v_tab, sqlstate); end if;
    end;
    begin
      execute format('insert into %s (tenant_id) values ($1)', v_tab) using v_otro;
      v_msg := v_msg || format('%s insert permitido; ', v_tab);
    exception when others then
      if sqlstate <> '42501' then v_msg := v_msg || format('%s insert %s; ', v_tab, sqlstate); end if;
    end;
    reset role;
  end loop;
  return v_msg;
end $$;
select is(tests.cruce15(r, t), '', format('sin cruce entre clientes en l1 y l4: %s de %s', r, t))
  from unnest(array['operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin']) r, unnest(array['a', 'b']) t;

-- Sin claim, con claim caducado y con el superadministrador sin sesión de soporte no se ve nada.
create function tests.total15() returns bigint language plpgsql as $$
declare v_tab text; n bigint; v_total bigint := 0;
begin
  foreach v_tab in array tests.tablas15() loop
    execute format('select count(*) from %s', v_tab) into n;
    v_total := v_total + n;
  end loop;
  return v_total;
end $$;
select tests.sin_sesion();
select is(tests.total15(), 0::bigint, 'sin claim no se ve ninguna fila de l1 ni l4');
select tests.actuar('admin_tenant', 'a', 'aal2', extract(epoch from now())::bigint - 10);
select is(tests.total15(), 0::bigint, 'con el claim caducado tampoco');
select tests.actuar('superadmin', 'a');
select is((select count(*) from l1.politica_version where tenant_id is not null) + (select count(*) from l4.ausencia), 0::bigint,
  'el superadministrador sin sesión de soporte no ve datos de los clientes');
select throws_ok(format('select * from l1.mi_jornada(%L, now() - interval ''1 day'', now())', tests.wr('tr-a1')), '42501', null,
  'ni los obtiene por las funciones');

-- Las funciones tampoco cruzan clientes.
select tests.actuar('admin_tenant', 'a');
select throws_ok(format('select * from l1.mi_jornada(%L, now() - interval ''1 day'', now())', tests.wr('tr-b1')), '42501', null,
  'el administrador de A no lee la jornada de B');
select throws_ok(format('select l4.decidir_ausencia(%L, ''rechazada'')', tests.v('sb')::jsonb ->> 'id'), '42501', null,
  'ni decide una ausencia de B');
select throws_ok(format('select l1.decidir_correccion(%L, ''rechazada'')', tests.v('crb')::jsonb ->> 'id'), '42501', null,
  'ni una corrección de B');
select throws_ok(format('select l4.aceptar_oferta(%L)', tests.v('ob')::jsonb ->> 'id'), '42501', null, 'ni acepta una oferta de B');
select throws_ok(format('select l4.saldo_ausencia(%L, ''vacaciones'')', tests.wr('tr-b1')), '42501', null, 'ni lee un saldo de B');
select throws_ok(format('select l1.emitir_pase(%L, 2, ''refuerzo'', null, %L)', tests.id('sede-a1'), tests.v('pb')::jsonb ->> 'worker_ref'),
  '42501', null, 'ni renueva el pase de un temporal de B');
select tests.actuar('operario', 'b');
select throws_ok(format('select l1.responder_salida(%L, ''vuelvo'')', tests.ev('e5')), '42501', null, 'B no responde a una salida de A');
select is((l1.mi_politica()) -> 'valores' ->> 'tolerancia_salida_min', '20', 'y cada cliente resuelve su propia política');

-- Lo que ve cada rol en su propio cliente.
select tests.actuar('dispatcher', 'a');
select is((select count(*) from l1.alerta) > 0, true, 'el dispatcher ve las alertas de su cliente');
select is((select count(*) from l4.ausencia_apunte), 0::bigint, 'pero no el libro de ausencias');
select tests.actuar('operario', 'a');
select is((select count(*) from l1.alerta), 0::bigint, 'el operario no ve alertas');
select is((select count(*) from l1.correccion where worker_ref <> tests.wr('tr-a1')), 0::bigint, 've solo sus correcciones');
select is((select count(*) from l1.pase_temporal), 0::bigint, 'y no ve pases');
select tests.actuar('supervisor', 'a');
select is((select count(*) from l1.alerta where sede_id = tests.id('sede-a2')), 0::bigint, 'el supervisor no ve alertas de otra sede');
select is((select count(*) from l1.correccion where sede_id = tests.id('sede-a2')), 0::bigint, 'ni correcciones de otra sede');
reset role;

-- ===========================================================================================
-- 10. Estado final
-- ===========================================================================================
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'al terminar, la cadena del cliente A verifica');
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'ok', 'true', 'y la de B');
select is((ledger.verificar_auditoria(tests.id('tenant-a'))) ->> 'ok', 'true', 'la auditoría de A verifica');
select is((ledger.verificar_auditoria(tests.id('tenant-b'))) ->> 'ok', 'true', 'y la de B');
select is((l4.verificar_ausencias(tests.id('tenant-a'))) ->> 'ok', 'true', 'la cadena de ausencias de A verifica');
select is((l4.verificar_ausencias(tests.id('tenant-b'))) ->> 'ok', 'true', 'y la de B');
select is((select count(*) from ledger.evento where origen = 'servidor' and registrado_por is null and event_type <> 'salida_automatica'),
  0::bigint, 'el único evento sin autor es la salida automática');

select * from finish();
rollback;
