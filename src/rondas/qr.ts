// Códigos de los QR de punto: «KRP1.PC-0001.1.<16 hex>» (etiqueta impresa) y «KRD1.PC-0001.<ventana>.<16 hex>» (pantalla que cambia).
// La firma la comprueba el servidor; aquí solo se reconoce el tipo y se saca el código del punto.
import type { MetodoPunto } from "./tipos.ts";

const PATRON = /^(KRP1|KRD1)\.(PC-[0-9]{4,9})\.([0-9]{1,12})\.([0-9a-f]{16})$/;

export function leerCodigoPunto(texto: string): { metodo: Extract<MetodoPunto, "qr_fijo" | "qr_dinamico">; codigo: string; completo: string } | null {
  const t = texto.trim();
  const m = PATRON.exec(t);
  if (!m) return null;
  return { metodo: m[1] === "KRP1" ? "qr_fijo" : "qr_dinamico", codigo: m[2]!, completo: t };
}
/** Texto que lleva el QR de una etiqueta impresa. */
export const textoEtiqueta = (qrFijo: string): string => qrFijo;
