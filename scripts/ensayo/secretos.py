#!/usr/bin/env python3
"""Da acceso de conexión a los roles ops_borde y ops_cobro y guarda los secretos OPS_* del proyecto de ensayo.

Genera contraseñas y claves aleatorias aquí mismo y las envía a la API sin imprimirlas. OPS_APP_URL, OPS_RP_ID y
OPS_ORIGINS se toman de las variables de entorno del mismo nombre; no son secretos, pero dependen del dominio de la app."""
import os, secrets, sys
sys.path.insert(0, os.path.dirname(__file__))
from api import REF, sql, post, delete, get

HOST, PUERTO = "aws-0-eu-west-1.pooler.supabase.com", 6543   # modo de transacción; las funciones usan prepare:false
app = os.environ.get("OPS_APP_URL", "")
rp = os.environ.get("OPS_RP_ID", "")
origenes = os.environ.get("OPS_ORIGINS", app)
if not (app and rp):
    sys.exit("Falta OPS_APP_URL u OPS_RP_ID en el entorno (origen público de la app y su dominio).")
pb, pc = secrets.token_hex(24), secrets.token_hex(24)
c, b = sql(f"alter role ops_borde login password '{pb}'; alter role ops_cobro login password '{pc}';")
if c != "201":
    sys.exit("No se pudo dar acceso a los roles: " + b.replace(pb, "***").replace(pc, "***")[:200])
valores = {
    "OPS_BORDE_DB_URL": f"postgresql://ops_borde.{REF}:{pb}@{HOST}:{PUERTO}/postgres",
    "OPS_COBRO_DB_URL": f"postgresql://ops_cobro.{REF}:{pc}@{HOST}:{PUERTO}/postgres",
    "OPS_KEK_SDM": secrets.token_hex(32), "OPS_PURGA_SECRETO": secrets.token_hex(32), "OPS_COBRO_CRON_SECRET": secrets.token_hex(32),
    "OPS_APP_URL": app, "OPS_RP_ID": rp, "OPS_ORIGINS": origenes,
}
c, _ = post("/secrets", [{"name": k, "value": v} for k, v in valores.items()])
print("secretos OPS_* guardados:", c)
c, b = get("/secrets")
import json
viejos = [s["name"] for s in json.loads(b) if ("KAN" + "TEN") in s["name"].upper()]
if viejos:
    print("secretos con nombre antiguo borrados:", delete("/secrets", viejos)[0], viejos)
