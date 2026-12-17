// Fotos del teléfono: se reducen en el propio dispositivo (lado mayor 1280 px, JPEG) antes de guardarlas
// en la bandeja y enviarlas, para que una foto no pese más de unos 150 a 400 kB (límite del servidor: 700 kB).
export interface FotoLista { b64: string; mime: "image/jpeg"; bytes: number; ancho: number; alto: number }

export async function comprimirFoto(origen: Blob, ladoMax = 1280): Promise<FotoLista> {
  const bmp = await createImageBitmap(origen);
  const k = Math.min(1, ladoMax / Math.max(bmp.width, bmp.height));
  const ancho = Math.max(1, Math.round(bmp.width * k));
  const alto = Math.max(1, Math.round(bmp.height * k));
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar la foto.");
  ctx.drawImage(bmp, 0, 0, ancho, alto);
  bmp.close?.();
  let calidad = 0.78;
  for (;;) {
    const blob: Blob | null = await new Promise((r) => lienzo.toBlob(r, "image/jpeg", calidad));
    if (!blob) throw new Error("No se pudo comprimir la foto.");
    if (blob.size <= 450_000 || calidad <= 0.4) return { b64: await aBase64Blob(blob), mime: "image/jpeg", bytes: blob.size, ancho, alto };
    calidad -= 0.12;
  }
}

export function aBase64Blob(b: Blob): Promise<string> {
  return new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => mal(new Error("No se pudo leer el archivo."));
    r.readAsDataURL(b);
  });
}
export const urlDeFoto = (b64: string, mime = "image/jpeg") => `data:${mime};base64,${b64}`;
