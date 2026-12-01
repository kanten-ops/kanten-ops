// Montaje de la cola en la app (contenedor de Capacitor y navegador). Paso 2: almacén IndexedDB con
// Dexie y clave WebCrypto en los dos canales. En el contenedor se sustituirá por SQLite cifrado con
// la clave en Keychain o Keystore cuando se instale el plugin (hueco en src/plataforma/almacen-sql.ts).
//
// Datos ficticios: el dispositivo y el trabajador son identificadores aleatorios de prueba creados
// en este teléfono. No hay identidad real de dispositivo hasta la 1.3.
import { crearAlmacenIndexedDb } from "../plataforma/almacen-indexeddb.ts";
import { crearBloqueoNavegador } from "../plataforma/bloqueo.ts";
import { crearClaveWebCrypto } from "../plataforma/clave-webcrypto.ts";
import type { ProveedorAlmacen } from "../plataforma/tipos.ts";
import { ColaEventos } from "./cola-eventos.ts";
import { uuidV4 } from "./identificadores.ts";
import { crearTransporteFetch, transporteSinDestino, type TransporteEventos } from "./transporte.ts";

interface Prueba {
  deviceId: string;
  workerRef: string;
  servidor: string;
}

export interface ColaApp {
  cola: ColaEventos;
  prueba: Prueba;
  /** Cambia la dirección del servidor de prueba (vacía: sin destino, todo queda pendiente). */
  fijarServidor(url: string): Promise<void>;
}

const META = "app_meta";

function transporteDe(url: string): TransporteEventos {
  // Servidor de prueba de experimentos/sin-red o una función de ingestión: mismo cuerpo {p_contenido}.
  return url ? crearTransporteFetch({ url, perfil: null }) : transporteSinDestino;
}

async function leerPrueba(almacen: ProveedorAlmacen): Promise<Prueba> {
  const guardada = await almacen.obtener<Prueba>(META, "prueba");
  if (guardada) return guardada;
  const nueva: Prueba = { deviceId: uuidV4(), workerRef: uuidV4(), servidor: process.env.NEXT_PUBLIC_KANTEN_INGESTA_URL ?? "" };
  await almacen.poner(META, "prueba", nueva);
  return nueva;
}

let unica: Promise<ColaApp> | undefined;

/** Abre la cola una sola vez por carga de la app. Solo en el cliente. */
export function abrirColaApp(): Promise<ColaApp> {
  unica ??= (async () => {
    const almacen = crearAlmacenIndexedDb({ nombre: "kanten-cola" });
    const prueba = await leerPrueba(almacen);
    let actual = transporteDe(prueba.servidor);
    const cola = await ColaEventos.abrir({
      almacen,
      clave: crearClaveWebCrypto(),
      bloqueo: crearBloqueoNavegador(),
      deviceId: prueba.deviceId,
      transporte: { enviar: (lote) => actual.enviar(lote) },
    });
    return {
      cola,
      prueba,
      async fijarServidor(url: string) {
        prueba.servidor = url.trim();
        actual = transporteDe(prueba.servidor);
        await almacen.poner(META, "prueba", prueba);
      },
    };
  })().catch((e) => {
    unica = undefined;
    throw e;
  });
  return unica;
}
