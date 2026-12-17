-- Complemento de la semilla de scripts/e2e para EQUIPO. Datos sintéticos. El módulo se enciende para las dos empresas
-- (la B sirve para comprobar el aislamiento) y se da de alta un puesto y un equipo de ejemplo en la empresa A.
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select md5('kanten-e2e:' || p)::uuid $$;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select pg_temp.id('tenant-' || t), 'equipo', true from unnest(array['a', 'b']) t on conflict do nothing;
