// Formato de fechas, horas y cifras con la zona horaria de la sede (los servidores guardan instantes).
export const ZONA = "Europe/Madrid";

export function fechaLarga(iso: string, zona = ZONA): string {
  const f = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  return new Intl.DateTimeFormat("es-ES", { timeZone: iso.length === 10 ? "UTC" : zona, day: "numeric", month: "short", year: "numeric" }).format(f).replace(/\./g, "");
}
export function fechaCorta(iso: string | null | undefined, zona = ZONA): string {
  if (!iso) return "";
  const f = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  return new Intl.DateTimeFormat("es-ES", { timeZone: iso.length === 10 ? "UTC" : zona, day: "2-digit", month: "2-digit", year: "numeric" }).format(f);
}
export function hora(iso: string | null | undefined, zona = ZONA): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("es-ES", { timeZone: zona, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}
export function fechaHora(iso: string | null | undefined, zona = ZONA): string {
  return iso ? `${fechaCorta(iso, zona)} ${hora(iso, zona)}` : "";
}
/** Huella corta para leer en voz alta: 4 + 4 caracteres, como en el informe de referencia. */
export const huellaCorta = (h: string): string => `${h.slice(0, 4)}-${h.slice(4, 8)}`;
export const duracionTexto = (min: number | null): string => (min === null ? "" : min < 1 ? "menos de 1 min" : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`);

/** Cómo se comprobó la llegada, en una frase para el informe. Los informes anteriores (sin garantía) conservan su redacción. */
export function textoLlegada(i: { geocerca: string | null; llegada_garantia?: number | null; llegada_origen?: string | null; llegada_con_llave?: boolean }): string {
  const donde = i.geocerca === "dentro" ? "dentro del inmueble" : i.geocerca === "fuera" ? "fuera de la zona del inmueble" : "sin ubicación comprobada";
  if (i.llegada_garantia === null || i.llegada_garantia === undefined) return i.geocerca === "dentro" ? "llegada comprobada dentro del inmueble" : i.geocerca === "fuera" ? "llegada fuera de la zona del inmueble" : "llegada sin ubicación comprobada";
  const como = i.llegada_con_llave ? "con la llave del teléfono" : i.llegada_origen === "servidor" ? "con la posición evaluada en el servidor" : "declarada por el teléfono";
  return `llegada ${como}, ${donde} (garantía ${i.llegada_garantia} de 5)`;
}
