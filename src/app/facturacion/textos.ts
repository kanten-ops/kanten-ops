// Textos de las pantallas de facturación. Van aquí y no en messages/es.json para no tocar un archivo
// que comparten las demás pantallas; cuando se unifique la internacionalización pasan a su espacio.
import { MODULOS } from "../../../supabase/functions/_shared/cobro/catalogo.ts";

export const T = {
  titulo: "Facturación",
  intro: "Pagas por centro de trabajo y mes: una base más los módulos que actives. Los precios son de ejemplo y no incluyen IVA.",
  centros: "Centros de trabajo",
  centrosAyuda: "Un centro es cada sede donde se ficha. Entre 1 y 500.",
  modulos: "Módulos",
  total: "Total al mes",
  totalSinIva: "sin IVA",
  ajuste: "Incluye un ajuste hasta la facturación mínima mensual.",
  contratar: "Contratar",
  contratando: "Abriendo el pago seguro…",
  pagoEnStripe: "El pago se hace en la página segura de Stripe. Estás en modo de prueba: no se cobra dinero real.",
  provisional: "Importe provisional de prueba",
  cancelado: "Has cancelado el pago. No se ha cobrado nada y puedes volver a elegir.",
  sinSesion: "Entra con tu cuenta de administrador para gestionar la facturación.",
  soloAdmin: "Solo el administrador de la empresa gestiona la facturación.",
  soloAdminMfa: "La facturación exige haber entrado con segundo factor.",
  cargando: "Cargando…",
  sinConfigurar: "Cobro sin configurar. Pide a la plataforma que termine de conectarlo.",
  suscripcion: "Suscripción actual",
  estado: "Estado",
  centrosContratados: "Centros contratados",
  modulosContratados: "Módulos contratados",
  ninguno: "Solo la base, sin módulos",
  renovacion: "Próxima renovación",
  finalizaEl: "Finaliza el",
  cancelaAlFinal: "Se cancelará al final del periodo.",
  portal: "Gestionar facturación y método de pago",
  abriendoPortal: "Abriendo el portal…",
  portalAyuda: "Facturas, método de pago y cancelación se gestionan en el portal seguro de Stripe. Para cambiar centros o módulos, escribe a Kanten.",
  resultadoTitulo: "Resultado del pago",
  confirmando: "Estamos confirmando tu pago. Suele tardar unos segundos.",
  confirmandoLargo: "Todavía no hemos recibido la confirmación. Puede tardar un poco más: vuelve a esta página en unos minutos.",
  activada: "Suscripción activada. Tus módulos ya están disponibles.",
  volver: "Volver a facturación",
  irConsola: "Ir a la consola",
  errorGenerico: "No se pudo completar la operación.",
  sinConexion: "Sin conexión con el servidor.",
} as const;

const ESTADOS: Record<string, { texto: string; tipo: "ok" | "aviso" | "error" | "info" }> = {
  active: { texto: "Activa", tipo: "ok" },
  trialing: { texto: "En prueba", tipo: "ok" },
  past_due: { texto: "Pago pendiente", tipo: "aviso" },
  incomplete: { texto: "Pago sin completar", tipo: "aviso" },
  incomplete_expired: { texto: "Pago caducado", tipo: "error" },
  unpaid: { texto: "Impagada", tipo: "error" },
  canceled: { texto: "Cancelada", tipo: "error" },
  paused: { texto: "En pausa", tipo: "aviso" },
};

export function estadoLegible(e: string | null | undefined) {
  return (e && ESTADOS[e]) || { texto: e ?? "Sin suscripción", tipo: "info" as const };
}

/** «Módulo: cuadrantes de turnos» pasa a «Cuadrantes de turnos». */
export function nombreModulo(m: string): string {
  const n = MODULOS[m]?.nombre.replace(/^Módulo:\s*/, "") ?? m;
  return n.charAt(0).toUpperCase() + n.slice(1);
}

/** «Kanten Ops: base por centro de trabajo» pasa a «Base por centro de trabajo». */
export function nombreLinea(concepto: string): string {
  const n = concepto.replace(/^Kanten Ops:\s*/, "").replace(/^Módulo:\s*/, "");
  return n.charAt(0).toUpperCase() + n.slice(1);
}

export function fechaLegible(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "long" }).format(new Date(iso));
}
