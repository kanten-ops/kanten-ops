import type { ReactNode } from "react";
import { IcoAviso, IcoInfo, IcoOk } from "../Iconos";

/** Aviso con icono y texto: el estado nunca depende solo del color. */
export default function Aviso({ tipo = "info", children, rol }: { tipo?: "info" | "aviso" | "error" | "ok"; children: ReactNode; rol?: "alert" | "status" }) {
  const Icono = tipo === "aviso" || tipo === "error" ? IcoAviso : tipo === "ok" ? IcoOk : IcoInfo;
  return (
    <div className={`alerta ${tipo}`} role={rol ?? (tipo === "error" ? "alert" : "status")}>
      <Icono />
      <div>{children}</div>
    </div>
  );
}
