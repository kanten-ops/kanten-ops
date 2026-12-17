-- Semilla del recorrido del asistente externo (se carga después de scripts/e2e/semilla.sql). Datos ficticios.
-- B también contrata el asistente y la base de conocimiento (para probar el aislamiento entre las dos empresas)
-- y A tiene un procedimiento propio que SÍ responde a una pregunta (la base responde: no se sale fuera).
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select md5('kanten-e2e:' || p)::uuid $$;

insert into core.modulo_tenant (tenant_id, modulo, activo)
select pg_temp.id('tenant-b'), m, true from unnest(array['base_conocimiento', 'asistente_ia']) m
on conflict (tenant_id, modulo) do update set activo = true;

insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, estado, pasos, origen) values
  (pg_temp.id('tenant-a'), 'limpiar-un-bano-de-oficina', 'Limpiar un baño de oficina',
   'Pasos para limpiar y desinfectar un baño de oficina: orden, productos permitidos y comprobación final.',
   array['limpieza'], 'publicado',
   '["Ventila el baño y coloca el cartel de suelo mojado.", "Retira la basura y repón papel y jabón.", "Limpia lavabos y espejos.", "Desinfecta inodoros y suelo, de lo más limpio a lo más sucio.", "Deja registro de la limpieza."]'::jsonb, 'propio');
