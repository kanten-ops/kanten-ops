-- Módulos «activos» (control de activos y almacén) y «visitas» (parte de visita con prueba).
-- Decisiones D-ACT-01 a D-ACT-14 de docs/REGISTRO_DE_DECISIONES.md. Especificación: las cuatro hojas de
-- movimientos de almacén, el inventario de tres hojas de un cliente real (formato, no datos) y el informe
-- de una visita semanal de mantenimiento; bloques 10 y 11 de docs/descubrimiento/R_alcance_funcional_para_superar_a_skello.md.
--
-- Reglas que esta migración impone:
--  1. Esquema propio act. Todo lleva tenant_id, RLS y política de lectura. Nadie de la API escribe en las
--     tablas: toda escritura pasa por funciones SECURITY DEFINER del esquema api (prefijo act_) que
--     confirman cliente, rol, sede y módulo (app.exigir_modulo), como 20261216000100 y 20261217000100.
--  2. Cada movimiento de un activo es una fila de solo inserción, encadenada por activo (prev_hash, hash)
--     y anotada en la cadena de auditoría del libro (ledger.registrar_auditoria) con su huella. El
--     libro no recibe nombres, notas ni coordenadas: solo identificadores y huellas.
--  3. Fotos y firmas son archivos de solo inserción con su SHA-256. Las fotos de una visita y la firma
--     entran en la huella del informe; al cerrar la visita queda todo inmutable.
--  4. El informe de una visita es público por un enlace no adivinable (token de 144 bits) y de solo
--     lectura. El único punto de entrada anónimo es el esquema pub_visitas, que no lee tablas: tres
--     funciones que reciben el token y devuelven solo ese informe (o el historial de ese cliente final).
--  5. Escritura idempotente: las entidades las crea el cliente con su propio UUID, de modo que la cola
--     sin red puede reintentar sin duplicar.

insert into core.modulo_catalogo (modulo, nombre, descripcion, clase) values
  ('activos', 'Control de activos y almacén',
   'Inventario por sede, etiquetas QR, entradas, préstamos, devoluciones, partes de avería con firma y seguimiento mensual.', 'funcional'),
  ('visitas', 'Partes de visita con prueba',
   'Clientes finales, inmuebles, visitas programadas, ejecución en el móvil con fotos y firma e informe público verificable.', 'funcional');

create schema act;
revoke all on schema act from public, anon;
grant usage on schema act to authenticated;
create schema pub_visitas;
revoke all on schema pub_visitas from public;
grant usage on schema pub_visitas to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------------------------------

create table act.ajuste (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  exigir_firmas boolean not null default true,
  guardar_posicion boolean not null default false,
  exigir_fotos_visita boolean not null default true,
  mostrar_tecnico boolean not null default true,
  marca_nombre text check (marca_nombre is null or length(marca_nombre) <= 80),
  marca_color text not null default '#0B7A6F' check (marca_color ~ '^#[0-9A-Fa-f]{6}$'),
  marca_telefono text check (marca_telefono is null or length(marca_telefono) <= 40),
  marca_web text check (marca_web is null or length(marca_web) <= 120),
  marca_logo_id uuid,
  actualizado_en timestamptz not null default now()
);

create table act.categoria (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 60),
  creado_en timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, nombre)
);

create table act.ubicacion (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  sede_id uuid not null,
  padre_id uuid,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, padre_id) references act.ubicacion (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, sede_id, nombre)
);

create table act.secuencia (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  ultimo bigint not null default 0
);

-- Archivos (fotos) y firmas: solo inserción, con su huella.
create table act.archivo (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  ambito text not null check (ambito in ('incidencia', 'visita', 'logo')),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  bytes int not null check (bytes between 1 and 700000),
  huella bytea not null check (octet_length(huella) = 32),
  datos bytea not null,
  creado_por uuid,
  creado_en timestamptz not null default clock_timestamp(),
  unique (tenant_id, id)
);
create table act.firma (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  rol text not null check (rol in ('entrega', 'recibe', 'reporta', 'acuse', 'cliente')),
  nombre_firmante text check (nombre_firmante is null or length(nombre_firmante) <= 120),
  huella bytea not null check (octet_length(huella) = 32),
  png bytea not null check (octet_length(png) between 67 and 120000),
  creado_por uuid,
  creado_en timestamptz not null default clock_timestamp(),
  unique (tenant_id, id)
);

create table act.activo (
  id uuid primary key,
  tenant_id uuid not null,
  sede_id uuid not null,
  categoria_id uuid,
  ubicacion_id uuid,
  codigo text not null check (codigo ~ '^[A-Z]{2,4}-[0-9]{4,9}$'),
  nombre text not null check (length(btrim(nombre)) between 1 and 160),
  marca text check (marca is null or length(marca) <= 80),
  modelo text check (modelo is null or length(modelo) <= 80),
  num_serie text check (num_serie is null or length(num_serie) <= 80),
  cantidad numeric(12, 2) not null check (cantidad >= 0),
  unidad text not null default 'ud' check (length(unidad) between 1 and 12),
  cantidad_minima numeric(12, 2) check (cantidad_minima is null or cantidad_minima >= 0),
  estado text not null check (estado in ('bueno', 'regular', 'averia', 'danado', 'mantenimiento', 'perdido', 'baja')),
  observaciones text check (observaciones is null or length(observaciones) <= 1000),
  archivado_en timestamptz,
  creado_por uuid,
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, categoria_id) references act.categoria (tenant_id, id) on delete restrict,
  foreign key (tenant_id, ubicacion_id) references act.ubicacion (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, codigo)
);
create index on act.activo (tenant_id, sede_id);

create table act.prestamo (
  id uuid primary key,
  tenant_id uuid not null,
  activo_id uuid not null,
  sede_id uuid not null,
  cantidad numeric(12, 2) not null check (cantidad > 0),
  worker_ref uuid,
  nombre_externo text check (nombre_externo is null or length(nombre_externo) <= 120),
  destino text check (destino is null or length(destino) <= 160),
  autoriza text check (autoriza is null or length(autoriza) <= 120),
  salida_en timestamptz not null default clock_timestamp(),
  prevista date,
  estado_salida text not null,
  estado text not null default 'abierto' check (estado in ('abierto', 'devuelto', 'perdido')),
  devuelto_en timestamptz,
  estado_devolucion text,
  check (worker_ref is not null or nombre_externo is not null),
  foreign key (tenant_id, activo_id) references act.activo (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on act.prestamo (tenant_id, activo_id);
create index on act.prestamo (tenant_id, estado, prevista);

create table act.incidencia (
  id uuid primary key,
  tenant_id uuid not null,
  activo_id uuid not null,
  sede_id uuid not null,
  tipo text not null check (tipo in ('averia', 'danio', 'perdida', 'robo', 'deterioro', 'otro')),
  urgente boolean not null default false,
  descripcion text not null check (length(btrim(descripcion)) between 1 and 2000),
  detectada_en timestamptz not null,
  lugar text check (lugar is null or length(lugar) <= 160),
  accion_solicitada text check (accion_solicitada is null or length(accion_solicitada) <= 500),
  reportada_por uuid,
  foto_id uuid,
  firma_id uuid,
  estado text not null default 'abierta' check (estado in ('abierta', 'en_revision', 'resuelta')),
  acuse_firma_id uuid,
  acuse_en timestamptz,
  resolucion text check (resolucion is null or length(resolucion) <= 1000),
  coste numeric(12, 2) check (coste is null or coste >= 0),
  resuelta_en timestamptz,
  creada_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, activo_id) references act.activo (tenant_id, id) on delete restrict,
  foreign key (tenant_id, foto_id) references act.archivo (tenant_id, id),
  foreign key (tenant_id, firma_id) references act.firma (tenant_id, id),
  unique (tenant_id, id)
);
create index on act.incidencia (tenant_id, estado);

create table act.movimiento (
  id uuid primary key,
  tenant_id uuid not null,
  activo_id uuid not null,
  n int not null check (n >= 1),
  tipo text not null check (tipo in ('alta', 'entrada', 'salida', 'devolucion', 'traslado', 'estado', 'incidencia',
                                     'acuse', 'resolucion', 'ajuste', 'baja', 'importacion')),
  fecha timestamptz not null,
  cantidad numeric(12, 2),
  estado_antes text,
  estado_despues text,
  ubicacion_antes uuid,
  ubicacion_despues uuid,
  worker_ref uuid,
  nombre_externo text,
  autoriza text,
  destino text,
  prevista date,
  prestamo_id uuid,
  incidencia_id uuid,
  firma_entrega_id uuid,
  firma_recibe_id uuid,
  nota text check (nota is null or length(nota) <= 1000),
  registrado_por uuid,
  prev_hash bytea not null check (octet_length(prev_hash) = 32),
  hash bytea not null check (octet_length(hash) = 32),
  auditoria_seq bigint,
  foreign key (tenant_id, activo_id) references act.activo (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, activo_id, n)
);

create table act.seguimiento_nota (
  tenant_id uuid not null,
  activo_id uuid not null,
  mes date not null check (mes = date_trunc('month', mes)::date),
  requiere_accion boolean not null default false,
  accion text check (accion is null or length(accion) <= 500),
  atendido boolean not null default false,
  observaciones text check (observaciones is null or length(observaciones) <= 500),
  actualizado_por uuid,
  actualizado_en timestamptz not null default now(),
  primary key (tenant_id, activo_id, mes),
  foreign key (tenant_id, activo_id) references act.activo (tenant_id, id) on delete restrict
);

-- Visitas ------------------------------------------------------------------------------------------

create table act.cliente_final (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 120),
  contacto text check (contacto is null or length(contacto) <= 120),
  telefono text check (telefono is null or length(telefono) <= 40),
  correo text check (correo is null or length(correo) <= 120),
  notas text check (notas is null or length(notas) <= 500),
  portal_token text unique check (portal_token is null or length(portal_token) >= 24),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (tenant_id, id)
);

create table act.inmueble (
  id uuid primary key,
  tenant_id uuid not null,
  cliente_id uuid not null,
  sede_id uuid not null,
  nombre text not null check (length(btrim(nombre)) between 1 and 120),
  direccion text check (direccion is null or length(direccion) <= 200),
  latitud numeric(9, 6) check (latitud is null or latitud between -90 and 90),
  longitud numeric(9, 6) check (longitud is null or longitud between -180 and 180),
  radio_m int not null default 150 check (radio_m between 20 and 5000),
  notas text check (notas is null or length(notas) <= 500),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, cliente_id) references act.cliente_final (tenant_id, id) on delete restrict,
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  check ((latitud is null) = (longitud is null)),
  unique (tenant_id, id)
);

create table act.servicio (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  tareas jsonb not null default '[]' check (jsonb_typeof(tareas) = 'array' and jsonb_array_length(tareas) <= 60),
  mediciones jsonb not null default '[]' check (jsonb_typeof(mediciones) = 'array' and jsonb_array_length(mediciones) <= 20),
  fotos_antes_min int not null default 1 check (fotos_antes_min between 0 and 10),
  fotos_despues_min int not null default 1 check (fotos_despues_min between 0 and 10),
  firma_cliente_obligatoria boolean not null default false,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, nombre)
);

create table act.programacion (
  id uuid primary key,
  tenant_id uuid not null,
  inmueble_id uuid not null,
  servicio_id uuid not null,
  sede_id uuid not null,
  worker_ref uuid,
  recurrencia text not null check (recurrencia in ('semanal', 'mensual')),
  cada_semanas int not null default 1 check (cada_semanas between 1 and 8),
  dias_semana int[] not null default '{}',
  dia_mes int check (dia_mes is null or dia_mes between 1 and 28),
  hora time,
  desde date not null,
  hasta date,
  activa boolean not null default true,
  creado_en timestamptz not null default now(),
  foreign key (tenant_id, inmueble_id) references act.inmueble (tenant_id, id) on delete restrict,
  foreign key (tenant_id, servicio_id) references act.servicio (tenant_id, id) on delete restrict,
  check (hasta is null or hasta >= desde),
  check ((recurrencia = 'semanal' and cardinality(dias_semana) between 1 and 7 and dias_semana <@ array[1,2,3,4,5,6,7])
      or (recurrencia = 'mensual' and dia_mes is not null)),
  unique (tenant_id, id)
);

create table act.visita (
  id uuid primary key,
  tenant_id uuid not null,
  programacion_id uuid,
  inmueble_id uuid not null,
  servicio_id uuid not null,
  sede_id uuid not null,
  worker_ref uuid,
  fecha date not null,
  hora time,
  estado text not null default 'programada' check (estado in ('programada', 'en_curso', 'cerrada', 'cancelada')),
  tareas jsonb not null default '[]',
  mediciones_def jsonb not null default '[]',
  fotos_antes_min int not null default 1,
  fotos_despues_min int not null default 1,
  firma_cliente_obligatoria boolean not null default false,
  mediciones jsonb not null default '{}',
  llegada_en timestamptz,
  llegada_declarada timestamptz,
  geocerca text check (geocerca is null or geocerca in ('dentro', 'fuera', 'desconocida')),
  precision_m int,
  llegada_lat numeric(9, 6),
  llegada_lon numeric(9, 6),
  salida_en timestamptz,
  nota_trabajador text check (nota_trabajador is null or length(nota_trabajador) <= 2000),
  nota_cliente text check (nota_cliente is null or length(nota_cliente) <= 1000),
  firma_cliente_id uuid,
  tecnico text check (tecnico is null or length(tecnico) <= 60),
  cerrada_en timestamptz,
  creada_en timestamptz not null default now(),
  foreign key (tenant_id, inmueble_id) references act.inmueble (tenant_id, id) on delete restrict,
  foreign key (tenant_id, servicio_id) references act.servicio (tenant_id, id) on delete restrict,
  foreign key (tenant_id, firma_cliente_id) references act.firma (tenant_id, id),
  unique (tenant_id, id),
  unique (programacion_id, fecha)
);
create index on act.visita (tenant_id, fecha);
create index on act.visita (tenant_id, worker_ref, fecha);

create table act.visita_foto (
  id uuid primary key,
  tenant_id uuid not null,
  visita_id uuid not null,
  archivo_id uuid not null,
  momento text not null check (momento in ('antes', 'despues', 'incidencia')),
  tomada_en timestamptz not null,
  geocerca text check (geocerca is null or geocerca in ('dentro', 'fuera', 'desconocida')),
  latitud numeric(9, 6),
  longitud numeric(9, 6),
  leyenda text check (leyenda is null or length(leyenda) <= 120),
  descartada boolean not null default false,
  foreign key (tenant_id, visita_id) references act.visita (tenant_id, id) on delete restrict,
  foreign key (tenant_id, archivo_id) references act.archivo (tenant_id, id),
  unique (tenant_id, id)
);
create index on act.visita_foto (tenant_id, visita_id);

create table act.visita_incidencia (
  id uuid primary key,
  tenant_id uuid not null,
  visita_id uuid not null,
  descripcion text not null check (length(btrim(descripcion)) between 1 and 1000),
  urgente boolean not null default false,
  foto_id uuid,
  creada_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, visita_id) references act.visita (tenant_id, id) on delete restrict,
  foreign key (tenant_id, foto_id) references act.archivo (tenant_id, id),
  unique (tenant_id, id)
);

create table act.informe (
  id uuid primary key,
  tenant_id uuid not null,
  visita_id uuid not null,
  hash bytea not null check (octet_length(hash) = 32),
  auditoria_seq bigint not null,
  contenido jsonb not null,
  generado_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, visita_id) references act.visita (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (visita_id)
);
create table act.enlace_informe (
  token text primary key check (length(token) >= 24),
  tenant_id uuid not null,
  informe_id uuid not null,
  creado_en timestamptz not null default now(),
  revocado_en timestamptz,
  foreign key (tenant_id, informe_id) references act.informe (tenant_id, id) on delete restrict
);
create index on act.enlace_informe (tenant_id, informe_id);

-- Solo inserción -------------------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['archivo', 'firma', 'movimiento', 'visita_incidencia', 'informe'] loop
    execute format('create trigger solo_insercion_fila before update or delete on act.%I
                    for each row execute function ledger.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on act.%I
                    for each statement execute function ledger.rechazar_modificacion()', t);
  end loop;
end $$;

-- Una visita cerrada no cambia; la foto solo se puede descartar antes de cerrar.
create function act.proteger_visita() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Las visitas no se borran: se cancelan' using errcode = '42501';
  end if;
  if old.estado in ('cerrada', 'cancelada') then
    raise exception 'La visita ya está % y no se modifica', old.estado using errcode = '42501';
  end if;
  return new;
end $$;
create trigger proteger before update or delete on act.visita for each row execute function act.proteger_visita();

create function act.proteger_foto() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
declare v_estado text;
begin
  if tg_op = 'DELETE' then
    raise exception 'La tabla % es de solo inserción', tg_table_name using errcode = '42501';
  end if;
  select estado into v_estado from act.visita where tenant_id = old.tenant_id and id = old.visita_id;
  if v_estado in ('cerrada', 'cancelada') or old.descartada or not new.descartada
     or (new.id, new.tenant_id, new.visita_id, new.archivo_id, new.momento, new.tomada_en)
        is distinct from (old.id, old.tenant_id, old.visita_id, old.archivo_id, old.momento, old.tomada_en) then
    raise exception 'La foto solo se puede descartar mientras la visita está abierta' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger proteger before update or delete on act.visita_foto for each row execute function act.proteger_foto();
create trigger solo_insercion_vaciado before truncate on act.visita_foto for each statement execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on act.visita for each statement execute function ledger.rechazar_modificacion();

-- Antes de cerrar una visita no se aceptan fotos ni incidencias nuevas después.
create function act.visita_abierta_hija() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
declare v_estado text;
begin
  select estado into v_estado from act.visita where tenant_id = new.tenant_id and id = new.visita_id;
  if v_estado is distinct from 'en_curso' then
    raise exception 'La visita no está en curso' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger abierta before insert on act.visita_foto for each row execute function act.visita_abierta_hija();
create trigger abierta before insert on act.visita_incidencia for each row execute function act.visita_abierta_hija();

-- ---------------------------------------------------------------------------------------------
-- 2. RLS: solo lectura para la API
-- ---------------------------------------------------------------------------------------------

do $$
declare
  t text;
  v_sede text[] := array['ubicacion', 'activo', 'prestamo', 'incidencia', 'inmueble', 'programacion'];
begin
  foreach t in array array['ajuste', 'categoria', 'ubicacion', 'secuencia', 'archivo', 'firma', 'activo', 'prestamo', 'incidencia',
                           'movimiento', 'seguimiento_nota', 'cliente_final', 'inmueble', 'servicio', 'programacion', 'visita',
                           'visita_foto', 'visita_incidencia', 'informe', 'enlace_informe'] loop
    execute format('revoke all on act.%I from public, anon, authenticated, service_role', t);
    execute format('alter table act.%I enable row level security', t);
  end loop;
end $$;

-- Quien ve la sede: administrador y dispatcher del cliente, supervisor y operario de esa sede.
create function act.ve_sede(p_tenant uuid, p_sede uuid) returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select app.en_mi_tenant(p_tenant) and app.current_rol() is not null and app.current_rol() <> 'superadmin'
         and (app.current_rol() in ('admin_tenant', 'dispatcher') or p_sede = any (app.current_sedes()))
$$;
create function act.es_gestor() returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$ select coalesce(app.current_rol() in ('admin_tenant', 'dispatcher', 'supervisor'), false) $$;

grant select on act.ajuste, act.categoria, act.ubicacion, act.activo, act.prestamo, act.incidencia, act.movimiento,
                act.seguimiento_nota, act.cliente_final, act.inmueble, act.servicio, act.programacion, act.visita,
                act.visita_foto, act.visita_incidencia, act.informe, act.enlace_informe to authenticated;

create policy leer on act.ajuste for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() is not null and app.current_rol() <> 'superadmin');
create policy leer on act.categoria for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() is not null and app.current_rol() <> 'superadmin');
create policy leer on act.ubicacion for select to authenticated using (act.ve_sede(tenant_id, sede_id));
create policy leer on act.activo for select to authenticated using (act.ve_sede(tenant_id, sede_id));
create policy leer on act.prestamo for select to authenticated using (act.ve_sede(tenant_id, sede_id));
create policy leer on act.incidencia for select to authenticated using (act.ve_sede(tenant_id, sede_id));
create policy leer on act.movimiento for select to authenticated
  using (exists (select 1 from act.activo a where a.tenant_id = movimiento.tenant_id and a.id = movimiento.activo_id
                  and act.ve_sede(a.tenant_id, a.sede_id)));
create policy leer on act.seguimiento_nota for select to authenticated
  using (exists (select 1 from act.activo a where a.tenant_id = seguimiento_nota.tenant_id and a.id = seguimiento_nota.activo_id
                  and act.ve_sede(a.tenant_id, a.sede_id)));
-- Clientes finales, servicios y programaciones: solo quien gestiona.
create policy leer on act.cliente_final for select to authenticated
  using (app.en_mi_tenant(tenant_id) and act.es_gestor());
create policy leer on act.servicio for select to authenticated
  using (app.en_mi_tenant(tenant_id) and act.es_gestor());
create policy leer on act.inmueble for select to authenticated
  using (act.es_gestor() and act.ve_sede(tenant_id, sede_id));
create policy leer on act.programacion for select to authenticated
  using (act.es_gestor() and act.ve_sede(tenant_id, sede_id));
-- Visitas: quien gestiona la sede, y el operario solo las suyas.
create function act.mis_worker_refs() returns uuid[]
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(array_agg(t.worker_ref), '{}') from core.trabajador t
   where t.tenant_id = app.current_tenant_id() and t.user_id = auth.uid()
$$;
revoke all on function act.mis_worker_refs() from public, anon, service_role;
grant execute on function act.mis_worker_refs() to authenticated;
create policy leer on act.visita for select to authenticated
  using (act.ve_sede(tenant_id, sede_id)
         and (act.es_gestor() or worker_ref = any (act.mis_worker_refs())));
create policy leer on act.visita_foto for select to authenticated
  using (exists (select 1 from act.visita v where v.tenant_id = visita_foto.tenant_id and v.id = visita_foto.visita_id));
create policy leer on act.visita_incidencia for select to authenticated
  using (exists (select 1 from act.visita v where v.tenant_id = visita_incidencia.tenant_id and v.id = visita_incidencia.visita_id));
create policy leer on act.informe for select to authenticated
  using (exists (select 1 from act.visita v where v.tenant_id = informe.tenant_id and v.id = informe.visita_id));
create policy leer on act.enlace_informe for select to authenticated
  using (app.en_mi_tenant(tenant_id) and act.es_gestor());

create policy leer on act.archivo for select to authenticated using (app.en_mi_tenant(tenant_id) and act.es_gestor());
create policy leer on act.firma for select to authenticated using (app.en_mi_tenant(tenant_id) and act.es_gestor());
create policy leer on act.secuencia for select to authenticated using (app.en_mi_tenant(tenant_id) and act.es_gestor());

-- ---------------------------------------------------------------------------------------------
-- 3. Auxiliares internos (sin permiso de ejecución para la API)
-- ---------------------------------------------------------------------------------------------

-- Ajustes del cliente con los valores por defecto si todavía no los ha guardado.
create function act.ajuste_de(p_tenant uuid) returns act.ajuste
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare a act.ajuste;
begin
  select * into a from act.ajuste x where x.tenant_id = p_tenant;
  if not found then
    a.tenant_id := p_tenant; a.exigir_firmas := true; a.guardar_posicion := false; a.exigir_fotos_visita := true;
    a.mostrar_tecnico := true; a.marca_color := '#0B7A6F';
  end if;
  return a;
end $$;

-- Quien opera sobre una sede: operario de esa sede, supervisor de la sede o administrador con segundo factor.
create function act.exigir_operativo(s l1.sesion, p_sede uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if s.rol = 'admin_tenant' then
    if not s.mfa then raise exception 'El administrador necesita segundo factor' using errcode = '42501'; end if;
  elsif s.rol in ('operario', 'supervisor') then
    if not coalesce(p_sede = any (s.sedes), false) then
      raise exception 'La sede está fuera de tu ámbito' using errcode = '42501';
    end if;
  else
    raise exception 'Tu rol no puede registrar movimientos' using errcode = '42501';
  end if;
end $$;

-- Quien gestiona una sede (inventario y ubicaciones): supervisor de la sede o administrador con segundo factor.
create function act.exigir_gestion_sede(s l1.sesion, p_sede uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform l4.exigir_sede(s, p_sede);
end $$;

-- Programar y asignar visitas: además, el dispatcher (D-ACT-09).
create function act.exigir_programar(s l1.sesion, p_sede uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if s.rol = 'dispatcher' then return; end if;
  perform l4.exigir_sede(s, p_sede);
end $$;

create function act.b64_a_bytes(p text) returns bytea
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
begin
  return decode(regexp_replace(coalesce(p, ''), '\s', '', 'g'), 'base64');
exception when others then
  raise exception 'Archivo no válido (base64)' using errcode = '22023';
end $$;

-- Firma manuscrita (PNG). Devuelve null si no se aporta.
create function act.firma_guardar(p_tenant uuid, p_actor uuid, p_rol text, p_j jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_png bytea;
  v_id uuid;
begin
  if p_j is null or jsonb_typeof(p_j) <> 'object' then return null; end if;
  v_png := act.b64_a_bytes(p_j ->> 'png');
  if octet_length(v_png) < 67 or octet_length(v_png) > 120000 or substr(v_png, 1, 8) <> '\x89504e470d0a1a0a'::bytea then
    raise exception 'La firma debe ser una imagen PNG de hasta 120 kB' using errcode = '22023';
  end if;
  v_id := coalesce(nullif(p_j ->> 'id', '')::uuid, gen_random_uuid());
  insert into act.firma (id, tenant_id, rol, nombre_firmante, huella, png, creado_por)
  values (v_id, p_tenant, p_rol, nullif(left(btrim(coalesce(p_j ->> 'nombre', '')), 120), ''), sha256(v_png), v_png, p_actor)
  on conflict (id) do nothing;
  if not exists (select 1 from act.firma f where f.id = v_id and f.tenant_id = p_tenant) then
    raise exception 'Identificador de firma en uso' using errcode = '42501';
  end if;
  return v_id;
end $$;

create function act.archivo_guardar(p_tenant uuid, p_actor uuid, p_ambito text, p_j jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_b bytea;
  v_mime text;
  v_id uuid;
begin
  if p_j is null or jsonb_typeof(p_j) <> 'object' then return null; end if;
  v_b := act.b64_a_bytes(p_j ->> 'b64');
  v_mime := case
    when substr(v_b, 1, 3) = '\xffd8ff'::bytea then 'image/jpeg'
    when substr(v_b, 1, 8) = '\x89504e470d0a1a0a'::bytea then 'image/png'
    when substr(v_b, 1, 4) = '\x52494646'::bytea and substr(v_b, 9, 4) = '\x57454250'::bytea then 'image/webp'
    else null end;
  if v_mime is null or octet_length(v_b) > 700000 then
    raise exception 'La foto debe ser JPEG, PNG o WebP de hasta 700 kB' using errcode = '22023';
  end if;
  v_id := coalesce(nullif(p_j ->> 'id', '')::uuid, gen_random_uuid());
  insert into act.archivo (id, tenant_id, ambito, mime, bytes, huella, datos, creado_por)
  values (v_id, p_tenant, p_ambito, v_mime, octet_length(v_b), sha256(v_b), v_b, p_actor)
  on conflict (id) do nothing;
  if not exists (select 1 from act.archivo f where f.id = v_id and f.tenant_id = p_tenant) then
    raise exception 'Identificador de archivo en uso' using errcode = '42501';
  end if;
  return v_id;
end $$;

-- Huella de un movimiento: depende de todo lo que declara y de la huella del anterior del mismo activo.
create function act.hash_movimiento(m act.movimiento, p_fe bytea, p_fr bytea) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(
    convert_to('KANTEN-ACTIVO-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(m.tenant_id) || ledger.uuid_bytes(m.activo_id) || ledger.uuid_bytes(m.id)
    || int4send(m.n) || ledger.campo_bytes(m.prev_hash) || ledger.micros(m.fecha)
    || ledger.campo(m.tipo) || ledger.campo(m.cantidad::text) || ledger.campo(m.estado_antes) || ledger.campo(m.estado_despues)
    || ledger.opt_uuid(m.ubicacion_antes) || ledger.opt_uuid(m.ubicacion_despues) || ledger.opt_uuid(m.worker_ref)
    || ledger.campo(m.nombre_externo) || ledger.campo(m.autoriza) || ledger.campo(m.destino) || ledger.campo(m.prevista::text)
    || ledger.opt_uuid(m.prestamo_id) || ledger.opt_uuid(m.incidencia_id)
    || ledger.campo_bytes(p_fe) || ledger.campo_bytes(p_fr) || ledger.campo(m.nota))
$$;

-- Inserta un movimiento: numera, encadena, calcula la huella y la ancla en la cadena de auditoría del libro.
-- Quien llama ya bloqueó la fila del activo (for update), de modo que el número es consecutivo.
create function act.insertar_movimiento(m act.movimiento, p_actor uuid) returns act.movimiento
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_prev bytea;
  v_n int;
  v_fe bytea;
  v_fr bytea;
  v_seq bigint;
begin
  select x.n, x.hash into v_n, v_prev from act.movimiento x
   where x.tenant_id = m.tenant_id and x.activo_id = m.activo_id order by x.n desc limit 1;
  if v_n is null then
    v_n := 0;
    v_prev := sha256(convert_to('KANTEN-ACTIVO-V1-GENESIS', 'UTF8') || '\x00'::bytea
                     || ledger.uuid_bytes(m.tenant_id) || ledger.uuid_bytes(m.activo_id));
  end if;
  m.n := v_n + 1;
  m.prev_hash := v_prev;
  m.registrado_por := p_actor;
  m.fecha := coalesce(m.fecha, clock_timestamp());
  select f.huella into v_fe from act.firma f where f.tenant_id = m.tenant_id and f.id = m.firma_entrega_id;
  select f.huella into v_fr from act.firma f where f.tenant_id = m.tenant_id and f.id = m.firma_recibe_id;
  m.hash := act.hash_movimiento(m, v_fe, v_fr);
  v_seq := ledger.registrar_auditoria(m.tenant_id, p_actor, 'activo.' || m.tipo, 'act.activo:' || m.activo_id, null,
    jsonb_build_object('mov', m.id, 'n', m.n, 'hash', encode(m.hash, 'hex'))::text);
  m.auditoria_seq := v_seq;
  insert into act.movimiento select m.*;
  return m;
end $$;

-- Disponible de un activo: cantidad menos lo que está fuera en préstamos abiertos.
create function act.fuera(p_tenant uuid, p_activo uuid) returns numeric
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select coalesce(sum(cantidad), 0) from act.prestamo where tenant_id = p_tenant and activo_id = p_activo and estado = 'abierto' $$;

create function act.nuevo_codigo(p_tenant uuid) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare v bigint;
begin
  insert into act.secuencia as s (tenant_id, ultimo) values (p_tenant, 1)
  on conflict (tenant_id) do update set ultimo = s.ultimo + 1 returning ultimo into v;
  return 'AC-' || lpad(v::text, 6, '0');
end $$;

-- Texto de estado válido.
create function act.estado_valido(p text) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select case when p in ('bueno', 'regular', 'averia', 'danado', 'mantenimiento', 'perdido', 'baja') then p
                  else null end $$;

-- ---------------------------------------------------------------------------------------------
-- 4. Funciones de escritura: control de activos
-- ---------------------------------------------------------------------------------------------

create function api.act_guardar_ajuste(p_exigir_firmas boolean, p_guardar_posicion boolean, p_exigir_fotos_visita boolean,
    p_mostrar_tecnico boolean, p_marca_nombre text, p_marca_color text, p_marca_telefono text, p_marca_web text,
    p_logo jsonb default null) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_logo uuid;
begin
  perform core.exigir_admin_mfa(s);
  if not (app.modulo_activo_en(s.tenant, 'activos') or app.modulo_activo_en(s.tenant, 'visitas')) then
    raise exception 'Módulo no contratado: activos' using errcode = '42501', detail = 'modulo_no_contratado';
  end if;
  v_logo := act.archivo_guardar(s.tenant, s.actor, 'logo', p_logo);
  insert into act.ajuste (tenant_id, exigir_firmas, guardar_posicion, exigir_fotos_visita, mostrar_tecnico, marca_nombre,
                          marca_color, marca_telefono, marca_web, marca_logo_id)
  values (s.tenant, coalesce(p_exigir_firmas, true), coalesce(p_guardar_posicion, false), coalesce(p_exigir_fotos_visita, true),
          coalesce(p_mostrar_tecnico, true), nullif(btrim(p_marca_nombre), ''), coalesce(p_marca_color, '#0B7A6F'),
          nullif(btrim(p_marca_telefono), ''), nullif(btrim(p_marca_web), ''), v_logo)
  on conflict (tenant_id) do update set exigir_firmas = excluded.exigir_firmas, guardar_posicion = excluded.guardar_posicion,
     exigir_fotos_visita = excluded.exigir_fotos_visita, mostrar_tecnico = excluded.mostrar_tecnico,
     marca_nombre = excluded.marca_nombre, marca_color = excluded.marca_color, marca_telefono = excluded.marca_telefono,
     marca_web = excluded.marca_web, marca_logo_id = coalesce(v_logo, act.ajuste.marca_logo_id), actualizado_en = now();
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'act.ajuste', 'act.ajuste:' || s.tenant, null,
    jsonb_build_object('exigir_firmas', coalesce(p_exigir_firmas, true), 'guardar_posicion', coalesce(p_guardar_posicion, false),
                       'exigir_fotos_visita', coalesce(p_exigir_fotos_visita, true))::text);
  return true;
end $$;

create function api.act_crear_categoria(p_nombre text) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid;
begin
  perform app.exigir_modulo('activos');
  if s.rol not in ('supervisor', 'admin_tenant') or (s.rol = 'admin_tenant' and not s.mfa) then
    raise exception 'Solo el supervisor o el administrador con segundo factor' using errcode = '42501';
  end if;
  insert into act.categoria (tenant_id, nombre) values (s.tenant, btrim(p_nombre))
  on conflict (tenant_id, nombre) do nothing;
  select id into v_id from act.categoria where tenant_id = s.tenant and nombre = btrim(p_nombre);
  return v_id;
end $$;

create function api.act_crear_ubicacion(p_sede uuid, p_nombre text, p_padre uuid default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid;
begin
  perform app.exigir_modulo('activos');
  perform act.exigir_gestion_sede(s, p_sede);
  if p_padre is not null and not exists (select 1 from act.ubicacion u where u.tenant_id = s.tenant and u.id = p_padre and u.sede_id = p_sede) then
    raise exception 'La ubicación padre no es de la sede' using errcode = '42501';
  end if;
  insert into act.ubicacion (tenant_id, sede_id, padre_id, nombre) values (s.tenant, p_sede, p_padre, btrim(p_nombre))
  on conflict (tenant_id, sede_id, nombre) do nothing;
  select id into v_id from act.ubicacion where tenant_id = s.tenant and sede_id = p_sede and nombre = btrim(p_nombre);
  return v_id;
end $$;

-- Quién actúa como trabajador (ficha propia), si la tiene.
create function act.mi_worker(s l1.sesion) returns uuid
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select t.worker_ref from core.trabajador t where t.tenant_id = s.tenant and t.user_id = s.usuario order by t.creado_en limit 1 $$;

create function act.exigir_firmas(p_tenant uuid, p_fe uuid, p_fr uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if (act.ajuste_de(p_tenant)).exigir_firmas and (p_fe is null or p_fr is null) then
    raise exception 'Faltan las firmas de quien entrega y de quien recibe' using errcode = '22023', detail = 'firmas_obligatorias';
  end if;
end $$;

-- Alta de un activo (hoja de entrada: alta o compra). Con p_id repetido devuelve el ya creado.
create function api.act_crear_activo(p_id uuid, p_sede uuid, p_nombre text, p_categoria uuid, p_ubicacion uuid,
    p_marca text, p_modelo text, p_serie text, p_cantidad numeric, p_estado text, p_unidad text, p_minima numeric,
    p_observaciones text, p_entrega text, p_autoriza text, p_firma_entrega jsonb, p_firma_recibe jsonb,
    p_fecha timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_cod text;
  v_fe uuid;
  v_fr uuid;
  v_estado text := act.estado_valido(coalesce(p_estado, 'bueno'));
  a act.activo;
  m act.movimiento;
begin
  perform app.exigir_modulo('activos');
  perform act.exigir_operativo(s, p_sede);
  if p_id is null then raise exception 'Falta el identificador' using errcode = '22023'; end if;
  select * into a from act.activo x where x.id = p_id;
  if found then
    if a.tenant_id <> s.tenant then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    return jsonb_build_object('id', a.id, 'codigo', a.codigo, 'repetido', true);
  end if;
  if v_estado is null or p_nombre is null or length(btrim(p_nombre)) = 0 or p_cantidad is null or p_cantidad < 0 then
    raise exception 'Datos del elemento no válidos' using errcode = '22023';
  end if;
  if p_categoria is not null and not exists (select 1 from act.categoria c where c.tenant_id = s.tenant and c.id = p_categoria) then
    raise exception 'La categoría no existe' using errcode = '42501';
  end if;
  if p_ubicacion is not null and not exists (select 1 from act.ubicacion u where u.tenant_id = s.tenant and u.id = p_ubicacion and u.sede_id = p_sede) then
    raise exception 'La ubicación no es de la sede' using errcode = '42501';
  end if;
  v_fe := act.firma_guardar(s.tenant, s.actor, 'entrega', p_firma_entrega);
  v_fr := act.firma_guardar(s.tenant, s.actor, 'recibe', p_firma_recibe);
  perform act.exigir_firmas(s.tenant, v_fe, v_fr);
  v_cod := act.nuevo_codigo(s.tenant);
  insert into act.activo (id, tenant_id, sede_id, categoria_id, ubicacion_id, codigo, nombre, marca, modelo, num_serie, cantidad,
                          unidad, cantidad_minima, estado, observaciones, creado_por)
  values (p_id, s.tenant, p_sede, p_categoria, p_ubicacion, v_cod, btrim(p_nombre), nullif(btrim(p_marca), ''), nullif(btrim(p_modelo), ''),
          nullif(btrim(p_serie), ''), p_cantidad, coalesce(nullif(btrim(p_unidad), ''), 'ud'), p_minima, v_estado,
          nullif(btrim(p_observaciones), ''), s.actor);
  m.id := gen_random_uuid(); m.tenant_id := s.tenant; m.activo_id := p_id; m.tipo := 'alta'; m.fecha := coalesce(p_fecha, clock_timestamp());
  m.cantidad := p_cantidad; m.estado_despues := v_estado; m.ubicacion_despues := p_ubicacion; m.worker_ref := act.mi_worker(s);
  m.nombre_externo := nullif(left(btrim(coalesce(p_entrega, '')), 120), ''); m.autoriza := nullif(left(btrim(coalesce(p_autoriza, '')), 120), '');
  m.firma_entrega_id := v_fe; m.firma_recibe_id := v_fr; m.nota := nullif(btrim(p_observaciones), '');
  perform act.insertar_movimiento(m, s.actor);
  return jsonb_build_object('id', p_id, 'codigo', v_cod, 'repetido', false);
end $$;

-- Entrada de más unidades o ajuste de cantidad de un activo existente.
create function api.act_entrada(p_id uuid, p_activo uuid, p_cantidad numeric, p_estado text, p_ubicacion uuid, p_entrega text,
    p_autoriza text, p_nota text, p_firma_entrega jsonb, p_firma_recibe jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a act.activo;
  v_fe uuid; v_fr uuid;
  m act.movimiento;
  v_estado text;
begin
  perform app.exigir_modulo('activos');
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = p_activo for update;
  if not found then raise exception 'El elemento no existe en el cliente' using errcode = '42501'; end if;
  perform act.exigir_operativo(s, a.sede_id);
  if exists (select 1 from act.movimiento x where x.tenant_id = s.tenant and x.id = p_id) then
    return jsonb_build_object('id', p_id, 'repetido', true);
  end if;
  if p_cantidad is null or p_cantidad <= 0 then raise exception 'La cantidad debe ser mayor que cero' using errcode = '22023'; end if;
  v_estado := coalesce(act.estado_valido(p_estado), a.estado);
  if p_ubicacion is not null and not exists (select 1 from act.ubicacion u where u.tenant_id = s.tenant and u.id = p_ubicacion and u.sede_id = a.sede_id) then
    raise exception 'La ubicación no es de la sede' using errcode = '42501';
  end if;
  v_fe := act.firma_guardar(s.tenant, s.actor, 'entrega', p_firma_entrega);
  v_fr := act.firma_guardar(s.tenant, s.actor, 'recibe', p_firma_recibe);
  perform act.exigir_firmas(s.tenant, v_fe, v_fr);
  update act.activo set cantidad = cantidad + p_cantidad, estado = v_estado, ubicacion_id = coalesce(p_ubicacion, ubicacion_id)
   where tenant_id = s.tenant and id = a.id;
  m.id := p_id; m.tenant_id := s.tenant; m.activo_id := a.id; m.tipo := 'entrada'; m.cantidad := p_cantidad;
  m.estado_antes := a.estado; m.estado_despues := v_estado; m.ubicacion_antes := a.ubicacion_id;
  m.ubicacion_despues := coalesce(p_ubicacion, a.ubicacion_id); m.worker_ref := act.mi_worker(s);
  m.nombre_externo := nullif(left(btrim(coalesce(p_entrega, '')), 120), ''); m.autoriza := nullif(left(btrim(coalesce(p_autoriza, '')), 120), '');
  m.firma_entrega_id := v_fe; m.firma_recibe_id := v_fr; m.nota := nullif(btrim(p_nota), '');
  perform act.insertar_movimiento(m, s.actor);
  return jsonb_build_object('id', p_id, 'repetido', false);
end $$;

-- Salida o préstamo con fecha prevista de devolución (hoja B / hoja 3).
create function api.act_salida(p_prestamo uuid, p_activo uuid, p_cantidad numeric, p_worker uuid, p_nombre_externo text,
    p_destino text, p_autoriza text, p_prevista date, p_estado_salida text, p_nota text, p_firma_entrega jsonb,
    p_firma_recibe jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a act.activo;
  v_fe uuid; v_fr uuid;
  m act.movimiento;
  v_estado text;
  v_worker uuid := p_worker;
begin
  perform app.exigir_modulo('activos');
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = p_activo for update;
  if not found then raise exception 'El elemento no existe en el cliente' using errcode = '42501'; end if;
  perform act.exigir_operativo(s, a.sede_id);
  if exists (select 1 from act.prestamo x where x.id = p_prestamo) then
    if not exists (select 1 from act.prestamo x where x.id = p_prestamo and x.tenant_id = s.tenant) then
      raise exception 'Identificador en uso' using errcode = '42501';
    end if;
    return jsonb_build_object('id', p_prestamo, 'repetido', true);
  end if;
  if a.archivado_en is not null or a.estado in ('baja', 'perdido') then
    raise exception 'El elemento no está disponible (%).', a.estado using errcode = '22023', detail = 'no_disponible';
  end if;
  if a.estado in ('averia', 'danado', 'mantenimiento') then
    raise exception 'El elemento está fuera de servicio (%).', a.estado using errcode = '22023', detail = 'fuera_de_servicio';
  end if;
  if p_cantidad is null or p_cantidad <= 0 then raise exception 'La cantidad debe ser mayor que cero' using errcode = '22023'; end if;
  if p_cantidad > a.cantidad - act.fuera(s.tenant, a.id) then
    raise exception 'No hay suficiente disponible (quedan %).', a.cantidad - act.fuera(s.tenant, a.id) using errcode = '22023', detail = 'sin_disponible';
  end if;
  if p_prevista is not null and p_prevista < current_date - 1 then
    raise exception 'La fecha prevista de devolución ya pasó' using errcode = '22023';
  end if;
  if s.rol = 'operario' then
    v_worker := act.mi_worker(s);
    if v_worker is null then raise exception 'Tu cuenta no tiene ficha de trabajador' using errcode = '42501'; end if;
  elsif v_worker is not null and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = v_worker) then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  if v_worker is null and (p_nombre_externo is null or length(btrim(p_nombre_externo)) = 0) then
    raise exception 'Indica quién se lo lleva' using errcode = '22023';
  end if;
  v_estado := coalesce(act.estado_valido(p_estado_salida), a.estado);
  v_fe := act.firma_guardar(s.tenant, s.actor, 'entrega', p_firma_entrega);
  v_fr := act.firma_guardar(s.tenant, s.actor, 'recibe', p_firma_recibe);
  perform act.exigir_firmas(s.tenant, v_fe, v_fr);
  insert into act.prestamo (id, tenant_id, activo_id, sede_id, cantidad, worker_ref, nombre_externo, destino, autoriza, prevista, estado_salida)
  values (p_prestamo, s.tenant, a.id, a.sede_id, p_cantidad, v_worker, nullif(left(btrim(coalesce(p_nombre_externo, '')), 120), ''),
          nullif(left(btrim(coalesce(p_destino, '')), 160), ''), nullif(left(btrim(coalesce(p_autoriza, '')), 120), ''), p_prevista, v_estado);
  m.id := gen_random_uuid(); m.tenant_id := s.tenant; m.activo_id := a.id; m.tipo := 'salida'; m.cantidad := p_cantidad;
  m.estado_antes := a.estado; m.estado_despues := a.estado; m.worker_ref := v_worker;
  m.nombre_externo := nullif(left(btrim(coalesce(p_nombre_externo, '')), 120), ''); m.autoriza := nullif(left(btrim(coalesce(p_autoriza, '')), 120), '');
  m.destino := nullif(left(btrim(coalesce(p_destino, '')), 160), ''); m.prevista := p_prevista; m.prestamo_id := p_prestamo;
  m.firma_entrega_id := v_fe; m.firma_recibe_id := v_fr; m.nota := nullif(btrim(p_nota), '');
  perform act.insertar_movimiento(m, s.actor);
  return jsonb_build_object('id', p_prestamo, 'repetido', false);
end $$;

-- Devolución con estado (hoja de salida, parte de devolución). Pérdida: abre el parte de incidencia.
create function api.act_devolucion(p_mov uuid, p_prestamo uuid, p_estado text, p_nota text, p_firma_entrega jsonb,
    p_firma_recibe jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p act.prestamo;
  a act.activo;
  v_fe uuid; v_fr uuid;
  m act.movimiento;
  v_nuevo text;
  v_inc uuid;
begin
  perform app.exigir_modulo('activos');
  select * into p from act.prestamo x where x.tenant_id = s.tenant and x.id = p_prestamo for update;
  if not found then raise exception 'El préstamo no existe en el cliente' using errcode = '42501'; end if;
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = p.activo_id for update;
  perform act.exigir_operativo(s, a.sede_id);
  if p.estado <> 'abierto' then
    return jsonb_build_object('id', p_prestamo, 'repetido', true, 'estado', p.estado);
  end if;
  if s.rol = 'operario' and p.worker_ref is distinct from act.mi_worker(s) then
    raise exception 'Un operario solo devuelve lo que se llevó él' using errcode = '42501';
  end if;
  if p_estado not in ('bueno', 'regular', 'danado', 'averia', 'perdido', 'revisar') then
    raise exception 'Estado al devolver no válido' using errcode = '22023';
  end if;
  v_fe := act.firma_guardar(s.tenant, s.actor, 'entrega', p_firma_entrega);
  v_fr := act.firma_guardar(s.tenant, s.actor, 'recibe', p_firma_recibe);
  perform act.exigir_firmas(s.tenant, v_fe, v_fr);
  v_nuevo := case p_estado when 'bueno' then a.estado when 'regular' then 'regular' when 'danado' then 'danado'
                           when 'averia' then 'averia' when 'perdido' then 'perdido' else a.estado end;
  if p_estado = 'regular' and a.estado = 'bueno' then v_nuevo := 'regular'; end if;
  if p_estado = 'perdido' then
    update act.prestamo set estado = 'perdido', devuelto_en = clock_timestamp(), estado_devolucion = p_estado where id = p.id;
    update act.activo set cantidad = greatest(cantidad - p.cantidad, 0) where id = a.id;
  else
    update act.prestamo set estado = 'devuelto', devuelto_en = clock_timestamp(), estado_devolucion = p_estado where id = p.id;
    if v_nuevo <> a.estado then update act.activo set estado = v_nuevo where id = a.id; end if;
  end if;
  m.id := p_mov; m.tenant_id := s.tenant; m.activo_id := a.id; m.tipo := 'devolucion'; m.cantidad := p.cantidad;
  m.estado_antes := a.estado; m.estado_despues := case when p_estado = 'perdido' then a.estado else v_nuevo end;
  m.worker_ref := p.worker_ref; m.nombre_externo := p.nombre_externo; m.prestamo_id := p.id;
  m.nota := coalesce(nullif(btrim(p_nota), ''), '') || case when p_estado = 'perdido' then ' [pérdida]' when p_estado = 'revisar' then ' [pendiente de revisar]' else '' end;
  m.nota := nullif(btrim(m.nota), '');
  m.firma_entrega_id := v_fe; m.firma_recibe_id := v_fr;
  perform act.insertar_movimiento(m, s.actor);
  if p_estado = 'perdido' then
    v_inc := gen_random_uuid();
    insert into act.incidencia (id, tenant_id, activo_id, sede_id, tipo, urgente, descripcion, detectada_en, lugar, reportada_por)
    values (v_inc, s.tenant, a.id, a.sede_id, 'perdida', false, coalesce(nullif(btrim(p_nota), ''), 'No se devolvió el préstamo'),
            clock_timestamp(), p.destino, act.mi_worker(s));
  end if;
  return jsonb_build_object('id', p_prestamo, 'repetido', false, 'estado', case when p_estado = 'perdido' then 'perdido' else 'devuelto' end,
                            'incidencia', v_inc);
end $$;

-- Parte de avería, daño, pérdida, robo o deterioro con foto, urgencia y firma de quien reporta.
create function api.act_incidencia(p_id uuid, p_activo uuid, p_tipo text, p_urgente boolean, p_descripcion text,
    p_detectada timestamptz, p_lugar text, p_accion text, p_foto jsonb, p_firma jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a act.activo;
  v_foto uuid; v_firma uuid;
  m act.movimiento;
  v_nuevo text;
begin
  perform app.exigir_modulo('activos');
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = p_activo for update;
  if not found then raise exception 'El elemento no existe en el cliente' using errcode = '42501'; end if;
  perform act.exigir_operativo(s, a.sede_id);
  if exists (select 1 from act.incidencia x where x.id = p_id) then
    if not exists (select 1 from act.incidencia x where x.id = p_id and x.tenant_id = s.tenant) then
      raise exception 'Identificador en uso' using errcode = '42501';
    end if;
    return jsonb_build_object('id', p_id, 'repetido', true);
  end if;
  if p_tipo not in ('averia', 'danio', 'perdida', 'robo', 'deterioro', 'otro') then
    raise exception 'Tipo de incidencia no válido' using errcode = '22023';
  end if;
  if p_descripcion is null or length(btrim(p_descripcion)) = 0 then
    raise exception 'Describe qué ocurrió' using errcode = '22023';
  end if;
  v_foto := act.archivo_guardar(s.tenant, s.actor, 'incidencia', p_foto);
  v_firma := act.firma_guardar(s.tenant, s.actor, 'reporta', p_firma);
  if (act.ajuste_de(s.tenant)).exigir_firmas and v_firma is null then
    raise exception 'Falta la firma de quien reporta' using errcode = '22023', detail = 'firmas_obligatorias';
  end if;
  v_nuevo := case p_tipo when 'averia' then 'averia' when 'danio' then 'danado' when 'perdida' then 'perdido'
                         when 'robo' then 'perdido' else a.estado end;
  if a.estado in ('baja') then v_nuevo := a.estado; end if;
  insert into act.incidencia (id, tenant_id, activo_id, sede_id, tipo, urgente, descripcion, detectada_en, lugar, accion_solicitada,
                              reportada_por, foto_id, firma_id)
  values (p_id, s.tenant, a.id, a.sede_id, p_tipo, coalesce(p_urgente, false), btrim(p_descripcion), coalesce(p_detectada, clock_timestamp()),
          nullif(left(btrim(coalesce(p_lugar, '')), 160), ''), nullif(left(btrim(coalesce(p_accion, '')), 500), ''), act.mi_worker(s),
          v_foto, v_firma);
  if v_nuevo <> a.estado then update act.activo set estado = v_nuevo where id = a.id; end if;
  m.id := gen_random_uuid(); m.tenant_id := s.tenant; m.activo_id := a.id; m.tipo := 'incidencia'; m.estado_antes := a.estado;
  m.estado_despues := v_nuevo; m.worker_ref := act.mi_worker(s); m.incidencia_id := p_id; m.firma_entrega_id := v_firma;
  m.nota := left(p_tipo || case when coalesce(p_urgente, false) then ' (urgente)' else '' end || ': ' || btrim(p_descripcion), 1000);
  perform act.insertar_movimiento(m, s.actor);
  return jsonb_build_object('id', p_id, 'repetido', false, 'urgente', coalesce(p_urgente, false));
end $$;

-- Acuse del responsable: firma de recibo del parte.
create function api.act_acusar_incidencia(p_incidencia uuid, p_firma jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  i act.incidencia;
  a act.activo;
  v_firma uuid;
  m act.movimiento;
begin
  perform app.exigir_modulo('activos');
  select * into i from act.incidencia x where x.tenant_id = s.tenant and x.id = p_incidencia for update;
  if not found then raise exception 'El parte no existe en el cliente' using errcode = '42501'; end if;
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = i.activo_id for update;
  perform act.exigir_gestion_sede(s, a.sede_id);
  if i.estado <> 'abierta' then return jsonb_build_object('id', i.id, 'repetido', true); end if;
  v_firma := act.firma_guardar(s.tenant, s.actor, 'acuse', p_firma);
  if (act.ajuste_de(s.tenant)).exigir_firmas and v_firma is null then
    raise exception 'Falta la firma del responsable' using errcode = '22023', detail = 'firmas_obligatorias';
  end if;
  update act.incidencia set estado = 'en_revision', acuse_firma_id = v_firma, acuse_en = clock_timestamp() where id = i.id;
  m.id := gen_random_uuid(); m.tenant_id := s.tenant; m.activo_id := a.id; m.tipo := 'acuse'; m.estado_antes := a.estado;
  m.estado_despues := a.estado; m.incidencia_id := i.id; m.firma_recibe_id := v_firma; m.nota := 'Acuse de recibo del parte';
  perform act.insertar_movimiento(m, s.actor);
  return jsonb_build_object('id', i.id, 'repetido', false);
end $$;

-- Resolución: el elemento vuelve a un estado, con coste opcional.
create function api.act_resolver_incidencia(p_incidencia uuid, p_estado_activo text, p_resolucion text, p_coste numeric) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  i act.incidencia;
  a act.activo;
  m act.movimiento;
  v_estado text := act.estado_valido(p_estado_activo);
begin
  perform app.exigir_modulo('activos');
  select * into i from act.incidencia x where x.tenant_id = s.tenant and x.id = p_incidencia for update;
  if not found then raise exception 'El parte no existe en el cliente' using errcode = '42501'; end if;
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = i.activo_id for update;
  perform act.exigir_gestion_sede(s, a.sede_id);
  if i.estado = 'resuelta' then return jsonb_build_object('id', i.id, 'repetido', true); end if;
  if v_estado is null then raise exception 'Estado del elemento no válido' using errcode = '22023'; end if;
  update act.incidencia set estado = 'resuelta', resolucion = nullif(left(btrim(coalesce(p_resolucion, '')), 1000), ''), coste = p_coste,
         resuelta_en = clock_timestamp() where id = i.id;
  update act.activo set estado = v_estado where id = a.id;
  m.id := gen_random_uuid(); m.tenant_id := s.tenant; m.activo_id := a.id; m.tipo := 'resolucion'; m.estado_antes := a.estado;
  m.estado_despues := v_estado; m.incidencia_id := i.id; m.nota := nullif(left(btrim(coalesce(p_resolucion, '')), 1000), '');
  perform act.insertar_movimiento(m, s.actor);
  return jsonb_build_object('id', i.id, 'repetido', false);
end $$;

-- Cambio de estado (p. ej. mantenimiento programado), traslado y baja.
create function api.act_cambiar_estado(p_id uuid, p_activo uuid, p_estado text, p_nota text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a act.activo;
  m act.movimiento;
  v_estado text := act.estado_valido(p_estado);
begin
  perform app.exigir_modulo('activos');
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = p_activo for update;
  if not found then raise exception 'El elemento no existe en el cliente' using errcode = '42501'; end if;
  perform act.exigir_gestion_sede(s, a.sede_id);
  if exists (select 1 from act.movimiento x where x.tenant_id = s.tenant and x.id = p_id) then return jsonb_build_object('id', p_id, 'repetido', true); end if;
  if v_estado is null then raise exception 'Estado no válido' using errcode = '22023'; end if;
  if v_estado = 'baja' and act.fuera(s.tenant, a.id) > 0 then raise exception 'Hay unidades prestadas: recíbelas antes de dar de baja' using errcode = '22023'; end if;
  update act.activo set estado = v_estado, archivado_en = case when v_estado = 'baja' then clock_timestamp() else null end where id = a.id;
  m.id := p_id; m.tenant_id := s.tenant; m.activo_id := a.id; m.tipo := case when v_estado = 'baja' then 'baja' else 'estado' end;
  m.estado_antes := a.estado; m.estado_despues := v_estado; m.worker_ref := act.mi_worker(s); m.nota := nullif(left(btrim(coalesce(p_nota, '')), 1000), '');
  perform act.insertar_movimiento(m, s.actor);
  return jsonb_build_object('id', p_id, 'repetido', false);
end $$;

create function api.act_trasladar(p_id uuid, p_activo uuid, p_ubicacion uuid, p_nota text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a act.activo;
  m act.movimiento;
begin
  perform app.exigir_modulo('activos');
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = p_activo for update;
  if not found then raise exception 'El elemento no existe en el cliente' using errcode = '42501'; end if;
  perform act.exigir_operativo(s, a.sede_id);
  if exists (select 1 from act.movimiento x where x.tenant_id = s.tenant and x.id = p_id) then return jsonb_build_object('id', p_id, 'repetido', true); end if;
  if p_ubicacion is not null and not exists (select 1 from act.ubicacion u where u.tenant_id = s.tenant and u.id = p_ubicacion and u.sede_id = a.sede_id) then
    raise exception 'La ubicación no es de la sede' using errcode = '42501';
  end if;
  update act.activo set ubicacion_id = p_ubicacion where id = a.id;
  m.id := p_id; m.tenant_id := s.tenant; m.activo_id := a.id; m.tipo := 'traslado'; m.estado_antes := a.estado; m.estado_despues := a.estado;
  m.ubicacion_antes := a.ubicacion_id; m.ubicacion_despues := p_ubicacion; m.worker_ref := act.mi_worker(s);
  m.nota := nullif(left(btrim(coalesce(p_nota, '')), 1000), '');
  perform act.insertar_movimiento(m, s.actor);
  return jsonb_build_object('id', p_id, 'repetido', false);
end $$;

-- Notas del seguimiento mensual (requiere acción, acción solicitada, atendido, observaciones).
create function api.act_nota_seguimiento(p_activo uuid, p_mes date, p_requiere boolean, p_accion text, p_atendido boolean, p_obs text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a act.activo;
begin
  perform app.exigir_modulo('activos');
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = p_activo;
  if not found then raise exception 'El elemento no existe en el cliente' using errcode = '42501'; end if;
  perform act.exigir_operativo(s, a.sede_id);
  insert into act.seguimiento_nota (tenant_id, activo_id, mes, requiere_accion, accion, atendido, observaciones, actualizado_por)
  values (s.tenant, a.id, date_trunc('month', p_mes)::date, coalesce(p_requiere, false), nullif(left(btrim(coalesce(p_accion, '')), 500), ''),
          coalesce(p_atendido, false), nullif(left(btrim(coalesce(p_obs, '')), 500), ''), s.actor)
  on conflict (tenant_id, activo_id, mes) do update set requiere_accion = excluded.requiere_accion, accion = excluded.accion,
     atendido = excluded.atendido, observaciones = excluded.observaciones, actualizado_por = excluded.actualizado_por, actualizado_en = now();
  return true;
end $$;

-- Importación del inventario desde las filas de la hoja de Excel (categoría, descripción, marca/modelo, estado,
-- cantidad, ubicación, responsable, observaciones). Con p_simular solo valida y cuenta.
create function api.act_importar(p_sede uuid, p_filas jsonb, p_simular boolean default true) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f jsonb;
  i int := 0;
  v_nuevos int := 0;
  v_cat uuid; v_ubi uuid;
  v_estado text;
  v_cant numeric;
  v_errores jsonb := '[]';
  v_cats int := 0;
  v_ubis int := 0;
  v_id uuid;
  v_cod text;
  m act.movimiento;
  v_nombre text;
begin
  perform app.exigir_modulo('activos');
  perform act.exigir_gestion_sede(s, p_sede);
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) = 0 or jsonb_array_length(p_filas) > 2000 then
    raise exception 'El archivo debe traer entre 1 y 2000 filas' using errcode = '22023';
  end if;
  for f in select * from jsonb_array_elements(p_filas) loop
    i := i + 1;
    v_nombre := nullif(left(btrim(coalesce(f ->> 'descripcion', '')), 160), '');
    v_estado := case lower(btrim(coalesce(f ->> 'estado', 'bueno')))
      when 'bueno' then 'bueno' when 'regular' then 'regular' when 'avería' then 'averia' when 'averia' then 'averia'
      when 'malo' then 'averia' when 'dañado' then 'danado' when 'danado' then 'danado' when 'mantenimiento' then 'mantenimiento'
      when 'pérdida' then 'perdido' when 'perdida' then 'perdido' when 'perdido' then 'perdido' when 'baja' then 'baja' else null end;
    begin
      v_cant := coalesce(nullif(replace(btrim(coalesce(f ->> 'cantidad', '1')), ',', '.'), ''), '1')::numeric;
    exception when others then v_cant := null; end;
    if v_nombre is null then
      v_errores := v_errores || jsonb_build_object('fila', i, 'error', 'Falta la descripción');
    elsif v_estado is null then
      v_errores := v_errores || jsonb_build_object('fila', i, 'error', 'Estado no reconocido: ' || left(coalesce(f ->> 'estado', ''), 30));
    elsif v_cant is null or v_cant < 0 or v_cant > 100000 then
      v_errores := v_errores || jsonb_build_object('fila', i, 'error', 'Cantidad no válida');
    elsif not p_simular then
      v_cat := null; v_ubi := null;
      if nullif(btrim(coalesce(f ->> 'categoria', '')), '') is not null then
        select id into v_cat from act.categoria where tenant_id = s.tenant and nombre = left(btrim(f ->> 'categoria'), 60);
        if v_cat is null then
          insert into act.categoria (tenant_id, nombre) values (s.tenant, left(btrim(f ->> 'categoria'), 60)) returning id into v_cat;
          v_cats := v_cats + 1;
        end if;
      end if;
      if nullif(btrim(coalesce(f ->> 'ubicacion', '')), '') is not null then
        select id into v_ubi from act.ubicacion where tenant_id = s.tenant and sede_id = p_sede and nombre = left(btrim(f ->> 'ubicacion'), 80);
        if v_ubi is null then
          insert into act.ubicacion (tenant_id, sede_id, nombre) values (s.tenant, p_sede, left(btrim(f ->> 'ubicacion'), 80)) returning id into v_ubi;
          v_ubis := v_ubis + 1;
        end if;
      end if;
      v_id := gen_random_uuid();
      v_cod := act.nuevo_codigo(s.tenant);
      insert into act.activo (id, tenant_id, sede_id, categoria_id, ubicacion_id, codigo, nombre, marca, modelo, cantidad, estado, observaciones, creado_por)
      values (v_id, s.tenant, p_sede, v_cat, v_ubi, v_cod, v_nombre, nullif(left(btrim(coalesce(f ->> 'marca', '')), 80), ''),
              nullif(left(btrim(coalesce(f ->> 'modelo', '')), 80), ''), v_cant, v_estado, nullif(left(btrim(coalesce(f ->> 'observaciones', '')), 1000), ''), s.actor);
      m := null;
      m.id := gen_random_uuid(); m.tenant_id := s.tenant; m.activo_id := v_id; m.tipo := 'importacion'; m.cantidad := v_cant;
      m.estado_despues := v_estado; m.ubicacion_despues := v_ubi; m.nombre_externo := nullif(left(btrim(coalesce(f ->> 'responsable', '')), 120), '');
      m.nota := 'Importado del inventario en Excel';
      perform act.insertar_movimiento(m, s.actor);
      v_nuevos := v_nuevos + 1;
    else
      v_nuevos := v_nuevos + 1;
    end if;
  end loop;
  return jsonb_build_object('simulado', p_simular, 'filas', i, 'validas', v_nuevos, 'errores', v_errores,
                            'categorias_nuevas', v_cats, 'ubicaciones_nuevas', v_ubis);
end $$;

-- ---------------------------------------------------------------------------------------------
-- 5. Lecturas de activos (vistas security_invoker y funciones)
-- ---------------------------------------------------------------------------------------------

create function act.nombre_ref(p_tenant uuid, p_worker uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare v_id uuid;
begin
  if p_worker is null or p_tenant is distinct from app.current_tenant_id() then return null; end if;
  select t.id into v_id from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker;
  return core.nombre_de(v_id);
end $$;

create view api.act_categorias with (security_invoker = true) as select id, nombre from act.categoria;
create view api.act_ubicaciones with (security_invoker = true) as select id, sede_id, padre_id, nombre from act.ubicacion;
create view api.act_ajuste with (security_invoker = true) as
  select exigir_firmas, guardar_posicion, exigir_fotos_visita, mostrar_tecnico, marca_nombre, marca_color, marca_telefono,
         marca_web, marca_logo_id from act.ajuste;
create view api.act_activos with (security_invoker = true) as
  select a.id, a.sede_id, a.categoria_id, c.nombre as categoria, a.ubicacion_id, u.nombre as ubicacion, a.codigo, a.nombre, a.marca,
         a.modelo, a.num_serie, a.cantidad, a.unidad, a.cantidad_minima, a.estado, a.observaciones, a.archivado_en,
         coalesce(p.fuera, 0) as fuera, a.cantidad - coalesce(p.fuera, 0) as disponible,
         coalesce(p.vencidos, 0) as prestamos_vencidos,
         (a.cantidad_minima is not null and a.cantidad - coalesce(p.fuera, 0) <= a.cantidad_minima) as stock_bajo,
         exists (select 1 from act.incidencia i where i.tenant_id = a.tenant_id and i.activo_id = a.id and i.estado <> 'resuelta') as con_incidencia
    from act.activo a
    left join act.categoria c on c.tenant_id = a.tenant_id and c.id = a.categoria_id
    left join act.ubicacion u on u.tenant_id = a.tenant_id and u.id = a.ubicacion_id
    left join lateral (
      select sum(x.cantidad) as fuera, count(*) filter (where x.prevista is not null and x.prevista < current_date) as vencidos
        from act.prestamo x where x.tenant_id = a.tenant_id and x.activo_id = a.id and x.estado = 'abierto') p on true;
create view api.act_prestamos with (security_invoker = true) as
  select p.id, p.activo_id, p.sede_id, a.codigo, a.nombre as activo, p.cantidad, p.worker_ref, p.nombre_externo,
         act.nombre_ref(p.tenant_id, p.worker_ref) as nombre, p.destino, p.autoriza, p.salida_en, p.prevista, p.estado_salida,
         p.estado, p.devuelto_en, p.estado_devolucion,
         (p.estado = 'abierto' and p.prevista is not null and p.prevista < current_date) as vencido,
         case when p.estado = 'abierto' and p.prevista is not null and p.prevista < current_date then current_date - p.prevista else 0 end as dias_retraso,
         (p.worker_ref = any (act.mis_worker_refs())) as mio
    from act.prestamo p join act.activo a on a.tenant_id = p.tenant_id and a.id = p.activo_id;
create view api.act_incidencias with (security_invoker = true) as
  select i.id, i.activo_id, i.sede_id, a.codigo, a.nombre as activo, i.tipo, i.urgente, i.descripcion, i.detectada_en, i.lugar,
         i.accion_solicitada, i.reportada_por, act.nombre_ref(i.tenant_id, i.reportada_por) as reportada_nombre, i.foto_id,
         i.firma_id, i.estado, i.acuse_firma_id, i.acuse_en, i.resolucion, i.coste, i.resuelta_en, i.creada_en
    from act.incidencia i join act.activo a on a.tenant_id = i.tenant_id and a.id = i.activo_id;
create view api.act_movimientos with (security_invoker = true) as
  select m.id, m.activo_id, a.codigo, a.nombre as activo, m.n, m.tipo, m.fecha, m.cantidad, m.estado_antes, m.estado_despues,
         m.ubicacion_antes, m.ubicacion_despues, m.worker_ref, act.nombre_ref(m.tenant_id, m.worker_ref) as nombre, m.nombre_externo,
         m.autoriza, m.destino, m.prevista, m.prestamo_id, m.incidencia_id, m.firma_entrega_id, m.firma_recibe_id, m.nota,
         encode(m.hash, 'hex') as hash, m.auditoria_seq
    from act.movimiento m join act.activo a on a.tenant_id = m.tenant_id and a.id = m.activo_id;
create view api.act_seguimiento_notas with (security_invoker = true) as
  select activo_id, mes, requiere_accion, accion, atendido, observaciones from act.seguimiento_nota;

-- Foto o firma como texto data: (solo quien gestiona, y el autor).
create function api.act_archivo(p_id uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r record;
begin
  select * into r from (
    select id, mime, datos, creado_por from act.archivo where tenant_id = s.tenant and id = p_id
    union all select id, 'image/png', png, creado_por from act.firma where tenant_id = s.tenant and id = p_id) x limit 1;
  if not found then return null; end if;
  if s.rol = 'operario' and r.creado_por is distinct from s.actor
     and not exists (select 1 from act.visita_foto f join act.visita v on v.tenant_id = f.tenant_id and v.id = f.visita_id
                      where f.tenant_id = s.tenant and f.archivo_id = p_id and v.worker_ref = any (act.mis_worker_refs())) then
    return null;
  end if;
  return 'data:' || r.mime || ';base64,' || encode(r.datos, 'base64');
end $$;

create function api.act_resumen_activos(p_sede uuid default null) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  return (select jsonb_build_object(
    'referencias', count(*) filter (where a.archivado_en is null),
    'unidades', coalesce(sum(a.cantidad) filter (where a.archivado_en is null), 0),
    'por_estado', coalesce((select jsonb_object_agg(e, n) from (select estado e, count(*) n from act.activo x
                            where x.tenant_id = s.tenant and x.archivado_en is null and (p_sede is null or x.sede_id = p_sede)
                              and act.ve_sede(x.tenant_id, x.sede_id) group by estado) q), '{}'),
    'prestamos_abiertos', (select count(*) from act.prestamo x where x.tenant_id = s.tenant and x.estado = 'abierto'
                            and (p_sede is null or x.sede_id = p_sede) and act.ve_sede(x.tenant_id, x.sede_id)),
    'prestamos_vencidos', (select count(*) from act.prestamo x where x.tenant_id = s.tenant and x.estado = 'abierto'
                            and x.prevista < current_date and (p_sede is null or x.sede_id = p_sede) and act.ve_sede(x.tenant_id, x.sede_id)),
    'incidencias_abiertas', (select count(*) from act.incidencia x where x.tenant_id = s.tenant and x.estado <> 'resuelta'
                            and (p_sede is null or x.sede_id = p_sede) and act.ve_sede(x.tenant_id, x.sede_id)),
    'incidencias_urgentes', (select count(*) from act.incidencia x where x.tenant_id = s.tenant and x.estado <> 'resuelta' and x.urgente
                            and (p_sede is null or x.sede_id = p_sede) and act.ve_sede(x.tenant_id, x.sede_id)))
    from act.activo a where a.tenant_id = s.tenant and (p_sede is null or a.sede_id = p_sede) and act.ve_sede(a.tenant_id, a.sede_id));
end $$;

-- Seguimiento mensual: estado al inicio y al fin del mes sacado del historial, más las notas de seguimiento.
create function api.act_seguimiento_mensual(p_sede uuid, p_mes date) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_ini timestamptz;
  v_fin timestamptz;
  v_mes date := date_trunc('month', p_mes)::date;
  v_zona text;
begin
  if not act.ve_sede(s.tenant, p_sede) then raise exception 'La sede está fuera de tu ámbito' using errcode = '42501'; end if;
  select coalesce(sd.zona_horaria, 'Europe/Madrid') into v_zona from core.sede sd where sd.tenant_id = s.tenant and sd.id = p_sede;
  v_ini := (v_mes::timestamp) at time zone coalesce(v_zona, 'Europe/Madrid');
  v_fin := ((v_mes + interval '1 month')::timestamp) at time zone coalesce(v_zona, 'Europe/Madrid');
  return coalesce((select jsonb_agg(jsonb_build_object(
      'activo_id', q.id, 'codigo', q.codigo, 'nombre', q.nombre, 'estado_inicio', q.ini, 'estado_fin', q.fin,
      'cambio', case when q.ini is not null and q.ini is distinct from q.fin then q.ini || ' → ' || q.fin else null end,
      'requiere_accion', coalesce(n.requiere_accion, false), 'accion', n.accion, 'atendido', coalesce(n.atendido, false),
      'observaciones', n.observaciones) order by q.nombre)
    from (select a.id, a.codigo, a.nombre,
            (select m.estado_despues from act.movimiento m where m.tenant_id = a.tenant_id and m.activo_id = a.id
              and m.estado_despues is not null and m.fecha < v_ini order by m.n desc limit 1) as ini,
            coalesce((select m.estado_despues from act.movimiento m where m.tenant_id = a.tenant_id and m.activo_id = a.id
              and m.estado_despues is not null and m.fecha < v_fin order by m.n desc limit 1), a.estado) as fin
            from act.activo a where a.tenant_id = s.tenant and a.sede_id = p_sede and a.creado_en < v_fin
              and (a.archivado_en is null or a.archivado_en >= v_ini)) q
    left join act.seguimiento_nota n on n.tenant_id = s.tenant and n.activo_id = q.id and n.mes = v_mes), '[]'::jsonb);
end $$;

-- Recalcula la cadena de un activo y la contrasta con la cadena de auditoría del libro.
create function api.act_verificar_activo(p_activo uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a act.activo;
  m act.movimiento;
  v_prev bytea;
  v_fe bytea; v_fr bytea;
  v_h bytea;
  v_ancla text;
  v_fallos jsonb := '[]';
  v_n int := 0;
begin
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = p_activo;
  if not found or not act.ve_sede(a.tenant_id, a.sede_id) then raise exception 'El elemento no existe en el cliente' using errcode = '42501'; end if;
  v_prev := sha256(convert_to('KANTEN-ACTIVO-V1-GENESIS', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(a.tenant_id) || ledger.uuid_bytes(a.id));
  for m in select * from act.movimiento x where x.tenant_id = s.tenant and x.activo_id = p_activo order by x.n loop
    v_n := v_n + 1;
    if m.n <> v_n or m.prev_hash <> v_prev then
      v_fallos := v_fallos || jsonb_build_object('n', m.n, 'motivo', 'cadena_rota');
    end if;
    select f.huella into v_fe from act.firma f where f.tenant_id = m.tenant_id and f.id = m.firma_entrega_id;
    select f.huella into v_fr from act.firma f where f.tenant_id = m.tenant_id and f.id = m.firma_recibe_id;
    v_h := act.hash_movimiento(m, v_fe, v_fr);
    if v_h <> m.hash then v_fallos := v_fallos || jsonb_build_object('n', m.n, 'motivo', 'huella_distinta'); end if;
    select aa.despues into v_ancla from ledger.auditoria_admin aa where aa.tenant_id = m.tenant_id and aa.seq = m.auditoria_seq;
    if v_ancla is null or (v_ancla::jsonb ->> 'hash') is distinct from encode(m.hash, 'hex') then
      v_fallos := v_fallos || jsonb_build_object('n', m.n, 'motivo', 'sin_ancla_en_el_libro');
    end if;
    v_prev := m.hash;
  end loop;
  return jsonb_build_object('ok', jsonb_array_length(v_fallos) = 0, 'movimientos', v_n, 'fallos', v_fallos);
end $$;

-- ---------------------------------------------------------------------------------------------
-- 6. Visitas: clientes finales, inmuebles, servicios y programación
-- ---------------------------------------------------------------------------------------------

create function act.token_nuevo() returns text
language sql volatile security definer set search_path = pg_catalog, pg_temp
as $$ select translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_') $$;

-- Quien gestiona clientes y servicios: administrador con segundo factor, supervisor o dispatcher.
create function act.exigir_gestor_visitas(s l1.sesion) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if s.rol = 'admin_tenant' then
    if not s.mfa then raise exception 'El administrador necesita segundo factor' using errcode = '42501'; end if;
  elsif s.rol not in ('supervisor', 'dispatcher') then
    raise exception 'Solo administración, supervisión o dispatcher' using errcode = '42501';
  end if;
end $$;

create function api.act_guardar_cliente(p_id uuid, p_nombre text, p_contacto text, p_telefono text, p_correo text, p_notas text, p_activo boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  if p_id is null or p_nombre is null or length(btrim(p_nombre)) = 0 then raise exception 'Datos del cliente no válidos' using errcode = '22023'; end if;
  insert into act.cliente_final (id, tenant_id, nombre, contacto, telefono, correo, notas, activo)
  values (p_id, s.tenant, btrim(p_nombre), nullif(btrim(p_contacto), ''), nullif(btrim(p_telefono), ''), nullif(btrim(p_correo), ''),
          nullif(btrim(p_notas), ''), coalesce(p_activo, true))
  on conflict (id) do update set nombre = excluded.nombre, contacto = excluded.contacto, telefono = excluded.telefono,
     correo = excluded.correo, notas = excluded.notas, activo = excluded.activo
   where act.cliente_final.tenant_id = s.tenant;
  if not exists (select 1 from act.cliente_final c where c.id = p_id and c.tenant_id = s.tenant) then
    raise exception 'Identificador en uso' using errcode = '42501';
  end if;
  return p_id;
end $$;

-- Enlace del portal del cliente final. Con p_regenerar el anterior deja de valer.
create function api.act_enlace_portal(p_cliente uuid, p_regenerar boolean default false) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c act.cliente_final;
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  select * into c from act.cliente_final x where x.tenant_id = s.tenant and x.id = p_cliente for update;
  if not found then raise exception 'El cliente no existe' using errcode = '42501'; end if;
  if c.portal_token is null or coalesce(p_regenerar, false) then
    update act.cliente_final set portal_token = act.token_nuevo() where id = c.id returning portal_token into c.portal_token;
    perform ledger.registrar_auditoria(s.tenant, s.actor, 'visita.portal_enlace', 'act.cliente_final:' || c.id, null, '{}');
  end if;
  return c.portal_token;
end $$;

create function api.act_guardar_inmueble(p_id uuid, p_cliente uuid, p_sede uuid, p_nombre text, p_direccion text, p_latitud numeric,
    p_longitud numeric, p_radio int, p_notas text, p_activo boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  perform act.exigir_programar(s, p_sede);
  if p_id is null or p_nombre is null or length(btrim(p_nombre)) = 0 then raise exception 'Datos del inmueble no válidos' using errcode = '22023'; end if;
  if not exists (select 1 from act.cliente_final c where c.tenant_id = s.tenant and c.id = p_cliente) then
    raise exception 'El cliente no existe' using errcode = '42501';
  end if;
  insert into act.inmueble (id, tenant_id, cliente_id, sede_id, nombre, direccion, latitud, longitud, radio_m, notas, activo)
  values (p_id, s.tenant, p_cliente, p_sede, btrim(p_nombre), nullif(btrim(p_direccion), ''), p_latitud, p_longitud,
          coalesce(p_radio, 150), nullif(btrim(p_notas), ''), coalesce(p_activo, true))
  on conflict (id) do update set cliente_id = excluded.cliente_id, sede_id = excluded.sede_id, nombre = excluded.nombre,
     direccion = excluded.direccion, latitud = excluded.latitud, longitud = excluded.longitud, radio_m = excluded.radio_m,
     notas = excluded.notas, activo = excluded.activo
   where act.inmueble.tenant_id = s.tenant;
  if not exists (select 1 from act.inmueble c where c.id = p_id and c.tenant_id = s.tenant) then
    raise exception 'Identificador en uso' using errcode = '42501';
  end if;
  return p_id;
end $$;

create function api.act_guardar_servicio(p_id uuid, p_nombre text, p_tareas jsonb, p_mediciones jsonb, p_fotos_antes int,
    p_fotos_despues int, p_firma_obligatoria boolean, p_activo boolean default true) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_t jsonb;
  v_m jsonb;
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  if p_id is null or p_nombre is null or length(btrim(p_nombre)) = 0 then raise exception 'Datos del servicio no válidos' using errcode = '22023'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('texto', left(btrim(coalesce(e ->> 'texto', e #>> '{}')), 120))), '[]') into v_t
    from jsonb_array_elements(coalesce(p_tareas, '[]')) e where length(btrim(coalesce(e ->> 'texto', e #>> '{}'))) > 0;
  select coalesce(jsonb_agg(jsonb_build_object(
      'clave', coalesce(nullif(regexp_replace(lower(coalesce(e ->> 'clave', e ->> 'etiqueta')), '[^a-z0-9_]+', '_', 'g'), ''), 'medicion'),
      'etiqueta', left(btrim(e ->> 'etiqueta'), 60), 'unidad', left(btrim(coalesce(e ->> 'unidad', '')), 12),
      'min', e -> 'min', 'max', e -> 'max', 'obligatoria', coalesce((e ->> 'obligatoria')::boolean, false))), '[]') into v_m
    from jsonb_array_elements(coalesce(p_mediciones, '[]')) e where length(btrim(coalesce(e ->> 'etiqueta', ''))) > 0;
  insert into act.servicio (id, tenant_id, nombre, tareas, mediciones, fotos_antes_min, fotos_despues_min, firma_cliente_obligatoria, activo)
  values (p_id, s.tenant, btrim(p_nombre), v_t, v_m, coalesce(p_fotos_antes, 1), coalesce(p_fotos_despues, 1),
          coalesce(p_firma_obligatoria, false), coalesce(p_activo, true))
  on conflict (id) do update set nombre = excluded.nombre, tareas = excluded.tareas, mediciones = excluded.mediciones,
     fotos_antes_min = excluded.fotos_antes_min, fotos_despues_min = excluded.fotos_despues_min,
     firma_cliente_obligatoria = excluded.firma_cliente_obligatoria, activo = excluded.activo
   where act.servicio.tenant_id = s.tenant;
  if not exists (select 1 from act.servicio c where c.id = p_id and c.tenant_id = s.tenant) then
    raise exception 'Identificador en uso' using errcode = '42501';
  end if;
  return p_id;
end $$;

-- Crea la visita con la lista de tareas del servicio copiada (así cambiar el servicio no altera lo ya programado).
create function act.crear_visita(p_tenant uuid, p_id uuid, p_prog uuid, p_inmueble uuid, p_servicio uuid, p_worker uuid, p_fecha date, p_hora time) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  i act.inmueble;
  sv act.servicio;
begin
  select * into i from act.inmueble x where x.tenant_id = p_tenant and x.id = p_inmueble;
  select * into sv from act.servicio x where x.tenant_id = p_tenant and x.id = p_servicio;
  insert into act.visita (id, tenant_id, programacion_id, inmueble_id, servicio_id, sede_id, worker_ref, fecha, hora, tareas, mediciones_def,
                          fotos_antes_min, fotos_despues_min, firma_cliente_obligatoria)
  values (p_id, p_tenant, p_prog, p_inmueble, p_servicio, i.sede_id, p_worker, p_fecha, p_hora,
          (select coalesce(jsonb_agg(jsonb_build_object('id', gen_random_uuid()::text, 'texto', e ->> 'texto', 'hecha', false) order by ord), '[]')
             from jsonb_array_elements(sv.tareas) with ordinality t(e, ord)),
          sv.mediciones, sv.fotos_antes_min, sv.fotos_despues_min, sv.firma_cliente_obligatoria)
  on conflict do nothing;
  return p_id;
end $$;

create function act.generar_programacion(p_prog act.programacion, p_hasta date) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  d date;
  v_n int := 0;
  v_fin date := least(coalesce(p_prog.hasta, p_hasta), p_hasta);
  v_ok boolean;
  v_id uuid;
begin
  if not p_prog.activa then return 0; end if;
  d := greatest(p_prog.desde, current_date);
  while d <= v_fin loop
    v_ok := case p_prog.recurrencia
      when 'semanal' then extract(isodow from d)::int = any (p_prog.dias_semana)
                          and (((d - date_trunc('week', p_prog.desde)::date) / 7) % p_prog.cada_semanas) = 0
      else extract(day from d)::int = p_prog.dia_mes end;
    if v_ok and not exists (select 1 from act.visita v where v.programacion_id = p_prog.id and v.fecha = d) then
      v_id := gen_random_uuid();
      perform act.crear_visita(p_prog.tenant_id, v_id, p_prog.id, p_prog.inmueble_id, p_prog.servicio_id, p_prog.worker_ref, d, p_prog.hora);
      v_n := v_n + 1;
    end if;
    d := d + 1;
  end loop;
  return v_n;
end $$;

create function api.act_programar(p_id uuid, p_inmueble uuid, p_servicio uuid, p_worker uuid, p_recurrencia text, p_cada_semanas int,
    p_dias int[], p_dia_mes int, p_hora time, p_desde date, p_hasta date, p_activa boolean default true) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  i act.inmueble;
  p act.programacion;
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  select * into i from act.inmueble x where x.tenant_id = s.tenant and x.id = p_inmueble;
  if not found then raise exception 'El inmueble no existe' using errcode = '42501'; end if;
  perform act.exigir_programar(s, i.sede_id);
  if not exists (select 1 from act.servicio x where x.tenant_id = s.tenant and x.id = p_servicio and x.activo) then raise exception 'El servicio no existe o está archivado' using errcode = '42501'; end if;
  if p_worker is not null and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker and t.sede_id = i.sede_id and t.estado <> 'baja') then
    raise exception 'El trabajador no es de la sede del inmueble' using errcode = '42501';
  end if;
  insert into act.programacion (id, tenant_id, inmueble_id, servicio_id, sede_id, worker_ref, recurrencia, cada_semanas, dias_semana, dia_mes, hora, desde, hasta, activa)
  values (p_id, s.tenant, p_inmueble, p_servicio, i.sede_id, p_worker, p_recurrencia, coalesce(p_cada_semanas, 1), coalesce(p_dias, '{}'), p_dia_mes, p_hora, p_desde, p_hasta, coalesce(p_activa, true))
  on conflict (id) do update set servicio_id = excluded.servicio_id, worker_ref = excluded.worker_ref, hora = excluded.hora,
     hasta = excluded.hasta, activa = excluded.activa
   where act.programacion.tenant_id = s.tenant;
  select * into p from act.programacion x where x.id = p_id and x.tenant_id = s.tenant;
  if not found then raise exception 'Identificador en uso' using errcode = '42501'; end if;
  -- Un cambio de trabajador alcanza a las visitas futuras todavía sin empezar.
  update act.visita set worker_ref = p.worker_ref, hora = p.hora
   where tenant_id = s.tenant and programacion_id = p.id and estado = 'programada' and fecha >= current_date;
  if not p.activa then
    update act.visita set estado = 'cancelada' where tenant_id = s.tenant and programacion_id = p.id and estado = 'programada' and fecha >= current_date;
  end if;
  return jsonb_build_object('id', p.id, 'visitas_nuevas', act.generar_programacion(p, current_date + 60));
end $$;

create function api.act_generar_visitas(p_hasta date default null) returns integer
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p act.programacion;
  v_n int := 0;
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  for p in select * from act.programacion x where x.tenant_id = s.tenant and x.activa loop
    v_n := v_n + act.generar_programacion(p, least(coalesce(p_hasta, current_date + 45), current_date + 120));
  end loop;
  return v_n;
end $$;

create function api.act_visita_puntual(p_id uuid, p_inmueble uuid, p_servicio uuid, p_worker uuid, p_fecha date, p_hora time) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  i act.inmueble;
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  select * into i from act.inmueble x where x.tenant_id = s.tenant and x.id = p_inmueble;
  if not found then raise exception 'El inmueble no existe' using errcode = '42501'; end if;
  perform act.exigir_programar(s, i.sede_id);
  if not exists (select 1 from act.servicio x where x.tenant_id = s.tenant and x.id = p_servicio and x.activo) then raise exception 'El servicio no existe o está archivado' using errcode = '42501'; end if;
  if p_worker is not null and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker and t.sede_id = i.sede_id and t.estado <> 'baja') then
    raise exception 'El trabajador no es de la sede del inmueble' using errcode = '42501';
  end if;
  if p_fecha is null then raise exception 'Falta la fecha' using errcode = '22023'; end if;
  if exists (select 1 from act.visita v where v.id = p_id) then
    if not exists (select 1 from act.visita v where v.id = p_id and v.tenant_id = s.tenant) then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    return p_id;
  end if;
  return act.crear_visita(s.tenant, p_id, null, p_inmueble, p_servicio, p_worker, p_fecha, p_hora);
end $$;

create function api.act_asignar_visita(p_visita uuid, p_worker uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v act.visita;
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  select * into v from act.visita x where x.tenant_id = s.tenant and x.id = p_visita for update;
  if not found then raise exception 'La visita no existe' using errcode = '42501'; end if;
  perform act.exigir_programar(s, v.sede_id);
  if v.estado not in ('programada') then raise exception 'La visita ya empezó o terminó' using errcode = '22023'; end if;
  if p_worker is not null and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker and t.sede_id = v.sede_id and t.estado <> 'baja') then
    raise exception 'El trabajador no es de la sede del inmueble' using errcode = '42501';
  end if;
  update act.visita set worker_ref = p_worker where id = v.id;
  return true;
end $$;

create function api.act_cancelar_visita(p_visita uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v act.visita;
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  select * into v from act.visita x where x.tenant_id = s.tenant and x.id = p_visita for update;
  if not found then raise exception 'La visita no existe' using errcode = '42501'; end if;
  perform act.exigir_programar(s, v.sede_id);
  if v.estado <> 'programada' then raise exception 'Solo se cancela una visita que no ha empezado' using errcode = '22023'; end if;
  update act.visita set estado = 'cancelada' where id = v.id;
  return true;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 7. Visitas: ejecución en el móvil, cierre e informe
-- ---------------------------------------------------------------------------------------------

create function act.us(p timestamptz) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select case when p is null then null else ((extract(epoch from p) * 1000000)::bigint)::text end $$;

create function act.primer_nombre(p_tenant uuid, p_worker uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
  v_clave bytea;
  v_nombre bytea;
begin
  select t.id into v_id from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker;
  select c.clave into v_clave from secure.clave_trabajador c where c.tenant_id = p_tenant and c.trabajador_id = v_id;
  select p.nombre_cifrado into v_nombre from core.trabajador_pii p where p.tenant_id = p_tenant and p.trabajador_id = v_id;
  if v_clave is null or v_nombre is null then return null; end if;
  return left(split_part(extensions.pgp_sym_decrypt(v_nombre, encode(v_clave, 'hex')), ' ', 1), 60);
exception when others then
  return null;
end $$;

create function act.hash_informe(p_tenant uuid, p_visita uuid) returns bytea
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v act.visita;
  v_fotos text;
  v_inc text;
  v_firma bytea;
begin
  select * into v from act.visita x where x.tenant_id = p_tenant and x.id = p_visita;
  if not found then return null; end if;
  select coalesce(string_agg(format('%s|%s|%s|%s|%s', f.id, f.momento, encode(a.huella, 'hex'), act.us(f.tomada_en), coalesce(f.geocerca, '')),
                              ';' order by f.tomada_en, f.id), '')
    into v_fotos from act.visita_foto f join act.archivo a on a.tenant_id = f.tenant_id and a.id = f.archivo_id
   where f.tenant_id = p_tenant and f.visita_id = p_visita and not f.descartada;
  select coalesce(string_agg(format('%s|%s|%s|%s', i.id, i.urgente, encode(sha256(convert_to(i.descripcion, 'UTF8')), 'hex'),
                                    coalesce(encode(a.huella, 'hex'), '')), ';' order by i.creada_en, i.id), '')
    into v_inc from act.visita_incidencia i left join act.archivo a on a.tenant_id = i.tenant_id and a.id = i.foto_id
   where i.tenant_id = p_tenant and i.visita_id = p_visita;
  select f.huella into v_firma from act.firma f where f.tenant_id = p_tenant and f.id = v.firma_cliente_id;
  return sha256(convert_to('KANTEN-VISITA-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(v.tenant_id) || ledger.uuid_bytes(v.id) || ledger.uuid_bytes(v.inmueble_id) || ledger.uuid_bytes(v.servicio_id)
    || ledger.campo(v.fecha::text) || ledger.opt_uuid(v.worker_ref) || ledger.campo(act.us(v.llegada_en)) || ledger.campo(act.us(v.llegada_declarada))
    || ledger.campo(v.geocerca) || ledger.campo(act.us(v.salida_en)) || ledger.campo(act.us(v.cerrada_en))
    || ledger.campo(v.tareas::text) || ledger.campo(v.mediciones::text) || ledger.campo(v_fotos) || ledger.campo(v_inc)
    || ledger.campo(v.nota_trabajador) || ledger.campo(v.nota_cliente) || ledger.campo_bytes(v_firma));
end $$;

create function act.exigir_ejecutor(s l1.sesion, v act.visita) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if v.worker_ref = any (act.mis_worker_refs()) then return; end if;
  if s.rol = 'operario' or s.rol = 'dispatcher' then
    raise exception 'Esta visita no es tuya' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, v.sede_id);
end $$;

create function api.act_visita_llegar(p_visita uuid, p_declarada timestamptz, p_geocerca text, p_precision int, p_lat numeric default null, p_lon numeric default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v act.visita;
  a act.ajuste := act.ajuste_de(s.tenant);
begin
  perform app.exigir_modulo('visitas');
  select * into v from act.visita x where x.tenant_id = s.tenant and x.id = p_visita for update;
  if not found then raise exception 'La visita no existe' using errcode = '42501'; end if;
  perform act.exigir_ejecutor(s, v);
  if v.estado = 'en_curso' or v.llegada_en is not null then
    return jsonb_build_object('id', v.id, 'repetido', true, 'geocerca', v.geocerca);
  end if;
  if v.estado <> 'programada' then raise exception 'La visita está %', v.estado using errcode = '22023'; end if;
  if p_geocerca is null or p_geocerca not in ('dentro', 'fuera', 'desconocida') then raise exception 'Geocerca no válida' using errcode = '22023'; end if;
  update act.visita set estado = 'en_curso', llegada_en = clock_timestamp(),
         llegada_declarada = case when p_declarada between now() - interval '3 days' and now() + interval '5 minutes' then p_declarada else clock_timestamp() end,
         geocerca = p_geocerca, precision_m = p_precision,
         llegada_lat = case when a.guardar_posicion then p_lat end, llegada_lon = case when a.guardar_posicion then p_lon end,
         worker_ref = coalesce(v.worker_ref, act.mi_worker(s))
   where id = v.id;
  return jsonb_build_object('id', v.id, 'repetido', false, 'geocerca', p_geocerca);
end $$;

create function api.act_visita_tarea(p_visita uuid, p_tarea text, p_hecha boolean, p_en timestamptz default null) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v act.visita;
begin
  perform app.exigir_modulo('visitas');
  select * into v from act.visita x where x.tenant_id = s.tenant and x.id = p_visita for update;
  if not found then raise exception 'La visita no existe' using errcode = '42501'; end if;
  perform act.exigir_ejecutor(s, v);
  if v.estado <> 'en_curso' then raise exception 'La visita no está en curso' using errcode = '22023'; end if;
  if not exists (select 1 from jsonb_array_elements(v.tareas) e where e ->> 'id' = p_tarea) then raise exception 'La tarea no existe' using errcode = '22023'; end if;
  update act.visita set tareas = (
    select jsonb_agg(case when e ->> 'id' = p_tarea
                          then e || jsonb_build_object('hecha', coalesce(p_hecha, false),
                                     'hecha_en', case when coalesce(p_hecha, false) then to_jsonb(coalesce(p_en, clock_timestamp())) else 'null'::jsonb end)
                          else e end order by ord)
      from jsonb_array_elements(v.tareas) with ordinality t(e, ord)) where id = v.id;
  return true;
end $$;

create function api.act_visita_medicion(p_visita uuid, p_clave text, p_valor numeric) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v act.visita;
begin
  perform app.exigir_modulo('visitas');
  select * into v from act.visita x where x.tenant_id = s.tenant and x.id = p_visita for update;
  if not found then raise exception 'La visita no existe' using errcode = '42501'; end if;
  perform act.exigir_ejecutor(s, v);
  if v.estado <> 'en_curso' then raise exception 'La visita no está en curso' using errcode = '22023'; end if;
  if not exists (select 1 from jsonb_array_elements(v.mediciones_def) e where e ->> 'clave' = p_clave) then raise exception 'La lectura no existe en el servicio' using errcode = '22023'; end if;
  update act.visita set mediciones = case when p_valor is null then mediciones - p_clave else mediciones || jsonb_build_object(p_clave, p_valor) end where id = v.id;
  return true;
end $$;

create function api.act_visita_foto(p_id uuid, p_visita uuid, p_momento text, p_foto jsonb, p_tomada timestamptz, p_geocerca text,
    p_lat numeric default null, p_lon numeric default null, p_leyenda text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v act.visita;
  a act.ajuste := act.ajuste_de(s.tenant);
  v_arch uuid;
begin
  perform app.exigir_modulo('visitas');
  select * into v from act.visita x where x.tenant_id = s.tenant and x.id = p_visita for update;
  if not found then raise exception 'La visita no existe' using errcode = '42501'; end if;
  perform act.exigir_ejecutor(s, v);
  if exists (select 1 from act.visita_foto f where f.id = p_id) then
    if not exists (select 1 from act.visita_foto f where f.id = p_id and f.tenant_id = s.tenant) then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    return jsonb_build_object('id', p_id, 'repetido', true);
  end if;
  if v.estado <> 'en_curso' then raise exception 'La visita no está en curso' using errcode = '22023'; end if;
  if p_momento not in ('antes', 'despues', 'incidencia') then raise exception 'Momento de la foto no válido' using errcode = '22023'; end if;
  if p_geocerca is not null and p_geocerca not in ('dentro', 'fuera', 'desconocida') then raise exception 'Geocerca no válida' using errcode = '22023'; end if;
  v_arch := act.archivo_guardar(s.tenant, s.actor, 'visita', p_foto);
  if v_arch is null then raise exception 'Falta la foto' using errcode = '22023'; end if;
  insert into act.visita_foto (id, tenant_id, visita_id, archivo_id, momento, tomada_en, geocerca, latitud, longitud, leyenda)
  values (p_id, s.tenant, v.id, v_arch, p_momento,
          case when p_tomada between now() - interval '3 days' and now() + interval '5 minutes' then p_tomada else clock_timestamp() end,
          p_geocerca, case when a.guardar_posicion then p_lat end, case when a.guardar_posicion then p_lon end,
          nullif(left(btrim(coalesce(p_leyenda, '')), 120), ''));
  return jsonb_build_object('id', p_id, 'repetido', false);
end $$;

create function api.act_visita_descartar_foto(p_foto uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f act.visita_foto;
  v act.visita;
begin
  perform app.exigir_modulo('visitas');
  select * into f from act.visita_foto x where x.tenant_id = s.tenant and x.id = p_foto;
  if not found then raise exception 'La foto no existe' using errcode = '42501'; end if;
  select * into v from act.visita x where x.tenant_id = s.tenant and x.id = f.visita_id for update;
  perform act.exigir_ejecutor(s, v);
  update act.visita_foto set descartada = true where id = f.id;
  return true;
end $$;

create function api.act_visita_incidencia(p_id uuid, p_visita uuid, p_descripcion text, p_urgente boolean, p_foto jsonb default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v act.visita;
  v_arch uuid;
begin
  perform app.exigir_modulo('visitas');
  select * into v from act.visita x where x.tenant_id = s.tenant and x.id = p_visita for update;
  if not found then raise exception 'La visita no existe' using errcode = '42501'; end if;
  perform act.exigir_ejecutor(s, v);
  if exists (select 1 from act.visita_incidencia f where f.id = p_id) then
    if not exists (select 1 from act.visita_incidencia f where f.id = p_id and f.tenant_id = s.tenant) then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    return jsonb_build_object('id', p_id, 'repetido', true);
  end if;
  if v.estado <> 'en_curso' then raise exception 'La visita no está en curso' using errcode = '22023'; end if;
  if p_descripcion is null or length(btrim(p_descripcion)) = 0 then raise exception 'Describe la incidencia' using errcode = '22023'; end if;
  v_arch := act.archivo_guardar(s.tenant, s.actor, 'visita', p_foto);
  insert into act.visita_incidencia (id, tenant_id, visita_id, descripcion, urgente, foto_id)
  values (p_id, s.tenant, v.id, left(btrim(p_descripcion), 1000), coalesce(p_urgente, false), v_arch);
  return jsonb_build_object('id', p_id, 'repetido', false);
end $$;

create function act.construir_contenido(p_tenant uuid, p_visita uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v act.visita;
  i act.inmueble;
  c act.cliente_final;
  sv act.servicio;
  a act.ajuste := act.ajuste_de(p_tenant);
  t core.tenant;
  sd core.sede;
begin
  select * into v from act.visita x where x.tenant_id = p_tenant and x.id = p_visita;
  select * into i from act.inmueble x where x.tenant_id = p_tenant and x.id = v.inmueble_id;
  select * into c from act.cliente_final x where x.tenant_id = p_tenant and x.id = i.cliente_id;
  select * into sv from act.servicio x where x.tenant_id = p_tenant and x.id = v.servicio_id;
  select * into t from core.tenant x where x.id = p_tenant;
  select * into sd from core.sede x where x.tenant_id = p_tenant and x.id = v.sede_id;
  return jsonb_build_object(
    'empresa', jsonb_build_object('nombre', coalesce(a.marca_nombre, t.nombre), 'color', a.marca_color, 'telefono', a.marca_telefono,
                                  'web', a.marca_web, 'logo', a.marca_logo_id),
    'cliente', c.nombre,
    'inmueble', jsonb_build_object('nombre', i.nombre, 'direccion', i.direccion),
    'servicio', sv.nombre,
    'zona_horaria', coalesce(sd.zona_horaria, 'Europe/Madrid'),
    'fecha', v.fecha, 'llegada', v.llegada_en, 'salida', v.salida_en, 'geocerca', v.geocerca,
    'duracion_min', case when v.llegada_en is not null and v.salida_en is not null then round(extract(epoch from v.salida_en - v.llegada_en) / 60)::int end,
    'tecnico', v.tecnico,
    'tareas', (select coalesce(jsonb_agg(jsonb_build_object('texto', e ->> 'texto', 'hecha', coalesce((e ->> 'hecha')::boolean, false)) order by ord), '[]')
                 from jsonb_array_elements(v.tareas) with ordinality q(e, ord)),
    'mediciones', (select coalesce(jsonb_agg(jsonb_build_object('etiqueta', d ->> 'etiqueta', 'unidad', d ->> 'unidad', 'valor', v.mediciones -> (d ->> 'clave'),
                       'min', d -> 'min', 'max', d -> 'max') order by ord), '[]')
                 from jsonb_array_elements(v.mediciones_def) with ordinality q(d, ord) where v.mediciones ? (d ->> 'clave')),
    'fotos', (select coalesce(jsonb_agg(jsonb_build_object('archivo', f.archivo_id, 'momento', f.momento, 'hora', f.tomada_en, 'geocerca', f.geocerca,
                       'latitud', f.latitud, 'longitud', f.longitud, 'leyenda', f.leyenda) order by f.tomada_en, f.id), '[]')
                from act.visita_foto f where f.tenant_id = p_tenant and f.visita_id = p_visita and not f.descartada),
    'incidencias', (select coalesce(jsonb_agg(jsonb_build_object('descripcion', x.descripcion, 'urgente', x.urgente, 'foto', x.foto_id) order by x.creada_en, x.id), '[]')
                from act.visita_incidencia x where x.tenant_id = p_tenant and x.visita_id = p_visita),
    'nota_tecnico', v.nota_trabajador, 'nota_cliente', v.nota_cliente,
    'firma_cliente', (select jsonb_build_object('archivo', f.id, 'nombre', f.nombre_firmante) from act.firma f where f.tenant_id = p_tenant and f.id = v.firma_cliente_id));
end $$;

create function api.act_visita_cerrar(p_visita uuid, p_nota text, p_nota_cliente text, p_firma jsonb, p_firmante text, p_salida timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v act.visita;
  a act.ajuste := act.ajuste_de(s.tenant);
  v_firma uuid;
  v_antes int;
  v_despues int;
  v_inf uuid := gen_random_uuid();
  v_hash bytea;
  v_cont jsonb;
  v_seq bigint;
  v_token text;
  v_falta text;
begin
  perform app.exigir_modulo('visitas');
  select * into v from act.visita x where x.tenant_id = s.tenant and x.id = p_visita for update;
  if not found then raise exception 'La visita no existe' using errcode = '42501'; end if;
  perform act.exigir_ejecutor(s, v);
  if v.estado = 'cerrada' then
    select e.token into v_token from act.enlace_informe e join act.informe i on i.tenant_id = e.tenant_id and i.id = e.informe_id
     where i.visita_id = v.id and e.revocado_en is null order by e.creado_en desc limit 1;
    return jsonb_build_object('id', v.id, 'repetido', true, 'token', v_token);
  end if;
  if v.estado <> 'en_curso' then raise exception 'La visita no está en curso' using errcode = '22023'; end if;
  select count(*) filter (where momento = 'antes'), count(*) filter (where momento = 'despues') into v_antes, v_despues
    from act.visita_foto f where f.tenant_id = s.tenant and f.visita_id = v.id and not f.descartada;
  if a.exigir_fotos_visita and (v_antes < v.fotos_antes_min or v_despues < v.fotos_despues_min) then
    raise exception 'Faltan fotos: se piden % de antes y % de después', v.fotos_antes_min, v.fotos_despues_min
      using errcode = '22023', detail = 'fotos_obligatorias';
  end if;
  select string_agg(d ->> 'etiqueta', ', ') into v_falta from jsonb_array_elements(v.mediciones_def) d
   where coalesce((d ->> 'obligatoria')::boolean, false) and not (v.mediciones ? (d ->> 'clave'));
  if v_falta is not null then raise exception 'Faltan lecturas obligatorias: %', v_falta using errcode = '22023', detail = 'lecturas_obligatorias'; end if;
  v_firma := act.firma_guardar(s.tenant, s.actor, 'cliente', case when p_firma is null then null else p_firma || jsonb_build_object('nombre', p_firmante) end);
  if v.firma_cliente_obligatoria and v_firma is null then
    raise exception 'Este servicio exige la firma del cliente' using errcode = '22023', detail = 'firma_obligatoria';
  end if;
  update act.visita set estado = 'cerrada', salida_en = clock_timestamp(), cerrada_en = clock_timestamp(),
         nota_trabajador = nullif(left(btrim(coalesce(p_nota, '')), 2000), ''), nota_cliente = nullif(left(btrim(coalesce(p_nota_cliente, '')), 1000), ''),
         firma_cliente_id = v_firma,
         tecnico = case when a.mostrar_tecnico then act.primer_nombre(s.tenant, v.worker_ref) end
   where id = v.id;
  v_hash := act.hash_informe(s.tenant, v.id);
  v_cont := act.construir_contenido(s.tenant, v.id);
  v_seq := ledger.registrar_auditoria(s.tenant, s.actor, 'visita.cerrar', 'act.visita:' || v.id, null,
    jsonb_build_object('informe', v_inf, 'hash', encode(v_hash, 'hex'),
                       'contenido', encode(sha256(convert_to(v_cont::text, 'UTF8')), 'hex'))::text);
  insert into act.informe (id, tenant_id, visita_id, hash, auditoria_seq, contenido) values (v_inf, s.tenant, v.id, v_hash, v_seq, v_cont);
  v_token := act.token_nuevo();
  insert into act.enlace_informe (token, tenant_id, informe_id) values (v_token, s.tenant, v_inf);
  return jsonb_build_object('id', v.id, 'repetido', false, 'token', v_token, 'hash', encode(v_hash, 'hex'), 'informe', v_inf);
end $$;

create function act.verificar_informe_interno(p_informe uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  i act.informe;
  v_h bytea;
  v_ancla text;
  v_motivos text[] := '{}';
begin
  select * into i from act.informe x where x.id = p_informe;
  if not found then return jsonb_build_object('integro', false, 'motivos', jsonb_build_array('informe_inexistente')); end if;
  v_h := act.hash_informe(i.tenant_id, i.visita_id);
  if v_h is distinct from i.hash then v_motivos := array_append(v_motivos, 'filas_distintas_de_la_huella'); end if;
  select aa.despues into v_ancla from ledger.auditoria_admin aa where aa.tenant_id = i.tenant_id and aa.seq = i.auditoria_seq;
  if v_ancla is null then v_motivos := array_append(v_motivos, 'sin_ancla_en_el_libro');
  else
    if (v_ancla::jsonb ->> 'hash') is distinct from encode(i.hash, 'hex') then v_motivos := array_append(v_motivos, 'huella_distinta_del_libro'); end if;
    if (v_ancla::jsonb ->> 'contenido') is distinct from encode(sha256(convert_to(i.contenido::text, 'UTF8')), 'hex') then v_motivos := array_append(v_motivos, 'contenido_alterado'); end if;
  end if;
  return jsonb_build_object('integro', cardinality(v_motivos) = 0, 'hash', encode(i.hash, 'hex'), 'ancla_seq', i.auditoria_seq,
                            'ancla_fecha', (select aa.registrado_en from ledger.auditoria_admin aa where aa.tenant_id = i.tenant_id and aa.seq = i.auditoria_seq),
                            'motivos', to_jsonb(v_motivos));
end $$;

create function api.act_verificar_informe(p_visita uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_inf uuid;
begin
  select i.id into v_inf from act.informe i join act.visita v on v.tenant_id = i.tenant_id and v.id = i.visita_id
   where i.tenant_id = s.tenant and i.visita_id = p_visita and act.ve_sede(v.tenant_id, v.sede_id);
  if v_inf is null then raise exception 'La visita no tiene informe' using errcode = '42501'; end if;
  return act.verificar_informe_interno(v_inf);
end $$;

create function api.act_enlace_informe(p_visita uuid, p_regenerar boolean default false) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_inf uuid;
  v_token text;
begin
  perform app.exigir_modulo('visitas');
  perform act.exigir_gestor_visitas(s);
  select i.id into v_inf from act.informe i join act.visita v on v.tenant_id = i.tenant_id and v.id = i.visita_id
   where i.tenant_id = s.tenant and i.visita_id = p_visita and act.ve_sede(v.tenant_id, v.sede_id);
  if v_inf is null then raise exception 'La visita no tiene informe' using errcode = '42501'; end if;
  select e.token into v_token from act.enlace_informe e where e.informe_id = v_inf and e.revocado_en is null order by e.creado_en desc limit 1;
  if v_token is null or coalesce(p_regenerar, false) then
    update act.enlace_informe set revocado_en = now() where informe_id = v_inf and revocado_en is null;
    v_token := act.token_nuevo();
    insert into act.enlace_informe (token, tenant_id, informe_id) values (v_token, s.tenant, v_inf);
    perform ledger.registrar_auditoria(s.tenant, s.actor, 'visita.enlace', 'act.visita:' || p_visita, null, '{}');
  end if;
  return v_token;
end $$;

create function api.act_mis_visitas(p_desde date, p_hasta date) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p act.programacion;
begin
  perform app.exigir_modulo('visitas');
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 62 then raise exception 'Periodo no válido (máximo 62 días)' using errcode = '22023'; end if;
  for p in select * from act.programacion x where x.tenant_id = s.tenant and x.activa and x.worker_ref = any (act.mis_worker_refs()) loop
    perform act.generar_programacion(p, least(p_hasta, current_date + 60));
  end loop;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', v.id, 'fecha', v.fecha, 'hora', v.hora, 'estado', v.estado, 'worker_ref', v.worker_ref,
      'inmueble', jsonb_build_object('id', i.id, 'nombre', i.nombre, 'direccion', i.direccion, 'latitud', i.latitud, 'longitud', i.longitud,
                                     'radio_m', i.radio_m, 'notas', i.notas),
      'cliente', c.nombre, 'servicio', sv.nombre, 'tareas', v.tareas, 'mediciones_def', v.mediciones_def, 'mediciones', v.mediciones,
      'fotos_antes_min', v.fotos_antes_min, 'fotos_despues_min', v.fotos_despues_min, 'firma_cliente_obligatoria', v.firma_cliente_obligatoria,
      'llegada', v.llegada_en, 'geocerca', v.geocerca, 'cerrada_en', v.cerrada_en,
      'fotos', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'momento', f.momento, 'hora', f.tomada_en, 'descartada', f.descartada) order by f.tomada_en), '[]')
                  from act.visita_foto f where f.tenant_id = v.tenant_id and f.visita_id = v.id),
      'incidencias', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'descripcion', x.descripcion, 'urgente', x.urgente) order by x.creada_en), '[]')
                  from act.visita_incidencia x where x.tenant_id = v.tenant_id and x.visita_id = v.id),
      'token', (select e.token from act.enlace_informe e join act.informe n on n.tenant_id = e.tenant_id and n.id = e.informe_id
                 where n.visita_id = v.id and e.revocado_en is null order by e.creado_en desc limit 1)
    ) order by v.fecha, v.hora nulls last)
    from act.visita v join act.inmueble i on i.tenant_id = v.tenant_id and i.id = v.inmueble_id
    join act.cliente_final c on c.tenant_id = i.tenant_id and c.id = i.cliente_id
    join act.servicio sv on sv.tenant_id = v.tenant_id and sv.id = v.servicio_id
   where v.tenant_id = s.tenant and v.worker_ref = any (act.mis_worker_refs()) and v.fecha between p_desde and p_hasta and v.estado <> 'cancelada'), '[]'::jsonb);
end $$;

create view api.act_clientes with (security_invoker = true) as
  select id, nombre, contacto, telefono, correo, notas, activo, portal_token from act.cliente_final;
create view api.act_inmuebles with (security_invoker = true) as
  select id, cliente_id, sede_id, nombre, direccion, latitud, longitud, radio_m, notas, activo from act.inmueble;
create view api.act_servicios with (security_invoker = true) as
  select id, nombre, tareas, mediciones, fotos_antes_min, fotos_despues_min, firma_cliente_obligatoria, activo from act.servicio;
create view api.act_programaciones with (security_invoker = true) as
  select id, inmueble_id, servicio_id, sede_id, worker_ref, act.nombre_ref(tenant_id, worker_ref) as nombre, recurrencia, cada_semanas,
         dias_semana, dia_mes, hora, desde, hasta, activa from act.programacion;
create view api.act_visitas with (security_invoker = true) as
  select v.id, v.programacion_id, v.inmueble_id, i.nombre as inmueble, i.cliente_id, c.nombre as cliente, v.servicio_id, sv.nombre as servicio,
         v.sede_id, v.worker_ref, act.nombre_ref(v.tenant_id, v.worker_ref) as nombre, v.fecha, v.hora, v.estado, v.llegada_en, v.geocerca,
         v.salida_en, v.cerrada_en,
         (select count(*) from act.visita_foto f where f.tenant_id = v.tenant_id and f.visita_id = v.id and not f.descartada) as fotos,
         (select count(*) from act.visita_incidencia x where x.tenant_id = v.tenant_id and x.visita_id = v.id) as incidencias,
         (select count(*) from jsonb_array_elements(v.tareas) e where (e ->> 'hecha')::boolean) as tareas_hechas,
         jsonb_array_length(v.tareas) as tareas_total,
         (select e.token from act.enlace_informe e join act.informe n on n.tenant_id = e.tenant_id and n.id = e.informe_id
           where n.visita_id = v.id and e.revocado_en is null order by e.creado_en desc limit 1) as token
    from act.visita v join act.inmueble i on i.tenant_id = v.tenant_id and i.id = v.inmueble_id
    join act.cliente_final c on c.tenant_id = i.tenant_id and c.id = i.cliente_id
    join act.servicio sv on sv.tenant_id = v.tenant_id and sv.id = v.servicio_id;

-- ---------------------------------------------------------------------------------------------
-- 8. Superficie pública: solo informes por enlace no adivinable (esquema pub_visitas)
-- ---------------------------------------------------------------------------------------------

create function pub_visitas.informe(p_token text) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  e act.enlace_informe;
  i act.informe;
begin
  if p_token is null or length(p_token) < 24 or length(p_token) > 64 then return null; end if;
  select * into e from act.enlace_informe x where x.token = p_token and x.revocado_en is null;
  if not found then return null; end if;
  select * into i from act.informe x where x.id = e.informe_id;
  return i.contenido || jsonb_build_object('verificacion', act.verificar_informe_interno(i.id), 'generado_en', i.generado_en);
end $$;

create function pub_visitas.archivo(p_token text, p_id uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  e act.enlace_informe;
  i act.informe;
  r record;
begin
  if p_token is null or length(p_token) < 24 or length(p_token) > 64 or p_id is null then return null; end if;
  select * into e from act.enlace_informe x where x.token = p_token and x.revocado_en is null;
  if not found then return null; end if;
  select * into i from act.informe x where x.id = e.informe_id;
  -- exists y no IN: un NULL en la lista (informe sin logo) haría que NOT IN no fuera verdadero y se serviría cualquier archivo.
  if not exists (select 1 from (select jsonb_path_query(i.contenido, 'strict $.fotos[*].archivo') #>> '{}' as x
                         union all select jsonb_path_query(i.contenido, 'strict $.incidencias[*].foto') #>> '{}'
                         union all select i.contenido #>> '{firma_cliente,archivo}'
                         union all select i.contenido #>> '{empresa,logo}') q where q.x = p_id::text) then
    return null;
  end if;
  select * into r from (
    select mime, datos from act.archivo where tenant_id = i.tenant_id and id = p_id
    union all select 'image/png', png from act.firma where tenant_id = i.tenant_id and id = p_id) q limit 1;
  if not found then return null; end if;
  return 'data:' || r.mime || ';base64,' || encode(r.datos, 'base64');
end $$;

create function pub_visitas.portal(p_token text) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c act.cliente_final;
  a act.ajuste;
  t core.tenant;
begin
  if p_token is null or length(p_token) < 24 or length(p_token) > 64 then return null; end if;
  select * into c from act.cliente_final x where x.portal_token = p_token and x.activo;
  if not found then return null; end if;
  a := act.ajuste_de(c.tenant_id);
  select * into t from core.tenant x where x.id = c.tenant_id;
  return jsonb_build_object(
    'empresa', jsonb_build_object('nombre', coalesce(a.marca_nombre, t.nombre), 'color', a.marca_color, 'telefono', a.marca_telefono, 'web', a.marca_web, 'logo', a.marca_logo_id),
    'cliente', c.nombre,
    'inmuebles', (select coalesce(jsonb_agg(jsonb_build_object('nombre', i.nombre, 'direccion', i.direccion) order by i.nombre), '[]')
                    from act.inmueble i where i.tenant_id = c.tenant_id and i.cliente_id = c.id and i.activo),
    'visitas', (select coalesce(jsonb_agg(q.fila order by q.fecha desc, q.hora desc nulls last), '[]') from (
        select v.fecha, v.hora, jsonb_build_object('fecha', v.fecha, 'inmueble', i.nombre, 'servicio', sv.nombre, 'estado', v.estado,
               'tareas_hechas', (select count(*) from jsonb_array_elements(v.tareas) e where (e ->> 'hecha')::boolean), 'tareas_total', jsonb_array_length(v.tareas),
               'incidencias', (select count(*) from act.visita_incidencia x where x.tenant_id = v.tenant_id and x.visita_id = v.id),
               'token', (select e.token from act.enlace_informe e join act.informe n on n.tenant_id = e.tenant_id and n.id = e.informe_id
                          where n.visita_id = v.id and e.revocado_en is null order by e.creado_en desc limit 1)) as fila
          from act.visita v join act.inmueble i on i.tenant_id = v.tenant_id and i.id = v.inmueble_id
          join act.servicio sv on sv.tenant_id = v.tenant_id and sv.id = v.servicio_id
         where v.tenant_id = c.tenant_id and i.cliente_id = c.id and v.estado in ('cerrada', 'programada') and v.fecha >= current_date - 365
         order by v.fecha desc limit 200) q));
end $$;

create function pub_visitas.archivo_portal(p_token text, p_id uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c act.cliente_final;
  r record;
begin
  if p_token is null or length(p_token) < 24 or p_id is null then return null; end if;
  select * into c from act.cliente_final x where x.portal_token = p_token and x.activo;
  if not found or (act.ajuste_de(c.tenant_id)).marca_logo_id is distinct from p_id then return null; end if;
  select mime, datos into r from act.archivo where tenant_id = c.tenant_id and id = p_id;
  return case when r.datos is null then null else 'data:' || r.mime || ';base64,' || encode(r.datos, 'base64') end;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 9. Permisos
-- ---------------------------------------------------------------------------------------------

grant select on api.act_categorias, api.act_ubicaciones, api.act_ajuste, api.act_activos, api.act_prestamos, api.act_incidencias,
                api.act_movimientos, api.act_seguimiento_notas, api.act_clientes, api.act_inmuebles, api.act_servicios,
                api.act_programaciones, api.act_visitas to authenticated;

-- Solo las funciones de este archivo: las de otras migraciones conservan sus permisos.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where (n.nspname = 'api' and p.proname like 'act\_%') or n.nspname in ('pub_visitas', 'act') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', r.f);
  end loop;
end $$;

grant execute on function act.ve_sede(uuid, uuid), act.es_gestor(), act.mis_worker_refs(), act.nombre_ref(uuid, uuid) to authenticated;

grant execute on function
  api.act_guardar_ajuste(boolean, boolean, boolean, boolean, text, text, text, text, jsonb),
  api.act_crear_categoria(text), api.act_crear_ubicacion(uuid, text, uuid),
  api.act_crear_activo(uuid, uuid, text, uuid, uuid, text, text, text, numeric, text, text, numeric, text, text, text, jsonb, jsonb, timestamptz),
  api.act_entrada(uuid, uuid, numeric, text, uuid, text, text, text, jsonb, jsonb),
  api.act_salida(uuid, uuid, numeric, uuid, text, text, text, date, text, text, jsonb, jsonb),
  api.act_devolucion(uuid, uuid, text, text, jsonb, jsonb),
  api.act_incidencia(uuid, uuid, text, boolean, text, timestamptz, text, text, jsonb, jsonb),
  api.act_acusar_incidencia(uuid, jsonb), api.act_resolver_incidencia(uuid, text, text, numeric),
  api.act_cambiar_estado(uuid, uuid, text, text), api.act_trasladar(uuid, uuid, uuid, text),
  api.act_nota_seguimiento(uuid, date, boolean, text, boolean, text), api.act_importar(uuid, jsonb, boolean),
  api.act_archivo(uuid), api.act_resumen_activos(uuid), api.act_seguimiento_mensual(uuid, date), api.act_verificar_activo(uuid),
  api.act_guardar_cliente(uuid, text, text, text, text, text, boolean), api.act_enlace_portal(uuid, boolean),
  api.act_guardar_inmueble(uuid, uuid, uuid, text, text, numeric, numeric, int, text, boolean),
  api.act_guardar_servicio(uuid, text, jsonb, jsonb, int, int, boolean, boolean),
  api.act_programar(uuid, uuid, uuid, uuid, text, int, int[], int, time, date, date, boolean),
  api.act_generar_visitas(date), api.act_visita_puntual(uuid, uuid, uuid, uuid, date, time),
  api.act_asignar_visita(uuid, uuid), api.act_cancelar_visita(uuid),
  api.act_visita_llegar(uuid, timestamptz, text, int, numeric, numeric), api.act_visita_tarea(uuid, text, boolean, timestamptz),
  api.act_visita_medicion(uuid, text, numeric), api.act_visita_foto(uuid, uuid, text, jsonb, timestamptz, text, numeric, numeric, text),
  api.act_visita_descartar_foto(uuid), api.act_visita_incidencia(uuid, uuid, text, boolean, jsonb),
  api.act_visita_cerrar(uuid, text, text, jsonb, text, timestamptz), api.act_verificar_informe(uuid),
  api.act_enlace_informe(uuid, boolean), api.act_mis_visitas(date, date)
  to authenticated;
grant execute on function pub_visitas.informe(text), pub_visitas.archivo(text, uuid), pub_visitas.portal(text),
  pub_visitas.archivo_portal(text, uuid) to anon, authenticated;
