// Cliente de Supabase en el navegador. Solo usa la URL pública del proyecto y la clave anónima
// (publicable), que van en el paquete de cualquier web por diseño: lo que protege los datos es la
// sesión de la persona y la RLS de la base, nunca esta clave. Ninguna clave de servicio entra en
// este repositorio ni en el navegador (lo comprueba supabase.test.ts). Las llamadas van al esquema
// api, el único que expone la API (supabase/config.toml).
import { createClient } from "@supabase/supabase-js";
import { leerConexionGuardada } from "./conexion-local.ts";

function crear(url: string, claveAnonima: string) {
  return createClient(url, claveAnonima, {
    db: { schema: "api" },
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
}

export type ClienteKanten = ReturnType<typeof crear>;

let unico: ClienteKanten | undefined;

export function configuracionSupabase(): { url: string; claveAnonima: string } | null {
  // En la app nativa, lo fijado al compilar manda; lo que falte puede completarlo la persona en «Pruebas del móvil».
  const guardada = leerConexionGuardada();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || guardada.url;
  const claveAnonima = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || guardada.claveAnonima;
  return url && claveAnonima ? { url, claveAnonima } : null;
}

export function clienteSupabase(): ClienteKanten {
  if (unico) return unico;
  const c = configuracionSupabase();
  if (!c) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY");
  unico = crear(c.url, c.claveAnonima);
  return unico;
}
