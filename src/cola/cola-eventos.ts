// Cola de eventos de campo sin red, independiente de la plataforma (CLAUDE.md, sección 8, y nota
// T_apps_nativas, sección 10, paso 2). Generaliza la cola de experimentos/sin-red, que el
// propietario probó en iPhone y Android, y la separa de Dexie y del navegador por interfaces.
//
// Garantías que buscan las pruebas (src/cola/cola-eventos.test.ts):
//  - Solo inserción: el contenido de un evento se compone una vez, se cifra y no se cambia jamás.
//    Lo único que cambia es su estado de envío.
//  - Identificador idempotente generado en el teléfono (UUID v7). Reintentar es seguro: el servidor
//    contesta «duplicado» y la cola lo trata como éxito.
//  - Cadena del dispositivo: cada evento lleva device_seq consecutivo y device_prev_hash, el SHA-256
//    del texto exacto del evento anterior, como pide ledger.ingerir. El evento y la nueva cabeza de
//    la cadena se guardan en una sola escritura atómica.
//  - Cifrado en reposo con ProveedorClave (AES-GCM, clave no exportable). El event_id va como dato
//    asociado: un texto cifrado movido a otro registro no se descifra.
//  - Estados pendiente, enviando, enviado, rechazado y retenido (estos dos con motivo). Ni un
//    rechazo ni un retenido bloquean la cola. Un retenido (guardado aparte por el servidor para
//    revisión humana) conserva su texto cifrado y no se reenvía solo: se reconsulta a petición
//    (D-071, A1).
//  - Ritmo: la cola no envía más de `maxPorMinuto` eventos por minuto (50 por defecto, por debajo
//    de los 60 del servidor) y, si aun así el servidor pide esperar, espera lo que pide (D-071, A2).
//  - Si la app se cierra a mitad de un envío, lo que quedó «enviando» vuelve a «pendiente» al
//    reabrir y se reenvía; lo que el servidor ya tenía vuelve como duplicado.
//  - Orden FIFO por dispositivo: se envía por device_seq y un lote no se adelanta a otro.
//  - Reintentos con espera exponencial y fluctuación aleatoria, hasta un máximo.
import { crearBloqueoLocal } from "../plataforma/bloqueo.ts";
import type { Bloqueo, OperacionAlmacen, ProveedorAlmacen, ProveedorClave } from "../plataforma/tipos.ts";
import { componerContenido, HASH_CERO, type DatosEvento } from "./contenido.ts";
import { aBase64, desdeBase64, desdeUtf8, sha256Hex, utf8, uuidV4, uuidV7 } from "./identificadores.ts";
import { codigoRecibo, type EstadoEvento, type Recibo } from "./recibo.ts";
import type { EventoSaliente, ResultadoEvento, TransporteEventos } from "./transporte.ts";

export interface Reloj {
  /** Hora de pared en milisegundos Unix (puede saltar si la persona cambia la hora). */
  ahoraMs(): number;
  /** Reloj monotónico en milisegundos desde el arranque de `bootId`. No retrocede. */
  monotonicoMs(): number;
  /** Identifica el arranque del reloj monotónico: cambia en cada carga de la app. */
  readonly bootId: string;
}

/**
 * Reloj del sistema. En la web y en el contenedor `performance.now()` empieza de cero en cada carga
 * de la página, por eso el boot_id cambia con ella: t_mono solo se compara dentro del mismo boot_id.
 */
export function crearRelojSistema(): Reloj {
  const bootId = uuidV4();
  return { ahoraMs: () => Date.now(), monotonicoMs: () => performance.now(), bootId };
}

export interface Contadores {
  /** Pendientes de confirmar por el servidor (incluye los que están enviándose ahora). */
  pendientes: number;
  enviando: number;
  enviados: number;
  rechazados: number;
  /** En revisión en el servidor: no bloquean ni se reenvían solos. */
  retenidos: number;
}

export interface ResumenSincronizacion {
  enviados: number;
  duplicados: number;
  rechazados: number;
  retenidos: number;
  /** Eventos que quedaron pendientes por un fallo pasajero. */
  reintentar: number;
  lotes: number;
  /** Último fallo pasajero, si lo hubo. */
  error: string | null;
  /** Verdadero si no se intentó nada porque aún no tocaba (espera exponencial). */
  omitido: boolean;
  /** Milisegundos hasta el próximo intento automático; 0 si no hay espera. */
  esperaMs: number;
  /** Verdadero si se paró por el límite propio de eventos por minuto (no es un fallo). */
  pausaPorRitmo: boolean;
}

export interface OpcionesCola {
  almacen: ProveedorAlmacen;
  clave: ProveedorClave;
  transporte: TransporteEventos;
  /** Identificador del dispositivo registrado (la identidad real llega con la 1.3). */
  deviceId: string;
  reloj?: Reloj;
  bloqueo?: Bloqueo;
  /** Fuente de aleatoriedad para la fluctuación de la espera (para pruebas deterministas). */
  azar?: () => number;
  generarId?: (ahoraMs: number) => string;
  tamLote?: number;
  esperaBaseMs?: number;
  esperaMaxMs?: number;
  /**
   * Eventos como máximo por minuto. El servidor admite 60 por dispositivo (L1-S-32); 50 deja margen
   * para el desfase de relojes y para otras peticiones del mismo dispositivo.
   */
  maxPorMinuto?: number;
}

interface Registro {
  id: string;
  event_id: string;
  device_id: string;
  device_seq: number;
  /** En claro para mostrar el recibo («entrada», «salida»). El resto del evento va cifrado. */
  event_type: string;
  estado: EstadoEvento;
  /** Contenido cifrado en base64. Se borra al confirmarse el envío. */
  sobre: string | null;
  guardado_en: number;
  intentos: number;
  ultimo_intento: number | null;
  enviado_en: number | null;
  respuesta: "creado" | "duplicado" | null;
  seq_servidor: number | null;
  motivo: string | null;
}

interface Cabeza {
  device_seq: number;
  hash: string;
  event_id: string | null;
}

export const COLECCION_EVENTOS = "cola_eventos";
export const COLECCION_META = "cola_meta";

const idRegistro = (deviceId: string, seq: number) => `${deviceId}/${String(seq).padStart(20, "0")}`;

function aRecibo(r: Registro): Recibo {
  return {
    event_id: r.event_id,
    codigo: codigoRecibo(r.event_id),
    event_type: r.event_type,
    estado: r.estado,
    guardado_en: r.guardado_en,
    enviado_en: r.enviado_en,
    motivo: r.estado === "rechazado" || r.estado === "retenido" ? r.motivo : null,
  };
}

const poner = (r: Registro): OperacionAlmacen => ({ tipo: "poner", coleccion: COLECCION_EVENTOS, id: r.id, valor: r, indice: r.estado });

export class ColaEventos {
  readonly #almacen: ProveedorAlmacen;
  readonly #clave: ProveedorClave;
  readonly #transporte: TransporteEventos;
  readonly #deviceId: string;
  readonly #reloj: Reloj;
  readonly #bloqueo: Bloqueo;
  readonly #azar: () => number;
  readonly #generarId: (ahoraMs: number) => string;
  readonly #tamLote: number;
  readonly #esperaBaseMs: number;
  readonly #esperaMaxMs: number;
  readonly #maxPorMinuto: number;
  /** Instantes de envío del último minuto, para no pasar de #maxPorMinuto. */
  #envios: number[] = [];
  readonly #oyentes = new Set<() => void>();
  #fallosSeguidos = 0;
  #proximoIntento = 0;

  private constructor(o: OpcionesCola) {
    this.#almacen = o.almacen;
    this.#clave = o.clave;
    this.#transporte = o.transporte;
    this.#deviceId = o.deviceId;
    this.#reloj = o.reloj ?? crearRelojSistema();
    this.#bloqueo = o.bloqueo ?? crearBloqueoLocal();
    this.#azar = o.azar ?? Math.random;
    this.#generarId = o.generarId ?? uuidV7;
    this.#tamLote = Math.max(1, o.tamLote ?? 25);
    this.#esperaBaseMs = o.esperaBaseMs ?? 2_000;
    this.#esperaMaxMs = o.esperaMaxMs ?? 5 * 60_000;
    this.#maxPorMinuto = Math.max(1, o.maxPorMinuto ?? 50);
  }

  /** Abre la cola y devuelve a «pendiente» lo que quedó «enviando» si la app se cerró a mitad. */
  static async abrir(o: OpcionesCola): Promise<ColaEventos> {
    const c = new ColaEventos(o);
    await c.#bloqueo.ejecutar("envio", () => c.#recuperar());
    return c;
  }

  suscribir(oyente: () => void): () => void {
    this.#oyentes.add(oyente);
    return () => this.#oyentes.delete(oyente);
  }

  #avisar() {
    for (const o of this.#oyentes) {
      try {
        o();
      } catch {
        // Un oyente roto no debe impedir guardar ni enviar.
      }
    }
  }

  /** Guarda un evento cifrado en el teléfono. No usa la red. Devuelve el recibo. */
  async encolar(datos: DatosEvento, opciones?: { eventId?: string; derivar?: (eventId: string) => Promise<Partial<DatosEvento>> }): Promise<Recibo> {
    const recibo = await this.#bloqueo.ejecutar("encolar", async () => {
      const idCabeza = `cabeza:${this.#deviceId}`;
      const cabeza = (await this.#almacen.obtener<Cabeza>(COLECCION_META, idCabeza)) ?? { device_seq: 0, hash: HASH_CERO, event_id: null };
      const ahora = this.#reloj.ahoraMs();
      const eventId = opciones?.eventId ?? this.#generarId(ahora);
      if (opciones?.derivar) datos = { ...datos, ...(await opciones.derivar(eventId)) };
      const deviceSeq = cabeza.device_seq + 1;
      const contenido = componerContenido(datos, {
        event_id: eventId,
        device_id: this.#deviceId,
        device_seq: deviceSeq,
        device_prev_hash: cabeza.hash,
        boot_id: this.#reloj.bootId,
        t_mono: Math.max(0, Math.floor(this.#reloj.monotonicoMs())),
        t_wall: new Date(ahora).toISOString(),
      });
      const hash = await sha256Hex(contenido);
      const sobre = await this.#clave.cifrar(utf8(contenido), utf8(eventId));
      const r: Registro = {
        id: idRegistro(this.#deviceId, deviceSeq),
        event_id: eventId,
        device_id: this.#deviceId,
        device_seq: deviceSeq,
        event_type: datos.event_type,
        estado: "pendiente",
        sobre: aBase64(sobre),
        guardado_en: ahora,
        intentos: 0,
        ultimo_intento: null,
        enviado_en: null,
        respuesta: null,
        seq_servidor: null,
        motivo: null,
      };
      const nueva: Cabeza = { device_seq: deviceSeq, hash, event_id: eventId };
      await this.#almacen.aplicar([poner(r), { tipo: "poner", coleccion: COLECCION_META, id: idCabeza, valor: nueva }]);
      return aRecibo(r);
    });
    this.#avisar();
    return recibo;
  }

  /** Milisegundos hasta el próximo intento automático (0 si puede intentarse ya). */
  esperaRestanteMs(): number {
    return Math.max(0, this.#proximoIntento - this.#reloj.ahoraMs());
  }

  /**
   * Envía los pendientes por lotes, en orden. Sin `forzar`, respeta la espera exponencial tras un
   * fallo; con `forzar` (al volver la red o al pulsar «Enviar ahora») intenta en el acto.
   */
  async sincronizar(opciones: { forzar?: boolean } = {}): Promise<ResumenSincronizacion> {
    const resumen: ResumenSincronizacion = {
      enviados: 0, duplicados: 0, rechazados: 0, retenidos: 0, reintentar: 0, lotes: 0, error: null, omitido: false, esperaMs: 0, pausaPorRitmo: false,
    };
    if (!opciones.forzar && this.esperaRestanteMs() > 0) {
      return { ...resumen, omitido: true, esperaMs: this.esperaRestanteMs() };
    }
    return this.#bloqueo.ejecutar("envio", async () => {
      // Con el bloqueo de envío tomado nadie más envía: lo que esté «enviando» es de un cierre a mitad.
      await this.#recuperar();
      for (;;) {
        // Límite propio por minuto: si se agotó, se pausa sin contarlo como fallo (también con forzar).
        const ahoraRitmo = this.#reloj.ahoraMs();
        this.#envios = this.#envios.filter((t) => t > ahoraRitmo - 60_000);
        const disponible = this.#maxPorMinuto - this.#envios.length;
        const lote = await this.#almacen.listar<Registro>(COLECCION_EVENTOS, { indice: "pendiente", limite: Math.max(1, Math.min(this.#tamLote, disponible)) });
        if (lote.length === 0) {
          this.#fallosSeguidos = 0;
          this.#proximoIntento = 0;
          break;
        }
        if (disponible <= 0) {
          const espera = Math.max(1, (this.#envios[0] ?? ahoraRitmo) + 60_000 - ahoraRitmo);
          this.#proximoIntento = ahoraRitmo + espera;
          resumen.esperaMs = espera;
          resumen.pausaPorRitmo = true;
          break;
        }
        resumen.lotes++;
        const ahora = this.#reloj.ahoraMs();
        const enCurso = lote.map((r) => ({ ...r, estado: "enviando" as const, intentos: r.intentos + 1, ultimo_intento: ahora }));
        await this.#almacen.aplicar(enCurso.map(poner));
        this.#avisar();

        const salientes: EventoSaliente[] = [];
        const ilegibles = new Set<string>();
        for (const r of enCurso) {
          try {
            if (r.sobre === null) throw new Error("sin contenido");
            const claro = await this.#clave.descifrar(desdeBase64(r.sobre), utf8(r.event_id));
            salientes.push({ event_id: r.event_id, contenido: desdeUtf8(claro) });
          } catch {
            ilegibles.add(r.event_id);
          }
        }

        let resultados: ResultadoEvento[] = [];
        let errorLote: string | null = null;
        if (salientes.length > 0) {
          try {
            resultados = await this.#transporte.enviar(salientes);
          } catch (e) {
            errorLote = e instanceof Error ? e.message : String(e);
          }
        }
        // Las respuestas pueden llegar en cualquier orden: se casan por event_id, nunca por posición.
        const porId = new Map<string, ResultadoEvento>();
        for (const x of resultados) if (x && typeof x.event_id === "string") porId.set(x.event_id, x);
        // El límite propio cuenta como el servidor: lo nuevo que contesta. Un duplicado no cuenta
        // (borde_ingerir lo reconoce antes de mirar el ritmo), un «reintentar» tampoco y lo que no
        // llegó a contestarse no se sabe; si por eso se pasa, el servidor pide esperar y se espera.
        for (const x of porId.values()) {
          if (x.resultado === "creado" || x.resultado === "rechazado" || x.resultado === "retenido") this.#envios.push(ahora);
        }

        let pasajero = errorLote !== null;
        let esperaServidor = 0;
        const cierre = this.#reloj.ahoraMs();
        const ops = enCurso.map((r): OperacionAlmacen => {
          if (ilegibles.has(r.event_id)) {
            resumen.rechazados++;
            return poner({ ...r, estado: "rechazado", motivo: "ilegible_en_el_telefono" });
          }
          const res = porId.get(r.event_id);
          if (res?.resultado === "creado" || res?.resultado === "duplicado") {
            if (res.resultado === "creado") resumen.enviados++;
            else resumen.duplicados++;
            return poner({ ...r, estado: "enviado", sobre: null, enviado_en: cierre, respuesta: res.resultado, seq_servidor: res.seq ?? null, motivo: null });
          }
          if (res?.resultado === "rechazado") {
            resumen.rechazados++;
            return poner({ ...r, estado: "rechazado", motivo: res.motivo ?? "rechazado" });
          }
          if (res?.resultado === "retenido") {
            // Guardado en el servidor para revisión humana. Se conserva el texto cifrado para poder
            // reconsultarlo (el servidor solo lo reconoce por su contenido) y no se reenvía solo.
            resumen.retenidos++;
            return poner({ ...r, estado: "retenido", motivo: res.motivo ?? "retenido" });
          }
          if (res?.esperaMs !== undefined) esperaServidor = Math.max(esperaServidor, res.esperaMs);
          pasajero = true;
          resumen.reintentar++;
          return poner({ ...r, estado: "pendiente", motivo: res?.motivo ?? errorLote ?? "sin_respuesta" });
        });
        await this.#almacen.aplicar(ops);
        this.#avisar();

        if (pasajero) {
          this.#fallosSeguidos++;
          const tope = Math.min(this.#esperaMaxMs, this.#esperaBaseMs * 2 ** Math.min(this.#fallosSeguidos - 1, 30));
          // Si el servidor dijo cuánto esperar (ritmo), se espera al menos eso.
          const espera = Math.max(esperaServidor, Math.round(tope / 2 + this.#azar() * (tope / 2)));
          this.#proximoIntento = this.#reloj.ahoraMs() + espera;
          resumen.error = errorLote ?? "fallo_pasajero_en_el_lote";
          resumen.esperaMs = espera;
          break;
        }
        this.#fallosSeguidos = 0;
        this.#proximoIntento = 0;
      }
      return resumen;
    });
  }

  async #recuperar(): Promise<number> {
    let n = 0;
    for (;;) {
      const atascados = await this.#almacen.listar<Registro>(COLECCION_EVENTOS, { indice: "enviando", limite: 200 });
      if (atascados.length === 0) break;
      await this.#almacen.aplicar(atascados.map((r) => poner({ ...r, estado: "pendiente" })));
      n += atascados.length;
    }
    if (n > 0) this.#avisar();
    return n;
  }

  async contadores(): Promise<Contadores> {
    const [pendientes, enviando, enviados, rechazados, retenidos] = await Promise.all(
      (["pendiente", "enviando", "enviado", "rechazado", "retenido"] as const).map((e) => this.#almacen.contar(COLECCION_EVENTOS, e)),
    );
    return {
      pendientes: (pendientes ?? 0) + (enviando ?? 0),
      enviando: enviando ?? 0,
      enviados: enviados ?? 0,
      rechazados: rechazados ?? 0,
      retenidos: retenidos ?? 0,
    };
  }

  /** Últimos recibos, del más reciente al más antiguo. */
  async recibos(limite = 10): Promise<Recibo[]> {
    const filas = await this.#almacen.listar<Registro>(COLECCION_EVENTOS, { orden: "desc", limite });
    return filas.map(aRecibo);
  }

  async rechazados(limite = 50): Promise<Recibo[]> {
    const filas = await this.#almacen.listar<Registro>(COLECCION_EVENTOS, { indice: "rechazado", limite });
    return filas.map(aRecibo);
  }

  /** Eventos en revisión en el servidor. */
  async retenidos(limite = 50): Promise<Recibo[]> {
    const filas = await this.#almacen.listar<Registro>(COLECCION_EVENTOS, { indice: "retenido", limite });
    return filas.map(aRecibo);
  }

  /**
   * Devuelve a la cola un evento rechazado, sin cambiar su contenido (por ejemplo, cuando se
   * restituye un permiso). Devuelve falso si no existe o no estaba rechazado.
   */
  reintentarRechazado(eventId: string): Promise<boolean> {
    return this.#devolverACola(eventId, "rechazado");
  }

  /**
   * Vuelve a preguntar al servidor por un evento retenido, sin cambiar su contenido. No hay
   * reintento automático: el servidor ya lo tiene guardado y contestaría lo mismo mientras siga en
   * revisión. Se llama cuando la persona lo pide o cuando el servidor avisa de una decisión.
   * Respuestas posibles: «retenido» otra vez, «duplicado» si se admitió (queda enviado) o
   * «rechazado» con motivo retenido_descartado si se descartó.
   */
  reconsultarRetenido(eventId: string): Promise<boolean> {
    return this.#devolverACola(eventId, "retenido");
  }

  async #devolverACola(eventId: string, desde: "rechazado" | "retenido"): Promise<boolean> {
    const hecho = await this.#bloqueo.ejecutar("envio", async () => {
      let despuesDe: string | undefined;
      for (;;) {
        const filas = await this.#almacen.listar<Registro>(COLECCION_EVENTOS, { indice: desde, limite: 200, despuesDe });
        const r = filas.find((x) => x.event_id === eventId);
        if (r) {
          if (r.sobre === null) return false;
          await this.#almacen.aplicar([poner({ ...r, estado: "pendiente", motivo: null })]);
          return true;
        }
        const ultimo = filas[filas.length - 1];
        if (!ultimo) return false;
        despuesDe = ultimo.id;
      }
    });
    if (hecho) this.#avisar();
    return hecho;
  }

  /** Borra del teléfono los enviados más antiguos y conserva los `conservar` más recientes. */
  async purgarEnviados(conservar = 500): Promise<number> {
    return this.#bloqueo.ejecutar("envio", async () => {
      const total = await this.#almacen.contar(COLECCION_EVENTOS, "enviado");
      const sobran = total - Math.max(0, conservar);
      if (sobran <= 0) return 0;
      const viejos = await this.#almacen.listar<Registro>(COLECCION_EVENTOS, { indice: "enviado", limite: sobran });
      await this.#almacen.aplicar(viejos.map((r) => ({ tipo: "borrar" as const, coleccion: COLECCION_EVENTOS, id: r.id })));
      this.#avisar();
      return viejos.length;
    });
  }
}
