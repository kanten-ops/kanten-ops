#!/usr/bin/env python3
"""Contraste independiente de los mensajes del simulador de etiqueta NFC.

Lee por la entrada estándar una lista JSON de casos {maestra, uid, epoca, sdm} (hexadecimal) y, con la implementación del oráculo
(scripts/sdm_oraculo.py, escrita aparte sobre la librería `cryptography`, que trae su propio AES y su propio CMAC, distintos de pgcrypto y
de WebCrypto), comprueba cada mensaje: descifra PICCData con la clave de metadatos, exige la etiqueta 0xC7 y el UID, y recalcula el MAC con
la clave de fichero derivada por UID y época. Escribe en la salida estándar una lista JSON de {valido, uid, contador}.
Solo claves ficticias. No se distribuye con el producto.
"""
import importlib.util
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
espec = importlib.util.spec_from_file_location("sdm_oraculo", RAIZ / "sdm_oraculo.py")
oraculo = importlib.util.module_from_spec(espec)
espec.loader.exec_module(oraculo)


def verificar(caso):
    maestra, uid, epoca = bytes.fromhex(caso["maestra"]), bytes.fromhex(caso["uid"]), int(caso["epoca"])
    picc_hex, mac_hex = caso["sdm"].split(":")
    p = oraculo.sdm_descifrar_picc(oraculo.k_meta(maestra), bytes.fromhex(picc_hex))
    if p["etiqueta"] != 0xC7 or p["uid"] != uid:
        return {"valido": False, "uid": p["uid"].hex(), "contador": p["contador"]}
    mac = oraculo.sdm_mac(oraculo.k_placa(maestra, uid, epoca, 2), uid, p["ctr_le"])
    return {"valido": mac.hex() == mac_hex, "uid": p["uid"].hex(), "contador": p["contador"]}


if __name__ == "__main__":
    casos = json.load(sys.stdin)
    json.dump([verificar(c) for c in casos], sys.stdout)
