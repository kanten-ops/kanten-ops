-- Catálogo de módulos, puertas por módulo y alta de clientes por la plataforma (D-081 a D-087).
-- Cubre: el catálogo y su clave foránea, la fórmula del módulo activo, el alta de un cliente por
-- un superadministrador (camino feliz, rechazos y atomicidad), el encendido y apagado de módulos,
-- la puerta de cada función de entrada con el módulo apagado y encendido, las lecturas con el
-- módulo apagado, el aislamiento entre clientes y los registros de auditoría. Todo es sintético.
-- La migración sobre una base con módulos heredados y las carreras entre dos sesiones no caben
-- en una transacción de pgTAP: las prueba scripts/db-test-modulos.sh.
begin;
select no_plan();
\ir fixtures/nucleo.sql

-- ---------------------------------------------------------------------------------------------
-- Ayudas
-- ---------------------------------------------------------------------------------------------
create table tests.k (n text primary key, v text);
grant select, insert, update on tests.k to public;
grant usage on schema tests to kanten_borde;

create function tests.v(p text) returns text language sql stable security definer as $$ select v from tests.k where n = p $$;
create function tests.t0() returns timestamptz language sql stable as $$ select date_trunc('day', now()) $$;
create function tests.wr(p text) returns uuid language sql stable security definer as $$
  select worker_ref from core.trabajador where id = tests.id(p) $$;
create function tests.nuevo() returns uuid language sql stable security definer as $$ select tests.v('nuevo')::uuid $$;

-- Ejecuta una sentencia con el rol y los claims vigentes y devuelve «ok» o «SQLSTATE: mensaje».
create function tests.intento(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ': ' || sqlerrm;
end $$;

-- Como tests.intento, pero devuelve «SQLSTATE|detalle|hay pista».
create function tests.detalle(p_sql text) returns text language plpgsql as $$
declare v_d text; v_h text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics v_d = pg_exception_detail, v_h = pg_exception_hint;
  return sqlstate || '|' || v_d || '|' || (v_h <> '')::text;
end $$;

-- Verdadero si la sentencia choca con la puerta de un módulo (y no con otra regla).
create function tests.puerta(p_sql text) returns boolean language sql as $$
  select tests.intento(p_sql) like '42501: Módulo no contratado: %' $$;

-- Como la función de borde: rol kanten_borde, sin claims de usuario.
create function tests.borde(p_sql text) returns text language plpgsql as $$
declare r text;
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role kanten_borde;
  r := tests.intento(p_sql);
  reset role;
  return r;
end $$;

-- Como una cuenta cualquiera con los claims que se indiquen (para cuentas fuera de la simulación).
create function tests.con_claims(p_user uuid, p_extra jsonb, p_aal text default 'aal2') returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', (jsonb_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal,
    'exp', extract(epoch from now())::bigint + 3600) || p_extra)::text, true);
  set local role authenticated;
end $$;

-- El administrador del cliente recién dado de alta, con los claims que emite el hook del producto.
create function tests.actuar_nuevo() returns void language plpgsql as $$
declare v jsonb;
begin
  reset role;
  v := app.custom_access_token_hook(jsonb_build_object('user_id', tests.id('user-admin-nuevo'), 'claims',
         jsonb_build_object('sub', tests.id('user-admin-nuevo'), 'role', 'authenticated', 'aal', 'aal2',
                            'exp', extract(epoch from now())::bigint + 3600))) -> 'claims';
  perform set_config('request.jwt.claims', v::text, true);
  set local role authenticated;
end $$;

create function tests.anonimo() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  set local role anon;
end $$;

create function tests.n_aud(p_tenant uuid, p_accion text, p_objeto text default null) returns bigint
language sql security definer as $$
  select count(*) from ledger.auditoria_admin a
   where a.tenant_id = p_tenant and a.accion = p_accion and (p_objeto is null or a.objeto = p_objeto) $$;

create function tests.modulos_de(p_tenant uuid) returns text language sql security definer as $$
  select coalesce(string_agg(m.modulo || '=' || m.activo, ',' order by m.modulo), '') from core.modulo_tenant m where m.tenant_id = p_tenant $$;

-- Cuentas sin rol para las altas de esta prueba.
insert into auth.users (id, email) values
  (tests.id('user-admin-nuevo'), 'admin-nuevo@prueba.invalid'),
  (tests.id('user-admin-otro'), 'admin-otro@prueba.invalid');

-- Un segundo operario en la sede A1 (trabajador tr-a3), para aceptar la oferta del primero.
insert into auth.users (id, email) values (tests.id('user-operario2-a'), 'operario2-a@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
  values (tests.id('user-operario2-a'), tests.id('tenant-a'), 'operario', array[tests.id('sede-a1')]);
update core.trabajador set user_id = tests.id('user-operario2-a') where id = tests.id('tr-a3');

-- ===========================================================================================
-- 1. Catálogo de módulos
-- ===========================================================================================
select is((select c.relrowsecurity from pg_class c where c.oid = 'core.modulo_catalogo'::regclass), true,
  'el catálogo tiene RLS activada');
select is((select count(*) from pg_policy p where p.polrelid = 'core.modulo_catalogo'::regclass and p.polcmd <> 'r'), 0::bigint,
  'y ninguna política de escritura');
select is((select string_agg(modulo || ':' || clase, ',' order by modulo) from core.modulo_catalogo where modulo in ('ausencias','cuadrantes','dispositivo_registrado_obligatorio','ofertas_turno','pases_temporales','placas_nfc')),
  'ausencias:funcional,cuadrantes:funcional,dispositivo_registrado_obligatorio:politica,ofertas_turno:funcional,'
  || 'pases_temporales:funcional,placas_nfc:funcional', 'el catálogo lista los seis módulos que el código entiende');
select is((select coalesce(string_agg(grantee || ':' || privilege_type, ',' order by grantee, privilege_type), '')
             from information_schema.role_table_grants
            where table_schema = 'core' and table_name = 'modulo_catalogo' and grantee <> 'postgres'),
  'authenticated:SELECT', 'la API solo tiene lectura del catálogo, y solo con sesión');
select is((select convalidated from pg_constraint where conname = 'modulo_tenant_modulo_fk'), true,
  'la clave foránea de modulo_tenant queda validada');
select is(plataforma.migrar_modulos_heredados(), '{"clientes_cambiados": 0, "filas_dadas_de_baja": 0}'::jsonb,
  'la conversión de módulos heredados no encuentra nada que cambiar en una base ya migrada');
select is((select count(*) from ledger.auditoria_admin where accion = 'plataforma.migrar_modulos'), 0::bigint, 'ni anota nada');
select is((select prosrc ~ 'core\.modulo_tenant' or prosrc !~ 'app\.modulo_activo_en\(v_tenant, ''dispositivo_registrado_obligatorio''\)'
             from pg_proc where oid = 'ledger.ingerir_evento(text, bytea, text)'::regprocedure), false,
  'la vía sin firma consulta dispositivo_registrado_obligatorio por la fórmula única, no por la tabla');
select is((select coalesce(string_agg(n.nspname || '.' || p.proname, ','), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('l1', 'l4', 'dispositivos', 'ledger', 'plataforma') and p.prosrc ~ 'core\.modulo_tenant'
              and p.proname not in ('fijar_modulo', 'alta_cliente', 'migrar_modulos_heredados')),
  '', 'ninguna función del producto lee la tabla de módulos por su cuenta');
select throws_ok($$insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'inventado', true)$$,
  '23503', null, 'ni el propietario da a un cliente un módulo fuera del catálogo');
select throws_ok($$update core.modulo_tenant set modulo = 'turnos' where tenant_id = tests.id('tenant-a') and modulo = 'cuadrantes'$$,
  '23503', null, 'ni renombra uno existente a un nombre libre');
select throws_ok($$delete from core.modulo_catalogo where modulo = 'cuadrantes'$$, '23503', null,
  'un módulo en uso no se borra del catálogo');

-- Todas las sesiones leen la misma lista; nadie la escribe por la API.
select tests.actuar('operario', 'a');
select is((select count(*) from core.modulo_catalogo where modulo in ('ausencias','cuadrantes','dispositivo_registrado_obligatorio','ofertas_turno','pases_temporales','placas_nfc')), 6::bigint, 'el operario de A lee el catálogo');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from core.modulo_catalogo where modulo in ('ausencias','cuadrantes','dispositivo_registrado_obligatorio','ofertas_turno','pases_temporales','placas_nfc')), 6::bigint, 'el administrador de B lee el mismo catálogo');
select throws_ok($$insert into core.modulo_catalogo (modulo, nombre, descripcion, clase) values ('propio', 'x', 'x', 'funcional')$$,
  '42501', null, 'un administrador de cliente no añade módulos al catálogo');
select throws_ok($$update core.modulo_catalogo set clase = 'politica'$$, '42501', null, 'ni los cambia');
select throws_ok($$delete from core.modulo_catalogo$$, '42501', null, 'ni los borra');
select tests.actuar('superadmin', 'a');
select is((select count(*) from core.modulo_catalogo where modulo in ('ausencias','cuadrantes','dispositivo_registrado_obligatorio','ofertas_turno','pases_temporales','placas_nfc')), 6::bigint, 'el superadministrador lee el catálogo');
select throws_ok($$insert into core.modulo_catalogo (modulo, nombre, descripcion, clase) values ('propio', 'x', 'x', 'funcional')$$,
  '42501', null, 'y tampoco lo escribe por la API: el catálogo cambia con una migración');
select tests.anonimo();
select throws_ok($$select count(*) from core.modulo_catalogo$$, '42501', null, 'sin sesión no se lee el catálogo');
reset role;

-- Las puertas que hay en el código: exactamente estas funciones, y todas nombran un módulo funcional.
select is(
  (select string_agg(n.nspname || '.' || p.proname, ',' order by n.nspname, p.proname)
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('l1', 'l4', 'dispositivos', 'ledger', 'core') and p.prosrc ~ 'app\.exigir_modulo(_en)?\('),
  'dispositivos.borde_provision_claves,dispositivos.borde_provision_confirmar,dispositivos.cambiar_estado_placa,'
  || 'l1.emitir_pase,l4.aceptar_oferta,l4.asignar_saldo,l4.crear_cuadrante,l4.decidir_ausencia,l4.decidir_oferta,'
  || 'l4.ofrecer_turno,l4.poner_celda,l4.publicar_cuadrante,l4.quitar_celda,l4.registrar_adjunto,l4.solicitar_ausencia',
  'las quince funciones de entrada con puerta, y ninguna más');
select is(
  (select coalesce(string_agg(distinct m[1], ','), '')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
          lateral regexp_matches(p.prosrc, 'app\.exigir_modulo(?:_en)?\((?:[a-z_.]+, )?''([^'']*)''\)', 'g') m
    where n.nspname in ('l1', 'l4', 'dispositivos', 'ledger', 'core')
      and not exists (select 1 from core.modulo_catalogo c where c.modulo = m[1] and c.clase = 'funcional')),
  '', 'toda puerta nombra un módulo funcional del catálogo');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('l1', 'l4', 'dispositivos') and p.prosrc ~ 'app\.exigir_modulo(_en)?\('
      and (not p.prosecdef or not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c = 'search_path=pg_catalog, pg_temp'))),
  0::bigint, 'las funciones con puerta siguen siendo SECURITY DEFINER con la ruta de búsqueda fija');
select is(
  (select coalesce(string_agg(n.nspname || '.' || p.proname, ','), '')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'plataforma' or (n.nspname = 'app' and p.proname like '%modulo%'))
      and (not p.prosecdef or not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c = 'search_path=pg_catalog, pg_temp'))),
  '', 'las funciones nuevas son SECURITY DEFINER con la ruta de búsqueda fija');
select is(
  (select coalesce(string_agg(n.nspname || '.' || p.proname, ',' order by n.nspname, p.proname), '')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'plataforma' or (n.nspname = 'app' and p.proname like '%modulo%'))
      and has_function_privilege('authenticated', p.oid, 'execute')),
  'app.modulo_activo,plataforma.activar_modulo,plataforma.alta_cliente,plataforma.desactivar_modulo',
  'la API solo ejecuta la consulta del módulo y las tres operaciones de plataforma');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'plataforma' or (n.nspname = 'app' and p.proname like '%modulo%'))
      and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute')
           or has_function_privilege('service_role', p.oid, 'execute'))),
  0::bigint, 'ni anon, ni PUBLIC, ni el rol de servicio ejecutan ninguna');
select is(has_schema_privilege('anon', 'plataforma', 'usage'), false, 'anon no entra en el esquema plataforma');

-- ===========================================================================================
-- 2. Fórmula del módulo activo
-- ===========================================================================================
select tests.actuar('operario', 'a');
select is(app.modulo_activo('cuadrantes'), true, 'A tiene cuadrantes');
select is(app.modulo_activo('dispositivo_registrado_obligatorio'), false, 'sin fila, el módulo está apagado');
select is(app.modulo_activo('inventado'), false, 'un nombre fuera del catálogo está apagado');
select is(app.modulo_activo(null), false, 'y un nombre nulo también');
select throws_ok($$select app.modulo_activo_en(tests.id('tenant-b'), 'cuadrantes')$$, '42501', null,
  'la API no pregunta por el módulo de otro cliente: la variante con cliente es interna');
select throws_ok($$select app.exigir_modulo('cuadrantes')$$, '42501', null, 'la puerta es interna');
select throws_ok($$select app.exigir_modulo_en(tests.id('tenant-a'), 'cuadrantes')$$, '42501', null, 'y su variante con cliente también');
select tests.actuar('superadmin', 'a');
select is(app.modulo_activo('cuadrantes'), false, 'sin cliente en el claim no hay módulo activo');
select tests.sin_sesion();
select is(app.modulo_activo('cuadrantes'), false, 'sin claims tampoco');
select tests.actuar('operario', 'a', 'aal2', extract(epoch from now())::bigint - 10);
select is(app.modulo_activo('cuadrantes'), false, 'ni con el token caducado');
select tests.anonimo();
select throws_ok($$select app.modulo_activo('cuadrantes')$$, '42501', null, 'anon no ejecuta la consulta');
reset role;
select throws_ok($$select app.exigir_modulo_en(tests.id('tenant-a'), 'dispositivo_registrado_obligatorio')$$,
  '42501', 'Módulo no contratado: dispositivo_registrado_obligatorio', 'el error de la puerta lleva el nombre del módulo');
select is((select tests.intento($$select app.exigir_modulo_en(null, 'cuadrantes')$$)),
  '42501: Módulo no contratado: cuadrantes', 'sin cliente la puerta falla cerrada');
select lives_ok($$select app.exigir_modulo_en(tests.id('tenant-a'), 'cuadrantes')$$, 'con el módulo activo la puerta deja pasar');

-- ===========================================================================================
-- 3. Alta de un cliente
-- ===========================================================================================
create function tests.alta_sql(p_cuenta text default 'user-admin-nuevo', p_modulos text default 'array[''cuadrantes'', ''ausencias'']')
returns text language sql as $$
  select format($f$select plataforma.alta_cliente('Empresa simulada C', %L, 'tos-2026-12', 'CONTRATO-0001', %s)$f$, tests.id(p_cuenta), p_modulos) $$;
grant execute on function tests.alta_sql(text, text) to public;
create function tests.alta_txt(p_nombre text, p_tos text, p_ref text) returns text language sql as $$
  select tests.intento(format('select plataforma.alta_cliente(%L, %L, %L, %L)', p_nombre, tests.id('user-admin-nuevo'), p_tos, p_ref)) $$;

-- Quién no puede.
select tests.actuar('admin_tenant', 'a');
select throws_ok(tests.alta_sql(), '42501', 'Solo un superadministrador de plataforma con segundo factor',
  'un administrador de cliente no da de alta clientes');
select tests.actuar('supervisor', 'a');
select throws_ok(tests.alta_sql(), '42501', null, 'ni un supervisor');
select tests.actuar('dispatcher', 'b');
select throws_ok(tests.alta_sql(), '42501', null, 'ni un dispatcher');
select tests.actuar('operario', 'b');
select throws_ok(tests.alta_sql(), '42501', null, 'ni un operario');
select tests.actuar('superadmin', 'a', 'aal1');
select throws_ok(tests.alta_sql(), '42501', 'Solo un superadministrador de plataforma con segundo factor',
  'ni el superadministrador sin segundo factor');
select tests.actuar('superadmin', 'a', 'aal2', extract(epoch from now())::bigint - 10);
select throws_ok(tests.alta_sql(), '42501', null, 'ni con el token caducado');
select tests.sin_sesion();
select throws_ok(tests.alta_sql(), '42501', null, 'ni una sesión sin claims');
select tests.con_claims(tests.id('user-huerfano'), '{"kanten_rol": "superadmin"}');
select throws_ok(tests.alta_sql(), '42501', 'Solo un superadministrador de plataforma con segundo factor',
  'un claim de superadministrador sin fila en la tabla de roles no basta');
select tests.con_claims(tests.id('user-admin_tenant-a'), '{"kanten_rol": "superadmin"}');
select throws_ok(tests.alta_sql(), '42501', null, 'ni el de un administrador de cliente que se declara superadministrador');
select tests.con_claims(tests.id('user-superadmin'), jsonb_build_object('kanten_rol', 'superadmin', 'kanten_tenant_id', tests.id('tenant-a')));
select throws_ok(tests.alta_sql(), '42501', null, 'ni un superadministrador con un cliente en el claim');
select tests.con_claims(tests.id('user-superadmin'), '{}');
select throws_ok(tests.alta_sql(), '42501', 'Solo un superadministrador de plataforma con segundo factor',
  'ni la cuenta del superadministrador con un token sin el rol en el claim');
select tests.anonimo();
select throws_ok(tests.alta_sql(), '42501', null, 'anon no da de alta clientes');
reset role;
select is((select count(*) from core.tenant), 2::bigint, 'ningún intento rechazado creó un cliente');

-- Rechazos por datos, como superadministrador. Ninguno deja nada a medias.
select tests.actuar('superadmin', 'a');
select throws_ok(tests.alta_sql('user-admin-nuevo', 'array[''cuadrantes'', ''inventado'']'), '22023',
  'Módulos fuera del catálogo: inventado', 'un módulo fuera del catálogo rechaza el alta entera');
select throws_ok(tests.alta_sql('user-admin-nuevo', 'array[''cuadrantes'', null]'), '22023', null, 'y una lista con nulos');
select throws_ok(tests.alta_sql('user-no-existe'), '22023', 'La cuenta del administrador no existe',
  'la cuenta del administrador tiene que existir');
select throws_ok(tests.alta_sql('user-operario-a'), '23505', 'La cuenta del administrador ya tiene un rol',
  'una cuenta con rol en otro cliente no se reutiliza');
select throws_ok(tests.alta_sql('user-superadmin'), '23505', null, 'ni la de un superadministrador');
select throws_ok(format($$select plataforma.alta_cliente('  ', %L, 'tos-2026-12', 'CONTRATO-0001')$$, tests.id('user-admin-nuevo')),
  '22023', null, 'el nombre no puede estar vacío');
select throws_ok(format($$select plataforma.alta_cliente('C', %L, ' ', 'CONTRATO-0001')$$, tests.id('user-admin-nuevo')),
  '22023', null, 'ni la versión de las condiciones');
select throws_ok(format($$select plataforma.alta_cliente('C', %L, 'tos-2026-12', 'x')$$, tests.id('user-admin-nuevo')),
  '22023', null, 'ni faltar la referencia del contrato');
select throws_ok(format($$select plataforma.alta_cliente('C', %L, 'tos-2026-12', 'CONTRATO-0001', '{}', 'es')$$, tests.id('user-admin-nuevo')),
  '22023', null, 'ni un país mal formado');
select throws_ok($$select plataforma.alta_cliente('C', null, 'tos-2026-12', 'CONTRATO-0001')$$, '22023', null, 'ni faltar la cuenta');
-- Texto que va a quedar guardado: sin caracteres de control, de formato ni de dirección.
select is(tests.alta_txt(E'\t\n\t', 'tos-2026-12', 'CONTRATO-0001'), '22023: Nombre de cliente: texto no válido', 'un nombre hecho de tabuladores y saltos se rechaza');
select is(tests.alta_txt(E'Empresa\nsimulada', 'tos-2026-12', 'CONTRATO-0001'), '22023: Nombre de cliente: texto no válido', 'y uno con un salto de línea dentro');
select is(tests.alta_txt(E'Empresa\x07', 'tos-2026-12', 'CONTRATO-0001'), '22023: Nombre de cliente: texto no válido', 'y uno con un carácter de control');
select is(tests.alta_txt(U&'Empresa \202Eadalumis', 'tos-2026-12', 'CONTRATO-0001'), '22023: Nombre de cliente: texto no válido', 'y uno con una marca de dirección (U+202E)');
select is(tests.alta_txt(U&'Empresa\200Bsimulada', 'tos-2026-12', 'CONTRATO-0001'), '22023: Nombre de cliente: texto no válido', 'y uno con un espacio de anchura cero');
select is(tests.alta_txt(U&'\00A0\00A0\00A0', 'tos-2026-12', 'CONTRATO-0001'), '22023: Nombre de cliente: texto no válido', 'y uno hecho de espacios duros');
select is(tests.alta_txt('Empresa simulada C', 'tos-2026-12', E'\t\t\t'), '22023: Referencia del alta: texto no válido', 'una referencia hecha de tabuladores se rechaza');
select is(tests.alta_txt('Empresa simulada C', 'tos-2026-12', E'  a\t '), '22023: Referencia del alta: texto no válido', 'y una con un tabulador dentro');
select is(tests.alta_txt('Empresa simulada C', 'tos-2026-12', '  ab  '), '22023: Referencia del alta: texto no válido', 'y una que recortada no llega a tres caracteres');
select is(tests.alta_txt('Empresa simulada C', E'tos\n2026', 'CONTRATO-0001'), '22023: Versión de las condiciones de servicio: texto no válido',
  'y una versión de condiciones con un salto');
select is(tests.alta_txt(repeat('x', 201), 'tos-2026-12', 'CONTRATO-0001'), '22023: Nombre de cliente: texto no válido', 'y un nombre demasiado largo');
select throws_ok(format($$select plataforma.alta_cliente('C', %L, 'tos-2026-12', 'CONTRATO-0001', array[array['cuadrantes'], array['ausencias']])$$,
  tests.id('user-admin-nuevo')), '22023', 'Lista de módulos mal formada', 'una lista de módulos en dos dimensiones se rechaza como dato no válido');
reset role;
select is((select count(*) from core.tenant), 2::bigint, 'los rechazos por datos no dejan ningún cliente');
select is((select count(*) from core.rol_usuario where user_id = tests.id('user-admin-nuevo')), 0::bigint, 'ni ningún rol');

-- Camino feliz.
select tests.actuar('superadmin', 'a');
insert into tests.k values ('alta', (plataforma.alta_cliente('  Empresa simulada C ', tests.id('user-admin-nuevo'), '  tos-2026-12 ',
  ' CONTRATO-0001  ', array['cuadrantes', 'ausencias', 'cuadrantes']))::text);
insert into tests.k values ('nuevo', tests.v('alta')::jsonb ->> 'tenant_id');
select is(tests.v('alta')::jsonb ->> 'estado', 'creado', 'el superadministrador con segundo factor da de alta el cliente');
select is(tests.v('alta')::jsonb -> 'modulos', '["ausencias", "cuadrantes"]'::jsonb, 'con sus módulos, sin repetidos');
-- El superadministrador no lee datos del cliente que acaba de crear: sigue haciendo falta sesión de soporte.
select is((select count(*) from core.tenant), 0::bigint, 'el alta no da al superadministrador lectura del cliente');
select is((select count(*) from core.modulo_tenant), 0::bigint, 'ni de sus módulos');
select is((select count(*) from core.aceptacion_tos), 0::bigint, 'ni de su aceptación');
reset role;
select is((select nombre || '|' || pais from core.tenant where id = tests.nuevo()), 'Empresa simulada C|ES', 'el cliente existe, con el nombre recortado');
select is((select rol::text || '|' || cardinality(sedes) from core.rol_usuario where user_id = tests.id('user-admin-nuevo') and tenant_id = tests.nuevo()),
  'admin_tenant|0', 'su primer administrador tiene el rol admin_tenant');
select is((select version || '|' || (aceptada_por = tests.id('user-admin-nuevo')) from core.aceptacion_tos where tenant_id = tests.nuevo()),
  'tos-2026-12|true', 'la aceptación de las condiciones queda registrada a nombre del administrador, con la versión recortada');
select is((select referencia from plataforma.alta where tenant_id = tests.nuevo()), 'CONTRATO-0001', 'y la referencia del alta queda guardada, recortada');
select is((select count(*) from plataforma.alta), 1::bigint, 'una sola alta registrada');
select is((select count(*) from core.aceptacion_tos where tenant_id = tests.nuevo() and aceptada_en > now() - interval '1 minute'), 1::bigint,
  'con el instante que fija el servidor');
select is(tests.modulos_de(tests.nuevo()), 'ausencias=true,cuadrantes=true', 'y los módulos pedidos quedan activos');
select is((select count(*) from core.tenant), 3::bigint, 'se creó exactamente un cliente');

-- Auditoría del alta.
select is(tests.n_aud(tests.nuevo(), 'plataforma.alta_cliente', 'core.tenant:' || tests.nuevo()), 1::bigint, 'el alta queda en la auditoría del cliente');
select is(tests.n_aud(tests.nuevo(), 'insert', 'core.rol_usuario'), 1::bigint, 'junto con el alta del rol');
select is(tests.n_aud(tests.nuevo(), 'insert', 'core.modulo_tenant'), 2::bigint, 'y la de cada módulo');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.nuevo()
            and actor = ledger.seudonimo_autor(tests.nuevo(), tests.id('user-superadmin'), false)), 4::bigint,
  'las cuatro anotaciones llevan el seudónimo del superadministrador que actuó');
select is((select (despues::jsonb ->> 'referencia') || '|' || (despues::jsonb ->> 'tos_version') || '|' || (despues::jsonb ->> 'tos_anotada_por')
                  || '|' || (despues::jsonb -> 'modulos')::text
             from ledger.auditoria_admin where tenant_id = tests.nuevo() and accion = 'plataforma.alta_cliente'),
  'CONTRATO-0001|tos-2026-12|plataforma|["ausencias", "cuadrantes"]', 'con la referencia, la versión aceptada, quién la anotó y los módulos');
select is((select despues::jsonb ->> 'admin' from ledger.auditoria_admin where tenant_id = tests.nuevo() and accion = 'plataforma.alta_cliente'),
  ledger.seudonimo_autor(tests.nuevo(), tests.id('user-admin-nuevo'), false)::text, 'el administrador figura por su seudónimo');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.nuevo()
            and (coalesce(antes, '') || coalesce(despues, '')) ~ (tests.id('user-admin-nuevo')::text || '|' || tests.id('user-superadmin')::text)),
  0::bigint, 'ninguna anotación guarda una cuenta en claro');
select is((ledger.verificar_auditoria(tests.nuevo())) ->> 'ok', 'true', 'la cadena de auditoría del cliente nuevo verifica');
select is((ledger.verificar_auditoria(tests.nuevo())) ->> 'n_registros', '4', 'con sus cuatro registros');

-- Una referencia de contrato da de alta un solo cliente, y una cuenta administra uno solo.
select tests.actuar('superadmin', 'a');
select throws_ok(tests.alta_sql('user-admin-otro'), '23505', 'Ya hay un cliente dado de alta con la referencia CONTRATO-0001',
  'repetir el alta con la misma referencia desde otra cuenta se rechaza');
select throws_ok(format($$select plataforma.alta_cliente('Otro nombre', %L, 'tos-2026-12', '  contrato-0001 ')$$, tests.id('user-admin-otro')),
  '23505', 'Ya hay un cliente dado de alta con la referencia contrato-0001', 'también con otro nombre y la referencia en minúsculas');
select is(tests.detalle(tests.alta_sql('user-admin-otro')), '23505|referencia_de_alta_repetida|false', 'con un detalle que el cliente reconoce');
select throws_ok(format($$select plataforma.alta_cliente('Empresa simulada C', %L, 'tos-2026-12', 'CONTRATO-0001-BIS')$$, tests.id('user-admin-nuevo')),
  '23505', 'La cuenta del administrador ya tiene un rol', 'y con otra referencia, la misma cuenta no administra dos clientes');
reset role;
select is((select count(*) from core.tenant), 3::bigint, 'ninguna repetición creó otro cliente');
select is((select count(*) from core.rol_usuario where user_id = tests.id('user-admin-otro')), 0::bigint, 'ni dio rol a la otra cuenta');
select throws_ok($$update plataforma.alta set referencia = 'OTRA'$$, '42501', null, 'el registro de altas es de solo inserción');
select throws_ok($$delete from plataforma.alta$$, '42501', null, 'y no se borra');
select tests.actuar('superadmin', 'a');
insert into tests.k values ('otro', (plataforma.alta_cliente('Empresa simulada D', tests.id('user-admin-otro'), 'tos-2026-12', 'CONTRATO-0002'))::text);
select is(tests.v('otro')::jsonb -> 'modulos', '[]'::jsonb, 'un cliente se puede dar de alta sin módulos: la presencia es la base');
reset role;
select is(tests.modulos_de((tests.v('otro')::jsonb ->> 'tenant_id')::uuid), '', 'y no nace con ninguno activo');

-- El administrador nuevo entra con los claims del hook y trabaja dentro de su cliente.
select tests.actuar_nuevo();
select is(app.current_tenant_id(), tests.nuevo(), 'el hook emite el cliente nuevo en el claim de su administrador');
select is((select count(*) from core.tenant), 1::bigint, 've su cliente y ningún otro');
select is((select count(*) from core.modulo_tenant), 2::bigint, 've sus dos módulos');
select is((select count(*) from core.modulo_tenant where tenant_id <> tests.nuevo()), 0::bigint, 'y ninguno de otro cliente');
select is((select count(*) from core.aceptacion_tos), 1::bigint, 've su aceptación de las condiciones');
select is(app.modulo_activo('cuadrantes'), true, 'tiene cuadrantes');
select is(app.modulo_activo('pases_temporales'), false, 'no tiene pases temporales');
insert into core.sede (id, tenant_id, nombre) values (tests.id('sede-c1'), tests.nuevo(), 'Sede C1');
insert into tests.k values ('cc', l4.crear_cuadrante(tests.id('sede-c1'), current_date, current_date + 7)::text);
select isnt(tests.v('cc'), null, 'crea un cuadrante: el módulo contratado funciona desde el alta');
select throws_ok(format($$select l1.emitir_pase(%L, 4, 'refuerzo')$$, tests.id('sede-c1')), '42501', 'Módulo no contratado: pases_temporales',
  'y el módulo no contratado está cerrado');
select throws_ok(format($$select l4.ofrecer_turno(%L, 'cesion')$$, gen_random_uuid()), '42501', 'Módulo no contratado: ofertas_turno',
  'cada módulo se contrata por separado: cuadrantes no abre las ofertas');
reset role;

-- ===========================================================================================
-- 4. Encender y apagar módulos
-- ===========================================================================================
-- Quién no puede.
select tests.actuar('admin_tenant', 'a');
select throws_ok(format($$select plataforma.activar_modulo(%L, 'dispositivo_registrado_obligatorio', 'TICKET-1')$$, tests.id('tenant-a')),
  '42501', 'Solo un superadministrador de plataforma con segundo factor', 'un administrador no se enciende un módulo a sí mismo');
select throws_ok(format($$select plataforma.desactivar_modulo(%L, 'cuadrantes', 'TICKET-1')$$, tests.id('tenant-b')),
  '42501', null, 'ni apaga el de otro cliente');
select throws_ok(format($$select plataforma.fijar_modulo(%L, 'cuadrantes', true, 'TICKET-1')$$, tests.id('tenant-a')),
  '42501', null, 'ni llega a la función interna');
select throws_ok($$insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'dispositivo_registrado_obligatorio', true)$$,
  '42501', null, 'ni inserta la fila a mano, aunque el nombre sea del catálogo');
select throws_ok($$update core.modulo_tenant set activo = false where modulo = 'cuadrantes'$$, '42501', null, 'ni la cambia');
select throws_ok($$delete from core.modulo_tenant$$, '42501', null, 'ni la borra');
select tests.actuar_nuevo();
select throws_ok(format($$select plataforma.activar_modulo(%L, 'pases_temporales', 'TICKET-1')$$, tests.nuevo()),
  '42501', null, 'el administrador recién dado de alta tampoco amplía sus módulos');
select tests.actuar('operario', 'a');
select throws_ok(format($$select plataforma.activar_modulo(%L, 'cuadrantes', 'TICKET-1')$$, tests.id('tenant-a')), '42501', null, 'ni un operario');
select tests.actuar('superadmin', 'a', 'aal1');
select throws_ok(format($$select plataforma.desactivar_modulo(%L, 'cuadrantes', 'TICKET-1')$$, tests.id('tenant-a')),
  '42501', null, 'ni el superadministrador sin segundo factor');
select tests.con_claims(tests.id('user-huerfano'), '{"kanten_rol": "superadmin"}');
select throws_ok(format($$select plataforma.desactivar_modulo(%L, 'cuadrantes', 'TICKET-1')$$, tests.id('tenant-a')),
  '42501', null, 'ni un claim de superadministrador sin fila de rol');
select tests.anonimo();
select throws_ok(format($$select plataforma.activar_modulo(%L, 'cuadrantes', 'TICKET-1')$$, tests.id('tenant-a')), '42501', null, 'ni anon');
select throws_ok(format($$select plataforma.desactivar_modulo(%L, 'cuadrantes', 'TICKET-1')$$, tests.id('tenant-a')), '42501', null, 'en ninguno de los dos sentidos');
reset role;
select is(tests.modulos_de(tests.id('tenant-a')), 'ausencias=true,cuadrantes=true,ofertas_turno=true,pases_temporales=true,placas_nfc=true',
  'ningún intento rechazado cambió los módulos de A');
select is(tests.n_aud(tests.id('tenant-a'), 'plataforma.activar_modulo') + tests.n_aud(tests.id('tenant-a'), 'plataforma.desactivar_modulo'),
  0::bigint, 'ni dejó anotaciones de plataforma');

-- Rechazos por datos.
select tests.actuar('superadmin', 'a');
select throws_ok(format($$select plataforma.activar_modulo(%L, 'inventado', 'TICKET-1')$$, tests.id('tenant-a')), '22023',
  'Módulo fuera del catálogo: inventado', 'no se enciende un módulo fuera del catálogo');
select throws_ok(format($$select plataforma.activar_modulo(%L, null, 'TICKET-1')$$, tests.id('tenant-a')), '22023', null, 'ni uno nulo');
select throws_ok(format($$select plataforma.activar_modulo(%L, 'cuadrantes', 'TICKET-1')$$, gen_random_uuid()), '23503', null,
  'ni para un cliente que no existe');
select throws_ok($$select plataforma.activar_modulo(null, 'cuadrantes', 'TICKET-1')$$, '22023', null, 'ni sin cliente');
select throws_ok(format($$select plataforma.desactivar_modulo(%L, 'cuadrantes', ' ')$$, tests.id('tenant-a')), '22023', null,
  'ni sin la referencia del cambio');
select throws_ok(format($$select plataforma.desactivar_modulo(%L, 'cuadrantes', E'\t\t\t\t')$$, tests.id('tenant-a')), '22023',
  'Referencia del cambio: texto no válido', 'ni con una referencia hecha de tabuladores');
select throws_ok(format($$select plataforma.activar_modulo(%L, 'cuadrantes', U&'TICKET\202E1')$$, tests.id('tenant-a')), '22023', null,
  'ni con una marca de dirección');

-- Camino feliz sobre el cliente nuevo.
select is((plataforma.activar_modulo(tests.nuevo(), 'pases_temporales', 'AMPLIACION-7')) ->> 'estado', 'activado', 'el superadministrador enciende un módulo nuevo');
select is((plataforma.activar_modulo(tests.nuevo(), 'pases_temporales', 'AMPLIACION-7')) ->> 'estado', 'sin_cambio', 'repetirlo no cambia nada');
select is((plataforma.desactivar_modulo(tests.nuevo(), 'ausencias', 'BAJA-3')) ->> 'estado', 'desactivado', 'y apaga uno contratado');
select is((plataforma.desactivar_modulo(tests.nuevo(), 'placas_nfc', 'BAJA-3')) ->> 'estado', 'sin_cambio', 'apagar uno que nunca tuvo lo deja apagado');
select is((plataforma.activar_modulo(tests.nuevo(), 'dispositivo_registrado_obligatorio', 'POLITICA-1')) ->> 'activo', 'true',
  'el módulo de política también se enciende por aquí');
reset role;
select is(tests.modulos_de(tests.nuevo()),
  'ausencias=false,cuadrantes=true,dispositivo_registrado_obligatorio=true,pases_temporales=true,placas_nfc=false',
  'el estado de los módulos del cliente nuevo es el pedido');
select is(tests.n_aud(tests.nuevo(), 'plataforma.activar_modulo'), 3::bigint, 'cada encendido queda en la auditoría, también el que no cambió nada');
select is(tests.n_aud(tests.nuevo(), 'plataforma.desactivar_modulo'), 2::bigint, 'y cada apagado');
select is((select antes || ' -> ' || despues from ledger.auditoria_admin
            where tenant_id = tests.nuevo() and accion = 'plataforma.desactivar_modulo' and objeto = 'core.modulo_tenant:ausencias'),
  '{"activo": true} -> {"activo": false, "referencia": "BAJA-3"}', 'con el antes, el después y la referencia');
select is(tests.n_aud(tests.nuevo(), 'update', 'core.modulo_tenant'), 1::bigint, 'el disparador de core anota además el cambio de fila');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.nuevo() and accion like 'plataforma.%modulo'
            and actor is distinct from ledger.seudonimo_autor(tests.nuevo(), tests.id('user-superadmin'), false)), 0::bigint,
  'todas con el seudónimo del superadministrador');
select is((ledger.verificar_auditoria(tests.nuevo())) ->> 'ok', 'true', 'la cadena de auditoría sigue verificando');
select is(tests.modulos_de(tests.id('tenant-b')), 'ausencias=true,cuadrantes=true,ofertas_turno=true,pases_temporales=true,placas_nfc=true',
  'los cambios de un cliente no tocan los módulos de otro');
select tests.actuar_nuevo();
select lives_ok(format($$select l1.emitir_pase(%L, 4, 'refuerzo')$$, tests.id('sede-c1')), 'el módulo recién encendido funciona en la misma sesión');
select throws_ok(format($$select l4.asignar_saldo(%L, 'vacaciones', 1)$$, gen_random_uuid()), '42501', 'Módulo no contratado: ausencias',
  'y el recién apagado se cierra');
reset role;

-- ===========================================================================================
-- 5. Puertas: preparación en A con todos los módulos encendidos
-- ===========================================================================================
select tests.actuar('supervisor', 'a');
insert into tests.k values ('c1', l4.crear_cuadrante(tests.id('sede-a1'), current_date, current_date + 20)::text);
insert into tests.k values ('celda1', l4.poner_celda(tests.v('c1')::uuid, tests.wr('tr-a1'),
  tests.t0() + interval '5 days 8 hours', tests.t0() + interval '5 days 16 hours')::text);
insert into tests.k values ('celda2', l4.poner_celda(tests.v('c1')::uuid, tests.wr('tr-a1'),
  tests.t0() + interval '9 days 8 hours', tests.t0() + interval '9 days 16 hours')::text);
select is((l4.publicar_cuadrante(tests.v('c1')::uuid)) ->> 'numero', '1', 'A publica un cuadrante con el módulo encendido');
insert into tests.k values ('celda3', l4.poner_celda(tests.v('c1')::uuid, tests.wr('tr-a1'),
  tests.t0() + interval '15 days 8 hours', tests.t0() + interval '15 days 16 hours')::text);
reset role;
insert into tests.k select 'turno1', turno_ref::text from l4.turno_asignado
 where tenant_id = tests.id('tenant-a') and inicio = tests.t0() + interval '5 days 8 hours';
insert into tests.k select 'turno2', turno_ref::text from l4.turno_asignado
 where tenant_id = tests.id('tenant-a') and inicio = tests.t0() + interval '9 days 8 hours';
select tests.actuar('operario', 'a');
insert into tests.k values ('o1', l4.ofrecer_turno(tests.v('turno1')::uuid, 'cesion')::text);
select is(tests.v('o1')::jsonb ->> 'estado', 'ofrecida', 'el operario ofrece un turno');
insert into tests.k values ('s1', l4.solicitar_ausencia(tests.wr('tr-a1'), 'solicitada', 'vacaciones',
  (current_date + 30), (current_date + 31))::text);
select is(tests.v('s1')::jsonb ->> 'estado', 'solicitada', 'y solicita una ausencia');
select tests.actuar('admin_tenant', 'a');
select is((l4.asignar_saldo(tests.wr('tr-a1'), 'vacaciones', 10)) ->> 'estado', 'asignado', 'el administrador asigna saldo');
insert into tests.k values ('b1', l4.solicitar_ausencia(tests.wr('tr-a1'), 'registrada', 'baja', current_date, current_date + 2)::text);
insert into tests.k values ('adj', l4.registrar_adjunto((tests.v('b1')::jsonb ->> 'id')::uuid, sha256('justificante'::bytea),
  tests.id('tenant-a') || '/ausencias/a1/b1.enc')::text);
insert into tests.k values ('p1', l1.emitir_pase(tests.id('sede-a1'), 8, 'suplencia_urgente')::text);
select is(tests.v('p1')::jsonb ->> 'estado', 'emitido', 'y emite un pase');
reset role;
-- Placas: una provisionada por la vía del borde y otra puesta en reserva para la prueba.
select set_config('kanten.kek_sdm', repeat('00', 32), true);
insert into tests.k values ('prov', tests.borde(format($$insert into tests.k values ('prov_r',
  dispositivos.borde_provision_claves(%L, true, '\x04c10000000001', %L)::text)$$, tests.id('user-admin_tenant-a'), tests.id('sede-a1'))));
select is(tests.v('prov'), 'ok', 'el borde provisiona una placa de A con el módulo encendido');
insert into tests.k values ('placa1', tests.v('prov_r')::jsonb ->> 'placa_id');
insert into tests.k values ('placa2', gen_random_uuid()::text), ('placa3', gen_random_uuid()::text);
set local session_replication_role = replica;
insert into dispositivos.placa (id, tenant_id, uid, sede_id, version_maestra, estado, estado_tras_provision)
select tests.v('placa2')::uuid, tests.id('tenant-a'), '\x04c10000000002', tests.id('sede-a1'), version_maestra, 'reserva', 'reserva'
  from dispositivos.placa where id = tests.v('placa1')::uuid;
insert into dispositivos.placa (id, tenant_id, uid, sede_id, version_maestra, estado, estado_tras_provision)
select tests.v('placa3')::uuid, tests.id('tenant-a'), '\x04c10000000003', tests.id('sede-a1'), version_maestra, 'reserva', 'reserva'
  from dispositivos.placa where id = tests.v('placa1')::uuid;
set local session_replication_role = origin;

-- Las quince llamadas, cada una con argumentos válidos para el estado preparado.
create table tests.llamada (n int primary key, modulo text, funcion text, rol text, sql text);
grant select on tests.llamada to public;
insert into tests.llamada values
  (1, 'cuadrantes', 'l4.crear_cuadrante', 'supervisor', format($$select l4.crear_cuadrante(%L, current_date + 30, current_date + 40)$$, tests.id('sede-a1'))),
  (2, 'cuadrantes', 'l4.poner_celda', 'supervisor', format($$select l4.poner_celda(%L, %L, %L, %L)$$, tests.v('c1'), tests.wr('tr-a1'),
        tests.t0() + interval '12 days 8 hours', tests.t0() + interval '12 days 16 hours')),
  (3, 'cuadrantes', 'l4.quitar_celda', 'supervisor', format($$select l4.quitar_celda(%L)$$, tests.v('celda3'))),
  (4, 'cuadrantes', 'l4.publicar_cuadrante', 'supervisor', format($$select l4.publicar_cuadrante(%L)$$, tests.v('c1'))),
  (5, 'ofertas_turno', 'l4.ofrecer_turno', 'operario', format($$select l4.ofrecer_turno(%L, 'cesion')$$, tests.v('turno2'))),
  (6, 'ofertas_turno', 'l4.aceptar_oferta', 'operario2', format($$select l4.aceptar_oferta(%L)$$, tests.v('o1')::jsonb ->> 'id')),
  (7, 'ofertas_turno', 'l4.decidir_oferta', 'supervisor', format($$select l4.decidir_oferta(%L, 'rechazada')$$, tests.v('o1')::jsonb ->> 'id')),
  (8, 'ausencias', 'l4.asignar_saldo', 'admin_tenant', format($$select l4.asignar_saldo(%L, 'vacaciones', 1)$$, tests.wr('tr-a1'))),
  (9, 'ausencias', 'l4.solicitar_ausencia', 'operario', format($$select l4.solicitar_ausencia(%L, 'indisponibilidad', 'no_disponible', current_date + 40, current_date + 40)$$, tests.wr('tr-a1'))),
  (10, 'ausencias', 'l4.decidir_ausencia', 'admin_tenant', format($$select l4.decidir_ausencia(%L, 'aprobada')$$, tests.v('s1')::jsonb ->> 'id')),
  (11, 'ausencias', 'l4.registrar_adjunto', 'admin_tenant', format($$select l4.registrar_adjunto(%L, sha256('otro'::bytea), %L)$$,
        tests.v('b1')::jsonb ->> 'id', tests.id('tenant-a') || '/ausencias/a1/b2.enc')),
  (12, 'pases_temporales', 'l1.emitir_pase', 'admin_tenant', format($$select l1.emitir_pase(%L, 4, 'refuerzo')$$, tests.id('sede-a1'))),
  (13, 'placas_nfc', 'dispositivos.cambiar_estado_placa', 'admin_tenant', format($$select dispositivos.cambiar_estado_placa(%L, 'activa')$$, tests.v('placa2'))),
  (14, 'placas_nfc', 'dispositivos.borde_provision_claves', 'borde', format($$select dispositivos.borde_provision_claves(%L, true, '\x04c10000000009', %L)$$,
        tests.id('user-admin_tenant-a'), tests.id('sede-a1'))),
  (15, 'placas_nfc', 'dispositivos.borde_provision_confirmar', 'borde', format($$select dispositivos.borde_provision_confirmar(%L, true, %L, %L)$$,
        tests.id('user-admin_tenant-a'), tests.v('placa1'), repeat('0', 32) || ':' || repeat('0', 16)));

-- Ejecuta una llamada con su rol y devuelve «ok» o el error.
create function tests.llamar(p_n int, p_t text default 'a') returns text language plpgsql as $$
declare l tests.llamada; r text;
begin
  select * into l from tests.llamada where n = p_n;
  if l.rol = 'borde' then
    return tests.borde(l.sql);
  end if;
  if l.rol = 'operario2' then
    perform tests.con_claims(tests.id('user-operario2-a'), jsonb_build_object('kanten_tenant_id', tests.id('tenant-a'),
      'kanten_rol', 'operario', 'kanten_sedes', jsonb_build_array(tests.id('sede-a1'))));
  else
    perform tests.actuar(l.rol, p_t);
  end if;
  r := tests.intento(l.sql);
  reset role;
  return r;
end $$;

create function tests.total_modulos_a() returns bigint language sql security definer as $$
  select (select count(*) from l4.cuadrante where tenant_id = tests.id('tenant-a'))
       + (select count(*) from l4.celda_borrador where tenant_id = tests.id('tenant-a'))
       + (select count(*) from l4.cuadrante_version where tenant_id = tests.id('tenant-a'))
       + (select count(*) from l4.oferta where tenant_id = tests.id('tenant-a'))
       + (select count(*) from l4.oferta_estado where tenant_id = tests.id('tenant-a'))
       + (select count(*) from l4.ausencia where tenant_id = tests.id('tenant-a'))
       + (select count(*) from l4.ausencia_estado where tenant_id = tests.id('tenant-a'))
       + (select count(*) from l4.ausencia_apunte where tenant_id = tests.id('tenant-a'))
       + (select count(*) from l4.ausencia_adjunto where tenant_id = tests.id('tenant-a'))
       + (select count(*) from l1.pase_temporal where tenant_id = tests.id('tenant-a'))
       + (select count(*) from dispositivos.placa where tenant_id = tests.id('tenant-a'))
       + (select count(*) from dispositivos.placa where tenant_id = tests.id('tenant-a') and estado = 'activa') $$;
insert into tests.k values ('total_antes', tests.total_modulos_a()::text);

-- ===========================================================================================
-- 6. Con el módulo apagado, cada función de entrada se cierra con el mismo error
-- ===========================================================================================
select tests.actuar('superadmin', 'a');
select is((select string_agg((plataforma.desactivar_modulo(tests.id('tenant-a'), m, 'PRUEBA-PUERTAS')) ->> 'estado', ',')
             from unnest(array['cuadrantes', 'ofertas_turno', 'ausencias', 'pases_temporales', 'placas_nfc']) m),
  'desactivado,desactivado,desactivado,desactivado,desactivado', 'el superadministrador apaga los cinco módulos de A');
reset role;

select is(tests.llamar(l.n), '42501: Módulo no contratado: ' || l.modulo, l.funcion || ' se cierra con ' || l.modulo || ' apagado')
  from tests.llamada l order by l.n;
select is(tests.total_modulos_a(), tests.v('total_antes')::bigint, 'ninguna llamada cerrada escribió nada');

-- El detalle y la pista del error son siempre los mismos, para que el cliente lo reconozca.
select tests.actuar('admin_tenant', 'a');
select is(tests.detalle(format($$select l1.emitir_pase(%L, 4, 'refuerzo')$$, tests.id('sede-a1'))), '42501|modulo_no_contratado|true',
  'el error de la puerta lleva el detalle modulo_no_contratado y una pista');
reset role;

-- La sesión se comprueba antes que la puerta: quien no tiene sesión de cliente no averigua módulos.
select tests.actuar('superadmin', 'a');
select throws_ok(format($$select l4.crear_cuadrante(%L, current_date, current_date)$$, tests.id('sede-a1')), '42501', 'Sin permiso',
  'el superadministrador sigue recibiendo «Sin permiso», no el estado del módulo');
select tests.sin_sesion();
select throws_ok(format($$select l1.emitir_pase(%L, 4, 'refuerzo')$$, tests.id('sede-a1')), '42501', 'Sin permiso', 'y una sesión sin claims también');
reset role;
select is(tests.borde(format($$select dispositivos.borde_provision_claves(%L, true, '\x04c10000000009')$$, tests.id('user-operario-a'))),
  '42501: Solo un administrador del cliente con segundo factor provisiona placas',
  'en el borde, quien no es administrador recibe el rechazo de siempre antes que la puerta');

-- Lecturas con el módulo apagado: lo ya registrado se sigue leyendo.
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from l4.cuadrante), 1::bigint, 'el administrador sigue leyendo sus cuadrantes');
select is((select count(*) from l4.celda_borrador), 3::bigint, 'el borrador');
select is((select count(*) from l4.cuadrante_version), 1::bigint, 'las versiones publicadas');
select is((select count(*) from l4.turno_asignado), 2::bigint, 'los turnos');
select is((select count(*) from l4.oferta), 1::bigint, 'las ofertas');
select is((select count(*) from l4.ausencia), 2::bigint, 'las ausencias');
select is((select count(*) from l4.ausencia_apunte), 2::bigint, 'los apuntes de saldo');
select is((select count(*) from l4.ausencia_adjunto), 1::bigint, 'los adjuntos');
select is((select count(*) from l1.pase_temporal), 1::bigint, 'los pases');
select is((select count(*) from dispositivos.placa), 3::bigint, 'y las placas');
select is(l4.saldo_ausencia(tests.wr('tr-a1'), 'vacaciones'), 10.00::numeric, 'la consulta de saldo no lleva puerta');
select is(l4.es_vigente(tests.id('tenant-a'), tests.v('c1')::uuid, 1), true, 'ni la de versión vigente');
select lives_ok($$select l1.mi_politica()$$, 'la política de presencia no depende de ningún módulo');
select lives_ok(format($$select * from l1.mi_jornada(%L, now() - interval '1 day', now())$$, tests.wr('tr-a1')), 'ni la jornada');
select is(app.modulo_activo('cuadrantes'), false, 'el cliente ve que el módulo está apagado');
select is((select count(*) from core.modulo_tenant where not activo), 5::bigint, 'y lee sus cinco filas apagadas');
select tests.actuar('operario', 'a');
select is((select count(*) from l4.turno_asignado), 2::bigint, 'el operario sigue viendo sus turnos publicados');
select is((select count(*) from l4.ausencia), 2::bigint, 'y sus ausencias');

-- Lo que no lleva puerta a propósito: supresión de un adjunto y retirada de placas.
select tests.actuar('admin_tenant', 'a');
select is(l4.borrar_adjunto(tests.v('adj')::uuid), true, 'un adjunto se puede suprimir con el módulo apagado');
select is((dispositivos.cambiar_estado_placa(tests.v('placa3')::uuid, 'revocada')) ->> 'estado', 'revocada',
  'una placa se puede revocar con el módulo apagado');
select is((dispositivos.cambiar_estado_placa(tests.v('placa3')::uuid, 'retirada')) ->> 'estado', 'retirada', 'y retirar');
reset role;

-- El otro cliente no se entera: sus módulos siguen encendidos.
select tests.actuar('supervisor', 'b');
select lives_ok(format($$select l4.crear_cuadrante(%L, current_date, current_date + 5)$$, tests.id('sede-b1')), 'B sigue creando cuadrantes');
select tests.actuar('admin_tenant', 'b');
select lives_ok(format($$select l1.emitir_pase(%L, 4, 'refuerzo')$$, tests.id('sede-b1')), 'y emitiendo pases');
select is(app.modulo_activo('cuadrantes'), true, 'B ve su módulo encendido');
reset role;

-- ===========================================================================================
-- 7. Aislamiento entre clientes de los módulos
-- ===========================================================================================
create function tests.ajenos() returns bigint language sql as $$
  select count(*) from core.modulo_tenant where tenant_id is distinct from app.current_tenant_id() $$;
grant execute on function tests.ajenos() to public;
create function tests.matriz_modulos() returns text language plpgsql as $$
declare r text; t text; v_p bigint; v_a bigint; v_res text := '';
begin
  foreach t in array array['a', 'b'] loop
    foreach r in array array['admin_tenant', 'dispatcher', 'operario', 'supervisor'] loop
      perform tests.actuar(r, t);
      select count(*) into v_p from core.modulo_tenant;
      v_a := tests.ajenos();
      reset role;
      v_res := v_res || case when v_res = '' then '' else ',' end || r || '-' || t || ':' || v_p || '/' || v_a;
    end loop;
  end loop;
  return v_res;
end $$;
select is(tests.matriz_modulos(),
  'admin_tenant-a:5/0,dispatcher-a:5/0,operario-a:5/0,supervisor-a:5/0,admin_tenant-b:5/0,dispatcher-b:5/0,operario-b:5/0,supervisor-b:5/0',
  'cada rol de cada cliente lee sus cinco filas de módulo y ninguna ajena');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from core.modulo_tenant where tenant_id in (tests.id('tenant-b'), tests.nuevo())), 0::bigint,
  'A no ve los módulos de B ni los del cliente nuevo');
select is((select count(*) from core.tenant where id = tests.nuevo()), 0::bigint, 'ni al cliente nuevo');
select tests.actuar_nuevo();
select is((select count(*) from core.modulo_tenant where tenant_id in (tests.id('tenant-a'), tests.id('tenant-b'))), 0::bigint,
  'el cliente nuevo no ve los módulos de A ni de B');
select is((select count(*) from l4.cuadrante), 1::bigint, 'y solo ve su propio cuadrante');
select is((select referencia from plataforma.alta), 'CONTRATO-0001', 'y lee el registro de su propia alta');
select throws_ok($$insert into plataforma.alta (tenant_id, referencia) values (app.current_tenant_id(), 'FORJADA')$$, '42501', null, 'que no puede escribir');
reset role;
insert into auth.users (id, email) values (tests.id('user-operario-nuevo'), 'operario-nuevo@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('user-operario-nuevo'), tests.nuevo(), 'operario');
select tests.con_claims(tests.id('user-operario-nuevo'), jsonb_build_object('kanten_tenant_id', tests.nuevo(), 'kanten_rol', 'operario'));
select is((select count(*) from plataforma.alta), 0::bigint, 'un operario del cliente nuevo no lee la referencia de su contrato');
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from plataforma.alta), 0::bigint, 'A no ve el alta de ningún otro cliente');
select tests.actuar('operario', 'b');
select is((select count(*) from plataforma.alta), 0::bigint, 'ni un operario de B');
select tests.actuar('superadmin', 'a');
select is((select count(*) from core.modulo_tenant), 0::bigint, 'el superadministrador no lee módulos de clientes sin sesión de soporte');
select is((select count(*) from plataforma.alta), 0::bigint, 'ni el registro de altas');
select tests.anonimo();
select throws_ok($$select count(*) from plataforma.alta$$, '42501', null, 'anon no lee el registro de altas');
select throws_ok($$select count(*) from core.modulo_tenant$$, '42501', null, 'anon no lee módulos de nadie');
reset role;
-- El claim de un cliente no sirve para la puerta de otro: A apagado, B encendido, con la misma llamada.
select tests.actuar('admin_tenant', 'a');
select is(tests.puerta(format($$select l1.emitir_pase(%L, 4, 'refuerzo')$$, tests.id('sede-b1'))), true,
  'A, con su módulo apagado, no usa el de B apuntando a una sede de B');
reset role;

-- ===========================================================================================
-- 8. Al encenderlos de nuevo, cada función vuelve a funcionar
-- ===========================================================================================
select tests.actuar('superadmin', 'a');
select is((select string_agg((plataforma.activar_modulo(tests.id('tenant-a'), m, 'PRUEBA-PUERTAS')) ->> 'estado', ',')
             from unnest(array['cuadrantes', 'ofertas_turno', 'ausencias', 'pases_temporales', 'placas_nfc']) m),
  'activado,activado,activado,activado,activado', 'el superadministrador enciende de nuevo los cinco módulos de A');
reset role;

-- Las catorce primeras terminan bien. La quince pasa la puerta y contesta su rechazo propio, como
-- valor y no como error, porque el mensaje de placa de la prueba no es de una placa real.
select is(tests.llamar(l.n), 'ok', l.funcion || ' funciona con ' || l.modulo || ' encendido')
  from tests.llamada l order by l.n;
select is((select estado from dispositivos.placa where id = tests.v('placa2')::uuid), 'activa', 'la placa en reserva quedó activa');
select is((select estado from dispositivos.placa where id = tests.v('placa1')::uuid), 'en_provision',
  'y la confirmación con un mensaje falso no activó la otra: pasó la puerta y la rechazó su propia regla');
select cmp_ok(tests.total_modulos_a(), '>', tests.v('total_antes')::bigint, 'las llamadas abiertas sí escribieron');

-- ===========================================================================================
-- 9. Auditoría de las operaciones sobre A y estado final
-- ===========================================================================================
select is(tests.n_aud(tests.id('tenant-a'), 'plataforma.desactivar_modulo'), 5::bigint, 'los cinco apagados de A están en su auditoría');
select is(tests.n_aud(tests.id('tenant-a'), 'plataforma.activar_modulo'), 5::bigint, 'y los cinco encendidos');
select is(tests.n_aud(tests.id('tenant-a'), 'update', 'core.modulo_tenant'), 10::bigint, 'con los diez cambios de fila que anota el disparador');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-a') and accion like 'plataforma.%'
            and (actor is distinct from ledger.seudonimo_autor(tests.id('tenant-a'), tests.id('user-superadmin'), false)
                 or despues::jsonb ->> 'referencia' <> 'PRUEBA-PUERTAS')), 0::bigint,
  'todas con el seudónimo del superadministrador y su referencia');
select is(tests.n_aud(tests.id('tenant-b'), 'plataforma.desactivar_modulo') + tests.n_aud(tests.id('tenant-b'), 'plataforma.activar_modulo'),
  0::bigint, 'y ninguna en la auditoría de B');

-- Aprobar una oferta publica una versión del cuadrante: exige los dos módulos (D-087).
insert into tests.k select 'o2', id::text from l4.oferta where tenant_id = tests.id('tenant-a') and turno_ref = tests.v('turno2')::uuid;
select tests.con_claims(tests.id('user-operario2-a'), jsonb_build_object('kanten_tenant_id', tests.id('tenant-a'),
  'kanten_rol', 'operario', 'kanten_sedes', jsonb_build_array(tests.id('sede-a1'))));
select is((l4.aceptar_oferta(tests.v('o2')::uuid)) ->> 'estado', 'aceptada', 'otra persona acepta la segunda oferta');
select tests.actuar('superadmin', 'a');
select is((plataforma.desactivar_modulo(tests.id('tenant-a'), 'cuadrantes', 'PRUEBA-OFERTAS')) ->> 'estado', 'desactivado',
  'se apaga cuadrantes y se deja ofertas_turno encendido');
reset role;
insert into tests.k select 'versiones', count(*)::text from l4.cuadrante_version where tenant_id = tests.id('tenant-a');
select tests.actuar('supervisor', 'a');
select throws_ok(format($$select l4.decidir_oferta(%L, 'aprobada')$$, tests.v('o2')), '42501', 'Módulo no contratado: cuadrantes',
  'con cuadrantes apagado no se aprueba una oferta, porque aprobar publica un cuadrante');
select is(tests.puerta(format($$select l4.decidir_oferta(%L, 'rechazada')$$, tests.v('o1')::jsonb ->> 'id')), false,
  'rechazar una oferta no publica nada y no exige cuadrantes');
reset role;
select is((select count(*) from l4.cuadrante_version where tenant_id = tests.id('tenant-a')), tests.v('versiones')::bigint,
  'y no se creó ninguna versión del cuadrante');
select tests.con_claims(tests.id('user-operario-a'), jsonb_build_object('kanten_tenant_id', tests.id('tenant-a'),
  'kanten_rol', 'operario', 'kanten_sedes', jsonb_build_array(tests.id('sede-a1'))));
select is(tests.puerta(format($$select l4.ofrecer_turno(%L, 'cesion')$$, tests.v('turno1'))), false,
  'ofrecer no publica nada y sigue abierto con solo ofertas_turno');
select tests.actuar('superadmin', 'a');
select is((plataforma.activar_modulo(tests.id('tenant-a'), 'cuadrantes', 'PRUEBA-OFERTAS')) ->> 'estado', 'activado', 'se enciende de nuevo cuadrantes');
select tests.actuar('supervisor', 'a');
select is((l4.decidir_oferta(tests.v('o2')::uuid, 'aprobada')) ->> 'estado', 'aprobada', 'y entonces la oferta se aprueba y publica la versión');
reset role;
select is((select count(*) from l4.cuadrante_version where tenant_id = tests.id('tenant-a')), tests.v('versiones')::bigint + 1,
  'con una versión más del cuadrante');

select tests.actuar('admin_tenant', 'a');
select is((ledger.verificar_mi_cadena()) ->> 'ok', 'true', 'el administrador de A verifica su cadena después de todo');
reset role;
select is((ledger.verificar_auditoria(tests.id('tenant-a'))) ->> 'ok', 'true', 'la auditoría de A verifica');
select is((ledger.verificar_auditoria(tests.id('tenant-b'))) ->> 'ok', 'true', 'la de B');
select is((ledger.verificar_auditoria(tests.nuevo())) ->> 'ok', 'true', 'y la del cliente nuevo');
select is((l4.verificar_ausencias(tests.id('tenant-a'))) ->> 'ok', 'true', 'la cadena de ausencias de A verifica');

select * from finish();
rollback;
