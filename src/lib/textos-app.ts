import type { Cruce } from "./tipos.ts";

export const TEXTO_CRUCE: Record<Cruce, { texto: string; tono: "" | "aviso" | "info" | "error" | "neutra" }> = {
  pendiente: { texto: "Pendiente", tono: "neutra" },
  en_curso: { texto: "En curso", tono: "info" },
  coincide: { texto: "Fichado", tono: "" },
  tarde: { texto: "Entrada tarde", tono: "aviso" },
  sin_salida: { texto: "Sin salida", tono: "aviso" },
  sin_fichaje: { texto: "Sin fichaje", tono: "error" },
};
