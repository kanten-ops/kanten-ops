"use client";

// Panel «Incidencias del día»: lo que el servidor calculó para cada sede (o para toda la empresa). Quien gestiona justifica o
// resuelve con un comentario; eso crea un movimiento aparte y no toca el libro de fichajes.
import { useCallback, useMemo, useState } from "react";
import Alerta from "@/componentes/ui/Alerta";
import Cifra from "@/componentes/ui/Cifra";
import { Badge } from "@/componentes/ui/shadcn/badge";
import { Button } from "@/componentes/ui/shadcn/button";
import { Card } from "@/componentes/ui/shadcn/card";
import { Checkbox } from "@/componentes/ui/shadcn/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/componentes/ui/shadcn/dialog";
import { Input } from "@/componentes/ui/shadcn/input";
import { Label } from "@/componentes/ui/shadcn/label";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/shadcn/native-select";
import { Textarea } from "@/componentes/ui/shadcn/textarea";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaLocal, horaLocal, sumarDias } from "@/lib/tiempo";
import { avisosDe, decidirIncidencia, decidirVarias, evaluarIncidencias, incidenciasDelDia, movimientosDe, nombresPausas } from "@/pausas/api";
import { ROTULO_ESTADO, ROTULO_MOVIMIENTO, ROTULO_ORIGEN, ROTULO_TIPO, ROTULO_TIPO_CORTO, detalleIncidencia } from "@/pausas/textos";
import { TIPOS_INCIDENCIA, type AvisoFila, type IncidenciaFila, type MovimientoFila, type TipoIncidencia } from "@/pausas/tipos";
import { MarcoPausas, usePermisosPausas } from "./comun";

export default function ConsolaIncidenciasDia() {
  const { cliente } = useSesionLista();
  const p = usePermisosPausas();
  const tz = p.sedes[0]?.zona_horaria ?? "Europe/Madrid";
  const [dia, setDia] = useState(() => fechaLocal(new Date().toISOString(), "Europe/Madrid"));
  const [sede, setSede] = useState("");
  const [tipo, setTipo] = useState<"" | TipoIncidencia>("");
  const [estado, setEstado] = useState("abierta");
  const [filas, setFilas] = useState<IncidenciaFila[] | null>(null);
  const [nombres, setNombres] = useState<Record<string, string | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [gestion, setGestion] = useState<IncidenciaFila | null>(null);
  const [lote, setLote] = useState(false);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());

  const recargar = useCallback(async () => {
    try {
      await evaluarIncidencias(cliente).catch(() => null); // el servidor limita la frecuencia; sin pg_cron, abrir el panel también calcula
      const r = await incidenciasDelDia(cliente, dia, sede || null);
      setFilas(r);
      setError(null);
      const refs = [...new Set(r.map((x) => x.worker_ref))];
      if (refs.length) setNombres(await nombresPausas(cliente, refs).catch(() => ({})));
    } catch (e) { setError((e as Error).message); }
  }, [cliente, dia, sede]);
  useCargaDiferida(recargar);

  const lista = useMemo(() => (filas ?? []).filter((x) => (!tipo || x.tipo === tipo) && (!estado || x.estado === estado)), [filas, tipo, estado]);
  const nombreSede = (id: string | null) => p.sedes.find((s) => s.id === id)?.nombre ?? "Sin sede";
  const grupos = useMemo(() => {
    const m = new Map<string, IncidenciaFila[]>();
    for (const x of lista) m.set(x.sede_id ?? "", [...(m.get(x.sede_id ?? "") ?? []), x]);
    return [...m.entries()].sort((a, b) => nombreSede(a[0] || null).localeCompare(nombreSede(b[0] || null)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nombreSede depende de p.sedes
  }, [lista, p.sedes]);
  const resumen = useMemo(() => {
    const abiertas = (filas ?? []).filter((x) => x.estado === "abierta");
    return { abiertas: abiertas.length, total: (filas ?? []).length, porTipo: TIPOS_INCIDENCIA.map((t) => [t, abiertas.filter((x) => x.tipo === t).length] as const) };
  }, [filas]);
  const hora = (iso: string) => horaLocal(iso, tz);
  const marcables = lista.filter((x) => x.estado === "abierta");
  const alternar = (id: string) => setMarcadas((m) => { const n = new Set(m); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <MarcoPausas activa="/consola/incidencias" titulo="Incidencias del día" testid="consola-incidencias-dia"
      acciones={<Button variant="outline" size="sm" onClick={() => void recargar()} data-testid="recalcular">Recalcular</Button>}>
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5"><Label htmlFor="pi-dia">Día</Label>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="icon-sm" aria-label="Día anterior" onClick={() => setDia(sumarDias(dia, -1))}>‹</Button>
            <Input id="pi-dia" type="date" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} className="min-h-0 w-auto" />
            <Button variant="outline" size="icon-sm" aria-label="Día siguiente" onClick={() => setDia(sumarDias(dia, 1))}>›</Button>
          </div></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="pi-sede">Sede</Label><NativeSelect id="pi-sede" value={sede} onChange={(e) => setSede(e.target.value)}><NativeSelectOption value="">Toda la empresa</NativeSelectOption>{p.sedes.map((s) => <NativeSelectOption key={s.id} value={s.id}>{s.nombre}</NativeSelectOption>)}</NativeSelect></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="pi-tipo">Tipo</Label><NativeSelect id="pi-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as "" | TipoIncidencia)}><NativeSelectOption value="">Todos</NativeSelectOption>{TIPOS_INCIDENCIA.map((t) => <NativeSelectOption key={t} value={t}>{ROTULO_TIPO_CORTO[t]}</NativeSelectOption>)}</NativeSelect></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="pi-est">Estado</Label><NativeSelect id="pi-est" value={estado} onChange={(e) => setEstado(e.target.value)}><NativeSelectOption value="">Todos</NativeSelectOption><NativeSelectOption value="abierta">Abiertas</NativeSelectOption><NativeSelectOption value="justificada">Justificadas</NativeSelectOption><NativeSelectOption value="resuelta">Resueltas</NativeSelectOption></NativeSelect></div>
      </div>

      <div className="flex flex-wrap gap-3" data-testid="resumen-incidencias">
        <Cifra valor={resumen.abiertas} texto={`abiertas de ${resumen.total}`} alerta={resumen.abiertas > 0} testIdValor="total-abiertas" />
        {resumen.porTipo.map(([t, n]) => <Cifra key={t} valor={n} texto={ROTULO_TIPO_CORTO[t]} />)}
      </div>

      {p.puedeGestionar && marcables.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setMarcadas(new Set(marcables.map((x) => x.id)))}>Marcar las abiertas</Button>
          <Button variant="outline" size="sm" disabled={marcadas.size === 0} onClick={() => setLote(true)} data-testid="resolver-lote">Resolver o justificar {marcadas.size || ""} marcadas</Button>
        </div>
      ) : null}

      {filas === null ? <p role="status" className="text-muted-foreground">Cargando…</p> : lista.length === 0 ? <div className="rounded-xl border border-dashed bg-card p-7 text-center text-muted-foreground" data-testid="sin-incidencias">No hay incidencias con estos filtros.</div> : grupos.map(([sid, items]) => (
        <section key={sid} className="flex flex-col gap-2" aria-label={nombreSede(sid || null)} data-testid="grupo-sede">
          <h2 className="mt-2 text-[17px] font-bold">{nombreSede(sid || null)} <span className="font-normal text-muted-foreground">({items.length})</span></h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {items.map((x) => (
              <li key={x.id} data-testid="incidencia-dia" data-tipo={x.tipo} data-estado={x.estado}>
                <Card className={`flex-row items-start justify-between gap-3 px-4 py-3 ${x.estado === "abierta" ? "border-destructive/50" : ""}`} data-alerta={x.estado === "abierta" ? "1" : "0"}>
                  <div className="flex items-start gap-3">
                    {p.puedeGestionar && x.estado === "abierta" ? <Checkbox className="mt-1 size-5" aria-label={`Marcar ${ROTULO_TIPO_CORTO[x.tipo]} de ${nombres[x.worker_ref] ?? "la persona"}`} checked={marcadas.has(x.id)} onCheckedChange={() => alternar(x.id)} /> : null}
                    <div className="flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-2"><strong>{ROTULO_TIPO[x.tipo]}</strong> <Badge variant={x.estado === "abierta" ? "destructive" : "outline"}>{ROTULO_ESTADO[x.estado]}</Badge></div>
                      <div>{nombres[x.worker_ref] ?? "Persona"} · {detalleIncidencia(x.tipo, x.detalle, hora)}</div>
                      <div className="text-[13px] text-muted-foreground">
                        Detectada a las {hora(x.detectada_en)}
                        {x.aviso_trabajador_en ? ` · avisada a la persona a las ${hora(x.aviso_trabajador_en)}` : ""}
                        {x.aviso_responsable_en ? ` · avisado el responsable a las ${hora(x.aviso_responsable_en)}` : ""}
                      </div>
                      {x.ultimo_comentario ? <div className="text-[13px] text-muted-foreground">«{x.ultimo_comentario}» ({ROTULO_ORIGEN[x.ultimo_origen ?? ""] ?? ""})</div> : null}
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setGestion(x)} data-testid="abrir-incidencia">{p.puedeGestionar && x.estado === "abierta" ? "Gestionar" : "Ver"}</Button>
                </Card>
              </li>))}
          </ul>
        </section>))}
      {gestion ? <Gestionar i={gestion} nombre={nombres[gestion.worker_ref] ?? "Persona"} puede={p.puedeGestionar} hora={hora} onCerrar={() => setGestion(null)} onHecho={async () => { setGestion(null); await recargar(); }} /> : null}
      {lote ? <GestionarLote ids={[...marcadas]} onCerrar={() => setLote(false)} onHecho={async () => { setLote(false); setMarcadas(new Set()); await recargar(); }} /> : null}
    </MarcoPausas>
  );
}

function Gestionar({ i, nombre, puede, hora, onCerrar, onHecho }: { i: IncidenciaFila; nombre: string; puede: boolean; hora: (iso: string) => string; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [mov, setMov] = useState<MovimientoFila[] | null>(null);
  const [avisos, setAvisos] = useState<AvisoFila[]>([]);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  useCargaDiferida(async () => {
    try { const [m, a] = await Promise.all([movimientosDe(cliente, i.id), avisosDe(cliente, i.id)]); setMov(m); setAvisos(a); } catch (e) { setError((e as Error).message); }
  });
  async function decidir(e: "justificada" | "resuelta" | "reabierta") {
    setGuardando(true); setError("");
    try { await decidirIncidencia(cliente, i.id, e, texto); await onHecho(); } catch (er) { setError((er as Error).message); setGuardando(false); }
  }
  const cierra = i.estado === "abierta";
  return (
    <Dialog open onOpenChange={(a) => { if (!a) onCerrar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{`${ROTULO_TIPO[i.tipo]}: ${nombre}`}</DialogTitle><DialogDescription>{detalleIncidencia(i.tipo, i.detalle, hora)}</DialogDescription></DialogHeader>
        <p className="text-sm text-muted-foreground">La justificación o la resolución se guardan como un registro aparte. El libro de fichajes no cambia.</p>
        {error ? <Alerta tipo="error">{error}</Alerta> : null}
        <h3 className="text-[15px] font-bold">Historial</h3>
        {mov === null ? <p className="text-muted-foreground">Cargando…</p> : mov.length === 0 ? <p className="text-muted-foreground">Sin movimientos todavía.</p> : (
          <ul className="m-0 list-disc pl-5 text-sm" data-testid="historial-incidencia">{mov.map((m) => <li key={m.id}><strong>{ROTULO_MOVIMIENTO[m.estado]}</strong> · {ROTULO_ORIGEN[m.origen]} · {hora(m.en)}{m.comentario ? `: ${m.comentario}` : ""}</li>)}</ul>)}
        {avisos.length > 0 ? <p className="text-[13px] text-muted-foreground">Avisos: {avisos.map((a) => `${a.nivel === "trabajador" ? "persona" : "responsable"} a las ${hora(a.creado_en)}${a.correos > 0 ? ` (${a.correos} correo en cola)` : ""}`).join(" · ")}</p> : null}
        {puede ? (
          <>
            <div className="flex flex-col gap-1.5"><Label htmlFor="pi-com">Comentario</Label><Textarea id="pi-com" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} data-testid="comentario-gestion" /></div>
            <div className="flex flex-wrap gap-2">
              {cierra ? <><Button disabled={guardando || texto.trim().length < 3} onClick={() => void decidir("justificada")} data-testid="justificar">Justificar</Button>
                <Button variant="outline" disabled={guardando || texto.trim().length < 3} onClick={() => void decidir("resuelta")} data-testid="resolver">Resolver</Button></> :
                <Button variant="outline" disabled={guardando || texto.trim().length < 3} onClick={() => void decidir("reabierta")} data-testid="reabrir">Reabrir</Button>}
              <Button variant="ghost" size="sm" onClick={onCerrar}>Cerrar</Button>
            </div>
          </>) : <Button variant="outline" size="sm" className="self-start" onClick={onCerrar}>Cerrar</Button>}
      </DialogContent>
    </Dialog>
  );
}

function GestionarLote({ ids, onCerrar, onHecho }: { ids: string[]; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  async function decidir(e: "justificada" | "resuelta") {
    setGuardando(true); setError("");
    try { await decidirVarias(cliente, ids, e, texto); await onHecho(); } catch (er) { setError((er as Error).message); setGuardando(false); }
  }
  return (
    <Dialog open onOpenChange={(a) => { if (!a) onCerrar(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{`${ids.length} incidencias marcadas`}</DialogTitle><DialogDescription>El comentario se guarda en cada una.</DialogDescription></DialogHeader>
        {error ? <Alerta tipo="error">{error}</Alerta> : null}
        <div className="flex flex-col gap-1.5"><Label htmlFor="pl-com">Comentario para todas</Label><Textarea id="pl-com" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} data-testid="comentario-lote" /></div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={guardando || texto.trim().length < 3} onClick={() => void decidir("justificada")} data-testid="lote-justificar">Justificar todas</Button>
          <Button variant="outline" disabled={guardando || texto.trim().length < 3} onClick={() => void decidir("resuelta")} data-testid="lote-resolver">Resolver todas</Button>
          <Button variant="ghost" size="sm" onClick={onCerrar}>Cancelar</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
