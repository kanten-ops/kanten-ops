"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CanjearInvitacion } from "@/componentes/altas/CanjeCodigo";

function Contenido() {
  const c = useSearchParams().get("c") ?? "";
  return <CanjearInvitacion codigoInicial={c} />;
}

export default function Invitacion() {
  return <Suspense fallback={<main className="acceso"><p role="status" className="suave">Cargando…</p></main>}><Contenido /></Suspense>;
}
