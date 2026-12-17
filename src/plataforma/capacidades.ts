// Interruptores de las capacidades nativas (D-066). Cada capacidad tiene su adaptador de plataforma con respaldo web y
// se puede apagar sin recompilar el resto. Reglas, de mayor a menor prioridad:
//   1. Una anulación guardada en el aparato (localStorage, clave «kanten:capacidad:<nombre>» = «1» o «0»), pensada
//      para las pruebas del propietario desde la pantalla «Pruebas del móvil».
//   2. La lista de la compilación, NEXT_PUBLIC_KANTEN_CAPACIDADES, de nombres separados por comas: «nfc» la enciende
//      y «-nfc» la apaga. La fija quien compila.
//   3. El valor por defecto de abajo.
// Las que dependen de configuración que aún no existe (Firebase y APNs, servidor de atestación, aprovisionamiento del
// kiosco) vienen apagadas: sin interruptor encendido no hacen nada, ni siquiera cargan el plugin.

export type Capacidad = "almacenSqlite" | "nfc" | "geolocalizacion" | "notificacionesLocales" | "notificacionesPush" | "atestacion" | "kiosco";

export const CAPACIDADES_POR_DEFECTO: Readonly<Record<Capacidad, boolean>> = {
  almacenSqlite: true,
  nfc: true,
  geolocalizacion: true,
  notificacionesLocales: true,
  notificacionesPush: false,
  atestacion: false,
  kiosco: false,
};

export const NOMBRES_CAPACIDAD: readonly Capacidad[] = Object.keys(CAPACIDADES_POR_DEFECTO) as Capacidad[];

const PREFIJO_ANULACION = "kanten:capacidad:";

/** Interpreta la lista de la compilación. Devuelve solo lo que la lista nombra. */
export function leerLista(lista: string | undefined): Partial<Record<Capacidad, boolean>> {
  const salida: Partial<Record<Capacidad, boolean>> = {};
  for (const bruto of (lista ?? "").split(",")) {
    const t = bruto.trim();
    if (!t) continue;
    const apagar = t.startsWith("-");
    const nombre = (apagar ? t.slice(1) : t) as Capacidad;
    if (nombre in CAPACIDADES_POR_DEFECTO) salida[nombre] = !apagar;
  }
  return salida;
}

export interface FuenteAnulaciones { getItem(clave: string): string | null }

function anulacion(nombre: Capacidad, fuente?: FuenteAnulaciones | null): boolean | undefined {
  try {
    const f = fuente === undefined ? (typeof localStorage === "undefined" ? null : localStorage) : fuente;
    const v = f?.getItem(PREFIJO_ANULACION + nombre);
    return v === "1" ? true : v === "0" ? false : undefined;
  } catch {
    return undefined;
  }
}

export function capacidadActiva(nombre: Capacidad, opciones: { lista?: string; fuente?: FuenteAnulaciones | null } = {}): boolean {
  const a = anulacion(nombre, opciones.fuente);
  if (a !== undefined) return a;
  const l = leerLista(opciones.lista ?? process.env.NEXT_PUBLIC_KANTEN_CAPACIDADES)[nombre];
  return l ?? CAPACIDADES_POR_DEFECTO[nombre];
}

export function anularCapacidad(nombre: Capacidad, valor: boolean | null): void {
  try {
    if (valor === null) localStorage.removeItem(PREFIJO_ANULACION + nombre);
    else localStorage.setItem(PREFIJO_ANULACION + nombre, valor ? "1" : "0");
  } catch {
    /* sin almacenamiento: la anulación no se guarda */
  }
}
