// Interfaz de lectores y tarjetas de la herramienta de provisión, y utilidades para elegir lector. Hay dos implementaciones:
//   * lector-pcsc.mjs: lectores PC/SC reales (ACS ACR1552U, D-Logic µFR Nano y cualquier otro con controlador PC/SC).
//   * tarjeta-simulada.mjs: lectores y etiquetas simulados, para las pruebas y para practicar sin hardware.
//
// Contrato (JSDoc, sin dependencias):
//   SistemaLectores  { listar(): Promise<Lector[]>, cerrar(): Promise<void> }
//   Lector           { nombre: string, hayEtiqueta(): Promise<boolean>, esperarEtiqueta(ms: number): Promise<boolean>,
//                      esperarRetirada(ms: number): Promise<boolean>, conectar(): Promise<Tarjeta> }
//   Tarjeta          { atr: Uint8Array, transmitir(apdu: Uint8Array): Promise<Uint8Array>, desconectar(): Promise<void> }
// `transmitir` devuelve los datos seguidos de SW1 y SW2, como PC/SC. Si la etiqueta se aparta lanza ErrorEtiquetaRetirada; si el lector falla,
// ErrorLector.
import { ErrorLector } from "./errores.mjs";

const SOLO_SAM = /\bSAM\b/i;
const PARECE_SIN_CONTACTO = /PICC|\bCL\b|contactless|NFC|uFR|wireless|virtual pcd/i;

/**
 * Elige el lector. Con `filtro` busca ese fragmento en el nombre. Sin filtro descarta las ranuras de tarjeta SAM y, si queda más de uno, prefiere
 * el que parece de tarjetas sin contacto; si aún así hay duda, pide que se indique uno.
 * @param {{ nombre: string }[]} lectores
 */
export function elegirLector(lectores, filtro = null) {
  if (lectores.length === 0) {
    throw new ErrorLector(
      "sin_lector",
      "No hay ningún lector conectado. Conecta el lector USB, espera unos segundos a que el sistema lo reconozca y vuelve a ejecutar. Si ya lo conectaste, comprueba con «detectar» que el sistema lo ve.",
    );
  }
  const nombres = lectores.map((l) => `«${l.nombre}»`).join(", ");
  if (filtro) {
    const f = filtro.toLowerCase();
    const c = lectores.filter((l) => l.nombre.toLowerCase().includes(f));
    if (c.length === 0) throw new ErrorLector("lector_no_encontrado", `Ningún lector contiene «${filtro}» en su nombre. Lectores disponibles: ${nombres}.`);
    if (c.length > 1) throw new ErrorLector("varios_lectores", `Más de un lector contiene «${filtro}»: ${c.map((l) => `«${l.nombre}»`).join(", ")}. Indica un fragmento más largo con --lector.`);
    return c[0];
  }
  const sinSam = lectores.filter((l) => !SOLO_SAM.test(l.nombre));
  const c = sinSam.length > 0 ? sinSam : lectores;
  if (c.length === 1) return c[0];
  const preferidos = c.filter((l) => PARECE_SIN_CONTACTO.test(l.nombre));
  if (preferidos.length === 1) return preferidos[0];
  throw new ErrorLector("varios_lectores", `Hay varios lectores y no se puede saber cuál usar: ${nombres}. Indica uno con --lector «parte del nombre».`);
}
