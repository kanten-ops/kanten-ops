// Cola de escrituras del trabajador sin red (solicitudes de ausencia y futuras). Las escrituras se
// guardan primero en el teléfono, cifradas, y se envían cuando hay red, de una en una y en orden,
// con una clave de idempotencia propia que el servidor recuerda (api.solicitar_ausencia_idem): un
// reintento, aunque la respuesta se perdiera, no crea una segunda solicitud.
//
// Diseño tomado de pubkey/rxdb (Apache-2.0, src/replication-protocol/upstream.ts y conflicts.ts):
// la escritura local no es definitiva hasta que el «maestro» la acepta; cada escritura lleva lo que
// se asumía del maestro, el maestro responde con el estado que prevalece y una escritura en
// conflicto se resuelve en el camino de subida, nunca en el de bajada. Aquí las solicitudes de
// ausencia son altas nuevas (no hay documento previo que pisar), de modo que el único «conflicto» es
// el rechazo por reglas del servidor (fecha pasada, sin saldo…), que se conserva con su explicación
// hasta que la persona lo lee. Y de electric-sql/electric (Apache-2.0): la escritura sale por la API
// propia del servicio y la lectura vuelve por la descarga; la confirmación es la lectura posterior.
import type { ProveedorAlmacen, ProveedorClave } from "../plataforma/tipos.ts";
import { aBase64, desdeBase64, desdeUtf8, utf8, uuidV4 } from "../cola/identificadores.ts";

export const COLECCION_MUTACIONES = "sinred_mutaciones";

export type EstadoMutacion = "pendiente" | "enviando" | "enviada" | "rechazada";

export interface ArgsSolicitarAusencia {
  worker_ref: string;
  clase: "solicitada" | "indisponibilidad";
  categoria: string;
  desde: string;
  hasta: string;
  dias: number | null;
}

export interface ArgsOfrecerTurno {
  turno_ref: string;
  tipo: "cesion" | "intercambio";
  /** worker_ref del compañero con quien se cambia o a quien se cede; nulo si es para cualquiera de la sede. */
  contraparte: string | null;
  turno_contraparte: string | null;
}

export interface ArgsAceptarOferta {
  oferta: string;
}

export type TipoMutacion = "solicitar_ausencia" | "ofrecer_turno" | "aceptar_oferta";
export interface ArgsPorTipo {
  solicitar_ausencia: ArgsSolicitarAusencia;
  ofrecer_turno: ArgsOfrecerTurno;
  aceptar_oferta: ArgsAceptarOferta;
}

interface MutacionComun {
  /** También es la clave de idempotencia que se envía al servidor. */
  id: string;
  estado: EstadoMutacion;
  creadaEn: number;
  intentos: number;
  ultimoIntento: number | null;
  enviadaEn: number | null;
  /** Respuesta del servidor cuando se aceptó. */
  resultado: Record<string, unknown> | null;
  /** Explicación para la persona cuando el servidor la rechazó. */
  explicacion: string | null;
  motivo: string | null;
}
export type MutacionAusencia = MutacionComun & { tipo: "solicitar_ausencia"; args: ArgsSolicitarAusencia };
export type MutacionOferta = MutacionComun & { tipo: "ofrecer_turno"; args: ArgsOfrecerTurno };
export type MutacionAceptacion = MutacionComun & { tipo: "aceptar_oferta"; args: ArgsAceptarOferta };
export type Mutacion = MutacionAusencia | MutacionOferta | MutacionAceptacion;
export const esAusencia = (m: Mutacion): m is MutacionAusencia => m.tipo === "solicitar_ausencia";
export const esOferta = (m: Mutacion): m is MutacionOferta => m.tipo === "ofrecer_turno";
export const esAceptacion = (m: Mutacion): m is MutacionAceptacion => m.tipo === "aceptar_oferta";

export type ResultadoEnvio =
  | { tipo: "ok"; resultado: Record<string, unknown> }
  | { tipo: "rechazo"; motivo: string; explicacion: string }
  | { tipo: "reintentar"; error: string };

export type Enviador = (m: Mutacion) => Promise<ResultadoEnvio>;

export interface ResumenMutaciones {
  enviadas: number;
  rechazadas: number;
  pendientes: number;
  error: string | null;
  omitido: boolean;
}

interface Fila { id: string; estado: EstadoMutacion; sobre: string }

const idFila = (m: { creadaEn: number; id: string }) => `${String(m.creadaEn).padStart(15, "0")}-${m.id}`;

export interface OpcionesMutaciones {
  almacen: ProveedorAlmacen;
  clave: ProveedorClave;
  enviador: Enviador;
  ahoraMs?: () => number;
  azar?: () => number;
  esperaBaseMs?: number;
  esperaMaxMs?: number;
  /** Cuánto se conserva una enviada antes de borrarla. */
  conservarEnviadasMs?: number;
}

export class ColaMutaciones {
  private oyentes = new Set<() => void>();
  private proximoIntento = 0;
  private fallos = 0;
  private enMarcha: Promise<ResumenMutaciones> | null = null;
  private ultimaCreada = 0;

  private readonly o: Required<Omit<OpcionesMutaciones, "almacen" | "clave" | "enviador">> & Pick<OpcionesMutaciones, "almacen" | "clave" | "enviador">;

  private constructor(o: Required<Omit<OpcionesMutaciones, "almacen" | "clave" | "enviador">> & Pick<OpcionesMutaciones, "almacen" | "clave" | "enviador">) {
    this.o = o;
  }

  static async abrir(o: OpcionesMutaciones): Promise<ColaMutaciones> {
    const c = new ColaMutaciones({
      ...o,
      ahoraMs: o.ahoraMs ?? Date.now, azar: o.azar ?? Math.random, esperaBaseMs: o.esperaBaseMs ?? 2000,
      esperaMaxMs: o.esperaMaxMs ?? 5 * 60_000, conservarEnviadasMs: o.conservarEnviadasMs ?? 24 * 3_600_000,
    });
    // Lo que quedó «enviando» porque la app se cerró a mitad vuelve a pendiente: el servidor, si ya lo
    // tenía, contesta con el mismo resultado gracias a la clave de idempotencia.
    for (const m of await c.listar()) {
      c.ultimaCreada = Math.max(c.ultimaCreada, m.creadaEn);
      if (m.estado === "enviando") await c.guardar({ ...m, estado: "pendiente" });
    }
    return c;
  }

  private async guardar(m: Mutacion): Promise<void> {
    const sobre = aBase64(await this.o.clave.cifrar(utf8(JSON.stringify(m)), utf8(m.id)));
    await this.o.almacen.poner(COLECCION_MUTACIONES, idFila(m), { id: m.id, estado: m.estado, sobre } satisfies Fila, m.estado);
  }

  private avisar(): void {
    for (const f of this.oyentes) f();
  }

  suscribir(f: () => void): () => void {
    this.oyentes.add(f);
    return () => this.oyentes.delete(f);
  }

  /** Todas, de la más antigua a la más reciente. Las que no se pueden descifrar se descartan. */
  async listar(): Promise<Mutacion[]> {
    const filas = await this.o.almacen.listar<Fila>(COLECCION_MUTACIONES);
    const salida: Mutacion[] = [];
    for (const f of filas) {
      try {
        salida.push(JSON.parse(desdeUtf8(await this.o.clave.descifrar(desdeBase64(f.sobre), utf8(f.id)))) as Mutacion);
      } catch {
        // alterada o sin clave: no se puede enviar
      }
    }
    return salida;
  }

  async encolar<T extends TipoMutacion>(tipo: T, args: ArgsPorTipo[T]): Promise<Mutacion> {
    // Estrictamente creciente: el orden de envío es el de creación aunque dos caigan en el mismo milisegundo.
    this.ultimaCreada = Math.max(this.o.ahoraMs(), this.ultimaCreada + 1);
    const m = {
      id: uuidV4(), tipo, args, estado: "pendiente", creadaEn: this.ultimaCreada, intentos: 0, ultimoIntento: null,
      enviadaEn: null, resultado: null, explicacion: null, motivo: null,
    } as Mutacion;
    await this.guardar(m);
    this.avisar();
    return m;
  }

  async descartar(id: string): Promise<void> {
    const m = (await this.listar()).find((x) => x.id === id);
    if (!m || m.estado === "enviando") return;
    await this.o.almacen.borrar(COLECCION_MUTACIONES, idFila(m));
    this.avisar();
  }

  async contar(): Promise<{ pendientes: number; rechazadas: number }> {
    const l = await this.listar();
    return { pendientes: l.filter((m) => m.estado === "pendiente" || m.estado === "enviando").length, rechazadas: l.filter((m) => m.estado === "rechazada").length };
  }

  /** Envía lo pendiente en orden. Un fallo pasajero detiene el envío y espera (exponencial con azar). */
  sincronizar(opciones: { forzar?: boolean } = {}): Promise<ResumenMutaciones> {
    this.enMarcha ??= this.vuelta(opciones.forzar ?? false).finally(() => { this.enMarcha = null; });
    return this.enMarcha;
  }

  private async vuelta(forzar: boolean): Promise<ResumenMutaciones> {
    const r: ResumenMutaciones = { enviadas: 0, rechazadas: 0, pendientes: 0, error: null, omitido: false };
    const ahora = this.o.ahoraMs();
    if (!forzar && ahora < this.proximoIntento) {
      r.omitido = true;
      r.pendientes = (await this.contar()).pendientes;
      return r;
    }
    for (const m of await this.listar()) {
      if (m.estado !== "pendiente") continue;
      const enviando: Mutacion = { ...m, estado: "enviando", intentos: m.intentos + 1, ultimoIntento: this.o.ahoraMs() };
      await this.guardar(enviando);
      let res: ResultadoEnvio;
      try {
        res = await this.o.enviador(enviando);
      } catch (e) {
        res = { tipo: "reintentar", error: (e as Error).message };
      }
      if (res.tipo === "ok") {
        await this.guardar({ ...enviando, estado: "enviada", enviadaEn: this.o.ahoraMs(), resultado: res.resultado });
        r.enviadas++;
        this.fallos = 0;
      } else if (res.tipo === "rechazo") {
        await this.guardar({ ...enviando, estado: "rechazada", motivo: res.motivo, explicacion: res.explicacion });
        r.rechazadas++;
      } else {
        await this.guardar({ ...enviando, estado: "pendiente" });
        r.error = res.error;
        this.fallos++;
        const espera = Math.min(this.o.esperaMaxMs, this.o.esperaBaseMs * 2 ** (this.fallos - 1));
        this.proximoIntento = this.o.ahoraMs() + espera * (0.5 + this.o.azar() / 2);
        break; // FIFO: no se adelanta una escritura a otra
      }
    }
    // Las enviadas viejas ya están en la lectura del servidor: se borran.
    for (const m of await this.listar()) {
      if (m.estado === "enviada" && m.enviadaEn !== null && this.o.ahoraMs() - m.enviadaEn > this.o.conservarEnviadasMs) {
        await this.o.almacen.borrar(COLECCION_MUTACIONES, idFila(m));
      }
    }
    r.pendientes = (await this.contar()).pendientes;
    this.avisar();
    return r;
  }
}
