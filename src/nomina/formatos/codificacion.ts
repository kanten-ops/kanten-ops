// Codificación del texto de los archivos: UTF-8 (con o sin marca de orden de bytes) y Latin-1 (ISO-8859-1), que es la que piden
// todavía muchos programas de escritorio de gestoría. TextEncoder solo sabe UTF-8, así que Latin-1 se escribe a mano: cada carácter
// hasta U+00FF es un byte; lo que no cabe (por ejemplo «€» o «ł») se sustituye por «?» y se cuenta para avisar a quien exporta.
export type Codificacion = "utf-8" | "utf-8-bom" | "latin1";

export interface Codificado { bytes: Uint8Array; sustituidos: number }

export function codificarTexto(texto: string, cod: Codificacion): Codificado {
  if (cod === "latin1") {
    const out = new Uint8Array(texto.length);
    let n = 0;
    let sust = 0;
    for (const ch of texto) {
      const c = ch.codePointAt(0)!;
      if (c <= 0xff) out[n++] = c;
      else { out[n++] = 0x3f; sust++; }
    }
    return { bytes: out.slice(0, n), sustituidos: sust };
  }
  const cuerpo = new TextEncoder().encode(texto);
  if (cod === "utf-8-bom") {
    const out = new Uint8Array(cuerpo.length + 3);
    out.set([0xef, 0xbb, 0xbf]);
    out.set(cuerpo, 3);
    return { bytes: out, sustituidos: 0 };
  }
  return { bytes: cuerpo, sustituidos: 0 };
}

/** Lee un archivo de texto cuya codificación no se conoce: marca UTF-8, UTF-8 válido o, si no lo es, Latin-1. */
export function decodificarTexto(bytes: Uint8Array): { texto: string; codificacion: Codificacion } {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return { texto: new TextDecoder("utf-8").decode(bytes.subarray(3)), codificacion: "utf-8-bom" };
  }
  try {
    return { texto: new TextDecoder("utf-8", { fatal: true }).decode(bytes), codificacion: "utf-8" };
  } catch {
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    return { texto: s, codificacion: "latin1" };
  }
}
