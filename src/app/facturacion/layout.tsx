"use client";

// Las pantallas de facturación viven dentro del marco de la consola (menú lateral, cabecera, sede
// y sello del libro). Solo las ve el administrador de la empresa, con segundo factor: el marco ya
// manda a quien no tiene sesión a /acceso y a quien no es de la consola a su pantalla; aquí se
// añade el aviso para el supervisor y el dispatcher, que están en la consola pero no facturan.
import type { ReactNode } from "react";
import Aviso from "@/componentes/ui/Aviso";
import MarcoConsola from "@/componentes/consola/MarcoConsola";
import { useSesion } from "@/lib/sesion";
import { T } from "./textos";

function Contenido({ children }: { children: ReactNode }) {
  const { estado } = useSesion();
  if (estado.fase !== "lista") return null;
  if (estado.perfil.rol !== "admin_tenant") return <div className="pila"><Aviso tipo="aviso">{T.soloAdmin}</Aviso></div>;
  return (
    <div className="pila" style={{ maxWidth: 880 }}>
      <header className="cabecera-pagina"><h1>{T.titulo}</h1></header>
      {children}
    </div>
  );
}

export default function FacturacionLayout({ children }: { children: ReactNode }) {
  return <MarcoConsola><Contenido>{children}</Contenido></MarcoConsola>;
}
