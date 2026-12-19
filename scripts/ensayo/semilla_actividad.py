#!/usr/bin/env python3
"""Siembra actividad sintética de siete semanas en la empresa de ejemplo del proyecto de ENSAYO (solo datos ficticios).

Qué siembra, para la «Empresa de ejemplo OpskrOn» (sedes Centro Madrid y Las Palmas, 12 personas ya existentes), desde el primer día del
mes anterior hasta hoy (así el mes anterior queda completo para cerrarlo; los paneles piden 30 días):
  base          coordenadas ficticias de las dos sedes, ficha y configuración de nómina, saldos de ausencia, cinco clientes y cinco servicios
                con tarifa (por hora o fija al mes) y coste por hora de cada persona, y cuatro terminales móviles de ejemplo, uno sin contacto
                en 24 horas.
  turnos        un cuadrante publicado por sede hasta unos días después de hoy, con cada turno asignado a un servicio (salvo los de
                administración y despacho, que quedan sin servicio a propósito para que la rentabilidad enseñe esa alerta).
  ausencias     cuatro ausencias aprobadas (vacaciones y permiso retribuido); dos están en vigor hoy.
  fichajes      entradas, salidas y pausas pagadas y no pagadas con pequeñas desviaciones sobre el turno, retrasos, jornadas sin salida, un
                turno sin ningún fichaje y dos dobles toques de entrada. Quedan personas con la jornada abierta ahora mismo.
  incidencias   evaluación de pausas e incidencias a las horas pasadas en que la habría hecho el servidor, correcciones de salida que propone
                la supervisión y aprueba la administración, y resolución de lo antiguo. Lo de los últimos días queda abierto.
  rentabilidad  facturado del mes anterior por servicio, calculado a partir del propio informe de horas (un servicio queda sin facturar).
  nomina        cierre del periodo de nómina del mes anterior con sus horas congeladas, cierre de su informe de horas por sede y un periodo
                abierto para el mes en curso.
  rondas        una ruta de cuatro puntos por sede y las rondas de hoy: completadas, en curso, incompleta y una sin empezar que abre alerta.
  verificar     solo lee: imprime las cifras que alimentan el panel, la rentabilidad, los informes, la nómina y la API pública.

Cómo se ejecuta (desde la raíz del repositorio; en la sesión de la nube el proxy ya autentica la API de gestión de Supabase):
  python3 scripts/ensayo/semilla_actividad.py                 # todas las fases, en orden (unos 2 minutos)
  python3 scripts/ensayo/semilla_actividad.py --fases base turnos
  python3 scripts/ensayo/semilla_actividad.py --en-seco       # cada paso se ejecuta y se revierte; no queda nada
  python3 scripts/ensayo/semilla_actividad.py --hoy 2026-12-19 --desde 2026-11-01

Cómo está hecha. No escribe nunca hashes ni eventos a mano. Los fichajes entran por fich.fichar_interno, la función del servidor que
verifica política, método y pausas y llama a ledger.ingerir, que calcula el hash encadenado; los turnos, ausencias, horas, nómina y
rondas, por las funciones api.* con el token simulado del rol que corresponde (administración, supervisión o la propia persona), y las
incidencias, por pausas.evaluar con la hora pasada. Lo único que se escribe en tablas es la lista de terminales, porque no hay función de
alta sin un aparato real.

Idempotente. Los identificadores de eventos, rutas, puntos, rondas y lecturas salen de una semilla fija, y para lo demás se comprueba antes
si el dato ya existe (turnos, ausencias, saldos, clientes, servicios, tarifas, costes, facturado, periodos, correcciones). Ejecutarla dos
veces no duplica nada. Hay dos reglas para repetirla: «hoy» puede avanzar, pero hay que mantener el mismo --desde (el número de orden de
cada evento en la cadena de su aparato depende del primer día), y las horas pasadas que ya evaluó pausas.evaluar no se vuelven a evaluar, porque
reevaluar el pasado cierra por error las incidencias posteriores (la fase lo evita sola).

Cómo reconocer lo sembrado. Los eventos del libro llevan la razón de confianza «semilla_actividad_sintetica» en trust_reasons; los turnos,
clientes, servicios, rutas y puntos llevan «semilla» en la nota o el nombre, los códigos de cliente y servicio empiezan por SEM-, los
terminales terminan en «(semilla)» y las referencias de factura empiezan por SEM-F.

Límites conocidos. La API de rondas fecha las lecturas con la hora del servidor y solo admite horas declaradas de las últimas 12 horas, así
que solo hay rondas de hoy. La evaluación de incidencias deja en la cola de avisos (avisos.cola) un correo por incidencia a las cuentas de
prueba con dominio .test; nada los envía. Tras una jornada sin salida el servidor no sabe cerrar las pausas de la jornada siguiente, y por
eso esa jornada no lleva pausas.

SOLO vale para el proyecto de ensayo `opskron-ensayo` y para la empresa de ejemplo indicada: comprueba el nombre del proyecto y de la
empresa y que las 12 personas tengan las sedes y roles esperados, y se niega a seguir si algo no coincide. No borra nada, no cambia el
esquema y nunca imprime secretos."""
import argparse, datetime as dt, hashlib, json, os, random, sys, uuid
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(__file__))
from api import REF, get, sql

NOMBRE_PROYECTO = "opskron-ensayo"
TENANT = "4e2956b4-f051-4682-8d99-5367c1841507"
NOMBRE_TENANT = "Empresa de ejemplo OpskrOn"
MARCA = "semilla_actividad_sintetica"
NOTA = "Semilla sintética de actividad del ensayo"
FASES = ["base", "turnos", "ausencias", "fichajes", "incidencias", "rentabilidad", "nomina", "rondas", "verificar"]
EN_SECO = False
UTC = dt.timezone.utc
TZ = {"mad": ZoneInfo("Europe/Madrid"), "lp": ZoneInfo("Atlantic/Canary")}


# ---------------------------------------------------------------------------------------------------------------------
# Acceso a la base

class Fallo(Exception):
    pass


def ejecutar(texto, tiempo=300, clave=""):
    """Ejecuta un guion como una sola transacción. En seco lo revierte al final. Devuelve las filas del último select."""
    if EN_SECO:
        texto += "\n;do $r$ begin raise exception 'REVERTIDO_EN_SECO'; end $r$;"
    c, b = sql(texto, tiempo)
    if EN_SECO and "REVERTIDO_EN_SECO" in b:
        return None
    if c != "201":
        raise Fallo(f"{clave or 'consulta'} falló (HTTP {c}): {b[:1500]}")
    return json.loads(b)


def leer(texto):
    c, b = sql(texto)
    if c != "201":
        raise Fallo(f"lectura falló (HTTP {c}): {b[:800]}")
    return json.loads(b)


def lit(x):
    """Literal SQL seguro para texto."""
    return "'" + str(x).replace("'", "''") + "'"


def js(x):
    """Literal jsonb en dólares: el contenido son datos generados aquí, sin comillas dólar."""
    t = json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    assert "$js$" not in t
    return f"$js${t}$js$::jsonb"


def claims(usuario, rol, sedes=(), aal="aal2", como_usuario=False):
    """Fija el token de la sesión. Con como_usuario además baja al rol authenticated, de modo que rige RLS igual que en la aplicación."""
    return ("select set_config('request.jwt.claims', jsonb_build_object('sub'," + lit(usuario) + ",'role','authenticated','aal'," + lit(aal)
            + ",'exp',extract(epoch from now())::bigint+3600,'ops_tenant_id'," + lit(TENANT) + ",'ops_rol'," + lit(rol)
            + ",'ops_sedes'," + lit(json.dumps(list(sedes))) + "::jsonb)::text, true);" + (" set local role authenticated;" if como_usuario else ""))


def uid(*partes):
    """Identificador determinista de la semilla."""
    return str(uuid.UUID(hashlib.md5(("semilla-actividad:" + ":".join(map(str, partes))).encode()).hexdigest()))


# ---------------------------------------------------------------------------------------------------------------------
# Comprobaciones de seguridad y contexto

class Ctx:
    pass


def preparar(args):
    c, b = get("")
    nombre = json.loads(b).get("name") if c == "200" else None
    if nombre != NOMBRE_PROYECTO:
        sys.exit(f"El proyecto {REF} no se llama {NOMBRE_PROYECTO} (HTTP {c}, nombre {nombre}): no se escribe nada.")
    f = leer(f"select nombre from core.tenant where id = {lit(TENANT)}")
    if not f or f[0]["nombre"] != NOMBRE_TENANT:
        sys.exit(f"La empresa {TENANT} no se llama «{NOMBRE_TENANT}»: no se escribe nada.")
    x = Ctx()
    x.sedes = {r["nombre"]: r for r in leer(f"select id, nombre, zona_horaria, latitud, longitud from core.sede where tenant_id = {lit(TENANT)} order by creado_en")}
    mad = [s for n, s in x.sedes.items() if "Madrid" in n]
    lp = [s for n, s in x.sedes.items() if "Las Palmas" in n]
    if len(mad) != 1 or len(lp) != 1:
        sys.exit("No encuentro las sedes Centro Madrid y Las Palmas: no se escribe nada.")
    x.sede = {"mad": mad[0]["id"], "lp": lp[0]["id"]}
    filas = leer("select t.worker_ref, t.sede_id, t.user_id, r.rol, r.sedes from core.trabajador t "
                 "left join core.rol_usuario r on r.tenant_id = t.tenant_id and r.user_id = t.user_id "
                 f"where t.tenant_id = {lit(TENANT)} order by t.creado_en, t.id")
    if len(filas) != 12:
        sys.exit(f"Se esperaban 12 personas y hay {len(filas)}: no se escribe nada.")
    esperado = [("mad", "supervisor"), ("lp", "supervisor"), ("mad", "dispatcher"), ("mad", "operario"), ("mad", "operario"), ("lp", "operario"),
                ("lp", "operario"), ("mad", "admin_tenant"), ("mad", None), ("mad", None), ("lp", None), ("lp", None)]
    x.pers = []
    for i, (f, (sd, rol)) in enumerate(zip(filas, esperado)):
        if f["sede_id"] != x.sede[sd] or f["rol"] != rol:
            sys.exit(f"La persona {i} no es la esperada (sede/rol): no se escribe nada.")
        x.pers.append({"i": i, "w": f["worker_ref"], "sede": sd, "sede_id": f["sede_id"], "user": f["user_id"], "rol": rol, "sedes": f["sedes"] or []})
    a = leer(f"select user_id from core.rol_usuario where tenant_id = {lit(TENANT)} and rol = 'admin_tenant' and user_id not in "
             f"(select user_id from core.trabajador where tenant_id = {lit(TENANT)} and user_id is not null)")
    if len(a) != 1:
        sys.exit("No encuentro la administración titular sin ficha de trabajador: no se escribe nada.")
    x.admin = a[0]["user_id"]
    x.sup = {"mad": x.pers[0]["user"], "lp": x.pers[1]["user"]}
    x.admin2 = x.pers[7]["user"]
    ahora = leer("select clock_timestamp() at time zone 'UTC' as a, (clock_timestamp() at time zone 'Europe/Madrid')::date as d")[0]
    x.ahora = dt.datetime.fromisoformat(ahora["a"]).replace(tzinfo=UTC)
    x.hoy = dt.date.fromisoformat(args.hoy) if args.hoy else dt.date.fromisoformat(ahora["d"])
    x.inicio = dt.date.fromisoformat(args.desde) if args.desde else (x.hoy.replace(day=1) - dt.timedelta(days=1)).replace(day=1)
    x.fin = min(x.inicio + dt.timedelta(days=61), x.hoy + dt.timedelta(days=12))
    x.mes_ant = (x.inicio, (x.hoy.replace(day=1) - dt.timedelta(days=1)))
    plan(x)
    return x


# ---------------------------------------------------------------------------------------------------------------------
# El plan: quién trabaja cuándo, en qué servicio y con qué desviaciones. Todo determinista.

def azar(*k):
    return random.Random("semilla-actividad|" + "|".join(map(str, k)))


# (días de la semana 0=lunes, entrada local, salida local)
PATRON = {
    0: ({0, 1, 2, 3, 4}, "08:00", "16:00"), 1: ({0, 1, 2, 3, 4}, "08:00", "16:00"), 2: ({0, 1, 2, 3, 4}, "09:00", "17:00"),
    3: ({0, 1, 2, 3, 4}, "07:00", "13:00"), 4: ({1, 2, 3, 4, 5}, "14:00", "22:00"), 5: ({0, 1, 2, 3, 4}, "06:00", "14:00"),
    6: ({2, 3, 4, 5, 6}, "12:00", "20:00"), 7: ({0, 1, 2, 3, 4}, "09:00", "15:00"), 8: ({0, 1, 2, 3, 4}, "08:00", "14:00"),
    9: ({0, 1, 2, 3, 4}, "10:00", "16:00"), 10: ({0, 1, 2, 3, 4}, "08:00", "14:00"), 11: ({0, 1, 2, 3, 4}, "14:00", "20:00"),
}
FESTIVOS = {"mad": {(11, 9), (12, 8), (12, 25), (1, 1)}, "lp": {(12, 8), (12, 25), (1, 1)}}

# Clientes y servicios ficticios. Código SEM-xxx; sede; horas contratadas al mes; tarifa (tipo, importe); costes por hora de las personas.
CLIENTES = [("SEM-C1", "Torre Alameda Oficinas S.L. (ficticio)"), ("SEM-C2", "Comunidad Residencial Los Pinos (ficticio)"),
            ("SEM-C3", "Clínica Dental Sol (ficticio)"), ("SEM-C4", "Almacenes Puerto Canario S.A. (ficticio)"), ("SEM-C5", "Hotel Playa Sur (ficticio)")]
SERVICIOS = {
    "SEM-S101": dict(cliente="SEM-C1", sede="mad", nombre="Limpieza diaria de oficinas", horas=270, tarifa=("hora", 19.80)),
    "SEM-S102": dict(cliente="SEM-C2", sede="mad", nombre="Mantenimiento de zonas comunes", horas=220, tarifa=("fijo_mensual", 3950.00)),
    "SEM-S103": dict(cliente="SEM-C3", sede="mad", nombre="Limpieza de clínica, tardes y sábados", horas=175, tarifa=("hora", 18.60)),
    "SEM-S201": dict(cliente="SEM-C4", sede="lp", nombre="Vigilancia y rondas de almacén", horas=330, tarifa=("hora", 17.40)),
    "SEM-S202": dict(cliente="SEM-C5", sede="lp", nombre="Mantenimiento del hotel", horas=480, tarifa=("fijo_mensual", 6900.00)),
}
COSTE = {0: 18.50, 1: 17.80, 2: 15.60, 3: 12.40, 4: 12.60, 5: 13.40, 6: 13.60, 7: 21.00, 8: 12.20, 9: 12.90, 10: 12.00, 11: 12.30}
COSTE_SUBIDA = {(3, "2026-12-01"): 12.90}  # una subida de coste a mitad de periodo

# Ausencias aprobadas: (persona, categoría, desde, hasta). La decide la supervisión de la sede; las pide la administración.
AUSENCIAS = [(3, "vacaciones", "2026-11-23", "2026-11-27"), (5, "permiso_retribuido", "2026-12-02", "2026-12-03"),
             (9, "vacaciones", "2026-12-17", "2026-12-23"), (10, "permiso_retribuido", "2026-12-18", "2026-12-21")]
# Jornadas sin salida (se olvidó fichar): las antiguas se corrigen con una segunda persona; las dos últimas quedan abiertas.
OLVIDOS = [(3, "2026-11-12"), (8, "2026-11-19"), (5, "2026-11-26"), (4, "2026-12-03"), (11, "2026-12-10"), (3, "2026-12-16"), (10, "2026-12-17")]
SIN_FICHAR = [(9, "2026-11-17"), (8, "2026-12-17")]  # turno sin ningún fichaje
DUPLICADOS = [(2, "2026-12-02"), (11, "2026-11-27")]  # doble toque de entrada
REFUERZOS = [(8, "2026-12-19")]  # turnos sueltos fuera del patrón (refuerzo del sábado de hoy, que da una jornada ya cerrada en «Fichajes de hoy»)


def servicio_de(i, d):
    if i in (2, 7):
        return None
    if i == 0:
        return "SEM-S101" if d.weekday() == 4 else "SEM-S102"
    return {1: "SEM-S202", 3: "SEM-S101", 4: "SEM-S103", 5: "SEM-S201", 6: "SEM-S201", 8: "SEM-S102", 9: "SEM-S101", 10: "SEM-S202", 11: "SEM-S202"}[i]


def hora_local(d, hhmm, sd):
    h, m = map(int, hhmm.split(":"))
    return dt.datetime(d.year, d.month, d.day, h, m, tzinfo=TZ[sd]).astimezone(UTC)


def fechas(a, b):
    d = a
    while d <= b:
        yield d
        d += dt.timedelta(days=1)


def plan(x):
    aus = {}
    for (i, _cat, a, b) in AUSENCIAS:
        for d in fechas(dt.date.fromisoformat(a), dt.date.fromisoformat(b)):
            aus[(i, d)] = True
    x.aus = aus
    x.turnos, x.eventos = [], []
    sin_fichar = {(i, dt.date.fromisoformat(d)) for i, d in SIN_FICHAR}
    olvidos = {(i, dt.date.fromisoformat(d)) for i, d in OLVIDOS}
    dups = {(i, dt.date.fromisoformat(d)) for i, d in DUPLICADOS}
    x.olvidos_ev, x.tarde, x.sin_fichar_turno = [], [], []
    for p in x.pers:
        i, sd = p["i"], p["sede"]
        sin_sal_ayer = False  # tras una jornada sin salida, el servidor no sabe cerrar las pausas de la siguiente (hallazgo): ese día no se siembran pausas
        dias, ini, fin = PATRON[i]
        for d in fechas(x.inicio, x.fin):
            wd = d.weekday()
            if (wd not in dias and (i, d.isoformat()) not in REFUERZOS) or (d.month, d.day) in FESTIVOS[sd] or (i, d) in aus:
                continue
            ti, tf = hora_local(d, ini, sd), hora_local(d, fin, sd)
            x.turnos.append({"i": i, "w": p["w"], "fecha": d.isoformat(), "ini": ti.isoformat(), "fin": tf.isoformat(), "sv": servicio_de(i, d)})
            if (i, d) in sin_fichar:
                x.sin_fichar_turno.append((ti, p["i"]))
                continue
            if d > x.hoy:
                continue
            r = azar("dia", i, d.isoformat())
            u = r.random()
            eo = -r.randint(2, 12) if u < .33 else r.randint(-1, 3) if u < .70 else r.randint(4, 9) if u < .92 else r.randint(11, 24)
            u = r.random()
            so = -r.randint(20, 45) if u < .06 else r.randint(30, 75) if u < .12 else r.randint(-4, 14)
            te = ti + dt.timedelta(minutes=eo, seconds=r.randint(0, 59))
            ts = tf + dt.timedelta(minutes=so, seconds=r.randint(0, 59))
            ev = [(te, "entrada", None)]
            if (i, d) in dups:
                ev.append((te + dt.timedelta(seconds=25), "entrada", None))
            if eo > 10:
                x.tarde.append((ti, i))
            durm = (ts - te).total_seconds() / 60
            pausas = []
            con_pausas = not sin_sal_ayer
            sin_sal_ayer = (i, d) in olvidos
            if con_pausas and durm >= 330 and r.random() > 0.05:
                if durm >= 450:
                    dur = r.randint(62, 75) if r.random() < 0.05 else r.randint(30, 55)
                    pausas.append(("comida", dur, r.uniform(.42, .55)))
                else:
                    dur = r.randint(22, 28) if r.random() < 0.04 else r.randint(15, 19)
                    pausas.append(("descanso", dur, r.uniform(.42, .55)))
            if con_pausas and durm >= 330 and r.random() < 0.15:
                pausas.append(("gestion", r.randint(8, 25), r.uniform(.16, .28) if r.random() < .5 else r.uniform(.70, .80)))
            fin_prev = te
            for (m, dur, fr) in sorted(pausas, key=lambda q: q[2]):
                pi = te + dt.timedelta(minutes=durm * fr, seconds=r.randint(0, 59))
                if pi < fin_prev + dt.timedelta(minutes=5):
                    pi = fin_prev + dt.timedelta(minutes=5)
                pf = pi + dt.timedelta(minutes=dur, seconds=r.randint(0, 40))
                if pf > ts - dt.timedelta(minutes=10):
                    continue
                ev += [(pi, "pausa_inicio", m), (pf, "pausa_fin", None)]
                fin_prev = pf
            if (i, d) in olvidos:
                x.olvidos_ev.append({"i": i, "w": p["w"], "fecha": d.isoformat(), "salida_prevista": tf.isoformat(), "tras": (tf + dt.timedelta(minutes=35)).isoformat()})
            else:
                ev.append((ts, "salida", None))
            for (t, tipo, mot) in ev:
                x.eventos.append({"i": i, "w": p["w"], "t": t, "tipo": tipo, "motivo": mot})
    # Fichajes presentes ahora: se descartan los que aún no han ocurrido.
    x.eventos = [e for e in x.eventos if e["t"] <= x.ahora - dt.timedelta(seconds=30)]
    x.eventos.sort(key=lambda e: (e["t"], e["i"], e["tipo"] != "entrada"))
    cont = {}
    for e in x.eventos:
        cont[e["i"]] = cont.get(e["i"], 0) + 1
        e["ds"] = cont[e["i"]]
        e["id"] = uid("ev", e["w"], e["ds"], e["tipo"], e["t"].isoformat())


# ---------------------------------------------------------------------------------------------------------------------
# Fases

def fase_base(x):
    t = lit(TENANT)
    pasos = [claims(x.admin, "admin_tenant")]
    # Posición ficticia de las sedes (solo si no la tienen).
    for sd, (lat, lon) in {"mad": (40.4168, -3.7038), "lp": (28.1235, -15.4363)}.items():
        pasos.append(f"select api.editar_sede(s.id, s.nombre, s.zona_horaria, s.direccion, {lat}, {lon}, s.radio_geocerca_m, s.geocerca_modo) "
                     f"from core.sede s where s.tenant_id = {t} and s.id = {lit(x.sede[sd])} and s.latitud is null;")
    # Nómina: configuración (si no existe), ficha por persona (si no existe).
    pasos.append("select api.nomina_guardar_config(" + js({"tolerancia_retraso_min": 5, "descuento_retraso": "proporcional", "descuento_redondeo_min": 5,
                                                     "recargo_nocturno_pct": 25, "recargo_festivo_pct": 75, "recargo_extra_pct": 25,
                                                     "compensacion_extra_defecto": "decidir"}) + ") "
                 f"where not exists (select 1 from nomina.config c where c.tenant_id = {t});")
    fichas = [{"w": p["w"], "cod": f"SEM-E{p['i'] + 1:03d}", "centro": "Madrid" if p["sede"] == "mad" else "Las Palmas"} for p in x.pers]
    pasos.append("select api.nomina_guardar_ficha((v->>'w')::uuid, v->>'cod', v->>'centro', 'horas', null) from jsonb_array_elements(" + js(fichas) + ") v "
                 f"where not exists (select 1 from nomina.ficha f where f.tenant_id = {t} and f.worker_ref = (v->>'w')::uuid);")
    pasos.append("select api.nomina_asegurar_perfiles();")
    # Saldos de ausencia: solo lo que falte para las ausencias de la semilla.
    necesidades = {}
    for (i, cat, a, b) in AUSENCIAS:
        dias = (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days + 1
        necesidades[(x.pers[i]["w"], cat)] = necesidades.get((x.pers[i]["w"], cat), 0) + dias
    sal = [{"w": w, "cat": c, "dias": d + 2} for (w, c), d in necesidades.items()]
    pasos.append("select api.ajustar_saldo((v->>'w')::uuid, v->>'cat', (v->>'dias')::numeric, 'Saldo inicial de la semilla sintética') from jsonb_array_elements(" + js(sal) + ") v "
                 f"where not exists (select 1 from l4.ausencia_apunte a where a.tenant_id = {t} and a.worker_ref = (v->>'w')::uuid and a.categoria = v->>'cat' and a.tipo = 'devengo');")
    # Clientes y servicios. Las funciones solo crean con identificador nuevo, así que la semilla los reconoce por su código SEM-xxx.
    cli = [{"codigo": c, "nombre": n} for c, n in CLIENTES]
    pasos.append("select api.horas_guardar_cliente(null, v->>'nombre', v->>'codigo', null, " + lit(NOTA) + ", true) from jsonb_array_elements(" + js(cli) + ") v "
                 f"where not exists (select 1 from horas.cliente c where c.tenant_id = {t} and c.codigo = v->>'codigo');")
    sv = [{"cliente": d["cliente"], "sede_id": x.sede[d["sede"]], "nombre": d["nombre"], "codigo": c, "horas_mes": d["horas"],
           "vigente_desde": x.inicio.replace(day=1).isoformat()} for c, d in SERVICIOS.items()]
    pasos.append("select api.horas_guardar_servicio(jsonb_build_object('cliente_id', (select c.id from horas.cliente c where c.tenant_id = " + t + " and c.codigo = v->>'cliente'), "
                 "'sede_id', v->>'sede_id', 'nombre', v->>'nombre', 'codigo', v->>'codigo', 'horas_mes', v->'horas_mes', 'vigente_desde', v->>'vigente_desde', "
                 "'umbral_desviacion_pct', 10, 'notas', " + lit(NOTA) + ", 'activo', true)) from jsonb_array_elements(" + js(sv) + ") v "
                 f"where not exists (select 1 from horas.servicio s where s.tenant_id = {t} and s.codigo = v->>'codigo');")
    tar = [{"sv": c, "tipo": d["tarifa"][0], "imp": d["tarifa"][1], "desde": x.inicio.replace(day=1).isoformat()} for c, d in SERVICIOS.items()]
    sid = f"(select s.id from horas.servicio s where s.tenant_id = {t} and s.codigo = v->>'sv')"
    pasos.append(f"select api.horas_guardar_tarifa({sid}, v->>'tipo', (v->>'imp')::numeric, (v->>'desde')::date, 'Tarifa pactada (semilla sintética)') "
                 "from jsonb_array_elements(" + js(tar) + ") v where not exists (select 1 from horas.tarifa y where y.tenant_id = " + t + f" and y.servicio_id = {sid} "
                 "and y.vigente_desde = (v->>'desde')::date and y.tipo = v->>'tipo' and y.importe = (v->>'imp')::numeric);")
    cos = [{"w": p["w"], "c": COSTE[p["i"]], "desde": x.inicio.replace(day=1).isoformat()} for p in x.pers]
    cos += [{"w": x.pers[i]["w"], "c": c, "desde": d} for (i, d), c in COSTE_SUBIDA.items()]
    pasos.append("select api.horas_guardar_coste((v->>'w')::uuid, (v->>'c')::numeric, (v->>'desde')::date, 'Coste por hora (semilla sintética)') "
                 "from jsonb_array_elements(" + js(cos) + ") v where not exists (select 1 from horas.coste_hora y where y.tenant_id = " + t + " and y.worker_ref = (v->>'w')::uuid "
                 "and y.vigente_desde = (v->>'desde')::date and y.coste_hora = (v->>'c')::numeric);")
    pasos.append("select (select count(*) from horas.cliente where tenant_id = " + t + ") clientes, (select count(*) from horas.servicio where tenant_id = " + t + ") servicios, "
                 "(select count(*) from horas.tarifa where tenant_id = " + t + ") tarifas, (select count(*) from horas.coste_hora where tenant_id = " + t + ") costes, "
                 "(select count(*) from nomina.ficha where tenant_id = " + t + ") fichas;")
    r = ejecutar("\n".join(pasos), clave="base")
    print("  base:", r[0] if r else "(en seco)")
    fase_terminales(x)


def fase_terminales(x):
    """Terminales móviles de ejemplo. No existe función de alta sin un aparato real, así que se insertan filas (identificador y huella fijos)."""
    t = lit(TENANT)
    ahora = x.ahora
    lista = [  # persona, plataforma, nombre, último contacto
        (3, "android", "Móvil Android (semilla)", ahora - dt.timedelta(minutes=12)),
        (5, "ios", "iPhone (semilla)", ahora - dt.timedelta(hours=3)),
        (0, "android", "Móvil de supervisión (semilla)", ahora - dt.timedelta(minutes=45)),
        (6, "android", "Móvil Android (semilla)", ahora - dt.timedelta(hours=52)),
    ]
    filas = []
    for (i, plat, nom, ult) in lista:
        p = x.pers[i]
        h = hashlib.sha256(("semilla-actividad:dispositivo:" + str(i)).encode()).digest()
        spki = bytes.fromhex("3059301306072a8648ce3d020106082a8648ce3d03010703420004") + h + hashlib.sha256(h).digest()
        filas.append({"id": uid("dispositivo", i), "usuario": p["user"], "sede": p["sede_id"], "plat": plat, "nombre": nom, "pk": spki.hex(),
                      "huella": hashlib.sha256(spki).hexdigest(), "alta": (ahora - dt.timedelta(days=40)).isoformat(), "ultimo": ult.isoformat()})
    q = ("insert into dispositivos.dispositivo (id, tenant_id, tipo, sede_id, usuario_id, clave_publica, huella, estado, alta_en, ultimo_contacto_en, nombre, plataforma) "
         "select (v->>'id')::uuid, " + t + ", 'movil_personal', (v->>'sede')::uuid, (v->>'usuario')::uuid, decode(v->>'pk', 'hex'), decode(v->>'huella', 'hex'), 'activo', "
         "(v->>'alta')::timestamptz, (v->>'ultimo')::timestamptz, v->>'nombre', v->>'plat' from jsonb_array_elements(" + js(filas) + ") v "
         "on conflict (id) do update set nombre = excluded.nombre, ultimo_contacto_en = case when dispositivos.dispositivo.nombre like '%(semilla)' and dispositivos.dispositivo.estado = 'activo' "
         "then excluded.ultimo_contacto_en else dispositivos.dispositivo.ultimo_contacto_en end;\n"
         "select count(*) filter (where estado = 'activo') activos, count(*) filter (where ultimo_contacto_en < now() - interval '24 hours') sin_contacto "
         "from dispositivos.dispositivo where tenant_id = " + t + " and nombre like '%(semilla)';")
    r = ejecutar(q, clave="terminales")
    print("  terminales:", r[0] if r else "(en seco)")


def fase_turnos(x):
    t = lit(TENANT)
    fn = f"""
create function pg_temp.turnos(p_sede uuid, p_desde date, p_hasta date, p_turnos jsonb) returns jsonb language plpgsql as $f$
declare
  v_c uuid := api.asegurar_cuadrante(p_sede, p_desde, p_hasta);
  v jsonb; v_nuevos int := 0; v_pub jsonb := null; v_ver int; v_falta boolean;
begin
  for v in select * from jsonb_array_elements(p_turnos) loop
    if not exists (select 1 from l4.celda_borrador b where b.tenant_id = {t} and b.cuadrante_id = v_c
                    and b.worker_ref = (v->>'w')::uuid and b.inicio = (v->>'ini')::timestamptz) then
      perform api.poner_turno(v_c, (v->>'w')::uuid, (v->>'ini')::timestamptz, (v->>'fin')::timestamptz, null, 0, {lit(NOTA)});
      v_nuevos := v_nuevos + 1;
    end if;
  end loop;
  select max(numero) into v_ver from l4.cuadrante_version cv where cv.tenant_id = {t} and cv.cuadrante_id = v_c;
  select exists (select 1 from l4.celda_borrador b where b.tenant_id = {t} and b.cuadrante_id = v_c
                  and not exists (select 1 from l4.turno_asignado a where a.tenant_id = {t} and a.cuadrante_id = v_c and a.numero = v_ver and a.turno_ref = b.id))
    into v_falta;
  if v_ver is null or v_falta then
    v_pub := horario.publicar(v_c, null);
  end if;
  return jsonb_build_object('cuadrante', v_c, 'nuevos', v_nuevos, 'publicado', v_pub is not null);
end $f$;
"""
    for sd in ("mad", "lp"):
        lista = [{"w": q["w"], "ini": q["ini"], "fin": q["fin"]} for q in x.turnos if x.pers[q["i"]]["sede"] == sd]
        pasos = [claims(x.admin, "admin_tenant"), fn,
                 f"select pg_temp.turnos({lit(x.sede[sd])}, {lit(x.inicio.isoformat())}::date, {lit(x.fin.isoformat())}::date, {js(lista)});"]
        r = ejecutar("\n".join(pasos), clave=f"turnos {sd}")
        print(f"  turnos {sd}:", r[0]["turnos"] if r else "(en seco)", f"({len(lista)} planificados)")
    # Servicio de cada turno (los turnos ya están publicados).
    asig = [{"w": q["w"], "ini": q["ini"], "sv": q["sv"]} for q in x.turnos if q["sv"]]
    pasos = [claims(x.admin, "admin_tenant"),
             "select count(*) filter (where api.horas_asignar_turno(a.turno_ref, sv.id)) asignados from jsonb_array_elements(" + js(asig) + ") v "
             f"join horas.servicio sv on sv.tenant_id = {t} and sv.codigo = v->>'sv' "
             f"join l4.turnos_vigentes({t}) a on a.worker_ref = (v->>'w')::uuid and a.inicio = (v->>'ini')::timestamptz "
             f"where not exists (select 1 from horas.turno_servicio s where s.tenant_id = {t} and s.turno_ref = a.turno_ref and s.servicio_id = sv.id);"]
    r = ejecutar("\n".join(pasos), clave="asignar servicios")
    print("  servicios asignados a turnos (nuevos):", r[0]["asignados"] if r else "(en seco)")


def fase_ausencias(x):
    t = lit(TENANT)
    for (i, cat, a, b) in AUSENCIAS:
        p = x.pers[i]
        sup = x.sup[p["sede"]]
        pedir = [claims(x.admin, "admin_tenant"),
                 f"select api.solicitar_ausencia({lit(p['w'])}::uuid, 'solicitada', {lit(cat)}, {lit(a)}::date, {lit(b)}::date) "
                 f"where not exists (select 1 from l4.ausencia z where z.tenant_id = {t} and z.worker_ref = {lit(p['w'])}::uuid and z.desde = {lit(a)}::date "
                 f"and z.hasta = {lit(b)}::date and z.categoria = {lit(cat)});"]
        r1 = ejecutar("\n".join(pedir), clave="pedir ausencia")
        decidir = [claims(sup, "supervisor", [p["sede_id"]]),
                   f"select api.decidir_ausencia(z.id, 'aprobada') from l4.ausencia z where z.tenant_id = {t} and z.worker_ref = {lit(p['w'])}::uuid "
                   f"and z.desde = {lit(a)}::date and z.hasta = {lit(b)}::date and z.categoria = {lit(cat)} and z.clase = 'solicitada' "
                   "and not exists (select 1 from l4.ausencia_estado e where e.ausencia_id = z.id);"]
        r2 = ejecutar("\n".join(decidir), clave="decidir ausencia")
        print(f"  ausencia {cat} de la persona {i} ({a} a {b}):", "ok" if r1 is not None else "(en seco)", (r2[0] if r2 else ""))


FN_FICHAR = f"""
create function pg_temp.fichar(p_ev jsonb) returns jsonb language plpgsql as $f$
declare
  t uuid := {lit(TENANT)};
  e jsonb; w core.trabajador; ru record; usr uuid; s l1.sesion; r jsonb; c text; dev uuid; prev text; ds bigint;
  v_creados int := 0; v_dup int := 0; v_ev jsonb;
begin
  for e in select x from jsonb_array_elements(p_ev) x order by (x->>'t')::timestamptz, (x->>'i')::int loop
    select * into w from core.trabajador z where z.tenant_id = t and z.worker_ref = (e->>'w')::uuid;
    if w.user_id is not null then
      select r2.user_id, r2.rol, r2.sedes into ru from core.rol_usuario r2 where r2.tenant_id = t and r2.user_id = w.user_id;
    else
      select r2.user_id, r2.rol, r2.sedes into ru from core.rol_usuario r2 where r2.tenant_id = t and r2.rol = 'supervisor' and w.sede_id = any (r2.sedes) limit 1;
    end if;
    usr := ru.user_id;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', usr, 'role', 'authenticated', 'aal', 'aal1', 'exp', extract(epoch from now())::bigint + 3600,
      'ops_tenant_id', t, 'ops_rol', ru.rol, 'ops_sedes', to_jsonb(coalesce(ru.sedes, '{{}}'::uuid[])))::text, true);
    s := row(t, ru.rol, usr, coalesce(ru.sedes, '{{}}'::uuid[]), false, ledger.seudonimo_autor(t, usr))::l1.sesion;
    dev := md5('semilla-actividad:aparato:' || (e->>'w'))::uuid;
    ds := (e->>'ds')::bigint;
    if ds = 1 then prev := repeat('0', 64);
    else
      select encode(k.hash_dispositivo, 'hex') into prev from ledger.evento_clave k where k.tenant_id = t and k.device_id = dev and k.device_seq = ds - 1;
      if prev is null then raise exception 'Falta el evento anterior de la cadena del aparato (persona %, secuencia %)', e->>'i', ds - 1; end if;
    end if;
    c := jsonb_build_object('event_id', e->>'id', 'origen', 'aparato', 'device_id', dev, 'device_seq', ds, 'device_prev_hash', prev,
         'worker_ref', e->>'w', 'event_type', e->>'tipo', 'schema_version', 1, 't_wall', to_char((e->>'t')::timestamptz at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
         't_mono', ds * 60000, 'boot_id', md5('semilla-actividad:arranque:' || (e->>'w'))::uuid, 'declared_time_quality', 'anclada',
         'declared_metodo', 'sesion_app', 'declared_g_level', 1, 'trust_reasons', jsonb_build_array({lit(MARCA)}))::text;
    v_ev := case when e->>'tipo' = 'pausa_inicio' then jsonb_build_object('pausa', jsonb_build_object('motivo', e->>'motivo')) else '{{}}'::jsonb end;
    r := fich.fichar_interno(s, c, null, v_ev, null);
    if r->>'estado' = 'creado' then v_creados := v_creados + 1;
    elsif r->>'estado' = 'duplicado' then v_dup := v_dup + 1;
    else raise exception 'Fichaje rechazado: persona %, % a las %: %', e->>'i', e->>'tipo', e->>'t', r; end if;
  end loop;
  return jsonb_build_object('creados', v_creados, 'duplicados', v_dup);
end $f$;
"""


def fase_fichajes(x):
    if not x.eventos:
        print("  fichajes: nada que sembrar")
        return
    por_semana = {}
    for e in x.eventos:
        d = e["t"].date()
        por_semana.setdefault(d - dt.timedelta(days=d.weekday()), []).append(
            {"i": e["i"], "w": e["w"], "t": e["t"].isoformat(), "tipo": e["tipo"], "motivo": e["motivo"], "ds": e["ds"], "id": e["id"]})
    tot = {"creados": 0, "duplicados": 0}
    semanas = sorted(por_semana)
    if EN_SECO:  # cada semana se revierte, y la siguiente necesita el último evento de la anterior: solo se ensaya la primera
        semanas = semanas[:1]
    for lunes in semanas:
        r = ejecutar(FN_FICHAR + f"\nselect pg_temp.fichar({js(por_semana[lunes])}) r;", clave=f"fichajes de la semana {lunes}")
        if r:
            for k in tot:
                tot[k] += r[0]["r"][k]
            print(f"  semana {lunes}: {r[0]['r']}")
    print("  fichajes:", tot if not EN_SECO else "(en seco)", f"de {len(x.eventos)} planificados")


FN_EVALUAR = f"""
create function pg_temp.evaluar(p_instantes jsonb) returns jsonb language plpgsql as $f$
declare i text; r jsonb; n int := 0; nuevas int := 0; cerradas int := 0;
begin
  for i in select jsonb_array_elements_text(p_instantes) loop
    r := pausas.evaluar({lit(TENANT)}, i::timestamptz);
    n := n + 1; nuevas := nuevas + coalesce((r->>'nuevas')::int, 0); cerradas := cerradas + coalesce((r->>'cerradas_solas')::int, 0);
  end loop;
  return jsonb_build_object('evaluaciones', n, 'nuevas', nuevas, 'cerradas_solas', cerradas);
end $f$;
"""


def fase_incidencias(x):
    t = lit(TENANT)
    inst = set()
    for d in fechas(x.inicio, x.hoy - dt.timedelta(days=1)):
        inst.add(dt.datetime(d.year, d.month, d.day, 23, 30, tzinfo=UTC))
    for (ti, _i) in x.tarde + x.sin_fichar_turno:
        inst.add(ti + dt.timedelta(minutes=12))
    for o in x.olvidos_ev:
        inst.add(dt.datetime.fromisoformat(o["tras"]))
    inst = sorted(i for i in inst if i < x.ahora - dt.timedelta(minutes=1))
    # Reevaluar una hora pasada cierra solas las incidencias de turno o salida detectadas después de ella (pausas.evaluar mira solo hacia
    # atrás 34 horas, y lo posterior le parece «ya resuelto»). Por eso solo se evalúan horas posteriores a la última detección.
    ult = leer(f"select max(detectada_en)::text m from pausas.incidencia where tenant_id = {t}")[0]["m"]
    if ult:
        corte_ev = dt.datetime.fromisoformat(ult.replace(" ", "T"))
        if corte_ev.tzinfo is None:
            corte_ev = corte_ev.replace(tzinfo=UTC)
        omitidas = len([i for i in inst if i < corte_ev])
        inst = [i for i in inst if i >= corte_ev]
        if omitidas:
            print(f"  {omitidas} horas ya evaluadas antes de la última detección ({ult}): se omiten para no cerrar incidencias posteriores")
    tot = {"evaluaciones": 0, "nuevas": 0, "cerradas_solas": 0}
    for k in range(0, len(inst), 10):
        r = ejecutar(FN_EVALUAR + f"\nselect pg_temp.evaluar({js([i.isoformat() for i in inst[k:k + 10]])}) r;", tiempo=300, clave="evaluar incidencias")
        if r:
            for q in tot:
                tot[q] += r[0]["r"][q]
    r = ejecutar(f"select pausas.evaluar({t}, null) r;", clave="evaluar ahora")
    print("  evaluaciones pasadas:", tot if not EN_SECO else "(en seco)", "| ahora:", r[0]["r"] if r else "(en seco)")
    # Correcciones de salida de las jornadas antiguas: las propone la supervisión de la sede y las aprueba la administración.
    antiguas = [o for o in x.olvidos_ev if dt.date.fromisoformat(o["fecha"]) <= x.hoy - dt.timedelta(days=5) and x.pers[o["i"]]["rol"] != "supervisor"]
    for o in antiguas:
        p = x.pers[o["i"]]
        sup = x.sup[p["sede"]]
        prop = [claims(sup, "supervisor", [p["sede_id"]]),
                f"select l1.proponer_correccion({lit(o['w'])}::uuid, 'anadir_salida', null, {lit(o['salida_prevista'])}::timestamptz, 'olvido') "
                f"where not exists (select 1 from l1.correccion c where c.tenant_id = {t} and c.worker_ref = {lit(o['w'])}::uuid and c.tipo = 'anadir_salida' "
                f"and c.nueva_hora = {lit(o['salida_prevista'])}::timestamptz);"]
        r1 = ejecutar("\n".join(prop), clave="proponer corrección")
        dec = [claims(x.admin, "admin_tenant"),
               f"select l1.decidir_correccion(c.id, 'aprobada', 'revisada') from l1.correccion c where c.tenant_id = {t} and c.worker_ref = {lit(o['w'])}::uuid "
               f"and c.tipo = 'anadir_salida' and c.nueva_hora = {lit(o['salida_prevista'])}::timestamptz and not exists (select 1 from l1.correccion_decision d where d.correccion_id = c.id);"]
        r2 = ejecutar("\n".join(dec), clave="decidir corrección")
        print(f"  corrección de salida de la persona {o['i']} el {o['fecha']}:", "(en seco)" if r2 is None else "hecha o ya existía")
    # Resolución de lo antiguo; lo de los últimos días y algunas antiguas quedan abiertas.
    corte = (x.hoy - dt.timedelta(days=4)).isoformat()
    cuerpo = f"""
select count(*) filter (where api.pausas_resolver(i.id,
         case i.tipo when 'sin_entrada' then 'justificada' else 'resuelta' end,
         case i.tipo
           when 'sin_salida' then 'Salida regularizada con la persona y corregida en el libro (semilla sintética).'
           when 'sin_entrada' then 'Avisó de la ausencia con antelación; se justifica (semilla sintética).'
           when 'pausa_excedida' then 'Pausa más larga de lo previsto, hablado con la persona (semilla sintética).'
           when 'sin_descanso' then 'Descanso compensado al día siguiente (semilla sintética).'
           else 'Fichaje repetido sin efecto sobre las horas (semilla sintética).' end)) resueltas
  from pausas.incidencia i
 where i.tenant_id = {t} and i.dia <= {lit(corte)}::date and pausas.estado_de({t}, i.id) = 'abierta'
   and (i.tipo = 'sin_salida' or i.dia < {lit((x.hoy - dt.timedelta(days=14)).isoformat())}::date or get_byte(decode(md5(i.clave), 'hex'), 0) % 9 <> 0);
"""
    r = ejecutar(claims(x.admin, "admin_tenant") + cuerpo, clave="resolver incidencias")
    print("  incidencias antiguas resueltas ahora:", r[0] if r else "(en seco)")


def fase_rentabilidad(x):
    t = lit(TENANT)
    a, b = x.mes_ant
    mes = x.mes_ant[0].replace(day=1)
    inf = ejecutar(claims(x.admin, "admin_tenant") + f"select api.horas_informe({lit(a.isoformat())}::date, {lit(b.isoformat())}::date, null, null, null, false) r;", clave="informe de horas")
    if not inf:
        print("  facturado: (en seco)")
        return
    filas = {f["servicio_id"]: f for f in inf[0]["r"]["servicios"] if f.get("servicio_id")}
    ids = {r["codigo"]: r["id"] for r in leer(f"select id, codigo from horas.servicio where tenant_id = {t} and codigo like 'SEM-%'")}
    factor = {"SEM-S101": 1.00, "SEM-S102": 1.00, "SEM-S103": 0.95, "SEM-S201": 1.00, "SEM-S202": None}
    lista = []
    for n, (cod, d) in enumerate(SERVICIOS.items(), 1):
        f = filas.get(ids.get(cod))
        if not f or factor[cod] is None or not f.get("ingreso"):
            continue
        lista.append({"sv": ids[cod], "imp": round(f["ingreso"] * factor[cod], 2), "ref": f"SEM-F-{mes.strftime('%Y%m')}-{n:02d}"})
    q = (claims(x.admin, "admin_tenant") +
         "select api.horas_guardar_facturado((v->>'sv')::uuid, " + lit(mes.isoformat()) + "::date, (v->>'imp')::numeric, v->>'ref', " + lit(NOTA) + ") "
         "from jsonb_array_elements(" + js(lista) + ") v where not exists (select 1 from horas.facturado y where y.tenant_id = " + t +
         " and y.servicio_id = (v->>'sv')::uuid and y.mes = " + lit(mes.isoformat()) + "::date and not y.retirada);\n"
         "select count(*) n from horas.facturado where tenant_id = " + t + " and not retirada;")
    r = ejecutar(q, clave="facturado")
    print("  facturado del mes anterior:", r[0] if r else "(en seco)", "importes:", [(l['ref'], l['imp']) for l in lista])


def fase_nomina(x):
    t = lit(TENANT)
    a, b = x.mes_ant
    q = (claims(x.admin, "admin_tenant") +
         f"select api.nomina_crear_periodo({lit(a.isoformat())}::date, {lit(b.isoformat())}::date, 'Nómina {a.strftime('%m/%Y')} (semilla)') "
         f"where not exists (select 1 from nomina.periodo p where p.tenant_id = {t} and p.desde = {lit(a.isoformat())}::date and p.hasta = {lit(b.isoformat())}::date);\n"
         f"select api.nomina_crear_periodo({lit(x.hoy.replace(day=1).isoformat())}::date, "
         f"{lit((x.hoy.replace(day=28) + dt.timedelta(days=4)).replace(day=1).isoformat())}::date - 1, 'Nómina {x.hoy.strftime('%m/%Y')} (semilla)') "
         f"where not exists (select 1 from nomina.periodo p where p.tenant_id = {t} and p.desde = {lit(x.hoy.replace(day=1).isoformat())}::date);\n"
         f"select p.id, p.estado, api.nomina_validar(p.id) -> 'bloquean' bloquean from nomina.periodo p where p.tenant_id = {t} and p.desde = {lit(a.isoformat())}::date;")
    r = ejecutar(q, clave="periodos de nómina")
    if r is None:
        print("  nómina: (en seco)")
        return
    per = r[0]
    if per["estado"] != "cerrado":
        rc = ejecutar(claims(x.admin, "admin_tenant") + f"select api.nomina_cerrar({lit(per['id'])}::uuid, false, null) r;", clave="cerrar nómina")
        print("  nómina cerrada:", {k: rc[0]["r"][k] for k in ("version", "n_lineas", "pendientes", "avisos")})
    else:
        print("  nómina del mes anterior ya cerrada")
    # Informe de horas por sede del mes anterior (pantalla de informes): se cierra y queda congelado con su huella.
    for sd in ("mad", "lp"):
        e = ejecutar(claims(x.admin, "admin_tenant") + f"select api.estado_cierre({lit(x.sede[sd])}::uuid, {lit(a.isoformat())}::date, {lit(b.isoformat())}::date) -> 'horas' ->> 'estado' estado;", clave="estado del informe")
        if e[0]["estado"] == "cerrado":
            print(f"  informe de horas de {sd} ya cerrado")
            continue
        rc = ejecutar(claims(x.admin, "admin_tenant") + f"select api.cerrar_periodo({lit(x.sede[sd])}::uuid, {lit(a.isoformat())}::date, {lit(b.isoformat())}::date, false) r;", clave="cerrar informe")
        print(f"  informe de horas de {sd} cerrado:", {k: v for k, v in rc[0]["r"].items() if k in ("estado", "motivo", "hash")} if rc else "")


# Rondas: una ruta por sede con cuatro puntos y rondas de hoy. La API de rondas fecha las lecturas con la hora del servidor y solo admite
# horas declaradas de las últimas 12 horas, así que solo se siembran las de hoy y no hay historial de rondas anteriores.
PUNTOS = {
    "mad": [("Recepción", 40.41682, -3.70382), ("Planta 1, pasillo", 40.41686, -3.70375), ("Cuadro eléctrico", 40.41679, -3.70391), ("Azotea", 40.41690, -3.70379)],
    "lp": [("Puerta de muelle", 28.12351, -15.43641), ("Nave A", 28.12358, -15.43629), ("Valla perimetral norte", 28.12366, -15.43648), ("Caseta de control", 28.12344, -15.43635)],
}


def fase_rondas(x):
    t = lit(TENANT)
    ahora = x.ahora
    pasos = []
    rutas = {}
    for sd, pts in PUNTOS.items():
        p = x.pers[0] if sd == "mad" else x.pers[1]
        ids = [uid("punto", sd, k) for k in range(len(pts))]
        rutas[sd] = {"ruta": uid("ruta", sd), "puntos": ids}
        pasos.append(claims(x.sup[sd], "supervisor", [p["sede_id"]]))
        for k, (nom, lat, lon) in enumerate(pts):
            pasos.append(f"select api.ron_guardar_punto({lit(ids[k])}::uuid, {lit(p['sede_id'])}::uuid, {lit(nom + ' (semilla)')}, null, 'qr_fijo', {k + 1}, {lat}, {lon}, 60, "
                         f"{lit(NOTA)}, '[]'::jsonb, false, false, false, null, {'true' if k == 2 else 'false'}, true);")
        pasos.append(f"select api.ron_guardar_ruta({lit(rutas[sd]['ruta'])}::uuid, {lit(p['sede_id'])}::uuid, {lit('Ronda de seguridad (semilla)')}, {lit(NOTA)}, true, 60, true, "
                     + js([{"punto": i, "obligatorio": True} for i in ids]) + ");")
    r = ejecutar("\n".join(pasos), clave="rutas y puntos")
    print("  rutas y puntos:", "ok" if r is not None else "(en seco)")
    if EN_SECO:
        return
    # Rondas de hoy (relativas a la hora actual) y quién las hace.
    hoy = x.hoy.isoformat()
    def hh(minutos):
        return (ahora - dt.timedelta(minutes=minutos)).replace(second=0, microsecond=0)
    plan_r = [  # sede, ejecutor, comienzo previsto, minutos de duración, puntos leídos y cierre
        ("lp", 6, hh(330), 60, "completa"), ("lp", 6, hh(180), 60, "completa"), ("lp", 6, hh(70), 60, "en_curso_2"),
        ("lp", 6, hh(20), 90, "sin_empezar"), ("mad", 4, hh(200), 60, "completa"), ("mad", 4, hh(50), 60, "en_curso_1"),
    ]
    for n, (sd, quien, previsto, dur, estado) in enumerate(plan_r):
        p = x.pers[quien]
        sup, ru = x.sup[sd], rutas[sd]
        rid = uid("ronda", hoy, sd, n)
        pre = [claims(sup, "supervisor", [p["sede_id"]]),
               f"select api.ron_ronda_puntual({lit(rid)}::uuid, {lit(ru['ruta'])}::uuid, {lit(previsto.isoformat())}::timestamptz, {dur}, {lit(p['w'])}::uuid);"]
        ejecutar("\n".join(pre), clave="crear ronda")
        if estado == "sin_empezar":
            continue
        leer_n = {"completa": 4, "en_curso_2": 2, "en_curso_1": 1}[estado]
        pasos = [claims(p["user"], "operario", [p["sede_id"]], aal="aal1"),
                 f"select api.ron_iniciar({lit(rid)}::uuid, {lit((previsto + dt.timedelta(minutes=2)).isoformat())}::timestamptz);"]
        for k in range(leer_n):
            nom, lat, lon = PUNTOS[sd][k]
            decl = previsto + dt.timedelta(minutes=4 + 11 * k)
            if decl > ahora - dt.timedelta(seconds=40):
                break
            pasos.append(f"select api.ron_leer_punto({lit(uid('lectura', rid, k))}::uuid, {lit(rid)}::uuid, null, 'qr_fijo', "
                         f"ron.codigo_fijo((select z from ron.punto z where z.id = {lit(ru['puntos'][k])}::uuid)), {lit(decl.isoformat())}::timestamptz, {lat}, {lon}, 12, null, '[]'::jsonb, null, null, null);")
        ejecutar("\n".join(pasos), clave="lecturas de ronda")
    r = ejecutar("select ron.evaluar(" + t + ", null) r;", clave="evaluar rondas")
    print("  rondas de hoy creadas y evaluadas:", r[0]["r"])


def fase_verificar(x):
    """Solo lee. Llama a las mismas funciones y vistas que usan el panel, rentabilidad, informes y nómina, y muestra las cifras."""
    t = lit(TENANT)
    h, d30, d7 = x.hoy.isoformat(), (x.hoy - dt.timedelta(days=29)).isoformat(), (x.hoy - dt.timedelta(days=6)).isoformat()
    a, b = x.mes_ant
    pre = claims(x.admin, "admin_tenant", como_usuario=True)
    print("  Panel de la consola (api.panel_resumen y vistas), como administración:")
    r = leer(pre + f"""select jsonb_build_object(
  'trabajadores', q.r->'trabajadores', 'presentes_ahora', q.r->'presentes', 'presentes_por_sede', q.r->'presentes_por_sede', 'fichajes_hoy', q.r->'fichajes_hoy',
  'horas_30d', jsonb_build_object('planificadas_h', round((select sum((d->>'planificadas_min')::numeric) from jsonb_array_elements(q.r->'horas_diarias') d) / 60, 1),
                                   'trabajadas_h', round((select sum((d->>'trabajadas_min')::numeric) from jsonb_array_elements(q.r->'horas_diarias') d) / 60, 1),
                                   'dias_con_horas', (select count(*) from jsonb_array_elements(q.r->'horas_diarias') d where (d->>'trabajadas_min')::numeric > 0)),
  'ausencias_hoy', (select count(*) from api.ausencias z where z.estado = 'aprobada' and z.desde <= {lit(h)}::date and z.hasta >= {lit(h)}::date),
  'incidencias_abiertas', (select coalesce(jsonb_object_agg(tipo, n), '{{}}'::jsonb) from (select tipo, count(*) n from api.pausas_incidencias where estado = 'abierta' group by 1) z),
  'alertas_ronda_abiertas', (select count(*) from api.ron_alertas z where z.estado = 'abierta'),
  'terminales', (select jsonb_build_object('activos', count(*) filter (where d->>'estado' = 'activo'), 'sin_contacto_24h', count(*) filter (where d->>'estado' = 'activo' and
        (d->>'ultimo_contacto_en' is null or (d->>'ultimo_contacto_en')::timestamptz < now() - interval '24 hours')))
     from jsonb_array_elements(api.dispositivos_empresa(null)) p, jsonb_array_elements(p->'dispositivos') d),
  'pausas_7d', (select jsonb_build_object('personas', i->'totales'->'personas', 'pausa_pagada_min', i->'totales'->'pausa_pagada_min', 'pausa_no_pagada_min', i->'totales'->'pausa_no_pagada_min',
        'personas_con_incidencia', (select count(*) from jsonb_array_elements(i->'personas') p where (p->>'incidencias_abiertas')::int > 0))
     from (select api.pausas_informe({lit(d7)}::date, {lit(h)}::date, null) i) z),
  'rondas_hoy', (select jsonb_build_object('resumen', z->'resumen', 'alertas_abiertas', z->'alertas_abiertas') from (select api.ron_seguimiento() z) y),
  'sedes_con_posicion', (select count(*) from core.sede where tenant_id = {t} and latitud is not null and longitud is not null)
) r from (select api.panel_resumen({lit(d30)}::date, {lit(h)}::date, null) r) q;""")
    for k, v in r[0]["r"].items():
        print(f"    {k}: {json.dumps(v, ensure_ascii=False)}")
    print(f"  Rentabilidad de los últimos 30 días ({d30} a {h}):")
    inf = leer(pre + f"select api.horas_informe({lit(d30)}::date, {lit(h)}::date, null, null, null, false) r;")[0]["r"]
    for f in inf["servicios"]:
        print(f"    {(f.get('servicio') or '(sin servicio)')[:38]:38} trab {f['horas_trabajadas']:7.1f} h  plan {f['horas_planificadas']:7.1f} h  ingreso {f.get('ingreso')}  coste {f.get('coste')}  margen {f.get('margen')}  alerta {f['alerta']}")
    print(f"  Informes de horas por sede del mes anterior ({a} a {b}):")
    for sd in ("mad", "lp"):
        i = leer(pre + f"select api.informe_periodo({lit(x.sede[sd])}::uuid, {lit(a.isoformat())}::date, {lit(b.isoformat())}::date) r;")[0]["r"]
        pers = i.get("personas", [])
        print(f"    {sd}: estado {i.get('estado')}, personas {len(pers)}, cambios tras cierre: {i.get('cambios_tras_cierre')}")
    print("  Nómina:")
    n = leer(pre + f"select p.id, p.etiqueta, p.estado, (select n_lineas from nomina.cierre c where c.periodo_id = p.id order by version desc limit 1) lineas, "
                   f"(select coalesce(sum((l.variables->'minutos'->>'trabajados')::int), 0) from nomina.cierre_linea l join nomina.cierre c on c.id = l.cierre_id where c.periodo_id = p.id) min_trabajados "
                   f"from nomina.periodo p where p.tenant_id = {t} order by p.desde")
    for p in n:
        print(f"    {p['etiqueta']}: {p['estado']}, líneas {p['lineas']}, minutos trabajados congelados {p['min_trabajados']}")
    api = leer(f"select (select count(*) from core.trabajador w cross join lateral l1.tramos({t}, w.worker_ref, {lit(d30)}::date::timestamptz, {lit(h)}::date::timestamptz + interval '1 day') l "
               f"where w.tenant_id = {t} and l.inicio is not null and l.fin is not null and l.estado = 'valida' and l.computa) tramos, "
               f"(select count(*) from nomina.periodo p join lateral (select * from nomina.cierre k where k.periodo_id = p.id order by k.version desc limit 1) c on true "
               f"join nomina.cierre_linea l on l.cierre_id = c.id where p.tenant_id = {t} and p.estado = 'cerrado') lineas_horas, "
               f"(select count(*) from api.ausencias z where z.estado = 'aprobada') ausencias")[0]
    print(f"  Lo que devolvería la API pública: /v1/fichajes {api['tramos']} tramos válidos en 30 días, /v1/horas {api['lineas_horas']} líneas de periodos cerrados, "
          f"/v1/ausencias {api['ausencias']} aprobadas")
    libro = leer(f"select count(*) n, (ledger.verificar_cadena({t}) ->> 'ok') ok from ledger.evento where tenant_id = {t} and contenido::jsonb -> 'trust_reasons' ? {lit(MARCA)}")[0]
    print(f"  Libro: {libro['n']} eventos sembrados; verificación de la cadena de toda la empresa: ok = {libro['ok']}")


FASE_FN = {"base": fase_base, "turnos": fase_turnos, "ausencias": fase_ausencias, "fichajes": fase_fichajes, "incidencias": fase_incidencias,
           "rentabilidad": fase_rentabilidad, "nomina": fase_nomina, "rondas": fase_rondas, "verificar": fase_verificar}


def main():
    global EN_SECO
    ap = argparse.ArgumentParser(description="Siembra actividad sintética en la empresa de ejemplo del proyecto de ensayo.")
    ap.add_argument("--fases", nargs="+", choices=FASES, default=FASES)
    ap.add_argument("--hoy", help="Fecha de hoy (AAAA-MM-DD); por defecto, la del servidor en Madrid")
    ap.add_argument("--desde", help="Primer día a sembrar; por defecto, el primero del mes anterior")
    ap.add_argument("--en-seco", action="store_true", help="Ejecuta cada paso y lo revierte")
    args = ap.parse_args()
    EN_SECO = args.en_seco
    x = preparar(args)
    print(f"Proyecto {NOMBRE_PROYECTO} ({REF}), empresa «{NOMBRE_TENANT}». Hoy {x.hoy}, desde {x.inicio} hasta {x.fin}"
          f"{' (EN SECO: se revierte todo)' if EN_SECO else ''}")
    print(f"Plan: {len(x.turnos)} turnos, {len(x.eventos)} eventos de fichaje hasta ahora, {len(x.olvidos_ev)} jornadas sin salida.")
    for f in args.fases:
        print(f"Fase {f}")
        FASE_FN[f](x)


if __name__ == "__main__":
    try:
        main()
    except Fallo as e:
        sys.exit(f"ERROR: {e}")
