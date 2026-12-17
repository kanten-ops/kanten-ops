// Bandeja de salida sin red para activos y visitas. Reutiliza las piezas de la cola de fichajes
// (src/plataforma: almacén local por interfaz, clave AES-GCM no exportable y bloqueo entre pestañas) pero
// guarda operaciones de la API (movimientos de almacén, tareas y fotos de una visita, cierre) en lugar de
// eventos del libro. Reglas, las mismas que las de la cola de eventos:
//  - Solo inserción: una operación se compone una vez, se cifra y no cambia; solo cambia su estado.
//  - Idempotente: cada operación lleva los identificadores que generó el teléfono, de modo que reintentar
//    tras una respuesta perdida no duplica nada (las funciones de la API devuelven «repetido»).
//  - Orden FIFO por la hora de creación. Un fallo de red o de sesión detiene el envío (se reintenta al volver
//    la red); un rechazo definitivo de la API (permiso, datos) aparta la operación con su motivo y no
//    bloquea a las siguientes.
//  - Cifrada en reposo, con el identificador como dato asociado.
import type { Bloqueo, ProveedorAlmacen, ProveedorClave } from "../plataforma/tipos.ts";
import { aBase64, desdeBase64, desdeUtf8, utf8, uuidV7 } from "../cola/identificadores.ts";

export interface OperacionPendiente {
  id: string;
  /** Agrupa por visita o por activo para pintar el estado local. */
  ambito: string;
  /** Función del esquema api. */
  fn: string;
  args: Record<string, unknown>;
  etiqueta: string;
  creada: number;
  intentos: number;
}
export interface OperacionApartada extends OperacionPendiente { motivo: string }

export interface ErrorEnvio { sinRed?: boolean; sesion?: boolean; mensaje: string }
export type Ejecutor = (fn: string, args: Record<string, unknown>) => Promise<unknown>;
/** Clasifica un error del ejecutor: pasajero (red o sesión) o definitivo. */
export type Clasificador = (e: unknown) => ErrorEnvio;

export interface ResumenEnvio { enviadas: number; apartadas: number; pendientes: number; detenidoPor: string | null }

const PEND = "bandeja_pendiente";
const APART = "bandeja_apartada";

interface Sobre { v: 1; c: string }

export class Bandeja {
  private oyentes = new Set<() => void>();
  private almacen: ProveedorAlmacen;
  private clave: ProveedorClave;
  private bloqueo: Bloqueo;
  private nombre: string;
  private constructor(almacen: ProveedorAlmacen, clave: ProveedorClave, bloqueo: Bloqueo, nombre: string) {
    this.almacen = almacen; this.clave = clave; this.bloqueo = bloqueo; this.nombre = nombre;
  }

  static abrir(o: { almacen: ProveedorAlmacen; clave: ProveedorClave; bloqueo: Bloqueo; nombre: string }): Bandeja {
    return new Bandeja(o.almacen, o.clave, o.bloqueo, o.nombre);
  }

  private async sellar(id: string, valor: unknown): Promise<Sobre> {
    return { v: 1, c: aBase64(await this.clave.cifrar(utf8(JSON.stringify(valor)), utf8(id))) };
  }
  private async abrirSobre<T>(id: string, s: Sobre): Promise<T> {
    return JSON.parse(desdeUtf8(await this.clave.descifrar(desdeBase64(s.c), utf8(id)))) as T;
  }

  suscribir(f: () => void): () => void {
    this.oyentes.add(f);
    return () => this.oyentes.delete(f);
  }
  private avisar() { for (const f of this.oyentes) f(); }

  /** Guarda la operación. No usa la red. El identificador sale de la hora, de modo que el orden es el de creación. */
  async encolar(o: { ambito: string; fn: string; args: Record<string, unknown>; etiqueta: string }, ahora = Date.now()): Promise<OperacionPendiente> {
    const op: OperacionPendiente = { id: `${String(ahora).padStart(15, "0")}-${uuidV7(ahora)}`, intentos: 0, creada: ahora, ...o };
    await this.almacen.poner(PEND, op.id, { ...(await this.sellar(op.id, op)), k: op.id });
    this.avisar();
    return op;
  }

  async pendientes(): Promise<OperacionPendiente[]> {
    const filas = await this.almacen.listar<Sobre & { id?: string }>(PEND);
    const ids = await this.ids(PEND);
    const salida: OperacionPendiente[] = [];
    for (let i = 0; i < filas.length; i++) salida.push(await this.abrirSobre<OperacionPendiente>(ids[i]!, filas[i]!));
    return salida;
  }
  async apartadas(): Promise<OperacionApartada[]> {
    const filas = await this.almacen.listar<Sobre>(APART);
    const ids = await this.ids(APART);
    const salida: OperacionApartada[] = [];
    for (let i = 0; i < filas.length; i++) salida.push(await this.abrirSobre<OperacionApartada>(ids[i]!, filas[i]!));
    return salida;
  }
  // El almacén lista por identificador; el identificador de cada operación es su clave, y se guarda dentro del sobre cifrado.
  private async ids(col: string): Promise<string[]> {
    const lista = await this.almacen.listar<Sobre & { k: string }>(col);
    return lista.map((s) => s.k);
  }

  async contar(): Promise<{ pendientes: number; apartadas: number }> {
    return { pendientes: await this.almacen.contar(PEND), apartadas: await this.almacen.contar(APART) };
  }

  /** Reenvía una operación apartada (p. ej. tras corregir el permiso). */
  async reintentar(id: string): Promise<void> {
    const s = await this.almacen.obtener<Sobre>(APART, id);
    if (!s) return;
    const op = await this.abrirSobre<OperacionApartada>(id, s);
    const { motivo: _motivo, ...resto } = op;
    void _motivo;
    await this.almacen.aplicar([{ tipo: "borrar", coleccion: APART, id }, { tipo: "poner", coleccion: PEND, id, valor: { ...(await this.sellar(id, { ...resto, intentos: 0 })), k: id } }]);
    this.avisar();
  }
  async descartar(id: string): Promise<void> {
    await this.almacen.borrar(APART, id);
    this.avisar();
  }

  /** Copia local cifrada de datos de lectura (inventario de la sede, ruta del día) para consultarlos sin red. */
  async guardarCache(clave: string, valor: unknown): Promise<void> {
    await this.almacen.poner("bandeja_cache", clave, await this.sellar(`cache:${clave}`, { guardado: Date.now(), valor }));
  }
  async leerCache<T>(clave: string): Promise<{ guardado: number; valor: T } | null> {
    const s = await this.almacen.obtener<Sobre>("bandeja_cache", clave);
    if (!s) return null;
    try { return await this.abrirSobre<{ guardado: number; valor: T }>(`cache:${clave}`, s); } catch { return null; }
  }

  /** Envía en orden lo pendiente. Nunca lanza: devuelve el resumen y el motivo si se detuvo. */
  sincronizar(ejecutar: Ejecutor, clasificar: Clasificador): Promise<ResumenEnvio> {
    return this.bloqueo.ejecutar(`bandeja-${this.nombre}`, async () => {
      let enviadas = 0;
      let apartadas = 0;
      let detenidoPor: string | null = null;
      // Se repite hasta que no quede nada: lo que se encola mientras se envía (otra foto, otro parte) entra en la misma
      // pasada en lugar de esperar al siguiente aviso (antes podía quedarse hasta 15 s sin enviar).
      fuera: for (;;) {
        const lote = await this.pendientes();
        if (lote.length === 0) break;
        for (const op of lote) {
          try {
            await ejecutar(op.fn, op.args);
            await this.almacen.borrar(PEND, op.id);
            enviadas++;
          } catch (e) {
            const c = clasificar(e);
            if (c.sinRed || c.sesion) { detenidoPor = c.mensaje; break fuera; }
            const apartada: OperacionApartada = { ...op, intentos: op.intentos + 1, motivo: c.mensaje };
            await this.almacen.aplicar([{ tipo: "borrar", coleccion: PEND, id: op.id }, { tipo: "poner", coleccion: APART, id: op.id, valor: { ...(await this.sellar(op.id, apartada)), k: op.id } }]);
            apartadas++;
          }
        }
      }
      const { pendientes } = await this.contar();
      if (enviadas + apartadas > 0) this.avisar();
      return { enviadas, apartadas, pendientes, detenidoPor };
    });
  }
}
