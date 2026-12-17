// Cola de fichajes de la persona con sesión. A diferencia de cola-app.ts (la prueba del paso 2, con
// identidades ficticias), aquí cada cuenta tiene su propia base local en este navegador, el trabajador
// es el de su ficha y el transporte es la función api.registrar_fichaje de Supabase, que registra el
// evento en el libro y lo liga al turno. El vínculo con el turno va aparte del contenido del evento
// (cuyo contrato está cerrado) y se guarda en el teléfono con el mismo almacén atómico.
import { crearAlmacenIndexedDb } from "../plataforma/almacen-indexeddb.ts";
import { crearBloqueoNavegador } from "../plataforma/bloqueo.ts";
import { crearClaveWebCrypto } from "../plataforma/clave-webcrypto.ts";
import type { ProveedorAlmacen } from "../plataforma/tipos.ts";
import { ColaEventos } from "./cola-eventos.ts";
import type { DatosEvento } from "./contenido.ts";
import { uuidV4 } from "./identificadores.ts";
import { compromisoPosicion } from "../fichaje/evidencia.ts";
import type { Recibo } from "./recibo.ts";
import { crearTransporteFetch } from "./transporte.ts";

const META = "app_meta";
const VINCULOS = "fichaje_vinculo";
const EVIDENCIA = "fichaje_evidencia";

/**
 * Evidencia de un fichaje que no cabe en el contenido cerrado del evento: posición del instante de
 * fichar, canje de QR, PIN de tableta, prueba de llave y foto. Se guarda cifrada con la misma clave
 * que la cola y se borra en cuanto el servidor contesta (D-FICH-05). El servidor calcula con ella
 * la geocerca y el grado, y no guarda la posición.
 */
export interface EvidenciaLocal {
  posicion?: { lat: number; lon: number; precision_m: number };
  qr_canje?: string;
  pin?: string;
  passkey_prueba?: string;
  /** JPEG en base64 y su huella; se sube a Storage al sincronizar, antes de registrar el fichaje. */
  foto?: { base64: string; sha256: string; bytes: number; ruta: string };
}

const aBase64 = (b: Uint8Array) => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
const desdeBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export interface OpcionesColaFichaje {
  usuario: string;
  /** URL base del proyecto (sin /rest/v1). */
  urlBase: string;
  claveApi: string;
  token: () => Promise<string | null>;
}

export interface ColaFichaje {
  cola: ColaEventos;
  deviceId: string;
  /** Guarda el evento en el teléfono y, si hay turno, el vínculo. No usa la red. */
  fichar(datos: DatosEvento, turnoRef: string | null, evidencia?: EvidenciaLocal, eventId?: string): Promise<Recibo>;
  /** Identificador del evento antes de encolarlo, para que la foto y la posición lo lleven. */
  nuevoEventId(): string;
}

const abiertas = new Map<string, Promise<ColaFichaje>>();

export function abrirColaFichaje(o: OpcionesColaFichaje): Promise<ColaFichaje> {
  let p = abiertas.get(o.usuario);
  if (!p) {
    p = montar(o).catch((e) => {
      abiertas.delete(o.usuario);
      throw e;
    });
    abiertas.set(o.usuario, p);
  }
  return p;
}

async function montar(o: OpcionesColaFichaje): Promise<ColaFichaje> {
  const almacen: ProveedorAlmacen = crearAlmacenIndexedDb({ nombre: `kanten-cola-${o.usuario}` });
  let deviceId = await almacen.obtener<string>(META, "device_id");
  if (!deviceId) {
    deviceId = uuidV4();
    await almacen.poner(META, "device_id", deviceId);
  }
  const clave = crearClaveWebCrypto();
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const leerEvidencia = async (eventId: string): Promise<EvidenciaLocal | null> => {
    const fila = await almacen.obtener<{ sobre: string }>(EVIDENCIA, eventId);
    if (!fila) return null;
    return JSON.parse(dec.decode(await clave.descifrar(desdeBase64(fila.sobre), enc.encode(eventId)))) as EvidenciaLocal;
  };
  // Sube la foto a Storage (si hay y aún no está) y devuelve la evidencia lista para el servidor.
  const subirFoto = async (ev: EvidenciaLocal): Promise<Record<string, unknown>> => {
    const { foto, ...resto } = ev;
    if (!foto) return resto;
    const token = await o.token();
    const r = await fetch(`${o.urlBase}/storage/v1/object/fichaje-fotos/${foto.ruta}`, {
      method: "POST",
      headers: { apikey: o.claveApi, authorization: `Bearer ${token}`, "content-type": "image/jpeg", "x-upsert": "false" },
      body: desdeBase64(foto.base64) as BodyInit,
    });
    // 200 subida; 400/409 «ya existe» tras un reintento: la huella la comprueba quien la mira.
    if (!r.ok && r.status !== 409 && !(r.status === 400 && /exists|Duplicate/i.test(await r.clone().text()))) {
      throw new Error(`No se pudo subir la foto (${r.status})`);
    }
    return { ...resto, foto: { ruta: foto.ruta, sha256: foto.sha256, bytes: foto.bytes } };
  };
  const inner = crearTransporteFetch({
    url: `${o.urlBase}/rest/v1/rpc/fichar`,
    claveApi: o.claveApi,
    token: o.token,
    perfil: "api",
    componerCuerpo: async (ev) => {
      const v = await almacen.obtener<{ turno_ref: string }>(VINCULOS, ev.event_id);
      const e = await leerEvidencia(ev.event_id);
      return { p_contenido: ev.contenido, p_turno_ref: v?.turno_ref ?? null, p_evidencia: e ? await subirFoto(e) : {} };
    },
  });
  // La evidencia (posición, PIN, foto) se borra del teléfono en cuanto el servidor da respuesta definitiva.
  const transporte: typeof inner = {
    async enviar(lote) {
      const rs = await inner.enviar(lote);
      for (const r of rs) if (r.resultado !== "reintentar") await almacen.borrar(EVIDENCIA, r.event_id);
      return rs;
    },
  };
  const cola = await ColaEventos.abrir({
    almacen,
    clave,
    bloqueo: crearBloqueoNavegador(),
    deviceId,
    transporte,
  });
  return {
    cola,
    deviceId,
    nuevoEventId: () => uuidV4(),
    async fichar(datos, turnoRef, evidencia, eventId) {
      // El compromiso de la posición (pos_commit) entra en el evento firmado: ata la posición que luego
      // llega aparte al evento que ya no se puede cambiar.
      const pos = evidencia?.posicion;
      const recibo = await cola.encolar(datos, {
        eventId,
        derivar: pos ? async (id) => ({ pos_commit: await compromisoPosicion(id, pos.lat, pos.lon, pos.precision_m), precision_m: pos.precision_m }) : undefined,
      });
      if (turnoRef) await almacen.poner(VINCULOS, recibo.event_id, { turno_ref: turnoRef });
      if (evidencia && Object.keys(evidencia).length > 0) {
        const sobre = await clave.cifrar(enc.encode(JSON.stringify(evidencia)), enc.encode(recibo.event_id));
        await almacen.poner(EVIDENCIA, recibo.event_id, { sobre: aBase64(sobre) });
      }
      return recibo;
    },
  };
}
