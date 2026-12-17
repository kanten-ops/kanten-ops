// Mensaje que firma el dispositivo para presentarse en una sesión. Es el mismo que verifica la función de borde
// (supabase/functions/_shared/acceso.ts); una prueba comprueba que coinciden byte a byte.
const UTF8 = new TextEncoder();

export function mensajeVinculo(sessionId: string, instante: string, nonce: string, spki: Uint8Array): Uint8Array {
  const cab = UTF8.encode(`KANTEN-ACCESO-V1\n${sessionId}\n${instante}\n${nonce}\n`);
  const out = new Uint8Array(cab.length + spki.length);
  out.set(cab);
  out.set(spki, cab.length);
  return out;
}

export const aBase64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b));

/** Nombre corto del aparato («Android · Chrome»). Solo familias, nunca la cadena completa del navegador ni la dirección IP. */
export function plataformaCorta(ua: string): string {
  const so = /iPhone|iPad|iPod/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "Dispositivo";
  const nav = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\/|CriOS\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "navegador";
  return `${so} · ${nav}`;
}

export const sessionIdDeToken = (token: string): string | null => {
  try {
    const carga = JSON.parse(atob((token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/")));
    return typeof carga.session_id === "string" ? carga.session_id : null;
  } catch {
    return null;
  }
};
