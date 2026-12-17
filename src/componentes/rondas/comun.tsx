"use client";

// Piezas comunes de las pantallas de rondas de la consola: pestañas, comprobación del módulo y permisos.
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { clasePestana } from "@/componentes/activos/comun";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";

const PESTANAS = [
  ["/consola/rondas", "Seguimiento"], ["/consola/rondas/puntos", "Puntos y etiquetas"], ["/consola/rondas/rutas", "Rutas"],
  ["/consola/rondas/calendario", "Calendario"], ["/consola/rondas/incidencias", "Incidencias"], ["/consola/rondas/informes", "Informes"],
] as const;

export function NavRondas({ activa }: { activa: string }) {
  const r = useRouter();
  return (
    <div className={clasePestana} role="tablist" aria-label="Rondas">
      {PESTANAS.map(([href, t]) => <button key={href} role="tab" aria-selected={activa === href} onClick={() => { if (activa !== href) r.push(href); }}>{t}</button>)}
    </div>
  );
}

/** Marco de cada pantalla: título, pestañas y la comprobación del módulo contratado. */
export function MarcoRondas({ activa, titulo, acciones, children, testid }: { activa: string; titulo: string; acciones?: ReactNode; children: ReactNode; testid: string }) {
  const { perfil } = useSesionLista();
  if (!perfil.modulos.includes("rondas")) return <Aviso tipo="info">El módulo de rondas no está contratado. La plataforma lo activa para tu empresa.</Aviso>;
  return (
    <div className="pila" data-testid={testid}>
      <div className="cabecera-pagina"><h1>{titulo}</h1><div className="espacio" />{acciones}</div>
      <NavRondas activa={activa} />
      {children}
    </div>
  );
}

/** Quien puede crear y cambiar: administrador con segundo factor, o supervisor (de su sede). */
export function usePermisosRondas() {
  const { perfil } = useSesionLista();
  const d = useDatosConsola();
  const esAdmin = perfil.rol === "admin_tenant" && perfil.mfa;
  const operador = esAdmin || perfil.rol === "supervisor" || perfil.rol === "dispatcher";
  return { esAdmin, puedeEditar: esAdmin || perfil.rol === "supervisor", operador, sedeId: d.sedeId, sedes: d.sedes, zonas: d.zonas, trabajadores: d.trabajadores, puestos: d.puestos, cargando: d.cargando };
}
