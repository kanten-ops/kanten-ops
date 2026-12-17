"use client";

import { useMemo } from "react";
import { useSesionLista } from "../../lib/sesion";
import ChatAsistente from "./ChatAsistente";
import ConfigCorreoForm from "./ConfigCorreoForm";
import { puertosSupabase } from "./puertos-supabase";

export function PaginaAsistente({ baseConocimiento, enConsola = false }: { baseConocimiento: string; enConsola?: boolean }) {
  const { cliente } = useSesionLista();
  const puertos = useMemo(() => puertosSupabase(cliente), [cliente]);
  return <ChatAsistente puertos={puertos} baseConocimiento={baseConocimiento} enConsola={enConsola} />;
}

export function PaginaCorreo() {
  const { perfil, cliente } = useSesionLista();
  return <ConfigCorreoForm cliente={cliente} esAdmin={perfil.rol === "admin_tenant" && perfil.mfa} />;
}
