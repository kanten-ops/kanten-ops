// Prepara el mensaje del formulario de pilotos como un enlace mailto: (modo público). No envía nada:
// solo construye el texto que se abrirá en el programa de correo del visitante.

export type TextosCorreo = {
  asunto: string; // lleva {empresa}
  lineas: Record<"nombre" | "correo" | "empresa" | "sector" | "centros" | "mensaje" | "origen", string>;
  cierre: string;
};

export type DatosCorreo = { nombre: string; correo: string; empresa: string; sector: string; centros: string; mensaje: string; origen: string };

// Quita caracteres de control y colapsa saltos de línea en los campos de una sola línea.
const unaLinea = (t: string) => t.replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]+/g, " ").replace(/\s{2,}/g, " ").trim();
// Conserva los saltos de línea del mensaje, normalizados a CRLF, y quita el resto de controles.
const variasLineas = (t: string) =>
  t
    .split(/\r\n|\r|\n/)
    .map((l) => l.replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g, " "))
    .join("\r\n")
    .trim();

export function construirCorreo(contacto: string, d: DatosCorreo, t: TextosCorreo): { href: string; asunto: string; cuerpo: string } {
  const empresa = unaLinea(d.empresa) || unaLinea(d.nombre);
  const asunto = t.asunto.replace("{empresa}", empresa).slice(0, 150);
  const partes = [
    `${t.lineas.nombre}: ${unaLinea(d.nombre)}`,
    `${t.lineas.correo}: ${unaLinea(d.correo)}`,
    `${t.lineas.empresa}: ${empresa}`,
    `${t.lineas.sector}: ${unaLinea(d.sector)}`,
    `${t.lineas.centros}: ${unaLinea(d.centros)}`,
  ];
  const mensaje = variasLineas(d.mensaje);
  if (mensaje) partes.push(`${t.lineas.mensaje}:\r\n${mensaje}`);
  const origen = unaLinea(d.origen);
  if (origen) partes.push(`${t.lineas.origen}: ${origen}`);
  const cuerpo = `${partes.join("\r\n")}\r\n\r\n${t.cierre}`;
  const href = `mailto:${contacto}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
  return { href, asunto, cuerpo };
}
