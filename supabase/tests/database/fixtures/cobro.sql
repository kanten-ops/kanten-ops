-- Datos de cobro para 08_cobro_stripe.test.sql. Se carga DESPUÉS de fixtures/nucleo.sql (clientes A
-- y B con sus usuarios) y añade un cliente C sin cobro, con su administrador, y las filas de cobro
-- de A y B. Todo sintético: ningún identificador de Stripe de aquí existe.

insert into core.tenant (id, nombre) values (tests.id('tenant-c'), 'Empresa simulada C');
insert into auth.users (id, email) values (tests.id('user-admin_tenant-c'), 'admin_tenant-c@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('user-admin_tenant-c'), tests.id('tenant-c'), 'admin_tenant');

insert into cobro.cliente_stripe (tenant_id, stripe_customer_id) values
  (tests.id('tenant-a'), 'cus_PRUEBAAAA'), (tests.id('tenant-b'), 'cus_PRUEBABBB'), (tests.id('tenant-c'), 'cus_PRUEBACCC');

insert into cobro.suscripcion (tenant_id, stripe_subscription_id, estado, centros, modulos, modulos_aplicados,
                               total_mensual_centimos, ultimo_evento_id, ultimo_evento_creado) values
  (tests.id('tenant-a'), 'sub_PRUEBAAAA', 'active', 3, '{cuadrantes,ausencias}', '{cuadrantes,ausencias}', 4200, 'evt_fixtureA', now()),
  (tests.id('tenant-b'), 'sub_PRUEBABBB', 'active', 1, '{placas_nfc}', '{placas_nfc}', 1300, 'evt_fixtureB', now());

insert into cobro.sesion_checkout (stripe_session_id, tenant_id, centros, modulos, total_mensual_centimos, estado) values
  ('cs_test_PRUEBAAAA', tests.id('tenant-a'), 3, '{cuadrantes,ausencias}', 4200, 'completada'),
  ('cs_test_PRUEBABBB', tests.id('tenant-b'), 1, '{placas_nfc}', 1300, 'completada');

insert into cobro.evento_webhook (stripe_event_id, tenant_id, tipo, stripe_creado, resultado) values
  ('evt_fixtureA', tests.id('tenant-a'), 'customer.subscription.created', now(), 'aplicado'),
  ('evt_fixtureB', tests.id('tenant-b'), 'customer.subscription.created', now(), 'aplicado');
