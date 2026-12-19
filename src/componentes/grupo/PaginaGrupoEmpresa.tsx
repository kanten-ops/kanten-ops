"use client";

// «Grupo de empresas» en la consola de cada empresa. Aquí la empresa decide: acepta o rechaza una invitación, crea su propia
// organización (si tiene el módulo) y sale del grupo cuando quiere. Todo es del administrador con segundo factor, y la base lo
// comprueba contra la tabla de roles en cada llamada. Un grupo nunca puede unir a una empresa: solo invitarla.
import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import { LogOutIcon, UsersRoundIcon } from "lucide-react";
import Alerta from "@/componentes/ui/Alerta";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/componentes/ui/shadcn/dialog";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { aErrorApi } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { grupoApi, sondearAdministradorDeGrupo } from "@/grupo/api";
import { UMBRAL_PRIVACIDAD, diasParaCaducar, mensajeGrupo, puedeActuarComoEmpresa, puedeCrearGrupo } from "@/grupo/logica";
import type { EstadoGrupoEmpresa, InvitacionRecibida } from "@/grupo/tipos";
import { Confirmar, MensajesOperacion, TACTIL, useOperacion } from "./comun";

interface Datos { invitaciones: InvitacionRecibida[]; estado: EstadoGrupoEmpresa | null; administraGrupo: boolean }
type Accion = { tipo: "aceptar" | "rechazar"; inv: InvitacionRecibida } | { tipo: "salir" } | { tipo: "crear" } | null;

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });

export default function PaginaGrupoEmpresa() {
  const { cliente, perfil } = useSesionLista();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [errorCarga, setErrorCarga] = useState("");
  const [accion, setAccion] = useState<Accion>(null);
  const [ahora, setAhora] = useState(0);
  const op = useOperacion();
  const actua = puedeActuarComoEmpresa(perfil);

  const cargar = useCallback(async () => {
    if (!actua) return;
    try {
      const [invitaciones, estado, sondeo] = await Promise.all([grupoApi.invitaciones(cliente), grupoApi.miEstado(cliente), sondearAdministradorDeGrupo(cliente)]);
      setDatos({ invitaciones, estado, administraGrupo: sondeo.es });
      setAhora(Date.now());
      setErrorCarga("");
    } catch (e) {
      const x = aErrorApi(e);
      setErrorCarga(mensajeGrupo(x.codigo, x.detalle, x.message));
    }
  }, [cliente, actua]);
  useCargaDiferida(cargar);

  if (perfil.rol !== "admin_tenant") return <Alerta tipo="aviso">El grupo de empresas lo gestiona el administrador de la empresa.</Alerta>;
  if (!perfil.mfa) return <Alerta tipo="aviso">Para aceptar invitaciones, crear un grupo o salir de él hace falta confirmar con el segundo factor.</Alerta>;

  const cerrar = () => { if (!op.ocupado) { setAccion(null); op.limpiar(); } };
  async function confirmar() {
    if (!accion) return;
    const a = accion;
    const hecho = await op.ejecutar(
      () => a.tipo === "aceptar" ? grupoApi.aceptar(cliente, a.inv.pertenencia_id) : a.tipo === "rechazar" ? grupoApi.rechazar(cliente, a.inv.pertenencia_id) : grupoApi.salir(cliente),
      a.tipo === "aceptar" ? "Tu empresa ya forma parte del grupo." : a.tipo === "rechazar" ? "Invitación rechazada. El grupo no puede volver a invitarte en 30 días." : "Tu empresa ha salido del grupo. El grupo ya no ve sus datos.",
    );
    if (hecho) { setAccion(null); await cargar(); }
  }

  const tieneGrupo = datos?.estado?.organizacion != null;
  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="pagina-grupo-empresa">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-[22px] font-bold">Grupo de empresas</h1>
        {datos?.administraGrupo ? <Button asChild className={TACTIL} data-testid="abrir-vista-grupo"><Link href="/grupo"><UsersRoundIcon /> Abrir la vista de grupo</Link></Button> : null}
      </div>
      <p className="max-w-[70ch] text-muted-foreground">Un grupo reúne varias empresas bajo una misma organización para ver sus cifras juntas. Cada empresa sigue aislada, con sus datos, sus roles y su registro propio. El grupo no puede unir a tu empresa: solo invitarla, y entra cuando tú aceptas.</p>
      {errorCarga ? <Alerta tipo="error">{errorCarga}</Alerta> : null}
      <MensajesOperacion op={op} />
      {datos === null && !errorCarga ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}

      {datos ? (
        <>
          <Card data-testid="estado-grupo">
            <CardHeader>
              <CardTitle>Tu empresa y el grupo</CardTitle>
              <CardDescription>{perfil.tenant.nombre}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {tieneGrupo ? (
                <p>Forma parte de <strong>{datos.estado!.organizacion!.nombre}</strong>{datos.estado!.activa_desde ? ` desde el ${fecha(datos.estado!.activa_desde)}` : ""}.</p>
              ) : datos.estado === null ? (
                <p className="text-muted-foreground">Esta pantalla todavía no puede decir a qué grupo pertenece tu empresa. Si formas parte de uno, puedes salir con el botón de abajo.</p>
              ) : (
                <p>Tu empresa no pertenece a ningún grupo.</p>
              )}
              {tieneGrupo || datos.estado === null ? (
                <div>
                  <Button variant="outline" className={TACTIL} onClick={() => { op.limpiar(); setAccion({ tipo: "salir" }); }} data-testid="salir-grupo"><LogOutIcon /> Salir del grupo</Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card data-testid="invitaciones-recibidas">
            <CardHeader>
              <CardTitle>Invitaciones recibidas</CardTitle>
              <CardDescription>Cada invitación caduca a los 14 días. Si la rechazas, ese grupo no puede volver a invitarte en 30 días.</CardDescription>
            </CardHeader>
            <CardContent>
              {datos.invitaciones.length === 0 ? <p className="text-muted-foreground" data-testid="sin-invitaciones">No tienes invitaciones pendientes.</p> : (
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {datos.invitaciones.map((i) => {
                    const dias = diasParaCaducar(i.caduca_en, ahora);
                    return (
                      <li key={i.pertenencia_id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3" data-testid="invitacion">
                        <div className="mr-auto flex flex-col gap-0.5">
                          <strong>{i.organizacion}</strong>
                          <span className="text-[13px] text-muted-foreground">Recibida el {fecha(i.invitada_en)} · <Badge variant={dias <= 3 ? "destructive" : "outline"}>{dias === 0 ? "Caduca hoy" : `Caduca en ${dias} ${dias === 1 ? "día" : "días"}`}</Badge></span>
                        </div>
                        <Button className={TACTIL} onClick={() => { op.limpiar(); setAccion({ tipo: "aceptar", inv: i }); }} data-testid="aceptar-invitacion">Aceptar</Button>
                        <Button variant="outline" className={TACTIL} onClick={() => { op.limpiar(); setAccion({ tipo: "rechazar", inv: i }); }} data-testid="rechazar-invitacion">Rechazar</Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {!tieneGrupo ? (
            <Card data-testid="crear-grupo">
              <CardHeader>
                <CardTitle>Crear un grupo</CardTitle>
                <CardDescription>Tu empresa pasa a ser la primera del grupo y tu cuenta, su primer administrador. Después podrás invitar a otras empresas.</CardDescription>
              </CardHeader>
              <CardContent>
                {puedeCrearGrupo(perfil)
                  ? <Button className={TACTIL} onClick={() => { op.limpiar(); setAccion({ tipo: "crear" }); }} data-testid="abrir-crear-grupo">Crear un grupo</Button>
                  : <Alerta tipo="info">Crear un grupo necesita el módulo de grupo, incluido en el plan Completo. Aceptar la invitación de otra empresa no lo necesita. <Link className="underline" href="/facturacion">Ver facturación</Link></Alerta>}
              </CardContent>
            </Card>
          ) : null}

          <Card data-testid="que-ve-el-grupo">
            <CardHeader>
              <CardTitle>Qué ve el grupo de tu empresa</CardTitle>
              <CardDescription>Solo cifras agregadas, sin ningún dato de personas.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-[14px]">
              <div>
                <h2 className="text-[15px] font-bold">Lo que ve</h2>
                <ul className="m-0 list-disc pl-5">
                  <li>El nombre de tu empresa mientras forma parte del grupo.</li>
                  <li>El número de trabajadores activos, las horas fichadas en un periodo y los módulos activos.</li>
                  <li>El número de incidencias de pausas y de alertas de rondas abiertas, contadas por tipo.</li>
                  <li>El plan, la modalidad, el estado de la suscripción y el total de su periodo de facturación.</li>
                </ul>
              </div>
              <div>
                <h2 className="text-[15px] font-bold">Lo que no ve nunca</h2>
                <ul className="m-0 list-disc pl-5">
                  <li>Nombres, documentos, contactos, fotos ni ubicaciones de ninguna persona.</li>
                  <li>El detalle de una incidencia o de una alerta, ni ningún fichaje del libro.</li>
                  <li>Si tu empresa tiene menos de {UMBRAL_PRIVACIDAD} trabajadores activos, ni siquiera las horas, las incidencias y las alertas.</li>
                </ul>
              </div>
              <p className="text-muted-foreground">Al salir del grupo, el acceso se corta en el mismo momento. Volver a entrar exige una invitación nueva y que la aceptes de nuevo.</p>
            </CardContent>
          </Card>
        </>
      ) : null}

      {accion && (accion.tipo === "aceptar" || accion.tipo === "rechazar") ? (
        <Confirmar
          titulo={accion.tipo === "aceptar" ? `Aceptar la invitación de ${accion.inv.organizacion}` : `Rechazar la invitación de ${accion.inv.organizacion}`}
          descripcion={accion.tipo === "aceptar"
            ? "El grupo verá las cifras agregadas de tu empresa, nunca datos de personas. Puedes salir cuando quieras."
            : "El grupo no podrá volver a invitar a tu empresa durante 30 días."}
          textoAccion={accion.tipo === "aceptar" ? "Aceptar y unirme" : "Rechazar invitación"} peligro={accion.tipo === "rechazar"}
          ocupado={op.ocupado} error={op.error} onConfirmar={() => void confirmar()} onCerrar={cerrar} />
      ) : null}
      {accion?.tipo === "salir" ? (
        <Confirmar titulo="Salir del grupo" descripcion="El grupo dejará de ver las cifras de tu empresa en este mismo momento. Para volver a entrar necesitarás una invitación nueva."
          textoAccion="Salir del grupo" peligro ocupado={op.ocupado} error={op.error} onConfirmar={() => void confirmar()} onCerrar={cerrar} />
      ) : null}
      {accion?.tipo === "crear" ? <CrearGrupo ocupado={op.ocupado} error={op.error} onCerrar={cerrar} onCrear={async (nombre) => {
        const ok = await op.ejecutar(() => grupoApi.crearOrganizacion(cliente, nombre), "Grupo creado. Ya puedes invitar a otras empresas desde la vista de grupo.");
        if (ok) { setAccion(null); await cargar(); }
      }} /> : null}
    </div>
  );
}

function CrearGrupo({ ocupado, error, onCerrar, onCrear }: { ocupado: boolean; error: string; onCerrar: () => void; onCrear: (nombre: string) => Promise<void> }) {
  const [nombre, setNombre] = useState("");
  const valido = nombre.trim().length >= 1 && nombre.trim().length <= 200;
  return (
    <Dialog open onOpenChange={(a) => { if (!a && !ocupado) onCerrar(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Crear un grupo</DialogTitle><DialogDescription>Elige el nombre con el que verán la organización las empresas a las que invites.</DialogDescription></DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={(e: FormEvent) => { e.preventDefault(); if (valido) void onCrear(nombre.trim()); }}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="grupo-nombre">Nombre de la organización</Label>
            <Input id="grupo-nombre" required maxLength={200} value={nombre} onChange={(e) => setNombre(e.target.value)} className={TACTIL} autoComplete="organization" />
          </div>
          {error ? <Alerta tipo="error">{error}</Alerta> : null}
          <DialogFooter>
            <Button type="button" variant="outline" className={TACTIL} onClick={onCerrar} disabled={ocupado}>Cancelar</Button>
            <Button type="submit" className={TACTIL} disabled={ocupado || !valido} data-testid="crear-grupo-enviar">Crear grupo</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
