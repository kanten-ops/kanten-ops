// Normalización de lo que llega de un archivo de contactos o de una hoja de cálculo. Todo es puro
// (sin DOM ni red) para que lo pruebe node:test y lo use la consola igual que cualquier otra capa.
//
// El formato de referencia es el de un exportador de contactos de Wix (28 columnas): los teléfonos
// llegan con un apóstrofo inicial («'+593 99 …») porque el exportador protege la celda frente a
// Excel, y muchas filas traen solo el correo. Las reglas de abajo nacen de ese archivo.

const ACENTOS: Record<string, string> = {
  á: "a", à: "a", ä: "a", â: "a", é: "e", è: "e", ë: "e", ê: "e", í: "i", ì: "i", ï: "i", î: "i",
  ó: "o", ò: "o", ö: "o", ô: "o", ú: "u", ù: "u", ü: "u", û: "u", ñ: "n", ç: "c",
};

/** Minúsculas, sin acentos y con los espacios colapsados. Sirve para comparar nombres y cabeceras. */
export function clave(texto: string): string {
  return texto.toLowerCase().replace(/[áàäâéèëêíìïîóòöôúùüûñç]/g, (c) => ACENTOS[c] ?? c).replace(/[_\-./]+/g, " ").replace(/\s+/g, " ").trim();
}

export function limpiar(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  return String(valor).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

const RE_CORREO = /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;

export function normalizarCorreo(valor: unknown): string | null {
  const c = limpiar(valor).toLowerCase().replace(/^mailto:/, "");
  return c === "" ? null : c;
}

export function correoValido(c: string | null): boolean {
  return c !== null && c.length <= 254 && RE_CORREO.test(c);
}

/**
 * Teléfonos de una celda. Admite varios separados por «;», «/» o saltos de línea. Quita el
 * apóstrofo inicial de los exportadores, espacios, guiones, puntos y paréntesis, y conserva el «+»
 * inicial. Devuelve los válidos (entre 7 y 15 dígitos) y cuántos descartó.
 */
export function normalizarTelefonos(valor: unknown): { validos: string[]; descartados: number } {
  const crudo = String(valor ?? "");
  const trozos = crudo.split(/[;/\n]+/).map((t) => t.trim()).filter((t) => t !== "");
  const validos: string[] = [];
  let descartados = 0;
  for (const t of trozos) {
    const sinApostrofo = t.replace(/^['’`´]+/, "");
    const mas = /^\s*(\+|00)/.test(sinApostrofo);
    const digitos = sinApostrofo.replace(/^\s*(\+|00)/, "").replace(/\D/g, "");
    if (digitos.length < 7 || digitos.length > 15) {
      descartados++;
      continue;
    }
    const tel = (mas ? "+" : "") + digitos;
    if (!validos.includes(tel)) validos.push(tel);
  }
  return { validos, descartados };
}

function capitalizar(p: string): string {
  return p.length === 0 ? p : p[0]!.toUpperCase() + p.slice(1);
}

/** «juan.perez_ruiz@x.es» → «Juan Perez Ruiz». Solo cuando la persona lo pide: es una aproximación. */
export function nombreDesdeCorreo(correo: string): string {
  const local = correo.split("@")[0] ?? "";
  return local.replace(/\+.*$/, "").split(/[._-]+/).filter((p) => /[a-z]/i.test(p)).map(capitalizar).join(" ").trim();
}

/** Separa un nombre completo en nombre y apellido por un criterio simple (se puede corregir a mano). */
export function separarNombre(completo: string): { nombre: string; apellido: string } {
  const t = limpiar(completo).split(" ").filter(Boolean);
  if (t.length <= 1) return { nombre: t.join(" "), apellido: "" };
  if (t.length === 2) return { nombre: t[0]!, apellido: t[1]! };
  if (t.length === 3) return { nombre: t[0]!, apellido: t.slice(1).join(" ") };
  return { nombre: t.slice(0, 2).join(" "), apellido: t.slice(2).join(" ") };
}

/** Lista de una celda (equipos): separa por «;» o «|» y quita repetidos. */
export function listaDeCelda(valor: unknown): string[] {
  const r: string[] = [];
  for (const p of String(valor ?? "").split(/[;|\n]+/)) {
    const l = limpiar(p);
    if (l !== "" && !r.some((x) => clave(x) === clave(l))) r.push(l);
  }
  return r;
}
