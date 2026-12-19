"use client";

// Privacidad y derechos dentro de la consola. Quien administra la empresa atiende aquí las solicitudes de su equipo; el resto de roles
// de la consola ven sus propios derechos, igual que en la app.
import MisDerechos from "@/componentes/privacidad/MisDerechos";
import PanelPrivacidadEmpresa from "@/componentes/privacidad/PanelPrivacidadEmpresa";
import { useSesion } from "@/lib/sesion";

export default function PaginaPrivacidadConsola() {
  const { estado } = useSesion();
  if (estado.fase !== "lista") return null;
  return estado.perfil.rol === "admin_tenant" ? <PanelPrivacidadEmpresa /> : <div className="pila" style={{ maxWidth: 720 }}><MisDerechos /></div>;
}
