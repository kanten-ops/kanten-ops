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
