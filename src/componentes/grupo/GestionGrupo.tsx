"use client";

// Gestión del grupo: invitar empresas, cancelar invitaciones, dar de baja y administradores. El grupo nunca une una empresa:
// la invitación solo crea una fila pendiente sin ningún acceso, y la empresa decide desde su propia consola.
import { useMemo, useState, type FormEvent } from "react";
import { MailPlusIcon, UserMinusIcon, UserPlusIcon } from "lucide-react";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { useSesionLista } from "@/lib/sesion";
import { grupoApi } from "@/grupo/api";
import { ROTULO_BAJA, ROTULO_ESTADO, diasParaCaducar, esCancelable, esUuid, ordenarPertenencias } from "@/grupo/logica";
import type { AdministradorGrupo, FilaEmpresa } from "@/grupo/tipos";
import { Confirmar, MensajesOperacion, TACTIL, useOperacion } from "./comun";

type Pendiente = { tipo: "cancelar"; fila: FilaEmpresa } | { tipo: "baja"; fila: FilaEmpresa } | { tipo: "retirar"; cuenta: string } | { tipo: "cancelar_admin"; invitacion: string; cuenta: string } | null;
const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-ES") : "—");

export default function GestionGrupo({ seccion, filas, administradores, onCambio }: { seccion: "empresas" | "administradores"; filas: FilaEmpresa[]; administradores: AdministradorGrupo[]; onCambio: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const op = useOperacion();
  const [pendiente, setPendiente] = useState<Pendiente>(null);
  const [empresaNueva, setEmpresaNueva] = useState("");
  const [cuenta, setCuenta] = useState("");
  const [ahora] = useState(() => Date.now());
  const ordenadas = useMemo(() => ordenarPertenencias(filas), [filas]);

  async function invitar(e: FormEvent) {
    e.preventDefault();
    if (!esUuid(empresaNueva)) return;
    const ok = await op.ejecutar(() => grupoApi.invitar(cliente, empresaNueva.trim()), "Invitación enviada. La empresa debe aceptarla desde su consola; caduca a los 14 días.");
    if (ok) { setEmpresaNueva(""); await onCambio(); }
  }
  async function anadir(e: FormEvent) {
    e.preventDefault();
    if (!esUuid(cuenta)) return;
    const ok = await op.ejecutar(() => grupoApi.invitarAdministrador(cliente, cuenta.trim()), "Invitación enviada. La cuenta entra como administradora cuando la acepta con su segundo factor.");
    if (ok) { setCuenta(""); await onCambio(); }
  }
  async function confirmar() {
    const p = pendiente;
    if (!p) return;
    const ok = await op.ejecutar(
      () => p.tipo === "cancelar" ? grupoApi.cancelarInvitacion(cliente, p.fila.pertenencia_id)
        : p.tipo === "baja" ? grupoApi.darDeBaja(cliente, p.fila.pertenencia_id)
        : p.tipo === "cancelar_admin" ? grupoApi.cancelarInvitacionAdministrador(cliente, p.invitacion)
        : grupoApi.retirarAdministrador(cliente, p.cuenta),
      p.tipo === "cancelar" ? "Invitación cancelada." : p.tipo === "baja" ? "La empresa ya no forma parte del grupo y el grupo dejó de ver sus datos."
        : p.tipo === "cancelar_admin" ? "Invitación de administrador cancelada. Queda anotada en la auditoría del grupo." : "Administrador retirado.",
    );
    if (ok) { setPendiente(null); await onCambio(); }
  }
  const cerrar = () => { if (!op.ocupado) { setPendiente(null); op.limpiar(); } };

  return (
    <>
      <MensajesOperacion op={op} />
      {seccion === "empresas" ? (
        <>
          <Card data-testid="invitar-empresa">
            <CardHeader>
              <CardTitle>Invitar a una empresa</CardTitle>
              <CardDescription>Pide a la empresa su identificador (lo ve su administrador). La invitación no da ningún acceso: la empresa decide si acepta.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="flex flex-wrap items-end gap-3" onSubmit={invitar}>
                <div className="flex min-w-[260px] flex-1 flex-col gap-1.5">
                  <Label htmlFor="g-empresa-id">Identificador de la empresa</Label>
                  <Input id="g-empresa-id" value={empresaNueva} onChange={(e) => setEmpresaNueva(e.target.value)} className={TACTIL} spellCheck={false} autoComplete="off" placeholder="00000000-0000-0000-0000-000000000000" aria-invalid={empresaNueva !== "" && !esUuid(empresaNueva)} />
                </div>
                <Button type="submit" className={TACTIL} disabled={op.ocupado || !esUuid(empresaNueva)} data-testid="enviar-invitacion"><MailPlusIcon /> Invitar</Button>
              </form>
              {empresaNueva !== "" && !esUuid(empresaNueva) ? <p className="mt-2 text-[13px] text-muted-foreground" role="status">El identificador tiene 36 caracteres con guiones, por ejemplo 3f2a9c1e-5b7d-4e86-9a10-2c4d6e8f0a12.</p> : null}
            </CardContent>
          </Card>

          <Card data-testid="pertenencias">
            <CardHeader>
              <CardTitle>Empresas del grupo</CardTitle>
              <CardDescription>El nombre de una empresa solo se ve mientras está en el grupo. Las invitaciones pendientes y las bajas se muestran por su identificador.</CardDescription>
            </CardHeader>
            <CardContent>
              {ordenadas.length === 0 ? <p className="text-muted-foreground">Todavía no hay empresas ni invitaciones.</p> : (
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {ordenadas.map((f) => (
                    <li key={f.pertenencia_id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3" data-testid="pertenencia" data-estado={f.estado}>
                      <div className="mr-auto flex min-w-0 flex-col gap-0.5">
                        <strong className="break-words">{f.empresa ?? `Empresa ${f.tenant_id.slice(0, 8)}`}</strong>
                        <span className="text-[13px] text-muted-foreground">
                          {f.estado === "activa" ? `En el grupo desde el ${fecha(f.activa_desde)}` : f.estado === "pendiente" ? `Invitada el ${fecha(f.invitada_en)} · caduca en ${diasParaCaducar(f.caduca_en, ahora)} días` : `${f.baja_motivo ? ROTULO_BAJA[f.baja_motivo] : "De baja"} el ${fecha(f.baja_en)}`}
                        </span>
                      </div>
                      <Badge variant={f.estado === "activa" ? "secondary" : f.estado === "pendiente" ? "outline" : "destructive"}>{ROTULO_ESTADO[f.estado]}</Badge>
                      {f.estado === "pendiente" ? <Button variant="outline" className={TACTIL} onClick={() => { op.limpiar(); setPendiente({ tipo: "cancelar", fila: f }); }} data-testid="cancelar-invitacion">Cancelar invitación</Button> : null}
                      {f.estado === "activa" ? <Button variant="outline" className={TACTIL} onClick={() => { op.limpiar(); setPendiente({ tipo: "baja", fila: f }); }} data-testid="dar-de-baja">Dar de baja</Button> : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card data-testid="administradores-grupo">
          <CardHeader>
            <CardTitle>Administradores del grupo</CardTitle>
            <CardDescription>Hasta 10 por grupo, contando las invitaciones pendientes. Cada uno entra con su segundo factor y ve lo mismo que tú. Una cuenta administra un solo grupo.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {administradores.length === 0 ? <p className="text-muted-foreground">Sin administradores.</p> : (
              <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="Administradores y cuentas invitadas">
                {administradores.map((a) => (
                  <li key={`${a.estado}-${a.cuenta}`} className="flex flex-wrap items-center gap-3 rounded-lg border p-3" data-testid="administrador" data-estado={a.estado}>
                    <div className="mr-auto flex min-w-0 flex-col gap-0.5">
                      <code className="break-all text-[13px]">{a.cuenta}</code>
                      <span className="text-[13px] text-muted-foreground">
                        {a.estado === "activo" ? `Administra desde el ${fecha(a.desde)}` : `Invitada el ${fecha(a.desde)}${a.caduca_en ? ` · caduca el ${fecha(a.caduca_en)}` : ""}`}
                      </span>
                    </div>
                    {a.soy_yo ? <Badge variant="secondary">Tú</Badge> : null}
                    <Badge variant={a.estado === "activo" ? "secondary" : "outline"}>{a.estado === "activo" ? "Administrador" : "Invitación pendiente"}</Badge>
                    {a.estado === "activo" && !a.soy_yo ? <Button variant="outline" className={TACTIL} onClick={() => { op.limpiar(); setPendiente({ tipo: "retirar", cuenta: a.cuenta }); }} data-testid="retirar-administrador"><UserMinusIcon /> Retirar</Button> : null}
                    {esCancelable(a) ? <Button variant="outline" className={TACTIL} onClick={() => { op.limpiar(); setPendiente({ tipo: "cancelar_admin", invitacion: a.invitacion_id!, cuenta: a.cuenta }); }} data-testid="cancelar-invitacion-administrador">Cancelar invitación</Button> : null}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[13px] text-muted-foreground">La lista solo muestra identificadores de cuenta: ni correos ni nombres. Para invitar a alguien, pídele el identificador de su cuenta.</p>
            <form className="flex flex-wrap items-end gap-3" onSubmit={anadir}>
              <div className="flex min-w-[260px] flex-1 flex-col gap-1.5">
                <Label htmlFor="g-cuenta-id">Identificador de la cuenta</Label>
                <Input id="g-cuenta-id" value={cuenta} onChange={(e) => setCuenta(e.target.value)} className={TACTIL} spellCheck={false} autoComplete="off" placeholder="00000000-0000-0000-0000-000000000000" aria-invalid={cuenta !== "" && !esUuid(cuenta)} />
              </div>
              <Button type="submit" className={TACTIL} disabled={op.ocupado || !esUuid(cuenta)} data-testid="anadir-administrador"><UserPlusIcon /> Invitar</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {pendiente && (pendiente.tipo === "cancelar" || pendiente.tipo === "baja") ? (
        <Confirmar
          titulo={pendiente.tipo === "cancelar" ? "Cancelar la invitación" : `Dar de baja a ${pendiente.fila.empresa ?? "la empresa"}`}
          descripcion={pendiente.tipo === "cancelar" ? "La empresa ya no podrá aceptarla. Puedes enviar otra cuando quieras." : "El grupo dejará de ver las cifras de esta empresa en este mismo momento. Volver a unirla exige una invitación nueva y que ella la acepte."}
          textoAccion={pendiente.tipo === "cancelar" ? "Cancelar invitación" : "Dar de baja"} peligro ocupado={op.ocupado} error={op.error} onConfirmar={() => void confirmar()} onCerrar={cerrar} />
      ) : null}
      {pendiente?.tipo === "cancelar_admin" ? (
        <Confirmar titulo="Cancelar la invitación de administrador" descripcion="La cuenta ya no podrá aceptarla y dejará de verla. Puedes invitarla otra vez cuando quieras. La cancelación queda anotada en la auditoría del grupo."
          textoAccion="Cancelar invitación" peligro ocupado={op.ocupado} error={op.error} onConfirmar={() => void confirmar()} onCerrar={cerrar}>
          <code className="break-all rounded bg-muted px-2 py-1 text-[13px]">{pendiente.cuenta}</code>
        </Confirmar>
      ) : null}
      {pendiente?.tipo === "retirar" ? (
        <Confirmar titulo="Retirar a un administrador" descripcion="La cuenta dejará de ver el grupo. No se puede retirar al último administrador."
          textoAccion="Retirar" peligro ocupado={op.ocupado} error={op.error} onConfirmar={() => void confirmar()} onCerrar={cerrar}>
          <code className="break-all rounded bg-muted px-2 py-1 text-[13px]">{pendiente.cuenta}</code>
        </Confirmar>
      ) : null}
    </>
  );
}
