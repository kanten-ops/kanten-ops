// Prepara el mensaje del formulario «Agendar una conversación» como un enlace mailto: o wa.me. No envía nada y
// no guarda nada: solo construye el texto que se abrirá en la aplicación de correo o de WhatsApp de la persona.

export type Canal = "videollamada" | "llamada" | "whatsapp";
export type Franja = { fecha: string; hora: string };
export type DatosAgenda = { nombre: string; empresa: string; interes: string; canal: Canal; franjas: Franja[] };
export type TextosAgenda = {
  asunto: string; // lleva {persona}
  saludo: string;
  lineas: { nombre: string; empresa: string; interes: string; canal: string; franjas: string; zona: string };
  canales: Record<Canal, string>;
  intereses: Record<string, string>;
  conectivo: string; // «a las»
  cierre: string;
  sinEmpresa: string;
};

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const unaLinea = (t: string) => t.replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]+/g, " ").replace(/\s{2,}/g, " ").trim();

/** «martes 5 de enero de 2027 a las 10:30» a partir de «2027-01-05» y «10:30», o null si alguno no es válido. */
export function describirFranja(f: Franja, conectivo = "a las"): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f.fecha.trim());
  const h = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(f.hora.trim());
  if (!m || !h) return null;
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (fecha.getUTCFullYear() !== anio || fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) return null;
  return `${DIAS[fecha.getUTCDay()]} ${dia} de ${MESES[mes - 1]} de ${anio} ${conectivo} ${h[1]}:${h[2]}`;
}

export function construirMensaje(d: DatosAgenda, t: TextosAgenda): { asunto: string; cuerpo: string } {
  const nombre = unaLinea(d.nombre);
  const franjas = d.franjas.map((f) => describirFranja(f, t.conectivo)).filter((x): x is string => x !== null);
  const interes = t.intereses[d.interes] ?? unaLinea(d.interes);
  const partes = [
    t.saludo,
    "",
    `${t.lineas.nombre}: ${nombre}`,
    `${t.lineas.empresa}: ${unaLinea(d.empresa) || t.sinEmpresa}`,
    `${t.lineas.interes}: ${interes}`,
    `${t.lineas.canal}: ${t.canales[d.canal]}`,
    `${t.lineas.franjas}:`,
    ...franjas.map((x, k) => `${k + 1}. ${x}`),
    t.lineas.zona,
    "",
    t.cierre,
  ];
  return { asunto: t.asunto.replace("{persona}", nombre).slice(0, 150), cuerpo: partes.join("\r\n") };
}

/** Errores de la agenda: nombre, interés y al menos una franja válida. */
export function validarAgenda(d: DatosAgenda): Partial<Record<"nombre" | "interes" | "franjas", true>> {
  const e: Partial<Record<"nombre" | "interes" | "franjas", true>> = {};
  if (unaLinea(d.nombre).length < 2) e.nombre = true;
  if (!d.interes.trim()) e.interes = true;
  if (!d.franjas.some((f) => describirFranja(f) !== null)) e.franjas = true;
  return e;
}
