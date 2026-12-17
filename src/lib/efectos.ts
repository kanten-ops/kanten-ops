"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Lanza una carga de datos al montar (y cuando cambia `cargar`) sin actualizar el estado dentro del
 * propio efecto: la llamada se difiere un turno y se cancela si el componente se desmonta antes.
 */
export function useCargaDiferida(cargar: () => void | Promise<void>): void {
  useEffect(() => {
    const t = setTimeout(() => void cargar(), 0);
    return () => clearTimeout(t);
  }, [cargar]);
}

function suscribirRed(avisar: () => void) {
  window.addEventListener("online", avisar);
  window.addEventListener("offline", avisar);
  return () => {
    window.removeEventListener("online", avisar);
    window.removeEventListener("offline", avisar);
  };
}

/** Estado de la red del navegador. En el servidor se supone que hay red. */
export function useConRed(): boolean {
  return useSyncExternalStore(suscribirRed, () => navigator.onLine, () => true);
}

function suscribirReloj(avisar: () => void) {
  const id = window.setInterval(avisar, 30_000);
  return () => window.clearInterval(id);
}
let ultimoAhora = 0;
/** Hora actual en milisegundos, refrescada cada 30 segundos (el render no llama a Date.now directamente). */
export function useAhora(): number {
  return useSyncExternalStore(
    suscribirReloj,
    () => { const t = Math.floor(Date.now() / 30_000) * 30_000; if (t !== ultimoAhora) ultimoAhora = t; return ultimoAhora; },
    () => 0,
  );
}
