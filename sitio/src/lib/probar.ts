// Datos de ejemplo de la demo de /probar. Son funciones puras y deterministas: la misma elección da los mismos
// datos en el servidor y en el navegador, sin reloj real, sin aleatoriedad del sistema y sin almacenamiento.
// El estado de la demo vive solo en memoria mientras la página está abierta.

export type Config = { sector: string; personas: number; sedes: number };
export type Turno = 0 | 1 | 2;
export type Persona = { id: number; sede: number; turno: Turno; dentro: boolean };
export type Evento = { id: number; hora: number; tipo: "entrada" | "salida" | "punto"; persona: number; sede: number; metodo: string; punto: number };
export type Pendiente = { id: number; persona: number; minutos: number; incidencia: boolean; hoy: boolean; aprobada: boolean };
export type Hueco = { dia: number; turno: Turno; cubierto: boolean };
export type Estado = {
  cfg: Config;
  personas: Persona[];
  eventos: Evento[];
  hora: number;
  paso: number;
  siguiente: number;
  fichajes: number;
  pendientes: Pendiente[];
  huecos: Hueco[];
  ronda: boolean[];
  tuEntrada: number | null;
};

export type Accion =
  | { tipo: "tick"; metodos: string[] }
  | { tipo: "fichar"; sede: number; metodo: string }
  | { tipo: "aprobar"; id: number }
  | { tipo: "aprobarTodas" }
  | { tipo: "cubrir"; indice: number }
  | { tipo: "punto"; indice: number };

export const MAX_PERSONAS = 200;
export const MAX_SEDES = 10;
export const PUNTOS_RONDA = 6;
const FIN_DIA = 23 * 60 + 59;
const JORNADA = 8 * 60;

export const acotar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number.isFinite(v) ? v : min)));

/** Generador pseudoaleatorio con semilla (mulberry32). */
export function azar(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function huella(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const NOMBRES = [
  "Lucía", "Mateo", "Carmen", "Javier", "Marta", "Daniel", "Elena", "Pablo", "Sara", "Álvaro",
  "Laura", "Diego", "Paula", "Hugo", "Irene", "Adrián", "Noelia", "Rubén", "Claudia", "Iván",
  "Beatriz", "Sergio", "Alba", "Óscar", "Inés", "Raúl", "Nuria", "Marcos", "Silvia", "Andrés",
  "Rocío", "Gonzalo", "Patricia", "Víctor", "Eva", "Jorge", "Cristina", "Samuel", "Julia", "Ismael",
];
const INICIALES = "ABCDEFGHIJLMNOPRSTVZ";

/** Reparto de turnos por actividad: mañana, tarde y noche. */
const TURNOS: Record<string, [number, number]> = {
  limpieza: [0.6, 0.3],
  mantenimiento: [0.7, 0.3],
  vigilancia: [0.34, 0.33],
  profesionales: [0.75, 0.25],
};

export function nombreDe(i: number, nombres: number[], tu: string): string {
  if (i === 0) return tu;
  const k = nombres[i % NOMBRES.length]!;
  return `${NOMBRES[k]} ${INICIALES[(Math.floor(i / NOMBRES.length) * 3 + k) % INICIALES.length]}.`;
}

/** Mezcla de Fisher-Yates: el resultado depende solo de la semilla, igual en cualquier navegador. */
function mezclar<T>(a: T[], r: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export const semilla = (c: Config) => huella(`${c.sector}|${c.personas}|${c.sedes}`);
export const normalizar = (c: Config): Config => {
  const personas = acotar(c.personas, 1, MAX_PERSONAS);
  return { sector: c.sector, personas, sedes: acotar(c.sedes, 1, Math.min(MAX_SEDES, personas)) };
};

export function crearEstado(entrada: Config): Estado {
  const cfg = normalizar(entrada);
  const r = azar(semilla(cfg));
  const [pm, pt] = TURNOS[cfg.sector] ?? [0.6, 0.3];
  const hora = 9 * 60 + Math.floor(r() * 50);
  const personas: Persona[] = Array.from({ length: cfg.personas }, (_, i) => {
    const u = r();
    const turno: Turno = i === 0 ? 0 : u < pm! ? 0 : u < pm! + pt! ? 1 : 2;
    const v = r();
    const dentro = i === 0 ? false : turno === 0 ? v < 0.88 : turno === 1 ? v < 0.04 : false;
    return { id: i, sede: i % cfg.sedes, turno, dentro };
  });
  // Las entradas de hoy: quien está dentro fichó entre las 6:00 y las 8:50.
  const entradas = personas
    .filter((p) => p.dentro)
    .map((p) => ({ p, h: 6 * 60 + Math.floor(r() * 170) }))
    .sort((a, b) => a.h - b.h);
  const metodos = ["qr", "qr", "qr", "pin", "llave"];
  let id = 1;
  const eventos: Evento[] = entradas.map((e) => ({ id: id++, hora: e.h, tipo: "entrada" as const, persona: e.p.id, sede: e.p.sede, metodo: metodos[Math.floor(r() * metodos.length)]!, punto: 0 }));
  const visibles = Math.min(8, personas.length);
  const pendientes: Pendiente[] = personas.slice(0, visibles).map((p, i) => ({
    id: i + 1,
    persona: p.id,
    minutos: 6 * 60 + Math.floor(r() * 18) * 10,
    incidencia: i > 0 && r() < 0.28,
    hoy: false,
    aprobada: false,
  }));
  const nHuecos = 2 + (cfg.sedes > 2 ? 1 : 0) + (cfg.personas > 30 ? 1 : 0);
  const dias = mezclar(Array.from({ length: 7 }, (_, i) => i), r).slice(0, nHuecos).sort((a, b) => a - b);
  const huecos: Hueco[] = dias.map((dia) => ({ dia, turno: Math.floor(r() * 3) as Turno, cubierto: false }));
  return {
    cfg,
    personas,
    eventos: eventos.slice(-30),
    hora,
    paso: 0,
    siguiente: id,
    fichajes: eventos.length,
    pendientes,
    huecos,
    ronda: Array.from({ length: PUNTOS_RONDA }, (_, i) => i < 2),
    tuEntrada: null,
  };
}

export function nombres(cfg: Config): number[] {
  return mezclar(Array.from({ length: NOMBRES.length }, (_, i) => i), azar(semilla(cfg) ^ 0x9e3779b9));
}

/** Cuándo y con cuántos minutos de jornada queda la salida del visitante: el reloj salta al final de su turno. */
export function salidaTu(e: Estado): { hora: number; minutos: number } {
  const entrada = e.tuEntrada ?? e.hora;
  const hora = Math.min(FIN_DIA, Math.max(e.hora, entrada + JORNADA));
  return { hora, minutos: Math.max(1, hora - entrada) };
}

const tope = (e: Evento[]) => (e.length > 30 ? e.slice(e.length - 30) : e);

export function reducir(e: Estado, a: Accion): Estado {
  switch (a.tipo) {
    case "tick": {
      if (e.personas.length < 2 || e.hora >= FIN_DIA) return e;
      const r = azar(semilla(e.cfg) + (e.paso + 1) * 7919);
      const p = e.personas[1 + Math.floor(r() * (e.personas.length - 1))]!;
      const hora = Math.min(FIN_DIA, e.hora + 2 + Math.floor(r() * 5));
      const tipo = p.dentro ? "salida" : "entrada";
      const metodo = a.metodos[Math.floor(r() * a.metodos.length)] ?? "qr";
      return {
        ...e,
        hora,
        paso: e.paso + 1,
        siguiente: e.siguiente + 1,
        fichajes: e.fichajes + 1,
        personas: e.personas.map((x) => (x.id === p.id ? { ...x, dentro: !x.dentro } : x)),
        eventos: tope([...e.eventos, { id: e.siguiente, hora, tipo, persona: p.id, sede: p.sede, metodo, punto: 0 }]),
      };
    }
    case "fichar": {
      const yo = e.personas[0]!;
      const sede = acotar(a.sede, 0, e.cfg.sedes - 1);
      if (!yo.dentro) {
        const hora = Math.min(FIN_DIA, e.hora);
        return {
          ...e,
          hora: Math.min(FIN_DIA, hora + 1),
          siguiente: e.siguiente + 1,
          fichajes: e.fichajes + 1,
          tuEntrada: hora,
          personas: e.personas.map((x) => (x.id === 0 ? { ...x, dentro: true, sede } : x)),
          eventos: tope([...e.eventos, { id: e.siguiente, hora, tipo: "entrada", persona: 0, sede, metodo: a.metodo, punto: 0 }]),
        };
      }
      const { hora, minutos } = salidaTu(e);
      return {
        ...e,
        hora,
        siguiente: e.siguiente + 1,
        fichajes: e.fichajes + 1,
        tuEntrada: null,
        personas: e.personas.map((x) => (x.id === 0 ? { ...x, dentro: false } : x)),
        eventos: tope([...e.eventos, { id: e.siguiente, hora, tipo: "salida", persona: 0, sede: yo.sede, metodo: a.metodo, punto: 0 }]),
        pendientes: [{ id: Math.max(0, ...e.pendientes.map((x) => x.id)) + 1, persona: 0, minutos, incidencia: false, hoy: true, aprobada: false }, ...e.pendientes],
      };
    }
    case "aprobar":
      return { ...e, pendientes: e.pendientes.map((x) => (x.id === a.id ? { ...x, aprobada: true } : x)) };
    case "aprobarTodas":
      return { ...e, pendientes: e.pendientes.map((x) => ({ ...x, aprobada: true })) };
    case "cubrir":
      return { ...e, huecos: e.huecos.map((h, i) => (i === a.indice ? { ...h, cubierto: true } : h)) };
    case "punto": {
      if (e.ronda[a.indice] !== false) return e;
      const hora = Math.min(FIN_DIA, e.hora + 1);
      return {
        ...e,
        hora,
        siguiente: e.siguiente + 1,
        ronda: e.ronda.map((x, i) => (i === a.indice ? true : x)),
        eventos: tope([...e.eventos, { id: e.siguiente, hora, tipo: "punto", persona: 0, sede: e.personas[0]!.sede, metodo: "qr", punto: a.indice }]),
      };
    }
  }
}

// ---------- Cifras derivadas ----------

export const presentes = (e: Estado) => e.personas.filter((p) => p.dentro).length;
export const sedesConPersonal = (e: Estado) => new Set(e.personas.filter((p) => p.dentro).map((p) => p.sede)).size;
export const presentesPorSede = (e: Estado) => {
  const r = Array.from({ length: e.cfg.sedes }, () => ({ dentro: 0, total: 0 }));
  for (const p of e.personas) {
    r[p.sede]!.total += 1;
    if (p.dentro) r[p.sede]!.dentro += 1;
  }
  return r;
};
export const minutosPendientes = (e: Estado) => e.pendientes.filter((x) => !x.aprobada).reduce((s, x) => s + x.minutos, 0);
export const minutosAprobados = (e: Estado) => e.pendientes.filter((x) => x.aprobada).reduce((s, x) => s + x.minutos, 0);
export const huecosPorCubrir = (e: Estado) => e.huecos.filter((h) => !h.cubierto).length;

export const horaTexto = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const horasTexto = (min: number) => `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1, minimumFractionDigits: 0 }).format(Math.round(min / 6) / 10)}`;

/** Turno de una persona un día de la semana (0 lunes a 6 domingo): descanso rotativo de uno o dos días. */
export function turnoDia(p: Persona, dia: number): Turno | null {
  const desc = (p.id * 2 + 5) % 7;
  if (dia === desc || (p.id % 3 === 0 && dia === (desc + 1) % 7)) return null;
  return p.turno;
}

// ---------- Informe de rentabilidad ----------

export type SectorDatos = { id: string; sedes: string[]; clientes: string[]; servicios: string[]; puntos: string[] };
export type Tramo = { de: string; a: string; horas: number; tarifa: number; coste: number };
export type Vista = { id: string; izq: { id: string; texto: string }[]; der: { id: string; texto: string }[]; enlaces: Tramo[] };

/** Dos cortes del informe del mes a partir de la plantilla y de las horas ya aprobadas en la demo. */
export function crearInforme(cfg: Config, s: SectorDatos, aprobadasMin: number): Vista[] {
  const r = azar(semilla(cfg) ^ 0x51ed270b);
  const clientes = s.clientes.slice(0, 4).map((texto, i) => ({ id: `c${i}`, texto }));
  const servicios = s.servicios.slice(0, 4).map((texto, i) => ({ id: `s${i}`, texto }));
  const sedes = s.sedes.slice(0, Math.min(4, cfg.sedes)).map((texto, i) => ({ id: `e${i}`, texto }));
  const total = cfg.personas * 120 + aprobadasMin / 60;
  const tarifas = servicios.map(() => 17 + Math.floor(r() * 120) / 10);
  const costes = tarifas.map((t) => Math.round((t * (0.68 + r() * 0.2)) * 10) / 10);
  const reparto = (n: number) => {
    const w = Array.from({ length: n }, () => 0.5 + r());
    const sw = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / sw);
  };
  const porCliente: Tramo[] = [];
  const pares: [number, number][] = [];
  clientes.forEach((_, i) => {
    pares.push([i, i % servicios.length]);
    pares.push([i, (i + 1) % servicios.length]);
  });
  const w1 = reparto(pares.length);
  pares.forEach(([c, sv], k) => porCliente.push({ de: clientes[c]!.id, a: servicios[sv]!.id, horas: Math.max(1, Math.round(total * w1[k]!)), tarifa: tarifas[sv]!, coste: costes[sv]! }));
  const porServicio: Tramo[] = [];
  const pares2: [number, number][] = [];
  servicios.forEach((_, i) => {
    pares2.push([i, i % sedes.length]);
    if (sedes.length > 1) pares2.push([i, (i + 1) % sedes.length]);
  });
  const w2 = reparto(pares2.length);
  pares2.forEach(([sv, se], k) => porServicio.push({ de: servicios[sv]!.id, a: sedes[se]!.id, horas: Math.max(1, Math.round(total * w2[k]!)), tarifa: tarifas[sv]!, coste: costes[sv]! }));
  return [
    { id: "cliente", izq: clientes, der: servicios, enlaces: porCliente },
    { id: "sede", izq: servicios, der: sedes, enlaces: porServicio },
  ];
}

// ---------- Plan y precio ----------

export const ORDEN_PLANES = ["esencial", "profesional", "completo"] as const;
export const rangoPlan = (nombre: string) => ORDEN_PLANES.indexOf(nombre.toLowerCase() as (typeof ORDEN_PLANES)[number]);

/** Plan más bajo que incluye todos los módulos marcados (Esencial si no hay ninguno). */
export function planDe(marcados: string[], planDeModulo: (id: string) => string): (typeof ORDEN_PLANES)[number] {
  const r = Math.max(0, ...marcados.map((m) => rangoPlan(planDeModulo(m))));
  return ORDEN_PLANES[r] ?? "esencial";
}

const ID_VALIDO = /^[a-z][a-z0-9-]{0,40}$/;
/** Valores de ?modulo=, ?plan=, ?sector=, ?personas= y ?sedes= leídos de la dirección. Solo identificadores con forma de identificador. */
export function leerConsulta(busqueda: string): { modulo?: string; plan?: string; sector?: string; personas?: number; sedes?: number } {
  const p = new URLSearchParams(busqueda);
  const id = (k: string) => {
    const v = (p.get(k) ?? "").trim().toLowerCase();
    return ID_VALIDO.test(v) ? v : undefined;
  };
  const num = (k: string) => {
    const v = p.get(k);
    return v && /^\d{1,3}$/.test(v) ? Number(v) : undefined;
  };
  const r = { modulo: id("modulo"), plan: id("plan"), sector: id("sector"), personas: num("personas"), sedes: num("sedes") };
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined));
}
