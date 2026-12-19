-- Periodo de gracia de arranque con cuenta atrás automática (D-108).
--
-- Cuando el instalador o el administrador marca una empresa como «instalada», corre un periodo de gracia de funcionamiento. Por
-- defecto dura 72 horas y la plataforma lo configura de 24 horas a 30 días según la modalidad de instalación. Durante la gracia todo
-- lo contratado funciona. El servidor avisa a 24 horas, 6 horas y 1 hora del vencimiento y, al vencer, lo hace pasar solo a «vencida».
--
-- Reglas que esta migración impone:
--  1. El fichaje y la evidencia no se tocan nunca. Ninguna tabla del libro, de fichajes ni de evidencia lleva puerta: un evento se
--     registra en gracia, con la gracia vencida y con el acta aceptada. La puerta solo cierra tres cosas: las altas nuevas de personas
--     (trabajador, cuenta con rol e invitación), las altas nuevas de dispositivos (terminal, etiqueta, código de alta y solicitud de
--     dispositivo) y los cambios de configuración (sede, zona, política de presencia, política y ajustes de acceso y geocerca). Las
--     bajas y las ediciones de una persona no se bloquean. Ningún dato se borra.
--  2. La puerta es un disparador BEFORE sobre esas tablas y no una comprobación en cada función: cubre también las rutas de la función
--     de borde y de la importación, y una función nueva que escriba en esas tablas queda cerrada sin tocarla. Cierra solo a las empresas
--     con la gracia vencida; una empresa sin gracia iniciada o con el acta aceptada no nota nada.
--  3. El estado efectivo se calcula con el reloj del servidor en cada consulta (gracia.estado_efectivo), de modo que la puerta se cierra
--     en el instante del vencimiento aunque la tarea programada todavía no haya pasado. La tarea (pg_cron, cada 5 minutos) solo
--     materializa el paso a «vencida» y lanza los avisos. Un reloj del servidor no es un reloj del navegador: la cuenta atrás de la
--     pantalla parte de la hora que devuelve el servidor.
--  4. El periodo se cuenta en horas absolutas, no en días de calendario, y se muestra en la hora de cada sede con su zona (D-101).
--  5. El acta de aceptación se confirma por el administrador con segundo factor, una sola vez por empresa, sobre la versión vigente del
--     texto, y queda en una tabla de solo inserción con quién, cuándo, la versión, la huella del texto y un resumen de lo que había.
--     También queda en la cadena de auditoría de la empresa. Aceptarla cierra la gracia para siempre.
--  6. Prorrogar o reabrir es potestad de la plataforma (superadministrador con segundo factor), con motivo obligatorio. Cada decisión
--     queda en el histórico de solo inserción y en la cadena de auditoría de la empresa.
--  7. Los avisos son un registro dentro de la aplicación (gracia.aviso) y un correo en cola (avisos.cola, plantilla gracia_*) que se
--     enviará cuando exista el servidor de correo. Sin servidor de correo los avisos de la aplicación funcionan igual.
--  8. Toda tabla lleva RLS y política; la API solo lee y escriben las funciones; todo UPDATE y DELETE lleva WHERE.

create schema gracia;
revoke all on schema gracia from public;
grant usage on schema gracia to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 1. Duración por modalidad de instalación (de plataforma, sin datos de ningún cliente)
-- ---------------------------------------------------------------------------------------------
create table gracia.modalidad (
  modalidad text primary key references cobro.paquete_instalacion (id) on delete restrict,
  horas int not null default 72 check (horas between 24 and 720),
  actualizado_en timestamptz not null default clock_timestamp(),
  actualizado_por uuid
);
insert into gracia.modalidad (modalidad, horas) select p.id, 72 from cobro.paquete_instalacion p;

create table gracia.modalidad_historial (
  id bigint generated always as identity primary key,
  modalidad text not null,
  horas_antes int,
  horas_despues int not null check (horas_despues between 24 and 720),
  motivo text not null check (length(btrim(motivo)) between 10 and 500),
  cambiado_por uuid not null,
  cambiado_en timestamptz not null default clock_timestamp()
);

-- Texto del acta de aceptación de la instalación, por versiones. El vigente es el último publicado.
create table gracia.acta_texto (
  version text primary key check (version ~ '^[a-z0-9][a-z0-9._-]{2,48}$'),
  titulo text not null check (length(btrim(titulo)) between 3 and 200),
  texto text not null check (length(btrim(texto)) between 50 and 20000),
  huella bytea not null check (length(huella) = 32),
  publicada_en timestamptz not null default clock_timestamp(),
  publicada_por uuid
);

-- ---------------------------------------------------------------------------------------------
-- 2. Estado de cada empresa
-- ---------------------------------------------------------------------------------------------
create table gracia.periodo (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  modalidad text not null,
  -- Cada cambio del plazo (inicio, prórroga, reapertura) abre un ciclo nuevo y vuelve a armar los avisos.
  ciclo int not null default 1 check (ciclo >= 1),
  instalado_en timestamptz not null,
  origen text not null check (origen in ('administrador', 'plataforma')),
  marcado_por uuid not null,
  -- Horas con que se abrió el ciclo vigente; el vencimiento verdadero es vence_en.
  horas int not null check (horas between 24 and 720),
  inicio_ciclo timestamptz not null,
  vence_en timestamptz not null,
  estado text not null default 'en_gracia' check (estado in ('en_gracia', 'vencida', 'aceptada')),
  vencida_en timestamptz,
  aceptada_en timestamptz,
  version_acta text,
  actualizado_en timestamptz not null default clock_timestamp(),
  check (vence_en > inicio_ciclo),
  check ((estado = 'aceptada') = (aceptada_en is not null))
);

-- Histórico de solo inserción: instalada, avisos, vencida, prorrogada, reabierta, acta confirmada.
create table gracia.evento (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  ciclo int not null,
  tipo text not null check (tipo in ('instalada', 'aviso_24h', 'aviso_6h', 'aviso_1h', 'vencida', 'prorrogada', 'reabierta', 'acta_confirmada')),
  ocurrido_en timestamptz not null default clock_timestamp(),
  origen text not null check (origen in ('administrador', 'plataforma', 'sistema')),
  autor uuid,
  motivo text check (motivo is null or length(motivo) <= 500),
  detalle jsonb not null default '{}'::jsonb
);
create index on gracia.evento (tenant_id, ocurrido_en desc, id desc);
-- Un aviso o un vencimiento se anota una vez por ciclo: la tarea programada se puede repetir sin duplicar nada.
create unique index evento_una_vez_por_ciclo on gracia.evento (tenant_id, ciclo, tipo)
  where tipo in ('aviso_24h', 'aviso_6h', 'aviso_1h', 'vencida');

-- Avisos dentro de la aplicación. Solo cambia leido_en, y solo por api.gracia_aviso_leer.
create table gracia.aviso (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  ciclo int not null,
  umbral text not null check (umbral in ('24h', '6h', '1h', 'vencida')),
  mensaje text not null check (length(mensaje) between 1 and 500),
  creado_en timestamptz not null default clock_timestamp(),
  leido_en timestamptz,
  leido_por uuid,
  unique (tenant_id, ciclo, umbral)
);

-- Aceptación del acta: de solo inserción y una sola por empresa.
create table gracia.acta_aceptacion (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references core.tenant (id) on delete restrict,
  version text not null references gracia.acta_texto (version) on delete restrict,
  huella bytea not null check (length(huella) = 32),
  ciclo int not null,
  estado_previo text not null check (estado_previo in ('en_gracia', 'vencida')),
  aceptada_por uuid not null,
  autor uuid,
  aceptada_en timestamptz not null default clock_timestamp(),
  resumen jsonb not null
);

create trigger solo_insercion_fila before update or delete on gracia.modalidad_historial
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on gracia.modalidad_historial
  for each statement execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on gracia.acta_texto
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on gracia.acta_texto
  for each statement execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on gracia.evento
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on gracia.evento
  for each statement execute function ledger.rechazar_modificacion();
create trigger solo_insercion_fila before update or delete on gracia.acta_aceptacion
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on gracia.acta_aceptacion
  for each statement execute function ledger.rechazar_modificacion();

-- Permisos y RLS. La API solo lee; escriben las funciones.
revoke all on gracia.modalidad, gracia.modalidad_historial, gracia.acta_texto, gracia.periodo, gracia.evento, gracia.aviso, gracia.acta_aceptacion
  from public, anon, authenticated, service_role;
-- La configuración de plataforma (duración por modalidad, su histórico y los textos del acta) no se lee por la tabla con ninguna sesión de la
-- API: se lee con las funciones api.gracia_estado y api.plataforma_gracia_*. Lo que sí leen las empresas es lo suyo.
grant select on gracia.periodo, gracia.evento, gracia.aviso, gracia.acta_aceptacion to authenticated;
alter table gracia.modalidad enable row level security;
alter table gracia.modalidad_historial enable row level security;
alter table gracia.acta_texto enable row level security;
alter table gracia.periodo enable row level security;
alter table gracia.evento enable row level security;
alter table gracia.aviso enable row level security;
alter table gracia.acta_aceptacion enable row level security;

-- Sin permiso de lectura no hay filas; la política deja dicho quién podría leer si algún día se concede.
create policy modalidad_leer on gracia.modalidad for select to authenticated using (app.current_rol() = 'superadmin' and app.tiene_mfa());
create policy acta_texto_leer on gracia.acta_texto for select to authenticated using (app.current_rol() = 'superadmin' and app.tiene_mfa());
create policy modalidad_historial_leer on gracia.modalidad_historial for select to authenticated
  using (app.current_rol() = 'superadmin' and app.tiene_mfa());
-- Lo de cada empresa lo lee su administrador y, con una sesión abierta, el soporte.
create policy periodo_leer on gracia.periodo for select to authenticated
  using ((app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant') or app.soporte_abierto(tenant_id));
create policy evento_leer on gracia.evento for select to authenticated
  using ((app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant') or app.soporte_abierto(tenant_id));
create policy aviso_leer on gracia.aviso for select to authenticated
  using ((app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant') or app.soporte_abierto(tenant_id));
create policy acta_aceptacion_leer on gracia.acta_aceptacion for select to authenticated
  using ((app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant') or app.soporte_abierto(tenant_id));

-- Primera versión del acta. Es un borrador de la plataforma que revisará un abogado antes de usarse con clientes reales.
insert into gracia.acta_texto (version, titulo, texto, huella)
select v.version, v.titulo, v.texto, sha256(convert_to(v.texto, 'UTF8'))
  from (values (
    'acta-instalacion-borrador-1',
    'Acta de aceptación de la instalación',
    E'Este texto es un borrador de OpskrOn pendiente de revisión por un abogado y no sustituye al contrato ni a las condiciones de servicio.\n\n'
    || E'1. Qué se acepta. La empresa confirma que la instalación o el arranque de OpskrOn se ha realizado, que ha podido comprobar durante el periodo de gracia el funcionamiento de lo contratado y que las sedes, las personas y los dispositivos que constan en el resumen de esta acta son los que quería dar de alta.\n\n'
    || E'2. Lo que no cambia. El registro de jornada y la evidencia de fichaje se conservan siempre, durante el periodo de gracia y después de él. Ningún dato se borra por no haber confirmado esta acta.\n\n'
    || E'3. Efecto de la aceptación. Al confirmarla termina el periodo de gracia y la empresa puede seguir dando de alta personas y dispositivos y cambiando su configuración sin la restricción del periodo vencido.\n\n'
    || E'4. Quién la confirma. La confirma el administrador de la empresa con segundo factor. Queda registrado quién la confirmó, cuándo, la versión de este texto y su huella, y el registro no se puede modificar.\n\n'
    || E'5. Constancia. La empresa puede pedir una copia del resumen y del registro de esta aceptación a OpskrOn en cualquier momento.'
  )) as v (version, titulo, texto);

-- ---------------------------------------------------------------------------------------------
-- 3. Estado efectivo y puerta
-- ---------------------------------------------------------------------------------------------
-- sin_iniciar | en_gracia | vencida | aceptada. Se calcula con el reloj del servidor: no depende de la tarea programada.
create function gracia.estado_efectivo(p_tenant uuid) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce((select case when p.estado = 'aceptada' then 'aceptada'
                               when p.estado = 'vencida' or clock_timestamp() >= p.vence_en then 'vencida'
                               else 'en_gracia' end
                     from gracia.periodo p where p.tenant_id = p_tenant), 'sin_iniciar')
$$;

-- Disparador común de la puerta. Solo cierra a una empresa con la gracia vencida. Las bajas de personas no pasan por aquí.
create function gracia.tg_bloquear() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_t uuid;
begin
  if tg_op = 'DELETE' then
    v_t := old.tenant_id;
  else
    v_t := new.tenant_id;
  end if;
  if v_t is not null and gracia.estado_efectivo(v_t) = 'vencida' then
    raise exception 'El periodo de gracia ha vencido: el administrador debe confirmar el acta de aceptación de la instalación para dar de alta personas o dispositivos o cambiar la configuración'
      using errcode = '42501', detail = 'gracia_vencida',
            hint = 'El fichaje y la evidencia siguen registrándose. Ningún dato se ha borrado.';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;

-- Altas de personas.
create trigger a0_gracia before insert on core.trabajador for each row execute function gracia.tg_bloquear();
create trigger a0_gracia before insert on core.rol_usuario for each row execute function gracia.tg_bloquear();
create trigger a0_gracia before insert on altas.invitacion for each row execute function gracia.tg_bloquear();
-- Altas de dispositivos.
create trigger a0_gracia before insert on dispositivos.dispositivo for each row execute function gracia.tg_bloquear();
create trigger a0_gracia before insert on dispositivos.placa for each row execute function gracia.tg_bloquear();
create trigger a0_gracia before insert on dispositivos.codigo_alta for each row execute function gracia.tg_bloquear();
create trigger a0_gracia before insert on acceso.solicitud_dispositivo for each row execute function gracia.tg_bloquear();
-- Cambios de configuración.
create trigger a0_gracia before insert or update or delete on core.sede for each row execute function gracia.tg_bloquear();
create trigger a0_gracia before insert or update or delete on core.zona for each row execute function gracia.tg_bloquear();
create trigger a0_gracia before insert on l1.politica_version for each row execute function gracia.tg_bloquear();
create trigger a0_gracia before insert or update or delete on acceso.ajustes for each row execute function gracia.tg_bloquear();
create trigger a0_gracia before insert or update or delete on acceso.politica for each row execute function gracia.tg_bloquear();
create trigger a0_gracia before insert on fich.geocerca_sede for each row execute function gracia.tg_bloquear();

-- El canje de una invitación ya emitida es una alta nueva de persona: con la gracia vencida contesta con su motivo, que la función de
-- borde devuelve a la persona, en lugar de dejar que falle el disparador. Copia literal de api.invitacion_canjear con ese único añadido.
create or replace function api.invitacion_canjear(p_codigo text, p_user uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  i altas.invitacion;
  w core.trabajador;
begin
  perform altas.exigir_servicio();
  select * into i from altas.invitacion x where x.codigo_hash = altas.hash_codigo(p_codigo) for update;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'codigo_desconocido');
  end if;
  if altas.estado_invitacion(i) <> 'pendiente' then
    return jsonb_build_object('ok', false, 'motivo', altas.estado_invitacion(i));
  end if;
  if gracia.estado_efectivo(i.tenant_id) = 'vencida' then
    return jsonb_build_object('ok', false, 'motivo', 'gracia_vencida');
  end if;
  if p_user is null or not exists (select 1 from auth.users u where u.id = p_user) then
    return jsonb_build_object('ok', false, 'motivo', 'cuenta_inexistente');
  end if;
  if exists (select 1 from core.rol_usuario r where r.user_id = p_user) then
    return jsonb_build_object('ok', false, 'motivo', 'cuenta_con_rol');
  end if;
  select * into w from core.trabajador t where t.tenant_id = i.tenant_id and t.id = i.trabajador_id for update;
  if w.user_id is not null or w.estado = 'baja' then
    return jsonb_build_object('ok', false, 'motivo', 'trabajador_no_disponible');
  end if;
  insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
  values (p_user, i.tenant_id, i.rol, case when i.rol = 'dispatcher' then '{}'::uuid[] else array[i.sede_id] end);
  update core.trabajador set user_id = p_user where id = w.id;
  update altas.invitacion set usada_en = now(), usada_por = p_user where id = i.id;
  perform ledger.registrar_auditoria(i.tenant_id, ledger.seudonimo_autor(i.tenant_id, p_user), 'altas.canjear_invitacion',
    'altas.invitacion:' || i.id, null, jsonb_build_object('trabajador', w.id, 'rol', i.rol)::text);
  return jsonb_build_object('ok', true, 'empresa', (select t.nombre from core.tenant t where t.id = i.tenant_id));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Auxiliares internos
-- ---------------------------------------------------------------------------------------------
-- Hora principal de la empresa para los textos: la zona de su sede más antigua (D-101). Sin sedes, UTC.
create function gracia.zona_principal(p_tenant uuid) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce((select s.zona_horaria from core.sede s where s.tenant_id = p_tenant order by s.creado_en, s.id limit 1), 'UTC')
$$;

create function gracia.fecha_local(p_instante timestamptz, p_zona text) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select to_char(p_instante at time zone p_zona, 'DD-MM-YYYY HH24:MI') || ' (' || p_zona || ')' $$;

-- Anota un hecho en el histórico y en la cadena de auditoría de la empresa. Devuelve falso si ya estaba anotado en ese ciclo.
create function gracia.registrar(p_tenant uuid, p_ciclo int, p_tipo text, p_origen text, p_autor uuid, p_motivo text, p_detalle jsonb) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id bigint;
begin
  insert into gracia.evento (tenant_id, ciclo, tipo, origen, autor, motivo, detalle)
  values (p_tenant, p_ciclo, p_tipo, p_origen, p_autor, p_motivo, coalesce(p_detalle, '{}'::jsonb))
  on conflict (tenant_id, ciclo, tipo) where tipo in ('aviso_24h', 'aviso_6h', 'aviso_1h', 'vencida') do nothing
  returning id into v_id;
  if v_id is null then
    return false;
  end if;
  perform ledger.registrar_auditoria(p_tenant, p_autor, 'gracia.' || p_tipo, 'gracia.periodo:' || p_tenant, null,
    jsonb_build_object('ciclo', p_ciclo, 'origen', p_origen, 'motivo', p_motivo, 'detalle', coalesce(p_detalle, '{}'::jsonb))::text);
  return true;
end
$$;

-- Texto del aviso según el umbral.
create function gracia.texto_aviso(p_tenant uuid, p_umbral text, p_vence timestamptz) returns text[]
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_cuando text := gracia.fecha_local(p_vence, gracia.zona_principal(p_tenant));
  v_cola text := ' Mientras no se confirme el acta de aceptación de la instalación, el fichaje y la evidencia seguirán registrándose siempre, pero se bloquearán las altas nuevas de personas y de dispositivos y los cambios de configuración. No se borra ningún dato. El acta se confirma en la consola, en Periodo de gracia.';
begin
  if p_umbral = 'vencida' then
    return array['El periodo de gracia de tu empresa ha vencido',
      'El periodo de gracia de funcionamiento de tu empresa venció el ' || v_cuando || '.' || v_cola];
  elsif p_umbral = '1h' then
    return array['Queda 1 hora del periodo de gracia de tu empresa',
      'El periodo de gracia de funcionamiento de tu empresa vence el ' || v_cuando || '. Hasta entonces todo lo contratado funciona.' || v_cola];
  elsif p_umbral = '6h' then
    return array['Quedan 6 horas del periodo de gracia de tu empresa',
      'El periodo de gracia de funcionamiento de tu empresa vence el ' || v_cuando || '. Hasta entonces todo lo contratado funciona.' || v_cola];
  end if;
  return array['Quedan 24 horas del periodo de gracia de tu empresa',
    'El periodo de gracia de funcionamiento de tu empresa vence el ' || v_cuando || '. Hasta entonces todo lo contratado funciona.' || v_cola];
end
$$;

-- Crea el aviso de la aplicación y encola el correo a cada administrador. Una vez por empresa, ciclo y umbral.
create function gracia.emitir_aviso(p_tenant uuid, p_ciclo int, p_umbral text, p_vence timestamptz) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_txt text[] := gracia.texto_aviso(p_tenant, p_umbral, p_vence);
  v_id uuid;
  a record;
begin
  insert into gracia.aviso (tenant_id, ciclo, umbral, mensaje) values (p_tenant, p_ciclo, p_umbral, v_txt[1])
  on conflict (tenant_id, ciclo, umbral) do nothing returning id into v_id;
  if v_id is null then
    return false;
  end if;
  for a in select r.user_id, u.email from core.rol_usuario r join auth.users u on u.id = r.user_id
            where r.tenant_id = p_tenant and r.rol = 'admin_tenant' and u.email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
            order by u.email loop
    insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo, plantilla)
    values (p_tenant, a.user_id, a.email, v_txt[1], v_txt[2], 'gracia_aviso_' || p_umbral);
  end loop;
  return true;
end
$$;

-- Estado completo de una empresa para la pantalla. No lleva datos de personas: de quien marcó o aceptó solo se dice el origen.
create function gracia.resumen_estado(p_tenant uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  p gracia.periodo%rowtype;
  v_est text := gracia.estado_efectivo(p_tenant);
  v_ahora timestamptz := clock_timestamp();
  v_resto int := 0;
  v_acta gracia.acta_texto%rowtype;
  v_acep gracia.acta_aceptacion%rowtype;
begin
  select * into p from gracia.periodo x where x.tenant_id = p_tenant;
  select * into v_acta from gracia.acta_texto a order by a.publicada_en desc, a.version desc limit 1;
  select * into v_acep from gracia.acta_aceptacion a where a.tenant_id = p_tenant;
  if v_est = 'en_gracia' then
    v_resto := greatest(0, floor(extract(epoch from p.vence_en - v_ahora)))::int;
  end if;
  return jsonb_build_object(
    'ahora', v_ahora,
    'estado', v_est,
    'modalidad', p.modalidad,
    'ciclo', p.ciclo,
    'horas', p.horas,
    'origen', p.origen,
    'instalado_en', p.instalado_en,
    'inicio_ciclo', p.inicio_ciclo,
    'vence_en', p.vence_en,
    'vencida_en', case when v_est = 'vencida' then p.vence_en end,
    'segundos_restantes', v_resto,
    'umbral_actual', case when v_est <> 'en_gracia' then null when v_resto <= 3600 then '1h' when v_resto <= 21600 then '6h' when v_resto <= 86400 then '24h' end,
    'zona_principal', gracia.zona_principal(p_tenant),
    'sedes', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre, 'zona_horaria', s.zona_horaria,
                         'vence_local', case when p.vence_en is null then null else to_char(p.vence_en at time zone s.zona_horaria, 'YYYY-MM-DD"T"HH24:MI:SS') end)
                       order by s.creado_en, s.id)
                        from core.sede s where s.tenant_id = p_tenant), '[]'::jsonb),
    'modalidades', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'nombre', i.nombre, 'horas', coalesce(m.horas, 72)) order by i.id)
                               from cobro.paquete_instalacion i left join gracia.modalidad m on m.modalidad = i.id), '[]'::jsonb),
    'acta', case when v_acta.version is null then null else jsonb_build_object(
      'version', v_acta.version, 'titulo', v_acta.titulo, 'texto', v_acta.texto, 'huella', encode(v_acta.huella, 'hex')) end,
    'aceptacion', case when v_acep.id is null then null else jsonb_build_object(
      'version', v_acep.version, 'huella', encode(v_acep.huella, 'hex'), 'aceptada_en', v_acep.aceptada_en,
      'estado_previo', v_acep.estado_previo, 'resumen', v_acep.resumen) end,
    'avisos', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'umbral', a.umbral, 'mensaje', a.mensaje, 'ciclo', a.ciclo,
                         'creado_en', a.creado_en, 'leido_en', a.leido_en) order by a.creado_en desc, a.umbral)
                          from (select * from gracia.aviso x where x.tenant_id = p_tenant order by x.creado_en desc limit 10) a), '[]'::jsonb),
    'eventos', coalesce((select jsonb_agg(jsonb_build_object('tipo', e.tipo, 'ocurrido_en', e.ocurrido_en, 'origen', e.origen,
                         'ciclo', e.ciclo, 'motivo', e.motivo) order by e.ocurrido_en desc, e.id desc)
                          from (select * from gracia.evento x where x.tenant_id = p_tenant order by x.ocurrido_en desc, x.id desc limit 30) e), '[]'::jsonb));
end
$$;

-- Arranque de la gracia. La llaman las dos rutas (administrador y plataforma). Solo una vez por empresa: reabrir es de la plataforma.
create function gracia.iniciar(p_tenant uuid, p_modalidad text, p_horas int, p_origen text, p_usuario uuid, p_autor uuid, p_nota text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_horas int;
  v_ahora timestamptz := clock_timestamp();
  v_nota text := nullif(btrim(coalesce(p_nota, '')), '');
begin
  if p_modalidad is null or not exists (select 1 from cobro.paquete_instalacion i where i.id = p_modalidad) then
    raise exception 'Modalidad de instalación no válida' using errcode = '22023', detail = 'modalidad_no_valida';
  end if;
  if v_nota is not null and (length(v_nota) > 500 or v_nota ~ '[\u0001-\u001F\u007F]') then
    raise exception 'La nota no es válida' using errcode = '22023';
  end if;
  v_horas := coalesce(p_horas, (select m.horas from gracia.modalidad m where m.modalidad = p_modalidad), 72);
  if v_horas < 24 or v_horas > 720 then
    raise exception 'El periodo de gracia va de 24 horas a 30 días' using errcode = '22023', detail = 'horas_fuera_de_rango';
  end if;
  perform ledger.bloquear_tenant(p_tenant);
  if exists (select 1 from gracia.periodo x where x.tenant_id = p_tenant) then
    raise exception 'El periodo de gracia de esta empresa ya se inició' using errcode = '23505', detail = 'gracia_ya_iniciada';
  end if;
  insert into gracia.periodo (tenant_id, modalidad, ciclo, instalado_en, origen, marcado_por, horas, inicio_ciclo, vence_en, estado)
  values (p_tenant, p_modalidad, 1, v_ahora, p_origen, p_usuario, v_horas, v_ahora, v_ahora + make_interval(hours => v_horas), 'en_gracia');
  perform gracia.registrar(p_tenant, 1, 'instalada', p_origen, p_autor, v_nota,
    jsonb_build_object('modalidad', p_modalidad, 'horas', v_horas, 'vence_en', v_ahora + make_interval(hours => v_horas)));
  return gracia.resumen_estado(p_tenant);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Tarea programada: avisos y paso automático a «vencida»
-- ---------------------------------------------------------------------------------------------
create function gracia.mantenimiento() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_t uuid;
  p gracia.periodo%rowtype;
  v_resto numeric;
  v_umbral text;
  v_avisos int := 0;
  v_vencidas int := 0;
  v_fallos int := 0;
begin
  for v_t in select x.tenant_id from gracia.periodo x where x.estado = 'en_gracia' order by x.tenant_id loop
    begin
      perform ledger.bloquear_tenant(v_t);
      select * into p from gracia.periodo x where x.tenant_id = v_t and x.estado = 'en_gracia' for update;
      if not found then
        continue;
      end if;
      v_resto := extract(epoch from p.vence_en - clock_timestamp());
      if v_resto <= 0 then
        update gracia.periodo set estado = 'vencida', vencida_en = clock_timestamp(), actualizado_en = clock_timestamp()
         where tenant_id = v_t and estado = 'en_gracia';
        perform gracia.registrar(v_t, p.ciclo, 'vencida', 'sistema', null, null, jsonb_build_object('vence_en', p.vence_en));
        perform gracia.emitir_aviso(v_t, p.ciclo, 'vencida', p.vence_en);
        v_vencidas := v_vencidas + 1;
      else
        -- Solo el aviso del tramo en que está: si la tarea se retrasó, no se envían a la vez los de tramos ya pasados.
        v_umbral := case when v_resto <= 3600 then '1h' when v_resto <= 21600 then '6h' when v_resto <= 86400 then '24h' end;
        if v_umbral is not null and gracia.registrar(v_t, p.ciclo, 'aviso_' || v_umbral, 'sistema', null, null,
                                                     jsonb_build_object('vence_en', p.vence_en, 'umbral', v_umbral)) then
          perform gracia.emitir_aviso(v_t, p.ciclo, v_umbral, p.vence_en);
          v_avisos := v_avisos + 1;
        end if;
      end if;
    exception when others then
      v_fallos := v_fallos + 1;
      raise warning 'gracia.mantenimiento: la empresa % falló: %', v_t, sqlerrm;
    end;
  end loop;
  return jsonb_build_object('avisos', v_avisos, 'vencidas', v_vencidas, 'fallos', v_fallos);
end
$$;

create function gracia.programar_mantenimiento() returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if to_regnamespace('cron') is null or to_regprocedure('cron.schedule(text,text,text)') is null then
    return 'sin_pg_cron';
  end if;
  execute $c$select cron.schedule('gracia-mantenimiento', '*/5 * * * *', 'select gracia.mantenimiento()')$c$;
  return 'programada';
end
$$;
select gracia.programar_mantenimiento();

-- ---------------------------------------------------------------------------------------------
-- 6. API de la empresa
-- ---------------------------------------------------------------------------------------------
-- Estado de la gracia de la propia empresa. Solo el administrador (con o sin segundo factor: es una lectura).
create function api.gracia_estado() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if s.rol is distinct from 'admin_tenant' then
    raise exception 'Solo el administrador de la empresa' using errcode = '42501';
  end if;
  return gracia.resumen_estado(s.tenant) || jsonb_build_object('puede_actuar', s.mfa);
end
$$;

-- El administrador marca la empresa como instalada. Solo una vez: reabrirla es de la plataforma.
create function api.gracia_marcar_instalado(p_modalidad text, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.exigir_admin_mfa(s);
  return gracia.iniciar(s.tenant, p_modalidad, null, 'administrador', s.usuario, s.actor, p_nota) || jsonb_build_object('puede_actuar', true);
end
$$;

-- El administrador confirma el acta vigente. Cierra la gracia para siempre y queda registrada con quién, cuándo y la versión.
create function api.gracia_confirmar_acta(p_version text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p gracia.periodo%rowtype;
  v_acta gracia.acta_texto%rowtype;
  v_previo text;
  v_resumen jsonb;
begin
  perform l1.exigir_admin_mfa(s);
  perform ledger.bloquear_tenant(s.tenant);
  select * into p from gracia.periodo x where x.tenant_id = s.tenant for update;
  if not found then
    raise exception 'La instalación todavía no se ha marcado como hecha' using errcode = '22023', detail = 'gracia_sin_iniciar';
  end if;
  if p.estado = 'aceptada' then
    return gracia.resumen_estado(s.tenant) || jsonb_build_object('puede_actuar', true, 'ya_aceptada', true);
  end if;
  select * into v_acta from gracia.acta_texto a order by a.publicada_en desc, a.version desc limit 1;
  if v_acta.version is null or p_version is distinct from v_acta.version then
    raise exception 'Hay que confirmar la versión vigente del acta' using errcode = '22023', detail = 'version_no_vigente';
  end if;
  v_previo := gracia.estado_efectivo(s.tenant);
  v_resumen := jsonb_build_object(
    'modalidad', p.modalidad, 'instalado_en', p.instalado_en, 'vence_en', p.vence_en, 'ciclo', p.ciclo,
    'sedes', (select count(*) from core.sede x where x.tenant_id = s.tenant),
    'personas_activas', (select count(*) from core.trabajador x where x.tenant_id = s.tenant and x.estado <> 'baja'),
    'dispositivos', (select count(*) from dispositivos.dispositivo x where x.tenant_id = s.tenant),
    'placas', (select count(*) from dispositivos.placa x where x.tenant_id = s.tenant),
    'modulos', coalesce((select jsonb_agg(m.modulo order by m.modulo) from core.modulo_tenant m where m.tenant_id = s.tenant and m.activo), '[]'::jsonb));
  insert into gracia.acta_aceptacion (tenant_id, version, huella, ciclo, estado_previo, aceptada_por, autor, resumen)
  values (s.tenant, v_acta.version, v_acta.huella, p.ciclo, v_previo, s.usuario, s.actor, v_resumen);
  update gracia.periodo set estado = 'aceptada', aceptada_en = clock_timestamp(), version_acta = v_acta.version, actualizado_en = clock_timestamp()
   where tenant_id = s.tenant;
  perform gracia.registrar(s.tenant, p.ciclo, 'acta_confirmada', 'administrador', s.actor, null,
    jsonb_build_object('version', v_acta.version, 'huella', encode(v_acta.huella, 'hex'), 'estado_previo', v_previo));
  return gracia.resumen_estado(s.tenant) || jsonb_build_object('puede_actuar', true);
end
$$;

create function api.gracia_aviso_leer(p_aviso uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_n int;
begin
  if s.rol is distinct from 'admin_tenant' then
    raise exception 'Solo el administrador de la empresa' using errcode = '42501';
  end if;
  update gracia.aviso set leido_en = coalesce(leido_en, clock_timestamp()), leido_por = coalesce(leido_por, s.usuario)
   where id = p_aviso and tenant_id = s.tenant;
  get diagnostics v_n = row_count;
  return v_n > 0;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. API de la plataforma (superadministrador con segundo factor)
-- ---------------------------------------------------------------------------------------------
create function api.plataforma_gracia_empresas() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
begin
  return coalesce((
    select jsonb_agg(f.fila order by f.orden, f.nombre, f.id)
      from (select t.id, t.nombre,
                   case gracia.estado_efectivo(t.id) when 'vencida' then 1 when 'en_gracia' then 2 when 'sin_iniciar' then 3 else 4 end as orden,
                   jsonb_build_object('tenant_id', t.id, 'nombre', t.nombre, 'estado', gracia.estado_efectivo(t.id),
                     'modalidad', p.modalidad, 'ciclo', p.ciclo, 'instalado_en', p.instalado_en, 'vence_en', p.vence_en,
                     'segundos_restantes', case when gracia.estado_efectivo(t.id) = 'en_gracia'
                                                then greatest(0, floor(extract(epoch from p.vence_en - clock_timestamp())))::int else 0 end) as fila
              from core.tenant t left join gracia.periodo p on p.tenant_id = t.id
             order by 3, t.nombre, t.id limit 500) f), '[]'::jsonb);
end
$$;

create function api.plataforma_gracia_estado(p_tenant uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
begin
  if p_tenant is null or not exists (select 1 from core.tenant t where t.id = p_tenant) then
    raise exception 'Empresa no encontrada' using errcode = '22023';
  end if;
  return gracia.resumen_estado(p_tenant) || jsonb_build_object('nombre', (select t.nombre from core.tenant t where t.id = p_tenant));
end
$$;

create function api.plataforma_gracia_marcar_instalado(p_tenant uuid, p_modalidad text, p_horas int default null, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
begin
  if p_tenant is null or not exists (select 1 from core.tenant t where t.id = p_tenant) then
    raise exception 'Empresa no encontrada' using errcode = '22023';
  end if;
  return gracia.iniciar(p_tenant, p_modalidad, p_horas, 'plataforma', v_actor, ledger.seudonimo_autor(p_tenant, v_actor), p_nota);
end
$$;

-- Prórroga: añade horas al vencimiento de una gracia en curso. Nunca deja más de 30 días por delante.
create function api.plataforma_gracia_prorrogar(p_tenant uuid, p_horas int, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_motivo text := plataforma.texto_limpio(p_motivo, 10, 500, 'Motivo de la prórroga');
  p gracia.periodo%rowtype;
  v_nuevo timestamptz;
begin
  if p_tenant is null or not exists (select 1 from core.tenant t where t.id = p_tenant) then
    raise exception 'Empresa no encontrada' using errcode = '22023';
  end if;
  if p_horas is null or p_horas < 1 or p_horas > 720 then
    raise exception 'Una prórroga va de 1 hora a 30 días' using errcode = '22023', detail = 'horas_fuera_de_rango';
  end if;
  perform ledger.bloquear_tenant(p_tenant);
  select * into p from gracia.periodo x where x.tenant_id = p_tenant for update;
  if not found then
    raise exception 'La gracia de esta empresa no se ha iniciado' using errcode = '22023', detail = 'gracia_sin_iniciar';
  end if;
  if p.estado = 'aceptada' then
    raise exception 'La empresa ya aceptó el acta: no hay gracia que prorrogar' using errcode = '22023', detail = 'acta_aceptada';
  end if;
  if gracia.estado_efectivo(p_tenant) <> 'en_gracia' then
    raise exception 'Solo se prorroga una gracia en curso: si ya venció, se reabre' using errcode = '22023', detail = 'gracia_no_en_curso';
  end if;
  v_nuevo := p.vence_en + make_interval(hours => p_horas);
  if v_nuevo > clock_timestamp() + interval '720 hours' then
    raise exception 'La gracia no puede quedar a más de 30 días del vencimiento' using errcode = '22023', detail = 'maximo_30_dias';
  end if;
  update gracia.periodo set vence_en = v_nuevo, ciclo = p.ciclo + 1, estado = 'en_gracia', vencida_en = null, actualizado_en = clock_timestamp()
   where tenant_id = p_tenant;
  perform gracia.registrar(p_tenant, p.ciclo + 1, 'prorrogada', 'plataforma', ledger.seudonimo_autor(p_tenant, v_actor), v_motivo,
    jsonb_build_object('horas', p_horas, 'vence_antes', p.vence_en, 'vence_despues', v_nuevo));
  return gracia.resumen_estado(p_tenant);
end
$$;

-- Reapertura: una gracia vencida y sin acta vuelve a empezar con las horas que se indiquen.
create function api.plataforma_gracia_reabrir(p_tenant uuid, p_horas int, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_motivo text := plataforma.texto_limpio(p_motivo, 10, 500, 'Motivo de la reapertura');
  p gracia.periodo%rowtype;
  v_ahora timestamptz := clock_timestamp();
begin
  if p_tenant is null or not exists (select 1 from core.tenant t where t.id = p_tenant) then
    raise exception 'Empresa no encontrada' using errcode = '22023';
  end if;
  if p_horas is null or p_horas < 24 or p_horas > 720 then
    raise exception 'El periodo de gracia va de 24 horas a 30 días' using errcode = '22023', detail = 'horas_fuera_de_rango';
  end if;
  perform ledger.bloquear_tenant(p_tenant);
  select * into p from gracia.periodo x where x.tenant_id = p_tenant for update;
  if not found then
    raise exception 'La gracia de esta empresa no se ha iniciado' using errcode = '22023', detail = 'gracia_sin_iniciar';
  end if;
  if p.estado = 'aceptada' then
    raise exception 'La empresa ya aceptó el acta: no hay gracia que reabrir' using errcode = '22023', detail = 'acta_aceptada';
  end if;
  if gracia.estado_efectivo(p_tenant) <> 'vencida' then
    raise exception 'Solo se reabre una gracia vencida: si sigue en curso, se prorroga' using errcode = '22023', detail = 'gracia_no_vencida';
  end if;
  update gracia.periodo set estado = 'en_gracia', ciclo = p.ciclo + 1, horas = p_horas, inicio_ciclo = v_ahora,
         vence_en = v_ahora + make_interval(hours => p_horas), vencida_en = null, actualizado_en = v_ahora
   where tenant_id = p_tenant;
  perform gracia.registrar(p_tenant, p.ciclo + 1, 'reabierta', 'plataforma', ledger.seudonimo_autor(p_tenant, v_actor), v_motivo,
    jsonb_build_object('horas', p_horas, 'vence_antes', p.vence_en, 'vence_despues', v_ahora + make_interval(hours => p_horas)));
  return gracia.resumen_estado(p_tenant);
end
$$;

-- Duración por defecto de cada modalidad y texto vigente del acta.
create function api.plataforma_gracia_modalidades() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
begin
  return jsonb_build_object(
    'modalidades', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'nombre', i.nombre, 'horas', coalesce(m.horas, 72),
                       'actualizado_en', m.actualizado_en) order by i.id)
                               from cobro.paquete_instalacion i left join gracia.modalidad m on m.modalidad = i.id), '[]'::jsonb),
    'acta', (select jsonb_build_object('version', a.version, 'titulo', a.titulo, 'texto', a.texto, 'huella', encode(a.huella, 'hex'),
                       'publicada_en', a.publicada_en)
               from gracia.acta_texto a order by a.publicada_en desc, a.version desc limit 1),
    'historial', coalesce((select jsonb_agg(jsonb_build_object('modalidad', h.modalidad, 'horas_antes', h.horas_antes,
                       'horas_despues', h.horas_despues, 'motivo', h.motivo, 'cambiado_en', h.cambiado_en) order by h.id desc)
                             from (select * from gracia.modalidad_historial x order by x.id desc limit 20) h), '[]'::jsonb));
end
$$;

create function api.plataforma_gracia_modalidad_guardar(p_modalidad text, p_horas int, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_motivo text := plataforma.texto_limpio(p_motivo, 10, 500, 'Motivo del cambio');
  v_antes int;
begin
  if p_modalidad is null or not exists (select 1 from cobro.paquete_instalacion i where i.id = p_modalidad) then
    raise exception 'Modalidad de instalación no válida' using errcode = '22023', detail = 'modalidad_no_valida';
  end if;
  if p_horas is null or p_horas < 24 or p_horas > 720 then
    raise exception 'El periodo de gracia va de 24 horas a 30 días' using errcode = '22023', detail = 'horas_fuera_de_rango';
  end if;
  select m.horas into v_antes from gracia.modalidad m where m.modalidad = p_modalidad for update;
  insert into gracia.modalidad (modalidad, horas, actualizado_por) values (p_modalidad, p_horas, v_actor)
  on conflict (modalidad) do update set horas = excluded.horas, actualizado_por = excluded.actualizado_por, actualizado_en = clock_timestamp();
  insert into gracia.modalidad_historial (modalidad, horas_antes, horas_despues, motivo, cambiado_por)
  values (p_modalidad, v_antes, p_horas, v_motivo, v_actor);
  return jsonb_build_object('modalidad', p_modalidad, 'horas_antes', v_antes, 'horas_despues', p_horas);
end
$$;

-- Publica una versión nueva del acta. Las anteriores se conservan: las aceptaciones ya hechas apuntan a su versión.
create function api.plataforma_gracia_acta_publicar(p_version text, p_titulo text, p_texto text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_titulo text := plataforma.texto_limpio(p_titulo, 3, 200, 'Título del acta');
begin
  if p_version is null or p_version !~ '^[a-z0-9][a-z0-9._-]{2,48}$' then
    raise exception 'Versión no válida: minúsculas, cifras, punto, guion y guion bajo' using errcode = '22023', detail = 'version_no_valida';
  end if;
  if p_texto is null or length(btrim(p_texto)) < 50 or length(p_texto) > 20000 then
    raise exception 'El texto del acta debe tener entre 50 y 20.000 caracteres' using errcode = '22023', detail = 'texto_no_valido';
  end if;
  insert into gracia.acta_texto (version, titulo, texto, huella, publicada_por)
  values (p_version, v_titulo, p_texto, sha256(convert_to(p_texto, 'UTF8')), v_actor);
  return jsonb_build_object('version', p_version, 'huella', encode(sha256(convert_to(p_texto, 'UTF8')), 'hex'));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 8. Permisos
-- ---------------------------------------------------------------------------------------------
revoke all on all functions in schema gracia from public, anon, authenticated, service_role;
revoke all on function api.gracia_estado(), api.gracia_marcar_instalado(text, text), api.gracia_confirmar_acta(text), api.gracia_aviso_leer(uuid),
  api.plataforma_gracia_empresas(), api.plataforma_gracia_estado(uuid), api.plataforma_gracia_marcar_instalado(uuid, text, int, text),
  api.plataforma_gracia_prorrogar(uuid, int, text), api.plataforma_gracia_reabrir(uuid, int, text), api.plataforma_gracia_modalidades(),
  api.plataforma_gracia_modalidad_guardar(text, int, text), api.plataforma_gracia_acta_publicar(text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function api.gracia_estado(), api.gracia_marcar_instalado(text, text), api.gracia_confirmar_acta(text), api.gracia_aviso_leer(uuid),
  api.plataforma_gracia_empresas(), api.plataforma_gracia_estado(uuid), api.plataforma_gracia_marcar_instalado(uuid, text, int, text),
  api.plataforma_gracia_prorrogar(uuid, int, text), api.plataforma_gracia_reabrir(uuid, int, text), api.plataforma_gracia_modalidades(),
  api.plataforma_gracia_modalidad_guardar(text, int, text), api.plataforma_gracia_acta_publicar(text, text, text)
  to authenticated;
