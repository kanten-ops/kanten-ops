// Llamadas de las pantallas de facturación a la función de borde «cobro». El único punto de
// contacto con la sesión de la persona es obtenerToken: aquí se lee de la sesión de Supabase del
// proveedor de sesión de la aplicación (src/lib/sesion.tsx).
import type { ClienteOps } from "@/lib/supabase";

export interface SuscripcionEstado {
  estado: string;
  plan: string;
  modalidad: string;
  origen: "suscripcion" | "prepago";
  trabajadores: number | null;
  complementos: string[];
  modulos: string[];
  total_mensual_centimos: number;
  moneda: string;
  periodo_inicio: string | null;
  periodo_fin: string | null;
  cancelar_al_final: boolean;
  /** Baja programada a una fecha (cancel_at) de Stripe; nula si la baja es al final del periodo. */
  cancela_en?: string | null;
  /** Capacidad apagada (D-119): hoy es siempre nula porque ninguna modalidad tiene permanencia. */
  permanencia_hasta: string | null;
}

export interface EstadoCobro {
  tenant_id: string;
  mercado: string;
  plan: string;
  plan_fuente: string | null;
  modalidad: string | null;
  /** Trabajadores activos y centros, contados en la base de datos. */
  trabajadores_activos: number;
  centros: number;
  tope_trabajadores: number | null;
  max_centros: number | null;
  suscripcion: SuscripcionEstado | null;
  tiene_cliente: boolean;
  ultima_sesion: { estado: string; plan: string; modalidad: string; trabajadores: number | null; instalacion: string | null; complementos: string[]; total_mensual_centimos: number; total_unico_centimos: number; creada_en: string } | null;
  asientos_pendientes: boolean;
  modulos_activos: string[];
  /** Solo en el plan Gratis: activa, durmiente, lista_espera o prueba. */
  estado_gratis?: "activa" | "durmiente" | "lista_espera" | "prueba" | null;
  prueba_hasta?: string | null;
  dias_inactividad?: number | null;
  dias_sin_actividad?: number | null;
  cupo_asistente?: { ok: boolean; aplica: boolean; usadas?: number; limite?: number; por_trabajador?: number; mensaje?: string | null } | null;
  cobro_configurado: boolean;
}

export interface PeticionContratar {
  plan: string;
  modalidad: string;
  instalacion?: string;
  complementos: string[];
}

export interface ResultadoSincronizacion {
  sincronizado: boolean;
  motivo?: string;
  trabajadores?: number;
  mensaje?: string;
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

async function pedir<T>(cliente: ClienteOps, ruta: string, metodo: "GET" | "POST", cuerpo?: unknown): Promise<T> {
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

export const obtenerEstado = (c: ClienteOps) => pedir<EstadoCobro>(c, "estado", "GET");
/** Los trabajadores no se envían: los cuenta el servidor en la base de datos. */
export const abrirCheckout = (c: ClienteOps, pedido: PeticionContratar) =>
  pedir<{ url: string; session_id: string }>(c, "checkout", "POST", pedido);
export const cambiarPlan = (c: ClienteOps, pedido: Omit<PeticionContratar, "instalacion">) =>
  pedir<{ ok: boolean; aviso?: string }>(c, "cambiar", "POST", pedido);
export const cancelarSuscripcion = (c: ClienteOps, reanudar = false) =>
  pedir<{ ok: boolean; fin?: string | null; por_permanencia?: boolean; aviso?: string }>(c, "cancelar", "POST", { reanudar });
export const abrirPortal = (c: ClienteOps) => pedir<{ url: string }>(c, "portal", "POST", {});
/** Deja los asientos de la suscripción al día. Falla suavemente: nunca lanza por falta de Stripe o de suscripción. */
export async function sincronizarAsientosSuave(c: ClienteOps): Promise<ResultadoSincronizacion> {
  try {
    return await pedir<ResultadoSincronizacion>(c, "sincronizar", "POST", {});
  } catch {
    return { sincronizado: false, motivo: "no_disponible" };
  }
}
