"use client";

// Soporte de OpskrOn, visto por la empresa. Sin una sesión de soporte abierta, la plataforma no ve los datos de ninguna empresa, y la sesión
// la abre aquí el administrador, con segundo factor: el consentimiento es suyo. Lleva un motivo, un ticket y dura de 1 a 8 horas; cada
// apertura, cierre y lectura queda en el registro de auditoría de la empresa. La sesión se puede cerrar antes de que caduque.
import { useCallback, useState, type FormEvent } from "react";
import { LifeBuoyIcon, XIcon } from "lucide-react";
import Alerta from "@/componentes/ui/Alerta";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import { aErrorApi } from "@/lib/api";
import { useAhora, useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { soporteApi } from "@/soporte/api";
import {
  HORAS_MAX, HORAS_MIN, HORAS_POR_DEFECTO, MOTIVO_MAX, MOTIVO_MIN, ROTULO_RECORDADA, anadirRecordada, claveSesiones, estadoRecordada, leerRecordadas, marcarCerrada,
  mensajeSoporte, minutosQueQuedan, validarApertura, type DatosApertura, type SesionRecordada,
} from "@/soporte/logica";

const TACTIL = "min-h-11";
const cuando = (iso: string) => new Date(iso).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" });
const VACIO: DatosApertura = { agente: "", ticket: "", motivo: "", horas: HORAS_POR_DEFECTO };

function leer(clave: string): SesionRecordada[] { try { return leerRecordadas(localStorage.getItem(clave)); } catch { return []; } }
function guardar(clave: string, lista: SesionRecordada[]) { try { localStorage.setItem(clave, JSON.stringify(lista)); } catch { /* sin almacenamiento: la lista de esta pantalla no se recuerda */ } }

export default function PaginaSoporteEmpresa() {
  const { cliente, perfil } = useSesionLista();
  const ahora = useAhora() || 1;
  const clave = claveSesiones(perfil.tenant.id);
  const [lista, setLista] = useState<SesionRecordada[]>([]);
  const [d, setD] = useState<DatosApertura>(VACIO);
  const [tocado, setTocado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const problemas = validarApertura(d);
  const hay = Object.keys(problemas).length > 0;
  const actua = perfil.rol === "admin_tenant" && perfil.mfa;
  const cargar = useCallback(async () => { setLista(leer(clave)); }, [clave]);
  useCargaDiferida(cargar);

  if (perfil.rol !== "admin_tenant") return <Alerta tipo="aviso">Las sesiones de soporte las abre el administrador de la empresa.</Alerta>;
  if (!actua) return <Alerta tipo="aviso">Para abrir una sesión de soporte hace falta confirmar con el segundo factor.</Alerta>;

  async function abrir(e: FormEvent) {
    e.preventDefault();
    setTocado(true); setAviso(""); setError("");
    if (hay) return;
    setOcupado(true);
    try {
      const r = await soporteApi.abrir(cliente, perfil.tenant.id, d);
      const nueva: SesionRecordada = { id: r.sesion_id, ticket: r.ticket, motivo: d.motivo.trim(), inicio: r.inicio, fin: r.fin, cerradaEn: null };
      const nuevaLista = anadirRecordada(lista, nueva, Date.now());
      guardar(clave, nuevaLista); setLista(nuevaLista);
      setAviso(`Sesión abierta hasta las ${new Date(r.fin).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" })}. El agente puede ver el resumen de tu empresa mientras dure.`);
      setD(VACIO); setTocado(false);
    } catch (x) {
      const err = aErrorApi(x);
      setError(mensajeSoporte(err.codigo, err.detalle, err.message));
    } finally { setOcupado(false); }
  }

  async function cerrar(s: SesionRecordada) {
    setOcupado(true); setAviso(""); setError("");
    try {
      const r = await soporteApi.cerrar(cliente, s.id);
      const nuevaLista = marcarCerrada(lista, s.id, new Date().toISOString());
      guardar(clave, nuevaLista); setLista(nuevaLista);
      setAviso(r.estado === "cerrada" ? "Sesión cerrada. La plataforma ya no ve los datos de tu empresa." : r.estado === "caducada" ? "La sesión ya había caducado." : "La sesión ya estaba cerrada.");
    } catch (x) {
      const err = aErrorApi(x);
      setError(mensajeSoporte(err.codigo, err.detalle, err.message));
    } finally { setOcupado(false); }
  }

  const campo = <K extends keyof DatosApertura>(k: K, v: DatosApertura[K]) => setD((x) => ({ ...x, [k]: v }));
  const ayuda = (id: string, k: keyof DatosApertura, texto: string) => (
    <p id={`${id}-ayuda`} className={`text-[12.5px] ${tocado && problemas[k] ? "text-destructive" : "text-muted-foreground"}`} role={tocado && problemas[k] ? "alert" : undefined}>{tocado && problemas[k] ? problemas[k] : texto}</p>
  );

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="pagina-soporte-empresa">
      <h1 className="text-[22px] font-bold">Soporte de OpskrOn</h1>
      <p className="max-w-[70ch] text-muted-foreground">Sin una sesión abierta, la plataforma no ve los datos de ninguna empresa. Tú la abres, con un motivo y un ticket, y dura como máximo {HORAS_MAX} horas. Con la sesión abierta, el agente solo ve un resumen: el nombre de la empresa, el número de sedes y de trabajadores activos, los módulos activos y la última actividad. Cada apertura, cierre y lectura queda en el registro de auditoría de tu empresa.</p>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {aviso ? <Alerta tipo="ok"><span data-testid="aviso-soporte">{aviso}</span></Alerta> : null}

      <Card data-testid="abrir-sesion-soporte">
        <CardHeader>
          <CardTitle>Abrir una sesión de soporte</CardTitle>
          <CardDescription>El identificador del agente te lo da la persona de soporte desde su pantalla de Soporte. No lo elijas por tu cuenta: solo vale el de un agente de la plataforma.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-3" onSubmit={abrir} noValidate>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="so-agente">Identificador del agente de soporte</Label>
              <Input id="so-agente" value={d.agente} onChange={(e) => campo("agente", e.target.value)} className={TACTIL} spellCheck={false} autoComplete="off" placeholder="00000000-0000-0000-0000-000000000000" aria-invalid={tocado && !!problemas.agente} aria-describedby="so-agente-ayuda" />
              {ayuda("so-agente", "agente", "36 caracteres con guiones.")}
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="so-ticket">Ticket</Label>
                <Input id="so-ticket" value={d.ticket} onChange={(e) => campo("ticket", e.target.value)} className={TACTIL} maxLength={60} autoComplete="off" aria-invalid={tocado && !!problemas.ticket} aria-describedby="so-ticket-ayuda" />
                {ayuda("so-ticket", "ticket", "La referencia de la petición de ayuda.")}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="so-horas">Duración</Label>
                <NativeSelect id="so-horas" value={String(d.horas)} onChange={(e) => campo("horas", Number(e.target.value))} className={TACTIL}>
                  {Array.from({ length: HORAS_MAX - HORAS_MIN + 1 }, (_, i) => HORAS_MIN + i).map((h) => <NativeSelectOption key={h} value={h}>{h} {h === 1 ? "hora" : "horas"}</NativeSelectOption>)}
                </NativeSelect>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="so-motivo">Motivo</Label>
              <Input id="so-motivo" value={d.motivo} onChange={(e) => campo("motivo", e.target.value)} className={TACTIL} maxLength={MOTIVO_MAX} autoComplete="off" aria-invalid={tocado && !!problemas.motivo} aria-describedby="so-motivo-ayuda" />
              {ayuda("so-motivo", "motivo", `Entre ${MOTIVO_MIN} y ${MOTIVO_MAX} caracteres: qué necesitas que revise el agente.`)}
            </div>
            <div><Button type="submit" className={TACTIL} disabled={ocupado} data-testid="abrir-sesion-enviar"><LifeBuoyIcon /> Abrir la sesión</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card data-testid="sesiones-abiertas-aqui">
        <CardHeader>
          <CardTitle>Sesiones abiertas desde este navegador</CardTitle>
          <CardDescription>Aquí puedes cerrar una sesión antes de que caduque. El registro completo está en la auditoría de tu empresa.</CardDescription>
        </CardHeader>
        <CardContent>
          {lista.length === 0 ? <p className="text-muted-foreground" data-testid="sin-sesiones-abiertas">No hay ninguna sesión abierta desde este navegador.</p> : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {lista.map((s) => {
                const e = estadoRecordada(s, ahora);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3" data-testid="sesion-abierta" data-estado={e}>
                    <div className="mr-auto flex min-w-0 flex-col gap-0.5">
                      <strong className="break-words">Ticket {s.ticket}</strong>
                      <span className="text-[13px] text-muted-foreground">{s.motivo}</span>
                      <span className="text-[13px] text-muted-foreground">Desde {cuando(s.inicio)} hasta {cuando(s.fin)}{s.cerradaEn ? ` · cerrada el ${cuando(s.cerradaEn)}` : ""}</span>
                    </div>
                    <Badge variant={e === "abierta" ? "default" : "outline"}>{ROTULO_RECORDADA[e]}</Badge>
                    {e === "abierta" ? <span className="text-[13px] tabular-nums text-muted-foreground">Quedan {minutosQueQuedan(s, ahora)} min</span> : null}
                    {e === "abierta" ? <Button variant="outline" className={TACTIL} disabled={ocupado} onClick={() => void cerrar(s)} data-testid="cerrar-sesion"><XIcon /> Cerrar sesión</Button> : null}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
