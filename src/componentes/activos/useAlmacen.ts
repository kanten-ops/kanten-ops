"use client";

// Contexto de Storage de la sesión actual: sube las fotos y firmas de una operación antes de llamar a la API y lee
// los archivos (de la base o del cubo) comprobando su huella.
import { useMemo } from "react";
import { aErrorApi, llamar } from "@/lib/api";
import { configuracionSupabase, type ClienteKanten } from "@/lib/supabase";
import { useSesionLista } from "@/lib/sesion";
import { leerObjeto, prepararArgumentosDe, type ArchivoLeido, type ContextoAlmacen, type MetaArchivo } from "@/activos/almacen";

export function contextoAlmacen(cliente: ClienteKanten, tenantId: string): ContextoAlmacen | null {
  const cfg = configuracionSupabase();
  if (!cfg) return null;
  return {
    urlBase: cfg.url, claveApi: cfg.claveAnonima, tenantId,
    token: async () => {
      const { data } = await cliente.auth.getSession();
      if (!data.session) throw new Error("La sesión ha caducado");
      return data.session.access_token;
    },
  };
}

export interface Almacen {
  ctx: ContextoAlmacen | null;
  /** Sube a Storage las fotos y firmas de los argumentos y llama a la función de la API. */
  llamar: <T = unknown>(fn: string, args: Record<string, unknown>) => Promise<T>;
  /** Lee una foto o firma por su identificador (null si no existe o no la puede ver). */
  leer: (id: string) => Promise<ArchivoLeido | null>;
}

export function useAlmacen(): Almacen {
  const { cliente, perfil } = useSesionLista();
  return useMemo(() => {
    const ctx = contextoAlmacen(cliente, perfil.tenant.id);
    return {
      ctx,
      llamar: async <T,>(fn: string, args: Record<string, unknown>) => llamar<T>(cliente, fn, await prepararArgumentosDe(ctx, fn, args)),
      leer: async (id: string) => {
        try {
          const meta = await llamar<MetaArchivo | null>(cliente, "act_archivo_meta", { p_id: id });
          if (!meta) return null;
          return ctx ? await leerObjeto(ctx, meta) : meta.datos ? { src: meta.datos, integro: true } : null;
        } catch (e) {
          if (aErrorApi(e).sinRed) return null;
          throw e;
        }
      },
    };
  }, [cliente, perfil.tenant.id]);
}
