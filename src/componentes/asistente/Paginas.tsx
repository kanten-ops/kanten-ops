"use client";

import { useMemo } from "react";
import ModuloNoContratado from "../ui/ModuloNoContratado";
import { useSesionLista } from "../../lib/sesion";
import ChatAsistente from "./ChatAsistente";
import ConfigCorreoForm from "./ConfigCorreoForm";
import { puertosSupabase } from "./puertos-supabase";

export function PaginaAsistente({ baseConocimiento, enConsola = false }: { baseConocimiento: string; enConsola?: boolean }) {
  const { perfil, cliente } = useSesionLista();
  const puertos = useMemo(() => puertosSupabase(cliente), [cliente]);
  if (!perfil.modulos.includes("asistente_ia")) return <ModuloNoContratado nombre="El asistente de IA" rol={perfil.rol} />;
  return <ChatAsistente puertos={puertos} baseConocimiento={baseConocimiento} enConsola={enConsola} />;
}

export function PaginaCorreo() {
  const { perfil, cliente } = useSesionLista();
  if (!perfil.modulos.includes("asistente_ia")) return <ModuloNoContratado nombre="El correo de avisos del asistente" rol={perfil.rol} />;
  return <ConfigCorreoForm cliente={cliente} esAdmin={perfil.rol === "admin_tenant" && perfil.mfa} />;
}
