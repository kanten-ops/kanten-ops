// Etiquetas QR de los elementos. El QR lleva una dirección relativa a la app (/app/activos/ver?c=AC-000001):
// el móvil del trabajador la resuelve dentro de su sesión, de modo que escanear una etiqueta de otra empresa
// no enseña nada. El código también se imprime en la etiqueta para teclearlo si el QR se estropea.
import { generateFrame } from "./qr/qrEnc.ts";

export const PATRON_CODIGO = /AC-[0-9]{4,9}/;

/** Texto que codifica la etiqueta. */
export function textoQr(codigo: string, origen = ""): string {
  return `${origen}/app/activos/ver?c=${encodeURIComponent(codigo)}`;
}

/** Saca el código de un elemento de lo que lea un escáner (dirección completa, relativa o solo el código). */
export function codigoDeQr(leido: string): string | null {
  const m = PATRON_CODIGO.exec(decodeURIComponent(leido.trim()).toUpperCase());
  return m ? m[0] : null;
}

/** Matriz de módulos del QR (true = oscuro). Corrección de errores M: aguanta etiquetas algo dañadas. */
export function matrizQr(texto: string): boolean[][] {
  const f = generateFrame(texto, { eccLevel: "M" }) as ArrayLike<ArrayLike<number>>;
  return Array.from(f, (fila) => Array.from(fila, (v) => v !== 0));
}

/** SVG del QR con margen de cuatro módulos, para pantalla e impresión. */
export function svgQr(texto: string, lado = 160, color = "#000"): string {
  const m = matrizQr(texto);
  const n = m.length + 8;
  let d = "";
  m.forEach((fila, y) => fila.forEach((v, x) => { if (v) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${lado}" height="${lado}" shape-rendering="crispEdges" role="img" aria-label="Código QR"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="${color}"/></svg>`;
}
