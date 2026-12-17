// Cálculos puros del informe de rentabilidad: agrupar por cliente, servicio, sede o mes, totales, coste frente a ventas y
// formatos. Se prueban en Node sin navegador. Los importes pueden faltar (sin permiso): se suman solo si están.
import type { Alerta, FilaMes, FilaServicio, InformeHoras } from "./tipos.ts";

export type Agrupacion = "cliente" | "servicio" | "sede";

export interface FilaGrupo {
  clave: string;
  titulo: string;
  subtitulo: string | null;
  horas_contratadas: number;
  horas_contratadas_a_fecha: number;
  horas_planificadas: number;
  horas_trabajadas: number;
  desviacion_pct: number | null;
  alerta: Alerta;
  coste?: number;
  ingreso?: number;
  margen?: number;
  margen_pct?: number | null;
  facturado?: number | null;
  coste_sobre_ventas_pct?: number | null;
  coste_incompleto?: boolean;
  servicios: number;
}

const redondear = (n: number, d = 2): number => Math.round(n * 10 ** d) / 10 ** d;
const suma = (xs: (number | null | undefined)[]): number => xs.reduce<number>((a, x) => a + (x ?? 0), 0);

/** La peor alerta manda: sobre y bajo pesan más que ok; sin servicio pesa más que todo. */
const PESO: Record<Alerta, number> = { sin_servicio: 5, sobre: 4, bajo: 3, sin_contrato: 2, sin_datos: 1, ok: 0 };
export function peorAlerta(a: Alerta[]): Alerta { return a.reduce<Alerta>((m, x) => (PESO[x] > PESO[m] ? x : m), "ok"); }

export const ROTULO_ALERTA: Record<Alerta, string> = {
  ok: "En lo contratado", sobre: "Por encima", bajo: "Por debajo", sin_contrato: "Sin horas contratadas", sin_datos: "Aún sin datos", sin_servicio: "Sin imputar",
};
export const CLASE_ALERTA: Record<Alerta, string> = { ok: "ok", sobre: "aviso", bajo: "aviso", sin_contrato: "neutra", sin_datos: "neutra", sin_servicio: "error" };

/** Desviación de un grupo: se recalcula con las horas sumadas, no se promedian porcentajes. */
function desviacion(trab: number, contrFecha: number): number | null { return contrFecha > 0 ? redondear(((trab - contrFecha) / contrFecha) * 100, 1) : null; }

export function agrupar(filas: readonly FilaServicio[], por: Agrupacion, conImportes: boolean): FilaGrupo[] {
  const mapa = new Map<string, FilaServicio[]>();
  for (const f of filas) {
    const k = por === "cliente" ? (f.cliente_id ?? "sin") : por === "sede" ? (f.sede_id ?? "sin") : (f.servicio_id ?? `sin-${f.sede_id}`);
    mapa.set(k, [...(mapa.get(k) ?? []), f]);
  }
  const salida: FilaGrupo[] = [];
  for (const [clave, fs] of mapa) {
    const primero = fs[0]!;
    const trab = suma(fs.map((f) => f.horas_trabajadas));
    const contrF = suma(fs.map((f) => f.horas_contratadas_a_fecha));
    const contr = suma(fs.map((f) => f.horas_contratadas));
    const sinImputar = fs.every((f) => f.servicio_id === null);
    const g: FilaGrupo = {
      clave,
      titulo: por === "cliente" ? (primero.cliente ?? "Sin imputar") : por === "sede" ? (primero.sede ?? "Sin sede") : (primero.servicio ?? "Sin imputar"),
      subtitulo: por === "servicio" ? (primero.cliente ?? null) : por === "cliente" ? `${fs.filter((f) => f.servicio_id).length} servicio${fs.filter((f) => f.servicio_id).length === 1 ? "" : "s"}` : null,
      horas_contratadas: redondear(contr), horas_contratadas_a_fecha: redondear(contrF), horas_planificadas: redondear(suma(fs.map((f) => f.horas_planificadas))),
      horas_trabajadas: redondear(trab), desviacion_pct: desviacion(trab, contrF),
      alerta: sinImputar ? "sin_servicio" : peorAlerta(fs.map((f) => f.alerta)), servicios: fs.filter((f) => f.servicio_id).length,
    };
    if (por === "cliente" || por === "sede") {
      // Con varios servicios, la alerta del grupo sale de sus horas sumadas frente a lo contratado hasta hoy.
      const umbral = Math.min(...fs.map((f) => f.umbral_pct));
      if (!sinImputar && contr > 0 && g.desviacion_pct !== null) g.alerta = g.desviacion_pct > umbral ? "sobre" : g.desviacion_pct < -umbral ? "bajo" : "ok";
      else if (!sinImputar && contr === 0) g.alerta = "sin_contrato";
    }
    if (conImportes) {
      const coste = suma(fs.map((f) => f.coste));
      const ingreso = suma(fs.map((f) => f.ingreso));
      const facturado = fs.some((f) => f.facturado != null) ? suma(fs.map((f) => f.facturado)) : null;
      g.coste = redondear(coste); g.ingreso = redondear(ingreso); g.margen = redondear(ingreso - coste);
      g.margen_pct = ingreso > 0 ? redondear(((ingreso - coste) / ingreso) * 100, 1) : null;
      g.facturado = facturado === null ? null : redondear(facturado);
      g.coste_sobre_ventas_pct = facturado !== null && facturado > 0 ? redondear((coste / facturado) * 100, 1) : null;
      g.coste_incompleto = fs.some((f) => f.coste_incompleto);
    }
    salida.push(g);
  }
  return salida.sort((a, b) => a.titulo.localeCompare(b.titulo, "es"));
}

export function totales(filas: readonly FilaServicio[], conImportes: boolean): FilaGrupo {
  const g = agrupar(filas.map((f) => ({ ...f, cliente_id: "x", sede_id: "x", servicio_id: f.servicio_id })), "cliente", conImportes)[0];
  const vacio: FilaGrupo = { clave: "total", titulo: "Total", subtitulo: null, horas_contratadas: 0, horas_contratadas_a_fecha: 0, horas_planificadas: 0, horas_trabajadas: 0, desviacion_pct: null, alerta: "ok", servicios: 0 };
  return g ? { ...g, clave: "total", titulo: "Total", subtitulo: null } : vacio;
}

export interface FilaVentas { mes: string; coste: number; ingreso: number; facturado: number | null; coste_sobre_ventas_pct: number | null; margen_facturado: number | null; horas: number }

/** Coste de personal frente a ventas por mes. Solo con importes; el facturado es el que la empresa cargó a mano. */
export function ventasPorMes(meses: readonly FilaMes[]): FilaVentas[] {
  const m = new Map<string, FilaMes[]>();
  for (const f of meses) m.set(f.mes, [...(m.get(f.mes) ?? []), f]);
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([mes, fs]) => {
    const coste = suma(fs.map((f) => f.coste));
    const hayFact = fs.some((f) => f.facturado != null);
    const fact = suma(fs.map((f) => f.facturado));
    return {
      mes, coste: redondear(coste), ingreso: redondear(suma(fs.map((f) => f.ingreso))), facturado: hayFact ? redondear(fact) : null,
      coste_sobre_ventas_pct: hayFact && fact > 0 ? redondear((coste / fact) * 100, 1) : null,
      margen_facturado: hayFact ? redondear(fact - coste) : null, horas: redondear(suma(fs.map((f) => f.horas_trabajadas))),
    };
  });
}

export const dinero = (n: number | null | undefined, moneda = "EUR"): string =>
  n === null || n === undefined ? "—" : new Intl.NumberFormat("es-ES", { style: "currency", currency: moneda, maximumFractionDigits: 2 }).format(n);
export const horasTxt = (n: number | null | undefined): string => (n === null || n === undefined ? "—" : `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 }).format(n)} h`);
export const pctTxt = (n: number | null | undefined): string => (n === null || n === undefined ? "—" : `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(n)} %`);
export const mesTxt = (iso: string): string => new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

/** Resumen corto del informe para encabezados: periodo y moneda. */
export const tituloPeriodo = (i: Pick<InformeHoras, "periodo">): string => `${i.periodo.desde} a ${i.periodo.hasta}`;
