// Llamadas a las funciones y vistas de api de pausas e incidencias (20270103000100_pausas_e_incidencias.sql).
import { leer, llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type { AvisoFila, CambiosPausas, ConfigEfectiva, ConfigVersionFila, EstadoMovimiento, IncidenciaFila, InformePausas, MiEstadoPausas, MovimientoFila } from "./tipos.ts";

export const miEstadoPausas = (c: ClienteOps) => llamar<MiEstadoPausas>(c, "pausas_mi_estado");
export const configPausas = (c: ClienteOps, sede?: string | null) => llamar<ConfigEfectiva>(c, "pausas_config", { p_sede: sede ?? null });
export const publicarConfigPausas = (c: ClienteOps, cambios: CambiosPausas, sede?: string | null) =>
  llamar<{ estado: string; nivel: string; version: number; valid_from: string; hash: string }>(c, "pausas_publicar_config", { p_valores: cambios, p_sede: sede ?? null, p_desde: null });
export const versionesConfigPausas = (c: ClienteOps) => leer<ConfigVersionFila>(c.from("pausas_config_versiones").select("*").order("valid_from", { ascending: false }).order("version", { ascending: false }).limit(60));

export const evaluarIncidencias = (c: ClienteOps) => llamar<{ omitido?: boolean; nuevas?: number }>(c, "pausas_evaluar");
export const incidenciasDelDia = (c: ClienteOps, dia: string, sede?: string | null) => {
  let q = c.from("pausas_incidencias").select("*").eq("dia", dia).order("detectada_en", { ascending: false }).limit(500);
  if (sede) q = q.eq("sede_id", sede);
  return leer<IncidenciaFila>(q);
};
/** Las incidencias abiertas de la propia persona (la política de lectura solo deja ver las suyas). */
export const misIncidenciasAbiertas = (c: ClienteOps) =>
  leer<IncidenciaFila>(c.from("pausas_incidencias").select("*").eq("estado", "abierta").order("detectada_en", { ascending: false }).limit(20));
export const movimientosDe = (c: ClienteOps, id: string) => leer<MovimientoFila>(c.from("pausas_incidencia_movimientos").select("*").eq("incidencia_id", id).order("id"));
export const avisosDe = (c: ClienteOps, id: string) => leer<AvisoFila>(c.from("pausas_avisos").select("*").eq("incidencia_id", id).order("id"));
export const decidirIncidencia = (c: ClienteOps, id: string, estado: EstadoMovimiento, comentario: string) =>
  llamar<boolean>(c, "pausas_resolver", { p_incidencia: id, p_estado: estado, p_comentario: comentario });
export const decidirVarias = (c: ClienteOps, ids: string[], estado: "justificada" | "resuelta", comentario: string) =>
  llamar<number>(c, "pausas_resolver_lote", { p_ids: ids, p_estado: estado, p_comentario: comentario });
export const nombresPausas = (c: ClienteOps, refs: string[]) => llamar<Record<string, string | null>>(c, "pausas_nombres", { p_refs: refs });
export const informePausas = (c: ClienteOps, desde: string, hasta: string, sede?: string | null) =>
  llamar<InformePausas>(c, "pausas_informe", { p_desde: desde, p_hasta: hasta, p_sede: sede ?? null });
