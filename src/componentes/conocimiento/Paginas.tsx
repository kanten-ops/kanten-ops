"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useConRed } from "../../lib/efectos";
import { adminConocimiento } from "../../conocimiento/api-supabase";
import { useDatosConsola } from "../../lib/datos-consola";
import { useSesionLista } from "../../lib/sesion";
import { T } from "../../conocimiento/textos";
import AdminConocimiento from "./AdminConocimiento";
import BuscadorConocimiento from "./BuscadorConocimiento";
import VisorProcedimiento from "./VisorProcedimiento";
import { useContextoConocimiento } from "./servicio-cliente";

/** Búsqueda de la persona: sirve igual en la app del trabajador y en la consola. */
export function PaginaBuscar({ base }: { base: string }) {
  const { perfil, cliente } = useSesionLista();
  const conRed = useConRed();
  const { servicio, biblioteca } = useContextoConocimiento(cliente, perfil.tenant.id);
  return <BuscadorConocimiento servicio={servicio} biblioteca={biblioteca} conRed={conRed} base={base} />;
}

function Ver({ base, puedeAdaptar }: { base: string; puedeAdaptar: boolean }) {
  const { perfil, cliente } = useSesionLista();
  const conRed = useConRed();
  const slug = useSearchParams().get("p") ?? "";
  const { servicio } = useContextoConocimiento(cliente, perfil.tenant.id);
  const adaptar = puedeAdaptar && perfil.rol === "admin_tenant" && perfil.mfa
    ? async (p: { id?: string }) => { if (p.id) await adminConocimiento(cliente).copiar(p.id); }
    : undefined;
  return <VisorProcedimiento servicio={servicio} conRed={conRed} slug={slug} volver={base} adaptar={adaptar} />;
}

export function PaginaVer({ base, puedeAdaptar = false }: { base: string; puedeAdaptar?: boolean }) {
  return <Suspense fallback={<p role="status" className="suave">{T.cargando}</p>}><Ver base={base} puedeAdaptar={puedeAdaptar} /></Suspense>;
}

/** Consola: administración del contenido propio y, debajo, la misma búsqueda. */
export function PaginaAdminConocimiento() {
  const { perfil, cliente } = useSesionLista();
  const { sedes } = useDatosConsola();
  const esAdmin = perfil.rol === "admin_tenant" && perfil.mfa;
  return (
    <div className="pila">
      <AdminConocimiento cliente={cliente} esAdmin={esAdmin} sedes={sedes} base="/consola/conocimiento" />
      <PaginaBuscar base="/consola/conocimiento" />
    </div>
  );
}
