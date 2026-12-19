-- Complemento de scripts/e2e/semilla.sql para el recorrido del fichaje con NFC. Datos sintéticos.
-- Los módulos de fichaje y de placas se encienden para las dos empresas (B sirve para comprobar el aislamiento). La clave maestra de A es
-- la de ceros y la de B otra, y la clave de envoltura es la de ceros (todas ficticias, como en las pruebas pgTAP): el recorrido genera con
-- ellas los mensajes de etiqueta con scripts/nfc/simulador.mjs. La sede Centro avisa fuera de la geocerca, y el servidor da un punto más a
-- la placa leída dentro de ella.
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select md5('ops-e2e:' || p)::uuid $$;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select pg_temp.id('tenant-' || t), m, true from unnest(array['a', 'b']) t, unnest(array['metodos_fichaje', 'placas_nfc']) m on conflict do nothing;

select set_config('ops.kek_sdm', repeat('00', 32), false);
select dispositivos.importar_maestra(pg_temp.id('tenant-a'), 1, decode(repeat('00', 16), 'hex'));
select dispositivos.importar_maestra(pg_temp.id('tenant-b'), 1, decode('00112233445566778899aabbccddeeff', 'hex'));
-- Placa activa de la otra empresa (época 1), para comprobar que no ficha a nadie de A.
insert into dispositivos.placa (id, tenant_id, uid, sede_id, version_maestra, estado, estado_tras_provision, nombre) values
  (pg_temp.id('placa-b'), pg_temp.id('tenant-b'), '\x04b1000000f001', pg_temp.id('sede-b'), 1, 'activa', 'activa', 'Entrada de la otra empresa');
select set_config('ops.kek_sdm', '', false);
