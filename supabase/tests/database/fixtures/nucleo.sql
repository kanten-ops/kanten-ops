-- Empresa simulada para las pruebas de aislamiento: dos clientes (A y B) con datos sintéticos.
-- Nada de aquí es real. Se carga dentro de cada archivo de prueba, que termina con rollback.

create schema tests;
grant usage on schema tests to anon, authenticated;
-- El esquema de ayudas de prueba conserva el permiso por defecto; el de ledger no (A3 de la revisión 3).
alter default privileges for role postgres in schema tests grant execute on functions to public;

-- Identificadores deterministas para poder referirse a las filas por nombre.
create function tests.id(p text) returns uuid
language sql immutable as $$ select md5('ops-prueba:' || p)::uuid $$;
grant execute on function tests.id(text) to anon, authenticated;

-- Tablas de negocio con tenant_id, y la tabla tenant, que se identifica por id.
create function tests.tablas() returns text[]
language sql immutable as $$
  select array['tenant', 'sede', 'zona', 'trabajador', 'trabajador_pii', 'rol_usuario',
               'modulo_tenant', 'aceptacion_tos', 'sesion_soporte', 'sesion_soporte_cierre',
               'registro_seguridad']
$$;
grant execute on function tests.tablas() to anon, authenticated;

-- Tablas de core que son de plataforma: no llevan tenant_id ni datos de ningún cliente, de modo
-- que no entran en la matriz de aislamiento. Cada una tiene sus propias pruebas de solo lectura
-- (core.modulo_catalogo en 06_modulos_y_alta_cliente.test.sql y core.bandera_funcion en
-- 34_resolucion_de_modulos.test.sql).
create function tests.tablas_plataforma() returns text[]
language sql immutable as $$ select array['modulo_catalogo', 'bandera_funcion'] $$;
grant execute on function tests.tablas_plataforma() to anon, authenticated;

-- Simula la petición de un usuario con su claim ya firmado por el servidor.
-- p_rol: operario, supervisor, dispatcher, admin_tenant o superadmin. p_t: 'a' o 'b'.
create function tests.actuar(p_rol text, p_t text, p_aal text default 'aal2', p_exp bigint default null)
returns void language plpgsql as $$
declare
  v_user uuid := case p_rol when 'superadmin' then tests.id('user-superadmin')
                            else tests.id('user-' || p_rol || '-' || p_t) end;
  v_claims jsonb;
begin
  reset role;
  v_claims := jsonb_build_object(
    'sub', v_user, 'role', 'authenticated', 'aal', p_aal,
    'exp', coalesce(p_exp, extract(epoch from now())::bigint + 3600));
  if p_rol <> 'superadmin' then
    v_claims := v_claims || jsonb_build_object(
      'ops_tenant_id', tests.id('tenant-' || p_t),
      'ops_rol', p_rol,
      'ops_sedes', case when p_rol in ('operario', 'supervisor')
                           then jsonb_build_array(tests.id('sede-' || p_t || '1'))
                           else '[]'::jsonb end);
  else
    v_claims := v_claims || jsonb_build_object('ops_rol', 'superadmin');
  end if;
  perform set_config('request.jwt.claims', v_claims::text, true);
  set local role authenticated;
end $$;
grant execute on function tests.actuar(text, text, text, bigint) to authenticated;

create function tests.sin_sesion() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role authenticated;
end $$;

-- ---------------------------------------------------------------------------
-- Datos
-- ---------------------------------------------------------------------------
insert into core.tenant (id, nombre) values
  (tests.id('tenant-a'), 'Empresa simulada A'),
  (tests.id('tenant-b'), 'Empresa simulada B');

insert into core.sede (id, tenant_id, nombre) values
  (tests.id('sede-a1'), tests.id('tenant-a'), 'Sede A1'),
  (tests.id('sede-a2'), tests.id('tenant-a'), 'Sede A2'),
  (tests.id('sede-b1'), tests.id('tenant-b'), 'Sede B1');

insert into core.zona (id, tenant_id, sede_id, nombre) values
  (tests.id('zona-a1'), tests.id('tenant-a'), tests.id('sede-a1'), 'Zona A1'),
  (tests.id('zona-a2'), tests.id('tenant-a'), tests.id('sede-a2'), 'Zona A2'),
  (tests.id('zona-b1'), tests.id('tenant-b'), tests.id('sede-b1'), 'Zona B1');

insert into auth.users (id, email)
select tests.id('user-' || r || '-' || t), r || '-' || t || '@prueba.invalid'
  from unnest(array['operario', 'supervisor', 'dispatcher', 'admin_tenant']) r,
       unnest(array['a', 'b']) t;
insert into auth.users (id, email) values
  (tests.id('user-superadmin'), 'superadmin@prueba.invalid'),
  (tests.id('user-huerfano'), 'huerfano@prueba.invalid');

insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
select tests.id('user-' || r || '-' || t), tests.id('tenant-' || t), r::core.rol,
       case when r in ('operario', 'supervisor') then array[tests.id('sede-' || t || '1')] else '{}'::uuid[] end
  from unnest(array['operario', 'supervisor', 'dispatcher', 'admin_tenant']) r,
       unnest(array['a', 'b']) t;
insert into core.rol_usuario (user_id, tenant_id, rol) values
  (tests.id('user-superadmin'), null, 'superadmin');

insert into core.trabajador (id, tenant_id, user_id, sede_id) values
  (tests.id('tr-a1'), tests.id('tenant-a'), tests.id('user-operario-a'), tests.id('sede-a1')),
  (tests.id('tr-a2'), tests.id('tenant-a'), null, tests.id('sede-a2')),
  (tests.id('tr-a3'), tests.id('tenant-a'), null, tests.id('sede-a1')),
  (tests.id('tr-b1'), tests.id('tenant-b'), tests.id('user-operario-b'), tests.id('sede-b1')),
  (tests.id('tr-b2'), tests.id('tenant-b'), null, tests.id('sede-b1'));

insert into core.trabajador_pii (trabajador_id, tenant_id, nombre_cifrado) values
  (tests.id('tr-a1'), tests.id('tenant-a'), '\x0102'),
  (tests.id('tr-a2'), tests.id('tenant-a'), '\x0304'),
  (tests.id('tr-b1'), tests.id('tenant-b'), '\x0506');

-- Los dos clientes tienen los módulos funcionales del catálogo que las pruebas ejercitan
-- (core.modulo_catalogo, D-081). dispositivo_registrado_obligatorio no se activa aquí: la prueba
-- que lo necesita lo enciende y lo apaga ella misma.
insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), m, true
  from unnest(array['a', 'b']) t,
       unnest(array['cuadrantes', 'ofertas_turno', 'ausencias', 'pases_temporales', 'placas_nfc']) m;

insert into core.aceptacion_tos (tenant_id, version, aceptada_por) values
  (tests.id('tenant-a'), 'v1', tests.id('user-admin_tenant-a')),
  (tests.id('tenant-b'), 'v1', tests.id('user-admin_tenant-b'));

-- Sesión de soporte ya caducada sobre B: no debe dar acceso a nadie.
-- Se desactivan los triggers solo aquí, porque el servidor siempre fija inicio a now().
set local session_replication_role = replica;
insert into core.sesion_soporte (id, tenant_id, agente, ticket, motivo, consentimiento_por, inicio, fin) values
  (tests.id('sesion-b-vieja'), tests.id('tenant-b'), tests.id('user-superadmin'), 'T-000',
   'Sesión antigua ya caducada de la simulación', tests.id('user-admin_tenant-b'),
   now() - interval '3 hours', now() - interval '2 hours');
set local session_replication_role = origin;

insert into core.registro_seguridad (tenant_id, tipo) values
  (tests.id('tenant-a'), 'prueba'), (tests.id('tenant-b'), 'prueba');

insert into secure.clave_trabajador (trabajador_id, tenant_id, clave) values
  (tests.id('tr-a1'), tests.id('tenant-a'), '\xaa'),
  (tests.id('tr-b1'), tests.id('tenant-b'), '\xbb');
