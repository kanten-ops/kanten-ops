-- Activos y visitas, segunda entrega. Cierra los huecos de 20261224000100 (decisiones D-ACT-12 a D-ACT-17):
--   1. Limitación de frecuencia de la superficie pública (informe y portal por enlace).
--   2. Fotos y firmas en Storage con política por empresa; la fila guarda la huella y la ruta, no los bytes.
--   3. Importación de las hojas «Movimientos y Préstamos» y «Seguimiento Mensual» del Excel del cliente.
--   4. Reservas de activos por ventana de tiempo, con la comprobación de solapes y su rastro en la cadena.
--   5. La llegada a la visita con la geocerca calculada en el servidor y la llave del teléfono como prueba.
-- No se edita la migración anterior: todo lo que cambia se redefine aquí.

-- ---------------------------------------------------------------------------------------------
-- 1. Limitación de frecuencia de la superficie pública
-- ---------------------------------------------------------------------------------------------

-- Sin tenant_id a propósito: un intento anónimo con un enlace inventado no pertenece a ninguna empresa. La tabla
-- no se expone (RLS sin políticas) y solo la tocan las funciones de más abajo.
create table act.intento_publico (
  id bigint generated always as identity primary key,
  cliente text not null check (length(cliente) between 1 and 80),
  superficie text not null check (superficie in ('informe', 'archivo', 'portal', 'archivo_portal')),
  fallido boolean not null,
  en timestamptz not null default clock_timestamp()
);
create index on act.intento_publico (cliente, en);
alter table act.intento_publico enable row level security;

-- Quién llama. Cloudflare y el borde de Supabase dejan la dirección real en cf-connecting-ip o en x-real-ip; si no, la
-- más a la derecha de x-forwarded-for (la que vio el primer proxy de confianza, no la que escribió el cliente).
create function act.ip_cliente() returns text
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

-- Antes de mirar un enlace: si esta dirección ya falló 20 veces en 10 minutos o hizo 600 llamadas, 429 (PT429 en
-- PostgREST). Los aciertos no se cuentan como fallo, pero sí el volumen total.
create function act.limitar_publico() returns text
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ip text := act.ip_cliente();
  v_fallos int;
  v_total int;
begin
  select count(*) filter (where fallido), count(*) into v_fallos, v_total
    from act.intento_publico where cliente = v_ip and en > clock_timestamp() - interval '10 minutes';
  if v_fallos >= 20 or v_total >= 600 then
    raise exception 'Demasiados intentos. Espera unos minutos.' using errcode = 'PT429', hint = 'limite_de_frecuencia';
  end if;
  if random() < 0.02 then
    delete from act.intento_publico where en < clock_timestamp() - interval '1 day';
  end if;
  return v_ip;
end $$;

create function act.anotar_intento(p_ip text, p_superficie text, p_fallido boolean) returns void
language sql volatile security definer set search_path = pg_catalog, pg_temp
as $$ insert into act.intento_publico (cliente, superficie, fallido) values (p_ip, p_superficie, p_fallido) $$;

-- ---------------------------------------------------------------------------------------------
-- 2. Storage: cubo act-archivos con política por empresa
-- ---------------------------------------------------------------------------------------------

alter table act.archivo
  add column almacen text not null default 'fila' check (almacen in ('fila', 'storage')),
  add column ruta text,
  alter column datos drop not null,
  add constraint archivo_almacen_coherente check ((almacen = 'fila' and datos is not null and ruta is null)
                                                or (almacen = 'storage' and datos is null and ruta is not null));
alter table act.firma
  add column almacen text not null default 'fila' check (almacen in ('fila', 'storage')),
  add column ruta text,
  add column bytes int,
  alter column png drop not null,
  add constraint firma_almacen_coherente check ((almacen = 'fila' and png is not null and ruta is null)
                                              or (almacen = 'storage' and png is null and ruta is not null and bytes between 67 and 120000));

-- Extensión que corresponde al tipo de imagen.
create function act.extension_de(p_mime text) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select case p_mime when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' end $$;

-- ¿Puede esta persona ver este archivo o firma? Mismo criterio que api.act_archivo: dentro de la empresa, y un
-- operario solo lo suyo o las fotos de sus visitas.
create function act.puede_ver_archivo(p_tenant uuid, p_id uuid, p_actor uuid, p_rol core.rol) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_creado uuid;
begin
  if p_rol is null or p_rol = 'superadmin' then return false; end if;
  select x.creado_por into v_creado from (
    select creado_por, id, tenant_id from act.archivo union all select creado_por, id, tenant_id from act.firma) x
   where x.tenant_id = p_tenant and x.id = p_id limit 1;
  if not found then return false; end if;
  if p_rol = 'operario' and v_creado is distinct from p_actor
     and not exists (select 1 from act.visita_foto f join act.visita v on v.tenant_id = f.tenant_id and v.id = f.visita_id
                      where f.tenant_id = p_tenant and f.archivo_id = p_id and v.worker_ref = any (act.mis_worker_refs())) then
    return false;
  end if;
  return true;
end $$;

-- Política del cubo: ruta <empresa>/<id>.<ext>. Sube quien trabaja en la empresa con alguno de los dos módulos; lee
-- quien puede ver ese archivo.
create function act.ruta_ok(p_nombre text, p_escribe boolean) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_partes text[] := string_to_array(p_nombre, '/');
  v_rol core.rol := app.current_rol();
  v_tenant uuid := app.current_tenant_id();
begin
  if array_length(v_partes, 1) <> 2 or v_rol is null or v_rol = 'superadmin' or v_tenant is null
     or v_partes[1] <> v_tenant::text or v_partes[2] !~ '^[0-9a-f-]{36}\.(jpg|png|webp)$' then
    return false;
  end if;
  if p_escribe then
    return v_rol in ('operario', 'supervisor', 'dispatcher', 'admin_tenant')
       and (app.modulo_activo('activos') or app.modulo_activo('visitas'));
  end if;
  return act.puede_ver_archivo(v_tenant, substr(v_partes[2], 1, 36)::uuid, ledger.seudonimo_autor(v_tenant, auth.uid()), v_rol);
end $$;

create function act.instalar_politicas_storage() returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  insert into storage.buckets (id, name, public) values ('act-archivos', 'act-archivos', false) on conflict (id) do nothing;
  execute 'drop policy if exists act_archivos_subir on storage.objects';
  execute 'drop policy if exists act_archivos_leer on storage.objects';
  execute $p$create policy act_archivos_subir on storage.objects for insert to authenticated
    with check (bucket_id = 'act-archivos' and act.ruta_ok(name, true))$p$;
  execute $p$create policy act_archivos_leer on storage.objects for select to authenticated
    using (bucket_id = 'act-archivos' and act.ruta_ok(name, false))$p$;
end $$;
revoke all on function act.ruta_ok(text, boolean), act.instalar_politicas_storage() from public, anon, authenticated, service_role;
grant execute on function act.ruta_ok(text, boolean) to authenticated;

do $$
begin
  if to_regclass('storage.objects') is not null and to_regclass('storage.buckets') is not null then
    perform act.instalar_politicas_storage();
  end if;
end $$;

-- Comprueba un objeto ya subido: la ruta es la de la empresa y la del identificador, existe en el cubo y, si Storage
-- informa del tamaño, coincide. Devuelve los datos para la fila. La huella la declara quien sube (SHA-256 en
-- hexadecimal): al leer, el cliente y la función pública la recalculan sobre los bytes y avisan si no coincide.
create function act.objeto_validar(p_tenant uuid, p_j jsonb, p_max int, p_mimes text[]) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id uuid;
  v_mime text := p_j ->> 'mime';
  v_bytes int;
  v_ruta text := p_j ->> 'ruta';
  v_sha text := lower(coalesce(p_j ->> 'sha256', ''));
  v_obj jsonb;
begin
  begin
    v_id := (p_j ->> 'id')::uuid;
    v_bytes := (p_j ->> 'bytes')::int;
  exception when others then
    raise exception 'Archivo no válido' using errcode = '22023';
  end;
  if v_id is null or v_mime is null or v_mime <> all (p_mimes) or v_bytes is null or v_bytes < 1 or v_bytes > p_max or v_sha !~ '^[0-9a-f]{64}$' then
    raise exception 'Archivo no válido' using errcode = '22023';
  end if;
  if v_ruta is distinct from p_tenant::text || '/' || v_id::text || '.' || act.extension_de(v_mime) then
    raise exception 'La ruta del archivo no es la de la empresa' using errcode = '42501';
  end if;
  if to_regclass('storage.objects') is null then
    raise exception 'El almacenamiento de archivos no está disponible' using errcode = '22023';
  end if;
  execute 'select jsonb_build_object(''existe'', true, ''size'', o.metadata -> ''size'') from storage.objects o where o.bucket_id = $1 and o.name = $2'
    into v_obj using 'act-archivos', v_ruta;
  if v_obj is null then
    raise exception 'El archivo no está subido al almacenamiento' using errcode = '22023', detail = 'objeto_ausente';
  end if;
  if v_obj ->> 'size' is not null and (v_obj ->> 'size')::int <> v_bytes then
    raise exception 'El tamaño del archivo subido no coincide' using errcode = '22023';
  end if;
  return jsonb_build_object('id', v_id, 'ruta', v_ruta, 'mime', v_mime, 'bytes', v_bytes, 'huella', v_sha);
end $$;

-- Firma manuscrita (PNG): en la fila (b64) o en Storage ({id, ruta, sha256, bytes, mime}).
create or replace function act.firma_guardar(p_tenant uuid, p_actor uuid, p_rol text, p_j jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_png bytea;
  v_id uuid;
  o jsonb;
begin
  if p_j is null or jsonb_typeof(p_j) <> 'object' then return null; end if;
  if p_j ? 'ruta' then
    o := act.objeto_validar(p_tenant, p_j || jsonb_build_object('mime', 'image/png'), 120000, array['image/png']);
    v_id := (o ->> 'id')::uuid;
    insert into act.firma (id, tenant_id, rol, nombre_firmante, huella, png, almacen, ruta, bytes, creado_por)
    values (v_id, p_tenant, p_rol, nullif(left(btrim(coalesce(p_j ->> 'nombre', '')), 120), ''), decode(o ->> 'huella', 'hex'), null,
            'storage', o ->> 'ruta', (o ->> 'bytes')::int, p_actor)
    on conflict (id) do nothing;
  else
    v_png := act.b64_a_bytes(p_j ->> 'png');
    if octet_length(v_png) < 67 or octet_length(v_png) > 120000 or substr(v_png, 1, 8) <> '\x89504e470d0a1a0a'::bytea then
      raise exception 'La firma debe ser una imagen PNG de hasta 120 kB' using errcode = '22023';
    end if;
    v_id := coalesce(nullif(p_j ->> 'id', '')::uuid, gen_random_uuid());
    insert into act.firma (id, tenant_id, rol, nombre_firmante, huella, png, bytes, creado_por)
    values (v_id, p_tenant, p_rol, nullif(left(btrim(coalesce(p_j ->> 'nombre', '')), 120), ''), sha256(v_png), v_png, octet_length(v_png), p_actor)
    on conflict (id) do nothing;
  end if;
  if not exists (select 1 from act.firma f where f.id = v_id and f.tenant_id = p_tenant) then
    raise exception 'Identificador de firma en uso' using errcode = '42501';
  end if;
  return v_id;
end $$;

create or replace function act.archivo_guardar(p_tenant uuid, p_actor uuid, p_ambito text, p_j jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_b bytea;
  v_mime text;
  v_id uuid;
  o jsonb;
begin
  if p_j is null or jsonb_typeof(p_j) <> 'object' then return null; end if;
  if p_j ? 'ruta' then
    o := act.objeto_validar(p_tenant, p_j, 700000, array['image/jpeg', 'image/png', 'image/webp']);
    v_id := (o ->> 'id')::uuid;
    insert into act.archivo (id, tenant_id, ambito, mime, bytes, huella, datos, almacen, ruta, creado_por)
    values (v_id, p_tenant, p_ambito, o ->> 'mime', (o ->> 'bytes')::int, decode(o ->> 'huella', 'hex'), null, 'storage', o ->> 'ruta', p_actor)
    on conflict (id) do nothing;
  else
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
  end if;
  if not exists (select 1 from act.archivo f where f.id = v_id and f.tenant_id = p_tenant) then
    raise exception 'Identificador de archivo en uso' using errcode = '42501';
  end if;
  return v_id;
end $$;

-- Foto o firma como texto data: (solo filas con bytes en la base de datos; las de Storage devuelven null y se leen
-- con act_archivo_meta).
create or replace function api.act_archivo(p_id uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r record;
begin
  if not act.puede_ver_archivo(s.tenant, p_id, s.actor, s.rol) then return null; end if;
  select * into r from (
    select id, mime, datos from act.archivo where tenant_id = s.tenant and id = p_id
    union all select id, 'image/png', png from act.firma where tenant_id = s.tenant and id = p_id) x limit 1;
  if not found or r.datos is null then return null; end if;
  return 'data:' || r.mime || ';base64,' || encode(r.datos, 'base64');
end $$;

-- Datos de un archivo o firma para leerlo: dónde está, su tipo, su huella y su tamaño. En la fila trae el data:.
create function api.act_archivo_meta(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r record;
begin
  if not act.puede_ver_archivo(s.tenant, p_id, s.actor, s.rol) then return null; end if;
  select * into r from (
    select id, mime, datos, almacen, ruta, huella, bytes from act.archivo where tenant_id = s.tenant and id = p_id
    union all select id, 'image/png', png, almacen, ruta, huella, coalesce(bytes, octet_length(png)) from act.firma where tenant_id = s.tenant and id = p_id) x limit 1;
  if not found then return null; end if;
  return jsonb_build_object('id', r.id, 'almacen', r.almacen, 'mime', r.mime, 'ruta', r.ruta, 'huella', encode(r.huella, 'hex'), 'bytes', r.bytes,
    'datos', case when r.datos is null then null else 'data:' || r.mime || ';base64,' || encode(r.datos, 'base64') end);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Superficie pública con limitación de frecuencia (ahora escribe intentos: ya no es estable)
-- ---------------------------------------------------------------------------------------------

create or replace function pub_visitas.informe(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ip text := act.limitar_publico();
  e act.enlace_informe;
  i act.informe;
begin
  if p_token is null or length(p_token) < 24 or length(p_token) > 64 then
    perform act.anotar_intento(v_ip, 'informe', true);
    return null;
  end if;
  select * into e from act.enlace_informe x where x.token = p_token and x.revocado_en is null;
  if not found then
    perform act.anotar_intento(v_ip, 'informe', true);
    return null;
  end if;
  perform act.anotar_intento(v_ip, 'informe', false);
  select * into i from act.informe x where x.id = e.informe_id;
  return i.contenido || jsonb_build_object('verificacion', act.verificar_informe_interno(i.id), 'generado_en', i.generado_en);
end $$;

-- Datos de un archivo del informe (o del logo del portal) por enlace. Para las filas con bytes en la base de datos
-- trae el data:; para las de Storage, la ruta, que solo sirve a la función de borde (el cubo es privado).
create function act.archivo_publico(p_tenant uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r record;
begin
  select * into r from (
    select mime, datos, almacen, ruta, huella, bytes from act.archivo where tenant_id = p_tenant and id = p_id
    union all select 'image/png', png, almacen, ruta, huella, coalesce(bytes, octet_length(png)) from act.firma where tenant_id = p_tenant and id = p_id) q limit 1;
  if not found then return null; end if;
  return jsonb_build_object('almacen', r.almacen, 'mime', r.mime, 'ruta', r.ruta, 'huella', encode(r.huella, 'hex'), 'bytes', r.bytes,
    'datos', case when r.datos is null then null else 'data:' || r.mime || ';base64,' || encode(r.datos, 'base64') end);
end $$;

create function pub_visitas.archivo_info(p_token text, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ip text := act.limitar_publico();
  e act.enlace_informe;
  i act.informe;
begin
  if p_token is null or length(p_token) < 24 or length(p_token) > 64 or p_id is null then
    perform act.anotar_intento(v_ip, 'archivo', true);
    return null;
  end if;
  select * into e from act.enlace_informe x where x.token = p_token and x.revocado_en is null;
  if not found then
    perform act.anotar_intento(v_ip, 'archivo', true);
    return null;
  end if;
  select * into i from act.informe x where x.id = e.informe_id;
  if not exists (select 1 from (select jsonb_path_query(i.contenido, 'strict $.fotos[*].archivo') #>> '{}' as x
                         union all select jsonb_path_query(i.contenido, 'strict $.incidencias[*].foto') #>> '{}'
                         union all select i.contenido #>> '{firma_cliente,archivo}'
                         union all select i.contenido #>> '{empresa,logo}') q where q.x = p_id::text) then
    perform act.anotar_intento(v_ip, 'archivo', true);
    return null;
  end if;
  perform act.anotar_intento(v_ip, 'archivo', false);
  return act.archivo_publico(i.tenant_id, p_id);
end $$;

create or replace function pub_visitas.archivo(p_token text, p_id uuid) returns text
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
begin
  return pub_visitas.archivo_info(p_token, p_id) ->> 'datos';
end $$;

create or replace function pub_visitas.portal(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ip text := act.limitar_publico();
  c act.cliente_final;
  a act.ajuste;
  t core.tenant;
begin
  if p_token is null or length(p_token) < 24 or length(p_token) > 64 then
    perform act.anotar_intento(v_ip, 'portal', true);
    return null;
  end if;
  select * into c from act.cliente_final x where x.portal_token = p_token and x.activo;
  if not found then
    perform act.anotar_intento(v_ip, 'portal', true);
    return null;
  end if;
  perform act.anotar_intento(v_ip, 'portal', false);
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

create function pub_visitas.archivo_portal_info(p_token text, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_ip text := act.limitar_publico();
  c act.cliente_final;
begin
  if p_token is null or length(p_token) < 24 or length(p_token) > 64 or p_id is null then
    perform act.anotar_intento(v_ip, 'archivo_portal', true);
    return null;
  end if;
  select * into c from act.cliente_final x where x.portal_token = p_token and x.activo;
  if not found or (act.ajuste_de(c.tenant_id)).marca_logo_id is distinct from p_id then
    perform act.anotar_intento(v_ip, 'archivo_portal', true);
    return null;
  end if;
  perform act.anotar_intento(v_ip, 'archivo_portal', false);
  return act.archivo_publico(c.tenant_id, p_id);
end $$;

create or replace function pub_visitas.archivo_portal(p_token text, p_id uuid) returns text
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp
as $$
begin
  return pub_visitas.archivo_portal_info(p_token, p_id) ->> 'datos';
end $$;

-- ---------------------------------------------------------------------------------------------
-- 3. Importación de movimientos, préstamos y seguimiento mensual
-- ---------------------------------------------------------------------------------------------

alter table act.movimiento add column origen text not null default 'app' check (origen in ('app', 'importacion'));

-- El movimiento entra como «app» salvo que quien llama diga otra cosa (la importación).
create or replace function act.insertar_movimiento(m act.movimiento, p_actor uuid) returns act.movimiento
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
  m.origen := coalesce(m.origen, 'app');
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

-- Texto sin tildes, en minúsculas y con espacios simples: para casar nombres entre hojas.
create function act.norm(p text) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select regexp_replace(lower(translate(coalesce(p, ''), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')), '\s+', ' ', 'g') $$;

-- Hoja «Movimientos y Préstamos». Cada fila: {fecha 'AAAA-MM-DD', tipo, herramienta, cantidad, quien, autoriza,
-- fecha_devolucion, estado_devolver, observaciones}. Es historia: no cambia existencias ni estados (el inventario de la
-- otra hoja ya es el resultado de esos movimientos), salvo los préstamos que siguen abiertos, que quedan como
-- préstamos reales y cuentan como fuera. Cada fila entra en la cadena del elemento y queda anclada en el libro,
-- marcada como importada y sin firmas. Con p_simular solo comprueba qué casa y qué no.
create function api.act_importar_movimientos(p_sede uuid, p_filas jsonb, p_simular boolean default true) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f jsonb;
  i int := 0;
  r record;
  a act.activo;
  v_n int;
  v_tipo text;
  v_t text;
  v_fecha timestamptz;
  v_cant numeric;
  v_prev date;
  v_quien text;
  v_nota text;
  v_cod text;
  v_nombre text;
  m act.movimiento;
  p act.prestamo;
  v_ok int := 0;
  v_prestamos int := 0;
  v_incidencias int := 0;
  v_omitidas jsonb := '[]';
  v_estado text;
  v_id uuid;
begin
  perform app.exigir_modulo('activos');
  perform act.exigir_gestion_sede(s, p_sede);
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) = 0 or jsonb_array_length(p_filas) > 3000 then
    raise exception 'El archivo debe traer entre 1 y 3000 filas' using errcode = '22023';
  end if;
  -- En orden de fecha, y a igualdad, el de la hoja: así una devolución llega después de su préstamo.
  for r in select e.value as f, e.ordinality as n from jsonb_array_elements(p_filas) with ordinality e
            order by (e.value ->> 'fecha'), e.ordinality loop
    f := r.f; i := r.n;
    v_t := act.norm(f ->> 'tipo');
    v_tipo := case
      when v_t ~ 'prestamo|salida' then 'prestamo'
      when v_t ~ 'devoluc' then 'devolucion'
      when v_t ~ 'averia|incidenc|dano|robo' then 'incidencia'
      when v_t ~ 'baja' then 'baja'
      when v_t ~ 'alta|inventario inicial|compra|entrada' then 'entrada'
      else null end;
    begin
      v_fecha := (f ->> 'fecha')::date::timestamptz + interval '12 hours';
    exception when others then v_fecha := null; end;
    begin
      v_cant := coalesce(nullif(replace(btrim(coalesce(f ->> 'cantidad', '1')), ',', '.'), ''), '1')::numeric;
    exception when others then v_cant := null; end;
    begin
      v_prev := nullif(f ->> 'fecha_devolucion', '')::date;
    exception when others then v_prev := null; end;
    v_quien := nullif(left(btrim(coalesce(f ->> 'quien', '')), 120), '');
    v_nota := nullif(left(btrim(coalesce(f ->> 'observaciones', '')), 900), '');
    if v_tipo is null then
      v_omitidas := v_omitidas || jsonb_build_object('fila', i, 'motivo', 'Tipo de movimiento no reconocido: ' || left(coalesce(f ->> 'tipo', ''), 40));
      continue;
    end if;
    if v_fecha is null then
      v_omitidas := v_omitidas || jsonb_build_object('fila', i, 'motivo', 'Fecha no válida');
      continue;
    end if;
    if v_cant is null or v_cant <= 0 or v_cant > 100000 then
      v_omitidas := v_omitidas || jsonb_build_object('fila', i, 'motivo', 'Cantidad no válida');
      continue;
    end if;
    -- Casar el elemento: por código al principio del texto, o por nombre exacto (sin tildes) dentro de la sede.
    v_cod := substring(btrim(coalesce(f ->> 'herramienta', '')) from '^[A-Z]{2,4}-[0-9]{4,9}');
    v_nombre := act.norm(regexp_replace(btrim(coalesce(f ->> 'herramienta', '')), '^[A-Z]{2,4}-[0-9]{4,9}\s*', ''));
    a := null;
    if v_cod is not null then
      select * into a from act.activo x where x.tenant_id = s.tenant and x.sede_id = p_sede and x.codigo = v_cod;
    end if;
    if a.id is null and v_nombre <> '' then
      select count(*) into v_n from act.activo x where x.tenant_id = s.tenant and x.sede_id = p_sede and act.norm(x.nombre) = v_nombre;
      if v_n > 1 then
        v_omitidas := v_omitidas || jsonb_build_object('fila', i, 'motivo', 'Hay varios elementos con ese nombre: usa el código');
        continue;
      end if;
      select * into a from act.activo x where x.tenant_id = s.tenant and x.sede_id = p_sede and act.norm(x.nombre) = v_nombre;
    end if;
    if a.id is null then
      v_omitidas := v_omitidas || jsonb_build_object('fila', i, 'motivo', 'El elemento no está en el inventario de la sede: ' || left(coalesce(f ->> 'herramienta', ''), 60));
      continue;
    end if;
    if p_simular then
      v_ok := v_ok + 1;
      continue;
    end if;
    select * into a from act.activo x where x.id = a.id for update;
    m := null;
    m.id := gen_random_uuid(); m.tenant_id := s.tenant; m.activo_id := a.id; m.fecha := v_fecha; m.cantidad := v_cant;
    m.nombre_externo := v_quien; m.autoriza := nullif(left(btrim(coalesce(f ->> 'autoriza', '')), 120), '');
    m.nota := coalesce(v_nota, 'Importado de la hoja de movimientos'); m.origen := 'importacion';
    if v_tipo = 'entrada' then
      m.tipo := 'entrada';
    elsif v_tipo = 'baja' then
      m.tipo := 'baja';
    elsif v_tipo = 'incidencia' then
      m.tipo := 'incidencia'; m.incidencia_id := gen_random_uuid(); m.estado_antes := a.estado; m.estado_despues := a.estado;
      insert into act.incidencia (id, tenant_id, activo_id, sede_id, tipo, urgente, descripcion, detectada_en, reportada_por)
      values (m.incidencia_id, s.tenant, a.id, a.sede_id, 'averia', false, coalesce(v_nota, 'Incidencia importada de la hoja de movimientos'), v_fecha, null);
      v_incidencias := v_incidencias + 1;
    elsif v_tipo = 'prestamo' then
      v_id := gen_random_uuid();
      m.tipo := 'salida'; m.prestamo_id := v_id; m.prevista := v_prev; m.destino := null;
      insert into act.prestamo (id, tenant_id, activo_id, sede_id, cantidad, nombre_externo, autoriza, salida_en, prevista, estado_salida)
      values (v_id, s.tenant, a.id, a.sede_id, v_cant, coalesce(v_quien, 'Sin indicar'), m.autoriza, v_fecha, v_prev, a.estado);
      v_prestamos := v_prestamos + 1;
    else
      -- Devolución: cierra el préstamo abierto más antiguo de ese elemento y de esa persona (o de cualquiera, si no se dice).
      select * into p from act.prestamo x where x.tenant_id = s.tenant and x.activo_id = a.id and x.estado = 'abierto'
         and (v_quien is null or act.norm(x.nombre_externo) = act.norm(v_quien)) order by x.salida_en limit 1;
      if p.id is null then
        v_omitidas := v_omitidas || jsonb_build_object('fila', i, 'motivo', 'Devolución sin préstamo abierto de ese elemento');
        continue;
      end if;
      v_estado := case act.norm(f ->> 'estado_devolver') when 'bueno' then 'bueno' when 'regular' then 'regular' when 'malo' then 'averia'
                    when 'averia' then 'averia' when 'danado' then 'danado' else 'bueno' end;
      update act.prestamo set estado = 'devuelto', devuelto_en = v_fecha, estado_devolucion = v_estado where id = p.id;
      m.tipo := 'devolucion'; m.prestamo_id := p.id; m.cantidad := p.cantidad; m.estado_antes := a.estado; m.estado_despues := a.estado;
    end if;
    perform act.insertar_movimiento(m, s.actor);
    v_ok := v_ok + 1;
  end loop;
  return jsonb_build_object('importadas', v_ok, 'prestamos', v_prestamos, 'incidencias', v_incidencias, 'omitidas', v_omitidas, 'simulado', p_simular);
end $$;

-- Hoja «Seguimiento Mensual»: {herramienta, requiere_accion, accion, atendido, observaciones} para el mes indicado.
create function api.act_importar_seguimiento(p_sede uuid, p_mes date, p_filas jsonb, p_simular boolean default true) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f jsonb;
  i int := 0;
  a act.activo;
  v_n int;
  v_cod text;
  v_nombre text;
  v_ok int := 0;
  v_omitidas jsonb := '[]';
  v_req boolean;
begin
  perform app.exigir_modulo('activos');
  perform act.exigir_gestion_sede(s, p_sede);
  if p_mes is null then raise exception 'Falta el mes' using errcode = '22023'; end if;
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) = 0 or jsonb_array_length(p_filas) > 3000 then
    raise exception 'El archivo debe traer entre 1 y 3000 filas' using errcode = '22023';
  end if;
  for f in select * from jsonb_array_elements(p_filas) loop
    i := i + 1;
    v_cod := substring(btrim(coalesce(f ->> 'herramienta', '')) from '^[A-Z]{2,4}-[0-9]{4,9}');
    v_nombre := act.norm(regexp_replace(btrim(coalesce(f ->> 'herramienta', '')), '^[A-Z]{2,4}-[0-9]{4,9}\s*', ''));
    a := null;
    if v_cod is not null then
      select * into a from act.activo x where x.tenant_id = s.tenant and x.sede_id = p_sede and x.codigo = v_cod;
    end if;
    if a.id is null and v_nombre <> '' then
      select count(*) into v_n from act.activo x where x.tenant_id = s.tenant and x.sede_id = p_sede and act.norm(x.nombre) = v_nombre;
      if v_n > 1 then
        v_omitidas := v_omitidas || jsonb_build_object('fila', i, 'motivo', 'Hay varios elementos con ese nombre: usa el código');
        continue;
      end if;
      select * into a from act.activo x where x.tenant_id = s.tenant and x.sede_id = p_sede and act.norm(x.nombre) = v_nombre;
    end if;
    if a.id is null then
      v_omitidas := v_omitidas || jsonb_build_object('fila', i, 'motivo', 'El elemento no está en el inventario de la sede: ' || left(coalesce(f ->> 'herramienta', ''), 60));
      continue;
    end if;
    v_req := act.norm(f ->> 'requiere_accion') in ('si', 'sí', 's', 'true', '1', 'x');
    if not p_simular then
      insert into act.seguimiento_nota (tenant_id, activo_id, mes, requiere_accion, accion, atendido, observaciones, actualizado_por)
      values (s.tenant, a.id, date_trunc('month', p_mes)::date, v_req, nullif(left(btrim(coalesce(f ->> 'accion', '')), 500), ''),
              act.norm(f ->> 'atendido') in ('si', 'sí', 's', 'true', '1', 'x'), nullif(left(btrim(coalesce(f ->> 'observaciones', '')), 500), ''), s.actor)
      on conflict (tenant_id, activo_id, mes) do update set requiere_accion = excluded.requiere_accion, accion = excluded.accion,
         atendido = excluded.atendido, observaciones = excluded.observaciones, actualizado_por = excluded.actualizado_por, actualizado_en = now();
    end if;
    v_ok := v_ok + 1;
  end loop;
  return jsonb_build_object('importadas', v_ok, 'omitidas', v_omitidas, 'simulado', p_simular);
end $$;

-- ---------------------------------------------------------------------------------------------
-- 4. Reservas de activos
-- ---------------------------------------------------------------------------------------------

alter table act.movimiento drop constraint movimiento_tipo_check;
alter table act.movimiento add constraint movimiento_tipo_check check (tipo in ('alta', 'entrada', 'salida', 'devolucion', 'traslado',
  'estado', 'incidencia', 'acuse', 'resolucion', 'ajuste', 'baja', 'importacion', 'reserva', 'cancelacion_reserva'));

create table act.reserva (
  id uuid primary key,
  tenant_id uuid not null,
  activo_id uuid not null,
  sede_id uuid not null,
  cantidad numeric(12, 2) not null check (cantidad > 0),
  desde timestamptz not null,
  hasta timestamptz not null,
  worker_ref uuid,
  nombre_externo text check (nombre_externo is null or length(nombre_externo) <= 120),
  destino text check (destino is null or length(destino) <= 160),
  nota text check (nota is null or length(nota) <= 500),
  estado text not null default 'reservada' check (estado in ('reservada', 'en_curso', 'completada', 'cancelada')),
  prestamo_id uuid,
  creada_por uuid,
  creada_en timestamptz not null default clock_timestamp(),
  cancelada_en timestamptz,
  motivo_cancelacion text check (motivo_cancelacion is null or length(motivo_cancelacion) <= 300),
  check (hasta > desde and hasta - desde <= interval '90 days'),
  check (worker_ref is not null or nombre_externo is not null),
  foreign key (tenant_id, activo_id) references act.activo (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on act.reserva (tenant_id, activo_id, desde);
create index on act.reserva (tenant_id, estado, desde);
alter table act.reserva enable row level security;
alter table act.prestamo add column reserva_id uuid;

grant select on act.reserva to authenticated;
create policy leer on act.reserva for select to authenticated
  using (act.ve_sede(tenant_id, sede_id) and (act.es_gestor() or worker_ref = any (act.mis_worker_refs())));

-- Unidades en uso en un instante: reservas que lo cubren y préstamos abiertos que aún no deberían estar devueltos.
create function act.uso_en(p_tenant uuid, p_activo uuid, p_t timestamptz, p_excluye uuid) returns numeric
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce((select sum(r.cantidad) from act.reserva r where r.tenant_id = p_tenant and r.activo_id = p_activo and r.estado = 'reservada'
                      and r.id is distinct from p_excluye and r.desde <= p_t and r.hasta > p_t), 0)
       + coalesce((select sum(p.cantidad) from act.prestamo p where p.tenant_id = p_tenant and p.activo_id = p_activo and p.estado = 'abierto'
                      and (p_excluye is null or p.reserva_id is distinct from p_excluye) and (p.prevista is null or (p.prevista + 1)::timestamptz > p_t)), 0)
$$;

-- Máximo de unidades en uso dentro de [desde, hasta): se mira en el principio de la ventana y en el inicio de cada reserva que cae dentro.
create function act.uso_maximo(p_tenant uuid, p_activo uuid, p_desde timestamptz, p_hasta timestamptz, p_excluye uuid) returns numeric
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(max(act.uso_en(p_tenant, p_activo, t.t, p_excluye)), 0)
    from (select p_desde as t
          union select r.desde from act.reserva r where r.tenant_id = p_tenant and r.activo_id = p_activo and r.estado = 'reservada'
                  and r.id is distinct from p_excluye and r.desde > p_desde and r.desde < p_hasta) t
$$;

-- Un préstamo nuevo no puede comerse unidades reservadas por otros para el periodo en que lo tendrá fuera.
create function act.prestamo_respeta_reservas() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a act.activo;
  v_hasta timestamptz;
  v_uso numeric;
  v_libre numeric;
begin
  if new.estado <> 'abierto' or new.reserva_id is not null or coalesce(current_setting('act.sin_reservas', true), '') = 'si' then return new; end if;
  select * into a from act.activo x where x.tenant_id = new.tenant_id and x.id = new.activo_id;
  v_hasta := coalesce((new.prevista + 1)::timestamptz, now() + interval '90 days');
  select coalesce(max(coalesce((select sum(r.cantidad) from act.reserva r where r.tenant_id = new.tenant_id and r.activo_id = new.activo_id
                                   and r.estado = 'reservada' and r.desde <= t.t and r.hasta > t.t), 0)), 0)
    into v_uso
    from (select now() as t union select r.desde from act.reserva r where r.tenant_id = new.tenant_id and r.activo_id = new.activo_id
                                       and r.estado = 'reservada' and r.desde > now() and r.desde < v_hasta) t;
  v_libre := a.cantidad - act.fuera(new.tenant_id, new.activo_id) - v_uso;
  if new.cantidad > v_libre then
    raise exception 'Esas unidades están reservadas para otras personas en ese periodo (quedan libres %).', trim_scale(greatest(v_libre, 0))
      using errcode = '22023', detail = 'conflicto_reserva';
  end if;
  return new;
end $$;
create trigger prestamo_respeta_reservas before insert on act.prestamo for each row execute function act.prestamo_respeta_reservas();

-- Al devolver el préstamo de una reserva, la reserva se completa.
create function act.cerrar_reserva_al_devolver() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if new.reserva_id is not null and old.estado = 'abierto' and new.estado <> 'abierto' then
    update act.reserva set estado = 'completada' where tenant_id = new.tenant_id and id = new.reserva_id and estado = 'en_curso';
  end if;
  return new;
end $$;
create trigger cerrar_reserva_al_devolver after update of estado on act.prestamo for each row execute function act.cerrar_reserva_al_devolver();

create function api.act_reservar(p_id uuid, p_activo uuid, p_cantidad numeric, p_desde timestamptz, p_hasta timestamptz,
    p_worker uuid, p_nombre_externo text, p_destino text, p_nota text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a act.activo;
  m act.movimiento;
  v_worker uuid := p_worker;
  v_libre numeric;
begin
  perform app.exigir_modulo('activos');
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = p_activo for update;
  if not found then raise exception 'El elemento no existe en el cliente' using errcode = '42501'; end if;
  perform act.exigir_operativo(s, a.sede_id);
  if exists (select 1 from act.reserva x where x.id = p_id) then
    if not exists (select 1 from act.reserva x where x.id = p_id and x.tenant_id = s.tenant) then
      raise exception 'Identificador en uso' using errcode = '42501';
    end if;
    return jsonb_build_object('id', p_id, 'repetido', true);
  end if;
  if a.archivado_en is not null or a.estado not in ('bueno', 'regular') then
    raise exception 'El elemento no se puede reservar (%).', a.estado using errcode = '22023', detail = 'no_disponible';
  end if;
  if p_cantidad is null or p_cantidad <= 0 or p_cantidad > a.cantidad then
    raise exception 'Cantidad no válida' using errcode = '22023';
  end if;
  if p_desde is null or p_hasta is null or p_hasta <= p_desde or p_hasta - p_desde > interval '90 days' or p_hasta < now() then
    raise exception 'El periodo de la reserva no es válido' using errcode = '22023';
  end if;
  if s.rol = 'operario' then
    v_worker := act.mi_worker(s);
    if v_worker is null then raise exception 'No tienes ficha de trabajador para reservar' using errcode = '42501'; end if;
  elsif v_worker is not null and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = v_worker and t.sede_id = a.sede_id) then
    raise exception 'La persona no es de la sede' using errcode = '42501';
  end if;
  if v_worker is null and nullif(btrim(coalesce(p_nombre_externo, '')), '') is null then
    raise exception 'Indica quién reserva' using errcode = '22023';
  end if;
  v_libre := a.cantidad - act.uso_maximo(s.tenant, a.id, p_desde, p_hasta, null);
  if p_cantidad > v_libre then
    raise exception 'No hay suficientes unidades libres en ese periodo (quedan %).', trim_scale(greatest(v_libre, 0)) using errcode = '22023', detail = 'conflicto_reserva';
  end if;
  insert into act.reserva (id, tenant_id, activo_id, sede_id, cantidad, desde, hasta, worker_ref, nombre_externo, destino, nota, creada_por)
  values (p_id, s.tenant, a.id, a.sede_id, p_cantidad, p_desde, p_hasta, v_worker, nullif(left(btrim(coalesce(p_nombre_externo, '')), 120), ''),
          nullif(left(btrim(coalesce(p_destino, '')), 160), ''), nullif(left(btrim(coalesce(p_nota, '')), 500), ''), s.actor);
  m.id := gen_random_uuid(); m.tenant_id := s.tenant; m.activo_id := a.id; m.tipo := 'reserva'; m.cantidad := p_cantidad;
  m.worker_ref := v_worker; m.nombre_externo := nullif(left(btrim(coalesce(p_nombre_externo, '')), 120), ''); m.destino := nullif(left(btrim(coalesce(p_destino, '')), 160), '');
  m.prevista := (p_hasta at time zone 'UTC')::date; m.nota := 'Reserva ' || to_char(p_desde at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' a ' || to_char(p_hasta at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC';
  perform act.insertar_movimiento(m, s.actor);
  return jsonb_build_object('id', p_id, 'repetido', false);
end $$;

create function api.act_cancelar_reserva(p_reserva uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r act.reserva;
  a act.activo;
  m act.movimiento;
begin
  perform app.exigir_modulo('activos');
  select * into r from act.reserva x where x.tenant_id = s.tenant and x.id = p_reserva for update;
  if not found then raise exception 'La reserva no existe' using errcode = '42501'; end if;
  select * into a from act.activo x where x.tenant_id = s.tenant and x.id = r.activo_id for update;
  perform act.exigir_operativo(s, a.sede_id);
  if s.rol = 'operario' and r.worker_ref is distinct from act.mi_worker(s) then
    raise exception 'Un operario solo cancela sus reservas' using errcode = '42501';
  end if;
  if r.estado <> 'reservada' then
    return jsonb_build_object('id', r.id, 'repetido', true, 'estado', r.estado);
  end if;
  update act.reserva set estado = 'cancelada', cancelada_en = clock_timestamp(), motivo_cancelacion = nullif(left(btrim(coalesce(p_motivo, '')), 300), '') where id = r.id;
  m.id := gen_random_uuid(); m.tenant_id := s.tenant; m.activo_id := a.id; m.tipo := 'cancelacion_reserva'; m.cantidad := r.cantidad;
  m.worker_ref := r.worker_ref; m.nombre_externo := r.nombre_externo; m.nota := nullif(left(btrim(coalesce(p_motivo, '')), 300), '');
  perform act.insertar_movimiento(m, s.actor);
  return jsonb_build_object('id', r.id, 'repetido', false, 'estado', 'cancelada');
end $$;

-- Entrega lo reservado: es una salida normal (con sus firmas) ligada a la reserva. Se puede entregar desde un día antes
-- del inicio y hasta que termina la ventana.
create function api.act_entregar_reserva(p_reserva uuid, p_prestamo uuid, p_estado_salida text, p_nota text,
    p_firma_entrega jsonb, p_firma_recibe jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r act.reserva;
  v_res jsonb;
begin
  perform app.exigir_modulo('activos');
  select * into r from act.reserva x where x.tenant_id = s.tenant and x.id = p_reserva for update;
  if not found then raise exception 'La reserva no existe' using errcode = '42501'; end if;
  if r.estado = 'en_curso' and r.prestamo_id = p_prestamo then
    return jsonb_build_object('id', p_prestamo, 'repetido', true, 'reserva', r.id);
  end if;
  if r.estado <> 'reservada' then raise exception 'La reserva está %', r.estado using errcode = '22023'; end if;
  if now() < r.desde - interval '1 day' or now() > r.hasta then
    raise exception 'La reserva solo se entrega entre un día antes del inicio y el fin de la ventana' using errcode = '22023', detail = 'fuera_de_ventana';
  end if;
  -- El préstamo sale de las unidades reservadas, así que el control de solapes no cuenta esta reserva.
  perform set_config('act.sin_reservas', 'si', true);
  v_res := api.act_salida(p_prestamo, r.activo_id, r.cantidad, r.worker_ref, r.nombre_externo, r.destino, null, (r.hasta at time zone 'UTC')::date,
                          coalesce(p_estado_salida, 'bueno'), p_nota, p_firma_entrega, p_firma_recibe);
  perform set_config('act.sin_reservas', '', true);
  update act.prestamo set reserva_id = r.id where tenant_id = s.tenant and id = p_prestamo;
  update act.reserva set estado = 'en_curso', prestamo_id = p_prestamo where id = r.id;
  return v_res || jsonb_build_object('reserva', r.id);
end $$;

create view api.act_reservas with (security_invoker = true) as
  select r.id, r.activo_id, a.codigo, a.nombre as activo, r.sede_id, r.cantidad, r.desde, r.hasta, r.worker_ref,
         act.nombre_ref(r.tenant_id, r.worker_ref) as nombre, r.nombre_externo, r.destino, r.nota, r.estado,
         case when r.estado = 'reservada' and r.hasta < now() then 'no_presentada' else r.estado end as estado_efectivo,
         r.prestamo_id, r.creada_en, r.cancelada_en, r.motivo_cancelacion
    from act.reserva r join act.activo a on a.tenant_id = r.tenant_id and a.id = r.activo_id;
grant select on api.act_reservas to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 5. Llegada a la visita: geocerca en el servidor y llave del teléfono como prueba
-- ---------------------------------------------------------------------------------------------

alter table act.ajuste add column llegada_exige_llave boolean not null default false;
create or replace view api.act_ajuste with (security_invoker = true) as
  select exigir_firmas, guardar_posicion, exigir_fotos_visita, mostrar_tecnico, marca_nombre, marca_color, marca_telefono,
         marca_web, marca_logo_id, llegada_exige_llave from act.ajuste;

alter table act.visita
  add column geocerca_origen text check (geocerca_origen is null or geocerca_origen in ('servidor', 'cliente')),
  add column llegada_garantia smallint check (llegada_garantia is null or llegada_garantia between 1 and 5),
  add column llegada_prueba_id uuid;
create unique index visita_llegada_prueba on act.visita (llegada_prueba_id) where llegada_prueba_id is not null;

create function api.act_guardar_ajuste_llegada(p_exigir_llave boolean) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('visitas');
  if s.rol <> 'admin_tenant' then raise exception 'Solo el administrador cambia esto' using errcode = '42501'; end if;
  if not s.mfa then raise exception 'El administrador necesita segundo factor' using errcode = '42501'; end if;
  perform act.ajuste_de(s.tenant);
  update act.ajuste set llegada_exige_llave = coalesce(p_exigir_llave, false), actualizado_en = now() where tenant_id = s.tenant;
  return true;
end $$;

-- Huella del informe: lo mismo que antes y, solo si la llegada trae garantía (visitas nuevas), el origen de la geocerca,
-- la garantía y la prueba. Los informes anteriores conservan su huella.
create or replace function act.hash_informe(p_tenant uuid, p_visita uuid) returns bytea
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v act.visita;
  v_fotos text;
  v_inc text;
  v_firma bytea;
  v_base bytea;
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
  v_base := sha256(convert_to('KANTEN-VISITA-V1', 'UTF8') || '\x00'::bytea
    || ledger.uuid_bytes(v.tenant_id) || ledger.uuid_bytes(v.id) || ledger.uuid_bytes(v.inmueble_id) || ledger.uuid_bytes(v.servicio_id)
    || ledger.campo(v.fecha::text) || ledger.opt_uuid(v.worker_ref) || ledger.campo(act.us(v.llegada_en)) || ledger.campo(act.us(v.llegada_declarada))
    || ledger.campo(v.geocerca) || ledger.campo(act.us(v.salida_en)) || ledger.campo(act.us(v.cerrada_en))
    || ledger.campo(v.tareas::text) || ledger.campo(v.mediciones::text) || ledger.campo(v_fotos) || ledger.campo(v_inc)
    || ledger.campo(v.nota_trabajador) || ledger.campo(v.nota_cliente) || ledger.campo_bytes(v_firma));
  if v.llegada_garantia is null then return v_base; end if;
  return sha256(convert_to('KANTEN-VISITA-V2', 'UTF8') || '\x00'::bytea || v_base
    || ledger.campo(v.geocerca_origen) || ledger.campo(v.llegada_garantia::text) || ledger.opt_uuid(v.llegada_prueba_id));
end $$;

drop function api.act_visita_llegar(uuid, timestamptz, text, int, numeric, numeric);
create function api.act_visita_llegar(p_visita uuid, p_declarada timestamptz, p_geocerca text, p_precision int,
    p_lat numeric default null, p_lon numeric default null, p_prueba uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v act.visita;
  a act.ajuste := act.ajuste_de(s.tenant);
  i act.inmueble;
  k fich.passkey_prueba;
  v_geo text := p_geocerca;
  v_origen text := 'cliente';
  v_ev jsonb;
  v_decl timestamptz;
  v_garantia smallint;
  v_worker uuid;
  v_dentro boolean;
begin
  perform app.exigir_modulo('visitas');
  select * into v from act.visita x where x.tenant_id = s.tenant and x.id = p_visita for update;
  if not found then raise exception 'La visita no existe' using errcode = '42501'; end if;
  perform act.exigir_ejecutor(s, v);
  if v.estado = 'en_curso' or v.llegada_en is not null then
    return jsonb_build_object('id', v.id, 'repetido', true, 'geocerca', v.geocerca, 'garantia', v.llegada_garantia);
  end if;
  if v.estado <> 'programada' then raise exception 'La visita está %', v.estado using errcode = '22023'; end if;
  if p_geocerca is null or p_geocerca not in ('dentro', 'fuera', 'desconocida') then raise exception 'Geocerca no válida' using errcode = '22023'; end if;
  v_decl := case when p_declarada between now() - interval '3 days' and now() + interval '5 minutes' then p_declarada else clock_timestamp() end;
  v_worker := coalesce(v.worker_ref, act.mi_worker(s));
  -- La geocerca la decide el servidor con la posición que envía el teléfono, si el inmueble tiene coordenadas.
  select * into i from act.inmueble x where x.tenant_id = s.tenant and x.id = v.inmueble_id;
  if i.latitud is not null and i.longitud is not null and p_lat is not null and p_lon is not null then
    v_ev := fich.evaluar_geocerca(jsonb_build_object('tipo', 'circulo', 'centro', jsonb_build_array(i.longitud, i.latitud), 'radio_m', coalesce(i.radio_m, 100)),
                                  p_lat::double precision, p_lon::double precision, p_precision, 100);
    v_geo := v_ev ->> 'resultado';
    v_origen := 'servidor';
  end if;
  v_dentro := v_geo = 'dentro';
  -- Prueba de la llave del teléfono: de esta persona, reciente respecto de la llegada declarada y sin usar.
  if p_prueba is not null then
    select * into k from fich.passkey_prueba x where x.tenant_id = s.tenant and x.id = p_prueba for update;
    if not found or k.worker_ref is distinct from v_worker then
      raise exception 'La prueba de la llave no es válida para esta visita' using errcode = '42501', detail = 'prueba_no_valida';
    elsif k.evento_id is not null then
      raise exception 'La prueba de la llave ya se usó' using errcode = '22023', detail = 'prueba_ya_usada';
    elsif abs(extract(epoch from v_decl - k.verificada_en)) > 300 then
      raise exception 'La prueba de la llave es demasiado antigua para esta llegada' using errcode = '22023', detail = 'prueba_fuera_de_tiempo';
    end if;
    v_garantia := fich.grado('passkey', k.verificacion_usuario, false, v_dentro and v_origen = 'servidor');
    update fich.passkey_prueba set evento_id = v.id where id = k.id;
  elsif a.llegada_exige_llave then
    raise exception 'La empresa exige la llave del teléfono para registrar la llegada' using errcode = '22023', detail = 'llave_obligatoria';
  else
    v_garantia := case when v_origen = 'servidor' and v_dentro then 2 else 1 end;
  end if;
  update act.visita set estado = 'en_curso', llegada_en = clock_timestamp(), llegada_declarada = v_decl,
         geocerca = v_geo, precision_m = p_precision, geocerca_origen = v_origen, llegada_garantia = v_garantia, llegada_prueba_id = p_prueba,
         llegada_lat = case when a.guardar_posicion then p_lat end, llegada_lon = case when a.guardar_posicion then p_lon end,
         worker_ref = v_worker
   where id = v.id;
  return jsonb_build_object('id', v.id, 'repetido', false, 'geocerca', v_geo, 'origen', v_origen, 'garantia', v_garantia);
end $$;

-- El contenido que se congela al cerrar lleva cómo se comprobó la llegada.
create or replace function act.construir_contenido(p_tenant uuid, p_visita uuid) returns jsonb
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
    'llegada_garantia', v.llegada_garantia, 'llegada_origen', v.geocerca_origen, 'llegada_con_llave', v.llegada_prueba_id is not null,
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

-- La vista de visitas muestra la garantía de la llegada.
create or replace view api.act_visitas with (security_invoker = true) as
  select v.id, v.programacion_id, v.inmueble_id, i.nombre as inmueble, i.cliente_id, c.nombre as cliente, v.servicio_id, sv.nombre as servicio,
         v.sede_id, v.worker_ref, act.nombre_ref(v.tenant_id, v.worker_ref) as nombre, v.fecha, v.hora, v.estado, v.llegada_en, v.geocerca,
         v.salida_en, v.cerrada_en,
         (select count(*) from act.visita_foto f where f.tenant_id = v.tenant_id and f.visita_id = v.id and not f.descartada) as fotos,
         (select count(*) from act.visita_incidencia x where x.tenant_id = v.tenant_id and x.visita_id = v.id) as incidencias,
         (select count(*) from jsonb_array_elements(v.tareas) e where (e ->> 'hecha')::boolean) as tareas_hechas,
         jsonb_array_length(v.tareas) as tareas_total,
         (select e.token from act.enlace_informe e join act.informe n on n.tenant_id = e.tenant_id and n.id = e.informe_id
           where n.visita_id = v.id and e.revocado_en is null order by e.creado_en desc limit 1) as token,
         v.llegada_garantia, v.geocerca_origen
    from act.visita v join act.inmueble i on i.tenant_id = v.tenant_id and i.id = v.inmueble_id
    join act.cliente_final c on c.tenant_id = i.tenant_id and c.id = i.cliente_id
    join act.servicio sv on sv.tenant_id = v.tenant_id and sv.id = v.servicio_id;

-- ---------------------------------------------------------------------------------------------
-- Permisos de lo nuevo
-- ---------------------------------------------------------------------------------------------

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where p.proname in ('ip_cliente', 'limitar_publico', 'anotar_intento', 'extension_de', 'puede_ver_archivo', 'objeto_validar',
                                'archivo_publico', 'norm', 'uso_en', 'uso_maximo', 'prestamo_respeta_reservas', 'cerrar_reserva_al_devolver',
                                'act_archivo_meta', 'act_importar_movimientos', 'act_importar_seguimiento', 'act_reservar', 'act_cancelar_reserva',
                                'act_entregar_reserva', 'act_guardar_ajuste_llegada', 'act_visita_llegar', 'archivo_info', 'archivo_portal_info')
              and n.nspname in ('act', 'api', 'pub_visitas') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', r.f);
  end loop;
end $$;

grant execute on function api.act_archivo_meta(uuid), api.act_importar_movimientos(uuid, jsonb, boolean),
  api.act_importar_seguimiento(uuid, date, jsonb, boolean),
  api.act_reservar(uuid, uuid, numeric, timestamptz, timestamptz, uuid, text, text, text),
  api.act_cancelar_reserva(uuid, text), api.act_entregar_reserva(uuid, uuid, text, text, jsonb, jsonb),
  api.act_guardar_ajuste_llegada(boolean),
  api.act_visita_llegar(uuid, timestamptz, text, int, numeric, numeric, uuid),
  api.act_archivo(uuid) to authenticated;
grant execute on function pub_visitas.informe(text), pub_visitas.archivo(text, uuid), pub_visitas.archivo_info(text, uuid),
  pub_visitas.portal(text), pub_visitas.archivo_portal(text, uuid), pub_visitas.archivo_portal_info(text, uuid) to anon, authenticated;
