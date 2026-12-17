"use client";

// Piezas comunes de las pantallas de horas por cliente: pestañas, comprobación del módulo y permisos que da el servidor.
import { useCallback, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { clasePestana } from "@/componentes/activos/comun";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { horas } from "@/horas/api";
import type { PermisosHoras } from "@/horas/tipos";

const PESTANAS = [
  ["/consola/rentabilidad", "Rentabilidad"], ["/consola/rentabilidad/servicios", "Clientes y servicios"],
  ["/consola/rentabilidad/imputacion", "Imputación de horas"], ["/consola/rentabilidad/ajustes", "Ajustes y costes"],
] as const;

export function NavHoras({ activa }: { activa: string }) {
  const r = useRouter();
  return (
    <div className={clasePestana} role="tablist" aria-label="Horas por cliente">
      {PESTANAS.map(([href, t]) => <button key={href} role="tab" aria-selected={activa === href} onClick={() => { if (activa !== href) r.push(href); }}>{t}</button>)}
    </div>
  );
}

const SIN: PermisosHoras = { informe: false, gestion: false, margen: false, coste_trabajador: false, ajustes: false };

/** Los permisos los decide el servidor: la pantalla solo los pregunta y se adapta. */
export function usePermisosHoras(): { permisos: PermisosHoras; listos: boolean } {
  const { cliente, perfil } = useSesionLista();
  const [p, setP] = useState<{ permisos: PermisosHoras; listos: boolean }>({ permisos: SIN, listos: false });
  const cargar = useCallback(async () => {
    if (!perfil.modulos.includes("rentabilidad")) { setP({ permisos: SIN, listos: true }); return; }
    try { setP({ permisos: await horas.permisos(cliente), listos: true }); } catch { setP({ permisos: SIN, listos: true }); }
  }, [cliente, perfil.modulos]);
  useCargaDiferida(cargar);
  return p;
}

export function MarcoHoras({ activa, titulo, acciones, children, testid }: { activa: string; titulo: string; acciones?: ReactNode; children: ReactNode; testid: string }) {
  const { perfil } = useSesionLista();
  if (!perfil.modulos.includes("rentabilidad")) return <Aviso tipo="info">El módulo de horas por cliente y rentabilidad no está contratado. La plataforma lo activa para tu empresa.</Aviso>;
  return (
    <div className="pila" data-testid={testid}>
      <div className="cabecera-pagina"><h1>{titulo}</h1><div className="espacio" />{acciones}</div>
      <NavHoras activa={activa} />
      {children}
    </div>
  );
}

export const hoy = (): string => new Date().toISOString().slice(0, 10);
export const primeroDeMes = (d = new Date()): string => new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1)).toISOString().slice(0, 10);
export const finDeMes = (d = new Date()): string => new Date(Date.UTC(d.getFullYear(), d.getMonth() + 1, 0)).toISOString().slice(0, 10);
