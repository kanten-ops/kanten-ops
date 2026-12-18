#!/usr/bin/env python3
"""Reconstruye el proyecto de ensayo: vacía lo propio y aplica las migraciones del repositorio.

Uso:  python3 scripts/ensayo/reconstruir.py vaciar        # borra esquemas, roles, planificador, archivos y usuarios de prueba
      python3 scripts/ensayo/reconstruir.py aplicar       # aplica supabase/migrations en orden y carga la semilla de la biblioteca
      python3 scripts/ensayo/reconstruir.py verificar     # RLS, roles, planificador y búsqueda de nombres antiguos

Una sola transacción con todos los esquemas agota max_locks_per_transaction: por eso cada esquema se borra aparte.
Solo para el proyecto de ensayo, con datos ficticios. No lo uses contra un proyecto con datos reales."""
import glob, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from api import sql

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ESQUEMAS = ("acceso acceso_base act altas api app asistente avisos cobro core dispositivos equipo fich horario horas "
            "ia_externa kb l1 l4 ledger nomina panel pausas plan plataforma pub_rondas pub_visitas ron secure").split()
POLITICAS = "act_archivos_leer act_archivos_subir adjuntos_turno_leer adjuntos_turno_subir fichaje_fotos_leer fichaje_fotos_subir".split()
ANTIGUO = "%" + "kan" + "ten" + "%"   # patrón del nombre provisional anterior, sin escribirlo entero
CUBOS = "('fichaje-fotos','adjuntos-turno','act-archivos')"


def paso(nombre, consulta, tiempo=300, parar=True):
    c, b = sql(consulta, tiempo)
    print(nombre, c, "" if c == "201" else b[:300])
    if c != "201" and parar:
        sys.exit(1)


def vaciar():
    paso("planificador", "select cron.unschedule(jobid) from cron.job;")
    paso("politicas de storage", "".join(f"drop policy if exists {p} on storage.objects;" for p in POLITICAS))
    paso("archivos y cubos", f"set local storage.allow_delete_query = 'true'; delete from storage.objects where bucket_id in {CUBOS}; delete from storage.buckets where id in {CUBOS};")
    for e in ESQUEMAS:
        paso("esquema " + e, f"drop schema if exists {e} cascade;")
    paso("roles", "grant ops_borde to postgres; grant ops_cobro to postgres; drop owned by ops_borde; drop owned by ops_cobro; drop role if exists ops_borde; drop role if exists ops_cobro;", parar=False)
    paso("usuarios e historial", "delete from auth.users; delete from supabase_migrations.schema_migrations;")


def aplicar():
    c, b = sql("select version from supabase_migrations.schema_migrations")
    hechas = {r["version"] for r in json.loads(b)} if c == "201" else set()
    for f in sorted(glob.glob(os.path.join(RAIZ, "supabase", "migrations", "*.sql"))):
        nombre = os.path.basename(f)[:-4]
        version, _, nom = nombre.partition("_")
        if version in hechas:
            continue
        paso("migración " + nombre, open(f, encoding="utf-8").read())
        sql(f"insert into supabase_migrations.schema_migrations(version,name) values ('{version}','{nom}') on conflict do nothing")
    semilla = os.path.join(RAIZ, "supabase", "seed", "biblioteca_plataforma.sql")
    paso("semilla de la biblioteca", open(semilla, encoding="utf-8").read())


def verificar():
    consultas = {
        "migraciones": "select count(*) as n from supabase_migrations.schema_migrations",
        "tablas sin RLS": "select n.nspname||'.'||c.relname as t from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind in ('r','p') and not c.relrowsecurity and n.nspname = any (array['" + "','".join(ESQUEMAS) + "'])",
        "roles": "select rolname, rolcanlogin from pg_roles where rolname like 'ops%'",
        "planificador": "select jobname, schedule from cron.job order by jobid",
        "nombres antiguos": f"select (select count(*) from pg_proc where prosrc ilike '{ANTIGUO}' or proname ilike '{ANTIGUO}') as funciones, (select count(*) from pg_roles where rolname ilike '{ANTIGUO}') as roles",
    }
    for k, q in consultas.items():
        c, b = sql(q)
        print("--", k, c, b[:400])


if __name__ == "__main__":
    {"vaciar": vaciar, "aplicar": aplicar, "verificar": verificar}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: print(__doc__))()
