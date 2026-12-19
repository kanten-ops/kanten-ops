-- Subetapa 1.3: dispositivos, verificador SDM, derivación de claves, contadores, épocas y kill switch.
-- Requisitos: L1-S-01 a S-06, S-08, S-23 a S-26, S-32, S-39, L1-F-28, F-29 y F-31, CLAUDE.md
-- secciones 4 y 5, D-054. Los mensajes de placa los genera un oráculo independiente
-- (scripts/sdm_oraculo.py, librería cryptography) y no el código que se prueba.
begin;
select no_plan();
\ir fixtures/nucleo.sql
\ir fixtures/vectores_sdm.sql

grant usage on schema tests to ops_borde;
-- Clave de envoltura ficticia (ceros) solo para esta transacción. En producción la fija la función
-- de borde con su secreto y la base no la guarda.
select set_config('ops.kek_sdm', repeat('00', 32), true);
select dispositivos.importar_maestra(tests.id('tenant-a'), 1, (select clave from vec_maestra where tenant = 'a'));
select dispositivos.importar_maestra(tests.id('tenant-b'), 1, (select clave from vec_maestra where tenant = 'b'));

create table tests.w as
  select 'a1'::text n, worker_ref from core.trabajador where id = tests.id('tr-a1')
  union all select 'a2', worker_ref from core.trabajador where id = tests.id('tr-a2')
  union all select 'b1', worker_ref from core.trabajador where id = tests.id('tr-b1');
create table tests.k (n text primary key, v text);
grant select on tests.w, tests.k to public;
grant insert, update on tests.k to public;

create function tests.u(p text) returns uuid language sql immutable as $$ select tests.id('user-' || p) $$;

-- Ejecuta SQL como un rol y devuelve 'ok' o el código de error.
create function tests.estado(p_rol text, p_sql text) returns text language plpgsql as $$
begin
  reset role;
  execute format('set local role %I', p_rol);
  execute p_sql;
  reset role;
  return 'ok';
exception when others then
  reset role;
  return sqlstate;
end $$;

-- Clave pública con el formato SPKI de P-256 (la validez del punto la comprueba WebCrypto en el borde).
create function tests.spki(p int) returns bytea language sql immutable as $$
  select '\x3059301306072a8648ce3d020106082a8648ce3d03010703420004'::bytea
         || sha256(convert_to('x' || p, 'UTF8')) || sha256(convert_to('y' || p, 'UTF8')) $$;

-- Lo que hace la función de borde tras verificar el token y la firma: llamar como ops_borde.
create function tests.canjear(p_codigo text, p_spki bytea, p_user uuid) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  reset role;
  set local role ops_borde;
  r := dispositivos.borde_canjear_alta(p_codigo, p_spki, p_user);
  reset role;
  return r;
end $$;

create function tests.emitir(p_admin_t text, p_tipo text, p_cuenta text default null, p_sede uuid default null) returns text
language plpgsql as $$
declare r jsonb;
begin
  perform tests.actuar('admin_tenant', p_admin_t);
  r := dispositivos.emitir_codigo_alta(p_tipo, p_sede, case when p_cuenta is null then null else tests.u(p_cuenta) end);
  reset role;
  return r ->> 'codigo';
end $$;

create function tests.alta(p_t text, p_tipo text, p_cuenta text, p_spki int) returns uuid language plpgsql as $$
declare r jsonb;
begin
  r := tests.canjear(tests.emitir(p_t, p_tipo, p_cuenta), tests.spki(p_spki),
                     case when p_cuenta is null then tests.u('operario-' || p_t) else tests.u(p_cuenta) end);
  if r ->> 'estado' <> 'registrado' then raise exception 'alta fallida: %', r; end if;
  return (r ->> 'dispositivo_id')::uuid;
end $$;

create function tests.ev(p_key text, p_worker text, p_dev uuid, p_seq int, p_extra jsonb default '{}') returns text
language sql stable as $$
  select (jsonb_build_object('event_id', md5('ev13:' || p_key)::uuid, 'origen', 'aparato', 'device_id', p_dev,
    'device_seq', p_seq, 'device_prev_hash', repeat('0', 64), 'worker_ref', (select worker_ref from tests.w where n = p_worker),
    'event_type', 'entrada', 'schema_version', 1, 't_wall', to_char((now() + interval '1 hour') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    't_mono', 1000, 'boot_id', md5('boot13')::uuid, 'declared_time_quality', 'anclada', 'declared_metodo', 'qr_dinamico',
    'declared_g_level', 2) || p_extra)::text $$;

-- Evento con mensaje de placa del escenario del oráculo.
create function tests.evp(p_key text, p_worker text, p_dev uuid, p_seq int, p_msg text, p_extra jsonb default '{}') returns text
language sql stable as $$
  select tests.ev(p_key, p_worker, p_dev, p_seq,
    jsonb_build_object('declared_metodo', 'nfc_sdm', 'declared_g_level', 3,
                       'sdm', (select picc || ':' || mac from vec_msg where nombre = p_msg)) || p_extra) $$;

create function tests.bi(p_user text, p_dev uuid, p_cont text, p_huella bytea default null) returns jsonb language plpgsql as $$
declare r jsonb; v_h bytea;
begin
  reset role;
  select huella into v_h from dispositivos.dispositivo where id = p_dev;
  set local role ops_borde;
  r := dispositivos.borde_ingerir(tests.u(p_user), p_dev, coalesce(p_huella, v_h, sha256('\x00'::bytea)), p_cont,
         sha256(convert_to(p_cont, 'UTF8')) || sha256(convert_to('s' || p_cont, 'UTF8')));
  reset role;
  return r;
end $$;

create function tests.prov(p_user text, p_uid bytea, p_sede uuid default null, p_zona uuid default null,
                           p_final text default 'activa', p_mfa boolean default true) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  reset role;
  set local role ops_borde;
  r := dispositivos.borde_provision_claves(tests.u(p_user), p_mfa, p_uid, p_sede, p_zona, p_final);
  reset role;
  return r;
end $$;

create function tests.conf(p_user text, p_placa uuid, p_msg text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  reset role;
  set local role ops_borde;
  r := dispositivos.borde_provision_confirmar(tests.u(p_user), true, p_placa,
         (select picc || ':' || mac from vec_msg where nombre = p_msg));
  reset role;
  return r;
end $$;

create function tests.n_alertas(p_t text, p_tipo text) returns bigint language sql as $$
  select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-' || p_t) and tipo = p_tipo $$;

-- ===========================================================================================
-- 1. Catálogo
-- ===========================================================================================
select is(
  (select coalesce(string_agg(c.relname, ', '), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'dispositivos' and c.relkind in ('r', 'p')
      and (not c.relrowsecurity or not exists (select 1 from pg_policy p where p.polrelid = c.oid))),
  '', 'toda tabla de dispositivos tiene RLS activada y al menos una política');
select is(
  (select coalesce(string_agg(c.relname, ', '), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'dispositivos' and c.relkind in ('r', 'p')
      and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  '', 'toda tabla de dispositivos lleva tenant_id');
select is(
  (select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'dispositivos' and p.polcmd <> 'r'), 0::bigint,
  'las políticas de dispositivos son solo de lectura');
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
          unnest(array['anon', 'authenticated', 'service_role', 'ops_borde']) r,
          unnest(array['insert', 'update', 'delete', 'truncate']) p
    where n.nspname in ('dispositivos', 'secure') and c.relkind in ('r', 'p') and has_table_privilege(r, c.oid, p)),
  0::bigint, 'ningún rol de la API ni el de borde escribe directamente en dispositivos ni en secure');
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
          unnest(array['anon', 'authenticated', 'service_role', 'ops_borde']) r
    where n.nspname = 'secure' and c.relkind in ('r', 'p') and has_table_privilege(r, c.oid, 'select')),
  0::bigint, 'nadie de la API lee secure (claves maestras envueltas incluidas)');
select is(
  (select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'dispositivos' and has_function_privilege('authenticated', p.oid, 'execute')),
  'cambiar_estado_placa,emitir_codigo_alta,revisar_retenido,revocar_dispositivo',
  'la API ejecuta exactamente cuatro funciones de dispositivos');
select is(
  (select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'dispositivos' and has_function_privilege('ops_borde', p.oid, 'execute')),
  -- Las siete de la subetapa 1.3 y las seis de la provisión remota (migración 20270127000100, D-109).
  'borde_canjear_alta,borde_clave,borde_confirmar_borrado,borde_estado,borde_ingerir,borde_provision_anular,borde_provision_cerrar,borde_provision_claves,borde_provision_claves_etapa,borde_provision_comprobar,borde_provision_confirmar,borde_provision_solicitar,borde_provision_verificar',
  'el rol de borde ejecuta exactamente sus trece funciones');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('dispositivos', 'ledger') and (has_function_privilege('anon', p.oid, 'execute')
          or has_function_privilege('service_role', p.oid, 'execute'))),
  0::bigint, 'anon y service_role no ejecutan ninguna función de dispositivos ni de ledger');
select is(
  (select coalesce(string_agg(p.proname, ', '), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'dispositivos' and has_function_privilege('ops_borde', p.oid, 'execute')
      and has_function_privilege('authenticated', p.oid, 'execute')), '',
  'ninguna función es a la vez de la API y del borde');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'dispositivos' and p.prokind = 'f'
      and not coalesce(p.proconfig, '{}') @> array['search_path=pg_catalog, pg_temp']), 0::bigint,
  'toda función de dispositivos fija search_path = pg_catalog, pg_temp');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'dispositivos' and p.prosrc ilike '%auth.jwt%'), 0::bigint,
  'ninguna función de dispositivos lee el JWT directamente');
select is(has_column_privilege('authenticated', 'dispositivos.codigo_alta', 'verificador_hash', 'select'), false,
  'el resumen del código de alta no es legible por la API');
select is(has_column_privilege('authenticated', 'dispositivos.evento_retenido', 'contenido', 'select'), false,
  'el contenido de un evento retenido no es legible por la API');
select is((select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'ledger' and has_function_privilege('authenticated', p.oid, 'execute')),
          'ingerir_evento,leer_eventos,verificar_mi_cadena', 'ledger sigue exponiendo solo sus tres funciones');

-- ===========================================================================================
-- 2. Criptografía contra vectores del oráculo
-- ===========================================================================================
select is((select count(*) from vec_cmac where dispositivos.cmac(k, m) <> t), 0::bigint, 'AES-CMAC: los cuatro vectores de RFC 4493');
select is((select count(*) from vec_cmac), 4::bigint, 'hay cuatro vectores de RFC 4493');
select is((select dispositivos.an10922(k, m) from vec_an10922), (select esperado from vec_an10922),
  'AN10922: diversificación AES-128 del ejemplo de NXP');
select is(dispositivos.an10922('\x2b7e151628aed2a6abf7158809cf4f3c', '\x0102'),
          (select dispositivos.aes_ecb('\x2b7e151628aed2a6abf7158809cf4f3c'::bytea,
             dispositivos.xor(dispositivos.aes_ecb('\x2b7e151628aed2a6abf7158809cf4f3c'::bytea, '\x01010280000000000000000000000000'),
                              dispositivos.dbl(dispositivos.dbl(dispositivos.aes_ecb('\x2b7e151628aed2a6abf7158809cf4f3c'::bytea, dispositivos.ceros(16))))))),
          'AN10922 con M corto rellena a 32 bytes y usa K2 (no coincide con CMAC)');
select isnt(dispositivos.an10922('\x2b7e151628aed2a6abf7158809cf4f3c', '\x0102'),
            dispositivos.cmac('\x2b7e151628aed2a6abf7158809cf4f3c', '\x010102'), 'y por eso difiere de CMAC en ese caso');
select is((select count(*) from vec_sdm
            where substr(dispositivos.aes_ecb_descifrar(k_meta, picc), 1, 1) <> '\xc7'
               or substr(dispositivos.aes_ecb_descifrar(k_meta, picc), 2, 7) <> uid), 0::bigint,
  'AN12196 y sdm-backend: PICCData se descifra con etiqueta C7 y el UID esperado');
select is((select count(*) from vec_sdm v
            where (select get_byte(x, 8) + get_byte(x, 9) * 256 + get_byte(x, 10) * 65536
                     from (select dispositivos.aes_ecb_descifrar(v.k_meta, v.picc) x) q) <> v.contador), 0::bigint,
  'y el contador esperado (61, 8 y 291)');
select is((select count(*) from vec_sdm v
            where dispositivos.sdm_mac(v.k_file, v.uid, substr(dispositivos.aes_ecb_descifrar(v.k_meta, v.picc), 9, 3), v.entrada) <> v.mac),
  0::bigint, 'el MAC de SDM coincide en los tres mensajes publicados, con y sin datos de entrada');
select is((select dispositivos.sdm_mac(v.k_file, v.uid, substr(dispositivos.aes_ecb_descifrar(v.k_meta, v.picc), 9, 3), v.entrada)
             from vec_sdm v where nombre = 'an12196_sun1'), '\x94eed9ee65337086'::bytea, 'AN12196: MAC 94EED9EE65337086');
select is((select dispositivos.sdm_mac(k_file, uid, set_byte(set_byte(set_byte('\x000000'::bytea, 0, contador & 255), 1, (contador >> 8) & 255), 2, contador >> 16), '')
             from vec_sdm_plano), (select mac from vec_sdm_plano), 'SDM con UID y contador en claro (sdm-backend)');
select is((select count(*) from vec_maestra where dispositivos.k_meta(clave) <> k_meta), 0::bigint, 'clave de metadatos de OpskrOn igual al oráculo');
select is((select count(*) from vec_clave v join vec_maestra m on m.tenant = v.tenant
            where dispositivos.k_placa(m.clave, v.uid, v.epoca, v.n) <> v.clave), 0::bigint,
  'las quince claves por UID, época y ranura coinciden con el oráculo');
select is((select count(*) from vec_dif d
            where dispositivos.aes_ecb_descifrar(dispositivos.k_meta(d.maestra), d.picc) is null
               or substr(dispositivos.aes_ecb_descifrar(dispositivos.k_meta(d.maestra), d.picc), 2, 7) <> d.uid
               or dispositivos.k_meta(d.maestra) <> d.k_meta
               or dispositivos.k_placa(d.maestra, d.uid, d.epoca, 2) <> d.k_file
               or dispositivos.sdm_mac(d.k_file, d.uid, substr(dispositivos.aes_ecb_descifrar(d.k_meta, d.picc), 9, 3), '') <> d.mac),
  0::bigint, 'diferencial: 200 mensajes con maestras, UID, épocas y contadores aleatorios coinciden con el oráculo');
select is((select count(*) from vec_dif), 200::bigint, 'el diferencial tiene 200 casos');
select is((select count(*) from vec_dif d
            where dispositivos.iguales(dispositivos.sdm_mac(d.k_file, d.uid, substr(dispositivos.aes_ecb_descifrar(d.k_meta, d.picc), 9, 3), '\x00'), d.mac)
               or dispositivos.iguales(dispositivos.sdm_mac(dispositivos.xor(d.k_file, '\x00000000000000000000000000000001'), d.uid,
                                                            substr(dispositivos.aes_ecb_descifrar(d.k_meta, d.picc), 9, 3), ''), d.mac)),
  0::bigint, 'con otra entrada o con la clave de fichero cambiada en un bit, ningún MAC coincide');
select throws_ok($$select dispositivos.k_placa('\x00000000000000000000000000000000', '\x0102', 1, 2)$$, '22023', null,
  'la derivación exige un UID de 7 bytes');
select throws_ok($$select dispositivos.k_placa('\x00000000000000000000000000000000', '\x04a10000000001', 0, 2)$$, '22023', null,
  'y una época positiva');

-- ===========================================================================================
-- 3. Clave maestra: nunca en claro, solo con la clave de envoltura de la sesión
-- ===========================================================================================
select is((select count(*) from secure.clave_maestra_sdm s join vec_maestra m on position(m.clave in s.cifrada || s.iv || s.etiqueta) > 0),
  0::bigint, 'la maestra no aparece en claro en la tabla que la guarda');
select is(dispositivos.maestra(tests.id('tenant-a'), 1), (select clave from vec_maestra where tenant = 'a'),
  'con la clave de envoltura correcta se recupera la maestra');
savepoint s_kek;
select set_config('ops.kek_sdm', repeat('11', 32), true);
select throws_ok($$select dispositivos.maestra(tests.id('tenant-a'), 1)$$, '28000', null,
  'con otra clave de envoltura la etiqueta no coincide y no se descifra');
select set_config('ops.kek_sdm', '', true);
select throws_ok($$select dispositivos.maestra(tests.id('tenant-a'), 1)$$, '28000', null,
  'sin clave de envoltura en la sesión no hay maestra');
rollback to savepoint s_kek;
select is(tests.estado('authenticated', $$select dispositivos.maestra(tests.id('tenant-a'), 1)$$), '42501',
  'la API no puede pedir la maestra');
select is(tests.estado('ops_borde', $$select dispositivos.maestra(tests.id('tenant-a'), 1)$$), '42501',
  'ni el rol de borde fuera de sus funciones');
select is(tests.estado('ops_borde', $$select dispositivos.k_placa('\x00000000000000000000000000000000', '\x04a10000000001', 1, 2)$$), '42501',
  'ni puede derivar claves directamente');

-- ===========================================================================================
-- 4. Alta con código de un solo uso (L1-F-31)
-- ===========================================================================================
select is(tests.estado('authenticated', $$select tests.actuar('operario','a'); select dispositivos.emitir_codigo_alta('kiosco')$$), '42501',
  'un operario no emite códigos de alta');
select is(tests.estado('authenticated', $$select tests.actuar('supervisor','a'); select dispositivos.emitir_codigo_alta('kiosco')$$), '42501',
  'un supervisor tampoco');
select is(tests.estado('authenticated', $$select tests.actuar('dispatcher','a'); select dispositivos.emitir_codigo_alta('kiosco')$$), '42501',
  'ni un dispatcher');
select is(tests.estado('authenticated', $$select tests.actuar('admin_tenant','a','aal1'); select dispositivos.emitir_codigo_alta('kiosco')$$), '42501',
  'ni un administrador sin segundo factor');
select is(tests.estado('authenticated', $$select tests.actuar('superadmin','a'); select dispositivos.emitir_codigo_alta('kiosco')$$), '42501',
  'ni el superadministrador de plataforma');
select is(tests.estado('authenticated', $$select tests.actuar('admin_tenant','a'); select dispositivos.emitir_codigo_alta('kiosco', tests.id('sede-b1'))$$), '42501',
  'un administrador no emite un código para una sede de otro cliente');
select is(tests.estado('authenticated', $$select tests.actuar('admin_tenant','a'); select dispositivos.emitir_codigo_alta('movil_personal', null, tests.id('user-operario-b'))$$), '42501',
  'ni a nombre de una cuenta de otro cliente');
select is(tests.estado('authenticated', $$select tests.actuar('admin_tenant','a'); select dispositivos.emitir_codigo_alta('movil_personal')$$), '22023',
  'un móvil personal se emite a nombre de una cuenta');
select is(tests.estado('anon', $$select dispositivos.emitir_codigo_alta('kiosco')$$), '42501', 'anon no emite códigos');

insert into tests.k values ('cod1', tests.emitir('a', 'movil_personal', 'operario-a'));
select matches((select v from tests.k where n = 'cod1'), '^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$',
  'el código tiene 16 caracteres de un alfabeto sin I, L, O ni U');
select is((select count(*) from dispositivos.codigo_alta c, tests.k k
            where k.n = 'cod1' and position(convert_to(replace(k.v, '-', ''), 'UTF8') in c.verificador_hash) > 0), 0::bigint,
  'la base guarda el resumen del código, no el código');
select is((select (caduca_en - emitido_en) from dispositivos.codigo_alta where selector = (select left(v, 4) from tests.k where n = 'cod1')),
  interval '15 minutes', 'caduca a los 15 minutos');
select is(tests.estado('authenticated', $$select tests.actuar('operario','a'); select dispositivos.borde_canjear_alta('X', '\x00', null)$$), '42501',
  'la API no puede canjear directamente: solo la función de borde, que verifica la posesión de la clave');
select is((tests.canjear((select v from tests.k where n = 'cod1'), tests.spki(1), tests.u('operario-b'))) ->> 'motivo', 'cuenta_distinta',
  'un móvil personal no lo canjea otra cuenta');
select is((tests.canjear((select v from tests.k where n = 'cod1'), tests.spki(1), tests.u('supervisor-a'))) ->> 'motivo', 'cuenta_distinta',
  'ni otra cuenta del mismo cliente');
select is((tests.canjear((select v from tests.k where n = 'cod1'), '\x3059'::bytea, tests.u('operario-a'))) ->> 'motivo', 'clave_publica_no_valida',
  'una clave pública que no es SPKI de P-256 se rechaza');
select is((tests.canjear(lower((select v from tests.k where n = 'cod1')), tests.spki(1), tests.u('operario-a'))) ->> 'estado', 'registrado',
  'el código válido registra el dispositivo (sin distinguir mayúsculas ni guiones)');
select is((tests.canjear((select v from tests.k where n = 'cod1'), tests.spki(2), tests.u('operario-a'))) ->> 'motivo', 'codigo_no_valido',
  'un segundo uso del mismo código falla (F-31)');
select is(tests.n_alertas('a', 'alta_codigo_no_utilizable'), 1::bigint, 'y el intento queda registrado');
insert into tests.k values ('cod2', tests.emitir('a', 'kiosco'));
select is((tests.canjear((select v from tests.k where n = 'cod2'), tests.spki(1), null)) ->> 'motivo', 'clave_ya_registrada',
  'la misma clave pública no se registra dos veces');
-- Caducidad: se envejece el código como propietario.
update dispositivos.codigo_alta set emitido_en = now() - interval '20 minutes', caduca_en = now() - interval '5 minutes'
 where selector = (select left(v, 4) from tests.k where n = 'cod2');
select is((tests.canjear((select v from tests.k where n = 'cod2'), tests.spki(3), null)) ->> 'motivo', 'codigo_no_valido',
  'un código caducado no sirve (F-31)');
insert into tests.k values ('cod3', tests.emitir('a', 'kiosco'));
select tests.canjear(left((select v from tests.k where n = 'cod3'), 5) || 'ZZZZ-ZZZZ-ZZZZ', tests.spki(4), null) from generate_series(1, 5);
select is((select intentos_fallidos from dispositivos.codigo_alta where selector = (select left(v, 4) from tests.k where n = 'cod3')), 5,
  'cinco intentos con el verificador equivocado quedan contados');
select is((tests.canjear((select v from tests.k where n = 'cod3'), tests.spki(4), null)) ->> 'motivo', 'codigo_bloqueado',
  'y bloquean el código aunque después llegue el correcto');
select is((tests.canjear('0000-0000-0000-0000', tests.spki(5), null)) ->> 'motivo', 'codigo_no_valido',
  'un selector inexistente da el mismo mensaje que uno equivocado');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'alta_dispositivo'), 1::bigint,
  'el alta queda en la cadena de auditoría inmutable');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'emitir_codigo_alta'), 3::bigint,
  'y cada emisión de código también');
select is((select count(*) from ledger.auditoria_admin
            where coalesce(antes, '') || coalesce(despues, '') ~ (tests.u('operario-a')::text || '|' || tests.u('admin_tenant-a')::text)),
  0::bigint, 'sin la cuenta en claro: el actor y la cuenta van seudonimizados');
select is((ledger.verificar_auditoria(tests.id('tenant-a'))) ->> 'ok', 'true', 'la cadena de auditoría del cliente A verifica');

-- Dispositivos para el resto de las pruebas.
insert into tests.k values
  ('dev_op_a', (select id::text from dispositivos.dispositivo where huella = sha256(tests.spki(1)))),
  ('dev_kiosco_a', tests.alta('a', 'kiosco', null, 10)::text),
  ('dev_admin_a', tests.alta('a', 'movil_empresa', 'admin_tenant-a', 11)::text),
  ('dev_op_b', tests.alta('b', 'movil_personal', 'operario-b', 20)::text);
create function tests.d(p text) returns uuid language sql stable as $$ select v::uuid from tests.k where n = p $$;

-- ===========================================================================================
-- 5. Aislamiento entre clientes con los cinco roles (CLAUDE.md, sección 4)
-- ===========================================================================================
create function tests.cruce(p_rol text, p_t text) returns text language plpgsql as $$
declare
  v_otro uuid := tests.id('tenant-' || case p_t when 'a' then 'b' else 'a' end);
  v_tab text;
  v_n bigint;
  v_msg text := '';
begin
  foreach v_tab in array array['dispositivo', 'codigo_alta', 'placa', 'lectura_placa', 'evento_retenido'] loop
    perform tests.actuar(p_rol, p_t);
    begin
      execute format('select count(*) from dispositivos.%I where tenant_id = $1', v_tab) into v_n using v_otro;
      if v_n <> 0 then v_msg := v_msg || format('%s lee %s ajenas; ', v_tab, v_n); end if;
    exception when others then
      if sqlstate <> '42501' then v_msg := v_msg || format('%s select %s; ', v_tab, sqlstate); end if;
    end;
    begin
      execute format('update dispositivos.%I set tenant_id = tenant_id where tenant_id = $1', v_tab) using v_otro;
      v_msg := v_msg || format('%s update permitido; ', v_tab);
    exception when others then
      if sqlstate <> '42501' then v_msg := v_msg || format('%s update %s; ', v_tab, sqlstate); end if;
    end;
    begin
      execute format('delete from dispositivos.%I where tenant_id = $1', v_tab) using v_otro;
      v_msg := v_msg || format('%s delete permitido; ', v_tab);
    exception when others then
      if sqlstate <> '42501' then v_msg := v_msg || format('%s delete %s; ', v_tab, sqlstate); end if;
    end;
    begin
      execute format('insert into dispositivos.%I (tenant_id) values ($1)', v_tab) using v_otro;
      v_msg := v_msg || format('%s insert permitido; ', v_tab);
    exception when others then
      if sqlstate not in ('42501') then v_msg := v_msg || format('%s insert %s; ', v_tab, sqlstate); end if;
    end;
    reset role;
  end loop;
  return v_msg;
end $$;
grant execute on function tests.cruce(text, text) to public;

-- Hace falta al menos una fila de cada tabla en cada cliente: placas y lecturas se crean en la
-- sección 6, de modo que la matriz se repite al final.
select is(tests.cruce(r, t), '', format('sin cruce entre clientes en dispositivos: %s de %s', r, t))
  from unnest(array['operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin']) r, unnest(array['a', 'b']) t;

select tests.actuar('operario', 'a');
select is((select count(*) from dispositivos.dispositivo), 1::bigint, 'un operario solo ve su propio dispositivo');
select tests.actuar('supervisor', 'a');
select is((select count(*) from dispositivos.dispositivo), 0::bigint, 'un supervisor no ve dispositivos sin sede de su ámbito');
select is((select count(*) from dispositivos.codigo_alta), 0::bigint, 'ni códigos de alta');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from dispositivos.dispositivo), 3::bigint, 'el administrador ve los tres de su cliente');
select is((select count(*) from dispositivos.codigo_alta), 5::bigint, 'y sus códigos de alta');
select tests.actuar('superadmin', 'a');
select is((select count(*) from dispositivos.dispositivo), 0::bigint, 'el superadministrador sin sesión de soporte no ve dispositivos');
reset role;

-- ===========================================================================================
-- 6. Registro de eventos firmados, revocación y kill switch (L1-S-23, S-24, S-25, S-32)
-- ===========================================================================================
select is((tests.bi('operario-a', tests.d('dev_op_a'), tests.ev('f1', 'a1', tests.d('dev_op_a'), 1))) ->> 'estado', 'creado',
  'un dispositivo registrado y activo registra un evento firmado');
select is((select firma_verificada::text || '/' || firma_alg || '/' || octet_length(firma) from ledger.evento
            where tenant_id = tests.id('tenant-a') and event_id = md5('ev13:f1')::uuid), 'true/ecdsa-p256-sha256/64',
  'en el libro queda la firma de 64 bytes marcada como verificada, dentro del hash');
select is((tests.bi('operario-a', tests.d('dev_op_a'), tests.ev('f1', 'a1', tests.d('dev_op_a'), 1))) ->> 'estado', 'duplicado',
  'el reintento del mismo evento da duplicado');
-- S-23
select is((tests.bi('operario-a', tests.id('dev-fantasma'), tests.ev('f2', 'a1', tests.id('dev-fantasma'), 1))) ->> 'motivo', 'dispositivo_no_registrado',
  'L1-S-23: un dispositivo no registrado se rechaza');
select is(tests.n_alertas('a', 'dispositivo_no_registrado'), 1::bigint, 'y el rechazo se registra');
select is((tests.bi('operario-a', tests.d('dev_op_a'), tests.ev('f3', 'a1', tests.d('dev_op_a'), 2), sha256('\x01'::bytea))) ->> 'motivo',
  'dispositivo_no_registrado', 'con otra huella de clave (otra clave privada) también');
select is((tests.bi('operario-b', tests.d('dev_op_a'), tests.ev('f4', 'b1', tests.d('dev_op_a'), 2))) ->> 'motivo', 'dispositivo_no_registrado',
  'un dispositivo de otro cliente es, para este, no registrado');
select is((tests.bi('supervisor-a', tests.d('dev_op_a'), tests.ev('f5', 'a1', tests.d('dev_op_a'), 2))) ->> 'motivo', 'dispositivo_de_otra_cuenta',
  'un móvil personal solo lo usa su cuenta');
select is((tests.bi('operario-a', tests.d('dev_op_a'), tests.ev('f6', 'a1', tests.d('dev_kiosco_a'), 2))) ->> 'motivo', 'dispositivo_del_contenido_distinto',
  'el dispositivo del contenido firmado debe ser el que firma');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.ev('f7', 'a2', tests.d('dev_kiosco_a'), 1))) ->> 'motivo', 'fuera_de_ambito',
  'un operario no registra eventos de otro trabajador, tampoco desde un kiosco');
select is((tests.bi('operario-a', tests.d('dev_op_a'), '{"event_id":"x"}')) ->> 'motivo', 'contenido_no_valido', 'un contenido fuera del contrato se rechaza');
-- Vía sin firma de la 1.2 (ledger.ingerir_evento).
select tests.actuar('operario', 'a');
select throws_ok(format($$select ledger.ingerir_evento(%L)$$, tests.ev('f8', 'a1', tests.d('dev_op_a'), 3)), '42501', null,
  'la vía sin firma ya no admite el identificador de un dispositivo registrado (cierra el punto de D-035)');
select throws_ok(format($$select ledger.ingerir_evento(%L)$$, tests.ev('f9', 'a1', tests.id('dev-libre'), 1,
  jsonb_build_object('declared_metodo', 'nfc_sdm', 'sdm', (select picc || ':' || mac from vec_msg where nombre = 'a1_e1_c2')))), '42501', null,
  'ni un mensaje de placa, que solo se verifica por la vía firmada');
select is((ledger.ingerir_evento(tests.ev('f10', 'a1', tests.id('dev-libre'), 1))) ->> 'estado', 'creado',
  'un aparato no registrado sigue pudiendo usarla, sin firma verificada, mientras el cliente no lo prohíba');
reset role;
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'dispositivo_registrado_obligatorio', true);
select tests.actuar('operario', 'a');
select throws_ok(format($$select ledger.ingerir_evento(%L)$$, tests.ev('f11', 'a1', tests.id('dev-libre'), 2)), '42501', null,
  'con el módulo dispositivo_registrado_obligatorio, la vía sin firma se cierra');
select is((ledger.ingerir_evento(tests.ev('f10', 'a1', tests.id('dev-libre'), 1))) ->> 'estado', 'duplicado',
  'pero el reintento de un evento ya guardado sigue contestando duplicado');
reset role;
delete from core.modulo_tenant where tenant_id = tests.id('tenant-a') and modulo = 'dispositivo_registrado_obligatorio';

-- S-32: ritmo por dispositivo.
savepoint s_ritmo;
select tests.bi('admin_tenant-a', tests.d('dev_admin_a'), tests.ev('r' || i, 'a2', tests.d('dev_admin_a'), i)) from generate_series(1, 60) i;
select is((tests.bi('admin_tenant-a', tests.d('dev_admin_a'), tests.ev('r61', 'a2', tests.d('dev_admin_a'), 61))) ->> 'motivo', 'ritmo_excedido',
  'L1-S-32: el evento 61 del mismo minuto se rechaza');
select is(tests.n_alertas('a', 'ritmo_excedido'), 1::bigint, 'y se registra');
update dispositivos.dispositivo set ventana_inicio = now() - interval '2 minutes' where id = tests.d('dev_admin_a');
select is((tests.bi('admin_tenant-a', tests.d('dev_admin_a'), tests.ev('r61', 'a2', tests.d('dev_admin_a'), 61))) ->> 'estado', 'creado',
  'pasado el minuto vuelve a admitirse');
rollback to savepoint s_ritmo;

-- S-24: revocación con efecto inmediato y modos del kill switch.
select is(tests.estado('authenticated', format($$select tests.actuar('operario','a'); select dispositivos.revocar_dispositivo(%L,'revocar','robo')$$, tests.d('dev_op_a'))), '42501',
  'un operario no revoca dispositivos');
select is(tests.estado('authenticated', format($$select tests.actuar('admin_tenant','b'); select dispositivos.revocar_dispositivo(%L,'revocar','robo')$$, tests.d('dev_op_a'))), '42501',
  'un administrador no revoca dispositivos de otro cliente');
select is(tests.estado('authenticated', format($$select tests.actuar('admin_tenant','a','aal1'); select dispositivos.revocar_dispositivo(%L,'revocar','robo')$$, tests.d('dev_op_a'))), '42501',
  'ni sin segundo factor');
select is(tests.estado('authenticated', format($$select tests.actuar('superadmin','a'); select dispositivos.revocar_dispositivo(%L,'revocar','robo')$$, tests.d('dev_op_a'))), '42501',
  'el superadministrador sin sesión de soporte tampoco');
select is(tests.estado('authenticated', format($$select tests.actuar('admin_tenant','a'); select dispositivos.revocar_dispositivo(%L,'apagar','robo')$$, tests.d('dev_op_a'))), '22023',
  'solo hay dos modos de revocación');
select tests.actuar('admin_tenant', 'a');
select is((dispositivos.revocar_dispositivo(tests.d('dev_op_a'), 'revocar_y_borrar', 'perdida')) ->> 'estado', 'revocado',
  'el administrador con segundo factor revoca el móvil personal con orden de borrado');
reset role;
select is((tests.bi('operario-a', tests.d('dev_op_a'), tests.ev('g1', 'a1', tests.d('dev_op_a'), 5))) ->> 'motivo', 'dispositivo_revocado',
  'L1-S-24: la petición siguiente del dispositivo revocado se rechaza, sin esperar a que caduque nada');
select is((tests.bi('operario-a', tests.d('dev_op_a'), tests.ev('g1', 'a1', tests.d('dev_op_a'), 5))) ->> 'orden', 'borrar_datos_app',
  'y lleva la orden de borrar los datos de la aplicación');
select is(tests.n_alertas('a', 'dispositivo_revocado'), 2::bigint, 'cada intento queda registrado');
select is((tests.bi('operario-a', tests.d('dev_op_a'), tests.ev('f1', 'a1', tests.d('dev_op_a'), 1))) ->> 'estado', 'duplicado',
  'el reintento de un evento ya guardado antes de la revocación sigue dando duplicado');
create function tests.estado_dev(p uuid) returns jsonb language plpgsql as $$
declare r jsonb; v_h bytea;
begin
  reset role; select huella into v_h from dispositivos.dispositivo where id = p;
  set local role ops_borde; r := dispositivos.borde_estado(p, v_h, replace(gen_random_uuid()::text, '-', '')); reset role; return r;
end $$;
create function tests.confirmar_borrado(p uuid) returns jsonb language plpgsql as $$
declare r jsonb; v_h bytea;
begin
  reset role; select huella into v_h from dispositivos.dispositivo where id = p;
  set local role ops_borde; r := dispositivos.borde_confirmar_borrado(p, v_h, replace(gen_random_uuid()::text, '-', '')); reset role; return r;
end $$;
select is(tests.estado_dev(tests.d('dev_op_a')) - 'x', '{"orden": "borrar_datos_app", "estado": "revocado", "alcance": "solo_datos_de_la_aplicacion"}'::jsonb,
  'al reconectar recibe la orden; en un móvil personal solo alcanza a los datos de la aplicación (D-054)');
select is((tests.confirmar_borrado(tests.d('dev_op_a'))) ->> 'estado', 'confirmado', 'el dispositivo confirma el borrado');
select is((tests.estado_dev(tests.d('dev_op_a'))) ->> 'orden', 'ninguna', 'y la orden deja de enviarse');
select is((tests.estado_dev(tests.d('dev_kiosco_a'))) ->> 'estado', 'activo', 'un dispositivo activo no recibe orden');
select is((tests.estado_dev(tests.id('dev-fantasma'))) ->> 'estado', 'no_registrado', 'uno desconocido tampoco');
select tests.actuar('admin_tenant', 'a');
select is((dispositivos.revocar_dispositivo(tests.d('dev_op_a'), 'revocar', 'robo')) ->> 'modo', 'revocar_y_borrar',
  'repetir la revocación no suaviza el modo');
reset role;
select throws_ok(format($$update dispositivos.dispositivo set estado = 'activo', revocado_en = null, modo_revocacion = null where id = %L$$, tests.d('dev_op_a')),
  '42501', null, 'un dispositivo revocado no se reactiva ni como propietario');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion in ('revocar_dispositivo', 'borrado_confirmado')), 2::bigint,
  'la revocación y la confirmación del borrado quedan en la auditoría inmutable');
-- Soporte de plataforma con sesión abierta: el derecho propio de OpskrOn a revocar.
insert into core.sesion_soporte (tenant_id, agente, ticket, motivo, consentimiento_por, fin)
  values (tests.id('tenant-b'), tests.u('superadmin'), 'T-130', 'Pérdida de un dispositivo de la simulación', tests.u('admin_tenant-b'), now() + interval '1 hour');
select tests.actuar('superadmin', 'b');
select is((dispositivos.revocar_dispositivo(tests.d('dev_op_b'), 'revocar', 'compromiso')) ->> 'estado', 'revocado',
  'el superadministrador con sesión de soporte abierta revoca');
reset role;
select is((tests.estado_dev(tests.d('dev_op_b'))) ->> 'orden', 'ninguna', 'en modo revocar no hay orden de borrado');

-- S-25: eventos declarados anteriores a la revocación que llegan después.
savepoint s25;
select tests.bi('admin_tenant-a', tests.d('dev_admin_a'), tests.ev('h0', 'a2', tests.d('dev_admin_a'), 1));
select tests.actuar('admin_tenant', 'a');
select dispositivos.revocar_dispositivo(tests.d('dev_admin_a'), 'revocar', 'sustitucion');
reset role;
select is((tests.bi('admin_tenant-a', tests.d('dev_admin_a'),
            tests.ev('h1', 'a2', tests.d('dev_admin_a'), 2, jsonb_build_object('t_wall', to_char((now() - interval '1 hour') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))))) ->> 'estado',
  'retenido', 'L1-S-25: un evento declarado anterior a la revocación se retiene, no entra en el libro');
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a') and event_id = md5('ev13:h1')::uuid), 0::bigint,
  'mientras está retenido no hay rastro en el libro');
select is((tests.bi('admin_tenant-a', tests.d('dev_admin_a'),
            tests.ev('h1', 'a2', tests.d('dev_admin_a'), 2, jsonb_build_object('t_wall', to_char((now() - interval '1 hour') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))))) ->> 'estado',
  'retenido', 'su reintento contesta retenido otra vez');
select tests.actuar('admin_tenant', 'a');
select throws_ok(format($$select dispositivos.revisar_retenido(%L, 'admitir')$$,
  (select id from dispositivos.evento_retenido where event_id = md5('ev13:h1')::uuid)), '42501', 'Nadie revisa un evento propio',
  'quien registró el evento no puede admitirlo');
reset role;
-- Otro administrador del mismo cliente revisa.
insert into auth.users (id, email) values (tests.u('admin2-a'), 'admin2-a@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.u('admin2-a'), tests.id('tenant-a'), 'admin_tenant');
select set_config('request.jwt.claims', jsonb_build_object('sub', tests.u('admin2-a'), 'role', 'authenticated', 'aal', 'aal2',
  'exp', extract(epoch from now())::bigint + 600, 'ops_tenant_id', tests.id('tenant-a'), 'ops_rol', 'admin_tenant', 'ops_sedes', '[]'::jsonb)::text, true);
set local role authenticated;
select is((dispositivos.revisar_retenido((select id from dispositivos.evento_retenido where event_id = md5('ev13:h1')::uuid), 'admitir')) ->> 'estado',
  'admitido', 'otro administrador lo admite');
reset role;
select is((select firma_verificada::text || '/' || (registrado_por = ledger.seudonimo_autor(tests.id('tenant-a'), tests.u('admin_tenant-a'), false))::text
             from ledger.evento where event_id = md5('ev13:h1')::uuid), 'true/true',
  'y entra en el libro con la firma verificada al recibirlo y con su autor original');
select is((tests.bi('admin_tenant-a', tests.d('dev_admin_a'), tests.ev('h2', 'a2', tests.d('dev_admin_a'), 3))) ->> 'motivo', 'dispositivo_revocado',
  'un evento declarado posterior a la revocación se rechaza');
rollback to savepoint s25;

-- ===========================================================================================
-- 7. Placas: provisión, estados, épocas y contadores
-- ===========================================================================================
select is(tests.estado('ops_borde', format($$select dispositivos.borde_provision_claves(%L, true, '\x04a10000000001')$$, tests.u('operario-a'))), '42501',
  'solo un administrador provisiona placas');
select is(tests.estado('ops_borde', format($$select dispositivos.borde_provision_claves(%L, false, '\x04a10000000001')$$, tests.u('admin_tenant-a'))), '42501',
  'y con segundo factor');
select is(tests.estado('authenticated', $$select tests.actuar('admin_tenant','a'); select dispositivos.borde_provision_claves(auth.uid(), true, '\x04a10000000001')$$), '42501',
  'la API no pide claves de placa: solo la herramienta a través del borde');
select is(tests.estado('ops_borde', format($$select dispositivos.borde_provision_claves(%L, true, '\x04a1')$$, tests.u('admin_tenant-a'))), '22023',
  'el UID tiene 7 bytes');

insert into tests.k values ('prov_a1', tests.prov('admin_tenant-a', '\x04a10000000001', tests.id('sede-a1'), tests.id('zona-a1'))::text);
create function tests.pl(p text) returns uuid language sql stable as $$ select (v::jsonb ->> 'placa_id')::uuid from tests.k where n = 'prov_' || p $$;
select is((select v::jsonb -> 'claves' from tests.k where n = 'prov_a1'),
          (select jsonb_agg(encode(clave, 'hex') order by n) from vec_clave where tenant = 'a' and uid = '\x04a10000000001' and epoca = 1),
  'la herramienta recibe las cinco claves derivadas de la época 1, iguales a las del oráculo');
select is((select estado from dispositivos.placa where id = tests.pl('a1')), 'en_provision', 'la placa queda en provisión hasta confirmar');
select is((select count(*) from ledger.auditoria_admin a, vec_clave v where v.tenant = 'a' and position(encode(v.clave, 'hex') in coalesce(a.despues, '')) > 0),
  0::bigint, 'la auditoría registra la provisión sin ninguna clave');
select is((tests.conf('admin_tenant-a', tests.pl('a1'), 'a2_e1_c1')) ->> 'motivo', 'la_placa_no_verifica_con_las_claves_nuevas',
  'un mensaje de otra placa no confirma la provisión');
select is((tests.conf('admin_tenant-a', tests.pl('a1'), 'a1_e1_c1')) ->> 'estado', 'activa',
  'la lectura de la placa ya escrita verifica con las claves nuevas y la activa');
select is((select contador_max from dispositivos.placa where id = tests.pl('a1')), 1, 'y ese contador queda visto');
insert into tests.k values ('prov_a2', tests.prov('admin_tenant-a', '\x04a10000000002', tests.id('sede-a2'), null, 'reserva')::text);
select is((tests.conf('admin_tenant-a', tests.pl('a2'), 'a2_e1_c1')) ->> 'estado', 'reserva', 'una placa de repuesto queda en reserva');
insert into tests.k values ('prov_a3', tests.prov('admin_tenant-a', '\x04a10000000003', tests.id('sede-a1'))::text);
select tests.conf('admin_tenant-a', tests.pl('a3'), 'a3_e1_c1');
insert into tests.k values ('prov_a4', tests.prov('admin_tenant-a', '\x04a10000000004', tests.id('sede-a1'))::text);
select is((tests.prov('admin_tenant-a', '\x04a10000000004', tests.id('sede-a1'))) ->> 'epoca', '1',
  'pedir otra vez las claves de una placa que sigue en provisión no sube la época: se puede reanudar');
select is((select v::jsonb -> 'claves' from tests.k where n = 'prov_a4'), (tests.prov('admin_tenant-a', '\x04a10000000004')) -> 'claves',
  'y devuelve las mismas claves');
insert into tests.k values ('prov_b1', tests.prov('admin_tenant-b', '\x04b10000000001', tests.id('sede-b1'))::text);
select is((tests.conf('admin_tenant-b', tests.pl('b1'), 'b1_e1_c1')) ->> 'estado', 'activa', 'el cliente B provisiona su placa con su propia maestra');
select is(tests.estado('ops_borde', format($$select dispositivos.borde_provision_claves(%L, true, '\x04a10000000001')$$, tests.u('admin_tenant-b'))), '42501',
  'un cliente no puede provisionar el UID de una placa de otro');
select tests.actuar('admin_tenant', 'a');
select is((dispositivos.cambiar_estado_placa(tests.pl('a3'), 'revocada')) ->> 'estado', 'revocada', 'el administrador revoca una placa');
select throws_ok(format($$select dispositivos.cambiar_estado_placa(%L, 'activa')$$, tests.pl('a3')), '22023', null,
  'una placa revocada no vuelve a activa');
select throws_ok(format($$select dispositivos.cambiar_estado_placa(%L, 'reserva')$$, tests.pl('b1')), '42501', null,
  'ni se cambia el estado de una placa de otro cliente');
reset role;

-- Eventos de fichaje con placa. La hora declarada de tests.ev es una hora después del inicio de
-- la transacción, para que sea posterior a las revocaciones hechas durante la prueba. Dispositivo del kiosco del cliente A con la cuenta del operario.
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('p1', 'a1', tests.d('dev_kiosco_a'), 1, 'a1_e1_c2'))) ->> 'estado', 'creado',
  'L1-F-28: una placa activa autentica el fichaje');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('p1', 'a1', tests.d('dev_kiosco_a'), 1, 'a1_e1_c2'))) ->> 'estado', 'duplicado',
  'el reintento del mismo evento no consume el contador otra vez: duplicado');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('p2', 'a1', tests.d('dev_kiosco_a'), 2, 'a1_e1_c2'))) ->> 'motivo', 'contador_repetido',
  'L1-S-01: el mismo mensaje de placa con otro event_id se rechaza por contador visto');
select is((tests.bi('admin_tenant-a', tests.d('dev_admin_a'), tests.evp('p3', 'a1', tests.d('dev_admin_a'), 1, 'a1_e1_c2'))) ->> 'motivo', 'contador_repetido',
  'L1-S-02: desde otro dispositivo registrado con firma válida, también');
select is(tests.n_alertas('a', 'placa_contador_repetido'), 2::bigint, 'los dos intentos quedan registrados');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('p4', 'a1', tests.d('dev_kiosco_a'), 3, 'a1_e1_c5'))) ->> 'estado', 'creado',
  'un contador mayor que el máximo se acepta');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('p5', 'a1', tests.d('dev_kiosco_a'), 4, 'a1_e1_c4'))) -> 'estado', '"retenido"'::jsonb,
  'L1-S-03: un contador menor nunca visto se retiene para revisión, no se acepta en silencio');
select is((select motivo from dispositivos.evento_retenido where event_id = md5('ev13:p5')::uuid), 'contador_menor', 'con su motivo');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('p6', 'a1', tests.d('dev_kiosco_a'), 5, 'a1_e1_c4'))) ->> 'motivo', 'contador_repetido',
  'y ese contador ya cuenta como visto');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('p7', 'a1', tests.d('dev_kiosco_a'), 6, 'a1_e1_c3'))) ->> 'estado', 'retenido',
  'L1-S-08: un mensaje guardado y presentado tras lecturas posteriores se detecta por contador');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('p8', 'a1', tests.d('dev_kiosco_a'), 7, 'a1_e1_c6',
            jsonb_build_object('t_wall', to_char((now() - interval '2 days') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))))) -> 'placa' -> 'marcas',
  '["antigua"]'::jsonb, 'y uno declarado de hace dos días queda marcado como antiguo');
-- S-04 y S-05: alteraciones del mensaje.
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.ev('q1', 'a1', tests.d('dev_kiosco_a'), 8,
            jsonb_build_object('declared_metodo', 'nfc_sdm', 'sdm',
              (select picc from vec_msg where nombre = 'a1_e1_c7') || ':' || (select mac from vec_msg where nombre = 'a1_e1_c8'))))) ->> 'motivo',
  'placa_no_valida', 'L1-S-04: el contador de un mensaje (PICCData de otra lectura) no casa con su MAC');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.ev('q2', 'a1', tests.d('dev_kiosco_a'), 9,
            jsonb_build_object('declared_metodo', 'nfc_sdm', 'sdm',
              overlay((select picc from vec_msg where nombre = 'a1_e1_c7') placing 'f' from 9 for 1) || ':' || (select mac from vec_msg where nombre = 'a1_e1_c7'))))) ->> 'motivo',
  'placa_no_valida', 'L1-S-04: cambiar un dígito del PICCData cifrado invalida el mensaje');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.ev('q3', 'a1', tests.d('dev_kiosco_a'), 10,
            jsonb_build_object('declared_metodo', 'nfc_sdm', 'sdm',
              (select picc from vec_msg where nombre = 'a1_e1_c7') || ':' || (select left(mac, 15) || case when right(mac, 1) = '0' then '1' else '0' end from vec_msg where nombre = 'a1_e1_c7'))))) ->> 'motivo',
  'placa_no_valida', 'L1-S-05: un MAC alterado se rechaza');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.ev('q4', 'a1', tests.d('dev_kiosco_a'), 11,
            jsonb_build_object('declared_metodo', 'nfc_sdm', 'sdm',
              (select picc from vec_msg where nombre = 'a1_e1_c7') || ':' || left((select mac from vec_msg where nombre = 'a1_e1_c7'), 8))))) ->> 'motivo',
  'contenido_no_valido', 'L1-S-05: un MAC recortado no pasa el contrato');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.ev('q5', 'a1', tests.d('dev_kiosco_a'), 12,
            jsonb_build_object('declared_metodo', 'nfc_sdm', 'sdm',
              (select picc from vec_msg where nombre = 'a3_e1_c2') || ':' || (select mac from vec_msg where nombre = 'a1_e1_c7'))))) ->> 'motivo',
  'placa_no_valida', 'L1-S-05: el MAC de una placa con el UID cifrado de otra se rechaza');
select is((tests.bi('operario-b', tests.d('dev_op_b'), tests.evp('q6', 'b1', tests.d('dev_op_b'), 1, 'b1_con_maestra_a'))) ->> 'motivo',
  'dispositivo_revocado', 'el móvil revocado de B ni siquiera llega a la placa');
insert into tests.k values ('dev_kiosco_b', tests.alta('b', 'kiosco', null, 21)::text);
select is((tests.bi('operario-b', tests.d('dev_kiosco_b'), tests.evp('q7', 'b1', tests.d('dev_kiosco_b'), 1, 'b1_con_maestra_a'))) ->> 'motivo',
  'placa_no_valida', 'L1-S-06: el UID de una placa de B escrito en otra etiqueta sin sus claves no autentica');
select is((tests.bi('operario-b', tests.d('dev_kiosco_b'), tests.evp('q8', 'b1', tests.d('dev_kiosco_b'), 2, 'a1_e1_c7'))) ->> 'motivo',
  'placa_no_valida', 'un mensaje válido de una placa de A no vale en B');
select is((tests.bi('operario-b', tests.d('dev_kiosco_b'), tests.evp('q9', 'b1', tests.d('dev_kiosco_b'), 3, 'b1_e1_c2'))) ->> 'estado',
  'creado', 'la placa de B funciona en B');
select is(tests.n_alertas('a', 'placa_mac_invalido'), 4::bigint, 'los cuatro mensajes alterados del cliente A quedan registrados como alertas');
-- F-28 y S-26: estados.
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('s1', 'a1', tests.d('dev_kiosco_a'), 13, 'a2_e1_c2'))) ->> 'motivo',
  'placa_en_reserva', 'L1-S-26 y F-28: una placa en reserva no autentica');
select is(tests.n_alertas('a', 'placa_en_reserva'), 1::bigint, 'y alerta');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('s2', 'a1', tests.d('dev_kiosco_a'), 14, 'a3_e1_c2'))) ->> 'motivo',
  'placa_revocada', 'L1-F-28: una placa revocada no autentica');
select is(tests.n_alertas('a', 'placa_revocada'), 1::bigint, 'y alerta');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('s3', 'a1', tests.d('dev_kiosco_a'), 15, 'a4_e1_c2'))) ->> 'motivo',
  'placa_en_provision', 'una placa a medio provisionar no autentica');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('s4', 'a1', tests.d('dev_kiosco_a'), 16, 'a1_e1_c7', jsonb_build_object('zona_id', tests.id('zona-a2'))))) ->> 'motivo',
  'zona_distinta_de_la_placa', 'la zona declarada debe ser la de la placa');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.ev('s5', 'a1', tests.d('dev_kiosco_a'), 17, jsonb_build_object('declared_metodo', 'nfc_sdm')))) ->> 'motivo',
  'metodo_y_mensaje_de_placa_no_coinciden', 'el método nfc_sdm sin mensaje de placa se rechaza');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.ev('s6', 'a1', tests.d('dev_kiosco_a'), 18,
            jsonb_build_object('sdm', (select picc || ':' || mac from vec_msg where nombre = 'a1_e1_c7'))))) ->> 'motivo',
  'metodo_y_mensaje_de_placa_no_coinciden', 'y un mensaje de placa con otro método declarado, también');
-- S-39: salto de contador.
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('t1', 'a1', tests.d('dev_kiosco_a'), 19, 'a1_e1_c7'))) -> 'placa' ->> 'resultado',
  'aceptada', 'una lectura consecutiva se acepta sin marca');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('t2', 'a1', tests.d('dev_kiosco_a'), 20, 'a1_e1_c200'))) -> 'placa' ->> 'resultado',
  'aceptada_salto', 'L1-S-39: un salto grande de contador no se deniega, se marca');
select is(tests.n_alertas('a', 'placa_salto_contador'), 1::bigint, 'y alerta');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('t3', 'a1', tests.d('dev_kiosco_a'), 21, 'a1_e1_c16777215'))) ->> 'estado',
  'creado', 'el contador máximo de 24 bits se acepta');
select is((select contador_max from dispositivos.placa where id = tests.pl('a1')), 16777215, 'y queda como máximo');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('t4', 'a1', tests.d('dev_kiosco_a'), 22, 'a1_e1_c201'))) ->> 'estado',
  'retenido', 'tras agotar el contador, cualquier otra lectura es menor y se retiene');
-- Reprovisión: época nueva.
insert into tests.k values ('prov_a1_e2', tests.prov('admin_tenant-a', '\x04a10000000001')::text);
select is((select (v::jsonb ->> 'epoca')::int from tests.k where n = 'prov_a1_e2'), 2, 'reprovisionar la placa sube la época');
select is((select v::jsonb -> 'claves' from tests.k where n = 'prov_a1_e2'),
          (select jsonb_agg(encode(clave, 'hex') order by n) from vec_clave where tenant = 'a' and uid = '\x04a10000000001' and epoca = 2),
  'con claves nuevas, iguales a las del oráculo para la época 2');
select is((select v::jsonb ->> 'placa_id' from tests.k where n = 'prov_a1_e2'), tests.pl('a1')::text, 'la placa conserva su identidad');
select is((select v::jsonb -> 'claves_anteriores' from tests.k where n = 'prov_a1_e2'),
          (select jsonb_agg(encode(clave, 'hex') order by n) from vec_clave where tenant = 'a' and uid = '\x04a10000000001' and epoca = 1),
  'y la herramienta recibe las de la época 1 para autenticarse y cambiarlas');
select is((select v::jsonb -> 'claves_anteriores' ->> 0 from tests.k where n = 'prov_a2'), repeat('0', 32),
  'en una placa nueva, las anteriores son las de fábrica (cero)');
select is((tests.conf('admin_tenant-a', tests.pl('a1'), 'a1_e2_c1')) ->> 'estado', 'activa', 'y se confirma con un mensaje de la época 2');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('u1', 'a1', tests.d('dev_kiosco_a'), 23, 'a1_e1_c201'))) ->> 'motivo',
  'epoca_antigua', 'un mensaje de la época anterior, nunca presentado, se rechaza');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('u2', 'a1', tests.d('dev_kiosco_a'), 24, 'a1_e1_c10'))) ->> 'motivo',
  'epoca_antigua', 'cualquiera de la época anterior');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('u3', 'a1', tests.d('dev_kiosco_a'), 25, 'a1_e2_c2'))) ->> 'estado',
  'creado', 'la época nueva funciona con sus contadores desde el principio');
-- F-29: el UID antiguo nunca se reasigna.
select tests.actuar('admin_tenant', 'a');
select dispositivos.cambiar_estado_placa(tests.pl('a3'), 'retirada');
reset role;
set local role ops_borde;
select throws_ok(format($$select dispositivos.borde_provision_claves(%L, true, '\x04a10000000003')$$, tests.u('admin_tenant-a')), '42501',
  'Ese UID no se puede provisionar', 'L1-F-29: el UID de una placa revocada y retirada no se vuelve a provisionar');
reset role;
select is(tests.estado('ops_borde', format($$select dispositivos.borde_provision_claves(%L, true, '\x04a10000000003')$$, tests.u('admin_tenant-b'))), '42501',
  'ni en otro cliente');
select throws_ok(format($$update dispositivos.placa set estado = 'activa' where id = %L$$, tests.pl('a3')), '42501', null,
  'ni como propietario se reactiva una placa retirada');
-- Contadores: solo inserción.
select throws_ok($$update dispositivos.lectura_placa set contador = contador$$, '42501', null, 'los contadores vistos no se modifican');
select throws_ok($$delete from dispositivos.lectura_placa$$, '42501', null, 'ni se borran');
select throws_ok($$truncate dispositivos.lectura_placa$$, '42501', null, 'ni se vacían');
-- Sin clave de envoltura, la placa no se puede verificar y no se registra nada.
savepoint s_sin_kek;
select set_config('ops.kek_sdm', '', true);
select throws_ok(format($$select tests.bi('operario-a', %L, tests.evp('v1', 'a1', %L, 26, 'a1_e2_c3'))$$, tests.d('dev_kiosco_a'), tests.d('dev_kiosco_a')),
  '28000', null, 'sin la clave de envoltura en la sesión, un mensaje de placa no se verifica');
rollback to savepoint s_sin_kek;
-- Revisión de un retenido por contador menor.
select tests.actuar('admin_tenant', 'a');
select is((dispositivos.revisar_retenido((select id from dispositivos.evento_retenido where event_id = md5('ev13:p5')::uuid), 'admitir')) -> 'ingesta' ->> 'estado',
  'creado', 'el administrador admite tras revisar el evento retenido por contador menor');
select is((dispositivos.revisar_retenido((select id from dispositivos.evento_retenido where event_id = md5('ev13:p7')::uuid), 'descartar')) ->> 'estado',
  'descartado', 'o lo descarta, y el evento no entra en el libro');
select throws_ok(format($$select dispositivos.revisar_retenido(%L, 'admitir')$$, (select id from dispositivos.evento_retenido where event_id = md5('ev13:p7')::uuid)),
  '22023', null, 'una decisión no se revisa dos veces');
select tests.actuar('supervisor', 'a');
select throws_ok(format($$select dispositivos.revisar_retenido(%L, 'admitir')$$, (select id from dispositivos.evento_retenido where event_id = md5('ev13:t4')::uuid)),
  '42501', null, 'un supervisor no revisa retenidos');
select is((select count(*) from dispositivos.placa), 3::bigint, 'el supervisor ve las placas de su sede (a1, a3 y a4) y no la de A2');
select is((select count(*) from dispositivos.lectura_placa) > 0, true, 'y sus lecturas');
reset role;
select is((select count(*) from ledger.evento where event_id = md5('ev13:p7')::uuid), 0::bigint, 'el descartado no está en el libro');

-- Matriz de aislamiento, ahora con placas, lecturas y retenidos en los dos clientes.
select is(tests.cruce(r, t), '', format('sin cruce entre clientes tras las placas: %s de %s', r, t))
  from unnest(array['operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin']) r, unnest(array['a', 'b']) t;
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from dispositivos.placa), 1::bigint, 'el administrador de B ve solo su placa');
reset role;

-- Estado final: las cadenas de los dos clientes y sus auditorías verifican.
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'al terminar, la cadena del cliente A verifica');
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'ok', 'true', 'al terminar, la cadena del cliente B verifica');
select is((ledger.verificar_auditoria(tests.id('tenant-a'))) ->> 'ok', 'true', 'y su auditoría');
select is((ledger.verificar_auditoria(tests.id('tenant-b'))) ->> 'ok', 'true', 'y la de B');
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a') and metodo_declarado = 'nfc_sdm' and not firma_verificada),
  0::bigint, 'ningún fichaje con placa entró en el libro sin firma verificada');

-- ===========================================================================================
-- Correcciones de la revisión de seguridad de la 1.3 (D-071). Cada bloque falla con la migración
-- anterior a la corrección y pasa con la corregida.
-- ===========================================================================================
create function tests.ayer() returns jsonb language sql stable as $$
  select jsonb_build_object('t_wall', to_char((now() - interval '1 day') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) $$;

-- A1: un retenido es un estado propio. Pendiente contesta «retenido»; descartado deja de serlo.
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('t4', 'a1', tests.d('dev_kiosco_a'), 22, 'a1_e1_c201'))) ->> 'estado',
  'retenido', 'A1: el reintento de un retenido pendiente contesta retenido, sin consumir ritmo ni contador');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('p7', 'a1', tests.d('dev_kiosco_a'), 6, 'a1_e1_c3'))) ->> 'motivo',
  'retenido_descartado', 'A1: el reintento de un retenido que un administrador descartó contesta rechazado con motivo');
select is((tests.bi('operario-a', tests.d('dev_kiosco_a'), tests.evp('p5', 'a1', tests.d('dev_kiosco_a'), 4, 'a1_e1_c4'))) ->> 'estado',
  'duplicado', 'A1: y el de un retenido admitido contesta duplicado, porque ya está en el libro');

-- A2: el exceso de ritmo es pasajero y dice cuánto esperar.
savepoint s_ritmo2;
update dispositivos.dispositivo set ventana_inicio = clock_timestamp(), ventana_n = 60 where id = tests.d('dev_admin_a');
insert into tests.k values ('ritmo2', tests.bi('admin_tenant-a', tests.d('dev_admin_a'), tests.ev('r2_61', 'a2', tests.d('dev_admin_a'), 61))::text);
select is((select v::jsonb ->> 'estado' from tests.k where n = 'ritmo2'), 'reintentar',
  'A2: superar el ritmo no es un rechazo definitivo: el servidor pide reintentar');
select is((select v::jsonb ->> 'motivo' from tests.k where n = 'ritmo2'), 'ritmo_excedido', 'con el motivo ritmo_excedido');
select ok((select (v::jsonb ->> 'espera_s')::int between 1 and 60 from tests.k where n = 'ritmo2'),
  'y los segundos que faltan para que la ventana se abra');
select is(tests.n_alertas('a', 'ritmo_excedido'), 1::bigint, 'el exceso sigue quedando registrado');
update dispositivos.dispositivo set ventana_inicio = clock_timestamp() - interval '2 minutes' where id = tests.d('dev_admin_a');
select is((tests.bi('admin_tenant-a', tests.d('dev_admin_a'), tests.ev('r2_61', 'a2', tests.d('dev_admin_a'), 61))) ->> 'estado', 'creado',
  'A2: el mismo evento, reenviado tras la espera, entra en el libro');
rollback to savepoint s_ritmo2;

-- A3: los errores definitivos de la base vuelven como rechazo con motivo, no como excepción.
-- tests.bi_o_error devuelve el SQLSTATE en lugar de abortar, para que la regresión falle aquí.
create function tests.bi_o_error(p_user text, p_dev uuid, p_cont text) returns jsonb language plpgsql as $$
begin
  return tests.bi(p_user, p_dev, p_cont);
exception when others then
  reset role;
  return jsonb_build_object('estado', 'excepcion', 'motivo', sqlstate);
end $$;
select is((tests.bi_o_error('admin_tenant-a', tests.d('dev_admin_a'), tests.ev('x1', 'a1', tests.d('dev_admin_a'), 70,
            jsonb_build_object('worker_ref', md5('worker-inexistente')::uuid)))) ->> 'motivo',
  'trabajador_desconocido', 'A3: un worker_ref inexistente se rechaza con motivo, sin el 42501 que el borde convertía en 500');
select is((tests.bi_o_error('admin_tenant-a', tests.d('dev_admin_a'), tests.ev('x2', 'a1', tests.d('dev_admin_a'), 71,
            jsonb_build_object('zona_id', tests.id('zona-b1'))))) ->> 'motivo',
  'zona_no_valida', 'A3: una zona de otro cliente también');
select is((tests.bi_o_error('admin_tenant-a', tests.d('dev_admin_a'), tests.ev('x3', 'a1', tests.d('dev_admin_a'), 72,
            jsonb_build_object('zona_id', tests.id('zona-a2'))))) ->> 'motivo',
  'zona_no_valida', 'A3: y una zona de una sede que no es la del trabajador');
select is((tests.bi_o_error('admin_tenant-a', tests.d('dev_admin_a'), tests.ev('x4', 'a1', tests.d('dev_admin_a'), 73,
            jsonb_build_object('corrige_event_id', md5('evento-inexistente')::uuid)))) ->> 'motivo',
  'contenido_no_valido', 'A3: un 22023 del libro (corregir un evento inexistente) vuelve como rechazo definitivo');
select is(tests.n_alertas('a', 'evento_no_admitido'), 1::bigint, 'y queda registrado con su código');
select is((select count(*) from ledger.evento where event_id in (md5('ev13:x1')::uuid, md5('ev13:x2')::uuid, md5('ev13:x3')::uuid, md5('ev13:x4')::uuid)),
  0::bigint, 'ninguno de los cuatro entra en el libro');

-- M4: una placa de otra sede no vale para un trabajador de otra sede, aunque el evento no declare zona.
savepoint s_sede;
select is((tests.bi('admin_tenant-a', tests.d('dev_admin_a'), tests.evp('y1', 'a2', tests.d('dev_admin_a'), 80, 'a1_e2_c3'))) ->> 'motivo',
  'sede_distinta_de_la_placa', 'M4: un nfc_sdm sin zona con la placa de otra sede se rechaza');
select is((select count(*) from dispositivos.lectura_placa where placa_id = tests.pl('a1') and epoca = 2 and contador = 3), 0::bigint,
  'y la lectura de la placa no se consume');
select is(tests.n_alertas('a', 'placa_de_otra_sede'), 1::bigint, 'y alerta');
select is((tests.bi('admin_tenant-a', tests.d('dev_admin_a'), tests.evp('y2', 'a1', tests.d('dev_admin_a'), 81, 'a1_e2_c3'))) ->> 'estado',
  'creado', 'la misma lectura vale para un trabajador de la sede de la placa');
rollback to savepoint s_sede;

-- M2: tope de retenidos pendientes por dispositivo.
savepoint s_tope;
insert into dispositivos.evento_retenido (tenant_id, dispositivo_id, event_id, contenido, firma, actor, motivo)
  select tests.id('tenant-a'), tests.d('dev_op_a'), md5('tope:' || i)::uuid, '{}', sha256('\x01'::bytea) || sha256('\x02'::bytea), null, 'previo_a_revocacion'
    from generate_series(1, 49 - (select count(*)::int from dispositivos.evento_retenido
                                    where dispositivo_id = tests.d('dev_op_a') and estado = 'pendiente')) i;
select is((tests.bi('operario-a', tests.d('dev_op_a'), tests.ev('z1', 'a1', tests.d('dev_op_a'), 90, tests.ayer()))) ->> 'estado',
  'retenido', 'M2: por debajo del tope, un evento previo a la revocación se retiene');
select is((tests.bi('operario-a', tests.d('dev_op_a'), tests.evp('z2', 'a1', tests.d('dev_op_a'), 91, 'a1_e2_c3', tests.ayer()))) ->> 'motivo',
  'demasiados_retenidos', 'M2: con 50 retenidos pendientes, el siguiente se rechaza sin retenerlo');
select is((select count(*) from dispositivos.evento_retenido where dispositivo_id = tests.d('dev_op_a') and estado = 'pendiente'), 50::bigint,
  'los retenidos pendientes no pasan del tope');
select is((select count(*) from dispositivos.lectura_placa where placa_id = tests.pl('a1') and epoca = 2 and contador = 3), 0::bigint,
  'el rechazado no consume la lectura de la placa');
select is(tests.n_alertas('a', 'retenidos_tope_excedido'), 1::bigint, 'y alerta');
rollback to savepoint s_tope;

-- M1: valores aleatorios de un solo uso en /estado y /borrado.
create function tests.estado_n(p uuid, p_nonce text, p_borrar boolean default false) returns jsonb language plpgsql as $$
declare r jsonb; v_h bytea;
begin
  reset role; select huella into v_h from dispositivos.dispositivo where id = p;
  set local role ops_borde;
  if p_borrar then r := dispositivos.borde_confirmar_borrado(p, v_h, p_nonce);
  else r := dispositivos.borde_estado(p, v_h, p_nonce); end if;
  reset role; return r;
end $$;
select is((tests.estado_n(tests.d('dev_kiosco_a'), 'nonce-fijo-0123456789')) ->> 'estado', 'activo',
  'M1: una consulta de estado con un valor aleatorio nuevo se atiende');
select is((tests.estado_n(tests.d('dev_kiosco_a'), 'nonce-fijo-0123456789')) ->> 'motivo', 'nonce_repetido',
  'M1: la misma consulta repetida se rechaza');
select is(tests.n_alertas('a', 'nonce_repetido'), 1::bigint, 'y la repetición queda registrada');
select is((tests.estado_n(tests.d('dev_kiosco_a'), 'corto')) ->> 'motivo', 'nonce_no_valido', 'un valor mal formado no se admite');
select is((tests.estado_n(tests.d('dev_op_a'), 'nonce-borrado-0123456789', true)) ->> 'estado', 'confirmado',
  'M1: la confirmación de borrado con un valor nuevo se atiende');
select is((tests.estado_n(tests.d('dev_op_a'), 'nonce-borrado-0123456789', true)) ->> 'motivo', 'nonce_repetido',
  'M1: y una confirmación grabada no se puede repetir');
update dispositivos.nonce_usado set usado_en = clock_timestamp() - interval '16 minutes' where dispositivo_id = tests.d('dev_kiosco_a');
select is((tests.estado_n(tests.d('dev_kiosco_a'), 'nonce-otro-0123456789')) ->> 'estado', 'activo', 'otra consulta con otro valor se atiende');
select is((select count(*) from dispositivos.nonce_usado where dispositivo_id = tests.d('dev_kiosco_a')), 1::bigint,
  'y los valores con más de quince minutos, fuera del margen de cinco que admite el borde, se purgan');

select * from finish();
rollback;
