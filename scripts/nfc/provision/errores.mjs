// Errores de la herramienta de provisión. Cada uno lleva un código estable (para el registro y las pruebas), un mensaje en español pensado para
// quien instala sin conocimientos previos y el código de salida del programa. Ningún mensaje incluye claves ni APDU: la traza de una alta de
// fábrica permitiría recuperar las claves nuevas, porque esa sesión se cifra con la clave de fábrica, que es pública.

export const SALIDA = Object.freeze({
  OK: 0,
  USO: 1,
  ETIQUETA: 2,
  LECTOR: 3,
  RETIRADA: 4,
  PROTOCOLO: 5,
  SERVIDOR: 6,
});

export class ErrorProvision extends Error {
  /** @param {string} codigo @param {string} mensaje @param {number} salida @param {{ causa?: unknown, detalle?: Record<string, unknown> }} [extra] */
  constructor(codigo, mensaje, salida, extra = {}) {
    super(mensaje, extra.causa ? { cause: extra.causa } : undefined);
    this.name = new.target.name;
    this.codigo = codigo;
    this.salida = salida;
    this.detalle = extra.detalle ?? {};
  }
}

/** Mal uso del programa o del entorno: argumentos, clave maestra ausente o no válida. */
export class ErrorUso extends ErrorProvision {
  constructor(codigo, mensaje, extra) {
    super(codigo, mensaje, SALIDA.USO, extra);
  }
}

/** La etiqueta no es lo que se esperaba: no es una NTAG 424 DNA o está provisionada con otras claves. */
export class ErrorEtiqueta extends ErrorProvision {
  constructor(codigo, mensaje, extra) {
    super(codigo, mensaje, SALIDA.ETIQUETA, extra);
  }
}

/** Problema con el lector o con el servicio PC/SC del ordenador. */
export class ErrorLector extends ErrorProvision {
  constructor(codigo, mensaje, extra) {
    super(codigo, mensaje, SALIDA.LECTOR, extra);
  }
}

/** La etiqueta se apartó del lector o no llegó a apoyarse. */
export class ErrorEtiquetaRetirada extends ErrorProvision {
  constructor(codigo, mensaje, extra) {
    super(codigo, mensaje, SALIDA.RETIRADA, extra);
  }
}

/** La etiqueta contestó algo que no se esperaba o que no se pudo comprobar. */
export class ErrorProtocolo extends ErrorProvision {
  constructor(codigo, mensaje, extra) {
    super(codigo, mensaje, SALIDA.PROTOCOLO, extra);
  }
}

/** El servidor de OpskrOn no atiende la orden: no hay conexión, la sesión no vale, la cuenta no tiene permiso o se superó un límite. */
export class ErrorServidor extends ErrorProvision {
  constructor(codigo, mensaje, extra) {
    super(codigo, mensaje, SALIDA.SERVIDOR, extra);
  }
}

const NATIVOS = {
  0x0c: "sin cambios",
  0x0e: "memoria agotada",
  0x1c: "orden no admitida en este estado",
  0x1e: "la etiqueta rechazó la integridad del mensaje (MAC o CRC)",
  0x40: "la clave indicada no existe",
  0x7e: "longitud de la orden errónea",
  0x9d: "permiso denegado: hace falta autenticarse con la clave que corresponde",
  0x9e: "parámetro no válido",
  0xa0: "aplicación no encontrada",
  0xae: "la autenticación falló: la clave no es la de la etiqueta",
  0xbe: "fuera de los límites del fichero",
  0xca: "orden abortada",
  0xcd: "etiqueta desactivada",
  0xee: "error de escritura en la memoria de la etiqueta",
  0xf0: "fichero no encontrado",
};

const ISO = {
  0x6700: "longitud incorrecta",
  0x6982: "condiciones de seguridad no cumplidas",
  0x6985: "condiciones de uso no cumplidas",
  0x6a80: "datos incorrectos",
  0x6a82: "fichero o aplicación no encontrados",
  0x6a86: "parámetros P1 y P2 incorrectos",
  0x6a87: "longitud inconsistente",
  0x6d00: "orden no admitida",
  0x6e00: "clase de orden no admitida",
};

/** Descripción en español de una palabra de estado (SW1 SW2). */
export function describirEstado(sw) {
  const sw1 = sw >> 8;
  const sw2 = sw & 0xff;
  if (sw === 0x9000 || sw === 0x9100) return "correcto";
  if (sw1 === 0x91 && NATIVOS[sw2]) return NATIVOS[sw2];
  if (ISO[sw]) return ISO[sw];
  return "respuesta no reconocida";
}

export const hex16 = (sw) => sw.toString(16).toUpperCase().padStart(4, "0");
