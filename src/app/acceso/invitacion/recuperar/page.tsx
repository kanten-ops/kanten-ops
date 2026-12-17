"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { RecuperarAcceso } from "@/componentes/altas/CanjeCodigo";

function Contenido() {
  const c = useSearchParams().get("c") ?? "";
  return <RecuperarAcceso codigoInicial={c} />;
}

export default function Recuperar() {
  return <Suspense fallback={<main className="acceso"><p role="status" className="suave">Cargando…</p></main>}><Contenido /></Suspense>;
}
