// Cliente de la función de borde «asistente-externo»: una llamada POST con el JWT de la persona. No guarda nada en
// el navegador. La clave de proveedor de la empresa solo viaja de la consola a la función (y nunca vuelve).
import type { RespuestaExterna, ResumenBase } from "../../supabase/functions/_shared/ia_externa_nucleo.ts";

export type { RespuestaExterna, ResumenBase };

export interface EstadoExterno {
  externa_activa: boolean;
  automatica: boolean;
  configurada: boolean;
  /** Texto propio de la empresa; si es nulo, rige la plantilla de OpskrOn. */
  advertencia: string | null;
  restantes_hoy: number;
}

export type SalidaExterna =
  | { ok: true; estado: "base_responde"; resultados: ResumenBase[] }
  | { ok: true; estado: "sin_base"; mensaje: string; ofrece_externa: true; base_parcial: ResumenBase[]; restantes_hoy: number; automatica: boolean }
  | { ok: true; estado: "riesgo"; categorias: string[]; mensaje: string }
  | { ok: true; estado: "externa"; respuesta: RespuestaExterna; advertencia: string; desde_cache: boolean; base_parcial: ResumenBase[]; restantes_hoy: number; uso_id: string | null }
  | { ok: false; error: string; mensaje: string; motivo?: string };

export interface DependenciasExterno {
  /** URL del proyecto de Supabase, sin barra final. */
  url: string;
  token: () => Promise<string | null>;
  anon?: string;
  fetch?: typeof fetch;
}

export const urlFuncionExterna = (url: string): string => `${url.replace(/\/+$/, "")}/functions/v1/asistente-externo`;

export async function llamarExterno(d: DependenciasExterno, cuerpo: Record<string, unknown>): Promise<Record<string, unknown> & { ok: boolean }> {
  const token = await d.token();
  if (!token) return { ok: false, error: "no_autenticado", mensaje: "Inicia sesión para usar el asistente." };
  let r: Response;
  try {
    r = await (d.fetch ?? fetch)(urlFuncionExterna(d.url), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(d.anon ? { apikey: d.anon } : {}) },
      body: JSON.stringify(cuerpo),
    });
  } catch {
    return { ok: false, error: "sin_red", mensaje: "Sin conexión. Buscar fuera de la base necesita red; la base de conocimiento sigue disponible sin ella." };
  }
  let j: unknown;
  try { j = await r.json(); } catch { return { ok: false, error: "respuesta_ilegible", mensaje: "El servicio ha devuelto una respuesta que no se entiende. Inténtalo de nuevo." }; }
  const o = (j ?? {}) as Record<string, unknown>;
  if (o.ok === true) return o as Record<string, unknown> & { ok: true };
  return { ...o, ok: false, error: typeof o.error === "string" ? o.error : "error_del_asistente", mensaje: typeof o.mensaje === "string" ? o.mensaje : "No se ha podido atender la consulta." };
}

export async function consultarExterna(d: DependenciasExterno, p: { pregunta: string; modo: "consultar" | "buscar_fuera" | "auto" }): Promise<SalidaExterna> {
  return (await llamarExterno(d, { accion: "consultar", ...p })) as unknown as SalidaExterna;
}

/** Solo se enlazan direcciones web: nada de javascript: ni data:. */
export function esEnlaceWebSeguro(url: string): boolean {
  try { const u = new URL(url); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; }
}
