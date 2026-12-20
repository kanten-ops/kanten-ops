-- Cobro con Stripe (migraciones 20261219000100 y 20270105000100, modelo por trabajador y plan): aislamiento entre dos empresas, nadie escribe desde
-- la API, el rol de borde no lee tablas, aplicación de eventos de suscripción a los módulos,
-- idempotencia, orden de eventos, rechazo del modo de producción y cadena de auditoría. Todo es
-- sintético: ningún identificador de Stripe de aquí existe.
begin;
select no_plan();
\ir fixtures/nucleo.sql
\ir fixtures/cobro.sql

-- Ayudas -----------------------------------------------------------------------------------------
grant usage on schema tests to ops_cobro;
create table tests.cb (n text primary key, v text);
grant select, insert, update on tests.cb to public;

-- Ejecuta una sentencia con el rol vigente y devuelve «ok» o «SQLSTATE: mensaje».
create function tests.cb_intento(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ': ' || sqlerrm;
end $$;

-- Aplica un evento como el rol de la función de borde y devuelve el resultado.
create function tests.cb_evento(p jsonb) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  reset role;
  set local role ops_cobro;
  select cobro.aplicar_evento(p) into r;
  reset role;
  return r;
end $$;

-- Evento de suscripción en el formato que entrega la función de borde.
create function tests.cb_sub(p_id text, p_tipo text, p_creado bigint, p_cliente text, p_sub text, p_estado text,
                             p_plan text, p_compl text[] default '{}', p_trab int default 2, p_live text default 'false',
                             p_modalidad text default 'mensual') returns jsonb
language sql immutable as $$
  select jsonb_build_object('id', p_id, 'tipo', p_tipo, 'creado', p_creado, 'livemode', p_live::boolean,
    'customer', p_cliente,
    'suscripcion', jsonb_build_object('id', p_sub, 'estado', p_estado, 'plan', p_plan, 'modalidad', p_modalidad,
      'trabajadores', p_trab, 'complementos', to_jsonb(p_compl), 'asientos_item_id', 'si_PRUEBA1', 'total_centimos', 9999, 'moneda', 'eur',
      'periodo_inicio', 1800000000, 'periodo_fin', 1802592000, 'cancelar_al_final', false, 'antigua', false))
$$;

create function tests.cb_activo(p text, p_mod text) returns boolean language sql stable security definer as $$
  select app.modulo_activo_en(tests.id('tenant-' || p), p_mod) $$;

-- ---------------------------------------------------------------------------------------------
-- 1. Aislamiento por RLS
-- ---------------------------------------------------------------------------------------------
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from cobro.suscripcion), 1::bigint, 'el administrador de A ve una sola suscripción');
select is((select tenant_id from cobro.suscripcion), tests.id('tenant-a'), 'y es la de A');
select is((select count(*) from cobro.cliente_stripe), 1::bigint, 've un solo cliente de Stripe');
select is((select count(*) from cobro.sesion_checkout), 1::bigint, 'una sola sesión de Checkout');
select is((select count(*) from cobro.evento_webhook), 1::bigint, 'un solo evento');
select is((select plan from cobro.plan_tenant), 'profesional', 'su plan es el de A y solo ve uno');
select is((select count(*) from cobro.plan_tenant where tenant_id = tests.id('tenant-b')), 0::bigint, 'no ve el plan de B');
select is((select count(*) from cobro.cola_asientos), 0::bigint, 'ni cola de asientos ajena');
select is((select count(*) from cobro.suscripcion where tenant_id = tests.id('tenant-b')), 0::bigint, 'no ve la suscripción de B por su id');
select is((select count(*) from cobro.evento_webhook where tenant_id = tests.id('tenant-b')), 0::bigint, 'ni sus eventos');
select is(tests.cb_intento($$select resultado, stripe_creado from cobro.evento_webhook$$), 'ok', 'lee las columnas públicas del evento');
select alike(tests.cb_intento($$select tenant_id, stripe_event_id from cobro.evento_webhook$$), 'ok', 'incluidas las claves');

select tests.actuar('admin_tenant', 'b');
select is((select tenant_id from cobro.suscripcion), tests.id('tenant-b'), 'el administrador de B ve solo la suya');
select is((select count(*) from cobro.sesion_checkout where tenant_id = tests.id('tenant-a')), 0::bigint, 'y ninguna sesión de A');

select tests.actuar('admin_tenant', 'c');
select is((select count(*) from cobro.suscripcion), 0::bigint, 'el administrador de C, que aún no contrató, no ve ninguna suscripción');
select is((select count(*) from cobro.cliente_stripe), 1::bigint, 'pero sí su propio cliente de Stripe');

-- Quien no es administrador del cliente no ve nada de cobro.
select tests.actuar('operario', 'a');
select is((select count(*) from cobro.suscripcion) + (select count(*) from cobro.cliente_stripe)
          + (select count(*) from cobro.sesion_checkout) + (select count(*) from cobro.evento_webhook), 0::bigint,
  'un operario de A no ve nada de cobro');
select tests.actuar('supervisor', 'a');
select is((select count(*) from cobro.suscripcion), 0::bigint, 'un supervisor tampoco');
select tests.actuar('dispatcher', 'a');
select is((select count(*) from cobro.suscripcion), 0::bigint, 'ni un dispatcher');
select tests.actuar('superadmin', 'a');
select is((select count(*) from cobro.suscripcion), 0::bigint, 'un superadministrador sin cliente no lee suscripciones por la API');
select tests.sin_sesion();
select is((select count(*) from cobro.suscripcion), 0::bigint, 'sin claims no se ve nada');
reset role;
set local role anon;
select alike(tests.cb_intento($$select * from cobro.suscripcion$$), '42501:%', 'anon no tiene permiso sobre la suscripción');
reset role;

-- ---------------------------------------------------------------------------------------------
-- 2. Nadie escribe desde la API
-- ---------------------------------------------------------------------------------------------
select tests.actuar('admin_tenant', 'a');
select alike(tests.cb_intento($$update cobro.suscripcion set estado = 'canceled'$$), '42501:%', 'el administrador no actualiza su suscripción');
select alike(tests.cb_intento($$update cobro.suscripcion set trabajadores = 99$$), '42501:%', 'ni cambia los trabajadores');
select alike(tests.cb_intento($$update cobro.plan_tenant set plan = 'completo'$$), '42501:%', 'ni se sube de plan');
select alike(tests.cb_intento($$update cobro.precio set importe_centimos = 1$$), '42501:%', 'ni toca los precios');
select alike(tests.cb_intento($$delete from cobro.plan_modulo$$), '42501:%', 'ni la equivalencia plan a módulos');
select alike(tests.cb_intento($$delete from cobro.suscripcion$$), '42501:%', 'ni la borra');
select alike(tests.cb_intento(format($$insert into cobro.suscripcion (tenant_id, stripe_subscription_id, estado, plan, total_mensual_centimos, ultimo_evento_id, ultimo_evento_creado) values (%L, 'sub_X', 'active', 'esencial', 0, 'evt_x', now())$$, tests.id('tenant-a'))),
  '42501:%', 'ni inserta una');
select alike(tests.cb_intento($$insert into cobro.cliente_stripe (tenant_id, stripe_customer_id) values (gen_random_uuid(), 'cus_X')$$), '42501:%', 'ni un cliente de Stripe');
select alike(tests.cb_intento($$update cobro.sesion_checkout set estado = 'completada'$$), '42501:%', 'ni toca sus sesiones de Checkout');
select alike(tests.cb_intento($$delete from cobro.evento_webhook$$), '42501:%', 'ni borra eventos para repetirlos');
select alike(tests.cb_intento($$select * from cobro.aplicar_evento('{}'::jsonb)$$), '42501:%', 'no ejecuta la aplicación de eventos');
select alike(tests.cb_intento($$select cobro.borde_contexto(gen_random_uuid())$$), '42501:%', 'ni las funciones de borde');
select alike(tests.cb_intento($$select cobro.fijar_modulo_por_cobro(gen_random_uuid(), 'cuadrantes', true, 'x')$$), '42501:%', 'ni la que enciende módulos');
select alike(tests.cb_intento($$select cobro.aplicar_plan(gen_random_uuid(), 'completo', '{}', 'x', 'plataforma', null, null)$$), '42501:%', 'ni la que aplica un plan');
reset role;
select is((select estado from cobro.suscripcion where tenant_id = tests.id('tenant-a')), 'active', 'la suscripción de A sigue intacta');

-- El rol de borde solo ejecuta funciones: no lee ni escribe tablas.
set local role ops_cobro;
select alike(tests.cb_intento($$select * from cobro.suscripcion$$), '42501:%', 'ops_cobro no lee la tabla de suscripciones');
select alike(tests.cb_intento($$update cobro.suscripcion set estado = 'canceled'$$), '42501:%', 'ni la escribe');
select alike(tests.cb_intento($$select * from core.modulo_tenant$$), '42501:%', 'ni lee los módulos');
select alike(tests.cb_intento($$select cobro.fijar_modulo_por_cobro(gen_random_uuid(), 'cuadrantes', true, 'x')$$), '42501:%', 'ni llama a la función interna de módulos');
reset role;


-- ---------------------------------------------------------------------------------------------
-- 3. Funciones de borde de Checkout
-- ---------------------------------------------------------------------------------------------
set local role ops_cobro;
select is((cobro.borde_contexto(tests.id('user-admin_tenant-c'))) ->> 'tenant_id', tests.id('tenant-c')::text, 'el contexto del administrador de C es C');
select is((cobro.borde_contexto(tests.id('user-admin_tenant-c'))) ->> 'plan', 'gratis', 'con plan Gratis');
select is((cobro.borde_contexto(tests.id('user-admin_tenant-c'))) ->> 'tope_trabajadores', '5', 'y tope de 5 trabajadores');
select is((cobro.borde_contexto(tests.id('user-operario-a'))), null::jsonb, 'un operario no obtiene contexto de cobro');
select is((cobro.borde_contexto(tests.id('user-superadmin'))), null::jsonb, 'ni un superadministrador');
select is((cobro.borde_contexto(gen_random_uuid())), null::jsonb, 'ni una cuenta desconocida');
select is(cobro.borde_asegurar_cliente(tests.id('tenant-c'), 'cus_OTRODISTINTO'), 'cus_PRUEBACCC', 'asegurar cliente devuelve el que ya había, sin cambiarlo');
select lives_ok(format($$select cobro.borde_registrar_sesion(%L, %L, 'cs_test_NUEVAC', 'profesional', 'anual', 2, 'guiada', '{api_webhooks}', 'subscription', 58000, 14900, 'es_europa')$$, tests.id('tenant-c'), tests.id('user-admin_tenant-c')),
  'registra una sesión de Checkout');
select lives_ok(format($$select cobro.borde_registrar_sesion(%L, %L, 'cs_test_NUEVAC', 'profesional', 'anual', 2, 'guiada', '{api_webhooks}', 'subscription', 58000, 14900, 'es_europa')$$, tests.id('tenant-c'), tests.id('user-admin_tenant-c')),
  'registrar otra vez la misma sesión (doble clic en Contratar) no es un error');
select alike(tests.cb_intento(format($$select cobro.borde_registrar_sesion(%L, %L, 'cs_test_PRUEBAAAA', 'profesional', 'anual', 2, null, '{}', 'subscription', 1, 0, 'es_europa')$$, tests.id('tenant-c'), tests.id('user-admin_tenant-c'))),
  '42501:%', 'pero una sesión que ya es de otro cliente se rechaza');
select alike(tests.cb_intento(format($$select cobro.borde_registrar_sesion(%L, %L, 'cs_test_MALA', 'profesional', 'anual', 2, null, '{}', 'subscription', -1, 0, 'es_europa')$$, tests.id('tenant-c'), tests.id('user-admin_tenant-c'))),
  '23514:%', 'un total negativo se rechaza');
select alike(tests.cb_intento(format($$select cobro.borde_registrar_sesion(%L, %L, 'cs_test_MALA2', 'gratis', 'anual', 2, null, '{}', 'subscription', 1, 0, 'es_europa')$$, tests.id('tenant-c'), tests.id('user-admin_tenant-c'))),
  '23514:%', 'el plan Gratis no se contrata');
select is(((cobro.borde_estado(tests.id('user-admin_tenant-c'))) -> 'ultima_sesion' ->> 'estado'), 'abierta', 'el estado muestra la sesión abierta');
select is(((cobro.borde_estado(tests.id('user-admin_tenant-c'))) -> 'ultima_sesion' ->> 'instalacion'), 'guiada', 'con su paquete de instalación');
select is(((cobro.borde_estado(tests.id('user-admin_tenant-c'))) -> 'suscripcion'), 'null'::jsonb, 'y todavía ninguna suscripción');
reset role;
select is((select creada_por is not null and creada_por <> tests.id('user-admin_tenant-c') from cobro.sesion_checkout where stripe_session_id = 'cs_test_NUEVAC'),
  true, 'la sesión guarda el seudónimo del administrador, no su cuenta');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-c') and accion = 'cobro.iniciar_checkout'), 1::bigint,
  'abrir el Checkout queda en la auditoría, una sola vez aunque se repita');
select is((select count(*) from cobro.sesion_checkout where tenant_id = tests.id('tenant-c')), 1::bigint, 'y la sesión no se duplica');

-- ---------------------------------------------------------------------------------------------
-- 4. Aplicación de eventos (cliente C, que parte en Gratis y sin módulos de cobro)
-- ---------------------------------------------------------------------------------------------
-- Antes, la plataforma le dio un módulo por contrato: el cobro no debe tocarlo nunca.
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-c'), 'pases_temporales', true);

select throws_ok(format($$select tests.cb_evento(%L)$$, tests.cb_sub('evt_LIVE1', 'customer.subscription.created', 1800000000, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'profesional', '{}', 2, 'true')),
  '22023', 'Evento fuera del modo de prueba rechazado', 'un evento con livemode true se rechaza');
select is((select count(*) from cobro.evento_webhook where stripe_event_id = 'evt_LIVE1'), 0::bigint, 'y no deja ni rastro de idempotencia');
select throws_ok(format($$select tests.cb_evento(%L::jsonb - 'livemode')$$, tests.cb_sub('evt_LIVE2', 'customer.subscription.created', 1800000000, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'profesional')),
  '22023', 'Evento fuera del modo de prueba rechazado', 'sin livemode también se rechaza (falla cerrado)');

select is((tests.cb_evento(tests.cb_sub('evt_DESC1', 'customer.subscription.created', 1800000000, 'cus_NOEXISTE', 'sub_X1', 'active', 'profesional'))) ->> 'resultado',
  'cliente_desconocido', 'un cliente de Stripe desconocido se registra y no se aplica');
select is((select tenant_id is null from cobro.evento_webhook where stripe_event_id = 'evt_DESC1'), true, 'sin tenant');

-- Un tenant_id que viniera en los metadatos no se usa: manda el cliente de Stripe.
select is((tests.cb_evento(jsonb_set(tests.cb_sub('evt_META1', 'customer.subscription.created', 1800000001, 'cus_PRUEBACCC', 'sub_CCC1', 'incomplete', 'profesional'),
  '{suscripcion,tenant_metadata}', to_jsonb(tests.id('tenant-a'))))) ->> 'tenant_id', tests.id('tenant-c')::text,
  'el evento se aplica al cliente de Stripe, aunque el metadato nombre a A');
select is((select count(*) from core.modulo_tenant where tenant_id = tests.id('tenant-c') and modulo = 'cuadrantes'), 0::bigint, 'incomplete no enciende los módulos del plan');
select is((select plan from cobro.plan_tenant where tenant_id = tests.id('tenant-c')), 'gratis', 'y la empresa sigue en Gratis');

-- Alta: active, plan Profesional, 3 trabajadores.
select is((tests.cb_evento(tests.cb_sub('evt_C2', 'customer.subscription.updated', 1800000100, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'profesional', '{}', 3))) ->> 'resultado',
  'aplicado', 'active con plan Profesional se aplica');
select is(tests.cb_activo('c', 'cuadrantes') and tests.cb_activo('c', 'ausencias') and tests.cb_activo('c', 'metodos_fichaje'), true, 'C tiene los módulos de Profesional y los de Esencial');
select is(tests.cb_activo('c', 'placas_nfc') or tests.cb_activo('c', 'rondas'), false, 'y no los de Completo');
select is((select plan || '/' || modalidad || '/' || trabajadores || '/' || estado from cobro.suscripcion where tenant_id = tests.id('tenant-c')),
  'profesional/mensual/3/active', 'la suscripción local queda con plan, modalidad, trabajadores y estado');
select is((select plan || '/' || fuente from cobro.plan_tenant where tenant_id = tests.id('tenant-c')), 'profesional/suscripcion', 'y el plan de la empresa cambia');
select is((select permanencia_hasta is null from cobro.suscripcion where tenant_id = tests.id('tenant-c')),
  true, 'la modalidad mensual no fija permanencia (D-119: ninguna modalidad la tiene)');
select is(tests.cb_activo('a', 'cuadrantes') and tests.cb_activo('b', 'placas_nfc'), true, 'A y B siguen con lo suyo');

create function tests.cb_huella(p text) returns text language sql stable security definer as $$
  select md5(coalesce((select row(s.*)::text from cobro.suscripcion s where s.tenant_id = tests.id('tenant-' || p)), '') || '|'
          || coalesce((select row(t.*)::text from cobro.plan_tenant t where t.tenant_id = tests.id('tenant-' || p)), '') || '|'
          || coalesce((select string_agg(m.modulo || m.activo::text, ',' order by m.modulo) from core.modulo_tenant m where m.tenant_id = tests.id('tenant-' || p)), '') || '|'
          || (select count(*) from ledger.auditoria_admin a where a.tenant_id = tests.id('tenant-' || p))::text || '|'
          || (select count(*) from cobro.evento_webhook e where e.tenant_id = tests.id('tenant-' || p))::text) $$;
insert into tests.cb values ('huella_b', tests.cb_huella('b')), ('huella_a', tests.cb_huella('a'));
insert into tests.cb values ('huella_c', tests.cb_huella('c'));

-- Idempotencia.
select is((tests.cb_evento(tests.cb_sub('evt_C2', 'customer.subscription.updated', 1800000100, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'profesional', '{}', 3))) ->> 'resultado',
  'duplicado', 'repetir el mismo evento devuelve duplicado');
select is(tests.cb_huella('c'), (select v from tests.cb where n = 'huella_c'), 'y no cambia suscripción, plan, módulos, auditoría ni eventos');
select is((select count(*) from cobro.evento_webhook where stripe_event_id = 'evt_C2'), 1::bigint, 'hay una sola fila del evento');
select is((tests.cb_evento(tests.cb_sub('evt_C2', 'customer.subscription.updated', 1800000100, 'cus_PRUEBACCC', 'sub_CCC1', 'canceled', 'completo', '{}', 9))) ->> 'resultado',
  'duplicado', 'un identificador repetido con otro contenido tampoco se aplica');
select is(tests.cb_huella('c'), (select v from tests.cb where n = 'huella_c'), 'sin ningún cambio');

-- Orden.
select is((tests.cb_evento(tests.cb_sub('evt_C0', 'customer.subscription.updated', 1800000050, 'cus_PRUEBACCC', 'sub_CCC1', 'canceled', 'profesional'))) ->> 'resultado',
  'obsoleto', 'un evento anterior al último aplicado es obsoleto');
select is((select estado from cobro.suscripcion where tenant_id = tests.id('tenant-c')), 'active', 'la suscripción sigue active');
select is(tests.cb_activo('c', 'cuadrantes'), true, 'y los módulos siguen encendidos');
select is((select resultado from cobro.evento_webhook where stripe_event_id = 'evt_C0'), 'obsoleto', 'el evento obsoleto queda registrado');

-- Bajada de plan: de Profesional a Esencial apaga lo de Profesional y deja lo de Esencial.
select is((tests.cb_evento(tests.cb_sub('evt_C3', 'customer.subscription.updated', 1800000200, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'esencial', '{}', 4))) -> 'modulos_apagados' @> '["ausencias", "cuadrantes"]'::jsonb,
  true, 'bajar de plan apaga los módulos de Profesional');
select is(tests.cb_activo('c', 'ausencias') or tests.cb_activo('c', 'cuadrantes'), false, 'ausencias y cuadrantes quedan apagados');
select is(tests.cb_activo('c', 'metodos_fichaje') and tests.cb_activo('c', 'base_conocimiento'), true, 'los de Esencial siguen encendidos');
select is((select trabajadores from cobro.suscripcion where tenant_id = tests.id('tenant-c')), 4, 'los trabajadores se actualizan');

-- Periodo de gracia.
select is((tests.cb_evento(tests.cb_sub('evt_C4', 'customer.subscription.updated', 1800000300, 'cus_PRUEBACCC', 'sub_CCC1', 'past_due', 'esencial', '{}', 4))) ->> 'estado',
  'past_due', 'past_due se aplica');
select is(tests.cb_activo('c', 'metodos_fichaje'), true, 'con impago pendiente los módulos siguen (periodo de gracia)');

-- Otra suscripción mientras hay una vigente.
select is((tests.cb_evento(tests.cb_sub('evt_C5', 'customer.subscription.created', 1800000310, 'cus_PRUEBACCC', 'sub_CCC2', 'active', 'completo'))) ->> 'resultado',
  'segunda_suscripcion_ignorada', 'una segunda suscripción con la primera vigente no la pisa');
select is((select stripe_subscription_id from cobro.suscripcion where tenant_id = tests.id('tenant-c')), 'sub_CCC1', 'la vigente sigue siendo la primera');
select is(tests.cb_activo('c', 'placas_nfc'), false, 'y no enciende lo de la segunda');

-- Datos imposibles: error, y el evento no queda registrado para poder reintentarlo.
select throws_ok(format($$select tests.cb_evento(%L)$$, tests.cb_sub('evt_C7', 'customer.subscription.updated', 1800000350, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'inventado')),
  '22023', 'Plan de la suscripción no válido: inventado', 'un plan fuera del catálogo se rechaza');
select is((select count(*) from cobro.evento_webhook where stripe_event_id = 'evt_C7'), 0::bigint, 'sin dejar la fila de idempotencia (Stripe lo reintentará)');
select throws_ok(format($$select tests.cb_evento(%L)$$, tests.cb_sub('evt_C7c', 'customer.subscription.updated', 1800000352, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'esencial', '{inventado}')),
  '22023', 'Complementos fuera del catálogo', 'un complemento fuera del catálogo se rechaza');
select throws_ok(format($$select tests.cb_evento(%L)$$, tests.cb_sub('evt_C7d', 'customer.subscription.updated', 1800000353, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'esencial', '{}', 2, 'false', 'quincenal')),
  '22023', 'Modalidad de la suscripción no válida: quincenal', 'una modalidad desconocida se rechaza');
select throws_ok(format($$select tests.cb_evento(%L)$$, tests.cb_sub('evt_C7b', 'customer.subscription.updated', 1800000351, 'cus_PRUEBACCC', 'sub_CCC1', 'raro', 'esencial')),
  '22023', 'Estado de suscripción no válido: raro', 'un estado desconocido se rechaza');
select throws_ok(format($$select tests.cb_evento(%L)$$, tests.cb_sub('evt_C7e', 'customer.subscription.updated', 1800000354, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'gratis')),
  '22023', 'Plan de la suscripción no válido: gratis', 'una suscripción no puede ser del plan Gratis');

-- Una suscripción del modelo anterior (precios por centro) no se aplica.
select is((tests.cb_evento(jsonb_set(tests.cb_sub('evt_ANT1', 'customer.subscription.updated', 1800000360, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'esencial'), '{suscripcion,antigua}', 'true'))) ->> 'resultado',
  'suscripcion_antigua_ignorada', 'una suscripción con precios del modelo anterior se registra y se ignora');

-- Impago definitivo: la empresa vuelve a Gratis, se apagan los módulos del cobro y se respeta el del contrato.
select is((tests.cb_evento(tests.cb_sub('evt_C6', 'customer.subscription.updated', 1800000400, 'cus_PRUEBACCC', 'sub_CCC1', 'unpaid', 'esencial', '{}', 4))) ->> 'estado',
  'unpaid', 'unpaid se aplica');
select is((select plan from cobro.plan_tenant where tenant_id = tests.id('tenant-c')), 'gratis', 'la empresa vuelve al plan Gratis');
select is(tests.cb_activo('c', 'pases_temporales'), true, 'el módulo que dio la plataforma por contrato no se toca');
select is(tests.cb_activo('c', 'ausencias'), false, 'y siguen apagados los de pago');

-- Se recupera con el plan Completo y un complemento.
select is((tests.cb_evento(tests.cb_sub('evt_C8', 'customer.subscription.updated', 1800000500, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'completo', '{api_webhooks}', 4, 'false', 'anual'))) -> 'modulos_encendidos' @> '["placas_nfc", "api_webhooks", "rondas"]'::jsonb,
  true, 'al pagar el plan Completo se encienden sus módulos y los del complemento');
select is(tests.cb_activo('c', 'dispositivo_registrado_obligatorio'), false, 'el módulo «disponible» (política) no se enciende solo');
select is((select permanencia_hasta is null from cobro.suscripcion where tenant_id = tests.id('tenant-c')), true, 'la modalidad anual no tiene permanencia');

-- Sesiones de Checkout.
select is((tests.cb_evento(jsonb_build_object('id', 'evt_S1', 'tipo', 'checkout.session.completed', 'creado', 1800000510, 'livemode', false,
  'customer', 'cus_PRUEBACCC', 'sesion', jsonb_build_object('id', 'cs_test_NUEVAC', 'modo', 'subscription', 'pagada', true)))) ->> 'resultado', 'sesion_actualizada', 'checkout.session.completed actualiza la sesión');
select is((select estado from cobro.sesion_checkout where stripe_session_id = 'cs_test_NUEVAC'), 'completada', 'que queda completada');
select is((tests.cb_evento(jsonb_build_object('id', 'evt_S2', 'tipo', 'checkout.session.expired', 'creado', 1800000520, 'livemode', false,
  'customer', 'cus_PRUEBACCC', 'sesion', jsonb_build_object('id', 'cs_test_NUEVAC')))) ->> 'resultado', 'sesion_desconocida', 'una expiración tardía no degrada una sesión completada');
select is((select estado from cobro.sesion_checkout where stripe_session_id = 'cs_test_NUEVAC'), 'completada', 'sigue completada');
update cobro.sesion_checkout set estado = 'abierta' where stripe_session_id = 'cs_test_PRUEBAAAA';
select is((tests.cb_evento(jsonb_build_object('id', 'evt_S3', 'tipo', 'checkout.session.expired', 'creado', 1800000530, 'livemode', false,
  'customer', 'cus_PRUEBACCC', 'sesion', jsonb_build_object('id', 'cs_test_PRUEBAAAA')))) ->> 'resultado', 'sesion_desconocida',
  'un evento de C no toca la sesión de Checkout de A');
select is((select estado from cobro.sesion_checkout where stripe_session_id = 'cs_test_PRUEBAAAA'), 'abierta', 'la de A sigue como estaba');
select is((tests.cb_evento(jsonb_build_object('id', 'evt_I1', 'tipo', 'invoice.paid', 'creado', 1800000540, 'livemode', false, 'customer', 'cus_PRUEBACCC'))) ->> 'resultado',
  'ignorado', 'un evento de otro tipo se registra y se ignora');

-- Baja y nueva contratación.
select is((tests.cb_evento(tests.cb_sub('evt_C9', 'customer.subscription.deleted', 1800000600, 'cus_PRUEBACCC', 'sub_CCC1', 'active', 'completo', '{api_webhooks}', 4, 'false', 'anual'))) ->> 'estado',
  'canceled', 'customer.subscription.deleted cancela, diga lo que diga el estado del objeto');
select is(tests.cb_activo('c', 'rondas') or tests.cb_activo('c', 'placas_nfc') or tests.cb_activo('c', 'api_webhooks'), false, 'se apagan los módulos del cobro');
select is(tests.cb_activo('c', 'pases_temporales'), true, 'y se conserva el del contrato');
select is((tests.cb_evento(tests.cb_sub('evt_C10', 'customer.subscription.created', 1800000700, 'cus_PRUEBACCC', 'sub_CCC2', 'active', 'profesional', '{}', 1))) ->> 'resultado',
  'aplicado', 'tras cancelar, una suscripción nueva sí sustituye a la vieja');
select is((select stripe_subscription_id from cobro.suscripcion where tenant_id = tests.id('tenant-c')), 'sub_CCC2', 'y pasa a ser la vigente');
select is(tests.cb_activo('c', 'ausencias'), true, 'con sus módulos');
select is((select permanencia_hasta is null from cobro.suscripcion where tenant_id = tests.id('tenant-c')), true, 'la suscripción mensual nueva tampoco tiene permanencia (D-119)');

-- Aislamiento: nada de lo anterior tocó a A ni a B.
select is(tests.cb_huella('b'), (select v from tests.cb where n = 'huella_b'), 'la suscripción, plan, módulos y auditoría de B no cambiaron');
select is((select estado || trabajadores from cobro.suscripcion where tenant_id = tests.id('tenant-a')), 'active3', 'la suscripción de A no cambió');

-- Un evento de A solo afecta a A.
select is((tests.cb_evento(tests.cb_sub('evt_A1', 'customer.subscription.updated', 1900000000, 'cus_PRUEBAAAA', 'sub_PRUEBAAAA', 'active', 'completo', '{}', 5))) ->> 'tenant_id',
  tests.id('tenant-a')::text, 'un evento del cliente de A se aplica a A');
select is(tests.cb_activo('a', 'placas_nfc'), true, 'A tiene sus módulos');
select is(tests.cb_huella('b'), (select v from tests.cb where n = 'huella_b'), 'y B sigue igual');

-- Lo que ve el administrador de C por la API después de todo.
select tests.actuar('admin_tenant', 'c');
select is((select estado || '/' || trabajadores from cobro.suscripcion), 'active/1', 'el administrador de C lee su suscripción actualizada');
select is((select count(*) from cobro.evento_webhook where resultado = 'aplicado'), 8::bigint, 'y sus eventos aplicados');
select is((select count(*) from cobro.evento_webhook where tenant_id is null), 0::bigint, 'sin ver el evento sin cliente');
reset role;

-- Auditoría y cadenas íntegras.
select is((select despues::jsonb ->> 'referencia' from ledger.auditoria_admin where tenant_id = tests.id('tenant-c') and accion = 'cobro.desactivar_modulo' order by seq limit 1),
  'stripe:evt_C3', 'la primera baja de módulo cita el evento de Stripe como referencia');
select ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-c') and accion = 'cobro.activar_modulo') >= 10,
  'cada encendido de módulo queda en la auditoría de C con la acción de cobro');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-c') and accion = 'cobro.suscripcion'), 8::bigint,
  'y cada cambio de suscripción aplicado');
select ok((select count(*) from ledger.auditoria_admin where tenant_id = tests.id('tenant-c') and accion = 'cobro.plan') >= 4, 'y cada cambio de plan');
select is((ledger.verificar_auditoria(tests.id('tenant-a'))) ->> 'ok', 'true', 'la cadena de auditoría de A verifica');
select is((ledger.verificar_auditoria(tests.id('tenant-b'))) ->> 'ok', 'true', 'la de B');
select is((ledger.verificar_auditoria(tests.id('tenant-c'))) ->> 'ok', 'true', 'y la de C');

-- Capacidad apagada (D-119): la permanencia sigue siendo un dato configurable por plan y modalidad. Con un valor mayor que cero el
-- mecanismo la fija; con 0 (el estado real) no. Todo dentro de esta transacción, que se revierte.
update cobro.modalidad_plan set permanencia_meses = 6 where modalidad = 'mensual' and plan = 'profesional';
select is((tests.cb_evento(tests.cb_sub('evt_C11', 'customer.subscription.updated', 1800000800, 'cus_PRUEBACCC', 'sub_CCC2', 'active', 'profesional', '{}', 2))) ->> 'resultado',
  'aplicado', 'con la capacidad de permanencia encendida en la configuración, el evento se aplica');
select is((select permanencia_hasta is not null and permanencia_hasta > periodo_inicio + interval '170 days' from cobro.suscripcion where tenant_id = tests.id('tenant-c')),
  true, 'y el mecanismo fija la permanencia de 6 meses (capacidad apagada, no borrada)');
update cobro.modalidad_plan set permanencia_meses = 0 where modalidad = 'mensual' and plan = 'profesional';
select is((select sum(permanencia_meses) from cobro.modalidad_plan), 0::bigint, 'con la configuración devuelta a 0, ninguna modalidad tiene permanencia');

select * from finish();
rollback;
