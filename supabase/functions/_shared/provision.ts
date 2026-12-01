// Herramienta de provisión de placas NTAG 424 DNA: diseño y simulador en software (subetapa 1.3).
//
// Lo que está construido y probado aquí es la lógica de la herramienta, separada del lector:
//   1. pide al servidor (dispositivos.borde_provision_claves, a través de la función de borde y con
//      un administrador con segundo factor) las cinco claves derivadas del UID y su época, más las
//      de la época anterior o las de fábrica; la maestra nunca sale del servidor;
//   2. cambia las cinco claves de la placa, autenticándose en cada ranura con la clave actual;
//   3. configura SDM con PICCData cifrado (ranura 1) y MAC de fichero (ranura 2);
//   4. lee la placa una vez y entrega el mensaje al servidor (borde_provision_confirmar), que solo
//      la activa si verifica con las claves nuevas;
//   5. si algo falla a medias, se reanuda: en cada ranura prueba la clave nueva y, si no, la
//      anterior, de modo que una placa nunca queda inservible por un corte (prueba C-B-13).
//
// Lo que NO está construido: el lector real. La interfaz Lector se implementará adaptando
// ntag424-pcsc (MIT) con pyscard (LGPL, solo como dependencia) cuando haya lector y placas, y la
// compatibilidad del lector, la plantilla NDEF y los desplazamientos reales solo se comprueban con
// hardware. PlacaSimulada imita el comportamiento que importa a la lógica, no los APDU.

import { an10922, deHex, hex, iguales, kMeta, kPlaca, mensajeDePlaca } from './sdm.ts';

export interface Lector {
  uid(): Promise<Uint8Array>;
  // Autentica la ranura con la clave dada (EV2 en la placa real). Devuelve si fue aceptada.
  autenticar(ranura: number, clave: Uint8Array): Promise<boolean>;
  // Cambia la clave de una ranura. La placa exige haberse autenticado antes con la clave actual.
  cambiarClave(ranura: number, actual: Uint8Array, nueva: Uint8Array): Promise<void>;
  configurarSdm(): Promise<void>;
  // Lectura como la haría un móvil: devuelve el mensaje "picc:mac" de la URL.
  leer(): Promise<string>;
}

export interface ServidorProvision {
  pedirClaves(uid: Uint8Array): Promise<{ placa_id: string; epoca: number; claves: string[]; claves_anteriores: string[] }>;
  confirmar(placaId: string, sdm: string): Promise<{ estado: string; motivo?: string }>;
}

export interface ResultadoProvision {
  estado: string;
  placaId: string;
  epoca: number;
  ranurasCambiadas: number[];
  motivo?: string;
}

export async function provisionar(lector: Lector, servidor: ServidorProvision): Promise<ResultadoProvision> {
  const uid = await lector.uid();
  if (uid.length !== 7) throw new Error('El UID de una NTAG 424 DNA tiene 7 bytes');
  const r = await servidor.pedirClaves(uid);
  if (r.claves.length !== 5 || r.claves_anteriores.length !== 5) throw new Error('El servidor debe dar cinco claves nuevas y cinco anteriores');
  const nuevas = r.claves.map(deHex);
  const anteriores = r.claves_anteriores.map(deHex);
  const cambiadas: number[] = [];
  // La ranura 0 (maestra de la aplicación) se cambia la última: si se cambiara primero y el proceso
  // se cortara, las demás seguirían necesitando la autenticación con la 0 nueva, que también sirve.
  for (const ranura of [1, 2, 3, 4, 0]) {
    const nueva = nuevas[ranura] as Uint8Array;
    if (await lector.autenticar(ranura, nueva)) continue; // ya cambiada en un intento anterior
    const anterior = anteriores[ranura] as Uint8Array;
    if (!(await lector.autenticar(ranura, anterior))) {
      return { estado: 'rechazado', placaId: r.placa_id, epoca: r.epoca, ranurasCambiadas: cambiadas, motivo: `ranura_${ranura}_con_clave_desconocida` };
    }
    await lector.cambiarClave(ranura, anterior, nueva);
    cambiadas.push(ranura);
  }
  await lector.configurarSdm();
  const c = await servidor.confirmar(r.placa_id, await lector.leer());
  return { estado: c.estado, placaId: r.placa_id, epoca: r.epoca, ranurasCambiadas: cambiadas, motivo: c.motivo };
}

// ---------------------------------------------------------------------------------------------
// Placa simulada. Guarda cinco claves y el contador de lecturas de SDM. Puede fallar tras un
// número dado de cambios de clave, para probar la reanudación.
// ---------------------------------------------------------------------------------------------

export class PlacaSimulada implements Lector {
  claves: Uint8Array[];
  contador = 0;
  sdm = false;
  cambiosHastaFallo = Infinity;
  private autenticada = new Set<number>();
  private relleno: () => Uint8Array;

  readonly uidPlaca: Uint8Array;

  constructor(uidPlaca: Uint8Array, relleno?: () => Uint8Array) {
    this.uidPlaca = uidPlaca;
    this.claves = Array.from({ length: 5 }, () => new Uint8Array(16)); // de fábrica: ceros
    this.relleno = relleno ?? (() => crypto.getRandomValues(new Uint8Array(5)));
  }

  async uid() {
    return this.uidPlaca;
  }

  async autenticar(ranura: number, clave: Uint8Array) {
    const ok = iguales(this.claves[ranura] as Uint8Array, clave);
    if (ok) this.autenticada.add(ranura);
    else this.autenticada.delete(ranura);
    return ok;
  }

  async cambiarClave(ranura: number, actual: Uint8Array, nueva: Uint8Array) {
    if (!this.autenticada.has(ranura) || !iguales(this.claves[ranura] as Uint8Array, actual)) {
      throw new Error('La placa rechaza el cambio: falta autenticación con la clave actual');
    }
    if (this.cambiosHastaFallo <= 0) throw new Error('Corte simulado durante la provisión');
    this.cambiosHastaFallo--;
    this.claves[ranura] = nueva.slice();
    this.autenticada.delete(ranura);
  }

  async configurarSdm() {
    this.sdm = true;
  }

  async leer() {
    if (!this.sdm) throw new Error('SDM no configurado');
    this.contador++;
    if (this.contador > 0xffffff) throw new Error('Contador agotado');
    return mensajeDePlaca(this.claves[1] as Uint8Array, this.claves[2] as Uint8Array, this.uidPlaca, this.contador, this.relleno());
  }
}

// Servidor simulado para las pruebas de la herramienta sin base de datos: deriva igual que
// dispositivos.borde_provision_claves y verifica la confirmación como borde_provision_confirmar.
export class ServidorSimulado implements ServidorProvision {
  epocas = new Map<string, number>();
  activas = new Set<string>();
  private maestra: Uint8Array;
  constructor(maestra: Uint8Array) {
    this.maestra = maestra;
  }

  // Como dispositivos.borde_provision_claves: una placa en uso sube de época; una que sigue en
  // provisión (un intento anterior cortado) conserva la suya para poder reanudar.
  async pedirClaves(uid: Uint8Array) {
    const id = hex(uid);
    const actual = this.epocas.get(id);
    const epoca = actual === undefined ? 1 : this.activas.has(id) ? actual + 1 : actual;
    const anterior = epoca > 1 ? epoca - 1 : undefined;
    this.epocas.set(id, epoca);
    this.activas.delete(id);
    const claves = await Promise.all([0, 1, 2, 3, 4].map(async (n) => hex(await kPlaca(this.maestra, uid, epoca, n))));
    const claves_anteriores = anterior
      ? await Promise.all([0, 1, 2, 3, 4].map(async (n) => hex(await kPlaca(this.maestra, uid, anterior, n))))
      : Array.from({ length: 5 }, () => '0'.repeat(32));
    return { placa_id: id, epoca, claves, claves_anteriores };
  }

  async confirmar(placaId: string, sdm: string) {
    const uid = deHex(placaId);
    const epoca = this.epocas.get(placaId) ?? 0;
    const esperado = await kPlaca(this.maestra, uid, Math.max(epoca, 1), 2);
    const { verificarMensaje } = await import('./sdm.ts');
    const r = await verificarMensaje(sdm, await kMeta(this.maestra), async () => esperado);
    if (!r.valido || hex(r.uid) !== placaId) return { estado: 'rechazado', motivo: 'la_placa_no_verifica_con_las_claves_nuevas' };
    this.activas.add(placaId);
    return { estado: 'activa' };
  }
}

// Reexportado para quien solo necesita la derivación de AN10922 en la herramienta.
export { an10922 };
