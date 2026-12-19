"use client";

// Puerta de la app del trabajador: la primera vez que entra una persona (y cada vez que cambia la versión del texto) se le muestra «Cómo
// se usan tus datos» antes de lo demás. Solo informa y anota la lectura: no es un consentimiento.
//
// Sin red no se puede comprobar ni anotar nada, y fichar no depende de la red (CLAUDE.md, sección 8): en ese caso la puerta se abre y se
// vuelve a comprobar al volver la conexión. Nada de esto se guarda en el navegador.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useCargaDiferida, useConRed } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { privacidadApi } from "@/privacidad/api";
import { VERSION_INFORMACION } from "@/privacidad/textos";
import InformacionDatos from "./InformacionDatos";

type Estado = "cargando" | "pendiente" | "leida" | "sin_comprobar";

/** Cuánto se espera a que el servidor conteste antes de abrir la puerta: no se bloquea el fichaje por una red lenta. */
const ESPERA_MS = 4000;

export default function PuertaInformacion({ children }: { children: ReactNode }) {
  const { cliente } = useSesionLista();
  const conRed = useConRed();
  const [estado, setEstado] = useState<Estado>("cargando");

  const comprobar = useCallback(async () => {
    if (!navigator.onLine) { setEstado("sin_comprobar"); return; }
    try {
      const r = await Promise.race([
        privacidadApi.lectura(cliente, VERSION_INFORMACION),
        new Promise<null>((fin) => setTimeout(() => fin(null), ESPERA_MS)),
      ]);
      setEstado(r === null ? "sin_comprobar" : r.leida ? "leida" : "pendiente");
    } catch {
      setEstado("sin_comprobar");
    }
  }, [cliente]);
  useCargaDiferida(comprobar);
  // Si no se pudo comprobar, se reintenta al volver la red.
  useEffect(() => {
    if (conRed && estado === "sin_comprobar") { const t = setTimeout(() => void comprobar(), 0); return () => clearTimeout(t); }
  }, [conRed, estado, comprobar]);

  if (estado === "cargando") return <p role="status" className="suave">Cargando…</p>;
  if (estado === "pendiente") return <InformacionDatos modo="puerta" onConfirmada={() => setEstado("leida")} />;
  return <>{children}</>;
}
