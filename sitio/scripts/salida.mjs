// Modo y carpeta de la exportación que usan las pruebas y el servidor local.
//   privado (predeterminado)   node_modules/.cache/sitio-estatico
//   KANTEN_PUBLICO=1           node_modules/.cache/sitio-estatico-publico
//   KANTEN_DESPLIEGUE definido out (carpeta que publica Vercel), en cualquiera de los dos modos
// La lógica es la misma que la de distDir en next.config.ts.
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const SITIO = fileURLToPath(new URL("..", import.meta.url));
export const PUBLICO = process.env.KANTEN_PUBLICO === "1";
export const OUT = process.env.KANTEN_DESPLIEGUE
  ? join(SITIO, "out")
  : join(SITIO, "node_modules", ".cache", PUBLICO ? "sitio-estatico-publico" : "sitio-estatico");

const FORMATO_CORREO = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]{2,}$/;
/** Correo de contacto de esta compilación (misma regla que src/lib/modo.ts) o null. */
export const CONTACTO = PUBLICO && FORMATO_CORREO.test((process.env.KANTEN_CONTACTO ?? "").trim()) ? process.env.KANTEN_CONTACTO.trim() : null;
