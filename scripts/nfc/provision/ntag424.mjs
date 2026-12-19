// Órdenes de la NTAG 424 DNA sobre una tarjeta abstracta. Esta capa no sabe si por debajo hay un lector PC/SC real o la etiqueta simulada de
// tarjeta-simulada.mjs: solo necesita `tarjeta.transmitir(apdu)`, que devuelve los datos seguidos de SW1 y SW2, igual que PC/SC.
//
// Órdenes nativas (CLA 90h) con el canal seguro EV2 de ev2.mjs, y órdenes ISO (CLA 00h) para seleccionar la aplicación y leer el fichero NDEF.
// Referencias: hoja técnica NT4H2421Gx (sección 10 para cada orden, 9.1 para el canal seguro) y AN12196.
//
// Convenciones comprobadas con las trazas de AN12196 y con capturas de hardware real publicadas en el paquete `ntag424` (ver NFC_FICHAJE_SDM.md):
//   * La orden nativa sin datos lleva solo Le: 90 INS 00 00 00. Con datos: 90 INS 00 00 Lc datos 00.
//   * AuthenticateEV2First: 90 71 00 00 02 <ranura> 00 00 y después 90 AF 00 00 20 <32 bytes> 00.
//   * Dentro de una sesión autenticada, toda orden nativa que la etiqueta acepta sube CmdCtr, también las que viajan en claro. Las órdenes ISO no.
//   * Cambiar la clave 0 no devuelve MAC y cierra la sesión.
import { aleatorio, cbcDescifrar, concat, crc32Nk, CERO16, cuerpoAutenticacion2, rotarDerecha, sesionDeAutenticacion, u8, xor } from "./ev2.mjs";
import { decodificarAjustes } from "./ajustes.mjs";
import { ErrorEtiquetaRetirada, ErrorProtocolo, describirEstado, hex16 } from "./errores.mjs";

export const AID_NDEF = Uint8Array.of(0xd2, 0x76, 0x00, 0x00, 0x85, 0x01, 0x01);

/** @typedef {{ transmitir(apdu: Uint8Array): Promise<Uint8Array> }} Tarjeta */

const u24le = (n) => Uint8Array.of(n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff);

/** APDU nativa corta: 90 INS 00 00 [Lc datos] 00. */
export function apduNativa(ins, datos = new Uint8Array(0)) {
  if (datos.length > 255) throw new RangeError("APDU corta: máximo 255 bytes de datos");
  return datos.length === 0 ? Uint8Array.of(0x90, ins, 0x00, 0x00, 0x00) : concat(Uint8Array.of(0x90, ins, 0x00, 0x00, datos.length), datos, Uint8Array.of(0x00));
}

export class Ntag424 {
  /** @param {Tarjeta} tarjeta */
  constructor(tarjeta, { generarAleatorio = aleatorio } = {}) {
    this.tarjeta = tarjeta;
    this.aleatorio = generarAleatorio;
    /** @type {import("./ev2.mjs").SesionEV2 | null} */
    this.sesion = null;
  }

  get autenticada() {
    return this.sesion !== null;
  }

  /** Envía una APDU y separa los datos del estado. Una tarjeta que lanza (retirada, lector caído) cierra la sesión. */
  async #transmitir(apdu) {
    let r;
    try {
      r = await this.tarjeta.transmitir(apdu);
    } catch (e) {
      this.sesion = null;
      throw e;
    }
    if (r.length < 2) {
      // Un lector real que pierde la etiqueta suele dar error; algunos devuelven una respuesta vacía. Se trata igual que una retirada.
      this.sesion = null;
      throw new ErrorEtiquetaRetirada("respuesta_incompleta", "La etiqueta dejó de responder a mitad de la operación. Vuelve a apoyarla, bien centrada y sin moverla, y la herramienta continuará donde se quedó.");
    }
    return { datos: u8(r.slice(0, r.length - 2)), sw: (r[r.length - 2] << 8) | r[r.length - 1] };
  }

  #falla(operacion, sw) {
    this.sesion = null; // un error de la etiqueta cierra la autenticación
    return new ErrorProtocolo(`estado_${hex16(sw)}`, `La etiqueta rechazó «${operacion}»: ${describirEstado(sw)} (${hex16(sw)}).`, { detalle: { sw, operacion } });
  }

  #requerirSesion(operacion) {
    if (!this.sesion) throw new ErrorProtocolo("sin_sesion", `Para «${operacion}» hay que autenticarse primero.`);
    return this.sesion;
  }

  /** Selecciona la aplicación NDEF. Cierra cualquier autenticación anterior. */
  async seleccionarAplicacion() {
    this.sesion = null;
    const r = await this.#transmitir(concat(Uint8Array.of(0x00, 0xa4, 0x04, 0x00, AID_NDEF.length), AID_NDEF, Uint8Array.of(0x00)));
    if (r.sw !== 0x9000) throw this.#falla("seleccionar la aplicación NDEF", r.sw);
  }

  /** GetVersion sin autenticar: tres tramas. Devuelve el tipo de circuito, el UID y los datos de fabricación. */
  async obtenerVersion() {
    const partes = [];
    let r = await this.#transmitir(apduNativa(0x60));
    for (let i = 0; i < 3; i++) {
      if (i < 2 && r.sw !== 0x91af) throw this.#falla("leer la versión de la etiqueta", r.sw);
      if (i === 2 && r.sw !== 0x9100) throw this.#falla("leer la versión de la etiqueta", r.sw);
      partes.push(r.datos);
      if (i < 2) r = await this.#transmitir(apduNativa(0xaf));
    }
    const [hw, sw, fab] = partes;
    if (hw.length !== 7 || sw.length !== 7 || fab.length !== 14) {
      throw new ErrorProtocolo("version_mal_formada", "La etiqueta devolvió una versión con un formato que no se reconoce.");
    }
    const descr = (p) => ({ proveedor: p[0], tipo: p[1], subtipo: p[2], mayor: p[3], menor: p[4], almacenamiento: p[5], protocolo: p[6] });
    return { hw: descr(hw), sw: descr(sw), uid: fab.slice(0, 7), fabricacion: fab.slice(7) };
  }

  /**
   * AuthenticateEV2First con la clave de una ranura. Devuelve true si se autenticó y false si la etiqueta rechazó la clave (91AE).
   * Cualquier otra respuesta es un error. `rndA` permite fijar el aleatorio en las pruebas.
   */
  async autenticar(ranura, clave, { rndA } = {}) {
    this.sesion = null;
    const r1 = await this.#transmitir(apduNativa(0x71, Uint8Array.of(ranura, 0x00)));
    if (r1.sw === 0x91ae) return false;
    if (r1.sw !== 0x91af || r1.datos.length !== 16) throw this.#falla(`autenticar con la clave ${ranura}`, r1.sw);
    const rndB = cbcDescifrar(clave, CERO16, r1.datos);
    const a = rndA ?? this.aleatorio(16);
    const r2 = await this.#transmitir(apduNativa(0xaf, cuerpoAutenticacion2(clave, a, rndB)));
    if (r2.sw === 0x91ae) return false;
    if (r2.sw !== 0x9100 || r2.datos.length !== 32) throw this.#falla(`autenticar con la clave ${ranura}`, r2.sw);
    const resp = cbcDescifrar(clave, CERO16, r2.datos);
    const rndAEco = rotarDerecha(resp.slice(4, 20));
    if (rndAEco.some((b, i) => b !== a[i])) {
      throw new ErrorProtocolo("autenticacion_de_etiqueta_no_valida", "La etiqueta no demostró conocer la clave: su respuesta no coincide. Puede que no sea una etiqueta auténtica.");
    }
    this.sesion = await sesionDeAutenticacion({ kx: clave, rndA: a, rndB, ti: resp.slice(0, 4), ranura });
    return true;
  }

  /** Orden con MAC (modo CommMode.MAC): cabecera y datos viajan en claro y la etiqueta contesta con datos seguidos del MAC. */
  async #ordenMac(ins, cabecera, datos, operacion) {
    const s = this.#requerirSesion(operacion);
    const mac = await s.macDeOrden(ins, cabecera, datos);
    const r = await this.#transmitir(apduNativa(ins, concat(cabecera, datos, mac)));
    if (r.sw !== 0x9100) throw this.#falla(operacion, r.sw);
    const cuerpo = await s.verificarRespuesta(0x00, r.datos);
    if (cuerpo === null) {
      this.sesion = null;
      throw new ErrorProtocolo("mac_de_respuesta_no_valido", `La respuesta de «${operacion}» no trae un MAC válido. La etiqueta no es de fiar o la comunicación se alteró.`);
    }
    return cuerpo;
  }

  /** UID real de la etiqueta por GetCardUID (necesita sesión). La respuesta va cifrada. */
  async obtenerUidTarjeta() {
    const cuerpo = await this.#ordenMac(0x51, new Uint8Array(0), new Uint8Array(0), "leer el UID de la etiqueta");
    const plano = this.sesion.descifrarRespuesta(cuerpo);
    if (plano === null || plano.length !== 7) throw new ErrorProtocolo("uid_mal_formado", "La etiqueta devolvió un UID con un formato que no se reconoce.");
    return plano;
  }

  /** Versión de la clave de una ranura (0 en una etiqueta de fábrica). */
  async versionDeClave(ranura) {
    const cuerpo = await this.#ordenMac(0x64, Uint8Array.of(ranura), new Uint8Array(0), `leer la versión de la clave ${ranura}`);
    if (cuerpo.length !== 1) throw new ErrorProtocolo("version_de_clave_mal_formada", "La etiqueta devolvió la versión de una clave con un formato que no se reconoce.");
    return cuerpo[0];
  }

  /** Ajustes de un fichero decodificados. */
  async leerAjustesFichero(fichero) {
    const cuerpo = await this.#ordenMac(0xf5, Uint8Array.of(fichero), new Uint8Array(0), `leer los ajustes del fichero ${fichero}`);
    try {
      return decodificarAjustes(cuerpo);
    } catch (e) {
      throw new ErrorProtocolo("ajustes_mal_formados", `Los ajustes del fichero ${fichero} no tienen el formato esperado: ${e.message}`);
    }
  }

  /**
   * ChangeKey. Con la clave 0 solo hacen falta la nueva y su versión, no devuelve MAC y cierra la sesión. Con las demás hacen falta la clave
   * actual (se manda su XOR con la nueva y el CRC32 de la nueva) y se contesta con MAC.
   */
  async cambiarClave(ranura, nueva, actual, version) {
    const s = this.#requerirSesion(`cambiar la clave ${ranura}`);
    if (nueva.length !== 16) throw new RangeError("Las claves son de 16 bytes");
    const plano = ranura === 0 ? concat(nueva, Uint8Array.of(version)) : concat(xor(nueva, actual), Uint8Array.of(version), crc32Nk(nueva));
    const cifrado = s.cifrarOrden(plano);
    const cab = Uint8Array.of(ranura);
    const mac = await s.macDeOrden(0xc4, cab, cifrado);
    const r = await this.#transmitir(apduNativa(0xc4, concat(cab, cifrado, mac)));
    if (r.sw !== 0x9100) throw this.#falla(`cambiar la clave ${ranura}`, r.sw);
    if (ranura === 0) {
      if (r.datos.length !== 0) throw this.#falla(`cambiar la clave ${ranura}`, 0x911e);
      this.sesion = null; // la etiqueta invalida las claves de sesión: hay que autenticar de nuevo con la clave nueva
      return;
    }
    if ((await s.verificarRespuesta(0x00, r.datos)) === null) {
      this.sesion = null;
      throw new ErrorProtocolo("mac_de_respuesta_no_valido", `La respuesta de «cambiar la clave ${ranura}» no trae un MAC válido.`);
    }
  }

  /** ChangeFileSettings en modo completo: los datos van cifrados y con MAC. */
  async cambiarAjustesFichero(fichero, datos) {
    const s = this.#requerirSesion(`cambiar los ajustes del fichero ${fichero}`);
    const cifrado = s.cifrarOrden(datos);
    const cab = Uint8Array.of(fichero);
    const mac = await s.macDeOrden(0x5f, cab, cifrado);
    const r = await this.#transmitir(apduNativa(0x5f, concat(cab, cifrado, mac)));
    if (r.sw !== 0x9100) throw this.#falla(`cambiar los ajustes del fichero ${fichero}`, r.sw);
    if ((await s.verificarRespuesta(0x00, r.datos)) === null) {
      this.sesion = null;
      throw new ErrorProtocolo("mac_de_respuesta_no_valido", "La respuesta de «cambiar los ajustes del fichero» no trae un MAC válido.");
    }
  }

  /** WriteData en comunicación en claro (el fichero NDEF). Hasta 248 bytes por orden. Dentro de una sesión sube CmdCtr. */
  async escribirDatos(fichero, desplazamiento, datos) {
    if (datos.length < 1 || datos.length > 248) throw new RangeError("WriteData en claro admite de 1 a 248 bytes por orden");
    const r = await this.#transmitir(apduNativa(0x8d, concat(Uint8Array.of(fichero), u24le(desplazamiento), u24le(datos.length), datos)));
    if (r.sw !== 0x9100) throw this.#falla(`escribir en el fichero ${fichero}`, r.sw);
    this.sesion?.avanzar();
  }

  /** Selecciona el fichero NDEF (E104h) y lo lee entero con una sola orden de lectura: con SDM activado, la primera lectura sube el contador. */
  async leerFicheroNdef() {
    const sel = await this.#transmitir(Uint8Array.of(0x00, 0xa4, 0x00, 0x0c, 0x02, 0xe1, 0x04));
    if (sel.sw !== 0x9000) throw this.#falla("seleccionar el fichero NDEF", sel.sw);
    const r = await this.#transmitir(Uint8Array.of(0x00, 0xb0, 0x00, 0x00, 0x00));
    if (r.sw !== 0x9000) throw this.#falla("leer el fichero NDEF", r.sw);
    return r.datos;
  }
}

