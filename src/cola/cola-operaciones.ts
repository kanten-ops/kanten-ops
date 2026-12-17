// Cola sin red de las operaciones de un turno (marcar una tarea, comentar, adjuntar un archivo). El móvil del trabajador
// puede estar sin cobertura dentro de un edificio: la acción se guarda cifrada en el teléfono, se ve ya en pantalla como
// pendiente y se envía sola al volver la red. Es hermana de ColaEventos (los eventos de fichaje), con otras garantías:
//  - Cada operación lleva un identificador de cliente (UUID) que el servidor usa para ser idempotente: reenviar nunca duplica.
//  - Orden de llegada (FIFO). Un fallo pasajero (sin red, sesión caducada, servidor caído) detiene el envío en esa operación y
//    conserva el orden; un rechazo definitivo (sin permiso, turno ya no existe) se marca y la cola sigue con las demás.
//  - La operación se cifra en reposo con ProveedorClave (el identificador va como dato asociado). Los archivos van en base64
//    dentro del mismo sobre cifrado.
//  - Marcar la misma tarea dos veces sin red deja solo la última marca: lo único que importa es el estado final.
//  - Si la app se cierra a mitad, lo ya subido a Storage no se vuelve a subir (marca «subido») y el reenvío es seguro.
import { aErrorApi, type ErrorApi } from "../lib/api.ts";
import { crearBloqueoLocal } from "../plataforma/bloqueo.ts";
import type { Bloqueo, OperacionAlmacen, ProveedorAlmacen, ProveedorClave } from "../plataforma/tipos.ts";
import { aBase64, desdeBase64, desdeUtf8, utf8, uuidV4 } from "./identificadores.ts";

export type OperacionTurno =
  | { tipo: "marcar_tarea"; turno_ref: string; tarea: string; hecha: boolean }
  | { tipo: "comentar"; turno_ref: string; texto: string }
  | { tipo: "adjuntar"; turno_ref: string; nombre: string; mime: string; bytes: number; huella: string; objeto: string; contenido: Uint8Array };

/** Lo que la cola necesita del servidor. En la app lo implementa ejecutor-turno.ts; en las pruebas, un servidor simulado. */
export interface EjecutorTurno {
  marcarTarea(idCliente: string, tarea: string, hecha: boolean): Promise<void>;
  comentar(idCliente: string, turnoRef: string, texto: string): Promise<void>;
  subir(objeto: string, contenido: Uint8Array, mime: string): Promise<void>;
  adjuntar(idCliente: string, op: Extract<OperacionTurno, { tipo: "adjuntar" }>): Promise<void>;
}

export type EstadoOperacion = "pendiente" | "rechazada";

/** Lo que se ve de una operación guardada (sin el contenido de los archivos). */
export type VistaOperacion = (
  | { tipo: "marcar_tarea"; turno_ref: string; tarea: string; hecha: boolean }
  | { tipo: "comentar"; turno_ref: string; texto: string }
  | { tipo: "adjuntar"; turno_ref: string; nombre: string; mime: string; bytes: number }
) & { id: string; estado: EstadoOperacion; motivo: string | null; intentos: number; creada_ms: number };

interface Registro {
  id: string;
  seq: number;
  tipo: OperacionTurno["tipo"];
  turno_ref: string;
  estado: EstadoOperacion;
  motivo: string | null;
  intentos: number;
  creada_ms: number;
  subido: boolean;
  /** Para marcar_tarea: permite sustituir la marca anterior de la misma tarea sin descifrar. */
  tarea: string | null;
  sobre: string;
}

export interface ResumenEnvio { enviadas: number; rechazadas: number; pendientes: number; error: string | null; sinRed: boolean }

export interface OpcionesColaOperaciones {
  almacen: ProveedorAlmacen;
  clave: ProveedorClave;
  ejecutor: EjecutorTurno;
  bloqueo?: Bloqueo;
  ahoraMs?: () => number;
  nuevoId?: () => string;
  /** Fallos del servidor que no son de red antes de dar la operación por rechazada. */
  maxIntentos?: number;
}

const COL = "ops_turno";
const META = "ops_turno_meta";
const META_VISTAS = "ops_turno_vistas";
const largo = (n: number) => String(n).padStart(12, "0");

/** Un fallo es pasajero si no depende de lo que se envía: sin red, sesión caducada, servidor o conexión caídos. */
export function esFalloPasajero(e: ErrorApi): boolean {
  if (e.sinRed || e.codigo === null) return true;
  return /^(08|53|57|PGRST30[0-9])/.test(e.codigo) || e.codigo === "PGRST000";
}

export class ColaOperaciones {
  private readonly o: Required<Omit<OpcionesColaOperaciones, "bloqueo">> & { bloqueo: Bloqueo };
  private constructor(o: OpcionesColaOperaciones) {
    this.o = { ...o, bloqueo: o.bloqueo ?? crearBloqueoLocal(), ahoraMs: o.ahoraMs ?? (() => Date.now()), nuevoId: o.nuevoId ?? uuidV4, maxIntentos: o.maxIntentos ?? 8 };
  }
  static abrir(o: OpcionesColaOperaciones): ColaOperaciones { return new ColaOperaciones(o); }

  private async sellar(id: string, op: OperacionTurno): Promise<string> {
    const plano = op.tipo === "adjuntar" ? { ...op, contenido: aBase64(op.contenido) } : op;
    return aBase64(await this.o.clave.cifrar(utf8(JSON.stringify(plano)), utf8(id)));
  }
  private async abrirSobre(r: Registro): Promise<OperacionTurno> {
    const x = JSON.parse(desdeUtf8(await this.o.clave.descifrar(desdeBase64(r.sobre), utf8(r.id)))) as OperacionTurno & { contenido?: string };
    return x.tipo === "adjuntar" ? { ...x, contenido: desdeBase64(x.contenido as unknown as string) } : x;
  }

  /** Guarda una operación para enviarla. Devuelve su identificador de cliente. Una marca nueva de la misma tarea sustituye a la anterior pendiente. */
  async encolar(op: OperacionTurno): Promise<string> {
    return this.o.bloqueo.ejecutar("cola-operaciones-escritura", async () => {
      const id = this.o.nuevoId();
      const seq = ((await this.o.almacen.obtener<number>(META, "seq")) ?? 0) + 1;
      const sobre = await this.sellar(id, op);
      const reg: Registro = { id, seq, tipo: op.tipo, turno_ref: op.turno_ref, estado: "pendiente", motivo: null, intentos: 0, creada_ms: this.o.ahoraMs(), subido: false,
        tarea: op.tipo === "marcar_tarea" ? op.tarea : null, sobre };
      const ops: OperacionAlmacen[] = [
        { tipo: "poner", coleccion: COL, id: largo(seq), valor: reg, indice: "pendiente" },
        { tipo: "poner", coleccion: META, id: "seq", valor: seq },
      ];
      if (op.tipo === "marcar_tarea") {
        for (const r of await this.registros()) if (r.estado === "pendiente" && r.tipo === "marcar_tarea" && r.tarea === op.tarea) ops.push({ tipo: "borrar", coleccion: COL, id: largo(r.seq) });
      }
      await this.o.almacen.aplicar(ops);
      return id;
    });
  }

  private registros(): Promise<Registro[]> { return this.o.almacen.listar<Registro>(COL); }

  /** Operaciones guardadas en orden de llegada, sin descifrar los archivos. Opcionalmente solo las de un turno. */
  async operaciones(turnoRef?: string): Promise<VistaOperacion[]> {
    const out: VistaOperacion[] = [];
    for (const r of await this.registros()) {
      if (turnoRef && r.turno_ref !== turnoRef) continue;
      const op = await this.abrirSobre(r);
      const base = { id: r.id, estado: r.estado, motivo: r.motivo, intentos: r.intentos, creada_ms: r.creada_ms };
      if (op.tipo === "adjuntar") out.push({ ...base, tipo: "adjuntar", turno_ref: op.turno_ref, nombre: op.nombre, mime: op.mime, bytes: op.bytes });
      else out.push({ ...base, ...op });
    }
    return out;
  }

  async contar(): Promise<{ pendientes: number; rechazadas: number }> {
    const rs = await this.registros();
    return { pendientes: rs.filter((r) => r.estado === "pendiente").length, rechazadas: rs.filter((r) => r.estado === "rechazada").length };
  }

  /** Guarda cifrada la última vista de algo (p. ej. el detalle de un turno) para poder abrirla sin red. */
  async guardarVista(clave: string, valor: unknown): Promise<void> {
    await this.o.almacen.poner(META_VISTAS, clave, aBase64(await this.o.clave.cifrar(utf8(JSON.stringify(valor)), utf8(`vista:${clave}`))));
  }
  async leerVista<T>(clave: string): Promise<T | null> {
    const s = await this.o.almacen.obtener<string>(META_VISTAS, clave);
    if (!s) return null;
    try { return JSON.parse(desdeUtf8(await this.o.clave.descifrar(desdeBase64(s), utf8(`vista:${clave}`)))) as T; } catch { return null; }
  }

  /** Olvida una operación (típicamente una rechazada, tras avisar a la persona). */
  async descartar(id: string): Promise<void> {
    for (const r of await this.registros()) if (r.id === id) await this.o.almacen.borrar(COL, largo(r.seq));
  }

  /** Envía las pendientes en orden. Una sola vez a la vez, también entre pestañas. */
  sincronizar(): Promise<ResumenEnvio> {
    return this.o.bloqueo.ejecutar("cola-operaciones-envio", async () => {
      let enviadas = 0;
      let rechazadas = 0;
      let error: string | null = null;
      let sinRed = false;
      for (const r of await this.registros()) {
        if (r.estado !== "pendiente") continue;
        try {
          const op = await this.abrirSobre(r);
          await this.enviar(r, op);
          await this.o.almacen.borrar(COL, largo(r.seq));
          enviadas++;
        } catch (e) {
          const x = aErrorApi(e);
          if (esFalloPasajero(x)) {
            sinRed = x.sinRed;
            error = x.message;
            if (!x.sinRed) await this.guardar({ ...r, intentos: r.intentos + 1 }, r.intentos + 1 >= this.o.maxIntentos ? x.message : null);
            if (r.intentos + 1 >= this.o.maxIntentos && !x.sinRed) { rechazadas++; continue; }
            break; // se conserva el orden: lo siguiente espera a que esta pase
          }
          await this.guardar({ ...r, intentos: r.intentos + 1 }, x.message);
          rechazadas++;
        }
      }
      return { enviadas, rechazadas, pendientes: (await this.contar()).pendientes, error, sinRed };
    });
  }

  private async guardar(r: Registro, rechazo: string | null): Promise<void> {
    const nuevo: Registro = rechazo ? { ...r, estado: "rechazada", motivo: rechazo } : r;
    await this.o.almacen.poner(COL, largo(r.seq), nuevo, nuevo.estado);
  }

  private async enviar(r: Registro, op: OperacionTurno): Promise<void> {
    const e = this.o.ejecutor;
    if (op.tipo === "marcar_tarea") return e.marcarTarea(r.id, op.tarea, op.hecha);
    if (op.tipo === "comentar") return e.comentar(r.id, op.turno_ref, op.texto);
    if (!r.subido) {
      await e.subir(op.objeto, op.contenido, op.mime);
      r.subido = true;
      await this.o.almacen.poner(COL, largo(r.seq), r, r.estado);
    }
    return e.adjuntar(r.id, op);
  }
}
