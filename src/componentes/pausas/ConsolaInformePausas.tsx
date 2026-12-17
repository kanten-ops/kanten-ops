"use client";

// Informe de horas netas, pausas y balance por persona y periodo, con descarga a Excel (motor propio) y CSV.
import { useCallback, useMemo, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { estilos } from "@/componentes/activos/comun";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaLocal, sumarDias } from "@/lib/tiempo";
import { descargar } from "@/planificacion/exportar";
import { informePausas } from "@/pausas/api";
import { aXlsxPausas, csvPausas, nombreArchivoPausas } from "@/pausas/exportar";
import { ROTULO_MOTIVO } from "@/pausas/textos";
import type { InformePausas, InformePersona } from "@/pausas/tipos";
import { MarcoPausas, usePermisosPausas } from "./comun";

const h = (min: number) => `${(min / 60).toFixed(2).replace(".", ",")} h`;
const hs = (min: number) => `${min < 0 ? "−" : min > 0 ? "+" : ""}${(Math.abs(min) / 60).toFixed(2).replace(".", ",")} h`;

export default function ConsolaInformePausas() {
  const { cliente } = useSesionLista();
  const p = usePermisosPausas();
  const [hasta, setHasta] = useState(() => fechaLocal(new Date().toISOString(), "Europe/Madrid"));
  const [desde, setDesde] = useState(() => sumarDias(fechaLocal(new Date().toISOString(), "Europe/Madrid"), -6));
  const [sede, setSede] = useState("");
  const [inf, setInf] = useState<InformePausas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try { setInf(await informePausas(cliente, desde, hasta, sede || null)); setError(null); } catch (e) { setError((e as Error).message); }
  }, [cliente, desde, hasta, sede]);
  useCargaDiferida(cargar);

  const meta = useMemo(() => ({ sedes: Object.fromEntries(p.sedes.map((s) => [s.id, s.nombre])), sede: p.sedes.find((s) => s.id === sede)?.nombre ?? "Toda la empresa", generado: new Date().toISOString().slice(0, 16).replace("T", " ") }), [p.sedes, sede]);
  const nombreSede = (id: string | null) => (id ? meta.sedes[id] ?? "" : "");
  const xlsx = () => { if (inf) descargar(nombreArchivoPausas(inf, meta.sede, "xlsx"), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", aXlsxPausas(inf, meta)); };
  const csv = () => { if (inf) descargar(nombreArchivoPausas(inf, meta.sede, "csv"), "text/csv;charset=utf-8", csvPausas(inf, meta).resumen); };
  const t = inf?.totales;

  return (
    <MarcoPausas activa="/consola/pausas" titulo="Horas netas y pausas" testid="consola-informe-pausas"
      acciones={<div className="fila" style={{ gap: 8 }}><button className="btn" disabled={!inf} onClick={xlsx} data-testid="descargar-xlsx">Descargar Excel</button><button className="btn btn-s" disabled={!inf} onClick={csv} data-testid="descargar-csv">CSV</button></div>}>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className={estilos.filtros}>
        <div className="campo"><label htmlFor="ip-d">Desde</label><input id="ip-d" type="date" value={desde} onChange={(e) => e.target.value && setDesde(e.target.value)} /></div>
        <div className="campo"><label htmlFor="ip-h">Hasta</label><input id="ip-h" type="date" value={hasta} onChange={(e) => e.target.value && setHasta(e.target.value)} /></div>
        <div className="campo"><label htmlFor="ip-s">Sede</label><select id="ip-s" value={sede} onChange={(e) => setSede(e.target.value)}><option value="">Toda la empresa</option>{p.sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
      </div>
      {inf?.truncado ? <Aviso tipo="aviso">El informe llega a las 400 personas y no muestra el resto. Filtra por sede para verlas.</Aviso> : null}
      {t ? (
        <div className={estilos.cifras} data-testid="totales-pausas">
          <div className={estilos.cifra}><strong>{h(t.brutas_min)}</strong><span>horas brutas</span></div>
          <div className={estilos.cifra}><strong>{h(t.pausa_no_pagada_min)}</strong><span>pausas no pagadas</span></div>
          <div className={estilos.cifra}><strong data-testid="total-netas">{h(t.netas_min)}</strong><span>horas netas</span></div>
          <div className={estilos.cifra}><strong>{h(t.planificadas_min)}</strong><span>planificadas</span></div>
          <div className={estilos.cifra}><strong>{hs(t.balance_min)}</strong><span>balance</span></div>
        </div>) : null}
      {inf === null ? <p role="status" className="suave">Cargando…</p> : inf.personas.length === 0 ? <div className="vacio">No hay jornadas en este periodo.</div> : (
        <div style={{ overflowX: "auto" }}>
          <table className="tabla" data-testid="tabla-pausas">
            <thead><tr><th>Persona</th><th>Sede</th><th>Brutas</th><th>Pausas pagadas</th><th>Pausas no pagadas</th><th>Netas</th><th>Planificadas</th><th>Balance</th><th>Incid.</th></tr></thead>
            <tbody>
              {inf.personas.map((x) => <Fila key={x.worker_ref} x={x} sede={nombreSede(x.sede_id)} abierta={abierta === x.worker_ref} onAlternar={() => setAbierta(abierta === x.worker_ref ? null : x.worker_ref)} />)}
            </tbody>
          </table>
        </div>)}
      <p className="suave" style={{ fontSize: 13 }}>Horas netas = horas brutas de las jornadas válidas menos las pausas no pagadas. Balance = horas netas menos planificadas. La nómina no usa estos números hasta que se conecte.</p>
    </MarcoPausas>
  );
}

function Fila({ x, sede, abierta, onAlternar }: { x: InformePersona; sede: string; abierta: boolean; onAlternar: () => void }) {
  return (
    <>
      <tr data-testid="fila-persona">
        <td><button className="btn btn-s" aria-expanded={abierta} onClick={onAlternar}>{x.nombre ?? "Persona"}</button></td>
        <td>{sede}</td><td>{h(x.brutas_min)}</td><td>{h(x.pausa_pagada_min)}</td><td>{h(x.pausa_no_pagada_min)}</td><td><strong>{h(x.netas_min)}</strong></td><td>{h(x.planificadas_min)}</td><td>{hs(x.balance_min)}</td><td>{x.incidencias_abiertas}</td>
      </tr>
      {abierta ? (
        <tr data-testid="detalle-persona"><td colSpan={9}>
          <div className="suave" style={{ fontSize: 13, marginBottom: 6 }}>
            {Object.entries(x.por_motivo).map(([m, v]) => `${ROTULO_MOTIVO[m as keyof typeof ROTULO_MOTIVO] ?? m}: ${v.n} (${v.minutos} min)`).join(" · ") || "Sin pausas"}
          </div>
          <table className="tabla"><thead><tr><th>Día</th><th>Brutas</th><th>Pausas pagadas</th><th>Pausas no pagadas</th><th>Netas</th><th>Pausas</th></tr></thead>
            <tbody>{x.dias.map((d) => <tr key={d.fecha}><td>{d.fecha}</td><td>{h(d.brutas_min)}</td><td>{h(d.pausa_pagada_min)}</td><td>{h(d.pausa_no_pagada_min)}</td><td>{h(d.netas_min)}</td><td>{d.pausas}</td></tr>)}</tbody></table>
        </td></tr>) : null}
    </>
  );
}
