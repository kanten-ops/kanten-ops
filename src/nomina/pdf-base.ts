// Generación de PDF con pdfmake (MIT, bpampuch/pdfmake): pdfmake y sus fuentes se cargan solo al pedir un PDF.
export async function generarPdf(definicion: Record<string, unknown>): Promise<Uint8Array> {
  const pdfMake = (await import("pdfmake/build/pdfmake")).default;
  const vfs = (await import("pdfmake/build/vfs_fonts")).default;
  pdfMake.addVirtualFileSystem(vfs);
  return pdfMake.createPdf(definicion).getBuffer();
}

export function bytesABase64(bytes: Uint8Array): string {
  let s = "";
  const trozo = 0x8000;
  for (let i = 0; i < bytes.length; i += trozo) s += String.fromCharCode(...bytes.subarray(i, i + trozo));
  return btoa(s);
}

export function base64ABytes(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
