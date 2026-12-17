import type { ReactNode } from "react";
import { Card } from "./shadcn/card";
import { cn } from "@/lib/utils";

/** Tarjeta pequeña con una cifra y su rótulo. «alerta» la resalta cuando la cifra pide atención. */
export default function Cifra({ valor, texto, alerta, testIdValor }: { valor: ReactNode; texto: string; alerta?: boolean; testIdValor?: string }) {
  return (
    <Card className={cn("min-w-[110px] flex-1 gap-0 px-4 py-3", alerta && "border-destructive/60")} data-alerta={alerta ? "1" : "0"}>
      <strong className="text-2xl leading-tight tabular-nums" data-testid={testIdValor}>{valor}</strong>
      <span className="text-xs text-muted-foreground">{texto}</span>
    </Card>
  );
}
