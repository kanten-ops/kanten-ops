-- Datos ficticios del recorrido de integraciones: reutiliza la empresa simulada de las pruebas de base de datos (dos clientes, cuatro roles, personas y
-- sedes) y añade las ayudas de fichaje. Fechas relativas a hoy.
\ir ../../supabase/tests/database/fixtures/planificacion.sql

create function tests.h(p text) returns timestamptz language sql immutable as $$ select (p::timestamp) at time zone 'Europe/Madrid' $$;
create function tests.fichar(p_t text, p_tr text, p_tipo text, p_hora timestamptz, p_key text)
returns uuid language plpgsql security definer as $$
declare r jsonb; v_ev uuid := md5('evn:' || p_key)::uuid;
begin
  r := ledger.ingerir(tests.id('tenant-' || p_t), jsonb_build_object('event_id', v_ev, 'origen', 'aparato',
         'device_id', md5('devn:' || p_key)::uuid, 'device_seq', 1, 'device_prev_hash', repeat('0', 64),
         'worker_ref', tests.wr(p_tr), 'event_type', p_tipo, 'schema_version', 1,
         't_wall', to_char(p_hora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 't_mono', 1000,
         'boot_id', md5('bootn')::uuid, 'declared_time_quality', 'anclada', 'declared_metodo', 'qr_dinamico',
         'declared_g_level', 3)::text, null, null, false, null);
  if r ->> 'estado' <> 'creado' then raise exception 'fichaje fallido: %', r; end if;
  return v_ev;
end $$;
insert into tests.k values ('base', (date_trunc('week', current_date - 20))::date::text);
