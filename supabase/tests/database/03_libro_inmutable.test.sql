-- Subetapa 1.2: libro inmutable. Cubre L1-S-19 a S-22, L1-S-36 (parcial), L1-O-04 y el aislamiento
-- entre clientes del esquema ledger. Todo con datos sintéticos y dentro de una transacción.
begin;
select no_plan();
\ir fixtures/nucleo.sql
\ir fixtures/vectores_ledger.sql

-- Ayudas -----------------------------------------------------------------------------------
create table tests.w as
  select 'a1'::text as n, worker_ref, tenant_id from core.trabajador where id = tests.id('tr-a1')
  union all select 'a2', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-a2')
  union all select 'a3', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-a3')
  union all select 'b1', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-b1');
grant select on tests.w to authenticated;

-- Contenido del evento n de un dispositivo, encadenado con los anteriores del mismo dispositivo.
create function tests.contenido(p_dev uuid, p_n int, p_worker text, p_extra jsonb default '{}')
returns text language plpgsql stable as $$
declare
  v_prev text := repeat('0', 64);
  v_c text;
  i int;
begin
  for i in 1 .. p_n loop
    v_c := (jsonb_build_object(
      'event_id', md5('ev:' || p_dev || ':' || i)::uuid, 'origen', 'aparato', 'device_id', p_dev, 'device_seq', i,
      'device_prev_hash', v_prev, 'worker_ref', (select worker_ref from tests.w where n = p_worker),
      'event_type', 'entrada', 'schema_version', 1,
      't_wall', '2026-11-27T08:00:00+01:00', 't_mono', i * 1000,
      'boot_id', md5('boot')::uuid, 'declared_time_quality', 'anclada', 'declared_metodo', 'nfc_sdm', 'declared_g_level', 3) || case when i = p_n then p_extra else '{}' end)::text;
    if i < p_n then v_prev := encode(sha256(convert_to(v_c, 'UTF8')), 'hex'); end if;
  end loop;
  return v_c;
end $$;
grant execute on function tests.contenido(uuid, int, text, jsonb) to authenticated;

-- Contenido con el evento anterior ya corrompido a mano (enlace roto), para una cadena rota.
create function tests.ing(p_c text) returns jsonb language sql as $$ select ledger.ingerir_evento(p_c) $$;
grant execute on function tests.ing(text) to authenticated;

-- Intenta una sentencia con un rol y devuelve el SQLSTATE o 'ok'.
create function tests.intentar(p_rol text, p_sql text) returns text language plpgsql as $$
declare v_r text;
begin
  if p_rol in ('operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin') then
    perform tests.actuar(p_rol, 'a');
  else
    reset role;
    execute 'set local role ' || quote_ident(p_rol);
  end if;
  begin
    execute p_sql;
    v_r := 'ok';
  exception when others then
    v_r := sqlstate;
  end;
  reset role;
  return v_r;
end $$;

create function tests.intentar_sql(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;

-- Evento de servidor, sin aparato.
create function tests.contenido_servidor(p_n int, p_worker text, p_extra jsonb default '{}')
returns text language sql stable as $$
  select (jsonb_build_object('event_id', md5('srv:' || p_n)::uuid, 'origen', 'servidor',
    'worker_ref', (select worker_ref from tests.w where n = p_worker), 'event_type', 'correccion',
    'schema_version', 1, 't_wall', '2026-11-27T09:00:00Z', 'declared_time_quality', 'anclada',
    'declared_metodo', 'servidor', 'declared_g_level', 0) || p_extra)::text $$;

-- 1. Catálogo -------------------------------------------------------------------------------
select is(
  (select coalesce(string_agg(c.relname, ', '), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'ledger' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  '', 'toda tabla de ledger, particiones incluidas, tiene RLS activada');
select is((select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid
            join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'ledger'),
  0::bigint, 'ledger no tiene políticas: ningún rol de la API llega a sus tablas');
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace,
          unnest(array['anon', 'authenticated', 'service_role']) r,
          unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p
    where n.nspname = 'ledger' and c.relkind in ('r', 'p') and has_table_privilege(r, c.oid, p)),
  0::bigint, 'ningún rol de la API tiene permisos sobre las tablas de ledger');
select is(
  (select string_agg(p.proname, ', ' order by p.proname)
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and has_function_privilege('authenticated', p.oid, 'execute')
      and p.proname in ('ingerir_evento', 'leer_eventos', 'verificar_mi_cadena')),
  'ingerir_evento, leer_eventos, verificar_mi_cadena', 'la API ejecuta las tres funciones previstas');
select is(
  (select coalesce(string_agg(p.proname, ', '), '')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and has_function_privilege('authenticated', p.oid, 'execute')
      and p.proname not in ('ingerir_evento', 'leer_eventos', 'verificar_mi_cadena')
      and p.prokind = 'f' and (p.prosecdef or p.proname in ('ingerir', 'sellar_lote', 'verificar_cadena'))),
  '', 'las funciones internas del libro no son ejecutables por la API');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and has_function_privilege('anon', p.oid, 'execute') and p.prosecdef),
  0::bigint, 'anon no ejecuta ninguna función SECURITY DEFINER de ledger');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and has_function_privilege('service_role', p.oid, 'execute')),
  0::bigint, 'service_role tampoco ejecuta ninguna función de ledger');
select is(
  (select coalesce(string_agg(p.proname, ', '), '')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')),
  '', 'toda función SECURITY DEFINER de ledger fija su search_path');
select is(
  (select coalesce(string_agg(p.proname, ', '), '')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ledger' and p.prosrc ilike '%auth.jwt%'),
  '', 'ninguna función de ledger lee el JWT directamente');
select is(
  (select coalesce(string_agg(c.relname, ', '), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'ledger' and c.relkind in ('r', 'p')
      and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped)),
  '', 'toda tabla de ledger lleva tenant_id');
select cmp_ok((select count(*) from pg_inherits i join pg_class c on c.oid = i.inhparent
                where c.relname = 'evento' and c.relnamespace = 'ledger'::regnamespace), '>=', 37::bigint,
  'ledger.evento está particionada por mes con al menos 37 particiones');
select is(
  (select count(*) from pg_inherits i join pg_class c on c.oid = i.inhrelid
    where i.inhparent = 'ledger.evento'::regclass
      and not exists (select 1 from pg_trigger t where t.tgrelid = c.oid and t.tgname = 'solo_insercion_vaciado')),
  0::bigint, 'cada partición rechaza TRUNCATE por disparador propio');
select is(ledger.asegurar_particion('2031-05-15T00:00:00Z'), 'evento_203105', 'la partición que falta se crea');
select is(ledger.asegurar_particion('2031-05-20T00:00:00Z'), 'evento_203105', 'y repetir la llamada no falla');
select is((select count(*) from pg_trigger t where t.tgrelid = 'ledger.evento_203105'::regclass
            and t.tgname in ('solo_insercion_vaciado', 'solo_insercion_fila')), 2::bigint,
  'la partición nueva también queda protegida');

-- 2. Vectores compartidos con la implementación de referencia en Node --------------------------
select is(encode(ledger.genesis((select tenant from vec_base)), 'hex'), (select genesis from vec_base),
  'la génesis coincide con el vector de Node');
select is(
  (select count(*) from vec_evento v, vec_base b
    where encode(ledger.hash_evento(b.tenant, v.seq, decode(v.prev, 'hex'), v.recibido, v.actor, v.trab, v.cad,
                                    v.firma, v.firma_alg, v.verif, v.contenido), 'hex') <> v.hash),
  0::bigint, 'el hash del evento coincide con los vectores de Node (autor, firma, estados, tildes y microsegundos)');
select is((select count(*) from vec_evento v where encode(ledger.hash_dispositivo(v.contenido), 'hex') <> v.hash_dispositivo),
  0::bigint, 'el hash de dispositivo coincide con los vectores de Node');
select is(
  (select count(*) from vec_merkle m
    where encode(ledger.raiz_merkle(array(select sha256(convert_to('hoja-' || i, 'UTF8')) from generate_series(0, m.n - 1) i order by i)), 'hex') <> m.raiz),
  0::bigint, 'las raíces de Merkle de 1 a 9 hojas coinciden con los vectores de Node');

-- 3. Ingestión por la API --------------------------------------------------------------------
select tests.actuar('operario', 'a');
select is((tests.ing(tests.contenido(tests.id('d1'), 1, 'a1'))) ->> 'seq', '1', 'primer evento: secuencia 1');
select is((tests.ing(tests.contenido(tests.id('d1'), 2, 'a1'))) ->> 'estado', 'creado', 'segundo evento creado');
select is((tests.ing(tests.contenido(tests.id('d1'), 3, 'a1'))) ->> 'cadena_dispositivo', 'continua', 'cadena de dispositivo continua');
select is((tests.ing(tests.contenido(tests.id('d1'), 2, 'a1'))) ->> 'estado', 'duplicado', 'L1-O-04: el mismo evento enviado dos veces devuelve duplicado');
select is((tests.ing(tests.contenido(tests.id('d1'), 2, 'a1'))) ->> 'seq', '2', 'y con la misma secuencia');
select is((tests.ing(tests.contenido(tests.id('d1'), 2, 'a1', '{"declared_g_level":4}'))) ->> 'motivo', 'evento_repetido_distinto',
  'mismo event_id con otro contenido se rechaza');
select is(
  (tests.ing(jsonb_set(tests.contenido(tests.id('d1'), 2, 'a1')::jsonb, '{event_id}', to_jsonb(md5('otro')::uuid::text))::text)) ->> 'cadena_dispositivo',
  'bifurcada', 'otro evento en una posición ya ocupada del dispositivo se guarda marcado como bifurcado, sin descartar ninguno');
reset role;
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a')), 4::bigint, 'el libro tiene cuatro eventos: los tres del dispositivo y el bifurcado');
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a') and device_id = tests.id('d1') and device_seq = 2), 2::bigint, 'los dos eventos que ocupan la misma posición del dispositivo se conservan');
select is((select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
            where a ->> 'device_id' = tests.id('d1')::text and a ->> 'tipo' = 'bifurcacion'), 1::bigint, 'el verificador informa de la bifurcación');
select is((select estado_cadena_dispositivo from ledger.evento where tenant_id = tests.id('tenant-a') and device_id = tests.id('d1') and device_seq = 2 order by seq limit 1),
          'continua', 'y el primero que llegó conserva su estado');
select is((select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-a') and tipo in
           ('evento_repetido_distinto', 'bifurcacion_cadena_dispositivo')), 2::bigint, 'el repetido con otro contenido y la bifurcación quedan en el registro de seguridad');
select is((select prev_hash from ledger.evento where tenant_id = tests.id('tenant-a') and seq = 2),
          (select hash from ledger.evento where tenant_id = tests.id('tenant-a') and seq = 1), 'el evento 2 enlaza con el hash del 1');
select is((select prev_hash from ledger.evento where tenant_id = tests.id('tenant-a') and seq = 1),
          ledger.genesis(tests.id('tenant-a')), 'el evento 1 enlaza con la génesis del tenant');
select is((select (ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok'), 'true', 'el verificador acepta la cadena');

-- Validaciones: se rechazan sin intentar corregir.
select tests.actuar('operario', 'a');
select throws_ok($$select tests.ing('no es json')$$, '22023', null, 'contenido que no es JSON');
select throws_ok($$select tests.ing('[1,2]')$$, '22023', null, 'contenido que no es un objeto');
select throws_ok(format($$select tests.ing(%L)$$, (tests.contenido(tests.id('d9'), 1, 'a1')::jsonb - 'boot_id')::text), '22023', null, 'falta un campo obligatorio');
select throws_ok(format($$select tests.ing(%L)$$, jsonb_set(tests.contenido(tests.id('d9'), 1, 'a1')::jsonb, '{device_seq}', '1.5')::text), '22023', null, 'device_seq decimal');
select throws_ok(format($$select tests.ing(%L)$$, jsonb_set(tests.contenido(tests.id('d9'), 1, 'a1')::jsonb, '{t_wall}', '"2026-11-27T08:00:00"')::text), '22023', null, 't_wall sin zona horaria');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'a1', jsonb_build_object('anchor_proof', repeat('x', 9000)))), '22023', null, 'contenido de más de 8192 bytes');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'b1')), '42501', null, 'trabajador de otro cliente');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'a1', jsonb_build_object('zona_id', tests.id('zona-b1')))), '42501', null, 'zona de otro cliente');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'a1', jsonb_build_object('corrige_event_id', md5('nadie')::uuid))), '22023', null, 'corrección de un evento que no existe');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'a3')), '42501', null, 'un operario no registra eventos de otro trabajador');
select lives_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 1, 'a1', jsonb_build_object('zona_id', tests.id('zona-a1')))), 'zona propia aceptada');
select lives_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 2, 'a1', jsonb_build_object('corrige_event_id', md5('ev:' || tests.id('d9') || ':1')::uuid))), 'corrección de un evento propio aceptada');
-- Un tenant_id forjado dentro del contenido no tiene efecto: manda el claim.
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d9'), 3, 'a1', jsonb_build_object('tenant_id', tests.id('tenant-b')))), '22023', null, 'un tenant_id dentro del contenido no es una clave permitida');
reset role;
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-b')), 0::bigint, 'nada cayó en la cadena del otro cliente');

select tests.actuar('supervisor', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d8'), 1, 'a2')), '42501', null, 'el supervisor no registra fuera de sus sedes');
select lives_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d8'), 1, 'a3')), 'el supervisor registra dentro de sus sedes');
select tests.actuar('dispatcher', 'a');
select lives_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d7'), 1, 'a2')), 'el dispatcher registra en todo su cliente');

select tests.sin_sesion();
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d6'), 1, 'a1')), '42501', null, 'sin claim no se registra nada');
select tests.actuar('operario', 'a', 'aal2', 1000);
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d6'), 1, 'a1')), '42501', null, 'con claim caducado no se registra nada');
select tests.actuar('superadmin', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d6'), 1, 'a1')), '42501', null, 'el superadministrador no escribe en el libro de un cliente');
reset role;

-- 4. Cadena de dispositivo con llegada desordenada ---------------------------------------------
select tests.actuar('dispatcher', 'a');
select is((tests.ing(tests.contenido(tests.id('d2'), 2, 'a1'))) ->> 'cadena_dispositivo', 'predecesor_ausente', 'evento 2 antes que el 1: se marca');
select is((tests.ing(tests.contenido(tests.id('d2'), 1, 'a1'))) ->> 'cadena_dispositivo', 'continua', 'el 1 llega después y encaja con el sucesor');
select is((tests.ing(tests.contenido(tests.id('d2'), 3, 'a1'))) ->> 'cadena_dispositivo', 'continua', 'el 3 encaja');
select is((tests.ing(tests.contenido(tests.id('d3'), 1, 'a1'))) ->> 'cadena_dispositivo', 'continua', 'dispositivo 3, evento 1');
select is((tests.ing(tests.contenido(tests.id('d3'), 3, 'a1'))) ->> 'cadena_dispositivo', 'predecesor_ausente', 'dispositivo 3, evento 3 sin el 2');
-- Enlace roto: el evento 2 declara un hash anterior que no es el del evento 1.
select is((tests.ing(jsonb_set(tests.contenido(tests.id('d4'), 2, 'a1')::jsonb, '{device_prev_hash}', to_jsonb(repeat('a', 64)))::text)) ->> 'cadena_dispositivo', 'predecesor_ausente', 'enlace roto sin predecesor se marca como ausente');
select tests.ing(tests.contenido(tests.id('d4'), 1, 'a1'));
reset role;
select is((select estado_cadena_dispositivo from ledger.evento where tenant_id = tests.id('tenant-a') and device_id = tests.id('d4') and device_seq = 2),
          'predecesor_ausente', 'el estado de ingestión no se reescribe: queda el que había al llegar');
select is(
  (select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
    where a ->> 'device_id' = tests.id('d4')::text and a ->> 'tipo' = 'enlace_roto'),
  1::bigint, 'el verificador detecta el enlace roto con los datos completos');
select is(
  (select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
    where a ->> 'device_id' = tests.id('d3')::text and a ->> 'tipo' = 'hueco'),
  1::bigint, 'el verificador señala el hueco del dispositivo 3');
select is(
  (select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
    where a ->> 'device_id' = tests.id('d2')::text),
  0::bigint, 'el dispositivo con llegada desordenada pero completa no genera alertas');

-- 5. Solo inserción (L1-S-19 y S-20) ----------------------------------------------------------
select is(
  (select count(*) from unnest(array['evento', 'evento_clave', 'lote', 'sello', 'cabecera_externa', 'auditoria_admin']) t,
          unnest(array['anon', 'authenticated', 'service_role', 'operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin']) r,
          unnest(array['update ledger.%I set tenant_id = tenant_id', 'delete from ledger.%I', 'truncate ledger.%I',
                       'insert into ledger.%I select * from ledger.%I limit 0']) s
    where tests.intentar(r, case when s like '%select *%' then format(s, t, t) else format(s, t) end) <> '42501'),
  0::bigint, 'ningún rol, incluidos servicio y los cinco de la aplicación, modifica, borra, vacía ni inserta en las tablas del libro');
-- La partición es la del mes en curso (la prueba fijaba noviembre de 2026 y fallaba al cambiar de mes).
select throws_ok($$update ledger.evento set worker_ref = worker_ref$$, '42501',
  format('La tabla evento_%s es de solo inserción', to_char(now() at time zone 'UTC', 'YYYYMM')), 'el propietario tampoco: lo rechaza el disparador (update)');
select throws_ok($$delete from ledger.evento$$, '42501',
  format('La tabla evento_%s es de solo inserción', to_char(now() at time zone 'UTC', 'YYYYMM')), 'el propietario tampoco: lo rechaza el disparador (delete)');
select throws_ok($$truncate ledger.evento$$, '42501', 'La tabla evento es de solo inserción', 'el propietario tampoco: lo rechaza el disparador (truncate)');
select throws_ok($$truncate ledger.evento_202611$$, '42501', 'La tabla evento_202611 es de solo inserción', 'ni vaciando una partición directamente');
select throws_ok($$update ledger.auditoria_admin set actor = null$$, '42501', 'La tabla auditoria_admin es de solo inserción', 'la auditoría de administración es de solo inserción');

-- 6. Manipulación como propietario y detección (L1-S-21) ---------------------------------------
select ledger.publicar_cabecera(tests.id('tenant-a'), 'prueba') as cab \gset
select is((select (ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok'), 'true', 'antes de manipular, la cadena verifica con su cabecera publicada');

savepoint s1;
set local session_replication_role = replica;
update ledger.evento set contenido = contenido || ' ' where tenant_id = tests.id('tenant-a') and seq = 2;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'primera_discrepancia' ->> 'seq', '2', 'alterar el contenido de un evento se detecta en ese evento');
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'false', 'y la cadena deja de verificar');
rollback to savepoint s1;

savepoint s2;
set local session_replication_role = replica;
update ledger.evento set contenido = contenido || ' ',
  hash = ledger.hash_evento(tenant_id, seq, prev_hash, t_received, registrado_por, trabajador_estado,
                            estado_cadena_dispositivo, firma, firma_alg, firma_verificada, contenido || ' ')
 where tenant_id = tests.id('tenant-a') and seq = 2;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'primera_discrepancia' ->> 'seq', '2', 'recalcular el hash del evento alterado no basta: falla hash de dispositivo y enlace');
select ok(exists (select 1 from jsonb_array_elements((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'detalle') d
                   where d ->> 'seq' = '3' and d ->> 'motivo' = 'enlace_con_el_anterior_roto'), 'el evento siguiente delata el enlace roto');
rollback to savepoint s2;

savepoint s3;
set local session_replication_role = replica;
delete from ledger.evento where tenant_id = tests.id('tenant-a') and seq = 2;
set local session_replication_role = origin;
select ok((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'detalle' @> '[{"motivo": "hueco_o_repeticion_de_secuencia"}]'::jsonb, 'borrar un evento intermedio deja un hueco de secuencia');
rollback to savepoint s3;

savepoint s4;
set local session_replication_role = replica;
update ledger.evento set worker_ref = md5('otro')::uuid where tenant_id = tests.id('tenant-a') and seq = 1;
set local session_replication_role = origin;
select ok((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'detalle' @> '[{"seq": 1, "motivo": "columnas_distintas_del_contenido"}]'::jsonb, 'cambiar una columna sin tocar el contenido también se detecta');
rollback to savepoint s4;

-- Reescribir toda la cola con hashes consistentes solo lo detecta una cabecera publicada fuera.
savepoint s5;
set local session_replication_role = replica;
create temp table nuevo as
  with recursive r(seq, prev, hash) as (
    select e.seq, ledger.genesis(e.tenant_id),
           ledger.hash_evento(e.tenant_id, e.seq, ledger.genesis(e.tenant_id), e.t_received, e.registrado_por, e.trabajador_estado,
                              e.estado_cadena_dispositivo, e.firma, e.firma_alg, e.firma_verificada, e.contenido || ' ')
      from ledger.evento e where e.tenant_id = tests.id('tenant-a') and e.seq = 1
    union all
    select e.seq, r.hash, ledger.hash_evento(e.tenant_id, e.seq, r.hash, e.t_received, e.registrado_por, e.trabajador_estado,
                                             e.estado_cadena_dispositivo, e.firma, e.firma_alg, e.firma_verificada, e.contenido || ' ')
      from r join ledger.evento e on e.tenant_id = tests.id('tenant-a') and e.seq = r.seq + 1)
  select * from r;
update ledger.evento e set contenido = e.contenido || ' ', prev_hash = n.prev, hash = n.hash,
       hash_dispositivo = ledger.hash_dispositivo(e.contenido || ' ')
  from nuevo n where e.tenant_id = tests.id('tenant-a') and e.seq = n.seq;
update ledger.evento_clave k set hash_dispositivo = e.hash_dispositivo
  from ledger.evento e where e.tenant_id = k.tenant_id and e.event_id = k.event_id and k.tenant_id = tests.id('tenant-a');
delete from ledger.cabecera_externa where tenant_id = tests.id('tenant-a');
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'una cadena reescrita entera y coherente pasa la verificación interna (límite conocido)');
select is((ledger.verificar_cadena(tests.id('tenant-a'), jsonb_build_array(:'cab'::jsonb - 'tenant_id'))) ->> 'ok', 'false', 'pero la cabecera guardada fuera de la base la delata');
rollback to savepoint s5;

-- Truncar la cola.
savepoint s6;
set local session_replication_role = replica;
delete from ledger.evento where tenant_id = tests.id('tenant-a') and seq = (select max(seq) from ledger.evento where tenant_id = tests.id('tenant-a'));
set local session_replication_role = origin;
select ok((ledger.verificar_cadena(tests.id('tenant-a'), jsonb_build_array(:'cab'::jsonb - 'tenant_id'))) -> 'detalle'
          @> '[{"motivo": "cola_truncada_o_evento_ausente_frente_a_cabecera"}]'::jsonb, 'truncar la cola se detecta con una cabecera externa posterior');
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'false', 'y con la cabecera del propio libro también, si no la borraron');
rollback to savepoint s6;

-- 7. Lotes de Merkle ----------------------------------------------------------------------------
select is((ledger.sellar_lote(tests.id('tenant-a'), 4)) ->> 'seq_hasta', '4', 'el primer lote cubre los cuatro primeros eventos');
select is((select encode(raiz, 'hex') from ledger.lote where tenant_id = tests.id('tenant-a') and seq_desde = 1),
  encode(ledger.raiz_merkle(array(select hash from ledger.evento where tenant_id = tests.id('tenant-a') and seq <= 4 order by seq)), 'hex'),
  'su raíz es la de Merkle de esos hashes');
select is((ledger.sellar_lote(tests.id('tenant-a'), 4)) ->> 'seq_desde', '5', 'el segundo lote empieza donde terminó el primero');
select is((select encode(raiz_anterior, 'hex') from ledger.lote where tenant_id = tests.id('tenant-a') and seq_desde = 5),
  (select encode(raiz, 'hex') from ledger.lote where tenant_id = tests.id('tenant-a') and seq_desde = 1), 'los lotes se encadenan');
select ok((ledger.sellar_lote(tests.id('tenant-a'), 1000)) is not null, 'el resto se sella');
select is(ledger.sellar_lote(tests.id('tenant-a')), null::jsonb, 'sin eventos nuevos no se crea lote');
select is((select (ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok'), 'true', 'la cadena con lotes verifica');
-- L1-S-36 (parcial): un lote sin sello de ninguna autoridad no bloquea el fichaje.
select tests.actuar('dispatcher', 'a');
select lives_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('d5'), 1, 'a1')), 'con lotes pendientes de sello, el fichaje sigue funcionando');
reset role;
savepoint s7;
set local session_replication_role = replica;
update ledger.lote set raiz = sha256('x') where tenant_id = tests.id('tenant-a') and seq_desde = 1;
set local session_replication_role = origin;
select ok((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'detalle' @> '[{"motivo": "lote_no_coincide"}]'::jsonb, 'alterar la raíz de un lote se detecta');
rollback to savepoint s7;
-- La raíz del último lote no tiene un siguiente que la delate: solo la comprobación de Merkle.
savepoint s7b;
set local session_replication_role = replica;
update ledger.lote set raiz = sha256('x')
 where tenant_id = tests.id('tenant-a') and seq_hasta = (select max(seq_hasta) from ledger.lote where tenant_id = tests.id('tenant-a'));
set local session_replication_role = origin;
select ok((ledger.verificar_cadena(tests.id('tenant-a'))) -> 'detalle' @> '[{"motivo": "lote_no_coincide"}]'::jsonb, 'alterar la raíz del último lote se detecta por el árbol de Merkle');
rollback to savepoint s7b;

-- 8. Aislamiento entre clientes ----------------------------------------------------------------
select tests.actuar('operario', 'b');
select is((tests.ing(tests.contenido(tests.id('e1'), 1, 'b1'))) ->> 'seq', '1', 'el cliente B tiene su propia secuencia desde 1');
reset role;
select isnt((select prev_hash from ledger.evento where tenant_id = tests.id('tenant-b') and seq = 1),
            (select prev_hash from ledger.evento where tenant_id = tests.id('tenant-a') and seq = 1), 'cada cliente arranca de su propia génesis');
select tests.actuar('dispatcher', 'a');
select is((select count(*) from ledger.leer_eventos(1, 1000) where worker_ref = (select worker_ref from tests.w where n = 'b1')), 0::bigint, 'A no lee eventos de B');
select cmp_ok((select count(*) from ledger.leer_eventos(1, 1000)), '>', 5::bigint, 'el dispatcher de A lee los eventos de su cliente');
select tests.actuar('dispatcher', 'b');
select is((select count(*) from ledger.leer_eventos(1, 1000)), 1::bigint, 'el dispatcher de B solo ve el suyo');
select tests.actuar('operario', 'a');
select is((select count(distinct worker_ref) from ledger.leer_eventos(1, 1000)), 1::bigint, 'el operario solo lee eventos de su propio trabajador');
select tests.actuar('supervisor', 'a');
select is((select count(*) from ledger.leer_eventos(1, 1000) where worker_ref = (select worker_ref from tests.w where n = 'a2')), 0::bigint, 'el supervisor no lee eventos de sedes ajenas');
select tests.actuar('superadmin', 'a');
select throws_ok($$select * from ledger.leer_eventos(1, 10)$$, '42501', null, 'el superadministrador no lee eventos de ningún cliente');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select ledger.verificar_mi_cadena()$$, '42501', null, 'verificar la cadena exige segundo factor');
select tests.actuar('supervisor', 'a');
select throws_ok($$select ledger.verificar_mi_cadena()$$, '42501', null, 'y rol de administrador');
select tests.actuar('admin_tenant', 'b');
select is((select ledger.verificar_mi_cadena() ->> 'n_eventos'), '1', 'el administrador de B verifica solo la cadena de B');
select tests.actuar('admin_tenant', 'a');
select is((select (ledger.verificar_mi_cadena() ->> 'ok')), 'true', 'el administrador de A verifica la suya');
reset role;

-- 9. Registro inmutable de administración --------------------------------------------------------
select cmp_ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a')), '>=', 5::bigint,
  'las altas de roles y módulos de la simulación quedaron en la auditoría de A');
select is((select ledger.verificar_auditoria(tests.id('tenant-a')) ->> 'ok'), 'true', 'la cadena de auditoría verifica');
select tests.actuar('admin_tenant', 'a');
update core.rol_usuario set sedes = array[tests.id('sede-a1'), tests.id('sede-a2')] where user_id = tests.id('user-supervisor-a');
reset role;
select is((select actor from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') order by seq desc limit 1),
          ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-admin_tenant-a'), false), 'el cambio de rol registra al administrador que lo hizo, con su seudónimo');
select ok((select antes is not null and despues is not null and accion = 'update' from ledger.auditoria_admin
            where tenant_id = tests.id('tenant-a') order by seq desc limit 1), 'con el antes y el después');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-b') and despues like '%' || tests.id('user-supervisor-a')::text || '%'),
  0::bigint, 'ningún registro de A aparece en la cadena de B');
savepoint s8;
set local session_replication_role = replica;
update ledger.auditoria_admin set accion = 'x' where tenant_id = tests.id('tenant-a') and seq = 2;
set local session_replication_role = origin;
select is((ledger.verificar_auditoria(tests.id('tenant-a'))) -> 'primera_discrepancia' ->> 'seq', '2', 'alterar la auditoría se detecta');
rollback to savepoint s8;

-- 10. Propiedad: cinco dispositivos entregan en orden aleatorio ---------------------------------
select setseed(0.42);
create temp table lluvia as
  select d, n, tests.contenido(tests.id('p' || d), n, 'a1') as c
    from generate_series(1, 5) d, generate_series(1, 30) n
   where not (d = 3 and n = 10);
select count(ledger.ingerir(tests.id('tenant-a'), c, null, null, false)) from (select c from lluvia order by random()) q;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'tras 145 eventos en orden aleatorio la cadena recalculada desde cero verifica');
select is(
  (select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
    where a ->> 'device_id' = tests.id('p3')::text and a ->> 'tipo' = 'hueco'), 1::bigint, 'el único hueco real se marca y ninguno más');
select is(
  (select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
    where a ->> 'device_id' in (select tests.id('p' || d)::text from generate_series(1, 5) d where d <> 3)), 0::bigint,
  'los dispositivos completos no generan alertas aunque llegaran desordenados');
select cmp_ok((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a') and estado_cadena_dispositivo = 'predecesor_ausente'),
  '>', 10::bigint, 'el orden aleatorio produjo llegadas con predecesor ausente, como ocurre sin red');
select is((select count(distinct seq) = count(*) and min(seq) = 1 and max(seq) = count(*) from ledger.evento where tenant_id = tests.id('tenant-a')),
  true, 'la secuencia del cliente no tiene huecos ni repetidos');

-- 11. Contrato cerrado y reglas de ingestión añadidas tras la revisión -------------------------------
reset role;
insert into core.trabajador (id, tenant_id, estado, caduca_en, sede_id) values
  (tests.id('tr-baja'), tests.id('tenant-a'), 'baja', null, tests.id('sede-a1')),
  (tests.id('tr-temp'), tests.id('tenant-a'), 'temporal', now() - interval '2 days', tests.id('sede-a1')),
  (tests.id('tr-nosede'), tests.id('tenant-a'), 'activo', null, null);
insert into tests.w select 'baja', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-baja');
insert into tests.w select 'temp', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-temp');
insert into tests.w select 'nosede', worker_ref, tenant_id from core.trabajador where id = tests.id('tr-nosede');

select tests.actuar('operario', 'a');
select throws_ok(format($$select tests.ing(%L)$$, upper(tests.contenido(tests.id('c1'), 1, 'a1'))), '22023', null, 'los identificadores en mayúsculas se rechazan');
select throws_ok(format($$select tests.ing(%L)$$, (tests.contenido(tests.id('c1'), 1, 'a1')::jsonb - 'declared_metodo')::text), '22023', null, 'el método de captura es obligatorio');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c1'), 1, 'a1', '{"declared_g_level": 9}')), '22023', null, 'el nivel de garantía va de 0 a 5');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c1'), 1, 'a1', '{"nota": "Juan Pérez"}')), '22023', null, 'una clave fuera de la lista no entra: ni notas ni nombres');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c1'), 1, 'a1', '{"anchor_proof": "Juan Pérez"}')), '22023', null, 'ni texto libre en un campo de código');
select throws_ok(format($$select tests.ing(%L)$$, replace(tests.contenido(tests.id('c1'), 1, 'a1'), '"declared_metodo"', '"declared_g_level": 1, "declared_metodo"')), '22023', null, 'una clave repetida en el JSON se rechaza');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c1'), 1, 'a1', '{"t_wall": "2099-12-31T00:00:00Z"}'::jsonb || '{"t_wall": "2101-01-01T00:00:00Z"}')), '22023', null, 't_wall fuera del rango de cordura');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido_servidor(1, 'a1')), '42501', null, 'por la API no se registran eventos de servidor');
select throws_ok(format($$select ledger.ingerir_evento(%L, decode(repeat('ab', 129), 'hex'), 'ed25519')$$, tests.contenido(tests.id('c1'), 1, 'a1')), '22023', null, 'una firma de más de 128 bytes se rechaza');
select throws_ok(format($$select ledger.ingerir_evento(%L, decode('abcd', 'hex'), 'rsa-medio')$$, tests.contenido(tests.id('c1'), 1, 'a1')), '22023', null, 'un algoritmo de firma fuera de la lista se rechaza');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c1'), 1, 'a1', jsonb_build_object('zona_id', tests.id('zona-a2')))), '42501', null, 'una zona de otra sede del mismo cliente se rechaza');
reset role;
select tests.actuar('dispatcher', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c3'), 1, 'a3', jsonb_build_object('corrige_event_id', md5('ev:' || tests.id('d1') || ':1')::uuid))), '22023', null, 'una corrección debe ser del mismo trabajador que el evento corregido');
reset role;
select tests.actuar('supervisor', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('c4'), 1, 'nosede')), '42501', null, 'el supervisor no escribe por un trabajador sin sede');
reset role;
select tests.actuar('dispatcher', 'a');
select is((tests.ing(tests.contenido(tests.id('c5'), 1, 'baja'))) ->> 'trabajador', 'baja', 'un trabajador de baja no pierde su evidencia: se acepta marcado');
select is((tests.ing(tests.contenido(tests.id('c6'), 1, 'temp'))) ->> 'trabajador', 'temporal_caducado', 'un pase temporal caducado también queda marcado');
reset role;
-- Un evento de servidor entra por la función interna, sin aparato.
select is((ledger.ingerir(tests.id('tenant-a'), tests.contenido_servidor(1, 'a1'), null, null, false, tests.id('user-admin_tenant-a'))) ->> 'cadena_dispositivo',
  'no_aplica', 'un evento de servidor no necesita dispositivo');
select is((select registrado_por from ledger.evento where tenant_id = tests.id('tenant-a') and origen = 'servidor' limit 1),
  tests.id('user-admin_tenant-a'), 'y queda registrado quién lo escribió');
select throws_ok(format($$select ledger.ingerir(%L, %L, null, null, false)$$, tests.id('tenant-a'),
  tests.contenido_servidor(2, 'a1', jsonb_build_object('device_id', tests.id('dx')))), '22023', null, 'un evento que no es de aparato no puede llevar campos de aparato');
select is((ledger.ingerir(tests.id('tenant-a'), tests.contenido_servidor(1, 'a1'), null, null, false)) ->> 'estado', 'duplicado', 'el evento de servidor repetido es idempotente');
-- Una reserialización del mismo evento (otro orden de claves y espacios) es el mismo evento.
select tests.actuar('operario', 'a');
select is((tests.ing((tests.contenido(tests.id('d1'), 3, 'a1')::jsonb)::text)) ->> 'estado', 'duplicado', 'reserializar el JSON no produce un falso rechazo');
-- Firma guardada y cubierta por el hash.
select is((ledger.ingerir_evento(tests.contenido(tests.id('f1'), 1, 'a1'), decode(repeat('ab', 64), 'hex'), 'ecdsa-p256-sha256')) ->> 'estado', 'creado', 'una firma bien formada se guarda');
reset role;
savepoint s9;
set local session_replication_role = replica;
update ledger.evento set firma_verificada = true where tenant_id = tests.id('tenant-a') and firma is not null;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'false', 'marcar una firma como verificada a mano rompe el hash');
rollback to savepoint s9;
savepoint s10;
set local session_replication_role = replica;
update ledger.evento set firma = decode(repeat('cd', 64), 'hex') where tenant_id = tests.id('tenant-a') and firma is not null;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'false', 'cambiar la firma guardada también');
rollback to savepoint s10;
savepoint s11;
set local session_replication_role = replica;
update ledger.evento set contenido = 'no-json' where tenant_id = tests.id('tenant-a') and seq = 1;
set local session_replication_role = origin;
select lives_ok($$select ledger.verificar_cadena(tests.id('tenant-a'))$$, 'un contenido corrupto no hace fallar al verificador');
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'false', 'lo informa como discrepancia');
rollback to savepoint s11;

-- Límite de rechazos por autor y hora.
select ledger.ingerir(tests.id('tenant-a'), tests.contenido_servidor(7, 'a1'), null, null, false, tests.id('user-dispatcher-a'));
select count(ledger.ingerir(tests.id('tenant-a'), tests.contenido_servidor(7, 'a1', jsonb_build_object('declared_g_level', 1 + i % 5)), null, null, false, tests.id('user-dispatcher-a')))
  from generate_series(1, 150) i;
select is((select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-a') and tipo = 'evento_repetido_distinto'
            and detalle ->> 'actor' = tests.id('user-dispatcher-a')::text), 100::bigint, '150 envíos repetidos del mismo autor dejan como mucho 100 filas de rechazo por hora');

-- Unicidad, borrado de trabajadores, auditoría ampliada y cabeceras externas.
select is(tests.intentar_sql(format('insert into ledger.evento_clave (tenant_id, event_id, seq, t_received, hash_dispositivo)
  select tenant_id, gen_random_uuid(), seq, t_received, hash_dispositivo from ledger.evento_clave where tenant_id = %L and seq = 1', tests.id('tenant-a'))),
  '23505', 'la base impide dos eventos con el mismo seq en un cliente');
select is(tests.intentar_sql(format('delete from core.trabajador where id = %L', tests.id('tr-a1'))), '23503', 'un trabajador con eventos no se borra');
select cmp_ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and objeto = 'core.trabajador'), '>', 0::bigint, 'las altas de trabajadores entran en la auditoría de administración');
select cmp_ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and objeto in ('core.sede', 'core.zona')), '>', 0::bigint, 'y las de sedes y zonas');
select is((select count(*) from ledger.auditoria_admin where objeto = 'core.trabajador_pii'), 0::bigint, 'los datos personales cifrados no se copian a la auditoría');
select throws_ok($$select ledger.verificar_cadena(tests.id('tenant-a'), '[{"seq": 1}]'::jsonb)$$, '22023', null, 'una cabecera externa sin hash se rechaza');
select throws_ok($$select ledger.verificar_cadena(tests.id('tenant-a'), '[{"hash": "00"}]'::jsonb)$$, '22023', null, 'una cabecera externa sin seq se rechaza');
select throws_ok($$select ledger.verificar_cadena(tests.id('tenant-a'), '{}'::jsonb)$$, '22023', null, 'y una que no es lista');
select lives_ok($$select ledger.publicar_cabecera(tests.id('tenant-a'), 'dos-veces'); select ledger.publicar_cabecera(tests.id('tenant-a'), 'dos-veces')$$, 'publicar dos veces la misma cabecera no falla');
select isnt(ledger.hash_auditoria(tests.id('tenant-a'), 1, ledger.genesis(tests.id('tenant-a')), now(), null, 'a', 'o', null, null),
            ledger.hash_auditoria(tests.id('tenant-a'), 1, ledger.genesis(tests.id('tenant-a')), now(), '00000000-0000-0000-0000-000000000000', 'a', 'o', null, null),
  'un actor nulo y el identificador nulo dan hashes distintos');
select tests.actuar('admin_tenant', 'a');
select is((select ledger.verificar_mi_cadena() ->> 'de_cache'), 'true', 'la verificación del administrador reutiliza el resultado de la última hora');
reset role;

-- 12. Inmutabilidad también para el propietario, en todas las tablas con datos ------------------------
select ledger.sellar_lote(tests.id('tenant-a'));
select ledger.crear_punto_control(tests.id('tenant-a'), (select max(seq_hasta) from ledger.lote where tenant_id = tests.id('tenant-a')));
insert into ledger.sello (tenant_id, seq_hasta, autoridad, token)
  select tenant_id, seq_hasta, 'autoridad-de-prueba', '\x00' from ledger.lote where tenant_id = tests.id('tenant-a') limit 1;
select is(
  (select coalesce(string_agg(t, ', '), '') from unnest(array['evento', 'evento_clave', 'lote', 'sello', 'cabecera_externa', 'punto_control', 'verificacion', 'auditoria_admin']) t
    where not exists (select 1 from ledger.evento where false) and (select (xpath('/row/c/text()', query_to_xml(format('select count(*) c from ledger.%I', t), false, true, '')))[1]::text::int) = 0),
  '', 'todas las tablas del libro tienen datos para la prueba siguiente');
select is(
  (select coalesce(string_agg(t || ' / ' || o || ' = ' || tests.intentar_sql(format(o, t)), '; '), '')
     from unnest(array['evento', 'evento_clave', 'lote', 'sello', 'cabecera_externa', 'punto_control', 'verificacion', 'auditoria_admin']) t,
          unnest(array['update ledger.%I set tenant_id = tenant_id', 'delete from ledger.%I', 'truncate ledger.%I']) o
    where tests.intentar_sql(format(o, t)) <> '42501'
      -- Vaciar lote lo impide antes la clave foránea de sello: protección equivalente.
      and not (t = 'lote' and o like 'truncate%' and tests.intentar_sql(format(o, t)) = '0A000')),
  '', 'el propietario no modifica, borra ni vacía ninguna tabla del libro: lo impide el disparador');

-- 13. Retención con punto de control -----------------------------------------------------------------
select ledger.ingerir(tests.id('tenant-b'), tests.contenido_servidor(21, 'b1'), null, null, false);
select ledger.ingerir(tests.id('tenant-b'), tests.contenido_servidor(22, 'b1'), null, null, false);
select ledger.ingerir(tests.id('tenant-b'), tests.contenido_servidor(23, 'b1'), null, null, false);
select ledger.sellar_lote(tests.id('tenant-b'), 2);
select ledger.sellar_lote(tests.id('tenant-b'), 2);
select is((select count(*) from ledger.lote where tenant_id = tests.id('tenant-b')), 2::bigint, 'dos lotes de dos eventos en el cliente B');
select throws_ok($$select ledger.crear_punto_control(tests.id('tenant-b'), 3)$$, '22023', null, 'un punto de control solo se crea al final de un lote');
-- La cabecera se publica ANTES de crear el punto de control: el orden es parte del respaldo.
select ledger.publicar_cabecera(tests.id('tenant-b'), 'retencion', 2) as cab_cp \gset
select ledger.crear_punto_control(tests.id('tenant-b'), 2);

-- Sin cabecera publicada del punto de control, retirar el principio no verifica (hallazgo de la
-- revisión externa: era indistinguible de borrar el principio de la cadena).
savepoint s12a;
set local session_replication_role = replica;
delete from ledger.cabecera_externa where tenant_id = tests.id('tenant-b') and seq = 2;
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b') and seq <= 2;
delete from ledger.evento where tenant_id = tests.id('tenant-b') and seq <= 2;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-b'))) -> 'primera_discrepancia' ->> 'motivo', 'punto_de_control_sin_cabecera_publicada',
  'retirar el principio con un punto de control sin cabecera publicada no verifica');
rollback to savepoint s12a;

-- Una cabecera de la base registrada DESPUÉS del punto de control no lo respalda.
savepoint s12b;
select ledger.publicar_cabecera(tests.id('tenant-b'), 'tarde', 2);
set local session_replication_role = replica;
delete from ledger.cabecera_externa where tenant_id = tests.id('tenant-b') and seq = 2 and destino = 'retencion';
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b') and seq <= 2;
delete from ledger.evento where tenant_id = tests.id('tenant-b') and seq <= 2;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-b'))) -> 'primera_discrepancia' ->> 'motivo', 'punto_de_control_sin_cabecera_publicada',
  'una cabecera de la base publicada después del punto de control no lo respalda');
rollback to savepoint s12b;

savepoint s12;
set local session_replication_role = replica;
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b') and seq <= 1;
delete from ledger.evento where tenant_id = tests.id('tenant-b') and seq <= 1;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-b'))) -> 'primera_discrepancia' ->> 'motivo', 'inicio_sin_punto_de_control', 'retirar eventos sin punto de control no verifica');
rollback to savepoint s12;

savepoint s13;
set local session_replication_role = replica;
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b') and seq <= 2;
delete from ledger.evento where tenant_id = tests.id('tenant-b') and seq <= 2;
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'ok', 'true', 'con punto de control respaldado por una cabecera publicada, los eventos retirados no impiden verificar el resto');
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'inicio_respaldado_por', 'cabecera_en_la_base', 'y se informa de que el respaldo es la tabla de la propia base');
select is((ledger.verificar_cadena(tests.id('tenant-b'), jsonb_build_array(:'cab_cp'::jsonb - 'tenant_id'))) ->> 'inicio_respaldado_por', 'cabecera_externa_aportada', 'con la copia guardada fuera, el respaldo es el fuerte');
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'n_eventos', '2', 'y quedan los dos eventos conservados');
rollback to savepoint s13;

savepoint s14;
select ledger.sellar_lote(tests.id('tenant-b'), 10);
select ledger.publicar_cabecera(tests.id('tenant-b'), 'retencion-2', (select max(seq_hasta) from ledger.lote where tenant_id = tests.id('tenant-b')));
select ledger.crear_punto_control(tests.id('tenant-b'), (select max(seq_hasta) from ledger.lote where tenant_id = tests.id('tenant-b')));
set local session_replication_role = replica;
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b');
delete from ledger.evento where tenant_id = tests.id('tenant-b');
set local session_replication_role = origin;
select is((ledger.ingerir(tests.id('tenant-b'), tests.contenido_servidor(24, 'b1'), null, null, false)) ->> 'seq',
  (select (max(seq) + 1)::text from ledger.punto_control where tenant_id = tests.id('tenant-b')), 'tras retirar todo, la secuencia continúa desde el punto de control');
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'ok', 'true', 'y la cadena sigue verificando');
rollback to savepoint s14;

-- 14a. Bifurcación con un sucesor que encadena con el primer evento de la posición.
select tests.actuar('dispatcher', 'a');
select tests.ing(tests.contenido(tests.id('f1'), 1, 'a1'));
select tests.ing(tests.contenido(tests.id('f1'), 2, 'a1'));
select tests.ing(jsonb_set(tests.contenido(tests.id('f1'), 2, 'a1')::jsonb, '{event_id}', to_jsonb(md5('f1-otro')::uuid::text))::text);
select is((tests.ing(tests.contenido(tests.id('f1'), 3, 'a1'))) ->> 'cadena_dispositivo', 'continua', 'el sucesor del primero de una posición bifurcada es continuo al llegar');
reset role;
select is((select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
            where a ->> 'device_id' = tests.id('f1')::text and a ->> 'tipo' = 'enlace_roto'), 0::bigint,
  'y el verificador no da un falso enlace roto por la bifurcación');
select is((select count(*) from jsonb_array_elements(ledger.verificar_cadena(tests.id('tenant-a')) -> 'alertas_dispositivo') a
            where a ->> 'device_id' = tests.id('f1')::text and a ->> 'tipo' = 'bifurcacion'), 1::bigint, 'pero sí informa de la bifurcación');

-- 14. Cambios tras la revisión externa independiente ------------------------------------------------------
-- 1.2: un claim vigente no basta cuando la persona ya no tiene el rol.
savepoint s15;
delete from core.rol_usuario where user_id = tests.id('user-dispatcher-a');
select tests.actuar('dispatcher', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('r1'), 1, 'a1')), '42501', null, 'con el rol borrado, el claim todavía vigente ya no escribe en el libro');
select throws_ok($$select * from ledger.leer_eventos(1, 10)$$, '42501', null, 'ni lee el libro');
reset role;
rollback to savepoint s15;
savepoint s16;
update core.rol_usuario set sedes = array[tests.id('sede-a2')] where user_id = tests.id('user-supervisor-a');
select tests.actuar('supervisor', 'a');
select throws_ok(format($$select tests.ing(%L)$$, tests.contenido(tests.id('r2'), 1, 'a3')), '42501', null, 'las sedes del supervisor salen de la tabla y no del claim: con la sede quitada, no escribe');
reset role;
rollback to savepoint s16;

-- 1.4a: la auditoría guarda solo las columnas declaradas.
alter table core.trabajador add column nombre_claro text;
update core.trabajador set nombre_claro = 'Juan Perez', estado = 'baja' where id = tests.id('tr-a3');
select is((select count(*) from ledger.auditoria_admin where despues like '%Juan Perez%' or antes like '%Juan Perez%'), 0::bigint,
  'una columna nueva con datos personales no entra en la auditoría que no se puede borrar');
select is((select count(*) from ledger.auditoria_admin where objeto = 'core.trabajador' and (despues like '%worker_ref%' or despues like '%"user_id"%')), 0::bigint,
  'ni el seudónimo ni la cuenta en claro del trabajador');
select is((select count(*) from ledger.auditoria_admin where coalesce(despues, antes)::jsonb ? 'tenant_id' is not true), 0::bigint,
  'toda fila de auditoría trae las columnas esperadas: una lista mal escrita no falla en silencio');
select is((select despues::jsonb ->> 'estado' from ledger.auditoria_admin where objeto = 'core.trabajador' order by seq desc limit 1), 'baja',
  'pero sí queda lo que se audita: el estado');
-- Reasignar un trabajador a otra cuenta deja rastro (con la huella de la cuenta, no en claro).
update core.trabajador set user_id = tests.id('user-dispatcher-a') where id = tests.id('tr-a2');
select isnt((select antes::jsonb ->> 'cuenta' from ledger.auditoria_admin where objeto = 'core.trabajador' order by seq desc limit 1),
            (select despues::jsonb ->> 'cuenta' from ledger.auditoria_admin where objeto = 'core.trabajador' order by seq desc limit 1),
  'reasignar la cuenta de un trabajador deja un rastro distinguible');

-- 1.5: el seudónimo y el cliente de un trabajador no cambian.
select is(tests.intentar_sql(format('update core.trabajador set worker_ref = gen_random_uuid() where id = %L', tests.id('tr-a1'))), '42501', 'worker_ref de un trabajador no se modifica');
select is(tests.intentar_sql(format('update core.trabajador set tenant_id = %L where id = %L', tests.id('tenant-b'), tests.id('tr-a1'))), '42501', 'ni su cliente');
select is(tests.intentar_sql(format('update core.trabajador set estado = %L where id = %L', 'baja', tests.id('tr-a2'))), 'ok', 'otros cambios, como darlo de baja, siguen permitidos');

-- Todo el libro retirado con un punto de control sin cabecera tampoco verifica.
savepoint s17;
select ledger.sellar_lote(tests.id('tenant-b'), 100);
select ledger.crear_punto_control(tests.id('tenant-b'), (select max(seq_hasta) from ledger.lote where tenant_id = tests.id('tenant-b')));
set local session_replication_role = replica;
delete from ledger.cabecera_externa where tenant_id = tests.id('tenant-b');
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b');
delete from ledger.evento where tenant_id = tests.id('tenant-b');
set local session_replication_role = origin;
select is((ledger.verificar_cadena(tests.id('tenant-b'))) -> 'primera_discrepancia' ->> 'motivo', 'punto_de_control_sin_cabecera_publicada',
  'retirar todo el libro con un punto de control sin cabecera publicada tampoco verifica');
rollback to savepoint s17;

-- Tercera revisión de IA (D-036).
-- A3: la API solo ejecuta las tres funciones previstas, y una función nueva nace sin permiso.
select is((select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'ledger' and has_function_privilege('authenticated', p.oid, 'execute')),
          'ingerir_evento,leer_eventos,verificar_mi_cadena', 'solo tres funciones de ledger son ejecutables por la API');
savepoint s19;
create function ledger.futura_interna(p_x int) returns int language sql as $$ select 1 $$;
select is(has_function_privilege('authenticated', 'ledger.futura_interna(int)', 'execute'), false, 'una función nueva en ledger no nace ejecutable por la API');
select is(has_function_privilege('service_role', 'ledger.futura_interna(int)', 'execute'), false, 'ni por el rol de servicio');
rollback to savepoint s19;
-- A2: todas las funciones de la aplicación fijan exactamente pg_catalog, pg_temp.
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('app', 'core', 'ledger', 'secure') and p.prokind = 'f'
              and not coalesce(p.proconfig, '{}') @> array['search_path=pg_catalog, pg_temp']), 0::bigint,
          'toda función de app, core, ledger y secure fija search_path = pg_catalog, pg_temp');
-- A4: el reintento de un evento propio ya guardado da duplicado aunque el estado haya cambiado.
savepoint s20;
select tests.actuar('operario', 'a');
select is((tests.ing(tests.contenido(tests.id('f9'), 1, 'a1'))) ->> 'estado', 'creado', 'se registra el evento original');
reset role;
update core.trabajador set user_id = tests.id('user-dispatcher-a') where id = tests.id('tr-a1');
select tests.actuar('operario', 'a');
select is((tests.ing(tests.contenido(tests.id('f9'), 1, 'a1'))) ->> 'estado', 'duplicado', 'el reintento tras reasignar la cuenta del trabajador da duplicado y no un error');
reset role;
rollback to savepoint s20;
-- A1: un libro sustituido entero con un punto de control inventado no verifica frente a las cabeceras auténticas.
savepoint s21;
select ledger.sellar_lote(tests.id('tenant-b'), 100);
select ledger.publicar_cabecera(tests.id('tenant-b'), 'externo') as cab_ext \gset
select (:'cab_ext'::jsonb ->> 'seq')::bigint as seq_ext \gset
set local session_replication_role = replica;
delete from ledger.evento_clave where tenant_id = tests.id('tenant-b');
delete from ledger.evento where tenant_id = tests.id('tenant-b');
delete from ledger.lote where tenant_id = tests.id('tenant-b');
delete from ledger.cabecera_externa where tenant_id = tests.id('tenant-b');
delete from ledger.punto_control where tenant_id = tests.id('tenant-b');
insert into ledger.punto_control (tenant_id, seq, hash, raiz_lote, creado_en)
  values (tests.id('tenant-b'), :seq_ext + 10, sha256('inventado'), sha256('inventado2'), now() - interval '1 day');
insert into ledger.cabecera_externa (tenant_id, seq, hash, destino, registrada_en)
  values (tests.id('tenant-b'), :seq_ext + 10, sha256('inventado'), 'externo', now() - interval '2 days');
set local session_replication_role = origin;
select ledger.ingerir(tests.id('tenant-b'), tests.contenido_servidor(900, 'b1'), null, null, false);
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'ok', 'true', 'sin cabeceras de fuera, la sustitución no se ve (límite conocido)');
select is((ledger.verificar_cadena(tests.id('tenant-b'), jsonb_build_array(:'cab_ext'::jsonb - 'tenant_id'))) -> 'primera_discrepancia' ->> 'motivo',
          'cabeceras_externas_no_contrastables', 'con la cabecera auténtica aportada, la sustitución por un punto de control inventado se detecta');
rollback to savepoint s21;

-- A5: el libro y la auditoría no guardan la cuenta en claro, y destruir la clave rompe el enlace.
savepoint s22;
select tests.actuar('operario', 'a');
select tests.ing(tests.contenido(tests.id('f8'), 1, 'a1'));
reset role;
select is((select count(*) from ledger.evento where registrado_por = tests.id('user-operario-a')), 0::bigint, 'ningún evento guarda la cuenta de auth en claro');
select isnt((select registrado_por from ledger.evento where tenant_id = tests.id('tenant-a') and device_id = tests.id('f8')), null::uuid, 'pero sí un seudónimo del autor');
select is((select registrado_por from ledger.evento where tenant_id = tests.id('tenant-a') and device_id = tests.id('f8')),
          ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-operario-a'), false), 'que coincide con el que deriva la clave del cliente');
select isnt(ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-operario-a')), ledger.seudonimo_autor(tests.id('tenant-b'), tests.id('user-operario-a')),
  'el seudónimo de la misma cuenta es distinto en cada cliente');
select is((select count(*) from ledger.auditoria_admin where despues like '%' || tests.id('user-supervisor-a')::text || '%' or antes like '%' || tests.id('user-supervisor-a')::text || '%'), 0::bigint,
  'la auditoría no guarda la cuenta de ningún usuario en claro');
delete from secure.clave_autor where tenant_id = tests.id('tenant-a') and user_id = tests.id('user-operario-a');
select is(ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-operario-a'), false), null::uuid, 'sin la clave no se puede volver a derivar el seudónimo');
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'y destruir la clave no rompe la verificación de la cadena');
rollback to savepoint s22;
select is(tests.intentar('authenticated', 'select ledger.seudonimo_autor(gen_random_uuid(), gen_random_uuid())'), '42501', 'la función de seudónimos no es ejecutable por la API');

-- Estado final: tras todo lo anterior, los dos clientes siguen verificando.
select is((ledger.verificar_cadena(tests.id('tenant-a'))) ->> 'ok', 'true', 'al terminar, la cadena del cliente A verifica');
select is((ledger.verificar_cadena(tests.id('tenant-b'))) ->> 'ok', 'true', 'al terminar, la cadena del cliente B verifica');

select * from finish();
rollback;
