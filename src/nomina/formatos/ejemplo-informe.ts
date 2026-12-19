// Informe de nómina ficticio y fijo que usan las pruebas y el generador de archivos de ejemplo. Ninguna persona ni empresa es real.
import type { InformeNomina, LineaInforme } from "../tipos.ts";

function linea(n: number, nombre: string, codigo: string | null, v: Partial<LineaInforme["variables"]> & { min: number; extra: number; noct: number; fest: number }): LineaInforme {
  return {
    worker_ref: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, sede_id: null, sede: "Sede de ejemplo", nombre,
    variables: {
      version: 1, desde: "2026-11-01", hasta: "2026-11-30",
      ficha: { codigo_empleado: codigo, centro_coste: "CC-10", tipo_jornada: "horas" },
      minutos: { trabajados: v.min, ordinarios: v.min - v.extra, extra: v.extra, nocturnos: v.noct, festivos: v.fest, extra_pagar: v.extra, extra_recuperar: 0 },
      dias_trabajados: v.dias_trabajados ?? 20, retraso_min: v.retraso_min ?? 0, descuento_retraso_min: v.descuento_retraso_min ?? 0,
      salida_anticipada_min: 0, descuento_salida_min: 0, turnos_sin_fichaje: 0,
      ausencias: v.ausencias ?? {}, plus: {}, recargos: {}, recargo_pct: { nocturno: 25, festivo: 75, extra: 0 }, minutos_equivalentes_recargo: 0,
    },
  };
}

export const INFORME_EJEMPLO: InformeNomina = {
  periodo: { id: "00000000-0000-4000-8000-0000000000aa", desde: "2026-11-01", hasta: "2026-11-30", etiqueta: "Noviembre 2026", estado: "cerrado" },
  congelado: true, provisional: false, cierre: null, config: {},
  lineas: [
    linea(1, "Ana Prueba Rubio", "E-001", { min: 9605, extra: 125, noct: 480, fest: 360, dias_trabajados: 21, retraso_min: 20, descuento_retraso_min: 20, ausencias: { vacaciones: 2 } }),
    linea(2, "Íñigo Muñoz-Peña", "E-002", { min: 7200, extra: 0, noct: 0, fest: 0, dias_trabajados: 18, ausencias: { baja: 1.5, vacaciones: 0.5 } }),
    linea(3, "Pérez, Ana (\"Nuria\")", "E-003", { min: 4795, extra: 35, noct: 90, fest: 45, dias_trabajados: 12 }),
  ],
};
