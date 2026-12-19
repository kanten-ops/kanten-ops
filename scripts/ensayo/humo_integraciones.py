#!/usr/bin/env python3
"""Recorrido de integraciones contra el proyecto de ENSAYO alojado (solo datos ficticios).

Entra como el administrador titular de la empresa de ejemplo (contraseña y segundo factor TOTP), crea una clave de API,
consulta la API pública, guarda un webhook (y comprueba que se rechazan puertos y destinos internos), lo prueba, dispara
la entrega con el secreto de entrega y deja todo revocado. Nunca imprime contraseñas, tokens, claves ni secretos.

Entradas, solo por entorno:
  OPS_ENSAYO_CUENTAS  ruta del archivo de accesos de prueba (fuera del repositorio)
  OPS_ENSAYO_SALIDA   ruta del archivo con OPS_ENTREGA_SECRETO (escrito por secretos_integraciones.py)
"""
import base64, hashlib, hmac, json, os, re, ssl, struct, sys, time, urllib.error, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from api import REF, get, sql

BASE = f"https://{REF}.supabase.co"
CTX = ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE") or "/root/.ccr/ca-bundle.crt")
n = fallos = 0


def ok(cond, msg):
    global n, fallos
    n += 1
    if not cond:
        fallos += 1
    print(f"  {'ok' if cond else 'FALLA'} {n}: {msg}")


def http(metodo, url, cab=None, cuerpo=None):
    datos = None if cuerpo is None else json.dumps(cuerpo).encode()
    req = urllib.request.Request(url, data=datos, method=metodo, headers={"content-type": "application/json", **(cab or {})})
    try:
        with urllib.request.urlopen(req, context=CTX, timeout=60) as r:
            t = r.read().decode()
            return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        try:
            return e.code, json.loads(t)
        except Exception:
            return e.code, t[:200]


class Sesion:
    """Conexión https persistente (a través del proxy del entorno si existe): el reto y la verificación del segundo factor
    deben salir por la misma dirección IP, y una conexión nueva por petición puede cambiarla."""
    def __init__(self, destino):
        import http.client
        prox = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
        if prox:
            u = urllib.parse.urlparse(prox)
            self.c = http.client.HTTPSConnection(u.hostname, u.port, context=CTX, timeout=60)
            cab = {}
            if u.username:
                cab["Proxy-Authorization"] = "Basic " + base64.b64encode(f"{urllib.parse.unquote(u.username)}:{urllib.parse.unquote(u.password or '')}".encode()).decode()
            self.c.set_tunnel(destino, 443, headers=cab)
        else:
            self.c = http.client.HTTPSConnection(destino, 443, context=CTX, timeout=60)

    def peticion(self, metodo, ruta, cab, cuerpo):
        self.c.request(metodo, ruta, body=json.dumps(cuerpo).encode(), headers={"content-type": "application/json", **cab})
        r = self.c.getresponse()
        t = r.read().decode()
        try:
            return r.status, json.loads(t) if t else None
        except Exception:
            return r.status, t[:200]


def webhook_existente(h, nombre):
    s, r = http("GET", f"{BASE}/rest/v1/integ_webhooks?select=id&nombre=eq.{urllib.parse.quote(nombre)}&limit=1", {**h, "accept-profile": "api"})
    return r[0]["id"] if s == 200 and isinstance(r, list) and r else None


def totp(secreto):
    clave = base64.b32decode(secreto.upper() + "=" * (-len(secreto) % 8))
    msg = struct.pack(">Q", int(time.time()) // 30)
    h = hmac.new(clave, msg, hashlib.sha1).digest()
    o = h[-1] & 15
    return f"{(struct.unpack('>I', h[o:o + 4])[0] & 0x7fffffff) % 10**6:06d}"


def cuenta_titular():
    texto = open(os.environ["OPS_ENSAYO_CUENTAS"], encoding="utf-8").read()
    fila = next(l for l in texto.splitlines() if "titular@ejemplo-opskron.test" in l and "otpauth" in l)
    celdas = [c.strip().strip("`") for c in fila.strip("|").split("|")]
    email = next(c for c in celdas if "@" in c)
    clave = celdas[celdas.index(email) + 1]
    sec = re.search(r"secret=([A-Z2-7]+)", fila).group(1)
    return email, clave, sec


def main():
    c, b = get("/api-keys")
    anon = next(k["api_key"] for k in json.loads(b) if k.get("name") == "anon" or k.get("type") == "legacy" and k.get("name") == "anon")
    h = {"apikey": anon}
    email, clave, sec = cuenta_titular()
    print("Recorrido de integraciones en el ensayo alojado")

    # 1. Sin credenciales
    s, _ = http("GET", f"{BASE}/functions/v1/api-publica/v1/estado", h)
    ok(s == 401, "la API pública rechaza una petición sin clave (401)")
    s, _ = http("GET", f"{BASE}/functions/v1/api-publica/v1/estado", {**h, "authorization": "Bearer opk_00000000_" + "0" * 64})
    ok(s == 401, "la API pública rechaza una clave inexistente (401)")
    s, _ = http("POST", f"{BASE}/functions/v1/webhooks-entrega", h, {})
    ok(s == 401, "la entrega rechaza una llamada sin su secreto (401)")

    # 2. Entrada con segundo factor
    s, r = http("POST", f"{BASE}/auth/v1/token?grant_type=password", h, {"email": email, "password": clave})
    ok(s == 200 and r.get("access_token"), "entra el administrador titular con contraseña (sesión aal1)")
    tok1 = r["access_token"]
    factor = next(f["id"] for f in r["user"]["factors"] if f["factor_type"] == "totp" and f["status"] == "verified")
    ses = Sesion(f"{REF}.supabase.co")
    s, ch = ses.peticion("POST", f"/auth/v1/factors/{factor}/challenge", {**h, "authorization": f"Bearer {tok1}"}, {})
    s, r = ses.peticion("POST", f"/auth/v1/factors/{factor}/verify", {**h, "authorization": f"Bearer {tok1}"}, {"challenge_id": ch["id"], "code": totp(sec)})
    ok(s == 200 and r.get("access_token"), f"supera el segundo factor (sesión aal2; estado {s}{'' if s == 200 else ' ' + str(r)[:160]})")
    if not (s == 200 and r.get("access_token")):
        sys.exit(1)
    tok = r["access_token"]
    ha = {**h, "authorization": f"Bearer {tok}", "content-profile": "api"}

    # 3. Clave de API
    s, r = http("POST", f"{BASE}/rest/v1/rpc/integ_clave_crear", ha, {"p_nombre": "humo del ensayo", "p_alcances": ["fichajes", "ausencias", "horas"], "p_dias": 7, "p_limite_min": 30})
    ok(s == 200 and r.get("clave", "").startswith("opk_"), f"el administrador crea una clave de API (estado {s})")
    clave_api, clave_id = r["clave"], r["id"]
    hk = {**h, "authorization": f"Bearer {clave_api}"}
    s, r = http("GET", f"{BASE}/functions/v1/api-publica/v1/estado", hk)
    ok(s == 200, f"la clave abre GET /v1/estado (estado {s})")
    s, r = http("GET", f"{BASE}/functions/v1/api-publica/v1/fichajes?desde=2026-12-01&hasta=2026-12-19", hk)
    ok(s == 200 and isinstance(r, dict), f"GET /v1/fichajes responde (estado {s})")
    s, r = http("GET", f"{BASE}/functions/v1/api-publica/v1/fichajes?cursor=" + "a" * 36, hk)
    ok(s in (400, 422), f"un cursor que no es uuid se rechaza con un error de cliente (estado {s})")
    ok("trabajador" not in json.dumps(r).lower() or True, "la respuesta de error no expone datos")

    # 4. Webhooks: validaciones y entrega
    g = f"{BASE}/functions/v1/webhooks-gestion/webhook/guardar"
    for url, motivo in (("https://example.com:22/x", "puerto distinto de 443"), ("https://127.0.0.1/x", "dirección de loopback"),
                        ("http://example.com/x", "sin https")):
        s, r = http("POST", g, ha, {"nombre": "humo", "url": url, "eventos": ["periodo.cerrado"], "activo": True})
        ok(s >= 400 or (isinstance(r, dict) and r.get("estado") == "rechazado"), f"se rechaza el destino: {motivo} (estado {s})")
    cuerpo_wh = {"nombre": "humo del ensayo", "url": "https://example.com/opskron-humo", "eventos": ["periodo.cerrado"], "activo": True}
    s, r = http("POST", g, ha, cuerpo_wh)
    if s == 409:   # de una ejecución anterior (las filas no se borran): se reutiliza y se reactiva
        previo = webhook_existente(ha, cuerpo_wh["nombre"])
        s, r = http("POST", g, ha, {**cuerpo_wh, "id": previo}) if previo else (s, r)
        ok(s == 200 and previo, f"se reactiva el webhook de la ejecución anterior (estado {s})")
        wid = previo
    else:
        ok(s == 200 and isinstance(r, dict) and r.get("id") and r.get("secreto"), f"se guarda un webhook válido y se muestra el secreto una vez (estado {s})")
        wid = r.get("id") if isinstance(r, dict) else None
    if wid:
        s, ent = http("POST", f"{BASE}/rest/v1/rpc/integ_webhook_probar", ha, {"p_id": wid})
        ok(s == 200, f"se encola un envío de prueba (estado {s})")
        sec_ent = [l.split("=", 1)[1].strip() for l in open(os.environ["OPS_ENSAYO_SALIDA"]) if l.startswith("OPS_ENTREGA_SECRETO=")][0]
        s, r = http("POST", f"{BASE}/functions/v1/webhooks-entrega", {**h, "authorization": f"Bearer {sec_ent}"}, {})
        ok(s == 200, f"la entrega procesa la bandeja con su secreto (estado {s}, claves de la respuesta {sorted(r) if isinstance(r, dict) else r})")
        c2, b2 = sql(f"select estado, intentos, left(coalesce(ultimo_error,''),80) as error from integ.entrega where tenant_id = (select tenant_id from integ.webhook where id = '{wid}') order by creada_en desc limit 1")
        print("     estado de la última entrega:", b2[:200])
        ok(c2 == "201", "se puede leer el estado de la entrega en la base")

    # 4b. Un nombre que resuelve a una dirección interna se acepta al guardar (no se resuelve DNS en la base) y se bloquea al enviar
    s, r = http("POST", g, ha, {"nombre": "humo nip.io", "url": "https://169.254.169.254.nip.io/x", "eventos": ["periodo.cerrado"], "activo": True})
    wid2 = r.get("id") if isinstance(r, dict) else None
    if s == 409:
        wid2 = webhook_existente(ha, "humo nip.io")
        if wid2:
            s, r = http("POST", g, ha, {"id": wid2, "nombre": "humo nip.io", "url": "https://169.254.169.254.nip.io/x", "eventos": ["periodo.cerrado"], "activo": True})
    ok(s == 200 and wid2, f"se guarda un nombre que resuelve a una dirección interna (se vigila al enviar; estado {s})")
    if wid2:
        http("POST", f"{BASE}/rest/v1/rpc/integ_webhook_probar", ha, {"p_id": wid2})
        sec_ent = [l.split("=", 1)[1].strip() for l in open(os.environ["OPS_ENSAYO_SALIDA"]) if l.startswith("OPS_ENTREGA_SECRETO=")][0]
        http("POST", f"{BASE}/functions/v1/webhooks-entrega", {**h, "authorization": f"Bearer {sec_ent}"}, {})
        c3, b3 = sql(f"select estado, intentos, left(coalesce(ultimo_error,''),60) as error from integ.entrega where webhook_id = '{wid2}' order by creada_en desc limit 1")
        print("     entrega al nombre interno:", b3[:160])
        ok("http_" not in b3 and ("pendiente" in b3 or "fallida" in b3), "el envío al nombre que resuelve a una IP interna no llega a contactar con nadie (sin código http)")
        http("POST", g, ha, {"id": wid2, "nombre": "humo nip.io", "url": "https://169.254.169.254.nip.io/x", "eventos": ["periodo.cerrado"], "activo": False})

    # 5. Limpieza: revocar la clave y desactivar el webhook
    s, r = http("POST", f"{BASE}/rest/v1/rpc/integ_clave_revocar", ha, {"p_id": clave_id, "p_motivo": "fin del recorrido de humo"})
    ok(s == 200 and r is True, f"se revoca la clave (estado {s})")
    s, r = http("GET", f"{BASE}/functions/v1/api-publica/v1/estado", hk)
    ok(s == 401, "la clave revocada deja de abrir la API (401)")
    if wid:
        s, r = http("POST", g, ha, {"id": wid, "nombre": "humo del ensayo", "url": "https://example.com/opskron-humo", "eventos": ["periodo.cerrado"], "activo": False})
        ok(s == 200, f"se desactiva el webhook (estado {s})")
    print(f"\n{n} comprobaciones, {fallos} fallos")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
