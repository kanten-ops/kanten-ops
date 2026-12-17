// Instantáneas locales de lo que el servidor sabe de la persona (planificación, saldos, solicitudes,
// perfil), guardadas CIFRADAS en el teléfono para verlas al abrir la app sin red, con la marca de
// cuándo se confirmaron con el servidor.
//
// Modelo (estudiado en electric-sql/electric y pubkey/rxdb, ambos Apache-2.0):
//  - Electric sirve «formas» (shapes) con un identificador de versión (handle) y un desplazamiento; el
//    cliente guarda el último estado confirmado y, si el servidor lo invalida (409 must-refetch), lo
//    descarga entero otra vez. Aquí cada instantánea lleva una versión (huella SHA-256 del contenido)
//    y se sustituye entera en cada descarga correcta: son pocos datos (45 días de turnos de una
//    persona), de modo que una descarga completa es más simple y segura que un registro de cambios.
//  - RxDB distingue el estado del «maestro» (servidor) de la copia local y solo escribe el estado
//    maestro tras confirmarlo. Aquí las lecturas del servidor nunca se mezclan con lo pendiente de
//    enviar: lo pendiente vive aparte (mutaciones.ts) y la pantalla lo superpone.
//  - Marca de tiempo: «actualizadoEn» es la hora (del teléfono) de la última lectura correcta. Se
//    enseña tal cual para que la persona sepa cuán viejo es lo que ve.
import type { ProveedorAlmacen, ProveedorClave } from "../plataforma/tipos.ts";
import { aBase64, desdeBase64, desdeUtf8, sha256Hex, utf8 } from "../cola/identificadores.ts";

export const COLECCION_INSTANTANEAS = "sinred_instantaneas";

export interface Instantanea<T> {
  tipo: string;
  datos: T;
  /** Milisegundos Unix de la última lectura correcta del servidor. */
  actualizadoEn: number;
  /** Huella del contenido: igual versión, mismo contenido. */
  version: string;
  /** Verdadero si el contenido cambió respecto a la lectura anterior. */
  cambio: boolean;
}

interface Registro {
  tipo: string;
  actualizadoEn: number;
  version: string;
  sobre: string;
}

export class AlmacenInstantaneas {
  private readonly almacen: ProveedorAlmacen;
  private readonly clave: ProveedorClave;
  private readonly ahoraMs: () => number;
  constructor(almacen: ProveedorAlmacen, clave: ProveedorClave, ahoraMs: () => number = Date.now) {
    this.almacen = almacen;
    this.clave = clave;
    this.ahoraMs = ahoraMs;
  }

  async guardar<T>(tipo: string, datos: T): Promise<Instantanea<T>> {
    const json = JSON.stringify(datos);
    const version = (await sha256Hex(json)).slice(0, 16);
    const previo = await this.almacen.obtener<Registro>(COLECCION_INSTANTANEAS, tipo);
    const sobre = aBase64(await this.clave.cifrar(utf8(json), utf8(tipo)));
    const actualizadoEn = this.ahoraMs();
    await this.almacen.poner(COLECCION_INSTANTANEAS, tipo, { tipo, actualizadoEn, version, sobre } satisfies Registro);
    return { tipo, datos, actualizadoEn, version, cambio: previo?.version !== version };
  }

  async leer<T>(tipo: string): Promise<Instantanea<T> | null> {
    const r = await this.almacen.obtener<Registro>(COLECCION_INSTANTANEAS, tipo);
    if (!r) return null;
    try {
      const json = desdeUtf8(await this.clave.descifrar(desdeBase64(r.sobre), utf8(tipo)));
      return { tipo, datos: JSON.parse(json) as T, actualizadoEn: r.actualizadoEn, version: r.version, cambio: false };
    } catch {
      // Clave perdida o contenido alterado: se trata como si no hubiera copia (se vuelve a descargar).
      await this.almacen.borrar(COLECCION_INSTANTANEAS, tipo);
      return null;
    }
  }

  async borrar(tipo: string): Promise<void> {
    await this.almacen.borrar(COLECCION_INSTANTANEAS, tipo);
  }

  /** Borra todas las instantáneas (al cerrar sesión): no deja datos de la persona en el teléfono. */
  async borrarTodo(): Promise<void> {
    const todos = await this.almacen.listar<Registro>(COLECCION_INSTANTANEAS);
    await this.almacen.aplicar(todos.map((r) => ({ tipo: "borrar" as const, coleccion: COLECCION_INSTANTANEAS, id: r.tipo })));
  }
}

export const TIPOS = { perfil: "perfil", turnos: "turnos", jornada: "jornada", saldos: "saldos", ausencias: "ausencias", intercambios: "intercambios", candidatos: "candidatos" } as const;
