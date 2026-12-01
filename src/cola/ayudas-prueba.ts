// Ayudas compartidas por las pruebas de la cola. No se usa en la app.
import { crearAlmacenMemoria } from "../plataforma/almacen-memoria.ts";
import { crearClaveMemoria } from "../plataforma/clave-webcrypto.ts";
import type { ProveedorAlmacen, ProveedorClave } from "../plataforma/tipos.ts";
import { ColaEventos, type Reloj } from "./cola-eventos.ts";
import type { DatosEvento } from "./contenido.ts";
import { uuidV4 } from "./identificadores.ts";
import { crearAzar, ServidorSimulado, TransporteSimulado } from "./transporte-simulado.ts";
import type { TransporteEventos } from "./transporte.ts";

/** 1 de diciembre de 2026, 09:00 UTC (10:00 en Madrid). */
export const INICIO = Date.UTC(2026, 11, 1, 9, 0, 0);

export interface RelojFalso extends Reloj {
  avanzar(ms: number): void;
}

export function crearRelojFalso(inicio = INICIO): RelojFalso {
  let t = inicio;
  let mono = 0;
  return {
    bootId: uuidV4(),
    ahoraMs: () => t,
    monotonicoMs: () => (mono += 0.25),
    avanzar(ms) {
      t += ms;
      mono += ms;
    },
  };
}

export const TRABAJADOR = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";

export function datosEvento(extra: Partial<DatosEvento> = {}): DatosEvento {
  return { worker_ref: TRABAJADOR, event_type: "entrada", declared_metodo: "qr_dinamico", declared_g_level: 1, ...extra };
}

/** Almacén que falla la próxima escritura atómica cuando se le pide: simula que la app muere al guardar. */
export interface AlmacenConFallos extends ProveedorAlmacen {
  fallarProximaEscritura: boolean;
}

export function conFallos(base: ProveedorAlmacen): AlmacenConFallos {
  const a: AlmacenConFallos = {
    fallarProximaEscritura: false,
    poner: (...x) => base.poner(...x),
    obtener: (c, id) => base.obtener(c, id),
    borrar: (c, id) => base.borrar(c, id),
    listar: (c, o) => base.listar(c, o),
    contar: (c, i) => base.contar(c, i),
    async aplicar(ops) {
      if (a.fallarProximaEscritura) {
        a.fallarProximaEscritura = false;
        throw new Error("Escritura interrumpida (simulada)");
      }
      return base.aplicar(ops);
    },
    cerrar: () => base.cerrar(),
  };
  return a;
}

export interface Banco {
  cola: ColaEventos;
  almacen: ProveedorAlmacen;
  clave: ProveedorClave;
  servidor: ServidorSimulado;
  transporte: TransporteSimulado;
  reloj: RelojFalso;
  deviceId: string;
  reabrir(transporte?: TransporteEventos): Promise<ColaEventos>;
}

export async function crearBanco(
  o: { almacen?: ProveedorAlmacen; clave?: ProveedorClave; semilla?: number; tamLote?: number; maxPorMinuto?: number } = {},
): Promise<Banco> {
  const almacen = o.almacen ?? crearAlmacenMemoria();
  const clave = o.clave ?? crearClaveMemoria();
  const servidor = new ServidorSimulado();
  const transporte = new TransporteSimulado(servidor, o.semilla ?? 1);
  const reloj = crearRelojFalso();
  const deviceId = uuidV4();
  const azar = crearAzar((o.semilla ?? 1) + 1000);
  const abrir = (t: TransporteEventos = transporte) =>
    ColaEventos.abrir({
      almacen, clave, transporte: t, deviceId, reloj, azar, tamLote: o.tamLote ?? 10, esperaBaseMs: 1_000, esperaMaxMs: 60_000,
      maxPorMinuto: o.maxPorMinuto,
    });
  const cola = await abrir();
  return { cola, almacen, clave, servidor, transporte, reloj, deviceId, reabrir: abrir };
}

/** Espera a que se cumpla una condición, cediendo el turno (WebCrypto trabaja en otro hilo). */
export async function esperarA(condicion: () => boolean, maxMs = 10_000): Promise<void> {
  const limite = Date.now() + maxMs;
  while (Date.now() < limite) {
    if (condicion()) return;
    await new Promise((r) => setTimeout(r, 1));
  }
  throw new Error("La condición no se cumplió a tiempo");
}
