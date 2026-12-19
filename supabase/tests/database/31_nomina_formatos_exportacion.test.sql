-- Bloque INTEGRACIONES, entrega 1 (20270135000100): perfiles de exportación con plantilla de columnas, fechas, Latin-1 y los programas nuevos.
-- Dos clientes (A y B), RLS y datos sintéticos. Fechas relativas a hoy.
begin;
select no_plan();
\ir fixtures/planificacion.sql

create function tests.h(p text) returns timestamptz language sql immutable as $$ select (p::timestamp) at time zone 'Europe/Madrid' $$;
create function tests.dia(n int) returns text language sql stable security definer as $$ select ((select v from tests.k where n = 'base')::date + n)::text $$;
create function tests.fichar(p_t text, p_tr text, p_tipo text, p_hora timestamptz, p_key text)
returns uuid language plpgsql security definer as $$
declare r jsonb; v_ev uuid := md5('evn:' || p_key)::uuid;
begin
  r := ledger.ingerir(tests.id('tenant-' || p_t), jsonb_build_object('event_id', v_ev, 'origen', 'aparato',
         'device_id', md5('devn:' || p_key)::uuid, 'device_seq', 1, 'device_prev_hash', repeat('0', 64),
         'worker_ref', tests.wr(p_tr), 'event_type', p_tipo, 'schema_version', 1,
         't_wall', to_char(p_hora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 't_mono', 1000,
         'boot_id', md5('bootn')::uuid, 'declared_time_quality', 'anclada', 'declared_metodo', 'qr_dinamico',
         'declared_g_level', 3)::text, null, null, false, null);
  if r ->> 'estado' <> 'creado' then raise exception 'fichaje fallido: %', r; end if;
  return v_ev;
end $$;
insert into tests.k values ('base', (date_trunc('week', current_date - 20))::date::text);

-- ===========================================================================================
-- 1. Estructura
-- ===========================================================================================
select is((select count(*) from information_schema.columns where table_schema = 'nomina' and table_name = 'perfil_export'
            and column_name in ('columnas', 'fecha_formato', 'fin_linea', 'comillas', 'decimales', 'fila_totales')), 6::bigint, 'el perfil gana seis ajustes');
select is((select count(*) from api.nomina_perfiles) >= 0, true, 'la vista de perfiles sigue existiendo');
select is((select count(*) from information_schema.columns where table_schema = 'api' and table_name = 'nomina_perfiles'
            and column_name in ('columnas', 'fecha_formato', 'fin_linea', 'comillas', 'decimales', 'fila_totales')), 6::bigint, 'y los expone');
select is(has_function_privilege('authenticated', 'nomina.plantilla_columnas_valida(jsonb)', 'execute'), true, 'la validación de plantillas se ejecuta con la sesión');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('api', 'nomina') and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')), 0::bigint,
  'toda función SECURITY DEFINER de api y nomina fija su search_path');

-- ===========================================================================================
-- 2. Plantilla de columnas válida e inválida
-- ===========================================================================================
select is(nomina.plantilla_columnas_valida(null), true, 'sin plantilla vale');
select is(nomina.plantilla_columnas_valida('[{"tipo": "fija", "campo": "codigo_empleado", "titulo": "Código"}]'), true, 'una fija conocida');
select is(nomina.plantilla_columnas_valida('[{"tipo": "fija", "campo": "periodo_anio", "titulo": "Año"}, {"tipo": "fija", "campo": "periodo_mes", "titulo": "Mes"}]'), true, 'año y mes del periodo');
select is(nomina.plantilla_columnas_valida('[{"tipo": "const", "valor": "0042", "titulo": "Empresa"}]'), true, 'un valor fijo');
select is(nomina.plantilla_columnas_valida('[{"tipo": "concepto", "campo": "ausencia:vacaciones", "titulo": "Vac", "formato": "numero"}]'), true, 'un concepto de ausencia');
select is(nomina.plantilla_columnas_valida('[{"tipo": "largo", "campo": "cantidad", "titulo": "Cantidad"}]'), true, 'una columna del formato largo');
select is(nomina.plantilla_columnas_valida('[]'), false, 'una plantilla vacía no vale');
select is(nomina.plantilla_columnas_valida('{"tipo": "fija"}'), false, 'ni un objeto suelto');
select is(nomina.plantilla_columnas_valida('[{"tipo": "fija", "campo": "salario", "titulo": "Salario"}]'), false, 'ni un campo que no existe (no se exporta el salario)');
select is(nomina.plantilla_columnas_valida('[{"tipo": "concepto", "campo": "x; drop table", "titulo": "x"}]'), false, 'ni un concepto con forma rara');
select is(nomina.plantilla_columnas_valida('[{"tipo": "const", "valor": "a\nb", "titulo": "x"}]'::jsonb), false, 'ni un valor fijo con salto de línea');
select is(nomina.plantilla_columnas_valida(('[{"tipo": "const", "valor": "' || repeat('a', 41) || '", "titulo": "x"}]')::jsonb), false, 'ni uno de más de 40 caracteres');
select is(nomina.plantilla_columnas_valida('[{"tipo": "largo", "campo": "sueldo", "titulo": "x"}]'), false, 'ni un campo largo desconocido');
select is(nomina.plantilla_columnas_valida('[{"tipo": "otra", "titulo": "x"}]'), false, 'ni un tipo desconocido');
select is(nomina.plantilla_columnas_valida('[{"tipo": "fija", "campo": "nombre", "titulo": ""}]'), false, 'ni una columna sin título');
select is(nomina.plantilla_columnas_valida((select jsonb_agg(jsonb_build_object('tipo', 'const', 'valor', 'x', 'titulo', 'c' || i)) from generate_series(1, 61) i)), false, 'ni más de 60 columnas');

-- ===========================================================================================
-- 3. Guardar perfiles: módulo, rol y valores
-- ===========================================================================================
select tests.actuar('admin_tenant', 'a');
select is(tests.intento($$select api.nomina_guardar_perfil('{"nombre": "Sin módulo"}')$$) like '42501:%', true, 'sin el módulo cierre_nomina no se guarda un perfil');
reset role;
insert into core.modulo_tenant (tenant_id, modulo, activo)
select tests.id('tenant-' || t), m, true from unnest(array['a', 'b']) t, unnest(array['cierre_nomina']) m;
select tests.actuar('supervisor', 'a');
select is(tests.intento($$select api.nomina_guardar_perfil('{"nombre": "Supervisor"}')$$) like '42501:%', true, 'el supervisor no guarda perfiles');
select tests.actuar('admin_tenant', 'a', 'aal1');
select is(tests.intento($$select api.nomina_guardar_perfil('{"nombre": "Sin factor"}')$$) like '42501:%', true, 'ni el administrador sin segundo factor');
select tests.actuar('admin_tenant', 'a');
select is(api.nomina_asegurar_perfiles(), true, 'A pide sus perfiles de partida');
select is((select count(*) from api.nomina_perfiles), 6::bigint, 'son los seis de siempre');
select is((select count(*) from api.nomina_perfiles where fecha_formato = 'iso' and fin_linea = 'crlf' and comillas = 'cuando_necesario' and columnas is null and not fila_totales),
  6::bigint, 'con los ajustes nuevos en su valor por defecto, de modo que se exportan como antes');
select is((select verificacion ->> 'leido_el' from api.nomina_perfiles where plantilla_origen = 'a3nom'), '2026-12-19', 'el perfil de A3Nom lleva la lectura del 19-12-2026');
select is((select verificacion ->> 'marca_diseno' from api.nomina_perfiles where plantilla_origen = 'a3nom'), 'NV', 'con el diseño sin verificar');
select is((select verificacion ->> 'marca_mecanismo' from api.nomina_perfiles where plantilla_origen = 'a3nom'), 'R', 'y el mecanismo por fuente secundaria');
select is((select count(*) from api.nomina_perfiles where verificado and plantilla_origen in ('a3nom', 'a3innuva', 'sage', 'contasol')), 0::bigint, 'ningún perfil de programa está verificado');
select is((select verificacion ->> 'marca_diseno' from api.nomina_perfiles where plantilla_origen = 'sage'), 'NV', 'Sage: el diseño no está publicado');
select is((select verificacion ->> 'leido_el' from api.nomina_perfiles where plantilla_origen = 'sage'), '2026-12-17', 'y se leyó el 17-12 (no se releyó el 19)');

select is(api.nomina_guardar_perfil(jsonb_build_object('nombre', 'Gestoría Ejemplo', 'plantilla_origen', 'plantilla_gestoria', 'formato', 'csv', 'separador', '|',
  'decimal_sep', '.', 'codificacion', 'latin1', 'con_cabecera', true, 'filas', 'por_empleado', 'fecha_formato', 'dd/mm/yyyy', 'fin_linea', 'lf', 'comillas', 'siempre', 'decimales', 3,
  'fila_totales', true, 'conceptos', jsonb_build_array(jsonb_build_object('campo', 'trabajadas', 'titulo', 'Horas', 'codigo', '', 'formato', 'horas_decimal')),
  'columnas', jsonb_build_array(jsonb_build_object('tipo', 'const', 'valor', '0042', 'titulo', 'Empresa'), jsonb_build_object('tipo', 'fija', 'campo', 'codigo_empleado', 'titulo', 'Cod'),
    jsonb_build_object('tipo', 'concepto', 'campo', 'trabajadas', 'titulo', 'Horas', 'formato', 'horas_decimal')))) is not null, true, 'A guarda un perfil copiado de la gestoría');
select is((select codificacion || '/' || fecha_formato || '/' || fin_linea || '/' || comillas || '/' || decimales::text || '/' || fila_totales::text from api.nomina_perfiles where nombre = 'Gestoría Ejemplo'),
  'latin1/dd/mm/yyyy/lf/siempre/3/true', 'con todos sus ajustes');
select is((select jsonb_array_length(columnas) from api.nomina_perfiles where nombre = 'Gestoría Ejemplo'), 3, 'y su plantilla de columnas en orden');
select is((select columnas -> 0 ->> 'valor' from api.nomina_perfiles where nombre = 'Gestoría Ejemplo'), '0042', 'la primera es el valor fijo');
insert into tests.k values ('perfG', (select id::text from api.nomina_perfiles where nombre = 'Gestoría Ejemplo'));
select is(api.nomina_guardar_perfil(jsonb_build_object('id', tests.u('perfG'), 'nombre', 'Gestoría Ejemplo', 'plantilla_origen', 'plantilla_gestoria', 'formato', 'csv',
  'filas', 'por_empleado', 'decimales', 0, 'fecha_formato', 'yyyymmdd')) = tests.u('perfG'), true, 'se puede editar');
select is((select fecha_formato || '/' || decimales::text || '/' || (columnas is null)::text || '/' || fin_linea from api.nomina_perfiles where nombre = 'Gestoría Ejemplo'), 'yyyymmdd/0/true/crlf', 'y lo no enviado vuelve a su valor por defecto');

select is(tests.intento($$select api.nomina_guardar_perfil('{"nombre": "x", "plantilla_origen": "programa_inventado"}')$$) like '23514:%', true, 'un origen desconocido no se admite');
select is(tests.intento($$select api.nomina_guardar_perfil('{"nombre": "x", "codificacion": "utf-16"}')$$) like '23514:%', true, 'ni una codificación desconocida');
select is(tests.intento($$select api.nomina_guardar_perfil('{"nombre": "x", "fecha_formato": "mm/dd/yyyy"}')$$) like '23514:%', true, 'ni un formato de fecha desconocido');
select is(tests.intento($$select api.nomina_guardar_perfil('{"nombre": "x", "fin_linea": "cr"}')$$) like '23514:%', true, 'ni un fin de línea desconocido');
select is(tests.intento($$select api.nomina_guardar_perfil('{"nombre": "x", "comillas": "a veces"}')$$) like '23514:%', true, 'ni unas comillas desconocidas');
select is(tests.intento($$select api.nomina_guardar_perfil('{"nombre": "x", "decimales": 9}')$$) like '23514:%', true, 'ni más de cuatro decimales');
select is(tests.intento($$select api.nomina_guardar_perfil('{"nombre": "x", "columnas": [{"tipo": "fija", "campo": "salario", "titulo": "S"}]}')$$) like '22023:%', true, 'ni una plantilla con un campo que no existe');
select is(tests.intento(format($$select api.nomina_guardar_perfil('{"nombre": "x", "columnas_fijas": [{"campo": "const:%s", "titulo": "S"}]}')$$, repeat('a', 41))) like '22023:%', true, 'ni un valor fijo largo en las fijas');
select is(api.nomina_guardar_perfil('{"nombre": "Con valor fijo", "columnas_fijas": [{"campo": "const:EMP-7", "titulo": "Empresa"}, {"campo": "periodo_mes", "titulo": "Mes"}]}') is not null, true,
  'sí un valor fijo y el mes en las fijas');

-- Aislamiento entre empresas
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from api.nomina_perfiles where nombre in ('Gestoría Ejemplo', 'Con valor fijo')), 0::bigint, 'B no ve los perfiles de A');
select is(tests.intento(format($$select api.nomina_guardar_perfil(jsonb_build_object('id', %L, 'nombre', 'Robado'))$$, tests.u('perfG'))) like '42501:%', true, 'B no edita un perfil de A');
select is(tests.intento(format($$select api.nomina_borrar_perfil(%L)$$, tests.u('perfG'))) like '42501:%' or not coalesce(api.nomina_borrar_perfil(tests.u('perfG')), false), true, 'ni lo borra');
select is(api.nomina_asegurar_perfiles(), true, 'B pide los suyos');
select is((select count(*) from api.nomina_perfiles), 6::bigint, 'tiene sus seis, sin los de A');
reset role;
select is((select count(*) from nomina.perfil_export where tenant_id = tests.id('tenant-a')), 8::bigint, 'A conserva los suyos tras el intento de B');

-- ===========================================================================================
-- 4. El informe de la base y lo que se exporta: el total cuadra con las jornadas del libro
-- ===========================================================================================
select tests.fichar('a', 'tr-a1', 'entrada', tests.h(tests.dia(0) || ' 08:00'), 'f1e1');
select tests.fichar('a', 'tr-a1', 'salida', tests.h(tests.dia(0) || ' 16:00'), 'f1s1');
select tests.fichar('a', 'tr-a1', 'entrada', tests.h(tests.dia(1) || ' 08:00'), 'f1e2');
select tests.fichar('a', 'tr-a1', 'salida', tests.h(tests.dia(1) || ' 17:00'), 'f1s2');
select tests.fichar('a', 'tr-a2', 'entrada', tests.h(tests.dia(2) || ' 10:00'), 'f2e1');
select tests.fichar('a', 'tr-a2', 'salida', tests.h(tests.dia(2) || ' 14:30'), 'f2s1');
select tests.actuar('admin_tenant', 'a');
select is(api.nomina_guardar_ficha(tests.wr('tr-a1'), 'E-001', 'CC-10', 'horas', null), true, 'A completa fichas');
select is(api.nomina_guardar_ficha(tests.wr('tr-a2'), 'E-002', 'CC-10', 'horas', null), true, 'dos');
select is(api.nomina_crear_periodo(tests.dia(0)::date, tests.dia(6)::date, 'Semana de prueba') is not null, true, 'A crea un periodo');
insert into tests.k values ('per', (select id::text from api.nomina_periodos where etiqueta = 'Semana de prueba'));
select is(api.nomina_cerrar(tests.u('per'), true, 'Cierre de prueba de formatos') ->> 'version', '1', 'A lo cierra');
select is((select sum((x -> 'variables' -> 'minutos' ->> 'trabajados')::int) from jsonb_array_elements(api.nomina_informe(tests.u('per')) -> 'lineas') x), 1290::bigint,
  'el informe suma 1290 minutos trabajados');
reset role;
select is((select (sum(t.duracion_s) / 60)::bigint from core.trabajador w, lateral l1.tramos(w.tenant_id, w.worker_ref, tests.dia(0)::date::timestamp at time zone 'Europe/Madrid', (tests.dia(6)::date + 1)::timestamp at time zone 'Europe/Madrid') t
            where w.tenant_id = tests.id('tenant-a') and t.estado = 'valida' and t.computa), 1290::bigint,
  'y coincide con las jornadas válidas que deduce el libro, sumadas por separado');
select is((select sum((l.variables -> 'minutos' ->> 'trabajados')::int) from nomina.cierre_linea l where l.tenant_id = tests.id('tenant-a')), 1290::bigint, 'y con lo congelado en las líneas del cierre');
select is((select count(*) from nomina.cierre_linea where tenant_id = tests.id('tenant-b')), 0::bigint, 'B no tiene líneas del cierre de A');

select * from finish();
rollback;
