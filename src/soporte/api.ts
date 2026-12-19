// Llamadas de la pantalla de soporte de la empresa. Cada una es una sola llamada al esquema api; la identidad y la empresa salen del token
// firmado y el servidor confirma el rol contra la tabla de roles. p_tenant se envía porque la función lo exige, pero solo vale si es la
// propia empresa de la sesión: nunca elige otra.
import { llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type { DatosApertura } from "./logica.ts";

type C = Pick<ClienteOps, "rpc">;
const rpc = <R>(c: C, fn: string, args: Record<string, unknown> = {}) => llamar<R>(c as ClienteOps, fn, args);

export interface SesionAbierta { estado: "abierta"; sesion_id: string; inicio: string; fin: string; ticket: string }

export const soporteApi = {
  abrir: (c: C, tenant: string, d: DatosApertura) =>
    rpc<SesionAbierta>(c, "soporte_abrir", { p_tenant: tenant, p_motivo: d.motivo.trim(), p_ticket: d.ticket.trim(), p_agente: d.agente.trim(), p_horas: d.horas }),
  cerrar: (c: C, sesion: string) => rpc<{ estado: "cerrada" | "ya_cerrada" | "caducada"; sesion_id: string }>(c, "soporte_cerrar", { p_sesion: sesion }),
};
