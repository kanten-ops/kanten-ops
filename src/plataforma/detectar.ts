import { Capacitor } from "@capacitor/core";
import type { NombrePlataforma, Plataforma } from "./tipos.ts";

// Dice en qué plataforma corre la interfaz. Fuera del contenedor (navegador o PWA) devuelve «web».
export function detectarPlataforma(): Plataforma {
  const nombre = Capacitor.getPlatform() as NombrePlataforma;
  return { nombre, nativa: Capacitor.isNativePlatform() };
}
