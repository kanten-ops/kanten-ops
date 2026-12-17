// Lógica pura de equipo (sin DOM ni red): menciones, qué falta para completar una tarea, cómo se ve lo que aún está en la cola sin
// red y cuántos avisos suma cada insignia. Se prueba con node:test.
import { normalizar } from "../lib/navegacion.ts";
import type { Mensaje, MiTarea, PersonaChat, ResumenEquipo } from "./tipos.ts";
import type { OpEquipo } from "./api.ts";

/** Menciones del texto: «@Mario» o «@Mario M.» (por nombre corto) y «@todos». El servidor vuelve a comprobar que son miembros. */
export function extraerMenciones(texto: string, personas: readonly PersonaChat[]): { ids: string[]; todos: boolean } {
  const ids = new Set<string>();
  let todos = false;
  const t = normalizar(texto);
  if (/(^|\s)@(todos|todas|all)(\b|$)/.test(t)) todos = true;
  for (const p of personas) {
    const nombre = normalizar(p.nombre).replace(/\s+/g, " ");
    const pila = nombre.split(" ")[0] ?? "";
    if (!pila) continue;
    // «@Mario M.» completa; si no, «@Mario» sirve cuando no hay otra persona con el mismo nombre de pila.
    if (t.includes(`@${nombre}`)) { ids.add(p.user_id); continue; }
    const mismos = personas.filter((x) => (normalizar(x.nombre).split(" ")[0] ?? "") === pila).length;
    if (mismos === 1 && new RegExp(`(^|\\s)@${pila}(\\b|$)`).test(t)) ids.add(p.user_id);
  }
  return { ids: [...ids], todos };
}

/** Sugerencias al escribir «@»: personas cuyo nombre empieza por lo escrito (sin tildes ni mayúsculas). */
export function sugerirMenciones(texto: string, personas: readonly PersonaChat[]): PersonaChat[] {
  const m = /(?:^|\s)@([^\s@]*)$/.exec(texto);
  if (!m) return [];
  const q = normalizar(m[1] ?? "");
  return personas.filter((p) => normalizar(p.nombre).startsWith(q)).slice(0, 6);
}

export interface FaltaTarea { ok: boolean; faltan: string[] }
/** Lo que el servidor exigirá al completar: puntos obligatorios, nota, foto y firma. Sirve para avisar antes de encolar. */
export function faltaParaCompletar(t: MiTarea, o: { nota: string; fotos: number; firma: boolean }): FaltaTarea {
  const faltan: string[] = [];
  const obligatorios = t.items.filter((i) => i.obligatorio && !i.hecho).length;
  if (obligatorios > 0) faltan.push(`${obligatorios} ${obligatorios === 1 ? "punto obligatorio" : "puntos obligatorios"}`);
  if (t.nota_obligatoria && !o.nota.trim() && !t.mi_nota) faltan.push("una nota");
  if (t.foto_obligatoria && o.fotos + t.n_fotos === 0) faltan.push("al menos una foto");
  if (t.firma === "obligatoria" && !o.firma && !t.firmada) faltan.push("tu firma");
  return { ok: faltan.length === 0, faltan };
}

/** Pinta lo que la persona hizo sin red como si ya estuviera hecho (el servidor lo confirmará al volver la red). */
export function superponerOperaciones(tareas: readonly MiTarea[], ops: readonly OpEquipo[]): MiTarea[] {
  const por = new Map<string, MiTarea>(tareas.map((t) => [t.id, structuredClone(t)]));
  for (const op of ops) {
    if (op.fn === "equipo_tarea_item") {
      const t = por.get(op.args.p_tarea);
      const i = t?.items.find((x) => x.id === op.args.p_item);
      if (t && i) { i.hecho = op.args.p_hecho; if (t.mi_estado === "pendiente") t.mi_estado = "en_curso"; }
    } else if (op.fn === "equipo_tarea_iniciar") {
      const t = por.get(op.args.p_tarea);
      if (t && t.mi_estado === "pendiente") t.mi_estado = "en_curso";
    } else if (op.fn === "equipo_tarea_completar") {
      const t = por.get(op.args.p_tarea);
      if (t) { t.mi_estado = "hecha"; t.estado = t.modo === "cualquiera" ? "hecha" : t.estado; t.vencida = false; }
    } else if (op.fn === "equipo_tarea_rechazar") {
      const t = por.get(op.args.p_tarea);
      if (t) t.mi_estado = "rechazada";
    }
  }
  return [...por.values()];
}

/** Mensajes del servidor más los que esperan en la cola, marcados como pendientes, en orden. */
export function mensajesConPendientes(mensajes: readonly Mensaje[], ops: readonly OpEquipo[], canal: string, yo: string, miNombre: string): Mensaje[] {
  const vistos = new Set(mensajes.map((m) => m.id));
  const extra: Mensaje[] = [];
  for (const op of ops) {
    if (op.fn !== "equipo_enviar_mensaje" || op.args.p_canal !== canal || vistos.has(op.args.p_id)) continue;
    vistos.add(op.args.p_id);
    const n = (mensajes.at(-1)?.n ?? 0) + extra.length + 1;
    extra.push({
      id: op.args.p_id, n, autor: yo, autor_nombre: miNombre, mio: true, estado: "visible", fijado: false, texto: op.args.p_texto, respuesta_a: op.args.p_respuesta_a,
      respuesta_extracto: null, respuesta_autor: null, menciones: op.args.p_menciones, mencion_todos: op.args.p_todos, me_mencionan: false,
      creado_en: op.args.p_hora_cliente, editado_en: null, adjuntos: op.args.p_adjuntos.map((a) => ({ id: a.id, nombre: a.nombre ?? null, mime: "image/jpeg", bytes: 0 })), pendiente: true,
    });
  }
  return [...mensajes, ...extra];
}

/** Total de la insignia de «Más»: lo que la persona tiene que mirar en equipo. */
export function insigniaEquipo(r: ResumenEquipo): number {
  return r.tareas + r.avisos_sin_acuse + Math.max(0, r.avisos_sin_leer - r.avisos_sin_acuse) + r.chat;
}

export function textoVencimiento(vence: string | null, ahora: number, tz = "Europe/Madrid"): { texto: string; vencida: boolean } {
  if (!vence) return { texto: "Sin hora límite", vencida: false };
  const v = new Date(vence);
  const vencida = v.getTime() < ahora;
  const hora = v.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: tz });
  const dia = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: tz });
  const hoy = dia(new Date(ahora));
  const cuando = dia(v) === hoy ? "hoy" : dia(v) === dia(new Date(ahora + 86_400_000)) ? "mañana" : dia(v) === dia(new Date(ahora - 86_400_000)) ? "ayer" : v.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", timeZone: tz });
  return { texto: `${vencida ? "Venció" : "Hasta"} ${cuando} a las ${hora}`, vencida };
}

const PESO: Record<string, number> = { urgente: 0, alta: 1, normal: 2, baja: 3 };
/** Orden en la lista de la persona: vencidas y urgentes primero, luego por hora límite; lo hecho al final. */
export function ordenarTareas<T extends { mi_estado?: string; estado: string; prioridad: string; vence_en: string | null; vencida?: boolean }>(ts: readonly T[]): T[] {
  const cerrada = (t: T) => ((t.mi_estado ?? t.estado) === "hecha" || (t.mi_estado ?? t.estado) === "rechazada" ? 1 : 0);
  return [...ts].sort((a, b) => cerrada(a) - cerrada(b) || Number(!!b.vencida) - Number(!!a.vencida) || (PESO[a.prioridad] ?? 2) - (PESO[b.prioridad] ?? 2)
    || (a.vence_en ?? "9").localeCompare(b.vence_en ?? "9"));
}

export const ETIQUETA_ESTADO: Record<string, string> = { pendiente: "Pendiente", en_curso: "En curso", hecha: "Hecha", rechazada: "Rechazada" };
export const ETIQUETA_PRIORIDAD: Record<string, string> = { baja: "Baja", normal: "Normal", alta: "Alta", urgente: "Urgente" };
