// Cálculo del hardware de una instalación en varias sedes. Lee las cifras de src/datos/hardware.json (que se
// pasan por parámetro para que lo ejecuten igual Next y las pruebas de Node) y trabaja en céntimos para no
// arrastrar errores de redondeo. No guarda nada y no llama a ningún servicio.
export type ArticuloHardware = {
  id: string;
  tipo: "placa" | "tarjeta" | "equipo";
  nombre: string;
  texto: string;
  venta: number;
  alquiler?: Record<string, number>;
};
export interface DatosHardware {
  /** Fecha de referencia de los precios, en formato AAAA-MM-DD. Se cambia solo en hardware.json y sale en toda nota de precios. */
  fechaPrecios?: string;
  permanencias: number[];
  valorRescate: { suelo: number; meses: number };
  articulos: ArticuloHardware[];
  instalacion: { visitaSede: number; puntoControl: number; envioSede: number; descuentoSedes: { desde: number; descuento: number }[] };
  limites: { sedes: number; puntosPorSede: number; tarjetas: number; equiposPorSede: number };
}

export type Modalidad = "compra" | "alquiler24" | "alquiler36";
export type EntradaHardware = {
  sedes: number;
  puntosPorSede: number;
  tarjetas: number;
  placa: string;
  /** Id de un equipo o «ninguno». */
  equipo: string;
  equiposPorSede: number;
  modalidad: Modalidad;
  instalacion: "autoservicio" | "presencial";
};
export type Linea = { id: string; nombre: string; cantidad: number; unitario: number; total: number; recurrente: boolean };
export type ResultadoHardware = {
  lineas: Linea[];
  /** Pago único del pedido: placas, tarjetas, equipos comprados, instalación y envío. */
  puntual: number;
  /** Cuota mensual de los equipos alquilados. */
  cuotaMes: number;
  /** Meses de permanencia del alquiler (0 si no hay). */
  permanencia: number;
  /** Lo que se paga en 36 meses: pago único más 36 cuotas. */
  coste36: number;
  /** Descuento de instalación por número de sedes, como fracción. */
  descuentoInstalacion: number;
};

const centimos = (euros: number) => Math.round(euros * 100);
const entero = (v: unknown, min: number, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

export function normalizar(d: DatosHardware, e: Partial<EntradaHardware>): EntradaHardware {
  const placas = d.articulos.filter((a) => a.tipo === "placa");
  const equipos = d.articulos.filter((a) => a.tipo === "equipo");
  const modalidad: Modalidad = e.modalidad === "alquiler24" || e.modalidad === "alquiler36" ? e.modalidad : "compra";
  return {
    sedes: entero(e.sedes, 1, d.limites.sedes),
    puntosPorSede: entero(e.puntosPorSede, 0, d.limites.puntosPorSede),
    tarjetas: entero(e.tarjetas, 0, d.limites.tarjetas),
    placa: placas.some((p) => p.id === e.placa) ? (e.placa as string) : placas[0]!.id,
    equipo: equipos.some((q) => q.id === e.equipo) ? (e.equipo as string) : "ninguno",
    equiposPorSede: entero(e.equiposPorSede, 0, d.limites.equiposPorSede),
    modalidad,
    instalacion: e.instalacion === "presencial" ? "presencial" : "autoservicio",
  };
}

export function descuentoPorSedes(d: DatosHardware, sedes: number): number {
  return d.instalacion.descuentoSedes.reduce((m, t) => (sedes >= t.desde && t.descuento > m ? t.descuento : m), 0);
}

export function calcularHardware(d: DatosHardware, entrada: Partial<EntradaHardware>): ResultadoHardware {
  const e = normalizar(d, entrada);
  const lineas: Linea[] = [];
  const poner = (id: string, nombre: string, cantidad: number, unitario: number, recurrente = false) => {
    if (cantidad > 0) lineas.push({ id, nombre, cantidad, unitario, total: (centimos(unitario) * cantidad) / 100, recurrente });
  };
  const puntos = e.sedes * e.puntosPorSede;
  const placa = d.articulos.find((a) => a.id === e.placa)!;
  poner(placa.id, placa.nombre, puntos, placa.venta);
  const tarjeta = d.articulos.find((a) => a.tipo === "tarjeta");
  if (tarjeta) poner(tarjeta.id, tarjeta.nombre, e.tarjetas, tarjeta.venta);
  const equipo = d.articulos.find((a) => a.id === e.equipo);
  const unidades = equipo ? e.sedes * e.equiposPorSede : 0;
  let permanencia = 0;
  if (equipo && unidades > 0) {
    if (e.modalidad === "compra") poner(equipo.id, equipo.nombre, unidades, equipo.venta);
    else {
      permanencia = e.modalidad === "alquiler24" ? 24 : 36;
      poner(equipo.id, equipo.nombre, unidades, equipo.alquiler?.[String(permanencia)] ?? 0, true);
    }
  }
  const descuento = descuentoPorSedes(d, e.sedes);
  if (e.instalacion === "presencial") {
    const base = centimos(d.instalacion.visitaSede) * e.sedes + centimos(d.instalacion.puntoControl) * puntos;
    const rebaja = Math.round(base * descuento);
    lineas.push({ id: "instalacion", nombre: "Instalación presencial", cantidad: 1, unitario: base / 100, total: base / 100, recurrente: false });
    if (rebaja > 0) lineas.push({ id: "descuento-sedes", nombre: "Bonificación por número de sedes", cantidad: 1, unitario: -rebaja / 100, total: -rebaja / 100, recurrente: false });
  }
  const hayEnvio = lineas.some((l) => !["instalacion", "descuento-sedes"].includes(l.id));
  if (hayEnvio) poner("envio", "Envío a cada sede", e.sedes, d.instalacion.envioSede);
  const puntual = lineas.filter((l) => !l.recurrente).reduce((s, l) => s + centimos(l.total), 0) / 100;
  const cuotaMes = lineas.filter((l) => l.recurrente).reduce((s, l) => s + centimos(l.total), 0) / 100;
  return { lineas, puntual, cuotaMes, permanencia, coste36: (centimos(puntual) + centimos(cuotaMes) * 36) / 100, descuentoInstalacion: e.instalacion === "presencial" ? descuento : 0 };
}

/** Lo que se cobra por un equipo alquilado que no se devuelve, según los meses cumplidos. */
export function valorRescate(d: DatosHardware, precioVenta: number, mesesCumplidos: number): number {
  const m = Math.max(0, mesesCumplidos);
  const fraccion = Math.max(d.valorRescate.suelo, 1 - m / d.valorRescate.meses);
  return Math.round(precioVenta * fraccion * 100) / 100;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** «2026-12-19» a «19 de diciembre de 2026». Si el formato no es AAAA-MM-DD devuelve el texto tal cual. */
export function fechaLarga(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const mes = m ? MESES[Number(m[2]) - 1] : undefined;
  return m && mes ? `${Number(m[3])} de ${mes} de ${m[1]}` : iso;
}

/** Texto único de la nota de precios: sustituye {fecha} por la fecha de hardware.json en formato largo. */
export function textoNotaPrecios(plantilla: string, d: Pick<DatosHardware, "fechaPrecios">): string {
  return plantilla.replace(/\{fecha\}/g, fechaLarga(d.fechaPrecios ?? ""));
}

const cifra = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ","));

/** Todos los precios de los artículos (compra y cuotas de alquiler), sin repetir. */
export function preciosDeArticulos(d: DatosHardware): number[] {
  return [...new Set(d.articulos.flatMap((a) => [a.venta, ...Object.values(a.alquiler ?? {})]))];
}

/** ¿El texto muestra el precio de algún artículo de hardware («10,50 €», «390 €», «26,00 €»…)? */
export function muestraPreciosHardware(texto: string, d: DatosHardware): boolean {
  return preciosDeArticulos(d).some((v) => new RegExp(`(?<![\\d,.])${cifra(v).replace(",", "\\,")}(?:,00)?[\\s\\u00a0]?€`).test(texto));
}
