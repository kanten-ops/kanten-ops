"use client";

import { useCallback, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import css from "@/componentes/planificacion/planificacion.module.css";
import { leer, llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaMes, fechaLocal, formatearDuracion, lunesDe, sumarDias } from "@/lib/tiempo";
import { aCsv, aXlsx, descargar, nombreArchivo, tablasInforme } from "@/planificacion/exportar";
import type { ComprobacionPeriodo, EstadoCierre, Informe, PeriodoFila } from "@/planificacion/tipos";

const h = (min: number | null | undefined) => (min === null || min === undefined ? "—" : formatearDuracion(Math.abs(min)));
const signo = (min: number | null | undefined) => (min === null || min === undefined ? "—" : `${min > 0 ? "+" : min < 0 ? "−" : ""}${formatearDuracion(Math.abs(min))}`);

export default function Informes() {
  const { cliente, perfil } = useSesionLista();
  const { sedeId, sedes, puedeGestionar, esAdmin } = useDatosConsola();
  const hoy = fechaLocal(new Date().toISOString(), "Europe/Madrid");
  const [desde, setDesde] = useState(() => sumarDias(lunesDe(hoy), -28));
  const [hasta, setHasta] = useState(() => sumarDias(lunesDe(hoy), -1));
  const [inf, setInf] = useState<Informe | null>(null);
  const [comp, setComp] = useState<ComprobacionPeriodo | null>(null);
  const [periodos, setPeriodos] = useState<PeriodoFila[]>([]);
  const [cierre, setCierre] = useState<EstadoCierre | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [reabrir, setReabrir] = useState(false);
  const moduloActivo = perfil.modulos.includes("cuadrantes");

  const cargarPeriodos = useCallback(async () => {
    try { setPeriodos(await leer<PeriodoFila>(cliente.from("periodos").select("*").order("desde", { ascending: false }).limit(12))); } catch { /* la lista es un añadido */ }
  }, [cliente]);
  useCargaDiferida(cargarPeriodos);

  async function generar() {
    if (!sedeId) return;
    setOcupado(true); setError(""); setAviso("");
    try {
      const [i, c, ec] = await Promise.all([
        llamar<Informe>(cliente, "informe_periodo", { p_sede: sedeId, p_desde: desde, p_hasta: hasta }),
        llamar<ComprobacionPeriodo>(cliente, "comprobar_periodo", { p_sede: sedeId, p_desde: desde, p_hasta: hasta }),
        llamar<EstadoCierre>(cliente, "estado_cierre", { p_sede: sedeId, p_desde: desde, p_hasta: hasta }),
      ]);
      setInf(i); setComp(c); setCierre(ec);
      await cargarPeriodos();
    } catch (e) { setError((e as Error).message); }
    setOcupado(false);
  }

  async function cerrar(forzar: boolean) {
    if (!sedeId) return;
    setOcupado(true); setError("");
    try {
      const r = await llamar<{ estado: string; motivo?: string; hash?: string }>(cliente, "cerrar_periodo", { p_sede: sedeId, p_desde: desde, p_hasta: hasta, p_forzar: forzar });
      if (r.estado === "rechazado") setError(r.motivo ?? "No se pudo cerrar el periodo.");
      await generar();
      if (r.estado !== "rechazado") setAviso("Periodo cerrado y bloqueado para nómina. Los cambios en esas fechas quedan impedidos hasta que alguien lo reabra con un motivo.");
    } catch (e) { setError((e as Error).message); }
    setOcupado(false);
  }

  async function exportar(tipo: "csv" | "xlsx") {
    if (!inf) return;
    const t = tablasInforme(inf);
    try {
      if (tipo === "csv") {
        const trozos = [t.resumen, t.semanas, t.ausencias];
        for (const x of trozos) descargar(nombreArchivo({ sede: `${inf.sede}-${x.nombre}`, desde: inf.desde, hasta: inf.hasta }, "csv"), "text/csv;charset=utf-8", aCsv(x));
      } else {
        const datos = await aXlsx([t.resumen, t.semanas, t.ausencias], { titulo: "Horas planificadas frente a fichadas", sede: inf.sede, desde: inf.desde, hasta: inf.hasta, estado: inf.estado, huella: inf.cierre?.hash ?? null });
        descargar(nombreArchivo(inf, "xlsx"), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", datos);
      }
    } catch (e) { setError((e as Error).message); }
  }

  const puede = moduloActivo && puedeGestionar;
  const sede = sedes.find((s) => s.id === sedeId);

  return (
    <>
      <div className="cabecera-pagina"><h1>Informe de horas y cierre de la sede</h1></div>
      {!moduloActivo ? <Aviso tipo="info">El módulo de cuadrantes no está contratado.</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <p className="suave">Este cierre es el de las horas de la sede, previo a la nómina: se cierra antes de calcularla y bloquea los turnos de esas fechas. La nómina tiene además su propio periodo cerrado, que prevalece: si una nómina cubre esas fechas, el bloqueo viene de ella.</p>
      <section className={css.panel} aria-label="Periodo">
        <div className="fila-envuelta" style={{ alignItems: "flex-end" }}>
          <div className="campo"><label htmlFor="in-d">Desde</label><input id="in-d" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
          <div className="campo"><label htmlFor="in-h">Hasta</label><input id="in-h" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
          <button className="btn btn-primario" disabled={ocupado || !sedeId || desde > hasta} onClick={() => void generar()}>Generar informe</button>
          <button className="btn" onClick={() => { const l = lunesDe(hoy); setDesde(sumarDias(l, -28)); setHasta(sumarDias(l, -1)); }}>Últimas 4 semanas</button>
          <button className="btn" onClick={() => { const d = new Date(hoy + "T00:00:00Z"); const ini = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)); const fin = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0)); setDesde(ini.toISOString().slice(0, 10)); setHasta(fin.toISOString().slice(0, 10)); }}>Mes anterior</button>
        </div>
        <p className="suave">Sede {sede?.nombre ?? "—"}. Compara horas planificadas (cuadrante publicado), fichadas (fichajes cerrados) y de ausencia por persona y semana.</p>
      </section>

      {inf ? (
        <>
          {cierre?.nomina.some((n) => n.estado === "cerrado") ? (
            <Aviso tipo="info"><span data-testid="aviso-nomina-cerrada">{cierre.nomina.filter((n) => n.estado === "cerrado").map((n) => `La nómina «${n.etiqueta}» (${diaMes(n.desde)} – ${diaMes(n.hasta)}) está cerrada${n.cubre_todo ? "" : " y cubre parte de estas fechas"}: no se pueden cambiar turnos ni ausencias en esos días.`).join(" ")}</span></Aviso>
          ) : null}
          <div className="fila-envuelta" style={{ margin: "12px 0" }}>
            <span className={`insignia ${inf.estado === "cerrado" ? "ok" : inf.estado === "reabierto" ? "aviso" : "neutra"}`} data-testid="estado-periodo">Periodo {inf.estado}</span>
            {inf.cierre?.hash ? <span className="suave pequeno" title={inf.cierre.hash}>Huella {inf.cierre.hash.slice(0, 16)}…{inf.cierre.forzado ? " · cerrado con avisos" : ""}</span> : null}
            {inf.cambios_tras_cierre ? <span className="insignia error">Hay cambios posteriores al cierre</span> : null}
            <div className="espacio" />
            <button className="btn" onClick={() => void exportar("csv")}>Exportar CSV</button>
            <button className="btn" onClick={() => void exportar("xlsx")}>Exportar Excel</button>
            {puede && inf.estado !== "cerrado" ? <button className="btn btn-primario" disabled={ocupado || (comp !== null && !comp.ok)} onClick={() => void cerrar(false)}>Cerrar periodo</button> : null}
            {esAdmin && inf.estado === "cerrado" && inf.periodo_id ? <button className="btn btn-peligro" onClick={() => setReabrir(true)}>Reabrir</button> : null}
          </div>
          {comp && (comp.bloqueantes.length > 0 || comp.avisos.length > 0) ? (
            <div className="pila-s" data-testid="comprobaciones">
              {comp.bloqueantes.map((b) => <Aviso key={b.codigo} tipo="error">{b.texto} ({b.n})</Aviso>)}
              {comp.avisos.map((b) => <Aviso key={b.codigo} tipo="info">{b.texto} ({b.n})</Aviso>)}
              {comp.bloqueantes.length === 0 && puede && inf.estado !== "cerrado" ? <div><button className="btn btn-s" onClick={() => void cerrar(true)}>Cerrar de todos modos</button></div> : null}
            </div>
          ) : comp?.ok && inf.estado !== "cerrado" ? <Aviso tipo="ok">Sin incidencias: el periodo se puede cerrar.</Aviso> : null}

          <table className="tabla" data-testid="tabla-informe">
            <thead><tr><th>Persona</th><th>Contrato</th><th>Objetivo</th><th>Planificado</th><th>Fichado</th><th>Ausencia</th><th>Desfase</th><th>Bolsa del periodo</th></tr></thead>
            <tbody>
              {inf.personas.map((p) => (
                <tr key={p.worker_ref}>
                  <td><strong>{p.nombre ?? p.worker_ref.slice(0, 6)}</strong></td>
                  <td>{p.contrato ? `${p.contrato.horas_semana} h/sem` : "—"}</td>
                  <td className={css.puntos}>{h(p.totales.objetivo_min)}</td>
                  <td className={css.puntos}>{h(p.totales.planificado_min)}</td>
                  <td className={css.puntos}>{h(p.totales.fichado_min)}</td>
                  <td className={css.puntos}>{p.totales.ausencia_min ? h(p.totales.ausencia_min) : "—"}</td>
                  <td className={css.puntos}>{signo(p.totales.desfase_min)}</td>
                  <td className={css.puntos}>{signo(p.bolsa.movimientos_periodo_min)}</td>
                </tr>
              ))}
              <tr><td><strong>Total ({inf.resumen.personas})</strong></td><td /><td /><td className={css.puntos}><strong>{h(inf.resumen.planificado_min)}</strong></td><td className={css.puntos}><strong>{h(inf.resumen.fichado_min)}</strong></td><td className={css.puntos}><strong>{h(inf.resumen.ausencia_min)}</strong></td><td /><td /></tr>
            </tbody>
          </table>
        </>
      ) : <div className="vacio">Elige el periodo y genera el informe.</div>}

      <h2>Periodos cerrados y abiertos</h2>
      {periodos.length === 0 ? <div className="vacio">Todavía no se ha cerrado ningún periodo.</div> : (
        <table className="tabla" data-testid="tabla-periodos">
          <thead><tr><th>Periodo</th><th>Estado</th><th>Huella</th></tr></thead>
          <tbody>{periodos.map((p) => <tr key={p.id}><td>{diaMes(p.desde)} – {diaMes(p.hasta)}</td><td><span className={`insignia ${p.estado === "cerrado" ? "ok" : "aviso"}`}>{p.estado ?? "—"}</span></td><td className="pequeno suave">{p.hash ? `${p.hash.slice(0, 16)}…` : "—"}</td></tr>)}</tbody>
        </table>
      )}
      {reabrir && inf?.periodo_id ? <DialogoReabrir periodo={inf.periodo_id} onCerrar={() => setReabrir(false)} onHecho={async () => { setReabrir(false); await generar(); setAviso("Periodo reabierto. Queda anotado quién y por qué."); }} /> : null}
    </>
  );
}

function DialogoReabrir({ periodo, onCerrar, onHecho }: { periodo: string; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  return (
    <Dialogo titulo="Reabrir el periodo" onCerrar={onCerrar}>
      <form className="pila" onSubmit={(e) => { e.preventDefault(); llamar(cliente, "reabrir_periodo", { p_periodo: periodo, p_motivo: motivo }).then(onHecho).catch((x: Error) => setError(x.message)); }}>
        <p className="suave">Solo un administrador con doble factor puede reabrirlo. El motivo queda en el historial del cierre.</p>
        <div className="campo"><label htmlFor="re-m">Motivo</label><input id="re-m" required minLength={5} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn btn-peligro">Reabrir</button></div>
      </form>
    </Dialogo>
  );
}
