"use client";

// Marco común de las pantallas de coordinación (consola del dispatcher): título, pestañas entre sus cinco pantallas y el aviso de
// que esta consola es del dispatcher. Lo que cada pantalla deja hacer lo decide la base; aquí solo se ordena y se explica.
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Alerta from "@/componentes/ui/Alerta";
import { Button } from "@/componentes/ui/shadcn/button";
import { Tabs, TabsList, TabsTrigger } from "@/componentes/ui/shadcn/tabs";
import { PANTALLAS_COORDINACION } from "@/coordinacion/logica";
import { destinoPorRol } from "@/lib/rutas";
import { useSesionLista } from "@/lib/sesion";

export const TACTIL = "min-h-11";

export function MarcoCoordinacion({ activa, titulo, descripcion, acciones, children, testid }: {
  activa: string; titulo: string; descripcion?: string; acciones?: ReactNode; children: ReactNode; testid: string;
}) {
  const { perfil } = useSesionLista();
  const r = useRouter();
  if (perfil.rol !== "dispatcher") {
    return (
      <div className="flex max-w-[640px] flex-col gap-3" data-testid="coordinacion-solo-dispatcher">
        <Alerta tipo="info">La consola de coordinación es del dispatcher. Tu pantalla de inicio es otra.</Alerta>
        <Button asChild variant="outline" className={`${TACTIL} self-start`}><Link href={destinoPorRol(perfil.rol)}>Ir a mi pantalla de inicio</Link></Button>
      </div>
    );
  }
  const visibles = PANTALLAS_COORDINACION.filter((p) => !p.modulo || perfil.modulos.includes(p.modulo));
  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid={testid}>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-[22px] font-bold">{titulo}</h1>
        {acciones}
      </div>
      {descripcion ? <p className="max-w-[75ch] text-muted-foreground">{descripcion}</p> : null}
      <Tabs value={activa} onValueChange={(href) => { if (activa !== href) r.push(href); }}>
        <TabsList aria-label="Coordinación" className="h-auto flex-wrap">
          {visibles.map((p) => <TabsTrigger key={p.href} value={p.href} className={TACTIL}>{p.texto}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      {children}
    </div>
  );
}

/** Aviso de un bloque cuyo módulo no está contratado: lo dice y no esconde el resto de la pantalla. */
export function SinModulo({ nombre }: { nombre: string }) {
  return <Alerta tipo="info">{nombre} no está contratado en tu empresa, así que esta parte no tiene datos. Lo activa el administrador desde Facturación.</Alerta>;
}
