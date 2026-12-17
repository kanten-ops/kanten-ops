-- Datos sintéticos propios de la prueba 07 (base de conocimiento, asistente y correo).
-- Se carga después de fixtures/nucleo.sql, dentro de la transacción de la prueba.

grant usage on schema tests to service_role;
grant execute on function tests.id(text) to service_role;

create function tests.kb_intento(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate;
end $$;
grant execute on function tests.kb_intento(text) to public;

create function tests.pid(p_slug text, p_tenant text default null) returns uuid
language sql stable security definer as $$
  select id from kb.procedimiento
   where slug = p_slug and tenant_id is not distinct from (case when p_tenant is null then null else tests.id('tenant-' || p_tenant) end)
$$;
grant execute on function tests.pid(text, text) to public;

create function tests.como_servicio() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role service_role;
end $$;
grant execute on function tests.como_servicio() to public;

-- Los dos clientes tienen contratados la base de conocimiento propia y el asistente (D-092). La
-- sección final de la prueba 07 los apaga para comprobar las puertas.
insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), m, true
  from unnest(array['a', 'b']) t, unnest(array['base_conocimiento', 'asistente_ia']) m;

-- Biblioteca de plataforma: la siembra real, para probar con los datos reales.
\ir ../../../seed/biblioteca_plataforma.sql

-- Contenido propio sintético (lo carga el superusuario de la prueba, que no pasa por la RLS).
insert into kb.procedimiento (id, tenant_id, slug, titulo, resumen, sectores, estado, pasos, origen) values
  (tests.id('kb-a-publicado'), tests.id('tenant-a'), 'a-calibrar-maquina-azul',
   'Calibrar la máquina azul de la empresa A', 'Procedimiento propio de la empresa A para calibrar su máquina azul.',
   array['mantenimiento'], 'publicado', '["Apaga la máquina azul.", "Mide la tolerancia."]'::jsonb, 'propio'),
  (tests.id('kb-a-borrador'), tests.id('tenant-a'), 'a-borrador-secreto',
   'Borrador secreto de la empresa A', 'Borrador que solo debe ver el administrador de la empresa A.',
   array['limpieza'], 'borrador', '[]'::jsonb, 'propio'),
  (tests.id('kb-b-publicado'), tests.id('tenant-b'), 'b-protocolo-verde',
   'Protocolo verde de la empresa B', 'Procedimiento propio de la empresa B para el protocolo verde.',
   array['seguridad'], 'publicado', '["Abre el protocolo verde."]'::jsonb, 'propio');

insert into kb.medio (tenant_id, procedimiento_id, tipo, url, titulo, orden) values
  (tests.id('tenant-a'), tests.id('kb-a-publicado'), 'imagen', 'https://ejemplo.invalid/a.png', 'Foto de A', 0);
