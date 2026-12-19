"use client";

// Soporte de OpskrOn, visto por la empresa. Sin una sesión de soporte abierta, la plataforma no ve los datos de ninguna empresa, y la sesión
// la abre aquí el administrador, con segundo factor: el consentimiento es suyo. Elige al agente en una lista (nombre visible e identificador,
// nada más), indica un motivo y un ticket, y dura de 1 a 8 horas; cada apertura, cierre y lectura queda en el registro de auditoría de la
// empresa. Las sesiones se listan desde el servidor, abiertas y cerradas, con paginación: no se recuerda nada en el navegador.
import { useCallback, useState, type FormEvent } from "react";
import { LifeBuoyIcon, XIcon } from "lucide-react";
import Alerta from "@/componentes/ui/Alerta";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/shadcn/card";
import { Checkbox } from "@/componentes/ui/shadcn/checkbox";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import { aErrorApi } from "@/lib/api";
import { useAhora, useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { soporteApi } from "@/soporte/api";
import {
  HORAS_MAX, HORAS_MIN, HORAS_POR_DEFECTO, MOTIVO_MAX, MOTIVO_MIN, ROTULO_ESTADO_SESION, SESIONES_POR_PAGINA, agenteOfrecido, estadoSesion, mensajeSoporte, minutosQueQuedan,
  paginasDeSesiones, quienCerro, validarApertura, type AgenteSoporte, type DatosApertura, type PaginaSesiones, type SesionEmpresa,
} from "@/soporte/logica";

const TACTIL = "min-h-11";
const cuando = (iso: string) => new Date(iso).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" });
const VACIO: DatosApertura = { agente: "", ticket: "", motivo: "", horas: HORAS_POR_DEFECTO };

export default function PaginaSoporteEmpresa() {
  const { cliente, perfil } = useSesionLista();
  const ahora = useAhora() || 1;
  const [agentes, setAgentes] = useState<AgenteSoporte[] | null>(null);
  const [pagina, setPagina] = useState<PaginaSesiones | null>(null);
  const [numero, setNumero] = useState(1);
  const [soloAbiertas, setSoloAbiertas] = useState(false);
  const [d, setD] = useState<DatosApertura>(VACIO);
  const [tocado, setTocado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const actua = perfil.rol === "admin_tenant" && perfil.mfa;
  // Con la lista de agentes cargada, el agente elegido tiene que ser uno de los que ofrece el servidor.
  const problemas = validarApertura(d);
  if (agentes && !problemas.agente && !agenteOfrecido(agentes, d.agente)) problemas.agente = "Elige uno de los agentes de la lista.";
  const hay = Object.keys(problemas).length > 0;

  const cargarSesiones = useCallback(async (n: number, solo: boolean) => {
    const r = await soporteApi.sesiones(cliente, { limite: SESIONES_POR_PAGINA, desplazamiento: (n - 1) * SESIONES_POR_PAGINA, soloAbiertas: solo });
    setPagina(r);
  }, [cliente]);
  const cargar = useCallback(async () => {
    if (!actua) return;
    try {
      const [lista] = await Promise.all([soporteApi.agentes(cliente), cargarSesiones(1, false)]);
      setAgentes(lista);
      setError("");
    } catch (x) {
      const err = aErrorApi(x);
      setError(mensajeSoporte(err.codigo, err.detalle, err.message));
      setAgentes((v) => v ?? []);
    }
  }, [cliente, actua, cargarSesiones]);
  useCargaDiferida(cargar);

  if (perfil.rol !== "admin_tenant") return <Alerta tipo="aviso">Las sesiones de soporte las abre el administrador de la empresa.</Alerta>;
  if (!actua) return <Alerta tipo="aviso">Para abrir una sesión de soporte hace falta confirmar con el segundo factor.</Alerta>;

  async function irA(n: number, solo: boolean) {
    setOcupado(true); setError("");
    try { await cargarSesiones(n, solo); setNumero(n); setSoloAbiertas(solo); }
    catch (x) { const err = aErrorApi(x); setError(mensajeSoporte(err.codigo, err.detalle, err.message)); }
    finally { setOcupado(false); }
  }

  async function abrir(e: FormEvent) {
    e.preventDefault();
    setTocado(true); setAviso(""); setError("");
    if (hay) return;
    setOcupado(true);
    try {
      const r = await soporteApi.abrir(cliente, perfil.tenant.id, d);
      setAviso(`Sesión abierta hasta las ${new Date(r.fin).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" })}. El agente puede ver el resumen de tu empresa mientras dure.`);
      setD(VACIO); setTocado(false);
      await cargarSesiones(1, soloAbiertas); setNumero(1);
    } catch (x) {
      const err = aErrorApi(x);
      setError(mensajeSoporte(err.codigo, err.detalle, err.message));
    } finally { setOcupado(false); }
  }

  async function cerrar(s: SesionEmpresa) {
    setOcupado(true); setAviso(""); setError("");
    try {
      const r = await soporteApi.cerrar(cliente, s.id);
      setAviso(r.estado === "cerrada" ? "Sesión cerrada. La plataforma ya no ve los datos de tu empresa." : r.estado === "caducada" ? "La sesión ya había caducado." : "La sesión ya estaba cerrada.");
      await cargarSesiones(numero, soloAbiertas);
    } catch (x) {
      const err = aErrorApi(x);
      setError(mensajeSoporte(err.codigo, err.detalle, err.message));
    } finally { setOcupado(false); }
  }

  const campo = <K extends keyof DatosApertura>(k: K, v: DatosApertura[K]) => setD((x) => ({ ...x, [k]: v }));
  const ayuda = (id: string, k: keyof DatosApertura, texto: string) => (
    <p id={`${id}-ayuda`} className={`text-[12.5px] ${tocado && problemas[k] ? "text-destructive" : "text-muted-foreground"}`} role={tocado && problemas[k] ? "alert" : undefined}>{tocado && problemas[k] ? problemas[k] : texto}</p>
  );
  const paginas = pagina ? paginasDeSesiones(pagina.total) : 1;

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="pagina-soporte-empresa">
      <h1 className="text-[22px] font-bold">Soporte de OpskrOn</h1>
      <p className="max-w-[70ch] text-muted-foreground">Sin una sesión abierta, la plataforma no ve los datos de ninguna empresa. Tú la abres, con un motivo y un ticket, y dura como máximo {HORAS_MAX} horas. Con la sesión abierta, el agente solo ve un resumen: el nombre de la empresa, el número de sedes y de trabajadores activos, los módulos activos y la última actividad. Cada apertura, cierre y lectura queda en el registro de auditoría de tu empresa.</p>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {aviso ? <Alerta tipo="ok"><span data-testid="aviso-soporte">{aviso}</span></Alerta> : null}

      <Card data-testid="abrir-sesion-soporte">
        <CardHeader>
          <CardTitle>Abrir una sesión de soporte</CardTitle>
          <CardDescription>Elige a la persona de soporte que te atiende. La lista solo muestra a los agentes de la plataforma que están disponibles.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-3" onSubmit={abrir} noValidate>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="so-agente">Agente de soporte</Label>
              <NativeSelect id="so-agente" value={d.agente} onChange={(e) => campo("agente", e.target.value)} className={TACTIL} aria-invalid={tocado && !!problemas.agente} aria-describedby="so-agente-ayuda" disabled={agentes === null || agentes.length === 0}>
                <NativeSelectOption value="">{agentes === null ? "Cargando…" : agentes.length === 0 ? "Ningún agente disponible" : "Elige un agente"}</NativeSelectOption>
                {(agentes ?? []).map((a) => <NativeSelectOption key={a.id} value={a.id}>{a.nombre_visible}</NativeSelectOption>)}
              </NativeSelect>
              {agentes !== null && agentes.length === 0
                ? <p id="so-agente-ayuda" className={`text-[12.5px] ${tocado ? "text-destructive" : "text-muted-foreground"}`} role={tocado ? "alert" : undefined} data-testid="sin-agentes">Ningún agente de soporte está disponible ahora. Cuando se registre uno aparecerá aquí.</p>
                : ayuda("so-agente", "agente", "Solo se ofrecen agentes registrados y disponibles.")}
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

      <Card data-testid="sesiones-de-la-empresa">
        <CardHeader>
          <CardTitle>Sesiones de soporte de tu empresa</CardTitle>
          <CardDescription>Abiertas y cerradas de los últimos 30 días, la más reciente primero. Aquí puedes cerrar una sesión antes de que caduque. El registro completo está en la auditoría de tu empresa.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-start gap-2">
            <Checkbox id="so-solo-abiertas" className="mt-1 size-5" checked={soloAbiertas} onCheckedChange={(v) => void irA(1, v === true)} disabled={ocupado} />
            <Label htmlFor="so-solo-abiertas" className="min-h-11 flex-1 font-normal">Mostrar solo las sesiones abiertas</Label>
          </div>
          {pagina === null && !error ? <p role="status" className="text-muted-foreground">Cargando…</p> : null}
          {pagina !== null && pagina.filas.length === 0 ? <p className="text-muted-foreground" data-testid="sin-sesiones-abiertas">{soloAbiertas ? "No hay ninguna sesión abierta." : "Tu empresa no ha abierto ninguna sesión de soporte en los últimos 30 días."}</p> : null}
          {pagina !== null && pagina.filas.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {pagina.filas.map((s) => {
                const e = estadoSesion(s, ahora);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3" data-testid="sesion-abierta" data-estado={e}>
                    <div className="mr-auto flex min-w-0 flex-col gap-0.5">
                      <strong className="break-words">Ticket {s.ticket}</strong>
                      <span className="text-[13px] text-muted-foreground">{s.motivo}</span>
                      <span className="text-[13px] text-muted-foreground" data-testid="agente-de-la-sesion">Agente: {s.agente_nombre ?? "sin nombre registrado"}</span>
                      <span className="text-[13px] text-muted-foreground">Desde {cuando(s.inicio)} hasta {cuando(s.fin)}{s.cerrada_en ? ` · ${quienCerro(s)} el ${cuando(s.cerrada_en)}` : ""}</span>
                    </div>
                    <Badge variant={e === "abierta" ? "default" : "outline"}>{ROTULO_ESTADO_SESION[e]}</Badge>
                    {e === "abierta" ? <span className="text-[13px] tabular-nums text-muted-foreground">Quedan {minutosQueQuedan(s, ahora)} min</span> : null}
                    {e === "abierta" ? <Button variant="outline" className={TACTIL} disabled={ocupado} onClick={() => void cerrar(s)} data-testid="cerrar-sesion"><XIcon /> Cerrar sesión</Button> : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
          {pagina !== null && pagina.total > SESIONES_POR_PAGINA ? (
            <nav className="flex flex-wrap items-center gap-3" aria-label="Páginas de sesiones">
              <Button variant="outline" className={TACTIL} disabled={ocupado || numero <= 1} onClick={() => void irA(numero - 1, soloAbiertas)} data-testid="sesiones-anterior">Anterior</Button>
              <span className="text-[13px] text-muted-foreground tabular-nums" data-testid="sesiones-rango">Página {numero} de {paginas} · {pagina.total} sesiones</span>
              <Button variant="outline" className={TACTIL} disabled={ocupado || numero >= paginas} onClick={() => void irA(numero + 1, soloAbiertas)} data-testid="sesiones-siguiente">Siguiente</Button>
            </nav>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
