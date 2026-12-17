// Envío de las escrituras en cola al servidor y clasificación de lo que contesta. Un fallo de red, de
// sesión caducada o del servidor es pasajero (se reintenta con la misma clave, sin duplicar); una
// regla del negocio o un permiso es definitivo y se explica a la persona.
import { aErrorApi, type ErrorApi } from "../lib/api.ts";
import type { ClienteKanten } from "../lib/supabase.ts";
import { explicarError, explicarMotivo } from "./explicaciones.ts";
import type { ArgsAceptarOferta, ArgsOfrecerTurno, ArgsSolicitarAusencia, Enviador, Mutacion, ResultadoEnvio } from "./mutaciones.ts";

/** Intentos con un error desconocido antes de darlo por definitivo. */
export const MAX_INTENTOS_DESCONOCIDOS = 5;

export function clasificarError(e: ErrorApi, intentos: number): ResultadoEnvio {
  if (e.sinRed) return { tipo: "reintentar", error: "Sin conexión" };
  if (e.codigo === "PGRST301" || e.codigo === "PGRST303" || /jwt|token/i.test(e.message)) return { tipo: "reintentar", error: "La sesión se está renovando" };
  if (e.codigo && /^(42501|22023|22P02|22007|22008|23\d{3}|P0001)$/.test(e.codigo)) {
    return { tipo: "rechazo", motivo: e.detalle ?? e.codigo, explicacion: explicarError(e) };
  }
  if (e.codigo && /^(5\d{2}|PGRST[12]\d\d|57\w{3}|08\w{3}|53\w{3}|40\w{3})$/.test(e.codigo)) return { tipo: "reintentar", error: e.message };
  if (intentos >= MAX_INTENTOS_DESCONOCIDOS) return { tipo: "rechazo", motivo: e.codigo ?? "desconocido", explicacion: explicarError(e) };
  return { tipo: "reintentar", error: e.message };
}

export function clasificarRespuesta(d: unknown, tipo: Mutacion["tipo"] = "solicitar_ausencia"): ResultadoEnvio {
  const r = (d ?? {}) as Record<string, unknown>;
  if (r.estado === "rechazado") {
    const motivo = typeof r.motivo === "string" ? r.motivo : "rechazado";
    return { tipo: "rechazo", motivo, explicacion: explicarMotivo(motivo, tipo) };
  }
  return { tipo: "ok", resultado: r };
}

/** Función idempotente del servidor y argumentos de cada tipo de escritura. La clave de la mutación es la de idempotencia. */
function llamadaDe(m: Mutacion): { funcion: string; args: Record<string, unknown> } | null {
  switch (m.tipo) {
    case "solicitar_ausencia": {
      const a = m.args as ArgsSolicitarAusencia;
      return { funcion: "solicitar_ausencia_idem", args: { p_clave: m.id, p_worker_ref: a.worker_ref, p_clase: a.clase, p_categoria: a.categoria, p_desde: a.desde, p_hasta: a.hasta, p_dias: a.dias } };
    }
    case "ofrecer_turno": {
      const a = m.args as ArgsOfrecerTurno;
      return { funcion: "ofrecer_turno_idem", args: { p_clave: m.id, p_turno_ref: a.turno_ref, p_tipo: a.tipo, p_contraparte: a.contraparte, p_turno_contraparte: a.turno_contraparte } };
    }
    case "aceptar_oferta": {
      const a = m.args as ArgsAceptarOferta;
      return { funcion: "aceptar_oferta_idem", args: { p_clave: m.id, p_oferta: a.oferta } };
    }
    default:
      return null;
  }
}

export function crearEnviador(cliente: Pick<ClienteKanten, "rpc">): Enviador {
  return async (m: Mutacion): Promise<ResultadoEnvio> => {
    const l = llamadaDe(m);
    if (!l) return { tipo: "rechazo", motivo: "tipo_desconocido", explicacion: "Esta app no sabe enviar ese tipo de solicitud." };
    let r;
    try {
      r = await cliente.rpc(l.funcion, l.args);
    } catch (e) {
      return clasificarError(aErrorApi(e), m.intentos);
    }
    if (r.error) return clasificarError(aErrorApi(r.error), m.intentos);
    return clasificarRespuesta(r.data, m.tipo);
  };
}
