"use client";

import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { llamar } from "@/lib/api";
import { useApp } from "@/lib/app-trabajador";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { fechaLocal } from "@/lib/tiempo";
import type { ResultadoSolicitud, TipoAusencia } from "@/planificacion/tipos";

const DIAS = ["L", "M", "X", "J", "V", "S", "D"];
const MOTIVOS: Record<string, string> = {
  solapa_ausencia: "Ya tienes una ausencia pedida o aprobada que se cruza con esas fechas.", periodo_cerrado: "Ese periodo ya está cerrado para nómina.",
  sin_dias_laborables: "Esas fechas no caen en ninguno de tus días laborables.", sin_ocurrencias: "La repetición no deja ninguna fecha válida.",
  tipo_sin_horas: "Ese tipo no admite horas.", tipo_sin_medio_dia: "Ese tipo no admite medio día.", sin_saldo: "No te queda saldo para esos días.",
  fecha_pasada_requiere_administrador: "Con fechas pasadas solo registra la empresa.",
};

export default function SolicitarAusencia() {
  const { cliente } = useSesionLista();
  const { ficha, sede } = useApp();
  const hoy = fechaLocal(new Date().toISOString(), sede?.zona_horaria ?? "Europe/Madrid");
  const [tipos, setTipos] = useState<TipoAusencia[] | null>(null);
  const [tipoId, setTipoId] = useState("");
  const [desde, setDesde] = useState(hoy);
  const [hasta, setHasta] = useState(hoy);
  const [franja, setFranja] = useState<"dia_completo" | "manana" | "tarde" | "horas">("dia_completo");
  const [hd, setHd] = useState("09:00");
  const [hh, setHh] = useState("13:00");
  const [repite, setRepite] = useState(false);
  const [cada, setCada] = useState("1");
  const [veces, setVeces] = useState("4");
  const [dow, setDow] = useState<number[]>([]);
  const [nota, setNota] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const t = (await llamar<TipoAusencia[]>(cliente, "tipos_ausencia_activos", {})).filter((x) => x.clase !== "registrada");
      setTipos(t);
      setTipoId((x) => x || t[0]?.id || "");
    } catch (e) { setError((e as Error).message); setTipos([]); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const t = tipos?.find((x) => x.id === tipoId);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!ficha || !t) return;
    if (hasta < desde) return setError("La fecha final no puede ser anterior a la inicial.");
    setEnviando(true); setError(""); setOk("");
    try {
      const r = await llamar<ResultadoSolicitud>(cliente, "solicitar_ausencia_tipo", {
        p_worker_ref: ficha.worker_ref, p_tipo: t.id, p_desde: desde, p_hasta: franja === "dia_completo" ? hasta : desde, p_franja: franja,
        p_hora_desde: franja === "horas" ? hd : null, p_hora_hasta: franja === "horas" ? hh : null,
        p_repeticion: repite ? { cada: Number(cada) || 1, veces: Number(veces) || 1, dias: dow } : null, p_nota: nota || null,
      });
      if (r.estado === "rechazado") setError(MOTIVOS[r.motivo ?? ""] ?? `No se pudo enviar (${r.motivo ?? "sin motivo"}).`);
      else {
        const n = r.ids?.length ?? 1;
        setOk(`${t.clase === "solicitada" ? "Solicitud enviada" : "Aviso registrado"}${n > 1 ? ` (${n} fechas)` : ""}.${r.saldo !== null && r.saldo !== undefined ? ` Saldo tras tu solicitud: ${r.saldo} días.` : ""}${r.omitidos?.length ? ` Se han saltado ${r.omitidos.length} fecha(s) que no podían pedirse.` : ""}`);
      }
    } catch (x) { setError((x as Error).message); }
    setEnviando(false);
  }

  return (
    <>
      <p><Link href="/app/turno/contadores">‹ Mis horas y saldos</Link></p>
      <h1>Solicitar una ausencia</h1>
      {ok ? <Aviso tipo="ok" rol="status">{ok} <Link href="/app/solicitudes">Ver mis solicitudes</Link></Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {tipos === null ? <p role="status" className="suave">Cargando…</p> : tipos.length === 0 ? <div className="vacio">Tu empresa no tiene tipos de ausencia activos.</div> : (
        <form className="pila" onSubmit={enviar}>
          <div className="campo"><label htmlFor="a-tipo">Tipo</label>
            <select id="a-tipo" value={tipoId} onChange={(e) => { setTipoId(e.target.value); setFranja("dia_completo"); }}>{tipos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
            {t?.requiere_adjunto ? <span className="ayuda">Este tipo pide justificante: llévalo a tu responsable.</span> : null}
          </div>
          {t && (t.permite_medio_dia || t.permite_horas) ? (
            <div className="campo"><label htmlFor="a-fr">Cuánto</label>
              <select id="a-fr" value={franja} onChange={(e) => setFranja(e.target.value as typeof franja)}>
                <option value="dia_completo">Día completo</option>
                {t.permite_medio_dia ? <><option value="manana">Solo la mañana</option><option value="tarde">Solo la tarde</option></> : null}
                {t.permite_horas ? <option value="horas">Unas horas</option> : null}
              </select></div>
          ) : null}
          <div className="cuadricula-2">
            <div className="campo"><label htmlFor="a-d">{franja === "dia_completo" ? "Desde" : "Día"}</label><input id="a-d" type="date" required value={desde} onChange={(e) => { setDesde(e.target.value); if (e.target.value > hasta) setHasta(e.target.value); }} /></div>
            {franja === "dia_completo" ? <div className="campo"><label htmlFor="a-h">Hasta</label><input id="a-h" type="date" required min={desde} value={hasta} onChange={(e) => setHasta(e.target.value)} /></div> : null}
          </div>
          {franja === "horas" ? (
            <div className="cuadricula-2">
              <div className="campo"><label htmlFor="a-hd">De</label><input id="a-hd" type="time" required value={hd} onChange={(e) => setHd(e.target.value)} /></div>
              <div className="campo"><label htmlFor="a-hh">A</label><input id="a-hh" type="time" required value={hh} onChange={(e) => setHh(e.target.value)} /></div>
            </div>
          ) : null}
          <label className="fila" style={{ minHeight: 44 }}><input type="checkbox" checked={repite} onChange={(e) => setRepite(e.target.checked)} /> Se repite</label>
          {repite ? (
            <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
              <legend className="etiqueta">Repetición</legend>
              <div className="cuadricula-2">
                <div className="campo"><label htmlFor="a-c">Cada cuántas semanas</label><input id="a-c" type="number" min={1} max={12} value={cada} onChange={(e) => setCada(e.target.value)} /></div>
                <div className="campo"><label htmlFor="a-v">Número de veces</label><input id="a-v" type="number" min={1} max={52} value={veces} onChange={(e) => setVeces(e.target.value)} /></div>
              </div>
              <div className="fila-envuelta" role="group" aria-label="Días de la semana">
                {DIAS.map((d, i) => <label key={d} className="btn btn-s" style={{ background: dow.includes(i) ? "var(--acento-suave)" : undefined }}><input type="checkbox" hidden checked={dow.includes(i)} onChange={(e) => setDow((x) => (e.target.checked ? [...x, i].sort() : x.filter((y) => y !== i)))} />{d}</label>)}
              </div>
              <span className="ayuda">Sin elegir días se repite el mismo día de la semana.</span>
            </fieldset>
          ) : null}
          <div className="campo"><label htmlFor="a-n">Nota (opcional)</label><input id="a-n" maxLength={300} value={nota} onChange={(e) => setNota(e.target.value)} /></div>
          <button type="submit" className="btn btn-primario" style={{ minHeight: 52 }} disabled={enviando || !t}>{enviando ? "Enviando…" : "Enviar"}</button>
        </form>
      )}
    </>
  );
}
