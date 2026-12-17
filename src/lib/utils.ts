// Ayudante de clases de shadcn/ui (MIT, Copyright (c) 2023 shadcn): une nombres de clase y resuelve conflictos de Tailwind.
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...entradas: ClassValue[]): string {
  return twMerge(clsx(entradas));
}
