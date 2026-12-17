"use client";

import { useCallback, useEffect, useState } from "react";
import { aErrorApi, leer, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { useAlmacen } from "./useAlmacen";
import {
  AJUSTE_POR_DEFECTO, ROTULO_ESTADO, type ActivoFila, type AjusteEmpresa, type Categoria, type EstadoActivo, type IncidenciaFila, type PrestamoFila, type ReservaFila,
  type ResumenActivos, type Ubicacion,
} from "@/activos/tipos";
import { useBandejaOpcional } from "./ProveedorBandeja";
import estilos from "./activos.module.css";

export const Estado = ({ e }: { e: EstadoActivo }) => <span className={estilos.estado} data-e={e}>{ROTULO_ESTADO[e]}</span>;

export interface DatosActivos {
  cargando: boolean; error: string | null; desdeCopia: boolean; copiaDe: number | null;
  activos: ActivoFila[]; categorias: Categoria[]; ubicaciones: Ubicacion[]; prestamos: PrestamoFila[]; incidencias: IncidenciaFila[]; reservas: ReservaFila[]; ajuste: AjusteEmpresa; resumen: ResumenActivos | null;
  recargar: () => Promise<void>;
}
const VACIO: Omit<DatosActivos, "recargar"> = { cargando: true, error: null, desdeCopia: false, copiaDe: null, activos: [], categorias: [], ubicaciones: [], prestamos: [], incidencias: [], reservas: [], ajuste: AJUSTE_POR_DEFECTO, resumen: null };

/**
 * Inventario de la sede y todo lo que cuelga de él. En la app del trabajador, si no hay red, se recupera la
 * última copia cifrada guardada en el teléfono (solo lectura) y se avisa de ello.
 */
export function useDatosActivos(sedeId: string | null, version = 0): DatosActivos {
  const { cliente } = useSesionLista();
  const bandeja = useBandejaOpcional();
  const [d, setD] = useState<Omit<DatosActivos, "recargar">>(VACIO);
  const guardarCache = bandeja?.guardarCache;
  const leerCache = bandeja?.leerCache;
  const lista = bandeja?.lista ?? true;

  const recargar = useCallback(async () => {
    if (!sedeId || !lista) return;
    try {
      const [activos, categorias, ubicaciones, prestamos, incidencias, reservas, ajustes, resumen] = await Promise.all([
        leer<ActivoFila>(cliente.from("act_activos").select("*").eq("sede_id", sedeId).order("codigo")),
        leer<Categoria>(cliente.from("act_categorias").select("*").order("nombre")),
        leer<Ubicacion>(cliente.from("act_ubicaciones").select("*").eq("sede_id", sedeId).order("nombre")),
        leer<PrestamoFila>(cliente.from("act_prestamos").select("*").eq("sede_id", sedeId).order("salida_en", { ascending: false })),
        leer<IncidenciaFila>(cliente.from("act_incidencias").select("*").eq("sede_id", sedeId).order("creada_en", { ascending: false })),
        leer<ReservaFila>(cliente.from("act_reservas").select("*").eq("sede_id", sedeId).order("desde")),
        leer<AjusteEmpresa>(cliente.from("act_ajuste").select("*")),
        llamar<ResumenActivos>(cliente, "act_resumen_activos", { p_sede: sedeId }),
      ]);
      const ajuste = ajustes[0] ?? AJUSTE_POR_DEFECTO;
      const nuevo = { cargando: false, error: null, desdeCopia: false, copiaDe: null, activos, categorias, ubicaciones, prestamos, incidencias, reservas, ajuste, resumen };
      setD(nuevo);
      void guardarCache?.(`activos-${sedeId}`, nuevo);
    } catch (e) {
      const err = aErrorApi(e);
      const copia = err.sinRed && leerCache ? await leerCache<Omit<DatosActivos, "recargar">>(`activos-${sedeId}`) : null;
      if (copia) setD({ ...VACIO, ...copia.valor, cargando: false, error: null, desdeCopia: true, copiaDe: copia.guardado });
      else setD((x) => ({ ...x, cargando: false, error: err.message }));
    }
  }, [cliente, sedeId, guardarCache, leerCache, lista]);

  useCargaDiferida(recargar);
  useEffect(() => {
    if (version === 0) return;
    const t = setTimeout(() => void recargar(), 0);
    return () => clearTimeout(t);
  }, [version, recargar]);
  return { ...d, recargar };
}

/** Foto o firma guardada: de la base o de Storage, con la huella comprobada. Si no coincide, se avisa. */
export function ArchivoImg({ id, alt, className, estilo }: { id: string | null; alt: string; className?: string; estilo?: React.CSSProperties }) {
  const almacen = useAlmacen();
  const [res, setRes] = useState<{ src: string; integro: boolean } | null>(null);
  useEffect(() => {
    if (!id) return;
    let vivo = true;
    almacen.leer(id).then((r) => vivo && setRes(r)).catch(() => {});
    return () => { vivo = false; };
  }, [almacen, id]);
  if (!res) return <span className="suave">{id ? "Cargando imagen…" : "Sin imagen"}</span>;
  if (!res.integro) return <span className="suave" role="alert" data-testid="archivo-alterado">Archivo alterado: no coincide con su huella.</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={res.src} alt={alt} className={className} style={estilo} />;
}

export const bajaExistencia = (a: ActivoFila) => a.stock_bajo && a.estado !== "baja";
export const clasePestana = estilos.pestanas;
export { estilos };
