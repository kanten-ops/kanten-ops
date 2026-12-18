#!/usr/bin/env python3
"""Contraste diferencial de los vectores de OpskrOn con sdm-backend (MIT, primer contraste de la
puerta de la 1.3 según D-039).

sdm-backend NO se incorpora al repositorio: se descarga aparte, se ejecuta como programa de
desarrollo y solo se usan sus funciones de descifrado y MAC (no su derivación de claves, que es
HMAC propia y no AN10922). OpskrOn aporta las claves de metadatos y de fichero ya derivadas.

Uso (con una copia de https://github.com/nfc-developer/sdm-backend y pycryptodome instalado):
  python3 scripts/sdm_contraste_sdm_backend.py RUTA_A_SDM_BACKEND
Sale con código 0 si todos los mensajes válidos se aceptan con el mismo UID y contador, y todos
los alterados (MAC, contador, UID o clave) se rechazan.
"""

import json
import shutil
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent


def main(ruta):
    ruta = Path(ruta).resolve()
    if not (ruta / "config.py").exists():
        shutil.copy(ruta / "config.dist.py", ruta / "config.py")
    sys.path.insert(0, str(ruta))
    from libsdm.sdm import InvalidMessage, ParamMode, decrypt_sun_message  # noqa: E402

    datos = json.loads((REPO / "supabase/tests/vectors/sdm_v1.json").read_text(encoding="utf-8"))

    def verificar(k_meta, k_file, picc, mac):
        return decrypt_sun_message(param_mode=ParamMode.SEPARATED, sdm_meta_read_key=bytes.fromhex(k_meta),
                                   sdm_file_read_key=lambda _uid: bytes.fromhex(k_file),
                                   picc_enc_data=bytes.fromhex(picc), sdmmac=bytes.fromhex(mac))

    casos = []
    for d in datos["diferencial"]:
        casos.append((d["k_meta"], d["k_file"], d["picc"], d["mac"], d["uid"], d["contador"]))
    claves = {(c["tenant"], c["uid"], c["epoca"], c["n"]): c["clave"] for c in datos["claves_derivadas"]}
    for f in datos["escenario"]:
        k_file = claves.get((f["tenant"], f["uid"], f["epoca"], 2))
        if k_file:
            casos.append((datos["k_meta"][f["tenant"]], k_file, f["picc"], f["mac"], f["uid"], f["contador"]))

    aceptados = rechazados = fallos = 0
    for k_meta, k_file, picc, mac, uid, ctr in casos:
        try:
            r = verificar(k_meta, k_file, picc, mac)
            if r["uid"].hex() == uid and r["read_ctr"] == ctr:
                aceptados += 1
            else:
                fallos += 1
                print("UID o contador distintos", uid, ctr, r)
        except InvalidMessage as e:
            fallos += 1
            print("rechazado un mensaje válido:", uid, ctr, e)
        # Alteraciones: MAC con un bit cambiado, PICCData con un bit cambiado y clave de fichero ajena.
        malos = [
            (k_meta, k_file, picc, format(int(mac, 16) ^ 1, "016x")),
            (k_meta, k_file, format(int(picc, 16) ^ (1 << 60), "032x"), mac),
            (k_meta, format(int(k_file, 16) ^ 1, "032x"), picc, mac),
        ]
        for m in malos:
            try:
                verificar(*m)
                fallos += 1
                print("aceptado un mensaje alterado:", uid, ctr, m)
            except InvalidMessage:
                rechazados += 1
    print(f"sdm-backend: {aceptados} válidos aceptados, {rechazados} alterados rechazados, {fallos} discrepancias")
    return 0 if fallos == 0 else 1


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1]))
