"use client";

// Piezas comunes de las pantallas de pausas de la consola: pestañas, comprobación del módulo y permisos.
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { clasePestana } from "@/componentes/activos/comun";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";

const PESTANAS = [["/consola/incidencias", "Incidencias del día"], ["/consola/pausas", "Horas netas y pausas"], ["/consola/pausas/ajustes", "Ajustes"]] as const;

export function MarcoPausas({ activa, titulo, acciones, children, testid }: { activa: string; titulo: string; acciones?: ReactNode; children: ReactNode; testid: string }) {
  const { perfil } = useSesionLista();
  const r = useRouter();
  if (!perfil.modulos.includes("pausas")) return <Aviso tipo="info">El módulo de pausas e incidencias no está contratado. La plataforma lo activa para tu empresa.</Aviso>;
  return (
    <div className="pila" data-testid={testid}>
      <div className="cabecera-pagina"><h1>{titulo}</h1><div className="espacio" />{acciones}</div>
      <div className={clasePestana} role="tablist" aria-label="Pausas e incidencias">
        {PESTANAS.map(([href, t]) => <button key={href} role="tab" aria-selected={activa === href} onClick={() => { if (activa !== href) r.push(href); }}>{t}</button>)}
      </div>
      {children}
    </div>
  );
}

/** Quien gestiona (resuelve y cambia ajustes): administrador con segundo factor o supervisor. El dispatcher solo mira. */
export function usePermisosPausas() {
  const { perfil } = useSesionLista();
  const d = useDatosConsola();
  const esAdmin = perfil.rol === "admin_tenant" && perfil.mfa;
  const puedeGestionar = esAdmin || perfil.rol === "supervisor";
  return { esAdmin, puedeGestionar, sedes: d.sedes, trabajadores: d.trabajadores, cargando: d.cargando };
}
