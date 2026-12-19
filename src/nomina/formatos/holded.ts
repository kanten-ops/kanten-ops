// Cuerpo de las peticiones de la API de Holded para crear un fichaje de un empleado.
// Fuente leída el 19-12-2026 (V): https://www.holded.com/en-us/developers/api-reference/employee-time-tracking/create-a-time-entry-for-an-employee
//   POST https://api.holded.com/api/v2/employees/{employeeId}/times, ámbito team:time-tracking.write, cabecera Authorization: Bearer <clave>.
//   Cuerpo: start_at y end_at obligatorios, en hora local del usuario con formato ISO 8601 sin desfase («2026-03-01T09:00:00»); pauses[] opcional
//   con start_at y end_at del mismo formato. Un desfase («+00:00» o «Z») mueve la hora guardada por el desfase de la cuenta, así que se omite.
//   Respuestas: 201 {id}, 400, 401, 402 (Team Pro inactivo), 403, 404 (empleado inexistente, no reintentar), 422 (validación: fecha futura o
//   solapamiento, mostrar el mensaje tal cual), 429 (cupo del plan).
export interface TramoOpskron { inicio: string; fin: string; pausas?: { inicio: string; fin: string }[] }
export interface CuerpoHolded { start_at: string; end_at: string; pauses?: { start_at: string; end_at: string }[] }

/** Hora local de la zona, «AAAA-MM-DDTHH:MM:SS», a partir de un instante (cualquier ISO 8601 con zona). */
export function horaLocalSinDesfase(instante: string, zona = "Europe/Madrid"): string {
  const t = Date.parse(instante);
  if (Number.isNaN(t)) throw new Error(`Instante no válido: «${instante}»`);
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(t));
  const g = (tipo: string) => partes.find((p) => p.type === tipo)!.value;
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}:${g("second")}`;
}

export function cuerpoHolded(t: TramoOpskron, zona = "Europe/Madrid"): CuerpoHolded {
  const ini = Date.parse(t.inicio);
  const fin = Date.parse(t.fin);
  if (!(fin > ini)) throw new Error("El fichaje termina antes de empezar");
  const c: CuerpoHolded = { start_at: horaLocalSinDesfase(t.inicio, zona), end_at: horaLocalSinDesfase(t.fin, zona) };
  const pausas = (t.pausas ?? []).filter((p) => Date.parse(p.inicio) >= ini && Date.parse(p.fin) <= fin && Date.parse(p.fin) > Date.parse(p.inicio));
  if (pausas.length > 0) c.pauses = pausas.map((p) => ({ start_at: horaLocalSinDesfase(p.inicio, zona), end_at: horaLocalSinDesfase(p.fin, zona) }));
  return c;
}

export const RUTA_HOLDED = (employeeId: string) => `/api/v2/employees/${encodeURIComponent(employeeId)}/times`;
