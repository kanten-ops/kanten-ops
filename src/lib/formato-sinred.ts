/** «17/12 10:32»: fecha y hora corta del teléfono para marcar cuándo se actualizó una copia local. */
export function hora(ms: number): string {
  return new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
}

/** Solo la hora si es de hoy, y la fecha con hora si no. */
export function horaCorta(ms: number, ahora: number = Date.now()): string {
  const f = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit" });
  const mismoDia = new Date(ms).toDateString() === new Date(ahora).toDateString();
  return mismoDia ? `hoy a las ${f.format(new Date(ms))}` : `el ${hora(ms)}`;
}
