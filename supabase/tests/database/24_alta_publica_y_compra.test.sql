-- Alta pública autoservicio, compra y primer día guiado (migración 20270114000100). Cubre: quién puede ejecutar cada función,
-- el correo verificado antes de crear nada, que ningún cliente fija su tenant_id, el administrador nacido con segundo factor
-- obligatorio, el plan Gratis por defecto con sus límites, los topes contra abuso (origen, hora, interruptor), la idempotencia,
-- el aislamiento entre la empresa nueva y las demás, la activación del plan por evento firmado sobre una empresa recién creada
-- y el cálculo del primer día. Todo sintético.
begin;
select no_plan();
\ir fixtures/nucleo.sql
\ir fixtures/cobro.sql

create function tests.ap_intento(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ': ' || sqlerrm;
end $$;
create function tests.ap_servicio() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role": "service_role"}', true);
  set local role service_role;
end $$;
-- Petición de la cuenta recién dada de alta: su claim lleva la empresa que la base le dio.
create function tests.ap_actuar(p_user uuid, p_aal text default 'aal2') returns void language plpgsql as $$
declare
  v_t uuid;
begin
  reset role;
  v_t := (select tenant_id from core.rol_usuario where user_id = p_user);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal,
    'exp', extract(epoch from now())::bigint + 3600, 'ops_tenant_id', v_t, 'ops_rol', 'admin_tenant', 'ops_sedes', '[]'::jsonb)::text, true);
  set local role authenticated;
end $$;
create function tests.ap_sin_rol(p_user uuid) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated', 'aal', 'aal1',
    'exp', extract(epoch from now())::bigint + 3600)::text, true);
  set local role authenticated;
end $$;
-- Llama al alta pública como la función de borde y devuelve el resultado.
create function tests.ap_alta(p_user uuid, p_nombre text, p_ident text, p_origen text default 'ip-1', p_tipo text default 'empresa',
                              p_pais text default 'ES', p_tos text default 'borrador-1') returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform tests.ap_servicio();
  select api.alta_publica_crear(p_user, p_nombre, p_tipo, p_ident, p_pais, p_tos, p_origen) into r;
  reset role;
  return r;
end $$;
grant usage on schema tests to ops_cobro, service_role;
create function tests.ap_u(p text) returns uuid language sql immutable as $$ select tests.id('ap-' || p) $$;
create function tests.ap_tenant(p_user uuid) returns uuid language sql stable as $$ select tenant_id from core.rol_usuario where user_id = p_user $$;

insert into auth.users (id, email, email_confirmed_at) values
  (tests.ap_u('v1'), 'v1@prueba.invalid', now()), (tests.ap_u('v2'), 'v2@prueba.invalid', now()), (tests.ap_u('v3'), 'v3@prueba.invalid', now()),
  (tests.ap_u('v4'), 'v4@prueba.invalid', now()), (tests.ap_u('v5'), 'v5@prueba.invalid', now()), (tests.ap_u('v6'), 'v6@prueba.invalid', now()),
  (tests.ap_u('v7'), 'v7@prueba.invalid', now()), (tests.ap_u('v8'), 'v8@prueba.invalid', now()), (tests.ap_u('v9'), 'v9@prueba.invalid', now()),
  (tests.ap_u('sin'), 'sin@prueba.invalid', null);
-- Los usuarios de los fixtures (con rol) no tienen el correo confirmado: se confirma el del operario para probar «cuenta con rol».
update auth.users set email_confirmed_at = now() where id in (tests.id('user-operario-a'), tests.id('user-superadmin'));

-- ---------------------------------------------------------------------------------------------
-- 1. Quién puede ejecutar qué
-- ---------------------------------------------------------------------------------------------
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname = 'alta_publica_crear'
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute')
                   or not has_function_privilege('service_role', p.oid, 'execute'))), 0::bigint,
  'api.alta_publica_crear solo la ejecuta service_role (la función de borde con la clave de servicio)');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where ((n.nspname = 'altas' and p.proname = 'crear_empresa_autoservicio') or (n.nspname = 'cobro' and p.proname = 'registrar_identificador'))
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')
                   or has_function_privilege('service_role', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))), 0::bigint,
  'la creación interna de la empresa y el registro del identificador fiscal no los ejecuta nadie desde la API');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname in ('primeros_pasos', 'primeros_pasos_cerrar', 'plataforma_alta_publica_politica')
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute')
                   or has_function_privilege('service_role', p.oid, 'execute') or not has_function_privilege('authenticated', p.oid, 'execute'))), 0::bigint,
  'el primer día y la política los ejecutan las cuentas con sesión y ni anon ni service_role');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'altas' and c.relname in ('alta_publica', 'politica_alta_publica', 'primer_dia') and not c.relrowsecurity), 0::bigint,
  'las tres tablas nuevas tienen RLS');
select is((select count(*) from information_schema.table_privileges
            where table_schema = 'altas' and table_name in ('politica_alta_publica', 'primer_dia', 'alta_publica') and grantee in ('anon', 'service_role', 'public')), 0::bigint,
  'ni anon ni service_role ni public tocan esas tablas directamente');
select is((select count(*) from information_schema.table_privileges
            where table_schema = 'altas' and table_name in ('alta_publica') and grantee = 'authenticated' and privilege_type <> 'SELECT'), 0::bigint,
  'authenticated solo lee el registro del alta, nunca lo escribe');
select is((select count(*) from altas.politica_alta_publica), 1::bigint, 'la política del alta pública es una sola fila');
select is((select activa || '/' || max_fallos_15min || '/' || max_altas_origen_dia || '/' || max_altas_hora from altas.politica_alta_publica), 'true/10/5/60', 'por defecto: abierta, 10 fallos, 5 altas por origen y día, 60 por hora');
select alike(tests.ap_intento($$insert into altas.politica_alta_publica (id) values (false)$$), '23514:%', 'no hay una segunda política');

-- Los anónimos y las cuentas con sesión no pueden crear empresas por esta vía.
select tests.sin_sesion();
select alike(tests.ap_intento(format($$select api.alta_publica_crear(%L, 'X Empresa', 'empresa', 'B10000001', 'ES', 'borrador-1', 'ip')$$, tests.ap_u('v1'))), '42501:%', 'un anónimo no da de alta');
select tests.ap_sin_rol(tests.ap_u('v1'));
select alike(tests.ap_intento(format($$select api.alta_publica_crear(%L, 'X Empresa', 'empresa', 'B10000001', 'ES', 'borrador-1', 'ip')$$, tests.ap_u('v1'))), '42501:%', 'una cuenta con sesión tampoco: pasa por la función de borde');
select alike(tests.ap_intento($$insert into core.tenant (nombre) values ('Me creo mi propia empresa')$$), '42501:%', 'y no puede escribir en core.tenant por su cuenta');
select alike(tests.ap_intento(format($$insert into core.rol_usuario (user_id, tenant_id, rol) values (%L, %L, 'admin_tenant')$$, tests.ap_u('v1'), tests.id('tenant-a'))), '42501:%', 'ni darse un rol en la empresa de otro');
reset role;

-- ---------------------------------------------------------------------------------------------
-- 2. Nada se crea sin correo verificado
-- ---------------------------------------------------------------------------------------------
select is((select count(*) from core.tenant), 3::bigint, 'antes de empezar hay las tres empresas de los fixtures');
select is(tests.ap_alta(tests.ap_u('sin'), 'Empresa Sin Verificar', 'B20000002') ->> 'motivo', 'correo_sin_verificar', 'con el correo sin confirmar no hay alta');
select is((select count(*) from core.tenant), 3::bigint, 'y no queda ninguna empresa');
select is((select count(*) from core.rol_usuario where user_id = tests.ap_u('sin')), 0::bigint, 'ni un rol');
select is(tests.ap_alta(tests.id('no-existe'), 'Empresa Fantasma', 'B20000003') ->> 'motivo', 'cuenta_inexistente', 'una cuenta que no existe no da de alta nada');
select is(tests.ap_alta(tests.id('user-operario-a'), 'Empresa del operario', 'B20000004') ->> 'motivo', 'cuenta_con_rol', 'una cuenta que ya pertenece a una empresa no crea otra');
select is(tests.ap_alta(tests.id('user-superadmin'), 'Empresa del superadmin', 'B20000005') ->> 'motivo', 'cuenta_con_rol', 'ni el superadministrador');
select is((select count(*) from core.tenant), 3::bigint, 'siguen las tres empresas');

-- ---------------------------------------------------------------------------------------------
-- 3. Alta correcta: empresa, administrador, condiciones, identificador fiscal y plan Gratis
-- ---------------------------------------------------------------------------------------------
select is(tests.ap_alta(tests.ap_u('v1'), '  Limpiezas Prueba S.L.  ', 'B-30.000.001', 'ip-1', 'empresa', 'ES', 'borrador-1') ->> 'ok', 'true', 'la cuenta verificada da de alta su empresa');
select is((select count(*) from core.tenant), 4::bigint, 'hay una empresa más');
select is((select nombre from core.tenant where id = tests.ap_tenant(tests.ap_u('v1'))), 'Limpiezas Prueba S.L.', 'con el nombre recortado');
select is((select rol::text from core.rol_usuario where user_id = tests.ap_u('v1')), 'admin_tenant', 'la cuenta es administradora de la empresa nueva');
select is((select count(*) from core.rol_usuario where tenant_id = tests.ap_tenant(tests.ap_u('v1'))), 1::bigint, 'y es la única con rol en ella');
select isnt(tests.ap_tenant(tests.ap_u('v1')), null::uuid, 'el identificador de la empresa lo generó la base');
select is((select version || '/' || (aceptada_por = tests.ap_u('v1'))::text from core.aceptacion_tos where tenant_id = tests.ap_tenant(tests.ap_u('v1'))), 'borrador-1/true', 'queda la aceptación de las condiciones a nombre de quien da el alta');
select is((select plan || '/' || estado_gratis || '/' || fuente || '/' || mercado from cobro.plan_tenant where tenant_id = tests.ap_tenant(tests.ap_u('v1'))), 'gratis/activa/gratis/es_europa',
  'el plan inicial es Gratis y activo, en el mercado de su país');
select is((select normalizado || '/' || gratis_activa from cobro.identificador_fiscal where tenant_id = tests.ap_tenant(tests.ap_u('v1'))), 'B30000001/true', 'el identificador fiscal queda normalizado y cuenta como Gratis activo');
select is((select tipo_cuenta || '/' || tos_version from altas.alta_publica where tenant_id = tests.ap_tenant(tests.ap_u('v1'))), 'empresa/borrador-1', 'el registro del alta guarda el tipo de cuenta y las condiciones');
select is((select referencia from plataforma.alta where tenant_id = tests.ap_tenant(tests.ap_u('v1'))), 'autoservicio:' || tests.ap_u('v1'), 'la referencia del alta es la propia cuenta');
select is((select count(*) from altas.alta_publica where origen = extensions.digest(convert_to('ip-1', 'UTF8'), 'sha256')), 1::bigint, 'del origen solo se guarda su huella SHA-256');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.ap_tenant(tests.ap_u('v1')) and accion = 'altas.alta_publica'), 1::bigint, 'queda la anotación de auditoría del alta');
select is((select (despues::jsonb ->> 'via') from ledger.auditoria_admin where tenant_id = tests.ap_tenant(tests.ap_u('v1')) and accion = 'altas.alta_publica'), 'autoservicio', 'que dice que fue por autoservicio');
select is((select (ledger.verificar_auditoria(tests.ap_tenant(tests.ap_u('v1')))) ->> 'ok'), 'true', 'la cadena de auditoría de la empresa nueva verifica');
select is((select count(*) from core.modulo_tenant where tenant_id = tests.ap_tenant(tests.ap_u('v1')) and activo and modulo in ('cuadrantes', 'ausencias', 'ofertas_turno')), 0::bigint, 'Gratis no enciende los módulos de pago');
-- Un cliente no puede ni fijar su tenant_id ni cambiarlo: no hay parámetro, y las tablas del alta no admiten cambios.
select alike(tests.ap_intento($$update altas.alta_publica set tipo_cuenta = 'equipo'$$), '%solo inserci%', 'el registro del alta es de solo inserción (no se cambia)');
select alike(tests.ap_intento($$delete from altas.alta_publica$$), '%solo inserci%', 'ni se borra');
select alike(tests.ap_intento($$update plataforma.alta set referencia = 'otra'$$), '%solo inserci%', 'ni la referencia de alta');

-- Repetir la llamada (el cliente perdió la respuesta) devuelve la misma empresa y no crea otra.
select is(tests.ap_alta(tests.ap_u('v1'), 'Otro Nombre Distinto', 'B99999999', 'ip-2') ->> 'ya_creada', 'true', 'repetir el alta devuelve la ya creada');
select is((select count(*) from core.tenant), 4::bigint, 'sin crear otra empresa');
select is((select nombre from core.tenant where id = tests.ap_tenant(tests.ap_u('v1'))), 'Limpiezas Prueba S.L.', 'ni cambiar el nombre');
select is((select count(*) from cobro.identificador_fiscal where normalizado = 'B99999999'), 0::bigint, 'ni registrar el identificador de la segunda petición');

-- ---------------------------------------------------------------------------------------------
-- 4. Datos no válidos: ninguna empresa a medias
-- ---------------------------------------------------------------------------------------------
select is(tests.ap_alta(tests.ap_u('v2'), 'X', 'B40000001', 'ip-val-1') ->> 'motivo', 'nombre_no_valido', 'un nombre de un carácter se rechaza');
select is(tests.ap_alta(tests.ap_u('v2'), E'Con\ttabulador', 'B40000001', 'ip-val-2') ->> 'motivo', 'nombre_no_valido', 'un nombre con caracteres de control se rechaza');
select is(tests.ap_alta(tests.ap_u('v2'), E'Empresa\u202Einvertida', 'B40000001', 'ip-val-3') ->> 'motivo', 'nombre_no_valido', 'y con caracteres de dirección');
select is(tests.ap_alta(tests.ap_u('v2'), 'Empresa Buena', 'ab', 'ip-val-4') ->> 'motivo', 'identificador_no_valido', 'un identificador fiscal demasiado corto se rechaza');
select is(tests.ap_alta(tests.ap_u('v2'), 'Empresa Buena', null, 'ip-val-5') ->> 'motivo', 'identificador_no_valido', 'sin identificador fiscal también');
select is(tests.ap_alta(tests.ap_u('v2'), 'Empresa Buena', 'B40000001', 'ip-val-6', 'empresa', 'ESP') ->> 'motivo', 'pais_no_valido', 'un país mal escrito se rechaza');
select is(tests.ap_alta(tests.ap_u('v2'), 'Empresa Buena', 'B40000001', 'ip-val-7', 'multinacional') ->> 'motivo', 'datos_no_validos', 'un tipo de cuenta que no existe se rechaza');
select is(tests.ap_alta(tests.ap_u('v2'), 'Empresa Buena', 'B40000001', 'ip-val-8', 'empresa', 'ES', '') ->> 'motivo', 'datos_no_validos', 'unas condiciones sin versión se rechazan');
select is((select count(*) from core.tenant), 4::bigint, 'ninguno de esos intentos dejó una empresa a medias');
select is((select count(*) from core.rol_usuario where user_id = tests.ap_u('v2')), 0::bigint, 'ni un rol');
select is((select count(*) from cobro.identificador_fiscal where normalizado = 'B40000001'), 0::bigint, 'ni un identificador fiscal');

-- Identificador fiscal repetido por otra cuenta: una sola empresa Gratis activa por identificador.
select is(tests.ap_alta(tests.ap_u('v2'), 'Copia de Limpiezas', 'b30000001') ->> 'motivo', 'identificador_repetido', 'otra cuenta no puede abrir una segunda empresa Gratis con el mismo identificador (escrito de otra forma)');
select is((select count(*) from core.tenant), 4::bigint, 'y no deja nada');
select is((select count(*) from core.rol_usuario where user_id = tests.ap_u('v2')), 0::bigint, 'la cuenta queda libre para usar otro identificador');
select is(tests.ap_alta(tests.ap_u('v2'), 'Autónoma Prueba', 'X-1234567-L', 'ip-1', 'autonomo', 'ES', 'borrador-1') ->> 'ok', 'true', 'con otro identificador sí entra (autónomo)');
select is((select tipo_cuenta from altas.alta_publica where user_id = tests.ap_u('v2')), 'autonomo', 'y queda como autónomo');
select is(tests.ap_alta(tests.ap_u('v3'), 'Equipo Prueba', 'B50000001', 'ip-1', 'equipo', 'PT') ->> 'ok', 'true', 'un equipo pequeño de otro país del mercado europeo entra');
select is((select mercado from cobro.plan_tenant where tenant_id = tests.ap_tenant(tests.ap_u('v3'))), 'es_europa', 'y recibe el mercado de su país');
select is(tests.ap_alta(tests.ap_u('v4'), 'Empresa Colombiana', '9001234567', 'ip-1', 'empresa', 'CO') ->> 'ok', 'true', 'un país sin tarifas también puede abrir su cuenta Gratis');
select is((select mercado from cobro.plan_tenant where tenant_id = tests.ap_tenant(tests.ap_u('v4'))), 'colombia', 'con su mercado (sin precios todavía)');

-- ---------------------------------------------------------------------------------------------
-- 5. Aislamiento entre la empresa nueva y las demás
-- ---------------------------------------------------------------------------------------------
select tests.ap_actuar(tests.ap_u('v1'));
select is((select count(*) from core.tenant), 1::bigint, 'el administrador nuevo ve una sola empresa: la suya');
select is((select id from core.tenant), tests.ap_tenant(tests.ap_u('v1')), 'y es la suya');
select is((select count(*) from core.sede), 0::bigint, 'no ve ninguna sede de otra empresa');
select is((select count(*) from core.trabajador), 0::bigint, 'ni trabajadores');
select is((select count(*) from core.aceptacion_tos), 1::bigint, 'ni condiciones de otra');
select is((select count(*) from altas.alta_publica), 1::bigint, 've el registro de su propia alta, no el de las demás');
select is((select count(*) from cobro.plan_tenant), 1::bigint, 've su plan y no el de las otras empresas');
select is((select count(*) from cobro.identificador_fiscal), 1::bigint, 'ni identificadores fiscales ajenos');
select is((select count(*) from cobro.cliente_stripe), 0::bigint, 'ni clientes de Stripe de otras empresas');
select alike(tests.ap_intento(format($$select api.crear_trabajador('Intruso', %L)$$, tests.id('sede-a1'))), '42501:%', 'no crea trabajadores en la sede de otra empresa');
select tests.ap_actuar(tests.id('user-admin_tenant-a'));
select is((select count(*) from core.tenant), 1::bigint, 'el administrador de A sigue viendo solo la suya');
select is((select count(*) from altas.alta_publica), 0::bigint, 'y ningún registro de alta pública ajeno');
select is((select count(*) from cobro.plan_tenant), 1::bigint, 'ni el plan de las empresas nuevas');
select tests.ap_actuar(tests.id('user-operario-a'));
select is((select count(*) from altas.alta_publica), 0::bigint, 'un operario no lee el registro del alta');
reset role;

-- El token de la cuenta nueva lleva la empresa y el rol que la base le dio. El segundo factor lo impone la base en cada función de
-- administración (sección siguiente) y la pantalla de acceso, no el claim.
select is((app.custom_access_token_hook(jsonb_build_object('user_id', tests.ap_u('v1'), 'claims', jsonb_build_object('aal', 'aal2'))) -> 'claims' ->> 'ops_tenant_id')::uuid, tests.ap_tenant(tests.ap_u('v1')),
  'con el segundo factor el token lleva la empresa que la base le dio');
select is((app.custom_access_token_hook(jsonb_build_object('user_id', tests.ap_u('v1'), 'claims', jsonb_build_object('aal', 'aal2'))) -> 'claims' ->> 'ops_rol'), 'admin_tenant', 'y el rol de administrador');
select is((app.custom_access_token_hook(jsonb_build_object('user_id', tests.ap_u('sin'), 'claims', jsonb_build_object('aal', 'aal1'))) -> 'claims' ->> 'ops_tenant_id'), null,
  'una cuenta que no dio de alta ninguna empresa no recibe empresa en el token');

-- ---------------------------------------------------------------------------------------------
-- 6. Segundo factor obligatorio y límites del plan Gratis para la empresa nueva
-- ---------------------------------------------------------------------------------------------
select tests.ap_actuar(tests.ap_u('v1'), 'aal1');
select alike(tests.ap_intento($$select api.crear_sede('Sede 1')$$), '42501:%', 'sin segundo factor el administrador nuevo no crea nada');
select alike(tests.ap_intento($$select api.primeros_pasos_cerrar()$$), '42501:%', 'ni cierra el primer día');
select is((api.primeros_pasos() -> 'pasos' -> 0 ->> 'hecho'), 'false', 'el primer día le dice que falta el segundo factor');
select is((api.primeros_pasos() ->> 'plan'), 'gratis', 'y que está en Gratis');
select tests.ap_actuar(tests.ap_u('v1'), 'aal2');
select is((api.primeros_pasos() -> 'pasos' -> 0 ->> 'hecho'), 'true', 'con el segundo factor ese paso se cumple');
select is((select (api.primeros_pasos() -> 'pasos') #>> '{1,hecho}'), 'false', 'sin sedes, el paso de la sede está pendiente');
select lives_ok($$select api.crear_sede('Sede Principal')$$, 'con segundo factor crea su primera sede');
select is((select (api.primeros_pasos() -> 'pasos') #>> '{1,hecho}'), 'true', 'y el paso se marca');
select alike(tests.ap_intento($$select api.crear_sede('Segunda sede')$$), 'P0001: El plan Gratis admite 1 centro%', 'Gratis admite un solo centro: la segunda sede se rechaza con el aviso de pasar a un plan de pago');
select is((select (api.primeros_pasos() -> 'pasos') #>> '{2,hecho}'), 'false', 'sin personas, ese paso está pendiente');
select lives_ok(format($$select api.crear_trabajador('Persona Uno', %L)$$, (select id from core.sede limit 1)), 'crea a su primera persona');
select is((select (api.primeros_pasos() -> 'pasos') #>> '{2,hecho}'), 'true', 'el paso de personas se marca');
select is((select (api.primeros_pasos() -> 'pasos') #>> '{3,hecho}'), 'false', 'invitar sigue pendiente');
select lives_ok(format($$select api.crear_invitaciones(array[%L]::uuid[], 14, 'operario')$$, (select id from core.trabajador limit 1)), 'genera una invitación con el mecanismo que ya existe');
select is((select (api.primeros_pasos() -> 'pasos') #>> '{3,hecho}'), 'true', 'y el paso de invitar se marca');
select is((select (api.primeros_pasos() -> 'pasos') #>> '{4,hecho}'), 'false', 'nadie ha fichado todavía');
select is((api.primeros_pasos() ->> 'cerrado'), 'false', 'el primer día sigue abierto');
select is(api.primeros_pasos_cerrar(), true, 'el administrador lo cierra');
select is(api.primeros_pasos_cerrar(), false, 'cerrarlo otra vez no hace nada');
select is((api.primeros_pasos() ->> 'cerrado'), 'true', 'y queda cerrado');
reset role;
select is((select count(*) from ledger.auditoria_admin where accion = 'altas.primer_dia_cerrado'), 1::bigint, 'con una sola anotación de auditoría');
select tests.ap_actuar(tests.ap_u('v2'));
select is((api.primeros_pasos() ->> 'cerrado'), 'false', 'el cierre es de su empresa: la de otra cuenta sigue abierta');
select is((select (api.primeros_pasos() -> 'pasos') #>> '{1,cantidad}'), '0', 'y no cuenta las sedes de otra empresa');
select tests.actuar('operario', 'a');
select alike(tests.ap_intento($$select api.primeros_pasos()$$), '42501:%', 'un operario no ve el primer día de la empresa');
select tests.actuar('supervisor', 'a');
select alike(tests.ap_intento($$select api.primeros_pasos()$$), '42501:%', 'ni un supervisor');
reset role;
select tests.ap_sin_rol(tests.ap_u('v9'));
select alike(tests.ap_intento($$select api.primeros_pasos()$$), '42501:%', 'una cuenta sin empresa tampoco');
reset role;

-- ---------------------------------------------------------------------------------------------
-- 7. Compra: la empresa recién creada contrata, el evento firmado activa el plan y el cambio de plan se aplica
-- ---------------------------------------------------------------------------------------------
create function tests.ap_borde(p_sql text) returns text language plpgsql as $$
declare r text;
begin
  reset role;
  set local role ops_cobro;
  execute p_sql into r;
  reset role;
  return r;
end $$;
select is((cobro.borde_contexto(tests.ap_u('v1')) ->> 'tenant_id')::uuid, tests.ap_tenant(tests.ap_u('v1')), 'el cobro resuelve la empresa de la cuenta nueva por su rol, no por un dato del cliente');
select is((cobro.borde_contexto(tests.ap_u('v1')) ->> 'plan') || '/' || (cobro.borde_contexto(tests.ap_u('v1')) ->> 'mercado'), 'gratis/es_europa', 'parte de Gratis en su mercado');
select is(cobro.borde_contexto(tests.ap_u('v9')), null::jsonb, 'una cuenta sin empresa no tiene contexto de cobro');
select is(tests.ap_borde(format($$select cobro.borde_asegurar_cliente(%L, 'cus_ALTAPUBLICA1')$$, tests.ap_tenant(tests.ap_u('v1')))), 'cus_ALTAPUBLICA1', 'se guarda el cliente de Stripe de la empresa nueva');
select lives_ok(format($$select tests.ap_borde(%L)$$, format($$select cobro.borde_registrar_sesion(%L, %L, 'cs_test_ALTA1', 'esencial', 'mensual', 1, null, '{}', 'subscription', 1500, 0, 'es_europa')::text$$, tests.ap_tenant(tests.ap_u('v1')), tests.ap_u('v1'))), 'registra la sesión de Checkout');
select is((select estado from cobro.sesion_checkout where stripe_session_id = 'cs_test_ALTA1'), 'abierta', 'queda abierta');
select is((tests.ap_borde(format($$select (cobro.aplicar_evento(%L::jsonb))::text$$, jsonb_build_object('id', 'evt_ALTA1', 'tipo', 'customer.subscription.created', 'creado', extract(epoch from now())::bigint + 10, 'livemode', false,
  'customer', 'cus_ALTAPUBLICA1', 'suscripcion', jsonb_build_object('id', 'sub_ALTAPUBLICA1', 'estado', 'active', 'plan', 'esencial', 'modalidad', 'mensual', 'trabajadores', 1,
    'complementos', '[]'::jsonb, 'asientos_item_id', 'si_ALTA1', 'total_centimos', 1500, 'moneda', 'eur', 'periodo_inicio', extract(epoch from now())::bigint,
    'periodo_fin', extract(epoch from now())::bigint + 2592000, 'cancelar_al_final', false, 'cancela_en', null, 'antigua', false))))::jsonb ->> 'resultado'), 'aplicado',
  'el evento de suscripción activa se aplica a la empresa de la cuenta nueva');
select is((select plan || '/' || coalesce(modalidad, '-') || '/' || fuente from cobro.plan_tenant where tenant_id = tests.ap_tenant(tests.ap_u('v1'))), 'esencial/mensual/suscripcion', 'la empresa pasa de Gratis a Esencial mensual');
select is((select bool_and(app.modulo_activo_en(tests.ap_tenant(tests.ap_u('v1')), m)) from unnest(cobro.modulos_plan('esencial', 'encendido')) m), true, 'y se encienden los módulos de ese plan');
select is((select coalesce(array_agg(modulo order by modulo), '{}') from core.modulo_tenant where tenant_id = tests.ap_tenant(tests.ap_u('v2')) and activo), cobro.modulos_plan('gratis', 'encendido'), 'la empresa de otra cuenta sigue con los módulos de Gratis y nada más');
select is((select identificador_fiscal_libre from (select not gratis_activa as identificador_fiscal_libre from cobro.identificador_fiscal where tenant_id = tests.ap_tenant(tests.ap_u('v1'))) q), true, 'su identificador fiscal queda libre de la regla de Gratis');
select is((tests.ap_borde(format($$select (cobro.aplicar_evento(%L::jsonb))::text$$, jsonb_build_object('id', 'evt_ALTA2', 'tipo', 'customer.subscription.updated', 'creado', extract(epoch from now())::bigint + 20, 'livemode', false,
  'customer', 'cus_ALTAPUBLICA1', 'suscripcion', jsonb_build_object('id', 'sub_ALTAPUBLICA1', 'estado', 'active', 'plan', 'profesional', 'modalidad', 'anual', 'trabajadores', 1,
    'complementos', '["api_webhooks"]'::jsonb, 'asientos_item_id', 'si_ALTA1', 'total_centimos', 29000, 'moneda', 'eur', 'periodo_inicio', extract(epoch from now())::bigint,
    'periodo_fin', extract(epoch from now())::bigint + 31536000, 'cancelar_al_final', false, 'cancela_en', null, 'antigua', false))))::jsonb ->> 'resultado'), 'aplicado',
  'el evento de cambio de plan (subida con prorrateo en Stripe) se aplica');
select is((select plan || '/' || modalidad from cobro.plan_tenant where tenant_id = tests.ap_tenant(tests.ap_u('v1'))), 'profesional/anual', 'el plan y la modalidad cambian');
select is(app.modulo_activo_en(tests.ap_tenant(tests.ap_u('v1')), 'api_webhooks'), true, 'se enciende el complemento');
select is((tests.ap_borde(format($$select (cobro.aplicar_evento(%L::jsonb))::text$$, jsonb_build_object('id', 'evt_ALTA2', 'tipo', 'customer.subscription.updated', 'creado', extract(epoch from now())::bigint + 20, 'livemode', false,
  'customer', 'cus_ALTAPUBLICA1', 'suscripcion', jsonb_build_object('id', 'sub_ALTAPUBLICA1', 'estado', 'active', 'plan', 'profesional', 'modalidad', 'anual', 'trabajadores', 1,
    'complementos', '["api_webhooks"]'::jsonb, 'asientos_item_id', 'si_ALTA1', 'total_centimos', 29000, 'moneda', 'eur', 'periodo_inicio', extract(epoch from now())::bigint,
    'periodo_fin', extract(epoch from now())::bigint + 31536000, 'cancelar_al_final', false, 'cancela_en', null, 'antigua', false))))::jsonb ->> 'resultado'), 'duplicado', 'repetir el evento no cambia nada');
select is(app.modulo_activo_en(tests.ap_tenant(tests.ap_u('v2')), 'api_webhooks'), false, 'la compra de una empresa no enciende módulos en la de otra');
select is((select count(*) from cobro.suscripcion where tenant_id = tests.ap_tenant(tests.ap_u('v2'))), 0::bigint, 'ni crea suscripciones ajenas');
select is((select (ledger.verificar_auditoria(tests.ap_tenant(tests.ap_u('v1')))) ->> 'ok'), 'true', 'la cadena de auditoría de la empresa sigue verificando tras la compra');
-- Con la empresa en un plan de pago ya no rigen los límites de Gratis.
select tests.ap_actuar(tests.ap_u('v1'));
select lives_ok($$select api.crear_sede('Segunda sede ya de pago')$$, 'con un plan de pago admite más de un centro');
select is((api.primeros_pasos() ->> 'plan'), 'profesional', 'y el primer día refleja el plan contratado');
reset role;

-- ---------------------------------------------------------------------------------------------
-- 8. Abuso: topes por origen, por hora y el interruptor
-- ---------------------------------------------------------------------------------------------
-- Fallos por origen: 10 en 15 minutos y el siguiente espera.
insert into altas.intento (origen, tipo, ok) select extensions.digest(convert_to('ip-mala', 'UTF8'), 'sha256'), 'alta_publica', false from generate_series(1, 10);
select is(tests.ap_alta(tests.ap_u('v5'), 'Empresa Cinco', 'B60000005', 'ip-mala') ->> 'motivo', 'demasiados_intentos', 'un origen con 10 fallos recientes debe esperar, aunque esta petición fuera buena');
select is((select count(*) from core.rol_usuario where user_id = tests.ap_u('v5')), 0::bigint, 'y no se crea nada');
select is(tests.ap_alta(tests.ap_u('v5'), 'Empresa Cinco', 'B60000005', 'ip-buena') ->> 'ok', 'true', 'otro origen sigue pudiendo');
-- Altas por origen y día.
update altas.politica_alta_publica set max_altas_origen_dia = 2;
select is(tests.ap_alta(tests.ap_u('v6'), 'Empresa Seis', 'B60000006', 'ip-buena') ->> 'ok', 'true', 'la segunda alta del origen entra');
select is(tests.ap_alta(tests.ap_u('v7'), 'Empresa Siete', 'B60000007', 'ip-buena') ->> 'motivo', 'demasiadas_altas', 'la tercera del mismo origen en un día se rechaza');
select is(tests.ap_alta(tests.ap_u('v7'), 'Empresa Siete', 'B60000007', 'ip-otra') ->> 'ok', 'true', 'desde otro origen entra');
update altas.politica_alta_publica set max_altas_origen_dia = 5;
-- Altas globales por hora.
update altas.politica_alta_publica set max_altas_hora = (select count(*) from altas.alta_publica where creada_en > now() - interval '1 hour');
select is(tests.ap_alta(tests.ap_u('v8'), 'Empresa Ocho', 'B60000008', 'ip-nueva') ->> 'motivo', 'servicio_saturado', 'con el tope global de la hora alcanzado, el alta espera');
update altas.politica_alta_publica set max_altas_hora = 60;
-- Interruptor.
select tests.ap_actuar(tests.id('user-admin_tenant-a'));
select alike(tests.ap_intento($$select api.plataforma_alta_publica_politica('{"activa": false}'::jsonb)$$), '42501:%', 'un administrador de empresa no cierra el alta pública');
select tests.actuar('superadmin', 'a');
select is((api.plataforma_alta_publica_politica('{"activa": false}'::jsonb) ->> 'activa'), 'false', 'el superadministrador con segundo factor la cierra');
reset role;
select is(tests.ap_alta(tests.ap_u('v8'), 'Empresa Ocho', 'B60000008', 'ip-nueva') ->> 'motivo', 'alta_cerrada', 'cerrada, nadie da de alta una empresa');
select tests.actuar('superadmin', 'a', 'aal1');
select alike(tests.ap_intento($$select api.plataforma_alta_publica_politica('{"activa": true}'::jsonb)$$), '42501:%', 'el superadministrador sin segundo factor no la reabre');
select tests.actuar('superadmin', 'a');
select is((api.plataforma_alta_publica_politica('{"activa": true, "max_altas_hora": 30}'::jsonb) ->> 'max_altas_hora'), '30', 'con segundo factor la reabre y ajusta el tope');
select is((api.plataforma_alta_publica_politica() ->> 'activa'), 'true', 'consultar la política no la cambia');
select alike(tests.ap_intento($$select api.plataforma_alta_publica_politica('{"max_altas_hora": 0}'::jsonb)$$), '23514:%', 'un tope absurdo se rechaza');
reset role;
update altas.politica_alta_publica set max_altas_hora = 60;

-- ---------------------------------------------------------------------------------------------
-- 9. Límite global del plan Gratis: la lista de espera
-- ---------------------------------------------------------------------------------------------
update cobro.politica_gratis set limite_empresas = (select count(*) from cobro.plan_tenant where plan = 'gratis' and estado_gratis in ('activa', 'prueba'));
select is(tests.ap_alta(tests.ap_u('v8'), 'Empresa Ocho', 'B60000008', 'ip-nueva') ->> 'estado_gratis', 'lista_espera', 'con el límite global de empresas Gratis alcanzado, la nueva entra en lista de espera');
select is((select estado_gratis || '/' || motivo from cobro.plan_tenant where tenant_id = tests.ap_tenant(tests.ap_u('v8'))), 'lista_espera/limite_global', 'con su motivo');
select tests.ap_actuar(tests.ap_u('v8'));
select alike(tests.ap_intento($$select api.crear_sede('Sede en espera')$$), 'P0001: Tu empresa está en la lista de espera%', 'en la lista de espera no crea sedes y se le dice que contrate un plan de pago');
reset role;
update cobro.politica_gratis set limite_empresas = 200;
-- Quien está en la lista de espera puede comprar: el evento de suscripción lo activa.
select is(tests.ap_borde(format($$select cobro.borde_asegurar_cliente(%L, 'cus_ALTAPUBLICA8')$$, tests.ap_tenant(tests.ap_u('v8')))), 'cus_ALTAPUBLICA8', 'la empresa en lista de espera abre su cliente de Stripe');
select is((tests.ap_borde(format($$select (cobro.aplicar_evento(%L::jsonb))::text$$, jsonb_build_object('id', 'evt_ALTA8', 'tipo', 'customer.subscription.created', 'creado', extract(epoch from now())::bigint + 30, 'livemode', false,
  'customer', 'cus_ALTAPUBLICA8', 'suscripcion', jsonb_build_object('id', 'sub_ALTAPUBLICA8', 'estado', 'active', 'plan', 'esencial', 'modalidad', 'mensual', 'trabajadores', 1,
    'complementos', '[]'::jsonb, 'asientos_item_id', 'si_ALTA8', 'total_centimos', 1500, 'moneda', 'eur', 'periodo_inicio', extract(epoch from now())::bigint,
    'periodo_fin', extract(epoch from now())::bigint + 2592000, 'cancelar_al_final', false, 'cancela_en', null, 'antigua', false))))::jsonb ->> 'resultado'), 'aplicado', 'pagar la saca de la lista de espera');
select is((select plan || '/' || estado_gratis from cobro.plan_tenant where tenant_id = tests.ap_tenant(tests.ap_u('v8'))), 'esencial/activa', 'queda activa en el plan de pago');

select * from finish();
rollback;
