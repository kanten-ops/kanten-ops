// Captura de la foto de evidencia con la cámara, en el instante del fichaje. La foto se reduce a
// 640 px y JPEG de calidad 0,7 (unos 40 a 90 KB): es evidencia del trabajo, no un retrato, y no se
// compara con ninguna otra imagen (D-FICH-04).
import { sha256Hex } from "./evidencia.ts";

export interface FotoCapturada { base64: string; sha256: string; bytes: number; vistaPrevia: string }

/** Pide la cámara y devuelve el flujo; quien llama lo conecta al vídeo con conectarCamara. */
export async function abrirCamara(frontal = true): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Este navegador no permite usar la cámara.");
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: frontal ? "user" : "environment", width: { ideal: 960 } }, audio: false });
}

export async function conectarCamara(video: HTMLVideoElement, flujo: MediaStream): Promise<void> {
  video.srcObject = flujo;
  video.muted = true;
  video.playsInline = true;
  await video.play().catch(() => {});
  if (!video.videoWidth) await new Promise<void>((r) => { video.onloadedmetadata = () => r(); setTimeout(r, 3000); });
}

export function cerrarCamara(flujo: MediaStream | null): void {
  flujo?.getTracks().forEach((t) => t.stop());
}

export async function capturar(video: HTMLVideoElement): Promise<FotoCapturada> {
  const ancho = Math.min(640, video.videoWidth || 640);
  const alto = Math.round((ancho * (video.videoHeight || 480)) / (video.videoWidth || 640));
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  lienzo.getContext("2d")!.drawImage(video, 0, 0, ancho, alto);
  const blob: Blob = await new Promise((res, rej) => lienzo.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo crear la foto"))), "image/jpeg", 0.7));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return { base64: btoa(s), sha256: await sha256Hex(bytes), bytes: bytes.length, vistaPrevia: lienzo.toDataURL("image/jpeg", 0.5) };
}
