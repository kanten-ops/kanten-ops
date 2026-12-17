-- Complemento de scripts/e2e/semilla.sql para el recorrido de rondas. Datos sintéticos.
-- Los módulos se encienden para las dos empresas (B sirve para comprobar el aislamiento). La clave maestra de las placas es la de
-- ceros y la clave de envoltura también (ficticias, como en las pruebas pgTAP): el recorrido genera con ellas los mensajes de placa.
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select md5('kanten-e2e:' || p)::uuid $$;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select pg_temp.id('tenant-' || t), m, true from unnest(array['a', 'b']) t, unnest(array['rondas', 'placas_nfc']) m on conflict do nothing;

select set_config('kanten.kek_sdm', repeat('00', 32), false);
select dispositivos.importar_maestra(pg_temp.id('tenant-a'), 1, decode(repeat('00', 16), 'hex'));
select dispositivos.importar_maestra(pg_temp.id('tenant-b'), 1, decode(repeat('00', 16), 'hex'));
insert into dispositivos.placa (id, tenant_id, uid, sede_id, version_maestra, estado, estado_tras_provision) values
  (pg_temp.id('placa-1'), pg_temp.id('tenant-a'), '\x04a10000000001', pg_temp.id('sede-centro'), 1, 'activa', 'activa'),
  (pg_temp.id('placa-2'), pg_temp.id('tenant-a'), '\x04a10000000002', pg_temp.id('sede-centro'), 1, 'activa', 'activa'),
  (pg_temp.id('placa-3'), pg_temp.id('tenant-a'), '\x04a10000000003', pg_temp.id('sede-centro'), 1, 'activa', 'activa');
select set_config('kanten.kek_sdm', '', false);
