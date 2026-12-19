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

-- Saldo de vacaciones de Ana y de Luis: 22 días cada uno.
select l4.apuntar(pg_temp.id('tenant-a'), w.worker_ref, w.sede_id, 'devengo', 'vacaciones', 22, null, null)
  from core.trabajador w where w.id in (pg_temp.id('t-ana'), pg_temp.id('t-luis'));

-- ---- Añadido del bloque rejilla: puestos, proyecto y contratos (datos sintéticos) ----
insert into plan.puesto (tenant_id, nombre, color, descanso_min) values
  (pg_temp.id('tenant-a'), 'Jardinería', '#0B7A6F', 30), (pg_temp.id('tenant-a'), 'Riego', '#2455B8', 20), (pg_temp.id('tenant-a'), 'Recepción', '#B05C00', 30);
insert into horario.proyecto (tenant_id, nombre, cliente, lugar, color) values
  (pg_temp.id('tenant-a'), 'Urbanización Las Dunas', 'Comunidad Las Dunas (ejemplo)', 'Avenida del Mar 12', '#0B7A6F'),
  (pg_temp.id('tenant-a'), 'Parque Central', 'Ayuntamiento de ejemplo', 'Plaza Mayor s/n', '#2455B8');
-- Contratos de horas: Ana 40 h, Luis 20 h anualizado a 1.000 h, el resto 30 h.
insert into horario.contrato_horas (tenant_id, worker_ref, sede_id, horas_semana, horas_anuales, anualizado, dias_laborables, fecha_alta, vigente_desde, motivo, creado_por)
select pg_temp.id('tenant-a'), w.worker_ref, w.sede_id,
       case w.id when pg_temp.id('t-ana') then 40 when pg_temp.id('t-luis') then 20 else 30 end,
       case w.id when pg_temp.id('t-luis') then 1000 else null end,
       w.id = pg_temp.id('t-luis'), '{0,1,2,3,4}', date '2025-01-01', date '2025-01-01', 'Alta (ejemplo)', pg_temp.id('u-admin-a')
  from core.trabajador w where w.tenant_id = pg_temp.id('tenant-a');
insert into horario.festivo (tenant_id, sede_id, fecha, nombre, medio_dia, fuente)
values (pg_temp.id('tenant-a'), null, current_date + 20, 'Fiesta local (ejemplo)', false, 'cliente');

-- Las personas con cuenta ya han leído la información sobre datos (ver ../lectura-informacion.sql).
\ir ../lectura-informacion.sql
