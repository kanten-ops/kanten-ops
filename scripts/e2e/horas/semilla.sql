-- Datos sintéticos de horas por cliente para el recorrido en navegador (scripts/e2e/horas/recorrido.mjs). Se carga después de semilla.sql y
-- de semilla-nomina.sql (un mes de fichajes y turnos de noviembre de 2026). Clientes, servicios, tarifas, costes y facturado son ficticios.
begin;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select md5('kanten-e2e:tenant-a')::uuid, 'rentabilidad', true on conflict (tenant_id, modulo) do update set activo = true;

select set_config('request.jwt.claims', jsonb_build_object('sub', md5('kanten-e2e:u-admin-a')::uuid, 'role', 'authenticated', 'aal', 'aal2',
  'exp', extract(epoch from now())::bigint + 3600, 'kanten_tenant_id', md5('kanten-e2e:tenant-a')::uuid, 'kanten_rol', 'admin_tenant',
  'kanten_sedes', '[]'::jsonb)::text, true);
create temp table tt as select turno_ref, worker_ref from l4.turnos_vigentes(md5('kanten-e2e:tenant-a')::uuid);
grant select on tt to public;
set local role authenticated;

create function pg_temp.w(p text) returns uuid language sql as $$ select worker_ref from core.trabajador where id = md5('kanten-e2e:' || p)::uuid $$;
create temp table k (n text primary key, v uuid);
grant all on k to public;
insert into k select 'c-pinos', api.horas_guardar_cliente(null, 'Comunidad Los Pinos (ejemplo)', 'CL-001', null, 'Cliente de ejemplo', true);
insert into k select 'c-delta', api.horas_guardar_cliente(null, 'Oficinas Delta (ejemplo)', 'CL-002', null, null, true);
insert into k select 'c-clinica', api.horas_guardar_cliente(null, 'Clínica Norte (ejemplo)', 'CL-003', null, null, true);
insert into k select 's-limpieza', api.horas_guardar_servicio(jsonb_build_object('cliente_id', (select v from k where n = 'c-pinos'), 'sede_id', md5('kanten-e2e:sede-centro')::uuid,
  'nombre', 'Limpieza diaria', 'horas_mes', 70, 'vigente_desde', '2026-01-01'));
insert into k select 's-mant', api.horas_guardar_servicio(jsonb_build_object('cliente_id', (select v from k where n = 'c-delta'), 'sede_id', md5('kanten-e2e:sede-centro')::uuid,
  'nombre', 'Mantenimiento semanal', 'horas_mes', 60, 'vigente_desde', '2026-01-01'));
insert into k select 's-clinica', api.horas_guardar_servicio(jsonb_build_object('cliente_id', (select v from k where n = 'c-clinica'), 'sede_id', md5('kanten-e2e:sede-centro')::uuid,
  'nombre', 'Mantenimiento con cuota fija', 'horas_mes', 20, 'vigente_desde', '2026-01-01', 'umbral_desviacion_pct', 15));
insert into k select 's-almacen', api.horas_guardar_servicio(jsonb_build_object('cliente_id', (select v from k where n = 'c-delta'), 'sede_id', md5('kanten-e2e:sede-norte')::uuid,
  'nombre', 'Almacén sur', 'horas_mes', 30, 'vigente_desde', '2026-01-01'));

-- Turnos de Ana al servicio de limpieza, los de Luis al de mantenimiento.
select api.horas_asignar_turno(t.turno_ref, (select v from k where n = 's-limpieza')) from tt t where t.worker_ref = pg_temp.w('t-ana');
select api.horas_asignar_turno(t.turno_ref, (select v from k where n = 's-mant')) from tt t where t.worker_ref = pg_temp.w('t-luis');

select api.horas_guardar_tarifa((select v from k where n = 's-limpieza'), 'hora', 24, '2026-01-01', 'Contrato de ejemplo');
select api.horas_guardar_tarifa((select v from k where n = 's-mant'), 'hora', 28, '2026-01-01', 'Contrato de ejemplo');
select api.horas_guardar_tarifa((select v from k where n = 's-clinica'), 'fijo_mensual', 1800, '2026-01-01', 'Cuota de ejemplo');
select api.horas_guardar_tarifa((select v from k where n = 's-almacen'), 'hora', 22, '2026-01-01', null);
select api.horas_guardar_coste(pg_temp.w(t), c, '2026-01-01', 'Coste de ejemplo') from (values ('t-ana', 14.50), ('t-luis', 15.20), ('t-marta', 13.80)) v(t, c);
select api.horas_guardar_facturado((select v from k where n = 's-limpieza'), '2026-11-01', 1650, 'F-2026-101', null);
select api.horas_guardar_facturado((select v from k where n = 's-mant'), '2026-11-01', 1400, 'F-2026-102', null);
select api.horas_guardar_facturado((select v from k where n = 's-clinica'), '2026-11-01', 1800, 'F-2026-103', null);

-- Corrección documentada: la ronda de noche de Ana del 14 fue del servicio de limpieza.
select api.horas_corregir(gen_random_uuid(), 'reasignar', pg_temp.w('t-ana'), '2026-11-14', null, (select v from k where n = 's-limpieza'), 480, 'La noche del 14 fue una limpieza a fondo de la comunidad');
commit;
