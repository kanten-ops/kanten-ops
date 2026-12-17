-- Datos de cobro para 08_cobro_stripe.test.sql. Se carga DESPUÉS de fixtures/nucleo.sql (clientes A
-- y B con sus usuarios) y añade un cliente C sin cobro, con su administrador, y las filas de cobro
-- de A y B. Todo sintético: ningún identificador de Stripe de aquí existe.

insert into core.tenant (id, nombre) values (tests.id('tenant-c'), 'Empresa simulada C');
insert into auth.users (id, email) values (tests.id('user-admin_tenant-c'), 'admin_tenant-c@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('user-admin_tenant-c'), tests.id('tenant-c'), 'admin_tenant');

insert into cobro.cliente_stripe (tenant_id, stripe_customer_id) values
  (tests.id('tenant-a'), 'cus_PRUEBAAAA'), (tests.id('tenant-b'), 'cus_PRUEBABBB'), (tests.id('tenant-c'), 'cus_PRUEBACCC');

-- A: plan Profesional mensual con 3 trabajadores; B: plan Completo anual con 1 trabajador y un complemento.
insert into cobro.suscripcion (tenant_id, stripe_subscription_id, estado, plan, modalidad, trabajadores, complementos, modulos,
                               modulos_aplicados, total_mensual_centimos, ultimo_evento_id, ultimo_evento_creado) values
  (tests.id('tenant-a'), 'sub_PRUEBAAAA', 'active', 'profesional', 'mensual', 3, '{}', '{cuadrantes,ausencias}', '{cuadrantes,ausencias}', 2900, 'evt_fixtureA', now()),
  (tests.id('tenant-b'), 'sub_PRUEBABBB', 'active', 'completo', 'anual', 1, '{api_webhooks}', '{placas_nfc,api_webhooks}', '{placas_nfc,api_webhooks}', 29000, 'evt_fixtureB', now());
insert into core.modulo_tenant (tenant_id, modulo, activo) values
  (tests.id('tenant-a'), 'cuadrantes', true), (tests.id('tenant-a'), 'ausencias', true) on conflict do nothing;
insert into cobro.plan_tenant (tenant_id, plan, modalidad, mercado, fuente, modulos_aplicados) values
  (tests.id('tenant-a'), 'profesional', 'mensual', 'es_europa', 'suscripcion', '{cuadrantes,ausencias}'),
  (tests.id('tenant-b'), 'completo', 'anual', 'es_europa', 'suscripcion', '{placas_nfc,api_webhooks}'),
  (tests.id('tenant-c'), 'gratis', null, 'es_europa', 'gratis', '{}');

insert into cobro.sesion_checkout (stripe_session_id, tenant_id, plan, modalidad, trabajadores, complementos, total_mensual_centimos, estado) values
  ('cs_test_PRUEBAAAA', tests.id('tenant-a'), 'profesional', 'mensual', 3, '{}', 2900, 'completada'),
  ('cs_test_PRUEBABBB', tests.id('tenant-b'), 'completo', 'anual', 1, '{api_webhooks}', 29000, 'completada');

insert into cobro.evento_webhook (stripe_event_id, tenant_id, tipo, stripe_creado, resultado) values
  ('evt_fixtureA', tests.id('tenant-a'), 'customer.subscription.created', now(), 'aplicado'),
  ('evt_fixtureB', tests.id('tenant-b'), 'customer.subscription.created', now(), 'aplicado');
