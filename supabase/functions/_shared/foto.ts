// Lógica de la función de borde «fichaje-foto»: recibe los bytes de una foto o firma de fichaje, calcula
// su SHA-256 EN EL SERVIDOR, lo registra con la función de la base (api.foto_registrar_subida, que
// comprueba que quien sube es de esa sede) y solo entonces guarda el objeto en Storage. Así api.fichar
// solo acepta evidencia cuya huella el servidor ha visto con sus bytes (D-FICH-13). También borra de
// Storage las fotos vencidas que la base puso en cola (purga programada, D-FICH-15).
// Dependencias inyectadas para probarla con node --test sin Deno.

export interface DepsFoto {
  rpc(nombre: string, args: Record<string, unknown>): Promise<unknown>;
  subir(ruta: string, bytes: Uint8Array, tipoContenido: string): Promise<void>;
  borrar(ruta: string): Promise<void>;
}
export interface Respuesta { estado: number; cuerpo: Record<string, unknown> }

const MAX_FOTO = 2_000_000;
const MAX_FIRMA = 200_000;
const RUTA = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}(\.firma\.png|\.jpg)$/;

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
  return Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
}

const esJpeg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
const esPng = (b: Uint8Array) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

export async function subirEvidencia(d: DepsFoto, usuario: string, ruta: string, bytes: Uint8Array, sha256Declarado?: string): Promise<Respuesta> {
  if (!RUTA.test(ruta)) return { estado: 400, cuerpo: { error: "Ruta no válida" } };
  const firma = ruta.endsWith(".firma.png");
  if (bytes.length === 0 || bytes.length > (firma ? MAX_FIRMA : MAX_FOTO)) return { estado: 413, cuerpo: { error: "Tamaño no válido" } };
  if (firma ? !esPng(bytes) : !esJpeg(bytes)) return { estado: 415, cuerpo: { error: firma ? "La firma debe ser PNG" : "La foto debe ser JPEG" } };
  const sha = await sha256Hex(bytes);
  if (sha256Declarado && sha256Declarado !== sha) return { estado: 422, cuerpo: { error: "La huella declarada no coincide con los bytes recibidos", sha256: sha } };
  try {
    await d.rpc("foto_registrar_subida", { p_usuario: usuario, p_ruta: ruta, p_sha256: sha, p_bytes: bytes.length });
    await d.subir(ruta, bytes, firma ? "image/png" : "image/jpeg");
  } catch (e) {
    const m = e instanceof Error ? e.message : "Error";
    return { estado: /permiso/i.test(m) ? 403 : /distinto/i.test(m) ? 409 : 400, cuerpo: { error: m } };
  }
  return { estado: 200, cuerpo: { ruta, sha256: sha, bytes: bytes.length } };
}

/** Borra de Storage lo que la base marcó como vencido y confirma cada borrado. */
export async function purgar(d: DepsFoto): Promise<Respuesta> {
  const lista = (await d.rpc("foto_purga_pendientes", {})) as { tenant_id: string; event_id: string; ruta: string }[];
  let borradas = 0;
  const fallos: string[] = [];
  for (const x of lista) {
    try {
      await d.borrar(x.ruta);
      await d.rpc("foto_purga_confirmar", { p_tenant: x.tenant_id, p_event: x.event_id });
      borradas++;
    } catch (e) {
      fallos.push(`${x.ruta}: ${e instanceof Error ? e.message : "error"}`);
    }
  }
  return { estado: fallos.length ? 207 : 200, cuerpo: { borradas, pendientes: lista.length - borradas, fallos } };
}
