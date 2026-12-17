"use client";

// Datos de gestión que comparten las pantallas de la consola: sedes, personas, equipos, miembros y
// puestos. Se leen de las vistas del esquema api, que pasan por las políticas de cada tabla: cada
// rol recibe solo lo suyo. La sede activa se recuerda en este navegador (solo comodidad).
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useCargaDiferida } from "./efectos";
import { leer } from "./api";
import { useSesionLista } from "./sesion";
import type { Equipo, EquipoMiembro, Puesto, Sede, Trabajador, Zona } from "./tipos";

interface Datos {
  cargando: boolean;
  error: string | null;
  sedes: Sede[];
  zonas: Zona[];
  trabajadores: Trabajador[];
  equipos: Equipo[];
  miembros: EquipoMiembro[];
  puestos: Puesto[];
  sedeId: string | null;
  fijarSede: (id: string) => void;
  recargar: () => Promise<void>;
  /** Quien puede crear, editar y borrar: administrador con segundo factor. */
  esAdmin: boolean;
  /** Quien puede planificar y gestionar equipos y puestos. */
  puedeGestionar: boolean;
}

const vacio: Datos = {
  cargando: true, error: null, sedes: [], zonas: [], trabajadores: [], equipos: [], miembros: [], puestos: [],
  sedeId: null, fijarSede: () => {}, recargar: async () => {}, esAdmin: false, puedeGestionar: false,
};
const Contexto = createContext<Datos>(vacio);
const CLAVE_SEDE = "kanten.sede-activa";

export function ProveedorDatosConsola({ children }: { children: ReactNode }) {
  const { perfil, cliente } = useSesionLista();
  const [estado, setEstado] = useState({ cargando: true, error: null as string | null, sedes: [] as Sede[], zonas: [] as Zona[], trabajadores: [] as Trabajador[], equipos: [] as Equipo[], miembros: [] as EquipoMiembro[], puestos: [] as Puesto[] });
  const [sedeId, setSedeId] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      const [sedes, zonas, trabajadores, equipos, miembros, puestos] = await Promise.all([
        leer<Sede>(cliente.from("sedes").select("*").order("nombre")),
        leer<Zona>(cliente.from("zonas").select("*").order("nombre")),
        leer<Trabajador>(cliente.from("trabajadores").select("*")),
        leer<Equipo>(cliente.from("equipos").select("*").order("nombre")),
        leer<EquipoMiembro>(cliente.from("equipo_miembros").select("*")),
        leer<Puesto>(cliente.from("puestos").select("*").order("nombre")),
      ]);
      setEstado({ cargando: false, error: null, sedes, zonas, trabajadores, equipos, miembros, puestos });
      setSedeId((actual) => {
        if (actual && sedes.some((s) => s.id === actual)) return actual;
        let guardada: string | null = null;
        try { guardada = localStorage.getItem(CLAVE_SEDE); } catch { /* sin almacenamiento: no pasa nada */ }
        return sedes.find((s) => s.id === guardada)?.id ?? sedes[0]?.id ?? null;
      });
    } catch (e) {
      setEstado((s) => ({ ...s, cargando: false, error: (e as Error).message }));
    }
  }, [cliente]);

  useCargaDiferida(recargar);

  const fijarSede = useCallback((id: string) => {
    setSedeId(id);
    try { localStorage.setItem(CLAVE_SEDE, id); } catch { /* sin almacenamiento */ }
  }, []);

  const esAdmin = perfil.rol === "admin_tenant" && perfil.mfa;
  const puedeGestionar = esAdmin || perfil.rol === "supervisor";
  const valor = useMemo<Datos>(() => ({ ...estado, sedeId, fijarSede, recargar, esAdmin, puedeGestionar }), [estado, sedeId, fijarSede, recargar, esAdmin, puedeGestionar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useDatosConsola = () => useContext(Contexto);
