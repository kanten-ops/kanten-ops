// Llamadas de la consola del dispatcher. Todas son funciones y vistas de api que ya existían: ninguna es nueva y ninguna amplía lo que
// la base permite al dispatcher (las políticas y las funciones comprueban el rol en cada llamada, no esta lista).
import { leer, llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type { Celda, CuadranteFila, Rejilla } from "../lib/tipos.ts";
import type { IncidenciaFila as IncidenciaPausa } from "../pausas/tipos.ts";
import type { TurnoAbierto } from "../planificacion/tipos.ts";
import type { Alerta, IncidenciaFila as IncidenciaRonda, Seguimiento } from "../rondas/tipos.ts";
import type { VisitaFila } from "../activos/tipos.ts";

export interface TurnosSede { sedeId: string; celdas: Celda[] }

export const coordinacionApi = {
  /** Turnos de la semana de cada sede, de la versión que mira el dispatcher (api.rejilla, solo lectura). Una sede sin cuadrante da cero. */
  async turnosSemana(c: ClienteOps, lunes: string, domingo: string): Promise<TurnosSede[]> {
    const cuadrantes = await leer<CuadranteFila>(c.from("cuadrantes").select("*").eq("desde", lunes).eq("hasta", domingo));
    return Promise.all(cuadrantes.map(async (q) => {
      const r = await llamar<Rejilla>(c, "rejilla", { p_cuadrante: q.id });
      return { sedeId: q.sede_id, celdas: r.celdas };
    }));
  },
  turnosAbiertos: (c: ClienteOps, desde: Date, hasta: Date) => llamar<TurnoAbierto[]>(c, "turnos_abiertos", { p_desde: desde.toISOString(), p_hasta: hasta.toISOString() }),
  alertasRondas: (c: ClienteOps) => leer<Alerta>(c.from("ron_alertas").select("*").neq("estado", "cerrada").order("creada_en", { ascending: false }).limit(100)),
  gestionarAlerta: (c: ClienteOps, id: number, accion: "reconocer" | "cerrar") => llamar<boolean>(c, "ron_alerta_gestionar", { p_id: id, p_accion: accion, p_comentario: null }),
  incidenciasRondas: (c: ClienteOps) => leer<IncidenciaRonda>(c.from("ron_incidencias").select("*").neq("estado", "resuelta").order("declarada_en", { ascending: false }).limit(100)),
  estadoIncidenciaRonda: (c: ClienteOps, id: string, estado: "reconocida" | "resuelta", comentario: string | null) => llamar<boolean>(c, "ron_incidencia_estado", { p_id: id, p_estado: estado, p_comentario: comentario }),
  incidenciasPausas: (c: ClienteOps) => leer<IncidenciaPausa>(c.from("pausas_incidencias").select("*").eq("estado", "abierta").order("detectada_en", { ascending: false }).limit(200)),
  seguimientoRondas: (c: ClienteOps) => llamar<Seguimiento>(c, "ron_seguimiento", {}),
  asignarRonda: (c: ClienteOps, ronda: string, worker: string | null) => llamar<boolean>(c, "ron_asignar", { p_ronda: ronda, p_worker: worker }),
  visitasDelDia: (c: ClienteOps, dia: string) => leer<VisitaFila>(c.from("act_visitas").select("*").eq("fecha", dia).order("hora", { nullsFirst: false })),
  asignarVisita: (c: ClienteOps, visita: string, worker: string | null) => llamar<boolean>(c, "act_asignar_visita", { p_visita: visita, p_worker: worker }),
};
