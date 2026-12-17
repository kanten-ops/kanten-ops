// Validación fila a fila de un archivo de altas: normaliza según el mapeo, detecta duplicados dentro
// del archivo y, si se le pasan, contra lo que ya existe en la empresa. Es la misma regla que aplica
// la función de la base (api.importar_trabajadores): lo que aquí se acepta, allí se acepta, y la
// base decide en último término.
import { clave, correoValido, limpiar, listaDeCelda, nombreDesdeCorreo, normalizarCorreo, normalizarTelefonos, separarNombre } from "./normalizar.ts";
import type { Mapeo } from "./mapeo.ts";
import type { TablaLeida } from "./lector.ts";

export interface FilaNormalizada {
  /** Número de fila en el archivo (la cabecera es la 1). */
  fila: number;
  nombre: string;
  apellido: string;
  correo: string | null;
  correo2: string | null;
  telefonos: string[];
  puesto: string | null;
  equipos: string[];
  sede: string | null;
}

export type Estado = "valida" | "rechazada" | "duplicada";

export interface ResultadoFila {
  fila: number;
  datos: FilaNormalizada;
  estado: Estado;
  motivos: string[];
  avisos: string[];
  /** Fila anterior del archivo con el mismo correo, si es duplicada dentro del archivo. */
  duplicadaDe?: number;
}

export interface OpcionesValidacion {
  /** Si falta el nombre, deducirlo de la parte local del correo. */
  nombreDesdeCorreo: boolean;
  /** Nombre de la sede que se aplica a las filas sin sede propia. */
  sedeDefecto: string | null;
  /** Nombres de las sedes que existen. */
  sedesConocidas: readonly string[];
  crearSedes: boolean;
}

/** Lo que la empresa ya tiene, por número de fila (respuesta de api.altas_comprobar). */
export type Existentes = ReadonlyMap<number, { correo: boolean; telefono: boolean; nombre: boolean }>;

function celda(fila: readonly string[], i: number): string {
  return limpiar(fila[i] ?? "");
}

export function normalizarFila(tabla: TablaLeida, mapeo: Mapeo, indice: number): FilaNormalizada {
  const f = tabla.filas[indice] ?? [];
  const col = (campo: string) => mapeo.findIndex((c) => c === campo);
  const val = (campo: string) => { const i = col(campo); return i < 0 ? "" : celda(f, i); };
  let nombre = val("nombre");
  let apellido = val("apellido");
  if (col("nombre_completo") >= 0) ({ nombre, apellido } = separarNombre(val("nombre_completo")));
  const telefonos: string[] = [];
  mapeo.forEach((c, i) => {
    if (c !== "telefono") return;
    for (const t of normalizarTelefonos(f[i] ?? "").validos) if (!telefonos.includes(t)) telefonos.push(t);
  });
  return {
    fila: indice + 2,
    nombre, apellido,
    correo: normalizarCorreo(val("correo")),
    correo2: normalizarCorreo(val("correo2")),
    telefonos,
    puesto: val("puesto") || null,
    equipos: listaDeCelda(col("equipo") >= 0 ? f[col("equipo")] : ""),
    sede: val("sede") || null,
  };
}

export function validarFilas(tabla: TablaLeida, mapeo: Mapeo, opciones: OpcionesValidacion, existentes?: Existentes): ResultadoFila[] {
  const resultados: ResultadoFila[] = [];
  const correosVistos = new Map<string, number>();
  const telefonosVistos = new Set<string>();
  const nombresVistos = new Set<string>();
  const sedes = new Set(opciones.sedesConocidas.map(clave));
  const colTel = mapeo.map((c, i) => (c === "telefono" ? i : -1)).filter((i) => i >= 0);

  for (let i = 0; i < tabla.filas.length; i++) {
    const crudo = tabla.filas[i] ?? [];
    const d = normalizarFila(tabla, mapeo, i);
    const motivos: string[] = [];
    const avisos: string[] = [];
    let estado: Estado = "valida";
    let duplicadaDe: number | undefined;

    if (crudo.every((c) => limpiar(c) === "")) {
      resultados.push({ fila: d.fila, datos: d, estado: "rechazada", motivos: ["fila_vacia"], avisos, });
      continue;
    }

    if (opciones.nombreDesdeCorreo && d.nombre === "" && d.apellido === "" && d.correo && correoValido(d.correo)) {
      d.nombre = nombreDesdeCorreo(d.correo);
      if (d.nombre !== "") avisos.push("nombre_desde_correo");
    }
    if (d.nombre === "" && d.apellido === "") motivos.push("falta_nombre");
    if (d.correo && !correoValido(d.correo)) motivos.push("correo_no_valido");
    if (d.correo2 && !correoValido(d.correo2)) motivos.push("correo2_no_valido");

    // Sede
    if (d.sede) {
      if (!sedes.has(clave(d.sede)) && !opciones.crearSedes) motivos.push("sede_no_existe");
    } else if (!opciones.sedeDefecto) {
      motivos.push("sin_sede");
    }

    // Duplicados
    if (motivos.length === 0 && d.correo) {
      const antes = correosVistos.get(d.correo);
      if (antes !== undefined) {
        estado = "duplicada";
        duplicadaDe = antes;
        motivos.push("duplicada_en_archivo");
      } else if (existentes?.get(d.fila)?.correo) {
        estado = "duplicada";
        motivos.push("duplicada_existente");
      }
    }
    if (motivos.length > 0 && estado === "valida") estado = "rechazada";

    if (estado === "valida") {
      if (d.correo) correosVistos.set(d.correo, d.fila);
      if (d.correo2) correosVistos.set(d.correo2, d.fila);
      if (!d.correo && d.telefonos.length === 0) avisos.push("sin_contacto");
      // Teléfonos con texto que no dio ninguno válido, o con alguno descartado.
      const brutos = colTel.map((c) => limpiar(crudo[c] ?? "")).filter((t) => t !== "");
      if (brutos.some((b) => normalizarTelefonos(b).descartados > 0)) avisos.push("telefono_no_valido");
      if (d.telefonos.some((t) => telefonosVistos.has(t))) avisos.push("telefono_repetido_en_archivo");
      for (const t of d.telefonos) telefonosVistos.add(t);
      if (existentes?.get(d.fila)?.telefono) avisos.push("telefono_ya_registrado");
      const nk = clave(`${d.nombre} ${d.apellido}`);
      if (nombresVistos.has(nk)) avisos.push("mismo_nombre_archivo");
      nombresVistos.add(nk);
      if (existentes?.get(d.fila)?.nombre) avisos.push("mismo_nombre");
    }
    resultados.push({ fila: d.fila, datos: d, estado, motivos, avisos, ...(duplicadaDe !== undefined ? { duplicadaDe } : {}) });
  }
  return resultados;
}

export interface Resumen {
  total: number;
  validas: number;
  conAvisos: number;
  rechazadas: number;
  duplicadas: number;
  porMotivo: Record<string, number>;
}

export function resumir(r: readonly ResultadoFila[]): Resumen {
  const porMotivo: Record<string, number> = {};
  let validas = 0, conAvisos = 0, rechazadas = 0, duplicadas = 0;
  for (const x of r) {
    if (x.estado === "valida") { validas++; if (x.avisos.length > 0) conAvisos++; }
    else if (x.estado === "duplicada") duplicadas++;
    else rechazadas++;
    for (const m of x.motivos) porMotivo[m] = (porMotivo[m] ?? 0) + 1;
  }
  return { total: r.length, validas, conAvisos, rechazadas, duplicadas, porMotivo };
}

/** Filas que se envían a api.importar_trabajadores: solo las válidas. */
export function filasParaEnviar(r: readonly ResultadoFila[]) {
  return r.filter((x) => x.estado === "valida").map((x) => ({
    fila: x.fila, nombre: x.datos.nombre, apellido: x.datos.apellido, correo: x.datos.correo, correo2: x.datos.correo2,
    telefonos: x.datos.telefonos, puesto: x.datos.puesto, equipos: x.datos.equipos, sede: x.datos.sede,
  }));
}
