// Apertura de los almacenes sin red de una cuenta: una base local cifrada por cuenta y navegador, con
// la clave WebCrypto no exportable que ya usa la cola de fichajes.
import { crearAlmacenIndexedDb } from "../plataforma/almacen-indexeddb.ts";
import { crearClaveWebCrypto } from "../plataforma/clave-webcrypto.ts";
import type { ProveedorAlmacen, ProveedorClave } from "../plataforma/tipos.ts";
import type { ClienteKanten } from "../lib/supabase.ts";
import { crearEnviador } from "./envio.ts";
import { AlmacenInstantaneas } from "./instantanea.ts";
import { ColaMutaciones } from "./mutaciones.ts";

export interface SinRed {
  instantaneas: AlmacenInstantaneas;
  mutaciones: ColaMutaciones;
}

const CLAVE_ULTIMO = "kanten.sinred.ultimo-usuario";
const abiertos = new Map<string, Promise<SinRed>>();
let claveUnica: ProveedorClave | undefined;

/** Último usuario con datos locales: lo único que se guarda sin cifrar (un identificador sin significado). */
export function ultimoUsuario(): string | null {
  try { return localStorage.getItem(CLAVE_ULTIMO); } catch { return null; }
}
export function recordarUsuario(usuario: string | null): void {
  try { if (usuario) localStorage.setItem(CLAVE_ULTIMO, usuario); else localStorage.removeItem(CLAVE_ULTIMO); } catch { /* sin almacenamiento */ }
}

export function abrirSinRed(usuario: string, cliente: Pick<ClienteKanten, "rpc">, almacen?: ProveedorAlmacen, clave?: ProveedorClave): Promise<SinRed> {
  let p = abiertos.get(usuario);
  if (!p) {
    p = (async () => {
      const a = almacen ?? crearAlmacenIndexedDb({ nombre: `kanten-sinred-${usuario}` });
      const k = clave ?? (claveUnica ??= crearClaveWebCrypto());
      return { instantaneas: new AlmacenInstantaneas(a, k), mutaciones: await ColaMutaciones.abrir({ almacen: a, clave: k, enviador: crearEnviador(cliente) }) };
    })().catch((e) => { abiertos.delete(usuario); throw e; });
    abiertos.set(usuario, p);
  }
  return p;
}
