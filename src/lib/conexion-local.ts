// Conexión con el servidor guardada en el aparato. SOLO para la app nativa: si al compilar no se fijó la clave pública de
// Supabase (scripts/build-app.mjs), la persona la pega una vez en «Pruebas del móvil» y queda en este teléfono. Es la clave
// pública (anon), pensada para ir en cualquier web; nunca una clave de servicio (supabase.test.ts lo vigila). Sin ella no hay
// acceso a nada: lo protege la sesión de cada persona y la RLS de la base.
import { esContenedor } from "../plataforma/contenedor.ts";

const CLAVE = "kanten:conexion";
// La de servicio (rol «service» + «_role») y las nuevas secretas. El texto se parte para que la vigilancia de supabase.test.ts no se confunda con esta defensa.
const CLAVE_PROHIBIDA = new RegExp(`${"service"}_role|sb_secret_`, "i");

export interface ConexionGuardada { url?: string; claveAnonima?: string }

export function leerConexionGuardada(almacen: Pick<Storage, "getItem"> | null = typeof localStorage === "undefined" ? null : localStorage): ConexionGuardada {
  if (!esContenedor() || !almacen) return {};
  try {
    const j = JSON.parse(almacen.getItem(CLAVE) ?? "{}") as ConexionGuardada;
    return { url: typeof j.url === "string" ? j.url : undefined, claveAnonima: typeof j.claveAnonima === "string" ? j.claveAnonima : undefined };
  } catch {
    return {};
  }
}

/** Valida y guarda. Devuelve un mensaje de error en español, o null si quedó guardada. */
export function guardarConexion(url: string, claveAnonima: string, almacen: Pick<Storage, "setItem"> = localStorage): string | null {
  const u = url.trim().replace(/\/+$/, "");
  const k = claveAnonima.trim();
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(u)) return "La dirección debe empezar por https:// y no llevar nada detrás del dominio.";
  if (!k) return "Falta la clave pública.";
  if (CLAVE_PROHIBIDA.test(k)) return "Esa es una clave secreta. Pega solo la clave pública («anon» o «publishable»); la secreta no debe estar nunca en un teléfono.";
  const cuerpo = k.split(".")[1];
  if (cuerpo) {
    try {
      const rol = (JSON.parse(atob(cuerpo.replace(/-/g, "+").replace(/_/g, "/"))) as { role?: string }).role;
      if (rol && rol !== "anon") return `Esa clave tiene el rol «${rol}». Hace falta la clave pública, con rol «anon».`;
    } catch { /* no es un JWT: puede ser una clave sb_publishable_ */ }
  }
  try {
    almacen.setItem(CLAVE, JSON.stringify({ url: u, claveAnonima: k }));
    return null;
  } catch {
    return "El teléfono no deja guardar la configuración.";
  }
}

export function olvidarConexion(almacen: Pick<Storage, "removeItem"> = localStorage): void {
  try { almacen.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
}
