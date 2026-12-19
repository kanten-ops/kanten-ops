// Llamadas de la información sobre datos y de los derechos. Cada una es una sola llamada al esquema api; la empresa y la persona salen
// del token firmado y el servidor confirma el rol contra la tabla de roles. Nada se guarda en el navegador: lo que la persona escribe va al
// servidor o se pierde, y sin red la pantalla lo dice en vez de guardarlo en el teléfono.
import { llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type { Lectura, MiSolicitud, ResumenPrivacidad, SolicitudEmpresa } from "./logica.ts";

type C = Pick<ClienteOps, "rpc">;
const rpc = <R>(c: C, fn: string, args: Record<string, unknown> = {}) => llamar<R>(c as ClienteOps, fn, args);

export type Canal = "app" | "pwa";

export const privacidadApi = {
  lectura: (c: C, version: string) => rpc<Lectura>(c, "privacidad_lectura", { p_version: version }),
  confirmarLectura: (c: C, version: string, canal: Canal) => rpc<Lectura>(c, "privacidad_confirmar_lectura", { p_version: version, p_canal: canal }),
  solicitar: (c: C, derecho: string, detalle: string) =>
    rpc<{ id: string; derecho: string; estado: string; recibida_en: string; vence_en: string }>(c, "privacidad_solicitar", { p_derecho: derecho, p_detalle: detalle.trim() === "" ? null : detalle }),
  misSolicitudes: (c: C) => rpc<MiSolicitud[]>(c, "privacidad_mis_solicitudes"),
  solicitudes: (c: C) => rpc<SolicitudEmpresa[]>(c, "privacidad_solicitudes"),
  resolver: (c: C, id: string, estado: string, nota: string) =>
    rpc<{ id: string; estado: string; vence_en: string }>(c, "privacidad_resolver", { p_solicitud: id, p_estado: estado, p_nota: nota.trim() === "" ? null : nota }),
  resumen: (c: C, version: string) => rpc<ResumenPrivacidad>(c, "privacidad_resumen", { p_version: version }),
};
