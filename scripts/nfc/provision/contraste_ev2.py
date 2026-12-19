#!/usr/bin/env python3
"""Contraste independiente del canal seguro EV2 de la herramienta de provisión.

Lee por la entrada estándar una lista JSON de casos y, con una implementación escrita aparte en Python (librería `cryptography`, que trae su
propio AES y su propio CMAC, distintos de los de WebCrypto y de node:crypto; el CRC32 sale de zlib), calcula lo que debería salir de ev2.mjs,
de ntag424.mjs y de ajustes.mjs. Escribe una lista JSON con una salida por caso. Solo claves ficticias. No se distribuye con el producto.

Casos (campo "tipo"), todo en hexadecimal salvo los números:
  sesion          kx, rnd_a, rnd_b                                    -> enc, mac (claves de sesión)
  auth2           kx, rnd_a, rnd_b                                    -> apdu (segunda parte de AuthenticateEV2First)
  mac_orden       mac, ins, ctr, ti, cab, datos                       -> mac (8 bytes)
  mac_respuesta   mac, rc, ctr, ti, datos                             -> mac (8 bytes; ctr es el contador YA incrementado)
  cifrar_orden    enc, ti, ctr, datos                                 -> cifrado (con relleno método 2)
  cambiar_clave   enc, mac, ti, ctr, ranura, nueva, vieja, version    -> apdu completa de ChangeKey
  cambiar_ajustes enc, mac, ti, ctr, fichero, datos                   -> apdu completa de ChangeFileSettings
  crc32nk         datos                                               -> crc (4 bytes)
  ajustes_sdm     off_picc, off_entrada_mac, off_mac                  -> datos de ChangeFileSettings (15 bytes)
"""
import json
import sys
import zlib

from cryptography.hazmat.primitives import cmac as _cmac
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

H = bytes.fromhex


def cmac(k, m):
    c = _cmac.CMAC(algorithms.AES(k))
    c.update(m)
    return c.finalize()


def cbc(k, iv, d, cifrar=True):
    c = Cipher(algorithms.AES(k), modes.CBC(iv))
    o = c.encryptor() if cifrar else c.decryptor()
    return o.update(d) + o.finalize()


def trunc(t):
    # MACt: se conservan los bytes de índice impar contando desde 0 (1, 3, 5 ... 15).
    return bytes(t[i] for i in range(1, 16, 2))


def sv(pref, ra, rb):
    xored = bytes(a ^ b for a, b in zip(ra[2:8], rb[0:6]))
    return pref + bytes([0x00, 0x01, 0x00, 0x80]) + ra[0:2] + xored + rb[6:16] + ra[8:16]


def sesion(kx, ra, rb):
    return cmac(kx, sv(bytes([0xA5, 0x5A]), ra, rb)), cmac(kx, sv(bytes([0x5A, 0xA5]), ra, rb))


def pad(d):
    # ISO/IEC 9797-1 método 2: siempre se añade al menos el byte 0x80.
    d = d + b"\x80"
    return d + bytes(-len(d) % 16)


def iv_orden(enc, ti, ctr):
    return cbc(enc, bytes(16), bytes([0xA5, 0x5A]) + ti + ctr.to_bytes(2, "little") + bytes(8))


def mac_orden(mac, ins, ctr, ti, cab, datos):
    return trunc(cmac(mac, bytes([ins]) + ctr.to_bytes(2, "little") + ti + cab + datos))


def apdu(ins, cuerpo):
    return bytes([0x90, ins, 0x00, 0x00, len(cuerpo)]) + cuerpo + b"\x00"


def crc32nk(d):
    # CRC-32 estándar sin la inversión final (el valor de zlib, invertido), con el byte menos significativo primero.
    return ((zlib.crc32(d) & 0xFFFFFFFF) ^ 0xFFFFFFFF).to_bytes(4, "little")


def u24(n):
    return n.to_bytes(3, "little")


def resolver(c):
    t = c["tipo"]
    if t == "sesion":
        e, m = sesion(H(c["kx"]), H(c["rnd_a"]), H(c["rnd_b"]))
        return {"enc": e.hex(), "mac": m.hex()}
    if t == "auth2":
        ra, rb = H(c["rnd_a"]), H(c["rnd_b"])
        return {"apdu": apdu(0xAF, cbc(H(c["kx"]), bytes(16), ra + rb[1:] + rb[:1])).hex()}
    if t == "mac_orden":
        return {"mac": mac_orden(H(c["mac"]), c["ins"], c["ctr"], H(c["ti"]), H(c["cab"]), H(c["datos"])).hex()}
    if t == "mac_respuesta":
        entrada = bytes([c["rc"]]) + c["ctr"].to_bytes(2, "little") + H(c["ti"]) + H(c["datos"])
        return {"mac": trunc(cmac(H(c["mac"]), entrada)).hex()}
    if t == "cifrar_orden":
        enc, ti = H(c["enc"]), H(c["ti"])
        return {"cifrado": cbc(enc, iv_orden(enc, ti, c["ctr"]), pad(H(c["datos"]))).hex()}
    if t == "cambiar_clave":
        enc, mac, ti = H(c["enc"]), H(c["mac"]), H(c["ti"])
        nueva = H(c["nueva"])
        if c["ranura"] == 0:
            plano = nueva + bytes([c["version"]])
        else:
            xor = bytes(a ^ b for a, b in zip(nueva, H(c["vieja"])))
            plano = xor + bytes([c["version"]]) + crc32nk(nueva)
        ct = cbc(enc, iv_orden(enc, ti, c["ctr"]), pad(plano))
        cab = bytes([c["ranura"]])
        return {"apdu": apdu(0xC4, cab + ct + mac_orden(mac, 0xC4, c["ctr"], ti, cab, ct)).hex()}
    if t == "cambiar_ajustes":
        enc, mac, ti = H(c["enc"]), H(c["mac"]), H(c["ti"])
        ct = cbc(enc, iv_orden(enc, ti, c["ctr"]), pad(H(c["datos"])))
        cab = bytes([c["fichero"]])
        return {"apdu": apdu(0x5F, cab + ct + mac_orden(mac, 0x5F, c["ctr"], ti, cab, ct)).hex()}
    if t == "crc32nk":
        return {"crc": crc32nk(H(c["datos"])).hex()}
    if t == "ajustes_sdm":
        # FileOption 40h (SDM, en claro); derechos [RW=0|Change=0] [Read=E|Write=F]; SDMOptions C1h; SDMAccessRights [F|CtrRet=F] [Meta=1|File=2].
        d = bytes([0x40, 0x00, 0xEF, 0xC1, 0xFF, 0x12]) + u24(c["off_picc"]) + u24(c["off_entrada_mac"]) + u24(c["off_mac"])
        return {"datos": d.hex()}
    raise ValueError(f"tipo desconocido: {t}")


if __name__ == "__main__":
    json.dump([resolver(c) for c in json.load(sys.stdin)], sys.stdout)
