// Fechas y horas de la planificación. Todo se calcula en la zona horaria de la sede, que es la
// que ve quien planifica y quien trabaja: un turno «de 08:00 a 16:00» es de la hora local de la
// sede, venga el navegador de donde venga. Funciones puras, sin DOM, para poder probarlas con node.
//
// Las fechas sin hora son texto «AAAA-MM-DD»; los instantes son texto ISO 8601 en UTC.

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

function partesFecha(f: string): [number, number, number] {
  const m = FECHA.exec(f);
  if (!m) throw new Error(`Fecha no válida: ${f}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

const dosDigitos = (n: number) => String(n).padStart(2, "0");

export function formatearFecha(d: Date): string {
  return `${d.getUTCFullYear()}-${dosDigitos(d.getUTCMonth() + 1)}-${dosDigitos(d.getUTCDate())}`;
}

export function sumarDias(fecha: string, n: number): string {
  const [a, m, d] = partesFecha(fecha);
  return formatearFecha(new Date(Date.UTC(a, m - 1, d + n)));
}

/** 0 = lunes … 6 = domingo. */
export function diaSemana(fecha: string): number {
  const [a, m, d] = partesFecha(fecha);
  return (new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7;
}

export function lunesDe(fecha: string): string {
  return sumarDias(fecha, -diaSemana(fecha));
}

export function diasEntre(desde: string, hasta: string): number {
  const [a1, m1, d1] = partesFecha(desde);
  const [a2, m2, d2] = partesFecha(hasta);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000);
}

const formateadores = new Map<string, Intl.DateTimeFormat>();
function formateador(tz: string): Intl.DateTimeFormat {
  let f = formateadores.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    formateadores.set(tz, f);
  }
  return f;
}

function partesEn(ms: number, tz: string) {
  const o: Record<string, number> = {};
  for (const p of formateador(tz).formatToParts(new Date(ms))) if (p.type !== "literal") o[p.type] = Number(p.value);
  return o as { year: number; month: number; day: number; hour: number; minute: number; second: number };
}

/** Desfase de la zona respecto de UTC en minutos, en ese instante. */
function desfaseMin(ms: number, tz: string): number {
  const p = partesEn(ms, tz);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000) / 60_000);
}

/** Fecha local (AAAA-MM-DD) de un instante en la zona dada. */
export function fechaLocal(instante: string, tz: string): string {
  const p = partesEn(Date.parse(instante), tz);
  return `${p.year}-${dosDigitos(p.month)}-${dosDigitos(p.day)}`;
}

/** Hora local (HH:MM) de un instante en la zona dada. */
export function horaLocal(instante: string, tz: string): string {
  const p = partesEn(Date.parse(instante), tz);
  return `${dosDigitos(p.hour)}:${dosDigitos(p.minute)}`;
}

/** Instante UTC de una fecha y una hora locales en la zona dada. Un hueco por cambio de hora se resuelve hacia delante. */
export function instanteDe(fecha: string, hora: string, tz: string): string {
  const [a, m, d] = partesFecha(fecha);
  const [hh, mm] = hora.split(":").map(Number) as [number, number];
  const local = Date.UTC(a, m - 1, d, hh, mm);
  let ms = local - desfaseMin(local, tz) * 60_000;
  // El desfase puede cambiar entre la estimación y el resultado (cambio de hora): se afina una vez.
  ms = local - desfaseMin(ms, tz) * 60_000;
  return new Date(ms).toISOString();
}

export function minutosEntre(inicio: string, fin: string): number {
  return Math.round((Date.parse(fin) - Date.parse(inicio)) / 60_000);
}

/** Mueve un instante a otro día local conservando la hora local. */
export function moverADia(instante: string, tz: string, fechaDestino: string): string {
  return instanteDe(fechaDestino, horaLocal(instante, tz), tz);
}

/** «8 h 30 min», «45 min», «8 h». */
export function formatearDuracion(min: number): string {
  const h = Math.floor(Math.abs(min) / 60);
  const m = Math.abs(min) % 60;
  const s = min < 0 ? "-" : "";
  if (h === 0) return `${s}${m} min`;
  return m === 0 ? `${s}${h} h` : `${s}${h} h ${m} min`;
}

const DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"] as const;
const DIAS_LARGOS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"] as const;
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"] as const;

export const diaCorto = (fecha: string) => DIAS[diaSemana(fecha)]!;
export const diaLargo = (fecha: string) => DIAS_LARGOS[diaSemana(fecha)]!;
/** «17 dic». */
export function diaMes(fecha: string): string {
  const [, m, d] = partesFecha(fecha);
  return `${d} ${MESES[m - 1]!}`;
}
/** «15 – 21 dic 2026». */
export function rangoSemana(desde: string): string {
  const hasta = sumarDias(desde, 6);
  const [a1, m1, d1] = partesFecha(desde);
  const [a2, m2, d2] = partesFecha(hasta);
  if (m1 === m2) return `${d1} – ${d2} ${MESES[m2 - 1]!} ${a2}`;
  return a1 === a2 ? `${d1} ${MESES[m1 - 1]!} – ${d2} ${MESES[m2 - 1]!} ${a2}` : `${d1} ${MESES[m1 - 1]!} ${a1} – ${d2} ${MESES[m2 - 1]!} ${a2}`;
}
