// Datos de contacto del sitio, leídos de src/datos/contacto.json (el único sitio donde se editan) y los enlaces
// que se construyen con ellos. Todos son enlaces que el navegador solo abre cuando la persona los pulsa: no
// hay ninguna petición a WhatsApp ni al correo al cargar la página, y no se guarda nada.
import datos from "../datos/contacto.json" with { type: "json" };

export type DatosContacto = typeof datos;
export const contacto: DatosContacto = datos;

const FORMATO_CORREO = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]{2,}$/;
/** Correo válido o null: un valor mal formado cuenta como no definido (misma regla que src/lib/modo.ts). */
export const correo = (v: string): string | null => (FORMATO_CORREO.test(v.trim()) ? v.trim() : null);

/** Horario publicado, o null si el JSON no trae ninguno: en ese caso no se muestra ninguna hora. */
export const horario: string | null = datos.horario.trim() ? datos.horario.trim() : null;

/** Enlace de WhatsApp con un texto de saludo ya escrito. El número va sin signo más, como pide wa.me. */
export function enlaceWhatsapp(texto: string, d: Pick<DatosContacto, "whatsapp"> = datos): string {
  const numero = d.whatsapp.internacional.replace(/\D/g, "");
  return `https://wa.me/${numero}${texto.trim() ? `?text=${encodeURIComponent(texto.trim())}` : ""}`;
}

/** Enlace mailto: con asunto y cuerpo opcionales. */
export function enlaceCorreo(direccion: string, asunto = "", cuerpo = ""): string {
  const partes: string[] = [];
  if (asunto) partes.push(`subject=${encodeURIComponent(asunto)}`);
  if (cuerpo) partes.push(`body=${encodeURIComponent(cuerpo)}`);
  return `mailto:${direccion}${partes.length ? `?${partes.join("&")}` : ""}`;
}

/** Enlace de llamada. */
export const enlaceLlamada = (d: Pick<DatosContacto, "telefono"> = datos): string => `tel:${d.telefono.tel}`;

/** Destino del formulario de demo y de la agenda: el correo de ventas del JSON, o OPS_CONTACTO si se define al compilar (pruebas). */
export function correoVentas(sobreescrito: string | null): string | null {
  return sobreescrito ?? correo(datos.correos.ventas);
}

/** Enlace de agenda según el destino: el correo de ventas con asunto y cuerpo, o WhatsApp con el mensaje entero. */
export function enlaceAgenda(destino: "correo" | "whatsapp", mensaje: { asunto: string; cuerpo: string }, ventas: string, d: Pick<DatosContacto, "whatsapp"> = datos): { href: string; texto: string } {
  if (destino === "whatsapp") {
    const texto = `${mensaje.asunto}\n${mensaje.cuerpo.replace(/\r\n/g, "\n")}`;
    return { href: enlaceWhatsapp(texto, d), texto };
  }
  return { href: enlaceCorreo(ventas, mensaje.asunto, mensaje.cuerpo), texto: mensaje.cuerpo };
}
