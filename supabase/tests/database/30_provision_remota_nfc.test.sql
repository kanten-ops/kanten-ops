-- Provisión remota de etiquetas NFC (20270127000100): el instalador pide al servidor, por etiqueta y con su UID, las cinco claves derivadas, y
-- el servidor registra la etiqueta, limita el ritmo, audita y permite reprovisionar con la época siguiente. Cubre la estructura y los permisos,
-- la habilitación de instaladores, el recorrido completo (solicitar, claves por etapa, verificar y cerrar), la reprovisión y la reanudación, los
-- rechazos (sin sesión, rol equivocado, segundo factor ausente o antiguo, UID que no coincide, otra empresa, concesión caducada, etapa repetida,
-- exceso de ritmo, etiqueta ya registrada o revocada), que las claves no se guardan en ninguna tabla ni en la auditoría, la inmutabilidad del
-- rastro y el aislamiento entre dos empresas con RLS. Los mensajes de etiqueta los genera la propia prueba con la derivación de la base
-- (claves ficticias): no hay hardware.
begin;
select no_plan();
\ir fixtures/metodos_fichaje.sql
\ir fixtures/vectores_sdm.sql

insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), 'placas_nfc', true from unnest(array['a', 'b']) t;
insert into core.zona (id, tenant_id, sede_id, nombre) values
  (tests.id('zona-a1'), tests.id('tenant-a'), tests.id('sede-a1'), 'Vestuario'),
  (tests.id('zona-a2'), tests.id('tenant-a'), tests.id('sede-a1'), 'Muelle');
-- Una cuenta de la plataforma y una cuenta sin rol.
insert into auth.users (id, email) values (tests.id('user-superadmin'), 'plataforma@prueba.invalid'), (tests.id('user-sin-rol'), 'sinrol@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('user-superadmin'), null, 'superadmin');

select set_config('ops.kek_sdm', repeat('00', 32), true);
select dispositivos.importar_maestra(tests.id('tenant-a'), 1, (select clave from vec_maestra where tenant = 'a'));
select dispositivos.importar_maestra(tests.id('tenant-b'), 1, (select clave from vec_maestra where tenant = 'b'));

-- Mensaje de etiqueta como lo emitiría la NTAG 424 DNA: PICCData cifrado con la clave de metadatos y MAC con la de fichero de su época.
create function tests.sdm(p_t text, p_uid bytea, p_epoca int, p_ctr int, p_rel bytea default '\x0102030405') returns text
language plpgsql security definer as $$
declare
  m bytea := (select clave from vec_maestra where tenant = p_t);
  ctr bytea := set_byte(set_byte(set_byte('\x000000'::bytea, 0, p_ctr & 255), 1, (p_ctr >> 8) & 255), 2, (p_ctr >> 16) & 255);
begin
  return encode(dispositivos.aes_ecb(dispositivos.k_meta(m), '\xc7'::bytea || p_uid || ctr || p_rel), 'hex') || ':'
      || encode(dispositivos.sdm_mac(dispositivos.k_placa(m, p_uid, p_epoca, 2), p_uid, ctr, ''::bytea), 'hex');
end $$;
-- Las cinco claves esperadas de una etiqueta, derivadas aparte con la maestra de la prueba.
create function tests.kx(p_t text, p_uid text, p_epoca int) returns jsonb language sql security definer as $$
  select jsonb_agg(encode(dispositivos.k_placa((select clave from vec_maestra where tenant = p_t), decode(p_uid, 'hex'), p_epoca, n), 'hex') order by n)
    from generate_series(0, 4) n $$;
create function tests.guardar_v(p_n text, p_v text) returns void language sql as $$ insert into tests.k (n, v) values (p_n, p_v) on conflict (n) do update set v = excluded.v $$;
-- Claims de una sesión de Auth: nivel de autenticación, sesión y antigüedad del segundo factor en segundos.
create function tests.cl(p_sesion text default 's1', p_aal text default 'aal2', p_edad int default 0, p_amr boolean default true) returns jsonb language sql as $$
  select jsonb_build_object('aal', p_aal, 'session_id', tests.id(p_sesion))
      || case when p_amr then jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - p_edad)))
              else '{}'::jsonb end $$;
-- Las seis puertas del servicio de confianza, con las claims de la persona.
create function tests.sol(p_user text, p_uid text, p_tipo text default 'placa', p_sede text default 'sede-a1', p_zona text default null, p_trab text default null,
                          p_sust uuid default null, p_final text default 'activa', p_rep boolean default false, p_cl jsonb default tests.cl(), p_nombre text default null)
returns jsonb language plpgsql as $$
begin
  reset role;
  return dispositivos.borde_provision_solicitar(tests.id('user-' || p_user), p_cl, decode(p_uid, 'hex'), p_tipo, p_nombre,
    case when p_sede is null then null else tests.id(p_sede) end, case when p_zona is null then null else tests.id(p_zona) end,
    case when p_trab is null then null else tests.wr(p_trab) end, p_sust, p_final, p_rep);
end $$;
create function tests.cla(p_user text, p_conc uuid, p_uid text, p_etapa text, p_cl jsonb default tests.cl()) returns jsonb language plpgsql as $$
begin
  reset role;
  return dispositivos.borde_provision_claves_etapa(tests.id('user-' || p_user), p_cl, p_conc, decode(p_uid, 'hex'), p_etapa);
end $$;
create function tests.ver(p_user text, p_conc uuid, p_uid text, p_sdm text, p_cl jsonb default tests.cl()) returns jsonb language plpgsql as $$
begin
  reset role;
  return dispositivos.borde_provision_verificar(tests.id('user-' || p_user), p_cl, p_conc, decode(p_uid, 'hex'), p_sdm);
end $$;
create function tests.cer(p_user text, p_conc uuid, p_uid text, p_sdm text, p_cl jsonb default tests.cl()) returns jsonb language plpgsql as $$
begin
  reset role;
  return dispositivos.borde_provision_cerrar(tests.id('user-' || p_user), p_cl, p_conc, decode(p_uid, 'hex'), p_sdm);
end $$;
create function tests.anu(p_user text, p_conc uuid, p_motivo text default 'abandono', p_cl jsonb default tests.cl()) returns jsonb language plpgsql as $$
begin
  reset role;
  return dispositivos.borde_provision_anular(tests.id('user-' || p_user), p_cl, p_conc, p_motivo);
end $$;
create function tests.cmp(p_user text, p_sdm text, p_cl jsonb default tests.cl()) returns jsonb language plpgsql as $$
begin
  reset role;
  return dispositivos.borde_provision_comprobar(tests.id('user-' || p_user), p_cl, p_sdm);
end $$;
-- Una etiqueta completa por la ruta remota: concesión, claves nuevas y cierre con la primera lectura.
create function tests.alta_remota(p_user text, p_t text, p_uid text, p_tipo text, p_sede text, p_trab text default null, p_final text default 'activa') returns uuid
language plpgsql as $$
declare
  s jsonb;
  c jsonb;
begin
  s := tests.sol(p_user, p_uid, p_tipo, p_sede, null, p_trab, null, p_final);
  if s ->> 'estado' <> 'concedida' then raise exception 'solicitar: %', s; end if;
  c := tests.cla(p_user, (s ->> 'concesion_id')::uuid, p_uid, 'nuevas');
  if c ->> 'estado' <> 'entregadas' then raise exception 'claves: %', c; end if;
  c := tests.cer(p_user, (s ->> 'concesion_id')::uuid, p_uid, tests.sdm(p_t, decode(p_uid, 'hex'), (s ->> 'epoca')::int, 1));
  if c ->> 'estado' not in ('activa', 'reserva') then raise exception 'cierre: %', c; end if;
  return (s ->> 'placa_id')::uuid;
end $$;
-- Concesión de relleno para las pruebas de ritmo: no pasa por la función, así que no pide claves ni toca la etiqueta.
create function tests.relleno(p_t text, p_placa uuid, p_uid text, p_actor uuid, p_n int, p_estado text default 'confirmada', p_hace interval default '0') returns void language sql as $$
  insert into dispositivos.concesion_provision (tenant_id, placa_id, uid, actor, via, epoca, version_maestra, estado, cerrada_en, caduca_en, emitida_en)
  select tests.id('tenant-' || p_t), p_placa, decode(p_uid, 'hex'), p_actor, 'administrador', 1, 1, p_estado, now(), now() - p_hace + interval '10 minutes', now() - p_hace
    from generate_series(1, p_n) $$;
-- Las pruebas de ritmo necesitan partir de cero sin borrar la prueba de lo ocurrido: lo abierto se da por cerrado y se manda a hace tres días, y los
-- rechazos se olvidan. Solo con los disparadores de protección apagados en esta transacción, como no puede hacerlo ningún rol de la API.
create function tests.olvidar_abiertas(p_t text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('session_replication_role', 'replica', true);
  update dispositivos.concesion_provision set estado = 'anulada', cerrada_en = clock_timestamp(), motivo_cierre = 'limpieza',
         emitida_en = emitida_en - interval '3 days', caduca_en = caduca_en - interval '3 days'
   where tenant_id = tests.id('tenant-' || p_t) and estado = 'emitida' and caduca_en > clock_timestamp();
  perform set_config('session_replication_role', 'origin', true);
end $$;
create function tests.olvidar_rechazos() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('session_replication_role', 'replica', true);
  delete from dispositivos.provision_rechazo where true;
  perform set_config('session_replication_role', 'origin', true);
end $$;
create function tests.espera_audit(p_t text, p_accion text) returns bigint language sql as $$
  select count(*) from ledger.auditoria_admin a where a.tenant_id = tests.id('tenant-' || p_t) and a.accion = p_accion $$;

-- ===========================================================================================
-- 1. Estructura y permisos
-- ===========================================================================================
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'dispositivos' and c.relname in ('habilitacion_instalador', 'concesion_provision', 'provision_rechazo') and c.relrowsecurity),
  3::bigint, 'las tres tablas nuevas tienen RLS');
select is((select count(*) from pg_policy p where p.polrelid in ('dispositivos.habilitacion_instalador'::regclass, 'dispositivos.concesion_provision'::regclass, 'dispositivos.provision_rechazo'::regclass)
              and p.polcmd = 'r'), 3::bigint, 'cada una con su política de lectura');
select is((select count(*) from pg_policy p where p.polrelid in ('dispositivos.habilitacion_instalador'::regclass, 'dispositivos.concesion_provision'::regclass, 'dispositivos.provision_rechazo'::regclass)
              and p.polcmd <> 'r'), 0::bigint, 'y ninguna de escritura');
select is((select count(*) from pg_attribute a where a.attname = 'tenant_id' and not a.attisdropped
              and a.attrelid in ('dispositivos.habilitacion_instalador'::regclass, 'dispositivos.concesion_provision'::regclass, 'dispositivos.provision_rechazo'::regclass)),
  3::bigint, 'las tres llevan tenant_id');
select is((select count(*) from unnest(array['anon', 'authenticated', 'service_role', 'ops_borde']) r,
                                 unnest(array['dispositivos.habilitacion_instalador', 'dispositivos.concesion_provision', 'dispositivos.provision_rechazo']) t,
                                 unnest(array['insert', 'update', 'delete', 'truncate']) p
            where has_table_privilege(r, t, p)), 0::bigint, 'nadie de la API ni el servicio de confianza escribe en ellas directamente');
select is((select count(*) from unnest(array['anon', 'service_role', 'ops_borde']) r,
                                 unnest(array['dispositivos.habilitacion_instalador', 'dispositivos.concesion_provision', 'dispositivos.provision_rechazo']) t
            where has_table_privilege(r, t, 'select')), 0::bigint, 'y solo la API autenticada lee, con la política');
select is((select count(*) from pg_attribute a where a.attrelid = 'dispositivos.concesion_provision'::regclass and not a.attisdropped
              and a.attname ~* '(clave|secret|key|sdm|mensaje|picc)'), 0::bigint, 'la concesión no tiene ninguna columna donde guardar una clave ni un mensaje');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'dispositivos' and p.proname in ('borde_provision_solicitar', 'borde_provision_claves_etapa', 'borde_provision_verificar',
                  'borde_provision_cerrar', 'borde_provision_anular', 'borde_provision_comprobar') and has_function_privilege('ops_borde', p.oid, 'execute')),
  6::bigint, 'el servicio de confianza ejecuta las seis puertas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'authenticated', 'service_role', 'public']) r
            where ((n.nspname = 'dispositivos' and (p.proname like 'borde_provision%' or p.proname like 'provision_%' or p.proname = 'proteger_provision_remota'))
                   or (n.nspname = 'fich' and p.proname = 'registrar_etiqueta_nucleo'))
              and has_function_privilege(r, p.oid, 'execute')), 0::bigint, 'ningún usuario de la API ejecuta las puertas ni los auxiliares');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'dispositivos' and p.proname like 'provision_%' and p.proname <> 'proteger_provision_remota' and has_function_privilege('ops_borde', p.oid, 'execute')),
  0::bigint, 'el servicio de confianza no ejecuta los auxiliares sueltos, solo las puertas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('instalador_habilitar', 'instalador_revocar', 'instaladores', 'provisiones') and has_function_privilege('authenticated', p.oid, 'execute')),
  4::bigint, 'la consola ejecuta las cuatro funciones de gestión');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('instalador_habilitar', 'instalador_revocar', 'instaladores', 'provisiones') and has_function_privilege('anon', p.oid, 'execute')),
  0::bigint, 'anon no ejecuta ninguna');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where ((n.nspname = 'dispositivos' and (p.proname like 'borde_provision%' or p.proname like 'provision_%' or p.proname = 'proteger_provision_remota'))
                   or (n.nspname = 'api' and p.proname in ('instalador_habilitar', 'instalador_revocar', 'instaladores', 'provisiones'))
                   or (n.nspname = 'fich' and p.proname = 'registrar_etiqueta_nucleo'))
              and p.proname not in ('proteger_provision_remota', 'provision_limites', 'provision_url_base', 'provision_ajustes')
              and (not p.prosecdef or not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%'))),
  0::bigint, 'las funciones nuevas son SECURITY DEFINER con search_path fijo');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'dispositivos' and p.proname in ('proteger_provision_remota', 'provision_limites', 'provision_url_base', 'provision_ajustes')
              and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint, 'y las puras, con search_path fijo también');
select is(dispositivos.provision_limites() ->> 'caducidad_s', '600', 'una concesión dura diez minutos');
select is(dispositivos.provision_ajustes() ->> 'esquema', 'ops-sdm-v1', 'el descriptor de ajustes SDM es el esquema ops-sdm-v1');

-- ===========================================================================================
-- 2. Habilitación de instaladores
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is((api.instalador_habilitar(tests.id('user-supervisor-a'), 24, 'Instalación de la sede Centro')) ->> 'estado', 'activa', 'el administrador habilita a una cuenta de su empresa');
select tests.guardar_v('hab1', (select id::text from dispositivos.habilitacion_instalador where user_id = tests.id('user-supervisor-a') and estado = 'activa'));
select is((select caduca_en - concedida_en from dispositivos.habilitacion_instalador where id = tests.u('hab1')), interval '24 hours', 'la habilitación dura lo que se pidió');
select throws_ok($$select api.instalador_habilitar(tests.id('user-supervisor-a'), 0, 'Instalación de la sede Centro')$$, '22023', null, 'menos de una hora no vale');
select throws_ok($$select api.instalador_habilitar(tests.id('user-supervisor-a'), 721, 'Instalación de la sede Centro')$$, '22023', null, 'más de 30 días tampoco');
select throws_ok($$select api.instalador_habilitar(tests.id('user-supervisor-a'), 24, 'no')$$, '22023', null, 'el motivo es obligatorio');
select throws_ok($$select api.instalador_habilitar(tests.id('user-admin_tenant-a'), 24, 'Instalación de la sede Centro')$$, '22023', null, 'un administrador no necesita habilitación');
select throws_ok($$select api.instalador_habilitar(tests.id('user-supervisor-b'), 24, 'Instalación de otra empresa')$$, '42501', null, 'no se habilita a una cuenta de otra empresa');
select throws_ok($$select api.instalador_habilitar(tests.id('user-superadmin'), 24, 'Cuenta de plataforma')$$, '42501', null, 'ni a la plataforma');
select throws_ok($$select api.instalador_habilitar(gen_random_uuid(), 24, 'Cuenta que no existe')$$, '42501', null, 'ni a una cuenta que no existe');
-- Renovar sustituye: queda una sola vigente.
select is((api.instalador_habilitar(tests.id('user-supervisor-a'), 48, 'Renovación para la sede Norte')) ->> 'estado', 'activa', 'renovar concede otra');
select is((select count(*) from dispositivos.habilitacion_instalador where user_id = tests.id('user-supervisor-a') and estado = 'activa'), 1::bigint, 'y solo queda una vigente por cuenta');
select is((select motivo_revocacion from dispositivos.habilitacion_instalador where id = tests.u('hab1')), 'sustituida', 'la anterior queda revocada como sustituida');
select tests.guardar_v('hab2', (select id::text from dispositivos.habilitacion_instalador where user_id = tests.id('user-supervisor-a') and estado = 'activa'));
select is((select count(*) from jsonb_array_elements(api.instaladores()) e where e ->> 'correo' = 'supervisor-a@prueba.invalid'), 2::bigint, 'la consola lista las dos con el correo de la cuenta');
select is((select e ->> 'estado' from jsonb_array_elements(api.instaladores()) e where e ->> 'id' = tests.v('hab2')), 'activa', 'una activa');
select is((select e ->> 'estado' from jsonb_array_elements(api.instaladores()) e where e ->> 'id' = tests.v('hab1')), 'revocada', 'y otra revocada');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.instalador_habilitar(tests.id('user-operario-a'), 24, 'Instalación de la sede Centro')$$, '42501', null, 'un supervisor no habilita');
select throws_ok($$select api.instaladores()$$, '42501', null, 'ni lista las habilitaciones');
select throws_ok($$select api.provisiones()$$, '42501', null, 'ni el historial de provisiones');
select throws_ok(format($$select api.instalador_revocar(%L, 'Prueba de revocación')$$, tests.v('hab2')), '42501', null, 'ni revoca');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.instalador_habilitar(tests.id('user-operario-a'), 24, 'Instalación de la sede Centro')$$, '42501', null, 'el administrador sin segundo factor tampoco habilita');
select tests.anonimo();
select throws_ok($$select api.instaladores()$$, '42501', null, 'anon no entra');
select tests.actuar('admin_tenant', 'b');
select throws_ok(format($$select api.instalador_revocar(%L, 'Prueba de revocación')$$, tests.v('hab2')), '42501', null, 'B no revoca una habilitación de A (mismo error que una inexistente)');
select is((select count(*) from jsonb_array_elements(api.instaladores()) e), 0::bigint, 'B no ve las habilitaciones de A');
reset role;
select is(tests.espera_audit('a', 'habilitar_instalador'), 2::bigint, 'cada habilitación queda en la cadena de auditoría de la empresa');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'habilitar_instalador' and actor = ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-admin_tenant-a'))),
  2::bigint, 'con el autor seudonimizado');

-- ===========================================================================================
-- 3. El recorrido completo de una etiqueta
-- ===========================================================================================
select set_config('ops.nfc_url_base', '', true);
select tests.guardar_v('s1', (tests.sol('admin_tenant-a', '04e10000000001', 'placa', 'sede-a1', 'zona-a1', null, null, 'activa', false, tests.cl(), 'Entrada principal'))::text);
select is((tests.v('s1')::jsonb) ->> 'estado', 'concedida', 'el administrador pide una concesión para una placa nueva');
select tests.guardar_v('c1', (tests.v('s1')::jsonb) ->> 'concesion_id');
select is((select estado || '/' || tipo || '/' || epoca || '/' || coalesce(nombre, '') from dispositivos.placa where uid = '\x04e10000000001'), 'en_provision/placa/1/Entrada principal',
  'la etiqueta queda registrada en provisión, con su nombre y su época 1');
select is((tests.v('s1')::jsonb) -> 'epoca_anterior', 'null'::jsonb, 'la primera época parte de las claves de fábrica: no hay época anterior');
select is((tests.v('s1')::jsonb) -> 'etapas', '["nuevas"]'::jsonb, 'y solo hay una etapa de claves');
select is(((tests.v('s1')::jsonb) ->> 'caduca_en_s')::int, 600, 'la concesión caduca en diez minutos');
select is((tests.v('s1')::jsonb) #>> '{url,base}', 'https://placa.opskron.invalid/n', 'sin dirección configurada, la de ensayo');
select is(((tests.v('s1')::jsonb) #> '{url,de_ensayo}')::text, 'true', 'y la respuesta lo avisa');
select is((tests.v('s1')::jsonb) #>> '{url,ref}', (select id::text from dispositivos.placa where uid = '\x04e10000000001'), 'el identificador de la URL es el de la etiqueta en el servidor');
select is((tests.v('s1')::jsonb) #>> '{ajustes_sdm,esquema}', 'ops-sdm-v1', 'el servidor fija los ajustes SDM');
select ok(not ((tests.v('s1')::jsonb) ? 'claves'), 'la concesión no lleva claves');
select is((select count(*) from dispositivos.concesion_provision where id = tests.u('c1') and anteriores_entregadas_en is null and nuevas_entregadas_en is null and estado = 'emitida'), 1::bigint,
  'y nada se ha entregado todavía');
-- La dirección la fija el servidor: una válida se respeta, una inválida vuelve a la de ensayo.
select set_config('ops.nfc_url_base', 'https://placa.opskron.com/n', true);
select is(dispositivos.provision_url_base(), 'https://placa.opskron.com/n', 'una dirección https válida se respeta');
select is(dispositivos.provision_url_base(), 'https://placa.opskron.com/n', 'sin cambios por consultarla dos veces');
select set_config('ops.nfc_url_base', 'http://placa.opskron.com/n', true);
select is(dispositivos.provision_url_base(), 'https://placa.opskron.invalid/n', 'http no vale');
select set_config('ops.nfc_url_base', 'https://placa.opskron.com/n/', true);
select is(dispositivos.provision_url_base(), 'https://placa.opskron.invalid/n', 'ni una barra final');
select set_config('ops.nfc_url_base', 'https://placa.opskron.com/n?x=1', true);
select is(dispositivos.provision_url_base(), 'https://placa.opskron.invalid/n', 'ni parámetros');
select set_config('ops.nfc_url_base', 'https://placa.opskron.com/n x', true);
select is(dispositivos.provision_url_base(), 'https://placa.opskron.invalid/n', 'ni espacios');
select set_config('ops.nfc_url_base', '', true);

-- Antes de las claves no se puede verificar ni cerrar.
select is((tests.ver('admin_tenant-a', tests.u('c1'), '04e10000000001', tests.sdm('a', '\x04e10000000001', 1, 1))) ->> 'motivo', 'faltan_las_claves_nuevas', 'sin pedir las claves nuevas no se verifica');
select is((tests.cer('admin_tenant-a', tests.u('c1'), '04e10000000001', tests.sdm('a', '\x04e10000000001', 1, 1))) ->> 'motivo', 'faltan_las_claves_nuevas', 'ni se cierra');
-- Claves: solo para el UID de la concesión.
select is((tests.cla('admin_tenant-a', tests.u('c1'), '04e10000000002', 'nuevas')) ->> 'motivo', 'uid_no_coincide', 'las claves no se entregan para otro UID');
select is((tests.cla('admin_tenant-a', tests.u('c1'), '04e100', 'nuevas')) ->> 'motivo', 'uid_no_coincide', 'ni con un UID de otra longitud');
select is((tests.cla('admin_tenant-a', tests.u('c1'), '04e10000000001', 'otras')) ->> 'motivo', 'etapa_no_valida', 'ni de una etapa inventada');
select is((tests.cla('admin_tenant-a', tests.u('c1'), '04e10000000001', 'anteriores')) ->> 'motivo', 'etapa_no_necesaria', 'la primera época no tiene claves anteriores que entregar');
select is((tests.cla('admin_tenant-a', tests.u('c1'), '04e10000000001', 'nuevas', tests.cl('s2'))) ->> 'motivo', 'concesion_desconocida', 'desde otra sesión de la misma cuenta, tampoco');
select is((tests.cla('supervisor-a', tests.u('c1'), '04e10000000001', 'nuevas')) ->> 'motivo', 'concesion_desconocida', 'ni otra cuenta de la empresa, aunque sea instalador');
select is((tests.cla('admin_tenant-b', tests.u('c1'), '04e10000000001', 'nuevas')) ->> 'motivo', 'concesion_desconocida', 'ni el administrador de otra empresa (mismo mensaje que si no existiera)');
select is((select count(*) from dispositivos.concesion_provision where id = tests.u('c1') and nuevas_entregadas_en is null), 1::bigint, 'ningún intento fallido gastó la etapa');
select tests.guardar_v('k1', (tests.cla('admin_tenant-a', tests.u('c1'), '04e10000000001', 'nuevas'))::text);
select is((tests.v('k1')::jsonb) ->> 'estado', 'entregadas', 'con el UID, la sesión y la cuenta correctos se entregan las claves nuevas');
select is((tests.v('k1')::jsonb) -> 'claves', tests.kx('a', '04e10000000001', 1), 'son las cinco que deriva la maestra del cliente para ese UID y esa época');
select is(jsonb_array_length((tests.v('k1')::jsonb) -> 'claves'), 5, 'cinco claves');
select is(((tests.v('k1')::jsonb) ->> 'version_clave')::int, 1, 'con la versión de clave igual a la época');
select is((tests.cla('admin_tenant-a', tests.u('c1'), '04e10000000001', 'nuevas')) ->> 'motivo', 'etapa_ya_entregada', 'la misma etapa no se entrega dos veces');
select is((select count(*) from dispositivos.concesion_provision where id = tests.u('c1') and nuevas_entregadas_en is not null), 1::bigint, 'queda anotado cuándo se entregó');
-- Verificación previa: el servidor decide si la etiqueta quedó bien provisionada.
select is((tests.ver('admin_tenant-a', tests.u('c1'), '04e10000000001', tests.sdm('a', '\x04e10000000001', 1, 1))) -> 'valido', 'true'::jsonb, 'un mensaje con las claves nuevas es válido');
select is((tests.ver('admin_tenant-a', tests.u('c1'), '04e10000000001', tests.sdm('a', '\x04e10000000001', 1, 1))) ->> 'contador', '1', 'con su contador');
select is((tests.ver('admin_tenant-a', tests.u('c1'), '04e10000000001', tests.sdm('a', '\x04e10000000001', 2, 1))) ->> 'motivo', 'mac_invalido', 'un mensaje de otra época no vale');
select is((tests.ver('admin_tenant-a', tests.u('c1'), '04e10000000001', tests.sdm('b', '\x04e10000000001', 1, 1))) ->> 'motivo', 'mac_invalido', 'ni uno con la maestra de otra empresa');
select is((tests.ver('admin_tenant-a', tests.u('c1'), '04e10000000001', 'no es un mensaje')) ->> 'motivo', 'formato', 'ni uno mal formado');
select is((select verificaciones from dispositivos.concesion_provision where id = tests.u('c1')), 5, 'cada comprobación cuenta, hasta cinco');
select is((tests.ver('admin_tenant-a', tests.u('c1'), '04e10000000001', tests.sdm('a', '\x04e10000000001', 1, 1))) ->> 'motivo', 'demasiadas_verificaciones', 'la sexta se rechaza');
select is((select estado from dispositivos.placa where uid = '\x04e10000000001'), 'en_provision', 'verificar no activa la etiqueta');
select is((select count(*) from dispositivos.lectura_placa where placa_id = (select id from dispositivos.placa where uid = '\x04e10000000001')), 0::bigint, 'ni consume el contador');
-- Cierre.
select is((tests.cer('admin_tenant-a', tests.u('c1'), '04e10000000001', tests.sdm('a', '\x04e10000000001', 2, 1))) ->> 'motivo', 'la_placa_no_verifica_con_las_claves_nuevas', 'un mensaje que no verifica no cierra');
select is((tests.cer('admin_tenant-a', tests.u('c1'), '04e10000000002', tests.sdm('a', '\x04e10000000001', 1, 1))) ->> 'motivo', 'uid_no_coincide', 'ni con otro UID');
select is((select estado from dispositivos.placa where uid = '\x04e10000000001'), 'en_provision', 'sigue en provisión');
select is((tests.cer('admin_tenant-a', tests.u('c1'), '04e10000000001', tests.sdm('a', '\x04e10000000001', 1, 1))) ->> 'estado', 'activa', 'con el mensaje bueno la etiqueta se activa');
select is((select estado || '/' || contador_max from dispositivos.placa where uid = '\x04e10000000001'), 'activa/1', 'con el contador de la lectura ya visto');
select is((select count(*) from dispositivos.lectura_placa where placa_id = (select id from dispositivos.placa where uid = '\x04e10000000001') and resultado = 'provision' and contador = 1), 1::bigint,
  'la lectura de provisión queda en el registro de contadores');
select is((select estado || '/' || contador_cierre from dispositivos.concesion_provision where id = tests.u('c1')), 'confirmada/1', 'la concesión queda confirmada');
select is((tests.cer('admin_tenant-a', tests.u('c1'), '04e10000000001', tests.sdm('a', '\x04e10000000001', 1, 1))) ->> 'motivo', 'concesion_cerrada', 'una concesión cerrada no se vuelve a cerrar');
select is((tests.cla('admin_tenant-a', tests.u('c1'), '04e10000000001', 'nuevas')) ->> 'motivo', 'concesion_cerrada', 'ni da claves');
select is((select resultado from dispositivos.verificar_sdm(tests.id('tenant-a'), tests.sdm('a', '\x04e10000000001', 1, 2))), 'valido', 'la siguiente lectura de la etiqueta ya es válida para fichar');
select is((tests.cmp('admin_tenant-a', tests.sdm('a', '\x04e10000000001', 1, 3))) ->> 'resultado', 'valido', 'y la orden «comprobar» la reconoce sin gastar el contador');
select is((tests.cmp('admin_tenant-a', tests.sdm('b', '\x04e10000000001', 1, 3))) ->> 'resultado', 'mac_invalido', 'una de otra empresa, no');
select is((select count(*) from dispositivos.lectura_placa where placa_id = (select id from dispositivos.placa where uid = '\x04e10000000001')), 1::bigint, 'comprobar no escribe lecturas');
select is((tests.cmp('admin_tenant-a', 'nada')) ->> 'resultado', 'formato', 'comprobar rechaza un mensaje mal formado');
-- Auditoría: quién, qué y cuándo.
select is(tests.espera_audit('a', 'provision_remota_concedida'), 1::bigint, 'la concesión queda en la cadena de auditoría');
select is(tests.espera_audit('a', 'provision_remota_claves'), 1::bigint, 'la entrega de claves también, una vez');
select is(tests.espera_audit('a', 'provision_remota_confirmada'), 1::bigint, 'y la confirmación');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion like 'provision_remota%' and accion <> 'provision_remota_rechazada' and actor = ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-admin_tenant-a'))),
  (select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion like 'provision_remota%' and accion <> 'provision_remota_rechazada'), 'todas con el autor seudonimizado');
select is((select despues::jsonb ->> 'uid_fin' from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'provision_remota_claves'), '0001', 'con el final del UID y no el UID entero');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion like 'provision_remota%' and (coalesce(antes, '') || coalesce(despues, '')) ~* '[0-9a-f]{32}'), 0::bigint,
  'ni ninguna cadena de 32 cifras hexadecimales, que es lo que mide una clave');

-- ===========================================================================================
-- 4. Reprovisión, reanudación y destinos
-- ===========================================================================================
select tests.olvidar_rechazos();
select is((tests.sol('admin_tenant-a', '04e10000000001', 'placa', 'sede-a1', 'zona-a1')) ->> 'motivo', 'etiqueta_ya_registrada', 'una etiqueta ya activa no se vuelve a provisionar por descuido');
select is((select estado from dispositivos.placa where uid = '\x04e10000000001'), 'activa', 'y sigue activa');
select tests.guardar_v('s2', (tests.sol('admin_tenant-a', '04e10000000001', 'placa', 'sede-a1', 'zona-a1', null, null, 'activa', true))::text);
select is((tests.v('s2')::jsonb) ->> 'estado', 'concedida', 'pidiéndolo expresamente se reprovisiona');
select tests.guardar_v('c2', (tests.v('s2')::jsonb) ->> 'concesion_id');
select is((tests.v('s2')::jsonb) ->> 'epoca', '2', 'con la época siguiente');
select is((tests.v('s2')::jsonb) ->> 'epoca_anterior', '1', 'y la anterior como partida');
select is((tests.v('s2')::jsonb) -> 'etapas', '["anteriores","nuevas"]'::jsonb, 'con dos etapas de claves');
select is(((tests.v('s2')::jsonb) -> 'reprovision')::text, 'true', 'marcada como reprovisión');
select is((select estado || '/' || epoca from dispositivos.placa where uid = '\x04e10000000001'), 'en_provision/2', 'la etiqueta pasa a provisión y su época sube');
select is((select resultado from dispositivos.verificar_sdm(tests.id('tenant-a'), tests.sdm('a', '\x04e10000000001', 1, 9))), 'epoca_antigua', 'las lecturas de la época anterior dejan de valer desde ese instante');
select is((tests.cla('admin_tenant-a', tests.u('c2'), '04e10000000001', 'anteriores')) -> 'claves', tests.kx('a', '04e10000000001', 1), 'las claves anteriores son las de la época 1');
select is((tests.cla('admin_tenant-a', tests.u('c2'), '04e10000000001', 'anteriores')) ->> 'motivo', 'etapa_ya_entregada', 'y se entregan una sola vez');
select is((tests.cla('admin_tenant-a', tests.u('c2'), '04e10000000001', 'nuevas')) -> 'claves', tests.kx('a', '04e10000000001', 2), 'las nuevas son las de la época 2');
select is((tests.cer('admin_tenant-a', tests.u('c2'), '04e10000000001', tests.sdm('a', '\x04e10000000001', 1, 10))) ->> 'motivo', 'la_placa_no_verifica_con_las_claves_nuevas', 'un mensaje de la época vieja no cierra la nueva');
select is((tests.cer('admin_tenant-a', tests.u('c2'), '04e10000000001', tests.sdm('a', '\x04e10000000001', 2, 1))) ->> 'estado', 'activa', 'con la época nueva se activa');
select is((select epoca || '/' || contador_max from dispositivos.placa where uid = '\x04e10000000001'), '2/1', 'con su contador desde cero');
select is(tests.espera_audit('a', 'provision_remota_reprovision'), 1::bigint, 'la reprovisión queda en la cadena de auditoría');
select is((select antes::jsonb ->> 'epoca' from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'provision_remota_reprovision'), '1', 'con la época de la que partía');
-- Tope de épocas: la versión de clave de la etiqueta es de un byte.
update dispositivos.placa set epoca = 255 where uid = '\x04e10000000001';
select is((tests.sol('admin_tenant-a', '04e10000000001', 'placa', 'sede-a1', 'zona-a1', null, null, 'activa', true)) ->> 'motivo', 'epoca_agotada', 'la época 255 es la última');

-- Reanudación: una etiqueta que quedó a medias se retoma con otra concesión, y la anterior deja de valer.
select tests.guardar_v('s3', (tests.sol('admin_tenant-a', '04e10000000003', 'placa', 'sede-a1', 'zona-a2'))::text);
select tests.guardar_v('c3', (tests.v('s3')::jsonb) ->> 'concesion_id');
select is((tests.cla('admin_tenant-a', tests.u('c3'), '04e10000000003', 'nuevas')) ->> 'estado', 'entregadas', 'primer intento: se entregan las claves y la herramienta se corta');
select tests.guardar_v('s4', (tests.sol('admin_tenant-a', '04e10000000003', 'placa', 'sede-a1', 'zona-a2'))::text);
select tests.guardar_v('c4', (tests.v('s4')::jsonb) ->> 'concesion_id');
select is((tests.v('s4')::jsonb) ->> 'estado', 'concedida', 'segundo intento: el servidor retoma la etiqueta que seguía en provisión');
select is((tests.v('s4')::jsonb) ->> 'epoca', '1', 'con la misma época');
select is((tests.v('s4')::jsonb) ->> 'reprovision', 'false', 'sin contarlo como reprovisión');
select is((select estado || '/' || motivo_cierre from dispositivos.concesion_provision where id = tests.u('c3')), 'anulada/sustituida', 'la concesión anterior queda anulada');
select is((tests.cla('admin_tenant-a', tests.u('c3'), '04e10000000003', 'nuevas')) ->> 'motivo', 'concesion_cerrada', 'y ya no da claves');
select is((tests.cla('admin_tenant-a', tests.u('c4'), '04e10000000003', 'nuevas')) ->> 'estado', 'entregadas', 'la nueva entrega las suyas, una vez más para este intento');
select is((tests.anu('admin_tenant-a', tests.u('c4'), 'error_herramienta')) ->> 'estado', 'anulada', 'la herramienta puede anular una concesión que no va a usar');
select is((tests.anu('admin_tenant-a', tests.u('c4'))) ->> 'motivo', 'concesion_cerrada', 'una sola vez');
select is((tests.anu('admin_tenant-a', gen_random_uuid())) ->> 'motivo', 'concesion_desconocida', 'una concesión que no existe no se anula');
select is((tests.anu('admin_tenant-b', tests.u('c4'))) ->> 'motivo', 'concesion_desconocida', 'ni la de otra empresa');
select is((tests.anu('admin_tenant-a', tests.u('c4'), 'porque sí')) ->> 'motivo', 'motivo_no_valido', 'el motivo es de una lista');
-- Destinos.
select is((tests.sol('admin_tenant-a', '04e10000000003', 'tarjeta', null, null, 'tr-a1')) ->> 'motivo', 'destino_no_coincide', 'no se cambia el tipo de una etiqueta en provisión');
select is((tests.sol('admin_tenant-a', '04e10000000003', 'placa', 'sede-a2', 'zona-a2')) ->> 'motivo', 'destino_no_coincide', 'ni su sede');
select is((tests.sol('admin_tenant-a', '04e10000000003', 'placa', 'sede-a1', 'zona-a1')) ->> 'motivo', 'destino_no_coincide', 'ni su zona');
select is((tests.sol('admin_tenant-a', '04e10000000003', 'placa', 'sede-a1', 'zona-a2')) ->> 'estado', 'concedida', 'el mismo destino se acepta');
select is((tests.sol('admin_tenant-a', '04e10000000003', 'placa', null, null)) ->> 'estado', 'concedida', 'y sin repetirlo, también: se conserva el registrado');
-- Una etiqueta registrada antes en la consola se retoma con la herramienta.
select is(fich.borde_registrar_etiqueta(tests.id('user-admin_tenant-a'), tests.cl(), '\x04e10000000004', 'placa', 'Almacén', tests.id('sede-a1'), null, null) ->> 'estado', 'registrada',
  'registrada antes por la consola');
select is((tests.sol('admin_tenant-a', '04e10000000004', 'placa', null, null)) ->> 'estado', 'concedida', 'la provisión remota la retoma');
-- Tarjeta, sustitución y reserva.
select tests.olvidar_rechazos();
select ok(tests.alta_remota('admin_tenant-a', 'a', '04e10000000005', 'tarjeta', null, 'tr-a1') is not null, 'una tarjeta se provisiona por la ruta remota');
select is((select tipo || '/' || estado || '/' || (select worker_ref::text from core.trabajador where id = trabajador_id) from dispositivos.placa where uid = '\x04e10000000005'),
  'tarjeta/activa/' || tests.wr('tr-a1'), 'una tarjeta queda a nombre de su persona');
select is((tests.sol('admin_tenant-a', '04e10000000006', 'tarjeta', null, null, 'tr-a1')) ->> 'motivo', 'ya_tiene_tarjeta', 'una persona solo tiene una tarjeta viva');
select is((tests.sol('admin_tenant-a', '04e10000000006', 'tarjeta', null, null, 'tr-b1')) ->> 'motivo', 'trabajador_desconocido', 'ni una tarjeta de una persona de otra empresa');
select is((tests.sol('admin_tenant-a', '04e10000000006', 'tarjeta', null, null, 'tr-a1', (select id from dispositivos.placa where uid = '\x04e10000000005'))) ->> 'estado', 'concedida',
  'sustituir una tarjeta registra la nueva');
select is((select estado || '/' || motivo_revocacion from dispositivos.placa where uid = '\x04e10000000005'), 'revocada/sustitucion', 'y revoca la anterior en la misma operación');
select tests.olvidar_abiertas('a');
select is((tests.sol('admin_tenant-a', '04e10000000005', 'tarjeta', null, null, 'tr-a1')) ->> 'motivo', 'etiqueta_revocada', 'una revocada no se vuelve a provisionar');
select is((tests.sol('admin_tenant-a', '04e10000000006', 'tarjeta', null, null, 'tr-a1', gen_random_uuid())) ->> 'motivo', 'sustitucion_solo_en_alta_nueva', 'sustituir no vale con un UID ya registrado');
select tests.olvidar_abiertas('a');
select ok(tests.alta_remota('admin_tenant-a', 'a', '04e10000000007', 'placa', 'sede-a1', null, 'reserva') is not null, 'una etiqueta de repuesto se provisiona con estado final «reserva»');
select is((select estado from dispositivos.placa where uid = '\x04e10000000007'), 'reserva', 'una etiqueta de repuesto termina «en reserva»');
select is((select resultado from dispositivos.verificar_sdm(tests.id('tenant-a'), tests.sdm('a', '\x04e10000000007', 1, 2))), 'placa_en_reserva', 'y el servidor la rechaza hasta que se active');
-- Entradas no válidas.
select tests.olvidar_rechazos();
select is((tests.sol('admin_tenant-a', '04e100', 'placa', 'sede-a1')) ->> 'motivo', 'uid_no_valido', 'un UID de otra longitud');
select is((tests.sol('admin_tenant-a', '04e10000000008', 'otra', 'sede-a1')) ->> 'motivo', 'tipo_no_valido', 'un tipo inventado');
select is((tests.sol('admin_tenant-a', '04e10000000008', 'placa', 'sede-a1', null, null, null, 'retirada')) ->> 'motivo', 'estado_final_no_valido', 'un estado final inventado');
select is((tests.sol('admin_tenant-a', '04e10000000008', 'placa', null)) ->> 'motivo', 'sede_no_valida', 'una placa nueva necesita sede');
select is((tests.sol('admin_tenant-a', '04e10000000008', 'placa', 'sede-b1')) ->> 'motivo', 'sede_no_valida', 'y de la empresa');
select is((tests.sol('admin_tenant-a', '04e10000000008', 'placa', 'sede-a1', null, 'tr-a1')) ->> 'motivo', 'una_placa_no_tiene_titular', 'una placa no tiene titular');
select is((select count(*) from dispositivos.placa where uid = '\x04e10000000008'), 0::bigint, 'nada de eso dejó una etiqueta a medias');
-- Otra empresa: mismo mensaje que si el UID no se pudiera registrar.
select is((tests.sol('admin_tenant-b', '04e10000000001', 'placa', 'sede-b1')) ->> 'motivo', 'uid_no_registrable', 'el administrador de B no provisiona un UID de A');
select is((select tenant_id from dispositivos.placa where uid = '\x04e10000000001'), tests.id('tenant-a'), 'que sigue siendo de A');
select is((select count(*) from dispositivos.concesion_provision where tenant_id = tests.id('tenant-b')), 0::bigint, 'y B no obtuvo ninguna concesión');
select ok(tests.alta_remota('admin_tenant-b', 'b', '04e20000000001', 'placa', 'sede-b1') is not null, 'B provisiona una placa');
select is((select estado from dispositivos.placa where uid = '\x04e20000000001' and tenant_id = tests.id('tenant-b')), 'activa', 'B provisiona la suya con su propia maestra');
select is((select resultado from dispositivos.verificar_sdm(tests.id('tenant-a'), tests.sdm('b', '\x04e20000000001', 1, 2))), 'mac_invalido', 'y su mensaje no vale en A');
select is((select resultado from dispositivos.verificar_sdm(tests.id('tenant-b'), tests.sdm('b', '\x04e20000000001', 1, 2))), 'valido', 'pero sí en B');
select is((tests.sol('admin_tenant-a', '04e20000000001', 'placa', 'sede-a1')) ->> 'motivo', 'uid_no_registrable', 'y A no provisiona el UID de B, con el mismo mensaje');

-- ===========================================================================================
-- 5. Quién puede y quién no
-- ===========================================================================================
select tests.olvidar_rechazos();
select tests.olvidar_abiertas('a');
select tests.guardar_v('rech0', (select count(*) from dispositivos.provision_rechazo)::text);
select is((tests.sol('sin-rol', '04e10000000009')) ->> 'motivo', 'sin_rol_vigente', 'una cuenta sin rol no provisiona');
select is((tests.sol('superadmin', '04e10000000009')) ->> 'motivo', 'sin_rol_vigente', 'ni la plataforma');
select is((select count(*) from dispositivos.provision_rechazo), tests.v('rech0')::bigint, 'sin empresa no hay a quién anotar el rechazo: no queda rastro de esos dos');
select is((tests.sol('operario-a', '04e10000000009')) ->> 'motivo', 'sin_permiso', 'un operario sin habilitación no provisiona');
select is((tests.sol('dispatcher-a', '04e10000000009')) ->> 'motivo', 'sin_permiso', 'ni un dispatcher');
select is((tests.sol('admin_tenant-a', '04e10000000009', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s1', 'aal1'))) ->> 'motivo', 'pide_segundo_factor', 'el administrador sin segundo factor, tampoco');
select is((tests.sol('admin_tenant-a', '04e10000000009', 'placa', 'sede-a1', null, null, null, 'activa', false, '{}'::jsonb)) ->> 'motivo', 'pide_segundo_factor', 'ni sin claims');
select is((tests.sol('admin_tenant-a', '04e10000000009', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s1', 'aal2', 5 * 3600))) ->> 'motivo', 'segundo_factor_antiguo',
  'ni con un segundo factor de hace cinco horas');
select is((tests.sol('admin_tenant-a', '04e10000000009', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s1', 'aal2', 3 * 3600))) ->> 'estado', 'concedida', 'con uno de hace tres horas sí');
select is((tests.sol('admin_tenant-a', '04e10000000010', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s1', 'aal2', 0, false))) ->> 'motivo', 'segundo_factor_sin_fecha',
  'B-5: sin la marca de tiempo del segundo factor en las claims no se puede saber si es reciente, y se rechaza');
select is((tests.sol('admin_tenant-a', '04e10000000010', 'placa', 'sede-a1', null, null, null, 'activa', false,
  jsonb_build_object('aal', 'aal2', 'amr', jsonb_build_array(jsonb_build_object('method', 'totp'))))) ->> 'motivo', 'segundo_factor_sin_fecha', 'ni con un amr que no lleva la marca de tiempo');
select is((tests.sol('admin_tenant-a', '04e10000000010', 'placa', 'sede-a1', null, null, null, 'activa', false,
  jsonb_build_object('aal', 'aal2', 'amr', jsonb_build_array(jsonb_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint))))) ->> 'motivo', 'sesion_sin_identificador',
  'ni un token sin session_id: la concesión se ata a la sesión');
-- El instalador habilitado provisiona; con la habilitación vencida o revocada, no.
select is((tests.sol('supervisor-a', '04e10000000011', 'placa', 'sede-a1', 'zona-a1', null, null, 'activa', false, tests.cl('s5'))) ->> 'estado', 'concedida', 'el instalador habilitado pide su concesión');
select tests.guardar_v('c5', (tests.sol('supervisor-a', '04e10000000011', 'placa', 'sede-a1', 'zona-a1', null, null, 'activa', false, tests.cl('s5'))) ->> 'concesion_id');
select is((select via || '/' || (habilitacion_id = tests.u('hab2'))::text from dispositivos.concesion_provision where id = tests.u('c5')), 'instalador/true', 'la concesión queda atada a su habilitación');
select is((tests.cla('supervisor-a', tests.u('c5'), '04e10000000011', 'nuevas', tests.cl('s5'))) -> 'claves', tests.kx('a', '04e10000000011', 1), 'y recibe las claves de esa etiqueta');
select is((tests.cla('admin_tenant-a', tests.u('c5'), '04e10000000011', 'anteriores')) ->> 'motivo', 'concesion_desconocida', 'el administrador no usa la concesión de otro');
select is((tests.cer('supervisor-a', tests.u('c5'), '04e10000000011', tests.sdm('a', '\x04e10000000011', 1, 1), tests.cl('s5'))) ->> 'estado', 'activa', 'el instalador cierra la etiqueta');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from jsonb_array_elements(api.provisiones()) e where e ->> 'quien' = 'supervisor-a@prueba.invalid' and e ->> 'estado' = 'confirmada'), 1::bigint,
  'el administrador ve en la consola quién provisionó qué');
select is((select e ->> 'uid_fin' from jsonb_array_elements(api.provisiones(1)) e), '0011', 'con el final del UID y el límite que pida');
select throws_ok($$select api.provisiones(0)$$, '22023', null, 'el límite del historial tiene tope');
reset role;
select is((tests.sol('operario-a', '04e10000000012', 'placa', 'sede-a1')) ->> 'motivo', 'sin_permiso', 'sin habilitación, el operario sigue sin poder');
-- Habilitación vencida (fila antigua insertada directamente: el servicio no deja crearla así).
insert into dispositivos.habilitacion_instalador (tenant_id, user_id, motivo, concedida_por, concedida_en, caduca_en)
values (tests.id('tenant-a'), tests.id('user-operario-a'), 'Habilitación de ayer', gen_random_uuid(), now() - interval '2 days', now() - interval '1 day');
select is((tests.sol('operario-a', '04e10000000012', 'placa', 'sede-a1')) ->> 'motivo', 'sin_permiso', 'una habilitación vencida no sirve');
select tests.actuar('admin_tenant', 'a');
select is((select e ->> 'estado' from jsonb_array_elements(api.instaladores()) e where e ->> 'correo' = 'operario-a@prueba.invalid'), 'caducada', 'y la consola la muestra como caducada');
reset role;
-- Revocar la habilitación anula sus concesiones abiertas y corta el acceso al instante.
select tests.guardar_v('c6', (tests.sol('supervisor-a', '04e10000000013', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s5'))) ->> 'concesion_id');
select tests.actuar('admin_tenant', 'a');
select is((api.instalador_revocar(tests.u('hab2'), 'Termina la instalación')) ->> 'concesiones_anuladas', '1', 'revocar anula la concesión que el instalador tenía abierta');
select is((api.instalador_revocar(tests.u('hab2'), 'Termina la instalación')) ->> 'repetido', 'true', 'revocar otra vez es inocuo');
select throws_ok($$select api.instalador_revocar(tests.u('hab2'), 'x')$$, '22023', null, 'el motivo tiene mínimo');
select throws_ok($$select api.instalador_revocar(gen_random_uuid(), 'Una que no existe')$$, '42501', null, 'una habilitación que no existe no se revoca');
reset role;
select is((select estado || '/' || motivo_cierre from dispositivos.concesion_provision where id = tests.u('c6')), 'anulada/habilitacion_revocada', 'queda anulada con su motivo');
select is((tests.cla('supervisor-a', tests.u('c6'), '04e10000000013', 'nuevas', tests.cl('s5'))) ->> 'motivo', 'sin_permiso', 'y el instalador ya no obtiene claves');
select is((tests.sol('supervisor-a', '04e10000000014', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s5'))) ->> 'motivo', 'sin_permiso', 'ni nuevas concesiones');
select is(tests.espera_audit('a', 'revocar_instalador'), 1::bigint, 'la revocación queda en la cadena (la repetida no la duplica)');
-- Concesión caducada (fila antigua insertada directamente).
insert into dispositivos.concesion_provision (tenant_id, placa_id, uid, actor, via, sesion_id, epoca, version_maestra, emitida_en, caduca_en)
select tests.id('tenant-a'), p.id, p.uid, ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-admin_tenant-a')), 'administrador', tests.id('s1'), p.epoca, 1,
       now() - interval '20 minutes', now() - interval '10 minutes'
  from dispositivos.placa p where p.uid = '\x04e10000000003';
select tests.guardar_v('c7', (select id::text from dispositivos.concesion_provision where caduca_en < now() and estado = 'emitida' limit 1));
select is((tests.cla('admin_tenant-a', tests.u('c7'), '04e10000000003', 'nuevas')) ->> 'motivo', 'concesion_caducada', 'una concesión caducada no da claves');
select is((tests.ver('admin_tenant-a', tests.u('c7'), '04e10000000003', tests.sdm('a', '\x04e10000000003', 1, 1))) ->> 'motivo', 'concesion_caducada', 'ni verifica');
select is((tests.cer('admin_tenant-a', tests.u('c7'), '04e10000000003', tests.sdm('a', '\x04e10000000003', 1, 1))) ->> 'motivo', 'concesion_caducada', 'ni cierra');
-- Módulo y puerta de gracia.
update core.modulo_tenant set activo = false where tenant_id = tests.id('tenant-b') and modulo = 'placas_nfc';
select is((tests.sol('admin_tenant-b', '04e20000000002', 'placa', 'sede-b1')) ->> 'motivo', 'modulo_no_contratado', 'sin el módulo de placas no se provisiona nada');
update core.modulo_tenant set activo = true where tenant_id = tests.id('tenant-b') and modulo = 'placas_nfc';
insert into gracia.periodo (tenant_id, modalidad, instalado_en, origen, marcado_por, horas, inicio_ciclo, vence_en, estado, vencida_en)
values (tests.id('tenant-b'), 'autoservicio', now() - interval '5 days', 'administrador', gen_random_uuid(), 72, now() - interval '5 days', now() - interval '2 days', 'vencida', now() - interval '2 days');
select is((tests.sol('admin_tenant-b', '04e20000000002', 'placa', 'sede-b1')) ->> 'motivo', 'gracia_vencida', 'con la gracia vencida no se registran etiquetas nuevas, y se dice por qué');
select is((select count(*) from dispositivos.placa where uid = '\x04e20000000002'), 0::bigint, 'y no queda nada a medias');
delete from gracia.periodo where tenant_id = tests.id('tenant-b');

-- ===========================================================================================
-- 6. Límite de ritmo
-- ===========================================================================================
select tests.olvidar_rechazos();
select tests.olvidar_abiertas('a');
select tests.olvidar_abiertas('b');
-- Tres concesiones abiertas a la vez por cuenta.
select ok((tests.sol('admin_tenant-a', '04e30000000001')) ->> 'estado' = 'concedida', 'primera concesión abierta');
select ok((tests.sol('admin_tenant-a', '04e30000000002')) ->> 'estado' = 'concedida', 'segunda');
select ok((tests.sol('admin_tenant-a', '04e30000000003')) ->> 'estado' = 'concedida', 'tercera');
select is((select count(*) from dispositivos.concesion_provision c where c.actor = ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-admin_tenant-a')) and c.estado = 'emitida' and c.caduca_en > now()), 3::bigint,
  'el administrador tiene tres concesiones abiertas');
select is((tests.sol('admin_tenant-a', '04e30000000004')) ->> 'motivo', 'demasiadas_concesiones_abiertas', 'la cuarta se rechaza');
select is((select e between 1 and 600 from (select ((tests.sol('admin_tenant-a', '04e30000000004')) ->> 'espera_s')::int e) q), true, 'con el tiempo que conviene esperar: lo que falta para que venza la primera de las tres abiertas (B-7)');
select is((tests.sol('admin_tenant-a', '04e30000000001')) ->> 'estado', 'concedida', 'pero retomar una de las abiertas sí, porque sustituye a la suya');
select is((select count(*) from dispositivos.placa where uid = '\x04e30000000004'), 0::bigint, 'y la rechazada no dejó una etiqueta a medias');
-- Por hora y por cuenta.
select tests.relleno('b', (select id from dispositivos.placa where uid = '\x04e20000000001'), '04e20000000001', ledger.seudonimo_autor(tests.id('tenant-b'), tests.id('user-supervisor-b')), 150);
insert into dispositivos.habilitacion_instalador (tenant_id, user_id, motivo, concedida_por, caduca_en)
values (tests.id('tenant-b'), tests.id('user-supervisor-b'), 'Instalación de la sede B1', gen_random_uuid(), now() + interval '1 day');
select is((tests.sol('supervisor-b', '04e40000000001', 'placa', 'sede-b1')) ->> 'motivo', 'exceso_de_ritmo', 'a las 150 concesiones en una hora, la cuenta espera');
select is((select count(*) from dispositivos.placa where uid = '\x04e40000000001'), 0::bigint, 'sin dejar nada a medias');
select is((tests.sol('admin_tenant-b', '04e40000000001', 'placa', 'sede-b1')) ->> 'estado', 'concedida', 'otra cuenta de la empresa no se ve afectada');
-- Por día y por empresa.
select tests.relleno('b', (select id from dispositivos.placa where uid = '\x04e20000000001'), '04e20000000001', gen_random_uuid(), 850);
select is((select count(*) from dispositivos.concesion_provision where tenant_id = tests.id('tenant-b') and emitida_en > now() - interval '1 day') >= 1000, true, 'B suma mil concesiones en el día');
select is((tests.sol('admin_tenant-b', '04e40000000002', 'placa', 'sede-b1')) ->> 'motivo', 'exceso_de_ritmo', 'la empresa llega a su tope diario');
select is((tests.sol('admin_tenant-a', '04e40000000009', 'placa', 'sede-a1')) ->> 'motivo', 'demasiadas_concesiones_abiertas', 'A no hereda el tope de B: le rige el suyo, que son sus tres abiertas');
-- Concesiones sin cerrar.
select tests.relleno('a', (select id from dispositivos.placa where uid = '\x04e10000000001'), '04e10000000001', ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-supervisor-a')), 20, 'anulada');
select is((select count(*) from dispositivos.concesion_provision where actor = ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-supervisor-a')) and estado = 'anulada' and emitida_en > now() - interval '1 hour') >= 20, true,
  'el instalador suma veinte concesiones anuladas en la última hora');
insert into dispositivos.habilitacion_instalador (tenant_id, user_id, motivo, concedida_por, caduca_en)
values (tests.id('tenant-a'), tests.id('user-supervisor-a'), 'Nueva habilitación tras la revocada', gen_random_uuid(), now() + interval '1 day');
select is((tests.sol('supervisor-a', '04e40000000003', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s5'))) ->> 'motivo', 'demasiados_intentos_sin_cerrar',
  'quien acumula concesiones sin cerrar se detiene: es lo que haría quien recolecta claves');
-- Por etiqueta y día.
select tests.olvidar_abiertas('a');
select tests.relleno('a', (select id from dispositivos.placa where uid = '\x04e10000000007'), '04e10000000007', gen_random_uuid(), 8);
select is((tests.sol('admin_tenant-a', '04e10000000007', 'placa', 'sede-a1', null, null, null, 'activa', true)) ->> 'motivo', 'exceso_de_ritmo_etiqueta', 'una etiqueta con ocho concesiones en el día no se atiende más');
-- Rechazos: el rastro tiene tope y la cadena de auditoría no se inunda.
select is((select count(*) from dispositivos.provision_rechazo where tenant_id = tests.id('tenant-a')) > 3, true, 'los rechazos anteriores dejaron su rastro');
select tests.olvidar_rechazos();
select tests.guardar_v('audit_antes', tests.espera_audit('a', 'provision_remota_rechazada')::text);
do $$ begin for i in 1 .. 40 loop perform tests.sol('operario-a', '04e50000000001'); end loop; end $$;
select is((select count(*) from dispositivos.provision_rechazo where tenant_id = tests.id('tenant-a') and actor = ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-operario-a'))
              and momento > now() - interval '10 minutes'), 30::bigint, 'de una ráfaga de 40 rechazos, el rastro guarda 30');
select is((tests.sol('operario-a', '04e50000000001')) ->> 'motivo', 'exceso_de_ritmo', 'y el siguiente ya contesta exceso de ritmo, sin escribir más');
select is(tests.espera_audit('a', 'provision_remota_rechazada') - tests.v('audit_antes')::bigint, 1::bigint, 'la ráfaga entra una sola vez en la cadena de auditoría');

-- ===========================================================================================
-- 7. Aislamiento entre dos empresas (RLS)
-- ===========================================================================================
reset role;
select tests.guardar_v('conc_a', (select count(*) from dispositivos.concesion_provision where tenant_id = tests.id('tenant-a'))::text);
select tests.guardar_v('hab_a', (select count(*) from dispositivos.habilitacion_instalador where tenant_id = tests.id('tenant-a'))::text);
select tests.guardar_v('placa_a1', (select id::text from dispositivos.placa where uid = '\x04e10000000001'));
select tests.guardar_v('conc_b', (select count(*) from dispositivos.concesion_provision where tenant_id = tests.id('tenant-b'))::text);
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from dispositivos.concesion_provision), tests.v('conc_a')::bigint, 'A ve todas sus concesiones');
select is((select count(*) from dispositivos.concesion_provision where tenant_id <> tests.id('tenant-a')), 0::bigint, 'y ninguna de B');
select is((select count(*) from dispositivos.habilitacion_instalador where tenant_id <> tests.id('tenant-a')), 0::bigint, 'ni habilitaciones de B');
select is((select count(*) from dispositivos.provision_rechazo where tenant_id <> tests.id('tenant-a')), 0::bigint, 'ni rechazos de B');
select is((select count(*) from dispositivos.habilitacion_instalador), tests.v('hab_a')::bigint, 'y todas sus habilitaciones');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from dispositivos.concesion_provision), tests.v('conc_b')::bigint, 'B ve las suyas');
select is((select count(*) from dispositivos.concesion_provision where tenant_id = tests.id('tenant-a')), 0::bigint, 'y ninguna de A');
select is((select count(*) from dispositivos.habilitacion_instalador where tenant_id = tests.id('tenant-a')), 0::bigint, 'ni habilitaciones de A');
select is((select count(*) from dispositivos.provision_rechazo where tenant_id = tests.id('tenant-a')), 0::bigint, 'ni rechazos de A');
select is((select count(*) from jsonb_array_elements(api.provisiones(200)) e where e ->> 'placa_id' = tests.v('placa_a1')), 0::bigint, 'el historial de B no trae etiquetas de A');
select is((select count(*) from jsonb_array_elements(api.provisiones(200)) e where e ->> 'quien' like '%-a@%'), 0::bigint, 'ni cuentas de A');
select tests.actuar('supervisor', 'a');
select is((select count(*) from dispositivos.concesion_provision), 0::bigint, 'un supervisor no ve concesiones');
select is((select count(*) from dispositivos.habilitacion_instalador), 0::bigint, 'ni habilitaciones');
select is((select count(*) from dispositivos.provision_rechazo), 0::bigint, 'ni rechazos');
select tests.actuar('operario', 'a');
select is((select count(*) from dispositivos.concesion_provision), 0::bigint, 'un operario tampoco');
select tests.anonimo();
select throws_ok($$select * from dispositivos.concesion_provision$$, '42501', null, 'anon no lee concesiones');
select throws_ok($$select * from dispositivos.habilitacion_instalador$$, '42501', null, 'ni habilitaciones');
select throws_ok($$select * from dispositivos.provision_rechazo$$, '42501', null, 'ni rechazos');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$insert into dispositivos.habilitacion_instalador (tenant_id, user_id, motivo, concedida_por, caduca_en) values (tests.id('tenant-a'), tests.id('user-operario-a'), 'Alta directa', gen_random_uuid(), now() + interval '1 day')$$,
  '42501', null, 'ni el administrador escribe en las tablas directamente: solo por las funciones');
select throws_ok($$update dispositivos.concesion_provision set estado = 'confirmada' where true$$, '42501', null, 'ni modifica una concesión');
select throws_ok($$delete from dispositivos.provision_rechazo where true$$, '42501', null, 'ni borra un rechazo');
select throws_ok($$select dispositivos.borde_provision_solicitar(tests.id('user-admin_tenant-a'), '{}'::jsonb, '\x04e10000000099', 'placa', null, null, null, null, null, 'activa', false)$$,
  '42501', null, 'y no llama a las puertas del servicio de confianza');
reset role;
-- El rol del servicio de confianza ejecuta las puertas con los permisos que tiene.
grant usage on schema tests to ops_borde;
set local role ops_borde;
select is((dispositivos.borde_provision_comprobar(tests.id('user-admin_tenant-a'), tests.cl(), 'nada')) ->> 'resultado', 'formato', 'ops_borde ejecuta la puerta de comprobación');
select throws_ok($$select dispositivos.provision_actor(null, null)$$, '42501', null, 'pero no los auxiliares');
select throws_ok($$select * from dispositivos.concesion_provision$$, '42501', null, 'ni lee las tablas');
reset role;

-- ===========================================================================================
-- 8. El rastro no cambia ni se borra
-- ===========================================================================================
select throws_ok($$update dispositivos.concesion_provision set uid = '\x04e100000000ff' where id = tests.u('c1')$$, '42501', null, 'de una concesión no cambia el UID');
select throws_ok($$update dispositivos.concesion_provision set estado = 'anulada', cerrada_en = now() where id = tests.u('c1')$$, '42501', null, 'una concesión cerrada no cambia');
select throws_ok($$update dispositivos.concesion_provision set caduca_en = caduca_en + interval '5 minutes' where id = tests.u('c7')$$, '42501', null, 'ni se alarga la caducidad de una abierta');
select tests.olvidar_abiertas('a');
select tests.olvidar_rechazos();
select tests.guardar_v('c8', (tests.sol('admin_tenant-a', '04e60000000001'))::text);
select tests.guardar_v('c8', (tests.v('c8')::jsonb) ->> 'concesion_id');
select is((tests.cla('admin_tenant-a', tests.u('c8'), '04e60000000001', 'nuevas')) ->> 'estado', 'entregadas', 'una concesión abierta con las claves ya entregadas');
select is((tests.ver('admin_tenant-a', tests.u('c8'), '04e60000000001', tests.sdm('a', '\x04e60000000001', 1, 1))) -> 'valido', 'true'::jsonb, 'y una verificación hecha');
select throws_ok($$update dispositivos.concesion_provision set nuevas_entregadas_en = null where id = tests.u('c8')$$, '42501', null, 'no se borra la marca de una entrega para poder repetirla');
select throws_ok($$update dispositivos.concesion_provision set nuevas_entregadas_en = now() + interval '1 minute' where id = tests.u('c8')$$, '42501', null, 'ni se cambia su fecha');
select throws_ok($$update dispositivos.concesion_provision set verificaciones = 0 where id = tests.u('c8')$$, '42501', null, 'ni se rebaja el número de verificaciones');
select throws_ok($$update dispositivos.concesion_provision set epoca = 3 where id = tests.u('c8')$$, '42501', null, 'ni la época');
select throws_ok($$update dispositivos.concesion_provision set actor = gen_random_uuid() where id = tests.u('c8')$$, '42501', null, 'ni quién la pidió');
select throws_ok($$delete from dispositivos.concesion_provision where id = tests.u('c1')$$, '42501', null, 'una concesión no se borra');
select throws_ok($$truncate dispositivos.concesion_provision$$, '42501', null, 'ni se vacía la tabla');
select throws_ok($$update dispositivos.habilitacion_instalador set caduca_en = caduca_en + interval '1 day' where id = tests.u('hab2')$$, '42501', null, 'una habilitación no se alarga: se concede otra');
select throws_ok($$update dispositivos.habilitacion_instalador set estado = 'activa', revocada_en = null where id = tests.u('hab2')$$, '42501', null, 'ni se reactiva una revocada');
select throws_ok($$delete from dispositivos.habilitacion_instalador where id = tests.u('hab2')$$, '42501', null, 'ni se borra');
select is((tests.sol('operario-a', '04e60000000002')) ->> 'motivo', 'sin_permiso', 'un rechazo para tener qué intentar cambiar');
select throws_ok($$update dispositivos.provision_rechazo set motivo = 'otro_motivo' where id = (select min(id) from dispositivos.provision_rechazo)$$, '42501', null, 'un rechazo registrado no se cambia');
select throws_ok($$delete from dispositivos.provision_rechazo where id = (select min(id) from dispositivos.provision_rechazo)$$, '42501', null, 'ni se borra');
select throws_ok($$truncate dispositivos.provision_rechazo$$, '42501', null, 'ni se vacía');
select throws_ok($$insert into dispositivos.concesion_provision (tenant_id, placa_id, uid, actor, via, epoca, version_maestra, caduca_en, emitida_en)
  select tenant_id, id, uid, gen_random_uuid(), 'administrador', 1, 1, now() + interval '1 hour', now() from dispositivos.placa limit 1$$, '23514', null, 'una concesión no dura más de quince minutos');

-- ===========================================================================================
-- 9. Las claves no se guardan en ningún sitio
-- ===========================================================================================
select tests.guardar_v('claves_a', (select string_agg(x::text, '|') from (
  select jsonb_array_elements_text(tests.kx('a', u, e)) x from unnest(array['04e10000000001', '04e10000000003', '04e10000000005', '04e10000000007', '04e10000000011']) u, generate_series(1, 2) e) q));
select is((select count(*) from dispositivos.concesion_provision c where to_jsonb(c)::text ~ tests.v('claves_a')), 0::bigint, 'ninguna clave aparece en las concesiones');
select is((select count(*) from dispositivos.provision_rechazo c where to_jsonb(c)::text ~ tests.v('claves_a')), 0::bigint, 'ni en los rechazos');
select is((select count(*) from dispositivos.habilitacion_instalador c where to_jsonb(c)::text ~ tests.v('claves_a')), 0::bigint, 'ni en las habilitaciones');
select is((select count(*) from ledger.auditoria_admin a where (coalesce(a.antes, '') || coalesce(a.despues, '') || a.objeto) ~ tests.v('claves_a')), 0::bigint, 'ni en la cadena de auditoría');
select is((select count(*) from dispositivos.placa c where to_jsonb(c)::text ~ tests.v('claves_a')), 0::bigint, 'ni en las etiquetas');
select is((select count(*) from dispositivos.lectura_placa c where to_jsonb(c)::text ~ tests.v('claves_a')), 0::bigint, 'ni en las lecturas');
select is((select count(*) from ledger.evento c where to_jsonb(c)::text ~ tests.v('claves_a')), 0::bigint, 'ni en el libro');
select is((select length(tests.v('claves_a')) > 500), true, 'la comprobación busca de verdad: son decenas de claves distintas');

-- ===========================================================================================
-- 10. Revisión de seguridad del 19-12-2026 (migración 20270127000200)
-- ===========================================================================================
create function tests.actuar_plataforma(p_aal text default 'aal2') returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', tests.id('user-superadmin'), 'role', 'authenticated', 'aal', p_aal,
    'exp', extract(epoch from now())::bigint + 3600, 'ops_rol', 'superadmin')::text, true);
  set local role authenticated;
end $$;
-- Las secciones anteriores agotaron el tope diario de B con concesiones de relleno: se mandan a hace tres días, como hace olvidar_abiertas con lo abierto.
create function tests.envejecer(p_t text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('session_replication_role', 'replica', true);
  update dispositivos.concesion_provision set emitida_en = emitida_en - interval '3 days', caduca_en = caduca_en - interval '3 days'
   where tenant_id = tests.id('tenant-' || p_t) and emitida_en > now() - interval '2 days';
  perform set_config('session_replication_role', 'origin', true);
end $$;
select tests.olvidar_rechazos();
select tests.olvidar_abiertas('a');
select tests.olvidar_abiertas('b');
select tests.envejecer('b');
-- Un instalador habilitado (la cuenta dispatcher-a) y una placa y una tarjeta ya en servicio, puestas por el administrador.
insert into dispositivos.habilitacion_instalador (tenant_id, user_id, motivo, concedida_por, caduca_en)
values (tests.id('tenant-a'), tests.id('user-dispatcher-a'), 'Instalador de las pruebas de la revisión', gen_random_uuid(), now() + interval '1 day');
select ok(tests.alta_remota('admin_tenant-a', 'a', '04e70000000001', 'placa', 'sede-a1') is not null, 'A-1: el administrador pone en servicio una placa de la empresa');
select ok(tests.alta_remota('admin_tenant-a', 'a', '04e70000000003', 'tarjeta', null, 'tr-a2') is not null, 'y una tarjeta');
select tests.guardar_v('placa71', (select id::text from dispositivos.placa where uid = '\x04e70000000001'));
select tests.guardar_v('tarj73', (select id::text from dispositivos.placa where uid = '\x04e70000000003'));

-- A-1. Un instalador ve el UID de cualquier etiqueta de su empresa y no puede reprovisionarla ni sustituirla.
select is((tests.sol('dispatcher-a', '04e70000000001', 'placa', 'sede-a1', null, null, null, 'activa', true, tests.cl('s6'))) ->> 'motivo', 'reprovision_solo_administrador',
  'A-1: un instalador no reprovisiona una placa activa de su empresa');
select is((tests.sol('dispatcher-a', '04e70000000001', 'placa', null, null, null, null, 'activa', true, tests.cl('s6'))) ->> 'motivo', 'reprovision_solo_administrador', 'ni sin repetir el destino');
select is((tests.sol('dispatcher-a', '04e70000000003', 'tarjeta', null, null, 'tr-a2', null, 'activa', true, tests.cl('s6'))) ->> 'motivo', 'reprovision_solo_administrador', 'ni una tarjeta');
select is((select estado || '/' || epoca from dispositivos.placa where uid = '\x04e70000000001'), 'activa/1', 'la placa sigue activa y en su época: no pasó ni unos segundos a «en provisión»');
select is((select count(*) from dispositivos.concesion_provision where uid in ('\x04e70000000001', '\x04e70000000003') and via = 'instalador'), 0::bigint, 'y el instalador no tiene ninguna concesión sobre ellas');
select is((tests.sol('dispatcher-a', '04e70000000001', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s6'))) ->> 'motivo', 'etiqueta_ya_registrada', 'sin pedir la reprovisión, una activa no se toca');
select is((tests.sol('dispatcher-a', '04e70000000004', 'tarjeta', null, null, 'tr-a2', (select id from dispositivos.placa where uid = '\x04e70000000003'), 'activa', false, tests.cl('s6'))) ->> 'motivo',
  'sustituye_solo_administrador', 'A-1: tampoco sustituye una etiqueta viva con «sustituye»');
select is((select estado from dispositivos.placa where uid = '\x04e70000000003'), 'activa', 'y la tarjeta sigue activa');
select is((select count(*) from dispositivos.placa where uid = '\x04e70000000004'), 0::bigint, 'sin dejar la nueva a medias');
-- El administrador sí: reprovisiona y sustituye.
select tests.guardar_v('rep7', (tests.sol('admin_tenant-a', '04e70000000001', 'placa', 'sede-a1', null, null, null, 'activa', true))::text);
select is((tests.v('rep7')::jsonb) ->> 'reprovision', 'true', 'el administrador sí reprovisiona');
select tests.guardar_v('rep7', (tests.v('rep7')::jsonb) ->> 'concesion_id');
-- Y una reprovisión empezada por el administrador la continúa el administrador: el instalador no la retoma (daría las claves de la etiqueta física).
select is((tests.sol('dispatcher-a', '04e70000000001', 'placa', null, null, null, null, 'activa', false, tests.cl('s6'))) ->> 'motivo', 'reprovision_solo_administrador',
  'A-1: el instalador no retoma una reprovisión del administrador');
select is((tests.cla('dispatcher-a', tests.u('rep7'), '04e70000000001', 'anteriores', tests.cl('s6'))) ->> 'motivo', 'concesion_desconocida', 'ni pide las claves anteriores con su concesión');
select is((select estado from dispositivos.concesion_provision where id = tests.u('rep7')), 'emitida', 'la concesión del administrador sigue abierta');
select is((tests.cla('admin_tenant-a', tests.u('rep7'), '04e70000000001', 'anteriores')) -> 'claves', tests.kx('a', '04e70000000001', 1), 'y el administrador recibe las anteriores');
select is((tests.cla('admin_tenant-a', tests.u('rep7'), '04e70000000001', 'nuevas')) -> 'claves', tests.kx('a', '04e70000000001', 2), 'y las nuevas');
select is((tests.cer('admin_tenant-a', tests.u('rep7'), '04e70000000001', tests.sdm('a', '\x04e70000000001', 2, 1))) ->> 'estado', 'activa', 'y cierra');
-- Un alta nueva y una etiqueta que nunca estuvo en servicio sí las retoma un instalador.
select is((tests.sol('dispatcher-a', '04e70000000005', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s6'))) ->> 'estado', 'concedida', 'el instalador registra una etiqueta nueva');
select is((tests.sol('dispatcher-a', '04e70000000005', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s6'))) ->> 'estado', 'concedida', 'y la retoma si queda a medias: nunca estuvo en servicio');
select is((tests.sol('admin_tenant-a', '04e70000000005', 'placa', 'sede-a1')) ->> 'estado', 'concedida', 'y el administrador también');
select is((tests.sol('admin_tenant-a', '04e70000000004', 'tarjeta', null, null, 'tr-a2', (select id from dispositivos.placa where uid = '\x04e70000000003'))) ->> 'estado', 'concedida', 'el administrador sí sustituye una tarjeta');
select is((select estado from dispositivos.placa where uid = '\x04e70000000003'), 'revocada', 'y la anterior queda revocada');

-- B-1. Un UID de otra empresa y un UID libre dan la misma respuesta ante un destino inválido.
select tests.olvidar_rechazos();
select is((tests.sol('admin_tenant-b', '04e70000000001', 'placa', 'sede-a1')) ->> 'motivo', 'sede_no_valida', 'B-1: con un UID de A y una sede que no es de B, sede_no_valida');
select is((tests.sol('admin_tenant-b', '04e7ffffffff01', 'placa', 'sede-a1')) ->> 'motivo', 'sede_no_valida', 'y con un UID libre, exactamente lo mismo');
select is((tests.sol('admin_tenant-b', '04e70000000001', 'placa', null)) ->> 'motivo', (tests.sol('admin_tenant-b', '04e7ffffffff02', 'placa', null)) ->> 'motivo', 'sin sede, también igual');
select is((tests.sol('admin_tenant-b', '04e70000000001', 'placa', 'sede-b1', 'zona-a1')) ->> 'motivo', 'zona_no_valida', 'con una zona que no es de B: zona_no_valida');
select is((tests.sol('admin_tenant-b', '04e7ffffffff03', 'placa', 'sede-b1', 'zona-a1')) ->> 'motivo', 'zona_no_valida', 'igual con un UID libre');
select is((tests.sol('admin_tenant-b', '04e70000000001', 'tarjeta', null, null, 'tr-a1')) ->> 'motivo', (tests.sol('admin_tenant-b', '04e7ffffffff04', 'tarjeta', null, null, 'tr-a1')) ->> 'motivo',
  'y con una persona que no es de B');
select is((tests.sol('admin_tenant-b', '04e70000000001', 'placa', 'sede-b1', null, 'tr-b1')) ->> 'motivo', (tests.sol('admin_tenant-b', '04e7ffffffff05', 'placa', 'sede-b1', null, 'tr-b1')) ->> 'motivo',
  'y con una placa que dice tener titular');
select is((tests.sol('admin_tenant-b', '04e70000000001', 'placa', 'sede-b1')) ->> 'motivo', 'uid_no_registrable', 'con un destino válido, el UID de A no se puede registrar en B');

-- B-1. Acaparar un UID y liberarlo: la plataforma, con segundo factor, y solo si nunca estuvo en servicio.
select tests.guardar_v('acap', (tests.sol('admin_tenant-b', '04e8000000aa01', 'placa', 'sede-b1'))::text);
select is((tests.v('acap')::jsonb) ->> 'estado', 'concedida', 'B registra el UID de una etiqueta que va a comprar A');
select is((tests.sol('admin_tenant-a', '04e8000000aa01', 'placa', 'sede-a1')) ->> 'motivo', 'uid_no_registrable', 'y A queda sin poder registrarla');
select tests.guardar_v('acap_placa', (select id::text from dispositivos.placa where uid = '\x04e8000000aa01'));
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.plataforma_liberar_uid('04e8000000aa01', 'Acaparado por otra empresa, comprobado con el dueño')$$, '42501', null, 'el administrador de una empresa no libera UID');
select tests.actuar_plataforma('aal1');
select throws_ok($$select api.plataforma_liberar_uid('04e8000000aa01', 'Acaparado por otra empresa, comprobado con el dueño')$$, '42501', null, 'ni la plataforma sin segundo factor');
select tests.actuar_plataforma();
select throws_ok($$select api.plataforma_liberar_uid('no es un uid', 'Acaparado por otra empresa, comprobado con el dueño')$$, '22023', null, 'el UID son 14 cifras hexadecimales');
select throws_ok($$select api.plataforma_liberar_uid('04e8000000aa01', 'corto')$$, '22023', null, 'el motivo pide explicación');
select throws_ok($$select api.plataforma_liberar_uid('04e8000000bb99', 'Un UID que nadie registró nunca')$$, '22023', null, 'un UID sin etiqueta no se libera');
select throws_ok($$select api.plataforma_liberar_uid('04e70000000001', 'Etiqueta en servicio, no se debe poder liberar')$$, '22023', null, 'una etiqueta que ya estuvo en servicio no se libera nunca');
select throws_ok($$select api.plataforma_liberar_uid('04e10000000007', 'Etiqueta de reserva en servicio, no se debe poder liberar')$$, '22023', null, 'ni una en reserva');
select is((api.plataforma_liberar_uid('04e8000000aa01', 'Acaparado por otra empresa, comprobado con el dueño')) ->> 'estado', 'liberado', 'la plataforma libera el UID acaparado');
reset role;
select is((select estado from dispositivos.placa where id = tests.u('acap_placa')), 'retirada', 'la fila acaparada queda retirada');
select is((select get_byte(uid, 0) from dispositivos.placa where id = tests.u('acap_placa')), 255, 'con un UID que ninguna etiqueta real puede tener');
select is((select count(*) from dispositivos.placa where uid = '\x04e8000000aa01'), 0::bigint, 'y el UID queda libre');
select is((select estado || '/' || motivo_cierre from dispositivos.concesion_provision where id = (tests.v('acap')::jsonb ->> 'concesion_id')::uuid), 'anulada/uid_liberado', 'su concesión abierta queda anulada, conservando el UID original');
select is((select count(*) from dispositivos.uid_liberado where tenant_id = tests.id('tenant-b') and uid = '\x04e8000000aa01'), 1::bigint, 'queda el rastro en una tabla de solo inserción');
select is(tests.espera_audit('b', 'plataforma.liberar_uid'), 1::bigint, 'y en la cadena de auditoría de la empresa que lo tenía');
select throws_ok($$update dispositivos.uid_liberado set motivo = 'cambiado a posteriori' where true$$, '42501', null, 'el rastro no se cambia');
select throws_ok($$delete from dispositivos.uid_liberado where true$$, '42501', null, 'ni se borra');
select throws_ok($$truncate dispositivos.uid_liberado$$, '42501', null, 'ni se vacía');
select throws_ok($$update dispositivos.placa set uid = '\x04e8000000aa02' where id = tests.u('placa71')$$, '42501', null, 'el UID de una etiqueta sigue sin poder cambiarse fuera de la liberación');
select throws_ok($$select set_config('ops.liberando_uid', 'si', true); update dispositivos.placa set uid = '\x04e8000000aa03' where id = tests.u('placa71')$$, '42501', null,
  'ni activando la marca a mano: una activa no se libera');
select is((tests.sol('admin_tenant-a', '04e8000000aa01', 'placa', 'sede-a1')) ->> 'estado', 'concedida', 'A ya puede registrar su etiqueta');
select is((select tenant_id from dispositivos.placa where uid = '\x04e8000000aa01'), tests.id('tenant-a'), 'y es suya');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from dispositivos.uid_liberado), 1::bigint, 'el administrador de la empresa que lo tenía ve que se liberó');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from dispositivos.uid_liberado), 0::bigint, 'y el de A no ve lo de B');
reset role;

-- B-7. Los reintentos de una misma etiqueta no cuentan como concesiones sin cerrar, y la espera es la real.
select tests.olvidar_rechazos();
select tests.olvidar_abiertas('a');
select is((select count(*) from generate_series(1, 25) i where (tests.sol('dispatcher-a', '04e70000000006', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s6'))) ->> 'estado' = 'concedida'), 25::bigint,
  'B-7: un instalador con un lector inestable puede reintentar 25 veces la misma etiqueta sin bloquearse');
select is((select count(*) from dispositivos.concesion_provision where uid = '\x04e70000000006' and motivo_cierre = 'sustituida'), 24::bigint, 'las 24 anteriores quedaron como sustituidas');
select is((select count(*) from dispositivos.concesion_provision where uid = '\x04e70000000006' and estado = 'emitida'), 1::bigint, 'y solo queda una abierta');
select is((tests.sol('dispatcher-a', '04e70000000007', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s6'))) ->> 'estado', 'concedida', 'y puede pasar a la siguiente');
select tests.olvidar_abiertas('a');
select tests.relleno('a', (select id from dispositivos.placa where uid = '\x04e70000000006'), '04e70000000006', ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-dispatcher-a')), 150, 'confirmada', interval '59 minutes');
select is((select e between 30 and 120 from (select ((tests.sol('dispatcher-a', '04e70000000008', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s6'))) ->> 'espera_s')::int e) q), true,
  'la espera que se devuelve es lo que falta para que la concesión más antigua salga de la hora: un minuto, no los 300 s de siempre');
select is((tests.sol('dispatcher-a', '04e70000000008', 'placa', 'sede-a1', null, null, null, 'activa', false, tests.cl('s6'))) ->> 'motivo', 'exceso_de_ritmo', 'con su motivo');

-- B-8. Un administrador sin segundo factor no lee las tablas de provisión (UID completos, sesiones).
select tests.actuar('admin_tenant', 'a', 'aal1');
select is((select count(*) from dispositivos.concesion_provision), 0::bigint, 'B-8: sin segundo factor no se leen las concesiones');
select is((select count(*) from dispositivos.habilitacion_instalador), 0::bigint, 'ni las habilitaciones');
select is((select count(*) from dispositivos.provision_rechazo), 0::bigint, 'ni los rechazos');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from dispositivos.concesion_provision) > 0, true, 'con segundo factor sí');
select is((select count(*) from dispositivos.habilitacion_instalador) > 0, true, 'y las habilitaciones');
select is((select count(*) from pg_policy p where p.polrelid in ('dispositivos.habilitacion_instalador'::regclass, 'dispositivos.concesion_provision'::regclass,
              'dispositivos.provision_rechazo'::regclass, 'dispositivos.uid_liberado'::regclass) and pg_get_expr(p.polqual, p.polrelid) !~ 'soy_admin_con_mfa'), 0::bigint,
  'todas las políticas de lectura de provisión piden el segundo factor');
reset role;

-- Las puertas, para anon y para service_role.
select tests.anonimo();
select throws_ok($$select dispositivos.borde_provision_solicitar(tests.id('user-admin_tenant-a'), '{}'::jsonb, '\x04e10000000099', 'placa', null, null, null, null, null, 'activa', false)$$,
  '42501', null, 'anon no llama a las puertas del servicio de confianza');
reset role;
set local role service_role;
select throws_ok($$select dispositivos.borde_provision_solicitar(tests.id('user-admin_tenant-a'), '{}'::jsonb, '\x04e10000000099', 'placa', null, null, null, null, null, 'activa', false)$$,
  '42501', null, 'ni service_role');
select throws_ok($$select api.plataforma_liberar_uid('04e8000000aa01', 'service_role no es la plataforma con sesión')$$, '42501', null, 'ni libera UID');
reset role;

-- B-6. Los límites se comprueban con candado por cuenta y empresa (la carrera real se prueba con scripts/db-test-concurrencia-provision.sh).
select is((select position('pg_advisory_xact_lock' in prosrc) > 0 from pg_proc where proname = 'borde_provision_solicitar' and pronamespace = 'dispositivos'::regnamespace), true,
  'B-6: la puerta de solicitud toma un candado de transacción antes de comprobar los límites');

select * from finish();
rollback;
