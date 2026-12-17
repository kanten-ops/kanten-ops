"use client";

import Link from "next/link";
import PanelInvitaciones from "@/componentes/altas/PanelInvitaciones";

export default function Invitaciones() {
  return (
    <>
      <div className="cabecera-pagina">
        <h1>Invitaciones y recuperación</h1>
        <div className="espacio" />
        <Link className="btn btn-s" href="/consola/altas">Volver a altas</Link>
      </div>
      <PanelInvitaciones />
    </>
  );
}
