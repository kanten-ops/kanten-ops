"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import ModuloNoContratado from "../ui/ModuloNoContratado";
import { useConRed } from "../../lib/efectos";
import { adminConocimiento } from "../../conocimiento/api-supabase";
import { useDatosConsola } from "../../lib/datos-consola";
import { useSesionLista } from "../../lib/sesion";
import { T } from "../../conocimiento/textos";
import AdminConocimiento from "./AdminConocimiento";
import BuscadorConocimiento from "./BuscadorConocimiento";
import VisorProcedimiento from "./VisorProcedimiento";
import { useContextoConocimiento } from "./servicio-cliente";
import { puertosExterno } from "../asistente/puertos-externo";

/** Búsqueda de la persona: sirve igual en la app del trabajador y en la consola. */
export function PaginaBuscar({ base }: { base: string }) {
  const { perfil, cliente } = useSesionLista();
  const conRed = useConRed();
  const { servicio, biblioteca } = useContextoConocimiento(cliente, perfil.tenant.id);
  const externo = useMemo(() => (perfil.modulos.includes("asistente_ia") ? puertosExterno(cliente) : undefined), [cliente, perfil.modulos]);
  return <BuscadorConocimiento servicio={servicio} biblioteca={biblioteca} conRed={conRed} base={base} externo={externo} />;
}

function Ver({ base, puedeAdaptar }: { base: string; puedeAdaptar: boolean }) {
  const { perfil, cliente } = useSesionLista();
  const conRed = useConRed();
  const slug = useSearchParams().get("p") ?? "";
  const { servicio } = useContextoConocimiento(cliente, perfil.tenant.id);
  const adaptar = puedeAdaptar && perfil.modulos.includes("base_conocimiento") && perfil.rol === "admin_tenant" && perfil.mfa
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
  const conModulo = perfil.modulos.includes("base_conocimiento");
  const esAdmin = perfil.rol === "admin_tenant" && perfil.mfa && conModulo;
  return (
    <div className="pila">
      {conModulo ? <AdminConocimiento cliente={cliente} esAdmin={esAdmin} sedes={sedes} base="/consola/conocimiento" /> : (
        <>
          <div className="cabecera-pagina"><h1>{T.adminTitulo}</h1></div>
          <ModuloNoContratado nombre="La base de conocimiento propia" rol={perfil.rol} />
          <p className="suave">{T.bibliotecaIncluida}</p>
        </>
      )}
      <PaginaBuscar base="/consola/conocimiento" />
    </div>
  );
}
