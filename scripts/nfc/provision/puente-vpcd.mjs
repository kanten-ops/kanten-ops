// Puente entre una etiqueta simulada y un lector virtual de pcscd, para probar la capa PC/SC real (pcscd, enlace nativo y lector-pcsc.mjs) sin
// hardware. Es una herramienta de prueba del equipo: no se usa con etiquetas reales ni forma parte de la provisión.
//
// Hace falta un pcscd con un lector virtual: en Debian y Ubuntu, los paquetes pcscd y vsmartcard-vpcd (el controlador vpcd es GPL-2.0 o posterior, según el archivo de copyright de Debian, y solo se
// usa como programa externo en la máquina de pruebas; no se enlaza ni se copia). El controlador publica «Virtual PCD» y espera por TCP a una
// tarjeta virtual en el puerto 35963: este programa hace de esa tarjeta. El protocolo es el de vpcd: mensajes de 2 bytes de longitud (big endian)
// y los datos; una longitud 1 es una orden de control (0 apagar, 1 encender, 2 reiniciar, 4 pedir el ATR) y cualquier otra, una APDU.
//
//   pcscd --foreground --disable-polkit &      (en contenedores sin polkit; en un ordenador normal basta pcscd en marcha)
//   node scripts/nfc/provision/puente-vpcd.mjs      (conecta una etiqueta de fábrica simulada al lector virtual; Ctrl+C la retira)
//   node scripts/nfc/provision/integracion-pcsc.mjs (la prueba de integración automática)
import net from "node:net";
import { ErrorEtiquetaRetirada } from "./errores.mjs";
import { ATR_SIMULADO } from "./tarjeta-simulada.mjs";

export const PUERTO_VPCD = 35963;

const trama = (datos) => Buffer.concat([Buffer.from([(datos.length >> 8) & 0xff, datos.length & 0xff]), Buffer.from(datos)]);

/**
 * Conecta la etiqueta al lector virtual. Devuelve una función que la «retira» (cierra la conexión, que vpcd interpreta como etiqueta quitada).
 * @param {{ transmitir(apdu: Uint8Array): Promise<Uint8Array>, acercar(): void, alimentar(): void, atr?: Uint8Array }} etiqueta
 */
export function conectarPuente(etiqueta, { puerto = PUERTO_VPCD, host = "127.0.0.1" } = {}) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(puerto, host);
    let pendiente = Buffer.alloc(0);
    let ocupado = Promise.resolve();
    socket.once("error", reject);
    socket.on("connect", () => {
      socket.off("error", reject);
      socket.on("error", () => {});
      resolve({
        retirar: () => socket.destroy(),
        cerrado: new Promise((r) => socket.once("close", r)),
      });
    });
    socket.on("data", (trozo) => {
      pendiente = Buffer.concat([pendiente, trozo]);
      for (;;) {
        if (pendiente.length < 2) return;
        const largo = pendiente.readUInt16BE(0);
        if (pendiente.length < 2 + largo) return;
        const mensaje = pendiente.subarray(2, 2 + largo);
        pendiente = pendiente.subarray(2 + largo);
        // Las órdenes se atienden de una en una y en orden.
        ocupado = ocupado.then(() => atender(Uint8Array.from(mensaje)));
      }
    });
    async function atender(m) {
      if (m.length === 1) {
        if (m[0] === 4) socket.write(trama(etiqueta.atr ?? ATR_SIMULADO));
        else if (m[0] === 1) etiqueta.acercar();
        else etiqueta.alimentar(); // 0 apagar y 2 reiniciar: se pierde lo volátil
        return;
      }
      try {
        socket.write(trama(await etiqueta.transmitir(m)));
      } catch (e) {
        if (e instanceof ErrorEtiquetaRetirada) socket.destroy(); // la etiqueta «se aparta»: el lector la ve desaparecer
        else throw e;
      }
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { Ntag424Simulada } = await import("./tarjeta-simulada.mjs");
  const etiqueta = new Ntag424Simulada();
  const puente = await conectarPuente(etiqueta).catch((e) => {
    console.error(`No se pudo conectar con el lector virtual (puerto ${PUERTO_VPCD}): ${e.message}. ¿Está pcscd en marcha con vsmartcard-vpcd?`);
    process.exit(1);
  });
  console.log(`Etiqueta simulada conectada al lector virtual. UID ${Buffer.from(etiqueta.uid).toString("hex").toUpperCase()}. Pulsa Ctrl+C para retirarla.`);
  await puente.cerrado;
}
