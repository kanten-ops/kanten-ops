"use client";

// Soporte: sesiones de soporte de la persona que administra la plataforma. Sin una sesión abierta no hay petición de datos de ninguna
// empresa: la sesión la abre el administrador de la empresa, con motivo, ticket y un máximo de 8 horas, y se cierra sola o antes.
// Aquí solo se ve el resumen de una empresa con sesión abierta (api.soporte_resumen); el servidor vuelve a comprobar la sesión en cada
// llamada y anota cada lectura en el registro de la empresa. El agente puede cerrar su propia sesión antes de que caduque.
import { useCallback, useMemo, useState } from "react";
import { LifeBuoyIcon, XIcon } from "lucide-react";
import Alerta from "@/componentes/ui/Alerta";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { nombreModulo } from "@/app/facturacion/textos";
import { aErrorApi } from "@/lib/api";
import { useAhora, useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { ROTULO_SESION, cuando, estadoSesion, mensajePlataforma, minutosRestantes, ordenarSesiones, puedePedirDatos } from "@/superadmin/logica";
import { superadminApi } from "@/superadmin/api";
import type { ResumenSoporte, SesionSoporte } from "@/superadmin/tipos";
import { TACTIL } from "./comun";

export default function SoporteSuperadmin() {
  const { cliente, perfil } = useSesionLista();
  const ahora = useAhora() || 1;
  const [sesiones, setSesiones] = useState<SesionSoporte[] | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [abierta, setAbierta] = useState<{ sesion: SesionSoporte; resumen: ResumenSoporte } | null>(null);
  const [pidiendo, setPidiendo] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setSesiones(await superadminApi.sesionesSoporte(cliente));
      setError("");
    } catch (e) { const x = aErrorApi(e); setError(mensajePlataforma(x.codigo, x.detalle, x.message)); setSesiones((v) => v ?? []); }
  }, [cliente]);
  useCargaDiferida(cargar);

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
      <p className="text-[14px] text-muted-foreground">Para que una empresa te abra una sesión, dale tu identificador de agente: <code className="break-all" data-testid="id-agente">{perfil.usuario}</code></p>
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
