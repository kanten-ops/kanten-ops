"use client";

// Periodo de gracia de arranque dentro de la consola. Es solo del administrador de la empresa: el resto de roles vuelve a su pantalla de inicio.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import PanelGracia from "@/componentes/gracia/PanelGracia";
import { destinoPorRol } from "@/lib/rutas";
import { useSesion } from "@/lib/sesion";

export default function PaginaGracia() {
  const { estado } = useSesion();
  const router = useRouter();
  const noEsAdmin = estado.fase === "lista" && estado.perfil.rol !== "admin_tenant";
  useEffect(() => {
    if (noEsAdmin && estado.fase === "lista") router.replace(destinoPorRol(estado.perfil.rol));
  }, [noEsAdmin, estado, router]);
  if (estado.fase !== "lista" || noEsAdmin) return null;
  return <PanelGracia />;
}
