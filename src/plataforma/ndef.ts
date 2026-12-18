// Lectura de registros NDEF tal como los entrega el plugin de NFC (bytes como lista de números). Solo lo que OpskrOn
// necesita: URI («U», la que escribe la herramienta de provisión de la placa NTAG 424 DNA con SDM) y texto («T»).
// Referencias: especificaciones NFC Forum NDEF, RTD-URI y RTD-Text (tabla de prefijos de URI; no se copió código).

const TNF_BIEN_CONOCIDO = 1;
const TNF_URI_ABSOLUTO = 3;

const PREFIJOS_URI = [
  "", "http://www.", "https://www.", "http://", "https://", "tel:", "mailto:", "ftp://anonymous:anonymous@", "ftp://ftp.",
  "ftps://", "sftp://", "smb://", "nfs://", "ftp://", "dav://", "news:", "telnet://", "imap:", "rtsp://", "urn:", "pop:",
  "sip:", "sips:", "tftp:", "btspp://", "btl2cap://", "btgoep://", "tcpobex://", "irdaobex://", "file://", "urn:epc:id:",
  "urn:epc:tag:", "urn:epc:pat:", "urn:epc:raw:", "urn:epc:", "urn:nfc:",
] as const;

export interface RegistroNdefPlano { tnf: number; type: number[]; id?: number[]; payload: number[] }

const aTexto = (bytes: readonly number[], codificacion = "utf-8"): string => new TextDecoder(codificacion).decode(Uint8Array.from(bytes));

/** Texto del registro (la URL completa o el contenido del texto); cadena vacía si el tipo no es de los que OpskrOn lee. */
export function textoDeRegistroNdef(r: RegistroNdefPlano): string {
  if (r.tnf === TNF_URI_ABSOLUTO) return aTexto(r.type);
  if (r.tnf !== TNF_BIEN_CONOCIDO || r.payload.length === 0) return "";
  const tipo = aTexto(r.type);
  if (tipo === "U") {
    const prefijo = PREFIJOS_URI[r.payload[0] ?? 0] ?? "";
    return prefijo + aTexto(r.payload.slice(1));
  }
  if (tipo === "T") {
    const cabecera = r.payload[0] ?? 0;
    const utf16 = (cabecera & 0x80) !== 0;
    const largoIdioma = cabecera & 0x3f;
    return aTexto(r.payload.slice(1 + largoIdioma), utf16 ? "utf-16be" : "utf-8");
  }
  return "";
}
