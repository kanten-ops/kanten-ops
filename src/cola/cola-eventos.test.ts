// Pruebas de la cola de eventos sin red con el transporte simulado. Se ejecutan con `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { IDBKeyRange, indexedDB } from "fake-indexeddb";
import { crearAlmacenIndexedDb } from "../plataforma/almacen-indexeddb.ts";
import { crearAlmacenMemoria } from "../plataforma/almacen-memoria.ts";
import { crearClaveMemoria, crearClaveWebCrypto } from "../plataforma/clave-webcrypto.ts";
import { ColaEventos, COLECCION_EVENTOS, COLECCION_META } from "./cola-eventos.ts";
import { ErrorEventoInvalido } from "./contenido.ts";
import { crearBanco, conFallos, datosEvento, esperarA, TRABAJADOR } from "./ayudas-prueba.ts";
import { desdeBase64, uuidV4 } from "./identificadores.ts";
import { textoRecibo } from "./recibo.ts";
import { crearAzar, ServidorSimulado, TransporteSimulado } from "./transporte-simulado.ts";
import type { EventoSaliente, ResultadoEvento, TransporteEventos } from "./transporte.ts";

let nBase = 0;
const nombreBase = (b: string) => `${b}-${process.pid}-${++nBase}`;
const MADRID = "Europe/Madrid";

interface RegistroCrudo {
  event_id: string;
  device_seq: number;
  estado: string;
  sobre: string | null;
  seq_servidor: number | null;
  motivo: string | null;
}

test("encolar guarda sin red y devuelve un recibo pendiente con código corto", async () => {
  const b = await crearBanco();
  const r = await b.cola.encolar(datosEvento());
  assert.equal(r.estado, "pendiente");
  assert.match(r.codigo, /^[A-HJ-NP-Z2-9]{2}-[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(textoRecibo(r, undefined, MADRID), "Guardado en tu móvil, pendiente de envío");
  assert.deepEqual(await b.cola.contadores(), { pendientes: 1, enviando: 0, enviados: 0, rechazados: 0, retenidos: 0 });
  assert.equal(b.servidor.recibidos, 0, "encolar no usa la red");
});

test("sincronizar envía el contenido completo del contrato y el recibo dice la hora de envío", async () => {
  const b = await crearBanco();
  const r = await b.cola.encolar(datosEvento());
  b.reloj.avanzar(90_000);
  const s = await b.cola.sincronizar();
  assert.equal(s.enviados, 1);
  const [recibo] = await b.cola.recibos(1);
  assert.equal(recibo?.estado, "enviado");
  assert.equal(recibo?.codigo, r.codigo, "el código no cambia al enviarse");
  assert.equal(textoRecibo(recibo!, undefined, MADRID), "Guardado en tu móvil, enviado a las 10:01");
  const j = JSON.parse(b.servidor.eventos.get(r.event_id)!.contenido) as Record<string, unknown>;
  assert.equal(j.event_id, r.event_id);
  assert.equal(j.origen, "aparato");
  assert.equal(j.device_id, b.deviceId);
  assert.equal(j.device_seq, 1);
  assert.equal(j.device_prev_hash, "0".repeat(64));
  assert.equal(j.boot_id, b.reloj.bootId);
  assert.ok(Number.isInteger(j.t_mono) && (j.t_mono as number) >= 0, "t_mono es un entero no negativo");
  assert.equal(j.t_wall, "2026-12-01T09:00:00.000Z");
  assert.equal(j.worker_ref, TRABAJADOR);
  assert.equal(j.schema_version, 1);
  assert.equal(j.declared_time_quality, "no_anclada");
  assert.match(r.event_id, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, "event_id es un UUID v7");
});

test("la cadena del dispositivo enlaza cada evento con el SHA-256 del anterior", async () => {
  const b = await crearBanco();
  for (let i = 0; i < 12; i++) await b.cola.encolar(datosEvento({ event_type: i % 2 ? "salida" : "entrada" }));
  await b.cola.sincronizar();
  assert.equal(b.servidor.eventos.size, 12);
  assert.deepEqual(await b.servidor.problemasDeCadena(), []);
});

test("encolar en paralelo no repite device_seq ni rompe la cadena", async () => {
  const b = await crearBanco();
  await Promise.all(Array.from({ length: 25 }, () => b.cola.encolar(datosEvento())));
  await b.cola.sincronizar();
  const seqs = [...b.servidor.eventos.values()].map((e) => (JSON.parse(e.contenido) as { device_seq: number }).device_seq).sort((x, y) => x - y);
  assert.deepEqual(seqs, Array.from({ length: 25 }, (_, i) => i + 1));
  assert.deepEqual(await b.servidor.problemasDeCadena(), []);
});

test("orden FIFO: los eventos llegan al servidor en el orden en que se guardaron, también con fallos de red", async () => {
  const b = await crearBanco({ tamLote: 7 });
  const ids: string[] = [];
  for (let i = 0; i < 60; i++) ids.push((await b.cola.encolar(datosEvento())).event_id);
  b.transporte.guion.push("red_caida", "ninguno", "caida_a_mitad", "respuesta_perdida", "ninguno", "caida_a_mitad");
  // Un minuto entre intentos: 60 eventos superan el límite propio de 50 por minuto (D-071).
  for (let i = 0; i < 30 && (await b.cola.contadores()).pendientes > 0; i++) {
    await b.cola.sincronizar({ forzar: true });
    b.reloj.avanzar(60_000);
  }
  assert.deepEqual(b.servidor.llegadas, ids, "primera llegada de cada evento en orden de device_seq");
  // Ningún lote contiene un evento posterior a uno pendiente que no vaya en el mismo lote.
  for (const lote of b.transporte.lotes) {
    const pos = lote.map((id) => ids.indexOf(id));
    assert.deepEqual(pos, [...pos].sort((x, y) => x - y), "cada lote va en orden");
  }
});

test("idempotencia: tras un éxito parcial, el reintento recibe «duplicado» y cuenta como enviado", async () => {
  const b = await crearBanco({ tamLote: 10 });
  for (let i = 0; i < 10; i++) await b.cola.encolar(datosEvento());
  b.transporte.guion.push("caida_a_mitad");
  const s1 = await b.cola.sincronizar();
  assert.ok(s1.error, "el primer intento falla");
  const procesados = b.servidor.eventos.size;
  assert.ok(procesados > 0 && procesados < 10, "el servidor procesó una parte");
  assert.equal((await b.cola.contadores()).pendientes, 10, "la cola no sabe qué llegó: todo sigue pendiente");
  const s2 = await b.cola.sincronizar({ forzar: true });
  assert.equal(s2.duplicados, procesados);
  assert.equal(s2.enviados, 10 - procesados);
  assert.deepEqual(await b.cola.contadores(), { pendientes: 0, enviando: 0, enviados: 10, rechazados: 0, retenidos: 0 });
  assert.equal(b.servidor.eventos.size, 10);
  assert.equal(b.servidor.rechazados, 0, "ningún reintento llevó un contenido distinto");
});

test("respuesta perdida tras procesar: todo vuelve como duplicado y nada se guarda dos veces", async () => {
  const b = await crearBanco();
  for (let i = 0; i < 5; i++) await b.cola.encolar(datosEvento());
  b.transporte.guion.push("respuesta_perdida");
  await b.cola.sincronizar();
  assert.equal(b.servidor.eventos.size, 5);
  const s = await b.cola.sincronizar({ forzar: true });
  assert.equal(s.duplicados, 5);
  assert.equal((await b.cola.contadores()).enviados, 5);
});

test("5xx, 5xx tras procesar y 409 se reintentan sin pérdidas ni duplicados", async () => {
  const b = await crearBanco({ tamLote: 4 });
  for (let i = 0; i < 12; i++) await b.cola.encolar(datosEvento());
  b.transporte.guion.push("error_5xx", "conflicto_409", "error_5xx_tras_procesar", "error_5xx");
  for (let i = 0; i < 20 && (await b.cola.contadores()).pendientes > 0; i++) await b.cola.sincronizar({ forzar: true });
  assert.deepEqual(await b.cola.contadores(), { pendientes: 0, enviando: 0, enviados: 12, rechazados: 0, retenidos: 0 });
  assert.equal(b.servidor.eventos.size, 12);
});

test("respuestas fuera de orden: cada resultado se casa con su evento por event_id", async () => {
  const b = await crearBanco({ tamLote: 10 });
  for (let i = 0; i < 30; i++) await b.cola.encolar(datosEvento());
  b.transporte.probabilidades = { desordenar: 1 };
  await b.cola.sincronizar();
  const filas = await b.almacen.listar<RegistroCrudo>(COLECCION_EVENTOS);
  assert.equal(filas.length, 30);
  for (const f of filas) {
    assert.equal(f.estado, "enviado");
    assert.equal(f.seq_servidor, b.servidor.eventos.get(f.event_id)?.seq, "la posición del libro corresponde a su evento");
  }
});

test("un rechazo queda con su motivo y no bloquea a los siguientes", async () => {
  const b = await crearBanco();
  b.servidor.rechazar = (j) => (j.event_type === "prohibido" ? "contenido_invalido: prueba" : undefined);
  const a = await b.cola.encolar(datosEvento());
  const malo = await b.cola.encolar(datosEvento({ event_type: "prohibido" }));
  const c = await b.cola.encolar(datosEvento({ event_type: "salida" }));
  const s = await b.cola.sincronizar();
  assert.equal(s.rechazados, 1);
  assert.equal(s.error, null, "un rechazo no es un fallo pasajero");
  assert.deepEqual(await b.cola.contadores(), { pendientes: 0, enviando: 0, enviados: 2, rechazados: 1, retenidos: 0 });
  assert.ok(b.servidor.eventos.has(a.event_id) && b.servidor.eventos.has(c.event_id));
  const [r] = await b.cola.rechazados();
  assert.equal(r?.event_id, malo.event_id);
  assert.equal(r?.motivo, "contenido_invalido: prueba");
  assert.equal(textoRecibo(r!), "Guardado en tu móvil, no aceptado por el servidor");
  // El rechazado se puede devolver a la cola sin cambiar su contenido.
  b.servidor.rechazar = undefined;
  assert.equal(await b.cola.reintentarRechazado(malo.event_id), true);
  await b.cola.sincronizar({ forzar: true });
  assert.deepEqual(await b.cola.contadores(), { pendientes: 0, enviando: 0, enviados: 3, rechazados: 0, retenidos: 0 });
  assert.equal(await b.cola.reintentarRechazado(uuidV4()), false);
});

test("espera exponencial con fluctuación tras fallos seguidos, y vuelta a cero tras un éxito", async () => {
  const b = await crearBanco();
  await b.cola.encolar(datosEvento());
  const esperas: number[] = [];
  for (let i = 0; i < 8; i++) {
    b.transporte.guion.push("red_caida");
    const s = await b.cola.sincronizar({ forzar: true });
    esperas.push(s.esperaMs);
  }
  // Base 1 s, tope 60 s: la espera k está entre la mitad y el total de min(60 s, 1 s · 2^(k-1)).
  esperas.forEach((e, i) => {
    const tope = Math.min(60_000, 1_000 * 2 ** i);
    assert.ok(e >= tope / 2 && e <= tope, `espera ${i + 1}: ${e} ms fuera de [${tope / 2}, ${tope}]`);
  });
  const omitida = await b.cola.sincronizar();
  assert.equal(omitida.omitido, true, "sin forzar, no se intenta antes de tiempo");
  b.reloj.avanzar(60_001);
  const s = await b.cola.sincronizar();
  assert.equal(s.enviados, 1);
  assert.equal(b.cola.esperaRestanteMs(), 0);
});

test("cierre de la app a mitad de envío: al reabrir no se pierde ni se duplica nada (IndexedDB y clave persistente)", async () => {
  const nombre = nombreBase("cierre");
  const nClave = nombreBase("claves");
  const servidor = new ServidorSimulado();
  const deviceId = uuidV4();
  const abrir = (t: TransporteSimulado) =>
    ColaEventos.abrir({
      almacen: crearAlmacenIndexedDb({ nombre, indexedDB, IDBKeyRange }),
      clave: crearClaveWebCrypto({ nombre: nClave, indexedDB, IDBKeyRange }),
      transporte: t,
      deviceId,
      tamLote: 20,
    });
  const t1 = new TransporteSimulado(servidor, 3);
  const a = await abrir(t1);
  for (let i = 0; i < 20; i++) await a.encolar(datosEvento());
  t1.guion.push("colgar");
  void a.sincronizar(); // la app «muere» con esta petición en vuelo: no vuelve nunca
  await esperarA(() => t1.lotesColgados === 1);
  const procesados = servidor.eventos.size;
  assert.ok(procesados > 0 && procesados < 20);

  const b = await abrir(new TransporteSimulado(servidor, 4)); // la app se vuelve a abrir
  assert.deepEqual(await b.contadores(), { pendientes: 20, enviando: 0, enviados: 0, rechazados: 0, retenidos: 0 }, "lo que estaba «enviando» vuelve a pendiente");
  const s = await b.sincronizar();
  assert.equal(s.duplicados, procesados);
  assert.deepEqual(await b.contadores(), { pendientes: 0, enviando: 0, enviados: 20, rechazados: 0, retenidos: 0 });
  assert.equal(servidor.eventos.size, 20);
  assert.deepEqual(await servidor.problemasDeCadena(), []);
  // Un evento nuevo tras reabrir continúa la cadena del dispositivo.
  await b.encolar(datosEvento());
  await b.sincronizar();
  assert.deepEqual(await servidor.problemasDeCadena(), []);
});

test("si guardar falla, encolar falla entero: ni evento a medias ni hueco en la cadena", async () => {
  const almacen = conFallos(crearAlmacenMemoria());
  const b = await crearBanco({ almacen });
  await b.cola.encolar(datosEvento());
  almacen.fallarProximaEscritura = true;
  await assert.rejects(b.cola.encolar(datosEvento()));
  await b.cola.encolar(datosEvento());
  assert.equal((await b.cola.contadores()).pendientes, 2);
  await b.cola.sincronizar();
  assert.deepEqual(await b.servidor.problemasDeCadena(), []);
});

test("un evento que no cumple el contrato del libro se rechaza al encolar, delante de la persona", async () => {
  const b = await crearBanco();
  await assert.rejects(b.cola.encolar(datosEvento({ event_type: "Entrada!" })), ErrorEventoInvalido);
  await assert.rejects(b.cola.encolar(datosEvento({ declared_g_level: 7 })), ErrorEventoInvalido);
  await assert.rejects(b.cola.encolar({ ...datosEvento(), nota: "texto libre" } as never), /Clave no permitida/);
  await assert.rejects(b.cola.encolar(datosEvento({ worker_ref: "6F1C2A7E-3B4D-4E5F-8A9B-0C1D2E3F4A5B" })), /minúsculas/);
  assert.equal(await b.almacen.contar(COLECCION_EVENTOS), 0);
  assert.equal(await b.almacen.obtener(COLECCION_META, `cabeza:${b.deviceId}`), undefined, "la cadena no avanzó");
});

test("cifrado en reposo: lo guardado no contiene el evento y otra clave no lo descifra", async () => {
  const b = await crearBanco();
  const r = await b.cola.encolar(datosEvento());
  const [fila] = await b.almacen.listar<RegistroCrudo>(COLECCION_EVENTOS);
  assert.ok(fila?.sobre);
  const crudo = JSON.stringify(fila);
  assert.ok(!crudo.includes(TRABAJADOR), "el trabajador no aparece en claro");
  assert.ok(!crudo.includes("qr_dinamico"), "el método no aparece en claro");
  const sobre = desdeBase64(fila.sobre);
  const texto = new TextDecoder("latin1").decode(sobre);
  assert.ok(!texto.includes(TRABAJADOR) && !texto.includes(r.event_id), "ni siquiera en los bytes cifrados");
  const ad = new TextEncoder().encode(r.event_id);
  await b.clave.descifrar(sobre, ad); // la clave buena descifra
  await assert.rejects(crearClaveMemoria().descifrar(sobre, ad), "una clave distinta no descifra");
  await assert.rejects(b.clave.descifrar(sobre, new TextEncoder().encode(uuidV4())), "movido a otro evento no descifra");
  const alterado = sobre.slice();
  alterado[alterado.length - 1]! ^= 1;
  await assert.rejects(b.clave.descifrar(alterado, ad), "un byte cambiado no descifra");
});

test("con una clave que no es la suya, la cola marca el evento como ilegible y sigue con los demás", async () => {
  const almacen = crearAlmacenMemoria();
  const b = await crearBanco({ almacen });
  await b.cola.encolar(datosEvento());
  const otra = await ColaEventos.abrir({ almacen, clave: crearClaveMemoria(), transporte: b.transporte, deviceId: b.deviceId });
  const s = await otra.sincronizar();
  assert.equal(s.rechazados, 1);
  const [r] = await otra.rechazados();
  assert.equal(r?.motivo, "ilegible_en_el_telefono");
  assert.equal(b.servidor.recibidos, 0);
});

test("la clave de WebCrypto es no exportable y dos aperturas simultáneas acaban con la misma clave", async () => {
  const nombre = nombreBase("clave");
  const uno = crearClaveWebCrypto({ nombre, indexedDB, IDBKeyRange });
  const dos = crearClaveWebCrypto({ nombre, indexedDB, IDBKeyRange });
  const [s1, s2] = await Promise.all([uno.cifrar(new Uint8Array([1, 2, 3])), dos.cifrar(new Uint8Array([4, 5, 6]))]);
  assert.deepEqual([...(await dos.descifrar(s1))], [1, 2, 3]);
  assert.deepEqual([...(await uno.descifrar(s2))], [4, 5, 6]);
  const { default: Dexie } = await import("dexie");
  const db = new Dexie(nombre, { indexedDB, IDBKeyRange });
  db.version(1).stores({ claves: "id" });
  const fila = (await db.table("claves").get("cola-v1")) as { clave: CryptoKey };
  assert.equal(fila.clave.extractable, false);
  await assert.rejects(crypto.subtle.exportKey("raw", fila.clave));
  db.close();
});

test("purgar enviados conserva los más recientes y no toca los pendientes", async () => {
  const b = await crearBanco();
  for (let i = 0; i < 8; i++) await b.cola.encolar(datosEvento());
  await b.cola.sincronizar();
  await b.cola.encolar(datosEvento());
  assert.equal(await b.cola.purgarEnviados(3), 5);
  assert.deepEqual(await b.cola.contadores(), { pendientes: 1, enviando: 0, enviados: 3, rechazados: 0, retenidos: 0 });
  await b.cola.sincronizar();
  assert.deepEqual(await b.servidor.problemasDeCadena(), [], "purgar no afecta a la cadena");
});

test("los oyentes se enteran de cada cambio y un oyente roto no bloquea", async () => {
  const b = await crearBanco();
  let avisos = 0;
  b.cola.suscribir(() => {
    throw new Error("oyente roto");
  });
  const quitar = b.cola.suscribir(() => avisos++);
  await b.cola.encolar(datosEvento());
  await b.cola.sincronizar();
  assert.ok(avisos >= 3, `avisos: ${avisos}`);
  quitar();
  const antes = avisos;
  await b.cola.encolar(datosEvento());
  assert.equal(avisos, antes);
});

test("200 ciclos de caída y recuperación: cero pérdidas, cero duplicados y cadena íntegra", async () => {
  const almacen = conFallos(crearAlmacenMemoria());
  // KANTEN_SEMILLA permite repetir la prueba con otras semillas sin tocar el código.
  const semilla = Number(process.env.KANTEN_SEMILLA ?? 2026);
  const b = await crearBanco({ almacen, semilla, tamLote: 6 });
  const azar = crearAzar(semilla + 2216);
  let cola = b.cola;
  const guardados = new Set<string>();
  let cierres = 0;
  let escriturasFallidas = 0;

  for (let ciclo = 0; ciclo < 200; ciclo++) {
    // Mientras tanto, el trabajador sigue fichando con o sin red.
    const nuevos = Math.floor(azar() * 4);
    for (let i = 0; i < nuevos; i++) {
      if (azar() < 0.03) {
        almacen.fallarProximaEscritura = true; // la app muere justo al guardar
        escriturasFallidas++;
        await assert.rejects(cola.encolar(datosEvento()));
        continue;
      }
      guardados.add((await cola.encolar(datosEvento({ event_type: azar() < 0.5 ? "entrada" : "salida" }))).event_id);
    }
    // La red de este ciclo.
    const mala = azar() < 0.6;
    b.transporte.probabilidades = mala
      ? { red_caida: 0.3, caida_a_mitad: 0.2, respuesta_perdida: 0.2, error_5xx: 0.15, error_5xx_tras_procesar: 0.15, conflicto_409: 0.15, desordenar: 0.5 }
      : { desordenar: 0.2 };
    if (azar() < 0.05) {
      // La app se cierra con un envío en vuelo y se vuelve a abrir.
      b.transporte.guion.push("colgar");
      const antes = b.transporte.lotesColgados;
      let terminado = false;
      cola.sincronizar({ forzar: true }).then(
        () => (terminado = true),
        () => (terminado = true),
      );
      // Termina sin colgarse si no había nada que enviar.
      await esperarA(() => b.transporte.lotesColgados > antes || terminado);
      b.transporte.guion.length = 0;
      cola = await b.reabrir();
      cierres++;
    } else {
      if (azar() < 0.05) almacen.fallarProximaEscritura = true; // falla al anotar el resultado
      b.reloj.avanzar(Math.floor(azar() * 30_000));
      try {
        await cola.sincronizar({ forzar: azar() < 0.5 });
      } catch {
        escriturasFallidas++;
      }
      // Si la sincronización no llegó a escribir (estaba en espera), el fallo preparado no se usa.
      almacen.fallarProximaEscritura = false;
    }
  }

  // Vuelve la red buena del todo.
  b.transporte.probabilidades = {};
  for (let i = 0; i < 50 && (await cola.contadores()).pendientes > 0; i++) {
    await cola.sincronizar({ forzar: true });
    b.reloj.avanzar(60_000); // el límite propio de 50 por minuto sigue activo (D-071)
  }

  const c = await cola.contadores();
  assert.deepEqual(c, { pendientes: 0, enviando: 0, enviados: guardados.size, rechazados: 0, retenidos: 0 });
  assert.equal(b.servidor.eventos.size, guardados.size, "el servidor tiene exactamente los eventos guardados");
  for (const id of guardados) assert.ok(b.servidor.eventos.has(id), `falta ${id}`);
  assert.equal(b.servidor.rechazados, 0, "ningún reintento llevó contenido distinto");
  assert.deepEqual(await b.servidor.problemasDeCadena(), []);
  assert.ok(guardados.size > 150, `eventos guardados: ${guardados.size}`);
  assert.ok(b.servidor.duplicados > 0, "hubo reenvíos reconocidos como duplicados");
  assert.ok(cierres > 0 && escriturasFallidas > 0, `cierres ${cierres}, escrituras fallidas ${escriturasFallidas}`);
});

// ---------------------------------------------------------------------------------------------
// Correcciones de la revisión de seguridad de la 1.3 (D-071).
// ---------------------------------------------------------------------------------------------

/**
 * Servidor con el límite de ritmo de dispositivos.borde_ingerir: 60 eventos nuevos por minuto y
 * dispositivo; un reintento de un evento ya guardado no cuenta (la idempotencia va antes). Por
 * encima contesta «reintentar» con la espera hasta que se abre la ventana, como la función de borde.
 */
class TransporteConRitmo implements TransporteEventos {
  inicio: number | null = null;
  n = 0;
  excesos = 0;
  readonly servidor: ServidorSimulado;
  readonly reloj: { ahoraMs(): number };
  readonly limite: number;
  constructor(servidor: ServidorSimulado, reloj: { ahoraMs(): number }, limite = 60) {
    this.servidor = servidor;
    this.reloj = reloj;
    this.limite = limite;
  }
  async enviar(lote: readonly EventoSaliente[]): Promise<ResultadoEvento[]> {
    const fuera: ResultadoEvento[] = [];
    for (const ev of lote) {
      if (!this.servidor.eventos.has(ev.event_id)) {
        const ahora = this.reloj.ahoraMs();
        if (this.inicio === null || this.inicio <= ahora - 60_000) {
          this.inicio = ahora;
          this.n = 1;
        } else if (this.n >= this.limite) {
          this.excesos++;
          // La función de borde se detiene en el primer pasajero: los siguientes vuelven sin resultado.
          fuera.push({ event_id: ev.event_id, resultado: "reintentar", motivo: "ritmo_excedido", esperaMs: this.inicio + 60_000 - ahora });
          break;
        } else {
          this.n++;
        }
      }
      fuera.push(this.servidor.procesar(ev));
    }
    return fuera;
  }
}

async function subirTodo(b: { cola: ColaEventos; reloj: { avanzar(ms: number): void } }, maxVueltas = 200) {
  let vueltas = 0;
  while ((await b.cola.contadores()).pendientes > 0 && vueltas++ < maxVueltas) {
    await b.cola.sincronizar();
    b.reloj.avanzar(Math.max(b.cola.esperaRestanteMs(), 1_000));
  }
}

test("A2: 150 eventos acumulados sin red suben todos, sin ningún rechazo, sin superar el ritmo del servidor", async () => {
  const b = await crearBanco();
  const t = new TransporteConRitmo(b.servidor, b.reloj);
  const cola = await b.reabrir(t);
  for (let i = 0; i < 150; i++) await cola.encolar(datosEvento({ event_type: i % 2 ? "salida" : "entrada" }));
  const inicio = b.reloj.ahoraMs();
  const primera = await cola.sincronizar({ forzar: true });
  assert.equal(primera.pausaPorRitmo, true, "la cola se pausa sola al llegar a su límite por minuto");
  assert.equal(primera.error, null, "pausar por ritmo no es un fallo");
  assert.ok(primera.esperaMs > 0 && primera.esperaMs <= 60_000);
  await subirTodo({ cola, reloj: b.reloj });
  assert.deepEqual(await cola.contadores(), { pendientes: 0, enviando: 0, enviados: 150, rechazados: 0, retenidos: 0 });
  assert.equal(b.servidor.eventos.size, 150);
  assert.equal(b.servidor.rechazados, 0);
  assert.equal(t.excesos, 0, "con la pausa propia, el servidor nunca tiene que frenar");
  assert.ok(b.reloj.ahoraMs() - inicio >= 2 * 60_000, "150 a 50 por minuto exigen al menos tres ventanas");
  assert.deepEqual(await b.servidor.problemasDeCadena(), []);
});

test("A2: sin pausa propia (otra versión de la app), el «reintentar» del servidor tampoco pierde ni rechaza nada", async () => {
  const b = await crearBanco({ maxPorMinuto: Number.POSITIVE_INFINITY });
  const t = new TransporteConRitmo(b.servidor, b.reloj);
  const cola = await b.reabrir(t);
  for (let i = 0; i < 150; i++) await cola.encolar(datosEvento());
  const primera = await cola.sincronizar({ forzar: true });
  assert.equal(primera.rechazados, 0);
  assert.ok(primera.reintentar > 0 && primera.esperaMs >= 1_000, "espera lo que dice el servidor");
  await subirTodo({ cola, reloj: b.reloj });
  assert.ok(t.excesos > 0, "el servidor frenó");
  assert.deepEqual(await cola.contadores(), { pendientes: 0, enviando: 0, enviados: 150, rechazados: 0, retenidos: 0 });
  assert.equal(b.servidor.eventos.size, 150);
});

test("A1: un retenido no bloquea la cola, queda con su motivo y no se reenvía solo hasta que se pide", async () => {
  const b = await crearBanco();
  let decision: "retenido" | "duplicado" | "descartado" = "retenido";
  const vistos: string[] = [];
  let retenidoId = "";
  const t: TransporteEventos = {
    async enviar(lote) {
      return lote.map((ev) => {
        vistos.push(ev.event_id);
        if (ev.event_id !== retenidoId) return b.servidor.procesar(ev);
        if (decision === "retenido") return { event_id: ev.event_id, resultado: "retenido", motivo: "contador_menor" };
        if (decision === "descartado") return { event_id: ev.event_id, resultado: "rechazado", motivo: "retenido_descartado" };
        return { ...b.servidor.procesar(ev), resultado: "duplicado" };
      });
    },
  };
  const cola = await b.reabrir(t);
  const a = await cola.encolar(datosEvento());
  const r = await cola.encolar(datosEvento({ declared_metodo: "nfc_sdm", sdm: `${"0a".repeat(16)}:${"0b".repeat(8)}` }));
  retenidoId = r.event_id;
  const c = await cola.encolar(datosEvento({ event_type: "salida" }));
  const s = await cola.sincronizar();
  assert.equal(s.retenidos, 1);
  assert.equal(s.error, null, "un retenido no es un fallo pasajero");
  assert.equal(cola.esperaRestanteMs(), 0, "ni activa la espera exponencial");
  assert.ok(b.servidor.eventos.has(a.event_id) && b.servidor.eventos.has(c.event_id), "el anterior y el siguiente se envían");
  assert.deepEqual(await cola.contadores(), { pendientes: 0, enviando: 0, enviados: 2, rechazados: 0, retenidos: 1 });
  const [ret] = await cola.retenidos();
  assert.deepEqual([ret?.event_id, ret?.estado, ret?.motivo], [r.event_id, "retenido", "contador_menor"]);
  assert.equal(textoRecibo(ret!), "Guardado en tu móvil, en revisión en el servidor");
  // Sin reintento automático: otra sincronización no lo vuelve a enviar.
  const antes = vistos.length;
  await cola.encolar(datosEvento());
  await cola.sincronizar({ forzar: true });
  assert.equal(vistos.filter((x) => x === r.event_id).length, 1, "el retenido se envió una sola vez");
  assert.equal(vistos.length, antes + 1);
  // Reconsulta a petición: sigue en revisión, después lo admiten (duplicado) y queda enviado.
  assert.equal(await cola.reconsultarRetenido(r.event_id), true);
  await cola.sincronizar({ forzar: true });
  assert.equal((await cola.contadores()).retenidos, 1, "si sigue en revisión, vuelve a retenido");
  decision = "duplicado";
  assert.equal(await cola.reconsultarRetenido(r.event_id), true);
  await cola.sincronizar({ forzar: true });
  assert.deepEqual(await cola.contadores(), { pendientes: 0, enviando: 0, enviados: 4, rechazados: 0, retenidos: 0 });
  assert.equal(await cola.reconsultarRetenido(r.event_id), false, "un enviado ya no es un retenido");
});

test("A1: un retenido que el administrador descarta acaba rechazado con su motivo al reconsultar", async () => {
  const b = await crearBanco();
  let descartado = false;
  const t: TransporteEventos = {
    async enviar(lote) {
      return lote.map((ev) =>
        descartado
          ? { event_id: ev.event_id, resultado: "rechazado" as const, motivo: "retenido_descartado" }
          : { event_id: ev.event_id, resultado: "retenido" as const, motivo: "previo_a_revocacion" },
      );
    },
  };
  const cola = await b.reabrir(t);
  const r = await cola.encolar(datosEvento());
  await cola.sincronizar();
  descartado = true;
  assert.equal(await cola.reconsultarRetenido(r.event_id), true);
  await cola.sincronizar({ forzar: true });
  const [x] = await cola.rechazados();
  assert.deepEqual([x?.event_id, x?.motivo], [r.event_id, "retenido_descartado"]);
});

test("A2: los intentos sin red y los duplicados no gastan el cupo por minuto, como en el servidor", async () => {
  const b = await crearBanco({ tamLote: 25 });
  for (let i = 0; i < 50; i++) await b.cola.encolar(datosEvento());
  for (let i = 0; i < 4; i++) {
    b.transporte.guion.push("red_caida");
    await b.cola.sincronizar({ forzar: true });
  }
  b.transporte.guion.push("respuesta_perdida");
  await b.cola.sincronizar({ forzar: true });
  const s = await b.cola.sincronizar({ forzar: true });
  assert.equal(s.pausaPorRitmo, false, "cuatro caídas y una respuesta perdida no agotan el cupo");
  assert.deepEqual(await b.cola.contadores(), { pendientes: 0, enviando: 0, enviados: 50, rechazados: 0, retenidos: 0 });
  assert.ok(s.duplicados > 0, "lo procesado sin respuesta vuelve como duplicado sin contar");
});
