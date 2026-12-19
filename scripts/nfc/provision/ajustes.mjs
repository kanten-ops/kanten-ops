// Ajustes del fichero NDEF (02h) de la NTAG 424 DNA: derechos de acceso y Secure Dynamic Messaging, tal como los envía ChangeFileSettings y
// los devuelve GetFileSettings (hoja técnica NT4H2421Gx, secciones 10.7.1 y 10.7.2, y AN12196, sección 5.9).
//
// Configuración de OpskrOn (esquema ops-sdm-v1):
//   * El fichero NDEF se lee sin autenticar (Read = Eh) para que cualquier teléfono abra la URL; se escribe solo con la clave 0 (ReadWrite = 0,
//     Write = Fh, Change = 0). Comunicación en claro.
//   * SDM activado con PICCData cifrado: la clave de metadatos es la 1 (SDMMetaRead = 1) y contiene el UID y el contador de lecturas (bits 7 y 6
//     de SDMOptions), codificados en ASCII (bit 0). El MAC lo calcula la clave 2 (SDMFileRead = 2) sobre una entrada vacía: el desplazamiento de
//     entrada del MAC es igual al del MAC. El contador no se puede leer por GetFileCounters (SDMCtrRet = Fh).
// Las derivaciones de las claves 1 y 2 son las de supabase/functions/_shared/sdm.ts (kMeta y kPlaca).

export const FICHERO_NDEF = 0x02;
export const CLAVE_META = 1;
export const CLAVE_MAC = 2;

/**
 * Descriptor de la configuración que esta herramienta sabe aplicar (esquema ops-sdm-v1), en el formato con que el servidor describe la suya
 * (dispositivos.provision_ajustes). Con --remoto la herramienta compara los dos y se detiene si no coinciden: así una herramienta antigua no
 * graba una configuración que el servidor ya no verifica. Los valores salen de las constantes de este archivo.
 */
export const DESCRIPTOR_SDM = Object.freeze({
  esquema: "ops-sdm-v1",
  fichero_ndef: FICHERO_NDEF,
  comunicacion: "claro",
  lectura: "libre",
  escritura: "clave_0",
  cambio: "clave_0",
  picc: Object.freeze({ clave: CLAVE_META, cifrado: true, uid: true, contador: true, ascii: true }),
  mac: Object.freeze({ clave: CLAVE_MAC, entrada: "vacia" }),
  contador_de_lectura: "sin_acceso",
  claves: 5,
  version_de_clave: "epoca",
});

const canonico = (v) => (v !== null && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonico(v[k])}`).join(",")}}` : JSON.stringify(v));

/** True si el descriptor que da el servidor es exactamente el que esta herramienta aplica. */
export const ajustesCompatibles = (descriptor) => descriptor !== null && typeof descriptor === "object" && canonico(descriptor) === canonico(DESCRIPTOR_SDM);

const u24 = (n) => {
  if (!Number.isInteger(n) || n < 0 || n > 0xffffff) throw new RangeError(`Desplazamiento fuera de rango: ${n}`);
  return [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff];
};

/** Bytes de datos de ChangeFileSettings para el fichero NDEF con SDM. Son 15 bytes antes del relleno. */
export function ajustesNdefSdm({ offPicc, offEntradaMac, offMac }) {
  if (offEntradaMac > offMac) throw new RangeError("El desplazamiento de entrada del MAC no puede pasar al del MAC");
  const opcionFichero = 0x40; // bit 6: SDM activado; bits 1..0 = 00: comunicación en claro
  const derechos = [(0x0 << 4) | 0x0, (0xe << 4) | 0xf]; // [ReadWrite=0, Change=0] y [Read=E (libre), Write=F (sin acceso)]
  const opcionesSdm = 0x80 | 0x40 | 0x01; // UID y contador dentro de PICCData, codificación ASCII
  const derechosSdm = [0xf0 | 0xf, (CLAVE_META << 4) | CLAVE_MAC]; // [RFU=F, CtrRet=F] y [MetaRead=1, FileRead=2]
  return Uint8Array.from([opcionFichero, ...derechos, opcionesSdm, ...derechosSdm, ...u24(offPicc), ...u24(offEntradaMac), ...u24(offMac)]);
}

const nombreDeAcceso = (n) => (n === 0xe ? "libre" : n === 0xf ? "sin acceso" : `clave ${n}`);

/** Decodifica la respuesta de GetFileSettings (sin el MAC). Lanza si el formato no es el esperado. */
export function decodificarAjustes(b) {
  if (b.length < 7) throw new RangeError("GetFileSettings: respuesta demasiado corta");
  const tipo = b[0];
  const opcion = b[1];
  const lecturaEscrituraCambio = b[2];
  const lecturaEscritura = b[3];
  const modo = ["claro", "mac", "claro", "completo"][opcion & 0b11];
  const sdmActivo = (opcion & 0x40) !== 0;
  const salida = {
    tipo,
    modoComunicacion: modo,
    derechos: {
      lectura: lecturaEscritura >> 4,
      escritura: lecturaEscritura & 0xf,
      lecturaEscritura: lecturaEscrituraCambio >> 4,
      cambio: lecturaEscrituraCambio & 0xf,
    },
    tamano: b[4] | (b[5] << 8) | (b[6] << 16),
    sdm: null,
  };
  if (!sdmActivo) return salida;
  let p = 7;
  const necesita = (n) => {
    if (p + n > b.length) throw new RangeError("GetFileSettings: faltan bytes de la configuración SDM");
  };
  necesita(3);
  const opciones = b[p++];
  const ctrRet = b[p++] & 0x0f;
  const metaFichero = b[p++];
  const metaLectura = metaFichero >> 4;
  const lecturaFichero = metaFichero & 0x0f;
  const leer24 = () => {
    necesita(3);
    const v = b[p] | (b[p + 1] << 8) | (b[p + 2] << 16);
    p += 3;
    return v;
  };
  const sdm = { uidEnPicc: (opciones & 0x80) !== 0, contadorEnPicc: (opciones & 0x40) !== 0, limite: (opciones & 0x20) !== 0, ascii: (opciones & 0x01) !== 0, ctrRet, metaLectura, lecturaFichero };
  if (metaLectura <= 4) sdm.offPicc = leer24();
  if (lecturaFichero <= 4) {
    sdm.offEntradaMac = leer24();
    if (opciones & 0x10) {
      sdm.offCifrado = leer24();
      sdm.largoCifrado = leer24();
    }
    sdm.offMac = leer24();
  }
  if (opciones & 0x20) sdm.limiteLecturas = leer24();
  if (p !== b.length) throw new RangeError("GetFileSettings: bytes sobrantes tras la configuración SDM");
  salida.sdm = sdm;
  return salida;
}

/**
 * Compara los ajustes leídos con los que debe tener un fichero provisionado. Devuelve la lista de diferencias en español: vacía si coincide.
 * `esperado` son los desplazamientos con los que se configuró.
 */
export function diferenciasDeAjustes(leidos, esperado) {
  const d = [];
  if (leidos.modoComunicacion !== "claro") d.push(`el fichero NDEF no está en comunicación en claro (${leidos.modoComunicacion})`);
  const r = leidos.derechos;
  if (r.lectura !== 0xe) d.push(`la lectura del fichero NDEF es «${nombreDeAcceso(r.lectura)}» y debería ser libre`);
  if (r.lecturaEscritura !== 0) d.push(`la lectura y escritura del fichero NDEF es «${nombreDeAcceso(r.lecturaEscritura)}» y debería ser la clave 0`);
  if (r.escritura !== 0xf) d.push(`la escritura sola del fichero NDEF es «${nombreDeAcceso(r.escritura)}» y debería ser sin acceso`);
  if (r.cambio !== 0) d.push(`el cambio de ajustes es «${nombreDeAcceso(r.cambio)}» y debería ser la clave 0`);
  const s = leidos.sdm;
  if (!s) {
    d.push("el mensaje dinámico (SDM) no está activado");
    return d;
  }
  if (!s.uidEnPicc || !s.contadorEnPicc) d.push("el mensaje dinámico no lleva el UID y el contador");
  if (!s.ascii) d.push("el mensaje dinámico no está en ASCII");
  if (s.metaLectura !== CLAVE_META) d.push(`PICCData se cifra con la clave ${s.metaLectura} y debería ser la ${CLAVE_META}`);
  if (s.lecturaFichero !== CLAVE_MAC) d.push(`el MAC se calcula con la clave ${s.lecturaFichero} y debería ser la ${CLAVE_MAC}`);
  if (s.offPicc !== esperado.offPicc) d.push(`PICCData está en el byte ${s.offPicc} y debería estar en el ${esperado.offPicc}`);
  if (s.offMac !== esperado.offMac) d.push(`el MAC está en el byte ${s.offMac} y debería estar en el ${esperado.offMac}`);
  if (s.offEntradaMac !== esperado.offEntradaMac) d.push(`la entrada del MAC empieza en el byte ${s.offEntradaMac} y debería empezar en el ${esperado.offEntradaMac}`);
  if (s.limite) d.push("el mensaje dinámico tiene un límite de lecturas activado");
  return d;
}
