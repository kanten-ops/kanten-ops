"use client";

// Estado de la gracia con su cuenta atrás. La hora de partida es la del servidor y el avance, el del reloj monótono del navegador
// (performance.now), de modo que un dispositivo con la hora mal puesta no adelanta ni atrasa el vencimiento. Se refresca cada minuto y
// justo al llegar a cero. Nada se guarda en el navegador: ni el estado, ni los avisos, ni las fechas.
import { useCallback, useEffect, useState } from "react";
import { aErrorApi } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { graciaApi } from "@/gracia/api";
import { mensajeGracia, relojDe, segundosHasta, type RelojServidor } from "@/gracia/logica";
import type { ResumenGracia } from "@/gracia/tipos";

export interface EstadoCuentaAtras {
  resumen: ResumenGracia | null;
  /** Segundos que quedan hasta el vencimiento según la hora del servidor; 0 si no hay gracia en curso. */
  segundos: number;
  error: string;
  cargando: boolean;
  recargar: () => Promise<void>;
  /** Pone el resumen que devolvió una acción, sin otra llamada. */
  poner: (r: ResumenGracia) => void;
}

const CADA_MINUTO = 60_000;

export function useGracia(): EstadoCuentaAtras {
  const { cliente } = useSesionLista();
  const [resumen, setResumen] = useState<ResumenGracia | null>(null);
  const [reloj, setReloj] = useState<RelojServidor | null>(null);
  const [ahora, setAhora] = useState(0);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);

  const poner = useCallback((r: ResumenGracia) => {
    const m = performance.now();
    setReloj(relojDe(r.ahora, m));
    setAhora(m);
    setResumen(r);
    setError("");
  }, []);

  const recargar = useCallback(async () => {
    try {
      poner(await graciaApi.estado(cliente));
    } catch (e) {
      const err = aErrorApi(e);
      setError(mensajeGracia(err.codigo, err.detalle, err.message));
    } finally { setCargando(false); }
  }, [cliente, poner]);
  useCargaDiferida(recargar);

  useEffect(() => {
    const id = window.setInterval(() => setAhora(performance.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    const id = window.setInterval(() => void recargar(), CADA_MINUTO);
    return () => window.clearInterval(id);
  }, [recargar]);

  const segundos = resumen && reloj && resumen.estado === "en_gracia" ? segundosHasta(resumen.vence_en, reloj, Math.max(ahora, reloj.monotonoMs)) : 0;

  // Al llegar a cero se vuelve a preguntar al servidor, que es quien dice que venció.
  const enGracia = resumen?.estado === "en_gracia";
  useEffect(() => {
    if (!enGracia || segundos > 0) return;
    const id = window.setTimeout(() => void recargar(), 1500);
    return () => window.clearTimeout(id);
  }, [enGracia, segundos, recargar]);

  return { resumen, segundos, error, cargando, recargar, poner };
}
