-- Fichaje con etiquetas NFC (20270120000100): placa fija de la sede leída por el móvil del trabajador (nfc_sdm) y tarjeta personal leída
-- por el terminal de la sede (tarjeta_terminal). Cubre la estructura y los permisos, el alta de etiquetas por la puerta del servicio de
-- confianza con su provisión y confirmación, la verificación del mensaje SDM con claves por cliente, UID y época, el contador monótono
-- (repetido, fuera de orden y salto), los rechazos (MAC, etiqueta revocada, de otra sede, de otra persona, de otro cliente, en reserva,
-- de época antigua), el grado 3, la política de sede, la idempotencia, la revisión de lo retenido, la revocación inmediata y por baja,
-- la sustitución y el aislamiento entre dos clientes. Los mensajes de etiqueta los genera la propia prueba con la derivación de la base
-- (claves ficticias): no hay hardware. Los vectores públicos de NXP (AN12196) y de sdm-backend los cubre 04_dispositivos.test.sql.
begin;
select no_plan();
\ir fixtures/metodos_fichaje.sql
\ir fixtures/vectores_sdm.sql

-- Un cliente con la placa NFC contratada (la plantilla de fichaje ya admite nfc_sdm y tarjeta_terminal).
insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), 'placas_nfc', true from unnest(array['a', 'b']) t;
insert into core.zona (id, tenant_id, sede_id, nombre) values
  (tests.id('zona-a1'), tests.id('tenant-a'), tests.id('sede-a1'), 'Vestuario'),
  (tests.id('zona-a2'), tests.id('tenant-a'), tests.id('sede-a1'), 'Muelle');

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
create function tests.guardar_v(p_n text, p_v text) returns void language sql as $$ insert into tests.k (n, v) values (p_n, p_v) on conflict (n) do update set v = excluded.v $$;
-- Evento de fichaje con etiqueta: método, grado declarado 3 y el mensaje dentro del contenido firmado.
create function tests.evn(p_worker uuid, p_tipo text, p_metodo text, p_sdm text, p_event uuid default gen_random_uuid(),
                          p_t timestamptz default now(), p_extra jsonb default '{}') returns text language sql as $$
  select (tests.evento(p_worker, p_tipo, p_t, p_event)::jsonb || jsonb_build_object('declared_metodo', p_metodo, 'declared_g_level', 3)
          || case when p_sdm is null then '{}'::jsonb else jsonb_build_object('sdm', p_sdm) end || p_extra)::text $$;
-- La puerta del servicio de confianza, con las claims de la persona (sin sesión de Auth: no hay política de dispositivo que evaluar).
create function tests.nfc(p_user text, p_contenido text, p_aal text default 'aal1', p_turno uuid default null, p_ev jsonb default '{}')
returns jsonb language plpgsql as $$
begin
  reset role;
  return fich.borde_fichar_nfc(tests.id('user-' || p_user), jsonb_build_object('aal', p_aal, 'sub', tests.id('user-' || p_user)), p_contenido, p_turno, p_ev);
end $$;
create function tests.registrar(p_t text, p_uid text, p_tipo text, p_nombre text, p_sede text, p_zona text, p_trabajador text,
                                p_sustituye uuid default null, p_user text default 'admin_tenant', p_aal text default 'aal2') returns jsonb language plpgsql as $$
begin
  reset role;
  return fich.borde_registrar_etiqueta(tests.id('user-' || p_user || '-' || p_t), jsonb_build_object('aal', p_aal), decode(p_uid, 'hex'), p_tipo, p_nombre,
    case when p_sede is null then null else tests.id(p_sede) end, case when p_zona is null then null else tests.id(p_zona) end,
    case when p_trabajador is null then null else tests.wr(p_trabajador) end, p_sustituye);
end $$;
-- Alta completa: registro, claves de la herramienta de provisión y confirmación con la primera lectura (contador 1).
create function tests.alta(p_t text, p_uid text, p_tipo text, p_nombre text, p_sede text, p_zona text, p_trabajador text) returns uuid language plpgsql as $$
declare
  r jsonb;
  k jsonb;
  c jsonb;
  v_user uuid := tests.id('user-admin_tenant-' || p_t);
begin
  r := tests.registrar(p_t, p_uid, p_tipo, p_nombre, p_sede, p_zona, p_trabajador);
  if r ->> 'estado' <> 'registrada' then raise exception 'registro: %', r; end if;
  k := dispositivos.borde_provision_claves(v_user, true, decode(p_uid, 'hex'), case when p_sede is null then null else tests.id(p_sede) end,
                                           case when p_zona is null then null else tests.id(p_zona) end, 'activa');
  c := dispositivos.borde_provision_confirmar(v_user, true, (r ->> 'placa_id')::uuid, tests.sdm(p_t, decode(p_uid, 'hex'), (k ->> 'epoca')::int, 1));
  if c ->> 'estado' <> 'activa' then raise exception 'confirmación: %', c; end if;
  return (r ->> 'placa_id')::uuid;
end $$;

-- ===========================================================================================
-- 1. Estructura y permisos
-- ===========================================================================================
select is((select count(*) from pg_attribute a where a.attrelid = 'dispositivos.placa'::regclass and a.attname in ('tipo', 'trabajador_id', 'nombre', 'revocada_en', 'motivo_revocacion', 'sustituida_por') and not a.attisdropped),
  6::bigint, 'la etiqueta lleva tipo, titular, nombre, revocación y sustitución');
select ok((select relrowsecurity from pg_class where oid = 'fich.nfc_retenido'::regclass), 'el evento retenido tiene RLS');
select is((select count(*) from pg_policy p where p.polrelid = 'fich.nfc_retenido'::regclass and p.polcmd <> 'r'), 0::bigint, 'y sus políticas son solo de lectura');
select is((select count(*) from unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['insert', 'update', 'delete', 'truncate']) p
            where has_table_privilege(r, 'fich.nfc_retenido', p)), 0::bigint, 'nadie de la API escribe en el evento retenido');
select is((select count(*) from pg_attribute a where a.attrelid = 'fich.nfc_retenido'::regclass and a.attname = 'tenant_id'), 1::bigint, 'el evento retenido lleva tenant_id');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where p.proname in ('borde_fichar_nfc', 'borde_registrar_etiqueta') and n.nspname = 'fich' and has_function_privilege('ops_borde', p.oid, 'execute')),
  2::bigint, 'el servicio de confianza ejecuta el fichaje y el alta de etiquetas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'authenticated', 'service_role', 'public']) r
            where n.nspname = 'fich' and p.proname in ('borde_fichar_nfc', 'borde_registrar_etiqueta', 'fichar_interno', 'ingerir_libro')
              and has_function_privilege(r, p.oid, 'execute')), 0::bigint, 'y ningún usuario de la API las ejecuta: la etiqueta solo se verifica por la vía firmada');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'public']) r
            where n.nspname = 'api' and p.proname in ('etiqueta_revocar', 'etiquetas_nfc', 'kiosco_tarjetas', 'nfc_retenidos', 'nfc_revisar_retenido')
              and has_function_privilege(r, p.oid, 'execute')), 0::bigint, 'anon no ejecuta nada de la gestión de etiquetas');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'fich' and p.proname in ('borde_fichar_nfc', 'borde_registrar_etiqueta', 'fichar_interno', 'ingerir_libro', 'proteger_nfc_retenido')
              and (not p.prosecdef and p.proname <> 'proteger_nfc_retenido' or not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%'))),
  0::bigint, 'las funciones nuevas son SECURITY DEFINER con search_path fijo');
select is(fich.grado('nfc_sdm', false, false, false), 3::smallint, 'la placa NFC vale grado 3');
select is(fich.grado('tarjeta_terminal', false, false, false), 3::smallint, 'la tarjeta también');
select is(fich.grado('nfc_sdm', false, false, true), 4::smallint, 'la geocerca dentro suma uno a la placa');
select is((select fich.grado('qr_dinamico', false, false, false) < fich.grado('nfc_sdm', false, false, false)
              and fich.grado('pin_kiosco', false, false, false) < fich.grado('tarjeta_terminal', false, false, false)), true, 'más que el QR y que el PIN');

-- ===========================================================================================
-- 2. Alta de etiquetas
-- ===========================================================================================
select is(tests.registrar('a', '04c10000000001', 'placa', 'Entrada principal', 'sede-a1', 'zona-a1', null) ->> 'estado', 'registrada', 'el administrador registra una placa de la sede');
select is((select estado || '/' || tipo || '/' || coalesce(nombre, '') from dispositivos.placa where uid = '\x04c10000000001'), 'en_provision/placa/Entrada principal',
  'queda en provisión: sin claves hasta que la herramienta las graba');
select is(tests.registrar('a', '04c10000000001', 'placa', null, 'sede-a1', null, null) ->> 'motivo', 'uid_no_registrable', 'el mismo UID no se registra dos veces');
select is(tests.registrar('b', '04c10000000001', 'placa', null, 'sede-b1', null, null) ->> 'motivo', 'uid_no_registrable', 'ni el de otro cliente, con el mismo mensaje (sin pistas)');
select is(tests.registrar('a', '04c100', 'placa', null, 'sede-a1', null, null) ->> 'motivo', 'uid_no_valido', 'un UID de otra longitud se rechaza');
select is(tests.registrar('a', '04c10000000002', 'placa', null, null, null, null) ->> 'motivo', 'sede_no_valida', 'una placa necesita sede');
select is(tests.registrar('a', '04c10000000002', 'placa', null, 'sede-b1', null, null) ->> 'motivo', 'sede_no_valida', 'y la sede ha de ser del cliente');
select is(tests.registrar('a', '04c10000000002', 'placa', null, 'sede-a1', 'zona-a1', 'tr-a1') ->> 'motivo', 'una_placa_no_tiene_titular', 'una placa no tiene titular');
select is(tests.registrar('a', '04c10000000002', 'tarjeta', null, null, null, 'tr-b1') ->> 'motivo', 'trabajador_desconocido', 'una tarjeta no es de un trabajador de otro cliente');
select is(tests.registrar('a', '04c10000000002', 'tarjeta', null, null, null, null) ->> 'motivo', 'trabajador_desconocido', 'ni sin trabajador');
select is(tests.registrar('a', '04c10000000002', 'otra', null, 'sede-a1', null, null) ->> 'motivo', 'tipo_no_valido', 'un tipo inventado se rechaza');
select is(tests.registrar('a', '04c10000000002', 'placa', null, 'sede-a1', null, null, null, 'supervisor') ->> 'motivo', 'solo_el_administrador', 'el supervisor no registra etiquetas');
select is(tests.registrar('a', '04c10000000002', 'placa', null, 'sede-a1', null, null, null, 'admin_tenant', 'aal1') ->> 'motivo', 'pide_segundo_factor', 'sin segundo factor tampoco el administrador');
select is(tests.registrar('a', '04c10000000002', 'placa', repeat('x', 81), 'sede-a1', null, null) ->> 'motivo', 'nombre_demasiado_largo', 'el nombre tiene tope');
delete from core.modulo_tenant where tenant_id = tests.id('tenant-a') and modulo = 'placas_nfc';
select is(tests.registrar('a', '04c10000000002', 'placa', null, 'sede-a1', null, null) ->> 'motivo', 'modulo_no_contratado', 'sin el módulo de placas no se registra nada');
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'placas_nfc', true);
-- Provisión de la primera placa con la herramienta (claves de la época 1) y confirmación con el primer mensaje.
select is((dispositivos.borde_provision_claves(tests.id('user-admin_tenant-a'), true, '\x04c10000000001', tests.id('sede-a1'), tests.id('zona-a1'), 'activa')) ->> 'epoca',
  '1', 'la provisión reutiliza la fila registrada y entrega las claves de la época 1');
select is((dispositivos.borde_provision_confirmar(tests.id('user-admin_tenant-a'), true, (select id from dispositivos.placa where uid = '\x04c10000000001'),
            tests.sdm('a', '\x04c10000000001', 1, 1))) ->> 'estado', 'activa', 'y la placa se activa al verificar con las claves nuevas');
select ok(tests.alta('a', '04c10000000002', 'placa', 'Muelle', 'sede-a1', 'zona-a2', null) is not null, 'alta completa de la etiqueta 02 del cliente a');
select ok(tests.alta('a', '04c10000000003', 'placa', 'Oficina de la otra sede', 'sede-a2', null, null) is not null, 'alta completa de la etiqueta 03 del cliente a');
select ok(tests.alta('a', '04c10000000004', 'tarjeta', 'Tarjeta de Ana', null, null, 'tr-a1') is not null, 'alta completa de la etiqueta 04 del cliente a');
select ok(tests.alta('a', '04c10000000005', 'tarjeta', null, null, null, 'tr-a2') is not null, 'alta completa de la etiqueta 05 del cliente a');
select ok(tests.alta('b', '04d10000000001', 'placa', 'Entrada B', 'sede-b1', null, null) is not null, 'alta completa de la etiqueta 01 del cliente b');
select ok(tests.alta('b', '04d10000000002', 'tarjeta', 'Tarjeta B', null, null, 'tr-b1') is not null, 'alta completa de la etiqueta 02 del cliente b');
select is((select count(*) from dispositivos.placa where tenant_id = tests.id('tenant-a') and estado = 'activa'), 5::bigint, 'cinco etiquetas activas en A');
select is(tests.registrar('a', '04c10000000006', 'tarjeta', null, null, null, 'tr-a1') ->> 'motivo', 'ya_tiene_tarjeta', 'una persona solo tiene una tarjeta viva: para darle otra hay que sustituir la suya');
select throws_ok($$insert into dispositivos.placa (tenant_id, uid, tipo, trabajador_id, version_maestra, estado)
                   values ('$$ || tests.id('tenant-a') || $$', '\x04c10000000006', 'tarjeta', '$$ || tests.id('tr-a1') || $$', 1, 'en_provision')$$,
  '23505', null, 'la base impide una segunda tarjeta viva de la misma persona');
select throws_ok($$insert into dispositivos.placa (tenant_id, uid, tipo, version_maestra, estado) values ('$$ || tests.id('tenant-a') || $$', '\x04c10000000007', 'tarjeta', 1, 'en_provision')$$,
  '23514', null, 'una tarjeta sin titular no existe');
select is(has_function_privilege('anon', 'api.etiquetas_nfc(uuid)', 'execute'), false, 'anon no lista etiquetas');

-- ===========================================================================================
-- 3. Fichaje con placa (nfc_sdm) desde el móvil del trabajador
-- ===========================================================================================
select tests.guardar_v('p1', (select id::text from dispositivos.placa where uid = '\x04c10000000001'));
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 1, 2), tests.id('n-1')))) ->> 'estado', 'creado',
  'una placa válida de la sede deja fichar');
select is((select metodo || ':' || g_verificado from fich.verificacion where event_id = tests.id('n-1')), 'nfc_sdm:3', 'con el método y el grado 3 verificados por el servidor');
select is((select contenido::jsonb ->> 'declared_metodo' from ledger.evento where event_id = tests.id('n-1')), 'nfc_sdm', 'el libro guarda el método declarado');
select is((select (contenido::jsonb ->> 'sdm') = tests.sdm('a', '\x04c10000000001', 1, 2) from ledger.evento where event_id = tests.id('n-1')), true, 'y el mensaje de la placa dentro del contenido que el libro encadena');
select is((select contador_max from dispositivos.placa where uid = '\x04c10000000001'), 2, 'el contador máximo de la placa sube');
select is((select resultado || ':' || event_id from dispositivos.lectura_placa where placa_id = tests.u('p1') and contador = 2), 'aceptada:' || tests.id('n-1'), 'y la lectura queda anotada, enlazada con el evento');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 1, 2), tests.id('n-1')))) ->> 'estado', 'duplicado',
  'reenviar el mismo evento tras perder la respuesta es un duplicado y no consume nada');
select is((select count(*) from dispositivos.lectura_placa where placa_id = tests.u('p1') and contador = 2), 1::bigint, 'una sola lectura anotada');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'salida', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 1, 3)))) ->> 'estado', 'creado', 'el contador siguiente vale');
-- Contador repetido: otra persona con el mismo toque (mensaje copiado), o la misma con otro evento.
select is((tests.nfc('operario2-a', tests.evn(tests.wr('tr-a2'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 1, 3), tests.id('n-rep')))) ->> 'estado', 'retenido',
  'un contador ya visto no entra en el libro: queda retenido');
select is((tests.nfc('operario2-a', tests.evn(tests.wr('tr-a2'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 1, 3), tests.id('n-rep')))) ->> 'motivo', 'contador_repetido', 'con el motivo contador_repetido');
select is((select count(*) from ledger.evento where event_id = tests.id('n-rep')), 0::bigint, 'no está en el libro');
select tests.guardar_v('rn', (select id::text from fich.nfc_retenido where event_id = tests.id('n-rep')));
select is((select count(*) from fich.nfc_retenido where event_id = tests.id('n-rep')), 1::bigint, 'pero no se borra: está guardado para revisión, una sola vez aunque se reintente');
select is((select evento_original from fich.nfc_retenido where event_id = tests.id('n-rep')), (select event_id from dispositivos.lectura_placa where placa_id = tests.u('p1') and contador = 3),
  'enlazado con la lectura que ya usó ese contador');
select is((select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-a') and tipo = 'fichaje_nfc_contador_repetido'), 1::bigint, 'y anotado en la cadena de rechazos');
select is((select count(*) from fich.verificacion where event_id = tests.id('n-rep')), 0::bigint, 'sin verificación: nadie cuenta con él hasta revisarlo');
-- Fuera de orden: nunca visto pero menor que el máximo (dos móviles sin red).
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 1, 9), tests.id('n-9')))) ->> 'estado', 'creado', 'un contador adelantado pasa (nueve)');
select is((tests.nfc('operario2-a', tests.evn(tests.wr('tr-a2'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 1, 6), tests.id('n-6')))) ->> 'estado', 'creado',
  'un contador menor que el máximo pero nunca visto es normal con varios móviles sin red: se acepta');
select is((select avisos from fich.verificacion where event_id = tests.id('n-6')), array['contador_fuera_de_orden'], 'marcado como fuera de orden');
-- Salto grande.
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'salida', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 1, 200), tests.id('n-200')))) ->> 'estado', 'creado', 'un salto grande se acepta');
select is((select avisos from fich.verificacion where event_id = tests.id('n-200')), array['salto_de_contador'], 'con el aviso salto_de_contador');
select is((select resultado from dispositivos.lectura_placa where placa_id = tests.u('p1') and contador = 200), 'aceptada_salto', 'y la lectura queda como aceptada con salto');
select is((select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-a') and tipo = 'placa_salto_contador'), 1::bigint, 'y alerta en la cadena de rechazos');
-- Lectura antigua.
select is((tests.nfc('operario2-a', tests.evn(tests.wr('tr-a2'), 'salida', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 1, 201), tests.id('n-vieja'), now() - interval '20 hours'))) ->> 'estado',
  'creado', 'una lectura hecha hace horas sin red se acepta');
select is((select avisos from fich.verificacion where event_id = tests.id('n-vieja')), array['lectura_antigua'], 'marcada como antigua');

-- ===========================================================================================
-- 4. Rechazos de la placa
-- ===========================================================================================
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm',
            substr(tests.sdm('a', '\x04c10000000001', 1, 10), 1, 33) || case when substr(tests.sdm('a', '\x04c10000000001', 1, 10), 34, 1) = '0' then '1' else '0' end
            || substr(tests.sdm('a', '\x04c10000000001', 1, 10), 35), tests.id('x-mac')))) ->> 'motivo', 'placa_no_valida', 'un MAC alterado no vale');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm',
            case when substr(tests.sdm('a', '\x04c10000000001', 1, 10), 1, 1) = '0' then '1' else '0' end || substr(tests.sdm('a', '\x04c10000000001', 1, 10), 2), tests.id('x-picc')))) ->> 'motivo',
  'placa_no_valida', 'un PICCData alterado tampoco');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', 'no-es-un-mensaje', tests.id('x-fmt')))) ->> 'motivo', 'contenido_no_valido', 'un texto que no es un mensaje no llega ni a verificarse');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', repeat('ab', 16) || ':' || repeat('cd', 8), tests.id('x-fmt2')))) ->> 'motivo', 'placa_no_valida', 'y un mensaje bien formado pero inventado no verifica');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', null, tests.id('x-sin')))) ->> 'motivo', 'metodo_y_mensaje_de_placa_no_coinciden', 'el método nfc_sdm sin mensaje se rechaza');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'sesion_app', tests.sdm('a', '\x04c10000000001', 1, 10), tests.id('x-mm')))) ->> 'motivo',
  'metodo_no_admitido_por_esta_via', 'un mensaje de placa con otro método no entra por esta puerta');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 10), tests.id('x-ep')))) ->> 'motivo', 'placa_no_valida',
  'un mensaje de una época que la placa no tiene (claves distintas) no verifica');
select is((select count(*) from dispositivos.lectura_placa where placa_id = tests.u('p1') and contador = 10), 0::bigint, 'ningún rechazo consume el contador');
-- Placa de otra sede.
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000003', 1, 2), tests.id('x-sede')))) ->> 'motivo', 'sede_distinta_de_la_placa',
  'la placa de otra sede no sirve');
select is((select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-a') and tipo = 'placa_de_otra_sede'), 1::bigint, 'y queda anotado');
-- Zona distinta de la declarada.
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000002', 1, 2), tests.id('x-zona'),
            now(), jsonb_build_object('zona_id', tests.id('zona-a1'))))) ->> 'motivo', 'zona_distinta_de_la_placa', 'la zona declarada ha de ser la de la placa');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000002', 1, 2), tests.id('x-zona-ok'),
            now(), jsonb_build_object('zona_id', tests.id('zona-a2'))))) ->> 'estado', 'creado', 'y con la suya entra');
-- De otro cliente: la placa de B leída por un trabajador de A no verifica con las claves de A.
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('b', '\x04d10000000001', 1, 2), tests.id('x-b')))) ->> 'motivo', 'placa_no_valida',
  'la placa de otro cliente no verifica: la clave maestra es de cada cliente');
select is((select count(*) from dispositivos.lectura_placa where tenant_id = tests.id('tenant-b') and contador = 2), 0::bigint, 'y no toca el contador de la placa de B');
-- Tarjeta leída como placa y al revés.
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000004', 1, 2), tests.id('x-tar')))) ->> 'motivo', 'etiqueta_no_es_una_placa_de_sede',
  'una tarjeta personal no sirve como placa de la sede');
select is((tests.nfc('supervisor-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000001', 1, 11), tests.id('x-pla')))) ->> 'motivo', 'etiqueta_no_es_una_tarjeta',
  'ni una placa como tarjeta');
-- Reserva, revocación inmediata y reprovisión.
update dispositivos.placa set estado = 'reserva' where uid = '\x04c10000000002';
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000002', 1, 3), tests.id('x-res')))) ->> 'motivo', 'placa_en_reserva', 'una placa en reserva no ficha');
update dispositivos.placa set estado = 'activa' where uid = '\x04c10000000002';
select tests.actuar('admin_tenant', 'a');
select is((api.etiqueta_revocar((select id from dispositivos.placa where uid = '\x04c10000000002'), 'perdida')) ->> 'estado', 'revocada', 'el administrador revoca una placa');
select is((select motivo_revocacion || ':' || (revocada_en is not null) from dispositivos.placa where uid = '\x04c10000000002'), 'perdida:true', 'con su motivo y la hora que pone la base');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000002', 1, 4), tests.id('x-rev')))) ->> 'motivo', 'placa_revocada',
  'desde la revocación el servidor rechaza cualquier lectura, sin esperar a ningún móvil');
select is((select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-a') and tipo = 'fichaje_rechazado' and detalle ->> 'motivo' = 'placa_revocada'), 1::bigint, 'y queda en la cadena de rechazos');
select is((api.etiqueta_revocar((select id from dispositivos.placa where uid = '\x04c10000000002'), 'perdida')) ->> 'repetido', 'true', 'revocar otra vez es inocuo');
select throws_ok($$update dispositivos.placa set estado = 'activa' where uid = '\x04c10000000002'$$, '42501', null, 'una placa revocada no vuelve a activarse');
select throws_ok($$select api.etiqueta_revocar(gen_random_uuid(), 'otro')$$, '42501', null, 'una etiqueta que no es del cliente no se revoca (mismo error que la inexistente)');
select throws_ok($$select api.etiqueta_revocar((select id from dispositivos.placa where uid = '\x04c10000000001'), 'porque sí')$$, '22023', null, 'el motivo es de una lista');
-- Reprovisión: sube la época y los mensajes de la época anterior dejan de valer.
select tests.guardar_v('p4', (select id::text from dispositivos.placa where uid = '\x04c10000000001'));
reset role;
select is((dispositivos.borde_provision_claves(tests.id('user-admin_tenant-a'), true, '\x04c10000000001', tests.id('sede-a1'), tests.id('zona-a1'), 'activa')) ->> 'epoca', '2', 'reprovisionar la placa sube la época');
select is((dispositivos.borde_provision_confirmar(tests.id('user-admin_tenant-a'), true, tests.u('p4'), tests.sdm('a', '\x04c10000000001', 2, 1))) ->> 'estado', 'activa', 'se activa con la época nueva');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 1, 500), tests.id('x-ep1')))) ->> 'motivo', 'epoca_antigua',
  'un mensaje con las claves de la época anterior se rechaza');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 2), tests.id('x-ep2')))) ->> 'estado', 'creado',
  'y el de la nueva vale, con el contador de la época nueva desde cero');

-- ===========================================================================================
-- 5. Política de la sede: grado mínimo, métodos admitidos y foto
-- ===========================================================================================
create function tests.politica(p_valores jsonb) returns void language plpgsql as $$
begin
  perform tests.actuar('admin_tenant', 'a');
  perform l1.publicar_politica(jsonb_build_object('valores', p_valores, 'delegables_sede', '[]'::jsonb), null, clock_timestamp() + interval '1 millisecond');
  reset role;
end $$;
select tests.politica('{"g_minimo": 4}');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'salida', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 3), tests.id('g-3')))) ->> 'motivo', 'garantia_insuficiente',
  'si la sede pide grado 4, una placa sin geocerca (3) no basta');
select is((select count(*) from dispositivos.lectura_placa where placa_id = tests.u('p4') and epoca = 2 and contador = 3), 0::bigint, 'y el rechazo por política no gasta el contador');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'salida', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 3), tests.id('g-3b')))) ->> 'motivo', 'garantia_insuficiente',
  'así que el mismo mensaje se puede presentar después');
select tests.politica('{"g_minimo": 3}');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'salida', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 3), tests.id('g-3c')))) ->> 'estado', 'creado',
  'con grado 3 entra (y con ese mismo mensaje: no había sido consumido)');
select tests.politica('{"metodos_permitidos": ["sesion_app", "qr_dinamico"]}');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 4), tests.id('g-met')))) ->> 'motivo', 'metodo_no_admitido_en_la_sede',
  'si la política de la sede no admite NFC, se rechaza');
select tests.politica('{"metodos_permitidos": ["sesion_app", "nfc_sdm", "tarjeta_terminal"], "g_minimo": 1, "foto_fichaje_pct": 100, "foto_exigir": true}');
select is((tests.nfc('supervisor-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000004', 1, 2), tests.id('f-1')))) ->> 'motivo', 'foto_obligatoria',
  'la tableta pide la foto en cada tarjeta si la sede la pide (como con el PIN)');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 4), tests.id('f-2')))) ->> 'motivo', 'foto_obligatoria',
  'y la foto obligatoria rige también para la placa');
select tests.politica('{"metodos_permitidos": ["sesion_app", "qr_dinamico", "nfc_sdm", "tarjeta_terminal", "pin_kiosco", "passkey"], "g_minimo": 1, "foto_fichaje_pct": 0, "foto_exigir": false}');

-- ===========================================================================================
-- 6. Fichaje con tarjeta personal (tarjeta_terminal) desde la tableta de la sede
-- ===========================================================================================
select is((tests.nfc('supervisor-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000004', 1, 2), tests.id('t-1')))) ->> 'estado', 'creado',
  'la tarjeta de la persona, leída en la tableta de la sede, ficha');
select is((select metodo || ':' || g_verificado || ':' || coalesce(geocerca, '-') from fich.verificacion where event_id = tests.id('t-1')), 'tarjeta_terminal:3:-', 'con grado 3 y sin geocerca (la tableta está en la sede)');
select is((select registrado_por is not null and worker_ref = tests.wr('tr-a1') from ledger.evento where event_id = tests.id('t-1')), true, 'el libro lleva a la persona de la tarjeta y a quien registró');
select is((tests.nfc('supervisor-a', tests.evn(tests.wr('tr-a2'), 'entrada', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000004', 1, 3), tests.id('t-otra')))) ->> 'motivo', 'tarjeta_de_otra_persona',
  'la tarjeta de una persona no ficha a otra');
select is((select count(*) from core.registro_seguridad where tenant_id = tests.id('tenant-a') and tipo = 'tarjeta_de_otra_persona'), 1::bigint, 'y queda anotado');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'salida', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000004', 1, 4), tests.id('t-op')))) ->> 'motivo', 'tarjeta_solo_en_terminal_de_la_sede',
  'la tarjeta no se lee en el móvil del operario, solo en el terminal de la sede');
select is((tests.nfc('supervisor-a', tests.evn(tests.wr('tr-a1'), 'salida', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000004', 1, 2), tests.id('t-rep')))) ->> 'estado', 'retenido',
  'un toque de tarjeta repetido queda retenido, no borrado');
select throws_ok(format($$select fich.borde_fichar_nfc(%L, '{}'::jsonb, %L, null, '{}'::jsonb)$$, tests.id('user-supervisor-a'),
                  tests.evn(tests.wr('tr-a3'), 'entrada', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000004', 1, 6), tests.id('t-ambito2'))), '42501', null,
  'y el ámbito del supervisor se aplica antes de tocar la etiqueta');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'pausa_inicio', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 10), tests.id('t-paus'))) ->> 'motivo') is not null, true,
  'los eventos distintos de entrada y salida tienen su propio camino (la pausa pide su módulo)');
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'correccion', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 11), tests.id('t-corr')))) ->> 'motivo', 'evento_no_ligado_a_la_etiqueta',
  'una corrección no se firma con una etiqueta');
select throws_ok(format($$select fich.borde_fichar_nfc(%L, '{}'::jsonb, %L, null, '{}'::jsonb)$$, tests.id('user-operario-a'),
                  tests.evn(tests.wr('tr-a2'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 12), tests.id('t-aj'))), '42501', null, 'un operario no ficha por otro con una placa');
select is((select count(*) from ledger.evento where event_id = tests.id('t-aj')), 0::bigint, 'y no queda nada');

-- ===========================================================================================
-- 7. Lectura para la consola y la tableta
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from jsonb_array_elements(api.etiquetas_nfc()) e), 5::bigint, 'el administrador ve las cinco etiquetas de su cliente (con la revocada)');
select is((select count(*) from jsonb_array_elements(api.etiquetas_nfc()) e where e ->> 'uid' is not null or e::text ~ '04c1000000'), 0::bigint, 'sin el UID entero, solo sus últimos cuatro dígitos');
select is((select (e ->> 'retenidos')::int from jsonb_array_elements(api.etiquetas_nfc()) e where e ->> 'nombre' = 'Entrada principal'), 1, 'y sus eventos retenidos pendientes');
select is((select count(*) from jsonb_array_elements(api.etiquetas_nfc(tests.id('sede-a2'))) e), 1::bigint, 'se puede filtrar por sede');
select tests.actuar('supervisor', 'a');
select is((select count(*) from jsonb_array_elements(api.etiquetas_nfc()) e), 4::bigint, 'el supervisor ve las de su sede y no la de la otra');
select is((api.kiosco_tarjetas(tests.id('sede-a1'))) @> jsonb_build_array(jsonb_build_object('placa_id', (select id from dispositivos.placa where uid = '\x04c10000000004'), 'worker_ref', tests.wr('tr-a1'))), true,
  'la tableta recibe qué tarjeta es de quién, sin UID ni claves');
select is((select count(*) from jsonb_array_elements(api.kiosco_tarjetas(tests.id('sede-a1'))) e), 2::bigint, 'solo las tarjetas activas de la sede');
select throws_ok($$select api.kiosco_tarjetas(gen_random_uuid())$$, '42501', null, 'una sede que no es del cliente no se consulta');
select tests.actuar('operario', 'a');
select throws_ok($$select api.etiquetas_nfc()$$, '42501', null, 'el operario no gestiona etiquetas');
select throws_ok($$select api.kiosco_tarjetas(tests.id('sede-a1'))$$, '42501', null, 'ni pide las tarjetas de la tableta');
select throws_ok($$select api.nfc_retenidos()$$, '42501', null, 'ni ve los eventos retenidos');
select throws_ok($$select api.etiqueta_revocar(gen_random_uuid(), 'otro')$$, '42501', null, 'ni revoca');
select tests.anonimo();
select throws_ok($$select api.etiquetas_nfc()$$, '42501', null, 'anon no entra en la gestión de etiquetas');

-- ===========================================================================================
-- 8. Eventos retenidos: revisión
-- ===========================================================================================
select tests.actuar('supervisor', 'a');
select is((select count(*) from jsonb_array_elements(api.nfc_retenidos()) e where e ->> 'estado' = 'pendiente'), 2::bigint, 'el supervisor ve lo retenido de su sede');
select throws_ok($$select api.nfc_revisar_retenido((select id from fich.nfc_retenido order by recibido_en limit 1), 'admitir')$$, '42501', null, 'pero no lo revisa: solo el administrador con segundo factor');
select tests.actuar('admin_tenant', 'a', 'aal1');
select throws_ok($$select api.nfc_revisar_retenido((select id from fich.nfc_retenido order by recibido_en limit 1), 'admitir')$$, '42501', null, 'sin segundo factor tampoco');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.nfc_revisar_retenido((select id from fich.nfc_retenido order by recibido_en limit 1), 'quizá')$$, '22023', null, 'la decisión es admitir o descartar');
select is((api.nfc_revisar_retenido((select id from fich.nfc_retenido where event_id = tests.id('n-rep')), 'admitir')) ->> 'estado', 'admitido', 'el administrador admite el evento retenido');
reset role;
select is((select count(*) from ledger.evento where event_id = tests.id('n-rep')), 1::bigint, 'ahora sí está en el libro');
select is((select registrado_por = (select actor from fich.nfc_retenido where event_id = tests.id('n-rep')) from ledger.evento where event_id = tests.id('n-rep')), true, 'con su autor original');
select is((select g_verificado || ':' || array_to_string(avisos, ',') from fich.verificacion where event_id = tests.id('n-rep')), '1:contador_repetido,admitido_tras_revision',
  'con grado 1 y los avisos que cuentan por qué');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.nfc_revisar_retenido((select id from fich.nfc_retenido where event_id = tests.id('n-rep')), 'descartar')$$, '22023', null, 'lo ya revisado no se revisa dos veces');
select is((api.nfc_revisar_retenido((select id from fich.nfc_retenido where event_id = tests.id('t-rep')), 'descartar')) ->> 'estado', 'descartado', 'el administrador descarta el otro');
reset role;
select is((select count(*) from fich.nfc_retenido where event_id = tests.id('t-rep')), 1::bigint, 'descartarlo no lo borra');
select is((select count(*) from ledger.evento where event_id = tests.id('t-rep')), 0::bigint, 'ni lo mete en el libro');
reset role;
select throws_ok($$update fich.nfc_retenido set contenido = '{}' where event_id = tests.id('t-rep')$$, '42501', null, 'el contenido de lo retenido no se reescribe');
select throws_ok($$delete from fich.nfc_retenido where event_id = tests.id('t-rep')$$, '42501', null, 'ni se borra');
select throws_ok($$truncate fich.nfc_retenido$$, '42501', null, 'ni se vacía la tabla');
select is((tests.nfc('supervisor-a', tests.evn(tests.wr('tr-a1'), 'salida', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000004', 1, 2), tests.id('t-rep')))) ->> 'motivo', 'retenido_descartado',
  'reintentar lo descartado dice que se descartó, para que el terminal deje de esperar');
-- Autoría: nadie revisa un evento propio.
select is((tests.nfc('admin_tenant-a', tests.evn(tests.wr('tr-a1'), 'entrada', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000004', 1, 20), tests.id('t-adm')), 'aal2')) ->> 'estado', 'creado', 'el administrador ficha con la tarjeta en la tableta');
select is((tests.nfc('admin_tenant-a', tests.evn(tests.wr('tr-a1'), 'salida', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000004', 1, 20), tests.id('t-adm2')), 'aal2')) ->> 'estado', 'retenido',
  'el administrador también puede quedar retenido');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.nfc_revisar_retenido((select id from fich.nfc_retenido where event_id = tests.id('t-adm2')), 'admitir')$$, '42501', null, 'y no revisa lo suyo');
reset role;

-- ===========================================================================================
-- 9. Sustitución y baja
-- ===========================================================================================
select is((tests.registrar('a', '04c10000000008', 'tarjeta', 'Tarjeta nueva de Ana', null, null, 'tr-a1', (select id from dispositivos.placa where uid = '\x04c10000000004'))) ->> 'estado', 'registrada',
  'sustituir una tarjeta registra la nueva');
select is((select estado || ':' || motivo_revocacion from dispositivos.placa where uid = '\x04c10000000004'), 'revocada:sustitucion', 'y revoca la antigua en la misma operación');
select is((select sustituida_por = (select id from dispositivos.placa where uid = '\x04c10000000008') from dispositivos.placa where uid = '\x04c10000000004'), true, 'enlazada con la nueva');
select is((tests.nfc('supervisor-a', tests.evn(tests.wr('tr-a1'), 'salida', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000004', 1, 30), tests.id('t-vieja')))) ->> 'motivo', 'placa_revocada',
  'la tarjeta antigua ya no ficha');
select is((tests.registrar('a', '04c10000000009', 'tarjeta', null, null, null, 'tr-a2', (select id from dispositivos.placa where uid = '\x04c10000000004'))) ->> 'motivo', 'sustitucion_no_valida',
  'no se sustituye con la tarjeta de otra persona, ni algo ya sustituido');
select is((tests.registrar('a', '04c10000000009', 'placa', null, 'sede-a1', null, null, (select id from dispositivos.placa where uid = '\x04c10000000005'))) ->> 'motivo', 'sustitucion_no_valida',
  'ni una placa a una tarjeta');
select is((tests.registrar('a', '04c10000000009', 'tarjeta', null, null, null, 'tr-a2', (select id from dispositivos.placa where uid = '\x04d10000000002'))) ->> 'motivo', 'etiqueta_a_sustituir_desconocida',
  'ni la etiqueta de otro cliente');
select is((select estado from dispositivos.placa where uid = '\x04d10000000002'), 'activa', 'que sigue intacta');
select is((dispositivos.borde_provision_claves(tests.id('user-admin_tenant-a'), true, '\x04c10000000008', null, null, 'activa')) ->> 'epoca', '1', 'se provisiona la nueva');
select is((dispositivos.borde_provision_confirmar(tests.id('user-admin_tenant-a'), true, (select id from dispositivos.placa where uid = '\x04c10000000008'), tests.sdm('a', '\x04c10000000008', 1, 1))) ->> 'estado', 'activa', 'y se activa');
select is((tests.nfc('supervisor-a', tests.evn(tests.wr('tr-a1'), 'salida', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000008', 1, 2), tests.id('t-nueva')))) ->> 'estado', 'creado', 'la tarjeta nueva ficha');
-- Baja del trabajador: su tarjeta se revoca sola.
update core.trabajador set estado = 'baja' where id = tests.id('tr-a2');
select is((select estado || ':' || motivo_revocacion from dispositivos.placa where uid = '\x04c10000000005'), 'revocada:baja_trabajador', 'la baja del trabajador revoca su tarjeta');
select is((tests.nfc('supervisor-a', tests.evn(tests.wr('tr-a2'), 'entrada', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000005', 1, 2), tests.id('t-baja')))) ->> 'motivo', 'placa_revocada', 'y deja de fichar');
select is((tests.registrar('a', '04c1000000000a', 'tarjeta', null, null, null, 'tr-a2')) ->> 'motivo', 'trabajador_de_baja', 'a una persona de baja no se le da tarjeta');
select ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion = 'revocar_etiqueta') >= 2, 'las revocaciones quedan en la cadena de auditoría (la manual y la de la baja)');
select ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion in ('registrar_etiqueta', 'sustituir_etiqueta', 'revisar_nfc_retenido')) >= 8, 'y los registros, las sustituciones y las revisiones');

-- ===========================================================================================
-- 10. Rondas: una tarjeta personal no sirve de placa de punto
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
reset role;
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'rondas', true) on conflict (tenant_id, modulo) do update set activo = true;
select tests.actuar('admin_tenant', 'a');
select ok(not exists (select 1 from jsonb_array_elements(api.ron_placas()) e where e ->> 'id' in (select id::text from dispositivos.placa where tipo = 'tarjeta')), 'la consola de rondas no ofrece tarjetas personales');
reset role;
select is((select count(*) from pg_trigger where tgname = 'placa_de_sede' and tgrelid = 'ron.punto'::regclass), 1::bigint, 'el punto de ronda tiene el disparador que rechaza tarjetas');
insert into ron.punto (id, tenant_id, sede_id, codigo, nombre, metodo, orden) values (tests.id('punto-1'), tests.id('tenant-a'), tests.id('sede-a1'), 'PC-0001', 'Almacén', 'nfc_sdm', 1);
select throws_ok($$update ron.punto set placa_id = (select id from dispositivos.placa where uid = '\x04c10000000008') where id = '$$ || tests.id('punto-1') || $$'$$, '22023', null,
  'una tarjeta personal no se asigna a un punto de ronda');
select lives_ok($$update ron.punto set placa_id = (select id from dispositivos.placa where uid = '\x04c10000000003') where id = '$$ || tests.id('punto-1') || $$'$$, 'pero una placa de sede sí');

-- ===========================================================================================
-- 11. Aislamiento entre dos clientes
-- ===========================================================================================
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from jsonb_array_elements(api.etiquetas_nfc()) e), 2::bigint, 'B ve solo sus dos etiquetas');
select is((select count(*) from dispositivos.placa), 2::bigint, 'y por RLS solo sus dos filas');
select is((select count(*) from jsonb_array_elements(api.nfc_retenidos()) e), 0::bigint, 'B no ve lo retenido de A');
select is((select count(*) from fich.nfc_retenido), 0::bigint, 'ni la tabla');
select throws_ok(format($$select api.etiqueta_revocar(%L, 'otro')$$, tests.u('p1')), '42501', null, 'B no revoca una etiqueta de A');
select throws_ok(format($$select api.nfc_revisar_retenido(%L, 'admitir')$$, tests.u('rn')), '42501', null, 'ni revisa un evento retenido de A');
select throws_ok(format($$select api.kiosco_tarjetas(%L)$$, tests.id('sede-a1')), '42501', null, 'ni pide las tarjetas de una sede de A');
select is((tests.registrar('b', '04d10000000003', 'tarjeta', null, null, null, 'tr-a1')) ->> 'motivo', 'trabajador_desconocido', 'ni da una tarjeta a una persona de A');
select is((tests.registrar('b', '04d10000000003', 'placa', null, 'sede-a1', null, null)) ->> 'motivo', 'sede_no_valida', 'ni una placa a una sede de A');
select is((tests.nfc('operario-b', tests.evn(tests.wr('tr-b1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 99), tests.id('b-cruz')))) ->> 'motivo', 'placa_no_valida',
  'un trabajador de B no ficha con una placa de A');
select is((tests.nfc('operario-b', tests.evn(tests.wr('tr-b1'), 'entrada', 'nfc_sdm', tests.sdm('b', '\x04d10000000001', 1, 2), tests.id('b-ok')))) ->> 'estado', 'creado', 'y con la suya sí');
select throws_ok(format($$select fich.borde_fichar_nfc(%L, '{}'::jsonb, %L, null, '{}'::jsonb)$$, tests.id('user-operario-b'),
                  tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('b', '\x04d10000000001', 1, 3), tests.id('b-aj'))), '42501', null, 'ni ficha a una persona de A');
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-b') and metodo_declarado = 'nfc_sdm'), 1::bigint, 'el libro de B tiene su único fichaje por placa');
select is((select count(*) from ledger.evento where tenant_id = tests.id('tenant-a') and metodo_declarado in ('nfc_sdm', 'tarjeta_terminal')) > 5, true, 'y el de A, los suyos');
select tests.anonimo();
select throws_ok($$select * from dispositivos.placa$$, '42501', null, 'anon no lee etiquetas');
reset role;

-- ===========================================================================================
-- 12. La puerta de PostgREST sigue sin aceptar etiquetas, y el servicio de confianza las ejecuta con su rol
-- ===========================================================================================
select tests.actuar('operario', 'a');
select is((api.fichar(tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 70), tests.id('v-1')))) ->> 'motivo', 'metodo_no_admitido_por_esta_via',
  'api.fichar sigue rechazando la placa: solo se verifica por la vía firmada');
select is((api.fichar(tests.evn(tests.wr('tr-a1'), 'entrada', 'tarjeta_terminal', tests.sdm('a', '\x04c10000000001', 2, 71), tests.id('v-2')))) ->> 'motivo', 'metodo_no_admitido_por_esta_via', 'ni la tarjeta');
select is((api.fichar(tests.evn(tests.wr('tr-a1'), 'entrada', 'sesion_app', null, tests.id('v-3')))) ->> 'estado', 'creado', 'y el fichaje básico sigue funcionando por api.fichar');
reset role;
grant usage on schema tests to ops_borde;
set local role ops_borde;
select is((fich.borde_fichar_nfc(tests.id('user-operario-a'), '{"aal":"aal1"}'::jsonb, tests.evn(tests.wr('tr-a1'), 'entrada', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 80), tests.id('v-4')), null, '{}'::jsonb)) ->> 'estado',
  'creado', 'el rol del servicio de confianza ejecuta la puerta del fichaje con etiqueta');
select throws_ok($$select fich.fichar_interno(null, '{}', null, '{}', null)$$, '42501', null, 'pero no la lógica interna ni la lectura del libro');
reset role;
select is((select count(*) from ledger.evento where event_id = tests.id('v-4')), 1::bigint, 'el evento del servicio de confianza está en el libro');
-- Segundo factor del rol: si la política de acceso del cliente lo pide, el servicio pide reintentar.
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'salida', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 81), tests.id('v-5')))) ->> 'estado', 'creado', 'sin sesión de Auth la política de acceso no tiene nada que evaluar');
-- La política de acceso del cliente (segundo factor para el operario) rige también por esta puerta, con las claims de la sesión.
insert into acceso.politica (tenant_id, rol, nivel_minimo) values (tests.id('tenant-a'), 'operario', 3);
select is((tests.nfc('operario-a', tests.evn(tests.wr('tr-a1'), 'salida', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 90), tests.id('v-6')))) ->> 'estado', 'creado',
  'sin sesión de Auth no hay nivel que evaluar y la política no se aplica');
select is((fich.borde_fichar_nfc(tests.id('user-operario-a'), jsonb_build_object('aal', 'aal1', 'session_id', tests.id('sesion-1')),
            tests.evn(tests.wr('tr-a1'), 'salida', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 91), tests.id('v-7')), null, '{}'::jsonb)) ->> 'estado', 'reintentar',
  'con una sesión de Auth que no llega al nivel que pide el cliente, el servicio pide reintentar cuando complete el paso');
select is((select count(*) from ledger.evento where event_id = tests.id('v-7')), 0::bigint, 'y no se registra nada ni se consume la lectura');
select is((fich.borde_fichar_nfc(tests.id('user-operario-a'), jsonb_build_object('aal', 'aal2', 'session_id', tests.id('sesion-1')),
            tests.evn(tests.wr('tr-a1'), 'salida', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 91), tests.id('v-7')), null, '{}'::jsonb)) ->> 'estado', 'creado',
  'con el segundo factor completado, el mismo mensaje entra');
select is((fich.borde_fichar_nfc(gen_random_uuid(), '{}'::jsonb, tests.evn(tests.wr('tr-a1'), 'salida', 'nfc_sdm', tests.sdm('a', '\x04c10000000001', 2, 82)), null, '{}'::jsonb)) ->> 'motivo', 'sin_rol_vigente',
  'una cuenta sin rol no ficha');
select is((fich.borde_fichar_nfc(tests.id('user-operario-a'), '{}'::jsonb, '{"no":"valido"}', null, '{}'::jsonb)) ->> 'motivo', 'contenido_no_valido', 'un contenido que no es un evento se rechaza antes de tocar nada');

select * from finish();
rollback;
