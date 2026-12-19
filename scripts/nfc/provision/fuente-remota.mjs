// Fuente de claves remota: la contrapartida de fuente-claves.mjs cuando la clave maestra del cliente no está en este ordenador. Con --remoto la
// herramienta no deriva nada: pide al servidor, por etiqueta y con el UID que acaba de leer, una concesión de 10 minutos y, por etapa, las cinco
// claves de esa etiqueta. El servidor registra la etiqueta, limita el ritmo, audita y solo activa la etiqueta cuando el mensaje que ella emite
// verifica con las claves nuevas. Aquí no hay ninguna clave maestra: lo más delicado que existe es el juego de cinco claves de UNA etiqueta,
// que vive en la memoria de este proceso mientras se graba y se borra (se pone a cero) en cuanto termina, falla o se retira.
//
// Tiene la misma forma que FuenteMaestra para provision.mjs (claves y verificar), más el ciclo de la concesión: iniciar, cerrar, anular y limpiar.
import { ajustesCompatibles } from "./ajustes.mjs";
import { ErrorProtocolo, ErrorServidor } from "./errores.mjs";
import { hex } from "../../../supabase/functions/_shared/sdm.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const aBytes = (h) => Uint8Array.from(Buffer.from(h, "hex"));

export class FuenteRemota {
  #cliente;
  #ahora;
  /** @type {null | { concesion: string, uid: string, epoca: number, epocaAnterior: number | null, base: string, ref: string, caducaEn: number, estadoFinal: string, claves: Map<string, Uint8Array[]>, sdm: string | null, enCurso: boolean }} */
  #actual = null;

  /** @param {import("./cliente-remoto.mjs").ClienteRemoto} cliente @param {{ ahora?: () => number }} [o] */
  constructor(cliente, { ahora = () => Date.now() } = {}) {
    this.#cliente = cliente;
    this.#ahora = ahora;
  }

  get concesion() {
    return this.#actual?.concesion ?? null;
  }

  /**
   * Pide la concesión de la etiqueta con ese UID, o conserva la que ya tiene si la etiqueta se apartó y se vuelve a apoyar dentro de su plazo. Devuelve
   * lo que provision.mjs necesita para escribir la etiqueta: dirección, identificador y épocas, todo decidido por el servidor.
   * @param {string} uid 14 cifras hexadecimales
   * @param {Record<string, unknown>} destino tipo, nombre, sede_id, zona_id, worker_ref, sustituye, estado_final, reprovisionar
   */
  async iniciar(uid, destino, { alAviso = () => {} } = {}) {
    const a = this.#actual;
    if (a && a.uid === uid && a.enCurso && a.caducaEn - this.#ahora() > 60_000) return this.#datos(a);
    this.limpiar();
    const d = await this.#cliente.solicitar({ uid, ...destino });
    if (d.estado !== "concedida" || typeof d.concesion_id !== "string" || !UUID.test(d.concesion_id) || d.uid !== uid) {
      throw new ErrorProtocolo("respuesta_no_valida", "El servidor contestó con un formato de concesión que esta herramienta no entiende. Actualiza la herramienta.");
    }
    if (!ajustesCompatibles(d.ajustes_sdm)) {
      await this.#cliente.anular({ concesion: d.concesion_id, motivo: "error_herramienta" }).catch(() => {});
      throw new ErrorProtocolo(
        "ajustes_no_soportados",
        "El servidor pide una configuración de las etiquetas que esta versión de la herramienta no sabe aplicar. No se ha tocado la etiqueta. Actualiza la herramienta antes de seguir.",
      );
    }
    const epoca = d.epoca;
    const ant = d.epoca_anterior ?? null;
    const base = d.url?.base;
    const ref = d.url?.ref;
    if (!Number.isInteger(epoca) || epoca < 1 || epoca > 255 || (ant !== null && (!Number.isInteger(ant) || ant < 1 || ant >= epoca)) || typeof base !== "string" || typeof ref !== "string" || !UUID.test(ref)) {
      throw new ErrorProtocolo("respuesta_no_valida", "El servidor contestó con una época o una dirección que esta herramienta no entiende.");
    }
    const esperadas = ant === null ? ["nuevas"] : ["anteriores", "nuevas"];
    if (JSON.stringify(d.etapas) !== JSON.stringify(esperadas)) throw new ErrorProtocolo("respuesta_no_valida", "El servidor contestó con unas etapas de claves que esta herramienta no entiende.");
    if (d.url?.de_ensayo === true) alAviso("AVISO: el servidor graba la dirección de ensayo (termina en .invalid): la etiqueta no abrirá ninguna página real. Es normal en pruebas; para etiquetas de producción el administrador de OpskrOn debe fijar la dirección definitiva.");
    this.#actual = {
      concesion: d.concesion_id,
      uid,
      epoca,
      epocaAnterior: ant,
      base,
      ref,
      caducaEn: this.#ahora() + (Number.isFinite(d.caduca_en_s) ? d.caduca_en_s : 600) * 1000,
      estadoFinal: typeof d.estado_final === "string" ? d.estado_final : "activa",
      claves: new Map(),
      sdm: null,
      enCurso: true,
    };
    return this.#datos(this.#actual);
  }

  #datos(a) {
    return { base: a.base, ref: a.ref, epoca: a.epoca, epocaAnterior: a.epocaAnterior, concesion: a.concesion, estadoFinal: a.estadoFinal };
  }

  /** Las cinco claves de la etapa que corresponde a la época: la nueva o la anterior. El servidor las entrega una vez; después se sirven de memoria. */
  async claves(uid, epoca) {
    const a = this.#actual;
    if (!a || !a.enCurso) throw new ErrorProtocolo("sin_concesion", "No hay una concesión abierta para pedir claves.");
    if (hex(uid) !== a.uid) throw new ErrorProtocolo("uid_distinto", "El UID de la etiqueta no es el de la concesión: había más de una etiqueta cerca del lector. Aparta las demás y repite.");
    const etapa = epoca === a.epoca ? "nuevas" : epoca === a.epocaAnterior ? "anteriores" : null;
    if (etapa === null) throw new ErrorProtocolo("epoca_no_concedida", `La concesión no incluye la época ${epoca}.`);
    let k = a.claves.get(etapa);
    if (!k) {
      k = await this.#cliente.claves({ concesion: a.concesion, uid: a.uid, etapa });
      a.claves.set(etapa, k);
    }
    return k.map((x) => Uint8Array.from(x));
  }

  /** Pregunta al servidor si el mensaje de la etiqueta verifica con las claves nuevas. No activa nada. Guarda el último mensaje válido para el cierre. */
  async verificar(sdm) {
    const a = this.#actual;
    if (!a || !a.enCurso) throw new ErrorProtocolo("sin_concesion", "No hay una concesión abierta para verificar.");
    const d = await this.#cliente.verificar({ concesion: a.concesion, uid: a.uid, sdm });
    if (d.valido === true && typeof d.uid === "string" && Number.isInteger(d.contador)) {
      a.sdm = sdm;
      return { valido: true, uid: aBytes(d.uid), contador: d.contador, motivo: null };
    }
    return { valido: false, motivo: typeof d.motivo === "string" ? d.motivo : "no_valido" };
  }

  /** Activa la etiqueta en el servidor con el último mensaje verificado. Devuelve el estado que le dio el servidor. */
  async cerrar() {
    const a = this.#actual;
    if (!a || !a.enCurso) throw new ErrorProtocolo("sin_concesion", "No hay una concesión abierta para cerrar.");
    if (!a.sdm) throw new ErrorProtocolo("sin_mensaje", "No hay ninguna lectura verificada de la etiqueta con la que activarla.");
    const d = await this.#cliente.cerrar({ concesion: a.concesion, uid: a.uid, sdm: a.sdm });
    if (d.estado !== "activa" && d.estado !== "reserva") throw new ErrorServidor("respuesta_no_valida", "El servidor contestó con un estado que esta herramienta no entiende.");
    a.enCurso = false;
    const r = { estado: d.estado, contador: d.contador, concesion: a.concesion };
    this.limpiar();
    return r;
  }

  /** Da por abandonada la concesión abierta, si la hay, y borra las claves de la memoria. Nunca lanza. */
  async anular(motivo = "abandono") {
    const a = this.#actual;
    if (a?.enCurso) {
      a.enCurso = false;
      await this.#cliente.anular({ concesion: a.concesion, motivo }).catch(() => {});
    }
    this.limpiar();
  }

  /** Pone a cero las claves guardadas y olvida la concesión. */
  limpiar() {
    if (this.#actual) for (const lista of this.#actual.claves.values()) for (const k of lista) k.fill(0);
    this.#actual = null;
  }

  toJSON() {
    return { fuente: "servidor", concesion: this.#actual ? "abierta" : "ninguna" };
  }

  toString() {
    return "FuenteRemota";
  }

  [Symbol.for("nodejs.util.inspect.custom")]() {
    return "FuenteRemota { … }";
  }
}
