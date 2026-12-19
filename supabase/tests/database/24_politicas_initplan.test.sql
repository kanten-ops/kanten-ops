-- Vigilancia del aviso «auth_rls_initplan» del asesor de Supabase (lint 0003): ninguna política propia llama a auth.uid(), auth.jwt() o auth.role()
-- sin envolverla en (select ...), porque así se evalúa fila a fila. La migración 20270115000100 envolvió las 39 que había; una política nueva
-- que vuelva a llamarlas sin envolver hace fallar esta prueba. Sin fixtures: lee solo el catálogo.
begin;
select no_plan();
select is((select count(*) from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname not in ('pg_catalog', 'information_schema', 'auth', 'storage', 'extensions')
              and (coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') ~* '(?<!select )auth\.(uid|jwt|role)\(\)'
                or coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') ~* '(?<!select )auth\.(uid|jwt|role)\(\)')),
  0::bigint, 'ninguna política llama a auth.uid(), auth.jwt() o auth.role() sin envolver en select');
select is((select string_agg(n.nspname || '.' || c.relname || ':' || pol.polname, ', ' order by n.nspname || c.relname || pol.polname)
             from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname not in ('pg_catalog', 'information_schema', 'auth', 'storage', 'extensions')
              and (coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') ~* '(?<!select )auth\.(uid|jwt|role)\(\)'
                or coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') ~* '(?<!select )auth\.(uid|jwt|role)\(\)')), null,
  'y si alguna lo hace, aquí se ve cuál');
select * from finish();
rollback;
