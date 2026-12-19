"use client";

// Invitaciones para administrar un grupo, dirigidas a la cuenta de la sesión. Las usa la consola de la empresa y la zona /grupo (donde entra
// la cuenta sin empresa que solo tiene una invitación pendiente). La invitación muestra lo que el grupo verá de cada empresa y la versión
// del texto de consentimiento; aceptarla exige marcar que se acepta esa versión. No nombra a ninguna empresa: el servidor no se lo da.
import { useState } from "react";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { Checkbox } from "@/componentes/ui/shadcn/checkbox";
import { Label } from "@/componentes/ui/shadcn/label";
import { useSesionLista } from "@/lib/sesion";
import { grupoApi } from "@/grupo/api";
import type { InvitacionAdministrador } from "@/grupo/tipos";
import { Confirmar, MensajesOperacion, TACTIL, useOperacion } from "./comun";

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
type Accion = { tipo: "aceptar" | "rechazar"; inv: InvitacionAdministrador } | null;

export default function InvitacionesAdministrador({ invitaciones, onCambio }: { invitaciones: InvitacionAdministrador[]; onCambio: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const op = useOperacion();
  const [accion, setAccion] = useState<Accion>(null);
  const [consiente, setConsiente] = useState(false);
  if (invitaciones.length === 0 && !op.aviso) return null;

  const abrir = (a: NonNullable<Accion>) => { op.limpiar(); setConsiente(false); setAccion(a); };
  const cerrar = () => { if (!op.ocupado) { setAccion(null); op.limpiar(); } };
  async function confirmar() {
    if (!accion) return;
    const a = accion;
    const hecho = await op.ejecutar(
      () => (a.tipo === "aceptar" ? grupoApi.aceptarAdministrador(cliente, a.inv.invitacion_id, a.inv.consentimiento_version) : grupoApi.rechazarAdministrador(cliente, a.inv.invitacion_id)),
      a.tipo === "aceptar" ? "Ya administras ese grupo." : "Invitación rechazada.",
    );
    if (hecho) { setAccion(null); await onCambio(); }
  }

  return (
    <>
      <Card data-testid="invitaciones-administrador">
        <CardHeader>
          <CardTitle>Invitaciones para administrar un grupo</CardTitle>
          <CardDescription>Aceptarla te hace administrador de ese grupo con tu cuenta y tu segundo factor. Una cuenta administra un solo grupo. Mientras no aceptes, no ves nada de ninguna empresa.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <MensajesOperacion op={op} />
          {invitaciones.length === 0 ? null : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {invitaciones.map((i) => (
                <li key={i.invitacion_id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3" data-testid="invitacion-administrador">
                  <div className="mr-auto flex flex-col gap-0.5">
                    <strong>{i.organizacion}</strong>
                    <span className="text-[13px] text-muted-foreground">Recibida el {fecha(i.invitada_en)} · caduca el {fecha(i.caduca_en)}</span>
                  </div>
                  <Button className={TACTIL} onClick={() => abrir({ tipo: "aceptar", inv: i })} data-testid="aceptar-administrador">Aceptar</Button>
                  <Button variant="outline" className={TACTIL} onClick={() => abrir({ tipo: "rechazar", inv: i })} data-testid="rechazar-administrador">Rechazar</Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      {accion?.tipo === "aceptar" ? (
        <Confirmar titulo={`Administrar ${accion.inv.organizacion}`} descripcion="Pasarás a ver estas cifras agregadas de cada empresa del grupo, con tu segundo factor, y nunca datos de personas. Cada consulta queda anotada en la auditoría del grupo."
          textoAccion="Aceptar y administrar" ocupado={op.ocupado} error={op.error} deshabilitado={!consiente} onConfirmar={() => void confirmar()} onCerrar={cerrar}>
          <div className="flex flex-col gap-3" data-testid="consentimiento-grupo">
            <ul className="m-0 list-disc pl-5 text-[14px]">{accion.inv.datos_compartidos.map((d) => <li key={d}>{d}</li>)}</ul>
            <div className="flex items-start gap-2">
              <Checkbox id="consiente-administrador" className="mt-1 size-5" checked={consiente} onCheckedChange={(v) => setConsiente(v === true)} />
              <Label htmlFor="consiente-administrador" className="min-h-11 flex-1 font-normal">Entiendo lo que ve el grupo y acepto el texto de consentimiento {accion.inv.consentimiento_version}.</Label>
            </div>
          </div>
        </Confirmar>
      ) : null}
      {accion?.tipo === "rechazar" ? (
        <Confirmar titulo={`Rechazar la invitación de ${accion.inv.organizacion}`} descripcion="No pasarás a administrar ese grupo. Puede invitarte otra vez."
          textoAccion="Rechazar" peligro ocupado={op.ocupado} error={op.error} onConfirmar={() => void confirmar()} onCerrar={cerrar} />
      ) : null}
    </>
  );
}
