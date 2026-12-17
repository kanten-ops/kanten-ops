"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { destinoPorRol } from "@/lib/rutas";
import { useSesion, useSesionLista } from "@/lib/sesion";
import type { Rol } from "@/lib/tipos";

const ETIQUETA: Record<string, string> = { operario: "Operario", supervisor: "Supervisor", dispatcher: "Dispatcher", admin_tenant: "Administrador" };

/**
 * Una cuenta puede tener varios roles en su empresa (por ejemplo, supervisor que también ficha como
 * operario). El rol activo es uno solo: aquí se cambia. El token nuevo trae el claim del rol nuevo.
 * Solo se muestra con red y si la cuenta tiene más de un rol.
 */
export default function CambiarRol({ id = "cambiar-rol" }: { id?: string }) {
  const { cliente, perfil } = useSesionLista();
  const { recargar } = useSesion();
  const router = useRouter();
  const [posibles, setPosibles] = useState<{ rol: Rol }[]>([]);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    try {
      const r = await llamar<{ posibles: { rol: Rol }[] }>(cliente, "mis_roles");
      setPosibles(r.posibles);
    } catch {
      setPosibles([]);
    }
  }, [cliente]);
  useCargaDiferida(cargar);
  if (posibles.length < 2) return null;

  async function cambiar(rol: string) {
    setError("");
    try {
      await llamar(cliente, "cambiar_rol", { p_rol: rol });
      await cliente.auth.refreshSession();
      await recargar();
      router.replace(destinoPorRol(rol as Rol));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="fila">
      <label htmlFor={id} className="etiqueta">Rol</label>
      <select id={id} data-testid={id} value={perfil.rol} onChange={(e) => void cambiar(e.target.value)} style={{ width: "auto" }}>
        {posibles.map((p) => <option key={p.rol} value={p.rol}>{ETIQUETA[p.rol] ?? p.rol}</option>)}
      </select>
      {error ? <span role="alert" className="suave">{error}</span> : null}
    </div>
  );
}
