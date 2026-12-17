import datos from "../datos/precios.json";
export { calcular, modalidadDe, type ResultadoPrecio } from "./calculo";

// Precios de ejemplo de la maqueta, sin compromiso. Se cambian editando src/datos/precios.json.
// Las cifras coinciden con las del catálogo de cobro de la aplicación (una prueba lo comprueba).
export type DatosPrecios = typeof datos;
export const precios: DatosPrecios = datos;

export function euros(n: number, decimales = 0) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(n);
}
