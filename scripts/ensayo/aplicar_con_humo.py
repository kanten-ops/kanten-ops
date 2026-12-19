#!/usr/bin/env python3
"""Aplica al proyecto de ensayo las migraciones que faltan, una a una, con su prueba de humo de solo lectura.

Uso:  python3 scripts/ensayo/aplicar_con_humo.py comparar     # lista las migraciones del repositorio que no están aplicadas
      python3 scripts/ensayo/aplicar_con_humo.py aplicar [hasta_version]   # aplica en orden y comprueba cada una

Para cada migración, la prueba de humo deduce del propio archivo lo que debe existir al terminar (esquemas, tablas y
funciones que crea y que no borra ella misma ni una posterior) y comprueba en el catálogo que existe, que cada tabla
nueva tiene RLS activa y que las funciones de los esquemas api y de negocio están presentes. Si algo falla, se detiene
sin parchear: la API ejecuta cada migración de forma atómica, de modo que una migración que falla no deja restos.
Solo para el proyecto de ensayo (datos ficticios). Nunca imprime secretos."""
import glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from api import REF, sql

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
NOMBRE_ENSAYO = "opskron-ensayo"


def migraciones():
    for f in sorted(glob.glob(os.path.join(RAIZ, "supabase", "migrations", "*.sql"))):
        n = os.path.basename(f)[:-4]
        v, _, nom = n.partition("_")
        yield v, nom, f


def aplicadas():
    c, b = sql("select version from supabase_migrations.schema_migrations")
    if c != "201":
        sys.exit("No se pudo leer el historial: " + b[:200])
    return {r["version"] for r in json.loads(b)}


def esperado_tras(texto):
    """Devuelve la secuencia de eventos (tipo, esquema, nombre, alta) en el orden del archivo."""
    t = re.sub(r"--[^\n]*", "", texto)
    ev = []
    pat = re.compile(
        r"(?is)\b(create\s+(?:or\s+replace\s+)?(schema|table|function|view)\s+(?:if\s+not\s+exists\s+)?(?:([a-z_0-9]+)\.)?([a-z_0-9]+)"
        r"|drop\s+(schema|table|function|view)\s+(?:if\s+exists\s+)?(?:([a-z_0-9]+)\.)?([a-z_0-9]+))")
    for m in pat.finditer(t):
        if m.group(1).lower().startswith("create"):
            kind, sch, nom = m.group(2).lower(), m.group(3), m.group(4)
            if kind == "schema":
                sch, nom = nom, None
            ev.append((kind, sch, nom, True))
        else:
            kind, sch, nom = m.group(5).lower(), m.group(6), m.group(7)
            if kind == "schema":
                sch, nom = nom, None
            ev.append((kind, sch, nom, False))
    return ev


def humo(version, texto):
    """Prueba de humo de solo lectura de una migración. Devuelve la lista de fallos."""
    vivos = {}
    for kind, sch, nom, alta in esperado_tras(texto):
        if sch is None:
            continue
        clave = (kind, sch, nom)
        if alta:
            vivos[clave] = True
        else:
            vivos.pop(clave, None)
    esquemas = sorted({s for (k, s, n) in vivos if k == "schema"} | {s for (k, s, n) in vivos})
    tablas = sorted((s, n) for (k, s, n) in vivos if k == "table")
    funciones = sorted((s, n) for (k, s, n) in vivos if k == "function")
    fallos = []

    def uno(consulta):
        c, b = sql(consulta)
        if c != "201":
            fallos.append("consulta fallida: " + b[:150])
            return []
        return json.loads(b)

    en = lambda xs: "(" + ",".join("'" + x + "'" for x in xs) + ")"
    if esquemas:
        hay = {r["nspname"] for r in uno(f"select nspname from pg_namespace where nspname in {en(esquemas)}")}
        for s in esquemas:
            if s not in hay:
                fallos.append(f"falta el esquema {s}")
    if tablas:
        filas = uno("select n.nspname s, c.relname t, c.relrowsecurity rls, "
                    "(select count(*) from pg_policies p where p.schemaname=n.nspname and p.tablename=c.relname) pol "
                    "from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind in ('r','p') and "
                    "(n.nspname, c.relname) in (" + ",".join(f"('{s}','{n}')" for s, n in tablas) + ")")
        got = {(r["s"], r["t"]): r for r in filas}
        for s, n in tablas:
            r = got.get((s, n))
            if not r:
                fallos.append(f"falta la tabla {s}.{n}")
            elif not r["rls"]:
                fallos.append(f"la tabla {s}.{n} no tiene RLS activa")
    if funciones:
        filas = uno("select n.nspname s, p.proname f, count(*) k from pg_proc p join pg_namespace n on n.oid=p.pronamespace "
                    "where (n.nspname, p.proname) in (" + ",".join(f"('{s}','{n}')" for s, n in funciones) + ") group by 1,2")
        got = {(r["s"], r["f"]) for r in filas}
        for s, n in funciones:
            if (s, n) not in got:
                fallos.append(f"falta la función {s}.{n}")
    return fallos, {"esquemas": esquemas, "tablas": len(tablas), "funciones": len(funciones)}


def comparar():
    hechas = aplicadas()
    falta = [(v, n) for v, n, _ in migraciones() if v not in hechas]
    print(f"proyecto {REF}; repositorio {len(list(migraciones()))}; aplicadas {len(hechas)}; faltan {len(falta)}")
    for v, n in falta:
        print("  falta", v, n)


def confirmar_proyecto():
    from api import get
    c, b = get("")
    try:
        nombre = json.loads(b).get("name")
    except Exception:
        nombre = None
    if c != "200" or nombre != NOMBRE_ENSAYO:
        sys.exit(f"El proyecto {REF} no se llama {NOMBRE_ENSAYO} (HTTP {c}, nombre {nombre}): no se aplica nada.")
    print("proyecto confirmado por nombre:", nombre, REF)


def aplicar(hasta=None):
    confirmar_proyecto()
    hechas = aplicadas()
    for v, nom, f in migraciones():
        if v in hechas or (hasta and v > hasta):
            continue
        texto = open(f, encoding="utf-8").read()
        c, b = sql(texto, 300)
        if c != "201":
            print(f"FALLA la migración {v}_{nom}: HTTP {c} {b[:600]}")
            sys.exit(1)
        c2, b2 = sql(f"insert into supabase_migrations.schema_migrations(version,name) values ('{v}','{nom}') on conflict do nothing")
        if c2 != "201":
            print("Aplicada pero no se pudo registrar en el historial:", b2[:200]); sys.exit(1)
        fallos, resumen = humo(v, texto)
        print(f"{v}_{nom}: aplicada; humo {'OK' if not fallos else 'FALLA'}; {resumen}")
        if fallos:
            for x in fallos:
                print("   -", x)
            sys.exit(2)


if __name__ == "__main__":
    ar = sys.argv[1:]
    if ar[:1] == ["comparar"]:
        comparar()
    elif ar[:1] == ["aplicar"]:
        aplicar(ar[1] if len(ar) > 1 else None)
    else:
        print(__doc__)
