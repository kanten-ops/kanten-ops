// Lectura y suscripción al estado global de las animaciones desde los componentes de cliente. El estado vive en el
// atributo data-anim de <html> (lo escribe el componente Animaciones) y cada cambio se avisa con un evento del
// documento. No usa almacenamiento del navegador: el estado se pierde al recargar y vuelve a su valor inicial.
import type { EstadoAnimacion } from "./animacion";

export const EVENTO_ANIMACION = "ops-animacion";

/** Estado actual, o cadena vacía si todavía no se ha arrancado (antes de hidratar). */
export function leerEstado(): EstadoAnimacion | "" {
  const v = document.documentElement.dataset.anim;
  return v === "marcha" || v === "pausa" || v === "quieta" ? v : "";
}
export const estadoServidor = (): "" => "";

export function suscribirEstado(aviso: () => void): () => void {
  document.addEventListener(EVENTO_ANIMACION, aviso);
  return () => document.removeEventListener(EVENTO_ANIMACION, aviso);
}
