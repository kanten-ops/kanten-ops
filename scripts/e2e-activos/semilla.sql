-- Complemento de la semilla de scripts/e2e para activos y visitas. Datos sintéticos: clientes finales,
-- inmuebles y servicios ficticios. Los módulos se encienden para las dos empresas (B sirve para comprobar el aislamiento).
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select md5('kanten-e2e:' || p)::uuid $$;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select pg_temp.id('tenant-' || t), m, true from unnest(array['a', 'b']) t, unnest(array['activos', 'visitas']) m;
-- La llave del teléfono vive en el módulo de métodos de fichaje: se enciende para poder registrar y usar la llave.
insert into core.modulo_tenant (tenant_id, modulo, activo)
select pg_temp.id('tenant-' || t), 'metodos_fichaje', true from unnest(array['a', 'b']) t on conflict do nothing;
