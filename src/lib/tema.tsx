"use client";

// Tema claro u oscuro. Por defecto la aplicación es clara; la persona puede elegir el oscuro y se recuerda en este
// navegador (solo comodidad, como la sede activa). La clase «dark» va en <html>; un guion en la cabecera de
// src/app/layout.tsx la pone antes de pintar para que no haya parpadeo.
import { useCallback, useSyncExternalStore } from "react";

export type Tema = "claro" | "oscuro";
export const CLAVE_TEMA = "kanten.tema";
/** Se ejecuta en la cabecera, antes de pintar. Ante cualquier fallo del almacenamiento se queda el tema claro. */
export const GUION_TEMA = `try{if(localStorage.getItem("${CLAVE_TEMA}")==="oscuro")document.documentElement.classList.add("dark")}catch(e){}`;

const suscriptores = new Set<() => void>();
const instantanea = (): Tema => (document.documentElement.classList.contains("dark") ? "oscuro" : "claro");
const alServidor = (): Tema => "claro";
const suscribir = (f: () => void) => { suscriptores.add(f); return () => { suscriptores.delete(f); }; };

export function fijarTema(t: Tema): void {
  document.documentElement.classList.toggle("dark", t === "oscuro");
  try { localStorage.setItem(CLAVE_TEMA, t); } catch { /* sin almacenamiento: el cambio vale para esta visita */ }
  suscriptores.forEach((f) => f());
}

export function useTema(): [Tema, (t: Tema) => void, () => void] {
  const tema = useSyncExternalStore(suscribir, instantanea, alServidor);
  const alternar = useCallback(() => fijarTema(instantanea() === "oscuro" ? "claro" : "oscuro"), []);
  return [tema, fijarTema, alternar];
}
