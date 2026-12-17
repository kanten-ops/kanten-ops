-- Cierre del bloque de altas (20261227000100): importación con reparto entre sedes y entre empresas por la
-- plataforma, roles adicionales desde la ficha, ofertas e intercambios idempotentes y cierre de sesiones.
begin;
select no_plan();
\ir fixtures/altas.sql
create table tests.sesion_borrada (u uuid);
-- Superadministrador de plataforma (sin cliente) y tablas de sesión simuladas de auth.
insert into auth.users (id, email) values (tests.id('user-plataforma'), 'plataforma@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol, sedes) values (tests.id('user-plataforma'), null, 'superadmin', '{}');
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null);
create table auth.refresh_tokens (id bigserial primary key, user_id text not null);
insert into auth.sessions (user_id) values (tests.id('user-operario-a')), (tests.id('user-operario-a')), (tests.id('user-operario-b'));
insert into auth.refresh_tokens (user_id) values (tests.id('user-operario-a')::text), (tests.id('user-operario-b')::text);
create function tests.plataforma(p_aal text default 'aal2') returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', tests.id('user-plataforma'), 'role', 'authenticated', 'aal', p_aal,
    'exp', extract(epoch from now())::bigint + 3600, 'kanten_rol', 'superadmin')::text, true);
  set local role authenticated;
end $$;

-- ===========================================================================================
-- 1. Plataforma: empresas e importación en la empresa elegida
-- ===========================================================================================
select tests.plataforma();
select is(jsonb_array_length(api.plataforma_empresas()), 2, 'la plataforma ve las dos empresas con sus sedes');
select is(api.plataforma_perfil() ->> 'rol', 'superadmin', 'y tiene su propio perfil');
insert into tests.res values ('pa', api.plataforma_importar_trabajadores(tests.id('tenant-a'), tests.id('pa-1'), 'reparto.csv', null, jsonb_build_array(
  jsonb_build_object('fila', 2, 'nombre', 'Ana', 'apellido', 'Reparto A', 'correo', 'reparto.a@prueba.invalid', 'sede_id', tests.id('sede-a2')),
  jsonb_build_object('fila', 3, 'nombre', 'Berta', 'apellido', 'Reparto A', 'correo', 'reparto.b@prueba.invalid', 'sede_id', tests.id('sede-b1'))), '{}'));
select is((select v ->> 'creadas' from tests.res where k = 'pa'), '1', 'la plataforma crea en la empresa elegida');
select is((select r ->> 'motivo' from tests.res, jsonb_array_elements(v -> 'filas') r where k = 'pa' and (r ->> 'fila')::int = 3), 'sede_no_existe',
  'y una sede de otra empresa no vale como destino');
insert into tests.res values ('pb', api.plataforma_importar_trabajadores(tests.id('tenant-b'), tests.id('pb-1'), 'reparto.csv', null, jsonb_build_array(
  jsonb_build_object('fila', 3, 'nombre', 'Berta', 'apellido', 'Reparto B', 'correo', 'reparto.b@prueba.invalid', 'sede_id', tests.id('sede-b1'))), '{}'));
select is((select v ->> 'creadas' from tests.res where k = 'pb'), '1', 'el reparto manda cada fila a su empresa (el mismo correo en otra empresa no choca)');
select is((api.plataforma_altas_comprobar(tests.id('tenant-a'), jsonb_build_array(jsonb_build_object('fila', 1, 'correo', 'reparto.a@prueba.invalid', 'telefonos', '[]'::jsonb))) -> 0 ->> 'correo'),
  'true', 'la plataforma comprueba duplicados en la empresa de destino');
select throws_ok($$select api.plataforma_importar_trabajadores(gen_random_uuid(), gen_random_uuid(), 'x.csv', null, '[{"fila":1,"nombre":"x"}]', '{}')$$, '22023', null, 'una empresa inexistente se rechaza');
reset role;
select is((select count(*) from ledger.auditoria_admin a where a.tenant_id = tests.id('tenant-a') and a.accion = 'altas.importar' and a.despues like '%"origen": "plataforma"%'), 1::bigint,
  'la auditoría de la empresa dice que importó la plataforma');
select is((select count(*) from core.trabajador_pii p where p.tenant_id = tests.id('tenant-a') and position('prueba.invalid'::bytea in p.contacto_cifrado) > 0), 0::bigint, 'sin datos personales en claro');
select tests.plataforma('aal1');
select throws_ok($$select api.plataforma_empresas()$$, '42501', null, 'sin segundo factor la plataforma no entra');
select tests.actuar('admin_tenant', 'a', 'aal2');
select throws_ok($$select api.plataforma_empresas()$$, '42501', null, 'un administrador de cliente no usa la plataforma');
select throws_ok($$select api.plataforma_importar_trabajadores(tests.id('tenant-b'), gen_random_uuid(), 'x.csv', null, '[{"fila":1,"nombre":"x"}]', '{}')$$, '42501', null, 'ni importa en otra empresa');
select is((api.importar_trabajadores(tests.id('imp-sede'), 'sedes.csv', null, jsonb_build_array(
  jsonb_build_object('fila', 2, 'nombre', 'Carla', 'apellido', 'Sede Exacta', 'sede_id', tests.id('sede-a2'))), '{}') -> 'filas' -> 0 ->> 'resultado'), 'creada',
  'el administrador reparte entre las sedes de su empresa con sede_id');
select throws_ok($$select api.plataforma_perfil()$$, '42501', null, 'el perfil de plataforma es solo de la plataforma');
select tests.actuar('operario', 'a', 'aal1');
select throws_ok($$select api.plataforma_empresas()$$, '42501', null, 'un operario tampoco');

-- ===========================================================================================
-- 2. Roles adicionales desde la ficha
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a', 'aal2');
select is((api.roles_trabajador(tests.id('tr-a1')) ->> 'activo'), 'operario', 'la ficha dice el rol activo de la cuenta');
select is(api.dar_rol_a_trabajador(tests.id('tr-a1'), 'supervisor', array[tests.id('sede-a1')]), true, 'se da un rol adicional desde la ficha');
select is(jsonb_array_length(api.roles_trabajador(tests.id('tr-a1')) -> 'posibles'), 2, 'y la ficha lista los dos roles');
select throws_ok($$select api.dar_rol_a_trabajador(tests.id('tr-a3'), 'supervisor', '{}')$$, '22023', null, 'sin cuenta no hay roles que dar');
select throws_ok($$select api.roles_trabajador(tests.id('tr-b1'))$$, '42501', null, 'ni se ve la ficha de otra empresa');
select is(api.quitar_rol_a_trabajador(tests.id('tr-a1'), 'supervisor'), true, 'se quita el rol adicional');
select tests.actuar('supervisor', 'a');
select throws_ok($$select api.dar_rol_a_trabajador(tests.id('tr-a1'), 'dispatcher', '{}')$$, '42501', null, 'el supervisor no da roles');

-- ===========================================================================================
-- 3. Ofertas e intercambios con clave de idempotencia
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a', 'aal2');
insert into tests.res values ('cuad', jsonb_build_object('id', api.asegurar_cuadrante(tests.id('sede-a1'), current_date - 1, current_date + 20)));
insert into tests.res values ('celda', jsonb_build_object('id', api.poner_turno((select (v ->> 'id')::uuid from tests.res where k = 'cuad'), tests.wr('tr-a1'),
  (date_trunc('day', now()) + interval '3 days 8 hours'), (date_trunc('day', now()) + interval '3 days 16 hours'), null, 0, null)));
select lives_ok($$select api.publicar((select (v ->> 'id')::uuid from tests.res where k = 'cuad'))$$, 'se publica el turno');
select tests.actuar('operario', 'a', 'aal1');
insert into tests.res values ('turno', jsonb_build_object('ref', (api.mis_turnos(now(), now() + interval '10 days') -> 0 ->> 'turno_ref')));
insert into tests.res values ('of1', api.ofrecer_turno_idem(tests.id('of-1'), (select (v ->> 'ref')::uuid from tests.res where k = 'turno'), 'cesion', null, null));
insert into tests.res values ('of2', api.ofrecer_turno_idem(tests.id('of-1'), (select (v ->> 'ref')::uuid from tests.res where k = 'turno'), 'cesion', null, null));
select is((select v ->> 'repetida' from tests.res where k = 'of2'), 'true', 'el reintento de la oferta se marca repetido');
select is((select v ->> 'id' from tests.res where k = 'of2'), (select v ->> 'id' from tests.res where k = 'of1'), 'y devuelve la misma oferta');
reset role;
select is((select count(*) from l4.oferta where tenant_id = tests.id('tenant-a')), 1::bigint, 'solo existe una oferta');
select tests.actuar_operario2();
insert into tests.res values ('ac1', api.aceptar_oferta_idem(tests.id('ac-1'), (select (v ->> 'id')::uuid from tests.res where k = 'of1')));
insert into tests.res values ('ac2', api.aceptar_oferta_idem(tests.id('ac-1'), (select (v ->> 'id')::uuid from tests.res where k = 'of1')));
select is((select v ->> 'repetida' from tests.res where k = 'ac2'), 'true', 'el reintento de la aceptación se marca repetido');
reset role;
select is((select count(*) from l4.oferta_estado e join l4.oferta o on o.id = e.oferta_id where o.tenant_id = tests.id('tenant-a') and e.estado = 'aceptada'), 1::bigint, 'y la oferta se aceptó una sola vez');
select tests.actuar('operario', 'a', 'aal1');
select throws_ok($$select api.ofrecer_turno_idem(null, gen_random_uuid(), 'cesion', null, null)$$, '22023', null, 'sin clave no hay escritura');
select throws_ok($$select count(*) from altas.mutacion_cliente$$, '42501', null, 'las claves no se leen desde la API');

-- ===========================================================================================
-- 4. Cerrar las sesiones de una cuenta
-- ===========================================================================================
select tests.servicio();
select is(api.cerrar_sesiones_cuenta(tests.id('user-operario-a')), 3, 'cierra las sesiones y los tokens de renovación de la cuenta');
reset role;
select is((select count(*) from auth.sessions), 1::bigint, 'y solo los de esa cuenta');
select is((select count(*) from auth.refresh_tokens), 1::bigint, 'los tokens de otra cuenta siguen');
select tests.actuar('admin_tenant', 'a', 'aal2');
select throws_ok($$select api.cerrar_sesiones_cuenta(gen_random_uuid())$$, '42501', null, 'solo la función de borde cierra sesiones');
select * from finish();
rollback;
