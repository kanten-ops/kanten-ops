// Textos de las pantallas de facturación. Van aquí y no en messages/es.json para no tocar un archivo
// que comparten las demás pantallas; cuando se unifique la internacionalización pasan a su espacio.
import { complemento, modalidad, plan } from "../../../supabase/functions/_shared/cobro/catalogo.ts";

export const T = {
  titulo: "Facturación",
  intro: "Pagas por trabajador activo y mes, en el plan que elijas. Los precios son de ejemplo y no incluyen IVA.",
  tuPlan: "Tu plan",
  trabajadoresActivos: "Trabajadores activos",
  trabajadoresAyuda: "Los cuenta OpskrOn en tu base de datos: quien está de alta y no de baja.",
  centros: "Centros",
  de: "de",
  modalidad: "Modalidad",
  proximaFactura: "Próxima factura estimada",
  proximaFacturaAyuda: "Sin IVA. Cambia si das de alta o de baja a trabajadores antes de la renovación.",
  pagadoHasta: "Pagado hasta",
  /* Capacidad apagada (D-119): solo se muestra si una suscripción trae una fecha de permanencia, que hoy es siempre nula. */
  permanencia: "Permanencia hasta",
  gratisDurmiente: "Tu empresa está en estado durmiente por inactividad. Sus datos y el registro de jornada se conservan y el acceso sigue disponible: se reactiva sola con tu actividad.",
  gratisListaEspera: "Tu empresa está en la lista de espera del plan Gratis: ahora no hay plazas libres y no se pueden dar de alta trabajadores ni centros. Pasa a un plan de pago o espera a que se libere una plaza.",
  gratisPrueba: "Tu empresa está en una prueba del plan Gratis hasta el",
  gratisInactividad: "Sin fichajes ni inicios de sesión de administrador, la empresa pasa a durmiente tras {dias} días. Llevas {sin}.",
  cupoAsistente: "Preguntas al asistente este mes",
  cupoAgotado: "Has agotado las preguntas al asistente del plan Gratis este mes. Pasa a un plan de pago para preguntar sin este límite.",
  permanenciaPlan: "Contrato mínimo de {meses} meses con este plan: hasta entonces solo se puede subir de plan o añadir complementos.",
  renovacion: "Próxima renovación",
  finalizaEl: "Finaliza el",
  cancelaAlFinal: "Se cancelará al final del periodo y la empresa pasará al plan Gratis.",
  cancelaProgramada: "Cancelación programada el {fecha}: la empresa pasará al plan Gratis. Puedes reanudar la suscripción antes de esa fecha.",
  sinPermanencia: "Sin permanencia: puedes cancelar cuando quieras y la baja se aplica al final del periodo ya pagado.",
  limiteGratis: "Has llegado al límite del plan Gratis. Para dar de alta a más trabajadores o añadir otro centro, pasa a un plan de pago.",
  excesoGratis: "Tienes más trabajadores o centros de los que admite el plan Gratis. No se pierde nada, pero no podrás dar de alta más hasta pasar a un plan de pago.",
  elegirPlan: "Elige tu plan",
  cambiarPlan: "Cambiar de plan",
  planActual: "Tu plan actual",
  porTrabajador: "por trabajador y mes",
  gratisPrecio: "0 €",
  minimo: "Facturación mínima",
  modalidades: "Modalidad de contratación",
  instalacion: "Instalación (cobro único, opcional)",
  incluidaCon: "incluida con el pago",
  instalacionIncluida: "Instalación {paquete}: {etiqueta}. Valor de lista {valor} que no se cobra.",
  instalacionSoloPrepago: "La modalidad mensual no incluye instalación.",
  presupuesto: "A presupuesto",
  complementos: "Complementos (por empresa y mes)",
  provisional: "Importe provisional",
  resumen: "Resumen del pedido",
  total: "Total",
  totalSinIva: "sin IVA",
  totalPrimera: "Primera factura",
  unico: "Cobro único de instalación",
  ajuste: "Incluye un ajuste hasta la facturación mínima.",
  equivalente: "Equivale a",
  porMes: "por mes",
  contratar: "Contratar",
  cambiar: "Cambiar de plan",
  contratando: "Abriendo el pago seguro…",
  cambiando: "Cambiando…",
  pagoEnStripe: "El pago se hace en la página segura de Stripe. Estás en modo de prueba: no se cobra dinero real.",
  cambioEnStripe: "El cambio se prorratea en la siguiente factura y se aplica en cuanto Stripe lo confirme.",
  cancelado: "Has cancelado el pago. No se ha cobrado nada y puedes volver a elegir.",
  sinSesion: "Entra con tu cuenta de administrador para gestionar la facturación.",
  soloAdmin: "Solo el administrador de la empresa gestiona la facturación.",
  soloAdminMfa: "La facturación exige haber entrado con segundo factor.",
  cargando: "Cargando…",
  sinConfigurar: "Cobro sin configurar. Pide a la plataforma que termine de conectarlo.",
  sinTarifas: "Tu región todavía no tiene tarifas publicadas. Escríbenos y lo preparamos contigo.",
  suscripcion: "Suscripción",
  estado: "Estado",
  modulosContratados: "Módulos encendidos",
  ninguno: "Ninguno",
  portal: "Facturas y método de pago",
  abriendoPortal: "Abriendo el portal…",
  portalAyuda: "Facturas, método de pago y datos de facturación se gestionan en el portal seguro de Stripe.",
  cancelarSusc: "Cancelar al final del periodo",
  reanudar: "Mantener la suscripción",
  cancelando: "Cancelando…",
  confirmaCancelar: "La suscripción termina al final del periodo ya pagado y la empresa pasa al plan Gratis. No se borra nada de lo guardado. ¿Cancelar?",
  prepagoAviso: "Contrato prepagado: cubre el número de trabajadores contratado. Para ampliarlo, escríbenos.",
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

export const nombrePlan = (id: string | null | undefined) => (id ? plan(id)?.nombre ?? id : "—");
export const nombreModalidad = (id: string | null | undefined) => (id ? modalidad(id)?.nombre ?? id : "—");
export const nombreComplemento = (id: string) => complemento(id)?.nombre ?? id;

/** «OpskrOn: base por centro de trabajo» pasa a «Base por centro de trabajo». */
export function nombreLinea(concepto: string): string {
  const n = concepto.replace(/^OpskrOn:\s*/, "");
  return n.charAt(0).toUpperCase() + n.slice(1);
}

/** Nombre legible de un módulo de la base de datos. */
const NOMBRES_MODULO: Record<string, string> = {
  asistente_ia: "Asistente", base_conocimiento: "Base de conocimiento", metodos_fichaje: "Métodos de fichaje", ofertas_turno: "Ofertas de turno",
  cierre_nomina: "Cierre de nómina", firma_hojas: "Firma de hojas de horas", documentos_empleado: "Documentos del empleado",
  placas_nfc: "Placas NFC", dispositivo_registrado_obligatorio: "Dispositivo registrado obligatorio", pases_temporales: "Pases temporales",
  api_webhooks: "API y webhooks", conector_gestoria: "Conector de gestoría", firma_avanzada: "Firma avanzada",
};
export function nombreModulo(m: string): string {
  if (NOMBRES_MODULO[m]) return NOMBRES_MODULO[m];
  const n = m.replace(/_/g, " ");
  return n.charAt(0).toUpperCase() + n.slice(1);
}

export function fechaLegible(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "long" }).format(new Date(iso));
}
