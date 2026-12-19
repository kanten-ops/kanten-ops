// Perfil de una cuenta que solo administra un grupo. Lógica pura: la sesión decide cuándo pedirlo y aquí se convierte la respuesta de
// api.grupo_perfil en el perfil que usa el resto de la aplicación. No da ningún acceso: la zona de grupo la sigue autorizando la base
// en cada llamada (api.grupo_*), y esta cuenta no lee nada de ninguna empresa porque su token no lleva empresa ni rol.
import { aErrorApi, llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type { Perfil, Rol } from "../lib/tipos.ts";
import type { RespuestaPerfilGrupo } from "./tipos.ts";

/**
 * Tras un 42501 de api.mi_perfil: ¿merece la pena preguntar por el perfil de grupo? Sí, salvo que el token diga que es el superadministrador
 * de plataforma, que tiene su propio perfil. Cualquier otro error (red, servidor) no se confunde con «esta cuenta no es de empresa».
 */
export const debeProbarPerfilDeGrupo = (codigo: string | null, rolDelToken: Rol | null): boolean => codigo === "42501" && rolDelToken !== "superadmin";

/** El perfil de la sesión para una cuenta de grupo. Sin segundo factor no hay organización: solo se sabe que es de grupo. */
export function perfilDeGrupo(r: RespuestaPerfilGrupo): Perfil {
  return {
    usuario: r.usuario,
    rol: "admin_grupo",
    mfa: r.mfa === true,
    tenant: { id: "", nombre: r.mfa && r.organizacion?.nombre ? r.organizacion.nombre : "Grupo" },
    sedes: [],
    trabajadores: [],
    modulos: [],
    organizacion: r.mfa ? r.organizacion ?? null : null,
  };
}

/**
 * Pide api.grupo_perfil. Devuelve null si la cuenta no administra ningún grupo (42501): entonces la sesión conserva el error original de
 * api.mi_perfil. Cualquier otro error se propaga.
 */
export async function pedirPerfilDeGrupo(cliente: ClienteOps): Promise<Perfil | null> {
  try {
    return perfilDeGrupo(await llamar<RespuestaPerfilGrupo>(cliente, "grupo_perfil"));
  } catch (e) {
    if (aErrorApi(e).codigo === "42501") return null;
    throw e;
  }
}
