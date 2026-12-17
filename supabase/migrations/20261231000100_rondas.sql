-- Módulo «rondas»: rondas de vigilancia y de inspección con puntos de control.
-- Decisiones D-RON-1 a D-RON-30 de docs/REGISTRO_DE_DECISIONES.md. Especificación: bloque 10 de
-- docs/descubrimiento/R_alcance_funcional_para_superar_a_skello.md y el paquete docs/paquetes_lineas/L2_rondas_puntos_control
-- (alertas A1 a A11, tiempos mínimo y máximo, ventanas, evidencia con garantía por punto).
--
-- Reglas que esta migración impone:
--  1. Esquema propio ron. Todo lleva tenant_id (salvo el contador de la superficie pública), RLS y política de lectura. Nadie
--     de la API escribe en las tablas: toda escritura pasa por funciones SECURITY DEFINER del esquema api (prefijo ron_) que
--     confirman cliente, rol, sede y módulo (app.exigir_modulo), como 20261216000100 y 20261224000100.
--  2. Cada lectura de un punto queda en el libro inalterable (ledger.ingerir, origen servidor, tipo ronda.punto) con su método
--     (nfc_sdm, qr_dinamico, qr_fijo o manual_foto) y su grado de garantía, y en ron.lectura con una huella propia. La posición
--     se usa para decidir dentro o fuera y se descarta: no se guarda ninguna coordenada de quien hace la ronda.
--  3. La lectura de la placa NFC se verifica con la verificación SDM de la migración 20261201000100 (dispositivos.verificar_sdm),
--     que solo puede ejecutar el servicio de confianza (rol kanten_borde con la clave de envoltura en la sesión). Por eso la
--     lectura NFC entra por ron.borde_leer_punto, llamada desde la función de borde ronda-lectura, y no por PostgREST.
--  4. Una ronda programada es una instancia con una copia (definicion) de la ruta tal como era al generarla: cambiar la ruta
--     no altera lo ya programado ni lo ya ejecutado. Una ronda cerrada no cambia; solo una cerrada por vencimiento se reabre
--     si llega una lectura hecha sin red dentro de plazo (D-RON-12).
--  5. Informes: copia del contenido con huella y ancla en la cadena de auditoría del libro; se verifican contra las filas vivas.
--     El enlace público de solo lectura es de 144 bits, revocable y con limitación de frecuencia; el único punto de entrada
--     anónimo es el esquema pub_rondas.
--  6. Escritura idempotente: las entidades las crea el cliente con su propio UUID, de modo que la cola sin red puede reintentar.

insert into core.modulo_catalogo (modulo, nombre, descripcion, clase) values
  ('rondas', 'Rondas de vigilancia e inspección',
   'Puntos de control con placa NFC, QR o foto con geocerca, rutas con orden y tiempos, ejecución sin red, seguimiento en vivo, incidencias e informes verificables. Precio provisional pendiente de decisión.',
   'funcional');

create schema ron;
revoke all on schema ron from public, anon;
grant usage on schema ron to authenticated, kanten_borde;
create schema pub_rondas;
revoke all on schema pub_rondas from public;
grant usage on schema pub_rondas to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------------------------------

create table ron.ajuste (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  geocerca_modo text not null default 'avisar' check (geocerca_modo in ('off', 'avisar', 'exigir')),
  precision_max_m int not null default 100 check (precision_max_m between 10 and 1000),
  exigir_dispositivo text not null default 'off' check (exigir_dispositivo in ('off', 'avisar', 'exigir')),
  grado_minimo smallint not null default 0 check (grado_minimo between 0 and 5),
  rechazar_fuera_de_orden boolean not null default false,
  permitir_alternativa_manual boolean not null default true,
  tolerancia_inicio_min int not null default 10 check (tolerancia_inicio_min between 0 and 240),
  tolerancia_fin_min int not null default 15 check (tolerancia_fin_min between 0 and 240),
  ventana_sin_red_h int not null default 12 check (ventana_sin_red_h between 1 and 72),
  qr_dinamico_ventana_s int not null default 120 check (qr_dinamico_ventana_s between 30 and 900),
  -- Correos que reciben los avisos, separados por comas. Campo abierto: no se envía nada, queda en avisos.cola.
  destinatarios text check (destinatarios is null or length(destinatarios) <= 500),
  marca_nombre text check (marca_nombre is null or length(marca_nombre) <= 80),
  marca_color text not null default '#0B7A6F' check (marca_color ~ '^#[0-9A-Fa-f]{6}$'),
  nombres_en_enlace boolean not null default false,
  fotos_en_enlace boolean not null default true,
  actualizado_por uuid,
  actualizado_en timestamptz not null default now()
);

create table ron.secuencia (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  ultimo bigint not null default 0
);

-- Fotos y firmas de las lecturas y de las incidencias: solo inserción, con su SHA-256.
create table ron.archivo (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  tipo text not null check (tipo in ('foto', 'firma')),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  bytes int not null check (bytes between 1 and 700000),
  huella bytea not null check (octet_length(huella) = 32),
  datos bytea not null,
  creado_por uuid,
  creado_en timestamptz not null default clock_timestamp(),
  unique (tenant_id, id)
);

create table ron.punto (
  id uuid primary key,
  tenant_id uuid not null,
  sede_id uuid not null,
  zona_id uuid,
  codigo text not null check (codigo ~ '^PC-[0-9]{4,9}$'),
  nombre text not null check (length(btrim(nombre)) between 1 and 120),
  metodo text not null check (metodo in ('nfc_sdm', 'qr_dinamico', 'qr_fijo', 'manual_foto')),
  orden int not null default 0 check (orden between 0 and 100000),
  latitud numeric(9, 6),
  longitud numeric(9, 6),
  radio_m int check (radio_m is null or radio_m between 10 and 2000),
  instrucciones text check (instrucciones is null or length(instrucciones) <= 1000),
  tareas jsonb not null default '[]' check (jsonb_typeof(tareas) = 'array'),
  foto_requerida boolean not null default false,
  firma_requerida boolean not null default false,
  nota_requerida boolean not null default false,
  grado_minimo smallint check (grado_minimo is null or grado_minimo between 0 and 5),
  critico boolean not null default false,
  placa_id uuid,
  qr_secreto bytea not null default extensions.gen_random_bytes(16),
  qr_version int not null default 1 check (qr_version >= 1),
  activo boolean not null default true,
  creado_por uuid,
  creado_en timestamptz not null default now(),
  check ((latitud is null) = (longitud is null)),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, zona_id) references core.zona (tenant_id, id) on delete restrict,
  foreign key (tenant_id, placa_id) references dispositivos.placa (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, codigo)
);
create index on ron.punto (tenant_id, sede_id);
create unique index punto_placa_unica on ron.punto (tenant_id, placa_id) where placa_id is not null;

create table ron.ruta (
  id uuid primary key,
  tenant_id uuid not null,
  sede_id uuid not null,
  nombre text not null check (length(btrim(nombre)) between 1 and 120),
  descripcion text check (descripcion is null or length(descripcion) <= 1000),
  orden_estricto boolean not null default true,
  duracion_min int not null default 60 check (duracion_min between 5 and 1440),
  version int not null default 1 check (version >= 1),
  activa boolean not null default true,
  creado_por uuid,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (tenant_id, sede_id, nombre)
);

create table ron.ruta_punto (
  tenant_id uuid not null,
  ruta_id uuid not null,
  punto_id uuid not null,
  orden int not null check (orden >= 1),
  obligatorio boolean not null default true,
  min_s int check (min_s is null or min_s between 0 and 86400),
  max_s int check (max_s is null or max_s between 1 and 86400),
  check (min_s is null or max_s is null or min_s <= max_s),
  primary key (ruta_id, punto_id),
  unique (ruta_id, orden),
  foreign key (tenant_id, ruta_id) references ron.ruta (tenant_id, id) on delete cascade,
  foreign key (tenant_id, punto_id) references ron.punto (tenant_id, id) on delete restrict
);

create table ron.programacion (
  id uuid primary key,
  tenant_id uuid not null,
  ruta_id uuid not null,
  sede_id uuid not null,
  nombre text not null check (length(btrim(nombre)) between 1 and 120),
  modo text not null check (modo in ('cada_n_min', 'horas_fijas')),
  cada_min int check (cada_min is null or cada_min between 5 and 1440),
  hora_inicio time,
  hora_fin time,
  horas time[] not null default '{}',
  dias int[] not null default '{1,2,3,4,5,6,7}' check (cardinality(dias) between 1 and 7 and dias <@ array[1, 2, 3, 4, 5, 6, 7]),
  duracion_min int not null default 60 check (duracion_min between 5 and 1440),
  tolerancia_inicio_min int check (tolerancia_inicio_min is null or tolerancia_inicio_min between 0 and 240),
  tolerancia_fin_min int check (tolerancia_fin_min is null or tolerancia_fin_min between 0 and 240),
  asignacion text not null check (asignacion in ('persona', 'puesto', 'turno', 'abierta')),
  worker_ref uuid,
  puesto_id uuid,
  desde date not null default current_date,
  hasta date,
  activa boolean not null default true,
  creado_por uuid,
  creado_en timestamptz not null default now(),
  check (hasta is null or hasta >= desde),
  check (modo <> 'cada_n_min' or (cada_min is not null and hora_inicio is not null and hora_fin is not null)),
  check (modo <> 'horas_fijas' or cardinality(horas) between 1 and 48),
  check (asignacion <> 'persona' or worker_ref is not null),
  check (asignacion <> 'puesto' or puesto_id is not null),
  foreign key (tenant_id, ruta_id) references ron.ruta (tenant_id, id) on delete restrict,
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, puesto_id) references plan.puesto (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on ron.programacion (tenant_id, sede_id);

create table ron.ronda (
  id uuid primary key,
  tenant_id uuid not null,
  sede_id uuid not null,
  ruta_id uuid not null,
  programacion_id uuid,
  nombre text not null,
  definicion jsonb not null,
  inicio_previsto timestamptz not null,
  fin_previsto timestamptz not null,
  tolerancia_inicio_min int not null check (tolerancia_inicio_min between 0 and 240),
  tolerancia_fin_min int not null check (tolerancia_fin_min between 0 and 240),
  prorroga_min int not null default 0 check (prorroga_min between 0 and 720),
  worker_ref uuid,
  sin_asignar boolean not null default false,
  estado text not null default 'programada'
    check (estado in ('programada', 'en_curso', 'completada', 'incompleta', 'omitida', 'cancelada')),
  iniciada_en timestamptz,
  iniciada_declarada timestamptz,
  cerrada_en timestamptz,
  cierre_causa text check (cierre_causa is null or cierre_causa in ('automatico', 'manual', 'vencimiento')),
  motivo_cancelacion text check (motivo_cancelacion is null or length(motivo_cancelacion) <= 300),
  marcas text[] not null default '{}',
  creada_por uuid,
  creada_en timestamptz not null default now(),
  check (fin_previsto > inicio_previsto),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, ruta_id) references ron.ruta (tenant_id, id) on delete restrict,
  foreign key (tenant_id, programacion_id) references ron.programacion (tenant_id, id) on delete restrict,
  unique (tenant_id, id),
  unique (programacion_id, inicio_previsto)
);
create index on ron.ronda (tenant_id, inicio_previsto);
create index on ron.ronda (tenant_id, worker_ref, inicio_previsto);
create index on ron.ronda (tenant_id, estado) where estado in ('programada', 'en_curso');

-- Una fila por lectura recibida, válida o rechazada. Solo inserción. Sin coordenadas: la posición decide y se descarta.
create table ron.lectura (
  id uuid primary key,
  tenant_id uuid not null,
  ronda_id uuid not null,
  punto_id uuid,
  worker_ref uuid not null,
  valida boolean not null,
  motivo text,
  metodo text not null check (metodo in ('nfc_sdm', 'qr_dinamico', 'qr_fijo', 'manual_foto')),
  grado smallint not null default 0 check (grado between 0 and 5),
  leida_en timestamptz not null,
  recibida_en timestamptz not null default clock_timestamp(),
  geocerca text not null default 'no_evaluada' check (geocerca in ('dentro', 'fuera', 'desconocida', 'no_evaluada')),
  distancia_m int,
  dispositivo_id uuid,
  dispositivo_vinculado boolean not null default false,
  placa_id uuid,
  placa_epoca int,
  placa_contador int,
  qr_slot bigint,
  orden_esperado int,
  orden_leido int,
  intervalo_s int,
  marcas text[] not null default '{}',
  nota text check (nota is null or length(nota) <= 1000),
  respuestas jsonb not null default '[]',
  foto_id uuid,
  firma_id uuid,
  evento_seq bigint,
  huella bytea not null check (octet_length(huella) = 32),
  check (not valida or punto_id is not null),
  check (valida = (motivo is null)),
  foreign key (tenant_id, ronda_id) references ron.ronda (tenant_id, id) on delete restrict,
  foreign key (tenant_id, punto_id) references ron.punto (tenant_id, id) on delete restrict,
  foreign key (tenant_id, foto_id) references ron.archivo (tenant_id, id),
  foreign key (tenant_id, firma_id) references ron.archivo (tenant_id, id),
  unique (tenant_id, id)
);
create unique index lectura_valida_unica on ron.lectura (ronda_id, punto_id) where valida;
create unique index lectura_qr_slot_unico on ron.lectura (punto_id, qr_slot) where valida and qr_slot is not null;
create index on ron.lectura (tenant_id, ronda_id);

create table ron.salto (
  id uuid primary key,
  tenant_id uuid not null,
  ronda_id uuid not null,
  punto_id uuid not null,
  worker_ref uuid not null,
  motivo text not null check (length(btrim(motivo)) between 1 and 300),
  foto_id uuid,
  declarado_en timestamptz not null,
  creado_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, ronda_id) references ron.ronda (tenant_id, id) on delete restrict,
  foreign key (tenant_id, punto_id) references ron.punto (tenant_id, id) on delete restrict,
  foreign key (tenant_id, foto_id) references ron.archivo (tenant_id, id),
  unique (tenant_id, id),
  unique (ronda_id, punto_id)
);

create table ron.incidencia (
  id uuid primary key,
  tenant_id uuid not null,
  sede_id uuid not null,
  ronda_id uuid,
  punto_id uuid,
  worker_ref uuid,
  tipo text not null check (tipo in ('anomalia', 'danio', 'intruso', 'averia', 'seguridad', 'acceso', 'otro')),
  urgencia text not null check (urgencia in ('baja', 'media', 'alta', 'critica')),
  descripcion text not null check (length(btrim(descripcion)) between 1 and 1000),
  foto_id uuid,
  declarada_en timestamptz not null,
  creada_en timestamptz not null default clock_timestamp(),
  creada_por uuid,
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, ronda_id) references ron.ronda (tenant_id, id) on delete restrict,
  foreign key (tenant_id, punto_id) references ron.punto (tenant_id, id) on delete restrict,
  foreign key (tenant_id, foto_id) references ron.archivo (tenant_id, id),
  unique (tenant_id, id)
);
create index on ron.incidencia (tenant_id, sede_id, creada_en);

create table ron.incidencia_estado (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  incidencia_id uuid not null,
  estado text not null check (estado in ('reconocida', 'resuelta')),
  comentario text check (comentario is null or length(comentario) <= 500),
  por uuid,
  en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, incidencia_id) references ron.incidencia (tenant_id, id) on delete restrict
);
create index on ron.incidencia_estado (tenant_id, incidencia_id);

create table ron.alerta (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  sede_id uuid,
  ronda_id uuid,
  punto_id uuid,
  worker_ref uuid,
  tipo text not null check (tipo in ('ronda_no_iniciada', 'ronda_omitida', 'ronda_tarde', 'ronda_incompleta', 'punto_no_leido',
                                     'punto_fuera_de_orden', 'intervalo_corto', 'intervalo_largo', 'salto_justificado',
                                     'lectura_rechazada', 'fuera_de_geocerca', 'dispositivo_no_vinculado', 'incidencia')),
  severidad text not null check (severidad in ('aviso', 'alerta', 'critica')),
  clave text not null check (length(clave) between 3 and 200),
  detalle jsonb not null default '{}',
  estado text not null default 'abierta' check (estado in ('abierta', 'reconocida', 'cerrada')),
  creada_en timestamptz not null default clock_timestamp(),
  reconocida_por uuid,
  reconocida_en timestamptz,
  cerrada_por uuid,
  cerrada_en timestamptz,
  comentario text check (comentario is null or length(comentario) <= 500),
  avisos int not null default 0,
  unique (tenant_id, clave)
);
create index on ron.alerta (tenant_id, estado, creada_en);
create index on ron.alerta (tenant_id, sede_id, creada_en);

create table ron.informe (
  id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  ambito text not null check (ambito in ('ronda', 'puesto', 'periodo')),
  sede_id uuid,
  ruta_id uuid,
  ronda_id uuid,
  desde date not null,
  hasta date not null,
  titulo text not null check (length(btrim(titulo)) between 1 and 160),
  contenido jsonb not null,
  hash bytea not null check (octet_length(hash) = 32),
  auditoria_seq bigint not null,
  generado_por uuid,
  generado_en timestamptz not null default clock_timestamp(),
  check (hasta >= desde),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, ronda_id) references ron.ronda (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on ron.informe (tenant_id, generado_en);

create table ron.enlace_informe (
  token text primary key check (length(token) >= 24),
  tenant_id uuid not null,
  informe_id uuid not null,
  creado_en timestamptz not null default now(),
  revocado_en timestamptz,
  foreign key (tenant_id, informe_id) references ron.informe (tenant_id, id) on delete restrict
);
create index on ron.enlace_informe (tenant_id, informe_id);

-- Latido del evaluador por cliente: cuándo se evaluó por última vez. Tabla operativa, sin datos personales.
create table ron.latido (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  evaluado_en timestamptz not null default clock_timestamp(),
  rondas int not null default 0,
  alertas int not null default 0
);

-- Sin tenant_id a propósito: un intento anónimo con un enlace inventado no pertenece a ninguna empresa. La tabla no se expone
-- (RLS sin políticas) y solo la tocan las funciones de más abajo.
create table ron.intento_publico (
  id bigint generated always as identity primary key,
  cliente text not null check (length(cliente) between 1 and 80),
  superficie text not null check (superficie in ('informe', 'archivo')),
  fallido boolean not null,
  en timestamptz not null default clock_timestamp()
);
create index on ron.intento_publico (cliente, en);

-- ---------------------------------------------------------------------------------------------
-- 2. Solo inserción y protecciones
-- ---------------------------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['archivo', 'lectura', 'salto', 'incidencia', 'incidencia_estado', 'informe'] loop
    execute format('create trigger solo_insercion_fila before update or delete on ron.%I
                    for each row execute function ledger.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on ron.%I
                    for each statement execute function ledger.rechazar_modificacion()', t);
  end loop;
end $$;

-- Una ronda no se borra. Una cerrada no cambia, salvo la reapertura de una cerrada por vencimiento (D-RON-12). Nunca cambian
-- su ruta, su copia de la ruta, su hora prevista ni su sede.
create function ron.proteger_ronda() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Las rondas no se borran: se cancelan' using errcode = '42501';
  end if;
  if (new.id, new.tenant_id, new.sede_id, new.ruta_id, new.programacion_id, new.definicion, new.inicio_previsto, new.nombre)
     is distinct from (old.id, old.tenant_id, old.sede_id, old.ruta_id, old.programacion_id, old.definicion, old.inicio_previsto, old.nombre) then
    raise exception 'Una ronda programada no cambia su ruta, su hora ni su copia de la ruta' using errcode = '42501';
  end if;
  if old.estado in ('completada', 'incompleta', 'omitida', 'cancelada') then
    if not (old.cierre_causa = 'vencimiento' and old.estado in ('omitida', 'incompleta') and new.estado = 'en_curso') then
      raise exception 'La ronda ya está % y no se modifica', old.estado using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger proteger before update or delete on ron.ronda for each row execute function ron.proteger_ronda();
create trigger solo_insercion_vaciado before truncate on ron.ronda for each statement execute function ledger.rechazar_modificacion();

-- De una alerta solo cambian el estado y sus marcas de gestión.
create function ron.proteger_alerta() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Las alertas no se borran' using errcode = '42501';
  end if;
  if (new.id, new.tenant_id, new.sede_id, new.ronda_id, new.punto_id, new.worker_ref, new.tipo, new.severidad, new.clave, new.detalle, new.creada_en)
     is distinct from (old.id, old.tenant_id, old.sede_id, old.ronda_id, old.punto_id, old.worker_ref, old.tipo, old.severidad, old.clave, old.detalle, old.creada_en)
     or (old.estado = 'cerrada' and new.estado <> 'cerrada')
     or (old.estado = 'reconocida' and new.estado = 'abierta') then
    raise exception 'Una alerta solo cambia de estado, hacia delante' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger proteger before update or delete on ron.alerta for each row execute function ron.proteger_alerta();
create trigger solo_insercion_vaciado before truncate on ron.alerta for each statement execute function ledger.rechazar_modificacion();

-- Una lectura recibe su huella en el servidor, nunca del cliente.
create function ron.huella_lectura(l ron.lectura) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-RONDA-LECTURA-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(l.tenant_id) || ledger.uuid_bytes(l.id) || ledger.uuid_bytes(l.ronda_id) || ledger.opt_uuid(l.punto_id)
    || ledger.uuid_bytes(l.worker_ref) || ledger.campo(l.valida::text) || ledger.campo(l.motivo) || ledger.campo(l.metodo)
    || ledger.campo(l.grado::text) || ledger.campo(((extract(epoch from l.leida_en) * 1000000)::bigint)::text)
    || ledger.campo(l.geocerca) || ledger.campo(l.distancia_m::text) || ledger.campo(l.dispositivo_vinculado::text)
    || ledger.opt_uuid(l.placa_id) || ledger.campo(l.placa_contador::text) || ledger.campo(l.qr_slot::text)
    || ledger.campo(l.orden_esperado::text) || ledger.campo(l.orden_leido::text) || ledger.campo(l.intervalo_s::text)
    || ledger.campo(array_to_string(l.marcas, ',')) || ledger.campo(l.nota) || ledger.campo(l.respuestas::text)
    || ledger.opt_uuid(l.foto_id) || ledger.opt_uuid(l.firma_id) || ledger.campo(l.evento_seq::text))
$$;
create function ron.fijar_huella() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  new.recibida_en := clock_timestamp();
  new.huella := ron.huella_lectura(new);
  return new;
end $$;
create trigger huella before insert on ron.lectura for each row execute function ron.fijar_huella();

-- ---------------------------------------------------------------------------------------------
-- 3. RLS: solo lectura para la API
-- ---------------------------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['ajuste', 'secuencia', 'archivo', 'punto', 'ruta', 'ruta_punto', 'programacion', 'ronda', 'lectura', 'salto',
                           'incidencia', 'incidencia_estado', 'alerta', 'informe', 'enlace_informe', 'latido', 'intento_publico'] loop
    execute format('revoke all on ron.%I from public, anon, authenticated, service_role', t);
    execute format('alter table ron.%I enable row level security', t);
  end loop;
end $$;

-- Quien ve la sede: administrador y dispatcher del cliente, supervisor y operario de esa sede.
create function ron.ve_sede(p_tenant uuid, p_sede uuid) returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select app.en_mi_tenant(p_tenant) and app.current_rol() is not null and app.current_rol() <> 'superadmin'
         and (app.current_rol() in ('admin_tenant', 'dispatcher') or p_sede = any (app.current_sedes()))
$$;
create function ron.es_gestor() returns boolean
language sql stable set search_path = pg_catalog, pg_temp
as $$ select coalesce(app.current_rol() in ('admin_tenant', 'dispatcher', 'supervisor'), false) $$;

create function ron.mis_worker_refs() returns uuid[]
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(array_agg(t.worker_ref), '{}') from core.trabajador t
   where t.tenant_id = app.current_tenant_id() and t.user_id = auth.uid()
$$;
revoke all on function ron.mis_worker_refs() from public, anon, service_role;
grant execute on function ron.mis_worker_refs() to authenticated;

grant select on ron.ajuste, ron.punto, ron.ruta, ron.ruta_punto, ron.programacion, ron.ronda, ron.lectura, ron.salto, ron.incidencia,
                ron.incidencia_estado, ron.alerta, ron.informe, ron.enlace_informe, ron.archivo, ron.latido to authenticated;

create policy leer on ron.ajuste for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() is not null and app.current_rol() <> 'superadmin');
create policy leer on ron.secuencia for select to authenticated using (app.en_mi_tenant(tenant_id) and ron.es_gestor());
create policy leer on ron.latido for select to authenticated using (app.en_mi_tenant(tenant_id) and ron.es_gestor());
create policy leer on ron.archivo for select to authenticated using (app.en_mi_tenant(tenant_id) and ron.es_gestor());
create policy leer on ron.punto for select to authenticated using (ron.es_gestor() and ron.ve_sede(tenant_id, sede_id));
create policy leer on ron.ruta for select to authenticated using (ron.es_gestor() and ron.ve_sede(tenant_id, sede_id));
create policy leer on ron.ruta_punto for select to authenticated
  using (exists (select 1 from ron.ruta r where r.tenant_id = ruta_punto.tenant_id and r.id = ruta_punto.ruta_id));
create policy leer on ron.programacion for select to authenticated using (ron.es_gestor() and ron.ve_sede(tenant_id, sede_id));
-- Rondas: quien gestiona la sede, y el operario las suyas y las abiertas de su sede.
create policy leer on ron.ronda for select to authenticated
  using (ron.ve_sede(tenant_id, sede_id)
         and (ron.es_gestor() or worker_ref = any (ron.mis_worker_refs()) or (worker_ref is null and estado in ('programada', 'en_curso'))));
create policy leer on ron.lectura for select to authenticated
  using (exists (select 1 from ron.ronda r where r.tenant_id = lectura.tenant_id and r.id = lectura.ronda_id));
create policy leer on ron.salto for select to authenticated
  using (exists (select 1 from ron.ronda r where r.tenant_id = salto.tenant_id and r.id = salto.ronda_id));
create policy leer on ron.incidencia for select to authenticated
  using (ron.ve_sede(tenant_id, sede_id) and (ron.es_gestor() or worker_ref = any (ron.mis_worker_refs())));
create policy leer on ron.incidencia_estado for select to authenticated
  using (exists (select 1 from ron.incidencia i where i.tenant_id = incidencia_estado.tenant_id and i.id = incidencia_estado.incidencia_id));
create policy leer on ron.alerta for select to authenticated
  using (ron.es_gestor() and app.en_mi_tenant(tenant_id)
         and (sede_id is null and app.current_rol() in ('admin_tenant', 'dispatcher') or sede_id is not null and ron.ve_sede(tenant_id, sede_id)));
create policy leer on ron.informe for select to authenticated
  using (ron.es_gestor() and app.en_mi_tenant(tenant_id)
         and (sede_id is null and app.current_rol() in ('admin_tenant', 'dispatcher') or sede_id is not null and ron.ve_sede(tenant_id, sede_id)));
create policy leer on ron.enlace_informe for select to authenticated
  using (ron.es_gestor() and app.en_mi_tenant(tenant_id));

-- ---------------------------------------------------------------------------------------------
-- 4. Auxiliares internos (sin permiso de ejecución para la API, salvo los que usan las vistas)
-- ---------------------------------------------------------------------------------------------

create function ron.us(p timestamptz) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select case when p is null then null else ((extract(epoch from p) * 1000000)::bigint)::text end $$;

create function ron.token_nuevo() returns text
language sql volatile security definer set search_path = pg_catalog, pg_temp
as $$ select translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_') $$;

-- Ajustes del cliente con los valores por defecto si todavía no los ha guardado.
create function ron.ajuste_de(p_tenant uuid) returns ron.ajuste
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare a ron.ajuste;
begin
  select * into a from ron.ajuste x where x.tenant_id = p_tenant;
  if not found then
    a.tenant_id := p_tenant; a.geocerca_modo := 'avisar'; a.precision_max_m := 100; a.exigir_dispositivo := 'off'; a.grado_minimo := 0;
    a.rechazar_fuera_de_orden := false; a.permitir_alternativa_manual := true; a.tolerancia_inicio_min := 10; a.tolerancia_fin_min := 15;
    a.ventana_sin_red_h := 12; a.qr_dinamico_ventana_s := 120; a.marca_color := '#0B7A6F'; a.nombres_en_enlace := false; a.fotos_en_enlace := true;
  end if;
  return a;
end $$;

-- Quien opera sobre una sede (ronda puntual, asignar, prórroga, alertas): administrador con segundo factor, supervisor de la
-- sede o dispatcher (D-RON-4).
create function ron.exigir_operador(s l1.sesion, p_sede uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if s.rol = 'dispatcher' then return; end if;
  if not ((s.rol = 'supervisor' and p_sede = any (s.sedes)) or (s.rol = 'admin_tenant' and s.mfa)) then
    raise exception 'Solo el administrador con segundo factor, el supervisor de la sede o el dispatcher' using errcode = '42501';
  end if;
end $$;

-- Quien gestiona informes y enlaces: administrador con segundo factor, supervisor o dispatcher.
create function ron.exigir_gestor(s l1.sesion) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if not ((s.rol = 'admin_tenant' and s.mfa) or s.rol in ('supervisor', 'dispatcher')) then
    raise exception 'Solo el administrador con segundo factor, un supervisor o el dispatcher' using errcode = '42501';
  end if;
end $$;

create function ron.mi_worker(s l1.sesion) returns uuid
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select t.worker_ref from core.trabajador t where t.tenant_id = s.tenant and t.user_id = s.usuario order by t.creado_en limit 1 $$;

create function ron.nombre_ref(p_tenant uuid, p_worker uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare v_id uuid;
begin
  if p_worker is null or p_tenant is distinct from app.current_tenant_id() then return null; end if;
  select t.id into v_id from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker;
  return core.nombre_de(v_id);
end $$;
revoke all on function ron.ve_sede(uuid, uuid), ron.es_gestor(), ron.nombre_ref(uuid, uuid) from public, anon, service_role;
grant execute on function ron.ve_sede(uuid, uuid), ron.es_gestor(), ron.nombre_ref(uuid, uuid) to authenticated;

create function ron.b64_a_bytes(p text) returns bytea
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
begin
  return decode(regexp_replace(coalesce(p, ''), '\s', '', 'g'), 'base64');
exception when others then
  raise exception 'Archivo no válido (base64)' using errcode = '22023';
end $$;

-- Foto (JPEG, PNG o WebP) o firma (PNG) en la fila. El tipo sale de los primeros bytes, no de lo que diga el cliente.
create function ron.archivo_guardar(p_tenant uuid, p_actor uuid, p_tipo text, p_j jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_b bytea;
  v_mime text;
  v_id uuid;
begin
  if p_j is null or jsonb_typeof(p_j) <> 'object' then return null; end if;
  v_b := ron.b64_a_bytes(coalesce(p_j ->> 'b64', p_j ->> 'png'));
  v_mime := case
    when substr(v_b, 1, 3) = '\xffd8ff'::bytea then 'image/jpeg'
    when substr(v_b, 1, 8) = '\x89504e470d0a1a0a'::bytea then 'image/png'
    when substr(v_b, 1, 4) = '\x52494646'::bytea and substr(v_b, 9, 4) = '\x57454250'::bytea then 'image/webp'
    else null end;
  if v_mime is null or octet_length(v_b) > 700000 or octet_length(v_b) < 8 or (p_tipo = 'firma' and v_mime <> 'image/png') then
    raise exception 'El archivo debe ser una imagen JPEG, PNG o WebP de hasta 700 kB (la firma, PNG)' using errcode = '22023';
  end if;
  v_id := coalesce(nullif(p_j ->> 'id', '')::uuid, gen_random_uuid());
  insert into ron.archivo (id, tenant_id, tipo, mime, bytes, huella, datos, creado_por)
  values (v_id, p_tenant, p_tipo, v_mime, octet_length(v_b), sha256(v_b), v_b, p_actor)
  on conflict (id) do nothing;
  if not exists (select 1 from ron.archivo f where f.id = v_id and f.tenant_id = p_tenant) then
    raise exception 'Identificador de archivo en uso' using errcode = '42501';
  end if;
  return v_id;
end $$;

-- Grado de garantía de una lectura (0 a 5): base por método más uno si la posición cae dentro de la geocerca.
--   nfc_sdm 4 (mensaje firmado de la placa con contador), qr_dinamico 3, qr_fijo 2, manual_foto 1.
create function ron.grado(p_metodo text, p_geocerca text) returns smallint
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select least(5, (case p_metodo when 'nfc_sdm' then 4 when 'qr_dinamico' then 3 when 'qr_fijo' then 2 when 'manual_foto' then 1 else 0 end)
                  + case when p_geocerca = 'dentro' then 1 else 0 end)::smallint
$$;

-- Código del QR impreso de un punto: KRP1.<código>.<versión>.<16 hex de HMAC con el secreto del punto>. Cambiar la versión
-- invalida las etiquetas ya impresas.
create function ron.codigo_fijo(p ron.punto) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select 'KRP1.' || p.codigo || '.' || p.qr_version || '.'
         || substr(encode(extensions.hmac(convert_to('fijo|' || p.codigo || '|' || p.qr_version, 'UTF8'), p.qr_secreto, 'sha256'), 'hex'), 1, 16)
$$;
-- Código del QR dinámico en una ventana de tiempo: KRD1.<código>.<ventana>.<16 hex>.
create function ron.codigo_dinamico(p ron.punto, p_slot bigint) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select 'KRD1.' || p.codigo || '.' || p_slot || '.'
         || substr(encode(extensions.hmac(convert_to('dinamico|' || p.codigo || '|' || p.qr_version || '|' || p_slot, 'UTF8'), p.qr_secreto, 'sha256'), 'hex'), 1, 16)
$$;

-- Cola de avisos. Hoy solo se encola: el envío real lo hará un proveedor cuando la empresa lo pida (sin servidor de correo).
create function ron.encolar_avisos(p_tenant uuid, p_asunto text, p_cuerpo text) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a ron.ajuste := ron.ajuste_de(p_tenant);
  v_dest text;
  n int := 0;
begin
  if a.destinatarios is null then return 0; end if;
  foreach v_dest in array string_to_array(a.destinatarios, ',') loop
    v_dest := btrim(v_dest);
    if v_dest ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      -- creado_por es el propio cliente: la alerta la genera el sistema, no una persona.
      insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
      values (p_tenant, p_tenant, v_dest, left(p_asunto, 200), left(p_cuerpo, 20000), 'ronda_alerta');
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- Una alerta por clave: repetir la evaluación o reintentar una lectura no la duplica. Devuelve su identificador si es nueva.
create function ron.alertar(p_tenant uuid, p_sede uuid, p_ronda uuid, p_punto uuid, p_worker uuid, p_tipo text, p_severidad text,
                            p_clave text, p_detalle jsonb, p_texto text) returns bigint
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id bigint;
  v_n int;
begin
  insert into ron.alerta (tenant_id, sede_id, ronda_id, punto_id, worker_ref, tipo, severidad, clave, detalle)
  values (p_tenant, p_sede, p_ronda, p_punto, p_worker, p_tipo, p_severidad, p_clave, coalesce(p_detalle, '{}'))
  on conflict (tenant_id, clave) do nothing
  returning id into v_id;
  if v_id is not null then
    v_n := ron.encolar_avisos(p_tenant, 'Kanten Ops, rondas: ' || p_texto, p_texto || E'\n\nAbre el seguimiento de rondas de la consola para verla y gestionarla.');
    update ron.alerta set avisos = v_n where id = v_id;
  end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 5. Rondas: copia de la ruta, generación, cierre y evaluación
-- ---------------------------------------------------------------------------------------------

-- Copia de la ruta tal como es ahora: lo que verá y cumplirá cada ronda que se genere.
create function ron.copia_ruta(p_tenant uuid, p_ruta uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select jsonb_build_object(
    'ruta', jsonb_build_object('id', r.id, 'nombre', r.nombre, 'version', r.version, 'orden_estricto', r.orden_estricto, 'duracion_min', r.duracion_min),
    'puntos', coalesce((select jsonb_agg(jsonb_build_object(
        'punto', p.id, 'codigo', p.codigo, 'nombre', p.nombre, 'orden', rp.orden, 'obligatorio', rp.obligatorio, 'min_s', rp.min_s, 'max_s', rp.max_s,
        'metodo', p.metodo, 'instrucciones', p.instrucciones, 'tareas', p.tareas, 'foto_requerida', p.foto_requerida,
        'firma_requerida', p.firma_requerida, 'nota_requerida', p.nota_requerida, 'critico', p.critico, 'zona_id', p.zona_id,
        'grado_minimo', p.grado_minimo) order by rp.orden)
        from ron.ruta_punto rp join ron.punto p on p.tenant_id = rp.tenant_id and p.id = rp.punto_id
       where rp.tenant_id = r.tenant_id and rp.ruta_id = r.id), '[]'))
  from ron.ruta r where r.tenant_id = p_tenant and r.id = p_ruta
$$;

-- Puntos de una ronda que aún no tienen lectura válida ni salto, en el orden de la ruta.
create function ron.pendientes(r ron.ronda)
returns table (punto uuid, orden int, obligatorio boolean, nombre text, max_s int, min_s int, critico boolean)
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select x.punto, x.orden, x.obligatorio, x.nombre, x.max_s, x.min_s, x.critico
    from jsonb_to_recordset(r.definicion -> 'puntos')
         as x(punto uuid, orden int, obligatorio boolean, nombre text, max_s int, min_s int, critico boolean)
   where not exists (select 1 from ron.lectura l where l.ronda_id = r.id and l.punto_id = x.punto and l.valida)
     and not exists (select 1 from ron.salto s where s.ronda_id = r.id and s.punto_id = x.punto)
   order by x.orden
$$;

-- Quién hace la ronda: la persona, o quien tenga turno (con ese puesto) que cubra la hora de inicio, o nadie (abierta).
create function ron.resolver_asignacion(p ron.programacion, p_inicio timestamptz) returns uuid
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare v uuid;
begin
  if p.asignacion = 'persona' then return p.worker_ref; end if;
  if p.asignacion in ('puesto', 'turno') then
    select t.worker_ref into v from l4.turnos_vigentes(p.tenant_id) t
     where t.sede_id = p.sede_id and t.worker_ref is not null and p_inicio >= t.inicio and p_inicio < t.fin
       and (p.asignacion = 'turno' or t.puesto_id = p.puesto_id)
     order by t.inicio, t.worker_ref limit 1;
    return v;
  end if;
  return null;
end $$;

create function ron.crear_ronda(p_tenant uuid, p_id uuid, p_ruta uuid, p_prog uuid, p_inicio timestamptz, p_dur_min int,
                                p_tol_i int, p_tol_f int, p_worker uuid, p_actor uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r ron.ruta;
  v_def jsonb;
  v_n int;
begin
  select * into r from ron.ruta x where x.tenant_id = p_tenant and x.id = p_ruta;
  v_def := ron.copia_ruta(p_tenant, p_ruta);
  if jsonb_array_length(v_def -> 'puntos') = 0 then return false; end if;
  insert into ron.ronda (id, tenant_id, sede_id, ruta_id, programacion_id, nombre, definicion, inicio_previsto, fin_previsto,
                         tolerancia_inicio_min, tolerancia_fin_min, worker_ref, sin_asignar, creada_por)
  values (p_id, p_tenant, r.sede_id, r.id, p_prog, r.nombre, v_def, p_inicio, p_inicio + make_interval(mins => p_dur_min),
          p_tol_i, p_tol_f, p_worker, p_worker is null, p_actor)
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;

-- Genera las rondas de una programación hasta una fecha (en la hora local de la sede). Idempotente. No genera las ya vencidas.
create function ron.generar_programacion(p ron.programacion, p_hasta date) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tz text;
  a ron.ajuste := ron.ajuste_de(p.tenant_id);
  d date;
  v_ini timestamptz;
  v_loc timestamp;
  v_fin_loc timestamp;
  h time;
  v_n int := 0;
  v_dur int := p.duracion_min;
  v_w uuid;
  v_hoy date;
begin
  if not p.activa then return 0; end if;
  select s.zona_horaria into v_tz from core.sede s where s.tenant_id = p.tenant_id and s.id = p.sede_id;
  v_hoy := (now() at time zone v_tz)::date;
  for d in select g::date from generate_series(greatest(p.desde, v_hoy - 1), least(p_hasta, coalesce(p.hasta, p_hasta)), interval '1 day') g loop
    continue when not (extract(isodow from d)::int = any (p.dias));
    if p.modo = 'horas_fijas' then
      foreach h in array p.horas loop
        v_ini := (d + h) at time zone v_tz;
        continue when v_ini + make_interval(mins => v_dur) < now();
        v_w := ron.resolver_asignacion(p, v_ini);
        if ron.crear_ronda(p.tenant_id, gen_random_uuid(), p.ruta_id, p.id, v_ini, v_dur,
             coalesce(p.tolerancia_inicio_min, a.tolerancia_inicio_min), coalesce(p.tolerancia_fin_min, a.tolerancia_fin_min), v_w, p.creado_por) then
          v_n := v_n + 1;
        end if;
      end loop;
    else
      v_fin_loc := d + p.hora_fin + case when p.hora_fin <= p.hora_inicio then interval '1 day' else interval '0' end;
      for v_loc in select g from generate_series((d + p.hora_inicio)::timestamp, v_fin_loc - interval '1 microsecond', make_interval(mins => p.cada_min)) g loop
        v_ini := v_loc at time zone v_tz;
        continue when v_ini + make_interval(mins => v_dur) < now();
        v_w := ron.resolver_asignacion(p, v_ini);
        if ron.crear_ronda(p.tenant_id, gen_random_uuid(), p.ruta_id, p.id, v_ini, v_dur,
             coalesce(p.tolerancia_inicio_min, a.tolerancia_inicio_min), coalesce(p.tolerancia_fin_min, a.tolerancia_fin_min), v_w, p.creado_por) then
          v_n := v_n + 1;
        end if;
      end loop;
    end if;
  end loop;
  return v_n;
end $$;

-- Cierra una ronda en curso: completada si no falta ningún punto obligatorio, incompleta si falta alguno (con su alerta).
create function ron.cerrar_ronda(p_tenant uuid, p_ronda uuid, p_causa text, p_ahora timestamptz) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r ron.ronda;
  m record;
  v_faltan int := 0;
  v_lista text := '';
  v_estado text;
begin
  select * into r from ron.ronda x where x.tenant_id = p_tenant and x.id = p_ronda for update;
  if not found or r.estado <> 'en_curso' then return r.estado; end if;
  -- Faltan los obligatorios sin lectura válida; uno saltado con motivo tampoco cuenta como hecho.
  for m in select x.nombre from jsonb_to_recordset(r.definicion -> 'puntos') as x(punto uuid, orden int, obligatorio boolean, nombre text)
            where x.obligatorio and not exists (select 1 from ron.lectura l where l.ronda_id = r.id and l.punto_id = x.punto and l.valida) order by x.orden loop
    v_faltan := v_faltan + 1;
    v_lista := v_lista || case when v_lista = '' then '' else ', ' end || m.nombre;
  end loop;
  v_estado := case when v_faltan = 0 then 'completada' else 'incompleta' end;
  update ron.ronda set estado = v_estado, cerrada_en = p_ahora, cierre_causa = p_causa where id = r.id;
  if v_faltan > 0 then
    perform ron.alertar(p_tenant, r.sede_id, r.id, null, r.worker_ref, 'ronda_incompleta', 'alerta', 'ronda:' || r.id || ':incompleta',
      jsonb_build_object('ronda', r.nombre, 'prevista', r.inicio_previsto, 'faltan', v_faltan, 'puntos', v_lista, 'causa', p_causa),
      format('Ronda incompleta «%s» de las %s: faltan %s punto(s): %s.', r.nombre, to_char(r.inicio_previsto at time zone 'Europe/Madrid', 'HH24:MI'), v_faltan, v_lista));
    for m in select * from ron.pendientes(r) where obligatorio loop
      perform ron.alertar(p_tenant, r.sede_id, r.id, m.punto, r.worker_ref, 'punto_no_leido', case when m.critico then 'critica' else 'alerta' end,
        'ronda:' || r.id || ':punto:' || m.punto || ':vencido',
        jsonb_build_object('ronda', r.nombre, 'punto', m.nombre, 'motivo', 'sin_lectura_al_cerrar'),
        format('Punto sin leer: «%s» en la ronda «%s» de las %s.', m.nombre, r.nombre, to_char(r.inicio_previsto at time zone 'Europe/Madrid', 'HH24:MI')));
    end loop;
  end if;
  return v_estado;
end $$;

-- Evalúa las rondas vivas de un cliente a una hora: alertas por no iniciar, por punto no leído a tiempo, y cierre por vencimiento.
create function ron.evaluar(p_tenant uuid, p_ahora timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ahora timestamptz := coalesce(p_ahora, clock_timestamp());
  r ron.ronda;
  m record;
  v_fin timestamptz;
  v_base timestamptz;
  v_n int := 0;
  v_al int := 0;
  v_id bigint;
begin
  for r in select * from ron.ronda x where x.tenant_id = p_tenant and x.estado in ('programada', 'en_curso') order by x.inicio_previsto for update skip locked loop
    v_n := v_n + 1;
    v_fin := r.fin_previsto + make_interval(mins => r.prorroga_min + r.tolerancia_fin_min);
    if r.estado = 'programada' then
      if v_ahora > r.inicio_previsto + make_interval(mins => r.tolerancia_inicio_min) then
        v_id := ron.alertar(p_tenant, r.sede_id, r.id, null, r.worker_ref, 'ronda_no_iniciada', 'alerta', 'ronda:' || r.id || ':no_iniciada',
          jsonb_build_object('ronda', r.nombre, 'prevista', r.inicio_previsto),
          format('No se ha recibido evidencia de inicio de la ronda «%s» de las %s.', r.nombre, to_char(r.inicio_previsto at time zone 'Europe/Madrid', 'HH24:MI')));
        if v_id is not null then v_al := v_al + 1; end if;
      end if;
      if v_ahora > v_fin then
        update ron.ronda set estado = 'omitida', cerrada_en = v_ahora, cierre_causa = 'vencimiento' where id = r.id;
        v_id := ron.alertar(p_tenant, r.sede_id, r.id, null, r.worker_ref, 'ronda_omitida', 'alerta', 'ronda:' || r.id || ':omitida',
          jsonb_build_object('ronda', r.nombre, 'prevista', r.inicio_previsto),
          format('Ronda omitida «%s» de las %s: terminó el plazo sin evidencia.', r.nombre, to_char(r.inicio_previsto at time zone 'Europe/Madrid', 'HH24:MI')));
        if v_id is not null then v_al := v_al + 1; end if;
      end if;
    else
      if v_ahora > v_fin then
        perform ron.cerrar_ronda(p_tenant, r.id, 'vencimiento', v_ahora);
        v_al := v_al + 1;
      elsif (r.definicion -> 'ruta' ->> 'orden_estricto')::boolean then
        -- Punto no leído a tiempo: el siguiente de la ruta tiene un máximo desde el anterior y ya pasó.
        select * into m from ron.pendientes(r) limit 1;
        if found and m.max_s is not null then
          v_base := coalesce((select max(l.leida_en) from ron.lectura l where l.ronda_id = r.id and l.valida), r.iniciada_declarada, r.iniciada_en);
          if v_ahora > v_base + make_interval(secs => m.max_s) then
            v_id := ron.alertar(p_tenant, r.sede_id, r.id, m.punto, r.worker_ref, 'punto_no_leido', case when m.critico then 'critica' else 'alerta' end,
              'ronda:' || r.id || ':punto:' || m.punto || ':tarde',
              jsonb_build_object('ronda', r.nombre, 'punto', m.nombre, 'maximo_s', m.max_s, 'motivo', 'fuera_del_maximo'),
              format('Punto no leído a tiempo: «%s» en la ronda «%s» (máximo %s s desde el anterior).', m.nombre, r.nombre, m.max_s));
            if v_id is not null then v_al := v_al + 1; end if;
          end if;
        end if;
      end if;
    end if;
  end loop;
  insert into ron.latido (tenant_id, evaluado_en, rondas, alertas) values (p_tenant, clock_timestamp(), v_n, v_al)
  on conflict (tenant_id) do update set evaluado_en = excluded.evaluado_en, rondas = excluded.rondas, alertas = excluded.alertas;
  return jsonb_build_object('rondas', v_n, 'alertas_nuevas', v_al);
end $$;

-- Evalúa solo si hace más de p_seg segundos de la última pasada, sin esperar a otra sesión que ya esté evaluando.
create function ron.evaluar_si_toca(p_tenant uuid, p_seg int default 30) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if exists (select 1 from ron.latido l where l.tenant_id = p_tenant and l.evaluado_en > clock_timestamp() - make_interval(secs => p_seg)) then
    return;
  end if;
  if pg_try_advisory_xact_lock(hashtextextended('ron.evaluar:' || p_tenant::text, 0)) then
    perform ron.evaluar(p_tenant, null);
  end if;
end $$;

-- Para el planificador (pg_cron): genera las rondas de los próximos días y evalúa a todos los clientes con el módulo.
create function ron.mantenimiento(p_dias int default 3) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t record;
  p ron.programacion;
  v_gen int := 0;
  v_eval int := 0;
begin
  for t in select m.tenant_id from core.modulo_tenant m where m.modulo = 'rondas' and m.activo loop
    for p in select * from ron.programacion x where x.tenant_id = t.tenant_id and x.activa loop
      v_gen := v_gen + ron.generar_programacion(p, current_date + p_dias);
    end loop;
    perform ron.evaluar(t.tenant_id, null);
    v_eval := v_eval + 1;
  end loop;
  return jsonb_build_object('generadas', v_gen, 'clientes', v_eval);
end $$;

create function ron.programar_mantenimiento() returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if to_regnamespace('cron') is null then return 'sin_pg_cron'; end if;
  execute $c$select cron.schedule('ron-mantenimiento', '* * * * *', 'select ron.mantenimiento()')$c$;
  return 'programada';
end $$;
select ron.programar_mantenimiento();

-- Reabre una ronda cerrada por vencimiento si llega evidencia hecha sin red dentro de plazo (D-RON-12).
create function ron.reabrir_si_procede(r ron.ronda, p_leida timestamptz, p_ahora timestamptz) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare a ron.ajuste := ron.ajuste_de(r.tenant_id);
begin
  if r.cierre_causa = 'vencimiento' and r.estado in ('omitida', 'incompleta')
     and p_leida <= r.fin_previsto + make_interval(mins => r.prorroga_min + r.tolerancia_fin_min)
     and p_ahora <= r.cerrada_en + make_interval(hours => a.ventana_sin_red_h) then
    update ron.ronda set estado = 'en_curso', cerrada_en = null, cierre_causa = null,
           iniciada_en = coalesce(iniciada_en, p_ahora), iniciada_declarada = coalesce(iniciada_declarada, p_leida),
           marcas = array_append(array_remove(marcas, 'sincronizada_tarde'), 'sincronizada_tarde')
     where id = r.id;
    return true;
  end if;
  return false;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 6. Ejecución: iniciar, leer un punto, saltar, cerrar
-- ---------------------------------------------------------------------------------------------

-- Quién ejecuta: el trabajador asignado, o cualquiera con ficha de la sede si la ronda está abierta (la toma).
create function ron.tomar_ejecutor(s l1.sesion, r ron.ronda) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare w uuid := ron.mi_worker(s);
begin
  if w is null then raise exception 'Necesitas una ficha de trabajador para hacer rondas' using errcode = '42501'; end if;
  if r.worker_ref is not null then
    if r.worker_ref is distinct from w then raise exception 'Esta ronda no es tuya' using errcode = '42501'; end if;
    return w;
  end if;
  if s.rol = 'dispatcher' or not (s.rol = 'admin_tenant' or r.sede_id = any (s.sedes)) then
    raise exception 'Esta ronda es de otra sede' using errcode = '42501';
  end if;
  update ron.ronda set worker_ref = w, sin_asignar = false, marcas = array_append(array_remove(marcas, 'tomada'), 'tomada') where id = r.id;
  return w;
end $$;

-- Pone la ronda en curso (idempotente) y avisa si empieza fuera de la tolerancia.
create function ron.iniciar_ronda(r ron.ronda, p_declarada timestamptz, p_ahora timestamptz) returns ron.ronda
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a ron.ajuste := ron.ajuste_de(r.tenant_id);
  v_decl timestamptz := case when p_declarada between p_ahora - make_interval(hours => a.ventana_sin_red_h) and p_ahora + interval '5 minutes'
                             then p_declarada else p_ahora end;
begin
  if r.estado <> 'programada' then return r; end if;
  update ron.ronda set estado = 'en_curso', iniciada_en = p_ahora, iniciada_declarada = v_decl,
         marcas = case when v_decl > r.inicio_previsto + make_interval(mins => r.tolerancia_inicio_min)
                       then array_append(marcas, 'iniciada_tarde') else marcas end
   where id = r.id returning * into r;
  if 'iniciada_tarde' = any (r.marcas) then
    perform ron.alertar(r.tenant_id, r.sede_id, r.id, null, r.worker_ref, 'ronda_tarde', 'aviso', 'ronda:' || r.id || ':tarde',
      jsonb_build_object('ronda', r.nombre, 'prevista', r.inicio_previsto, 'iniciada', v_decl),
      format('Ronda iniciada tarde: «%s» de las %s.', r.nombre, to_char(r.inicio_previsto at time zone 'Europe/Madrid', 'HH24:MI')));
  end if;
  return r;
end $$;

-- Registra una lectura rechazada (queda como fila y como alerta, salvo el repetido tonto) y la devuelve como respuesta normal.
create function ron.rechazar(s l1.sesion, r ron.ronda, w uuid, p_id uuid, p_punto uuid, p_metodo text, p_leida timestamptz, p_motivo text,
                             p_geo text, p_placa uuid, p_contador int, p_epoca int, p_dispositivo uuid, p_vinc boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare v_nombre text;
begin
  insert into ron.lectura (id, tenant_id, ronda_id, punto_id, worker_ref, valida, motivo, metodo, grado, leida_en, geocerca,
                           dispositivo_id, dispositivo_vinculado, placa_id, placa_contador, placa_epoca)
  values (p_id, s.tenant, r.id, p_punto, w, false, p_motivo, p_metodo, 0, p_leida, coalesce(p_geo, 'no_evaluada'),
          p_dispositivo, coalesce(p_vinc, false), p_placa, p_contador, p_epoca)
  on conflict (id) do nothing;
  select p.nombre into v_nombre from ron.punto p where p.tenant_id = s.tenant and p.id = p_punto;
  if p_motivo not in ('punto_ya_leido', 'punto_saltado', 'ronda_cerrada') then
    perform ron.alertar(s.tenant, r.sede_id, r.id, p_punto, w, 'lectura_rechazada', 'alerta', 'lectura:' || p_id || ':rechazada',
      jsonb_build_object('ronda', r.nombre, 'punto', v_nombre, 'metodo', p_metodo, 'motivo', p_motivo),
      format('Lectura rechazada (%s) en la ronda «%s»%s.', p_motivo, r.nombre, case when v_nombre is null then '' else ', punto «' || v_nombre || '»' end));
    perform ledger.registrar_rechazo(s.tenant, 'ronda_lectura_rechazada', jsonb_build_object('ronda', r.id, 'motivo', p_motivo, 'metodo', p_metodo), s.actor);
  end if;
  return jsonb_build_object('estado', 'rechazada', 'id', p_id, 'motivo', p_motivo, 'punto', p_punto);
end $$;

-- Núcleo de la lectura de un punto. Lo llaman api.ron_leer_punto (QR y manual, con la sesión de PostgREST) y
-- ron.borde_leer_punto (placa NFC, tras verificar el mensaje con el servicio de confianza). Idempotente por p_id.
create function ron.leer_interno(s l1.sesion, p_id uuid, p_ronda uuid, p_punto uuid, p_metodo text, p_lectura text, p_declarada timestamptz,
  p_lat double precision, p_lon double precision, p_precision int, p_nota text, p_respuestas jsonb, p_foto jsonb, p_firma jsonb,
  p_dispositivo uuid, p_nfc jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a ron.ajuste := ron.ajuste_de(s.tenant);
  v_ahora timestamptz := clock_timestamp();
  l ron.lectura;
  r ron.ronda;
  pt ron.punto;
  dp jsonb;
  w uuid;
  v_leida timestamptz;
  v_marcas text[] := '{}';
  v_geo text := 'no_evaluada';
  v_dist int;
  geoj jsonb;
  gres jsonb;
  v_grado smallint;
  v_min smallint;
  v_orden_esp int;
  v_orden int;
  v_int int;
  v_prev timestamptz;
  v_vinc boolean := false;
  v_slot bigint;
  v_partes text[];
  v_esperado text;
  v_foto uuid;
  v_firma uuid;
  v_res jsonb;
  v_seq bigint;
  v_cont int;
  v_epoca int;
  v_placa uuid;
  v_max int;
  v_auto boolean := false;
  v_pend int;
  v_ronda_estado text;
  v_resp jsonb := coalesce(p_respuestas, '[]');
  t jsonb;
  v_x text;
begin
  perform app.exigir_modulo_en(s.tenant, 'rondas');
  if p_metodo is null or p_metodo not in ('nfc_sdm', 'qr_dinamico', 'qr_fijo', 'manual_foto') then
    raise exception 'Método de lectura no válido' using errcode = '22023';
  end if;
  if p_id is null then raise exception 'Falta el identificador de la lectura' using errcode = '22023'; end if;
  -- Idempotencia: un reintento devuelve lo ya resuelto.
  select * into l from ron.lectura x where x.id = p_id;
  if found then
    if l.tenant_id <> s.tenant then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    return jsonb_build_object('estado', case when l.valida then 'aceptada' else 'rechazada' end, 'id', l.id, 'repetido', true,
                              'motivo', l.motivo, 'punto', l.punto_id, 'grado', l.grado, 'marcas', to_jsonb(l.marcas));
  end if;
  select * into r from ron.ronda x where x.tenant_id = s.tenant and x.id = p_ronda for update;
  if not found then raise exception 'La ronda no existe' using errcode = '42501'; end if;
  w := ron.tomar_ejecutor(s, r);
  select * into r from ron.ronda x where x.id = r.id;
  v_leida := case when p_declarada between v_ahora - make_interval(hours => a.ventana_sin_red_h) and v_ahora + interval '5 minutes'
                  then p_declarada else v_ahora end;
  if v_leida = v_ahora and p_declarada is distinct from v_ahora then v_marcas := array_append(v_marcas, 'hora_dudosa'); end if;

  if r.estado = 'cancelada' then raise exception 'La ronda está cancelada' using errcode = '22023'; end if;
  if r.estado in ('omitida', 'incompleta') and ron.reabrir_si_procede(r, v_leida, v_ahora) then
    select * into r from ron.ronda x where x.id = r.id;
  end if;
  if r.estado in ('completada', 'incompleta', 'omitida') then
    return ron.rechazar(s, r, w, p_id, p_punto, p_metodo, v_leida, 'ronda_cerrada', null, null, null, null, p_dispositivo, false);
  end if;

  -- Punto y comprobación propia de cada método.
  if p_metodo = 'nfc_sdm' then
    if p_nfc is null then
      return ron.rechazar(s, r, w, p_id, p_punto, p_metodo, v_leida, 'nfc_sin_verificar', null, null, null, null, p_dispositivo, false);
    end if;
    v_placa := nullif(p_nfc ->> 'placa', '')::uuid;
    v_cont := (p_nfc ->> 'contador')::int;
    v_epoca := (p_nfc ->> 'epoca')::int;
    if p_nfc ->> 'resultado' is distinct from 'valido' then
      return ron.rechazar(s, r, w, p_id, p_punto, p_metodo, v_leida,
        case when p_nfc ->> 'resultado' in ('formato', 'mac_invalido') or p_nfc ->> 'resultado' is null then 'placa_no_valida' else p_nfc ->> 'resultado' end,
        null, v_placa, v_cont, v_epoca, p_dispositivo, false);
    end if;
    select * into pt from ron.punto x where x.tenant_id = s.tenant and x.placa_id = v_placa;
    if not found then
      return ron.rechazar(s, r, w, p_id, p_punto, p_metodo, v_leida, 'placa_sin_punto', null, v_placa, v_cont, v_epoca, p_dispositivo, false);
    end if;
    if p_punto is not null and p_punto <> pt.id then
      return ron.rechazar(s, r, w, p_id, p_punto, p_metodo, v_leida, 'placa_de_otro_punto', null, v_placa, v_cont, v_epoca, p_dispositivo, false);
    end if;
    if exists (select 1 from dispositivos.lectura_placa lp where lp.tenant_id = s.tenant and lp.placa_id = v_placa and lp.epoca = v_epoca and lp.contador = v_cont) then
      return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'contador_repetido', null, v_placa, v_cont, v_epoca, p_dispositivo, false);
    end if;
  elsif p_metodo in ('qr_fijo', 'qr_dinamico') then
    v_partes := string_to_array(coalesce(p_lectura, ''), '.');
    v_x := case p_metodo when 'qr_fijo' then 'KRP1' else 'KRD1' end;
    if cardinality(v_partes) <> 4 or v_partes[1] <> v_x then
      return ron.rechazar(s, r, w, p_id, p_punto, p_metodo, v_leida, 'qr_no_valido', null, null, null, null, p_dispositivo, false);
    end if;
    select * into pt from ron.punto x where x.tenant_id = s.tenant and x.codigo = v_partes[2];
    if not found then
      return ron.rechazar(s, r, w, p_id, p_punto, p_metodo, v_leida, 'qr_no_valido', null, null, null, null, p_dispositivo, false);
    end if;
    if p_punto is not null and p_punto <> pt.id then
      return ron.rechazar(s, r, w, p_id, p_punto, p_metodo, v_leida, 'qr_de_otro_punto', null, null, null, null, p_dispositivo, false);
    end if;
    if p_metodo = 'qr_fijo' then
      if v_partes[3] !~ '^[0-9]{1,6}$' or v_partes[3]::int <> pt.qr_version then
        return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'qr_revocado', null, null, null, null, p_dispositivo, false);
      end if;
      v_esperado := ron.codigo_fijo(pt);
    else
      if v_partes[3] !~ '^[0-9]{9,12}$' then
        return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'qr_no_valido', null, null, null, null, p_dispositivo, false);
      end if;
      v_slot := v_partes[3]::bigint;
      v_esperado := ron.codigo_dinamico(pt, v_slot);
    end if;
    if not dispositivos.iguales(convert_to(p_lectura, 'UTF8'), convert_to(v_esperado, 'UTF8')) then
      return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'qr_no_valido', null, null, null, null, p_dispositivo, false);
    end if;
    if p_metodo = 'qr_dinamico' then
      -- La hora del QR no puede ser futura ni más antigua que la ventana sin red, y la lectura declarada cae en su ventana.
      if v_slot > extract(epoch from v_ahora) + 60 or extract(epoch from v_ahora) - v_slot > a.ventana_sin_red_h * 3600 + a.qr_dinamico_ventana_s
         or extract(epoch from v_leida) < v_slot - 5 or extract(epoch from v_leida) > v_slot + a.qr_dinamico_ventana_s + 60 then
        return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'qr_caducado', null, null, null, null, p_dispositivo, false);
      end if;
      if exists (select 1 from ron.lectura x where x.punto_id = pt.id and x.qr_slot = v_slot and x.valida) then
        return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'qr_ya_usado', null, null, null, null, p_dispositivo, false);
      end if;
    end if;
  else
    if p_punto is null then raise exception 'Falta el punto' using errcode = '22023'; end if;
    select * into pt from ron.punto x where x.tenant_id = s.tenant and x.id = p_punto;
    if not found then raise exception 'El punto no existe' using errcode = '42501'; end if;
  end if;

  select e into dp from jsonb_array_elements(r.definicion -> 'puntos') e where (e ->> 'punto')::uuid = pt.id;
  if dp is null or pt.sede_id <> r.sede_id then
    return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'punto_fuera_de_la_ronda', null, v_placa, v_cont, v_epoca, p_dispositivo, false);
  end if;
  if not pt.activo then
    return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'punto_inactivo', null, v_placa, v_cont, v_epoca, p_dispositivo, false);
  end if;
  if p_metodo <> pt.metodo then
    if not (p_metodo = 'manual_foto' and a.permitir_alternativa_manual) then
      return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'metodo_no_admitido_en_el_punto', null, v_placa, v_cont, v_epoca, p_dispositivo, false);
    end if;
    v_marcas := array_append(v_marcas, 'lectura_manual_alternativa');
  end if;
  if exists (select 1 from ron.lectura x where x.ronda_id = r.id and x.punto_id = pt.id and x.valida) then
    return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'punto_ya_leido', null, v_placa, v_cont, v_epoca, p_dispositivo, false);
  end if;
  if exists (select 1 from ron.salto x where x.ronda_id = r.id and x.punto_id = pt.id) then
    return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'punto_saltado', null, v_placa, v_cont, v_epoca, p_dispositivo, false);
  end if;

  -- Ronda programada: la primera lectura la pone en curso.
  if r.estado = 'programada' then
    r := ron.iniciar_ronda(r, v_leida, v_ahora);
    v_auto := true;
  end if;

  -- Geocerca: del punto, o la de la sede. La posición se usa y se descarta.
  if pt.latitud is not null then
    geoj := jsonb_build_object('tipo', 'circulo', 'centro', jsonb_build_array(pt.longitud, pt.latitud), 'radio_m', coalesce(pt.radio_m, 50));
  else
    geoj := fich.geocerca_vigente(s.tenant, pt.sede_id);
  end if;
  if geoj ->> 'tipo' is not null and (p_metodo = 'manual_foto' or a.geocerca_modo <> 'off') then
    if p_lat is not null and p_lon is not null then
      gres := fich.evaluar_geocerca(geoj, p_lat, p_lon, p_precision, a.precision_max_m);
      v_geo := gres ->> 'resultado';
      v_dist := (gres ->> 'distancia_m')::int;
    else
      v_geo := 'desconocida';
    end if;
  end if;
  if p_metodo = 'manual_foto' and v_geo in ('fuera', 'desconocida') then
    return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, case v_geo when 'fuera' then 'fuera_de_geocerca' else 'ubicacion_no_confirmada' end,
                        v_geo, v_placa, v_cont, v_epoca, p_dispositivo, false);
  elsif p_metodo = 'manual_foto' and v_geo = 'no_evaluada' then
    v_marcas := array_append(v_marcas, 'sin_geocerca');
  elsif a.geocerca_modo = 'exigir' and v_geo in ('fuera', 'desconocida') then
    return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, case v_geo when 'fuera' then 'fuera_de_geocerca' else 'ubicacion_no_confirmada' end,
                        v_geo, v_placa, v_cont, v_epoca, p_dispositivo, false);
  elsif v_geo = 'fuera' then
    v_marcas := array_append(v_marcas, 'fuera_de_geocerca');
  elsif v_geo = 'desconocida' then
    v_marcas := array_append(v_marcas, 'ubicacion_no_confirmada');
  end if;

  -- Dispositivo vinculado (registrado, activo y de esta cuenta).
  if p_dispositivo is not null then
    select exists (select 1 from dispositivos.dispositivo d where d.id = p_dispositivo and d.tenant_id = s.tenant and d.estado = 'activo'
                    and (d.usuario_id is null or d.usuario_id = s.usuario)) into v_vinc;
  end if;
  if not v_vinc then
    if a.exigir_dispositivo = 'exigir' then
      return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'dispositivo_no_vinculado', v_geo, v_placa, v_cont, v_epoca, p_dispositivo, false);
    elsif a.exigir_dispositivo = 'avisar' then
      v_marcas := array_append(v_marcas, 'dispositivo_no_vinculado');
    end if;
  end if;

  -- Evidencia exigida por el punto.
  if (pt.foto_requerida or p_metodo = 'manual_foto') and p_foto is null then
    return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'foto_obligatoria', v_geo, v_placa, v_cont, v_epoca, p_dispositivo, v_vinc);
  end if;
  if pt.firma_requerida and p_firma is null then
    return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'firma_obligatoria', v_geo, v_placa, v_cont, v_epoca, p_dispositivo, v_vinc);
  end if;
  if pt.nota_requerida and nullif(btrim(coalesce(p_nota, '')), '') is null then
    return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'nota_obligatoria', v_geo, v_placa, v_cont, v_epoca, p_dispositivo, v_vinc);
  end if;
  if jsonb_typeof(v_resp) <> 'array' then v_resp := '[]'; end if;
  for t in select e from jsonb_array_elements(pt.tareas) e where coalesce((e ->> 'obligatoria')::boolean, false) loop
    if not exists (select 1 from jsonb_array_elements(v_resp) x where x ->> 'id' = t ->> 'id' and coalesce((x ->> 'hecha')::boolean, false)) then
      return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'tareas_obligatorias', v_geo, v_placa, v_cont, v_epoca, p_dispositivo, v_vinc);
    end if;
  end loop;

  -- Garantía mínima.
  v_grado := ron.grado(p_metodo, v_geo);
  v_min := coalesce(pt.grado_minimo, a.grado_minimo);
  if v_grado < v_min then
    return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'garantia_insuficiente', v_geo, v_placa, v_cont, v_epoca, p_dispositivo, v_vinc);
  end if;

  -- Orden e intervalo.
  select min(x.orden) into v_orden_esp from ron.pendientes(r) x;
  v_orden := (dp ->> 'orden')::int;
  if (r.definicion -> 'ruta' ->> 'orden_estricto')::boolean and v_orden is distinct from v_orden_esp then
    if a.rechazar_fuera_de_orden then
      return ron.rechazar(s, r, w, p_id, pt.id, p_metodo, v_leida, 'fuera_de_orden', v_geo, v_placa, v_cont, v_epoca, p_dispositivo, v_vinc);
    end if;
    v_marcas := array_append(v_marcas, 'fuera_de_orden');
  end if;
  v_prev := (select max(x.leida_en) from ron.lectura x where x.ronda_id = r.id and x.valida);
  if v_prev is null and not v_auto then v_prev := r.iniciada_declarada; end if;
  if v_prev is not null then
    v_int := greatest(0, extract(epoch from v_leida - v_prev)::int);
    if (dp ->> 'min_s') is not null and v_int < (dp ->> 'min_s')::int then v_marcas := array_append(v_marcas, 'intervalo_corto'); end if;
    if (dp ->> 'max_s') is not null and v_int > (dp ->> 'max_s')::int then v_marcas := array_append(v_marcas, 'intervalo_largo'); end if;
  end if;

  -- Contador de la placa: consumido solo cuando todo lo anterior ha pasado.
  if p_metodo = 'nfc_sdm' then
    select p.contador_max into v_max from dispositivos.placa p where p.id = v_placa;
    if v_max is not null and v_cont < v_max then v_marcas := array_append(v_marcas, 'contador_menor');
    elsif v_max is not null and v_cont - v_max > 50 then v_marcas := array_append(v_marcas, 'salto_de_contador'); end if;
    insert into dispositivos.lectura_placa (tenant_id, placa_id, epoca, contador, resultado, marcas, dispositivo_id, event_id)
    values (s.tenant, v_placa, v_epoca, v_cont, case when 'salto_de_contador' = any (v_marcas) then 'aceptada_salto' else 'aceptada' end,
            array(select m from unnest(v_marcas) m where m in ('contador_menor', 'salto_de_contador')),
            case when v_vinc then p_dispositivo end, p_id);
    if v_max is null or v_cont > v_max then
      update dispositivos.placa set contador_max = v_cont, contador_max_en = v_ahora where id = v_placa;
    end if;
  end if;

  v_foto := ron.archivo_guardar(s.tenant, s.actor, 'foto', p_foto);
  v_firma := ron.archivo_guardar(s.tenant, s.actor, 'firma', p_firma);

  -- Al libro inalterable: método y garantía de la lectura.
  v_res := ledger.ingerir(s.tenant, jsonb_strip_nulls(jsonb_build_object(
      'event_id', p_id, 'origen', 'servidor', 'worker_ref', w, 'event_type', 'ronda.punto', 'schema_version', 1,
      't_wall', to_char(v_leida at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'declared_time_quality', 'no_anclada',
      'declared_metodo', p_metodo, 'declared_g_level', v_grado,
      'geocerca', case when v_geo in ('dentro', 'fuera', 'desconocida') then v_geo end,
      'trust_reasons', case when cardinality(v_marcas) > 0 then to_jsonb(v_marcas[1:20]) end))::text, null, null, false, s.actor);
  if v_res ->> 'estado' not in ('creado', 'duplicado') then
    raise exception 'El libro rechazó la lectura: %', v_res ->> 'motivo' using errcode = '22023';
  end if;
  v_seq := (v_res ->> 'seq')::bigint;

  insert into ron.lectura (id, tenant_id, ronda_id, punto_id, worker_ref, valida, motivo, metodo, grado, leida_en, geocerca, distancia_m,
                           dispositivo_id, dispositivo_vinculado, placa_id, placa_epoca, placa_contador, qr_slot, orden_esperado, orden_leido,
                           intervalo_s, marcas, nota, respuestas, foto_id, firma_id, evento_seq)
  values (p_id, s.tenant, r.id, pt.id, w, true, null, p_metodo, v_grado, v_leida, v_geo, v_dist, case when v_vinc then p_dispositivo end, v_vinc,
          v_placa, v_epoca, v_cont, v_slot, v_orden_esp, v_orden, v_int, v_marcas,
          nullif(left(btrim(coalesce(p_nota, '')), 1000), ''), v_resp, v_foto, v_firma, v_seq);

  -- Alertas de la lectura.
  v_x := to_char(r.inicio_previsto at time zone 'Europe/Madrid', 'HH24:MI');
  if 'fuera_de_orden' = any (v_marcas) then
    perform ron.alertar(s.tenant, r.sede_id, r.id, pt.id, w, 'punto_fuera_de_orden', 'aviso', 'lectura:' || p_id || ':orden',
      jsonb_build_object('ronda', r.nombre, 'punto', pt.nombre, 'esperado', v_orden_esp, 'leido', v_orden),
      format('Punto fuera de orden: «%s» en la ronda «%s» de las %s.', pt.nombre, r.nombre, v_x));
  end if;
  if 'intervalo_corto' = any (v_marcas) then
    perform ron.alertar(s.tenant, r.sede_id, r.id, pt.id, w, 'intervalo_corto', 'alerta', 'lectura:' || p_id || ':corto',
      jsonb_build_object('ronda', r.nombre, 'punto', pt.nombre, 'intervalo_s', v_int, 'minimo_s', dp ->> 'min_s'),
      format('Tiempo por debajo del mínimo hasta «%s» (%s s) en la ronda «%s».', pt.nombre, v_int, r.nombre));
  end if;
  if 'intervalo_largo' = any (v_marcas) then
    perform ron.alertar(s.tenant, r.sede_id, r.id, pt.id, w, 'intervalo_largo', case when pt.critico then 'alerta' else 'aviso' end, 'lectura:' || p_id || ':largo',
      jsonb_build_object('ronda', r.nombre, 'punto', pt.nombre, 'intervalo_s', v_int, 'maximo_s', dp ->> 'max_s'),
      format('Tiempo por encima del máximo hasta «%s» (%s s) en la ronda «%s».', pt.nombre, v_int, r.nombre));
  end if;
  if 'fuera_de_geocerca' = any (v_marcas) then
    perform ron.alertar(s.tenant, r.sede_id, r.id, pt.id, w, 'fuera_de_geocerca', 'aviso', 'lectura:' || p_id || ':geo',
      jsonb_build_object('ronda', r.nombre, 'punto', pt.nombre, 'distancia_m', v_dist),
      format('Lectura fuera de la zona del punto «%s» en la ronda «%s».', pt.nombre, r.nombre));
  end if;
  if 'dispositivo_no_vinculado' = any (v_marcas) then
    perform ron.alertar(s.tenant, r.sede_id, r.id, pt.id, w, 'dispositivo_no_vinculado', 'alerta', 'lectura:' || p_id || ':dispositivo',
      jsonb_build_object('ronda', r.nombre, 'punto', pt.nombre),
      format('Lectura desde un dispositivo no vinculado en «%s» (ronda «%s»).', pt.nombre, r.nombre));
  end if;

  -- Si ya no queda ningún punto por resolver, la ronda se cierra sola.
  select count(*) into v_pend from ron.pendientes(r);
  v_ronda_estado := 'en_curso';
  if v_pend = 0 then v_ronda_estado := ron.cerrar_ronda(s.tenant, r.id, 'automatico', v_ahora); end if;
  return jsonb_build_object('estado', 'aceptada', 'id', p_id, 'punto', pt.id, 'nombre', pt.nombre, 'grado', v_grado, 'marcas', to_jsonb(v_marcas),
                            'geocerca', v_geo, 'ronda_estado', v_ronda_estado, 'pendientes', v_pend, 'evento_seq', v_seq);
end $$;

-- Estado de una ronda y qué falta, para quien la ejecuta.
create function ron.saltar_interno(s l1.sesion, p_id uuid, p_ronda uuid, p_punto uuid, p_motivo text, p_foto jsonb, p_declarada timestamptz) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r ron.ronda;
  w uuid;
  pt ron.punto;
  v_ahora timestamptz := clock_timestamp();
  v_foto uuid;
  v_pend int;
  v_estado text := 'en_curso';
begin
  perform app.exigir_modulo_en(s.tenant, 'rondas');
  if exists (select 1 from ron.salto x where x.id = p_id and x.tenant_id = s.tenant) then
    return jsonb_build_object('id', p_id, 'repetido', true);
  end if;
  select * into r from ron.ronda x where x.tenant_id = s.tenant and x.id = p_ronda for update;
  if not found then raise exception 'La ronda no existe' using errcode = '42501'; end if;
  w := ron.tomar_ejecutor(s, r);
  select * into r from ron.ronda x where x.id = r.id;
  if r.estado not in ('programada', 'en_curso') then raise exception 'La ronda ya está %', r.estado using errcode = '22023'; end if;
  select * into pt from ron.punto x where x.tenant_id = s.tenant and x.id = p_punto;
  if not found or not exists (select 1 from ron.pendientes(r) x where x.punto = p_punto) then
    raise exception 'Ese punto no está pendiente en la ronda' using errcode = '22023';
  end if;
  if nullif(btrim(coalesce(p_motivo, '')), '') is null then raise exception 'Indica el motivo' using errcode = '22023'; end if;
  if r.estado = 'programada' then r := ron.iniciar_ronda(r, p_declarada, v_ahora); end if;
  v_foto := ron.archivo_guardar(s.tenant, s.actor, 'foto', p_foto);
  insert into ron.salto (id, tenant_id, ronda_id, punto_id, worker_ref, motivo, foto_id, declarado_en)
  values (p_id, s.tenant, r.id, p_punto, w, left(btrim(p_motivo), 300), v_foto,
          case when p_declarada between v_ahora - interval '3 days' and v_ahora + interval '5 minutes' then p_declarada else v_ahora end);
  perform ron.alertar(s.tenant, r.sede_id, r.id, p_punto, w, 'salto_justificado', 'aviso', 'salto:' || p_id,
    jsonb_build_object('ronda', r.nombre, 'punto', pt.nombre, 'motivo', left(btrim(p_motivo), 300)),
    format('Punto saltado con justificación: «%s» en la ronda «%s» (%s).', pt.nombre, r.nombre, left(btrim(p_motivo), 120)));
  select count(*) into v_pend from ron.pendientes(r);
  if v_pend = 0 then v_estado := ron.cerrar_ronda(s.tenant, r.id, 'automatico', v_ahora); end if;
  return jsonb_build_object('id', p_id, 'repetido', false, 'ronda_estado', v_estado, 'pendientes', v_pend);
end $$;

-- ---------------------------------------------------------------------------------------------
-- 7. API de configuración: ajustes, puntos, rutas y programaciones
-- ---------------------------------------------------------------------------------------------

create function api.ron_guardar_ajuste(p_geocerca_modo text, p_precision_max_m int, p_exigir_dispositivo text, p_grado_minimo int,
  p_rechazar_fuera_de_orden boolean, p_permitir_alternativa_manual boolean, p_tolerancia_inicio_min int, p_tolerancia_fin_min int,
  p_ventana_sin_red_h int, p_qr_dinamico_ventana_s int, p_destinatarios text, p_marca_nombre text, p_marca_color text,
  p_nombres_en_enlace boolean, p_fotos_en_enlace boolean) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_dest text := nullif(btrim(coalesce(p_destinatarios, '')), '');
  v_d text;
begin
  perform app.exigir_modulo('rondas');
  perform l1.exigir_admin_mfa(s);
  if v_dest is not null then
    foreach v_d in array string_to_array(v_dest, ',') loop
      if btrim(v_d) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
        raise exception 'Correo de aviso no válido: %', left(btrim(v_d), 60) using errcode = '22023';
      end if;
    end loop;
  end if;
  insert into ron.ajuste (tenant_id, geocerca_modo, precision_max_m, exigir_dispositivo, grado_minimo, rechazar_fuera_de_orden, permitir_alternativa_manual,
    tolerancia_inicio_min, tolerancia_fin_min, ventana_sin_red_h, qr_dinamico_ventana_s, destinatarios, marca_nombre, marca_color, nombres_en_enlace,
    fotos_en_enlace, actualizado_por, actualizado_en)
  values (s.tenant, p_geocerca_modo, p_precision_max_m, p_exigir_dispositivo, p_grado_minimo, p_rechazar_fuera_de_orden, p_permitir_alternativa_manual,
    p_tolerancia_inicio_min, p_tolerancia_fin_min, p_ventana_sin_red_h, p_qr_dinamico_ventana_s, v_dest, nullif(btrim(coalesce(p_marca_nombre, '')), ''),
    coalesce(p_marca_color, '#0B7A6F'), p_nombres_en_enlace, p_fotos_en_enlace, s.actor, now())
  on conflict (tenant_id) do update set geocerca_modo = excluded.geocerca_modo, precision_max_m = excluded.precision_max_m,
    exigir_dispositivo = excluded.exigir_dispositivo, grado_minimo = excluded.grado_minimo, rechazar_fuera_de_orden = excluded.rechazar_fuera_de_orden,
    permitir_alternativa_manual = excluded.permitir_alternativa_manual, tolerancia_inicio_min = excluded.tolerancia_inicio_min,
    tolerancia_fin_min = excluded.tolerancia_fin_min, ventana_sin_red_h = excluded.ventana_sin_red_h, qr_dinamico_ventana_s = excluded.qr_dinamico_ventana_s,
    destinatarios = excluded.destinatarios, marca_nombre = excluded.marca_nombre, marca_color = excluded.marca_color,
    nombres_en_enlace = excluded.nombres_en_enlace, fotos_en_enlace = excluded.fotos_en_enlace, actualizado_por = excluded.actualizado_por,
    actualizado_en = excluded.actualizado_en;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.ajuste', 'ron.ajuste:' || s.tenant, null,
    jsonb_build_object('geocerca_modo', p_geocerca_modo, 'exigir_dispositivo', p_exigir_dispositivo, 'grado_minimo', p_grado_minimo)::text);
  return true;
end $$;

create function api.ron_guardar_punto(p_id uuid, p_sede uuid, p_nombre text, p_zona uuid, p_metodo text, p_orden int, p_lat numeric, p_lon numeric,
  p_radio_m int, p_instrucciones text, p_tareas jsonb, p_foto_requerida boolean, p_firma_requerida boolean, p_nota_requerida boolean,
  p_grado_minimo int, p_critico boolean, p_activo boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p ron.punto;
  v_tareas jsonb := coalesce(p_tareas, '[]');
  t jsonb;
  v_n bigint;
  v_codigo text;
begin
  perform app.exigir_modulo('rondas');
  perform l4.exigir_sede(s, p_sede);
  if p_id is null or p_metodo is null or p_metodo not in ('nfc_sdm', 'qr_dinamico', 'qr_fijo', 'manual_foto') then
    raise exception 'Datos del punto no válidos' using errcode = '22023';
  end if;
  if p_zona is not null and not exists (select 1 from core.zona z where z.tenant_id = s.tenant and z.id = p_zona and z.sede_id = p_sede) then
    raise exception 'La zona no es de esa sede' using errcode = '22023';
  end if;
  if jsonb_typeof(v_tareas) <> 'array' or jsonb_array_length(v_tareas) > 30 then raise exception 'Lista de comprobación no válida' using errcode = '22023'; end if;
  for t in select e from jsonb_array_elements(v_tareas) e loop
    if jsonb_typeof(t) <> 'object' or coalesce(t ->> 'id', '') !~ '^[A-Za-z0-9_-]{1,40}$' or length(btrim(coalesce(t ->> 'texto', ''))) not between 1 and 200 then
      raise exception 'Cada comprobación necesita identificador y texto' using errcode = '22023';
    end if;
  end loop;
  select * into p from ron.punto x where x.id = p_id;
  if found then
    if p.tenant_id <> s.tenant then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    if p.sede_id <> p_sede then raise exception 'Un punto no cambia de sede' using errcode = '22023'; end if;
    update ron.punto set nombre = btrim(p_nombre), zona_id = p_zona, metodo = p_metodo, orden = coalesce(p_orden, 0), latitud = p_lat, longitud = p_lon,
           radio_m = p_radio_m, instrucciones = nullif(btrim(coalesce(p_instrucciones, '')), ''), tareas = v_tareas,
           foto_requerida = coalesce(p_foto_requerida, false), firma_requerida = coalesce(p_firma_requerida, false),
           nota_requerida = coalesce(p_nota_requerida, false), grado_minimo = p_grado_minimo, critico = coalesce(p_critico, false),
           activo = coalesce(p_activo, true)
     where id = p_id;
    return jsonb_build_object('id', p_id, 'codigo', p.codigo, 'creado', false);
  end if;
  insert into ron.secuencia (tenant_id, ultimo) values (s.tenant, 1)
  on conflict (tenant_id) do update set ultimo = ron.secuencia.ultimo + 1 returning ultimo into v_n;
  v_codigo := 'PC-' || lpad(v_n::text, 4, '0');
  insert into ron.punto (id, tenant_id, sede_id, zona_id, codigo, nombre, metodo, orden, latitud, longitud, radio_m, instrucciones, tareas,
                         foto_requerida, firma_requerida, nota_requerida, grado_minimo, critico, activo, creado_por)
  values (p_id, s.tenant, p_sede, p_zona, v_codigo, btrim(p_nombre), p_metodo, coalesce(p_orden, 0), p_lat, p_lon, p_radio_m,
          nullif(btrim(coalesce(p_instrucciones, '')), ''), v_tareas, coalesce(p_foto_requerida, false), coalesce(p_firma_requerida, false),
          coalesce(p_nota_requerida, false), p_grado_minimo, coalesce(p_critico, false), coalesce(p_activo, true), s.actor);
  return jsonb_build_object('id', p_id, 'codigo', v_codigo, 'creado', true);
end $$;

-- Pone o quita la placa NFC de un punto (módulo placas_nfc). Una placa solo sirve a un punto.
create function api.ron_asignar_placa(p_punto uuid, p_placa uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p ron.punto;
  pl dispositivos.placa;
begin
  perform app.exigir_modulo('rondas');
  select * into p from ron.punto x where x.tenant_id = s.tenant and x.id = p_punto for update;
  if not found then raise exception 'El punto no existe' using errcode = '42501'; end if;
  perform l4.exigir_sede(s, p.sede_id);
  if p_placa is not null then
    perform app.exigir_modulo('placas_nfc');
    select * into pl from dispositivos.placa x where x.tenant_id = s.tenant and x.id = p_placa;
    if not found then raise exception 'La placa no existe en el cliente' using errcode = '42501'; end if;
    if pl.estado <> 'activa' then raise exception 'La placa no está activa (está %)', pl.estado using errcode = '22023'; end if;
    if pl.sede_id is not null and pl.sede_id <> p.sede_id then raise exception 'La placa es de otra sede' using errcode = '22023'; end if;
    if exists (select 1 from ron.punto x where x.tenant_id = s.tenant and x.placa_id = p_placa and x.id <> p.id) then
      raise exception 'Esa placa ya sirve a otro punto' using errcode = '22023';
    end if;
  end if;
  update ron.punto set placa_id = p_placa where id = p.id;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.placa', 'ron.punto:' || p.id, p.placa_id::text, p_placa::text);
  return true;
end $$;

-- Placas activas del cliente y a qué punto sirven (solo quien gestiona).
create function api.ron_placas() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('rondas');
  perform ron.exigir_gestor(s);
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'uid_fin', right(encode(p.uid, 'hex'), 4), 'estado', p.estado, 'sede_id', p.sede_id,
            'zona_id', p.zona_id, 'punto_id', x.id, 'punto', x.nombre) order by p.activada_en nulls last, p.id)
     from dispositivos.placa p left join ron.punto x on x.tenant_id = p.tenant_id and x.placa_id = p.id
    where p.tenant_id = s.tenant and p.estado in ('activa', 'reserva')), '[]');
end $$;

-- Código para imprimir en la etiqueta de un punto (QR fijo) o para el rótulo de la placa.
create function api.ron_codigo_punto(p_punto uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p ron.punto;
begin
  perform app.exigir_modulo('rondas');
  select * into p from ron.punto x where x.tenant_id = s.tenant and x.id = p_punto;
  if not found then raise exception 'El punto no existe' using errcode = '42501'; end if;
  perform l4.exigir_sede(s, p.sede_id);
  return jsonb_build_object('codigo', p.codigo, 'nombre', p.nombre, 'qr_fijo', ron.codigo_fijo(p), 'version', p.qr_version, 'metodo', p.metodo);
end $$;

-- Cambia la versión del QR fijo: las etiquetas impresas con la versión anterior dejan de valer.
create function api.ron_rotar_qr(p_punto uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p ron.punto;
begin
  perform app.exigir_modulo('rondas');
  select * into p from ron.punto x where x.tenant_id = s.tenant and x.id = p_punto for update;
  if not found then raise exception 'El punto no existe' using errcode = '42501'; end if;
  perform l4.exigir_sede(s, p.sede_id);
  update ron.punto set qr_version = qr_version + 1 where id = p.id returning * into p;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.qr_rotado', 'ron.punto:' || p.id, null, jsonb_build_object('version', p.qr_version)::text);
  return jsonb_build_object('codigo', p.codigo, 'qr_fijo', ron.codigo_fijo(p), 'version', p.qr_version);
end $$;

-- QR dinámico del punto para la ventana en curso: lo muestra una pantalla en el punto y cambia cada pocos minutos.
create function api.ron_qr_dinamico(p_punto uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p ron.punto;
  a ron.ajuste;
  v_slot bigint;
begin
  perform app.exigir_modulo('rondas');
  select * into p from ron.punto x where x.tenant_id = s.tenant and x.id = p_punto;
  if not found then raise exception 'El punto no existe' using errcode = '42501'; end if;
  perform l4.exigir_sede(s, p.sede_id);
  a := ron.ajuste_de(s.tenant);
  v_slot := (floor(extract(epoch from clock_timestamp()) / a.qr_dinamico_ventana_s) * a.qr_dinamico_ventana_s)::bigint;
  return jsonb_build_object('codigo', p.codigo, 'nombre', p.nombre, 'qr', ron.codigo_dinamico(p, v_slot), 'ventana_s', a.qr_dinamico_ventana_s,
                            'valido_hasta', to_timestamp(v_slot + a.qr_dinamico_ventana_s));
end $$;

create function api.ron_guardar_ruta(p_id uuid, p_sede uuid, p_nombre text, p_descripcion text, p_orden_estricto boolean, p_duracion_min int,
                                     p_activa boolean, p_puntos jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r ron.ruta;
  e jsonb;
  i int := 0;
  v_punto uuid;
  v_ver int := 1;
begin
  perform app.exigir_modulo('rondas');
  perform l4.exigir_sede(s, p_sede);
  if p_id is null or jsonb_typeof(coalesce(p_puntos, 'null')) <> 'array' or jsonb_array_length(p_puntos) not between 1 and 200 then
    raise exception 'La ruta necesita entre 1 y 200 puntos' using errcode = '22023';
  end if;
  select * into r from ron.ruta x where x.id = p_id;
  if found then
    if r.tenant_id <> s.tenant then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    if r.sede_id <> p_sede then raise exception 'Una ruta no cambia de sede' using errcode = '22023'; end if;
    update ron.ruta set nombre = btrim(p_nombre), descripcion = nullif(btrim(coalesce(p_descripcion, '')), ''),
           orden_estricto = coalesce(p_orden_estricto, true), duracion_min = coalesce(p_duracion_min, 60), activa = coalesce(p_activa, true),
           version = version + 1, actualizado_en = now()
     where id = p_id returning version into v_ver;
    delete from ron.ruta_punto where ruta_id = p_id;
  else
    insert into ron.ruta (id, tenant_id, sede_id, nombre, descripcion, orden_estricto, duracion_min, activa, creado_por)
    values (p_id, s.tenant, p_sede, btrim(p_nombre), nullif(btrim(coalesce(p_descripcion, '')), ''), coalesce(p_orden_estricto, true),
            coalesce(p_duracion_min, 60), coalesce(p_activa, true), s.actor);
  end if;
  for e in select x from jsonb_array_elements(p_puntos) x loop
    i := i + 1;
    v_punto := (e ->> 'punto')::uuid;
    if not exists (select 1 from ron.punto p where p.tenant_id = s.tenant and p.id = v_punto and p.sede_id = p_sede) then
      raise exception 'El punto % no es de esa sede', i using errcode = '22023';
    end if;
    insert into ron.ruta_punto (tenant_id, ruta_id, punto_id, orden, obligatorio, min_s, max_s)
    values (s.tenant, p_id, v_punto, i, coalesce((e ->> 'obligatorio')::boolean, true), (e ->> 'min_s')::int, (e ->> 'max_s')::int);
  end loop;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.ruta', 'ron.ruta:' || p_id, null, jsonb_build_object('version', v_ver, 'puntos', i)::text);
  return jsonb_build_object('id', p_id, 'version', v_ver, 'puntos', i);
end $$;

create function api.ron_guardar_programacion(p_id uuid, p_ruta uuid, p_nombre text, p_modo text, p_cada_min int, p_hora_inicio time, p_hora_fin time,
  p_horas time[], p_dias int[], p_duracion_min int, p_tol_inicio int, p_tol_fin int, p_asignacion text, p_worker uuid, p_puesto uuid,
  p_desde date, p_hasta date, p_activa boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r ron.ruta;
  p ron.programacion;
  v_n int;
begin
  perform app.exigir_modulo('rondas');
  select * into r from ron.ruta x where x.tenant_id = s.tenant and x.id = p_ruta;
  if not found then raise exception 'La ruta no existe' using errcode = '42501'; end if;
  perform l4.exigir_sede(s, r.sede_id);
  if p_asignacion = 'persona' and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker) then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '22023';
  end if;
  select * into p from ron.programacion x where x.id = p_id;
  if found and p.tenant_id <> s.tenant then raise exception 'Identificador en uso' using errcode = '42501'; end if;
  if found then
    update ron.programacion set ruta_id = p_ruta, sede_id = r.sede_id, nombre = btrim(p_nombre), modo = p_modo, cada_min = p_cada_min,
           hora_inicio = p_hora_inicio, hora_fin = p_hora_fin, horas = coalesce(p_horas, '{}'), dias = coalesce(p_dias, '{1,2,3,4,5,6,7}'),
           duracion_min = coalesce(p_duracion_min, 60), tolerancia_inicio_min = p_tol_inicio, tolerancia_fin_min = p_tol_fin,
           asignacion = p_asignacion, worker_ref = p_worker, puesto_id = p_puesto, desde = coalesce(p_desde, desde), hasta = p_hasta,
           activa = coalesce(p_activa, true)
     where id = p_id returning * into p;
  else
    insert into ron.programacion (id, tenant_id, ruta_id, sede_id, nombre, modo, cada_min, hora_inicio, hora_fin, horas, dias, duracion_min,
      tolerancia_inicio_min, tolerancia_fin_min, asignacion, worker_ref, puesto_id, desde, hasta, activa, creado_por)
    values (p_id, s.tenant, p_ruta, r.sede_id, btrim(p_nombre), p_modo, p_cada_min, p_hora_inicio, p_hora_fin, coalesce(p_horas, '{}'),
      coalesce(p_dias, '{1,2,3,4,5,6,7}'), coalesce(p_duracion_min, 60), p_tol_inicio, p_tol_fin, p_asignacion, p_worker, p_puesto,
      coalesce(p_desde, current_date), p_hasta, coalesce(p_activa, true), s.actor)
    returning * into p;
  end if;
  v_n := ron.generar_programacion(p, current_date + 3);
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.programacion', 'ron.programacion:' || p_id, null, jsonb_build_object('generadas', v_n)::text);
  return jsonb_build_object('id', p_id, 'generadas', v_n);
end $$;

-- Genera las rondas de las programaciones de las sedes de quien llama hasta una fecha.
create function api.ron_generar(p_hasta date default null) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p ron.programacion;
  v_n int := 0;
  v_hasta date := least(coalesce(p_hasta, current_date + 3), current_date + 45);
begin
  perform app.exigir_modulo('rondas');
  perform l1.exigir_gestion(s);
  for p in select * from ron.programacion x where x.tenant_id = s.tenant and x.activa and (s.rol = 'admin_tenant' or x.sede_id = any (s.sedes)) loop
    v_n := v_n + ron.generar_programacion(p, v_hasta);
  end loop;
  return v_n;
end $$;

create function api.ron_ronda_puntual(p_id uuid, p_ruta uuid, p_inicio timestamptz, p_duracion_min int, p_worker uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r ron.ruta;
  a ron.ajuste := ron.ajuste_de(app.current_tenant_id());
  v_ok boolean;
begin
  perform app.exigir_modulo('rondas');
  select * into r from ron.ruta x where x.tenant_id = s.tenant and x.id = p_ruta;
  if not found then raise exception 'La ruta no existe' using errcode = '42501'; end if;
  perform ron.exigir_operador(s, r.sede_id);
  if p_worker is not null and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker) then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '22023';
  end if;
  v_ok := ron.crear_ronda(s.tenant, p_id, p_ruta, null, p_inicio, coalesce(p_duracion_min, r.duracion_min), a.tolerancia_inicio_min, a.tolerancia_fin_min, p_worker, s.actor);
  return jsonb_build_object('id', p_id, 'creada', v_ok);
end $$;

create function api.ron_asignar(p_ronda uuid, p_worker uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r ron.ronda;
begin
  perform app.exigir_modulo('rondas');
  select * into r from ron.ronda x where x.tenant_id = s.tenant and x.id = p_ronda for update;
  if not found then raise exception 'La ronda no existe' using errcode = '42501'; end if;
  perform ron.exigir_operador(s, r.sede_id);
  if r.estado <> 'programada' then raise exception 'Solo se reasigna una ronda sin empezar' using errcode = '22023'; end if;
  if p_worker is not null and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker and t.estado <> 'baja') then
    raise exception 'El trabajador no está disponible' using errcode = '22023';
  end if;
  update ron.ronda set worker_ref = p_worker, sin_asignar = p_worker is null where id = r.id;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.asignar', 'ron.ronda:' || r.id, r.worker_ref::text, p_worker::text);
  return true;
end $$;

create function api.ron_cancelar(p_ronda uuid, p_motivo text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r ron.ronda;
begin
  perform app.exigir_modulo('rondas');
  select * into r from ron.ronda x where x.tenant_id = s.tenant and x.id = p_ronda for update;
  if not found then raise exception 'La ronda no existe' using errcode = '42501'; end if;
  perform ron.exigir_operador(s, r.sede_id);
  if r.estado = 'cancelada' then return true; end if;
  if r.estado not in ('programada', 'en_curso') then raise exception 'La ronda ya está %', r.estado using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_motivo, '')), '') is null then raise exception 'Indica el motivo' using errcode = '22023'; end if;
  update ron.ronda set estado = 'cancelada', cerrada_en = clock_timestamp(), motivo_cancelacion = left(btrim(p_motivo), 300) where id = r.id;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.cancelar', 'ron.ronda:' || r.id, null, jsonb_build_object('motivo', left(btrim(p_motivo), 100))::text);
  return true;
end $$;

create function api.ron_prorroga(p_ronda uuid, p_minutos int, p_motivo text) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r ron.ronda;
begin
  perform app.exigir_modulo('rondas');
  select * into r from ron.ronda x where x.tenant_id = s.tenant and x.id = p_ronda for update;
  if not found then raise exception 'La ronda no existe' using errcode = '42501'; end if;
  perform ron.exigir_operador(s, r.sede_id);
  if r.estado not in ('programada', 'en_curso') then raise exception 'La ronda ya está %', r.estado using errcode = '22023'; end if;
  if p_minutos is null or p_minutos < 1 or r.prorroga_min + p_minutos > 720 then raise exception 'Prórroga no válida (hasta 720 minutos en total)' using errcode = '22023'; end if;
  update ron.ronda set prorroga_min = prorroga_min + p_minutos where id = r.id returning prorroga_min into p_minutos;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.prorroga', 'ron.ronda:' || r.id, null,
    jsonb_build_object('total_min', p_minutos, 'motivo', left(coalesce(p_motivo, ''), 100))::text);
  return p_minutos;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 8. API del trabajador: agenda, ejecución, incidencias
-- ---------------------------------------------------------------------------------------------

create function ron.fila_ronda(r ron.ronda, p_detalle boolean) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select jsonb_build_object(
    'id', r.id, 'sede_id', r.sede_id, 'ruta_id', r.ruta_id, 'nombre', r.nombre, 'inicio_previsto', r.inicio_previsto, 'fin_previsto', r.fin_previsto,
    'tolerancia_inicio_min', r.tolerancia_inicio_min, 'tolerancia_fin_min', r.tolerancia_fin_min, 'prorroga_min', r.prorroga_min,
    'estado', r.estado, 'worker_ref', r.worker_ref, 'sin_asignar', r.sin_asignar, 'iniciada_en', r.iniciada_en, 'cerrada_en', r.cerrada_en,
    'marcas', to_jsonb(r.marcas), 'orden_estricto', (r.definicion -> 'ruta' ->> 'orden_estricto')::boolean,
    'puntos', case when p_detalle then r.definicion -> 'puntos' else null end,
    'lecturas', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'punto', l.punto_id, 'valida', l.valida, 'motivo', l.motivo, 'leida_en', l.leida_en,
                   'metodo', l.metodo, 'grado', l.grado, 'marcas', to_jsonb(l.marcas)) order by l.leida_en), '[]')
                   from ron.lectura l where l.ronda_id = r.id),
    'saltos', (select coalesce(jsonb_agg(jsonb_build_object('punto', x.punto_id, 'motivo', x.motivo)), '[]') from ron.salto x where x.ronda_id = r.id))
$$;

create function api.ron_mis_rondas(p_desde timestamptz, p_hasta timestamptz) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_refs uuid[] := array[]::uuid[];
begin
  perform app.exigir_modulo('rondas');
  perform ron.evaluar_si_toca(s.tenant, 30);
  select coalesce(array_agg(t.worker_ref), '{}') into v_refs from core.trabajador t where t.tenant_id = s.tenant and t.user_id = s.usuario;
  return coalesce((select jsonb_agg(ron.fila_ronda(r, true) order by r.inicio_previsto) from ron.ronda r
     where r.tenant_id = s.tenant and r.estado <> 'cancelada'
       and r.inicio_previsto >= coalesce(p_desde, now() - interval '1 day') and r.inicio_previsto < coalesce(p_hasta, now() + interval '2 days')
       and (r.worker_ref = any (v_refs) or (r.worker_ref is null and r.estado in ('programada', 'en_curso') and r.sede_id = any (s.sedes)))), '[]');
end $$;

create function api.ron_iniciar(p_ronda uuid, p_declarada timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r ron.ronda;
  v_ahora timestamptz := clock_timestamp();
  v_leida timestamptz := coalesce(p_declarada, clock_timestamp());
begin
  perform app.exigir_modulo('rondas');
  select * into r from ron.ronda x where x.tenant_id = s.tenant and x.id = p_ronda for update;
  if not found then raise exception 'La ronda no existe' using errcode = '42501'; end if;
  perform ron.tomar_ejecutor(s, r);
  select * into r from ron.ronda x where x.id = r.id;
  if r.estado in ('omitida', 'incompleta') and ron.reabrir_si_procede(r, v_leida, v_ahora) then
    select * into r from ron.ronda x where x.id = r.id;
  end if;
  if r.estado = 'programada' then r := ron.iniciar_ronda(r, p_declarada, v_ahora); end if;
  return jsonb_build_object('id', r.id, 'estado', r.estado, 'marcas', to_jsonb(r.marcas));
end $$;

-- QR y manual con foto, con la sesión de PostgREST. La placa NFC entra por la función de borde (ron.borde_leer_punto).
create function api.ron_leer_punto(p_id uuid, p_ronda uuid, p_punto uuid, p_metodo text, p_lectura text, p_declarada timestamptz,
  p_lat double precision, p_lon double precision, p_precision int, p_nota text, p_respuestas jsonb, p_foto jsonb, p_firma jsonb, p_dispositivo uuid)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  if p_metodo = 'nfc_sdm' then
    raise exception 'La placa NFC solo se verifica por la vía firmada (función ronda-lectura)' using errcode = '22023';
  end if;
  return ron.leer_interno(s, p_id, p_ronda, p_punto, p_metodo, p_lectura, p_declarada, p_lat, p_lon, p_precision, p_nota, p_respuestas, p_foto, p_firma,
                          p_dispositivo, null);
end $$;

-- Lectura de la placa NFC. Solo la ejecuta el servicio de confianza (rol kanten_borde, con la clave de envoltura de las placas en la
-- sesión), que ya ha verificado el token de la persona. Verifica el mensaje SDM y llama al mismo núcleo que las demás lecturas.
create function ron.borde_leer_punto(p_usuario uuid, p_mfa boolean, p_id uuid, p_ronda uuid, p_punto uuid, p_sdm text, p_declarada timestamptz,
  p_lat double precision, p_lon double precision, p_precision int, p_nota text, p_respuestas jsonb, p_foto jsonb, p_firma jsonb, p_dispositivo uuid)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  ru core.rol_usuario%rowtype;
  s l1.sesion;
  v record;
  v_nfc jsonb;
begin
  select * into ru from core.rol_usuario r where r.user_id = p_usuario;
  if not found or ru.rol is null or ru.rol = 'superadmin' or ru.tenant_id is null then
    return jsonb_build_object('estado', 'rechazada', 'motivo', 'sin_rol_vigente');
  end if;
  s.tenant := ru.tenant_id; s.rol := ru.rol; s.usuario := p_usuario; s.sedes := coalesce(ru.sedes, '{}'); s.mfa := coalesce(p_mfa, false);
  s.actor := ledger.seudonimo_autor(ru.tenant_id, p_usuario);
  perform app.exigir_modulo_en(s.tenant, 'rondas');
  perform app.exigir_modulo_en(s.tenant, 'placas_nfc');
  if exists (select 1 from ron.lectura x where x.id = p_id) then
    v_nfc := null;
  else
    select * into v from dispositivos.verificar_sdm(s.tenant, p_sdm);
    v_nfc := jsonb_build_object('resultado', v.resultado, 'placa', v.o_placa, 'contador', v.o_contador, 'epoca', v.o_epoca);
  end if;
  return ron.leer_interno(s, p_id, p_ronda, p_punto, 'nfc_sdm', p_sdm, p_declarada, p_lat, p_lon, p_precision, p_nota, p_respuestas, p_foto, p_firma,
                          p_dispositivo, v_nfc);
end $$;

create function api.ron_saltar(p_id uuid, p_ronda uuid, p_punto uuid, p_motivo text, p_foto jsonb, p_declarada timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  return ron.saltar_interno(s, p_id, p_ronda, p_punto, p_motivo, p_foto, p_declarada);
end $$;

create function api.ron_cerrar(p_ronda uuid, p_declarada timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r ron.ronda;
  v_estado text;
  v_ahora timestamptz := clock_timestamp();
begin
  perform app.exigir_modulo('rondas');
  select * into r from ron.ronda x where x.tenant_id = s.tenant and x.id = p_ronda for update;
  if not found then raise exception 'La ronda no existe' using errcode = '42501'; end if;
  perform ron.tomar_ejecutor(s, r);
  select * into r from ron.ronda x where x.id = r.id;
  if r.estado in ('completada', 'incompleta', 'omitida', 'cancelada') then
    return jsonb_build_object('id', r.id, 'estado', r.estado, 'repetido', true);
  end if;
  if r.estado = 'programada' then r := ron.iniciar_ronda(r, p_declarada, v_ahora); end if;
  v_estado := ron.cerrar_ronda(s.tenant, r.id, 'manual', v_ahora);
  return jsonb_build_object('id', r.id, 'estado', v_estado, 'repetido', false);
end $$;

create function api.ron_incidencia(p_id uuid, p_sede uuid, p_ronda uuid, p_punto uuid, p_tipo text, p_urgencia text, p_descripcion text,
                                   p_foto jsonb, p_declarada timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r ron.ronda;
  v_sede uuid := p_sede;
  v_foto uuid;
  v_ahora timestamptz := clock_timestamp();
  v_w uuid;
  v_sev text;
  v_nombre text;
begin
  perform app.exigir_modulo('rondas');
  if exists (select 1 from ron.incidencia x where x.id = p_id and x.tenant_id = s.tenant) then
    return jsonb_build_object('id', p_id, 'repetido', true);
  end if;
  if p_ronda is not null then
    select * into r from ron.ronda x where x.tenant_id = s.tenant and x.id = p_ronda;
    if not found then raise exception 'La ronda no existe' using errcode = '42501'; end if;
    v_sede := r.sede_id;
  end if;
  if v_sede is null or not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = v_sede) then
    raise exception 'Indica la sede' using errcode = '22023';
  end if;
  if not (s.rol in ('admin_tenant', 'dispatcher') or v_sede = any (s.sedes)) then
    raise exception 'La sede está fuera de tu ámbito' using errcode = '42501';
  end if;
  if p_punto is not null and not exists (select 1 from ron.punto x where x.tenant_id = s.tenant and x.id = p_punto and x.sede_id = v_sede) then
    raise exception 'El punto no es de esa sede' using errcode = '22023';
  end if;
  if p_tipo not in ('anomalia', 'danio', 'intruso', 'averia', 'seguridad', 'acceso', 'otro') or p_urgencia not in ('baja', 'media', 'alta', 'critica') then
    raise exception 'Tipo o urgencia no válidos' using errcode = '22023';
  end if;
  v_w := ron.mi_worker(s);
  v_foto := ron.archivo_guardar(s.tenant, s.actor, 'foto', p_foto);
  insert into ron.incidencia (id, tenant_id, sede_id, ronda_id, punto_id, worker_ref, tipo, urgencia, descripcion, foto_id, declarada_en, creada_por)
  values (p_id, s.tenant, v_sede, p_ronda, p_punto, v_w, p_tipo, p_urgencia, btrim(p_descripcion), v_foto,
          case when p_declarada between v_ahora - interval '3 days' and v_ahora + interval '5 minutes' then p_declarada else v_ahora end, s.actor);
  v_sev := case p_urgencia when 'critica' then 'critica' when 'alta' then 'alerta' else 'aviso' end;
  select x.nombre into v_nombre from ron.punto x where x.tenant_id = s.tenant and x.id = p_punto;
  perform ron.alertar(s.tenant, v_sede, p_ronda, p_punto, v_w, 'incidencia', v_sev, 'incidencia:' || p_id,
    jsonb_build_object('incidencia', p_id, 'tipo', p_tipo, 'urgencia', p_urgencia, 'punto', v_nombre, 'con_foto', v_foto is not null),
    format('Incidencia %s (%s)%s: %s', p_urgencia, p_tipo, case when v_nombre is null then '' else ' en «' || v_nombre || '»' end, left(btrim(p_descripcion), 160)));
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.incidencia', 'ron.incidencia:' || p_id, null,
    jsonb_build_object('urgencia', p_urgencia, 'tipo', p_tipo, 'foto', (select encode(huella, 'hex') from ron.archivo where id = v_foto))::text);
  return jsonb_build_object('id', p_id, 'repetido', false);
end $$;

create function api.ron_incidencia_estado(p_id uuid, p_estado text, p_comentario text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  i ron.incidencia;
begin
  perform app.exigir_modulo('rondas');
  select * into i from ron.incidencia x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then raise exception 'La incidencia no existe' using errcode = '42501'; end if;
  perform ron.exigir_operador(s, i.sede_id);
  if p_estado not in ('reconocida', 'resuelta') then raise exception 'Estado no válido' using errcode = '22023'; end if;
  insert into ron.incidencia_estado (tenant_id, incidencia_id, estado, comentario, por) values (s.tenant, i.id, p_estado, left(p_comentario, 500), s.actor);
  return true;
end $$;

-- Foto o firma como data:. Quien gestiona, y quien la hizo.
create function api.ron_archivo(p_id uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f ron.archivo;
begin
  select * into f from ron.archivo x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then return null; end if;
  if s.rol = 'operario' and f.creado_por is distinct from s.actor then return null; end if;
  return 'data:' || f.mime || ';base64,' || encode(f.datos, 'base64');
end $$;

create function api.ron_nombres(p_refs uuid[]) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r uuid;
  v jsonb := '{}';
  n text;
begin
  perform ron.exigir_gestor(s);
  foreach r in array coalesce(p_refs, '{}') loop
    n := ron.nombre_ref(s.tenant, r);
    if n is not null then v := v || jsonb_build_object(r::text, n); end if;
  end loop;
  return v;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 9. Seguimiento en vivo y alertas (supervisor y dispatcher)
-- ---------------------------------------------------------------------------------------------

create function api.ron_evaluar() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('rondas');
  perform ron.exigir_gestor(s);
  return ron.evaluar(s.tenant, null);
end $$;

-- Rondas en curso, retrasadas, omitidas y completadas de una ventana, con su avance y el resumen.
create function api.ron_seguimiento(p_desde timestamptz default null, p_hasta timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_desde timestamptz := coalesce(p_desde, now() - interval '12 hours');
  v_hasta timestamptz := coalesce(p_hasta, now() + interval '12 hours');
  v_filas jsonb;
  v_ev timestamptz;
begin
  perform app.exigir_modulo('rondas');
  perform ron.exigir_gestor(s);
  perform ron.evaluar_si_toca(s.tenant, 15);
  select evaluado_en into v_ev from ron.latido where tenant_id = s.tenant;
  select coalesce(jsonb_agg(f order by (f ->> 'inicio_previsto')), '[]') into v_filas from (
    select jsonb_build_object(
        'id', r.id, 'nombre', r.nombre, 'sede_id', r.sede_id, 'ruta_id', r.ruta_id, 'inicio_previsto', r.inicio_previsto, 'fin_previsto', r.fin_previsto,
        'estado', r.estado, 'worker_ref', r.worker_ref, 'trabajador', ron.nombre_ref(r.tenant_id, r.worker_ref), 'sin_asignar', r.sin_asignar,
        'iniciada_en', r.iniciada_en, 'cerrada_en', r.cerrada_en, 'marcas', to_jsonb(r.marcas), 'prorroga_min', r.prorroga_min,
        'situacion', case r.estado
           when 'programada' then case when now() > r.inicio_previsto + make_interval(mins => r.tolerancia_inicio_min) then 'retrasada' else 'programada' end
           when 'en_curso' then case when now() > r.fin_previsto + make_interval(mins => r.prorroga_min) then 'retrasada' else 'en_curso' end
           else r.estado end,
        'puntos_total', jsonb_array_length(r.definicion -> 'puntos'),
        'puntos_leidos', (select count(*) from ron.lectura l where l.ronda_id = r.id and l.valida),
        'obligatorios_pendientes', (select count(*) from ron.pendientes(r) x where x.obligatorio),
        'siguiente', (select x.nombre from ron.pendientes(r) x limit 1),
        'alertas_abiertas', (select count(*) from ron.alerta a where a.ronda_id = r.id and a.estado <> 'cerrada')) as f
      from ron.ronda r
     where r.tenant_id = s.tenant and ron.ve_sede(r.tenant_id, r.sede_id)
       and ((r.inicio_previsto >= v_desde and r.inicio_previsto < v_hasta) or r.estado in ('programada', 'en_curso') and r.fin_previsto >= v_desde and r.inicio_previsto < v_hasta)) q;
  return jsonb_build_object('evaluado_en', v_ev, 'ahora', now(), 'rondas', v_filas,
    'resumen', (select coalesce(jsonb_object_agg(k, n), '{}') from (select f ->> 'situacion' k, count(*) n from jsonb_array_elements(v_filas) f group by 1) z),
    'alertas_abiertas', (select count(*) from ron.alerta a where a.tenant_id = s.tenant and a.estado <> 'cerrada'
                           and (a.sede_id is null and s.rol in ('admin_tenant', 'dispatcher') or a.sede_id is not null and ron.ve_sede(a.tenant_id, a.sede_id))));
end $$;

create function api.ron_detalle_ronda(p_ronda uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r ron.ronda;
begin
  perform app.exigir_modulo('rondas');
  perform ron.exigir_gestor(s);
  select * into r from ron.ronda x where x.tenant_id = s.tenant and x.id = p_ronda and ron.ve_sede(x.tenant_id, x.sede_id);
  if not found then raise exception 'La ronda no existe' using errcode = '42501'; end if;
  return ron.fila_ronda(r, true) || jsonb_build_object(
    'trabajador', ron.nombre_ref(r.tenant_id, r.worker_ref),
    'lecturas_detalle', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'punto', l.punto_id, 'valida', l.valida, 'motivo', l.motivo, 'metodo', l.metodo,
        'grado', l.grado, 'leida_en', l.leida_en, 'recibida_en', l.recibida_en, 'geocerca', l.geocerca, 'distancia_m', l.distancia_m,
        'dispositivo_vinculado', l.dispositivo_vinculado, 'intervalo_s', l.intervalo_s, 'orden_esperado', l.orden_esperado, 'orden_leido', l.orden_leido,
        'marcas', to_jsonb(l.marcas), 'nota', l.nota, 'foto', l.foto_id, 'firma', l.firma_id, 'evento_seq', l.evento_seq, 'huella', encode(l.huella, 'hex'))
        order by l.leida_en), '[]') from ron.lectura l where l.ronda_id = r.id),
    'incidencias', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'tipo', i.tipo, 'urgencia', i.urgencia, 'descripcion', i.descripcion,
        'foto', i.foto_id, 'declarada_en', i.declarada_en, 'punto', i.punto_id) order by i.declarada_en), '[]') from ron.incidencia i where i.ronda_id = r.id),
    'alertas', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'severidad', a.severidad, 'estado', a.estado, 'creada_en', a.creada_en,
        'detalle', a.detalle) order by a.creada_en), '[]') from ron.alerta a where a.ronda_id = r.id));
end $$;

create function api.ron_alerta_gestionar(p_id bigint, p_accion text, p_comentario text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a ron.alerta;
begin
  perform app.exigir_modulo('rondas');
  select * into a from ron.alerta x where x.tenant_id = s.tenant and x.id = p_id for update;
  if not found then raise exception 'La alerta no existe' using errcode = '42501'; end if;
  if a.sede_id is null then
    if s.rol not in ('admin_tenant', 'dispatcher') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  else
    perform ron.exigir_operador(s, a.sede_id);
  end if;
  if p_accion = 'reconocer' then
    if a.estado = 'abierta' then
      update ron.alerta set estado = 'reconocida', reconocida_por = s.actor, reconocida_en = clock_timestamp(), comentario = left(p_comentario, 500) where id = a.id;
    end if;
  elsif p_accion = 'cerrar' then
    if a.estado <> 'cerrada' then
      update ron.alerta set estado = 'cerrada', cerrada_por = s.actor, cerrada_en = clock_timestamp(), comentario = coalesce(left(p_comentario, 500), comentario),
             reconocida_por = coalesce(reconocida_por, s.actor), reconocida_en = coalesce(reconocida_en, clock_timestamp()) where id = a.id;
    end if;
  else
    raise exception 'Acción no válida' using errcode = '22023';
  end if;
  return true;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 10. Informes con huella anclada en el libro y enlace público
-- ---------------------------------------------------------------------------------------------

create function ron.construir_informe(p_tenant uuid, p_ambito text, p_sede uuid, p_ruta uuid, p_ronda uuid, p_desde date, p_hasta date) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tz text := 'Europe/Madrid';
  v_ini timestamptz;
  v_fin timestamptz;
  v_rondas jsonb;
  v_n int;
  v_res jsonb;
  v_inc jsonb;
  v_ids uuid[];
begin
  if p_sede is not null then select s.zona_horaria into v_tz from core.sede s where s.tenant_id = p_tenant and s.id = p_sede; end if;
  v_ini := p_desde::timestamp at time zone v_tz;
  v_fin := (p_hasta + 1)::timestamp at time zone v_tz;
  v_ids := array(
    select r.id from ron.ronda r where r.tenant_id = p_tenant
       and (case when p_ambito = 'ronda' then r.id = p_ronda
                 else r.inicio_previsto >= v_ini and r.inicio_previsto < v_fin and (p_sede is null or r.sede_id = p_sede) and (p_ruta is null or r.ruta_id = p_ruta) end));
  v_n := coalesce(cardinality(v_ids), 0);
  if v_n > 1500 then raise exception 'El periodo es demasiado amplio (% rondas): acórtalo', v_n using errcode = '22023'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'nombre', r.nombre, 'sede_id', r.sede_id, 'sede', sd.nombre, 'ruta_id', r.ruta_id, 'inicio_previsto', r.inicio_previsto,
      'fin_previsto', r.fin_previsto, 'estado', r.estado, 'iniciada_en', r.iniciada_en, 'cerrada_en', r.cerrada_en, 'cierre_causa', r.cierre_causa,
      'marcas', to_jsonb(r.marcas), 'worker_ref', r.worker_ref, 'orden_estricto', (r.definicion -> 'ruta' ->> 'orden_estricto')::boolean,
      'puntos', (select coalesce(jsonb_agg(jsonb_build_object('orden', x.orden, 'punto', x.punto, 'codigo', x.codigo, 'nombre', x.nombre,
          'obligatorio', x.obligatorio, 'critico', x.critico, 'leido', l.id is not null, 'lectura', l.id, 'leida_en', l.leida_en, 'metodo', l.metodo,
          'grado', l.grado, 'geocerca', l.geocerca, 'intervalo_s', l.intervalo_s, 'marcas', to_jsonb(coalesce(l.marcas, '{}')), 'nota', l.nota,
          'foto', l.foto_id, 'firma', l.firma_id, 'huella', encode(l.huella, 'hex'), 'evento_seq', l.evento_seq,
          'saltado', sa.id is not null, 'salto_motivo', sa.motivo) order by x.orden), '[]')
          from jsonb_to_recordset(r.definicion -> 'puntos') as x(punto uuid, orden int, codigo text, nombre text, obligatorio boolean, critico boolean)
          left join ron.lectura l on l.ronda_id = r.id and l.punto_id = x.punto and l.valida
          left join ron.salto sa on sa.ronda_id = r.id and sa.punto_id = x.punto),
      'rechazadas', (select coalesce(jsonb_agg(jsonb_build_object('lectura', l.id, 'motivo', l.motivo, 'metodo', l.metodo, 'leida_en', l.leida_en,
          'huella', encode(l.huella, 'hex')) order by l.leida_en), '[]') from ron.lectura l where l.ronda_id = r.id and not l.valida),
      'incidencias', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'tipo', i.tipo, 'urgencia', i.urgencia, 'descripcion', i.descripcion,
          'foto', i.foto_id, 'declarada_en', i.declarada_en, 'punto', i.punto_id) order by i.declarada_en), '[]') from ron.incidencia i where i.ronda_id = r.id),
      'alertas', (select coalesce(jsonb_agg(jsonb_build_object('tipo', a.tipo, 'severidad', a.severidad, 'creada_en', a.creada_en) order by a.creada_en), '[]')
          from ron.alerta a where a.ronda_id = r.id)) order by r.inicio_previsto), '[]')
    into v_rondas
    from ron.ronda r join core.sede sd on sd.tenant_id = r.tenant_id and sd.id = r.sede_id
   where r.id = any (v_ids);
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'tipo', i.tipo, 'urgencia', i.urgencia, 'descripcion', i.descripcion, 'foto', i.foto_id,
      'declarada_en', i.declarada_en, 'sede_id', i.sede_id, 'punto', i.punto_id) order by i.declarada_en), '[]') into v_inc
    from ron.incidencia i where i.tenant_id = p_tenant and i.ronda_id is null and p_ambito <> 'ronda'
     and i.declarada_en >= v_ini and i.declarada_en < v_fin and (p_sede is null or i.sede_id = p_sede);
  select jsonb_build_object(
      'rondas', count(*) filter (where r.estado <> 'cancelada'),
      'completadas', count(*) filter (where r.estado = 'completada'),
      'incompletas', count(*) filter (where r.estado = 'incompleta'),
      'omitidas', count(*) filter (where r.estado = 'omitida'),
      'canceladas', count(*) filter (where r.estado = 'cancelada'),
      'en_curso', count(*) filter (where r.estado = 'en_curso'),
      'pendientes', count(*) filter (where r.estado = 'programada'),
      'cumplimiento_pct', round(100.0 * count(*) filter (where r.estado = 'completada')
                           / nullif(count(*) filter (where r.estado in ('completada', 'incompleta', 'omitida')), 0), 1),
      'puntos_esperados', coalesce(sum(jsonb_array_length(r.definicion -> 'puntos')) filter (where r.estado in ('completada', 'incompleta', 'omitida', 'en_curso')), 0),
      'puntos_leidos', (select count(*) from ron.lectura l where l.ronda_id = any (v_ids) and l.valida),
      'lecturas_fuera_de_orden', (select count(*) from ron.lectura l where l.ronda_id = any (v_ids) and l.valida and 'fuera_de_orden' = any (l.marcas)),
      'lecturas_fuera_de_geocerca', (select count(*) from ron.lectura l where l.ronda_id = any (v_ids) and l.valida and l.geocerca = 'fuera'),
      'lecturas_rechazadas', (select count(*) from ron.lectura l where l.ronda_id = any (v_ids) and not l.valida),
      'intervalo_medio_s', (select round(avg(l.intervalo_s)) from ron.lectura l where l.ronda_id = any (v_ids) and l.valida),
      'grado_medio', (select round(avg(l.grado), 2) from ron.lectura l where l.ronda_id = any (v_ids) and l.valida),
      'rondas_iniciadas_tarde', count(*) filter (where 'iniciada_tarde' = any (r.marcas)),
      'incidencias', (select count(*) from ron.incidencia i where i.ronda_id = any (v_ids)) + jsonb_array_length(v_inc),
      'alertas', (select count(*) from ron.alerta a where a.ronda_id = any (v_ids))) into v_res
    from ron.ronda r where r.id = any (v_ids);
  return jsonb_build_object('version', 'ron-informe-1', 'ambito', p_ambito, 'periodo', jsonb_build_object('desde', p_desde, 'hasta', p_hasta),
    'sede', (select s.nombre from core.sede s where s.tenant_id = p_tenant and s.id = p_sede),
    'ruta', (select r.nombre from ron.ruta r where r.tenant_id = p_tenant and r.id = p_ruta),
    'resumen', v_res, 'rondas', v_rondas, 'incidencias', v_inc);
end $$;

create function ron.hash_informe(p_tenant uuid, p_id uuid, p_ambito text, p_desde date, p_hasta date, p_titulo text, p_contenido jsonb) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select sha256(convert_to('KANTEN-RONDAS-INFORME-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(p_tenant) || ledger.uuid_bytes(p_id)
    || ledger.campo(p_ambito) || ledger.campo(p_desde::text) || ledger.campo(p_hasta::text) || ledger.campo(p_titulo) || ledger.campo(p_contenido::text))
$$;

create function api.ron_generar_informe(p_id uuid, p_ambito text, p_sede uuid, p_ruta uuid, p_ronda uuid, p_desde date, p_hasta date, p_titulo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_sede uuid := p_sede;
  v_ruta uuid := p_ruta;
  v_desde date := p_desde;
  v_hasta date := p_hasta;
  r ron.ronda;
  v_cont jsonb;
  v_hash bytea;
  v_seq bigint;
  i ron.informe;
  v_titulo text := nullif(btrim(coalesce(p_titulo, '')), '');
begin
  perform app.exigir_modulo('rondas');
  perform ron.exigir_gestor(s);
  select * into i from ron.informe x where x.id = p_id;
  if found then
    if i.tenant_id <> s.tenant then raise exception 'Identificador en uso' using errcode = '42501'; end if;
    return jsonb_build_object('id', i.id, 'repetido', true, 'hash', encode(i.hash, 'hex'), 'auditoria_seq', i.auditoria_seq);
  end if;
  if p_ambito not in ('ronda', 'puesto', 'periodo') then raise exception 'Ámbito no válido' using errcode = '22023'; end if;
  if p_ambito = 'ronda' then
    select * into r from ron.ronda x where x.tenant_id = s.tenant and x.id = p_ronda and ron.ve_sede(x.tenant_id, x.sede_id);
    if not found then raise exception 'La ronda no existe' using errcode = '42501'; end if;
    v_sede := r.sede_id; v_ruta := r.ruta_id;
    v_desde := (r.inicio_previsto at time zone 'Europe/Madrid')::date; v_hasta := v_desde;
  else
    if p_ambito = 'puesto' and v_sede is null then raise exception 'El informe por puesto necesita la sede' using errcode = '22023'; end if;
    if v_desde is null or v_hasta is null or v_hasta < v_desde or v_hasta - v_desde > 93 then
      raise exception 'Periodo no válido (hasta 93 días)' using errcode = '22023';
    end if;
    if v_sede is not null then
      if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = v_sede) or not ron.ve_sede(s.tenant, v_sede) then
        raise exception 'La sede está fuera de tu ámbito' using errcode = '42501';
      end if;
    elsif s.rol not in ('admin_tenant', 'dispatcher') then
      raise exception 'Un informe de toda la empresa lo genera el administrador o el dispatcher' using errcode = '42501';
    end if;
  end if;
  v_cont := ron.construir_informe(s.tenant, p_ambito, v_sede, v_ruta, p_ronda, v_desde, v_hasta);
  v_cont := v_cont || jsonb_build_object('generado_en', clock_timestamp(), 'empresa', (select jsonb_build_object('nombre', coalesce(a.marca_nombre, t.nombre), 'color', a.marca_color)
                                                                                         from core.tenant t, ron.ajuste_de(s.tenant) a where t.id = s.tenant));
  v_titulo := coalesce(v_titulo, case p_ambito when 'ronda' then 'Informe de ronda' when 'puesto' then 'Informe de puesto' else 'Informe del periodo' end
                                  || ' ' || to_char(v_desde, 'DD/MM/YYYY') || case when v_hasta <> v_desde then ' a ' || to_char(v_hasta, 'DD/MM/YYYY') else '' end);
  v_hash := ron.hash_informe(s.tenant, p_id, p_ambito, v_desde, v_hasta, v_titulo, v_cont);
  v_seq := ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.informe', 'ron.informe:' || p_id, null,
    jsonb_build_object('hash', encode(v_hash, 'hex'), 'contenido', encode(sha256(convert_to(v_cont::text, 'UTF8')), 'hex'))::text);
  insert into ron.informe (id, tenant_id, ambito, sede_id, ruta_id, ronda_id, desde, hasta, titulo, contenido, hash, auditoria_seq, generado_por)
  values (p_id, s.tenant, p_ambito, v_sede, v_ruta, p_ronda, v_desde, v_hasta, v_titulo, v_cont, v_hash, v_seq, s.actor);
  return jsonb_build_object('id', p_id, 'repetido', false, 'hash', encode(v_hash, 'hex'), 'auditoria_seq', v_seq);
end $$;

-- Comprueba un informe contra el libro y contra las filas vivas de cada lectura que cita.
create function ron.verificar_informe_interno(p_informe uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  i ron.informe;
  v_ancla text;
  v_motivos text[] := '{}';
  v_n int := 0;
  x record;
  l ron.lectura;
begin
  select * into i from ron.informe y where y.id = p_informe;
  if not found then return jsonb_build_object('integro', false, 'motivos', jsonb_build_array('informe_inexistente')); end if;
  if ron.hash_informe(i.tenant_id, i.id, i.ambito, i.desde, i.hasta, i.titulo, i.contenido) is distinct from i.hash then
    v_motivos := array_append(v_motivos, 'contenido_distinto_de_la_huella');
  end if;
  select aa.despues into v_ancla from ledger.auditoria_admin aa where aa.tenant_id = i.tenant_id and aa.seq = i.auditoria_seq;
  if v_ancla is null then v_motivos := array_append(v_motivos, 'sin_ancla_en_el_libro');
  else
    if (v_ancla::jsonb ->> 'hash') is distinct from encode(i.hash, 'hex') then v_motivos := array_append(v_motivos, 'huella_distinta_del_libro'); end if;
    if (v_ancla::jsonb ->> 'contenido') is distinct from encode(sha256(convert_to(i.contenido::text, 'UTF8')), 'hex') then v_motivos := array_append(v_motivos, 'contenido_alterado'); end if;
  end if;
  for x in select (p ->> 'lectura')::uuid as id, p ->> 'huella' as huella
             from jsonb_array_elements(i.contenido -> 'rondas') r, jsonb_array_elements(r -> 'puntos') p where p ->> 'lectura' is not null loop
    v_n := v_n + 1;
    select * into l from ron.lectura y where y.id = x.id and y.tenant_id = i.tenant_id;
    if not found then v_motivos := array_append(v_motivos, 'lectura_ausente');
    elsif encode(ron.huella_lectura(l), 'hex') <> x.huella or encode(l.huella, 'hex') <> x.huella then v_motivos := array_append(v_motivos, 'lectura_alterada');
    end if;
  end loop;
  return jsonb_build_object('integro', cardinality(v_motivos) = 0, 'hash', encode(i.hash, 'hex'), 'ancla_seq', i.auditoria_seq,
    'ancla_fecha', (select aa.registrado_en from ledger.auditoria_admin aa where aa.tenant_id = i.tenant_id and aa.seq = i.auditoria_seq),
    'lecturas_verificadas', v_n, 'motivos', to_jsonb((select array_agg(distinct m) from unnest(v_motivos) m)));
end $$;

create function api.ron_informe(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  i ron.informe;
begin
  perform ron.exigir_gestor(s);
  select * into i from ron.informe x where x.tenant_id = s.tenant and x.id = p_id
     and (x.sede_id is null and s.rol in ('admin_tenant', 'dispatcher') or x.sede_id is not null and ron.ve_sede(x.tenant_id, x.sede_id));
  if not found then raise exception 'El informe no existe' using errcode = '42501'; end if;
  return jsonb_build_object('id', i.id, 'titulo', i.titulo, 'ambito', i.ambito, 'desde', i.desde, 'hasta', i.hasta, 'generado_en', i.generado_en,
    'hash', encode(i.hash, 'hex'), 'contenido', i.contenido, 'verificacion', ron.verificar_informe_interno(i.id));
end $$;

create function api.ron_verificar_informe(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  perform ron.exigir_gestor(s);
  if not exists (select 1 from ron.informe x where x.tenant_id = s.tenant and x.id = p_id
                   and (x.sede_id is null and s.rol in ('admin_tenant', 'dispatcher') or x.sede_id is not null and ron.ve_sede(x.tenant_id, x.sede_id))) then
    raise exception 'El informe no existe' using errcode = '42501';
  end if;
  return ron.verificar_informe_interno(p_id);
end $$;

-- Crea, regenera o revoca el enlace público de un informe. Devuelve el token (o null si se revocó).
create function api.ron_enlace_informe(p_id uuid, p_accion text default 'obtener') returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  i ron.informe;
  v_token text;
begin
  perform app.exigir_modulo('rondas');
  perform ron.exigir_gestor(s);
  select * into i from ron.informe x where x.tenant_id = s.tenant and x.id = p_id
     and (x.sede_id is null and s.rol in ('admin_tenant', 'dispatcher') or x.sede_id is not null and ron.ve_sede(x.tenant_id, x.sede_id));
  if not found then raise exception 'El informe no existe' using errcode = '42501'; end if;
  if p_accion = 'revocar' then
    update ron.enlace_informe set revocado_en = now() where informe_id = i.id and revocado_en is null;
    perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.enlace_revocado', 'ron.informe:' || i.id, null, '{}');
    return null;
  end if;
  select e.token into v_token from ron.enlace_informe e where e.informe_id = i.id and e.revocado_en is null order by e.creado_en desc limit 1;
  if v_token is null or p_accion = 'regenerar' then
    update ron.enlace_informe set revocado_en = now() where informe_id = i.id and revocado_en is null;
    v_token := ron.token_nuevo();
    insert into ron.enlace_informe (token, tenant_id, informe_id) values (v_token, s.tenant, i.id);
    perform ledger.registrar_auditoria(s.tenant, s.actor, 'ronda.enlace', 'ron.informe:' || i.id, null, '{}');
  end if;
  return v_token;
end $$;

-- Superficie pública: limitación de frecuencia por dirección.
create function ron.ip_cliente() returns text
language plpgsql stable set search_path = pg_catalog, pg_temp
as $$
declare
  h jsonb;
  v text;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    h := null;
  end;
  if h is null then return 'sin-ip'; end if;
  v := nullif(btrim(coalesce(h ->> 'cf-connecting-ip', h ->> 'x-real-ip', '')), '');
  if v is null then
    v := nullif(btrim((string_to_array(coalesce(h ->> 'x-forwarded-for', ''), ','))[array_length(string_to_array(coalesce(h ->> 'x-forwarded-for', ''), ','), 1)]), '');
  end if;
  return left(coalesce(v, 'sin-ip'), 80);
end $$;

create function ron.limitar_publico() returns text
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ip text := ron.ip_cliente();
  v_fallos int;
  v_total int;
begin
  select count(*) filter (where fallido), count(*) into v_fallos, v_total
    from ron.intento_publico where cliente = v_ip and en > clock_timestamp() - interval '10 minutes';
  if v_fallos >= 20 or v_total >= 600 then
    raise exception 'Demasiados intentos. Espera unos minutos.' using errcode = 'PT429', hint = 'limite_de_frecuencia';
  end if;
  if random() < 0.02 then delete from ron.intento_publico where en < clock_timestamp() - interval '1 day'; end if;
  return v_ip;
end $$;
create function ron.anotar_intento(p_ip text, p_superficie text, p_fallido boolean) returns void
language sql volatile security definer set search_path = pg_catalog, pg_temp
as $$ insert into ron.intento_publico (cliente, superficie, fallido) values (p_ip, p_superficie, p_fallido) $$;

create function pub_rondas.informe(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ip text := ron.limitar_publico();
  e ron.enlace_informe;
  i ron.informe;
  a ron.ajuste;
  v_nombres jsonb := '{}';
  w uuid;
begin
  if p_token is null or length(p_token) < 24 or length(p_token) > 64 then
    perform ron.anotar_intento(v_ip, 'informe', true);
    return null;
  end if;
  select * into e from ron.enlace_informe x where x.token = p_token and x.revocado_en is null;
  if not found then
    perform ron.anotar_intento(v_ip, 'informe', true);
    return null;
  end if;
  perform ron.anotar_intento(v_ip, 'informe', false);
  select * into i from ron.informe x where x.id = e.informe_id;
  a := ron.ajuste_de(i.tenant_id);
  if a.nombres_en_enlace then
    for w in select distinct (r ->> 'worker_ref')::uuid from jsonb_array_elements(i.contenido -> 'rondas') r where r ->> 'worker_ref' is not null loop
      v_nombres := v_nombres || jsonb_build_object(w::text, act.primer_nombre(i.tenant_id, w));
    end loop;
  end if;
  -- Sin nombres de personas salvo que la empresa lo active: la referencia seudónima tampoco sale.
  return jsonb_build_object('titulo', i.titulo, 'generado_en', i.generado_en, 'fotos', a.fotos_en_enlace,
    'contenido', (i.contenido #- '{rondas}') || jsonb_build_object('rondas',
       (select coalesce(jsonb_agg(case when a.nombres_en_enlace then r || jsonb_build_object('trabajador', v_nombres ->> (r ->> 'worker_ref')) - 'worker_ref'
                                       else r - 'worker_ref' end), '[]') from jsonb_array_elements(i.contenido -> 'rondas') r)),
    'verificacion', ron.verificar_informe_interno(i.id));
end $$;

create function pub_rondas.archivo(p_token text, p_id uuid) returns text
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ip text := ron.limitar_publico();
  e ron.enlace_informe;
  i ron.informe;
  f ron.archivo;
begin
  if p_token is null or length(p_token) < 24 or length(p_token) > 64 or p_id is null then
    perform ron.anotar_intento(v_ip, 'archivo', true);
    return null;
  end if;
  select * into e from ron.enlace_informe x where x.token = p_token and x.revocado_en is null;
  if not found then perform ron.anotar_intento(v_ip, 'archivo', true); return null; end if;
  select * into i from ron.informe x where x.id = e.informe_id;
  if not (ron.ajuste_de(i.tenant_id)).fotos_en_enlace then perform ron.anotar_intento(v_ip, 'archivo', true); return null; end if;
  if not exists (select 1 from (
        select jsonb_path_query(i.contenido, 'strict $.rondas[*].puntos[*].foto') #>> '{}' as x
        union all select jsonb_path_query(i.contenido, 'strict $.rondas[*].puntos[*].firma') #>> '{}'
        union all select jsonb_path_query(i.contenido, 'strict $.rondas[*].incidencias[*].foto') #>> '{}'
        union all select jsonb_path_query(i.contenido, 'strict $.incidencias[*].foto') #>> '{}') q where q.x = p_id::text) then
    perform ron.anotar_intento(v_ip, 'archivo', true);
    return null;
  end if;
  select * into f from ron.archivo x where x.tenant_id = i.tenant_id and x.id = p_id;
  if not found then return null; end if;
  perform ron.anotar_intento(v_ip, 'archivo', false);
  return 'data:' || f.mime || ';base64,' || encode(f.datos, 'base64');
end $$;

-- ---------------------------------------------------------------------------------------------
-- 11. Vistas de lectura (security_invoker: la política de cada tabla decide)
-- ---------------------------------------------------------------------------------------------

create view api.ron_ajuste with (security_invoker = true) as
  select tenant_id, geocerca_modo, precision_max_m, exigir_dispositivo, grado_minimo, rechazar_fuera_de_orden, permitir_alternativa_manual,
         tolerancia_inicio_min, tolerancia_fin_min, ventana_sin_red_h, qr_dinamico_ventana_s, destinatarios, marca_nombre, marca_color,
         nombres_en_enlace, fotos_en_enlace from ron.ajuste;
create view api.ron_puntos with (security_invoker = true) as
  select id, sede_id, zona_id, codigo, nombre, metodo, orden, latitud, longitud, radio_m, instrucciones, tareas, foto_requerida, firma_requerida,
         nota_requerida, grado_minimo, critico, placa_id, qr_version, activo from ron.punto;
create view api.ron_rutas with (security_invoker = true) as
  select id, sede_id, nombre, descripcion, orden_estricto, duracion_min, version, activa from ron.ruta;
create view api.ron_ruta_puntos with (security_invoker = true) as
  select ruta_id, punto_id, orden, obligatorio, min_s, max_s from ron.ruta_punto;
create view api.ron_programaciones with (security_invoker = true) as
  select id, ruta_id, sede_id, nombre, modo, cada_min, hora_inicio, hora_fin, horas, dias, duracion_min, tolerancia_inicio_min, tolerancia_fin_min,
         asignacion, worker_ref, puesto_id, desde, hasta, activa from ron.programacion;
create view api.ron_rondas with (security_invoker = true) as
  select r.id, r.sede_id, r.ruta_id, r.programacion_id, r.nombre, r.inicio_previsto, r.fin_previsto, r.tolerancia_inicio_min, r.tolerancia_fin_min,
         r.prorroga_min, r.worker_ref, r.sin_asignar, r.estado, r.iniciada_en, r.cerrada_en, r.cierre_causa, r.marcas,
         jsonb_array_length(r.definicion -> 'puntos') as puntos_total,
         (select count(*) from ron.lectura l where l.ronda_id = r.id and l.valida) as puntos_leidos
    from ron.ronda r;
create view api.ron_alertas with (security_invoker = true) as
  select id, sede_id, ronda_id, punto_id, worker_ref, tipo, severidad, detalle, estado, creada_en, reconocida_en, cerrada_en, comentario, avisos from ron.alerta;
create view api.ron_incidencias with (security_invoker = true) as
  select i.id, i.sede_id, i.ronda_id, i.punto_id, i.worker_ref, i.tipo, i.urgencia, i.descripcion, i.foto_id, i.declarada_en,
         coalesce((select e.estado from ron.incidencia_estado e where e.tenant_id = i.tenant_id and e.incidencia_id = i.id order by e.id desc limit 1), 'abierta') as estado
    from ron.incidencia i;
create view api.ron_informes with (security_invoker = true) as
  select i.id, i.ambito, i.sede_id, i.ruta_id, i.ronda_id, i.desde, i.hasta, i.titulo, encode(i.hash, 'hex') as hash, i.auditoria_seq, i.generado_en,
         (select e.token from ron.enlace_informe e where e.informe_id = i.id and e.revocado_en is null order by e.creado_en desc limit 1) as token
    from ron.informe i;

-- ---------------------------------------------------------------------------------------------
-- 12. Permisos
-- ---------------------------------------------------------------------------------------------

grant select on api.ron_ajuste, api.ron_puntos, api.ron_rutas, api.ron_ruta_puntos, api.ron_programaciones, api.ron_rondas, api.ron_alertas,
                api.ron_incidencias, api.ron_informes to authenticated;

-- Solo las funciones de esta migración: las de otras conservan sus permisos.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where (n.nspname = 'api' and p.proname like 'ron\_%') or n.nspname in ('pub_rondas', 'ron') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', r.f);
  end loop;
end $$;

grant execute on function ron.ve_sede(uuid, uuid), ron.es_gestor(), ron.mis_worker_refs(), ron.nombre_ref(uuid, uuid) to authenticated;
grant execute on function ron.borde_leer_punto(uuid, boolean, uuid, uuid, uuid, text, timestamptz, double precision, double precision, int, text, jsonb, jsonb, jsonb, uuid)
  to kanten_borde;
grant execute on function
  api.ron_guardar_ajuste(text, int, text, int, boolean, boolean, int, int, int, int, text, text, text, boolean, boolean),
  api.ron_guardar_punto(uuid, uuid, text, uuid, text, int, numeric, numeric, int, text, jsonb, boolean, boolean, boolean, int, boolean, boolean),
  api.ron_asignar_placa(uuid, uuid), api.ron_placas(), api.ron_codigo_punto(uuid), api.ron_rotar_qr(uuid), api.ron_qr_dinamico(uuid),
  api.ron_guardar_ruta(uuid, uuid, text, text, boolean, int, boolean, jsonb),
  api.ron_guardar_programacion(uuid, uuid, text, text, int, time, time, time[], int[], int, int, int, text, uuid, uuid, date, date, boolean),
  api.ron_generar(date), api.ron_ronda_puntual(uuid, uuid, timestamptz, int, uuid), api.ron_asignar(uuid, uuid), api.ron_cancelar(uuid, text),
  api.ron_prorroga(uuid, int, text), api.ron_mis_rondas(timestamptz, timestamptz), api.ron_iniciar(uuid, timestamptz),
  api.ron_leer_punto(uuid, uuid, uuid, text, text, timestamptz, double precision, double precision, int, text, jsonb, jsonb, jsonb, uuid),
  api.ron_saltar(uuid, uuid, uuid, text, jsonb, timestamptz), api.ron_cerrar(uuid, timestamptz),
  api.ron_incidencia(uuid, uuid, uuid, uuid, text, text, text, jsonb, timestamptz), api.ron_incidencia_estado(uuid, text, text),
  api.ron_archivo(uuid), api.ron_nombres(uuid[]), api.ron_evaluar(), api.ron_seguimiento(timestamptz, timestamptz), api.ron_detalle_ronda(uuid),
  api.ron_alerta_gestionar(bigint, text, text), api.ron_generar_informe(uuid, text, uuid, uuid, uuid, date, date, text), api.ron_informe(uuid),
  api.ron_verificar_informe(uuid), api.ron_enlace_informe(uuid, text)
  to authenticated;
grant execute on function pub_rondas.informe(text), pub_rondas.archivo(text, uuid) to anon, authenticated;
