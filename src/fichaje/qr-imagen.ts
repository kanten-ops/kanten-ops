// Dibuja un código QR como SVG con qrcode-generator (MIT, Kazuhiko Arase). Corrección de errores M.
import qrcode from "qrcode-generator";

export function qrComoSvg(texto: string, px = 320): string {
  const qr = qrcode(0, "M");
  qr.addData(texto);
  qr.make();
  const n = qr.getModuleCount();
  const margen = 2;
  const celdas: string[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) celdas.push(`M${x + margen},${y + margen}h1v1h-1z`);
  const lado = n + margen * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${lado} ${lado}" shape-rendering="crispEdges" role="img" aria-label="Código QR de fichaje"><rect width="${lado}" height="${lado}" fill="#fff"/><path d="${celdas.join("")}" fill="#111"/></svg>`;
}
