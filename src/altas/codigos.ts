// Códigos de invitación y de recuperación: formato XXXX-XXXX-XXXX con un alfabeto sin letras que se
// confunden (sin I, L, O, U, 0 ni 1). La base los genera y los guarda solo como SHA-256; aquí se
// leen lo que escribe o pega una persona y se arma el enlace que se imprime o se muestra como QR.
export const ALFABETO = "ABCDEFGHJKMNPQRSTVWXYZ23456789";

export function normalizarCodigo(texto: string): string {
  return texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function formatearCodigo(texto: string): string {
  const n = normalizarCodigo(texto).slice(0, 12);
  return [n.slice(0, 4), n.slice(4, 8), n.slice(8, 12)].filter((p) => p !== "").join("-");
}

export function codigoValido(texto: string): boolean {
  const n = normalizarCodigo(texto);
  return n.length === 12 && [...n].every((c) => ALFABETO.includes(c));
}

/** Acepta un código suelto o un enlace de invitación entero y devuelve el código formateado. */
export function codigoDeEntrada(texto: string): string {
  const t = texto.trim();
  try {
    const u = new URL(t);
    const c = u.searchParams.get("c");
    if (c) return formatearCodigo(c);
  } catch {
    // no era un enlace
  }
  return formatearCodigo(t);
}

export function enlaceInvitacion(origen: string, codigo: string): string {
  return `${origen.replace(/\/+$/, "")}/acceso/invitacion?c=${encodeURIComponent(formatearCodigo(codigo))}`;
}

export function enlaceRecuperacion(origen: string, codigo: string): string {
  return `${origen.replace(/\/+$/, "")}/acceso/invitacion/recuperar?c=${encodeURIComponent(formatearCodigo(codigo))}`;
}

const COMUNES = new Set(["password12", "contrasena1", "1234567890", "qwertyuiop", "0123456789", "kantenops12"]);

/** Reglas de contraseña del alta por código (la función de borde las repite en el servidor). */
export function problemaDeClave(clave: string, correo: string): string | null {
  if (clave.length < 10) return "clave_corta";
  if (clave.toLowerCase() === correo.trim().toLowerCase()) return "clave_igual_correo";
  if (COMUNES.has(clave.toLowerCase()) || /^(.)\1+$/.test(clave)) return "clave_comun";
  return null;
}
