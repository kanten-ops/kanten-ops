-- Empresa simulada para el recorrido de extremo a extremo en navegador (scripts/e2e). Datos
-- sintéticos: ninguna persona, correo ni cuenta es real. Se carga como propietario de la base.
-- Dos clientes: «Empresa Piloto Simulada» (A) y «Otra Empresa Simulada» (B), para comprobar que
-- B no ve nada de A. Contraseña de todas las cuentas de prueba: Prueba-2026!

create function pg_temp.id(p text) returns uuid language sql immutable as $$ select md5('ops-e2e:' || p)::uuid $$;

insert into core.tenant (id, nombre) values (pg_temp.id('tenant-a'), 'Empresa Piloto Simulada'),
                                           (pg_temp.id('tenant-b'), 'Otra Empresa Simulada');
insert into core.sede (id, tenant_id, nombre, zona_horaria, direccion, latitud, longitud, radio_geocerca_m, geocerca_modo) values
  (pg_temp.id('sede-centro'), pg_temp.id('tenant-a'), 'Sede Centro', 'Europe/Madrid', 'Calle Mayor 1, Madrid', 40.416775, -3.703790, 200, 'avisar'),
  (pg_temp.id('sede-norte'), pg_temp.id('tenant-a'), 'Sede Norte', 'Europe/Madrid', null, null, null, 150, 'off'),
  (pg_temp.id('sede-b'), pg_temp.id('tenant-b'), 'Sede de la otra empresa', 'Europe/Madrid', null, null, null, 150, 'off');
insert into core.zona (tenant_id, sede_id, nombre) values
  (pg_temp.id('tenant-a'), pg_temp.id('sede-centro'), 'Planta baja'), (pg_temp.id('tenant-a'), pg_temp.id('sede-centro'), 'Planta 1'),
  (pg_temp.id('tenant-a'), pg_temp.id('sede-norte'), 'Almacén'), (pg_temp.id('tenant-b'), pg_temp.id('sede-b'), 'Zona B');

insert into auth.users (id, email) values
  (pg_temp.id('u-admin-a'), 'admin@piloto.test'), (pg_temp.id('u-sup-a'), 'supervisor@piloto.test'),
  (pg_temp.id('u-disp-a'), 'dispatcher@piloto.test'), (pg_temp.id('u-ana'), 'ana@piloto.test'),
  (pg_temp.id('u-luis'), 'luis@piloto.test'), (pg_temp.id('u-admin-b'), 'admin@otra.test'),
  (pg_temp.id('u-sup-b'), 'supervisor@otra.test'), (pg_temp.id('u-op-b'), 'operario@otra.test');
insert into core.rol_usuario (user_id, tenant_id, rol, sedes) values
  (pg_temp.id('u-admin-a'), pg_temp.id('tenant-a'), 'admin_tenant', '{}'),
  (pg_temp.id('u-sup-a'), pg_temp.id('tenant-a'), 'supervisor', array[pg_temp.id('sede-centro')]),
  (pg_temp.id('u-disp-a'), pg_temp.id('tenant-a'), 'dispatcher', '{}'),
  (pg_temp.id('u-ana'), pg_temp.id('tenant-a'), 'operario', array[pg_temp.id('sede-centro')]),
  (pg_temp.id('u-luis'), pg_temp.id('tenant-a'), 'operario', array[pg_temp.id('sede-centro')]),
  (pg_temp.id('u-admin-b'), pg_temp.id('tenant-b'), 'admin_tenant', '{}'),
  (pg_temp.id('u-sup-b'), pg_temp.id('tenant-b'), 'supervisor', array[pg_temp.id('sede-b')]),
  (pg_temp.id('u-op-b'), pg_temp.id('tenant-b'), 'operario', array[pg_temp.id('sede-b')]);

-- Trabajadores con el nombre cifrado con su clave propia, como lo hace api.crear_trabajador.
create function pg_temp.trab(p_id text, p_tenant text, p_sede text, p_user text, p_nombre text) returns void language plpgsql as $$
declare v_clave bytea := extensions.gen_random_bytes(32);
begin
  insert into core.trabajador (id, tenant_id, user_id, sede_id)
  values (pg_temp.id(p_id), pg_temp.id(p_tenant), case when p_user is null then null else pg_temp.id(p_user) end, pg_temp.id(p_sede));
  insert into secure.clave_trabajador (trabajador_id, tenant_id, clave) values (pg_temp.id(p_id), pg_temp.id(p_tenant), v_clave);
  insert into core.trabajador_pii (trabajador_id, tenant_id, nombre_cifrado)
  values (pg_temp.id(p_id), pg_temp.id(p_tenant), extensions.pgp_sym_encrypt(p_nombre, encode(v_clave, 'hex')));
end $$;
select pg_temp.trab('t-ana', 'tenant-a', 'sede-centro', 'u-ana', 'Ana Ruiz (ejemplo)');
select pg_temp.trab('t-luis', 'tenant-a', 'sede-centro', 'u-luis', 'Luis Prado (ejemplo)');
select pg_temp.trab('t-marta', 'tenant-a', 'sede-centro', null, 'Marta Vega (ejemplo)');
select pg_temp.trab('t-pablo', 'tenant-a', 'sede-centro', null, 'Pablo Nieto (ejemplo)');
select pg_temp.trab('t-sara', 'tenant-a', 'sede-centro', null, 'Sara Gil (ejemplo)');
select pg_temp.trab('t-diego', 'tenant-a', 'sede-centro', null, 'Diego Soler (ejemplo)');
select pg_temp.trab('t-elena', 'tenant-a', 'sede-norte', null, 'Elena Cruz (ejemplo)');
select pg_temp.trab('t-hugo', 'tenant-a', 'sede-norte', null, 'Hugo Lara (ejemplo)');
select pg_temp.trab('t-b1', 'tenant-b', 'sede-b', 'u-op-b', 'Persona de la otra empresa (ejemplo)');

insert into core.modulo_tenant (tenant_id, modulo, activo)
select pg_temp.id('tenant-' || t), m, true
  from unnest(array['a', 'b']) t, unnest(array['cuadrantes', 'ofertas_turno', 'ausencias']) m;
-- A contrata además la base de conocimiento propia y el asistente; B no: el recorrido comprueba que B no los ve ni los usa.
insert into core.modulo_tenant (tenant_id, modulo, activo)
select pg_temp.id('tenant-a'), m, true from unnest(array['base_conocimiento', 'asistente_ia']) m;

-- Saldo de vacaciones de Ana y de Luis: 22 días cada uno.
select l4.apuntar(pg_temp.id('tenant-a'), w.worker_ref, w.sede_id, 'devengo', 'vacaciones', 22, null, null)
  from core.trabajador w where w.id in (pg_temp.id('t-ana'), pg_temp.id('t-luis'));

-- Las personas con cuenta ya han leído la información sobre datos (ver lectura-informacion.sql).
\ir lectura-informacion.sql
