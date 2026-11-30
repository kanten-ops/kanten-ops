import datos from "../datos/precios.json";

// Precios de ejemplo de la maqueta, sin compromiso. Se cambian editando src/datos/precios.json.
export type DatosPrecios = typeof datos;
export const precios: DatosPrecios = datos;

export function calcular(d: DatosPrecios, centros: number, trabajadores: number, modulos: string[]) {
  const porCentro = d.base.precioCentroMes + d.modulos.filter((m) => modulos.includes(m.id)).reduce((s, m) => s + m.precioCentroMes, 0);
  const total = Math.max(d.minimoMes, porCentro * Math.max(1, centros));
  return { porCentro, total, porTrabajador: total / Math.max(1, trabajadores) };
}

export function euros(n: number, decimales = 0) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(n);
}
