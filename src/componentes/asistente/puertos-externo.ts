"use client";

import { llamar } from "../../lib/api";
import { configuracionSupabase, type ClienteKanten } from "../../lib/supabase";
import { consultarExterna, llamarExterno, type DependenciasExterno, type EstadoExterno, type SalidaExterna } from "../../ia-externa/cliente";

export interface PuertosExterno {
  estado: () => Promise<EstadoExterno | null>;
  consultar: (p: { pregunta: string; modo: "consultar" | "buscar_fuera" | "auto" }) => Promise<SalidaExterna>;
  valorar: (usoId: string, util: boolean) => Promise<boolean>;
  sugerir: (pregunta: string) => Promise<{ ok: boolean; mensaje?: string }>;
}

export function dependenciasExterno(cliente: ClienteKanten): DependenciasExterno {
  const cfg = configuracionSupabase();
  return { url: cfg?.url ?? "", anon: cfg?.claveAnonima, token: async () => (await cliente.auth.getSession()).data.session?.access_token ?? null };
}

export function puertosExterno(cliente: ClienteKanten): PuertosExterno {
  const d = dependenciasExterno(cliente);
  return {
    estado: async () => { try { return await llamar<EstadoExterno>(cliente, "ia_externa_estado"); } catch { return null; } },
    consultar: (p) => consultarExterna(d, p),
    valorar: async (uso_id, util) => (await llamarExterno(d, { accion: "valorar", uso_id, util })).ok,
    sugerir: async (pregunta) => {
      const r = await llamarExterno(d, { accion: "sugerir", pregunta });
      return { ok: r.ok, mensaje: typeof r.mensaje === "string" ? r.mensaje : undefined };
    },
  };
}
