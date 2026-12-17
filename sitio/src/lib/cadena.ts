import { createHash } from "node:crypto";

// Encadenado de demostración para la página de inicio. Se ejecuta al compilar, nunca en el navegador.
// Cada huella es el SHA-256 de «huella anterior | tipo | hora | lugar», recortado a 8 caracteres para
// que quepa en pantalla. El producto usa su propio formato canónico en el servidor; esto solo ilustra
// la idea con datos ficticios.
export type Evento = { tipo: string; hora: string; lugar: string };
export type Eslabon = Evento & { anterior: string; propia: string };

const GENESIS = "00000000";
const huella = (anterior: string, e: Evento) => createHash("sha256").update(`${anterior}|${e.tipo}|${e.hora}|${e.lugar}`).digest("hex").slice(0, 8);

export function encadenar(eventos: Evento[]): Eslabon[] {
  let anterior = GENESIS;
  return eventos.map((e) => {
    const propia = huella(anterior, e);
    const eslabon = { ...e, anterior, propia };
    anterior = propia;
    return eslabon;
  });
}

// El registro con un evento manipulado: quien lo cambia recalcula la huella de ese evento, pero los
// eventos posteriores conservan la huella anterior que guardaron en su momento y dejan de encajar.
export function alterar(original: Eslabon[], indice: number, cambio: Partial<Evento>): Eslabon[] {
  return original.map((e, n) => {
    if (n !== indice) return e;
    const tocado = { ...e, ...cambio };
    return { ...tocado, propia: huella(e.anterior, tocado) };
  });
}
