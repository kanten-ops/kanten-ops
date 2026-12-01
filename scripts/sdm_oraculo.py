#!/usr/bin/env python3
"""Oráculo de desarrollo para el verificador SDM/SUN de NTAG 424 DNA (subetapa 1.3).

Implementación propia, escrita desde la descripción de AN12196 (SDM/SUN), AN10922 (diversificación
de claves AES-128) y RFC 4493 (AES-CMAC). Usa solo la librería `cryptography` (Apache-2.0 o BSD-3),
que trae su propio CMAC y su propio AES, distintos de `pgcrypto` y de WebCrypto: por eso sirve de
contraste independiente de las implementaciones de Kanten en SQL y en TypeScript.

No se distribuye con el producto y no contiene ninguna clave real. Las claves son las de los
ejemplos públicos (claves a cero de AN12196, clave de ejemplo de AN10922) o se generan con una
semilla fija para el contraste diferencial.

Uso:
  python3 scripts/sdm_oraculo.py generar     # reescribe los vectores JSON y el fixture SQL
  python3 scripts/sdm_oraculo.py comprobar   # falla si los archivos no están al día
"""

import json
import random
import sys
from pathlib import Path

from cryptography.hazmat.primitives import cmac as _cmac
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

REPO = Path(__file__).resolve().parent.parent
JSON_OUT = REPO / "supabase/tests/vectors/sdm_v1.json"
SQL_OUT = REPO / "supabase/tests/database/fixtures/vectores_sdm.sql"

# ---------------------------------------------------------------------------
# Primitivas
# ---------------------------------------------------------------------------


def aes_ecb(k: bytes, b: bytes) -> bytes:
    e = Cipher(algorithms.AES(k), modes.ECB()).encryptor()
    return e.update(b) + e.finalize()


def aes_cbc_dec(k: bytes, iv: bytes, c: bytes) -> bytes:
    d = Cipher(algorithms.AES(k), modes.CBC(iv)).decryptor()
    return d.update(c) + d.finalize()


def aes_cbc_enc(k: bytes, iv: bytes, p: bytes) -> bytes:
    e = Cipher(algorithms.AES(k), modes.CBC(iv)).encryptor()
    return e.update(p) + e.finalize()


def cmac(k: bytes, m: bytes) -> bytes:
    c = _cmac.CMAC(algorithms.AES(k))
    c.update(m)
    return c.finalize()


def _dbl(b: bytes) -> bytes:
    n = int.from_bytes(b, "big") << 1
    if b[0] & 0x80:
        n ^= 0x87
    return (n & ((1 << 128) - 1)).to_bytes(16, "big")


def an10922_aes128(k: bytes, m: bytes) -> bytes:
    """Diversificación AES-128 de AN10922: D = 01 || M, relleno hasta 32 bytes con 80 00..,
    último bloque XOR K2 si hubo relleno o K1 si no, y CBC-MAC con IV cero. Se escribe a mano
    (no con cmac()) porque difiere de CMAC cuando D ocupa 16 bytes o menos."""
    if len(m) > 31:
        raise ValueError("M admite como máximo 31 bytes")
    k1 = _dbl(aes_ecb(k, bytes(16)))
    k2 = _dbl(k1)
    d = b"\x01" + m
    if len(d) < 32:
        d = d + b"\x80" + bytes(31 - len(d))
        sub = k2
    else:
        sub = k1
    d = d[:16] + bytes(x ^ y for x, y in zip(d[16:], sub))
    return aes_cbc_enc(k, bytes(16), d)[16:32]


# ---------------------------------------------------------------------------
# SDM/SUN (AN12196, modo AES, PICCData cifrado)
# ---------------------------------------------------------------------------


def sdm_descifrar_picc(k_meta: bytes, picc_enc: bytes) -> dict:
    p = aes_cbc_dec(k_meta, bytes(16), picc_enc)
    return {"etiqueta": p[0], "uid": p[1:8], "ctr_le": p[8:11], "contador": int.from_bytes(p[8:11], "little")}


def sdm_clave_sesion_mac(k_file: bytes, uid: bytes, ctr_le: bytes) -> bytes:
    # SV2 = 3C C3 00 01 00 80 || UID (7) || SDMReadCtr (3, LSB primero): 16 bytes exactos.
    return cmac(k_file, bytes.fromhex("3CC300010080") + uid + ctr_le)


def sdm_mac(k_file: bytes, uid: bytes, ctr_le: bytes, entrada: bytes = b"") -> bytes:
    t = cmac(sdm_clave_sesion_mac(k_file, uid, ctr_le), entrada)
    return bytes(t[i] for i in range(1, 16, 2))


def sdm_cifrar_picc(k_meta: bytes, uid: bytes, contador: int, relleno: bytes) -> bytes:
    """Lo que hace la etiqueta: PICCData = C7 || UID || contador (LE) || 5 bytes aleatorios."""
    p = b"\xC7" + uid + contador.to_bytes(3, "little") + relleno
    return aes_cbc_enc(k_meta, bytes(16), p)


# ---------------------------------------------------------------------------
# Derivación de claves de Kanten (versión kanten-sdm-v1)
# ---------------------------------------------------------------------------
# Clave maestra AES-128 por cliente y versión. Nunca sale del servidor ni se guarda en claro.
#   K_meta            = AN10922(K_maestra, 'KANTEN-SDM-META1')            (ranura 1 de la placa)
#   K_placa(uid,e,n)  = AN10922(K_maestra, UID || época (4, BE) || n || 'KANTEN-SDM')
#                       para n = 0, 2, 3, 4 (la 2 es la de MAC del fichero, SDMFileRead)
# La clave de metadatos no depende del UID porque hay que descifrar PICCData antes de conocerlo.

M_META = b"KANTEN-SDM-META1"
SUFIJO_PLACA = b"KANTEN-SDM"


def k_meta(maestra: bytes) -> bytes:
    return an10922_aes128(maestra, M_META)


def k_placa(maestra: bytes, uid: bytes, epoca: int, n: int) -> bytes:
    if n == 1:
        return k_meta(maestra)
    return an10922_aes128(maestra, uid + epoca.to_bytes(4, "big") + bytes([n]) + SUFIJO_PLACA)


def mensaje_kanten(maestra: bytes, uid: bytes, epoca: int, contador: int, relleno: bytes):
    picc = sdm_cifrar_picc(k_meta(maestra), uid, contador, relleno)
    mac = sdm_mac(k_placa(maestra, uid, epoca, 2), uid, contador.to_bytes(3, "little"))
    return picc, mac


# ---------------------------------------------------------------------------
# Vectores
# ---------------------------------------------------------------------------

H = bytes.hex

# RFC 4493, sección 4. Valores esperados tomados de la RFC [R: recordados, confirmados al
# coincidir con el CMAC de `cryptography` y con el cálculo manual de este archivo].
RFC4493 = [
    ("", "bb1d6929e95937287fa37d129b756746"),
    ("6bc1bee22e409f96e93d7e117393172a", "070a16b46b4d4144f79bdd9dd04a287c"),
    ("6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e5130c81c46a35ce411",
     "dfa66747de9ae63030ca32611497c827"),
    ("6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e51"
     "30c81c46a35ce411e5fbc1191a0a52eff69f2445df4f9b17ad2b417be66c3710",
     "51f0bebf7e3b9d92fc49741779363cfe"),
]
RFC4493_K = "2b7e151628aed2a6abf7158809cf4f3c"

# Fuentes: AN12196 p.11 y 14 a 16 (claves a cero), recogido en FUENTES_NXP.md y en la prueba
# C-B-09 del modelo C, y repetido de forma independiente en D-039. Los demás, de las pruebas de
# sdm-backend (MIT, tests/test_libsdm.py), que es el primer contraste de la puerta de la 1.3.
SDM_PUBLICOS = [
    {"nombre": "an12196_sun1", "fuente": "AN12196 p.11-16 (R), D-039 (V)", "k_meta": "00" * 16,
     "k_file": "00" * 16, "picc": "ef963ff7828658a599f3041510671e88", "entrada": "",
     "mac": "94eed9ee65337086", "uid": "04de5f1eacc040", "contador": 61},
    {"nombre": "sdmbackend_sun2", "fuente": "sdm-backend tests/test_libsdm.py test_sun2 (R)", "k_meta": "00" * 16,
     "k_file": "00" * 16, "picc": "fd91ec264309878be6345cbe53badf40",
     "entrada": b"CEE9A53E3E463EF1F459635736738962&cmac=".hex(),
     "mac": "ecc1e7f6c6c73bf6", "uid": "04958caa5c5e80", "contador": 8},
    {"nombre": "sdmbackend_sun3", "fuente": "sdm-backend tests/test_libsdm.py test_sun3_custom (R)",
     "k_meta": "42aff114f2cb3b6141be6dc95dfc5416", "k_file": "b62a9baf092439bd43c62aee96b970c5",
     "picc": "8acaddef0a9b62cdae39a16b83fc14de", "entrada": b"B8436E11F627BB7F543FCC0C1E0D1A89".hex(),
     "mac": "238b2543a8debad8", "uid": "041d3c8a2d6b80", "contador": 291},
]
# SDM sin cifrar (UID y contador en claro en la URL), sdm-backend test_plain_sdm (R).
SDM_PLANO = {"nombre": "sdmbackend_plano", "k_file": "00" * 16, "uid": "041e3c8a2d6b80", "contador": 6,
             "mac": "4b00064004b0b3d3"}

# AN10922 p.7-8 [NV frente al PDF: el valor esperado se recordó y lo reproduce este oráculo].
AN10922 = {"k": "00112233445566778899aabbccddeeff", "m": "04782e21801d80" + "3042f5" + "4e585020416275",
           "esperado": "a8dd63a3b89d54b37ca802473fda9175"}

# Claves maestras ficticias de los dos clientes de las pruebas pgTAP. A: ceros (AN12196).
# B: la clave de ejemplo de AN10922. Ninguna es un secreto.
MAESTRA = {"a": bytes(16), "b": bytes.fromhex("00112233445566778899aabbccddeeff")}
UIDS = {
    "a1": "04a10000000001", "a2": "04a10000000002", "a3": "04a10000000003", "a4": "04a10000000004",
    "b1": "04b10000000001",
}


def escenario():
    """Mensajes de placa que el fixture SQL usa para las pruebas de contadores, épocas y estados.
    El relleno de PICCData sale de una semilla fija para que el archivo sea reproducible."""
    rnd = random.Random(20261201)
    filas = []

    def add(nombre, t, placa, epoca, ctr):
        relleno = bytes(rnd.randrange(256) for _ in range(5))
        picc, mac = mensaje_kanten(MAESTRA[t], bytes.fromhex(UIDS[placa]), epoca, ctr, relleno)
        filas.append({"nombre": nombre, "tenant": t, "placa": placa, "uid": UIDS[placa], "epoca": epoca,
                      "contador": ctr, "picc": H(picc), "mac": H(mac)})

    for c in (1, 2, 3, 4, 5, 6, 7, 8, 10, 200, 201):
        add(f"a1_e1_c{c}", "a", "a1", 1, c)
    for c in (1, 2, 3):
        add(f"a1_e2_c{c}", "a", "a1", 2, c)
    for c in (1, 2):
        add(f"a2_e1_c{c}", "a", "a2", 1, c)
        add(f"a3_e1_c{c}", "a", "a3", 1, c)
        add(f"a4_e1_c{c}", "a", "a4", 1, c)
        add(f"b1_e1_c{c}", "b", "b1", 1, c)
    # El mismo UID de B leído con la maestra de A: lo que haría quien copia el UID en otra etiqueta.
    add("b1_con_maestra_a", "a", "b1", 1, 3)
    add("a1_e1_c16777215", "a", "a1", 1, 0xFFFFFF)
    return filas


def claves_derivadas():
    out = []
    for t, placa, epoca in (("a", "a1", 1), ("a", "a1", 2), ("b", "b1", 1)):
        for n in range(5):
            out.append({"tenant": t, "uid": UIDS[placa], "epoca": epoca, "n": n,
                        "clave": H(k_placa(MAESTRA[t], bytes.fromhex(UIDS[placa]), epoca, n))})
    return out


def diferencial(n=200):
    """Mensajes con maestras, UID, épocas y contadores aleatorios, para el contraste con SQL,
    con TypeScript y con sdm-backend."""
    rnd = random.Random(424)
    out = []
    for _ in range(n):
        maestra = bytes(rnd.randrange(256) for _ in range(16))
        uid = bytes([0x04]) + bytes(rnd.randrange(256) for _ in range(6))
        epoca = rnd.randrange(1, 1 << 31)
        ctr = rnd.randrange(0, 1 << 24)
        relleno = bytes(rnd.randrange(256) for _ in range(5))
        picc, mac = mensaje_kanten(maestra, uid, epoca, ctr, relleno)
        out.append({"maestra": H(maestra), "uid": H(uid), "epoca": epoca, "contador": ctr,
                    "k_meta": H(k_meta(maestra)), "k_file": H(k_placa(maestra, uid, epoca, 2)),
                    "picc": H(picc), "mac": H(mac)})
    return out


def comprobar_publicos():
    """Falla si el oráculo no reproduce los vectores publicados."""
    k = bytes.fromhex(RFC4493_K)
    for m, t in RFC4493:
        assert H(cmac(k, bytes.fromhex(m))) == t, ("rfc4493", m)
    assert H(an10922_aes128(bytes.fromhex(AN10922["k"]), bytes.fromhex(AN10922["m"]))) == AN10922["esperado"]
    # AN10922 con D de 32 bytes exactos coincide con CMAC; con D corto, no (rama de relleno).
    m31 = bytes(range(31))
    assert an10922_aes128(k, m31) == cmac(k, b"\x01" + m31)
    for v in SDM_PUBLICOS:
        p = sdm_descifrar_picc(bytes.fromhex(v["k_meta"]), bytes.fromhex(v["picc"]))
        assert p["etiqueta"] == 0xC7 and H(p["uid"]) == v["uid"] and p["contador"] == v["contador"], v["nombre"]
        assert H(sdm_mac(bytes.fromhex(v["k_file"]), p["uid"], p["ctr_le"], bytes.fromhex(v["entrada"]))) == v["mac"], v["nombre"]
    v = SDM_PLANO
    assert H(sdm_mac(bytes.fromhex(v["k_file"]), bytes.fromhex(v["uid"]), v["contador"].to_bytes(3, "little"))) == v["mac"]


def construir():
    comprobar_publicos()
    datos = {
        "version": "kanten-sdm-v1",
        "procedencia": {
            "rfc4493": "RFC 4493 sección 4",
            "an10922": "AN10922 p.7-8, valor esperado NV frente al PDF",
            "an12196": "AN12196 p.11-16 vía FUENTES_NXP.md y D-039",
            "sdm_backend": "github.com/nfc-developer/sdm-backend tests/test_libsdm.py, MIT, Copyright (c) 2019 Michał Leszczyński",
            "kanten": "generados por este oráculo con claves ficticias y semilla fija",
        },
        "rfc4493": {"k": RFC4493_K, "casos": [{"m": m, "t": t} for m, t in RFC4493]},
        "an10922": AN10922,
        "sdm_publicos": SDM_PUBLICOS,
        "sdm_plano": SDM_PLANO,
        "maestras": {t: H(k) for t, k in MAESTRA.items()},
        "k_meta": {t: H(k_meta(k)) for t, k in MAESTRA.items()},
        "claves_derivadas": claves_derivadas(),
        "escenario": escenario(),
        "diferencial": diferencial(),
    }
    js = json.dumps(datos, indent=1, ensure_ascii=False) + "\n"

    q = lambda s: "'" + str(s).replace("'", "''") + "'"
    sql = ["-- GENERADO por scripts/sdm_oraculo.py desde supabase/tests/vectors/sdm_v1.json. No editar.",
           "-- Claves ficticias: ceros (AN12196) y la de ejemplo de AN10922. Ningún secreto real."]
    sql.append("create temp table vec_cmac (k bytea, m bytea, t bytea);")
    for m, t in RFC4493:
        sql.append(f"insert into vec_cmac values (decode({q(RFC4493_K)},'hex'), decode({q(m)},'hex'), decode({q(t)},'hex'));")
    sql.append("create temp table vec_an10922 (k bytea, m bytea, esperado bytea);")
    sql.append(f"insert into vec_an10922 values (decode({q(AN10922['k'])},'hex'), decode({q(AN10922['m'])},'hex'), decode({q(AN10922['esperado'])},'hex'));")
    sql.append("create temp table vec_sdm (nombre text, k_meta bytea, k_file bytea, picc bytea, entrada bytea, mac bytea, uid bytea, contador int);")
    for v in SDM_PUBLICOS:
        sql.append("insert into vec_sdm values ({}, decode({},'hex'), decode({},'hex'), decode({},'hex'), decode({},'hex'), decode({},'hex'), decode({},'hex'), {});".format(
            q(v["nombre"]), q(v["k_meta"]), q(v["k_file"]), q(v["picc"]), q(v["entrada"]), q(v["mac"]), q(v["uid"]), v["contador"]))
    sql.append("create temp table vec_sdm_plano (k_file bytea, uid bytea, contador int, mac bytea);")
    sql.append(f"insert into vec_sdm_plano values (decode({q(SDM_PLANO['k_file'])},'hex'), decode({q(SDM_PLANO['uid'])},'hex'), {SDM_PLANO['contador']}, decode({q(SDM_PLANO['mac'])},'hex'));")
    sql.append("create temp table vec_maestra (tenant text, clave bytea, k_meta bytea);")
    for t, k in MAESTRA.items():
        sql.append(f"insert into vec_maestra values ({q(t)}, decode({q(H(k))},'hex'), decode({q(H(k_meta(k)))},'hex'));")
    sql.append("create temp table vec_clave (tenant text, uid bytea, epoca int, n int, clave bytea);")
    for c in datos["claves_derivadas"]:
        sql.append(f"insert into vec_clave values ({q(c['tenant'])}, decode({q(c['uid'])},'hex'), {c['epoca']}, {c['n']}, decode({q(c['clave'])},'hex'));")
    sql.append("create temp table vec_msg (nombre text primary key, tenant text, placa text, uid bytea, epoca int, contador int, picc text, mac text);")
    for f in datos["escenario"]:
        sql.append("insert into vec_msg values ({}, {}, {}, decode({},'hex'), {}, {}, {}, {});".format(
            q(f["nombre"]), q(f["tenant"]), q(f["placa"]), q(f["uid"]), f["epoca"], f["contador"], q(f["picc"]), q(f["mac"])))
    sql.append("create temp table vec_dif (maestra bytea, uid bytea, epoca int, contador int, k_meta bytea, k_file bytea, picc bytea, mac bytea);")
    for d in datos["diferencial"]:
        sql.append("insert into vec_dif values (decode({},'hex'), decode({},'hex'), {}, {}, decode({},'hex'), decode({},'hex'), decode({},'hex'), decode({},'hex'));".format(
            q(d["maestra"]), q(d["uid"]), d["epoca"], d["contador"], q(d["k_meta"]), q(d["k_file"]), q(d["picc"]), q(d["mac"])))
    sql.append("grant select on vec_cmac, vec_an10922, vec_sdm, vec_sdm_plano, vec_maestra, vec_clave, vec_msg, vec_dif to public;")
    return js, "\n".join(sql) + "\n"


def main(argv):
    orden = argv[1] if len(argv) > 1 else "comprobar"
    js, sql = construir()
    if orden == "generar":
        JSON_OUT.write_text(js, encoding="utf-8")
        SQL_OUT.write_text(sql, encoding="utf-8")
        print(f"escritos {JSON_OUT.relative_to(REPO)} y {SQL_OUT.relative_to(REPO)}")
        return 0
    if orden == "comprobar":
        ok = JSON_OUT.exists() and JSON_OUT.read_text(encoding="utf-8") == js \
            and SQL_OUT.exists() and SQL_OUT.read_text(encoding="utf-8") == sql
        print("vectores publicados reproducidos; archivos " + ("al día" if ok else "DESACTUALIZADOS"))
        return 0 if ok else 1
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
