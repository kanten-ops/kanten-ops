// Prueba de integración de la capa PC/SC con pcscd y un lector virtual (vsmartcard vpcd): una etiqueta simulada se «apoya» en el lector virtual
// y la herramienta la provisiona a través de pcscd, del enlace nativo y de lector-pcsc.mjs, como lo haría con un lector físico. Comprueba el alta,
// la retirada a mitad (la etiqueta se aparta) y la reanudación al volver a apoyarla.
//
// Requisitos (ver puente-vpcd.mjs): pcscd en marcha con vsmartcard-vpcd, y «npm install» en scripts/nfc/provision. Se ejecuta desde
// scripts/nfc-provision.test.mjs con OPS_PRUEBA_PCSC_VIRTUAL=1, o a mano: node scripts/nfc/provision/integracion-pcsc.mjs
import { ErrorEtiquetaRetirada } from "./errores.mjs";
import { FuenteMaestra } from "./fuente-claves.mjs";
import { abrirSistemaPcsc } from "./lector-pcsc.mjs";
import { BASE_DE_ENSAYO } from "./ndef.mjs";
import { provisionar } from "./provision.mjs";
import { conectarPuente } from "./puente-vpcd.mjs";
import { Ntag424Simulada } from "./tarjeta-simulada.mjs";
import { deHex } from "../../../supabase/functions/_shared/sdm.ts";

export async function integracionPcscVirtual({ fuente, base = BASE_DE_ENSAYO, nombreLector = process.env.OPS_PCSC_LECTOR_VIRTUAL ?? "Virtual PCD 00 00" } = {}) {
  const sistema = await abrirSistemaPcsc();
  try {
    const lector = (await sistema.listar()).find((l) => l.nombre === nombreLector);
    if (!lector) throw new Error(`No hay un lector virtual «${nombreLector}». ¿Está pcscd en marcha con vsmartcard-vpcd?`);
    const resultado = {};

    // 1. Alta completa.
    const a = new Ntag424Simulada();
    let puente = await conectarPuente(a);
    if (!(await lector.esperarEtiqueta(10000))) throw new Error("El lector virtual no vio la etiqueta");
    let tarjeta = await lector.conectar();
    resultado.alta = (await provisionar({ tarjeta, fuente, base, epoca: 1 })).estado;
    await tarjeta.desconectar();
    puente.retirar();
    if (!(await lector.esperarRetirada(10000))) throw new Error("El lector virtual no vio retirar la etiqueta");

    // 2. Una etiqueta que se aparta a mitad, y reanudación al volver a apoyarla.
    const b = new Ntag424Simulada();
    b.programarCorte({ despuesDe: 11, aplicar: false });
    puente = await conectarPuente(b);
    if (!(await lector.esperarEtiqueta(10000))) throw new Error("El lector virtual no vio la segunda etiqueta");
    tarjeta = await lector.conectar();
    try {
      await provisionar({ tarjeta, fuente, base, epoca: 1 });
      resultado.error_al_cortar = "sin_error";
    } catch (e) {
      resultado.error_al_cortar = e instanceof ErrorEtiquetaRetirada ? "etiqueta_retirada" : `otro_${e.codigo ?? e.message}`;
    }
    await tarjeta.desconectar().catch(() => {});
    puente.retirar();
    if (!(await lector.esperarRetirada(10000))) throw new Error("El lector virtual no vio retirar la segunda etiqueta");
    b.acercar();
    puente = await conectarPuente(b);
    if (!(await lector.esperarEtiqueta(10000))) throw new Error("El lector virtual no vio volver la segunda etiqueta");
    tarjeta = await lector.conectar();
    resultado.reanudacion = (await provisionar({ tarjeta, fuente, base, epoca: 1 })).estado;
    resultado.versiones = [...b.versionesClave];
    await tarjeta.desconectar();
    puente.retirar();
    return resultado;
  } finally {
    await sistema.cerrar();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const fuente = new FuenteMaestra(deHex("a1b2c3d4e5f60718293a4b5c6d7e8f90"));
  console.log(JSON.stringify(await integracionPcscVirtual({ fuente })));
  process.exit(0);
}
