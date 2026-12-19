"use client";

// Soporte: sesiones de soporte de la persona que administra la plataforma. Sin una sesión abierta no hay petición de datos de ninguna
// empresa: la sesión la abre el administrador de la empresa, con motivo, ticket y un máximo de 8 horas, y se cierra sola o antes.
// Aquí solo se ve el resumen de una empresa con sesión abierta (api.soporte_resumen); el servidor vuelve a comprobar la sesión en cada
// llamada y anota cada lectura en el registro de la empresa. El agente puede cerrar su propia sesión antes de que caduque.
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { LifeBuoyIcon, XIcon } from "lucide-react";
import Alerta from "@/componentes/ui/Alerta";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { Checkbox } from "@/componentes/ui/shadcn/checkbox";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { nombreModulo } from "@/app/facturacion/textos";
import { aErrorApi } from "@/lib/api";
import { useAhora, useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { NOMBRE_AGENTE_MAX, ROTULO_SESION, cuando, estadoSesion, mensajePlataforma, minutosRestantes, ordenarSesiones, puedePedirDatos, validarNombreAgente } from "@/superadmin/logica";
import { superadminApi } from "@/superadmin/api";
import type { AgenteRegistrado, ResumenSoporte, SesionSoporte } from "@/superadmin/tipos";
import { TACTIL } from "./comun";

export default function SoporteSuperadmin() {
  const { cliente, perfil } = useSesionLista();
  const ahora = useAhora() || 1;
  const [sesiones, setSesiones] = useState<SesionSoporte[] | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [abierta, setAbierta] = useState<{ sesion: SesionSoporte; resumen: ResumenSoporte } | null>(null);
  const [pidiendo, setPidiendo] = useState<string | null>(null);
  // Registro del agente: lo que las empresas ven para elegirlo. Nada se guarda en el navegador.
  const [agente, setAgente] = useState<AgenteRegistrado | null | undefined>(undefined);
  const [nombre, setNombre] = useState("");
  const [disponible, setDisponible] = useState(true);
  const [tocado, setTocado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [lista, actual] = await Promise.all([superadminApi.sesionesSoporte(cliente), superadminApi.agenteActual(cliente)]);
      setSesiones(lista);
      setAgente(actual);
      if (actual) { setNombre((n) => n || actual.nombre_visible); setDisponible(actual.disponible); }
      setError("");
    } catch (e) { const x = aErrorApi(e); setError(mensajePlataforma(x.codigo, x.detalle, x.message)); setSesiones((v) => v ?? []); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const problemaNombre = validarNombreAgente(nombre);

  async function guardarAgente(e: FormEvent) {
    e.preventDefault();
    setTocado(true); setError(""); setAviso("");
    if (problemaNombre) return;
    setPidiendo("agente");
    try {
      const r = await superadminApi.registrarAgente(cliente, nombre, disponible);
      setAgente(r); setNombre(r.nombre_visible); setDisponible(r.disponible); setTocado(false);
      setAviso(r.disponible ? "Registro guardado. Las empresas te ven en su lista de agentes de soporte." : "Registro guardado. Las empresas no te ofrecen en su lista mientras no estés disponible.");
    } catch (x) {
      const err = aErrorApi(x);
      setError(mensajePlataforma(err.codigo, err.detalle, err.message));
    } finally { setPidiendo(null); }
  }

  const ordenadas = useMemo(() => ordenarSesiones(sesiones ?? [], ahora), [sesiones, ahora]);

  async function verResumen(s: SesionSoporte) {
    // La interfaz no pide nada si la sesión no está abierta: el servidor lo comprobaría igual, pero así ni se intenta.
    if (!puedePedirDatos(s, ahora)) return;
    setPidiendo(s.id); setError(""); setAviso("");
    try {
      setAbierta({ sesion: s, resumen: await superadminApi.resumenSoporte(cliente, s.id) });
    } catch (e) {
      const x = aErrorApi(e);
      setError(mensajePlataforma(x.codigo, x.detalle, x.message));
      setAbierta(null);
    } finally { setPidiendo(null); }
  }

  async function cerrar(s: SesionSoporte) {
    setPidiendo(s.id); setError(""); setAviso("");
    try {
      const r = await superadminApi.cerrarSesionSoporte(cliente, s.id);
      setAviso(r.estado === "cerrada" ? "Sesión cerrada. Ya no se pueden pedir datos de esa empresa." : r.estado === "caducada" ? "La sesión ya había caducado." : "La sesión ya estaba cerrada.");
      if (abierta?.sesion.id === s.id) setAbierta(null);
      await cargar();
    } catch (e) {
      const x = aErrorApi(e);
      setError(mensajePlataforma(x.codigo, x.detalle, x.message));
    } finally { setPidiendo(null); }
  }

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="plataforma-soporte">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-[22px] font-bold">Soporte</h1>
        <Button variant="outline" className={TACTIL} onClick={() => void cargar()}>Actualizar</Button>
      </div>
      <Alerta tipo="info"><span data-testid="regla-soporte">Sin una sesión de soporte abierta, la plataforma no ve los datos de ninguna empresa. La abre el administrador de la empresa, indicando un motivo y un ticket, y dura como máximo 8 horas. Cada acceso queda en el registro de la empresa.</span></Alerta>
      <Card data-testid="registro-agente">
        <CardHeader>
          <CardTitle>Tu registro de agente de soporte</CardTitle>
          <CardDescription>Las empresas eligen a su agente en una lista que solo muestra el nombre visible y el identificador. Sin registro no apareces en ella. Cada cambio queda anotado y no se puede modificar después.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {agente === undefined ? <p role="status" className="text-muted-foreground">Cargando…</p> : (
            <>
              <p className="text-[14px] text-muted-foreground" data-testid="estado-registro-agente">{agente ? `Registrado como «${agente.nombre_visible}»${agente.disponible ? ", disponible." : ", no disponible."}` : "Todavía no estás registrado: ninguna empresa puede elegirte."}</p>
              <form className="flex flex-col gap-3" onSubmit={guardarAgente} noValidate>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="ag-nombre">Nombre visible para las empresas</Label>
                  <Input id="ag-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} className={TACTIL} maxLength={NOMBRE_AGENTE_MAX} autoComplete="off" aria-invalid={tocado && !!problemaNombre} aria-describedby="ag-nombre-ayuda" />
                  <p id="ag-nombre-ayuda" className={`text-[12.5px] ${tocado && problemaNombre ? "text-destructive" : "text-muted-foreground"}`} role={tocado && problemaNombre ? "alert" : undefined}>{tocado && problemaNombre ? problemaNombre : "Nombre y apellido o el nombre del equipo. No pongas correos ni teléfonos."}</p>
                </div>
                <div className="flex items-start gap-2">
                  <Checkbox id="ag-disponible" className="mt-1 size-5" checked={disponible} onCheckedChange={(v) => setDisponible(v === true)} />
                  <Label htmlFor="ag-disponible" className="min-h-11 flex-1 font-normal">Estoy disponible: las empresas pueden elegirme para abrir una sesión.</Label>
                </div>
                <div><Button type="submit" className={TACTIL} disabled={pidiendo !== null} data-testid="guardar-agente">Guardar registro</Button></div>
              </form>
            </>
          )}
          <p className="text-[13px] text-muted-foreground">Tu identificador, por si una empresa lo pide: <code className="break-all" data-testid="id-agente">{perfil.usuario}</code></p>
        </CardContent>
      </Card>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {aviso ? <Alerta tipo="ok">{aviso}</Alerta> : null}
      {sesiones === null && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
      {sesiones !== null ? (
        <Card data-testid="sesiones-soporte">
          <CardHeader><CardTitle>Sesiones de soporte</CardTitle><CardDescription>Las abiertas primero. Solo una sesión abierta permite pedir el resumen de la empresa.</CardDescription></CardHeader>
          <CardContent>
            {ordenadas.length === 0 ? <p className="text-muted-foreground" data-testid="sin-sesiones">No tienes ninguna sesión de soporte. Cuando una empresa te abra una, aparecerá aquí.</p> : (
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {ordenadas.map((s) => {
                  const e = estadoSesion(s, ahora);
                  const puede = puedePedirDatos(s, ahora);
                  return (
                    <li key={s.id} className="flex flex-col gap-2 rounded-lg border p-3" data-testid="sesion-soporte" data-estado={e}>
                      <div className="flex flex-wrap items-center gap-2">
                        <strong>{s.empresa}</strong>
                        <Badge variant={e === "abierta" ? "default" : "outline"}>{ROTULO_SESION[e]}</Badge>
                        {e === "abierta" ? <span className="text-[13px] text-muted-foreground tabular-nums">Quedan {minutosRestantes(s, ahora)} min</span> : null}
                        <span className="flex-1" />
                        <Button className={TACTIL} variant="outline" disabled={!puede || pidiendo !== null} onClick={() => void verResumen(s)} data-testid="ver-resumen-soporte" aria-describedby={puede ? undefined : `sin-acceso-${s.id}`}><LifeBuoyIcon /> Ver resumen de la empresa</Button>
                        {puede ? <Button className={TACTIL} variant="outline" disabled={pidiendo !== null} onClick={() => void cerrar(s)} data-testid="cerrar-sesion-soporte"><XIcon /> Cerrar sesión</Button> : null}
                      </div>
                      <p className="text-[13px] text-muted-foreground">Ticket {s.ticket} · {s.motivo}</p>
                      <p className="text-[13px] text-muted-foreground">Desde {cuando(s.inicio)} hasta {cuando(s.fin)}{s.cerrada_en ? ` · cerrada el ${cuando(s.cerrada_en)}` : ""}</p>
                      {!puede ? <p id={`sin-acceso-${s.id}`} className="text-[13px] text-muted-foreground">{e === "abierta" ? "Esta sesión es de otro agente de soporte." : "Sin sesión abierta no se pueden ver datos de esta empresa."}</p> : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}
      {abierta ? (
        <Card data-testid="resumen-soporte">
          <CardHeader><CardTitle>{abierta.resumen.empresa}</CardTitle><CardDescription>Resumen con la sesión del ticket {abierta.sesion.ticket}. No incluye datos de personas.</CardDescription></CardHeader>
          <CardContent>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted-foreground">Sedes</dt><dd className="m-0 font-semibold tabular-nums">{abierta.resumen.sedes}</dd>
              <dt className="text-muted-foreground">Trabajadores activos</dt><dd className="m-0 font-semibold tabular-nums">{abierta.resumen.trabajadores_activos}</dd>
              <dt className="text-muted-foreground">Última actividad</dt><dd className="m-0 font-semibold">{abierta.resumen.ultima_actividad ? cuando(abierta.resumen.ultima_actividad) : "—"}</dd>
              <dt className="text-muted-foreground">Módulos activos</dt>
              <dd className="m-0 flex flex-wrap gap-1.5">{abierta.resumen.modulos_activos.length === 0 ? "Ninguno" : abierta.resumen.modulos_activos.map((m) => <Badge key={m} variant="secondary">{nombreModulo(m)}</Badge>)}</dd>
            </dl>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
