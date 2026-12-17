// Montaje de la rejilla semanal: filas por persona, columnas por día. Puro y sin DOM. Los días se
// agrupan por la fecha local de la sede, y las horas se cuentan sin el descanso del turno.
import type { AusenciaRejilla, Celda, EquipoMiembro, Trabajador } from "./tipos.ts";
import { fechaLocal, minutosEntre, sumarDias } from "./tiempo.ts";

export const SIN_ASIGNAR = "sin-asignar";

export interface Filtros {
  equipoId: string | null;
  puestoId: string | null;
  texto: string;
}

export interface FilaRejilla {
  /** worker_ref, o SIN_ASIGNAR. */
  clave: string;
  trabajador: Trabajador | null;
  celdas: Record<string, Celda[]>;
  ausencias: Record<string, AusenciaRejilla[]>;
  minutos: number;
}

export interface Montaje {
  dias: string[];
  sinAsignar: FilaRejilla;
  filas: FilaRejilla[];
  /** Por día: horas planificadas (minutos) y personas distintas con turno. */
  totales: { minutos: number; personas: number }[];
  /** Turnos que el filtro deja fuera de la vista. */
  ocultos: number;
}

export const diasDeSemana = (desde: string): string[] => Array.from({ length: 7 }, (_, i) => sumarDias(desde, i));

/** Minutos de trabajo de un turno: su duración menos el descanso. */
export const minutosNetos = (c: Pick<Celda, "inicio" | "fin" | "descanso_min">): number =>
  Math.max(0, minutosEntre(c.inicio, c.fin) - c.descanso_min);

const filaVacia = (clave: string, trabajador: Trabajador | null, dias: string[]): FilaRejilla => ({
  clave,
  trabajador,
  celdas: Object.fromEntries(dias.map((d) => [d, [] as Celda[]])),
  ausencias: Object.fromEntries(dias.map((d) => [d, [] as AusenciaRejilla[]])),
  minutos: 0,
});

export function montarRejilla(o: {
  desde: string;
  tz: string;
  celdas: Celda[];
  ausencias: AusenciaRejilla[];
  trabajadores: Trabajador[];
  miembros: EquipoMiembro[];
  filtros: Filtros;
}): Montaje {
  const dias = diasDeSemana(o.desde);
  const sinAsignar = filaVacia(SIN_ASIGNAR, null, dias);
  const porRef = new Map<string, FilaRejilla>();
  const enEquipo = o.filtros.equipoId
    ? new Set(o.miembros.filter((m) => m.equipo_id === o.filtros.equipoId).map((m) => m.trabajador_id))
    : null;
  const texto = o.filtros.texto.trim().toLowerCase();
  const activos = o.trabajadores.filter((t) => t.estado !== "baja");
  for (const t of activos) {
    if (enEquipo && !enEquipo.has(t.id)) continue;
    if (texto && !(t.nombre ?? "").toLowerCase().includes(texto)) continue;
    porRef.set(t.worker_ref, filaVacia(t.worker_ref, t, dias));
  }
  let ocultos = 0;
  for (const c of o.celdas) {
    if (o.filtros.puestoId && c.puesto_id !== o.filtros.puestoId) {
      ocultos++;
      continue;
    }
    const dia = fechaLocal(c.inicio, o.tz);
    if (!dias.includes(dia)) continue;
    let fila: FilaRejilla | undefined;
    if (c.worker_ref === null) {
      if (enEquipo || texto) {
        ocultos++;
        continue;
      }
      fila = sinAsignar;
    } else {
      fila = porRef.get(c.worker_ref);
      if (!fila) {
        // Persona fuera de la lista (de baja, de otro equipo o sin nombre visible): solo se pinta si no hay filtro de persona.
        if (enEquipo || texto) {
          ocultos++;
          continue;
        }
        const conocida = o.trabajadores.find((t) => t.worker_ref === c.worker_ref) ?? null;
        fila = filaVacia(c.worker_ref, conocida, dias);
        porRef.set(c.worker_ref, fila);
      }
    }
    fila.celdas[dia]!.push(c);
    fila.minutos += minutosNetos(c);
  }
  for (const a of o.ausencias) {
    const fila = porRef.get(a.worker_ref);
    if (!fila) continue;
    for (const d of dias) if (d >= a.desde && d <= a.hasta) fila.ausencias[d]!.push(a);
  }
  const filas = [...porRef.values()]
    // Con filtro de puesto solo quedan las personas con algún turno de ese puesto.
    .filter((f) => !o.filtros.puestoId || f.minutos > 0 || Object.values(f.celdas).some((l) => l.length > 0))
    .sort((a, b) => (a.trabajador?.nombre ?? "~").localeCompare(b.trabajador?.nombre ?? "~", "es"));
  for (const f of [sinAsignar, ...filas]) for (const d of dias) f.celdas[d]!.sort((x, y) => x.inicio.localeCompare(y.inicio));
  const totales = dias.map((d) => {
    let minutos = 0;
    const personas = new Set<string>();
    for (const f of [sinAsignar, ...filas]) {
      for (const c of f.celdas[d]!) {
        minutos += minutosNetos(c);
        if (c.worker_ref) personas.add(c.worker_ref);
      }
    }
    return { minutos, personas: personas.size };
  });
  return { dias, sinAsignar, filas, totales, ocultos };
}
