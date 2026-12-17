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
import type { Recibo } from "./recibo.ts";
import { crearTransporteFetch } from "./transporte.ts";

const META = "app_meta";
const VINCULOS = "fichaje_vinculo";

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
  fichar(datos: DatosEvento, turnoRef: string | null): Promise<Recibo>;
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
  const transporte = crearTransporteFetch({
    url: `${o.urlBase}/rest/v1/rpc/registrar_fichaje`,
    claveApi: o.claveApi,
    token: o.token,
    perfil: "api",
    componerCuerpo: async (ev) => {
      const v = await almacen.obtener<{ turno_ref: string }>(VINCULOS, ev.event_id);
      return { p_contenido: ev.contenido, p_turno_ref: v?.turno_ref ?? null };
    },
  });
  const cola = await ColaEventos.abrir({
    almacen,
    clave: crearClaveWebCrypto(),
    bloqueo: crearBloqueoNavegador(),
    deviceId,
    transporte,
  });
  return {
    cola,
    deviceId,
    async fichar(datos, turnoRef) {
      const recibo = await cola.encolar(datos);
      if (turnoRef) await almacen.poner(VINCULOS, recibo.event_id, { turno_ref: turnoRef });
      return recibo;
    },
  };
}
