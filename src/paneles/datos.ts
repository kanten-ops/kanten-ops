// Datos del panel: qué se pide a la API según el rol y los módulos, y los cálculos puros que luego pintan los widgets.
// Todo sale de funciones y vistas de api que ya existían, salvo api.panel_resumen (migración 20270112000100).
import { leer, llamar } from "../lib/api.ts";
import type { ClienteKanten } from "../lib/supabase.ts";
import type { Ausencia, MiTurno, Rol } from "../lib/tipos.ts";
import { sumarDias } from "../lib/tiempo.ts";
import type { PersonaDispositivos } from "../acceso/tipos.ts";
import type { IncidenciaFila, InformePausas } from "../pausas/tipos.ts";
import type { Alerta, Seguimiento } from "../rondas/tipos.ts";

export interface DiaHoras { fecha: string; planificadas_min: number; trabajadas_min: number }
export interface Resumen {
  desde: string; hasta: string; sede_id: string | null; rol: Rol; truncado: boolean; trabajadores: number;
  presentes: number; presentes_por_sede: { sede_id: string; n: number }[];
  fichajes_hoy: { entradas: number; salidas: number };
  horas_diarias: DiaHoras[];
}
export interface DatosPanel {
  resumen: Resumen | null;
  ausencias: Ausencia[] | null;
  incidencias: IncidenciaFila[] | null;
  alertas: Alerta[] | null;
  terminales: PersonaDispositivos[] | null;
  pausas: InformePausas | null;
  rondas: Seguimiento | null;
  turnos: MiTurno[] | null;
}
export type ErroresPanel = Partial<Record<keyof DatosPanel, string>>;
export type Periodo = 7 | 30;

export interface FiltrosPanel { sede: string | null; periodo: Periodo; hoy: string; rol: Rol; modulos: readonly string[] }

export const datosVacios = (): DatosPanel => ({ resumen: null, ausencias: null, incidencias: null, alertas: null, terminales: null, pausas: null, rondas: null, turnos: null });

/** Pide solo lo que el rol y los módulos contratados permiten. Cada petición falla por separado: un widget roto no tumba el panel. */
export async function cargarPanel(c: ClienteKanten, f: FiltrosPanel): Promise<{ datos: DatosPanel; errores: ErroresPanel }> {
  const datos = datosVacios();
  const errores: ErroresPanel = {};
  const gestion = f.rol !== "operario";
  const tiene = (m: string) => f.modulos.includes(m);
  const pedir = async <K extends keyof DatosPanel>(clave: K, p: () => Promise<DatosPanel[K]>) => {
    try { datos[clave] = await p(); } catch (e) { errores[clave] = (e as Error).message; }
  };
  const tareas: Promise<void>[] = [
    pedir("resumen", () => llamar<Resumen>(c, "panel_resumen", { p_desde: sumarDias(f.hoy, -29), p_hasta: f.hoy, p_sede: f.sede })),
  ];
  if (gestion) {
    if (tiene("ausencias")) tareas.push(pedir("ausencias", () => {
      let q = c.from("ausencias").select("*").eq("estado", "aprobada").lte("desde", f.hoy).gte("hasta", f.hoy).limit(500);
      if (f.sede) q = q.eq("sede_id", f.sede);
      return leer<Ausencia>(q);
    }));
    if (tiene("pausas")) {
      tareas.push(pedir("incidencias", () => {
        let q = c.from("pausas_incidencias").select("*").eq("estado", "abierta").order("detectada_en", { ascending: false }).limit(500);
        if (f.sede) q = q.eq("sede_id", f.sede);
        return leer<IncidenciaFila>(q);
      }));
      tareas.push(pedir("pausas", () => llamar<InformePausas>(c, "pausas_informe", { p_desde: sumarDias(f.hoy, -(f.periodo - 1)), p_hasta: f.hoy, p_sede: f.sede })));
    }
    if (tiene("rondas")) {
      tareas.push(pedir("alertas", () => {
        let q = c.from("ron_alertas").select("*").eq("estado", "abierta").order("creada_en", { ascending: false }).limit(200);
        if (f.sede) q = q.eq("sede_id", f.sede);
        return leer<Alerta>(q);
      }));
      tareas.push(pedir("rondas", () => llamar<Seguimiento>(c, "ron_seguimiento", {})));
    }
    if (f.rol === "admin_tenant" || f.rol === "supervisor") tareas.push(pedir("terminales", () => llamar<PersonaDispositivos[]>(c, "dispositivos_empresa", { p_sede: f.sede })));
  } else if (tiene("cuadrantes")) {
    tareas.push(pedir("turnos", () => llamar<MiTurno[]>(c, "mis_turnos", { p_desde: new Date().toISOString(), p_hasta: new Date(Date.now() + 14 * 86_400_000).toISOString() })));
  }
  await Promise.all(tareas);
  return { datos, errores };
}

// ---------------------------------------------------------------------------------------------------------------------
// Cálculos puros

/** Los últimos n días de la serie (la serie llega ordenada por fecha). */
export const ultimosDias = (h: readonly DiaHoras[], n: number): DiaHoras[] => h.slice(Math.max(0, h.length - n));

export function totalesHoras(h: readonly DiaHoras[]): { planificadas: number; trabajadas: number; diferencia: number; porcentaje: number | null } {
  const planificadas = h.reduce((a, d) => a + d.planificadas_min, 0);
  const trabajadas = h.reduce((a, d) => a + d.trabajadas_min, 0);
  return { planificadas, trabajadas, diferencia: trabajadas - planificadas, porcentaje: planificadas > 0 ? Math.round((trabajadas / planificadas) * 100) : null };
}

/** Minutos como «12,5 h». */
export const horasTexto = (min: number): string => `${(min / 60).toFixed(1).replace(".", ",")} h`;

export function contarPor<T>(lista: readonly T[], clave: (x: T) => string): { clave: string; n: number }[] {
  const m = new Map<string, number>();
  for (const x of lista) m.set(clave(x), (m.get(clave(x)) ?? 0) + 1);
  return [...m].map(([k, n]) => ({ clave: k, n })).sort((a, b) => b.n - a.n || a.clave.localeCompare(b.clave));
}

export function cumplimientoPausas(inf: InformePausas): { total: number; sinIncidencias: number; conIncidencias: number; porcentaje: number | null; nPausas: number } {
  const total = inf.personas.length;
  const con = inf.personas.filter((p) => p.incidencias_abiertas > 0).length;
  return { total, sinIncidencias: total - con, conIncidencias: con, porcentaje: total > 0 ? Math.round(((total - con) / total) * 100) : null, nPausas: inf.personas.reduce((a, p) => a + p.n_pausas, 0) };
}

export function estadoTerminales(personas: readonly PersonaDispositivos[], ahora = Date.now()): { activos: number; revocados: number; pendientes: number; sinContacto: number } {
  let activos = 0, revocados = 0, pendientes = 0, sinContacto = 0;
  for (const p of personas) {
    pendientes += p.solicitudes.length;
    for (const d of p.dispositivos) {
      if (d.estado === "revocado") { revocados++; continue; }
      activos++;
      if (!d.ultimo_contacto_en || ahora - new Date(d.ultimo_contacto_en).getTime() > 86_400_000) sinContacto++;
    }
  }
  return { activos, revocados, pendientes, sinContacto };
}
