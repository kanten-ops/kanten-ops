-- Complemento de scripts/e2e/semilla.sql para el recorrido de pausas. Datos sintéticos.
-- El módulo se enciende para las dos empresas (B comprueba el aislamiento). Cuadrante publicado por sede y tres turnos relativos a
-- este instante: Ana empieza hace 20 minutos (fichará a tiempo), Luis hace 2 horas y Elena (sede Norte) hace 100 minutos, y ninguno
-- de los dos ha fichado, de modo que el panel tiene dos «no fichó la entrada a tiempo» en dos sedes.
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select md5('kanten-e2e:' || p)::uuid $$;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select pg_temp.id('tenant-' || t), 'pausas', true from unnest(array['a', 'b']) t on conflict do nothing;

insert into l4.cuadrante (id, tenant_id, sede_id, desde, hasta, creado_por) values
  (pg_temp.id('cuad-centro'), pg_temp.id('tenant-a'), pg_temp.id('sede-centro'), current_date - 30, current_date + 30, pg_temp.id('u-admin-a')),
  (pg_temp.id('cuad-norte'), pg_temp.id('tenant-a'), pg_temp.id('sede-norte'), current_date - 30, current_date + 30, pg_temp.id('u-admin-a'));
insert into l4.cuadrante_version (tenant_id, cuadrante_id, numero, origen, publicada_por, publicada_en, n_turnos, prev_hash, hash)
select c.tenant_id, c.id, 1, 'publicacion', c.creado_por, now() - interval '1 day', 0, sha256('p'::bytea), sha256(c.id::text::bytea) from l4.cuadrante c;
create function pg_temp.turno(p_trab text, p_ini timestamptz, p_fin timestamptz) returns void language plpgsql as $$
declare w core.trabajador;
begin
  select * into w from core.trabajador where id = pg_temp.id(p_trab);
  insert into l4.turno_asignado (tenant_id, cuadrante_id, numero, sede_id, turno_ref, worker_ref, inicio, fin)
  values (w.tenant_id, (select id from l4.cuadrante where tenant_id = w.tenant_id and sede_id = w.sede_id), 1, w.sede_id, gen_random_uuid(), w.worker_ref, p_ini, p_fin);
end $$;
select pg_temp.turno('t-ana', now() - interval '20 minutes', now() + interval '7 hours 40 minutes');
select pg_temp.turno('t-luis', now() - interval '2 hours', now() + interval '6 hours');
select pg_temp.turno('t-elena', now() - interval '100 minutes', now() + interval '6 hours 20 minutes');
