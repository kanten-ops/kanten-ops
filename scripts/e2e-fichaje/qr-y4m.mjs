// Genera un vídeo Y4M (YUV 4:2:0) con un QR a pantalla casi completa, para que Chromium lo use como
// cámara falsa (--use-file-for-fake-video-capture) y el lector del móvil lo escanee.
import { writeFileSync } from "node:fs";
import qrcode from "qrcode-generator";

export function escribirY4m(ruta, texto, { ancho = 640, alto = 480, cuadros = 20 } = {}) {
  const qr = qrcode(0, "M");
  qr.addData(texto);
  qr.make();
  const n = qr.getModuleCount();
  const margen = 4;
  const lado = n + margen * 2;
  const escala = Math.floor(Math.min(ancho, alto) / lado);
  const x0 = Math.floor((ancho - lado * escala) / 2);
  const y0 = Math.floor((alto - lado * escala) / 2);
  const Y = Buffer.alloc(ancho * alto, 235); // blanco
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) {
    for (let j = 0; j < escala; j++) for (let i = 0; i < escala; i++) Y[(y0 + (y + margen) * escala + j) * ancho + x0 + (x + margen) * escala + i] = 16;
  }
  const UV = Buffer.alloc((ancho / 2) * (alto / 2), 128);
  const cab = Buffer.from(`YUV4MPEG2 W${ancho} H${alto} F30:1 Ip A1:1 C420jpeg\n`);
  const cuadro = Buffer.concat([Buffer.from("FRAME\n"), Y, UV, UV]);
  writeFileSync(ruta, Buffer.concat([cab, ...Array.from({ length: cuadros }, () => cuadro)]));
}
