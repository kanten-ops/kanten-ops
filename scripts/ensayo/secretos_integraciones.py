#!/usr/bin/env python3
"""Da acceso de conexión a los roles ops_integracion y ops_entrega y guarda sus secretos en el proyecto de ensayo.

Genera aquí mismo las contraseñas y las claves y las envía a la API sin imprimirlas. Es idempotente: no sustituye un
secreto que ya existe (rotar OPS_WEBHOOK_KEK invalidaría los secretos de webhook ya cifrados), salvo que se pase
--rotar-conexiones, que renueva solo las contraseñas de los dos roles y sus cadenas de conexión.
Si existe OPS_ENSAYO_SALIDA (ruta de un archivo fuera del repositorio), escribe allí con permisos 600 los valores que
hacen falta para las pruebas manuales (secreto de entrega); nunca los muestra por pantalla.
Solo para el proyecto de ensayo (datos ficticios)."""
import json, os, secrets, sys
sys.path.insert(0, os.path.dirname(__file__))
from api import REF, sql, post, get

HOST, PUERTO = "aws-0-eu-west-1.pooler.supabase.com", 6543   # modo de transacción; las funciones usan prepare:false
ORIGEN_APP = os.environ.get("OPS_CORS_ORIGENES", "https://app.opskron.com")
rotar = "--rotar-conexiones" in sys.argv

c, b = get("/secrets")
if c != "200":
    sys.exit("No se pudo leer la lista de secretos: " + b[:120])
existentes = {s["name"] for s in json.loads(b)}

nuevos = {}
if rotar or not {"OPS_INTEGRACION_DB_URL", "OPS_ENTREGA_DB_URL"} <= existentes:
    pi, pe = secrets.token_hex(24), secrets.token_hex(24)
    c, b = sql(f"alter role ops_integracion login password '{pi}'; alter role ops_entrega login password '{pe}';")
    if c != "201":
        sys.exit("No se pudo dar acceso a los roles: " + b.replace(pi, "***").replace(pe, "***")[:200])
    nuevos["OPS_INTEGRACION_DB_URL"] = f"postgresql://ops_integracion.{REF}:{pi}@{HOST}:{PUERTO}/postgres"
    nuevos["OPS_ENTREGA_DB_URL"] = f"postgresql://ops_entrega.{REF}:{pe}@{HOST}:{PUERTO}/postgres"

secreto_entrega = None
for nombre, valor in (("OPS_WEBHOOK_KEK", secrets.token_hex(32)), ("OPS_ENTREGA_SECRETO", secrets.token_hex(32)),
                      ("OPS_ORIGEN_SAL", secrets.token_hex(16)), ("OPS_CORS_ORIGENES", ORIGEN_APP)):
    if nombre not in existentes:
        nuevos[nombre] = valor
        if nombre == "OPS_ENTREGA_SECRETO":
            secreto_entrega = valor

if nuevos:
    c, _ = post("/secrets", [{"name": k, "value": v} for k, v in nuevos.items()])
    print("secretos guardados:", c, sorted(nuevos))
else:
    print("no había nada que crear")

salida = os.environ.get("OPS_ENSAYO_SALIDA")
if salida and secreto_entrega:
    fd = os.open(salida, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(f"OPS_ENTREGA_SECRETO={secreto_entrega}\n")
    print("secreto de entrega escrito en el archivo indicado (permisos 600)")
