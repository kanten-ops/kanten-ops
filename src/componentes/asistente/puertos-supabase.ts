"use client";

import { llamar } from "../../lib/api";
import { configuracionSupabase, type ClienteKanten } from "../../lib/supabase";
import { preguntar } from "../../asistente/cliente-asistente";
import type { PuertosChat } from "./ChatAsistente";

/** Puertos del chat sobre la sesión de Supabase: la función de borde con el JWT y api.asistente_decidir. */
export function puertosSupabase(cliente: ClienteKanten): PuertosChat {
  const cfg = configuracionSupabase();
  return {
    preguntar: (p) => preguntar({
      url: cfg?.url ?? "", anon: cfg?.claveAnonima,
      token: async () => (await cliente.auth.getSession()).data.session?.access_token ?? null,
    }, p),
    decidir: async (id, decision) => {
      const r = await llamar<{ estado: string }>(cliente, "asistente_decidir", { p_id: id, p_decision: decision });
      return r.estado;
    },
  };
}
