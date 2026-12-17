"use client";

// Piezas comunes de las pantallas de pausas de la consola: pestañas, comprobación del módulo y permisos. Migrado a shadcn/ui (bloque UI).
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import Alerta from "@/componentes/ui/Alerta";
import { Tabs, TabsList, TabsTrigger } from "@/componentes/ui/shadcn/tabs";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";

const PESTANAS = [["/consola/incidencias", "Incidencias del día"], ["/consola/pausas", "Horas netas y pausas"], ["/consola/pausas/ajustes", "Ajustes"]] as const;

export function MarcoPausas({ activa, titulo, acciones, children, testid }: { activa: string; titulo: string; acciones?: ReactNode; children: ReactNode; testid: string }) {
  const { perfil } = useSesionLista();
  const r = useRouter();
  if (!perfil.modulos.includes("pausas")) return <Alerta tipo="info">El módulo de pausas e incidencias no está contratado. La plataforma lo activa para tu empresa.</Alerta>;
  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid={testid}>
      <div className="flex flex-wrap items-center gap-3"><h1 className="mr-auto text-[22px] font-bold">{titulo}</h1>{acciones}</div>
      <Tabs value={activa} onValueChange={(href) => { if (activa !== href) r.push(href); }}>
        <TabsList aria-label="Pausas e incidencias" className="h-auto flex-wrap">
          {PESTANAS.map(([href, t]) => <TabsTrigger key={href} value={href}>{t}</TabsTrigger>)}
        </TabsList>
      </Tabs>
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
