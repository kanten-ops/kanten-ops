import { llamar } from "../lib/api.ts";
import type { ClienteKanten } from "../lib/supabase.ts";
import type { AjustesAcceso, ConfigAcceso, MiAcceso, MisDispositivos, PersonaDispositivos, Senal } from "./tipos.ts";

export const miAcceso = (c: ClienteKanten) => llamar<MiAcceso>(c, "mi_acceso");
export const misDispositivos = (c: ClienteKanten) => llamar<MisDispositivos>(c, "mis_dispositivos");
export const aprobarDispositivo = (c: ClienteKanten, solicitud: string, codigo?: string) =>
  llamar<{ estado: string; intentos_restantes?: number }>(c, "aprobar_dispositivo", { p_solicitud: solicitud, p_codigo: codigo ?? null });
export const rechazarDispositivo = (c: ClienteKanten, solicitud: string) => llamar<{ estado: string }>(c, "rechazar_dispositivo", { p_solicitud: solicitud });
export const revocarDispositivo = (c: ClienteKanten, id: string, motivo: string, borrar = false) =>
  llamar<boolean>(c, "revocar_dispositivo_persona", { p_dispositivo: id, p_motivo: motivo, p_borrar: borrar });
export const renombrarDispositivo = (c: ClienteKanten, id: string, nombre: string) => llamar<boolean>(c, "renombrar_dispositivo", { p_dispositivo: id, p_nombre: nombre });
export const revocarLlave = (c: ClienteKanten, id: string) => llamar<boolean>(c, "revocar_llave_acceso", { p_id: id });
export const configAcceso = (c: ClienteKanten) => llamar<ConfigAcceso>(c, "acceso_config");
export const guardarAjustes = (c: ClienteKanten, p: Partial<Omit<AjustesAcceso, "guardados">>) => llamar<ConfigAcceso>(c, "guardar_acceso_ajustes", { p });
export const guardarPolitica = (c: ClienteKanten, rol: string, nivel: number, sede: string | null, servicio: string | null) =>
  llamar<string>(c, "guardar_politica_acceso", { p_rol: rol, p_nivel: nivel, p_sede: sede, p_servicio: servicio });
export const borrarPolitica = (c: ClienteKanten, id: string) => llamar<boolean>(c, "borrar_politica_acceso", { p_id: id });
export const dispositivosEmpresa = (c: ClienteKanten) => llamar<PersonaDispositivos[]>(c, "dispositivos_empresa");
export const senalesDispositivo = (c: ClienteKanten, limite = 100) => llamar<Senal[]>(c, "senales_dispositivo", { p_limite: limite });
export const emitirCodigoDispositivo = (c: ClienteKanten, usuario: string) => llamar<{ codigo: string; caduca_en: string }>(c, "emitir_codigo_dispositivo", { p_usuario: usuario });
