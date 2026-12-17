-- Añade a la empresa simulada de scripts/e2e/semilla.sql lo que necesita el recorrido de métodos de
-- fichaje: el módulo metodos_fichaje en las dos empresas, la sede Centro con zona de 200 m y más
-- personas con cuenta. Datos sintéticos. Contraseña de todas las cuentas: Prueba-2026!
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select md5('kanten-e2e:' || p)::uuid $$;
insert into core.modulo_tenant (tenant_id, modulo, activo) values (pg_temp.id('tenant-a'), 'metodos_fichaje', true), (pg_temp.id('tenant-b'), 'metodos_fichaje', true);
-- La sede Centro empieza sin control de ubicación: el recorrido lo enciende desde la consola.
update core.sede set geocerca_modo = 'off' where id = pg_temp.id('sede-centro');
