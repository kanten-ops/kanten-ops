// Fuente de las claves de cada etiqueta: la clave maestra del cliente leída del entorno, nunca de la línea de órdenes, y la derivación
// ops-sdm-v1 de supabase/functions/_shared/sdm.ts (kMeta y kPlaca, idénticas a dispositivos.k_meta y dispositivos.k_placa en la base).
//
// La clave maestra solo vive en la memoria de este proceso. El objeto no la deja imprimir: console.log, JSON.stringify y los mensajes de error
// no la incluyen. El diseño de producción prefiere que la maestra no salga del servidor (provision.ts, ServidorProvision); esta fuente es la
// variante que pidió el propietario para el ordenador de provisión de uso exclusivo, y la interfaz permite sustituirla por una que pida las
// claves al servicio de confianza sin tocar el resto.
import { deHex, kMeta, kPlaca, verificarMensaje } from "../../../supabase/functions/_shared/sdm.ts";
import { ErrorUso } from "./errores.mjs";

export const VARIABLE_MAESTRA = "OPS_SDM_MAESTRA";

/** Versión de clave que se graba en la etiqueta para una época: de 1 a 255, nunca 0, que es la de fábrica. */
export function versionDeEpoca(epoca) {
  if (!Number.isInteger(epoca) || epoca < 1 || epoca > 255) throw new ErrorUso("epoca_no_valida", "La época de las claves es un número entero de 1 a 255.");
  return epoca;
}

/** Claves que no se aceptan con etiquetas reales: todo ceros, un solo byte repetido y la clave de ejemplo de la nota AN10922. */
export function esClaveDeEnsayo(maestra) {
  const ejemplo = "00112233445566778899aabbccddeeff";
  const hexa = Buffer.from(maestra).toString("hex");
  return maestra.every((b) => b === maestra[0]) || hexa === ejemplo;
}

export class FuenteMaestra {
  #maestra;

  /** @param {Uint8Array} maestra 16 bytes */
  constructor(maestra) {
    if (!(maestra instanceof Uint8Array) || maestra.length !== 16) throw new ErrorUso("maestra_no_valida", "La clave maestra es de 16 bytes.");
    this.#maestra = Uint8Array.from(maestra);
  }

  /**
   * Lee la clave maestra de la variable de entorno. Falla con un mensaje claro si falta, si no son 32 cifras hexadecimales o si es una clave
   * de ensayo y no se pidió expresamente (modo simulado).
   * @param {Record<string, string | undefined>} entorno
   */
  static desdeEntorno(entorno, { permitirDeEnsayo = false } = {}) {
    const texto = (entorno[VARIABLE_MAESTRA] ?? "").trim();
    if (texto === "") {
      throw new ErrorUso(
        "maestra_ausente",
        `Falta la clave maestra del cliente. Defínela en el entorno con la variable ${VARIABLE_MAESTRA} (32 cifras hexadecimales) antes de ejecutar la herramienta. No se admite por línea de órdenes para que no quede en el historial.`,
      );
    }
    if (!/^[0-9a-fA-F]{32}$/.test(texto)) throw new ErrorUso("maestra_no_valida", `La variable ${VARIABLE_MAESTRA} debe tener exactamente 32 cifras hexadecimales (16 bytes).`);
    const bytes = deHex(texto);
    if (!permitirDeEnsayo && esClaveDeEnsayo(bytes)) {
      throw new ErrorUso("maestra_de_ensayo", `La clave de ${VARIABLE_MAESTRA} es una clave de ensayo (ceros, un byte repetido o un ejemplo publicado). No se usa con etiquetas reales: genera una clave maestra aleatoria del cliente.`);
    }
    return new FuenteMaestra(bytes);
  }

  /** Las cinco claves de una etiqueta para una época, de la ranura 0 a la 4 (la 1 es la clave de metadatos común del cliente). */
  async claves(uid, epoca) {
    versionDeEpoca(epoca);
    return Promise.all([0, 1, 2, 3, 4].map((n) => kPlaca(this.#maestra, uid, epoca, n)));
  }

  /** Verifica un mensaje «picc:mac» como lo hace el servidor (verificador de TypeScript, gemelo del de PL/pgSQL). */
  async verificar(sdm, epoca) {
    const m = this.#maestra;
    return verificarMensaje(sdm, await kMeta(m), (uid) => kPlaca(m, uid, epoca, 2));
  }

  toJSON() {
    return { fuente: "maestra_en_memoria" };
  }

  toString() {
    return "FuenteMaestra";
  }

  [Symbol.for("nodejs.util.inspect.custom")]() {
    return "FuenteMaestra { … }";
  }
}

/** Claves de fábrica: las cinco a cero. */
export const CLAVES_DE_FABRICA = Object.freeze(Array.from({ length: 5 }, () => new Uint8Array(16)));
