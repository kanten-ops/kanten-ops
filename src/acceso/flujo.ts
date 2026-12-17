// Qué falta para que esta sesión cumpla lo que la empresa exige: vincular el dispositivo, esperar su aprobación o
// completar el segundo factor. La sesión lo consulta al arrancar y tras cada paso. Con la vinculación apagada no
// hace nada. Sin red no bloquea: el servidor lo exige cuando se sincroniza.
import type { ClienteKanten } from "../lib/supabase.ts";
import { aErrorApi } from "../lib/api.ts";
import { miAcceso } from "./api-acceso.ts";
import { olvidarPar, presentarDispositivo } from "./cliente-acceso.ts";
import type { MiAcceso } from "./tipos.ts";

export type PasoAcceso = "dispositivo_nuevo" | "dispositivo_revocado" | "factor" | "error";
export type ResultadoAcceso =
  | { tipo: "seguir"; acceso: MiAcceso | null }
  | { tipo: "incompleto"; paso: PasoAcceso; acceso: MiAcceso | null; solicitud?: { id: string; caduca_en: string; codigo: string | null }; mensaje?: string };

const clave = (id: string) => `kanten-sol-codigo-${id}`;
/** El código corto se enseña una sola vez; se guarda en este móvil mientras la solicitud siga pendiente. */
export function codigoGuardado(solicitud: string): string | null {
  try { return localStorage.getItem(clave(solicitud)); } catch { return null; }
}
function guardarCodigo(solicitud: string, codigo: string) {
  try { localStorage.setItem(clave(solicitud), codigo); } catch { /* sin almacenamiento */ }
}

export async function comprobarAcceso(cliente: ClienteKanten, usuario: string, regenerar = false): Promise<ResultadoAcceso> {
  let a = await miAcceso(cliente);
  // Un usuario de plataforma (o cualquiera sin empresa) recibe {estado: "sin_rol"} sin factores ni modo: no hay acceso que gestionar.
  if (a.estado === "sin_rol" || !a.factores) return { tipo: "seguir", acceso: null };
  if (a.modo === "apagada") return { tipo: "seguir", acceso: a };
  const exige = a.modo === "exigir";
  if (!a.factores.dispositivo || regenerar) {
    const { data } = await cliente.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { tipo: "seguir", acceso: a };
    let r;
    try {
      r = await presentarDispositivo(token, usuario, regenerar);
    } catch (e) {
      // Sin red o sin función de borde: con la vinculación exigida no se puede dar por buena la sesión.
      const err = aErrorApi(e);
      if (!exige || err.sinRed || /fetch|network/i.test(String(err.message))) return { tipo: "seguir", acceso: a };
      return { tipo: "incompleto", paso: "error", acceso: a, mensaje: "No se pudo comprobar este dispositivo. Inténtalo de nuevo." };
    }
    if (r.estado === "vinculada") {
      // El token anterior pudo salir sin tenant ni rol: se renueva para recibirlos.
      if (a.estado !== "listo") await cliente.auth.refreshSession();
      a = await miAcceso(cliente);
    } else if (r.estado === "pendiente") {
      if (r.codigo) guardarCodigo(r.solicitud_id, r.codigo);
      if (exige) return { tipo: "incompleto", paso: "dispositivo_nuevo", acceso: a, solicitud: { id: r.solicitud_id, caduca_en: r.caduca_en, codigo: r.codigo ?? codigoGuardado(r.solicitud_id) } };
    } else if (r.estado === "revocado") {
      if (exige) return { tipo: "incompleto", paso: "dispositivo_revocado", acceso: a };
    } else if (r.estado === "rechazado") {
      if (exige) return { tipo: "incompleto", paso: "error", acceso: a, mensaje: textoRechazo(r.motivo) };
    }
  }
  if (a.estado === "segundo_factor") return { tipo: "incompleto", paso: "factor", acceso: a };
  if (a.estado === "dispositivo" && exige) return { tipo: "incompleto", paso: "error", acceso: a, mensaje: "Este dispositivo todavía no está aprobado." };
  return { tipo: "seguir", acceso: a };
}

function textoRechazo(motivo: string): string {
  if (motivo === "dispositivo_de_otra_cuenta") return "Este móvil está vinculado a otra cuenta.";
  if (motivo === "demasiadas_solicitudes") return "Hay demasiadas solicitudes pendientes. Pide a quien administra que las resuelva.";
  return "No se pudo vincular este dispositivo.";
}

/** Este móvil se declara nuevo: olvida su clave para pedir acceso otra vez. */
export async function pedirComoNuevo(usuario: string): Promise<void> {
  await olvidarPar(usuario);
}
