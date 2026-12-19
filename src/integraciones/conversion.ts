// Conversión de las líneas de /v1/horas al informe que entiende el exportador de nómina (src/nomina/exportar.ts), de modo que un conector
// pueda generar con la API los mismos archivos que la consola, con los mismos perfiles. La API no da nombres ni centro de coste: salen vacíos.
import type { InformeNomina, LineaInforme } from "../nomina/tipos.ts";

export interface LineaApiHoras {
  periodo_id: string; desde: string; hasta: string; version: number; cierre_id: string; huella_cierre: string;
  worker_ref: string; codigo_empleado: string | null; sede_id: string | null; unidades: "minutos";
  minutos: { trabajados: number; ordinarios: number; extra: number; nocturnos: number; festivos: number; extra_pagar: number; extra_recuperar: number };
  dias_trabajados?: number; retraso_min?: number; descuento_retraso_min?: number; salida_anticipada_min?: number; descuento_salida_min?: number;
  turnos_sin_fichaje?: number; ausencias_dias?: Record<string, number>; pluses?: Record<string, { cantidad: number; unidad: string }>;
  recargos?: Record<string, { nombre: string; minutos: number; porcentaje: number }>; huella_linea: string;
}
export interface PeriodoApi { periodo_id: string; etiqueta: string; desde: string; hasta: string; version: number; cierre_id: string; huella: string; cerrado_en: string; lineas: number }

export function informeDesdeApi(p: PeriodoApi, lineas: LineaApiHoras[]): InformeNomina {
  const l: LineaInforme[] = lineas.map((x) => ({
    worker_ref: x.worker_ref, sede_id: x.sede_id, sede: null, nombre: null,
    variables: {
      version: x.version, desde: x.desde, hasta: x.hasta, ficha: { codigo_empleado: x.codigo_empleado, centro_coste: null, tipo_jornada: "horas" },
      minutos: { ...x.minutos }, dias_trabajados: x.dias_trabajados ?? 0, retraso_min: x.retraso_min ?? 0, descuento_retraso_min: x.descuento_retraso_min ?? 0,
      salida_anticipada_min: x.salida_anticipada_min ?? 0, descuento_salida_min: x.descuento_salida_min ?? 0, turnos_sin_fichaje: x.turnos_sin_fichaje ?? 0,
      ausencias: x.ausencias_dias ?? {}, plus: x.pluses ?? {}, recargos: x.recargos ?? {},
      recargo_pct: { nocturno: 0, festivo: 0, extra: 0 }, minutos_equivalentes_recargo: 0,
    },
  }));
  return {
    periodo: { id: p.periodo_id, desde: p.desde, hasta: p.hasta, etiqueta: p.etiqueta, estado: "cerrado" }, congelado: true, provisional: false,
    cierre: { id: p.cierre_id, version: p.version, cerrado_en: p.cerrado_en, hash: p.huella, forzado: false, advertencias: [] }, config: {}, lineas: l,
  };
}
