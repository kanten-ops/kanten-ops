-- Activos y visitas, segunda entrega (20261224000200): limitación de frecuencia de la superficie pública, fotos y
-- firmas en Storage con política por empresa, importación de movimientos y seguimiento, reservas y llegada a la visita
-- con geocerca en el servidor y llave del teléfono. Todo sintético, con fixture propio.
begin;
select no_plan();
\ir fixtures/activos.sql
grant usage on schema tests to service_role;
grant select on tests.k to service_role;
grant execute on all functions in schema tests to service_role;

-- Storage imitado (en Supabase ya existe): tablas mínimas y las políticas del cubo.
create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean not null default false);
create table storage.objects (bucket_id text not null, name text not null, owner uuid, metadata jsonb, primary key (bucket_id, name));
alter table storage.objects enable row level security;
select act.instalar_politicas_storage();

create function tests.obj(p_t text, p_id uuid, p_ext text, p_bytes int default 500) returns text language plpgsql security definer as $$
declare v text := tests.id('tenant-' || p_t)::text || '/' || p_id::text || '.' || p_ext;
begin
  insert into storage.objects (bucket_id, name, metadata) values ('act-archivos', v, jsonb_build_object('size', p_bytes)) on conflict do nothing;
  return v;
end $$;
create function tests.sha(p text) returns text language sql immutable as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
-- Objeto de Storage tal y como lo manda el cliente.
create function tests.so(p_t text, p_id uuid, p_ext text, p_mime text, p_sem text, p_bytes int default 500) returns jsonb language sql security definer as $$
  select jsonb_build_object('id', p_id, 'ruta', tests.obj(p_t, p_id, p_ext, p_bytes), 'sha256', tests.sha(p_sem), 'bytes', p_bytes, 'mime', p_mime) $$;

-- ===========================================================================================
-- 1. Storage: cubo y política por empresa
-- ===========================================================================================
select is((select count(*) from storage.buckets where id = 'act-archivos' and not public), 1::bigint, 'el cubo act-archivos es privado');
select is((select count(*) from pg_policies where schemaname = 'storage' and policyname like 'act_archivos_%'), 2::bigint, 'con política de subida y de lectura');
select tests.actuar('operario', 'a');
select ok(act.ruta_ok(tests.id('tenant-a')::text || '/' || tests.id('x1')::text || '.jpg', true), 'el operario sube a la carpeta de su empresa');
select ok(not act.ruta_ok(tests.id('tenant-b')::text || '/' || tests.id('x1')::text || '.jpg', true), 'no sube a la carpeta de otra empresa');
select ok(not act.ruta_ok(tests.id('tenant-a')::text || '/' || tests.id('x1')::text || '.gif', true), 'solo jpg, png o webp');
select ok(not act.ruta_ok(tests.id('tenant-a')::text || '/sub/' || tests.id('x1')::text || '.jpg', true), 'ni subcarpetas');
select ok(not act.ruta_ok('basura', true), 'ni rutas sueltas');
select ok(not act.ruta_ok(tests.id('tenant-a')::text || '/' || tests.id('x1')::text || '.jpg', false), 'leer lo que no tiene fila no se permite');
select tests.anonimo();
select throws_ok($$select act.ruta_ok('x/y.jpg', true)$$, '42501', null, 'anónimo no ejecuta la política del cubo');
reset role;

-- ===========================================================================================
-- 2. Datos de partida
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select lives_ok($$select api.act_guardar_ajuste(true, false, true, true, 'Servicios Ejemplo', '#1B5E91', '600000000', 'https://ejemplo.invalid', null)$$, 'marca');
select lives_ok($$select api.act_guardar_cliente(tests.id('cli-1'), 'Casa Ejemplo', null, null, null, null)$$, 'cliente');
select lives_ok($$select api.act_guardar_inmueble(tests.id('inm-1'), tests.id('cli-1'), tests.id('sede-a1'), 'Casa Ejemplo', 'Calle Prueba 1', 37.3839, -5.958, 150, null)$$, 'inmueble con coordenadas');
select lives_ok($$select api.act_guardar_servicio(tests.id('srv-f'), 'Revisión con fotos', '["Revisar"]'::jsonb, '[]'::jsonb, 1, 1, false)$$, 'servicio con fotos');
select lives_ok($$select api.act_guardar_servicio(tests.id('srv-0'), 'Revisión rápida', '["Pasar"]'::jsonb, '[]'::jsonb, 0, 0, false)$$, 'servicio sin fotos');
select tests.guardar('portal', api.act_enlace_portal(tests.id('cli-1')));

-- ===========================================================================================
-- 3. Fotos y firmas en Storage
-- ===========================================================================================
select lives_ok($$select api.act_visita_puntual(tests.id('v-1'), tests.id('inm-1'), tests.id('srv-f'), tests.wr('tr-a1'), current_date, '09:00')$$, 'visita con fotos');
select tests.actuar('operario', 'a');
select lives_ok($$select api.act_visita_llegar(tests.id('v-1'), now(), 'dentro', 10)$$, 'llegada');
select lives_ok($$select api.act_visita_foto(tests.id('f-a'), tests.id('v-1'), 'antes', tests.so('a', tests.id('arch-a'), 'jpg', 'image/jpeg', 'antes'), now(), 'dentro')$$, 'foto de antes en Storage');
reset role;
select is((select almacen from act.archivo where id = tests.id('arch-a')), 'storage', 'la fila dice que está en Storage');
select is((select datos is null and ruta is not null from act.archivo where id = tests.id('arch-a')), true, 'sin bytes en la fila y con su ruta');
select is((select encode(huella, 'hex') from act.archivo where id = tests.id('arch-a')), tests.sha('antes'), 'con la huella declarada');
select tests.actuar('operario', 'a');
select is(api.act_archivo(tests.id('arch-a')), null, 'act_archivo no devuelve bytes de Storage');
select is((api.act_archivo_meta(tests.id('arch-a')) ->> 'almacen'), 'storage', 'act_archivo_meta dice dónde está');
select is((api.act_archivo_meta(tests.id('arch-a')) ->> 'ruta'), tests.id('tenant-a')::text || '/' || tests.id('arch-a')::text || '.jpg', 'y su ruta');
select is((api.act_archivo_meta(tests.id('arch-a')) ->> 'huella'), tests.sha('antes'), 'y su huella');
select ok(act.ruta_ok(tests.id('tenant-a')::text || '/' || tests.id('arch-a')::text || '.jpg', false), 'quien la subió la puede leer');
select tests.actuar_operario2();
select ok(not act.ruta_ok(tests.id('tenant-a')::text || '/' || tests.id('arch-a')::text || '.jpg', false), 'otro operario no la lee');
select is(api.act_archivo_meta(tests.id('arch-a')), null, 'ni sus datos');
select tests.actuar('admin_tenant', 'a');
select ok(act.ruta_ok(tests.id('tenant-a')::text || '/' || tests.id('arch-a')::text || '.jpg', false), 'el administrador sí');
select tests.actuar('admin_tenant', 'b');
select ok(not act.ruta_ok(tests.id('tenant-a')::text || '/' || tests.id('arch-a')::text || '.jpg', false), 'el administrador de B no');
select tests.actuar('operario', 'a');
select throws_ok($$select api.act_visita_foto(tests.id('f-b'), tests.id('v-1'), 'despues', jsonb_build_object('id', tests.id('arch-z'), 'ruta', tests.id('tenant-a')::text || '/' || tests.id('arch-z')::text || '.jpg',
  'sha256', tests.sha('z'), 'bytes', 500, 'mime', 'image/jpeg'), now(), 'dentro')$$, '22023', 'El archivo no está subido al almacenamiento', 'sin objeto subido se rechaza');
select throws_ok($$select api.act_visita_foto(tests.id('f-b'), tests.id('v-1'), 'despues', jsonb_build_object('id', tests.id('arch-y'), 'ruta', tests.id('tenant-b')::text || '/' || tests.id('arch-y')::text || '.jpg',
  'sha256', tests.sha('z'), 'bytes', 500, 'mime', 'image/jpeg'), now(), 'dentro')$$, '42501', 'La ruta del archivo no es la de la empresa', 'con la ruta de otra empresa se rechaza');
select throws_ok($$select api.act_visita_foto(tests.id('f-b'), tests.id('v-1'), 'despues', jsonb_build_object('id', tests.id('arch-w'), 'ruta', tests.obj('a', tests.id('arch-w'), 'jpg', 500),
  'sha256', tests.sha('z'), 'bytes', 900, 'mime', 'image/jpeg'), now(), 'dentro')$$, '22023', 'El tamaño del archivo subido no coincide', 'con otro tamaño se rechaza');
select throws_ok($$select api.act_visita_foto(tests.id('f-b'), tests.id('v-1'), 'despues', jsonb_build_object('id', tests.id('arch-w'), 'ruta', tests.obj('a', tests.id('arch-w'), 'jpg', 500),
  'sha256', 'no-es-hex', 'bytes', 500, 'mime', 'image/jpeg'), now(), 'dentro')$$, '22023', 'Archivo no válido', 'con una huella que no es SHA-256 se rechaza');
select lives_ok($$select api.act_visita_foto(tests.id('f-b'), tests.id('v-1'), 'despues', tests.so('a', tests.id('arch-b'), 'jpg', 'image/jpeg', 'despues'), now(), 'dentro')$$, 'foto de después en Storage');
select tests.guardar('inf', api.act_visita_cerrar(tests.id('v-1'), 'Todo bien', null,
  jsonb_build_object('id', tests.id('firma-s'), 'ruta', tests.obj('a', tests.id('firma-s'), 'png', 300), 'sha256', tests.sha('firma'), 'bytes', 300), 'Cliente Ejemplo')::text);
select tests.guardar('token', (tests.v('inf')::jsonb ->> 'token'));
reset role;
select is((select almacen from act.firma where id = tests.id('firma-s')), 'storage', 'la firma del cliente también está en Storage');
select is((select png is null and bytes = 300 from act.firma where id = tests.id('firma-s')), true, 'sin bytes y con su tamaño');
select tests.actuar('admin_tenant', 'a');
select is((api.act_verificar_informe(tests.id('v-1')) ->> 'integro')::boolean, true, 'el informe con archivos de Storage se verifica íntegro');
select tests.anonimo();
select is(pub_visitas.archivo(tests.v('token'), tests.id('arch-a')), null, 'anónimo no recibe bytes de un archivo de Storage (el cubo es privado)');
select throws_ok($$select pub_visitas.archivo_info(tests.v('token'), tests.id('arch-a'))$$, '42501', null, 'y no ejecuta la función que da la ruta interna');
select throws_ok($$select pub_visitas.archivo_portal_info(tests.v('portal'), tests.id('arch-a'))$$, '42501', null, 'ni la del logotipo del portal');
select is((select count(*) from jsonb_array_elements(pub_visitas.informe(tests.v('token')) -> 'fotos') f where f ? 'latitud' or f ? 'longitud'), 0::bigint, 'el informe público no lleva coordenadas de las fotos');
reset role;
set local role service_role;
select is((pub_visitas.archivo_info(tests.v('token'), tests.id('arch-a')) ->> 'almacen'), 'storage', 'la función de borde (clave de servicio) recibe los datos de una foto del informe');
select is((pub_visitas.archivo_info(tests.v('token'), tests.id('arch-a')) ->> 'huella'), tests.sha('antes'), 'con su huella');
select is((pub_visitas.archivo_info(tests.v('token'), tests.id('firma-s')) ->> 'mime'), 'image/png', 'y la firma del informe');
select is(pub_visitas.archivo_info(tests.v('token'), tests.id('x1')), null, 'un archivo que no es de ese informe no se da');
reset role;
-- Alterar una huella después de cerrar se detecta.
alter table act.archivo disable trigger user;
update act.archivo set huella = sha256('otra'::bytea) where id = tests.id('arch-a');
alter table act.archivo enable trigger user;
select tests.actuar('admin_tenant', 'a');
select is((api.act_verificar_informe(tests.id('v-1')) ->> 'integro')::boolean, false, 'cambiar la huella de una foto invalida el informe');
reset role;
alter table act.archivo disable trigger user;
update act.archivo set huella = decode(tests.sha('antes'), 'hex') where id = tests.id('arch-a');
alter table act.archivo enable trigger user;

-- ===========================================================================================
-- 4. Limitación de frecuencia de la superficie pública
-- ===========================================================================================
select tests.anonimo();
select set_config('request.headers', '{"x-real-ip": "198.51.100.7"}', true);
select is((select count(*) from generate_series(1, 20) g where pub_visitas.informe(repeat('a', 30)) is null), 20::bigint, 'veinte intentos fallidos con enlaces inventados devuelven nulo');
select throws_ok($$select pub_visitas.informe(repeat('b', 30))$$, 'PT429', 'Demasiados intentos. Espera unos minutos.', 'el siguiente se limita con 429');
select throws_ok($$select pub_visitas.informe(tests.v('token'))$$, 'PT429', null, 'y desde esa dirección tampoco abre el enlace verdadero');
select throws_ok($$select pub_visitas.archivo(tests.v('token'), tests.id('arch-a'))$$, 'PT429', null, 'ni los archivos');
select throws_ok($$select pub_visitas.portal(tests.v('portal'))$$, 'PT429', null, 'ni el portal');
select set_config('request.headers', '{"x-real-ip": "198.51.100.8"}', true);
select is((pub_visitas.informe(tests.v('token')) ->> 'cliente'), 'Casa Ejemplo', 'otra dirección no se ve afectada');
select set_config('request.headers', '{"x-forwarded-for": "10.9.9.9, 198.51.100.9"}', true);
select is((select count(*) from generate_series(1, 20) g where pub_visitas.portal(repeat('c', 30)) is null), 20::bigint, 'con x-forwarded-for cuenta la dirección de más a la derecha');
select set_config('request.headers', '{"x-forwarded-for": "11.1.1.1, 198.51.100.9"}', true);
select throws_ok($$select pub_visitas.portal(repeat('d', 30))$$, 'PT429', null, 'y escribir otra al principio no la cambia');
reset role;
select is((select count(distinct cliente) from act.intento_publico), 4::bigint, 'los intentos quedan por dirección');
select ok((select count(*) from act.intento_publico where superficie = 'portal' and fallido) >= 20, 'y por superficie');
select tests.anonimo();
select throws_ok($$select count(*) from act.intento_publico$$, '42501', null, 'anónimo no lee los intentos');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select count(*) from act.intento_publico$$, '42501', null, 'ni la API');
reset role;
update act.intento_publico set en = en - interval '11 minutes' where cliente = '198.51.100.7';
select tests.anonimo();
select set_config('request.headers', '{"x-real-ip": "198.51.100.7"}', true);
select is((pub_visitas.informe(tests.v('token')) ->> 'cliente'), 'Casa Ejemplo', 'pasados diez minutos la dirección vuelve a poder');
reset role;
-- El volumen total también cuenta: 600 llamadas buenas bloquean.
insert into act.intento_publico (cliente, superficie, fallido) select '203.0.113.5', 'informe', false from generate_series(1, 600);
select tests.anonimo();
select set_config('request.headers', '{"x-real-ip": "203.0.113.5"}', true);
select throws_ok($$select pub_visitas.informe(tests.v('token'))$$, 'PT429', null, '600 llamadas en diez minutos bloquean aunque acierten');
select set_config('request.headers', '{}', true);
select is((pub_visitas.informe(repeat('e', 30))), null, 'sin cabeceras se cuenta como «sin-ip» y no falla');
reset role;

-- ===========================================================================================
-- 5. Importación de movimientos y seguimiento
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select tests.guardar('mart', (api.act_crear_activo(tests.id('a-mart'), tests.id('sede-a1'), 'Martillo de uña', null, null, null, null, null, 2, 'bueno', 'ud', null, null, null, null, tests.firma(), tests.firma()) ->> 'codigo'));
select tests.guardar('esc', (api.act_crear_activo(tests.id('a-esc'), tests.id('sede-a1'), 'Escalera de tijera', null, null, null, null, null, 3, 'bueno', 'ud', null, null, null, null, tests.firma(), tests.firma()) ->> 'codigo'));
select api.act_crear_activo(tests.id('a-dup1'), tests.id('sede-a1'), 'Cinta métrica', null, null, null, null, null, 1, 'bueno', 'ud', null, null, null, null, tests.firma(), tests.firma());
select api.act_crear_activo(tests.id('a-dup2'), tests.id('sede-a1'), 'Cinta métrica', null, null, null, null, null, 1, 'bueno', 'ud', null, null, null, null, tests.firma(), tests.firma());
select tests.guardar('n_mov0', (select count(*) from act.movimiento where tenant_id = tests.id('tenant-a'))::text);
select tests.guardar('fila', '[
  {"fecha":"2025-03-10","tipo":"Alta / Inventario inicial","herramienta":"Martillo de uña","cantidad":"2","quien":"Responsable Ejemplo","observaciones":"Inventario inicial"},
  {"fecha":"2025-03-12","tipo":"Préstamo","herramienta":"Escalera de tijera","cantidad":"1","quien":"Persona Ejemplo","autoriza":"Jefe Ejemplo","fecha_devolucion":"2025-03-15"},
  {"fecha":"2025-03-14","tipo":"Devolución","herramienta":"Escalera de tijera","cantidad":"1","quien":"persona ejemplo","estado_devolver":"Regular","observaciones":"Con un peldaño flojo"},
  {"fecha":"2025-03-16","tipo":"Préstamo","herramienta":"Martillo de uña","cantidad":"1","quien":"Otra Persona","fecha_devolucion":"2026-12-30"},
  {"fecha":"2025-03-17","tipo":"Avería / Incidencia","herramienta":"Escalera de tijera","cantidad":"1","estado_devolver":"Malo","observaciones":"Peldaño roto"},
  {"fecha":"2025-03-18","tipo":"Baja","herramienta":"Martillo de uña","cantidad":"1"},
  {"fecha":"2025-03-19","tipo":"Dormir","herramienta":"Martillo de uña","cantidad":"1"},
  {"fecha":"2025-03-20","tipo":"Préstamo","herramienta":"Cosa que no existe","cantidad":"1","quien":"X"},
  {"fecha":"2025-03-20","tipo":"Préstamo","herramienta":"Cinta metrica","cantidad":"1","quien":"X"},
  {"fecha":"ayer","tipo":"Préstamo","herramienta":"Martillo de uña","cantidad":"1","quien":"X"},
  {"fecha":"2025-03-21","tipo":"Devolución","herramienta":"Martillo de uña","cantidad":"1","quien":"Nadie Conocido"}
]');
select is((api.act_importar_movimientos(tests.id('sede-a1'), tests.v('fila')::jsonb, true) ->> 'importadas')::int, 7, 'la simulación casa siete filas (no puede saber qué devoluciones carecen de préstamo)');
select is((select count(*) from act.movimiento where tenant_id = tests.id('tenant-a'))::text, tests.v('n_mov0'), 'y no escribe nada');
select tests.guardar('res', api.act_importar_movimientos(tests.id('sede-a1'), tests.v('fila')::jsonb, false)::text);
select is((tests.v('res')::jsonb ->> 'importadas')::int, 6, 'la importación entra seis movimientos (la devolución sin préstamo del final se omite)');
select is((tests.v('res')::jsonb ->> 'prestamos')::int, 2, 'dos préstamos');
select is((tests.v('res')::jsonb ->> 'incidencias')::int, 1, 'una incidencia');
select is(jsonb_array_length(tests.v('res')::jsonb -> 'omitidas'), 5, 'cinco filas omitidas con su motivo');
select ok((tests.v('res')::jsonb -> 'omitidas')::text like '%Tipo de movimiento no reconocido%', 'tipo desconocido');
select ok((tests.v('res')::jsonb -> 'omitidas')::text like '%no está en el inventario%', 'elemento ausente');
select ok((tests.v('res')::jsonb -> 'omitidas')::text like '%varios elementos con ese nombre%', 'nombre ambiguo');
select ok((tests.v('res')::jsonb -> 'omitidas')::text like '%Fecha no válida%', 'fecha inválida');
select ok((tests.v('res')::jsonb -> 'omitidas')::text like '%Devolución sin préstamo abierto%', 'devolución sin préstamo');
select is((select cantidad from api.act_activos where id = tests.id('a-mart')), 2.00::numeric, 'la historia no cambia las existencias');
select is((select estado from api.act_activos where id = tests.id('a-esc')), 'bueno', 'ni los estados');
select is((select fuera from api.act_activos where id = tests.id('a-mart')), 1.00::numeric, 'el préstamo sin devolver queda abierto y cuenta como fuera');
select is((select estado from act.prestamo where activo_id = tests.id('a-esc') and tenant_id = tests.id('tenant-a')), 'devuelto', 'el préstamo devuelto se cerró con su devolución');
select is((select estado_devolucion from act.prestamo where activo_id = tests.id('a-esc') and tenant_id = tests.id('tenant-a')), 'regular', 'con el estado de la hoja');
select is((select count(*) from act.movimiento where origen = 'importacion' and tenant_id = tests.id('tenant-a')), 6::bigint, 'seis movimientos marcados como importados');
select is((select count(*) from act.movimiento where origen = 'importacion' and (firma_entrega_id is not null or firma_recibe_id is not null)), 0::bigint, 'sin firmas inventadas');
select is((api.act_verificar_activo(tests.id('a-esc')) ->> 'ok')::boolean, true, 'la cadena de la escalera se verifica');
select is((api.act_verificar_activo(tests.id('a-mart')) ->> 'ok')::boolean, true, 'y la del martillo');
select is((select count(*) from act.movimiento m where m.origen = 'importacion' and m.auditoria_seq is not null), 6::bigint, 'todos anclados en el libro');
select tests.actuar('operario', 'a');
select throws_ok($$select api.act_importar_movimientos(tests.id('sede-a1'), '[{"fecha":"2025-01-01","tipo":"Alta","herramienta":"x","cantidad":"1"}]'::jsonb, false)$$, '42501', null, 'un operario no importa');
select tests.actuar('admin_tenant', 'b');
select throws_ok($$select api.act_importar_movimientos(tests.id('sede-a1'), '[{"fecha":"2025-01-01","tipo":"Alta","herramienta":"x","cantidad":"1"}]'::jsonb, false)$$, '42501', null, 'ni otra empresa');
select tests.actuar('admin_tenant', 'a');
select is((api.act_importar_seguimiento(tests.id('sede-a1'), '2025-03-01', '[
  {"herramienta":"Escalera de tijera","requiere_accion":"Sí","accion":"Cambiar un peldaño","atendido":"No","observaciones":"Flojo"},
  {"herramienta":"MARTILLO DE UÑA","requiere_accion":"No","observaciones":"Bien"},
  {"herramienta":"Taladro fantasma","requiere_accion":"No"}]'::jsonb, false) ->> 'importadas')::int, 2, 'el seguimiento importa dos filas (casa sin tildes ni mayúsculas)');
select is((select requiere_accion from act.seguimiento_nota where activo_id = tests.id('a-esc') and mes = '2025-03-01'), true, 'con su acción requerida');
select is((select accion from act.seguimiento_nota where activo_id = tests.id('a-esc') and mes = '2025-03-01'), 'Cambiar un peldaño', 'y su texto');
select is(jsonb_array_length(api.act_importar_seguimiento(tests.id('sede-a1'), '2025-03-01', '[{"herramienta":"Taladro fantasma"}]'::jsonb, true) -> 'omitidas'), 1, 'lo que no casa se informa');
select throws_ok($$select api.act_importar_seguimiento(tests.id('sede-a1'), null, '[{"herramienta":"x"}]'::jsonb, true)$$, '22023', 'Falta el mes', 'sin mes no se importa');
select tests.actuar('operario', 'a');
select throws_ok($$select api.act_importar_seguimiento(tests.id('sede-a1'), '2025-03-01', '[{"herramienta":"x"}]'::jsonb, false)$$, '42501', null, 'un operario no importa el seguimiento');

-- ===========================================================================================
-- 6. Reservas
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select api.act_crear_activo(tests.id('a-gen'), tests.id('sede-a1'), 'Generador', null, null, null, null, null, 3, 'bueno', 'ud', null, null, null, null, tests.firma(), tests.firma());
select api.act_crear_activo(tests.id('a-roto'), tests.id('sede-a1'), 'Taladro roto', null, null, null, null, null, 1, 'averia', 'ud', null, null, null, null, tests.firma(), tests.firma());
select tests.actuar('operario', 'a');
select lives_ok($$select api.act_reservar(tests.id('r-1'), tests.id('a-gen'), 2, now() + interval '2 days', now() + interval '4 days', null, null, 'Obra norte', null)$$, 'el operario reserva dos para dentro de dos días');
select is((api.act_reservar(tests.id('r-1'), tests.id('a-gen'), 2, now() + interval '2 days', now() + interval '4 days', null, null, 'Obra norte', null) ->> 'repetido')::boolean, true, 'repetir la misma reserva no duplica');
select throws_ok($$select api.act_reservar(tests.id('r-2'), tests.id('a-gen'), 2, now() + interval '3 days', now() + interval '5 days', null, null, null, null)$$, '22023', null, 'dos más en un periodo solapado no caben (hay tres)');
select lives_ok($$select api.act_reservar(tests.id('r-2'), tests.id('a-gen'), 1, now() + interval '3 days', now() + interval '5 days', null, null, null, null)$$, 'una sí cabe');
select lives_ok($$select api.act_reservar(tests.id('r-3'), tests.id('a-gen'), 3, now() + interval '6 days', now() + interval '7 days', null, null, null, null)$$, 'las tres caben en un periodo que no solapa');
select lives_ok($$select api.act_reservar(tests.id('r-4'), tests.id('a-gen'), 2, now() + interval '4 days 1 hour', now() + interval '5 days', null, null, null, null)$$, 'el máximo simultáneo cuenta, no la suma de reservas (R1 ya terminó)');
select throws_ok($$select api.act_reservar(tests.id('r-5'), tests.id('a-roto'), 1, now() + interval '2 days', now() + interval '3 days', null, null, null, null)$$, '22023', null, 'un elemento averiado no se reserva');
select throws_ok($$select api.act_reservar(tests.id('r-6'), tests.id('a-gen'), 1, now() + interval '2 days', now() + interval '1 day', null, null, null, null)$$, '22023', 'El periodo de la reserva no es válido', 'el fin va después del inicio');
select throws_ok($$select api.act_reservar(tests.id('r-7'), tests.id('a-gen'), 1, now() + interval '1 day', now() + interval '200 days', null, null, null, null)$$, '22023', null, 'tope de 90 días');
select throws_ok($$select api.act_reservar(tests.id('r-8'), tests.id('a-gen'), 9, now() + interval '1 day', now() + interval '2 days', null, null, null, null)$$, '22023', 'Cantidad no válida', 'ni más de las que hay');
-- Un préstamo no se come lo reservado.
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.act_salida(tests.id('p-x'), tests.id('a-gen'), 2, null, 'Externo Ejemplo', null, null, (current_date + 3), 'bueno', null, tests.firma(), tests.firma())$$, '22023', null,
  'un préstamo que llega hasta dentro de tres días choca con la reserva de otra persona');
select lives_ok($$select api.act_salida(tests.id('p-y'), tests.id('a-gen'), 2, null, 'Externo Ejemplo', null, null, (current_date + 1), 'bueno', null, tests.firma(), tests.firma())$$, 'uno que vuelve antes de que empiecen las reservas sí');
select is((select reserva_id from act.prestamo where id = tests.id('p-y')), null::uuid, 'sin reserva asociada') ;
select throws_ok($$select api.act_reservar(tests.id('r-9'), tests.id('a-gen'), 2, now() + interval '1 hour', now() + interval '2 days', null, 'Externo', null, null)$$, '22023', null, 'ni reservar encima de un préstamo abierto que aún no volvió');
select lives_ok($$select api.act_devolucion(tests.id('d-y'), tests.id('p-y'), 'bueno', null, tests.firma(), tests.firma())$$, 'se devuelve');
-- Visibilidad y cancelación.
select tests.actuar_operario2();
select is((select count(*) from api.act_reservas), 0::bigint, 'otro operario no ve reservas ajenas');
select throws_ok($$select api.act_cancelar_reserva(tests.id('r-1'), 'ya no la quiero')$$, '42501', null, 'ni las cancela');
select tests.actuar('operario', 'a');
select is((select count(*) from api.act_reservas), 4::bigint, 'el operario ve las suyas');
select is((select estado_efectivo from api.act_reservas where id = tests.id('r-1')), 'reservada', 'estado efectivo reservada');
select is((api.act_cancelar_reserva(tests.id('r-2'), 'ya no hace falta') ->> 'estado'), 'cancelada', 'cancela la suya');
select is((api.act_cancelar_reserva(tests.id('r-2'), 'otra vez') ->> 'repetido')::boolean, true, 'cancelar dos veces no hace nada');
reset role;
select is((select count(*) from act.movimiento where activo_id = tests.id('a-gen') and tipo = 'reserva'), 4::bigint, 'cuatro reservas en la cadena');
select is((select count(*) from act.movimiento where activo_id = tests.id('a-gen') and tipo = 'cancelacion_reserva'), 1::bigint, 'una cancelación');
select is((select count(*) from act.movimiento m where m.activo_id = tests.id('a-gen') and m.tipo in ('reserva', 'cancelacion_reserva') and m.auditoria_seq is not null), 5::bigint, 'todas ancladas en el libro');
select tests.actuar('admin_tenant', 'a');
select is((api.act_verificar_activo(tests.id('a-gen')) ->> 'ok')::boolean, true, 'la cadena del generador se verifica');
-- Entrega de una reserva.
select tests.actuar('operario', 'a');
select lives_ok($$select api.act_reservar(tests.id('r-e'), tests.id('a-esc'), 1, now() + interval '2 hours', now() + interval '2 days', null, null, 'Obra sur', null)$$, 'reserva que empieza en dos horas');
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select api.act_entregar_reserva(tests.id('r-1'), tests.id('p-r1'), 'bueno', null, tests.firma(), tests.firma())$$, '22023', null, 'una reserva de dentro de dos días aún no se entrega');
select tests.guardar('ent', api.act_entregar_reserva(tests.id('r-e'), tests.id('p-re'), 'bueno', null, tests.firma(), tests.firma())::text);
select is((tests.v('ent')::jsonb ->> 'reserva')::uuid, tests.id('r-e'), 'la entrega devuelve su reserva');
select is((select estado from act.reserva where id = tests.id('r-e')), 'en_curso', 'la reserva pasa a en curso');
select is((select reserva_id from act.prestamo where id = tests.id('p-re')), tests.id('r-e'), 'y el préstamo queda ligado');
select is((api.act_entregar_reserva(tests.id('r-e'), tests.id('p-re'), 'bueno', null, tests.firma(), tests.firma()) ->> 'repetido')::boolean, true, 'entregar dos veces no duplica');
select lives_ok($$select api.act_devolucion(tests.id('d-re'), tests.id('p-re'), 'bueno', null, tests.firma(), tests.firma())$$, 'se devuelve lo entregado');
select is((select estado from act.reserva where id = tests.id('r-e')), 'completada', 'la reserva se completa al devolver');
reset role;
-- Una reserva vencida sin recoger se ve como no presentada.
insert into act.reserva (id, tenant_id, activo_id, sede_id, cantidad, desde, hasta, worker_ref, creada_por)
values (tests.id('r-v'), tests.id('tenant-a'), tests.id('a-esc'), tests.id('sede-a1'), 1, now() - interval '3 days', now() - interval '2 days', tests.wr('tr-a1'), null);
select tests.actuar('admin_tenant', 'a');
select is((select estado_efectivo from api.act_reservas where id = tests.id('r-v')), 'no_presentada', 'la que pasó sin recogerse figura como no presentada');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.act_reservas), 0::bigint, 'B no ve reservas de A');
select throws_ok($$select api.act_reservar(tests.id('r-b'), tests.id('a-gen'), 1, now() + interval '1 day', now() + interval '2 days', null, 'x', null, null)$$, '42501', null, 'ni reserva sobre sus activos');
reset role;
select tests.actuar('operario', 'a');
select throws_ok($$update act.reserva set cantidad = 1$$, '42501', null, 'la API no escribe en las reservas');

-- ===========================================================================================
-- 7. Llegada a la visita: geocerca en el servidor y llave del teléfono
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select api.act_visita_puntual(tests.id('v-g1'), tests.id('inm-1'), tests.id('srv-0'), tests.wr('tr-a1'), current_date, null);
select api.act_visita_puntual(tests.id('v-g2'), tests.id('inm-1'), tests.id('srv-0'), tests.wr('tr-a1'), current_date, null);
select api.act_visita_puntual(tests.id('v-g3'), tests.id('inm-1'), tests.id('srv-0'), tests.wr('tr-a1'), current_date, null);
select api.act_visita_puntual(tests.id('v-g4'), tests.id('inm-1'), tests.id('srv-0'), tests.wr('tr-a1'), current_date, null);
select api.act_visita_puntual(tests.id('v-g5'), tests.id('inm-1'), tests.id('srv-0'), tests.wr('tr-a1'), current_date, null);
select api.act_visita_puntual(tests.id('v-g6'), tests.id('inm-1'), tests.id('srv-0'), tests.wr('tr-a1'), current_date, null);
select tests.actuar('operario', 'a');
-- El cliente dice «fuera», pero la posición que envía está en el inmueble: manda el servidor.
select is((api.act_visita_llegar(tests.id('v-g1'), now(), 'fuera', 10, 37.3839, -5.958) ->> 'geocerca'), 'dentro', 'el servidor corrige al cliente: la posición está dentro');
select is((select geocerca_origen from act.visita where id = tests.id('v-g1')), 'servidor', 'el origen es el servidor');
select is((select llegada_garantia from act.visita where id = tests.id('v-g1')), 2::smallint, 'garantía 2 (servidor, dentro, sin llave)');
-- El cliente dice «dentro», pero está lejos.
select is((api.act_visita_llegar(tests.id('v-g2'), now(), 'dentro', 10, 37.5, -5.9) ->> 'geocerca'), 'fuera', 'el cliente miente y el servidor dice fuera');
select is((select llegada_garantia from act.visita where id = tests.id('v-g2')), 1::smallint, 'garantía 1');
-- Sin posición, vale lo que declara el cliente.
select is((api.act_visita_llegar(tests.id('v-g3'), now(), 'dentro', null) ->> 'origen'), 'cliente', 'sin posición vale lo declarado, marcado como cliente');
select is((api.act_visita_llegar(tests.id('v-g3'), now(), 'dentro', null) ->> 'repetido')::boolean, true, 'idempotente');
select is((select llegada_garantia from act.visita where id = tests.id('v-g3')), 1::smallint, 'garantía 1');
-- Con precisión mala, desconocida.
reset role;
select is((select count(*) from act.visita where llegada_lat is not null), 0::bigint, 'sin guardar posición no se guarda la del trabajador');
-- Llave del teléfono.
insert into fich.passkey (id, tenant_id, trabajador_id, credential_id, clave_publica, nombre)
values (tests.id('pk-1'), tests.id('tenant-a'), tests.id('tr-a1'), 'credencial-ejemplo', 'clave-publica-ejemplo', 'Teléfono de Lucía');
select tests.guardar('prueba1', api.passkey_prueba_crear(tests.id('user-operario-a'), tests.id('pk-1'), 1, true) ->> 'prueba_id');
select tests.guardar('prueba2', api.passkey_prueba_crear(tests.id('user-operario-a'), tests.id('pk-1'), 2, false) ->> 'prueba_id');
select tests.guardar('prueba3', api.passkey_prueba_crear(tests.id('user-operario-a'), tests.id('pk-1'), 3, true) ->> 'prueba_id');
select tests.actuar('operario', 'a');
select is((api.act_visita_llegar(tests.id('v-g4'), now(), 'dentro', 10, 37.3839, -5.958, tests.v('prueba1')::uuid) ->> 'garantia')::int, 5, 'llave con verificación de usuario y dentro: garantía 5');
select is((select llegada_prueba_id from act.visita where id = tests.id('v-g4')), tests.v('prueba1')::uuid, 'la prueba queda ligada a la visita');
reset role;
select is((select evento_id from fich.passkey_prueba where id = tests.v('prueba1')::uuid), tests.id('v-g4'), 'y marcada como usada para que el fichaje no la reutilice');
select tests.actuar('operario', 'a');
select throws_ok($$select api.act_visita_llegar(tests.id('v-g5'), now(), 'dentro', 10, 37.3839, -5.958, tests.v('prueba1')::uuid)$$, '22023', 'La prueba de la llave ya se usó', 'una prueba no sirve dos veces');
select is((api.act_visita_llegar(tests.id('v-g5'), now(), 'dentro', 10, 37.3839, -5.958, tests.v('prueba2')::uuid) ->> 'garantia')::int, 4, 'sin verificación de usuario: 3 más 1 por estar dentro');
select throws_ok($$select api.act_visita_llegar(tests.id('v-g6'), now(), 'dentro', 10, 37.3839, -5.958, gen_random_uuid())$$, '42501', 'La prueba de la llave no es válida para esta visita', 'una prueba inventada se rechaza');
reset role;
update fich.passkey_prueba set verificada_en = now() - interval '10 minutes' where id = tests.v('prueba3')::uuid;
select tests.actuar('operario', 'a');
select throws_ok($$select api.act_visita_llegar(tests.id('v-g6'), now(), 'dentro', 10, 37.3839, -5.958, tests.v('prueba3')::uuid)$$, '22023', 'La prueba de la llave es demasiado antigua para esta llegada', 'una prueba de hace diez minutos no vale');
-- La prueba de otra persona.
reset role;
insert into fich.passkey (id, tenant_id, trabajador_id, credential_id, clave_publica) values (tests.id('pk-2'), tests.id('tenant-a'), tests.id('tr-a2'), 'otra-credencial', 'otra-clave');
select tests.guardar('prueba_otro', api.passkey_prueba_crear(tests.id('user-operario2-a'), tests.id('pk-2'), 1, true) ->> 'prueba_id');
select tests.actuar('operario', 'a');
select throws_ok($$select api.act_visita_llegar(tests.id('v-g6'), now(), 'dentro', 10, 37.3839, -5.958, tests.v('prueba_otro')::uuid)$$, '42501', 'La prueba de la llave no es válida para esta visita', 'la llave de otra persona no sirve');
-- Política de la empresa.
select throws_ok($$select api.act_guardar_ajuste_llegada(true)$$, '42501', null, 'un operario no cambia la política');
select tests.actuar('admin_tenant', 'a');
select lives_ok($$select api.act_guardar_ajuste_llegada(true)$$, 'el administrador exige la llave');
select is((select llegada_exige_llave from api.act_ajuste), true, 'queda en el ajuste');
select tests.actuar('operario', 'a');
select throws_ok($$select api.act_visita_llegar(tests.id('v-g6'), now(), 'dentro', 10, 37.3839, -5.958)$$, '22023', 'La empresa exige la llave del teléfono para registrar la llegada', 'sin llave no se llega');
reset role;
select tests.guardar('prueba4', api.passkey_prueba_crear(tests.id('user-operario-a'), tests.id('pk-1'), 4, true) ->> 'prueba_id');
select tests.actuar('operario', 'a');
select is((api.act_visita_llegar(tests.id('v-g6'), now(), 'dentro', 10, 37.3839, -5.958, tests.v('prueba4')::uuid) ->> 'garantia')::int, 5, 'con llave sí');
-- El informe lleva el origen y la garantía en su huella.
select is((api.act_visita_cerrar(tests.id('v-g4'), null, null, null, null) ->> 'repetido')::boolean, false, 'se cierra la visita con llave');
select is((api.act_visita_cerrar(tests.id('v-g1'), null, null, null, null) ->> 'repetido')::boolean, false, 'y la de garantía 2');
select tests.actuar('admin_tenant', 'a');
select is((api.act_verificar_informe(tests.id('v-g4')) ->> 'integro')::boolean, true, 'el informe con garantía se verifica');
reset role;
alter table act.visita disable trigger user;
update act.visita set llegada_garantia = 1 where id = tests.id('v-g4');
alter table act.visita enable trigger user;
select tests.actuar('admin_tenant', 'a');
select is((api.act_verificar_informe(tests.id('v-g4')) ->> 'integro')::boolean, false, 'rebajar a posteriori la garantía de la llegada invalida el informe');
reset role;
alter table act.visita disable trigger user;
update act.visita set llegada_garantia = 5 where id = tests.id('v-g4');
alter table act.visita enable trigger user;
select tests.actuar('admin_tenant', 'a');
select is((api.act_verificar_informe(tests.id('v-g4')) ->> 'integro')::boolean, true, 'y al restaurarla vuelve a ser íntegro');
select is((select llegada_garantia from api.act_visitas where id = tests.id('v-g4')), 5::smallint, 'la vista de la consola muestra la garantía');
-- Aislamiento.
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.act_visitas where llegada_garantia is not null), 0::bigint, 'B no ve garantías de A');

-- ===========================================================================================
-- 8. Importación idempotente
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select tests.guardar('n_act0', (select count(*) from act.activo where tenant_id = tests.id('tenant-a'))::text);
select tests.guardar('imp', api.act_importar(tests.id('sede-a1'), jsonb_build_array(
  jsonb_build_object('descripcion', 'Martillo de uña', 'estado', 'Bueno', 'cantidad', '2'),
  jsonb_build_object('descripcion', 'MARTILLO DE UNA', 'estado', 'Bueno'),
  jsonb_build_object('descripcion', 'Cinta métrica', 'estado', 'Bueno'),
  jsonb_build_object('descripcion', 'Sierra circular', 'estado', 'Bueno', 'cantidad', '1', 'categoria', 'Corte', 'ubicacion', 'Taller'),
  jsonb_build_object('descripcion', 'Sierra circular', 'estado', 'Regular', 'cantidad', '1')), false)::text);
select is((tests.v('imp')::jsonb ->> 'validas')::int, 2, 'la primera importación crea lo nuevo: dos sierras (dos filas del archivo son dos elementos)');
select is((tests.v('imp')::jsonb ->> 'existentes')::int, 3, 'y detecta tres que ya existían (martillo dos veces, escrito de otra forma, y la cinta)');
select ok((tests.v('imp')::jsonb -> 'omitidas')::text like '%Ya existe en el inventario de la sede (%', 'con su motivo y su código');
select ok((tests.v('imp')::jsonb -> 'omitidas')::text like '%varios elementos con ese nombre%', 'el nombre de la cinta (hay dos) se omite por ambiguo');
select is((select count(*) from act.activo where tenant_id = tests.id('tenant-a'))::text, (tests.v('n_act0')::int + 2)::text, 'solo se crearon dos elementos') ;
select tests.guardar('n_act1', (select count(*) from act.activo where tenant_id = tests.id('tenant-a'))::text);
select tests.guardar('imp2', api.act_importar(tests.id('sede-a1'), jsonb_build_array(
  jsonb_build_object('descripcion', 'Martillo de uña', 'estado', 'Bueno', 'cantidad', '2'),
  jsonb_build_object('descripcion', 'MARTILLO DE UNA', 'estado', 'Bueno'),
  jsonb_build_object('descripcion', 'Cinta métrica', 'estado', 'Bueno'),
  jsonb_build_object('descripcion', 'Sierra circular', 'estado', 'Bueno', 'cantidad', '1', 'categoria', 'Corte', 'ubicacion', 'Taller'),
  jsonb_build_object('descripcion', 'Sierra circular', 'estado', 'Regular', 'cantidad', '1')), false)::text);
select is((tests.v('imp2')::jsonb ->> 'validas')::int, 0, 'importar el mismo archivo otra vez no crea nada');
select is((tests.v('imp2')::jsonb ->> 'existentes')::int, 5, 'las cinco filas figuran como ya existentes');
select is((select count(*) from act.activo where tenant_id = tests.id('tenant-a'))::text, tests.v('n_act1'), 'y el inventario queda igual');
select is((api.act_importar(tests.id('sede-a1'), jsonb_build_array(jsonb_build_object('descripcion', 'Otro nombre distinto', 'codigo', tests.v('mart'), 'estado', 'Bueno')), true) ->> 'existentes')::int, 1, 'un código conocido en el archivo identifica el elemento aunque el nombre cambie');
select is((api.act_importar(tests.id('sede-a1'), jsonb_build_array(jsonb_build_object('descripcion', 'Elemento de otra sede', 'estado', 'Bueno')), true) ->> 'validas')::int, 1, 'la simulación cuenta lo nuevo');
-- Actualizar lo existente.
select is((api.act_importar(tests.id('sede-a1'), jsonb_build_array(jsonb_build_object('descripcion', 'Martillo de uña', 'estado', 'Regular', 'cantidad', '5', 'marca', 'Marca Nueva', 'ubicacion', 'Taller')), true, true) ->> 'actualizadas')::int, 1, 'simular una actualización la cuenta');
select is((select cantidad from act.activo where id = tests.id('a-mart')), 2.00::numeric, 'sin escribir nada') ;
select tests.guardar('n_mov', (select count(*) from act.movimiento where activo_id = tests.id('a-mart'))::text);
select is((api.act_importar(tests.id('sede-a1'), jsonb_build_array(jsonb_build_object('descripcion', 'Martillo de uña', 'estado', 'Regular', 'cantidad', '5', 'marca', 'Marca Nueva', 'ubicacion', 'Taller')), false, true) ->> 'actualizadas')::int, 1, 'con p_actualizar se actualiza lo existente');
select is((select cantidad || '/' || estado || '/' || marca from act.activo where id = tests.id('a-mart')), '5.00/regular/Marca Nueva', 'cantidad, estado y marca cambian');
select is((select count(*) from act.movimiento where activo_id = tests.id('a-mart'))::text, (tests.v('n_mov')::int + 1)::text, 'y deja un movimiento de ajuste en la cadena');
select is((select tipo || '|' || nota from act.movimiento where activo_id = tests.id('a-mart') order by n desc limit 1), 'ajuste|Actualizado desde Excel: cantidad 2 a 5; estado bueno a regular; ubicación', 'con lo que cambió');
select is((api.act_verificar_activo(tests.id('a-mart')) ->> 'ok')::boolean, true, 'la cadena del martillo se verifica');
select is((select count(*) from act.activo where tenant_id = tests.id('tenant-a'))::text, (tests.v('n_act1')::int)::text, 'actualizar no crea elementos');
select tests.actuar('operario', 'a');
select throws_ok($$select api.act_importar(tests.id('sede-a1'), '[{"descripcion":"x","estado":"Bueno"}]'::jsonb, false, true)$$, '42501', null, 'un operario no importa ni actualiza');

select * from finish();
rollback;
