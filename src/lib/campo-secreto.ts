// Lógica pura del campo secreto con «ojo» (src/componentes/CampoSecreto.tsx). Está aparte para poder probarla sin navegador.

/** Una contraseña se queda como la dejó la persona; un código se vuelve a ocultar al salir del campo. */
export type TipoSecreto = "contrasena" | "codigo";

/** Palabra que acompaña al botón del ojo si el campo no indica otra («clave», por ejemplo). */
export const OBJETO_POR_TIPO: Record<TipoSecreto, string> = { contrasena: "contraseña", codigo: "código" };

/** Texto accesible del botón: dice lo que hará al pulsarlo («Mostrar contraseña» u «Ocultar contraseña»). */
export function etiquetaOjo(visible: boolean, objeto: string): string {
  return `${visible ? "Ocultar" : "Mostrar"} ${objeto}`;
}

/**
 * Tipo de entrada que se pinta. Una contraseña alterna entre `password` y `text`, que es lo que los gestores de contraseñas
 * esperan. Un código se pinta como `text` con una máscara de CSS cuando el navegador la admite, para que ningún gestor lo
 * confunda con una contraseña y siga ofreciendo el autocompletado del código de un solo uso; si no la admite, usa `password`.
 */
export function tipoDeEntrada(tipo: TipoSecreto, visible: boolean, mascaraCss: boolean): "password" | "text" {
  if (visible) return "text";
  if (tipo === "codigo" && mascaraCss) return "text";
  return "password";
}

/** Un código oculto con máscara de CSS necesita la clase que la aplica; con `password` real no hace falta. */
export function usaMascaraCss(tipo: TipoSecreto, visible: boolean, mascaraCss: boolean): boolean {
  return tipo === "codigo" && mascaraCss && !visible;
}

/** Visibilidad después de que el foco salga del campo y de su botón. Solo los códigos se vuelven a ocultar. */
export function visibleTrasSalir(tipo: TipoSecreto, visible: boolean): boolean {
  return tipo === "codigo" ? false : visible;
}

/** Si el foco pasa de una pieza del campo a otra (del texto al ojo y al revés), no se considera salida. */
export function esSalidaReal(contiene: (nodo: unknown) => boolean, destino: unknown): boolean {
  return !(destino && contiene(destino));
}
