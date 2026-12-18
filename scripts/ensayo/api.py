"""Acceso a la API de gestión de Supabase para el proyecto de ensayo (solo datos ficticios).

Si existe SUPABASE_ACCESS_TOKEN se envía como credencial; en la sesión de la nube el proxy ya autentica.
Nunca imprime secretos. Referencia del proyecto: variable OPS_ENSAYO_REF o la de ensayo por defecto."""
import json, os, subprocess, tempfile

REF = os.environ.get("OPS_ENSAYO_REF", "dzpgjnicbxcvqwywfngt")
BASE = f"https://api.supabase.com/v1/projects/{REF}"


def _curl(metodo, ruta, cuerpo=None, tiempo=180):
    cab = ["-H", "Content-Type: application/json"]
    if os.environ.get("SUPABASE_ACCESS_TOKEN"):
        cab += ["-H", f"Authorization: Bearer {os.environ['SUPABASE_ACCESS_TOKEN']}"]
    args = ["curl", "-s", "-m", str(tiempo), "-w", "\nHTTP %{http_code}", "-X", metodo, BASE + ruta, *cab]
    tmp = None
    if cuerpo is not None:
        tmp = tempfile.NamedTemporaryFile("w", suffix=".json", delete=False)
        json.dump(cuerpo, tmp); tmp.close()
        args += ["--data-binary", "@" + tmp.name]
    try:
        r = subprocess.run(args, capture_output=True, text=True)
    finally:
        if tmp: os.remove(tmp.name)
    texto, _, codigo = r.stdout.rpartition("\nHTTP ")
    return codigo.strip(), texto.strip()


def sql(consulta, tiempo=300):
    """Ejecuta SQL (atómico por llamada). Devuelve (código HTTP, cuerpo)."""
    return _curl("POST", "/database/query", {"query": consulta}, tiempo)


def get(ruta):
    return _curl("GET", ruta)


def post(ruta, cuerpo):
    return _curl("POST", ruta, cuerpo)


def delete(ruta, cuerpo):
    return _curl("DELETE", ruta, cuerpo)
