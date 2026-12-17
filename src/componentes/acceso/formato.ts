const f = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
export const fechaHora = (s: string | null): string => (s ? f.format(new Date(s)) : "—");

export const TEXTO_SENAL: Record<string, string> = {
  alta: "Alta de dispositivo", solicitud: "Dispositivo nuevo pide acceso", aprobacion: "Dispositivo aprobado", rechazo: "Solicitud rechazada",
  sustitucion: "Dispositivo retirado por el límite", revocacion: "Dispositivo revocado", intento_revocado: "Un dispositivo revocado intentó entrar",
  fichaje_sin_vincular: "Fichaje desde un dispositivo sin vincular",
};
export const TEXTO_VIA: Record<string, string> = {
  primer_acceso: "primer acceso", dispositivo_anterior: "desde el dispositivo anterior", codigo_gestor: "con un código de quien administra",
  gestor: "aprobado por quien administra", recuperacion: "con un código de recuperación",
};
