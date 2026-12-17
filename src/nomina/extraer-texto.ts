// Saca el texto de un contrato subido para convertirlo en plantilla editable. Formatos: texto plano,
// Word (.docx), OpenDocument (.odt) y PDF con capa de texto. Un PDF escaneado (sin capa de texto) no se
// puede leer sin reconocimiento óptico de caracteres, que no se incluye: se avisa. Las librerías (jszip, MIT;
// pdfjs-dist, Apache-2.0) se cargan solo al subir un archivo.
export type FormatoOrigen = "txt" | "docx" | "odt" | "pdf";

export interface TextoExtraido { texto: string; formato: FormatoOrigen; avisos: string[] }

const ENTIDADES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": "\"", "&apos;": "'" };

export function decodificarXml(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&(amp|lt|gt|quot|apos);/g, (m) => ENTIDADES[m] ?? m);
}

/** Texto de word/document.xml: un párrafo por línea, tabulaciones y saltos conservados. */
export function textoDeDocx(xml: string): string {
  return decodificarXml(
    xml
      .replace(/<w:tab\b[^>]*\/>/g, "\t")
      .replace(/<w:(?:br|cr)\b[^>]*\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, ""),
  );
}

/** Texto de content.xml de OpenDocument. */
export function textoDeOdt(xml: string): string {
  return decodificarXml(
    xml
      .replace(/<text:tab\b[^>]*\/>/g, "\t")
      .replace(/<text:line-break\b[^>]*\/>/g, "\n")
      .replace(/<text:s\b[^>]*text:c="(\d+)"[^>]*\/>/g, (_, n: string) => " ".repeat(Number(n)))
      .replace(/<text:s\b[^>]*\/>/g, " ")
      .replace(/<\/text:(?:p|h)>/g, "\n")
      .replace(/<[^>]+>/g, ""),
  );
}

export function limpiarTexto(t: string): string {
  return t.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function formatoDe(nombre: string): FormatoOrigen | null {
  const ext = nombre.toLowerCase().split(".").pop() ?? "";
  if (["txt", "md", "text"].includes(ext)) return "txt";
  if (ext === "docx") return "docx";
  if (ext === "odt") return "odt";
  if (ext === "pdf") return "pdf";
  return null;
}

async function textoDePdf(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  }
  const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true, disableFontFace: true, isEvalSupported: false }).promise;
  const paginas: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const p = await doc.getPage(n);
    const c = await p.getTextContent();
    let t = "";
    for (const it of c.items) {
      if ("str" in it) t += it.str + (it.hasEOL ? "\n" : "");
    }
    paginas.push(t);
  }
  await doc.destroy();
  return paginas.join("\n\n");
}

export async function extraerTexto(nombre: string, bytes: Uint8Array): Promise<TextoExtraido> {
  const formato = formatoDe(nombre);
  if (!formato) throw new Error("Formato no admitido: sube un .docx, .odt, .pdf con texto o .txt");
  if (bytes.byteLength > 15 * 1024 * 1024) throw new Error("El archivo pasa de 15 MB");
  const avisos: string[] = [];
  let texto: string;
  if (formato === "txt") {
    texto = new TextDecoder("utf-8").decode(bytes);
  } else if (formato === "pdf") {
    texto = await textoDePdf(bytes);
    if (texto.trim().length < 20) avisos.push("El PDF no tiene capa de texto (parece un escaneo). Pega el texto a mano: no se hace reconocimiento óptico.");
    avisos.push("Del PDF solo se extrae el texto: la maquetación, las tablas y las imágenes no se conservan.");
  } else {
    const { default: JSZip } = await import("jszip");
    const zip = await JSZip.loadAsync(bytes);
    const parte = formato === "docx" ? "word/document.xml" : "content.xml";
    const fichero = zip.file(parte);
    if (!fichero) throw new Error("El archivo no es un documento válido (falta su contenido)");
    const xml = await fichero.async("string");
    texto = formato === "docx" ? textoDeDocx(xml) : textoDeOdt(xml);
    avisos.push("De Word y OpenDocument solo se extrae el texto: los estilos, las tablas y las imágenes no se conservan.");
  }
  return { texto: limpiarTexto(texto), formato, avisos };
}

/** Marcadores {{nombre}} que contiene un texto, sin repetidos y ordenados (como lo hace la base de datos). */
export function marcadoresDe(texto: string): string[] {
  return [...new Set([...texto.matchAll(/\{\{([a-z0-9_]{1,40})\}\}/g)].map((m) => m[1] as string))].sort();
}

export const MARCADORES_PROPIOS: { clave: string; texto: string }[] = [
  { clave: "nombre", texto: "Nombre y apellidos" },
  { clave: "codigo_empleado", texto: "Código de empleado" },
  { clave: "centro_coste", texto: "Centro de coste" },
  { clave: "sede", texto: "Sede" },
  { clave: "empresa", texto: "Nombre de la empresa" },
  { clave: "fecha", texto: "Fecha de hoy" },
];
