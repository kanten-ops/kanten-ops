// Estado local de una visita en el móvil: lo que dijo el servidor más lo que la persona ha hecho sin red.
// Funciones puras (se prueban en Node): cada acción devuelve la visita nueva y la operación que hay que enviar.
import type { MiVisita, TareaVisita } from "../activos/tipos.ts";

export interface FotoLocal { id: string; momento: "antes" | "despues" | "incidencia"; hora: string; b64: string; descartada: boolean }
export interface VisitaLocal extends MiVisita {
  fotosLocales: FotoLocal[];
  nota: string;
  /** Cerrada en el teléfono pero todavía sin confirmar por el servidor. */
  cierrePendiente: boolean;
}

export function desdeServidor(v: MiVisita, previa?: VisitaLocal | null): VisitaLocal {
  return { ...v, fotosLocales: previa?.fotosLocales ?? [], nota: previa?.nota ?? "", cierrePendiente: false };
}

export const llegar = (v: VisitaLocal, ahoraIso: string, geocerca: "dentro" | "fuera" | "desconocida"): VisitaLocal =>
  v.estado === "programada" ? { ...v, estado: "en_curso", llegada: ahoraIso, geocerca } : v;

export const marcarTarea = (v: VisitaLocal, id: string, hecha: boolean, ahoraIso: string): VisitaLocal => ({
  ...v, tareas: v.tareas.map((t): TareaVisita => (t.id === id ? { ...t, hecha, hecha_en: hecha ? ahoraIso : null } : t)),
});

export const ponerMedicion = (v: VisitaLocal, clave: string, valor: number | null): VisitaLocal => {
  const m = { ...v.mediciones };
  if (valor === null) delete m[clave]; else m[clave] = valor;
  return { ...v, mediciones: m };
};

export const agregarFoto = (v: VisitaLocal, f: FotoLocal): VisitaLocal => ({
  ...v, fotosLocales: [...v.fotosLocales, f], fotos: [...v.fotos, { id: f.id, momento: f.momento, hora: f.hora, descartada: false }],
});

export const descartarFoto = (v: VisitaLocal, id: string): VisitaLocal => ({
  ...v, fotosLocales: v.fotosLocales.map((f) => (f.id === id ? { ...f, descartada: true } : f)), fotos: v.fotos.map((f) => (f.id === id ? { ...f, descartada: true } : f)),
});

export const agregarIncidencia = (v: VisitaLocal, i: { id: string; descripcion: string; urgente: boolean }): VisitaLocal => ({ ...v, incidencias: [...v.incidencias, i] });

export interface Requisitos { fotosAntes: number; fotosDespues: number; faltanFotos: boolean; faltanLecturas: string[]; faltaFirma: boolean; puedeCerrar: boolean; tareasHechas: number }

/** Lo que falta para poder cerrar, con las mismas reglas que aplica api.act_visita_cerrar. */
export function requisitos(v: VisitaLocal, opciones: { exigirFotos: boolean; hayFirma: boolean }): Requisitos {
  const vivas = v.fotos.filter((f) => !f.descartada);
  const fotosAntes = vivas.filter((f) => f.momento === "antes").length;
  const fotosDespues = vivas.filter((f) => f.momento === "despues").length;
  const faltanFotos = opciones.exigirFotos && (fotosAntes < v.fotos_antes_min || fotosDespues < v.fotos_despues_min);
  const faltanLecturas = v.mediciones_def.filter((d) => d.obligatoria && !(d.clave in v.mediciones)).map((d) => d.etiqueta);
  const faltaFirma = v.firma_cliente_obligatoria && !opciones.hayFirma;
  return { fotosAntes, fotosDespues, faltanFotos, faltanLecturas, faltaFirma, tareasHechas: v.tareas.filter((t) => t.hecha).length,
    puedeCerrar: v.estado === "en_curso" && !faltanFotos && faltanLecturas.length === 0 && !faltaFirma };
}

export const fueraDeRango = (valor: number, min: number | null, max: number | null): boolean => (min !== null && valor < min) || (max !== null && valor > max);
