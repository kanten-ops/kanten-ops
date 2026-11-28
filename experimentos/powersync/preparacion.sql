-- Experimento 1.4, comparación con PowerSync. SOLO para un proyecto de Supabase de pruebas, vacío y
-- con datos inventados. No lo ejecutes en ningún proyecto que tenga datos reales ni en los de otros
-- productos. Se pega en el editor SQL de ese proyecto.
--
-- Una sola tabla de solo inserción que imita la cola de eventos. La regla del proyecto es que toda
-- tabla de negocio lleve tenant_id y RLS; aquí lleva las dos cosas para no acostumbrarse a lo contrario.

create table if not exists public.experimento_eventos (
  event_id uuid primary key,
  tenant_id uuid not null,
  contenido text not null,
  creado_en timestamptz not null default now()
);

alter table public.experimento_eventos enable row level security;

-- Solo para la prueba: cualquier usuario autenticado inserta y lee. En el producto real esto es
-- imposible: el cliente sale del claim firmado y la escritura pasa por la función del libro.
create policy experimento_leer on public.experimento_eventos for select to authenticated using (true);
create policy experimento_insertar on public.experimento_eventos for insert to authenticated with check (true);

-- PowerSync replica lo que diga su publicación. Se le da SOLO esta tabla, nunca todas.
-- Si el asistente guiado ya creó la publicación «powersync», sustituye su lista de tablas:
--   alter publication powersync set table public.experimento_eventos;
-- Si no existe todavía:
--   create publication powersync for table public.experimento_eventos;

-- Al terminar el experimento: borra la tabla y la ranura de replicación, o se queda acumulando datos.
--   drop table public.experimento_eventos;
--   select pg_drop_replication_slot(slot_name) from pg_replication_slots where slot_name like 'powersync%';
