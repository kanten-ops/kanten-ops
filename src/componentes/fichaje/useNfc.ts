"use client";

import { useSyncExternalStore } from "react";
import { soportaLecturaNfc } from "@/plataforma/nfc";

const sinSuscripcion = () => () => {};

/** Verdadero si este teléfono o navegador puede leer etiquetas NFC (Chrome en Android o la app nativa). En el servidor y en la primera pintura es falso: no hay hidratación distinta. */
export function useNfcDisponible(): boolean {
  return useSyncExternalStore(sinSuscripcion, soportaLecturaNfc, () => false);
}
