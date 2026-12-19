-- Empresas simuladas del nivel de grupo (23_nivel_de_grupo.test.sql). Parte del fixture de pausas e incidencias (clientes A y B con sus
-- cuatro roles y cuatro trabajadores) y añade: C y D (que formarán el segundo grupo) y E (que nunca entra en un grupo), cada una con su
-- administrador; cuentas de administrador de grupo sin ningún rol de empresa; un superadministrador de plataforma; el módulo «grupo»
-- en A y C; trabajadores para cruzar el umbral de privacidad (A tiene 3, C tiene 3, D tiene 2, B tiene 1); incidencias y alertas
-- abiertas de A; y el cobro de A, B y C. Todo es sintético: ningún dato de aquí existe.
\ir pausas.sql

insert into core.tenant (id, nombre) values
  (tests.id('tenant-c'), 'Empresa simulada C'), (tests.id('tenant-d'), 'Empresa simulada D'), (tests.id('tenant-e'), 'Empresa simulada E');
insert into core.sede (id, tenant_id, nombre) values
  (tests.id('sede-c1'), tests.id('tenant-c'), 'Sede C1'),
  (tests.id('sede-d1'), tests.id('tenant-d'), 'Sede D1'),
  (tests.id('sede-e1'), tests.id('tenant-e'), 'Sede E1');

insert into auth.users (id, email)
select tests.id('user-admin_tenant-' || t), 'admin_tenant-' || t || '@prueba.invalid' from unnest(array['c', 'd', 'e']) t;
insert into core.rol_usuario (user_id, tenant_id, rol)
select tests.id('user-admin_tenant-' || t), tests.id('tenant-' || t), 'admin_tenant' from unnest(array['c', 'd', 'e']) t;

-- Trabajadores: C tiene 3, D tiene 2, E tiene 1 (A ya tiene 3 y B 1).
insert into core.trabajador (id, tenant_id, user_id, sede_id) values
  (tests.id('tr-c1'), tests.id('tenant-c'), null, tests.id('sede-c1')),
  (tests.id('tr-c2'), tests.id('tenant-c'), null, tests.id('sede-c1')),
  (tests.id('tr-c3'), tests.id('tenant-c'), null, tests.id('sede-c1')),
  (tests.id('tr-d1'), tests.id('tenant-d'), null, tests.id('sede-d1')),
  (tests.id('tr-d2'), tests.id('tenant-d'), null, tests.id('sede-d1')),
  (tests.id('tr-e1'), tests.id('tenant-e'), null, tests.id('sede-e1'));
-- Datos personales cifrados de una trabajadora de A: el grupo no los toca nunca.
insert into core.trabajador_pii (trabajador_id, tenant_id, nombre_cifrado, documento_cifrado, contacto_cifrado)
values (tests.id('tr-a1'), tests.id('tenant-a'), convert_to('SENTINELA-NOMBRE-ANA', 'UTF8'), convert_to('SENTINELA-DOC-123', 'UTF8'),
        convert_to('SENTINELA-CONTACTO', 'UTF8'));

-- El módulo del nivel de grupo lo tienen las empresas que pueden fundar una organización.
insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), 'grupo', true from unnest(array['a', 'c']) t;

-- Cuentas de grupo: sin ningún rol de empresa, de modo que su sesión no lleva claims de tenant.
insert into auth.users (id, email)
select tests.id('user-' || c), c || '@prueba.invalid' from unnest(array['ga1', 'ga1b', 'ga2', 'libre']) c;
-- Un superadministrador de plataforma: no puede ser administrador de grupo.
insert into auth.users (id, email) values (tests.id('user-superadmin'), 'superadmin@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('user-superadmin'), null, 'superadmin');

-- Sesión de una cuenta de grupo: solo la cuenta firmada y el nivel de autenticación. p_extra añade claims que un cliente falsificaría.
create function tests.actuar_grupo(p_cuenta text, p_aal text default 'aal2', p_extra jsonb default '{}') returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', (jsonb_build_object(
    'sub', tests.id('user-' || p_cuenta), 'role', 'authenticated', 'aal', p_aal,
    'exp', extract(epoch from now())::bigint + 3600) || p_extra)::text, true);
  set local role authenticated;
end $$;

-- Filas que ve la sesión en una tabla; una tabla sin permiso de lectura cuenta como cero filas vistas.
create function tests.vis(p_tabla text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute 'select count(*) from ' || p_tabla into n;
  return n;
exception when insufficient_privilege then
  return 0;
end $$;

-- Filas que toca una sentencia con el rol vigente, o -1 si falla.
create function tests.filas(p_sql text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
exception when others then
  return -1;
end $$;

-- Incidencias de A: dos «sin_entrada» y una «sin_salida» abiertas, y una «sin_entrada» resuelta.
insert into pausas.incidencia (id, tenant_id, sede_id, worker_ref, dia, tipo, clave) values
  (tests.id('inc-1'), tests.id('tenant-a'), tests.id('sede-a1'), tests.wr('tr-a1'), date '2026-12-10', 'sin_entrada', 'g:inc-1'),
  (tests.id('inc-2'), tests.id('tenant-a'), tests.id('sede-a1'), tests.wr('tr-a2'), date '2026-12-10', 'sin_entrada', 'g:inc-2'),
  (tests.id('inc-3'), tests.id('tenant-a'), tests.id('sede-a1'), tests.wr('tr-a1'), date '2026-12-11', 'sin_salida', 'g:inc-3'),
  (tests.id('inc-4'), tests.id('tenant-a'), tests.id('sede-a1'), tests.wr('tr-a2'), date '2026-12-12', 'sin_entrada', 'g:inc-4');
insert into pausas.incidencia_estado (tenant_id, incidencia_id, estado, origen)
values (tests.id('tenant-a'), tests.id('inc-4'), 'resuelta', 'automatico');
-- Alertas de rondas de A: dos «ronda_omitida» abiertas y una cerrada.
insert into ron.alerta (tenant_id, sede_id, tipo, severidad, clave, estado) values
  (tests.id('tenant-a'), tests.id('sede-a1'), 'ronda_omitida', 'alerta', 'g:al-1', 'abierta'),
  (tests.id('tenant-a'), tests.id('sede-a1'), 'ronda_omitida', 'alerta', 'g:al-2', 'abierta'),
  (tests.id('tenant-a'), tests.id('sede-a1'), 'punto_no_leido', 'aviso', 'g:al-3', 'cerrada');

-- Cobro: A en Profesional mensual, B en Completo anual y C en Gratis sin suscripción (como en el fixture de cobro).
insert into cobro.cliente_stripe (tenant_id, stripe_customer_id) values
  (tests.id('tenant-a'), 'cus_GRUPOAAAA'), (tests.id('tenant-b'), 'cus_GRUPOBBBB');
insert into cobro.suscripcion (tenant_id, stripe_subscription_id, estado, plan, modalidad, trabajadores, complementos, modulos,
                               modulos_aplicados, total_mensual_centimos, ultimo_evento_id, ultimo_evento_creado) values
  (tests.id('tenant-a'), 'sub_GRUPOAAAA', 'active', 'profesional', 'mensual', 3, '{}', '{cuadrantes,ausencias}', '{cuadrantes,ausencias}', 2900, 'evt_grupoA', now()),
  (tests.id('tenant-b'), 'sub_GRUPOBBBB', 'active', 'completo', 'anual', 1, '{}', '{placas_nfc}', '{placas_nfc}', 29000, 'evt_grupoB', now());
insert into cobro.plan_tenant (tenant_id, plan, modalidad, mercado, fuente, modulos_aplicados) values
  (tests.id('tenant-a'), 'profesional', 'mensual', 'es_europa', 'suscripcion', '{cuadrantes,ausencias}'),
  (tests.id('tenant-b'), 'completo', 'anual', 'es_europa', 'suscripcion', '{placas_nfc}'),
  (tests.id('tenant-c'), 'gratis', null, 'es_europa', 'gratis', '{}');
