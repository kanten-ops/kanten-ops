// Lógica pura del periodo de gracia: la cuenta atrás, los tramos de aviso, los rótulos y las validaciones de los formularios. Sin DOM ni
// almacenamiento del navegador, para probarla con node:test. El servidor decide siempre el estado; esto solo lo presenta.
import type { EstadoGracia, EventoGracia, ResumenGracia, TipoEventoGracia, UmbralAviso } from "./tipos.ts";

export const HORAS_MIN = 24;
export const HORAS_MAX = 720;
export const MOTIVO_MIN = 10;
export const MOTIVO_MAX = 500;
export const NOTA_MAX = 500;

/** Lo que la puerta cierra con la gracia vencida: lo que dice la pantalla y lo que dice el aviso. */
export const BLOQUEADO_CON_GRACIA_VENCIDA = [
  "Las altas nuevas de personas: fichas, invitaciones y cuentas.",
  "Las altas nuevas de dispositivos: terminales, códigos de alta y solicitudes.",
  "Los cambios de configuración: sedes, zonas, política de presencia, política de acceso y geocercas.",
] as const;
export const SIGUE_FUNCIONANDO = [
  "El fichaje y la evidencia se siguen registrando siempre: ningún evento se pierde.",
  "Las bajas de personas y todas las lecturas e informes.",
  "Ningún dato se borra.",
] as const;

// ---- Reloj ---------------------------------------------------------------------------------------------------------------------------
/** La hora del servidor al contestar y el reloj monótono del navegador en ese instante. Con ellos la cuenta atrás no depende de la hora del dispositivo. */
export interface RelojServidor { servidorMs: number; monotonoMs: number }

export function relojDe(ahoraIso: string, monotonoMs: number): RelojServidor {
  const servidorMs = Date.parse(ahoraIso);
  return { servidorMs: Number.isFinite(servidorMs) ? servidorMs : 0, monotonoMs };
}

/** Segundos que quedan hasta el vencimiento, nunca negativos, según la hora del servidor transcurrida con el reloj monótono. */
export function segundosHasta(venceIso: string | null, reloj: RelojServidor, monotonoAhoraMs: number): number {
  if (!venceIso) return 0;
  const vence = Date.parse(venceIso);
  if (!Number.isFinite(vence)) return 0;
  const ahoraServidor = reloj.servidorMs + (monotonoAhoraMs - reloj.monotonoMs);
  return Math.max(0, Math.floor((vence - ahoraServidor) / 1000));
}

/** Tramo en que está la cuenta atrás: el aviso de 24, 6 o 1 hora que le corresponde, o ninguno. */
export function tramoDe(segundos: number): "24h" | "6h" | "1h" | null {
  if (segundos <= 3600) return "1h";
  if (segundos <= 21600) return "6h";
  if (segundos <= 86400) return "24h";
  return null;
}

const dos = (n: number) => String(n).padStart(2, "0");

/** «2 d 05 h 03 min 12 s», «05 h 03 min 12 s», «03 min 12 s» o «12 s». */
export function formatearCuentaAtras(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const x = s % 60;
  if (d > 0) return `${d} d ${dos(h)} h ${dos(m)} min ${dos(x)} s`;
  if (h > 0) return `${dos(h)} h ${dos(m)} min ${dos(x)} s`;
  if (m > 0) return `${dos(m)} min ${dos(x)} s`;
  return `${x} s`;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Para el lector de pantalla: «2 días, 5 horas y 3 minutos». Sin segundos, para no leerlo cada segundo. */
export function describirCuentaAtras(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const partes: string[] = [];
  if (d > 0) partes.push(plural(d, "día", "días"));
  if (h > 0) partes.push(plural(h, "hora", "horas"));
  if (d === 0 && (m > 0 || partes.length === 0)) partes.push(plural(m, "minuto", "minutos"));
  if (partes.length <= 1) return partes[0] ?? "menos de un minuto";
  return `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

// ---- Presentación --------------------------------------------------------------------------------------------------------------------
export const ROTULO_ESTADO: Record<EstadoGracia, string> = {
  sin_iniciar: "Sin iniciar", en_gracia: "En gracia", vencida: "Gracia vencida", aceptada: "Acta aceptada",
};

export const ROTULO_EVENTO: Record<TipoEventoGracia, string> = {
  instalada: "Instalación marcada como hecha", aviso_24h: "Aviso de 24 horas", aviso_6h: "Aviso de 6 horas", aviso_1h: "Aviso de 1 hora",
  vencida: "La gracia venció", prorrogada: "Gracia prorrogada", reabierta: "Gracia reabierta", acta_confirmada: "Acta de aceptación confirmada",
};

export const ROTULO_ORIGEN: Record<EventoGracia["origen"], string> = { administrador: "Administrador de la empresa", plataforma: "Plataforma", sistema: "Sistema" };

export const ROTULO_UMBRAL: Record<UmbralAviso, string> = { "24h": "Quedan 24 horas", "6h": "Quedan 6 horas", "1h": "Queda 1 hora", vencida: "Gracia vencida" };

/** Tipo de alerta visual según el estado y el tramo. Nunca se indica solo con el color: la alerta lleva su icono y su texto. */
export function gravedad(estado: EstadoGracia, tramo: "24h" | "6h" | "1h" | null): "info" | "aviso" | "error" | "ok" {
  if (estado === "vencida") return "error";
  if (estado === "aceptada") return "ok";
  if (estado === "en_gracia") return tramo === "1h" ? "error" : tramo ? "aviso" : "info";
  return "info";
}

/** Texto de una línea de la banda. */
export function textoBanda(estado: EstadoGracia, restante: string): string {
  if (estado === "vencida") return "El periodo de gracia ha vencido: confirma el acta de aceptación para volver a dar de alta personas y dispositivos y a cambiar la configuración.";
  if (estado === "en_gracia") return `Periodo de gracia: quedan ${restante}. Todo lo contratado funciona.`;
  return "";
}

/** La banda solo se enseña mientras hay algo que hacer: durante la gracia y con ella vencida. */
export const hayBanda = (estado: EstadoGracia): boolean => estado === "en_gracia" || estado === "vencida";

/** Instante «2026-12-22T14:30:00» (hora de la sede) en el formato de la pantalla. */
export function fechaDeSede(local: string | null, zona: string): string {
  if (!local) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local);
  if (!m) return "";
  return `${m[3]}-${m[2]}-${m[1]} ${m[4]}:${m[5]} (${zona})`;
}

/** Fecha y hora cortas en la zona indicada. */
export function cuandoEn(iso: string | null, zona: string): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  return new Date(t).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: zona });
}

/** Cuántas horas dura un periodo, en palabras: «72 horas (3 días)», «720 horas (30 días)». */
export function horasEnPalabras(horas: number): string {
  if (horas % 24 === 0) return `${horas} horas (${plural(horas / 24, "día", "días")})`;
  return `${horas} horas`;
}

// ---- Validaciones --------------------------------------------------------------------------------------------------------------------
const RARO = /[\u0000-\u001F\u007F-\u00A0\u00AD\u061C\u1680\u180E\u2000-\u200F\u2028-\u202F\u205F-\u206F\u3000\uFEFF\uFFF9-\uFFFB]/;

/** Problema de un motivo escrito por la plataforma, o null si vale. El servidor repite la comprobación. */
export function problemaDeMotivo(motivo: string): string | null {
  const m = motivo.replace(/^ +| +$/g, "");
  if (m.length < MOTIVO_MIN) return `El motivo necesita al menos ${MOTIVO_MIN} caracteres.`;
  if (m.length > MOTIVO_MAX) return `El motivo admite hasta ${MOTIVO_MAX} caracteres.`;
  if (RARO.test(m)) return "El motivo lleva caracteres que no se admiten, como saltos de línea.";
  return null;
}

/** Problema de un número de horas de gracia (de 24 horas a 30 días), o null si vale. */
export function problemaDeHoras(horas: number, minimo = HORAS_MIN): string | null {
  if (!Number.isInteger(horas)) return "Las horas deben ser un número entero.";
  if (horas < minimo || horas > HORAS_MAX) return `Entre ${minimo} horas y ${HORAS_MAX} horas (30 días).`;
  return null;
}

/** Problema de la nota al marcar la instalación, o null si vale. */
export function problemaDeNota(nota: string): string | null {
  const n = nota.replace(/^ +| +$/g, "");
  if (n.length > NOTA_MAX) return `La nota admite hasta ${NOTA_MAX} caracteres.`;
  if (n !== "" && RARO.test(n)) return "La nota lleva caracteres que no se admiten, como saltos de línea.";
  return null;
}

const DETALLES: Record<string, string> = {
  gracia_vencida: "El periodo de gracia ha vencido. El administrador debe confirmar el acta de aceptación de la instalación para dar de alta personas o dispositivos o cambiar la configuración. El fichaje y la evidencia siguen funcionando.",
  gracia_ya_iniciada: "El periodo de gracia de esta empresa ya se inició. Solo la plataforma puede prorrogarlo o reabrirlo.",
  gracia_sin_iniciar: "La instalación todavía no se ha marcado como hecha.",
  gracia_no_en_curso: "Solo se prorroga una gracia en curso: si ya venció, se reabre.",
  gracia_no_vencida: "Solo se reabre una gracia vencida: si sigue en curso, se prorroga.",
  acta_aceptada: "La empresa ya aceptó el acta: no hay gracia que prorrogar ni reabrir.",
  version_no_vigente: "Ese texto del acta ya no es el vigente. Vuelve a abrir la pantalla para leer el actual.",
  maximo_30_dias: "La gracia no puede quedar a más de 30 días del vencimiento.",
  horas_fuera_de_rango: "El periodo de gracia va de 24 horas a 30 días; una prórroga, de 1 hora a 30 días.",
  modalidad_no_valida: "Esa modalidad de instalación no existe.",
};

/** Mensaje en castellano de un error del periodo de gracia, a partir de su código, su detalle y el mensaje de la base. */
export function mensajeGracia(codigo: string | null, detalle: string | null, mensaje: string): string {
  if (detalle && DETALLES[detalle]) return DETALLES[detalle]!;
  if (codigo === "42501") return "Esta acción es solo del administrador de la empresa con segundo factor, o de la plataforma.";
  return mensaje;
}

/** La acción de marcar la instalación pide una modalidad que exista y una nota válida. */
export function puedeMarcar(r: Pick<ResumenGracia, "modalidades">, modalidad: string, nota: string): boolean {
  return r.modalidades.some((m) => m.id === modalidad) && problemaDeNota(nota) === null;
}
