// Verificación de la firma de los webhooks de Stripe (cabecera Stripe-Signature) con WebCrypto.
// Esquema (documentación de Stripe, «Verify webhook signatures manually»): la cabecera es
// «t=<segundos>,v1=<hex>,v1=<hex>,v0=<hex>»; la firma esperada es HMAC-SHA256 en hexadecimal de
// «<t>.<cuerpo exacto recibido>» con el secreto del endpoint (la cadena completa «whsec_...»).
// Se acepta si alguna de las firmas v1 coincide y el instante está dentro de la tolerancia.
// Las entradas v0 (solo cuentas de pruebas antiguas) se ignoran, como pide la documentación.

export type MotivoFirma = 'cabecera_ausente' | 'cabecera_mal_formada' | 'fuera_de_tolerancia' | 'no_coincide';

export class ErrorFirma extends Error {
  motivo: MotivoFirma;
  constructor(motivo: MotivoFirma, message: string) {
    super(message);
    this.name = 'ErrorFirma';
    this.motivo = motivo;
  }
}

const UTF8 = new TextEncoder();
export const TOLERANCIA_SEGUNDOS = 300;

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacHex(secreto: string, mensaje: string): Promise<string> {
  const clave = await crypto.subtle.importKey('raw', UTF8.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', clave, UTF8.encode(mensaje)));
}

// Comparación sin cortocircuito: no revela por el tiempo cuántos caracteres coinciden.
function igualesEnTiempoConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Cabecera Stripe-Signature para un cuerpo, como la firmaría Stripe. La usan las pruebas y el simulador local. */
export async function firmarCuerpo(cuerpo: string, secreto: string, t: number): Promise<string> {
  return `t=${t},v1=${await hmacHex(secreto, `${t}.${cuerpo}`)}`;
}

export async function verificarFirma(
  cuerpo: string, cabecera: string | null | undefined, secreto: string,
  ahora: number = Math.floor(Date.now() / 1000), tolerancia: number = TOLERANCIA_SEGUNDOS,
): Promise<void> {
  if (!cabecera) throw new ErrorFirma('cabecera_ausente', 'Falta la cabecera Stripe-Signature');
  let t: number | null = null;
  const firmas: string[] = [];
  for (const parte of cabecera.split(',')) {
    const i = parte.indexOf('=');
    if (i < 1) continue;
    const k = parte.slice(0, i).trim();
    const v = parte.slice(i + 1).trim();
    if (k === 't' && /^[0-9]{1,12}$/.test(v)) t = Number(v);
    else if (k === 'v1' && /^[0-9a-f]{64}$/.test(v)) firmas.push(v);
  }
  if (t === null || firmas.length === 0) throw new ErrorFirma('cabecera_mal_formada', 'Cabecera Stripe-Signature mal formada');
  if (Math.abs(ahora - t) > tolerancia) throw new ErrorFirma('fuera_de_tolerancia', 'La firma está fuera del margen de tiempo admitido');
  const esperada = await hmacHex(secreto, `${t}.${cuerpo}`);
  if (!firmas.some((f) => igualesEnTiempoConstante(f, esperada))) throw new ErrorFirma('no_coincide', 'La firma no coincide');
}
