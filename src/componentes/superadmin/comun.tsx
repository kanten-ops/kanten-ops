"use client";

// Piezas comunes de la consola de plataforma: objetivo táctil, aviso de función pendiente en el servidor y la regla de acceso que
// la define. La plataforma no pertenece a ninguna empresa: no lee datos de empresas salvo con una sesión de soporte abierta.
import Alerta from "@/componentes/ui/Alerta";

export const TACTIL = "min-h-11";

/** Una función que el servidor todavía no ofrece: se dice cuál y qué pasa mientras tanto, sin simular datos. */
export function FuncionPendiente({ funcion, queHace }: { funcion: string; queHace: string }) {
  return (
    <Alerta tipo="aviso">
      <span data-testid="funcion-pendiente">El servidor todavía no ofrece <code>{funcion}</code>, que {queHace}. Esta pantalla no muestra datos hasta que exista y no los inventa.</span>
    </Alerta>
  );
}
