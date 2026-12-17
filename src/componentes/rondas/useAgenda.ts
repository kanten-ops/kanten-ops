"use client";

// Agenda de rondas del trabajador: las de ayer a pasado mañana, con copia cifrada en el teléfono para consultarlas sin red.
import { useCallback, useState } from "react";
import { useBandeja } from "@/componentes/activos/ProveedorBandeja";
import { aErrorApi, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import type { RondaAgenda } from "@/rondas/tipos";

const CLAVE = "rondas-agenda";

export function useAgenda() {
  const { cliente } = useSesionLista();
  const { lista, leerCache, guardarCache, version } = useBandeja();
  const [rondas, setRondas] = useState<RondaAgenda[] | null>(null);
  const [copiaDe, setCopiaDe] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    if (!lista) return;
    try {
      const d = await llamar<RondaAgenda[]>(cliente, "ron_mis_rondas", { p_desde: new Date(Date.now() - 36 * 3600_000).toISOString(), p_hasta: new Date(Date.now() + 60 * 3600_000).toISOString() });
      setRondas(d); setCopiaDe(null); setError(null);
      await guardarCache(CLAVE, d);
    } catch (e) {
      const err = aErrorApi(e);
      const c = await leerCache<RondaAgenda[]>(CLAVE);
      if (c) { setRondas(c.valor); setCopiaDe(c.guardado); setError(null); }
      else { setRondas([]); setError(err.sinRed ? "Sin conexión y sin copia de tus rondas en el móvil." : err.message); }
    }
  }, [cliente, lista, leerCache, guardarCache]);
  useCargaDiferida(useCallback(() => { void version; return recargar(); }, [recargar, version]));
  return { rondas, copiaDe, error, recargar };
}
