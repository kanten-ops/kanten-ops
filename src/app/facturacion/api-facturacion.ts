// Llamadas de las pantallas de facturación a la función de borde «cobro». El único punto de
// contacto con la sesión de la persona es obtenerToken: aquí se lee de la sesión de Supabase del
// proveedor de sesión de la aplicación (src/lib/sesion.tsx).
import type { ClienteKanten } from "@/lib/supabase";

export interface EstadoCobro {
  tenant_id: string;
  suscripcion: {
    estado: string;
    plan: string;
    centros: number;
    modulos: string[];
    total_mensual_centimos: number;
    moneda: string;
    periodo_inicio: string | null;
    periodo_fin: string | null;
    cancelar_al_final: boolean;
  } | null;
  tiene_cliente: boolean;
  ultima_sesion: { estado: string; centros: number; modulos: string[]; total_mensual_centimos: number; creada_en: string } | null;
  modulos_activos: string[];
  cobro_configurado: boolean;
}

export class ErrorCobro extends Error {
  codigo: string;
  constructor(codigo: string, mensaje: string) {
    super(mensaje);
    this.name = "ErrorCobro";
    this.codigo = codigo;
  }
}

function base(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new ErrorCobro("sin_configurar", "Falta NEXT_PUBLIC_SUPABASE_URL");
  return `${url.replace(/\/+$/, "")}/functions/v1/cobro`;
}

async function pedir<T>(cliente: ClienteKanten, ruta: string, metodo: "GET" | "POST", cuerpo?: unknown): Promise<T> {
  const { data } = await cliente.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ErrorCobro("sin_sesion", "Inicia sesión.");
  let r: Response;
  try {
    r = await fetch(`${base()}/${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, ...(cuerpo ? { "Content-Type": "application/json" } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ErrorCobro("sin_red", "Sin conexión con el servidor.");
  }
  const j = (await r.json().catch(() => ({}))) as { error?: string; mensaje?: string };
  if (!r.ok) throw new ErrorCobro(j.error ?? "error", j.mensaje ?? "No se pudo completar la operación.");
  return j as T;
}

export const obtenerEstado = (c: ClienteKanten) => pedir<EstadoCobro>(c, "estado", "GET");
export const abrirCheckout = (c: ClienteKanten, pedido: { plan: "base"; centros: number; modulos: string[] }) =>
  pedir<{ url: string; session_id: string }>(c, "checkout", "POST", pedido);
export const abrirPortal = (c: ClienteKanten) => pedir<{ url: string }>(c, "portal", "POST", {});
