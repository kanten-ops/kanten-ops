import type { ReactNode } from "react";
import { AlertCircleIcon, CheckCircle2Icon, InfoIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "./shadcn/alert";
import { cn } from "@/lib/utils";

/** Aviso con icono y texto sobre el Alert de shadcn/ui, con los mismos cuatro tipos que el antiguo Aviso. El estado nunca depende solo del color. */
export default function Alerta({ tipo = "info", children, className }: { tipo?: "info" | "aviso" | "error" | "ok"; children: ReactNode; className?: string }) {
  const Icono = tipo === "error" ? AlertCircleIcon : tipo === "aviso" ? TriangleAlertIcon : tipo === "ok" ? CheckCircle2Icon : InfoIcon;
  const color = tipo === "aviso" ? "border-aviso bg-aviso-suave text-aviso" : tipo === "ok" ? "border-primary/50 bg-accent text-accent-foreground" : tipo === "info" ? "border-info/50 bg-info-suave text-info" : "";
  return (
    <Alert variant={tipo === "error" ? "destructive" : "default"} className={cn(color, className)} role={tipo === "error" ? "alert" : "status"}>
      <Icono />
      <AlertDescription className="text-current">{children}</AlertDescription>
    </Alert>
  );
}
