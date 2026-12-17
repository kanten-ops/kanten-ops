// Estado de la jornada y de la pausa tal como lo ve la app del trabajador. Puro y sin DOM, para probarlo con node:test.
//
// La app no puede esperar al servidor para saber si el trabajador está en pausa: fichar funciona sin red, y el estado sale de los
// recibos que el teléfono guardó (cola cifrada) con el estado del servidor solo como respaldo para un teléfono recién abierto.
// El servidor vuelve a comprobarlo todo al recibir cada evento (pausas.validar_evento): esto solo decide qué botón se enseña.
import type { Recibo } from "../cola/recibo.ts";
import { MOTIVOS, type ConfigApp, type EstadoServidor, type MotivoPausa, type ReglaMotivo } from "./tipos.ts";

export type TipoEvento = "entrada" | "salida" | "pausa_inicio" | "pausa_fin";
export const esEventoDeJornada = (t: string): boolean => t === "entrada" || t === "salida";
export const esEventoDePausa = (t: string): boolean => t === "pausa_inicio" || t === "pausa_fin";
export const esMotivo = (m: unknown): m is MotivoPausa => typeof m === "string" && (MOTIVOS as readonly string[]).includes(m);

/** Plantilla estándar de plataforma (la misma que siembra la migración), para un teléfono que aún no ha podido leer la de su empresa. */
export const CONFIG_APP_POR_DEFECTO: ConfigApp = {
  motivos: {
    descanso: { permitida: true, max_min: 20, pagada: false, cuenta_descanso: true },
    comida: { permitida: true, max_min: 60, pagada: false, cuenta_descanso: true },
    gestion: { permitida: true, max_min: 30, pagada: true, cuenta_descanso: false },
    otro: { permitida: false, max_min: 15, pagada: false, cuenta_descanso: false },
  },
  motivo_obligatorio: false,
  max_pausas_jornada: 6,
  descanso_minimo_min: 15,
  descanso_desde_jornada_h: 6,
  avisos_convenio: [],
  convenio_nota: "",
};

export interface ReciboMin { event_id: string; event_type: string; estado: string; guardado_en: number }

export interface EstadoJornada {
  dentro: boolean;
  enPausa: boolean;
  /** Instante (ms) en que empezó la pausa abierta. */
  pausaDesde: number | null;
  pausaMotivo: MotivoPausa | null;
  /** Instante (ms) de la entrada de la jornada abierta, si el móvil la conoce. */
  entradaDesde: number | null;
  /** Pausas que lleva la jornada abierta según el móvil. */
  nPausas: number;
  fuente: "movil" | "servidor" | "ninguna";
}

const VENTANA_MS = 20 * 3_600_000;

/**
 * Estado de la jornada. Manda lo último que hizo la persona en este móvil, confirmado o no: un fichaje pendiente de envío ya
 * cambia el botón. Los rechazados no cuentan. Si el móvil no tiene nada reciente (teléfono nuevo, o jornada de hace más de veinte
 * horas), se usa lo que dice el servidor y, por último, el tramo abierto que ya traía la jornada.
 */
export function estadoJornada(
  recibos: readonly ReciboMin[], ahora: number, servidor: EstadoServidor | null, tramoAbierto: boolean,
  motivoLocal: { event_id: string; motivo: MotivoPausa } | null = null,
): EstadoJornada {
  const validos = recibos.filter((r) => r.estado !== "rechazado" && ahora - r.guardado_en < VENTANA_MS);
  const ultJ = validos.find((r) => esEventoDeJornada(r.event_type));
  const ultP = validos.find((r) => esEventoDePausa(r.event_type) && (!ultJ || r.guardado_en >= ultJ.guardado_en));
  const dentro = ultJ ? ultJ.event_type === "entrada" : servidor ? servidor.dentro : tramoAbierto;
  const fuente: EstadoJornada["fuente"] = ultJ || ultP ? "movil" : servidor ? "servidor" : "ninguna";
  if (!dentro) return { dentro: false, enPausa: false, pausaDesde: null, pausaMotivo: null, entradaDesde: null, nPausas: 0, fuente };
  const entradaDesde = ultJ ? ultJ.guardado_en : servidor?.entrada_t ? Date.parse(servidor.entrada_t) : null;
  // Pausas de la jornada abierta que el móvil conoce: las posteriores a su entrada.
  const nPausas = validos.filter((r) => r.event_type === "pausa_inicio" && (!ultJ || r.guardado_en >= ultJ.guardado_en)).length || (ultJ ? 0 : servidor?.n_pausas ?? 0);
  if (ultP) {
    const enPausa = ultP.event_type === "pausa_inicio";
    return {
      dentro, enPausa, pausaDesde: enPausa ? ultP.guardado_en : null, entradaDesde, nPausas, fuente,
      pausaMotivo: enPausa ? (motivoLocal && motivoLocal.event_id === ultP.event_id ? motivoLocal.motivo : esMotivo(servidor?.pausa_motivo) ? servidor!.pausa_motivo : null) : null,
    };
  }
  if (!ultJ && servidor?.en_pausa) {
    return { dentro, enPausa: true, pausaDesde: servidor.pausa_t ? Date.parse(servidor.pausa_t) : null, pausaMotivo: esMotivo(servidor.pausa_motivo) ? servidor.pausa_motivo : null, entradaDesde, nPausas, fuente };
  }
  return { dentro, enPausa: false, pausaDesde: null, pausaMotivo: null, entradaDesde, nPausas, fuente };
}

/** Motivos que la empresa permite, en el orden de siempre. Sin ninguno permitido no hay botón de pausa. */
export function motivosPermitidos(config: ConfigApp): MotivoPausa[] {
  return MOTIVOS.filter((m) => config.motivos[m]?.permitida);
}

export function reglaDe(config: ConfigApp, motivo: MotivoPausa | null): ReglaMotivo | null {
  return motivo ? config.motivos[motivo] ?? null : null;
}

export interface BotonesPausa { pausar: boolean; reanudar: boolean; motivo: "elegir" | "directo"; porQue?: string }

/**
 * Qué botones de pausa se enseñan. Pausar solo dentro de la jornada, sin pausa abierta y con margen de pausas; reanudar solo en
 * pausa. Con varios motivos permitidos se pide elegir; con uno solo se usa ése sin preguntar.
 */
export function botonesPausa(estado: EstadoJornada, config: ConfigApp): BotonesPausa {
  const permitidos = motivosPermitidos(config);
  const motivo: BotonesPausa["motivo"] = permitidos.length > 1 ? "elegir" : "directo";
  if (!estado.dentro) return { pausar: false, reanudar: false, motivo, porQue: "Ficha la entrada para poder pausar." };
  if (estado.enPausa) return { pausar: false, reanudar: true, motivo };
  if (permitidos.length === 0) return { pausar: false, reanudar: false, motivo, porQue: "Tu empresa no permite pausas." };
  if (estado.nPausas >= config.max_pausas_jornada) return { pausar: false, reanudar: false, motivo, porQue: `Has llegado al máximo de ${config.max_pausas_jornada} pausas de la jornada.` };
  return { pausar: true, reanudar: false, motivo };
}

export const minutosDesde = (desde: number | null, ahora: number): number => (desde === null ? 0 : Math.max(0, Math.floor((ahora - desde) / 60_000)));

/** «12 min de 45», con la alerta cuando se pasa. */
export function progresoPausa(desde: number | null, ahora: number, maxMin: number | null): { minutos: number; texto: string; excedida: boolean } {
  const minutos = minutosDesde(desde, ahora);
  const excedida = maxMin !== null && minutos > maxMin;
  return { minutos, excedida, texto: maxMin === null ? `${minutos} min` : `${minutos} min de ${maxMin}` };
}

/** Recibos de pausa de la jornada, para mostrar una línea del tiempo del día. */
export function recibosDePausa<T extends ReciboMin>(recibos: readonly T[]): T[] {
  return recibos.filter((r) => esEventoDePausa(r.event_type));
}

export type { Recibo };
