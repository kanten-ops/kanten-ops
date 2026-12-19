// Lectores PC/SC reales con la biblioteca @pokusew/pcsclite (licencia ISC, leída en node_modules/@pokusew/pcsclite/LICENSE.md): enlaza con
// pcsc-lite en Linux y macOS y con el servicio de tarjetas inteligentes de Windows. La biblioteca es un módulo nativo: se instala aparte en
// scripts/nfc/provision (npm install) para que el proyecto principal no dependa de un compilador ni de pcsc-lite. Si no está, la herramienta lo
// dice y sigue funcionando en modo simulado.
//
// No se probó con un lector físico (ACR1552U, µFR Nano): se probó con pcscd y un lector virtual (scripts/nfc/provision/puente-vpcd.mjs), que
// ejercita esta misma capa, el servicio PC/SC y el enlace nativo, pero no la radio ni los controladores de cada fabricante.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { u8 } from "./ev2.mjs";
import { ErrorEtiquetaRetirada, ErrorLector } from "./errores.mjs";

const LONGITUD_MAXIMA_RESPUESTA = 262; // 256 datos, SW1 y SW2, con margen

const TEXTO = {
  retirada:
    "La etiqueta se apartó del lector o dejó de responder a mitad de la operación. Vuelve a apoyarla, bien centrada y sin moverla, y la herramienta continuará donde se quedó.",
  enUso: "Otro programa está usando el lector o la etiqueta. Cierra las demás aplicaciones de tarjetas (lectores de DNI, gestores de tarjetas) e inténtalo de nuevo.",
  servicio:
    "No se encuentra el servicio de tarjetas inteligentes (PC/SC) del ordenador. En Linux instala y arranca pcscd (paquete pcscd); en Windows arranca el servicio «Tarjeta inteligente»; en macOS viene incluido.",
  sinLectores: "El sistema no ve ningún lector. Conecta el lector USB y espera unos segundos.",
  permiso: "El servicio de tarjetas rechazó el acceso de este usuario. En Linux prueba a ejecutar desde una sesión con permiso para pcscd o revisa la regla de polkit de pcsc-lite.",
  tiempo: "El lector no respondió a tiempo. Desconecta y vuelve a conectar el lector y repite.",
};

/** Traduce un error de la biblioteca PC/SC a un error de la herramienta. */
export function traducirErrorPcsc(err) {
  const mensaje = String(err?.message ?? err);
  const m = /0x8010([0-9a-f]{4})/i.exec(mensaje);
  const codigo = m ? parseInt(m[1], 16) : null;
  const tiene = (...p) => p.some((x) => mensaje.toLowerCase().includes(x));
  if (codigo === 0x0069 || codigo === 0x0068 || codigo === 0x000c || codigo === 0x0066 || codigo === 0x0067 || tiene("card was removed", "card was reset", "no smart card", "card is unresponsive", "card is unpowered")) {
    return new ErrorEtiquetaRetirada("etiqueta_retirada", TEXTO.retirada, { causa: err });
  }
  if (codigo === 0x000b || tiene("sharing violation")) return new ErrorLector("lector_en_uso", TEXTO.enUso, { causa: err });
  if (codigo === 0x001d || codigo === 0x001e || tiene("service not available", "service was stopped")) return new ErrorLector("pcsc_no_disponible", TEXTO.servicio, { causa: err });
  if (codigo === 0x002e || tiene("no readers available")) return new ErrorLector("sin_lector", TEXTO.sinLectores, { causa: err });
  if (codigo === 0x006a || codigo === 0x0027 || tiene("access denied")) return new ErrorLector("pcsc_sin_permiso", TEXTO.permiso, { causa: err });
  if (codigo === 0x000a || tiene("timeout", "timed out")) return new ErrorLector("tiempo_agotado", TEXTO.tiempo, { causa: err });
  if (tiene("reader unavailable", "reader was removed", "unknown reader")) return new ErrorLector("lector_desconectado", "Se desconectó el lector. Vuelve a conectarlo y repite.", { causa: err });
  return new ErrorLector("pcsc_error", `Error del lector PC/SC${codigo === null ? "" : ` (0x8010${m[1].toUpperCase()})`}: ${mensaje.replace(/\(0x[0-9a-f]+\)/i, "").trim()}`, { causa: err });
}

/** Carga el módulo nativo. Lanza ErrorLector con instrucciones si no está instalado. */
export function cargarBibliotecaPcsc() {
  const require = createRequire(import.meta.url);
  try {
    return require("@pokusew/pcsclite");
  } catch (e) {
    if (e?.code === "MODULE_NOT_FOUND") {
      throw new ErrorLector(
        "pcsc_sin_biblioteca",
        "Falta la biblioteca de lectores PC/SC. En la carpeta scripts/nfc/provision ejecuta «npm install» (necesita un compilador de C++ y, en Linux, los paquetes libpcsclite-dev y pcscd). Mientras tanto puedes practicar con --simulado.",
        { causa: e },
      );
    }
    throw new ErrorLector("pcsc_biblioteca_no_carga", `La biblioteca de lectores PC/SC está instalada pero no se pudo cargar: ${e?.message ?? e}. Reinstálala con «npm install» en scripts/nfc/provision.`, { causa: e });
  }
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// Sin el servicio de tarjetas en marcha, el enlace nativo se queda dando vueltas en un bucle que acapara el proceso (se comprobó con pcsc-lite
// 2.0.3: ni siquiera dispara un temporizador). Por eso, antes de abrirlo en este proceso, se hace una sonda breve en otro con un límite de tiempo.
const SONDA = `let p; try { p = require("@pokusew/pcsclite")(); } catch (e) { process.exit(e && e.code === "MODULE_NOT_FOUND" ? 4 : 3); }
p.on("error", () => process.exit(3)); setTimeout(() => process.exit(0), 400);`;

/** Comprueba que hay un servicio PC/SC con el que hablar. Lanza ErrorLector si falta o no responde. */
export function comprobarServicioPcsc() {
  if (process.platform === "linux") {
    const sockets = [process.env.PCSCLITE_CSOCK_NAME, "/run/pcscd/pcscd.comm", "/var/run/pcscd/pcscd.comm"].filter(Boolean);
    if (!sockets.some((s) => existsSync(s))) throw new ErrorLector("pcsc_no_disponible", TEXTO.servicio);
  }
  const r = spawnSync(process.execPath, ["--no-warnings", "-e", SONDA], { cwd: dirname(fileURLToPath(import.meta.url)), timeout: 5000, encoding: "utf8" });
  if (r.error || r.signal || r.status === null) throw new ErrorLector("pcsc_no_disponible", TEXTO.servicio, { causa: r.error });
  if (r.status === 3) throw new ErrorLector("pcsc_no_disponible", TEXTO.servicio);
  // El estado 4 (módulo ausente) se deja a cargarBibliotecaPcsc, que explica cómo instalarlo.
}

class TarjetaPcsc {
  constructor(lector, protocolo, atr) {
    this.lector = lector;
    this.protocolo = protocolo;
    this.atr = atr;
  }

  transmitir(apdu) {
    const { reader } = this.lector;
    if (this.lector.desaparecido) return Promise.reject(new ErrorLector("lector_desconectado", "Se desconectó el lector. Vuelve a conectarlo y repite."));
    return new Promise((resolve, reject) => {
      reader.transmit(Buffer.from(apdu), LONGITUD_MAXIMA_RESPUESTA, this.protocolo, (err, respuesta) => {
        if (err) reject(traducirErrorPcsc(err));
        else resolve(u8(respuesta));
      });
    });
  }

  desconectar() {
    const { reader } = this.lector;
    return new Promise((resolve) => reader.disconnect(reader.SCARD_LEAVE_CARD, () => resolve()));
  }
}

class LectorPcsc {
  constructor(reader) {
    this.reader = reader;
    this.nombre = reader.name;
    this.estado = reader.state ?? 0;
    this.atr = null;
    this.desaparecido = false;
    reader.on("status", (st) => {
      this.estado = st.state;
      this.atr = st.atr ?? null;
    });
    reader.on("end", () => {
      this.desaparecido = true;
    });
    reader.on("error", () => {}); // los errores de estado se ven al transmitir; sin manejador, Node cerraría el proceso
  }

  async hayEtiqueta() {
    return !this.desaparecido && (this.estado & this.reader.SCARD_STATE_PRESENT) !== 0;
  }

  async #esperarA(condicion, ms) {
    const limite = Date.now() + ms;
    for (;;) {
      if (this.desaparecido) throw new ErrorLector("lector_desconectado", "Se desconectó el lector. Vuelve a conectarlo y repite.");
      if (await condicion()) return true;
      if (Date.now() >= limite) return false;
      await dormir(100);
    }
  }

  esperarEtiqueta(ms) {
    return this.#esperarA(() => this.hayEtiqueta(), ms);
  }

  esperarRetirada(ms) {
    return this.#esperarA(async () => !(await this.hayEtiqueta()), ms);
  }

  async conectar() {
    const { reader } = this;
    // La biblioteca no vuelve a conectar si cree que ya lo está (por ejemplo tras apartar la etiqueta a mitad de una orden): primero se suelta.
    if (reader.connected) await new Promise((resolve) => reader.disconnect(reader.SCARD_LEAVE_CARD, () => resolve()));
    return new Promise((resolve, reject) => {
      reader.connect({ share_mode: reader.SCARD_SHARE_SHARED }, (err, protocolo) => {
        if (err) reject(traducirErrorPcsc(err));
        else if (!Number.isInteger(protocolo)) reject(new ErrorLector("pcsc_error", "El lector no indicó el protocolo de la etiqueta. Retira la etiqueta, apóyala de nuevo y repite."));
        else resolve(new TarjetaPcsc(this, protocolo, this.atr ?? new Uint8Array(0)));
      });
    });
  }
}

/**
 * Abre el servicio PC/SC y espera `esperaMs` a que la biblioteca anuncie los lectores conectados.
 * @param {{ cargar?: () => Function, esperaMs?: number, comprobarServicio?: () => void }} [o] `cargar` y `comprobarServicio` permiten sustituir la
 * biblioteca y la sonda en las pruebas.
 */
export async function abrirSistemaPcsc({ cargar = cargarBibliotecaPcsc, esperaMs = 700, comprobarServicio = comprobarServicioPcsc } = {}) {
  const pcsclite = cargar();
  comprobarServicio();
  let pcsc;
  try {
    pcsc = pcsclite();
  } catch (e) {
    throw traducirErrorPcsc(e);
  }
  const lectores = new Map();
  let fallo = null;
  pcsc.on("reader", (reader) => {
    const lector = new LectorPcsc(reader);
    lectores.set(reader.name, lector);
    reader.on("end", () => lectores.delete(reader.name));
  });
  pcsc.on("error", (e) => {
    fallo = e;
  });
  await dormir(esperaMs);
  if (fallo && lectores.size === 0) {
    pcsc.close();
    throw traducirErrorPcsc(fallo);
  }
  return {
    async listar() {
      return [...lectores.values()];
    },
    async cerrar() {
      pcsc.close();
    },
  };
}
