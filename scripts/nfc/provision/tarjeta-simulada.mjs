// Etiqueta NTAG 424 DNA simulada a nivel de APDU, y lectores simulados, para probar la herramienta de provisión completa sin hardware.
//
// A diferencia de scripts/nfc/simulador.mjs (que solo emite mensajes SDM), esta tarjeta habla el protocolo de la etiqueta: selección de la
// aplicación NDEF, GetVersion, AuthenticateEV2First con el canal seguro EV2, GetCardUID, GetKeyVersion, ChangeKey, ChangeFileSettings,
// GetFileSettings, WriteData y lectura ISO del fichero NDEF con el espejo de SDM (PICCData cifrado y MAC), con las cinco claves de fábrica a
// cero y el contador SDMReadCtr de 24 bits. El canal seguro se escribe aquí por separado del lado del lector (ntag424.mjs y ev2.mjs) para que
// un fallo de interpretación de uno aparezca en el otro; las primitivas (AES, CMAC) son comunes y se contrastan con los vectores de AN12196.
//
// Lo que NO es: la etiqueta real. Imita lo que se sabe del chip por su hoja técnica y por trazas publicadas; la prueba definitiva es con una
// placa y un lector reales. Admite inyectar fallos (corte de la alimentación o retirada en una orden concreta) para probar la reanudación.
import { aesEcb, cmac, hex, sdmMac } from "../../../supabase/functions/_shared/sdm.ts";
import { aleatorio, cbcCifrar, cbcDescifrar, CERO16, concat, crc32Nk, quitarRelleno, rellenar, rotarIzquierda, truncarMac, u8, xor } from "./ev2.mjs";
import { AID_NDEF } from "./ntag424.mjs";
import { ErrorEtiquetaRetirada, ErrorLector } from "./errores.mjs";

const le16 = (n) => Uint8Array.of(n & 0xff, (n >>> 8) & 0xff);
const resp = (datos, sw) => concat(datos, Uint8Array.of(sw >> 8, sw & 0xff));
const sinDatos = new Uint8Array(0);
const iguales = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

const nuevoFichero = (tam, opcion, derechos) => ({ tam, opcion, derechos, sdm: null, datos: new Uint8Array(tam) });

/** ATR de ejemplo de una tarjeta ISO 14443-4 de tipo A vista por PC/SC (3B 81 80 01 80 y el byte de comprobación). */
export const ATR_SIMULADO = Uint8Array.of(0x3b, 0x81, 0x80, 0x01, 0x80, 0x80);

export class Ntag424Simulada {
  /**
   * @param {{ uid?: Uint8Array, generarAleatorio?: (n: number) => Uint8Array, tipo?: "ntag424" | "otra" }} [o]
   * `tipo: "otra"` imita una etiqueta que no es NTAG 424 DNA (no tiene la aplicación NDEF de DESFire).
   */
  constructor({ uid, generarAleatorio = aleatorio, tipo = "ntag424" } = {}) {
    this.uid = uid ? u8(uid) : concat(Uint8Array.of(0x04), generarAleatorio(6));
    if (this.uid.length !== 7) throw new Error("El UID de una NTAG 424 DNA es de 7 bytes");
    this.tipo = tipo;
    this.aleatorio = generarAleatorio;
    this.claves = Array.from({ length: 5 }, () => new Uint8Array(16)); // de fábrica: ceros
    this.versionesClave = [0, 0, 0, 0, 0];
    // Ajustes de fábrica: CC (01h) lectura libre y escritura con la clave 0; NDEF (02h) todo libre salvo el cambio de ajustes (clave 0);
    // propietario (03h) en modo completo con la clave 3. Los derechos son [ReadWrite|Change, Read|Write].
    this.ficheros = { 1: nuevoFichero(32, 0x00, [0x00, 0xe0]), 2: nuevoFichero(256, 0x00, [0xe0, 0xee]), 3: nuevoFichero(128, 0x03, [0x30, 0x33]) };
    this.contadorSdm = 0;
    this.presente = true;
    this.corte = null;
    this.transmisiones = 0;
    this.fallosDeAutenticacion = 0;
    this.alimentar();
  }

  /** Estado volátil: lo que se pierde al quitar la alimentación (la sesión, la selección y la fase de las órdenes encadenadas). */
  alimentar() {
    this.s = null;
    this.pendiente = null;
    this.faseVersion = 0;
    this.ficheroIso = null;
    this.ultimoFueLectura = false;
  }

  /** La etiqueta vuelve a estar en el campo del lector: se reinicia lo volátil. Lo que se grabó (claves, ajustes, datos) se conserva. */
  acercar() {
    this.presente = true;
    this.alimentar();
  }

  retirar() {
    this.presente = false;
  }

  /** Cortará la comunicación tras `despuesDe` órdenes completas. Con `aplicar` la orden del corte se ejecuta y solo se pierde la respuesta. */
  programarCorte({ despuesDe, aplicar = false }) {
    this.corte = { faltan: despuesDe, aplicar };
  }

  get atr() {
    return ATR_SIMULADO;
  }

  async transmitir(apdu) {
    if (!this.presente) throw new ErrorEtiquetaRetirada("etiqueta_retirada", "La etiqueta se apartó del lector.");
    this.transmisiones++;
    if (this.corte) {
      if (this.corte.faltan === 0) {
        const { aplicar } = this.corte;
        this.corte = null;
        if (aplicar) await this.#procesar(u8(apdu));
        this.presente = false;
        throw new ErrorEtiquetaRetirada("etiqueta_retirada", "La etiqueta se apartó del lector a mitad de la operación.");
      }
      this.corte.faltan--;
    }
    return this.#procesar(u8(apdu));
  }

  // ---------------------------------------------------------------------------------------------------------------------------------
  // Despacho
  // ---------------------------------------------------------------------------------------------------------------------------------

  async #procesar(apdu) {
    if (apdu.length < 4) return resp(sinDatos, 0x6700);
    const [cla, ins, p1, p2] = apdu;
    const eraLectura = cla === 0x00 && ins === 0xb0;
    if (!eraLectura) this.ultimoFueLectura = false;
    if (this.tipo === "otra") return cla === 0x00 && ins === 0xa4 ? resp(sinDatos, 0x6a82) : resp(sinDatos, cla === 0x90 ? 0x6e00 : 0x6d00);
    if (cla === 0x00) return this.#iso(ins, p1, p2, apdu);
    if (cla !== 0x90) return resp(sinDatos, 0x6e00);
    let datos = sinDatos;
    if (apdu.length > 5) {
      const lc = apdu[4];
      if (apdu.length !== 5 + lc + 1) return resp(sinDatos, 0x917e);
      datos = apdu.slice(5, 5 + lc);
    } else if (apdu.length !== 5) {
      return resp(sinDatos, 0x917e);
    }
    return this.#nativa(ins, datos);
  }

  async #iso(ins, p1, p2, apdu) {
    if (ins === 0xa4) {
      const lc = apdu[4] ?? 0;
      const datos = apdu.slice(5, 5 + lc);
      if (p1 === 0x04) {
        if (!iguales(datos, AID_NDEF)) return resp(sinDatos, 0x6a82);
        this.alimentar(); // seleccionar la aplicación cierra la autenticación y la selección de fichero
        return resp(sinDatos, 0x9000);
      }
      if (p1 === 0x00 && p2 === 0x0c && datos.length === 2) {
        const n = { 0xe103: 1, 0xe104: 2, 0xe105: 3 }[(datos[0] << 8) | datos[1]];
        if (!n) return resp(sinDatos, 0x6a82);
        this.ficheroIso = n;
        return resp(sinDatos, 0x9000);
      }
      return resp(sinDatos, 0x6a86);
    }
    if (ins === 0xb0) {
      if (!this.ficheroIso) return resp(sinDatos, 0x6985);
      const f = this.ficheros[this.ficheroIso];
      const desplazamiento = ((p1 & 0x7f) << 8) | p2;
      const le = apdu[4] === 0 ? 256 : apdu[4];
      if (desplazamiento >= f.tam) return resp(sinDatos, 0x6b00);
      if (!this.#permitido(f, "lectura")) return resp(sinDatos, 0x6982);
      let contenido = f.datos;
      if (this.ficheroIso === 2 && f.sdm) {
        if (!this.ultimoFueLectura) {
          if (this.contadorSdm >= 0xffffff) return resp(sinDatos, 0x6982); // el contador no da la vuelta y la lectura libre se deniega
          this.contadorSdm++;
        }
        contenido = await this.#conEspejo(f);
      }
      this.ultimoFueLectura = true;
      return resp(contenido.slice(desplazamiento, Math.min(f.tam, desplazamiento + le)), 0x9000);
    }
    return resp(sinDatos, 0x6d00);
  }

  /** El fichero tal como lo ve un lector: con PICCData cifrado y el MAC de SDM escritos en sus huecos. */
  async #conEspejo(f) {
    const { sdm } = f;
    const copia = f.datos.slice();
    const ctrLe = Uint8Array.of(this.contadorSdm & 0xff, (this.contadorSdm >>> 8) & 0xff, (this.contadorSdm >>> 16) & 0xff);
    const plano = concat(Uint8Array.of(0xc7), this.uid, ctrLe, this.aleatorio(5));
    const picc = await aesEcb(this.claves[sdm.metaLectura], plano);
    copia.set(Buffer.from(hex(picc).toUpperCase(), "ascii"), sdm.offPicc);
    const mac = await sdmMac(this.claves[sdm.lecturaFichero], this.uid, ctrLe, copia.slice(sdm.offEntradaMac, sdm.offMac));
    copia.set(Buffer.from(hex(mac).toUpperCase(), "ascii"), sdm.offMac);
    return copia;
  }

  /** ¿Puede quien está autenticado (o cualquiera, si el derecho es libre) hacer `tipo` en el fichero? */
  #permitido(f, tipo) {
    const [a, b] = f.derechos;
    const niveles = { cambio: [a & 0xf], lectura: [b >> 4, a >> 4], escritura: [b & 0xf, a >> 4] }[tipo];
    return niveles.some((n) => n === 0xe || (n <= 4 && this.s !== null && this.s.ranura === n));
  }

  // ---------------------------------------------------------------------------------------------------------------------------------
  // Órdenes nativas
  // ---------------------------------------------------------------------------------------------------------------------------------

  async #nativa(ins, datos) {
    if (ins === 0xaf) return this.#adicional(datos);
    if (ins !== 0x60) this.faseVersion = 0;
    if (ins !== 0x71) this.pendiente = null;
    switch (ins) {
      case 0x60:
        this.faseVersion = 1;
        return resp(Uint8Array.of(0x04, 0x04, 0x02, 0x30, 0x00, 0x11, 0x05), 0x91af);
      case 0x71:
        return this.#autenticarParte1(datos);
      case 0x51:
        return this.#conMac(0x51, sinDatos, datos, async () => this.#respuestaCifrada(rellenar(this.uid)));
      case 0x64:
        return this.#conMacYCabecera(0x64, 1, datos, async (cab) => (cab[0] <= 4 ? this.#respuesta(Uint8Array.of(this.versionesClave[cab[0]])) : resp(sinDatos, 0x9140)));
      case 0xf5:
        return this.#conMacYCabecera(0xf5, 1, datos, async (cab) => (this.ficheros[cab[0]] ? this.#respuesta(this.#ajustesDe(this.ficheros[cab[0]])) : resp(sinDatos, 0x91f0)));
      case 0xc4:
        return this.#cambiarClave(datos);
      case 0x5f:
        return this.#cambiarAjustes(datos);
      case 0x8d:
        return this.#escribir(datos);
      default:
        return resp(sinDatos, 0x911c);
    }
  }

  async #adicional(datos) {
    if (this.pendiente) return this.#autenticarParte2(datos);
    if (this.faseVersion === 1) {
      this.faseVersion = 2;
      return resp(Uint8Array.of(0x04, 0x04, 0x02, 0x01, 0x02, 0x11, 0x05), 0x91af);
    }
    if (this.faseVersion === 2) {
      this.faseVersion = 0;
      return resp(concat(this.uid, Uint8Array.of(0xcf, 0x5d, 0x90, 0x45, 0x10, 0x46, 0x21)), 0x9100);
    }
    return resp(sinDatos, 0x91ca);
  }

  #autenticarParte1(datos) {
    this.s = null;
    if (datos.length < 2 || datos.length !== 2 + datos[1]) return resp(sinDatos, 0x917e);
    const ranura = datos[0];
    if (ranura > 4) return resp(sinDatos, 0x9140);
    const rndB = this.aleatorio(16);
    this.pendiente = { ranura, rndB };
    return resp(cbcCifrar(this.claves[ranura], CERO16, rndB), 0x91af);
  }

  #autenticarParte2(datos) {
    const { ranura, rndB } = this.pendiente;
    this.pendiente = null;
    if (datos.length !== 32) return resp(sinDatos, 0x917e);
    const k = this.claves[ranura];
    const p = cbcDescifrar(k, CERO16, datos);
    const rndA = p.slice(0, 16);
    if (!iguales(p.slice(16), rotarIzquierda(rndB))) {
      this.fallosDeAutenticacion++;
      return resp(sinDatos, 0x91ae);
    }
    const ti = this.aleatorio(4);
    return this.#abrirSesion(k, rndA, rndB, ti, ranura, rotarIzquierda(rndA));
  }

  async #abrirSesion(k, rndA, rndB, ti, ranura, rndAEco) {
    // SV1 y SV2: 32 bytes, escritos aquí por separado de ev2.mjs.
    const mezcla = concat(rndA.slice(0, 2), xor(rndA.slice(2, 8), rndB.slice(0, 6)), rndB.slice(6), rndA.slice(8));
    const sv = (a, b) => concat(Uint8Array.of(a, b, 0x00, 0x01, 0x00, 0x80), mezcla);
    this.s = { enc: await cmac(k, sv(0xa5, 0x5a)), mac: await cmac(k, sv(0x5a, 0xa5)), ti, ctr: 0, ranura };
    return resp(cbcCifrar(k, CERO16, concat(ti, rndAEco, new Uint8Array(12))), 0x9100);
  }

  // Canal seguro del lado de la etiqueta ---------------------------------------------------------------------------------------------

  #exigirSesion() {
    return this.s === null ? resp(sinDatos, 0x919d) : null;
  }

  #iv(prefijo) {
    return cbcCifrar(this.s.enc, CERO16, concat(prefijo, this.s.ti, le16(this.s.ctr), new Uint8Array(8)));
  }

  async #macEsperado(ins, cabecera, datos) {
    return truncarMac(await cmac(this.s.mac, concat(Uint8Array.of(ins), le16(this.s.ctr), this.s.ti, cabecera, datos)));
  }

  /** Cierra la sesión y contesta el error de integridad. */
  #integridad() {
    this.s = null;
    return resp(sinDatos, 0x911e);
  }

  /** Avanza el contador y contesta datos seguidos del MAC de respuesta. */
  async #respuesta(datos) {
    this.s.ctr = (this.s.ctr + 1) & 0xffff;
    const mac = truncarMac(await cmac(this.s.mac, concat(Uint8Array.of(0x00), le16(this.s.ctr), this.s.ti, datos)));
    return resp(concat(datos, mac), 0x9100);
  }

  /** Respuesta cifrada (CommMode.Full): el contador avanza antes de derivar el IV. */
  async #respuestaCifrada(plano) {
    this.s.ctr = (this.s.ctr + 1) & 0xffff;
    const cifrado = cbcCifrar(this.s.enc, this.#iv(Uint8Array.of(0x5a, 0xa5)), plano);
    const mac = truncarMac(await cmac(this.s.mac, concat(Uint8Array.of(0x00), le16(this.s.ctr), this.s.ti, cifrado)));
    return resp(concat(cifrado, mac), 0x9100);
  }

  /** Orden con MAC sin cabecera: los datos recibidos son solo el MAC. */
  async #conMac(ins, cabecera, datos, atender) {
    const e = this.#exigirSesion();
    if (e) return e;
    if (datos.length !== 8) return this.#integridad();
    if (!iguales(datos, await this.#macEsperado(ins, cabecera, sinDatos))) return this.#integridad();
    return atender();
  }

  /** Orden con MAC y una cabecera de `n` bytes (el número de fichero o de clave). */
  async #conMacYCabecera(ins, n, datos, atender) {
    const e = this.#exigirSesion();
    if (e) return e;
    if (datos.length !== n + 8) return this.#integridad();
    const cab = datos.slice(0, n);
    if (!iguales(datos.slice(n), await this.#macEsperado(ins, cab, sinDatos))) return this.#integridad();
    return atender(cab);
  }

  /** Orden con datos cifrados: cabecera de `n` bytes, bloques cifrados y MAC. Devuelve { cab, plano } o una respuesta de error. */
  async #abrirOrdenCifrada(ins, n, datos) {
    const e = this.#exigirSesion();
    if (e) return { error: e };
    if (datos.length < n + 16 + 8 || (datos.length - n - 8) % 16 !== 0) return { error: this.#integridad() };
    const cab = datos.slice(0, n);
    const cifrado = datos.slice(n, datos.length - 8);
    if (!iguales(datos.slice(datos.length - 8), await this.#macEsperado(ins, cab, cifrado))) return { error: this.#integridad() };
    const plano = quitarRelleno(cbcDescifrar(this.s.enc, this.#iv(Uint8Array.of(0xa5, 0x5a)), cifrado));
    if (plano === null) return { error: this.#integridad() };
    return { cab, plano };
  }

  // Órdenes con efecto -----------------------------------------------------------------------------------------------------------------

  async #cambiarClave(datos) {
    const a = await this.#abrirOrdenCifrada(0xc4, 1, datos);
    if (a.error) return a.error;
    const { cab, plano } = a;
    const n = cab[0];
    if (n > 4) return this.#aborta(0x9140);
    if (this.s.ranura !== 0) return this.#aborta(0x919d); // solo la clave 0 cambia claves
    if (n === 0) {
      if (plano.length !== 17) return this.#aborta(0x917e);
      this.claves[0] = plano.slice(0, 16);
      this.versionesClave[0] = plano[16];
      this.s = null; // la etiqueta invalida la sesión y no manda MAC
      return resp(sinDatos, 0x9100);
    }
    if (plano.length !== 21) return this.#aborta(0x917e);
    const nueva = xor(plano.slice(0, 16), this.claves[n]);
    if (!iguales(crc32Nk(nueva), plano.slice(17, 21))) return this.#aborta(0x911e);
    this.claves[n] = nueva;
    this.versionesClave[n] = plano[16];
    return this.#respuesta(sinDatos);
  }

  #aborta(sw) {
    this.s = null;
    return resp(sinDatos, sw);
  }

  async #cambiarAjustes(datos) {
    const a = await this.#abrirOrdenCifrada(0x5f, 1, datos);
    if (a.error) return a.error;
    const { cab, plano: p } = a;
    const f = this.ficheros[cab[0]];
    if (!f) return this.#aborta(0x91f0);
    if (!this.#permitido(f, "cambio")) return this.#aborta(0x919d);
    if (p.length < 3 || (p[0] & 0xbc) !== 0) return this.#aborta(0x919e);
    const sdmActivo = (p[0] & 0x40) !== 0;
    const nuevos = { opcion: p[0] & 0x03, derechos: [p[1], p[2]], sdm: null };
    if (sdmActivo) {
      if (cab[0] !== 2) return this.#aborta(0x919e); // SDM solo existe en el fichero NDEF
      if (p.length < 6) return this.#aborta(0x917e);
      const opciones = p[3];
      const metaLectura = p[5] >> 4;
      const lecturaFichero = p[5] & 0x0f;
      if ((p[4] & 0xf0) !== 0xf0 || (opciones & 0x01) === 0 || (opciones & 0x0e) !== 0) return this.#aborta(0x919e);
      let i = 6;
      const leer24 = () => {
        if (i + 3 > p.length) return null;
        const v = p[i] | (p[i + 1] << 8) | (p[i + 2] << 16);
        i += 3;
        return v;
      };
      const sdm = { metaLectura, lecturaFichero, ctrRet: p[4] & 0x0f, opciones };
      if (metaLectura > 4 || lecturaFichero > 4) return this.#aborta(0x919e); // la simulación solo cubre PICCData cifrado y MAC con clave
      sdm.offPicc = leer24();
      sdm.offEntradaMac = leer24();
      sdm.offMac = leer24();
      if ([sdm.offPicc, sdm.offEntradaMac, sdm.offMac].includes(null) || i !== p.length) return this.#aborta(0x917e);
      if (sdm.offPicc + 32 > f.tam || sdm.offMac + 16 > f.tam || sdm.offEntradaMac > sdm.offMac) return this.#aborta(0x919e);
      if (sdm.offPicc < sdm.offMac + 16 && sdm.offMac < sdm.offPicc + 32) return this.#aborta(0x919e); // los huecos no se solapan
      nuevos.sdm = sdm;
    } else if (p.length !== 3) {
      return this.#aborta(0x917e);
    }
    Object.assign(f, nuevos);
    if (nuevos.sdm) this.contadorSdm = 0; // SDMReadCtr vuelve a cero al activar SDM
    return this.#respuesta(sinDatos);
  }

  /** Los ajustes de un fichero tal como los devolvería GetFileSettings, para que las pruebas los comparen con lo esperado. */
  ajustesCodificados(fichero) {
    return this.#ajustesDe(this.ficheros[fichero]);
  }

  /** Lo que devuelve GetFileSettings: tipo, opción, derechos, tamaño y, con SDM, su configuración. */
  #ajustesDe(f) {
    const base = [0x00, f.opcion | (f.sdm ? 0x40 : 0), f.derechos[0], f.derechos[1], f.tam & 0xff, (f.tam >>> 8) & 0xff, (f.tam >>> 16) & 0xff];
    if (!f.sdm) return Uint8Array.from(base);
    const { sdm } = f;
    const u24 = (n) => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff];
    return Uint8Array.from([...base, sdm.opciones, 0xf0 | sdm.ctrRet, (sdm.metaLectura << 4) | sdm.lecturaFichero, ...u24(sdm.offPicc), ...u24(sdm.offEntradaMac), ...u24(sdm.offMac)]);
  }

  async #escribir(datos) {
    if (datos.length < 8) return resp(sinDatos, 0x917e);
    const f = this.ficheros[datos[0]];
    if (!f) return this.#aborta(0x91f0);
    const desplazamiento = datos[1] | (datos[2] << 8) | (datos[3] << 16);
    const largo = datos[4] | (datos[5] << 8) | (datos[6] << 16);
    const contenido = datos.slice(7);
    if (f.opcion !== 0x00) return this.#aborta(0x919e); // la simulación solo cubre ficheros en comunicación en claro
    if (largo !== contenido.length || largo === 0) return this.#aborta(0x917e);
    if (desplazamiento + largo > f.tam) return this.#aborta(0x91be);
    if (!this.#permitido(f, "escritura")) return this.#aborta(0x919d);
    f.datos.set(contenido, desplazamiento);
    if (this.s) this.s.ctr = (this.s.ctr + 1) & 0xffff; // una orden nativa aceptada dentro de una sesión sube CmdCtr aunque vaya en claro
    return resp(sinDatos, 0x9100);
  }
}

// -------------------------------------------------------------------------------------------------------------------------------------
// Lectores simulados
// -------------------------------------------------------------------------------------------------------------------------------------

/** Lo que ve la herramienta de un lector con una etiqueta apoyada. */
class TarjetaDeLectorSimulado {
  constructor(etiqueta) {
    this.etiqueta = etiqueta;
    this.atr = etiqueta.atr;
  }

  async transmitir(apdu) {
    return this.etiqueta.transmitir(apdu);
  }

  async desconectar() {}
}

export class LectorSimulado {
  /**
   * @param {string} nombre
   * @param {{ etiquetas?: Ntag424Simulada[], error?: Error | null, reapoyar?: boolean }} [o] `etiquetas` se apoyan una a una; `error` hace fallar
   * al conectar; con `reapoyar`, una etiqueta que se apartó vuelve a apoyarse en cuanto se espera otra (el instalador la pone de nuevo).
   */
  constructor(nombre, { etiquetas = [], error = null, reapoyar = false } = {}) {
    this.nombre = nombre;
    this.cola = [...etiquetas];
    this.actual = null;
    this.error = error;
    this.reapoyar = reapoyar;
    this.etiquetasUsadas = [];
  }

  /** El instalador apoya una etiqueta. */
  apoyar(etiqueta) {
    etiqueta.acercar();
    this.actual = etiqueta;
    this.etiquetasUsadas.push(etiqueta);
  }

  async hayEtiqueta() {
    return this.actual !== null && this.actual.presente;
  }

  /** Espera a que haya una etiqueta; si hay otra en cola, el «instalador» la apoya. Devuelve false si se agota la espera. */
  async esperarEtiqueta() {
    if (await this.hayEtiqueta()) return true;
    if (this.actual && this.reapoyar) {
      this.actual.acercar();
      return true;
    }
    const siguiente = this.cola.shift();
    if (!siguiente) return false;
    this.apoyar(siguiente);
    return true;
  }

  /** Espera a que se retire la etiqueta: el «instalador» la aparta. */
  async esperarRetirada() {
    if (this.actual) this.actual.retirar();
    this.actual = null;
    return true;
  }

  async conectar() {
    if (this.error) throw this.error;
    if (!(await this.hayEtiqueta())) throw new ErrorLector("sin_etiqueta", "No hay ninguna etiqueta apoyada en el lector.");
    return new TarjetaDeLectorSimulado(this.actual);
  }
}

export class SistemaLectoresSimulado {
  /** @param {LectorSimulado[]} lectores */
  constructor(lectores = []) {
    this.lectores = lectores;
  }

  async listar() {
    return this.lectores;
  }

  async cerrar() {}
}
