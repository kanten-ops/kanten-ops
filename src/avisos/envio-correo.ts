// Correo y avisos. OpskrOn no conecta ningún servidor de correo: cada empresa guarda los datos de su
// propio servidor o proveedor (api.guardar_correo) y los avisos solo se ENCOLAN (api.encolar_aviso).
// El envío real vive detrás de la interfaz EnvioCorreo: cuando una empresa lo pida se escribe otra
// implementación (por ejemplo, un proveedor de correo transaccional o su SMTP) que lea la cola con la
// clave de servicio y la contraseña desde el secreto referenciado, sin cambiar a quien llama.

export interface AvisoCorreo {
  destinatario: string;
  asunto: string;
  cuerpo: string;
  plantilla?: string | null;
}

export interface ResultadoEnvio {
  /** Hoy siempre «en_cola»: ninguna implementación incluida envía correo. */
  estado: "en_cola";
  id: string;
}

export interface EnvioCorreo {
  enviar(aviso: AvisoCorreo): Promise<ResultadoEnvio>;
}

/** Implementación de hoy: deja el aviso en la cola de la empresa y nada más. */
export class EnvioSoloCola implements EnvioCorreo {
  private readonly encolar: (a: AvisoCorreo) => Promise<string>;
  constructor(encolar: (a: AvisoCorreo) => Promise<string>) {
    this.encolar = encolar;
  }
  async enviar(aviso: AvisoCorreo): Promise<ResultadoEnvio> {
    const errores = validarAviso(aviso);
    if (errores.length) throw new Error(errores[0]);
    return { estado: "en_cola", id: await this.encolar(aviso) };
  }
}

const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function validarAviso(a: AvisoCorreo): string[] {
  const e: string[] = [];
  if (!CORREO.test(a.destinatario)) e.push("El destinatario no es una dirección de correo.");
  if (a.asunto.trim().length === 0 || a.asunto.length > 200) e.push("El asunto debe tener entre 1 y 200 caracteres.");
  if (a.cuerpo.length === 0 || a.cuerpo.length > 20000) e.push("El cuerpo debe tener entre 1 y 20000 caracteres.");
  return e;
}

export interface ConfigCorreo {
  proveedor: "smtp" | "api_proveedor";
  host: string;
  puerto: number;
  seguridad: "tls" | "starttls" | "ninguna";
  usuario: string;
  remitente_nombre: string;
  remitente_email: string;
  /** Nombre del secreto que guarda la contraseña o la clave. Nunca la contraseña. */
  secreto_ref: string;
  activo: boolean;
}

export const CONFIG_VACIA: ConfigCorreo = {
  proveedor: "smtp", host: "", puerto: 587, seguridad: "starttls", usuario: "", remitente_nombre: "", remitente_email: "",
  secreto_ref: "", activo: false,
};

const HOST = /^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/;
const SECRETO = /^[A-Za-z0-9_./:-]{3,120}$/;

export function validarConfigCorreo(c: ConfigCorreo): string[] {
  const e: string[] = [];
  if (!HOST.test(c.host)) e.push("El servidor debe ser un nombre de host, por ejemplo smtp.miempresa.com.");
  if (!Number.isInteger(c.puerto) || c.puerto < 1 || c.puerto > 65535) e.push("El puerto debe estar entre 1 y 65535.");
  if (c.usuario.trim().length === 0) e.push("Indica el usuario.");
  if (!CORREO.test(c.remitente_email)) e.push("El remitente debe ser una dirección de correo.");
  if (!SECRETO.test(c.secreto_ref)) {
    e.push("La referencia al secreto es un nombre (letras, números, _ . / : -), no una contraseña. La contraseña se guarda en el almacén de secretos, no aquí.");
  } else if (c.secreto_ref === c.usuario || c.secreto_ref === c.remitente_email) {
    e.push("La referencia al secreto no puede ser el usuario.");
  }
  return e;
}
