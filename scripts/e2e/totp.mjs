// TOTP (RFC 6238, SHA-1, 30 s, 6 dígitos) para el servidor simulado y el recorrido de navegador.
import { createHmac } from "node:crypto";

function base32(s) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of s.replace(/=+$/, "")) bits += A.indexOf(c).toString(2).padStart(5, "0");
  return Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)));
}

export function totp(secreto, t = Date.now()) {
  const c = Buffer.alloc(8);
  c.writeBigUInt64BE(BigInt(Math.floor(t / 1000 / 30)));
  const h = createHmac("sha1", base32(secreto)).update(c).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export const totpValido = (secreto, codigo) => [-1, 0, 1].some((d) => totp(secreto, Date.now() + d * 30_000) === codigo);

// Secreto TOTP fijo del administrador del cliente A de la empresa simulada (base32). Solo de prueba.
export const TOTP_ADMIN_A = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
