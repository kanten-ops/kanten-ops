// Calendarios oficiales de fiestas laborales por comunidad autónoma. Los datos salen de las resoluciones
// de la Dirección General de Trabajo publicadas en el BOE (scripts/calendario/generar-calendario-boe.mjs
// los convierte sin cambiar fechas ni nombres). Fuente y condiciones de reutilización en cada JSON:
// «Basado en datos de la Agencia Estatal Boletín Oficial del Estado» (https://www.boe.es/informacion/aviso_legal/).
// Las fiestas locales (hasta dos por municipio) las publica cada comunidad y no están aquí: se añaden a mano.
import boe2026 from "./calendarios/boe-2026.json" with { type: "json" };
import boe2027 from "./calendarios/boe-2027.json" with { type: "json" };

export interface FiestaOficial { fecha: string; nombre: string; codigo: string; tipo: string; ambito: "nacional" | "autonomico" }
export interface CalendarioBoe {
  anio: number;
  fuente: { id: string; titulo: string; publicado: string; actualizado: string; url: string; organismo: string; condiciones: string; cita: string; adaptacion: string };
  codigos: Record<string, string>;
  notas: string[];
  comunidades: { codigo: string; nombre: string; festivos: FiestaOficial[] }[];
}

export const CALENDARIOS: CalendarioBoe[] = [boe2026 as CalendarioBoe, boe2027 as CalendarioBoe];

export const COMUNIDADES: { codigo: string; nombre: string }[] = (CALENDARIOS[0] as CalendarioBoe).comunidades.map((c) => ({ codigo: c.codigo, nombre: c.nombre }));

export function aniosDisponibles(): number[] {
  return CALENDARIOS.map((c) => c.anio).sort((a, b) => a - b);
}

export function calendarioDe(anio: number, comunidad: string): { calendario: CalendarioBoe; festivos: FiestaOficial[]; notas: string[] } | null {
  const cal = CALENDARIOS.find((c) => c.anio === anio);
  const com = cal?.comunidades.find((c) => c.codigo === comunidad);
  if (!cal || !com) return null;
  // Las notas aclaratorias afectan a una comunidad concreta (islas de Canarias, Arán en Cataluña).
  const clave = comunidad === "ES-CN" ? "Canarias" : comunidad === "ES-CT" ? "Cataluña" : null;
  return { calendario: cal, festivos: com.festivos, notas: clave ? cal.notas.filter((n) => n.includes(clave)) : [] };
}

export function nombreComunidad(codigo: string | null | undefined): string {
  return COMUNIDADES.find((c) => c.codigo === codigo)?.nombre ?? "Sin comunidad";
}
