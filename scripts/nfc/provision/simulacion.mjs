// Sistemas de lectores simulados con escenarios preparados, para practicar la herramienta sin hardware (--simulado) y para las pruebas.
import { FuenteMaestra } from "./fuente-claves.mjs";
import { aleatorio } from "./ev2.mjs";
import { provisionar } from "./provision.mjs";
import { BASE_DE_ENSAYO } from "./ndef.mjs";
import { LectorSimulado, Ntag424Simulada, SistemaLectoresSimulado } from "./tarjeta-simulada.mjs";

export const ESCENARIOS = Object.freeze({
  "sin-lector": "no hay ningún lector conectado",
  "sin-etiqueta": "hay lector pero nadie apoya una etiqueta",
  "no-ntag": "la etiqueta apoyada no es una NTAG 424 DNA",
  "otras-claves": "la etiqueta ya está provisionada con las claves de otro cliente",
  "ya-provisionada": "la etiqueta ya está provisionada con las claves de este cliente",
  retirada: "la etiqueta se aparta a mitad de la operación y se vuelve a apoyar",
});

/** Clave maestra de ensayo para --simulado cuando no hay ninguna en el entorno. Es la de ejemplo de AN10922: pública y sin valor. */
export const MAESTRA_DE_ENSAYO = "00112233445566778899aabbccddeeff";

/**
 * @param {{ cuantas?: number, escenario?: string | null, fuente: FuenteMaestra, epoca?: number, base?: string, nombre?: string }} o
 * `fuente` es la que usa la herramienta: sirve para dejar una etiqueta ya provisionada con las mismas claves.
 */
export async function crearSistemaSimulado({ cuantas = 1, escenario = null, fuente, epoca = 1, base = BASE_DE_ENSAYO, nombre = "Lector simulado (ensayo)" }) {
  if (escenario && !(escenario in ESCENARIOS)) throw new Error(`Escenario simulado desconocido: ${escenario}`);
  if (escenario === "sin-lector") return new SistemaLectoresSimulado([]);
  const etiquetas = Array.from({ length: cuantas }, () => new Ntag424Simulada());
  if (escenario === "no-ntag") etiquetas.splice(0, etiquetas.length, new Ntag424Simulada({ tipo: "otra" }));
  if (escenario === "otras-claves") {
    const ajena = new FuenteMaestra(aleatorio(16));
    await provisionar({ tarjeta: etiquetas[0], fuente: ajena, base, epoca });
  }
  if (escenario === "ya-provisionada") await provisionar({ tarjeta: etiquetas[0], fuente, base, epoca });
  if (escenario === "retirada") etiquetas[0].programarCorte({ despuesDe: 9, aplicar: false });
  const lector = new LectorSimulado(nombre, { etiquetas: escenario === "sin-etiqueta" ? [] : etiquetas, reapoyar: escenario === "retirada" });
  return new SistemaLectoresSimulado([lector]);
}
