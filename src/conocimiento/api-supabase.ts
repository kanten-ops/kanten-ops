// Implementaciones de ApiConocimiento y de la administración sobre el cliente de Supabase de la app.
// Todo va por el esquema api: vistas kb_* y funciones kb_* (migración 20261218). Nada de aquí lleva
// el tenant_id: lo pone la base a partir del claim del usuario.
import { leer, llamar } from "../lib/api.ts";
import type { ClienteKanten } from "../lib/supabase.ts";
import type { ApiConocimiento } from "./servicio.ts";
import type { Aviso, Medio, Procedimiento, Resultado } from "./tipos.ts";

interface FilaProcedimiento extends Omit<Procedimiento, "medios"> { id: string; tenant_id: string | null }

function aResultado(f: Record<string, unknown>): Resultado {
  return {
    slug: String(f.slug), titulo: String(f.titulo), resumen: String(f.resumen), sectores: (f.sectores as string[]) ?? [],
    origen: f.origen as Resultado["origen"], organismo: (f.organismo as string | null) ?? null, version: Number(f.version ?? 1),
    obligatorio: f.obligatorio === true ? true : undefined,
  };
}

export function apiConocimiento(c: ClienteKanten): ApiConocimiento {
  return {
    async buscar(consulta, sector) {
      const filas = await llamar<Record<string, unknown>[]>(c, "kb_buscar", { p_q: consulta || null, p_sector: sector, p_limite: 40 });
      return filas.map(aResultado);
    },
    async leer(slug) {
      // Si hay una copia propia y otra de plataforma con el mismo slug, manda la de la empresa.
      const filas = await leer<FilaProcedimiento>(
        c.from("kb_procedimientos").select("*").eq("slug", slug).order("tenant_id", { ascending: true, nullsFirst: false }).limit(1));
      const f = filas[0];
      if (!f) return null;
      const medios = await leer<Medio>(c.from("kb_medios").select("*").eq("procedimiento_id", f.id).order("orden"));
      return { ...f, medios };
    },
    async asignados(puesto, tarea) {
      const filas = await llamar<Record<string, unknown>[]>(c, "kb_asignados", { p_puesto: puesto, p_tarea: tarea });
      const vistos = new Set<string>();
      const salida: Resultado[] = [];
      for (const f of filas) {
        const r = aResultado(f);
        if (vistos.has(r.slug)) { const previa = salida.find((x) => x.slug === r.slug); if (previa && r.obligatorio) previa.obligatorio = true; continue; }
        vistos.add(r.slug);
        salida.push(r);
      }
      return salida;
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Administración del contenido propio (solo el administrador de la empresa, con segundo factor)
// ---------------------------------------------------------------------------------------------

export interface BorradorProcedimiento {
  id?: string;
  slug: string;
  titulo: string;
  resumen: string;
  sectores: string[];
  oficios: string[];
  tareas: string[];
  estado: "borrador" | "publicado" | "archivado";
  pasos: string[];
  avisos: Aviso[];
  materiales: string[];
}

export interface FilaPropia { id: string; slug: string; titulo: string; estado: string; origen: string; version: number; sectores: string[] }

export interface Asignacion {
  id: string;
  procedimiento_id: string;
  destino: "todos" | "sede" | "puesto" | "tarea";
  sede_id: string | null;
  puesto: string | null;
  tarea: string | null;
  obligatorio: boolean;
}

export function adminConocimiento(c: ClienteKanten) {
  return {
    async propios(): Promise<FilaPropia[]> {
      return leer<FilaPropia>(c.from("kb_procedimientos").select("id,slug,titulo,estado,origen,version,sectores").not("tenant_id", "is", null).order("titulo"));
    },
    async cargar(id: string): Promise<BorradorProcedimiento | null> {
      const f = await leer<BorradorProcedimiento>(c.from("kb_procedimientos").select("id,slug,titulo,resumen,sectores,oficios,tareas,estado,pasos,avisos,materiales").eq("id", id).limit(1));
      return f[0] ?? null;
    },
    guardar: (b: BorradorProcedimiento) => llamar<string>(c, "kb_guardar", { p: b }),
    borrar: (id: string) => llamar<boolean>(c, "kb_borrar", { p_id: id }),
    copiar: (id: string) => llamar<string>(c, "kb_copiar", { p_id: id }),
    async asignaciones(procedimientoId: string): Promise<Asignacion[]> {
      return leer<Asignacion>(c.from("kb_asignaciones").select("*").eq("procedimiento_id", procedimientoId).order("creado_en"));
    },
    asignar: (procedimiento: string, destino: Asignacion["destino"], sede: string | null, puesto: string | null, tarea: string | null, obligatorio: boolean) =>
      llamar<string>(c, "kb_asignar", { p_procedimiento: procedimiento, p_destino: destino, p_sede: sede, p_puesto: puesto, p_tarea: tarea, p_obligatorio: obligatorio }),
    quitarAsignacion: (id: string) => llamar<boolean>(c, "kb_quitar_asignacion", { p_id: id }),
  };
}

/** Pasa el borrador del formulario a lo que espera api.kb_guardar. */
export function textoALista(t: string): string[] {
  return t.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
}

/** Valida en el cliente lo que la base volverá a validar, para dar el mensaje antes de enviar. */
export function validarBorrador(b: BorradorProcedimiento): string | null {
  if (b.titulo.trim().length < 3) return "El título necesita al menos 3 caracteres.";
  if (b.resumen.trim().length < 10) return "El resumen necesita al menos 10 caracteres.";
  if (b.sectores.length === 0) return "Elige al menos un sector.";
  if (!/^[a-z0-9][a-z0-9-]{2,80}$/.test(b.slug)) return "El identificador solo admite minúsculas, números y guiones (3 a 81 caracteres).";
  if (b.estado === "publicado" && b.pasos.length === 0) return "Un procedimiento publicado necesita al menos un paso.";
  return null;
}

export function slugDe(titulo: string): string {
  const s = titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70);
  return s.length >= 3 ? s : `procedimiento-${s || "nuevo"}`.slice(0, 70);
}
