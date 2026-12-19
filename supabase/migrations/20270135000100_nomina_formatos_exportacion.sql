-- Bloque INTEGRACIONES, entrega 1 (19-12-2026): formatos de exportación de variables de nómina.
--
-- Qué añade:
--   1. Más programas de destino en el origen del perfil (NominaSOL, Holded, Factorial, Sesame y «plantilla de la gestoría», que es la que se
--      copia de un archivo de ejemplo) y la codificación Latin-1.
--   2. Una plantilla de columnas ordenada (columna `columnas`), el formato de fechas, el fin de línea, las comillas, los decimales fijos y la fila
--      de totales. Todo es opcional: un perfil existente se exporta igual que antes.
--   3. La lectura del 19-12-2026 de la documentación de cada fabricante (nomina.verificacion_fabricante) con marcas V, R y NV. Ningún programa
--      publica el diseño de su archivo de importación de variables, así que ningún perfil de programa queda verificado.
--
-- No toca el cálculo de las variables ni el cierre: solo cómo se presentan al exportar.

-- ---------------------------------------------------------------------------------------------
-- 1. Origen y codificación
-- ---------------------------------------------------------------------------------------------

alter table nomina.perfil_export drop constraint perfil_export_plantilla_origen_check;
alter table nomina.perfil_export add constraint perfil_export_plantilla_origen_check check (plantilla_origen in
  ('generico', 'a3innuva', 'a3nom', 'sage', 'contasol', 'nominasol', 'holded', 'factorial', 'sesame', 'plantilla_gestoria', 'otro'));
alter table nomina.perfil_export drop constraint perfil_export_codificacion_check;
alter table nomina.perfil_export add constraint perfil_export_codificacion_check check (codificacion in ('utf-8', 'utf-8-bom', 'latin1'));

-- ---------------------------------------------------------------------------------------------
-- 2. Plantilla de columnas y ajustes de presentación
-- ---------------------------------------------------------------------------------------------

-- Una plantilla es válida si es una lista de hasta 60 columnas y cada una es de un tipo conocido, con su título y sus datos acotados.
create function nomina.plantilla_columnas_valida(p jsonb) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select p is null or (
    jsonb_typeof(p) = 'array' and jsonb_array_length(p) between 1 and 60
    and not exists (
      select 1 from jsonb_array_elements(p) e
       where jsonb_typeof(e) <> 'object'
          or length(coalesce(e ->> 'titulo', '')) not between 1 and 60
          or not (
            case e ->> 'tipo'
              when 'fija' then coalesce(e ->> 'campo', '') in ('codigo_empleado', 'nombre', 'centro_coste', 'sede', 'worker_ref', 'periodo',
                                                               'periodo_desde', 'periodo_hasta', 'periodo_anio', 'periodo_mes')
              when 'const' then jsonb_typeof(e -> 'valor') = 'string' and length(e ->> 'valor') <= 40 and (e ->> 'valor') !~ '[[:cntrl:]]'
              when 'concepto' then coalesce(e ->> 'campo', '') ~ '^(trabajadas|ordinarias|extra|extra_pagar|extra_recuperar|nocturnas|festivas|dias_trabajados|retraso_min|descuento_retraso_min|salida_anticipada_min|descuento_salida_min|turnos_sin_fichaje|equivalentes_recargo|(ausencia|plus|recargo):[a-z][a-z0-9_]{1,30})$'
                                   and coalesce(e ->> 'formato', 'numero') in ('horas_decimal', 'horas_hhmm', 'minutos', 'numero')
              when 'largo' then coalesce(e ->> 'campo', '') in ('codigo', 'descripcion', 'cantidad')
                                and coalesce(e ->> 'formato', 'numero') in ('horas_decimal', 'horas_hhmm', 'minutos', 'numero')
              else false
            end))
  )
$$;

alter table nomina.perfil_export
  add column columnas jsonb,
  add column fecha_formato text not null default 'iso' check (fecha_formato in ('iso', 'dd/mm/yyyy', 'dd-mm-yyyy', 'ddmmyyyy', 'yyyymmdd')),
  add column fin_linea text not null default 'crlf' check (fin_linea in ('crlf', 'lf')),
  add column comillas text not null default 'cuando_necesario' check (comillas in ('cuando_necesario', 'siempre', 'nunca')),
  add column decimales smallint check (decimales is null or decimales between 0 and 4),
  add column fila_totales boolean not null default false,
  add constraint perfil_export_columnas_check check (nomina.plantilla_columnas_valida(columnas));
comment on column nomina.perfil_export.columnas is
  'Plantilla de columnas ordenada (fija, const, concepto, largo). Si no es nula manda sobre columnas_fijas y el orden por defecto.';

-- ---------------------------------------------------------------------------------------------
-- 3. Lo leído de cada fabricante el 19-12-2026
-- ---------------------------------------------------------------------------------------------

create or replace function nomina.verificacion_fabricante(p_origen text) returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select case p_origen
    when 'a3nom' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-19', 'marca_mecanismo', 'R', 'marca_diseno', 'NV',
      'fuentes', jsonb_build_array(
        jsonb_build_object('titulo', 'Incidencias Excel: ¿Cómo exportar/importar incidencias a Excel? (a3asesor Nom)',
                           'url', 'https://a3responde.wolterskluwer.com/es/s/article/exportar-importar-incidencias-excel'),
        jsonb_build_object('titulo', 'Integración con a3nom (centro de ayuda de Factorial)', 'url', 'https://help.factorialhr.com/en_US/a3nom-integration')),
      'hallazgo', 'Factorial documenta que genera para a3nom un archivo ASCII con el código de empleado de a3nom, el código de compensación y el importe, que se carga con el enlace de entrada de a3Asesor | nom. El fabricante documenta (D-NOM-16, leído el 17-12-2026) que el Excel de incidencias lo exporta la propia aplicación y que su estructura no se puede modificar. El diseño exacto del archivo ASCII (orden, ancho, separador, cabecera) no está publicado.',
      'accion', 'Pide a la gestoría un archivo de ejemplo exportado por su programa y súbelo en el asistente de formato: OpskrOn copia sus columnas.')
    when 'a3innuva' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-19', 'marca_mecanismo', 'R', 'marca_diseno', 'NV',
      'fuentes', jsonb_build_array(
        jsonb_build_object('titulo', 'Ficha de a3innuva Nómina (Wolters Kluwer)', 'url', 'https://assets.contenthub.wolterskluwer.com/api/public/content/2411597-ficha-a3innuva-nomina-1efc68b928'),
        jsonb_build_object('titulo', 'Cómo generar un listado con los conceptos variables (a3innuva Nómina)', 'url', 'https://taasupportportal.wolterskluwer.com/es/es-es/articulo/como-generar-un-3556710')),
      'hallazgo', 'Wolters Kluwer anuncia formatos de Excel para la entrada masiva de conceptos variables y un curso de importación y exportación por Excel (extracto de un buscador). La página leída el 17-12-2026 explica cómo exportar los conceptos variables ya informados y no describe un archivo de importación. No se encontró el diseño de las columnas.',
      'accion', 'Pide a la gestoría el formato de «Entrada datos Excel» de a3innuva Nómina y súbelo en el asistente de formato.')
    when 'sage' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-17', 'marca_mecanismo', 'V', 'marca_diseno', 'NV',
      'fuentes', jsonb_build_array(
        jsonb_build_object('titulo', 'ERP ONLINE nómina - plantillas de conceptos (Sage Despachos Connected)',
                           'url', 'https://es-kb.sage.com/portal/app/portlets/results/view2.jsp?k2dockey=230808101623143')),
      'hallazgo', 'Sage Despachos Connected genera, con un asistente (Procesos / Incidencias / Conceptos salariales masivos), la plantilla Excel de cada empresa, año y mes; se rellena y se vuelve a importar. El diseño de esa plantilla no está publicado: lo fija la aplicación. En Sage 200 Laboral la importación por fichero necesita una «guía de importación» que diseña el soporte de Sage.',
      'accion', 'Descarga la plantilla desde la aplicación de la gestoría y súbela en el asistente de formato.')
    when 'nominasol' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-19', 'marca_mecanismo', 'R', 'marca_diseno', 'NV',
      'fuentes', jsonb_build_array(
        jsonb_build_object('titulo', 'NominaSOL 360, manual de instalación y puesta en marcha (Software del Sol)',
                           'url', 'https://www.sdelsol.com/pub/programas/adjuntos/25/NOMINASOL_360_-_Manual_de_Instalacion_y_puesta_en_marcha.pdf')),
      'hallazgo', 'Según un extracto del manual, NominaSOL importa datos de otras aplicaciones con archivos de Excel y ASCII. El PDF no se pudo leer como texto y no se encontró el diseño.',
      'accion', 'Confirma con la gestoría qué archivo admite su NominaSOL y súbelo en el asistente de formato.')
    when 'contasol' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-17', 'marca_mecanismo', 'NV', 'marca_diseno', 'NV',
      'fuentes', '[]'::jsonb,
      'hallazgo', 'No se encontró documentación del fabricante sobre importar variables de nómina con este nombre. ContaSOL es un programa de contabilidad; la nómina del mismo fabricante es NominaSOL.',
      'accion', 'Confirma con la gestoría qué programa usa; si es NominaSOL, usa su perfil.')
    when 'holded' then jsonb_build_object('estado', 'verificado', 'leido_el', '2026-12-19', 'marca_mecanismo', 'V', 'marca_diseno', 'V',
      'fuentes', jsonb_build_array(
        jsonb_build_object('titulo', 'Create a time entry for an employee (Holded, API v2)',
                           'url', 'https://www.holded.com/en-us/developers/api-reference/employee-time-tracking/create-a-time-entry-for-an-employee')),
      'hallazgo', 'Holded publica una API de fichajes: POST /api/v2/employees/{employeeId}/times con start_at, end_at y pauses[] en hora local sin desfase. No se encontró un archivo de importación de variables de nómina.',
      'accion', 'Para pasar fichajes a Holded se usa la API; las variables de nómina siguen el formato de la gestoría.')
    when 'factorial' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-19', 'marca_mecanismo', 'R', 'marca_diseno', 'NV',
      'fuentes', jsonb_build_array(
        jsonb_build_object('titulo', 'Exportar variables de nómina a los formatos de a3nom, Silae y Zucchetti (Factorial)',
                           'url', 'https://help.factorialhr.com/en_US/export-payroll-variables-from-compensation-in-a3nom-silae-and-zucchetti-formats')),
      'hallazgo', 'Factorial exporta variables hacia a3nom, Silae y Zucchetti y tiene una API de fichajes (extractos de un buscador; la página no se pudo abrir).',
      'accion', 'Factorial puede leer de OpskrOn con la API de lectura.')
    when 'sesame' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-19', 'marca_mecanismo', 'V', 'marca_diseno', 'NV',
      'fuentes', jsonb_build_array(
        jsonb_build_object('titulo', 'API de Sesame (apidocs.sesametime.com)', 'url', 'https://apidocs.sesametime.com/llms-full.txt')),
      'hallazgo', 'Sesame publica GET /schedule/v1/reports/worked-hours y POST /schedule/v1/work-entries. No se leyó el esquema completo de la creación de fichajes.',
      'accion', 'Sesame puede leer de OpskrOn con la API de lectura.')
    when 'plantilla_gestoria' then jsonb_build_object('estado', 'no_verificado', 'leido_el', '2026-12-19', 'marca_mecanismo', 'V', 'marca_diseno', 'V',
      'fuentes', '[]'::jsonb,
      'hallazgo', 'Perfil copiado de un archivo de ejemplo de la gestoría. El diseño lo da el propio archivo; falta la confirmación de que el programa acepta el archivo generado.',
      'accion', 'Envía a la gestoría un archivo generado con tres personas de prueba y marca «Verificado» cuando confirme que lo acepta.')
    else '{}'::jsonb
  end
$$;

update nomina.perfil_export
   set verificacion = nomina.verificacion_fabricante(plantilla_origen)
 where plantilla_origen in ('a3innuva', 'a3nom', 'sage', 'contasol');

-- ---------------------------------------------------------------------------------------------
-- 4. Guardar un perfil con los ajustes nuevos
-- ---------------------------------------------------------------------------------------------

create or replace function api.nomina_guardar_perfil(p jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  n nomina.perfil_export;
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  e jsonb;
  v_antes text;
  v_despues text;
begin
  perform app.exigir_modulo('cierre_nomina');
  perform l1.exigir_admin_mfa(s);
  -- tenant_id, la verificación del fabricante y la fecha de creación nunca vienen del cliente (revisión de seguridad 19-12-2026, B-13).
  n := jsonb_populate_record(null::nomina.perfil_export, p - 'id' - 'tenant_id' - 'creado_en' - 'verificacion');
  -- Tamaños y caracteres: lo que se guarda se vuelve a mostrar y a exportar, y no debe llevar caracteres de control ni crecer sin límite.
  if jsonb_typeof(coalesce(n.conceptos, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(n.conceptos, '[]'::jsonb)) > 60
     or jsonb_typeof(coalesce(n.columnas_fijas, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(n.columnas_fijas, '[]'::jsonb)) > 30 then
    raise exception 'Demasiados conceptos o columnas en el perfil' using errcode = '22023';
  end if;
  if n.notas is not null and (length(n.notas) > 500 or n.notas ~ '[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]') then
    raise exception 'Las notas del perfil llevan como mucho 500 caracteres y ningún carácter de control' using errcode = '22023';
  end if;
  if n.titulos_largo is not null and (jsonb_typeof(n.titulos_largo) <> 'object' or exists (
       select 1 from jsonb_each(n.titulos_largo) kv
        where kv.key not in ('concepto', 'descripcion', 'cantidad') or jsonb_typeof(kv.value) <> 'string'
           or length(kv.value #>> '{}') not between 1 and 60 or (kv.value #>> '{}') ~ '[[:cntrl:]\u202A-\u202E\u2066-\u2069]')) then
    raise exception 'Los títulos del formato largo no son válidos' using errcode = '22023';
  end if;
  if length(btrim(coalesce(n.nombre, ''))) not between 1 and 80 or n.nombre ~ '[[:cntrl:]]' then
    raise exception 'El nombre del perfil lleva de 1 a 80 caracteres sin caracteres de control' using errcode = '22023';
  end if;
  for e in select * from jsonb_array_elements(coalesce(n.conceptos, '[]'::jsonb)) loop
    if jsonb_typeof(e) <> 'object'
       or coalesce(e ->> 'titulo', '') ~ '[[:cntrl:]]' or coalesce(e ->> 'codigo', '') ~ '[[:cntrl:]]'
       or coalesce(e ->> 'campo', '') !~ '^(trabajadas|ordinarias|extra|extra_pagar|extra_recuperar|nocturnas|festivas|dias_trabajados|retraso_min|descuento_retraso_min|salida_anticipada_min|descuento_salida_min|turnos_sin_fichaje|equivalentes_recargo|(ausencia|plus|recargo):[a-z][a-z0-9_]{1,30})$'
       or length(coalesce(e ->> 'titulo', '')) not between 1 and 60
       or length(coalesce(e ->> 'codigo', '')) > 20
       or coalesce(e ->> 'formato', 'numero') not in ('horas_decimal', 'horas_hhmm', 'minutos', 'numero') then
      raise exception 'Concepto de exportación no válido: %', e using errcode = '22023';
    end if;
  end loop;
  for e in select * from jsonb_array_elements(coalesce(n.columnas_fijas, '[]'::jsonb)) loop
    if jsonb_typeof(e) <> 'object'
       or not (coalesce(e ->> 'campo', '') in ('codigo_empleado', 'nombre', 'centro_coste', 'sede', 'worker_ref', 'periodo', 'periodo_desde', 'periodo_hasta',
                                               'periodo_anio', 'periodo_mes')
               or (coalesce(e ->> 'campo', '') ~ '^const:' and length(e ->> 'campo') <= 46 and (e ->> 'campo') !~ '[[:cntrl:]]'))
       or length(coalesce(e ->> 'titulo', '')) not between 1 and 60 then
      raise exception 'Columna fija no válida: %', e using errcode = '22023';
    end if;
  end loop;
  if not nomina.plantilla_columnas_valida(n.columnas) then
    raise exception 'La plantilla de columnas no es válida' using errcode = '22023';
  end if;
  if v_id is not null then
    select encode(sha256(convert_to(to_jsonb(x)::text, 'UTF8')), 'hex') into v_antes from nomina.perfil_export x where x.tenant_id = s.tenant and x.id = v_id;
  end if;
  if v_id is null then
    insert into nomina.perfil_export (tenant_id, nombre, plantilla_origen, formato, separador, decimal_sep, codificacion, con_cabecera,
                                      filas, columnas_fijas, conceptos, titulos_largo, verificado, notas, activo,
                                      columnas, fecha_formato, fin_linea, comillas, decimales, fila_totales)
    values (s.tenant, btrim(n.nombre), coalesce(n.plantilla_origen, 'generico'), coalesce(n.formato, 'ambos'), coalesce(n.separador, ';'),
            coalesce(n.decimal_sep, ','), coalesce(n.codificacion, 'utf-8-bom'), coalesce(n.con_cabecera, true),
            coalesce(n.filas, 'por_empleado'), coalesce(n.columnas_fijas, '[]'::jsonb), coalesce(n.conceptos, '[]'::jsonb),
            coalesce(n.titulos_largo, '{"concepto": "Código concepto", "descripcion": "Concepto", "cantidad": "Cantidad"}'::jsonb),
            coalesce(n.verificado, false), n.notas, coalesce(n.activo, true),
            n.columnas, coalesce(n.fecha_formato, 'iso'), coalesce(n.fin_linea, 'crlf'), coalesce(n.comillas, 'cuando_necesario'), n.decimales,
            coalesce(n.fila_totales, false))
    returning id into v_id;
  else
    update nomina.perfil_export set nombre = btrim(n.nombre), plantilla_origen = coalesce(n.plantilla_origen, 'generico'),
           formato = coalesce(n.formato, 'ambos'), separador = coalesce(n.separador, ';'), decimal_sep = coalesce(n.decimal_sep, ','),
           codificacion = coalesce(n.codificacion, 'utf-8-bom'), con_cabecera = coalesce(n.con_cabecera, true),
           filas = coalesce(n.filas, 'por_empleado'), columnas_fijas = coalesce(n.columnas_fijas, '[]'::jsonb),
           conceptos = coalesce(n.conceptos, '[]'::jsonb),
           titulos_largo = coalesce(n.titulos_largo, '{"concepto": "Código concepto", "descripcion": "Concepto", "cantidad": "Cantidad"}'::jsonb),
           verificado = coalesce(n.verificado, false), notas = n.notas, activo = coalesce(n.activo, true),
           columnas = n.columnas, fecha_formato = coalesce(n.fecha_formato, 'iso'), fin_linea = coalesce(n.fin_linea, 'crlf'),
           comillas = coalesce(n.comillas, 'cuando_necesario'), decimales = n.decimales, fila_totales = coalesce(n.fila_totales, false)
     where tenant_id = s.tenant and id = v_id;
    if not found then
      raise exception 'El perfil no existe en el cliente' using errcode = '42501';
    end if;
  end if;
  -- Rastro de cada cambio de perfil: quién, cuál y la huella del contenido antes y después (no el contenido, que puede llevar códigos de la gestoría).
  select encode(sha256(convert_to(to_jsonb(x)::text, 'UTF8')), 'hex') into v_despues from nomina.perfil_export x where x.tenant_id = s.tenant and x.id = v_id;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'nomina.perfil_guardar', 'nomina.perfil_export/' || v_id::text,
    case when v_antes is null then null else jsonb_build_object('huella', v_antes)::text end,
    jsonb_build_object('huella', v_despues, 'nombre', btrim(n.nombre), 'origen', coalesce(n.plantilla_origen, 'generico'), 'activo', coalesce(n.activo, true),
                       'verificado_por_el_cliente', coalesce(n.verificado, false))::text);
  return v_id;
end
$$;

create or replace view api.nomina_perfiles with (security_invoker = true) as
  select id, nombre, plantilla_origen, formato, separador, decimal_sep, codificacion, con_cabecera, filas, columnas_fijas, conceptos,
         titulos_largo, verificado, notas, activo, verificacion, columnas, fecha_formato, fin_linea, comillas, decimales, fila_totales
    from nomina.perfil_export;

revoke all on function nomina.plantilla_columnas_valida(jsonb) from public, anon, authenticated, service_role;
grant execute on function nomina.plantilla_columnas_valida(jsonb) to authenticated;
revoke all on function api.nomina_guardar_perfil(jsonb) from public, anon, authenticated, service_role;
grant execute on function api.nomina_guardar_perfil(jsonb) to authenticated;
