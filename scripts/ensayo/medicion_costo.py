#!/usr/bin/env python3
"""Mide en el proyecto de ENSAYO (datos ficticios) lo que cuesta cada evento y cuánto tardan las lecturas principales.

Solo lee. No escribe, no borra y no cambia nada. Imprime: tamaño medio por evento del libro y de sus tablas asociadas, tiempos de
las funciones de lectura que alimentan los paneles (mediana de cinco ejecuciones, con el rol del administrador y RLS vigente) y
los índices de las tablas que más crecen. Es una medición de COSTE UNITARIO sobre los datos sembrados; no sustituye a una prueba
de carga con concurrencia."""
import json, os, re, statistics, sys

sys.path.insert(0, os.path.dirname(__file__))
from api import get, sql

TENANT = "4e2956b4-f051-4682-8d99-5367c1841507"
ADMIN = "b325d5cf-3907-438c-83d5-dfa5e38ddb01"


def leer(consulta):
    c, b = sql(consulta)
    if c != "201":
        raise SystemExit(f"falló ({c}): {b[:400]}")
    return json.loads(b)


def tiempo(llamada, veces=5):
    """Mediana en milisegundos de EXPLAIN ANALYZE de una llamada, con el rol authenticated y el token del administrador."""
    ms = []
    for _ in range(veces):
        t = (f"select set_config('request.jwt.claims', jsonb_build_object('sub','{ADMIN}','role','authenticated','aal','aal2',"
             f"'exp',extract(epoch from now())::bigint+3600,'ops_tenant_id','{TENANT}','ops_rol','admin_tenant','ops_sedes','[]'::jsonb)::text, true);"
             f" set local role authenticated; explain (analyze, timing off, summary on) select {llamada};")
        c, b = sql(t)
        if c != "201":
            return None, b[:200]
        m = re.search(r"Execution Time: ([0-9.]+) ms", b)
        if m:
            ms.append(float(m.group(1)))
    return (round(statistics.median(ms), 1) if ms else None), None


def main():
    ev = leer("select (select count(*) from ledger.evento_clave where tenant_id='%s') n" % TENANT)[0]["n"]
    tam = leer("select pg_total_relation_size('ledger.evento_202612') a, pg_total_relation_size('fich.verificacion') b, pg_total_relation_size('ledger.evento_clave') c, pg_database_size(current_database()) bd")[0]
    por_evento = (tam["a"] + tam["b"] + tam["c"]) / max(ev, 1)
    print(f"eventos del libro en la empresa de ejemplo: {ev}")
    print(f"bytes por evento (libro + verificación + clave de cadena): {por_evento:.0f}")
    print(f"tamaño de la base: {tam['bd'] / 1e6:.1f} MB")
    for nombre, llamada in [("mi_perfil", "api.mi_perfil()"),
                            ("panel_resumen 30 días", "api.panel_resumen(date '2026-11-20', date '2026-12-19', null)"),
                            ("horas_informe 30 días con detalle", "api.horas_informe(date '2026-11-20', date '2026-12-19', null, null, null, true)")]:
        m, err = tiempo(llamada)
        print(f"{nombre}: {m} ms (mediana)" if m is not None else f"{nombre}: sin medir ({err})")
    print("índices de las tablas que más crecen:")
    for r in leer("select tablename, indexname from pg_indexes where tablename in ('evento_202612','verificacion','evento_clave') order by 1,2"):
        print("  ", r["tablename"], r["indexname"])
    c, b = get("/billing/addons")
    try:
        d = json.loads(b)
        print("complementos de cálculo del proyecto:", json.dumps(d.get("selected_addons", d), ensure_ascii=False)[:500])
    except Exception:
        print("complementos de cálculo: no se pudieron leer", c)


if __name__ == "__main__":
    main()
