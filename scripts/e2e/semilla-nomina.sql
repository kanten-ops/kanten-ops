-- Datos sintéticos de nómina y firma para el recorrido en navegador (scripts/e2e/recorrido-nomina.mjs):
-- un mes de fichajes (noviembre de 2026) de las personas de la «Empresa Piloto Simulada», con retrasos,
-- horas extra, una noche, un día festivo, una jornada sin cerrar y un turno sin fichaje. Se carga después
-- de semilla.sql. Ninguna persona, correo ni importe es real.
begin;

insert into core.modulo_tenant (tenant_id, modulo, activo)
select md5('kanten-e2e:tenant-a')::uuid, m, true from unnest(array['cierre_nomina', 'firma_hojas', 'documentos_empleado']) m
on conflict (tenant_id, modulo) do update set activo = true;

create function pg_temp.fich(p_t text, p_w text, p_tipo text, p_hora timestamptz) returns void language plpgsql as $$
declare r jsonb;
begin
  r := ledger.ingerir(md5('kanten-e2e:' || p_t)::uuid, jsonb_build_object('event_id', gen_random_uuid(), 'origen', 'aparato',
         'device_id', gen_random_uuid(), 'device_seq', 1, 'device_prev_hash', repeat('0', 64),
         'worker_ref', (select worker_ref from core.trabajador where id = md5('kanten-e2e:' || p_w)::uuid),
         'event_type', p_tipo, 'schema_version', 1,
         't_wall', to_char(p_hora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 't_mono', 1000,
         'boot_id', gen_random_uuid(), 'declared_time_quality', 'anclada', 'declared_metodo', 'qr_dinamico',
         'declared_g_level', 3)::text, null, null, false, null);
  if r ->> 'estado' <> 'creado' then raise exception 'fichaje fallido: %', r; end if;
end $$;
create function pg_temp.h(p text) returns timestamptz language sql immutable as $$ select (p::timestamp) at time zone 'Europe/Madrid' $$;
create function pg_temp.dia(p_w text, p_dia text, p_ini text, p_fin text) returns void language plpgsql as $$
begin
  perform pg_temp.fich('tenant-a', p_w, 'entrada', pg_temp.h(p_dia || ' ' || p_ini));
  if p_fin is not null then perform pg_temp.fich('tenant-a', p_w, 'salida', pg_temp.h(p_dia || ' ' || p_fin)); end if;
end $$;

-- Ana: jornada de 08:00 a 16:00 con un martes tarde y largo, el festivo local del 9, una noche y un viernes sin fichar.
select pg_temp.dia('t-ana', d, '08:00', '16:00') from unnest(array['2026-11-02', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-10', '2026-11-11', '2026-11-12']) d;
select pg_temp.dia('t-ana', '2026-11-03', '08:20', '18:20');
select pg_temp.dia('t-ana', '2026-11-09', '08:00', '14:00');
select pg_temp.fich('tenant-a', 't-ana', 'entrada', pg_temp.h('2026-11-14 22:00'));
select pg_temp.fich('tenant-a', 't-ana', 'salida', pg_temp.h('2026-11-15 06:00'));
-- Luis: de 09:00 a 17:00, con un viernes sin cerrar la jornada.
select pg_temp.dia('t-luis', d, '09:00', '17:00') from unnest(array['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-09', '2026-11-10']) d;
select pg_temp.dia('t-luis', '2026-11-06', '09:00', null);
select pg_temp.dia('t-marta', d, '07:00', '15:00') from unnest(array['2026-11-02', '2026-11-03', '2026-11-04']) d;
select pg_temp.dia('t-pablo', '2026-11-03', '16:00', '22:00');

-- Administradora de A con segundo factor: ajustes, turnos, ausencia y plus.
select set_config('request.jwt.claims', jsonb_build_object('sub', md5('kanten-e2e:u-admin-a')::uuid, 'role', 'authenticated', 'aal', 'aal2',
  'exp', extract(epoch from now())::bigint + 3600, 'kanten_tenant_id', md5('kanten-e2e:tenant-a')::uuid, 'kanten_rol', 'admin_tenant',
  'kanten_sedes', '[]'::jsonb)::text, true);
set local role authenticated;

select api.nomina_guardar_config('{"tolerancia_retraso_min": 5, "descuento_retraso": "proporcional", "descuento_redondeo_min": 5,
  "recargo_nocturno_pct": 25, "recargo_festivo_pct": 75, "recargo_extra_pct": 25, "compensacion_extra_defecto": "decidir",
  "gestoria_destinatario": null}');
select api.nomina_guardar_festivo(null, null, '2026-11-09', 'Festivo local de ejemplo', 'dia', 'local');
select api.nomina_guardar_regla('{"nombre": "Plus de domingo", "codigo": "domingo", "dias_semana": [7], "porcentaje": 30}');
select api.nomina_guardar_ficha(worker_ref, c, 'CC-' || c, 'horas', null)
  from (values ('t-ana', 'E-001'), ('t-luis', 'E-002'), ('t-marta', 'E-003'), ('t-pablo', 'E-004')) v(t, c)
  join core.trabajador w on w.id = md5('kanten-e2e:' || v.t)::uuid;
select api.nomina_guardar_plus(w.worker_ref, 'plus_transporte', 'Transporte del mes', 45.50, 'importe', '2026-11-15')
  from core.trabajador w where w.id = md5('kanten-e2e:t-ana')::uuid;

select api.asegurar_cuadrante(md5('kanten-e2e:sede-centro')::uuid, '2026-11-02', '2026-11-15');
create temp table cu as select id from api.cuadrantes where desde = '2026-11-02' and sede_id = md5('kanten-e2e:sede-centro')::uuid;
grant select on cu to public;
select api.poner_turno((select id from cu), (select worker_ref from core.trabajador where id = md5('kanten-e2e:t-ana')::uuid),
  ((d || ' 08:00')::timestamp at time zone 'Europe/Madrid'), ((d || ' 16:00')::timestamp at time zone 'Europe/Madrid'))
  from unnest(array['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13']) d;
select api.poner_turno((select id from cu), (select worker_ref from core.trabajador where id = md5('kanten-e2e:t-luis')::uuid),
  ((d || ' 09:00')::timestamp at time zone 'Europe/Madrid'), ((d || ' 17:00')::timestamp at time zone 'Europe/Madrid'))
  from unnest(array['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09', '2026-11-10']) d;
select api.publicar((select id from cu));
select api.solicitar_ausencia((select worker_ref from core.trabajador where id = md5('kanten-e2e:t-luis')::uuid), 'registrada', 'baja', '2026-11-16', '2026-11-17');
select api.nomina_asegurar_perfiles();

commit;
