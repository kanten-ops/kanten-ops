-- El servicio alojado de Supabase usa pg-safeupdate: un UPDATE o DELETE sin WHERE dentro de una función falla allí con 21000 y en
-- el Postgres local no. Esta prueba revisa el código FINAL de todas las funciones y disparadores propios (tras todas las
-- migraciones) y falla si alguno tiene una sentencia sin WHERE. Complementa scripts/comprobar-sin-where.mjs, que revisa las
-- migraciones. Es una comprobación de texto: el WHERE de una subconsulta entre paréntesis no se cuenta como el de la sentencia.
begin;
select no_plan();

create function pg_temp.sin_where() returns table (funcion text, sentencia text) language plpgsql as $$
declare
  f record;
  s text;
  m text[];
  st text;
  plano text;
begin
  for f in
    select n.nspname || '.' || p.proname as nombre, p.prosrc
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('api', 'app', 'core', 'ledger', 'fich', 'plataforma', 'cobro', 'dispositivos', 'horario', 'ron', 'pausas', 'equipo',
                         'nomina', 'asistente', 'avisos', 'conocimiento', 'activos', 'rondas', 'visitas', 'acceso', 'altas', 'horas', 'grupo', 'privacidad', 'gracia')
       and p.prolang = (select oid from pg_language where lanname = 'plpgsql')
  loop
    s := regexp_replace(regexp_replace(f.prosrc, '/\*.*?\*/', ' ', 'g'), '--[^\n]*', ' ', 'g');
    s := regexp_replace(s, '''(?:[^'']|'''')*''', '''''', 'g');
    for m in select regexp_matches(s, '(?:^|[;\s(])((?:update\s+(?:only\s+)?[\w."]+(?:\s+(?:as\s+)?\w+)?\s+set|delete\s+from\s+(?:only\s+)?[\w."]+)[^;]*)', 'gi') loop
      st := regexp_replace(m[1], '\s+', ' ', 'g');
      plano := st;
      for i in 1..20 loop
        exit when plano !~ '\([^()]*\)';
        plano := regexp_replace(plano, '\([^()]*\)', ' ', 'g');
      end loop;
      if plano !~* '\mwhere\M' then
        funcion := f.nombre; sentencia := left(st, 120); return next;
      end if;
    end loop;
  end loop;
end $$;

select is((select count(*) from pg_temp.sin_where()), 0::bigint, 'ninguna función ni disparador tiene UPDATE o DELETE sin WHERE');
select is((select coalesce(string_agg(funcion, ', '), '') from pg_temp.sin_where()), '', 'y si alguno falla, aquí se ve cuál');
-- La comprobación detecta el defecto: una función de prueba sin WHERE aparece.
create function pg_temp.mala() returns void language plpgsql as $$ begin update cobro.politica_gratis set dias_aviso = dias_aviso; end $$;
select is((select count(*) from pg_temp.sin_where()), 0::bigint, 'las funciones temporales no cuentan (solo los esquemas propios)');
create function cobro.zz_mala() returns void language plpgsql as $$ begin update cobro.politica_gratis set dias_aviso = dias_aviso; end $$;
select is((select count(*) from pg_temp.sin_where() where funcion = 'cobro.zz_mala'), 1::bigint, 'una función con UPDATE sin WHERE se detecta');
create or replace function cobro.zz_mala() returns void language plpgsql as $$ begin update cobro.politica_gratis set dias_aviso = dias_aviso where id; end $$;
select is((select count(*) from pg_temp.sin_where() where funcion = 'cobro.zz_mala'), 0::bigint, 'y con WHERE deja de detectarse');
create or replace function cobro.zz_mala() returns void language plpgsql as $$ begin delete from cobro.politica_gratis; end $$;
select is((select count(*) from pg_temp.sin_where() where funcion = 'cobro.zz_mala'), 1::bigint, 'un DELETE sin WHERE también');

select * from finish();
rollback;
