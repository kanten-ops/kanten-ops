-- Cierre de los huecos del bloque de métodos de fichaje (D-FICH-13 a D-FICH-16):
--  1. Firma manuscrita al fichar, guardada con huella SHA-256 y ligada al evento, configurable por
--     cliente y por sede (plantilla de plataforma v3).
--  2. El servidor verifica el SHA-256 de los bytes de la foto y de la firma al recibirlos: los clientes ya no
--     suben a Storage directamente, suben por la función fichaje-foto, que calcula la huella, la registra
--     (fich.foto_subida) y guarda el objeto. api.fichar solo acepta una foto o firma cuya huella coincide.
--  3. Purga programada de las fotos vencidas según la retención de cada cliente (pg_cron si existe).
-- Redefine api.fichar, api.config_fichaje, api.fichajes_con_evidencia y fich.ruta_foto_ok de 20261221000100.

-- ---------------------------------------------------------------------------------------------
-- 0. Plantilla de plataforma versión 3
-- ---------------------------------------------------------------------------------------------
do $$
declare
  d jsonb;
  k text;
  v jsonb;
begin
  select documento into d from l1.politica_version
   where nivel = 'plataforma' and plantilla = 'presencia_reforzada' order by version desc limit 1;
  for k, v in select * from jsonb_each($j${
    "firma_fichaje": {"tipo": "booleano", "valor": false, "nivel_minimo": "sede", "marca": "NV",
      "fuente": "D-FICH-13: pide firma manuscrita al fichar (tableta o móvil)"},
    "firma_exigir": {"tipo": "booleano", "valor": false, "nivel_minimo": "sede", "marca": "NV"}
  }$j$::jsonb) loop
    d := jsonb_set(d, array['parametros', k], v, true);
  end loop;
  perform l1.publicar_plantilla('presencia_reforzada', d, now());
end $$;

-- ---------------------------------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------------------------------
alter table fich.verificacion
  add column firma_requerida boolean not null default false,
  add column firma boolean not null default false;

-- Huella calculada por el servidor al recibir los bytes (función fichaje-foto, rol de servicio).
create table fich.foto_subida (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  ruta text not null check (ruta ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}(\.firma\.png|\.jpg)$'),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  bytes int not null check (bytes between 1 and 2000000),
  subida_por uuid not null,
  creada_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, ruta)
);

create table fich.firma (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid not null,
  ruta text not null,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  bytes int not null check (bytes between 1 and 200000),
  creada_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, event_id)
);

-- Cola de borrado de objetos: la base marca lo vencido y la función de borde borra de Storage con su API.
create table fich.foto_purga (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  ruta text not null,
  marcada_en timestamptz not null default clock_timestamp(),
  borrada_en timestamptz,
  primary key (tenant_id, event_id)
);

do $$
declare t text;
begin
  foreach t in array array['fich.foto_subida', 'fich.firma'] loop
    execute format('create trigger solo_insercion_fila before update or delete on %s for each row execute function ledger.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on %s for each statement execute function ledger.rechazar_modificacion()', t);
  end loop;
end $$;

revoke all on fich.foto_subida, fich.firma, fich.foto_purga from public, anon, authenticated, service_role;
alter table fich.foto_subida enable row level security;
alter table fich.firma enable row level security;
alter table fich.foto_purga enable row level security;
grant select on fich.firma to authenticated;
create policy firma_leer on fich.firma for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() = 'admin_tenant'
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or exists (select 1 from core.trabajador w where w.tenant_id = firma.tenant_id and w.worker_ref = firma.worker_ref
                            and w.user_id = auth.uid())));

-- ---------------------------------------------------------------------------------------------
-- 2. Verificación de la huella de lo que sube el cliente (solo la función de borde)
-- ---------------------------------------------------------------------------------------------
create function api.foto_registrar_subida(p_usuario uuid, p_ruta text, p_sha256 text, p_bytes int) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_p text[] := string_to_array(p_ruta, '/');
  v_tenant uuid;
  v_sede uuid;
  v_ok boolean;
  u fich.foto_subida;
begin
  if p_ruta is null or p_ruta !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}(\.firma\.png|\.jpg)$' or p_sha256 !~ '^[0-9a-f]{64}$'
     or p_bytes not between 1 and 2000000 then
    raise exception 'Ruta o huella no válidas' using errcode = '22023';
  end if;
  v_tenant := v_p[1]::uuid;
  v_sede := v_p[2]::uuid;
  if p_ruta like '%.firma.png' and p_bytes > 200000 then
    raise exception 'La firma pesa demasiado' using errcode = '22023';
  end if;
  -- Quien sube es un trabajador de esa sede (su móvil) o el supervisor o administrador del cliente (la tableta).
  select exists (select 1 from core.trabajador w where w.tenant_id = v_tenant and w.user_id = p_usuario and w.sede_id = v_sede and w.estado <> 'baja')
      or exists (select 1 from core.rol_usuario r where r.user_id = p_usuario and r.tenant_id = v_tenant
                  and (r.rol = 'admin_tenant' or (r.rol = 'supervisor' and v_sede = any (r.sedes)))) into v_ok;
  if not v_ok then
    raise exception 'Sin permiso para subir a esta sede' using errcode = '42501';
  end if;
  select * into u from fich.foto_subida x where x.tenant_id = v_tenant and x.ruta = p_ruta;
  if found then
    if u.sha256 <> p_sha256 then
      raise exception 'Ya hay un archivo distinto en esta ruta' using errcode = '23505';
    end if;
    return jsonb_build_object('estado', 'ya_registrada');
  end if;
  insert into fich.foto_subida (tenant_id, ruta, sha256, bytes, subida_por) values (v_tenant, p_ruta, p_sha256, p_bytes, p_usuario);
  return jsonb_build_object('estado', 'registrada');
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 3. Purga de fotos vencidas
-- ---------------------------------------------------------------------------------------------
-- Marca como borradas las fotos que pasaron la retención de su cliente y su sede y las pone en la cola de
-- borrado de objetos. La firma no se purga: es parte de la evidencia del fichaje como el evento.
create function fich.purgar_fotos_vencidas() returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  f record;
  v_n int := 0;
begin
  for f in
    select x.tenant_id, x.event_id, x.ruta from fich.foto x
     where not exists (select 1 from fich.foto_borrada b where b.tenant_id = x.tenant_id and b.event_id = x.event_id)
       and x.creada_en < now() - make_interval(days => (l1.politica_vigente(x.tenant_id, x.sede_id, clock_timestamp()) -> 'valores' ->> 'foto_retencion_dias')::int)
     order by x.creada_en
     limit 5000
  loop
    insert into fich.foto_borrada (tenant_id, event_id, borrada_por) values (f.tenant_id, f.event_id, '00000000-0000-0000-0000-000000000000') on conflict do nothing;
    insert into fich.foto_purga (tenant_id, event_id, ruta) values (f.tenant_id, f.event_id, f.ruta) on conflict do nothing;
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;

create function api.foto_purga_pendientes() returns jsonb
language sql security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object('tenant_id', p.tenant_id, 'event_id', p.event_id, 'ruta', p.ruta) order by p.marcada_en), '[]'::jsonb)
    from (select * from fich.foto_purga where borrada_en is null order by marcada_en limit 200) p
$$;

create function api.foto_purga_confirmar(p_tenant uuid, p_event uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  update fich.foto_purga set borrada_en = clock_timestamp() where tenant_id = p_tenant and event_id = p_event and borrada_en is null;
  return found;
end
$$;

-- Programa la purga diaria si el proyecto tiene pg_cron (Supabase lo trae). Sin él, no hace nada: la función se
-- puede llamar a mano o desde otro planificador. El borrado de los objetos lo hace la función de borde.
create function fich.programar_purga() returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if to_regnamespace('cron') is null then
    return 'sin_pg_cron';
  end if;
  execute $c$select cron.schedule('fich-purga-fotos', '17 3 * * *', 'select fich.purgar_fotos_vencidas()')$c$;
  return 'programada';
end
$$;
select fich.programar_purga();

-- Los clientes ya no suben a Storage: solo lo hace la función de borde tras verificar la huella.
create or replace function fich.instalar_politicas_storage() returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  insert into storage.buckets (id, name, public) values ('fichaje-fotos', 'fichaje-fotos', false) on conflict (id) do nothing;
  execute 'drop policy if exists fichaje_fotos_subir on storage.objects';
  execute 'drop policy if exists fichaje_fotos_leer on storage.objects';
  execute $p$create policy fichaje_fotos_leer on storage.objects for select to authenticated
    using (bucket_id = 'fichaje-fotos' and fich.ruta_foto_ok(name, false))$p$;
end
$$;
do $$
begin
  if to_regclass('storage.objects') is not null and to_regclass('storage.buckets') is not null then
    perform fich.instalar_politicas_storage();
  end if;
end $$;

create or replace function api.fichar(p_contenido text, p_turno_ref uuid default null, p_evidencia jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c ledger.campos_evento;
  w core.trabajador;
  v_ev jsonb := coalesce(p_evidencia, '{}'::jsonb);
  v_pol jsonb;
  v_val jsonb;
  v_metodo text;
  v_avisos text[] := '{}';
  v_refuerzo text;
  v_uv boolean := false;
  v_canje fich.qr_canje;
  v_prueba fich.passkey_prueba;
  v_geo jsonb;
  v_geo_res jsonb;
  v_modo text;
  v_lat double precision; v_lon double precision; v_prec int;
  v_res text;
  v_foto jsonb;
  v_pct int;
  v_req boolean;
  v_g smallint;
  v_pin fich.pin_trabajador;
  v_resp jsonb;
  v_motivo text;
  v_ruta text;
  v_firma jsonb;
  v_firma_req boolean;
  v_ruta_f text;
  j jsonb;
  t l4.turno_asignado;
  v_vmot text;
  v_dup boolean;
begin
  c := ledger.extraer(p_contenido);
  if c.origen <> 'aparato' then
    raise exception 'Por esta vía solo se registran eventos de aparato' using errcode = '42501';
  end if;
  v_metodo := c.metodo_declarado;
  select * into w from core.trabajador x where x.tenant_id = s.tenant and x.worker_ref = c.worker_ref;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  -- Un reintento de un evento ya guardado no vuelve a verificar nada (los códigos de un solo uso ya se gastaron).
  select exists (select 1 from ledger.evento_clave k where k.tenant_id = s.tenant and k.event_id = c.event_id) into v_dup;
  if v_dup then
    return ledger.ingerir_evento(p_contenido);
  end if;
  -- Ámbito de quien registra: el operario solo lo propio; el supervisor, sus sedes (ledger.ingerir_evento lo repite).
  if s.rol = 'operario' and w.user_id is distinct from s.usuario then
    raise exception 'Un operario solo registra eventos propios' using errcode = '42501';
  elsif s.rol = 'supervisor' and not coalesce(w.sede_id = any (s.sedes), false) then
    raise exception 'El trabajador está fuera del ámbito del supervisor' using errcode = '42501';
  end if;

  -- Los eventos que no son entrada o salida (correcciones, etc.) no llevan verificación de método.
  if c.event_type not in ('entrada', 'salida') then
    return api.registrar_fichaje_simple(p_contenido, p_turno_ref);
  end if;

  v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
  v_val := v_pol -> 'valores';

  -- 1. Método admitido por la política y por el módulo.
  if v_metodo <> 'sesion_app' and not app.modulo_activo_en(s.tenant, 'metodos_fichaje') then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'modulo_no_contratado');
  end if;
  if v_metodo in ('nfc_sdm', 'tarjeta_terminal', 'qr_fijo', 'puente_cuadrilla') then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_no_admitido_por_esta_via');
  end if;
  if v_metodo not in ('sesion_app', 'qr_dinamico', 'pin_kiosco', 'passkey') then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_desconocido');
  end if;
  if not coalesce(v_val -> 'metodos_permitidos' ? v_metodo, false) then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_no_admitido_en_la_sede');
  end if;

  -- 2. Prueba propia de cada método.
  if v_metodo = 'qr_dinamico' then
    select * into v_canje from fich.qr_canje q
     where q.tenant_id = s.tenant and q.id = nullif(v_ev ->> 'qr_canje', '')::uuid for update;
    if not found or v_canje.worker_ref <> c.worker_ref or v_canje.sede_id <> w.sede_id then
      v_motivo := 'qr_canje_no_valido';
    elsif v_canje.evento_id is not null then
      v_motivo := 'qr_canje_ya_usado';
    elsif abs(extract(epoch from c.t_wall - v_canje.canjeado_en)) > 600 then
      v_motivo := 'qr_canje_fuera_de_tiempo';
    end if;
  elsif v_metodo = 'pin_kiosco' then
    if s.rol not in ('supervisor', 'admin_tenant') then
      v_motivo := 'pin_solo_en_tableta_de_la_sede';
    else
      select * into v_pin from fich.pin_trabajador p where p.tenant_id = s.tenant and p.trabajador_id = w.id for update;
      if not found then
        v_motivo := 'sin_pin';
      elsif v_pin.bloqueado_hasta is not null and v_pin.bloqueado_hasta > clock_timestamp() then
        v_motivo := 'pin_bloqueado';
      elsif v_ev ->> 'pin' is null or v_pin.resumen <> extensions.crypt(v_ev ->> 'pin', v_pin.resumen) then
        update fich.pin_trabajador set intentos = intentos + 1,
               bloqueado_hasta = case when intentos + 1 >= (v_val ->> 'pin_intentos_max')::int
                                      then clock_timestamp() + make_interval(mins => (v_val ->> 'pin_bloqueo_min')::int) end
         where tenant_id = s.tenant and trabajador_id = w.id;
        v_motivo := 'pin_incorrecto';
      else
        update fich.pin_trabajador set intentos = 0, bloqueado_hasta = null where tenant_id = s.tenant and trabajador_id = w.id;
      end if;
    end if;
  end if;
  -- Llave del teléfono: método principal o refuerzo.
  if v_motivo is null and (v_metodo = 'passkey' or v_ev ? 'passkey_prueba') then
    select * into v_prueba from fich.passkey_prueba p
     where p.tenant_id = s.tenant and p.id = nullif(v_ev ->> 'passkey_prueba', '')::uuid for update;
    if not found or v_prueba.worker_ref <> c.worker_ref then
      v_motivo := 'passkey_prueba_no_valida';
    elsif v_prueba.evento_id is not null then
      v_motivo := 'passkey_prueba_ya_usada';
    elsif abs(extract(epoch from c.t_wall - v_prueba.verificada_en)) > 300 then
      v_motivo := 'passkey_prueba_fuera_de_tiempo';
    elsif coalesce((v_val ->> 'biometria')::boolean, false) and not v_prueba.verificacion_usuario then
      v_motivo := 'passkey_sin_verificacion_de_usuario';
    else
      v_uv := v_prueba.verificacion_usuario;
      if v_metodo <> 'passkey' then v_refuerzo := 'passkey'; end if;
    end if;
  end if;
  if v_motivo is not null then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, v_motivo);
  end if;

  -- 3. Geocerca en el servidor. La posición se usa y se descarta.
  v_geo := fich.geocerca_vigente(s.tenant, w.sede_id);
  v_modo := coalesce(v_geo ->> 'modo', 'off');
  -- La tableta de la sede está en la sede: la geocerca es para los métodos del teléfono personal (D-FICH-07).
  if v_modo <> 'off' and (v_geo ->> 'tipo') is not null and v_metodo <> 'pin_kiosco' then
    if v_ev ? 'posicion' and jsonb_typeof(v_ev -> 'posicion') = 'object' then
      begin
        v_lat := (v_ev -> 'posicion' ->> 'lat')::double precision;
        v_lon := (v_ev -> 'posicion' ->> 'lon')::double precision;
        v_prec := round((v_ev -> 'posicion' ->> 'precision_m')::numeric)::int;
      exception when others then
        v_lat := null; v_lon := null; v_prec := null;
      end;
    end if;
    -- El compromiso del evento ata la posición declarada al evento firmado por el teléfono.
    j := p_contenido::jsonb;
    if v_lat is not null and j ? 'pos_commit' and (j ->> 'pos_commit') is distinct from encode(sha256(convert_to(
         format('%s:%s:%s:%s', c.event_id, round(v_lat::numeric, 6), round(v_lon::numeric, 6), v_prec), 'UTF8')), 'hex') then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'compromiso_de_posicion_no_coincide');
    end if;
    v_geo_res := fich.evaluar_geocerca(v_geo, v_lat, v_lon, v_prec, (v_val ->> 'geocerca_precision_max_m')::int);
    v_res := v_geo_res ->> 'resultado';
    if v_res <> 'dentro' then
      if v_modo = 'exigir' then
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo,
          case v_res when 'fuera' then 'fuera_de_geocerca' else 'ubicacion_no_confirmada' end);
      end if;
      v_avisos := array_append(v_avisos, case v_res when 'fuera' then 'fuera_de_geocerca' else 'ubicacion_no_confirmada' end);
    end if;
  end if;

  -- 4. Foto de evidencia.
  v_pct := coalesce((v_val ->> 'foto_fichaje_pct')::int, 0);
  v_req := fich.foto_requerida(c.event_id, v_pct) or (v_metodo = 'pin_kiosco' and v_pct > 0);
  if v_ev ? 'foto' and jsonb_typeof(v_ev -> 'foto') = 'object' then
    v_ruta := format('%s/%s/%s.jpg', s.tenant, w.sede_id, c.event_id);
    if (v_ev -> 'foto' ->> 'ruta') is distinct from v_ruta or (v_ev -> 'foto' ->> 'sha256') !~ '^[0-9a-f]{64}$'
       or coalesce((v_ev -> 'foto' ->> 'bytes')::int, 0) not between 1 and 2000000 then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'foto_no_valida');
    end if;
    v_foto := v_ev -> 'foto';
    -- El servidor ya calculó el SHA-256 de los bytes al recibirlos (función fichaje-foto): la huella declarada
    -- tiene que coincidir con la verificada (D-FICH-13).
    if not exists (select 1 from fich.foto_subida u where u.tenant_id = s.tenant and u.ruta = v_ruta
                    and u.sha256 = v_foto ->> 'sha256' and u.bytes = (v_foto ->> 'bytes')::int) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'foto_no_verificada');
    end if;
  elsif v_req then
    if coalesce((v_val ->> 'foto_exigir')::boolean, false) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'foto_obligatoria');
    end if;
    v_avisos := array_append(v_avisos, 'falta_foto');
  end if;

  -- 4b. Firma manuscrita (tableta o móvil), con la misma verificación de huella que la foto.
  v_firma_req := coalesce((v_val ->> 'firma_fichaje')::boolean, false);
  if v_ev ? 'firma' and jsonb_typeof(v_ev -> 'firma') = 'object' then
    v_ruta_f := format('%s/%s/%s.firma.png', s.tenant, w.sede_id, c.event_id);
    if (v_ev -> 'firma' ->> 'ruta') is distinct from v_ruta_f or (v_ev -> 'firma' ->> 'sha256') !~ '^[0-9a-f]{64}$'
       or coalesce((v_ev -> 'firma' ->> 'bytes')::int, 0) not between 1 and 200000 then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'firma_no_valida');
    end if;
    v_firma := v_ev -> 'firma';
    if not exists (select 1 from fich.foto_subida u where u.tenant_id = s.tenant and u.ruta = v_ruta_f
                    and u.sha256 = v_firma ->> 'sha256' and u.bytes = (v_firma ->> 'bytes')::int) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'firma_no_verificada');
    end if;
  elsif v_firma_req then
    if coalesce((v_val ->> 'firma_exigir')::boolean, false) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'firma_obligatoria');
    end if;
    v_avisos := array_append(v_avisos, 'falta_firma');
  end if;

  -- 5. Grado verificado frente al mínimo de la sede.
  v_g := fich.grado(v_metodo, v_uv, v_refuerzo is not null, coalesce(v_res = 'dentro', false));
  if v_g < (v_val ->> 'g_minimo')::int then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'garantia_insuficiente');
  end if;
  if c.g_level_declarado > v_g then
    v_avisos := array_append(v_avisos, 'garantia_declarada_superior');
  end if;

  -- 6. Al libro, y después las tablas laterales (misma transacción: o todo o nada).
  v_resp := ledger.ingerir_evento(p_contenido);
  if v_resp ->> 'estado' not in ('creado', 'duplicado') then
    return v_resp;
  end if;
  if v_resp ->> 'estado' = 'creado' then
    insert into fich.verificacion (tenant_id, event_id, worker_ref, sede_id, metodo, g_declarado, g_verificado, refuerzo, geocerca,
                                   geocerca_modo, distancia_m, precision_m, foto_requerida, foto, firma_requerida, firma, avisos, politica_hash)
    values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_metodo, c.g_level_declarado, v_g, v_refuerzo, v_res, v_modo,
            (v_geo_res ->> 'distancia_m')::int, v_prec, v_req, v_foto is not null, v_firma_req, v_firma is not null, v_avisos, v_pol ->> 'hash')
    on conflict (tenant_id, event_id) do nothing;
    if v_canje.id is not null then update fich.qr_canje set evento_id = c.event_id where id = v_canje.id; end if;
    if v_prueba.id is not null then update fich.passkey_prueba set evento_id = c.event_id where id = v_prueba.id; end if;
    if v_foto is not null then
      insert into fich.foto (tenant_id, event_id, worker_ref, sede_id, ruta, sha256, bytes, motivo)
      values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_ruta, v_foto ->> 'sha256', (v_foto ->> 'bytes')::int,
              case when v_metodo = 'pin_kiosco' then 'tableta' when v_pct >= 100 then 'sistematica' else 'aleatoria' end)
      on conflict (tenant_id, event_id) do nothing;
    end if;
    if v_firma is not null then
      insert into fich.firma (tenant_id, event_id, worker_ref, sede_id, ruta, sha256, bytes)
      values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_ruta_f, v_firma ->> 'sha256', (v_firma ->> 'bytes')::int)
      on conflict (tenant_id, event_id) do nothing;
    end if;
  end if;

  -- 7. Vínculo con el turno (como api.registrar_fichaje: un vínculo inválido nunca pierde el evento).
  if p_turno_ref is not null then
    select * into t from l4.turnos_vigentes(s.tenant) x where x.turno_ref = p_turno_ref;
    if not app.modulo_activo_en(s.tenant, 'cuadrantes') then
      v_vmot := 'modulo_no_contratado';
    elsif c.event_type not in ('entrada', 'salida') then
      v_vmot := 'tipo_no_ligable';
    elsif not found or t.worker_ref is distinct from w.worker_ref then
      v_vmot := 'turno_no_es_de_la_persona';
    end if;
    if v_vmot is not null then
      return v_resp || jsonb_build_object('vinculo', 'rechazado', 'vinculo_motivo', v_vmot, 'g_verificado', v_g, 'avisos', to_jsonb(v_avisos));
    end if;
    insert into plan.fichaje_turno (tenant_id, event_id, turno_ref, worker_ref, sede_id)
    values (s.tenant, c.event_id, t.turno_ref, t.worker_ref, t.sede_id) on conflict (tenant_id, event_id) do nothing;
    return v_resp || jsonb_build_object('vinculo', 'ligado', 'g_verificado', v_g, 'avisos', to_jsonb(v_avisos));
  end if;
  return v_resp || jsonb_build_object('g_verificado', v_g, 'avisos', to_jsonb(v_avisos));
end
$$;

create or replace function api.config_fichaje(p_sede uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_sede uuid := p_sede;
  v_pol jsonb;
  w core.trabajador;
begin
  if v_sede is null then
    select * into w from core.trabajador t where t.tenant_id = s.tenant and t.user_id = s.usuario and t.estado <> 'baja' order by t.creado_en limit 1;
    v_sede := w.sede_id;
  end if;
  if v_sede is null or not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = v_sede) then
    raise exception 'Sede no válida' using errcode = '42501';
  end if;
  if s.rol = 'supervisor' and not v_sede = any (s.sedes) then
    raise exception 'Sede fuera del ámbito' using errcode = '42501';
  end if;
  if s.rol = 'operario' and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.user_id = s.usuario and t.sede_id = v_sede) then
    raise exception 'Sede fuera del ámbito' using errcode = '42501';
  end if;
  v_pol := l1.politica_vigente(s.tenant, v_sede, clock_timestamp());
  return jsonb_build_object(
    'sede_id', v_sede,
    'modulo', app.modulo_activo_en(s.tenant, 'metodos_fichaje'),
    'metodos', case when app.modulo_activo_en(s.tenant, 'metodos_fichaje') then v_pol -> 'valores' -> 'metodos_permitidos' else '["sesion_app"]'::jsonb end,
    'g_minimo', v_pol -> 'valores' -> 'g_minimo',
    'biometria', v_pol -> 'valores' -> 'biometria',
    'foto_pct', v_pol -> 'valores' -> 'foto_fichaje_pct',
    'foto_exigir', v_pol -> 'valores' -> 'foto_exigir',
    'firma', v_pol -> 'valores' -> 'firma_fichaje',
    'firma_exigir', v_pol -> 'valores' -> 'firma_exigir',
    'pin_longitud', v_pol -> 'valores' -> 'pin_longitud',
    'qr_rotacion_s', v_pol -> 'valores' -> 'qr_rotacion_s',
    'geocerca', fich.geocerca_vigente(s.tenant, v_sede),
    'precision_max_m', v_pol -> 'valores' -> 'geocerca_precision_max_m',
    'politica_hash', v_pol ->> 'hash');
end
$$;

create or replace function api.fichajes_con_evidencia(p_desde timestamptz, p_hasta timestamptz, p_sede uuid default null, p_limite int default 200)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > interval '62 days' then
    raise exception 'Periodo no válido (máximo 62 días)' using errcode = '22023';
  end if;
  if s.rol = 'operario' then
    null;
  elsif s.rol = 'supervisor' and p_sede is not null and not p_sede = any (s.sedes) then
    raise exception 'Sede fuera del ámbito' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(r.fila order by r.t desc)
      from (
        select e.t_wall as t, jsonb_build_object(
                 'seq', e.seq, 'event_id', e.event_id, 'worker_ref', e.worker_ref, 'nombre', core.nombre_de(w.id),
                 'tipo', e.event_type, 't_wall', e.t_wall, 'metodo_declarado', e.metodo_declarado, 'g_declarado', e.g_level_declarado,
                 'sede_id', w.sede_id, 'metodo', v.metodo, 'g_verificado', v.g_verificado, 'refuerzo', v.refuerzo,
                 'geocerca', v.geocerca, 'geocerca_modo', v.geocerca_modo, 'distancia_m', v.distancia_m, 'avisos', coalesce(v.avisos, '{}'),
                 'foto_requerida', coalesce(v.foto_requerida, false),
                 'firma_requerida', coalesce(v.firma_requerida, false),
                 'firma', case when fi.event_id is null then null else jsonb_build_object('ruta', fi.ruta, 'sha256', fi.sha256, 'bytes', fi.bytes) end,
                 'foto', case when f.event_id is null or fb.event_id is not null then null
                              else jsonb_build_object('ruta', f.ruta, 'sha256', f.sha256, 'bytes', f.bytes, 'motivo', f.motivo) end) as fila
          from ledger.evento e
          join core.trabajador w on w.tenant_id = e.tenant_id and w.worker_ref = e.worker_ref
          left join fich.verificacion v on v.tenant_id = e.tenant_id and v.event_id = e.event_id
          left join fich.foto f on f.tenant_id = e.tenant_id and f.event_id = e.event_id
          left join fich.firma fi on fi.tenant_id = e.tenant_id and fi.event_id = e.event_id
          left join fich.foto_borrada fb on fb.tenant_id = e.tenant_id and fb.event_id = e.event_id
         where e.tenant_id = s.tenant and e.event_type in ('entrada', 'salida') and e.t_wall >= p_desde and e.t_wall < p_hasta
           and (p_sede is null or w.sede_id = p_sede)
           and (s.rol in ('admin_tenant', 'dispatcher')
                or (s.rol = 'supervisor' and w.sede_id = any (s.sedes))
                or (s.rol = 'operario' and w.user_id = s.usuario))
         order by e.t_wall desc
         limit least(greatest(coalesce(p_limite, 200), 1), 1000)) r), '[]'::jsonb);
end
$$;

create or replace function fich.ruta_foto_ok(p_nombre text, p_escribe boolean) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_partes text[] := string_to_array(p_nombre, '/');
  v_rol core.rol := app.current_rol();
begin
  if array_length(v_partes, 1) <> 3 or v_rol is null or v_rol = 'superadmin'
     or v_partes[1] <> app.current_tenant_id()::text or v_partes[3] !~ '^[0-9a-f-]{36}(\.firma\.png|\.jpg)$' or v_partes[2] !~ '^[0-9a-f-]{36}$' then
    return false;
  end if;
  if p_escribe then
    return v_rol in ('operario', 'supervisor', 'admin_tenant')
       and (v_rol = 'admin_tenant' or v_partes[2]::uuid = any (app.current_sedes())
            or exists (select 1 from core.trabajador w where w.tenant_id = app.current_tenant_id() and w.user_id = auth.uid()
                          and w.sede_id = v_partes[2]::uuid));
  end if;
  return v_rol = 'admin_tenant' or (v_rol = 'supervisor' and v_partes[2]::uuid = any (app.current_sedes()))
      or exists (select 1 from (select tenant_id, worker_ref, ruta from fich.foto union all select tenant_id, worker_ref, ruta from fich.firma) f
                  join core.trabajador w on w.tenant_id = f.tenant_id and w.worker_ref = f.worker_ref
                  where f.tenant_id = app.current_tenant_id() and f.ruta = p_nombre and w.user_id = auth.uid());
end
$$;

-- ---------------------------------------------------------------------------------------------
-- Permisos de lo nuevo
-- ---------------------------------------------------------------------------------------------
revoke all on function fich.purgar_fotos_vencidas(), fich.programar_purga() from public, anon, authenticated, service_role;
revoke all on function api.foto_registrar_subida(uuid, text, text, int), api.foto_purga_pendientes(), api.foto_purga_confirmar(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function api.foto_registrar_subida(uuid, text, text, int), api.foto_purga_pendientes(), api.foto_purga_confirmar(uuid, uuid)
  to service_role;
