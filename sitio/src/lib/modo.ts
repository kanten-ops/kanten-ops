// Modo de publicación del sitio, fijado al compilar con variables de entorno.
//   KANTEN_PUBLICO=1     modo público: se indexa, sin rótulos de prototipo privado y con contacto por correo.
//   (sin definir)        modo privado, el predeterminado: el sitio completo, pero con noindex en cada página y
//                        robots.txt que prohíbe indexar. No hay ningún rótulo visible de prototipo.
//   KANTEN_CONTACTO      dirección de correo que recibe las solicitudes de demo. No hay
//                        valor por defecto: sin ella el formulario muestra «Canal de contacto pendiente de configurar».
//   KANTEN_URL_SITIO     dirección pública del sitio (https://dominio) para canónicas, Open Graph y sitemap.
//                        En Vercel se usa VERCEL_PROJECT_PRODUCTION_URL si no está definida.
// El sitio es una exportación estática: estos valores se leen una vez al compilar.

export const PUBLICO = process.env.KANTEN_PUBLICO === "1";

const FORMATO_CORREO = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]{2,}$/;

/** Correo de contacto válido o null. Un valor mal formado cuenta como no definido. */
export function leerContacto(valor: string | undefined): string | null {
  const v = (valor ?? "").trim();
  return FORMATO_CORREO.test(v) ? v : null;
}

/** Dirección pública base, sin barra final, o null si no hay ninguna. */
export function leerUrlSitio(env: Record<string, string | undefined>): string | null {
  const bruto = (env.KANTEN_URL_SITIO ?? "").trim() || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL.trim()}` : "");
  if (!bruto) return null;
  try {
    const u = new URL(bruto);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return `${u.origin}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
}

export const CONTACTO = leerContacto(process.env.KANTEN_CONTACTO);

/** En modo público la dirección base es obligatoria: sin ella no hay canónicas ni sitemap válidos. */
export function urlSitioPublico(): string {
  const u = leerUrlSitio(process.env);
  if (!u) {
    throw new Error("Modo público sin dirección del sitio: define KANTEN_URL_SITIO (por ejemplo https://tu-dominio.es) antes de compilar.");
  }
  return u;
}
