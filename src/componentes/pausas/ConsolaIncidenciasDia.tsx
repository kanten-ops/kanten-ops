"use client";

// Panel «Incidencias del día»: lo que el servidor calculó para cada sede (o para toda la empresa). Quien gestiona justifica o
// resuelve con un comentario; eso crea un movimiento aparte y no toca el libro de fichajes.
import { useCallback, useMemo, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { estilos } from "@/componentes/activos/comun";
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
      acciones={<button className="btn btn-s" onClick={() => void recargar()} data-testid="recalcular">Recalcular</button>}>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className={estilos.filtros}>
        <div className="campo"><label htmlFor="pi-dia">Día</label>
          <div className="fila" style={{ gap: 6 }}>
            <button className="btn btn-s" aria-label="Día anterior" onClick={() => setDia(sumarDias(dia, -1))}>‹</button>
            <input id="pi-dia" type="date" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} />
            <button className="btn btn-s" aria-label="Día siguiente" onClick={() => setDia(sumarDias(dia, 1))}>›</button>
          </div></div>
        <div className="campo"><label htmlFor="pi-sede">Sede</label><select id="pi-sede" value={sede} onChange={(e) => setSede(e.target.value)}><option value="">Toda la empresa</option>{p.sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
        <div className="campo"><label htmlFor="pi-tipo">Tipo</label><select id="pi-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as "" | TipoIncidencia)}><option value="">Todos</option>{TIPOS_INCIDENCIA.map((t) => <option key={t} value={t}>{ROTULO_TIPO_CORTO[t]}</option>)}</select></div>
        <div className="campo"><label htmlFor="pi-est">Estado</label><select id="pi-est" value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos</option><option value="abierta">Abiertas</option><option value="justificada">Justificadas</option><option value="resuelta">Resueltas</option></select></div>
      </div>

      <div className={estilos.cifras} data-testid="resumen-incidencias">
        <div className={estilos.cifra} data-alerta={resumen.abiertas > 0 ? "1" : "0"}><strong data-testid="total-abiertas">{resumen.abiertas}</strong><span>abiertas de {resumen.total}</span></div>
        {resumen.porTipo.map(([t, n]) => <div key={t} className={estilos.cifra}><strong>{n}</strong><span>{ROTULO_TIPO_CORTO[t]}</span></div>)}
      </div>

      {p.puedeGestionar && marcables.length > 0 ? (
        <div className="fila" style={{ gap: 8 }}>
          <button className="btn btn-s" onClick={() => setMarcadas(new Set(marcables.map((x) => x.id)))}>Marcar las abiertas</button>
          <button className="btn btn-s" disabled={marcadas.size === 0} onClick={() => setLote(true)} data-testid="resolver-lote">Resolver o justificar {marcadas.size || ""} marcadas</button>
        </div>
      ) : null}

      {filas === null ? <p role="status" className="suave">Cargando…</p> : lista.length === 0 ? <div className="vacio" data-testid="sin-incidencias">No hay incidencias con estos filtros.</div> : grupos.map(([sid, items]) => (
        <section key={sid} className="pila" aria-label={nombreSede(sid || null)} data-testid="grupo-sede">
          <h2 style={{ fontSize: 17, margin: "8px 0 0" }}>{nombreSede(sid || null)} <span className="suave" style={{ fontWeight: 400 }}>({items.length})</span></h2>
          <ul className="lista-recibos" style={{ listStyle: "none", padding: 0 }}>
            {items.map((x) => (
              <li key={x.id} className={estilos.item} data-alerta={x.estado === "abierta" ? "1" : "0"} data-testid="incidencia-dia" data-tipo={x.tipo} data-estado={x.estado}>
                <div className="fila" style={{ gap: 10, alignItems: "flex-start" }}>
                  {p.puedeGestionar && x.estado === "abierta" ? <input type="checkbox" aria-label={`Marcar ${ROTULO_TIPO_CORTO[x.tipo]} de ${nombres[x.worker_ref] ?? "la persona"}`} checked={marcadas.has(x.id)} onChange={() => alternar(x.id)} style={{ width: 22, height: 22 }} /> : null}
                  <div>
                    <strong>{ROTULO_TIPO[x.tipo]}</strong> <span className={`insignia ${x.estado === "abierta" ? "error" : "neutra"}`}>{ROTULO_ESTADO[x.estado]}</span>
                    <div>{nombres[x.worker_ref] ?? "Persona"} · {detalleIncidencia(x.tipo, x.detalle, hora)}</div>
                    <div className="suave" style={{ fontSize: 13 }}>
                      Detectada a las {hora(x.detectada_en)}
                      {x.aviso_trabajador_en ? ` · avisada a la persona a las ${hora(x.aviso_trabajador_en)}` : ""}
                      {x.aviso_responsable_en ? ` · avisado el responsable a las ${hora(x.aviso_responsable_en)}` : ""}
                    </div>
                    {x.ultimo_comentario ? <div className="suave" style={{ fontSize: 13 }}>«{x.ultimo_comentario}» ({ROTULO_ORIGEN[x.ultimo_origen ?? ""] ?? ""})</div> : null}
                  </div>
                </div>
                <button className="btn btn-s" onClick={() => setGestion(x)} data-testid="abrir-incidencia">{p.puedeGestionar && x.estado === "abierta" ? "Gestionar" : "Ver"}</button>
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
    <Dialogo titulo={`${ROTULO_TIPO[i.tipo]}: ${nombre}`} onCerrar={onCerrar} ancho>
      <p>{detalleIncidencia(i.tipo, i.detalle, hora)}</p>
      <p className="suave">La justificación o la resolución se guardan como un registro aparte. El libro de fichajes no cambia.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <h3 style={{ fontSize: 15 }}>Historial</h3>
      {mov === null ? <p className="suave">Cargando…</p> : mov.length === 0 ? <p className="suave">Sin movimientos todavía.</p> : (
        <ul style={{ paddingLeft: 18 }} data-testid="historial-incidencia">{mov.map((m) => <li key={m.id}><strong>{ROTULO_MOVIMIENTO[m.estado]}</strong> · {ROTULO_ORIGEN[m.origen]} · {hora(m.en)}{m.comentario ? `: ${m.comentario}` : ""}</li>)}</ul>)}
      {avisos.length > 0 ? <p className="suave" style={{ fontSize: 13 }}>Avisos: {avisos.map((a) => `${a.nivel === "trabajador" ? "persona" : "responsable"} a las ${hora(a.creado_en)}${a.correos > 0 ? ` (${a.correos} correo en cola)` : ""}`).join(" · ")}</p> : null}
      {puede ? (
        <>
          <div className="campo"><label htmlFor="pi-com">Comentario</label><textarea id="pi-com" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} data-testid="comentario-gestion" /></div>
          <div className="fila" style={{ gap: 8, flexWrap: "wrap" }}>
            {cierra ? <><button className="btn btn-primario" disabled={guardando || texto.trim().length < 3} onClick={() => void decidir("justificada")} data-testid="justificar">Justificar</button>
              <button className="btn" disabled={guardando || texto.trim().length < 3} onClick={() => void decidir("resuelta")} data-testid="resolver">Resolver</button></> :
              <button className="btn" disabled={guardando || texto.trim().length < 3} onClick={() => void decidir("reabierta")} data-testid="reabrir">Reabrir</button>}
            <button className="btn btn-s" onClick={onCerrar}>Cerrar</button>
          </div>
        </>) : <button className="btn btn-s" onClick={onCerrar}>Cerrar</button>}
    </Dialogo>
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
    <Dialogo titulo={`${ids.length} incidencias marcadas`} onCerrar={onCerrar}>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="campo"><label htmlFor="pl-com">Comentario para todas</label><textarea id="pl-com" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} data-testid="comentario-lote" /></div>
      <div className="fila" style={{ gap: 8 }}>
        <button className="btn btn-primario" disabled={guardando || texto.trim().length < 3} onClick={() => void decidir("justificada")} data-testid="lote-justificar">Justificar todas</button>
        <button className="btn" disabled={guardando || texto.trim().length < 3} onClick={() => void decidir("resuelta")} data-testid="lote-resolver">Resolver todas</button>
        <button className="btn btn-s" onClick={onCerrar}>Cancelar</button>
      </div>
    </Dialogo>
  );
}
