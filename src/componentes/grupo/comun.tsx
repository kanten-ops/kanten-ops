"use client";

// Piezas comunes de las pantallas del nivel de grupo: ejecución de una acción con su error en castellano y diálogo de confirmación.
// La interfaz nunca decide quién puede qué: lo hace la base. Aquí solo se evita ofrecer lo que ya se sabe que no se puede hacer.
import { useCallback, useState, type ReactNode } from "react";
import { aErrorApi } from "@/lib/api";
import { mensajeGrupo } from "@/grupo/logica";
import { Button } from "@/componentes/ui/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/componentes/ui/shadcn/dialog";
import Alerta from "@/componentes/ui/Alerta";

/** Objetivo táctil de 44 px en botones y campos de las pantallas nuevas. */
export const TACTIL = "min-h-11";

export interface Operacion {
  ocupado: boolean;
  error: string;
  aviso: string;
  limpiar: () => void;
  /** Ejecuta la acción; devuelve true si salió bien. El error del servidor se traduce a una frase. */
  ejecutar: (accion: () => Promise<unknown>, avisoOk?: string) => Promise<boolean>;
}

export function useOperacion(): Operacion {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const limpiar = useCallback(() => { setError(""); setAviso(""); }, []);
  const ejecutar = useCallback(async (accion: () => Promise<unknown>, avisoOk = "") => {
    setOcupado(true); setError(""); setAviso("");
    try {
      await accion();
      setAviso(avisoOk);
      return true;
    } catch (e) {
      const x = aErrorApi(e);
      setError(mensajeGrupo(x.codigo, x.detalle, x.message));
      return false;
    } finally {
      setOcupado(false);
    }
  }, []);
  return { ocupado, error, aviso, limpiar, ejecutar };
}

export function MensajesOperacion({ op }: { op: Pick<Operacion, "error" | "aviso"> }) {
  return (
    <>
      {op.error ? <Alerta tipo="error">{op.error}</Alerta> : null}
      {op.aviso ? <Alerta tipo="ok">{op.aviso}</Alerta> : null}
    </>
  );
}

/** Confirmación de una acción que no se deshace sola. El botón principal se desactiva mientras la acción corre. */
export function Confirmar({ titulo, descripcion, textoAccion, peligro, ocupado, error, deshabilitado, onConfirmar, onCerrar, children }: {
  titulo: string; descripcion: string; textoAccion: string; peligro?: boolean; ocupado: boolean; error?: string; deshabilitado?: boolean;
  onConfirmar: () => void; onCerrar: () => void; children?: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(a) => { if (!a && !ocupado) onCerrar(); }}>
      <DialogContent data-testid="confirmar-grupo">
        <DialogHeader><DialogTitle>{titulo}</DialogTitle><DialogDescription>{descripcion}</DialogDescription></DialogHeader>
        {children}
        {error ? <Alerta tipo="error">{error}</Alerta> : null}
        <DialogFooter>
          <Button type="button" variant="outline" className={TACTIL} onClick={onCerrar} disabled={ocupado}>Cancelar</Button>
          <Button type="button" variant={peligro ? "destructive" : "default"} className={TACTIL} onClick={onConfirmar} disabled={ocupado || deshabilitado} data-testid="confirmar-grupo-accion">{textoAccion}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
