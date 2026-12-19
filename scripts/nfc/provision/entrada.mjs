// Entrada de datos por terminal para la sesión de quien instala: la contraseña y el código del segundo factor se piden aquí, sin eco en pantalla
// la contraseña, y nunca por línea de órdenes ni por variable de entorno (quedarían en el historial o en el entorno de otros procesos).
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { ErrorUso } from "./errores.mjs";

/**
 * Pide un dato por la terminal. Con `secreto` no se muestra lo que se escribe. Sin terminal interactiva (entrada redirigida) no se pide nada: una
 * contraseña que llega por una tubería acaba en algún registro.
 * @param {{ texto: string, secreto?: boolean }} p
 * @param {{ entrada?: NodeJS.ReadStream, salida?: NodeJS.WriteStream }} [o]
 */
export async function pedirPorTerminal({ texto, secreto = false }, { entrada = process.stdin, salida = process.stderr } = {}) {
  if (!entrada.isTTY) {
    throw new ErrorUso("sin_terminal", "Esta orden pide la contraseña y el código del segundo factor y solo lo hace en una terminal interactiva (no con la entrada redirigida).");
  }
  let silenciado = false;
  const mudo = new Writable({
    write(trozo, codificacion, hecho) {
      if (!silenciado) salida.write(trozo, codificacion);
      hecho();
    },
  });
  const rl = createInterface({ input: entrada, output: mudo, terminal: true });
  return new Promise((resolve) => {
    salida.write(texto);
    silenciado = secreto;
    rl.question("", (respuesta) => {
      silenciado = false;
      rl.close();
      if (secreto) salida.write("\n");
      resolve(respuesta);
    });
  });
}
