"use client";

// La guía del primer día vive dentro del marco de la consola (menú lateral, cabecera y sede). Solo la ve el administrador de
// la empresa: el marco ya manda a quien no tiene sesión a /acceso; aquí se añade el aviso para el resto de roles.
import type { ReactNode } from "react";
import Aviso from "@/componentes/ui/Aviso";
import MarcoConsola from "@/componentes/consola/MarcoConsola";
import { useSesion } from "@/lib/sesion";

function Contenido({ children }: { children: ReactNode }) {
  const { estado } = useSesion();
  if (estado.fase !== "lista") return null;
  if (estado.perfil.rol !== "admin_tenant") return <div className="pila"><Aviso tipo="aviso">La guía del primer día es para quien administra la empresa.</Aviso></div>;
  return (
    <div className="pila" style={{ maxWidth: 880 }}>
      <header className="cabecera-pagina"><h1>Tu primer día en OpskrOn</h1></header>
      {children}
    </div>
  );
}

export default function PrimerosPasosLayout({ children }: { children: ReactNode }) {
  return <MarcoConsola><Contenido>{children}</Contenido></MarcoConsola>;
}
