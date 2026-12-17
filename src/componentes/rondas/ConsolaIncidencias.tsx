"use client";
/* eslint-disable @next/next/no-img-element -- fotos de incidencias (data URL) */

// Incidencias avisadas desde las rondas: con su foto, su urgencia y su estado. Quien gestiona las reconoce y las resuelve.
import { useCallback, useMemo, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { estilos } from "@/componentes/activos/comun";
import { leer, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaHora } from "@/activos/formato";
import { ROTULO_INCIDENCIA, ROTULO_URGENCIA } from "@/rondas/textos";
import type { IncidenciaFila, Urgencia } from "@/rondas/tipos";
import { MarcoRondas, usePermisosRondas } from "./comun";

export default function ConsolaIncidencias() {
  const { cliente } = useSesionLista();
  const p = usePermisosRondas();
  const [filas, setFilas] = useState<IncidenciaFila[] | null>(null);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [estado, setEstado] = useState("");
  const [urgencia, setUrgencia] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [gestion, setGestion] = useState<IncidenciaFila | null>(null);

  const recargar = useCallback(async () => {
    try {
      const r = await leer<IncidenciaFila>(cliente.from("ron_incidencias").select("*").order("declarada_en", { ascending: false }).limit(200));
      setFilas(r); setError(null);
      const refs = [...new Set(r.map((x) => x.worker_ref).filter((x): x is string => !!x))];
      if (refs.length) setNombres(await llamar<Record<string, string>>(cliente, "ron_nombres", { p_refs: refs }).catch(() => ({})));
      const pares = await Promise.all(r.filter((x) => x.foto_id).slice(0, 40).map(async (x) => [x.foto_id!, await llamar<string | null>(cliente, "ron_archivo", { p_id: x.foto_id }).catch(() => null)] as const));
      setFotos(Object.fromEntries(pares.filter(([, v]) => v)) as Record<string, string>);
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(recargar);

  const lista = useMemo(() => (filas ?? []).filter((x) => (!estado || x.estado === estado) && (!urgencia || x.urgencia === urgencia) && (!p.sedeId || x.sede_id === p.sedeId)), [filas, estado, urgencia, p.sedeId]);
  const clase = (u: Urgencia) => (u === "critica" || u === "alta" ? "error" : u === "media" ? "aviso" : "neutra");
  return (
    <MarcoRondas activa="/consola/rondas/incidencias" titulo="Incidencias de las rondas" testid="consola-incidencias">
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className={estilos.filtros}>
        <div className="campo"><label htmlFor="in-est">Estado</label><select id="in-est" value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos</option><option value="abierta">Abiertas</option><option value="reconocida">Reconocidas</option><option value="resuelta">Resueltas</option></select></div>
        <div className="campo"><label htmlFor="in-urg">Urgencia</label><select id="in-urg" value={urgencia} onChange={(e) => setUrgencia(e.target.value)}><option value="">Todas</option>{Object.entries(ROTULO_URGENCIA).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
      </div>
      {filas === null ? <p role="status" className="suave">Cargando…</p> : lista.length === 0 ? <div className="vacio">No hay incidencias con estos filtros.</div> : (
        <ul className="lista-recibos" style={{ listStyle: "none", padding: 0 }} data-testid="lista-incidencias">
          {lista.map((x) => (
            <li key={x.id} className={estilos.item} data-alerta={x.urgencia === "critica" && x.estado !== "resuelta" ? "1" : "0"} data-testid="incidencia">
              <div className="fila" style={{ gap: 12, alignItems: "flex-start" }}>
                {x.foto_id && fotos[x.foto_id] ? <img src={fotos[x.foto_id]} alt="Foto de la incidencia" className={estilos.fotoMini} /> : null}
                <div>
                  <strong>{ROTULO_INCIDENCIA[x.tipo]}</strong> <span className={`insignia ${clase(x.urgencia)}`}>{ROTULO_URGENCIA[x.urgencia]}</span> <span className="insignia neutra">{x.estado}</span>
                  <div>{x.descripcion}</div>
                  <div className="suave" style={{ fontSize: 13 }}>{fechaHora(x.declarada_en)} · {x.worker_ref ? nombres[x.worker_ref] ?? "Persona" : "—"} · {p.sedes.find((s) => s.id === x.sede_id)?.nombre ?? ""}</div>
                </div>
              </div>
              {p.operador && x.estado !== "resuelta" ? <button className="btn btn-s" onClick={() => setGestion(x)} data-testid="gestionar-incidencia">Gestionar</button> : null}
            </li>))}
        </ul>
      )}
      {gestion ? <Gestionar i={gestion} onCerrar={() => setGestion(null)} onHecho={async () => { setGestion(null); await recargar(); }} /> : null}
    </MarcoRondas>
  );
}

function Gestionar({ i, onCerrar, onHecho }: { i: IncidenciaFila; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [c, setC] = useState("");
  const [error, setError] = useState("");
  async function marcar(estado: "reconocida" | "resuelta") { try { await llamar(cliente, "ron_incidencia_estado", { p_id: i.id, p_estado: estado, p_comentario: c || null }); await onHecho(); } catch (e) { setError((e as Error).message); } }
  return (
    <Dialogo titulo="Gestionar incidencia" onCerrar={onCerrar}>
      <div className="pila">
        <p style={{ margin: 0 }}>{i.descripcion}</p>
        <div className="campo"><label htmlFor="ig-c">Comentario</label><textarea id="ig-c" rows={2} value={c} onChange={(e) => setC(e.target.value)} data-testid="comentario-incidencia" /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button>
          {i.estado === "abierta" ? <button className="btn" onClick={() => void marcar("reconocida")} data-testid="reconocer-incidencia">Reconocer</button> : null}
          <button className="btn btn-primario" onClick={() => void marcar("resuelta")} data-testid="resolver-incidencia">Resolver</button></div>
      </div>
    </Dialogo>
  );
}
