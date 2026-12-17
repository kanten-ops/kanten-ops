// Código QR en SVG con qrcode-generator (MIT, Kazuhiko Arase). Sin red y sin canvas: se imprime y se
// ve igual en cualquier pantalla. Corrección de errores M: aguanta un doblez o una mancha pequeña.
import qrcode from "qrcode-generator";

export function qrSvg(texto: string, opciones: { titulo?: string; margen?: number } = {}): string {
  const qr = qrcode(0, "M");
  qr.addData(texto, "Byte");
  qr.make();
  const n = qr.getModuleCount();
  const m = opciones.margen ?? 2;
  const lado = n + 2 * m;
  let d = "";
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (!qr.isDark(y, x)) { x++; continue; }
      const ini = x;
      while (x < n && qr.isDark(y, x)) x++;
      d += `M${ini + m} ${y + m}h${x - ini}v1h-${x - ini}z`;
    }
  }
  const titulo = (opciones.titulo ?? "Código QR").replace(/[<>&"]/g, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lado} ${lado}" role="img" aria-label="${titulo}" shape-rendering="crispEdges"><title>${titulo}</title><rect width="${lado}" height="${lado}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
